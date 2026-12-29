/* 地形の効き目（battle/jitsu/ba.js・se.js・watari.js、battle/field.js TERRAIN、engine.js、corps.js、ai.js）。

   遊ぶ人の申し出は「今の合戦では当初決めていたオブジェクトの効果がなくなっているように思います。森や集落ではスピードが落ちたり、
   隠れられたり、丘や山でも登りはスピードが落ち下りはスピードが少し上がり上にいる者の攻撃力が増し、下にいる者の防御力が落ちる、
   川も浅瀬や橋がないところは極端にスピードが落ちる、みたいにしていたと思います」であった。実際の土地の盤で測ると、下りで速くなる
   決まりは無く、高みの利は平均で一分ほどしか効かず、集落は平地と切れ切れに混じり、川はどこでも一秒ほどで渡れていた。次を検める。

     一、川の深み・瀬・橋。幅十歩以上の川の、橋と瀬のほかは深み（足は二十五分の一）で、瀬は浅瀬の地である。城攻めの盤では、城の
         すぐまわりを除いて深みと瀬がある。関ヶ原・長篠には無い
     二、川の渡り方。委ねた隊の道は橋か瀬を通る。手ずから指した隊は、まっすぐ渡る（遊ぶ人の申し出：「川も普通にスピードに乗って
         進みますし、しかも勝手に浅瀬のみを通ろうとします。…プレイヤーが指示したらその通りに動くべき」）。どちらでも向こう岸へ着き、
         水の中で立ち止まらない
         （前の申し出：「川を橋などから渡らず川の中腹を渡ったりして止まり、そのまま動かなくなる」）
     三、坂の足。登りは遅く、緩い下りは少し速く、急な下りは遅い
     四、高みの利。二組の足もとの傾きで決まり、上の組の討つ兵だけが増える。坂で同じ強さの二隊を当てると、下の隊のほうが多く失う
     五、集落。家のまわり四十五歩がひとつづきの集落で、足が落ち、見つかりにくい
     六、分遣は、いま立っている所から分かれる（親の隊の中どころへ跳ばない）
     七、海と湖へ踏み込まない。岸に沿って回り、崩れて逃げる隊も水へ入らない
     八、布陣で、深みをまたいで並ばない。海の上は断る
     九、森・林・集落・山の森に伏せられる
     十、説明書が、いまの決まりを述べている

   値はすべて仮で、当時の記録によるものではない（どこに瀬があったかは分からない）。
   見本の元は tests/ba/（平野の川 前橋〜深谷、海沿い 小田原〜玉縄、湖岸 観音寺〜坂本、土佐の山と海 香宗我部〜安芸、周防の山あい 大内〜高嶺） */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'chikei_kikime-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export * from "../src/battle/jitsu/michiba.js";\n'
+ 'export { 瀬の浅さ, 深みの幅 } from "../src/battle/jitsu/se.js";\n'
+ 'export { 場を起こす } from "../src/battle/jitsu/ba.js";\n'
+ 'export { 城の野を組む } from "../src/battle/jitsu/shiroba.js";\n'
+ 'export { FIELD, TERRAIN, terrainAt, fieldScale, 実の場, 筋書きを解く, 高低の段, 格種, setFieldKind, 野の足 } from "../src/battle/field.js";\n'
+ 'export { makeCorps, placeSquads, 陸に置く, makeDetachment, issueOrder, 伏せられる地 } from "../src/battle/corps.js";\n'
+ 'export { battleAI } from "../src/battle/ai.js";\n'
+ 'export { 野の道 } from "../src/battle/route.js";\n'
+ 'export { createBattle, stepBattle } from "../src/battle/engine.js";\n'
+ 'export { setBattleMap, buildCastleMap, layoutCastleField } from "../src/battle/castleMap.js";\n'
+ 'export { CASTLES } from "../src/data/castles.js";\n'
+ 'export * as 関 from "../src/data/sekigahara.js";\n'
+ 'export * as 長 from "../src/data/nagashino.js";\n'
+ 'export { 説明書 } from "../src/data/manual.js";\n');
const out = path.join(ROOT, 'build', 'chikei_kikime.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx', '.json': 'json' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const 元を読む = (名) => JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', 名 + '.json'), 'utf8'));
/* 乱数を決めておく（合戦の運びが、走らせるたびに変わらないように） */
let 種 = 1; Math.random = () => { 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 将 = (i, w = 55) => ({ id: `g${i}`, name: `将${i}`, lead: 62, valor: 60, wit: w, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
const 兵ら = (c) => c.squads.reduce((t, q) => t + q.men, 0);
const 盤 = (名) => { A.setBattleMap(null); return A.街道の野を組む(元を読む(名), 9000, 6); };
const 隊を = (側, i, x, y, 向 = 0, 兵 = 900) => A.makeCorps(側, 将(i), 兵 / 3, 兵 * 2 / 3, 75, 75, x, y, 向, 側 === 'P' ? '#2F5D8C' : '#B0483C');
const 戦を = (P, E) => { const b = A.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 1e9; b.weather = '晴'; b.face = 'E'; return b; };
const 水の底 = (t) => t === 'deep' || t === 'fukami';

console.log('■ 一、川の深み・瀬・橋');
{
  const T = A.TERRAIN;
  盤('maebashi--fukaya'); 確('足は、橋がいちばん速く、瀬は平地の一割二分、深みは二十五分の一', T.bridge.speed > 0.9 && A.野の足('ford') === 0.12 && A.野の足('fukami') === 0.04 && T.fukami.fight < T.ford.fight, `瀬 ${A.野の足('ford')}・深み ${A.野の足('fukami')}`); A.筋書きを解く();
  for (const 名 of ['maebashi--fukaya', 'odawara--tamanawa', 'kannonji--sakamoto']) {
    const 場 = 盤(名), 実 = 場.実, W = 実.FW, H = 実.FH, 広 = 実.川.filter((r) => r.幅 >= A.深みの幅), 狭 = 実.川.filter((r) => r.幅 < A.深みの幅);
    let 深 = 0, 他 = 0, 幅外 = 0;
    for (const r of 広) for (const [x, y] of r.節) {
      if (x < 40 || y < 40 || x > W - 40 || y > H - 40) continue;
      if ((実.瀬 || []).some((g) => Math.hypot(g.x - x, g.y - y) < g.開 + 40 + g.半) || 場.橋ら.some((b) => Math.hypot(b.cx - x, b.cy - y) < b.半 + 45)) continue;
      const t = A.terrainAt(x, y); if (水の底(t)) 深++; else 他++;
    }
    for (const r of 狭) for (const [x, y] of r.節) if (A.terrainAt(x, y) === 'fukami' && !広.some((q) => q.節.some(([a, b]) => Math.hypot(a - x, b - y) < 40))) 幅外++;
    確(`${名}：橋と瀬を離れた川の芯は深み`, 深 > 20 && 他 <= 深 * 0.03 && 幅外 === 0, `深み ${深}・ほか ${他}　広い川 ${広.length} 本・小川 ${狭.length} 本`);
    const 内 = (実.瀬 || []).filter((g) => g.x > 60 && g.y > 60 && g.x < W - 60 && g.y < H - 60), 浅 = 内.filter((g) => ['ford', 'road', 'bridge'].includes(A.terrainAt(g.x, g.y)));
    確(`${名}：瀬のまん中は浅瀬で、絵の浅さも瀬`, 内.length > 0 && 浅.length === 内.length && 内.every((g) => A.瀬の浅さ(実.瀬, g.x, g.y) === 1), `盤の内の瀬 ${内.length}`);
    確(`${名}：渡り場は、橋か瀬の口を両岸に持つ`, !!場.渡り && 場.渡り.口.length >= 内.length, `口 ${場.渡り && 場.渡り.口.length}`);
    A.筋書きを解く();
  }
  A.setFieldKind('街道'); const 城 = { ...A.CASTLES.find((c) => c.id === 'kiyosu') }, m = A.layoutCastleField(A.buildCastleMap(城), { 広く: true, 城id: 'kiyosu', 種: 7, 実: (m2, r, 開) => A.城の野を組む(m2, 元を読む('s_kiyosu'), r, 開) }); A.setBattleMap(m); const 城場 = A.実の場, 城の深み = 城場 ? 城場.格.d.includes(A.格種.indexOf('fukami')) : true;
  const 関場 = A.場を起こす(A.関.筋書き.元, A.関.実の設), 長場 = A.場を起こす(A.長.筋書き.元, A.長.実の設);
  確('関ヶ原・長篠の川は、これまでどおり（深みと瀬を置かない）', !関場.渡り && !長場.渡り);
  /* 城の野の形は、組んだ場の 実.城.形（芯 x・y と 域r）に残る */
  const 形 = 城場 && 城場.実.城 && 城場.実.城.形; let 近深 = 0; if (形) { A.setBattleMap(null); for (let y = 12; y < 城場.実.FH; y += 24) for (let x = 12; x < 城場.実.FW; x += 24) if (Math.hypot(x - 形.x, y - 形.y) < 形.域r && 城場.格.d[Math.floor(y / 城場.格.ce) * 城場.格.w + Math.floor(x / 城場.格.ce)] === A.格種.indexOf('fukami')) 近深++; }
  確('城攻めの盤の川には深みと瀬があり、城のすぐまわりには深みが無い', !!形 && !!城場.渡り && 城の深み && 近深 === 0, `城のまわりの深み ${近深}`);
  A.筋書きを解く(); A.setBattleMap(null);
}

/* 一隊を (x0, y0) から (x1, y1) へ歩かせる。渡った所の地の名・深みに居た刻・着いたか・まっすぐの筋からの外れ。
   采配 なら、委ねた隊として、道さがしの道に沿って歩ませる */
const 歩かせる = (場, x0, y0, x1, y1, 限, 采配 = false) => {
  const c = 隊を('P', 1, x0, y0, Math.atan2(y1 - y0, x1 - x0)), 遠 = 隊を('E', 9, x0 < 2600 ? 5200 : 110, y0 < 1770 ? 3430 : 110); 遠.order = '守備';
  const b = 戦を([c], [遠]); A.issueOrder(b, c, { order: '移動', tx: x1, ty: y1 }); if (采配) { c.auto = true; c.wp = (A.野の道(x0, y0, x1, y1) || []).slice(); if (c.wp.length) { c.tx = c.wp[0].x; c.ty = c.wp[0].y; } } const 記 = { 渡: null, 深組: new Map(), 長: 0, 着: 0, 止: 0, 外: 0 }, 筋長 = Math.hypot(x1 - x0, y1 - y0); let 前 = [c.x, c.y], 止刻 = 0;
  for (let k = 0; k < 限 * 5 && !b.result; k++) {
    b.aiClock = 1e9; A.stepBattle(b, 0.2); 記.外 = Math.max(記.外, Math.abs((c.x - x0) * (y1 - y0) - (c.y - y0) * (x1 - x0)) / 筋長); const t = A.terrainAt(c.x, c.y); if (場.水際(c.x, c.y) < 0) { if (!記.渡 || t !== 'ogawa') 記.渡 = t === 'fukami' ? '深み' : t === 'ford' ? '瀬' : t === 'bridge' || t === 'road' ? '橋' : 記.渡 || t; }
    for (const q of c.squads) { const v = 水の底(A.terrainAt(q.x, q.y)) ? (記.深組.get(q) || 0) + 0.2 : 0; 記.深組.set(q, v); if (v > 記.長) 記.長 = v; }
    if (Math.hypot(c.x - 前[0], c.y - 前[1]) < 1 && Math.hypot(c.x - x1, c.y - y1) > 60) { 止刻 += 0.2; if (止刻 > 記.止) 記.止 = 止刻; } else 止刻 = 0; 前 = [c.x, c.y];
    if (Math.hypot(c.x - x1, c.y - y1) < 40) { 記.着 = b.t; break; } }
  return 記;
};

console.log('■ 二、川の渡り方');
{
  const 場 = 盤('maebashi--fukaya'), 実 = 場.実, W = 実.FW, H = 実.FH, 広 = 実.川.map((r, 番) => ({ r, 番 })).filter(({ r }) => r.幅 >= A.深みの幅), 口ら = [...(実.瀬 || []).map((g) => [g.x, g.y]), ...場.橋ら.map((b) => [b.cx, b.cy])];
  const 近い口 = (x, y) => Math.min(...口ら.map(([a, b]) => Math.hypot(a - x, b - y))), 近く = [], 遠く = [];
  for (const { r } of 広) for (let i = 6; i + 6 < r.節.length; i += 3) {
    const [x, y] = r.節[i], [ax, ay] = r.節[i - 2], [bx, by] = r.節[i + 2], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, 離 = 170; if (A.terrainAt(x, y) !== 'fukami') continue;
    const P = [x + nx * 離, y + ny * 離], Q = [x - nx * 離, y - ny * 離]; if ([P, Q].some(([a, b]) => a < 260 || b < 260 || a > W - 260 || b > H - 260 || 水の底(A.terrainAt(a, b)))) continue;
    if (広.some(({ r: o }) => o !== r && o.節.some(([a, b]) => Math.hypot(a - x, b - y) < 330))) continue; const d = 近い口(x, y); if (d > 120 && d < 190) 近く.push([P, Q]); else if (d > 300) 遠く.push([P, Q]); }
  const 選 = (ls, n) => ls.filter((_, i) => i % Math.max(1, Math.floor(ls.length / n)) === 0).slice(0, n), 近記 = 選(近く, 5).map(([P, Q]) => 歩かせる(場, ...P, ...Q, 90, true)), 遠記 = 選([...遠く, ...近く], 6).map(([P, Q]) => 歩かせる(場, ...P, ...Q, 90));
  const 述 = (rs) => rs.map((r) => `${r.渡 || '渡らず'}${r.着 ? r.着.toFixed(0) + '秒' : '着かず'}（深み${r.長.toFixed(0)}秒）`).join('・');
  確('委ねた隊は、近くの橋か瀬へ回って渡る', 近記.length >= 3 && 近記.every((r) => r.渡 === '瀬' || r.渡 === '橋'), 述(近記));
  確('手ずから指した隊は、橋や瀬へ回らず、深みをまっすぐ渉る', 遠記.length >= 4 && 遠記.filter((r) => r.渡 === '深み').length >= 遠記.length * 0.6 && 遠記.every((r) => r.外 < 110), 述(遠記) + `　筋からの外れ ${遠記.map((r) => r.外.toFixed(0)).join('・')}歩`);
  確('どちらでも、向こう岸の行き先へ着く', [...近記, ...遠記].every((r) => r.着 > 0));
  確('水の中で立ち止まらない（ひと組が深みに居続けるのは十五秒まで）', [...近記, ...遠記].every((r) => r.長 <= 15 && r.止 < 6), `いちばん長い組 ${Math.max(...[...近記, ...遠記].map((r) => r.長)).toFixed(1)}秒`);
  A.筋書きを解く();
}

console.log('■ 三、坂の足');
{
  const 場 = 盤('kosokabe--aki'), 割 = 場.坂の割, 数 = (v) => v.toFixed(2);
  確('登りは、急なほど遅い（一割でおよそ七割、二割で五割、三割で三割五分）', Math.abs(割(0.1) - 0.70) < 0.02 && Math.abs(割(0.2) - 0.50) < 0.02 && Math.abs(割(0.3) - 0.35) < 0.02, `${数(割(0.1))}・${数(割(0.2))}・${数(割(0.3))}`);
  確('緩い下りは、平地より少し速い（一割まで）', 割(-0.03) > 1.03 && 割(-0.1) > 1.05 && 割(-0.1) <= 1.101, `${数(割(-0.03))}・${数(割(-0.1))}`);
  確('急な下りは、転ばぬように遅くなる', 割(-0.25) < 0.9 && 割(-0.35) < 割(-0.25), `${数(割(-0.25))}・${数(割(-0.35))}`);
  確('平らな所では、足は変わらない', 割(0) === 1);
  /* 盤の上の坂で、登りと下りの足をじかに見る */
  let 登 = 0, 下 = 0, n = 0; const W = A.FIELD.w, H = A.FIELD.h; for (let k = 0; k < 4000 && n < 60; k++) { const x = 300 + Math.random() * (W - 600), y = 300 + Math.random() * (H - 600), a = Math.random() * 6.283, ux = Math.cos(a), uy = Math.sin(a), g = (場.丈(x + ux * 30, y + uy * 30) - 場.丈(x - ux * 30, y - uy * 30)) / 60; if (g < 0.09 || g > 0.13) continue; n++; 登 += 場.坂(x, y, ux, uy); 下 += 場.坂(x, y, -ux, -uy); }
  確('盤の上でも、同じ坂を登るより下るほうが速い', n >= 40 && 登 / n < 0.75 && 下 / n > 1.05, `登り ${数(登 / n)}・下り ${数(下 / n)}（${n} か所）`);
  A.筋書きを解く();
}

console.log('■ 四、高みの利');
{
  const 場 = 盤('kosokabe--aki'), W = A.FIELD.w, H = A.FIELD.h, 地ら = ['plain', 'road', 'ta', 'kusayama', 'kyushamen'];
  let 逆 = true, 上限 = true, 合い = 0, n = 0; for (let k = 0; k < 600; k++) { const x = 300 + Math.random() * (W - 600), y = 300 + Math.random() * (H - 600), a = Math.random() * 6.283, L = 24, X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L, v = A.高低の段(X, Y, x, y), w = A.高低の段(x, y, X, Y); if (Math.abs(v + w) > 1e-6) 逆 = false; if (Math.abs(v) > 2) 上限 = false; const mx = (x + X) / 2, my = (y + Y) / 2, g = (場.丈(mx + Math.cos(a) * 60, my + Math.sin(a) * 60) - 場.丈(mx - Math.cos(a) * 60, my - Math.sin(a) * 60)) / 120; n++; if (Math.abs(Math.max(-2, Math.min(2, g / 0.1)) - v) < 0.02) 合い++; }
  確('段は、二組のあいだの傾き一割を一段とし、二段で頭を打つ。上と下で正負が逆になる', 逆 && 上限 && 合い === n, `${合い}／${n}`);
  const 文 = fs.readFileSync(path.join(ROOT, 'src', 'battle', 'engine.js'), 'utf8');
  確('上から下へ打つときだけ、攻めの利と守りの弱りが両方掛かる（一段一.二五倍・二段一.五四倍）', /高差 = clamp\(高低の段\(q\.x, q\.y, melee\.e\.x, melee\.e\.y\), 0, 2\), 攻めの利 = 1 \+ 高差 \* 0\.12, 守りの弱り = 1 \+ 高差 \* 0\.12;/.test(文) && /const 高みの利 = 攻めの利 \* 守りの弱り;/.test(文) && Math.abs(1.12 * 1.12 - 1.2544) < 1e-9 && Math.abs(1.24 * 1.24 - 1.5376) < 1e-9);
  /* 同じ強さの二隊を、傾き二割ほどの坂の上と下で当てる */
  const 当てる = (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0), P = 隊を('P', 1, x0, y0, a), E = 隊を('E', 2, x1, y1, a + Math.PI); for (const c of [P, E]) { c.formation = '横陣'; c.squads.forEach((q) => { q.type = 'yari'; }); A.placeSquads(c, true); }
    const b = 戦を([P], [E]); P.order = E.order = '接戦'; P.tx = x1; P.ty = y1; E.tx = x0; E.ty = y0; const p0 = 兵ら(P), e0 = 兵ら(E); let 噛 = 0; for (let t = 0; t < 260 && !b.result && 噛 < 35; t += 0.2) { A.stepBattle(b, 0.2); if (P.squads.some((q) => q.engaged)) 噛 += 0.2; } return 噛 > 15 ? [p0 - 兵ら(P), e0 - 兵ら(E)] : null; };
  let 下損 = 0, 上損 = 0, 番数 = 0; for (let k = 0; k < 20000 && 番数 < 8; k++) { const L = 170, x0 = 300 + Math.random() * (W - 600), y0 = 300 + Math.random() * (H - 600), a = Math.random() * 6.283, x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; if (x1 < 250 || y1 < 250 || x1 > W - 250 || y1 > H - 250) continue; const g = (場.丈(x1, y1) - 場.丈(x0, y0)) / L; if (g < 0.17 || g > 0.27) continue; let 良 = true; for (let i = -4; i <= 14 && 良; i++) for (const s of [-60, 0, 60]) if (!地ら.includes(A.terrainAt(x0 + (x1 - x0) * i / 10 - Math.sin(a) * s, y0 + (y1 - y0) * i / 10 + Math.cos(a) * s))) { 良 = false; break; } if (!良) continue; const r = 当てる(x0, y0, x1, y1); if (r) { 下損 += r[0]; 上損 += r[1]; 番数++; } }
  確('同じ強さの二隊を傾き二割ほどの坂で当てると、下の隊のほうが二割より多く余計に失う', 番数 >= 6 && 下損 > 上損 * 1.2, `下の損じ ${下損.toFixed(0)}・上の損じ ${上損.toFixed(0)}（${(下損 / 上損).toFixed(2)} 倍、${番数} 番）`);
  A.筋書きを解く();
}

console.log('■ 五、集落');
{
  const T = A.TERRAIN; 盤('maebashi--fukaya'); 確('集落と森では足が四割に落ち、見つかる隔たりは集落で平地の半分、森はもっと短い', A.野の足('village') === 0.4 && A.野の足('forest') === 0.4 && A.野の足('wood') < 0.7 && T.village.sight === T.plain.sight / 2 && T.forest.sight < T.village.sight); A.筋書きを解く();
  for (const 名 of ['maebashi--fukaya', 'kannonji--sakamoto']) { const 場 = 盤(名), 家 = 場.実.家.filter((h) => h.x > 60 && h.y > 60 && h.x < 場.実.FW - 60 && h.y < 場.実.FH - 60); let 内 = 0, 数 = 0, 隙 = 0, 隙数 = 0;
    for (const h of 家) { for (let k = 0; k < 8; k++) { const t = A.terrainAt(h.x + Math.cos(k * 0.785) * 30, h.y + Math.sin(k * 0.785) * 30); if (['road', 'bridge', 'ford', 'ogawa', 'fukami', 'deep'].includes(t)) continue; 数++; if (t === 'village') 内++; } const 隣 = 家.filter((o) => o !== h && Math.hypot(o.x - h.x, o.y - h.y) < 85); for (const o of 隣) { const t = A.terrainAt((h.x + o.x) / 2, (h.y + o.y) / 2); if (['road', 'bridge', 'ford', 'ogawa', 'fukami', 'deep'].includes(t)) continue; 隙数++; if (t === 'village') 隙++; } }
    確(`${名}：家のまわりと家のあいだは、切れ目のない集落`, 家.length > 30 && 内 >= 数 * 0.99 && 隙 >= 隙数 * 0.99, `まわり ${内}／${数}・あいだ ${隙}／${隙数}`); A.筋書きを解く(); }
}

console.log('■ 六、分遣は、立っている所から分かれる');
{
  const 場 = 盤('kosokabe--aki'); const c = 隊を('P', 1, 2600, 1500, 0, 1500), e = 隊を('E', 2, 3400, 1500, Math.PI, 1500); const b = 戦を([c], [e]); c.squads.forEach((q, i) => { q.type = i % 3 ? 'yari' : 'kiba'; }); A.placeSquads(c, true);
  const 前 = new Map(c.squads.map((q) => [q, [q.x, q.y]])), d = A.makeDetachment(b, c, '騎馬側面攻撃'), 跳 = d ? Math.max(...d.squads.map((q) => Math.hypot(q.x - 前.get(q)[0], q.y - 前.get(q)[1]))) : 1e9;
  確('騎馬の分遣が出ても、組はいまの所から動かない', !!d && 跳 < 0.5, d ? `${d.squads.length} 組・跳び ${跳.toFixed(1)}歩` : '出ず');
  const 中 = d ? [d.squads.reduce((t, q) => t + q.x, 0) / d.squads.length, d.squads.reduce((t, q) => t + q.y, 0) / d.squads.length] : [0, 0]; 確('分遣の中どころは、分かれた組のまん中', !!d && Math.hypot(d.x - 中[0], d.y - 中[1]) < 1); A.筋書きを解く();
}

console.log('■ 七、海と湖へ踏み込まない');
{
  const 場 = 盤('kosokabe--aki'), W = A.FIELD.w, H = A.FIELD.h; 確('海のある盤だと分かっている', 場.海 === true);
  /* まっすぐ行けば海を横切る二つの陸を拾い、歩かせる */
  const 組ら = []; for (let k = 0; k < 40000 && 組ら.length < 4; k++) { const x0 = 250 + Math.random() * (W - 500), y0 = 250 + Math.random() * (H - 500), a = Math.random() * 6.283, L = 700 + Math.random() * 500, x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; if (x1 < 250 || y1 < 250 || x1 > W - 250 || y1 > H - 250) continue; let 海 = 0; for (let i = 0; i <= 40; i++) if (A.terrainAt(x0 + (x1 - x0) * i / 40, y0 + (y1 - y0) * i / 40) === 'deep') 海++; if (海 < 4 || 海 > 20) continue; const 陸 = ([x, y]) => { for (let k = 0; k < 12; k++) if (水の底(A.terrainAt(x + Math.cos(k * 0.524) * 110, y + Math.sin(k * 0.524) * 110))) return false; return true; }; if (!陸([x0, y0]) || !陸([x1, y1]) || 組ら.some((q) => Math.hypot(q[0] - x0, q[1] - y0) < 300)) continue; 組ら.push([x0, y0, x1, y1]); }
  let 踏 = 0, 着 = 0; for (const [x0, y0, x1, y1] of 組ら) { const c = 隊を('P', 1, x0, y0, 0, 600), 遠 = 隊を('E', 9, x0 < W / 2 ? W - 120 : 120, 400), b = 戦を([c], [遠]); 遠.order = '守備'; A.issueOrder(b, c, { order: '移動', tx: x1, ty: y1 }); for (let k = 0; k < 900 && !b.result; k++) { A.stepBattle(b, 0.2); if (A.terrainAt(c.x, c.y) === 'deep') 踏++; if (Math.hypot(c.x - x1, c.y - y1) < 60) { 着++; break; } } }
  確('海の向こうへ動けと命じると、岸に沿って回り、海へは入らない', 組ら.length >= 2 && 踏 === 0 && 着 >= Math.ceil(組ら.length * 0.5), `${組ら.length} 通り・着いた ${着}・海の上に居た刻み ${踏}`);
  /* 海ぎわで崩れた隊 */
  let 溺 = 0, 数 = 0; for (const [x0, y0] of 組ら) { const c = 隊を('P', 1, x0, y0, 0, 600), e = 隊を('E', 2, x0 + 200, y0, Math.PI, 900), b = 戦を([c], [e]); e.order = '接戦'; e.tx = x0; e.ty = y0; c.morale = 6; c.routed = true; 数++; for (let k = 0; k < 250 && !b.result; k++) { A.stepBattle(b, 0.2); if (!c.dead && !c.destroyed && A.terrainAt(c.x, c.y) === 'deep') { 溺++; break; } } }
  確('海ぎわで崩れた隊も、海へは逃げ込まない', 数 >= 2 && 溺 === 0, `${数} 隊・入った ${溺}`); A.筋書きを解く();
}

console.log('■ 八、布陣で深みをまたがない');
{
  const 場 = 盤('maebashi--fukaya'), 実 = 場.実; let 寄 = 0, 置 = 0, 跨 = 0, 沈 = 0, 数 = 0;
  for (const r of 実.川) if (r.深み) for (let i = 8; i + 8 < r.節.length; i += 9) for (const 側 of [-1, 0, 1]) { const [x, y] = r.節[i], [ax, ay] = r.節[i - 2], [bx, by] = r.節[i + 2], l = Math.hypot(bx - ax, by - ay) || 1, X = x - (by - ay) / l * 側 * 45, Y = y + (bx - ax) / l * 側 * 45; if (X < 400 || Y < 400 || X > 実.FW - 400 || Y > 実.FH - 400 || 数 > 90) continue; 数++; const c = 隊を('P', 1, 2600, 1800, 側 * 0.7, 1200), 答 = A.陸に置く(c, X, Y); if (答 === '寄せた') 寄++; else if (答 === null) 置++; if (c.squads.some((q) => 水の底(A.terrainAt(q.x, q.y)))) 沈++; if (答 === '寄せた' && c.squads.some((q) => 場.渡り.跨ぐ所(c.x, c.y, q.x, q.y) >= 0)) 跨++; }
  確('川の深みのそばに置くと、またがない所へ寄せる', 数 >= 20 && 寄 > 0 && 寄 + 置 === 数 && 跨 === 0, `${数} 所・寄せた ${寄}・そのまま ${置}`); 確('組が深みの中に置かれない', 沈 === 0, `${沈}`); A.筋書きを解く();
  const 海 = 盤('odawara--tamanawa'), c = 隊を('P', 1, 2600, 1200); let 沖 = null; for (let y = 3400; y > 2000 && !沖; y -= 40) for (let x = 400; x < 4900; x += 80) if (A.terrainAt(x, y) === 'deep') { 沖 = [x, y]; break; } 確('海の上は断る', !!沖 && A.陸に置く(c, ...沖) === '水'); A.筋書きを解く();
}

console.log('■ 九、身を隠せる地');
{ 盤('ouchi--takamine'); const W = A.FIELD.w, H = A.FIELD.h, 見 = {}, b = 戦を([隊を('P', 1, 900, 1200)], [隊を('E', 2, 4600, 1200)]);      /* 自軍に近い半分だけを見る */
  for (let k = 0; k < 40000; k++) { const x = 100 + Math.random() * (W * 0.45), y = 100 + Math.random() * (H - 200), t = A.terrainAt(x, y); if (見[t] == null) 見[t] = A.伏せられる地(b, x, y, 'P'); } 確('森・林・集落・山の森には伏せられ、平地・田・川には伏せられない', ['forest', 'wood', 'village', 'yamamori'].every((t) => 見[t] === true) && ['plain', 'ta', 'fukami', 'ford', 'road', 'deep'].every((t) => !見[t]), Object.entries(見).filter(([, v]) => v).map(([t]) => t).join('・')); A.筋書きを解く(); }

console.log('■ 十、説明書');
{ const 文 = JSON.stringify(A.説明書); 確('深み・浅瀬・坂・高みの利・集落の決まりを述べている', ['橋と浅瀬のほかが深み', '足は平地の二十五分の一に落ち', '手ずから命じた隊は、川もまっすぐに渡る', '一割まで速くなり', '一.二五倍', '一.五四倍', '四十五歩までをひとつづきの集落', '川の深みをまたぐ所に置いた隊'].every((w) => 文.includes(w))); 確('古い値（丘の戦う力一.一五・山の一.二八）を残していない', !/戦う力一\.一五|戦う力一\.二八/.test(文)); }

console.log(咎.length ? `\nエラー: ${咎.join(' / ')}` : '\nエラー: なし');
if (咎.length) process.exit(1);
