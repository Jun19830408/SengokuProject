/* 小荷駄の画面（GDD 7.3 / 9.2。キャンペーンだけ。決まりそのものは konida.cjs）

     一　囲みの帳：双方の兵糧があとどれだけ持つかと「小荷駄を送る」が出る。風雲モードと、囲まれた側の帳には出ない
     二　送る窓：発つ城・積む量・護衛・着く日・運び賃・襲われるおそれのある城を見せ、送れば帳に残る
     三　地図の「荷」の印を押すと、小荷駄の帳が開く
     四　敵の小荷駄を襲うかの問いは、ほかの窓が済んでから一度だけ開く。襲えば次の十日に襲い、結果が報せに出る */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>',
  { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document;
global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 900; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
  return { left: 0, top: 0, width: 900, height: 600, right: 900, bottom: 600 };
};
console.error = () => {};
let 種 = 0x4e2b;
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
dom.window.Math.random = Math.random;
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, App, React, initState, findPath, newRoster, 荷駄, 陣中の食い扶持, SiegePanel, 時 } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};

/* ------------------------------------------------------------------ 道具 */
const 蔵 = new Map();
dom.window.storage = {
  get: async (k) => (蔵.has(k) ? { key: k, value: 蔵.get(k) } : null),
  set: async (k, v) => { 蔵.set(k, v); return { key: k, value: v }; },
  delete: async (k) => { 蔵.delete(k); return {}; },
};
const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
const M = (t, el) => el.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: 450, clientY: 300 }));
const click = async (el) => { for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { M(t, el); }); await flush(); };
const 釦ら = () => [...document.querySelectorAll('button,.mbtn')];
const btn = (t) => 釦ら().find((b) => b.textContent.trim().includes(t) && !b.disabled);
const rc = async (t) => { const el = btn(t); if (!el) return false; await click(el); return true; };
const 文 = () => { const b = document.body.cloneNode(true); for (const x of b.querySelectorAll('style,script')) x.remove(); return b.textContent.replace(/\s+/g, ' '); };
const 送りの釦 = () => (釦ら().map((b) => b.textContent.trim()).find((t) => /^(10日へ|20日へ|次月へ)$/.test(t)) || '—');
let root = null;
const 新しく = async (el) => {
  if (root) await act(async () => { root.unmount(); });
  document.body.innerHTML = '<div id="r"></div>'; rafMap.clear();
  root = createRoot(document.getElementById('r'));
  await act(async () => { root.render(el); }); await flush();
};
const 開く = async (s) => {
  蔵.clear(); 蔵.set('sengoku:save1', JSON.stringify({ v: 1, at: Date.now(), state: s }));
  await 新しく(React.createElement(App)); await flush();
  await rc('続きから'); await flush(); await flush(); await flush();
};
const 城 = (s, id) => s.castles.find((c) => c.id === id);
/* 地図の眺め（見ている中心と大きさ）。組み立てた部品の木の控えから読む */
const 眺め = () => {
  const 根 = document.getElementById('r'), k = Object.keys(根).find((x) => x.startsWith('__reactContainer')), 積 = [根[k].stateNode.current], 見た = new Set();
  while (積.length) {
    const n = 積.pop(); if (!n || 見た.has(n)) continue; 見た.add(n);
    for (let h = n.memoizedState, i = 0; h && i < 60; h = h.next, i++) { const v = h.memoizedState && h.memoizedState.current; if (v && typeof v === 'object' && ['x', 'y', 's'].every((q) => typeof v[q] === 'number')) return v; }
    if (n.child) 積.push(n.child); if (n.sibling) 積.push(n.sibling);
  }
  return null;
};
const 押す = async (x, y) => { const v = 眺め(), cv = document.querySelector('.mapwrap canvas'), px = (x - v.x) * v.s + 450, py = (y - v.y) * v.s + 300;
  for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { cv.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: px, clientY: py })); }); await flush(); };
/* 静かな盤：よその家の軍も、着いた軍もない */
const 静 = (家) => { const s = initState(家); s.armies = []; s.sieges = []; s.pendingArrivals = []; s.monthEvents = []; return s; };
/* 囲みを一つ置く。寄 … 寄せ手の家、元 … 発った城、的 … 囲まれた城 */
function 囲む(s, 寄, 元, 的, 兵, 糧か月) {
  const 将 = s.generals.find((g) => g.faction === 寄 && !g.captive && !g.lord && g.at === 元) || s.generals.find((g) => g.faction === 寄 && !g.captive && !g.lord); 将.at = null;
  s.armies.push({ id: 'K1', faction: 寄, from: 元, gens: [将.id], local: 兵, localTrain: 66, rost: newRoster(兵, 'arm-K1'), men: 兵 + 将.retinue, at: 的, path: [的], prog: 0, sieging: true, target: 的,
    food: Math.round(兵 * 陣中の食い扶持 * 糧か月) });
  s.sieges.push({ castleId: 的, armyId: 'K1', months: 1, decided: null });
}
const 名 = (s, id) => 城(s, id).name;

(async () => {
  console.log('── 一・二　囲みの帳と、送る窓');
  {
    /* 織田家が清洲城を囲む。那古野城の蔵から送る */
    const s = 静('oda'); 城(s, 'nagoya').food = 20000; 城(s, 'nagoya').local = 2500; s.factions.oda.gold = 5000; 囲む(s, 'oda', 'nagoya', 'kiyosu', 5000, 1.5);
    await 開く(s);
    確('囲みの帳に、双方の兵糧の持ちと「小荷駄を送る」が出る', /小荷駄 ?兵糧は、こちらがあと[^、]+、城があと[^持]+持つ/.test(文()) && !!btn('小荷駄を送る'), (文().match(/兵糧は、こちらがあと[^。]*。/) || ['—'])[0]);
    await rc('小荷駄を送る'); const 窓 = 文();
    確('窓に、発つ城・着く日・護衛・運び賃が出る', /那古野城 ?\d*月?\d*日?.{0,12}に着く・[\d,]+石まで/.test(窓) && /護衛\d+人・兵糧[\d,]+石/.test(窓) && /月\d+日に発ち/.test(窓) && /運び賃[\d,]+貫/.test(窓),
      (窓.match(/荷護衛.*?手元 [\d,]+貫/) || ['—'])[0]);
    確('積む量は、一か月から六か月まで選べる', ['1か月', '2か月', '3か月', '4か月', '5か月', '6か月'].every((t) => 釦ら().some((b) => b.textContent.trim() === t)));
    await rc('2か月'); const 見 = 文().match(/護衛(\d+)人・兵糧([\d,]+)石/), 日 = (文().match(/に発ち、((?:\d+年)?\d+月\d+日)に着く/) || [])[1];
    await click(釦ら().find((b) => b.textContent.trim() === '送る'));
    確('送れば窓が閉じ、囲みの帳に、向かっている小荷駄が出る', !/積む量/.test(文()) && 見 && new RegExp(`那古野城から、兵糧${見[2]}石（護衛${見[1]}人）が${日}に着く`).test(文()), (文().match(/那古野城から、兵糧[^。]*。/) || ['—'])[0]);
    await rc('兵糧攻め'); await flush(); await rc('10日へ'); await flush(); await flush(); for (let i = 0; i < 4; i++) if (!(await rc('断る') || await rc('閉じる'))) break;
    await rc('兵糧攻め'); await flush(); for (let i = 0; i < 4; i++) if (!(await rc('断る') || await rc('閉じる'))) break;

    console.log('── 三　地図の荷の印');
    const a = 城(s, 'nagoya'), b = 城(s, 'kiyosu'); await 押す(a.x + (b.x - a.x) * 0.02, a.y + (b.y - a.y) * 0.02);
    /* 発ったばかりの荷は城の印と同じ所にあるので、城の帳が開いてもよい。道の半ばに置き直して押す */
    const t = 静('oda'); 囲む(t, 'oda', 'nagoya', 'kiyosu', 5000, 1.5); t.旬 = 1; t.sieges[0].decided = 時.刻みの札(t);
    t.小荷駄 = [{ id: 'n1', 家: 'oda', 出: 'nagoya', 城: 'kiyosu', path: ['nagoya', 'kiyosu'], prog: 0.5, 支度: 0, 護衛: 80, 米: 3000, 済: [] }];
    await 開く(t); await 押す((a.x + b.x) / 2, (a.y + b.y) / 2); const 帳 = 文();
    確('道の半ばの印を押せば、小荷駄の帳が開く', /護衛80人・兵糧3,000石/.test(帳) && /発った城那古野城/.test(帳) && /清洲城を囲む織田家の軍/.test(帳), (帳.match(/荷護衛80人.*?閉じる/) || ['—'])[0].slice(0, 120));
    await rc('閉じる'); 確('閉じれば地図へ戻る', !/発った城那古野城/.test(文()));
    /* 手元の金が足りなければ、送れない訳を出す */
    const u = 静('oda'); 城(u, 'nagoya').food = 20000; 城(u, 'nagoya').local = 2500; u.factions.oda.gold = 5; 囲む(u, 'oda', 'nagoya', 'kiyosu', 5000, 1.5);
    await 開く(u); await rc('小荷駄を送る');
    確('運び賃が足りなければ、訳が出て送れない', /一か月分の運び賃（[\d,]+貫）も払えません/.test(文()) && 釦ら().find((b) => b.textContent.trim() === '送る').disabled, (文().match(/手元の金が足りず[^。]*。/) || ['—'])[0]);
  }
  {
    const s = 静('oda'); 囲む(s, 'oda', 'nagoya', 'kiyosu', 5000, 1.5); const sg = s.sieges[0];
    await 新しく(React.createElement(SiegePanel, { g: s, sg, onChoose: () => {} })); 確('風雲モードの囲みの帳（段を渡さない）には、小荷駄の段が出ない', !/小荷駄/.test(文()));
  }

  console.log('── 四　敵の小荷駄を襲う');
  {
    /* 今川家が刈谷城を取って鳴海城を囲み、岡崎城から小荷駄が来る。那古野城から襲える */
    const 仕込む = () => {
      const s = 静('oda'); 城(s, 'kariya').faction = 'imagawa'; for (const g of s.generals) if (g.at === 'kariya') g.at = null;
      囲む(s, 'imagawa', 'yoshida', 'narumi', 3000, 1); s.旬 = 1; 城(s, 'narumi').food = 1500; 城(s, 'nagoya').local = 1500;
      s.小荷駄 = [{ id: 'n1', 家: 'imagawa', 出: 'kariya', 城: 'narumi', path: ['kariya', 'narumi'], prog: 0, 支度: 0, 護衛: 50, 米: 1000, 済: [] }]; return s;
    };
    const s = 仕込む(); await 開く(s);
    確('囲まれた側の帳には「小荷駄を送る」が無い。問いは、囲みの帳が開いているあいだは出ない', !!btn('籠城して待つ') && !btn('小荷駄を送る') && !/襲いますか/.test(文()));
    await rc('籠城して待つ'); await flush(); const 問 = 文();
    確('囲みの帳が済めば、襲うかを尋ねられる', /敵の小荷駄を襲いますか/.test(問) && /那古野城 ?兵300人/.test(問) && /奪える見込み\d+％/.test(問) && /鳴海城へ運び込みます/.test(問), (問.match(/敵の小荷駄を襲いますか.*?運び込みます/) || ['—'])[0].slice(0, 200));
    await rc('見送る'); await flush(); 確('見送れば閉じて、同じ小荷駄では尋ねない', !/襲いますか/.test(文()));

    const t = 仕込む(); await 開く(t); await rc('籠城して待つ'); await flush(); const 元の賽 = Math.random;
    await click(釦ら().find((b) => b.textContent.trim() === '襲う')); 確('襲うと決めれば、問いが閉じる', !/襲いますか/.test(文()));
    Math.random = dom.window.Math.random = () => 0.3; await rc('20日へ'); await flush(); await flush(); await flush(); Math.random = dom.window.Math.random = 元の賽;
    for (let i = 0; i < 4 && !/軍勢の報せ/.test(文()); i++) await rc('断る');
    const 報 = (文().match(/鳴海城の囲みへ向かう今川家の小荷駄を、[^。]*。[^。]*。/) || ['—'])[0];
    確('次の十日に襲い、結果が報せに出る', /那古野城の.*が兵300人で襲い、兵糧1,000石を奪った/.test(報) && /鳴海城へ運び込んだ/.test(報), 報);
  }

  console.log(咎.length ? `\nエラー: ${咎.length}件が通らなかった（${咎.join('／')}）` : '\nエラー: なし');
  process.exit(咎.length ? 1 : 0);
})();
