// Rà độ dài file âm thanh so với độ dài câu thoại để tìm câu bị cắt lệch (thu theo cảnh rồi cắt).
//   node scripts/audio-check.mjs            tốc độ đọc ngoài khoảng 8–20 ký tự/giây thì in ra
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVideos, segmentsOf, mp3Duration } from './video-lib.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let n = 0, bad = 0;
for (const v of await loadVideos(ROOT)) {
  for (const s of segmentsOf(v)) {
    const f = join(ROOT, 'videos', 'audio', s.file);
    if (!existsSync(f)) continue;
    n++;
    const d = mp3Duration(readFileSync(f));
    const spoken = s.parts.map((p) => p.text).join(' ');
    const rate = spoken.length / d;
    if (rate < 8 || rate > 20) {
      bad++;
      console.log(`${v.slug.slice(0, 7)} cảnh ${s.scene + 1} câu ${s.cue + 1}: ${d.toFixed(1)}s, ${rate.toFixed(1)} ký tự/s · ${s.text.slice(0, 60)}`);
    }
  }
}
console.log(`Đã rà ${n} câu, ${bad} câu đáng ngờ.`);
