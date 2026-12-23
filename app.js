'use strict';
const VER = '1.9.0';
const D = window.DRILL;
if (!D) { document.body.textContent = '問題データ.js が見つかりません。記述ドリル.html と同じフォルダに置いてください。'; throw new Error('no data'); }
const NAMES = { 1: '① 問題', 3: '② 解答用紙', 4: '③ 解答・解説' }, PANES = [1, 3, 4];   // 答案構成（作図）は 図面.html
const LIMIT = 60 * 60000;   // これを超えると時計が赤くなる（目安は 1 問 50～60 分）

/* ---------- 設定（画面の並び・大きさ） ---------- */
const SET = Object.assign({ open: [1, 3], ratio: {}, zoom: { 1: 1, 3: 1, 4: 1 }, q: D.qs[0].id }, read('kijutsu.set'));
SET.open = SET.open.filter(p => PANES.includes(p));
const saveSet = () => localStorage.setItem('kijutsu.set', JSON.stringify(SET));

let Q = null, running = false, lastTick = 0;
addEventListener('visibilitychange', () => { if (document.hidden) { tick(); flush(); } });
addEventListener('pagehide', () => { tick(); flush(); });

/* ---------- 時間 ---------- */
const hms = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
function tick() {
  if (!running || !A) return;
  const n = Date.now(), d = n - lastTick; lastTick = n;
  // 10 分以上飛んだら、パソコンが眠っていたとみなして足さない
  if (d > 0 && d < 10 * 60000) { A.ms += d; tdirty = true; }
  showClock();
}
let cnt = 0;
setInterval(() => { tick(); if (running && ++cnt % 10 === 0) flush(); }, 1000);
function showClock() {
  if (!A) return;
  $('#clock').textContent = hms(A.ms); $('#clock').classList.toggle('over', A.ms > LIMIT); $('#clock').title = '目安は 1 問 50～60 分';
}
function setRun(on) { tick(); running = on && !!A; lastTick = Date.now(); drawHead(); touch(); }
function drawHead() {
  for (const i of ['#clock', '#bRun', '#views', '#res']) $(i).style.display = A ? '' : 'none';
  $('#tools').style.display = A && SET.open.includes(1) ? '' : 'none';
  if (!A) { $('#ttl').textContent = ''; $('#saved').textContent = ''; return; }
  $('#ttl').textContent = Q.name + '　' + A.no + '回目';
  $('#bRun').textContent = running ? '⏸ 止める' : '▶ 再開'; $('#bRun').className = running ? '' : 'main';
  $('#views').replaceChildren(
    ...PANES.map((p, i) => { const on = SET.open.includes(p), b = el('button', { className: on ? 'on' : '', title: '開く・閉じる（Alt＋' + (i + 1) + '）', onclick: () => toggle(p) }, NAMES[p]); b.setAttribute('aria-pressed', on); return b; }),
    el('button', { title: '左右の幅を半分ずつに戻す', onclick: () => { delete SET.ratio[opened().join('')]; saveSet(); layout(); } }, '⇔ 半分ずつ'),
    el('button', { title: '作図の画面を別の窓で開く。この回の紙が出る', onclick: openZu }, '📐 図面を開く'));
  $('#res').replaceChildren('採点 ', ...resBtns(A, v => { A.res = v; touch(); drawHead(); }));
  showClock();
}
$('#bRun').onclick = () => setRun(!running);

/* ---------- 画面の開け閉め（最大 2 つ・並びはいつも ①②③ の順） ---------- */
const opened = () => SET.open.slice().sort();
function toggle(p) {
  const i = SET.open.indexOf(p);
  if (i >= 0) SET.open.splice(i, 1);
  else { SET.open.push(p); if (SET.open.length > 2) SET.open.shift(); }   // 3 つ目を開くと、先に開いた方が閉じる
  saveSet(); layout();
}
function widths(o, r) { $('#p' + o[0]).style.flex = r + ' 1 0'; $('#p' + o[1]).style.flex = (1 - r) + ' 1 0'; }
function layout() {
  closeText();
  const o = opened();
  for (const p of PANES) { const s = $('#p' + p); s.classList.toggle('show', o.includes(p)); s.style.order = o.indexOf(p) * 2; s.style.flex = '1 1 0'; }
  $('#split').style.display = o.length === 2 ? 'block' : 'none'; $('#split').style.order = 1;
  if (o.length === 2) widths(o, SET.ratio[o.join('')] || .5);
  $('#empty').style.display = A && !o.length ? 'block' : 'none';
  drawHead(); $('#sheet').style.zoom = SET.zoom[3]; sizePages(); o.forEach(restore); redrawAll();
}
$('#split').onpointerdown = e => {
  const s = $('#split'), o = opened(), box = $('#main').getBoundingClientRect(); s.setPointerCapture(e.pointerId);
  s.onpointermove = v => { const r = Math.min(.85, Math.max(.15, (v.clientX - box.left) / box.width)); SET.ratio[o.join('')] = r; widths(o, r); };
  s.onpointerup = s.onpointercancel = () => { s.onpointermove = null; saveSet(); };
};
for (const p of PANES) { setupPane(p); $('#p' + p + ' .zm').append(' ', el('button', { title: 'この画面を閉じる', onclick: () => toggle(p) }, '✕')); }
/* 図面の窓：いま開いている回を localStorage の kijutsu.now に書いておくと、図面.html がその回の紙に変わる */
let zuWin = null;
function openZu() {
  if (zuWin && !zuWin.closed) { zuWin.focus(); return; }
  const w = Math.round(screen.availWidth / 2);
  zuWin = window.open(window.DRILL_WEB ? 'zu.html' : '図面.html', 'kijutsu-zu', 'popup,width=' + w + ',height=' + (screen.availHeight - 60) + ',left=' + ((screen.availLeft || 0) + w) + ',top=' + (screen.availTop || 0));
  if (!zuWin) alert('図面の窓が開けませんでした。ブラウザのポップアップを許可するか、「図面.html」を直接開いてください。');
}
function tellZu() { if (A) localStorage.setItem('kijutsu.now', JSON.stringify({ id: A.id, name: Q.name, no: A.no, tab: isSho() ? 'sho' : 'fudo', t: Date.now() })); else localStorage.removeItem('kijutsu.now'); }
const isSho = () => /^sho|akas/.test(Q.book);

/* ---------- ページ（本の画像） ---------- */
let k4 = 'kaito';
const pno = n => D.pg[Q.book] ? D.pg[Q.book][n] : n - (Q.book === 'aka' ? 19 : 4);   // 画像の番号 → 本のページ番号
const bookUrl = n => Q.book.startsWith('aka') ? '../' + encodeURIComponent(D.books[Q.book]) + '/page_' + String(n).padStart(6, '0') + '.png' : '../' + encodeURIComponent(D.books[Q.book]) + '/' + encodeURIComponent(D.books[Q.book] + ' _ページ_' + String(n).padStart(3, '0') + '.jpg');
function page(p, key, W, H, n) {
  const d = el('div', { className: 'page' }); d._W = W; d._H = H; d._n = n;
  const im = el('img', { alt: '本の ' + pno(n) + ' ページ', draggable: false }), er = el('div', { className: 'err', hidden: true });
  const say = (t, again) => { er.hidden = !t; er.replaceChildren(t, again ? el('button', { onclick: again }, 'もう一度') : ''); };
  const book = Q.book, u = bookUrl(n); d.append(im, er); d._img = () => BookImg.show(im, book, n, u, say); near.observe(d);
  d.append(el('span', { className: 'no' }, 'p.' + pno(n)));
  if (key) surf(d, p, key, bind);
  return d;
}
// 画像は、見える所に近づいたものから読む
const near = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); e.target._img(); } }, { rootMargin: '1500px', scrollMargin: '1500px' });
function chips(p, part) {
  $('#p' + p + ' .chips').replaceChildren(...part.jump.map(([t, n]) => el('button', { onclick: () => { closeText(); scr(p).scrollTop = [...scr(p).children].find(x => x._n === n).offsetTop - 4; } }, t)));
}
function pagesOf(p, part, mark) {
  const a = [];
  for (const [from, to] of [part.range, part.extra || [1, 0]]) for (let n = from; n <= to; n++) { const z = D.sizes[Q.book][n]; if (z) a.push(page(p, mark ? 'm' + n : null, z[0], z[1], n)); }
  return a;
}
function buildAll() {
  for (const s of SURF) seen.unobserve(s.el);
  near.disconnect(); BookImg.clear();
  SURF = []; UNDO.length = REDO.length = 0; SEL = null; RS = null; RULER.on = false;
  chips(1, Q.mondai); scr(1).replaceChildren(...pagesOf(1, Q.mondai, true));
  // ドライブから読むときは、①の 1 枚目が出たら解答例も先に読んでおく（開いたときに待たない）
  const book = Q.book, [k, e] = Q.kaito.range, d1 = scr(1).firstChild, go = d1._img; d1._img = () => go().then(() => BookImg.ahead(book, Array.from({ length: e - k + 1 }, (_, i) => k + i)));
  buildK4(); $('#free').value = textOf(A); drawTools();
}
function buildK4() {
  $('#k4').replaceChildren(...[['kaito', '解答例'], ['kaisetsu', '解説'], ['kaiho', '解法のまとめ']].filter(([k]) => Q[k]).map(([k, t]) => el('button', { className: k === k4 ? 'on' : '', onclick: () => { k4 = k; buildK4(); } }, t)));
  const s = scr(4); chips(4, Q[k4]); s.replaceChildren(...pagesOf(4, Q[k4], false)); s._r = 0; sizePages(); s.scrollTop = 0;
}

/* ---------- 書き込み ---------- */
const TOOLS = [['sel', '✋ 選ぶ・動かす', 'V'], ['hl', '🖍 蛍光ペン', '1'], ['ul', '＿ 下線・線', '2'], ['pen', '✏ ペン', '3'], ['oval', '○ 丸', '4'], ['rect', '□ 四角', '5'], ['arrow', '→ 矢印', '6'], ['text', 'Ａ 文字', '7'], ['btext', '☐ 箱に文字', '8'], ['ttext', '▽ 三角に文字', '9'], ['dot', '● 点', 'D'], ['cross', '✕ 印', 'X'], ['erase', '🧽 消しゴム', 'E']];
let tool = 'hl', thick = 1, fill = false;
let colorHl = '#f59e0b', colorPen = '#dc2626';                 // 蛍光ペンの色と、ほかの道具の色は別々に覚える
const colorNow = () => tool === 'hl' ? colorHl : colorPen;
function setTool(t) { closeText(); tool = t; SEL = null; drawTools(); redrawAll(); }
function drawTools() {
  $('#tools').replaceChildren(
    ...TOOLS.map(([k, n, key]) => el('button', { className: tool === k ? 'on' : '', title: 'キー：' + key, onclick: () => setTool(k) }, n)),
    el('button', { className: fill ? 'on' : '', title: '丸・四角の中を、枠と同じ色で塗る', onclick: () => { fill = !fill; if (SEL && /rect|oval/.test(SEL.m.t)) { snap(SEL.s); SEL.m.f = fill ? 1 : 0; touch(); draw(SEL.s); } drawTools(); } }, '■ 中を塗る'),
    el('button', { className: RULER.on && RS && RS.p === 1 ? 'on' : '', title: '縁に沿って引くとまっすぐ。真ん中をつまむと動く・↻ で回る', onclick: () => ruler(1) }, '📏 定規'),
    ...COLORS.map(([c, n]) => {
      const b = el('button', { className: 'sw' + (c === colorNow() ? ' on' : ''), title: n, onclick: () => { if (tool === 'hl') colorHl = c; else colorPen = c; if (SEL) { snap(SEL.s); SEL.m.c = c; touch(); draw(SEL.s); } drawTools(); } });
      b.style.background = c; b.setAttribute('aria-label', n); return b;
    }),
    ...[[.6, '細'], [1, '中'], [2, '太']].map(([v, n]) => el('button', { className: thick === v ? 'on' : '', title: '線の太さ・文字の大きさ', onclick: () => { thick = v; drawTools(); } }, n)),
    el('button', { title: 'Ctrl＋Z', onclick: () => back(UNDO, REDO) }, '↶ 元に戻す'),
    el('button', { title: 'Ctrl＋Y（やり直す）', onclick: () => back(REDO, UNDO) }, '↷'));
}
function drawBar() { drawTools(); }
const cursorNow = () => locked() || tool === 'sel' ? 'grab' : tool === 'erase' ? MarkTools.ERASER_CURSOR : /text/.test(tool) ? 'text' : 'crosshair';
const widthOf = () => (tool === 'hl' ? 30 : 5) * thick;
const fontOf = () => Math.round(38 * (thick === 1 ? 1 : thick < 1 ? .8 : 1.4));
function hitMark(s, p) { const a = marks(s); for (let i = a.length - 1; i >= 0; i--) if (MarkTools.eraseHit(a[i], p, 8 / scale(s), boxOf)) return a[i]; return null; }
function bind(s) {
  const c = s.c, R = n => Math.round(n * 10) / 10; let st = null;
  const at = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * s.W / r.width, y: (e.clientY - r.top) * s.H / r.height }; };
  const rub = p => { if (MarkTools.erase(marks(s), p, 10 / scale(s), boxOf, () => { if (!st.snapped) { snap(s); st.snapped = true; } })) { touch(); draw(s); } };
  function preview(p, shift) {
    const a = st.p;
    if (tool === 'pen' || tool === 'hl') {
      const l = st.pts[st.pts.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) > 2 / scale(s)) st.pts.push([R(p.x), R(p.y)]);
      let pts = st.pts;
      if (tool === 'hl' && !st.edge) {   // 蛍光ペンは、ほぼ真横・真縦になぞったら、まっすぐにそろえる（マウスでも曲がらない）
        const X = pts.map(q => q[0]), Y = pts.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), dx = x1 - x0, dy = y1 - y0;
        if (dx > dy && dy < Math.max(22, dx * .12)) pts = [[x0, R(a.y)], [x1, R(a.y)]];
        else if (dy > dx && dx < Math.max(22, dy * .12)) pts = [[R(a.x), y0], [R(a.x), y1]];
      }
      s.tmp = { t: tool, c: colorNow(), lw: st.lw, pts };
    } else if (tool === 'ul' || tool === 'arrow') {
      let x = p.x, y = p.y; const dx = Math.abs(x - a.x), dy = Math.abs(y - a.y), k = shift ? 1 : .07;
      if (!st.edge) { if (dy < dx * k) y = a.y; else if (dx < dy * k) x = a.x; }   // ほぼ水平・垂直ならそろえる（Shift でいつも）
      s.tmp = { t: tool === 'ul' ? 'line' : 'arrow', c: colorNow(), lw: st.lw, x1: R(a.x), y1: R(a.y), x2: R(x), y2: R(y) };
    } else s.tmp = { t: tool, c: colorNow(), lw: st.lw, f: fill ? 1 : 0, x: R(Math.min(a.x, p.x)), y: R(Math.min(a.y, p.y)), w: R(Math.abs(p.x - a.x)), h: R(Math.abs(p.y - a.y)) };
    draw(s);
  }
  c.addEventListener('wheel', e => { if (!e.ctrlKey && turnRuler(s, at(e), e)) e.preventDefault(); }, { passive: false });
  c.addEventListener('dblclick', e => { if (locked() || tool !== 'sel') return; const m = hitMark(s, at(e)); if (m && m.s !== undefined) openText(s, m.x, m.y, m); });
  c.onpointerdown = e => {
    if (e.button) return;
    const had = !!TX; closeText();
    const p = at(e), sc = scale(s); let edge = null;
    if (!locked() && aim(s)) {
      if (tool !== 'sel' && tool !== 'erase' && !/text|dot|cross/.test(tool)) edge = RULER.snap(p, sc);
      const h = edge ? null : RULER.hit(p, sc);
      if (h) { RULER.startDrag(p, h); st = { k: 'ruler' }; c.setPointerCapture(e.pointerId); return; }
    }
    if (locked() || tool === 'sel') {
      const m = locked() ? null : hitMark(s, p), o = SEL; SEL = m ? { s, m } : null; if (o) draw(o.s); draw(s);
      st = m ? { k: 'move', m, p, first: true } : { k: 'pan', x: e.clientX, y: e.clientY, l: scr(s.p).scrollLeft, t: scr(s.p).scrollTop };
    } else if (tool === 'erase') { st = { k: 'erase', snapped: false }; rub(p); }
    else if (/text/.test(tool)) { if (!had) openText(s, p.x, p.y - fontOf() * .6, null, { kind: tool, c: colorNow(), fs: fontOf() }); return; }
    else if (tool === 'dot' || tool === 'cross') {
      const z = (tool === 'dot' ? 26 : 44) * (thick < 1 ? .7 : thick > 1 ? 1.5 : 1);
      snap(s); marks(s).push({ t: tool, c: colorNow(), lw: widthOf(), x: R(p.x - z / 2), y: R(p.y - z / 2), w: z, h: z }); touch(); draw(s); return;
    } else { const lw = widthOf(), q = edge ? along(s, p, edge, lw) : p; st = { k: 'draw', p: q, edge, lw, pts: [[R(q.x), R(q.y)]] }; preview(q, e.shiftKey); }
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = e => {
    if (!st) return; const p = at(e);
    if (st.k === 'ruler') dragRuler(s, p, e.shiftKey);
    else if (st.k === 'pan') { scr(s.p).scrollLeft = st.l - (e.clientX - st.x); scr(s.p).scrollTop = st.t - (e.clientY - st.y); }
    else if (st.k === 'erase') rub(p);
    else if (st.k === 'move') {
      if (st.first) { if (Math.hypot(p.x - st.p.x, p.y - st.p.y) * scale(s) < 3) return; snap(s); st.first = false; }
      move(st.m, p.x - st.p.x, p.y - st.p.y); st.p = p; touch(); draw(s);
    } else preview(st.edge ? along(s, p, st.edge, st.lw) : p, e.shiftKey);
  };
  c.onpointerup = c.onpointercancel = () => {
    if (st && st.k === 'ruler') { RULER.endDrag(); drawRuler(); }
    if (st && st.k === 'draw' && s.tmp) {
      const m = s.tmp, b = boxOf(m); s.tmp = null;
      if (m.t === 'pen' || Math.max(b.w, b.h) * scale(s) > 4) { snap(s); marks(s).push(m); touch(); }
      draw(s);
    }
    st = null;
  };
}
addEventListener('keydown', e => {
  if (!A || $('#home').classList.contains('show') || e.isComposing) return;
  if (e.altKey) { if (/^[1-3]$/.test(e.key)) { e.preventDefault(); toggle(PANES[e.key - 1]); } return; }
  if (locked() || /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) { if (k === 'z' && !e.shiftKey) { e.preventDefault(); back(UNDO, REDO); } else if (k === 'y' || k === 'z') { e.preventDefault(); back(REDO, UNDO); } return; }
  if (!SET.open.includes(1)) return;
  if ((k === 'delete' || k === 'backspace') && SEL) { const s = SEL.s, a = marks(s); snap(s); a.splice(a.indexOf(SEL.m), 1); SEL = null; touch(); draw(s); return; }
  const t = TOOLS.find(x => x[2].toLowerCase() === k); if (t) setTool(t[0]);
});

/* ---------- 解答用紙（どの問題でも同じ、空白のメモ帳） ---------- */
// v1.0.0 の欄ごとの答えは、欄の名前を付けて 1 つにつないで見せる
const textOf = a => a.ans.free !== undefined ? a.ans.free : Object.entries(a.ans).filter(x => x[1]).map(([k, v]) => '【' + k + '】' + v).join('\n');
$('#free').oninput = () => { A.ans.free = $('#free').value; touch(); };

/* ---------- 問題を選ぶ・履歴 ---------- */
const day = t => { const d = new Date(t); return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + '（' + '日月火水木金土'[d.getDay()] + '）' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
const BOOKS = D.groups.map(([n, b]) => [n, x => b.includes(x.book)]);   // 一覧の上のボタン。名前と本は 問題データ.js
/* 正解・不正解は自分で付ける（a.res ＝ 'o'・'x'・まだなら無し）。正答率＝○ ÷（○＋×） */
const resBtns = (a, set) => [['o', '○', '正解'], ['x', '×', '不正解']].map(([v, t, n]) => { const b = el('button', { className: 'res ' + v + (a.res === v ? ' on' : ''), title: n + '（もう一度押すと取り消し）', onclick: () => set(a.res === v ? undefined : v) }, t); b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', a.res === v); return b; });
// 問題の一覧の表。行を押すとその問題の記録が下に出る。［▶ 解く］ですぐ始まる
function qTable(qs, q, all) {
  const by = {}, c = (...x) => el('td', { className: 'n' }, ...x); for (const a of all) (by[a.q] = by[a.q] || []).push(a);
  const tb = el('tbody', {}, ...qs.map(x => {
    const l = by[x.id] || [], o = l.filter(a => a.res === 'o').length, m = o + l.filter(a => a.res === 'x').length, z = l[l.length - 1];
    return el('tr', { className: x === q ? 'on' : '', onclick: () => { SET.q = x.id; saveSet(); home(); } },
      c(el('button', { title: 'まっさらな問題で始める', onclick: e => { e.stopPropagation(); SET.q = x.id; start(x, Math.max(0, ...l.map(a => a.no)) + 1); } }, '▶ 解く')),
      el('td', {}, x.name), c(l.length ? l.length + ' 回' : '－'), c(m ? Math.round(o / m * 100) + '％（' + o + '／' + m + '）' : '－'),
      el('td', { className: 'n ' + (z && z.res || '') }, z && z.res ? (z.res === 'o' ? '○' : '×') : '－'), c(z ? day(z.start).replace(/ ?\d+:\d+$/, '') : '－'));
  }));
  return el('div', { className: 'ql' }, el('table', {}, el('thead', {}, el('tr', {}, ...['', '問題', '解いた回数', '正答率（○／採点した回）', '前回', '最後に解いた日'].map(t => el('th', {}, t)))), tb));
}
async function home() {
  closeText();
  if (A) { tick(); running = false; await flush(); if (dirty && !confirm('まだ保存できていない書き込みがあります。このまま一覧へ移ると消えます。移りますか？')) { drawHead(); return; } }
  A = Q = null; dirty = tdirty = stuck = false; tellZu();
  if (window.AutoUpdate) AutoUpdate.idle();   // 公開版：解いている間に届いた新しい版は、ここで入れかわる
  const all = await allAttempts(), q = D.qs.find(x => x.id === SET.q) || D.qs[0], mine = all.filter(a => a.q === q.id), no = Math.max(0, ...mine.map(a => a.no)) + 1;
  const tb = el('table', {}, el('tr', {}, ...['', '回', '結果', 'はじめた日時', '時間', '書いた答え（はじめの方）', ''].map(t => el('th', {}, t))));
  const n = (...c) => el('td', { className: 'n' }, ...c);
  for (const a of mine.slice().reverse()) tb.append(el('tr', {},
    n(el('button', { onclick: () => openAttempt(a) }, '開く')), n(a.no + '回目'), n(...resBtns(a, async v => { try { await put(Object.assign(a, { res: v })); } catch (e) { alert('記録できませんでした：' + e.message); } home(); })), n(day(a.start)), n(hms(a.ms)),
    el('td', {}, textOf(a).replace(/\s+/g, ' ').slice(0, 80)),
    n(el('button', { onclick: async () => { if (!confirm(q.name + ' の ' + a.no + '回目（' + day(a.start) + '）の答え・書き込みを消します。元に戻せません。消しますか？')) return; await write(st => st.delete(a.id)); Backup.gone(a.id); home(); } }, '🗑 消す'))));
  const g = Backup.url() ? [el('button', { onclick: () => Backup.send() }, '☁ 今すぐ Google に控える'), el('button', { onclick: () => Backup.pull() }, '☁ Google から戻す')] : [];
  const sf = $('#sfMount') || el('span', { id: 'sfMount' }), inp = el('input', { type: 'file', accept: '.json', hidden: true, onchange: () => inp.files[0] && restoreFile(inp.files[0]) });
  const book = BOOKS.findIndex(([, f]) => f(q)), list = qTable(D.qs.filter(BOOKS[book][1]), q, all), old = $('.ql'), top = old && +old.dataset.b === book && old.clientHeight ? old.scrollTop : -1; list.dataset.b = book;
  $('#home .in').replaceChildren(el('h1', {}, '記述ドリル'),
    el('div', { className: 'bk' }, ...BOOKS.map(([n, f]) => el('button', { className: f(q) ? 'on' : '', onclick: () => { const l = all.filter(a => f(D.qs.find(x => x.id === a.q) || {})).pop(); SET.q = l ? l.q : D.qs.find(f).id; saveSet(); home(); } }, n))),
    list,
    el('button', { id: 'bNew', className: 'main', onclick: () => start(q, no) }, '▶ ' + no + '回目をはじめる（まっさらな問題で）'), el('b', { className: 'qn' }, q.name),
    mine.length ? tb : el('p', { className: 'note' }, 'この問題の記録はまだありません。'),
    el('p', { className: 'note' }, '記録は、このパソコンのブラウザの中に自動で残ります。' + (Backup.url() ? 'Google スプレッドシート「記述ドリルの記録」にも、2 分ごとと一覧に戻ったときに自動で控えます。' : '')),
    el('div', { className: 'file' }, ...g, el('span', { id: 'bk', className: 'note' }, Backup.msg())), el('p', { className: 'note' }, 'ファイルで控えるとき：'),
    el('div', { className: 'file' }, sf, el('button', { onclick: backup }, '💾 ぜんぶの記録を控えに保存'), el('button', { onclick: () => inp.click() }, '📂 控えを読み込む'), inp, el('span', { className: 'note' }, '版 ' + VER)));
  $('#home').classList.add('show'); drawHead(); Backup.send();
  const on = $('.ql tr.on'); list.scrollTop = top >= 0 ? top : on.offsetTop - list.clientHeight / 2;   // 行を押しただけなら、表は動かさない
}
async function start(q, no) {
  const n = Date.now();
  SET.open = [1, 3]; saveSet();
  await openAttempt({ id: q.id + '_' + n, q: q.id, no, start: n, ms: 0, marks: {}, ans: {}, rev: 0 });
  setRun(true); flush();   // すぐ保存する（図面の窓がこの回を開けるように）
}
async function openAttempt(a) {
  Q = D.qs.find(x => x.id === a.q); A = a; stuck = dirty = tdirty = running = false; k4 = 'kaito';
  if (SET.open.includes(4)) SET.open = [1, 3];   // 開いたとたんに答えが見えないように
  saveSet(); $('#home').classList.remove('show');
  buildAll(); for (const p of PANES) scr(p)._r = 0;
  layout(); tellZu();
}
$('#bHome').onclick = home;
async function backup() {
  const d = new Date(), n = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  await SaveFolder.save(new Blob([JSON.stringify({ app: 'kijutsu-drill', ver: 1, attempts: await allAttempts() })], { type: 'application/json' }), '記述ドリル_控え_' + n + '.json');
}
async function restoreFile(f) {
  let j = null; try { j = JSON.parse(await f.text()); } catch (e) { /* 下で知らせる */ }
  const ok = a => a && typeof a.id === 'string' && D.qs.some(q => q.id === a.q) && [a.start, a.ms, a.no, a.rev].every(Number.isFinite) && [a.marks, a.ans].every(x => x && typeof x === 'object');
  if (!j || j.app !== 'kijutsu-drill' || !Array.isArray(j.attempts) || !j.attempts.every(ok)) { alert('記述ドリルの控えではないようです。何も変えていません。'); home(); return; }
  await mergeIn(j.attempts);
}
async function mergeIn(list, quiet) {
  const now = new Map((await allAttempts()).map(a => [a.id, a])), add = list.filter(a => !now.has(a.id)), up = list.filter(a => now.has(a.id) && a.rev > now.get(a.id).rev);
  if (!add.length && !up.length) { if (!quiet) alert('新しい記録はありませんでした。'); home(); return; }
  if (!confirm('新しい記録 ' + add.length + ' 件を足し、' + up.length + ' 件を控えの新しい方に入れかえます。よいですか？')) { home(); return; }
  // 2 台で別々に解いたときは、はじめた日時の順に「○回目」を振り直す
  // 読み直してから書く（確かめている間に、図面の窓が保存していることがある）
  await write(st => { const g = st.getAll(); g.onsuccess = () => {
    const all = new Map(g.result.map(a => [a.id, a])), seq = {}; for (const a of [...add, ...up]) { const o = all.get(a.id); if (!o || a.rev > o.rev) all.set(a.id, a); }
    for (const a of [...all.values()].sort((x, y) => x.start - y.start)) st.put(Object.assign(a, { no: seq[a.q] = (seq[a.q] || 0) + 1 }));
  }; });
  home();
}
home().then(() => SaveFolder.init({ app: '記述ドリル', id: 'kijutsu_drill', mount: '#sfMount' })).catch(e => { $('#home').classList.add('show'); $('#home .in').textContent = '記録を開けませんでした：' + ((e && e.message) || e); });
