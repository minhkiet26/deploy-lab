// Liệt kê từ tiếng Anh còn sót trong lời đọc (chưa có trong videos/thuat-ngu.json).
//   node scripts/terms-check.mjs bai-3
import { fileURLToPath } from 'node:url';
import { loadVideos, segmentsOf } from './video-lib.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const filter = process.argv[2] || '';
// Âm tiết tiếng Việt không dấu hay gặp: bỏ qua
const VI = new Set(`a anh ba bai ban bao cho chi chu co con cu da dan dang di do du em gi giao hai hay hoa im khi khi kho la lai lam lan len mai may minh mo mot muon na nay ne nghe ngo nha nhau nhe nho nhu no noi ong qua quan ra sao sang se so tai tam tan tao thi tho thu tin toi tra trong tu va vai van ve vi voi xong y phai cai the ghi chi tho ngay hoi tinh tren duoi xem nam bon sau bay tam chin muoi mot ca cho thi lum bin sang tay khai nhieu ron xin nguy chuy ang hoc bat`.split(' '));
const count = new Map();
for (const v of (await loadVideos(ROOT)).filter((x) => x.slug.includes(filter))) {
  for (const s of segmentsOf(v)) for (const p of s.parts) {
    for (const w of p.text.match(/(?<![\p{L}\p{N}])[A-Za-z][A-Za-z0-9_.+#-]*(?![\p{L}\p{N}])/gu) || []) {
      const k = w.replace(/[.\-]+$/, '');
      if (k.length < 2 || VI.has(k.toLowerCase())) continue;
      count.set(k, (count.get(k) || 0) + 1);
    }
  }
}
console.log([...count].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w}(${n})`).join('  ') || 'Không còn từ tiếng Anh nào chưa có cách đọc.');
