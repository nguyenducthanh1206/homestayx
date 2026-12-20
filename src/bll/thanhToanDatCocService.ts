import { Repositories, UnitOfWork } from '../dal/repositories.js';
import { ChuHomestay } from '../domain/nguoiDung.js';
import { anhQr, taoChuoiVietQr, timNganHang } from '../util/vietqr.js';
import { GiaoDichThanhToan } from '../domain/don.js';
import { LoaiGiaoDich, PhuongThucThanhToan, TrangThaiDon, TrangThaiGiaoDich } from '../domain/enums.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { dinhDangTien } from '../util/ngay.js';
import { chuoiTuyChon } from './kiemTra.js';
import { LichPhongService } from './lichPhongService.js';
import { ThongBaoService } from './thongBaoService.js';
import { VongDoiDonService } from './vongDoiDonService.js';

export interface ThongTinChuyenKhoan {
  soTien: number; noiDung: string; tenChu: string; nganHang: string | null; soTaiKhoan: string | null;
  /** Ảnh QR VietQR (data URL); null nếu chủ chưa khai báo tài khoản hoặc ngân hàng chưa nhận diện được. */
  anhQr: string | null; dangDoiSoat: boolean;
}

/** UC ThanhToanDatCoc (FR4, BR2, NFR2, RBTV09): khách chuyển khoản (quét VietQR) vào tài khoản của chủ homestay, chủ đối chiếu sao kê và xác nhận. */
export class ThanhToanDatCocService {
  constructor(
    private readonly uow: UnitOfWork, private readonly vongDoi: VongDoiDonService,
    private readonly lich: LichPhongService, private readonly thongBao: ThongBaoService
  ) {}

  private static noiDung(maDon: string) { return `HX ${maDon}`; }

  /** Thông tin để khách chuyển khoản đặt cọc cho một đơn của mình (kèm mã QR). */
  async thongTinChuyenKhoan(maKhachHang: string, maDon: string): Promise<ThongTinChuyenKhoan> {
    const r = this.uow.doc();
    const don = await r.donDatPhong.timTheoMa(maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
    const phong = (await r.phong.timTheoMa(don.maPhong))!;
    const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
    const chu = (await r.nguoiDung.timTheoMa(hs.maChuHomestay)) as ChuHomestay | null;
    const stk = chu?.soTaiKhoanNH?.replace(/\s/g, '') || null;
    const nh = timNganHang(chu?.tenNganHang);
    const noiDung = ThanhToanDatCocService.noiDung(don.maDon);
    const anh = stk && nh && /^[0-9]{6,19}$/.test(stk) ? await anhQr(taoChuoiVietQr({ bin: nh.bin, soTaiKhoan: stk, soTien: don.tienCoc, noiDung })) : null;
    const dangDoiSoat = (await r.giaoDich.dsTheoDon(don.maDon)).some(g => g.loaiGiaoDich === LoaiGiaoDich.DatCoc && g.trangThai === TrangThaiGiaoDich.ChoXuLy);
    return { soTien: don.tienCoc, noiDung, tenChu: chu?.hoTen ?? '', nganHang: nh?.ten ?? chu?.tenNganHang ?? null, soTaiKhoan: stk, anhQr: anh, dangDoiSoat };
  }

  /** Khách báo đã chuyển khoản: tạo giao dịch chờ chủ đối chiếu. Mã giao dịch của ngân hàng là tùy chọn. */
  async baoDaChuyenKhoan(maKhachHang: string, maDon: string, maThamChieuCK?: string): Promise<GiaoDichThanhToan> {
    return this.uow.chay(async r => {
      const don = await r.donDatPhong.timTheoMaVaKhoa(maDon);
      if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
      if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
      if (don.trangThai !== TrangThaiDon.DaXacNhan) {
        throw new LoiNghiepVu('Chỉ đặt cọc được khi đơn đã được chủ homestay xác nhận và chưa thanh toán (BR2)', 'DON_KHONG_DAT_COC');
      }
      const gds = await r.giaoDich.dsTheoDon(don.maDon);
      if (gds.some(g => g.loaiGiaoDich === LoaiGiaoDich.DatCoc && g.trangThai === TrangThaiGiaoDich.ChoXuLy)) {
        throw new LoiNghiepVu('Đơn đang chờ chủ homestay đối chiếu khoản chuyển khoản trước đó', 'CHO_DOI_SOAT');
      }
      const ref = chuoiTuyChon(maThamChieuCK, 100) ?? ThanhToanDatCocService.noiDung(don.maDon);
      const gd = new GiaoDichThanhToan({
        maGiaoDich: await r.ma.tiepTheo('GD'), maDon: don.maDon, loaiGiaoDich: LoaiGiaoDich.DatCoc, soTien: don.tienCoc,
        phuongThuc: PhuongThucThanhToan.ChuyenKhoan, maThamChieu: ref, thoiDiem: new Date(), trangThai: TrangThaiGiaoDich.ChoXuLy
      });
      await r.giaoDich.them(gd);
      const phong = (await r.phong.timTheoMa(don.maPhong))!;
      const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
      await this.thongBao.gui(r, hs.maChuHomestay, 'Khách báo đã chuyển khoản',
        `Đơn ${don.maDon}: khách báo đã chuyển khoản ${dinhDangTien(don.tienCoc)} (mã tham chiếu ${ref}). Vui lòng đối chiếu sao kê và xác nhận.`);
      return gd;
    });
  }

  /**
   * Ghi nhận giao dịch đặt cọc thành công -> đơn chuyển 'Đã cọc' và lịch 'Đã đặt' (RBTV09).
   * Dùng khi chủ xác nhận đã nhận chuyển khoản.
   */
  async xacNhanThanhCong(r: Repositories, gd: GiaoDichThanhToan, maThamChieu: string | null): Promise<void> {
    const don = await r.donDatPhong.timTheoMaVaKhoa(gd.maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    gd.xacNhanThanhCong(maThamChieu);
    await r.giaoDich.capNhat(gd);
    if (don.trangThai === TrangThaiDon.DaXacNhan) {
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.DaCoc, `Đặt cọc ${dinhDangTien(gd.soTien)} thành công (${gd.phuongThuc})`);
      await this.lich.chuyenDaDat(r, don.maDon);
      const phong = (await r.phong.timTheoMa(don.maPhong))!;
      const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
      await this.thongBao.gui(r, don.maKhachHang, 'Đặt cọc thành công', `Đơn ${don.maDon} đã được đặt cọc ${dinhDangTien(gd.soTien)}. Đơn chính thức có hiệu lực.`);
      await this.thongBao.gui(r, hs.maChuHomestay, 'Đơn đã được đặt cọc', `Đơn ${don.maDon} đã nhận cọc ${dinhDangTien(gd.soTien)}.`);
    } else {
      // Đơn không còn ở trạng thái chờ cọc (đã bị hủy trong lúc thanh toán): hoàn lại toàn bộ.
      await r.giaoDich.them(new GiaoDichThanhToan({
        maGiaoDich: await r.ma.tiepTheo('GD'), maDon: don.maDon, loaiGiaoDich: LoaiGiaoDich.HoanTien, soTien: gd.soTien,
        phuongThuc: gd.phuongThuc, maThamChieu: `HOAN-${gd.maGiaoDich}`, thoiDiem: new Date(), trangThai: TrangThaiGiaoDich.ThanhCong
      }));
      await this.thongBao.gui(r, don.maKhachHang, 'Hoàn tiền thanh toán muộn', `Đơn ${don.maDon} không còn chờ cọc nên khoản ${dinhDangTien(gd.soTien)} được ghi nhận hoàn lại.`);
    }
  }

  async danhSachGiaoDich(maKhachHang: string, maDon: string): Promise<GiaoDichThanhToan[]> {
    const r = this.uow.doc();
    const don = await r.donDatPhong.timTheoMa(maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
    return r.giaoDich.dsTheoDon(maDon);
  }
}
