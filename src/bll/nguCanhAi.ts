import { Repositories } from '../dal/repositories.js';
import { NHAN_TRANG_THAI_DON, TrangThaiDon, VaiTro } from '../domain/enums.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { boDau } from './chatbotHoTro.js';
import { dinhDangTien, homNay } from '../util/ngay.js';
import { dungKienThuc } from './chatbotAi.js';

interface MucPhong { maPhong: string; maHomestay: string; tenHomestay: string; tinh: string; tenPhong: string; loaiPhong: string; sucChua: number; gia: number | null }
interface DanhMuc { phong: MucPhong[]; chinhSach: Map<string, string>; luc: number }

const TTL_MS = 60_000;
const gioiHan = { phongKhopDiem: 25, phongTheoSucChua: 20, donMoiNhat: 10, chinhSach: 6 };
const tien = (n: number | null) => (n === null ? 'chưa có giá' : dinhDangTien(n));

/**
 * Dựng "ngữ cảnh" đưa cho AI cho MỘT người hỏi. Nguyên tắc quyền tối thiểu: AI chỉ nhìn thấy
 *  - thông tin công khai (điểm đến, homestay, phòng, giá, chính sách, FAQ), và
 *  - dữ liệu của CHÍNH người đang hỏi (đơn của họ; homestay và đơn của chủ này).
 * Không bao giờ đưa: email, số điện thoại, mật khẩu, họ tên hay đơn của người khác, doanh thu nền tảng, dữ liệu quản trị, cấu hình hay khóa bí mật.
 */
export class NguCanhAi {
  private static cache: DanhMuc | null = null;
  static xoaBoNho() { NguCanhAi.cache = null; }
  constructor(private readonly r: Repositories, private readonly tyLeCoc: number) {}

  private async danhMuc(): Promise<DanhMuc> {
    const c = NguCanhAi.cache; if (c && Date.now() - c.luc < TTL_MS) return c;
    const { r } = this;
    const ds = await r.homestay.dsTatCa();
    const hs = new Map(ds.map(h => [h.maHomestay, h]));
    const phongs = (await r.phong.dsHoatDongKemHomestay());
    const gia = await r.bangGia.dsTheoNhieuPhong(phongs.map(p => p.phong.maPhong));
    const phong: MucPhong[] = phongs.map(({ phong: p, homestay: h }) => {
      const g = gia.get(p.maPhong) ?? [];
      const thuong = g.filter(x => x.loaiNgay === 'NgayThuong').map(x => x.giaTien); const moi = g.map(x => x.giaTien);
      return { maPhong: p.maPhong, maHomestay: h.maHomestay, tenHomestay: h.tenHomestay, tinh: h.tinhThanh, tenPhong: p.tenPhong, loaiPhong: p.loaiPhong, sucChua: p.sucChua, gia: thuong.length ? Math.min(...thuong) : moi.length ? Math.min(...moi) : null };
    });
    const chinhSach = new Map<string, string>();
    for (const h of hs.values()) {
      const cs = (await r.chinhSachHuy.dsTheoHomestay(h.maHomestay)).sort((a, b) => b.soNgayToiThieu - a.soNgayToiThieu);
      if (cs.length) chinhSach.set(h.maHomestay, cs.map(x => `${x.soNgayToiDa === null ? `từ ${x.soNgayToiThieu} ngày trước nhận phòng trở lên` : `${x.soNgayToiThieu}-${x.soNgayToiDa} ngày trước`}: hoàn ${Number(x.tyLeHoan)}% cọc`).join('; '));
    }
    return (NguCanhAi.cache = { phong, chinhSach, luc: Date.now() });
  }

  async xay(nguoi: NguoiDungBatKy, cauHoi: string): Promise<string> {
    const { r } = this; const dm = await this.danhMuc();
    const p: string[] = [];
    p.push(`HÔM NAY: ${homNay()} (giờ Việt Nam).`);
    p.push(`QUY TẮC HỆ THỐNG:
- Vai trò: khách hàng (đặt phòng), chủ homestay (đăng và quản lý homestay, được quản trị duyệt từ đơn đối tác), quản trị viên (điều hành).
- Vòng đời đơn: ${Object.values(NHAN_TRANG_THAI_DON).join(' → ')}. Chủ xác nhận đơn, sau đó khách đặt cọc ${Math.round(this.tyLeCoc * 100)}% tổng tiền để giữ phòng; phần còn lại trả khi nhận phòng.
- Giá tính theo từng đêm (ngày thường, cuối tuần, ngày lễ có giá riêng do chủ đặt). Chỉ khách đã hoàn tất lưu trú mới được đánh giá, mỗi đơn một lần.
- Trợ lý chỉ tư vấn, không thể thực hiện thao tác thay người dùng (đặt, hủy, đổi, hoàn tiền): hãy hướng dẫn họ thao tác trên website hoặc chuyển nhân viên.`);
    p.push(`CÂU HỎI THƯỜNG GẶP:\n${dungKienThuc(await r.cauHoi.ds())}`);

    const theoTinh = new Map<string, MucPhong[]>();
    for (const m of dm.phong) { if (!theoTinh.has(m.tinh)) theoTinh.set(m.tinh, []); theoTinh.get(m.tinh)!.push(m); }
    p.push('ĐIỂM ĐẾN (số homestay, số phòng, khoảng giá ngày thường mỗi đêm):\n' + [...theoTinh.entries()].map(([t, ds]) => {
      const g = ds.map(x => x.gia).filter((x): x is number => x !== null);
      return `- ${t}: ${new Set(ds.map(x => x.maHomestay)).size} homestay, ${ds.length} phòng${g.length ? `, từ ${tien(Math.min(...g))} đến ${tien(Math.max(...g))}` : ''}`;
    }).join('\n'));

    // Phòng phù hợp với câu hỏi: theo điểm đến được nhắc tới, hoặc theo số khách.
    const q = boDau(cauHoi);
    const tinhNhac = [...theoTinh.keys()].filter(t => q.includes(boDau(t)));
    const soKhach = /(\d{1,2})\s*(nguoi|khach|ban|nguoi lon|em be|tre)/.exec(q)?.[1];
    let khop: MucPhong[] = [];
    if (tinhNhac.length) khop = dm.phong.filter(x => tinhNhac.includes(x.tinh)).slice(0, gioiHan.phongKhopDiem);
    else if (soKhach) khop = dm.phong.filter(x => x.sucChua >= Number(soKhach)).sort((a, b) => (a.gia ?? 1e12) - (b.gia ?? 1e12)).slice(0, gioiHan.phongTheoSucChua);
    if (soKhach && tinhNhac.length) khop = khop.filter(x => x.sucChua >= Number(soKhach));
    if (khop.length) {
      p.push('PHÒNG PHÙ HỢP VỚI CÂU HỎI (homestay | điểm đến | phòng | sức chứa tối đa | giá ngày thường/đêm | trang xem):\n' +
        khop.map(x => `- ${x.tenHomestay} | ${x.tinh} | ${x.tenPhong} (${x.loaiPhong}) | tối đa ${x.sucChua} khách | ${tien(x.gia)} | /homestay/${x.maHomestay}`).join('\n') +
        '\n(Chưa kiểm tra phòng còn trống theo ngày: nhắc khách chọn ngày ở trang chủ để xem phòng trống.)');
      const cs = [...new Set(khop.map(x => x.maHomestay))].slice(0, gioiHan.chinhSach).filter(m => dm.chinhSach.has(m));
      if (cs.length) p.push('CHÍNH SÁCH HỦY CỦA CÁC HOMESTAY TRÊN:\n' + cs.map(m => `- ${khop.find(x => x.maHomestay === m)!.tenHomestay}: ${dm.chinhSach.get(m)}`).join('\n'));
    }

    p.push(await this.taiKhoan(nguoi, dm));
    return p.join('\n\n');
  }

  private async taiKhoan(nguoi: NguoiDungBatKy, dm: DanhMuc): Promise<string> {
    const { r } = this;
    const tieuDe = 'DỮ LIỆU CỦA CHÍNH NGƯỜI ĐANG HỎI (không có dữ liệu của bất kỳ ai khác; nếu họ hỏi về người khác hay đơn không có ở đây, hãy nói không xem được):';
    const tenPhong = async (maPhong: string) => {
      const m = dm.phong.find(x => x.maPhong === maPhong); if (m) return `${m.tenHomestay} - ${m.tenPhong}`;
      const ph = await r.phong.timTheoMa(maPhong); const h = ph ? await r.homestay.timTheoMa(ph.maHomestay) : null;
      return ph && h ? `${h.tenHomestay} - ${ph.tenPhong}` : 'phòng đã bị gỡ';
    };
    if (nguoi.vaiTro === VaiTro.KhachHang) {
      const dons = (await r.donDatPhong.dsTheoKhach(nguoi.maNguoiDung)).slice(0, gioiHan.donMoiNhat);
      const dong = [];
      for (const d of dons) dong.push(`- ${d.maDon} | ${await tenPhong(d.maPhong)} | ${d.ngayNhan} đến ${d.ngayTra} | ${d.soKhach} khách | tổng ${tien(d.tongTien)}, cọc ${tien(d.tienCoc)} | ${NHAN_TRANG_THAI_DON[d.trangThai]}${d.trangThai === TrangThaiDon.DaHuy && d.lyDoHuy ? ` (lý do: ${d.lyDoHuy})` : ''}`);
      return `${tieuDe}\nVai trò: khách hàng. ${dons.length ? `Đơn gần nhất (tối đa ${gioiHan.donMoiNhat}):\n${dong.join('\n')}` : 'Chưa có đơn đặt phòng nào.'}`;
    }
    if (nguoi.vaiTro === VaiTro.ChuHomestay) {
      const hs = await r.homestay.dsTheoChu(nguoi.maNguoiDung);
      const dons = (await r.donDatPhong.dsTheoChu(nguoi.maNguoiDung)).slice(0, gioiHan.donMoiNhat);
      const dem = new Map<string, number>(); for (const d of await r.donDatPhong.dsTheoChu(nguoi.maNguoiDung)) dem.set(d.trangThai, (dem.get(d.trangThai) ?? 0) + 1);
      const dong = []; for (const d of dons) dong.push(`- ${d.maDon} | ${await tenPhong(d.maPhong)} | ${d.ngayNhan} đến ${d.ngayTra} | ${d.soKhach} khách | tổng ${tien(d.tongTien)} | ${NHAN_TRANG_THAI_DON[d.trangThai]}`);
      return `${tieuDe}\nVai trò: chủ homestay (tên khách đặt phòng không được cung cấp). Homestay của họ: ${hs.length ? hs.map(h => `${h.tenHomestay} (${h.tinhThanh})`).join('; ') : 'chưa có'}.\nSố đơn theo trạng thái: ${[...dem.entries()].map(([k, v]) => `${NHAN_TRANG_THAI_DON[k as TrangThaiDon]} ${v}`).join(', ') || 'chưa có đơn'}.${dong.length ? `\nĐơn nhận gần nhất:\n${dong.join('\n')}` : ''}`;
    }
    return `${tieuDe}\nVai trò: quản trị viên.`;
  }
}
