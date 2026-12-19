import { Knex } from 'knex';

const CAU_HINH: Record<string, { bang: string; cot: string }> = {
  ND: { bang: 'NGUOIDUNG', cot: 'maNguoiDung' }, HS: { bang: 'HOMESTAY', cot: 'maHomestay' }, PH: { bang: 'PHONG', cot: 'maPhong' },
  BG: { bang: 'BANGGIA', cot: 'maBangGia' }, CSH: { bang: 'CHINHSACHHUY', cot: 'maChinhSach' }, DDP: { bang: 'DONDATPHONG', cot: 'maDon' },
  LS: { bang: 'LICHSUTRANGTHAI', cot: 'maLichSu' }, GD: { bang: 'GIAODICHTHANHTOAN', cot: 'maGiaoDich' },
  DD: { bang: 'DIEMDEN', cot: 'maDiemDen' }, TB: { bang: 'THONGBAO', cot: 'maThongBao' }, DT: { bang: 'DONDOITAC', cot: 'maDon' }, PHD: { bang: 'PHANHOIDANHGIA', cot: 'maPhanHoi' }, DG: { bang: 'DANHGIA', cot: 'maDanhGia' },
  CH: { bang: 'CAUHOI', cot: 'maCauHoi' }, PT: { bang: 'PHIEUHOTRO', cot: 'maPhieu' }, PP: { bang: 'PHANHOIPHIEU', cot: 'maPhanHoi' }, HT: { bang: 'HOITHOAI', cot: 'maHoiThoai' }, TN: { bang: 'TINNHAN', cot: 'maTinNhan' }
};
export type TienTo = keyof typeof CAU_HINH;

/**
 * Sinh mã định danh dạng <tiền tố><số thứ tự 4 chữ số> (ND0001, DDP0001...).
 * Bộ đếm giữ trong bộ nhớ, khởi tạo từ giá trị lớn nhất trong CSDL (mô hình một tiến trình).
 * Khi chạy nhiều tiến trình nên thay bằng SEQUENCE của SQL Server.
 */
export class MaTuDong {
  private bo = new Map<string, number>();
  constructor(private readonly knex: Knex) {}

  async tiepTheo(tienTo: TienTo, q: Knex | Knex.Transaction = this.knex): Promise<string> {
    const ch = CAU_HINH[tienTo];
    if (!this.bo.has(tienTo)) {
      const rows = await q(ch.bang).select(ch.cot);
      let max = 0;
      for (const r of rows) {
        const n = parseInt(String((r as any)[ch.cot]).slice(String(tienTo).length), 10);
        if (!Number.isNaN(n) && n > max) max = n;
      }
      this.bo.set(tienTo, max);
    }
    const n = this.bo.get(tienTo)! + 1;
    this.bo.set(tienTo, n);
    return `${tienTo}${String(n).padStart(4, '0')}`;
  }
}
