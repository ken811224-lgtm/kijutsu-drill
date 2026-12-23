'use strict';
/* 記述ドリル.html（問題）と 図面.html（作図）の両方が使う部分：記録の保存・紙・定規・文字・印を描く
   図面.html では、先に 作図.js（Cad）を読み込んでおく */
const $ = s => document.querySelector(s);
const el = (t, o, ...c) => { const e = document.createElement(t); Object.assign(e, o || {}); e.append(...c); return e; };
const isZu = typeof Cad !== 'undefined';   // 図面.html かどうか
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };

/* ---------- 記録（IndexedDB） ---------- */
let dbp = null;
function db() {
  return dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('kijutsu-drill', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('attempts', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  }));
}
async function allAttempts() {
  const d = await db();
  return new Promise((res, rej) => { const r = d.transaction('attempts').objectStore('attempts').getAll(); r.onsuccess = () => res(r.result.sort((a, b) => a.start - b.start)); r.onerror = () => rej(r.error); });
}
async function write(fn) {
  const d = await db();
  return new Promise((res, rej) => { const tx = d.transaction('attempts', 'readwrite'); fn(tx.objectStore('attempts')); tx.oncomplete = () => res(); tx.onabort = tx.onerror = () => rej(tx.error); });
}
/* 1 つの回を、問題の窓と図面の窓で分けて書く。図面（marks の k1・k2）は図面の窓だけ、ほかは問題の窓だけが書く
   同じ種類の窓を 2 つ開いていたら、古い方からは書かない（問題は rq、図面は rk で見る）。rev は控えを送る目印で、どちらが書いても増える */
async function put(a) {
  if (a.id === 'free') { localStorage.setItem('kijutsu.free', JSON.stringify(a.marks)); return; }   // 図面の窓の、問題なしの紙
  const d = await db(), r = isZu ? 'rk' : 'rq';
  return new Promise((res, rej) => {
    const tx = d.transaction('attempts', 'readwrite'), st = tx.objectStore('attempts'), g = st.get(a.id); let why = null, n = null;
    g.onsuccess = () => {
      const o = g.result;
      if (o ? (o[r] || 0) !== (a[r] || 0) : isZu || a.rev) { why = new Error('この回は別の窓で書きかえられたか、消されています。この窓を読み込み直してください'); tx.abort(); return; }
      const zu = (isZu ? a : o || a).marks, m = Object.assign({}, (isZu ? o : a).marks);
      for (const k of ['k1', 'k2']) if (zu[k]) m[k] = zu[k]; else delete m[k];
      n = Object.assign({}, isZu ? o : a, { marks: m, rev: (o ? o.rev : 0) + 1 }); if (!isZu && o) n.rk = o.rk || 0;
      n[r] = (a[r] || 0) + 1; st.put(n);
    };
    tx.oncomplete = () => { a[r] = n[r]; a.rev = n.rev; res(); };
    tx.onabort = tx.onerror = () => rej(why || tx.error);
  });
}

let A = null, saveT = null, chain = Promise.resolve(), stuck = false;
let dirty = false, tdirty = false;   // dirty＝書いたものが未保存、tdirty＝時間だけ未保存（閉じるときに聞かない）
function touch() { dirty = true; if (!saveT) saveT = setTimeout(flush, 700); }
function flush() {
  clearTimeout(saveT); saveT = null;
  if (!A || !(dirty || tdirty) || stuck) return chain;
  const a = A;
  chain = chain.then(async () => {
    dirty = tdirty = false;
    try { await put(a); const t = new Date(); $('#saved').className = ''; $('#saved').textContent = '保存済み ' + t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0'); }
    catch (e) { dirty = true; stuck = /別の窓/.test(e.message); $('#saved').className = 'bad'; $('#saved').textContent = '保存できません：' + e.message; }
  });
  return chain;
}
addEventListener('beforeunload', e => { closeText(); if (dirty) { flush(); e.preventDefault(); } });

/* ---------- 画面の枠 ---------- */
let SURF = [];
const scr = p => $('#p' + p + ' .sc');
// 開け閉めや幅の変更でも、見ていた所を保つ
function restore(p) { const s = scr(p); if (s.clientHeight) s.scrollTop = s._r * s.scrollHeight; }
function setupPane(p) {   // 見ていた所を覚える・幅が変わったら合わせる・［－ 幅 ＋］
  const s = scr(p); s._r = 0;
  s.addEventListener('scroll', () => { if (s.clientHeight && s._w === s.clientWidth) s._r = s.scrollTop / s.scrollHeight; });
  new ResizeObserver(() => { if (s.clientWidth && s._w !== s.clientWidth) { closeText(); s._w = s.clientWidth; sizePages(); restore(p); redrawAll(); } }).observe(s);
  const z = d => { SET.zoom[p] = d ? Math.min(4, Math.max(.4, Math.round((SET.zoom[p] + d) * 10) / 10)) : 1; saveSet(); closeText(); sizePages(); restore(p); redrawAll(); };
  ($('#p' + p + ' .zm') || $('.zm')).append(el('button', { title: '小さく', onclick: () => z(-.2) }, '－'), ' ', el('button', { title: '画面の幅に合わせる', onclick: () => z(0) }, '幅'), ' ', el('button', { title: '大きく', onclick: () => z(.2) }, '＋'));
}
function surf(d, p, key, bind) {   // ページ d の上に、書ける面をのせる
  const c = el('canvas'), s = { key, W: d._W, H: d._H, el: d, c, p }; d.append(c); d._s = s; SURF.push(s); bind(s); seen.observe(d);
}
const seen = new IntersectionObserver(es => { for (const e of es) { const s = e.target._s; s.vis = e.isIntersecting; if (s.vis) draw(s); else s.c.width = s.c.height = 0; } }, { rootMargin: '300px' });
function sizePages() {
  for (const s of document.querySelectorAll('.pane .sc')) {
    if (!s.clientWidth) continue;
    const w = Math.max(200, s.clientWidth - 16) * SET.zoom[+s.closest('.pane').id.slice(1)];
    for (const d of s.children) if (d._W) { d.style.width = w + 'px'; d.style.height = w * d._H / d._W + 'px'; }
  }
}

/* ---------- 書き込み ---------- */
const COLORS = [['#111827', '黒'], ['#dc2626', '赤'], ['#1d4ed8', '青'], ['#15803d', '緑'], ['#f59e0b', '黄'], ['#ec4899', '桃']];
const FONT = 'px "Yu Gothic UI","Meiryo",sans-serif';
let SEL = null, RS = null, TX = null;
const UNDO = [], REDO = [], RULER = new MarkTools.Ruler();
const marks = s => A.marks[s.key] || (A.marks[s.key] = []);
const locked = () => !A;
const scale = s => s.el.clientWidth / s.W;
function snap(s) { UNDO.push([s.key, JSON.stringify(marks(s))]); if (UNDO.length > 200) UNDO.shift(); REDO.length = 0; }
function back(from, to) {
  closeText(); if (locked() || !from.length) return;
  const [k, j] = from.pop(); to.push([k, JSON.stringify(A.marks[k] || [])]); A.marks[k] = JSON.parse(j); SEL = null; if (isZu) Cad.clear(); touch(); redrawAll();
}
/* 定規は画面の枠に固定する。スクロールしても動かず、ページの境目もまたげる
   RS＝出している枠 p と、枠の左上から数えた真ん中 x・y、長さ len、幅 h（どれも画面の点） */
function ruler(p) {
  const same = RULER.on && RS && RS.p === p; RULER.on = false; RS = null;
  const s = SURF.find(s => s.p === p && s.el.clientWidth), v = scr(p);
  if (!same && s) {
    const w = Math.min(s.el.clientWidth, v.clientWidth), k = w / s.W;
    RULER.place(s.W, s.H); RULER.on = true;
    RS = { p, x: w / 2, y: v.clientHeight / 2, len: Math.max(120, Math.min(RULER.len * k + 113, v.clientWidth - 60)), h: Math.max(40, RULER.h * k) };   // 113 点＝約 3cm 長く
  }
  drawBar(); redrawAll();
}
// 定規を、そのページの点に直す。出していなければ false
function aim(s) {
  if (!RULER.on || !RS || RS.p !== s.p) return false;
  const k = scale(s), a = s.el.getBoundingClientRect(), b = scr(s.p).getBoundingClientRect();
  RULER.x = (RS.x + b.left - a.left) / k; RULER.y = (RS.y + b.top - a.top) / k; RULER.len = RS.len / k; RULER.h = RS.h / k; return true;
}
const along = (s, p, edge, lw) => { aim(s); return RULER.project(p, edge, lw); };
function dragRuler(s, p, shift) {
  if (!aim(s)) return; RULER.moveDrag(RULER.drag.mode === 'rot' && RS.left ? { x: 2 * RULER.x - p.x, y: 2 * RULER.y - p.y } : p, shift);
  const k = scale(s), a = s.el.getBoundingClientRect(), b = scr(s.p).getBoundingClientRect();
  RS.x = RULER.x * k + a.left - b.left; RS.y = RULER.y * k + a.top - b.top; drawRuler();
}
function turnRuler(s, p, e) { if (!aim(s) || !RULER.wheel(p, e.deltaY, e.shiftKey, scale(s))) return false; drawRuler(); return true; }
// 回す丸はふだん右の端。枠の外に出るときは左の端に付ける
RULER.rotPt = function (sc) { return this.toImg((RS && RS.left ? -1 : 1) * (this.len / 2 + 16 / sc), 0); };
const RC = el('canvas', { id: 'rul' });
function drawRuler() {
  const s = RULER.on && RS && SURF.find(s => s.p === RS.p && s.el.clientWidth); if (!s) { RC.remove(); return; }
  const v = scr(RS.p), pane = $('#p' + RS.p), a = v.getBoundingClientRect(), b = pane.getBoundingClientRect(), w = v.clientWidth, h = v.clientHeight, r = Math.min(devicePixelRatio || 1, 2), k = scale(s);
  RS.x = Math.min(w - 20, Math.max(20, RS.x)); RS.y = Math.min(h - 20, Math.max(20, RS.y));   // 枠の外へ行って見失わないように
  if (RC.parentNode !== pane) pane.append(RC);
  RC.style.cssText = 'left:' + (a.left - b.left) + 'px;top:' + (a.top - b.top) + 'px;width:' + w + 'px;height:' + h + 'px'; RC.width = Math.round(w * r); RC.height = Math.round(h * r);
  const g = RC.getContext('2d'); g.setTransform(r * k, 0, 0, r * k, 0, 0);
  RULER.x = RS.x / k; RULER.y = RS.y / k; RULER.len = RS.len / k; RULER.h = RS.h / k;
  if (!RULER.drag) {
    const e = s.el.getBoundingClientRect(), x0 = Math.max(0, e.left - a.left) + 8, x1 = Math.min(w, e.right - a.left) - 8, inn = q => q.x * k > x0 && q.x * k < x1 && q.y * k > 8 && q.y * k < h - 8;
    RS.left = false; if (!inn(RULER.rotPt(k))) { RS.left = true; if (!inn(RULER.rotPt(k))) RS.left = false; }
  }
  RULER.draw(g, k);
}
const mctx = el('canvas').getContext('2d');
function textSize(m) { mctx.font = m.fs + FONT; const l = m.s.split('\n'); return { l, w: Math.max(m.fs * .6, ...l.map(x => mctx.measureText(x).width)), h: l.length * m.fs * 1.2 }; }
function boxOf(m) {
  if (m.t === 'part' || m.t === 'arc') return Cad.box(m);
  if (m.pts) { const x = m.pts.map(p => p[0]), y = m.pts.map(p => p[1]), a = Math.min(...x), b = Math.min(...y); return { x: a, y: b, w: Math.max(...x) - a, h: Math.max(...y) - b }; }
  if ('x1' in m) return { x: Math.min(m.x1, m.x2), y: Math.min(m.y1, m.y2), w: Math.abs(m.x2 - m.x1), h: Math.abs(m.y2 - m.y1) };
  if (m.s !== undefined) {
    const t = textSize(m), p = m.fs * .3;
    if (m.t === 'text') return { x: m.x, y: m.y, w: t.w, h: t.h };
    if (m.t === 'btext') return { x: m.x - p, y: m.y - p / 2, w: t.w + 2 * p, h: t.h + p };
    return { x: m.x - t.w * .35 - p, y: m.y - p / 2, w: t.w * 1.7 + 2 * p, h: t.h * 2 + p };   // 下向きの三角
  }
  return { x: m.x, y: m.y, w: m.w, h: m.h };
}
function drawMark(g, m) {
  if (/^(part|arc|ring)$/.test(m.t)) { Cad.mark(g, m); return; }
  g.save(); g.strokeStyle = g.fillStyle = m.c; g.lineWidth = m.lw || 3; g.lineCap = g.lineJoin = 'round'; if (m.ds) g.setLineDash([22, 20]);
  if (m.pts) {
    if (m.t === 'hl') { g.globalAlpha = .38; g.lineCap = 'butt'; }
    g.beginPath(); m.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (m.pts.length === 1) g.lineTo(m.pts[0][0] + .1, m.pts[0][1]); g.stroke();
  } else if (m.t === 'line' || m.t === 'arrow') {
    g.beginPath(); g.moveTo(m.x1, m.y1); g.lineTo(m.x2, m.y2); g.stroke();
    if (m.t === 'arrow') { const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), k = 14 + m.lw * 3; g.beginPath(); for (const d of [2.6, -2.6]) { g.moveTo(m.x2, m.y2); g.lineTo(m.x2 + k * Math.cos(a + d), m.y2 + k * Math.sin(a + d)); } g.stroke(); }
  } else if (m.t === 'rect') { if (m.f) g.fillRect(m.x, m.y, m.w, m.h); g.strokeRect(m.x, m.y, m.w, m.h); }
  else if (m.t === 'oval') { g.beginPath(); g.ellipse(m.x + m.w / 2, m.y + m.h / 2, m.w / 2, m.h / 2, 0, 0, 7); if (m.f) g.fill(); g.stroke(); }
  else if (m.t === 'dot') { g.beginPath(); g.arc(m.x + m.w / 2, m.y + m.h / 2, m.w / 2, 0, 7); g.fill(); }
  else if (m.t === 'cross') { g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + m.w, m.y + m.h); g.moveTo(m.x + m.w, m.y); g.lineTo(m.x, m.y + m.h); g.stroke(); }
  else if (m.s !== undefined) {
    const t = textSize(m), b = boxOf(m);
    if (m.t === 'btext') g.strokeRect(b.x, b.y, b.w, b.h);
    if (m.t === 'ttext') { g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + b.w, b.y); g.lineTo(b.x + b.w / 2, b.y + b.h); g.closePath(); g.stroke(); }
    g.font = m.fs + FONT; g.textBaseline = 'middle'; t.l.forEach((x, i) => g.fillText(x, m.x, m.y + (i + .5) * m.fs * 1.2));
  }
  g.restore();
}
function draw(s) {
  if (!s.vis || !s.el.clientWidth || !A) return;
  const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(s.el.clientWidth * r), h = Math.round(s.el.clientHeight * r);
  if (s.c.width !== w || s.c.height !== h) { s.c.width = w; s.c.height = h; }
  const g = s.c.getContext('2d'), k = w / s.W; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, 0, 0); if (s.p === 2) Cad.grid(g, s);
  for (const m of A.marks[s.key] || []) if (!TX || m !== TX.m) drawMark(g, m);
  if (s.tmp) drawMark(g, s.tmp);
  if (SEL && SEL.s === s) { const b = boxOf(SEL.m), u = 5 / scale(s); g.setLineDash([2 * u, u]); g.lineWidth = u / 3; g.strokeStyle = '#1d4ed8'; g.strokeRect(b.x - u, b.y - u, b.w + 2 * u, b.h + 2 * u); g.setLineDash([]); }
  if (s.p === 2) Cad.over(g, s);
  s.c.style.cursor = cursorNow();
}
function redrawAll() { SURF.forEach(draw); drawRuler(); }
function move(m, dx, dy) {
  if (m.pts) m.pts = m.pts.map(p => [p[0] + dx, p[1] + dy]);
  else if ('x1' in m) { m.x1 += dx; m.x2 += dx; m.y1 += dy; m.y2 += dy; }
  else { m.x += dx; m.y += dy; }
}
/* 文字：Enter で決まり、Shift＋Enter で改行。✋ でダブルクリックすると直せる */
function openText(s, x, y, m, o) {
  o = o || {};
  const sc = scale(s), fs = m ? m.fs : o.fs, t = el('textarea', { className: 'tx', value: m ? m.s : '', rows: 1 });
  t.style.left = x * sc + 'px'; t.style.top = y * sc + 'px'; t.style.fontSize = fs * sc + 'px'; t.style.color = m ? m.c : o.c; t.setAttribute('aria-label', '書き込む文字');
  const fit = () => { const z = textSize({ s: t.value || 'あ', fs }); t.style.width = Math.max(60, (z.w + fs) * sc) + 'px'; t.style.height = z.h * sc + 4 + 'px'; };
  t.oninput = fit;
  t.onkeydown = e => {
    e.stopPropagation(); if (e.isComposing || e.keyCode === 229) return;   // 変換の Enter では決めない
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); closeText(); } else if (e.key === 'Escape') { t.value = m ? m.s : ''; closeText(); }
  };
  TX = { s, m, t, x, y, fs, kind: m ? m.t : o.kind, c: o.c }; s.el.append(t); fit(); draw(s);
  setTimeout(() => { t.focus({ preventScroll: true }); t.onblur = () => { if (TX && TX.t === t) closeText(); }; });
}
function closeText() {
  if (isZu) Cad.closeForm();
  if (!TX) return;
  const o = TX, v = o.t.value.replace(/\s+$/, ''); TX = null; o.t.remove();
  if (!locked()) {
    if (o.m) { if (v !== o.m.s) { snap(o.s); if (v) o.m.s = v; else { const a = marks(o.s); a.splice(a.indexOf(o.m), 1); SEL = null; } touch(); } }
    else if (v) { snap(o.s); marks(o.s).push({ t: o.kind, c: o.c, lw: isZu ? 6 : 4, fs: o.fs, x: Math.round(o.x), y: Math.round(o.y), s: v }); touch(); }
  }
  draw(o.s);
}
