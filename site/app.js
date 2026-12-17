/* Deploy Lab: tương tác phía trình duyệt. Không cần server: mọi tiến độ lưu trong localStorage. */
(() => {
  'use strict';
  const D = window.DL;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;
  const PAGE = body.dataset.page;
  const KIND = body.dataset.kind;
  const DAY = 864e5;
  const today = () => new Date().toISOString().slice(0, 10);

  // ---------- lưu trữ ----------
  const KEY = 'dl-v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const S = Object.assign({ status: {}, quiz: {}, tasks: {}, cards: {}, days: [], last: null }, load());
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const touchDay = () => { const t = today(); if (!S.days.includes(t)) { S.days.push(t); S.days = S.days.slice(-400); } };

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg; body.append(t);
    setTimeout(() => t.remove(), 2200);
  }

  // ---------- giao diện chung ----------
  $('.theme-btn')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('dl-theme', next);
    if (document.querySelector('pre.mermaid')) location.reload(); // mermaid vẽ lại theo màu mới
  });
  $('.menu-btn')?.addEventListener('click', () => body.classList.toggle('nav-open'));
  $('.content')?.addEventListener('click', () => body.classList.remove('nav-open'));
  $('.sidebar .nav-item.active')?.scrollIntoView({ block: 'center' });

  // chép code
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.copy');
    if (!b) return;
    const code = b.closest('.code').querySelector('code').innerText;
    navigator.clipboard.writeText(code).then(() => {
      b.textContent = 'Đã chép'; b.classList.add('done');
      setTimeout(() => { b.textContent = 'Chép'; b.classList.remove('done'); }, 1500);
    });
  });

  // ---------- tiến độ bài ----------
  const TRACKED = ['lesson', 'lab', 'project', 'roadmap', 'drill'];
  if (TRACKED.includes(KIND)) {
    if (!S.status[PAGE]) S.status[PAGE] = 'doing';
    S.last = PAGE;
  }
  if (KIND !== 'home') { touchDay(); save(); }

  function paintNav() {
    $$('.nav-item[data-p]').forEach((a) => {
      const d = a.querySelector('.dot');
      if (d) d.className = 'dot ' + (S.status[a.dataset.p] || '');
    });
    for (const g of D.groups) {
      const done = g.items.filter((s) => S.status[s] === 'done').length;
      const pct = Math.round((done / g.items.length) * 100);
      $$(`.nav-prog[data-group="${g.id}"]`).forEach((el) => { el.textContent = `${done}/${g.items.length}`; });
      const st = $(`.stage[data-group="${g.id}"]`);
      if (st) { st.querySelector('.stage-pct').textContent = pct + '%'; st.querySelector('.stage-bar i').style.width = pct + '%'; }
    }
  }

  // ---------- checklist ----------
  function paintTasks(root = document) {
    $$('input.task', root).forEach((c) => { if (c.dataset.task in S.tasks) c.checked = S.tasks[c.dataset.task]; });
  }
  document.addEventListener('change', (e) => {
    const c = e.target.closest('input.task');
    if (!c) return;
    S.tasks[c.dataset.task] = c.checked; save(); paintFinish();
  });

  // ---------- quiz ----------
  function setQuiz(el, chosen, fresh) {
    const ans = el.dataset.answer;
    el.classList.add('answered');
    $$('.quiz-opt', el).forEach((b) => {
      b.disabled = true;
      b.classList.toggle('right', b.dataset.k === ans);
      b.classList.toggle('wrong', b.dataset.k === chosen && chosen !== ans);
    });
    const v = $('.quiz-verdict', el);
    const ok = chosen === ans;
    v.className = 'quiz-verdict ' + (ok ? 'ok' : 'no');
    v.textContent = ok ? `Chính xác: ${ans}.` : `Chưa đúng. Bạn chọn ${chosen}, đáp án là ${ans}.`;
    $('.quiz-exp', el).hidden = false;
    if (fresh) el.dataset.done = ok ? '1' : '0';
  }
  function resetQuiz(el) {
    el.classList.remove('answered');
    delete el.dataset.done;
    $$('.quiz-opt', el).forEach((b) => { b.disabled = false; b.classList.remove('right', 'wrong'); });
    $('.quiz-exp', el).hidden = true;
  }
  function paintQuizzes(root = document) {
    $$('.quiz', root).forEach((el) => {
      if (el.closest('[data-fresh]')) return;
      const r = S.quiz[el.dataset.q];
      if (r) setQuiz(el, r.c);
    });
  }
  document.addEventListener('click', (e) => {
    const opt = e.target.closest('.quiz-opt');
    if (opt) {
      const el = opt.closest('.quiz');
      const ok = opt.dataset.k === el.dataset.answer;
      S.quiz[el.dataset.q] = { c: opt.dataset.k, ok, t: Date.now() };
      touchDay(); save();
      setQuiz(el, opt.dataset.k, true);
      paintFinish(); paintMix();
      return;
    }
    const retry = e.target.closest('.quiz-retry');
    if (retry) { resetQuiz(retry.closest('.quiz')); paintMix(); }
  });

  function quizStats(slug) {
    const total = D.pages[slug]?.q || 0;
    let answered = 0, right = 0;
    for (let i = 1; i <= total; i++) {
      const r = S.quiz[`${slug}:q${i}`];
      if (r) { answered++; if (r.ok) right++; }
    }
    return { total, answered, right };
  }

  // ---------- tổng kết bài: lời khuyên của người dạy ----------
  function paintFinish() {
    const f = $('.finish');
    if (!f) return;
    const q = quizStats(PAGE);
    const tasks = $$('input.task', $('.prose'));
    const tDone = tasks.filter((t) => t.checked).length;
    $('.f-quiz', f).textContent = q.total ? `${q.right}/${q.total}` : '—';
    $('.f-task', f).textContent = tasks.length ? `${tDone}/${tasks.length}` : '—';
    let msg;
    const pct = q.total ? q.right / q.total : 1;
    if (q.total && q.answered === 0) msg = 'Làm hết các câu "Kiểm tra nhanh" ở trên trước đã. Hãy tự trả lời trước khi lướt lại bài: nhớ lại khó hơn đọc lại, nhưng giữ được lâu hơn nhiều.';
    else if (q.answered < q.total) msg = `Còn ${q.total - q.answered} câu chưa làm. Làm nốt rồi hãy đánh giá mình.`;
    else if (pct < 0.8) msg = `Bạn đúng ${q.right}/${q.total}. Đọc kỹ giải thích ở các câu sai, mở lại đúng phần đó trong bài, rồi bấm "Làm lại câu này". Đừng vội sang bài sau: bài tiếp theo dựng trực tiếp trên bài này.`;
    else if (tasks.length && tDone < tasks.length && KIND !== 'lesson') msg = 'Phần lý thuyết ổn. Nhưng lab/dự án chỉ tính là xong khi mỗi tiêu chí được đánh dấu bằng kết quả thật trên máy bạn, không phải vì đã đọc xong.';
    else if (tasks.length && tDone < tasks.length) msg = 'Quiz tốt. Còn vài tiêu chí tự kiểm tra chưa đánh dấu: thử làm phần Thực hành và tự chấm từng ý, thật lòng với mình.';
    else msg = 'Tốt lắm. Trước khi bấm "Đã hiểu", gấp bài lại và kể to phần "Tóm tắt nhớ nhanh" bằng lời của bạn. Kể trôi chảy thì bạn đã sẵn sàng đi tiếp.';
    $('.coach', f).textContent = msg;
    $$('.status-pick button', f).forEach((b) => b.classList.toggle('on', (S.status[PAGE] || '') === b.dataset.s));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.status-pick button');
    if (!b) return;
    if (b.dataset.s) S.status[PAGE] = b.dataset.s; else delete S.status[PAGE];
    save(); paintFinish(); paintNav();
    if (b.dataset.s === 'done') toast('Đã ghi nhận. Bài này sẽ quay lại trong phần Ôn tập.');
  });

  // ---------- thẻ ôn tập: lặp lại ngắt quãng 1 → 3 → 7 → 14 → 30 ngày ----------
  const STEPS = [1, 3, 7, 14, 30];
  const cardIds = () => Array.from({ length: D.pages[D.review]?.c || 0 }, (_, i) => `${D.review}:c${i + 1}`);
  const isDue = (id) => S.cards[id] && S.cards[id].due <= Date.now();
  const dueCount = () => cardIds().filter(isDue).length;
  function dueLabel(id) {
    const c = S.cards[id];
    if (!c) return ['Thẻ mới', true];
    const days = Math.ceil((c.due - Date.now()) / DAY);
    if (days <= 0) return ['Đến hạn ôn', true];
    return [`Ôn lại sau ${days} ngày`, false];
  }
  function paintCards() {
    $$('.card').forEach((el) => {
      const [txt, due] = dueLabel(el.dataset.card);
      const d = $('.card-due', el);
      d.textContent = txt; d.classList.toggle('due', due && txt !== 'Thẻ mới');
    });
    const n = dueCount();
    $$('.due-badge').forEach((b) => { b.hidden = !n; b.textContent = n; });
  }
  document.addEventListener('click', (e) => {
    const rv = e.target.closest('.card-reveal');
    if (rv) { const a = $('.card-a', rv.closest('.card')); a.hidden = !a.hidden; return; }
    const r = e.target.closest('.card-rate button');
    if (!r) return;
    const el = r.closest('.card');
    const id = el.dataset.card;
    const prev = S.cards[id] || { step: -1 };
    const score = +r.dataset.r;
    let step = score === 2 ? Math.min(prev.step + 1, STEPS.length - 1) : score === 1 ? Math.max(prev.step, 0) : 0;
    const wait = score === 0 ? 0 : STEPS[step] * DAY;
    S.cards[id] = { step: score === 0 ? -1 : step, due: Date.now() + wait - 36e5, r: score };
    touchDay(); save();
    $$('.card-rate button', el).forEach((b) => b.classList.toggle('sel', b === r));
    paintCards(); paintReviewStats();
    toast(score === 0 ? 'Thẻ này sẽ hiện lại ngay ở lượt ôn sau.' : `Hẹn gặp lại thẻ này sau ${STEPS[step]} ngày.`);
  });

  // ---------- trang ôn tập ----------
  let mixQuizzes = null;
  function loadScript(src) {
    return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.append(s); });
  }
  const quizHtml = (q) => `<div class="quiz" data-q="${q.id}" data-answer="${q.answer}"><div class="quiz-q"><span class="quiz-badge">${q.pageTitle.replace(/ -.*/, '')}</span>${q.q}</div><div class="quiz-opts">${q.opts.map((o) => `<button type="button" class="quiz-opt" data-k="${o.k}"><span class="k">${o.k}</span><span class="t">${o.html}</span></button>`).join('')}</div><div class="quiz-exp" hidden><div class="quiz-verdict"></div><div class="quiz-why">${q.exp}<p><a href="${q.page}.html">Mở lại bài này →</a></p></div><button type="button" class="quiz-retry">Làm lại câu này</button></div></div>`;
  function paintReviewStats() {
    const s = $('#rt-stats');
    if (!s) return;
    const ids = cardIds();
    const fresh = ids.filter((i) => !S.cards[i]).length;
    const known = ids.filter((i) => S.cards[i]?.step >= 2).length;
    s.innerHTML = `<b>${dueCount()}</b> thẻ đến hạn · <b>${fresh}</b> thẻ chưa ôn lần nào · <b>${known}</b> thẻ đã nhớ chắc (≥ 7 ngày)`;
  }
  function paintMix() {
    const box = $('#rt-mix');
    if (!box) return;
    const qs = $$('.quiz', box);
    const done = qs.filter((q) => q.dataset.done);
    const right = done.filter((q) => q.dataset.done === '1').length;
    const sc = $('#rt-score');
    if (sc) sc.textContent = qs.length ? `Điểm: ${right}/${qs.length}${done.length === qs.length ? (right / qs.length >= 0.8 ? ' · Vững rồi!' : ' · Mở lại các bài có câu sai trước khi học tiếp.') : ''}` : '';
  }
  async function buildMix(mode) {
    if (!window.DL_QUIZ) await loadScript('assets/quiz-bank.js');
    let pool;
    if (mode === 'wrong') pool = window.DL_QUIZ.filter((q) => S.quiz[q.id] && !S.quiz[q.id].ok);
    else {
      const studied = new Set(Object.keys(S.status));
      pool = window.DL_QUIZ.filter((q) => studied.has(q.page));
      if (pool.length < 5) pool = window.DL_QUIZ.slice();
    }
    pool = pool.sort(() => Math.random() - 0.5).slice(0, mode === 'wrong' ? 30 : 10);
    const box = $('#rt-mix');
    box.innerHTML = pool.length ? pool.map(quizHtml).join('') : '<p class="muted">Chưa có câu nào bạn làm sai. Quay lại sau khi đã làm quiz ở các bài.</p>';
    paintMix();
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (KIND === 'review') {
    const tools = $('#review-tools');
    tools.innerHTML = `
<div class="rt-panel"><h3>Ôn thẻ hôm nay</h3><p id="rt-stats"></p>
<div class="rt-row"><button class="btn small primary" id="rt-due" type="button">Chỉ hiện thẻ cần ôn</button><button class="btn small" id="rt-all" type="button">Hiện tất cả</button></div>
<p class="muted">Đọc câu hỏi, <strong>tự trả lời thành lời</strong> trước, rồi mới mở đáp án và tự chấm. "Nhớ chắc" đẩy thẻ ra xa (1 → 3 → 7 → 14 → 30 ngày); "Chưa nhớ" đưa thẻ về đầu.</p></div>
<div class="rt-panel"><h3>Kiểm tra trộn</h3><p>Câu trắc nghiệm rút ngẫu nhiên từ <strong>các bài bạn đã mở</strong>, trộn lẫn thứ tự. Trộn bài khó hơn làm theo từng bài, nhưng đó chính là cách não luyện phân biệt khái niệm.</p>
<div class="rt-row"><button class="btn small primary" id="rt-mix-btn" type="button">Rút 10 câu</button><button class="btn small" id="rt-wrong-btn" type="button">Luyện lại các câu từng sai</button><span id="rt-score" class="rt-score"></span></div>
<div id="rt-mix" class="rt-mix" data-fresh></div></div>`;
    paintReviewStats();
    $('#rt-due').onclick = () => {
      const show = $$('.card').filter((c) => !S.cards[c.dataset.card] || isDue(c.dataset.card));
      $$('.card').forEach((c) => c.classList.toggle('hide', !show.includes(c)));
      toast(show.length ? `${show.length} thẻ cần ôn` : 'Hôm nay không còn thẻ nào đến hạn.');
    };
    $('#rt-all').onclick = () => $$('.card').forEach((c) => c.classList.remove('hide'));
    $('#rt-mix-btn').onclick = () => buildMix('mix');
    $('#rt-wrong-btn').onclick = () => buildMix('wrong');
  }

  // ---------- trang chủ ----------
  function streak() {
    const set = new Set(S.days);
    let n = 0, d = new Date();
    if (!set.has(today())) d = new Date(Date.now() - DAY);
    while (set.has(d.toISOString().slice(0, 10))) { n++; d = new Date(d - DAY); }
    return n;
  }
  if (KIND === 'home') {
    const done = D.course.filter((s) => S.status[s] === 'done').length;
    const qs = Object.values(S.quiz);
    $('#d-done').textContent = done;
    $('#d-quiz').textContent = qs.length ? Math.round((qs.filter((q) => q.ok).length / qs.length) * 100) + '%' : '–';
    $('#d-due').textContent = dueCount();
    $('#d-streak').textContent = streak();
    const resume = $('.resume');
    const next = S.last && D.pages[S.last] ? S.last : D.course.find((s) => S.status[s] !== 'done');
    if (next && Object.keys(S.status).length) { resume.href = next + '.html'; resume.textContent = 'Học tiếp: ' + D.pages[next].t; }
    $('#export-progress').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }));
      a.download = `tien-do-deploy-lab-${today()}.json`; a.click();
    };
    $('#import-progress').onclick = () => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json';
      i.onchange = async () => {
        try { const data = JSON.parse(await i.files[0].text()); localStorage.setItem(KEY, JSON.stringify(data)); location.reload(); }
        catch { toast('File không hợp lệ.'); }
      };
      i.click();
    };
  }

  // ---------- tìm kiếm ----------
  const modal = $('.search-modal');
  const input = $('.search-box input', modal);
  const results = $('.search-results', modal);
  const norm = (s) => Array.from(s, (ch) => (ch === 'đ' || ch === 'Đ' ? 'd' : ch.normalize('NFD')[0].toLowerCase())).join('');
  let idx = null, sel = 0;
  async function openSearch() {
    modal.hidden = false; input.focus(); input.select();
    if (!idx) {
      await loadScript('assets/search-index.js');
      idx = window.DL_SEARCH.map((e) => ({ ...e, nt: norm(e.t), ns: norm(e.s), nx: norm(e.x) }));
      if (input.value) runSearch();
    }
  }
  const closeSearch = () => { modal.hidden = true; };
  const escH = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function runSearch() {
    if (!idx) return;
    const q = norm(input.value.trim());
    if (!q) { results.innerHTML = ''; return; }
    const terms = q.split(/\s+/).filter(Boolean);
    const hits = [];
    for (const e of idx) {
      let score = 0, ok = true;
      for (const t of terms) {
        const inT = e.nt.includes(t), inS = e.ns.includes(t), inX = e.nx.includes(t);
        if (!inT && !inS && !inX) { ok = false; break; }
        score += (inT ? 10 : 0) + (inS ? 6 : 0) + (inX ? 1 : 0);
      }
      if (ok) hits.push({ e, score });
    }
    hits.sort((a, b) => b.score - a.score);
    sel = 0;
    results.innerHTML = hits.slice(0, 30).map(({ e }, i) => {
      const pos = Math.max(0, e.nx.indexOf(terms[0]));
      const from = Math.max(0, pos - 60);
      let snip = escH((from ? '…' : '') + e.x.slice(from, pos + 140) + '…');
      const nsnip = norm(snip);
      const marks = [];
      for (const t of terms) { let k = nsnip.indexOf(t); while (k >= 0) { marks.push([k, k + t.length]); k = nsnip.indexOf(t, k + t.length); } }
      marks.sort((a, b) => b[0] - a[0]);
      for (const [a, b] of marks) snip = snip.slice(0, a) + '<mark>' + snip.slice(a, b) + '</mark>' + snip.slice(b);
      return `<a href="${e.p}.html${e.h ? '#' + e.h : ''}" class="${i ? '' : 'sel'}"><small>${escH(e.k)}</small><b>${escH(e.t)}${e.s ? ' › ' + escH(e.s) : ''}</b><p>${snip}</p></a>`;
    }).join('') || '<div class="search-empty">Không thấy kết quả. Thử từ khóa ngắn hơn hoặc không dấu.</div>';
  }
  input.addEventListener('input', runSearch);
  input.addEventListener('keydown', (e) => {
    const items = $$('a', results);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => a.classList.toggle('sel', i === sel));
      items[sel]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && items[sel]) location.href = items[sel].href;
  });
  $('.search-btn').addEventListener('click', openSearch);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeSearch(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
    else if (e.key === 'Escape') closeSearch();
  });

  // ---------- xem nhanh khái niệm khi rê chuột ----------
  const pop = $('.popover');
  let popT;
  document.addEventListener('mouseover', (e) => {
    const a = e.target.closest('a.wl[data-p], .nav-item[data-p]');
    if (!a || a.dataset.p === PAGE || !matchMedia('(hover: hover)').matches) return;
    const info = D.pop[a.dataset.p];
    if (!info) return;
    clearTimeout(popT);
    popT = setTimeout(() => {
      pop.innerHTML = `<small>${escH(info.k)}</small><b>${escH(info.t)}</b><p>${escH(info.d)}</p>`;
      pop.hidden = false;
      const r = a.getBoundingClientRect();
      const w = pop.offsetWidth, h = pop.offsetHeight;
      let x = Math.min(Math.max(8, r.left), innerWidth - w - 8);
      let y = r.bottom + 8;
      if (y + h > innerHeight - 8) y = r.top - h - 8;
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
    }, 280);
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest('a.wl[data-p], .nav-item[data-p]')) { clearTimeout(popT); pop.hidden = true; }
  });

  // ---------- mục lục bên phải: đánh dấu mục đang đọc ----------
  const tocLinks = $$('.toc a');
  if (tocLinks.length && 'IntersectionObserver' in window) {
    const map = new Map(tocLinks.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
    const io = new IntersectionObserver((ents) => {
      for (const en of ents) if (en.isIntersecting) { tocLinks.forEach((a) => a.classList.remove('on')); map.get(en.target.id)?.classList.add('on'); }
    }, { rootMargin: '-60px 0px -75% 0px' });
    map.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  }

  // ---------- sơ đồ canvas: kéo và phóng ----------
  const vp = $('.cv-viewport');
  if (vp) {
    const st = $('.cv-stage', vp);
    const W = +st.dataset.w, H = +st.dataset.h;
    let s = 1, x = 0, y = 0;
    const apply = () => { st.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    const fit = () => { s = Math.min(vp.clientWidth / W, vp.clientHeight / H) * 0.96; x = (vp.clientWidth - W * s) / 2; y = (vp.clientHeight - H * s) / 2; apply(); };
    const zoom = (f, cx = vp.clientWidth / 2, cy = vp.clientHeight / 2) => {
      const ns = Math.min(2.5, Math.max(0.2, s * f));
      x = cx - (cx - x) * (ns / s); y = cy - (cy - y) * (ns / s); s = ns; apply();
    };
    fit();
    addEventListener('resize', fit);
    $$('.cv-tools button').forEach((b) => b.addEventListener('click', () => { const z = +b.dataset.z; z ? zoom(z > 0 ? 1.25 : 0.8) : fit(); }));
    vp.addEventListener('wheel', (e) => { e.preventDefault(); const r = vp.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.1 : 0.9, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    let drag = null;
    vp.addEventListener('pointerdown', (e) => { if (e.target.closest('a')) return; drag = { px: e.clientX, py: e.clientY, x, y }; vp.classList.add('drag'); vp.setPointerCapture(e.pointerId); });
    vp.addEventListener('pointermove', (e) => { if (!drag) return; x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; apply(); });
    vp.addEventListener('pointerup', () => { drag = null; vp.classList.remove('drag'); });
  }

  // ---------- vẽ lần đầu ----------
  paintNav(); paintTasks(); paintQuizzes(); paintFinish(); paintCards();
})();
