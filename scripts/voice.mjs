// Đọc lời giảng trong videos/*.mjs thành mp3 bằng giọng Microsoft neural (edge-tts).
// Câu nào đã có file (cùng nội dung, cùng giọng) thì bỏ qua: sửa một câu chỉ đọc lại câu đó.
//   npm run voice                 đọc mọi bài
//   npm run voice -- bai-0        chỉ bài có slug chứa "bai-0"
//   VOICE=vi-VN-NamMinhNeural npm run voice    đổi giọng nam
// Văn bản được gửi tới dịch vụ đọc của Microsoft qua thư viện edge-tts (pip install edge-tts).
import { readdirSync, existsSync, mkdirSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadVideos, segmentsOf, audioName, VOICE, RATE } from './video-lib.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const AUDIO = join(ROOT, 'videos', 'audio');
mkdirSync(AUDIO, { recursive: true });
const filter = process.argv[2] || '';

const videos = (await loadVideos(ROOT)).filter((v) => v.slug.includes(filter));
const jobs = [];
for (const v of videos) for (const s of segmentsOf(v)) {
  const file = join(AUDIO, audioName(s.spoken));
  if (!existsSync(file) || statSync(file).size === 0) jobs.push({ v, s, file });
}
console.log(`${videos.length} video · ${jobs.length} câu cần đọc (giọng ${VOICE}, tốc độ ${RATE})`);

function speak({ s, file }) {
  return new Promise((ok, fail) => {
    const txt = join(tmpdir(), `dl-tts-${process.pid}-${Math.random().toString(36).slice(2)}.txt`);
    writeFileSync(txt, s.spoken, 'utf8');
    const p = spawn('python', ['-m', 'edge_tts', '--voice', VOICE, `--rate=${RATE}`, '--file', txt, '--write-media', file], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      rmSync(txt, { force: true });
      if (code === 0 && existsSync(file) && statSync(file).size > 0) ok();
      else { rmSync(file, { force: true }); fail(new Error(`edge-tts lỗi (${code}) với câu: "${s.text.slice(0, 60)}…"\n${err.slice(-400)}`)); }
    });
  });
}

let done = 0, failed = 0;
const queue = jobs.slice();
async function worker() {
  while (queue.length) {
    const job = queue.shift();
    for (let attempt = 1; ; attempt++) {
      try { await speak(job); break; }
      catch (e) {
        if (attempt >= 5) { failed++; console.error(e.message.split('\n')[0]); break; }
        await new Promise((r) => setTimeout(r, 4000 * attempt)); // dịch vụ hay từ chối khi gửi dồn dập
      }
    }
    done++;
    if (done % 10 === 0 || done === jobs.length) console.log(`  ${done}/${jobs.length}`);
  }
}
await Promise.all(Array.from({ length: 2 }, worker));
if (failed) { console.error(`✗ ${failed} câu đọc lỗi. Chạy lại npm run voice để thử tiếp.`); process.exit(1); }
console.log('✓ Đủ âm thanh. Chạy npm run build để cập nhật trang.');
