import { Repositories, UnitOfWork } from '../dal/repositories.js';
import { DonDatPhong, GiaoDichThanhToan } from '../domain/don.js';
import { LoaiGiaoDich, PhuongThucThanhToan, TrangThaiDon, TrangThaiGiaoDich } from '../domain/enums.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { dinhDangNgay, dinhDangTien, homNay } from '../util/ngay.js';
import { chuoiBatBuoc, chuoiTuyChon } from './kiemTra.js';
import { LichPhongService } from './lichPhongService.js';
import { ThanhToanDatCocService } from './thanhToanDatCocService.js';
import { ThongBaoService } from './thongBaoService.js';
import { ChiTietDon, TheoDoiTrangThaiDonService } from './theoDoiTrangThaiDonService.js';
import { VongDoiDonService } from './vongDoiDonService.js';

export interface DonChoChu { don: DonDatPhong; tenPhong: string; tenKhach: string; sdtKhach: string }

/** UC XuLyDonDatPhong (FR6, BR2, BR5; RBTV07, RBTV08, RBTV09). */
export class XuLyDonDatPhongService {
  constructor(
    private readonly uow: UnitOfWork, private readonly vongDoi: VongDoiDonService, private readonly lich: LichPhongService,
    private readonly thongBao: ThongBaoService, private readonly thanhToan: ThanhToanDatCocService, private readonly theoDoi: TheoDoiTrangThaiDonService
  ) {}

  async danhSachDon(maChu: string, trangThai?: string): Promise<DonChoChu[]> {
    const r = this.uow.doc();
    const tt = Object.values(TrangThaiDon).includes(trangThai as TrangThaiDon) ? (trangThai as TrangThaiDon) : undefined;
    const kq: DonChoChu[] = [];
    for (const don of await r.donDatPhong.dsTheoChu(maChu, tt)) {
      const phong = (await r.phong.timTheoMa(don.maPhong))!;
      const kh = (await r.nguoiDung.timTheoMa(don.maKhachHang))!;
      kq.push({ don, tenPhong: phong.tenPhong, tenKhach: kh.hoTen, sdtKhach: kh.soDienThoai });
    }
    return kq;
  }
  async chiTiet(maChu: string, maDon: string): Promise<ChiTietDon & { khach: NguoiDungBatKy }> {
    const r = this.uow.doc();
    const don = await this.donCuaChu(r, maChu, maDon);
    const khach = (await r.nguoiDung.timTheoMa(don.maKhachHang))!;
    return { ...(await this.theoDoi.dungChiTiet(don, r)), khach };
  }
  private async donCuaChu(r: Repositories, maChu: string, maDon: string, khoa = false): Promise<DonDatPhong> {
    const don = khoa ? await r.donDatPhong.timTheoMaVaKhoa(maDon) : await r.donDatPhong.timTheoMa(maDon);
    if (!don) throw new KhongTimThay('Không tìm thấy đơn đặt phòng');
    const phong = (await r.phong.timTheoMa(don.maPhong))!;
    const hs = (await r.homestay.timTheoMa(phong.maHomestay))!;
    if (hs.maChuHomestay !== maChu) throw new KhongDuQuyen();
    return don;
  }
  /** Khóa phòng trước rồi mới khóa/đọc đơn để mọi luồng đều lấy khóa theo cùng một thứ tự (tránh deadlock). */
  private async batDau(r: Repositories, maChu: string, maDon: string): Promise<DonDatPhong> {
    const sach = await this.donCuaChu(r, maChu, maDon);
    await r.phong.timTheoMaVaKhoa(sach.maPhong);
    return this.donCuaChu(r, maChu, maDon, true);
  }

  async xacNhan(maChu: string, maDon: string): Promise<void> {
    await this.uow.chay(async r => {
      const don = await this.batDau(r, maChu, maDon);
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.DaXacNhan, 'Chủ homestay xác nhận đơn');
      await this.thongBao.gui(r, don.maKhachHang, 'Đơn đã được xác nhận', `Đơn ${don.maDon} đã được chủ homestay xác nhận. Vui lòng đặt cọc ${dinhDangTien(don.tienCoc)} để đơn có hiệu lực.`);
    });
  }
  async tuChoi(maChu: string, maDon: string, lyDo: string): Promise<void> {
    const ly = chuoiBatBuoc(lyDo, 'Lý do từ chối', 255);
    await this.uow.chay(async r => {
      const don = await this.batDau(r, maChu, maDon);
      if (don.trangThai !== TrangThaiDon.ChoXacNhan) throw new LoiNghiepVu('Chỉ từ chối được đơn đang chờ xác nhận');
      don.lyDoHuy = ly;
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.DaHuy, `Chủ homestay từ chối: ${ly}`);
      await this.lich.moKhoaTheoDon(r, don.maDon);
      await this.thongBao.gui(r, don.maKhachHang, 'Đơn bị từ chối', `Đơn ${don.maDon} bị chủ homestay từ chối. Lý do: ${ly}. Phòng đã được mở lại.`);
    });
  }
  /** Chủ đối chiếu sao kê và xác nhận khoản chuyển khoản đặt cọc của khách (thay cho bước thủ công ở Bảng 2.2). */
  async xacNhanChuyenKhoan(maChu: string, maGiaoDich: string, chapNhan: boolean): Promise<void> {
    await this.uow.chay(async r => {
      const gd = await r.giaoDich.timTheoMaVaKhoa(maGiaoDich);
      if (!gd) throw new KhongTimThay('Không tìm thấy giao dịch');
      const don = await this.batDau(r, maChu, gd.maDon);
      if (gd.phuongThuc !== PhuongThucThanhToan.ChuyenKhoan || gd.loaiGiaoDich !== LoaiGiaoDich.DatCoc || gd.trangThai !== TrangThaiGiaoDich.ChoXuLy) {
        throw new LoiNghiepVu('Giao dịch không ở trạng thái chờ đối soát');
      }
      if (chapNhan) {
        await this.thanhToan.xacNhanThanhCong(r, gd, gd.maThamChieu);
      } else {
        gd.ghiNhanThatBai();
        await r.giaoDich.capNhat(gd);
        await this.thongBao.gui(r, don.maKhachHang, 'Chưa nhận được chuyển khoản', `Đơn ${don.maDon}: chủ homestay chưa thấy khoản chuyển khoản ${dinhDangTien(gd.soTien)}. Vui lòng kiểm tra và đặt cọc lại.`);
      }
    });
  }
  /** Khách đến nhận phòng: ghi nhận thu nốt phần còn lại (loại giao dịch ThanhToanConLai). */
  async nhanPhong(maChu: string, maDon: string): Promise<void> {
    await this.uow.chay(async r => {
      const don = await this.batDau(r, maChu, maDon);
      if (don.trangThai !== TrangThaiDon.DaCoc) throw new LoiNghiepVu('Chỉ nhận phòng được cho đơn đã đặt cọc');
      if (homNay() < don.ngayNhan) throw new LoiNghiepVu(`Chưa đến ngày nhận phòng (${dinhDangNgay(don.ngayNhan)})`, 'CHUA_DEN_NGAY');
      const gds = await r.giaoDich.dsTheoDon(don.maDon);
      const daThu = gds.filter(g => g.daThanhCong() && g.loaiGiaoDich !== LoaiGiaoDich.HoanTien).reduce((s, g) => s + g.soTien, 0);
      const conLai = don.tongTien - daThu;
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.DaNhanPhong, 'Khách nhận phòng');
      if (conLai > 0) {
        await r.giaoDich.them(new GiaoDichThanhToan({
          maGiaoDich: await r.ma.tiepTheo('GD'), maDon: don.maDon, loaiGiaoDich: LoaiGiaoDich.ThanhToanConLai, soTien: conLai,
          phuongThuc: PhuongThucThanhToan.ChuyenKhoan, maThamChieu: 'THU-TAI-NHA', thoiDiem: new Date(), trangThai: TrangThaiGiaoDich.ThanhCong
        }));
      }
      await this.thongBao.gui(r, don.maKhachHang, 'Đã nhận phòng', `Đơn ${don.maDon}: chúc bạn có kỳ nghỉ vui vẻ.${conLai > 0 ? ` Đã ghi nhận thanh toán phần còn lại ${dinhDangTien(conLai)}.` : ''}`);
    });
  }
  async hoanTat(maChu: string, maDon: string): Promise<void> {
    await this.uow.chay(async r => {
      const don = await this.batDau(r, maChu, maDon);
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.HoanTat, 'Khách trả phòng, đơn hoàn tất');
      await this.thongBao.gui(r, don.maKhachHang, 'Đơn hoàn tất', `Đơn ${don.maDon} đã hoàn tất. Cảm ơn bạn đã sử dụng HomestayX.`);
    });
  }
  /** BR5: khách không đến -> giữ cọc, đơn chuyển 'Đã hủy', phòng mở bán lại. */
  async danhDauKhongDen(maChu: string, maDon: string, ghiChu?: string): Promise<void> {
    await this.uow.chay(async r => {
      const don = await this.batDau(r, maChu, maDon);
      if (don.trangThai !== TrangThaiDon.DaCoc) throw new LoiNghiepVu('Chỉ đánh dấu khách không đến cho đơn đã đặt cọc');
      if (homNay() < don.ngayNhan) throw new LoiNghiepVu('Chưa đến ngày nhận phòng nên chưa thể đánh dấu khách không đến');
      don.lyDoHuy = chuoiTuyChon(ghiChu, 255) ?? 'Khách không đến';
      await this.vongDoi.chuyenTrangThai(r, don, TrangThaiDon.DaHuy, `Khách không đến - giữ cọc. ${don.lyDoHuy}`);
      await this.lich.moKhoaTheoDon(r, don.maDon);
      await this.thongBao.gui(r, don.maKhachHang, 'Đơn bị hủy do không đến', `Đơn ${don.maDon}: khách không đến nhận phòng nên tiền cọc được giữ lại theo quy định.`);
    });
  }
}
