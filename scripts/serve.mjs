// Server tĩnh tối giản để xem dist/ trên máy: node scripts/serve.mjs  ->  http://127.0.0.1:4321
// Hỗ trợ Range để trình duyệt tua được âm thanh (giống Nginx trên VPS).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const PORT = +process.env.PORT || 4321;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(DIST, path));
  if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
  let data;
  try { data = await readFile(file); }
  catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404: không có trang này'); return; }
  const headers = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m) {
    const start = m[1] ? +m[1] : data.length - +m[2];
    const end = m[1] && m[2] ? Math.min(+m[2], data.length - 1) : data.length - 1;
    if (start > end || start >= data.length) { res.writeHead(416, { 'Content-Range': `bytes */${data.length}` }).end(); return; }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Content-Length': end - start + 1 }).end(data.subarray(start, end + 1));
    return;
  }
  res.writeHead(200, { ...headers, 'Content-Length': data.length }).end(data);
}).listen(PORT, '127.0.0.1', () => console.log(`Đang phục vụ dist/ tại http://127.0.0.1:${PORT}`));
