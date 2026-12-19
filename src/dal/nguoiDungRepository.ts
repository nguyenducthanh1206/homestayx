import { RepoCoSo } from './ctx.js';
import { ChuHomestay, KhachHang, NguoiDungBatKy, QuanTriVien } from '../domain/nguoiDung.js';
import { TrangThaiTaiKhoan, VaiTro } from '../domain/enums.js';

export class NguoiDungRepository extends RepoCoSo {
  private async gop(row: any): Promise<NguoiDungBatKy | null> {
    if (!row) return null;
    const co = {
      maNguoiDung: row.maNguoiDung as string, hoTen: row.hoTen as string, email: row.email as string,
      soDienThoai: row.soDienThoai as string, matKhauMaHoa: row.matKhauMaHoa as string,
      vaiTro: row.vaiTro as VaiTro, ngayTao: this.d.docTs(row.ngayTao), trangThaiTK: row.trangThaiTK as TrangThaiTaiKhoan
    };
    if (co.vaiTro === VaiTro.KhachHang) {
      const c = await this.q('KHACHHANG').where('maKhachHang', co.maNguoiDung).first();
      return new KhachHang({ ...co, cccdHoChieu: c?.cccdHoChieu ?? null, diaChiLienHe: c?.diaChiLienHe ?? null });
    }
    if (co.vaiTro === VaiTro.ChuHomestay) {
      const c = await this.q('CHUHOMESTAY').where('maChuHomestay', co.maNguoiDung).first();
      return new ChuHomestay({ ...co, soTaiKhoanNH: c?.soTaiKhoanNH ?? null, tenNganHang: c?.tenNganHang ?? null, moTaChuNha: c?.moTaChuNha ?? null });
    }
    const c = await this.q('QUANTRIVIEN').where('maQuanTriVien', co.maNguoiDung).first();
    return new QuanTriVien({ ...co, capDoQuyen: c?.capDoQuyen ?? 'HoTroVien', ghiChu: c?.ghiChu ?? null });
  }

  async timTheoMa(ma: string): Promise<NguoiDungBatKy | null> {
    return this.gop(await this.q('NGUOIDUNG').where('maNguoiDung', ma).first());
  }
  async timTheoEmail(email: string): Promise<NguoiDungBatKy | null> {
    return this.gop(await this.q('NGUOIDUNG').whereRaw('lower(email) = ?', [email.trim().toLowerCase()]).first());
  }
  async tonTaiEmail(email: string): Promise<boolean> {
    return !!(await this.q('NGUOIDUNG').whereRaw('lower(email) = ?', [email.trim().toLowerCase()]).first('maNguoiDung'));
  }
  async dsQuanTriVien(): Promise<QuanTriVien[]> {
    const rows = await this.q('NGUOIDUNG').where('vaiTro', VaiTro.QuanTriVien);
    const kq: QuanTriVien[] = [];
    for (const r of rows) kq.push((await this.gop(r)) as QuanTriVien);
    return kq;
  }

  private async themCoSo(n: NguoiDungBatKy): Promise<void> {
    await this.q('NGUOIDUNG').insert({
      maNguoiDung: n.maNguoiDung, hoTen: n.hoTen, email: n.email.trim().toLowerCase(), soDienThoai: n.soDienThoai,
      matKhauMaHoa: n.matKhauMaHoa, vaiTro: n.vaiTro, ngayTao: this.d.ghiTs(n.ngayTao), trangThaiTK: n.trangThaiTK
    });
  }
  async them(n: NguoiDungBatKy): Promise<void> {
    await this.themCoSo(n);
    if (n instanceof KhachHang) {
      await this.q('KHACHHANG').insert({ maKhachHang: n.maNguoiDung, cccdHoChieu: n.cccdHoChieu, diaChiLienHe: n.diaChiLienHe });
    } else if (n instanceof ChuHomestay) {
      await this.q('CHUHOMESTAY').insert({ maChuHomestay: n.maNguoiDung, soTaiKhoanNH: n.soTaiKhoanNH, tenNganHang: n.tenNganHang, moTaChuNha: n.moTaChuNha });
    } else {
      await this.q('QUANTRIVIEN').insert({ maQuanTriVien: n.maNguoiDung, capDoQuyen: n.capDoQuyen, ghiChu: n.ghiChu });
    }
  }
  async capNhatThongTin(n: NguoiDungBatKy): Promise<void> {
    await this.q('NGUOIDUNG').where('maNguoiDung', n.maNguoiDung).update({ hoTen: n.hoTen, soDienThoai: n.soDienThoai, matKhauMaHoa: n.matKhauMaHoa, trangThaiTK: n.trangThaiTK });
    if (n instanceof ChuHomestay) {
      await this.q('CHUHOMESTAY').where('maChuHomestay', n.maNguoiDung).update({ soTaiKhoanNH: n.soTaiKhoanNH, tenNganHang: n.tenNganHang, moTaChuNha: n.moTaChuNha });
    } else if (n instanceof KhachHang) {
      await this.q('KHACHHANG').where('maKhachHang', n.maNguoiDung).update({ cccdHoChieu: n.cccdHoChieu, diaChiLienHe: n.diaChiLienHe });
    }
  }

  /** Nâng tài khoản khách thành chủ homestay (khi đơn đối tác được duyệt). Hồ sơ khách và đơn cũ vẫn được giữ. */
  async nangLenChu(ma: string, soTaiKhoanNH: string, tenNganHang: string, moTa: string | null): Promise<void> {
    await this.q('NGUOIDUNG').where('maNguoiDung', ma).update({ vaiTro: VaiTro.ChuHomestay });
    await this.q('CHUHOMESTAY').insert({ maChuHomestay: ma, soTaiKhoanNH, tenNganHang, moTaChuNha: moTa });
  }
  async datTrangThaiTaiKhoan(ma: string, tt: TrangThaiTaiKhoan): Promise<void> {
    await this.q('NGUOIDUNG').where('maNguoiDung', ma).update({ trangThaiTK: tt });
  }
  async dsThongTinTheoVaiTro(vt: VaiTro): Promise<{ maNguoiDung: string; hoTen: string; email: string; soDienThoai: string; trangThaiTK: TrangThaiTaiKhoan; ngayTao: Date }[]> {
    return (await this.q('NGUOIDUNG').where('vaiTro', vt).orderBy('maNguoiDung')).map((r: any) => ({
      maNguoiDung: r.maNguoiDung, hoTen: r.hoTen, email: r.email, soDienThoai: r.soDienThoai, trangThaiTK: r.trangThaiTK as TrangThaiTaiKhoan, ngayTao: this.d.docTs(r.ngayTao)
    }));
  }
  async demTheoVaiTro(): Promise<Record<string, number>> {
    const rows = await this.q('NGUOIDUNG').groupBy('vaiTro').select('vaiTro').count({ n: '*' });
    return Object.fromEntries(rows.map((r: any) => [r.vaiTro, Number(r.n)]));
  }
}
