export interface KieuTep { ext: string; mime: string; loai: 'anh' | 'video' }

/** Nhận dạng ảnh/video theo "chữ ký" đầu tệp (không tin tên tệp hay Content-Type do client gửi). SVG bị loại vì có thể chứa script. */
export function nhanDangTep(b: Buffer): KieuTep | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg', loai: 'anh' };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png', loai: 'anh' };
  if (b.subarray(0, 4).toString('latin1') === 'GIF8') return { ext: 'gif', mime: 'image/gif', loai: 'anh' };
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return { ext: 'webp', mime: 'image/webp', loai: 'anh' };
  if (b.subarray(4, 8).toString('latin1') === 'ftyp') {
    const brand = b.subarray(8, 12).toString('latin1');
    if (/^(isom|iso\d|mp4\d|avc1|M4V |dash|MSNV|qt  )/.test(brand)) return { ext: 'mp4', mime: 'video/mp4', loai: 'video' };
    return null; // HEIC/HEIF/AVIF... chưa hỗ trợ
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: 'webm', mime: 'video/webm', loai: 'video' };
  return null;
}
/** Ảnh HEIC/HEIF/AVIF (thường từ iPhone) cần được báo riêng cho người dùng. */
export const laAnhHeic = (b: Buffer): boolean => b.length > 12 && b.subarray(4, 8).toString('latin1') === 'ftyp' && /^(heic|heix|hevc|hevx|mif1|msf1|avif|avis)/.test(b.subarray(8, 12).toString('latin1'));
export const laVideo = (url: string): boolean => /\.(mp4|webm)$/i.test(url);

/** Ảnh đi kèm mã nguồn (SVG tạm hoặc ảnh thật trong public/img), khác với ảnh người dùng tải lên (/media). */
export const laAnhCoSan = (url: string): boolean => /^\/img\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:svg|jpe?g|png|webp)$/.test(url);
