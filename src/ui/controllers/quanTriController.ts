import express, { Router } from 'express';
import { LoiNghiepVu } from '../../util/loi.js';
import { Container } from '../../config/container.js';
import { TrangThaiDonDoiTac, VaiTro } from '../../domain/enums.js';
import { bat, baoOk, canVaiTro, nguoiHienTai } from '../middleware/phien.js';

/** UI cho quản trị viên: tổng quan nền tảng, duyệt đối tác, quản lý chủ homestay, kiểm duyệt đánh giá. */
export class QuanTriController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    const admin = canVaiTro(VaiTro.QuanTriVien);
    r.get('/admin', admin, bat(async (req, res) => {
      res.render('admin/tong-quan', { tieuDe: 'Tổng quan nền tảng', tq: await this.c.thongKe.tongQuanNenTang(nguoiHienTai(req)) });
    }));
    r.get('/admin/chu', admin, bat(async (req, res) => {
      res.render('admin/chu-ds', { tieuDe: 'Chủ homestay', tq: await this.c.thongKe.tongQuanNenTang(nguoiHienTai(req)) });
    }));
    r.post('/admin/chu/:ma/:hd', admin, bat(async (req, res) => {
      const khoa = req.params.hd === 'khoa';
      await this.c.thongKe.datTrangThaiChu(nguoiHienTai(req), req.params.ma, khoa);
      baoOk(req, khoa ? 'Đã khóa tài khoản chủ homestay.' : 'Đã mở khóa tài khoản.');
      res.redirect('/admin/chu');
    }));
    r.get('/admin/doi-tac', admin, bat(async (req, res) => {
      const loc = Object.values(TrangThaiDonDoiTac).includes(req.query.tt as any) ? (req.query.tt as TrangThaiDonDoiTac) : undefined;
      res.render('admin/doi-tac-ds', { tieuDe: 'Đơn đối tác', ds: await this.c.doiTac.dsDon(loc), loc: loc ?? '' });
    }));
    r.get('/admin/doi-tac/:ma', admin, bat(async (req, res) => {
      res.render('admin/doi-tac-xu-ly', { tieuDe: `Đơn ${req.params.ma}`, ...(await this.c.doiTac.chiTiet(req.params.ma)) });
    }));
    r.post('/admin/doi-tac/:ma', admin, bat(async (req, res) => {
      const d = await this.c.doiTac.xuLy(nguoiHienTai(req), req.params.ma, req.body.hanhDong, req.body.lyDo);
      baoOk(req, d.trangThai === TrangThaiDonDoiTac.DaDuyet ? 'Đã duyệt: tài khoản này giờ là chủ homestay.' : 'Đã từ chối đơn và thông báo cho người gửi.');
      res.redirect('/admin/doi-tac');
    }));
    r.get('/admin/danh-gia', admin, bat(async (req, res) => {
      res.render('admin/danh-gia-ds', { tieuDe: 'Kiểm duyệt đánh giá', ds: await this.c.danhGia.dsKiemDuyet() });
    }));
    r.post('/admin/kiem-duyet/:loai/:ma/:hd', admin, bat(async (req, res) => {
      const loai = req.params.loai === 'phan-hoi' ? 'phan-hoi' : 'danh-gia';
      await this.c.danhGia.kiemDuyet(nguoiHienTai(req), loai, req.params.ma, req.params.hd === 'an');
      baoOk(req, req.params.hd === 'an' ? 'Đã ẩn nội dung.' : 'Đã hiển thị lại nội dung.');
      res.redirect('/admin/danh-gia');
    }));
    // ---- Địa điểm du lịch và ảnh nền trang bìa ----
    r.get('/admin/diem-den', admin, bat(async (req, res) => {
      res.render('admin/diem-den', { tieuDe: 'Địa điểm và trang bìa', ds: await this.c.diemDen.ds(), anhNen: await this.c.diemDen.anhNen() });
    }));
    r.post('/admin/tai-len', admin, express.raw({ type: () => true, limit: '16mb' }), bat(async (req, res) => {
      try { res.json(await this.c.tep.luu(nguoiHienTai(req).maNguoiDung, Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0), true)); }
      catch (e) { if (!(e instanceof LoiNghiepVu)) throw e; res.status(400).json({ loi: e.message }); }
    }), (err: any, _q: any, res: any, next: any) => (err?.type === 'entity.too.large' ? res.status(413).json({ loi: 'Ảnh quá lớn (tối đa 15 MB)' }) : next(err)));
    r.post('/admin/diem-den', admin, bat(async (req, res) => {
      const d = await this.c.diemDen.them(nguoiHienTai(req), req.body.tenDiemDen, req.body.anh);
      baoOk(req, `Đã thêm địa điểm ${d.tenDiemDen}. Chủ homestay có thể chọn địa điểm này khi đăng homestay.`);
      res.redirect('/admin/diem-den');
    }));
    r.post('/admin/diem-den/:ma/anh', admin, bat(async (req, res) => {
      await this.c.diemDen.doiAnh(nguoiHienTai(req), req.params.ma, req.body.anh);
      baoOk(req, 'Đã đổi ảnh đại diện địa điểm.'); res.redirect('/admin/diem-den');
    }));
    r.post('/admin/diem-den/:ma/xoa', admin, bat(async (req, res) => {
      await this.c.diemDen.xoa(nguoiHienTai(req), req.params.ma);
      baoOk(req, 'Đã xóa địa điểm.'); res.redirect('/admin/diem-den');
    }));
    r.post('/admin/anh-nen', admin, bat(async (req, res) => {
      await this.c.diemDen.datAnhNen(nguoiHienTai(req), req.body.anh);
      baoOk(req, 'Đã đổi ảnh nền trang bìa.'); res.redirect('/admin/diem-den');
    }));
    r.post('/admin/anh-nen/mac-dinh', admin, bat(async (req, res) => {
      await this.c.diemDen.datLaiAnhNen(nguoiHienTai(req));
      baoOk(req, 'Đã quay về ảnh nền mặc định.'); res.redirect('/admin/diem-den');
    }));
    return r;
  }
}
