/* Tìm căn hộ Lumi hợp nhất trong 30 giây (12/12/2026).
 * 5 câu hỏi → chấm điểm từng căn cho thuê trong /data/tim-can.json → gợi ý 3 tòa có nhiều
 * căn khớp nhất (giá so với mức giữa) + các căn hợp nhất. Câu trả lời lưu trên URL (#a=…)
 * để gửi link cho người nhà xem cùng kết quả. Không gửi dữ liệu đi đâu.
 */
(function () {
  'use strict';
  var root = document.getElementById('tim-can');
  if (!root) return;
  var card = root.querySelector('.qz-card');
  var ZALO = root.getAttribute('data-zalo') || 'https://zalo.me/0977923284';
  var TYPE_NAME = { '1PN': '1 phòng ngủ', '2PN': '2 phòng ngủ', '3PN': '3 phòng ngủ', 'Duplex': 'Duplex' };
  var ZONE = { S: 'Lumi Signature', P: 'Lumi Prestige', E: 'Lumi Elite' };

  var Q = [
    { t: 'Ai sẽ ở căn hộ?', o: [
      { l: '1 người hoặc cặp đôi', s: 'Gọn gàng, tiết kiệm', w: { '1PN': 1, '2PN': .55 }, q: '1pn' },
      { l: 'Vợ chồng + 1 con nhỏ', s: 'Cần thêm 1 phòng ngủ', w: { '2PN': 1, '3PN': .55, '1PN': .15 }, q: '2pn' },
      { l: 'Gia đình 4 người trở lên', s: 'Cần 3 phòng ngủ', w: { '3PN': 1, 'Duplex': 1, '2PN': .35 }, q: '3pn' },
      { l: 'Ở ghép / nhóm bạn', s: 'Mỗi người một phòng', w: { '2PN': 1, '3PN': .9 }, q: '' } ] },
    { t: 'Tầm giá thuê mỗi tháng?', o: [
      { l: 'Dưới 9 triệu', a: 0, b: 9e6 }, { l: '9–12 triệu', a: 9e6, b: 12e6 },
      { l: '12–15 triệu', a: 12e6, b: 15e6 }, { l: '15–20 triệu', a: 15e6, b: 20e6 },
      { l: 'Trên 20 triệu', a: 20e6, b: 1e12 } ] },
    { t: 'Nội thất anh/chị cần?', o: [
      { l: 'Full nội thất', s: 'Xách vali vào ở ngay', k: 'full' },
      { l: 'Nội thất cơ bản', s: 'Tự sắm thêm, giá mềm hơn', k: 'basic' },
      { l: 'Sao cũng được', s: '', k: '' } ] },
    { t: 'Hướng ban công?', o: [
      { l: 'Mát: Đông Nam, Đông Bắc', s: 'Đón gió, ít nắng chiều', d: ['Đông Nam', 'Đông Bắc', 'Nam', 'Đông'] },
      { l: 'Hướng nào cũng được', s: '', d: null } ] },
    { t: 'Điều anh/chị ưu tiên nhất?', o: [
      { l: 'Giá tốt nhất', s: 'Rẻ hơn mặt bằng chung', p: 'cheap' },
      { l: 'Rộng rãi', s: 'Diện tích lớn trong cùng loại căn', p: 'big' },
      { l: 'Có ảnh thật, xem được ngay', s: 'Ảnh chụp thực tế căn hộ', p: 'real' },
      { l: 'Phân khu Signature', s: 'Bàn giao trước, cư dân đông', p: 'sig' } ] }
  ];

  var ans = [], step = 0, DATA = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var tr = function (v) { return (Math.round(v / 1e5) / 10).toLocaleString('vi-VN') + ' triệu'; };
  var med = function (a) { var s = a.slice().sort(function (x, y) { return x - y; }); var n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

  function readHash() {
    var m = /(?:^|[#&])a=([0-9-]+)/.exec(location.hash);
    if (!m) return;
    var a = m[1].split('-').map(Number);
    if (a.length === Q.length && a.every(function (v, i) { return v >= 0 && v < Q[i].o.length; })) { ans = a; step = Q.length; }
  }

  function renderQ() {
    var q = Q[step];
    card.innerHTML = '<div class="qz-bar"><span style="width:' + Math.round(step / Q.length * 100) + '%"></span></div>'
      + '<p class="qz-n">Câu ' + (step + 1) + '/' + Q.length + '</p><h2 class="qz-t">' + esc(q.t) + '</h2><div class="qz-opts">'
      + q.o.map(function (o, i) { return '<button type="button" class="qz-o' + (ans[step] === i ? ' on' : '') + '" data-i="' + i + '"><b>' + esc(o.l) + '</b>' + (o.s ? '<span>' + esc(o.s) + '</span>' : '') + '</button>'; }).join('')
      + '</div>' + (step ? '<button type="button" class="qz-back">← Quay lại</button>' : '');
    card.hidden = false;
    var first = card.querySelector('.qz-o'); if (first && step) first.focus({ preventScroll: true });
  }

  function score(u) {
    // u = [id,url,type,tower,area,dir,int,price,img,real,nImg]
    var why = [], miss = [];
    var who = Q[0].o[ans[0]], bud = Q[1].o[ans[1]], it = Q[2].o[ans[2]], hd = Q[3].o[ans[3]], pr = Q[4].o[ans[4]];
    var tw = who.w[u[2]] || 0;
    if (!tw) return null;
    var sc = 35 * tw; if (tw >= 1) why.push(TYPE_NAME[u[2]] + ' hợp số người ở'); else miss.push('loại căn chưa đúng ý');
    var p = u[7];
    if (p >= bud.a && p <= bud.b) { sc += 30; why.push('trong tầm giá'); }
    else { var d = (p < bud.a ? bud.a - p : p - bud.b) / 1e6; var part = Math.max(0, 1 - d / 3); sc += 30 * part; if (part < .99) miss.push(p > bud.b ? 'cao hơn tầm giá ' + tr(p - bud.b) : 'thấp hơn tầm giá'); }
    if (!it.k || u[6] === it.k) { sc += 15; if (it.k) why.push(it.l.toLowerCase()); }
    else if (it.k === 'basic' && u[6] === 'full') sc += 9;
    else if (!u[6]) sc += 5;
    else miss.push(u[6] === 'full' ? 'full nội thất' : 'nội thất cơ bản');
    if (!hd.d) sc += 10; else if (hd.d.indexOf(u[5]) >= 0) { sc += 10; why.push('hướng ' + u[5]); } else if (!u[5]) sc += 4; else miss.push('hướng ' + u[5]);
    var m = DATA.med[u[2]];
    if (pr.p === 'cheap' && m && u[4]) { var r = 1 - u[7] / u[4] / m.ppm; sc += Math.max(0, Math.min(10, 5 + r * 50)); if (r >= .05) why.unshift('giá/m² thấp hơn ' + Math.round(r * 100) + '% mặt bằng'); }
    if (pr.p === 'big') { var areas = DATA.u.filter(function (x) { return x[2] === u[2] && x[4]; }).map(function (x) { return x[4]; }); var below = areas.filter(function (a) { return a < u[4]; }).length; var pct = areas.length ? below / areas.length : 0; sc += 10 * pct; if (pct >= .6) why.unshift('rộng hơn ' + Math.round(pct * 100) + '% căn cùng loại'); }
    if (pr.p === 'real') { if (u[9]) { sc += 10; why.unshift('có ảnh thật'); } else if (u[10]) sc += 4; }
    if (pr.p === 'sig') { if (u[3].charAt(0) === 'S') { sc += 10; why.unshift('phân khu Signature'); } }
    return { u: u, s: Math.round(sc), why: why, miss: miss };
  }

  function towerCards(list) {
    var by = {};
    list.forEach(function (r) { (by[r.u[3]] = by[r.u[3]] || []).push(r); });
    return Object.keys(by).map(function (t) {
      var rs = by[t], prices = rs.map(function (r) { return r.u[7]; });
      var ppm = rs.filter(function (r) { return r.u[4]; }).map(function (r) { var m = DATA.med[r.u[2]]; return m && m.ppm ? (r.u[7] / r.u[4]) / m.ppm : 1; });
      return { t: t, n: rs.length, best: rs[0].s, p: med(prices), rel: ppm.length ? med(ppm) : 1 };
    }).sort(function (a, b) { return b.n - a.n || b.best - a.best; }).slice(0, 3);
  }

  function renderResult() {
    var all = DATA.u.map(score).filter(Boolean).sort(function (a, b) { return b.s - a.s || a.u[7] - b.u[7]; });
    var good = all.filter(function (r) { return r.s >= 70; });
    var show = (good.length ? good : all).slice(0, 6);
    var towers = towerCards(good.length >= 3 ? good : all.slice(0, 20));
    var sum = ans.map(function (a, i) { return Q[i].o[a].l; });
    var bud = Q[1].o[ans[1]], who = Q[0].o[ans[0]], it = Q[2].o[ans[2]];
    var qtext = [who.q, it.k === 'full' ? 'full' : it.k === 'basic' ? 'cơ bản' : '', bud.b < 1e12 ? 'dưới ' + Math.round(bud.b / 1e6) + 'tr' : '', bud.a ? 'từ ' + Math.round(bud.a / 1e6) + 'tr' : ''].filter(Boolean).join(' ');
    var ids = show.map(function (r) { return r.u[0]; });
    var msg = 'Chào anh, em tìm căn Lumi trên canholumi.com (' + sum.join(' · ') + '). Em muốn xem các căn: ' + ids.join(', ');
    card.innerHTML = '<div class="qz-bar"><span style="width:100%"></span></div>'
      + '<div class="qz-res-h"><h2 class="qz-t">' + (good.length ? '<b>' + good.length + ' căn</b> khớp nhu cầu của anh/chị' : 'Chưa có căn khớp đủ – đây là những căn gần nhất') + '</h2>'
      + '<p class="qz-sum">' + sum.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '<button type="button" class="qz-redo">Làm lại</button></p></div>'
      + (towers.length ? '<h3 class="qz-h3">3 tòa nhiều lựa chọn nhất</h3><div class="qz-towers">' + towers.map(function (t, i) {
          var d = Math.round((1 - t.rel) * 100);
          return '<a class="qz-tw" href="/cho-thue/toa-' + t.t.toLowerCase() + '/"><span class="qz-rank">' + (i + 1) + '</span><b>Tòa ' + esc(t.t) + '</b><small>' + esc(ZONE[t.t.charAt(0)] || 'Lumi Hà Nội') + '</small>'
            + '<span class="qz-tw-n">' + t.n + ' căn khớp · giá giữa ' + tr(t.p) + '</span>'
            + '<span class="qz-rel ' + (d >= 3 ? 'lo' : d <= -3 ? 'hi' : '') + '">' + (d >= 3 ? 'Thấp hơn ' + d + '%' : d <= -3 ? 'Cao hơn ' + (-d) + '%' : 'Ngang') + ' mặt bằng giá/m²</span></a>';
        }).join('') + '</div>' : '')
      + '<h3 class="qz-h3">Căn hợp nhất</h3><div class="qz-units">' + show.map(function (r) {
          var u = r.u;
          return '<a class="qz-u" href="' + esc(u[1]) + '"><span class="qz-img"><img src="' + esc(u[8]) + '" alt="Căn ' + esc(TYPE_NAME[u[2]]) + ' tòa ' + esc(u[3]) + '" loading="lazy" decoding="async" width="600" height="450"><span class="qz-match">Khớp ' + Math.min(100, r.s) + '%</span></span>'
            + '<span class="qz-ub"><b class="qz-p">' + tr(u[7]) + '<small>/tháng</small></b><span class="qz-ut">' + esc(TYPE_NAME[u[2]]) + ' · Tòa ' + esc(u[3]) + (u[4] ? ' · ' + String(u[4]).replace('.', ',') + ' m²' : '') + '</span>'
            + '<span class="qz-meta">' + [u[6] === 'full' ? 'Full nội thất' : u[6] === 'basic' ? 'Nội thất cơ bản' : '', u[5] ? 'Hướng ' + esc(u[5]) : '', 'Mã ' + esc(u[0])].filter(Boolean).join(' · ') + '</span>'
            + (r.why.length ? '<span class="qz-why">' + r.why.slice(0, 3).map(function (w) { return '<i>✓ ' + esc(w) + '</i>'; }).join('') + '</span>' : '')
            + (r.miss.length ? '<span class="qz-miss">Lưu ý: ' + esc(r.miss.join(', ')) + '</span>' : '') + '</span></a>';
        }).join('') + '</div>'
      + '<div class="qz-cta"><button type="button" class="btn btn-zalo qz-send">Gửi ' + ids.length + ' căn này qua Zalo</button>'
      + '<a class="btn btn-line" href="/?q=' + encodeURIComponent(qtext) + '#danh-sach">Xem tất cả căn tương tự</a>'
      + '<button type="button" class="btn btn-soft qz-share">Chép link kết quả</button></div>'
      + '<p class="qz-note">Giá là giá chủ nhà đang chào, cập nhật ' + new Date(DATA.at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) + '. Bấm "Gửi qua Zalo": tin nhắn chứa mã căn được chép sẵn, chỉ cần dán vào khung chat.</p>';
    card.hidden = false;
    card.querySelector('.qz-send').onclick = function () {
      var go = function () { location.href = ZALO; };
      try { navigator.clipboard.writeText(msg).then(go, go); } catch (e) { go(); }
    };
    card.querySelector('.qz-share').onclick = function (e) {
      var b = e.currentTarget;
      try { navigator.clipboard.writeText(location.href).then(function () { b.textContent = 'Đã chép link'; }); } catch (x) { }
    };
    if (window.gtag) try { window.gtag('event', 'tim_can_ket_qua', { so_can: good.length }); } catch (e) { }
  }

  function render() {
    if (step < Q.length) renderQ(); else renderResult();
  }

  card.addEventListener('click', function (e) {
    var o = e.target.closest('.qz-o');
    if (o) {
      ans[step] = Number(o.getAttribute('data-i'));
      step++;
      if (step === Q.length) history.replaceState(null, '', '#a=' + ans.join('-'));
      render();
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (e.target.closest('.qz-back')) { step = Math.max(0, step - 1); render(); return; }
    if (e.target.closest('.qz-redo')) { ans = []; step = 0; history.replaceState(null, '', location.pathname); render(); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });

  readHash();
  fetch('/data/tim-can.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; render();
  }).catch(function () {
    card.hidden = false;
    card.innerHTML = '<p>Chưa tải được dữ liệu căn. Anh/chị <a href="/#danh-sach">xem danh sách căn</a> hoặc nhắn Zalo để được tìm giúp.</p>';
  });
})();
