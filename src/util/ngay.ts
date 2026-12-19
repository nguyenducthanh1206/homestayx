// Tiện ích ngày/tiền. Mọi "ngày" trong hệ thống là chuỗi ISO 'YYYY-MM-DD' (múi giờ Việt Nam)
// để tránh lệch múi giờ giữa SQL Server (kiểu DATE) và JavaScript.
const TZ = 'Asia/Ho_Chi_Minh';
const fmtNgay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

export function homNay(): string {
  return fmtNgay.format(new Date());
}

function parse(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function format(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function laNgayHopLe(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return format(parse(s)) === s;
}
export function congNgay(s: string, n: number): string {
  const d = parse(s);
  d.setUTCDate(d.getUTCDate() + n);
  return format(d);
}
/** Số ngày từ a đến b (b - a). */
export function soNgayGiua(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
}
/** Danh sách ngày trong khoảng [tu, den) - mỗi phần tử là một đêm lưu trú. */
export function dsNgay(tu: string, den: string): string[] {
  const kq: string[] = [];
  for (let d = tu; d < den; d = congNgay(d, 1)) kq.push(d);
  return kq;
}
/** 0 = Chủ nhật ... 6 = Thứ bảy. */
export function thuTrongTuan(s: string): number {
  return parse(s).getUTCDay();
}
export function ngayDauThang(thang: number, nam: number): string {
  return `${nam}-${String(thang).padStart(2, '0')}-01`;
}
export function ngayDauThangSau(thang: number, nam: number): string {
  return thang === 12 ? ngayDauThang(1, nam + 1) : ngayDauThang(thang + 1, nam);
}
export function dinhDangNgay(s: string | null | undefined): string {
  if (!s) return '';
  const [y, m, d] = s.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
export function dinhDangGio(d: Date | string | null | undefined): string {
  if (!d) return '';
  const dt = typeof d === 'string' ? new Date(d) : d;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'
  }).format(dt);
}
export function dinhDangTien(n: number | null | undefined): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n ?? 0)) + ' đ';
}
export function laCuoiTuan(ngayDem: string): boolean {
  // Đêm Thứ Sáu và Thứ Bảy được tính là "cuối tuần" (giả định thiết kế của nhóm).
  const t = thuTrongTuan(ngayDem);
  return t === 5 || t === 6;
}
