import http from 'k6/http';
import { check } from 'k6';

const SO_SP = Number(__ENV.SO_SP || 100007);   // tổng số sản phẩm đang có (đếm bằng SQL trước khi chạy)
const RATE = Number(__ENV.RATE || 50);         // request/giây
const THOI_GIAN = __ENV.THOI_GIAN || '60s';
export const options = {
  scenarios: { tai: { executor: 'constant-arrival-rate', rate: RATE, timeUnit: '1s', duration: THOI_GIAN, preAllocatedVUs: 100, maxVUs: 400 } },
  thresholds: {
    http_req_duration: ['p(95)<300'],   // SLO nhanh: 95% request dưới 300 ms
    http_req_failed: ['rate<0.01'],      // mã lỗi HTTP (4xx, 5xx) dưới 1%
    'checks{loai:ky_thuat}': ['rate>0.99'],  // mã 200, JSON, success: sai quá 1% là trượt
    'checks{loai:nghiep_vu}': ['rate==1'],   // dữ liệu nghiệp vụ: sai MỘT lần cũng trượt
  },
};
const H = { headers: { Host: 'localhost' } };

// Chỉ đọc JSON khi server NÓI là JSON. Trang HTML có mã 200 sẽ ra null.
function docJson(res) {
  if (!String(res.headers['Content-Type'] || '').startsWith('application/json')) return null;
  try { return res.json(); } catch (e) { return null; }
}

export default function () {
  const r = Math.random();
  if (r < 0.8) {                                                   // 60% trang đầu, 20% trang sâu
    const page = r < 0.6 ? 1 : 1 + Math.floor(Math.random() * 5000);
    const res = http.get(`http://proxy/api/v1/product?page=${page}&pageSize=20`, H);
    const b = docJson(res);
    const data = b && b.data;                                      // null nếu không phải JSON hay thiếu data
    const items = data && data.items;
    check(res, {
      'status 200': (x) => x.status === 200,
      'Content-Type là JSON': () => b !== null,
      'success = true': () => b !== null && b.success === true,
    }, { loai: 'ky_thuat' });
    check(res, {
      'đúng trang, đủ 20 sản phẩm': () => Array.isArray(items) && items.length === 20 && data.page === page,
      'tổng số sản phẩm đúng': () => !!data && data.total === SO_SP,
      'sản phẩm có tên, giá > 0': () => Array.isArray(items) && items.every((p) => p.id > 0 && p.name && p.price > 0),
    }, { loai: 'nghiep_vu' });
  } else {                                                         // 20% chi tiết một sản phẩm
    const id = 1 + Math.floor(Math.random() * 100000);
    const res = http.get(`http://proxy/api/v1/product/${id}`, H);
    const b = docJson(res);
    const data = b && b.data;
    check(res, {
      'status 200': (x) => x.status === 200,
      'Content-Type là JSON': () => b !== null,
      'success = true': () => b !== null && b.success === true,
    }, { loai: 'ky_thuat' });
    check(res, {
      'đúng sản phẩm đã hỏi, giá > 0': () => !!data && data.id === id && !!data.name && data.price > 0,
    }, { loai: 'nghiep_vu' });
  }
}