import express, { Router } from 'express';
import { Container } from '../../config/container.js';
import { NHAN_LOAI_NGAY, TrangThaiPhong, VaiTro } from '../../domain/enums.js';
import { LoiNghiepVu } from '../../util/loi.js';
import { congNgay, homNay } from '../../util/ngay.js';
import { bat, baoOk, canVaiTro, maHienTai, nguoiHienTai } from '../middleware/phien.js';

const mang = (v: unknown): any[] => (Array.isArray(v) ? v : v === undefined ? [] : [v]);

/** UI cho UC QuanLyPhong, XuLyDonDatPhong và BaoCaoThongKe (chủ homestay). */
export class ChuController {
  constructor(private readonly c: Container) {}

  private formPhong(b: any) {
    const loai = mang(b.bg_loai); const gia = mang(b.bg_gia); const tu = mang(b.bg_tu); const den = mang(b.bg_den);
    return { maHomestay: b.maHomestay, tenPhong: b.tenPhong, loaiPhong: b.loaiPhong, sucChua: b.sucChua, moTa: b.moTa, danhSachAnh: mang(b.anh).map(String), trangThai: b.trangThai,
      bangGia: loai.map((l, i) => ({ loaiNgay: l, giaTien: gia[i], ngayApDungTu: tu[i], ngayApDungDen: den[i] })) };
  }

  router(): Router {
    const r = Router();
    const chu = canVaiTro(VaiTro.ChuHomestay);
    r.get('/chu', chu, bat(async (req, res) => {
      res.render('chu/tong-quan', { tieuDe: 'Tổng quan kinh doanh', tq: await this.c.thongKe.tongQuanChu(nguoiHienTai(req)), danhGia: await this.c.danhGia.dsCuaChu(maHienTai(req)) });
    }));
    // ---- Tải ảnh/video lên (gửi nội dung tệp thô, CSRF qua header X-CSRF-Token) ----
    r.post('/chu/phong/tai-len', chu, express.raw({ type: () => true, limit: '41mb' }), bat(async (req, res) => {
      try {
        const kq = await this.c.tep.luu(maHienTai(req), Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
        res.json(kq);
      } catch (e) {
        if (!(e instanceof LoiNghiepVu)) throw e;
        res.status(400).json({ loi: e.message });
      }
    }), (err: any, _req: any, res: any, next: any) => (err?.type === 'entity.too.large' ? res.status(413).json({ loi: 'Tệp quá lớn (tối đa 40 MB)' }) : next(err)));
    // ---- Phòng ----
    r.get('/chu/phong', chu, bat(async (req, res) => {
      res.render('chu/phong-ds', { tieuDe: 'Phòng của tôi', ds: await this.c.quanLyPhong.dsPhong(maHienTai(req)), homestays: await this.c.quanLyPhong.dsHomestay(maHienTai(req)) });
    }));
    r.get('/chu/phong/them', chu, bat(async (req, res) => {
      const homestays = await this.c.quanLyPhong.dsHomestay(maHienTai(req));
      if (!homestays.length) { baoOk(req, 'Hãy tạo homestay trước khi thêm phòng'); return res.redirect('/chu/homestay'); }
      res.render('chu/phong-form', { tieuDe: 'Thêm phòng', homestays, p: { maHomestay: req.query.maHomestay ?? homestays[0].maHomestay, tenPhong: '', loaiPhong: 'Phòng đôi', sucChua: 2, moTa: '', danhSachAnh: [], trangThai: 'HoatDong' }, bangGia: [{ loaiNgay: 'NgayThuong', giaTien: '' }, { loaiNgay: 'CuoiTuan', giaTien: '' }], moi: true });
    }));
    r.post('/chu/phong/them', chu, bat(async (req, res) => {
      const p = await this.c.quanLyPhong.themPhong(maHienTai(req), this.formPhong(req.body));
      baoOk(req, `Đã thêm phòng ${p.tenPhong}. Khách tìm kiếm sẽ thấy phòng ngay.`);
      res.redirect('/chu/phong');
    }));
    r.get('/chu/phong/:ma/sua', chu, bat(async (req, res) => {
      const x = await this.c.quanLyPhong.layPhong(maHienTai(req), req.params.ma);
      res.render('chu/phong-form', { tieuDe: `Sửa ${x.phong.tenPhong}`, homestays: [x.homestay], p: { ...x.phong, danhSachAnh: x.phong.danhSachAnh }, bangGia: x.bangGia, moi: false });
    }));
    r.post('/chu/phong/:ma/sua', chu, bat(async (req, res) => {
      await this.c.quanLyPhong.capNhatPhong(maHienTai(req), req.params.ma, this.formPhong(req.body));
      baoOk(req, 'Đã cập nhật phòng, giá và trạng thái.');
      res.redirect('/chu/phong');
    }));
    r.get('/chu/phong/:ma/lich', chu, bat(async (req, res) => {
      const hn = homNay(); const thang = Number(req.query.thang ?? hn.slice(5, 7)); const nam = Number(req.query.nam ?? hn.slice(0, 4));
      const x = await this.c.quanLyPhong.layPhong(maHienTai(req), req.params.ma);
      const ngay = await this.c.quanLyPhong.lichThang(maHienTai(req), req.params.ma, thang, nam);
      res.render('chu/phong-lich', { tieuDe: `Lịch ${x.phong.tenPhong}`, phong: x.phong, ngay, thang, nam, truoc: thang === 1 ? [12, nam - 1] : [thang - 1, nam], sau: thang === 12 ? [1, nam + 1] : [thang + 1, nam] });
    }));
    r.post('/chu/phong/:ma/khoa', chu, bat(async (req, res) => {
      await this.c.quanLyPhong.khoaLich(maHienTai(req), req.params.ma, String(req.body.tu), String(req.body.den), req.body.ghiChu);
      baoOk(req, 'Đã khóa phòng trong khoảng ngày đã chọn.');
      res.redirect(`/chu/phong/${req.params.ma}/lich`);
    }));
    r.post('/chu/phong/:ma/mo-khoa', chu, bat(async (req, res) => {
      await this.c.quanLyPhong.moKhoaLich(maHienTai(req), req.params.ma, String(req.body.tu), String(req.body.den));
      baoOk(req, 'Đã mở khóa các ngày bị khóa thủ công.');
      res.redirect(`/chu/phong/${req.params.ma}/lich`);
    }));
    // ---- Homestay & chính sách hủy ----
    r.get('/chu/homestay', chu, bat(async (req, res) => {
      res.render('chu/homestay-ds', { tieuDe: 'Homestay của tôi', ds: await this.c.quanLyPhong.dsHomestay(maHienTai(req)), diemDen: await this.c.diemDen.dsTen() });
    }));
    r.post('/chu/homestay/them', chu, bat(async (req, res) => {
      await this.c.quanLyPhong.themHomestay(maHienTai(req), req.body);
      baoOk(req, 'Đã tạo homestay với chính sách hủy mặc định.');
      res.redirect('/chu/homestay');
    }));
    r.post('/chu/homestay/:ma', chu, bat(async (req, res) => {
      await this.c.quanLyPhong.capNhatHomestay(maHienTai(req), req.params.ma, req.body);
      baoOk(req, 'Đã cập nhật thông tin homestay.');
      res.redirect('/chu/homestay');
    }));
    r.get('/chu/homestay/:ma/chinh-sach', chu, bat(async (req, res) => {
      res.render('chu/chinh-sach', { tieuDe: 'Chính sách hủy phòng', ...(await this.c.quanLyPhong.layChinhSachHuy(maHienTai(req), req.params.ma)) });
    }));
    r.post('/chu/homestay/:ma/chinh-sach', chu, bat(async (req, res) => {
      const mi = mang(req.body.min), ma = mang(req.body.max), ty = mang(req.body.ty), mt = mang(req.body.mota);
      await this.c.quanLyPhong.capNhatChinhSachHuy(maHienTai(req), req.params.ma, mi.map((m, i) => ({ soNgayToiThieu: m, soNgayToiDa: ma[i], tyLeHoan: ty[i], moTa: mt[i] })));
      baoOk(req, 'Đã cập nhật chính sách hủy phòng.');
      res.redirect(`/chu/homestay/${req.params.ma}/chinh-sach`);
    }));
    // ---- Đơn đặt phòng ----
    r.get('/chu/don', chu, bat(async (req, res) => {
      const tt = String(req.query.trangThai ?? '');
      res.render('chu/don-ds', { tieuDe: 'Đơn đặt phòng', ds: await this.c.xuLyDon.danhSachDon(maHienTai(req), tt), tt });
    }));
    r.get('/chu/don/:ma', chu, bat(async (req, res) => {
      res.render('chu/don-ct', { tieuDe: `Đơn ${req.params.ma}`, ct: await this.c.xuLyDon.chiTiet(maHienTai(req), req.params.ma) });
    }));
    const hanhDong = (ten: string, fn: (ma: string, don: string, body: any) => Promise<void>, thongBao: string) =>
      r.post(`/chu/don/:ma/${ten}`, chu, bat(async (req, res) => { await fn(maHienTai(req), req.params.ma, req.body); baoOk(req, thongBao); res.redirect(`/chu/don/${req.params.ma}`); }));
    hanhDong('xac-nhan', (c, d) => this.c.xuLyDon.xacNhan(c, d), 'Đã xác nhận đơn, khách sẽ được thông báo để đặt cọc.');
    hanhDong('tu-choi', (c, d, b) => this.c.xuLyDon.tuChoi(c, d, b.lyDo), 'Đã từ chối đơn và mở lại phòng.');
    hanhDong('nhan-phong', (c, d) => this.c.xuLyDon.nhanPhong(c, d), 'Đã ghi nhận khách nhận phòng.');
    hanhDong('hoan-tat', (c, d) => this.c.xuLyDon.hoanTat(c, d), 'Đơn đã hoàn tất.');
    hanhDong('khong-den', (c, d, b) => this.c.xuLyDon.danhDauKhongDen(c, d, b.ghiChu), 'Đã đánh dấu khách không đến, giữ cọc và mở bán lại phòng.');
    r.post('/chu/giao-dich/:ma/:kq', chu, bat(async (req, res) => {
      const ok = req.params.kq === 'chap-nhan';
      await this.c.xuLyDon.xacNhanChuyenKhoan(maHienTai(req), req.params.ma, ok);
      baoOk(req, ok ? 'Đã xác nhận nhận chuyển khoản, đơn chuyển sang Đã cọc.' : 'Đã ghi nhận chưa nhận được chuyển khoản.');
      res.redirect(String(req.body.quayLai ?? '/chu/don'));
    }));
    // ---- Báo cáo (chủ + quản trị viên) ----
    r.get('/bao-cao', canVaiTro(VaiTro.ChuHomestay, VaiTro.QuanTriVien), bat(async (req, res) => {
      const hn = homNay(); const nguoi = nguoiHienTai(req);
      const thang = Number(req.query.thang ?? hn.slice(5, 7)); const nam = Number(req.query.nam ?? hn.slice(0, 4));
      const maHS = String(req.query.maHomestay ?? '') || undefined;
      let bc = null; let loi: string | null = null;
      try { bc = await this.c.baoCao.baoCao(nguoi, thang, nam, maHS); } catch (e) { if (e instanceof LoiNghiepVu) loi = e.message; else throw e; }
      res.render('chu/bao-cao', { tieuDe: 'Báo cáo doanh thu & tỉ lệ lấp đầy', bc, loi, thang, nam, maHS: maHS ?? '', homestays: await this.c.baoCao.homestayCuaNguoi(nguoi) });
    }));
    void NHAN_LOAI_NGAY; void TrangThaiPhong; void congNgay;
    return r;
  }
}
