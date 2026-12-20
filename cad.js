'use strict';
/* ② 答案構成用紙の作図。記述ドリル.js より先に読み込む（中の関数は、使うときに 記述ドリル.js の関数を呼ぶ）
   座標は紙の点（横 A4＝2970×2100、0.1mm）。方眼は 5mm＝50、吸い付きはその半分の 25。
   図形の形は、本の「使用する図形と意味」「役員等で使用する記号」に合わせてある */
const Cad = (() => {
  const G = 50, S = 25, FS = 56, FD = 46, RED = '#dc2626';
  const st = { tool: 'sel', color: '#111827', thick: 1, fill: false, grid: true, snap: true, tab: 'fudo' };
  let sel = [], ghost = null, form = null, clip = null, last = null, space = false, band = null, yaku = { yk: '', m: '○' };

  /* ---------- 部品 ---------- */
  // f：入力欄 [記録の名前, 見出し, 選ぶもの]。up＝線の上（甲区）・dn＝線の下（乙区）
  const K = {
    base: { n: '不動産と線', w: 2700, h: 0, f: [['s', '地積・床面積'], ['b', '地番・家屋番号'], ['z', '種類', ['土地', '建物', '区分建物', '敷地権の土地']]] },
    own: { n: '所有権', side: 'up', w: 200, h: 100, f: [['s', '名前（共有はスペースで区切る）', 'names'], ['r', '持分（スペースで区切る）'], ['d', '受付の日付']] },
    kari: { n: '仮登記', side: 'up', w: 200, h: 200, f: [['s', '名前', 'names'], ['r', '1号・2号', ['1', '2']], ['d', '始期・条件']] },
    teito: { n: '抵当権', side: 'dn', w: 200, h: 100, f: [['s', '担保権者', 'names'], ['a', '債務者', 'names'], ['d', '受付の日付'], ['e', '債権額など']] },
    ne: { n: '根抵当権', side: 'dn', w: 350, h: 150, f: [['s', '担保権者', 'names'], ['a', '債務者', 'names'], ['d', '受付の日付'], ['e', '極度額など']] },
    riyo: { n: '利用権', side: 'dn', w: 250, h: 100, f: [['s', '権利者', 'names'], ['a', '存続期間の満了日'], ['d', '受付の日付・死・消 など']] },
    shikiU: { n: '敷地権の旨（甲区）', side: 'up', w: 100, h: 150, f: [['d', '日付']] },
    shikiD: { n: '敷地権の旨（乙区）', side: 'dn', w: 100, h: 150, f: [['d', '日付']] },
    num: { n: '件数', w: 75, h: 75, f: [['s', '何件目']] },
    yaku: { n: '役員', w: 1200, h: 0, f: [['yk', '役職', ['', '代', 'カ', '会', 'さ', '特', '清', '代清', 'とカ']], ['s', '氏名', 'names'], ['m', '記号', ['○', '●']]] },
    date: { n: '日付の縦線', w: 250, h: 1000, f: [['s', '日付']] },
    maru: { n: '丸に文字', w: 100, h: 100, f: [['s', '文字']] },
  };
  const svg = p => '<svg viewBox="0 0 30 20" width="30" height="20" fill="none" stroke="currentColor" stroke-width="1.6">' + p + '</svg>';
  const L = y => '<path d="M1 ' + y + 'H29" opacity=".45"/>';
  // [道具, 名前, キー, 絵]
  const COMMON = [
    ['sel', '選ぶ・動かす', 'V', '<path d="M10 2v14l4-4 3 6 2-1-3-6h5z"/>'], ['line', '線', 'L', '<path d="M3 16L27 4"/>'],
    ['dash', '点線', 'K', '<path d="M2 10H28" stroke-dasharray="4 3"/>'], ['arrow', '矢印', 'A', '<path d="M3 10H26M20 5l6 5-6 5"/>'],
    ['text', '文字', 'T', '<path d="M8 4H22M15 4V17"/>'], ['rect', '四角', 'R', '<path d="M5 4H25V16H5z"/>'],
    ['oval', '丸', 'O', '<ellipse cx="15" cy="10" rx="11" ry="7"/>'], ['pen', 'ペン', 'P', '<path d="M3 14c5-12 8 6 13-4s6 2 11-4"/>'],
    ['hl', '蛍光ペン', 'H', '<path d="M3 10H27" stroke-width="8" opacity=".35"/>'], ['erase', '🧽 消しゴム', 'E', ''],
    ['del', '抹消', 'X', '<path d="M9 5H21V15H9z"/><path d="M4 2L26 18" stroke="' + RED + '"/>'], ['num', '件数 1,2,3', 'N', '<path d="M8 3H22V17H8z"/><path d="M15 6V14"/>']];
  const TABS = {
    fudo: [['base', '不動産と線', '1', L(10) + '<path d="M3 6H9M3 14H9"/>'], ['own', '所有権', '2', L(15) + '<path d="M9 15V6H21V15"/>'],
      ['teito', '抵当権', '3', L(5) + '<path d="M9 5V14H21V5"/>'], ['ne', '根抵当権', '4', L(5) + '<path d="M6 5L15 16L24 5"/>'],
      ['kari', '仮登記', '5', L(18) + '<path d="M9 18V3H21V18M9 10H21"/>'], ['riyo', '利用権', '6', L(5) + '<path d="M7 5c0 12 16 12 16 0"/>'],
      ['arc0', '共同担保・放棄', '7', '<path d="M5 4c0 16 20 16 20 0"/>'], ['arc1', '順位譲渡・買戻', '8', '<path d="M5 4c0 14 18 16 20 2M21 8l4-3 3 5"/>'],
      ['arc2', '順位変更', '9', '<path d="M5 5c1 14 19 14 20 0M2 9l3-5 4 4M21 8l4-4 3 5"/>'], ['mei', '名変', 'M', '<path d="M5 17V9H17V17M14 11L23 3"/>'],
      ['shikiU', '敷地権 甲区', 'S', L(17) + '<path d="M13 17V4M17 17V4"/>'], ['shikiD', '敷地権 乙区', 'D', L(4) + '<path d="M13 4V17M17 4V17"/>']],
    sho: [['yaku', '役員と任期', '1', '<path d="M2 7L5 13L8 7"/><circle cx="13" cy="10" r="2.5"/><path d="M16 10H29"/>'], ['ring', '○ 就任', '2', '<circle cx="15" cy="10" r="5"/>'],
      ['dot', '● 重任', '3', '<circle cx="15" cy="10" r="5" fill="currentColor"/>'], ['cross', '✕ 退任', '4', '<path d="M10 5L20 15M20 5L10 15"/>'],
      ['dash', '権利義務', '5', '<path d="M2 10H28" stroke-dasharray="4 3"/>'], ['date', '日付の縦線', '6', '<path d="M8 4H22"/><path d="M15 8V19" stroke-dasharray="2 2"/>'],
      ['maru', '丸に文字', '7', '<ellipse cx="15" cy="10" rx="9" ry="7"/>'], ['m:券', '券', '', ''], ['m:非・中', '非・中', '', ''], ['m:非・大', '非・大', '', ''], ['m:公・中', '公・中', '', ''], ['m:公・大', '公・大', '', '']],
  };
  const TIP = { base: '押した所から右へ線を引く。線の上が甲区、下が乙区', own: '線の近くを押すと、線の上に乗る。名前をスペースで区切ると共有', teito: '線の近くを押すと、線の下に付く。今ある担保の下を押すと、移転・確定後としてその下に付く', ne: '確定前の根抵当権。確定後は、この下に［抵当権］を置く', arc0: '部品から部品へドラッグ', arc1: '部品から部品へドラッグ（矢印つき）。処分制限の登記にも', arc2: '部品から部品へドラッグ（両方に矢印）', mei: '部品を押すと「名変」が付く。もう一度で取れる', del: '部品や文字を押すと斜線が付く。もう一度で取れる', num: '申請の順番。押すたびに 1、2、3…', yaku: '押すと名前を入れる欄が出る。Enter で次の人の行が下にできる', sel: '囲んでまとめて選ぶ。ダブルクリックで中身を直す。右ドラッグで紙を動かす' };

  /* ---------- 形 ---------- */
  const R = v => Math.round(v * 10) / 10, sn = (v, e) => st.snap && !(e && e.altKey) ? Math.round(v / S) * S : R(v);
  const words = t => (t || '').split(/[\s　]+/).filter(Boolean);
  const uid = () => Math.random().toString(36).slice(2, 9);
  const tw = (t, fs) => textSize({ s: t || '', fs }).w;
  const yakuLabel = m => ((m.yk || '').length * 66) + tw(m.s, FS) + 60;
  function fit(m) {   // 文字に合わせて幅を広げる（自分で幅を変えた部品はそのまま）
    if (m.W) return;
    const d = K[m.k], up = v => Math.ceil(v / G) * G;
    if (/^(own|teito|kari|riyo)$/.test(m.k)) { const a = words(m.s); m.w = Math.max(d.w, up(Math.max(...a.map(x => tw(x, FS)), 0) + 40) * Math.max(1, a.length)); if (m.k === 'riyo') m.w = Math.max(d.w, up(tw(m.s, FS) + 100)); }
    else if (m.k === 'ne') m.w = Math.max(d.w, up(tw(m.s, FS) * 1.5 + 100));
    else if (m.k === 'maru') m.w = Math.max(d.w, up(tw(m.s, FS) + 40));
  }
  function box(m) {
    if (m.t === 'arc') { const p = curve(m), x = p.map(a => a[0]), y = p.map(a => a[1]), a = Math.min(...x), b = Math.min(...y); return { x: a, y: b, w: Math.max(...x) - a, h: Math.max(...y) - b }; }
    if (m.k === 'base') return { x: m.x, y: m.y - 70, w: m.w, h: 140 };
    if (m.k === 'yaku') { const l = yakuLabel(m); return { x: m.x - l, y: m.y - 35, w: l + m.w, h: 70 }; }
    if (m.k === 'date') return { x: m.x, y: m.y - 35, w: m.w, h: m.h + 35 };
    return { x: m.x, y: m.y, w: m.w, h: m.h };
  }
  function curve(m) { const a = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; a.push([u * u * m.x1 + 2 * u * t * m.cx + t * t * m.x2, u * u * m.y1 + 2 * u * t * m.cy + t * t * m.y2]); } return a; }
  function hit(m, p, tol) {
    if (m.t === 'arc') return MarkTools.eraseHit({ t: 'pen', lw: 5, pts: curve(m) }, p, tol, boxOf);
    if (m.t === 'ring') return MarkTools.eraseHit(Object.assign({}, m, { t: 'dot' }), p, tol, boxOf);
    if (m.t !== 'part') return MarkTools.eraseHit(m, p, tol, boxOf);
    const b = box(m);
    if (m.k === 'base') return p.x >= b.x && p.x <= b.x + b.w && (p.x < m.x + 200 ? p.y >= b.y && p.y <= b.y + b.h : Math.abs(p.y - m.y) <= tol + 4);
    if (m.k === 'yaku') return p.x >= b.x && p.x <= b.x + b.w && Math.abs(p.y - m.y) <= (p.x < m.x + 20 ? 35 : tol + 4);
    if (m.k === 'date') return p.y < m.y + 35 ? p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y : p.y <= m.y + m.h && Math.abs(p.x - m.x - m.w / 2) <= tol;
    return p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol;
  }
  function pick(s, p) {   // 上にある物から。線は部品の下になりやすいので後回し
    const a = marks(s).slice().reverse(), tol = 9 / scale(s);
    return a.find(m => m.k !== 'base' && m.k !== 'date' && hit(m, p, tol)) || a.find(m => hit(m, p, tol)) || null;
  }

  /* ---------- 描く ---------- */
  function T(g, t, x, y, fs, al) { if (!t) return; g.font = fs + FONT; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); }
  const path = (g, ...p) => { g.beginPath(); p.forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.stroke(); };
  function head(g, x, y, a) { g.beginPath(); for (const d of [2.65, -2.65]) { g.moveTo(x, y); g.lineTo(x + 36 * Math.cos(a + d), y + 36 * Math.sin(a + d)); } g.stroke(); }
  function maru(g, t, x, y) { g.beginPath(); g.arc(x, y, 30, 0, 7); g.stroke(); T(g, t, x, y + 2, 42); }
  function mark(g, m) {
    g.save(); g.strokeStyle = g.fillStyle = m.c; g.lineWidth = m.lw || 5; g.lineCap = g.lineJoin = 'round';
    if (m.t === 'arc') {
      g.beginPath(); g.moveTo(m.x1, m.y1); g.quadraticCurveTo(m.cx, m.cy, m.x2, m.y2); g.stroke();
      if (m.ar) head(g, m.x2, m.y2, Math.atan2(m.y2 - m.cy, m.x2 - m.cx)); if (m.ar === 2) head(g, m.x1, m.y1, Math.atan2(m.y1 - m.cy, m.x1 - m.cx));
    } else if (m.t === 'ring') { g.beginPath(); g.arc(m.x + m.w / 2, m.y + m.h / 2, m.w / 2, 0, 7); g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; g.stroke(); }
    else {
      const { x, y, w, h } = m, cx = x + w / 2, a = words(m.s);
      if (m.k === 'own') {
        const n = Math.max(1, a.length), r = words(m.r), c = w / n;
        path(g, [x, y + h], [x, y], [x + w, y], [x + w, y + h]); for (let i = 1; i < n; i++) path(g, [x + c * i, y], [x + c * i, y + h]);
        a.forEach((t, i) => T(g, t, x + c * (i + .5), y + h / 2 + 2, FS)); r.forEach((t, i) => T(g, t, x + c * (i + .5), y - 28, FD)); T(g, m.d, cx, y - (r.length ? 80 : 28), FD);
      } else if (m.k === 'kari') { path(g, [x, y + h], [x, y], [x + w, y], [x + w, y + h]); path(g, [x, y + h / 2], [x + w, y + h / 2]); T(g, m.s, cx, y + h * .75 + 2, FS); T(g, m.r, x - 28, y + h / 2, FD); T(g, m.d, cx, y - 28, FD); }
      else if (m.k === 'teito' || m.k === 'ne' || m.k === 'riyo') {
        if (m.k === 'teito') { const n = Math.max(1, a.length), c = w / n; path(g, [x, y], [x, y + h], [x + w, y + h], [x + w, y]); for (let i = 1; i < n; i++) path(g, [x + c * i, y], [x + c * i, y + h]); a.forEach((t, i) => T(g, t, x + c * (i + .5), y + h / 2 + 2, FS)); }
        else if (m.k === 'ne') { path(g, [x, y], [cx, y + h], [x + w, y]); T(g, a.join(' '), cx, y + h * .3, FS); }
        else { g.beginPath(); g.ellipse(cx, y, w / 2, h, 0, 0, Math.PI); g.stroke(); T(g, m.s, cx, y + h * .42, FS); }
        T(g, m.a, cx, y - 34, FS); T(g, m.e, cx, y - (m.a ? 92 : 34), FD); T(g, m.d, cx, y + h + 32, FD);
      } else if (m.k === 'shikiU' || m.k === 'shikiD') { path(g, [cx - 14, y], [cx - 14, y + h]); path(g, [cx + 14, y], [cx + 14, y + h]); T(g, m.d, cx, m.k === 'shikiU' ? y - 28 : y + h + 30, FD); }
      else if (m.k === 'num') { path(g, [x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]); T(g, m.s, cx, y + h / 2 + 3, 54); }
      else if (m.k === 'maru') { g.beginPath(); g.ellipse(cx, y + h / 2, w / 2, h / 2, 0, 0, 7); g.stroke(); T(g, m.s, cx, y + h / 2 + 2, FS); }
      else if (m.k === 'date') { T(g, m.s, cx, y, FD); g.save(); g.globalAlpha *= .5; g.lineWidth = 3; g.setLineDash([10, 12]); path(g, [cx, y + 35], [cx, y + h]); g.restore(); }
      else if (m.k === 'yaku') {
        path(g, [x + (m.m === '○' ? 18 : 0), y], [x + w, y]); g.beginPath(); g.arc(x, y, 18, 0, 7); if (m.m === '●') g.fill(); g.stroke();
        T(g, m.s, x - 36, y + 2, FS, 'right'); let q = x - 36 - tw(m.s, FS) - (m.s ? 44 : 34); for (const t of [...(m.yk || '')].reverse()) { maru(g, t, q, y); q -= 66; }
      } else if (m.k === 'base') {
        path(g, [x + 200, y], [x + w, y]); const z = m.z, c = x + 100;
        T(g, m.s, c, y - 26, FD); T(g, m.b, c, y + 28, 40);
        if (z === '建物') path(g, [x + 10, y + 50], [x + 10, y - 58], [x + 190, y - 58], [x + 190, y + 50]);
        if (z === '区分建物') { path(g, [x + 30, y + 22], [x + 30, y - 75], [x + 170, y - 75], [x + 170, y + 22]); path(g, [x + 38, y - 50], [x + 162, y - 50], [x + 162, y - 4], [x + 38, y - 4], [x + 38, y - 50]); path(g, [x + 30, y + 2], [x + 16, y + 2], [x, y + 60], [x + 180, y + 60], [x + 196, y + 2], [x + 170, y + 2]); }
        if (z === '敷地権の土地') path(g, [x + 45, y - 58], [x + 18, y - 58], [x, y + 4], [x + 178, y + 4], [x + 196, y - 58], [x + 155, y - 58]);
      }
      if (m.mei) { path(g, [x + w - 40, y + 30], [x + w + 40, y - 60]); T(g, '名変', x + w + 50, y - 78, FD, 'left'); }
    }
    g.restore();
  }
  function grid(g, s) {
    if (!st.grid) return;
    g.save(); g.lineWidth = 1 / scale(s);
    for (const [d, c] of [[G, '#dbeafe'], [G * 5, '#93c5fd']]) { g.strokeStyle = c; g.beginPath(); for (let x = d; x < s.W; x += d) { g.moveTo(x, 0); g.lineTo(x, s.H); } for (let y = d; y < s.H; y += d) { g.moveTo(0, y); g.lineTo(s.W, y); } g.stroke(); }
    g.restore();
  }
  function over(g, s) {   // 抹消の斜線・置く前の影・選んだ印
    const u = 1 / scale(s);
    for (const m of marks(s)) if (m.del) { const b = boxOf(m); g.save(); g.strokeStyle = RED; g.lineWidth = 7; g.beginPath(); g.moveTo(b.x - 15, b.y - 25); g.lineTo(b.x + b.w + 15, b.y + b.h + 25); g.stroke(); g.restore(); }
    if (ghost && ghost.s === s) { g.save(); g.globalAlpha = .35; drawMark(g, ghost.m); g.restore(); }
    g.save(); g.strokeStyle = '#1d4ed8'; g.lineWidth = 1.5 * u;
    for (const m of sel) if (marks(s).includes(m)) { const b = boxOf(m); g.setLineDash([6 * u, 4 * u]); g.strokeRect(b.x - 5 * u, b.y - 5 * u, b.w + 10 * u, b.h + 10 * u); g.setLineDash([]); if (sel.length === 1) for (const q of handles(m)) { g.fillStyle = '#fff'; g.fillRect(q.x - 5 * u, q.y - 5 * u, 10 * u, 10 * u); g.strokeRect(q.x - 5 * u, q.y - 5 * u, 10 * u, 10 * u); } }
    if (band && band.s === s) { g.setLineDash([5 * u, 4 * u]); g.fillStyle = 'rgba(29,78,216,.08)'; const b = band; g.fillRect(b.x, b.y, b.w, b.h); g.strokeRect(b.x, b.y, b.w, b.h); }
    g.restore();
  }
  // つまむと形が変わる所
  function handles(m) {
    if ('x1' in m) { const a = [{ x: m.x1, y: m.y1, set: p => { m.x1 = p.x; m.y1 = p.y; delete m.f1; } }, { x: m.x2, y: m.y2, set: p => { m.x2 = p.x; m.y2 = p.y; delete m.f2; } }]; if (m.t === 'arc') { const c = curve(m)[12]; a.push({ x: c[0], y: c[1], set: p => { m.cx = 2 * p.x - (m.x1 + m.x2) / 2; m.cy = 2 * p.y - (m.y1 + m.y2) / 2; } }); } return a; }
    if (m.t === 'part') {
      if (m.k === 'num') return []; if (m.k === 'date') return [{ x: m.x + m.w / 2, y: m.y + m.h, set: p => { m.h = Math.max(100, p.y - m.y); } }];
      const min = m.k === 'base' ? 400 : 50; return [{ x: m.x + m.w, y: m.k === 'base' || m.k === 'yaku' ? m.y : m.y + m.h / 2, set: p => { m.w = Math.max(min, p.x - m.x); m.W = 1; } }];
    }
    if (m.t === 'rect' || m.t === 'oval') return [{ x: m.x + m.w, y: m.y + m.h, set: p => { m.w = Math.max(S, p.x - m.x); m.h = Math.max(S, p.y - m.y); } }];
    return [];
  }

  /* ---------- 置く場所を決める（線・今ある部品に吸い付く） ---------- */
  function place(s, p, e, kind) {
    const k = kind.startsWith('m:') ? 'maru' : kind, d = K[k], m = { t: 'part', k, x: 0, y: 0, w: d.w, h: d.h, c: st.color };
    if (kind.startsWith('m:')) { m.s = kind.slice(2); fit(m); }
    if (k === 'base') { m.x = sn(Math.min(p.x, s.W - 900), e); m.y = sn(p.y, e); m.w = s.W - 75 - m.x; m.z = '土地'; return m; }
    if (k === 'yaku') { m.x = sn(p.x, e); m.y = sn(p.y, e); m.w = Math.max(200, s.W - 150 - m.x); m.m = yaku.m; return m; }
    if (k === 'num') m.s = String(1 + Math.max(0, ...['k1', 'k2'].flatMap(q => A.marks[q] || []).filter(q => q.k === 'num').map(q => +q.s || 0)));
    if (k === 'kari') m.r = '2';
    m.x = sn(p.x - m.w / 2, e); m.y = sn(k === 'date' ? p.y : p.y - m.h / 2, e);
    if (!d.side || e.altKey) return m;
    const mid = q => Math.round((q.x + (q.w - m.w) / 2) / S) * S, near = (a, b) => a < b ? b - a : 0, all = marks(s);
    const bases = all.filter(q => (q.k === 'base' && p.x > q.x + 200 && p.x < q.x + q.w) || (q.t === 'line' && q.y1 === q.y2 && p.x > Math.min(q.x1, q.x2) && p.x < Math.max(q.x1, q.x2))).map(q => q.k ? q.y : q.y1);
    const y0 = bases.sort((a, b) => Math.abs(a - p.y) - Math.abs(b - p.y))[0];
    const over = all.filter(q => q.t === 'part' && K[q.k].side === d.side && p.x >= q.x && p.x <= q.x + q.w);
    if (d.side === 'up') {
      const q = over.filter(q => p.y < q.y && q.y - p.y < 260).sort((a, b) => a.y - b.y)[0];
      if (q) { m.x = mid(q); m.y = q.y - m.h - S - (q.d || q.r ? G : 0) - (q.d && q.r ? G : 0); }
      else if (y0 !== undefined && Math.abs(p.y - y0) < 260) m.y = y0 - m.h;
    } else {
      const q = over.filter(q => p.y > q.y + q.h && near(q.y + q.h, p.y) < 260).sort((a, b) => b.y - a.y)[0];
      if (q) { m.x = mid(q); m.y = q.y + q.h + S + (q.d ? G : 0); }
      else if (y0 !== undefined && Math.abs(p.y - y0) < 260) m.y = y0;
    }
    return m;
  }
  function arc(a, b, pa, pb, ar) {   // 部品から部品へ。甲区は上、乙区は下、上下に離れた物どうしは右へふくらむ
    const m = { t: 'arc', c: st.color, lw: 5 * st.thick, ar }, flat = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    const at = (q, p) => { if (!q) return [p.x, p.y]; const o = box(q); if (!flat) return [o.x + o.w, o.y + o.h / 2]; return [o.x + o.w / 2, K[q.k] && K[q.k].side === 'up' ? o.y : o.y + (q.k === 'ne' ? o.h * .9 : o.h)]; };
    [m.x1, m.y1] = at(pa, a); [m.x2, m.y2] = at(pb, b); if (pa) m.f1 = pa.id; if (pb) m.f2 = pb.id;
    const mx = (m.x1 + m.x2) / 2, my = (m.y1 + m.y2) / 2;
    if (flat) { const up = pa && K[pa.k] && K[pa.k].side === 'up'; m.cx = mx; m.cy = (up ? Math.min(m.y1, m.y2) : Math.max(m.y1, m.y2)) + (up ? -1 : 1) * Math.max(150, Math.abs(m.x2 - m.x1) * .4); }
    else { m.cx = Math.max(m.x1, m.x2) + Math.max(150, Math.abs(m.y2 - m.y1) * .4); m.cy = my; }
    return m;
  }

  /* ---------- 入力欄（Enter で次の欄、最後の Enter で決まり） ---------- */
  function openForm(s, m, isNew) {
    closeForm(); ghost = null;
    const d = K[m.k], w = el('div', { className: 'cadform' }); let done = isNew;
    const set = (f, v) => { if (!done) { snap(s); done = true; } m[f] = v; fit(m); touch(); draw(s); };
    const names = [...new Set(['k1', 'k2'].flatMap(k => A.marks[k] || []).flatMap(q => q === m ? [] : [...words(q.k && q.k !== 'base' && q.k !== 'num' && q.k !== 'date' && q.k !== 'maru' ? q.s : ''), ...words(q.k === 'riyo' ? '' : q.a)]))];
    const dl = el('datalist', { id: 'cadnames' }, ...names.map(n => el('option', { value: n })));
    const ins = [];
    for (const [f, label, ch] of d.f) {
      if (Array.isArray(ch)) {
        const r = el('span', { className: 'ch' });
        const show = () => r.replaceChildren(...ch.map(c => el('button', { type: 'button', tabIndex: -1, className: (m[f] || '') === c ? 'on' : '', onmousedown: e => e.preventDefault(), onclick: () => { set(f, c); if (m.k === 'yaku') yaku[f] = c; show(); } }, c || '取')));
        show(); w.append(el('label', {}, label), r);
      } else {
        const i = el('input', { value: m[f] || '', autocomplete: 'off', spellcheck: false, oninput: () => set(f, i.value) }); if (ch === 'names') i.setAttribute('list', 'cadnames'); i.setAttribute('aria-label', label);
        ins.push(i); w.append(el('label', {}, label), i);
      }
    }
    w.append(dl); w.onpointerdown = e => e.stopPropagation();
    w.onkeydown = e => {
      e.stopPropagation(); if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') { e.preventDefault(); closeForm(); }
      else if (e.key === 'Enter') {
        e.preventDefault(); const n = ins.indexOf(e.target);
        if (n >= 0 && n < ins.length - 1 && !(m.k === 'yaku')) { ins[n + 1].focus(); ins[n + 1].select(); return; }
        const go = isNew && m.k === 'yaku' && (m.s || '').trim(); closeForm();
        if (go && m.y + G * 1.5 < s.H) put(s, Object.assign({}, m, { id: uid(), s: '', y: m.y + 75 }));   // 役員は続けて次の行へ
      }
    };
    form = { w, s, m, isNew }; s.el.append(w);
    const sc = scale(s), b = box(m), W = w.offsetWidth, H = w.offsetHeight, v = scr(2);
    const right = Math.min(s.el.clientWidth, v.scrollLeft + v.clientWidth - s.el.offsetLeft) - W - 6, bottom = v.scrollTop + v.clientHeight - s.el.offsetTop - H - 6;
    let y = (b.y + b.h + (K[m.k].side === 'dn' ? 65 : 25)) * sc; if (y > bottom) y = Math.max(0, (b.y - 110) * sc - H);
    w.style.left = Math.max(2, Math.min(right, (m.k === 'yaku' ? m.x + 40 : b.x) * sc)) + 'px'; w.style.top = y + 'px';
    setTimeout(() => { if (form && form.w === w && ins[0]) { ins[0].focus({ preventScroll: true }); ins[0].select(); } });
  }
  function closeForm() {
    if (!form) return; const f = form; form = null; f.w.remove();
    if (f.m.k === 'yaku' && f.isNew && !(f.m.s || '').trim()) { const a = marks(f.s), i = a.indexOf(f.m); if (i >= 0) { a.splice(i, 1); UNDO.pop(); touch(); } }
    draw(f.s);
  }
  function put(s, m) { snap(s); if (!m.id) m.id = uid(); marks(s).push(m); touch(); draw(s); if (m.k !== 'num' && !(m.k === 'maru' && m.s)) openForm(s, m, true); }

  /* ---------- 動かす・写す ---------- */
  function shift(s, set, dx, dy) {
    if (!dx && !dy) return; const ids = new Set(set.map(m => m.id).filter(Boolean));
    for (const m of set) { move(m, dx, dy); if (m.t === 'arc') { m.cx += dx; m.cy += dy; } }
    for (const m of marks(s)) if (m.t === 'arc' && !set.includes(m)) {   // つないだ弧は、部品に付いてくる
      const a = ids.has(m.f1), b = ids.has(m.f2); if (a) { m.x1 += dx; m.y1 += dy; } if (b) { m.x2 += dx; m.y2 += dy; }
      const k = (a + b) / 2; m.cx += dx * k; m.cy += dy * k;
    }
  }
  function withBase(s, m) {   // 不動産の線を動かすと、その線に乗っている物も一緒に動く
    const B = marks(s).filter(q => q.k === 'base'), out = [m];
    for (const q of marks(s)) if (q !== m && q.k !== 'base' && q.t !== 'arc') { const b = boxOf(q), x = b.x + b.w / 2, y = b.y + b.h / 2; if (x < m.x - 50 || x > m.x + m.w || Math.abs(y - m.y) > 450) continue; if (B.every(o => o === m || Math.abs(o.y - y) >= Math.abs(m.y - y))) out.push(q); }
    return out;
  }
  function paste(s, list, dx, dy) {
    const a = JSON.parse(list), id = {}; for (const m of a) if (m.id) m.id = id[m.id] = uid(); for (const m of a) { if (m.f1) m.f1 = id[m.f1]; if (m.f2) m.f2 = id[m.f2]; move(m, dx, dy); if (m.t === 'arc') { m.cx += dx; m.cy += dy; } }
    snap(s); marks(s).push(...a); sel = a; touch(); redrawAll();
  }
  function cut(s, x, y) {   // ✕（退任）や権利義務の点線を置いたら、その役員の実線はそこまで
    for (const m of marks(s)) if (m.k === 'yaku' && Math.abs(m.y - y) < 2 && x > m.x + 20 && x < m.x + m.w) { m.w = x - m.x; m.W = 1; }
  }
  const surfOf = () => SURF.find(s => s.p === 2 && sel.length && marks(s).includes(sel[0])) || (last && last.s) || SURF.find(s => s.p === 2);
  function remove(s, list) { if (!list.length) return; snap(s); A.marks[s.key] = marks(s).filter(m => !list.includes(m)); sel = []; touch(); draw(s); }

  function setTool(t) { closeText(); st.tool = t; sel = []; ghost = null; band = null; bar(); redrawAll(); }
  function wheelZoom(s, e) {
    const v = scr(2), r = s.c.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, z = SET.zoom[2];
    SET.zoom[2] = Math.min(4, Math.max(.4, Math.round(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15) * 100) / 100)); if (SET.zoom[2] === z) return;
    closeText(); saveSet(); sizePages(); const q = s.c.getBoundingClientRect(); v.scrollLeft += q.left + fx * q.width - e.clientX; v.scrollTop += q.top + fy * q.height - e.clientY; redrawAll();
  }

  function bind(s) {
    const c = s.c; let d = null;
    const at = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * s.W / r.width, y: (e.clientY - r.top) * s.H / r.height }; };
    const sp = (p, e) => ({ x: sn(p.x, e), y: sn(p.y, e) });
    const isPart = t => K[t] || t.startsWith('m:');
    const rub = p => { const a = marks(s), k = a.filter(m => !hit(m, p, 10 / scale(s))); if (k.length < a.length) { if (!d.sn) { snap(s); d.sn = true; } A.marks[s.key] = k; touch(); draw(s); } };
    function stamp(p, e) {   // ○●✕：役員の線の近くなら、線の上に乗せる
      const q = sp(p, e), y = marks(s).filter(m => m.k === 'yaku' && p.x > m.x && Math.abs(m.y - p.y) < 45).map(m => m.y)[0], z = st.tool === 'cross' ? 50 : 38;
      return { t: st.tool, c: st.color, lw: 6, x: q.x - z / 2, y: (y === undefined ? q.y : y) - z / 2, w: z, h: z };
    }
    function shape(p, e) {
      const a = d.p, t = st.tool, q = d.edge ? RULER.project(p, d.edge, d.lw) : sp(p, e);
      if (t === 'pen' || t === 'hl') {
        const l = d.pts[d.pts.length - 1], r = d.edge ? q : p; if (Math.hypot(r.x - l[0], r.y - l[1]) > 2 / scale(s)) d.pts.push([R(r.x), R(r.y)]);
        let pts = d.pts; if (t === 'hl' && !d.edge) { const dx = Math.abs(p.x - a.x), dy = Math.abs(p.y - a.y); if (dy < Math.max(25, dx * .12)) pts = [[a.x, a.y], [R(p.x), a.y]]; else if (dx < Math.max(25, dy * .12)) pts = [[a.x, a.y], [a.x, R(p.y)]]; }
        s.tmp = { t, c: t === 'hl' && st.color === '#111827' ? '#f59e0b' : st.color, lw: d.lw, pts };
      } else if (/^arc/.test(t)) s.tmp = arc(a, q, d.from, d.to = partAt(p), +t[3]);
      else if (/line|dash|arrow/.test(t)) {
        let { x, y } = q; if (e.shiftKey) { if (Math.abs(x - a.x) >= Math.abs(y - a.y)) y = a.y; else x = a.x; }
        s.tmp = { t: t === 'arrow' ? 'arrow' : 'line', c: st.color, lw: d.lw, x1: a.x, y1: a.y, x2: x, y2: y }; if (t === 'dash') s.tmp.ds = 1;
      } else s.tmp = { t, c: st.color, lw: d.lw, f: st.fill ? 1 : 0, x: Math.min(a.x, q.x), y: Math.min(a.y, q.y), w: Math.abs(q.x - a.x), h: Math.abs(q.y - a.y) };
      draw(s);
    }
    const partAt = p => marks(s).slice().reverse().find(m => m.t === 'part' && K[m.k].side && hit(m, p, 12 / scale(s))) || null;
    c.oncontextmenu = e => e.preventDefault();
    c.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); wheelZoom(s, e); } else if (RS === s && RULER.wheel(at(e), e.deltaY, e.shiftKey, scale(s))) { e.preventDefault(); draw(s); } }, { passive: false });
    c.ondblclick = e => { if (locked() || st.tool !== 'sel') return; const m = pick(s, at(e)); if (!m) return; if (m.t === 'part') openForm(s, m, false); else if (m.s !== undefined) openText(s, m.x, m.y, m); };
    c.onpointerdown = e => {
      const had = !!TX; closeText(); const p = at(e), sc = scale(s), t = st.tool; last = { s, p };
      if (e.button || space || locked()) { if (e.button > 2) return; e.preventDefault(); d = { k: 'pan', x: e.clientX, y: e.clientY, l: scr(2).scrollLeft, t: scr(2).scrollTop }; c.setPointerCapture(e.pointerId); return; }
      let edge = null;
      if (RS === s) { if (/line|dash|arrow|pen|hl/.test(t)) edge = RULER.snap(p, sc); const h = edge ? null : RULER.hit(p, sc); if (h) { RULER.startDrag(p, h); d = { k: 'ruler' }; c.setPointerCapture(e.pointerId); return; } }
      if (t === 'sel') {
        const h = sel.length === 1 && marks(s).includes(sel[0]) && handles(sel[0]).findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) * sc < 10);
        if (typeof h === 'number' && h >= 0) d = { k: 'size', m: sel[0], h };
        else {
          const m = pick(s, p);
          if (m && e.shiftKey) { sel = sel.includes(m) ? sel.filter(q => q !== m) : [...sel.filter(q => marks(s).includes(q)), m]; }
          else if (m) { if (!sel.includes(m)) sel = [m]; d = { k: 'move', p, dx: 0, dy: 0, set: sel.length === 1 && m.k === 'base' && !e.altKey ? withBase(s, m) : sel }; }
          else { if (!e.shiftKey) sel = []; d = { k: 'band', p }; }
          redrawAll();
        }
      } else if (t === 'erase') { d = { k: 'erase' }; rub(p); }
      else if (t === 'del' || t === 'mei') { const m = t === 'mei' ? partAt(p) : pick(s, p); if (m) { snap(s); if (m[t]) delete m[t]; else m[t] = 1; touch(); draw(s); } return; }
      else if (t === 'text') { if (!had) { e.preventDefault(); const y = sn(p.y, e) - FS * .6; openText(s, sn(p.x, e), y, null, { kind: 'text', c: st.color, fs: Math.round(FS * (st.thick > 1 ? 1.4 : st.thick < 1 ? .8 : 1)) }); } return; }
      else if (isPart(t)) { e.preventDefault(); const m = place(s, p, e, t); if (t === 'yaku') m.yk = yaku.yk; put(s, m); return; }
      else if (/ring|dot|cross/.test(t)) { const m = stamp(p, e); snap(s); if (t === 'cross') cut(s, m.x + m.w / 2, m.y + m.h / 2); marks(s).push(m); touch(); draw(s); return; }
      else {
        const lw = (t === 'hl' ? 45 : 6) * st.thick, free = t === 'pen' || t === 'hl', q = edge ? RULER.project(p, edge, lw) : free ? { x: R(p.x), y: R(p.y) } : sp(p, e);
        d = { k: 'draw', p: q, edge, lw, pts: [[q.x, q.y]], from: /^arc/.test(t) ? partAt(p) : null }; ghost = null; shape(p, e);
      }
      if (d) c.setPointerCapture(e.pointerId);
    };
    c.onpointermove = e => {
      const p = at(e); last = { s, p };
      if (!d) {
        const t = st.tool; let g = null;
        if (!locked() && !form && !TX && !space) { if (isPart(t)) g = place(s, p, e, t); else if (/ring|dot|cross/.test(t)) g = stamp(p, e); }
        if (g || ghost) { ghost = g ? { s, m: g } : null; draw(s); } return;
      }
      if (d.k === 'pan') { scr(2).scrollLeft = d.l - (e.clientX - d.x); scr(2).scrollTop = d.t - (e.clientY - d.y); }
      else if (d.k === 'ruler') { RULER.moveDrag(p, e.shiftKey); draw(s); }
      else if (d.k === 'erase') rub(p);
      else if (d.k === 'band') { band = { s, x: Math.min(p.x, d.p.x), y: Math.min(p.y, d.p.y), w: Math.abs(p.x - d.p.x), h: Math.abs(p.y - d.p.y) }; draw(s); }
      else if (d.k === 'size') { if (!d.sn) { snap(s); d.sn = true; } handles(d.m)[d.h].set(sp(p, e)); touch(); draw(s); }
      else if (d.k === 'move') {
        let dx = sn(p.x - d.p.x, e), dy = sn(p.y - d.p.y, e); if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        if (dx === d.dx && dy === d.dy || (!d.sn && Math.hypot(p.x - d.p.x, p.y - d.p.y) * scale(s) < 4)) return;
        if (!d.sn) { snap(s); d.sn = true; } shift(s, d.set, dx - d.dx, dy - d.dy); d.dx = dx; d.dy = dy; touch(); draw(s);
      } else shape(p, e);
    };
    c.onpointerup = c.onpointercancel = e => {
      if (!d) return; const o = d; d = null;
      if (o.k === 'ruler') RULER.endDrag();
      if (o.k === 'band') { if (band && band.w * scale(s) > 4) { const b = band, a = marks(s).filter(m => { const q = boxOf(m); return q.x >= b.x && q.y >= b.y && q.x + q.w <= b.x + b.w && q.y + q.h <= b.y + b.h; }); sel = e.shiftKey ? [...new Set([...sel, ...a])] : a; } band = null; draw(s); }
      if (o.k === 'draw' && s.tmp) { const m = s.tmp, b = boxOf(m); s.tmp = null; if (m.t === 'pen' || Math.max(b.w, b.h) * scale(s) > 4) { snap(s); if (m.ds && m.y1 === m.y2) cut(s, Math.min(m.x1, m.x2), m.y1); marks(s).push(m); touch(); } draw(s); }
    };
    c.onpointerleave = () => { if (ghost) { ghost = null; draw(s); } };
  }

  function key(e) {
    const k = e.key.toLowerCase(), s = surfOf(); if (!s) return;
    if (e.ctrlKey || e.metaKey) {
      const a = sel.filter(m => marks(s).includes(m));
      if (k === 'a') { e.preventDefault(); if (st.tool !== 'sel') setTool('sel'); sel = marks((last && last.s) || s).slice(); redrawAll(); }
      else if ((k === 'c' || k === 'x') && a.length) { e.preventDefault(); clip = JSON.stringify(a); if (k === 'x') remove(s, a); }
      else if (k === 'd' && a.length) { e.preventDefault(); paste(s, JSON.stringify(a), G, G); }
      else if (k === 'v' && clip) { e.preventDefault(); if (st.tool !== 'sel') setTool('sel'); const t = last || { s, p: { x: 300, y: 300 } }, b = JSON.parse(clip).map(boxOf), x = Math.min(...b.map(q => q.x)), y = Math.min(...b.map(q => q.y)); paste(t.s, clip, Math.round((t.p.x - x) / S) * S, Math.round((t.p.y - y) / S) * S); }
      return;
    }
    if (e.key === ' ') { e.preventDefault(); space = true; return; }
    if (k === 'escape') { setTool('sel'); return; }
    if ((k === 'delete' || k === 'backspace') && sel.length) { e.preventDefault(); remove(s, sel); return; }
    const v = { arrowleft: [-S, 0], arrowright: [S, 0], arrowup: [0, -S], arrowdown: [0, S] }[k];
    if (v && sel.length) { e.preventDefault(); snap(s); shift(s, sel, v[0], v[1]); touch(); draw(s); return; }
    if (k === 'enter' && sel.length === 1 && sel[0].t === 'part') { e.preventDefault(); openForm(s, sel[0], false); return; }
    const t = [...TABS[st.tab], ...COMMON].find(x => x[2].toLowerCase() === k); if (t && !e.repeat) setTool(t[0]);
  }
  addEventListener('keyup', e => { if (e.key === ' ') space = false; });
  addEventListener('blur', () => { space = false; });

  /* ---------- 左の道具箱 ---------- */
  function bar() {
    const b = ([k, n, key, ic]) => { const e = el('button', { className: 't' + (st.tool === k ? ' on' : ''), title: n + (key ? '（キー ' + key + '）' : '') + (TIP[k] ? '\n' + TIP[k] : ''), onclick: () => setTool(k) }); if (ic) e.innerHTML = svg(ic); e.append(el('span', {}, n)); if (key) e.append(el('kbd', {}, key)); e.setAttribute('aria-pressed', st.tool === k); return e; };
    const tog = (k, n, t) => el('button', { className: 't' + (st[k] ? ' on' : ''), title: t, onclick: () => { st[k] = !st[k]; if (k === 'fill') { const s = surfOf(), a = sel.filter(m => /rect|oval/.test(m.t)); if (a.length) { snap(s); a.forEach(m => { m.f = st.fill ? 1 : 0; }); touch(); } } bar(); redrawAll(); } }, n);
    $('#pal').replaceChildren(
      el('div', { className: 'two' }, ...[['fudo', '不動産'], ['sho', '商業']].map(([k, n]) => el('button', { className: st.tab === k ? 'on' : '', onclick: () => { st.tab = k; setTool('sel'); } }, n))),
      el('div', { className: 'g' }, ...TABS[st.tab].map(b)), el('hr'), el('div', { className: 'g' }, ...COMMON.map(b)), el('hr'),
      el('div', { className: 'cols' }, ...COLORS.map(([c, n]) => { const e = el('button', { className: 'sw' + (c === st.color ? ' on' : ''), title: n, onclick: () => { st.color = c; if (sel.length) { snap(surfOf()); sel.forEach(m => { m.c = c; }); touch(); redrawAll(); } bar(); } }); e.style.background = c; e.setAttribute('aria-label', n); return e; })),
      el('div', { className: 'two' }, ...[[.6, '細'], [1, '中'], [2, '太']].map(([v, n]) => el('button', { className: st.thick === v ? 'on' : '', title: '線の太さ・文字の大きさ', onclick: () => { st.thick = v; bar(); } }, n))),
      el('div', { className: 'g' }, tog('fill', '■ 中を塗る', '四角・丸の中を塗る'), el('button', { className: 't' + (RULER.on && RS && RS.p === 2 ? ' on' : ''), onclick: () => ruler(2) }, '📏 定規'),
        tog('grid', '方眼', '方眼を見せる・隠す'), tog('snap', '吸い付き', '方眼に吸い付く（Alt を押しているあいだは切れる）'),
        el('button', { className: 't', title: 'Ctrl＋Z', onclick: () => back(UNDO, REDO) }, '↶ 戻す'), el('button', { className: 't', title: 'Ctrl＋Y', onclick: () => back(REDO, UNDO) }, '↷ やり直す')));
  }
  const cursor = () => locked() ? 'grab' : st.tool === 'sel' ? 'default' : st.tool === 'erase' ? MarkTools.ERASER_CURSOR : st.tool === 'text' ? 'text' : /del|mei/.test(st.tool) ? 'pointer' : 'crosshair';
  return { bind, box, mark, grid, over, bar, key, cursor, closeForm, clear: () => { sel = []; ghost = null; }, open: b => { st.tab = b; st.tool = 'sel'; sel = []; last = null; }, st };
})();
