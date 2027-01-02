/* 街道での行き合いと、行軍の道（GDD 9.1・通行の掟）。

   遊ぶ側の申し出は二つであった。
     「敵が道を通れるような関係でもないのに自軍を通れるようなことがあってはならない」
     「敵の通る街道と自軍が通る街道が同じ場合、城下でなくても合戦を発生させてください。勝った方が城攻めに移行できればいい」
   岩村城を取った今川が鳴海へ、織田が清洲・犬山・勝幡・岩倉から岩村へ、同じ月に寄せたのに、野戦にならず、互いの留守の城を
   取り合った局面である。

     一、地図に引いた街道の線が、よその城の上を通らない（別の街道なのに、城を抜けて見えていた）
     二、街道の線が重なる区間の表（data/kasanari.js）が、地図の線と食い違っていない
     三、敵と味方が同じ所を逆に行けば、同じ月なら当たる。約束のある家・同じ向き・まだ届かない軍は当たらない
     四、ご指摘の局面：四軍がみな一つの戦に立つ。勝った側は城攻めへ、負けた側は後続も含めて退く（盤の外）
     五、敵が寄せている城・囲んでいる城は、素通りできない
     六、行軍のあいだに途中の城が敵の手に渡ったら、そのまま抜けない
     七、ご指摘の局面を画面で：問いに数軍の兵がそろい、戦の後はみなの損が元の軍に返る
     八、風雲モード：主人公の上司の軍が行き合えば、盤が開く */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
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

/* 賽の目を固める */
let 種 = Number(process.env.IKIAI_SEED || 0x1546);
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
dom.window.Math.random = Math.random;

const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { 重なりを拾う } = require(path.join(__dirname, '..', 'tools', 'zenkoku', 'e10_kasanari.cjs'));
const { createRoot, act, React, MapScreen, initState, advanceMonth, 一足, 行き合いを拾う, 行き合う軍ら, 重なる道, 道を検め直す,
  軍の道, 通れる城, findPath, nodeById, CASTLES, ROADS, resolveClashOffscreen } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 鍵 = (a, b) => [a, b].sort().join('|');
const 名 = (id) => (nodeById(id) || {}).name || id;

/* ------------------------------------------------------ 盤をこしらえる */
const 渡す = (s, ids, f) => { for (const id of ids) { const c = s.castles.find((x) => x.id === id);
  for (const q of s.generals) if (q.at === id && q.faction !== f) { const 先 = s.castles.find((x) => x.faction === q.faction && x.id !== id); q.at = 先 ? 先.id : null; }
  c.faction = f; } };
function 盤() {
  const s = initState('oda'); s.autoPlay = false; s.armies = []; s.sieges = []; s.pendingArrivals = []; s.clashes = [];
  渡す(s, ['kiyosu', 'inuyama', 'shobata', 'iwakura', 'nagoya', 'narumi'], 'oda');
  渡す(s, ['iwamura'], 'imagawa');
  s.relations[鍵('oda', 'imagawa')] = { trust: 10, state: '敵対' };
  return s;
}
const 余りの将 = (s, f, 除 = []) => s.generals.filter((q) => q.faction === f && !q.captive && !q.lord && !除.includes(q.id) && q.at);
function 置く(s, id, f, from, to, 兵, 余 = {}) {
  const 将 = 余りの将(s, f)[0]; if (将) 将.at = null;
  const a = { id, faction: f, from, at: from, path: 余.path || 軍の道(s, f, from, to) || findPath(from, to), prog: 0, gens: 将 ? [将.id] : [], local: 兵,
    localTrain: 65, rost: null, men: 兵 + (将 ? 将.retinue : 0), food: 兵 * 2, target: to, ...余 };
  s.armies.push(a); return a;
}
/* ご指摘の局面。今川は岩村から鳴海へ、織田は陣触れで四つの城から岩村へ（陣触れの本隊は清洲城。戦役の帳も、出陣の画面が作るのと同じ形に） */
function 局面(今川の兵 = 1200) {
  const s = 盤();
  置く(s, 'I1', 'imagawa', 'iwamura', 'narumi', 今川の兵);
  置く(s, 'O1', 'oda', 'kiyosu', 'iwamura', 1500);
  for (const [id, 城, 兵] of [['O2', 'inuyama', 900], ['O3', 'shobata', 800], ['O4', 'iwakura', 700]]) 置く(s, id, 'oda', 城, 'iwamura', 兵, { aid: 'oda' });
  s.campaigns = [{ id: 'C1', target: 'iwamura', from: 'kiyosu', leader: s.armies[1].gens[0], leaderName: '総大将', armies: ['O1', 'O2', 'O3', 'O4'], arrived: [], y: s.year, m: s.month, decided: null, waited: 0 }];
  return s;
}

(async () => {
  /* ================================================================ 一 */
  console.log('■ 一、地図に引いた街道の線が、よその城の上を通らない');
  const 元 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'ba', 'zenkoku_moto.json.gz'))));
  {
    const 地 = (x, y) => [124.2 + x / 3700 * 22, 45.8 - y / 3900 * 21.8];
    /* 城の位置は、街道の線の端で読む（どの線も、城の印から出て城の印で終わる） */
    const 位 = new Map(); for (const r of 元.道) { 位.set(r[1], 地(r[3], r[4])); 位.set(r[2], 地(r[r.length - 2], r[r.length - 1])); }
    const 城 = [...位].map(([id, [lon, lat]]) => ({ id, lon, lat }));
    確('城の位置が、街道の線の端から読める', CASTLES.every((c) => 位.has(c.id)) && 城.every((c) => c.lon > 124 && c.lon < 147 && c.lat > 24 && c.lat < 46), `${城.length}城`);
    const 離れ = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] + b[1]) * Math.PI / 360) * 111.32, (a[1] - b[1]) * 110.95);
    /* 端でない城で、線から三キロの内にあるもの。端の城のすぐ隣の城（高嶺城と大内氏館は二キロ足らず、長島城と桑名城は四キロ）は、
       そばを通るほかないので、端の城との隔たりの半分までを数える */
    const そばを通る城 = (r) => {
      const 出 = [], P = []; for (let i = 3; i < r.length; i += 2) P.push(地(r[i], r[i + 1]));
      for (const c of 城) {
        if (c.id === r[1] || c.id === r[2]) continue;
        const k = Math.cos(c.lat * Math.PI / 180) * 111.32; let d = 1e9;
        for (let i = 0; i + 1 < P.length; i++) {
          const ax = (P[i][0] - c.lon) * k, ay = (P[i][1] - c.lat) * 110.95, dx = (P[i + 1][0] - P[i][0]) * k, dy = (P[i + 1][1] - P[i][1]) * 110.95;
          if (Math.min(Math.abs(ax), Math.abs(ax + dx)) > 12 && Math.sign(ax) === Math.sign(ax + dx)) continue;
          const l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
          d = Math.min(d, Math.hypot(ax + dx * t, ay + dy * t));
        }
        if (d < Math.min(3, .5 * 離れ(位.get(r[1]), 位.get(c.id)), .5 * 離れ(位.get(r[2]), 位.get(c.id)))) 出.push({ 道: `${名(r[1])}―${名(r[2])}`, 城: 名(c.id), d, 海: r[0] === 3 });
      }
      return 出;
    };
    /* 物差しそのものの確かめ：岩倉城の上を通る線を、わざと引いてみる */
    const 端 = (id) => { const q = 元.道.find((r) => r[1] === id); if (q) return [q[3], q[4]]; const z = 元.道.find((r) => r[2] === id); return [z[z.length - 2], z[z.length - 1]]; };
    const 試 = そばを通る城([0, 'inuyama', 'kiyosu', ...端('inuyama'), ...端('iwakura'), ...端('kiyosu')]);
    確('物差しは、よその城の上を通る線を見つける（犬山城から岩倉城の上を通って清洲城へ）', 試.length === 1 && 試[0].城 === '岩倉城' && 試[0].d < 0.1, JSON.stringify(試));
    const 近い = 元.道.flatMap(そばを通る城);
    /* 山あいを直に結ぶ道が、平地へ大きく回って、よその家の郡を長く通って見えない（長篠城―岩村城は、直の倍を回っていた） */
    const 遠 = 元.道.filter((r) => r[0] !== 3).map((r) => {
      const P = []; for (let i = 3; i < r.length; i += 2) P.push(地(r[i], r[i + 1]));
      return { 道: `${名(r[1])}―${名(r[2])}`, 倍: (P.slice(1).reduce((t, p, i) => t + 離れ(P[i], p), 0) - 1) / 離れ(P[0], P[P.length - 1]) };
    }).filter((q) => q.倍 > 1.5);
    確('陸の街道の線は、直の隔たりの一・五倍に一キロを足したものより遠回りをしない', 遠.length === 0, 遠.map((q) => `${q.道} ${q.倍.toFixed(2)}`).join('／'));
    const 陸 = 近い.filter((q) => !q.海);
    確('陸の街道の線は、よその城の三キロの内を通らない（端の城のすぐ隣の城は、その隔たりの半分まで）', 陸.length === 0,
      陸.map((q) => `${q.道}（${q.城} ${q.d.toFixed(1)}キロ）`).join('・'));
    const 鳴岩 = 元.道.find((r) => 鍵(r[1], r[2]) === 鍵('narumi', 'iwamura'));
    確('鳴海城と岩村城を結ぶ街道がある（犬山・岩倉・清洲・那古野を通らない別の道）', !!鳴岩 && !近い.some((q) => q.道.includes('鳴海城') && q.道.includes('岩村城')));
  }

  /* ================================================================ 二 */
  console.log('■ 二、重なる区間の表は、地図の線と合っている');
  {
    const 今 = 重なりを拾う(元.道);
    確('表（data/kasanari.js）は、地図の線から作り直したものと一字も違わない', 今 === 重なる道, `${重なる道.split('\n').length}区間`);
    const 道 = new Set(ROADS.map((r) => `${r[0]}|${r[1]}`).concat(ROADS.map((r) => `${r[1]}|${r[0]}`)));
    const 無 = 重なる道.split('\n').filter((l) => { const q = l.split(' '); return !道.has(`${q[0]}|${q[1]}`) || !道.has(`${q[2]}|${q[3]}`); });
    確('表に出る街道は、どれも街道の帳にある', 無.length === 0, 無.slice(0, 3).join('／'));
  }

  /* ================================================================ 三 */
  console.log('■ 三、行き合いの決まり');
  {
    const 素 = () => { const s = 盤(); s.armies = []; return s; };
    const 軍 = (s, id, f, from, to, 兵 = 1000, 余 = {}) => { const a = { id, faction: f, from, at: from, path: [from, to], prog: 0, gens: [], local: 兵, men: 兵, food: 999, target: to, ...余 }; s.armies.push(a); return a; };
    const 全 = (u, v, 始 = 0, 終 = 0.5) => 一足(u, v, 0, 1, 始, 終, true);
    const 逆 = (細 = {}) => { const s = 素(); 軍(s, 'A', 'oda', 'narumi', 'iwamura'); 軍(s, 'B', 'imagawa', 'iwamura', 'nagoya');
      return 行き合いを拾う(s, new Map([['A', [細.a || 全('narumi', 'iwamura')]], ['B', [細.b || 全('iwamura', 'narumi')]]])); };
    let r = 逆();
    確('同じ街道を逆に行けば当たる（互いの出た城を攻め合っていなくても）', r.length === 1 && r[0].aId === 'A' && r[0].bId === 'B', JSON.stringify(r[0] || null));
    確('戦場は、行き合った街道', r[0] && r[0].u === 'narumi' && r[0].v === 'iwamura' && r[0].place === '鳴海城と岩村城の間');
    r = 逆({ a: 一足('narumi', 'iwamura', 0, 1, 0, 0.3, true), b: 一足('iwamura', 'narumi', 0, 1, 0.6, 1, true) });
    確('ひと月のうちの通る日がずれていても当たる', r.length === 1);
    r = 逆({ a: 一足('narumi', 'iwamura', 0, 0.3, 0, 1, true), b: 一足('iwamura', 'narumi', 0, 0.3, 0, 1, true) });
    確('まだ出会う所まで進んでいない月には当たらない', r.length === 0);
    r = 逆({ a: 一足('narumi', 'iwamura', 0.3, 0.6, 0, 1), b: 一足('iwamura', 'narumi', 0.3, 0.6, 0, 1) });
    確('翌月、出会う所まで進めば当たる', r.length === 1);
    r = 逆({ b: 全('narumi', 'iwamura') });
    確('同じ向きに進む軍どうしは当たらない', r.length === 0);
    for (const [間, 当たる] of [['同盟', false], ['不可侵', false], ['敵対', true]]) {
      const s = 素(); s.relations[鍵('oda', 'imagawa')] = { trust: 60, state: 間, until: 間 === '不可侵' ? { y: s.year + 3, m: 1 } : null };
      軍(s, 'A', 'oda', 'narumi', 'iwamura'); 軍(s, 'B', 'imagawa', 'iwamura', 'narumi');
      const q = 行き合いを拾う(s, new Map([['A', [全('narumi', 'iwamura')]], ['B', [全('iwamura', 'narumi')]]]));
      確(`間柄が${間}なら${当たる ? '当たる' : '当たらない'}`, (q.length === 1) === 当たる, `${q.length}件`);
    }
    {
      const s = 素(); s.relations[鍵('oda', 'imagawa')] = { trust: 40, state: '中立' };
      軍(s, 'A', 'oda', 'narumi', 'takato'); 軍(s, 'B', 'imagawa', 'iwamura', 'takato');
      const 足 = new Map([['A', [全('narumi', 'iwamura')]], ['B', [全('iwamura', 'narumi')]]]);
      確('争いの無い中立の家どうしは、すれ違える', 行き合いを拾う(s, 足).length === 0);
      s.armies[1].target = 'nagoya';
      確('中立でも、こちらの城を攻めに来た軍とは当たる', 行き合いを拾う(s, 足).length === 1);
    }
    {
      /* 間柄の中立な今川が、水野の刈谷城へ寄せる。水野と当家の間柄と、こちらの軍の用向きを替えて見る */
      const 見る = (間, 余, 的) => { const s = 素(); s.relations[鍵('oda', 'imagawa')] = { trust: 40, state: '中立' };
        s.relations[鍵('oda', 'mizuno')] = { trust: 60, state: 間, master: 間 === '従属' ? 'oda' : undefined };
        軍(s, 'A', 'oda', 'narumi', 的, 1000, 余); 軍(s, 'B', 'imagawa', 'iwamura', 'kariya');
        return 行き合いを拾う(s, new Map([['A', [全('narumi', 'iwamura')]], ['B', [全('iwamura', 'narumi')]]])).length; };
      確('水野の城は刈谷城', 素().castles.find((c) => c.id === 'kariya').faction === 'mizuno');
      確('従属の家の城へ寄せる軍とは、中立でも当たる', 見る('従属', {}, 'takato') === 1);
      確('同盟の家の城へ寄せる軍とは、その城を援けに行く軍なら中立でも当たる', 見る('同盟', { 助勢: true, aid: 'mizuno' }, 'kariya') === 1);
      確('同盟の家の城へ寄せる軍でも、ほかの用で行く軍とは当たらない', 見る('同盟', {}, 'takato') === 0);
      確('約束の無い家の城へ寄せる軍とは、中立なら当たらない', 見る('中立', {}, 'takato') === 0);
    }
    {
      const s = 素(); 軍(s, 'A', 'oda', 'inuyama', 'iwamura'); 軍(s, 'B', 'imagawa', 'iwamura', 'narumi');
      const 足 = (b) => new Map([['A', [全('inuyama', 'iwamura')]], ['B', [b]]]);
      r = 行き合いを拾う(s, 足(全('iwamura', 'narumi')));
      確('別の街道でも、線が重なる区間（岩村城の近く）を逆に行けば当たる', r.length === 1 && r[0].u === 'inuyama' && r[0].v === 'iwamura', JSON.stringify(r[0] || null));
      r = 行き合いを拾う(s, 足(一足('iwamura', 'narumi', 0.5, 1, 0, 1)));
      確('重なる区間をもう過ぎた軍とは当たらない', r.length === 0);
    }
    {
      const 海 = ROADS.find((q) => q[3] === '海路'), s = 素();
      軍(s, 'A', 'oda', 海[0], 海[1]); 軍(s, 'B', 'imagawa', 海[1], 'iwamura');
      const 足 = new Map([['A', [全(海[0], 海[1])]], ['B', [全(海[1], 海[0])]]]);
      確('海の上では、互いに攻め合う軍だけが当たる（ほかは船戦の決まり）', 行き合いを拾う(s, 足).length === 0);
      s.armies[1].target = 海[0];
      確('海を挟んで互いの城へ寄せれば、これまでどおり当たる', 行き合いを拾う(s, 足).length === 1);
    }
    {
      /* 敵が二手。刻の早いほうと先に当たり、別の戦になる */
      const s = 素(); 軍(s, 'A', 'oda', 'kiyosu', 'iwamura'); 軍(s, 'B', 'imagawa', 'iwamura', 'narumi'); 軍(s, 'C', 'takeda', 'inuyama', 'kiyosu');
      s.relations[鍵('oda', 'takeda')] = { trust: 10, state: '敵対' };
      r = 行き合いを拾う(s, new Map([['A', [全('kiyosu', 'iwakura', 0, 0.1), 一足('iwakura', 'inuyama', 0, 1, 0.1, 0.2), 一足('inuyama', 'iwamura', 0, 1, 0.2, 0.7)]],
        ['B', [全('iwamura', 'narumi')]], ['C', [全('inuyama', 'iwakura', 0, 0.1), 一足('iwakura', 'kiyosu', 0, 1, 0.1, 0.2)]]]));
      確('二手の敵とは、早く出会う順に別々の戦になる', r.length === 2 && r[0].bId === 'C' && r[1].bId === 'B', r.map((q) => `${q.place}（${q.bId}）`).join('→'));
      確('遊ぶ側の軍は、いつも甲の側にいる', r.every((q) => q.aId === 'A'));
    }
  }

  /* ================================================================ 四 */
  console.log('■ 四、ご指摘の局面（今川は岩村城から鳴海城へ、織田は四つの城から岩村城へ。同じ月）');
  {
    /* キャンペーンは十日ずつ進むので、行き合ったときは、勝つ側の軍もまだ道の途中にいる。着くまで送る（途中でほかの行き合いが起きたら、解いて進む） */
    const 着くまで = (s, id) => { let t = s;
      for (let k = 0; k < 8 && !(t.pendingArrivals || []).includes(id) && t.armies.some((a) => a.id === id); k++) t = (t.clashes || []).length ? resolveClashOffscreen(t) : H.時を進める(t, t);
      return t; };
    /* 着いて城攻めの番に並んだか、まだ道の上にいて岩村城へ向かっているか */
    const 進む = (s, id) => (s.pendingArrivals || []).includes(id) || s.armies.some((a) => a.id === id && a.target === 'iwamura' && a.path.length > 1);
    let t = advanceMonth(局面());
    const 織田の兵 = (s) => s.armies.filter((a) => /^O\d/.test(a.id)).reduce((n, a) => n + a.men, 0);
    確('岩村城の手前で行き合い、野戦になる', t.clashes.length === 1 && t.clashes[0].aId === 'O1' && t.clashes[0].bId === 'I1' && !t.pendingArrivals.includes('O1') && !t.pendingArrivals.includes('I1'),
      JSON.stringify(t.clashes));
    確('月の報せで、どこで誰と行き合ったかを告げる', (t.monthEvents || []).some((e) => /犬山城と岩村城の間で織田家と今川家の軍が行き合った。野戦になる。/.test(e)));
    const 前 = 織田の兵(t), 今前 = t.armies.find((a) => a.id === 'I1').men;
    /* 後に続く今川の軍。同じ鳴海城を目当てに、まだ道の途中にいる */
    const 続 = { ...structuredClone(t.armies.find((a) => a.id === 'I1')), id: 'I2', gens: [], local: 500, men: 500, from: 'iwamura', at: 'iwamura', path: ['iwamura', 'narumi'], prog: 0.2 };
    t.armies.push(続);
    let u = resolveClashOffscreen(t);
    const 記 = u.chronicle.slice(t.chronicle.length).map((c) => c.text);
    const 着 = 着くまで(u, 'O1');
    確('兵の多い織田が勝ち、岩村城へ道を進め、着けば城攻めに移る', 進む(u, 'O1') && 着.pendingArrivals.includes('O1') && 着.armies.some((a) => a.id === 'O1' && a.at === 'iwamura' && a.target === 'iwamura'),
      `${記.join('／')}　着いたのは${H.時.日付(着)}`);
    確('負けた今川の軍は退き、後に続く軍も引き揚げる', !u.armies.some((a) => ['I1', 'I2'].includes(a.id)));
    確('勝った側も損を出す（兵が減る）', 織田の兵(u) < 前, `${前}人 → ${織田の兵(u)}人`);

    /* 織田の四軍のうち、行き合った所まで来ていたものが立つ。まだ来ていない軍は、道に残って遊ぶ人の下知を待つ */
    const s2 = 局面(9000); t = advanceMonth(s2); u = resolveClashOffscreen(t);
    const 立った = 行き合う軍ら(t, t.clashes[0])[0], 今着 = 着くまで(u, 'I1');
    確('今川が勝てば、今川が鳴海城へ道を進め、着けば城攻めに移る。戦った織田の軍は退く', 立った.length >= 3 && !u.armies.some((a) => 立った.some((b) => b.id === a.id))
      && 今着.pendingArrivals.includes('I1') && 今着.armies.some((a) => a.id === 'I1' && a.at === 'narumi'),
      `${u.chronicle.slice(t.chronicle.length).map((c) => c.text).join('／')}　着いたのは${H.時.日付(今着)}`);
    確('退いた織田の兵は、それぞれ出た城へ戻る', 立った.every((a) => u.castles.find((c) => c.id === a.from).local > t.castles.find((c) => c.id === a.from).local), 立った.map((a) => 名(a.from)).join('・'));

    /* 合流しない軍（別々に出した軍・約束のある他家の加勢）も、同じ敵に当たるなら一つの戦に立つ */
    const s3 = 盤(); s3.relations[鍵('oda', 'saito')] = { trust: 80, state: '同盟' };
    置く(s3, 'I1', 'imagawa', 'iwamura', 'narumi', 1500); 置く(s3, 'O1', 'oda', 'kiyosu', 'iwamura', 1200); 置く(s3, 'O2', 'oda', 'inuyama', 'iwamura', 1000);
    置く(s3, 'S1', 'saito', 'inabayama', 'iwamura', 800, { aid: 'oda', path: ['inabayama', 'inuyama', 'iwamura'] });
    t = advanceMonth(s3);
    const cl = t.clashes[0] || {}, [甲, 乙] = 行き合う軍ら(t, { 甲: [], 乙: [], ...cl });
    確('別々に出した軍と、同盟の家の加勢も、みな同じ戦に立つ', t.clashes.length === 1 && 甲.length === 3 && 乙.length === 1, `${甲.map((a) => a.id)} 対 ${乙.map((a) => a.id)}`);
    u = resolveClashOffscreen(t);
    確('勝てば、三軍ともみな岩村城へ進む', ['O1', 'O2', 'S1'].every((id) => 進む(u, id)), `もう着いた軍 ${(u.pendingArrivals || []).join('・')}`);
    確('戦国記には、ともに戦った家の名が並ぶ', u.chronicle.some((c) => /織田家・斎藤家と今川家の軍が行き合い、野戦となった。織田家・斎藤家が勝ち/.test(c.text)));
    /* 先の行き合いで片方が退いていれば、次の野戦は起こらず、残った側が進む */
    t.armies = t.armies.filter((a) => a.id !== 'I1'); u = resolveClashOffscreen(t);
    確('相手がもう退いていれば、戦わずに先へ進む', ['O1', 'O2', 'S1'].every((id) => 進む(u, id)) && u.chronicle.length === t.chronicle.length);
  }

  /* ================================================================ 五 */
  console.log('■ 五、敵が寄せている城・囲んでいる城は、素通りできない');
  {
    const 組む = (囲む) => {
      const s = 盤(); 渡す(s, ['kariya'], 'mizuno'); 渡す(s, ['nishio'], 'imagawa');
      s.relations[鍵('oda', 'mizuno')] = { trust: 80, state: '従属', master: 'oda' }; s.relations[鍵('imagawa', 'mizuno')] = { trust: 10, state: '敵対' };
      置く(s, 'O1', 'oda', 'nagoya', 'nishio', 2500, { path: ['nagoya', 'narumi', 'kariya', 'nishio'] });
      if (囲む) { 置く(s, 'I1', 'imagawa', 'nishio', 'kariya', 1500, { at: 'kariya', path: ['kariya'], sieging: true }); s.sieges = [{ castleId: 'kariya', armyId: 'I1', months: 1, decided: null }]; }
      else 置く(s, 'I1', 'imagawa', 'okazaki', 'kariya', 1500, { path: ['okazaki', 'kariya'] });
      return s;
    };
    for (const 囲む of [true, false]) {
      const t = advanceMonth(組む(囲む)), cl = t.clashes[0] || {};
      確(`今川が${囲む ? '囲んでいる' : '寄せてきた'}刈谷城を、織田の軍は抜けられず、城下で野戦になる`, t.clashes.length === 1 && cl.城下 === 'kariya' && cl.place === '刈谷城の城下', JSON.stringify(t.clashes));
      if (!囲む) continue;
      const u = resolveClashOffscreen(t);
      確('勝てば囲みが解け、軍は西尾城へ進む', !u.sieges.some((x) => x.castleId === 'kariya') && !u.armies.some((a) => a.id === 'I1') && u.armies.some((a) => a.id === 'O1' && a.target === 'nishio'));
      const v = structuredClone(t); v.armies.find((a) => a.id === 'I1').local = 15000; v.armies.find((a) => a.id === 'I1').men = 15000;
      const w = resolveClashOffscreen(v);
      確('敗れれば軍は退き、刈谷城の囲みは続く', w.sieges.some((x) => x.castleId === 'kariya' && x.armyId === 'I1') && !w.armies.some((a) => a.id === 'O1') && w.armies.some((a) => a.id === 'I1' && a.sieging),
        w.chronicle.slice(v.chronicle.length).map((c) => c.text).join('／'));
    }
  }

  /* ================================================================ 六 */
  console.log('■ 六、行軍のあいだに途中の城が敵の手に渡ったとき');
  {
    const 盤の上の間 = (s, a) => (a.path || []).slice(1, -1);
    /* 他家の軍：城の持ち主をでたらめに入れ替えながら、何度も検める。検めた後の道に、通れない城が残っていないか */
    let 見た = 0, 塞いだ = 0, 回った = 0, 退いた = 0, 残る = [];
    for (let 回 = 0; 回 < 40; 回++) {
      const s = initState('oda'); s.autoPlay = true; s.armies = [];
      const 家 = [...new Set(s.castles.map((c) => c.faction))];
      const 大 = 家.map((f) => [f, s.castles.filter((c) => c.faction === f)]).filter(([, L]) => L.length >= 4).slice(0, 14);
      for (const [f, L] of 大) for (let k = 0; k < 6; k++) {
        const from = L[Math.floor(Math.random() * L.length)], 的 = s.castles[Math.floor(Math.random() * s.castles.length)];
        if (的.faction === f) continue;
        const p = 軍の道(s, f, from.id, 的.id); if (!p || p.length < 3 || p.length > 9) continue;
        s.armies.push({ id: `${f}${k}`, faction: f, from: from.id, at: from.id, path: p, prog: Math.random() < 0.5 ? 0 : 0.4, gens: [], local: 900, men: 900, food: 900, target: 的.id, rost: null });
      }
      見た += s.armies.length;
      for (const a of [...s.armies]) if (Math.random() < 0.6) { const 間 = 盤の上の間(s, a), c = s.castles.find((x) => x.id === 間[Math.floor(Math.random() * 間.length)]); if (c) c.faction = 家[Math.floor(Math.random() * 家.length)]; }
      const 元の道 = new Map(s.armies.map((a) => [a.id, a.path.join(' ')]));
      const 塞 = new Set(s.armies.filter((a) => 盤の上の間(s, a).some((id) => !通れる城(s, a.faction)(id))).map((a) => a.id)); 塞いだ += 塞.size;
      道を検め直す(s);
      for (const a of s.armies) { if (盤の上の間(s, a).some((id) => !通れる城(s, a.faction)(id))) 残る.push(`${a.faction} ${a.path.map(名).join('→')}`);
        if (a.path[0] && a.path.join(' ') !== 元の道.get(a.id)) 回った++; else if (塞.has(a.id)) 残る.push(`${a.id} は道を改めていない`); }
      退いた += [...元の道.keys()].filter((id) => !s.armies.some((a) => a.id === id)).length;
    }
    確('塞がれた軍は、どれも道を改めるか引き返す。通れない城を抜ける軍は残らない', 残る.length === 0 && 塞いだ > 30, 残る.slice(0, 3).join('／') || `${見た}軍のうち塞がれた${塞いだ}軍：別の道 ${回った}・引き返した ${退いた}`);
    確('塞がれていない軍の道は変えない', 回った + 退いた === 塞いだ, `${回った + 退いた} 対 ${塞いだ}`);

    /* 月送りの中で効いているか。他家の軍 */
    {
      const s = 盤(); 渡す(s, ['takato', 'fukashi'], 'takeda'); 渡す(s, ['toishi'], 'murakami');
      const a = 置く(s, 'T1', 'takeda', 'takato', 'toishi', 2000, { path: ['takato', 'fukashi', 'toishi'] });
      渡す(s, ['fukashi'], 'murakami');
      const t = advanceMonth(s), b = t.armies.find((x) => x.id === 'T1');
      確('武田の軍は、村上の手に渡った深志城を抜けて先へは行かない', !b || (!b.path.slice(1, -1).includes('fukashi') && !(b.path[0] === 'toishi' && (b.path.length === 1)) ) || (b && 軍の道(t, 'takeda', 'takato', 'toishi') && !軍の道(t, 'takeda', 'takato', 'toishi').includes('fukashi')),
        b ? b.path.map(名).join('→') : '引き返した');
    }
    /* 遊ぶ側の軍 */
    const 我が = (控え) => {
      const s = 盤(); 渡す(s, s.castles.map((c) => c.id), 'imagawa'); 渡す(s, ['kiyosu', 'iwakura', 'inuyama'], 'oda');
      const a = 置く(s, 'O1', 'oda', 'kiyosu', 'iwamura', 1500, { path: ['kiyosu', 'iwakura', 'inuyama', 'iwamura'] });
      if (控え) 渡す(s, ['iwakura'], 'imagawa');
      道を検め直す(s);
      return [s, a];
    };
    {
      const [s, a] = 我が(false);
      確('塞がれていなければ、遊ぶ側の軍はそのまま進む', a.path.length === 4 && a.target === 'iwamura');
      渡す(s, ['iwakura'], 'imagawa');
      const 報 = 道を検め直す(s);
      確('発った後に途中の城が敵の手に渡り、ほかに道が無ければ、いまいる城に陣を張って下知を待つ', a.在陣 === 'kiyosu' && !a.target && s.armies.includes(a), 報.join('／'));
    }
    {
      const s = 盤(); const a = 置く(s, 'O1', 'oda', 'kiyosu', 'iwamura', 1500, { path: ['kiyosu', 'iwakura', 'inuyama', 'iwamura'] });
      道を検め直す(s); 渡す(s, ['iwakura'], 'imagawa');
      const 報 = 道を検め直す(s);
      確('別の道があれば、そちらへ回る', a.path && a.path[a.path.length - 1] === 'iwamura' && !a.path.includes('iwakura') && !a.在陣, `${(a.path || []).map(名).join('→')}　${報.join('／')}`);
    }
    {
      const [, a] = 我が(true);
      確('遊ぶ側が承知で他家の領を抜ける道（旗の下の城へ送る軍など）は、これまでどおり止めない', a.path.length === 4 && !a.在陣);
    }
  }

  /* ================================================================ 七 */
  const 流す = async (題, 軍の数, 組む, 望む) => {
    console.log(`■ 七、画面で：${題}`);
    let g = advanceMonth(組む());
    const cl = g.clashes[0];
    確(`行き合いが画面に渡る（${軍の数[0]}軍 対 ${軍の数[1]}軍）`, !!cl && 1 + cl.甲.length === 軍の数[0] && 1 + cl.乙.length === 軍の数[1], JSON.stringify(cl || null)); if (!cl) return;
    g.monthEvents = []; g.pendingArrivals = [];
    const [甲, 乙] = 行き合う軍ら(g, cl), 兵 = (L) => L.reduce((n, a) => n + a.men, 0);
    const 前 = Object.fromEntries([...甲, ...乙].map((a) => [a.id, a.men])), 前の兵 = [兵(甲), 兵(乙)], 将の数 = [甲, 乙].map((L) => L.reduce((n, a) => n + a.gens.length, 0));
    console.log(`  仕込み：${甲.map((a) => `${a.id} ${a.men}人`).join('・')} 対 ${乙.map((a) => `${a.id} ${a.men}人`).join('・')}`);
    const 場 = document.createElement('div'); document.body.appendChild(場); const root = createRoot(場);
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };
    const 描く = async () => { await act(async () => { root.render(React.createElement(MapScreen, { g, setG: (f) => { g = typeof f === 'function' ? f(g) : f; }, terrain: null, land: true, onSave: () => {}, saves: [], onTitle: () => {} })); }); await flush(); };
    const 文 = () => 場.textContent.replace(/\s+/g, ' ');
    const 釦 = (t) => [...場.querySelectorAll('button')].filter((b) => !b.disabled).find((b) => (b.textContent || '').includes(t));
    const 押す = async (el) => { for (const t of ['mousedown', 'mouseup', 'click']) await act(async () => { el.dispatchEvent(new dom.window.MouseEvent(t, { bubbles: true, clientX: 450, clientY: 300 })); }); await flush(); };
    let 問 = null;
    for (let i = 0; i < 30 && !問; i++) {
      await 描く();
      if (釦('正面から当たる')) { await 押す(釦('正面から当たる')); continue; }
      const m = 文().match(/（自軍）\s*([\d,]+)人・(\d+)隊/), n = m && 文().match(/今川家\s*([\d,]+)人・(\d+)隊/);
      if (m) 問 = [m, n].map((q) => (q ? [Number(q[1].replace(/,/g, '')), Number(q[2])] : [0, 0]));
    }
    確('合戦に入る前の問いが出る', !!問, 問 ? '' : 文().slice(0, 160)); if (!問) return;
    確('味方は、行き合った軍がみな並ぶ', Math.abs(問[0][0] - 前の兵[0]) <= 前の兵[0] * 0.03 && 問[0][1] >= 将の数[0], `問いの自軍 ${問[0][0]}人・${問[0][1]}隊／行き合った軍の合わせ ${前の兵[0]}人`);
    確('敵も、行き合った軍がみな並ぶ', Math.abs(問[1][0] - 前の兵[1]) <= 前の兵[1] * 0.03 && 問[1][1] >= 将の数[1], `問いの敵軍 ${問[1][0]}人・${問[1][1]}隊／行き合った軍の合わせ ${前の兵[1]}人`);
    const 長 = g.chronicle.length, 委 = 釦('諸将に委ねる'); 確('諸将に委ねられる', !!委); if (!委) return;
    await 押す(委);
    for (let i = 0; i < 9000 && /委ねている…/.test(場.textContent); i++) await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    await 描く();
    const 記 = g.chronicle.slice(長).map((x) => x.text); console.log(`    （戦の後の記：${記.slice(0, 6).join('／')}）`);
    確('戦国記に、街道での野戦として残る', 記.some((t) => /の間で.*の軍が行き合い、野戦となった。/.test(t)));
    確('行き合いの帳は片づき、退いた軍の急報も残らない', !(g.clashes || []).length && (g.危急 || []).every((q) => g.armies.some((a) => a.id === q.armyId)));
    const 残 = (L) => L.map((a) => g.armies.find((x) => x.id === a.id)).filter(Boolean), [勝, 負] = 望む === '勝つ' ? [甲, 乙] : [乙, 甲];
    確(`この形では${望む === '勝つ' ? '味方が勝つ。味方はみな残り、敵はみな退く' : '敵が勝つ。敵はみな残り、味方はみな退く'}`, 残(勝).length === 勝.length && 残(負).length === 0, `残る軍 ${[...残(甲), ...残(乙)].map((a) => `${a.id} ${a.men}人`).join('・')}`);
    確('損は、戦ったそれぞれの軍に返る', 残(勝).every((a) => a.men <= 前[a.id] && a.men > 0) && 残(勝).some((a) => a.men < 前[a.id]), 残(勝).map((a) => `${a.id} ${前[a.id]}→${a.men}`).join('・'));
    確('軍の兵の数は、自前の兵と将の手勢の合わせに等しい', 残(勝).every((a) => Math.abs(a.men - (a.local + a.gens.reduce((n, id) => n + ((g.generals.find((q) => q.id === id) || {}).retinue || 0), 0))) <= 1));
    /* 陣触れの軍は、着いた城の前で軍議に入る（戦役の帳の arrived）。そのほかの軍は、着いた軍の番に並ぶ */
    const 着陣 = (a) => (g.pendingArrivals || []).includes(a.id) || (g.campaigns || []).some((c) => c.target === a.at && c.arrived.includes(a.id));
    確('勝った側で着いた軍は、そのまま城攻めへ移る', 残(勝).filter((a) => a.path.length <= 1).every(着陣) && 残(勝).some(着陣), `着いた軍の番 ${(g.pendingArrivals || []).join('・') || 'なし'}・軍議 ${(g.campaigns || []).map((c) => c.arrived.join('・')).join('／') || 'なし'}`);
    if (望む !== '勝つ') 確('退いた軍は、陣触れの帳にも残らない', !(g.campaigns || []).some((c) => c.armies.some((id) => 負.some((a) => a.id === id))));
    await act(async () => { root.unmount(); });
  };
  /* 勝幡城を出た軍は、十日ではまだ行き合う所まで来ていない。四つの城の軍は、岩村城へ着いてから合流する */
  await 流す('ご指摘の局面（四つの城の軍は岩村城へ、今川は鳴海城へ）', [3, 1], () => 局面(700), '勝つ');
  await 流す('別々に出した二軍と同盟の加勢が、今川の二軍と行き合う', [3, 2], () => {
    const s = 盤(); s.relations[鍵('oda', 'saito')] = { trust: 80, state: '同盟' };
    置く(s, 'I1', 'imagawa', 'iwamura', 'narumi', 3000); 置く(s, 'I2', 'imagawa', 'iwamura', 'inuyama', 2600);
    置く(s, 'O1', 'oda', 'kiyosu', 'iwamura', 500); 置く(s, 'O2', 'oda', 'inuyama', 'iwamura', 400);
    置く(s, 'S1', 'saito', 'inabayama', 'iwamura', 300, { aid: 'oda', path: ['inabayama', 'inuyama', 'iwamura'] });
    return s;
  }, '敗れる');

  /* ================================================================ 八 */
  console.log('■ 八、風雲モード：主人公の上司の軍が行き合えば、盤が開く');
  {
    const s = 盤(); H.風雲を始める(s); s.風雲.知らせ = []; s.autoPlay = true;
    const 上司 = s.generals.find((q) => q.id === s.風雲.上司);
    確('主人公に上司がいる', !!上司, 上司 ? 上司.name : 'なし');
    /* 上司は、本隊ではなく後から加わる軍にいる（主な軍だけを見ていると見落とす形） */
    const 組む = (上司が行く) => {
      const t = structuredClone(s);
      置く(t, 'I1', 'imagawa', 'iwamura', 'narumi', 1500); 置く(t, 'O1', 'oda', 'kiyosu', 'iwamura', 1800); 置く(t, 'O2', 'oda', 'inuyama', 'iwamura', 600);
      const o2 = t.armies.find((a) => a.id === 'O2'), b = t.generals.find((q) => q.id === 上司.id);
      for (const a of t.armies) a.gens = a.gens.filter((id) => id !== 上司.id);
      if (上司が行く) { o2.gens = [上司.id]; b.at = null; o2.men = o2.local + b.retinue; }
      return advanceMonth(t);
    };
    let g = 組む(true);
    確('行き合いが画面に渡る', g.clashes.length === 1 && g.clashes[0].甲.includes('O2'), JSON.stringify(g.clashes));
    確('上司のいない行き合いは、これまでどおり画面に出さずに決める', 組む(false).clashes.length === 0);
    g.monthEvents = []; g.pendingArrivals = [];
    const 場 = document.createElement('div'); document.body.appendChild(場); const root = createRoot(場), 前 = errs.length;
    for (let i = 0; i < 12 && !/犬山城と岩村城の間/.test(場.textContent); i++) {
      await act(async () => { root.render(React.createElement(MapScreen, { g, setG: (f) => { g = typeof f === 'function' ? f(g) : f; }, terrain: null, land: true, onSave: () => {}, saves: [], onTitle: () => {} })); });
      await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    }
    const 文 = 場.textContent.replace(/\s+/g, ' ');
    確('合戦の盤が開く（総大将への問いは出ない）', /犬山城と岩村城の間/.test(文) && !/諸将に委ねる/.test(文) && g.clashes.length === 1, 文.slice(0, 120));
    await act(async () => { root.unmount(); });
    確('風雲の盤でも例外が出ない', errs.length === 前, errs[前] || '');
  }
  確('画面の例外が出ない', errs.length === 0, errs[0] || '');

  console.log(`\n════ 行き合い：咎 ${咎.length} 件`);
  console.log('エラー:', 咎.length ? 咎.join(' | ') : 'なし');
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('例外:', e && e.stack); console.log('エラー: 例外'); process.exit(1); });
