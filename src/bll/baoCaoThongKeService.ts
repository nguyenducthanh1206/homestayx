import { UnitOfWork } from '../dal/repositories.js';
import { Homestay, Phong } from '../domain/homestay.js';
import { LoaiGiaoDich, TrangThaiPhong, VaiTro } from '../domain/enums.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { KhongDuQuyen, LoiNghiepVu } from '../util/loi.js';
import { ngayDauThang, ngayDauThangSau, soNgayGiua } from '../util/ngay.js';

export interface DongBaoCaoPhong { maPhong: string; tenPhong: string; tenHomestay: string; soDemBan: number; soDemCoTheBan: number; tyLeLapDay: number; doanhThu: number }
export interface BaoCaoThang {
  thang: number; nam: number; doanhThu: number; tongThu: number; tongHoan: number;
  soDemDaBan: number; soDemCoTheBan: number; tyLeLapDay: number; soPhong: number; chiTiet: DongBaoCaoPhong[];
}

/** UC BaoCaoThongKe (FR9): doanh thu thực thu và tỉ lệ lấp đầy phòng theo tháng. */
export class BaoCaoThongKeService {
  constructor(private readonly uow: UnitOfWork) {}

  async homestayCuaNguoi(nguoi: NguoiDungBatKy): Promise<Homestay[]> {
    const r = this.uow.doc();
    return nguoi.vaiTro === VaiTro.QuanTriVien ? r.homestay.dsTatCa() : r.homestay.dsTheoChu(nguoi.maNguoiDung);
  }

  async baoCao(nguoi: NguoiDungBatKy, thang: number, nam: number, maHomestay?: string): Promise<BaoCaoThang> {
    if (nguoi.vaiTro !== VaiTro.ChuHomestay && nguoi.vaiTro !== VaiTro.QuanTriVien) throw new KhongDuQuyen();
    if (!Number.isInteger(thang) || thang < 1 || thang > 12 || !Number.isInteger(nam) || nam < 2000 || nam > 2100) {
      throw new LoiNghiepVu('Tháng hoặc năm báo cáo không hợp lệ');
    }
    const r = this.uow.doc();
    let hs = await this.homestayCuaNguoi(nguoi);
    if (maHomestay) {
      hs = hs.filter(h => h.maHomestay === maHomestay);
      if (!hs.length) throw new KhongDuQuyen('Bạn không có quyền xem báo cáo của homestay này');
    }
    const tenHS = new Map(hs.map(h => [h.maHomestay, h.tenHomestay]));
    const phongs: Phong[] = [];
    for (const h of hs) phongs.push(...(await r.phong.dsTheoHomestay(h.maHomestay)));
    const hoatDong = phongs.filter(p => p.trangThai === TrangThaiPhong.HoatDong);
    const maPhongs = phongs.map(p => p.maPhong);

    const tu = ngayDauThang(thang, nam); const den = ngayDauThangSau(thang, nam);
    const soNgay = soNgayGiua(tu, den);
    const donBan = await r.donDatPhong.dsDaBanTrongKhoang(maPhongs, tu, den);
    const demBan = new Map<string, number>();
    for (const d of donBan) {
      const dem = Math.max(0, soNgayGiua(d.ngayNhan > tu ? d.ngayNhan : tu, d.ngayTra < den ? d.ngayTra : den));
      demBan.set(d.maPhong, (demBan.get(d.maPhong) ?? 0) + dem);
    }
    // Giao dịch thành công trong tháng theo giờ Việt Nam (UTC+7)
    const gdTu = new Date(`${tu}T00:00:00+07:00`); const gdDen = new Date(`${den}T00:00:00+07:00`);
    const gds = await r.giaoDich.dsThanhCongTrongKy(maPhongs, gdTu, gdDen);
    const thuPhong = new Map<string, number>();
    let tongThu = 0; let tongHoan = 0;
    for (const g of gds) {
      const dau = g.loaiGiaoDich === LoaiGiaoDich.HoanTien ? -1 : 1;
      if (dau > 0) tongThu += g.soTien; else tongHoan += g.soTien;
      thuPhong.set(g.maPhong, (thuPhong.get(g.maPhong) ?? 0) + dau * g.soTien);
    }
    const chiTiet: DongBaoCaoPhong[] = [];
    let tongBan = 0; let tongCoThe = 0;
    for (const p of hoatDong) {
      const khoa = await r.lichPhong.demKhoaThuCong([p.maPhong], tu, den);
      const coThe = Math.max(0, soNgay - khoa);
      const ban = Math.min(demBan.get(p.maPhong) ?? 0, coThe || (demBan.get(p.maPhong) ?? 0));
      tongBan += ban; tongCoThe += coThe;
      chiTiet.push({ maPhong: p.maPhong, tenPhong: p.tenPhong, tenHomestay: tenHS.get(p.maHomestay) ?? '', soDemBan: ban, soDemCoTheBan: coThe, tyLeLapDay: coThe ? Math.round(ban / coThe * 1000) / 10 : 0, doanhThu: thuPhong.get(p.maPhong) ?? 0 });
    }
    // phòng không còn hoạt động nhưng vẫn có doanh thu trong tháng
    for (const p of phongs.filter(x => x.trangThai !== TrangThaiPhong.HoatDong)) {
      if (thuPhong.has(p.maPhong)) chiTiet.push({ maPhong: p.maPhong, tenPhong: `${p.tenPhong} (ngừng)`, tenHomestay: tenHS.get(p.maHomestay) ?? '', soDemBan: demBan.get(p.maPhong) ?? 0, soDemCoTheBan: 0, tyLeLapDay: 0, doanhThu: thuPhong.get(p.maPhong)! });
    }
    return {
      thang, nam, doanhThu: tongThu - tongHoan, tongThu, tongHoan, soDemDaBan: tongBan, soDemCoTheBan: tongCoThe,
      tyLeLapDay: tongCoThe ? Math.round(tongBan / tongCoThe * 1000) / 10 : 0, soPhong: hoatDong.length, chiTiet
    };
  }
}
