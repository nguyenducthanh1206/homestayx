import { Router } from 'express';
import { Container } from '../../config/container.js';
import { GiaLapCongThanhToan } from '../../gateway/congThanhToan.js';
import { VaiTro } from '../../domain/enums.js';
import { KhongTimThay } from '../../util/loi.js';
import { bat, baoLoi, baoOk, canVaiTro, maHienTai } from '../middleware/phien.js';

/** UI cho UC TheoDoiTrangThaiDon, HuyDoiDatPhong, ThanhToanDatCoc. */
export class DonKhachController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    const khach = canVaiTro(VaiTro.KhachHang);
    r.get('/don-cua-toi', khach, bat(async (req, res) => {
      res.render('khach/don-ds', { tieuDe: 'Đơn của tôi', ds: await this.c.theoDoi.danhSachDon(maHienTai(req)) });
    }));
    r.get('/don/:ma', khach, bat(async (req, res) => {
      const ct = await this.c.theoDoi.chiTiet(maHienTai(req), req.params.ma);
      res.render('khach/don-ct', { tieuDe: `Đơn ${req.params.ma}`, ct, danhGia: await this.c.danhGia.layTheoDon(req.params.ma) });
    }));
    r.post('/don/:ma/huy', khach, bat(async (req, res) => {
      const kq = await this.c.huyDoi.huyDon(maHienTai(req), req.params.ma, req.body.lyDo);
      baoOk(req, kq.soTienHoan > 0 ? `Đã hủy đơn. Số tiền hoàn lại: ${kq.soTienHoan.toLocaleString('vi-VN')} đ` : 'Đã hủy đơn.');
      res.redirect(`/don/${req.params.ma}`);
    }));
    r.post('/don/:ma/doi', khach, bat(async (req, res) => {
      await this.c.huyDoi.doiDon(maHienTai(req), req.params.ma, { ngayNhan: String(req.body.ngayNhan), ngayTra: String(req.body.ngayTra), soKhach: req.body.soKhach });
      baoOk(req, 'Đã đổi đơn đặt phòng và tính lại tổng tiền.');
      res.redirect(`/don/${req.params.ma}`);
    }));
    r.post('/don/:ma/thanh-toan', khach, bat(async (req, res) => {
      const kq = await this.c.thanhToan.khoiTao(maHienTai(req), req.params.ma, String(req.body.phuongThuc), req.body.maThamChieu, req.ip ?? '127.0.0.1');
      if (kq.urlThanhToan) return res.redirect(kq.urlThanhToan);
      baoOk(req, 'Đã ghi nhận thông tin chuyển khoản. Chủ homestay sẽ đối chiếu sao kê và xác nhận.');
      res.redirect(`/don/${req.params.ma}`);
    }));
    // --- Cổng thanh toán ---
    const giaLap = this.c.cong instanceof GiaLapCongThanhToan ? this.c.cong : null;
    r.get('/thanh-toan/gia-lap', khach, bat(async (req, res) => {
      if (!giaLap) throw new KhongTimThay();
      const gd = await this.c.thanhToan.layGiaoDichChoCong(maHienTai(req), String(req.query.vnp_TxnRef));
      res.render('khach/thanh-toan-gia-lap', { tieuDe: 'Cổng thanh toán giả lập', ...gd });
    }));
    r.post('/thanh-toan/gia-lap', khach, bat(async (req, res) => {
      if (!giaLap) throw new KhongTimThay();
      const { gd } = await this.c.thanhToan.layGiaoDichChoCong(maHienTai(req), String(req.body.maGiaoDich));
      res.redirect(giaLap.taoUrlKetQuaGiaLap(gd.maGiaoDich, gd.soTien, req.body.ketQua === 'thanhCong'));
    }));
    r.get('/thanh-toan/ket-qua', bat(async (req, res) => {
      const kq = await this.c.thanhToan.ghiNhanKetQuaCong(req.query as Record<string, string>);
      if (kq.ketQua === 'ThanhCong') baoOk(req, 'Thanh toán đặt cọc thành công. Đơn của bạn đã có hiệu lực.');
      else baoLoi(req, kq.ketQua === 'SaiChuKy' ? 'Dữ liệu thanh toán không hợp lệ' : 'Thanh toán chưa thành công, bạn có thể thử lại.');
      res.redirect(kq.maDon ? `/don/${kq.maDon}` : '/don-cua-toi');
    }));
    // IPN: máy chủ cổng thanh toán gọi về (định dạng phản hồi theo VNPay)
    r.get('/thanh-toan/vnpay-ipn', bat(async (req, res) => {
      const kq = await this.c.thanhToan.ghiNhanKetQuaCong(req.query as Record<string, string>);
      const map: Record<string, [string, string]> = { SaiChuKy: ['97', 'Invalid signature'], KhongTimThay: ['01', 'Order not found'], SaiSoTien: ['04', 'Invalid amount'], ThanhCong: ['00', 'Confirm Success'], ThatBai: ['00', 'Confirm Success'] };
      res.json({ RspCode: map[kq.ketQua][0], Message: map[kq.ketQua][1] });
    }));
    return r;
  }
}
