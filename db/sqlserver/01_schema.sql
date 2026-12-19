/* HomestayX - Script 1: tạo CSDL và 14 bảng (Chương 3, mục 3.2.1) - SQL Server 2019+ */
IF DB_ID(N'HomestayX') IS NULL CREATE DATABASE HomestayX COLLATE Vietnamese_CI_AS;
GO
USE HomestayX;
GO
CREATE TABLE NGUOIDUNG (
  maNguoiDung  VARCHAR(20)   NOT NULL PRIMARY KEY,
  hoTen        NVARCHAR(100) NOT NULL,
  email        VARCHAR(100)  NOT NULL UNIQUE,
  soDienThoai  VARCHAR(15)   NOT NULL,
  matKhauMaHoa VARCHAR(255)  NOT NULL,
  vaiTro       NVARCHAR(20)  NOT NULL CHECK (vaiTro IN (N'KhachHang',N'ChuHomestay',N'QuanTriVien')),
  ngayTao      DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  trangThaiTK  NVARCHAR(20)  NOT NULL DEFAULT N'HoatDong'
);
CREATE TABLE KHACHHANG (
  maKhachHang  VARCHAR(20) NOT NULL PRIMARY KEY REFERENCES NGUOIDUNG(maNguoiDung),
  cccdHoChieu  VARCHAR(20) NULL,
  diaChiLienHe NVARCHAR(255) NULL
);
CREATE TABLE CHUHOMESTAY (
  maChuHomestay VARCHAR(20) NOT NULL PRIMARY KEY REFERENCES NGUOIDUNG(maNguoiDung),
  soTaiKhoanNH  VARCHAR(30) NULL,
  tenNganHang   NVARCHAR(100) NULL,
  moTaChuNha    NVARCHAR(500) NULL
);
CREATE TABLE QUANTRIVIEN (
  maQuanTriVien VARCHAR(20) NOT NULL PRIMARY KEY REFERENCES NGUOIDUNG(maNguoiDung),
  capDoQuyen    NVARCHAR(30) NOT NULL,
  ghiChu        NVARCHAR(255) NULL
);
CREATE TABLE HOMESTAY (
  maHomestay    VARCHAR(20)   NOT NULL PRIMARY KEY,
  maChuHomestay VARCHAR(20)   NOT NULL REFERENCES CHUHOMESTAY(maChuHomestay),
  tenHomestay   NVARCHAR(150) NOT NULL,
  diaChi        NVARCHAR(255) NOT NULL,
  tinhThanh     NVARCHAR(100) NOT NULL,
  moTa          NVARCHAR(MAX) NULL,
  gioNhanPhong  TIME(0) NOT NULL DEFAULT '14:00',
  gioTraPhong   TIME(0) NOT NULL DEFAULT '12:00'
);
CREATE TABLE PHONG (
  maPhong      VARCHAR(20)   NOT NULL PRIMARY KEY,
  maHomestay   VARCHAR(20)   NOT NULL REFERENCES HOMESTAY(maHomestay),
  tenPhong     NVARCHAR(100) NOT NULL,
  loaiPhong    NVARCHAR(50)  NOT NULL,
  sucChua      INT           NOT NULL CHECK (sucChua > 0),
  moTa         NVARCHAR(MAX) NULL,
  danhSachAnh  NVARCHAR(MAX) NULL,
  trangThai    NVARCHAR(30)  NOT NULL DEFAULT N'HoatDong' CHECK (trangThai IN (N'HoatDong',N'BaoTri',N'NgungKinhDoanh'))
);
CREATE TABLE BANGGIA (
  maBangGia     VARCHAR(20)   NOT NULL PRIMARY KEY,
  maPhong       VARCHAR(20)   NOT NULL REFERENCES PHONG(maPhong),
  loaiNgay      NVARCHAR(30)  NOT NULL CHECK (loaiNgay IN (N'NgayThuong',N'CuoiTuan',N'NgayLe')),
  giaTien       DECIMAL(18,2) NOT NULL CHECK (giaTien > 0),
  ngayApDungTu  DATE NULL,
  ngayApDungDen DATE NULL,
  CONSTRAINT CK_BANGGIA_KhoangNgay CHECK (ngayApDungTu IS NULL OR ngayApDungDen IS NULL OR ngayApDungTu <= ngayApDungDen)
);
CREATE TABLE CHINHSACHHUY (
  maChinhSach    VARCHAR(20)  NOT NULL PRIMARY KEY,
  maHomestay     VARCHAR(20)  NOT NULL REFERENCES HOMESTAY(maHomestay),
  soNgayToiThieu INT          NOT NULL,
  soNgayToiDa    INT          NULL,
  tyLeHoan       DECIMAL(5,2) NOT NULL CHECK (tyLeHoan BETWEEN 0 AND 100),
  moTa           NVARCHAR(255) NULL
);
CREATE TABLE DONDATPHONG (
  maDon        VARCHAR(20)   NOT NULL PRIMARY KEY,
  maKhachHang  VARCHAR(20)   NOT NULL REFERENCES KHACHHANG(maKhachHang),
  maPhong      VARCHAR(20)   NOT NULL REFERENCES PHONG(maPhong),
  ngayNhan     DATE          NOT NULL,
  ngayTra      DATE          NOT NULL,
  soKhach      INT           NOT NULL CHECK (soKhach >= 1),
  tongTien     DECIMAL(18,2) NOT NULL,
  tienCoc      DECIMAL(18,2) NOT NULL,
  trangThai    NVARCHAR(30)  NOT NULL CHECK (trangThai IN (N'ChoXacNhan',N'DaXacNhan',N'DaCoc_DaThanhToan',N'DaNhanPhong',N'HoanTat',N'DaHuy')),
  lyDoHuy      NVARCHAR(255) NULL,
  ngayTao      DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  CONSTRAINT CK_DON_Ngay  CHECK (ngayTra > ngayNhan),
  CONSTRAINT CK_DON_Coc   CHECK (tienCoc > 0 AND tienCoc <= tongTien)
);
CREATE TABLE LICHPHONG (
  maPhong   VARCHAR(20)  NOT NULL REFERENCES PHONG(maPhong),
  ngay      DATE         NOT NULL,
  maDon     VARCHAR(20)  NULL REFERENCES DONDATPHONG(maDon),
  trangThai NVARCHAR(30) NOT NULL CHECK (trangThai IN (N'Trong',N'DaGiuCho',N'DaDat',N'KhoaThuCong')),
  ghiChu    NVARCHAR(255) NULL,
  CONSTRAINT PK_LICHPHONG PRIMARY KEY (maPhong, ngay)      -- RBTV01: một phòng - một ngày chỉ một dòng (BR1)
);
CREATE TABLE LICHSUTRANGTHAI (
  maLichSu     VARCHAR(20)  NOT NULL PRIMARY KEY,
  maDon        VARCHAR(20)  NOT NULL REFERENCES DONDATPHONG(maDon),
  trangThaiCu  NVARCHAR(30) NULL,
  trangThaiMoi NVARCHAR(30) NOT NULL,
  thoiDiem     DATETIME2    NOT NULL DEFAULT SYSDATETIME(),
  ghiChu       NVARCHAR(255) NULL
);
CREATE TABLE GIAODICHTHANHTOAN (
  maGiaoDich   VARCHAR(20)   NOT NULL PRIMARY KEY,
  maDon        VARCHAR(20)   NOT NULL REFERENCES DONDATPHONG(maDon),
  loaiGiaoDich NVARCHAR(30)  NOT NULL CHECK (loaiGiaoDich IN (N'DatCoc',N'ThanhToanConLai',N'HoanTien')),
  soTien       DECIMAL(18,2) NOT NULL CHECK (soTien > 0),
  phuongThuc   NVARCHAR(50)  NOT NULL CHECK (phuongThuc IN (N'CongThanhToan',N'ChuyenKhoan')),
  maThamChieu  VARCHAR(100)  NULL,
  thoiDiem     DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  trangThai    NVARCHAR(30)  NOT NULL CHECK (trangThai IN (N'ChoXuLy',N'ThanhCong',N'ThatBai'))
);
CREATE TABLE THONGBAO (
  maThongBao  VARCHAR(20)   NOT NULL PRIMARY KEY,
  maNguoiDung VARCHAR(20)   NOT NULL REFERENCES NGUOIDUNG(maNguoiDung),
  tieuDe      NVARCHAR(150) NOT NULL,
  noiDung     NVARCHAR(MAX) NOT NULL,
  thoiDiem    DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  daXem       BIT           NOT NULL DEFAULT 0
);
CREATE TABLE DIEMDEN (
  maDiemDen   VARCHAR(20)   NOT NULL PRIMARY KEY,
  tenDiemDen  NVARCHAR(100) NOT NULL UNIQUE,
  anhDaiDien  NVARCHAR(255) NULL,
  ngayTao     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE TABLE CAUHINH (                       -- cấu hình hiển thị, ví dụ ảnh nền trang bìa
  khoa        NVARCHAR(50)  NOT NULL PRIMARY KEY,
  giaTri      NVARCHAR(500) NOT NULL
);
CREATE TABLE CAUHOI (                        -- câu hỏi thường gặp (trang hỗ trợ, chatbot)
  maCauHoi    VARCHAR(20)   NOT NULL PRIMARY KEY,
  chuDe       NVARCHAR(60)  NOT NULL,
  cauHoi      NVARCHAR(255) NOT NULL,
  traLoi      NVARCHAR(MAX) NOT NULL,
  tuKhoa      NVARCHAR(300) NULL,
  thuTu       INT           NOT NULL DEFAULT 0
);
CREATE TABLE PHIEUHOTRO (
  maPhieu     VARCHAR(20)   NOT NULL PRIMARY KEY,
  maNguoiGui  VARCHAR(20)   NOT NULL REFERENCES NGUOIDUNG(maNguoiDung),
  chuDe       NVARCHAR(60)  NOT NULL,
  tieuDe      NVARCHAR(150) NOT NULL,
  trangThai   NVARCHAR(20)  NOT NULL CHECK (trangThai IN ('Mo','DaTraLoi','Dong')),
  ngayTao     DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  ngayCapNhat DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE TABLE PHANHOIPHIEU (
  maPhanHoi   VARCHAR(20)   NOT NULL PRIMARY KEY,
  maPhieu     VARCHAR(20)   NOT NULL REFERENCES PHIEUHOTRO(maPhieu),
  maNguoiGui  VARCHAR(20)   NOT NULL REFERENCES NGUOIDUNG(maNguoiDung),
  noiDung     NVARCHAR(MAX) NOT NULL,
  ngayTao     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE TABLE HOITHOAI (                      -- trò chuyện: HoTro (chatbot/quản trị) hoặc ChuHomestay (khách nhắn chủ)
  maHoiThoai     VARCHAR(20)  NOT NULL PRIMARY KEY,
  loai           NVARCHAR(20) NOT NULL CHECK (loai IN ('HoTro','ChuHomestay')),
  maNguoiMo      VARCHAR(20)  NOT NULL REFERENCES NGUOIDUNG(maNguoiDung),
  maDoiTac       VARCHAR(20)  NULL REFERENCES NGUOIDUNG(maNguoiDung),
  maHomestay     VARCHAR(20)  NULL REFERENCES HOMESTAY(maHomestay),
  chuyenNhanVien BIT          NOT NULL DEFAULT 0,
  soLanKhongHieu INT          NOT NULL DEFAULT 0,
  ngayCapNhat    DATETIME2    NOT NULL DEFAULT SYSDATETIME(),
  nguoiMoDaDoc   BIT          NOT NULL DEFAULT 1,
  doiTacDaDoc    BIT          NOT NULL DEFAULT 1
);
CREATE TABLE TINNHAN (
  maTinNhan   VARCHAR(20)   NOT NULL PRIMARY KEY,
  maHoiThoai  VARCHAR(20)   NOT NULL REFERENCES HOITHOAI(maHoiThoai),
  vaiTroGui   NVARCHAR(10)  NOT NULL CHECK (vaiTroGui IN ('khach','chu','quantri','bot','ai')),
  maNguoiGui  VARCHAR(20)   NULL REFERENCES NGUOIDUNG(maNguoiDung),
  noiDung     NVARCHAR(MAX) NOT NULL,
  ngayTao     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE INDEX IX_TINNHAN_HT ON TINNHAN(maHoiThoai, ngayTao);
CREATE TABLE DONDOITAC (
  maDon             VARCHAR(20)   NOT NULL PRIMARY KEY,
  maNguoiGui        VARCHAR(20)   NOT NULL REFERENCES NGUOIDUNG(maNguoiDung),
  tenKinhDoanh      NVARCHAR(150) NOT NULL,
  soDienThoaiLienHe NVARCHAR(15)  NOT NULL,
  diaChiKinhDoanh   NVARCHAR(255) NOT NULL,
  gioiThieu         NVARCHAR(MAX) NULL,
  soTaiKhoanNH      NVARCHAR(30)  NOT NULL,
  tenNganHang       NVARCHAR(100) NOT NULL,
  trangThai         NVARCHAR(30)  NOT NULL CHECK (trangThai IN (N'ChoDuyet',N'DaDuyet',N'TuChoi')),
  lyDoTuChoi        NVARCHAR(MAX) NULL,
  maQuanTriVien     VARCHAR(20)   NULL REFERENCES QUANTRIVIEN(maQuanTriVien),
  ngayGui           DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  ngayXuLy          DATETIME2     NULL
);
CREATE TABLE DANHGIA (
  maDanhGia   VARCHAR(20)   NOT NULL PRIMARY KEY,
  maDon       VARCHAR(20)   NOT NULL UNIQUE REFERENCES DONDATPHONG(maDon),   -- mỗi đơn một đánh giá
  maKhachHang VARCHAR(20)   NOT NULL REFERENCES KHACHHANG(maKhachHang),
  diem        INT           NOT NULL CHECK (diem BETWEEN 1 AND 10),
  nhanXet     NVARCHAR(1000) NULL,
  ngayTao     DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  daAn        BIT           NOT NULL DEFAULT 0                                 -- quản trị viên ẩn đánh giá vi phạm
);
CREATE TABLE PHANHOIDANHGIA (
  maPhanHoi   VARCHAR(20)   NOT NULL PRIMARY KEY,
  maDanhGia   VARCHAR(20)   NOT NULL REFERENCES DANHGIA(maDanhGia),
  maNguoiDung VARCHAR(20)   NOT NULL REFERENCES NGUOIDUNG(maNguoiDung),
  noiDung     NVARCHAR(500) NOT NULL,
  ngayTao     DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
  daAn        BIT           NOT NULL DEFAULT 0
);
GO
-- Chỉ mục phục vụ NFR1 (tìm phòng trống < 3 giây với ~1.000 phòng)
CREATE INDEX ix_phong_homestay   ON PHONG(maHomestay, trangThai);
CREATE INDEX ix_don_phong_ngay   ON DONDATPHONG(maPhong, ngayNhan, ngayTra);
CREATE INDEX ix_don_khach        ON DONDATPHONG(maKhachHang);
CREATE INDEX ix_tb_nguoi         ON THONGBAO(maNguoiDung, daXem);
CREATE INDEX ix_phanhoi_dg       ON PHANHOIDANHGIA(maDanhGia);
CREATE INDEX ix_homestay_tinh    ON HOMESTAY(tinhThanh);
CREATE INDEX ix_giaodich_don     ON GIAODICHTHANHTOAN(maDon);
GO
