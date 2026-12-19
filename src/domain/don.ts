import { LoaiGiaoDich, NHAN_TRANG_THAI_DON, PhuongThucThanhToan, TrangThaiDon, TrangThaiGiaoDich } from './enums.js';
import { LoiNghiepVu } from '../util/loi.js';
import { soNgayGiua } from '../util/ngay.js';

const T = TrangThaiDon;
/** RBTV07 / BR5: đồ thị chuyển trạng thái một chiều của đơn đặt phòng. */
export const CHUYEN_TRANG_THAI_HOP_LE: Record<TrangThaiDon, TrangThaiDon[]> = {
  [T.ChoXacNhan]: [T.DaXacNhan, T.DaHuy],
  [T.DaXacNhan]: [T.DaCoc, T.DaHuy],
  [T.DaCoc]: [T.DaNhanPhong, T.DaHuy],
  [T.DaNhanPhong]: [T.HoanTat],
  [T.HoanTat]: [],
  [T.DaHuy]: []
};
/** Các trạng thái đơn còn hiệu lực (đang giữ lịch phòng). */
export const TRANG_THAI_CON_HIEU_LUC = [T.ChoXacNhan, T.DaXacNhan, T.DaCoc, T.DaNhanPhong];

export interface DonDatPhongProps {
  maDon: string; maKhachHang: string; maPhong: string; ngayNhan: string; ngayTra: string; soKhach: number;
  tongTien: number; tienCoc: number; trangThai: TrangThaiDon; lyDoHuy: string | null; ngayTao: Date;
}
export interface DonDatPhong extends DonDatPhongProps {}
export class DonDatPhong {
  constructor(p: DonDatPhongProps) { Object.assign(this, p); }

  soDem(): number { return soNgayGiua(this.ngayNhan, this.ngayTra); }
  /** BR2: tiền cọc = tỉ lệ cọc × tổng tiền (làm tròn đến đồng). */
  static tinhTienCoc(tongTien: number, tyLe: number): number { return Math.round(tongTien * tyLe); }
  nhan(): string { return NHAN_TRANG_THAI_DON[this.trangThai]; }
  conHieuLuc(): boolean { return TRANG_THAI_CON_HIEU_LUC.includes(this.trangThai); }
  /** Khách chỉ được hủy/đổi khi chưa nhận phòng (UC HuyDoiDatPhong - điều kiện tiên quyết). */
  choPhepHuyDoi(): boolean { return [T.ChoXacNhan, T.DaXacNhan, T.DaCoc].includes(this.trangThai); }
  soNgayTruocNhan(homNay: string): number { return soNgayGiua(homNay, this.ngayNhan); }

  /** RBTV07: chỉ cho phép chuyển trạng thái theo đồ thị BR5. Trả về trạng thái cũ. */
  chuyenTrangThai(ttMoi: TrangThaiDon): TrangThaiDon {
    if (!CHUYEN_TRANG_THAI_HOP_LE[this.trangThai].includes(ttMoi)) {
      throw new LoiNghiepVu(`Không thể chuyển đơn từ "${NHAN_TRANG_THAI_DON[this.trangThai]}" sang "${NHAN_TRANG_THAI_DON[ttMoi]}"`, 'CHUYEN_TRANG_THAI');
    }
    const cu = this.trangThai;
    this.trangThai = ttMoi;
    return cu;
  }
}

export interface LichSuTrangThaiProps {
  maLichSu: string; maDon: string; trangThaiCu: TrangThaiDon | null; trangThaiMoi: TrangThaiDon; thoiDiem: Date; ghiChu: string | null;
}
export interface LichSuTrangThai extends LichSuTrangThaiProps {}
export class LichSuTrangThai {
  constructor(p: LichSuTrangThaiProps) { Object.assign(this, p); }
}

export interface GiaoDichThanhToanProps {
  maGiaoDich: string; maDon: string; loaiGiaoDich: LoaiGiaoDich; soTien: number; phuongThuc: PhuongThucThanhToan;
  maThamChieu: string | null; thoiDiem: Date; trangThai: TrangThaiGiaoDich;
}
export interface GiaoDichThanhToan extends GiaoDichThanhToanProps {}
export class GiaoDichThanhToan {
  constructor(p: GiaoDichThanhToanProps) { Object.assign(this, p); }
  xacNhanThanhCong(maThamChieu: string | null): void {
    this.trangThai = TrangThaiGiaoDich.ThanhCong;
    if (maThamChieu) this.maThamChieu = maThamChieu;
  }
  ghiNhanThatBai(): void { this.trangThai = TrangThaiGiaoDich.ThatBai; }
  daThanhCong(): boolean { return this.trangThai === TrangThaiGiaoDich.ThanhCong; }
}
