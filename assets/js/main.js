/* Learning from Memory and Failures in Agentic Robotics: page behaviour (no dependencies) */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const play = v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
  const whenVisible = (el, fn, threshold) => {
    const io = new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting, e)), { threshold: threshold || 0.35 });
    io.observe(el);
  };

  /* ---------- sidebar: mark the section in view ---------- */
  const links = $$('.nav a');
  const targets = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  const spy = () => {
    const y = window.scrollY + window.innerHeight * 0.3;
    let cur = targets[0];
    targets.forEach(t => { if (t.getBoundingClientRect().top + window.scrollY <= y) cur = t; });
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + cur.id));
  };
  window.addEventListener('scroll', spy, { passive: true });
  spy();

  /* ---------- reveal on scroll, bars ---------- */
  $$('.reveal').forEach(el => whenVisible(el, on => { if (on) el.classList.add('in'); }, 0.08));
  $$('.bars').forEach(bars => whenVisible(bars, on => { if (on) $$('.bar-fill', bars).forEach(b => { b.style.width = b.dataset.w + '%'; }); }, 0.4));

  /* ---------- step chips: mark the step that is playing ---------- */
  function markNow(scope, video) {
    const chips = $$('.chip[data-t]', scope);
    let cur = null;
    chips.forEach(c => { if (+c.dataset.t <= video.currentTime + 0.05) cur = c; });
    chips.forEach(c => c.classList.toggle('now', c === cur));
    /* the frame around the clip takes the colour of the step that is playing */
    if (scope.classList.contains('side')) scope.dataset.phase = !cur ? '' : ['fail', 'er', 'ok'].find(k => cur.classList.contains(k)) || 'step';
    const tag = $('.stage-tag', scope);
    if (tag) tag.textContent = cur ? (cur.dataset.tag || cur.textContent.trim()) : '';
  }

  /* ---------- hero: one clip that holds both attempts, with the steps of each ---------- */
  $$('[data-single]').forEach(card => {
    const v = $('video', card), btn = $('[data-play]', card), groups = $$('.steps', card);
    let userPaused = calm, visible = false;
    const apply = () => {
      if (visible && !userPaused) play(v); else v.pause();
      if (btn) btn.textContent = userPaused ? 'Play' : 'Pause';
    };
    v.addEventListener('timeupdate', () => groups.forEach(g => markNow(g, v)));
    $$('.chip[data-t]', card).forEach(c => c.addEventListener('click', () => { v.currentTime = +c.dataset.t; userPaused = false; apply(); }));
    if (btn) btn.addEventListener('click', () => { userPaused = !userPaused; apply(); });
    whenVisible(card, on => { visible = on; apply(); }, 0.25);
    apply();
  });

  /* ---------- baseline against ours: two clips in step ---------- */
  $$('[data-pair]').forEach(card => {
    const vids = $$('video', card);
    const btn = $('[data-play]', card);
    let userPaused = calm, visible = false;
    const master = () => vids.slice().sort((a, b) => (a.duration || 1e9) - (b.duration || 1e9))[0];
    const apply = () => {
      const run = visible && !userPaused;
      vids.forEach(v => (run ? play(v) : v.pause()));
      if (btn) btn.textContent = userPaused ? 'Play' : 'Pause';
    };
    vids.forEach(v => {
      const side = v.closest('.side');
      v.addEventListener('timeupdate', () => {
        markNow(side, v);
        const m = master();
        if (v !== m) return;
        vids.forEach(o => { if (o !== m && Math.abs(o.currentTime - m.currentTime) > 0.35) o.currentTime = m.currentTime; });
      });
    });
    $$('.chip[data-t]', card).forEach(c => c.addEventListener('click', () => {
      vids.forEach(v => { v.currentTime = Math.min(+c.dataset.t, (v.duration || 1e9) - 0.1); });
      userPaused = false; apply();
    }));
    if (btn) btn.addEventListener('click', () => { userPaused = !userPaused; apply(); });
    whenVisible(card, on => { visible = on; apply(); }, 0.3);
    apply();
  });

  /* ---------- the race: same jar, with and without memory ---------- */
  const race = $('#race');
  if (race) {
    const SPEED = 6;
    const SETS = {
      same: {
        fact: '229 → 91 s', note: 'Trial 1. Over both trials the mean falls from 219 to 84 s, 2.6 times faster.',
        base: { src: 'race_blind', total: 229, ok: true, text: 'Pass in 229 s, after 2 closings of the hand' },
        ours: { src: 'race_memory', total: 91, ok: true, text: 'Pass in 91 s, with a single closing' }
      },
      same2: {
        fact: '208 → 76 s', note: 'Trial 2, with the memory of two attempts. Over both trials the mean falls from 219 to 84 s, 2.6 times faster.',
        base: { src: 'race2_blind', total: 208, ok: true, text: 'Pass in 208 s, after 3 closings of the hand' },
        ours: { src: 'race2_memory', total: 76, ok: true, text: 'Pass in 76 s, with a single closing' }
      },
      moved: {
        fact: 'Pass in 132 s', note: 'With the memory of the old layout, the agent takes the new positions from the image and the grasp from its memory.',
        base: { src: 'moved_blind', total: 355, ok: false, text: 'No pass: closes 3 times and never lifts the jar' },
        ours: { src: 'moved_memory', total: 132, ok: true, text: 'Pass in 132 s, with one closing' }
      },
      toy: {
        fact: 'Both pass', note: 'A new object, attempted with the memory of the jar: 120 s against 142 s blind, with 19 robot calls each.',
        base: { src: 'toy_blind', total: 142, ok: true, text: 'Pass in 142 s, with one closing' },
        ours: { src: 'toy_memory', total: 120, ok: true, text: 'Pass in 120 s, with one closing' }
      }
    };
    /* the robot calls of each attempt, from its tool log (assets/js/calls.js) */
    const LOGS = window.MEMF_CALLS || {};
    const showCalls = (el, d, v, all) => {
      const log = LOGS[d.src]; if (!log) return;
      const now = all ? 1e9 : (v.duration ? log.end * v.currentTime / v.duration : 0);
      let n = 0; while (n < log.calls.length && log.calls[n][0] <= now) n++;
      if (el.dataset.shown === d.src + n) return;
      el.dataset.shown = d.src + n;
      $('.ncalls', el).textContent = n + ' of ' + log.calls.length;
      $('.calls ol', el).innerHTML = log.calls.slice(Math.max(0, n - 3), n)
        .map(c => '<li><span>' + c[0] + ' s</span><span><b>' + c[1] + '</b> → ' + c[2] + '</span></li>').join('');
    };
    const sides = { base: $('[data-side="base"]', race), ours: $('[data-side="ours"]', race) };
    let cur = 'same', visible = false, raf = 0, again = 0;
    const each = fn => ['base', 'ours'].forEach(k => fn(k, sides[k], $('video', sides[k]), SETS[cur][k]));
    const tick = () => {
      each((k, el, v, d) => {
        if (el.dataset.done) return;
        $('.timer', el).textContent = Math.min(Math.round(v.currentTime * SPEED), d.total) + ' s';
        $('.prog i', el).style.width = (v.duration ? 100 * v.currentTime / v.duration : 0) + '%';
        showCalls(el, d, v);
      });
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      clearTimeout(again); cancelAnimationFrame(raf);
      each((k, el, v) => {
        delete el.dataset.done; el.classList.remove('done-ok', 'done-fail');
        $('.result-line', el).innerHTML = '&nbsp;'; $('.timer', el).textContent = '0 s'; $('.prog i', el).style.width = '0';
        v.currentTime = 0; if (visible && !calm) play(v);
      });
      raf = requestAnimationFrame(tick);
    };
    const load = name => {
      cur = name;
      $$('.tab', race).forEach(t => t.setAttribute('aria-selected', String(t.dataset.set === name)));
      $('#raceFact').textContent = SETS[name].fact; $('#raceNote').textContent = SETS[name].note;
      each((k, el, v, d) => { v.poster = 'assets/img/' + d.src + '.jpg'; v.src = 'assets/video/' + d.src + '.mp4'; v.load(); });
      start();
    };
    each((k, el, v) => v.addEventListener('ended', () => {
      const d = SETS[cur][k];
      el.dataset.done = '1'; el.classList.add(d.ok ? 'done-ok' : 'done-fail');
      $('.timer', el).textContent = d.total + ' s'; $('.prog i', el).style.width = '100%';
      $('.result-line', el).textContent = d.text;
      showCalls(el, d, v, true);
      if (sides.base.dataset.done && sides.ours.dataset.done) again = setTimeout(start, 6000);
    }));
    $$('.tab', race).forEach(t => t.addEventListener('click', () => load(t.dataset.set)));
    $('[data-restart]', race).addEventListener('click', start);
    whenVisible(race, on => {
      visible = on;
      each((k, el, v) => { if (on && !calm && !el.dataset.done) play(v); else v.pause(); });
    }, 0.3);
    load('same');
  }

  /* ---------- picture strips: select a frame to enlarge it ---------- */
  const box = $('#lightbox');
  if (box) {
    const hide = () => box.classList.toggle('on', false);
    $$('.fr').forEach(f => {
      f.tabIndex = 0; f.setAttribute('role', 'button');
      const open = () => {
        const row = f.closest('.fig-row'), who = $('.who b', row).textContent;
        $('img', box).src = $('img', f).src; $('img', box).alt = $('img', f).alt;
        $('figcaption', box).textContent = who + ', ' + $('.ts', f).textContent + ': ' + $('figcaption', f).textContent;
        box.classList.add('on');
      };
      f.addEventListener('click', open);
      f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    box.addEventListener('click', hide);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  }

  /* ---------- gallery: hover or tap to play ---------- */
  $$('.gcard').forEach(card => {
    const v = $('video', card);
    card.addEventListener('mouseenter', () => play(v));
    card.addEventListener('mouseleave', () => v.pause());
    card.addEventListener('click', () => (v.paused ? play(v) : v.pause()));
  });

  /* ---------- simulated tasks: a clip plays while it is in view ---------- */
  $$('.tile video').forEach(v => whenVisible(v, on => { if (on && !calm) play(v); else v.pause(); }, 0.25));

  /* ---------- chart: failures fixed after each retry ---------- */
  const N = 106;
  const M = [
    { id: 'fresh', n: 1, name: 'Blind retry', ds: 'the same brief, nothing from earlier attempts', fixed: 56, col: dark ? '#b9b8b3' : '#52514e', main: 1, c: [0, 29.2, 43.4, 46.2, 50.0, 52.8] },
    { id: 'told', n: 2, name: 'Told only', ds: 'the retry is told that the earlier attempts did not pass', fixed: 74, col: '#2a78d6', main: 1, c: [0, 41.5, 55.7, 59.4, 65.1, 69.8] },
    { id: 'own', n: 3, name: 'Own report', ds: 'plus the agent’s closing report from each earlier attempt', fixed: 76, c: [0, 31.1, 46.2, 55.7, 65.1, 71.7] },
    { id: 'report', n: 4, name: 'Report', ds: 'the last attempt’s grade, the grader’s breakdown and the agent’s report', fixed: 74, c: [0, 42.5, 53.8, 58.5, 67.0, 69.8] },
    { id: 'signed', n: 5, name: 'Report + signed error', short: 'Signed error', ds: 'plus the signed error of the result', fixed: 91, col: '#7a3fc7', main: 1, c: [0, 47.2, 67.9, 77.4, 83.0, 85.8] },
    { id: 'chain', n: 6, name: 'Chained report', ds: 'the report for every earlier attempt, not only the last', fixed: 78, c: [0, 40.6, 56.6, 64.2, 68.9, 73.6] },
    { id: 'chains', n: 7, name: 'Chained + signed error', ds: 'the chained report with the signed error', fixed: 89, c: [0, 50.0, 67.9, 76.4, 81.1, 84.0] },
    { id: 'search', n: 8, name: 'Search', ds: 'Bayesian optimisation over the uncertain parameters, with no call to the model', fixed: 27, col: '#b07a00', main: 1, c: [0, 25.5, 25.5, 25.5, 25.5, 25.5] },
    { id: 'grad', n: 9, name: 'Gradient', ds: 'as search, with Levenberg–Marquardt steps', fixed: 15, c: [0, 14.2, 14.2, 14.2, 14.2, 14.2] },
    { id: 'comb', n: 10, name: 'Combined', ds: 'search first, then informed model retries in alternation', fixed: 84, col: '#eb6834', main: 1, c: [0, 47.2, 64.2, 70.8, 76.4, 79.2] }
  ];
  M.forEach(m => { m.pct = Math.round(100 * m.fixed / N); if (!m.col) m.col = dark ? '#7b8494' : '#a3a8b0'; });
  const svg = $('#curve');
  if (svg) {
    const NS = 'http://www.w3.org/2000/svg';
    const W = 640, H = 380, L = 46, R = 176, T = 16, B = 46, PW = W - L - R, PH = H - T - B;
    const x = k => L + PW * k / 5, y = p => T + PH * (1 - p / 100);
    const el = (tag, attrs, parent, text) => {
      const e = document.createElementNS(NS, tag);
      Object.keys(attrs || {}).forEach(a => e.setAttribute(a, attrs[a]));
      if (text != null) e.textContent = text;
      (parent || svg).appendChild(e); return e;
    };
    [0, 25, 50, 75, 100].forEach(p => {
      el('line', { class: 'grid', x1: L, x2: L + PW, y1: y(p), y2: y(p) });
      el('text', { x: L - 8, y: y(p) + 4, 'text-anchor': 'end' }, null, p);
    });
    for (let k = 0; k <= 5; k++) el('text', { x: x(k), y: T + PH + 18, 'text-anchor': 'middle' }, null, k);
    el('text', { x: L + PW / 2, y: H - 6, 'text-anchor': 'middle' }, null, 'Retries after the failed first attempt');
    el('line', { class: 'axis', x1: L, x2: L + PW, y1: y(0), y2: y(0) });
    const cross = el('line', { class: 'cross', x1: 0, x2: 0, y1: T, y2: T + PH, visibility: 'hidden' });
    M.forEach(m => {
      m.g = el('g', { 'data-id': m.id });
      el('path', { class: 'line', stroke: m.col, d: m.c.map((p, k) => (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(p).toFixed(1)).join(' ') }, m.g);
      m.c.forEach((p, k) => { if (k) el('circle', { class: 'dot', cx: x(k), cy: y(p), r: m.main ? 4.5 : 3.5, fill: m.col }, m.g); });
      m.lab = el('text', { class: 'lab', x: L + PW + 12, y: y(m.c[5]) + 4 }, m.g, m.pct + '%  (' + m.n + ') ' + (m.short || m.name));
    });
    let showAll = false, hl = null;
    const update = () => M.forEach(m => {
      const vis = m.main || showAll || hl === m.id;
      m.g.style.display = vis ? '' : 'none';
      m.g.classList.toggle('dim', !!hl && hl !== m.id);
      m.lab.style.display = (m.main && !(hl && hl !== m.id)) || hl === m.id ? '' : 'none';
    });
    const tog = $('#allMethods');
    tog.addEventListener('click', () => { showAll = !showAll; tog.setAttribute('aria-pressed', String(showAll)); tog.textContent = showAll ? 'Show five methods' : 'Show all ten methods'; update(); });

    /* hover: crosshair and one tooltip for every visible method */
    const tip = $('#tip'), box = svg.parentElement;
    const hit = el('rect', { x: L - 10, y: T, width: PW + 20, height: PH, fill: 'transparent' });
    hit.addEventListener('mousemove', ev => {
      const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) * W / r.width;
      const k = Math.max(0, Math.min(5, Math.round((sx - L) / (PW / 5))));
      cross.setAttribute('x1', x(k)); cross.setAttribute('x2', x(k)); cross.setAttribute('visibility', 'visible');
      const rows = M.filter(m => m.g.style.display !== 'none').sort((a, b) => b.c[k] - a.c[k])
        .map(m => '<div><i style="background:' + m.col + '"></i>(' + m.n + ') ' + m.name + ' <b style="float:right;margin-left:.8rem">' + Math.round(m.c[k]) + '%</b></div>').join('');
      tip.innerHTML = '<b>' + (k ? 'After retry ' + k : 'Before any retry') + '</b>' + rows;
      const bx = box.getBoundingClientRect();
      let left = ev.clientX - bx.left + 16;
      if (left + 230 > bx.width) left = ev.clientX - bx.left - 230;
      tip.style.left = Math.max(0, left) + 'px'; tip.style.top = Math.max(0, ev.clientY - bx.top - 30) + 'px'; tip.style.opacity = 1;
    });
    hit.addEventListener('mouseleave', () => { tip.style.opacity = 0; cross.setAttribute('visibility', 'hidden'); });

    /* the ladder of ten methods */
    const ladder = $('#ladder');
    M.forEach(m => {
      const li = document.createElement('li');
      li.tabIndex = 0;
      li.innerHTML = '<span class="n">(' + m.n + ')</span><span class="nm">' + m.name + '<span class="ds">' + m.ds + '</span></span><span class="pc">' + m.pct + '%</span><span class="bar" style="width:' + m.pct + '%;background:' + m.col + '"></span>';
      const on = () => { hl = m.id; li.classList.add('on'); update(); };
      const off = () => { hl = null; li.classList.remove('on'); update(); };
      li.addEventListener('mouseenter', on); li.addEventListener('mouseleave', off);
      li.addEventListener('focus', on); li.addEventListener('blur', off);
      ladder.appendChild(li);
    });
    update();
  }

  /* ---------- copy the BibTeX ---------- */
  const copy = $('#copyBib');
  if (copy) copy.addEventListener('click', () => {
    const text = $('#bibtex').textContent;
    const done = () => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {});
    else { const r = document.createRange(); r.selectNodeContents($('#bibtex')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('copy'); done(); }
  });
})();
