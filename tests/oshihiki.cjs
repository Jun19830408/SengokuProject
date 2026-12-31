/* 城攻めの押し引き（battle/oshihiki.js）。

   遊ぶ人の申し出は「城攻めはどちらかというと落ちにくい(固い)ほうがいいとは思っています。ただし、兵が死にまくるよりかは士気が落ちやすく、
   敗走するけど、また復帰する、でもそれが続いて、兵も削られ損害が増えていく…みたいな感じが理想です。山城のほうが士気も落ちやすいし、
   兵も削られやすいのはいいと思います。ただ、攻撃側の兵が多い場合は士気も普通より落ちにくく、部隊も代わる代わるとなることに加え、
   城の兵も士気も削られて落ちやすくなるというのが理想です」であった。次を検める。

     一、矢玉     … 討たれる兵は少なく、士気が落ちる。強さは立っている城方の数と気で決まり、一秒に落ちる士気には限りがある。
                    山城は平城より、寄せ手の少ない軍は多い軍より、士気が落ちやすい。大きな隊ほど、大きさに比例して長く持ちこたえる
     二、寄せ直し … 門前で崩れた隊は、来た道を退き、息をついて、もとの門へ寄せ直す。一日に一度だけで、二度目に崩れれば、その日は
                    もう寄せない。兵が残っているかぎり、盤から去らない
     三、夜       … 夜が明ければ、また寄せられる。門の傷みの六割を城方が繕う。朝いちばんに、隊が前の日の門前へ引き戻されない。
                    攻めあぐねの刻は、朝から測り直す
     四、代わる代わる … 後ろに気の満ちた隊が控えていれば、門前の隊は崩れる前に入れ替わる。寄せ手が多いほど早めに替わる
     五、城方の疲れ … 門を攻め立てられている城方の気は戻らず、寄せ手が多いほど早く落ちる。二つの門を一度に支えても、疲れは一つぶん
     六、斬り合い … 城攻めの斬り合いで討たれる兵は、野の戦の半ば。士気の落ち方は野と同じ
     七、幕       … 城が落ちたとき・囲みに移るとき、息をついていた隊は列に戻っている（崩れた隊の将として扱わない）
     八、門で待つ … 寄せ手がひとときみな崩れても、戻って来られる隊がいるうちは、城方は門を出て追わない
     九、通し     … 五倍で寄せれば、代わる代わる寄せて一日で落ち、損は一割二分までで、崩れる隊は少ない。二倍では、崩れては寄せ直す形になり、
                    落ちず、損は二割まで */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'oshihiki-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export * from "../src/battle/oshihiki.js";\n'
+ 'export { 縄張りを引く, 縄張りの元 } from "../src/data/nawabari.js";\n'
+ 'export { 城の野を組む } from "../src/battle/jitsu/shiroba.js";\n'
+ 'export { fieldScale, terrainAt, setFieldKind, setFieldSeed, 橋を落とす } from "../src/battle/field.js";\n'
+ 'export { buildCastleMap, layoutCastleField, setBattleMap, 寄せ手の陣, 付城を据える, gatePos, 門の輪 } from "../src/battle/castleMap.js";\n'
+ 'export { makeCorps, placeSquads, corpsMen, corpsMax } from "../src/battle/corps.js";\n'
+ 'export { createBattle, stepBattle, applyDamage, 夜を明かす, 引き鉦を打つ, 寄せ手の夜の思案, 兵糧攻めに移る } from "../src/battle/engine.js";\n'
+ 'export { 城方の隊を立てる } from "../src/battle/defense.js";\n'
+ 'export { initState } from "../src/core/state.js";\n');
const out = path.join(ROOT, 'build', 'oshihiki.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 1;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 64, valor: 62, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
const 丸 = (v, k = 10) => Math.round(v * k) / k;
const 和 = (L) => L.reduce((a, c) => a + (c.dead || c.destroyed || c.潰 || c.withdraw ? 0 : A.corpsMen(c)), 0);
const 文ら = (b) => (b.log || []).map((x) => x.text);

/* 城と、寄せ手・城方を立てる。寄せ手は委ねてある */
const 元を読む = (id) => { for (const 頭 of ['s', 'n']) { const p = path.join(__dirname, 'ba', `${頭}_${id}.json`); if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8')); } return null; };
const 立てる = (id, { 守 = 1500, 寄 = 4500, 数 = 6, 種の = 1 } = {}) => {
  種 = 0x777 + 種の * 7919;
  const s = A.initState('oda'), castle = s.castles.find((x) => x.id === id), defGens = s.generals.filter((x) => x.at === id && x.faction === castle.faction && !x.captive);
  const 縮 = 守 / (castle.local + defGens.reduce((a, x) => a + (x.retinue || 0), 0));
  castle.local = Math.round(castle.local * 縮); castle.rost = null; for (const g of defGens) { g.retinue = Math.round((g.retinue || 0) * 縮); g.rost = null; }
  A.setFieldSeed('nagoya', id); A.setFieldKind('街道');
  const 元 = 元を読む(id), m = A.layoutCastleField(A.buildCastleMap(castle, A.縄張りを引く(id, 元)), { 広く: true, 城id: id, 実: (m2, r, 開) => A.城の野を組む(m2, 元, r, 開) });
  A.setBattleMap(m); A.橋を落とす(); A.付城を据える(m, 0);
  const per = Math.floor(寄 / 数);
  const atk = Array.from({ length: 数 }, (_, i) => { const p = A.寄せ手の陣(m, i, 数), c = A.makeCorps('P', 将(i), Math.min(400, per), Math.max(0, per - 400), 72, 70, p.x, p.y, p.f, '#2F5D8C'); c.formation = '方陣'; A.placeSquads(c, true); c.auto = true; return c; });
  const def = A.城方の隊を立てる(s, castle, m, { defGens, 割り付け: null, side: 'E', color: '#B0483C' }), b = A.createBattle(atk, def, 'P');
  b.mode = 'castle'; b.map = m; b.委ねた = true; b.phase = 'fight'; b.sortie = false; b.日の長さ = b.dusk = 99999; b.寄せの刻 = 0; b.日数 = 3; b.日 = 1; b.日の始め = 0;
  return { b, m, atk, def };
};

console.log('■ 一、矢玉');
{
  /* 部品だけを測る。盤は構えの名だけを持つ仮のもの */
  const 測る = ({ 構 = '平山城', 守 = 2300, 気 = 90, 寄 = 6900, 隊 = 1000, 矢 = 60, 秒 = 20, 間 = 2.6, 元数 = 0 } = {}) => {
    A.setFieldKind('街道'); A.setBattleMap({ 構, layers: [], gates: [], fac: [] });
    const c = A.makeCorps('P', 将(1), Math.min(400, 隊), Math.max(0, 隊 - 400), 72, 70, 800, 600, 0, '#2F5D8C'), 余 = A.makeCorps('P', 将(2), 400, Math.max(1, 寄 - 隊 - 400), 72, 70, 800, 900, 0, '#2F5D8C');
    const d = A.makeCorps('E', 将(3), 400, 守 - 400, 72, 70, 800, 300, 0, '#B0483C'); d.morale = 気; c.morale = 100;
    const b = { t: 10, attacker: 'P', corps: [c, 余, d] }; if (元数) b.押引 = { 刻: -9, 初: 元数 }; const s = A.押し引きを測る(b, [d]); let 討 = 0; const 初 = A.corpsMen(c);
    for (let t = 0; t < 秒; t += 間) { b.t = 10 + t; 討 += A.矢玉を浴びる(b, c, 矢 * s.守倍); }
    A.setBattleMap(null);
    return { 落: 100 - c.morale, 損: 討 / 初 * 100, 守倍: s.守倍, 比: s.比, 数: s.数 };
  };
  const 常 = 測る(), 小城 = 測る({ 守: 1150, 寄: 3450 }), 減り = 測る({ 守: 1150, 元数: 2300 }), 弱気 = 測る({ 気: 20 }), 山 = 測る({ 構: '山城' }), 平 = 測る({ 構: '平城' }), 小勢 = 測る({ 隊: 500 }), 大隊 = 測る({ 隊: 3000 }), 二 = 測る({ 寄: 4600 }), 五 = 測る({ 寄: 11500 }), 大雨 = 測る({ 矢: 600 }), 一射 = 測る({ 矢: 600, 秒: 1 });
  確('討たれる兵は少なく、士気が落ちる（二十秒で士気は二割より多く、兵は三分までしか減らない）', 常.落 > 20 && 常.損 < 3, `士気 −${丸(常.落)}、兵 −${丸(常.損)}％`);
  確('矢玉の強さは、立っている城方の数と気で決まる（戦のあいだに半ばへ減れば三割弱る。はじめから半ばの城は、四割ほど弱い）', Math.abs(小城.守倍 / 常.守倍 - 0.62) < 0.05 && Math.abs(減り.守倍 / 常.守倍 - Math.SQRT1_2) < 0.01 && 弱気.守倍 < 常.守倍 * 0.7, `二千三百人 ${丸(常.守倍, 100)}・千百五十人の城 ${丸(小城.守倍, 100)}・二千三百人が半ばに減る ${丸(減り.守倍, 100)}・気が二十 ${丸(弱気.守倍, 100)}`);
  確('山城は平山城より、平山城は平城より、士気も兵も削られやすい', 山.落 > 常.落 && 常.落 > 平.落 && 山.損 > 常.損 && 常.損 > 平.損, `士気 ${丸(山.落)}/${丸(常.落)}/${丸(平.落)}、兵 ${丸(山.損)}/${丸(常.損)}/${丸(平.損)}％`);
  確('小勢の隊ほど、早く気が挫ける', 小勢.落 > 常.落, `五百人 −${丸(小勢.落)}・千人 −${丸(常.落)}`);
  確('大きな隊ほど長く持ちこたえる（三千人の隊の気は、千人の隊の三分の一しか落ちない。討たれる兵の割も増えない）', Math.abs(大隊.落 / 常.落 - 1 / 3) < 0.06 && 大隊.損 < 常.損 * 1.05, `三千人 −${丸(大隊.落)}・千人 −${丸(常.落)}、兵 −${丸(大隊.損)}/${丸(常.損)}％`);
  確('寄せ手が多いほど、気は挫けにくい', 二.落 > 常.落 && 常.落 > 五.落, `二倍 −${丸(二.落)}・三倍 −${丸(常.落)}・五倍 −${丸(五.落)}`);
  確('矢玉が十倍になっても、一秒に落ちる士気には限りがある（いちどきに尽きない）', 大雨.落 < 100 && 大雨.落 < 常.落 * 3 && 一射.落 < 15, `二十秒 −${丸(大雨.落)}、一射 −${丸(一射.落)}`);
  const 気ら = [2, 3, 4, 5].map((r) => A.替わる気({ 押引: { 比: r } })), 疲ら = [2, 3, 5].map((r) => A.守りの疲れ({ 押引: { 比: r } }));
  確('寄せ手が多いほど、門前の隊は早めに入れ替わる（二倍では替わらない）', 気ら[0] === 0 && 気ら[1] > 0 && 気ら[2] > 気ら[1] && 気ら[3] > 気ら[2], 気ら.join('・'));
  確('寄せ手が多いほど、門を支える城方は早く疲れる', 疲ら[0] < 疲ら[1] && 疲ら[1] * 1.5 < 疲ら[2], 疲ら.map((v) => 丸(v, 100)).join('・'));
}

console.log('■ 二、崩れて退き、寄せ直す');
{
  const { b, m, atk } = 立てる('kiyosu', { 守: 1500, 寄: 4500, 数: 6 });
  let c = null, g = null; const 悪地 = []; let 跳 = 0;
  while (b.phase === 'fight' && b.t < 400 && !c) { A.stepBattle(b, 0.1); for (const x of m.gates) if (!x.broken && x.slot) { const h = atk.find((y) => y.id === x.slot); if (h && h.門席 && h.morale > 30 && x.hp < x.max * 0.99) { c = h; g = x; } } }
  確('寄せ手の隊が門に取り付く', !!c, c ? `${c.gen.name}隊　${g.key}　${Math.round(b.t)}秒` : '');
  const 崩す = () => { c.morale = 2; for (let i = 0; i < 20 && !c.routed; i++) A.stepBattle(b, 0.1); return c.routed; };
  const 進める = (秒, 止) => { const 始 = b.t; while (b.phase === 'fight' && b.t - 始 < 秒 && !止()) { const x = c.x, y = c.y; A.stepBattle(b, 0.1); const d = Math.hypot(c.x - x, c.y - y); 跳 = Math.max(跳, d); if (c.routed && !c.芯寄せ && ['wall', 'moat', 'karabori', 'deep', 'gate'].includes(A.terrainAt(c.x, c.y))) 悪地.push(`${Math.round(b.t)}秒 ${A.terrainAt(c.x, c.y)}`); } return b.t - 始; };
  const 前兵 = A.corpsMen(c), 門 = A.gatePos(m, A.門の輪(m, g), g), 隔 = () => Math.hypot(c.x - 門.x, c.y - 門.y);
  const 崩一 = 崩す(), 文一 = 文ら(b).filter((t) => /崩れ、退いた/.test(t)).pop() || '';
  const 秒一 = 進める(200, () => !c.routed), 戻文 = 文ら(b).filter((t) => /寄せ直す/.test(t)).pop() || '';
  確('門前で崩れた隊は、息をついて、もとの門へ寄せ直す', 崩一 && !c.routed && c.gate === g && c.立ち直り数 === 1, `${丸(秒一)}秒で戻る　「${戻文}」`);
  確('崩れた報せに「この日はもう寄せられない」とは出ない（まだ戻れる）', 崩一 && !/もう寄せられない/.test(文一), 文一);
  確('戻るまでに三十秒はかかり、兵は盤に残っている', 秒一 >= 30 && A.corpsMen(c) > 前兵 * 0.6, `兵 ${Math.round(前兵)} → ${Math.round(A.corpsMen(c))}`);
  進める(120, () => c.門席 || 隔() < 260 * A.fieldScale());
  const 崩二 = 崩す(), 文二 = 文ら(b).filter((t) => /崩れ、退いた/.test(t)).pop() || '';
  if (b.phase === 'fight') 進める(110, () => !c.routed);
  確('二度目に崩れれば、その日はもう寄せない', 崩二 && c.routed && /この日はもう寄せられない/.test(文二), 文二);
  確('兵が残っているかぎり、盤から去らない', !c.dead && !c.destroyed && !c.潰 && A.corpsMen(c) > 0, `兵 ${Math.round(A.corpsMen(c))}`);
  確('退くとき、塀と堀を踏み越えない', 悪地.length === 0, 悪地.slice(0, 4).join('　'));

  console.log('■ 三、夜');
  /* 前の日の終わりに、門前を譲って滑っている途中だった隊（芯寄せ）を作っておく */
  const 滑 = atk.find((x) => x !== c && !x.routed && !x.dead) || atk[0];
  滑.芯寄せ = [{ x: 門.x, y: 門.y + 40 }, { x: 門.x + 30, y: 門.y + 80 }]; 滑.芯寄せ経 = 1; b.膠着 = { t: 0 };
  const 傷 = m.gates.filter((x) => !x.broken && !x.出城)[0]; 傷.hp = 傷.max * 0.4; const 浅 = m.gates.filter((x) => !x.broken && !x.出城)[1]; if (浅) 浅.hp = 浅.max * 0.95;
  if (b.phase === 'fight') A.引き鉦を打つ(b);
  確('引き鉦を打てば、夜の段に移る', b.phase === 'night', b.phase);
  A.夜を明かす(b);
  確('門の傷みの六割を、城方が夜のうちに繕う', Math.abs(傷.hp / 傷.max - 0.76) < 0.01 && (!浅 || 浅.hp === 浅.max), `四割 → ${Math.round(傷.hp / 傷.max * 100)}％${浅 ? `、九割五分 → ${Math.round(浅.hp / 浅.max * 100)}％` : ''}`);
  確('崩れて寄せられなかった隊も、夜が明ければまた寄せられる', !c.routed && !c.立ち直り数 && A.まだ戻れるか(b, c), `士気 ${Math.round(c.morale)}`);
  確('攻めあぐねの刻は、朝から測り直す', !b.膠着);
  const 朝所 = atk.map((x) => [x.x, x.y]); const 始 = b.t; while (b.phase === 'fight' && b.t - 始 < 8) A.stepBattle(b, 0.1);
  const 動き = atk.map((x, i) => Math.hypot(x.x - 朝所[i][0], x.y - 朝所[i][1])), 限 = 8 * 90 * A.fieldScale();
  確('朝いちばんに、前の日の門前へ引き戻される隊が無い', 動き.every((d) => d < 限), `八秒で動いたいちばん遠い隊 ${Math.round(Math.max(...動き))}歩（限り ${Math.round(限)}歩）`);
  A.setBattleMap(null);
}

console.log('■ 四、代わる代わる・五、城方の疲れ');
{
  /* 代わりに出られる隊：この門の近くで順を待ち、気が満ち、門攻めの疲れが抜けていて、槍を合わせていない */
  const 控えら = (m, atk, x, h) => { const gp = A.gatePos(m, A.門の輪(m, x), x); return atk.filter((o) => o !== h && o.gate === x && !o.routed && (o.gateFat || 0) < 32 && A.代われるか(o) && !o.squads.some((q) => q.engaged) && Math.hypot(o.x - gp.x, o.y - gp.y) < 300 * A.fieldScale()); };
  const 替え = (寄, 数) => {
    const { b, m, atk, def } = 立てる('kiyosu', { 守: 1500, 寄, 数 }); let c = null, g = null;
    while (b.phase === 'fight' && b.t < 400 && !c) { A.stepBattle(b, 0.1); for (const x of m.gates) if (!x.broken && x.slot) { const h = atk.find((y) => y.id === x.slot); if (h && h.門席 && x.hp < x.max * 0.99 && 控えら(m, atk, x, h).length) { c = h; g = x; } } }
    if (!c) return { 着: false };
    const 守 = def.filter((o) => !o.dead && !o.routed && A.気が休まらぬか(b, o)), 気 = 守.map((o) => o.morale), 比 = b.押引.比;
    c.morale = 26; c.gateFat = 0; const 始 = b.t, 替前 = b.替わり数 || 0; let 替刻 = null, 崩 = false;
    while (b.phase === 'fight' && b.t - 始 < 4 && 替刻 == null && !崩) { A.stepBattle(b, 0.1); if ((b.替わり数 || 0) > 替前 && g.slot !== c.id) 替刻 = b.t - 始; if (c.routed) 崩 = true; }
    const r = { 着: true, 比, 替刻, 崩, 文: 文ら(b).filter((t) => /矢玉に気を落とし/.test(t)).pop() || '', 守数: 守.length, 気 }; A.setBattleMap(null); return r;
  };
  const 多 = 替え(6300, 8), 少 = 替え(2700, 5);
  確('寄せ手が四倍なら、気の落ちた門前の隊は、崩れる前に後ろの隊と入れ替わる', 多.着 && 多.替刻 != null && !多.崩, 多.着 ? `比 ${丸(多.比)}、${多.替刻 == null ? '替わらない' : 丸(多.替刻) + '秒'}　「${多.文}」` : '門に着かない');
  確('二倍に届かなければ、入れ替わらずに粘る', 少.着 && 少.替刻 == null, 少.着 ? `比 ${丸(少.比)}` : '門に着かない');
  /* 疲れ：門を攻め立てられている城方 */
  const { b, m, atk, def } = 立てる('kiyosu', { 守: 1500, 寄: 7500, 数: 8 });
  while (b.phase === 'fight' && b.t < 400 && !def.some((o) => o.責められ刻 != null)) A.stepBattle(b, 0.1);
  const o = def.find((x) => x.責められ刻 != null); if (o) o.morale = 90; const 始 = b.t; let 刻 = 0, 最速 = 0; const 前 = { 気: o ? o.morale : 0 };
  while (o && b.phase === 'fight' && b.t - 始 < 12 && !o.routed) { const 気 = o.morale; A.stepBattle(b, 0.1); 刻 += 0.1; 最速 = Math.max(最速, 気 - o.morale); }
  確('門を攻め立てられている城方は、気が戻らず落ちていく', !!o && o.morale < 90 && A.気が休まらぬか(b, o), o ? `${丸(刻)}秒で 90 → ${丸(o.morale)}` : '');
  A.setBattleMap(null);
}

console.log('■ 六、斬り合い');
{
  const 当てる = (城) => { A.setFieldKind('街道'); A.setBattleMap(城 ? { 構: '平城', layers: [], gates: [], fac: [] } : null);
    const f = A.makeCorps('E', 将(1), 400, 800, 72, 70, 800, 600, 0, '#B0483C'), c = A.makeCorps('P', 将(2), 400, 800, 72, 70, 800, 700, 0, '#2F5D8C'); f.morale = 90; const b = { log: [], corps: [f, c], t: 1 }, 前 = A.corpsMen(f);
    for (const q of f.squads.slice(0, 10)) A.applyDamage(b, f, q, 8, 1, 60, c, c.squads[0]); A.setBattleMap(null); return { 損: 前 - A.corpsMen(f), 気: (f.士気の溜 || 0) + 90 - f.morale }; };      // 斬り合いの士気の落ちは、溜めてから少しずつ落ちる
  const 野 = 当てる(false), 城 = 当てる(true);
  確('城攻めの斬り合いで討たれる兵は野の半ば、士気の落ち方は野と同じ', 野.気 > 0 && Math.abs(城.損 / 野.損 - A.城の斬り合い) < 0.02 && Math.abs(城.気 / 野.気 - 1) < 0.02, `兵 ${丸(野.損)} → ${丸(城.損)}、士気 ${丸(野.気, 100)} → ${丸(城.気, 100)}`);
}

console.log('■ 七、幕');
{
  const { b, atk } = 立てる('kiyosu', { 守: 1500, 寄: 4500, 数: 6 });
  for (let i = 0; i < 20; i++) A.stepBattle(b, 0.1);
  const 休 = atk[0], 尽 = atk[1]; 休.routed = true; 休.崩れた刻 = b.t; 休.morale = 40; 尽.routed = true; 尽.崩れた刻 = b.t; 尽.潰 = true;
  A.引き鉦を打つ(b); A.兵糧攻めに移る(b);
  確('囲みに移るとき、息をついていた隊は列に戻り、潰れた隊は戻らない', !休.routed && 休.幕に崩れ && 尽.routed, `${b.phase}`);
  A.setBattleMap(null);
}

console.log('■ 八、門で待つ');
{
  const { b, m, atk, def } = 立てる('kiyosu', { 守: 1500, 寄: 3000, 数: 4 });
  while (b.t < 60 && b.phase === 'fight') A.stepBattle(b, 0.1);
  for (const c of atk) { c.routed = true; c.崩れた刻 = b.t; c.morale = 15; c.wp = null; }      // 寄せ手がいちどきにみな崩れた
  const 始 = b.t, 門番 = def.filter((c) => c.holdGate && !c.dead && !c.routed); let 遠 = 0, 追 = 0;
  while (b.t - 始 < 25 && b.phase === 'fight') { A.stepBattle(b, 0.1); for (const c of 門番) { const p = A.gatePos(m, A.門の輪(m, c.holdGate), c.holdGate); 遠 = Math.max(遠, Math.hypot(c.x - p.x, c.y - p.y)); if (c.chasing || c.追い討ち) 追++; } }
  const 休 = atk.filter((c) => c.routed && A.まだ戻れるか(b, c)).length;
  確('寄せ手がひとときみな崩れても、息をついて戻る隊がいるうちは、城方は門を出て追わない', 門番.length >= 2 && 休 >= 2 && 追 === 0 && 遠 < 100, `門を守る ${門番.length}隊、門からの隔たり ${Math.round(遠)}歩まで、息をつく寄せ手 ${休}隊`);
  A.setBattleMap(null);
}

console.log('■ 九、通しの城攻め');
{
  const 回す = (id, 守, 寄, 数, 限) => {
    const { b, m, atk, def } = 立てる(id, { 守, 寄, 数 }), 初 = 和(atk); b.dusk = 1500; b.日の長さ = 1500; let 日 = 1;
    while (b.phase !== 'over' && !b.result && b.t < 限) { if (b.phase === 'night') { if (A.寄せ手の夜の思案(b) === '退く') { A.兵糧攻めに移る(b); break; } A.夜を明かす(b); 日++; continue; } A.stepBattle(b, 0.12); }
    const r = { 落: b.result === 'P' || !!b.captured, 日, 秒: Math.round(b.t), 損: 1 - 和(atk) / 初, 崩: b.崩れ数 || 0, 戻: b.寄せ直し数 || 0, 替: b.替わり数 || 0 }; A.setBattleMap(null); return r;
  };
  const 書 = (r) => `${r.落 ? '落城' : '落ちず'}・${r.日}日目 ${r.秒}秒・損 ${Math.round(r.損 * 100)}％・崩れ ${r.崩}・寄せ直し ${r.戻}・入れ替わり ${r.替}`;
  const 五 = 回す('kiyosu', 1500, 7500, 8, 1500), 二 = 回す('odani', 1500, 3000, 5, 3000);
  確('五倍で寄せれば、代わる代わる寄せて一日で落ち、崩れるのは延べで隊の数の半ばまで（入れ替わりのほうがずっと多い）', 五.落 && 五.日 === 1 && 五.損 <= 0.12 && 五.崩 <= 4 && 五.替 > 五.崩 * 2 && 五.替 >= 3, 書(五));
  確('二倍では、崩れては寄せ直す形になり、落ちない。討たれる兵は二割まで', !二.落 && 二.戻 >= 3 && 二.崩 > 二.戻 && 二.損 <= 0.2, 書(二));
}

console.log('');
if (咎.length) { console.log('★背いた事:'); for (const x of 咎) console.log('   ' + x); }
console.log('エラー:', 咎.length ? `${咎.length}件` : 'なし');
process.exit(咎.length ? 1 : 0);
