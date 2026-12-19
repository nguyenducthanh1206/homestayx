import { env } from '../config/env.js';
import { UnitOfWork } from '../dal/repositories.js';
import { PhongKemHomestay } from '../dal/homestayRepository.js';
import { ChinhSachHuy } from '../domain/homestay.js';
import { TrangThaiLich } from '../domain/enums.js';
import { KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { congNgay, homNay, laNgayHopLe } from '../util/ngay.js';
import { kiemTraKhoangNgay } from './kiemTra.js';
import { BangTinhGia, TinhGiaService } from './tinhGiaService.js';

export interface DieuKienTimKiem {
  diaDiem?: string; ngayNhan?: string; ngayTra?: string; soKhach?: number; giaToiThieu?: number; giaToiDa?: number;
}
export interface KetQuaPhong extends PhongKemHomestay {
  /** Giá thấp nhất của một đêm (hiển thị "từ ... /đêm"). */
  giaTu: number;
  /** Có khi khách nhập ngày: tổng tiền và số đêm. */
  tinhGia?: BangTinhGia;
}

const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

/** UC TimKiemPhong (FR1, NFR1). */
export class TimKiemPhongService {
  constructor(private readonly uow: UnitOfWork, private readonly tinhGia: TinhGiaService) {}

  async timKiem(dk: DieuKienTimKiem): Promise<{ ketQua: KetQuaPhong[]; coNgay: boolean }> {
    const coNgay = !!(dk.ngayNhan || dk.ngayTra);
    if (coNgay) kiemTraKhoangNgay(dk.ngayNhan, dk.ngayTra);
    if (dk.giaToiThieu !== undefined && dk.giaToiDa !== undefined && dk.giaToiThieu > dk.giaToiDa) {
      throw new LoiNghiepVu('Khoảng giá không hợp lệ: giá tối thiểu lớn hơn giá tối đa');
    }
    const soKhach = dk.soKhach && dk.soKhach > 0 ? Math.floor(dk.soKhach) : 1;
    const r = this.uow.doc();
    const phongs = coNgay ? await r.phong.timPhongTrong(dk.ngayNhan!, dk.ngayTra!, soKhach) : await r.phong.dsHoatDongKemHomestay();
    const loc = dk.diaDiem ? boDau(dk.diaDiem) : '';
    const ds = phongs.filter(p => p.phong.sucChua >= soKhach &&
      (!loc || [p.homestay.tinhThanh, p.homestay.diaChi, p.homestay.tenHomestay].some(t => boDau(t).includes(loc))));
    const bg = await r.bangGia.dsTheoNhieuPhong(ds.map(p => p.phong.maPhong));
    const ketQua: KetQuaPhong[] = [];
    for (const p of ds) {
      const b = bg.get(p.phong.maPhong) ?? [];
      if (!b.length) continue; // phòng chưa có giá thì chưa hiển thị cho khách
      const giaTu = Math.min(...b.map(x => x.giaTien));
      let tg: BangTinhGia | undefined;
      let giaDem = giaTu;
      if (coNgay) {
        tg = this.tinhGia.tinhTuBangGia(b, dk.ngayNhan!, dk.ngayTra!);
        giaDem = tg.tongTien / tg.soDem;
      }
      if (dk.giaToiThieu !== undefined && giaDem < dk.giaToiThieu) continue;
      if (dk.giaToiDa !== undefined && giaDem > dk.giaToiDa) continue;
      ketQua.push({ ...p, giaTu, tinhGia: tg });
    }
    ketQua.sort((a, b) => (a.tinhGia ? a.tinhGia.tongTien - b.tinhGia!.tongTien : a.giaTu - b.giaTu));
    return { ketQua, coNgay };
  }

  async dsTinhThanh(): Promise<string[]> { return this.uow.doc().homestay.dsTinhThanh(); }

  /** Chi tiết phòng: giá, chính sách hủy, các ngày đã kín trong 60 ngày tới (phục vụ UC DatPhong bước 2). */
  async chiTietPhong(maPhong: string) {
    const r = this.uow.doc();
    const phong = await r.phong.timTheoMa(maPhong);
    if (!phong) throw new KhongTimThay('Không tìm thấy phòng');
    const homestay = (await r.homestay.timTheoMa(phong.maHomestay))!;
    const bangGia = await r.bangGia.dsTheoPhong(maPhong);
    const chinhSach: ChinhSachHuy[] = await r.chinhSachHuy.dsTheoHomestay(phong.maHomestay);
    const tu = homNay(); const den = congNgay(tu, 60);
    const lich = await r.lichPhong.dsTheoKhoang(maPhong, tu, den);
    const ngayKin = lich.filter(l => l.trangThai !== TrangThaiLich.Trong).map(l => l.ngay);
    return { phong, homestay, bangGia, chinhSach, ngayKin };
  }

  /** Báo giá nhanh cho khoảng ngày (dùng cho form đặt phòng). */
  async baoGia(maPhong: string, nhan: string, tra: string): Promise<BangTinhGia & { tienCoc: number }> {
    kiemTraKhoangNgay(nhan, tra);
    if (!laNgayHopLe(nhan)) throw new LoiNghiepVu('Ngày không hợp lệ');
    const r = this.uow.doc();
    const phong = await r.phong.timTheoMa(maPhong);
    if (!phong) throw new KhongTimThay('Không tìm thấy phòng');
    const tg = await this.tinhGia.tinhTongTien(r, phong, nhan, tra);
    return { ...tg, tienCoc: Math.round(tg.tongTien * env.tyLeCoc) };
  }
}
