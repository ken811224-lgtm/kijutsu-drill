'use strict';
/* 公開版のはじめ：つなぎ先（Google の URL）と問題の一覧は、ここには入っていない
   ・つなぎ先 … 自分だけの「つなぐリンク」（…#setup=…）を 1 回開くと、このブラウザに覚える（# より後ろはサーバーへ送られない）
   ・問題の一覧 … Google から受け取り、このブラウザにしまう。次からはすぐ開き、うしろで新しいものを見に行く */
(() => {
  const K = 'kijutsu.conn', KD = 'kijutsu.data', box = document.querySelector('#home .in'), load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const ok = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
  const inUse = () => typeof A !== 'undefined' && !!A;
  function read(t) {   // つなぐリンクを読む。使えないものは null
    const m = /setup=([\w-]+)/.exec(t || ''); if (!m) return null;
    try { const c = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); return ok(c.i) && (c.g === '' || ok(c.g)) ? { g: c.g, i: c.i } : null; } catch (e) { return null; }
  }
  function say(t, ...more) { document.querySelector('#home').classList.add('show'); const h = document.createElement('h1'), p = document.createElement('p'); h.textContent = '記述ドリル'; p.textContent = t; box.replaceChildren(h, p, ...more); }
  function button(t, f) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; return b; }
  function ask(t) {
    const i = document.createElement('input'); i.type = 'password'; i.style.cssText = 'width:60%;margin-right:8px;padding:6px'; i.setAttribute('aria-label', 'つなぐリンク');
    say(t, i, button('つなぐ', () => { const c = read(i.value); if (c) start(c, true); else { alert('つなぐリンクではないようです。'); i.select(); } }));
  }
  async function getData(c) {
    const r = await fetch(c.i, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'data' }) }), j = JSON.parse(await r.text());
    if (!j.ok || !j.data || !Array.isArray(j.data.qs)) throw new Error(j.error || '問題の一覧を読めませんでした'); return j.data;
  }
  const script = s => new Promise((res, rej) => { const e = document.createElement('script'); e.src = s; e.onload = res; e.onerror = () => rej(new Error(s + ' を読めませんでした')); document.body.append(e); });
  async function start(c, first) {
    let d = load(KD); const had = !!d;
    try {
      if (!d || first) { say('Google から問題の一覧を受け取っています…'); d = await getData(c); localStorage.setItem(KD, JSON.stringify(d)); }
      localStorage.setItem(K, JSON.stringify(c));
      Object.assign(window, { DRILL: d, DRILL_GAS: c.g, DRILL_IMG: c.i, DRILL_WEB: true });
      for (const s of ['img.js', 'common.js', 'backup.js', 'app.js']) await script(s);
    } catch (e) { say('開けませんでした：' + (e instanceof TypeError ? 'インターネットか Google につながりません' : e.message), button('もう一度', () => location.reload())); return; }
    if (first) { if (c.g) Backup.pull(true); return; }
    if (had) getData(c).then(n => { const t = JSON.stringify(n); if (t !== localStorage.getItem(KD)) { localStorage.setItem(KD, t); if (!inUse()) location.reload(); } }).catch(() => { /* 圏外など。しまってある一覧で続ける */ });
  }
  AutoUpdate.start({ isBusy: inUse, onWaiting: () => { const s = document.querySelector('#saved'); if (s) s.title = '新しい版が届きました。［問題・履歴］に戻ると入れかわります'; } });
  const h = location.hash, c = read(h); if (h) history.replaceState(null, '', location.pathname);
  if (c) start(c, JSON.stringify(c) !== localStorage.getItem(K) || !load(KD));   // アイコン（つなぐリンク入り）で毎回開いても、つないであればすぐ開く
  else if (load(K)) start(load(K), false);
  else ask(h ? 'つなぐリンクが読めませんでした。もう一度開くか、下に貼り付けてください。' : 'はじめに 1 回だけ、自分用の「つなぐリンク」を開くか、下に貼り付けてください。');
})();
