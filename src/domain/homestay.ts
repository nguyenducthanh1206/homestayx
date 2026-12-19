import { LoaiNgay, TrangThaiLich, TrangThaiPhong } from './enums.js';
import { laCuoiTuan, soNgayGiua } from '../util/ngay.js';

export interface HomestayProps {
  maHomestay: string; maChuHomestay: string; tenHomestay: string; diaChi: string; tinhThanh: string;
  moTa: string | null; gioNhanPhong: string; gioTraPhong: string;
}
export interface Homestay extends HomestayProps {}
export class Homestay {
  constructor(p: HomestayProps) { Object.assign(this, p); }
}

export interface PhongProps {
  maPhong: string; maHomestay: string; tenPhong: string; loaiPhong: string; sucChua: number;
  moTa: string | null; danhSachAnh: string[]; trangThai: TrangThaiPhong;
}
export interface Phong extends PhongProps {}
export class Phong {
  constructor(p: PhongProps) { Object.assign(this, p); }
  kiemTraSucChua(soKhach: number): boolean {
    return Number.isInteger(soKhach) && soKhach >= 1 && soKhach <= this.sucChua;
  }
  dangHoatDong(): boolean { return this.trangThai === TrangThaiPhong.HoatDong; }
  /** Mục đầu tiên trong danh sách là ảnh bìa (luôn là ảnh, không phải video). */
  anhDaiDien(): string { return this.danhSachAnh[0] ?? '/img/rooms/mac-dinh.svg'; }
}

export interface BangGiaProps {
  maBangGia: string; maPhong: string; loaiNgay: LoaiNgay; giaTien: number;
  ngayApDungTu: string | null; ngayApDungDen: string | null;
}
export interface BangGia extends BangGiaProps {}
export class BangGia {
  constructor(p: BangGiaProps) { Object.assign(this, p); }
  apDungCho(ngay: string): boolean {
    return (!this.ngayApDungTu || ngay >= this.ngayApDungTu) && (!this.ngayApDungDen || ngay <= this.ngayApDungDen);
  }
  /**
   * BR4: xác định loại của một đêm lưu trú.
   * Ưu tiên ngày lễ (khoảng ngày khai báo trong bảng giá) > cuối tuần (đêm thứ Sáu, thứ Bảy) > ngày thường.
   */
  static xacDinhLoaiNgay(ngay: string, bangGias: BangGia[]): LoaiNgay {
    if (bangGias.some(b => b.loaiNgay === LoaiNgay.NgayLe && b.ngayApDungTu && b.apDungCho(ngay))) return LoaiNgay.NgayLe;
    return laCuoiTuan(ngay) ? LoaiNgay.CuoiTuan : LoaiNgay.NgayThuong;
  }
  /** Đơn giá của đêm lưu trú; nếu chưa khai báo giá cho loại ngày thì dùng giá ngày thường. */
  static layDonGiaTheoNgay(ngay: string, bangGias: BangGia[]): number {
    const loai = BangGia.xacDinhLoaiNgay(ngay, bangGias);
    const tim = (l: LoaiNgay) => bangGias.filter(b => b.loaiNgay === l && b.apDungCho(ngay))
      // khoảng ngày hẹp hơn (có khai báo) được ưu tiên hơn mức giá mặc định
      .sort((a, b) => Number(!!b.ngayApDungTu) - Number(!!a.ngayApDungTu))[0];
    const b = tim(loai) ?? tim(LoaiNgay.NgayThuong);
    if (!b) throw new Error('Phòng chưa có bảng giá');
    return b.giaTien;
  }
}

export interface LichPhongProps {
  maPhong: string; ngay: string; maDon: string | null; trangThai: TrangThaiLich; ghiChu: string | null;
}
export interface LichPhong extends LichPhongProps {}
export class LichPhong {
  constructor(p: LichPhongProps) { Object.assign(this, p); }
  kiemTraKhaDung(): boolean { return this.trangThai === TrangThaiLich.Trong; }
}

export interface ChinhSachHuyProps {
  maChinhSach: string; maHomestay: string; soNgayToiThieu: number; soNgayToiDa: number | null;
  tyLeHoan: number; moTa: string | null;
}
export interface ChinhSachHuy extends ChinhSachHuyProps {}
export class ChinhSachHuy {
  constructor(p: ChinhSachHuyProps) { Object.assign(this, p); }
  apDungCho(soNgayTruoc: number): boolean {
    return soNgayTruoc >= this.soNgayToiThieu && (this.soNgayToiDa === null || soNgayTruoc <= this.soNgayToiDa);
  }
  /** BR3: tỉ lệ hoàn cọc theo mốc thời gian; hủy quá hạn nhận phòng (số ngày âm) không hoàn. */
  static tinhTyLeHoan(chinhSachs: ChinhSachHuy[], soNgayTruoc: number): number {
    return chinhSachs.find(c => c.apDungCho(soNgayTruoc))?.tyLeHoan ?? 0;
  }
  static tinhTienHoan(chinhSachs: ChinhSachHuy[], tienCoc: number, soNgayTruoc: number): number {
    return Math.round(tienCoc * ChinhSachHuy.tinhTyLeHoan(chinhSachs, soNgayTruoc) / 100);
  }
}

export { soNgayGiua };
