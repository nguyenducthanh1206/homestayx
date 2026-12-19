import { Repositories, UnitOfWork } from '../dal/repositories.js';
import { ThongBao } from '../domain/khac.js';

/** Phát sinh và quản lý thông báo trong ứng dụng (FR5, FR8). */
export class ThongBaoService {
  constructor(private readonly uow: UnitOfWork) {}

  async gui(r: Repositories, maNguoiDung: string, tieuDe: string, noiDung: string): Promise<void> {
    await r.thongBao.them(new ThongBao({
      maThongBao: await r.ma.tiepTheo('TB'), maNguoiDung, tieuDe, noiDung, thoiDiem: new Date(), daXem: false
    }));
  }
  async guiChoQuanTri(r: Repositories, tieuDe: string, noiDung: string): Promise<void> {
    for (const q of await r.nguoiDung.dsQuanTriVien()) await this.gui(r, q.maNguoiDung, tieuDe, noiDung);
  }
  xemThongBao(maNguoiDung: string): Promise<ThongBao[]> { return this.uow.doc().thongBao.dsTheoNguoi(maNguoiDung); }
  demChuaXem(maNguoiDung: string): Promise<number> { return this.uow.doc().thongBao.demChuaXem(maNguoiDung); }
  danhDauDaXem(maThongBao: string, maNguoiDung: string): Promise<void> {
    return this.uow.chay(r => r.thongBao.danhDauDaXem(maThongBao, maNguoiDung));
  }
  danhDauTatCaDaXem(maNguoiDung: string): Promise<void> {
    return this.uow.chay(r => r.thongBao.danhDauTatCaDaXem(maNguoiDung));
  }
}
