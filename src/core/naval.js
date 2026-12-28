import { findPathVia, nodeById, roadBetween } from "./paths.js";
import { 軍の損を分ける } from "./roster.js";
import { atPeace, 主を探す, 水軍の家, 通れる城 } from "./state.js";
import { clamp, monthsBetween } from "./util.js";
import { TOWNS } from "../data/castles.js";
import { 衆の格 } from "../data/suigun.js";
import { ROADS } from "../data/roads.js";
import { COAST, px, py } from "../data/geo.js";
import { 船の割り, 鉄甲, 軍船の種 } from "../data/ships.js";

/* ------------------------------------------------------ 海戦（GDD 10章）
   海を渡る軍は、渡りきるまで岸に足をつけられぬ。
   水軍を持つ側が海路を扼せば、船ごと沈められる。
   船戦は陸戦と別物で、兵の数より船と水主の技量がものを言う。 */
export const SEA_UNIT = { name: "船手", per: 60 };        // 一艘あたりの乗り手

/* 海に面した城かどうか（GDD 10章）。

   はじめは海岸線からの近さだけで判じていた。ところが盤の海岸線は粗い。
   測ってみると、内陸の稲葉山城が十一・七で「海に面する」に入り、
   伊予の湯築城が十三・三で外れていた。大内十一城はすべて外れ、河野三城も
   すべて外れる。瀬戸内と九州の家に船が一艘も無いことになっていた。

   拠りどころを二つにする。第一は海路である。その城から船の道が引かれているなら、
   湊があるということであって、それ以上の詮索は要らない。
   第二は従来どおり岸からの近さで、海路の引かれていない小さな浦を拾う。 */
export const COASTAL = new Map();
const 海路の城 = new Set();
for (const r of ROADS) if (r[3] === "海路") { 海路の城.add(r[0]); 海路の城.add(r[1]); }

export function isCoastal(c) {
  if (COASTAL.has(c.id)) return COASTAL.get(c.id);
  if (海路の城.has(c.id)) { COASTAL.set(c.id, true); return true; }
  // 海岸線の点は粗いので、線分への距離で測る
  let near = 1e9;
  for (const seg of COAST) {
    for (let i = 1; i < seg.length; i++) {
      const [x1, y1] = seg[i - 1], [x2, y2] = seg[i];
      const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
      const t = L2 ? clamp(((c.x - x1) * dx + (c.y - y1) * dy) / L2, 0, 1) : 0;
      const d = Math.hypot(x1 + dx * t - c.x, y1 + dy * t - c.y);
      if (d < near) near = d;
    }
    if (near < 9) break;
  }
  /* 岸からどれだけ近ければ湊と見るか。盤の海岸線は粗いので、十三では
     尾張の那古野（十七・〇）や伊予の湯築（十三・三）が外れてしまう。
     海路を第一の拠りどころにしたうえで、ここは十八まで緩める。 */
  const ok = near < 18;
  COASTAL.set(c.id, ok);
  return ok;
}


/* 湊や水軍衆は、いまどの家に付いているか。

   これまでは s.specials[t.id].owner を見ていた。ところが盤の記録に owner という
   欄はない。誼を通じた家は st.faction に書かれる（commands.js の doSpecial）。
   つまり、この判じは常に偽であった。湊の験も、水軍衆の験も、一度も効いていない。
   海に面した城の商いから出る僅かな船だけで海の力を測っていたことになる。

   誼を通じた家があればその家。なければ、もとからの持ち主（t.owner）に付く。
   その家が滅んでいれば、誰のものでもない。 */
export function 湊の主(s, t) {
  if (t.kind === "水軍衆") { const 主 = 衆の主(s, t); return 主 ? 主.家 : null; }
  const st = (s.specials || {})[t.id];
  if (st && st.faction && st.state && st.state !== "中立") return st.faction;
  if (t.owner && (s.castles || []).some((c) => c.faction === t.owner)) return t.owner;
  return null;
}

/* ------------------------------------------------ 要所と船（GDD 10章。第三試作版）

   遊ぶ人の申し出：「要所を味方につけなければ水軍の質や数が集まらず負けるという仕様に
   すべきかと思います」。

   もとは海に面した城の商いの高さで船の数を決め、水軍衆は一所につき高々二十二艘を足す
   だけだった。商いの厚い今川は、水軍衆を一人も抱えずに二十二艘を持ち、志摩の九鬼
   （十六艘）を開幕の二、三か月で落とした（六つの種のうち五つ）。

   いまは、軍船の数と水夫の腕を、味方にした水軍衆と湊だけで決める。
     水軍衆 … 衆ごとに船の数と腕がある（data/suigun.js）。出す船は、関わりの深さで変わる
     湊     … 味方の湊は、わずかな船を出す。腕は並より低い
   城の商いは船を生まない。値は仮。 */
export const 縁の割 = { 支援: 1, 家の衆: 1, 保護: 0.7, 合力: 0.5, もとの縁: 0.5 };
export const 旗の下の割 = 0.5;            // 従属・臣従した家の水軍衆は、主家の船戦に半分を出す
export const 湊の船 = { 従属: 4, 同盟: 3, もとの縁: 2, 制圧: 1 };   // 制圧すると熟練の水主が散る（data/diplo.js）
export const 湊の腕 = 50;
const 湊の届く間 = 90;                    // 味方の海の城から、ここまでの湊が船を出す
const 湊だけの底 = 5;                     // 水軍衆のいない家が、湊の船だけで迎え撃てる数の底

/* その町にいちばん近い城。城も町も動かないので、一度測れば控えておく（core/town.js 特殊勢力の可否 と同じ測り方） */
const 最寄りの控え = new Map();
export function 最寄りの城(s, t) {
  const id = 最寄りの控え.get(t.id);
  if (id) { const c = s.castles.find((x) => x.id === id); if (c) return c; }
  const x = px(t.lon), y = py(t.lat);
  let 近 = null, bd = 1e9;
  for (const c of s.castles) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; 近 = c; } }
  if (近) 最寄りの控え.set(t.id, 近.id);
  return 近;
}

/* その水軍衆は、いまどの家のために、どの縁で船を出すか。どの家にも付いていなければ null。

     支援・保護 … その土地（いちばん近い城）を押さえた家が結んだ縁
     合力       … 土地を持たない家が、年月をかけて誘った縁（govern/suigun.js）
     家の衆     … 家そのものが水軍の家（九鬼・来島・松浦）。家があるかぎり、すべての船が付く
     もとの縁   … もとからの主。主がその土地を押さえているあいだだけ続く

   土地を失えば、もとの縁は切れる。支援・保護も、結んだ家が土地を失えば合力と同じ重さになる
   （土地が無いのに手厚い縁だけが残ると、要所を取られた痛みが無い）。 */
export function 衆の主(s, t) {
  const st = (s.specials || {})[t.id] || {};
  const 居る = (f) => !!f && !!s.factions[f] && s.castles.some((c) => c.faction === f);
  const もと = 居る(t.owner) ? t.owner : null;
  if (st.state === "討伐") return null;                        // 討たれて船手が散った。家の衆でも同じ
  if (st.faction && st.faction !== もと && 居る(st.faction) && 縁の割[st.state]) {
    const c = 最寄りの城(s, t);
    return { 家: st.faction, 縁: c && c.faction === st.faction ? st.state : "合力" };
  }
  if (もと && s.factions[もと].水軍) return { 家: もと, 縁: "家の衆" };
  if (もと && st.faction === もと && 縁の割[st.state]) {
    const c = 最寄りの城(s, t);
    return { 家: もと, 縁: c && c.faction === もと ? st.state : "合力" };
  }
  if (st.state && st.state !== "中立") return null;            // 放置。船を出す者がいない
  if (もと) { const c = 最寄りの城(s, t); if (c && c.faction === もと) return { 家: もと, 縁: "もとの縁" }; }
  return null;
}

/* 縁を結び直した衆の船が、出そろうまでの月数（第三試作版）。

   はじめは、土地を取って金を出したその月に、衆の船がすべて付いた。試しに世を走らせると、今川が
   半年で知多の土地を取り、その月のうちに十四艘を得て、八か月目に志摩の九鬼へ渡った。
   昨日までよその者だった船手が、翌月には総出で旗本のように働く、というのは早すぎる。
   結んだ月は十二分の一、あとは月ごとに同じだけ増え、一年で出そろう。はじめから何艘か出していた
   衆の縁を深めたときは、その数から増える。 */
export const 出そろう月 = 12;
export function 衆の出す割(s, t, 主) {
  const 割 = 縁の割[主.縁] || 0, st = (s.specials || {})[t.id] || {}, 結 = st.結;
  if (!結 || st.faction !== 主.家) return 割;
  const n = monthsBetween(結.y, 結.m, s.year, s.month) + 1;
  return n >= 出そろう月 ? 割 : Math.min(割, 結.前 + Math.max(0, 割 - 結.前) * (Math.max(0, n) / 出そろう月));
}
/* あと何か月で出そろうか（出そろっていれば〇） */
export function 出そろうまで(s, t) {
  const st = (s.specials || {})[t.id] || {}, 主 = 衆の主(s, t);
  if (!st.結 || !主 || st.faction !== 主.家 || 衆の出す割(s, t, 主) >= (縁の割[主.縁] || 0)) return 0;
  return Math.max(0, 出そろう月 - 1 - monthsBetween(st.結.y, st.結.m, s.year, s.month));
}

/* 合力の約束の内か。約束のあいだは、土地の主が誼を通じ直しても引き戻せない（govern/suigun.js） */
export const 約束の内 = (s, st) => !!(st && st.state === "合力" && st.約束
  && (s.year < st.約束.y || (s.year === st.約束.y && s.month <= st.約束.m)));

/* その勢力が持つ水軍の力。衆と湊の内訳も返す（画面と試験が読む）。 */
export function navalPower(s, fid) {
  const 海の城 = s.castles.filter((x) => x.faction === fid && isCoastal(x));   // 山国に水軍はない
  const 衆 = [], 湊 = [];
  if (海の城.length) {
    for (const t of TOWNS || []) {
      if (t.kind === "水軍衆") {
        const 主 = 衆の主(s, t);
        if (!主) continue;
        const 格 = 衆の格(t.id), 我 = 主.家 === fid;
        if (!我 && 主を探す(s, 主.家) !== fid) continue;
        const 艘 = Math.round(格.船 * 衆の出す割(s, t, 主) * (我 ? 1 : 旗の下の割));
        if (艘 > 0) 衆.push({ id: t.id, 名: t.name, 縁: 我 ? 主.縁 : "旗の下", 家: 主.家, 艘, 腕: 格.腕 });
      } else if (t.kind === "港") {
        if (湊の主(s, t) !== fid) continue;
        if (!海の城.some((c) => Math.hypot(px(t.lon) - c.x, py(t.lat) - c.y) < 湊の届く間)) continue;
        const st = (s.specials || {})[t.id] || {};
        const 縁 = st.faction === fid && 湊の船[st.state] ? st.state : "もとの縁";
        湊.push({ id: t.id, 名: t.name, 縁, 艘: 湊の船[縁] });
      }
    }
  }
  const 衆の艘 = 衆.reduce((a, x) => a + x.艘, 0), 湊の艘 = 湊.reduce((a, x) => a + x.艘, 0), 軍 = 衆の艘 + 湊の艘;
  // 腕は、出てくる船の水夫の腕を、船の数でならしたもの
  const 腕 = 軍 ? Math.round((衆.reduce((a, x) => a + x.艘 * x.腕, 0) + 湊の艘 * 湊の腕) / 軍) : 湊の腕;
  // 造ってある鉄甲船（家の宝である。数は家に控えてある）
  const 鉄数 = Math.min(鉄甲.限り, Math.round((s.factions[fid] || {}).鉄甲船 || 0));
  return { ships: 軍 + 鉄数, skill: clamp(腕, 30, 100), tekko: 鉄数, 衆, 湊 };
}

/* ------------------------------------------------ 渡海の船立て（GDD 10章）

   船を持たぬ家が有利になっていた。水軍が三艘に満たなければ迎え撃たれず、
   そのまま渡って陸で戦えたからである。船が無いほうが得をするのでは、
   仕組みとして逆さまである。

   実際には、どの家も海を渡るときは船を出す。軍船が足りなければ、浦の漁船を
   徴し、材木を組み、とにかく浮くものへ兵を乗せて渡った。
   だから船戦は必ず起きる。ただし、その中身が違う。

     軍船（安宅・関船）… 水軍を抱える家だけが持つ。矢倉を上げ、矢玉を積む
     徴した小舟        … どの家でも出せる。漕ぐのは兵であって水主ではない

   船の数は兵の数でも決まる。六千の兵を渡すには百艘余りが要る。
   軍は海の上でも戦うのだから、渡海の船立てがそのまま船団になる。

   軍船は、兵の数に関わりなくすべて出る（第三試作版）。もとは兵を乗せるのに要る艘数までしか
   軍船が出ず、同じ家でも兵が少ないほど船戦に弱かった。海の強さは要所で決まる、と決めたので、
   兵の数では変わらないようにした。足りぬ乗りぶんだけを、徴した小舟で埋める。 */

export const 一艘の乗り = 55;          // 一艘あたり、およそ何人渡せるか
export const 船の限り = 90;            // 盤に並べられる艘数の上限
export const 徴した船の技量 = 34;      // 漕ぐのが兵では、水主の技量は望めない

// 船の格。海の戦は数ではなく、船の格と水主の技量で決まる。
// 徴した小舟は兵を運ぶだけで、戦力には数えない（ほんのわずかだけ置くのは、軍船を一艘も持たない船立てを比べるため）。
export const 船の格 = { tekko: 9.0, atake: 3.2, seki: 1.6, kobaya: 0.6, kobune: 0.02 };

// 船立ての戦力。艘数をそのまま比べては、徴した小舟が軍船と同じ重みになる。
export function 船立ての力(立) {
  if (!立) return 0;
  const n = 立.内訳 || {};
  let 戦 = 0;
  for (const k of 軍船の種) 戦 += (n[k] || 0) * 船の格[k];
  return (戦 || (n.kobune || 0) * 船の格.kobune) * (0.55 + (立.skill || 50) / 140);
}

/* 軍船はすべて出し、乗り切れぬ兵のぶんを徴した小舟で埋める。 */
function 立てる(np, 兵の艘) {
  /* 鉄甲船は船の割りの外にある（GDD 10.5）。
     割りで湧いてくるものではなく、金と歳月をかけて造ったものであるから、
     持っていれば必ず出す。六艘までしかない。 */
  const 鉄 = Math.max(0, Math.min(np.tekko || 0, 鉄甲.限り));
  const 軍 = Math.min(Math.max(0, Math.round(np.ships) - 鉄), 船の限り - 鉄);
  const 雑 = clamp(Math.round(兵の艘) - 鉄 - 軍, 0, 船の限り - 鉄 - 軍);
  const w = 船の割り(np.skill);
  const 和 = w.atake + w.seki + w.kobaya;
  const n = { tekko: 鉄, atake: Math.round(軍 * w.atake / 和), seki: Math.round(軍 * w.seki / 和), kobaya: 0, kobune: 雑 };
  n.kobaya = Math.max(0, 軍 - n.atake - n.seki);
  /* 技量は軍船の水夫の腕。もとは徴した小舟の漕ぎ手とならしていたので、兵を多く連れるほど
     軍船の腕まで落ちた。漁船は戦力に数えない（足しも引きもしない）と決めたので、分けて持つ。 */
  const 艘 = 鉄 + 軍 + 雑, skill = 鉄 + 軍 ? np.skill : 徴した船の技量;
  /* 軍船だけの力も持たせる。

     海を握っているかどうかは、軍船で測らねばならない。
     徴した漁船を数に入れると、兵を多く積んだ側がそれだけで海を握ったことに
     なってしまう。実際そうなっていた。小早川が漁船五十七艘を連れて渡ると、
     軍船九艘の河野が湊から出てこない、という始末である。
     漁船は兵を運ぶものであって、海を制するものではない。 */
  const 軍力 = 船立ての力({ 内訳: { ...n, kobune: 0 }, skill: np.skill });
  return { 内訳: n, ships: 艘, 艘, skill: clamp(skill, 30, 100), 軍船: 軍 + 鉄, 鉄甲: 鉄, 徴船: 雑, 軍力,
    衆: np.衆 || [], 湊: np.湊 || [] };
}

// 渡る側。兵を乗せるだけの船が要る。
export function 渡海の船立て(s, fid, men) {
  return 立てる(navalPower(s, fid), Math.ceil(Math.max(600, men || 0) / 一艘の乗り));
}

/* 迎え撃つ側。兵を渡すわけではないので、出てくるのは軍船だけである。
   もとは浦の漁船も数に入れていたが、漁船は戦力に数えないと決めた。 */
export function 迎え撃つ船立て(s, fid) {
  return 立てる(navalPower(s, fid), 0);
}

/* 海路を渡る軍が迎え撃たれるか（GDD 10章）。

   はじめは「その海域に船を出せる家のうち、もっとも水軍の強い家が迎え撃つ」と
   していた。そのため、小早川が三原から川之江の河野を攻めるのに、関わりのない
   三好の水軍が出てきた。第三者が割って入るのでは、誰と戦っているのか
   分からなくなる。船戦は、渡る側と、渡られる側のあいだで起きる。

   水軍衆のいる家は、船で劣っていても必ず迎え撃つ（第三試作版）。自らの海で、船を持つ者が
   黙って見送ることはない。湊の船だけの家は、数が五艘に届かないか、渡る側の軍船に大きく劣れば
   湊に留まる（二艘三艘で大軍の渡海は止められない）。軍船を持たない家は、海では迎え撃てない。 */
export function seaInterception(s, army, roadKind) {
  if (roadKind !== "海路") return null;
  const 的 = (s.castles || []).find((c) => c.id === army.target);
  const 守 = 的 ? 的.faction : null;
  if (!守 || 守 === army.faction) return null;
  if (atPeace(s, army.faction, 守)) return null;

  // その航路のそばに湊がなければ、そこまで船を出せない
  const A = nodeById(army.path[0]), B = nodeById(army.path[1]);
  if (!A || !B) return null;
  const nearRoute = (c) => {
    const dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy;
    const t = L2 ? clamp(((c.x - A.x) * dx + (c.y - A.y) * dy) / L2, 0, 1) : 0;
    return Math.hypot(A.x + dx * t - c.x, A.y + dy * t - c.y);
  };
  if (!s.castles.some((c) => c.faction === 守 && isCoastal(c) && nearRoute(c) < 120)) return null;

  const mine = 渡海の船立て(s, army.faction, army.men);
  const foe = 迎え撃つ船立て(s, 守);
  if (!foe.軍船 || (!foe.衆.length && !foe.鉄甲 && foe.軍船 < 湊だけの底)) return null;
  /* 水軍衆がいなければ、攻める側が海を握っているとき、迎え撃つ船は出てこない。
     船を並べても打ち払われるだけであって、湊に留めておくほうが理に適う。

     ここは軍船だけで測る。徴した漁船は兵を運ぶものであって、海を制しない。 */
  if (!foe.衆.length && foe.軍力 < mine.軍力 * 0.42) return null;
  return { by: 守, foe, mine, 我: 船立ての力(mine), 彼: 船立ての力(foe) };
}

/* 渡る前に、船戦の勝ち目を計る（〇から一。下の resolveSeaBattle と同じ振れで勝つ割）。
   振れは、画面の海戦を両軍とも水主に委ねて解いたときの勝つ割に合わせてある（力の比 〇.八で一割、
   一で五分、一.二三で九割。風の向きと潮のぶんがこの振れになる）。もとは 〇.七二と〇.五六で、
   札に五割と出ても、画面では一割しか勝てない海があった。 */
const 振れの底 = 0.90, 振れの幅 = 0.20;
export function 船戦の勝ち目(我, 彼) {
  const q = Math.sqrt(Math.max(0, 我) / Math.max(1e-6, 彼)), n = 40;
  let w = 0;
  for (let i = 0; i < n; i++) w += clamp((q * (振れの底 + 振れの幅 * (i + 0.5) / n) - 振れの底) / 振れの幅, 0, 1);
  return w / n;
}

/* 路をたどって的の城へ寄せるとき、海を越えて岸へ上がれる見込み。海路が無いか、迎え撃つ船が無ければ一。 */
export function 海の勝ち目(s, fid, 路, 的id, men) {
  let p = 1;
  for (let i = 1; i < (路 || []).length; i++) {
    const r = roadBetween(路[i - 1], 路[i]);
    if (!r || r[3] !== "海路") continue;
    const 当 = seaInterception(s, { faction: fid, target: 的id, men, path: [路[i - 1], 路[i]] }, "海路");
    if (当) p *= 船戦の勝ち目(当.我, 当.彼);
  }
  return p;
}

/* 采配は、一月のうちに同じ海を何度も計る。海路の一区間ごとに、攻める家と守る家の組で一度だけ計って控える
   （軍船の数は兵の数で変わらないので、組と区間で決まる）。控えはその月の盤かぎりで、記録には残らない */
const 月の控え = new WeakMap();
function 区間の勝ち目(s, fid, a, b, 的id) {
  const 的 = s.castles.find((c) => c.id === 的id);
  if (!的 || 的.faction === fid) return 1;
  const 印 = `${s.year}/${s.month}`;
  let 帳 = 月の控え.get(s);
  if (!帳 || 帳.印 !== 印) { 帳 = { 印, 目: new Map() }; 月の控え.set(s, 帳); }
  const k = `${fid}|${的.faction}|${a}|${b}`;
  if (!帳.目.has(k)) 帳.目.set(k, 海の勝ち目(s, fid, [a, b], 的id, 3000));
  return 帳.目.get(k);
}
function 采配の海の目(s, fid, 路, 的id) {
  let p = 1;
  for (let i = 1; i < 路.length; i++) {
    const r = roadBetween(路[i - 1], 路[i]);
    if (r && r[3] === "海路") p *= 区間の勝ち目(s, fid, 路[i - 1], 路[i], 的id);
  }
  return p;
}

/* 他家の采配が海を渡る底（第三試作版）。勝ち目がこれに届かなければ渡らず、陸路に替えるか、水軍衆を味方にする。 */
export const 渡る勝ち目 = 0.6;
export function 陸の道(s, fid, from, to) {
  if (from === to) return [from];
  const 山越え = 水軍の家(s, fid) ? ["山道", "難所"] : [];
  return findPathVia(from, to, 通れる城(s, fid), (r) => !r || (r[3] !== "海路" && !山越え.includes(r[3])));
}
/* 海の勝ち目まで見て、寄せる道を選ぶ。渡れば負ける海なら陸の道を、それも無ければ null を返す。
   阻まれたときは、呼ぶ側が渡した 阻む(的id) を呼ぶ */
export function 寄せる道(s, fid, from, to, 道, 阻む) {
  if (!道 || 采配の海の目(s, fid, 道, to) >= 渡る勝ち目) return 道;
  const 陸 = 陸の道(s, fid, from, to);
  if (!陸 && 阻む) 阻む(to);
  return 陸;
}

export function resolveSeaBattle(s, army, inter) {
  /* 盤の外で解くときの帰趨。船の格と水主の技量で測る（船立ての力）。
     艘数をそのまま比べては、徴した小舟が軍船と同じ重みになってしまう。 */
  const av = Math.sqrt(船立ての力(inter.mine)) * (振れの底 + Math.random() * 振れの幅);
  const dv = Math.sqrt(船立ての力(inter.foe)) * (振れの底 + Math.random() * 振れの幅);
  const win = av > dv;
  const r = Math.min(av, dv) / Math.max(av, dv);
  // 負ければ大きく沈む。海の上に退き場はない。
  const lost = Math.round(army.men * (win ? 0.04 + r * 0.05 : 0.16 + r * 0.16));
  軍の損を分ける(s, army, lost);
  return { win, lost, foeName: s.factions[inter.by].name };
}


/* ------------------------------------------------ 鉄甲船を造る（GDD 10.5）

   天正六年（一五七八）、九鬼嘉隆が伊勢で六艘を造った。舷に鉄を張った大船で、
   焙烙も火矢も通らなかったと伝わる。木津川口で毛利の船を退けたのはこの船である。

   誰にでも造れるものではない。海に面した城で、湊か水軍衆を抱えていること。
   金と歳月がかかる（普請を積み重ねる）。そして六艘より多くは造れない。 */
export function 鉄甲船を造れるか(s, c) {
  if (!c) return { ok: false, why: "" };
  const f = s.factions[c.faction];
  if (!f) return { ok: false, why: "" };
  if (s.year < 鉄甲.始まりの年) {
    return { ok: false, why: `鉄を張った船を思いつく者はまだいない（${鉄甲.始まりの年}年より）` };
  }
  if ((f.鉄甲船 || 0) >= 鉄甲.限り) return { ok: false, why: `鉄甲船は${鉄甲.限り}艘が限りである` };
  if (!isCoastal(c)) return { ok: false, why: "海に面した城でなければ船は造れない" };
  const 湊 = (TOWNS || []).some((t) => (t.kind === "港" || t.kind === "水軍衆")
    && 湊の主(s, t) === c.faction && Math.hypot(px(t.lon) - c.x, py(t.lat) - c.y) < 90);
  if (!湊) return { ok: false, why: "湊か水軍衆を抱えていなければ、これほどの船は造れない" };
  if (f.gold < 鉄甲.手間) return { ok: false, why: `${鉄甲.手間}貫が要る` };
  return { ok: true, why: "" };
}

// 造船の下知ひとたび。政務の高い者ほど早く進む。積み上がれば一艘できあがる。
export function 鉄甲船の普請(s, c, gen) {
  const 可 = 鉄甲船を造れるか(s, c);
  if (!可.ok) return { ok: false, why: 可.why };
  const f = s.factions[c.faction];
  f.gold -= 鉄甲.手間;
  const 進 = Math.round(18 + (gen ? gen.gov : 60) / 5);
  const 前 = Math.round(f.鉄甲普請 || 0);
  f.鉄甲普請 = 前 + 進;
  let 成 = false;
  if (f.鉄甲普請 >= 鉄甲.普請) {
    f.鉄甲普請 -= 鉄甲.普請;
    f.鉄甲船 = (f.鉄甲船 || 0) + 1;
    成 = true;
  }
  return { ok: true, 進, 前, 後: Math.round(f.鉄甲普請), 成, 数: f.鉄甲船 || 0 };
}
