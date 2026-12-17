// Đóng gói dự án mẫu ondo-shop-mau/ thành một file zip để học viên tải từ trang web.
// Không cần thư viện ngoài: ZIP = các mục "local header + dữ liệu nén deflate" + "central directory".
// File văn bản được đổi xuống dòng về LF để script chạy được ngay trong Linux/container.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';

// su-co: thư mục làm việc của drills/drill.ps1 (có .env ngẫu nhiên và đáp án ca đang diễn tập)
const SKIP_DIR = new Set(['bin', 'obj', 'node_modules', 'dist', '.vs', '.idea', 'su-co']);
const SKIP_FILE = (name) => name === '.env' || (name.startsWith('.env.') && name !== '.env.example') || /\.(dump|age|user)$/.test(name);
const BINARY = /\.(png|jpe?g|gif|ico|webp|zip|gz)$/i;

function walk(dir, root, skip) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    const rel = relative(root, p).split(/[\\/]/).join('/');
    if (skip(rel)) return [];
    if (statSync(p).isDirectory()) return SKIP_DIR.has(n) ? [] : walk(p, root, skip);
    return SKIP_FILE(n) ? [] : [p];
  });
}

export function zipSample(srcDir, outFile, rootName = 'ondo-shop-mau', skip = () => false) {
  const files = walk(srcDir, srcDir, skip).sort();
  const parts = [], central = [];
  let offset = 0;
  // Giờ DOS cố định cho mọi file → zip giống hệt nhau giữa các lần build
  const dosTime = 0, dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const file of files) {
    const name = Buffer.from(`${rootName}/${relative(srcDir, file).split(/[\\/]/).join('/')}`, 'utf8');
    let data = readFileSync(file);
    if (!BINARY.test(file)) data = Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
    const comp = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const isScript = /(\.sh|[\\/]ondo-[a-z-]+)$/.test(file);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); // UTF-8 tên file
    local.writeUInt16LE(8, 8); local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28);
    parts.push(local, name, comp);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE((3 << 8) | 20, 4); cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10); cen.writeUInt16LE(dosTime, 12); cen.writeUInt16LE(dosDate, 14);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(name.length, 28); cen.writeUInt16LE(0, 30); cen.writeUInt16LE(0, 32);
    cen.writeUInt16LE(0, 34); cen.writeUInt16LE(0, 36);
    cen.writeUInt32LE(((isScript ? 0o100755 : 0o100644) << 16) >>> 0, 38);   // quyền Unix: script chạy được
    cen.writeUInt32LE(offset, 42);
    central.push(cen, name);
    offset += local.length + name.length + comp.length;
  }
  const cenSize = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cenSize, 12); end.writeUInt32LE(offset, 16);
  writeFileSync(outFile, Buffer.concat([...parts, ...central, end]));
  return files.length;
}
