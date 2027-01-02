/* 街道での行き合い（GDD 9.1）。

   同じ月に、敵と味方が同じ街道を逆の向きに進めば、すれ違うことはない。途中のどこかで必ず当たり、野戦になる。勝ったほうが
   そのまま道を進み、着いていれば城攻めに移る。負けたほうは出た城へ退く。

   もとは「甲が乙の城を攻め、同じ月に乙が甲の城を攻める」ときだけを見ていた。岩村から鳴海へ寄せる敵と、清洲や犬山から岩村へ
   寄せる味方は、同じ所を通っても当たらず、互いの留守の城を取り合った。遊ぶ側の申し出は「敵の通る街道と自軍が通る街道が同じ
   場合、城下でなくても合戦を発生させてください。勝った方が城攻めに移行できればいいと思います」であった。

   見るのは三つ。
     一、同じ街道を逆の向きに通る（出た城・目当ての城がどこであろうと）
     二、別の街道でも、地図の上で線が重なる区間を逆の向きに通る（data/kasanari.js）
     三、敵が寄せている城・囲んでいる城を、別の城へ行く途中で通り抜ける（その城の下で当たる）
   ひと月のうちの通る日が少しずれていても、同じ月に同じ所を通るなら行き合う。月ごとに動かす盤では、どちらが何日早いかは
   遊ぶ側に見えないので、見えない数日の差ですれ違わせない。

   数軍で出ていれば、同じ敵に当たる味方はみな同じ戦に立つ（各個に当たらせない）。 */
import { ROADS } from "../data/roads.js";
import { 重なる道 } from "../data/kasanari.js";
import { nodeById } from "./paths.js";
import { atPeace, relOf, 同じ旗の下, 旗の下か, 援けに着く } from "./state.js";

/* 街道の番と向き。表の書きぶり（ROADS の並び）どおりに進むなら一、逆なら負の一 */
const 道の番 = new Map();
ROADS.forEach((r, i) => { 道の番.set(`${r[0]}|${r[1]}`, [i, 1]); 道の番.set(`${r[1]}|${r[0]}`, [i, -1]); });
const 鍵 = (i, j) => i * 10000 + j;
/* 重なる区間の表を、街道の番で引けるようにする。区間は、街道の表の書きぶりの向きで測った割（〇〜一）に直す */
const 重なり = (() => {
  const 表 = new Map();
  for (const 行 of 重なる道.split("\n")) {
    const [a, b, c, d, ...割] = 行.split(" ");
    const 甲 = 道の番.get(`${a}|${b}`), 乙 = 道の番.get(`${c}|${d}`);
    if (!甲 || !乙) continue;
    const 直す = (v, 向) => (向 > 0 ? Number(v) : 100 - Number(v)) / 100;
    const s = [直す(割[0], 甲[1]), 直す(割[1], 甲[1])], t = [直す(割[2], 乙[1]), 直す(割[3], 乙[1])];
    if (s[0] === s[1] || t[0] === t[1]) continue;                         // 百分に丸めて潰れた、ごく短い重なり
    for (const [k, p, q] of [[鍵(甲[0], 乙[0]), s, t], [鍵(乙[0], 甲[0]), t, s]]) {
      if (!表.has(k)) 表.set(k, []);
      表.get(k).push([...p, ...q]);
    }
  }
  return 表;
})();

/* 一足ぶんの控え（month.js の行軍が、城から城への一足ごとに書く）。u から v へ、前 から 後 の割まで、月の 始 から 終（〇〜一）に
   進んだ。発 は、その軍が出た城を発つ一足の印（途中の城を通り抜けるのと見分ける） */
export const 一足 = (u, v, 前, 後, 始, 終, 発 = false) => ({ u, v, 前, 後, 始, 終, 発 });

/* 敵どうしか。約束のある家・同じ旗の下の家とは当たらない。間柄が中立のままでも、次のどちらかなら敵である。
     一、どちらかが、相手の身内（自家・臣従・従属の家）の城へ寄せている
     二、同じ城へ、片方は寄せに、片方は援けに行く（同盟の家の求めに応じて出した加勢と、その城を攻める軍） */
export function 敵どうしか(s, a, b) {
  const fa = a.faction, fb = b.faction;
  if (fa === fb || 同じ旗の下(s, fa, fb) || atPeace(s, fa, fb) || atPeace(s, fb, fa)) return false;
  if (relOf(s, fa, fb).state === "敵対") return true;
  const 身内か = (p, q) => 同じ旗の下(s, p, q) || 旗の下か(s, p, q) || 旗の下か(s, q, p);
  const 先 = (x) => { const 城 = s.castles.find((y) => y.id === x.target); return { 城, 寄せる: !!城 && !援けに着く(s, x, 城) }; };
  const A = 先(a), B = 先(b);
  return (A.寄せる && 身内か(fb, A.城.faction)) || (B.寄せる && 身内か(fa, B.城.faction))
    || (!!A.城 && A.城 === B.城 && A.寄せる !== B.寄せる);
}

/* 同じ側に立つか。同じ家・同じ旗の下のほか、同じ城を目当てに組んで出た約束のある家 */
const 味方どうしか = (s, a, b) => a.faction === b.faction || 同じ旗の下(s, a.faction, b.faction)
  || (atPeace(s, a.faction, b.faction) && (a.target === b.target || a.aid === b.faction || b.aid === a.faction));

/* 二つの一足が、同じ所を逆の向きに通っているか。通っていれば、当たる所（甲の街道の割）と、月のうちの刻、間（どちらかが先に通り
   過ぎているときの差）を返す */
function 一足の行き合い(p, q) {
  const 甲 = 道の番.get(`${p.u}|${p.v}`), 乙 = 道の番.get(`${q.u}|${q.v}`);
  if (!甲 || !乙) return null;
  const 所 = (w, 向) => (向 > 0 ? [w.前, w.後] : [1 - w.前, 1 - w.後]);
  const [a0, a1] = 所(p, 甲[1]), [b0, b1] = 所(q, 乙[1]);
  let 良 = null;
  for (const [s0, s1, t0, t1] of (甲[0] === 乙[0] ? [[0, 1, 0, 1]] : 重なり.get(鍵(甲[0], 乙[0])) || [])) {
    if (Math.sign(a1 - a0) * Math.sign(b1 - b0) * Math.sign((s1 - s0) * (t1 - t0)) >= 0) continue;     // 同じ向きか、進んでいない
    const 写 = (v) => s0 + (v - t0) / (t1 - t0) * (s1 - s0);                // 乙の割を、甲の割に直す
    const c0 = 写(b0), c1 = 写(b1);
    const 下 = Math.max(Math.min(s0, s1), Math.min(a0, a1), Math.min(c0, c1));
    const 上 = Math.min(Math.max(s0, s1), Math.max(a0, a1), Math.max(c0, c1));
    if (上 - 下 < (甲[0] === 乙[0] ? 0 : 0.005)) continue;                  // 同じ街道なら、月の終いに鉢合わせただけでも当たる
    const 刻甲 = (x) => p.始 + (x - a0) / (a1 - a0) * (p.終 - p.始), 刻乙 = (x) => q.始 + (x - c0) / (c1 - c0) * (q.終 - q.始);
    const 入 = a1 > a0 ? 下 : 上, 出 = a1 > a0 ? 上 : 下;
    const 差入 = 刻甲(入) - 刻乙(入), 差出 = 刻甲(出) - 刻乙(出);
    const x = 差入 >= 0 ? 入 : 差出 <= 0 ? 出 : 入 + (出 - 入) * (-差入 / (差出 - 差入));
    const r = { 刻: Math.max(刻甲(x), 刻乙(x)), 間: Math.max(0, 差入, -差出) };
    if (!良 || r.間 < 良.間 || (r.間 === 良.間 && r.刻 < 良.刻)) 良 = r;
  }
  return 良;
}

/* 道の上で足を止めている軍（govern/gunrei.js 待たせる。前と後が同じ一足）の所を、相手の一足が通るか。通れば、その刻を返す。
   城や町の所（割が〇）で待つ軍には、そこへ着く一足も、そこを発つ一足も当たる。どちらも待っていれば当たらない */
const 止まっている = (w) => w.前 === w.後;
function 待つ所を通るか(待, 行) {
  if (止まっている(行)) return null;
  if (待.前 === 0 && 行.u === 待.u && 行.前 === 0) return { 刻: 行.始, 間: 0 };
  if (待.前 === 0 && 行.v === 待.u && 行.後 >= 1) return { 刻: 行.終, 間: 0 };
  const 甲 = 道の番.get(`${行.u}|${行.v}`), 乙 = 道の番.get(`${待.u}|${待.v}`);
  if (!甲 || !乙) return null;
  const [a0, a1] = 甲[1] > 0 ? [行.前, 行.後] : [1 - 行.前, 1 - 行.後], y = 乙[1] > 0 ? 待.前 : 1 - 待.前;
  for (const [s0, s1, t0, t1] of (甲[0] === 乙[0] ? [[0, 1, 0, 1]] : 重なり.get(鍵(甲[0], 乙[0])) || [])) {
    if (y < Math.min(t0, t1) || y > Math.max(t0, t1)) continue;
    const x = s0 + (y - t0) / (t1 - t0) * (s1 - s0);                       // 待つ所を、行く軍の街道の割に直す
    if (x >= Math.min(a0, a1) && x <= Math.max(a0, a1)) return { 刻: 行.始 + (x - a0) / (a1 - a0) * (行.終 - 行.始), 間: 0 };
  }
  return null;
}

const 海か = (p) => { const r = 道の番.get(`${p.u}|${p.v}`); return !!r && ROADS[r[0]][3] === "海路"; };
/* 二つの一足の当たる所。どちらかが足を止めていれば、その所を相手が通るか */
function 当たる所(p, q) {
  const 待 = 止まっている(p) ? p : 止まっている(q) ? q : null;
  return { 待, r: 待 ? 待つ所を通るか(待, 待 === p ? q : p) : 一足の行き合い(p, q) };
}
/* 小荷駄（govern/konida.js）の一足が、敵の軍の一足に当たるか。海の上では当たらない */
export const 一足が当たるか = (p, q) => !海か(p) && !海か(q) && !!当たる所(p, q).r;

const 地名 = (id) => { const n = nodeById(id); return n ? n.name : ""; };

/* この月に行き合う戦を、早い順に拾う。足取り は軍の id から一足の控えの並びを引く表（月送りの行軍が書いたもの）。
   一つの戦は { aId, bId, 甲, 乙, u, v, 城下, place }。aId と bId がそれぞれの側の主な軍、甲と乙はそれぞれの側でともに戦う軍の id、
   u から v は aId の軍が進んでいた向き。遊ぶ側の軍がいれば、その側をいつも甲にする */
export function 行き合いを拾う(s, 足取り) {
  const 軍 = (id) => s.armies.find((a) => a.id === id);
  const 行 = s.armies.filter((a) => !a.dead && a.from && a.target && !a.sieging && (足取り.get(a.id) || []).length)
    .map((a) => ({ a, 足: 足取り.get(a.id) }));
  const 当 = [];
  const 記す = (a, b, p, q, r, 城下 = null) => 当.push({ a: a.id, b: b.id, p, q, 刻: r.刻, 間: r.間, 城下 });
  for (let i = 0; i < 行.length; i++) for (let j = i + 1; j < 行.length; j++) {
    const A = 行[i], B = 行[j];
    if (!敵どうしか(s, A.a, B.a)) continue;
    const 互いに = A.a.from === B.a.target && A.a.target === B.a.from;
    let 良 = null;
    for (const p of A.足) for (const q of B.足) {
      if ((海か(p) || 海か(q)) && !互いに) continue;                     // 海の上は船戦（naval.js）。互いに攻め合う軍だけは、これまでどおり
      const { 待, r } = 当たる所(p, q);
      if (r && (!良 || r.間 < 良.r.間 || (r.間 === 良.r.間 && r.刻 < 良.r.刻))) 良 = { p, q, r, 待 };
    }
    if (良) 記す(A.a, B.a, 良.p, 良.q, 良.r, 良.待 && 良.待.前 === 0 && s.castles.some((c) => c.id === 良.待.u) ? 良.待.u : null);
  }
  /* 敵が寄せている城・囲んでいる城を、途中で通り抜ける軍 */
  for (const { a, 足 } of 行) {
    for (const 出足 of 足) {
      const v = 出足.u;
      if (出足.前 > 0 || 出足.発 || 止まっている(出足)) continue;         // 途中の城を通り抜ける所だけを見る
      const 城 = s.castles.find((c) => c.id === v);
      if (!城) continue;
      for (const b of s.armies) {
        if (b.id === a.id || b.dead || b.at !== v || b.target !== v || b.在陣 || (b.path && b.path.length > 1)) continue;
        if (!敵どうしか(s, a, b) || 援けに着く(s, b, 城)) continue;
        if (当.some((w) => (w.a === a.id && w.b === b.id) || (w.a === b.id && w.b === a.id))) continue;
        const 着 = b.sieging ? 0 : Math.max(0, ...(足取り.get(b.id) || []).map((w) => w.終));
        const 来 = 足.find((w) => w.v === v) || 出足;                     // 戦場は、その城へ来た街道
        記す(a, b, 来, (足取り.get(b.id) || []).find((w) => w.v === v) || 来, { 刻: Math.max(出足.始, 着), 間: 0 }, v);
      }
    }
  }
  当.sort((x, y) => x.刻 - y.刻 || (x.a < y.a ? -1 : 1));
  /* 同じ敵に当たる味方を、一つの戦に束ねる */
  const 出 = [], 済 = new Set();
  const 組 = (x, y) => (x < y ? `${x} ${y}` : `${y} ${x}`);
  for (const w of 当) {
    if (済.has(組(w.a, w.b))) continue;
    const 甲 = [w.a], 乙 = [w.b];
    for (let 回 = 0; 回 < 2; 回++) for (const q of 当) {
      if (済.has(組(q.a, q.b))) continue;
      for (const [x, y] of [[q.a, q.b], [q.b, q.a]]) {
        if (乙.includes(y) && !甲.includes(x) && !乙.includes(x) && 味方どうしか(s, 軍(x), 軍(w.a)) && !敵どうしか(s, 軍(x), 軍(w.a))) 甲.push(x);
        if (甲.includes(x) && !乙.includes(y) && !甲.includes(y) && 味方どうしか(s, 軍(y), 軍(w.b)) && !敵どうしか(s, 軍(y), 軍(w.b))) 乙.push(y);
      }
    }
    for (const x of 甲) for (const y of 乙) 済.add(組(x, y));
    const 主な軍 = (L) => [...L].sort((p, q) => {
      const a = 軍(p), b = 軍(q);
      return (b.faction === s.player) - (a.faction === s.player) || (a.aid != null) - (b.aid != null) || b.men - a.men;
    });
    let 一 = 主な軍(甲), 二 = 主な軍(乙);
    if (軍(二[0]).faction === s.player) [一, 二] = [二, 一];
    const z = 当.find((q) => (q.a === 一[0] && 二.includes(q.b)) || (q.b === 一[0] && 二.includes(q.a))) || w;
    const 足 = z.a === 一[0] || 一.includes(z.a) ? z.p : z.q;
    出.push({ aId: 一[0], bId: 二[0], 甲: 一.slice(1), 乙: 二.slice(1), u: 足.u, v: 足.v, 城下: z.城下,
      place: z.城下 ? `${地名(z.城下)}の城下` : `${地名(足.u)}と${地名(足.v)}の間` });
  }
  return 出;
}

/* 一つの戦に立つ両側の軍（もう盤にいない軍は落とす）。主な軍が先 */
export const 行き合う軍ら = (s, cl) => [[cl.aId, ...(cl.甲 || [])], [cl.bId, ...(cl.乙 || [])]]
  .map((ids) => ids.map((id) => (s.armies || []).find((a) => a.id === id)).filter(Boolean));
