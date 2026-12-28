/* 門攻めの並びと、門ごしの矢（GDD 9.3）。

   遊ぶ人の申し出：「せっかく破城槌で門を叩く様子が見えていたのですが、途中からさっと後方に逃げて弓等だけで攻撃をするように
   なりました。あと、弓で門を攻撃しているような感じですね。…見え方としては、破城槌や槍隊が門前で門を壊す様子があり、後方から
   弓隊が門を守っている敵兵に矢を撃ちかけるという隊列と行動になるべきです。弓兵による攻撃は敵兵自体の損傷となるも、門を隔てて
   いるので限定的にしてほしいです。」

   もとは、門に取り付いた隊も陣形の席のまま立っていた。隊の芯は枡形の中に立つが、五十人組は陣の形のまま堀と塀に押されて散り、
   弓鉄砲の組が槍の組より門の近くに立つことさえあった（稲葉山城で測ると、門までの隔たりは弓鉄砲が平均五十八歩、槍が八十歩）。
   門の傷みは弓鉄砲も含めた隊の総勢で数え、しかも門まで四百五十歩余りの所から削れ始めていた。そのうえ疲れが七割に達するたびに
   隊ごと入れ替わる決まりなので、破城槌の隊は着いて五秒ほどで後ろへ下がった。

   ここで決めるのは三つ。
     ・席 … 取り付いた隊の組の立ち所。槍の組は門の前（枡形の中）と、その後ろ（堀の橋の上。内の門なら枡形の口の外）に列を成し、
       あふれた槍の組は堀の外の岸に並ぶ。弓・鉄砲の組は、そのまた後ろに横へ広く並ぶ。騎馬の組はいちばん後ろに控える
     ・打つ手 … 門を打つのは、門の前に着いた槍の組（と槌）だけ。その後ろの槍の組は、交代の人手として数える。弓・鉄砲は数えない
     ・門ごしの矢 … 後ろの弓の組は、門のすぐ内で守る城方へ、門の上を越して射かける。門と塀に遮られるので、野で射るときの
       二割ほどしか当たらない
   隊の代表点（将と旗）の立ち所は、これまでどおり門の前（engine.js 城門を破る）。

   絵だけの話ではなく盤の決まりなので、乱数は引かない（組ごとに決まった散らばり）。数はすべて仮。 */
import { axisOf, fromUV, toUV, gateOpenU, 枡形の切れ目, 見通せる } from "./castleMap.js";
import { ROW, SP } from "./corps.js";
import { ARM_STATS, passable, terrainAt } from "./field.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---- 決めごと（値は仮） ---- */
export const 門の陰 = 0.3;                 // 門ごしの矢の当たり。野で射るときの割
export const 門ごしの届き = 1.35;          // 門ごしの矢は高く射上げるので、野の射程より遠くへ落ちる（弓だけ。鉄砲は門を越して撃てない）
export const 門ごしの間 = 1.6;             // 射上げる矢の間（野で射る間の倍）
export const 槌の疲れの限り = 60;          // 槌の隊は隊の内で担ぎ手を替えながら打ち続けるので、疲れはここで止まる
export const 門の疲れ秒 = 1.3;             // 門を打つ隊の疲れ（一秒に）。七割で次の隊と入れ替わるので、槌の無い隊は五十秒余り打つ
export const 席への足 = 0.62;              // 席へ寄せる足。楯を並べて寄せるので、野を歩く足の六割ほど（engine.js 寄せ道 と同じほど）
const 詰め = SP - 1;                       // 枡形の中の横の間（歩）
const 段 = ROW + 1;                        // 列と列の間（歩）
const 射の段 = ROW + 3;
const 横の数 = 9;                          // 岸に並ぶ列の、横の組の数

/* 組を置けない地（堀・川の深み・海・塀） */
const 立てぬ = { moat: 1, karabori: 1, deep: 1, fukami: 1, ford: 1, wall: 1, gate: 1, tower: 1 };

/* ---- 門の寸法 ----
   v は塀の線から外への隔たり（曲輪の芯から測る。塀の外の面は a.half + t）、u は塀に沿う隔たり。 */
function 寸法を測る(m, l, g) {
  const a = axisOf(l, g), t = m.t, 出 = !!g.出城, 枡 = !出 && g.masu > 0;
  const v0 = a.half + t;                                     // 門の外の面
  const v1 = 枡 ? v0 + g.masu : v0;                          // 枡形の内の奥行きの端
  const v2 = 枡 ? v1 + t : v0;                               // 枡形の正面の塀の外の面
  const gL = g.off - g.w / 2, gR = g.off + g.w / 2;
  /* 枡形の口のうち、枡形の内へ抜けられる幅（castleMap.js routeToCastleGate と同じ取り方） */
  let 口0 = gL, 口1 = gR;
  if (枡) { const [c0, c1] = 枡形の切れ目(g); 口0 = g.open > 0 ? c0 : gL + t / 2; 口1 = g.open > 0 ? gR - t / 2 : c1; }
  /* 堀の内の際と外の際。内の門（と、堀の無い城）には無い */
  let 堀外 = null;
  if (出) 堀外 = v0 + (l.堀 || 0);
  else if (g.layer === 0 && m.moat && m.moat.band > 0) 堀外 = v2 + 8 + m.moat.band;
  /* 内の門の前は、ひとつ外の曲輪の帯。外の塀の内の面まで */
  let 限 = Infinity;
  if (!出 && g.layer > 0) {
    const o = m.layers[g.layer - 1];
    限 = (a.along === "x" ? o.hh + a.sgn * ((o.oy || 0) - a.oy) : o.hw + a.sgn * ((o.ox || 0) - a.ox)) - 10;
  }
  return { a, t, 出, 枡, v0, v1, v2, gL, gR, 口0, 口1, 口: (口0 + 口1) / 2, 開: gateOpenU(g), 堀外, 限,
    向き: Math.atan2(a.along === "x" ? -a.sgn : 0, a.along === "x" ? 0 : -a.sgn) };      // 門の正面から内へ向かう向き
}
const 寸の控え = new WeakMap();
const 寸法 = (m, l, g) => { let e = 寸の控え.get(g); if (!e || e.m !== m) 寸の控え.set(g, e = { m, D: 寸法を測る(m, l, g), 席: new Map() }); return e.D; };

/* ---- 席 ----
   { 打: [席…]（前の列から順に）, 射: [席…], 控: [席…] }。席は { u, v, x, y, 段, 内, 向 }。内 … 枡形の中か（出城なら門のすぐ前か）。
   向 … 立って向く向き。岸段 … 橋の上に収まらない槍の組が、岸に並ぶ列の数（隊の大きさで変わる。その分、弓の列は後ろへ下がる）。
   門と岸段ごとに一度だけ作って覚える（門が破れれば使わない） */
function 門の席ら(m, l, g, 岸段) {
  const D = 寸法(m, l, g), 覚 = 寸の控え.get(g).席;
  if (覚.has(岸段)) return 覚.get(岸段);
  const { a } = D, 点 = (u, v) => fromUV(m, a, u, v), 奥 = 点(g.off, a.half - 14);
  const 口外 = 点(D.枡 ? D.口 : g.off, D.v2 + 6);              // ここから見通せる所にだけ置く（塀や矢倉の向こうへ置かない）
  const 置けるか = (p) => passable(p.x, p.y) && !立てぬ[terrainAt(p.x, p.y)];
  /* 一列ぶん。真ん中の席から先に埋まるように並べる（人数が足りない列でも、門の正面に寄って立つ） */
  const 並べる = (先, 芯, 列数, 間, v, 段番, 内, 見る, 正面) => {
    const 番 = Array.from({ length: 列数 }, (_, k) => k - (列数 - 1) / 2).sort((p, q) => Math.abs(p) - Math.abs(q) || p - q);
    for (const k of 番) {
      const u = 芯 + k * 間, p = 点(u, v);
      if (!内 && (!置けるか(p) || (見る && !見通せる(口外.x, 口外.y, p.x, p.y)))) continue;
      先.push({ u, v, x: p.x, y: p.y, 段: 段番, 内: !!内, 向: 正面 ? D.向き : Math.atan2(奥.y - p.y, 奥.x - p.x) });
    }
  };
  const 打 = [], 射 = [], 控 = [];
  let 段番 = 0, v;
  /* 一、門の前。枡形の中に二列（前の兵が扉に手の届く所と、そのすぐ後ろ） */
  const 内幅 = D.枡 ? g.w - D.t - 4 : g.w * 1.6 - 10, 内列 = Math.max(1, Math.floor((内幅 + 2) / 詰め));
  if (D.枡) {
    並べる(打, g.off, 内列, 詰め, D.v0 + 10.5, 段番++, true, false, true);
    if (g.masu >= 30) 並べる(打, g.off, 内列, 詰め, D.v0 + 10.5 + 段, 段番++, true, false, true);
    v = D.v2 + 12;
  } else {
    並べる(打, g.off, 内列, 詰め, D.v0 + 11, 段番++, true, false, true);
    v = D.v0 + 11 + 段;
  }
  /* 二、その後ろの槍の列。外の門は橋（土橋）の上、内の門は枡形の口の外 */
  const 橋芯 = D.出 ? g.off : D.開, 橋列 = Math.max(2, Math.floor((g.w * 1.6 - 8) / SP));
  if (D.堀外 != null) { for (; v <= D.堀外 + 4; v += 段) 並べる(打, 橋芯, 橋列, SP, v, 段番++, false, false, true); v = D.堀外 + 16; }
  else { 並べる(打, 橋芯, 橋列, SP, v, 段番++, false, true, true); v += 段; }
  const 橋まで = 打.length;
  /* 三、橋に収まらない槍の組。堀の外の岸（内の門は曲輪の帯）に、横へ広く */
  const 射芯 = g.off * 0.35 + 橋芯 * 0.65, 末 = () => (Number.isFinite(D.限) ? D.限 - 2 * 射の段 : Infinity);
  for (let k = 0; k < 岸段 && v <= 末(); k++, v += 段) 並べる(打, 射芯, 横の数, SP, v, 段番++, false, true, false);
  /* 四、弓・鉄砲、五、騎馬。帯が浅ければ、入るだけの列にする */
  const 足す = (先, v始, 段数, ずらす) => { let k = 0; for (; k < 段数; k++) { const vk = v始 + k * 射の段; if (vk > D.限) break; 並べる(先, 射芯 + (ずらす && k % 2 ? SP / 2 : 0), 横の数, SP, vk, k, false, true, false); } return v始 + k * 射の段; };
  const 射末 = 足す(射, v + 4, 4, true);
  足す(控, 射末 + 4, 6, false);
  if (!控.length) for (const s of 射.slice(-横の数)) 控.push({ ...s });
  const 席 = { 打, 射, 控, D, 橋まで, 奥: 射末 };
  覚.set(岸段, 席);
  return 席;
}

/* 組の役。槍は打つ手、弓・鉄砲は射手、騎馬は控え。槍のいない隊は騎馬が馬を下りて打ち、騎馬もいなければ弓鉄砲の者が掛矢で打つ */
const 射るか = (q) => ARM_STATS[q.type].range > 0;
export function 組の役ら(c) {
  let 槍 = 0, 馬 = 0;
  for (const q of c.squads) if (q.men > 0) { if (q.type === "yari") 槍++; else if (q.type === "kiba") 馬++; }
  const 打種 = 槍 ? "yari" : 馬 ? "kiba" : null;
  return (q) => (打種 == null || q.type === 打種 ? "打" : 射るか(q) ? "射" : "控");
}

/* 打つ手になる者の人数（槍の組。いなければ上の決まりのとおり） */
export function 打ち手の数(c) { const 役 = 組の役ら(c); let n = 0; for (const q of c.squads) if (q.men > 0 && 役(q) === "打") n += q.men; return n; }

/* 席に就く頃か。隊の芯が、堀（内の門なら枡形の口）の外の百二十歩の内まで来たら就く。そこまでは陣形のまま寄せる */
export function 席に就く頃か(m, l, g, c) {
  const D = 寸法(m, l, g), p = toUV(D.a, c.x - m.cx, c.y - m.cy), 端 = (D.堀外 != null ? D.堀外 : D.v2) + 120;
  return p.v > D.a.half - 10 && p.v < 端 && Math.abs(p.u - D.開) < 320;
}

/* 取り付いた隊の組に席を割り振る。いちど着いた席は替えない。前の列の組が討たれて空けば、すぐ後ろの列のいちばん近い組が
   一つ前へ詰める（そのまた後ろも順に詰める）。席の足りない組は、いちばん後ろの控えに重ねて置く */
export function 門攻めに就く(b, m, l, g, c) {
  const 生 = c.squads.filter((q) => q.men > 0), 今 = c.門席;
  if (今 && 今.門 === g && 今.数 === 生.length && 今.図 === m) return;
  const 役 = 組の役ら(c), 初 = !(今 && 今.門 === g && 今.図 === m);
  /* 岸に並ぶ槍の列の数は、就いたときに一度だけ決める（討たれて減っても、弓の列を動かさない） */
  let 岸段 = 初 ? 0 : 今.岸段;
  if (初) { const n = 生.filter((q) => 役(q) === "打").length, 余 = n - 門の席ら(m, l, g, 0).橋まで; 岸段 = clamp(Math.ceil(余 / 横の数), 0, 5); }
  const S = 門の席ら(m, l, g, 岸段), a = S.D.a;
  if (初) for (const q of c.squads) q.門席 = null;
  for (const q of c.squads) if (!(q.men > 0)) q.門席 = null;
  const 群 = { 打: [], 射: [], 控: [] };
  for (const q of 生) {
    const 名 = 役(q);
    if (q.門席 && q.門席.役 !== 名) q.門席 = null;
    群[名].push(q);
  }
  const uv = (q) => toUV(a, q.x - m.cx, q.y - m.cy);
  const 余り = [];
  for (const 名 of ["打", "射", "控"]) {
    const 席ら = S[名], 塞 = new Map();
    for (const q of 群[名]) if (q.門席 && q.門席.番 >= 0) 塞.set(q.門席.番, q);
    /* まだ席の無い組：門に近い組から、前の席へ。同じ列の中では、横の並びの順を保つ（行き違わない） */
    const 無 = 群[名].filter((q) => !q.門席).map((q) => ({ q, p: uv(q) })).sort((x, y) => x.p.v - y.p.v || x.p.u - y.p.u);
    const 空 = []; for (let i = 0; i < 席ら.length && 空.length < 無.length; i++) if (!塞.has(i)) 空.push(i);
    for (let i = 0; i < 空.length;) {
      let j = i; while (j < 空.length && 席ら[空[j]].段 === 席ら[空[i]].段) j++;
      const 組 = 無.slice(i, j).sort((x, y) => x.p.u - y.p.u), 所 = 空.slice(i, j).sort((x, y) => 席ら[x].u - 席ら[y].u);
      組.forEach(({ q }, k) => { q.門席 = { ...席ら[所[k]], 役: 名, 番: 所[k] }; 塞.set(所[k], q); });
      i = j;
    }
    for (const { q } of 無.slice(空.length)) 余り.push(q);
    /* 前の席の空きを、後ろの列から詰める */
    for (let i = 0; i < 席ら.length; i++) {
      if (塞.has(i)) continue;
      let 良 = null, 近 = Infinity, 列 = null;
      for (let k = i + 1; k < 席ら.length; k++) {
        if (席ら[k].段 <= 席ら[i].段) continue;
        if (列 != null && 席ら[k].段 !== 列) break;                 // すぐ後ろの、組のいる列だけを見る
        const q = 塞.get(k); if (!q) continue;
        列 = 席ら[k].段; const d = Math.abs(席ら[k].u - 席ら[i].u); if (d < 近) { 近 = d; 良 = q; }
      }
      if (!良) continue;
      塞.delete(良.門席.番); 良.門席 = { ...席ら[i], 役: 名, 番: i }; 塞.set(i, 良);
    }
  }
  if (余り.length) {
    /* 席の足りない組は、いちばん後ろの席の列に重ねる */
    const 末 = (S.控.length ? S.控 : S.射.length ? S.射 : S.打), n = Math.min(末.length, 横の数);
    余り.forEach((q, i) => { const s = 末[末.length - 1 - (i % Math.max(1, n))]; if (s) q.門席 = { ...s, 役: 役(q), 番: -1 - i }; });
  }
  c.門席 = { 門: g, 図: m, 数: 生.length, 岸段, 向き: S.D.向き, 守: 初 ? null : 今.守, 守刻: 初 ? -1 : 今.守刻 };
}
export function 門席を解く(c) {
  if (!c.門席) return;
  c.門席 = null;
  for (const q of c.squads) { q.門席 = null; q.席見 = null; }
}

/* 席へ歩く途中の寄り道。枡形の中の席へは、枡形の口を通って入る（まっすぐ歩くと正面の塀に当たる）。要らなければ null */
export function 門席への道(m, l, g, x, y, 席) {
  if (g.出城 || !(g.masu > 0) || g.broken) return null;
  const D = 寸法(m, l, g);
  const p = toUV(D.a, x - m.cx, y - m.cy), 中 = p.v < D.v2 - 1 && p.v > D.a.half && p.u > D.gL && p.u < D.gR;
  const 塀中 = p.v >= D.v1 - 1 && p.v < D.v2 + 1 && p.u > D.口0 - 4 && p.u < D.口1 + 4;   // 口（塀の切れ目）を抜けているところ
  /* 口の筋。組は行き先の五歩ほど手前で足を止めるので、筋に入ったと見るのは六歩半の内（三歩では、口の脇で止まり続けた） */
  const 半 = Math.max(0, (D.口1 - D.口0) / 2 - 8), 筋 = clamp(p.u, D.口 - 半, D.口 + 半), 筋の内 = Math.abs(p.u - 筋) < 6.5;
  if (席.内) {
    if (中 && !塀中) return null;                                    // もう枡形の中
    if (塀中 || 筋の内 && p.v < D.v2 + 14) return fromUV(m, D.a, 筋, D.v1 - 9);
    return fromUV(m, D.a, 筋, D.v2 + 7);
  }
  if (!中 && !塀中) return null;                                     // 枡形の外から外へ
  if (塀中 || 筋の内) return fromUV(m, D.a, 筋, D.v2 + 9);
  return fromUV(m, D.a, 筋, D.v1 - 9);
}

/* 門を打つ手。{ 手: 門の前と、その後ろで交代を待つ打ち手の人数, 前: いま門の前に着いている人数 }。
   前 が〇なら、まだ門に着いていない（門は傷まず、隊も疲れない） */
export function 門を打つ手(m, l, g, c) {
  const D = 寸法(m, l, g), 役 = 組の役ら(c), 岸段 = c.門席 && c.門席.門 === g ? c.門席.岸段 : 0;
  const 奥 = (D.堀外 != null ? D.堀外 + 16 : D.v2 + 12) + 岸段 * 段 + 24, 横 = Math.max(g.w * 1.7, 横の数 * SP * 0.6 + 20);
  let 手 = 0, 前 = 0;
  for (const q of c.squads) {
    if (!(q.men > 0) || 役(q) !== "打") continue;
    const p = toUV(D.a, q.x - m.cx, q.y - m.cy);
    if (p.v < D.a.half || p.v > 奥 || Math.abs(p.u - (g.off + D.開) / 2) > 横) continue;
    手 += q.men;
    if (p.v < D.v0 + 32 && p.u > D.gL - (D.出 ? g.w * 0.3 : 0) && p.u < D.gR + (D.出 ? g.w * 0.3 : 0)) 前 += q.men;
  }
  return { 手, 前 };
}
/* 門の前の、扉に手の届く組か（絵で門を突く組。shinga.js） */
export const 門に手が届くか = (q) => !!(q.門席 && q.門席.内 && q.門席.段 === 0 && Math.hypot(q.x - q.門席.x, q.y - q.門席.y) < 9);

/* 門のすぐ内で守る城方の組。[隊, 組] の並び */
export function 門を守る組(m, l, g, 城方) {
  const D = 寸法(m, l, g), 出 = [];
  for (const f of 城方) for (const e of f.squads) {
    if (!(e.men > 0)) continue;
    const p = toUV(D.a, e.x - m.cx, e.y - m.cy);
    if (p.v < D.a.half - 1 && p.v > D.a.half - 230 && Math.abs(p.u - g.off) < 170) 出.push([f, e]);
  }
  return 出;
}
/* 門ごしの矢の的。門のすぐ内で守る城方の組（守 … [隊, 組] の並び）のうち、届く所にいる組を、組ごと・刻ごとに散らして選ぶ */
export function 門ごしの的(b, q, 守) {
  const 届 = ARM_STATS[q.type].range * 門ごしの届き, 候 = [];
  for (const [f, e] of 守) {
    if (!(e.men > 0) || f.dead || f.destroyed) continue;
    const d = Math.hypot(e.x - q.x, e.y - q.y);
    if (d < 届) 候.push({ f, e, d });
  }
  if (!候.length) return null;
  候.sort((x, y) => x.d - y.d);
  const n = Math.min(候.length, 6), k = Math.abs(Math.floor((q.seed || 0) * 97 + b.t * 0.7 + (q.x + q.y) * 0.05)) % n;
  return 候[k];
}
