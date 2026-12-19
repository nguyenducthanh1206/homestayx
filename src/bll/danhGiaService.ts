import { UnitOfWork } from '../dal/repositories.js';
import { DanhGia, PhanHoiDanhGia } from '../domain/khac.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { TrangThaiDon, VaiTro } from '../domain/enums.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { ThongBaoService } from './thongBaoService.js';

/** UC DanhGiaHomestay (bổ sung sau báo cáo): khách đánh giá homestay sau khi đơn hoàn tất. */
export class DanhGiaService {
  constructor(private readonly uow: UnitOfWork, private readonly thongBao: ThongBaoService) {}

  async guiDanhGia(maKhach: string, maDon: string, diem: unknown, nhanXet?: string): Promise<DanhGia> {
    const d = Number(diem);
    if (!Number.isInteger(d) || d < 1 || d > 10) throw new LoiNghiepVu('Điểm đánh giá phải là số nguyên từ 1 đến 10');
    const nx = (nhanXet ?? '').trim();
    if (nx.length > 1000) throw new LoiNghiepVu('Nhận xét tối đa 1000 ký tự');
    return this.uow.chay(async r => {
      const don = await r.donDatPhong.timTheoMa(maDon);
      if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
      if (don.maKhachHang !== maKhach) throw new KhongDuQuyen('Bạn chỉ có thể đánh giá đơn của mình');
      if (don.trangThai !== TrangThaiDon.HoanTat) throw new LoiNghiepVu('Chỉ đánh giá được khi đơn đã hoàn tất');
      if (await r.danhGia.timTheoDon(maDon)) throw new LoiNghiepVu('Đơn này đã được đánh giá');
      const g = new DanhGia({ maDanhGia: await r.ma.tiepTheo('DG'), maDon, maKhachHang: maKhach, diem: d, nhanXet: nx || null, ngayTao: new Date() });
      await r.danhGia.them(g);
      const phong = (await r.phong.timTheoMa(don.maPhong))!;
      const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
      await this.thongBao.gui(r, hs.maChuHomestay, 'Có đánh giá mới', `Khách đánh giá ${d}/10 cho ${hs.tenHomestay} (đơn ${maDon}).`);
      return g;
    });
  }

  layTheoDon(maDon: string): Promise<DanhGia | null> { return this.uow.doc().danhGia.timTheoDon(maDon); }

  /** Phản hồi dưới đánh giá (như bình luận): mọi tài khoản đã đăng nhập đều gửi được. */
  async guiPhanHoi(nguoi: NguoiDungBatKy, maDanhGia: string, noiDung: unknown): Promise<PhanHoiDanhGia> {
    const nd = typeof noiDung === 'string' ? noiDung.trim() : '';
    if (!nd) throw new LoiNghiepVu('Nội dung phản hồi không được để trống');
    if (nd.length > 500) throw new LoiNghiepVu('Phản hồi tối đa 500 ký tự');
    return this.uow.chay(async r => {
      const dg = await r.danhGia.timTheoMa(maDanhGia);
      const hs = dg ? await r.danhGia.homestayCuaDanhGia(maDanhGia) : null;
      if (!dg || !hs || dg.daAn) throw new KhongTimThay('Không tìm thấy đánh giá');
      const p = new PhanHoiDanhGia({ maPhanHoi: await r.ma.tiepTheo('PHD'), maDanhGia, maNguoiDung: nguoi.maNguoiDung, noiDung: nd, ngayTao: new Date(), daAn: false });
      await r.phanHoi.them(p);
      const nhan = new Set([dg.maKhachHang, hs.maChu]); nhan.delete(nguoi.maNguoiDung);
      for (const ma of nhan) await this.thongBao.gui(r, ma, 'Có phản hồi mới', `${nguoi.hoTen} đã phản hồi một đánh giá của ${hs.tenHomestay}.`);
      return p;
    });
  }

  /** Quản trị viên ẩn/hiện đánh giá hoặc phản hồi vi phạm. */
  async kiemDuyet(admin: NguoiDungBatKy, loai: 'danh-gia' | 'phan-hoi', ma: string, an: boolean): Promise<void> {
    if (admin.vaiTro !== VaiTro.QuanTriVien) throw new KhongDuQuyen();
    await this.uow.chay(async r => {
      if (loai === 'danh-gia') {
        if (!(await r.danhGia.timTheoMa(ma))) throw new KhongTimThay('Không tìm thấy đánh giá');
        await r.danhGia.datAn(ma, an);
      } else {
        if (!(await r.phanHoi.timTheoMa(ma))) throw new KhongTimThay('Không tìm thấy phản hồi');
        await r.phanHoi.datAn(ma, an);
      }
    });
  }

  async dsKiemDuyet() {
    const r = this.uow.doc();
    const ds = await r.danhGia.dsGanDay(40, undefined, true);
    const ph = await r.phanHoi.dsTheoNhieuDanhGia(ds.map(x => x.danhGia.maDanhGia), true);
    return ds.map(x => ({ ...x, phanHoi: ph.get(x.danhGia.maDanhGia) ?? [] }));
  }
  /** Đánh giá gần đây của các homestay thuộc một chủ, kèm phản hồi (để chủ trả lời). */
  async dsCuaChu(maChu: string, gioiHan = 15) {
    const r = this.uow.doc();
    const ds = await r.danhGia.dsGanDay(gioiHan, maChu);
    const ph = await r.phanHoi.dsTheoNhieuDanhGia(ds.map(x => x.danhGia.maDanhGia));
    return ds.map(x => ({ ...x, phanHoi: ph.get(x.danhGia.maDanhGia) ?? [] }));
  }
}
