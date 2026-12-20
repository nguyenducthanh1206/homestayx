import { Router } from 'express';
import { Container } from '../../config/container.js';
import { VaiTro } from '../../domain/enums.js';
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
      const ck = ct.don.trangThai === 'DaXacNhan' ? await this.c.thanhToan.thongTinChuyenKhoan(maHienTai(req), req.params.ma) : null;
      res.render('khach/don-ct', { tieuDe: `Đơn ${req.params.ma}`, ct, ck, danhGia: await this.c.danhGia.layTheoDon(req.params.ma) });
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
      await this.c.thanhToan.baoDaChuyenKhoan(maHienTai(req), req.params.ma, req.body.maThamChieu);
      baoOk(req, 'Đã ghi nhận bạn đã chuyển khoản. Chủ homestay sẽ đối chiếu sao kê và xác nhận.');
      res.redirect(`/don/${req.params.ma}`);
    }));
    return r;
  }
}
