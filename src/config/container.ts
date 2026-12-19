import { env } from './env.js';
import { Db } from '../dal/db.js';
import { taoLuocDo } from '../dal/schema.js';
import { UnitOfWork } from '../dal/repositories.js';
import { CongThanhToan, GiaLapCongThanhToan, VnPayCongThanhToan } from '../gateway/congThanhToan.js';
import { TinhGiaService } from '../bll/tinhGiaService.js';
import { LichPhongService } from '../bll/lichPhongService.js';
import { ThongBaoService } from '../bll/thongBaoService.js';
import { VongDoiDonService } from '../bll/vongDoiDonService.js';
import { TaiKhoanService } from '../bll/taiKhoanService.js';
import { TimKiemPhongService } from '../bll/timKiemPhongService.js';
import { DatPhongService } from '../bll/datPhongService.js';
import { TinhTienHoanService } from '../bll/tinhTienHoanService.js';
import { ThanhToanDatCocService } from '../bll/thanhToanDatCocService.js';
import { TheoDoiTrangThaiDonService } from '../bll/theoDoiTrangThaiDonService.js';
import { HuyDoiDatPhongService } from '../bll/huyDoiDatPhongService.js';
import { DoiTacService } from '../bll/doiTacService.js';
import { ThongKeService } from '../bll/thongKeService.js';
import { QuanLyPhongService } from '../bll/quanLyPhongService.js';
import { XuLyDonDatPhongService } from '../bll/xuLyDonDatPhongService.js';
import { BaoCaoThongKeService } from '../bll/baoCaoThongKeService.js';
import { DanhGiaService } from '../bll/danhGiaService.js';
import { DiemDenService } from '../bll/diemDenService.js';
import { TepService } from '../bll/tepService.js';
import { ChatbotAi, GeminiChatbot } from '../bll/chatbotAi.js';
import { HoTroService } from '../bll/hoTroService.js';
import { KhamPhaService } from '../bll/khamPhaService.js';
import { napDuLieuMau } from '../dal/seed.js';
import { ManifestAnh } from '../dal/anhThat.js';

export interface Container {
  db: Db; uow: UnitOfWork; cong: CongThanhToan;
  taiKhoan: TaiKhoanService; timKiemPhong: TimKiemPhongService; datPhong: DatPhongService; thanhToan: ThanhToanDatCocService;
  theoDoi: TheoDoiTrangThaiDonService; huyDoi: HuyDoiDatPhongService; doiTac: DoiTacService; thongKe: ThongKeService; quanLyPhong: QuanLyPhongService;
  xuLyDon: XuLyDonDatPhongService; baoCao: BaoCaoThongKeService; thongBao: ThongBaoService; tep: TepService; diemDen: DiemDenService; danhGia: DanhGiaService; khamPha: KhamPhaService; hoTro: HoTroService;
}

/** Composition root: lắp ghép DAL -> BLL; tầng UI chỉ nhận Container. */
export async function taoContainer(tuyChon?: { sqliteFile?: string; napMau?: boolean; uploadDir?: string; ai?: ChatbotAi | null; manifest?: ManifestAnh }): Promise<Container> {
  const thuMucTep = tuyChon?.uploadDir ?? env.uploadDir;
  const db = Db.tao(tuyChon);
  await db.khoiTao();
  if (db.dialect.laSqlite) await taoLuocDo(db.knex, true);
  const uow = new UnitOfWork(db);
  if (tuyChon?.napMau ?? env.autoSeed) await napDuLieuMau(uow, tuyChon?.manifest ?? new ManifestAnh(thuMucTep));

  // Kiểm thử không bao giờ gọi AI thật, trừ khi truyền bản giả vào.
  const ai: ChatbotAi | null = tuyChon?.ai !== undefined ? tuyChon.ai : process.env.VITEST || !env.gemini.apiKey ? null : new GeminiChatbot(env.gemini);
  const urlTraVe = `${env.baseUrl}/thanh-toan/ket-qua`;
  const cong: CongThanhToan = env.vnpay.tmnCode && env.vnpay.hashSecret
    ? new VnPayCongThanhToan(env.vnpay.tmnCode, env.vnpay.hashSecret, env.vnpay.url, urlTraVe)
    : new GiaLapCongThanhToan(`${env.baseUrl}/thanh-toan/gia-lap`, urlTraVe);

  const tinhGia = new TinhGiaService(); const lich = new LichPhongService(); const vongDoi = new VongDoiDonService();
  const thongBao = new ThongBaoService(uow); const tinhHoan = new TinhTienHoanService();
  const thanhToan = new ThanhToanDatCocService(uow, cong, vongDoi, lich, thongBao);
  const theoDoi = new TheoDoiTrangThaiDonService(uow, tinhHoan);
  const tep = new TepService(thuMucTep);
  return {
    db, uow, cong, thongBao, thanhToan, theoDoi, tep,
    taiKhoan: new TaiKhoanService(uow), timKiemPhong: new TimKiemPhongService(uow, tinhGia),
    datPhong: new DatPhongService(uow, tinhGia, lich, vongDoi, thongBao),
    huyDoi: new HuyDoiDatPhongService(uow, tinhHoan, tinhGia, lich, vongDoi, thongBao),
    doiTac: new DoiTacService(uow, thongBao), thongKe: new ThongKeService(uow), diemDen: new DiemDenService(uow, tep), quanLyPhong: new QuanLyPhongService(uow, lich, tep),
    xuLyDon: new XuLyDonDatPhongService(uow, vongDoi, lich, thongBao, thanhToan, theoDoi),
    baoCao: new BaoCaoThongKeService(uow),
    danhGia: new DanhGiaService(uow, thongBao), khamPha: new KhamPhaService(uow), hoTro: new HoTroService(uow, thongBao, ai)
  };
}
