/* 囲みに並ぶ他家の加勢が、城攻めの盤に共に立つことを、画面から通しで確かめる（GDD 9.2 / 9.3。キャンペーンだけ）。

   遊ぶ側の申し出は「援軍も複数の城から出した場合で同じ時期に到着するのであれば…複数の援軍がともに合戦で戦うようにして
   ほしい」であった。囲みに並ぶ加勢は、采配の強攻の比に数える（core/kakomi.js）。盤の上の強攻でも、同じ兵が立って戦う。
     一　囲みの帳に加勢の兵が出て、盤にも加勢の将の隊が立つ
     二　戦のあと、加勢の損は加勢の軍から引かれ、遊ぶ側の軍や城の兵に紛れ込まない。将も入れ替わらない
     三　城が落ちれば加勢は国元へ帰る。保てば囲みに残る */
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
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 200));
let 種 = 0x3c71;
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
dom.window.Math.random = Math.random;
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, App, React, initState, findPath, newRoster, 城の兵, 解す } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};

/* ------------------------------------------ 遊ぶ側の囲みと、並ぶ加勢を仕込む
     落ちる組 … 寄せ手五千・加勢四千、城兵千二百・城防三十
     保つ組   … 寄せ手二千五百・加勢千五百、城兵三千・城防八十 */
function 仕込む({ 寄兵, 加兵, 城兵, 城防 }) {
  const s = initState('oda'); let 自 = null, 的 = null;
  for (const c of s.castles.filter((x) => x.faction === s.player)) {
    const d = s.castles.find((x) => x.faction && x.faction !== c.faction && !x.faction.startsWith('_') && (findPath(c.id, x.id) || []).length === 2);
    if (d && s.generals.some((x) => x.at === c.id && !x.captive)) { 自 = c; 的 = d; break; }
  }
  if (!自) return null;
  const 加家 = s.castles.find((x) => x.faction && ![自.faction, 的.faction].includes(x.faction) && !x.faction.startsWith('_')
    && s.generals.filter((g) => g.at === x.id && g.faction === x.faction && !g.captive).length >= 2);
  const 軍 = (id, 家, 出, 兵, 数, 他) => {
    const 将 = s.generals.filter((x) => x.at === 出.id && x.faction === 家 && !x.captive).slice(0, 数);
    for (const t of 将) Object.assign(t, { at: null, retinue: Math.min(t.retinue || 0, Math.round(兵 / (数 * 3))), rost: null });   // 手勢の名簿も、減らした数で組み直させる
    const 地 = 兵 - 将.reduce((a, x) => a + x.retinue, 0);
    s.armies.push({ id, faction: 家, from: 出.id, gens: 将.map((x) => x.id), local: 地, localTrain: 72, rost: newRoster(地, `arm-${id}`), men: 兵,
      at: 的.id, path: [的.id], prog: 0, food: 99999, target: 的.id, sieging: true, ...他 });
    return 将;
  };
  const 将 = 軍('siegeArmy', 自.faction, 自, 寄兵, 2, {}), 加将 = 軍('allyArmy', 加家.faction, 加家, 加兵, 2, { aid: 自.faction });
  for (const g of s.generals) if (g.at === 的.id) Object.assign(g, { retinue: Math.min(g.retinue || 0, 100), rost: null });
  的.local = 城兵; 的.rost = null; 的.food = 90000; 的.min = 80; 的.def = 城防; 的.出城 = null; 的.intrigue = null;
  s.sieges = [{ castleId: 的.id, armyId: 'siegeArmy', months: 1, decided: null }];
  return { s, 自, 的, 加家, 将, 加将, 寄兵, 加兵, 城兵, 城方: 城の兵(s, 的) };
}

const 蔵 = new Map();
dom.window.storage = {
  get: async (k) => (蔵.has(k) ? { key: k, value: 蔵.get(k) } : null),
  set: async (k, v) => { 蔵.set(k, v); return { key: k, value: v }; },
  delete: async (k) => { 蔵.delete(k); return {}; },
};
const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };
const M = (t, el) => el.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: 450, clientY: 300 }));
const click = async (el) => { for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { M(t, el); }); await flush(); };
const btns = () => [...document.querySelectorAll('button,.mbtn')];
const btn = (t) => btns().find((b) => b.textContent.trim().includes(t) && !b.disabled);
const rc = async (t) => { const el = btn(t); if (!el) return false; await click(el); return true; };
const txt = () => [...document.querySelectorAll('body *:not(style)')]
  .map((e) => (e.children.length ? '' : e.textContent)).join(' ').replace(/\s+/g, ' ');

/* 画面から強攻を起こして委ね、決着のあと月を送らずに記録の枠一へ書き出して、盤を読む（tests/gozume_tooshi.cjs と同じ運び） */
async function 通す(仕) {
  蔵.clear();
  蔵.set('sengoku:save1', JSON.stringify({ v: 1, at: Date.now(), state: 仕.s }));
  document.body.innerHTML = '<div id="r"></div>';
  const root = createRoot(document.getElementById('r'));
  await act(async () => { root.render(React.createElement(App)); }); await flush(); await flush();
  await rc('続きから'); await flush(); await flush();
  const 出た = { 強攻: !!btn('強攻') };
  if (!btn('強攻')) { await act(async () => { root.unmount(); }); return 出た; }
  await rc('強攻'); await flush(); await flush();
  if (btn('自ら采を執る')) { await rc('自ら采を執る'); await flush(); await flush(); }
  出た.始めの文 = txt();
  await rc('合戦開始'); await flush();
  let 刻み = 0;
  await rc('委ねて結果を見る');
  for (let k = 0; k < 60000; k++) {
    const q = [...rafMap.entries()]; rafMap.clear();
    if (q.length) { const ts = 2000 + (刻み++) * 90; await act(async () => { q.forEach(([, cb]) => cb(ts)); }); } else await flush();
    if (btn('戦場を離れる')) break;
  }
  出た.決着 = !!btn('戦場を離れる');
  出た.結び = (txt().match(/城は落ちた|寄せ手は退けられた|囲みへ戻った|城は落ちなかった/) || [''])[0];
  await rc('戦場を離れる'); await flush(); await flush();
  for (let k = 0; k < 6; k++) { if (await rc('承知') || await rc('閉じる')) continue; break; }
  // 月を送らずに書き出す（帯の「記録」→ 枠一）
  const 記録釦 = btns().find((b) => /^記録/.test(b.textContent.trim()) && b.textContent.trim().length < 30 && !b.disabled);
  if (記録釦) { await click(記録釦); await flush(); }
  const 枠 = btns().find((b) => /記録 一/.test(b.textContent));
  if (枠) { await click(枠); await flush(); await flush(); }
  await act(async () => { root.unmount(); });
  const raw = 蔵.get('sengoku:slot1');
  出た.st = raw ? JSON.parse(解す(raw)).state : null;
  return 出た;
}

(async () => {
  for (const [名, 設定] of [
    ['落ちる組', { 寄兵: 5000, 加兵: 4000, 城兵: 1200, 城防: 30 }],
    ['保つ組', { 寄兵: 2500, 加兵: 1500, 城兵: 3000, 城防: 80 }],
  ]) {
    console.log(`── ${名}`);
    const 仕 = 仕込む(設定);
    if (!仕) { console.log('エラー: 仕込める城の並びが無い'); process.exit(1); }
    const 加名 = 仕.s.factions[仕.加家.faction].name, 前総 = 仕.寄兵 + 仕.加兵;
    const 出 = await 通す(仕);
    確('盤を仕込めた', 出.強攻, `${仕.自.name}の軍${仕.寄兵}人と${加名}の加勢${仕.加兵}人が、${仕.的.name}（城方${仕.城方}人）を囲む`);
    if (!出.強攻) continue;
    /* 盤の上の帯に出る、寄せ手の頭数（端数の丸めで数人ずれる） */
    const 立 = Number(((出.始めの文.match(/^\s*[^\d]*([\d,]+)/) || [])[1] || '').replace(/,/g, ''));
    確('加勢の兵も盤に立つ（寄せ手の頭数が、二つの軍を足した数になる）', Math.abs(立 - 前総) <= 10, `${立}人`);
    確('決着がついた', 出.決着, 出.結び);
    確('月を送らずに記録が読める', !!出.st);
    if (!出.st) continue;
    const st = 出.st, 記 = (st.chronicle || []).map((e) => e.text), 城 = st.castles.find((c) => c.id === 仕.的.id), 落ちた = 城.faction === 仕.自.faction;
    const 我 = st.armies.find((a) => a.id === 'siegeArmy'), 加 = st.armies.find((a) => a.id === 'allyArmy');
    console.log(`    結び：${落ちた ? '城は落ちた' : '城は保った'}`);
    確(名 === '落ちる組' ? '落ちる組では城が落ちる' : '保つ組では城が保つ', 落ちた === (名 === '落ちる組'));
    const 文 = 記.find((t) => t.includes(`共に攻めた${加名}の加勢は`)) || '';
    const 失 = Number(((文.match(/加勢は([\d,]+)人を失った/) || [])[1] || '').replace(/,/g, ''));
    確('加勢の損が戦国記に残る', !!文 && 失 > 0 && 失 < 仕.加兵, (文.match(/共に攻めた.+?。/) || ['—'])[0]);
    確('遊ぶ側の軍に、加勢の兵も将も紛れ込まない', !!我 && 我.men > 0 && 我.men <= 仕.寄兵 && !仕.加将.some((x) => (我.gens || []).includes(x.id)),
      我 ? `${我.men}人（もと${仕.寄兵}人）` : '軍が無い');
    if (落ちた) {
      確('城が落ちれば、加勢は国元へ帰る', !加 || 加.at !== 仕.的.id || !加.sieging, 加 ? JSON.stringify({ at: 加.at, 的: 加.target }) : '帰陣した');
      const 戻 = 仕.加将.map((x) => st.generals.find((g) => g.id === x.id)).filter(Boolean);
      確('加勢の将は、もとの家の者のまま', 戻.every((g) => g.faction === 仕.加家.faction), 戻.map((g) => `${g.name}（${(st.factions[g.faction] || {}).name}）`).join('・'));
    } else {
      /* 損は隊ごとに丸めて足すので、軍の総勢とは数人ずれる */
      確('城が保てば、加勢は囲みに残り、損だけ減る', !!加 && 加.at === 仕.的.id && !!加.sieging && Math.abs(加.men - (仕.加兵 - 失)) <= 5, 加 ? `${加.men}人（もと${仕.加兵}人・失${失}人）` : '軍が無い');
      確('囲みは遊ぶ側の軍のまま続く', (st.sieges.find((x) => x.castleId === 仕.的.id) || {}).armyId === 'siegeArmy');
      確('加勢の将の手勢と地の兵の和が、軍の総勢に合う', !!加 && 加.local + 加.gens.reduce((t, id) => t + ((st.generals.find((g) => g.id === id) || {}).retinue || 0), 0) === 加.men,
        加 ? `地${加.local}人＋手勢${加.men - 加.local}人` : '');
      確('城の兵の帳に加勢の兵が紛れ込まない', 城の兵(st, 城) <= 仕.城方, `城方 ${城の兵(st, 城)}人（もと${仕.城方}人）`);
    }
    確('兵は増えていない', (我 ? 我.men : 0) + (加 ? 加.men : 0) <= 前総);
  }
  確('画面の例外が出ていない', !errs.some((e) => /Error|TypeError|undefined/.test(e)), errs.slice(0, 3).join(' ／ '));
  console.log('');
  if (咎.length) { console.log('★背いた事:'); for (const x of 咎) console.log('   ' + x); }
  console.log('エラー:', 咎.length ? `${咎.length}件` : 'なし');
  process.exit(咎.length ? 1 : 0);
})().catch((e) => {
  console.log('例外:', e.message, '\n', (e.stack || '').split('\n').slice(0, 6).join('\n'));
  console.log('エラー: 例外で終わった');
  process.exit(1);
});
