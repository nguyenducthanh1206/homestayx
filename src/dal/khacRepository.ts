import { RepoCoSo } from './ctx.js';
import { DanhGia, DiemDen, DonDoiTac, PhanHoiDanhGia, ThongBao } from '../domain/khac.js';
import { TrangThaiDonDoiTac } from '../domain/enums.js';

export class ThongBaoRepository extends RepoCoSo {
  private map(r: any): ThongBao {
    return new ThongBao({ maThongBao: r.maThongBao, maNguoiDung: r.maNguoiDung, tieuDe: r.tieuDe, noiDung: r.noiDung, thoiDiem: this.d.docTs(r.thoiDiem), daXem: this.d.docBool(r.daXem) });
  }
  async them(t: ThongBao): Promise<void> {
    await this.q('THONGBAO').insert({ maThongBao: t.maThongBao, maNguoiDung: t.maNguoiDung, tieuDe: t.tieuDe, noiDung: t.noiDung, thoiDiem: this.d.ghiTs(t.thoiDiem), daXem: t.daXem });
  }
  async dsTheoNguoi(ma: string, gioiHan = 50): Promise<ThongBao[]> {
    return (await this.q('THONGBAO').where('maNguoiDung', ma).orderBy('thoiDiem', 'desc').orderBy('maThongBao', 'desc').limit(gioiHan)).map(r => this.map(r));
  }
  async demChuaXem(ma: string): Promise<number> {
    const r = await this.q('THONGBAO').where({ maNguoiDung: ma, daXem: false }).count({ n: '*' }).first();
    return Number((r as any)?.n ?? 0);
  }
  async danhDauDaXem(maTB: string, maND: string): Promise<void> {
    await this.q('THONGBAO').where({ maThongBao: maTB, maNguoiDung: maND }).update({ daXem: true });
  }
  async danhDauTatCaDaXem(maND: string): Promise<void> {
    await this.q('THONGBAO').where({ maNguoiDung: maND, daXem: false }).update({ daXem: true });
  }
}

export class DonDoiTacRepository extends RepoCoSo {
  private map(r: any): DonDoiTac {
    return new DonDoiTac({
      maDon: r.maDon, maNguoiGui: r.maNguoiGui, tenKinhDoanh: r.tenKinhDoanh, soDienThoaiLienHe: r.soDienThoaiLienHe, diaChiKinhDoanh: r.diaChiKinhDoanh,
      gioiThieu: r.gioiThieu ?? null, soTaiKhoanNH: r.soTaiKhoanNH, tenNganHang: r.tenNganHang, trangThai: r.trangThai as TrangThaiDonDoiTac,
      lyDoTuChoi: r.lyDoTuChoi ?? null, maQuanTriVien: r.maQuanTriVien ?? null, ngayGui: this.d.docTs(r.ngayGui), ngayXuLy: r.ngayXuLy ? this.d.docTs(r.ngayXuLy) : null
    });
  }
  async them(k: DonDoiTac): Promise<void> {
    await this.q('DONDOITAC').insert({
      maDon: k.maDon, maNguoiGui: k.maNguoiGui, tenKinhDoanh: k.tenKinhDoanh, soDienThoaiLienHe: k.soDienThoaiLienHe, diaChiKinhDoanh: k.diaChiKinhDoanh,
      gioiThieu: k.gioiThieu, soTaiKhoanNH: k.soTaiKhoanNH, tenNganHang: k.tenNganHang, trangThai: k.trangThai, lyDoTuChoi: k.lyDoTuChoi,
      maQuanTriVien: k.maQuanTriVien, ngayGui: this.d.ghiTs(k.ngayGui), ngayXuLy: k.ngayXuLy ? this.d.ghiTs(k.ngayXuLy) : null
    });
  }
  async capNhat(k: DonDoiTac): Promise<void> {
    await this.q('DONDOITAC').where('maDon', k.maDon).update({
      trangThai: k.trangThai, lyDoTuChoi: k.lyDoTuChoi, maQuanTriVien: k.maQuanTriVien, ngayXuLy: k.ngayXuLy ? this.d.ghiTs(k.ngayXuLy) : null
    });
  }
  async timTheoMa(ma: string): Promise<DonDoiTac | null> {
    const r = await this.q('DONDOITAC').where('maDon', ma).first();
    return r ? this.map(r) : null;
  }
  async dsTheoNguoiGui(ma: string): Promise<DonDoiTac[]> {
    return (await this.q('DONDOITAC').where('maNguoiGui', ma).orderBy('ngayGui', 'desc')).map(r => this.map(r));
  }
  async dsTheoTrangThai(tt?: TrangThaiDonDoiTac): Promise<(DonDoiTac & { tenNguoiGui: string; emailNguoiGui: string })[]> {
    const q = this.q('DONDOITAC as k').join('NGUOIDUNG as n', 'n.maNguoiDung', 'k.maNguoiGui').select('k.*', 'n.hoTen as tenNguoiGui', 'n.email as emailNguoiGui');
    if (tt) q.where('k.trangThai', tt);
    const rows = await q.orderBy('k.ngayGui', 'desc');
    return rows.map((r: any) => Object.assign(this.map(r), { tenNguoiGui: r.tenNguoiGui as string, emailNguoiGui: r.emailNguoiGui as string }));
  }
  async demChoDuyet(): Promise<number> {
    const r = await this.q('DONDOITAC').where('trangThai', TrangThaiDonDoiTac.ChoDuyet).count({ n: '*' }).first();
    return Number((r as any)?.n ?? 0);
  }
}

export interface ThongKeDanhGia { maHomestay: string; soDanhGia: number; diemTb: number }
export interface DanhGiaHienThi { danhGia: DanhGia; tenKhach: string; tenPhong: string; phanHoi: PhanHoiHienThi[] }

export class DanhGiaRepository extends RepoCoSo {
  private map(r: any): DanhGia {
    return new DanhGia({ maDanhGia: r.maDanhGia, maDon: r.maDon, maKhachHang: r.maKhachHang, diem: Number(r.diem), nhanXet: r.nhanXet ?? null, ngayTao: this.d.docTs(r.ngayTao), daAn: this.d.docBool(r.daAn) });
  }
  async them(g: DanhGia): Promise<void> {
    await this.q('DANHGIA').insert({ maDanhGia: g.maDanhGia, maDon: g.maDon, maKhachHang: g.maKhachHang, diem: g.diem, nhanXet: g.nhanXet, ngayTao: this.d.ghiTs(g.ngayTao), daAn: !!g.daAn });
  }
  async timTheoDon(maDon: string): Promise<DanhGia | null> {
    const r = await this.q('DANHGIA').where('maDon', maDon).first();
    return r ? this.map(r) : null;
  }
  async timTheoMa(ma: string): Promise<DanhGia | null> {
    const r = await this.q('DANHGIA').where('maDanhGia', ma).first();
    return r ? this.map(r) : null;
  }
  async datAn(ma: string, an: boolean): Promise<void> { await this.q('DANHGIA').where('maDanhGia', ma).update({ daAn: an }); }
  /** Mã homestay và chủ homestay mà một đánh giá thuộc về. */
  async homestayCuaDanhGia(ma: string): Promise<{ maHomestay: string; maChu: string; tenHomestay: string } | null> {
    const r = await this.q('DANHGIA as g').join('DONDATPHONG as d', 'd.maDon', 'g.maDon').join('PHONG as p', 'p.maPhong', 'd.maPhong')
      .join('HOMESTAY as h', 'h.maHomestay', 'p.maHomestay').where('g.maDanhGia', ma)
      .select('h.maHomestay as maHomestay', 'h.maChuHomestay as maChu', 'h.tenHomestay as tenHomestay').first();
    return r ? { maHomestay: r.maHomestay, maChu: r.maChu, tenHomestay: r.tenHomestay } : null;
  }
  /** Số đánh giá và điểm trung bình theo homestay (qua đơn -> phòng); không tính đánh giá bị ẩn. */
  async thongKeTheoHomestay(): Promise<Map<string, ThongKeDanhGia>> {
    const rows = await this.q('DANHGIA as g').join('DONDATPHONG as d', 'd.maDon', 'g.maDon').join('PHONG as p', 'p.maPhong', 'd.maPhong')
      .where('g.daAn', false).groupBy('p.maHomestay').select('p.maHomestay as maHomestay').count({ so: 'g.maDanhGia' }).avg({ tb: 'g.diem' });
    return new Map(rows.map((r: any) => [r.maHomestay, { maHomestay: r.maHomestay, soDanhGia: Number(r.so), diemTb: Math.round(Number(r.tb) * 10) / 10 }]));
  }
  async dsTheoHomestay(maHomestay: string, gioiHan = 10, boQua = 0): Promise<DanhGiaHienThi[]> {
    const rows = await this.q('DANHGIA as g').join('DONDATPHONG as d', 'd.maDon', 'g.maDon').join('PHONG as p', 'p.maPhong', 'd.maPhong')
      .join('NGUOIDUNG as n', 'n.maNguoiDung', 'g.maKhachHang').where('p.maHomestay', maHomestay).andWhere('g.daAn', false)
      .orderBy('g.ngayTao', 'desc').orderBy('g.maDanhGia', 'desc').limit(gioiHan).offset(boQua)
      .select('g.*', 'n.hoTen as tenKhach', 'p.tenPhong as tenPhong');
    return rows.map((r: any) => ({ danhGia: this.map(r), tenKhach: r.tenKhach, tenPhong: r.tenPhong, phanHoi: [] }));
  }
  async demTheoHomestay(maHomestay: string): Promise<number> {
    const r = await this.q('DANHGIA as g').join('DONDATPHONG as d', 'd.maDon', 'g.maDon').join('PHONG as p', 'p.maPhong', 'd.maPhong')
      .where('p.maHomestay', maHomestay).andWhere('g.daAn', false).count({ n: 'g.maDanhGia' }).first();
    return Number((r as any)?.n ?? 0);
  }
  /** Đánh giá mới nhất trên toàn hệ thống hoặc của các homestay thuộc một chủ (kể cả bị ẩn khi dành cho quản trị). */
  async dsGanDay(gioiHan: number, maChu?: string, keCaDaAn = false): Promise<(DanhGiaHienThi & { tenHomestay: string; maHomestay: string })[]> {
    const q = this.q('DANHGIA as g').join('DONDATPHONG as d', 'd.maDon', 'g.maDon').join('PHONG as p', 'p.maPhong', 'd.maPhong')
      .join('HOMESTAY as h', 'h.maHomestay', 'p.maHomestay').join('NGUOIDUNG as n', 'n.maNguoiDung', 'g.maKhachHang')
      .select('g.*', 'n.hoTen as tenKhach', 'p.tenPhong as tenPhong', 'h.tenHomestay as tenHomestay', 'h.maHomestay as maHomestay');
    if (maChu) q.where('h.maChuHomestay', maChu);
    if (!keCaDaAn) q.andWhere('g.daAn', false);
    const rows = await q.orderBy('g.ngayTao', 'desc').orderBy('g.maDanhGia', 'desc').limit(gioiHan);
    return rows.map((r: any) => ({ danhGia: this.map(r), tenKhach: r.tenKhach, tenPhong: r.tenPhong, tenHomestay: r.tenHomestay, maHomestay: r.maHomestay, phanHoi: [] }));
  }
}

export interface PhanHoiHienThi { phanHoi: PhanHoiDanhGia; tenNguoi: string; vaiTro: string }
export class PhanHoiDanhGiaRepository extends RepoCoSo {
  private map(r: any): PhanHoiDanhGia {
    return new PhanHoiDanhGia({ maPhanHoi: r.maPhanHoi, maDanhGia: r.maDanhGia, maNguoiDung: r.maNguoiDung, noiDung: r.noiDung, ngayTao: this.d.docTs(r.ngayTao), daAn: this.d.docBool(r.daAn) });
  }
  async them(p: PhanHoiDanhGia): Promise<void> {
    await this.q('PHANHOIDANHGIA').insert({ maPhanHoi: p.maPhanHoi, maDanhGia: p.maDanhGia, maNguoiDung: p.maNguoiDung, noiDung: p.noiDung, ngayTao: this.d.ghiTs(p.ngayTao), daAn: p.daAn });
  }
  async timTheoMa(ma: string): Promise<PhanHoiDanhGia | null> {
    const r = await this.q('PHANHOIDANHGIA').where('maPhanHoi', ma).first();
    return r ? this.map(r) : null;
  }
  async datAn(ma: string, an: boolean): Promise<void> { await this.q('PHANHOIDANHGIA').where('maPhanHoi', ma).update({ daAn: an }); }
  /** Phản hồi (chưa bị ẩn) của nhiều đánh giá, cũ trước mới sau như bình luận. */
  async dsTheoNhieuDanhGia(ma: string[], keCaDaAn = false): Promise<Map<string, PhanHoiHienThi[]>> {
    const kq = new Map<string, PhanHoiHienThi[]>();
    if (!ma.length) return kq;
    const q = this.q('PHANHOIDANHGIA as p').join('NGUOIDUNG as n', 'n.maNguoiDung', 'p.maNguoiDung').whereIn('p.maDanhGia', ma)
      .select('p.*', 'n.hoTen as tenNguoi', 'n.vaiTro as vaiTro');
    if (!keCaDaAn) q.andWhere('p.daAn', false);
    for (const r of await q.orderBy('p.ngayTao').orderBy('p.maPhanHoi')) {
      const l = kq.get(r.maDanhGia) ?? []; l.push({ phanHoi: this.map(r), tenNguoi: r.tenNguoi, vaiTro: r.vaiTro }); kq.set(r.maDanhGia, l);
    }
    return kq;
  }
  async dsGanDay(gioiHan: number): Promise<(PhanHoiHienThi & { maDanhGia: string })[]> {
    const rows = await this.q('PHANHOIDANHGIA as p').join('NGUOIDUNG as n', 'n.maNguoiDung', 'p.maNguoiDung')
      .select('p.*', 'n.hoTen as tenNguoi', 'n.vaiTro as vaiTro').orderBy('p.ngayTao', 'desc').limit(gioiHan);
    return rows.map((r: any) => ({ phanHoi: this.map(r), tenNguoi: r.tenNguoi, vaiTro: r.vaiTro, maDanhGia: r.maDanhGia }));
  }
}

export class DiemDenRepository extends RepoCoSo {
  private map(r: any): DiemDen { return new DiemDen({ maDiemDen: r.maDiemDen, tenDiemDen: r.tenDiemDen, anhDaiDien: r.anhDaiDien ?? null, ngayTao: this.d.docTs(r.ngayTao) }); }
  async ds(): Promise<DiemDen[]> { return (await this.q('DIEMDEN').orderBy('tenDiemDen')).map(r => this.map(r)); }
  async timTheoMa(ma: string): Promise<DiemDen | null> { const r = await this.q('DIEMDEN').where('maDiemDen', ma).first(); return r ? this.map(r) : null; }
  async timTheoTen(ten: string): Promise<DiemDen | null> { const r = await this.q('DIEMDEN').where('tenDiemDen', ten).first(); return r ? this.map(r) : null; }
  async them(d: DiemDen): Promise<void> {
    await this.q('DIEMDEN').insert({ maDiemDen: d.maDiemDen, tenDiemDen: d.tenDiemDen, anhDaiDien: d.anhDaiDien, ngayTao: this.d.ghiTs(d.ngayTao) });
  }
  async datAnh(ma: string, anh: string | null): Promise<void> { await this.q('DIEMDEN').where('maDiemDen', ma).update({ anhDaiDien: anh }); }
  async xoa(ma: string): Promise<void> { await this.q('DIEMDEN').where('maDiemDen', ma).delete(); }
}

/** Cấu hình hiển thị dạng khóa - giá trị (ví dụ ảnh nền trang bìa). */
export class CauHinhRepository extends RepoCoSo {
  async lay(khoa: string): Promise<string | null> { const r = await this.q('CAUHINH').where('khoa', khoa).first(); return r ? (r.giaTri as string) : null; }
  async dat(khoa: string, giaTri: string | null): Promise<void> {
    await this.q('CAUHINH').where('khoa', khoa).delete();
    if (giaTri !== null) await this.q('CAUHINH').insert({ khoa, giaTri });
  }
}
