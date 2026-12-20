import { UnitOfWork } from '../dal/repositories.js';
import { DonDatPhong, GiaoDichThanhToan } from '../domain/don.js';
import { LoaiGiaoDich, PhuongThucThanhToan, TrangThaiDon, TrangThaiGiaoDich, TrangThaiLich } from '../domain/enums.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { dinhDangNgay, dinhDangTien } from '../util/ngay.js';
import { env } from '../config/env.js';
import { chuoiTuyChon, kiemTraKhoangNgay, soNguyenDuong } from './kiemTra.js';
import { LichPhongService } from './lichPhongService.js';
import { ThongBaoService } from './thongBaoService.js';
import { TinhGiaService } from './tinhGiaService.js';
import { KetQuaTinhHoan, TinhTienHoanService } from './tinhTienHoanService.js';
import { VongDoiDonService } from './vongDoiDonService.js';

/** UC HuyDoiDatPhong (FR7, BR1, BR3, RBTV06-08). */
export class HuyDoiDatPhongService {
  constructor(
    private readonly uow: UnitOfWork, private readonly tinhHoan: TinhTienHoanService, private readonly tinhGia: TinhGiaService,
    private readonly lich: LichPhongService, private readonly vongDoi: VongDoiDonService, private readonly thongBao: ThongBaoService
  ) {}

  async xemTruocHuy(maKhachHang: string, maDon: string): Promise<KetQuaTinhHoan> {
    const r = this.uow.doc();
    const don = await this.layDonCuaKhach(r, maKhachHang, maDon);
    return this.tinhHoan.tinhTienHoan(r, don);
  }
  private async layDonCuaKhach(r: ReturnType<UnitOfWork['doc']>, maKhachHang: string, maDon: string): Promise<DonDatPhong> {
    const don = await r.donDatPhong.timTheoMa(maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
    return don;
  }

  /** Hủy đơn: tính tiền hoàn theo chính sách (BR3), cập nhật đơn, mở bán lại phòng, ghi nhận hoàn/giữ cọc. */
  async huyDon(maKhachHang: string, maDon: string, lyDo?: string): Promise<{ soTienHoan: number }> {
    const ly = chuoiTuyChon(lyDo, 255) ?? 'Khách hủy đơn';
    return this.uow.chay(async r => {
      const sach = await r.donDatPhong.timTheoMa(maDon);
      if (!sach) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
      await r.phong.timTheoMaVaKhoa(sach.maPhong); // khóa phòng trước, rồi mới đọc lại đơn
      const don = await this.layDonCuaKhach(r, maKhachHang, maDon);
      if (!don.choPhepHuyDoi()) throw new LoiNghiepVu('Đơn đã nhận phòng, hoàn tất hoặc đã hủy nên không thể hủy', 'KHONG_THE_HUY');
      const kq = await this.tinhHoan.tinhTienHoan(r, don);
      don.lyDoHuy = ly;
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.DaHuy, `Khách hủy đơn. ${ly}`);
      await this.lich.moKhoaTheoDon(r, don.maDon);
      // Khoản chuyển khoản đang chờ đối soát của đơn bị hủy không còn giá trị
      for (const g of await r.giaoDich.dsTheoDon(don.maDon)) {
        if (g.trangThai === TrangThaiGiaoDich.ChoXuLy) { g.ghiNhanThatBai(); await r.giaoDich.capNhat(g); }
      }
      if (kq.soTienHoan > 0) {
        const goc = (await r.giaoDich.dsTheoDon(don.maDon)).find(g => g.loaiGiaoDich === LoaiGiaoDich.DatCoc && g.daThanhCong());
        await r.giaoDich.them(new GiaoDichThanhToan({
          maGiaoDich: await r.ma.tiepTheo('GD'), maDon: don.maDon, loaiGiaoDich: LoaiGiaoDich.HoanTien, soTien: kq.soTienHoan,
          phuongThuc: goc?.phuongThuc ?? PhuongThucThanhToan.ChuyenKhoan, maThamChieu: `HOAN-${don.maDon}`, thoiDiem: new Date(),
          trangThai: TrangThaiGiaoDich.ThanhCong
        }));
      }
      const phong = (await r.phong.timTheoMa(don.maPhong))!;
      const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
      const ketQuaTien = kq.tienCocDaThu > 0
        ? (kq.soTienHoan > 0 ? `Hoàn ${dinhDangTien(kq.soTienHoan)} (${kq.tyLeHoan}% cọc).` : 'Không hoàn cọc theo chính sách hủy.')
        : 'Đơn chưa đặt cọc nên không phát sinh hoàn tiền.';
      await this.thongBao.gui(r, don.maKhachHang, 'Đã hủy đơn đặt phòng', `Đơn ${don.maDon} đã được hủy. ${ketQuaTien}`);
      await this.thongBao.gui(r, hs.maChuHomestay, 'Khách hủy đơn', `Đơn ${don.maDon} (${phong.tenPhong}, ${dinhDangNgay(don.ngayNhan)}) bị khách hủy. ${ketQuaTien} Phòng đã được mở bán lại.`);
      return { soTienHoan: kq.soTienHoan };
    });
  }

  /** Đổi ngày/số khách: giải phóng lịch cũ, kiểm tra lịch mới và tính lại tiền trong cùng một giao dịch (RBTV08-4). */
  async doiDon(maKhachHang: string, maDon: string, f: { ngayNhan: string; ngayTra: string; soKhach: number | string }): Promise<DonDatPhong> {
    kiemTraKhoangNgay(f.ngayNhan, f.ngayTra);
    const soKhach = soNguyenDuong(f.soKhach, 'Số khách');
    return this.uow.chay(async r => {
      const sach = await r.donDatPhong.timTheoMa(maDon);
      if (!sach) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
      const phong = await r.phong.timTheoMaVaKhoa(sach.maPhong);
      if (!phong) throw new KhongTimThay('Không tìm thấy phòng');
      const don = await this.layDonCuaKhach(r, maKhachHang, maDon);
      if (!don.choPhepHuyDoi()) throw new LoiNghiepVu('Đơn đã nhận phòng, hoàn tất hoặc đã hủy nên không thể đổi', 'KHONG_THE_DOI');
      if (!phong.dangHoatDong()) throw new LoiNghiepVu('Phòng đang ngừng kinh doanh, không thể đổi ngày');
      if (!phong.kiemTraSucChua(soKhach)) throw new LoiNghiepVu(`Số khách vượt sức chứa của phòng (tối đa ${phong.sucChua} khách)`, 'VUOT_SUC_CHUA');
      if (f.ngayNhan === don.ngayNhan && f.ngayTra === don.ngayTra && soKhach === don.soKhach) {
        throw new LoiNghiepVu('Thông tin mới trùng với thông tin hiện tại của đơn');
      }
      const tg = await this.tinhGia.tinhTongTien(r, phong, f.ngayNhan, f.ngayTra);
      const gds = await r.giaoDich.dsTheoDon(don.maDon);
      if (gds.some(g => g.loaiGiaoDich === LoaiGiaoDich.DatCoc && g.trangThai === TrangThaiGiaoDich.ChoXuLy)) {
        throw new LoiNghiepVu('Đơn đang chờ chủ homestay đối chiếu khoản chuyển khoản đặt cọc, chưa đổi được. Hãy chờ chủ xác nhận rồi đổi.', 'CHO_DOI_SOAT');
      }
      const cocMoi = DonDatPhong.tinhTienCoc(tg.tongTien, env.tyLeCoc);
      const daDatCoc = don.trangThai === TrangThaiDon.DaCoc;
      if (daDatCoc) {
        // Đã đặt cọc: thay đổi không được làm tiền cọc yêu cầu vượt số đã thu (không có cơ chế thu bổ sung cọc).
        const daThu = gds.filter(g => g.trangThai === TrangThaiGiaoDich.ThanhCong && g.loaiGiaoDich === LoaiGiaoDich.DatCoc).reduce((s, g) => s + g.soTien, 0);
        if (cocMoi > daThu) {
          throw new LoiNghiepVu(`Thay đổi này làm tổng tiền tăng lên ${dinhDangTien(tg.tongTien)}, tiền cọc yêu cầu ${dinhDangTien(cocMoi)} vượt số đã cọc ${dinhDangTien(daThu)}. `
            + 'Đơn đã đặt cọc chỉ được đổi khi không làm tăng tiền cọc (ví dụ rút ngắn số đêm); nếu muốn kéo dài, hãy đặt thêm một đơn mới hoặc hủy đơn theo chính sách hủy.', 'DOI_TANG_COC');
        }
      }
      const cu = `${dinhDangNgay(don.ngayNhan)}-${dinhDangNgay(don.ngayTra)}, ${don.soKhach} khách`;
      await this.lich.moKhoaTheoDon(r, don.maDon);
      const trangThaiLich = don.trangThai === TrangThaiDon.DaCoc ? TrangThaiLich.DaDat : TrangThaiLich.DaGiuCho;
      await this.lich.khoaLich(r, phong.maPhong, f.ngayNhan, f.ngayTra, don.maDon, trangThaiLich); // lỗi -> rollback, lịch cũ giữ nguyên
      don.ngayNhan = f.ngayNhan; don.ngayTra = f.ngayTra; don.soKhach = soKhach;
      don.tongTien = tg.tongTien; if (!daDatCoc) don.tienCoc = cocMoi; // đã cọc thì giữ số tiền cọc đã thu
      await r.donDatPhong.capNhat(don);
      const moi = `${dinhDangNgay(don.ngayNhan)}-${dinhDangNgay(don.ngayTra)}, ${soKhach} khách`;
      await this.vongDoi.ghiGhiChu(r, don, `Khách đổi đơn: ${cu} -> ${moi}; tổng tiền mới ${dinhDangTien(don.tongTien)}`);
      const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
      await this.thongBao.gui(r, hs.maChuHomestay, 'Khách đổi đơn đặt phòng', `Đơn ${don.maDon} đổi từ ${cu} sang ${moi}. Tổng tiền mới ${dinhDangTien(don.tongTien)}.`);
      await this.thongBao.gui(r, don.maKhachHang, 'Đã đổi đơn đặt phòng', `Đơn ${don.maDon} đã đổi sang ${moi}. Tổng tiền mới ${dinhDangTien(don.tongTien)}.`);
      return don;
    });
  }
}
