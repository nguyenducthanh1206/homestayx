import { RepoCoSo } from './ctx.js';
import { CauHoi, HoiThoai, LoaiHoiThoai, PhanHoiPhieu, PhieuHoTro, TinNhan, TrangThaiPhieu, VaiTroGui } from '../domain/hoTro.js';

export class CauHoiRepository extends RepoCoSo {
  private map = (r: any) => new CauHoi({ maCauHoi: r.maCauHoi, chuDe: r.chuDe, cauHoi: r.cauHoi, traLoi: r.traLoi, tuKhoa: r.tuKhoa ?? null, thuTu: Number(r.thuTu) });
  async ds(): Promise<CauHoi[]> { return (await this.q('CAUHOI').orderBy('chuDe').orderBy('thuTu').orderBy('maCauHoi')).map(this.map); }
  async timTheoMa(ma: string): Promise<CauHoi | null> { const r = await this.q('CAUHOI').where('maCauHoi', ma).first(); return r ? this.map(r) : null; }
  async them(c: CauHoi): Promise<void> { await this.q('CAUHOI').insert({ ...c }); }
  async capNhat(c: CauHoi): Promise<void> { await this.q('CAUHOI').where('maCauHoi', c.maCauHoi).update({ chuDe: c.chuDe, cauHoi: c.cauHoi, traLoi: c.traLoi, tuKhoa: c.tuKhoa, thuTu: c.thuTu }); }
  async xoa(ma: string): Promise<void> { await this.q('CAUHOI').where('maCauHoi', ma).delete(); }
  async dem(): Promise<number> { return Number(((await this.q('CAUHOI').count({ n: '*' }).first()) as any)?.n ?? 0); }
}

export class PhieuHoTroRepository extends RepoCoSo {
  private map = (r: any) => new PhieuHoTro({ maPhieu: r.maPhieu, maNguoiGui: r.maNguoiGui, chuDe: r.chuDe, tieuDe: r.tieuDe, trangThai: r.trangThai as TrangThaiPhieu, ngayTao: this.d.docTs(r.ngayTao), ngayCapNhat: this.d.docTs(r.ngayCapNhat) });
  private mapPh = (r: any) => new PhanHoiPhieu({ maPhanHoi: r.maPhanHoi, maPhieu: r.maPhieu, maNguoiGui: r.maNguoiGui, noiDung: r.noiDung, ngayTao: this.d.docTs(r.ngayTao) });
  async them(p: PhieuHoTro): Promise<void> {
    await this.q('PHIEUHOTRO').insert({ maPhieu: p.maPhieu, maNguoiGui: p.maNguoiGui, chuDe: p.chuDe, tieuDe: p.tieuDe, trangThai: p.trangThai, ngayTao: this.d.ghiTs(p.ngayTao), ngayCapNhat: this.d.ghiTs(p.ngayCapNhat) });
  }
  async capNhatTrangThai(ma: string, tt: TrangThaiPhieu, luc: Date): Promise<void> {
    await this.q('PHIEUHOTRO').where('maPhieu', ma).update({ trangThai: tt, ngayCapNhat: this.d.ghiTs(luc) });
  }
  async timTheoMa(ma: string): Promise<PhieuHoTro | null> { const r = await this.q('PHIEUHOTRO').where('maPhieu', ma).first(); return r ? this.map(r) : null; }
  async dsTheoNguoi(ma: string): Promise<PhieuHoTro[]> { return (await this.q('PHIEUHOTRO').where('maNguoiGui', ma).orderBy('ngayCapNhat', 'desc').orderBy('maPhieu', 'desc')).map(this.map); }
  async dsQuanTri(tt?: TrangThaiPhieu): Promise<(PhieuHoTro & { tenNguoiGui: string; vaiTroNguoiGui: string })[]> {
    const q = this.q('PHIEUHOTRO as p').join('NGUOIDUNG as n', 'n.maNguoiDung', 'p.maNguoiGui').select('p.*', 'n.hoTen as tenNguoiGui', 'n.vaiTro as vaiTroNguoiGui');
    if (tt) q.where('p.trangThai', tt);
    return (await q.orderBy('p.ngayCapNhat', 'desc').orderBy('p.maPhieu', 'desc')).map((r: any) => Object.assign(this.map(r), { tenNguoiGui: r.tenNguoiGui as string, vaiTroNguoiGui: r.vaiTroNguoiGui as string }));
  }
  async demTheoTrangThai(tt: TrangThaiPhieu): Promise<number> { return Number(((await this.q('PHIEUHOTRO').where('trangThai', tt).count({ n: '*' }).first()) as any)?.n ?? 0); }
  async demDaTraLoiCuaNguoi(ma: string): Promise<number> { return Number(((await this.q('PHIEUHOTRO').where({ maNguoiGui: ma, trangThai: 'DaTraLoi' }).count({ n: '*' }).first()) as any)?.n ?? 0); }
  async themPhanHoi(p: PhanHoiPhieu): Promise<void> { await this.q('PHANHOIPHIEU').insert({ maPhanHoi: p.maPhanHoi, maPhieu: p.maPhieu, maNguoiGui: p.maNguoiGui, noiDung: p.noiDung, ngayTao: this.d.ghiTs(p.ngayTao) }); }
  async dsPhanHoi(maPhieu: string): Promise<(PhanHoiPhieu & { tenNguoiGui: string; vaiTroNguoiGui: string })[]> {
    const rows = await this.q('PHANHOIPHIEU as f').join('NGUOIDUNG as n', 'n.maNguoiDung', 'f.maNguoiGui').where('f.maPhieu', maPhieu).select('f.*', 'n.hoTen as tenNguoiGui', 'n.vaiTro as vaiTroNguoiGui').orderBy('f.ngayTao').orderBy('f.maPhanHoi');
    return rows.map((r: any) => Object.assign(this.mapPh(r), { tenNguoiGui: r.tenNguoiGui as string, vaiTroNguoiGui: r.vaiTroNguoiGui as string }));
  }
}

export class HoiThoaiRepository extends RepoCoSo {
  private map = (r: any) => new HoiThoai({
    maHoiThoai: r.maHoiThoai, loai: r.loai as LoaiHoiThoai, maNguoiMo: r.maNguoiMo, maDoiTac: r.maDoiTac ?? null, maHomestay: r.maHomestay ?? null,
    chuyenNhanVien: this.d.docBool(r.chuyenNhanVien), soLanKhongHieu: Number(r.soLanKhongHieu), ngayCapNhat: this.d.docTs(r.ngayCapNhat),
    nguoiMoDaDoc: this.d.docBool(r.nguoiMoDaDoc), doiTacDaDoc: this.d.docBool(r.doiTacDaDoc)
  });
  async them(h: HoiThoai): Promise<void> {
    await this.q('HOITHOAI').insert({ maHoiThoai: h.maHoiThoai, loai: h.loai, maNguoiMo: h.maNguoiMo, maDoiTac: h.maDoiTac, maHomestay: h.maHomestay, chuyenNhanVien: h.chuyenNhanVien,
      soLanKhongHieu: h.soLanKhongHieu, ngayCapNhat: this.d.ghiTs(h.ngayCapNhat), nguoiMoDaDoc: h.nguoiMoDaDoc, doiTacDaDoc: h.doiTacDaDoc });
  }
  async luu(h: HoiThoai): Promise<void> {
    await this.q('HOITHOAI').where('maHoiThoai', h.maHoiThoai).update({ chuyenNhanVien: h.chuyenNhanVien, soLanKhongHieu: h.soLanKhongHieu, ngayCapNhat: this.d.ghiTs(h.ngayCapNhat), nguoiMoDaDoc: h.nguoiMoDaDoc, doiTacDaDoc: h.doiTacDaDoc, maHomestay: h.maHomestay });
  }
  async timTheoMa(ma: string): Promise<HoiThoai | null> { const r = await this.q('HOITHOAI').where('maHoiThoai', ma).first(); return r ? this.map(r) : null; }
  async timHoTroCuaNguoi(ma: string): Promise<HoiThoai | null> { const r = await this.q('HOITHOAI').where({ loai: 'HoTro', maNguoiMo: ma }).first(); return r ? this.map(r) : null; }
  async timVoiChu(maKhach: string, maChu: string): Promise<HoiThoai | null> { const r = await this.q('HOITHOAI').where({ loai: 'ChuHomestay', maNguoiMo: maKhach, maDoiTac: maChu }).first(); return r ? this.map(r) : null; }
  /** Mọi cuộc trò chuyện mà người dùng là một bên (khách/chủ). */
  async dsCuaNguoi(ma: string, loai?: LoaiHoiThoai): Promise<HoiThoai[]> {
    const qb = this.q('HOITHOAI').where(b => b.where('maNguoiMo', ma).orWhere('maDoiTac', ma));
    if (loai) qb.andWhere('loai', loai);
    const rows = await qb.orderBy('ngayCapNhat', 'desc').orderBy('maHoiThoai', 'desc');
    return rows.map(this.map);
  }
  /** Hộp thư của quản trị: trò chuyện hỗ trợ đã chuyển cho nhân viên. */
  async dsChoNhanVien(): Promise<HoiThoai[]> {
    return (await this.q('HOITHOAI').where({ loai: 'HoTro', chuyenNhanVien: true }).orderBy('ngayCapNhat', 'desc').orderBy('maHoiThoai', 'desc')).map(this.map);
  }
  async demNhanVienChuaDoc(): Promise<number> { return Number(((await this.q('HOITHOAI').where({ loai: 'HoTro', chuyenNhanVien: true, doiTacDaDoc: false }).count({ n: '*' }).first()) as any)?.n ?? 0); }
  async demNguoiMoChuaDoc(ma: string, loai: LoaiHoiThoai): Promise<number> { return Number(((await this.q('HOITHOAI').where({ maNguoiMo: ma, loai, nguoiMoDaDoc: false }).count({ n: '*' }).first()) as any)?.n ?? 0); }
  async demDoiTacChuaDoc(ma: string): Promise<number> { return Number(((await this.q('HOITHOAI').where({ loai: 'ChuHomestay', maDoiTac: ma, doiTacDaDoc: false }).count({ n: '*' }).first()) as any)?.n ?? 0); }

  async themTin(t: TinNhan): Promise<void> {
    await this.q('TINNHAN').insert({ maTinNhan: t.maTinNhan, maHoiThoai: t.maHoiThoai, vaiTroGui: t.vaiTroGui, maNguoiGui: t.maNguoiGui, noiDung: t.noiDung, ngayTao: this.d.ghiTs(t.ngayTao) });
  }
  private mapTin = (r: any) => new TinNhan({ maTinNhan: r.maTinNhan, maHoiThoai: r.maHoiThoai, vaiTroGui: r.vaiTroGui as VaiTroGui, maNguoiGui: r.maNguoiGui ?? null, noiDung: r.noiDung, ngayTao: this.d.docTs(r.ngayTao) });
  async dsTin(ma: string, gioiHan = 200): Promise<TinNhan[]> {
    const rows = await this.q('TINNHAN').where('maHoiThoai', ma).orderBy('ngayTao', 'desc').orderBy('maTinNhan', 'desc').limit(gioiHan);
    return rows.reverse().map(this.mapTin);
  }
  async tinCuoi(ma: string): Promise<TinNhan | null> {
    const r = await this.q('TINNHAN').where('maHoiThoai', ma).orderBy('ngayTao', 'desc').orderBy('maTinNhan', 'desc').first();
    return r ? this.mapTin(r) : null;
  }
}
