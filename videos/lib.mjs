// Bộ công cụ vẽ cảnh cho video bài giảng. Khung hình 1280 x 720, tọa độ tính bằng px.
// Mọi hàm nhận opts chung:
//   in: k      hiện từ nhịp k (nhịp = thứ tự câu thoại trong cảnh, bắt đầu từ 0)
//   out: k     ẩn từ nhịp k
//   hl: 'a-b'  tô sáng trong khoảng nhịp a..b ('a' = chỉ nhịp a, 'a+' = từ a trở đi)
//   cls: 'k:ten-class'  thêm class từ nhịp k (nhiều cái cách nhau bằng dấu phẩy)
//   tone: teal | amber | red | violet | blue | green | muted   (màu)
//   style: CSS thêm
export const W = 1280, H = 720;

const attrs = (o = {}) => [
  o.in != null && ` data-in="${o.in}"`,
  o.out != null && ` data-out="${o.out}"`,
  o.hl != null && ` data-hl="${o.hl}"`,
  o.cls && ` data-cls="${o.cls}"`,
].filter(Boolean).join('');
const pos = (x, y, w, h) => `left:${x}px;top:${y}px;${w != null ? `width:${w}px;` : ''}${h != null ? `height:${h}px;` : ''}`;
const toneCls = (o) => (o.tone ? ` t-${o.tone}` : '');

/** Tiêu đề cảnh: nhãn nhỏ + tiêu đề lớn ở góc trên */
export const head = (kicker, title, o = {}) =>
  `<div class="v-head"${attrs(o)}><div class="v-kicker">${kicker}</div><div class="v-title">${title}</div></div>`;

/** Hộp có viền: nội dung HTML tự do */
export const box = (x, y, w, h, html, o = {}) =>
  `<div class="v-box${toneCls(o)}${o.dashed ? ' dashed' : ''}${o.center !== false ? ' center' : ''}"${attrs(o)} style="${pos(x, y, w, h)}${o.style || ''}"><div class="v-in">${html}</div></div>`;

/** Chữ tự do */
export const text = (x, y, html, o = {}) =>
  `<div class="v-text${toneCls(o)}"${attrs(o)} style="${pos(x, y, o.w)}font-size:${o.size || 24}px;${o.align ? `text-align:${o.align};` : ''}${o.style || ''}">${html}</div>`;

/** Biểu tượng lớn (emoji) */
export const icon = (x, y, ch, o = {}) =>
  `<div class="v-icon"${attrs(o)} style="${pos(x, y)}font-size:${o.size || 64}px;${o.style || ''}">${ch}</div>`;

/** Mũi tên từ (x1,y1) tới (x2,y2); cong nếu có bend (px, lệch vuông góc). Nét tự vẽ ra khi hiện. */
export function arrow(x1, y1, x2, y2, o = {}) {
  const b = o.bend || 0;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const cx = mx - ((y2 - y1) / len) * b, cy = my + ((x2 - x1) / len) * b;
  const d = b ? `M${x1},${y1} Q${cx},${cy} ${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`;
  const label = o.label ? `<div class="v-alabel${toneCls(o)}" style="left:${b ? cx : mx}px;top:${(b ? cy : my) + (o.labelDy ?? -18)}px">${o.label}</div>` : '';
  return `<div class="v-arrow${toneCls(o)}${o.dashed ? ' dashed' : ''}"${attrs(o)}><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path d="${d}" pathLength="1"/><path class="head" d="${arrowHead(b ? cx : x1, b ? cy : y1, x2, y2)}"/></svg>${label}</div>`;
}
function arrowHead(fx, fy, x, y) {
  const a = Math.atan2(y - fy, x - fx), s = 13;
  return `M${x},${y} L${x - s * Math.cos(a - 0.45)},${y - s * Math.sin(a - 0.45)} L${x - s * Math.cos(a + 0.45)},${y - s * Math.sin(a + 0.45)} Z`;
}

/** Chấm sáng chạy dọc đường đi (gói tin, request...). points: [[x,y],...] */
export function packet(points, o = {}) {
  const d = 'M' + points.map((p) => p.join(',')).join(' L');
  return `<div class="v-packet${toneCls(o)}"${attrs(o)} style="offset-path:path('${d}');animation-duration:${o.dur || 2.4}s">${o.label || ''}</div>`;
}

/** Cửa sổ terminal. lines: [{cmd:'docker ps', in:1} | {out:'...', in:2, tone:'red'}] */
export function term(x, y, w, h, lines, o = {}) {
  // l.out là NỘI DUNG dòng kết quả, không phải nhịp ẩn: chỉ lấy in/hl/cls (ẩn dòng thì dùng hide)
  const la = (l) => attrs({ in: l.in, out: l.hide, hl: l.hl, cls: l.cls });
  const body = lines.map((l) => l.cmd != null
    ? `<div class="v-line cmd"${la(l)}><span class="ps">${l.prompt || o.prompt || (/VPS|Bash/.test(o.title || '') ? '$' : 'PS&gt;')}</span> <span class="type">${l.cmd}</span></div>`
    : `<div class="v-line out${toneCls(l)}"${la(l)}>${l.out}</div>`).join('');
  return `<div class="v-term"${attrs(o)} style="${pos(x, y, w, h)}"><div class="v-term-bar"><i></i><i></i><i></i><span>${o.title || 'PowerShell'}</span></div><div class="v-term-body">${body}</div></div>`;
}

/** Khối code; mỗi dòng có thể hiện/tô sáng theo nhịp. lines: [{t:'html', in, hl}] */
export const code = (x, y, w, lines, o = {}) =>
  `<div class="v-code"${attrs(o)} style="${pos(x, y, w)}"><div class="v-term-bar"><i></i><i></i><i></i><span>${o.title || 'Dockerfile'}</span></div><div class="v-code-body"${o.size ? ` style="font-size:${o.size}px"` : ''}>${lines.map((l) => `<div class="v-cl"${attrs(l)}>${l.t || '&nbsp;'}</div>`).join('')}</div></div>`;
/** Tô màu từ khóa trong khối code */
export const kw = (s) => `<span class="k">${s}</span>`;

/** Danh sách gạch đầu dòng, mỗi ý hiện ở một nhịp. items: [[nhịp, 'html'], ...] */
export const bullets = (x, y, w, items, o = {}) =>
  `<ul class="v-bullets${toneCls(o)}"${attrs(o)} style="${pos(x, y, w)}font-size:${o.size || 26}px">${items.map(([k, h, t]) => `<li data-in="${k}"${t ? ` class="t-${t}"` : ''}>${h}</li>`).join('')}</ul>`;

/** Nhãn nhỏ dạng viên thuốc */
export const pill = (x, y, html, o = {}) =>
  `<div class="v-pill${toneCls(o)}"${attrs(o)} style="${pos(x, y)}${o.style || ''}">${html}</div>`;

/** Dấu tích / dấu chéo lớn */
export const mark = (x, y, ok, o = {}) => icon(x, y, ok ? '✅' : '❌', { size: 44, ...o });

/** Bảng đơn giản: rows[0] là tiêu đề; rowIn[i] = nhịp hiện hàng i (bỏ qua hàng tiêu đề) */
export function table(x, y, w, rows, o = {}) {
  const [hd, ...rs] = rows;
  return `<table class="v-table"${attrs(o)} style="${pos(x, y, w)}font-size:${o.size || 21}px"><tr>${hd.map((c) => `<th>${c}</th>`).join('')}</tr>${rs.map((r, i) => `<tr${o.rowIn?.[i] != null ? ` data-in="${o.rowIn[i]}"` : ''}${o.rowHl?.[i] != null ? ` data-hl="${o.rowHl[i]}"` : ''}>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
}

/** Gom nhiều phần tử thành một nhóm (để cùng hiện/ẩn) */
export const group = (html, o = {}) => `<div class="v-group"${attrs(o)}>${html}</div>`;
