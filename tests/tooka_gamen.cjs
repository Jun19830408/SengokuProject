/* 十日刻みの画面（GDD 7.1。キャンペーンだけ。決まりそのものは tooka.cjs）。

     一　月送りの釦は「10日へ」「20日へ」「次月へ」と変わり、日付が出る。風雲モードは、ひと月ずつ送るまま
     二　十日と二十日の報せは、報せることがあったときだけ開く。援軍の求めの窓とは重ねない
     三　政務の釦と、城の帳の内政などの欄は、月の初めにだけ使える。軍事はいつでも使える
     四　城の帳：支度中の自軍に「下知」が付く。偵察した城は、支度中かどうかだけが分かる
     五　軍の帳：支度の取りやめ・引き返す・待つ・進む・行き先を変える。よその家の支度は、兵の数を伏せる
     六　出陣の画面に、発つ日と着く日が出る
     七　囲みの画面の強攻は、三十日あくまで押せない
     八　街道の軍の印は、城のすぐそばでも押せる（押した所に近いほうの帳が開く）
     九　よその家が十日・二十日に発ったことは、その日には報せず、月初報告に日付を添えてまとめて載せる */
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
let 種 = 0x31c7;
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
dom.window.Math.random = Math.random;
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, App, React, initState, findPath, newRoster, relOf, 時, 時を進める, 風雲を始める,
  CastleSheet, 軍の帳, SortieDialog, SiegePanel } = H;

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
/* 遊ぶ家の、将のいる城と、道が一つ先の敵の城 */
function 隣の組(s, 条 = () => true) {
  for (const c of s.castles.filter((x) => x.faction === s.player)) for (const d of s.castles) {
    if (!d.faction || d.faction === c.faction || String(d.faction).startsWith('_')) continue;
    const p = findPath(c.id, d.id) || [];
    if (p.length === 2 && ['同盟', '従属', '臣従', '不可侵'].every((k) => relOf(s, c.faction, d.faction).state !== k) && 条(c, d)) return { 自: c, 敵: d };
  }
  return null;
}
function 出す(s, id, 家, 元, 先, 兵, 他 = {}) {
  const 将 = s.generals.find((g) => g.at === 元.id && g.faction === 家 && !g.captive && !g.lord); if (将) 将.at = null;
  元.local = Math.max(100, 元.local - 兵);
  const a = { id, faction: 家, from: 元.id, gens: 将 ? [将.id] : [], local: 兵, localTrain: 66, rost: newRoster(兵, `arm-${id}`), men: 兵 + (将 ? 将.retinue : 0),
    at: 元.id, path: findPath(元.id, 先.id), prog: 0, food: 兵, target: 先.id, 支度: 1, ...他 };
  s.armies.push(a); return a;
}
const 将がいる = (s) => (c, d) => [c, d].every((x) => s.generals.some((g) => g.at === x.id && g.faction === x.faction && !g.captive && !g.lord));
/* 静かな盤：よその家の軍も、着いた軍もない */
const 静 = (家 = 'oda') => { const s = initState(家); s.armies = []; s.sieges = []; s.pendingArrivals = []; s.monthEvents = []; return s; };

(async () => {
  console.log('── 一　月送りの釦と日付');
  {
    const s = 静(); await 開く(s);
    const 見 = () => `${(文().match(/\d+年 ?\d+月( ?\d+日)?/) || ['—'])[0]}・${送りの釦()}`;
    const 列 = [見()];
    for (let i = 0; i < 3; i++) {
      const 前 = 送りの釦(); await rc(前); await flush(); await flush();
      for (let k = 0; k < 6; k++) if (!(await rc('断る') || await rc('閉じる'))) break;
      列.push(見());
    }
    const 空 = (t) => t.replace(/ /g, '');
    確('一日・十日・二十日と進み、釦の名も変わる', 空(列[0]).endsWith(`${s.month}月1日・10日へ`) && 空(列[1]).endsWith(`${s.month}月10日・20日へ`)
      && 空(列[2]).endsWith(`${s.month}月20日・次月へ`) && 空(列[3]).endsWith(`${s.month + 1}月1日・10日へ`), 列.join('　'));
    const f = 静(); 風雲を始める(f); f.風雲.知らせ = []; await 開く(f);
    確('風雲モードは、日を出さず、ひと月ずつ送る', !!btn('月を送る') && 送りの釦() === '—' && !/\d+年 ?\d+月 ?\d+日/.test(文()), (btn('月を送る') || {}).textContent || '釦なし');

    /* 記録の枠にも日を出す。キャンペーンは十日ごとに収まるので、年月だけでは、同じ月の三つを見分けられない */
    const k = 静(); k.旬 = 1; await 開く(k);
    const 日付 = `${k.year}年${k.month}月10日`;
    await rc('記録'); await flush();
    const 窓 = ((document.querySelector('.modal .card') || {}).textContent || '').replace(/\s+/g, '');
    確('記録の窓に、いまの盤と枠の中身が日まで出る', 窓.includes(`いまの盤は${日付}（`) && 窓.includes(`${日付}／`), 窓.slice(0, 40));
    await rc('閉じる'); await rc('タイトル'); await flush(); await flush();
    const 題 = 文().replace(/ /g, '');
    確('題の「続きから」と記録の札にも、日まで出る', 題.includes(`続きから（自動・${日付}・`) && 題.includes(`${日付}／`), (題.match(/続きから[^）]*）/) || [''])[0]);
    const fk = 静(); 風雲を始める(fk); fk.風雲.知らせ = [];
    蔵.clear(); 蔵.set('sengoku:save1', JSON.stringify({ v: 1, at: Date.now(), state: fk }));
    await 新しく(React.createElement(App)); await flush(); await flush();
    const 風 = 文().replace(/ /g, '');
    確('風雲モードの記録は、年月のまま', 風.includes(`続きから（自動・${fk.year}年${fk.month}月・`) && !/\d+年\d+月\d+日/.test(風), (風.match(/続きから[^）]*）/) || [''])[0]);
    確('書き出す控えの名にも、キャンペーンは日を入れる', H.控えの名({ year: 1546, month: 4, 旬: 2 }, '織田家') === '戦国_1546年04月20日_織田家.json'
      && H.控えの名({ year: 1546, month: 4, 風雲: {} }, '織田家') === '戦国_1546年04月_織田家.json', H.控えの名({ year: 1546, month: 4, 旬: 2 }, '織田家'));
  }

  console.log('── 二　十日と二十日の報せ');
  {
    const s = 静(), { 自, 敵 } = 隣の組(s, 将がいる(s)); 出す(s, 'A1', 'oda', 自, 敵, 700);
    await 開く(s); await rc('10日へ'); await flush(); await flush();
    確('支度を終えて発ったことは、十日の報せに出る', /軍勢の報せ/.test(文()) && /支度を終え/.test(文()), (文().match(/[^。]{0,24}支度を終え[^。]*。/) || ['—'])[0]);
    確('十日の報せには、領内と見通しの頁がない', !釦ら().some((b) => /^(領内|見通し)/.test(b.textContent.trim())));
    await rc('閉じる');
    /* 前の報せを開いたまま進めても、報せの無い日に空の窓を残さない */
    const r = 静(); r.旬 = 2; await 開く(r); await rc('次月へ'); await flush(); await flush(); for (let i = 0; i < 4; i++) if (!(await rc('断る'))) break;
    const 月初 = /月初報告/.test(文()); await rc('10日へ'); await flush(); await flush(); for (let i = 0; i < 4; i++) if (!(await rc('断る'))) break;
    確('月初報告を開いたまま進めても、報せの無い十日に空の窓は残らない', 月初 && (!/軍勢の報せ/.test(文()) || !/特に報せはない/.test(文())), /軍勢の報せ/.test(文()) ? '報せあり' : '窓なし');
    await rc('閉じる');
    const q = 静(); await 開く(q); await rc('10日へ'); await flush(); await flush();
    確('報せることがなければ、窓は開かない', !/軍勢の報せ/.test(文()) && 送りの釦() === '20日へ');

    /* 旗の下にない味方（同盟）の城へ、敵が支度を始める。自軍の出立の報せと、同じ日に重なる */
    const u = 静(), 盟 = u.castles.find((c) => c.faction === 'mizuno') || u.castles.find((c) => c.faction !== 'oda' && findPath(自.id, c.id) && findPath(自.id, c.id).length === 2);
    const 隣敵 = u.castles.find((c) => c.faction !== 'oda' && c.faction !== 盟.faction && (findPath(c.id, 盟.id) || []).length === 2 && u.generals.some((g) => g.at === c.id && g.faction === c.faction && !g.lord));
    u.relations[['oda', 盟.faction].sort().join('|')] = { trust: 80, state: '同盟' }; u.relations[[隣敵.faction, 盟.faction].sort().join('|')] = { trust: 5, state: '敵対' };
    u.relations[['oda', 隣敵.faction].sort().join('|')] = { trust: 5, state: '敵対' };
    const 組 = 隣の組(u, (c, d) => 将がいる(u)(c, d) && d.id !== 盟.id); 出す(u, 'A1', 'oda', 組.自, 組.敵, 700); 出す(u, 'E1', 隣敵.faction, 隣敵, 盟, 3000, { 支度: 2 });
    await 開く(u); await rc('10日へ'); await flush(); await flush();
    確('敵の支度の段階で、味方の家から援軍の求めが来る', /援軍の求め/.test(文()) && /支度中で、早ければ\d+月\d+日に着く/.test(文()), (文().match(/が攻められようとしています（[^）]*）/) || [文().slice(0, 80)])[0]);
    確('求めに答えるまで、報せの窓は重ねない', !/軍勢の報せ/.test(文()));
    await rc('断る'); await flush(); await flush();
    確('答えたあとに、報せの窓が開く', /軍勢の報せ/.test(文()) && !/よりの援軍の求め/.test(文()));
  }

  console.log('── 三　月の初めに限る下知');
  {
    const s = 静(); s.旬 = 1; await 開く(s);
    await rc('姫'); 確('十日に姫の釦を押せば、月の初めに出すものだと断る', /月の初めに/.test(文()) && /十日と二十日は/.test(文()), (文().match(/いまは[^。]*。/) || ['—'])[0]);
    await rc('閉じる');
    const c = s.castles.find((x) => x.faction === 'oda' && s.generals.some((g) => g.at === x.id && g.faction === 'oda'));
    const 欄 = async (盤) => { await 新しく(React.createElement(CastleSheet, { g: 盤, castle: 城(盤, c.id), land: false, tab: '内政', setTab: () => {}, onClose: () => {}, onSortie: () => {} }));
      return Object.fromEntries(釦ら().filter((b) => /^(内政|軍事|人事|外交|調略|特殊勢力)$/.test(b.textContent.trim())).map((b) => [b.textContent.trim(), !b.disabled])); };
    const 十 = await 欄(s); const 十の文 = 文(), 出陣 = !!btn('出陣');
    確('十日の城の帳は、軍事の欄だけが開く', 十.軍事 && !十.内政 && !十.人事 && !十.外交 && !十.調略 && /十日と二十日は、軍勢の下知だけを出せます/.test(十の文), JSON.stringify(十));
    確('十日でも出陣できる', 出陣);
    const 一 = await 欄({ ...s, 旬: 0 }); 確('月の初めは、どの欄も開く', ['内政', '軍事', '人事', '外交', '調略'].every((k) => 一[k]), JSON.stringify(一));
  }

  console.log('── 四　城の帳の、支度中の軍');
  {
    const s = 静(), { 自, 敵 } = 隣の組(s, 将がいる(s)); 出す(s, 'A1', 'oda', 自, 敵, 700); let 呼 = null;
    const 帳 = async (盤, id) => 新しく(React.createElement(CastleSheet, { g: 盤, castle: 城(盤, id), land: false, tab: '軍事', setTab: () => {}, onClose: () => {}, on軍の下知: (x) => { 呼 = x; } }));
    await 帳(s, 自.id);
    確('自軍の支度中の軍が、行き先と発つ日を添えて載る', new RegExp(`支度中.*${敵.name}へ${時.先の日付(s, 1)}に発つ`).test(文()) && /この城で出陣の支度をしている軍です/.test(文()));
    await rc('下知'); 確('「下知」から、その軍の帳を開ける', 呼 === 'A1');
    const t = 静(), 組 = 隣の組(t, 将がいる(t)), 前兵 = t.castles.find((c) => c.id === 組.敵.id).local;
    t.intel[組.敵.id] = { y: t.year, m: t.month }; 出す(t, 'E1', 組.敵.faction, 組.敵, 組.自, 600);
    await 帳(t, 組.敵.id); const 知 = 文();
    確('偵察した城は、出陣の支度中だと分かる', /出陣の支度\s*支度中/.test(知), (知.match(/出陣の支度.{0,12}/) || ['—'])[0]);
    確('どの城を狙っているか・何人かは出ない', !new RegExp(`${組.自.name}へ`).test(知) && !/600人/.test(知), `兵数は支度中の兵も合わせた数のまま（地の兵 もと${前兵}人）`);
    const v = structuredClone(t); v.armies = []; await 帳(v, 組.敵.id); 確('支度をしていない城は「なし」と出る', /出陣の支度\s*なし/.test(文()));
    const w = structuredClone(t); w.intel = {}; await 帳(w, 組.敵.id); 確('偵察していない城では、支度のことは出ない', !/出陣の支度/.test(文()));
  }

  console.log('── 五　軍の帳の下知');
  {
    const s = 静(), { 自, 敵 } = 隣の組(s, 将がいる(s)); const a = 出す(s, 'A1', 'oda', 自, 敵, 700); let 命 = null;
    const 帳 = async (盤, 軍) => { 命 = null; await 新しく(React.createElement(軍の帳, { g: 盤, 軍, onClose: () => {}, on下知: (x) => { 命 = x; } })); };
    await 帳(s, a);
    確('支度中の軍には「支度を取りやめる」と「行き先を変える」が出る', !!btn('支度を取りやめる') && !!btn('行き先を変える') && !btn('ここで待つ') && /支度中/.test(文()));
    await rc('支度を取りやめる'); 確('押せば、その軍への下知になる', 命 && 命.事 === '取りやめる' && 命.軍ら.join() === 'A1', JSON.stringify(命));
    delete a.支度; a.prog = 0.5; await 帳(s, a);      // 発った
    確('街道の軍には「引き返す」「待つ」「行き先を変える」が出る', !!btn('へ引き返す') && !!btn('ここで待つ') && !!btn('行き先を変える') && !btn('支度を取りやめる'), 釦ら().map((b) => b.textContent.trim()).join('・'));
    await rc('行き先を変える'); const 選 = document.querySelector('select');
    確('行き先の候補には、着く日が添えてある', !!選 && 選.options.length > 0 && [...選.options].every((o) => /\d+月\d+日に着く/.test(o.textContent)), 選 ? [...選.options].slice(0, 2).map((o) => o.textContent.trim()).join('／') : '候補なし');
    await rc('へ向かわせる') || await rc('へ援軍に向かわせる'); 確('選んだ城へ向ける下知になる', 命 && 命.事 === '変える' && !!命.to, JSON.stringify(命));
    a.待つ = true; await 帳(s, a); 確('待っている軍には「進む」が出る', !!btn('進む') && !btn('ここで待つ') && /足を止めている/.test(文()));
    const t = 静(), 組 = 隣の組(t, 将がいる(t)), e = 出す(t, 'E1', 組.敵.faction, 組.敵, 組.自, 600); e.急報 = { 的: 組.自.id, 段: 1 }; await 帳(t, e);
    確('急報で知れた敵の支度は、兵の数も将も伏せる。下知は出せない', /まだ分からない（発てば分かる）/.test(文()) && !/率いる将/.test(文()) && !btn('引き返す') && !btn('支度を取りやめる'));
    delete e.支度; e.prog = 0.3; await 帳(t, e); 確('発てば、兵の数が分かる', new RegExp(`${e.men.toLocaleString('ja-JP')} 人`).test(文()));
  }

  console.log('── 六　出陣の画面');
  {
    const s = 静(), { 自 } = 隣の組(s, 将がいる(s));
    await 新しく(React.createElement(SortieDialog, { g: s, from: 自.id, onClose: () => {}, onGo: () => {} }));
    確('十日の支度をして発つ日と、着く日が出る', new RegExp(`十日の支度をして${時.先の日付(s, 1)}に発ち、(\\d+年)?\\d+月\\d+日に着く`).test(文()), (文().match(/十日の支度をして[^ ]*/) || ['—'])[0]);
  }

  console.log('── 七　囲みの画面の強攻');
  {
    const s = 静(), { 自, 敵 } = 隣の組(s, 将がいる(s)); const a = 出す(s, 'A1', 'oda', 自, 敵, 9000, { 支度: 0 }); a.at = 敵.id; a.path = [敵.id]; a.sieging = true;
    const sg = { castleId: 敵.id, armyId: 'A1', months: 1 / 3, decided: null, enc: 60 }; s.sieges = [sg]; let 選 = null;
    const 見 = async (盤) => 新しく(React.createElement(SiegePanel, { g: 盤, sg: 盤.sieges[0], onChoose: (x) => { 選 = x; } }));
    await 見(s); 確('まだ強攻していなければ押せる', !!btn('強攻') && /包囲中（10日）/.test(文()));
    await rc('強攻'); 確('押せば強攻の下知になる', /assault|強攻/.test(JSON.stringify(選)), JSON.stringify(選));
    時.強攻を記す(s, sg); const t = structuredClone(s); t.旬 = 1; await 見(t);
    const 鈕 = 釦ら().find((b) => b.textContent.includes('強攻'));
    確('十日後は押せず、次に仕掛けられる日が出る', !!鈕 && 鈕.disabled && 文().includes(時.次の強攻の日(t, sg)), `${鈕 ? 鈕.textContent.trim() : '釦なし'}・次は${時.次の強攻の日(t, sg)}`);
    const u = structuredClone(s); u.month = u.month % 12 + 1; await 見(u); 確('三十日あけば、また押せる', !!btn('強攻'));
  }

  console.log('── 八　街道の軍の印を押す');
  {
    /* 画面に描いた印の所は、地図の眺め（見ている中心と大きさ）から出す。眺めは、組み立てた部品の木の控えから読む */
    const 眺め = () => {
      const 根 = document.getElementById('r'), k = Object.keys(根).find((x) => x.startsWith('__reactContainer')), 積 = [根[k].stateNode.current], 見た = new Set();
      while (積.length) {
        const n = 積.pop(); if (!n || 見た.has(n)) continue; 見た.add(n);
        for (let h = n.memoizedState, i = 0; h && i < 60; h = h.next, i++) { const v = h.memoizedState && h.memoizedState.current; if (v && typeof v === 'object' && ['x', 'y', 's'].every((q) => typeof v[q] === 'number')) return v; }
        if (n.child) 積.push(n.child); if (n.sibling) 積.push(n.sibling);
      }
      return null;
    };
    const s = 静(), 組ら = [];
    for (const c of s.castles.filter((x) => x.faction === 'oda')) for (const d of s.castles) if (c !== d && (findPath(c.id, d.id) || []).length === 2) 組ら.push({ c, d, 間: Math.hypot(c.x - d.x, c.y - d.y) });
    const { c, d, 間 } = 組ら.sort((x, y) => x.間 - y.間)[0];
    const 将 = s.generals.find((g) => g.faction === 'oda' && !g.lord && !g.captive); 将.at = null;
    s.armies = [{ id: 'A1', faction: 'oda', from: c.id, gens: [将.id], local: 600, localTrain: 66, rost: newRoster(600, 'arm-A1'), men: 600 + 将.retinue, at: c.id, path: [c.id, d.id], prog: 0.5, food: 900, target: d.id }];
    await 開く(s); const v = 眺め(), cv = document.querySelector('.mapwrap canvas');
    const 押す = async (x, y) => { const px = (x - v.x) * v.s + 450, py = (y - v.y) * v.s + 300;
      for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { cv.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: px, clientY: py })); }); await flush(); };
    await 押す((c.x + d.x) / 2, (c.y + d.y) / 2); const 軍へ = 文();
    確('二つの城のあいだにいる軍の印を押せば、その軍の帳が開く', new RegExp(`${将.name}の軍`).test(軍へ) && /ここで待つ/.test(軍へ) && 間 * v.s / 2 < 26, `${c.name}と${d.name}の印の間 ${Math.round(間 * v.s)}点`);
    await rc('閉じる'); await 押す(c.x, c.y); 確('城の印を押せば、これまでどおり城の帳が開く', new RegExp(`戻る.*${c.name}`).test(文()) && !/ここで待つ/.test(文()));
  }

  console.log('── 九　よその家の出陣の報せ');
  {
    let s = 静(); const 外 = s.castles.find((c) => c.faction !== 'oda' && !String(c.faction).startsWith('_') && s.generals.some((g) => g.at === c.id && g.faction === c.faction && !g.lord && !g.captive)
      && s.castles.some((d) => d.faction !== c.faction && d.faction !== 'oda' && (findPath(c.id, d.id) || []).length === 2 && relOf(s, 'oda', d.faction).state === '中立'));
    const 的 = s.castles.find((d) => d.faction !== 外.faction && d.faction !== 'oda' && (findPath(外.id, d.id) || []).length === 2 && relOf(s, 'oda', d.faction).state === '中立');
    出す(s, 'E1', 外.faction, 外, 的, 700); const 行 = `より出陣。${的.name}を目指す`;
    s = 時を進める(s, s); const 十 = (s.monthEvents || []).some((t) => t.includes(`${外.name}${行}`)), 記 = s.chronicle.some((e) => e.text.includes(`${外.name}${行}`));
    確('発った日の報せには載せず、戦国記には残す', !十 && 記);
    s = 時を進める(s, s); s = 時を進める(s, s); const 月初 = (s.monthEvents || []).filter((t) => t.includes(`${外.name}${行}`));
    確('月初報告に、日付を添えて一度だけ載せる', 月初.length === 1 && /^\d+月10日、/.test(月初[0]) && !s.よその報せ, 月初[0] || '載らない');
  }

  console.log(`\n${咎.length ? `★ ${咎.length}件` : 'すべて○'}`);
  console.log(`エラー: ${咎.length ? 咎.join('／') : 'なし'}`);
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('例外:', e.message, '\n', (e.stack || '').split('\n').slice(0, 6).join('\n')); console.log('エラー: 例外で終わった'); process.exit(1); });
