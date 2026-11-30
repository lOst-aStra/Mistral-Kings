/* Kings app: screens, board interactions, persistence, PWA glue. */
(function () {
  'use strict';
  const Engine = (function () { const src = document.getElementById('engine-src').textContent; return new Function(src + ';return KingsEngine;')(); })();

  const $ = (id) => document.getElementById(id);
  const FEASIBILITY = Engine.FEASIBILITY;
  const DIFF_META = {
    E: { label: 'Easy', letter: 'E' },
    M: { label: 'Medium', letter: 'M' },
    H: { label: 'Hard', letter: 'H' },
    X: { label: 'Hell', letter: 'X' }
  };
  const REGION_NAMES = ['rose', 'teal', 'sand', 'sage', 'sky', 'lavender', 'butter', 'orchid', 'pistachio', 'periwinkle', 'apricot', 'mist'];

  // ---------- storage with graceful fallback ----------
  const memory = {};
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return memory[k] || null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { memory[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { delete memory[k]; } }
  };
  function loadJSON(k, fallback) {
    const raw = store.get(k);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }
  function saveJSON(k, v) { try { store.set(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  // ---------- settings ----------
  const settings = Object.assign({
    theme: 'dark', errors: true, autoDots: true, haptics: false, sound: false, colorblind: false, reduceMotion: false
  }, loadJSON('kings.settings.v1', {}));
  function saveSettings() { saveJSON('kings.settings.v1', settings); }

  const stats = Object.assign({ best: {}, solved: 0, byDiff: { E: 0, M: 0, H: 0, X: 0 } }, loadJSON('kings.stats.v1', {}));
  function saveStats() { saveJSON('kings.stats.v1', stats); }

  // ---------- theme ----------
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const t = settings.theme === 'system' ? (mq && mq.matches ? 'dark' : 'light') : settings.theme;
    document.documentElement.setAttribute('data-theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#141B23' : '#F5EFE6');
    document.body.classList.toggle('rm', settings.reduceMotion);
    document.body.classList.toggle('cb', settings.colorblind);
    renderThemeButtons();
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (settings.theme === 'system') applyTheme(); });

  // ---------- sound ----------
  let audioCtx = null;
  function blip(freq, dur, type) {
    if (!settings.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.06, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* ignore */ }
  }
  function buzz(ms) { if (settings.haptics && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } }

  // ---------- screens ----------
  let currentScreen = 'home';
  function show(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $('screen-' + name).classList.add('active');
    currentScreen = name;
    if (name !== 'game') pauseTimer();
    if (name === 'home') refreshContinue();
  }

  // ---------- setup state ----------
  const setup = { n: 8, diff: 'M', seedNum: null };

  function feasibilityEntry(n, diff) {
    if (!FEASIBILITY || !FEASIBILITY[n]) return { ok: true };
    const e = FEASIBILITY[n][diff];
    if (e === undefined) return { ok: true };
    return typeof e === 'boolean' ? { ok: e, reason: e ? '' : 'Not available at this size.' } : e;
  }

  function renderSetup() {
    const sizeRow = $('size-row');
    sizeRow.innerHTML = '';
    for (let n = 5; n <= 12; n++) {
      const b = document.createElement('button');
      b.className = 'chip' + (setup.n === n ? ' sel' : '');
      b.textContent = n;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', setup.n === n ? 'true' : 'false');
      b.addEventListener('click', () => { setup.n = n; renderSetup(); });
      sizeRow.appendChild(b);
    }
    const diffRow = $('diff-row');
    diffRow.innerHTML = '';
    let anyDim = false, dimText = '';
    for (const d of ['E', 'M', 'H', 'X']) {
      const f = feasibilityEntry(setup.n, d);
      const b = document.createElement('button');
      b.className = 'diff-btn' + (setup.diff === d ? ' sel' : '') + (f.ok ? '' : ' dim');
      b.textContent = DIFF_META[d].label;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', setup.diff === d ? 'true' : 'false');
      b.addEventListener('click', () => { if (!f.ok) return; setup.diff = d; renderSetup(); });
      if (!f.ok) { anyDim = true; if (setup.diff === d) dimText = f.reason || ''; }
      diffRow.appendChild(b);
    }
    if (!feasibilityEntry(setup.n, setup.diff).ok) {
      const alt = ['E', 'M', 'H', 'X'].filter(d => feasibilityEntry(setup.n, d).ok).pop();
      if (alt) { setup.diff = alt; return renderSetup(); }
    }
    $('dim-reason').textContent = dimText || (anyDim ? 'Dimmed difficulties are not honestly achievable at this size.' : '');
    $('setup-start').textContent = 'Start ' + setup.n + '×' + setup.n + ' · ' + DIFF_META[setup.diff].label;
  }

  function randomSeedNum() { return 1000 + Math.floor(Math.random() * 90000); }

  // ---------- game state ----------
  let game = null;

  function fmtTime(ms) {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function newGame(puzzle) {
    game = {
      seed: puzzle.seed, n: puzzle.n, diff: puzzle.diff,
      region: Int16Array.from(puzzle.region), solution: puzzle.solution,
      kings: new Map(),            // cellIndex -> kingId
      dots: new Map(),             // cellIndex -> {manual:bool, src:Set}
      undo: [], nextKingId: 1,
      elapsed: 0, started: false, done: false,
      timerSince: 0
    };
    buildBoard();
    updateErrors();
    updateUndoBtn();
    $('game-title').textContent = 'Kings ' + puzzle.n + '·' + DIFF_META[puzzle.diff].label;
    $('game-timer').textContent = '0:00';
    hideHint();
    show('game');
  }

  // ---------- board DOM ----------
  const boardEl = $('board');
  const cellEls = [];
  function buildBoard() {
    const n = game.n;
    boardEl.innerHTML = '';
    cellEls.length = 0;
    const thin = '1px', thick = Math.max(2, Math.round(Math.min(boardSide() / n, 64) * 0.055)) + 'px';
    boardEl.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
    boardEl.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
    for (let r = 0; r < n; r++) {
      const rowEl = document.createElement('div');
      rowEl.setAttribute('role', 'row');
      rowEl.style.display = 'contents';
      boardEl.appendChild(rowEl);
      for (let c = 0; c < n; c++) {
        const i = r * n + c, g = game.region[i];
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.g = g;
        cell.setAttribute('role', 'gridcell');
        cell.style.background = 'var(--r' + (g + 1) + ')';
        // region borders: thick line where neighbor cell is a different region
        cell.style.borderTop = (r === 0 || game.region[i - n] !== g) ? thick : thin;
        cell.style.borderLeft = (c === 0 || game.region[i - 1] !== g) ? thick : thin;
        cell.style.borderRight = (c === n - 1 || game.region[i + 1] !== g) ? thick : thin;
        cell.style.borderBottom = (r === n - 1 || game.region[i + n] !== g) ? thick : thin;
        cell.style.borderColor = 'var(--line)';
        const dot = document.createElement('div');
        dot.className = 'dot';
        cell.appendChild(dot);
        const king = document.createElement('div');
        king.className = 'king';
        king.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#crown-path"/></svg>';
        cell.appendChild(king);
        cell.addEventListener('pointerup', onCellTap);
        rowEl.appendChild(cell);
        cellEls.push(cell);
      }
    }
    sizeBoard();
    updateAria();
  }
  function boardSide() {
    const wrap = boardEl.parentElement;
    const s = Math.min(wrap.clientWidth, wrap.clientHeight) - 8;
    return Math.max(220, s);
  }
  function sizeBoard() {
    if (!game) return;
    const s = boardSide();
    boardEl.style.width = s + 'px';
    boardEl.style.height = s + 'px';
  }
  window.addEventListener('resize', () => { sizeBoard(); });

  function updateAria() {
    if (!game) return;
    const n = game.n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c, cell = cellEls[i];
      const state = game.kings.has(i) ? 'king' : game.dots.has(i) ? 'marked' : 'empty';
      cell.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1) + ', ' + REGION_NAMES[game.region[i]] + ' region, ' + state);
    }
  }

  // ---------- interactions ----------
  const TAP_WINDOW = 270;
  let lastTap = { cell: -1, time: 0 };
  let pendingTap = null; // {cell, timer}

  function flushPending() {
    if (!pendingTap) return;
    clearTimeout(pendingTap.timer);
    const p = pendingTap;
    pendingTap = null;
    commitSingle(p.cell);
  }

  function onCellTap(ev) {
    if (!game || game.done) return;
    const cell = ev.currentTarget;
    const i = cellEls.indexOf(cell);
    if (i < 0) return;
    ev.preventDefault();
    const now = performance.now();
    if (lastTap.cell === i && now - lastTap.time < TAP_WINDOW) {
      // cancel the pending single-tap so the dot never flashes
      if (pendingTap && pendingTap.cell === i) { clearTimeout(pendingTap.timer); pendingTap = null; }
      lastTap = { cell: -1, time: 0 };
      doubleTap(i);
    } else {
      flushPending();
      lastTap = { cell: i, time: now };
      const action = game.kings.has(i) ? null : (game.dots.has(i) ? 'clear' : 'dot');
      if (action) {
        pendingTap = { cell: i, timer: setTimeout(() => { pendingTap = null; commitSingle(i); }, TAP_WINDOW) };
      }
    }
  }

  function commitSingle(i) {
    if (!game || game.done) return;
    startTimerIfNeeded();
    if (game.dots.has(i)) {
      game.dots.delete(i);
      pushUndo({ type: 'dot-clear', cell: i });
      renderCell(i);
      blip(520, 0.05); buzz(4);
    } else {
      game.dots.set(i, { manual: true, src: new Set() });
      pushUndo({ type: 'dot', cell: i });
      renderCell(i);
      blip(660, 0.05); buzz(4);
    }
    updateAria();
    saveGame();
  }

  function doubleTap(i) {
    if (!game || game.done) return;
    startTimerIfNeeded();
    if (game.kings.has(i)) removeKing(i);
    else placeKing(i);
  }

  function pushUndo(action) { game.undo.push(action); updateUndoBtn(); }

  function placeKing(i) {
    if (game.kings.has(i)) return;
    const kid = game.nextKingId++;
    const prevDot = game.dots.get(i) || null;
    const removedDots = prevDot ? [{ cell: i, manual: prevDot.manual, src: Array.from(prevDot.src) }] : [];
    game.dots.delete(i);
    const added = [];
    if (settings.autoDots) {
      for (const j of autoDotCells(i)) {
        if (game.kings.has(j)) continue;
        let d = game.dots.get(j);
        if (!d) { d = { manual: false, src: new Set() }; game.dots.set(j, d); added.push(j); }
        d.src.add(kid);
      }
    }
    game.kings.set(i, kid);
    // src sets reference the king id; store mapping via cell in undo
    pushUndo({ type: 'king', cell: i, kid, removedDots, added });
    renderCell(i);
    for (const j of added) renderCell(j);
    blip(880, 0.09, 'triangle'); buzz(10);
    updateErrors();
    updateAria();
    saveGame();
    checkWin();
  }

  function removeKing(i) {
    const kid = game.kings.get(i);
    if (kid === undefined) return;
    const restoredDots = [];
    game.kings.delete(i);
    // remove auto dots sourced only by this king
    for (const [j, d] of Array.from(game.dots)) {
      if (!d.manual && d.src.has(kid)) {
        d.src.delete(kid);
        if (d.src.size === 0) { game.dots.delete(j); restoredDots.push(j); }
      }
    }
    pushUndo({ type: 'unking', cell: i, kid, restoredDots });
    renderCell(i);
    for (const j of restoredDots) renderCell(j);
    blip(340, 0.08, 'triangle'); buzz(8);
    updateErrors();
    updateAria();
    saveGame();
  }

  function autoDotCells(i) {
    const n = game.n, r = (i / n) | 0, c = i % n, g = game.region[i], out = new Set();
    for (let k = 0; k < n; k++) { out.add(r * n + k); out.add(k * n + c); }
    for (let j = 0; j < n * n; j++) if (game.region[j] === g) out.add(j);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.add(rr * n + cc);
    }
    out.delete(i);
    return out;
  }

  function undo() {
    if (!game || !game.undo.length || game.done) return;
    const a = game.undo.pop();
    if (a.type === 'dot') game.dots.delete(a.cell);
    else if (a.type === 'dot-clear') game.dots.set(a.cell, { manual: true, src: new Set() });
    else if (a.type === 'king') {
      game.kings.delete(a.cell);
      // remove dots this king sourced
      for (const [j, d] of Array.from(game.dots)) {
        if (!d.manual && d.src.has(a.kid)) { d.src.delete(a.kid); if (d.src.size === 0) game.dots.delete(j); }
      }
      for (const rd of a.removedDots) {
        game.dots.set(rd.cell, { manual: rd.manual, src: new Set(rd.src) });
      }
    } else if (a.type === 'unking') {
      game.kings.set(a.cell, a.kid);
      for (const j of a.restoredDots) {
        const d = game.dots.get(j);
        if (d) { d.src.add(a.kid); } else { game.dots.set(j, { manual: false, src: new Set([a.kid]) }); }
      }
    }
    renderAll();
    updateUndoBtn();
    updateAria();
    updateErrors();
    saveGame();
    blip(400, 0.06); buzz(6);
  }

  function renderAll() {
    if (!game) return;
    for (let i = 0; i < game.n * game.n; i++) renderCell(i);
  }

  function renderCell(i) {
    const cell = cellEls[i];
    if (!cell) return;
    cell.querySelector('.dot').classList.toggle('on', game.dots.has(i) && !game.kings.has(i));
    cell.querySelector('.king').classList.toggle('on', game.kings.has(i));
  }

  function updateUndoBtn() { $('btn-undo').toggleAttribute('disabled', !game || !game.undo.length || game.done); }

  // ---------- errors ----------
  function conflicts() {
    const n = game.n, out = [];
    const kings = Array.from(game.kings.keys());
    const seen = new Set();
    for (let a = 0; a < kings.length; a++) {
      for (let b = a + 1; b < kings.length; b++) {
        const i = kings[a], j = kings[b];
        const r1 = (i / n) | 0, c1 = i % n, r2 = (j / n) | 0, c2 = j % n;
        let type = null;
        if (r1 === r2) type = 'row' + r1;
        else if (c1 === c2) type = 'col' + c1;
        else if (game.region[i] === game.region[j]) type = 'reg' + game.region[i];
        else if (Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1) type = 'adj';
        if (type && !seen.has(type + ':' + i + ':' + j)) {
          seen.add(type + ':' + i + ':' + j);
          out.push({ type, cells: [i, j] });
        }
      }
    }
    return out;
  }

  function updateErrors() {
    for (const cell of cellEls) cell.classList.remove('err');
    if (!game || !settings.errors) return;
    const cfs = conflicts();
    for (const cf of cfs) {
      for (const i of cf.cells) cellEls[i].classList.add('err');
      if (cf.type.startsWith('row')) {
        const r = +cf.type.slice(3);
        for (let c = 0; c < game.n; c++) cellEls[r * game.n + c].classList.add('err');
      } else if (cf.type.startsWith('col')) {
        const c = +cf.type.slice(3);
        for (let r = 0; r < game.n; r++) cellEls[r * game.n + c].classList.add('err');
      } else if (cf.type.startsWith('reg')) {
        const g = +cf.type.slice(3);
        for (let i = 0; i < game.n * game.n; i++) if (game.region[i] === g) cellEls[i].classList.add('err');
      }
    }
    if (cfs.length) buzz(20);
  }

  // ---------- win ----------
  function checkWin() {
    if (game.kings.size !== game.n) return;
    if (conflicts().length) return;
    game.done = true;
    stopTimer();
    buzz([30, 40, 30]);
    blip(660, 0.12); setTimeout(() => blip(880, 0.14), 110); setTimeout(() => blip(1100, 0.2), 230);
    // stats
    const key = game.n + '-' + game.diff;
    const isNewBest = !(key in stats.best) || game.elapsed < stats.best[key];
    if (isNewBest) stats.best[key] = game.elapsed;
    stats.solved++;
    stats.byDiff[game.diff] = (stats.byDiff[game.diff] || 0) + 1;
    saveStats();
    clearSavedGame();
    showWin(isNewBest);
  }

  function showWin(isNewBest) {
    $('win-sub').textContent = DIFF_META[game.diff].label + ' · ' + game.n + '×' + game.n;
    const facts = $('win-facts');
    facts.innerHTML = '';
    const add = (t, v) => {
      const dt = document.createElement('dt'); dt.textContent = t;
      const dd = document.createElement('dd'); dd.innerHTML = v;
      facts.appendChild(dt); facts.appendChild(dd);
    };
    add('Time', fmtTime(game.elapsed));
    add('Best', (isNewBest ? '<span class="best-badge">★ new best</span>' : fmtTime(stats.best[game.n + '-' + game.diff])));
    add('Seed', game.seed);
    spawnConfetti();
    show('win');
  }

  function spawnConfetti() {
    if (settings.reduceMotion) return;
    const box = $('confetti');
    box.innerHTML = '';
    const colors = ['#E2B0AF', '#9ECED2', '#D8C0A8', '#A8C0A8', '#B8B0D8', '#EAD9A6'];
    for (let k = 0; k < 26; k++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[k % colors.length];
      p.style.setProperty('--dur', (0.9 + Math.random() * 0.9) + 's');
      p.style.setProperty('--delay', (Math.random() * 0.4) + 's');
      p.style.animationDelay = p.style.getPropertyValue('--delay');
      box.appendChild(p);
    }
    setTimeout(() => { box.innerHTML = ''; }, 2200);
  }

  // ---------- timer ----------
  let timerInt = null;
  function startTimerIfNeeded() {
    if (!game || game.done || game.started) return;
    game.started = true;
    game.timerSince = Date.now();
    if (!timerInt) timerInt = setInterval(tickTimer, 500);
  }
  function tickTimer() {
    if (!game || !game.started || game.done) return;
    if (currentScreen === 'game' && !modalOpen()) {
      game.elapsed += Date.now() - game.timerSince;
      game.timerSince = Date.now();
      $('game-timer').textContent = fmtTime(game.elapsed);
      saveGame();
    }
  }
  function pauseTimer() {
    if (game && game.started && !game.done && game.timerSince) {
      game.elapsed += Date.now() - game.timerSince;
      game.timerSince = 0;
    }
    if (timerInt) { clearInterval(timerInt); timerInt = null; }
    saveGame();
  }
  function stopTimer() {
    if (game && game.started && game.timerSince) {
      game.elapsed += Date.now() - game.timerSince;
      game.timerSince = 0;
    }
    if (timerInt) { clearInterval(timerInt); timerInt = null; }
  }
  function resumeTimer() {
    if (!game || game.done || !game.started) return;
    game.timerSince = Date.now();
    if (!timerInt) timerInt = setInterval(tickTimer, 500);
  }
  function modalOpen() {
    return $('menu-veil').classList.contains('show') || $('confirm-veil').classList.contains('show');
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseTimer();
    else if (currentScreen === 'game') resumeTimer();
  });
  window.addEventListener('beforeunload', () => { pauseTimer(); saveGame(); });

  // ---------- persistence ----------
  function saveGame() {
    if (!game || game.done) return;
    const dots = {};
    for (const [i, d] of game.dots) dots[i] = { m: d.manual ? 1 : 0, s: Array.from(d.src) };
    saveJSON('kings.game.v1', {
      seed: game.seed, n: game.n, diff: game.diff,
      kings: Array.from(game.kings.entries()),
      dots, undo: game.undo, nextKingId: game.nextKingId,
      elapsed: game.elapsed, started: game.started
    });
  }
  function clearSavedGame() { store.del('kings.game.v1'); }
  function hasSavedGame() { return !!loadJSON('kings.game.v1', null); }
  function refreshContinue() { $('btn-continue').classList.toggle('hidden', !hasSavedGame()); }

  function restoreGame() {
    const s = loadJSON('kings.game.v1', null);
    if (!s) return false;
    game = {
      seed: s.seed, n: s.n, diff: s.diff,
      region: null, solution: null,
      kings: new Map(s.kings), dots: new Map(), undo: s.undo || [],
      nextKingId: s.nextKingId || (s.kings.length + 1),
      elapsed: s.elapsed || 0, started: s.started, done: false, timerSince: 0
    };
    for (const k in s.dots) game.dots.set(+k, { manual: !!s.dots[k].m, src: new Set(s.dots[k].s) });
    // region comes from deterministic regeneration of the seed
    const p = Engine.generate(s.seed);
    if (p.error) { game = null; clearSavedGame(); return false; }
    game.region = Int16Array.from(p.region);
    game.solution = p.solution;
    buildBoard();
    renderAll();
    updateErrors();
    updateUndoBtn();
    $('game-title').textContent = 'Kings ' + s.n + '·' + DIFF_META[s.diff].label;
    $('game-timer').textContent = fmtTime(game.elapsed);
    hideHint();
    show('game');
    return true;
  }

  // ---------- hints ----------
  let activeHint = null;
  function requestHint() {
    if (!game || game.done) return;
    flushPending();
    const kings = Array.from(game.kings.keys());
    const h = Engine.findHint(game.n, game.region, kings, fullStateForHint());
    if (!h) {
      showHintPanel({ type: 'none', text: 'No deduction found — check your kings against the rules.', tech: '' });
      return;
    }
    activeHint = h;
    showHintPanel(h);
    markHintCells(h);
    buzz(8);
  }

  function fullStateForHint() {
    // cells ruled out by player dots (a dot means "no king here")
    const out = new Set();
    for (const i of game.dots.keys()) out.add(i);
    return out;
  }

  function showHintPanel(h) {
    $('hint-text').textContent = h.text;
    $('hint-tech').textContent = h.techName || '';
    $('hint-apply').toggleAttribute('disabled', h.type !== 'elim' && h.type !== 'place');
    $('hintbar').classList.add('show');
    $('btn-hint').classList.add('on');
  }
  function hideHint() {
    activeHint = null;
    $('hintbar').classList.remove('show');
    $('btn-hint').classList.remove('on');
    for (const cell of cellEls) cell.classList.remove('hint-cause', 'hint-effect');
  }
  function markHintCells(h) {
    for (const cell of cellEls) cell.classList.remove('hint-cause', 'hint-effect');
    for (const i of h.cause || []) cellEls[i] && cellEls[i].classList.add('hint-cause');
    for (const i of h.effect || []) cellEls[i] && cellEls[i].classList.add('hint-effect');
  }

  function applyHint() {
    if (!activeHint || !game || game.done) return;
    const h = activeHint;
    if (h.type === 'elim') {
      const added = [];
      for (const i of h.cells) {
        if (!game.kings.has(i) && !game.dots.has(i)) { game.dots.set(i, { manual: true, src: new Set() }); added.push(i); }
      }
      pushUndo({ type: 'dot-multi', cells: added });
      for (const i of added) renderCell(i);
    } else if (h.type === 'place') {
      placeKing(h.cell);
    }
    hideHint();
    updateAria();
    saveGame();
  }

  // ---------- generation flow ----------
  let genSession = null, genTimer = null;
  let worker = null, workerBusy = false;
  let pendingRequest = null;

  function getWorker() {
    if (worker) return worker;
    try {
      const src = document.getElementById('engine-src').textContent +
        ';self.onmessage=function(e){var r=KingsEngine.generate(e.data.seed);postMessage({id:e.data.id,res:r});};';
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = (e) => {
        workerBusy = false;
        if (pendingRequest && e.data.id === pendingRequest.id) {
          const res = e.data.res;
          const cb = pendingRequest.callback;
          pendingRequest = null;
          cb(res);
        }
      };
      worker.onerror = () => { worker = null; workerBusy = false; };
      return worker;
    } catch (e) { return null; }
  }

  function generatePuzzle(seed, callback) {
    $('load-text').textContent = 'Weaving regions…';
    show('loading');
    const w = getWorker();
    const id = Math.random().toString(36).slice(2);
    if (w) {
      pendingRequest = { id, seed, callback };
      workerBusy = true;
      w.postMessage({ id, seed });
    } else {
      // chunked main-thread fallback
      genSession = Engine.createSession(seed);
      const step = () => {
        if (!genSession) return;
        const r = Engine.runSession(genSession, 30);
        if (r.done) { genSession = null; callback(r.puzzle); }
        else genTimer = setTimeout(step, 0);
      };
      step();
    }
  }

  function cancelGeneration() {
    if (pendingRequest) { pendingRequest = null; workerBusy = false; }
    if (genSession) { genSession = null; clearTimeout(genTimer); }
    show('setup');
  }

  function startFromSetup(customSeed) {
    let seed = customSeed || null;
    let rollsLeft = 3;
    const attempt = () => {
      const s = seed || (setup.n + '-' + setup.diff + '-' + randomSeedNum());
      generatePuzzle(s, (res) => {
        if (res && !res.error) { newGame(res); return; }
        if (!seed && rollsLeft-- > 0) { attempt(); return; }
        show('setup');
        $('dim-reason').textContent = 'Could not generate that puzzle — try another seed.';
      });
    };
    attempt();
  }

  // ---------- stats screen ----------
  function renderStats() {
    const body = $('stats-body');
    body.innerHTML = '';
    const solvedCard = document.createElement('div');
    solvedCard.className = 'stat-card';
    solvedCard.innerHTML = '<h3>Total</h3>' +
      '<div class="stat-line"><span>Puzzles solved</span><b>' + stats.solved + '</b></div>' +
      ['E', 'M', 'H', 'X'].map(d => '<div class="stat-line"><span>' + DIFF_META[d].label + '</span><b>' + (stats.byDiff[d] || 0) + '</b></div>').join('');
    body.appendChild(solvedCard);
    const best = stats.best || {};
    const keys = Object.keys(best).sort((a, b) => {
      const [na, da] = a.split('-'), [nb, db] = b.split('-');
      return (+na - +nb) || da.localeCompare(db);
    });
    if (keys.length) {
      const card = document.createElement('div');
      card.className = 'stat-card';
      card.innerHTML = '<h3>Best times</h3>' + keys.map(k => {
        const [n, d] = k.split('-');
        return '<div class="stat-line"><span>' + n + '×' + n + ' ' + DIFF_META[d].label + '</span><b>' + fmtTime(best[k]) + '</b></div>';
      }).join('');
      body.appendChild(card);
    } else {
      const card = document.createElement('div');
      card.className = 'stat-card';
      card.textContent = 'Solve a puzzle to set your first best time.';
      body.appendChild(card);
    }
  }

  // ---------- wiring ----------
  function renderThemeButtons() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const sun = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.4"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19"/></svg>';
    const moon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.4 14.2A8.3 8.3 0 0 1 9.8 3.6a8.3 8.3 0 1 0 10.6 10.6z"/></svg>';
    const html = isDark ? sun : moon;
    for (const id of ['home-theme', 'setup-theme', 'game-theme']) {
      const el = $(id);
      if (el) el.innerHTML = html;
    }
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    settings.theme = cur === 'dark' ? 'light' : 'dark';
    saveSettings();
    applyTheme();
  }

  function bindToggle(id, key, after) {
    const el = $(id);
    el.classList.toggle('on', !!settings[key]);
    el.setAttribute('aria-checked', settings[key] ? 'true' : 'false');
    el.addEventListener('click', () => {
      settings[key] = !settings[key];
      el.classList.toggle('on', settings[key]);
      el.setAttribute('aria-checked', settings[key] ? 'true' : 'false');
      saveSettings();
      if (after) after();
    });
  }

  function bind() {
    $('home-theme').addEventListener('click', toggleTheme);
    $('setup-theme').addEventListener('click', toggleTheme);
    $('game-theme').addEventListener('click', toggleTheme);
    $('btn-play').addEventListener('click', () => { show('setup'); renderSetup(); });
    $('btn-continue').addEventListener('click', () => { if (!restoreGame()) refreshContinue(); });
    $('btn-stats').addEventListener('click', () => { renderStats(); show('stats'); });
    $('btn-settings').addEventListener('click', () => show('settings'));
    $('setup-back').addEventListener('click', () => show('home'));
    $('stats-back').addEventListener('click', () => show('home'));
    $('settings-back').addEventListener('click', () => {
      if (game && !game.done && hasSavedGame()) { show('game'); resumeTimer(); }
      else show('home');
    });
    $('stats-clear').addEventListener('click', () => confirmDialog('Clear stats?', 'Best times and solve counts will be erased.', () => {
      stats.best = {}; stats.solved = 0; stats.byDiff = { E: 0, M: 0, H: 0, X: 0 };
      saveStats(); renderStats();
    }));
    $('btn-random-seed').addEventListener('click', () => { $('seed-input').value = ''; $('seed-input').placeholder = 'random: ' + setup.n + '-' + setup.diff + '-' + randomSeedNum(); });
    $('setup-start').addEventListener('click', () => {
      const raw = $('seed-input').value.trim();
      if (raw) {
        const p = Engine.parseSeed(raw);
        if (!p) { $('dim-reason').textContent = 'Seed format is SIZE-DIFFICULTY-NUMBER, e.g. 8-H-48213.'; return; }
        setup.n = p.n; setup.diff = p.diff;
        startFromSetup(raw.toUpperCase());
      } else startFromSetup(null);
    });
    $('load-cancel').addEventListener('click', cancelGeneration);

    $('game-menu').addEventListener('click', () => { pauseTimer(); $('menu-veil').classList.add('show'); });
    $('menu-resume').addEventListener('click', () => { $('menu-veil').classList.remove('show'); resumeTimer(); });
    $('menu-stats').addEventListener('click', () => { $('menu-veil').classList.remove('show'); renderStats(); show('stats'); });
    $('menu-settings').addEventListener('click', () => { $('menu-veil').classList.remove('show'); show('settings'); });
    $('menu-quit').addEventListener('click', () => {
      confirmDialog('Quit this puzzle?', 'Progress is saved. You can continue later.', () => {
        $('menu-veil').classList.remove('show');
        saveGame();
        show('home');
      }, () => { /* stay */ });
    });

    $('btn-undo').addEventListener('click', undo);
    $('btn-hint').addEventListener('click', requestHint);
    $('hint-apply').addEventListener('click', applyHint);
    $('hint-dismiss').addEventListener('click', hideHint);
    $('btn-reset').addEventListener('click', () => {
      confirmDialog('Reset the board?', 'All kings and dots will be cleared and the timer restarts.', () => {
        game.kings.clear(); game.dots.clear(); game.undo = [];
        game.elapsed = 0; game.started = false; game.done = false; game.nextKingId = 1;
        stopTimerSoft();
        $('game-timer').textContent = '0:00';
        renderAll(); updateUndoBtn(); updateErrors(); updateAria(); hideHint(); saveGame();
      });
    });

    $('win-replay').addEventListener('click', () => startFromSetup(game.seed));
    $('win-new').addEventListener('click', () => { show('setup'); renderSetup(); });
    $('win-home').addEventListener('click', () => show('home'));

    bindToggle('set-errors', 'errors', updateErrors);
    bindToggle('set-autodots', 'autoDots');
    bindToggle('set-cb', 'colorblind');
    bindToggle('set-haptics', 'haptics');
    bindToggle('set-sound', 'sound');
    bindToggle('set-rm', 'reduceMotion');
    const seg = $('theme-seg');
    function renderSeg() {
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.v === settings.theme));
    }
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      settings.theme = b.dataset.v;
      saveSettings(); applyTheme(); renderSeg();
    });
    renderSeg();

    // prevent double-tap zoom / gestures on the board
    document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  let confirmCb = null, confirmCancelCb = null;
  function confirmDialog(title, msg, onOk, onCancel) {
    pauseTimer();
    $('confirm-title').textContent = title;
    $('confirm-msg').textContent = msg;
    confirmCb = onOk; confirmCancelCb = onCancel;
    $('confirm-veil').classList.add('show');
  }
  function stopTimerSoft() { if (timerInt) { clearInterval(timerInt); timerInt = null; } }

  // ---------- boot ----------
  bind();
  applyTheme();
  renderThemeButtons();
  refreshContinue();
  show('home');

  // register service worker only on https or localhost
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline play unavailable */ });
    });
  }
})();
