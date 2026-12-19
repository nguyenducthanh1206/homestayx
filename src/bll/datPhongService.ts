import { UnitOfWork } from '../dal/repositories.js';
import { env } from '../config/env.js';
import { DonDatPhong } from '../domain/don.js';
import { TrangThaiDon } from '../domain/enums.js';
import { KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { dinhDangNgay, dinhDangTien } from '../util/ngay.js';
import { kiemTraKhoangNgay, soNguyenDuong } from './kiemTra.js';
import { LichPhongService } from './lichPhongService.js';
import { ThongBaoService } from './thongBaoService.js';
import { TinhGiaService } from './tinhGiaService.js';
import { VongDoiDonService } from './vongDoiDonService.js';

export interface FormDatPhong { maPhong: string; ngayNhan: string; ngayTra: string; soKhach: number | string }

/** UC DatPhong (FR3, BR1, BR2, BR4; RBTV01-05, RBTV08). */
export class DatPhongService {
  constructor(
    private readonly uow: UnitOfWork, private readonly tinhGia: TinhGiaService, private readonly lich: LichPhongService,
    private readonly vongDoi: VongDoiDonService, private readonly thongBao: ThongBaoService
  ) {}

  async taoDon(maKhachHang: string, f: FormDatPhong): Promise<DonDatPhong> {
    kiemTraKhoangNgay(f.ngayNhan, f.ngayTra);
    const soKhach = soNguyenDuong(f.soKhach, 'Số khách');
    return this.uow.chay(async r => {
      // Khóa dòng phòng: các giao dịch đặt cùng phòng được xử lý tuần tự -> không thể đặt trùng (BR1)
      const phong = await r.phong.timTheoMaVaKhoa(f.maPhong);
      if (!phong || !phong.dangHoatDong()) throw new KhongTimThay('Phòng không tồn tại hoặc đang ngừng kinh doanh');
      if (!phong.kiemTraSucChua(soKhach)) throw new LoiNghiepVu(`Số khách vượt sức chứa của phòng (tối đa ${phong.sucChua} khách)`, 'VUOT_SUC_CHUA');
      const tg = await this.tinhGia.tinhTongTien(r, phong, f.ngayNhan, f.ngayTra);
      const don = new DonDatPhong({
        maDon: await r.ma.tiepTheo('DDP'), maKhachHang, maPhong: phong.maPhong, ngayNhan: f.ngayNhan, ngayTra: f.ngayTra, soKhach,
        tongTien: tg.tongTien, tienCoc: DonDatPhong.tinhTienCoc(tg.tongTien, env.tyLeCoc), trangThai: TrangThaiDon.ChoXacNhan,
        lyDoHuy: null, ngayTao: new Date()
      });
      await r.donDatPhong.them(don);
      await this.lich.khoaLich(r, phong.maPhong, don.ngayNhan, don.ngayTra, don.maDon); // ném lỗi nếu phòng vừa bị đặt
      await this.vongDoi.ghiTaoMoi(r, don);
      const homestay = (await r.homestay.timTheoMa(phong.maHomestay))!;
      await this.thongBao.gui(r, homestay.maChuHomestay, 'Có đơn đặt phòng mới',
        `Đơn ${don.maDon}: ${phong.tenPhong}, ${dinhDangNgay(don.ngayNhan)} - ${dinhDangNgay(don.ngayTra)}, ${soKhach} khách, tổng ${dinhDangTien(don.tongTien)}. Vui lòng xác nhận hoặc từ chối.`);
      return don;
    });
  }
}
