import QRCode from 'qrcode';

/** Ngân hàng và mã BIN (NAPAS) dùng trong mã VietQR. `tu` là các tên gọi đã bỏ dấu, viết thường, bỏ ký tự đặc biệt. */
export const NGAN_HANG: { ma: string; bin: string; ten: string; tu: string[] }[] = [
  { ma: 'VCB', bin: '970436', ten: 'Vietcombank', tu: ['vietcombank', 'vcb'] },
  { ma: 'CTG', bin: '970415', ten: 'VietinBank', tu: ['vietinbank', 'viettinbank', 'ctg'] },
  { ma: 'BIDV', bin: '970418', ten: 'BIDV', tu: ['bidv'] },
  { ma: 'AGR', bin: '970405', ten: 'Agribank', tu: ['agribank', 'agr'] },
  { ma: 'TCB', bin: '970407', ten: 'Techcombank', tu: ['techcombank', 'tcb'] },
  { ma: 'MB', bin: '970422', ten: 'MB Bank', tu: ['mbbank', 'mb', 'quandoi'] },
  { ma: 'ACB', bin: '970416', ten: 'ACB', tu: ['acb'] },
  { ma: 'VPB', bin: '970432', ten: 'VPBank', tu: ['vpbank', 'vpb'] },
  { ma: 'TPB', bin: '970423', ten: 'TPBank', tu: ['tpbank', 'tpb'] },
  { ma: 'STB', bin: '970403', ten: 'Sacombank', tu: ['sacombank', 'stb'] },
  { ma: 'HDB', bin: '970437', ten: 'HDBank', tu: ['hdbank', 'hdb'] },
  { ma: 'VIB', bin: '970441', ten: 'VIB', tu: ['vib'] },
  { ma: 'OCB', bin: '970448', ten: 'OCB', tu: ['ocb'] },
  { ma: 'MSB', bin: '970426', ten: 'MSB', tu: ['msb', 'maritimebank'] },
  { ma: 'SHB', bin: '970443', ten: 'SHB', tu: ['shb'] },
  { ma: 'EIB', bin: '970431', ten: 'Eximbank', tu: ['eximbank', 'eib'] },
  { ma: 'SCB', bin: '970429', ten: 'SCB', tu: ['scb'] },
  { ma: 'SEAB', bin: '970440', ten: 'SeABank', tu: ['seabank', 'seab'] },
  { ma: 'LPB', bin: '970449', ten: 'LPBank', tu: ['lpbank', 'lienvietpostbank', 'lpb'] },
  { ma: 'NCB', bin: '970419', ten: 'NCB', tu: ['ncb'] },
  { ma: 'PVCB', bin: '970412', ten: 'PVcomBank', tu: ['pvcombank', 'pvcb'] },
  { ma: 'BAB', bin: '970409', ten: 'BacABank', tu: ['bacabank', 'bab'] },
  { ma: 'ABB', bin: '970425', ten: 'ABBank', tu: ['abbank', 'abb'] },
  { ma: 'NAB', bin: '970428', ten: 'Nam A Bank', tu: ['namabank', 'nab'] },
  { ma: 'VAB', bin: '970427', ten: 'VietABank', tu: ['vietabank', 'vab'] },
  { ma: 'VBB', bin: '970433', ten: 'VietBank', tu: ['vietbank', 'vbb'] },
  { ma: 'KLB', bin: '970452', ten: 'KienlongBank', tu: ['kienlongbank', 'klb'] },
  { ma: 'BVB', bin: '970438', ten: 'BaoVietBank', tu: ['baovietbank', 'bvb'] },
  { ma: 'PGB', bin: '970430', ten: 'PGBank', tu: ['pgbank', 'pgb'] }
];

const chuanHoa = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase().replace(/(ngan hang|nh|tmcp|bank vn)\b/g, ' ').replace(/[^a-z0-9]/g, '');

/** Tìm ngân hàng theo tên người dùng gõ ("Vietcombank", "Ngân hàng MB", "VCB"...); không nhận ra thì trả null. */
export function timNganHang(ten: string | null | undefined) {
  const n = chuanHoa(ten ?? '');
  if (!n) return null;
  return NGAN_HANG.find(b => b.tu.includes(n)) ?? NGAN_HANG.find(b => b.tu.some(t => t.length >= 5 && n.includes(t))) ?? null;
}

const tlv = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;

/** CRC16/CCITT-FALSE theo chuẩn EMVCo (đa thức 0x1021, khởi tạo 0xFFFF). */
export function crc16(s: string): string {
  let crc = 0xffff;
  for (const b of Buffer.from(s, 'utf8')) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Chuỗi VietQR (chuyển nhanh NAPAS 247 đến tài khoản) kèm số tiền và nội dung cố định. */
export function taoChuoiVietQr(p: { bin: string; soTaiKhoan: string; soTien: number; noiDung: string }): string {
  const noiDung = p.noiDung.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').slice(0, 25);
  const goc = tlv('00', '01') + tlv('01', '12')
    + tlv('38', tlv('00', 'A000000727') + tlv('01', tlv('00', p.bin) + tlv('01', p.soTaiKhoan)) + tlv('02', 'QRIBFTTA'))
    + tlv('53', '704') + tlv('54', String(Math.round(p.soTien))) + tlv('58', 'VN') + tlv('62', tlv('08', noiDung)) + '6304';
  return goc + crc16(goc);
}

/** Ảnh QR (data URL PNG) tạo ngay trên máy chủ, không gọi dịch vụ ngoài nên không lộ số tài khoản cho bên thứ ba. */
export function anhQr(chuoi: string): Promise<string> {
  return QRCode.toDataURL(chuoi, { errorCorrectionLevel: 'M', margin: 1, width: 360 });
}
