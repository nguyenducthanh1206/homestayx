import { Repositories, UnitOfWork } from '../dal/repositories.js';
import { PhongKemHomestay } from '../dal/homestayRepository.js';
import { BangGia, ChinhSachHuy, Homestay, LichPhong, Phong } from '../domain/homestay.js';
import { LoaiNgay, TrangThaiPhong } from '../domain/enums.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { congNgay, dsNgay, laNgayHopLe, ngayDauThang, ngayDauThangSau } from '../util/ngay.js';
import { chuoiBatBuoc, chuoiTuyChon, soNguyenDuong } from './kiemTra.js';
import { LichPhongService } from './lichPhongService.js';
import { TepService, TOI_DA_ANH_MOI_PHONG } from './tepService.js';
import { laAnhCoSan, laVideo } from '../util/media.js';

export interface FormHomestay { tenHomestay: string; diaChi: string; tinhThanh: string; moTa?: string; gioNhanPhong?: string; gioTraPhong?: string }
export interface DongBangGia { loaiNgay: string; giaTien: number | string; ngayApDungTu?: string; ngayApDungDen?: string }
export interface FormPhong {
  maHomestay: string; tenPhong: string; loaiPhong: string; sucChua: number | string; moTa?: string; danhSachAnh?: string[]; trangThai: string;
  bangGia: DongBangGia[];
}
export interface MucChinhSach { soNgayToiThieu: number | string; soNgayToiDa?: number | string | null; tyLeHoan: number | string; moTa?: string }

const gioHopLe = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** UC QuanLyPhong (FR2, BR1, BR4; RBTV02, RBTV04). Mọi thay đổi lưu vào CSDL nên khách tìm kiếm thấy ngay. */
export class QuanLyPhongService {
  constructor(private readonly uow: UnitOfWork, private readonly lich: LichPhongService, private readonly tep: TepService) {}

  // ---------- Homestay & chính sách hủy ----------
  dsHomestay(maChu: string): Promise<Homestay[]> { return this.uow.doc().homestay.dsTheoChu(maChu); }

  private kiemTraHomestay(f: FormHomestay) {
    const nhan = f.gioNhanPhong || '14:00'; const tra = f.gioTraPhong || '12:00';
    if (!gioHopLe(nhan) || !gioHopLe(tra)) throw new LoiNghiepVu('Giờ nhận/trả phòng không hợp lệ (định dạng HH:mm)');
    return {
      tenHomestay: chuoiBatBuoc(f.tenHomestay, 'Tên homestay', 150), diaChi: chuoiBatBuoc(f.diaChi, 'Địa chỉ', 255),
      tinhThanh: chuoiBatBuoc(f.tinhThanh, 'Tỉnh/thành phố', 100), moTa: chuoiTuyChon(f.moTa, 4000), gioNhanPhong: nhan, gioTraPhong: tra
    };
  }
  private async kiemTraDiemDen(r: Repositories, ten: string): Promise<void> {
    if (!(await r.diemDen.timTheoTen(ten))) throw new LoiNghiepVu('Hãy chọn địa điểm trong danh sách (quản trị viên có thể thêm địa điểm mới)');
  }
  async themHomestay(maChu: string, f: FormHomestay): Promise<Homestay> {
    const v = this.kiemTraHomestay(f);
    return this.uow.chay(async r => {
      await this.kiemTraDiemDen(r, v.tinhThanh);
      const h = new Homestay({ maHomestay: await r.ma.tiepTheo('HS'), maChuHomestay: maChu, ...v });
      await r.homestay.them(h);
      await this.datChinhSachMacDinh(r, h.maHomestay);
      return h;
    });
  }
  /** Chính sách hủy giả định ban đầu (BR3): >=7 ngày hoàn 100%, 3-6 ngày hoàn 50%, dưới 3 ngày không hoàn. */
  private async datChinhSachMacDinh(r: Repositories, maHomestay: string): Promise<void> {
    const mau: [number, number | null, number, string][] = [
      [7, null, 100, 'Hủy trước nhận phòng từ 7 ngày: hoàn 100% tiền cọc'],
      [3, 6, 50, 'Hủy trước nhận phòng 3-6 ngày: hoàn 50% tiền cọc'],
      [0, 2, 0, 'Hủy trước nhận phòng dưới 3 ngày hoặc không đến: không hoàn cọc']
    ];
    for (const [min, max, ty, mota] of mau) {
      await r.chinhSachHuy.them(new ChinhSachHuy({ maChinhSach: await r.ma.tiepTheo('CSH'), maHomestay, soNgayToiThieu: min, soNgayToiDa: max, tyLeHoan: ty, moTa: mota }));
    }
  }
  private async homestayCuaChu(r: Repositories, maChu: string, maHomestay: string): Promise<Homestay> {
    const h = await r.homestay.timTheoMa(maHomestay);
    if (!h) throw new KhongTimThay('Không tìm thấy homestay');
    if (h.maChuHomestay !== maChu) throw new KhongDuQuyen();
    return h;
  }
  async capNhatHomestay(maChu: string, maHomestay: string, f: FormHomestay): Promise<void> {
    const v = this.kiemTraHomestay(f);
    await this.uow.chay(async r => {
      const h = await this.homestayCuaChu(r, maChu, maHomestay);
      if (v.tinhThanh !== h.tinhThanh) await this.kiemTraDiemDen(r, v.tinhThanh);
      Object.assign(h, v);
      await r.homestay.capNhat(h);
    });
  }
  async layChinhSachHuy(maChu: string, maHomestay: string): Promise<{ homestay: Homestay; chinhSach: ChinhSachHuy[] }> {
    const r = this.uow.doc();
    return { homestay: await this.homestayCuaChu(r, maChu, maHomestay), chinhSach: await r.chinhSachHuy.dsTheoHomestay(maHomestay) };
  }
  async capNhatChinhSachHuy(maChu: string, maHomestay: string, muc: MucChinhSach[]): Promise<void> {
    if (!muc.length) throw new LoiNghiepVu('Cần ít nhất một mốc chính sách hủy');
    const ds = muc.map(m => {
      const min = Number(m.soNgayToiThieu); const ty = Number(m.tyLeHoan);
      const max = m.soNgayToiDa === '' || m.soNgayToiDa === undefined || m.soNgayToiDa === null ? null : Number(m.soNgayToiDa);
      if (!Number.isInteger(min) || min < 0) throw new LoiNghiepVu('Số ngày tối thiểu phải là số nguyên không âm');
      if (max !== null && (!Number.isInteger(max) || max < min)) throw new LoiNghiepVu('Số ngày tối đa phải lớn hơn hoặc bằng số ngày tối thiểu');
      if (!(ty >= 0 && ty <= 100)) throw new LoiNghiepVu('Tỉ lệ hoàn phải từ 0 đến 100'); // RBTV06
      return { min, max, ty, mota: chuoiTuyChon(m.moTa, 255) };
    }).sort((a, b) => a.min - b.min);
    if (ds[0].min !== 0) throw new LoiNghiepVu('Cần có mốc bắt đầu từ 0 ngày để mọi thời điểm hủy đều có quy định');
    for (let i = 0; i < ds.length - 1; i++) {
      const hanTren = ds[i].max;
      if (hanTren === null || hanTren >= ds[i + 1].min) throw new LoiNghiepVu('Các mốc chính sách hủy không được chồng lấn nhau');
      if (hanTren + 1 !== ds[i + 1].min) throw new LoiNghiepVu('Các mốc chính sách hủy phải liên tục, không bỏ trống ngày nào');
    }
    if (ds[ds.length - 1].max !== null) throw new LoiNghiepVu('Mốc cuối cùng phải không giới hạn số ngày tối đa (để trống)');
    await this.uow.chay(async r => {
      await this.homestayCuaChu(r, maChu, maHomestay);
      await r.chinhSachHuy.xoaTheoHomestay(maHomestay);
      for (const d of ds) {
        await r.chinhSachHuy.them(new ChinhSachHuy({ maChinhSach: await r.ma.tiepTheo('CSH'), maHomestay, soNgayToiThieu: d.min, soNgayToiDa: d.max, tyLeHoan: d.ty, moTa: d.mota }));
      }
    });
  }

  // ---------- Phòng, bảng giá, lịch ----------
  dsPhong(maChu: string): Promise<PhongKemHomestay[]> { return this.uow.doc().phong.dsTheoChu(maChu); }

  private async phongCuaChu(r: Repositories, maChu: string, maPhong: string, khoa = false): Promise<Phong> {
    const p = khoa ? await r.phong.timTheoMaVaKhoa(maPhong) : await r.phong.timTheoMa(maPhong);
    if (!p) throw new KhongTimThay('Không tìm thấy phòng');
    await this.homestayCuaChu(r, maChu, p.maHomestay);
    return p;
  }
  async layPhong(maChu: string, maPhong: string) {
    const r = this.uow.doc();
    const phong = await this.phongCuaChu(r, maChu, maPhong);
    return { phong, homestay: (await r.homestay.timTheoMa(phong.maHomestay))!, bangGia: await r.bangGia.dsTheoPhong(maPhong) };
  }

  private kiemTraPhong(f: FormPhong, maChu: string, hienCo: string[] = []) {
    const sucChua = soNguyenDuong(f.sucChua, 'Sức chứa');
    if (sucChua > 50) throw new LoiNghiepVu('Sức chứa tối đa 50 khách');
    if (!Object.values(TrangThaiPhong).includes(f.trangThai as TrangThaiPhong)) throw new LoiNghiepVu('Trạng thái phòng không hợp lệ');
    const anh = [...new Set((Array.isArray(f.danhSachAnh) ? f.danhSachAnh : []).map(s => String(s).trim()).filter(Boolean))];
    if (anh.length > TOI_DA_ANH_MOI_PHONG) throw new LoiNghiepVu(`Mỗi phòng tối đa ${TOI_DA_ANH_MOI_PHONG} ảnh/video`);
    for (const a of anh) {
      const cua = /^\/media\/([A-Za-z0-9]+)\/[a-f0-9]{24}\.(jpg|png|gif|webp|mp4|webm)$/.exec(a);
      if (!(cua && cua[1] === maChu) && !hienCo.includes(a) && !laAnhCoSan(a)) throw new LoiNghiepVu('Có ảnh/video không hợp lệ, hãy tải lên lại');
    }
    if (anh.length && laVideo(anh[0])) throw new LoiNghiepVu('Mục đầu tiên là ảnh bìa nên phải là ảnh, hãy đưa một ảnh lên đầu danh sách');
    const bg = (f.bangGia ?? []).filter(d => d && (String(d.giaTien ?? '').trim() !== '' || d.ngayApDungTu));
    if (!bg.some(d => d.loaiNgay === LoaiNgay.NgayThuong && !d.ngayApDungTu && !d.ngayApDungDen)) {
      throw new LoiNghiepVu('Bảng giá phải có giá ngày thường (không giới hạn khoảng ngày)');
    }
    const dongGia = bg.map(d => {
      if (!Object.values(LoaiNgay).includes(d.loaiNgay as LoaiNgay)) throw new LoiNghiepVu('Loại ngày trong bảng giá không hợp lệ');
      const gia = Number(d.giaTien);
      if (!(gia > 0) || gia > 1e9) throw new LoiNghiepVu('Đơn giá phải lớn hơn 0 (RBTV04)');
      const tu = d.ngayApDungTu || null; const den = d.ngayApDungDen || null;
      if ((tu && !laNgayHopLe(tu)) || (den && !laNgayHopLe(den))) throw new LoiNghiepVu('Ngày áp dụng giá không hợp lệ');
      if (tu && den && tu > den) throw new LoiNghiepVu('Ngày bắt đầu áp dụng giá phải trước ngày kết thúc');
      if (d.loaiNgay === LoaiNgay.NgayLe && (!tu || !den)) throw new LoiNghiepVu('Giá ngày lễ cần khai báo khoảng ngày áp dụng');
      return { loaiNgay: d.loaiNgay as LoaiNgay, giaTien: Math.round(gia), ngayApDungTu: tu, ngayApDungDen: den };
    });
    return {
      tenPhong: chuoiBatBuoc(f.tenPhong, 'Tên phòng', 100), loaiPhong: chuoiBatBuoc(f.loaiPhong, 'Loại phòng', 50), sucChua,
      moTa: chuoiTuyChon(f.moTa, 4000), danhSachAnh: anh, trangThai: f.trangThai as TrangThaiPhong, dongGia
    };
  }
  private async luuBangGia(r: Repositories, maPhong: string, dongGia: ReturnType<QuanLyPhongService['kiemTraPhong']>['dongGia']) {
    await r.bangGia.xoaTheoPhong(maPhong);
    for (const d of dongGia) await r.bangGia.them(new BangGia({ maBangGia: await r.ma.tiepTheo('BG'), maPhong, ...d }));
  }

  async themPhong(maChu: string, f: FormPhong): Promise<Phong> {
    const v = this.kiemTraPhong(f, maChu);
    return this.uow.chay(async r => {
      await this.homestayCuaChu(r, maChu, f.maHomestay);
      const p = new Phong({ maPhong: await r.ma.tiepTheo('PH'), maHomestay: f.maHomestay, tenPhong: v.tenPhong, loaiPhong: v.loaiPhong, sucChua: v.sucChua, moTa: v.moTa, danhSachAnh: v.danhSachAnh, trangThai: v.trangThai });
      await r.phong.them(p);
      await this.luuBangGia(r, p.maPhong, v.dongGia);
      return p;
    }).then(p => { this.tep.manifest.datPhong(p.maPhong, p.tenPhong, p.danhSachAnh); return p; });
  }
  async capNhatPhong(maChu: string, maPhong: string, f: FormPhong): Promise<void> {
    const hienCo = (await this.uow.doc().phong.timTheoMa(maPhong))?.danhSachAnh ?? [];
    const v = this.kiemTraPhong(f, maChu, hienCo);
    await this.uow.chay(async r => {
      const p = await this.phongCuaChu(r, maChu, maPhong, true);
      Object.assign(p, { tenPhong: v.tenPhong, loaiPhong: v.loaiPhong, sucChua: v.sucChua, moTa: v.moTa, trangThai: v.trangThai });
      const cu = p.danhSachAnh;
      Object.assign(p, { danhSachAnh: v.danhSachAnh });
      await r.phong.capNhat(p);
      await this.luuBangGia(r, maPhong, v.dongGia);
      return cu.filter(a => !v.danhSachAnh.includes(a));
    }).then(async boBo => {
      this.tep.manifest.datPhong(maPhong, v.tenPhong, v.danhSachAnh);
      for (const a of boBo) await this.tep.xoa(maChu, a);
    });
  }

  /** Lưới lịch một tháng: mỗi ngày kèm trạng thái và mã đơn (nếu có). */
  async lichThang(maChu: string, maPhong: string, thang: number, nam: number): Promise<{ ngay: string; lich: LichPhong | null }[]> {
    const r = this.uow.doc();
    await this.phongCuaChu(r, maChu, maPhong);
    const tu = ngayDauThang(thang, nam); const den = ngayDauThangSau(thang, nam);
    const co = new Map((await r.lichPhong.dsTheoKhoang(maPhong, tu, den)).map(l => [l.ngay, l]));
    return dsNgay(tu, den).map(ngay => ({ ngay, lich: co.get(ngay) ?? null }));
  }
  async khoaLich(maChu: string, maPhong: string, tu: string, den: string, ghiChu: string): Promise<void> {
    if (!laNgayHopLe(tu) || !laNgayHopLe(den) || den < tu) throw new LoiNghiepVu('Khoảng ngày khóa không hợp lệ');
    const denLoaiTru = congNgay(den, 1); // ngày kết thúc được tính là ngày bị khóa
    await this.uow.chay(async r => {
      await this.phongCuaChu(r, maChu, maPhong, true);
      await this.lich.khoaThuCong(r, maPhong, tu, denLoaiTru, chuoiTuyChon(ghiChu, 255) ?? 'Chủ khóa phòng');
    });
  }
  async moKhoaLich(maChu: string, maPhong: string, tu: string, den: string): Promise<void> {
    if (!laNgayHopLe(tu) || !laNgayHopLe(den) || den < tu) throw new LoiNghiepVu('Khoảng ngày mở khóa không hợp lệ');
    await this.uow.chay(async r => {
      await this.phongCuaChu(r, maChu, maPhong, true);
      await this.lich.moKhoaThuCong(r, maPhong, tu, congNgay(den, 1));
    });
  }
}
