import { UnitOfWork, Repositories } from './repositories.js';
import { ChuHomestay, KhachHang, NguoiDung, QuanTriVien } from '../domain/nguoiDung.js';
import { BangGia, ChinhSachHuy, Homestay, LichPhong, Phong } from '../domain/homestay.js';
import { DanhGia, DiemDen, DonDoiTac, PhanHoiDanhGia } from '../domain/khac.js';
import { DonDatPhong, GiaoDichThanhToan, LichSuTrangThai } from '../domain/don.js';
import { LoaiGiaoDich, LoaiNgay, PhuongThucThanhToan, TrangThaiDon, TrangThaiDonDoiTac, TrangThaiGiaoDich, TrangThaiLich, TrangThaiPhong, TrangThaiTaiKhoan, VaiTro } from '../domain/enums.js';
import { congNgay, dsNgay, homNay } from '../util/ngay.js';
import { TinhGiaService } from '../bll/tinhGiaService.js';
import { env } from '../config/env.js';
import { napCauHoiMau } from './seedHoTro.js';
import { slug } from '../bll/khamPhaService.js';
import { KHOA_ANH_NEN } from '../bll/diemDenService.js';
import { ManifestAnh } from './anhThat.js';

export const TAI_KHOAN_MAU = {
  quanTri: { email: 'admin@homestayx.vn', matKhau: 'Admin@123' },
  chu: { email: 'chu1@homestayx.vn', matKhau: 'Chu@12345' },
  khach: { email: 'khach1@homestayx.vn', matKhau: 'Khach@12345' }
};

/** Nạp dữ liệu mẫu (chỉ khi CSDL còn trống): 1 quản trị, 3 chủ, 5 khách, 5 homestay, 12 phòng, đơn ở nhiều trạng thái. */
export async function napDuLieuMau(uow: UnitOfWork, kho: ManifestAnh | null = null): Promise<void> {
  if ((await uow.db.knex('NGUOIDUNG').count({ n: '*' }).first() as any).n > 0) return;
  await uow.chay(async r => {
    const nd = async (vt: VaiTro, hoTen: string, email: string, mk: string, sdt: string) => {
      const co = { maNguoiDung: await r.ma.tiepTheo('ND'), hoTen, email, soDienThoai: sdt, matKhauMaHoa: NguoiDung.maHoaMatKhau(mk), vaiTro: vt, ngayTao: new Date(), trangThaiTK: TrangThaiTaiKhoan.HoatDong };
      const u = vt === VaiTro.KhachHang ? new KhachHang({ ...co, cccdHoChieu: null, diaChiLienHe: null })
        : vt === VaiTro.ChuHomestay ? new ChuHomestay({ ...co, soTaiKhoanNH: '0123456789', tenNganHang: 'Vietcombank', moTaChuNha: null })
        : new QuanTriVien({ ...co, capDoQuyen: 'AdminHeThong', ghiChu: null });
      await r.nguoiDung.them(u);
      return u.maNguoiDung;
    };
    await nd(VaiTro.QuanTriVien, 'Quản trị Homestay X', TAI_KHOAN_MAU.quanTri.email, TAI_KHOAN_MAU.quanTri.matKhau, '0900000001');
    const chu = [
      await nd(VaiTro.ChuHomestay, 'Nguyễn Thị Lan', TAI_KHOAN_MAU.chu.email, TAI_KHOAN_MAU.chu.matKhau, '0901111111'),
      await nd(VaiTro.ChuHomestay, 'Trần Văn Minh', 'chu2@homestayx.vn', 'Chu@12345', '0902222222'),
      await nd(VaiTro.ChuHomestay, 'Lê Hoàng Yến', 'chu3@homestayx.vn', 'Chu@12345', '0903333333')
    ];
    const tenChuThem = ['Phạm Thị Hồng', 'Đỗ Văn Hậu', 'Nguyễn Thanh Tâm', 'Vũ Thị Ngọc', 'Hoàng Đức Long', 'Lương Bảo Châu', 'Trần Quang Vinh', 'Lê Thị Thu', 'Phùng Văn Sơn', 'Cao Thị Mỹ',
      'Đinh Công Thành', 'Tạ Thị Hoa', 'Kiều Văn Nam', 'La Thị Phượng', 'Huỳnh Ngọc Sang', 'Mạc Thị Lài', 'Âu Dương Khải'];
    for (let i = 0; i < tenChuThem.length; i++) chu.push(await nd(VaiTro.ChuHomestay, tenChuThem[i], `chu${i + 4}@homestayx.vn`, 'Chu@12345', `091${String(i + 4).padStart(2, '0')}00000`));
    const tenKhach = ['Phạm Quốc Bảo', 'Võ Thị Mai', 'Đặng Gia Huy', 'Bùi Ngọc Anh', 'Hồ Thanh Tùng', 'Ngô Minh Khoa', 'Dương Thu Hà', 'Lý Gia Bảo', 'Trịnh Thảo Vy', 'Đoàn Anh Tuấn', 'Phan Khánh Linh', 'Mai Tiến Dũng'];
    const khach: string[] = [];
    for (let i = 0; i < tenKhach.length; i++) khach.push(await nd(VaiTro.KhachHang, tenKhach[i], `khach${i + 1}@homestayx.vn`, TAI_KHOAN_MAU.khach.matKhau, `09${40 + i}000000`));

    const hsDef = [
      { chu: 0, ten: 'Đồi Thông Homestay', dc: '12 Đường Mai Anh Đào, Phường 8', tinh: 'Đà Lạt', mo: 'Căn nhà gỗ giữa đồi thông, view săn mây và vườn hoa.' },
      { chu: 0, ten: 'Phố Cổ Lantern House', dc: '45 Nguyễn Thái Học, Minh An', tinh: 'Hội An', mo: 'Nhà cổ trong khu phố đèn lồng, cách chùa Cầu 5 phút đi bộ.' },
      { chu: 1, ten: 'Biển Xanh Villa', dc: '8 Đường Trần Phú, Phường 1', tinh: 'Vũng Tàu', mo: 'Villa sát biển, có sân nướng BBQ và hồ bơi nhỏ.' },
      { chu: 1, ten: 'Mây Núi Sa Pa Lodge', dc: '3 Đường Thạch Sơn, Thị xã Sa Pa', tinh: 'Sa Pa', mo: 'Lodge nhìn ra ruộng bậc thang, bữa sáng đặc sản vùng cao.' },
      { chu: 2, ten: 'Nắng Mới Đà Nẵng', dc: '27 Võ Nguyên Giáp, Sơn Trà', tinh: 'Đà Nẵng', mo: 'Căn hộ homestay gần biển Mỹ Khê, đầy đủ bếp và máy giặt.' },
      { chu: 1, ten: 'Sóng Bãi Sau Home', dc: '102 Thùy Vân, Phường Thắng Tam', tinh: 'Vũng Tàu', mo: 'Nhà hai tầng cách Bãi Sau 200 m, có chỗ đậu ô tô.' },
      { chu: 1, ten: 'Hải Đăng Nhỏ', dc: '15 Hạ Long, Phường 2', tinh: 'Vũng Tàu', mo: 'Phòng nhìn ra mũi Nghinh Phong, gần đường đi bộ ven biển.' },
      { chu: 1, ten: 'Nắng Bãi Trước', dc: '60 Quang Trung, Phường 1', tinh: 'Vũng Tàu', mo: 'Homestay nhỏ gần Bãi Trước, ăn sáng kiểu gia đình.' },
      { chu: 1, ten: 'Gió Biển Long Hải', dc: '9 Phước Hải, Long Hải', tinh: 'Vũng Tàu', mo: 'Nhà vườn yên tĩnh cách biển Long Hải 5 phút đi bộ.' },
      { chu: 0, ten: 'Vườn Cẩm Tú Cầu', dc: '21 Đường Hoàng Hoa Thám, Phường 5', tinh: 'Đà Lạt', mo: 'Homestay giữa vườn cẩm tú cầu, có lò sưởi và bếp chung.' },
      { chu: 0, ten: 'Sương Mù Cottage', dc: '4 Đường Khe Sanh, Phường 10', tinh: 'Đà Lạt', mo: 'Căn nhà gỗ nhỏ trên đồi, buổi sáng nhìn ra biển mây.' },
      { chu: 2, ten: 'Bình Minh Sơn Trà', dc: '88 Hoàng Sa, Sơn Trà', tinh: 'Đà Nẵng', mo: 'Phòng hướng biển phía đông, đón bình minh từ ban công.' }
    ];
    const hsMa: string[] = [];
    const tenHS = new Map<string, string>();
    const themHomestay = async (chuMa: string, ten: string, dc: string, tinh: string, mo: string): Promise<string> => {
      const m = await r.ma.tiepTheo('HS'); hsMa.push(m); tenHS.set(m, ten);
      await r.homestay.them(new Homestay({ maHomestay: m, maChuHomestay: chuMa, tenHomestay: ten, diaChi: dc, tinhThanh: tinh, moTa: mo, gioNhanPhong: '14:00', gioTraPhong: '12:00' }));
      for (const [mn, mx, ty, mt] of [[7, null, 100, 'Hủy trước nhận phòng từ 7 ngày: hoàn 100% tiền cọc'], [3, 6, 50, 'Hủy trước nhận phòng 3-6 ngày: hoàn 50% tiền cọc'], [0, 2, 0, 'Hủy dưới 3 ngày hoặc không đến: không hoàn cọc']] as [number, number | null, number, string][]) {
        await r.chinhSachHuy.them(new ChinhSachHuy({ maChinhSach: await r.ma.tiepTheo('CSH'), maHomestay: m, soNgayToiThieu: mn, soNgayToiDa: mx, tyLeHoan: ty, moTa: mt }));
      }
      return m;
    };
    for (const h of hsDef) await themHomestay(chu[h.chu], h.ten, h.dc, h.tinh, h.mo);
    // [homestay, tên, loại, sức chứa, giá thường, giá cuối tuần, giá lễ, ảnh]
    const phDef: [number, string, string, number, number, number, number, string][] = [
      [0, 'Phòng Hướng Đồi 01', 'Phòng đôi', 2, 650000, 800000, 1100000, 'dalat1'], [0, 'Bungalow Sương Mai', 'Bungalow', 4, 1100000, 1400000, 1900000, 'dalat2'],
      [1, 'Phòng Đèn Lồng', 'Phòng đôi', 2, 600000, 750000, 1000000, 'hoian1'], [1, 'Phòng Sân Vườn', 'Phòng gia đình', 4, 950000, 1200000, 1600000, 'hoian2'],
      [2, 'Villa Hướng Biển A', 'Villa', 8, 2400000, 3200000, 4200000, 'bien1'], [2, 'Phòng Sóng Vỗ', 'Phòng đôi', 2, 700000, 900000, 1200000, 'bien2'],
      [3, 'Phòng Ruộng Bậc Thang', 'Phòng đôi', 2, 750000, 900000, 1200000, 'sapa1'], [3, 'Phòng Gác Mái', 'Phòng đơn', 1, 450000, 550000, 800000, 'sapa2'],
      [3, 'Phòng Gia Đình Sương Giăng', 'Phòng gia đình', 5, 1300000, 1600000, 2100000, 'sapa1'],
      [4, 'Studio Mỹ Khê', 'Studio', 3, 800000, 1000000, 1400000, 'dn1'], [4, 'Căn Hộ Hai Phòng Ngủ', 'Căn hộ', 5, 1500000, 1900000, 2600000, 'dn2'],
      [4, 'Phòng View Biển', 'Phòng đôi', 2, 900000, 1150000, 1600000, 'dn1'],
      [5, 'Phòng Gió Biển', 'Phòng đôi', 2, 650000, 850000, 1100000, 'bien2'], [5, 'Phòng Gia Đình Bãi Sau', 'Phòng gia đình', 5, 1200000, 1500000, 2000000, 'bien1'],
      [6, 'Phòng Mũi Nghinh Phong', 'Phòng đôi', 2, 700000, 900000, 1200000, 'bien2'], [7, 'Phòng Bãi Trước', 'Phòng đôi', 2, 600000, 780000, 1000000, 'bien2'],
      [8, 'Phòng Vườn Long Hải', 'Phòng gia đình', 4, 850000, 1100000, 1500000, 'bien1'], [9, 'Phòng Cẩm Tú Cầu', 'Phòng đôi', 2, 600000, 750000, 1000000, 'dalat1'],
      [10, 'Phòng Biển Mây', 'Phòng đôi', 2, 680000, 850000, 1150000, 'dalat2'], [11, 'Phòng Đông Biển', 'Phòng đôi', 2, 850000, 1050000, 1500000, 'dn1']
    ];
    const phMa: string[] = [];
    const themPhong = async (maHS: string, ten: string, loai: string, sc: number, g1: number, g2: number, g3: number, anhTam: string[]): Promise<void> => {
      const m = await r.ma.tiepTheo('PH'); phMa.push(m);
      const that = kho?.phong(m) ?? []; const anh = that.length ? that : anhTam; // có ảnh thật thì dùng, chưa có thì dùng SVG tạm
      await r.phong.them(new Phong({ maPhong: m, maHomestay: maHS, tenPhong: ten, loaiPhong: loai, sucChua: sc, moTa: `${loai} ${ten}, sức chứa tối đa ${sc} khách. Có điều hòa, wifi tốc độ cao, nước nóng và đồ vệ sinh cá nhân.`, danhSachAnh: anh, trangThai: TrangThaiPhong.HoatDong }));
      for (const [lo, gia, tu, den] of [[LoaiNgay.NgayThuong, g1, null, null], [LoaiNgay.CuoiTuan, g2, null, null], [LoaiNgay.NgayLe, g3, '2026-12-24', '2026-12-26'], [LoaiNgay.NgayLe, g3, '2027-01-01', '2027-01-03']] as [LoaiNgay, number, string | null, string | null][]) {
        await r.bangGia.them(new BangGia({ maBangGia: await r.ma.tiepTheo('BG'), maPhong: m, loaiNgay: lo, giaTien: gia, ngayApDungTu: tu, ngayApDungDen: den }));
      }
    };
    for (const [h, ten, loai, sc, g1, g2, g3, anh] of phDef) await themPhong(hsMa[h], ten, loai, sc, g1, g2, g3, [`/img/rooms/${anh}.svg`, `/img/rooms/${anh}b.svg`]);

    await napCauHoiMau(r);
    const nen = kho?.nenTrangBia() ?? null; if (nen) await r.cauHinh.dat(KHOA_ANH_NEN, nen);

    // ---- Bổ sung đủ 10 homestay cho mỗi điểm đến (sinh theo mẫu), mỗi homestay thuộc một chủ ----
    const theoNha = new Map<string, { homestay: number; phong: number[] }>(); // maHomestay -> chỉ số phòng (cho tạo đơn mẫu)
    for (const d of DIEM_DEN_MAU) await r.diemDen.them(new DiemDen({ maDiemDen: await r.ma.tiepTheo('DD'), tenDiemDen: d.ten, anhDaiDien: kho?.diemDen(d.ten) ?? `/img/diem-den/${slug(d.ten)}.svg`, ngayTao: new Date() }));
    const dsDiemDen = DIEM_DEN_MAU.map(d => ({ ...d, co: hsDef.filter(h => h.tinh === d.ten).length }));
    const phongTheoDiemDen: number[][] = [];
    for (let di = 0; di < dsDiemDen.length; di++) {
      const dd = dsDiemDen[di]; const cacPhong: number[] = [];
      for (let g = 0; dd.co + g < 10; g++) {
        const k = dd.co + g;
        const chuMa = chu[3 + ((di * 5 + Math.floor(k / 4)) % 17)];
        const kieu = KIEU_NHA[(k + di) % KIEU_NHA.length]; const y = dd.net[k % dd.net.length];
        const ten = `${kieu} ${y}`;
        const mo = dd.mo.replace('{y}', y);
        const maHS = await themHomestay(chuMa, ten, `${10 + ((k * 7 + di * 3) % 190)} ${dd.duong[k % dd.duong.length]}, ${dd.ten}`, dd.ten, mo);
        const soPhong = k % 4 === 3 ? 3 : 2;
        for (let j = 0; j < soPhong; j++) {
          const [loai, sc, he] = LOAI_PHONG[(k + j * 2 + di) % LOAI_PHONG.length];
          const co = Math.round(dd.heSo * (480000 + ((k * 53 + di * 29) % 7) * 40000) * he / 10000) * 10000;
          const v = (j + k) % 2 === 0 ? '1' : '2';
          cacPhong.push(phMa.length);
          await themPhong(maHS, `${loai} ${y}`.slice(0, 100), loai, sc, co, Math.round(co * 1.25 / 10000) * 10000, Math.round(co * 1.7 / 10000) * 10000,
            [`/img/rooms/${slug(dd.ten)}-${v}.svg`, `/img/rooms/${slug(dd.ten)}-${v}b.svg`]);
        }
      }
      phongTheoDiemDen.push(cacPhong);
    }
    void theoNha;
    await taoDonMau(r, phMa, khach, donThem(phongTheoDiemDen, khach.length));
    await taoDanhGiaMau(r);
    await taoPhanHoiMau(r, khach);
    await taoDonDoiTacMau(r, khach, await r.nguoiDung.dsQuanTriVien());
  });
}

async function taoDonMau(r: Repositories, phMa: string[], khach: string[], them: [number, number, number, number, TrangThaiDon, number][] = []): Promise<void> {
  const tinhGia = new TinhGiaService();
  const hn = homNay();
  // [phòng, khách, ngày nhận (so với hôm nay), số đêm, trạng thái, số khách]
  const mau: [number, number, number, number, TrangThaiDon, number][] = [];
  // Các đơn hoàn tất rải trong 3 tháng gần nhất (phục vụ báo cáo)
  const quaKhu: [number, number, number, number][] = [[0, 0, -75, 2], [1, 1, -68, 3], [2, 2, -61, 2], [4, 3, -55, 2], [5, 4, -48, 1], [6, 0, -40, 2], [9, 1, -33, 3], [10, 2, -27, 2],
    [3, 3, -21, 2], [7, 4, -16, 2], [11, 0, -12, 1], [0, 2, -9, 3], [4, 1, -6, 2], [8, 3, -4, 2],
    [12, 0, -70, 2], [12, 2, -50, 2], [12, 4, -30, 2], [13, 1, -64, 2], [13, 3, -44, 1], [14, 0, -58, 2], [14, 2, -36, 3], [15, 4, -52, 2], [15, 1, -22, 2],
    [16, 3, -47, 2], [16, 0, -19, 2], [17, 2, -39, 2], [18, 1, -26, 2], [18, 4, -8, 2], [19, 2, -14, 2], [4, 2, -80, 2], [5, 0, -29, 2]];
  for (const [p, k, d, n] of quaKhu) mau.push([p, k, d, n, TrangThaiDon.HoanTat, 2]);
  // Đơn sắp tới ở nhiều trạng thái (phục vụ demo)
  mau.push([0, 0, 1, 2, TrangThaiDon.DaCoc, 2], [1, 1, 5, 2, TrangThaiDon.DaCoc, 3], [2, 2, 12, 3, TrangThaiDon.DaXacNhan, 2],
    [6, 3, 7, 2, TrangThaiDon.ChoXacNhan, 2], [4, 4, 10, 2, TrangThaiDon.DaCoc, 6], [9, 0, 3, 2, TrangThaiDon.ChoXacNhan, 2], [11, 1, 20, 3, TrangThaiDon.DaCoc, 2], [5, 2, 15, 2, TrangThaiDon.DaXacNhan, 2]);
  // Đơn đã hủy (hoàn cọc)
  mau.push([3, 4, 25, 2, TrangThaiDon.DaHuy, 3]);
  mau.push(...them);

  const kiemSoat = new Map<string, Set<string>>();
  for (const [p, k, d, n, tt, sk] of mau) {
    const phong = (await r.phong.timTheoMa(phMa[p]))!;
    const nhan = congNgay(hn, d); const tra = congNgay(nhan, n);
    const dem = kiemSoat.get(phong.maPhong) ?? new Set();
    if (tt !== TrangThaiDon.DaHuy && dsNgay(nhan, tra).some(x => dem.has(x))) continue;
    if (tt !== TrangThaiDon.DaHuy) dsNgay(nhan, tra).forEach(x => dem.add(x));
    kiemSoat.set(phong.maPhong, dem);
    const tg = tinhGia.tinhTuBangGia(await r.bangGia.dsTheoPhong(phong.maPhong), nhan, tra);
    const maDon = await r.ma.tiepTheo('DDP');
    const tao = new Date(Date.now() + (d - 3) * 86400000);
    const coc = Math.round(tg.tongTien * env.tyLeCoc);
    // Dòng thời gian trạng thái của đơn mẫu
    const chuoi: TrangThaiDon[] = [TrangThaiDon.ChoXacNhan];
    if (tt !== TrangThaiDon.ChoXacNhan) {
      if (tt === TrangThaiDon.DaHuy) chuoi.push(TrangThaiDon.DaXacNhan, TrangThaiDon.DaCoc, TrangThaiDon.DaHuy);
      else for (const s of [TrangThaiDon.DaXacNhan, TrangThaiDon.DaCoc, TrangThaiDon.DaNhanPhong, TrangThaiDon.HoanTat]) { chuoi.push(s); if (s === tt) break; }
    }
    await r.donDatPhong.them(new DonDatPhong({ maDon, maKhachHang: khach[k], maPhong: phong.maPhong, ngayNhan: nhan, ngayTra: tra, soKhach: Math.min(sk, phong.sucChua), tongTien: tg.tongTien, tienCoc: coc, trangThai: tt, lyDoHuy: tt === TrangThaiDon.DaHuy ? 'Khách đổi kế hoạch' : null, ngayTao: tao }));
    for (let i = 0; i < chuoi.length; i++) {
      await r.lichSu.them(new LichSuTrangThai({ maLichSu: await r.ma.tiepTheo('LS'), maDon, trangThaiCu: i ? chuoi[i - 1] : null, trangThaiMoi: chuoi[i], thoiDiem: new Date(tao.getTime() + i * 3600000 * 6), ghiChu: i ? 'Dữ liệu mẫu' : 'Khách tạo đơn đặt phòng' }));
    }
    const daCoc = chuoi.includes(TrangThaiDon.DaCoc);
    const gdThoi = new Date(tao.getTime() + 2 * 3600000 * 6);
    const pt = PhuongThucThanhToan.CongThanhToan;
    if (daCoc) await r.giaoDich.them(new GiaoDichThanhToan({ maGiaoDich: await r.ma.tiepTheo('GD'), maDon, loaiGiaoDich: LoaiGiaoDich.DatCoc, soTien: coc, phuongThuc: pt, maThamChieu: `VNP${maDon}`, thoiDiem: gdThoi, trangThai: TrangThaiGiaoDich.ThanhCong }));
    if (chuoi.includes(TrangThaiDon.DaNhanPhong)) await r.giaoDich.them(new GiaoDichThanhToan({ maGiaoDich: await r.ma.tiepTheo('GD'), maDon, loaiGiaoDich: LoaiGiaoDich.ThanhToanConLai, soTien: tg.tongTien - coc, phuongThuc: PhuongThucThanhToan.ChuyenKhoan, maThamChieu: 'THU-TAI-NHA', thoiDiem: new Date(`${nhan}T07:00:00Z`), trangThai: TrangThaiGiaoDich.ThanhCong }));
    if (tt === TrangThaiDon.DaHuy) await r.giaoDich.them(new GiaoDichThanhToan({ maGiaoDich: await r.ma.tiepTheo('GD'), maDon, loaiGiaoDich: LoaiGiaoDich.HoanTien, soTien: coc, phuongThuc: pt, maThamChieu: `HOAN-${maDon}`, thoiDiem: new Date(), trangThai: TrangThaiGiaoDich.ThanhCong }));
    if (tt !== TrangThaiDon.DaHuy) {
      const lichTt = tt === TrangThaiDon.ChoXacNhan || tt === TrangThaiDon.DaXacNhan ? TrangThaiLich.DaGiuCho : TrangThaiLich.DaDat;
      for (const ngay of dsNgay(nhan, tra)) await r.lichPhong.luu(new LichPhong({ maPhong: phong.maPhong, ngay, maDon, trangThai: lichTt, ghiChu: null }));
    }
  }
  // Một khóa lịch thủ công của chủ
  for (const ngay of dsNgay(congNgay(hn, 30), congNgay(hn, 33))) await r.lichPhong.luu(new LichPhong({ maPhong: phMa[1], ngay, maDon: null, trangThai: TrangThaiLich.KhoaThuCong, ghiChu: 'Bảo trì mái nhà' }));
}

/** Đánh giá mẫu cho phần lớn các đơn đã hoàn tất (dữ liệu minh họa, không phải đánh giá thật). */
async function taoDanhGiaMau(r: Repositories): Promise<void> {
  const diem = [10, 9, 9, 8, 10, 7, 9, 8, 10, 9, 6, 9, 8, 10, 9, 8, 9, 10, 7];
  const nx = ['Chủ nhà đón tiếp chu đáo, mình sẽ giới thiệu bạn bè.', 'Gần biển, đi bộ rất tiện, phòng thoáng.', 'Phòng sạch sẽ, chủ nhà thân thiện và hỗ trợ nhiệt tình.', 'Vị trí thuận tiện, đúng như mô tả.', 'Ngủ ngon, yên tĩnh, sẽ quay lại.',
    'Giá hợp lý so với chất lượng, bữa sáng ngon.', 'Phòng hơi nhỏ nhưng đầy đủ tiện nghi.', 'Check-in nhanh, chủ nhà nhắn tin rất kỹ.', 'View đẹp, ảnh đăng khớp với thực tế.'];
  const dsDon = (await r.donDatPhong.dsTatCa()).filter(d => d.trangThai === TrangThaiDon.HoanTat);
  let i = 0;
  for (const d of dsDon) {
    i++;
    if (i % 5 === 0) continue; // một số đơn chưa đánh giá để demo chức năng đánh giá
    await r.danhGia.them(new DanhGia({ maDanhGia: await r.ma.tiepTheo('DG'), maDon: d.maDon, maKhachHang: d.maKhachHang, diem: diem[i % diem.length],
      nhanXet: i % 3 === 0 ? null : nx[i % nx.length], ngayTao: new Date(Date.parse(`${d.ngayTra}T09:00:00+07:00`) + 86400000) }));
  }
}

// ---------- Dữ liệu sinh mẫu cho 15 điểm đến ----------
interface DiemDenMau { ten: string; heSo: number; duong: string[]; net: string[]; mo: string }
const DIEM_DEN_MAU: DiemDenMau[] = [
  { ten: 'Vũng Tàu', heSo: 1.0, duong: ['Trần Phú', 'Thùy Vân', 'Hạ Long', 'Quang Trung'], net: ['Bãi Sau', 'Mũi Nghinh Phong', 'Núi Lớn', 'Chợ Xóm Lưới', 'Hải Đăng', 'Bãi Dứa'], mo: 'Homestay gần biển ({y}), thuận tiện đi bộ ra bãi và quán hải sản.' },
  { ten: 'Đà Lạt', heSo: 1.0, duong: ['Mai Anh Đào', 'Hoàng Hoa Thám', 'Khe Sanh', 'Trại Mát'], net: ['Đồi Thông', 'Hồ Tuyền Lâm', 'Lê Văn Tám', 'Săn Mây', 'Thung Lũng', 'Cầu Đất'], mo: 'Nhà nhỏ ấm cúng ({y}), có bếp chung và góc ngắm hoàng hôn trên đồi.' },
  { ten: 'Đà Nẵng', heSo: 1.15, duong: ['Võ Nguyên Giáp', 'Hoàng Sa', 'Nguyễn Văn Thoại', 'Phạm Văn Đồng'], net: ['Mỹ Khê', 'Sơn Trà', 'Non Nước', 'Cầu Rồng', 'Hải Châu', 'An Thượng'], mo: 'Căn hộ homestay ({y}) gần biển, đầy đủ bếp và máy giặt.' },
  { ten: 'Sa Pa', heSo: 0.9, duong: ['Thạch Sơn', 'Cầu Mây', 'Mường Hoa', 'Hoàng Liên'], net: ['Ruộng Bậc Thang', 'Cát Cát', 'Fansipan', 'Mường Hoa', 'Lao Chải', 'Tả Van'], mo: 'Nhà sàn hiện đại ({y}), bữa sáng đặc sản vùng cao, tầm nhìn ra thung lũng.' },
  { ten: 'Hội An', heSo: 1.0, duong: ['Nguyễn Thái Học', 'Lê Lợi', 'Cửa Đại', 'Trần Cao Vân'], net: ['Phố Cổ', 'Đèn Lồng', 'Cẩm Thanh', 'Trà Quế', 'Cửa Đại', 'An Bàng'], mo: 'Nhà cổ phong cách Hội An ({y}), sân vườn nhỏ và xe đạp miễn phí.' },
  { ten: 'Nha Trang', heSo: 1.05, duong: ['Trần Phú', 'Nguyễn Thiện Thuật', 'Hùng Vương', 'Phạm Văn Đồng'], net: ['Vịnh Nha Trang', 'Hòn Chồng', 'Bãi Dài', 'Tháp Bà', 'Vĩnh Hòa', 'Đảo Yến'], mo: 'Homestay trung tâm Nha Trang ({y}), cách biển vài phút đi bộ.' },
  { ten: 'Phú Quốc', heSo: 1.3, duong: ['Trần Hưng Đạo', 'Dương Đông', 'Bãi Trường', 'An Thới'], net: ['Bãi Sao', 'Dinh Cậu', 'Rạch Vẹm', 'Hàm Ninh', 'Ông Lang', 'Gành Dầu'], mo: 'Bungalow gần biển ({y}) với vườn dừa, thích hợp nghỉ dưỡng cuối tuần.' },
  { ten: 'Huế', heSo: 0.85, duong: ['Lê Lợi', 'Nguyễn Chí Diểu', 'Kim Long', 'Phạm Ngũ Lão'], net: ['Đại Nội', 'Sông Hương', 'Kim Long', 'Vỹ Dạ', 'Thiên Mụ', 'Lăng Tự Đức'], mo: 'Nhà vườn kiểu Huế ({y}), yên tĩnh, gần các di tích và quán ăn đặc sản.' },
  { ten: 'Hà Giang', heSo: 0.8, duong: ['Nguyễn Trãi', 'Trần Hưng Đạo', 'Lý Thường Kiệt', 'Minh Khai'], net: ['Đồng Văn', 'Mã Pí Lèng', 'Hoàng Su Phì', 'Quản Bạ', 'Lũng Cú', 'Sông Nho Quế'], mo: 'Homestay nhà trình tường ({y}), ấm áp, phù hợp đoàn đi cung đường Hà Giang.' },
  { ten: 'Ninh Bình', heSo: 0.85, duong: ['Tràng An', 'Bái Đính', 'Tam Cốc', 'Hoa Lư'], net: ['Tràng An', 'Tam Cốc', 'Hang Múa', 'Bích Động', 'Hoa Lư', 'Vân Long'], mo: 'Nhà nhìn ra núi đá vôi ({y}), có xe đạp và chèo thuyền gần đó.' },
  { ten: 'Mũi Né', heSo: 0.95, duong: ['Nguyễn Đình Chiểu', 'Huỳnh Thúc Kháng', 'Hàm Tiến', 'Trần Phú'], net: ['Đồi Cát', 'Suối Tiên', 'Làng Chài', 'Bàu Trắng', 'Hòn Rơm', 'Rạng Đông'], mo: 'Nhà gần biển Mũi Né ({y}), thuận tiện chơi lướt ván diều và đón bình minh.' },
  { ten: 'Quy Nhơn', heSo: 0.9, duong: ['Xuân Diệu', 'An Dương Vương', 'Nguyễn Huệ', 'Hàn Mặc Tử'], net: ['Eo Gió', 'Kỳ Co', 'Ghềnh Ráng', 'Bãi Xép', 'Tháp Đôi', 'Hầm Hô'], mo: 'Homestay gần bãi biển ({y}), yên bình, ít đông đúc hơn các thành phố du lịch lớn.' },
  { ten: 'Mộc Châu', heSo: 0.85, duong: ['Quốc lộ 6', 'Tiểu khu 3', 'Tà Lèo', 'Chiềng Hắc'], net: ['Đồi Chè', 'Hoa Mận', 'Thung Lũng Mơ', 'Rừng Thông', 'Bản Áng', 'Nông Trường'], mo: 'Nhà gỗ giữa đồi chè ({y}), không khí mát lạnh và nhiều mùa hoa.' },
  { ten: 'Hà Nội', heSo: 1.1, duong: ['Hàng Bạc', 'Tây Hồ', 'Hoàng Diệu', 'Phan Đình Phùng'], net: ['Phố Cổ', 'Hồ Tây', 'Hoàn Kiếm', 'Ba Đình', 'Tây Hồ', 'Long Biên'], mo: 'Căn hộ homestay trung tâm ({y}), đi bộ tới hồ và phố ẩm thực.' },
  { ten: 'Cần Thơ', heSo: 0.8, duong: ['Hai Bà Trưng', 'Ngô Quyền', 'Nguyễn Trãi', 'Cái Răng'], net: ['Chợ Nổi', 'Bến Ninh Kiều', 'Cái Răng', 'Vườn Cò', 'Cồn Sơn', 'Phong Điền'], mo: 'Nhà vườn miền Tây ({y}), gần bến thuyền đi chợ nổi.' }
];
const KIEU_NHA = ['Nhà Gỗ', 'Villa', 'Cottage', 'Bungalow', 'Studio', 'Home', 'Lodge', 'Nhà Vườn', 'Căn Hộ', 'Farmstay'];
const LOAI_PHONG: [string, number, number][] = [['Phòng đôi', 2, 1], ['Phòng gia đình', 4, 1.6], ['Studio', 3, 1.2], ['Bungalow', 4, 1.7], ['Phòng đơn', 1, 0.7], ['Villa', 8, 3.2]];

/** Đơn mẫu cho homestay sinh thêm: số lượt khách giảm dần theo thứ tự điểm đến để bảng xếp hạng có thứ hạng rõ ràng. */
function donThem(phongTheoDiemDen: number[][], soKhach: number): [number, number, number, number, TrangThaiDon, number][] {
  const soDon = [42, 36, 32, 27, 24, 21, 18, 15, 12, 10, 8, 7, 6, 5, 4];
  const kq: [number, number, number, number, TrangThaiDon, number][] = [];
  phongTheoDiemDen.forEach((ps, di) => {
    if (!ps.length) return;
    for (let i = 0; i < soDon[di]; i++) {
      kq.push([ps[(i * 3 + di) % ps.length], (i * 5 + di) % soKhach, -(3 + ((i * 11 + di * 7) % 165)), 1 + (i % 3), TrangThaiDon.HoanTat, 2]);
    }
    // đơn sắp tới để chủ có việc xử lý
    const sapToi = [TrangThaiDon.ChoXacNhan, TrangThaiDon.DaXacNhan, TrangThaiDon.DaCoc];
    for (let i = 0; i < 3; i++) kq.push([ps[(i * 2 + 1) % ps.length], (di + i * 3 + 1) % soKhach, 4 + i * 6 + (di % 5), 2, sapToi[(i + di) % 3], 2]);
  });
  return kq;
}

const TRA_LOI_CHU = ['Cảm ơn bạn đã lưu trú, rất mong được đón bạn lần sau!', 'Chúng mình rất vui vì bạn hài lòng. Hẹn gặp lại!', 'Cảm ơn góp ý của bạn, chúng mình sẽ cải thiện thêm.',
  'Cảm ơn bạn đã tin tưởng homestay. Chúc bạn những chuyến đi vui vẻ!'];
const TRA_LOI_KHACH = ['Mình cũng thấy vậy, rất đáng ở!', 'Cảm ơn chủ nhà nhiều nhé.', 'Đồng ý, mình cũng định quay lại.', 'Cho mình hỏi cuối tuần còn phòng không ạ?'];

async function taoPhanHoiMau(r: Repositories, khach: string[]): Promise<void> {
  const chuCua = new Map((await r.homestay.dsTatCa()).map(h => [h.maHomestay, h.maChuHomestay]));
  const ds = await r.danhGia.dsGanDay(100000, undefined, true);
  let j = 0;
  for (const x of ds) {
    j++;
    const them = async (ma: string, nd: string, tre: number) => r.phanHoi.them(new PhanHoiDanhGia({ maPhanHoi: await r.ma.tiepTheo('PHD'), maDanhGia: x.danhGia.maDanhGia, maNguoiDung: ma, noiDung: nd,
      ngayTao: new Date(x.danhGia.ngayTao.getTime() + tre * 3600000), daAn: false }));
    if (j % 3 !== 0) await them(chuCua.get(x.maHomestay)!, TRA_LOI_CHU[j % TRA_LOI_CHU.length], 20);
    if (j % 7 === 0) await them(x.danhGia.maKhachHang, TRA_LOI_KHACH[j % 2], 30);
    if (j % 11 === 0) await them(khach[(j + 3) % khach.length], TRA_LOI_KHACH[2 + (j % 2)], 40);
  }
}

async function taoDonDoiTacMau(r: Repositories, khach: string[], admins: { maNguoiDung: string }[]): Promise<void> {
  const ad = admins[0]?.maNguoiDung ?? null;
  const mau: [number, string, string, TrangThaiDonDoiTac, string | null][] = [
    [9, 'Nhà Mây Homestay', 'Đà Lạt', TrangThaiDonDoiTac.ChoDuyet, null],
    [10, 'Biển Lặng Villa', 'Phú Quốc', TrangThaiDonDoiTac.ChoDuyet, null],
    [11, 'Trạm Dừng Chân', 'Hà Giang', TrangThaiDonDoiTac.TuChoi, 'Thông tin tài khoản ngân hàng chưa rõ ràng, vui lòng bổ sung và gửi lại.']
  ];
  for (const [i, ten, tinh, tt, ld] of mau) {
    const xl = tt !== TrangThaiDonDoiTac.ChoDuyet;
    await r.donDoiTac.them(new DonDoiTac({ maDon: await r.ma.tiepTheo('DT'), maNguoiGui: khach[i], tenKinhDoanh: ten, soDienThoaiLienHe: `098${String(i).padStart(2, '0')}12345`,
      diaChiKinhDoanh: `Thành phố ${tinh}`, gioiThieu: `Gia đình mình có vài căn nhà ở ${tinh} muốn cho khách du lịch thuê.`, soTaiKhoanNH: `19${String(i).padStart(2, '0')}0123456`, tenNganHang: 'Techcombank',
      trangThai: tt, lyDoTuChoi: ld, maQuanTriVien: xl ? ad : null, ngayGui: new Date(Date.now() - (i - 7) * 86400000), ngayXuLy: xl ? new Date() : null }));
  }
}
