import { Repositories, UnitOfWork } from '../dal/repositories.js';
import { CongThanhToan } from '../gateway/congThanhToan.js';
import { GiaoDichThanhToan } from '../domain/don.js';
import { LoaiGiaoDich, PhuongThucThanhToan, TrangThaiDon, TrangThaiGiaoDich } from '../domain/enums.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { dinhDangTien } from '../util/ngay.js';
import { chuoiBatBuoc } from './kiemTra.js';
import { LichPhongService } from './lichPhongService.js';
import { ThongBaoService } from './thongBaoService.js';
import { VongDoiDonService } from './vongDoiDonService.js';

export interface KetQuaKhoiTao { giaoDich: GiaoDichThanhToan; urlThanhToan: string | null }
export interface KetQuaXuLyCong { ketQua: 'ThanhCong' | 'ThatBai' | 'SaiChuKy' | 'KhongTimThay' | 'SaiSoTien'; maDon: string | null }

/** UC ThanhToanDatCoc (FR4, BR2, R4, NFR2, RBTV09). */
export class ThanhToanDatCocService {
  constructor(
    private readonly uow: UnitOfWork, private readonly cong: CongThanhToan, private readonly vongDoi: VongDoiDonService,
    private readonly lich: LichPhongService, private readonly thongBao: ThongBaoService
  ) {}

  get congThanhToan(): CongThanhToan { return this.cong; }

  async khoiTao(maKhachHang: string, maDon: string, phuongThuc: string, maThamChieuCK: string | undefined, ipKhach: string): Promise<KetQuaKhoiTao> {
    if (phuongThuc !== PhuongThucThanhToan.CongThanhToan && phuongThuc !== PhuongThucThanhToan.ChuyenKhoan) {
      throw new LoiNghiepVu('Phương thức thanh toán không hợp lệ');
    }
    return this.uow.chay(async r => {
      const don = await r.donDatPhong.timTheoMaVaKhoa(maDon);
      if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
      if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
      if (don.trangThai !== TrangThaiDon.DaXacNhan) {
        throw new LoiNghiepVu('Chỉ đặt cọc được khi đơn đã được chủ homestay xác nhận và chưa thanh toán (BR2)', 'DON_KHONG_DAT_COC');
      }
      const gds = await r.giaoDich.dsTheoDon(don.maDon);
      const dangCho = gds.filter(g => g.loaiGiaoDich === LoaiGiaoDich.DatCoc && g.trangThai === TrangThaiGiaoDich.ChoXuLy);
      if (dangCho.some(g => g.phuongThuc === PhuongThucThanhToan.ChuyenKhoan)) {
        throw new LoiNghiepVu('Đơn đang chờ chủ homestay đối chiếu khoản chuyển khoản trước đó', 'CHO_DOI_SOAT');
      }
      for (const g of dangCho) { g.ghiNhanThatBai(); await r.giaoDich.capNhat(g); } // bỏ các lần thanh toán cổng chưa hoàn tất
      const maThamChieu = phuongThuc === PhuongThucThanhToan.ChuyenKhoan ? chuoiBatBuoc(maThamChieuCK, 'Mã giao dịch/nội dung chuyển khoản', 100) : null;
      const gd = new GiaoDichThanhToan({
        maGiaoDich: await r.ma.tiepTheo('GD'), maDon: don.maDon, loaiGiaoDich: LoaiGiaoDich.DatCoc, soTien: don.tienCoc,
        phuongThuc: phuongThuc as PhuongThucThanhToan, maThamChieu, thoiDiem: new Date(), trangThai: TrangThaiGiaoDich.ChoXuLy
      });
      await r.giaoDich.them(gd);
      if (phuongThuc === PhuongThucThanhToan.ChuyenKhoan) {
        const phong = (await r.phong.timTheoMa(don.maPhong))!;
        const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
        await this.thongBao.gui(r, hs.maChuHomestay, 'Khách báo đã chuyển khoản',
          `Đơn ${don.maDon}: khách báo đã chuyển khoản ${dinhDangTien(don.tienCoc)} (mã tham chiếu ${maThamChieu}). Vui lòng đối chiếu sao kê và xác nhận.`);
        return { giaoDich: gd, urlThanhToan: null };
      }
      const url = this.cong.taoUrlThanhToan({ maGiaoDich: gd.maGiaoDich, soTien: gd.soTien, thongTin: `Thanh toan coc don ${don.maDon}`, ipKhach });
      return { giaoDich: gd, urlThanhToan: url };
    });
  }

  /** Nhận kết quả từ cổng (trình duyệt trả về hoặc IPN). Xử lý lặp lại an toàn (idempotent). */
  async ghiNhanKetQuaCong(query: Record<string, string>): Promise<KetQuaXuLyCong> {
    const kq = this.cong.xacThucKetQua(query);
    if (!kq.chuKyHopLe) return { ketQua: 'SaiChuKy', maDon: null };
    return this.uow.chay(async r => {
      const gd = await r.giaoDich.timTheoMaVaKhoa(kq.maGiaoDich);
      if (!gd || gd.phuongThuc !== PhuongThucThanhToan.CongThanhToan) return { ketQua: 'KhongTimThay', maDon: null };
      if (Math.round(gd.soTien) !== Math.round(kq.soTien)) return { ketQua: 'SaiSoTien', maDon: gd.maDon };
      if (gd.trangThai !== TrangThaiGiaoDich.ChoXuLy) {
        return { ketQua: gd.trangThai === TrangThaiGiaoDich.ThanhCong ? 'ThanhCong' : 'ThatBai', maDon: gd.maDon };
      }
      if (!kq.thanhCong) {
        gd.ghiNhanThatBai();
        await r.giaoDich.capNhat(gd);
        return { ketQua: 'ThatBai', maDon: gd.maDon };
      }
      await this.xacNhanThanhCong(r, gd, kq.maThamChieu);
      return { ketQua: 'ThanhCong', maDon: gd.maDon };
    });
  }

  /**
   * Ghi nhận giao dịch đặt cọc thành công -> đơn chuyển 'Đã cọc' và lịch 'Đã đặt' (RBTV09).
   * Dùng chung cho thanh toán qua cổng và chuyển khoản do chủ xác nhận.
   */
  async xacNhanThanhCong(r: Repositories, gd: GiaoDichThanhToan, maThamChieu: string | null): Promise<void> {
    const don = await r.donDatPhong.timTheoMaVaKhoa(gd.maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    gd.xacNhanThanhCong(maThamChieu);
    await r.giaoDich.capNhat(gd);
    if (don.trangThai === TrangThaiDon.DaXacNhan) {
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.DaCoc, `Đặt cọc ${dinhDangTien(gd.soTien)} thành công (${gd.phuongThuc})`);
      await this.lich.chuyenDaDat(r, don.maDon);
      const phong = (await r.phong.timTheoMa(don.maPhong))!;
      const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
      await this.thongBao.gui(r, don.maKhachHang, 'Đặt cọc thành công', `Đơn ${don.maDon} đã được đặt cọc ${dinhDangTien(gd.soTien)}. Đơn chính thức có hiệu lực.`);
      await this.thongBao.gui(r, hs.maChuHomestay, 'Đơn đã được đặt cọc', `Đơn ${don.maDon} đã nhận cọc ${dinhDangTien(gd.soTien)}.`);
    } else {
      // Đơn không còn ở trạng thái chờ cọc (đã bị hủy trong lúc thanh toán): hoàn lại toàn bộ.
      await r.giaoDich.them(new GiaoDichThanhToan({
        maGiaoDich: await r.ma.tiepTheo('GD'), maDon: don.maDon, loaiGiaoDich: LoaiGiaoDich.HoanTien, soTien: gd.soTien,
        phuongThuc: gd.phuongThuc, maThamChieu: `HOAN-${gd.maGiaoDich}`, thoiDiem: new Date(), trangThai: TrangThaiGiaoDich.ThanhCong
      }));
      await this.thongBao.gui(r, don.maKhachHang, 'Hoàn tiền thanh toán muộn', `Đơn ${don.maDon} không còn chờ cọc nên khoản ${dinhDangTien(gd.soTien)} được ghi nhận hoàn lại.`);
    }
  }

  async danhSachGiaoDich(maKhachHang: string, maDon: string): Promise<GiaoDichThanhToan[]> {
    const r = this.uow.doc();
    const don = await r.donDatPhong.timTheoMa(maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
    return r.giaoDich.dsTheoDon(maDon);
  }
  async layGiaoDichChoCong(maKhachHang: string, maGiaoDich: string) {
    const r = this.uow.doc();
    const gd = await r.giaoDich.timTheoMa(maGiaoDich);
    if (!gd) throw new KhongTimThay('Không tìm thấy giao dịch');
    const don = (await r.donDatPhong.timTheoMa(gd.maDon))!;
    if (don.maKhachHang !== maKhachHang) throw new KhongDuQuyen();
    return { gd, don };
  }
}
