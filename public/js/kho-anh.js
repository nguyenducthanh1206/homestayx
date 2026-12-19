// Quản lý ảnh/video của phòng: tải lên, sắp xếp (kéo thả hoặc mũi tên), đặt ảnh bìa, xóa. Mục đầu tiên là ảnh bìa.
(() => {
  const kho = document.getElementById('kho-anh');
  if (!kho) return;
  const ds = document.getElementById('ds-anh'); const loi = document.getElementById('loi-anh'); const loiBia = document.getElementById('loi-bia'); const chon = document.getElementById('chon-tep');
  const toiDa = Number(kho.dataset.toiDa) || 12;
  const laVideo = u => /\.(mp4|webm)$/i.test(u);
  const capNhat = () => {
    [...ds.children].forEach((li, i) => {
      li.classList.toggle('la-bia', i === 0);
      const sai = i === 0 && laVideo(li.dataset.url);
      li.classList.toggle('sai-bia', sai);
      li.querySelector('.nhan-bia').textContent = sai ? 'Cần là ảnh' : 'Ảnh bìa';
    });
    loiBia.textContent = ds.firstElementChild && laVideo(ds.firstElementChild.dataset.url) ? 'Mục đầu tiên là ảnh bìa nên phải là ảnh: hãy đưa một ảnh lên đầu.' : '';
  };
  const nut = (ten, nhan, icon) => { const b = document.createElement('button'); b.type = 'button'; b.dataset[ten] = ''; b.title = nhan; b.setAttribute('aria-label', nhan); b.innerHTML = `<i class="bi bi-${icon}"></i>`; return b; };
  const taoMuc = (url) => {
    const li = document.createElement('li'); li.className = 'muc-anh'; li.draggable = true; li.dataset.url = url;
    const hid = document.createElement('input'); hid.type = 'hidden'; hid.name = 'anh'; hid.value = url; li.appendChild(hid);
    if (laVideo(url)) {
      const v = document.createElement('video'); v.src = url; v.muted = true; v.preload = 'metadata'; li.appendChild(v);
      const s = document.createElement('span'); s.className = 'loai-video'; s.innerHTML = '<i class="bi bi-play-circle"></i> Video'; li.appendChild(s);
    } else { const im = document.createElement('img'); im.src = url; im.alt = ''; li.appendChild(im); }
    const nb = document.createElement('span'); nb.className = 'nhan-bia'; nb.textContent = 'Ảnh bìa'; li.appendChild(nb);
    const g = document.createElement('span'); g.className = 'nut-anh';
    g.append(nut('lui', 'Đưa lên trước', 'arrow-left'), nut('bia', 'Đặt làm ảnh bìa', 'star'), nut('toi', 'Đưa ra sau', 'arrow-right'), nut('xoa', 'Xóa', 'x-lg'));
    li.appendChild(g); return li;
  };
  ds.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const li = b.closest('.muc-anh');
    if ('lui' in b.dataset && li.previousElementSibling) ds.insertBefore(li, li.previousElementSibling);
    else if ('toi' in b.dataset && li.nextElementSibling) ds.insertBefore(li.nextElementSibling, li);
    else if ('bia' in b.dataset) ds.insertBefore(li, ds.firstElementChild);
    else if ('xoa' in b.dataset) li.remove();
    capNhat();
  });
  let keo = null;
  ds.addEventListener('dragstart', e => { keo = e.target.closest('.muc-anh'); if (keo) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', keo.dataset.url); keo.classList.add('dang-keo'); } });
  ds.addEventListener('dragend', () => { if (keo) keo.classList.remove('dang-keo'); keo = null; capNhat(); });
  ds.addEventListener('dragover', e => {
    if (!keo) return; e.preventDefault();
    const dich = e.target.closest('.muc-anh'); if (!dich || dich === keo) return;
    const r = dich.getBoundingClientRect(); const sau = e.clientX > r.left + r.width / 2;
    ds.insertBefore(keo, sau ? dich.nextElementSibling : dich);
  });
  const bao = (dong) => { loi.hidden = !dong.length; loi.replaceChildren(...dong.map(d => { const p = document.createElement('div'); p.textContent = d; return p; })); };
  const taiLen = async (tep) => {
    let res; try { res = await fetch('/chu/phong/tai-len', { method: 'POST', headers: { 'X-CSRF-Token': kho.dataset.csrf, 'Content-Type': 'application/octet-stream' }, body: tep }); } catch { throw new Error('Mất kết nối tới máy chủ, hãy thử lại'); }
    const j = await res.json().catch(() => ({}));
    if (res.status === 413) throw new Error('Tệp quá lớn (ảnh tối đa 15 MB, video tối đa 40 MB)');
    if (!res.ok) throw new Error(j.loi || `Không tải lên được (mã ${res.status})`);
    return j.url;
  };
  chon.addEventListener('change', async () => {
    const loiTep = []; bao([]);
    for (const tep of [...chon.files]) {
      if (ds.children.length >= toiDa) { loiTep.push(`${tep.name}: đã đủ ${toiDa} ảnh/video cho mỗi phòng.`); continue; }
      const cho = document.createElement('li'); cho.className = 'muc-anh dang-tai'; cho.textContent = `Đang tải ${tep.name}…`; ds.appendChild(cho);
      try { const url = await taiLen(tep); cho.replaceWith(taoMuc(url)); }
      catch (e) { cho.remove(); loiTep.push(`${tep.name}: ${e.message}`); }
    }
    chon.value = ''; capNhat(); bao(loiTep);
    if (loiTep.length) loi.scrollIntoView({ block: 'nearest' });
  });
  capNhat();
})();

// Trang chi tiết phòng: bấm ảnh nhỏ để xem ảnh/video lớn
(() => {
  const x = document.getElementById('kho-xem'); if (!x) return;
  x.addEventListener('click', e => {
    const n = e.target.closest('.nho'); if (!n) return;
    x.querySelectorAll('.nho').forEach(o => o.classList.toggle('dang-chon', o === n));
    const khung = x.querySelector('.khung-chinh'); const url = n.dataset.xem;
    khung.textContent = '';
    const el = document.createElement(n.dataset.video === '1' ? 'video' : 'img');
    el.className = 'anh-phu'; el.src = url;
    if (el.tagName === 'VIDEO') { el.controls = true; el.autoplay = true; } else el.alt = 'Ảnh phòng';
    khung.appendChild(el);
  });
})();
