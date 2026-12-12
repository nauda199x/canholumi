/* Trang ký gửi: giá tham khảo tức thì + gửi thông tin chủ nhà (12/12/2026).
 * Giá tham khảo lấy từ /data/tim-can.json (giá đang chào trên bảng hàng):
 * cùng tòa + loại căn → nếu < 3 căn thì cùng phân khu → toàn dự án; quy về giá/m².
 * Gửi: nếu form có data-endpoint (Apps Script) thì POST lưu vào Sheet; luôn có nút gửi Zalo
 * với tin nhắn chép sẵn. Không lưu gì trên máy khách.
 */
(function () {
  'use strict';
  var f = document.getElementById('kg');
  if (!f) return;
  var est = f.querySelector('.kg-est'), done = f.querySelector('.kg-done');
  var ZALO = f.getAttribute('data-zalo'), EP = f.getAttribute('data-endpoint');
  var D = null, last = null;
  var TN = { '1PN': '1 phòng ngủ', '2PN': '2 phòng ngủ', '3PN': '3 phòng ngủ', 'Duplex': 'Duplex', '?': 'chưa rõ loại' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var q = function (a, p) { var s = a.slice().sort(function (x, y) { return x - y; }); if (!s.length) return 0; var i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
  var trieu = function (v) { return (Math.round(v / 1e5) / 10).toLocaleString('vi-VN') + ' triệu'; };
  var ty = function (v) { return (Math.round(v / 1e7) / 100).toLocaleString('vi-VN') + ' tỷ'; };
  var val = function (n) { var e = f.elements[n]; if (!e) return ''; if (e.length && e[0] && e[0].type === 'radio') { for (var i = 0; i < e.length; i++) if (e[i].checked) return e[i].value; return ''; } return String(e.value || '').trim(); };
  var area = function () { var a = parseFloat(val('dt').replace(',', '.')); return a > 15 && a < 400 ? a : 0; };

  function estimate() {
    if (!D) return null;
    var mode = val('mode'), toa = val('toa'), loai = val('loai'), nt = val('nt'), a = area();
    if (!toa || !loai || loai === '?') return null;
    var rows = mode === 'ban'
      ? D.s.map(function (x) { return { type: x[0], tower: x[1], area: x[2], price: x[3], int: '' }; })
      : D.u.map(function (x) { return { type: x[2], tower: x[3], area: x[4], price: x[7], int: x[6] }; });
    rows = rows.filter(function (r) { return r.type === loai && r.price > 0; });
    var levels = [
      ['cùng tòa ' + toa, function (r) { return r.tower === toa; }],
      ['cùng phân khu', function (r) { return toa !== 'Khác' && r.tower.charAt(0) === toa.charAt(0); }],
      ['toàn dự án Lumi', function () { return true; }]
    ];
    for (var i = 0; i < levels.length; i++) {
      var pool = rows.filter(levels[i][1]);
      if (mode !== 'ban' && (nt === 'full' || nt === 'basic')) { var same = pool.filter(function (r) { return r.int === nt; }); if (same.length >= 3) pool = same; }
      if (pool.length < 3) continue;
      var ppm = pool.filter(function (r) { return r.area; }).map(function (r) { return r.price / r.area; });
      var prices = pool.map(function (r) { return r.price; });
      var mid, lo, hi;
      if (a && ppm.length >= 3) { mid = q(ppm, .5) * a; lo = q(ppm, .25) * a; hi = q(ppm, .75) * a; }
      else { mid = q(prices, .5); lo = q(prices, .25); hi = q(prices, .75); }
      return { mode: mode, n: pool.length, scope: levels[i][0], mid: mid, lo: lo, hi: hi, a: a, loai: loai, toa: toa };
    }
    return null;
  }

  function showEst() {
    var e = estimate(); last = e;
    if (!e) { est.hidden = true; return; }
    var fmt = e.mode === 'ban' ? ty : trieu, unit = e.mode === 'ban' ? '' : '/tháng';
    est.hidden = false;
    est.innerHTML = '<p class="kg-est-h">Giá tham khảo ' + (e.mode === 'ban' ? 'bán' : 'cho thuê') + ' – ' + esc(TN[e.loai]) + ', tòa ' + esc(e.toa) + (e.a ? ', ' + String(e.a).replace('.', ',') + ' m²' : '') + '</p>'
      + '<p class="kg-est-v">' + fmt(e.mid) + '<small>' + unit + '</small></p>'
      + '<p class="kg-est-r">Khoảng thường gặp: ' + fmt(e.lo) + ' – ' + fmt(e.hi) + unit + '</p>'
      + '<p class="kg-est-n">Tính từ ' + e.n + ' căn ' + esc(e.scope) + ' đang chào trên bảng hàng' + (e.a ? ', quy theo giá/m²' : '') + '. Giá tham khảo, chưa tính tầng, hướng, tình trạng nội thất.</p>';
  }

  function message() {
    var e = last, mode = val('mode') === 'ban' ? 'BÁN' : 'CHO THUÊ';
    var parts = ['Chủ nhà ký gửi ' + mode + ' căn Lumi',
      'Tòa: ' + val('toa'), 'Loại: ' + (TN[val('loai')] || val('loai')),
      area() ? 'Diện tích: ' + area() + ' m²' : '', 'Nội thất: ' + f.elements.nt.options[f.elements.nt.selectedIndex].text,
      val('gia') ? 'Giá mong muốn: ' + val('gia') : '', val('trong') ? 'Trống từ: ' + val('trong') : '',
      e ? 'Giá tham khảo web: ' + (e.mode === 'ban' ? ty(e.mid) : trieu(e.mid) + '/tháng') : '',
      val('note') ? 'Ghi chú: ' + val('note') : '', 'Liên hệ: ' + (val('ten') ? val('ten') + ' – ' : '') + val('sdt')];
    return parts.filter(Boolean).join('\n');
  }

  f.addEventListener('input', showEst);
  f.addEventListener('change', showEst);
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var bad = null;
    var phone = val('sdt').replace(/[\s.\-()]/g, '').replace(/^\+?84/, '0');
    if (!/^0\d{9}$/.test(phone)) bad = f.elements.sdt;
    else if (!val('toa')) bad = f.elements.toa;
    else if (!val('loai')) bad = f.elements.loai;
    f.querySelectorAll('.kg-bad').forEach(function (x) { x.classList.remove('kg-bad'); });
    if (bad) {
      bad.closest('.kg-f').classList.add('kg-bad');
      bad.focus();
      done.hidden = false;
      done.className = 'kg-done kg-err';
      done.textContent = bad === f.elements.sdt ? 'Số điện thoại/Zalo chưa đúng (10 số, bắt đầu bằng 0).' : 'Anh/chị chọn giúp em tòa và loại căn.';
      return;
    }
    showEst();
    var msg = message();
    var saved = false;
    if (EP) {
      try {
        var body = new URLSearchParams({ loai_tin: 'ky-gui', mode: val('mode'), ten: val('ten'), sdt: phone, toa: val('toa'), loai: val('loai'), dt: String(area() || ''), nt: val('nt'), gia: val('gia'), trong: val('trong'), note: val('note'), gia_tham_khao: last ? String(Math.round(last.mid)) : '', trang: location.href });
        fetch(EP, { method: 'POST', mode: 'no-cors', body: body });
        saved = true;
      } catch (x) { }
    }
    done.hidden = false;
    done.className = 'kg-done';
    done.innerHTML = '<p><b>' + (saved ? 'Đã nhận thông tin căn.' : 'Còn 1 bước:') + '</b> ' + (saved ? 'Bên em sẽ gọi/nhắn Zalo lại cho anh/chị. Gửi thêm ảnh căn qua Zalo để căn được hỏi nhanh hơn.' : 'bấm nút dưới – tin nhắn thông tin căn đã được chép sẵn, chỉ cần dán vào Zalo và gửi kèm ảnh căn.') + '</p>'
      + '<button type="button" class="btn btn-zalo kg-zalo">Gửi qua Zalo kèm ảnh căn</button>';
    done.querySelector('.kg-zalo').onclick = function () {
      var go = function () { location.href = ZALO; };
      try { navigator.clipboard.writeText(msg).then(go, go); } catch (x) { go(); }
    };
    if (window.gtag) try { window.gtag('event', 'ky_gui_gui', { mode: val('mode'), toa: val('toa') }); } catch (x) { }
    done.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  fetch('/data/tim-can.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) { D = d; showEst(); }).catch(function () { });
})();
