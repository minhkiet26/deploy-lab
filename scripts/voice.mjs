// Đọc lời giảng trong videos/*.mjs thành mp3 bằng giọng Microsoft neural (edge-tts).
// Chế độ và giọng: videos/giong.json · cách đọc thuật ngữ: videos/thuat-ngu.json
// Câu nào đã có file (cùng nội dung, cùng giọng, cùng cách đọc) thì bỏ qua.
//   npm run voice                 đọc mọi bài
//   npm run voice -- bai-0        chỉ bài có slug chứa "bai-0"
// Văn bản được gửi tới dịch vụ đọc của Microsoft qua thư viện edge-tts (pip install edge-tts).
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVideos, segmentsOf, synth, voiceConfig } from './video-lib.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const AUDIO = join(ROOT, 'videos', 'audio');
mkdirSync(AUDIO, { recursive: true });
const filter = process.argv[2] || '';
const cfg = voiceConfig(ROOT);

const videos = (await loadVideos(ROOT)).filter((v) => v.slug.includes(filter));
const jobs = [];
for (const v of videos) for (const s of segmentsOf(v)) {
  const file = join(AUDIO, s.file);
  if (!(existsSync(file) && statSync(file).size > 0) && !jobs.some((j) => j.file === file)) jobs.push({ s, file });
}
console.log(`${videos.length} video · ${jobs.length} câu cần đọc (chế độ ${cfg.mode}, giọng ${cfg.voice}, tốc độ ${cfg.rate})`);

async function render({ s, file }) {
  if (s.parts.length === 1) return synth(s.parts[0].text, s.parts[0].voice, file, s.rate);
  // chế độ ghép: đọc từng phần rồi nối (mọi giọng đều ra mp3 24kHz/48kbps nên nối frame trực tiếp được)
  const bufs = [];
  for (let k = 0; k < s.parts.length; k++) {
    const tmp = `${file}.part${k}.mp3`;
    await synth(s.parts[k].text, s.parts[k].voice, tmp, s.rate);
    bufs.push(readFileSync(tmp));
    rmSync(tmp);
  }
  writeFileSync(file, Buffer.concat(bufs));
}

let done = 0, failed = 0;
const queue = jobs.slice();
async function worker() {
  while (queue.length) {
    const job = queue.shift();
    try { await render(job); } catch (e) { failed++; console.error(e.message.split('\n')[0]); }
    done++;
    console.log(`  ${done}/${jobs.length}`);
    await new Promise((r) => setTimeout(r, PAUSE)); // nghỉ giữa các lần gọi để đỡ bị dịch vụ chặn
  }
}
// WORKERS / PAUSE (ms): giảm tải khi dịch vụ chặn nhiều
const WORKERS = +process.env.WORKERS || 2, PAUSE = +process.env.PAUSE || 0;
await Promise.all(Array.from({ length: WORKERS }, worker));
if (failed) { console.error(`✗ ${failed} câu đọc lỗi. Chạy lại npm run voice để thử tiếp phần còn thiếu.`); process.exit(1); }
console.log('✓ Đủ âm thanh. Chạy npm run build để cập nhật trang.');
