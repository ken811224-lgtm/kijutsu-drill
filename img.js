'use strict';
/* 本の画像を出す。①このパソコンの画像フォルダ（ドリルの隣にあれば） → ②一度見てしまってあるもの → ③Google ドライブ の順
   ドライブの画像は gas-image\Code.js が渡す。URL は 保存先.js の DRILL_IMG（公開しない） */
const BookImg = (() => {
  const url = () => window.DRILL_IMG || '', local = {}, wait = new Map(), q = []; let run = 0, dbp = null, live = [];
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('kijutsu-image', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); };
  }));
  const ask = f => db().then(d => new Promise((res, rej) => { const t = d.transaction('img', 'readwrite'), r = f(t.objectStore('img')); t.oncomplete = () => res(r.result); t.onabort = t.onerror = () => rej(t.error); }));
  async function drive(book, n) {
    let r, j;
    try { r = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'img', book, n }) }); }
    catch (e) { throw new Error(navigator.onLine ? 'Google ドライブの画像につながりません（はじめの許可がまだか、つながりません）' : 'インターネットにつながっていません'); }
    try { j = JSON.parse(await r.text()); } catch (e) { throw new Error('Google ドライブの許可がまだのようです'); }
    if (!j.ok) throw new Error(j.error);
    const s = atob(j.data), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return new Blob([a], { type: j.mime });
  }
  function next() { while (run < 4 && q.length) { const f = q.shift(); run++; f().finally(() => { run--; next(); }); } }
  // しまってあればそれ、なければドライブから（同時に 4 枚まで。同じ画像は 1 回だけ頼む）
  function blob(book, n, first) {
    const k = book + '/' + n;
    if (!wait.has(k)) wait.set(k, (async () => {
      const b = await ask(s => s.get(k)).catch(() => null); if (b) return b;
      if (!url()) throw new Error('画像のフォルダが「記述ドリル」の隣にありません');
      const g = await new Promise((res, rej) => { q[first ? 'unshift' : 'push'](() => drive(book, n).then(res, rej)); next(); });
      ask(s => s.put(g, k)).catch(() => {}); return g;
    })().finally(() => wait.delete(k)));
    return wait.get(k);
  }
  // im に画像を入れる。say(文) は読んでいる間・だめだったときの知らせ（'' で消す）
  async function show(im, book, n, path, say) {
    if (window.DRILL_WEB) local[book] = false;   // 公開版の隣には画像が無い
    if (local[book] !== false) {
      const ok = await new Promise(res => { im.onload = () => res(true); im.onerror = () => res(false); im.src = path; });
      if (ok) { local[book] = true; return; }
      if (!local[book]) local[book] = false;
    }
    say('Google ドライブから読んでいます…');
    try {
      const u = URL.createObjectURL(await blob(book, n, true)); live.push(u);
      im.onload = () => say(''); im.onerror = () => say('画像を開けませんでした'); im.src = u;
    } catch (e) { say(e.message, () => show(im, book, n, path, say)); }
  }
  const ahead = (book, ns) => { if (local[book] === false) for (const n of ns) blob(book, n).catch(() => {}); };   // 先に読んでおく
  const clear = () => { live.forEach(u => URL.revokeObjectURL(u)); live = []; q.length = 0; wait.clear(); };
  return { show, ahead, clear };
})();
