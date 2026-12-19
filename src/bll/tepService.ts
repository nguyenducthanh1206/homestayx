import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { LoiNghiepVu } from '../util/loi.js';
import { ManifestAnh } from '../dal/anhThat.js';
import { laAnhHeic, nhanDangTep } from '../util/media.js';

export const TOI_DA_ANH_MOI_PHONG = 12;
const GIOI_HAN = { anh: 15 * 1024 * 1024, video: 40 * 1024 * 1024 };

/** Lưu ảnh/video chủ homestay tải lên, mỗi chủ một thư mục riêng; chỉ nhận JPG, PNG, WebP, GIF, MP4, WebM. */
export class TepService {
  readonly manifest: ManifestAnh;
  constructor(readonly thuMuc: string) { this.manifest = new ManifestAnh(thuMuc); }

  async luu(maChu: string, noiDung: Buffer, chiAnh = false): Promise<{ url: string; loai: 'anh' | 'video' }> {
    const kieu = nhanDangTep(noiDung);
    if (!kieu && laAnhHeic(noiDung)) throw new LoiNghiepVu('Ảnh HEIC/AVIF chưa được hỗ trợ, hãy chuyển sang JPG hoặc PNG (trên iPhone: Cài đặt > Camera > Định dạng > Tương thích nhất)');
    if (!kieu) throw new LoiNghiepVu('Chỉ nhận ảnh JPG, PNG, WebP, GIF hoặc video MP4, WebM');
    if (chiAnh && kieu.loai !== 'anh') throw new LoiNghiepVu('Chỉ nhận ảnh JPG, PNG, WebP, GIF');
    if (noiDung.length > GIOI_HAN[kieu.loai]) throw new LoiNghiepVu(kieu.loai === 'anh' ? 'Ảnh tối đa 15 MB' : 'Video tối đa 40 MB');
    const ten = `${crypto.randomBytes(12).toString('hex')}.${kieu.ext}`;
    await fs.mkdir(path.join(this.thuMuc, maChu), { recursive: true });
    await fs.writeFile(path.join(this.thuMuc, maChu, ten), noiDung, { flag: 'wx' });
    return { url: `/media/${maChu}/${ten}`, loai: kieu.loai };
  }

  /** Xóa tệp đã tải lên khi không còn dùng; bỏ qua mọi đường dẫn không thuộc thư mục của chủ này. */
  async xoa(maChu: string, url: string): Promise<void> {
    const m = /^\/media\/([A-Za-z0-9]+)\/([a-f0-9]{24}\.[a-z0-9]+)$/.exec(url);
    if (!m || m[1] !== maChu) return;
    await fs.rm(path.join(this.thuMuc, m[1], m[2]), { force: true });
  }
}
