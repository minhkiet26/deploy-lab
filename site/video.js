/* Trình phát video bài giảng: lời giảng (mp3 theo từng câu) + hình hiện theo nhịp. */
(() => {
  'use strict';
  const GAP = 0.45; // nghỉ giữa hai câu (giây)
  const POS_KEY = 'dl-video';
  const pref = JSON.parse(localStorage.getItem('dl-video-pref') || '{"rate":1,"cc":true}');
  const savePref = () => localStorage.setItem('dl-video-pref', JSON.stringify(pref));
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  document.querySelectorAll('.vplayer').forEach(init);

  function init(el) {
    const data = JSON.parse(el.querySelector('.vp-data').textContent);
    const slug = el.dataset.video;
    const segs = data.segs;
    let t = 0;
    for (const g of segs) { g.start = t; t += g.d + GAP; }
    const total = t;
    const frame = el.querySelector('.vp-frame');
    const stage = el.querySelector('.vs');
    const scenes = [...stage.querySelectorAll('.scene')];
    const sub = el.querySelector('.vp-sub');
    const pauseBox = el.querySelector('.vp-pause');
    const fill = el.querySelector('.vp-fill');
    const track = el.querySelector('.vp-track');
    const timeEl = el.querySelector('.vp-time');
    const playBtn = el.querySelector('.vp-play');
    const chapters = [...el.querySelectorAll('.vp-chapters button')];
    const sceneStart = scenes.map((_, i) => segs.findIndex((g) => g.s === i));
    const audio = new Audio();
    audio.preload = 'auto';
    let idx = 0, playing = false, gapTimer = null, raf = 0;

    // khung 1280x720 co giãn theo bề rộng
    const fit = () => stage.style.setProperty('--k', frame.clientWidth / 1280);
    new ResizeObserver(fit).observe(frame);
    fit();

    // thanh tiến độ: vạch chia chương
    sceneStart.forEach((si) => { if (si > 0) { const m = document.createElement('i'); m.className = 'vp-mark'; m.style.left = (segs[si].start / total) * 100 + '%'; track.append(m); } });

    // ---------- hình theo nhịp ----------
    const inRange = (spec, k) => {
      if (spec == null) return false;
      return spec.split(',').some((p) => {
        if (p.endsWith('+')) return k >= +p.slice(0, -1);
        const [a, b] = p.split('-').map(Number);
        return b == null || Number.isNaN(b) ? k === a : k >= a && k <= b;
      });
    };
    function applyCue(sc, k, animate) {
      sc.querySelectorAll('[data-in],[data-out]').forEach((e) => {
        const i = e.dataset.in != null ? +e.dataset.in : -1;
        const o = e.dataset.out != null ? +e.dataset.out : Infinity;
        const v = k >= i && k < o;
        if (v && !e.classList.contains('vis') && animate) typeIn(e);
        e.classList.toggle('vis', v);
        e.classList.toggle('x', !v);
      });
      sc.querySelectorAll('[data-hl]').forEach((e) => e.classList.toggle('hl', inRange(e.dataset.hl, k)));
      sc.querySelectorAll('[data-cls]').forEach((e) => e.dataset.cls.split(',').forEach((p) => {
        const [n, c] = p.split(':');
        e.classList.toggle(c.trim(), k >= +n);
      }));
    }
    // lệnh terminal được gõ từng ký tự
    function typeIn(e) {
      const targets = e.matches('.v-line.cmd') ? [e.querySelector('.type')] : [...e.querySelectorAll('.v-line.cmd .type')].filter((x) => !x.closest('[data-in]') || x.closest('[data-in]') === e);
      targets.forEach((tg, n) => {
        if (!tg) return;
        const full = tg.dataset.full ?? (tg.dataset.full = tg.textContent);
        const sib = [...e.parentElement.querySelectorAll('.v-line.cmd[data-in="' + e.dataset.in + '"]')];
        const delay = Math.max(0, sib.indexOf(e)) * 700;
        tg.textContent = '';
        tg.classList.add('typing');
        let c = 0;
        const step = Math.max(12, Math.min(35, 900 / full.length));
        setTimeout(function tick() {
          c++;
          tg.textContent = full.slice(0, c);
          if (c < full.length) setTimeout(tick, step); else tg.classList.remove('typing');
        }, delay);
      });
    }

    function show(i, animate = true) {
      const g = segs[i];
      scenes.forEach((s, k) => s.classList.toggle('on', k === g.s));
      applyCue(scenes[g.s], g.c, animate);
      sub.textContent = g.t;
      chapters.forEach((b, k) => b.classList.toggle('on', k === g.s));
    }

    // ---------- phát ----------
    function savePos() {
      const all = JSON.parse(localStorage.getItem(POS_KEY) || '{}');
      const prev = all[slug] || { max: 0 };
      all[slug] = { pos: idx, max: Math.max(prev.max || 0, Math.round(((segs[idx].start + segs[idx].d) / total) * 100)) };
      localStorage.setItem(POS_KEY, JSON.stringify(all));
    }
    function clearTimers() { clearTimeout(gapTimer); gapTimer = null; }
    function play(i, offset = 0) {
      clearTimers();
      pauseBox.hidden = true;
      el.classList.remove('paused-q');
      idx = Math.max(0, Math.min(segs.length - 1, i));
      const g = segs[idx];
      const fresh = !audio.src.endsWith(g.a);
      show(idx, true);
      if (fresh) audio.src = data.base + g.a;
      audio.playbackRate = pref.rate;
      const go = () => { audio.currentTime = Math.min(offset, Math.max(0, g.d - 0.05)); audio.play().catch(() => setPlaying(false)); };
      if (fresh && audio.readyState < 1) audio.addEventListener('loadedmetadata', go, { once: true }); else go();
      setPlaying(true);
      const nx = segs[idx + 1];
      if (nx) { const pre = new Audio(); pre.preload = 'auto'; pre.src = data.base + nx.a; }
      savePos();
    }
    function setPlaying(v) {
      playing = v;
      el.classList.toggle('playing', v);
      playBtn.textContent = v ? '❚❚' : '▶';
      playBtn.setAttribute('aria-label', v ? 'Tạm dừng' : 'Phát');
      cancelAnimationFrame(raf);
      if (v) tick();
    }
    function pause() { audio.pause(); clearTimers(); setPlaying(false); }
    function toggle() {
      if (!pauseBox.hidden) return play(idx + 1);
      if (playing) return pause();
      if (audio.src && audio.currentTime > 0 && !audio.ended) { audio.play(); setPlaying(true); }
      else play(idx);
    }
    audio.addEventListener('ended', () => {
      const g = segs[idx];
      if (g.p) { // điểm dừng để người học tự trả lời
        setPlaying(false);
        el.classList.add('paused-q');
        pauseBox.querySelector('p').textContent = g.p;
        pauseBox.hidden = false;
        pauseBox.querySelector('button').focus({ preventScroll: true });
        return;
      }
      if (idx + 1 >= segs.length) { setPlaying(false); end(); return; }
      gapTimer = setTimeout(() => play(idx + 1), (GAP * 1000) / pref.rate);
    });
    function end() {
      sub.textContent = '';
      pauseBox.querySelector('small').textContent = 'Hết video';
      pauseBox.querySelector('p').textContent = 'Giờ đến lượt bạn: làm các câu Kiểm tra nhanh bên dưới.';
      const b = pauseBox.querySelector('button');
      b.textContent = 'Tới câu hỏi đầu tiên';
      b.onclick = () => { const q = document.querySelector('.prose .quiz'); (q || document.querySelector('.finish'))?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
      pauseBox.hidden = false;
      el.classList.add('paused-q');
      idx = segs.length - 1;
      savePos();
    }
    function tick() {
      const cur = segs[idx].start + (audio.currentTime || 0);
      fill.style.width = (cur / total) * 100 + '%';
      timeEl.textContent = `${fmt(cur)} / ${fmt(total)}`;
      if (playing) raf = requestAnimationFrame(tick);
    }
    function seekTo(time) {
      let i = segs.findIndex((g) => time < g.start + g.d + GAP);
      if (i < 0) i = segs.length - 1;
      const resume = playing || !pauseBox.hidden;
      play(i, Math.max(0, time - segs[i].start));
      if (!resume) pause();
      tick();
    }

    // ---------- điều khiển ----------
    el.querySelector('.vp-big').addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    frame.addEventListener('click', (e) => { if (!e.target.closest('.vp-pause')) toggle(); });
    playBtn.addEventListener('click', toggle);
    pauseBox.querySelector('button').onclick = () => play(idx + 1);
    el.querySelector('.vp-prev').addEventListener('click', () => {
      const cur = segs[idx].s;
      const target = idx > sceneStart[cur] + 1 ? sceneStart[cur] : sceneStart[Math.max(0, cur - 1)];
      play(target);
    });
    el.querySelector('.vp-next').addEventListener('click', () => { const ns = sceneStart[segs[idx].s + 1]; if (ns != null) play(ns); });
    el.querySelector('.vp-back').addEventListener('click', () => play(idx - 1));
    track.addEventListener('click', (e) => { const r = track.getBoundingClientRect(); seekTo(((e.clientX - r.left) / r.width) * total); });
    chapters.forEach((b, k) => b.addEventListener('click', () => play(sceneStart[k])));
    const rateSel = el.querySelector('.vp-rate');
    rateSel.value = String(pref.rate);
    rateSel.addEventListener('change', () => { pref.rate = +rateSel.value; audio.playbackRate = pref.rate; savePref(); });
    const ccBtn = el.querySelector('.vp-cc');
    const paintCC = () => { el.classList.toggle('nocc', !pref.cc); ccBtn.classList.toggle('on', pref.cc); };
    ccBtn.addEventListener('click', () => { pref.cc = !pref.cc; savePref(); paintCC(); });
    paintCC();
    el.querySelector('.vp-fs').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.()));
    el.addEventListener('keydown', (e) => {
      if (e.target.closest('select')) return;
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); play(idx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); play(idx + 1); }
      else if (e.key === 'f') el.querySelector('.vp-fs').click();
      else if (e.key === 'c') ccBtn.click();
    });

    // ---------- trạng thái ban đầu: xem tiếp từ chỗ cũ ----------
    const saved = JSON.parse(localStorage.getItem(POS_KEY) || '{}')[slug];
    if (saved && saved.pos > 0 && saved.pos < segs.length - 1) {
      idx = saved.pos;
      const r = el.querySelector('.vp-resume');
      r.textContent = `Xem tiếp từ chương “${data.chapters[segs[idx].s]}”`;
    }
    show(idx, false);
    tick();
    el.vp = { segs, show, play, pause }; // để kiểm tra/gỡ lỗi từ console
  }
})();
