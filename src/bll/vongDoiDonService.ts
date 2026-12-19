import { Repositories } from '../dal/repositories.js';
import { DonDatPhong, LichSuTrangThai } from '../domain/don.js';
import { TrangThaiDon } from '../domain/enums.js';

/** Chuyển trạng thái đơn theo đồ thị BR5 (RBTV07) và ghi lịch sử (FR5). */
export class VongDoiDonService {
  async ghiTaoMoi(r: Repositories, don: DonDatPhong, ghiChu = 'Khách tạo đơn đặt phòng'): Promise<void> {
    await this.ghi(r, don.maDon, null, don.trangThai, ghiChu);
  }
  async chuyenTrangThai(r: Repositories, don: DonDatPhong, ttMoi: TrangThaiDon, ghiChu: string): Promise<void> {
    const cu = don.chuyenTrangThai(ttMoi); // ném lỗi nếu chuyển không hợp lệ
    await r.donDatPhong.capNhat(don);
    await this.ghi(r, don.maDon, cu, ttMoi, ghiChu);
  }
  /** Ghi một dòng lịch sử không đổi trạng thái (ví dụ: đổi ngày/số khách). */
  async ghiGhiChu(r: Repositories, don: DonDatPhong, ghiChu: string): Promise<void> {
    await this.ghi(r, don.maDon, don.trangThai, don.trangThai, ghiChu);
  }
  private async ghi(r: Repositories, maDon: string, cu: TrangThaiDon | null, moi: TrangThaiDon, ghiChu: string): Promise<void> {
    await r.lichSu.them(new LichSuTrangThai({ maLichSu: await r.ma.tiepTheo('LS'), maDon, trangThaiCu: cu, trangThaiMoi: moi, thoiDiem: new Date(), ghiChu }));
  }
}
