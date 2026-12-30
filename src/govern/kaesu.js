import { CASTLES } from "../data/castles.js";
import { SUBJECT } from "../data/diplo.js";
import { FATED } from "../data/newcomers.js";
import { GENERALS } from "../data/generals.js";
import { NEWCOMERS } from "../data/newcomers.js";
import { lifeSpan, pickHeir } from "../core/house.js";
import { findPath } from "../core/paths.js";
import { rosterSync, rosterTake } from "../core/roster.js";
import { initState, relKey, relOf, underMyBanner, 奪われた本領を繕う, 将の無い軍を繕う, 本拠を追う } from "../core/state.js";
import { clamp } from "../core/util.js";
import { withdrawArmy, 城主の札を繕う, 当主が入れば役を繕う, 攻めを控えさせる } from "./war.js";

/* ==========================================================================
   援軍に出した先の城が、自家の城になってしまった記録を直す（GDD 7.4 / 15.3）

   遊ぶ側の申し出は「従属に援軍を出したのに攻め取ったことになっているのは修正の必要があります」であった。
   以後の盤では起きないように直したが（core/engun.js）、もう起きてしまった記録では、水野家は滅び、刈谷城は
   織田家の城のままである。続きを遊べるように、記録を開いたときに一度だけ伺って、元の家へ返せるようにする。

   見分けは、戦国記に残る三つの文による。
     甲　「那古野城より援軍1,200人（柴田勝家）が刈谷城へ向かう。」　　　　遊ぶ側が援軍を出した
     乙　「刈谷城が落ち、今川家の手に渡った（旧領主：水野家）。」　　　　　着く前に、画面の外で落ちた
     丙　「刈谷城が落ち、織田家の手に渡った（旧領主：今川家）。」　　　　　着いた援軍が、その城を取った
   甲と乙は前後しうる（使者の窓を読んでいるあいだに落ちると、乙が先に残る）。三つが四月のうちに揃い、
   いまも自家の城であるときに限る。兵を送って攻め取った城には、甲の文が無いので当たらない。

   伺うのは記録ひとつにつき一度きりである（s.救援の検め）。直したあとの版で始めた盤には、はじめからこの印を
   立てておく（core/state.js initState）。
   ========================================================================== */
const 隔ての月 = 4;
const 通し = (x) => (x.y || 0) * 12 + (x.m || 0);
const 落ちた文 = /^(.+)が落ち、(.+)の手に渡った（旧領主：(.+)）。$/;
/* 死んだと記されている者は、呼び戻さない */
const 死の文 = /没し|没した|討死|切腹|果てた|斬ら|斬っ|首を|病に倒れ|身罷/;

const 家の名 = (s, fid) => ((s.factions || {})[fid] || {}).name || "";
const 名の家 = (s, 名) => Object.keys(s.factions || {}).find((fid) => 家の名(s, fid) === 名) || null;
const 城の名ら = (c) => {
  const 元 = CASTLES.find((x) => x.id === c.id);
  return [...new Set([c.name, 元 && 元.name].filter(Boolean))];
};

/* その家と遊ぶ側の、城が落ちる前の間柄。家が滅ぶと約束は表から消える（war.js 盤の乱れを繕う の五）ので、
   表に無ければ戦国記の文から、それも無ければ盤の始めの間柄から起こす */
function 前の間柄(s, 家, 番) {
  const 今 = relOf(s, s.player, 家);
  if (今 && (今.state === "同盟" || SUBJECT.includes(今.state))) return { state: 今.state, master: 今.master || null };
  const a = 家の名(s, 家), b = 家の名(s, s.player);
  for (let i = 番; i >= 0; i--) {
    const 文 = (s.chronicle[i] || {}).text || "";
    for (const st of SUBJECT) {
      if (文.startsWith(`${a}が${b}に${st}した。`)) return { state: st, master: s.player };
      if (文.startsWith(`${b}が${a}に${st}した。`)) return { state: st, master: 家 };
    }
    if (文.startsWith(`${a}と${b}のあいだに同盟が成った。`) || 文.startsWith(`${b}と${a}のあいだに同盟が成った。`)) {
      return { state: "同盟", master: null };
    }
  }
  const 元 = initState(s.player).relations[relKey(s.player, 家)];
  if (元 && (元.state === "同盟" || SUBJECT.includes(元.state))) return { state: 元.state, master: 元.master || null };
  /* 援軍の求めは、同盟・従属・臣従の家からしか来ない。戦国記の古い文が流れていて分からなければ、対等の同盟とする */
  return { state: "同盟", master: null };
}

/* 返したときに戻る者。盤にいる者（自家か、城を落とした家に仕えている者・捕らわれている者）と、滅亡の始末で
   盤から消えた者。寿命を越えた者と、戦国記に死んだと記されている者は戻らない */
function 戻る者ら(s, 家, 敵) {
  const 始め = initState(s.player).generals.filter((g) => g.faction === 家);
  const 名簿 = new Set([...始め.map((g) => g.id), ...[...GENERALS, ...NEWCOMERS].filter((g) => g.faction === 家).map((g) => g.id)]);
  const 居る = (s.generals || []).filter((g) => (名簿.has(g.id) || (g.captive && g.captive.from === 家) || g.faction === 家)
    && (g.faction === 家 || g.faction === 敵 || g.faction === s.player) && !(g.lord && g.faction !== 家));
  const 盤 = new Set((s.generals || []).map((g) => g.id));
  /* 齢は四月の月送りごとに一つ加わる（month.js）。盤は天文十五年四月に始まる */
  const 経た年 = Math.max(0, (s.year || 1546) - 1546 + ((s.month || 4) > 4 ? 1 : 0));
  const 消えた = 始め.filter((g) => {
    if (盤.has(g.id)) return false;
    const 齢 = (g.age || 30) + 経た年;
    if (齢 >= lifeSpan(g) || (FATED[g.id] && s.year >= FATED[g.id])) return false;
    return !(s.chronicle || []).some((x) => (x.text || "").includes(g.name) && 死の文.test(x.text));
  }).map((g) => ({ ...g, age: (g.age || 30) + 経た年 }));
  return { 居る, 消えた, 始め };
}

export function 取り違えた救援(s) {
  if (!s || s.風雲 || s.autoPlay || !Array.isArray(s.chronicle) || !Array.isArray(s.castles)) return null;
  const 我 = 家の名(s, s.player);
  if (!我 || s.castles.filter((c) => c.faction === s.player).length < 2) return null;
  const 済 = new Set(s.救援の済 || []);
  for (const c of s.castles) {
    if (c.faction !== s.player || 済.has(c.id)) continue;
    const 名ら = 城の名ら(c);
    const 落 = [];
    s.chronicle.forEach((x, i) => {
      const r = 落ちた文.exec(x.text || "");
      if (r && 名ら.includes(r[1])) 落.push({ i, 時: 通し(x), 勝: r[2], 旧: r[3], x });
    });
    const 丙 = 落[落.length - 1];
    if (!丙 || 丙.勝 !== 我) continue;
    const 乙 = 落[落.length - 2];
    if (!乙 || 乙.勝 !== 丙.旧 || 乙.旧 === 我 || 丙.時 - 乙.時 > 隔ての月) continue;
    const 甲 = s.chronicle.some((x, i) => i < 丙.i && 丙.時 - 通し(x) <= 隔ての月
      && 名ら.some((n) => (x.text || "").includes("より援軍") && (x.text || "").endsWith(`が${n}へ向かう。`)));
    if (!甲) continue;
    const 家 = 名の家(s, 乙.旧), 敵 = 名の家(s, 乙.勝);
    if (!家 || !敵 || 家 === s.player) continue;
    const 滅 = !s.castles.some((x) => x.faction === 家);
    const 者 = 戻る者ら(s, 家, 敵);
    if (滅 && !者.居る.length && !者.消えた.length) continue;      // 返しても継ぐ者がいない
    return { 城: c.id, 家, 敵, 間柄: 前の間柄(s, 家, 丙.i), y: 乙.x.y, m: 乙.x.m, 滅,
      者: 滅 ? [...者.居る, ...者.消えた].map((g) => g.name) : [] };
  }
  return null;
}

/* 記録を開いたときに呼ぶ。直せる誤りがあれば問いを立て、無ければ検めた印だけを残す */
export function 取り違えを伺う(s) {
  if (!s || s.救援の検め) return s;
  const 件 = 取り違えた救援(s);
  s.救援の問い = 件;
  if (!件) s.救援の検め = true;
  return s;
}

/* 問いに答えた。ほかにも同じ誤りの城があれば、続けて伺う */
export function 取り違えに答えた(s) {
  const 件 = s.救援の問い;
  if (件) s.救援の済 = [...new Set([...(s.救援の済 || []), 件.城])];
  s.救援の問い = null;
  return 取り違えを伺う(s);
}

/* その城から、いちばん近い自家の城 */
export function 近い自家の城(s, c) {
  const 自領 = s.castles.filter((x) => x.faction === s.player && x.id !== c.id);
  const 近い = 自領.map((x) => ({ x, p: findPath(c.id, x.id) })).filter((v) => v.p)
    .sort((a, b) => a.p.length - b.p.length)[0];
  return 近い ? 近い.x : 自領[0] || null;
}

/* 城を元の家へ返す */
export function 城を返す(s, 件) {
  const c = 件 && s.castles.find((x) => x.id === 件.城);
  const 我 = s.player, 家 = 件 && 件.家;
  if (!c || c.faction !== 我 || !(s.factions || {})[家]) return { ok: false };
  const 先 = 近い自家の城(s, c);
  if (!先) return { ok: false };
  const 者 = 件.滅 ? 戻る者ら(s, 家, 件.敵) : { 居る: [], 消えた: [], 始め: [] };
  if (件.滅 && !者.居る.length && !者.消えた.length) return { ok: false };
  const 元城 = CASTLES.find((x) => x.id === c.id) || {};

  /* 一　自家の将と、ここに囚えている他家の者は、近い自家の城へ移る */
  const 戻る = new Set(者.居る.map((g) => g.id));
  for (const g of s.generals) {
    if (g.at !== c.id || 戻る.has(g.id)) continue;
    if (g.faction !== 我 && !(g.captive && g.captive.by === 我)) continue;
    g.at = 先.id;
    if (g.captive) g.captive = { ...g.captive, at: 先.id };
    if (g.本領 === c.id) g.本領 = 先.id;
  }

  /* 二　兵。はじめの数より多いぶんは近い自家の城へ移し、足りなければはじめの数まで戻す。水野の兵は、城が落ちた
     ときに散っている。空の城を返しても、次の月にまた落ちるだけである */
  const 兵 = Math.max(0, Math.round(元城.local || c.local || 0));
  rosterSync(c, "rost", c.local, `loc-${c.id}`);
  if (c.local > 兵) {
    const 余り = c.local - 兵;
    const tk = rosterTake(c.rost, 余り);
    c.rost = tk.rest;
    先.local += 余り;
    先.rost = [...(先.rost || []), ...tk.taken];
    rosterSync(先, "rost", 先.local, `loc-${先.id}`);
  }
  c.local = 兵;
  rosterSync(c, "rost", c.local, `loc-${c.id}`);
  c.localTrain = Math.max(c.localTrain || 0, 元城.localTrain || 0);
  c.food = Math.max(c.food || 0, 元城.food || 0);
  c.hp = Math.max(c.hp || 0, 元城.hp || 0);
  c.faction = 家; c.lordId = null; c.najimi = 70;

  /* 三　人。滅亡の始末で消えた者を呼び戻し、仕えている者・囚われている者を家へ帰す */
  if (件.滅) {
    const 始 = new Map(者.始め.map((g) => [g.id, g]));
    for (const g of 者.消えた) s.generals.push(JSON.parse(JSON.stringify(g)));
    const 帰る = new Set([...戻る, ...者.消えた.map((g) => g.id)]);
    s.物故 = (s.物故 || []).filter((id) => !帰る.has(id));
    s.captives = (s.captives || []).filter((id) => !帰る.has(id));
    for (const x of s.castles) if (帰る.has(x.lordId)) x.lordId = null;
    for (const a of s.armies || []) if ((a.gens || []).some((id) => 帰る.has(id))) a.gens = a.gens.filter((id) => !帰る.has(id));
    for (const g of s.generals) {
      if (帰る.has(g.寄親) && !帰る.has(g.id)) g.寄親 = null;
      if (!帰る.has(g.id)) continue;
      const 元 = 始.get(g.id) || {};
      g.faction = 家; g.captive = null; g.warLoyal = undefined; g.lord = false;
      g.at = c.id; g.本領 = c.id; g.役 = null; g.役国 = null; g.寄親 = null;
      g.loyal = Math.max(g.loyal == null ? 60 : g.loyal, 元.loyal || 70);
      g.retinue = Math.max(g.retinue || 0, 元.retinue || 120);
      g.retCap = Math.max(g.retCap || 0, g.retinue);
      rosterSync(g, "rost", g.retinue, `ret-${g.id}`);
    }
    const 主 = 者.始め.find((g) => g.lord && 帰る.has(g.id));
    const 当主 = (主 && s.generals.find((g) => g.id === 主.id))
      || pickHeir(s, { id: null, faction: 家, name: "", 姓: 家の名(s, 家).replace(/家$/, "") });
    if (当主) { 当主.lord = true; c.lordId = 当主.id; s.factions[家].本拠 = c.id; }
    s.ruined = (s.ruined || []).filter((x) => x !== 家);
  }

  /* 四　間柄 */
  const k = relKey(我, 家);
  const r = s.relations[k] || (s.relations[k] = { trust: 45, state: "中立", until: null });
  r.state = 件.間柄.state; r.master = 件.間柄.master || null; r.until = null;
  r.trust = clamp(Math.max(r.trust == null ? 45 : r.trust, 60), 0, 100);

  /* 五　この城へ寄せている敵を引き揚げさせる。救いの戦に勝ったのと同じ始末である（war.js 後続を引き揚げる） */
  const 退く = (s.armies || []).filter((a) => a.target === c.id && a.faction !== 我 && a.faction !== 家
    && (a.faction === 件.敵 || underMyBanner(s, 件.敵, a.faction)));
  for (const a of 退く) withdrawArmy(s, a);
  s.sieges = (s.sieges || []).filter((x) => x.castleId !== c.id || !退く.some((a) => a.id === x.armyId));
  s.pendingArrivals = (s.pendingArrivals || []).filter((id) => s.armies.some((a) => a.id === id));
  s.危急 = (s.危急 || []).filter((q) => s.armies.some((a) => a.id === q.armyId));
  攻めを控えさせる(s, 件.敵, c);

  /* 六　帳を合わせる */
  s.委ねる待ち = (s.委ねる待ち || []).filter((x) => x.castleId !== c.id);
  s.aidAsked = (s.aidAsked || []).filter((id) => id !== c.id);
  if (s.国平定 && s.国平定.kuni === c.kuni) s.国平定 = null;
  本拠を追う(s);
  奪われた本領を繕う(s);
  当主が入れば役を繕う(s, 我);
  当主が入れば役を繕う(s, 家);
  城主の札を繕う(s);
  将の無い軍を繕う(s);
  const 文 = `${c.name}を${家の名(s, 家)}へ返した。${件.滅 ? `${家の名(s, 家)}はふたたび立ち、` : ""}${件.間柄.state}の間柄に戻った。`;
  s.chronicle = [...(s.chronicle || []), { y: s.year, m: s.month, text: 文 }];
  s.msg = 文;
  return { ok: true, 文, 先: 先.id, 退いた: 退く.length };
}
