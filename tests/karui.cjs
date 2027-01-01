/* 全国の地図の軽さ（ui/zenkoku.js・ui/MapScreen.jsx・ui/DaimyoSelect.jsx）。

   遊ぶ人の申し出：「全国マップですが非常にいいと思います。しかし、重すぎますね。もう少し軽くしてください。」

   重かったのは、指が動くたびに、画面の部品をすべて組み直し、城や町の名の置き場を決め直し、下絵の端が近づくと画面の倍ほどの広さを丸ごと焼き直していたためである。
   いまは、動いているあいだは貼り直すだけにし、下絵は足りない帯だけを、名の板は余りが減ったときだけを、裏で少しずつ描く。ここでは、その決まりが守られているかを見る。

     一　足りない所だけを焼く：重なる所を引いた残りの四角は、互いに重ならず、足すと元の広さになる
     二　引きずる：画面の部品を組み直さない。丸ごとの焼き直しをしない。画面の端まで、いつも焼けた下絵と、名と印の板がある。下絵の焼き足しは、一コマに固めて頼まない
                   （スマホのブラウザの多くは、板への描きを別の工程に任せるので、頁の時計では手間が見えない。この試験の張りぼての板も同じで、描きに時がかからない）
     三　名の板：動いているあいだの一コマでは、名を置き直さない。余りが減ると裏で描き直す
     四　拡げ縮め：動いているあいだは焼き直さない。止まると、その縮尺で下絵も名も描き直し、城の名は城の印の真上か下か脇に戻る
     五　押す：引きずったあとでも、見えている城を押せば、その城が開く
     六　しくじり：裏で焼いている途中で絵が壊れていても、地図は止まらず、次に動かしたときにまた焼く
     七　離れる：画面を離れると、板の中身を手放す */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
const 元の待ち = global.setTimeout; let コマ番 = 0; const コマら = new Map();
global.requestAnimationFrame = dom.window.requestAnimationFrame = (f) => { const n = ++コマ番; コマら.set(n, 元の待ち(() => { コマら.delete(n); f(performance.now()); }, 16)); return n; };
global.cancelAnimationFrame = dom.window.cancelAnimationFrame = (n) => { clearTimeout(コマら.get(n)); コマら.delete(n); };
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
/* 描き手の張りぼて。板ごとに分け、書いた字と、そのときの板の寄せ方を控える */
const 字帳 = []; const 板ら = []; let 描数 = 0, 名の穴 = 0; const 描き = new Set(['fill', 'stroke', 'drawImage', 'fillText', 'strokeText']);
dom.window.HTMLCanvasElement.prototype.getContext = function () {
  if (this.__筆) return this.__筆; const cv = this, 台 = { textAlign: 'left', textBaseline: 'alphabetic', font: '' }; let 移 = [1, 0, 0, 1, 0, 0]; 板ら.push(cv);
  return (this.__筆 = new Proxy(台, { set: (t, p, v) => { t[p] = v; return true; }, get: (t, p) => {
    if (p === 'measureText') return (v) => ({ width: String(v).length * 11 }); if (p === 'canvas') return cv;
    if (描き.has(p) && cv.width === 1340) 描数++; if (p === 'drawImage' && cv.width === 780) return (...a) => { if (a[0].width !== 1420) return; const [x, y, w, h] = a.length === 3 ? [a[1], a[2], a[0].width, a[0].height] : a.slice(1); 名の穴 = Math.max(名の穴, x, y, cv.width - x - w, cv.height - y - h); }; if (p === 'setTransform') return (...a) => { 移 = a; }; if (p === 'fillText') return (v, x, y) => 字帳.push({ 板: cv, 文: String(v), x, y, 揃: t.textAlign, 移 });
    if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
    if (p in t) return t[p]; return () => ({ addColorStop: () => {} });
  } }));
};
const W = 390, Hh = 844; Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return W; } }); Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return Hh; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: Hh, right: W, bottom: Hh }); Object.defineProperty(dom.window, 'devicePixelRatio', { value: 2, configurable: true });
const 元 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'ba', 'zenkoku_moto.json.gz'))));
global.Path2D = dom.window.Path2D = class { moveTo() {} lineTo() {} closePath() {} addPath() {} rect() {} arc() {} };
global.Image = dom.window.Image = class { constructor() { this.width = this.height = 512; } set src(v) { 元の待ち(() => this.onload && this.onload(), 1); } decode() { return Promise.resolve(); } };
global.fetch = dom.window.fetch = async (u) => { if (!String(u).includes('moto.json')) throw new Error('試験では取り寄せない'); return { ok: true, json: async () => 元 }; };
const 落 = []; console.error = (...a) => 落.push(String(a[0]).slice(0, 300));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { React, createRoot, act, initState, MapScreen, 地図の焼き: 焼き, 残りの域, 城の丸, 印は, CASTLES } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 待つ = (ms) => act(async () => { await new Promise((r) => 元の待ち(r, ms)); });

(async () => {
  console.log('── 一　足りない所だけを焼く');
  {
    const 全 = [0, 0, 100, 80], 広 = (r) => (r[2] - r[0]) * (r[3] - r[1]), 当 = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; let 悪 = 0, 数 = 0;
    for (const a of [-30, 0, 20]) for (const b of [-10, 0, 30]) for (const c of [60, 100, 130]) for (const d of [50, 80, 99]) { const 有 = [a, b, c, d], L = 残りの域(全, 有), 内 = [Math.max(0, a), Math.max(0, b), Math.min(100, c), Math.min(80, d)]; 数++; if (L.reduce((s, r) => s + 広(r), 0) !== 8000 - 広(内) || L.some((r, i) => 当(r, 内) || L.some((q, j) => j !== i && 当(r, q)))) 悪++; }
    確(`重なる所を引いた残りの四角は、互いに重ならず、足すと元の広さになる（${数}通り）`, 悪 === 0); 確('重なる所が無ければ、全部を焼く', JSON.stringify(残りの域(全, [200, 0, 300, 80])) === JSON.stringify([全]) && JSON.stringify(残りの域(全, null)) === JSON.stringify([全]));
  }

  const g = initState('oda'); g.started = true; let 盤 = g, 組 = 0; const root = createRoot(document.getElementById('r'));
  const 出す = () => root.render(React.createElement(React.Profiler, { id: '図', onRender: () => { 組++; } }, React.createElement(MapScreen, { g: 盤, setG: (f) => { 盤 = typeof f === 'function' ? f(盤) : f; }, terrain: {}, land: false, onSave: () => {}, saves: [], onTitle: () => {} })));
  await act(async () => { 出す(); }); for (let i = 0; i < 12; i++) await 待つ(60);
  const cv = document.querySelector('.mapwrap canvas'), 打つ = (t, x, y) => cv.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y })), 輪 = (d) => cv.dispatchEvent(new dom.window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: d }));
  const 覆う = () => { const o = 焼き.い, v = window.__地図.見; if (!o || o.s !== v.s) return -1e9; const k = o.s * o.dpr, a = o.cv.width / 2 + (v.x - o.x) * k, b = o.cv.height / 2 + (v.y - o.y) * k, hw = W * o.dpr / 2, hh = Hh * o.dpr / 2; return Math.min(a - hw - o.有[0], b - hh - o.有[1], o.有[2] - a - hw, o.有[3] - b - hh) / o.dpr; };      // 画面の外に残っている、焼けた下絵の余り（画面の目）。負なら、焼けていない所が見えている
  const 大 = () => 板ら.filter((q) => q !== cv && q.width > W * 2); const 画面の字 = () => 字帳.filter((r) => r.板 === cv || 大().includes(r.板)).length;
  確('地図が整い、落ちずに描ける', H.地図は整ったか() && 落.length === 0 && !!焼き.い, 落[0] || ''); 確('止まっているあいだに、画面の外まで焼き足しておく', 覆う() > 100, `余り ${覆う().toFixed(0)}`);

  console.log('── 二　引きずる');
  {
    const 回0 = 焼き.回, 足0 = 焼き.足, 組0 = 組, 字0 = 画面の字(); let x = 195, y = 420, 狭 = 1e9, 動 = 0, 数前 = 描数, 重 = 0, 計 = 0; 名の穴 = 0; const v0 = { ...window.__地図.見 }; 打つ('mousedown', x, y);
    for (let i = 0; i < 70; i++) { x += 12 * Math.cos(i / 16); y += 9 * Math.sin(i / 12); 打つ('mousemove', x, y); await new Promise((r) => 元の待ち(r, 17)); 狭 = Math.min(狭, 覆う()); 動++; const 数 = 描数 - 数前; 数前 = 描数; 重 = Math.max(重, 数); 計 += 数; }
    const v1 = window.__地図.見, 離 = Math.hypot(v1.x - v0.x, v1.y - v0.y) * v1.s; 確('指について地図が動く', 離 > 150, `${離.toFixed(0)}画素`);
    確(`${動}回動かしても、画面の部品を組み直さない`, 組 === 組0, `組み直し ${組 - 組0}回`); 確('丸ごとの焼き直しはせず、足りない帯だけを焼き足す', 焼き.回 === 回0 && 焼き.足 > 足0, `丸ごと ${焼き.回 - 回0}　帯 ${焼き.足 - 足0}`);
    確('引きずっているあいだ、画面の端まで焼けた下絵がある', 狭 >= 0, `余りの最小 ${狭.toFixed(0)}`); 確('名を置き直すのは、十コマに一度ほどまで（前は一コマごと）', (画面の字() - 字0) / Math.max(1, 字0) <= 動 / 8, `書いた字 ${画面の字() - 字0}（一枚 ${字0}）`);
    確('名と印の板も、画面のふちまで届いている', 名の穴 <= 0, `足りない幅の最大 ${Math.round(名の穴)}`);
    確('下絵の焼き足しは、コマに分けて頼む（一コマに百二十までとし、固めない）', 重 <= 120 && 計 > 400, `一コマの最大 ${重}　合わせて ${計}`);
    打つ('mouseup', x, y); await 待つ(700); 確('止まったとき、画面の外に六割（八十四画素）より広い余りがある', 覆う() > 83 && !焼き.下, `余り ${覆う().toFixed(0)}`);
  }

  console.log('── 三　名の板');
  {
    await 待つ(300); const 字0 = 画面の字(); let x = 195, y = 420; 打つ('mousedown', x, y); for (let i = 0; i < 8; i++) { x += i < 4 ? 4 : -4; 打つ('mousemove', x, y); await new Promise((r) => 元の待ち(r, 17)); } const 字1 = 画面の字(); 打つ('mouseup', x, y); 確('少し動かしただけなら、名は一つも書き直さない（板を貼るだけ）', 字1 === 字0, `${字1 - 字0}字`); await 待つ(400); 確('少し動かして止めても、書き直さない', 画面の字() === 字0, `${画面の字() - 字0}字`);
  }

  console.log('── 四　拡げ縮め');
  {
    const 回0 = 焼き.回, s0 = window.__地図.見.s, 組0 = 組, 指 = (t, r) => { const e = new dom.window.Event(t, { bubbles: true, cancelable: true }), L = [{ clientX: 195 - r, clientY: 420 }, { clientX: 195 + r, clientY: 420 }]; Object.defineProperty(e, 'touches', { value: t === 'touchend' ? [] : L }); Object.defineProperty(e, 'changedTouches', { value: L }); cv.dispatchEvent(e); };
    指('touchstart', 60); for (let i = 1; i <= 30; i++) { 指('touchmove', 60 + i * 2); await new Promise((r) => 元の待ち(r, 17)); } const s1 = window.__地図.見.s; 確('二本の指で広げると、広げただけ大きくなる', Math.abs(s1 / s0 - 2) < .01, `${s0.toFixed(2)}→${s1.toFixed(2)}`);
    確('動いているあいだは、下絵を焼き直さず、画面の部品も組み直さない', 焼き.回 === 回0 && 組 === 組0, `焼き ${焼き.回 - 回0}　組み直し ${組 - 組0}`); 指('touchend', 120); 字帳.length = 0; await 待つ(900);
    確('止まると、その縮尺で焼き直す（一度だけ）', 焼き.回 === 回0 + 1 && 焼き.い.s === s1 && !焼き.下, `焼き ${焼き.回 - 回0}`);
    const 城名 = new Map(); for (const c of 盤.castles) 城名.set(c.name, [...(城名.get(c.name) || []), c]); const 名 = 字帳.filter((r) => 城名.has(r.文) && 大().includes(r.板)), v = window.__地図.見; let 外 = 0;
    for (const r of 名) { const q = Math.min(...城名.get(r.文).map((c) => { const 印 = 印は(c), X = (印.x - v.x) * v.s + W / 2, Y = (印.y - v.y) * v.s + Hh / 2, 大 = 城の丸(c, v.s), dx = r.x - X, dy = r.y - Y; return r.揃 === 'center' ? Math.abs(dx) : Math.max(0, Math.abs(dx) - 大 - 12) + Math.max(0, Math.abs(dy) - 大 - 16); })); if (q > 1.5) 外++; }
    確('止まったあとの城の名は、新しい縮尺の、城の印のそばに書かれる', 名.length > 3 && 外 === 0, `${名.length}件　外れ ${外}`);
  }

  console.log('── 五　押す');
  {
    const 本拠 = [...document.querySelectorAll('.mbtn,button')].find((b) => /本拠/.test(b.textContent)); await act(async () => { for (const t of ['mousedown', 'mouseup', 'click']) 本拠.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true })); }); await 待つ(400);      // 釦で自家の本拠へ飛ぶ
    const v = window.__地図.見, c = 盤.castles.filter((q) => q.faction === 'oda').map((q) => ({ q, p: window.__地図.画面(印は(q).x, 印は(q).y) })).filter(({ p }) => p[0] > 20 && p[1] > 20 && p[0] < W - 20 && p[1] < Hh - 20)[0];
    確('自家の城が画面にある', !!c, `縮尺 ${v.s.toFixed(2)}`); if (c) { const 組0 = 組; await act(async () => { 打つ('mousedown', c.p[0], c.p[1]); 打つ('mouseup', c.p[0], c.p[1]); }); await 待つ(60); const 文 = document.body.textContent.replace(/\s+/g, ' '); 確('引きずったり拡げたりしたあとでも、見えている城を押せば、その城が開く', 文.includes(c.q.name) && /城主/.test(文) && 組 > 組0, c.q.name); }
  }

  console.log('── 六　しくじり');
  {
    const 回0 = 焼き.回, 足0 = 焼き.足, 元の = dom.window.HTMLCanvasElement.prototype.getContext; let 壊 = true; dom.window.HTMLCanvasElement.prototype.getContext = function (...a) { const c = 元の.apply(this, a); return this === cv || this.width < W * 2 ? c : new Proxy(c, { get: (t, p) => (壊 && p === 'fill' ? () => { throw new Error('壊れた絵'); } : t[p]), set: (t, p, v) => { t[p] = v; return true; } }); };
    let x = 195, y = 420; 打つ('mousedown', x, y); for (let i = 0; i < 20; i++) { x += 9; 打つ('mousemove', x, y); await new Promise((r) => 元の待ち(r, 17)); } const 止 = 焼き.回 === 回0 && 焼き.足 === 足0; 壊 = false; for (let i = 0; i < 12; i++) { x += 9; 打つ('mousemove', x, y); await new Promise((r) => 元の待ち(r, 17)); } 打つ('mouseup', x, y); await 待つ(900); dom.window.HTMLCanvasElement.prototype.getContext = 元の;
    確('焼いている途中でしくじっても止まらず、直れば次に動かしたときに焼き足す', 止 && 焼き.足 > 足0 && !焼き.下 && 覆う() > 83, `しくじりのあいだの差し替え ${止 ? 0 : 'あり'}　そのあと 帯${焼き.足 - 足0}　余り${覆う().toFixed(0)}`);
  }

  console.log('── 七　離れる');
  { const 前 = 大().length; await act(async () => { root.render(null); }); 確('画面を離れると、下絵と名の板の中身を手放す', 前 >= 2 && 大().length === 0 && 焼き.い === null && 焼き.下 === null, `大きな板 ${前}→${大().length}`); }
  console.log('\nエラー: ' + (咎.length ? 咎.join(' / ') : 'なし')); process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('しくじり', e.stack || e.message); console.log('\nエラー: しくじり'); process.exit(1); });
