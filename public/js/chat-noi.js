// Hộp chat khách ↔ chủ homestay (góc phải dưới). Dùng textContent để mọi nội dung người dùng đều được thoát ký tự.
(function () {
  var goc = document.getElementById('hop-chat'); if (!goc) return;
  var csrf = goc.dataset.csrf, $ = function (id) { return document.getElementById(id); };
  var bang = $('hc-bang'), bong = $('hc-bong'), cham = $('hc-cham'), ds = $('hc-ds'), tin = $('hc-tin'), gui = $('hc-gui'), nd = $('hc-nd'),
      loi = $('hc-loi'), quay = $('hc-quay'), tieuDe = $('hc-tieu-de'), phu = $('hc-phu'), xem = $('hc-xem');
  var hienTai = null, daCo = {}, mo = false;
  function api(url, opt) {
    opt = opt || {}; opt.credentials = 'same-origin'; opt.headers = Object.assign({ Accept: 'application/json', 'X-CSRF-Token': csrf }, opt.headers || {});
    return fetch(url, opt).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.loi || 'Có lỗi xảy ra'); return d; }); });
  }
  function bao(m) { loi.textContent = m || ''; loi.hidden = !m; }
  function datCham(n) { cham.textContent = n > 99 ? '99+' : n; cham.hidden = !(n > 0); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  function veDanhSach(d) {
    datCham(d.soChuaDoc); ds.textContent = '';
    if (!d.ds.length) { ds.appendChild(el('div', 'hc-rong', goc.dataset.laKhach ? 'Chưa có cuộc trò chuyện nào. Mở trang một homestay và bấm “Nhắn tin cho chủ nhà” để bắt đầu.' : 'Chưa có khách nào nhắn cho bạn.')); return; }
    d.ds.forEach(function (m) {
      var a = el('button', 'hc-muc' + (m.chuaDoc ? ' chua-doc' : '')); a.type = 'button'; a.setAttribute('role', 'listitem');
      var t = el('span', 'hc-muc-tren'); t.appendChild(el('strong', '', m.tieuDe)); t.appendChild(el('span', 'small text-muted', m.luc));
      a.appendChild(t); a.appendChild(el('span', 'small text-muted', m.phu)); a.appendChild(el('span', 'hc-muc-tin', m.tinCuoi));
      if (m.chuaDoc) a.appendChild(el('span', 'cham-moi'));
      a.addEventListener('click', function () { moCuocTroChuyen(m.ma); });
      ds.appendChild(a);
    });
  }
  function layDanhSach() { return api('/api/chat').then(veDanhSach).catch(function () {}); }

  function veTin(list) {
    var moi = false;
    list.forEach(function (t) {
      if (daCo[t.ma]) return; daCo[t.ma] = true; moi = true;
      var e = el('div', 'tn ' + (t.cuaToi ? 'tn-toi' : 'tn-kia'));
      e.appendChild(el('div', 'tn-nd', t.noiDung)); e.appendChild(el('div', 'tn-gio', t.luc)); tin.appendChild(e);
    });
    if (moi) tin.scrollTop = tin.scrollHeight;
  }
  function hienDanhSach() {
    hienTai = null; daCo = {}; tin.textContent = ''; ds.hidden = false; tin.hidden = true; gui.hidden = true; quay.hidden = true; xem.hidden = true;
    tieuDe.textContent = 'Tin nhắn'; phu.textContent = ''; bao(''); layDanhSach();
  }
  function moCuocTroChuyen(ma) {
    hienTai = ma; daCo = {}; tin.textContent = ''; ds.hidden = true; tin.hidden = false; gui.hidden = false; quay.hidden = false; bao('');
    return api('/api/chat/' + encodeURIComponent(ma)).then(function (d) {
      tieuDe.textContent = d.tieuDe; phu.textContent = d.phu; if (d.maHomestay && goc.dataset.laKhach) { xem.href = '/homestay/' + d.maHomestay; xem.hidden = false; } else xem.hidden = true;
      veTin(d.tin); nd.focus(); layDanhSach();
    }).catch(function (e) { bao(e.message); });
  }
  function bat(batMo) {
    mo = batMo; bang.hidden = !mo; bong.setAttribute('aria-expanded', String(mo)); if (mo && !hienTai) hienDanhSach();
  }
  bong.addEventListener('click', function () { bat(!mo); });
  $('hc-dong').addEventListener('click', function () { bat(false); });
  quay.addEventListener('click', hienDanhSach);

  function guiTin() {
    var noi = nd.value.trim(); if (!noi || !hienTai) return; bao('');
    api('/api/chat/' + encodeURIComponent(hienTai), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'noiDung=' + encodeURIComponent(noi) })
      .then(function (d) { nd.value = ''; nd.style.height = ''; veTin(d.tin); }).catch(function (e) { bao(e.message); });
  }
  gui.addEventListener('submit', function (e) { e.preventDefault(); guiTin(); });
  nd.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); guiTin(); } });
  nd.addEventListener('input', function () { nd.style.height = 'auto'; nd.style.height = Math.min(nd.scrollHeight, 100) + 'px'; });

  // Nút "Nhắn tin cho chủ nhà" trên trang homestay: mở hộp chat thay vì chuyển trang.
  document.querySelectorAll('form[data-chat-chu]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault(); bat(true);
      api('/api/chat/chu/' + encodeURIComponent(f.dataset.chatChu), { method: 'POST' }).then(function (d) { return moCuocTroChuyen(d.ma); }).catch(function (er) { bao(er.message); });
    });
  });
  var p = new URLSearchParams(location.search).get('chat'); if (p) { bat(true); moCuocTroChuyen(p); }

  // Cập nhật định kỳ: đang xem một cuộc trò chuyện thì lấy tin mới (4 giây); còn lại chỉ cập nhật chấm đỏ (15 giây).
  setInterval(function () {
    if (document.hidden) return;
    if (mo && hienTai) api('/api/chat/' + encodeURIComponent(hienTai)).then(function (d) { veTin(d.tin); }).catch(function () {});
  }, 4000);
  setInterval(function () { if (!document.hidden && !(mo && hienTai)) layDanhSach(); }, 15000);
})();
