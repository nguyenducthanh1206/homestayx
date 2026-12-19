import { Router } from 'express';
import { Container } from '../../config/container.js';
import { VaiTro } from '../../domain/enums.js';
import { CHU_DE_HO_TRO, NHAN_TRANG_THAI_PHIEU, TrangThaiPhieu } from '../../domain/hoTro.js';
import { dinhDangGio } from '../../util/ngay.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../../util/loi.js';
const laLoiNhapLieu = (e: unknown) => e instanceof LoiNghiepVu && !(e instanceof KhongTimThay) && !(e instanceof KhongDuQuyen);
import { bat, baoOk, canDangNhap, canVaiTro, nguoiHienTai } from '../middleware/phien.js';

const chiDuocPhieu = canVaiTro(VaiTro.KhachHang, VaiTro.ChuHomestay);
const muaJson = (req: any) => String(req.get('accept') ?? '').includes('application/json');

/** UI: trang hỗ trợ (FAQ), phiếu hỗ trợ, trò chuyện với trợ lý AI/nhân viên, API cho hộp chat khách - chủ homestay, và màn hình quản trị hỗ trợ. */
export class HoTroController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    const admin = canVaiTro(VaiTro.QuanTriVien);

    // ---- Trang hỗ trợ ----
    r.get('/ho-tro', bat(async (req, res) => {
      const q = String(req.query.q ?? '').slice(0, 100);
      const ds = await this.c.hoTro.dsCauHoi(q);
      const theoChuDe = new Map<string, typeof ds>();
      for (const x of ds) { if (!theoChuDe.has(x.chuDe)) theoChuDe.set(x.chuDe, []); theoChuDe.get(x.chuDe)!.push(x); }
      res.render('ho-tro/trang-chu', { tieuDe: 'Trung tâm hỗ trợ', q, theoChuDe: [...theoChuDe.entries()], tong: ds.length });
    }));
    r.get('/trang/ho-tro', (_q, res) => res.redirect(301, '/ho-tro'));

    // ---- Phiếu hỗ trợ ----
    r.get('/ho-tro/phieu', canDangNhap, bat(async (req, res) => {
      if (req.nguoi!.vaiTro === VaiTro.QuanTriVien) return res.redirect('/admin/ho-tro');
      res.render('ho-tro/phieu-ds', { tieuDe: 'Phiếu hỗ trợ của tôi', ds: await this.c.hoTro.dsPhieuCuaToi(req.nguoi!.maNguoiDung), chuDe: CHU_DE_HO_TRO, f: { chuDe: String(req.query.chuDe ?? '') }, NHAN: NHAN_TRANG_THAI_PHIEU });
    }));
    r.post('/ho-tro/phieu', chiDuocPhieu, bat(async (req, res) => {
      try {
        const p = await this.c.hoTro.guiPhieu(nguoiHienTai(req), req.body);
        baoOk(req, `Đã gửi phiếu ${p.maPhieu}. Nhân viên sẽ phản hồi trong phiếu này, bạn sẽ nhận thông báo khi có trả lời.`);
        res.redirect(`/ho-tro/phieu/${p.maPhieu}`);
      } catch (e: any) {
        if (!(e instanceof LoiNghiepVu)) throw e;
        res.status(400).render('ho-tro/phieu-ds', { tieuDe: 'Phiếu hỗ trợ của tôi', ds: await this.c.hoTro.dsPhieuCuaToi(req.nguoi!.maNguoiDung), chuDe: CHU_DE_HO_TRO, f: req.body, NHAN: NHAN_TRANG_THAI_PHIEU, flash: [{ loai: 'loi', noiDung: e.message }] });
      }
    }));
    r.get('/ho-tro/phieu/:ma', canDangNhap, bat(async (req, res) => {
      const ct = await this.c.hoTro.chiTietPhieu(nguoiHienTai(req), req.params.ma);
      res.render('ho-tro/phieu-ct', { tieuDe: `Phiếu ${ct.phieu.maPhieu}`, ...ct, NHAN: NHAN_TRANG_THAI_PHIEU });
    }));
    r.post('/ho-tro/phieu/:ma/phan-hoi', canDangNhap, bat(async (req, res) => {
      await this.c.hoTro.phanHoiPhieu(nguoiHienTai(req), req.params.ma, req.body.noiDung);
      baoOk(req, 'Đã gửi phản hồi.'); res.redirect(`/ho-tro/phieu/${req.params.ma}`);
    }));
    r.post('/ho-tro/phieu/:ma/dong', canDangNhap, bat(async (req, res) => {
      await this.c.hoTro.dongPhieu(nguoiHienTai(req), req.params.ma);
      baoOk(req, 'Đã đóng phiếu.'); res.redirect(`/ho-tro/phieu/${req.params.ma}`);
    }));

    // ---- Trò chuyện hỗ trợ (AI / nhân viên): nằm trong trang Hỗ trợ, tách khỏi chat giữa người dùng ----
    r.get('/ho-tro/tro-chuyen', chiDuocPhieu, bat(async (req, res) => {
      const h = await this.c.hoTro.moHoTro(nguoiHienTai(req)); res.redirect(`/ho-tro/tro-chuyen/${h.maHoiThoai}`);
    }));
    const duLieuHoTro = async (req: any) => {
      const ct = await this.c.hoTro.xem(nguoiHienTai(req), req.params.ma, 'HoTro');
      return { choNhanVien: ct.choNhanVien, tin: ct.tin.map(t => ({ ma: t.maTinNhan, cuaToi: t.cuaToi, vai: t.vaiTroGui, ten: t.ten, noiDung: t.noiDung, luc: dinhDangGio(t.ngayTao) })), ct };
    };
    r.get('/ho-tro/tro-chuyen/:ma/du-lieu', canDangNhap, bat(async (req, res) => { const { ct: _ct, ...json } = await duLieuHoTro(req); res.json(json); }));
    r.get('/ho-tro/tro-chuyen/:ma', canDangNhap, bat(async (req, res) => {
      const { ct, tin } = await duLieuHoTro(req);
      res.render('tin-nhan/hoi-thoai', { tieuDe: ct.tieuDe, ct, tin, base: `/ho-tro/tro-chuyen/${ct.h.maHoiThoai}`, quayLai: req.nguoi!.vaiTro === VaiTro.QuanTriVien ? '/admin/ho-tro' : '/ho-tro' });
    }));
    r.post('/ho-tro/tro-chuyen/:ma', canDangNhap, bat(async (req, res) => {
      try { await this.c.hoTro.gui(nguoiHienTai(req), req.params.ma, req.body.noiDung, 'HoTro'); }
      catch (e: any) { if (muaJson(req) && laLoiNhapLieu(e)) return res.status(400).json({ loi: e.message }); throw e; }
      if (muaJson(req)) { const { ct: _ct, ...json } = await duLieuHoTro(req); return res.json(json); }
      res.redirect(`/ho-tro/tro-chuyen/${req.params.ma}`);
    }));

    // ---- Chat khách ↔ chủ homestay: hộp chat góc phải màn hình (API JSON cho widget) ----
    const chiNguoiDung = canVaiTro(VaiTro.KhachHang, VaiTro.ChuHomestay);
    const tomTat = async (req: any) => {
      const n = nguoiHienTai(req); const ds = await this.c.hoTro.hopThu(n, 'ChuHomestay');
      return { soChuaDoc: ds.filter(m => m.chuaDoc).length, ds: ds.map(m => ({ ma: m.h.maHoiThoai, tieuDe: m.tieuDe, phu: m.phu, tinCuoi: m.tinCuoi.slice(0, 120), luc: dinhDangGio(m.luc), chuaDoc: m.chuaDoc })) };
    };
    const thread = async (req: any) => {
      const ct = await this.c.hoTro.xem(nguoiHienTai(req), req.params.ma, 'ChuHomestay');
      return { ma: ct.h.maHoiThoai, tieuDe: ct.tieuDe, phu: ct.phu, maHomestay: ct.h.maHomestay, tin: ct.tin.map(t => ({ ma: t.maTinNhan, cuaToi: t.cuaToi, vai: t.vaiTroGui, ten: t.ten, noiDung: t.noiDung, luc: dinhDangGio(t.ngayTao) })) };
    };
    r.get('/api/chat', chiNguoiDung, bat(async (req, res) => { res.json(await tomTat(req)); }));
    r.get('/api/chat/:ma', chiNguoiDung, bat(async (req, res) => { res.json(await thread(req)); }));
    r.post('/api/chat/chu/:maHomestay', canVaiTro(VaiTro.KhachHang), bat(async (req, res) => {
      const h = await this.c.hoTro.moVoiChu(nguoiHienTai(req), req.params.maHomestay); res.json({ ma: h.maHoiThoai });
    }));
    r.post('/api/chat/:ma', chiNguoiDung, bat(async (req, res) => {
      try { await this.c.hoTro.gui(nguoiHienTai(req), req.params.ma, req.body.noiDung, 'ChuHomestay'); }
      catch (e: any) { if (laLoiNhapLieu(e)) return res.status(400).json({ loi: e.message }); throw e; }
      res.json(await thread(req));
    }));
    // Dự phòng khi trình duyệt tắt JavaScript: mở cuộc trò chuyện rồi quay lại trang homestay, hộp chat tự mở theo ?chat=
    r.post('/tin-nhan/chu/:maHomestay', canVaiTro(VaiTro.KhachHang), bat(async (req, res) => {
      const h = await this.c.hoTro.moVoiChu(nguoiHienTai(req), req.params.maHomestay); res.redirect(`/homestay/${req.params.maHomestay}?chat=${h.maHoiThoai}`);
    }));

    // ---- Quản trị hỗ trợ ----
    r.get('/admin/ho-tro', admin, bat(async (req, res) => {
      const tt = ['Mo', 'DaTraLoi', 'Dong'].includes(String(req.query.tt)) ? (String(req.query.tt) as TrangThaiPhieu) : undefined;
      res.render('admin/ho-tro', { tieuDe: 'Hỗ trợ khách hàng', phieu: await this.c.hoTro.dsPhieuQuanTri(tt), tt: tt ?? '', hoiThoai: await this.c.hoTro.hopThu(nguoiHienTai(req), 'HoTro'), NHAN: NHAN_TRANG_THAI_PHIEU });
    }));
    r.get('/admin/ho-tro/cau-hoi', admin, bat(async (req, res) => {
      const ma = String(req.query.sua ?? '');
      const ds = await this.c.hoTro.dsCauHoi();
      res.render('admin/cau-hoi', { tieuDe: 'Câu hỏi thường gặp', ds, chuDe: CHU_DE_HO_TRO, sua: ds.find(x => x.maCauHoi === ma) ?? null });
    }));
    r.post('/admin/ho-tro/cau-hoi', admin, bat(async (req, res) => {
      await this.c.hoTro.themCauHoi(nguoiHienTai(req), req.body); baoOk(req, 'Đã thêm câu hỏi.'); res.redirect('/admin/ho-tro/cau-hoi');
    }));
    r.post('/admin/ho-tro/cau-hoi/:ma', admin, bat(async (req, res) => {
      await this.c.hoTro.suaCauHoi(nguoiHienTai(req), req.params.ma, req.body); baoOk(req, 'Đã cập nhật câu hỏi.'); res.redirect('/admin/ho-tro/cau-hoi');
    }));
    r.post('/admin/ho-tro/cau-hoi/:ma/xoa', admin, bat(async (req, res) => {
      await this.c.hoTro.xoaCauHoi(nguoiHienTai(req), req.params.ma); baoOk(req, 'Đã xóa câu hỏi.'); res.redirect('/admin/ho-tro/cau-hoi');
    }));
    return r;
  }
}
