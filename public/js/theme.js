// Giao diện sáng/tối: nhớ lựa chọn của người dùng, mặc định theo hệ điều hành. Chạy ở <head> để không bị nháy màu.
(() => {
  const KHOA = 'hx-theme'; let chon = null;
  try { const v = localStorage.getItem(KHOA); if (v === 'light' || v === 'dark') chon = v; } catch { /* trình duyệt chặn lưu trữ */ }
  const he = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const ap = () => {
    const t = chon ?? (he && he.matches ? 'dark' : 'light'); const h = document.documentElement;
    h.dataset.theme = t; h.dataset.bsTheme = t;
    document.querySelectorAll('[data-theme-toggle]').forEach(b => b.setAttribute('aria-pressed', String(t === 'dark')));
  };
  ap();
  if (he && he.addEventListener) he.addEventListener('change', () => { if (!chon) ap(); });
  document.addEventListener('DOMContentLoaded', ap);
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-theme-toggle]')) return;
    chon = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KHOA, chon); } catch { /* bỏ qua */ }
    ap();
  });
})();
