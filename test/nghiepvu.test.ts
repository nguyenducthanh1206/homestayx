import { } from '../src/dal/anhThat.js';
import { crc16, taoChuoiVietQr, timNganHang } from '../src/util/vietqr.js';
import { laAnhCoSan } from '../src/util/media.js';
import * as chatbotAi from '../src/bll/chatbotAi.js';
import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Container, taoContainer } from '../src/config/container.js';
import { taoApp } from '../src/ui/app.js';
import { TrangThaiDon, TrangThaiDonDoiTac } from '../src/domain/enums.js';
import { congNgay, homNay } from '../src/util/ngay.js';
import { KhachHang } from '../src/domain/nguoiDung.js';

let c: Container;
let khach1: KhachHang, khach2: KhachHang;
let chu1 = ''; let admin = ''; // mã người dùng
const hn = homNay();
const sau = (n: number) => congNgay(hn, n);

beforeAll(async () => {
  c = await taoContainer({ sqliteFile: ':memory:', napMau: true, uploadDir: path.join(os.tmpdir(), `hx-test-${process.pid}`) });
  const r = c.uow.doc();
  khach1 = (await r.nguoiDung.timTheoEmail('khach1@homestayx.vn')) as KhachHang;
  khach2 = (await r.nguoiDung.timTheoEmail('khach2@homestayx.vn')) as KhachHang;
  chu1 = (await r.nguoiDung.timTheoEmail('chu1@homestayx.vn'))!.maNguoiDung;
  admin = (await r.nguoiDung.timTheoEmail('admin@homestayx.vn'))!.maNguoiDung;
});

// Phòng PH0003 (Hội An, 2 khách) thuộc chủ 1; chọn các khoảng ngày xa để không đụng dữ liệu mẫu
const PH = 'PH0003';
async function chuCuaPhong(maPhong: string): Promise<string> {
  const r = c.uow.doc(); const p = (await r.phong.timTheoMa(maPhong))!;
  return (await r.homestay.timTheoMa(p.maHomestay))!.maChuHomestay;
}
async function datVaCoc(maKhach: string, nhan: string, tra: string, phong = PH) {
  const don = await c.datPhong.taoDon(maKhach, { maPhong: phong, ngayNhan: nhan, ngayTra: tra, soKhach: 1 });
  await c.xuLyDon.xacNhan(await chuCuaPhong(phong), don.maDon);
  const gd = await c.thanhToan.baoDaChuyenKhoan(maKhach, don.maDon, 'THAMCHIEU');
  await c.xuLyDon.xacNhanChuyenKhoan(await chuCuaPhong(phong), gd.maGiaoDich, true);
  return don.maDon;
}

describe('TimKiemPhong (FR1)', () => {
  it('chỉ trả phòng còn trống, đủ sức chứa', async () => {
    const { ketQua } = await c.timKiemPhong.timKiem({ ngayNhan: sau(60), ngayTra: sau(62), soKhach: 6 });
    expect(ketQua.length).toBeGreaterThan(0);
    expect(ketQua.every(k => k.phong.sucChua >= 6)).toBe(true);
  });
  it('báo lỗi khi ngày trả không sau ngày nhận (RBTV01)', async () => {
    await expect(c.timKiemPhong.timKiem({ ngayNhan: sau(5), ngayTra: sau(5) })).rejects.toThrow(/sau ngày nhận/);
    await expect(c.timKiemPhong.timKiem({ ngayNhan: sau(-1), ngayTra: sau(2) })).rejects.toThrow(/trước ngày hôm nay/);
  });
  it('tìm theo địa điểm không dấu', async () => {
    const { ketQua } = await c.timKiemPhong.timKiem({ diaDiem: 'da lat' });
    expect(ketQua.length).toBeGreaterThanOrEqual(10);
    expect(ketQua.every(k => k.homestay.tinhThanh === 'Đà Lạt')).toBe(true);
  });
});

describe('DatPhong (BR1, BR2, BR4)', () => {
  it('tính tổng tiền theo từng đêm và cọc 30%', async () => {
    // tìm một thứ Sáu để có đêm cuối tuần (800k/650k cho phòng PH0001)
    let t = sau(100); while (new Date(t + 'T00:00:00Z').getUTCDay() !== 5) t = congNgay(t, 1);
    const don = await c.datPhong.taoDon(khach1.maNguoiDung, { maPhong: 'PH0001', ngayNhan: t, ngayTra: congNgay(t, 3), soKhach: 2 });
    expect(don.tongTien).toBe(800000 + 800000 + 650000); // T6, T7 = cuối tuần; CN = ngày thường
    expect(don.tienCoc).toBe(Math.round(don.tongTien * 0.3));
    expect(don.trangThai).toBe(TrangThaiDon.ChoXacNhan);
  });
  it('không cho đặt trùng khoảng ngày đã có đơn (BR1)', async () => {
    await c.datPhong.taoDon(khach1.maNguoiDung, { maPhong: PH, ngayNhan: sau(200), ngayTra: sau(203), soKhach: 2 });
    await expect(c.datPhong.taoDon(khach2.maNguoiDung, { maPhong: PH, ngayNhan: sau(202), ngayTra: sau(205), soKhach: 2 })).rejects.toThrow(/đã có người đặt/);
    // ngày liền kề (trả phòng = nhận phòng của đơn sau) vẫn đặt được
    await c.datPhong.taoDon(khach2.maNguoiDung, { maPhong: PH, ngayNhan: sau(203), ngayTra: sau(205), soKhach: 2 });
  });
  it('hai yêu cầu đồng thời cho cùng phòng chỉ một yêu cầu thành công', async () => {
    const kq = await Promise.allSettled([khach1, khach2, khach1, khach2].map(k =>
      c.datPhong.taoDon(k.maNguoiDung, { maPhong: PH, ngayNhan: sau(300), ngayTra: sau(302), soKhach: 2 })));
    expect(kq.filter(x => x.status === 'fulfilled').length).toBe(1);
  });
  it('từ chối khi vượt sức chứa (RBTV03)', async () => {
    await expect(c.datPhong.taoDon(khach1.maNguoiDung, { maPhong: PH, ngayNhan: sau(400), ngayTra: sau(401), soKhach: 3 })).rejects.toThrow(/vượt sức chứa/);
  });
});

describe('Vòng đời đơn, thanh toán và hủy (BR2, BR3, BR5)', () => {
  it('chỉ đặt cọc được sau khi chủ xác nhận (BR2)', async () => {
    const don = await c.datPhong.taoDon(khach1.maNguoiDung, { maPhong: PH, ngayNhan: sau(500), ngayTra: sau(501), soKhach: 1 });
    await expect(c.thanhToan.baoDaChuyenKhoan(khach1.maNguoiDung, don.maDon)).rejects.toThrow(/xác nhận/);
  });
  it('thanh toán thành công -> Đã cọc, lịch chuyển Đã đặt; xử lý lặp lại không trùng giao dịch', async () => {
    const ma = await datVaCoc(khach1.maNguoiDung, sau(520), sau(522));
    const ct = await c.theoDoi.chiTiet(khach1.maNguoiDung, ma);
    expect(ct.don.trangThai).toBe(TrangThaiDon.DaCoc);
    expect(ct.daThanhToan).toBe(ct.don.tienCoc);
    const lich = await c.uow.doc().lichPhong.dsTheoDon(ma);
    expect(lich.map(l => l.trangThai)).toEqual(['DaDat', 'DaDat']);
    expect(ct.lichSu.map(l => l.trangThaiMoi)).toEqual(['ChoXacNhan', 'DaXacNhan', 'DaCoc_DaThanhToan']);
  });
  it('chuyển khoản: QR đúng chuẩn, báo trùng bị chặn, chủ từ chối thì khách báo lại được', async () => {
    const don = await c.datPhong.taoDon(khach2.maNguoiDung, { maPhong: PH, ngayNhan: sau(530), ngayTra: sau(531), soKhach: 1 });
    await c.xuLyDon.xacNhan(chu1, don.maDon);
    const ck = await c.thanhToan.thongTinChuyenKhoan(khach2.maNguoiDung, don.maDon);
    expect(ck.anhQr).toMatch(/^data:image\/png;base64,/); expect(ck.noiDung).toBe(`HX ${don.maDon}`); expect([ck.soTaiKhoan, ck.nganHang]).toEqual(['105876464122', 'VietinBank']); expect(ck.dangDoiSoat).toBe(false);
    await expect(c.thanhToan.thongTinChuyenKhoan(khach1.maNguoiDung, don.maDon)).rejects.toThrow();
    const gd = await c.thanhToan.baoDaChuyenKhoan(khach2.maNguoiDung, don.maDon);
    expect(gd.maThamChieu).toBe(`HX ${don.maDon}`);
    expect((await c.thanhToan.thongTinChuyenKhoan(khach2.maNguoiDung, don.maDon)).dangDoiSoat).toBe(true);
    await expect(c.thanhToan.baoDaChuyenKhoan(khach2.maNguoiDung, don.maDon)).rejects.toThrow(/đối chiếu/);
    await c.xuLyDon.xacNhanChuyenKhoan(chu1, gd.maGiaoDich, false);
    await expect(c.thanhToan.baoDaChuyenKhoan(khach2.maNguoiDung, don.maDon)).resolves.toBeDefined();
  });
  it('VietQR: CRC16 chuẩn, chuỗi hợp lệ, nhận diện ngân hàng', () => {
    expect(crc16('123456789')).toBe('29B1');
    const q = taoChuoiVietQr({ bin: '970436', soTaiKhoan: '0123456789', soTien: 123000, noiDung: 'HX DDP0001' });
    expect(q.startsWith('000201010212')).toBe(true); expect(q).toContain('0010A000000727'); expect(q).toContain('QRIBFTTA'); expect(q).toContain('5406123000'); expect(q).toContain('5303704');
    expect(crc16(q.slice(0, -4))).toBe(q.slice(-4));
    expect(timNganHang('Ngân hàng Vietcombank')?.bin).toBe('970436'); expect(timNganHang('ViettinBank')?.bin).toBe('970415'); expect(timNganHang('MB')?.ma).toBe('MB'); expect(timNganHang('Ngân hàng lạ')).toBeNull(); expect(timNganHang(null)).toBeNull();
  });
  it.each([[10, 100, 'PH0008'], [5, 50, 'PH0009'], [2, 0, 'PH0012']])('hủy trước %i ngày hoàn %i%% cọc (BR3)', async (soNgay, tyLe, phong) => {
    const ma = await datVaCoc(khach1.maNguoiDung, sau(soNgay), sau(soNgay + 1), phong);
    const ct0 = await c.theoDoi.chiTiet(khach1.maNguoiDung, ma);
    const xem = await c.huyDoi.xemTruocHuy(khach1.maNguoiDung, ma);
    expect(xem.tyLeHoan).toBe(tyLe);
    const kq = await c.huyDoi.huyDon(khach1.maNguoiDung, ma, 'Đổi kế hoạch');
    expect(kq.soTienHoan).toBe(Math.round(ct0.don.tienCoc * tyLe / 100));
    const ct = await c.theoDoi.chiTiet(khach1.maNguoiDung, ma);
    expect(ct.don.trangThai).toBe(TrangThaiDon.DaHuy);
    expect((await c.uow.doc().lichPhong.dsTheoDon(ma)).length).toBe(0); // phòng đã mở bán lại
    const tim = await c.timKiemPhong.timKiem({ ngayNhan: sau(soNgay), ngayTra: sau(soNgay + 1) });
    expect(tim.ketQua.some(k => k.phong.maPhong === phong)).toBe(true);
  });
  it('hủy đơn chưa đặt cọc không phát sinh hoàn tiền', async () => {
    const don = await c.datPhong.taoDon(khach2.maNguoiDung, { maPhong: PH, ngayNhan: sau(700), ngayTra: sau(701), soKhach: 1 });
    const kq = await c.huyDoi.huyDon(khach2.maNguoiDung, don.maDon);
    expect(kq.soTienHoan).toBe(0);
  });
  it('không hủy được đơn của người khác, không chuyển trạng thái sai (RBTV07)', async () => {
    const don = await c.datPhong.taoDon(khach1.maNguoiDung, { maPhong: PH, ngayNhan: sau(710), ngayTra: sau(711), soKhach: 1 });
    await expect(c.huyDoi.huyDon(khach2.maNguoiDung, don.maDon)).rejects.toThrow(/không có quyền/);
    await expect(c.xuLyDon.hoanTat(chu1, don.maDon)).rejects.toThrow(/Không thể chuyển/);
    await expect(c.xuLyDon.nhanPhong(chu1, don.maDon)).rejects.toThrow(/đã đặt cọc/);
  });
  it('chủ khác không xử lý được đơn của chủ này', async () => {
    const don = await c.datPhong.taoDon(khach1.maNguoiDung, { maPhong: PH, ngayNhan: sau(720), ngayTra: sau(721), soKhach: 1 });
    const chu2 = (await c.uow.doc().nguoiDung.timTheoEmail('chu2@homestayx.vn'))!.maNguoiDung;
    await expect(c.xuLyDon.xacNhan(chu2, don.maDon)).rejects.toThrow(/không có quyền/);
  });
  it('đổi ngày: giải phóng lịch cũ, tính lại tiền; đổi sang ngày đã kín thì giữ nguyên lịch cũ', async () => {
    const ma = await datVaCoc(khach1.maNguoiDung, sau(800), sau(802));
    await expect(c.huyDoi.doiDon(khach1.maNguoiDung, ma, { ngayNhan: sau(200), ngayTra: sau(201), soKhach: 1 })).rejects.toThrow(/đã có người đặt/);
    expect((await c.uow.doc().lichPhong.dsTheoDon(ma)).length).toBe(2);
    const cocDa = (await c.uow.doc().donDatPhong.timTheoMa(ma))!.tienCoc;
    // đã cọc: kéo dài làm tăng cọc yêu cầu -> bị từ chối, đơn và lịch giữ nguyên
    await expect(c.huyDoi.doiDon(khach1.maNguoiDung, ma, { ngayNhan: sau(810), ngayTra: sau(813), soKhach: 2 })).rejects.toThrow(/tiền cọc/);
    expect((await c.uow.doc().lichPhong.dsTheoDon(ma)).length).toBe(2);
    // rút ngắn thì được, tiền cọc đã thu được giữ nguyên
    const moi = await c.huyDoi.doiDon(khach1.maNguoiDung, ma, { ngayNhan: sau(810), ngayTra: sau(811), soKhach: 2 });
    expect(moi.soDem()).toBe(1); expect(moi.tienCoc).toBe(cocDa);
    const lich = await c.uow.doc().lichPhong.dsTheoDon(ma);
    expect(lich.map(l => l.ngay)).toEqual([sau(810)]);
    expect(lich.every(l => l.trangThai === 'DaDat')).toBe(true);
  });
  it('đơn chưa cọc đổi ngày thì cọc tính lại; đơn đang chờ đối soát chuyển khoản thì chưa đổi được', async () => {
    const don = await c.datPhong.taoDon(khach1.maNguoiDung, { maPhong: PH, ngayNhan: sau(830), ngayTra: sau(831), soKhach: 1 });
    await c.xuLyDon.xacNhan(await chuCuaPhong(PH), don.maDon);
    const moi = await c.huyDoi.doiDon(khach1.maNguoiDung, don.maDon, { ngayNhan: sau(830), ngayTra: sau(833), soKhach: 1 });
    expect(moi.tienCoc).toBeGreaterThan(don.tienCoc);
    await c.thanhToan.baoDaChuyenKhoan(khach1.maNguoiDung, don.maDon);
    await expect(c.huyDoi.doiDon(khach1.maNguoiDung, don.maDon, { ngayNhan: sau(830), ngayTra: sau(832), soKhach: 1 })).rejects.toThrow(/đối chiếu/);
  });
  it('khách không đến: giữ cọc, mở bán lại phòng (BR5)', async () => {
    const ma = await datVaCoc(khach2.maNguoiDung, sau(0), sau(1), 'PH0005');
    await c.xuLyDon.danhDauKhongDen(await chuCuaPhong('PH0005'), ma, 'Không liên lạc được');
    const ct = await c.theoDoi.chiTiet(khach2.maNguoiDung, ma);
    expect(ct.don.trangThai).toBe(TrangThaiDon.DaHuy);
    expect(ct.giaoDich.some(g => g.loaiGiaoDich === 'HoanTien')).toBe(false);
  });
  it('nhận phòng -> thu phần còn lại -> hoàn tất', async () => {
    const ma = await datVaCoc(khach1.maNguoiDung, sau(0), sau(2), 'PH0010');
    const chu = await chuCuaPhong('PH0010');
    await c.xuLyDon.nhanPhong(chu, ma);
    const ct = await c.theoDoi.chiTiet(khach1.maNguoiDung, ma);
    expect(ct.conLai).toBe(0);
    await c.xuLyDon.hoanTat(chu, ma);
    expect((await c.theoDoi.chiTiet(khach1.maNguoiDung, ma)).don.trangThai).toBe(TrangThaiDon.HoanTat);
  });
});

describe('QuanLyPhong (FR2, BR1)', () => {
  it('khóa thủ công bị từ chối nếu ngày đã có đơn; khách không còn thấy phòng khi bị khóa', async () => {
    await expect(c.quanLyPhong.khoaLich(chu1, PH, sau(200), sau(200), 'x')).rejects.toThrow(/đã có đơn/);
    await c.quanLyPhong.khoaLich(chu1, 'PH0004', sau(900), sau(902), 'Sửa nhà');
    const { ketQua } = await c.timKiemPhong.timKiem({ ngayNhan: sau(901), ngayTra: sau(903) });
    expect(ketQua.some(k => k.phong.maPhong === 'PH0004')).toBe(false);
    await c.quanLyPhong.moKhoaLich(chu1, 'PH0004', sau(900), sau(902));
    expect((await c.timKiemPhong.timKiem({ ngayNhan: sau(901), ngayTra: sau(903) })).ketQua.some(k => k.phong.maPhong === 'PH0004')).toBe(true);
  });
  it('thay đổi giá có hiệu lực ngay với khách', async () => {
    const x = await c.quanLyPhong.layPhong(chu1, 'PH0002');
    const bg = x.bangGia.map(b => ({ loaiNgay: b.loaiNgay, giaTien: b.loaiNgay === 'NgayThuong' ? 1 : b.giaTien, ngayApDungTu: b.ngayApDungTu ?? undefined, ngayApDungDen: b.ngayApDungDen ?? undefined }));
    await expect(c.quanLyPhong.capNhatPhong(chu1, 'PH0002', { ...x.phong, danhSachAnh: '', sucChua: 4, bangGia: bg.map(b => ({ ...b, giaTien: 0 })) } as any)).rejects.toThrow(/lớn hơn 0/);
    await c.quanLyPhong.capNhatPhong(chu1, 'PH0002', { ...x.phong, danhSachAnh: '', bangGia: bg } as any);
    const bao = await c.timKiemPhong.baoGia('PH0002', sau(950), sau(951));
    expect(bao.tongTien).toBeGreaterThan(0);
  });
  it('chính sách hủy phải liên tục, không chồng lấn', async () => {
    await expect(c.quanLyPhong.capNhatChinhSachHuy(chu1, 'HS0001', [{ soNgayToiThieu: 0, soNgayToiDa: 5, tyLeHoan: 0 }, { soNgayToiThieu: 3, soNgayToiDa: null, tyLeHoan: 100 }])).rejects.toThrow(/chồng lấn/);
    await expect(c.quanLyPhong.capNhatChinhSachHuy(chu1, 'HS0001', [{ soNgayToiThieu: 0, soNgayToiDa: 2, tyLeHoan: 0 }, { soNgayToiThieu: 3, soNgayToiDa: null, tyLeHoan: 150 }])).rejects.toThrow(/0 đến 100/);
  });
});

describe('Báo cáo (FR9)', () => {
  it('báo cáo tháng: doanh thu khớp giao dịch, tháng trống bằng 0', async () => {
    const hs = await c.baoCao.homestayCuaNguoi((await c.uow.doc().nguoiDung.timTheoMa(chu1))!);
    expect(hs.length).toBe(4);
    const nguoi = (await c.uow.doc().nguoiDung.timTheoMa(chu1))!;
    const trong = await c.baoCao.baoCao(nguoi, 1, 2030);
    expect(trong.doanhThu).toBe(0); expect(trong.tyLeLapDay).toBe(0);
    const thang = Number(hn.slice(5, 7)); const nam = Number(hn.slice(0, 4));
    const bc = await c.baoCao.baoCao(nguoi, thang, nam);
    expect(bc.doanhThu).toBe(bc.tongThu - bc.tongHoan);
    expect(bc.tyLeLapDay).toBeGreaterThanOrEqual(0); expect(bc.tyLeLapDay).toBeLessThanOrEqual(100);
    await expect(c.baoCao.baoCao(nguoi, 13, 2026)).rejects.toThrow(/không hợp lệ/);
  });
});

describe('Giao diện web: xác thực, phân quyền, CSRF (NFR2)', () => {
  const layToken = (html: string) => /name="_csrf" value="([a-f0-9]+)"/.exec(html)![1];
  async function dangNhap(email: string, mk: string) {
    const app = taoApp(c); const ag = request.agent(app);
    const t = layToken((await ag.get('/dang-nhap')).text);
    const r = await ag.post('/dang-nhap').type('form').send({ _csrf: t, email, matKhau: mk });
    return { ag, r };
  }
  it('trang công khai hiển thị tiếng Việt có dấu', async () => {
    const r = await request(taoApp(c)).get('/');
    expect(r.status).toBe(200); expect(r.text).toContain('Các điểm đến có Homestay nổi bật'); expect(r.text).toContain('Các Homestay nổi bật ở Vũng Tàu');
    const tieuDe = [...r.text.matchAll(/Các Homestay nổi bật ở ([^<]+)</g)].map(m => m[1]);
    expect(tieuDe.length).toBeGreaterThanOrEqual(3); expect(tieuDe.length).toBeLessThanOrEqual(5); expect(tieuDe[0]).toBe('Vũng Tàu');
    expect(r.text).not.toMatch(/class="nav-link[^"]*" href="\/phong"/); expect(r.text).not.toContain('Nhóm 9'); expect(r.text).not.toContain('iểu luận');
  });
  it('đăng nhập sai bị từ chối; đúng thì chuyển hướng theo vai trò', async () => {
    expect((await dangNhap('khach1@homestayx.vn', 'sai')).r.status).toBe(400);
    const { r } = await dangNhap('chu1@homestayx.vn', 'Chu@12345');
    expect(r.status).toBe(302); expect(r.headers.location).toBe('/chu');
  });
  it('POST không có CSRF token bị chặn', async () => {
    const r = await request(taoApp(c)).post('/dang-nhap').type('form').send({ email: 'a@b.c', matKhau: 'x' });
    expect(r.status).toBe(403);
  });
  it('khách không vào được trang của chủ/quản trị; chưa đăng nhập bị chuyển tới đăng nhập', async () => {
    const { ag } = await dangNhap('khach1@homestayx.vn', 'Khach@12345');
    expect((await ag.get('/chu/don')).status).toBe(403);
    expect((await ag.get('/admin')).status).toBe(403);
    expect((await ag.get('/chu')).status).toBe(403);
    expect((await ag.get('/khieu-nai')).status).toBe(404);
    expect((await ag.get('/don-cua-toi')).status).toBe(200);
    const r = await request(taoApp(c)).get('/don-cua-toi');
    expect(r.status).toBe(302); expect(r.headers.location).toBe('/dang-nhap');
  });
  it('khách không xem được đơn của khách khác', async () => {
    const donK2 = (await c.uow.doc().donDatPhong.dsTheoKhach(khach2.maNguoiDung))[0];
    const { ag } = await dangNhap('khach1@homestayx.vn', 'Khach@12345');
    expect((await ag.get(`/don/${donK2.maDon}`)).status).toBe(403);
  });
  it('luồng đặt phòng qua giao diện', async () => {
    const { ag } = await dangNhap('khach3@homestayx.vn', 'Khach@12345');
    const t = layToken((await ag.get('/phong/PH0011?ngayNhan=' + sau(1000) + '&ngayTra=' + sau(1001))).text);
    const r = await ag.post('/dat-phong').type('form').send({ _csrf: t, maPhong: 'PH0011', ngayNhan: sau(1000), ngayTra: sau(1001), soKhach: 2 });
    expect(r.status).toBe(302); expect(r.headers.location).toMatch(/^\/don\/DDP\d+$/);
    const ct = await ag.get(r.headers.location);
    expect(ct.text).toContain('Chờ xác nhận');
  });
  it('báo giá JSON trả lỗi nghiệp vụ thay vì 500', async () => {
    const r = await request(taoApp(c)).get(`/phong/PH0001/bao-gia?ngayNhan=${sau(5)}&ngayTra=${sau(4)}`);
    expect(r.status).toBe(200); expect(r.body.loi).toMatch(/sau ngày nhận/);
  });
});

describe('Trang bìa, homestay, cài đặt ngôn ngữ/tiền tệ', () => {
  it('khu vực nổi bật xếp theo lượt khách, tối đa 5, cập nhật khi dữ liệu thay đổi', async () => {
    const kv = await c.khamPha.khuVucNoiBat(5, 12);
    expect(kv.length).toBeLessThanOrEqual(5);
    const luot = kv.map(k => k.diemDen.luotKhach);
    expect([...luot].sort((a, b) => b - a)).toEqual(luot); expect(luot.every(n => n > 0)).toBe(true);
    for (const k of kv) for (const h of k.homestay) expect(h.homestay.tinhThanh).toBe(k.diemDen.tinhThanh);
    const top = kv[0].diemDen.tinhThanh;
    const dem = await c.uow.doc().donDatPhong.demLuotKhachTheoTinh();
    expect(dem.get(top)).toBe(luot[0]);
  });
  it('trang homestay có phòng và đánh giá; mã sai trả 404; trang tĩnh hoạt động', async () => {
    const hs = (await c.uow.doc().homestay.dsTatCa()).find(h => h.tenHomestay === 'Biển Xanh Villa')!;
    const r = await request(taoApp(c)).get(`/homestay/${hs.maHomestay}`);
    expect(r.status).toBe(200); expect(r.text).toContain('Đánh giá của khách'); expect(r.text).toContain('Phòng Sóng Vỗ');
    expect((await request(taoApp(c)).get('/homestay/HS9999')).status).toBe(404);
    expect((await request(taoApp(c)).get('/trang/chinh-sach-huy')).text).toContain('hoàn 100%');
    expect((await request(taoApp(c)).get('/trang/khong-co')).status).toBe(404);
  });
  it('đổi ngôn ngữ và tiền tệ lưu theo phiên, cần CSRF', async () => {
    const app = taoApp(c); const ag = request.agent(app);
    const trang = await ag.get('/');
    const token = /name="_csrf" value="([^"]+)"/.exec(trang.text)![1];
    expect((await ag.post('/cai-dat').type('form').send({ tienTe: 'USD' })).status).toBe(403);
    await ag.post('/cai-dat').type('form').send({ _csrf: token, tienTe: 'USD', ngonNgu: 'en' });
    const en = await ag.get('/');
    expect(en.text).toContain('Find the homestay that suits you'); expect(en.text).toMatch(/\$\d+/); expect(en.text).not.toContain('Tìm homestay lý tưởng với bạn</p>');
  });
});

describe('Đánh giá và khám phá (UC bổ sung)', () => {
  it('điểm đến nổi bật xếp theo số homestay, homestay nổi bật kèm điểm và số đánh giá', async () => {
    const dd = await c.khamPha.diemDenNoiBat();
    expect(dd[0].tinhThanh).toBe('Vũng Tàu'); expect(dd.length).toBe(15); expect(dd.every(d => d.soHomestay === 10)).toBe(true);
    expect(dd.map(d => d.luotKhach)).toEqual([...dd.map(d => d.luotKhach)].sort((a, b) => b - a)); expect(dd[0].slug).toBe('vung-tau');
    const hs = await c.khamPha.homestayNoiBat('Vũng Tàu', 8);
    expect(hs.length).toBe(8);
    for (const h of hs) { expect(h.homestay.tinhThanh).toBe('Vũng Tàu'); expect(h.giaTu).toBeGreaterThan(0); }
    const diem = hs.map(h => h.diemTb ?? 0);
    expect([...diem].sort((a, b) => b - a)).toEqual(diem);
    await expect(c.khamPha.chiTietHomestay('HS9999')).rejects.toThrow(/không tìm thấy/i);
  });
  it('chỉ đánh giá được đơn hoàn tất của chính mình, mỗi đơn một lần, điểm 1-10', async () => {
    const r = c.uow.doc();
    const donCho = (await r.donDatPhong.dsTatCa()).find(d => d.trangThai === 'ChoXacNhan')!;
    await expect(c.danhGia.guiDanhGia(donCho.maKhachHang, donCho.maDon, 9)).rejects.toThrow(/hoàn tất/);
    const hoanTat = (await r.donDatPhong.dsTatCa()).filter(d => d.trangThai === 'HoanTat');
    let chua; for (const d of hoanTat) if (!(await r.danhGia.timTheoDon(d.maDon))) { chua = d; break; }
    expect(chua).toBeTruthy();
    await expect(c.danhGia.guiDanhGia(chua!.maKhachHang, chua!.maDon, 11)).rejects.toThrow(/1 đến 10/);
    const khac = (await r.nguoiDung.timTheoEmail('khach5@homestayx.vn'))!.maNguoiDung === chua!.maKhachHang ? 'khach4@homestayx.vn' : 'khach5@homestayx.vn';
    await expect(c.danhGia.guiDanhGia((await r.nguoiDung.timTheoEmail(khac))!.maNguoiDung, chua!.maDon, 9)).rejects.toThrow(/của mình/);
    const g = await c.danhGia.guiDanhGia(chua!.maKhachHang, chua!.maDon, 9, ' Rất tốt ');
    expect(g.nhanXet).toBe('Rất tốt');
    await expect(c.danhGia.guiDanhGia(chua!.maKhachHang, chua!.maDon, 8)).rejects.toThrow(/đã được đánh giá/);
  });
});

describe('Đăng ký tài khoản', () => {
  it('đăng ký luôn tạo tài khoản khách, bỏ qua vai trò do client gửi; không còn trang đăng ký chủ', async () => {
    const app = taoApp(c); const ag = request.agent(app);
    const form = await ag.get('/dang-ky'); expect(form.text).not.toContain('Chủ homestay'); expect(form.text).not.toContain('name="vaiTro"');
    const token = /name="_csrf" value="([^"]+)"/.exec(form.text)![1];
    const du = { _csrf: token, hoTen: 'Lê Minh Châu', email: 'chau@example.com', soDienThoai: '0912345678', matKhau: 'Matkhau@123', nhapLaiMatKhau: 'Matkhau@123', vaiTro: 'ChuHomestay' };
    expect((await ag.post('/dang-ky').type('form').send(du)).status).toBe(302);
    expect((await c.uow.doc().nguoiDung.timTheoEmail('chau@example.com'))!.vaiTro).toBe('KhachHang');
    expect((await ag.get('/dang-ky-chu-homestay')).status).toBe(404);
  });
});

describe('Đối tác, phản hồi đánh giá, thống kê (UC bổ sung)', () => {
  const khachMoi = async () => (await c.uow.doc().nguoiDung.timTheoEmail('khach8@homestayx.vn')) as KhachHang;
  const form = { tenKinhDoanh: 'Nhà Thử Nghiệm', soDienThoaiLienHe: '0912345678', diaChiKinhDoanh: '1 Đường A, Đà Lạt', gioiThieu: '', soTaiKhoanNH: '123456789', tenNganHang: 'ACB' };
  it('15 điểm đến, mỗi nơi 10 homestay, mỗi homestay có chủ và một chủ có nhiều homestay', async () => {
    const hs = await c.uow.doc().homestay.dsTatCa();
    expect(hs.length).toBe(150);
    const theoChu = new Map<string, number>(); for (const h of hs) theoChu.set(h.maChuHomestay, (theoChu.get(h.maChuHomestay) ?? 0) + 1);
    expect(theoChu.size).toBeGreaterThan(10); expect(Math.max(...theoChu.values())).toBeGreaterThan(5);
  });
  it('khách gửi đơn đối tác; chủ không gửi được; không gửi trùng; quản trị duyệt thì thành chủ homestay', async () => {
    const k = await khachMoi(); const ad = (await c.uow.doc().nguoiDung.timTheoMa(admin))!;
    await expect(c.doiTac.guiDon(k, { ...form, soTaiKhoanNH: 'abc' })).rejects.toThrow(/chữ số/);
    const chu = (await c.uow.doc().nguoiDung.timTheoMa(chu1))!;
    await expect(c.doiTac.guiDon(chu, form)).rejects.toThrow(/khách hàng/);
    const d = await c.doiTac.guiDon(k, form);
    await expect(c.doiTac.guiDon(k, form)).rejects.toThrow(/đang chờ duyệt/);
    await expect(c.doiTac.xuLy(k, d.maDon, 'duyet')).rejects.toThrow(/quyền/);
    await expect(c.doiTac.xuLy(ad, d.maDon, 'tu-choi', '')).rejects.toThrow(/lý do/);
    await c.doiTac.xuLy(ad, d.maDon, 'duyet');
    expect((await c.uow.doc().nguoiDung.timTheoMa(k.maNguoiDung))!.vaiTro).toBe('ChuHomestay');
    await expect(c.doiTac.xuLy(ad, d.maDon, 'duyet')).rejects.toThrow(/đã được xử lý/);
    expect((await c.doiTac.donCuaToi(k.maNguoiDung))[0].trangThai).toBe(TrangThaiDonDoiTac.DaDuyet);
    expect((await c.thongBao.xemThongBao(k.maNguoiDung)).some(t => t.tieuDe.includes('đã được duyệt'))).toBe(true);
  });
  it('đơn bị từ chối có lý do và khách gửi lại được', async () => {
    const k = (await c.uow.doc().nguoiDung.timTheoEmail('khach9@homestayx.vn')) as KhachHang; const ad = (await c.uow.doc().nguoiDung.timTheoMa(admin))!;
    const d = await c.doiTac.guiDon(k, form);
    const x = await c.doiTac.xuLy(ad, d.maDon, 'tu-choi', 'Thiếu thông tin');
    expect(x.trangThai).toBe(TrangThaiDonDoiTac.TuChoi); expect(x.lyDoTuChoi).toBe('Thiếu thông tin');
    expect((await c.doiTac.guiDon(k, form)).trangThai).toBe(TrangThaiDonDoiTac.ChoDuyet);
  });
  it('ai đăng nhập cũng phản hồi được đánh giá; thông báo cho tác giả và chủ; quản trị ẩn thì biến mất khỏi trang', async () => {
    const r = c.uow.doc();
    const dg = (await r.danhGia.dsGanDay(1, undefined))[0];
    const chuMa = (await r.homestay.timTheoMa(dg.maHomestay))!.maChuHomestay;
    const chu = (await r.nguoiDung.timTheoMa(chuMa))!; const ad = (await r.nguoiDung.timTheoMa(admin))!;
    const nguoiLa = (await r.nguoiDung.timTheoEmail('khach12@homestayx.vn'))!;
    await expect(c.danhGia.guiPhanHoi(chu, dg.danhGia.maDanhGia, '   ')).rejects.toThrow(/không được để trống/);
    const ph = await c.danhGia.guiPhanHoi(nguoiLa, dg.danhGia.maDanhGia, 'Cho mình hỏi giá cuối tuần?');
    await c.danhGia.guiPhanHoi(chu, dg.danhGia.maDanhGia, 'Cảm ơn bạn!');
    expect((await c.thongBao.xemThongBao(dg.danhGia.maKhachHang)).some(t => t.tieuDe === 'Có phản hồi mới')).toBe(true);
    const trang = await request(taoApp(c)).get(`/homestay/${dg.maHomestay}`);
    expect(trang.text).toContain('Cho mình hỏi giá cuối tuần?'); expect(trang.text).toContain('Chủ homestay</span>');
    await expect(c.danhGia.kiemDuyet(chu, 'phan-hoi', ph.maPhanHoi, true)).rejects.toThrow(/quyền/);
    await c.danhGia.kiemDuyet(ad, 'phan-hoi', ph.maPhanHoi, true);
    expect((await request(taoApp(c)).get(`/homestay/${dg.maHomestay}`)).text).not.toContain('Cho mình hỏi giá cuối tuần?');
    await c.danhGia.kiemDuyet(ad, 'danh-gia', dg.danhGia.maDanhGia, true);
    expect(await r.danhGia.demTheoHomestay(dg.maHomestay)).toBe((await c.uow.doc().danhGia.thongKeTheoHomestay()).get(dg.maHomestay)?.soDanhGia ?? 0);
  });
  it('thống kê: chủ chỉ thấy homestay của mình; quản trị thấy toàn nền tảng; chủ không xem được trang quản trị', async () => {
    const r = c.uow.doc(); const chu = (await r.nguoiDung.timTheoMa(chu1))!; const ad = (await r.nguoiDung.timTheoMa(admin))!;
    const tqChu = await c.thongKe.tongQuanChu(chu);
    expect(tqChu.dong.every(d => d.homestay.maChuHomestay === chu1)).toBe(true); expect(tqChu.chuoi.length).toBe(6);
    await expect(c.thongKe.tongQuanChu(ad)).rejects.toThrow(/quyền/);
    await expect(c.thongKe.tongQuanNenTang(chu)).rejects.toThrow(/quyền/);
    const tq = await c.thongKe.tongQuanNenTang(ad);
    expect(tq.soHomestay).toBe(150); expect(tq.diemDen.length).toBe(15); expect(tq.chu.length).toBeGreaterThan(10);
    expect(tq.chu.reduce((a, x) => a + x.soHomestay, 0)).toBe(150);
  });
  it('trang quản trị và trang chủ homestay hiển thị qua giao diện đúng vai trò', async () => {
    const dn = async (email: string, mk: string) => {
      const ag = request.agent(taoApp(c)); const t = /name="_csrf" value="([a-f0-9]+)"/.exec((await ag.get('/dang-nhap')).text)![1];
      await ag.post('/dang-nhap').type('form').send({ _csrf: t, email, matKhau: mk }); return ag;
    };
    const ad = await dn('admin@homestayx.vn', 'Admin@123');
    for (const u of ['/admin', '/admin/chu', '/admin/doi-tac', '/admin/danh-gia']) expect((await ad.get(u)).status).toBe(200);
    expect((await ad.get('/admin')).text).toContain('Tổng quan nền tảng');
    const ch = await dn('chu1@homestayx.vn', 'Chu@12345');
    expect((await ch.get('/chu')).text).toContain('Tổng quan kinh doanh'); expect((await ch.get('/admin')).status).toBe(403);
    const doiTac = await request(taoApp(c)).get('/doi-tac'); expect(doiTac.status).toBe(200); expect(doiTac.text).toContain('Đăng nhập');
  });
});

describe('Tải ảnh/video phòng và sắp xếp thứ tự', () => {
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
  const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(64, 2)]);
  async function chuAgent(email = 'chu1@homestayx.vn') {
    const ag = request.agent(taoApp(c)); const t = /name="_csrf" value="([a-f0-9]+)"/.exec((await ag.get('/dang-nhap')).text)![1];
    await ag.post('/dang-nhap').type('form').send({ _csrf: t, email, matKhau: 'Chu@12345' });
    return { ag, token: /name="_csrf" value="([a-f0-9]+)"/.exec((await ag.get('/chu/phong/PH0001/sua')).text)![1] };
  }
  const up = (ag: any, token: string | null, body: Buffer) => { const r = ag.post('/chu/phong/tai-len').set('Content-Type', 'application/octet-stream'); if (token) r.set('X-CSRF-Token', token); return r.send(body); };
  it('tải lên chỉ nhận ảnh/video đúng chữ ký, cần CSRF và vai trò chủ', async () => {
    const { ag, token } = await chuAgent();
    expect((await up(ag, null, PNG)).status).toBe(403);
    expect((await up(ag, token, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).status).toBe(400);
    const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(64, 3)]);
    expect((await up(ag, token, heic)).body.loi).toMatch(/HEIC/);
    expect((await up(ag, token, Buffer.from('MZ này là tệp thực thi giả dạng'))).body.loi).toMatch(/Chỉ nhận ảnh/);
    const ok = await up(ag, token, PNG);
    expect(ok.status).toBe(200); expect(ok.body.loai).toBe('anh'); expect(ok.body.url).toMatch(new RegExp(`^/media/${chu1}/[a-f0-9]{24}\\.png$`));
    const lay = await request(taoApp(c)).get(ok.body.url);
    expect(lay.status).toBe(200); expect(lay.headers['content-type']).toContain('image/png'); expect(lay.headers['x-content-type-options']).toBe('nosniff');
    expect((await up(ag, token, MP4)).body.loai).toBe('video');
    const kh = request.agent(taoApp(c)); const t = /name="_csrf" value="([a-f0-9]+)"/.exec((await kh.get('/dang-nhap')).text)![1];
    await kh.post('/dang-nhap').type('form').send({ _csrf: t, email: 'khach1@homestayx.vn', matKhau: 'Khach@12345' });
    expect((await up(kh, t, PNG)).status).toBe(403);
  });
  it('thứ tự lưu theo danh sách, mục đầu là ảnh bìa, đổi thứ tự đổi bìa, ảnh bị bỏ sẽ bị xóa tệp', async () => {
    const { ag, token } = await chuAgent();
    const a = (await up(ag, token, PNG)).body.url as string; const b = (await up(ag, token, PNG)).body.url as string; const v = (await up(ag, token, MP4)).body.url as string;
    const { phong, bangGia } = await c.quanLyPhong.layPhong(chu1, 'PH0001');
    const form = (anh: string[]) => ({ maHomestay: phong.maHomestay, tenPhong: phong.tenPhong, loaiPhong: phong.loaiPhong, sucChua: phong.sucChua, trangThai: 'HoatDong', danhSachAnh: anh,
      bangGia: bangGia.map(g => ({ loaiNgay: g.loaiNgay, giaTien: g.giaTien, ngayApDungTu: g.ngayApDungTu ?? '', ngayApDungDen: g.ngayApDungDen ?? '' })) });
    await c.quanLyPhong.capNhatPhong(chu1, 'PH0001', form([a, b, v]));
    expect((await c.quanLyPhong.layPhong(chu1, 'PH0001')).phong.danhSachAnh).toEqual([a, b, v]);
    await c.quanLyPhong.capNhatPhong(chu1, 'PH0001', form([b, v, a]));
    const p2 = (await c.quanLyPhong.layPhong(chu1, 'PH0001')).phong; expect(p2.danhSachAnh).toEqual([b, v, a]); expect(p2.anhDaiDien()).toBe(b);
    const trang = await request(taoApp(c)).get('/phong/PH0001'); expect(trang.text).toContain(`src="${b}"`); expect(trang.text).toContain('<video');
    await expect(c.quanLyPhong.capNhatPhong(chu1, 'PH0001', form([v, a]))).rejects.toThrow(/ảnh bìa/);
    const dia = (u: string) => path.join(os.tmpdir(), `hx-test-${process.pid}`, u.replace('/media/', ''));
    expect(fs.existsSync(dia(a))).toBe(true);
    await c.quanLyPhong.capNhatPhong(chu1, 'PH0001', form([b, v]));
    expect(fs.existsSync(dia(a))).toBe(false); expect(fs.existsSync(dia(b))).toBe(true);
    await expect(c.quanLyPhong.capNhatPhong(chu1, 'PH0001', form([b, '/media/ND9999/aaaaaaaaaaaaaaaaaaaaaaaa.png']))).rejects.toThrow(/không hợp lệ/);
    await expect(c.quanLyPhong.capNhatPhong(chu1, 'PH0001', form(Array.from({ length: 13 }, (_, i) => `/img/rooms/anh${i}.svg`)))).rejects.toThrow(/tối đa 12/);
  });
  it('trang sửa phòng hiển thị bộ quản lý ảnh và bỏ ô nhập đường dẫn', async () => {
    const { ag } = await chuAgent();
    const html = (await ag.get('/chu/phong/PH0001/sua')).text;
    expect(html).toContain('id="kho-anh"'); expect(html).toContain('Ảnh bìa'); expect(html).not.toContain('name="danhSachAnh"');
  });
});

describe('Quản lý địa điểm, ảnh nền trang bìa và giao diện sáng/tối', () => {
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 5)]);
  const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(64, 2)]);
  async function dn(email: string, mk: string, trang: string) {
    const ag = request.agent(taoApp(c)); const t = /name="_csrf" value="([a-f0-9]+)"/.exec((await ag.get('/dang-nhap')).text)![1];
    await ag.post('/dang-nhap').type('form').send({ _csrf: t, email, matKhau: mk });
    return { ag, token: /name="_csrf" value="([a-f0-9]+)"/.exec((await ag.get(trang)).text)![1] };
  }
  const adm = () => dn('admin@homestayx.vn', 'Admin@123', '/admin/diem-den');
  it('chỉ quản trị vào được trang địa điểm và tải ảnh lên', async () => {
    const { ag, token } = await dn('chu1@homestayx.vn', 'Chu@12345', '/chu');
    expect((await ag.get('/admin/diem-den')).status).toBe(403);
    expect((await ag.post('/admin/tai-len').set('Content-Type', 'application/octet-stream').set('X-CSRF-Token', token).send(PNG)).status).toBe(403);
    expect((await ag.post('/admin/anh-nen').type('form').send({ _csrf: token, anh: '/img/diem-den/da-lat.svg' })).status).toBe(403);
    const a = await adm(); expect((await a.ag.get('/admin/diem-den')).status).toBe(200);
  });
  it('thêm địa điểm: trùng tên (không phân biệt dấu) bị từ chối, ảnh tải lên chỉ nhận ảnh', async () => {
    const { ag, token } = await adm();
    const up = (b: Buffer) => ag.post('/admin/tai-len').set('Content-Type', 'application/octet-stream').set('X-CSRF-Token', token).send(b);
    expect((await up(MP4)).status).toBe(400);
    const ok = await up(PNG); expect(ok.status).toBe(200);
    const them = await c.diemDen.them((await c.uow.doc().nguoiDung.timTheoMa(admin)) as any, 'Cô Tô', ok.body.url);
    expect(them.tenDiemDen).toBe('Cô Tô');
    await expect(c.diemDen.them((await c.uow.doc().nguoiDung.timTheoMa(admin)) as any, 'co to', null as any)).rejects.toThrow();
  });
  it('chủ chỉ đăng homestay ở địa điểm có trong danh sách', async () => {
    const f = { tenHomestay: 'Nhà thử', diaChi: '1 Đường thử', tinhThanh: 'Nơi không có' };
    await expect(c.quanLyPhong.themHomestay(chu1, f)).rejects.toThrow(/danh sách/);
    await expect(c.quanLyPhong.themHomestay(chu1, { ...f, tinhThanh: 'Cô Tô' })).resolves.toBeTruthy();
  });
  it('địa điểm chưa có homestay không hiện ở trang bìa; có ảnh nền thì hero dùng ảnh đó; xóa bị chặn khi còn homestay', async () => {
    const { ag, token } = await adm();
    const home = (await request(taoApp(c)).get('/')).text;
    await c.diemDen.them((await c.uow.doc().nguoiDung.timTheoMa(admin)) as any, 'Quan Lạn', null as any);
    expect(home).toContain('Cô Tô'); expect(home).not.toContain('Quan Lạn'); expect(home).toContain('data-theme-toggle');
    const dsAdmin = await c.diemDen.ds();
    const co = dsAdmin.find((d: any) => d.diemDen.tenDiemDen === 'Cô Tô')!; expect((co as any).soHomestay).toBe(1);
    const nenUrl = '/img/diem-den/da-lat.svg';
    expect((await ag.post('/admin/anh-nen').type('form').send({ _csrf: token, anh: nenUrl })).status).toBe(302);
    expect((await request(taoApp(c)).get('/')).text).toContain(`--anh-nen:url('${nenUrl}')`);
    await ag.post('/admin/anh-nen/mac-dinh').type('form').send({ _csrf: token });
    expect((await request(taoApp(c)).get('/')).text).not.toContain('--anh-nen');
    await ag.post('/admin/anh-nen').type('form').send({ _csrf: token, anh: 'https://evil.example/x.png' });
    expect((await request(taoApp(c)).get('/')).text).not.toContain('evil.example');
    await expect(c.diemDen.xoa((await c.uow.doc().nguoiDung.timTheoMa(admin)) as any, (co as any).diemDen.maDiemDen)).rejects.toThrow();
  });
  it('mọi trang có script chọn giao diện sáng/tối', async () => {
    const h = (await request(taoApp(c)).get('/dang-nhap')).text;
    expect(h).toContain('/js/theme.js'); expect(h).toContain('data-theme-toggle');
  });
});

describe('Hỗ trợ: FAQ, trò chuyện hỗ trợ, phiếu hỗ trợ và chat khách - chủ', () => {
  const nd = async (email: string, cc: Container = c) => (await cc.uow.doc().nguoiDung.timTheoEmail(email))!;
  async function dn(email: string, mk: string, trang = '/ho-tro') {
    const ag = request.agent(taoApp(c)); const t = /name="_csrf" value="([a-f0-9]+)"/.exec((await ag.get('/dang-nhap')).text)![1];
    await ag.post('/dang-nhap').type('form').send({ _csrf: t, email, matKhau: mk });
    return { ag, token: /name="_csrf" value="([a-f0-9]+)"/.exec((await ag.get(trang)).text)?.[1] ?? t };
  }
  const nhan = async (maHT: string, nguoi: any, cc: Container = c) => (await cc.hoTro.xem(nguoi, maHT)).tin.map(t => `${t.vaiTroGui}:${t.noiDung}`);

  it('trang hỗ trợ công khai và tìm câu hỏi theo từ khóa (không phân biệt dấu)', async () => {
    const ok = await request(taoApp(c)).get('/ho-tro'); expect(ok.status).toBe(200); expect(ok.text).toContain('Câu hỏi thường gặp');
    expect((await request(taoApp(c)).get('/ho-tro').query({ q: 'huy don hoan coc' })).text).toContain('Chính sách hủy và hoàn tiền như thế nào?');
    expect((await request(taoApp(c)).get('/trang/ho-tro')).status).toBe(301);
  });
  it('chưa bật AI: mở trò chuyện hỗ trợ chuyển thẳng cho nhân viên, không có câu trả lời cố định nào của bot', async () => {
    const k = await nd('khach1@homestayx.vn'); const ad = await nd('admin@homestayx.vn');
    const h = await c.hoTro.moHoTro(k); expect((await c.hoTro.xem(k, h.maHoiThoai)).h.chuyenNhanVien).toBe(true);
    await c.hoTro.gui(k, h.maHoiThoai, 'Hủy đơn có được hoàn cọc không?');
    const t = await nhan(h.maHoiThoai, k); expect(t.filter(x => x.startsWith('bot:')).length).toBe(1); expect(t.some(x => x.startsWith('ai:'))).toBe(false); // chỉ có lời chào; không có đoạn FAQ nào
    expect(t.join(' ')).not.toContain('7 ngày'); expect((await c.hoTro.hopThu(ad, 'HoTro')).some(m => m.h.maHoiThoai === h.maHoiThoai && m.chuaDoc)).toBe(true);
    await c.hoTro.gui(ad, h.maHoiThoai, 'Chào bạn, mình là nhân viên.');
    expect((await c.hoTro.xem(k, h.maHoiThoai)).tin.pop()!.vaiTroGui).toBe('quantri'); expect((await c.hoTro.hopThu(k, 'HoTro'))[0].chuaDoc).toBe(false);
    expect(await c.hoTro.demChuaDocHoTro(ad)).toBeGreaterThanOrEqual(0);
  });
  it('hai luồng chat tách bạch: chat hỗ trợ không mở được bằng API chat người dùng và ngược lại', async () => {
    const k = await nd('khach2@homestayx.vn'); const chu = await nd('chu1@homestayx.vn');
    const ht = await c.hoTro.moHoTro(k); const hs = (await c.uow.doc().homestay.dsTheoChu(chu.maNguoiDung))[0]; const cn = await c.hoTro.moVoiChu(k, hs.maHomestay);
    await expect(c.hoTro.xem(k, ht.maHoiThoai, 'ChuHomestay')).rejects.toThrow(); await expect(c.hoTro.xem(k, cn.maHoiThoai, 'HoTro')).rejects.toThrow();
    await expect(c.hoTro.gui(k, cn.maHoiThoai, 'xin chào', 'HoTro')).rejects.toThrow();
    expect((await c.hoTro.hopThu(k, 'ChuHomestay')).map(m => m.h.maHoiThoai)).toEqual([cn.maHoiThoai]); expect((await c.hoTro.hopThu(k, 'HoTro')).map(m => m.h.maHoiThoai)).toEqual([ht.maHoiThoai]);
    const { ag, token } = await dn('khach2@homestayx.vn', 'Khach@12345', '/ho-tro');
    expect((await ag.get(`/api/chat/${ht.maHoiThoai}`)).status).toBe(404); expect((await ag.get(`/api/chat/${cn.maHoiThoai}`)).status).toBe(200);
    expect((await ag.post(`/api/chat/${ht.maHoiThoai}`).set('X-CSRF-Token', token).type('form').send({ noiDung: 'x' })).status).toBe(404);
    expect((await ag.get(`/ho-tro/tro-chuyen/${cn.maHoiThoai}/du-lieu`)).status).toBe(404);
    const { ag: a3 } = await dn('khach3@homestayx.vn', 'Khach@12345');
    expect((await a3.get(`/api/chat/${cn.maHoiThoai}`)).status).toBe(403); expect((await a3.get(`/ho-tro/tro-chuyen/${ht.maHoiThoai}`)).status).toBe(403);
  });
  it('nhắn tin riêng khách - chủ homestay: đúng bên, thông báo một lần, chấm chưa đọc', async () => {
    const k = await nd('khach4@homestayx.vn'); const chu = await nd('chu1@homestayx.vn'); const chu2 = await nd('chu2@homestayx.vn');
    const hs = (await c.uow.doc().homestay.dsTheoChu(chu.maNguoiDung))[0];
    await expect(c.hoTro.moVoiChu(chu, hs.maHomestay)).rejects.toThrow();
    const h = await c.hoTro.moVoiChu(k, hs.maHomestay);
    expect((await c.hoTro.moVoiChu(k, hs.maHomestay)).maHoiThoai).toBe(h.maHoiThoai);
    const truoc = (await c.thongBao.xemThongBao(chu.maNguoiDung)).length;
    await c.hoTro.gui(k, h.maHoiThoai, 'Phòng còn trống cuối tuần này không?'); await c.hoTro.gui(k, h.maHoiThoai, 'Cho mình hỏi thêm.');
    expect((await c.thongBao.xemThongBao(chu.maNguoiDung)).length).toBe(truoc + 1);
    expect(await c.hoTro.demChuaDocNguoiDung(chu)).toBeGreaterThan(0); expect(await c.hoTro.demChuaDocHoTro(chu)).toBe(0); // chat người dùng không tính vào chấm của Hỗ trợ
    await expect(c.hoTro.xem(chu2, h.maHoiThoai)).rejects.toThrow();
    expect((await c.hoTro.xem(chu, h.maHoiThoai)).tin.map(t => t.vaiTroGui)).toEqual(['khach', 'khach']);
    await c.hoTro.gui(chu, h.maHoiThoai, 'Còn phòng nhé bạn.');
    expect((await c.hoTro.hopThu(k, 'ChuHomestay'))[0].chuaDoc).toBe(true); expect((await c.hoTro.xem(k, h.maHoiThoai)).tin.pop()!.vaiTroGui).toBe('chu');
    await expect(c.hoTro.gui(k, h.maHoiThoai, '   ')).rejects.toThrow(); await expect(c.hoTro.gui(k, h.maHoiThoai, 'a'.repeat(1001))).rejects.toThrow(/1000/);
  });
  it('phiếu hỗ trợ: gửi, quản trị phản hồi, đóng; người khác không xem được; quản trị không gửi phiếu', async () => {
    const k = await nd('khach5@homestayx.vn'); const ad = await nd('admin@homestayx.vn'); const k6 = await nd('khach6@homestayx.vn');
    await expect(c.hoTro.guiPhieu(k, { chuDe: 'Không có', tieuDe: 'x', noiDung: 'y' })).rejects.toThrow(/chủ đề/);
    await expect(c.hoTro.guiPhieu(ad, { chuDe: 'Khác', tieuDe: 'x', noiDung: 'y' })).rejects.toThrow();
    const p = await c.hoTro.guiPhieu(k, { chuDe: 'Thanh toán và đặt cọc', tieuDe: 'Bị trừ tiền hai lần', noiDung: 'Đơn DDP0001 bị trừ 2 lần.' });
    expect(p.trangThai).toBe('Mo'); expect((await c.hoTro.dsPhieuQuanTri('Mo')).some(x => x.maPhieu === p.maPhieu)).toBe(true);
    await expect(c.hoTro.chiTietPhieu(k6, p.maPhieu)).rejects.toThrow();
    await c.hoTro.phanHoiPhieu(ad, p.maPhieu, 'Chúng tôi đã kiểm tra và hoàn tiền.');
    expect((await c.hoTro.chiTietPhieu(k, p.maPhieu)).phieu.trangThai).toBe('DaTraLoi'); expect(await c.hoTro.demChuaDocHoTro(k)).toBeGreaterThan(0);
    expect((await c.thongBao.xemThongBao(k.maNguoiDung))[0].tieuDe).toMatch(/Phiếu hỗ trợ có phản hồi/);
    await c.hoTro.phanHoiPhieu(k, p.maPhieu, 'Cảm ơn nhé.'); expect((await c.hoTro.chiTietPhieu(k, p.maPhieu)).phieu.trangThai).toBe('Mo');
    await c.hoTro.dongPhieu(ad, p.maPhieu); await expect(c.hoTro.phanHoiPhieu(k, p.maPhieu, 'còn ai không')).rejects.toThrow(/đã đóng/);
    expect((await c.hoTro.chiTietPhieu(ad, p.maPhieu)).phanHoi.length).toBe(3);
  });
  it('quản trị quản lý câu hỏi thường gặp; vai trò khác bị chặn', async () => {
    const ad = await nd('admin@homestayx.vn'); const k = await nd('khach7@homestayx.vn');
    await expect(c.hoTro.themCauHoi(k, { chuDe: 'Khác', cauHoi: 'a', traLoi: 'b' })).rejects.toThrow();
    const q = await c.hoTro.themCauHoi(ad, { chuDe: 'Khác', cauHoi: 'Homestay có cho mang thú cưng không?', traLoi: 'Tùy từng homestay.', tuKhoa: 'thú cưng, chó, mèo, pet' });
    expect((await c.hoTro.dsCauHoi('mang chó được không')).some(x => x.maCauHoi === q.maCauHoi)).toBe(true);
    await c.hoTro.suaCauHoi(ad, q.maCauHoi, { chuDe: 'Khác', cauHoi: 'Thú cưng', traLoi: 'Không', tuKhoa: 'pet' }); await c.hoTro.xoaCauHoi(ad, q.maCauHoi);
    expect((await c.hoTro.dsCauHoi('thú cưng chó mèo')).some(x => x.maCauHoi === q.maCauHoi)).toBe(false);
  });
  it('giao diện: hộp chat góc phải chỉ cho khách/chủ, không còn ở header, API cần đăng nhập và CSRF; chat hỗ trợ trong trang Hỗ trợ', async () => {
    const { ag, token } = await dn('khach10@homestayx.vn', 'Khach@12345');
    const hs = (await c.uow.doc().homestay.dsTheoChu(chu1))[0];
    const trang = (await ag.get(`/homestay/${hs.maHomestay}`)).text;
    expect(trang).toContain('id="hop-chat"'); expect(trang).toContain(`data-chat-chu="${hs.maHomestay}"`); expect(trang).toContain('/js/chat-noi.js'); expect(trang).not.toContain('href="/tin-nhan"');
    expect((await request(taoApp(c)).get('/')).text).not.toContain('id="hop-chat"');
    expect((await request(taoApp(c)).get('/api/chat')).status).toBe(302);
    const mo = await ag.post(`/api/chat/chu/${hs.maHomestay}`).set('X-CSRF-Token', token); expect(mo.status).toBe(200);
    expect((await ag.post(`/api/chat/${mo.body.ma}`).type('form').send({ noiDung: 'x' })).status).toBe(403); // thiếu CSRF
    const gui = await ag.post(`/api/chat/${mo.body.ma}`).set('X-CSRF-Token', token).type('form').send({ noiDung: 'Xin chào chủ nhà <b>' });
    expect(gui.status).toBe(200); expect(gui.body.tin.at(-1)).toMatchObject({ noiDung: 'Xin chào chủ nhà <b>', cuaToi: true }); expect(gui.body.maHomestay).toBe(hs.maHomestay);
    expect((await ag.post(`/api/chat/${mo.body.ma}`).set('X-CSRF-Token', token).type('form').send({ noiDung: '' })).status).toBe(400);
    const ds = (await ag.get('/api/chat')).body; expect(ds.ds[0]).toMatchObject({ ma: mo.body.ma, tinCuoi: 'Bạn: Xin chào chủ nhà <b>' });
    expect((await ag.post(`/tin-nhan/chu/${hs.maHomestay}`).type('form').send({ _csrf: token })).headers.location).toBe(`/homestay/${hs.maHomestay}?chat=${mo.body.ma}`);
    expect((await ag.get('/ho-tro/tro-chuyen')).headers.location).toMatch(/^\/ho-tro\/tro-chuyen\/HT\d+$/);
    const a = await dn('admin@homestayx.vn', 'Admin@123', '/admin/ho-tro');
    expect((await a.ag.get('/admin/ho-tro')).status).toBe(200); expect((await a.ag.get('/admin/ho-tro')).text).not.toContain('id="hop-chat"');
    expect((await a.ag.get('/api/chat')).status).toBe(403); expect((await a.ag.get('/admin/ho-tro/cau-hoi')).status).toBe(200);
    expect((await ag.get('/admin/ho-tro')).status).toBe(403);
  });
});

describe('Trợ lý AI (Gemini): dữ liệu cấp cho AI, nhãn nguồn, an toàn và lỗi', () => {
  const { GeminiChatbot, GioiHanGoiAi } = chatbotAi;
  let c2: Container; const thay: any[] = [];
  const traLoiGia = async (v: any) => {
    thay.push(v);
    if (/thanh toán lỗi/.test(v.cauHoi)) return { traLoi: 'Mình rất tiếc về sự cố.', canNhanVien: true };
    if (/hỏng/.test(v.cauHoi)) throw new Error('503');
    return { traLoi: 'Câu trả lời từ AI.', canNhanVien: false };
  };
  beforeAll(async () => { c2 = await taoContainer({ sqliteFile: ':memory:', napMau: true, uploadDir: path.join(os.tmpdir(), `hx-test2-${process.pid}`), ai: { traLoi: traLoiGia } }); }, 60000);
  const nd2 = async (email: string) => (await c2.uow.doc().nguoiDung.timTheoEmail(email))!;
  const cuoi = async (k: any, ma: string) => (await c2.hoTro.xem(k, ma)).tin.at(-1)!;
  const batDau = async (email: string) => { const k = await nd2(email); return { k, h: await c2.hoTro.moHoTro(k) }; };

  it('AI trả lời mọi câu và được gắn nhãn ai; lời chào là tin hệ thống; gặp nhân viên không qua AI', async () => {
    const { k, h } = await batDau('khach11@homestayx.vn');
    expect((await c2.hoTro.xem(k, h.maHoiThoai)).tin[0]).toMatchObject({ vaiTroGui: 'bot' }); expect((await c2.hoTro.xem(k, h.maHoiThoai)).tin[0].noiDung).toContain('trợ lý AI');
    const so = thay.length;
    await c2.hoTro.gui(k, h.maHoiThoai, 'Hủy đơn có được hoàn cọc không?'); // câu có trong FAQ cũng do AI trả lời
    expect(thay.length).toBe(so + 1); expect(await cuoi(k, h.maHoiThoai)).toMatchObject({ vaiTroGui: 'ai', noiDung: 'Câu trả lời từ AI.', ten: 'Trợ lý HomestayX' });
    await c2.hoTro.gui(k, h.maHoiThoai, 'cho mình gặp nhân viên'); expect(thay.length).toBe(so + 1);
    expect((await c2.hoTro.xem(k, h.maHoiThoai)).h.chuyenNhanVien).toBe(true);
    await c2.hoTro.gui(k, h.maHoiThoai, 'Có ai không?'); expect(thay.length).toBe(so + 1); // đã chuyển: AI im lặng
    const { ag } = await (async () => { const a = request.agent(taoApp(c2)); const t = /name="_csrf" value="([a-f0-9]+)"/.exec((await a.get('/dang-nhap')).text)![1]; await a.post('/dang-nhap').type('form').send({ _csrf: t, email: 'khach11@homestayx.vn', matKhau: 'Khach@12345' }); return { ag: a }; })();
    const trang = (await ag.get(`/ho-tro/tro-chuyen/${h.maHoiThoai}`)).text;
    expect(trang).toContain('nhan-nguon nhan-ai'); expect(trang).toContain('>AI<');
  });
  it('AI báo cần nhân viên thì chuyển; AI lỗi thì báo thật thà và không tự chuyển', async () => {
    const a = await batDau('khach12@homestayx.vn');
    await c2.hoTro.gui(a.k, a.h.maHoiThoai, 'giao dịch thanh toán lỗi hoài');
    expect((await c2.hoTro.xem(a.k, a.h.maHoiThoai)).h.chuyenNhanVien).toBe(true); expect((await cuoi(a.k, a.h.maHoiThoai)).noiDung).toContain('chuyển cuộc trò chuyện cho nhân viên');
    const b = await batDau('khach9@homestayx.vn');
    await c2.hoTro.gui(b.k, b.h.maHoiThoai, 'máy hỏng gì đó');
    expect(await cuoi(b.k, b.h.maHoiThoai)).toMatchObject({ vaiTroGui: 'bot' }); expect((await cuoi(b.k, b.h.maHoiThoai)).noiDung).toContain('gặp sự cố');
    expect((await c2.hoTro.xem(b.k, b.h.maHoiThoai)).h.chuyenNhanVien).toBe(false);
  });
  it('ngữ cảnh gửi cho AI: có đơn của chính khách, danh mục, FAQ; không có email, số điện thoại, đơn hay tên người khác', async () => {
    const k = await nd2('khach5@homestayx.vn'); const h = await c2.hoTro.moHoTro(k);
    await c2.hoTro.gui(k, h.maHoiThoai, 'đơn của mình đang ở trạng thái nào');
    const nc: string = thay.at(-1).nguCanh;
    const don = await c2.uow.doc().donDatPhong.dsTheoKhach(k.maNguoiDung); expect(don.length).toBeGreaterThan(0); for (const d of don.slice(0, 10)) expect(nc).toContain(d.maDon);
    expect(nc).toContain('CÂU HỎI THƯỜNG GẶP'); expect(nc).toContain('ĐIỂM ĐẾN'); expect(nc).toContain('Vũng Tàu'); expect(nc).toContain('30%');
    const nguoiKhac = await c2.uow.doc().donDatPhong.dsTheoKhach((await nd2('khach6@homestayx.vn')).maNguoiDung);
    for (const d of nguoiKhac) if (!don.some(x => x.maDon === d.maDon)) expect(nc).not.toContain(d.maDon);
    const tatCa = (await c2.uow.db.knex('NGUOIDUNG').select('email', 'soDienThoai', 'hoTen')) as any[];
    for (const u of tatCa) { expect(nc).not.toContain(u.email); expect(nc).not.toContain(u.soDienThoai); }
    expect(nc).not.toMatch(/matKhau|bcrypt|\$2[aby]\$/i); expect(nc).not.toContain('GEMINI');
  });
  it('ngữ cảnh của chủ homestay chỉ gồm homestay và đơn của chủ đó, không có tên khách', async () => {
    const chu = await nd2('chu1@homestayx.vn'); const h = await c2.hoTro.moHoTro(chu);
    await c2.hoTro.gui(chu, h.maHoiThoai, 'đơn nào đang chờ xác nhận');
    const nc: string = thay.at(-1).nguCanh; const mine = await c2.uow.doc().homestay.dsTheoChu(chu.maNguoiDung); const mineDon = await c2.uow.doc().donDatPhong.dsTheoChu(chu.maNguoiDung);
    expect(nc).toContain('chủ homestay'); for (const x of mine) expect(nc).toContain(x.tenHomestay); if (mineDon.length) expect(nc).toContain(mineDon[0].maDon);
    const khachTen = (await c2.uow.db.knex('NGUOIDUNG').where('vaiTro', 'KhachHang').select('hoTen')) as any[]; for (const u of khachTen) expect(nc).not.toContain(u.hoTen);
    const khacDon = await c2.uow.doc().donDatPhong.dsTheoChu((await nd2('chu2@homestayx.vn')).maNguoiDung); for (const d of khacDon) expect(nc).not.toContain(d.maDon);
  });
  it('ngữ cảnh gợi ý phòng theo điểm đến và số khách được nhắc trong câu hỏi', async () => {
    const k = await nd2('khach7@homestayx.vn'); const h = await c2.hoTro.moHoTro(k);
    await c2.hoTro.gui(k, h.maHoiThoai, 'Nhóm mình 6 người muốn đi Đà Lạt thì chọn phòng nào?');
    const nc: string = thay.at(-1).nguCanh; const phan = nc.slice(nc.indexOf('PHÒNG PHÙ HỢP'));
    expect(phan).toContain('Đà Lạt'); expect(phan).not.toContain('| Vũng Tàu |'); expect(phan).toContain('/homestay/HS');
    for (const m of phan.matchAll(/tối đa (\d+) khách/g)) expect(Number(m[1])).toBeGreaterThanOrEqual(6);
    expect(phan).toContain('CHÍNH SÁCH HỦY');
  });
  it('GeminiChatbot: gửi khóa qua header, đọc JSON, lỗi HTTP và nội dung hỏng đều ném lỗi', async () => {
    let req: any; const cfg = { apiKey: 'KEY-GIA', model: 'm1', baseUrl: 'https://x.test/v1beta', timeoutMs: 1000 };
    const mau = (cau: string) => ({ cauHoi: cau, lichSu: [], nguCanh: 'NGỮ CẢNH THỬ' });
    const ok = (body: any, status = 200) => (async (u: any, init: any) => { req = { u, init }; return new Response(JSON.stringify(body), { status }); }) as any;
    const tot = await new GeminiChatbot(cfg, ok({ candidates: [{ content: { parts: [{ text: '{"traLoi":" Chào bạn ","canNhanVien":false}' }] } }] })).traLoi(mau('hi'));
    expect(tot).toEqual({ traLoi: 'Chào bạn', canNhanVien: false });
    expect(req.u).toBe('https://x.test/v1beta/models/m1:generateContent'); expect(req.init.headers['x-goog-api-key']).toBe('KEY-GIA');
    expect(String(req.init.body)).toContain('KHÁCH NHẮN'); expect(String(req.init.body)).toContain('NGỮ CẢNH THỬ'); expect(String(req.init.body)).not.toContain('KEY-GIA');
    await expect(new GeminiChatbot(cfg, ok({}, 503)).traLoi(mau('hi'))).rejects.toThrow(/503/);
    await expect(new GeminiChatbot(cfg, ok({ candidates: [{ content: { parts: [{ text: 'không phải json' }] } }] })).traLoi(mau('hi'))).rejects.toThrow();
    await expect(new GeminiChatbot(cfg, ok({ candidates: [{ content: { parts: [{ text: '{"traLoi":"","canNhanVien":false}' }] } }] })).traLoi(mau('hi'))).rejects.toThrow();
  });
  it('giới hạn số lần gọi AI theo người dùng trong cửa sổ thời gian', () => {
    const g = new GioiHanGoiAi(2, 1000);
    expect([g.choPhep('a', 0), g.choPhep('a', 1), g.choPhep('a', 2), g.choPhep('b', 2), g.choPhep('a', 1500)]).toEqual([true, true, false, true, true]);
  });
});

describe('Ảnh thật nằm một nơi (uploads + manifest), SVG tạm là mặc định', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  it('tải ảnh lên làm ảnh địa điểm/phòng/nền → sổ ảnh cập nhật → nạp lại CSDL trống vẫn thấy ảnh thật, nơi khác vẫn SVG', async () => {
    const dir = path.join(os.tmpdir(), `hx-manifest-${process.pid}`); fs.rmSync(dir, { recursive: true, force: true });
    const a = await taoContainer({ sqliteFile: ':memory:', napMau: true, uploadDir: dir });
    const qt = (await a.uow.doc().nguoiDung.timTheoEmail('admin@homestayx.vn'))!;
    const dd = (await a.uow.doc().diemDen.ds()).find(d => d.tenDiemDen === 'Đà Lạt')!;
    const u1 = (await a.tep.luu(qt.maNguoiDung, png, true)).url; await a.diemDen.doiAnh(qt, dd.maDiemDen, u1);
    const u2 = (await a.tep.luu(qt.maNguoiDung, png, true)).url; await a.diemDen.datAnhNen(qt, u2);
    const hs = (await a.uow.doc().homestay.dsTatCa()).find(h => h.tenHomestay === 'Đồi Thông Homestay')!;
    const ph = (await a.uow.doc().phong.dsTheoHomestay(hs.maHomestay))[0]; const chu = hs.maChuHomestay;
    const u3 = (await a.tep.luu(chu, png, true)).url; const bg = await a.uow.doc().bangGia.dsTheoPhong(ph.maPhong);
    await a.quanLyPhong.capNhatPhong(chu, ph.maPhong, { maHomestay: hs.maHomestay, tenPhong: ph.tenPhong, loaiPhong: ph.loaiPhong, sucChua: ph.sucChua, moTa: ph.moTa ?? '', trangThai: ph.trangThai, danhSachAnh: [u3, ...ph.danhSachAnh], bangGia: bg.map(b => ({ loaiNgay: b.loaiNgay, giaTien: b.giaTien, ngayApDungTu: b.ngayApDungTu, ngayApDungDen: b.ngayApDungDen })) } as any);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')).diemDen['Đà Lạt']).toBe(u1);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')).phong[ph.maPhong]).toEqual({ ten: ph.tenPhong, anh: [u3] }); // khóa theo mã phòng, không phụ thuộc tên
    // CSDL mới, cùng thư mục uploads: ảnh thật xuất hiện lại
    const b = await taoContainer({ sqliteFile: ':memory:', napMau: true, uploadDir: dir });
    const r = b.uow.doc();
    expect((await r.diemDen.ds()).find(d => d.tenDiemDen === 'Đà Lạt')!.anhDaiDien).toBe(u1);
    expect((await r.diemDen.ds()).find(d => d.tenDiemDen === 'Huế')!.anhDaiDien).toBe('/img/diem-den/hue.svg');
    expect(await b.diemDen.anhNen()).toBe(u2);
    const hs2 = (await r.homestay.dsTatCa()).find(h => h.tenHomestay === 'Đồi Thông Homestay')!;
    expect((await r.phong.dsTheoHomestay(hs2.maHomestay)).find(p => p.tenPhong === ph.tenPhong)!.danhSachAnh[0]).toBe(u3);
    // xóa tệp thì sổ bỏ qua, quay lại SVG
    fs.rmSync(path.join(dir, u1.split('/')[2], u1.split('/')[3]));
    const d2 = await taoContainer({ sqliteFile: ':memory:', napMau: true, uploadDir: dir });
    expect((await d2.uow.doc().diemDen.ds()).find(d => d.tenDiemDen === 'Đà Lạt')!.anhDaiDien).toBe('/img/diem-den/da-lat.svg');
    fs.rmSync(dir, { recursive: true, force: true });
  }, 90000);
  it('ảnh SVG có sẵn hợp lệ, đường dẫn lạ bị từ chối', async () => {
    const x = (await c.uow.doc().phong.dsTheoChu(chu1))[0]; const bg = (await c.uow.doc().bangGia.dsTheoPhong(x.phong.maPhong));
    const f = (anh: string[]) => ({ maHomestay: x.phong.maHomestay, tenPhong: x.phong.tenPhong, loaiPhong: x.phong.loaiPhong, sucChua: x.phong.sucChua, moTa: x.phong.moTa ?? '', trangThai: x.phong.trangThai, danhSachAnh: anh, bangGia: bg.map(b => ({ loaiNgay: b.loaiNgay, giaTien: b.giaTien, ngayApDungTu: b.ngayApDungTu, ngayApDungDen: b.ngayApDungDen })) });
    await expect(c.quanLyPhong.capNhatPhong(chu1, x.phong.maPhong, f(['/img/rooms/mac-dinh.svg']) as any)).resolves.toBeUndefined();
    await expect(c.quanLyPhong.capNhatPhong(chu1, x.phong.maPhong, f(['/img/../x.jpg']) as any)).rejects.toThrow(/không hợp lệ/);
    expect(['/img/../etc/x.jpg', '/img/a/b.gif', 'http://x/img/a.jpg', '/media/a.jpg', '/img/a b.jpg'].map(laAnhCoSan)).toEqual([false, false, false, false, false]);
  });
});
