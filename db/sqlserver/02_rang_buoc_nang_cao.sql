/* HomestayX - Script 2: trigger kiểm tra, hàm tính tiền, thủ tục (RBTV05-RBTV10).
   Phân công trách nhiệm: tầng BLL (Node/TypeScript) ghi LICHSUTRANGTHAI và đồng bộ LICHPHONG;
   trigger chỉ đóng vai trò "chốt chặn" cuối cùng, chặn dữ liệu sai khi có thao tác ngoài ứng dụng. */
USE HomestayX;
GO
/* Hàm: tổng tiền theo từng đêm (ngày thường/cuối tuần = đêm thứ Sáu, thứ Bảy/ngày lễ). Ngày lễ ưu tiên cao nhất. */
CREATE OR ALTER FUNCTION fn_TinhTongTienDatPhong (@maPhong VARCHAR(20), @ngayNhan DATE, @ngayTra DATE)
RETURNS DECIMAL(18,2)
AS
BEGIN
  DECLARE @tong DECIMAL(18,2) = 0, @d DATE = @ngayNhan;
  WHILE @d < @ngayTra
  BEGIN
    DECLARE @gia DECIMAL(18,2) = NULL;
    SELECT TOP 1 @gia = giaTien FROM BANGGIA
     WHERE maPhong = @maPhong AND loaiNgay = N'NgayLe' AND @d BETWEEN ngayApDungTu AND ngayApDungDen
     ORDER BY ngayApDungTu DESC;
    -- 01/01/1900 là thứ Hai: dư 4 = thứ Sáu, 5 = thứ Bảy (độc lập với SET DATEFIRST)
    IF @gia IS NULL AND (DATEDIFF(DAY, '19000101', @d) % 7) IN (4, 5)
      SELECT TOP 1 @gia = giaTien FROM BANGGIA WHERE maPhong = @maPhong AND loaiNgay = N'CuoiTuan';
    IF @gia IS NULL SELECT TOP 1 @gia = giaTien FROM BANGGIA WHERE maPhong = @maPhong AND loaiNgay = N'NgayThuong';
    SET @tong += ISNULL(@gia, 0);
    SET @d = DATEADD(DAY, 1, @d);
  END
  RETURN @tong;
END;
GO
/* Hàm: tiền hoàn theo chính sách hủy (BR3) */
CREATE OR ALTER FUNCTION fn_TinhTienHoan (@maDon VARCHAR(20), @ngayHuy DATE)
RETURNS DECIMAL(18,2)
AS
BEGIN
  DECLARE @daCoc DECIMAL(18,2), @ty DECIMAL(5,2) = 0, @truoc INT;
  SELECT @daCoc = ISNULL(SUM(gd.soTien),0) FROM GIAODICHTHANHTOAN gd
   WHERE gd.maDon = @maDon AND gd.loaiGiaoDich = N'DatCoc' AND gd.trangThai = N'ThanhCong';
  SELECT @truoc = DATEDIFF(DAY, @ngayHuy, d.ngayNhan) FROM DONDATPHONG d WHERE d.maDon = @maDon;
  SELECT TOP 1 @ty = cs.tyLeHoan
    FROM DONDATPHONG d JOIN PHONG p ON p.maPhong = d.maPhong
    JOIN CHINHSACHHUY cs ON cs.maHomestay = p.maHomestay
   WHERE d.maDon = @maDon AND @truoc >= cs.soNgayToiThieu AND (cs.soNgayToiDa IS NULL OR @truoc <= cs.soNgayToiDa)
   ORDER BY cs.soNgayToiThieu DESC;
  RETURN ROUND(@daCoc * @ty / 100.0, 0);
END;
GO
/* RBTV05/06: chuyển trạng thái đơn chỉ theo vòng đời hợp lệ (BR5) */
CREATE OR ALTER TRIGGER trg_KiemTraChuyenTrangThaiDon ON DONDATPHONG AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(trangThai) AND EXISTS (
    SELECT 1 FROM inserted i JOIN deleted d ON d.maDon = i.maDon
    WHERE i.trangThai <> d.trangThai AND NOT (
         (d.trangThai = N'ChoXacNhan'       AND i.trangThai IN (N'DaXacNhan', N'DaHuy'))
      OR (d.trangThai = N'DaXacNhan'        AND i.trangThai IN (N'DaCoc_DaThanhToan', N'DaHuy'))
      OR (d.trangThai = N'DaCoc_DaThanhToan' AND i.trangThai IN (N'DaNhanPhong', N'DaHuy'))
      OR (d.trangThai = N'DaNhanPhong'      AND i.trangThai = N'HoanTat')))
  BEGIN
    RAISERROR(N'Chuyển trạng thái đơn đặt phòng không hợp lệ (BR5).', 16, 1);
    ROLLBACK TRANSACTION;
  END
END;
GO
/* RBTV07: số khách không vượt sức chứa */
CREATE OR ALTER TRIGGER trg_KiemTraSucChua ON DONDATPHONG AFTER INSERT, UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM inserted i JOIN PHONG p ON p.maPhong = i.maPhong WHERE i.soKhach > p.sucChua)
  BEGIN
    RAISERROR(N'Số khách vượt quá sức chứa của phòng.', 16, 1);
    ROLLBACK TRANSACTION;
  END
END;
GO
/* RBTV08 (BR1): không cho một đơn chưa hủy chiếm ngày đã thuộc đơn khác (chốt chặn cho LICHPHONG) */
CREATE OR ALTER TRIGGER trg_KiemTraTrungLichPhong ON LICHPHONG AFTER INSERT, UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (
    SELECT 1 FROM inserted i JOIN DONDATPHONG d ON d.maDon = i.maDon
    WHERE d.trangThai = N'DaHuy' AND i.trangThai IN (N'DaGiuCho', N'DaDat'))
  BEGIN
    RAISERROR(N'Không thể giữ lịch phòng cho đơn đã hủy.', 16, 1);
    ROLLBACK TRANSACTION;
  END
  IF EXISTS (
    SELECT 1 FROM inserted i JOIN DONDATPHONG d ON d.maDon = i.maDon
    WHERE i.trangThai IN (N'DaGiuCho', N'DaDat') AND (i.ngay < d.ngayNhan OR i.ngay >= d.ngayTra))
  BEGIN
    RAISERROR(N'Ngày giữ chỗ nằm ngoài khoảng ngày của đơn.', 16, 1);
    ROLLBACK TRANSACTION;
  END
END;
GO
/* RBTV09: chỉ ghi nhận đặt cọc thành công khi đơn đã được chủ xác nhận (BR2) */
CREATE OR ALTER TRIGGER trg_KiemTraDatCoc ON GIAODICHTHANHTOAN AFTER INSERT, UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM inserted i JOIN DONDATPHONG d ON d.maDon = i.maDon
             WHERE i.loaiGiaoDich = N'DatCoc' AND i.trangThai = N'ThanhCong'
               AND d.trangThai NOT IN (N'DaXacNhan', N'DaCoc_DaThanhToan', N'DaNhanPhong', N'HoanTat', N'DaHuy'))
  BEGIN
    RAISERROR(N'Chỉ được đặt cọc sau khi chủ homestay xác nhận đơn (BR2).', 16, 1);
    ROLLBACK TRANSACTION;
  END
END;
GO
/* Thủ tục: tạo đơn đặt phòng trong một giao dịch, khóa dòng PHONG để chống đặt trùng (BR1) */
CREATE OR ALTER PROCEDURE sp_TaoDonDatPhong
  @maDon VARCHAR(20), @maKhachHang VARCHAR(20), @maPhong VARCHAR(20),
  @ngayNhan DATE, @ngayTra DATE, @soKhach INT, @tyLeCoc DECIMAL(5,4) = 0.30
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRAN;
  DECLARE @suc INT, @tt NVARCHAR(30);
  SELECT @suc = sucChua, @tt = trangThai FROM PHONG WITH (UPDLOCK, HOLDLOCK) WHERE maPhong = @maPhong;
  IF @suc IS NULL OR @tt <> N'HoatDong' THROW 50001, N'Phòng không tồn tại hoặc không hoạt động.', 1;
  IF @soKhach > @suc THROW 50002, N'Số khách vượt quá sức chứa.', 1;
  IF EXISTS (SELECT 1 FROM LICHPHONG WHERE maPhong = @maPhong AND ngay >= @ngayNhan AND ngay < @ngayTra AND trangThai <> N'Trong')
    THROW 50003, N'Phòng đã có người đặt hoặc bị khóa trong khoảng ngày này.', 1;
  DECLARE @tong DECIMAL(18,2) = dbo.fn_TinhTongTienDatPhong(@maPhong, @ngayNhan, @ngayTra);
  INSERT DONDATPHONG(maDon, maKhachHang, maPhong, ngayNhan, ngayTra, soKhach, tongTien, tienCoc, trangThai)
  VALUES (@maDon, @maKhachHang, @maPhong, @ngayNhan, @ngayTra, @soKhach, @tong, ROUND(@tong*@tyLeCoc,0), N'ChoXacNhan');
  DECLARE @d DATE = @ngayNhan;
  WHILE @d < @ngayTra
  BEGIN
    MERGE LICHPHONG AS t USING (SELECT @maPhong AS maPhong, @d AS ngay) s ON t.maPhong = s.maPhong AND t.ngay = s.ngay
    WHEN MATCHED THEN UPDATE SET maDon = @maDon, trangThai = N'DaGiuCho'
    WHEN NOT MATCHED THEN INSERT (maPhong, ngay, maDon, trangThai) VALUES (@maPhong, @d, @maDon, N'DaGiuCho');
    SET @d = DATEADD(DAY, 1, @d);
  END
  INSERT LICHSUTRANGTHAI(maLichSu, maDon, trangThaiCu, trangThaiMoi, ghiChu)
  VALUES ('LS' + RIGHT('00000000' + CAST(ABS(CHECKSUM(NEWID())) % 100000000 AS VARCHAR(8)), 8), @maDon, NULL, N'ChoXacNhan', N'Tạo đơn');
  COMMIT;
END;
GO
/* Thủ tục: hủy đơn - giải phóng lịch, tính tiền hoàn theo chính sách (BR3) */
CREATE OR ALTER PROCEDURE sp_HuyDonDatPhong @maDon VARCHAR(20), @lyDo NVARCHAR(255) = NULL
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRAN;
  DECLARE @cu NVARCHAR(30), @hoan DECIMAL(18,2);
  SELECT @cu = trangThai FROM DONDATPHONG WITH (UPDLOCK) WHERE maDon = @maDon;
  IF @cu IS NULL THROW 50010, N'Không tìm thấy đơn.', 1;
  IF @cu IN (N'DaNhanPhong', N'HoanTat', N'DaHuy') THROW 50011, N'Đơn ở trạng thái này không thể hủy.', 1;
  SET @hoan = dbo.fn_TinhTienHoan(@maDon, CAST(SYSDATETIME() AS DATE));
  UPDATE DONDATPHONG SET trangThai = N'DaHuy', lyDoHuy = @lyDo WHERE maDon = @maDon;
  UPDATE LICHPHONG SET trangThai = N'Trong', maDon = NULL WHERE maDon = @maDon;
  IF @hoan > 0
    INSERT GIAODICHTHANHTOAN(maGiaoDich, maDon, loaiGiaoDich, soTien, phuongThuc, maThamChieu, trangThai)
    VALUES ('GD' + RIGHT('00000000' + CAST(ABS(CHECKSUM(NEWID())) % 100000000 AS VARCHAR(8)), 8), @maDon, N'HoanTien', @hoan, N'CongThanhToan', N'HOAN-' + @maDon, N'ThanhCong');
  INSERT LICHSUTRANGTHAI(maLichSu, maDon, trangThaiCu, trangThaiMoi, ghiChu)
  VALUES ('LS' + RIGHT('00000000' + CAST(ABS(CHECKSUM(NEWID())) % 100000000 AS VARCHAR(8)), 8), @maDon, @cu, N'DaHuy', @lyDo);
  COMMIT;
END;
GO
