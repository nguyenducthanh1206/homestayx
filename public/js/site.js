// Báo giá nhanh ở trang chi tiết phòng + xác nhận thao tác nguy hiểm (không dùng inline script do CSP).
document.addEventListener('click', e => {
  const t = e.target.closest('[data-xac-nhan]');
  if (t && !window.confirm(t.getAttribute('data-xac-nhan'))) e.preventDefault();
});
const fmt = n => new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' đ';
const form = document.getElementById('form-dat-phong');
if (form) {
  const out = document.getElementById('bao-gia');
  const cap = async () => {
    const nhan = form.ngayNhan.value, tra = form.ngayTra.value;
    if (!nhan || !tra || tra <= nhan) { out.textContent = 'Chọn ngày để xem giá'; return; }
    try {
      const r = await fetch(`/phong/${form.dataset.ma}/bao-gia?ngayNhan=${nhan}&ngayTra=${tra}`);
      const j = await r.json();
      out.innerHTML = j.loi ? `<span class="text-danger">${j.loi}</span>` : `${j.soDem} đêm · Tổng <b class="gia">${fmt(j.tongTien)}</b><br><small class="text-muted">Đặt cọc ${fmt(j.tienCoc)} sau khi chủ xác nhận</small>`;
    } catch { out.textContent = ''; }
  };
  form.ngayNhan.addEventListener('change', () => { if (form.ngayTra.value <= form.ngayNhan.value) { const d = new Date(form.ngayNhan.value); d.setDate(d.getDate() + 1); form.ngayTra.value = d.toISOString().slice(0, 10); } cap(); });
  form.ngayTra.addEventListener('change', cap);
  cap();
}
// Thêm/xóa dòng bảng giá & chính sách hủy ở form chủ homestay
document.querySelectorAll('[data-them-dong]').forEach(b => b.addEventListener('click', () => {
  const dich = document.querySelector(b.dataset.themDong);
  const mau = dich.querySelector('tr'); const bs = mau.cloneNode(true);
  bs.querySelectorAll('input').forEach(i => { i.value = ''; }); dich.appendChild(bs);
}));
document.addEventListener('click', e => {
  const x = e.target.closest('[data-xoa-dong]');
  if (x) { const tb = x.closest('tbody'); if (tb.children.length > 1) x.closest('tr').remove(); }
});

/* Cuộn ngang cho các hàng thẻ (điểm đến, homestay nổi bật) */
document.querySelectorAll('[data-cuon]').forEach(function (nut) {
  var bang = document.querySelector(nut.getAttribute('data-cuon'));
  if (!bang) return;
  function capNhat() { nut.hidden = bang.scrollWidth <= bang.clientWidth + 4; nut.disabled = bang.scrollLeft + bang.clientWidth >= bang.scrollWidth - 4; }
  nut.addEventListener('click', function () { bang.scrollBy({ left: bang.clientWidth * 0.8, behavior: 'smooth' }); });
  bang.addEventListener('scroll', capNhat); window.addEventListener('resize', capNhat); capNhat();
});
