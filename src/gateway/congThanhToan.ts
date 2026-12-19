import crypto from 'node:crypto';

export interface YeuCauThanhToan { maGiaoDich: string; soTien: number; thongTin: string; ipKhach: string }
export interface KetQuaCongThanhToan {
  chuKyHopLe: boolean; maGiaoDich: string; soTien: number; thanhCong: boolean; maThamChieu: string | null; maPhanHoi: string;
}
/** Cổng thanh toán (R4): chỉ trao đổi mã giao dịch, tuyệt đối không nhận/lưu thông tin thẻ (NFR2). */
export interface CongThanhToan {
  readonly ten: string;
  readonly laGiaLap: boolean;
  taoUrlThanhToan(y: YeuCauThanhToan): string;
  xacThucKetQua(query: Record<string, string>): KetQuaCongThanhToan;
}

const dinhDangMa = (s: string) => encodeURIComponent(s).replace(/%20/g, '+');
function thoiGianVNPay(d: Date): string {
  const v = new Date(d.getTime() + 7 * 3600 * 1000); // GMT+7
  const p = (n: number) => String(n).padStart(2, '0');
  return `${v.getUTCFullYear()}${p(v.getUTCMonth() + 1)}${p(v.getUTCDate())}${p(v.getUTCHours())}${p(v.getUTCMinutes())}${p(v.getUTCSeconds())}`;
}
function chuanHoaIp(ip: string): string {
  const s = (ip || '').replace('::ffff:', '');
  return s === '::1' || !s ? '127.0.0.1' : s;
}
const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

/** Ký HMAC-SHA512 trên các tham số vnp_* đã sắp xếp theo tên (đặc tả VNPay 2.1.0). */
export function kyVnPay(tham: Record<string, string>, bi_mat: string): { chuoiKy: string; chuKy: string } {
  const chuoiKy = Object.keys(tham).filter(k => k.startsWith('vnp_') && tham[k] !== '' && tham[k] !== undefined).sort()
    .map(k => `${dinhDangMa(k)}=${dinhDangMa(String(tham[k]))}`).join('&');
  const chuKy = crypto.createHmac('sha512', bi_mat).update(Buffer.from(chuoiKy, 'utf-8')).digest('hex');
  return { chuoiKy, chuKy };
}

export class VnPayCongThanhToan implements CongThanhToan {
  readonly ten: string = 'VNPay (sandbox)';
  readonly laGiaLap: boolean = false;
  constructor(protected readonly tmnCode: string, protected readonly biMat: string, protected readonly urlCong: string, protected readonly urlTraVe: string) {}

  /** Các tham số chưa ký của một yêu cầu thanh toán. */
  protected thamSo(y: YeuCauThanhToan): Record<string, string> {
    const bay_gio = new Date();
    return {
      vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: this.tmnCode, vnp_Amount: String(Math.round(y.soTien) * 100),
      vnp_CreateDate: thoiGianVNPay(bay_gio), vnp_CurrCode: 'VND', vnp_IpAddr: chuanHoaIp(y.ipKhach), vnp_Locale: 'vn',
      vnp_OrderInfo: boDau(y.thongTin).slice(0, 255), vnp_OrderType: 'other', vnp_ReturnUrl: this.urlTraVe, vnp_TxnRef: y.maGiaoDich,
      vnp_ExpireDate: thoiGianVNPay(new Date(bay_gio.getTime() + 15 * 60 * 1000))
    };
  }
  taoUrlThanhToan(y: YeuCauThanhToan): string {
    const tham = this.thamSo(y);
    const { chuoiKy, chuKy } = kyVnPay(tham, this.biMat);
    return `${this.urlCong}?${chuoiKy}&vnp_SecureHash=${chuKy}`;
  }
  xacThucKetQua(query: Record<string, string>): KetQuaCongThanhToan {
    const nhan = query.vnp_SecureHash ?? '';
    const { chuKy } = kyVnPay(query, this.biMat);
    // vnp_SecureHash / vnp_SecureHashType không nằm trong dữ liệu ký
    const { vnp_SecureHash: _a, vnp_SecureHashType: _b, ...conLai } = query;
    const kyLai = kyVnPay(conLai, this.biMat).chuKy;
    const hopLe = nhan.length === kyLai.length && crypto.timingSafeEqual(Buffer.from(nhan.toLowerCase()), Buffer.from(kyLai.toLowerCase()));
    void chuKy;
    return {
      chuKyHopLe: hopLe, maGiaoDich: query.vnp_TxnRef ?? '', soTien: Number(query.vnp_Amount ?? 0) / 100,
      thanhCong: query.vnp_ResponseCode === '00' && (query.vnp_TransactionStatus ?? '00') === '00',
      maThamChieu: query.vnp_TransactionNo ?? null, maPhanHoi: query.vnp_ResponseCode ?? ''
    };
  }
}

/** Cổng giả lập dùng khi chưa cấu hình VNPay_TMN_CODE: cùng giao thức ký/kiểm chữ ký, chỉ khác màn hình thanh toán. */
export class GiaLapCongThanhToan extends VnPayCongThanhToan {
  override readonly ten: string = 'Cổng thanh toán giả lập';
  override readonly laGiaLap: boolean = true;
  constructor(urlGiaLap: string, urlTraVe: string) {
    super('GIALAP', crypto.randomBytes(24).toString('hex'), urlGiaLap, urlTraVe);
  }
  /** Tạo URL trả về đã ký, mô phỏng việc VNPay chuyển hướng khách về website. */
  taoUrlKetQuaGiaLap(maGiaoDich: string, soTien: number, thanhCong: boolean): string {
    const tham: Record<string, string> = {
      vnp_Amount: String(Math.round(soTien) * 100), vnp_BankCode: 'NCB', vnp_ResponseCode: thanhCong ? '00' : '24',
      vnp_TmnCode: this.tmnCode, vnp_TransactionNo: `GL${Date.now()}`, vnp_TransactionStatus: thanhCong ? '00' : '02', vnp_TxnRef: maGiaoDich
    };
    const { chuoiKy, chuKy } = kyVnPay(tham, this.biMat);
    return `${this.urlTraVe}?${chuoiKy}&vnp_SecureHash=${chuKy}`;
  }
}
