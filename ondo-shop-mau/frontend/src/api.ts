// URL gốc của API. Giá trị VITE_API_ORIGIN được NHÚNG VÀO JavaScript LÚC BUILD,
// đổi biến môi trường trên VPS sau đó không có tác dụng.
// Production: để rỗng → gọi /api/... cùng tên miền với trang (Nginx chuyển vào API).
export const API_BASE = (import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '');

export type Product = { id: number; name: string; description: string; price: number; imageUrl: string | null };
export type ApiResult<T> = { success: boolean; data?: T; message?: string };

export let appVersion = '';

export async function api<T>(path: string, init: RequestInit = {}): Promise<{ status: number; body: ApiResult<T> }> {
  const res = await fetch(API_BASE + path, {
    ...init,
    credentials: 'include', // gửi kèm cookie đăng nhập
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  appVersion = res.headers.get('X-App-Version') ?? appVersion;
  let body: ApiResult<T>;
  try {
    body = await res.json();
  } catch {
    body = { success: false, message: `Lỗi ${res.status}` };
  }
  return { status: res.status, body };
}
