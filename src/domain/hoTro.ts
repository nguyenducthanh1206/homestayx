export type TrangThaiPhieu = 'Mo' | 'DaTraLoi' | 'Dong';
export const NHAN_TRANG_THAI_PHIEU: Record<TrangThaiPhieu, string> = { Mo: 'Chờ phản hồi', DaTraLoi: 'Đã phản hồi', Dong: 'Đã đóng' };
export const CHU_DE_HO_TRO = ['Đặt phòng', 'Thanh toán và đặt cọc', 'Hủy và hoàn tiền', 'Tài khoản', 'Đối tác (chủ homestay)', 'Đánh giá', 'Khác'] as const;

export interface CauHoiProps { maCauHoi: string; chuDe: string; cauHoi: string; traLoi: string; tuKhoa: string | null; thuTu: number }
export interface CauHoi extends CauHoiProps {}
/** Câu hỏi thường gặp: dùng cho trang hỗ trợ và để chatbot trả lời tự động. */
export class CauHoi { constructor(p: CauHoiProps) { Object.assign(this, p); } }

export interface PhieuProps { maPhieu: string; maNguoiGui: string; chuDe: string; tieuDe: string; trangThai: TrangThaiPhieu; ngayTao: Date; ngayCapNhat: Date }
export interface PhieuHoTro extends PhieuProps {}
/** Phiếu hỗ trợ (ticket): người dùng mô tả vấn đề, quản trị viên phản hồi. */
export class PhieuHoTro { constructor(p: PhieuProps) { Object.assign(this, p); } dong(): boolean { return this.trangThai === 'Dong'; } }

export interface PhanHoiPhieuProps { maPhanHoi: string; maPhieu: string; maNguoiGui: string; noiDung: string; ngayTao: Date }
export interface PhanHoiPhieu extends PhanHoiPhieuProps {}
export class PhanHoiPhieu { constructor(p: PhanHoiPhieuProps) { Object.assign(this, p); } }

export type LoaiHoiThoai = 'HoTro' | 'ChuHomestay';
export interface HoiThoaiProps {
  maHoiThoai: string; loai: LoaiHoiThoai; maNguoiMo: string; maDoiTac: string | null; maHomestay: string | null;
  chuyenNhanVien: boolean; soLanKhongHieu: number; ngayCapNhat: Date; nguoiMoDaDoc: boolean; doiTacDaDoc: boolean;
}
export interface HoiThoai extends HoiThoaiProps {}
/**
 * Cuộc trò chuyện. loai = HoTro: người mở trò chuyện với bộ phận chăm sóc khách hàng (chatbot trước, quản trị viên sau);
 * loai = ChuHomestay: khách nhắn riêng cho chủ homestay (như nhắn người bán).
 */
export class HoiThoai { constructor(p: HoiThoaiProps) { Object.assign(this, p); } }

/** ai: trợ lý AI trả lời; bot: thông báo tự động của hệ thống (lời chào, báo chuyển nhân viên). */
export type VaiTroGui = 'khach' | 'chu' | 'quantri' | 'bot' | 'ai';
export interface TinNhanProps { maTinNhan: string; maHoiThoai: string; vaiTroGui: VaiTroGui; maNguoiGui: string | null; noiDung: string; ngayTao: Date }
export interface TinNhan extends TinNhanProps {}
export class TinNhan { constructor(p: TinNhanProps) { Object.assign(this, p); } }
