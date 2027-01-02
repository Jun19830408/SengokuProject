/* ==========================================================================
   道の上の軍と、支度中の軍への下知（GDD 7.1。キャンペーンだけ）

   月を十日ごとに進めるようにしたので（core/toki.js）、出した軍が着くまでに、遊ぶ人の番が何度か回ってくる。敵の動きを見て、
   次の下知を出せるようにする。

     引き返す ……… 出た城へ帰る（その城が失われていれば、行ける自家の城のうち近い所へ）。着けば軍を解き、兵と将と米を城へ戻す。
                    帰る城が囲まれていれば、軍は解かずに囲みを衝く
     待つ／進む …… いまいる所に留まる。そこを敵の軍が通れば、行き合って野戦になる（core/ikiai.js 待つ所を通るか）
     行き先を変える … いまいる所から、別の城へ向かう道を採る。もう道に出ているので、新しく支度は要らない
     支度を取りやめる … まだ城を出ていない軍の出陣をやめる（war.js 出陣を取りやめる）

   下知を出せるのは、遊ぶ人の家の軍だけである。旗頭に預けた軍は旗頭が、号令の軍は号令の筋で動く。囲んでいる軍は囲みの帳で、
   陣を張っている軍は城の帳で、敵の城の前に着いて待つ軍は軍議で決める。
   ========================================================================== */
import { findPathVia, nodeById, 道のりの尺 } from "../core/paths.js";
import { atPeace, relOf, 同じ旗の下, 通れる城 } from "../core/state.js";
import { 十日刻みか, 城にいる軍か } from "../core/toki.js";
import { fmt } from "../core/util.js";
import { withdrawArmy, 出陣を取りやめる } from "./war.js";

const 城は = (s, id) => s.castles.find((c) => c.id === id) || null;
const 名 = (id) => (nodeById(id) || {}).name || "";
const 書く = (s, text) => s.chronicle.push({ y: s.year, m: s.month, text });
const 率いる者 = (s, a) => { const g = s.generals.find((x) => x.id === (a.gens || [])[0]); return g ? `${g.name}の軍` : "軍"; };

export const 下知できる軍か = (s, a) => !!a && 十日刻みか(s) && !s.autoPlay && !a.dead && a.faction === s.player
  && !a.旗頭 && !a.号令 && !a.sieging && !a.在陣 && !!a.target && (城にいる軍か(a) || (a.path || []).length > 1);

/* いまいる所。道の半ばなら、前と後ろの城（町）の名と、区間のどこにいるか（割）を返す */
export function いまいる所(a) {
  const [u, v] = a.path || [], 割 = a.prog || 0;
  return 割 > 0 && v ? { 前: 名(v), 後: 名(u), 割, 文: `${名(u)}と${名(v)}の間` } : { 前: null, 後: 名(u), 割: 0, 文: 名(u) };
}

/* その軍が通り抜けてよい城か。出陣の画面と同じ緩さ（同盟・従属・臣従の家の領も通れる）で、出たときから通るはずだった
   他家の城（war.js 道を検め直す の 道の控え）も通れる */
const 通れるか = (s, a) => {
  const 掟 = 通れる城(s, a.faction), 控え = (a.道の控え || {}).城 || [];
  return (id) => 掟(id) || 控え.includes(id) || ["同盟", "従属", "臣従"].includes(relOf(s, a.faction, (城は(s, id) || {}).faction).state);
};
/* いまいる所から、ある城への道。道の半ばなら、先へ抜ける道と、後ろへ戻る道の近いほうを採る。道が無ければ null。
   後ろへ戻るときは、いまの区間を逆向きに持ち直す（進んだ割も裏返す） */
export function いまの所からの道(s, a, to) {
  const [u, v] = a.path || [], p = a.prog || 0, 可 = 通れるか(s, a), 引く = (from) => (from === to ? [from] : findPathVia(from, to, 可));
  if (!(p > 0) || !v) {
    const 道 = 引く(u);
    return 道 && { path: 道, prog: 0, 尺: 道のりの尺(道, a.faction), 折: false };
  }
  const 区 = 道のりの尺([u, v], a.faction), 候 = [];
  const 先 = v === to || 可(v) ? 引く(v) : null, 戻 = u === to || 可(u) ? 引く(u) : null;
  if (先 && 先[1] !== u) 候.push({ path: [u, ...先], prog: p, 尺: 区 * (1 - p) + 道のりの尺(先, a.faction), 折: false });
  if (戻 && 戻[1] !== v) 候.push({ path: [v, ...戻], prog: 1 - p, 尺: 区 * p + 道のりの尺(戻, a.faction), 折: true });
  return 候.sort((x, y) => x.尺 - y.尺)[0] || null;
}
const 道を採る = (a, r) => { a.path = [...r.path]; a.prog = r.prog; a.seaDone = r.prog > 0 ? a.seaDone : false; if (r.折) a.折り返し = true; };

/* 戦役から、この軍を外す。自家の軍が残らなくなった戦役の、頼まれて来た他家の加勢は、自分の城へ帰る */
function 戦役から外す(s, a) {
  const 残 = [];
  for (const c of s.campaigns || []) {
    if (!(c.armies || []).includes(a.id)) { 残.push(c); continue; }
    c.armies = c.armies.filter((id) => id !== a.id);
    c.arrived = (c.arrived || []).filter((id) => id !== a.id);
    const 軍ら = c.armies.map((id) => s.armies.find((x) => x.id === id)).filter(Boolean), 自 = 軍ら.filter((x) => x.faction === a.faction);
    if (!自.length) {
      for (const x of 軍ら) {
        書く(s, `${(s.factions[x.faction] || {}).name}の加勢${fmt(x.men)}人は、${名(c.target)}攻めが取りやめになり、国元へ帰った。`);
        withdrawArmy(s, x);
      }
      continue;
    }
    if ((a.gens || []).includes(c.leader)) {                              // 総大将が抜けたら、残った軍の将が代わる
      const g = s.generals.find((x) => x.id === (自[0].gens || [])[0]);
      if (g) { c.leader = g.id; c.leaderName = g.name; }
    }
    残.push(c);
  }
  s.campaigns = 残;
}
const 印を払う = (a) => { a.aid = null; a.助勢 = null; a.relief = null; a.待ち合わせ = null; a.待ち月 = 0; a.reinforced = false; delete a.待つ; delete a.帰陣; };

/* 帰る城。出た城へ帰れるならそこ、そうでなければ行ける自家の城のうちいちばん近い所。無ければ null */
export function 帰る城(s, a) {
  const 道 = (c) => { const r = いまの所からの道(s, a, c.id); return r && { c, r }; };
  const 元 = 城は(s, a.from), 元へ = 元 && 元.faction === a.faction ? 道(元) : null;
  if (元へ) return 元へ;
  return s.castles.filter((c) => c.faction === a.faction).map(道).filter(Boolean).sort((x, y) => x.r.尺 - y.r.尺)[0] || null;
}

export function 引き返させる(s, a) {
  if (城にいる軍か(a)) return 支度を取りやめさせる(s, a);
  const 先 = 帰る城(s, a);
  if (!先) return { ok: false, 文: "帰る道がみな塞がれている。" };
  const 的 = a.target;
  戦役から外す(s, a);
  印を払う(a);
  道を採る(a, 先.r);
  a.target = 先.c.id; a.帰陣 = true;
  const 文 = `${名(的)}へ向かっていた${率いる者(s, a)}${fmt(a.men)}人は、下知により${先.c.name}へ引き返した。`;
  書く(s, 文);
  return { ok: true, 文 };
}
export function 支度を取りやめさせる(s, a) {
  const 的 = a.target, 兵 = a.men, 者 = 率いる者(s, a);
  戦役から外す(s, a);
  const r = 出陣を取りやめる(s, a);
  const 文 = `${名(的)}へ発つ支度をしていた${者}${fmt(兵)}人は、下知により出陣を取りやめ、${r.陣 ? `${r.城.name}の下に陣を張り直した` : "城に戻った"}。`;
  書く(s, 文);
  return { ok: true, 文 };
}
export function 待たせる(s, a) { a.待つ = true; return { ok: true, 文: `${率いる者(s, a)}は${いまいる所(a).文}で足を止めた。` }; }
export function 進ませる(s, a) { delete a.待つ; return { ok: true, 文: `${率いる者(s, a)}は${名(a.target)}へ進む。` }; }

/* 行き先を変える。敵の城なら、着いたときに軍議を開けるよう戦役を起こす（もとの戦役からは外れる）。約束のある家の城なら援軍、
   自家の城なら兵の移し替えである（ui/MapScreen.jsx 攻め寄せる と同じ見分け） */
export function 行き先を変える(s, a, to, 軍の名) {
  const 先 = 城は(s, to), r = 先 && いまの所からの道(s, a, to);
  if (!r) return { ok: false, 文: "そこへ行ける道が無い。" };
  const 元 = a.target;
  戦役から外す(s, a);
  印を払う(a);
  道を採る(a, r);
  a.target = to;
  const 自 = 先.faction === a.faction, 援 = !自 && (同じ旗の下(s, a.faction, 先.faction) || atPeace(s, a.faction, 先.faction));
  if (援) a.助勢 = true;
  const 囲 = s.sieges.find((sg) => sg.castleId === to);
  if (囲 && (自 || 援)) { a.relief = to; if (!囲.relief) 囲.relief = a.id; }
  if (!自 && !援 && 軍の名) {
    const 将 = s.generals.find((x) => x.id === (a.gens || [])[0]);
    s.campaigns = [...(s.campaigns || []), { id: 軍の名(s, "c"), target: to, from: a.from, leader: 将 ? 将.id : null,
      leaderName: 将 ? 将.name : "総大将", armies: [a.id], arrived: [], y: s.year, m: s.month, decided: null, waited: 0 }];
  }
  const 文 = `${名(元)}へ向かっていた${率いる者(s, a)}${fmt(a.men)}人は、下知により行き先を${先.name}に改めた。`;
  書く(s, 文);
  return { ok: true, 文 };
}

/* 行き先を変えられる城ら。近い順に、着くまでの道のりを添えて返す */
export function 変えられる行き先ら(s, a, 限り = 1040) {
  return s.castles.filter((c) => c.id !== a.target).map((c) => ({ c, r: いまの所からの道(s, a, c.id) }))
    .filter((x) => x.r && x.r.尺 <= 限り).sort((x, y) => x.r.尺 - y.r.尺);
}

/* 引き返した軍が着いたときの始末（月送りが呼ぶ）。米を蔵に戻し、軍を解く。帰る城が囲まれているか、もう自家の城でなければ
   何もせず null を返す（着いた軍として、囲みを衝くか、別の城へ帰る） */
export function 帰陣させる(s, a) {
  const c = 城は(s, a.at);
  if (!c || c.faction !== a.faction || s.sieges.some((sg) => sg.castleId === c.id)) return null;
  const 兵 = a.men, 者 = 率いる者(s, a);
  c.food += Math.max(0, Math.round(a.food || 0)); a.food = 0;
  if ((城は(s, a.from) || {}).faction !== a.faction) a.from = c.id;
  withdrawArmy(s, a);
  return `引き返した${者}${fmt(兵)}人が${c.name}に着き、軍を解いた。`;
}
/* 引き返す途中で、帰る城が失われたときに、別の城へ向きを変える（月送りが、軍を動かす前に呼ぶ） */
export function 帰り先を検める(s) {
  for (const a of [...s.armies]) {
    if (!a.帰陣 || a.dead || (城は(s, a.target) || {}).faction === a.faction) continue;
    const 先 = 帰る城(s, a);
    if (先) { 道を採る(a, 先.r); a.target = 先.c.id; } else withdrawArmy(s, a);
  }
}
