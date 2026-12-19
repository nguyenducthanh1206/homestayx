import { Repositories, UnitOfWork } from '../dal/repositories.js';
import { CauHoi, CHU_DE_HO_TRO, HoiThoai, LoaiHoiThoai, PhanHoiPhieu, PhieuHoTro, TinNhan, TrangThaiPhieu, VaiTroGui } from '../domain/hoTro.js';
import { NHAN_TRANG_THAI_DON, TrangThaiDon, VaiTro } from '../domain/enums.js';
import { NguoiDungBatKy } from '../domain/nguoiDung.js';
import { KhongDuQuyen, KhongTimThay, LoiNghiepVu } from '../util/loi.js';
import { dinhDangTien } from '../util/ngay.js';
import { chuoiBatBuoc, chuoiTuyChon } from './kiemTra.js';
import { ChatbotHoTro } from './chatbotHoTro.js';
import { ChatbotAi, GioiHanGoiAi, LuotChat } from './chatbotAi.js';
import { NguCanhAi } from './nguCanhAi.js';
import { env } from '../config/env.js';
import { ThongBaoService } from './thongBaoService.js';

export const TIN_TOI_DA = 1000;
const vaiTroGui = (n: NguoiDungBatKy): VaiTroGui => (n.vaiTro === VaiTro.QuanTriVien ? 'quantri' : n.vaiTro === VaiTro.ChuHomestay ? 'chu' : 'khach');

export interface MucHoiThoai { h: HoiThoai; tieuDe: string; phu: string; tinCuoi: string; luc: Date; chuaDoc: boolean }
export interface ChiTietHoiThoai { h: HoiThoai; tieuDe: string; phu: string; tin: (TinNhan & { cuaToi: boolean; ten: string })[]; choNhanVien: boolean; coTheTraLoi: boolean }

/**
 * UC HoTroKhachHang (bổ sung sau báo cáo): câu hỏi thường gặp, phiếu hỗ trợ (ticket), trò chuyện với chatbot/nhân viên,
 * và nhắn tin riêng giữa khách với chủ homestay.
 */
export class HoTroService {
  private readonly gioiHan = new GioiHanGoiAi();
  constructor(private readonly uow: UnitOfWork, private readonly thongBao: ThongBaoService, private readonly ai: ChatbotAi | null = null) {}

  // ---------- Câu hỏi thường gặp ----------
  async dsCauHoi(tuKhoa?: string): Promise<CauHoi[]> {
    const ds = await this.uow.doc().cauHoi.ds();
    const q = (tuKhoa ?? '').trim();
    if (!q) return ds;
    const bot = new ChatbotHoTro(ds);
    const dung = new Map(bot.tim(q, 20).map(x => [x.cauHoi.maCauHoi, x.diem]));
    return ds.filter(c => dung.has(c.maCauHoi)).sort((a, b) => dung.get(b.maCauHoi)! - dung.get(a.maCauHoi)!);
  }
  private chiQuanTri(n: NguoiDungBatKy) { if (n.vaiTro !== VaiTro.QuanTriVien) throw new KhongDuQuyen(); }
  private docCauHoi(f: any) {
    const chuDe = chuoiBatBuoc(f?.chuDe, 'Chủ đề', 60);
    return { chuDe, cauHoi: chuoiBatBuoc(f?.cauHoi, 'Câu hỏi', 255), traLoi: chuoiBatBuoc(f?.traLoi, 'Câu trả lời', 2000), tuKhoa: chuoiTuyChon(f?.tuKhoa, 300), thuTu: Number.isInteger(Number(f?.thuTu)) ? Number(f.thuTu) : 0 };
  }
  async themCauHoi(admin: NguoiDungBatKy, f: unknown): Promise<CauHoi> {
    this.chiQuanTri(admin);
    return this.uow.chay(async r => { const c = new CauHoi({ maCauHoi: await r.ma.tiepTheo('CH'), ...this.docCauHoi(f) }); await r.cauHoi.them(c); return c; });
  }
  async suaCauHoi(admin: NguoiDungBatKy, ma: string, f: unknown): Promise<void> {
    this.chiQuanTri(admin);
    await this.uow.chay(async r => {
      const c = await r.cauHoi.timTheoMa(ma); if (!c) throw new KhongTimThay('Không tìm thấy câu hỏi');
      await r.cauHoi.capNhat(new CauHoi({ maCauHoi: ma, ...this.docCauHoi(f) }));
    });
  }
  async xoaCauHoi(admin: NguoiDungBatKy, ma: string): Promise<void> { this.chiQuanTri(admin); await this.uow.chay(r => r.cauHoi.xoa(ma)); }

  // ---------- Phiếu hỗ trợ ----------
  async guiPhieu(nguoi: NguoiDungBatKy, f: any): Promise<PhieuHoTro> {
    if (nguoi.vaiTro === VaiTro.QuanTriVien) throw new KhongDuQuyen('Quản trị viên xử lý phiếu, không gửi phiếu');
    const chuDe = String(f?.chuDe ?? ''); if (!(CHU_DE_HO_TRO as readonly string[]).includes(chuDe)) throw new LoiNghiepVu('Hãy chọn chủ đề hỗ trợ');
    const tieuDe = chuoiBatBuoc(f?.tieuDe, 'Tiêu đề', 150); const noiDung = this.docTin(f?.noiDung, 'Nội dung', 2000);
    return this.uow.chay(async r => {
      const bay = new Date();
      const p = new PhieuHoTro({ maPhieu: await r.ma.tiepTheo('PT'), maNguoiGui: nguoi.maNguoiDung, chuDe, tieuDe, trangThai: 'Mo', ngayTao: bay, ngayCapNhat: bay });
      await r.phieu.them(p);
      await r.phieu.themPhanHoi(new PhanHoiPhieu({ maPhanHoi: await r.ma.tiepTheo('PP'), maPhieu: p.maPhieu, maNguoiGui: nguoi.maNguoiDung, noiDung, ngayTao: bay }));
      await this.thongBao.guiChoQuanTri(r, 'Phiếu hỗ trợ mới', `${nguoi.hoTen} gửi phiếu ${p.maPhieu}: ${tieuDe}`);
      return p;
    });
  }
  private docTin(v: unknown, ten: string, toiDa: number): string {
    const s = typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '';
    if (!s) throw new LoiNghiepVu(`${ten} không được để trống`);
    if (s.length > toiDa) throw new LoiNghiepVu(`${ten} tối đa ${toiDa} ký tự`);
    return s;
  }
  private async phieuDuocXem(r: Repositories, nguoi: NguoiDungBatKy, ma: string): Promise<PhieuHoTro> {
    const p = await r.phieu.timTheoMa(ma); if (!p) throw new KhongTimThay('Không tìm thấy phiếu hỗ trợ');
    if (nguoi.vaiTro !== VaiTro.QuanTriVien && p.maNguoiGui !== nguoi.maNguoiDung) throw new KhongDuQuyen();
    return p;
  }
  async chiTietPhieu(nguoi: NguoiDungBatKy, ma: string) {
    const r = this.uow.doc(); const p = await this.phieuDuocXem(r, nguoi, ma);
    const nguoiGui = (await r.nguoiDung.timTheoMa(p.maNguoiGui))!;
    return { phieu: p, nguoiGui, phanHoi: await r.phieu.dsPhanHoi(ma) };
  }
  async dsPhieuCuaToi(ma: string): Promise<PhieuHoTro[]> { return this.uow.doc().phieu.dsTheoNguoi(ma); }
  async dsPhieuQuanTri(tt?: TrangThaiPhieu) { return this.uow.doc().phieu.dsQuanTri(tt); }
  async phanHoiPhieu(nguoi: NguoiDungBatKy, ma: string, noiDung: unknown): Promise<void> {
    const nd = this.docTin(noiDung, 'Nội dung phản hồi', 2000);
    await this.uow.chay(async r => {
      const p = await this.phieuDuocXem(r, nguoi, ma);
      if (p.dong()) throw new LoiNghiepVu('Phiếu đã đóng, hãy gửi phiếu mới nếu cần hỗ trợ thêm');
      const bay = new Date(); const laAdmin = nguoi.vaiTro === VaiTro.QuanTriVien;
      await r.phieu.themPhanHoi(new PhanHoiPhieu({ maPhanHoi: await r.ma.tiepTheo('PP'), maPhieu: ma, maNguoiGui: nguoi.maNguoiDung, noiDung: nd, ngayTao: bay }));
      await r.phieu.capNhatTrangThai(ma, laAdmin ? 'DaTraLoi' : 'Mo', bay);
      if (laAdmin) await this.thongBao.gui(r, p.maNguoiGui, 'Phiếu hỗ trợ có phản hồi', `Phiếu ${ma} (${p.tieuDe}) đã được nhân viên phản hồi.`);
      else if (p.trangThai !== 'Mo') await this.thongBao.guiChoQuanTri(r, 'Phiếu hỗ trợ có trả lời mới', `${nguoi.hoTen} trả lời phiếu ${ma}.`);
    });
  }
  async dongPhieu(nguoi: NguoiDungBatKy, ma: string): Promise<void> {
    await this.uow.chay(async r => {
      const p = await this.phieuDuocXem(r, nguoi, ma);
      if (p.dong()) return;
      await r.phieu.capNhatTrangThai(ma, 'Dong', new Date());
      if (nguoi.vaiTro === VaiTro.QuanTriVien) await this.thongBao.gui(r, p.maNguoiGui, 'Phiếu hỗ trợ đã đóng', `Phiếu ${ma} (${p.tieuDe}) đã được đóng.`);
    });
  }

  // ---------- Trò chuyện ----------
  // Hai loại tách bạch: 'HoTro' (người dùng ↔ trợ lý AI/nhân viên, nằm trong trang Hỗ trợ) và
  // 'ChuHomestay' (khách ↔ chủ homestay, nằm trong hộp chat góc phải màn hình).
  /** Mở (hoặc lấy lại) cuộc trò chuyện với bộ phận hỗ trợ; lần đầu có lời chào của hệ thống. */
  async moHoTro(nguoi: NguoiDungBatKy): Promise<HoiThoai> {
    if (nguoi.vaiTro === VaiTro.QuanTriVien) throw new KhongDuQuyen('Quản trị viên trả lời trong mục Hỗ trợ');
    return this.uow.chay(async r => {
      const co = await r.hoiThoai.timHoTroCuaNguoi(nguoi.maNguoiDung); if (co) return co;
      const h = new HoiThoai({ maHoiThoai: await r.ma.tiepTheo('HT'), loai: 'HoTro', maNguoiMo: nguoi.maNguoiDung, maDoiTac: null, maHomestay: null, chuyenNhanVien: !this.ai, soLanKhongHieu: 0, ngayCapNhat: new Date(), nguoiMoDaDoc: true, doiTacDaDoc: !!this.ai });
      await r.hoiThoai.them(h);
      await this.ghiTin(r, h, 'bot', null, this.ai
        ? `Chào ${nguoi.hoTen}! Mình là trợ lý AI của HomestayX. Bạn cần hỗ trợ gì? Mình có thể tư vấn chọn homestay, giải thích đặt phòng, đặt cọc, hủy và hoàn tiền, và xem giúp đơn của bạn. Gõ "gặp nhân viên" bất cứ lúc nào để nói chuyện với người thật.`
        : `Chào ${nguoi.hoTen}! Bạn để lại câu hỏi ở đây, nhân viên hỗ trợ sẽ trả lời khi có mặt.`);
      if (!this.ai) await this.thongBao.guiChoQuanTri(r, 'Khách cần nhân viên hỗ trợ', `${nguoi.hoTen} mở trò chuyện hỗ trợ (chưa bật trợ lý AI).`);
      return h;
    });
  }
  /** Khách nhắn riêng cho chủ của một homestay (như nhắn người bán). */
  async moVoiChu(khach: NguoiDungBatKy, maHomestay: string): Promise<HoiThoai> {
    if (khach.vaiTro !== VaiTro.KhachHang) throw new KhongDuQuyen('Chỉ khách hàng mới nhắn tin cho chủ homestay');
    return this.uow.chay(async r => {
      const hs = await r.homestay.timTheoMa(maHomestay); if (!hs) throw new KhongTimThay('Không tìm thấy homestay');
      const co = await r.hoiThoai.timVoiChu(khach.maNguoiDung, hs.maChuHomestay);
      if (co) { if (co.maHomestay !== hs.maHomestay) { co.maHomestay = hs.maHomestay; await r.hoiThoai.luu(co); } return co; }
      const h = new HoiThoai({ maHoiThoai: await r.ma.tiepTheo('HT'), loai: 'ChuHomestay', maNguoiMo: khach.maNguoiDung, maDoiTac: hs.maChuHomestay, maHomestay: hs.maHomestay, chuyenNhanVien: false, soLanKhongHieu: 0, ngayCapNhat: new Date(), nguoiMoDaDoc: true, doiTacDaDoc: true });
      await r.hoiThoai.them(h); return h;
    });
  }
  private async ghiTin(r: Repositories, h: HoiThoai, vai: VaiTroGui, maNguoi: string | null, noiDung: string): Promise<TinNhan> {
    const t = new TinNhan({ maTinNhan: await r.ma.tiepTheo('TN'), maHoiThoai: h.maHoiThoai, vaiTroGui: vai, maNguoiGui: maNguoi, noiDung, ngayTao: new Date() });
    await r.hoiThoai.themTin(t); h.ngayCapNhat = t.ngayTao; return t;
  }
  /** Người dùng thuộc cuộc trò chuyện? Với hỗ trợ đã chuyển nhân viên, mọi quản trị viên đều tham gia được. */
  private laThanhVien(h: HoiThoai, n: NguoiDungBatKy): 'moi' | 'doiTac' | null {
    if (h.maNguoiMo === n.maNguoiDung) return 'moi';
    if (h.loai === 'ChuHomestay' && h.maDoiTac === n.maNguoiDung) return 'doiTac';
    if (h.loai === 'HoTro' && n.vaiTro === VaiTro.QuanTriVien && h.chuyenNhanVien) return 'doiTac';
    return null;
  }
  private async layHoiThoai(r: Repositories, n: NguoiDungBatKy, ma: string, loai?: LoaiHoiThoai) {
    const h = await r.hoiThoai.timTheoMa(ma); if (!h || (loai && h.loai !== loai)) throw new KhongTimThay('Không tìm thấy cuộc trò chuyện');
    const ben = this.laThanhVien(h, n); if (!ben) throw new KhongDuQuyen();
    return { h, ben };
  }

  /** Gửi tin. `loai` (nếu có) buộc cuộc trò chuyện đúng loại, để hai luồng chat không lẫn nhau. */
  async gui(nguoi: NguoiDungBatKy, maHoiThoai: string, noiDung: unknown, loai?: LoaiHoiThoai): Promise<void> {
    const nd = this.docTin(noiDung, 'Tin nhắn', TIN_TOI_DA);
    await this.uow.chay(async r => {
      const { h, ben } = await this.layHoiThoai(r, nguoi, maHoiThoai, loai);
      await this.ghiTin(r, h, vaiTroGui(nguoi), nguoi.maNguoiDung, nd);
      const truocDoDaDoc = ben === 'moi' ? h.doiTacDaDoc : h.nguoiMoDaDoc;
      if (ben === 'moi') { h.nguoiMoDaDoc = true; h.doiTacDaDoc = false; } else { h.doiTacDaDoc = true; h.nguoiMoDaDoc = false; }
      if (h.loai === 'ChuHomestay') {
        const dich = ben === 'moi' ? h.maDoiTac! : h.maNguoiMo;
        if (truocDoDaDoc) await this.thongBao.gui(r, dich, 'Tin nhắn mới', `${nguoi.hoTen} đã nhắn cho bạn. Mở hộp chat ở góc phải màn hình để trả lời.`);
        await r.hoiThoai.luu(h); return;
      }
      // ---- Trò chuyện hỗ trợ ----
      if (ben === 'doiTac') { // nhân viên trả lời
        await r.hoiThoai.luu(h);
        await this.thongBao.gui(r, h.maNguoiMo, 'Nhân viên hỗ trợ đã trả lời', 'Bạn có tin nhắn mới từ bộ phận hỗ trợ.');
        return;
      }
      if (h.chuyenNhanVien) { await r.hoiThoai.luu(h); return; } // đang chờ nhân viên: AI không chen vào
      const chuyen = async (noiDungBot: string, vai: VaiTroGui = 'bot') => {
        await this.ghiTin(r, h, vai, null, noiDungBot);
        h.chuyenNhanVien = true; h.doiTacDaDoc = false;
        await this.thongBao.guiChoQuanTri(r, 'Khách cần nhân viên hỗ trợ', `${nguoi.hoTen} đang chờ trả lời trong trò chuyện ${h.maHoiThoai}.`);
      };
      const KIEM_TRA = new ChatbotHoTro([]);
      if (KIEM_TRA.laYeuCauNguoi(nd)) {
        await chuyen('Mình đã chuyển cuộc trò chuyện cho nhân viên hỗ trợ. Bạn cứ để lại thông tin cần giúp, nhân viên sẽ trả lời khi có mặt (thường trong ngày làm việc).');
      } else if (!this.ai) {
        await chuyen('Hiện chưa có trợ lý AI nên mình đã chuyển cuộc trò chuyện cho nhân viên hỗ trợ. Bạn cứ để lại thông tin cần giúp nhé.');
      } else if (!this.gioiHan.choPhep(nguoi.maNguoiDung)) {
        await this.ghiTin(r, h, 'bot', null, 'Bạn đang nhắn hơi nhanh nên trợ lý AI cần nghỉ một lát. Vui lòng thử lại sau vài phút, hoặc gõ "gặp nhân viên".');
      } else {
        try {
          const lichSu: LuotChat[] = (await r.hoiThoai.dsTin(h.maHoiThoai, 9)).slice(0, -1).map(t => ({ ben: t.vaiTroGui === 'ai' || t.vaiTroGui === 'bot' ? 'bot' : t.vaiTroGui === 'quantri' ? 'nhanvien' : 'khach', noiDung: t.noiDung }));
          const nguCanh = await new NguCanhAi(r, env.tyLeCoc).xay(nguoi, nd);
          const a = await this.ai.traLoi({ cauHoi: nd, lichSu, nguCanh });
          if (a.canNhanVien) await chuyen(`${a.traLoi}\n\nMình đã chuyển cuộc trò chuyện cho nhân viên hỗ trợ, bạn sẽ nhận phản hồi sớm nhất có thể.`, 'ai');
          else await this.ghiTin(r, h, 'ai', null, a.traLoi);
        } catch { // AI lỗi, hết hạn mức hoặc quá thời gian: báo thật thà, không tự bịa câu trả lời cố định
          await this.ghiTin(r, h, 'bot', null, 'Trợ lý AI đang gặp sự cố nên chưa trả lời được. Bạn thử lại sau ít phút, hoặc gõ "gặp nhân viên" để được hỗ trợ trực tiếp.');
        }
      }
      await r.hoiThoai.luu(h);
    });
  }

  /** Mở cuộc trò chuyện để xem; đồng thời đánh dấu đã đọc cho phía người xem. */
  async xem(nguoi: NguoiDungBatKy, ma: string, loai?: LoaiHoiThoai): Promise<ChiTietHoiThoai> {
    return this.uow.chay(async r => {
      const { h, ben } = await this.layHoiThoai(r, nguoi, ma, loai);
      if (ben === 'moi' && !h.nguoiMoDaDoc) { h.nguoiMoDaDoc = true; await r.hoiThoai.luu(h); }
      if (ben === 'doiTac' && !h.doiTacDaDoc) { h.doiTacDaDoc = true; await r.hoiThoai.luu(h); }
      const tinRaw = await r.hoiThoai.dsTin(ma);
      const ten = new Map<string, string>();
      for (const id of new Set(tinRaw.map(t => t.maNguoiGui).filter((x): x is string => !!x))) ten.set(id, (await r.nguoiDung.timTheoMa(id))?.hoTen ?? 'Người dùng');
      const tin = tinRaw.map(t => Object.assign(t, { cuaToi: t.maNguoiGui === nguoi.maNguoiDung, ten: t.vaiTroGui === 'bot' || t.vaiTroGui === 'ai' ? 'Trợ lý HomestayX' : t.vaiTroGui === 'quantri' ? 'Nhân viên hỗ trợ' : (ten.get(t.maNguoiGui!) ?? '') }));
      const { tieuDe, phu } = await this.nhan(r, h, nguoi);
      return { h, tieuDe, phu, tin, choNhanVien: h.loai === 'HoTro' && h.chuyenNhanVien, coTheTraLoi: true };
    });
  }
  private async nhan(r: Repositories, h: HoiThoai, nguoi: NguoiDungBatKy): Promise<{ tieuDe: string; phu: string }> {
    if (h.loai === 'HoTro') {
      if (nguoi.maNguoiDung === h.maNguoiMo) return { tieuDe: 'Hỗ trợ HomestayX', phu: h.chuyenNhanVien ? 'Đang trò chuyện với nhân viên hỗ trợ' : 'Trợ lý AI, có thể chuyển cho nhân viên' };
      const mo = await r.nguoiDung.timTheoMa(h.maNguoiMo); return { tieuDe: mo?.hoTen ?? 'Người dùng', phu: mo ? `${mo.email} · ${mo.vaiTro === VaiTro.ChuHomestay ? 'Chủ homestay' : 'Khách'}` : '' };
    }
    const hs = h.maHomestay ? await r.homestay.timTheoMa(h.maHomestay) : null;
    if (nguoi.maNguoiDung === h.maNguoiMo) { const chu = await r.nguoiDung.timTheoMa(h.maDoiTac!); return { tieuDe: chu?.hoTen ?? 'Chủ homestay', phu: hs ? `Chủ ${hs.tenHomestay}` : 'Chủ homestay' }; }
    const khach = await r.nguoiDung.timTheoMa(h.maNguoiMo); return { tieuDe: khach?.hoTen ?? 'Khách', phu: hs ? `Hỏi về ${hs.tenHomestay}` : 'Khách hàng' };
  }
  async hopThu(nguoi: NguoiDungBatKy, loai: LoaiHoiThoai): Promise<MucHoiThoai[]> {
    const r = this.uow.doc();
    const ds = nguoi.vaiTro === VaiTro.QuanTriVien ? (loai === 'HoTro' ? await r.hoiThoai.dsChoNhanVien() : []) : await r.hoiThoai.dsCuaNguoi(nguoi.maNguoiDung, loai);
    const kq: MucHoiThoai[] = [];
    for (const h of ds) {
      const ben = this.laThanhVien(h, nguoi); if (!ben) continue;
      const { tieuDe, phu } = await this.nhan(r, h, nguoi); const t = await r.hoiThoai.tinCuoi(h.maHoiThoai);
      kq.push({ h, tieuDe, phu, tinCuoi: t ? (t.vaiTroGui === 'bot' || t.vaiTroGui === 'ai' ? 'Trợ lý: ' : t.maNguoiGui === nguoi.maNguoiDung ? 'Bạn: ' : '') + t.noiDung : '', luc: h.ngayCapNhat, chuaDoc: ben === 'moi' ? !h.nguoiMoDaDoc : !h.doiTacDaDoc });
    }
    return kq;
  }
  /** Số tin chưa đọc trong hộp chat giữa người dùng với nhau (khách ↔ chủ homestay). */
  async demChuaDocNguoiDung(nguoi: NguoiDungBatKy): Promise<number> {
    if (nguoi.vaiTro === VaiTro.QuanTriVien) return 0;
    const r = this.uow.doc();
    return (await r.hoiThoai.demNguoiMoChuaDoc(nguoi.maNguoiDung, 'ChuHomestay')) + (nguoi.vaiTro === VaiTro.ChuHomestay ? await r.hoiThoai.demDoiTacChuaDoc(nguoi.maNguoiDung) : 0);
  }
  /** Chấm đỏ ở mục Hỗ trợ: nhân viên đã trả lời (người dùng) hoặc việc cần xử lý (quản trị: trò chuyện chờ nhân viên + phiếu chờ phản hồi). */
  async demChuaDocHoTro(nguoi: NguoiDungBatKy): Promise<number> {
    const r = this.uow.doc();
    if (nguoi.vaiTro === VaiTro.QuanTriVien) return (await r.hoiThoai.demNhanVienChuaDoc()) + (await r.phieu.demTheoTrangThai('Mo'));
    return (await r.hoiThoai.demNguoiMoChuaDoc(nguoi.maNguoiDung, 'HoTro')) + (await r.phieu.demDaTraLoiCuaNguoi(nguoi.maNguoiDung));
  }
}
