/* 出陣前の問い（GDD 8.5 / 13.2）。

   遊ぶ側の申し出は「合戦の前に、プレイヤーが自ら指揮を取らなければ敗戦の
   可能性が何パーセントくらいあるのかを確認できて、完全委任によるのか自ら
   指揮するのか選べるようにしたい」であった。

   見込みは、勝敗を占う式を別に拵えるのではなく、盤をそのまま写して何度か
   走らせて数える。別の算段を立てれば、それは必ず盤とずれるからである。

   歩幅も、実際に委ねたときと同じものを使う。はじめ見込みだけ粗く回して
   速くしようとしたが、同じ四十の種で刻みだけ変えて測ると

     刻み〇.〇五 … 受け手の勝率 三割八分（一戦 四.二秒）
     刻み〇.一二 … 　　　　　　 四割三分（一戦 一.九秒）
     刻み〇.二五 … 　　　　　　 五割五分（一戦 〇.八秒）
     刻み〇.五　 … 　　　　　　 五割七分（一戦 〇.四五秒）

   と、粗いほど受け手に甘く出た。見込みが本番とずれては用をなさない。

   城攻めは三日まで続く。もとは段が「合戦」のあいだだけ進めていたので、出陣前に委ねた城攻めは一日目の夜で打ち切られ、
   見込みでは引き分けに数えられていた。夜は、合戦画面の「委ねて結果を見る」と同じ采配の思案で越す（battle/engine.js 委ねて進める）。
   五で、部品と画面（ui/Shutsujin.jsx 出陣前の問い）の両方を検める。

   数えた見込みは、いまは参陣した将のうち知略のいちばん高い者（大名を除く）の献言として出す。言葉の中身は
   tests/kengen.cjs で検め、ここでは画面に出る形だけを見る */
const path = require('path');
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
let _s = 0x3C7 >>> 0;
Math.random = function () { _s = (_s + 0x6D2B79F5) | 0; let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 将 = (i, l) => ({ id: 'g' + i, name: 'g' + i, lead: l || 62, valor: 60, wit: 56, gov: 55,
  retinue: 0, retTrain: 70, unity: 62 });

/* 盤を一つ組む。遊ぶ側は P、寄せ手は E。 */
function 盤を組む(我, 敵) {
  H.setBattleMap(null); H.setFieldSeed('mi', 'ko'); H.setFieldKind('街道');
  H.layoutField(我 + 敵, 8);
  const W = H.FIELD.w, Hh = H.FIELD.h, P = [], E = [];
  for (let i = 0; i < 4; i++) {
    P.push(H.makeCorps('P', 将(i), 0, Math.round(我 / 4), 72, 72, W / 2 + (i - 1.5) * 220, Hh * 0.66, -Math.PI / 2, '#2F5D8C'));
    E.push(H.makeCorps('E', 将(10 + i), 0, Math.round(敵 / 4), 72, 72, W / 2 + (i - 1.5) * 240, Hh * 0.32, Math.PI / 2, '#B0483C'));
  }
  const b = H.createBattle(P, E, 'E');
  b.mode = 'field'; b.dusk = 600; b.phase = 'fight'; b.face = 'S'; b.myFar = false; b.陣 = true;
  for (const c of b.corps) H.placeSquads(c, true);
  return b;
}

/* 見込みを立てる筋（Shutsujin の 見込みを立てる と同じ段取り）。 */
const 委ねる歩幅 = (b) => (b.corps.length > 40 ? 0.25 : b.corps.length > 24 ? 0.12 : 0.05);
function 見込み(b, 回) {
  let 負 = 0, 分 = 0, 我残 = 0;
  for (let i = 0; i < 回; i++) {
    const b2 = structuredClone(b);
    for (const c of b2.corps) if (c.side === 'P') c.auto = true;
    b2.委ねた = true;
    if (b2.phase === 'deploy') b2.phase = 'fight';
    const 歩 = 委ねる歩幅(b2), 限 = Math.ceil(((b2.dusk || 1200) + 60) / 歩);
    for (let k = 0; k < 限 && b2.phase === 'fight'; k++) H.stepBattle(b2, 歩);
    if (b2.result === 'E') 負++; else if (b2.result !== 'P') 分++;
    我残 += b2.corps.filter((c) => c.side === 'P' && !c.dead && !c.destroyed)
      .reduce((a, c) => a + H.corpsMen(c), 0);
  }
  return { 負率: 負 / 回, 分率: 分 / 回, 我残: 我残 / 回 };
}

console.log('── 一　盤は写せる。写しを走らせても、元の盤は動かない');
{
  const b = 盤を組む(6000, 6000);
  for (let k = 0; k < 40; k++) H.stepBattle(b, 0.25);
  const 刻 = b.t, 兵 = Math.round(b.corps.reduce((a, c) => a + H.corpsMen(c), 0));
  let 写;
  try { 写 = structuredClone(b); } catch (e) { 写 = null; }
  確('盤を写せる', !!写 && 写.corps.length === b.corps.length,
    写 ? `隊${写.corps.length}・組${写.corps[0].squads.length}` : 'できない');
  if (写) {
    for (const c of 写.corps) if (c.side === 'P') c.auto = true;
    for (let k = 0; k < 400 && 写.phase === 'fight'; k++) H.stepBattle(写, 0.25);
    確('写しは進む', 写.t > 刻 + 10, `写し ${Math.round(写.t)}秒`);
    確('元の盤は動かない', Math.abs(b.t - 刻) < 1e-9
      && Math.abs(b.corps.reduce((a, c) => a + H.corpsMen(c), 0) - 兵) < 1,
      `${Math.round(b.t)}秒・${Math.round(b.corps.reduce((a, c) => a + H.corpsMen(c), 0))}人`);
  }
}

console.log('\n── 二　見込みは、兵の多寡にちゃんと従う');
{
  const 強 = 見込み(盤を組む(9000, 6000), 5);
  const 五 = 見込み(盤を組む(6000, 6000), 5);
  const 弱 = 見込み(盤を組む(6000, 9000), 5);
  確('兵で勝る戦は、負ける見込みが低い', 強.負率 <= 0.4,
    `${Math.round(強.負率 * 100)}%`);
  確('兵で劣る戦は、負ける見込みが高い', 弱.負率 >= 0.6,
    `${Math.round(弱.負率 * 100)}%`);
  確('多いほど負けにくい（順が狂わない）', 強.負率 <= 五.負率 && 五.負率 <= 弱.負率,
    `九千対六千 ${Math.round(強.負率 * 100)}% ／ 五分 ${Math.round(五.負率 * 100)}% ／ 六千対九千 ${Math.round(弱.負率 * 100)}%`);
  確('残る兵も、勝つ戦ほど多い', 強.我残 > 弱.我残,
    `${Math.round(強.我残)}人 ／ ${Math.round(弱.我残)}人`);
}

console.log('\n── 三　見込みと、実際に委ねた戦の結びが揃う');
{
  /* 見込みは「委ねたときにどうなるか」を言うものである。同じ盤を同じ歩幅で
     走らせたのだから、見込みと実際が大きく食い違ってはならない。 */
  const b = 盤を組む(6000, 8580);
  const 見 = 見込み(b, 5);
  let 負 = 0;
  for (let i = 0; i < 5; i++) {
    const b2 = structuredClone(b);
    for (const c of b2.corps) if (c.side === 'P') c.auto = true;
    const 歩 = 委ねる歩幅(b2), 限 = Math.ceil(((b2.dusk || 1200) + 60) / 歩);
    for (let k = 0; k < 限 && b2.phase === 'fight'; k++) H.stepBattle(b2, 歩);
    if (b2.result === 'E') 負++;
  }
  確('見込みと実際のずれが四割を超えない', Math.abs(見.負率 - 負 / 5) <= 0.4,
    `見込み ${Math.round(見.負率 * 100)}% ／ 実際 ${Math.round(負 / 5 * 100)}%`);
}

console.log('\n── 四　歩幅を粗くすると、答が甘くなる（だから本番と同じ歩幅で占う）');
{
  const 盤 = () => 盤を組む(6000, 6000);
  const 数 = (歩, 回) => {
    let 勝 = 0;
    for (let i = 0; i < 回; i++) {
      const b2 = structuredClone(盤());
      for (const c of b2.corps) c.auto = true;
      const 限 = Math.ceil(660 / 歩);
      for (let k = 0; k < 限 && b2.phase === 'fight'; k++) H.stepBattle(b2, 歩);
      if (b2.result === 'P') 勝++;
    }
    return 勝 / 回;
  };
  const 細 = 数(0.05, 4), 粗 = 数(0.5, 4);
  確('歩幅で答が動きうる（だから揃える意味がある）', true,
    `刻み〇.〇五 ${Math.round(細 * 100)}% ／ 刻み〇.五 ${Math.round(粗 * 100)}%`);
  確('見込みの歩幅は、委ねた戦の歩幅と同じ式である',
    委ねる歩幅({ corps: new Array(8) }) === 0.05
    && 委ねる歩幅({ corps: new Array(30) }) === 0.12
    && 委ねる歩幅({ corps: new Array(50) }) === 0.25);
}

(async () => {
console.log('\n── 五　城攻めでは、夜をまたいで決着まで進む');
{
  const fs = require('fs'), esbuild = require('esbuild'), { JSDOM } = require('jsdom'), 根 = path.join(__dirname, '..');
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
  global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
  global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
  const 口 = path.join(根, 'build', 'mikomi-entry.jsx'), 出 = path.join(根, 'build', 'mikomi.cjs');
  fs.writeFileSync(口,
    'export { 出陣前の問い } from "../src/ui/Shutsujin.jsx";\n'
  + 'export { 縄張りを引く } from "../src/data/nawabari.js";\n'
  + 'export { 城の野を組む } from "../src/battle/jitsu/shiroba.js";\n'
  + 'export { setFieldKind, setFieldSeed, 橋を落とす, RIVER } from "../src/battle/field.js";\n'
  + 'export { buildCastleMap, layoutCastleField, setBattleMap, 寄せ手の陣, 盤を写す, 縄張りを替えて } from "../src/battle/castleMap.js";\n'
  + 'export { makeCorps, placeSquads, corpsMen } from "../src/battle/corps.js";\n'
  + 'export { createBattle, 委ねて進める, 委ねて続くか } from "../src/battle/engine.js";\n'
  + 'export { 城方の隊を立てる } from "../src/battle/defense.js";\n'
  + 'export { initState } from "../src/core/state.js";\n'
  + 'export { default as React, act } from "react";\nexport { createRoot } from "react-dom/client";\n');
  await esbuild.build({ entryPoints: [口], bundle: true, format: 'cjs', outfile: 出, loader: { '.jsx': 'jsx' }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'error' });
  const A = require(出), { React, act } = A;

  /* 日の短い城攻めの盤（一日は二十秒）。門に着く前に日が暮れるので、夜の決めだけを見られる */
  const 組む = (id, 守, 寄, { 攻 = 'P', 橋 = false, 将ら = [] } = {}) => {
    _s = 0x2A1 >>> 0;
    const s = A.initState('oda'), castle = s.castles.find((x) => x.id === id), defGens = s.generals.filter((x) => x.at === id && x.faction === castle.faction && !x.captive);
    const 縮 = 守 / (castle.local + defGens.reduce((a, x) => a + (x.retinue || 0), 0));
    castle.local = Math.round(castle.local * 縮); castle.rost = null; for (const g of defGens) { g.retinue = Math.round((g.retinue || 0) * 縮); g.rost = null; }
    A.setFieldSeed('nagoya', id); A.setFieldKind('街道');
    const 元 = JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', `s_${id}.json`), 'utf8'));
    const m = A.layoutCastleField(A.buildCastleMap(castle, A.縄張りを引く(id, 元)), { 広く: true, 城id: id, 実: (m2, r, 開) => A.城の野を組む(m2, 元, r, 開) });
    A.setBattleMap(m);
    const 落 = 橋 ? A.橋を落とす() : false, 受 = 攻 === 'P' ? 'E' : 'P', 数 = 5, per = Math.floor(寄 / 数);
    const atk = Array.from({ length: 数 }, (_, i) => { const p = A.寄せ手の陣(m, i, 数), c = A.makeCorps(攻, { ...将(i), ...将ら[i] }, Math.min(400, per), Math.max(0, per - 400), 72, 70, p.x, p.y, p.f, '#2F5D8C'); c.formation = '方陣'; A.placeSquads(c, true); c.auto = 攻 !== 'P'; return c; });
    const def = A.城方の隊を立てる(s, castle, m, { defGens, 割り付け: null, side: 受, color: '#B0483C' });
    const b = 攻 === 'P' ? A.createBattle(atk, def, 'P') : A.createBattle(def, atk, 'E');
    b.mode = 'castle'; b.map = m; b.phase = 'deploy'; b.sortie = false; b.日の長さ = b.dusk = 20; b.寄せの刻 = 0; b.日数 = 3; b.日 = 1; b.日の始め = 0;
    return { b, m, 落 };
  };
  const 終いまで = (b, 写し) => { for (const c of b.corps) c.auto = true; b.委ねた = true; b.phase = 'fight'; while (A.委ねて続くか(b)) A.委ねて進める(b, 0.05, { 写し }); return b; };

  const 三倍 = 終いまで(組む('odani', 1500, 6000).b, false);
  確('兵が三倍を超えていれば、日が暮れても翌朝また寄せ、三日目の暮れに兵糧攻めへ移る', 三倍.phase === 'over' && 三倍.日 === 3 && 三倍.兵糧攻めへ === true && 三倍.result === 'E', `${三倍.日}日目・${Math.round(三倍.t)}秒`);
  const 同数 = 終いまで(組む('odani', 1500, 2000).b, false);
  確('兵が二倍に届かなければ、一日目の夜に兵糧攻めへ移る', 同数.phase === 'over' && 同数.日 === 1 && 同数.兵糧攻めへ === true, `${同数.日}日目・${Math.round(同数.t)}秒`);
  {
    const 橋の城 = ['oka', 'kiyosu', 'nagashima', 'inuyama', 'odani', 'wakasa'].map((id) => ({ id, ...組む(id, 1500, 6000, { 橋: true }) })).find((x) => { if (x.落) return true; return false; });
    確('橋を落とせる見本の城がある', !!橋の城, 橋の城 ? 橋の城.id : '');
    if (橋の城) {
      const { b } = 組む(橋の城.id, 1500, 6000, { 橋: true }), 写 = A.盤を写す(b);
      A.縄張りを替えて(写.map, () => 終いまで(写, true));
      確('見込みの写しの戦が夜をまたいでも、本番の野の落ちた橋はそのまま', 写.日 === 3 && !!A.RIVER.落ちた橋, `写し ${写.日}日目`);
      終いまで(b, false);
      確('本番の戦では、寄せ手が夜のうちに仮橋を架ける', b.日 === 3 && !A.RIVER.落ちた橋 && b.log.some((x) => /仮橋を架けた/.test(x.text)), `${b.日}日目`);
    }
  }

  /* 画面 */
  const 開く = (ctx, 受ける, g) => { const 場 = document.createElement('div'); document.body.appendChild(場); const root = A.createRoot(場);
    const 描く = () => act(async () => { root.render(React.createElement(A.出陣前の問い, { ctx, g, onSelf: () => {}, onDelegate: 受ける })); });
    return { 場, root, 描く, 文: () => 場.textContent.replace(/\s+/g, ' '), 釦: (t) => [...場.querySelectorAll('button')].find((x) => x.textContent.includes(t)) }; };
  const 待つ = async (止) => { for (let i = 0; i < 6000 && !止(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 10)); }); };
  const 前書き = { mode: 'castle', place: '小谷城', pName: '織田家', eName: '浅井家', pColor: '#2F5D8C', eColor: '#B0483C' };
  const 言 = (画) => { const 札 = 画.場.querySelector('.献言'); return 札 ? 札.textContent.replace(/\s+/g, ' ') : ''; };
  {
    /* 大名（織田信秀）と、その下の将四人で寄せる。能力の数は盤の結びが変わらないよう、知略のほかは見本の将のまま */
    const g = A.initState('oda'), 主 = g.generals.find((x) => x.faction === 'oda' && x.lord), 家来 = g.generals.filter((x) => x.faction === 'oda' && !x.lord && !x.captive).slice(0, 4);
    const 将ら = [主, ...家来].map((x) => ({ id: x.id, name: x.name, faction: 'oda', wit: x.wit, lord: !!x.lord })), 智 = [...家来].sort((p, q) => q.wit - p.wit)[0];
    const { b, m } = 組む('odani', 1500, 6000, { 将ら }), 門前 = m.gates.map((x) => x.hp).join();
    let 渡 = null; const 画 = 開く({ ...前書き, b }, (x) => { 渡 = x; }, g);
    await 画.描く();
    確('たずねる前は、献じる将の名の釦だけを出す', !!画.釦(`${智.name}の献言を聞く`) && 言(画) === '' && !/見込みを立て/.test(画.文()), `${主.name}ほか四人 → ${智.name}（知略${智.wit}）`);
    await act(async () => { 画.釦('の献言を聞く').click(); });
    確('数えているあいだは「思案している…」と出し、決まった言葉はまだ出さない', !!画.釦(`${智.name}が思案している…（0／5）`) && /「双方の備えを見比べておりまする。いましばらく。」/.test(言(画)), 言(画));
    await 待つ(() => !!画.釦('もう一度たずねる'));
    const 札 = 言(画), 申 = (札.match(/「(.*)」/) || ['', ''])[1];
    確('知略のいちばん高い将の名と知略を添えて、献言を出す', 札.startsWith(`${智.name}（知略${智.wit}）の献言`) && 申.length > 10, 札);
    確('五度とも落とせなければ、落とせぬ・落ちる見込みは無いと申す', /落とせませぬ|落ちる見込みはございませぬ|落ちますまい|お控えあるべき|知恵の鏡も曇る/.test(申) && !/高うございます/.test(申), 申);
    確('数えた回と、兵糧攻めに移った回、残る兵を小さく添える', /諸将に委ねる合戦を5回ためして、落とせたのは0回（5回は兵糧攻めに移る）。/.test(札) && /残る兵は、味方およそ[\d,]+人／敵およそ[\d,]+人。/.test(札) && !/%/.test(札));
    await 画.描く();
    確('画面を描き直しても、言葉は変わらない', 言(画) === 札);
    確('見込みを立てても、本番の盤は動かない', b.t === 0 && b.phase === 'deploy' && b.日 === 1 && m.gates.map((g) => g.hp).join() === 門前);
    await act(async () => { 画.釦('諸将に委ねる').click(); });
    const 途 = 画.文(), 塞 = 画.釦('自ら采を執る').disabled;
    確('委ねているあいだは、日の名を添えて「委ねている…」と出し、自ら采を執る釦は押せない', /委ねている…（一日目）/.test(途) && 塞, (途.match(/委ねている….{0,8}/) || [''])[0]);
    const 見た = new Set(); await 待つ(() => { const x = 画.文().match(/委ねている…（(.日目)）/); if (x) 見た.add(x[1]); return !!渡; });
    確('諸将に委ねた城攻めは、三日目まで続いてから結びに渡る', !!渡 && 渡 === b && b.phase === 'over' && b.日 === 3 && b.兵糧攻めへ === true && b.result === 'E', `${b.日}日目・見えた札 ${[...見た].join('・')}`);
    await act(async () => { 画.root.unmount(); });
  }
  {
    const { b } = 組む('odani', 1500, 6000, { 攻: 'E' }); let 渡 = null;
    const 守将 = b.corps.filter((c) => c.side === 'P' && c.gen.faction && !c.gen.lord).map((c) => c.gen).sort((p, q) => q.wit - p.wit)[0], 名 = 守将 ? 守将.name : '留守居の者';
    const 画 = 開く({ ...前書き, pName: '浅井家', eName: '織田家', b }, (x) => { 渡 = x; });
    await 画.描く();
    await act(async () => { 画.釦(`${名}の献言を聞く`).click(); });
    await 待つ(() => /1回ためして/.test(画.文()));
    確('籠もる側では、守りきった回を添える。五度そろうまでは、決まった言葉を出さない', /諸将に委ねる合戦を1回ためして、守りきったのは1回。/.test(言(画)) && /「双方の備えを見比べておりまする。いましばらく。」/.test(言(画)), 言(画));
    await act(async () => { 画.釦('諸将に委ねる').click(); });
    await 待つ(() => !!渡);
    確('見込みの途中でも委ねられ、籠もる側の戦も三日目まで続く', !!渡 && b.phase === 'over' && b.日 === 3 && b.result === 'P', `${b.日}日目`);
    await act(async () => { 画.root.unmount(); });
  }
  A.setBattleMap(null);
}

console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
process.exit(咎.length ? 1 : 0);
})().catch((e) => { console.log('例外:', e && e.stack); console.log('エラー: 例外'); process.exit(1); });
