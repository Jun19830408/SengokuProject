/* 援軍に出した先の城が、自家の城になってしまった記録を直す（govern/kaesu.js・GDD 7.4 / 15.3）。

   遊ぶ側の申し出は「従属に援軍を出したのに攻め取ったことになっているのは修正の必要があります」であった。以後の盤で
   起きないことは tests/enjo.cjs で検める。ここでは、もう起きてしまった記録を開いたときに伺い、元の家へ返せることを検める。

     一、見分け。戦国記の三つの文が揃うときだけ当たる。攻め取った城・古い出来事・検め終えた記録・風雲には当たらない
     二、返す。城・兵・人・間柄が戻り、寄せている敵は引き揚げ、自家の将と多いぶんの兵は近い自家の城へ移る
     三、返したあとの盤に乱れが無く、月を送っても家が立ち続ける
     四、このままにすれば何も変わらず、二度は伺わない
     五、画面の窓から答えられる
     六、滅んでいない家の城・同盟の家の城も返せる。死んだと記されている者は戻らない */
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
const { createRoot, act, React, MapScreen, initState, findPath, 取り違えた救援, 取り違えを伺う, 取り違えに答えた, 城を返す, 近い自家の城,
  盤の乱れを繕う, resolveOffscreen, advanceMonth, CASTLES, rosterSum } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 鍵 = (a, b) => [a, b].sort().join('|');
const 我 = 'oda', 水 = 'mizuno', 今 = 'imagawa', 刈 = 'kariya';
const 城 = (s, id) => s.castles.find((c) => c.id === id);
const 元の刈谷 = CASTLES.find((c) => c.id === 刈);
const 写す = (s) => JSON.parse(JSON.stringify(s));

/* 前の版で起きた形の記録を組む。一五四七年二月、援軍を出したあとに刈谷城が落ちて水野家が滅び、三月に着いた援軍が
   今川家から城を取った。当主は斬られ、一人は今川に捕らわれ、一人は自家に仕え、一人は盤から消えている */
const 起きた記録 = ({ 間 = '従属', 今の月 = 5, 甲 = true, 滅 = true } = {}) => {
  種を据える(0x51D3);
  const s = initState(我);
  delete s.救援の検め;                                   // 前の版で始めた盤には、この印が無い
  s.year = 1547; s.month = 今の月;
  s.relations[鍵(我, 水)] = 滅 ? { trust: 82, state: '中立', until: null, master: null }      // 滅ぶと、約束は表から消える
    : { trust: 82, state: 間, until: null, ...(間 === '同盟' ? {} : { master: 我 }) };
  const 記 = (y, m, text) => s.chronicle.push({ y, m, text });
  if (間 === '同盟') 記(1546, 9, '水野家と織田家のあいだに同盟が成った。');
  if (甲) 記(1547, 2, '那古野城より援軍1,240人（平手政秀・林秀貞）が刈谷城へ向かう。');
  記(1547, 2, '刈谷城下で今川家と水野家が戦い、攻め手が勝った（攻670人・守688人を失う）。');
  記(1547, 2, '刈谷城が落ち、今川家の手に渡った（旧領主：水野家）。');
  if (滅) 記(1547, 2, '水野家は最後の城を失い、滅亡した。');
  記(1547, 3, '刈谷城が落ち、織田家の手に渡った（旧領主：今川家）。');
  const c = 城(s, 刈);
  c.faction = 我; c.local = 1400; H.rosterSync(c, 'rost', 1400, 'loc-kariya'); c.food = 1200; c.hp = 2100; c.najimi = 30;
  if (滅) {
    s.ruined = [水];
    const g = (id) => s.generals.find((x) => x.id === id);
    s.generals = s.generals.filter((x) => x.id !== 'nobumoto' && x.id !== 'mz_kariya3');
    s.物故 = ['nobumoto', 'mz_kariya3'];
    const 忠 = g('nobuchika'); 忠.captive = { by: 今, from: 水, at: 'sunpu', since: { y: 1547, m: 2 } }; 忠.at = 'sunpu'; 忠.retinue = 0;
    const 信 = g('mizuno2'); 信.faction = 我; 信.loyal = 41; 信.at = 刈; 信.本領 = 刈;
  } else {
    // ほかに城が残っていて、家は立っている
    const 他 = s.castles.find((x) => x.faction === 今 && x.id !== 'sunpu'); 他.faction = 水;
    for (const x of s.generals) if (x.faction === 水) { x.at = 他.id; x.本領 = 他.id; }
    for (const x of s.generals) if (x.faction === 今 && x.at === 他.id) { x.at = 'sunpu'; x.本領 = 'sunpu'; }
  }
  // 刈谷城には自家の将が入り、今川の後続が向かっている
  const 平 = s.generals.find((x) => x.faction === 我 && !x.lord && x.at === 'nagoya'); 平.at = 刈; 平.本領 = 刈; c.lordId = 平.id;
  const 出 = s.castles.find((x) => x.faction === 今 && (findPath(x.id, 刈) || []).length >= 2);
  const 道 = findPath(出.id, 刈);
  s.armies.push({ id: 'E2', faction: 今, from: 出.id, gens: [], local: 3000, localTrain: 60, rost: null, men: 3000, at: 道[0], path: 道, prog: 0, food: 9000, target: 刈 });
  const 将 = s.generals.find((x) => x.faction === 今 && !x.lord && x.at === 出.id) || s.generals.find((x) => x.faction === 今 && !x.lord && x.at);
  将.at = null; s.armies[s.armies.length - 1].gens = [将.id]; s.armies[s.armies.length - 1].men += 将.retinue;
  return { s, 平: 平.id, 出: 出.id };
};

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

(async () => {
  console.log('■ 一、見分け');
  {
    const { s } = 起きた記録(); const 件 = 取り違えた救援(s);
    確('援軍を出した先の城が自家の城になっている記録を見つける', !!件 && 件.城 === 刈 && 件.家 === 水 && 件.敵 === 今 && 件.滅, JSON.stringify(件));
    確('滅んで表から消えた間柄を、盤の始めの間柄（従属）から起こす', !!件 && 件.間柄.state === '従属' && 件.間柄.master === 我);
    確('戻る者は四人', !!件 && ['水野信元', '水野忠政', '水野信近', '水野藤九郎'].every((n) => 件.者.includes(n)), 件 && 件.者.join('・'));
    確('援軍を出していない（攻め取った）城には当たらない', !取り違えた救援(起きた記録({ 甲: false }).s));
    const 他 = 起きた記録().s; 城(他, 刈).faction = 今;
    確('もう自家の城でなければ当たらない', !取り違えた救援(他));
    const 久 = 起きた記録().s; for (const x of 久.chronicle) if (/旧領主：水野家/.test(x.text)) { x.y = 1546; x.m = 6; }
    確('落ちた月と取った月が離れていれば当たらない', !取り違えた救援(久));
    const 風 = 起きた記録().s; 風.風雲 = { 身分: '足軽' };
    確('風雲の盤には当たらない', !取り違えた救援(風));
    確('新しく始めた盤には、はじめから検めた印がある', initState(我).救援の検め === true);
    const 無 = initState(我); delete 無.救援の検め; 取り違えを伺う(無);
    確('誤りの無い記録は、印だけを残して何も伺わない', 無.救援の検め === true && !無.救援の問い);
    const 済 = 起きた記録().s; 済.救援の検め = true; 取り違えを伺う(済);
    確('検め終えた記録には伺わない', !済.救援の問い);
    const 盟 = 取り違えた救援(起きた記録({ 間: '同盟' }).s);
    確('同盟の家なら、戦国記の文から同盟を起こす', !!盟 && 盟.間柄.state === '同盟' && !盟.間柄.master, 盟 && JSON.stringify(盟.間柄));
  }

  console.log('■ 二、返す');
  let 返した = null;
  {
    const { s, 平, 出 } = 起きた記録(); 取り違えを伺う(s);
    const c = 城(s, 刈), 先 = 近い自家の城(s, c), 前 = { 先兵: 先.local, 出兵: 城(s, 出).local, 総: s.castles.filter((x) => x.faction === 我).reduce((t, x) => t + x.local, 0) };
    const r = 城を返す(s, s.救援の問い); 取り違えに答えた(s);
    確('返せた', r.ok, r.文);
    確('刈谷城は水野家の城に戻る', c.faction === 水 && !(s.ruined || []).includes(水) && s.factions[水].本拠 === 刈);
    const 主 = s.generals.find((x) => x.id === 'nobumoto');
    確('当主の水野信元が戻り、城主になる', !!主 && 主.lord && 主.faction === 水 && 主.at === 刈 && c.lordId === 'nobumoto' && !s.物故.includes('nobumoto'));
    確('当主は一人だけである', s.generals.filter((x) => x.faction === 水 && x.lord).length === 1);
    const 者 = ['nobumoto', 'nobuchika', 'mizuno2', 'mz_kariya3'].map((id) => s.generals.find((x) => x.id === id));
    確('捕らわれていた者・仕えていた者・消えた者がみな戻る', 者.every((x) => x && x.faction === 水 && !x.captive && x.at === 刈 && x.本領 === 刈 && x.retinue >= 200),
      者.map((x) => x && `${x.name}${x.age}歳・手勢${x.retinue}人・忠誠${x.loyal}`).join('／'));
    確('齢は、過ぎた年のぶんだけ進んでいる', 主.age === 31 + 2, `${主.age}歳`);
    確('城の兵は始めの人数に戻り、多いぶんは近い自家の城へ移る', c.local === 元の刈谷.local && 先.local - 前.先兵 === 1400 - 元の刈谷.local && rosterSum(c.rost) === c.local && rosterSum(先.rost) === 先.local,
      `刈谷城${c.local}人・${先.name}${前.先兵}→${先.local}人`);
    確('兵糧と城の傷みも、始めの値まで戻る', c.food >= 元の刈谷.food && c.hp >= 元の刈谷.hp && c.najimi === 70, `兵糧${c.food}・城${c.hp}`);
    const x = s.generals.find((g) => g.id === 平);
    確('城にいた自家の将は、近い自家の城へ移る', x.at === 先.id && x.本領 === 先.id, `${x.name}は${城(s, x.at).name}`);
    const 間 = s.relations[鍵(我, 水)];
    確('従属の間柄に戻る', 間.state === '従属' && 間.master === 我 && 間.trust >= 60, JSON.stringify(間));
    確('寄せていた今川の軍は引き揚げる', !s.armies.some((a) => a.faction === 今 && a.target === 刈) && 城(s, 出).local === 前.出兵 + 3000);
    確('今川は、しばらくこの城へ軍を立てない', H.攻めを控えるか(s, 今, c));
    確('戦国記に残る', s.chronicle[s.chronicle.length - 1].text === '刈谷城を水野家へ返した。水野家はふたたび立ち、従属の間柄に戻った。');
    確('問いは消え、検めた印が残る', !s.救援の問い && s.救援の検め === true);
    返した = s;
  }

  console.log('■ 三、返したあとの盤');
  {
    const s = 写す(返した); const 直し = 盤の乱れを繕う(s);
    確('見回りに掛けても、直すところが無い', !直し.名簿.length && !直し.居所.length, JSON.stringify(直し).slice(0, 200));
    let w = 写す(返した), 月 = 0; w.autoPlay = false;
    for (; 月 < 4; 月++) {
      let 限 = 0;
      while ((w.pendingArrivals || []).length && 限++ < 80) { const a = w.armies.find((x) => x.id === w.pendingArrivals[0]); if (!a) { w.pendingArrivals.shift(); continue; } w = resolveOffscreen(w, a.id, a.at); }
      while ((w.clashes || []).length && 限++ < 120) w = H.resolveClashOffscreen(w);
      w = advanceMonth(w);
    }
    確('四か月送っても、水野家は刈谷城に立っている', 城(w, 刈).faction === 水 && w.generals.some((x) => x.faction === 水 && x.lord), `${w.year}年${w.month}月 刈谷城${城(w, 刈).local}人`);
    確('従属のままである', w.relations[鍵(我, 水)].state === '従属');
  }

  console.log('■ 四、このままにする');
  {
    const { s } = 起きた記録(); 取り違えを伺う(s); const 前 = 写す(s);
    取り違えに答えた(s);
    確('盤は何も変わらない', ['castles', 'generals', 'armies', 'relations', 'chronicle', 'ruined'].every((k) => JSON.stringify(s[k]) === JSON.stringify(前[k])));
    const t = 写す(s); 取り違えを伺う(t);
    確('収めて読み直しても、二度は伺わない', !t.救援の問い && t.救援の検め === true);
  }

  console.log('■ 五、画面の窓');
  for (const 返すか of [true, false]) {
    const { s } = 起きた記録(); 取り違えを伺う(s); s.aidCall = null;
    const 画 = 画面(s); await 画.描く();
    if (返すか) {
      const 文 = 画.文();
      確('窓が出て、何が起きるかが読める', /刈谷城を水野家へ返しますか/.test(文) && /1547年2月に従属の水野家を救うために出した援軍/.test(文) && /水野信元/.test(文) && /お尋ねするのは一度だけです/.test(文));
    }
    const b = 画.釦(返すか ? '水野家へ返す' : 'このままにする');
    確(`「${返すか ? '水野家へ返す' : 'このままにする'}」の釦がある`, !!b);
    if (b) await 画.押す(b);
    const 盤 = 画.持.盤;
    確(返すか ? '押せば水野家へ戻る' : '押せば当家の城のままである', 城(盤, 刈).faction === (返すか ? 水 : 我) && !盤.救援の問い && 盤.救援の検め === true);
    確('窓は閉じる', !/返しますか/.test(画.文()));
    await 画.閉じる();
  }

  console.log('■ 六、滅んでいない家・同盟の家・死んだ者');
  {
    const { s } = 起きた記録({ 滅: false }); const 件 = 取り違えた救援(s);
    確('家が残っていても、城だけを返す形で見つける', !!件 && !件.滅 && !件.者.length);
    const 前 = s.generals.filter((x) => x.faction === 水).length; const r = 城を返す(s, 件);
    確('城だけが戻り、人は動かない', r.ok && 城(s, 刈).faction === 水 && s.generals.filter((x) => x.faction === 水).length === 前, r.文);
    const u = 起きた記録({ 間: '同盟' }).s; const r2 = 城を返す(u, 取り違えた救援(u));
    確('同盟の家へ返せば、同盟に戻る', r2.ok && u.relations[鍵(我, 水)].state === '同盟' && !u.relations[鍵(我, 水)].master, r2.文);
    const v = 起きた記録().s; v.chronicle.push({ y: 1547, m: 3, text: '水野信元は切腹して果てた。' });
    const 件v = 取り違えた救援(v); const r3 = 城を返す(v, 件v);
    const 主 = v.generals.find((x) => x.faction === 水 && x.lord);
    確('死んだと記されている者は戻らず、残る者が継ぐ', r3.ok && !件v.者.includes('水野信元') && !v.generals.some((x) => x.id === 'nobumoto') && !!主, 主 && 主.name);
  }

  確('描く間に誤りが出ない', !errs.length, errs.slice(0, 2).join('｜'));
  console.log(咎.length ? `エラー: ${咎.join('、')}` : 'エラー: なし');
  process.exit(咎.length ? 1 : 0);
})();
