/* ==========================================================================
   小荷駄（GDD 7.3 / 9.2。キャンペーンだけ。値は仮）

   遊ぶ側の申し出は「輸送部隊(名称は史実にしたがって考えてください)を別途送れるようにしたいですね。輸送部隊は数十人から
   100人程度で構成され、半年分までの追加の兵糧を輸送して包囲軍に届けるものです。これに対しても、もし敵の他の城(包囲されている
   城はもちろん兵を出せない)とこの部隊が通る道が繋がっていたら輸送部隊を襲うことができて、相手に襲われたら逆に奪われて包囲されて
   いる城に入れられてしまい、兵糧攻めの期間が延びる、みたいな仕様にしたいです」であった。

     編成   … 発つ城の者が小荷駄奉行を務め、足軽が護衛に付く（武将は要らない）。護衛は五十人から百人で、積む米の量で決まる。
              人夫と馬は兵に数えない
     積む量 … 囲む軍のひと月分から半年分まで。米は発つ城の蔵から出す（留守の蓄えは残す）。運び賃は、同じ米をはじめから軍に
              積むときと同じ（遊ぶ側だけが払うのも、軍と同じ）
     道のり … 十日の支度のあと、十日に六十五キロ。軍と同じ道を通り、敵に囲まれた味方の城は避ける
     襲う城 … 通る道の城や町から、一本の道で直につながる敵の城。囲まれている城からは出られず、難所と海路の先からは届かない。
              囲まれた家の城のほか、その旗の下の家と、同盟・従属の家の城も襲える。一つの城が一つの小荷駄を襲うのは一度まで
     奪う   … 襲うのは将が一人と、兵三百人まで。その十日のうちに襲って城へ戻るので、支度は要らない。奪った米は囲まれた城へ
              運び込む。付城を二つとも築き上げた囲みでは運び込めないので、襲った城の蔵に入れる（下の 固い囲みか）
     敵の軍 … 途中で敵の軍と行き合えば、米はその軍に奪われる
   盤は開かず、結果だけを知らせる。他家も旗頭も、同じ決まりで送り、襲う。

   小荷駄は軍（s.armies）とは別の帳（s.小荷駄）に置く。軍に交ぜると、着陣・合流・戦の始末が、将のいない小さな軍として捌いて
   しまうからである。帳の一件は
     { id, 家, 出, 城, path, prog, 支度, 護衛, 米, 済: [もう襲った城], 襲う?: { 城, 将 }（遊ぶ人の下知）, 問うた? }
   ========================================================================== */
import { ROAD_ADJ, roadBetween, 道のりの尺 } from "../core/paths.js";
import { atPeace, relOf, 同じ旗の下, 軍の道, 通れる城 } from "../core/state.js";
import { 寄せる軍ら, 囲む軍は } from "../core/engun.js";
import { 一足, 一足が当たるか, 敵どうしか } from "../core/ikiai.js";
import { 守りの寄親, 守りを旗頭に任せるか } from "../core/inin.js";
import { 城の保ち, 城の兵, 寄せ手の刻み, 蔵の限り } from "../core/kakomi.js";
import { 寄せる道 } from "../core/naval.js";
import { minGarrison } from "../core/rank.js";
import { rosterSync } from "../core/roster.js";
import { 付城の限り } from "../core/tsukejiro.js";
import { 先の日付, 十日刻みか, 城にいる軍か, 旬の足, 月の刻み, 道の刻み } from "../core/toki.js";
import { clamp, fmt } from "../core/util.js";
import { 留守の蓄え, 運び賃, 運び賃を払う, 陣中の食い扶持 } from "./war.js";

export const 荷の月ら = [1, 2, 3, 4, 5, 6];        // 囲む軍の何か月分を積むか
export const 襲う兵の限り = 300;
const 襲う兵の底 = 100;                             // これより少ない手勢では襲えない
const 身内の目 = 0.7, 約束の目 = 0.35;              // 采配の城が襲いに出る割。囲まれた家とその旗の下の家／同盟・従属の家
const 荷を頼む刻み = 6;                             // 采配は、寄せ手の兵糧が二か月を切れば小荷駄を頼む

const 城は = (s, id) => s.castles.find((c) => c.id === id) || null;
const 家名 = (s, fid) => (s.factions[fid] || {}).name || "";
const 身内か = (s, a, b) => a === b || 同じ旗の下(s, a, b);
const 囲みは = (s, 城id) => (s.sieges || []).find((x) => x.castleId === 城id) || null;
export const 小荷駄ら = (s) => (s && s.小荷駄) || [];
/* 地図に印を出す小荷駄（城を発ったもの。よその家のものも、街道の軍と同じく見える）。軍と同じ形に直して返す */
export const 荷の印ら = (s) => 小荷駄ら(s).filter((k) => !(k.支度 > 0))
  .map((k) => ({ id: k.id, faction: k.家, path: k.path, prog: k.prog, target: k.城, men: k.護衛, 荷: k.米 }));
/* 護衛の数。米百石につき一人を五十人に足し、百人まで（三千石なら八十人） */
export const 護衛の数 = (米) => clamp(Math.round((50 + 米 / 100) / 10) * 10, 50, 100);
/* 囲む軍の何か月分かを、石に直す（囲む軍は月に二度食う。govern/war.js 陣中の食い扶持） */
export const 荷の米 = (軍, 月) => Math.round((軍.men || 0) * 陣中の食い扶持 * 月);
/* 奪った米を運び込めないほど固い囲みか。付城を二つとも築き上げた囲みである。采配どうしの囲みの包囲率（六十に、付城ひとつにつき
   十二を足す）なら、後詰の入れない七十五を超えるところに当たる。遊ぶ人の囲みの包囲率は、一つの軍で囲むだけで八十二になるので、
   率では測らない（率で測ると、奪われた米が城へ入ることが一度も無くなる） */
export const 固い囲みか = (sg) => !!sg && (sg.付城 || 0) >= 付城の限り;

/* ------------------------------------------------------------ 道 */
/* 小荷駄の通る道。軍と同じ道のうち、敵に囲まれた城を通らないもの。負ける見込みの海も渡らない（core/naval.js 寄せる道） */
export function 荷の道(s, 家, 出, 先) {
  const 囲まれ = new Set((s.sieges || []).map((x) => x.castleId));
  const 道 = 軍の道(s, 家, 出, 先, (id) => !囲まれ.has(id)), 渡 = 道 && 道.length > 1 ? 寄せる道(s, 家, 出, 先, 道) : null;
  return 渡 && !渡.slice(1, -1).some((id) => 囲まれ.has(id)) ? 渡 : null;
}
/* 十日ぶん進める。k（path と prog）を書き換え、通った一足の控えを返す（core/ikiai.js 一足と同じ書き方） */
function 歩ませる(k, 家) {
  const 足 = [];
  let 残 = 旬の足;
  while (残 > 1e-6 && k.path.length > 1) {
    const [u, v] = k.path, 要 = 道のりの尺([u, v], 家), 余 = 要 * (1 - k.prog), 着く = 残 >= 余 - 1e-6;
    const 後 = 着く ? 1 : k.prog + 残 / 要, 始 = 1 - 残 / 旬の足;
    残 = 着く ? 残 - 余 : 0;
    足.push(一足(u, v, k.prog, 後, 始, 1 - 残 / 旬の足));
    if (着く) { k.path = k.path.slice(1); k.prog = 0; } else k.prog = 後;
  }
  return 足;
}
const 通る所 = (足) => [...new Set(足.flatMap((p) => [p.u, p.v]))];
/* 着くまでの刻みの数（支度の残りを含む） */
export const 荷の刻み = (k) => {
  const 写 = { path: k.path, prog: k.prog };
  let n = Math.max(0, k.支度 || 0);
  while (写.path.length > 1 && n < 99) { 歩ませる(写, k.家); n += 1; }
  return n;
};

/* ------------------------------------------------------------ 襲う城 */
/* その家の城は、小荷駄を襲う側に立つか。囲まれた家と、その旗の下の家、同盟・従属の家。送る家と約束のある家は手を出さない */
function 襲う側の家か(s, 家, 囲城, fid) {
  if (!囲城 || fid === 家 || 同じ旗の下(s, fid, 家) || atPeace(s, fid, 家) || atPeace(s, 家, fid)) return false;
  return 身内か(s, fid, 囲城.faction) || (atPeace(s, fid, 囲城.faction) && relOf(s, fid, 囲城.faction).state !== "不可侵");
}
/* 所ら（城と町の id の並び）のどこかへ一本の道で直につながる、襲う側の城。k は { 家, 城 } があればよい */
export function 荷を襲える城ら(s, k, 所ら) {
  const 囲城 = 城は(s, k.城), 出 = new Map();
  for (const n of 所ら) for (const m of ROAD_ADJ[n] || []) {
    if (出.has(m) || m === k.城) continue;
    const 道 = roadBetween(n, m), c = 城は(s, m);
    if (!c || !道 || 道[3] === "海路" || 道[3] === "難所" || 囲みは(s, m) || !襲う側の家か(s, k.家, 囲城, c.faction)) continue;
    出.set(m, c);
  }
  return [...出.values()];
}
/* 送る前に見せる、襲われるおそれのある城（道の初めから終わりまで） */
export const 道を襲える城ら = (s, 家, 囲城id, 道) => 荷を襲える城ら(s, { 家, 城: 囲城id }, 道 || []);
/* 次の十日に通る所と、そこを襲える城（まだ一度も襲っていないもの）。支度のさなかの小荷駄は、外からは見えない */
export function 次に襲える城ら(s, k) {
  if (!k || k.支度 > 0 || k.path.length < 2) return [];
  return 荷を襲える城ら(s, k, 通る所(歩ませる({ path: k.path, prog: k.prog }, k.家))).filter((c) => !(k.済 || []).includes(c.id));
}
/* その城から襲いに出せる兵。遊ぶ側の城は城の兵のうち三百人まで、采配の城は守りに要る兵を残した余りから */
export function 襲いに出せる兵(s, c, 余りだけ = false) {
  const 兵 = Math.min(襲う兵の限り, Math.round(c.local || 0), 余りだけ ? Math.round(城の兵(s, c) - minGarrison(c)) : Infinity);
  return 兵 >= 襲う兵の底 ? 兵 : 0;
}
export const 襲える将ら = (s, c) => s.generals.filter((x) => x.at === c.id && x.faction === c.faction && !x.captive);
/* 奪える見込み。襲う兵の数に、将の武勇と知略の平均（五十で一倍、百で一.五倍）を掛け、護衛の三倍と比べる */
export function 奪う見込み(将, 兵, 護衛) {
  const 力 = 兵 * (0.5 + ((将.valor || 0) + (将.wit || 0)) / 200);
  return clamp(力 / Math.max(1, 力 + 護衛 * 3), 0.1, 0.85);
}
const 腕の順 = (a, b) => (b.valor + b.wit) - (a.valor + a.wit);

/* 遊ぶ人の城が、遊ぶ人の下知で襲うか。守りを旗頭に預けた城が囲まれているときは、旗頭の受け持ちの城が自ら判じる */
function 下知で襲う城か(s, k, c) {
  if (s.autoPlay || c.faction !== s.player) return false;
  const 囲城 = 城は(s, k.城), 旗 = 囲城 && 守りを旗頭に任せるか(s, 囲城, 囲む軍は(s, 囲城));
  return !旗 || (守りの寄親(s, c) || {}).id !== 旗.id;
}
/* 遊ぶ人が、次の十日に襲いに出せる城（将がいて、兵が足りるもの） */
export const 遊ぶ人が襲える城ら = (s, k) => (!s || s.風雲 || s.autoPlay ? []
  : 次に襲える城ら(s, k).filter((c) => 下知で襲う城か(s, k, c) && 襲いに出せる兵(s, c) && 襲える将ら(s, c).length));
/* 遊ぶ人に「襲いますか」と尋ねる小荷駄。一つの小荷駄につき一度だけ尋ねる。あとからは、地図の印を押して下知できる */
export const 襲うか問う荷 = (s) => 小荷駄ら(s).find((k) => !k.問うた && !k.襲う && 遊ぶ人が襲える城ら(s, k).length) || null;
export function 襲いを下知する(s, id, 城, 将) {
  const k = 小荷駄ら(s).find((x) => x.id === id);
  if (!k) return s;
  k.問うた = true;
  if (城 && 将) k.襲う = { 城, 将 };
  return s;
}

/* ------------------------------------------------------------ 送る */
/* 小荷駄を出せる城（近い順）。米 を渡せば、それだけ積める城に限る。
   返すのは { 城, 道, 刻, 積める }。刻は十日の支度を含む */
export function 荷を出せる城ら(s, 家, 囲城id, 米 = 0) {
  if (!十日刻みか(s)) return [];
  const 出 = [];
  for (const c of s.castles) {
    if (c.faction !== 家 || c.id === 囲城id || 囲みは(s, c.id) || (c.local || 0) < 150) continue;
    const 積める = Math.max(0, Math.round((c.food || 0) - 留守の蓄え(c)));
    if (積める < Math.max(1, 米)) continue;
    const 道 = 荷の道(s, 家, c.id, 囲城id);
    if (道) 出.push({ 城: c, 道, 刻: 1 + 道の刻み(s, 道, 家), 積める });
  }
  return 出.sort((a, b) => a.刻 - b.刻 || b.積める - a.積める);
}
/* 小荷駄を出す。遊ぶ人が送るときだけ運び賃を払う（他家と旗頭は、軍を出すときと同じく払わない）。返すのは帳の一件。
   出せなければ null */
export function 小荷駄を出す(s, { 家, 出, 城, 月, 米, 払う = false }) {
  const 元 = 城は(s, 出), 囲城 = 城は(s, 城), 軍 = 囲城 && 囲む軍は(s, 囲城), 道 = 元 && 囲城 ? 荷の道(s, 家, 出, 城) : null;
  if (!元 || !軍 || !道 || 元.faction !== 家 || !身内か(s, 軍.faction, 家) || 囲みは(s, 出)) return null;
  const 積む = Math.round(米 == null ? 荷の米(軍, 月) : 米), 護衛 = 護衛の数(積む);
  if (!(積む > 0) || 積む > Math.max(0, (元.food || 0) - 留守の蓄え(元)) || 元.local < 護衛) return null;
  if (払う) 運び賃を払う(s, 軍.men, 積む / Math.max(1, 荷の米(軍, 1)));
  元.food -= 積む;
  元.local -= 護衛;
  rosterSync(元, "rost", 元.local, `loc-${元.id}`);
  s.軍番 = (s.軍番 || 0) + 1;
  const k = { id: `n${s.year}-${s.month}-${s.軍番}`, 家, 出, 城, path: 道, prog: 0, 支度: 1, 護衛, 米: 積む, 済: [] };
  s.小荷駄 = [...小荷駄ら(s), k];
  return k;
}
/* 遊ぶ人が送るときの運び賃（画面で先に見せる） */
export const 荷の運び賃 = (軍, 月) => 運び賃(軍.men, 月);

/* 兵と米を城へ戻す。発った城が失われたか囲まれていれば、その家のいちばん近い城へ。入れる城が一つも無ければ散る */
function 城へ戻す(s, k, 兵, 米) {
  const 元 = 城は(s, k.出), 帰 = 元 && 元.faction === k.家 && !囲みは(s, 元.id) ? 元
    : s.castles.filter((c) => c.faction === k.家 && !囲みは(s, c.id)).map((c) => ({ c, 道: 軍の道(s, k.家, k.path[0], c.id) }))
      .filter((v) => v.道).sort((a, b) => a.道.length - b.道.length).map((v) => v.c)[0];
  if (!帰) return null;
  帰.local += Math.max(0, 兵);
  帰.food = Math.max(0, (帰.food || 0) + Math.max(0, 米));
  rosterSync(帰, "rost", 帰.local, `loc-${帰.id}`);
  return 帰;
}

/* ------------------------------------------------------------ 進める */
/* 小荷駄を一刻み進める（govern/month.js 時を進める。軍の行き合いを裁いたあと、囲みを進める前）。足取り は、この刻みに軍が通った
   道の控え。返すのは、遊ぶ側に見せる報せ */
export function 小荷駄を進める(s, 足取り = new Map()) {
  if (!小荷駄ら(s).length) return [];
  const 報 = [], 残る = [], 名 = (id) => (城は(s, id) || {}).name || "", 我 = (fid) => !s.autoPlay && 身内か(s, s.player, fid);
  const 記す = (文) => s.chronicle.push({ y: s.year, m: s.month, text: 文 });
  for (const k of 小荷駄ら(s)) {
    const 囲城 = 城は(s, k.城), 自 = k.家 === s.player && !s.autoPlay;
    if (!囲城) continue;
    /* まだ発っていないうちに、発つ城が囲まれたら取りやめて、米も護衛も城へ戻す（出陣の支度と同じ）。城が敵の手に
       落ちたら、米は城とともに奪われ、護衛は散る */
    const 元城 = 城は(s, k.出);
    if (元城 && k.prog === 0 && k.path[0] === k.出 && (囲みは(s, k.出) || 元城.faction !== k.家)) {
      元城.food = (元城.food || 0) + k.米;
      if (元城.faction === k.家) { 元城.local += k.護衛; rosterSync(元城, "rost", 元城.local, `loc-${元城.id}`); }
      if (自) 報.push(元城.faction === k.家 ? `${元城.name}が囲まれたので、${囲城.name}の囲みへの小荷駄は取りやめた（兵糧${fmt(k.米)}石は蔵に戻した）。`
        : `${元城.name}が落ち、${囲城.name}の囲みへ送るはずの小荷駄（兵糧${fmt(k.米)}石）も奪われた。`);
      continue;
    }
    if (!s.castles.some((c) => c.faction === k.家)) continue;                                  // 家が滅んだ
    if (k.支度 > 0) { k.支度 -= 1; 残る.push(k); continue; }
    const 軍 = 囲む軍は(s, 囲城), 続く = !!軍 && 身内か(s, 軍.faction, k.家), 落ちた = 身内か(s, 囲城.faction, k.家);
    /* 囲みが解けていれば引き返す。城が味方の手に落ちていれば、その城の蔵へ届ける（その城が敵に囲まれていれば、入れずに引き返す） */
    const 引き返す = (訳) => {
      const 帰 = 城へ戻す(s, k, k.護衛, k.米);
      if (自) 報.push(`${囲城.name}へ向かう小荷駄は、${訳}${帰 ? `${帰.name}へ引き返した（兵糧${fmt(k.米)}石は蔵に戻した）。` : "散り散りになった。"}`);
    };
    if (!続く && (!落ちた || 囲みは(s, k.城))) { 引き返す(落ちた ? "城が敵に囲まれたので、" : "囲みが解けたので、"); continue; }
    /* 行く手の城が敵の手に渡ったか囲まれたら、道を採り直す（次の城か町から。そこへ進めなければ、来た所から） */
    const 通れる = 通れる城(s, k.家), 塞がる = (id) => id !== k.城 && !!城は(s, id) && (!!囲みは(s, id) || !通れる(id));
    if (k.path.slice(1).some(塞がる)) {
      const 先から = k.prog > 0 && !塞がる(k.path[1]) ? 荷の道(s, k.家, k.path[1], k.城) : null;
      const 元から = 先から ? null : 荷の道(s, k.家, k.path[0], k.城);
      if (先から) k.path = [k.path[0], ...先から];
      else if (元から) { k.path = 元から; k.prog = 0; }
      else { 引き返す("行く手を塞がれ、"); continue; }
    }
    const 足 = 歩ませる(k, k.家);
    const 失う = (割) => { const n = Math.min(k.護衛, Math.round(k.護衛 * 割)); k.護衛 -= n; return n; };

    /* 途中で敵の軍と行き合えば、米はその軍に奪われる */
    const 荷の軍 = { faction: k.家, target: k.城 };
    const 敵軍 = (s.armies || []).find((a) => !a.dead && a.men > 0 && !城にいる軍か(a) && 敵どうしか(s, 荷の軍, a)
      && ((足取り.get(a.id) || []).some((q) => 足.some((p) => 一足が当たるか(p, q)))
        || ((a.path || []).length <= 1 && 足.some((p) => p.後 >= 1 && p.v === a.at && p.v !== k.城))));
    if (敵軍) {
      敵軍.food = (敵軍.food || 0) + k.米;
      失う(0.5);
      城へ戻す(s, k, k.護衛, 0);
      const 文 = `${囲城.name}の囲みへ向かう${家名(s, k.家)}の小荷駄が${家名(s, 敵軍.faction)}の軍に行き合い、兵糧${fmt(k.米)}石を奪われた。`;
      記す(文);
      if (我(k.家) || 我(敵軍.faction)) 報.push(文);
      continue;
    }

    /* 道につながる敵の城が襲う。一度の十日に襲うのは一つの城だけ。遊ぶ人の下知があれば、それを先にする */
    const 襲える = 続く ? 荷を襲える城ら(s, k, 通る所(足)).filter((c) => !(k.済 || []).includes(c.id)) : [];
    let 手 = null;
    if (k.襲う) {
      const c = 襲える.find((x) => x.id === k.襲う.城), 将 = c && 襲える将ら(s, c).find((x) => x.id === k.襲う.将), 兵 = c ? 襲いに出せる兵(s, c) : 0;
      if (将 && 兵) 手 = { c, 将, 兵 };
      else 報.push(`${名(k.襲う.城)}から${家名(s, k.家)}の小荷駄を襲うことはできなかった（${!c ? "道が外れた" : !将 ? "将が城にいない" : "兵が足りない"}）。`);
      delete k.襲う;
    }
    if (!手) {
      const 采 = 襲える.filter((c) => !下知で襲う城か(s, k, c)).map((c) => {
        const 将 = [...襲える将ら(s, c)].sort(腕の順)[0], 兵 = 襲いに出せる兵(s, c, true);
        return 将 && 兵 ? { c, 将, 兵, 見: 奪う見込み(将, 兵, k.護衛) } : null;
      }).filter(Boolean).sort((a, b) => b.見 - a.見);
      for (const q of 采) {
        k.済 = [...(k.済 || []), q.c.id];
        if (Math.random() >= (身内か(s, q.c.faction, 囲城.faction) ? 身内の目 : 約束の目)) continue;      // 気づかぬか、出そびれた
        手 = q; break;
      }
    }
    if (手) {
      const { c, 将, 兵 } = 手, 奪った = Math.random() < 奪う見込み(将, 兵, k.護衛);
      k.済 = [...new Set([...(k.済 || []), c.id])];
      const 手負い = Math.min(c.local, Math.round(兵 * (奪った ? 0.03 + Math.random() * 0.05 : 0.08 + Math.random() * 0.1)));
      c.local -= 手負い;
      rosterSync(c, "rost", c.local, `loc-${c.id}`);
      const 討 = 失う(奪った ? 0.4 + Math.random() * 0.3 : 0.1 + Math.random() * 0.2);
      const 頭 = `${囲城.name}の囲みへ向かう${家名(s, k.家)}の小荷駄を、${c.name}の${将.name}が兵${fmt(兵)}人で襲い、`;
      const 知る = 我(k.家) || 我(c.faction) || 我(囲城.faction);
      if (奪った) {
        /* 奪った米の行き先。固い囲みなら、囲まれた城へは運び込めない。蔵に入りきらない米も、襲った城へ */
        const 入 = 固い囲みか(囲みは(s, k.城)) ? 0 : Math.min(k.米, Math.max(0, 蔵の限り(囲城) - (囲城.food || 0)));
        囲城.food = (囲城.food || 0) + 入;
        c.food = (c.food || 0) + k.米 - 入;
        城へ戻す(s, k, k.護衛, 0);
        const 先 = 入 >= k.米 ? `米は${囲城.name}へ運び込んだ`
          : 入 > 0 ? `米のうち${fmt(入)}石は${囲城.name}へ運び込み、残りは${c.name}の蔵に入れた`
            : `米は${固い囲みか(囲みは(s, k.城)) ? "付城に阻まれて城へは入れず、" : ""}${c.name}の蔵に入れた`;
        const 文 = `${頭}兵糧${fmt(k.米)}石を奪った。${先}。`;
        記す(文);
        if (知る) 報.push(文);
        continue;
      }
      const 文 = `${頭}追い払われた（襲った兵${fmt(手負い)}人、護衛${fmt(討)}人を失う）。小荷駄は先へ進んだ。`;
      記す(文);
      if (知る) 報.push(文);
    }
    if (k.path.length > 1) { 残る.push(k); continue; }

    /* 着いた。囲む軍の兵糧に加える。護衛は発った城へ帰る */
    城へ戻す(s, k, k.護衛, 0);
    if (続く) 軍.food = (軍.food || 0) + k.米;
    else 囲城.food = (囲城.food || 0) + k.米;
    if (自) 報.push(続く ? `${囲城.name}を囲む軍へ小荷駄が着き、兵糧${fmt(k.米)}石を届けた。` : `小荷駄が${囲城.name}に着き、兵糧${fmt(k.米)}石を蔵に入れた。`);
    else if (!s.autoPlay && 囲城.faction === s.player) 報.push(`【物見】${囲城.name}を囲む${家名(s, k.家)}の軍へ小荷駄が着いた（兵糧${fmt(k.米)}石）。`);
  }
  if (残る.length) s.小荷駄 = 残る; else delete s.小荷駄;
  return 報;
}

/* ------------------------------------------------------------ 采配が送る */
/* 他家と旗頭の囲みで、寄せ手の兵糧が二か月を切り、城のほうが長く持つなら、小荷駄を頼む。はじめに軍へ積む兵糧は三か月分
   なので、長い囲みはこれでつなぐ。積むのは、城の兵糧が尽きるまで囲んでいられる量（二か月分から半年分）。襲われる
   おそれの無い城を先に、次に近い城から出す。采配か(sg, 軍, 城) は、月送りが捌く囲みか。返すのは、遊ぶ側に見せる報せ
   （旗頭のもの） */
export function 小荷駄の采配(s, 采配か) {
  const 報 = [];
  if (!十日刻みか(s)) return 報;
  for (const sg of s.sieges || []) {
    const 軍 = (s.armies || []).find((x) => x.id === sg.armyId), 囲城 = 城は(s, sg.castleId);
    if (!軍 || !囲城 || !采配か(sg, 軍, 囲城) || 小荷駄ら(s).some((k) => k.城 === 囲城.id && k.家 === 軍.faction)) continue;
    const 残 = 寄せ手の刻み(s, 軍), 保 = 城の保ち(s, 囲城).刻;
    if (残 > 荷を頼む刻み || 保 <= 残) continue;
    const 月 = clamp(Math.ceil((保 - 残) / 月の刻み(s)) + 1, 2, 6), 要る = 荷の米(軍, 月), 底 = 荷の米(軍, 1);
    const 出す = 荷を出せる城ら(s, 軍.faction, 囲城.id, 底).filter((v) => !寄せる軍ら(s, v.城).length
      && (!軍.旗頭 || v.城.id === 軍.from || (守りの寄親(s, v.城) || {}).id === 軍.旗頭)).slice(0, 8)
      .map((v) => ({ ...v, 危: 道を襲える城ら(s, 軍.faction, 囲城.id, v.道).length ? 1 : 0, 足る: v.積める >= 要る ? 0 : 1 }))
      .sort((a, b) => a.危 - b.危 || a.足る - b.足る || a.刻 - b.刻)[0];
    if (!出す) continue;
    const k = 小荷駄を出す(s, { 家: 軍.faction, 出: 出す.城.id, 城: 囲城.id, 米: Math.min(要る, 出す.積める) });
    if (k && 軍.旗頭 && 軍.faction === s.player && !s.autoPlay) {
      const 旗 = s.generals.find((x) => x.id === 軍.旗頭);
      報.push(`【方面軍】${旗 ? 旗.name : "方面軍"}は、${囲城.name}の囲みへ${出す.城.name}から小荷駄を出す`
        + `（護衛${k.護衛}人・兵糧${fmt(k.米)}石。${先の日付(s, 荷の刻み(k))}に着く）。`);
    }
  }
  return 報;
}
