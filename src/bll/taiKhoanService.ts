import { UnitOfWork } from '../dal/repositories.js';
import { KhachHang, NguoiDung, NguoiDungBatKy } from '../domain/nguoiDung.js';
import { TrangThaiTaiKhoan, VaiTro } from '../domain/enums.js';
import { KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { chuoiBatBuoc } from './kiemTra.js';

export interface FormDangKy {
  hoTen: string; email: string; soDienThoai: string; matKhau: string; nhapLaiMatKhau: string;
  vaiTro?: string;
}

/** UC DangKyDangNhap (đăng ký luôn tạo tài khoản khách; chủ homestay do quản trị duyệt đơn đối tác) (NFR2): mật khẩu mã hóa một chiều (bcrypt), phân quyền theo vai trò. */
export class TaiKhoanService {
  constructor(private readonly uow: UnitOfWork) {}

  async dangKy(f: FormDangKy): Promise<NguoiDungBatKy> {
    const hoTen = chuoiBatBuoc(f.hoTen, 'Họ tên', 100);
    const email = chuoiBatBuoc(f.email, 'Email', 100).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new LoiNghiepVu('Email không hợp lệ');
    const sdt = chuoiBatBuoc(f.soDienThoai, 'Số điện thoại', 15);
    if (!/^\+?[0-9 ]{9,15}$/.test(sdt)) throw new LoiNghiepVu('Số điện thoại không hợp lệ');
    if (typeof f.matKhau !== 'string' || f.matKhau.length < 8 || !/[A-Za-z]/.test(f.matKhau) || !/[0-9]/.test(f.matKhau)) {
      throw new LoiNghiepVu('Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số');
    }
    if (f.matKhau !== f.nhapLaiMatKhau) throw new LoiNghiepVu('Mật khẩu nhập lại không khớp');
    
    return this.uow.chay(async r => {
      if (await r.nguoiDung.tonTaiEmail(email)) throw new LoiNghiepVu('Email đã được sử dụng, vui lòng nhập email khác', 'EMAIL_TON_TAI');
      const co = {
        maNguoiDung: await r.ma.tiepTheo('ND'), hoTen, email, soDienThoai: sdt, matKhauMaHoa: NguoiDung.maHoaMatKhau(f.matKhau),
        vaiTro: VaiTro.KhachHang, ngayTao: new Date(), trangThaiTK: TrangThaiTaiKhoan.HoatDong
      };
      const nd = new KhachHang({ ...co, cccdHoChieu: null, diaChiLienHe: null });
      await r.nguoiDung.them(nd);
      return nd;
    });
  }

  /** Xác thực đăng nhập; thông báo lỗi chung để không lộ email nào đã tồn tại. */
  async dangNhap(email: string, matKhau: string): Promise<NguoiDungBatKy> {
    const nd = typeof email === 'string' && typeof matKhau === 'string' ? await this.uow.doc().nguoiDung.timTheoEmail(email) : null;
    if (!nd || !nd.kiemTraMatKhau(matKhau)) throw new LoiNghiepVu('Email hoặc mật khẩu không đúng', 'SAI_DANG_NHAP');
    if (!nd.dangHoatDong()) throw new LoiNghiepVu('Tài khoản đang bị tạm khóa, vui lòng liên hệ quản trị viên', 'TAI_KHOAN_KHOA');
    return nd;
  }
  async layTheoMa(ma: string): Promise<NguoiDungBatKy> {
    const nd = await this.uow.doc().nguoiDung.timTheoMa(ma);
    if (!nd) throw new KhongTimThay('Không tìm thấy tài khoản');
    return nd;
  }
}
