export enum VaiTro { KhachHang = 'KhachHang', ChuHomestay = 'ChuHomestay', QuanTriVien = 'QuanTriVien' }
export enum TrangThaiTaiKhoan { HoatDong = 'HoatDong', TamKhoa = 'TamKhoa' }
export enum TrangThaiPhong { HoatDong = 'HoatDong', BaoTri = 'BaoTri', NgungKinhDoanh = 'NgungKinhDoanh' }
export enum LoaiNgay { NgayThuong = 'NgayThuong', CuoiTuan = 'CuoiTuan', NgayLe = 'NgayLe' }
export enum TrangThaiLich { Trong = 'Trong', DaGiuCho = 'DaGiuCho', DaDat = 'DaDat', KhoaThuCong = 'KhoaThuCong' }

/** Vòng đời đơn đặt phòng - quy tắc BR5. */
export enum TrangThaiDon {
  ChoXacNhan = 'ChoXacNhan',
  DaXacNhan = 'DaXacNhan',
  DaCoc = 'DaCoc_DaThanhToan',
  DaNhanPhong = 'DaNhanPhong',
  HoanTat = 'HoanTat',
  DaHuy = 'DaHuy'
}
export enum LoaiGiaoDich { DatCoc = 'DatCoc', ThanhToanConLai = 'ThanhToanConLai', HoanTien = 'HoanTien' }
export enum PhuongThucThanhToan { CongThanhToan = 'CongThanhToan', ChuyenKhoan = 'ChuyenKhoan' }
export enum TrangThaiGiaoDich { ChoXuLy = 'ChoXuLy', ThanhCong = 'ThanhCong', ThatBai = 'ThatBai' }
export enum TrangThaiDonDoiTac { ChoDuyet = 'ChoDuyet', DaDuyet = 'DaDuyet', TuChoi = 'TuChoi' }

export const NHAN_TRANG_THAI_DON: Record<TrangThaiDon, string> = {
  [TrangThaiDon.ChoXacNhan]: 'Chờ xác nhận',
  [TrangThaiDon.DaXacNhan]: 'Đã xác nhận',
  [TrangThaiDon.DaCoc]: 'Đã cọc',
  [TrangThaiDon.DaNhanPhong]: 'Đã nhận phòng',
  [TrangThaiDon.HoanTat]: 'Hoàn tất',
  [TrangThaiDon.DaHuy]: 'Đã hủy'
};
export const NHAN_TRANG_THAI_DOI_TAC: Record<TrangThaiDonDoiTac, string> = {
  [TrangThaiDonDoiTac.ChoDuyet]: 'Chờ duyệt',
  [TrangThaiDonDoiTac.DaDuyet]: 'Đã duyệt',
  [TrangThaiDonDoiTac.TuChoi]: 'Từ chối'
};
export const NHAN_LOAI_NGAY: Record<LoaiNgay, string> = {
  [LoaiNgay.NgayThuong]: 'Ngày thường',
  [LoaiNgay.CuoiTuan]: 'Cuối tuần',
  [LoaiNgay.NgayLe]: 'Ngày lễ'
};
