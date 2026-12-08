// Ảnh căn hộ: tải từ Google Drive về, nén webp, phục vụ ngay trên canholumi.com
// (không gọi thẳng Drive từ trình duyệt khách → hết lỗi ảnh "?" khi Drive chặn tải hàng loạt).
//
// Mỗi ảnh có 2 cỡ: <id>-w600.webp (thẻ căn) và <id>-w1280.webp (trang căn, xem ảnh lớn).
// Bộ nhớ đệm .imgcache/ được GitHub Actions giữ lại giữa các lần dựng, nên mỗi ảnh chỉ tải 1 lần.
// Ảnh nào chưa tải được (Drive lỗi, hết thời gian) thì trang vẫn dùng link Drive và lần dựng sau tải tiếp.
import fs from 'node:fs';
import path from 'node:path';

export const SIZES = [['w600', 600, 72], ['w1280', 1280, 76]];
const file = (dir, id, s) => path.join(dir, `${id}-${s}.webp`);
const has = (dir, id) => SIZES.every(([s]) => fs.existsSync(file(dir, id, s)));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (canholumi-build)' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  if (!/^image\//.test(r.headers.get('content-type') || '')) throw new Error('không phải ảnh');
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length < 1000) throw new Error('ảnh rỗng');
  return b;
}

// 1) bản đã có trên web (phòng khi mất bộ nhớ đệm), 2) Drive thumbnail, 3) lh3 – thử lại có giãn cách.
async function fetchOne(id, dir, site, sharp) {
  try {
    const bufs = await Promise.all(SIZES.map(([s]) => get(`${site}/img/can/${id}-${s}.webp`)));
    SIZES.forEach(([s], i) => fs.writeFileSync(file(dir, id, s), bufs[i]));
    return 'web';
  } catch { /* chưa có trên web → tải từ Drive */ }
  const srcs = [`https://drive.google.com/thumbnail?id=${id}&sz=w1600`, `https://lh3.googleusercontent.com/d/${id}=w1600`];
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const u of srcs) {
      try {
        const src = await get(u);
        for (const [s, w, q] of SIZES) {
          const out = await sharp(src).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: q }).toBuffer();
          fs.writeFileSync(file(dir, id, s), out);
        }
        return 'drive';
      } catch (e) { last = e; }
    }
    await sleep(1500 * (attempt + 1));
  }
  throw last;
}

/**
 * ids: mã file Drive cần dùng. Trả về Set các mã đã có ảnh trên web (đã chép vào outDir).
 * budgetMs: giới hạn thời gian tải mới mỗi lần dựng; ảnh chưa kịp tải để lần sau.
 */
export async function localizeImages(ids, { cacheDir = '.imgcache', outDir, site, budgetMs = 240000, concurrency = 4 } = {}) {
  ids = [...new Set(ids)].filter(id => /^[\w-]{10,}$/.test(id));
  fs.mkdirSync(cacheDir, { recursive: true });
  const need = ids.filter(id => !has(cacheDir, id));
  const stat = { cached: ids.length - need.length, web: 0, drive: 0, failed: 0, skipped: 0 };

  if (need.length) {
    let sharp;
    try { sharp = (await import('sharp')).default; } catch { console.log('Ảnh căn: chưa cài sharp → bỏ qua tải ảnh mới'); }
    if (sharp) {
      const t0 = Date.now(); let k = 0;
      const worker = async () => {
        while (k < need.length) {
          const id = need[k++];
          if (Date.now() - t0 > budgetMs) { stat.skipped++; continue; }
          try { stat[await fetchOne(id, cacheDir, site, sharp)]++; }
          catch (e) { stat.failed++; console.log(`Ảnh ${id}: ${e.message}`); SIZES.forEach(([s]) => fs.rmSync(file(cacheDir, id, s), { force: true })); }
        }
      };
      await Promise.all(Array.from({ length: concurrency }, worker));
    } else stat.skipped = need.length;
  }

  // Dọn ảnh không còn dùng để bộ nhớ đệm không phình mãi
  const keep = new Set(ids);
  for (const f of fs.readdirSync(cacheDir)) { const m = /^(.+)-w\d+\.webp$/.exec(f); if (m && !keep.has(m[1])) fs.rmSync(path.join(cacheDir, f)); }

  const ok = new Set(ids.filter(id => has(cacheDir, id)));
  const dest = path.join(outDir, 'img', 'can');
  fs.mkdirSync(dest, { recursive: true });
  for (const id of ok) for (const [s] of SIZES) fs.copyFileSync(file(cacheDir, id, s), file(dest, id, s));
  fs.writeFileSync(path.join(cacheDir, 'ids.txt'), [...ok].sort().join('\n') + '\n');
  console.log(`Ảnh căn: ${ok.size}/${ids.length} phục vụ từ web · có sẵn ${stat.cached}, lấy lại từ web ${stat.web}, tải mới từ Drive ${stat.drive}, lỗi ${stat.failed}, để lần sau ${stat.skipped}`);
  return { ok, fresh: stat.web + stat.drive };
}
