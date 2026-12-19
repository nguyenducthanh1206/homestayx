import { UnitOfWork } from '../dal/repositories.js';
import { DonDoiTac } from '../domain/khac.js';
import { TrangThaiDonDoiTac, VaiTro } from '../domain/enums.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { chuoiBatBuoc, chuoiTuyChon } from './kiemTra.js';
import { ThongBaoService } from './thongBaoService.js';

export interface FormDoiTac { tenKinhDoanh: string; soDienThoaiLienHe: string; diaChiKinhDoanh: string; gioiThieu?: string; soTaiKhoanNH: string; tenNganHang: string }

/** UC DangKyDoiTac (bổ sung sau báo cáo): khách gửi đơn xin làm chủ homestay, quản trị viên duyệt hoặc từ chối. */
export class DoiTacService {
  constructor(private readonly uow: UnitOfWork, private readonly thongBao: ThongBaoService) {}

  async guiDon(nguoi: NguoiDungBatKy, f: FormDoiTac): Promise<DonDoiTac> {
    if (nguoi.vaiTro !== VaiTro.KhachHang) throw new LoiNghiepVu('Chỉ tài khoản khách hàng mới gửi được đơn đăng ký đối tác');
    const sdt = chuoiBatBuoc(f.soDienThoaiLienHe, 'Số điện thoại liên hệ', 15);
    if (!/^\+?[0-9 ]{9,15}$/.test(sdt)) throw new LoiNghiepVu('Số điện thoại không hợp lệ');
    const stk = chuoiBatBuoc(f.soTaiKhoanNH, 'Số tài khoản ngân hàng', 30);
    if (!/^[0-9]{6,30}$/.test(stk)) throw new LoiNghiepVu('Số tài khoản chỉ gồm chữ số (6–30 ký tự)');
    const don = new DonDoiTac({
      maDon: '', maNguoiGui: nguoi.maNguoiDung, tenKinhDoanh: chuoiBatBuoc(f.tenKinhDoanh, 'Tên kinh doanh', 150), soDienThoaiLienHe: sdt,
      diaChiKinhDoanh: chuoiBatBuoc(f.diaChiKinhDoanh, 'Địa chỉ kinh doanh', 255), gioiThieu: chuoiTuyChon(f.gioiThieu, 1000),
      soTaiKhoanNH: stk, tenNganHang: chuoiBatBuoc(f.tenNganHang, 'Tên ngân hàng', 100), trangThai: TrangThaiDonDoiTac.ChoDuyet,
      lyDoTuChoi: null, maQuanTriVien: null, ngayGui: new Date(), ngayXuLy: null
    });
    return this.uow.chay(async r => {
      if ((await r.donDoiTac.dsTheoNguoiGui(nguoi.maNguoiDung)).some(d => d.choDuyet())) throw new LoiNghiepVu('Bạn đã có một đơn đang chờ duyệt');
      don.maDon = await r.ma.tiepTheo('DT');
      await r.donDoiTac.them(don);
      await this.thongBao.guiChoQuanTri(r, 'Đơn đối tác mới', `${nguoi.hoTen} xin làm chủ homestay (${don.tenKinhDoanh}). Mã đơn ${don.maDon}.`);
      return don;
    });
  }

  donCuaToi(ma: string): Promise<DonDoiTac[]> { return this.uow.doc().donDoiTac.dsTheoNguoiGui(ma); }
  dsDon(tt?: TrangThaiDonDoiTac) { return this.uow.doc().donDoiTac.dsTheoTrangThai(tt); }
  demChoDuyet(): Promise<number> { return this.uow.doc().donDoiTac.demChoDuyet(); }
  async chiTiet(ma: string) {
    const r = this.uow.doc();
    const d = await r.donDoiTac.timTheoMa(ma);
    if (!d) throw new KhongTimThay('Không tìm thấy đơn đối tác');
    return { don: d, nguoiGui: await r.nguoiDung.timTheoMa(d.maNguoiGui) };
  }

  /** Duyệt: tài khoản được nâng lên chủ homestay. Từ chối: bắt buộc nêu lý do. */
  async xuLy(admin: NguoiDungBatKy, ma: string, hanhDong: string, lyDo?: string): Promise<DonDoiTac> {
    if (admin.vaiTro !== VaiTro.QuanTriVien) throw new KhongDuQuyen();
    const ld = (lyDo ?? '').trim();
    if (hanhDong !== 'duyet' && hanhDong !== 'tu-choi') throw new LoiNghiepVu('Hành động không hợp lệ');
    if (hanhDong === 'tu-choi' && !ld) throw new LoiNghiepVu('Vui lòng nhập lý do từ chối');
    if (ld.length > 500) throw new LoiNghiepVu('Lý do tối đa 500 ký tự');
    return this.uow.chay(async r => {
      const d = await r.donDoiTac.timTheoMa(ma);
      if (!d) throw new KhongTimThay('Không tìm thấy đơn đối tác');
      if (!d.choDuyet()) throw new LoiNghiepVu('Đơn này đã được xử lý');
      d.maQuanTriVien = admin.maNguoiDung; d.ngayXuLy = new Date();
      if (hanhDong === 'duyet') {
        d.trangThai = TrangThaiDonDoiTac.DaDuyet;
        await r.nguoiDung.nangLenChu(d.maNguoiGui, d.soTaiKhoanNH, d.tenNganHang, d.gioiThieu);
        await this.thongBao.gui(r, d.maNguoiGui, 'Đơn đối tác đã được duyệt', `Chúc mừng! Tài khoản của bạn đã trở thành chủ homestay (${d.tenKinhDoanh}). Hãy đăng homestay đầu tiên của bạn.`);
      } else {
        d.trangThai = TrangThaiDonDoiTac.TuChoi; d.lyDoTuChoi = ld;
        await this.thongBao.gui(r, d.maNguoiGui, 'Đơn đối tác chưa được duyệt', `Lý do: ${ld}. Bạn có thể chỉnh thông tin và gửi lại đơn.`);
      }
      await r.donDoiTac.capNhat(d);
      return d;
    });
  }
}
