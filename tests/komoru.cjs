/* 城攻めの決まり：劣勢の城方は籠る・兵糧半年分・三.五倍で強攻（GDD 9.2。キャンペーンだけ）。

   遊ぶ側の申し出は「AI(自軍、他国含めて)の基本戦略は包囲とし、城兵の3.5倍以上の兵で攻めた場合のみ強攻するという
   のはどうでしょうか？」「特に、3の劣勢で籠るのは重要です。これでかなり結果が変わると思います。今まで必ず野戦に
   なっていたのが問題ですね。」であった。

     一　籠るか籠らないかの分かれ目（倍・城兵二百・後詰・別の家の囲み・風雲モード）
     二　盤の外の戦：籠る城には野戦が起きず、双方の兵が減らないまま囲みに入る
     三　他家の加勢は囲みに並び、強攻の比・兵糧・損を分け合い、囲みが解ければ帰る
     四　月送り：三.五倍に届けば三十日に一度攻めかかる。届かなければ囲んで待つ。攻めの軍は兵糧を半年分積む
     五　画面：自家の城に着いた敵には「城に籠る」を選べる。「籠城して待つ」で囲みの日数と兵糧が進む。
         三.五倍の寄せ手は、着いた次の回（十日後）に攻めかかってくる。「討って出る」は必ず城の盤を開く
     六　画面：敵の城へ倍以上で着けば、野戦にならず囲みの画面が開く。倍に足りなければ城下の野戦になる */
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
let 種 = 0x6b0a;
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
dom.window.Math.random = Math.random;
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, App, React, initState, findPath, advanceMonth, resolveOffscreen, newRoster,
  relOf, 籠るか, 籠れるか, 城の兵, 城を押す比, 囲みの加勢ら, 攻めに積む糧 } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 人 = (n) => Math.round(n).toLocaleString('ja-JP');

/* ------------------------------------------------------------------ 盤の仕込み */
const 隣 = (s, a, b) => (findPath(a.id, b.id) || []).length === 2;
/* 他家どうしで隣り合う三つの城（寄せる家・守る家・加勢の家）を選ぶ。守る城には将がいる。主従や同盟の家どうしでは囲みが
   解かれるので、間柄の無い家から選ぶ */
const 他人 = (s, a, b) => ['同盟', '従属', '臣従', '不可侵'].every((k) => relOf(s, a.faction, b.faction).state !== k && relOf(s, b.faction, a.faction).state !== k);
function 三家(s) {
  const 城ら = s.castles.filter((c) => c.faction && !String(c.faction).startsWith('_') && c.faction !== s.player);
  for (const 守 of 城ら) {
    if (!s.generals.some((g) => g.at === 守.id && g.faction === 守.faction && !g.captive)) continue;
    const 寄 = 城ら.filter((c) => c.faction !== 守.faction && 他人(s, c, 守) && 隣(s, c, 守));
    for (const a of 寄) for (const b of 寄) if (a.faction !== b.faction && 他人(s, a, b)) return { 守, 攻: a, 加: b };
  }
  return null;
}
/* 軍を一つ足す。出た城の将を一人付ける（将のいない軍は、月の終わりと記録を読むときに片づけられる）。将の器量は並に揃え、
   押す比を兵の比に合わせる。兵は、将の手勢も含めた総勢 */
const 軍を足す = (s, id, 家, 城, 出, 兵, 他 = {}) => {
  const 将 = s.generals.find((g) => g.at === 出.id && g.faction === 家 && !g.captive && !g.lord) || s.generals.find((g) => g.faction === 家 && g.at && g.at !== 城.id && !g.captive);
  if (将) Object.assign(将, { at: null, lead: 60, valor: 60, wit: 50, retinue: Math.min(将.retinue || 0, Math.round(兵 / 2)) });
  const 地 = 兵 - (将 ? 将.retinue : 0);
  const a = { id, faction: 家, from: 出.id, gens: 将 ? [将.id] : [], local: 地, localTrain: 66, rost: newRoster(地, `arm-${id}`), men: 兵,
    at: 城.id, path: [城.id], prog: 0, food: Math.round(兵 * 1.2), target: 城.id, ...他 };
  s.armies.push(a); return a;
};
const 記 = (s, n = 0) => (s.chronicle || []).slice(n).map((e) => e.text);

console.log('── 一　籠るか籠らないか');
{
  const s = initState('oda'); const { 守, 攻, 加 } = 三家(s); 守.出城 = null;
  const 兵 = 城の兵(s, 守), a = 軍を足す(s, 'A1', 攻.faction, 守, 攻, 兵 * 2);
  確('寄せ手が城兵の倍以上なら籠る', 籠るか(s, 守, a), `${守.name}の城兵${人(兵)}人・寄せ手${人(a.men)}人`);
  a.men = Math.round(兵 * 1.95);
  確('倍に足りなければ野に出る', !籠るか(s, 守, a), `寄せ手${人(a.men)}人`);
  const b = 軍を足す(s, 'A2', 攻.faction, 守, 攻, Math.round(兵 * 0.2));
  確('同じ月に着いた味方の軍も合わせて数える', 籠るか(s, 守, a), `${人(a.men)}人と${人(b.men)}人`);
  const t = structuredClone(s); t.風雲 = { 城: 守.id };
  確('風雲モードでは籠らない（もとの決まりのまま）', !籠るか(t, t.castles.find((c) => c.id === 守.id), t.armies.find((x) => x.id === 'A1')));
  const 後 = 軍を足す(s, 'R1', 守.faction, 守, 守, 500, { target: null, 在陣: 守.id });
  確('城の下に城方の軍が陣を張っていれば、野に出る', !籠るか(s, 守, a));
  後.在陣 = null; 後.target = 守.id; 後.relief = 守.id; 後.at = 攻.id; 後.path = [攻.id, 守.id]; 後.prog = 0.5;
  確('まだ道中の援軍は数えない（籠って待つ）', 籠るか(s, 守, a));
  s.armies = s.armies.filter((x) => x.id !== 'R1');
  const 薄 = structuredClone(s), 薄城 = 薄.castles.find((c) => c.id === 守.id); 薄城.local = 120;
  for (const g of 薄.generals) if (g.at === 薄城.id) g.at = null;
  確('城兵が二百に満たない城は、野戦になる', !籠るか(薄, 薄城, 薄.armies.find((x) => x.id === 'A1')), `城兵${城の兵(薄, 薄城)}人`);
  const 無 = structuredClone(s), 無城 = 無.castles.find((c) => c.id === 守.id); for (const g of 無.generals) if (g.at === 無城.id) g.at = null;
  確('将のいない城も同じ決まりで籠る', 無城.local >= 200 && 籠るか(無, 無城, 無.armies.find((x) => x.id === 'A1')), `城兵${人(無城.local)}人`);
  const 別 = structuredClone(s); 軍を足す(別, 'B1', 加.faction, 別.castles.find((c) => c.id === 守.id), 加, 4000, { sieging: true });
  別.sieges = [{ castleId: 守.id, armyId: 'B1', months: 1, decided: null }];
  確('味方でない別の家がもう囲んでいる城は、野戦になる', !籠るか(別, 別.castles.find((c) => c.id === 守.id), 別.armies.find((x) => x.id === 'A1')));
}

console.log('── 二　盤の外の戦：籠る城は、野戦なしで囲みに入る');
{
  const 起こす = (比, 風雲) => {
    const s = initState('oda'); const { 守, 攻 } = 三家(s); if (風雲) s.風雲 = { 城: s.factions.oda.本拠 };
    const 兵 = 城の兵(s, 守), a = 軍を足す(s, 'A1', 攻.faction, 守, 攻, Math.round(兵 * 比)); s.pendingArrivals = ['A1'];
    const n = s.chronicle.length, t = resolveOffscreen(s, 'A1', 守.id), c = t.castles.find((x) => x.id === 守.id), b = t.armies.find((x) => x.id === 'A1');
    return { t, c, b, 前兵: 兵, 前寄: a.men, 文: 記(t, n), 囲: t.sieges.find((x) => x.castleId === 守.id) };
  };
  const 籠 = 起こす(2.5);
  確('倍以上なら囲みに入り、城方も寄せ手も兵が減らない', !!籠.囲 && 籠.囲.armyId === 'A1' && 籠.囲.months === 0 && 籠.b.sieging
    && 城の兵(籠.t, 籠.c) === 籠.前兵 && 籠.b.men === 籠.前寄, `城方${人(城の兵(籠.t, 籠.c))}人・寄せ手${人(籠.b.men)}人`);
  確('戦国記には、籠って囲まれたと残る（城下の戦とは書かれない）', 籠.文.some((x) => /籠/.test(x)) && !籠.文.some((x) => /下で.+が戦い/.test(x)), 籠.文[0] || '—');
  const 野 = 起こす(1.5);
  確('倍に足りなければ、もとのとおり城下の野戦になる', 野.文.some((x) => /下で.+が戦い/.test(x)), (野.文.find((x) => /が戦い/.test(x)) || '—').slice(0, 60));
  const 風 = 起こす(2.5, true);
  確('風雲モードでは、倍以上でも城下の野戦になる', 風.文.some((x) => /下で.+が戦い/.test(x)), (風.文.find((x) => /が戦い/.test(x)) || '—').slice(0, 60));
}

console.log('── 三　他家の加勢は囲みに並ぶ');
{
  const s = initState('oda'); const { 守, 攻, 加 } = 三家(s); 守.出城 = null; 守.food = 900000; 守.intrigue = null;
  const 兵 = 城の兵(s, 守), a = 軍を足す(s, 'A1', 攻.faction, 守, 攻, Math.round(兵 * 2.2), { food: 900000 });
  s.pendingArrivals = ['A1']; let t = resolveOffscreen(s, 'A1', 守.id);
  軍を足す(t, 'K1', 加.faction, t.castles.find((c) => c.id === 守.id), 加, Math.round(兵 * 0.9), { aid: 攻.faction, food: 900000 });
  t.pendingArrivals = ['K1']; t = resolveOffscreen(t, 'K1', 守.id);
  const 城 = t.castles.find((c) => c.id === 守.id), 主 = t.armies.find((x) => x.id === 'A1'), 加勢 = t.armies.find((x) => x.id === 'K1');
  確('後から着いた加勢は、戦わずに囲みに並ぶ（囲む軍は入れ替わらない）', !!加勢 && 加勢.men === Math.round(兵 * 0.9)
    && (t.sieges.find((x) => x.castleId === 守.id) || {}).armyId === 'A1' && 囲みの加勢ら(t, 城).some((x) => x.id === 'K1'));
  確('城を押す比に、加勢の兵も数える', Math.abs(城を押す比(t, [主, ...囲みの加勢ら(t, 城)], 城の兵(t, 城)) - 3.1) < 0.1,
    `囲む軍だけ${城を押す比(t, [主], 城の兵(t, 城)).toFixed(1)}倍・加勢も込めて${城を押す比(t, [主, 加勢], 城の兵(t, 城)).toFixed(1)}倍`);
  const 前糧 = 加勢.food, u = advanceMonth(t, t), 加後 = u.armies.find((x) => x.id === 'K1');
  確('加勢も己の兵糧を食う', !!加後 && 前糧 - 加後.food > 加勢.men * 0.15, 加後 ? `ひと月に${人(前糧 - 加後.food)}石（${人(加勢.men)}人）` : '軍が無い');
  /* 囲みが解ければ帰る */
  const v = structuredClone(u); v.sieges = v.sieges.filter((x) => x.castleId !== 守.id); v.armies = v.armies.filter((x) => x.id !== 'A1');
  const w = advanceMonth(v, v), 帰 = w.armies.find((x) => x.id === 'K1');
  確('囲みが解ければ、加勢は国元へ帰る', !帰 || (帰.at !== 守.id) || (帰.path || []).length > 1 || !帰.sieging, 帰 ? '道中' : '帰陣した');
}

console.log('── 四　月送りの強攻と兵糧');
{
  const 囲ませる = (比) => {
    const s = initState('oda'); const { 守, 攻 } = 三家(s); 守.出城 = null; 守.food = 900000; 守.def = 60; 守.intrigue = null;
    const 兵 = 城の兵(s, 守); 軍を足す(s, 'A1', 攻.faction, 守, 攻, Math.round(兵 * 比), { food: 9000000, sieging: true });
    s.sieges = [{ castleId: 守.id, armyId: 'A1', months: 0, decided: null }];
    return { s, 城: 守.id, 名: 守.name };
  };
  const 数 = (比, 月) => {
    let { s, 城, 名 } = 囲ませる(比), 度 = 0, 月ごと = 0, 囲んだ月 = 0;
    const 家 = s.castles.find((c) => c.id === 城).faction;
    for (let m = 0; m < 月; m++) {
      const n = s.chronicle.length; s = advanceMonth(s, s);
      const k = 記(s, n).filter((x) => x.includes(名) && x.includes('攻めかかった')).length; 度 += k; 月ごと = Math.max(月ごと, k);
      if (s.castles.find((c) => c.id === 城).faction !== 家 || !s.armies.some((a) => a.id === 'A1') || !s.sieges.some((x) => x.armyId === 'A1')) break;
      囲んだ月++;
    }
    return { 度, 月ごと, 囲んだ月 };
  };
  const 四 = 数(4, 1), 三 = 数(3, 4);
  確('四倍の寄せ手は、次の月に攻めかかる（一月に一度）', 四.度 === 1 && 四.月ごと === 1);
  確('三倍の寄せ手は、攻めかからずに囲み続ける', 三.度 === 0 && 三.囲んだ月 >= 2, `${三.囲んだ月}か月囲んで、攻めかかった月は無い`);
  確('攻めの軍に積む兵糧は、キャンペーンで一人一.二石、風雲モードは〇.六石のまま', 攻めに積む糧({}) === 1.2 && 攻めに積む糧({ 風雲: {} }) === 0.6);
  /* 全部の家を采配に任せて月を送り、立った攻めの軍の兵糧を見る */
  let s = initState('oda'); s.autoPlay = true; const 見た = new Set(s.armies.map((a) => a.id)), 率 = [];
  for (let m = 0; m < 8 && 率.length < 12; m++) {
    s = advanceMonth(s);
    for (let q = 0; q < 60 && (s.clashes || []).length; q++) s = H.resolveClashOffscreen(s);
    for (let q = 0; q < 160 && (s.pendingArrivals || []).length; q++) {
      const a = s.armies.find((x) => x.id === s.pendingArrivals[0]); const 的 = a && s.castles.find((c) => c.id === a.at);
      if (!a || !的) { s.pendingArrivals = s.pendingArrivals.slice(1); continue; } s = resolveOffscreen(s, a.id, 的.id);
    }
    for (const a of s.armies) if (!見た.has(a.id)) { 見た.add(a.id); if (a.要り != null && !a.relief && !a.aid) 率.push(a.food / Math.max(1, a.men)); }
  }
  const 中 = [...率].sort((x, y) => x - y)[Math.floor(率.length / 2)];
  確('他家の攻めの軍は、兵糧を半年分ほど積んで出る', 率.length >= 5 && 中 > 1 && 中 <= 1.3, `${率.length}軍・中ほど一人${(中 || 0).toFixed(2)}石（もとは〇.六石）`);
}

/* ------------------------------------------------------------------ 画面 */
const 蔵 = new Map();
dom.window.storage = {
  get: async (k) => (蔵.has(k) ? { key: k, value: 蔵.get(k) } : null),
  set: async (k, v) => { 蔵.set(k, v); return { key: k, value: v }; },
  delete: async (k) => { 蔵.delete(k); return {}; },
};
const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
const M = (t, el) => el.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: 450, clientY: 300 }));
const click = async (el) => { for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { M(t, el); }); await flush(); };
const btn = (t) => [...document.querySelectorAll('button,.mbtn')].find((b) => b.textContent.trim().includes(t) && !b.disabled);
const rc = async (t) => { const el = btn(t); if (!el) return false; await click(el); return true; };
const 文 = () => { const b = document.body.cloneNode(true); for (const x of b.querySelectorAll('style,script')) x.remove(); return b.textContent.replace(/\s+/g, ' '); };
/* 画面の中の盤を、組み立てた部品の木から読む（記録は月が変わるまで書かれないので、決めた直後の盤は蔵からは読めない） */
const 盤 = () => {
  const 根 = document.getElementById('r'), k = Object.keys(根).find((x) => x.startsWith('__reactContainer'));
  const 積 = [根[k].stateNode.current], 見た = new Set();        // いま画面に出ている側の木（裏の木には一つ前の盤が残る）
  while (積.length) {
    const n = 積.pop(); if (!n || 見た.has(n)) continue; 見た.add(n);
    for (let h = n.memoizedState, i = 0; h && i < 40; h = h.next, i++) { const v = h.memoizedState; if (v && v.castles && v.armies && v.sieges) return v; }
    if (n.child) 積.push(n.child); if (n.sibling) 積.push(n.sibling);
  }
  return null;
};
let root = null;
const 開く = async (s) => {
  if (root) await act(async () => { root.unmount(); });
  蔵.clear(); 蔵.set('sengoku:save1', JSON.stringify({ v: 1, at: Date.now(), state: s }));
  document.body.innerHTML = '<div id="r"></div>'; rafMap.clear();
  root = createRoot(document.getElementById('r'));
  await act(async () => { root.render(React.createElement(App)); }); await flush(); await flush();
  await rc('続きから'); await flush(); await flush(); await flush();
};
/* 自家の城と、隣の敵の城。自家の城には将がいる */
function 組(s) {
  for (const c of s.castles.filter((x) => x.faction === s.player)) {
    if (!s.generals.some((g) => g.at === c.id && g.faction === c.faction && !g.captive)) continue;
    const e = s.castles.find((d) => d.faction !== s.player && !String(d.faction).startsWith('_') && 隣(s, c, d)
      && s.generals.some((g) => g.at === d.id && g.faction === d.faction && !g.captive));
    if (e) return { 己: c, 敵: e };
  }
  return null;
}

(async () => {
  console.log('── 五　画面：自家の城に着いた敵');
  const 攻められる = (比, 知略 = 50) => {
    const s = initState('oda'); const { 己, 敵 } = 組(s); 己.local = 2000; 己.food = 40000; 己.rost = null; 己.出城 = null; 己.intrigue = null;
    /* 城の将の知略を揃える。知略の高い将がいると、寡兵のときに奇襲の献策の窓が先に出る（core/ambush.js） */
    for (const g of s.generals) if (g.at === 己.id) g.wit = 知略;
    const 兵 = 城の兵(s, 己), a = 軍を足す(s, 'foe', 敵.faction, 己, 敵, Math.round(兵 * 比), { food: 30000 });
    s.pendingArrivals = ['foe']; s.monthEvents = [];
    return { s, 己, 兵, a };
  };
  {
    const { s, 己, 兵 } = 攻められる(3);
    await 開く(s);
    const 釦 = document.querySelector('button.城に籠る');
    確('出陣前の画面に「城に籠る」が並ぶ', !!釦, 釦 ? 釦.textContent.replace(/\s+/g, ' ').slice(0, 60) : 文().slice(0, 120));
    if (釦) { await click(釦); await flush(); await flush(); }
    const t = 盤(), c = t && t.castles.find((x) => x.id === 己.id), sg = t && t.sieges.find((x) => x.castleId === 己.id);
    確('籠れば野戦は起きず、囲みに入る（城兵も寄せ手も減らない）', !!sg && sg.months === 0 && 城の兵(t, c) === 兵
      && (t.armies.find((x) => x.id === 'foe') || {}).men === s.armies.find((x) => x.id === 'foe').men, c ? `城兵${人(城の兵(t, c))}人` : '盤が読めない');
    await rc('承知'); await rc('閉じる'); await flush();
    確('囲みの画面が開き、三.五倍に届かず囲んで待つと言う', /包囲中（0日）/.test(文()) && /いまは三.五倍に届かず、囲んで兵糧が尽きるのを待っている/.test(文()),
      (文().match(/攻め手の押す力[^込]*込み/) || ['—'])[0]);
    const 前糧 = c.food, 前寄 = t.armies.find((x) => x.id === 'foe').food;
    await rc('籠城して待つ'); await flush(); await flush();
    const u = 盤(), c2 = u.castles.find((x) => x.id === 己.id), sg2 = u.sieges.find((x) => x.castleId === 己.id), a2 = u.armies.find((x) => x.id === 'foe');
    確('「籠城して待つ」で、囲みが十日進み、双方の兵糧が減る', !!sg2 && Math.abs(sg2.months - 1 / 3) < 1e-9 && c2.food < 前糧 && a2.food < 前寄,
      `城${人(前糧)}石→${人(c2.food)}石・寄せ手${人(前寄)}石→${人(a2.food)}石`);
  }
  {
    /* 四倍の寄せ手。着いた回は攻めかからず、次の回（十日後）に攻めかかってくる */
    const { s, 己 } = 攻められる(4); s.pendingArrivals = []; s.armies.find((x) => x.id === 'foe').sieging = true;
    s.sieges = [{ castleId: 己.id, armyId: 'foe', months: 0, decided: null }];
    await 開く(s);
    確('四倍で囲まれた回は、次の回の日付を挙げて、攻めかかってくると言う', new RegExp(`${H.時.先の日付(s, 1)}に攻めかかってくる`).test(文()), (文().match(/着いた次の回から[^。]*。[^。]*。/) || ['—'])[0]);
    await rc('籠城して待つ'); await flush(); await flush();
    確('着いた回には攻めかかってこない', !/城門の割り付け/.test(文()) && Math.abs(盤().sieges[0].months - 1 / 3) < 1e-9);
    const v = structuredClone(盤()); v.旬 = (v.旬 || 0) + 1; v.monthEvents = [];
    await 開く(v);
    確('次の回には、この回に攻めかかってくると言う', /この回に攻めかかってくる/.test(文()));
    await rc('籠城して待つ'); await flush(); await flush();
    確('次の回に「籠城して待つ」を選ぶと、攻めかかってくる（門の割り付けを問われる）', /城門の割り付け/.test(文()));
  }
  {
    const { s, 己 } = 攻められる(2.5); s.pendingArrivals = []; s.armies.find((x) => x.id === 'foe').sieging = true;
    s.sieges = [{ castleId: 己.id, armyId: 'foe', months: 0, decided: null }];
    const 元 = Math.random; Math.random = () => 0.99;
    await 開く(s); await rc('討って出る'); await flush(); await flush(); Math.random = 元;
    確('「討って出る」は、賽の目に関わらず城の盤を開く', /城門の割り付け/.test(文()));
  }

  console.log('── 六　画面：敵の城へ着いた自軍');
  const 攻める = async (比) => {
    const s = initState('oda'); const { 己, 敵 } = 組(s); 敵.出城 = null; 敵.intrigue = null; 敵.local = Math.max(敵.local, 1500); 敵.rost = null;
    const 兵 = 城の兵(s, 敵), a = 軍を足す(s, 'mine', 己.faction, 敵, 己, Math.round(兵 * 比), { food: 60000 });
    s.pendingArrivals = ['mine']; s.monthEvents = [];
    await 開く(s); return { s, 敵, 兵, a };
  };
  {
    const { 敵, 兵, a } = await 攻める(2.6);
    const t = 盤(), sg = t.sieges.find((x) => x.castleId === 敵.id);
    確('倍以上で着けば、野戦にならず囲みに入る', !!sg && sg.armyId === 'mine' && 城の兵(t, t.castles.find((c) => c.id === 敵.id)) === 兵 && !btn('自ら采を執る'),
      `城方${人(兵)}人・自軍${人(a.men)}人`);
    await rc('承知'); await rc('閉じる'); await flush();
    確('囲みの画面に、押す力と強攻・兵糧攻めの選びが出る', /包囲中（0日）/.test(文()) && /攻め手の押す力/.test(文()) && !!btn('兵糧攻め') && !!btn('強攻'),
      (文().match(/攻め手の押す力[^込]*込み/) || ['—'])[0]);
  }
  {
    const { 敵 } = await 攻める(1.4);
    for (let i = 0; i < 3 && !btn('自ら采を執る'); i++) { if (!(await rc('正面') || await rc('堂々') || await rc('承知'))) break; await flush(); }
    const t = 盤();
    確('倍に足りなければ、もとのとおり城下の野戦になる（「城に籠る」は出ない）', !t.sieges.some((x) => x.castleId === 敵.id) && !!btn('自ら采を執る') && !document.querySelector('.城に籠る'));
  }

  {
    /* 陣触れの軍が着いていて、軍議で攻めかかる。頼んだ家の加勢も同じ城の前に着いている */
    const s = initState('oda'); const { 己, 敵 } = 組(s); 敵.出城 = null; 敵.intrigue = null; 敵.local = Math.max(敵.local, 1500); 敵.rost = null;
    const 兵 = 城の兵(s, 敵), 加家 = s.castles.find((c) => c.faction && ![己.faction, 敵.faction].includes(c.faction) && !String(c.faction).startsWith('_')
      && s.generals.some((g) => g.at === c.id && g.faction === c.faction && !g.captive && !g.lord));
    軍を足す(s, 'mine', 己.faction, 敵, 己, Math.round(兵 * 1.6), { food: 60000, sieging: true }); 軍を足す(s, 'ally', 加家.faction, 敵, 加家, Math.round(兵 * 0.8), { food: 60000, aid: 己.faction });
    const 長 = s.generals.find((g) => g.id === s.armies.find((x) => x.id === 'mine').gens[0]);
    s.campaigns = [{ id: 'camp1', target: 敵.id, from: 己.id, leader: 長.id, leaderName: 長.name, armies: ['mine'], arrived: ['mine'], y: s.year, m: s.month, decided: null, waited: 0 }];
    s.pendingArrivals = []; s.monthEvents = [];
    await 開く(s);
    確('軍議の画面に、倍以上なら城方は籠ると添えてある', /軍議/.test(文()) && /城方の倍以上で寄せ、城の下に城方の援軍もいなければ、城方は打って出ずに籠る/.test(文()));
    await rc('攻めかかる'); await flush(); await flush();
    const t = 盤(), sg = t.sieges.find((x) => x.castleId === 敵.id);
    確('加勢と合わせて倍以上なら、軍議で攻めかかっても野戦にならず囲みに入り、軍議は終わる', !!sg && sg.armyId === 'mine' && !(t.campaigns || []).length
      && 城の兵(t, t.castles.find((c) => c.id === 敵.id)) === 兵, `城方${人(兵)}人・自軍${人(兵 * 1.6)}人・加勢${人(兵 * 0.8)}人`);
    await rc('承知'); await rc('閉じる'); await flush();
    確('囲みの画面に、加勢の兵も並ぶ', /包囲中（0日）/.test(文()) && new RegExp(`加勢（${s.factions[加家.faction].name}）`).test(文()), (文().match(/加勢（[^）]*）[\d,]+人/) || ['—'])[0]);
  }
  {
    /* 知略の高い将がいて寡兵のときは、奇襲の献策の窓が先に出る。その窓からも籠れる */
    const { s, 己, 兵 } = 攻められる(3, 92); await 開く(s);
    const 窓 = /本陣を衝/.test(文()) && !!btn('打って出ずに、城に籠る');
    if (窓) { await rc('打って出ずに、城に籠る'); await flush(); await flush(); }
    const t = 盤(), sg = t.sieges.find((x) => x.castleId === 己.id);
    確('奇襲の献策の窓からも「城に籠る」を選べる', 窓 && !!sg && 城の兵(t, t.castles.find((x) => x.id === 己.id)) === 兵, 窓 ? '' : 文().slice(-120));
  }

  console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('例外:', e.message, '\n', (e.stack || '').split('\n').slice(0, 6).join('\n')); console.log('エラー: 例外で終わった'); process.exit(1); });
