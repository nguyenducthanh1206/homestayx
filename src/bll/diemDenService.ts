import { UnitOfWork } from '../dal/repositories.js';
import { DiemDen } from '../domain/khac.js';
import { VaiTro } from '../domain/enums.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { chuoiBatBuoc } from './kiemTra.js';
import { TepService } from './tepService.js';
import { laAnhCoSan } from '../util/media.js';

const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
export const KHOA_ANH_NEN = 'anhNenTrangBia';
export const ANH_NEN_MAC_DINH = '/img/hero.svg';
export const ANH_DIEM_DEN_MAC_DINH = '/img/rooms/mac-dinh.svg';

/** UC QuanLyDiemDen (bổ sung sau báo cáo): quản trị viên thêm địa điểm du lịch, chọn ảnh đại diện và ảnh nền trang bìa. */
export class DiemDenService {
  constructor(private readonly uow: UnitOfWork, private readonly tep: TepService) {}

  private chiQuanTri(n: NguoiDungBatKy) { if (n.vaiTro !== VaiTro.QuanTriVien) throw new KhongDuQuyen(); }
  /** Ảnh hợp lệ: tệp do chính quản trị viên này đã tải lên, hoặc ảnh minh họa có sẵn của hệ thống. */
  private kiemTraAnh(admin: NguoiDungBatKy, url: string): string {
    const m = /^\/media\/([A-Za-z0-9]+)\/[a-f0-9]{24}\.(jpg|png|gif|webp)$/.exec(url);
    if (!(m && m[1] === admin.maNguoiDung) && !laAnhCoSan(url)) throw new LoiNghiepVu('Ảnh không hợp lệ, hãy tải ảnh lên lại');
    return url;
  }
  private async xoaTepCu(admin: NguoiDungBatKy, cu: string | null, moi: string | null) { if (cu && cu !== moi) await this.tep.xoa(admin.maNguoiDung, cu); }

  /** Danh sách địa điểm kèm số homestay (quản trị) . */
  async ds(): Promise<{ diemDen: DiemDen; soHomestay: number }[]> {
    const r = this.uow.doc();
    const dem = new Map<string, number>();
    for (const h of await r.homestay.dsTatCa()) dem.set(h.tinhThanh, (dem.get(h.tinhThanh) ?? 0) + 1);
    return (await r.diemDen.ds()).map(d => ({ diemDen: d, soHomestay: dem.get(d.tenDiemDen) ?? 0 }))
      .sort((a, b) => b.soHomestay - a.soHomestay || a.diemDen.tenDiemDen.localeCompare(b.diemDen.tenDiemDen, 'vi'));
  }
  async dsTen(): Promise<string[]> { return (await this.uow.doc().diemDen.ds()).map(d => d.tenDiemDen).sort((a, b) => a.localeCompare(b, 'vi')); }

  async them(admin: NguoiDungBatKy, ten: unknown, anh: unknown): Promise<DiemDen> {
    this.chiQuanTri(admin);
    const tenDd = chuoiBatBuoc(ten, 'Tên địa điểm', 100);
    const url = typeof anh === 'string' && anh.trim() ? this.kiemTraAnh(admin, anh.trim()) : null;
    return this.uow.chay(async r => {
      if ((await r.diemDen.ds()).some(d => boDau(d.tenDiemDen) === boDau(tenDd))) throw new LoiNghiepVu('Địa điểm này đã có trong danh sách');
      const d = new DiemDen({ maDiemDen: await r.ma.tiepTheo('DD'), tenDiemDen: tenDd, anhDaiDien: url, ngayTao: new Date() });
      await r.diemDen.them(d);
      return d;
    }).then(d => { this.tep.manifest.datDiemDen(d.tenDiemDen, d.anhDaiDien); return d; });
  }
  async doiAnh(admin: NguoiDungBatKy, ma: string, anh: unknown): Promise<void> {
    this.chiQuanTri(admin);
    if (typeof anh !== 'string' || !anh.trim()) throw new LoiNghiepVu('Hãy chọn ảnh để tải lên');
    const url = this.kiemTraAnh(admin, anh.trim());
    const cu = await this.uow.chay(async r => {
      const d = await r.diemDen.timTheoMa(ma);
      if (!d) throw new KhongTimThay('Không tìm thấy địa điểm');
      await r.diemDen.datAnh(ma, url);
      return { ten: d.tenDiemDen, cu: d.anhDaiDien };
    });
    this.tep.manifest.datDiemDen(cu.ten, url);
    await this.xoaTepCu(admin, cu.cu, url);
  }
  async xoa(admin: NguoiDungBatKy, ma: string): Promise<void> {
    this.chiQuanTri(admin);
    const cu = await this.uow.chay(async r => {
      const d = await r.diemDen.timTheoMa(ma);
      if (!d) throw new KhongTimThay('Không tìm thấy địa điểm');
      if ((await r.homestay.dsTatCa()).some(h => h.tinhThanh === d.tenDiemDen)) throw new LoiNghiepVu('Địa điểm đang có homestay, không thể xóa');
      await r.diemDen.xoa(ma);
      return { ten: d.tenDiemDen, cu: d.anhDaiDien };
    });
    this.tep.manifest.datDiemDen(cu.ten, null);
    await this.xoaTepCu(admin, cu.cu, null);
  }

  /** Ảnh nền trang bìa: null nghĩa là dùng cảnh minh họa mặc định. */
  anhNen(): Promise<string | null> { return this.uow.doc().cauHinh.lay(KHOA_ANH_NEN); }
  async datAnhNen(admin: NguoiDungBatKy, anh: unknown): Promise<void> {
    this.chiQuanTri(admin);
    const url = typeof anh === 'string' && anh.trim() ? this.kiemTraAnh(admin, anh.trim()) : null;
    if (url === null) throw new LoiNghiepVu('Hãy chọn ảnh để tải lên');
    const cu = await this.uow.chay(async r => { const c = await r.cauHinh.lay(KHOA_ANH_NEN); await r.cauHinh.dat(KHOA_ANH_NEN, url); return c; });
    this.tep.manifest.datNen(url);
    await this.xoaTepCu(admin, cu, url);
  }
  async datLaiAnhNen(admin: NguoiDungBatKy): Promise<void> {
    this.chiQuanTri(admin);
    const cu = await this.uow.chay(async r => { const c = await r.cauHinh.lay(KHOA_ANH_NEN); await r.cauHinh.dat(KHOA_ANH_NEN, null); return c; });
    this.tep.manifest.datNen(null);
    await this.xoaTepCu(admin, cu, null);
  }
}
