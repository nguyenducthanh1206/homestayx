import { Router } from 'express';
import { Container } from '../config/container.js';
import { XacThucController } from './controllers/xacThucController.js';
import { PhongController } from './controllers/phongController.js';
import { DonKhachController } from './controllers/donKhachController.js';
import { DoiTacController } from './controllers/doiTacController.js';
import { QuanTriController } from './controllers/quanTriController.js';
import { ChuController } from './controllers/chuController.js';
import { TrangController } from './controllers/trangController.js';
import { HoTroController } from './controllers/hoTroController.js';
import { ThongBaoController } from './controllers/thongBaoController.js';

export function taoRouter(c: Container): Router {
  const r = Router();
  for (const ctl of [new XacThucController(c), new PhongController(c), new DonKhachController(c), new DoiTacController(c), new QuanTriController(c), new ChuController(c), new ThongBaoController(c), new HoTroController(c), new TrangController(c)]) r.use(ctl.router());
  return r;
}
