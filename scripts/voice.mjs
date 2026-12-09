// Đọc lời giảng trong videos/*.mjs thành mp3 bằng giọng Microsoft neural (edge-tts).
// Chế độ và giọng: videos/giong.json · cách đọc thuật ngữ: videos/thuat-ngu.json
// Câu nào đã có file (cùng nội dung, cùng giọng, cùng cách đọc) thì bỏ qua.
//   npm run voice                 đọc mọi bài
//   npm run voice -- bai-0        chỉ bài có slug chứa "bai-0"
// Biến môi trường: WORKERS (mặc định 2), PAUSE (ms nghỉ giữa các lần gọi), MAX (số cảnh tối đa mỗi lượt)
// Văn bản được gửi tới dịch vụ đọc của Microsoft qua thư viện edge-tts (pip install edge-tts).
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadVideos, segmentsOf, synth, voiceConfig } from './video-lib.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const AUDIO = join(ROOT, 'videos', 'audio');
mkdirSync(AUDIO, { recursive: true });
const filter = process.argv[2] || '';
const cfg = voiceConfig(ROOT);
const WORKERS = +process.env.WORKERS || 2, PAUSE = +process.env.PAUSE || 0, MAX = +process.env.MAX || Infinity;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Gom các câu còn thiếu theo cảnh: một cảnh = một lần gọi dịch vụ
const videos = (await loadVideos(ROOT)).filter((v) => v.slug.includes(filter));
const groups = [];
const seen = new Set();
let total = 0;
for (const v of videos) {
  const byScene = new Map();
  for (const s of segmentsOf(v)) {
    const file = join(AUDIO, s.file);
    if ((existsSync(file) && statSync(file).size > 0) || seen.has(file)) continue;
    seen.add(file);
    if (!byScene.has(s.scene)) byScene.set(s.scene, []);
    byScene.get(s.scene).push({ s, file });
  }
  for (const jobs of byScene.values()) { groups.push(jobs); total += jobs.length; }
}
const todo = groups.slice(0, MAX);
const todoCount = todo.reduce((n, g) => n + g.length, 0);
console.log(`${videos.length} video · ${total} câu cần đọc (${groups.length} cảnh; lượt này ${todo.length} cảnh) · chế độ ${cfg.mode}, giọng ${cfg.voice}`);

// Đọc cả nhóm trong một lần gọi (chỉ khi mỗi câu là một phần, cùng giọng)
function batch(jobs) {
  return new Promise((resolve) => {
    const jf = join(tmpdir(), `tts-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
    writeFileSync(jf, JSON.stringify({ voice: jobs[0].s.parts[0].voice, rate: jobs[0].s.rate, items: jobs.map((j) => ({ text: j.s.parts[0].text, out: j.file })) }));
    const p = spawn('python', ['-I', join(ROOT, 'scripts', 'tts_batch.py'), jf], { windowsHide: true });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.on('close', () => {
      rmSync(jf, { force: true });
      try { resolve(JSON.parse(out.trim().split('\n').pop())); } catch { resolve({ ok: false, error: out.slice(-200) }); }
    });
  });
}

async function single({ s, file }) {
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
const queue = todo.slice();
async function worker() {
  while (queue.length) {
    const jobs = queue.shift();
    let ok = false;
    if (jobs.length > 1 && jobs.every((j) => j.s.parts.length === 1)) {
      for (let a = 1; a <= 4 && !ok; a++) {
        const r = await batch(jobs);
        ok = r.ok;
        if (!ok) { if (a === 4) console.error(`  cảnh lỗi (${r.error}), chuyển sang đọc từng câu`); else await sleep(4000 * a); }
      }
    }
    if (!ok) for (const j of jobs) { try { await single(j); } catch (e) { failed++; console.error(e.message.split('\n')[0]); } }
    done += jobs.length;
    console.log(`  ${done}/${todoCount}`);
    await sleep(PAUSE);
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));
if (failed) { console.error(`✗ ${failed} câu đọc lỗi. Chạy lại npm run voice để thử tiếp phần còn thiếu.`); process.exit(1); }
console.log(total > done ? `… còn ${total - done} câu, chạy tiếp lượt sau.` : '✓ Đủ âm thanh. Chạy npm run build để cập nhật trang.');
