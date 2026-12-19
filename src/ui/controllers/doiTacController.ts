import { Router } from 'express';
import { Container } from '../../config/container.js';
import { VaiTro } from '../../domain/enums.js';
import { LoiNghiepVu } from '../../util/loi.js';
import { bat, baoOk, canVaiTro, nguoiHienTai } from '../middleware/phien.js';

/** UI cho UC DangKyDoiTac: khách xem thông tin đối tác và gửi đơn xin làm chủ homestay. */
export class DoiTacController {
  constructor(private readonly c: Container) {}
  router(): Router {
    const r = Router();
    const hienTrang = async (req: any, res: any, f: any, flash?: any[], ma = 200) => {
      const don = req.nguoi?.vaiTro === VaiTro.KhachHang ? await this.c.doiTac.donCuaToi(req.nguoi.maNguoiDung) : [];
      res.status(ma).render('doi-tac/gioi-thieu', { tieuDe: 'Trở thành đối tác', don, f, flash });
    };
    r.get('/doi-tac', bat(async (req, res) => {
      const don = req.nguoi?.vaiTro === VaiTro.KhachHang ? await this.c.doiTac.donCuaToi(req.nguoi.maNguoiDung) : [];
      const gan = don[0]; // đơn bị từ chối gần nhất: điền sẵn lại để sửa
      await hienTrang(req, res, gan && !gan.choDuyet() ? { ...gan } : {});
    }));
    r.post('/doi-tac', canVaiTro(VaiTro.KhachHang), bat(async (req, res) => {
      try {
        await this.c.doiTac.guiDon(nguoiHienTai(req), req.body);
        baoOk(req, 'Đã gửi đơn đăng ký đối tác. Quản trị viên sẽ xem xét và thông báo kết quả cho bạn.');
        res.redirect('/doi-tac');
      } catch (e: any) {
        if (!(e instanceof LoiNghiepVu)) throw e;
        await hienTrang(req, res, req.body, [{ loai: 'loi', noiDung: e.message }], 400);
      }
    }));
    return r;
  }
}
