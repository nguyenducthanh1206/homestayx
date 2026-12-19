import { UnitOfWork } from '../dal/repositories.js';
import { DonDatPhong, GiaoDichThanhToan, LichSuTrangThai } from '../domain/don.js';
import { Homestay, Phong } from '../domain/homestay.js';
import { KhongDuQuyen, KhongTimThay } from '../util/loi.js';
import { KetQuaTinhHoan, TinhTienHoanService } from './tinhTienHoanService.js';

export interface DonTomTat { don: DonDatPhong; phong: Phong; homestay: Homestay }
export interface ChiTietDon extends DonTomTat {
  lichSu: LichSuTrangThai[]; giaoDich: GiaoDichThanhToan[]; daThanhToan: number; conLai: number;
  xemTruocHuy: KetQuaTinhHoan | null;
}

/** UC TheoDoiTrangThaiDon (FR5, BR5). */
export class TheoDoiTrangThaiDonService {
  constructor(private readonly uow: UnitOfWork, private readonly tinhHoan: TinhTienHoanService) {}

  async danhSachDon(maKhachHang: string): Promise<DonTomTat[]> {
    const r = this.uow.doc();
    const ds = await r.donDatPhong.dsTheoKhach(maKhachHang);
    const kq: DonTomTat[] = [];
    for (const don of ds) {
      const phong = (await r.phong.timTheoMa(don.maPhong))!;
      kq.push({ don, phong, homestay: (await r.homestay.timTheoMa(phong.maHomestay))! });
    }
    return kq;
  }

  async chiTiet(maKhachHang: string, maDon: string): Promise<ChiTietDon> {
    const r = this.uow.doc();
    const don = await r.donDatPhong.timTheoMa(maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
    return this.dungChiTiet(don, r);
  }
  /** Dùng chung cho cả khách và chủ (sau khi đã kiểm tra quyền sở hữu ở tầng gọi). */
  async dungChiTiet(don: DonDatPhong, r = this.uow.doc()): Promise<ChiTietDon> {
    const phong = (await r.phong.timTheoMa(don.maPhong))!;
    const homestay = (await r.homestay.timTheoMa(phong.maHomestay))!;
    const giaoDich = await r.giaoDich.dsTheoDon(don.maDon);
    const thu = giaoDich.filter(g => g.daThanhCong() && g.loaiGiaoDich !== 'HoanTien').reduce((s, g) => s + g.soTien, 0);
    const hoan = giaoDich.filter(g => g.daThanhCong() && g.loaiGiaoDich === 'HoanTien').reduce((s, g) => s + g.soTien, 0);
    return {
      don, phong, homestay, lichSu: await r.lichSu.dsTheoDon(don.maDon), giaoDich, daThanhToan: thu - hoan,
      conLai: Math.max(0, don.tongTien - (thu - hoan)),
      xemTruocHuy: don.choPhepHuyDoi() ? await this.tinhHoan.tinhTienHoan(r, don) : null
    };
  }
}
