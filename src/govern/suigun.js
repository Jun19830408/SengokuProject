import { TOWNS } from "../data/castles.js";
import { SPECIAL_OPTIONS } from "../data/diplo.js";
import { 足す水軍衆, 衆の格 } from "../data/suigun.js";
import { px, py } from "../data/geo.js";
import { isCoastal, 最寄りの城, 衆の主, 衆の出す割, 約束の内, 縁の割 } from "../core/naval.js";
import { atPeace } from "../core/state.js";
import { clamp, monthsBetween, 籤 } from "../core/util.js";
import { 特殊勢力と結ぶ } from "./commands.js";

/* ==========================================================================
   水軍衆を誘う（GDD 10章。第三試作版）

   遊ぶ人の申し出：「簡単に遠方の大名が口説けてしまっては本末転倒です。特殊勢力の領地を
   持たずして協力させることはできても簡単ではない仕様を考えてください」。

   本筋は、その衆の土地（いちばん近い城）を押さえて誼を通じることである。船もすべて出る。
   土地を持たない家にも道はあるが、こちらは遠回りにした。

     一　海に面した城が要る。その衆から遠ければ、そもそも話が届かない
     二　使者を一人立てる。成るまで、その者はほかの務めができない
     三　支度の金と、月々の音物が要る。滞れば話は後戻りする
     四　歩みは遅い。すでに誰かに付いている衆ほど動かない（一年から数年）
     五　土地の主には知れる。主は金を出して引き止められる
     六　成っても「合力」どまりで、出す船は半分。城の実入りも兵も増えない
     七　合力は二年の約束。そのあとは、土地の主が誼を通じ直せば離れる。
         合力の銭が滞る、船戦に続けて負ける、海の城を失う、のいずれでも離れる

   数はすべて仮である。 */
export const 誘い = {
  近間: 100, 限り: 200,                    // 盤の上の隔たり。百でおよそ五十五キロ
  支度: 500, 月々: 200, 遠路: 100,         // 貫。遠路は、近間より遠いとき月々に足す
  歩み: 8,                                 // 月に進む分（百で成る）
  縛り: { 無し: 1, もとの縁: 0.6, 保護: 0.5, 合力: 0.5, 支援: 0.3 },
  遠い割: 0.6,
  戻り: 5,                                 // 使者か金が欠けた月に後戻りする分
  約束: 24,                                // 合力の約束の月数
  引き止めの値: 200, 引き止めの効き: 15,
  銭の滞り: 2, 続く負け: 2,
};

const 衆ら = () => TOWNS.filter((t) => t.kind === "水軍衆");
const 名 = (s, f) => ((s.factions || {})[f] || {}).name || "他家";
const 自ら動く = (s, f) => f !== s.player || !!s.autoPlay;

/* あとから足した水軍衆の控えを、古い記録に補う */
export function 衆の控えを補う(s) {
  if (!s.specials || Array.isArray(s.specials)) return;
  for (const t of 足す水軍衆) if (!s.specials[t.id]) s.specials[t.id] = { state: "中立", faction: null, anger: 0, months: 0 };
}

/* 年月に月を足す */
const 月を足す = (y, m, n) => ({ y: y + Math.floor((m + n - 1) / 12), m: ((m + n - 1) % 12) + 1 });

/* 使者の器量（政務と知略の平均。親善の使者と同じ見方） */
export const 使者の器 = (g) => (g ? ((g.gov || 0) + (g.wit || 0)) / 2 : 0);
export const 使者に立てるか = (s, fid, g) => !!g && g.faction === fid && !g.captive && !g.lord && !g.風雲の主 && !!g.at
  && s.castles.some((c) => c.id === g.at && c.faction === fid);

/* その家が、その水軍衆を誘えるか。土地を押さえているなら、誘うまでもなく誼を通じられる。 */
export function 誘えるか(s, fid, t, { 途中 } = {}) {
  if (!t || t.kind !== "水軍衆") return { ok: false, why: "誘えるのは水軍衆だけである" };
  const f = s.factions[fid];
  if (!f) return { ok: false, why: "" };
  const 隣 = 最寄りの城(s, t);
  if (隣 && 隣.faction === fid) return { ok: false, 土地持ち: true, why: `${隣.name}を押さえているので、誘わずとも誼を通じられる` };
  const x = px(t.lon), y = py(t.lat);
  let 城 = null, 隔 = 1e9;
  for (const c of s.castles) {
    if (c.faction !== fid || !isCoastal(c)) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < 隔) { 隔 = d; 城 = c; }
  }
  if (!城) return { ok: false, why: "海に面した城を持たない家の誘いには乗らない" };
  if (隔 > 誘い.限り) return { ok: false, why: `いちばん近い海の城（${城.name}）からでも遠すぎて、話が届かない` };
  const 遠い = 隔 > 誘い.近間;
  const もと = t.owner && s.castles.some((c) => c.faction === t.owner) ? t.owner : null;
  if (もと && (s.factions[もと] || {}).水軍 && もと !== fid) {
    return { ok: false, 城, 隔, 遠い, why: `${名(s, もと)}そのものの船である。家があるかぎり、よそには付かない（従えるか、家を倒すほかない）` };
  }
  const st = (s.specials || {})[t.id] || {};
  if (st.state === "討伐") return { ok: false, 城, 隔, 遠い, why: "討たれて船手が散っている" };
  const 主 = 衆の主(s, t);
  if (主 && 主.家 === fid) return { ok: false, 城, 隔, 遠い, why: "すでに味方に付いている" };
  if (隣 && atPeace(s, fid, 隣.faction)) {
    return { ok: false, 城, 隔, 遠い, why: `土地の主の${名(s, 隣.faction)}と約束を交わしている。裏で船手を引き抜くことはできない` };
  }
  if (約束の内(s, st)) {
    return { ok: false, 城, 隔, 遠い, why: `${名(s, st.faction)}への合力の約束がある（${st.約束.y}年${st.約束.m}月まで）` };
  }
  if (!途中) {
    if ((s.誘い || []).some((q) => q.fid === fid)) return { ok: false, 城, 隔, 遠い, why: "いま別の水軍衆を誘っている。誘えるのは一度に一つである" };
    if (衆ら().some((v) => (s.specials[v.id] || {}).state === "合力" && s.specials[v.id].faction === fid)) {
      return { ok: false, 城, 隔, 遠い, why: "すでに合力を得ている水軍衆がある。土地を持たずに頼れるのは一つまでである" };
    }
  }
  return { ok: true, why: "", 城, 隔, 遠い, 隣 };
}

/* 月に進む分と、成るまでの月数の見込み */
export function 誘いの歩み(s, fid, t, 使) {
  const 可 = 誘えるか(s, fid, t, { 途中: true });
  const 主 = 衆の主(s, t), 縁 = 主 ? 主.縁 : "無し";
  const f = s.factions[fid] || {}, 威 = f.prestige == null ? 50 : f.prestige;
  const 縛 = 誘い.縛り[縁] == null ? 誘い.縛り.支援 : 誘い.縛り[縁];
  const v = 誘い.歩み * 縛 * (可.遠い ? 誘い.遠い割 : 1)
    * (0.7 + (使者の器(使) / 100) * 0.6) * (0.8 + (威 / 100) * 0.4);
  const 月々 = 誘い.月々 + (可.遠い ? 誘い.遠路 : 0), 月数 = Math.max(1, Math.ceil(100 / v));
  return { 月に: v, 月数, 月々, 計: 誘い.支度 + 月々 * 月数, 縁, 主家: 主 ? 主.家 : null, 遠い: !!可.遠い };
}

/* 誘いを始める（遊ぶ側も他家も、同じ関門をくぐる） */
export function 誘いを始める(s, fid, townId, genId) {
  衆の控えを補う(s);
  const t = TOWNS.find((x) => x.id === townId), f = s.factions[fid], g = s.generals.find((x) => x.id === genId);
  const 可 = 誘えるか(s, fid, t);
  if (!可.ok) return { ok: false, why: 可.why };
  if (!使者に立てるか(s, fid, g)) return { ok: false, why: "使者に立てる者を定めねばならない" };
  if ((s.orders || {})[g.id]) return { ok: false, why: `${g.name}は今月の務めを果たしている` };
  if (f.gold < 誘い.支度) return { ok: false, why: `支度の金（${誘い.支度}貫）が足りない` };
  f.gold -= 誘い.支度;
  const 見 = 誘いの歩み(s, fid, t, g);
  s.誘い = [...(s.誘い || []), { fid, 町: t.id, genId: g.id, 進み: 0, 始: { y: s.year, m: s.month } }];
  s.orders = { ...(s.orders || {}), [g.id]: { cmd: `誘い・${t.name}` } };
  return { ok: true, t, g, 可, 見 };
}

export const その誘い = (s, townId, fid) => (s.誘い || []).find((q) => q.町 === townId && (!fid || q.fid === fid)) || null;

/* 土地の主が引き止める。金を出し、誘いの進みを戻す（一つの誘いに、月に一度） */
export function 引き止める(s, 主, townId, fid) {
  const q = その誘い(s, townId, fid), f = s.factions[主], t = TOWNS.find((x) => x.id === townId);
  if (!q || !f || !t) return { ok: false, why: "誘いの話は無い" };
  const 隣 = 最寄りの城(s, t);
  if (!隣 || 隣.faction !== 主) return { ok: false, why: "その土地を押さえていない" };
  if (q.止 === s.year * 12 + s.month) return { ok: false, why: "今月はもう手を打った" };
  if (f.gold < 誘い.引き止めの値) return { ok: false, why: `金（${誘い.引き止めの値}貫）が足りない` };
  f.gold -= 誘い.引き止めの値;
  const 前 = q.進み;
  q.進み = Math.max(0, q.進み - 誘い.引き止めの効き); q.止 = s.year * 12 + s.month;
  return { ok: true, 前, 後: q.進み, t, 相手: q.fid };
}

/* 使者を選ぶ（他家の采配）。当主・城主・旗頭・国主と、今月の務めのある者は外す */
export function 使者を選ぶ(s, fid) {
  return s.generals.filter((g) => 使者に立てるか(s, fid, g) && !(s.orders || {})[g.id] && !g.役
    && !s.castles.some((c) => c.lordId === g.id)
    && !(s.誘い || []).some((q) => q.genId === g.id))
    .sort((a, b) => 使者の器(b) - 使者の器(a))[0] || null;
}

const 離れる = (st) => { st.state = "中立"; st.faction = null; st.months = 0; delete st.約束; delete st.敗; delete st.滞; delete st.結; };

/* 月送り。誘いを一月進め、合力の続くかどうかを検める。
     告げる(文, 家ら) … 家らのどれかが遊ぶ側なら、画面の報せに載せる */
export function 水軍衆の月(s, { 告げる = () => {} } = {}) {
  衆の控えを補う(s);
  const 記す = (文, 家ら) => { s.chronicle.push({ y: s.year, m: s.month, text: 文 }); 告げる(文, 家ら); };
  /* 一　合力 */
  for (const t of 衆ら()) {
    const st = s.specials[t.id];
    if (!st || st.state !== "合力") continue;
    const fid = st.faction, f = s.factions[fid], 隣 = 最寄りの城(s, t);
    if (!f || !s.castles.some((c) => c.faction === fid)) { 離れる(st); continue; }
    if (隣 && 隣.faction === fid) {
      st.結 = { y: s.year, m: s.month, 前: 衆の出す割(s, t, { 家: fid, 縁: "合力" }) };
      st.state = "保護"; delete st.約束; delete st.敗; delete st.滞;
      記す(`${f.name}が${隣.name}を押さえ、合力していた${t.name}は${f.name}の保護に入った。`, [fid]);
      continue;
    }
    st.滞 = f.gold <= 0 ? (st.滞 || 0) + 1 : 0;
    const 訳 = !s.castles.some((c) => c.faction === fid && isCoastal(c)) ? "海の城を失ったため"
      : st.滞 >= 誘い.銭の滞り ? "合力の銭が滞ったため"
      : (st.敗 || 0) >= 誘い.続く負け ? "船戦に続けて敗れたため" : null;
    if (訳) { 記す(`${訳}、${t.name}が${f.name}への合力をやめた。`, [fid, 隣 && 隣.faction]); 離れる(st); }
  }
  /* 二　誘い */
  if (!(s.誘い || []).length) return;
  const 残 = [];
  for (const q of s.誘い) {
    const t = TOWNS.find((x) => x.id === q.町), f = s.factions[q.fid];
    if (!t || !f || !s.castles.some((c) => c.faction === q.fid)) continue;
    const 可 = 誘えるか(s, q.fid, t, { 途中: true });
    if (!可.ok) { 記す(`${f.name}による${t.name}への誘いは立ち消えた。${可.why}。`, [q.fid]); continue; }
    const 土地の主 = 可.隣 ? 可.隣.faction : null;
    let 使 = s.generals.find((g) => g.id === q.genId);
    if (!使者に立てるか(s, q.fid, 使)) {
      使 = null;
      if (自ら動く(s, q.fid)) { 使 = 使者を選ぶ(s, q.fid); if (使) q.genId = 使.id; }
    }
    const 見 = 誘いの歩み(s, q.fid, t, 使);
    if (!使 || f.gold < 見.月々) {
      q.進み = Math.max(0, q.進み - 誘い.戻り);
      告げる(`${t.name}への誘いが滞っている。${使 ? `音物の金（${見.月々}貫）が足りない` : "使者が城を離れている"}。`, [q.fid]);
      残.push(q);
      continue;
    }
    f.gold -= 見.月々;
    q.進み += 見.月に;
    /* 土地の主が他家なら、蓄えのあるときに、ときおり引き止める。賽は卓の印から起こす（盤の他の出来事はずれない） */
    if (土地の主 && 自ら動く(s, 土地の主) && (s.factions[土地の主].gold || 0) >= 1500
      && 籤(s.卓 || "卓", "引き止め", t.id, s.year, s.month)() < 0.08) {
      const r = 引き止める(s, 土地の主, t.id, q.fid);
      if (r.ok) 告げる(`${名(s, 土地の主)}が${t.name}に金を贈り、${f.name}の誘いを引き止めた。`, [q.fid]);
    }
    if (q.進み >= 100) {
      const st = s.specials[t.id], 前 = 衆の主(s, t);
      離れる(st);
      Object.assign(st, { state: "合力", faction: q.fid, 約束: 月を足す(s.year, s.month, 誘い.約束), 敗: 0, 滞: 0 });
      記す(`${t.name}が${f.name}への合力を約した（${st.約束.y}年${st.約束.m}月まで。船${Math.round(衆の格(t.id).船 * 縁の割.合力)}艘）。`
        + `${前 && 前.家 !== q.fid ? `${名(s, 前.家)}の船は、そのぶん減る。` : ""}`, [q.fid, 土地の主, 前 && 前.家]);
      continue;
    }
    残.push(q);
  }
  if (残.length) s.誘い = 残; else delete s.誘い;
}

/* 月が替わって務めの帳（s.orders）が消えたあとに、使者の務めを書き直す */
export function 使者を留める(s) {
  for (const q of s.誘い || []) {
    const t = TOWNS.find((x) => x.id === q.町);
    if (t && q.genId) s.orders[q.genId] = { cmd: `誘い・${t.name}` };
  }
}

/* 船戦の沙汰。続けて敗れた家からは、合力の衆が離れていく。戦った両家は、しばらく水軍に心を配る（下の 水軍衆の采配） */
export function 海戦の沙汰(s, 勝, 負) {
  for (const t of 衆ら()) {
    const st = (s.specials || {})[t.id];
    if (!st || st.state !== "合力") continue;
    if (st.faction === 負) st.敗 = (st.敗 || 0) + 1;
    else if (st.faction === 勝) st.敗 = 0;
  }
  for (const f of [勝, 負]) if (s.factions[f]) s.factions[f].海の気 = { y: s.year, m: s.month };
}

/* 海を渡れずにいる的を控える（month.js の采配が、勝ち目の足りない海を避けたとき） */
export function 海に阻まれる(s, fid, 的id) {
  const f = s.factions[fid];
  if (!f) return;
  f.海の気 = { y: s.year, m: s.month };
  f.海の阻み = { 的: 的id, y: s.year, m: s.month };
}

/* ------------------------------------------------ 水軍衆の采配（他家）

   海の向こうを狙って勝ち目が足りなかった家と、近ごろ船戦をした家は、水軍を調える。
   まず己の土地の衆に船を与える（支援）。それで足りず、蓄えが厚いときだけ、よその衆を誘う。
   賽は卓の印から起こす。 */
export const 誘う蓄え = 5000, 調える割 = 0.35, 誘う割 = 0.12;
export function 水軍衆の采配(s, fid, { 告げる } = {}) {
  const f = s.factions[fid];
  if (!f) return null;
  const 近ごろ = (v, n) => !!v && monthsBetween(v.y, v.m, s.year, s.month) <= n;
  if (!近ごろ(f.海の気, 6)) return null;
  const 引く = 籤(s.卓 || "卓", "水軍衆", fid, s.year, s.month);
  const 一 = 引く(), 二 = 引く();
  const 列 = SPECIAL_OPTIONS.水軍衆 || [];
  if (一 < 調える割) {
    for (const t of 衆ら()) {
      const 隣 = 最寄りの城(s, t);
      if (!隣 || 隣.faction !== fid) continue;
      const 主 = 衆の主(s, t), 今 = 主 && 主.家 === fid ? 縁の割[主.縁] : 0;
      if (今 >= 1) continue;
      const o = ["支援", "保護"].map((k) => 列.find((x) => x.key === k))
        .find((x) => x && 縁の割[x.key] > 今 && f.gold >= (x.cost || 0) * 2.2);
      if (!o) continue;
      const r = 特殊勢力と結ぶ(s, fid, t.id, o.key);
      if (r.ok) { if (告げる) 告げる(`${f.name}が${t.name}と「${o.key}」を結んだ。`); return { 手: o.key, 先: t.id }; }
    }
  }
  if (二 < 誘う割 && 近ごろ(f.海の阻み, 6) && f.gold >= 誘う蓄え) {
    const 使 = 使者を選ぶ(s, fid);
    if (!使) return null;
    const 候 = 衆ら().filter((t) => 誘えるか(s, fid, t).ok)
      .map((t) => ({ t, 見: 誘いの歩み(s, fid, t, 使) })).sort((a, b) => a.見.月数 - b.見.月数)[0];
    if (!候) return null;
    const r = 誘いを始める(s, fid, 候.t.id, 使.id);
    if (r.ok) {
      const 隣 = r.可.隣;
      if (告げる && 隣) 告げる(`${f.name}の使者が${候.t.name}に出入りし、合力を誘っている（${名(s, 隣.faction)}の土地）。`);
      return { 手: "誘い", 先: 候.t.id };
    }
  }
  return null;
}

/* ------------------------------------------------ 遊ぶ側の下知 */
const 帳に = (s, 行) => { s.ledger = [行, ...(s.ledger || [])].slice(0, 6); };
export function doSasoi(prev, townId, genId) {
  const s = structuredClone(prev), t = TOWNS.find((x) => x.id === townId);
  const r = 誘いを始める(s, s.player, townId, genId);
  if (!r.ok) { s.msg = `${t ? t.name : ""}は誘えない。${r.why}。`; return s; }
  s.chronicle.push({ y: s.year, m: s.month, text: `${名(s, s.player)}が${t.name}へ${r.g.name}を遣わし、合力を誘い始めた。` });
  帳に(s, { cmd: "誘い", cost: 誘い.支度, castle: t.name, general: r.g.name,
    lines: [{ label: "成るまでの見込み", before: 0, after: r.見.月数, unit: "か月" }, { label: "月々の音物", before: 0, after: r.見.月々, unit: "貫" }] });
  return s;
}
export function 誘いをやめる(prev, townId) {
  const s = structuredClone(prev), t = TOWNS.find((x) => x.id === townId), q = その誘い(s, townId, s.player);
  if (!q) return s;
  s.誘い = s.誘い.filter((x) => x !== q);
  if (!s.誘い.length) delete s.誘い;
  if (s.orders) delete s.orders[q.genId];
  s.msg = `${t ? t.name : ""}への誘いを取りやめた。`;
  return s;
}
export function 使者を替える(prev, townId, genId) {
  const s = structuredClone(prev), q = その誘い(s, townId, s.player), g = s.generals.find((x) => x.id === genId);
  if (!q || !使者に立てるか(s, s.player, g)) return s;
  if ((s.orders || {})[g.id] && g.id !== q.genId) { s.msg = `${g.name}は今月の務めを果たしている。`; return s; }
  if (s.orders) delete s.orders[q.genId];
  q.genId = g.id;
  s.orders = { ...(s.orders || {}), [g.id]: { cmd: `誘い・${(TOWNS.find((x) => x.id === townId) || {}).name || ""}` } };
  return s;
}
export function do引き止め(prev, townId, fid) {
  const s = structuredClone(prev), r = 引き止める(s, s.player, townId, fid);
  if (!r.ok) { s.msg = `引き止められない。${r.why}。`; return s; }
  帳に(s, { cmd: "引き止め", cost: 誘い.引き止めの値, castle: r.t.name, general: "―",
    lines: [{ label: `${名(s, r.相手)}の誘い`, before: Math.round(r.前), after: Math.round(r.後), unit: "" }] });
  return s;
}
/* 誘いの具合を、画面に出すためにまとめる */
export const 誘いの様子 = (s, townId) => (s.誘い || []).filter((q) => q.町 === townId)
  .map((q) => ({ ...q, 家名: 名(s, q.fid), 割: clamp(Math.round(q.進み), 0, 99) }));
