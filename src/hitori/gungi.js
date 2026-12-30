/* ==========================================================================
   軍議（物頭・侍大将。案の 戦一「軍議で持ち場を願い出る・策を献じる」）

   遊ぶ人への案：「戦一『軍議で持ち場を願い出る・策を献じる』：合戦前に、先手・脇備え・後備えのどれを願うかを選びます（覚えで
   通るかが決まる）。知略で伏兵・迂回などの策を献じ、採用されれば盤の始めの形が変わります」。答え：「⑵いったんその提案内容で
   実装してみてください」。
     いつ     … 風雲モードの野戦（城攻め・籠城・山賊退治・威力偵察を除く）で、物頭・侍大将（盤の身分が物頭）が組下の組頭を
                持つとき。合戦の始まる前に、盤の画面で軍議を開く（ui/BattleScreen.jsx 軍議の札）。軍議を終えてから合戦が始まり、
                風雲の合戦の決まりどおり背中越しに降りる
     持ち場   … 先手（覚え 四十 から。勲功 一.五倍）・脇備え（覚え 二十五 から。一倍）・後備え（いつでも。〇.七倍）。覚えが
                足りなければ容れられず、これまでどおり預かる隊の内で戦う
     策       … 伏兵（自軍に近い半分の森・林・集落に伏せ、寄せる敵に現れる）・迂回（敵の脇へ回り込んだ所から始める）。容れられる
                見込みは知略で決まる（（知略－十五）÷七十。一割から九割）。容れられれば持ち場の代わりに策の所に立ち、容れられ
                なければ持ち場を見る。策が当たれば（勝ち戦で、伏兵は伏せが敵に現れ、迂回は槍を合わせれば）勲功を 策の功 足す
                総大将の作戦（battle/sakusen.js の四つ）と同じ窓に並べ、正面・待ち受け・包むを献じて容れられれば、全軍のはじめの動きが
                それに変わる（持ち場も別に願い出られる。槍を合わせて勝てば、策が当たったとみなす）。伏兵が容れられれば、組下が隠れ、
                残りの全軍は敵を待つ。遊ぶ人への案：「物頭と侍大将が策を献じる今の軍議を、同じ窓にまとめます」
     組下の隊 … 持ち場か策が容れられれば、主人公は預かる隊から組下（組頭の組をみな）を率いて出る（hitori/kumishita.js
                組下の隊を立てる）。織田家の物頭のように、預かる隊が総大将の本陣のこともあるので、本陣ごとは動かさない。
                組下の隊は主人公を将とする隊で、ここからが主人公の預かる隊（組ごとの下知はこれまでどおり）。もとの隊は采配に任せ、
                合戦が終われば組下の隊はもとの隊へ戻す
     勲功     … 組下の隊で出た戦は、組下の働き（組の兵が破った敵の組・潰した隊・損・討ち）で量って持ち場の倍を掛け、
                策が当たれば足す（hitori/fuun.js 預かる隊の勲功）。願い出て容れられなかったことも記に添える
   値はみな仮
   ========================================================================== */
import { FIELD, FORESTS, WOODS, VILLAGES, terrainAt, fieldScale } from "../battle/field.js";
import { 伏せられる地, notify } from "../battle/corps.js";
import { 作戦の表, 選べる作戦, 作戦を決める, 伏せ場ら } from "../battle/sakusen.js";
import { 組下の隊を立てる, 組の兵 } from "./kumishita.js";

export const 軍議の持ち場 = {
  先手: { 覚え: 40, 倍: 1.5, 説: "陣の前に出て、敵に真っ先に当たる" },
  脇備え: { 覚え: 25, 倍: 1.0, 説: "陣の翼の外に立つ" },
  後備え: { 覚え: 0, 倍: 0.7, 説: "陣のうしろに控える" },
};
export const 持ち場の並び = ["先手", "脇備え", "後備え"];
export const 軍議の策 = {
  伏兵: { 説: "自軍に近い森・林・集落に伏せ、寄せる敵に現れる" },
  迂回: { 説: "敵の脇へ回り込んだ所から寄せる" },
};
export const 策の並び = ["伏兵", "迂回"];
export const 全軍の策 = ["正面", "待ち受け", "包む"];        // 容れられれば、全軍のはじめの動きが変わる（battle/sakusen.js）
export const 策の功 = 2;
export const 策の見込み = (知略) => Math.max(0.1, Math.min(0.9, ((知略 == null ? 25 : 知略) - 15) / 70));

/* 軍議を開けるか。訳を返す（開ければ null）。一人 … ctx.一人（hitori/fuun.js 風雲の一人）。mode … ctx.mode */
export function 軍議を開けるか(b, 一人, mode) {
  if (!b || !一人 || 一人.身分 !== "物頭" || !一人.風雲 || 一人.自ら) return "物頭の風雲の合戦でない";
  if (b.map || mode === "castle" || mode === "主命" || mode === "偵察") return "野戦でない";
  if (!b.組下 || !b.組下.組ら.length || b.組下.預かる隊) return "組下の組頭がいない";
  if (!b.陣 || !b.陣.P || !b.陣.E) return "陣が無い";
  const 親 = b.corps.find((c) => c.id === b.組下.親 && !c.dead && !c.destroyed);
  if (!親 || !親.squads.some((q) => q.men > 0 && q.組下 != null)) return "組下の兵がいない";
  if (!親.squads.some((q) => q.men > 0 && q.組下 == null)) return "預かる隊が空になる";
  return null;
}

/* 自陣から敵陣へ向かう軸（前後）と、それに直交する軸（左右）で測る */
const 軸 = (b) => {
  const P = b.陣.P, E = b.陣.E, dx = E.x - P.x, dy = E.y - P.y, L = Math.hypot(dx, dy) || 1;
  return { P, ux: dx / L, uy: dy / L, vx: -dy / L, vy: dx / L, L };
};
const 前後 = (A, p) => (p.x - A.P.x) * A.ux + (p.y - A.P.y) * A.uy;
const 左右 = (A, p) => (p.x - A.P.x) * A.vx + (p.y - A.P.y) * A.vy;
const 点 = (A, f, s) => ({ x: A.P.x + A.ux * f + A.vx * s, y: A.P.y + A.uy * f + A.vy * s });
/* 陣を敷けない地（ui/MapScreen.jsx 布陣の地を選ぶ と同じ）。当たれば、まわりを少しずつ探して置ける所へ寄せる */
const 避ける地 = new Set(["forest", "wood", "village", "river", "deep", "ford", "marsh", "hill", "sakamichi", "fukami", "ogawa"]);
function 置ける所へ(p0) {
  const 良 = (x, y) => x > 40 && y > 40 && x < FIELD.w - 40 && y < FIELD.h - 40 && !避ける地.has(terrainAt(x, y));
  if (良(p0.x, p0.y)) return p0;
  const 刻 = Math.round(46 * fieldScale());
  for (let r = 1; r <= 6; r++) {
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = p0.x + dx * 刻 * r, y = p0.y + dy * 刻 * r;
      if (良(x, y)) return { ...p0, x, y };
    }
  }
  return null;
}
const 味方の並び = (b, 預) => b.corps.filter((c) => c.side === 預.side && !c.dead && !c.destroyed && !c.ambush && c.squads.some((q) => q.men > 0));

/* 持ち場の所。先手は味方のいちばん前の隊のさらに前、後備えはいちばんうしろの隊のさらにうしろ（どちらも陣の真ん中の筋）、
   脇備えは前の列の高さで、いちばん外の隊のさらに外（預かる隊のいる側から）。返すのは { x, y, 向 }（置けなければ null） */
export function 持ち場の所(b, 持ち場, 預) {
  if (!b || !b.陣 || !預) return null;
  const A = 軸(b), 並 = 味方の並び(b, 預);
  if (!並.length) return null;
  const fs = 並.map((c) => 前後(A, c)), ss = 並.map((c) => 左右(A, c));
  const 段厚 = 120 * fieldScale(), 間 = 175 * fieldScale(), 向 = Math.atan2(A.uy, A.ux);
  let 候補 = [];
  if (持ち場 === "先手") 候補 = [点(A, Math.max(...fs) + 段厚, 0)];
  else if (持ち場 === "後備え") 候補 = [点(A, Math.min(...fs) - 段厚, 0)];
  else if (持ち場 === "脇備え") {
    const 端 = Math.max(...ss.map(Math.abs)) + 間, f = Math.max(...fs), 側 = Math.sign(左右(A, 預)) || 1;
    候補 = [点(A, f, 側 * 端), 点(A, f, -側 * 端)];
  }
  for (const p of 候補) { const q = 置ける所へ(p); if (q) return { x: q.x, y: q.y, 向 }; }
  return null;
}
/* 策の所。伏兵は自軍に近い半分の森・林・集落（battle/corps.js 伏せられる地）のうち、味方の隊から 伏せ場の離れ より離れた、
   前寄りの所（前後の前ほど良く、左右に離れるほど少し悪い。預かる隊から 伏せ場の遠さ のうち）。手近な木立を選ぶと、本陣の
   すぐ脇の村に伏せて、伏兵にならなかった。迂回は両陣のあいだの四割五分ほど前へ出て、味方のいちばん外の隊よりさらに外（盤の
   短い辺の二割二分より外）。返すのは { x, y, 向, 伏せ }（無ければ null） */
const 伏せ場の遠さ = 2400, 伏せ場の離れ = 260;
export function 策の所(b, 策, 預) {
  if (!b || !b.陣 || !預) return null;
  const A = 軸(b), 向 = Math.atan2(A.uy, A.ux);
  if (策 === "伏兵") {
    let 良 = null, 点数 = -Infinity;
    const 並 = 味方の並び(b, 預), 離れ = 伏せ場の離れ * fieldScale();
    /* 敵の来る道の脇（battle/sakusen.js 伏せ場ら）にあれば、そこ */
    const 道脇 = 伏せ場ら(b, 預.side, 12).find((p) => 並.every((c) => Math.hypot(p.x - c.x, p.y - c.y) >= 離れ));
    if (道脇) return { x: 道脇.x, y: 道脇.y, 向, 伏せ: true };
    for (const 群 of [FORESTS, WOODS, VILLAGES]) {
      for (const p of 群) {
        if (Math.hypot(p.x - 預.x, p.y - 預.y) > 伏せ場の遠さ || !伏せられる地(b, p.x, p.y, 預.side)) continue;
        if (並.some((c) => Math.hypot(p.x - c.x, p.y - c.y) < 離れ)) continue;
        const v = 前後(A, p) - 0.2 * Math.abs(左右(A, p));
        if (v > 点数) { 点数 = v; 良 = p; }
      }
    }
    return 良 ? { x: 良.x, y: 良.y, 向, 伏せ: true } : null;
  }
  if (策 === "迂回") {
    const 並 = 味方の並び(b, 預), ss = 並.map((c) => 左右(A, c));
    const 横 = Math.max(Math.max(0, ...ss.map(Math.abs)) + 2 * 175 * fieldScale(), 0.22 * Math.min(FIELD.w, FIELD.h));
    const 側 = Math.sign(左右(A, 預)) || 1;
    for (const s of [側 * 横, -側 * 横]) { const q = 置ける所へ(点(A, 0.45 * A.L, s)); if (q) return { x: q.x, y: q.y, 向 }; }
  }
  return null;
}

/* 軍議を決める。選 … { 持ち場（"先手"・"脇備え"・"後備え" か null）, 策（"伏兵"・"迂回" か null） }。乱 … 策の見込みを振る。
   持ち場か策が容れられれば、組下の隊を立ててそこに置く。返すのは { 文, 隊（組下の隊。立てなければ null） }。b.軍議 に控える */
export function 軍議を決める(b, 一人, 選 = {}, mode, 乱 = Math.random) {
  if (軍議を開けるか(b, 一人, mode)) return { 文: "", 隊: null };
  const 預 = b.corps.find((c) => c.id === b.組下.親);
  const 覚え = 一人.覚え == null ? 50 : 一人.覚え, 知略 = 一人.知略 == null ? 25 : 一人.知略;
  const 文 = []; let 所 = null, 持ち場 = null, 策 = null, 全軍 = null, 倍 = 1;
  if (選.策 && 全軍の策.includes(選.策)) {
    const 行 = 選べる作戦(b, 預.side).find((r) => r.鍵 === 選.策), 名 = 作戦の表[選.策].名;
    if (!行 || !行.可) 文.push(`「${名}」の策は、${行 && 行.訳 ? `${行.訳}ので` : ""}献じられなかった`);
    else if (乱() < 策の見込み(知略)) { 作戦を決める(b, 預.side, 選.策); 全軍 = 選.策; 文.push(`「${名}」の策を献じて容れられた`); }
    else 文.push(`「${名}」の策を献じたが、容れられなかった`);
  } else if (選.策 && 軍議の策[選.策]) {
    const 場 = 策の所(b, 選.策, 預);
    if (!場) 文.push(`${選.策}の策は、${選.策 === "伏兵" ? "伏せられる森・林・集落が無く" : "回り込める地が無く"}献じられなかった`);
    else if (乱() < 策の見込み(知略)) { 所 = 場; 策 = 選.策; 文.push(`${選.策}の策を献じて容れられた`); }
    else 文.push(`${選.策}の策を献じたが、容れられなかった`);
  }
  if (!所 && 選.持ち場 && 軍議の持ち場[選.持ち場]) {
    const 定 = 軍議の持ち場[選.持ち場];
    if (覚え < 定.覚え) 文.push(`${選.持ち場}を願い出たが、覚えが足りず容れられなかった（覚え${定.覚え}から）`);
    else {
      const 場 = 持ち場の所(b, 選.持ち場, 預);
      if (!場) 文.push(`${選.持ち場}を願い出たが、立てる所が無かった`);
      else { 所 = 場; 持ち場 = 選.持ち場; 倍 = 定.倍; 文.push(`${選.持ち場}を願い出て容れられた`); }
    }
  }
  const 隊 = 所 ? 組下の隊を立てる(b, 一人, 所) : null;
  if (隊 && 所.伏せ) { 隊.ambush = true; 隊.revealed = false; 隊.伏兵無用 = false; 隊.order = "待機"; 隊.tx = 隊.x; 隊.ty = 隊.y; }
  if (隊 && 策 === "伏兵") 作戦を決める(b, 預.side, "伏兵", { 隊: 隊.id, 所, 据えた: true });      // 残りの全軍は、組下が現れるまで待つ
  if (隊 && 策 === "迂回") 隊.作戦外 = true;                                                     // 迂回した組下は、全軍の作戦に引き戻されない
  if (!隊) { 持ち場 = null; 策 = null; 倍 = 1; }
  if (全軍) 策 = 全軍;
  if (!文.length) 文.push("持ち場は上司に任せ、策は献じなかった");
  b.軍議 = { 持ち場, 策, 全軍: !!全軍, 倍, 隊id: 隊 ? 隊.id : null, side: 預.side, 文: 文.join("。"), 願った: !!(選.持ち場 || 選.策) };
  const 結び = 隊 ? `${隊.name}を率いて${策 && !全軍 ? `${策}の所` : 持ち場}に立つ` : "預かる隊の内で戦う";
  if (b.log && 文.length > 1) b.log.push({ t: b.t || 0, text: `軍議：${b.軍議.文}。${結び}。` });      // 一つだけなら、下の知らせが記にも載る
  notify(b, `軍議：${文[文.length - 1]}。${結び}。`, 隊 ? "good" : "info");
  return { 文: b.軍議.文, 隊 };
}

/* 組下の隊で出た戦の働き（hitori/fuun.js 預かる隊の勲功）。組下の隊を立てていなければ null */
export function 軍議の働き(b) {
  const 議 = b && b.軍議, 下 = b && b.組下;
  if (!議 || !議.隊id || !下) return null;
  const ids = new Set([議.隊id, ...下.組ら.map((m) => `${議.隊id}#組${m.k}`)]);
  const 組 = 下.組ら.reduce((a, m) => a + ((b.組下の破り || {})[m.k] || 0), 0);
  const 討ち = 下.組ら.reduce((a, m) => a + ((b.組下の討ち || {})[m.k] || 0), 0);
  const 損 = 下.組ら.reduce((a, m) => a + Math.max(0, m.初 - 組の兵(b, m.k)), 0);
  const 隊 = (b.corps || []).find((c) => c.id === 議.隊id);
  const 伏せた = !!(議.伏せ成功 || (隊 && (隊.feats || []).includes("伏兵成功")));
  return { ids, 組, 討ち, 損, 伏せた, 勝: b.result === 議.side };
}
