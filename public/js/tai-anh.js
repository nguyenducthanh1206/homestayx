// Chọn ảnh -> tải lên ngay (fetch, gửi tệp thô + X-CSRF-Token) -> điền đường dẫn vào trường ẩn "anh" để gửi cùng biểu mẫu.
document.querySelectorAll('form[data-tai-anh]').forEach(form => {
  const chon = form.querySelector('input[type=file]'); const hid = form.querySelector('input[name=anh]');
  const ten = form.querySelector('[data-ten-tep]'); const loi = form.querySelector('[data-loi]') || form.parentElement.querySelector('[data-loi]');
  const xem = form.querySelector('img.xem-nho'); const nut = form.querySelector('button:not([type=button])');
  const khungNen = form.closest('.row')?.querySelector('.xem-nen');
  const baoLoi = m => { if (loi) loi.textContent = m || ''; };
  if (nut && form.getAttribute('action') !== '/admin/diem-den') nut.disabled = true;
  chon.addEventListener('change', async () => {
    const tep = chon.files[0]; if (!tep) return; baoLoi('');
    if (ten) ten.textContent = `Đang tải ${tep.name}…`; if (nut) nut.disabled = true;
    try {
      let res; try { res = await fetch(form.dataset.taiAnh, { method: 'POST', headers: { 'X-CSRF-Token': form.dataset.csrf, 'Content-Type': 'application/octet-stream' }, body: tep }); }
      catch { throw new Error('Mất kết nối tới máy chủ, hãy thử lại'); }
      const j = await res.json().catch(() => ({}));
      if (res.status === 413) throw new Error('Ảnh quá lớn (tối đa 15 MB)');
      if (!res.ok) throw new Error(j.loi || `Không tải lên được (mã ${res.status})`);
      hid.value = j.url; if (ten) ten.textContent = tep.name; if (nut) nut.disabled = false;
      if (xem) { xem.src = j.url; xem.hidden = false; }
      if (khungNen) { khungNen.style.backgroundImage = `url('${j.url}')`; khungNen.textContent = ''; }
    } catch (e) { hid.value = ''; if (ten) ten.textContent = 'Chưa chọn ảnh'; baoLoi(`${tep.name}: ${e.message}`); if (nut && form.getAttribute('action') !== '/admin/diem-den') nut.disabled = true; }
    chon.value = '';
  });
});
