// Chép ghi chú từ vault Obsidian vào content/ để repo tự chứa đủ nội dung khi build/deploy.
// Dùng: npm run sync            (nguồn mặc định bên dưới)
//       VAULT_DIR="..." npm run sync
import { cpSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = process.env.VAULT_DIR || 'D:/Documents/Obsidian/Note/Docker CICD VPS';
const DEST = fileURLToPath(new URL('../content/', import.meta.url));

if (!existsSync(SRC)) {
  console.error(`Không thấy thư mục nguồn: ${SRC}\nĐặt biến VAULT_DIR trỏ tới thư mục ghi chú.`);
  process.exit(1);
}

rmSync(DEST, { recursive: true, force: true });
let count = 0;
cpSync(SRC, DEST, {
  recursive: true,
  filter: (p) => {
    if (statSync(p).isDirectory()) return !p.split(/[\\/]/).pop().startsWith('.');
    const ok = ['.md', '.canvas'].includes(extname(p));
    if (ok) count++;
    return ok;
  },
});
console.log(`Đã chép ${count} file từ "${SRC}" vào content/`);
console.log('Thư mục:', readdirSync(DEST).join(', '));
