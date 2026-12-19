import { RepoCoSo } from './ctx.js';
import { DonDatPhong, GiaoDichThanhToan, LichSuTrangThai } from '../domain/don.js';
import { LoaiGiaoDich, PhuongThucThanhToan, TrangThaiDon, TrangThaiGiaoDich } from '../domain/enums.js';

export class DonDatPhongRepository extends RepoCoSo {
  map(r: any): DonDatPhong {
    return new DonDatPhong({
      maDon: r.maDon, maKhachHang: r.maKhachHang, maPhong: r.maPhong, ngayNhan: this.d.docNgay(r.ngayNhan), ngayTra: this.d.docNgay(r.ngayTra),
      soKhach: Number(r.soKhach), tongTien: Number(r.tongTien), tienCoc: Number(r.tienCoc), trangThai: r.trangThai as TrangThaiDon,
      lyDoHuy: r.lyDoHuy ?? null, ngayTao: this.d.docTs(r.ngayTao)
    });
  }
  private ghi(d: DonDatPhong) {
    return {
      maKhachHang: d.maKhachHang, maPhong: d.maPhong, ngayNhan: d.ngayNhan, ngayTra: d.ngayTra, soKhach: d.soKhach,
      tongTien: d.tongTien, tienCoc: d.tienCoc, trangThai: d.trangThai, lyDoHuy: d.lyDoHuy
    };
  }
  async timTheoMa(ma: string): Promise<DonDatPhong | null> {
    const r = await this.q('DONDATPHONG').where('maDon', ma).first();
    return r ? this.map(r) : null;
  }
  async timTheoMaVaKhoa(ma: string): Promise<DonDatPhong | null> {
    const r = await this.q('DONDATPHONG').where('maDon', ma).forUpdate().first();
    return r ? this.map(r) : null;
  }
  async them(d: DonDatPhong): Promise<void> {
    await this.q('DONDATPHONG').insert({ maDon: d.maDon, ...this.ghi(d), ngayTao: this.d.ghiTs(d.ngayTao) });
  }
  async capNhat(d: DonDatPhong): Promise<void> {
    await this.q('DONDATPHONG').where('maDon', d.maDon).update(this.ghi(d));
  }
  async dsTheoKhach(maKhach: string): Promise<DonDatPhong[]> {
    return (await this.q('DONDATPHONG').where('maKhachHang', maKhach).orderBy('ngayTao', 'desc')).map(r => this.map(r));
  }
  async dsTheoChu(maChu: string, trangThai?: TrangThaiDon): Promise<DonDatPhong[]> {
    const qb = this.q('DONDATPHONG as d').join('PHONG as p', 'p.maPhong', 'd.maPhong').join('HOMESTAY as h', 'h.maHomestay', 'p.maHomestay')
      .where('h.maChuHomestay', maChu).select('d.*');
    if (trangThai) qb.andWhere('d.trangThai', trangThai);
    return (await qb.orderBy('d.ngayTao', 'desc')).map(r => this.map(r));
  }
  /** Đơn đã có cọc trở lên, giao với khoảng [tu, den) - dùng cho báo cáo tỉ lệ lấp đầy (FR9). */
  async dsDaBanTrongKhoang(maPhongs: string[], tu: string, den: string): Promise<DonDatPhong[]> {
    if (!maPhongs.length) return [];
    const rows = await this.q('DONDATPHONG').whereIn('maPhong', maPhongs)
      .whereIn('trangThai', [TrangThaiDon.DaCoc, TrangThaiDon.DaNhanPhong, TrangThaiDon.HoanTat])
      .andWhere('ngayNhan', '<', den).andWhere('ngayTra', '>', tu);
    return rows.map(r => this.map(r));
  }
  /** Số lượt khách đã nhận phòng hoặc hoàn tất theo tỉnh/thành (xếp hạng điểm đến). */
  async demLuotKhachTheoTinh(): Promise<Map<string, number>> {
    const rows = await this.q('DONDATPHONG as d').join('PHONG as p', 'p.maPhong', 'd.maPhong').join('HOMESTAY as h', 'h.maHomestay', 'p.maHomestay')
      .whereIn('d.trangThai', ['DaNhanPhong', 'HoanTat']).groupBy('h.tinhThanh').select('h.tinhThanh as tinh').count({ n: 'd.maDon' });
    return new Map(rows.map((r: any) => [r.tinh as string, Number(r.n)]));
  }
  async demTheoPhong(maPhongs: string[], trangThais: string[]): Promise<number> {
    if (!maPhongs.length) return 0;
    const r = await this.q('DONDATPHONG').whereIn('maPhong', maPhongs).whereIn('trangThai', trangThais).count({ n: '*' }).first();
    return Number((r as any)?.n ?? 0);
  }
  async dsTatCa(): Promise<DonDatPhong[]> {
    return (await this.q('DONDATPHONG').orderBy('ngayTao', 'desc')).map(r => this.map(r));
  }
}

export class LichSuTrangThaiRepository extends RepoCoSo {
  private map(r: any): LichSuTrangThai {
    return new LichSuTrangThai({
      maLichSu: r.maLichSu, maDon: r.maDon, trangThaiCu: (r.trangThaiCu ?? null) as TrangThaiDon | null,
      trangThaiMoi: r.trangThaiMoi as TrangThaiDon, thoiDiem: this.d.docTs(r.thoiDiem), ghiChu: r.ghiChu ?? null
    });
  }
  async them(l: LichSuTrangThai): Promise<void> {
    await this.q('LICHSUTRANGTHAI').insert({
      maLichSu: l.maLichSu, maDon: l.maDon, trangThaiCu: l.trangThaiCu, trangThaiMoi: l.trangThaiMoi, thoiDiem: this.d.ghiTs(l.thoiDiem), ghiChu: l.ghiChu
    });
  }
  async dsTheoDon(maDon: string): Promise<LichSuTrangThai[]> {
    return (await this.q('LICHSUTRANGTHAI').where('maDon', maDon).orderBy('thoiDiem').orderBy('maLichSu')).map(r => this.map(r));
  }
}

export class GiaoDichThanhToanRepository extends RepoCoSo {
  private map(r: any): GiaoDichThanhToan {
    return new GiaoDichThanhToan({
      maGiaoDich: r.maGiaoDich, maDon: r.maDon, loaiGiaoDich: r.loaiGiaoDich as LoaiGiaoDich, soTien: Number(r.soTien),
      phuongThuc: r.phuongThuc as PhuongThucThanhToan, maThamChieu: r.maThamChieu ?? null, thoiDiem: this.d.docTs(r.thoiDiem),
      trangThai: r.trangThai as TrangThaiGiaoDich
    });
  }
  async them(g: GiaoDichThanhToan): Promise<void> {
    await this.q('GIAODICHTHANHTOAN').insert({
      maGiaoDich: g.maGiaoDich, maDon: g.maDon, loaiGiaoDich: g.loaiGiaoDich, soTien: g.soTien, phuongThuc: g.phuongThuc,
      maThamChieu: g.maThamChieu, thoiDiem: this.d.ghiTs(g.thoiDiem), trangThai: g.trangThai
    });
  }
  async capNhat(g: GiaoDichThanhToan): Promise<void> {
    await this.q('GIAODICHTHANHTOAN').where('maGiaoDich', g.maGiaoDich).update({ maThamChieu: g.maThamChieu, trangThai: g.trangThai });
  }
  async timTheoMa(ma: string): Promise<GiaoDichThanhToan | null> {
    const r = await this.q('GIAODICHTHANHTOAN').where('maGiaoDich', ma).first();
    return r ? this.map(r) : null;
  }
  async timTheoMaVaKhoa(ma: string): Promise<GiaoDichThanhToan | null> {
    const r = await this.q('GIAODICHTHANHTOAN').where('maGiaoDich', ma).forUpdate().first();
    return r ? this.map(r) : null;
  }
  async dsTheoDon(maDon: string): Promise<GiaoDichThanhToan[]> {
    return (await this.q('GIAODICHTHANHTOAN').where('maDon', maDon).orderBy('thoiDiem')).map(r => this.map(r));
  }
  /** Giao dịch thành công trong kỳ [tu, den) của các phòng thuộc danh sách (dùng cho báo cáo doanh thu). */
  async dsThanhCongTrongKy(maPhongs: string[], tu: Date, den: Date): Promise<(GiaoDichThanhToan & { maPhong: string })[]> {
    if (!maPhongs.length) return [];
    const rows = await this.q('GIAODICHTHANHTOAN as g').join('DONDATPHONG as d', 'd.maDon', 'g.maDon')
      .whereIn('d.maPhong', maPhongs).andWhere('g.trangThai', TrangThaiGiaoDich.ThanhCong)
      .andWhere('g.thoiDiem', '>=', this.d.ghiTs(tu)).andWhere('g.thoiDiem', '<', this.d.ghiTs(den))
      .select('g.*', 'd.maPhong as maPhong');
    return rows.map(r => Object.assign(this.map(r), { maPhong: r.maPhong as string }));
  }
}
