// Biến ghi chú Obsidian trong content/ (+ extra/) thành website học tập tĩnh trong dist/.
// Hỗ trợ: frontmatter, [[wikilink|alias#heading]], ảnh ![[anh.png|chú thích]], callout lồng nhau/thu gọn, mermaid, canvas,
// quiz trắc nghiệm -> câu hỏi tương tác, callout question- -> thẻ ôn tập lặp lại ngắt quãng,
// - [ ] -> checklist lưu tiến độ.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync, cpSync, existsSync } from 'node:fs';
import { zipSample } from './zip-sample.mjs';
import { join, basename, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import YAML from 'yaml';
import hljs from 'highlight.js';
import { loadVideos, segmentsOf, mp3Duration } from './video-lib.mjs';

// Phần tử gán vào nhịp lớn hơn số câu của cảnh sẽ không bao giờ hiện: kéo về câu cuối
const clampCues = (html, n) => html.replace(/data-in="(\d+)"/g, (m, d) => (+d >= n ? `data-in="${n - 1}"` : m));

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SOURCES = [join(ROOT, 'content'), join(ROOT, 'extra')];
const OUT = join(ROOT, 'dist');
const SITE = join(ROOT, 'site');
const SITE_TITLE = 'Deploy Lab';

// ---------- tiện ích ----------
const deaccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const slugify = (s) => deaccent(String(s)).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stripTags = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const KIND = {
  'bài học': 'lesson', lab: 'lab', 'khái niệm': 'concept', 'ôn tập': 'review',
  'mục lục': 'index', 'lộ trình': 'roadmap', 'dự án': 'project', 'hướng dẫn': 'guide', 'diễn tập': 'drill',
};
const KIND_LABEL = {
  lesson: 'Bài học', lab: 'Lab thực hành', concept: 'Khái niệm', review: 'Ôn tập', index: 'Mục lục',
  roadmap: 'Lộ trình', project: 'Dự án', guide: 'Hướng dẫn', canvas: 'Sơ đồ', ref: 'Tham khảo', drill: 'Diễn tập',
};

// ---------- nạp trang ----------
const pages = [];
const byName = new Map();
for (const src of SOURCES) {
  for (const file of walk(src)) {
    const ext = extname(file);
    if (!['.md', '.canvas'].includes(ext)) continue;
    const name = basename(file, ext);
    const raw = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    let fm = {}, body = raw;
    if (ext === '.md') {
      const m = /^---\n([\s\S]*?)\n---\n?/.exec(raw);
      if (m) { fm = YAML.parse(m[1]) || {}; body = raw.slice(m[0].length); }
    }
    const kind = ext === '.canvas' ? 'canvas' : KIND[fm.loai] || 'ref';
    const page = { file, name, ext, fm, body, kind, slug: slugify(name), title: name, folder: relative(src, file).split(/[\\/]/).slice(0, -1).join('/') };
    const h1 = /^#\s+(.+)$/m.exec(body);
    if (h1 && ext === '.md') page.title = h1[1].trim();
    pages.push(page);
    byName.set(name.toLowerCase(), page);
    for (const a of fm.aliases || []) byName.set(String(a).toLowerCase(), page);
  }
}
const resolve = (name) => byName.get(name.replace(/\.(md|canvas)$/i, '').trim().toLowerCase());
const withoutCode = (md) => md.replace(/^[> ]*(```|~~~)[\s\S]*?^[> ]*\1/gm, '').replace(/`[^`\n]*`/g, '');
// File .base của Obsidian không có trên web: trang chủ đảm nhận việc theo dõi tiến độ
const HOME_ALIASES = /^tiến độ học(\.base)?$/i;

// Nhãn ngắn cho thanh điều hướng: "Bài 3 - ..." -> số 3 + phần còn lại
function shortLabel(p) {
  const m = /^(Bài|Lab)\s+(\d+)\s*-\s*(.+)$/.exec(p.name);
  if (m) return { num: (m[1] === 'Lab' ? 'L' : '') + m[2], text: m[3] };
  return { num: '', text: p.name.replace(/^\d+\s*-\s*/, '') };
}

// ---------- cấu trúc khóa học: đọc từ "00 - Mục lục" ----------
const indexPage = pages.find((p) => p.kind === 'index');
const groups = [];
{
  const sec = indexPage.body.split(/^## Thứ tự nên đọc/m)[1].split(/^---$/m)[0];
  let g = null;
  for (const line of sec.split('\n')) {
    const h = /^###\s+(.+)$/.exec(line);
    if (h) { g = { title: h[1].trim(), items: [] }; groups.push(g); continue; }
    const it = /^(?:\d+\.|-)\s+\[\[([^\]|#]+)/.exec(line);
    if (it && g) {
      const p = resolve(it[1]);
      if (p && !g.items.includes(p)) g.items.push(p);
    }
  }
}
// Trang dự án (thư mục extra/) chưa được Mục lục liệt kê thì chèn trước nhóm tham khảo
const listed = new Set(groups.flatMap((g) => g.items));
const projects = pages.filter((p) => p.kind === 'project' && !listed.has(p));
if (projects.length) {
  const refIdx = groups.findIndex((g) => !/Chặng|Bắt đầu/.test(g.title));
  groups.splice(refIdx < 0 ? groups.length : refIdx, 0, { title: 'Dự án', items: projects });
}
for (const g of groups) {
  const m = /Chặng\s+(\d+)/.exec(g.title);
  g.stage = m ? +m[1] : null;
  g.short = g.title.replace(/^Chặng\s+\d+:\s*/, '');
  g.isCourse = g.stage != null || /Bắt đầu/.test(g.title);
}
const nonEmptyGroups = groups.filter((g) => g.items.length);
const course = nonEmptyGroups.filter((g) => g.isCourse).flatMap((g) => g.items);
const groupOf = new Map();
for (const g of nonEmptyGroups) for (const p of g.items) if (!groupOf.has(p)) groupOf.set(p, g);

// Khái niệm theo nhóm A–F
const conceptGroups = new Map();
for (const p of pages.filter((p) => p.kind === 'concept').sort((a, b) => a.name.localeCompare(b.name, 'vi'))) {
  const n = p.fm.nhom || 'Khác';
  if (!conceptGroups.has(n)) conceptGroups.set(n, []);
  conceptGroups.get(n).push(p);
}

// Cổng qua chặng: "Dấu hiệu sẵn sàng đi tiếp" trong trang Lộ trình
const roadmap = pages.find((p) => p.kind === 'roadmap');
const gates = {};
if (roadmap) {
  for (const part of roadmap.body.split(/^### /m).slice(1)) {
    const m = /^Chặng\s+(\d+)/.exec(part);
    if (!m) continue;
    const can = /\*\*Làm được:\*\*\s*(.+)/.exec(part);
    const sig = part.split(/\*\*Dấu hiệu[^*]*\*\*/)[1] || '';
    gates[m[1]] = {
      can: can ? can[1].charAt(0).toUpperCase() + can[1].slice(1) : '',
      checks: sig.split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2)),
    };
  }
}

// Liên kết ngược: trang nào nhắc tới trang nào
const backlinks = new Map();
for (const p of pages) {
  for (const m of withoutCode(p.body).matchAll(/\[\[([^\]|#\\]+)/g)) {
    const t = resolve(m[1]);
    if (!t || t === p) continue;
    if (!backlinks.has(t)) backlinks.set(t, new Set());
    backlinks.get(t).add(p);
  }
}

// ---------- markdown ----------
let ctx = null; // trạng thái của trang đang render
const marked = new Marked({ gfm: true });

function wikilinkHtml(inner) {
  const [target, alias] = inner.replace(/\\\|/g, '|').split('|');
  const [name, heading] = target.split('#');
  const label = alias?.trim() || (heading ? (name.trim() ? `${name.trim()} › ${heading}` : heading) : name.trim());
  if (HOME_ALIASES.test(name.trim())) return `<a class="wl" href="index.html">${esc(label.replace(/\.base$/, ''))}</a>`;
  const p = name.trim() ? resolve(name) : ctx.page;
  if (!p) return `<span class="wl-missing" title="Chưa có trang này">${esc(label)}</span>`;
  const anchor = heading ? '#' + slugify(heading) : '';
  const href = p === ctx.page && anchor ? anchor : `${p.slug}.html${anchor}`;
  return `<a class="wl" data-p="${p.slug}" href="${href}">${esc(label)}</a>`;
}

// Ảnh: ![[ten-anh.png|chú thích]] kiểu Obsidian. File ảnh nằm ở bất kỳ đâu trong content/ (thường content/Ảnh/).
const IMAGES = new Map(SOURCES.flatMap((s) => walk(s)).filter((f) => /\.(png|jpe?g|webp|svg)$/i.test(f)).map((f) => [basename(f).toLowerCase(), f]));
const usedImages = new Set();
function imageHtml(inner) {
  const [file, cap] = inner.split('|').map((s) => s.trim());
  const src = IMAGES.get(file.toLowerCase());
  if (!src) return `<span class="wl-missing" title="Chưa có ảnh này">[ảnh thiếu: ${esc(file)}]</span>`;
  usedImages.add(src);
  const alt = cap || file;
  return `<span class="img-wrap"><a href="assets/img/${encodeURIComponent(basename(src))}" target="_blank" rel="noopener"><img src="assets/img/${encodeURIComponent(basename(src))}" alt="${esc(alt)}" loading="lazy"></a>${cap ? `<span class="img-cap">${esc(cap)}</span>` : ''}</span>`;
}

marked.use({
  extensions: [{
    name: 'embedImage', level: 'inline',
    start: (src) => { const i = src.indexOf('![['); return i < 0 ? undefined : i; },
    tokenizer(src) {
      const m = /^!\[\[([^\]\n]+?\.(?:png|jpe?g|webp|svg)(?:\|[^\]\n]*)?)\]\]/i.exec(src);
      if (m) return { type: 'embedImage', raw: m[0], inner: m[1] };
    },
    renderer: (t) => imageHtml(t.inner),
  }, {
    name: 'wikilink', level: 'inline',
    start: (src) => { const i = src.indexOf('[['); return i < 0 ? undefined : i; },
    tokenizer(src) {
      const m = /^\[\[([^\]\n]+?)\]\]/.exec(src);
      if (m) return { type: 'wikilink', raw: m[0], inner: m[1] };
    },
    renderer: (t) => wikilinkHtml(t.inner),
  }],
  renderer: {
    heading({ tokens, depth }) {
      const html = this.parser.parseInline(tokens);
      let id = slugify(stripTags(html)) || 'h';
      while (ctx.ids.has(id)) id += '-2';
      ctx.ids.add(id);
      if (!ctx.inCallout && (depth === 2 || depth === 3)) ctx.toc.push({ depth, id, text: stripTags(html) });
      if (depth === 1) return `<h1 id="${id}">${html}</h1>\n`;
      return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${html}</h${depth}>\n`;
    },
    code({ text, lang }) {
      lang = (lang || '').trim().split(/\s/)[0];
      if (lang === 'mermaid') { ctx.mermaid = true; return `<pre class="mermaid">${esc(text)}</pre>\n`; }
      const language = hljs.getLanguage(lang) ? lang : 'plaintext';
      const hl = hljs.highlight(text, { language }).value;
      const label = { bash: 'Bash', powershell: 'PowerShell', csharp: 'C#', dockerfile: 'Dockerfile', yaml: 'YAML', nginx: 'Nginx', ini: 'INI', json: 'JSON', http: 'HTTP', typescript: 'TypeScript', text: 'Văn bản' }[lang] || lang || 'Văn bản';
      return `<div class="code"><div class="code-head"><span>${esc(label)}</span><button class="copy" type="button">Chép</button></div><pre><code class="hljs language-${language}">${hl}</code></pre></div>\n`;
    },
    checkbox({ checked }) {
      return `<input type="checkbox" class="task" data-task="${ctx.page.slug}:${ctx.task++}"${checked ? ' checked' : ''}> `;
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const ext = /^https?:/.test(href);
      return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}${ext ? ' target="_blank" rel="noopener" class="ext"' : ''}>${text}</a>`;
    },
    table(token) {
      // bọc bảng để cuộn ngang trên điện thoại
      const head = token.header.map((c) => `<th>${this.parser.parseInline(c.tokens)}</th>`).join('');
      const rows = token.rows.map((r) => `<tr>${r.map((c) => `<td>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`).join('');
      return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
    },
  },
});

const inline = (s) => marked.parseInline(s || '');

const CALLOUT_DEFAULT = {
  abstract: 'Tóm tắt', info: 'Thông tin', tip: 'Mẹo', success: 'Kết quả', question: 'Câu hỏi',
  warning: 'Cảnh báo', danger: 'Nguy hiểm', example: 'Ví dụ', todo: 'Việc cần làm', explain: 'Giải thích',
};

// Tách các khối callout (dòng bắt đầu "> [!") khỏi markdown thường, render đệ quy.
function renderBlocks(md) {
  const lines = md.split('\n');
  const out = [];
  let buf = [];
  let fence = null;
  const flush = () => { if (buf.length) out.push(marked.parse(buf.join('\n'))); buf = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const f = /^\s*(```|~~~)/.exec(line);
    if (f) { if (!fence) fence = f[1]; else if (line.trim().startsWith(fence)) fence = null; }
    if (!fence && /^>\s?\[!\w+\]/.test(line)) {
      flush();
      const block = [line];
      let j = i + 1;
      while (j < lines.length && /^>/.test(lines[j]) && !/^>\s?\[!\w+\]/.test(lines[j])) block.push(lines[j++]);
      out.push(renderCallout(block));
      i = j - 1;
      continue;
    }
    buf.push(line);
  }
  flush();
  return out.join('\n');
}

function renderCallout(block) {
  const lines = block.map((l) => l.replace(/^>\s?/, ''));
  const [, type0, fold, title] = /^\[!(\w+)\]([-+]?)\s*(.*)$/.exec(lines[0]);
  const type = type0.toLowerCase();
  const body = lines.slice(1).join('\n');
  ctx.inCallout++;
  try {
    if (type === 'question' && !fold && /^- [A-D]\.\s/m.test(body) && /\[!success\]-?\s*Đáp án:\s*[A-D]/.test(body)) return renderQuiz(title, body);
    if (type === 'question' && fold === '-') return renderCard(title, body);
    const t = inline(title || CALLOUT_DEFAULT[type] || type);
    const b = renderBlocks(body);
    if (fold) return `<details class="callout c-${type}"${fold === '+' ? ' open' : ''}><summary class="callout-title">${t}</summary><div class="callout-body">${b}</div></details>`;
    return `<div class="callout c-${type}"><div class="callout-title">${t}</div>${b.trim() ? `<div class="callout-body">${b}</div>` : ''}</div>`;
  } finally { ctx.inCallout--; }
}

function renderQuiz(title, body) {
  const lines = body.split('\n');
  const opts = [];
  let answer = null, exp = [];
  let inAns = false;
  for (const l of lines) {
    const o = /^- ([A-D])\.\s+(.*)$/.exec(l);
    const a = /^>\s?\[!success\]-?\s*Đáp án:\s*([A-D])/.exec(l);
    if (a) { answer = a[1]; inAns = true; continue; }
    if (inAns) { exp.push(l.replace(/^>\s?/, '')); continue; }
    if (o) opts.push({ k: o[1], html: inline(o[2]) });
  }
  const id = `${ctx.page.slug}:q${++ctx.quiz}`;
  const q = { id, page: ctx.page.slug, pageTitle: ctx.page.title, q: inline(title), opts, answer, exp: renderBlocks(exp.join('\n')) };
  ctx.quizzes.push(q);
  return quizHtml(q);
}

function quizHtml(q) {
  return `<div class="quiz" data-q="${q.id}" data-answer="${q.answer}">
<div class="quiz-q"><span class="quiz-badge">Kiểm tra nhanh</span>${q.q}</div>
<div class="quiz-opts">${q.opts.map((o) => `<button type="button" class="quiz-opt" data-k="${o.k}"><span class="k">${o.k}</span><span class="t">${o.html}</span></button>`).join('')}</div>
<div class="quiz-exp" hidden><div class="quiz-verdict"></div><div class="quiz-why">${q.exp}</div><button type="button" class="quiz-retry">Làm lại câu này</button></div>
</div>`;
}

function renderCard(title, body) {
  const id = `${ctx.page.slug}:c${++ctx.card}`;
  return `<div class="card" data-card="${id}">
<div class="card-q">${inline(title)}</div>
<div class="card-tools"><button type="button" class="card-reveal">Tự trả lời trong đầu, rồi bấm để xem đáp án</button><span class="card-due"></span></div>
<div class="card-a" hidden>${renderBlocks(body)}
<div class="card-rate"><span>Bạn nhớ tới đâu?</span><button type="button" data-r="0" class="r0">Chưa nhớ</button><button type="button" data-r="1" class="r1">Nhớ một phần</button><button type="button" data-r="2" class="r2">Nhớ chắc</button></div></div>
</div>`;
}

// ---------- canvas ----------
function renderCanvas(page) {
  const data = JSON.parse(page.body);
  const nodes = data.nodes.filter((n) => n.type === 'group' || (n.text || '').trim());
  const minX = Math.min(...nodes.map((n) => n.x)) - 40, minY = Math.min(...nodes.map((n) => n.y)) - 60;
  const maxX = Math.max(...nodes.map((n) => n.x + n.width)) + 40, maxY = Math.max(...nodes.map((n) => n.y + n.height)) + 40;
  const W = maxX - minX, H = maxY - minY;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const pt = (n, side) => {
    const x = n.x - minX, y = n.y - minY;
    return { top: [x + n.width / 2, y], bottom: [x + n.width / 2, y + n.height], left: [x, y + n.height / 2], right: [x + n.width, y + n.height / 2] }[side || 'right'];
  };
  const dir = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  const edges = data.edges.filter((e) => byId.has(e.fromNode) && byId.has(e.toNode)).map((e) => {
    const a = pt(byId.get(e.fromNode), e.fromSide), b = pt(byId.get(e.toNode), e.toSide);
    const da = dir[e.fromSide || 'right'], db = dir[e.toSide || 'left'];
    const k = Math.max(60, Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
    const c1 = [a[0] + da[0] * k, a[1] + da[1] * k], c2 = [b[0] + db[0] * k, b[1] + db[1] * k];
    const mid = [(a[0] + 3 * c1[0] + 3 * c2[0] + b[0]) / 8, (a[1] + 3 * c1[1] + 3 * c2[1] + b[1]) / 8];
    return { d: `M${a} C${c1} ${c2} ${b}`, label: e.label, mid, alt: !!e.color };
  });
  const groupsHtml = nodes.filter((n) => n.type === 'group').map((n) =>
    `<div class="cv-group" style="left:${n.x - minX}px;top:${n.y - minY}px;width:${n.width}px;height:${n.height}px"><span>${esc(n.label || '')}</span></div>`).join('');
  const nodesHtml = nodes.filter((n) => n.type !== 'group').map((n) =>
    `<div class="cv-node" style="left:${n.x - minX}px;top:${n.y - minY}px;width:${n.width}px;min-height:${n.height}px">${renderBlocks(n.text.replace(/\n/g, '  \n'))}</div>`).join('');
  const svg = `<svg class="cv-edges" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>${edges.map((e) => `<path class="${e.alt ? 'alt' : ''}" d="${e.d}" marker-end="url(#arr)"/>`).join('')}</svg>`;
  const labels = edges.filter((e) => e.label).map((e) => `<div class="cv-label" style="left:${e.mid[0]}px;top:${e.mid[1]}px">${esc(e.label)}</div>`).join('');
  return `<h1>${esc(page.name)}</h1>
<p class="lead">Đường đi của <strong>một request</strong> (từ trình duyệt vào VPS) và <strong>một lần deploy</strong> (từ commit tới container). Kéo để di chuyển, dùng nút để phóng to/thu nhỏ; bấm vào tên bài trong mỗi ô để học phần đó.</p>
<div class="cv-tools"><button type="button" data-z="-1">−</button><button type="button" data-z="0">Vừa khung</button><button type="button" data-z="1">+</button></div>
<div class="cv-viewport"><div class="cv-stage" style="width:${W}px;height:${H}px" data-w="${W}" data-h="${H}">${groupsHtml}${svg}${labels}${nodesHtml}</div></div>`;
}

// ---------- render từng trang ----------
const quizBank = [];
const searchIndex = [];
const popovers = {};

for (const page of pages) {
  ctx = { page, ids: new Set(), toc: [], task: 0, quiz: 0, card: 0, inCallout: 0, mermaid: false, quizzes: [] };
  page.html = page.kind === 'canvas' ? renderCanvas(page) : renderBlocks(page.body);
  page.toc = ctx.toc;
  page.mermaid = ctx.mermaid;
  page.quizCount = ctx.quiz;
  page.taskCount = ctx.task;
  page.cardCount = ctx.card;
  quizBank.push(...ctx.quizzes);

  // nội dung cho ô xem nhanh khi rê chuột
  if (page.kind === 'concept') {
    const d = /\*\*Định nghĩa:\*\*\s*(.+)/.exec(page.body);
    if (d) { ctx.inCallout = 1; popovers[page.slug] = { t: page.title, k: 'Khái niệm', d: stripTags(inline(d[1])) }; }
  } else if (['lesson', 'lab', 'project', 'drill'].includes(page.kind)) {
    const a = /^> \[!abstract\][^\n]*\n>\s*(.+)/m.exec(page.body);
    if (a) popovers[page.slug] = { t: page.title, k: KIND_LABEL[page.kind], d: stripTags(inline(a[1])) };
  }

  // chỉ mục tìm kiếm theo từng mục h2
  const parts = page.html.split(/(?=<h2 id=")/);
  for (const part of parts) {
    const hm = /^<h2 id="([^"]+)">(.*?)<\/h2>/s.exec(part);
    const text = stripTags(part.replace(/<pre class="mermaid">[\s\S]*?<\/pre>/g, '').replace(/<a class="anchor"[^>]*>#<\/a>/g, ''));
    if (!text) continue;
    searchIndex.push({ p: page.slug, t: page.title, k: KIND_LABEL[page.kind], h: hm ? hm[1] : '', s: hm ? stripTags(hm[2].replace(/<a class="anchor"[^>]*>#<\/a>/, '')) : '', x: text.normalize('NFC').slice(0, 4000) });
  }
}

// ---------- video bài giảng ----------
const AUDIO_SRC = join(ROOT, 'videos', 'audio');
const usedAudio = new Set();
for (const v of await loadVideos(ROOT)) {
  const page = pages.find((p) => p.slug === v.slug);
  if (!page) { console.warn(`Video "${v.slug}" không khớp trang nào (tên file phải là slug của bài).`); continue; }
  const segs = segmentsOf(v);
  const missing = segs.filter((s) => !existsSync(join(AUDIO_SRC, s.file)));
  const preview = !!process.env.PREVIEW; // xem trước hình khi chưa có âm thanh (thời lượng ước lượng)
  if (missing.length && !preview) { console.warn(`Video "${v.slug}": thiếu ${missing.length}/${segs.length} file âm thanh, bỏ qua. Chạy npm run voice.`); continue; }
  const data = {
    base: 'assets/audio/',
    chapters: v.scenes.map((s) => s.title),
    segs: segs.map((s) => {
      const a = s.file;
      const has = existsSync(join(AUDIO_SRC, a));
      if (has) usedAudio.add(a);
      const d = has ? mp3Duration(readFileSync(join(AUDIO_SRC, a))) : s.text.length / 14;
      return { s: s.scene, c: s.cue, a, d: +d.toFixed(3), t: s.text, ...(s.pause ? { p: s.pause } : {}) };
    }),
  };
  const mins = Math.round(data.segs.reduce((n, s) => n + s.d + 0.45, 0) / 60);
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  page.video = `<section class="vplayer" data-video="${v.slug}" tabindex="0" aria-label="Video bài giảng">
<div class="vp-head"><b>▶ Video bài giảng</b><span>${mins} phút · ${v.scenes.length} chương · giọng đọc tự động, có phụ đề</span><span class="vp-resume"></span></div>
<p class="vp-note">ℹ️ Video và phần chữ cùng theo dự án mẫu <code>ondo-shop-mau</code>. Chỗ video nói "Ondo-Shop thật từng…" là ví dụ lỗi cũ để minh họa. Nếu thấy video và phần chữ khác nhau, <b>làm theo phần chữ</b>: phần chữ luôn được cập nhật trước.</p>
<div class="vp-frame"><div class="vs">${v.scenes.map((sc, i) => `<div class="scene" data-i="${i}">${clampCues(sc.html, sc.say.length)}</div>`).join('')}</div>
<div class="vp-pause" hidden><small>Dừng lại suy nghĩ</small><p></p><button type="button">Mình đã có câu trả lời, xem tiếp</button></div>
<button class="vp-big" type="button" aria-label="Phát">▶</button></div>
<div class="vp-sub" aria-live="polite"></div>
<div class="vp-bar"><button class="vp-play" type="button" aria-label="Phát">▶</button><button class="vp-back vp-hide-sm" type="button" title="Câu trước (←)">↺</button><button class="vp-prev" type="button" title="Chương trước">⏮</button><button class="vp-next" type="button" title="Chương sau">⏭</button>
<div class="vp-track"><div class="vp-fill"></div></div><span class="vp-time"></span>
<select class="vp-rate" aria-label="Tốc độ"><option value="0.85">0.85×</option><option value="1">1×</option><option value="1.15">1.15×</option><option value="1.3">1.3×</option><option value="1.5">1.5×</option></select>
<button class="vp-cc" type="button" title="Phụ đề (c)">CC</button><button class="vp-fs" type="button" title="Toàn màn hình (f)">⛶</button></div>
<div class="vp-chapters">${v.scenes.map((s, i) => `<button type="button"><span>${i + 1}</span>${esc(s.title)}</button>`).join('')}</div>
<script type="application/json" class="vp-data">${json}</script>
</section>`;
}

// ---------- khung trang ----------
function navHtml(current) {
  const item = (p) => {
    const { num, text } = shortLabel(p);
    return `<a class="nav-item${p === current ? ' active' : ''}" data-p="${p.slug}" href="${p.slug}.html"><span class="dot"></span>${num ? `<span class="num">${num}</span>` : ''}<span class="lbl">${esc(text)}</span></a>`;
  };
  const sections = nonEmptyGroups.map((g) => {
    const open = g.items.includes(current) || (!current && g.isCourse) ? ' open' : '';
    const badge = g.stage ? `<span class="stage-no">${g.stage}</span>` : '';
    return `<details class="nav-group"${open}><summary>${badge}<span>${esc(g.short)}</span><span class="nav-prog" data-group="${slugify(g.title)}"></span></summary>${g.items.map(item).join('')}</details>`;
  });
  const cOpen = current?.kind === 'concept' ? ' open' : '';
  const concepts = `<details class="nav-group"${cOpen}><summary><span>Tra cứu khái niệm</span></summary>${[...conceptGroups].map(([n, ps]) => `<div class="nav-sub">${esc(n)}</div>${ps.map(item).join('')}`).join('')}</details>`;
  return `<a class="nav-home${!current ? ' active' : ''}" href="index.html">Trang chủ & tiến độ</a>${sections.join('')}${concepts}`;
}

function layout({ title, page, main, toc = [], extraHead = '', bodyClass = '' }) {
  const tocHtml = toc.length > 2 ? `<aside class="toc"><div class="toc-title">Trong trang này</div>${toc.map((t) => `<a class="toc-${t.depth}" href="#${t.id}">${esc(t.text)}</a>`).join('')}</aside>` : '<aside class="toc"></aside>';
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${SITE_TITLE}</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='%230f766e'/><path d='M8 20h16M8 14h10M8 8h6' stroke='white' stroke-width='3' stroke-linecap='round'/></svg>">
<link rel="stylesheet" href="assets/style.css">
<script>document.documentElement.dataset.theme=localStorage.getItem('dl-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')</script>
${extraHead}
</head>
<body class="${bodyClass}" data-page="${page ? page.slug : 'home'}" data-kind="${page ? page.kind : 'home'}">
<a class="skip" href="#main">Bỏ qua tới nội dung</a>
<header class="topbar">
  <button class="icon-btn menu-btn" type="button" aria-label="Mở mục lục">☰</button>
  <a class="brand" href="index.html"><span class="brand-mark"></span>${SITE_TITLE}<small>Docker · VPS · CI/CD</small></a>
  <button class="search-btn" type="button"><span>Tìm trong khóa học…</span><kbd>Ctrl K</kbd></button>
  <a class="top-link" href="${slugify('02 - Ôn tập')}.html">Ôn tập <span class="due-badge" hidden></span></a>
  <button class="icon-btn theme-btn" type="button" aria-label="Đổi giao diện sáng/tối">◐</button>
</header>
<div class="layout">
  <nav class="sidebar" aria-label="Mục lục khóa học">${navHtml(page)}</nav>
  <main id="main" class="content">${main}</main>
  ${tocHtml}
</div>
<div class="search-modal" hidden><div class="search-box"><input type="search" placeholder="Gõ từ khóa: volume, 502, digest, certbot…" aria-label="Tìm kiếm"><div class="search-results"></div><div class="search-hint">↑↓ để chọn · Enter để mở · Esc để đóng</div></div></div>
<div class="popover" hidden></div>
<script src="assets/data.js"></script>
<script src="assets/app.js"></script>
${page?.video ? '<link rel="stylesheet" href="assets/video.css"><script src="assets/video.js"></script>' : ''}
${page?.mermaid ? '<script src="assets/mermaid.min.js"></script><script>mermaid.initialize({startOnLoad:true,securityLevel:"strict",theme:document.documentElement.dataset.theme==="dark"?"dark":"neutral",fontFamily:"inherit"})</script>' : ''}
</body>
</html>`;
}

function pageMain(page) {
  const g = groupOf.get(page);
  const crumbs = `<div class="crumbs"><a href="index.html">Khóa học</a>${g ? ` <span>/</span> ${esc(g.title)}` : page.kind === 'concept' ? ` <span>/</span> Khái niệm <span>/</span> ${esc(page.fm.nhom || '')}` : ''}<span class="kind kind-${page.kind}">${KIND_LABEL[page.kind]}</span></div>`;

  let finish = '';
  if (['lesson', 'lab', 'project', 'drill'].includes(page.kind)) {
    finish = `<section class="finish" data-quiz="${page.quizCount}" data-tasks="${page.taskCount}">
<h2 id="hoan-thanh">Tổng kết của bạn</h2>
<div class="finish-stats">
  <div class="stat"><b class="f-quiz">–</b><span>câu quiz đúng</span></div>
  <div class="stat"><b class="f-task">–</b><span>tiêu chí đã đạt</span></div>
</div>
<p class="coach"></p>
<div class="status-pick" role="group" aria-label="Trạng thái bài">
  <button type="button" data-s="">Chưa học</button><button type="button" data-s="doing">Đang học</button><button type="button" data-s="done">Đã hiểu</button>
</div>
</section>`;
  }

  let pager = '';
  const i = course.indexOf(page);
  if (i >= 0) {
    const prev = course[i - 1], next = course[i + 1];
    pager = `<nav class="pager">${prev ? `<a class="prev" href="${prev.slug}.html"><small>← Trước</small>${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="next" href="${next.slug}.html"><small>Tiếp theo →</small>${esc(next.title)}</a>` : ''}</nav>`;
  }

  let back = '';
  if (page.kind === 'concept' && backlinks.has(page)) {
    const list = [...backlinks.get(page)].filter((p) => ['lesson', 'lab', 'project', 'drill'].includes(p.kind)).sort((a, b) => course.indexOf(a) - course.indexOf(b));
    if (list.length) back = `<div class="backlinks"><h2 id="xuat-hien-o">Khái niệm này xuất hiện ở</h2>${list.map((p) => `<a class="wl" data-p="${p.slug}" href="${p.slug}.html">${esc(p.title)}</a>`).join('')}</div>`;
  }

  const reviewTools = page.kind === 'review' ? '<section id="review-tools"></section>' : '';
  const body = page.video ? page.html.replace('</h1>', '</h1>\n' + page.video) : page.html;
  return `<article class="prose">${crumbs}${reviewTools}${body}${back}</article>${finish}${pager}`;
}

// ---------- trang chủ ----------
function homeMain() {
  const big = /\[!abstract\][^\n]*\n> "?(.+?)"?\n/.exec(indexPage.body);
  const question = big ? inline(big[1].replace(/^"|"$/g, '')) : '';
  const stages = nonEmptyGroups.filter((g) => g.stage).map((g) => {
    const gate = gates[g.stage];
    const checks = gate?.checks?.length ? `<details class="gate"><summary>Tự kiểm tra trước khi qua chặng (${gate.checks.length})</summary>${gate.checks.map((c, k) => `<label><input type="checkbox" class="task" data-task="gate${g.stage}:${k}"> <span>${inline(c)}</span></label>`).join('')}</details>` : '';
    return `<section class="stage" data-group="${slugify(g.title)}">
<div class="stage-head"><span class="stage-no big">${g.stage}</span><div><h3>${esc(g.short)}</h3>${gate?.can ? `<p>${inline(gate.can)}</p>` : ''}</div><span class="stage-pct">0%</span></div>
<div class="stage-bar"><i></i></div>
<ol class="stage-items">${g.items.map((p) => { const { num, text } = shortLabel(p); return `<li><a class="nav-item" data-p="${p.slug}" href="${p.slug}.html"><span class="dot"></span>${num ? `<span class="num">${num}</span>` : ''}<span class="lbl">${esc(text)}</span><span class="kind kind-${p.kind}">${KIND_LABEL[p.kind]}</span></a></li>`; }).join('')}</ol>
${checks}
</section>`;
  }).join('');
  const refs = nonEmptyGroups.filter((g) => !g.isCourse).flatMap((g) => g.items);
  return `<section class="hero">
<p class="eyebrow">Khóa tự học · ${course.filter((p) => p.kind === 'lesson').length} bài học · ${course.filter((p) => p.kind === 'lab').length} lab · ${quizBank.length} câu quiz</p>
<h1>Từ laptop đến VPS có CI/CD</h1>
<blockquote class="big-q">${question}</blockquote>
<div class="hero-cta"><a class="btn primary resume" href="${course[0].slug}.html">Bắt đầu học</a><a class="btn" href="${roadmap ? roadmap.slug : course[0].slug}.html">Xem lộ trình 8 tuần</a></div>
</section>
<section class="dash">
  <div class="stat"><b id="d-done">0</b><span>bài đã hiểu / ${course.length}</span></div>
  <div class="stat"><b id="d-quiz">–</b><span>độ chính xác quiz</span></div>
  <div class="stat"><b id="d-due">0</b><span>thẻ ôn tới hạn hôm nay</span></div>
  <div class="stat"><b id="d-streak">0</b><span>ngày học liên tiếp</span></div>
</section>
<section class="method">
<h2 id="cach-hoc">Cách học với trang này</h2>
<p>Tôi sẽ dẫn bạn đi theo đúng nhịp mà người làm vận hành thật vẫn đi: <em>hiểu vì sao → đoán trước → chạy thử → đối chiếu → ôn lại</em>. Đọc thụ động thì quên sau một tuần; tự nhớ lại thì giữ được lâu.</p>
<ol class="steps">
<li><b>Đọc mục tiêu bài trước.</b> Mỗi bài mở đầu bằng một vấn đề thật. Giữ câu hỏi đó trong đầu khi đọc.</li>
<li><b>Ghi dự đoán trước khi chạy lệnh.</b> Ở phần thực hành, viết ra mình nghĩ máy sẽ in gì. Sai mới là lúc học nhiều nhất.</li>
<li><b>Làm quiz ngay cuối bài.</b> Dưới 80% thì đọc lại phần có câu sai trước khi qua bài sau: các bài nối tiếp nhau, hổng một chỗ sẽ kéo theo nhiều chỗ.</li>
<li><b>Ôn lại sau 1, 3, 7 ngày.</b> Trang <a href="${slugify('02 - Ôn tập')}.html">Ôn tập</a> tự tính thẻ nào đến hạn. Mỗi ngày 10 phút.</li>
<li><b>Lab là bằng chứng.</b> Chỉ đánh dấu "Đã hiểu" khi lab chạy ra đúng kết quả trên máy bạn, không phải khi đọc xong.</li>
</ol>
<p class="muted">Tiến độ lưu trong trình duyệt này (localStorage). Đổi máy hoặc xóa dữ liệu trình duyệt thì tiến độ bắt đầu lại; dùng nút <button type="button" class="linklike" id="export-progress">xuất tiến độ</button> / <button type="button" class="linklike" id="import-progress">nhập tiến độ</button> để mang theo.</p>
</section>
<h2 id="chang" class="stages-title">Năm chặng + dự án tốt nghiệp</h2>
<div class="stages">${stages}</div>
<section class="refs"><h2 id="tham-khao">Tài liệu đi kèm</h2><div class="ref-grid">${refs.map((p) => `<a class="ref" href="${p.slug}.html"><span class="kind kind-${p.kind}">${KIND_LABEL[p.kind]}</span><b>${esc(p.title)}</b></a>`).join('')}<a class="ref" href="${indexPage.slug}.html"><span class="kind kind-index">Mục lục</span><b>${esc(indexPage.title)}</b></a></div></section>`;
}

// ---------- ghi ra dist ----------
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'assets'), { recursive: true });
cpSync(SITE, join(OUT, 'assets'), { recursive: true });
cpSync(join(ROOT, 'node_modules/mermaid/dist/mermaid.min.js'), join(OUT, 'assets/mermaid.min.js'));
// trang nghe thử giọng đọc (chỉ có khi đã chạy scripts/voice-test.mjs)
const SAMPLES = join(ROOT, 'videos', 'thu-giong');
if (existsSync(SAMPLES)) cpSync(SAMPLES, join(OUT, 'thu-giong'), { recursive: true, filter: (p) => !/[\\/]_tmp_/.test(p) });
// dự án mẫu để học viên tải: dist/du-an-mau.zip
const SAMPLE = join(ROOT, 'ondo-shop-mau');
if (existsSync(SAMPLE)) console.log(`Dự án mẫu: ${zipSample(SAMPLE, join(OUT, 'du-an-mau.zip'))} file -> dist/du-an-mau.zip`);
// mã nguồn trang học (không kèm âm thanh: build vẫn chạy, video dùng thời lượng ước tính) cho dự án deploy trang học
const SITE_SKIP = /^(\.git|\.claude|node_modules|dist|audit|ondo-shop-mau\/\.env|videos\/(audio|thu-giong))(\/|$)|^CAU-HOI-HOC-VIEN\.md$/;
console.log(`Mã nguồn trang: ${zipSample(ROOT, join(OUT, 'trang-hoc.zip'), 'trang-hoc', (rel) => SITE_SKIP.test(rel))} file -> dist/trang-hoc.zip`);
if (usedAudio.size) {
  mkdirSync(join(OUT, 'assets/audio'), { recursive: true });
  for (const a of usedAudio) cpSync(join(AUDIO_SRC, a), join(OUT, 'assets/audio', a));
}

for (const page of pages) {
  writeFileSync(join(OUT, `${page.slug}.html`), layout({ title: page.title, page, main: pageMain(page), toc: page.toc }));
}
if (usedImages.size) {
  mkdirSync(join(OUT, 'assets/img'), { recursive: true });
  for (const f of usedImages) cpSync(f, join(OUT, 'assets/img', basename(f)));
}
ctx = { page: { slug: 'index' }, ids: new Set(), toc: [], task: 0, quiz: 0, card: 0, inCallout: 1, quizzes: [] };
writeFileSync(join(OUT, 'index.html'), layout({ title: 'Trang chủ', page: null, main: homeMain(), bodyClass: 'home' }));

const groupData = nonEmptyGroups.map((g) => ({ id: slugify(g.title), stage: g.stage, items: g.items.map((p) => p.slug) }));
const pageMeta = Object.fromEntries(pages.map((p) => [p.slug, { t: p.title, k: p.kind, q: p.quizCount, n: p.taskCount, c: p.cardCount }]));
writeFileSync(join(OUT, 'assets/data.js'),
  `window.DL=${JSON.stringify({ course: course.map((p) => p.slug), groups: groupData, pages: pageMeta, pop: popovers, review: slugify('02 - Ôn tập') })};`);
writeFileSync(join(OUT, 'assets/quiz-bank.js'), `window.DL_QUIZ=${JSON.stringify(quizBank)};`);
writeFileSync(join(OUT, 'assets/search-index.js'), `window.DL_SEARCH=${JSON.stringify(searchIndex)};`);

const missing = new Set();
for (const p of pages) for (const m of withoutCode(p.body).matchAll(/\[\[([^\]|#\\]+)/g)) if (m[1].trim() && !resolve(m[1]) && !HOME_ALIASES.test(m[1].trim()) && !IMAGES.has(m[1].trim().toLowerCase())) missing.add(m[1]);
console.log(`Đã build ${pages.length} trang, ${quizBank.length} câu quiz, ${searchIndex.length} mục tìm kiếm -> dist/`);
if (missing.size) console.log('Liên kết chưa có trang:', [...missing].join(', '));
