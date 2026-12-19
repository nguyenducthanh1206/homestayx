import { RepoCoSo } from './ctx.js';
import { BangGia, ChinhSachHuy, Homestay, LichPhong, Phong } from '../domain/homestay.js';
import { LoaiNgay, TrangThaiLich, TrangThaiPhong } from '../domain/enums.js';

export class HomestayRepository extends RepoCoSo {
  private map(r: any): Homestay {
    return new Homestay({
      maHomestay: r.maHomestay, maChuHomestay: r.maChuHomestay, tenHomestay: r.tenHomestay, diaChi: r.diaChi,
      tinhThanh: r.tinhThanh, moTa: r.moTa ?? null, gioNhanPhong: this.d.docGio(r.gioNhanPhong), gioTraPhong: this.d.docGio(r.gioTraPhong)
    });
  }
  async timTheoMa(ma: string): Promise<Homestay | null> {
    const r = await this.q('HOMESTAY').where('maHomestay', ma).first();
    return r ? this.map(r) : null;
  }
  async dsTheoChu(maChu: string): Promise<Homestay[]> {
    return (await this.q('HOMESTAY').where('maChuHomestay', maChu).orderBy('maHomestay')).map(r => this.map(r));
  }
  async dsTatCa(): Promise<Homestay[]> {
    return (await this.q('HOMESTAY').orderBy('maHomestay')).map(r => this.map(r));
  }
  async dsTinhThanh(): Promise<string[]> {
    return (await this.q('HOMESTAY').distinct('tinhThanh').orderBy('tinhThanh')).map(r => r.tinhThanh as string);
  }
  async them(h: Homestay): Promise<void> {
    await this.q('HOMESTAY').insert({
      maHomestay: h.maHomestay, maChuHomestay: h.maChuHomestay, tenHomestay: h.tenHomestay, diaChi: h.diaChi, tinhThanh: h.tinhThanh,
      moTa: h.moTa, gioNhanPhong: this.d.ghiGio(h.gioNhanPhong), gioTraPhong: this.d.ghiGio(h.gioTraPhong)
    });
  }
  async capNhat(h: Homestay): Promise<void> {
    await this.q('HOMESTAY').where('maHomestay', h.maHomestay).update({
      tenHomestay: h.tenHomestay, diaChi: h.diaChi, tinhThanh: h.tinhThanh, moTa: h.moTa,
      gioNhanPhong: this.d.ghiGio(h.gioNhanPhong), gioTraPhong: this.d.ghiGio(h.gioTraPhong)
    });
  }
}

export interface PhongKemHomestay { phong: Phong; homestay: Homestay }

export class PhongRepository extends RepoCoSo {
  map(r: any): Phong {
    let anh: string[] = [];
    try { anh = r.danhSachAnh ? JSON.parse(r.danhSachAnh) : []; } catch { anh = String(r.danhSachAnh).split(';').filter(Boolean); }
    return new Phong({
      maPhong: r.maPhong, maHomestay: r.maHomestay, tenPhong: r.tenPhong, loaiPhong: r.loaiPhong, sucChua: Number(r.sucChua),
      moTa: r.moTa ?? null, danhSachAnh: anh, trangThai: r.trangThai as TrangThaiPhong
    });
  }
  private ghi(p: Phong) {
    return { maHomestay: p.maHomestay, tenPhong: p.tenPhong, loaiPhong: p.loaiPhong, sucChua: p.sucChua, moTa: p.moTa, danhSachAnh: JSON.stringify(p.danhSachAnh), trangThai: p.trangThai };
  }
  async timTheoMa(ma: string): Promise<Phong | null> {
    const r = await this.q('PHONG').where('maPhong', ma).first();
    return r ? this.map(r) : null;
  }
  /** Khóa dòng phòng trong giao dịch: tuần tự hóa các thao tác đặt/đổi/khóa lịch của cùng một phòng (BR1). */
  async timTheoMaVaKhoa(ma: string): Promise<Phong | null> {
    const r = await this.q('PHONG').where('maPhong', ma).forUpdate().first();
    return r ? this.map(r) : null;
  }
  async dsTheoHomestay(maHomestay: string): Promise<Phong[]> {
    return (await this.q('PHONG').where('maHomestay', maHomestay).orderBy('maPhong')).map(r => this.map(r));
  }
  async dsTheoChu(maChu: string): Promise<PhongKemHomestay[]> {
    const rows = await this.q('PHONG as p').join('HOMESTAY as h', 'h.maHomestay', 'p.maHomestay').where('h.maChuHomestay', maChu)
      .select('p.*', 'h.tenHomestay as h_ten').orderBy('p.maPhong');
    const hs = new HomestayRepository(this.ctx);
    const cache = new Map<string, Homestay>();
    const kq: PhongKemHomestay[] = [];
    for (const r of rows) {
      if (!cache.has(r.maHomestay)) cache.set(r.maHomestay, (await hs.timTheoMa(r.maHomestay))!);
      kq.push({ phong: this.map(r), homestay: cache.get(r.maHomestay)! });
    }
    return kq;
  }
  /** Phòng đang hoạt động, đủ sức chứa và không có đêm nào bị giữ/đặt/khóa trong [nhan, tra) (FR1). */
  async timPhongTrong(nhan: string, tra: string, soKhach: number): Promise<PhongKemHomestay[]> {
    const rows = await this.q('PHONG as p').join('HOMESTAY as h', 'h.maHomestay', 'p.maHomestay')
      .where('p.trangThai', TrangThaiPhong.HoatDong).andWhere('p.sucChua', '>=', soKhach)
      .whereNotExists(function () {
        this.select(1).from('LICHPHONG as l').whereRaw('l.maPhong = p.maPhong').andWhere('l.ngay', '>=', nhan).andWhere('l.ngay', '<', tra)
          .andWhere('l.trangThai', '<>', TrangThaiLich.Trong);
      })
      .select('p.*', 'h.maChuHomestay as h_chu', 'h.tenHomestay as h_ten', 'h.diaChi as h_diaChi', 'h.tinhThanh as h_tinh', 'h.moTa as h_moTa',
        'h.gioNhanPhong as h_nhan', 'h.gioTraPhong as h_tra')
      .orderBy('p.maPhong');
    return rows.map(r => ({
      phong: this.map(r),
      homestay: new Homestay({
        maHomestay: r.maHomestay, maChuHomestay: r.h_chu, tenHomestay: r.h_ten, diaChi: r.h_diaChi, tinhThanh: r.h_tinh,
        moTa: r.h_moTa ?? null, gioNhanPhong: this.d.docGio(r.h_nhan), gioTraPhong: this.d.docGio(r.h_tra)
      })
    }));
  }
  async dsHoatDongKemHomestay(): Promise<PhongKemHomestay[]> {
    return this.timPhongTrong('9999-01-01', '9999-01-02', 1);
  }
  async them(p: Phong): Promise<void> { await this.q('PHONG').insert({ maPhong: p.maPhong, ...this.ghi(p) }); }
  async capNhat(p: Phong): Promise<void> { await this.q('PHONG').where('maPhong', p.maPhong).update(this.ghi(p)); }
  async dsRutGon(): Promise<{ maPhong: string; maHomestay: string; trangThai: string }[]> {
    return (await this.q('PHONG').select('maPhong', 'maHomestay', 'trangThai')) as any;
  }
  async demHoatDongTheoHomestay(maHomestays: string[]): Promise<Map<string, number>> {
    if (!maHomestays.length) return new Map();
    const rows = await this.q('PHONG').whereIn('maHomestay', maHomestays).andWhere('trangThai', TrangThaiPhong.HoatDong)
      .select('maHomestay').count({ n: '*' }).groupBy('maHomestay');
    return new Map(rows.map((r: any) => [r.maHomestay, Number(r.n)]));
  }
}

export class BangGiaRepository extends RepoCoSo {
  private map(r: any): BangGia {
    return new BangGia({
      maBangGia: r.maBangGia, maPhong: r.maPhong, loaiNgay: r.loaiNgay as LoaiNgay, giaTien: Number(r.giaTien),
      ngayApDungTu: r.ngayApDungTu ? this.d.docNgay(r.ngayApDungTu) : null, ngayApDungDen: r.ngayApDungDen ? this.d.docNgay(r.ngayApDungDen) : null
    });
  }
  async dsTheoPhong(maPhong: string): Promise<BangGia[]> {
    return (await this.q('BANGGIA').where('maPhong', maPhong).orderBy('maBangGia')).map(r => this.map(r));
  }
  async dsTheoNhieuPhong(maPhongs: string[]): Promise<Map<string, BangGia[]>> {
    const kq = new Map<string, BangGia[]>();
    for (let i = 0; i < maPhongs.length; i += 500) {
      const rows = await this.q('BANGGIA').whereIn('maPhong', maPhongs.slice(i, i + 500)).orderBy('maBangGia');
      for (const r of rows) {
        const b = this.map(r);
        if (!kq.has(b.maPhong)) kq.set(b.maPhong, []);
        kq.get(b.maPhong)!.push(b);
      }
    }
    return kq;
  }
  async them(b: BangGia): Promise<void> {
    await this.q('BANGGIA').insert({ maBangGia: b.maBangGia, maPhong: b.maPhong, loaiNgay: b.loaiNgay, giaTien: b.giaTien, ngayApDungTu: b.ngayApDungTu, ngayApDungDen: b.ngayApDungDen });
  }
  async xoaTheoPhong(maPhong: string): Promise<void> { await this.q('BANGGIA').where('maPhong', maPhong).delete(); }
}

export class LichPhongRepository extends RepoCoSo {
  private map(r: any): LichPhong {
    return new LichPhong({ maPhong: r.maPhong, ngay: this.d.docNgay(r.ngay), maDon: r.maDon ?? null, trangThai: r.trangThai as TrangThaiLich, ghiChu: r.ghiChu ?? null });
  }
  async dsTheoKhoang(maPhong: string, tu: string, den: string): Promise<LichPhong[]> {
    return (await this.q('LICHPHONG').where('maPhong', maPhong).andWhere('ngay', '>=', tu).andWhere('ngay', '<', den).orderBy('ngay')).map(r => this.map(r));
  }
  async dsTheoDon(maDon: string): Promise<LichPhong[]> {
    return (await this.q('LICHPHONG').where('maDon', maDon).orderBy('ngay')).map(r => this.map(r));
  }
  async luu(l: LichPhong): Promise<void> {
    const co = await this.q('LICHPHONG').where({ maPhong: l.maPhong, ngay: l.ngay }).first('maPhong');
    if (co) await this.q('LICHPHONG').where({ maPhong: l.maPhong, ngay: l.ngay }).update({ maDon: l.maDon, trangThai: l.trangThai, ghiChu: l.ghiChu });
    else await this.q('LICHPHONG').insert({ maPhong: l.maPhong, ngay: l.ngay, maDon: l.maDon, trangThai: l.trangThai, ghiChu: l.ghiChu });
  }
  async demKhoaThuCong(maPhongs: string[], tu: string, den: string): Promise<number> {
    if (!maPhongs.length) return 0;
    const r = await this.q('LICHPHONG').whereIn('maPhong', maPhongs).andWhere('ngay', '>=', tu).andWhere('ngay', '<', den)
      .andWhere('trangThai', TrangThaiLich.KhoaThuCong).count({ n: '*' }).first();
    return Number((r as any)?.n ?? 0);
  }
}

export class ChinhSachHuyRepository extends RepoCoSo {
  private map(r: any): ChinhSachHuy {
    return new ChinhSachHuy({
      maChinhSach: r.maChinhSach, maHomestay: r.maHomestay, soNgayToiThieu: Number(r.soNgayToiThieu),
      soNgayToiDa: r.soNgayToiDa === null || r.soNgayToiDa === undefined ? null : Number(r.soNgayToiDa),
      tyLeHoan: Number(r.tyLeHoan), moTa: r.moTa ?? null
    });
  }
  async dsTheoHomestay(maHomestay: string): Promise<ChinhSachHuy[]> {
    return (await this.q('CHINHSACHHUY').where('maHomestay', maHomestay).orderBy('soNgayToiThieu', 'desc')).map(r => this.map(r));
  }
  async them(c: ChinhSachHuy): Promise<void> {
    await this.q('CHINHSACHHUY').insert({ maChinhSach: c.maChinhSach, maHomestay: c.maHomestay, soNgayToiThieu: c.soNgayToiThieu, soNgayToiDa: c.soNgayToiDa, tyLeHoan: c.tyLeHoan, moTa: c.moTa });
  }
  async xoaTheoHomestay(maHomestay: string): Promise<void> { await this.q('CHINHSACHHUY').where('maHomestay', maHomestay).delete(); }
}
