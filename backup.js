'use strict';
/* 記録を Google スプレッドシート「記述ドリルの記録」へ控える。送り先の URL は 保存先.js（公開しない）
   変わった回だけを送る。送ったかどうかは、回ごとの rev で見る。シートに書くのは gas-deploy\Code.js */
const Backup = (() => {
  const url = () => window.DRILL_GAS || '', load = (k, d) => JSON.parse(localStorage.getItem(k) || d);
  let busy = false, msg = '';
  const show = m => { msg = m; const e = document.querySelector('#bk'); if (e) e.textContent = m; };
  const hm = () => { const t = new Date(); return t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0'); };
  async function call(body) {
    const r = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
    let j; try { j = JSON.parse(await r.text()); } catch (e) { throw new Error('Google の許可がまだのようです'); }
    if (!j.ok) throw new Error(j.error || 'うまくいきませんでした');
    return j;
  }
  // 許可がまだのときも、ブラウザからは「つながらない」と同じに見える
  const why = e => !(e instanceof TypeError) ? e.message : navigator.onLine ? 'Google 側の許可（はじめに 1 回）がまだか、つながりません' : 'インターネットにつながっていません（つながったら送ります）';
  async function send() {
    if (!url() || busy) return; busy = true;
    try {
      const sent = load('kijutsu.sent', '{}'), del = load('kijutsu.del', '[]'), list = (await allAttempts()).filter(a => sent[a.id] !== a.rev);
      if (!list.length && !del.length) { if (!msg) show('☁ 控えは最新です'); return; }
      show('☁ 送っています…');
      for (let i = 0; i < list.length || (i === 0 && del.length); i += 5) {
        const part = list.slice(i, i + 5);
        await call({ action: 'save', del: i ? [] : del, rows: part.map(a => ({ id: a.id, rev: a.rev, name: D.qs.find(q => q.id === a.q).name, no: a.no, start: a.start, ms: a.ms, text: textOf(a), json: JSON.stringify(a) })) });
        const now = load('kijutsu.sent', '{}'); for (const a of part) now[a.id] = a.rev; localStorage.setItem('kijutsu.sent', JSON.stringify(now));
        if (!i) localStorage.setItem('kijutsu.del', JSON.stringify(load('kijutsu.del', '[]').filter(x => !del.includes(x))));
      }
      show('☁ Google に控えた ' + hm());
    } catch (e) { show('☁ 控えを送れません：' + why(e)); }
    finally { busy = false; }
  }
  async function pull(quiet) {
    show('☁ 読んでいます…');
    try { const j = await call({ action: 'pull' }); show(''); await mergeIn(j.rows.map(x => JSON.parse(x)), quiet === true); }
    catch (e) { show('☁ 戻せません：' + why(e)); }
  }
  function gone(id) { const d = load('kijutsu.del', '[]'); d.push(id); localStorage.setItem('kijutsu.del', JSON.stringify(d)); }
  setInterval(send, 120000); addEventListener('online', send);
  return { send, pull, gone, url, msg: () => msg };
})();
