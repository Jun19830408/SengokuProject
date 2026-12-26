/* ==========================================================================
   風雲モード：自家の城を押すと、城の様子が見られる（ui/MapScreen.jsx 風雲の押し・ui/CastleSheet.jsx 見るだけ）

   遊ぶ人の申し出：「風雲モードですが、少なくとも自家の情報(城を押して情報が見れる)はわかるようにしたいです」。
   もとは、大名になる前の主人公の地図は見るだけで、城を押しても何も開かなかった。

     一　城の帳の「見るだけ」：城の様子（城主・石高・兵数・兵糧・城防・所属武将）は出て、下知の欄（命令）は出ない
     二　風雲の地図：自家の城を押すと帳が開く。「戻る」で閉じる。別の自家の城を押せば、その城に替わる
     三　よその家の城は、押しても開かない（開いていた帳は閉じる）。引きずったあとは開かない
     四　キャンペーンの城の帳は、これまでどおり（下知の欄が出る）
   ========================================================================== */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  if (p === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  if (p === 'canvas') return { width: 1000, height: 620 };
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 1000; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 620; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 1000, height: 620, right: 1000, bottom: 620 }; };
if (!dom.window.structuredClone) dom.window.structuredClone = structuredClone;

const errs = [];
console.error = (...a) => errs.push(String(a[0]).slice(0, 300));
const 書く = (t) => process.stdout.write(t + '\n');

const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, MapScreen, CastleSheet, initState } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { 書く(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 文 = () => document.body.textContent.replace(/\s+/g, ' ');
const 帳 = () => document.querySelector('.sheet');
const 釦の字 = () => [...document.querySelectorAll('.sheet button')].map((b) => b.textContent.trim());

(async () => {
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };

  書く('── 一　城の帳の「見るだけ」');
  {
    const s = initState('oda'), 城 = s.castles.find((c) => c.faction === 'oda');
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(CastleSheet, { g: s, castle: 城, land: false, tab: '内政', setTab: () => {}, onClose: () => {}, 見るだけ: true })); });
    const t = 文(), 釦 = 釦の字();
    確('城の名と家の名が出る', t.includes(城.name) && t.includes(s.factions.oda.name));
    確('城の様子が読める（城主・石高・兵数・兵糧・城防・民忠）', ['城主', '石高', '兵数', '兵糧', '城防', '民忠'].every((k) => t.includes(k)));
    確('自家の城なので、内情を伏せない（「内情は掴めていない」と出ない。兵力の内訳と所属武将が出る）', !t.includes('内情は掴めていない') && t.includes('兵力の内訳') && t.includes('所属武将'));
    const 将 = s.generals.find((x) => x.at === 城.id && x.faction === 'oda' && !x.captive);
    確('城にいる将の名が出る', !!将 && t.includes(将.name), 将 ? 将.name : 'なし');
    確('下知の欄（命令）は出ない', !t.includes('命令') && !釦.some((b) => ['内政', '軍事', '人事', '外交', '調略', '特殊勢力'].includes(b)), `釦：${釦.join('・')}`);
    確('押せる釦は「戻る」だけ', 釦.length === 1 && /戻る/.test(釦[0]), `釦：${釦.join('・')}`);
    確('「働ける者」の数は出さない', !t.includes('働ける者') && !t.includes('本月の務めは済んだ'));
    await act(async () => { root.unmount(); });
    /* 四　キャンペーンの帳は、これまでどおり */
    const r2 = createRoot(document.getElementById('r'));
    await act(async () => { r2.render(React.createElement(CastleSheet, { g: s, castle: 城, land: false, tab: '内政', setTab: () => {}, onClose: () => {} })); });
    const t2 = 文(), 釦2 = 釦の字();
    確('見るだけでない帳（キャンペーン）は、これまでどおり下知の欄が出る', t2.includes('命令') && ['内政', '軍事', '人事'].every((k) => 釦2.includes(k)));
    await act(async () => { r2.unmount(); });
  }

  書く('── 二・三　風雲の地図で城を押す');
  {
    const s = initState('oda'); H.風雲を始める(s); s.風雲.知らせ = [];
    let 盤 = s; const setG = (f) => { 盤 = typeof f === 'function' ? f(盤) : f; };
    const root = createRoot(document.getElementById('r'));
    const 描く = async () => { await act(async () => { root.render(React.createElement(MapScreen, { g: 盤, setG, terrain: null, land: true, onSave: () => {}, saves: [], onTitle: () => {} })); }); await flush(); };
    await 描く();
    確('風雲の地図が描ける（例外で落ちない）', errs.length === 0, errs[0] || '');
    確('大名になる前の画面である（屋敷の欄が出て、「次月へ」の帯は出ない）', !!document.querySelector('canvas') && !文().includes('次月へ'));
    確('押す前は、城の帳は出ていない', !帳());
    const 絵 = document.querySelector('.mapwrap canvas'), 居 = 盤.castles.find((c) => c.id === 盤.風雲.城);
    /* 地図は主人公の城を真ん中に、倍二.四で始まる（MapScreen の初めの眺め）。画面は千×六百二十（上の差し替え） */
    const 所 = (c) => ({ clientX: 500 + (c.x - 居.x) * 2.4, clientY: 310 + (c.y - 居.y) * 2.4 });
    const 押す = async (c, 引きずる = 0) => {
      const p = 所(c);
      await act(async () => { 絵.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, ...p })); });
      if (引きずる) await act(async () => { 絵.dispatchEvent(new dom.window.MouseEvent('mousemove', { bubbles: true, clientX: p.clientX + 引きずる, clientY: p.clientY })); 絵.dispatchEvent(new dom.window.MouseEvent('mousemove', { bubbles: true, clientX: p.clientX, clientY: p.clientY })); });
      await act(async () => { 絵.dispatchEvent(new dom.window.MouseEvent('mouseup', { bubbles: true, ...p })); });
      await flush();
    };
    確('主人公の城は自家の城', !!居 && 居.faction === 盤.player, 居 ? 居.name : 'なし');
    await 押す(居);
    確('自家の城（主人公の居る城）を押すと、城の帳が開く', !!帳() && 帳().textContent.includes(居.name), 帳() ? 帳().textContent.slice(0, 30) : 'なし');
    確('帳には城の様子が出て、下知の欄は出ない', !!帳() && ['石高', '兵数', '所属武将'].every((k) => 帳().textContent.includes(k)) && !帳().textContent.includes('命令'));
    確('押せる釦は「戻る」だけ', 釦の字().length === 1 && /戻る/.test(釦の字()[0]), 釦の字().join('・'));
    await act(async () => { document.querySelector('.sheet button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush();
    確('「戻る」で閉じる', !帳());
    /* 別の自家の城。主人公の城から画面の内（四百歩の内）にあるものを選ぶ。無ければ、城を一つ自家へ移して確かめる */
    const 内か = (c) => { const p = 所(c); return p.clientX > 20 && p.clientX < 980 && p.clientY > 20 && p.clientY < 600; };
    /* 押した所から指の幅（二十六÷倍）の内で、いちばん近い自家の城が開く。城の真上を押すので、自家の城なら離れていなくてよい */
    const 別 = 盤.castles.find((c) => c.faction === 盤.player && c.id !== 居.id && 内か(c));
    確('自家の別の城が画面の内にある', !!別, 別 ? 別.name : 'なし');
    if (別) {
      await 押す(別);
      確('別の自家の城を押すと、その城の帳が開く', !!帳() && 帳().textContent.includes(別.name), 帳() ? 帳().textContent.slice(0, 30) : 'なし');
    }
    /* よその家の城は、指の幅の内に自家の城が無いものを選ぶ（あれば、近い自家の城が開くのが正しい） */
    const 他 = 盤.castles.find((c) => c.faction !== 盤.player && 内か(c) && 盤.castles.every((o) => o.faction !== 盤.player || Math.hypot(o.x - c.x, o.y - c.y) > 26 / 2.4 * 1.05));
    確('よその家の城が画面の内にある', !!他, 他 ? `${他.name}（${(盤.factions[他.faction] || {}).name}）` : 'なし');
    if (他) {
      await 押す(他);
      確('よその家の城を押しても開かない（開いていた帳は閉じる）', !帳());
      await 押す(居); 確('（もう一度、自家の城を押せば開く）', !!帳());
      await 押す(他); 確('よその家の城を押すと閉じる', !帳());
    }
    await 押す(居, 40);
    確('地図を引きずったあとは開かない', !帳());
    /* 城が人手に渡れば閉じる */
    await 押す(居); 確('（開く）', !!帳());
    盤 = structuredClone(盤); 盤.castles.find((c) => c.id === 居.id).faction = 他 ? 他.faction : 'imagawa';
    await 描く();
    確('開いていた城がよその家のものになれば、帳は閉じる', !帳());
    確('通して例外が無い', errs.length === 0, errs[0] || '');
    await act(async () => { root.unmount(); });
  }

  書く(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { 書く('しくじり ' + (e && e.stack || e)); 書く('\nエラー: しくじり'); process.exit(1); });
