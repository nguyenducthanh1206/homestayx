import { Repositories } from '../dal/repositories.js';
import { BangGia, Phong } from '../domain/homestay.js';
import { LoaiNgay } from '../domain/enums.js';
import { dsNgay } from '../util/ngay.js';

export interface DongGia { ngay: string; loaiNgay: LoaiNgay; donGia: number }
export interface BangTinhGia { soDem: number; tongTien: number; chiTiet: DongGia[] }

/** Tính tiền phòng theo từng đêm (RBTV04 / BR4). */
export class TinhGiaService {
  tinhTuBangGia(bangGias: BangGia[], nhan: string, tra: string): BangTinhGia {
    const chiTiet = dsNgay(nhan, tra).map(ngay => ({
      ngay, loaiNgay: BangGia.xacDinhLoaiNgay(ngay, bangGias), donGia: BangGia.layDonGiaTheoNgay(ngay, bangGias)
    }));
    return { soDem: chiTiet.length, tongTien: chiTiet.reduce((s, c) => s + c.donGia, 0), chiTiet };
  }
  async tinhTongTien(r: Repositories, phong: Phong, nhan: string, tra: string): Promise<BangTinhGia> {
    const bg = await r.bangGia.dsTheoPhong(phong.maPhong);
    if (!bg.length) throw new Error(`Phòng ${phong.tenPhong} chưa có bảng giá`);
    return this.tinhTuBangGia(bg, nhan, tra);
  }
}
