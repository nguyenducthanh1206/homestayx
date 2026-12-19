import { Router } from 'express';
import { Container } from '../../config/container.js';
import { VaiTro } from '../../domain/enums.js';
import { LoiNghiepVu } from '../../util/loi.js';
import { congNgay, homNay } from '../../util/ngay.js';
import { bat, baoOk, canVaiTro, maHienTai } from '../middleware/phien.js';

const so = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v));

/** UI cho UC TimKiemPhong và DatPhong. */
export class PhongController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    r.get('/', bat(async (_req, res) => {
      res.render('index', { tieuDe: 'Tìm homestay lý tưởng với bạn', diemDen: await this.c.khamPha.diemDenNoiBat(), khuVuc: await this.c.khamPha.khuVucNoiBat(5, 12), anhNen: await this.c.diemDen.anhNen(), tinhThanh: await this.c.timKiemPhong.dsTinhThanh() });
    }));
    r.get('/phong', bat(async (req, res) => {
      const q = req.query;
      const dk = { diaDiem: String(q.diaDiem ?? ''), ngayNhan: String(q.ngayNhan ?? '') || undefined, ngayTra: String(q.ngayTra ?? '') || undefined, soKhach: so(q.soKhach), giaToiThieu: so(q.giaToiThieu), giaToiDa: so(q.giaToiDa) };
      let ketQua: any[] = []; let coNgay = false; let loi: string | null = null;
      try { ({ ketQua, coNgay } = await this.c.timKiemPhong.timKiem(dk)); }
      catch (e) { if (e instanceof LoiNghiepVu) loi = e.message; else throw e; }
      res.render('phong/tim-kiem', { tieuDe: 'Tìm phòng', dk, ketQua, coNgay, loi, tinhThanh: await this.c.timKiemPhong.dsTinhThanh() });
    }));
    r.get('/phong/:ma', bat(async (req, res) => {
      const ct = await this.c.timKiemPhong.chiTietPhong(req.params.ma);
      const ngayNhan = String(req.query.ngayNhan ?? '') || congNgay(homNay(), 1);
      const ngayTra = String(req.query.ngayTra ?? '') || congNgay(ngayNhan, 1);
      res.render('phong/chi-tiet', { tieuDe: ct.phong.tenPhong, ...ct, ngayNhan, ngayTra, soKhach: so(req.query.soKhach) ?? 1 });
    }));
    r.get('/phong/:ma/bao-gia', bat(async (req, res) => {
      try { res.json(await this.c.timKiemPhong.baoGia(req.params.ma, String(req.query.ngayNhan), String(req.query.ngayTra))); }
      catch (e) { if (e instanceof LoiNghiepVu) res.json({ loi: e.message }); else throw e; }
    }));
    r.post('/dat-phong', canVaiTro(VaiTro.KhachHang), bat(async (req, res) => {
      const don = await this.c.datPhong.taoDon(maHienTai(req), { maPhong: String(req.body.maPhong), ngayNhan: String(req.body.ngayNhan), ngayTra: String(req.body.ngayTra), soKhach: req.body.soKhach });
      baoOk(req, `Đã gửi đơn ${don.maDon}. Vui lòng chờ chủ homestay xác nhận, sau đó đặt cọc để đơn có hiệu lực.`);
      res.redirect(`/don/${don.maDon}`);
    }));
    return r;
  }
}
