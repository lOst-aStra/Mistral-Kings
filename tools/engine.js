/* Kings puzzle engine: seeded generator, exact solution counter,
   technique-ladder solver (T1..T7), grader and hint engine.
   Pure functions, no DOM. Runs in Node (tests) and in the app/worker. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.KingsEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------- PRNG ----------------
  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return h >>> 0;
    };
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeRng(seedStr) { return mulberry32(xmur3(seedStr)()); }

  const DIFFS = ['E', 'M', 'H', 'X'];
  const DIFF_NAMES = { E: 'Easy', M: 'Medium', H: 'Hard', X: 'Hell' };
  function parseSeed(seed) {
    const m = /^([5-9]|1[0-2])-([EMHX])-([0-9]+)$/i.exec(String(seed).trim());
    if (!m) return null;
    return { n: +m[1], diff: m[2].toUpperCase(), num: m[3] };
  }
  function makeSeed(n, diff, num) { return n + '-' + diff + '-' + num; }

  // ---------------- helpers ----------------
  function neighbors(r, c, n, out) {
    out.length = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
      }
    }
    return out;
  }

  // ---------------- exact solution counter (used by generator + tests) ----
  function countSolutions(n, region, limit) {
    limit = limit || 2;
    const size = n * n;
    // maxRow[g]: last row containing region g, for pruning
    const maxRow = new Int8Array(n).fill(-1);
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (r > maxRow[region[r * n + c]]) maxRow[region[r * n + c]] = r;
    let count = 0;
    const cols = new Int8Array(n).fill(-1);
    function dfs(r, usedCols, usedRegions) {
      if (count >= limit) return;
      if (r === n) { count++; return; }
      // every unused region must still have cells in remaining rows
      for (let g = 0; g < n; g++) {
        if (!(usedRegions & (1 << g)) && maxRow[g] < r) return;
      }
      const prev = r > 0 ? cols[r - 1] : -1;
      for (let c = 0; c < n; c++) {
        if (usedCols & (1 << c)) continue;
        if (prev >= 0 && (prev === c || prev === c - 1 || prev === c + 1)) continue;
        const g = region[r * n + c];
        if (usedRegions & (1 << g)) continue;
        cols[r] = c;
        dfs(r + 1, usedCols | (1 << c), usedRegions | (1 << g));
        if (count >= limit) { cols[r] = -1; return; }
      }
      cols[r] = -1;
    }
    dfs(0, 0, 0);
    return count;
  }

  // Like countSolutions but returns up to `limit` distinct solutions as Int8Array
  // column lists (empty array when none).
  function findSolutions(n, region, limit) {
    limit = limit || 2;
    const size = n * n;
    const maxRow = new Int8Array(n).fill(-1);
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (r > maxRow[region[r * n + c]]) maxRow[region[r * n + c]] = r;
    const out = [];
    const cols = new Int8Array(n).fill(-1);
    function dfs(r, usedCols, usedRegions) {
      if (out.length >= limit) return;
      if (r === n) { out.push(Int8Array.from(cols)); return; }
      for (let g = 0; g < n; g++) {
        if (!(usedRegions & (1 << g)) && maxRow[g] < r) return;
      }
      const prev = r > 0 ? cols[r - 1] : -1;
      for (let c = 0; c < n; c++) {
        if (usedCols & (1 << c)) continue;
        if (prev >= 0 && (prev === c || prev === c - 1 || prev === c + 1)) continue;
        const g = region[r * n + c];
        if (usedRegions & (1 << g)) continue;
        cols[r] = c;
        dfs(r + 1, usedCols | (1 << c), usedRegions | (1 << g));
        if (out.length >= limit) { cols[r] = -1; return; }
      }
      cols[r] = -1;
    }
    dfs(0, 0, 0);
    return out;
  }

  // Uniqueness repair: find an alternative solution and move one of its king
  // cells into a neighbouring region. That cell is the alternative's only king
  // for its region, so the alternative dies; the intended placement is untouched
  // because its king cells are never moved. A move can also make the cell
  // eligible for its new region, so each round greedily picks the candidate
  // move that minimises the resulting solution count.
  function carveToUnique(n, kings, region, counts, rng, maxEdits) {
    const total = n * n;
    let edits = 0;
    for (;;) {
      const sols = findSolutions(n, region, 2);
      if (sols.length < 2) return { ok: true, edits };
      if (edits >= maxEdits) return { ok: false, edits };
      // always target the found solution that is not the intended placement
      const alt = sameCols(sols[0], kings) ? sols[1] : sols[0];
      const isAltKing = new Uint8Array(total);
      for (let r = 0; r < n; r++) isAltKing[r * n + alt[r]] = 1;
      for (let r = 0; r < n; r++) isAltKing[r * n + kings[r]] = 0;
      const cands = [];
      for (let i = 0; i < total; i++) if (isAltKing[i]) cands.push(i);
      for (let i = cands.length - 1; i > 0; i--) {
        const j = (rng() * (i + 1)) | 0;
        const t = cands[i]; cands[i] = cands[j]; cands[j] = t;
      }
      let moved = false;
      for (let ci = 0; ci < cands.length && !moved; ci++) {
        const cell = cands[ci];
        const g = region[cell];
        const r = (cell / n) | 0, c = cell % n;
        const nbrs = [];
        if (r > 0) nbrs.push(cell - n);
        if (r < n - 1) nbrs.push(cell + n);
        if (c > 0) nbrs.push(cell - 1);
        if (c < n - 1) nbrs.push(cell + 1);
        for (let i = nbrs.length - 1; i > 0; i--) {
          const j = (rng() * (i + 1)) | 0;
          const t = nbrs[i]; nbrs[i] = nbrs[j]; nbrs[j] = t;
        }
        for (let k = 0; k < nbrs.length; k++) {
          const h = region[nbrs[k]];
          if (h === g) continue;
          region[cell] = h;
          counts[g]--; counts[h]++;
          if (isConnected(n, region, g)) { moved = true; break; }
          region[cell] = g;
          counts[g]++; counts[h]--;
        }
      }
      if (!moved) return { ok: false, edits };
      edits++;
    }
  }

  function sameCols(a, b) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // ---------------- technique-ladder solver ----------------
  // state: cand Uint8Array(n*n) 0/1, placed Uint8Array, kingRegionCounts
  function newSolverState(n, region) {
    const st = {
      n, region,
      cand: new Uint8Array(n * n).fill(1),
      placed: new Uint8Array(n * n),
      placedCount: 0,
      rowCand: new Int8Array(n), colCand: new Int8Array(n), regCand: new Int8Array(n),
      rowPlaced: new Uint8Array(n), colPlaced: new Uint8Array(n), regPlaced: new Uint8Array(n),
      hardest: 0,
      counts: { T1: 0, T2: 0, T3: 0, T4: 0, T5: 0, T6: 0, T7: 0 },
      maxDepth: 0
    };
    rebuildCounts(st);
    return st;
  }
  function rebuildCounts(s) {
    const { n, cand, placed, region } = s;
    s.rowCand.fill(0); s.colCand.fill(0); s.regCand.fill(0);
    s.rowPlaced.fill(0); s.colPlaced.fill(0); s.regPlaced.fill(0);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c, g = region[i];
      if (placed[i]) { s.rowPlaced[r]++; s.colPlaced[c]++; s.regPlaced[g]++; }
      else if (cand[i]) { s.rowCand[r]++; s.colCand[c]++; s.regCand[g]++; }
    }
  }
  function nbBuf() { return []; }
  function place(s, i, tmp) {
    // returns false on contradiction; applies T2 propagation
    const { n, cand, placed, region } = s;
    if (placed[i]) return true;
    if (!cand[i]) return false;
    const r = (i / n) | 0, c = i % n, g = region[i];
    placed[i] = 1; cand[i] = 0; s.placedCount++;
    s.rowPlaced[r]++; s.colPlaced[c]++; s.regPlaced[g]++;
    s.rowCand[r]--; s.colCand[c]--; s.regCand[g]--;
    if (s.rowCand[r] < 0 || s.colCand[c] < 0 || s.regCand[g] < 0) return false;
    // eliminate row, col, region, neighbors (T2)
    for (let k = 0; k < n; k++) {
      if (elimCell(s, r * n + k, tmp) === false) return false;
      if (elimCell(s, k * n + c, tmp) === false) return false;
    }
    neighbors(r, c, n, tmp);
    for (let k = 0; k < tmp.length; k++) if (elimCell(s, tmp[k], tmp2(s)) === false) return false;
    return true;
  }
  function tmp2(s) { return s._tmp2 || (s._tmp2 = []); }
  function elimCell(s, i, tmp) {
    if (s.placed[i] || !s.cand[i]) return true;
    const { n } = s, r = (i / n) | 0, c = i % n, g = s.region[i];
    s.cand[i] = 0;
    s.rowCand[r]--; s.colCand[c]--; s.regCand[g]--;
    if (s.rowCand[r] < 0 || s.colCand[c] < 0 || s.regCand[g] < 0) return false;
    return true;
  }
  function elimList(s, list, tmp) {
    for (let k = 0; k < list.length; k++) if (elimCell(s, list[k], tmp) === false) return false;
    return true;
  }

  // T1: a unit with exactly one candidate -> place it. Returns index or -1.
  function findT1(s) {
    const { n } = s;
    for (let r = 0; r < n; r++) if (!s.rowPlaced[r] && s.rowCand[r] === 1) {
      for (let c = 0; c < n; c++) { const i = r * n + c; if (s.cand[i]) return i; }
    }
    for (let c = 0; c < n; c++) if (!s.colPlaced[c] && s.colCand[c] === 1) {
      for (let r = 0; r < n; r++) { const i = r * n + c; if (s.cand[i]) return i; }
    }
    for (let g = 0; g < n; g++) if (!s.regPlaced[g] && s.regCand[g] === 1) {
      for (let i = 0; i < n * n; i++) if (s.region[i] === g && s.cand[i]) return i;
    }
    return -1;
  }

  // T3: region confined to one line -> remove rest of that line. Returns step or null.
  function findT3(s, steps) {
    const { n, region } = s;
    for (let g = 0; g < n; g++) {
      if (s.regPlaced[g] || s.regCand[g] === 0) continue;
      let minR = 9, maxR = -1, minC = 9, maxC = -1;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (region[i] === g && s.cand[i]) {
          if (r < minR) minR = r; if (r > maxR) maxR = r;
          if (c < minC) minC = c; if (c > maxC) maxC = c;
        }
      }
      if (minR === maxR) {
        const r = minR, list = [];
        for (let c = 0; c < n; c++) { const i = r * n + c; if (s.cand[i] && region[i] !== g && !s.placed[i]) list.push(i); }
        if (list.length) steps.push({ tech: 3, kind: 'elim', cells: list, cause: regionCells(s, g, true), line: { type: 'row', idx: r }, regionG: g });
      }
      if (minC === maxC) {
        const c = minC, list = [];
        for (let r = 0; r < n; r++) { const i = r * n + c; if (s.cand[i] && region[i] !== g && !s.placed[i]) list.push(i); }
        if (list.length) steps.push({ tech: 3, kind: 'elim', cells: list, cause: regionCells(s, g, true), line: { type: 'col', idx: c }, regionG: g });
      }
    }
    return steps.length > 0;
  }
  function regionCells(s, g, candidatesOnly) {
    const out = [];
    for (let i = 0; i < s.n * s.n; i++)
      if (s.region[i] === g && (!candidatesOnly || s.cand[i])) out.push(i);
    return out;
  }

  // T4: line confined to one region -> remove rest of region. Returns step or null.
  function findT4(s, steps) {
    const { n, region } = s;
    for (let r = 0; r < n; r++) {
      if (s.rowPlaced[r] || s.rowCand[r] === 0) continue;
      let g0 = -1, same = true;
      for (let c = 0; c < n && same; c++) { const i = r * n + c; if (s.cand[i]) { const g = region[i]; if (g0 === -1) g0 = g; else if (g !== g0) same = false; } }
      if (same && g0 >= 0) {
        const list = [];
        for (let i = 0; i < n * n; i++) if (s.cand[i] && region[i] === g0 && ((i / n) | 0) !== r) list.push(i);
        if (list.length) steps.push({ tech: 4, kind: 'elim', cells: list, cause: lineCells(s, 'row', r, true), line: { type: 'row', idx: r }, regionG: g0 });
      }
    }
    for (let c = 0; c < n; c++) {
      if (s.colPlaced[c] || s.colCand[c] === 0) continue;
      let g0 = -1, same = true;
      for (let r = 0; r < n && same; r++) { const i = r * n + c; if (s.cand[i]) { const g = region[i]; if (g0 === -1) g0 = g; else if (g !== g0) same = false; } }
      if (same && g0 >= 0) {
        const list = [];
        for (let i = 0; i < n * n; i++) if (s.cand[i] && region[i] === g0 && (i % n) !== c) list.push(i);
        if (list.length) steps.push({ tech: 4, kind: 'elim', cells: list, cause: lineCells(s, 'col', c, true), line: { type: 'col', idx: c }, regionG: g0 });
      }
    }
    return steps.length > 0;
  }
  function lineCells(s, type, idx, candidatesOnly) {
    const out = [], { n } = s;
    for (let k = 0; k < n; k++) {
      const i = type === 'row' ? idx * n + k : k * n + idx;
      if (!candidatesOnly || s.cand[i]) out.push(i);
    }
    return out;
  }

  // T5: Hall confinement, k=2..maxK. k regions within k lines (rows or cols),
  // or k lines within k regions -> eliminate the rest.
  function findT5(s, steps, maxK) {
    maxK = maxK || 3;
    const { n, region } = s;
    // regions -> lines
    for (let k = 2; k <= maxK; k++) {
      const lineSets = new Map();
      for (let g = 0; g < n; g++) {
        if (s.regPlaced[g] || s.regCand[g] === 0) continue;
        let rowMask = 0, colMask = 0;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const i = r * n + c;
          if (region[i] === g && s.cand[i]) { rowMask |= 1 << r; colMask |= 1 << c; }
        }
        const pop = popcount(rowMask);
        if (pop >= 1 && pop <= k) {
          const key = 'R' + rowMask;
          if (!lineSets.has(key)) lineSets.set(key, []);
          lineSets.get(key).push({ g, rowMask, colMask });
        }
        const popC = popcount(colMask);
        if (popC >= 1 && popC <= k) {
          const key = 'C' + colMask;
          if (!lineSets.has(key)) lineSets.set(key, []);
          lineSets.get(key).push({ g, rowMask, colMask });
        }
      }
      for (const [key, arr] of lineSets) {
        if (arr.length !== k) continue;
        const mask = +key.slice(1);
        if (popcount(mask) !== k) continue;
        const dir = key[0] === 'R' ? 'rows' : 'cols';
        const list = [];
        for (let r = 0; r < n; r++) {
          if (dir === 'rows' && !(mask & (1 << r))) continue;
          for (let c = 0; c < n; c++) {
            if (dir === 'cols' && !(mask & (1 << c))) continue;
            const i = r * n + c, g = region[i];
            if (s.cand[i] && !s.placed[i] && !arr.some(a => a.g === g)) list.push(i);
          }
        }
        if (list.length) steps.push({ tech: 5, kind: 'elim', cells: list, cause: unionCause(s, arr), lines: mask, k, dir });
      }
    }
    // lines -> regions (dual). Rows and cols must be grouped separately:
    // parallel lines have distinct kings; a row and a col can share one king
    // at their intersection, so mixing types breaks the Hall argument.
    for (let k = 2; k <= maxK; k++) {
      const regSetsR = new Map(), regSetsC = new Map();
      for (let r = 0; r < n; r++) {
        if (s.rowPlaced[r] || s.rowCand[r] === 0) continue;
        let gMask = 0;
        for (let c = 0; c < n; c++) { const i = r * n + c; if (s.cand[i]) gMask |= 1 << region[i]; }
        if (popcount(gMask) <= k) {
          const key = 'G' + gMask;
          if (!regSetsR.has(key)) regSetsR.set(key, []);
          regSetsR.get(key).push({ line: 'row', idx: r });
        }
      }
      for (let c = 0; c < n; c++) {
        if (s.colPlaced[c] || s.colCand[c] === 0) continue;
        let gMask = 0;
        for (let r = 0; r < n; r++) { const i = r * n + c; if (s.cand[i]) gMask |= 1 << region[i]; }
        if (popcount(gMask) <= k) {
          const key = 'G' + gMask;
          if (!regSetsC.has(key)) regSetsC.set(key, []);
          regSetsC.get(key).push({ line: 'col', idx: c });
        }
      }
      for (const [map, lineType] of [[regSetsR, 'row'], [regSetsC, 'col']]) {
        for (const [key, arr] of map) {
          const gMask = +key.slice(1);
          if (popcount(gMask) !== k || arr.length !== k) continue;
          const list = [];
          for (let g = 0; g < n; g++) {
            if (!(gMask & (1 << g))) continue;
            for (let i = 0; i < n * n; i++) {
              if (region[i] !== g || !s.cand[i] || s.placed[i]) continue;
              const r = (i / n) | 0, c = i % n;
              const inConf = arr.some(a => a.idx === (lineType === 'row' ? r : c));
              if (!inConf) list.push(i);
            }
          }
          if (list.length) steps.push({ tech: 5, kind: 'elim', cells: list, cause: arr.map(a => lineCells(s, lineType, a.idx, true)).flat(), lines: gMask, k, dir: 'regions' + lineType });
        }
      }
    }
    return steps.length > 0;
  }
  function popcount(x) { let c = 0; while (x) { x &= x - 1; c++; } return c; }
  function unionCause(s, arr) {
    // arr entries may be {g} or {lineCells:{line,idx}}; produce list of cell indices for highlighting
    const out = [], seen = new Set();
    for (const a of arr) {
      if (a.g !== undefined && a.regionCells === undefined && typeof a.g === 'number' && a.g >= 0 && a.colMask === undefined && a.rowMask !== undefined) {
        for (const i of regionCells(s, a.g, true)) if (!seen.has(i)) { seen.add(i); out.push(i); }
      } else if (a.g !== undefined && a.g >= 0 && a.rowMask !== undefined && a.colMask !== undefined) {
        for (const i of regionCells(s, a.g, true)) if (!seen.has(i)) { seen.add(i); out.push(i); }
      } else if (a.lineCells) {
        for (const i of lineCells(s, a.lineCells.line, a.lineCells.idx, true)) if (!seen.has(i)) { seen.add(i); out.push(i); }
      }
    }
    return out;
  }

  // T6: one-step contradiction. Simulate placing at i; if any unit that is NOT
  // satisfied by that placement ends up with zero candidates -> eliminate i.
  function findT6(s, steps) {
    const { n, cand, placed, region } = s;
    const tmp = [];
    const simCand = new Uint8Array(n * n);
    const rc = new Int16Array(n), cc = new Int16Array(n), gc = new Int16Array(n);
    for (let i = 0; i < n * n; i++) {
      if (!cand[i] || placed[i]) continue;
      const r = (i / n) | 0, c = i % n, g = region[i];
      simCand.set(cand);
      simCand[i] = 0;
      rc.set(s.rowCand); cc.set(s.colCand); gc.set(s.regCand);
      const doElim = (j) => {
        if (!simCand[j] || placed[j]) return;
        simCand[j] = 0;
        const jr = (j / n) | 0, jc = j % n, jg = region[j];
        rc[jr]--; cc[jc]--; gc[jg]--;
      };
      for (let k = 0; k < n; k++) { doElim(r * n + k); doElim(k * n + c); }
      neighbors(r, c, n, tmp);
      for (let k = 0; k < tmp.length; k++) doElim(tmp[k]);
      let empty = null;
      for (let u = 0; u < n && !empty; u++) {
        if (u !== r && !s.rowPlaced[u] && rc[u] === 0) empty = { type: 'row', idx: u };
        else if (u !== c && !s.colPlaced[u] && cc[u] === 0) empty = { type: 'col', idx: u };
        else if (u !== g && !s.regPlaced[u] && gc[u] === 0) empty = { type: 'region', idx: u };
      }
      if (empty) {
        const cause = empty.type === 'row' ? lineCells(s, 'row', empty.idx, true)
          : empty.type === 'col' ? lineCells(s, 'col', empty.idx, true)
          : regionCells(s, empty.idx, true);
        steps.push({ tech: 6, kind: 'elim', cells: [i], cause, empty });
      }
    }
    return steps.length > 0;
  }

  // An unsatisfied unit with zero candidates means the state is contradictory.
  function emptyUnit(s) {
    const { n } = s;
    for (let u = 0; u < n; u++) {
      if (!s.rowPlaced[u] && s.rowCand[u] === 0) return { type: 'row', idx: u };
      if (!s.colPlaced[u] && s.colCand[u] === 0) return { type: 'col', idx: u };
      if (!s.regPlaced[u] && s.regCand[u] === 0) return { type: 'region', idx: u };
    }
    return null;
  }

  // T7: bounded assumption chain. Assume king at i, propagate T1..T6; contradiction -> eliminate i.
  function findT7(s, steps, maxNodes) {
    const { n, cand, placed } = s;
    let budget = maxNodes || 64;
    for (let i = 0; i < n * n && budget > 0; i++) {
      if (!cand[i] || placed[i]) continue;
      budget--;
      const copy = cloneState(s);
      let depth = 0, contradiction = false;
      if (!place(copy, i, []) || emptyUnit(copy)) contradiction = true;
      else {
        for (;;) {
          if (emptyUnit(copy)) { contradiction = true; break; }
          const t1 = findT1(copy);
          if (t1 >= 0) {
            if (!place(copy, t1, []) || emptyUnit(copy)) { contradiction = true; break; }
            depth++;
            continue;
          }
          const st = [];
          if (findT3(copy, st)) { if (!applyElims(copy, st[0])) { contradiction = true; break; } continue; }
          if (findT4(copy, st)) { if (!applyElims(copy, st[0])) { contradiction = true; break; } continue; }
          if (findT5(copy, st, 3)) { if (!applyElims(copy, st[0])) { contradiction = true; break; } continue; }
          if (findT6(copy, st)) { if (!applyElims(copy, st[0])) { contradiction = true; break; } continue; }
          break;
        }
      }
      if (contradiction) {
        if (depth > s.maxDepth) s.maxDepth = depth;
        steps.push({ tech: 7, kind: 'elim', cells: [i], cause: assumptionCause(s, i), depth });
        if (steps.length >= 4) break;
      }
    }
    return steps.length > 0;
  }
  function assumptionCause(s, i) {
    const { n } = s, r = (i / n) | 0, c = i % n;
    const out = [i];
    for (let k = 0; k < n; k++) { out.push(r * n + k); out.push(k * n + c); }
    return out;
  }
  function cloneState(s) {
    return {
      n: s.n, region: s.region,
      cand: s.cand.slice(), placed: s.placed.slice(), placedCount: s.placedCount,
      rowCand: s.rowCand.slice(), colCand: s.colCand.slice(), regCand: s.regCand.slice(),
      rowPlaced: s.rowPlaced.slice(), colPlaced: s.colPlaced.slice(), regPlaced: s.regPlaced.slice(),
      hardest: 0, counts: { T1: 0, T2: 0, T3: 0, T4: 0, T5: 0, T6: 0, T7: 0 }, maxDepth: 0
    };
  }
  function applyElims(s, step) { return elimList(s, step.cells, []); }

  // Main ladder loop. Returns {solved, hardest, counts, maxDepth, stuck}
  function runLadder(n, region, opts) {
    opts = opts || {};
    const s = newSolverState(n, region);
    const stopAt = opts.stopAt || 7;
    let guard = n * n * 4 + 100;
    while (s.placedCount < n && guard-- > 0) {
      const i = findT1(s);
      if (i >= 0) {
        s.counts.T1++;
        if (s.hardest < 1) s.hardest = 1;
        if (!place(s, i, [])) return { solved: false, stuck: true, state: s };
        continue;
      }
      let st = [];
      if (stopAt >= 3 && findT3(s, st)) { s.counts.T3++; if (s.hardest < 3) s.hardest = 3; if (!applyElims(s, st[0])) return { solved: false, stuck: true, state: s }; continue; }
      st = [];
      if (stopAt >= 4 && findT4(s, st)) { s.counts.T4++; if (s.hardest < 4) s.hardest = 4; if (!applyElims(s, st[0])) return { solved: false, stuck: true, state: s }; continue; }
      st = [];
      if (stopAt >= 5 && findT5(s, st, opts.maxHallK || 3)) { s.counts.T5++; if (s.hardest < 5) s.hardest = 5; if (!applyElims(s, st[0])) return { solved: false, stuck: true, state: s }; continue; }
      st = [];
      if (stopAt >= 6 && findT6(s, st)) { s.counts.T6++; if (s.hardest < 6) s.hardest = 6; if (!applyElims(s, st[0])) return { solved: false, stuck: true, state: s }; continue; }
      st = [];
      if (stopAt >= 7 && findT7(s, st, opts.t7Budget || 64)) {
        s.counts.T7++;
        if (s.hardest < 7) s.hardest = 7;
        if (!applyElims(s, st[0])) return { solved: false, stuck: true, state: s };
        continue;
      }
      break;
    }
    return { solved: s.placedCount === n, stuck: s.placedCount < n, state: s };
  }

  // Difficulty band check
  function gradeMatches(grade, diff) {
    const h = grade.hardest, c = grade.counts;
    switch (diff) {
      case 'E': return h <= 3 && c.T3 <= 2;
      case 'M': return h <= 4 && (c.T3 + c.T4) >= 1;
      case 'H': return h <= 6 && (c.T5 + c.T6) >= 1;
      case 'X': return c.T7 >= 2 || grade.maxDepth >= 3;
      default: return false;
    }
  }

  // ---------------- generator ----------------
  function randomKingPlacement(n, rng) {
    const cols = new Int8Array(n).fill(-1), used = new Uint8Array(n);
    const order = new Int8Array(n);
    function bt(r) {
      if (r === n) return true;
      for (let k = 0; k < n; k++) order[k] = k;
      for (let k = n - 1; k > 0; k--) { const j = (rng() * (k + 1)) | 0; const t = order[k]; order[k] = order[j]; order[j] = t; }
      for (let k = 0; k < n; k++) {
        const c = order[k];
        if (used[c]) continue;
        if (r > 0 && Math.abs(cols[r - 1] - c) < 2) continue;
        cols[r] = c; used[c] = 1;
        if (bt(r + 1)) return true;
        used[c] = 0; cols[r] = -1;
      }
      return false;
    }
    return bt(0) ? cols : null;
  }

  function growRegions(n, kings, rng, variance, lineBias) {
    // targets around avg size n with variance
    const total = n * n;
    const targets = new Int16Array(n);
    let sum = 0;
    const minT = Math.max(3, Math.round(n * 0.55));
    const maxT = Math.round(n * 1.7);
    for (let g = 0; g < n; g++) {
      let t = Math.round(n * (1 + variance * (2 * rng() - 1)));
      if (t < minT) t = minT;
      if (t > maxT) t = maxT;
      targets[g] = t; sum += t;
    }
    // adjust to total
    let g = 0;
    while (sum !== total) {
      if (sum < total) { if (targets[g] < maxT) { targets[g]++; sum++; } }
      else if (targets[g] > minT) { targets[g]--; sum--; }
      g = (g + 1) % n;
    }
    const region = new Int16Array(total).fill(-1);
    const frontiers = [];
    for (let g2 = 0; g2 < n; g2++) { const kc = g2 * n + kings[g2]; frontiers.push([kc]); region[kc] = g2; }
    const counts = new Int16Array(n).fill(1);
    const scratch = [];
    let guard = total * 40;
    for (;;) {
      let wsum = 0;
      const w = new Float64Array(n);
      for (let g2 = 0; g2 < n; g2++) {
        if (!frontiers[g2].length) { w[g2] = 0; continue; }
        const need = targets[g2] - counts[g2];
        w[g2] = need > 0 ? need : 1;
        wsum += w[g2];
      }
      if (wsum === 0 || guard-- <= 0) break;
      let x = rng() * wsum, pick = n - 1;
      for (let g2 = 0; g2 < n; g2++) { x -= w[g2]; if (x <= 0) { pick = g2; break; } }
      const f = frontiers[pick];
      const idx = (rng() * f.length) | 0;
      const cell = f[idx];
      f[idx] = f[f.length - 1]; f.pop();
      const r = (cell / n) | 0, c = cell % n;
      neighbors(r, c, n, scratch);
      const claimable = [];
      for (let k = 0; k < scratch.length; k++) if (region[scratch[k]] === -1) claimable.push(scratch[k]);
      if (!claimable.length) continue;
      let j;
      if (lineBias > 0 && rng() < lineBias) {
        const qr = [], qc = [];
        for (let k = 0; k < claimable.length; k++) {
          const cell = claimable[k];
          if (((cell / n) | 0) === r) qr.push(cell);
          else if (cell % n === c) qc.push(cell);
        }
        const straight = qr.length ? qr : qc;
        j = straight.length ? straight[(rng() * straight.length) | 0] : claimable[(rng() * claimable.length) | 0];
      } else {
        j = claimable[(rng() * claimable.length) | 0];
      }
      region[j] = pick; counts[pick]++;
      frontiers[pick].push(j);
    }
    // absorb leftovers into adjacent regions (keeps connectivity)
    let left = 0;
    for (let i = 0; i < total; i++) if (region[i] === -1) left++;
    if (left) {
      let changed = true;
      while (left > 0 && changed) {
        changed = false;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const i = r * n + c;
          if (region[i] !== -1) continue;
          neighbors(r, c, n, scratch);
          for (let k = 0; k < scratch.length; k++) {
            if (region[scratch[k]] !== -1) { region[i] = region[scratch[k]]; counts[region[i]]++; left--; changed = true; break; }
          }
        }
      }
      if (left > 0) return null; // should not happen
    }
    // rescue starved regions by stealing cells from larger neighbors
    // (seed/king cells are protected: each region must keep its king)
    rescueSmallRegions(n, region, counts, Math.max(3, Math.round(n * 0.45)), rng, kings);
    shrinkBigRegions(n, region, counts, Math.round(n * 1.9) + 1, rng, kings);
    // connectivity check
    for (let g2 = 0; g2 < n; g2++) {
      if (!isConnected(n, region, g2)) return null;
    }
    return { region, counts, targets };
  }
  function shrinkBigRegions(n, region, counts, maxCap, rng, kings) {
    const total = n * n;
    const fixed = new Set(Array.from(kings, (c, r) => r * n + c));
    for (let pass = 0; pass < 80; pass++) {
      let big = -1;
      for (let g = 0; g < n; g++) if (counts[g] > maxCap) { big = g; break; }
      if (big === -1) return;
      const options = [];
      for (let i = 0; i < total; i++) {
        if (region[i] !== big || fixed.has(i)) continue;
        const r = (i / n) | 0, c = i % n;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
          const j = rr * n + cc;
          const t = region[j];
          if (t === -1 || t === big) continue;
          region[i] = -2;
          const ok = isConnectedMinusOne(n, region, big, i);
          region[i] = big;
          if (ok) options.push({ i, t });
        }
      }
      if (!options.length) return;
      const pick = options[(rng() * options.length) | 0];
      region[pick.i] = pick.t;
      counts[big]--; counts[pick.t]++;
    }
  }
  function rescueSmallRegions(n, region, counts, minSize, rng, kings) {
    const fixed = new Set(Array.from(kings, (c, r) => r * n + c));
    const total = n * n;
    for (let pass = 0; pass < 60; pass++) {
      let small = -1;
      for (let g = 0; g < n; g++) if (counts[g] < minSize) { small = g; break; }
      if (small === -1) return;
      // candidate transfers: cells adjacent to region 'small', owned by a donor
      // larger than small+1, whose removal keeps the donor connected
      const options = [];
      for (let i = 0; i < total; i++) {
        if (region[i] === small || fixed.has(i)) continue;
        const r = (i / n) | 0, c = i % n;
        let touchesSmall = false;
        for (let dr = -1; dr <= 1 && !touchesSmall; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
          if (region[rr * n + cc] === small) { touchesSmall = true; break; }
        }
        if (!touchesSmall) continue;
        const d = region[i];
        if (counts[d] <= minSize + 1 && counts[d] <= counts[small] + 1) continue;
        // removal keeps donor connected?
        region[i] = -2;
        const ok = isConnectedMinusOne(n, region, d, i);
        region[i] = d;
        if (ok) options.push(i);
      }
      if (!options.length) return;
      const pick = options[(rng() * options.length) | 0];
      const donor = region[pick];
      region[pick] = small;
      counts[donor]--; counts[small]++;
    }
  }
  function isConnectedMinusOne(n, region, g, removedIdx) {
    const total = n * n;
    let start = -1, count = 0;
    for (let i = 0; i < total; i++) if (region[i] === g) { count++; if (start === -1) start = i; }
    if (count === 0) return true;
    const seen = new Uint8Array(total);
    const stack = [start]; seen[start] = 1; let seenCount = 1;
    while (stack.length) {
      const i = stack.pop(), r = (i / n) | 0, c = i % n;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const j = rr * n + cc;
        if (!seen[j] && region[j] === g) { seen[j] = 1; seenCount++; stack.push(j); }
      }
    }
    return seenCount === count;
  }
  function g2Index(kings, i) { return i; }
  function isConnected(n, region, g) {
    const total = n * n;
    let start = -1, count = 0;
    for (let i = 0; i < total; i++) if (region[i] === g) { count++; if (start === -1) start = i; }
    if (count === 0) return false;
    const seen = new Uint8Array(total);
    const stack = [start]; seen[start] = 1; let seenCount = 1;
    while (stack.length) {
      const i = stack.pop(), r = (i / n) | 0, c = i % n;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const j = rr * n + cc;
        if (!seen[j] && region[j] === g) { seen[j] = 1; seenCount++; stack.push(j); }
      }
    }
    return seenCount === count;
  }

  function shapeScore(n, region, counts) {
    // returns {ok, maxRatio, snakes}
    const total = n * n;
    const perim = new Int16Array(n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const g = region[r * n + c];
      if (r === 0 || region[(r - 1) * n + c] !== g) perim[g]++;
      if (r === n - 1 || region[(r + 1) * n + c] !== g) perim[g]++;
      if (c === 0 || region[r * n + c - 1] !== g) perim[g]++;
      if (c === n - 1 || region[r * n + c + 1] !== g) perim[g]++;
    }
    let maxRatio = 0, snakes = 0;
    const avg = total / n;
    const ratioLimit = n <= 6 ? 2.35 : n <= 8 ? 2.6 : n <= 10 ? 2.9 : 3.05;
    for (let g = 0; g < n; g++) {
      const a = counts[g];
      if (a < Math.max(2, Math.floor(avg * 0.4))) return { ok: false, maxRatio: 99, snakes: 99 };
      if (a > avg * 2 + 2) return { ok: false, maxRatio: 99, snakes: 99 };
      const ratio = perim[g] / (4 * Math.sqrt(a));
      if (ratio > maxRatio) maxRatio = ratio;
      if (ratio > 2.2) snakes++;
    }
    const ok = maxRatio <= ratioLimit && snakes <= Math.max(2, Math.ceil(n / 2));
    return { ok, maxRatio, snakes };
  }

  function isTrivialSolution(cols) {
    const n = cols.length;
    let diag = true, adiag = true;
    for (let r = 0; r < n; r++) {
      if (cols[r] !== r) diag = false;
      if (cols[r] !== n - 1 - r) adiag = false;
    }
    return diag || adiag;
  }

  // Generate one puzzle for a seed string. Deterministic.
  // opts: { onProgress?, budgetBoost? }
  function createSession(seedStr, opts) {
    opts = opts || {};
    const p = parseSeed(seedStr);
    if (!p) return null;
    const { n, diff } = p;
    let budgets = { E: 600, M: 600, H: 500, X: 400 };
    if (diff === 'M' && n >= 8) budgets = { M: 1400 };
    if (diff === 'X' && n >= 11) budgets = { X: 300 };
    const budget = budgets[diff] * (opts.budgetBoost || 1);
    const stopAt = diff === 'E' ? 3 : diff === 'M' ? 4 : diff === 'H' ? 6 : 7;
    const t7Budget = 64;
    let variance = diff === 'E' ? 0.3 : diff === 'M' ? 0.36 : 0.42;
    const lineBias = diff === 'E' ? 0.82 : diff === 'M' ? 0.55 : diff === 'H' ? 0.18 : 0;
    return {
      seedStr, n, diff, budget, stopAt, lineBias, variance,
      ladderOpts: { stopAt, maxHallK: 4, t7Budget },
      rng: makeRng('kings-v1:' + seedStr),
      attempts: 0,
      rejected: { shape: 0, multi: 0, grade: 0 }
    };
  }

  // Runs up to maxAttempts more attempts. Returns {done, puzzle?}.
  function runSession(sess, maxAttempts) {
    const { n, diff, rng } = sess;
    let ran = 0;
    while (sess.attempts < sess.budget && ran < maxAttempts) {
      sess.attempts++; ran++;
      if (sess.attempts % 150 === 0) sess.variance = Math.min(0.55, sess.variance + 0.05);
      const kings = randomKingPlacement(n, rng);
      if (!kings) continue;
      if (isTrivialSolution(Array.from(kings))) continue;
      const growth = growRegions(n, kings, rng, sess.variance, sess.lineBias);
      if (!growth) continue;
      let kingOk = true;
      for (let g = 0; g < n; g++) if (growth.region[g * n + kings[g]] !== g) { kingOk = false; break; }
      if (!kingOk) continue;
      const shape = shapeScore(n, growth.region, growth.counts);
      if (!shape.ok) { sess.rejected.shape++; continue; }
      // carve in chunks with cheap uniqueness probes between them, so most
      // attempts stop as soon as the board is unique instead of running the
      // expensive tail of the repair loop
      let edits = 0, unique = false;
      const cap = 6 * n;
      while (edits < cap) {
        const car = carveToUnique(n, kings, growth.region, growth.counts, rng, 6);
        edits += car.edits;
        if (car.ok) { unique = true; break; }
        if (car.edits === 0) break;
        if (countSolutions(n, growth.region, 2) === 1) { unique = true; break; }
      }
      if (!unique) { sess.rejected.multi++; continue; }
      const shape2 = shapeScore(n, growth.region, growth.counts);
      if (!shape2.ok) { sess.rejected.shape++; continue; }
      const ladder = runLadder(n, growth.region, sess.ladderOpts);
      if (!ladder.solved) { sess.rejected.multi++; continue; }
      // belt and braces: an exact counter double-checks the ladder's uniqueness implication
      const cnt = countSolutions(n, growth.region, 2);
      if (cnt !== 1) { sess.rejected.multi++; continue; }
      const grade = { hardest: ladder.state.hardest, counts: ladder.state.counts, maxDepth: ladder.state.maxDepth };
      if (!gradeMatches(grade, diff)) { sess.rejected.grade++; continue; }
      return { done: true, puzzle: {
        seed: sess.seedStr, n, diff,
        region: Array.from(growth.region),
        solution: Array.from(kings),
        grade,
        attempts: sess.attempts, rejected: Object.assign({}, sess.rejected)
      } };
    }
    if (sess.attempts >= sess.budget) {
      return { done: true, puzzle: { error: 'no-puzzle', seed: sess.seedStr, n, diff, attempts: sess.attempts, rejected: Object.assign({}, sess.rejected) } };
    }
    return { done: false };
  }

  function generate(seedStr, opts) {
    const sess = createSession(seedStr, opts);
    if (!sess) return { error: 'bad-seed' };
    for (;;) {
      const r = runSession(sess, 100000);
      if (r.done) return r.puzzle;
    }
  }

  // ---------------- hint engine ----------------
  // playerKings: iterable of cell indices placed by the player.
  // ruledOut: optional iterable of cell indices the player has marked as empty.
  // Returns a hint object or null when the board is already solved.
  function findHint(n, region, playerKings, ruledOut) {
    const kings = Array.from(playerKings);
    // 1) direct rule conflicts first
    const conflict = findConflict(n, kings);
    if (conflict) return { type: 'conflict', tech: 0, techName: 'Rule conflict', text: conflict.reason, cause: conflict.cells, effect: conflict.cells, cells: conflict.cells };
    const ruled = ruledOut ? new Set(ruledOut) : null;
    const buildState = (exclude) => {
      const s = newSolverState(n, region);
      for (const i of kings) {
        if (i === exclude) continue;
        if (ruled && ruled.has(i)) continue;
        if (!place(s, i, [])) return { failed: i };
      }
      if (ruled) for (const i of ruled) { if (!elimCell(s, i, [])) return { failed: i }; }
      return { s };
    };
    let built = buildState(-1);
    if (built.failed !== undefined) {
      return { type: 'conflict', tech: 0, techName: 'Rule conflict', text: 'One of your kings breaks a rule.', cause: [built.failed], effect: [built.failed], cells: [built.failed] };
    }
    // 2) is the position contradictory (a king is off-solution)? Isolate it.
    const s = built.s;
    const probe = silentSolve(s, n);
    if (probe.contradiction) {
      let wrong = -1;
      for (const k of kings) {
        const alt = buildState(k);
        if (alt.failed !== undefined) continue;
        const p2 = silentSolve(alt.s, n);
        if (!p2.contradiction) { wrong = k; break; }
      }
      if (wrong >= 0) {
        return { type: 'conflict', tech: 0, techName: 'Wrong king', text: 'This king cannot be part of the solution.', cause: [wrong], effect: [wrong], cells: [wrong] };
      }
      return { type: 'conflict', tech: 0, techName: 'Contradiction', text: 'Your kings together rule out every solution. Remove one and recheck.', cause: kings, effect: kings, cells: kings };
    }
    // the probe may have fully solved the board internally; the player is only
    // done when their own kings fill the board
    if (kings.length >= n) return null;
    // 3) simplest applicable deduction from the player's current position
    const first = firstDeduction(buildState(-1).s, n, region);
    return first;
  }

  // Full silent ladder (T1 placements + all eliminations) to test consistency.
  function silentSolve(s, n) {
    let guard = n * n * 4 + 100;
    while (s.placedCount < n && guard-- > 0) {
      if (emptyUnit(s)) return { solved: false, contradiction: true };
      const i = findT1(s);
      if (i >= 0) {
        if (!place(s, i, [])) return { solved: false, contradiction: true };
        continue;
      }
      const st = [];
      if (findT3(s, st)) { if (!applyElims(s, st[0])) return { solved: false, contradiction: true }; continue; }
      if (findT4(s, st)) { if (!applyElims(s, st[0])) return { solved: false, contradiction: true }; continue; }
      if (findT5(s, st, 3)) { if (!applyElims(s, st[0])) return { solved: false, contradiction: true }; continue; }
      if (findT6(s, st)) { if (!applyElims(s, st[0])) return { solved: false, contradiction: true }; continue; }
      const st7 = [];
      if (findT7(s, st7, 80)) { if (!applyElims(s, st7[0])) return { solved: false, contradiction: true }; continue; }
      return { solved: false, contradiction: false };
    }
    return { solved: s.placedCount === n, contradiction: false };
  }

  // Returns the simplest applicable deduction at this state as a hint (or null).
  function firstDeduction(s, n, region) {
    if (s.placedCount === n) return null;
    let guard = n * n * 4 + 100;
    while (guard-- > 0) {
      if (emptyUnit(s)) return null;
      const i = findT1(s);
      if (i >= 0) {
        return { type: 'place', cell: i, tech: 1, techName: TECH_NAMES[1], cause: causeForT1(s, i), effect: [i], cells: [i], text: hintText(1, {}, n, region) };
      }
      const st3 = []; if (findT3(s, st3)) return hintFromStep(n, region, st3[0]);
      const st4 = []; if (findT4(s, st4)) return hintFromStep(n, region, st4[0]);
      const st5 = []; if (findT5(s, st5, 3)) return hintFromStep(n, region, st5[0]);
      const st6 = []; if (findT6(s, st6)) return hintFromStep(n, region, st6[0]);
      const st7 = []; if (findT7(s, st7, 80)) return hintFromStep(n, region, st7[0]);
      return null;
    }
    return null;
  }
  function causeForT1(s, i) {
    const { n, region } = s, r = (i / n) | 0, c = i % n, g = region[i];
    if (!s.rowPlaced[r] && s.rowCand[r] === 1) return lineCells(s, 'row', r, true);
    if (!s.colPlaced[c] && s.colCand[c] === 1) return lineCells(s, 'col', c, true);
    return regionCells(s, g, true);
  }
  function hintFromStep(n, region, step) {
    return {
      type: step.kind === 'elim' ? 'elim' : 'place',
      cells: step.cells, tech: step.tech,
      techName: TECH_NAMES[step.tech] || 'Deduction',
      cause: step.cause || [], effect: step.cells,
      text: hintText(step.tech, step, n, region),
      depth: step.depth || 0
    };
  }
  function hintText(tech, step, n, region) {
    if (tech === 1) return 'This row, column, or region has only one cell left that can hold its king.';
    if (tech === 3) return 'This region can only fit in one row or column, so no other region can use the rest of that line.';
    if (tech === 4) return 'This row or column can only be served by one region, so the rest of that region is ruled out.';
    if (tech === 5) return 'Some regions together can only fit in the same few lines, so those lines are reserved for them.';
    if (tech === 6) return 'Placing a king here would leave a row, column, or region with nowhere to go.';
    if (tech === 7) return 'Assuming a king here leads to a contradiction after following all forced moves.';
    return 'Deduction';
  }
  const TECH_NAMES = { 0: 'Rule conflict', 1: 'Forced single', 3: 'Region confined to a line', 4: 'Line confined to a region', 5: 'Group confinement', 6: 'Adjacency contradiction', 7: 'Forcing chain' };
  function findConflict(n, kings) {
    const kn = Array.from(kings);
    for (let a = 0; a < kn.length; a++) {
      for (let b = a + 1; b < kn.length; b++) {
        const r1 = (kn[a] / n) | 0, c1 = kn[a] % n, r2 = (kn[b] / n) | 0, c2 = kn[b] % n;
        if (r1 === r2 || c1 === c2 || (Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1)) {
          return { cells: [kn[a], kn[b]], reason: r1 === r2 ? 'Two kings in one row.' : c1 === c2 ? 'Two kings in one column.' : 'Two kings are touching.' };
        }
      }
    }
    return null;
  }

  // ---------------- feasibility table placeholder (filled from offline tests) ----
  // Measured offline over 50 seeds per size and difficulty (tools/verify.mjs).
  // A combination is offered only when it succeeded in >= 50% of seeds.
  const FEASIBILITY = {
    5: { E: true, M: true, H: true, X: true },
    6: { E: true, M: true, H: true, X: true },
    7: { E: true, M: true, H: true, X: true },
    8: { E: { ok: false, reason: 'Easy layouts stop being unique at this size.' }, M: true, H: true, X: true },
    9: { E: { ok: false, reason: 'Easy layouts stop being unique at this size.' }, M: true, H: true, X: true },
    10: { E: { ok: false, reason: 'Easy layouts stop being unique at this size.' }, M: { ok: false, reason: 'Medium layouts stop being reliably unique this large.' }, H: true, X: true },
    11: { E: { ok: false, reason: 'Easy layouts stop being unique at this size.' }, M: { ok: false, reason: 'Medium layouts stop being reliably unique this large.' }, H: true, X: true },
    12: { E: { ok: false, reason: 'Easy layouts stop being unique at this size.' }, M: { ok: false, reason: 'Medium layouts stop being reliably unique this large.' }, H: { ok: false, reason: 'Not reliably generable at 12\u00d712 \u2014 try 11\u00d711 or Hell.' }, X: true }
  };

  return {
    makeRng, parseSeed, makeSeed, DIFFS, DIFF_NAMES,
    createSession, runSession,
    countSolutions, runLadder, gradeMatches,
    _debug: { newSolverState, place, elimCell, elimList, findT3, findT4, findT5, findT6, findT7, regionCells, lineCells, cloneState },
    generate, findHint, findConflict, newSolverState, place, findT1,
    shapeScore, growRegions, randomKingPlacement, isConnected,
    carveToUnique, findSolutions,
    FEASIBILITY
  };
});
