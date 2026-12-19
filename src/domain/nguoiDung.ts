import bcrypt from 'bcryptjs';
import { TrangThaiTaiKhoan, VaiTro } from './enums.js';

export interface NguoiDungProps {
  maNguoiDung: string;
  hoTen: string;
  email: string;
  soDienThoai: string;
  matKhauMaHoa: string;
  vaiTro: VaiTro;
  ngayTao: Date;
  trangThaiTK: TrangThaiTaiKhoan;
}
export interface NguoiDung extends NguoiDungProps {}

/** Lớp cha của KhachHang, ChuHomestay, QuanTriVien (quan hệ kế thừa trong sơ đồ lớp). */
export abstract class NguoiDung {
  protected constructor(p: NguoiDungProps) {
    Object.assign(this, p);
  }
  static maHoaMatKhau(matKhau: string): string {
    return bcrypt.hashSync(matKhau, 10);
  }
  kiemTraMatKhau(matKhau: string): boolean {
    return bcrypt.compareSync(matKhau, this.matKhauMaHoa);
  }
  doiMatKhau(mkCu: string, mkMoi: string): void {
    if (!this.kiemTraMatKhau(mkCu)) throw new Error('Mật khẩu cũ không đúng');
    this.matKhauMaHoa = NguoiDung.maHoaMatKhau(mkMoi);
  }
  dangHoatDong(): boolean {
    return this.trangThaiTK === TrangThaiTaiKhoan.HoatDong;
  }
}

export interface KhachHangProps { cccdHoChieu: string | null; diaChiLienHe: string | null }
export interface KhachHang extends KhachHangProps {}
export class KhachHang extends NguoiDung {
  constructor(p: NguoiDungProps & KhachHangProps) { super({ ...p, vaiTro: VaiTro.KhachHang }); }
}

export interface ChuHomestayProps { soTaiKhoanNH: string | null; tenNganHang: string | null; moTaChuNha: string | null }
export interface ChuHomestay extends ChuHomestayProps {}
export class ChuHomestay extends NguoiDung {
  constructor(p: NguoiDungProps & ChuHomestayProps) { super({ ...p, vaiTro: VaiTro.ChuHomestay }); }
}

export interface QuanTriVienProps { capDoQuyen: string; ghiChu: string | null }
export interface QuanTriVien extends QuanTriVienProps {}
export class QuanTriVien extends NguoiDung {
  constructor(p: NguoiDungProps & QuanTriVienProps) { super({ ...p, vaiTro: VaiTro.QuanTriVien }); }
}

export type NguoiDungBatKy = KhachHang | ChuHomestay | QuanTriVien;
