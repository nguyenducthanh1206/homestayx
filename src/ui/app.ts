import { laVideo } from '../util/media.js';
import { taoDich, taoDinhDangGia, dinhDangDiem, dinhDangSo } from './i18n.js';
import { DanhGia } from '../domain/khac.js';
import express, { ErrorRequestHandler, Express } from 'express';
import session from 'express-session';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Container } from '../config/container.js';
import { env } from '../config/env.js';
import { NHAN_LOAI_NGAY, NHAN_TRANG_THAI_DON, NHAN_TRANG_THAI_DOI_TAC } from '../domain/enums.js';
import { dinhDangGio, dinhDangNgay, dinhDangTien, homNay, congNgay } from '../util/ngay.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { baoLoi, kiemTraCsrf, nganhPhien } from './middleware/phien.js';
import { taoRouter } from './routes.js';

const thuMucGoc = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function taoApp(c: Container): Express {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(thuMucGoc, 'views'));
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:', 'https:'], mediaSrc: ["'self'"], connectSrc: ["'self'"], scriptSrc: ["'self'"], fontSrc: ["'self'"], formAction: ["'self'", 'https://sandbox.vnpayment.vn'], upgradeInsecureRequests: null } }
  }));
  app.use('/vendor', express.static(path.join(thuMucGoc, 'public', 'vendor'), { maxAge: '7d' }));
  app.use(express.static(path.join(thuMucGoc, 'public')));
  app.use('/media', express.static(c.tep.thuMuc, { maxAge: '7d', index: false, redirect: false }));
  app.use(express.urlencoded({ extended: true, limit: '200kb' }));
  app.use(session({ secret: env.sessionSecret, resave: false, saveUninitialized: false, name: 'hx.sid', cookie: { httpOnly: true, sameSite: 'lax', secure: env.isProd && env.baseUrl.startsWith('https'), maxAge: 8 * 3600 * 1000 } }));
  app.use(nganhPhien(c));
  app.use(kiemTraCsrf);
  app.use((req, res, next) => {
    const ngonNgu = req.session.ngonNgu ?? 'vi'; const tienTe = req.session.tienTe ?? 'VND';
    Object.assign(res.locals, { t: taoDich(ngonNgu), ngonNgu, tienTe, tienHT: taoDinhDangGia(tienTe, env.tyGiaUsd), diem: (d: number) => dinhDangDiem(d, ngonNgu), so: (n: number) => dinhDangSo(n, ngonNgu), xepLoaiDiem: DanhGia.xepLoai });
    Object.assign(res.locals, { laVideo, tien: dinhDangTien, ngay: dinhDangNgay, gio: dinhDangGio, homNay: homNay(), congNgay, NHAN_TRANG_THAI_DON, NHAN_TRANG_THAI_DOI_TAC, NHAN_LOAI_NGAY, tieuDe: 'HomestayX' });
    next();
  });
  app.use(taoRouter(c));
  app.use((_req, _res, next) => next(new KhongTimThay('Trang bạn tìm không tồn tại')));
  const xuLyLoi: ErrorRequestHandler = (err, req, res, _next) => {
    const nghiepVu = err instanceof LoiNghiepVu;
    const csrf = nghiepVu && err.maLoi === 'CSRF';
    const ma = err instanceof KhongTimThay ? 404 : err instanceof KhongDuQuyen || csrf ? 403 : nghiepVu ? 400 : 500;
    if (!nghiepVu) console.error(err);
    // Lỗi nghiệp vụ trong thao tác ghi: quay lại trang trước kèm thông báo
    if (req.method === 'POST' && nghiepVu && ma === 400 && !csrf) {
      baoLoi(req, err.message);
      return res.redirect(req.get('referer') ? new URL(req.get('referer')!).pathname + new URL(req.get('referer')!).search : '/');
    }
    res.status(ma).render('loi', { ma, thongDiep: nghiepVu ? err.message : 'Hệ thống gặp sự cố, vui lòng thử lại sau', tieuDe: 'Có lỗi xảy ra' });
  };
  app.use(xuLyLoi);
  return app;
}
