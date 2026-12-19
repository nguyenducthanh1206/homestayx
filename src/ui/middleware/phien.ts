import crypto from 'node:crypto';
import { NextFunction, Request, RequestHandler, Response } from 'express';
import { NguoiDungBatKy } from '../../domain/nguoiDung.js';
import { VaiTro } from '../../domain/enums.js';
import { KhongDuQuyen, LoiNghiepVu } from '../../util/loi.js';
import { Container } from '../../config/container.js';

declare module 'express-session' {
  interface SessionData {
    nguoiDung?: { ma: string; vaiTro: VaiTro; hoTen: string };
    csrf?: string;
    flash?: { loai: 'thanhCong' | 'loi' | 'thongTin'; noiDung: string }[];
    sau?: string;
    tienTe?: 'VND' | 'USD';
    ngonNgu?: 'vi' | 'en';
  }
}
declare global {
  namespace Express { interface Request { nguoi?: NguoiDungBatKy } }
}

export const baoLoi = (req: Request, noiDung: string) => (req.session.flash ??= []).push({ loai: 'loi', noiDung });
export const baoOk = (req: Request, noiDung: string) => (req.session.flash ??= []).push({ loai: 'thanhCong', noiDung });

/** Bọc handler async để lỗi đi vào error middleware. */
export const bat = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { fn(req, res, next).catch(next); };

/** Gắn người dùng hiện tại, flash, CSRF token và số thông báo chưa đọc vào mọi view. */
export const nganhPhien = (c: Container): RequestHandler => bat(async (req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrf = req.session.csrf;
  res.locals.flash = req.session.flash ?? [];
  req.session.flash = [];
  res.locals.dangNhap = null; res.locals.soThongBao = 0; res.locals.soTinMoi = 0; res.locals.soTinChat = 0; res.locals.duongDan = req.path;
  const s = req.session.nguoiDung;
  if (s) {
    const nd = await c.taiKhoan.layTheoMa(s.ma).catch(() => null);
    if (!nd || !nd.dangHoatDong()) { delete req.session.nguoiDung; }
    else {
      req.nguoi = nd; res.locals.dangNhap = nd; s.vaiTro = nd.vaiTro;
      res.locals.soThongBao = await c.thongBao.demChuaXem(nd.maNguoiDung);
      res.locals.soTinMoi = await c.hoTro.demChuaDocHoTro(nd);
      res.locals.soTinChat = await c.hoTro.demChuaDocNguoiDung(nd);
    }
  }
  next();
});

/** Chống CSRF: mọi yêu cầu ghi phải mang token trong form (_csrf). */
export const kiemTraCsrf: RequestHandler = (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  // Callback từ cổng thanh toán (máy chủ gọi máy chủ) được xác thực bằng chữ ký, không dùng CSRF.
  if (req.path === '/thanh-toan/vnpay-ipn') return next();
  const t = String(req.body?._csrf ?? req.get('x-csrf-token') ?? '');
  const ok = t.length === (req.session.csrf?.length ?? -1) && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(req.session.csrf!));
  if (!ok) return next(new LoiNghiepVu('Phiên làm việc đã hết hạn hoặc yêu cầu không hợp lệ, vui lòng thử lại', 'CSRF'));
  next();
};

export const canDangNhap: RequestHandler = (req, res, next) => {
  if (req.nguoi) return next();
  req.session.sau = req.method === 'GET' ? req.originalUrl : '/';
  baoLoi(req, 'Vui lòng đăng nhập để tiếp tục');
  res.redirect('/dang-nhap');
};
export const canVaiTro = (...vt: VaiTro[]): RequestHandler => (req, res, next) => {
  if (!req.nguoi) return canDangNhap(req, res, next);
  if (!vt.includes(req.nguoi.vaiTro)) return next(new KhongDuQuyen());
  next();
};
export const nguoiHienTai = (req: Request): NguoiDungBatKy => req.nguoi!;
export const maHienTai = (req: Request): string => req.nguoi!.maNguoiDung;
