/** Lỗi nghiệp vụ: thông điệp hiển thị trực tiếp cho người dùng. */
export class LoiNghiepVu extends Error {
  constructor(message: string, public readonly maLoi: string = 'NGHIEP_VU') {
    super(message);
    this.name = 'LoiNghiepVu';
  }
}
export class KhongTimThay extends LoiNghiepVu {
  constructor(message = 'Không tìm thấy dữ liệu yêu cầu') {
    super(message, 'KHONG_TIM_THAY');
    this.name = 'KhongTimThay';
  }
}
export class KhongDuQuyen extends LoiNghiepVu {
  constructor(message = 'Bạn không có quyền thực hiện thao tác này') {
    super(message, 'KHONG_DU_QUYEN');
    this.name = 'KhongDuQuyen';
  }
}
