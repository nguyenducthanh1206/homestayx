import { Router } from 'express';
import { Container } from '../../config/container.js';
import { bat, canDangNhap, maHienTai } from '../middleware/phien.js';

/** UI xem thông báo trong ứng dụng (FR5). */
export class ThongBaoController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    r.get('/thong-bao', canDangNhap, bat(async (req, res) => {
      const ds = await this.c.thongBao.xemThongBao(maHienTai(req));
      res.render('thong-bao', { tieuDe: 'Thông báo', ds });
    }));
    r.post('/thong-bao/doc-tat-ca', canDangNhap, bat(async (req, res) => {
      await this.c.thongBao.danhDauTatCaDaXem(maHienTai(req));
      res.redirect('/thong-bao');
    }));
    return r;
  }
}
