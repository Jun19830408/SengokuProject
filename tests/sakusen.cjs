/* 軍議の作戦（battle/sakusen.js・ui/GungiMado.jsx・ui/BattleScreen.jsx の布陣の欄）。

   遊ぶ人の申し出は「野戦では布陣すると同時に軍議として、いくつかの作戦が提示され、選択して、最初の動きはその作戦に従って部隊を
   動かすのもいいかなぁと思っています」、案への答えは「別動隊はいったんなしで提案のとおり進めてください」であった。次を検める。

     一、窓に並ぶのは 正面・待ち受け・包む・伏兵 の四つ。城攻め・筋書きの一戦では開かない。選べない作戦には訳が付く
     二、決める・やめる。伏兵は選んだ隊を選んだ所に隠し、やめれば元の所へ戻す。森の外へ動かせば、作戦をやめる
     三、はじめの動き。正面は並んで進む、待ち受けは席に着いて待つ、包むは片側の隊が外へ出て敵の横へ回る、伏兵は敵が寄るまで隠れて動かない。
         済めば印が外れ、委任の隊は采配に戻り、手ずからの隊はその場で次の下知を待つ。正面と、三隊までの小さな軍では、委任の総大将の隊も
         列に残って戦い、兵が半ばを割れば後ろへ下がる（寄せ手が待つあいだに敵のほうから来たときは、下がって構える）。寄せ手が伏兵を選んで敵が来なければ、伏せた隊も
         木立を出て、そろって寄せる。敵が隠れ場を遠く素通りして本隊に当たれば、伏せた隊はその後ろへ出る
     四、途中で指図した隊は、その場で指図に従う。ほかの隊は作戦を続ける。伏せた隊も、行き先を指図すれば、木立を出て歩き出す
     五、敵の総大将も四つから選ぶ。知略の低い将は正面が多い。柵を結った側は選ばない。どちらの側も、選べない作戦は選ばない
     六、布陣の欄の窓で選べる。隊と回る側と隠れる所を変えられ、合戦を始めれば作戦が動き、敵の作戦は画面に出ない。決めずに始めれば、
         どの隊も委任のままのときだけ、味方の総大将が伏兵のほかから選ぶ

   値はすべて仮。見本の元は tests/ba/ */
const path = require('path'), fs = require('fs'), esbuild = require('esbuild'), { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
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
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 960; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 960, height: 600, right: 960, bottom: 600 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 200));

const ROOT = path.join(__dirname, '..'), entry = path.join(ROOT, 'build', 'sakusen-entry.js'), out = path.join(ROOT, 'build', 'sakusen.cjs');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry, 'export { default as React } from "react";\nexport { act } from "react";\nexport { createRoot } from "react-dom/client";\nexport * from "../src/battle/jitsu/michiba.js";\nexport * from "../src/battle/field.js";\nexport * from "../src/battle/corps.js";\n'
  + 'export * from "../src/battle/sakusen.js";\nexport { createBattle, stepBattle } from "../src/battle/engine.js";\nexport { setBattleMap } from "../src/battle/castleMap.js";\nexport { BattleScreen } from "../src/ui/BattleScreen.jsx";\n');
esbuild.buildSync({ entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', outfile: out, loader: { '.jsx': 'jsx', '.json': 'json' }, logLevel: 'error' });
const A = require(out), { React, act, createRoot } = A;

const 咎 = [], 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 7; const 播く = (v) => { 種 = v; }; const 賽 = () => { 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Math.random = 賽; dom.window.Math.random = 賽;
const 隔 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* 両軍を、街道の両の口に並べる（総大将は後ろの段の真ん中、ほかは前の段。ui/MapScreen.jsx と同じ考え） */
const 将 = (i, 主, 知) => ({ id: `g${i}`, name: `将${i}`, lead: 62, valor: 60, wit: 知, gov: 55, retinue: 400, retTrain: 70, unity: 60, lord: !!主 });
function 並べる(名, 側 = '受', { 隊P = 3, 隊E = 3, 兵 = 1500, 知P = 55, 知E = 55, 播 = 5 } = {}) {
  播く(播); A.setBattleMap(null); A.筋書きを解く();
  const 場 = A.街道の野を組む(JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', 名 + '.json'), 'utf8')), 兵 * (隊P + 隊E), 隊P + 隊E), s = A.fieldScale(), 間 = Math.round(175 * s), 段厚 = Math.round(78 * s), P寄 = 側 === '寄';
  const 陣 = A.街道の陣を決める(場, true, 間, 段厚, { 寄: P寄 ? 隊P : 隊E, 受: P寄 ? 隊E : 隊P }), W = A.FIELD.w, H = A.FIELD.h, 横 = 陣.面 === 'E' || 陣.面 === 'W', 遠側 = 陣.面 === 'E' || 陣.面 === 'S', 長 = 横 ? W : H, 締 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const 組 = (side, 寄か, n, 知) => Array.from({ length: n }, (_, i) => {
    const 帯 = 陣.帯[寄か ? '寄' : '受'], 奥 = i ? 0 : 段厚, 席 = i ? i - 1 - (n - 2) / 2 : 0, 遠 = 寄か === 遠側, near = Math.max(0.14, 帯.前 || 0), 軸 = 遠 ? 長 * (1 - near) + 奥 : 長 * near - 奥, t = 帯.中 + 席 * 間 * (横 ? 0.66 : 1);
    const x = 横 ? 締(軸, 40, W - 40) : 締(t, 40, W - 40), y = 横 ? 締(t, 40, H - 40) : 締(軸, 40, H - 40), f = 横 ? (遠 ? Math.PI : 0) : (遠 ? -Math.PI / 2 : Math.PI / 2);
    return A.makeCorps(side, 将((side === 'P' ? 0 : 100) + i, i === 0, 知), 400, 兵 - 400, 75, 75, x, y, f, side === 'P' ? '#2F5D8C' : '#B0483C');
  });
  const P = 組('P', P寄, 隊P, 知P), E = 組('E', !P寄, 隊E, 知E);
  for (const ls of [P, E]) { for (const c of ls) A.陸に置く(c, c.x, c.y, (x, y) => x > 30 && y > 30 && x < W - 30 && y < H - 30); A.盤に収める(ls); }
  for (const c of [...P, ...E]) c.auto = true;
  const b = A.createBattle(P, E, P寄 ? 'P' : 'E'); b.mode = 'field'; b.face = 陣.面; b.myFar = P寄; b.weather = '晴'; b.dusk = 1e9; return { b, P, E, s };
}
/* 据 … 渡した隊を、一刻みごとに元の所へ戻す（攻めて来ない敵を作る。敵の側はいつも采配が動かすので、命を替えるだけでは止まらない） */
const 回す = (b, 秒, 止 = null, 据 = []) => { b.phase = 'fight'; const 終 = b.t + 秒, 元 = 据.map((c) => [c, c.x, c.y]);
  while (b.t < 終 && !b.result) { A.stepBattle(b, 0.25); for (const [c, x, y] of 元) { c.x = x; c.y = y; c.order = '待機'; c.wp = null; } if (止 && 止()) return true; } return false; };
const 平地を探す = (x, y) => { for (let r = 0; r < 1200; r += 20) for (let k = 0; k < 24; k++) { const p = { x: x + r * Math.cos(k * 0.2618), y: y + r * Math.sin(k * 0.2618) }; if (['plain', 'ta', 'road'].includes(A.terrainAt(p.x, p.y))) return p; } return { x, y }; };
const 近い = (敵, c) => Math.min(...敵.filter((e) => !e.dead && !e.destroyed && !e.routed).map((e) => 隔(e, c)));
const 軸 = (P, E) => { const 中 = (cs) => ({ x: cs.reduce((a, c) => a + c.x, 0) / cs.length, y: cs.reduce((a, c) => a + c.y, 0) / cs.length }), O = 中(P), T = 中(E), L = 隔(O, T); return { ux: (T.x - O.x) / L, uy: (T.y - O.y) / L, L }; };

(async () => {
  console.log('── 一　窓に並ぶ作戦');
  {
    const { b } = 並べる('futamata--inui'), 表 = A.選べる作戦(b, 'P');
    確('正面・待ち受け・包む・伏兵の四つだけが並ぶ', 表.map((r) => r.鍵).join('・') === '正面・待ち受け・包む・伏兵' && A.作戦の並び.length === 4, 表.map((r) => `${r.鍵}${r.可 ? '○' : '×'}`).join(' '));
    確('この野では、四つとも選べる', 表.every((r) => r.可 && r.訳 === null));
    確('どの作戦にも、名・説明・弱みがある', A.作戦の並び.every((k) => A.作戦の表[k].名 && A.作戦の表[k].説 && A.作戦の表[k].弱み));
    const 無 = 並べる('maebashi--fukaya', '寄').b, 待 = A.選べる作戦(無, 'P').find((r) => r.鍵 === '待ち受け');
    確('自陣の側に丘・川・橋の無い野では、待ち受けを選べず、訳が付く', !待.可 && /丘・川・橋がない/.test(待.訳), 待.訳);
    const 二 = A.選べる作戦(並べる('futamata--inui', '受', { 隊P: 2 }).b, 'P'), 一 = A.選べる作戦(並べる('futamata--inui', '受', { 隊P: 1 }).b, 'P'), 引 = (表, k) => 表.find((r) => r.鍵 === k);
    確('包むは三隊から、伏兵は二隊から', !引(二, '包む').可 && 引(二, '伏兵').可 && !引(一, '伏兵').可 && 引(一, '正面').可, `${引(二, '包む').訳}／${引(一, '伏兵').訳}`);
    b.map = {}; const 城 = A.選べる作戦(b, 'P').length; b.map = null; b.筋書き = { 名: '関ヶ原' }; const 筋 = A.選べる作戦(b, 'P').length; b.筋書き = null;
    確('城攻めと筋書きの一戦では開かない', 城 === 0 && 筋 === 0);
  }

  console.log('── 二　決める・やめる');
  {
    const { b, P } = 並べる('futamata--inui'), 元 = P.map((c) => [c.x, c.y]), 場 = A.伏せ場ら(b, 'P');
    確('隠れる所は六つまでで、どれも森・林・村の内にある', 場.length >= 2 && 場.length <= 6 && 場.every((p) => ['forest', 'yamamori', 'wood', 'village'].includes(A.terrainAt(p.x, p.y))), 場.map((p) => p.種).join('・'));
    const 策 = A.作戦を決める(b, 'P', '伏兵', { 隊: 'g2', 所: 場[1] }), c = P.find((x) => x.id === 'g2');
    確('選んだ隊が、選んだ所に隠れる', !!策 && 策.隊 === 'g2' && 隔(策.所, 場[1]) < 1 && 隔(c, 場[1]) < 1 && c.ambush && !c.revealed);
    確('総大将は、隠す隊に並ばない', !A.伏せる隊ら(b, 'P').some((x) => x.gen.lord) && A.伏せる隊ら(b, 'P').length === 2);
    A.作戦を決める(b, 'P', '伏兵', { 隊: 'g1', 所: 場[1] });
    確('隊を替えると、前の隊は元の所へ戻る', 隔(c, { x: 元[2][0], y: 元[2][1] }) < 2 && !c.ambush && P[1].ambush && b.作戦.P.隊 === 'g1');
    A.作戦を決める(b, 'P', '正面');
    確('別の作戦に替えると、隠した隊は元の所へ戻る', P.every((x, i) => 隔(x, { x: 元[i][0], y: 元[i][1] }) < 2 && !x.ambush) && b.作戦.P.鍵 === '正面');
    A.作戦をやめる(b, 'P');
    確('やめれば、作戦なし', !b.作戦.P);
    A.作戦を決める(b, 'P', '伏兵', { 隊: 'g1' }); { const 野 = 平地を探す(元[1][0], 元[1][1]); P[1].x = 野.x; P[1].y = 野.y; }
    確('隠した隊を森の外へ動かせば、伏兵の作戦はやめになる', A.伏兵を動かした(b, 'P', P[1]) === true && !b.作戦.P && !P[1].ambush);
    const 無 = 並べる('maebashi--fukaya', '寄').b;
    確('選べない作戦は決められない', A.作戦を決める(無, 'P', '待ち受け') === null && !(無.作戦 && 無.作戦.P));
  }

  console.log('── 三　はじめの動き');
  {
    const { b, P, E } = 並べる('sakurao--kuragake', '寄'); A.作戦を決める(b, 'P', '正面'); A.作戦を決める(b, 'E', '正面');
    const 元 = P.map((c) => ({ x: c.x, y: c.y })), { ux, uy } = 軸(P, E), 進 = (c, i) => (c.x - 元[i].x) * ux + (c.y - 元[i].y) * uy;
    回す(b, 30); const v = P.map(進);
    確('正面：三十秒で全軍が前へ出て、作戦の印がある', v.every((x) => x > 120) && P.every((c) => c.作戦中), v.map(Math.round).join('・') + '歩');
    確('正面：足並みがそろう（いちばん先と後の差が三百歩まで）', Math.max(...v) - Math.min(...v) < 300 * Math.max(1, A.fieldScale() / 3.3), `差 ${Math.round(Math.max(...v) - Math.min(...v))}歩`);
    const 済 = 回す(b, 160, () => P.every((c) => !c.作戦中)), 近 = Math.min(...P.flatMap((c) => E.map((e) => 隔(c, e))));
    確('正面：敵が近づけば印が外れ、委任の隊は采配に戻る', 済 && b.作戦.P.済, `${Math.round(b.t)}秒・敵まで${Math.round(近)}歩`);
    const 列 = P[0].前に立つ && E[0].前に立つ, 命 = P.map((c) => c.order); 回す(b, 20); const 後れ = 近い(E, P[0]), 他 = Math.min(近い(E, P[1]), 近い(E, P[2]));
    確('正面：総大将の隊も後ろへ下がらず、列に残って戦う（両軍とも）', !!列 && 後れ < 他 + 260 * Math.max(1, A.fieldScale() / 3.3) && !b.log.some((l) => /本陣の守りへ引き返す/.test(l.text)), `二十秒あと、敵まで総大将 ${Math.round(後れ)}歩・ほかの隊 ${Math.round(他)}歩`);
    回す(b, 20); 確('正面：そのあとは、隊ごとの戦いになる', P.some((c) => c.squads.some((q) => q.engaged)) || E.some((c) => c.squads.some((q) => q.engaged)), 命.join('・') + '→' + P.map((c) => c.order).join('・'));
    P[0].前に立つ = true; for (const q of P[0].squads) q.men *= 0.3; 回す(b, 2); 確('総大将の隊の兵が半ばを割れば、常のとおり後ろへ下がる', !P[0].前に立つ);
  }
  {
    const { b, P, E } = 並べる('futamata--inui'); for (const c of P) c.auto = false; const 策 = A.作戦を決める(b, 'P', '待ち受け');
    回す(b, 90, null, E); const 遠 = P.map((c) => Math.round(隔(c, 策.席[c.id])));
    確('待ち受け：席に着いて、待機する', 遠.every((d) => d < 90) && P.every((c) => c.作戦中 && c.order === '待機'), `${策.待.種}・席まで ${遠.join('・')}歩`);
    確('待ち受け：待つ所は、丘・川・橋のどれか', ['丘', '川', '橋'].includes(策.待.種));
    const 済 = 回す(b, 60, () => P.every((c) => !c.作戦中), E); 確('待ち受け：敵が来なければ、受け手は百三十秒で、はじめの動きを終える', 済 && b.t >= A.待つ限り && b.t < A.待つ限り + 8, `${Math.round(b.t)}秒`);
    回す(b, 10, null, E); 確('手ずからの隊は、はじめの動きのあと、その場で次の下知を待つ', P.every((c) => c.order === '待機' && !c.wp));
  }
  {
    const 立 = (鍵, 隊P, { 自, 側 = '受', 敵, 手離れ = 0 } = {}) => { const { b, P } = 並べる('futamata--inui', 側, { 隊P }); if (自) P[0].auto = false; A.作戦を決める(b, 'P', 鍵); if (敵) A.作戦を決める(b, 'E', 敵);
      if (手離れ) { 回す(b, 3); for (const c of P.slice(-手離れ)) { c.auto = false; A.issueOrder(b, c, { order: '待機', tx: c.x, ty: c.y }); } }
      const 済 = 回す(b, 400, () => P.every((c) => !c.作戦中)); return { 済, 立: !!P[0].前に立つ, 転: b.作戦.P.転 || null }; };
    const 書 = (r) => (r.立 ? '残る' : '下がる'), 包三 = 立('包む', 3), 包五 = 立('包む', 5), 待三 = 立('待ち受け', 3, { 敵: '正面' }), 待五 = 立('待ち受け', 5, { 敵: '正面' }), 寄待 = 立('待ち受け', 3, { 側: '寄', 敵: '正面' }), 寄転 = 立('待ち受け', 3, { 側: '寄', 敵: '待ち受け' }), 手 = 立('正面', 3, { 自: true });
    確('包む：正面に残る隊が総大将のほかに一隊だけなら、総大将の隊も列に残り、二隊で受け止める。ほかに二隊いれば、常のとおり後ろに構える', 包三.済 && 包三.立 && 包五.済 && !包五.立, `三隊 ${書(包三)}・五隊 ${書(包五)}`);
    確('待ち受け：受け手の三隊の軍では、総大将の隊も列に残る。五隊なら、常のとおり後ろに構える', 待三.済 && 待三.立 && 待五.済 && !待五.立, `三隊 ${書(待三)}・五隊 ${書(待五)}`);
    確('待ち受け：寄せ手が待つあいだに敵のほうから来れば、総大将は後ろに構える。待ちきれずに寄せるときは、列に残る', 寄待.済 && !寄待.転 && !寄待.立 && 寄転.済 && 寄転.転 === '正面' && 寄転.立, `敵が来た ${書(寄待)}・こちらから寄せた ${書(寄転)}`);
    確('手ずからの総大将の隊には、この決まりを掛けない', 手.済 && !手.立);
    const 離 = 立('待ち受け', 5, { 敵: '正面', 手離れ: 3 }), 伏四 = 立('伏兵', 4, { 敵: '正面' }), 伏五 = 立('伏兵', 5, { 敵: '正面' });
    確('五隊の軍で三隊を手ずから動かしても、小さな軍とはみなさず、総大将は後ろに構える', 離.済 && !離.立, 書(離));
    確('伏兵：受け止める隊が総大将のほかに二隊まで（四隊の軍）なら、総大将も列に残る。五隊なら後ろに構える', 伏四.済 && 伏四.立 && 伏五.済 && !伏五.立, `四隊 ${書(伏四)}・五隊 ${書(伏五)}`);
  }
  {
    /* 寄せ手が七十五秒待ってから寄せて来ると、着く刻が受け手の限り（百三十秒）と重なる。はじめは、敵を五百歩先に見ながら持ち場を解いていた */
    const { b, P, E } = 並べる('futamata--inui'); A.作戦を決める(b, 'P', '待ち受け'); A.作戦を決める(b, 'E', '待ち受け') || A.作戦を決める(b, 'E', '伏兵');
    const 済 = 回す(b, 440, () => P.every((c) => !c.作戦中)), 近 = Math.min(...P.map((c) => 近い(E, c)));
    確('待ち受け：限りが過ぎても、敵が寄せて来る最中なら、持ち場で受ける', 済 && b.t > A.待つ限り && b.t < A.待つ限り + A.待つ延べ + 2 && 近 < A.引き付け * 1.2 * 1.1, `敵は${b.作戦.E.鍵}・${Math.round(b.t)}秒で放す・敵まで${Math.round(近)}歩`);
  }
  {
    const { b, P, E } = 並べる('sakurao--kuragake', '受');
    for (const 外 of [1, -1]) 確(`包む：${外 > 0 ? '右' : '左'}を選べば、その側の隊が一つ外へ出る（総大将ではない）`, A.外へ出る隊ら(b, 'P', 外).length === 1 && !A.外へ出る隊ら(b, 'P', 外)[0].gen.lord);
    確('包む：左右で、出る隊が違う', A.外へ出る隊ら(b, 'P', 1)[0] !== A.外へ出る隊ら(b, 'P', -1)[0]);
    const 策 = A.作戦を決める(b, 'P', '包む', { 外: 1 }), 翼 = A.外へ出る隊ら(b, 'P', 1)[0], 正 = P.filter((c) => c !== 翼), 元 = new Map(P.map((c) => [c, { x: c.x, y: c.y }])), { ux, uy } = 軸(P, E);
    回す(b, 50, null, E); const 出 = (c) => (c.y - 元.get(c).y) * ux - (c.x - 元.get(c).x) * uy;
    確('包む：五十秒で外の隊は右へ出て、正面の隊は受け止めるために待つ', 出(翼) > 150 && 正.every((c) => 隔(c, 元.get(c)) < 60), `外の隊 右へ${Math.round(出(翼))}歩・正面の隊 ${正.map((c) => Math.round(隔(c, 元.get(c)))).join('・')}歩`);
    const 着 = 回す(b, 200, () => 策.段 >= 2, E), 的 = E.reduce((m, e) => (隔(e, 翼) < 隔(m, 翼) ? e : m)), 角 = Math.abs(((翼.x - 的.x) * -ux + (翼.y - 的.y) * -uy) / 隔(翼, 的));
    確('包む：外の隊は、敵の横へ回ってから攻めかかる', 着 && 角 < 0.9, `${Math.round(b.t)}秒・正面からの外れ ${Math.round(Math.acos(Math.min(1, 角)) * 57.3)}度`);
  }
  {
    const { b, P, E } = 並べる('futamata--inui'); const 策 = A.作戦を決める(b, 'P', '伏兵', { 隊: 'g1' }), 伏 = P[1], 所 = { x: 伏.x, y: 伏.y }; A.作戦を決める(b, 'E', '正面');
    let 早 = false; const 出た = 回す(b, 240, () => { const 近 = Math.min(...E.map((e) => 隔(e, 伏))), 噛 = P.some((c) => c !== 伏 && c.squads.some((q) => q.engaged)); if (策.出 == null && 隔(伏, 所) > 12) 早 = true; return 策.出 != null; });
    確('伏兵：敵が寄るまで、隠れて動かない', 出た && !早, `${Math.round(b.t)}秒で飛び出す・敵まで${Math.round(Math.min(...E.map((e) => 隔(e, 伏))))}歩`);
    回す(b, 40); 確('伏兵：飛び出したあと、敵に姿を見せて攻めかかる', 伏.revealed && !伏.作戦中 && 伏.order !== '待機' && 隔(伏, 所) > 40, `${伏.order}・動いた${Math.round(隔(伏, 所))}歩`);
    確('伏兵：不意を突かれた敵は、士気を削られる', 伏.feats.includes('伏兵成功') && b.log.some((l) => /伏兵が.*隊に現れた/.test(l.text)));
  }
  {
    /* 寄せ手の伏兵。敵は動かない（毎刻み、元の所へ戻す） */
    const { b, P, E } = 並べる('futamata--inui', '寄', { 兵: 1000 }), 場 = A.伏せ場ら(b, 'P'), 策 = A.作戦を決める(b, 'P', '伏兵', { 隊: 'g1', 所: 場[0] }), 伏 = P[1];
    回す(b, A.寄せ手の待つ限り - 3, null, E); const 前 = 伏.ambush && !伏.revealed && 隔(伏, 策.所) < 12; const 元 = P.map((c) => ({ x: c.x, y: c.y })), { ux, uy } = 軸(P, E);
    回す(b, 45, null, E); const 進 = P.map((c, i) => (c.x - 元[i].x) * ux + (c.y - 元[i].y) * uy);
    確('伏兵：待っても敵が来なければ、寄せ手は、伏せた隊も木立を出て、そろって寄せる', 前 && 伏.revealed && 進.every((v) => v > 150), 進.map(Math.round).join('・') + '歩');
  }
  {
    /* 受け手の伏兵。待ちきっても、伏せた隊は森で待ち続ける。敵が隠れ場を遠く素通りして本隊に当たれば、その後ろへ出る */
    const { b, P, E } = 並べる('futamata--inui', '受', { 兵: 1000 }), 策 = A.作戦を決める(b, 'P', '伏兵', { 隊: 'g1' }), 伏 = P[1], 所 = { x: 伏.x, y: 伏.y };
    回す(b, A.待つ限り + 6, null, E); 確('伏兵：受け手の伏せた隊は、待ちきっても森で待ち続ける', 伏.ambush && !伏.revealed && 伏.作戦中 && !策.済 && 隔(伏, 所) < 12 && P.filter((c) => c !== 伏).every((c) => !c.作戦中));
    const 的 = P.filter((c) => c !== 伏).sort((p, q) => 隔(q, 伏) - 隔(p, 伏))[0], 敵 = E[1], a = Math.atan2(的.y - 伏.y, 的.x - 伏.x); 敵.x = 的.x + Math.cos(a) * 60; 敵.y = 的.y + Math.sin(a) * 60; A.placeSquads(敵, true);
    const 遠 = 隔(敵, 伏), 他 = E.filter((c) => c !== 敵); const 出 = 回す(b, 40, () => 策.出 != null, 他); 回す(b, 6, null, 他);
    確('伏兵：敵が遠く素通りして本隊に当たれば、伏せた隊はその後ろへ出る', 出 && 伏.revealed && 隔(伏, 所) > 60, `敵まで${Math.round(遠)}歩・動いた${Math.round(隔(伏, 所))}歩`);
  }

  console.log('── 四　途中の指図');
  {
    const { b, P } = 並べる('sakurao--kuragake', '寄'); A.作戦を決める(b, 'P', '正面'); 回す(b, 12);
    const c = P[1], 先 = { x: c.x - 200, y: c.y }; A.issueOrder(b, c, { order: '移動', tx: 先.x, ty: 先.y });
    確('指図した隊は、その場で作戦から外れる', !c.作戦中 && !c.auto === true && P.filter((x) => x !== c).every((x) => x.作戦中));
    const 前 = 隔(c, 先); 回す(b, 12);
    { /* 伏せた隊への指図。もとは、敵が百五十歩まで来ないかぎり、下知を受けても足が出なかった */
      const q = 並べる('futamata--inui', '受', { 兵: 1000 }), 伏 = q.P[1]; A.作戦を決める(q.b, 'P', '伏兵', { 隊: 'g1' }); 回す(q.b, 4, null, q.E); const 元 = { x: 伏.x, y: 伏.y };
      A.issueOrder(q.b, 伏, { order: '待機', tx: 伏.x, ty: 伏.y }); const 残 = 伏.ambush && !伏.revealed; const 野 = 平地を探す(伏.x + 160, 伏.y); A.issueOrder(q.b, 伏, { order: '移動', tx: 野.x, ty: 野.y }); 回す(q.b, 10, null, q.E);
      確('伏せた隊は、待てと言えば伏せたまま、行き先を指図すれば木立を出て歩き出す', 残 && 伏.revealed && 隔(伏, 元) > 60 && !伏.作戦中, `${Math.round(隔(伏, 元))}歩`); }
    確('指図した所へ向かい、ほかの隊は作戦を続ける', 隔(c, 先) < 前 - 20 && P.filter((x) => x !== c).every((x) => x.作戦中 || b.作戦.P.済), `${Math.round(前)}→${Math.round(隔(c, 先))}歩`);
  }

  console.log('── 五　敵の選び方');
  {
    const 数える = (知, 側) => { const 数 = {}; const { b } = 並べる('futamata--inui', 側, { 知E: 知 }); for (let i = 0; i < 300; i++) { A.作戦をやめる(b, 'E'); const 策 = A.作戦を選ばせる(b, 'E'); const k = 策 ? 策.鍵 : '無'; 数[k] = (数[k] || 0) + 1; } A.作戦をやめる(b, 'E'); return 数; };
    const 低 = 数える(20, '寄'), 高 = 数える(90, '寄'), 書 = (o) => A.作戦の並び.map((k) => `${k}${o[k] || 0}`).join('・');
    確('敵も四つから選ぶ', A.作戦の並び.every((k) => 高[k] > 0) && !高.無, 書(高));
    確('知略の低い総大将は、正面から押すことが多い', 低.正面 > 高.正面 * 1.5, `知略二十 ${書(低)}／九十 ${書(高)}`);
    const { b } = 並べる('maebashi--fukaya', '受'); let 誤 = 0; for (let i = 0; i < 200; i++) { A.作戦をやめる(b, 'E'); const 策 = A.作戦を選ばせる(b, 'E'); if (策 && 策.鍵 === '待ち受け') 誤++; } 確('選べない作戦は選ばない', 誤 === 0);
    A.作戦をやめる(b, 'E'); b.柵 = [{ side: 'E', 破れ: false }]; 確('柵を結った側は、作戦を選ばず、柵の後ろで待つ', A.作戦を選ばせる(b, 'E') === null); b.柵 = [];
    const 決 = A.作戦を選ばせる(b, 'E'); 確('一度決めれば、選び直さない', !!決 && A.作戦を選ばせる(b, 'E') === null && b.作戦.E === 決);
  }

  console.log('── 六　布陣の欄の窓');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
    const 欄 = () => (document.querySelector('.bpanel') || document.body).textContent.replace(/\s+/g, ' '), 釦 = (re) => [...document.querySelectorAll('button')].find((x) => re.test((x.textContent || '').replace(/\s+/g, ' ')));
    const 押 = async (el) => { await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush(); };
    const { b, P } = 並べる('futamata--inui'); b.phase = 'deploy';
    const ctx = { b, pName: '織田家', eName: '武田家', pColor: '#2F5D8C', eColor: '#B0483C', place: '二俣城', mode: 'field' }, root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(A.BattleScreen, { ctx, land: true, onEnd: () => {} })); }); await flush();
    確('布陣の欄に、軍議の窓が出る', /どの作戦で始めますか/.test(欄()) && A.作戦の並び.every((k) => 欄().includes(A.作戦の表[k].名)), 欄().slice(0, 60));
    確('別動隊は並ばない', !/別動隊/.test(欄()));
    確('敵も作戦を決めている。画面には出さない', !!(b.作戦 && b.作戦.E) && !/敵の作戦/.test(document.body.textContent));
    await 押(釦(/伏兵を置く/)); 確('選べば、弱みと、隠す隊の釦が出る', /弱み：/.test(欄()) && /隠す隊/.test(欄()) && !!釦(/^将1$/) && !!釦(/^将2$/) && !!b.作戦の絵 && b.作戦の絵.輪.length > 1);
    const 前 = b.作戦.P.隊, 別 = 前 === 'g1' ? '2' : '1'; await 押(釦(new RegExp(`^将${別}$`))); 確('隠す隊を替えられる', b.作戦.P.隊 === `g${別}` && P.find((c) => c.id === `g${別}`).ambush && !P.find((c) => c.id === 前).ambush);
    await 押(釦(/片側から包む/)); const 外 = b.作戦.P.外; await 押(釦(外 > 0 ? /^左から$/ : /^右から$/)); 確('包むは、回る側を替えられる', b.作戦.P.鍵 === '包む' && b.作戦.P.外 === -外 && P.every((c) => !c.ambush));
    await 押(釦(/片側から包む/)); 確('同じ作戦をもう一度押せば、作戦なしに戻る', !b.作戦.P);
    await 押(釦(/正面から押す/)); await 押(釦(/^布陣を直す$/)); 確('窓を畳めば、決めた作戦の名が残る', !/どの作戦で始めますか/.test(欄()) && /作戦：正面から押す/.test(欄()));
    await 押(釦(/^合戦開始$/)); 確('合戦を始めれば、決めた作戦が記に残る', b.phase === 'fight' && b.log.some((l) => /軍議で「正面から押す」と決めた/.test(l.text)));
    await act(async () => { for (let i = 0; i < 40; i++) A.stepBattle(b, 0.25); }); await flush(); 確('始まると、作戦の隊が動き出す', P.some((c) => c.作戦中) && b.作戦.P.始 != null);
    await act(async () => { root.unmount(); }); await flush();
    /* 決めずに始める：どの隊も委任のままなら、味方の総大将が選ぶ。委任を外した隊が一つでもあれば、選ばせない */
    for (const 自 of [false, true]) {
      const { b: b2, P: P2 } = 並べる('futamata--inui'); b2.phase = 'deploy'; if (自) P2[1].auto = false;
      const r2 = createRoot(document.getElementById('r')); await act(async () => { r2.render(React.createElement(A.BattleScreen, { ctx: { ...ctx, b: b2 }, land: true, onEnd: () => {} })); }); await flush();
      await 押(釦(/^合戦開始$/)); const 策 = b2.作戦 && b2.作戦.P, 記 = b2.log.map((l) => l.text).join(' ');
      if (自) 確('決めずに始めても、委任を外した隊があれば、作戦は付かない', b2.phase === 'fight' && !策 && !/に任せた/.test(記));
      else 確('決めずに始めれば、味方の総大将が選び、記に残る', b2.phase === 'fight' && !!策 && 策.鍵 !== '伏兵' && 記.includes(`作戦は将0に任せた。「${A.作戦の表[策.鍵].名}」と決まった。`), 記.slice(0, 80));
      await act(async () => { r2.unmount(); }); await flush();
    }
    const 選んだ = new Set(); let 伏せ = 0, 種 = 11; const 乱 = () => (種 = (種 * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 60; i++) { const { b: b3, P: P3 } = 並べる('futamata--inui'); const 策 = A.任せて始める(b3, 'P', 乱); if (策) 選んだ.add(策.鍵); if (P3.some((c) => c.ambush)) 伏せ++; }
    確('任された総大将は、置いた隊を動かす伏兵は選ばない', 選んだ.size >= 2 && !選んだ.has('伏兵') && 伏せ === 0, [...選んだ].join('・'));
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) { console.log('\n咎めの書き出し:', 拾う.slice(0, 3)); 咎.push('画面の誤り'); }
  console.log(咎.length ? `エラー: ${咎.join('、')}` : 'エラー: なし');
  process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('エラー: 試しが途中で止まった', e && e.stack); process.exit(1); });
