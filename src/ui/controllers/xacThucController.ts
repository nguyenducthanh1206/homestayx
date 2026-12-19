import { LoiNghiepVu } from '../../util/loi.js';
import { Router } from 'express';
import { Container } from '../../config/container.js';
import { VaiTro } from '../../domain/enums.js';
import { bat, baoOk } from '../middleware/phien.js';

/** UI cho UC DangKyDangNhap. */
export class XacThucController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    const nhanTrong = new Map<string, { n: number; han: number }>();
    r.get('/dang-nhap', (_q, s) => s.render('auth/dang-nhap', { tieuDe: 'Đăng nhập', email: '' }));
    r.post('/dang-nhap', bat(async (req, res) => {
      const email = String(req.body.email ?? '');
      const k = `${req.ip}|${email.toLowerCase()}`; const t = nhanTrong.get(k);
      if (t && t.n >= 5 && t.han > Date.now()) {
        return res.status(429).render('auth/dang-nhap', { tieuDe: 'Đăng nhập', email, flash: [{ loai: 'loi', noiDung: 'Nhập sai quá nhiều lần, vui lòng thử lại sau 5 phút' }] });
      }
      try {
        const nd = await this.c.taiKhoan.dangNhap(email, String(req.body.matKhau ?? ''));
        nhanTrong.delete(k);
        const sau = req.session.sau; // chống session fixation: tạo phiên mới sau khi xác thực
        await new Promise<void>((ok, ko) => req.session.regenerate(e => (e ? ko(e) : ok())));
        req.session.nguoiDung = { ma: nd.maNguoiDung, vaiTro: nd.vaiTro, hoTen: nd.hoTen };
        const macDinh = nd.vaiTro === VaiTro.ChuHomestay ? '/chu' : nd.vaiTro === VaiTro.QuanTriVien ? '/admin' : '/';
        res.redirect(sau && sau.startsWith('/') && !sau.startsWith('//') ? sau : macDinh);
      } catch (e: any) {
        nhanTrong.set(k, { n: (t?.n ?? 0) + 1, han: Date.now() + 5 * 60000 });
        res.status(400).render('auth/dang-nhap', { tieuDe: 'Đăng nhập', email, flash: [{ loai: 'loi', noiDung: e.message }] });
      }
    }));
    // Đăng ký luôn tạo tài khoản khách hàng (bỏ qua mọi vaiTro do client gửi lên). Chủ homestay: gửi đơn đối tác, quản trị viên duyệt.
    r.get('/dang-ky', (_q, s) => s.render('auth/dang-ky', { tieuDe: 'Đăng ký', f: {} }));
    r.post('/dang-ky', bat(async (req, res) => {
      try {
        await this.c.taiKhoan.dangKy({ ...req.body, vaiTro: 'KhachHang' });
        baoOk(req, 'Đăng ký thành công, hãy đăng nhập');
        res.redirect('/dang-nhap');
      } catch (e: any) {
        if (!(e instanceof LoiNghiepVu)) throw e;
        res.status(400).render('auth/dang-ky', { tieuDe: 'Đăng ký', f: req.body, flash: [{ loai: 'loi', noiDung: e.message }] });
      }
    }));
    r.post('/dang-xuat', (req, res) => req.session.destroy(() => res.redirect('/')));
    return r;
  }
}
