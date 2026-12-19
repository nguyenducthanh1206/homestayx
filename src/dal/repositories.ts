import { Ctx } from './ctx.js';
import { Db } from './db.js';
import { MaTuDong, TienTo } from './maTuDong.js';
import { NguoiDungRepository } from './nguoiDungRepository.js';
import { BangGiaRepository, ChinhSachHuyRepository, HomestayRepository, LichPhongRepository, PhongRepository } from './homestayRepository.js';
import { DonDatPhongRepository, GiaoDichThanhToanRepository, LichSuTrangThaiRepository } from './donRepository.js';
import { CauHoiRepository, HoiThoaiRepository, PhieuHoTroRepository } from './hoTroRepository.js';
import { CauHinhRepository, DanhGiaRepository, DiemDenRepository, DonDoiTacRepository, PhanHoiDanhGiaRepository, ThongBaoRepository } from './khacRepository.js';

/** Tập hợp các repository gắn với một kết nối hoặc một giao dịch cụ thể. */
export class Repositories {
  readonly nguoiDung: NguoiDungRepository;
  readonly homestay: HomestayRepository;
  readonly phong: PhongRepository;
  readonly bangGia: BangGiaRepository;
  readonly lichPhong: LichPhongRepository;
  readonly chinhSachHuy: ChinhSachHuyRepository;
  readonly donDatPhong: DonDatPhongRepository;
  readonly lichSu: LichSuTrangThaiRepository;
  readonly giaoDich: GiaoDichThanhToanRepository;
  readonly thongBao: ThongBaoRepository;
  readonly donDoiTac: DonDoiTacRepository;
  readonly phanHoi: PhanHoiDanhGiaRepository;
  readonly danhGia: DanhGiaRepository;
  readonly diemDen: DiemDenRepository;
  readonly cauHinh: CauHinhRepository;
  readonly cauHoi: CauHoiRepository;
  readonly phieu: PhieuHoTroRepository;
  readonly hoiThoai: HoiThoaiRepository;

  readonly ma: { tiepTheo(t: TienTo): Promise<string> };

  constructor(ctx: Ctx, maGoc: MaTuDong) {
    // sinh mã dùng chính kết nối/giao dịch hiện hành (SQLite chỉ có 1 kết nối)
    this.ma = { tiepTheo: t => maGoc.tiepTheo(t, ctx.q) };
    this.nguoiDung = new NguoiDungRepository(ctx);
    this.homestay = new HomestayRepository(ctx);
    this.phong = new PhongRepository(ctx);
    this.bangGia = new BangGiaRepository(ctx);
    this.lichPhong = new LichPhongRepository(ctx);
    this.chinhSachHuy = new ChinhSachHuyRepository(ctx);
    this.donDatPhong = new DonDatPhongRepository(ctx);
    this.lichSu = new LichSuTrangThaiRepository(ctx);
    this.giaoDich = new GiaoDichThanhToanRepository(ctx);
    this.thongBao = new ThongBaoRepository(ctx);
    this.donDoiTac = new DonDoiTacRepository(ctx);
    this.diemDen = new DiemDenRepository(ctx);
    this.cauHinh = new CauHinhRepository(ctx);
    this.cauHoi = new CauHoiRepository(ctx);
    this.phieu = new PhieuHoTroRepository(ctx);
    this.hoiThoai = new HoiThoaiRepository(ctx);
    this.phanHoi = new PhanHoiDanhGiaRepository(ctx);
    this.danhGia = new DanhGiaRepository(ctx);
  }
}

/** Đơn vị công việc: mỗi thao tác ghi của tầng nghiệp vụ chạy trong một giao dịch ACID. */
export class UnitOfWork {
  private readonly ma: MaTuDong;
  constructor(readonly db: Db) {
    this.ma = new MaTuDong(db.knex);
  }
  /** Truy vấn chỉ đọc (không mở giao dịch). */
  doc(): Repositories {
    return new Repositories(new Ctx(this.db.knex, this.db.dialect), this.ma);
  }
  /** Chạy một đơn vị công việc trong giao dịch; lỗi bất kỳ sẽ rollback toàn bộ. */
  chay<T>(fn: (r: Repositories) => Promise<T>): Promise<T> {
    return this.db.knex.transaction(trx => fn(new Repositories(new Ctx(trx, this.db.dialect), this.ma)));
  }
}
