import fs from 'node:fs';
import path from 'node:path';

type DuLieu = { nen: string | null; diemDen: Record<string, string>; phong: Record<string, { ten?: string; anh: string[] }> };
const URL_MEDIA = /^\/media\/([A-Za-z0-9]+)\/([a-f0-9]{24}\.[a-z0-9]+)$/;

/**
 * Sổ ảnh: MỘT nơi duy nhất lưu ảnh thật là thư mục tải lên (uploads/, nằm trong Git) kèm tệp manifest.json
 * ghi "địa điểm / ảnh nền / phòng nào đang dùng tệp nào". Khi CSDL trống được nạp lại (clone mới, xóa .sqlite),
 * dữ liệu mẫu đọc sổ này để gắn lại ảnh thật; nơi nào chưa có thì dùng SVG tạm.
 * Sổ được cập nhật mỗi khi quản trị/chủ homestay đổi ảnh trên giao diện, nên không cần thao tác thủ công.
 */
export class ManifestAnh {
  private readonly tep: string;
  constructor(private readonly thuMuc: string) { this.tep = path.join(thuMuc, 'manifest.json'); }

  private doc(): DuLieu {
    try {
      const d = JSON.parse(fs.readFileSync(this.tep, 'utf8')) as Partial<DuLieu>;
      return { nen: d.nen ?? null, diemDen: d.diemDen ?? {}, phong: d.phong ?? {} };
    } catch { return { nen: null, diemDen: {}, phong: {} }; }
  }
  private ghi(d: DuLieu) {
    const sx = <T>(o: Record<string, T>) => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
    fs.mkdirSync(this.thuMuc, { recursive: true });
    const tam = `${this.tep}.${process.pid}.tmp`;
    fs.writeFileSync(tam, JSON.stringify({ nen: d.nen, diemDen: sx(d.diemDen), phong: sx(d.phong) }, null, 2) + '\n');
    fs.renameSync(tam, this.tep);
  }
  private conTon(url: string | null | undefined): url is string {
    const m = url ? URL_MEDIA.exec(url) : null;
    return !!m && fs.existsSync(path.join(this.thuMuc, m[1], m[2]));
  }

  nenTrangBia(): string | null { const n = this.doc().nen; return this.conTon(n) ? n : null; }
  diemDen(ten: string): string | null { const u = this.doc().diemDen[ten]; return this.conTon(u) ? u : null; }
  /** Ảnh phòng theo mã phòng (mã của dữ liệu mẫu cố định qua các lần nạp lại, nên đổi tên homestay/phòng không mất liên kết). */
  phong(maPhong: string): string[] { return (this.doc().phong[maPhong]?.anh ?? []).filter(u => this.conTon(u)); }

  datNen(url: string | null) { const d = this.doc(); d.nen = url && URL_MEDIA.test(url) ? url : null; this.ghi(d); }
  datDiemDen(ten: string, url: string | null) { const d = this.doc(); if (url && URL_MEDIA.test(url)) d.diemDen[ten] = url; else delete d.diemDen[ten]; this.ghi(d); }
  /** Ghi lại danh sách ảnh một phòng (chỉ các tệp tải lên; ảnh SVG tạm không cần ghi). `ten` chỉ để người đọc tệp dễ nhìn. */
  datPhong(maPhong: string, ten: string, urls: string[]) {
    const d = this.doc(); const ds = urls.filter(u => URL_MEDIA.test(u));
    if (ds.length) d.phong[maPhong] = { ten, anh: ds }; else delete d.phong[maPhong];
    this.ghi(d);
  }
}
