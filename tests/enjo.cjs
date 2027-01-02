/* 約束を交わした他家（従属・同盟・臣従）への援軍（GDD 7.4 / 9.2）。

   遊ぶ側の申し出は「今川が水野を攻めました。水野は従属しているので援軍の要請があったため織田家から援軍を出し、
   今川軍を撃退しました。ところが、なぜか刈谷城を織田家が攻め取ったことになっており、水野家が滅んでしまいました。
   しかも、今川家の後続軍？から攻められる恐れがあるという状況になっています。従属に援軍を出したのに攻め取ったことに
   なっているのは修正の必要がありますし、敵も城攻めに失敗して敗退したのなら後続軍も含めて撤退すべきですね」であった。

   次を検める。
     一、援軍の求めは、敵が発った月の終わりに来る（敵が着く前に援軍を出せる）
     二、敵と援軍が同じ月に着けば、城下の野戦になる。勝っても城はその家のもので、敵の後に続く軍も引き揚げる
     三、敗れても、城が遊ぶ側のものになることはない
     四、先に着いて陣を張っていた援軍も、城下で迎え撃つ。勝ったあとも陣を張ったままである
     五、よその家の城に張った陣の行き先を、城の帳から決められる。兵を渡しても城はその家のもの
     六、陣触れでも在陣からでも、危うい味方の城へ出す兵は援軍になる
     七、頼まれて来た家の軍は、城の家と約束が無くても、援軍として扱う
     八、自家の城に臣従の家の援軍だけが着いたとき、遊ぶ側は城方に立つ
     九、敗れて退いた軍の、後に続く軍の引き揚げの決まり */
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
  if (p === 'canvas') return { width: 900, height: 600 };
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 900; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 900, height: 600, right: 900, bottom: 600 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 300));

let 種 = 0x2A17;
const 種を据える = (n) => { 種 = n; };
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
dom.window.Math.random = Math.random;

const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, MapScreen, CastleSheet, SortieDialog, initState, findPath, 援けに着く, 援軍の求めを立てる, 寄せる軍ら,
  援けの要る城か, 城下で迎え撃つ援軍, 他家の城に留まるか, 後続を引き揚げる, 他家の城に兵を渡す, 攻めを控えるか, 攻めを控える月, resolveOffscreen, advanceMonth } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 鍵 = (a, b) => [a, b].sort().join('|');
const 我 = 'oda', 水 = 'mizuno', 今 = 'imagawa', 松 = 'matsudaira', 刈 = 'kariya';
const 城 = (s, id) => s.castles.find((c) => c.id === id);

/* 織田で始め、水野と間柄を結んだ盤 */
const 元 = (間 = '従属') => {
  const s = initState(我);
  s.relations[鍵(我, 水)] = { trust: 82, state: 間, ...(間 === '従属' || 間 === '臣従' ? { master: 我 } : {}), until: null };
  s.relations[鍵(我, 今)] = { trust: 10, state: '敵対', until: null };
  delete s.relations[鍵(水, 今)];
  s.armies = []; s.sieges = []; s.pendingArrivals = []; s.monthEvents = [];
  return s;
};
/* 軍を一つ立てる。道が一つだけなら、もう着いている */
const 立てる = (s, id, 家, 出城, 地, 道, 印 = {}, 将の数 = 1) => {
  const 将 = s.generals.filter((x) => x.faction === 家 && !x.captive && !x.lord && x.at != null && x.at !== 刈).slice(0, 将の数);
  for (const x of 将) x.at = null;
  const a = { id, faction: 家, from: 出城, gens: 将.map((x) => x.id), local: 地, localTrain: 70, rost: null,
    men: 地 + 将.reduce((t, x) => t + x.retinue, 0), at: 道[0], path: 道, prog: 0, food: 30000, target: 道[道.length - 1], ...印 };
  s.armies.push(a);
  if (道.length === 1 && !印.在陣) s.pendingArrivals.push(id);
  return a;
};
const 今の城 = (s) => (城(s, 'nishio') && 城(s, 'nishio').faction === 今 ? 'nishio' : s.castles.find((c) => c.faction === 今).id);

/* 画面で盤を回す道具（MapScreen を直に描き、盤はこちらで持つ） */
const 画面 = (初め) => {
  const 場 = document.createElement('div'); document.body.appendChild(場);
  const root = createRoot(場); const 持 = { 盤: 初め };
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };
  const 描く = async () => {
    await act(async () => {
      root.render(React.createElement(MapScreen, { g: 持.盤, setG: (f) => { 持.盤 = typeof f === 'function' ? f(持.盤) : f; },
        terrain: null, land: true, onSave: () => {}, saves: [], onTitle: () => {} }));
    });
    await flush();
  };
  const 文 = () => 場.textContent.replace(/\s+/g, ' ');
  const 釦 = (t) => [...場.querySelectorAll('button,.mbtn')].filter((b) => !b.disabled).find((b) => (b.textContent || '').includes(t));
  const M = (t, el, x = 450, y = 300) => el.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: x, clientY: y }));
  const 押す = async (el) => { for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { M(t, el); }); await flush(); await 描く(); };
  return { 場, 持, 描く, 文, 釦, 押す, 閉じる: async () => { await act(async () => { root.unmount(); }); 場.remove(); } };
};
/* 地図の真ん中（本拠）を押して、城の帳を開く */
const 帳を開く = async (画) => {
  const cv = 画.場.querySelector('.mapwrap canvas');
  for (const [x, y] of [[450, 300], [450, 290], [460, 310], [440, 320], [450, 315], [430, 300], [470, 300], [450, 270]]) {
    if (画.釦('軍事')) return;
    for (const t of ['mousedown', 'mouseup']) await act(async () => { cv.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: x, clientY: y })); });
    await 画.描く();
  }
};
/* 着いた軍をみな捌く。城方は籠もったまま、奇襲の献策は断り、戦は諸将に委ねる。始めの問いの文を返す */
const 捌く = async (画, { 討って出る = false } = {}) => {
  let 問い = null, 城下の問い = 0;
  for (let i = 0; i < 40; i++) {
    await 画.描く();
    if (画.釦('籠もったまま')) { 城下の問い++; await 画.押す((討って出る && 画.釦('討って出る')) || 画.釦('籠もったまま')); continue; }
    if (画.釦('正面から当たる')) { await 画.押す(画.釦('正面から当たる')); continue; }
    if (画.釦('諸将に委ねる')) {
      const m = 画.文().match(/(?:城下|城)?([一-龥ぁ-んァ-ヶ]{2,6}?家)（自軍）\s*([\d,]+)人・(\d+)隊\s*(.+?家)\s*([\d,]+)人・(\d+)隊/);
      if (m && !問い) 問い = { 我家: m[1], 我兵: +m[2].replace(/,/g, ''), 我隊: +m[3], 敵家: m[4], 敵兵: +m[5].replace(/,/g, ''), 敵隊: +m[6] };
      await 画.押す(画.釦('諸将に委ねる'));
      /* 委ねた戦は、画面が固まらないよう少しずつ進む（ui/Shutsujin.jsx）。決着するまで待つ */
      for (let k = 0; k < 9000 && /委ねている…/.test(画.文()); k++) await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
      continue;
    }
    if (!(画.持.盤.pendingArrivals || []).length) break;
  }
  return { 問い, 城下の問い };
};

(async () => {
  console.log('■ 一、援軍の求めは、間に合ううちに来る');
  {
    const s = 元(); const 出 = 今の城(s); const 道 = findPath(出, 刈);
    立てる(s, 'E1', 今, 出, 5000, 道);
    const 文 = 援軍の求めを立てる(s);
    確('敵が向かっていれば、使者が来る', !!s.aidCall && s.aidCall.castleId === 刈 && s.aidCall.faction === 水 && !s.aidCall.下知 && !s.aidCall.囲まれ
      && (s.aidCall.寄せ手 || []).join() === 今, 文.join('／'));
    確('同じ城から二度は来ない', 援軍の求めを立てる(s).length === 0);
    城(s, 刈).faction = 今;
    援軍の求めを立てる(s);
    確('城がもう他家に落ちていれば、求めは取り下げる', !s.aidCall);

    const t = 元(); 立てる(t, 'E1', 今, 出, 5000, [刈]);
    援軍の求めを立てる(t);
    確('着いたばかりの敵だけでは、使者は来ない（もう間に合わない）', !t.aidCall);

    const u = 元(); 立てる(u, 'E1', 今, 出, 5000, 道); 立てる(u, 'R1', 我, 'narumi', 3000, ['narumi', 刈], { 助勢: true });
    const 文u = 援軍の求めを立てる(u);
    確('援軍がもう向かっていれば、使者は来ず、寄せる軍を急報で知らせる', !u.aidCall && 文u.some((x) => /【急報】今川家の軍[\d,]+人が刈谷城（水野家）へ向かっている（\d+月\d+日に着く）/.test(x)), 文u.join('／'));

    /* キャンペーンでは、敵がまだ城で支度をしているうちに使者が来る（着くまでに、こちらの援軍も支度をして間に合う） */
    const 支 = 元(); 立てる(支, 'E1', 今, 出, 5000, 道, { 支度: 1 });
    const 文支 = 援軍の求めを立てる(支);
    確('敵が出陣の支度を始めた時に、もう使者が来る', !!支.aidCall && 支.aidCall.castleId === 刈, 文支.join('／'));
    /* 使者を通した後は、その軍は地図にも出せる（急報を受けたのと同じ。core/kakomi.js 支度が知れるか） */
    確('使者の口上で、支度をしている敵の軍のことが知れる', H.支度が知れるか(支, 支.armies.find((a) => a.id === 'E1')));
    確('向かっている援軍は、寄せる軍に数えない', 寄せる軍ら(u, 城(u, 刈)).map((a) => a.id).join() === 'E1');

    const v = 元(); const 盟 = v.castles.find((c) => ![我, 水, 今, 松].includes(c.faction) && (findPath('narumi', c.id) || []).length >= 2);
    v.relations[鍵(我, 盟.faction)] = { trust: 82, state: '同盟', until: null }; delete v.relations[鍵(盟.faction, 今)];
    立てる(v, 'E1', 今, 出, 5000, 道); 立てる(v, 'E2', 今, 出, 3000, findPath(出, 盟.id));
    援軍の求めを立てる(v); const 一 = v.aidCall && v.aidCall.castleId; v.aidCall = null;
    援軍の求めを立てる(v); const 二 = v.aidCall && v.aidCall.castleId;
    確('二つの家から求められれば、一つ答えたあとに次の使者が来る', !!一 && !!二 && 一 !== 二 && [一, 二].includes(刈), `${一}→${二}`);

    /* 実際の月送りで。今川は開始から半年ほどで刈谷へ寄せる。使者が来た月には、敵はまだ着いていない */
    種を据える(101);
    let w = initState(我), 月 = 0;
    for (; 月 < 14 && !w.aidCall; 月++) {
      let 限 = 0;
      while ((w.pendingArrivals || []).length && 限++ < 80) { const a = w.armies.find((x) => x.id === w.pendingArrivals[0]); if (!a) { w.pendingArrivals.shift(); continue; } w = resolveOffscreen(w, a.id, a.at); }
      while ((w.clashes || []).length && 限++ < 120) w = H.resolveClashOffscreen(w);
      w = advanceMonth(w);
    }
    const 的 = w.aidCall && 城(w, w.aidCall.castleId), 迫 = 的 ? 寄せる軍ら(w, 的) : [];
    確('実際の月送りでも、使者が来た月には、敵の軍はまだ道の途中にいる', !!的 && 迫.some((a) => a.path.length > 1) && 的.faction === w.aidCall.faction,
      的 ? `${w.year}年${w.month}月 ${的.name}へ ${迫.map((a) => `${w.factions[a.faction].name}${a.men}人・残り${a.path.length - 1}区間`).join('・')}` : `${月}か月、求めが来なかった`);
    確('その求めは、月の報せにも載る', (w.monthEvents || []).some((x) => /への援軍を求められた。/.test(x)));
  }

  console.log('■ 二、同じ月に着いた敵を城下で退ける。城は水野家のまま、敵の後に続く軍も引き揚げる');
  for (const 間 of ['従属', '同盟']) {
    種を据える(間 === '従属' ? 0x51D3 : 0x77A1);
    const s = 元(間); const 出 = 今の城(s); s.monthEvents = [];
    // 援軍を先に並べる（月送りは着いた順に積む）
    const 援ら = [['R1', 'narumi'], ['R2', 'nagoya'], ['R3', 'shobata']].map(([id, c]) => 立てる(s, id, 我, c, 3000, [刈], { aid: 我, 助勢: true }));
    const 敵ら = [立てる(s, 'E1', 今, 出, 3800, [刈], {}, 2), 立てる(s, 'E2', 今, 出, 1500, [刈], { aid: 今 })];
    // まだ道の途中にいる今川の別手と、よその家の軍
    const 後 = 立てる(s, 'E3', 今, 出, 1200, findPath(出, 刈), { aid: 今 });
    立てる(s, 'X1', 松, s.castles.find((c) => c.faction === 松).id, 900, findPath(s.castles.find((c) => c.faction === 松).id, 刈));
    const 援の兵 = 援ら.reduce((t, a) => t + a.men, 0), 敵の兵 = 敵ら.reduce((t, a) => t + a.men, 0);
    const 画 = 画面(s); const r = await 捌く(画); const 盤 = 画.持.盤;
    console.log(`  ── ${間}：援軍 ${援の兵}人・今川 ${敵の兵}人（ほかに道の途中 ${後.men}人）`);
    確('城下の野戦になる（討って出るかを一度だけ問われる）', r.城下の問い === 1 && !!r.問い, r.問い ? `${r.問い.我家}${r.問い.我兵}人・${r.問い.我隊}隊 対 ${r.問い.敵家}${r.問い.敵兵}人・${r.問い.敵隊}隊` : 画.文().slice(0, 200));
    if (r.問い) {
      確('着いた援軍がみな一手に束ねられて立つ', r.問い.我家.endsWith('織田家') && r.問い.我兵 >= 援の兵 * 0.97, `${r.問い.我兵}／${援の兵}人`);
      確('敵も、着いた軍の兵がみな立つ（小さな城の兵の数に切られない）', r.問い.敵家.endsWith('今川家') && r.問い.敵兵 >= 敵の兵 * 0.97, `${r.問い.敵兵}／${敵の兵}人（城の地の兵 ${城(元(), 刈).local}人）`);
    }
    const 新 = 盤.chronicle.slice(s.chronicle.length).map((x) => x.text);
    console.log(`    （記：${新.join('／').slice(0, 420)}）`);
    確('援軍が勝つ形である', 新.some((x) => /今川家の軍は.+へ退いた。刈谷城は水野家のもとに残った。/.test(x)));
    確('刈谷城は水野家のまま、水野家も残る', 城(盤, 刈).faction === 水 && !(盤.ruined || []).includes(水));
    確('城が落ちた・手に渡ったと書かれない', !新.concat(盤.monthEvents || []).some((x) => /刈谷城が落ち|刈谷城を落とし|織田家の手に渡った/.test(x)));
    const 陣 = 盤.armies.filter((a) => a.faction === 我);
    確('援軍は、一手のまま城の下に陣を張る', 陣.length === 1 && 陣[0].在陣 === 刈 && !陣[0].target, 陣.map((a) => `${a.id} ${a.men}人 在陣${a.在陣}`).join('／'));
    確('今川の別手（道の途中）も引き揚げた', !盤.armies.some((a) => a.faction === 今), 盤.armies.filter((a) => a.faction === 今).map((a) => a.id).join());
    確('引き揚げたことが、月の報せに載る', (盤.monthEvents || []).some((x) => /今川家が刈谷城攻めに敗れたので、後に続いていた軍[\d,]+人も引き返した。/.test(x)), (盤.monthEvents || []).join('／').slice(0, 300));
    確('よその家の軍は、そのままである', 盤.armies.some((a) => a.id === 'X1' && a.target === 刈));
    確('着いた軍は、みな捌き終えた', !(盤.pendingArrivals || []).length);
    await 画.閉じる();
  }

  console.log('■ 三、敗れても、城が遊ぶ側のものになることはない');
  {
    種を据える(0x31);
    const s = 元(); const 出 = 今の城(s); s.monthEvents = [];
    立てる(s, 'R1', 我, 'narumi', 900, [刈], { aid: 我, 助勢: true }); 立てる(s, 'E1', 今, 出, 9000, [刈], {}, 2);
    const 画 = 画面(s); await 捌く(画); const 盤 = 画.持.盤;
    const 新 = 盤.chronicle.slice(s.chronicle.length).map((x) => x.text);
    console.log(`    （記：${新.join('／').slice(0, 420)}）`);
    確('援軍は敗れて退いた', !盤.armies.some((a) => a.faction === 我) && 新.some((x) => /織田家の援軍は.+へ退き、/.test(x)));
    確('城は水野家か今川家のもの（織田家のものにならない）', [水, 今].includes(城(盤, 刈).faction), 盤.factions[城(盤, 刈).faction].name);
    if (城(盤, 刈).faction === 今) 確('約束の家の城が落ちたことが、月の報せに載る', (盤.monthEvents || []).some((x) => /従属の水野家の刈谷城が落ち、今川家の手に渡った。/.test(x)), (盤.monthEvents || []).join('／').slice(0, 300));
    await 画.閉じる();
  }

  console.log('■ 四、先に陣を張っていた援軍も、城下で迎え撃つ');
  {
    種を据える(0x99);
    const s = 元(); const 出 = 今の城(s); s.monthEvents = [];
    const 陣 = 立てる(s, 'R1', 我, 'nagoya', 5000, [刈], { 在陣: 刈, target: null }, 2); 立てる(s, 'E1', 今, 出, 2600, [刈]);
    確('城下で迎え撃つ軍は、陣を張っている援軍', (城下で迎え撃つ援軍(s, 城(s, 刈), s.armies.find((a) => a.id === 'E1')) || {}).id === 'R1');
    const 画 = 画面(s); const r = await 捌く(画); const 盤 = 画.持.盤;
    確('城下の野戦になる', r.城下の問い === 1 && !!r.問い && r.問い.我兵 >= 陣.men * 0.97, r.問い ? `${r.問い.我兵}人 対 ${r.問い.敵兵}人` : '');
    const a = 盤.armies.find((x) => x.id === 'R1');
    確('勝ったあとも、陣を張ったままである（味方の城へ攻めかからない）', !!a && a.在陣 === 刈 && !a.target && !a.sieging, a ? `在陣${a.在陣}・的${a.target}` : '軍がいない');
    確('刈谷城は水野家のまま', 城(盤, 刈).faction === 水);
    await 画.閉じる();
  }

  console.log('■ 五、よその家の城に張った陣の行き先を、城の帳から決められる');
  {
    const s = 元(); 立てる(s, 'R1', 我, 'nagoya', 2000, [刈], { 在陣: 刈, target: null });
    const 場 = document.createElement('div'); document.body.appendChild(場); const root = createRoot(場); const 呼 = [];
    await act(async () => { root.render(React.createElement(CastleSheet, { g: s, castle: 城(s, 刈), land: true, tab: '内政', setTab: () => {}, onClose: () => {},
      onMarchOn: (id) => 呼.push(`進${id}`), onDisband: (id) => 呼.push(`解${id}`), onJoinCastle: (id) => 呼.push(`渡${id}`) })); });
    const 押 = async (t) => { const b = [...場.querySelectorAll('button')].find((x) => x.textContent.includes(t)); if (b) await act(async () => { b.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); return !!b; };
    確('従属の家の城の帳に、三つの釦が出る', (await 押('次の城へ攻め寄せる')) && (await 押('軍を解く')) && (await 押('兵を城に渡す')), 呼.join('・'));
    確('釦は、その軍に効く', 呼.join() === '進R1,解R1,渡R1');
    確('よその家の城の下知の欄（命令）は、出ない', !/命令/.test(場.textContent));
    await act(async () => { root.unmount(); }); 場.remove();

    const c = 城(s, 刈), 前 = c.local, 米 = c.food || 0; const a = s.armies.find((x) => x.id === 'R1'); const 将 = a.gens.slice();
    const r = 他家の城に兵を渡す(s, a, c);
    確('兵を渡せば、地の兵は城に加わり、将は自家の城へ帰る', c.local === 前 + 2000 && (c.food || 0) >= 米 && !s.armies.some((x) => x.id === 'R1')
      && 将.every((id) => { const g = s.generals.find((x) => x.id === id); return g.at && 城(s, g.at).faction === 我; }), `城の兵 ${前}→${c.local}人・将は${r.帰 ? r.帰.name : '?'}へ`);
    確('城は水野家のまま', c.faction === 水);
  }

  console.log('■ 六、危うい味方の城へ出す兵は援軍になる（陣触れ・在陣から）');
  {
    const 開く = async (s) => { const 場 = document.createElement('div'); document.body.appendChild(場); const root = createRoot(場);
      await act(async () => { root.render(React.createElement(SortieDialog, { g: s, from: 'narumi', onClose: () => {}, onGo: () => {} })); });
      const sel = 場.querySelector('select.sel'); const 選 = [...sel.options].find((o) => o.value === 刈);
      if (選) await act(async () => { sel.value = 刈; sel.dispatchEvent(new dom.window.Event('change', { bubbles: true })); });
      const 出 = { 札: 選 ? 選.textContent : '（無い）', 文: 場.textContent.replace(/\s+/g, ' ') };
      await act(async () => { root.unmount(); }); 場.remove(); return 出; };
    const 平 = 元(); const 平の = await 開く(平);
    確('危うくない従属の城は、敵の城とは別の札で並び、攻めになると断る', /^［従属］刈谷城/.test(平の.札) && /後詰ではなく\s*攻撃/.test(平の.文), 平の.札);
    const 危 = 元(); 立てる(危, 'E1', 今, 今の城(危), 5000, findPath(今の城(危), 刈)); 立てる(危, 'E2', 今, 今の城(危), 1000, findPath(今の城(危), 刈));
    const 危の = await 開く(危);
    確('敵の軍が向かっていれば【急】として並び、援軍として示される', /^【急】刈谷城/.test(危の.札) && !/後詰ではなく\s*攻撃/.test(危の.文) && /勝っても城は水野家のもの/.test(危の.文), 危の.札);
    確('寄せてくる軍が、兵の数と着く日で示される', /今川家の軍[\d,]+人が向かっています（\d+月\d+日に着く）/.test(危の.文), (危の.文.match(/今川家の軍.{0,30}/) || [''])[0]);

    /* 地図から陣触れをして、軍に援軍の印が付くこと（約束を破るかと問われないこと） */
    const 画 = 画面(危); await 画.描く();
    await 帳を開く(画);
    確('地図から城の帳が開く', !!画.釦('軍事'), 画.釦('軍事') ? '' : 画.文().slice(-200));
    if (画.釦('軍事')) {
      await 画.押す(画.釦('軍事')); await 画.押す(画.釦('出陣'));
      const sel = 画.場.querySelector('.modal select.sel');
      if (sel) { await act(async () => { sel.value = 刈; sel.dispatchEvent(new dom.window.Event('change', { bubbles: true })); }); await 画.描く(); }
      const 進 = 画.釦('人で進発'); if (進) await 画.押す(進);
      const 軍 = 画.持.盤.armies.filter((a) => a.faction === 我 && a.target === 刈);
      確('陣触れで出した軍に、援軍の印が付く', 軍.length > 0 && 軍.every((a) => a.助勢 && 援けに着く(画.持.盤, a, 城(画.持.盤, 刈))), 軍.map((a) => `${a.id} ${a.men}人 助勢${a.助勢}`).join('／') || 画.文().slice(-200));
      確('約束を破るかとは問われず、間柄も変わらない', !/約束を破/.test(画.文()) && 画.持.盤.relations[鍵(我, 水)].state === '従属');
    }
    await 画.閉じる();

    /* 在陣から、従属の家の城へ向かう */
    const 在 = 元(); const 本 = 在.factions[我].本拠; 立てる(在, 'R1', 我, 'narumi', 2500, [本], { 在陣: 本, target: null });
    const 画2 = 画面(在); await 画2.描く();
    await 帳を開く(画2);
    if (画2.釦('軍事')) await 画2.押す(画2.釦('軍事'));
    if (画2.釦('次の城へ攻め寄せる')) await 画2.押す(画2.釦('次の城へ攻め寄せる'));
    const 札 = [...画2.場.querySelectorAll('.modal label')].find((l) => /刈谷城/.test(l.textContent) && l.querySelector('input[type=radio]'));
    確('在陣から進む先に、従属の家の城が間柄とともに並ぶ', !!札 && /（従属）/.test(札.textContent), 札 ? 札.textContent.replace(/\s+/g, ' ') : 画2.文().slice(-160));
    if (札) {
      await act(async () => { 札.querySelector('input[type=radio]').click(); }); await 画2.描く();
      const 進 = 画2.釦('刈谷城へ援軍に向かう');
      確('釦は「援軍に向かう」になる', !!進);
      if (進) await 画2.押す(進);
      const a = 画2.持.盤.armies.find((x) => x.id === 'R1');
      確('在陣から向かった軍に、援軍の印が付く', !!a && a.target === 刈 && !!a.助勢 && 援けに着く(画2.持.盤, a, 城(画2.持.盤, 刈)));
      確('着けば、軍のまま留まる', !!a && 他家の城に留まるか(画2.持.盤, a, 城(画2.持.盤, 刈)));
    }
    await 画2.閉じる();
  }

  console.log('■ 七、頼まれて来た家の軍は、城の家と約束が無くても援軍である');
  for (const 間 of ['臣従', '従属', '同盟']) {
    let 残 = 0;
    for (let n = 0; n < 6; n++) {
      種を据える(500 + n);
      let s = 元(); s.relations[鍵(我, 松)] = { trust: 82, state: 間, ...(間 === '同盟' ? {} : { master: 我 }), until: null };
      s.relations[鍵(松, 水)] = { trust: 40, state: '中立', until: null };
      立てる(s, 'V1', 松, s.castles.find((c) => c.faction === 松).id, 2500, [刈], { aid: 我, 助勢: true });
      s = resolveOffscreen(s, 'V1', 刈);
      if (城(s, 刈).faction === 水 && !s.chronicle.some((x) => /刈谷城下で松平家と水野家が戦い/.test(x.text))) 残++;
    }
    確(`${間}の松平家に頼んだ援軍は、水野家の城へ攻めかからない`, 残 === 6, `${残}／6`);
  }
  {
    const s = 元(); s.relations[鍵(松, 水)] = { trust: 40, state: '中立', until: null };
    const a = 立てる(s, 'V1', 松, s.castles.find((c) => c.faction === 松).id, 2500, [刈]);
    確('頼まれていない家の軍は、これまでどおり寄せ手である', !援けに着く(s, a, 城(s, 刈)));
  }

  console.log('■ 八、自家の城に臣従の家の援軍だけが着いたとき、遊ぶ側は城方に立つ');
  {
    種を据える(0x404);
    const s = 元(); s.relations[鍵(我, 松)] = { trust: 82, state: '臣従', master: 我, until: null }; delete s.relations[鍵(松, 今)];
    城(s, 'narumi').local = 1500; s.monthEvents = [];
    const 立 = (id, 家, 出, 地, 印) => { const a = 立てる(s, id, 家, 出, 地, ['narumi'], 印); return a; };
    const 援 = 立('V1', 松, s.castles.find((c) => c.faction === 松).id, 2200, { aid: 我, 助勢: true });
    const 敵 = 立('E1', 今, 今の城(s), 3000, {});
    確('臣従の家の軍を、遊ぶ側の主の軍に据えない', 城下で迎え撃つ援軍(s, 城(s, 'narumi'), 敵) === null);
    const 画 = 画面(s); const r = await 捌く(画);
    確('問いの自軍は織田家で、相手は今川家である', !!r.問い && r.問い.我家.endsWith('織田家') && r.問い.敵家.endsWith('今川家'), r.問い ? `${r.問い.我家}${r.問い.我兵}人 対 ${r.問い.敵家}${r.問い.敵兵}人（臣従の援軍 ${援.men}人・敵 ${敵.men}人）` : 画.文().slice(0, 200));
    if (r.問い) 確('臣従の家の援軍も、城方に並ぶ', r.問い.我兵 >= 援.men, `${r.問い.我兵}人`);
    await 画.閉じる();
  }

  console.log('■ 九、敗れて退いた軍の、後に続く軍の引き揚げ');
  {
    const 並べる = (手 = () => {}) => { const s = 元(); const 出 = 今の城(s); const 道 = findPath(出, 刈);
      s.relations[鍵(今, 松)] = { trust: 82, state: '臣従', master: 今, until: null };
      const 敗 = 立てる(s, 'E1', 今, 出, 3000, [刈]);
      立てる(s, 'E2', 今, 出, 4000, 道); 立てる(s, 'V1', 松, s.castles.find((c) => c.faction === 松).id, 900, findPath(s.castles.find((c) => c.faction === 松).id, 刈), { aid: 今 });
      手(s, 敗); return { s, 敗 }; };
    { const { s, 敗 } = 並べる(); const 文 = 後続を引き揚げる(s, 敗, 刈);
      確('同じ家の本隊も、旗の下の家の加勢も引き揚げる', !s.armies.some((a) => a.id === 'E2' || a.id === 'V1') && 文.length > 0, 文.join('／')); }
    { const { s, 敗 } = 並べる((t) => { 立てる(t, 'E9', 今, 今の城(t), 2000, [刈], { sieging: true }); t.pendingArrivals = t.pendingArrivals.filter((x) => x !== 'E9'); t.sieges = [{ castleId: 刈, armyId: 'E9', months: 1, decided: null }]; });
      後続を引き揚げる(s, 敗, 刈);
      確('同じ家の別の軍がまだ囲んでいれば、引き揚げない', s.armies.some((a) => a.id === 'E2')); }
    { const s = 元(); const 敗 = 立てる(s, 'P1', 我, 'nagoya', 2000, ['nishio']); 立てる(s, 'P2', 我, 'narumi', 2000, findPath('narumi', 'nishio'));
      確('遊ぶ側の軍は、自ら決めるまで動かさない', 後続を引き揚げる(s, 敗, 'nishio').length === 0 && s.armies.some((a) => a.id === 'P2'));
      確('遊ぶ側の家は、敗れた城でもすぐに攻め直せる', !攻めを控えるか(s, 我, 城(s, 'nishio'))); }
  }

  console.log('■ 十、敗れて退いた家は、三か月のあいだ同じ城へ軍を立てない');
  {
    let s = 元(); const 出 = 今の城(s), 敗 = 立てる(s, 'E1', 今, 出, 3000, [刈]);
    s.pendingArrivals = []; 後続を引き揚げる(s, 敗, 刈); s.armies = s.armies.filter((a) => a.id !== 'E1');
    const 月目 = (n) => { const m = s.year * 12 + (s.month - 1) + n; return { ...s, year: Math.floor(m / 12), month: m % 12 + 1 }; };
    const 並び = Array.from({ length: 攻めを控える月 + 3 }, (_, n) => 攻めを控えるか(月目(n), 今, 城(s, 刈)));
    確(`敗れた月と、その後の${攻めを控える月}か月だけ控える`, 並び.every((v, n) => v === (n <= 攻めを控える月)), 並び.map((v, n) => `${n}か月後${v ? '控' : '可'}`).join(' '));
    確('別の城は攻められる', !攻めを控えるか(s, 今, 城(s, 'narumi')));
    確('別の家は攻められる', !攻めを控えるか(s, 松, 城(s, 刈)));
    確('城の主が替われば解ける', !攻めを控えるか(s, 今, { ...城(s, 刈), faction: 我 }));
    確('同じ家の別の軍がまだ囲んでいるあいだは、控えに入らない', (() => { const t = 元(); const e = 立てる(t, 'E1', 今, 今の城(t), 3000, [刈]);
      立てる(t, 'E9', 今, 今の城(t), 2000, [刈], { sieging: true }); t.sieges = [{ castleId: 刈, armyId: 'E9', months: 1, decided: null }];
      後続を引き揚げる(t, e, 刈); return !攻めを控えるか(t, 今, 城(t, 刈)); })());
    /* 月を進めても、今川の軍は刈谷を目指さない */
    let 目指す = 0; const 記 = [];
    for (let i = 0; i < 攻めを控える月; i++) { s = advanceMonth(s, s); s.pendingArrivals = [];
      const a = s.armies.filter((x) => x.faction === 今 && x.target === 刈); 目指す += a.length; 記.push(`${s.month}月 ${a.length}`); }
    確('月を三度進めても、今川家の軍は刈谷城を目指さない', 目指す === 0, 記.join('・'));
  }

  確('画面の例外が出ない', errs.length === 0, errs[0] || '');
  console.log(`\n════ 他家への援軍：咎 ${咎.length} 件`);
  console.log('エラー:', 咎.length ? 咎.join(' | ') : 'なし');
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('例外:', e && e.stack); console.log('エラー: 例外'); process.exit(1); });
