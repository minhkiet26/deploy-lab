// Dùng chung cho voice.mjs (tạo âm thanh) và build.mjs (nhúng trình phát).
import { readdirSync, readFileSync, existsSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';

/** Đọc text thành mp3 bằng edge-tts; thử lại vì dịch vụ hay từ chối khi gọi dồn dập */
export async function synth(text, voice, file, rate = '+0%', tries = 6) {
  for (let attempt = 1; ; attempt++) {
    try { await synthOnce(text, voice, file, rate); return; }
    catch (e) {
      if (attempt >= tries) throw e;
      await new Promise((r) => setTimeout(r, 4000 * attempt));
    }
  }
}
function synthOnce(text, voice, file, rate) {
  return new Promise((ok, fail) => {
    const txt = join(tmpdir(), `dl-tts-${process.pid}-${Math.random().toString(36).slice(2)}.txt`);
    writeFileSync(txt, text, 'utf8');
    const p = spawn('python', ['-m', 'edge_tts', '--voice', voice, `--rate=${rate}`, '--file', txt, '--write-media', file], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      rmSync(txt, { force: true });
      if (code === 0 && existsSync(file) && statSync(file).size > 0) ok();
      else { rmSync(file, { force: true }); fail(new Error(`edge-tts lỗi (${code}) với: "${text.slice(0, 60)}…" ${err.trim().split('\n').pop()}`)); }
    });
  });
}

const readJson = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : d);

/** Cấu hình giọng (videos/giong.json, có thể ghi đè bằng biến môi trường VOICE / RATE / MODE) */
export function voiceConfig(root) {
  const c = readJson(join(root, 'videos', 'giong.json'), {});
  return {
    mode: process.env.MODE || c.che_do || 'phien-am',
    voice: process.env.VOICE || c.giong || 'vi-VN-HoaiMyNeural',
    termVoice: c.giong_thuat_ngu || 'en-US-AvaNeural',
    rate: process.env.RATE || c.toc_do || '+0%',
  };
}

/** Nạp videos/<slug>.mjs (bỏ lib.mjs và file bắt đầu bằng _) */
export async function loadVideos(root) {
  const dir = join(root, 'videos');
  if (!existsSync(dir)) return [];
  const terms = Object.fromEntries(Object.entries(readJson(join(dir, 'thuat-ngu.json'), {})).filter(([k]) => !k.startsWith('_')));
  const cfg = voiceConfig(root);
  const files = readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'lib.mjs' && !f.startsWith('_'));
  const out = [];
  for (const f of files) {
    const mod = await import(pathToFileURL(join(dir, f)).href + `?t=${Date.now()}`);
    out.push({ slug: f.replace(/\.mjs$/, ''), ...mod.default, terms, cfg });
  }
  return out;
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// cụm dài trước để "Docker Desktop" không bị "Docker" ăn mất; khớp nguyên từ, không phân biệt hoa thường
const termRegex = (terms) => {
  const keys = Object.keys(terms).sort((a, b) => b.length - a.length).map(escRe);
  return keys.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${keys.join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null;
};
// Từ khóa viết HOA toàn bộ (AI, RAM, ARM…) chỉ khớp khi viết hoa đúng y vậy: tránh ăn chữ "ai" tiếng Việt
const caps = (k) => /[A-Z]/.test(k) && !/[a-z]/.test(k);
const lookup = (terms, m) => {
  if (terms[m] != null) return terms[m];
  const k = Object.keys(terms).find((x) => x.toLowerCase() === m.toLowerCase() && !caps(x));
  return k != null ? terms[k] : m;
};

/** Chia một câu thành các phần cần đọc, theo chế độ giọng */
export function speechParts(text, terms, cfg) {
  const re = termRegex(terms);
  if (cfg.mode === 'phien-am' && re) return [{ voice: cfg.voice, text: text.replace(re, (m) => lookup(terms, m)) }];
  if (cfg.mode === 'ghep' && re) {
    const parts = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      if (m.index > last) parts.push({ voice: cfg.voice, text: text.slice(last, m.index) });
      parts.push({ voice: cfg.termVoice, text: m[0] });
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push({ voice: cfg.voice, text: text.slice(last) });
    // gộp phần chỉ có dấu câu vào phần trước, bỏ phần rỗng
    return parts.reduce((acc, p) => {
      if (!/[\p{L}\p{N}]/u.test(p.text)) { if (acc.length) acc[acc.length - 1].text += p.text; return acc; }
      acc.push({ ...p, text: p.text.trim() });
      return acc;
    }, []);
  }
  return [{ voice: cfg.voice, text }];
}

/** Trải phẳng mọi câu thoại của một video */
export function segmentsOf(v) {
  const segs = [];
  v.scenes.forEach((sc, si) => sc.say.forEach((item, cue) => {
    const s = typeof item === 'string' ? { t: item } : item;
    // s: câu đọc khác phụ đề (vd. phụ đề "v1", đọc "vê một")
    const parts = speechParts(s.s ?? s.t, v.terms, v.cfg);
    const file = createHash('sha1').update(JSON.stringify([v.cfg.rate, parts])).digest('hex').slice(0, 16) + '.mp3';
    segs.push({ scene: si, cue, text: s.t, pause: s.pause || null, parts, file, rate: v.cfg.rate });
  }));
  return segs;
}

/** Độ dài file MP3 (giây) bằng cách đếm frame: đúng cho cả CBR lẫn VBR */
export function mp3Duration(buf) {
  let i = 0;
  if (buf.slice(0, 3).toString() === 'ID3') i = 10 + ((buf[6] & 0x7f) << 21 | (buf[7] & 0x7f) << 14 | (buf[8] & 0x7f) << 7 | (buf[9] & 0x7f));
  const BR = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  let secs = 0;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const ver = (buf[i + 1] >> 3) & 3, layer = (buf[i + 1] >> 1) & 3;
    const bri = buf[i + 2] >> 4, sri = (buf[i + 2] >> 2) & 3, pad = (buf[i + 2] >> 1) & 1;
    if (ver === 1 || layer !== 1 || bri === 0 || bri === 15 || sri === 3) { i++; continue; }
    const sr = SR[ver][sri];
    const br = (ver === 3 ? BR[1] : BR[2])[bri] * 1000;
    const samples = ver === 3 ? 1152 : 576;
    const len = Math.floor((samples / 8) * br / sr) + pad;
    secs += samples / sr;
    i += len;
  }
  return secs;
}
