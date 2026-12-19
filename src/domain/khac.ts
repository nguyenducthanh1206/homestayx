import { TrangThaiDonDoiTac } from './enums.js';

export interface ThongBaoProps {
  maThongBao: string; maNguoiDung: string; tieuDe: string; noiDung: string; thoiDiem: Date; daXem: boolean;
}
export interface ThongBao extends ThongBaoProps {}
export class ThongBao {
  constructor(p: ThongBaoProps) { Object.assign(this, p); }
  danhDauDaXem(): void { this.daXem = true; }
}

export interface DonDoiTacProps {
  maDon: string; maNguoiGui: string; tenKinhDoanh: string; soDienThoaiLienHe: string; diaChiKinhDoanh: string; gioiThieu: string | null;
  soTaiKhoanNH: string; tenNganHang: string; trangThai: TrangThaiDonDoiTac; lyDoTuChoi: string | null;
  maQuanTriVien: string | null; ngayGui: Date; ngayXuLy: Date | null;
}
export interface DonDoiTac extends DonDoiTacProps {}
/** Đơn xin cấp quyền chủ homestay (đối tác) do khách gửi, quản trị viên duyệt. */
export class DonDoiTac {
  constructor(p: DonDoiTacProps) { Object.assign(this, p); }
  choDuyet(): boolean { return this.trangThai === TrangThaiDonDoiTac.ChoDuyet; }
}

export interface PhanHoiProps { maPhanHoi: string; maDanhGia: string; maNguoiDung: string; noiDung: string; ngayTao: Date; daAn: boolean }
export interface PhanHoiDanhGia extends PhanHoiProps {}
/** Phản hồi (bình luận) dưới một đánh giá; ai đăng nhập cũng gửi được. */
export class PhanHoiDanhGia {
  constructor(p: PhanHoiProps) { Object.assign(this, p); }
}

export interface DanhGiaProps { maDanhGia: string; maDon: string; maKhachHang: string; diem: number; nhanXet: string | null; ngayTao: Date; daAn?: boolean }
export interface DanhGia extends DanhGiaProps {}
/** Đánh giá của khách sau khi đơn hoàn tất (mỗi đơn một đánh giá, thang điểm 1–10). */
export class DanhGia {
  constructor(p: DanhGiaProps) { Object.assign(this, p); }
  static xepLoai(diem: number): 'excellent' | 'veryGood' | 'good' | 'pleasant' | 'average' {
    return diem >= 9 ? 'excellent' : diem >= 8 ? 'veryGood' : diem >= 7 ? 'good' : diem >= 6 ? 'pleasant' : 'average';
  }
}

export interface DiemDenProps { maDiemDen: string; tenDiemDen: string; anhDaiDien: string | null; ngayTao: Date }
export interface DiemDen extends DiemDenProps {}
/** Địa điểm du lịch do quản trị viên quản lý; homestay thuộc về một địa điểm (theo tên). */
export class DiemDen {
  constructor(p: DiemDenProps) { Object.assign(this, p); }
}
