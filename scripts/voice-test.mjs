// Tạo trang nghe thử các cách đọc thuật ngữ tiếng Anh -> videos/thu-giong/ (build chép sang dist/thu-giong/)
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { synth, mp3Duration, speechParts } from './video-lib.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'videos', 'thu-giong');
mkdirSync(OUT, { recursive: true });

const SENTENCES = [
  'Khi bạn build xong image mới, container đang chạy vẫn dùng image cũ. Phải tạo lại container thì mới lên phiên bản mới.',
  'Dockerfile là công thức. Docker Engine đọc công thức đó để build ra image, chạy image thành container, còn dữ liệu PostgreSQL thì để trong volume.',
  'Mỗi lần push code lên GitHub, GitHub Actions chạy CI, đẩy image lên registry, rồi deploy lên VPS qua SSH, với Nginx đứng trước làm reverse proxy.',
];
// Phiên âm theo cách dân lập trình Việt hay nói
const RESPELL = {
  'GitHub Actions': 'gít háp ác sần', 'Docker Engine': 'đốc cơ en gin', 'reverse proxy': 'ri vơ prốc xi',
  Dockerfile: 'đốc cơ phai', Docker: 'đốc cơ', GitHub: 'gít háp', PostgreSQL: 'pốt gờ rét', Nginx: 'en gin ích',
  container: 'con tên nơ', image: 'im mịch', volume: 'vo lum', build: 'bin', deploy: 'đi ploi', push: 'pút', code: 'cốt',
  registry: 'ré gít tri', CI: 'xi ai', VPS: 'vi pi ét', SSH: 'ét ét hát',
};
const TERMS = Object.keys(RESPELL).sort((a, b) => b.length - a.length);
const termRe = new RegExp(`(?<![\\p{L}])(${TERMS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}])`, 'gu');
const respell = (s) => s.replace(termRe, (m) => RESPELL[m]);

const VARIANTS = [
  { id: 'A', name: 'HoaiMy · để nguyên', make: (s) => [{ v: 'vi-VN-HoaiMyNeural', t: s }] },
  { id: 'B', name: 'HoaiMy · phiên âm kiểu dân dev Việt', make: (s) => [{ v: 'vi-VN-HoaiMyNeural', t: respell(s) }] },
  { id: 'C', name: 'NamMinh (nam) · phiên âm', make: (s) => [{ v: 'vi-VN-NamMinhNeural', t: respell(s) }] },
  { id: 'D', name: 'Ghép: HoaiMy + giọng Mỹ đọc thuật ngữ', make: (s) => speechParts(s, RESPELL, { mode: 'ghep', voice: 'vi-VN-HoaiMyNeural', termVoice: 'en-US-AvaNeural' }).map((p) => ({ v: p.voice, t: p.text })) },
  { id: 'E', name: 'Emma đa ngôn ngữ (nữ) · nguyên câu', make: (s) => [{ v: 'en-US-EmmaMultilingualNeural', t: s }] },
  { id: 'F', name: 'Andrew đa ngôn ngữ (nam) · nguyên câu', make: (s) => [{ v: 'en-US-AndrewMultilingualNeural', t: s }] },
];

// Ghi trang ngay cả khi chưa đủ mẫu (mẫu chưa có thì báo "đang tạo"), và chép thẳng sang dist/thu-giong
// để nghe được trên server đang chạy mà không cần build lại.
const DIST = join(ROOT, 'dist', 'thu-giong');
function writePage() {
  let html = '';
  for (const vr of VARIANTS) {
    html += `<section><h2>${vr.id}. ${vr.name}</h2>`;
    for (let i = 0; i < SENTENCES.length; i++) {
      const name = `${vr.id}${i + 1}.mp3`;
      const ok = existsSync(join(OUT, name));
      html += `<div class="row">${ok ? `<audio controls preload="none" src="${name}"></audio>` : '<span class="wait">⏳ đang tạo…</span>'}<p>${SENTENCES[i]}</p></div>`;
    }
    html += '</section>';
  }
  const page = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nghe thử giọng đọc</title>
<style>body{font:16px/1.6 "Segoe UI",system-ui;max-width:900px;margin:30px auto;padding:0 18px;background:#f6f5f1;color:#1d2126}h1{margin-bottom:4px}section{background:#fff;border:1px solid #e2e0d8;border-radius:12px;padding:14px 18px;margin:16px 0}h2{margin:0 0 8px;font-size:19px}.row{display:flex;gap:14px;align-items:center;margin:6px 0}.row p{margin:0;font-size:14.5px;color:#3c434c}audio{flex:none;height:36px}.wait{flex:none;width:300px;color:#8a6d1d}</style>
<h1>Nghe thử: đọc thuật ngữ tiếng Anh</h1><p>Cùng 3 câu, 6 cách đọc. Chọn cách nghe tự nhiên và dễ hiểu nhất (có thể chọn kiểu "B nhưng sửa vài từ"). Mẫu còn "đang tạo" thì tải lại trang sau ít phút.</p>${html}</html>`;
  writeFileSync(join(OUT, 'index.html'), page);
  if (existsSync(join(ROOT, 'dist'))) {
    mkdirSync(DIST, { recursive: true });
    writeFileSync(join(DIST, 'index.html'), page);
    for (const vr of VARIANTS) for (let i = 1; i <= SENTENCES.length; i++) {
      const name = `${vr.id}${i}.mp3`;
      if (existsSync(join(OUT, name))) writeFileSync(join(DIST, name), readFileSync(join(OUT, name)));
    }
  }
}

writePage();
for (const vr of VARIANTS) {
  for (let i = 0; i < SENTENCES.length; i++) {
    const file = join(OUT, `${vr.id}${i + 1}.mp3`);
    if (!existsSync(file)) {
      const parts = vr.make(SENTENCES[i]);
      const bufs = [];
      for (let k = 0; k < parts.length; k++) {
        const f = join(OUT, `_tmp_${vr.id}${i}_${k}.mp3`);
        await synth(parts[k].t, parts[k].v, f);
        bufs.push(readFileSync(f));
        rmSync(f);
      }
      writeFileSync(file, Buffer.concat(bufs)); // cùng định dạng 24kHz/48kbps nên nối frame trực tiếp được
      console.log(`  ${vr.id}${i + 1} ✓ (${mp3Duration(readFileSync(file)).toFixed(1)}s)`);
      writePage();
    }
  }
}
writePage();
console.log('✓ videos/thu-giong/index.html');
