// Kiểm tra dist/ sau khi build. CI chạy file này: lỗi nào ở đây cũng làm PR đỏ.
//  1. Mọi liên kết nội bộ trỏ tới trang có thật, và #anchor có thật trong trang đó. Mọi ảnh có file thật.
//  2. Mọi câu quiz có đúng một đáp án nằm trong các lựa chọn.
//  3. Trang chủ và trang ôn tập tồn tại.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
if (!existsSync(join(DIST, 'index.html'))) { console.error('Chưa có dist/index.html. Chạy npm run build trước.'); process.exit(1); }

const files = readdirSync(DIST).filter((f) => f.endsWith('.html'));
const html = Object.fromEntries(files.map((f) => [f, readFileSync(join(DIST, f), 'utf8')]));
const ids = Object.fromEntries(files.map((f) => [f, new Set([...html[f].matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const errors = [];

for (const f of files) {
  for (const [, href] of html[f].matchAll(/<a [^>]*href="([^"]+)"/g)) {
    if (/^(https?:|mailto:|data:)/.test(href)) continue;
    const [path, anchor] = href.split('#');
    const target = path || f;
    if (path && !path.endsWith('.html')) {          // file tải về (zip...) phải có thật trong dist
      if (!existsSync(join(DIST, decodeURIComponent(path)))) errors.push(`${f}: file tải về không có: ${href}`);
      continue;
    }
    if (!html[target]) { errors.push(`${f}: liên kết tới trang không có: ${href}`); continue; }
    if (anchor && !ids[target].has(decodeURIComponent(anchor))) errors.push(`${f}: không có mục #${anchor} trong ${target}`);
  }
  for (const [, src] of html[f].matchAll(/<img [^>]*src="([^"]+)"/g)) {
    if (/^(https?:|data:)/.test(src)) continue;
    if (!existsSync(join(DIST, decodeURIComponent(src)))) errors.push(`${f}: ảnh không có: ${src}`);
  }
  if (html[f].includes('[ảnh thiếu:')) errors.push(`${f}: có ảnh nhúng mà không tìm thấy file`);
  for (const [, q, ans, inner] of html[f].matchAll(/<div class="quiz" data-q="([^"]+)" data-answer="([^"]*)">([\s\S]*?)<div class="quiz-exp"/g)) {
    const keys = [...inner.matchAll(/data-k="([A-D])"/g)].map((m) => m[1]);
    if (!keys.includes(ans)) errors.push(`${f}: quiz ${q} có đáp án "${ans}" không nằm trong lựa chọn [${keys}]`);
  }
}
for (const must of ['index.html', '02-on-tap.html']) if (!html[must]) errors.push(`Thiếu trang bắt buộc: ${must}`);

if (errors.length) {
  console.error(`✗ ${errors.length} lỗi:\n` + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log(`✓ ${files.length} trang, mọi liên kết nội bộ và quiz đều hợp lệ.`);
