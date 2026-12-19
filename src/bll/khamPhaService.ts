import { UnitOfWork } from '../dal/repositories.js';
import { Homestay } from '../domain/homestay.js';
import { KhongTimThay } from '../util/loi.js';
import { DanhGiaHienThi } from '../dal/khacRepository.js';

const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
export const slug = (s: string) => boDau(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export interface DiemDen { tinhThanh: string; slug: string; anh: string; soHomestay: number; luotKhach: number }
export interface HomestayNoiBat {
  homestay: Homestay; anh: string; giaTu: number | null; soPhong: number; soDanhGia: number; diemTb: number | null;
}

/** UC KhamPhaHomestay (bổ sung sau báo cáo): điểm đến và homestay nổi bật ở trang bìa, trang homestay. */
export class KhamPhaService {
  constructor(private readonly uow: UnitOfWork) {}

  /** Điểm đến xếp hạng theo số lượt khách đã lưu trú (nhiều nhất trước); bằng nhau thì theo số homestay. */
  async diemDenNoiBat(): Promise<DiemDen[]> {
    const r = this.uow.doc();
    const [dd, ds, luot] = [await r.diemDen.ds(), await r.homestay.dsTatCa(), await r.donDatPhong.demLuotKhachTheoTinh()];
    const dem = new Map<string, number>();
    for (const h of ds) dem.set(h.tinhThanh, (dem.get(h.tinhThanh) ?? 0) + 1);
    // chỉ địa điểm quản trị viên đã tạo và đang có homestay mới lên bảng xếp hạng
    return dd.filter(d => (dem.get(d.tenDiemDen) ?? 0) > 0)
      .map(d => ({ tinhThanh: d.tenDiemDen, slug: slug(d.tenDiemDen), anh: d.anhDaiDien ?? '/img/rooms/mac-dinh.svg', soHomestay: dem.get(d.tenDiemDen)!, luotKhach: luot.get(d.tenDiemDen) ?? 0 }))
      .sort((a, b) => b.luotKhach - a.luotKhach || b.soHomestay - a.soHomestay || a.tinhThanh.localeCompare(b.tinhThanh, 'vi'));
  }

  /** Các khu vực nổi bật ở trang bìa: tối đa `soKhu` điểm đến có lượt khách cao nhất, kèm homestay nổi bật của từng nơi. */
  async khuVucNoiBat(soKhu = 5, soHomestay = 12): Promise<{ diemDen: DiemDen; homestay: HomestayNoiBat[] }[]> {
    const top = (await this.diemDenNoiBat()).filter(d => d.luotKhach > 0).slice(0, soKhu);
    const kq = [];
    for (const d of top) kq.push({ diemDen: d, homestay: await this.homestayNoiBat(d.tinhThanh, soHomestay) });
    return kq;
  }

  private async dungThe(hs: Homestay[]): Promise<HomestayNoiBat[]> {
    const r = this.uow.doc();
    const tk = await r.danhGia.thongKeTheoHomestay();
    const kq: HomestayNoiBat[] = [];
    for (const h of hs) {
      const phongs = (await r.phong.dsTheoHomestay(h.maHomestay)).filter(p => p.trangThai === 'HoatDong');
      const bg = await r.bangGia.dsTheoNhieuPhong(phongs.map(p => p.maPhong));
      const gia = phongs.flatMap(p => (bg.get(p.maPhong) ?? []).map(x => x.giaTien));
      const t = tk.get(h.maHomestay);
      kq.push({ homestay: h, anh: phongs[0]?.anhDaiDien() ?? '/img/rooms/mac-dinh.svg', giaTu: gia.length ? Math.min(...gia) : null,
        soPhong: phongs.length, soDanhGia: t?.soDanhGia ?? 0, diemTb: t ? t.diemTb : null });
    }
    return kq;
  }

  /** Homestay của một điểm đến, xếp theo điểm đánh giá rồi số đánh giá. */
  async homestayNoiBat(tinhThanh: string, gioiHan = 8): Promise<HomestayNoiBat[]> {
    const ds = (await this.uow.doc().homestay.dsTatCa()).filter(h => h.tinhThanh === tinhThanh);
    const the = (await this.dungThe(ds)).filter(x => x.soPhong > 0);
    the.sort((a, b) => (b.diemTb ?? 0) - (a.diemTb ?? 0) || b.soDanhGia - a.soDanhGia || a.homestay.tenHomestay.localeCompare(b.homestay.tenHomestay, 'vi'));
    return the.slice(0, gioiHan);
  }

  async chiTietHomestay(maHomestay: string, trang = 1) {
    const r = this.uow.doc();
    const h = await r.homestay.timTheoMa(maHomestay);
    if (!h) throw new KhongTimThay('Không tìm thấy homestay');
    const [the] = await this.dungThe([h]);
    const phongs = (await r.phong.dsTheoHomestay(maHomestay)).filter(p => p.trangThai === 'HoatDong');
    const bg = await r.bangGia.dsTheoNhieuPhong(phongs.map(p => p.maPhong));
    const dsPhong = phongs.map(p => ({ phong: p, homestay: h, giaTu: Math.min(...(bg.get(p.maPhong) ?? []).map(x => x.giaTien), Infinity) }))
      .filter(x => Number.isFinite(x.giaTu));
    const moiTrang = 10;
    const tongDanhGia = await r.danhGia.demTheoHomestay(maHomestay);
    const soTrang = Math.max(1, Math.ceil(tongDanhGia / moiTrang)); trang = Math.min(Math.max(1, trang), soTrang);
    const danhGia: DanhGiaHienThi[] = await r.danhGia.dsTheoHomestay(maHomestay, moiTrang, (trang - 1) * moiTrang);
    const ph = await r.phanHoi.dsTheoNhieuDanhGia(danhGia.map(x => x.danhGia.maDanhGia));
    for (const x of danhGia) x.phanHoi = ph.get(x.danhGia.maDanhGia) ?? [];
    const chinhSach = await r.chinhSachHuy.dsTheoHomestay(maHomestay);
    return { the, dsPhong, danhGia, chinhSach, trang, soTrang, tongDanhGia };
  }
}
