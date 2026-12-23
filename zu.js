'use strict';
/* 図面.html：答案構成の作図だけの画面。部品と動きは 作図.js（Cad）、保存や定規は 共通.js
   記述ドリル.html で開いている回（localStorage の kijutsu.now）の紙が自動で出る。問題を開いていないときは「問題なしの紙」 */
const SET = Object.assign({ zoom: { 2: 1 } }, read('kijutsu.zu'));
const saveSet = () => localStorage.setItem('kijutsu.zu', JSON.stringify(SET));
const drawBar = () => Cad.bar(), cursorNow = () => Cad.cursor();
setupPane(2);

function show(a, now) {
  closeText();
  for (const s of SURF) seen.unobserve(s.el);
  A = a; dirty = stuck = false; SURF = []; UNDO.length = REDO.length = 0; SEL = null; RS = null; RULER.on = false;
  const free = a.id === 'free';
  $('#ttl').textContent = free ? '問題なしの紙' : now.name + '　' + now.no + '回目';
  $('#hint').textContent = free ? '記述ドリルで問題を開くと、その回の紙に変わります' : '';
  $('#bClear').hidden = !free; $('#saved').textContent = ''; $('#saved').className = '';
  // 紙は横の A4（表と裏）。v1.1.0 までに縦の紙へ下の方まで書いた回だけは、切れないように縦のまま
  const tall = ['k1', 'k2'].some(k => (a.marks[k] || []).some(m => { const b = boxOf(m); return b.y + b.h > 2100; }));
  scr(2).replaceChildren(...[['k1', '表'], ['k2', '裏']].map(([k, n]) => {
    const d = el('div', { className: 'page' }); d._W = tall ? 2100 : 2970; d._H = tall ? 2970 : 2100;
    d.append(el('span', { className: 'no' }, n)); surf(d, 2, k, Cad.bind); return d;
  }));
  Cad.open(free ? Cad.st.tab : now.tab); Cad.bar();
  sizePages(); scr(2)._r = 0; scr(2).scrollTop = 0; redrawAll();
}
async function getOne(id) { const d = await db(); return new Promise((res, rej) => { const r = d.transaction('attempts').objectStore('attempts').get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }

/* 開いている回が変わったら、今の紙を保存してからその回の紙に変える */
let seenNow = null, busy = false;
async function follow() {
  const t = localStorage.getItem('kijutsu.now'); if (busy || !t || t === seenNow) return;
  busy = true;
  try {
    const now = JSON.parse(t); if (A) { closeText(); await flush(); }
    if (dirty) return;   // 保存できていない紙は、消さずに出したままにする
    const a = await getOne(now.id); if (!a) return;   // まだ保存の前。次の見回りで開く
    if (!A || A.id !== a.id || (A.rk || 0) !== (a.rk || 0)) show(a, now);
    seenNow = t; sessionStorage.setItem('kijutsu.zu', t);
  } catch (e) { $('#saved').className = 'bad'; $('#saved').textContent = '開けません：' + ((e && e.message) || e); }
  finally { busy = false; }
}
addEventListener('storage', e => { if (e.key === 'kijutsu.now') follow(); });
setInterval(follow, 1000);

$('#bClear').onclick = () => { closeText(); for (const s of SURF) if (marks(s).length) { snap(s); A.marks[s.key] = []; } Cad.clear(); touch(); redrawAll(); };
addEventListener('keydown', e => {
  if (!A || e.isComposing || e.altKey || /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'z' && !e.shiftKey) back(UNDO, REDO); else back(REDO, UNDO); return; }
  Cad.key(e);
});
addEventListener('visibilitychange', () => { if (document.hidden) { flush(); if (window.AutoUpdate) AutoUpdate.idle(); } });
addEventListener('pagehide', flush);

(async () => {
  if (window.AutoUpdate) AutoUpdate.start({ isBusy: () => !document.hidden, beforeReload: flush });   // 公開版：見ている間は入れかえない
  await follow();
  let last = null; try { last = JSON.parse(sessionStorage.getItem('kijutsu.zu')); } catch (e) { /* なし */ }
  if (!A && last) { const a = await getOne(last.id).catch(() => null); if (a && !A) show(a, last); }   // 読み込み直したとき：さっきの紙
  if (!A) show({ id: 'free', marks: read('kijutsu.free') || {} });
})();
