/* ============================================================ 囲みの様子（GDD 9.2）

   城が囲まれている、あるいはこちらが囲んでいる――そのとき盤の上で何が起きて
   いるのかは、月送りの中にしか書かれていなかった。城の帳を開いても「囲まれて
   います」の一行だけで、寄せ手が何人か、兵糧があと何月もつか、後詰が向かって
   いるかは、どこにも出ない。遊ぶ側の申し出は「包囲している、されている軍の
   情報をわかりやすく城のアラート情報として記載する」であった。

   ここでは、月送りが使うのと同じ式から見通しを起こす。見せる数と、盤を動かす
   数とが食い違っては、知らせる意味がない（govern/month.js の囲みの段を見よ）。

     城の食い扶持　　封鎖の扶持（総勢×〇.〇八×動員の掛かり）＋囲みの食い潰し
                     （下の 囲みの食い。地の兵と城へ逃げ込んだ民が食い、囲みが固いほど
                     外から米が入らない）。月ごとに両方引かれる
     蔵の限り　　　　城の蔵に蓄えられる兵糧には限りがある（下の 蔵の限り）
     民の離れ　　　　月に六.二（囲みで五、封鎖で一.二）。民心が下がっても城は開かない
                     （開くのは兵糧が尽きたときだけ。もとは二十五を割れば開いていた）
     寄せ手の食い扶持　総勢×〇.〇九を月に二度（道中の扶持と囲みの扶持）。
                     尽きれば囲みを解く

   はじめは囲みの段だけを数えて見通しを立てたが、実機で測ると食い扶持が式の
   一.二六倍、寄せ手にいたっては二倍減っていた。封鎖の扶持と道中の扶持を
   数え落としていたのである。見せる数と盤を動かす数が食い違えば、知らせる意味が
   ないどころか害になる。
     強攻　　　　　　寄せ手が城方の二.七倍を超えれば、月に四割五分の目で仕掛ける。落ちる見込みは
                     下の 強攻の見込み（盤の上の城攻めを測った割合に合わせてある） */
import { minGarrison } from "./rank.js";
import { 付城の締め } from "./tsukejiro.js";
import { 将の利 } from "./shussei.js";
import { 風雲の主の軍か, 風雲の主の籠る城か } from "./state.js";
import { MOB_POLICY } from "../data/roads.js";

/* 強攻で落ちる見込み（GDD 9.2）。

   遊ぶ側の申し出は「寄せ手が1.6倍でもほとんど落ちると言うのは流石によくないですね。3倍くらい
   あって初めて落とせる確率が60%くらいになるようにしたいですね(史実の状況に合わせたいです)」で
   あった。盤の上の城攻め（最大三日）と同じ見込みに揃える。比 r（寄せ手の総勢÷城方の兵）に対し、
     見込み ＝ 0.96 ÷ (1 ＋ e^(−6 × (r − 2.915)))
   二倍ではまず落ちず、二.五倍で一割足らず、二.七五倍で四つに一つ、三倍で六割、三.五倍で九割余り、
   四倍から上は九割六分になる。もとは 1 ÷ (1 ＋ e^(−1.79 × (r − 2.77))) で、三倍の六割は同じだが、
   二倍でも二割、二.五倍でも四割で落ちていた。城攻めの押し引き（battle/oshihiki.js）を入れたあとの
   盤の上の城攻めを、采配の寄せ手で測ると（矢倉や道具は城のまま、出城なし）、二倍で十一度のうち〇、
   二.五倍で十四度のうち〇、二.七五倍で二十度のうち四、三倍で百三十六度のうち八十、三.五倍で二十度の
   うち十九、四倍で九度のうち九、五倍で二十三度のうち二十二であった。これに合わせた。
   出城のある城は比を八割に見る（出城は寄せ手を引きつけて射る曲輪である）。

   采配が攻めかかるのは、その比が二.七倍を超えたときに限る（月に四割五分の目。下の 数で押せるか）。
   もとは二倍で、そのときの見込みは二割であった。見込みが二割になる所を、新しい式で引き直した。
   二倍のままだと、方面軍がまず落ちない城へ毎月のように攻めかかって兵を失う。それより少なければ
   兵糧攻めで待つ。

   風雲モードで主人公の上司が関わる力攻めは、見込みの式で裁かず、城の盤で戦う（hitori/fuun.js 風雲の城攻めか）。
   その目安は二倍のまま変えない。上げると、主人公が城攻めに加わる月が減る */
export const 強攻の比 = 2.7;
export const 盤で戦う強攻の比 = 2;
const 押しの比 = (比, 出城) => (比 || 0) * (出城 ? 0.8 : 1);
export const 数で押せるか = (比, 出城 = false, 盤で戦う = false) =>
  (盤で戦う ? (比 || 0) > 盤で戦う強攻の比 : 押しの比(比, 出城) > 強攻の比);
export function 強攻の見込み(比, 出城 = false) {
  return 0.96 / (1 + Math.exp(-6 * (押しの比(比, 出城) - 2.915)));
}

/* 籠城の食い扶持と蔵の限り（GDD 9.2）。

   遊ぶ側の申し出は「兵糧攻めでも兵糧が全然減らず難しい」であった（清洲城を四か月囲んでも、
   兵糧がほとんど減らなかった）。采配に任せて十年の月送りを測ると、城の蔵には年貢が積み上がる
   一方で、固く囲んだときに兵糧が尽きるまでの月数は、中ほどの城で始めの五.八か月から、二年で
   四十か月、十年で百六十八か月にまで延びていた。蔵に限りが無かったのである。
   そこで次のように改める。
     蔵の限り … 城の蔵に蓄えられる兵糧は石高の二割五分まで（小さな城でも五千石は蓄えられる）。
                 始めの盤の蓄え（石高の二割一分）は限りの内に収まる。限りを超えた年貢米は、
                 月送りで市の売値で売り払う（govern/month.js）
     籠る民   … 囲まれると、城下の民の百のうち三が城へ逃げ込み、蔵の米を食う
     締め     … 囲みが固いほど、外から米が入らない。もとは（〇.六＋締め）を掛けていたが、
                 （〇.六＋締め×一.五）に強める（締め八割で一.八倍）
   清洲城（石高八万七千石）なら、蔵の限りは二万一千七百石。城下の野戦に敗れて城兵が千五百に
   減ったあとで固く囲まれると（締め八割二分）、封鎖の扶持と合わせて月に三千百七十石余りを食い、
   満ちた蔵でも六.八か月、始めの蓄え（一万八千二百五十石）なら五.七か月で尽きる。もとの式では
   月に千四百三十石足らずで、十二.八か月であった（tests/rojo.cjs） */
export const 籠る民の割 = 0.03;
export const 蓄えの割 = 0.25;
export const 蔵の下限 = 5000;
export const 締めの基 = 0.8;                          // 囲まれていない城の見通しに使う締め
export function 囲みの食い(c, 締め = 締めの基) {
  if (!c) return 0;
  const 地 = Math.max(0, c.local || 0);
  const 民 = Math.max(0, c.pop || 0) * 籠る民の割;
  return Math.round(((地 + 民) * 0.35 + 600) * (0.6 + Math.max(0, 締め) * 1.5));
}
export function 蔵の限り(c) {
  if (!c) return 0;
  return Math.max(蔵の下限, Math.round(Math.max(0, c.koku || 0) * 蓄えの割));
}

/* 城に詰めている兵（地の兵＋城にいる将の直属）。 */
export function 城の兵(s, c) {
  if (!c) return 0;
  const 将 = (s.generals || []).filter((x) => x.at === c.id && x.faction === c.faction && !x.captive);
  return Math.round((c.local || 0) + 将.reduce((a, x) => a + (x.retinue || 0), 0));
}

/* 軍の総勢。帳と食い違わぬよう、控えの men をそのまま読む。 */
const 軍の兵 = (a) => Math.max(0, Math.round((a && a.men) || 0));

/* 城を押す比。寄せ手の総勢に、率いる将の利（器量のいちばん高い将で、一から一.二五。core/shussei.js）を
   掛け、城方の兵で割る。月送りの力攻め（govern/month.js）も、城の帳に出す見込みも、これで測る。もとは
   城の帳だけが将の利を見ておらず、優れた将の寄せ手では、帳の見込みより高い割合で落ちていた */
export const 城を押す比 = (s, 軍ら, 守兵) => {
  const 将ら = 軍ら.flatMap((a) => a.gens || []).map((id) => (s.generals || []).find((x) => x.id === id)).filter(Boolean);
  return 軍ら.reduce((t, a) => t + 軍の兵(a), 0) * 将の利(将ら) / Math.max(1, 守兵);
};

/* 城が持ちこたえる月数。兵糧が尽きるまで（民心では城は開かない）。
   民心 … 民心が二十五を割るまでの月数（見せるためだけに残す。城の開く月には数えない） */
export const 民の離れ = 6.2;                      // 囲みで五、封鎖で一.二
export function 城の保ち(s, c) {
  if (!c) return { 兵糧: 0, 民心: 0, 月: 0, 食: 1, 訳: "—" };
  const 上 = ((MOB_POLICY || {})[(((s || {}).factions || {})[c.faction] || {}).mobilization]
    || {}).upkeep;
  const 封 = Math.round(城の兵(s, c) * 0.08 * (上 == null ? 1 : 上));   // 封鎖されても扶持は要る
  /* 囲まれて食い潰すぶん（上の 囲みの食い）。囲まれていれば、その囲みの締め（遊ぶ側の囲みは
     月の決めで測った締め、采配どうしの囲みは六割に付城の締めを足したもの）で見る */
  const sg = ((s && s.sieges) || []).find((x) => x.castleId === c.id);
  const 締め = sg && sg.enc != null ? sg.enc / 100 : sg ? 0.6 + 付城の締め(sg) : 締めの基;
  const 囲 = 囲みの食い(c, 締め);
  const 食 = Math.max(1, 封 + 囲);
  const 兵糧 = Math.max(0, Math.ceil(Math.max(0, c.food || 0) / 食));
  const min = c.min == null ? 100 : c.min;
  const 民心 = min < 25 ? 0 : Math.floor((min - 25) / 民の離れ) + 1;
  return { 兵糧, 民心, 月: 兵糧, 食, 訳: "兵糧が尽きる" };
}

/* 寄せ手が囲みを続けられる月数。兵糧が尽きれば陣を払う。
   軍は月に二度食う――道中の扶持（月送りの行軍の段）と、囲みの扶持である。 */
export function 寄せ手の保ち(a) {
  if (!a) return 0;
  const 食 = Math.max(1, Math.round(軍の兵(a) * 0.09) * 2);
  return Math.max(0, Math.floor(Math.max(0, a.food || 0) / 食));
}

/* その城へ向かっている他家の軍（まだ着いていないもの）。
   月数は道のりから出す（marchMonthsOf を渡す）。 */
export function 迫る軍(s, c, { 月数, 味方か } = {}) {
  if (!c) return [];
  return (s.armies || []).filter((a) => a.target === c.id && a.at !== c.id
    && a.faction !== c.faction && !(味方か && 味方か(s, a.faction, c.faction)))
    .map((a) => ({ 軍: a, 家: (s.factions || {})[a.faction] || {}, 兵: 軍の兵(a),
      月: Math.max(1, (月数 ? 月数(a.path || []) : 0) || 1) }))
    .sort((x, y) => x.月 - y.月);
}

/* 風雲モードで、主人公の軍の囲みと、主人公の籠る城の囲みは、遊ぶ人が囲みの帳で一月ずつ決める（govern/month.js） */
const 主人公が決める = (s, a, c) => 風雲の主の軍か(s, a) || 風雲の主の籠る城か(s, c);

/* 城の囲みの様子。囲まれていなければ null。

   opt.守りの寄親 を渡せば、その城の守りを誰に預けているかも添える。
   opt.守りを旗頭に任せるか … 月送りが寄せ手の力攻めを捌く城か（遊ぶ人が自ら守る城は、囲みの帳で決める）。
   opt.盤で戦うか … 風雲モードで、その力攻めを城の盤で戦うか（hitori/fuun.js 風雲の城攻めか）。 */
export function 囲みの様子(s, c, { 守りの寄親, 守りを旗頭に任せるか, 月数, 味方か, 盤で戦うか } = {}) {
  if (!c) return null;
  const sg = (s.sieges || []).find((x) => x.castleId === c.id);
  const 迫 = 迫る軍(s, c, { 月数, 味方か });
  if (!sg && !迫.length) return null;
  const 寄 = sg ? (s.armies || []).find((a) => a.id === sg.armyId) : null;
  const 自決 = !!寄 && 主人公が決める(s, 寄, c);
  const 盤 = !!寄 && !自決 && !!(盤で戦うか && 盤で戦うか(s, 寄, c));
  const 守兵 = 城の兵(s, c);
  const 保 = 城の保ち(s, c);
  const 後 = sg && sg.relief ? (s.armies || []).find((a) => a.id === sg.relief) : null;
  /* 救いに向かっている味方。囲みの札が無くても、的がこの城なら後詰である。 */
  const 後詰ら = (s.armies || []).filter((a) => a.faction === c.faction
    && (a.relief === c.id || (a.target === c.id && a.at !== c.id)))
    .map((a) => ({ 軍: a, 兵: 軍の兵(a), 月: Math.max(1, (月数 ? 月数(a.path || []) : 0) || 1) }))
    .sort((x, y) => x.月 - y.月);
  return {
    囲まれている: !!sg,
    囲み: sg || null,
    月数: sg ? (sg.months || 0) : 0,
    寄せ手: 寄 ? {
      軍: 寄, 家: (s.factions || {})[寄.faction] || {}, 兵: 軍の兵(寄),
      大将: (s.generals || []).find((x) => x.id === (寄.gens || [])[0]) || null,
      保ち: 寄せ手の保ち(寄),
      /* 強攻の目。城方の二.七倍を超えれば、月に四割五分の目で攻めかかる（上の 数で押せるか）。
         月の目 … その四割五分を月送りが振る囲みか。遊ぶ人が自ら守る城では、囲みの帳で「守る」と決めた月に、
         三度に一度ほど攻めかかってくる（ui/MapScreen.jsx） */
      強攻: 数で押せるか(城を押す比(s, [寄], 守兵), !!c.出城, 盤), 盤で戦う: 盤,
      強攻の見込み: 強攻の見込み(城を押す比(s, [寄], 守兵), !!c.出城),
      月の目: !自決 && (!!s.autoPlay || c.faction !== s.player || !!(守りを旗頭に任せるか && 守りを旗頭に任せるか(s, c, 寄))),
      囲み: sg && sg.enc != null ? sg.enc : 60,
    } : null,
    城方: { 兵: 守兵, 要る: minGarrison(c), 兵糧: Math.max(0, Math.round(c.food || 0)),
      民: c.min == null ? 100 : Math.round(c.min), ...保 },
    後詰ら, 後詰: 後 || null,
    迫る: 迫,
    守りの寄親: 守りの寄親 ? 守りの寄親(s, c) : null,
  };
}

/* こちらが囲んでいる城の様子。囲んでいなければ null。
   見える数は偵察の及ぶ範囲に限る（見えぬ城の兵糧までは読めない）。 */
export function 囲んでいる様子(s, c, fid, { 月数, 見える, 盤で戦うか } = {}) {
  if (!c || c.faction === fid) return null;
  const 我 = (s.armies || []).filter((a) => a.faction === fid && a.at === c.id
    && (a.sieging || a.target === c.id));
  if (!我.length) return null;
  const sg = (s.sieges || []).find((x) => x.castleId === c.id && 我.some((a) => a.id === x.armyId));
  const 兵 = 我.reduce((t, a) => t + 軍の兵(a), 0);
  const 糧 = 我.reduce((t, a) => t + Math.max(0, Math.round(a.food || 0)), 0);
  const 開 = 見える ? !!見える(s, c) : true;
  const 守兵 = 城の兵(s, c);
  const 保 = 城の保ち(s, c);
  /* 旗頭に任せた囲みは、囲んでいる軍だけで月送りが力攻めに出る。手ずからの囲みは、遊ぶ人が囲みの帳で決める */
  const 囲む軍 = sg ? 我.find((a) => a.id === sg.armyId) : null;
  const 自決 = !!囲む軍 && 主人公が決める(s, 囲む軍, c);
  const 月の目 = !!囲む軍 && !自決 && (!!s.autoPlay || !!囲む軍.旗頭);
  const 盤 = !!囲む軍 && !自決 && !!(盤で戦うか && 盤で戦うか(s, 囲む軍, c));
  const 押す比 = 城を押す比(s, 月の目 ? [囲む軍] : 我, 守兵);
  return {
    囲んでいる: !!sg, 月数: sg ? (sg.months || 0) : 0,
    我が軍: 我, 兵, 兵糧: 糧,
    保ち: Math.max(0, Math.floor(糧 / Math.max(1, Math.round(兵 * 0.09) * 2))),
    強攻: 数で押せるか(押す比, !!c.出城, 盤), 盤で戦う: 盤,
    強攻の見込み: 強攻の見込み(押す比, !!c.出城), 月の目,
    見えている: 開,
    城方: 開 ? { 兵: 守兵, 兵糧: Math.max(0, Math.round(c.food || 0)),
      民: c.min == null ? 100 : Math.round(c.min), ...保 } : null,
    /* 城を救いに来る他家の軍（後詰）。見えていなければ数えない。 */
    後詰ら: 開 ? (s.armies || []).filter((a) => a.faction === c.faction && a.target === c.id && a.at !== c.id)
      .map((a) => ({ 軍: a, 兵: 軍の兵(a), 月: Math.max(1, (月数 ? 月数(a.path || []) : 0) || 1) }))
      .sort((x, y) => x.月 - y.月) : [],
  };
}

/* ============================================ 城に在る軍（GDD 6.4 / 9.2）

   城の下には、城の兵とは別に軍が立っていることがある。落とした城に留まる手勢、
   救いに着いた後詰、囲んでいる寄せ手、旗の下の家の援軍――どれも「城に入った」
   わけではないので、城の兵数には出てこない。遊ぶ側の申し出は「城が攻められて
   いるだけでなく、その城に在陣している軍の情報も見れるようにしてほしい」で
   あった。

   用（何のためにそこに居るか）を添えて返す。囲んでいる寄せ手は囲みの札が
   受け持つので、ここでは除く。 */
export function 城に在る軍(s, c, { 味方か } = {}) {
  if (!c) return [];
  const 囲 = (s.sieges || []).find((x) => x.castleId === c.id);
  return (s.armies || [])
    .filter((a) => (a.在陣 === c.id || a.at === c.id) && !(囲 && a.id === 囲.armyId))
    .map((a) => {
      const 味方 = a.faction === c.faction
        || (味方か ? 味方か(s, a.faction, c.faction) : false);
      const 用 = a.在陣 === c.id ? (a.faction === c.faction ? "在陣" : "城下に陣")
        : a.relief === c.id ? "後詰"
        : a.助勢 ? "援軍"
        : a.sieging ? "囲み"
        : 味方 ? "着いたところ" : "城下に在る";
      return {
        軍: a, 家: (s.factions || {})[a.faction] || {}, 味方, 用,
        兵: 軍の兵(a), 地: Math.max(0, Math.round(a.local || 0)),
        将ら: (a.gens || []).map((id) => (s.generals || []).find((x) => x.id === id)).filter(Boolean),
        兵糧: Math.max(0, Math.round(a.food || 0)),
        /* 道を行く軍は月に一度食う（総勢×〇.〇九）。囲んでいる軍はそれに
           囲みの扶持が重なるので、寄せ手の保ち のほうで数える。 */
        月: Math.floor(Math.max(0, a.food || 0) / Math.max(1, Math.round(軍の兵(a) * 0.09))),
        旗頭: a.旗頭 ? (s.generals || []).find((x) => x.id === a.旗頭) || null : null,
      };
    })
    .sort((x, y) => (y.味方 ? 1 : 0) - (x.味方 ? 1 : 0) || y.兵 - x.兵);
}

/* 軍の中身。印を押したときに開く帳のための見立て（GDD 7.3）。 */
export function 軍の中身(s, a, { 月数 } = {}) {
  if (!a) return null;
  const 将ら = (a.gens || []).map((id) => (s.generals || []).find((x) => x.id === id)).filter(Boolean);
  const 直 = 将ら.reduce((t, x) => t + Math.max(0, x.retinue || 0), 0);
  /* 兵科の割り。名簿（五十人組）の種ごとに数える。名簿が無ければ読めない。 */
  const 兵科 = {};
  for (const q of (a.rost || [])) 兵科[q.t] = (兵科[q.t] || 0) + (q.m || 0);
  for (const g of 将ら) for (const q of (g.rost || [])) 兵科[q.t] = (兵科[q.t] || 0) + (q.m || 0);
  const 道 = a.path || [];
  return {
    軍: a, 家: (s.factions || {})[a.faction] || {},
    兵: 軍の兵(a), 地: Math.max(0, Math.round(a.local || 0)), 直,
    将ら, 兵科,
    兵糧: Math.max(0, Math.round(a.food || 0)),
    /* 兵糧の保ちと、着くまでの月数は別のものである。同じ名で持っていたので
       後の「月」が前を塗り潰し、帳には行程の月数しか出ていなかった。 */
    糧月: Math.floor(Math.max(0, a.food || 0) / Math.max(1, Math.round(軍の兵(a) * 0.09))),
    出どころ: (s.castles || []).find((c) => c.id === a.from) || null,
    行き先: (s.castles || []).find((c) => c.id === a.target) || null,
    いま: (s.castles || []).find((c) => c.id === a.at) || null,
    月: a.target && 道.length > 1 ? Math.max(1, (月数 ? 月数(道) : 0) || 1) : 0,
    在陣: a.在陣 ? (s.castles || []).find((c) => c.id === a.在陣) || null : null,
    旗頭: a.旗頭 ? (s.generals || []).find((x) => x.id === a.旗頭) || null : null,
    用: a.relief ? "後詰" : a.助勢 ? "援軍" : a.sieging ? "囲み"
      : a.在陣 ? "在陣" : a.target ? "進軍" : "待機",
  };
}
