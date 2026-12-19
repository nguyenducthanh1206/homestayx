import { Repositories, UnitOfWork } from '../dal/repositories.js';
import { Homestay } from '../domain/homestay.js';
import { LoaiGiaoDich, TrangThaiDon, TrangThaiPhong, TrangThaiTaiKhoan, VaiTro } from '../domain/enums.js';
import { KhongDuQuyen } from '../util/loi.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { homNay, ngayDauThang, ngayDauThangSau, soNgayGiua } from '../util/ngay.js';

export interface DiemThang { thang: string; nhan: string; doanhThu: number }
export interface DongHomestay {
  homestay: Homestay; soPhong: number; doanhThuThang: number; soDemBan: number; tyLeLapDay: number;
  soDanhGia: number; diemTb: number | null; donChoXacNhan: number;
}
export interface TongQuanChu {
  dong: DongHomestay[]; chuoi: DiemThang[];
  tong: { soHomestay: number; soPhong: number; doanhThuThang: number; tyLeLapDay: number; soDanhGia: number; diemTb: number | null; donChoXacNhan: number; donSapToi: number };
}
export interface DongDiemDen { tinhThanh: string; soHomestay: number; luotKhach: number; doanhThuThang: number; diemTb: number | null }
export interface DongChu {
  maChu: string; hoTen: string; email: string; trangThai: TrangThaiTaiKhoan; soHomestay: number; soPhong: number; doanhThuThang: number; diemTb: number | null;
}
export interface TongQuanNenTang {
  soKhach: number; soChu: number; soHomestay: number; soPhong: number; donMoiThang: number; doanhThuThang: number; tyLeLapDay: number; soDoiTacChoDuyet: number;
  chuoi: DiemThang[]; diemDen: DongDiemDen[]; topHomestay: { homestay: Homestay; doanhThu: number; diemTb: number | null }[]; chu: DongChu[];
}

const khoaThang = (ngay: string) => ngay.slice(0, 7);
const nhanThang = (k: string) => `${k.slice(5)}/${k.slice(2, 4)}`;

/** Thống kê kinh doanh: chủ homestay xem phần của mình, quản trị viên xem toàn nền tảng. */
export class ThongKeService {
  constructor(private readonly uow: UnitOfWork) {}

  private sauThangGanNhat(soThang: number): string[] {
    const hn = homNay(); let nam = Number(hn.slice(0, 4)); let thang = Number(hn.slice(5, 7));
    const kq: string[] = [];
    for (let i = 0; i < soThang; i++) { kq.unshift(`${nam}-${String(thang).padStart(2, '0')}`); thang--; if (thang === 0) { thang = 12; nam--; } }
    return kq;
  }

  /** Doanh thu thực thu (thu - hoàn) theo tháng và theo phòng trong `soThang` tháng gần nhất. */
  private async doanhThu(r: Repositories, maPhongs: string[], soThang: number) {
    const cac = this.sauThangGanNhat(soThang);
    const tu = ngayDauThang(Number(cac[0].slice(5)), Number(cac[0].slice(0, 4)));
    const den = ngayDauThangSau(Number(cac[cac.length - 1].slice(5)), Number(cac[cac.length - 1].slice(0, 4)));
    const gds = await r.giaoDich.dsThanhCongTrongKy(maPhongs, new Date(`${tu}T00:00:00+07:00`), new Date(`${den}T00:00:00+07:00`));
    const theoThang = new Map<string, number>(cac.map(k => [k, 0]));
    const phongThangNay = new Map<string, number>();
    const thangNay = cac[cac.length - 1];
    for (const g of gds) {
      const dau = g.loaiGiaoDich === LoaiGiaoDich.HoanTien ? -1 : 1;
      const k = khoaThang(new Date(g.thoiDiem.getTime() + 7 * 3600000).toISOString());
      theoThang.set(k, (theoThang.get(k) ?? 0) + dau * g.soTien);
      if (k === thangNay) phongThangNay.set(g.maPhong, (phongThangNay.get(g.maPhong) ?? 0) + dau * g.soTien);
    }
    const chuoi: DiemThang[] = cac.map(k => ({ thang: k, nhan: nhanThang(k), doanhThu: theoThang.get(k) ?? 0 }));
    return { chuoi, phongThangNay };
  }

  /** Số đêm bán được trong tháng hiện tại theo phòng. */
  private async demBanThangNay(r: Repositories, maPhongs: string[]) {
    const hn = homNay(); const thang = Number(hn.slice(5, 7)); const nam = Number(hn.slice(0, 4));
    const tu = ngayDauThang(thang, nam); const den = ngayDauThangSau(thang, nam);
    const dem = new Map<string, number>();
    for (const d of await r.donDatPhong.dsDaBanTrongKhoang(maPhongs, tu, den)) {
      const n = Math.max(0, soNgayGiua(d.ngayNhan > tu ? d.ngayNhan : tu, d.ngayTra < den ? d.ngayTra : den));
      dem.set(d.maPhong, (dem.get(d.maPhong) ?? 0) + n);
    }
    return { dem, soNgay: soNgayGiua(tu, den), tu, den };
  }

  async tongQuanChu(nguoi: NguoiDungBatKy): Promise<TongQuanChu> {
    if (nguoi.vaiTro !== VaiTro.ChuHomestay) throw new KhongDuQuyen();
    const r = this.uow.doc();
    const hs = await r.homestay.dsTheoChu(nguoi.maNguoiDung);
    const phongs: { maPhong: string; maHomestay: string; trangThai: string }[] = [];
    for (const h of hs) for (const p of await r.phong.dsTheoHomestay(h.maHomestay)) phongs.push({ maPhong: p.maPhong, maHomestay: p.maHomestay, trangThai: p.trangThai });
    const maPhongs = phongs.map(p => p.maPhong);
    const { chuoi, phongThangNay } = await this.doanhThu(r, maPhongs, 6);
    const { dem, soNgay, tu, den } = await this.demBanThangNay(r, maPhongs);
    const tk = await r.danhGia.thongKeTheoHomestay();
    const dong: DongHomestay[] = [];
    for (const h of hs) {
      const ps = phongs.filter(p => p.maHomestay === h.maHomestay); const hd = ps.filter(p => p.trangThai === TrangThaiPhong.HoatDong);
      const khoa = await r.lichPhong.demKhoaThuCong(hd.map(p => p.maPhong), tu, den);
      const coThe = Math.max(0, hd.length * soNgay - khoa);
      const ban = ps.reduce((t, p) => t + (dem.get(p.maPhong) ?? 0), 0);
      const t = tk.get(h.maHomestay);
      dong.push({
        homestay: h, soPhong: hd.length, doanhThuThang: ps.reduce((a, p) => a + (phongThangNay.get(p.maPhong) ?? 0), 0), soDemBan: ban,
        tyLeLapDay: coThe ? Math.round(Math.min(ban, coThe) / coThe * 1000) / 10 : 0, soDanhGia: t?.soDanhGia ?? 0, diemTb: t?.diemTb ?? null,
        donChoXacNhan: await r.donDatPhong.demTheoPhong(ps.map(p => p.maPhong), [TrangThaiDon.ChoXacNhan])
      });
    }
    const soPhong = dong.reduce((a, d) => a + d.soPhong, 0);
    const tongDanhGia = dong.reduce((a, d) => a + d.soDanhGia, 0);
    const lap = soPhong ? Math.round(dong.reduce((a, d) => a + d.tyLeLapDay * d.soPhong, 0) / soPhong * 10) / 10 : 0;
    return {
      dong, chuoi, tong: {
        soHomestay: hs.length, soPhong, doanhThuThang: dong.reduce((a, d) => a + d.doanhThuThang, 0), tyLeLapDay: lap, soDanhGia: tongDanhGia,
        diemTb: tongDanhGia ? Math.round(dong.reduce((a, d) => a + (d.diemTb ?? 0) * d.soDanhGia, 0) / tongDanhGia * 10) / 10 : null,
        donChoXacNhan: dong.reduce((a, d) => a + d.donChoXacNhan, 0),
        donSapToi: await r.donDatPhong.demTheoPhong(maPhongs, [TrangThaiDon.DaXacNhan, TrangThaiDon.DaCoc])
      }
    };
  }

  async tongQuanNenTang(nguoi: NguoiDungBatKy): Promise<TongQuanNenTang> {
    if (nguoi.vaiTro !== VaiTro.QuanTriVien) throw new KhongDuQuyen();
    const r = this.uow.doc();
    const [hs, phongs, don, soVaiTro, tk, luot] = [await r.homestay.dsTatCa(), await r.phong.dsRutGon(), await r.donDatPhong.dsTatCa(),
      await r.nguoiDung.demTheoVaiTro(), await r.danhGia.thongKeTheoHomestay(), await r.donDatPhong.demLuotKhachTheoTinh()];
    const maPhongs = phongs.map(p => p.maPhong);
    const { chuoi, phongThangNay } = await this.doanhThu(r, maPhongs, 6);
    const { dem, soNgay, tu, den } = await this.demBanThangNay(r, maPhongs);
    const hdPhong = phongs.filter(p => p.trangThai === TrangThaiPhong.HoatDong);
    const khoa = await r.lichPhong.demKhoaThuCong(hdPhong.map(p => p.maPhong), tu, den);
    const coThe = Math.max(0, hdPhong.length * soNgay - khoa);
    const banTong = phongs.reduce((a, p) => a + (dem.get(p.maPhong) ?? 0), 0);

    const dtHs = new Map<string, number>();
    for (const p of phongs) dtHs.set(p.maHomestay, (dtHs.get(p.maHomestay) ?? 0) + (phongThangNay.get(p.maPhong) ?? 0));
    const tuThang = new Date(`${tu}T00:00:00+07:00`).getTime();
    const donMoiThang = don.filter(d => d.ngayTao.getTime() >= tuThang).length;

    const nhomTinh = new Map<string, Homestay[]>();
    for (const h of hs) (nhomTinh.get(h.tinhThanh) ?? nhomTinh.set(h.tinhThanh, []).get(h.tinhThanh)!).push(h);
    const diemDen: DongDiemDen[] = [...nhomTinh].map(([tinhThanh, ds]) => {
      const so = ds.reduce((a, h) => a + (tk.get(h.maHomestay)?.soDanhGia ?? 0), 0);
      return {
        tinhThanh, soHomestay: ds.length, luotKhach: luot.get(tinhThanh) ?? 0, doanhThuThang: ds.reduce((a, h) => a + (dtHs.get(h.maHomestay) ?? 0), 0),
        diemTb: so ? Math.round(ds.reduce((a, h) => a + (tk.get(h.maHomestay)?.diemTb ?? 0) * (tk.get(h.maHomestay)?.soDanhGia ?? 0), 0) / so * 10) / 10 : null
      };
    }).sort((a, b) => b.luotKhach - a.luotKhach || a.tinhThanh.localeCompare(b.tinhThanh, 'vi'));

    const topHomestay = hs.map(h => ({ homestay: h, doanhThu: dtHs.get(h.maHomestay) ?? 0, diemTb: tk.get(h.maHomestay)?.diemTb ?? null }))
      .sort((a, b) => b.doanhThu - a.doanhThu).slice(0, 5);

    const chu: DongChu[] = [];
    for (const c of await r.nguoiDung.dsThongTinTheoVaiTro(VaiTro.ChuHomestay)) {
      const hc = hs.filter(h => h.maChuHomestay === c.maNguoiDung);
      const so = hc.reduce((a, h) => a + (tk.get(h.maHomestay)?.soDanhGia ?? 0), 0);
      chu.push({
        maChu: c.maNguoiDung, hoTen: c.hoTen, email: c.email, trangThai: c.trangThaiTK, soHomestay: hc.length,
        soPhong: phongs.filter(p => hc.some(h => h.maHomestay === p.maHomestay)).length, doanhThuThang: hc.reduce((a, h) => a + (dtHs.get(h.maHomestay) ?? 0), 0),
        diemTb: so ? Math.round(hc.reduce((a, h) => a + (tk.get(h.maHomestay)?.diemTb ?? 0) * (tk.get(h.maHomestay)?.soDanhGia ?? 0), 0) / so * 10) / 10 : null
      });
    }
    chu.sort((a, b) => b.doanhThuThang - a.doanhThuThang || a.hoTen.localeCompare(b.hoTen, 'vi'));
    return {
      soKhach: soVaiTro[VaiTro.KhachHang] ?? 0, soChu: soVaiTro[VaiTro.ChuHomestay] ?? 0, soHomestay: hs.length, soPhong: phongs.length,
      donMoiThang, doanhThuThang: chuoi[chuoi.length - 1].doanhThu, tyLeLapDay: coThe ? Math.round(Math.min(banTong, coThe) / coThe * 1000) / 10 : 0,
      soDoiTacChoDuyet: await r.donDoiTac.demChoDuyet(), chuoi, diemDen, topHomestay, chu
    };
  }

  /** Khóa hoặc mở tài khoản chủ homestay (quản trị viên). */
  async datTrangThaiChu(admin: NguoiDungBatKy, maChu: string, khoa: boolean): Promise<void> {
    if (admin.vaiTro !== VaiTro.QuanTriVien) throw new KhongDuQuyen();
    await this.uow.chay(async r => {
      const c = await r.nguoiDung.timTheoMa(maChu);
      if (!c || c.vaiTro !== VaiTro.ChuHomestay) throw new KhongDuQuyen('Chỉ khóa/mở được tài khoản chủ homestay');
      await r.nguoiDung.datTrangThaiTaiKhoan(maChu, khoa ? TrangThaiTaiKhoan.TamKhoa : TrangThaiTaiKhoan.HoatDong);
    });
  }
}
