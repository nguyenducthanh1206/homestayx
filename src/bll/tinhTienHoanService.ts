import { Repositories } from '../dal/repositories.js';
import { DonDatPhong } from '../domain/don.js';
import { ChinhSachHuy } from '../domain/homestay.js';
import { LoaiGiaoDich, TrangThaiGiaoDich } from '../domain/enums.js';
import { homNay } from '../util/ngay.js';

export interface KetQuaTinhHoan { soNgayTruoc: number; tyLeHoan: number; tienCocDaThu: number; soTienHoan: number; chinhSach: ChinhSachHuy[] }

/** UC TinhTienHoan (FR7, BR3, RBTV06): được gọi từ HuyDoiDatPhong, không có tác nhân. */
export class TinhTienHoanService {
  async tinhTienHoan(r: Repositories, don: DonDatPhong): Promise<KetQuaTinhHoan> {
    const phong = (await r.phong.timTheoMa(don.maPhong))!;
    const chinhSach = await r.chinhSachHuy.dsTheoHomestay(phong.maHomestay);
    const gd = await r.giaoDich.dsTheoDon(don.maDon);
    const thanhCong = gd.filter(g => g.trangThai === TrangThaiGiaoDich.ThanhCong);
    const tienCocDaThu = thanhCong.filter(g => g.loaiGiaoDich === LoaiGiaoDich.DatCoc).reduce((s, g) => s + g.soTien, 0)
      - thanhCong.filter(g => g.loaiGiaoDich === LoaiGiaoDich.HoanTien).reduce((s, g) => s + g.soTien, 0);
    const soNgayTruoc = don.soNgayTruocNhan(homNay());
    const tyLeHoan = tienCocDaThu > 0 ? ChinhSachHuy.tinhTyLeHoan(chinhSach, soNgayTruoc) : 0;
    const soTienHoan = tienCocDaThu > 0 ? ChinhSachHuy.tinhTienHoan(chinhSach, tienCocDaThu, soNgayTruoc) : 0;
    return { soNgayTruoc, tyLeHoan, tienCocDaThu, soTienHoan, chinhSach };
  }
}
