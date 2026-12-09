// Công cụ soát bố cục video (chỉ dùng khi phát triển, không nạp vào trang).
// Dán vào console trang bài học, hoặc fetch rồi eval. Trả về danh sách vấn đề theo cảnh.
(() => {
  const p = document.querySelector('.vplayer');
  if (!p) return 'không có video';
  const last = {};
  p.vp.segs.forEach((s, i) => (last[s.s] = i));
  const scenes = [...p.querySelectorAll('.vs > .scene')];
  const stage = p.querySelector('.vs');
  const out = [];
  const titles = [...p.querySelectorAll('.vp-chapters button, .vp-chapters a')].map((b) => b.textContent.trim());
  scenes.forEach((sc, i) => {
    p.vp.show(last[i]);
    sc.querySelectorAll('*').forEach((e) => { e.style.transition = 'none'; e.style.animation = 'none'; });
    const R = stage.getBoundingClientRect();
    const k = R.width / 1280;
    const vis = (e) => { const cs = getComputedStyle(e); return cs.opacity !== '0' && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    // phần tử đặt vị trí tuyệt đối (có left: trong style) và không nằm trong phần tử định vị khác
    const placed = [...sc.querySelectorAll('[style*="left:"]')];
    const kids = placed.filter((e) => !placed.some((o) => o !== e && o.contains(e)))
      .filter((e) => vis(e) && !e.matches('svg, .v-arrow, .v-packet') && !e.closest('svg'));
    const rect = (e) => { const r = e.getBoundingClientRect(); return { l: (r.left - R.left) / k, t: (r.top - R.top) / k, r: (r.right - R.left) / k, b: (r.bottom - R.top) / k }; };
    const name = (e) => (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const issues = [];
    for (const e of kids) {
      const r = rect(e);
      if (r.r > 1282 || r.b > 722 || r.l < -2 || r.t < -2) issues.push(`tràn khung: "${name(e)}" (${r.r | 0}x${r.b | 0})`);
      const fixed = /height:/.test(e.getAttribute('style')) || getComputedStyle(e).overflow !== 'visible';
      if (fixed && !e.matches('.v-icon') && e.scrollHeight > e.clientHeight + 8 || e.scrollWidth > e.clientWidth + 4) issues.push(`chữ tràn ô: "${name(e)}"`);
    }
    for (let a = 0; a < kids.length; a++) for (let b = a + 1; b < kids.length; b++) {
      const A = rect(kids[a]), B = rect(kids[b]);
      const w = Math.min(A.r, B.r) - Math.max(A.l, B.l), h = Math.min(A.b, B.b) - Math.max(A.t, B.t);
      if (w <= 4 || h <= 4) continue;
      const area = (X) => (X.r - X.l) * (X.b - X.t);
      if (Math.min(w, h) < 10 && w * h < 0.12 * Math.min(area(A), area(B))) continue; // chạm mép nhẹ: bỏ qua
      const inside = (X, Y) => X.l >= Y.l - 2 && X.r <= Y.r + 2 && X.t >= Y.t - 2 && X.b <= Y.b + 2;
      if (inside(A, B) || inside(B, A)) continue; // chữ đặt trong khung nền: cố ý
      issues.push(`đè nhau: "${name(kids[a])}" ↔ "${name(kids[b])}"`);
    }
    // phần tử gán vào nhịp không tồn tại sẽ không bao giờ hiện
    const cues = p.vp.segs.filter((s) => s.s === i).length;
    sc.querySelectorAll('[data-in]').forEach((e) => {
      if (+e.dataset.in >= cues) issues.push(`không bao giờ hiện (in:${e.dataset.in}, cảnh có ${cues} câu): "${name(e)}"`);
    });
    if (issues.length) out.push(`Cảnh ${i + 1} (${titles[i] || ''}): ${issues.join(' | ')}`);
  });
  return out.length ? out.join('\n') : 'OK: không thấy lỗi bố cục';
})();
