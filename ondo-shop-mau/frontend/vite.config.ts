import { defineConfig } from 'vite';

// Khi chạy `npm run dev` trên máy, chuyển /api sang API đang chạy ở cổng 8080.
// Nhờ vậy code frontend luôn gọi đường dẫn tương đối /api/..., không hard-code localhost.
export default defineConfig({
  server: {
    proxy: { '/api': 'http://127.0.0.1:8080' },
  },
});
