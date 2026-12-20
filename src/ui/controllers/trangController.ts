import { Router } from 'express';
import { Container } from '../../config/container.js';
import { VaiTro } from '../../domain/enums.js';
import { bat, baoOk, canDangNhap, canVaiTro, maHienTai } from '../middleware/phien.js';

const TRANG_TINH: Record<string, { tieuDe: string; doan: string[] }> = {
  'chinh-sach-huy': { tieuDe: 'Chính sách hủy và hoàn tiền', doan: [
    'Mỗi homestay có chính sách hủy riêng, hiển thị trên trang phòng trước khi bạn đặt. Mặc định của hệ thống: hủy trước ngày nhận phòng từ 7 ngày hoàn 100% tiền cọc, từ 3 đến 6 ngày hoàn 50%, dưới 3 ngày hoặc không đến thì không hoàn cọc.',
    'Khi hủy, hệ thống tính và hiển thị số tiền hoàn trước khi bạn xác nhận. Phòng được mở lại cho khách khác ngay sau khi hủy.',
    'Bạn cũng có thể đổi ngày hoặc số khách của đơn chưa nhận phòng; hệ thống tính lại tiền theo bảng giá.'] },
  'lien-he': { tieuDe: 'Liên hệ', doan: [
    'Cần hỗ trợ? Vào Trung tâm hỗ trợ (/ho-tro) để xem câu hỏi thường gặp, trò chuyện với trợ lý, gửi phiếu hỗ trợ hoặc nhắn nhân viên. Ý kiến về chất lượng lưu trú có thể gửi dưới dạng đánh giá trên trang homestay.'] },
  'dieu-khoan': { tieuDe: 'Điều khoản sử dụng', doan: [
    'Khách đặt phòng cung cấp thông tin chính xác và thanh toán tiền cọc đúng hạn sau khi chủ xác nhận. Chủ homestay chịu trách nhiệm về thông tin phòng, giá và lịch phòng đã đăng.',
    'Một phòng không thể được đặt cho hai đơn trong cùng một đêm. Giờ nhận phòng 14:00 và trả phòng 12:00 theo cấu hình của từng homestay.'] },
  'bao-mat': { tieuDe: 'Chính sách bảo mật', doan: [
    'Mật khẩu được lưu dưới dạng băm, không lưu mật khẩu gốc. Hệ thống không lưu số thẻ thanh toán; tiền cọc được chuyển khoản trực tiếp vào tài khoản của chủ homestay.',
    'Mỗi vai trò chỉ truy cập được chức năng và dữ liệu của mình: khách xem đơn của khách, chủ xem đơn thuộc homestay của chủ, quản trị viên theo dõi hoạt động chung của nền tảng.'] },
  'gioi-thieu': { tieuDe: 'Giới thiệu HomestayX', doan: [
    'HomestayX là nền tảng đặt phòng homestay trực tiếp với chủ nhà: lịch phòng cập nhật theo ngày, giá theo từng đêm, đặt cọc 30% và chính sách hủy rõ ràng.'] }
};

/** Cài đặt ngôn ngữ/tiền tệ, trang homestay và các trang thông tin tĩnh ở chân trang. */
export class TrangController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    r.post('/cai-dat', bat(async (req, res) => {
      if (req.body.tienTe === 'VND' || req.body.tienTe === 'USD') req.session.tienTe = req.body.tienTe;
      if (req.body.ngonNgu === 'vi' || req.body.ngonNgu === 'en') req.session.ngonNgu = req.body.ngonNgu;
      let dich = '/';
      try { const u = new URL(req.get('referer') ?? '/', 'http://x'); dich = u.pathname + u.search; } catch { /* giữ '/' */ }
      res.redirect(dich);
    }));
    r.get('/homestay/:ma', bat(async (req, res) => {
      const trang = Math.max(1, Number.parseInt(String(req.query.trang ?? '1'), 10) || 1);
      const ct = await this.c.khamPha.chiTietHomestay(req.params.ma, trang);
      res.render('homestay/chi-tiet', { tieuDe: ct.the.homestay.tenHomestay, ...ct });
    }));
    r.post('/don/:ma/danh-gia', canVaiTro(VaiTro.KhachHang), bat(async (req, res) => {
      await this.c.danhGia.guiDanhGia(maHienTai(req), req.params.ma, req.body.diem, req.body.nhanXet);
      baoOk(req, 'Cảm ơn bạn đã đánh giá.');
      res.redirect(`/don/${req.params.ma}`);
    }));
    r.post('/danh-gia/:ma/phan-hoi', canDangNhap, bat(async (req, res) => {
      await this.c.danhGia.guiPhanHoi(req.nguoi!, req.params.ma, req.body.noiDung);
      baoOk(req, 'Đã gửi phản hồi.');
      const q = String(req.body.quayLai ?? '/');
      res.redirect(q.startsWith('/') && !q.startsWith('//') ? q : '/');
    }));
    r.get('/trang/:slug', bat(async (req, res, next) => {
      const t = TRANG_TINH[req.params.slug];
      if (!t) return next();
      res.render('trang-tinh', { tieuDe: t.tieuDe, doan: t.doan });
    }));
    return r;
  }
}
