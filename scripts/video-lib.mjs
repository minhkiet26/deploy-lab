// Dùng chung cho voice.mjs (tạo âm thanh) và build.mjs (nhúng trình phát).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const VOICE = process.env.VOICE || 'vi-VN-HoaiMyNeural';
export const RATE = process.env.RATE || '+0%';

/** Nạp videos/<slug>.mjs (bỏ lib.mjs và file bắt đầu bằng _) */
export async function loadVideos(root) {
  const dir = join(root, 'videos');
  if (!existsSync(dir)) return [];
  const dict = existsSync(join(dir, 'phat-am.json')) ? JSON.parse(readFileSync(join(dir, 'phat-am.json'), 'utf8')) : {};
  const files = readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'lib.mjs' && !f.startsWith('_'));
  const out = [];
  for (const f of files) {
    const mod = await import(pathToFileURL(join(dir, f)).href + `?t=${Date.now()}`);
    out.push({ slug: f.replace(/\.mjs$/, ''), ...mod.default, dict });
  }
  return out;
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function pronounce(text, dict) {
  let t = text;
  // từ dài trước để "ASP.NET" không bị ".NET" ăn mất
  for (const k of Object.keys(dict).filter((k) => !k.startsWith('_')).sort((a, b) => b.length - a.length)) {
    t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escRe(k)}(?![\\p{L}\\p{N}])`, 'gu'), dict[k]);
  }
  return t;
}

/** Trải phẳng mọi câu thoại của một video */
export function segmentsOf(v) {
  const segs = [];
  v.scenes.forEach((sc, si) => sc.say.forEach((item, cue) => {
    const s = typeof item === 'string' ? { t: item } : item;
    segs.push({ scene: si, cue, text: s.t, pause: s.pause || null, spoken: pronounce(s.t, v.dict) });
  }));
  return segs;
}

export const audioName = (spoken) => createHash('sha1').update(`${VOICE}|${RATE}|${spoken}`).digest('hex').slice(0, 16) + '.mp3';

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
