import { Repositories } from '../dal/repositories.js';
import { LichPhong } from '../domain/homestay.js';
import { TrangThaiLich } from '../domain/enums.js';
import { LoiNghiepVu } from '../util/loi.js';
import { dsNgay } from '../util/ngay.js';

/**
 * Quản lý lịch phòng theo từng đêm (BR1, RBTV02, RBTV08).
 * Các hàm giả định đã khóa dòng PHONG trong cùng giao dịch (PhongRepository.timTheoMaVaKhoa)
 * nên việc "kiểm tra rồi ghi" không bị xen ngang bởi giao dịch khác.
 */
export class LichPhongService {
  /** Giữ chỗ các đêm [nhan, tra) cho đơn; ném lỗi nếu có đêm đã bị giữ/đặt/khóa. */
  async khoaLich(r: Repositories, maPhong: string, nhan: string, tra: string, maDon: string, trangThai = TrangThaiLich.DaGiuCho): Promise<void> {
    const co = new Map((await r.lichPhong.dsTheoKhoang(maPhong, nhan, tra)).map(l => [l.ngay, l]));
    for (const ngay of dsNgay(nhan, tra)) {
      const l = co.get(ngay);
      if (l && l.trangThai !== TrangThaiLich.Trong) {
        throw new LoiNghiepVu('Phòng đã có người đặt hoặc đã bị khóa trong khoảng ngày này. Vui lòng chọn ngày khác.', 'PHONG_BI_TRUNG');
      }
    }
    for (const ngay of dsNgay(nhan, tra)) {
      await r.lichPhong.luu(new LichPhong({ maPhong, ngay, maDon, trangThai, ghiChu: null }));
    }
  }
  /** Đơn đã cọc: các đêm chuyển từ 'DaGiuCho' sang 'DaDat'. */
  async chuyenDaDat(r: Repositories, maDon: string): Promise<void> {
    for (const l of await r.lichPhong.dsTheoDon(maDon)) {
      l.trangThai = TrangThaiLich.DaDat;
      await r.lichPhong.luu(l);
    }
  }
  /** Hủy/từ chối/khách không đến: giải phóng toàn bộ các đêm của đơn để mở bán lại. */
  async moKhoaTheoDon(r: Repositories, maDon: string): Promise<void> {
    for (const l of await r.lichPhong.dsTheoDon(maDon)) {
      l.trangThai = TrangThaiLich.Trong; l.maDon = null; l.ghiChu = null;
      await r.lichPhong.luu(l);
    }
  }
  /** Chủ khóa phòng thủ công; từ chối nếu có đêm đang gắn với đơn còn hiệu lực (UC QuanLyPhong, BR1). */
  async khoaThuCong(r: Repositories, maPhong: string, tu: string, den: string, ghiChu: string): Promise<void> {
    const co = new Map((await r.lichPhong.dsTheoKhoang(maPhong, tu, den)).map(l => [l.ngay, l]));
    for (const ngay of dsNgay(tu, den)) {
      const l = co.get(ngay);
      if (l && l.trangThai !== TrangThaiLich.Trong && l.trangThai !== TrangThaiLich.KhoaThuCong) {
        throw new LoiNghiepVu(`Không thể khóa ngày ${ngay}: đã có đơn đặt phòng còn hiệu lực.`, 'KHOA_TRUNG_DON');
      }
    }
    for (const ngay of dsNgay(tu, den)) {
      await r.lichPhong.luu(new LichPhong({ maPhong, ngay, maDon: null, trangThai: TrangThaiLich.KhoaThuCong, ghiChu: ghiChu || 'Chủ khóa phòng' }));
    }
  }
  async moKhoaThuCong(r: Repositories, maPhong: string, tu: string, den: string): Promise<void> {
    for (const l of await r.lichPhong.dsTheoKhoang(maPhong, tu, den)) {
      if (l.trangThai === TrangThaiLich.KhoaThuCong) {
        l.trangThai = TrangThaiLich.Trong; l.ghiChu = null;
        await r.lichPhong.luu(l);
      }
    }
  }
}
