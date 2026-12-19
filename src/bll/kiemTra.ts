import { LoiNghiepVu } from '../util/loi.js';
import { homNay, laNgayHopLe, soNgayGiua } from '../util/ngay.js';

export const SO_DEM_TOI_DA = 30;

/** RBTV01: ngày nhận không ở quá khứ, ngày trả sau ngày nhận ít nhất 1 đêm. */
export function kiemTraKhoangNgay(nhan: unknown, tra: unknown, choPhepQuaKhu = false): asserts nhan is string {
  if (!laNgayHopLe(nhan)) throw new LoiNghiepVu('Ngày nhận phòng không hợp lệ');
  if (!laNgayHopLe(tra)) throw new LoiNghiepVu('Ngày trả phòng không hợp lệ');
  if (!choPhepQuaKhu && nhan < homNay()) throw new LoiNghiepVu('Ngày nhận phòng không được trước ngày hôm nay');
  if (tra <= nhan) throw new LoiNghiepVu('Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 đêm');
  if (soNgayGiua(nhan, tra) > SO_DEM_TOI_DA) throw new LoiNghiepVu(`Mỗi đơn đặt tối đa ${SO_DEM_TOI_DA} đêm`);
}
export function soNguyenDuong(v: unknown, ten: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new LoiNghiepVu(`${ten} phải là số nguyên dương`);
  return n;
}
export function chuoiBatBuoc(v: unknown, ten: string, toiDa = 255): string {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s) throw new LoiNghiepVu(`${ten} không được để trống`);
  if (s.length > toiDa) throw new LoiNghiepVu(`${ten} tối đa ${toiDa} ký tự`);
  return s;
}
export function chuoiTuyChon(v: unknown, toiDa = 255): string | null {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length > toiDa) throw new LoiNghiepVu(`Giá trị tối đa ${toiDa} ký tự`);
  return s || null;
}
