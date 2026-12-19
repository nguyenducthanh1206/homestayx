export type NgonNgu = 'vi' | 'en';
export type TienTe = 'VND' | 'USD';

/** Từ điển giao diện. Mới áp dụng cho trang bìa, thanh điều hướng, chân trang, thẻ homestay và trang homestay. */
const TU_DIEN: Record<NgonNgu, Record<string, string>> = {
  vi: {
    'nav.timPhong': 'Tìm phòng', 'nav.donCuaToi': 'Đơn của tôi', 'nav.doiTac': 'Trở thành đối tác', 'nav.donDoiTac': 'Đơn đối tác', 'nav.diaDiem': 'Địa điểm', 'nav.giaoDien': 'Chuyển giao diện sáng/tối', 'nav.hoTro': 'Hỗ trợ', 'nav.tinNhan': 'Tin nhắn', 'nav.tongQuan': 'Tổng quan', 'nav.chuHomestay': 'Chủ homestay', 'nav.danhGia': 'Đánh giá', 'nav.donDat': 'Đơn đặt phòng', 'nav.phongGia': 'Phòng & giá',
    'nav.homestay': 'Homestay', 'nav.baoCao': 'Báo cáo', 'nav.dangKy': 'Đăng ký', 'nav.dangNhap': 'Đăng nhập', 'nav.dangXuat': 'Đăng xuất',
    'nav.tienTe': 'Tiền tệ', 'nav.ngonNgu': 'Ngôn ngữ',
    'hero.tieuDe': 'Homestay', 'hero.phu': 'Tìm homestay lý tưởng với bạn',
    'tim.diemDen': 'Điểm đến', 'tim.diemDenGoiY': 'Đà Lạt, Hội An', 'tim.ngay': 'Ngày nhận phòng, trả phòng', 'tim.nhan': 'Nhận phòng', 'tim.tra': 'Trả phòng',
    'tim.soKhach': 'Số khách', 'tim.khach': 'khách', 'tim.nut': 'Tìm', 'tim.giaToiDa': 'Giá tối đa mỗi đêm',
    'noiBat.diemDen': 'Các điểm đến có Homestay nổi bật', 'noiBat.homestay': 'Các Homestay nổi bật ở {x}', 'noiBat.soHomestay': '{n} homestay',
    'noiBat.cuonTiep': 'Xem tiếp', 'noiBat.khong': 'Chưa có homestay ở điểm đến này.',
    'gia.tu': 'Từ', 'gia.dem': '/ đêm', 'gia.luuY': 'Giá hiển thị quy đổi để tham khảo. Thanh toán luôn bằng VND.',
    'dg.excellent': 'Xuất sắc', 'dg.veryGood': 'Rất tốt', 'dg.good': 'Tốt', 'dg.pleasant': 'Dễ chịu', 'dg.average': 'Trung bình',
    'dg.n': '{n} đánh giá', 'dg.phanHoi': 'Phản hồi', 'dg.viet': 'Viết phản hồi…', 'dg.gui': 'Gửi', 'dg.dangNhap': 'Đăng nhập để phản hồi', 'dg.tacGia': 'Tác giả', 'dg.chu': 'Chủ homestay', 'dg.quanTri': 'HomestayX', 'dg.chua': 'Chưa có đánh giá', 'dg.tieuDe': 'Đánh giá của khách',
    'hs.phong': 'Phòng', 'hs.chinhSach': 'Chính sách hủy', 'hs.nhanTra': 'Nhận phòng {a} · Trả phòng {b}',
    'cuoi.hoTro': 'Hỗ trợ', 'cuoi.khamPha': 'Khám phá thêm', 'cuoi.dieuKhoan': 'Điều khoản và cài đặt', 'cuoi.veChungToi': 'Về chúng tôi',
    'cuoi.trungTam': 'Trung tâm trợ giúp', 'cuoi.huy': 'Chính sách hủy và hoàn tiền', 'cuoi.lienHe': 'Liên hệ',
    'cuoi.diemDen': 'Điểm đến nổi bật', 'cuoi.timPhong': 'Tìm phòng', 'cuoi.chuNha': 'Trở thành đối tác',
    'cuoi.dkSuDung': 'Điều khoản sử dụng', 'cuoi.baoMat': 'Chính sách bảo mật',
    'cuoi.gioiThieu': 'Giới thiệu HomestayX'
  },
  en: {
    'nav.timPhong': 'Find a room', 'nav.donCuaToi': 'My bookings', 'nav.doiTac': 'Become a partner', 'nav.donDoiTac': 'Partner requests', 'nav.diaDiem': 'Destinations', 'nav.giaoDien': 'Switch light/dark theme', 'nav.hoTro': 'Support', 'nav.tinNhan': 'Messages', 'nav.tongQuan': 'Overview', 'nav.chuHomestay': 'Owners', 'nav.danhGia': 'Reviews', 'nav.donDat': 'Bookings', 'nav.phongGia': 'Rooms & rates',
    'nav.homestay': 'Homestays', 'nav.baoCao': 'Reports', 'nav.dangKy': 'Sign up', 'nav.dangNhap': 'Log in', 'nav.dangXuat': 'Log out',
    'nav.tienTe': 'Currency', 'nav.ngonNgu': 'Language',
    'hero.tieuDe': 'Homestay', 'hero.phu': 'Find the homestay that suits you',
    'tim.diemDen': 'Destination', 'tim.diemDenGoiY': 'Da Lat, Hoi An', 'tim.ngay': 'Check-in and check-out dates', 'tim.nhan': 'Check-in', 'tim.tra': 'Check-out',
    'tim.soKhach': 'Guests', 'tim.khach': 'guests', 'tim.nut': 'Search', 'tim.giaToiDa': 'Max price per night',
    'noiBat.diemDen': 'Destinations with featured homestays', 'noiBat.homestay': 'Featured homestays in {x}', 'noiBat.soHomestay': '{n} homestays',
    'noiBat.cuonTiep': 'Next', 'noiBat.khong': 'No homestays in this destination yet.',
    'gia.tu': 'From', 'gia.dem': '/ night', 'gia.luuY': 'Prices are converted for reference. Payment is always in VND.',
    'dg.excellent': 'Exceptional', 'dg.veryGood': 'Very good', 'dg.good': 'Good', 'dg.pleasant': 'Pleasant', 'dg.average': 'Average',
    'dg.n': '{n} reviews', 'dg.phanHoi': 'Reply', 'dg.viet': 'Write a reply…', 'dg.gui': 'Send', 'dg.dangNhap': 'Log in to reply', 'dg.tacGia': 'Author', 'dg.chu': 'Host', 'dg.quanTri': 'HomestayX', 'dg.chua': 'No reviews yet', 'dg.tieuDe': 'Guest reviews',
    'hs.phong': 'Rooms', 'hs.chinhSach': 'Cancellation policy', 'hs.nhanTra': 'Check-in {a} · Check-out {b}',
    'cuoi.hoTro': 'Support', 'cuoi.khamPha': 'Explore more', 'cuoi.dieuKhoan': 'Terms and settings', 'cuoi.veChungToi': 'About us',
    'cuoi.trungTam': 'Help center', 'cuoi.huy': 'Cancellation and refunds', 'cuoi.lienHe': 'Contact',
    'cuoi.diemDen': 'Featured destinations', 'cuoi.timPhong': 'Find a room', 'cuoi.chuNha': 'Become a partner',
    'cuoi.dkSuDung': 'Terms of use', 'cuoi.baoMat': 'Privacy policy',
    'cuoi.gioiThieu': 'About HomestayX'
  }
};

export function taoDich(ngonNgu: NgonNgu) {
  return (khoa: string, bien: Record<string, string | number> = {}): string => {
    let v = TU_DIEN[ngonNgu][khoa] ?? TU_DIEN.vi[khoa] ?? khoa;
    for (const [k, x] of Object.entries(bien)) v = v.replace(`{${k}}`, String(x));
    return v;
  };
}

export function taoDinhDangGia(tienTe: TienTe, tyGia: number) {
  return (vnd: number | null | undefined): string => {
    const v = vnd ?? 0;
    if (tienTe === 'USD') return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v / tyGia);
    return new Intl.NumberFormat('vi-VN').format(Math.round(v)) + ' đ';
  };
}

export const dinhDangDiem = (d: number, ngonNgu: NgonNgu): string => new Intl.NumberFormat(ngonNgu === 'vi' ? 'vi-VN' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(d);
export const dinhDangSo = (n: number, ngonNgu: NgonNgu): string => new Intl.NumberFormat(ngonNgu === 'vi' ? 'vi-VN' : 'en-US').format(n);
