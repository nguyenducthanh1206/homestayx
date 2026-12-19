// Khung trò chuyện: gửi bằng fetch, tự cập nhật mỗi 4 giây (không dùng WebSocket để giữ cấu hình đơn giản).
(function () {
  var khung = document.getElementById('khung-chat'); if (!khung) return;
  var base = khung.dataset.base, csrf = khung.dataset.csrf;
  var ds = document.getElementById('chat-tin'), form = document.getElementById('chat-gui'), nd = document.getElementById('chat-nd'),
      loi = document.getElementById('chat-loi'), cho = document.getElementById('chat-cho'), luuY = document.getElementById('chat-ai'), nut = form.querySelector('button');
  var daCo = {}; Array.prototype.forEach.call(ds.children, function (e) { daCo[e.dataset.ma] = true; });
  function cuonXuong() { ds.scrollTop = ds.scrollHeight; }
  function ve(tin) {
    var moi = false;
    tin.forEach(function (t) {
      if (daCo[t.ma]) return; daCo[t.ma] = true; moi = true;
      var e = document.createElement('div'); e.className = 'tn ' + (t.cuaToi ? 'tn-toi' : 'tn-kia') + ' tn-' + t.vai; e.dataset.ma = t.ma;
      [['tn-ten', t.cuaToi ? 'Bạn' : t.ten], ['tn-nd', t.noiDung], ['tn-gio', t.luc]].forEach(function (p) {
        var d = document.createElement('div'); d.className = p[0]; d.textContent = p[1]; e.appendChild(d);
        if (p[0] === 'tn-ten' && !t.cuaToi) {
          var nhan = { ai: ['AI', 'nhan-ai'], bot: ['Hệ thống', ''], quantri: ['Nhân viên', 'nhan-nv'] }[t.vai];
          if (nhan) { d.appendChild(document.createTextNode(' ')); var b = document.createElement('span'); b.className = 'nhan-nguon ' + nhan[1]; b.textContent = nhan[0]; d.appendChild(b); }
        }
      });
      ds.appendChild(e);
    });
    if (moi) cuonXuong();
  }
  function ap(d) { ve(d.tin); if (cho) cho.hidden = !d.choNhanVien; if (luuY) luuY.hidden = !!d.choNhanVien; }
  function lay() {
    if (document.hidden) return;
    fetch(base + '/du-lieu', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d) ap(d); }).catch(function () {});
  }
  function gui() {
    var noi = nd.value.trim(); if (!noi) return;
    nut.disabled = true; loi.hidden = true;
    fetch(base, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'X-CSRF-Token': csrf }, body: 'noiDung=' + encodeURIComponent(noi) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (x) { if (!x.ok) { loi.textContent = x.d.loi || 'Không gửi được tin nhắn'; loi.hidden = false; } else { nd.value = ''; nd.style.height = ''; ap(x.d); } })
      .catch(function () { loi.textContent = 'Mất kết nối, vui lòng thử lại'; loi.hidden = false; })
      .then(function () { nut.disabled = false; nd.focus(); });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); gui(); });
  nd.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); gui(); } });
  nd.addEventListener('input', function () { nd.style.height = 'auto'; nd.style.height = Math.min(nd.scrollHeight, 140) + 'px'; });
  cuonXuong(); setInterval(lay, 4000);
})();
