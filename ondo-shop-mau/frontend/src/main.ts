import './style.css';
import { API_BASE, api, appVersion, type Product } from './api';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const money = (n: number) => n.toLocaleString('vi-VN') + ' đ';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function productCard(p: Product) {
  const img = p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="" loading="lazy" />` : '';
  return `<article>${img}<h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><strong>${money(p.price)}</strong></article>`;
}

async function loadProducts() {
  const { status, body } = await api<{ items: Product[] }>('/api/v1/product');
  const box = $('products');
  if (!body.success || !body.data) {
    box.textContent = `Không tải được sản phẩm (mã ${status}). Mở DevTools → Network để xem request /api/v1/product.`;
    return;
  }
  box.innerHTML = body.data.items.length
    ? body.data.items.map(productCard).join('')
    : 'Chưa có sản phẩm nào. Database mới thì trống là đúng.';
  $('version').textContent = appVersion ? `Phiên bản: ${appVersion}` : '';
}

async function loadAccount() {
  const { body } = await api<{ email: string; role: string }>('/api/v1/auth/me');
  const box = $('account');
  if (body.success && body.data) {
    box.innerHTML = `${esc(body.data.email)} (${esc(body.data.role)}) <button id="logout">Đăng xuất</button>`;
    $('logout').onclick = async () => { await api('/api/v1/auth/logout', { method: 'POST' }); location.reload(); };
    $('admin').hidden = body.data.role !== 'Admin';
  } else {
    box.innerHTML = `<form id="login"><input name="email" type="email" placeholder="Email admin" required />
      <input name="password" type="password" placeholder="Mật khẩu" required /><button>Đăng nhập</button></form>`;
    $<HTMLFormElement>('login').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      const { status, body: r } = await api('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: f.get('email'), password: f.get('password') }),
      });
      if (r.success) location.reload();
      else alertBox(status === 429 ? 'Thử quá nhiều lần, đợi một phút.' : r.message ?? `Lỗi ${status}`);
    };
  }
}

function alertBox(msg: string) {
  $('admin-msg').textContent = msg;
  $('account').insertAdjacentHTML('beforeend', `<p class="err">${esc(msg)}</p>`);
}

$<HTMLFormElement>('product-form').onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const f = new FormData(form);
  const { body } = await api('/api/v1/product', {
    method: 'POST',
    body: JSON.stringify({
      name: f.get('name'),
      description: f.get('description'),
      price: Number(f.get('price')),
      imageUrl: f.get('imageUrl') || null,
    }),
  });
  $('admin-msg').textContent = body.success ? 'Đã thêm.' : body.message ?? 'Không thêm được.';
  if (body.success) { form.reset(); loadProducts(); }
};

$('reindex').onclick = async () => {
  $('admin-msg').textContent = 'Đang tạo vector cho từng sản phẩm…';
  const { body } = await api<{ indexed: number }>('/api/v1/ai/reindex', { method: 'POST' });
  $('admin-msg').textContent = body.success ? `Đã cập nhật ${body.data?.indexed} sản phẩm.` : body.message ?? 'Lỗi.';
};

async function setupAi() {
  const { body } = await api<{ enabled: boolean; chatProvider: string }>('/api/v1/ai/status');
  if (!body.data?.enabled) return;
  $('ai').hidden = false;
  $('reindex').hidden = false;
  $<HTMLFormElement>('ask-form').onsubmit = (e) => {
    e.preventDefault();
    const q = $<HTMLInputElement>('ask-input').value.trim();
    const out = $('ask-result');
    out.textContent = 'Đang tìm…';
    // Server-Sent Events: nhận "products" trước, "answer" sau.
    const es = new EventSource(`${API_BASE}/api/v1/ai/ask-stream?q=${encodeURIComponent(q)}`, { withCredentials: true });
    es.addEventListener('products', (ev) => {
      const hits = JSON.parse((ev as MessageEvent).data) as Product[];
      out.innerHTML = `<div class="hits">${hits.map(productCard).join('')}</div><p id="answer">Đang viết câu trả lời…</p>`;
    });
    es.addEventListener('answer', (ev) => {
      const a = JSON.parse((ev as MessageEvent).data) as { answer: string; provider: string };
      const p = document.getElementById('answer');
      if (p) p.textContent = `${a.answer} (${a.provider})`;
    });
    es.addEventListener('error', (ev) => {
      const data = (ev as MessageEvent).data;
      if (data) out.textContent = JSON.parse(data).message;
      es.close();
    });
    es.addEventListener('done', () => es.close());
  };
}

loadProducts();
loadAccount();
setupAi();
