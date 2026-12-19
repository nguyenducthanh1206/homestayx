import { Knex } from 'knex';

/**
 * Tạo lược đồ 14 bảng của Chương 3 (mục 3.2.1) bằng knex.
 * - SQLite: dùng khi chạy thử (DB_CLIENT=sqlite).
 * - SQL Server: nên chạy script db/sqlserver/*.sql (có thêm trigger, stored procedure).
 */
export async function taoLuocDo(k: Knex, laSqlite: boolean): Promise<void> {
  if (await k.schema.hasTable('NGUOIDUNG')) return;
  const nvc = (t: Knex.CreateTableBuilder, ten: string, dai: number) => t.string(ten, dai);
  const ma = (t: Knex.CreateTableBuilder, ten: string) => t.string(ten, 20);
  const gio = (t: Knex.CreateTableBuilder, ten: string) => (laSqlite ? t.string(ten, 8) : t.time(ten));
  const dt = (t: Knex.CreateTableBuilder, ten: string) => t.datetime(ten, { useTz: false });
  const text = (t: Knex.CreateTableBuilder, ten: string) => t.text(ten);

  await k.schema.createTable('NGUOIDUNG', t => {
    ma(t, 'maNguoiDung').primary();
    nvc(t, 'hoTen', 100).notNullable();
    t.string('email', 100).notNullable().unique();
    t.string('soDienThoai', 15).notNullable();
    t.string('matKhauMaHoa', 255).notNullable();
    nvc(t, 'vaiTro', 20).notNullable();
    dt(t, 'ngayTao').notNullable();
    nvc(t, 'trangThaiTK', 20).notNullable().defaultTo('HoatDong');
    t.check("?? in ('KhachHang','ChuHomestay','QuanTriVien')", ['vaiTro']);
  });
  await k.schema.createTable('KHACHHANG', t => {
    ma(t, 'maKhachHang').primary().references('maNguoiDung').inTable('NGUOIDUNG');
    t.string('cccdHoChieu', 20).nullable();
    nvc(t, 'diaChiLienHe', 255).nullable();
  });
  await k.schema.createTable('CHUHOMESTAY', t => {
    ma(t, 'maChuHomestay').primary().references('maNguoiDung').inTable('NGUOIDUNG');
    t.string('soTaiKhoanNH', 30).nullable();
    nvc(t, 'tenNganHang', 100).nullable();
    nvc(t, 'moTaChuNha', 500).nullable();
  });
  await k.schema.createTable('QUANTRIVIEN', t => {
    ma(t, 'maQuanTriVien').primary().references('maNguoiDung').inTable('NGUOIDUNG');
    nvc(t, 'capDoQuyen', 30).notNullable();
    nvc(t, 'ghiChu', 255).nullable();
  });
  await k.schema.createTable('HOMESTAY', t => {
    ma(t, 'maHomestay').primary();
    ma(t, 'maChuHomestay').notNullable().references('maChuHomestay').inTable('CHUHOMESTAY');
    nvc(t, 'tenHomestay', 150).notNullable();
    nvc(t, 'diaChi', 255).notNullable();
    nvc(t, 'tinhThanh', 100).notNullable();
    text(t, 'moTa').nullable();
    gio(t, 'gioNhanPhong').notNullable();
    gio(t, 'gioTraPhong').notNullable();
  });
  await k.schema.createTable('PHONG', t => {
    ma(t, 'maPhong').primary();
    ma(t, 'maHomestay').notNullable().references('maHomestay').inTable('HOMESTAY');
    nvc(t, 'tenPhong', 100).notNullable();
    nvc(t, 'loaiPhong', 50).notNullable();
    t.integer('sucChua').notNullable();
    text(t, 'moTa').nullable();
    text(t, 'danhSachAnh').nullable();
    nvc(t, 'trangThai', 30).notNullable().defaultTo('HoatDong');
    t.check('?? > 0', ['sucChua']);
    t.check("?? in ('HoatDong','BaoTri','NgungKinhDoanh')", ['trangThai']);
  });
  await k.schema.createTable('BANGGIA', t => {
    ma(t, 'maBangGia').primary();
    ma(t, 'maPhong').notNullable().references('maPhong').inTable('PHONG');
    nvc(t, 'loaiNgay', 30).notNullable();
    t.decimal('giaTien', 18, 2).notNullable();
    t.date('ngayApDungTu').nullable();
    t.date('ngayApDungDen').nullable();
    t.check('?? > 0', ['giaTien']);
    t.check("?? in ('NgayThuong','CuoiTuan','NgayLe')", ['loaiNgay']);
  });
  await k.schema.createTable('CHINHSACHHUY', t => {
    ma(t, 'maChinhSach').primary();
    ma(t, 'maHomestay').notNullable().references('maHomestay').inTable('HOMESTAY');
    t.integer('soNgayToiThieu').notNullable();
    t.integer('soNgayToiDa').nullable();
    t.decimal('tyLeHoan', 5, 2).notNullable();
    nvc(t, 'moTa', 255).nullable();
    t.check('?? between 0 and 100', ['tyLeHoan']);
  });
  await k.schema.createTable('DONDATPHONG', t => {
    ma(t, 'maDon').primary();
    ma(t, 'maKhachHang').notNullable().references('maKhachHang').inTable('KHACHHANG');
    ma(t, 'maPhong').notNullable().references('maPhong').inTable('PHONG');
    t.date('ngayNhan').notNullable();
    t.date('ngayTra').notNullable();
    t.integer('soKhach').notNullable();
    t.decimal('tongTien', 18, 2).notNullable();
    t.decimal('tienCoc', 18, 2).notNullable();
    nvc(t, 'trangThai', 30).notNullable();
    nvc(t, 'lyDoHuy', 255).nullable();
    dt(t, 'ngayTao').notNullable();
    t.check('?? > ??', ['ngayTra', 'ngayNhan']);
    t.check('?? >= 1', ['soKhach']);
    t.check('?? > 0 and ?? <= ??', ['tienCoc', 'tienCoc', 'tongTien']);
    t.check("?? in ('ChoXacNhan','DaXacNhan','DaCoc_DaThanhToan','DaNhanPhong','HoanTat','DaHuy')", ['trangThai']);
  });
  await k.schema.createTable('LICHPHONG', t => {
    ma(t, 'maPhong').notNullable().references('maPhong').inTable('PHONG');
    t.date('ngay').notNullable();
    ma(t, 'maDon').nullable().references('maDon').inTable('DONDATPHONG');
    nvc(t, 'trangThai', 30).notNullable();
    nvc(t, 'ghiChu', 255).nullable();
    t.primary(['maPhong', 'ngay']);
    t.check("?? in ('Trong','DaGiuCho','DaDat','KhoaThuCong')", ['trangThai']);
  });
  await k.schema.createTable('LICHSUTRANGTHAI', t => {
    ma(t, 'maLichSu').primary();
    ma(t, 'maDon').notNullable().references('maDon').inTable('DONDATPHONG');
    nvc(t, 'trangThaiCu', 30).nullable();
    nvc(t, 'trangThaiMoi', 30).notNullable();
    dt(t, 'thoiDiem').notNullable();
    nvc(t, 'ghiChu', 255).nullable();
  });
  await k.schema.createTable('GIAODICHTHANHTOAN', t => {
    ma(t, 'maGiaoDich').primary();
    ma(t, 'maDon').notNullable().references('maDon').inTable('DONDATPHONG');
    nvc(t, 'loaiGiaoDich', 30).notNullable();
    t.decimal('soTien', 18, 2).notNullable();
    nvc(t, 'phuongThuc', 50).notNullable();
    t.string('maThamChieu', 100).nullable();
    dt(t, 'thoiDiem').notNullable();
    nvc(t, 'trangThai', 30).notNullable();
    t.check('?? > 0', ['soTien']);
    t.check("?? in ('DatCoc','ThanhToanConLai','HoanTien')", ['loaiGiaoDich']);
    t.check("?? in ('CongThanhToan','ChuyenKhoan')", ['phuongThuc']);
    t.check("?? in ('ChoXuLy','ThanhCong','ThatBai')", ['trangThai']);
  });
  await k.schema.createTable('THONGBAO', t => {
    ma(t, 'maThongBao').primary();
    ma(t, 'maNguoiDung').notNullable().references('maNguoiDung').inTable('NGUOIDUNG');
    nvc(t, 'tieuDe', 150).notNullable();
    text(t, 'noiDung').notNullable();
    dt(t, 'thoiDiem').notNullable();
    t.boolean('daXem').notNullable().defaultTo(false);
  });
  await k.schema.createTable('DIEMDEN', t => {
    ma(t, 'maDiemDen').primary();
    nvc(t, 'tenDiemDen', 100).notNullable().unique();
    nvc(t, 'anhDaiDien', 255).nullable();
    dt(t, 'ngayTao').notNullable();
  });
  await k.schema.createTable('CAUHINH', t => {
    nvc(t, 'khoa', 50).primary();
    nvc(t, 'giaTri', 500).notNullable();
  });
  await k.schema.createTable('CAUHOI', t => {
    ma(t, 'maCauHoi').primary();
    nvc(t, 'chuDe', 60).notNullable();
    nvc(t, 'cauHoi', 255).notNullable();
    text(t, 'traLoi').notNullable();
    nvc(t, 'tuKhoa', 300).nullable();
    t.integer('thuTu').notNullable().defaultTo(0);
  });
  await k.schema.createTable('PHIEUHOTRO', t => {
    ma(t, 'maPhieu').primary();
    ma(t, 'maNguoiGui').notNullable().references('maNguoiDung').inTable('NGUOIDUNG');
    nvc(t, 'chuDe', 60).notNullable();
    nvc(t, 'tieuDe', 150).notNullable();
    nvc(t, 'trangThai', 20).notNullable();
    dt(t, 'ngayTao').notNullable();
    dt(t, 'ngayCapNhat').notNullable();
    t.check("?? in ('Mo','DaTraLoi','Dong')", ['trangThai']);
  });
  await k.schema.createTable('PHANHOIPHIEU', t => {
    ma(t, 'maPhanHoi').primary();
    ma(t, 'maPhieu').notNullable().references('maPhieu').inTable('PHIEUHOTRO');
    ma(t, 'maNguoiGui').notNullable().references('maNguoiDung').inTable('NGUOIDUNG');
    text(t, 'noiDung').notNullable();
    dt(t, 'ngayTao').notNullable();
  });
  await k.schema.createTable('HOITHOAI', t => {
    ma(t, 'maHoiThoai').primary();
    nvc(t, 'loai', 20).notNullable();
    ma(t, 'maNguoiMo').notNullable().references('maNguoiDung').inTable('NGUOIDUNG');
    ma(t, 'maDoiTac').nullable().references('maNguoiDung').inTable('NGUOIDUNG');
    ma(t, 'maHomestay').nullable().references('maHomestay').inTable('HOMESTAY');
    t.boolean('chuyenNhanVien').notNullable().defaultTo(false);
    t.integer('soLanKhongHieu').notNullable().defaultTo(0);
    dt(t, 'ngayCapNhat').notNullable();
    t.boolean('nguoiMoDaDoc').notNullable().defaultTo(true);
    t.boolean('doiTacDaDoc').notNullable().defaultTo(true);
    t.check("?? in ('HoTro','ChuHomestay')", ['loai']);
  });
  await k.schema.createTable('TINNHAN', t => {
    ma(t, 'maTinNhan').primary();
    ma(t, 'maHoiThoai').notNullable().references('maHoiThoai').inTable('HOITHOAI');
    nvc(t, 'vaiTroGui', 10).notNullable();
    ma(t, 'maNguoiGui').nullable().references('maNguoiDung').inTable('NGUOIDUNG');
    text(t, 'noiDung').notNullable();
    dt(t, 'ngayTao').notNullable();
    t.check("?? in ('khach','chu','quantri','bot','ai')", ['vaiTroGui']);
  });
  await k.schema.createTable('DONDOITAC', t => {
    ma(t, 'maDon').primary();
    ma(t, 'maNguoiGui').notNullable().references('maNguoiDung').inTable('NGUOIDUNG');
    nvc(t, 'tenKinhDoanh', 150).notNullable();
    nvc(t, 'soDienThoaiLienHe', 15).notNullable();
    nvc(t, 'diaChiKinhDoanh', 255).notNullable();
    text(t, 'gioiThieu').nullable();
    nvc(t, 'soTaiKhoanNH', 30).notNullable();
    nvc(t, 'tenNganHang', 100).notNullable();
    nvc(t, 'trangThai', 30).notNullable();
    text(t, 'lyDoTuChoi').nullable();
    ma(t, 'maQuanTriVien').nullable().references('maQuanTriVien').inTable('QUANTRIVIEN');
    dt(t, 'ngayGui').notNullable();
    dt(t, 'ngayXuLy').nullable();
    t.check("?? in ('ChoDuyet','DaDuyet','TuChoi')", ['trangThai']);
  });

  await k.schema.createTable('DANHGIA', t => {
    ma(t, 'maDanhGia').primary();
    ma(t, 'maDon').notNullable().unique().references('maDon').inTable('DONDATPHONG');
    ma(t, 'maKhachHang').notNullable().references('maKhachHang').inTable('KHACHHANG');
    t.integer('diem').notNullable();
    nvc(t, 'nhanXet', 1000).nullable();
    dt(t, 'ngayTao').notNullable();
    t.boolean('daAn').notNullable().defaultTo(false);
    t.check('?? between 1 and 10', ['diem']);
  });
  await k.schema.createTable('PHANHOIDANHGIA', t => {
    ma(t, 'maPhanHoi').primary();
    ma(t, 'maDanhGia').notNullable().references('maDanhGia').inTable('DANHGIA');
    ma(t, 'maNguoiDung').notNullable().references('maNguoiDung').inTable('NGUOIDUNG');
    nvc(t, 'noiDung', 500).notNullable();
    dt(t, 'ngayTao').notNullable();
    t.boolean('daAn').notNullable().defaultTo(false);
  });

  // Chỉ mục phục vụ NFR1 (tìm kiếm phòng trống < 3 giây với ~1.000 phòng)
  await k.schema.alterTable('PHONG', t => t.index(['maHomestay', 'trangThai'], 'ix_phong_homestay'));
  await k.schema.alterTable('DONDATPHONG', t => {
    t.index(['maPhong', 'ngayNhan', 'ngayTra'], 'ix_don_phong_ngay');
    t.index(['maKhachHang'], 'ix_don_khach');
  });
  await k.schema.alterTable('THONGBAO', t => t.index(['maNguoiDung', 'daXem'], 'ix_tb_nguoi'));
  await k.schema.alterTable('PHANHOIDANHGIA', t => t.index(['maDanhGia'], 'ix_phanhoi_dg'));
  await k.schema.alterTable('HOMESTAY', t => t.index(['tinhThanh'], 'ix_homestay_tinh'));
}

