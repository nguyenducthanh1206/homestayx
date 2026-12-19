import { CauHoi } from '../domain/hoTro.js';

export const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const TU_DUNG = new Set(['toi', 'ban', 'la', 'va', 'cua', 'cho', 'co', 'khong', 'the', 'nao', 'nhu', 'thi', 'duoc', 'de', 'o', 'em', 'minh', 'anh', 'chi', 'xin', 'hoi', 'vay', 'a', 'ah', 'nhe', 'voi', 'gi', 'sao', 'bi', 'muon', 'can', 'lam', 'the nao', 'cac', 'nhung', 'mot', 'nay', 'do', 'khi', 'neu', 'thay', 'rat', 'va']);
const tach = (s: string) => boDau(s).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !TU_DUNG.has(w));

/**
 * Công cụ từ vựng cho tầng hỗ trợ (không còn trả lời cố định): nhận ra yêu cầu gặp người thật (luôn hoạt động kể cả khi AI hỏng)
 * và tìm câu hỏi thường gặp cho ô tìm kiếm ở Trung tâm hỗ trợ.
 */
export class ChatbotHoTro {
  private static readonly YEU_CAU_NGUOI = /(gap|noi chuyen|chat|lien he|trao doi|tu van)\s.*(nhan vien|nguoi that|tu van vien|admin|quan tri|cskh|cham soc)|^(nhan vien|admin|cskh)\b|nguoi that|tong dai/;
  constructor(private readonly kho: CauHoi[]) {}
  laYeuCauNguoi(text: string): boolean { return ChatbotHoTro.YEU_CAU_NGUOI.test(boDau(text).trim()); }

  /** Xếp hạng câu hỏi thường gặp theo độ liên quan; điểm từ khóa chuyên biệt nặng gấp đôi. */
  tim(text: string, toiDa = 3): { cauHoi: CauHoi; diem: number }[] {
    const t = new Set(tach(text)); if (!t.size) return [];
    const chuoi = boDau(text); const tho = new Set(boDau(text).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean));
    return this.kho.map(c => {
      const mucTk = (c.tuKhoa ?? '').split(',').map(x => boDau(x).trim()).filter(Boolean);
      const tk = new Set(tach(mucTk.filter(x => x.includes(' ')).join(' '))); const ch = new Set(tach(c.cauHoi));
      let d = 0;
      for (const w of t) { if (tk.has(w)) d += 2; else if (ch.has(w)) d += 1; }
      for (const x of mucTk) { if (x.includes(' ')) { if (chuoi.includes(x)) d += 3; } else if (tho.has(x)) d += 2; }
      return { cauHoi: c, diem: d };
    }).filter(x => x.diem >= 2).sort((a, b) => b.diem - a.diem).slice(0, toiDa);
  }
}
