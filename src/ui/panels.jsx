import React, { useState, useEffect, useMemo } from "react";
import { SIEGE_KIT } from "../battle/castleMap.js";
import { FORMATIONS, FORM_NOTE, layoutSlots } from "../battle/corps.js";
import { MAX_CORPS, MAX_CORPS_MEN } from "../battle/field.js";
import { persuadeResult } from "../core/capture.js";
import { isNameless } from "../core/house.js";
import { canAttack, findPath, marchMonths, nodeById, roadBetween } from "../core/paths.js";
import { foodDays, minGarrison, rankName, 出征の余地, 出征の限り, 出征の割, 出征中の兵, 家の総兵, 身分の位, 総大将を定める, 大将を先頭に, 陣触れの届き, 寄騎たち, 旗頭たち, 旗頭の枠, 旗頭の受け持ち, 国の旗頭, 国主たち, 国主の枠 } from "../core/rank.js";
import { canSee, forecast, relOf, 出征の元 } from "../core/state.js";
import { 支度が知れるか, 見せる城兵, 軍の中身, 城の保ち, 城の兵, 城を押す比, 数で押せるか } from "../core/kakomi.js";
/* 時の刻み（キャンペーンは十日ごと、風雲モードは月ごと。core/toki.js）と、道の上の軍への下知（govern/gunrei.js） */
import { 先の日付, 出す見込み, 十日刻みか, 城にいる軍か, 支度中か, 政務の日か, 攻めかかる日, 日付, 次の強攻の日, 刻みの足, 囲みの刻み, 囲みの長さ,
  着くまでの刻み, 途中の報せら, 道の刻み, 間の書き } from "../core/toki.js";
import { いまいる所, 下知できる軍か, 変えられる行き先ら, 帰る城 } from "../govern/gunrei.js";
import { 攻められるか } from "../core/yurushi.js";
import { 付城の手間, 付城の進み, 付城の限り, 付城の普請高, 付城を築けるか } from "../core/tsukejiro.js";
import { 橋の残り } from "../core/hashi.js";
import { 落とせる橋 } from "../data/otosu.js";
import { courtRank, 旗の下か } from "../core/province.js";
import { 問われる家, 問わぬ家ら, 応じる目 } from "../core/sobuji.js";
import { 参陣の顔ぶれ, 号令の限り } from "../core/gourei.js";
import { 分け目の野 } from "../data/wakemeba.js";
import { 移封できる家ら, 移封できるか, 移封の見立て, 渡せる城ら, 家の城ら, 招ける者ら, 招けるか, 招きの咎め } from "../core/ihou.js";
import { 器量くらべ, 挑める家ら, 分け目の備えを組む, 分け目の兵, 版図の石高, 直轄の石高,
  割譲できる城ら, 取る城を見立てる, 割譲の限り, 集結の月数, 野を選ぶ側, 天下分け目を挑めるか } from "../core/wakeme.js";
import { U, fmt, man, monthsBetween } from "../core/util.js";
import { 入切, 音の設定, 音量, 解錠する } from "../audio/oto.js";
import { 守りの割り付け, 割り付けの兵, 門の重み } from "../core/garrison.js";
import { 元服の齢, 姫の役, 姫の枠, 姫の齢, 婚姻できるか, 婚姻の要る信用, 嫁がせられるか, 婚儀の礼, 使者の礼, 使える姫 } from "../core/hime.js";
import { ARMS, MOB_POLICY } from "../data/roads.js";
import { reinforceOffers, 運び賃, 遠征の兵糧, 留守の蓄え } from "../govern/war.js";
import { canRecruit } from "../core/house.js";
import { underMyBanner } from "../core/state.js";
import { 軍の道 } from "../core/state.js";
import { atPeace } from "../core/state.js";
import { 忠誠, 身分の境, stipendOf, fiefOf, fiefWanted, fiefBurden, goryoOf } from "../core/rank.js";
import { 兵科の割り, 蓄えに合わせる , 組の鍵, 長の名, 長の階, 階の段, 組頭の帳 } from "../core/roster.js";
import { clamp } from "../core/util.js";
import { 既定の兵科 } from "../data/arms.js";
import { 主家 } from "../core/state.js";
import { is架空 } from "../core/house.js";
import { 渡海の見込み } from "./Suigun.jsx";
import { findPathVia, marchMonthsOf } from "../core/paths.js";
import { 城の郡ら, 郡の石高ら, 郡の治め, 郡代の候補, 郡代の郡, 郡代の割 } from "../core/gun.js";
import { 城の寄親 } from "../core/inin.js";
import { 囲みの加勢ら, 寄せる軍ら, 援けの要る城か, 敵の兵が分かるか } from "../core/engun.js";

/* いつ着くか。キャンペーンは十日の支度を含めた日付、風雲モードは月の数（govern/war.js reinforceOffers） */
const 着きの書き = (g, o, 前 = "到着まで") => (十日刻みか(g) ? o.到着 : `${前}約${o.months}か月`);


/* 篩 … 行き先を絞る（無ければこれまでどおり）。必ず … 外せない将の id（風雲モードの家老：主人公は自ら出る。ui/MapScreen.jsx） */
export function SortieDialog({ g, from, onClose, onGo, 篩 = null, 必ず = null }) {
  const c = g.castles.find((x) => x.id === from);
  const 本拠か = from === (g.factions[g.player] || {}).本拠;
  const gens = g.generals.filter((x) => x.at === c.id && x.faction === c.faction && !x.captive);
  const tooLow = [];
  const [picked, setPicked] = useState(() => {
    const 初め = gens.slice(0, 2).map((x) => x.id);
    return 必ず && gens.some((x) => x.id === 必ず) && !初め.includes(必ず) ? [必ず, ...初め.slice(0, 1)] : 初め;
  });

  /* 兵を出せる先を、先に一つの表として作る。
     かつては初期の目標を「最も近い敵城」から別に選んでいた。その城がこの表に
     入っていないと、画面には表の先頭（多くは味方の城）が映るのに、実際の目標は
     別の城のまま、ということが起きる。味方の城を選んだつもりが選べていない、
     というのはこれである。表と目標は、必ず同じところから取る。 */
  const 行き先 = useMemo(() => {
    return g.castles
      // 兵を出せる先は、自家の城、臣従の家の城（援軍）、そして攻められる敵城。
      /* 領地安堵（GDD 12.2）。臣従した家の城から兵を出すとき、味方の城として
         行けるのはその家自身の城だけである。旗の下に入れても、その家の者を
         自家の城へ引き上げることはできない。所領はその家のものであり、
         人もその所領に留まる――これが臣従と、家臣であることの違いである。
         （敵城へ攻め入るのは差し支えない。軍事の差配は主のものである） */
      .filter((x) => x.id !== from
        && (underMyBanner(g, c.faction, x.faction) || canAttack(g, x.id))
        && (!篩 || 篩(x)))
      .filter((x) => c.faction === g.player || x.faction === c.faction
        || !underMyBanner(g, g.player, x.faction))
      /* 隣り合う城か、味方の城を伝って辿れる先にしか兵は出せぬ。
         遠国へ攻め入るには、まずその手前を切り取らねばならない。

         かつては「いちばん安い道を探してから、その途中が通れるかを問う」と
         していた。順が逆である。安い道が通れなくとも、通れる道が別にあれば
         兵は出せる。実際、吉田郡山城から月山富田城へは難所で直に結ばれて
         いるのに、安い迂回路（尼子の城を二つ通る）を見て弾いていた。
         はじめから、通れる所だけを通って道を探す。 */
      .map((x) => {
        const 通れる = (id) => {
          const mid = g.castles.find((y) => y.id === id);
          if (!mid) return true;                     // 城でない中継（湊・宿）は通れる
          if (mid.faction === c.faction) return true;
          const st = relOf(g, c.faction, mid.faction).state;
          return st === "同盟" || st === "従属" || st === "臣従";
        };
        const 道 = underMyBanner(g, c.faction, x.faction)
          ? findPath(from, x.id)                     // 旗の下の城へは、どこを通っても寄せられる
          : findPathVia(from, x.id, 通れる);
        return { x, m: 道 ? (marchMonthsOf(道) || 99) : 99, 道 };
      })
      .filter(({ x, m, 道 }) => {
        if (!道) return false;
        /* 直に街道で結ばれた城へは、月数を問わず兵を出せる。

           六か月の締めは「遠国へいきなり攻め入るな」という決まりであって、
           隣の城へ出せぬようにするためのものではない。
           吉田郡山城から月山富田城へは難所で直に結ばれているが、
           難所は足が〇.一八にしかならぬので十一か月と出る。それでも隣は隣である。
           尼子と毛利が長らく境を争ったのは、まさにこの峠であった。 */
        if (roadBetween(from, x.id)) return true;
        if (m > 6) return false;
        return true;
      })
      /* 攻められている自城を先に並べる。救わねばならぬ城が埋もれては困る。

         約束のある他家（従属・同盟・不可侵）の城も、敵の城と同じ「［敵］」の札で並んでいた。救いに行く先が敵の城に
         見え、着いてからの扱いも攻めになっていたので、間柄の札で分け、危うければ自家の城と同じく先に並べる */
      .map(({ x, m, 道 }) => {
        const 味方 = underMyBanner(g, c.faction, x.faction);
        const 約束 = !味方 && atPeace(g, c.faction, x.faction) ? relOf(g, c.faction, x.faction).state : null;
        return { x, m, 道, 味方, 約束, 臣従: 味方 && x.faction !== c.faction,
          peril: (味方 || !!約束) && 援けの要る城か(g, x) };
      })
      .sort((a, b) => (b.peril ? 1 : 0) - (a.peril ? 1 : 0) || a.m - b.m);
  }, [g, from, c.faction, 篩]);

  const [to, setTo] = useState(() => {
    // 危うい味方の城があればそこを、なければ最も近い敵城を、それもなければ表の先頭を。
    const 急 = 行き先.find((o) => o.peril);
    if (急) return 急.x.id;
    const 敵 = 行き先.find((o) => !o.味方 && !o.約束);
    return (敵 || 行き先[0] || { x: {} }).x.id;
  });
  // 盤が動いて目標が表から消えたら、表の先頭へ戻す（表と食い違わせない）
  useEffect(() => {
    if (!行き先.length) return;
    if (!行き先.some((o) => o.x.id === to)) setTo(行き先[0].x.id);
  }, [行き先, to]);
  const garrison = minGarrison(c);
  const retSum = picked.reduce((a, id) => { const x = gens.find((q) => q.id === id); return a + (x ? x.retinue : 0); }, 0);
  /* 連れ出せる兵に身分の縛りは置かない（GDD 6.4）。

     もとは身分ごとに率いられる兵を定めていた（物頭五百・侍大将千六百・
     家老二千五百・宿老四千）。しかし史実で武将が連れてきた兵は知行高で
     決まる（軍役）。身分が決めたのは何人を束ねられるか――寄騎を何家
     付けられるか――であって、自らの手勢の数ではない。

     いま身分は二つのところで効いている。軍を率いられるか（侍大将以上）と、
     陣触れがどこまで届くか（自城／一国／天下）である。兵の数そのものは
     知行と城の兵で決まる。

     なお、この上限は実のところほとんど効いていなかった。八百三十七名を
     測って、直属が切られていたのは一名（二十人）だけである。 */
  const cmdLimit = Infinity;
  /* 連れ出せる地域家臣団。

     もとは「守備の最低数を必ず残す」形であった。ところが小さな城では
     在地兵より守備の最低数のほうが多い（岡豊城は在地百九十九人に対して
     六百四十人）。差し引きが負になるので、一人も連れ出せない。しかも
     城を普請して防備が上がるほど、連れ出せる兵は減っていく――内政を
     すればするほど攻められなくなる、という妙なことになっていた。

     守備の最低数は目安として示すにとどめ、縛りとしない。城を空にして
     野に出るのも一つの決断である。空にすれば城は容易に落ちるが、
     それを承知で出るかどうかを決めるのは遊ぶ側である。 */
  const availLocal = Math.max(0, Math.min(
    c.local,
    Math.max(0, cmdLimit - retSum),          // 将の器を超えては率いられぬ
  ));
  const [local, setLocal] = useState(0);
  /* 兵科の割り（GDD 8.1）。一割きざみで選ぶ。
     槍と弓は村々の百姓が自前で携えて出るが、騎馬には馬が、鉄砲には鉄砲が要る。
     城の蓄えを超えては立てられぬので、足りぬぶんは槍が埋める。 */
  const [mix, setMix] = useState({ ...既定の兵科 });
  const 割を動かす = (k, d) => setMix((m) => {
    const v = clamp((m[k] || 0) + d, 0, 100);
    const 他 = ARMS.map((a) => a.key).filter((x) => x !== k);
    const 残 = 100 - v;
    const 今の他 = 他.reduce((a, x) => a + (m[x] || 0), 0);
    const n = { ...m, [k]: v };
    // 残りは、いまの割りに応じて他の兵科へ振り分ける（合計は必ず十割）
    let 配 = 残;
    他.forEach((x, i) => {
      const q = i === 他.length - 1 ? 配
        : Math.round(今の他 > 0 ? 残 * ((m[x] || 0) / 今の他) / 10 : 残 / 他.length / 10) * 10;
      n[x] = Math.max(0, Math.min(配, q)); 配 -= n[x];
    });
    return n;
  });
  /* 加勢の求め。城ごとに { 将, 兵 } を控える。

     「寄騎」は国主・旗頭の下に付ける身分の繋がりを指す言葉である。
     他の城から兵を寄せ集めるこちらは、それとは別のものなので「加勢」と呼ぶ。
     後詰（囲まれた城を救う軍）とも、援軍（他家から来る助け）とも区別する。
     指図の通る城（自家・臣従）では、誰を何人で出すかをこちらが決められる。
     同盟・従属へは頼むだけなので、相手の言い値をそのまま受ける。 */
  const [aid, setAid] = useState({});
  useEffect(() => { setLocal(Math.round(availLocal * 0.6)); }, [picked.length]); // eslint-disable-line
  /* 呼べる加勢は、総大将の役で変わる（陣触れの届き）。
     城主なら隣り合う城まで、国主なら一国、旗頭なら方面、当主なら天下じゅうから。 */
  const 選将 = picked.map((id) => gens.find((x) => x.id === id)).filter(Boolean);
  const 総大将 = 総大将を定める(g, 選将);
  /* 軍を率いられるのは侍大将以上である（GDD 6.4）。
     物頭は一手の兵を預かる身であって、軍の将ではない。 */
  const 率いる者 = !!総大将 && 身分の位(総大将, g) >= 2;
  const offers = to ? reinforceOffers(g, from, to, 総大将) : [];
  // 目標を変えると呼べる先も変わる。前の目標の選びを引きずらせない。
  useEffect(() => { setAid({}); }, [to]);
  /* 寄騎の城には、はじめから印を付けておく（GDD 6.4）。

     寄騎に取れるのを城主だけに改めたので、寄騎はそれぞれ自分の城にいる。
     寄親と同じ城に居合わせることはまず無い。「この城にいる寄騎が従う」だけでは
     何も起きないので、寄騎の城を加勢に初めから加える。寄親が出るなら、その下の
     城々も兵を出す――それが寄騎というものである。外したければ外せる。 */
  const 寄騎の城 = picked.map((id) => gens.find((x) => x.id === id))
    .filter((x) => x && (x.役 === "国主" || x.役 === "旗頭"))
    .flatMap((x) => 寄騎たち(g, x.id))
    .map((x) => (x.本領 || x.at))
    .filter((id) => id && id !== from);
  const 寄騎の城の印 = 寄騎の城.join(",");
  useEffect(() => {
    if (!to || !寄騎の城.length) return;
    setAid((前) => {
      const 次 = { ...前 };
      for (const cid of 寄騎の城) {
        if (次[cid]) continue;
        const o = offers.find((x) => x.castleId === cid && !x.reason);
        if (!o) continue;
        次[cid] = o.指図
          ? { genIds: o.gens.slice(0, 1).map((x) => x.id), men: Math.round(o.avail * 0.4) }
          : { genIds: [], men: o.men };
      }
      return 次;
    });
  }, [to, 寄騎の城の印]); // eslint-disable-line
  const aidIds = Object.keys(aid);
  /* その城から出せる兵の上限。
     選んだ将が自ら率いる直属を差し引いた残りである。

     もとは「将の器（身分ごとの率いられる上限）」でも切っていた。身分で兵数を
     縛るのをやめたので、この切り方も外す。連れ出せるのは、その城にある兵と、
     援軍として出せると判じた数までである。 */
  const 出せる上限 = (o, 将ら) => {
    const 直属 = 将ら.reduce((a, x) => a + x.retinue, 0);
    return Math.max(0, Math.min(o.local, o.avail - 直属));
  };
  const 選ばれた将 = (o) => {
    const v = aid[o.castleId];
    return v ? o.gens.filter((x) => (v.genIds || []).includes(x.id)) : [];
  };
  const 加勢の総勢 = (o) => {
    const 将ら = 選ばれた将(o);
    if (!将ら.length) return 0;
    const v = aid[o.castleId];
    return 将ら.reduce((a, x) => a + x.retinue, 0) + Math.min(v.men, 出せる上限(o, 将ら));
  };
  const useLocal = Math.min(local, availLocal);
  const men = retSum + useLocal;
  const [陣中月, set陣中月] = useState(3);
  /* 集結（GDD 7.4）。救いに向かう軍だけが選べる。 */
  const [集結, set集結] = useState(true);
  /* 遠国から呼べば運び賃がかさむ（GDD 7.3）。
     人足と馬と船を雇う費えであり、蔵の米ではなく主家の金蔵から出る。
     一城ごとには些少でも、全国から呼べば束になって効いてくる。 */
  const 賃 = (o) => 運び賃(o.指図 ? 加勢の総勢(o) : o.men, o.months + 陣中月);
  /* 経路も、道中の月数と兵糧も、行き先の表と同じ道（実際に進む、通れる城だけを通る道。MapScreen 出陣の道）で出す。もとはどこを通ってもよい
     最短の道で出していたので、鳴海から岩村へ出すのに、敵の清洲・岩倉・犬山を通る経路が見えていた。 */
  const path = (行き先.find((o) => o.x.id === to) || {}).道 || findPath(from, to);
  /* 持たせる兵糧（GDD 7.3）。

     もとは一律に人数の六割であった。道の遠近を問わず同じだけしか持たないので、
     遠国へ出れば着いた頃には尽きており、囲みは三月と続かない。遊ぶ側の申し出は
     「連戦するにあたって、兵糧が二、三ヶ月したらすぐになくなる。史実に従って、
     在陣させる日数の限度はあるとして、日数に応じて軍が持てる兵糧の数を変更
     したい」であった。

     陣中の月数を選ばせる。持たせるのは「道中のぶん＋陣中のぶん（囲みの倍で
     数える）」である。蔵に無い米は積めないし、運ぶ金が無ければ運べない。 */
  const 道月 = Math.max(1, (path ? marchMonthsOf(path) : 1) || 1);
  const 的城 = g.castles.find((x) => x.id === to);
  const 救いに行くか = !!的城 && underMyBanner(g, g.player, 的城.faction)
    && (g.sieges.some((sg) => sg.castleId === 的城.id)
      || g.armies.some((a) => a.target === 的城.id && a.faction !== 的城.faction));
  const food = 遠征の兵糧(men, 道月, 陣中月);
  /* 城は蔵を空にして兵を出さない。留守の兵が半年食えるだけは残す
     （援軍を呼ぶときと同じ決めである）。 */
  const 積める = Math.max(0, Math.round((c.food || 0) - 留守の蓄え(c)));
  const 米が足りぬ = food > 積める;
  /* 運び賃は本隊にも掛かる（GDD 7.3）。

     もとは加勢の城からの運び賃だけを取っていた。本隊は幾万の米を積んでも
     ただで運べる勘定である。測ると、城の蔵は月の食い扶持の四十五倍から
     五十六倍あり、全部持ち出しても一年で満ちた――兵糧の持ち出しは家に
     何の痛みも与えていなかった。米は城の蔵から、金は家の蔵から。長く陣を
     張るほど人足と馬と船が要る。 */
  /* 出征の余地（core/rank.js）。家の兵のうち、一度に外へ出せる割まで。
     自家の城から呼ぶ加勢も同じ家の兵なので数える。囲まれた城を救う後詰は縛らない。 */
  const 余地 = 出征の余地(g, g.player);
  const 自家の加勢 = offers.filter((o) => aid[o.castleId]
    && (g.castles.find((x) => x.id === o.castleId) || {}).faction === g.player)
    .reduce((a, o) => a + (o.指図 ? 加勢の総勢(o) : o.men), 0);
  const 出征の総勢 = men + 自家の加勢;
  const 余地を超える = !救いに行くか && 出征の総勢 > 余地;
  const 本隊の運び賃 = 運び賃(men, 道月 + 陣中月);
  const 運び賃の総額 = 本隊の運び賃
    + offers.filter((o) => aid[o.castleId]).reduce((a, o) => a + 賃(o), 0);
  const 手元金 = g.factions[g.player].gold;
  const 賃が足りぬ = 運び賃の総額 > 手元金;
  /* 約束を交わした相手の城を狙っていないか。
     進発を押したあとにも問いを出すが、押す前からここに出しておく。
     押してはじめて知らされるのでは、遅い。 */
  const 的 = g.castles.find((x) => x.id === to);
  const 約束 = 的 && !underMyBanner(g, c.faction, 的.faction) && atPeace(g, c.faction, 的.faction)
    ? relOf(g, c.faction, 的.faction).state : null;
  // 敵に囲まれているか、敵の軍が向かっている味方の城。約束のある他家の城でも、兵を出せば援軍になる
  const 救う城 = !!的 && (!!約束 || underMyBanner(g, c.faction, 的.faction)) && 援けの要る城か(g, 的);

  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        {/* 本拠から出すときは陣触れ、支城から出すときは出陣と名乗る。
            同じ画面だが、意味が違う。陣触れは家じゅうに兵を催すことである。 */}
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>
          {本拠か ? "陣触れ" : "出陣"}　{c.name}
        </div>
        <div style={{ fontSize: 12, color: U.dim, marginBottom: 10 }}>
          {本拠か
            ? `${c.name}は${g.factions[g.player].name}の本拠。ここから兵を催す。`
            : `${c.name}から兵を出す。`}
          総大将は<b style={{ color: U.text }}>この城にいる将のうち、いちばん身分の高い者</b>である。
          目標は自領のいずれかの城と街道でつながる城に限る。
        </div>
        <div className="sec">目標拠点</div>
        <select className="sel" style={{ width: "100%" }} value={to} onChange={(e) => setTo(e.target.value)}>
          {行き先.map(({ x, m, 道, peril, 味方, 臣従, 約束: 間 }) => (
            <option key={x.id} value={x.id}>
              {`${peril ? "【急】" : 臣従 ? "［臣従］" : 味方 ? "［味方］" : 間 ? `［${間}］` : "［敵］"}${x.name}（${g.factions[x.faction].name}）　${十日刻みか(g) ? `${出す見込み(g, 道, c.faction).着く}に着く` : `約${m}か月`}`}
            </option>
          ))}
        </select>
        {!行き先.length && (
          <div style={{ fontSize: 12, color: "#B0483C", marginTop: 6 }}>
            兵を出せる先がない。六か月より遠い城へは、まず手前を押さえねばならぬ。
          </div>
        )}
        {(() => {
          const t2 = 的;
          if (!t2 || !救う城) return null;
          const sieged = g.sieges.some((sg) => sg.castleId === t2.id);
          /* 向かっている敵の軍を、兵の数と着くまでの月で示す。もとは家の名だけを軍の数だけ並べていたので、二手で来る家は
             「今川家・今川家」と重なり、助けに向かう味方の軍まで敵として並んでいた */
          const coming = 寄せる軍ら(g, t2).filter((a) => 支度が知れるか(g, a));
          return (
            <div style={{ fontSize: 12.5, color: "#B0483C", marginTop: 6, lineHeight: 1.8,
              borderLeft: "3px solid #B0483C", paddingLeft: 10 }}>
              <b>{t2.name}{t2.faction === c.faction ? "" : `（${g.factions[t2.faction].name}）`}は危うい。</b><br />
              <span style={{ color: U.dim, fontSize: 11.5 }}>
                {sieged ? "囲まれています。着けば囲みを解くための野戦になります。" : ""}
                {coming.map((a) => (
                  <span key={a.id}>{sieged ? <br /> : null}
                    {十日刻みか(g)
                      ? `${g.factions[a.faction].name}の軍${敵の兵が分かるか(g, a) ? `${fmt(a.men)}人` : ""}が${支度中か(a) ? "出陣の支度をしています（早ければ" : "向かっています（"}${先の日付(g, 着くまでの刻み(g, a))}に着く）。`
                      : `${g.factions[a.faction].name}の軍${fmt(a.men)}人が向かっています（約${Math.max(1, marchMonthsOf(a.path || []) || 1)}か月で着く）。`}
                    {sieged ? null : <br />}</span>
                ))}
                {coming.length && !sieged
                  ? `同じ${十日刻みか(g) ? "日" : "月"}に着けば、城下の野戦で迎え撃ちます。先に着けば、城の下に陣を張って待ちます。` : ""}
                {t2.faction !== c.faction ? <><br />援軍ですから、勝っても城は{g.factions[t2.faction].name}のものです。</> : null}
              </span>
            </div>
          );
        })()}
        <div style={{ fontSize: 12, color: U.dim, marginTop: 6 }}>
          経路：{path ? path.map((n, i) => {
            const 前 = i > 0 ? path[i - 1] : null;
            const r = 前 ? roadBetween(前, n) : null;
            return (
              <span key={n}>
                {i > 0 && (r && r[3] === "海路"
                  ? <b style={{ color: "#3C6E8C" }}> ⇒（海路）⇒ </b>
                  : " → ")}
                {nodeById(n).name}
              </span>
            );
          }) : "経路なし"}　／　{十日刻みか(g) && path
            ? `十日の支度をして${出す見込み(g, path, c.faction).発つ}に発ち、${出す見込み(g, path, c.faction).着く}に着く` : `所要 約${道月}か月`}
        </div>
        {/* 海路を渡るなら、そう告げる（GDD 10章）。

            海路は街道と同じ顔をして並んでいた。淡路から播磨へ渡るのに、
            船で渡るという実感がまるでない。渡る先で誰が海を扼しているのかも、
            出してみるまで分からなかった。
            渡る前に、こちらの船と、待ち構える水軍を並べて示す（ui/Suigun.jsx）。 */}
        <渡海の見込み g={g} 家={c.faction} 路={path} 的id={to} men={men} />
        {約束 && !救う城 && (
          <div style={{ marginTop: 8, padding: "9px 11px", background: "rgba(176,72,60,0.10)",
            borderLeft: "3px solid #B0483C", fontSize: 12.5, lineHeight: 1.85 }}>
            <b style={{ color: "#B0483C" }}>{g.factions[的.faction].name}とは{約束}の間柄です。</b><br />
            <span style={{ color: U.dim }}>
              ここへ兵を出せば後詰ではなく<b>攻撃</b>となり、{約束}は破れて敵対します。
              威信と、諸家からの信用と、家臣の忠誠を失います。
            </span>
          </div>
        )}
        {(() => {
          const t = 的;
          if (!t || 救う城 || !underMyBanner(g, c.faction, t.faction)) return null;
          /* 自家の城に着いた軍は、軍のまま城の下に留まる（在陣）。もとの文は「兵は城へ合流します」で、決まりと食い違っていた */
          return <div style={{ fontSize: 12, color: "#B0483C", marginTop: 4 }}>
            {t.faction === c.faction
              ? "味方の城です。着いても合戦は起きず、城の下に陣を張ります。兵を城に入れるか、軍を解くかは、その城の帳から決められます。"
              : "臣従の家の城です。着いた兵はその城の守りに加わり、将は本国へ帰ります。"}
          </div>;
        })()}

        {/* 総大将は選んだ順ではなく身分で決まる（GDD 6.4）。
            侍大将の下に家老は付かない。軍中の最上位が率いる。 */}
        <div className="sec">参加武将</div>
        {/* 寄騎（GDD 6.4）。寄親を選べば、その寄騎も従う。

            寄騎に取れるのを城主だけに改めたので、寄騎はそれぞれ自分の城にいる。
            同じ城に居合わせることはまず無いから、「この城にいる寄騎が加わる」
            だけでは何も起きなくなった。

            寄騎の城は、下の「加勢を求める」にはじめから印を付けておく。
            寄親が出るなら、その下の城々も兵を出す――それが寄騎というものである。
            外したければ外せる。 */}
        {(() => {
          const 旗ら = picked.map((id) => gens.find((x) => x.id === id))
            .filter((x) => x && (x.役 === "国主" || x.役 === "旗頭"));
          const 従 = 旗ら.flatMap((x) => 寄騎たち(g, x.id))
            .filter((x) => x.at === c.id && !picked.includes(x.id));
          if (!旗ら.length) return null;
          return (
            <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.75,
              borderLeft: "3px solid #4A6E8A", paddingLeft: 8 }}>
              {旗ら.map((x) => `${x.name}（${x.役国}の国主）`).join("・")}を出すので、
              その<b style={{ color: U.text }}>寄騎</b>も従います。
              {(() => {
                const 寄城 = 旗ら.flatMap((x) => 寄騎たち(g, x.id))
                  .map((x) => (g.castles.find((y) => y.id === (x.本領 || x.at)) || {}).name)
                  .filter(Boolean);
                return 寄城.length
                  ? <>　寄騎の城（{寄城.join("・")}）は、下の「加勢を求める」に初めから印が付きます。</>
                  : null;
              })()}
              {従.length
                ? <>　{従.map((x) => x.name).join("・")}（{従.length}名）が加わります。</>
                : "　この城にいる寄騎はいません。"}
            </div>
          );
        })()}
        {(() => {
          const 選将 = picked.map((id) => gens.find((x) => x.id === id)).filter(Boolean);
          const 主 = 総大将を定める(g, 選将);
          if (!主) return null;
          return (
            <div className="row" style={{ marginBottom: 4 }}>
              <span>総大将</span>
              <span className="v">
                <span className="mn" style={{ fontSize: 15 }}>{主.name}</span>
                <span style={{ color: U.dim, fontSize: 11, marginLeft: 5 }}>{rankName(主, g)}</span>
              </span>
            </div>
          );
        })()}
        {gens.map((x) => (
          <label key={x.id} style={{ display: "flex", gap: 9, alignItems: "center", padding: "5px 0", fontSize: 13 }}>
            <input type="checkbox" checked={picked.includes(x.id)} disabled={x.id === 必ず}
              onChange={() => setPicked((p) => (p.includes(x.id) ? p.filter((y) => y !== x.id) : [...p, x.id]))} />
            <span className="mn" style={{ fontSize: 15 }}>{x.name}
              <span style={{ fontSize: 10.5, color: U.dim, marginLeft: 5 }}>{rankName(x, g)}{x.id === 必ず ? "・自ら出る" : ""}</span>
            </span>
            <span className="num" style={{ color: U.dim, fontSize: 11 }}>{x.age}歳／統{x.lead} 武{x.valor} 知{x.wit}／直属{fmt(x.retinue)}</span>
          </label>
        ))}
        <div style={{ fontSize: 11, color: U.dim, marginTop: 6, lineHeight: 1.7 }}>
          総大将は<b style={{ color: U.text }}>軍中でいちばん身分の高い者</b>が務めます。
          侍大将の下に家老は付きません。
          <br />軍を率いられるのは<b style={{ color: U.text }}>侍大将以上</b>です。
          物頭は一手の兵を預かる身であって、軍の将ではありません。
          <br />連れる兵の数に身分の限りはありません。手勢は知行なり（軍役）、
          地の兵は城の蓄えなりです。身分が決めるのは
          <b style={{ color: U.text }}>どこまで陣触れが届くか</b>です。
        </div>

        <div className="sec">地域家臣団の同行</div>
        <input type="range" min="0" max={availLocal} value={useLocal} onChange={(e) => setLocal(+e.target.value)} style={{ width: "100%" }} />
        <div className="row"><span>同行</span><span className="v">{fmt(useLocal)} / {fmt(availLocal)} 人</span></div>
        <div className="row"><span>出征の余地</span>
          <span className="v" style={余地を超える ? { color: "#B0483C" } : undefined}>
            {救いに行くか ? "後詰は縛らない" : `${fmt(出征の総勢)} / ${fmt(余地)} 人`}</span></div>
        {(() => {
          const 残 = c.local - useLocal + gens.filter((x) => !picked.includes(x.id)).reduce((a, x) => a + x.retinue, 0);
          const 手薄 = 残 < garrison;
          return (<>
            <div className="row"><span>城に残る兵</span>
              <span className="v" style={手薄 ? { color: "#B0483C" } : undefined}>
                {fmt(残)} 人（守るに要る {fmt(garrison)}）</span></div>
            {手薄 && (<div style={{ fontSize: 11, color: "#B0483C", marginTop: 4, lineHeight: 1.7 }}>
              {残 <= 0 ? "城は空になる。攻められれば、そのまま落ちる。"
                : "守るに要る数を割る。攻められれば持ちこたえられない。"}
            </div>)}
          </>);
        })()}

        {/* ------------------------------------------- 兵科の割り（GDD 8.1） */}
        <div className="sec">兵科の割り</div>
        {(() => {
          const 蓄 = 蓄えに合わせる(mix, useLocal, { horse: c.horse || 0, gun: c.gun || 0 });
          const 名 = { yari: "槍", yumi: "弓", teppo: "鉄砲", kiba: "騎馬" };
          const 断 = { yari: "村々の百姓が自前で携える", yumi: "同じく自前で携える",
            teppo: `城の蓄え ${fmt(c.gun || 0)}挺`, kiba: `城の蓄え ${fmt(c.horse || 0)}頭` };
          return (
            <>
              <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
                連れて行く{fmt(useLocal)}人を、どの兵科で立てるかを決めます。
                槍と弓はいくらでも立ちますが、<b style={{ color: U.text }}>騎馬には馬が、鉄砲には鉄砲が要ります</b>。
                足りぬぶんは槍で埋めます。
              </div>
              {ARMS.map((a) => (
                <div key={a.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "3px 0", fontSize: 12.5 }}>
                  <span style={{ width: 34 }}>{名[a.key]}</span>
                  <button className="btn sm" style={{ padding: "2px 8px" }}
                    onClick={() => 割を動かす(a.key, -10)}>−</button>
                  <span className="num" style={{ width: 44, textAlign: "center" }}>{mix[a.key] || 0}%</span>
                  <button className="btn sm" style={{ padding: "2px 8px" }}
                    onClick={() => 割を動かす(a.key, 10)}>＋</button>
                  <span className="num" style={{ width: 62, textAlign: "right",
                    color: (a.key === "kiba" && 蓄.足りぬ馬) || (a.key === "teppo" && 蓄.足りぬ鉄砲) ? "#B0483C" : U.text }}>
                    {fmt(蓄[a.key])}人
                  </span>
                  <span style={{ color: U.dim, fontSize: 11, flex: 1 }}>{断[a.key]}</span>
                </div>
              ))}
              {(蓄.足りぬ馬 > 0 || 蓄.足りぬ鉄砲 > 0) && (
                <div style={{ fontSize: 11.5, color: "#B0483C", marginTop: 4, lineHeight: 1.7 }}>
                  {蓄.足りぬ馬 > 0 ? `馬が${fmt(蓄.足りぬ馬)}頭` : ""}
                  {蓄.足りぬ馬 > 0 && 蓄.足りぬ鉄砲 > 0 ? "・" : ""}
                  {蓄.足りぬ鉄砲 > 0 ? `鉄砲が${fmt(蓄.足りぬ鉄砲)}挺` : ""}
                  足りません。そのぶんは槍で立てます（商人から買い足せます）。
                </div>
              )}
            </>
          );
        })()}

        <div className="sec">加勢を求める（GDD 7.3）</div>
        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.6 }}>
          一方の陣に並べられるのは{MAX_CORPS}隊まで（関ヶ原の参陣数に合わせた上限）。
          本隊で{picked.length}隊を使うので、加勢は残り{Math.max(0, MAX_CORPS - picked.length)}隊まで加われる。
          一隊が抱えられる兵は{fmt(MAX_CORPS_MEN)}人までで、あふれた分は隊として立てられない。
        </div>
        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
          <b style={{ color: U.text }}>自家と臣従の家</b>には下知が通り、必ず出ます。
          <b style={{ color: U.text }}>同盟・従属の家</b>へは頼むだけで、応じるか否かは相手が決めます。
          <br />陣触れの届く先は<b style={{ color: U.text }}>総大将の身分</b>で決まります。
          城主は街道で隣り合う自家の城まで、国主は一国と隣国、旗頭は預かった方面、<b style={{ color: U.text }}>当主は天下じゅう</b>から集められます。
          {総大将 && <>（いまの総大将 <b style={{ color: U.text }}>{総大将.name}</b>・{rankName(総大将, g)}
            ── 届く先は<b style={{ color: U.text }}>{陣触れの届き(総大将, g)}</b>）</>}
          <br />そのうえで、呼べる先は<b style={{ color: U.text }}>遠近を問いません</b>。関ヶ原も大坂の陣も全国から兵が集まりました。
          縛りは<b style={{ color: U.text }}>蔵の兵糧</b>と<b style={{ color: U.text }}>運び賃</b>です。
          軍は月に一人〇.〇九石を食い、行程のぶんに陣中の二月を足して持って出ます。
          運び賃は人足と馬を雇う費えで、一人・一月につき〇.〇二貫を金蔵から払います。
          遠国から大軍を呼ぶには、それだけの身代が要ります。
        </div>
        {offers.length === 0 && <div style={{ fontSize: 12, color: U.dim }}>援軍を求められる相手がいない。</div>}
        {offers.map((o) => {
          const 選 = aid[o.castleId];
          const 将ら = 選ばれた将(o);
          const 上限 = 出せる上限(o, 将ら);
          const 兵 = 選 ? Math.min(選.men, 上限) : 0;
          const 総勢 = 加勢の総勢(o);
          const 使えぬ = !!o.reason || (o.指図 && !o.gens.length);
          const 隊数 = aidIds.reduce((a, id) => {
            const v = aid[id];
            const oo = offers.find((x) => x.castleId === id);
            return a + (oo && oo.指図 ? (v.genIds || []).length : 1);
          }, 0);
          const 満杯 = !選 && picked.length + 隊数 >= MAX_CORPS;
          return (
            <div key={o.castleId} className="aidrow" style={{ padding: "5px 0", borderBottom: `1px solid ${U.line2}` }}>
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5 }}>
                <input type="checkbox" disabled={使えぬ || 満杯} checked={!!選}
                  onChange={() => setAid((p2) => {
                    if (p2[o.castleId]) { const n = { ...p2 }; delete n[o.castleId]; return n; }
                    // 既定は「いちばん統率の高い将ひとり」と「出せる上限の六割」。そこから加減する。
                    const g0 = o.gens.length ? [...o.gens].sort((a, z) => z.lead - a.lead)[0] : null;
                    return { ...p2, [o.castleId]: { genIds: g0 ? [g0.id] : [],
                      men: Math.round(出せる上限(o, g0 ? [g0] : []) * 0.6) } };
                  })} />
                <span>
                  <span className="mn" style={{ fontSize: 14 }}>{o.name}</span>
                  <span className="pill" style={{ background: g.factions[o.faction].color, marginLeft: 6 }}>{o.kind}</span>
                  <span style={{ color: U.dim, marginLeft: 6 }}>
                    {o.reason ? o.reason
                      : (o.指図
                        ? `将と兵を選べる／${着きの書き(g, o)}／出せる兵 ${fmt(o.men)}人`
                          + `／兵糧 一人${o.一人の兵糧}石（蔵 ${fmt(Math.round(o.蔵))}石）`
                          + `／運び賃 一人${o.一人の運び賃}貫`
                        : `約${fmt(o.men)}人／${着きの書き(g, o)}／応じる見込み${Math.round(o.chance * 100)}%`
                          + `／兵糧 一人${o.一人の兵糧}石／運び賃 ${fmt(o.賃)}貫`)}
                  </span>
                </span>
              </label>
              {/* 下知の通る城（自家・臣従）だけ、誰を何人で出すかを決められる（GDD 7.3）。
                  同盟・従属へは頼むだけで、誰を何人出すかは相手の大名が決める。 */}
              {選 && o.指図 && (
                <div style={{ margin: "4px 0 2px 24px" }}>
                  {o.gens.map((x) => (
                    <label key={x.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0", fontSize: 12.5 }}>
                      <input type="checkbox" checked={(選.genIds || []).includes(x.id)}
                        onChange={() => setAid((p2) => {
                          const now = p2[o.castleId].genIds || [];
                          const next = now.includes(x.id) ? now.filter((y) => y !== x.id) : [...now, x.id];
                          const 将2 = o.gens.filter((q) => next.includes(q.id));
                          return { ...p2, [o.castleId]: { genIds: next,
                            men: Math.min(p2[o.castleId].men, 出せる上限(o, 将2)) } };
                        })} />
                      <span className="mn" style={{ fontSize: 14 }}>{x.name}</span>
                      <span style={{ fontSize: 10.5, color: U.dim }}>{x.rank}</span>
                      <span className="num" style={{ color: U.dim, fontSize: 11 }}>
                        {x.age}歳／統{x.lead} 武{x.valor}／直属{fmt(x.retinue)}
                      </span>
                    </label>
                  ))}
                  {!将ら.length && <div style={{ fontSize: 11.5, color: "#B0483C" }}>将を一人は選ばねば出せない。</div>}
                  <input type="range" min="0" max={Math.max(0, 上限)} value={兵} style={{ width: "100%" }}
                    onChange={(e) => setAid((p2) => ({ ...p2, [o.castleId]: { ...p2[o.castleId], men: +e.target.value } }))} />
                  <div className="row" style={{ fontSize: 11.5 }}>
                    <span>連れて行く地域家臣団</span>
                    <span className="v">{fmt(兵)} / {fmt(上限)} 人</span>
                  </div>
                  <div className="row" style={{ fontSize: 11.5 }}>
                    <span>この加勢の総勢</span>
                    <span className="v">{fmt(総勢)} 人{総勢 < 100 ? "（少なすぎて出せぬ）" : ""}</span>
                  </div>
                  <div className="row" style={{ fontSize: 11.5, color: U.dim }}>
                    <span>{o.name}に残る兵</span>
                    <span className="v">{fmt(o.local - 兵)} 人（守備の最低 {fmt(o.garrison)}）</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div className="sec">兵科内訳（50人組に分割）</div>
        <div className="g2">
          {ARMS.map((a) => (
            <div className="row" key={a.key}><span>{a.label}</span><span className="v">{fmt(men * a.ratio)}人／{Math.ceil((men * a.ratio) / 50)}組</span></div>
          ))}
        </div>
        {/* 兵糧（GDD 7.3）。何月ぶん持たせるかを選ばせる。 */}
        <div className="sec">持たせる兵糧　陣中{陣中月}ヶ月ぶん</div>
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
          道のりは<b style={{ color: U.text }}>{十日刻みか(g) && path ? 間の書き(g, 道の刻み(g, path, c.faction)) : `およそ${道月}ヶ月`}</b>。
          {十日刻みか(g) ? `道中の${道月}ヶ月ぶん` : "そのぶん"}に陣中のぶんを足して積みます。
          陣中の月数は<b style={{ color: U.text }}>囲みを続けられる長さ</b>です
          （囲まずに在陣するだけなら倍もちます）。
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
          {[1, 2, 3, 4, 6, 9, 12].map((m) => {
            const 要 = 遠征の兵糧(men, 道月, m);
            const 無理 = 要 > 積める || 運び賃(men, 道月 + m) + 運び賃の総額 - 本隊の運び賃 > 手元金;
            return (
              <button key={m} className={`btn sm ${陣中月 === m ? "on" : ""}`}
                disabled={無理 && 陣中月 !== m}
                style={無理 ? { color: "#B0483C" } : undefined}
                onClick={() => set陣中月(m)}>
                {m}ヶ月
                <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>{fmt(要)}石</span>
              </button>
            );
          })}
        </div>
        <div className="row" style={{ color: 米が足りぬ ? "#B0483C" : undefined }}>
          <span>携行兵糧</span>
          <span className="v">{fmt(food)} 石
            <span style={{ color: U.dim, fontSize: 11, marginLeft: 6 }}>
              （道中{道月}＋陣中{陣中月}ヶ月）
            </span></span>
        </div>
        <div className="row" style={{ color: 米が足りぬ ? "#B0483C" : undefined }}>
          <span>{c.name}の蔵</span>
          <span className="v">{fmt(Math.round(c.food))} 石 → {fmt(Math.round(c.food - food))} 石
            <span style={{ color: U.dim, fontSize: 11, marginLeft: 6 }}>
              （留守に残す {fmt(留守の蓄え(c))} 石は積めません）
            </span></span>
        </div>
        <div className="row" style={{ color: 賃が足りぬ ? "#B0483C" : undefined }}>
          <span>運び賃</span>
          <span className="v">{fmt(運び賃の総額)} 貫
            <span style={{ color: U.dim, fontSize: 11, marginLeft: 6 }}>
              （本隊 {fmt(本隊の運び賃)}{aidIds.length ? `＋加勢 ${fmt(運び賃の総額 - 本隊の運び賃)}` : ""}
              ／手元 {fmt(Math.round(手元金))} 貫）
            </span></span>
        </div>
        {/* 持ち出しが過ぎれば、家の台所が傾く。押す前に知らせる。 */}
        {!米が足りぬ && food > 積める * 0.6 && (
          <div style={{ color: "#C89A3A", fontSize: 11.5, marginTop: 6, lineHeight: 1.7 }}>
            {c.name}の蔵の{Math.round((food / Math.max(1, c.food)) * 100)}分を積み出します。
            この城は次の収穫まで痩せます。
          </div>
        )}
        {!賃が足りぬ && 運び賃の総額 > 手元金 * 0.5 && (
          <div style={{ color: "#C89A3A", fontSize: 11.5, marginTop: 6, lineHeight: 1.7 }}>
            手元金の{Math.round((運び賃の総額 / Math.max(1, 手元金)) * 100)}分が運び賃に消えます。
            普請も調略も、しばらくは手が付けられません。
          </div>
        )}
        {/* 集結（GDD 7.4）。救いに向かうときだけ問う。 */}
        {救いに行くか && (<>
          <div className="sec">着いてからの構え</div>
          <div style={{ display: "flex", gap: 5, marginBottom: 6 }}>
            <button className={`btn sm ${集結 ? "" : "on"}`} style={{ flex: 1 }}
              onClick={() => set集結(false)}>着き次第かかる</button>
            <button className={`btn sm ${集結 ? "on" : ""}`} style={{ flex: 1 }}
              onClick={() => set集結(true)}>味方の集結を待つ</button>
          </div>
          <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75 }}>
            {集結
              ? "早く着く手勢は足を止め、味方が揃うのを待ってから共に寄せます。一手に束ねて当たれるかわりに、着くのが遅れます（救う城が先に落ちると見れば、待たずに進みます）。"
              : "着いた手勢から順に寄せ手と当たります。早く助けられるかわりに、各個に撃ち破られることがあります。"}
          </div>
        </>)}

        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>取りやめ</button>
          <button className="btn dark" style={{ flex: 2 }} disabled={!to || !path || !picked.length || men < 200 || 米が足りぬ || 賃が足りぬ || !率いる者 || 余地を超える}
            onClick={() => onGo({ from, to,
              /* 総大将を先頭に据えて渡す（軍は先頭を大将とする）。
                 寄親を出すなら、この城にいるその寄騎も加える。 */
              gens: 大将を先頭に(g, (() => {
                const 選 = picked.map((id) => gens.find((x) => x.id === id)).filter(Boolean);
                const 従 = 選.filter((x) => x.役 === "国主")
                  .flatMap((x) => 寄騎たち(g, x.id))
                  .filter((x) => x.at === c.id && !picked.includes(x.id));
                return [...選, ...従];
              })()).map((x) => x.id),
              local: useLocal, food, mix, 陣中月, 道月, 集結: 救いに行くか && 集結,
              // 指図の通る城は、選んだ将と兵数を添える。頼むだけの城は相手の言い値のまま。
              reinforce: offers.filter((o) => aid[o.castleId]).map((o) => (o.指図
                ? { ...o, genIds: aid[o.castleId].genIds || [],
                    men: Math.min(aid[o.castleId].men, 出せる上限(o, 選ばれた将(o))) }
                : o)) })}>{約束 ? `約束を破って${fmt(men)}人で進発` : `${fmt(men)}人で進発`}</button>
        </div>
        {余地を超える && <div style={{ color: "#B0483C", fontSize: 12, marginTop: 7, lineHeight: 1.7 }}>
          出征の余地を超えています。一度に城の外へ出せるのは、家の兵{fmt(家の総兵(g, g.player))}人の
          {Math.round(出征の割(g, g.player) * 100)}%
          （{fmt(出征の限り(g, g.player))}人）までで、すでに{fmt(出征中の兵(g, g.player))}人が出ています。
          動員の段を上げれば割が増えます（十万石までの小身の家は縛られません）。
        </div>}
        {米が足りぬ && <div style={{ color: "#B0483C", fontSize: 12, marginTop: 7, lineHeight: 1.7 }}>
          兵糧が足りない（積めるのは {fmt(積める)} 石まで）。陣中の月数を減らすか、収穫を待つか、開墾を進めねばならぬ。
        </div>}
        {賃が足りぬ && <div style={{ color: "#B0483C", fontSize: 12, marginTop: 7, lineHeight: 1.7 }}>
          運び賃が足りない（{fmt(運び賃の総額)} 貫に手元 {fmt(Math.round(手元金))} 貫）。
          陣中の月数を減らすか、遠国の寄騎を減らすか、金を蓄えねばならぬ。
        </div>}
        {picked.length > 0 && !率いる者 && (
          <div style={{ color: "#B0483C", fontSize: 12, marginTop: 7, lineHeight: 1.7 }}>
            軍を率いる者がいない。物頭は一手の兵を預かる身であって、軍の将ではない。
            侍大将以上の者を加えねばならぬ。
          </div>
        )}
      </div>
    </div>
  );
}


/* ------------------------------------------------ 城方の討って出（GDD 9.2）

   後詰が囲みの外に着いた。城方が門を開いて背後を衝けば、寄せ手は内と外から
   挟まれる。ただし城を空にしてはならぬ。守備の最低数は必ず残す。 */
export function SallyDialog({ g, castleId, foeId, onClose, onGo, 城下 }) {
  const c = g.castles.find((x) => x.id === castleId);
  const foe = g.armies.find((x) => x.id === foeId);
  const gens = g.generals.filter((x) => x.at === castleId && x.faction === c.faction && !x.captive);
  const [picked, setPicked] = useState(gens.slice(0, 2).map((x) => x.id));
  const 守り = minGarrison(c);
  const retSum = picked.reduce((a, id) => { const x = gens.find((q) => q.id === id); return a + (x ? x.retinue : 0); }, 0);
  // 守備の最低数は目安である。城を空にして討って出ることもできる。
  // 身分で兵数を縛るのはやめた（上の SortieDialog の説き書きを見よ）。
  const 出せる = Math.max(0, c.local);
  const [local, setLocal] = useState(0);
  useEffect(() => { setLocal(Math.round(出せる * 0.7)); }, [picked.length]); // eslint-disable-line
  const 出す = Math.min(local, 出せる);
  const 兵 = retSum + 出す;

  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>{c.name}　討って出るか</div>
        <div style={{ fontSize: 12.5, color: U.dim, marginBottom: 10, lineHeight: 1.8 }}>
          {城下
            ? <>敵の軍が城下に着き、{十日刻みか(g) ? "味方の援軍も着いています" : "同じ月に味方の援軍も着きました"}。
              <b style={{ color: U.text }}>いま門を開けば、援軍とともに城下で迎え撃てます。</b><br />
              城に籠もったままでも構いませぬ。その場合、援軍だけで敵に当たります。</>
            : <>後詰が囲みの外に着きました。
              <b style={{ color: U.text }}>いま門を開けば、寄せ手を内と外から挟めます。</b><br />
              城に籠もったままでも構いませぬ。その場合、後詰だけで囲みを衝きます。</>}
        </div>
        <div className="row"><span>寄せ手（{g.factions[foe ? foe.faction : c.faction].name}）</span>
          <span className="v">{fmt(foe ? foe.men : 0)} 人</span></div>
        <div className="row"><span>城の兵</span><span className="v">{fmt(c.local + gens.reduce((a, x) => a + x.retinue, 0))} 人</span></div>

        <div className="sec">討って出る武将</div>
        {gens.length === 0 && <div style={{ fontSize: 12, color: U.dim }}>城に将がいない。</div>}
        {gens.map((x) => (
          <label key={x.id} style={{ display: "flex", gap: 9, alignItems: "center", padding: "5px 0", fontSize: 13 }}>
            <input type="checkbox" checked={picked.includes(x.id)}
              onChange={() => setPicked((p) => (p.includes(x.id) ? p.filter((y) => y !== x.id) : [...p, x.id]))} />
            <span className="mn" style={{ fontSize: 15 }}>{x.name}
              <span style={{ fontSize: 10.5, color: U.dim, marginLeft: 5 }}>{rankName(x, g)}</span>
            </span>
            <span className="num" style={{ color: U.dim, fontSize: 11 }}>{x.age}歳／統{x.lead} 武{x.valor}／直属{fmt(x.retinue)}</span>
          </label>
        ))}

        <div className="sec">連れて出る地域家臣団</div>
        <input type="range" min="0" max={出せる} value={出す} onChange={(e) => setLocal(+e.target.value)} style={{ width: "100%" }} />
        <div className="row"><span>連れて出る</span><span className="v">{fmt(出す)} / {fmt(出せる)} 人</span></div>
        {(() => {
          const 残 = c.local - 出す + gens.filter((x) => !picked.includes(x.id)).reduce((a, x) => a + x.retinue, 0);
          const 手薄 = 残 < 守り;
          return (<>
            <div className="row"><span>城に残る兵</span>
              <span className="v" style={手薄 ? { color: "#B0483C" } : undefined}>
                {fmt(残)} 人（守るに要る {fmt(守り)}）</span></div>
            <div style={{ fontSize: 11, color: 手薄 ? "#B0483C" : U.dim, marginTop: 6, lineHeight: 1.7 }}>
              {手薄 ? "守るに要る数を割る。討って出て敗れれば、城はそのまま落ちる。"
                : "門を開いて出た兵は、戦の後に城へ戻ります。"}
            </div>
          </>);
        })()}

        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>籠もったまま</button>
          <button className="btn dark" style={{ flex: 2 }} disabled={!picked.length || 兵 < 100}
            onClick={() => onGo({
              gens: 大将を先頭に(g, picked.map((id) => gens.find((x) => x.id === id)).filter(Boolean)).map((x) => x.id),
              local: 出す })}>{fmt(兵)}人で討って出る</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------ 城門の割り付け（GDD 9.3）

   城攻めが始まる前に、どの門に誰を置き、兵をどう分けるかを決める。
   武将のいない門は「◯◯城守備隊」が守る。守備隊の器量は、その城を預かる者の
   統率だけを映す（武勇と知略は最低限）。

   遊ぶ側が城方のときだけ開く。采配（敵方）は同じ案を自動で用いる。 */
export function GateDeployDialog({ g, castle, gates, 寄せ手, onClose, onGo }) {
  const 将 = useMemo(() => g.generals
    .filter((x) => x.at === castle.id && x.faction === castle.faction && !x.captive)
    .sort((a, b) => (b.lead * 1.4 + b.valor) - (a.lead * 1.4 + a.valor)), [g, castle]);
  const 順 = useMemo(() => [...gates].sort((a, b) => a.layer - b.layer || 門の重み(b) - 門の重み(a)), [gates]);
  const [割, set割] = useState(() => 守りの割り付け(g, castle, gates));
  const 兵 = Math.max(0, Math.round(castle.local));
  const 使 = 割り付けの兵(割);
  const 余 = 兵 - 使;
  const 統 = 割.統;

  const 置く = (key, genId) => set割((p) => {
    const n = { ...p, 門: { ...p.門 } };
    // 同じ将を二つの門には置けない。先に置いていた門は空ける。
    for (const k in n.門) if (genId && n.門[k].genId === genId) n.門[k] = { ...n.門[k], genId: null };
    n.門[key] = { ...n.門[key], genId: genId || null };
    return n;
  });
  const 兵を = (key, v) => set割((p) => ({ ...p, 門: { ...p.門, [key]: { ...p.門[key], men: Math.max(0, v) } } }));

  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>{castle.name}　城門の割り付け</div>
        <div style={{ fontSize: 12.5, color: U.dim, marginBottom: 10, lineHeight: 1.8 }}>
          寄せ手 <b style={{ color: U.text }}>{fmt(寄せ手 ? 寄せ手.men : 0)}人</b>が城下に迫っています。
          どの門に誰を置くかを決めてください。<br />
          武将のいない門は<b style={{ color: U.text }}>{castle.name}守備隊</b>が守ります
          （統率{統}・武勇と知略は最低限。門を支えて射かけるだけで、討って出ません）。
        </div>
        <div className="row"><span>城の兵</span>
          <span className="v">{fmt(使)} / {fmt(兵)} 人
            <span style={{ color: 余 < 0 ? "#B0483C" : U.dim, marginLeft: 8 }}>
              {余 < 0 ? `${fmt(-余)}人 多い` : `残り ${fmt(余)}人`}
            </span>
          </span>
        </div>

        <div className="sec">門ごとの備え</div>
        {順.map((gt) => {
          const 決 = 割.門[gt.key] || { genId: null, men: 0 };
          const gen = 決.genId ? 将.find((x) => x.id === 決.genId) : null;
          return (
            <div key={gt.key} style={{ padding: "7px 0", borderBottom: `1px solid ${U.line2}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="mn" style={{ fontSize: 14, flex: "0 0 34%" }}>{gt.key}
                  <span style={{ fontSize: 10.5, color: U.dim, marginLeft: 5 }}>
                    {gt.出城 ? "出城（大手の前）" : gt.layer === 0 ? "外の輪" : `${gt.layer}つ内`}
                  </span>
                </span>
                <select className="sel" style={{ flex: 1 }} value={決.genId || ""}
                  onChange={(e) => 置く(gt.key, e.target.value)}>
                  <option value="">（守備隊にまかせる）</option>
                  {将.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}（統{x.lead} 武{x.valor}）</option>
                  ))}
                </select>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5 }}>
                <input type="range" min="0" max={兵} step="10" value={Math.min(決.men, 兵)}
                  onChange={(e) => 兵を(gt.key, +e.target.value)} style={{ flex: 1 }} />
                <span className="num" style={{ fontSize: 12, width: 96, textAlign: "right" }}>
                  {fmt(決.men)}人{gen ? `＋直属${fmt(gen.retinue)}` : ""}
                </span>
              </div>
            </div>
          );
        })}

        {将.length > 順.length && (
          <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginTop: 8 }}>
            門に置ききれない将は本丸に控えます（{将.filter((x) => !Object.values(割.門).some((d) => d.genId === x.id))
              .map((x) => x.name).join("・") || "なし"}）。
          </div>
        )}

        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button className="btn" style={{ flex: 1 }}
            onClick={() => set割(守りの割り付け(g, castle, gates))}>任せる（案に戻す）</button>
          <button className="btn dark" style={{ flex: 2 }} disabled={余 < 0}
            onClick={() => onGo(割)}>この備えで迎え撃つ</button>
        </div>
        <button className="btn sm" style={{ width: "100%", marginTop: 7 }} onClick={onClose}>
          すべて任せる
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------ 援軍（GDD 7.3 / 7.4）

   二つの場面で同じ画面を使う。
     ・攻められた自城へ援軍を呼ぶ
     ・出陣に寄騎を加える

   指図が通るのは自家と臣従の家だけである。そこでは、どの城から、どの武将が、
   何人の兵で来るかをこちらが決める。
   同盟・従属の家へは頼むことしかできぬ。出るか出ぬかは相手が決める。 */
export function ReinforceDialog({ g, target, title, note, onClose, onGo }) {
  const 的 = g.castles.find((x) => x.id === target) || nodeById(target) || {};
  const offers = useMemo(() => reinforceOffers(g, target, target), [g, target]);
  const 指図組 = offers.filter((o) => o.指図);
  const 頼む組 = offers.filter((o) => !o.指図);

  // 指図の通る城ごとの選び（将と兵）
  const [選び, set選び] = useState(() => {
    const m = {};
    for (const o of 指図組) m[o.castleId] = { on: false, gens: o.gens.slice(0, 1).map((x) => x.id), local: 0 };
    return m;
  });
  const [頼み, set頼み] = useState([]);
  /* 陣中の月数と、集結を待つか（GDD 7.3 / 7.4）。出陣の画面と同じ決めである。 */
  const [陣中月, set陣中月] = useState(3);
  const [集結, set集結] = useState(true);

  const 城の値 = (o) => 選び[o.castleId] || { on: false, gens: [], local: 0 };
  const 直す = (id, p) => set選び((m) => ({ ...m, [id]: { ...(m[id] || { on: false, gens: [], local: 0 }), ...p } }));
  // その城から出せる兵。守備の最低数は残し、将の器も超えられぬ。
  const 出せる = (o) => {
    const v = 城の値(o);
    const ret = o.gens.filter((x) => v.gens.includes(x.id)).reduce((a, x) => a + x.retinue, 0);
    // 身分で兵数を縛るのはやめた（出せる上限と同じ理）
    return Math.max(0, Math.min(o.local, o.avail - ret));
  };
  const 兵数 = (o) => {
    const v = 城の値(o);
    const ret = o.gens.filter((x) => v.gens.includes(x.id)).reduce((a, x) => a + x.retinue, 0);
    return ret + Math.min(v.local, 出せる(o));
  };
  const 総勢 = 指図組.filter((o) => 城の値(o).on).reduce((a, o) => a + 兵数(o), 0);
  /* 遠国から呼ぶには運び賃が要る。出陣の画面と同じ勘定である。
     頼む相手（同盟・従属）の分も、道中の費えはこちらが持つ。 */
  const 運び賃の総額 = 指図組.filter((o) => 城の値(o).on)
    .reduce((a, o) => a + 運び賃(兵数(o), o.months + 陣中月), 0)
    + 頼む組.filter((o) => 頼み.includes(o.castleId)).reduce((a, o) => a + (o.賃 || 0), 0);
  /* 積める兵糧。城は蔵を空にして出さない（留守の蓄えは残す）。 */
  const 兵糧の総額 = 指図組.filter((o) => 城の値(o).on)
    .reduce((a, o) => a + 遠征の兵糧(兵数(o), o.months, 陣中月), 0);
  const 米の足りぬ城 = 指図組.filter((o) => 城の値(o).on && 兵数(o) >= 100).filter((o) => {
    const c2 = g.castles.find((x) => x.id === o.castleId);
    return c2 && 遠征の兵糧(兵数(o), o.months, 陣中月) > Math.max(0, (c2.food || 0) - 留守の蓄え(c2));
  });
  const 手元金 = g.factions[g.player].gold;
  const 賃が足りぬ = 運び賃の総額 > 手元金;
  const 隊数 = 指図組.filter((o) => 城の値(o).on).reduce((a, o) => a + 城の値(o).gens.length, 0) + 頼み.length;

  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>{title || `援軍を呼ぶ　${的.name || ""}`}</div>
        {note && <div style={{ fontSize: 12.5, color: U.dim, marginBottom: 10, lineHeight: 1.8 }}>{note}</div>}

        <div className="sec">下知の通る城（自家・臣従）</div>
        {指図組.length === 0 && <div style={{ fontSize: 12, color: U.dim }}>下知の通る城がない。</div>}
        {指図組.map((o) => {
          const v = 城の値(o);
          const 上限 = 出せる(o);
          return (
            <div key={o.castleId} style={{ borderLeft: `3px solid ${v.on ? U.text : U.line}`, paddingLeft: 10, margin: "8px 0" }}>
              <label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 13 }}>
                <input type="checkbox" checked={v.on} onChange={() => 直す(o.castleId, { on: !v.on })} />
                <span className="mn" style={{ fontSize: 15 }}>{o.name}</span>
                <span className="pill" style={{ background: g.factions[o.faction].color }}>{o.kind}</span>
                <span style={{ color: U.dim, fontSize: 11.5 }}>{着きの書き(g, o)}／出せる兵 {fmt(o.avail)}人</span>
              </label>
              {v.on && (
                <div style={{ marginTop: 6 }}>
                  {o.gens.length === 0 && <div style={{ fontSize: 12, color: "#B0483C" }}>この城に将がいない。</div>}
                  {o.gens.map((x) => (
                    <label key={x.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0", fontSize: 12.5 }}>
                      <input type="checkbox" checked={v.gens.includes(x.id)}
                        onChange={() => 直す(o.castleId, { gens: v.gens.includes(x.id)
                          ? v.gens.filter((y) => y !== x.id) : [...v.gens, x.id] })} />
                      <span className="mn" style={{ fontSize: 14 }}>{x.name}</span>
                      <span style={{ fontSize: 10.5, color: U.dim }}>{x.rank}</span>
                      <span className="num" style={{ color: U.dim, fontSize: 11 }}>{x.age}歳／統{x.lead} 武{x.valor}／直属{fmt(x.retinue)}</span>
                    </label>
                  ))}
                  <input type="range" min="0" max={上限} value={Math.min(v.local, 上限)}
                    onChange={(e) => 直す(o.castleId, { local: +e.target.value })} style={{ width: "100%" }} />
                  <div className="row"><span>連れて行く地域家臣団</span>
                    <span className="v">{fmt(Math.min(v.local, 上限))} / {fmt(上限)} 人</span></div>
                  <div className="row"><span>この城から</span><span className="v">{fmt(兵数(o))} 人</span></div>
                  <div style={{ fontSize: 11, color: U.dim }}>守備の最低数 {fmt(o.garrison)}人は城に残ります。</div>
                </div>
              )}
            </div>
          );
        })}

        <div className="sec">頼むだけの家（同盟・従属）</div>
        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
          旗の下にない家には、どの将を何人でとまでは指図できませぬ。
          応じるか否か、どれだけ出すかは相手が決めます。
        </div>
        {頼む組.length === 0 && <div style={{ fontSize: 12, color: U.dim }}>頼める相手がいない。</div>}
        {頼む組.map((o) => (
          <label key={o.castleId} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "4px 0", fontSize: 12.5 }}>
            <input type="checkbox" disabled={!!o.reason} checked={頼み.includes(o.castleId)}
              onChange={() => set頼み((p) => (p.includes(o.castleId) ? p.filter((y) => y !== o.castleId) : [...p, o.castleId]))} />
            <span>
              <span className="mn" style={{ fontSize: 14 }}>{o.name}</span>
              <span className="pill" style={{ background: g.factions[o.faction].color, marginLeft: 6 }}>{o.kind}</span>
              <span style={{ color: U.dim, marginLeft: 6 }}>
                {o.reason ? o.reason
                  : `約${fmt(o.men)}人／${着きの書き(g, o, "")}／応じる見込み${Math.round(o.chance * 100)}%／運び賃 ${fmt(o.賃)}貫`}
              </span>
            </span>
          </label>
        ))}

        <div className="sec">持たせる兵糧　陣中{陣中月}ヶ月ぶん</div>
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
          城ごとの道のりに陣中のぶんを足して積みます。陣中の月数は
          <b style={{ color: U.text }}>囲みを続けられる長さ</b>です（囲まずに在陣するだけなら倍）。
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
          {[1, 2, 3, 4, 6, 9, 12].map((m) => (
            <button key={m} className={`btn sm ${陣中月 === m ? "on" : ""}`}
              onClick={() => set陣中月(m)}>{m}ヶ月</button>
          ))}
        </div>
        <div className="sec">着いてからの構え</div>
        <div style={{ display: "flex", gap: 5, marginBottom: 6 }}>
          <button className={`btn sm ${集結 ? "" : "on"}`} style={{ flex: 1 }}
            onClick={() => set集結(false)}>着き次第かかる</button>
          <button className={`btn sm ${集結 ? "on" : ""}`} style={{ flex: 1 }}
            onClick={() => set集結(true)}>味方の集結を待つ</button>
        </div>
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
          {集結
            ? "早く着く手勢は足を止め、味方が揃うのを待ってから共に寄せます。一手に束ねて当たれるかわりに、着くのが遅れます（救う城が先に落ちると見れば、待たずに進みます）。"
            : "着いた手勢から順に寄せ手と当たります。早く助けられるかわりに、各個に撃ち破られることがあります。"}
        </div>

        <div className="row" style={{ marginTop: 10 }}><span>差し向ける総勢（下知の分）</span>
          <span className="v">{fmt(総勢)} 人／{隊数}隊</span></div>
        <div className="row" style={{ color: 米の足りぬ城.length ? "#B0483C" : undefined }}>
          <span>積む兵糧</span><span className="v">{fmt(兵糧の総額)} 石</span></div>
        <div className="row" style={{ color: 賃が足りぬ ? "#B0483C" : undefined }}><span>運び賃</span>
          <span className="v">{fmt(運び賃の総額)} 貫（手元 {fmt(Math.round(手元金))} 貫）</span></div>
        {賃が足りぬ && (
          <div style={{ fontSize: 12, color: "#B0483C" }}>運び賃が足りぬ。陣中の月数を減らすか、遠国の城を減らすほかない。</div>
        )}
        {米の足りぬ城.length > 0 && (
          <div style={{ fontSize: 12, color: "#B0483C", lineHeight: 1.7 }}>
            {米の足りぬ城.map((o) => o.name).join("・")}の蔵では陣中{陣中月}ヶ月ぶんを積めぬ。
            月数を減らすか、その城を外さねばならぬ。
          </div>
        )}
        {!賃が足りぬ && 運び賃の総額 > 手元金 * 0.5 && (
          <div style={{ color: "#C89A3A", fontSize: 11.5, lineHeight: 1.7 }}>
            手元金の{Math.round((運び賃の総額 / Math.max(1, 手元金)) * 100)}分が運び賃に消えます。
          </div>
        )}
        {隊数 > MAX_CORPS && (
          <div style={{ fontSize: 12, color: "#B0483C" }}>一方の陣に並べられるのは{MAX_CORPS}隊まで。</div>
        )}

        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>やめる</button>
          <button className="btn dark" style={{ flex: 2 }}
            disabled={(総勢 < 100 && !頼み.length) || 賃が足りぬ || 米の足りぬ城.length > 0}
            onClick={() => onGo({
              下知: 指図組.filter((o) => 城の値(o).on && 兵数(o) >= 100).map((o) => ({
                castleId: o.castleId, gens: 城の値(o).gens, local: Math.min(城の値(o).local, 出せる(o)),
              })),
              頼み: 頼む組.filter((o) => 頼み.includes(o.castleId)),
              陣中月, 集結,
            })}>
            {総勢 > 0 ? `${fmt(総勢)}人を差し向ける` : "使者を送る"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* 窓の外を押したら閉じる（GDD 13.1）。

   一覧の窓を開くと、いちばん下の「閉じる」まで巻き下ろさねば閉じられなかった。
   長い一覧では、開いて中を見て、また下まで戻る、という手数が要る。
   外の暗がりを押せば閉じるようにする。

   押し始めと押し終わりの両方が外でなければ閉じない。窓の中から外へ指を滑らせて
   離したときに閉じてしまうと、なぞって読んでいるだけで窓が消える。

   確かめを要する問い（出陣・捕虜の処遇・身代金・約束を破る・援軍の要請）には
   付けない。外を押して流れてしまっては、決めたはずのことが決まらない。 */
export const 外を押して閉じる = (onClose) => ({
  onMouseDown: (e) => {
    e.stopPropagation();
    if (e.target === e.currentTarget) e.currentTarget.dataset.soto = "1";
    else delete e.currentTarget.dataset.soto;
  },
  onMouseUp: (e) => {
    e.stopPropagation();
    const 外で始めた = e.currentTarget.dataset.soto === "1";
    delete e.currentTarget.dataset.soto;
    if (外で始めた && e.target === e.currentTarget && onClose) onClose();
  },
});

/* 途中 … 月の途中に開くとき（城攻めで兵糧攻めに移ったあと。MapScreen の 兵糧攻めに移った）。
   見出しを「兵糧攻めの報せ」とし、その月の途中の報せ（g.途中の報せ）を報せの頁の頭に出す。
   もとは月初報告の板をそのまま開いたので、月の半ばに「月初報告」の見出しが出ていた */
export function MonthReport({ g, onClose, onAid, 途中 = false }) {
  const mine = g.castles.filter((c) => c.faction === g.player);
  /* 月初報告は三つの頁に分ける（GDD 15.1）。

     一枚の紙に見通し・領内・報せを順に並べていたが、城が増えると領内だけで
     何十段にもなり、下に置いた方面軍と報せまで指で繰らねば届かない。
     遊ぶ側の申し出は「領内が長すぎて読みづらい」であった。
     見通し・領内・報せの三枚に分け、頁を選べるようにする。 */
  const 危急 = (g.危急 || []).length;
  /* 初めに開くのは報せの頁とする。方面軍の顛末と急ぎの援軍は、その月のうちに
     手を打たねば間に合わない。見通しと領内は、いつ読んでも遅れはない。 */
  const [頁, set頁] = useState("報せ");
  /* 十日と二十日の報せは、報せの頁だけを出す（領内の数と見通しは、月が替わるときに動く） */
  const 月初め = 政務の日か(g), 十日 = 十日刻みか(g);
  const 頁ら = [
    { 鍵: "報せ", 名: 危急 ? `報せ（急ぎ${危急}）` : "報せ" },
    ...(月初め ? [{ 鍵: "見通し", 名: "見通し" }, { 鍵: "領内", 名: `領内（${mine.length}城）` }] : []),
  ];
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>{日付(g)}　{途中 ? "兵糧攻めの報せ" : 月初め ? "月初報告" : "軍勢の報せ"}</div>
        {頁ら.length > 1 && <div style={{ display: "flex", gap: 6, margin: "8px 0 10px" }}>
          {頁ら.map((x) => (
            <button key={x.鍵} className={`btn sm ${頁 === x.鍵 ? "on" : ""}`}
              style={{ flex: 1 }} onClick={() => set頁(x.鍵)}>{x.名}</button>
          ))}
        </div>}
        {頁 === "見通し" && (() => {
          const fc = forecast(g, g.player);
          const warn = fc.months != null && fc.months <= 6;
          return (
            <>
              <div className="sec">来月の見通し</div>
              <div className="row"><span>金銭</span>
                <span className="v num">
                  {fmt(fc.gold)}貫　
                  <span style={{ color: fc.netGold >= 0 ? "#3E7A3A" : "#B0483C" }}>
                    {fc.netGold >= 0 ? "＋" : "−"}{fmt(Math.abs(fc.netGold))}
                  </span>
                  <span style={{ color: U.dim, fontSize: 11 }}>（入{fmt(fc.inGold)}／出{fmt(fc.outGold)}）</span>
                </span></div>
              {(fc.大身 > 0 || fc.目減り > 0) && (
                <div style={{ fontSize: 11, color: U.dim, margin: "-2px 0 4px", lineHeight: 1.6 }}>
                  出のうち{fc.大身 > 0 ? `大身の費え（奉行・代官・普請）${fmt(fc.大身)}貫` : ""}
                  {fc.大身 > 0 && fc.目減り > 0 ? "・" : ""}
                  {fc.目減り > 0 ? `蔵の目減り（進物・献金・寄進。半年分の上がりを超えた蓄えから）${fmt(fc.目減り)}貫` : ""}
                </div>
              )}
              <div className="row"><span>兵糧</span>
                <span className="v num">
                  {fmt(fc.food)}石　
                  <span style={{ color: fc.netFood >= 0 ? "#3E7A3A" : "#B0483C" }}>
                    {fc.netFood >= 0 ? "＋" : "−"}{fmt(Math.abs(fc.netFood))}
                  </span>
                  <span style={{ color: U.dim, fontSize: 11 }}>（入{fmt(fc.inFood)}／出{fmt(fc.outFood)}）</span>
                </span></div>
              <div className="row"><span>抱える兵</span><span className="v num">{fmt(fc.troops)}人</span></div>
              {(() => {
                /* 郡代（郡の導入の段階二）。他家は月ごとに空いた郡を埋めるので、遊ぶ側が
                   任じなければ年貢で差がつく。直轄の城で郡代のいない郡の数を知らせる
                   （差配を預けた城は寄親が埋める）。 */
                const 総 = mine.reduce((a, c) => a + 城の郡ら(c.id).length, 0);
                if (!総) return null;
                const 居る = mine.reduce((a, c) => a + 城の郡ら(c.id).filter((x) => 郡の治め(g, c, x).役 === "郡代").length, 0);
                const 空き = mine.filter((c) => !城の寄親(g, c))
                  .reduce((a, c) => a + 城の郡ら(c.id).filter((x) => 郡の治め(g, c, x).役 !== "郡代").length, 0);
                return (
                  <div className="row"><span>郡代</span>
                    <span className="v num">{居る}／{総}郡
                      {空き > 0 && <span style={{ color: "#C89A3A", fontSize: 11, marginLeft: 6 }}>
                        郡代のいない郡が{空き}（郡の帳か、城の人事から任じられる）</span>}
                    </span></div>
                );
              })()}
              <div style={{ fontSize: 11.5, color: warn ? "#B0483C" : U.dim, marginTop: 4, lineHeight: 1.7 }}>
                {fc.harvest ? "来月は収穫の月。兵糧が三倍入る。" : ""}
                {fc.months != null
                  ? `　このままなら兵糧は約${fc.months}か月で尽きる。`
                  : fc.netFood < 0 ? "　兵糧は当面もつ。" : "　兵糧は増えている。"}
              </div>
            </>
          );
        })()}
        {頁 === "領内" && mine.map((c) => {
          const men = c.local + g.generals.filter((x) => x.at === c.id && x.faction === g.player).reduce((a, x) => a + x.retinue, 0);
          const days = foodDays(c.food, men);
          const pv = (g.prev || {})[c.id];
          const D = (now, before, unit) => {
            const d = before == null ? 0 : Math.round(now - before);
            return <span className="num">{fmt(now)}{unit}{d !== 0 && <span className={d < 0 ? "dn" : "up"}> {d > 0 ? "+" : ""}{fmt(d)}</span>}</span>;
          };
          return (
            <div key={c.id} style={{ padding: "6px 0", borderBottom: `1px solid ${U.line2}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span className="mn" style={{ fontSize: 15 }}>{c.name}</span>
                <span style={{ color: days < 60 ? "#B0483C" : U.dim, fontSize: 12 }}>兵糧 {days} 日分</span>
              </div>
              <div style={{ fontSize: 12, color: U.dim, display: "flex", gap: 12, flexWrap: "wrap", marginTop: 3 }}>
                <span>石高 {D(c.koku, pv && pv.koku)}</span>
                <span>人口 {D(c.pop, pv && pv.pop)}</span>
                <span>兵糧 {D(c.food, pv && pv.food)}</span>
                <span>兵力 {D(men, pv && pv.men)}</span>
                <span>練度 {D(Math.round(c.localTrain), pv && Math.round(pv.localTrain))}</span>
                <span>民忠 {D(Math.round(c.min), pv && Math.round(pv.min))}</span>
              </div>
            </div>
          );
        })}
        {頁 === "領内" && (
        <div className="row" style={{ borderTop: `1px solid ${U.line2}`, marginTop: 6, paddingTop: 6 }}>
          <span>金銭</span>
          <span className="v num">{fmt(g.factions[g.player].gold)} 貫
            {g.prevGold != null && g.factions[g.player].gold - g.prevGold !== 0 && (
              <span className={g.factions[g.player].gold - g.prevGold < 0 ? "dn" : "up"}>
                {" "}{g.factions[g.player].gold - g.prevGold > 0 ? "+" : ""}{fmt(g.factions[g.player].gold - g.prevGold)}
              </span>)}
          </span>
        </div>
        )}
        {/* 方面軍の顛末は、別の段に立てる（GDD 6.4）。

            任せた戦は大名が盤の前で見ていない。ほかの報せに紛れて一行ずつ並ぶと、
            どこへ出て、どう戦い、どうなったのかが読み取れない。出陣から落城までを
            ひとまとまりにして、いちばん上に置く。 */}
        {頁 === "報せ" && (() => {
          const 印 = "【方面軍】";
          const 途中の文 = 途中 ? 途中の報せら(g) : [];
          const 月の文 = (g.monthEvents || []).filter((e) => !途中の文.includes(e));
          const 方面 = 月の文.filter((e) => typeof e === "string" && e.startsWith(印));
          const ほか = 月の文.filter((e) => !(typeof e === "string" && e.startsWith(印)));
          return (
            <>
              {途中の文.length > 0 && (
                <>
                  <div className="sec">兵糧攻め</div>
                  {途中の文.map((e, i) => (
                    <div key={`m${i}`} style={{ fontSize: 13, padding: "5px 0 5px 9px", lineHeight: 1.75,
                      borderLeft: "3px solid #3E7A3A", borderBottom: `1px solid ${U.line2}` }}>{e}</div>
                  ))}
                  <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, margin: "4px 0 6px" }}>
                    {十日 ? "この日の報せ" : "この月の初めの報せ"}は、下に続けて載せています。
                  </div>
                </>
              )}
              {方面.length > 0 && (
                <>
                  <div className="sec">方面軍</div>
                  {方面.map((e, i) => (
                    <div key={`h${i}`} style={{ fontSize: 13, padding: "5px 0 5px 9px", lineHeight: 1.75,
                      borderLeft: `3px solid ${U.line}`, borderBottom: `1px solid ${U.line2}` }}>
                      {e.slice(印.length)}
                    </div>
                  ))}
                  <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginTop: 4 }}>
                    旗頭に預けた手勢の戦です。攻める家を指しているあいだ、城ごとの伺いは立てません。
                  </div>
                </>
              )}
              <div className="sec">{途中の文.length ? (十日 ? "この日の報せ" : "この月の初めの報せ") : "報せ"}</div>
              {ほか.length === 0 && <div style={{ fontSize: 12, color: U.dim }}>特に報せはない。</div>}
              {ほか.map((e, i) => <div key={i} style={{ fontSize: 13, padding: "5px 0", borderBottom: `1px solid ${U.line2}` }}>{e}</div>)}
            </>
          );
        })()}
        {/* 危急の城には、その場で援軍を出せるようにする（GDD 9.2）。
            行軍はどれも一月はかかるので、着いてから出したのでは間に合わない。
            キャンペーンでは、敵が支度を始めたときに急報が届く（core/engun.js 急報の文）。兵の数は、分かっているときだけ出す。 */}
        {頁 === "報せ" && onAid && (g.危急 || []).length > 0 && (
          <>
            <div className="sec">援軍</div>
            {(g.危急 || []).map((k) => {
              const c = g.castles.find((x) => x.id === k.castleId);
              if (!c) return null;
              return (
                <div key={k.armyId} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
                  <span style={{ fontSize: 12.5, flex: 1, lineHeight: 1.7 }}>
                    <b className="mn" style={{ fontSize: 15 }}>{c.name}</b>
                    <span style={{ color: U.dim }}>　{(g.factions[k.家] || {}).name}の軍{k.men == null ? "（兵の数は分からない）" : ` ${fmt(k.men)}人`}／{十日 && k.刻 != null
                      ? `${k.支度中 ? "支度中。早ければ" : ""}${先の日付(g, k.刻)}に着く` : `約${k.月}ヶ月後`}</span>
                  </span>
                  <button className="btn sm" onClick={() => onAid(k.castleId)}>援軍を出す</button>
                </div>
              );
            })}
            <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginTop: 4 }}>
              敵が着く{十日 ? "日" : "月"}に援軍も着けば、城下で野戦になります（城方も門を開いて加われます）。
              先に着けば、城の下に陣を張って待ちます。遅れて城が囲まれていれば、囲みを解く野戦になります。
            </div>
          </>
        )}
        <button className="btn dark" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>{途中 || !月初め ? "閉じる" : "評定を開く"}</button>
      </div>
    </div>
  );
}


export function Chronicle({ g, onClose }) {
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 12 }}>戦国記</div>
        {[...g.chronicle].reverse().map((c, i) => (
          <div key={i} style={{ padding: "7px 0", borderBottom: `1px solid ${U.line2}`, fontSize: 13 }}>
            <span className="num" style={{ color: U.dim, marginRight: 10 }}>{c.y}年{c.m}月</span>
            <span className="mn">{c.text}</span>
          </div>
        ))}
        <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>閉じる</button>
      </div>
    </div>
  );
}


export function FactionInfo({ g, onClose }) {
  /* 勢力一覧（GDD 12.4）。

     家の名を r.f.full で出していたが、勢力の値にそんな欄はない。
     どの行も名が空のまま並んでいた（城の欄で組み立てている別物と取り違えていた）。
     家の名と、いまの当主の名を並べる。

     また、城を一つも持たぬ家は滅んだものとして扱う。当主が捕らわれて身の振り方が
     決まらぬうちは家の記録が残るが、拠るべき城が一つも無ければ、その家はもう無い。
     生きている家に混ぜて並べては、天下の形が読めない。 */
  const 立つ = [], 絶えた = [];
  for (const f of Object.values(g.factions)) {
    const cs = g.castles.filter((c) => c.faction === f.id);
    const gs = g.generals.filter((x) => x.faction === f.id && !x.captive);
    const 当主 = g.generals.find((x) => x.faction === f.id && x.lord && !x.captive);
    const 囚 = g.generals.find((x) => x.faction === f.id && x.captive);
    const row = {
      f, koku: cs.reduce((a, c) => a + c.koku, 0),
      men: cs.reduce((a, c) => a + c.local, 0) + gs.filter((x) => x.at).reduce((a, x) => a + x.retinue, 0),
      castles: cs.length, gens: gs.length, 当主, 囚,
    };
    (cs.length ? 立つ : 絶えた).push(row);
  }
  立つ.sort((a, b) => b.koku - a.koku);
  絶えた.sort((a, b) => (a.f.name < b.f.name ? -1 : 1));
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>勢力情報</div>
        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 10 }}>
          城を持つ家 {立つ.length}家／滅んだ家 {絶えた.length}家
        </div>
        {立つ.map((r, i) => (
          <div key={r.f.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0",
            borderBottom: `1px solid ${U.line2}`, flexWrap: "wrap" }}>
            <span className="num" style={{ fontSize: 11.5, color: U.dim, width: 22, textAlign: "right" }}>{i + 1}</span>
            <span className="dot" style={{ background: r.f.color }} />
            <span className="mn" style={{ fontSize: 16 }}>{r.f.name}</span>
            <span style={{ fontSize: 12.5, color: U.dim, flex: 1 }}>
              {r.当主 ? `当主 ${r.当主.name}（${r.当主.age}歳）` : "当主不在"}
            </span>
            {r.f.id === g.player && <span className="pill" style={{ background: r.f.color }}>自勢力</span>}
            <span className="num" style={{ fontSize: 12, color: U.dim, width: "100%", paddingLeft: 32 }}>
              {man(r.koku)}万石／兵{fmt(r.men)}／{r.castles}城／武将{r.gens}名／威信{Math.round(r.f.prestige || 50)}
              {r.f.id !== g.player && (() => {
                const rl = relOf(g, g.player, r.f.id);
                const 主 = 主家(g, g.player, r.f.id);
                const 向 = 主 == null ? "" : 主 === g.player ? "（こちらが上）" : "（こちらが下）";
                return `／${rl.state}${向}・信用${Math.round(rl.trust)}${rl.until ? `（残${monthsBetween(g.year, g.month, rl.until.y, rl.until.m)}か月）` : ""}`;
              })()}
            </span>
            {/* 他家との信用（GDD 12.1）。武将の忠誠と同じく、抱えつづけて管理する値である。
                落ち着き所は四十五。それより篤くするには使者を通わせねばならず、
                放っておけば薄れていく。尽きれば約束も上下も切れて敵対になる。

                  不可侵 50／同盟 65／従属 80／婚姻 85／臣従 100 */}
            {r.f.id !== g.player && (() => {
              const rl = relOf(g, g.player, r.f.id);
              const 要 = [[50, "不可侵"], [65, "同盟"], [80, "従属"], [85, "婚姻"], [100, "臣従"]];
              const 次 = 要.find(([n]) => rl.trust < n);
              return (
                <span style={{ width: "100%", paddingLeft: 32, display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="meter" style={{ flex: 1, maxWidth: 200 }}>
                    <i style={{ width: `${Math.max(0, Math.min(100, rl.trust))}%`,
                      background: rl.trust <= 15 ? "#B0483C" : rl.trust >= 80 ? "#4A7E5A" : "#4A6E8A" }} />
                  </span>
                  <span className="num" style={{ fontSize: 11, color: U.dim }}>
                    {次 ? `${次[1]}まで あと${Math.ceil(次[0] - rl.trust)}` : "満"}
                  </span>
                </span>
              );
            })()}
          </div>
        ))}
        {絶えた.length > 0 && (
          <>
            <div className="sec" style={{ marginTop: 14 }}>滅んだ家（{絶えた.length}家）</div>
            <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 6 }}>
              城を一つも持たぬ家です。当主が捕らわれて身の振り方が決まらずとも、
              拠るべき城が無ければ家は立ちません。
            </div>
            <div style={{ fontSize: 12.5, lineHeight: 2, color: U.dim }}>
              {絶えた.map((r) => (
                <span key={r.f.id} style={{ marginRight: 12, whiteSpace: "nowrap" }}>
                  <span className="dot" style={{ background: r.f.color, opacity: 0.5 }} />
                  {r.f.name}{r.囚 ? `（${r.囚.name}は捕虜）` : ""}
                </span>
              ))}
            </div>
          </>
        )}
        <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>閉じる</button>
      </div>
    </div>
  );
}


/* 軍の帳（GDD 7.3）。

   地図には進んでいる軍が「軍」の印で出ていたが、押しても何も起きなかった。
   総勢の数だけが印の脇に添えてあるきりで、誰が率いているのか、何を積んで
   どこへ向かっているのかは読めない。遊ぶ側の申し出は「軍勢が城に到着する前の
   段階で、政務マップには『軍』という表記で進軍している様子がわかりますが、
   これをタップしたら軍の内容（武将や兵数など）がわかるようにもしてほしい」で
   あった。

   総勢は印の脇に出ているのだから、他家の軍であっても中身を隠す理由はない。
   道を行く軍は、物見の目にそのまま映るものである。

   キャンペーンでは、十日ごとに番が回ってくる。道の上の自家の軍には、引き返す・待つ・行き先を変えると命じられ、まだ城で支度を
   している軍には、出陣を取りやめるよう命じられる（on下知。govern/gunrei.js）。 */
export function 軍の帳({ g, 軍, onClose, on下知 }) {
  const [選ぶ, set選ぶ] = useState(false), [先, set先] = useState(""), [共に, set共に] = useState(false);
  const 動く = !!on下知 && 下知できる軍か(g, 軍);
  /* 同じ城へ向かう、自家のほかの軍。望めば、同じ下知をまとめて出せる */
  const 連れ = 動く ? g.armies.filter((a) => a.id !== 軍.id && a.target === 軍.target && 下知できる軍か(g, a)) : [];
  /* 変えられる行き先。自家の城と、約束のある家の城（援軍になる）、それに攻められる敵の城（主家の許しが要る城は、許しを得たものだけ） */
  const 先ら = useMemo(() => (動く && 選ぶ ? 変えられる行き先ら(g, 軍).filter(({ c }) => underMyBanner(g, g.player, c.faction)
    || atPeace(g, g.player, c.faction) || (canAttack(g, c.id) && 攻められるか(g, g.player, c.id))) : []), [g, 軍, 動く, 選ぶ]);
  if (!軍) return null;
  const 帰 = 動く && !城にいる軍か(軍) && !軍.帰陣 ? 帰る城(g, 軍) : null;
  const 命じる = (事, to) => { set選ぶ(false); on下知({ 軍ら: [軍.id, ...(共に ? 連れ.map((a) => a.id) : [])], 事, to }); };
  const 先の刻 = (r) => (軍.支度 || 0) + Math.max(1, Math.ceil(r.尺 / 刻みの足(g, 軍) - 1e-6));
  const 選んだ先 = 先ら.find((x) => x.c.id === 先) || 先ら[0];
  const 中 = 軍の中身(g, 軍, { 月数: marchMonthsOf });
  if (!中) return null;
  const 我 = 軍.faction === g.player;
  /* よその家が城で支度をしている軍は、その城を偵察していなければ、兵の数も率いる将も分からない（急報の文と同じ） */
  const 伏 = !我 && !敵の兵が分かるか(g, 軍) && !underMyBanner(g, g.player, 軍.faction);
  const 兵科の名 = { yari: "槍", yumi: "弓", teppo: "鉄砲", kiba: "騎馬" };
  const 兵科 = Object.entries(中.兵科).filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const 間 = relOf(g, g.player, 軍.faction).state;
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card" style={{ maxWidth: 520 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 8 }}>
          <span className="pill" style={{ background: 中.家.color || "#666" }}>{中.家.name}</span>
          <div className="mn" style={{ fontSize: 21 }}>
            {中.将ら[0] && !伏 ? `${中.将ら[0].name}の軍` : "軍"}
          </div>
          <span className="pill" style={{ background: "#6E6558" }}>{中.用}</span>
          {!我 && <span className="pill" style={{ background: "#4A6E8A" }}>{間}</span>}
        </div>

        {伏 ? (
          <div className="row"><span>総勢</span>
            <span className="v">まだ分からない（発てば分かる）</span></div>
        ) : (<>
        <div className="row"><span>総勢</span>
          <span className="v num" style={{ fontSize: 15 }}>{fmt(中.兵)} 人</span></div>
        <div className="row"><span>うち地の兵／直属</span>
          <span className="v num">{fmt(中.地)} 人 ／ {fmt(中.直)} 人</span></div>
        {兵科.length > 0 && (
          <div className="row"><span>兵科</span>
            <span className="v num">
              {兵科.map(([t, n]) => `${兵科の名[t] || t} ${fmt(n)}`).join("　")}
            </span></div>
        )}
        <div className="row"><span style={{ whiteSpace: "nowrap", marginRight: 12 }}>兵糧</span>
          <span className="v num" style={{ textAlign: "right", color: 中.糧月 < 2 ? "#B0483C" : undefined }}>
            {fmt(中.兵糧)} 石（道中{中.糧の間}分・囲めば{中.囲めば}）</span></div>
        </>)}
        <div className="row"><span>出どころ</span>
          <span className="v">{中.出どころ ? 中.出どころ.name : "—"}</span></div>
        <div className="row"><span style={{ whiteSpace: "nowrap", marginRight: 12 }}>{中.在陣 ? "在陣" : "行き先"}</span>
          <span className="v" style={{ textAlign: "right" }}>
            {中.在陣 ? 中.在陣.name
              : 中.行き先 ? `${中.行き先.name}（${(g.factions[中.行き先.faction] || {}).name}）`
              : 中.いま ? `${中.いま.name}の下` : "—"}
            {中.月 > 0 && <span style={{ color: U.dim, marginLeft: 6 }}>{十日刻みか(g)
              ? `${中.支度中 ? `支度中。${中.発つ}に発ち、` : ""}${軍.待つ ? "足を止めている" : 中.着}` : `およそ${中.月}ヶ月`}</span>}
          </span></div>
        {中.旗頭 && (
          <div className="row"><span>方面軍</span>
            <span className="v">{中.旗頭.name}の手勢</span></div>
        )}

        {!伏 && <div className="sec">率いる将　{中.将ら.length}名</div>}
        {!伏 && !中.将ら.length && (
          <div style={{ fontSize: 12, color: U.dim }}>将を連れていません（地の兵だけの軍です）。</div>
        )}
        {(伏 ? [] : 中.将ら).map((x) => (
          <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0",
            borderBottom: `1px solid ${U.line2}`, fontSize: 13, flexWrap: "wrap" }}>
            <span className="mn" style={{ fontSize: 15, width: 100 }}>{x.name}</span>
            <span style={{ color: U.dim, width: 60 }}>{我 ? rankName(x, g) : ""}</span>
            <span className="num" style={{ flex: 1, color: U.dim }}>
              {x.age}歳　統{x.lead} 武{x.valor} 知{x.wit} 政{x.gov}
            </span>
            <span className="num">直属 {fmt(x.retinue)}</span>
          </div>
        ))}

        {動く && (
          <>
            <div className="sec">下知</div>
            <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
              {城にいる軍か(軍)
                ? `${いまいる所(軍).文}で出陣の支度をしています。取りやめれば、兵も将も、積んだ兵糧も運び賃も戻ります。`
                : `いまは${いまいる所(軍).文}にいます。待つあいだに敵の軍がそこを通れば、行き合って野戦になります。`}
            </div>
            {連れ.length > 0 && (
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, marginBottom: 8 }}>
                <input type="checkbox" checked={共に} onChange={() => set共に((v) => !v)} />
                <span>同じ城へ向かう自家の軍（ほか{連れ.length}手・{fmt(連れ.reduce((t, a) => t + a.men, 0))}人）にも、同じ下知を出す</span>
              </label>
            )}
            <div className="g2">
              {城にいる軍か(軍) && <button className="btn" onClick={() => 命じる("取りやめる")}>支度を取りやめる</button>}
              {!城にいる軍か(軍) && !軍.帰陣 && (
                <button className="btn" disabled={!帰} onClick={() => 命じる("引き返す")}>
                  {帰 ? `${帰.c.name}へ引き返す` : "引き返す道が塞がれている"}</button>
              )}
              {!城にいる軍か(軍) && (軍.待つ
                ? <button className="btn" onClick={() => 命じる("進む")}>進む</button>
                : <button className="btn" onClick={() => 命じる("待つ")}>ここで待つ</button>)}
              <button className={`btn ${選ぶ ? "on" : ""}`} onClick={() => set選ぶ((v) => !v)}>行き先を変える</button>
            </div>
            {選ぶ && (先ら.length ? (
              <div style={{ marginTop: 8 }}>
                <select className="sel" style={{ width: "100%" }} value={選んだ先.c.id} onChange={(e) => set先(e.target.value)}>
                  {先ら.map(({ c, r }) => (
                    <option key={c.id} value={c.id}>
                      {`${c.faction === g.player ? "［味方］" : underMyBanner(g, g.player, c.faction) || atPeace(g, g.player, c.faction)
                        ? `［${relOf(g, g.player, c.faction).state}］` : "［敵］"}${c.name}（${g.factions[c.faction].name}）　${先の日付(g, 先の刻(r))}に着く`}
                    </option>
                  ))}
                </select>
                <button className="btn dark" style={{ width: "100%", marginTop: 8 }} onClick={() => 命じる("変える", 選んだ先.c.id)}>
                  {選んだ先.c.faction !== g.player && (underMyBanner(g, g.player, 選んだ先.c.faction) || atPeace(g, g.player, 選んだ先.c.faction))
                    ? `${選んだ先.c.name}へ援軍に向かわせる` : `${選んだ先.c.name}へ向かわせる`}</button>
              </div>
            ) : <div style={{ fontSize: 12, color: U.dim, marginTop: 8 }}>ここから行ける城がありません。</div>)}
          </>
        )}
        <div style={{ fontSize: 11.5, color: U.dim, marginTop: 10, lineHeight: 1.75 }}>
          {我
            ? (動く ? "城に着けば、攻めるか陣を張るかを問われます。" : "下知は城の帳から出します。城に着けば、攻めるか陣を張るかを問われます。")
            : `道を行く軍は物見に映ります。着く先と${十日刻みか(g) ? "着く日" : "着くまでの月数"}から、備えを立ててください。`}
        </div>
        <button className="btn" style={{ width: "100%", marginTop: 12 }} onClick={onClose}>閉じる</button>
      </div>
    </div>
  );
}

export function GeneralList({ g, onClose, onYakume, onOpenCastle }) {
  const gs = g.generals.filter((x) => x.faction === g.player);
  const [欄, set欄] = useState("武将");
  /* 名でさがす（GDD 6.4）。

     家中が百人を越えると、帳を繰るだけで目当ての者に辿り着けない。遊ぶ側の
     申し出は「武将一覧がわかりにくいので、検索できるようにしてほしい。完全一致
     でなくても、候補が出るようにしてほしい」であった。名の一部、城の名、国の名、
     役の名――どれに掠っても候補に残す。 */
  const [探, set探] = useState("");
  // 出征中の者は、出た城（本領か出陣元）で数える
  const 居城 = (x) => g.castles.find((c) => c.id === x.at) || (出征の元(g, x) || {}).城
    || g.castles.find((c) => c.id === x.本領) || null;
  const 城名 = (x) => (居城(x) || {}).name || "";
  const 国名 = (x) => (居城(x) || {}).kuni || "";
  /* 知行の在り処（GDD 6.4）。

     遊ぶ側の申し出は「それぞれの武将の知行について、どこに何石持っているのかを
     武将一覧でわかるようにしたい」であった。知行は本領の城の田から与える
     （core/rank.js fiefBurden）。一人の知行は本領の城一つにまとまっているので、
     本領の城と国、知行の高を並べる。居所（いま居る城）とは別である――城代として
     預かる城や、出陣した先は本領ではない。

     並べ方は三つ。家中の順・知行の多い順・本領の城ごと（城ごとに、石高と、
     家臣に配った知行の計を添える）。 */
  const [並べ, set並べ] = useState("家中");
  const 本領の城 = (x) => g.castles.find((c) => c.id === (x.本領 || x.at)) || null;
  const 掠る = (x) => {
    const q = 探.trim();
    if (!q) return true;
    const 郡 = 郡代の郡(g, x.id);
    const 本 = 本領の城(x);
    return [x.name, 城名(x), 国名(x), x.役 || "", rankName(x, g), 郡 ? `${郡.名}の郡代` : "",
      本 ? 本.name : "", 本 ? 本.kuni : ""]
      .some((t) => String(t).includes(q));
  };
  const 当たり = gs.filter(掠る);
  const 頭 = 組頭の帳(g);
  const 家の境 = 身分の境(g, { faction: g.player });
  /* 知行の札。身分・知行と本領・禄高・望む知行。望みに足りぬほど色が濃くなる
     （城の帳の人事と同じ色分け）。当主は知行ではなく御料を持つ。 */
  const 知行の札 = (x) => {
    if (x.lord) {
      const 御 = goryoOf(g, x.faction);
      return (
        <span style={{ color: U.dim }}>
          <span style={{ color: "#8A7A5A" }}>当主</span>{`　御料 ${fmt(御.total)}石`}
          （直轄 {fmt(御.direct)}石・余禄 {fmt(御.extra)}石）
        </span>
      );
    }
    const 本 = 本領の城(x);
    const have = fiefOf(x), want = fiefWanted(x, g);
    const r = have / Math.max(1, want);
    const 色 = r >= 0.75 ? U.dim : r >= 0.5 ? "#C89A3A" : "#B0483C";
    return (
      <span style={{ color: U.dim }}>
        <span style={{ color: "#8A7A5A" }}>{rankName(x, g)}</span>
        {"　知行 "}<b style={{ color: U.text }}>{fmt(have)}石</b>
        （本領 {本 ? `${本.name}・${本.kuni}` : "なし"}{本 && 本.faction !== g.player ? "。他家の手にある" : ""}）
        {`　禄高 ${fmt(stipendOf(g, x))}石`}
        <span style={{ color: 色 }}>{`　望む ${fmt(want)}石`}</span>
      </span>
    );
  };
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card">
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 12 }}>
          <div className="mn" style={{ fontSize: 21 }}>家中の帳</div>
          <div style={{ display: "flex", gap: 6 }}>
            {[["武将", "武将の帳"], ["組頭", "組頭の帳"], ["役", "役目の帳"]].map(([k, 札]) => (
              <button key={k} className={`btn sm ${欄 === k ? "on" : ""}`} onClick={() => set欄(k)}>
                {札}{k === "組頭" && 頭.length ? ` ${頭.length}` : ""}
              </button>
            ))}
          </div>
        </div>

        {欄 === "組頭" && (<>
          <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 8, lineHeight: 1.8 }}>
            五十人組ひとつに長がひとり。敵の駒を討ち取るたびに手柄が積まれます。
            名の知られた組は、兵を出すたびに先に呼ばれます。組が全滅すれば長も死にます。
            <br />徴募などで兵を補うときは、<b style={{ color: U.text }}>手柄の重い組から先に埋まります</b>。
            擦り減った古参を放っておかぬためです（二十人を割った組は赤字で出ます）。
            <br />勲功 {階の段.map((x) => `${x.要}＝${x.名}`).join("　")}
          </div>
          {!頭.length && (
            <div style={{ fontSize: 12.5, color: U.dim, padding: "18px 0", textAlign: "center" }}>
              まだ手柄を立てた者はいません。<br />
              合戦で敵の駒を討ち取れば、その組の長がここに載ります。
            </div>
          )}
          {頭.map((x) => (
            <div key={x.鍵} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0",
              borderBottom: `1px solid ${U.line2}`, fontSize: 13, flexWrap: "wrap" }}>
              <span className="mn" style={{ fontSize: 15, width: 92 }}>{x.名}</span>
              <span style={{ width: 62, color: x.階 === "物頭" ? "#C8A44A" : U.dim, fontWeight: x.階 === "物頭" ? 600 : 400 }}>{x.階}</span>
              <span className="num" style={{ flex: 1, color: U.dim }}>
                武功 {x.功}（討ち取った駒）　勲功 {x.功}
              </span>
              {/* 兵が二十を割った組は赤く出す。次の戦で消えれば長も死ぬ。 */}
              <span className="num" style={{ color: x.兵 < 20 ? "#B0483C" : U.dim }}>{fmt(x.兵)}人</span>
              <span style={{ color: U.text, textAlign: "right" }}>
                {x.属}
                <span style={{ color: U.dim, fontSize: 11, marginLeft: 4 }}>{x.種}</span>
              </span>
              <span style={{ color: U.dim, width: 76, textAlign: "right" }}>{x.所}</span>
            </div>
          ))}
          {頭.some((x) => x.階 === "物頭") && (
            <div style={{ fontSize: 11, color: "#8A6A34", marginTop: 8, lineHeight: 1.7 }}>
              物頭に届いた者は、武将に取り立てる資格を得ています。
            </div>
          )}
          <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>閉じる</button>
        </>)}

        {/* 役目の帳（GDD 6.4）。国主と旗頭は禄高で決まる身分ではなく、
            大名が任じる役である。誰に何を預けているかは一覧で見えねばならない。 */}
        {欄 === "役" && (<>
          <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 10, lineHeight: 1.8 }}>
            <b style={{ color: U.text }}>国主</b>は一国を預かる役。家老（いまの境は禄高{fmt(身分の境(g, { faction: g.player }).家老)}石）以上が就け、城を持つ国につき一人までです。
            その旗のもとに<b style={{ color: U.text }}>寄騎</b>が集まります。任じるのは城の「人事」から。
            <br /><b style={{ color: U.text }}>旗頭</b>は方面軍を率いる役。宿老（いまの境は禄高{fmt(身分の境(g, { faction: g.player }).宿老)}石）以上で、かつ国主を務める者から選びます。
            受け持ちは任じるときに決めず、<b style={{ color: U.text }}>国主を寄騎に取るたびに一国ずつ広がります</b>。
            置けるのは四国につき一人。柴田を北国へ、明智を丹波へ――これです。
            <br />寄騎も方面軍の兵も、大名の直臣のままです。いつでも解けます。
          </div>

          <div className="sec">旗頭（方面軍）　{旗頭たち(g, g.player).length}／{旗頭の枠(g, g.player)}名</div>
          {旗頭の枠(g, g.player) === 0 && (
            <div style={{ fontSize: 12, color: U.dim, marginBottom: 8 }}>
              まだ旗頭は置けません（四国を領してはじめて一人）。いま
              {new Set(g.castles.filter((c) => c.faction === g.player).map((c) => c.kuni)).size}国。
            </div>
          )}
          {旗頭たち(g, g.player).map((x) => (
            <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0",
              borderBottom: `1px solid ${U.line2}`, fontSize: 13, flexWrap: "wrap" }}>
              <span className="mn" style={{ fontSize: 15, width: 100 }}>{x.name}</span>
              <span style={{ flex: 1, color: U.text }}>{旗頭の受け持ち(g, x).join("・")}</span>
              <span className="num" style={{ color: U.dim }}>{旗頭の受け持ち(g, x).length}国</span>
              <button className="btn sm" disabled={!onYakume} onClick={() => onYakume && onYakume({ 解く: x.id })}>解く</button>
            </div>
          ))}
          {旗頭の枠(g, g.player) > 旗頭たち(g, g.player).length && (() => {
            /* 旗頭を任じるのは本拠の「人事」からである（GDD 6.4）。

               方面軍を立てるのは家の根本の差配であって、どこの城でも決められる
               ものではない。ここは帳面であるから、どこで定めるかだけを示す。 */
            const 本拠 = g.castles.find((c) => c.id === (g.factions[g.player] || {}).本拠);
            return (
              <div style={{ marginTop: 8, fontSize: 11.5, color: U.dim, lineHeight: 1.8 }}>
                旗頭を任じるのは<b style={{ color: U.text }}>本拠（{本拠 ? 本拠.name : "—"}）の「人事」</b>からです。
                方面を預けるのは家の根本の差配ですから、支城では決められません。
              </div>
            );
          })()}

          <div className="sec" style={{ marginTop: 14 }}>国主（一国）　{国主たち(g, g.player).filter((x) => x.役国).length}／{国主の枠(g, g.player)}名</div>
          {国主たち(g, g.player).filter((x) => x.役国).map((x) => (
            <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0",
              borderBottom: `1px solid ${U.line2}`, fontSize: 13, flexWrap: "wrap" }}>
              <span className="mn" style={{ fontSize: 15, width: 100 }}>{x.name}</span>
              <span style={{ width: 70, color: U.text }}>{x.役国}</span>
              <span className="num" style={{ flex: 1, color: U.dim }}>
                寄騎 {寄騎たち(g, x.id).length}名
                {寄騎たち(g, x.id).length ? `（${寄騎たち(g, x.id).map((y) => y.name).join("・")}）` : ""}
              </span>
              {国の旗頭(g, g.player, x.役国) && (
                <span style={{ fontSize: 11, color: "#4A6E8A" }}>
                  {国の旗頭(g, g.player, x.役国).name}の方面
                </span>
              )}
            </div>
          ))}
          {!国主たち(g, g.player).filter((x) => x.役国).length && (
            <div style={{ fontSize: 12, color: U.dim }}>
              まだ国主がいません。城の「人事」から任じてください。
            </div>
          )}
          <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>閉じる</button>
        </>)}

        {欄 === "武将" && (<>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <input value={探} onChange={(e) => set探(e.target.value)}
            placeholder="名でさがす（城・国・役でも当たります）"
            style={{ flex: 1, padding: "5px 8px", background: "transparent", color: U.text,
              border: `1px solid ${U.line2}`, fontSize: 13 }} />
          {探 && (
            <button className="btn sm" onClick={() => set探("")}>消す</button>
          )}
          <span className="num" style={{ color: U.dim, fontSize: 12 }}>
            {探 ? `${当たり.length}／${gs.length}名` : `${gs.length}名`}
          </span>
        </div>
        {探 && !当たり.length && (
          <div style={{ fontSize: 12.5, color: U.dim, padding: "18px 0", textAlign: "center" }}>
            「{探}」に当たる者はいません。
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11.5, color: U.dim }}>並べ方</span>
          {[["家中", "家中の順"], ["知行", "知行の多い順"], ["城", "本領の城ごと"]].map(([k, 札]) => (
            <button key={k} className={`btn sm ${並べ === k ? "on" : ""}`} onClick={() => set並べ(k)}>{札}</button>
          ))}
        </div>
        <div style={{ fontSize: 11, color: U.dim, marginBottom: 8, lineHeight: 1.7 }}>
          知行は<b style={{ color: U.text }}>本領の城</b>の田から与えられます（いま居る城とは別）。
          加増と減封は本領の城の「人事」から。
          この家の身分の境（禄高）は 侍大将 {fmt(家の境.侍大将)}石・家老 {fmt(家の境.家老)}石・宿老 {fmt(家の境.宿老)}石
          （家の大きさで動き、すでに就いた身分は据え置かれます）。
        </div>
        {(並べ === "城"
          ? (() => {
            /* 本領の城ごと。城の並びは国ごと、国の中は石高の高い順。当主は先頭に別に置く。 */
            const 群 = new Map();
            for (const x of 当たり) {
              const 本 = x.lord ? null : 本領の城(x);
              const k = x.lord ? "当主" : 本 ? 本.id : "なし";
              if (!群.has(k)) 群.set(k, { 本, 人: [] });
              群.get(k).人.push(x);
            }
            const 並 = [...群.entries()].sort(([ka, a], [kb, b]) =>
              (ka === "当主" ? -1 : kb === "当主" ? 1 : 0)
              || (!a.本 ? 1 : !b.本 ? -1 : 0)
              || (a.本 && b.本 ? String(a.本.kuni).localeCompare(String(b.本.kuni), "ja") || b.本.koku - a.本.koku : 0));
            return 並.map(([k, { 本, 人 }]) => ({
              鍵: k, 人: [...人].sort((a, b) => fiefOf(b) - fiefOf(a)),
              頭: k === "当主" ? null : 本 ? (
                <div className="sec" style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  {onOpenCastle && 本.faction === g.player
                    ? <button className="btn sm" title={`${本.name}の人事を開く`} onClick={() => onOpenCastle(本.id)}>{本.name}</button>
                    : <span>{本.name}</span>}
                  <span style={{ fontSize: 11.5, color: U.dim }}>
                    {本.kuni}　石高 {fmt(本.koku)}石のうち 家臣の知行 {fmt(fiefBurden(g, 本.id))}石
                    {本.faction !== g.player ? "（他家の手にある）" : ""}
                  </span>
                </div>
              ) : <div className="sec" style={{ marginTop: 10 }}>本領のない者</div>,
            }));
          })()
          : [{ 鍵: "全", 頭: null,
              人: 並べ === "知行" ? [...当たり].sort((a, b) => fiefOf(b) - fiefOf(a)) : 当たり }]
        ).map(({ 鍵, 頭, 人 }) => (<div key={鍵}>
        {頭}
        {人.map((x) => (
          <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: `1px solid ${U.line2}`, fontSize: 13, flexWrap: "wrap" }}>
            <span className="mn" style={{ fontSize: 15, width: 100 }}>
              {x.name}
              {isNameless(x) && <span style={{ color: "#9B9384", fontSize: 10, marginLeft: 2 }}>〔伝〕</span>}
              {is架空(x) && <span style={{ color: "#9B9384", fontSize: 10, marginLeft: 2 }}
                title="遊びの中で生まれた者。史実の人物ではありません">〔架空〕</span>}
            </span>
            <span className="num" style={{ color: U.dim, flex: 1 }}>{x.age}歳 統{x.lead} 武{x.valor} 知{x.wit} 政{x.gov} 忠{忠誠(x)}</span>
            {(() => {
              // 郡代の役（郡の導入の段階二）
              const 郡 = 郡代の郡(g, x.id);
              return 郡 ? <span style={{ fontSize: 11.5, color: "#4A7E5A" }}>{郡.名}の郡代</span> : null;
            })()}
            {(() => {
              /* 居所。出征中なら、どの城から出て、いまどこにいるかを示す。
                 押せばその城の人事が開く（褒賞も知行もそこで与えられる）。 */
              const 元 = x.at ? null : 出征の元(g, x);
              const 城 = 居城(x);
              const 札 = x.at ? 城名(x)
                : `出征中（${元 && 元.城 ? `${元.城.name}より` : "元の城なし"}`
                  + `${元 && 元.様 ? `・${元.様}` : ""}）`;
              return 城 && onOpenCastle
                ? <button className="btn sm" title={`${城.name}の人事を開く`}
                    onClick={() => onOpenCastle(城.id)}>{札}</button>
                : <span style={{ color: U.dim }}>{札}</span>;
            })()}
            <span className="num">直属 {fmt(x.retinue)}</span>
            <div className="num" style={{ width: "100%", fontSize: 11.5, marginTop: -2 }}>{知行の札(x)}</div>
          </div>
        ))}
        </div>))}
        {当たり.some((x) => is架空(x)) && (
          <div style={{ fontSize: 11, color: U.dim, marginTop: 6, lineHeight: 1.7 }}>
            〔架空〕… 遊びの中で生まれた者です。史実の人物ではありません。
          </div>
        )}
        {当たり.some((x) => isNameless(x)) && (
          <div style={{ fontSize: 11, color: U.dim, marginTop: 10, lineHeight: 1.7 }}>
            〔伝〕は名の伝わらぬ在地の長です。地名に「乙名」「按司」を添えた呼び名であり、実在の人名ではありません。
          </div>
        )}
        <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>閉じる</button>
        </>)}
      </div>
    </div>
  );
}


/* 郡の帳（郡の導入の段階一）。

   遊ぶ側の申し出は「郡の一覧はほしいです。郡代がいるかどうか（城主が兼ねている
   場合でもその城主の名前を記載）もわかるようにしたい」であった。郡ごとに、郡代か、
   いなければ兼ねている城主の名を書き、年貢の割を添える（郡の導入の段階二）。
   自家の郡は、ここからも郡代を任じられる（城の帳の「人事」→「郡代」と同じ下知）。

   国ごとに城を並べ、城の下にその郡を並べる。自家の郡と天下の郡とを切り替えられる。
   名でさがせば、郡・城・国・家・治める者の名のどれに掠っても、その城ごと残す。
   他家の城の内情（石高と城主）は、城の帳と同じく、見えている城のほかは伏せる。 */
export function 郡の帳({ g, onClose, onOpenCastle, onGundai }) {
  const [欄, set欄] = useState("自家");
  const [探, set探] = useState("");
  const q = 探.trim();
  const 自家の城 = g.castles.filter((c) => c.faction === g.player);
  const 数 = (cs) => cs.reduce((a, c) => a + 城の郡ら(c.id).length, 0);
  const 国ら = [], 国の位 = new Map();
  for (const c of 欄 === "自家" ? 自家の城 : g.castles) {
    const 家 = g.factions[c.faction] || {};
    const 見 = c.faction === g.player || canSee(g, c);
    const 郡 = 郡の石高ら(c).map((r) => ({ ...r, 治: 見 ? 郡の治め(g, c, r.郡) : null }));
    const 文 = [c.name, c.kuni, 家.name, ...郡.map((r) => r.郡.名), ...郡.map((r) => r.郡.幕末),
      ...郡.map((r) => r.治 && r.治.者 && r.治.者.name)];
    if (q && !文.some((t) => t && String(t).includes(q))) continue;
    if (!国の位.has(c.kuni)) { 国の位.set(c.kuni, 国ら.length); 国ら.push({ 国: c.kuni, 城ら: [] }); }
    国ら[国の位.get(c.kuni)].城ら.push({ c, 家, 見, 郡 });
  }
  const 自家の郡代 = 自家の城.reduce((a, c) => a + 城の郡ら(c.id).filter((x) => (g.郡代 || {})[x.id]).length, 0);
  const 当たりの郡 = 国ら.reduce((a, k) => a + k.城ら.reduce((b, r) => b + r.郡.length, 0), 0);
  /* 治める者の札は短く書く。郡代がいれば「郡代 某」、いなければ「城主某が兼ねる」。
     年貢の割を添える（郡代のいない郡は、どの郡も城主の政治で決まる同じ割になる）。 */
  const 治めの札 = (治) => !治 ? "？"
    : 治.役 === "郡代" ? `郡代 ${治.者.name}　×${治.割.toFixed(2)}`
    : !治.者 ? `将なし　×${治.割.toFixed(2)}`
    : `${治.役}${治.者.name}が兼ねる　×${治.割.toFixed(2)}`
      + (治.出陣中の郡代 ? `（郡代${治.出陣中の郡代.name}は出陣中）` : "")
      + (治.留守 ? `（留守${治.留守.name}）` : "");
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card">
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
          <div className="mn" style={{ fontSize: 21 }}>郡の帳</div>
          <div style={{ display: "flex", gap: 6 }}>
            {[["自家", `自家の郡 ${数(自家の城)}（郡代 ${自家の郡代}）`], ["天下", `天下の郡 ${数(g.castles)}`]].map(([k, 札]) => (
              <button key={k} className={`btn sm ${欄 === k ? "on" : ""}`} onClick={() => set欄(k)}>{札}</button>
            ))}
          </div>
        </div>
        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 8, lineHeight: 1.8 }}>
          郡は城に従います。城のある郡はその城に、城のない郡〔城外〕は同じ国でいちばん近い城に属し、
          城が落ちれば郡も移ります。<br />
          <b style={{ color: U.text }}>郡代</b>は、その城に属する者から一郡に一人を任じます（ここか、城の帳の「人事」→「郡代」から）。
          郡代を置いた郡の年貢（金と兵糧）は<b style={{ color: U.text }}>1.00〜1.10倍</b>（郡代の政治による）、
          置かない郡は城主が兼ねて<b style={{ color: U.text }}>0.90〜1.00倍</b>（城代しかいなければさらに一割減）です。
          各郡の「×」は年貢の割です。<br />
          郡の石高は、城の石高を、郡の幕末の石高（村高の和）の比で割り振った目安です。<br />
          郡の名は、分かる範囲で戦国のころの名にしています（江戸時代に改められた名は「のちの」と添えます）。
          分からないものは幕末の名のままです。
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <input value={探} onChange={(e) => set探(e.target.value)}
            placeholder="郡の名でさがす（幕末の郡名・城・国・家・人の名でも当たります）"
            style={{ flex: 1, padding: "5px 8px", background: "transparent", color: U.text,
              border: `1px solid ${U.line2}`, fontSize: 13 }} />
          {探 && <button className="btn sm" onClick={() => set探("")}>消す</button>}
          <span className="num" style={{ color: U.dim, fontSize: 12 }}>{当たりの郡}郡</span>
        </div>
        {!国ら.length && (
          <div style={{ fontSize: 12.5, color: U.dim, padding: "18px 0", textAlign: "center" }}>
            {q ? `「${q}」に当たる郡はありません。` : "城がありません。"}
          </div>
        )}
        {国ら.map((k) => (
          <div key={k.国}>
            <div className="sec" style={{ marginTop: 12 }}>
              {k.国}　{k.城ら.length}城・{k.城ら.reduce((a, r) => a + r.郡.length, 0)}郡
            </div>
            {k.城ら.map(({ c, 家, 見, 郡 }) => (
              <div key={c.id} style={{ padding: "6px 0", borderBottom: `1px solid ${U.line2}` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
                  <span className="dot" style={{ background: 家.color }} />
                  {/* 押せば城の人事が開く */}
                  {onOpenCastle && c.faction === g.player
                    ? <button className="btn sm" title={`${c.name}の人事を開く`}
                        onClick={() => onOpenCastle(c.id)}>{c.name}</button>
                    : <span className="mn" style={{ fontSize: 15 }}>{c.name}</span>}
                  {c.faction !== g.player && <span style={{ fontSize: 11.5, color: U.dim }}>{家.name}</span>}
                  <span className="num" style={{ color: U.dim, flex: 1, textAlign: "right" }}>
                    {見 ? `${fmt(c.koku)}石` : "？石"}
                  </span>
                </div>
                {!郡.length && (
                  <div style={{ fontSize: 11.5, color: U.dim, paddingLeft: 18, marginTop: 2 }}>
                    郡の拠り所がありません（城を最小の単位とします）。
                  </div>
                )}
                {郡.map(({ 郡: x, 石高, 治 }) => (
                  <div key={x.id} style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap",
                    paddingLeft: 18, fontSize: 12.5, marginTop: 3 }}>
                    <span style={{ minWidth: 112 }}>
                      {x.名}
                      {!x.在城 && <span style={{ color: "#8A6A34", fontSize: 10.5, marginLeft: 3 }}>〔城外〕</span>}
                      {/* 江戸時代に改められた名は、名の下に小さく添える。名の欄の幅で折り返し、
                          石高の欄の並びを崩さない */}
                      {x.幕末 && <span style={{ display: "block", maxWidth: 112, color: U.dim, fontSize: 10.5, lineHeight: 1.35 }}>
                        のちの{x.幕末}</span>}
                    </span>
                    <span className="num" style={{ color: U.dim, width: 84, textAlign: "right" }}>
                      {見 ? `約${fmt(石高)}石` : "？"}
                    </span>
                    <span style={{ color: 治 && 治.役 === "郡代" ? "#4A7E5A" : U.dim, flex: 1 }}>{治めの札(治)}</span>
                    {/* 自家の郡は、ここからも郡代を任じられる */}
                    {onGundai && c.faction === g.player && (() => {
                      const 代 = 治 && (治.役 === "郡代" ? 治.者 : 治.出陣中の郡代);
                      const 選べる = 郡代の候補(g, c).filter((y) => !代 || y.id !== 代.id);
                      if (!選べる.length) return null;
                      return (
                        <select className="sel" style={{ maxWidth: 170, fontSize: 12 }} value=""
                          onChange={(e) => e.target.value && onGundai(x.id, e.target.value)}>
                          <option value="">{代 ? "郡代を替える…" : "郡代を任じる…"}</option>
                          {選べる.map((y) => {
                            const 務め = 郡代の郡(g, y.id);
                            return (
                              <option key={y.id} value={y.id}>
                                {`${y.name}（政治${y.gov}・年貢×${郡代の割(y.gov).toFixed(2)}${務め ? `・いま${務め.名}の郡代` : ""}）`}
                              </option>
                            );
                          })}
                        </select>
                      );
                    })()}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
        <div style={{ fontSize: 10.5, color: U.dim, marginTop: 12, lineHeight: 1.7 }}>
          郡の拠り所：本田謙一・夏目宗幸・根元裕樹「幕末期近世村領域データ」v2.01
          （https://github.com/yaoyue00085856/Kyudaka_agrivillage、CC BY-SA 4.0
          https://creativecommons.org/licenses/by-sa/4.0/deed.ja、無保証）、
          同「幕末期近世村領域データの作成」GIS-理論と応用34巻1号。
          その元は国立歴史民俗博物館「旧高旧領取調帳データベース」と農林水産省「農業集落境界データ」です。
          幕末の郡を元に、郡の名・城への割り振り・石高の割・境の目安の線を改めたものです。
        </div>
        <button className="btn" style={{ width: "100%", marginTop: 14 }} onClick={onClose}>閉じる</button>
      </div>
    </div>
  );
}


/* 外交の申し入れ（GDD 12.1 / 12.2）。

   他家からの申し出は、こちらの諾否を経ずに成らない。
   これを塞いでいなかったころは、隣国を平らげた途端に神戸と北畠が勝手に臣従してきた。
   旗の下に入れるかどうかは、こちらの決めることである。 */
/* 臣従した家からの「攻めの願い」（GDD 12.2）。

   いまは新しく立たない。主家が遊ぶ側であるときの願いは取り下げた（遊ぶ側の
   申し出による。core/yurushi.js の書を見よ）。前の版の記録に願いが残っている
   ことがあるので、答える道だけは残してある。 */
/* もとの書き（願いが立っていたころの筋）。

   臣従は旗の下に完全に入ることであり、外交を主に預ける。その家が勝手に隣国へ
   攻めかかれば、主家の外交はたちまち破れる。だから許しを乞う。

   容認すれば、その家は自らその城を攻める（援軍を主家に求めることもできる）。
   却下すれば動かない。許しは城ごとで、その城を落とすまで有効である。

   戦略として、あえて臣従した家に攻めさせ、敵とのあいだに干渉地を作ることも
   できる。落とした城はその家の領となる。 */
export function 攻めの願い問い({ g, 願, onTake, onPass }) {
  const 臣 = g.factions[願.臣];
  const 城 = g.castles.find((c) => c.id === 願.castleId);
  if (!臣 || !城) return null;
  const 的 = g.factions[城.faction];
  const r = relOf(g, g.player, 城.faction);
  const 守 = 城.local + g.generals.filter((x) => x.at === 城.id && x.faction === 城.faction && !x.captive)
    .reduce((a, x) => a + x.retinue, 0);
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 6 }}>{臣.name}よりの願い</div>
        <div style={{ fontSize: 13.5, lineHeight: 1.9, marginBottom: 10 }}>
          <b className="mn">{城.name}</b>（{的 ? 的.name : ""}）を攻めたい、と申しております。
        </div>
        <div className="row"><span>その城の兵</span><span className="v num">{fmt(守)} 人</span></div>
        <div className="row"><span>石高</span><span className="v num">{fmt(Math.round(城.koku))} 石</span></div>
        <div className="row"><span>自家とその家の間柄</span>
          <span className="v">{r.state}（信用 {Math.round(r.trust)}）</span></div>
        <div style={{ fontSize: 11.5, color: U.dim, marginTop: 8, lineHeight: 1.8 }}>
          容認すれば、{臣.name}が自ら兵を出します。落とせばその城は{臣.name}の領となります。
          敵とのあいだに緩衝を置きたいときは、あえて攻めさせるのも一手です。<br />
          却下すれば動きません。許しは城ごとで、落とすまで続きます。
          {["同盟", "不可侵", "従属", "臣従"].includes(r.state) && (
            <><br /><span style={{ color: "#B0483C" }}>
              自家は{的 ? 的.name : "その家"}と{r.state}の間柄にあります。攻めさせれば、その約束は破れます。
            </span></>
          )}
        </div>
        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onPass}>却下する</button>
          <button className="btn dark" style={{ flex: 1 }} onClick={onTake}>容認する</button>
        </div>
      </div>
    </div>
  );
}

export function DiploOffer({ g, 申, onTake, onPass }) {
  const f = g.factions[申.fid];
  if (!f) return null;
  const r = relOf(g, g.player, 申.fid);
  const 石 = (fid) => g.castles.filter((c) => c.faction === fid).reduce((a, c) => a + c.koku, 0);
  const 我 = 石(g.player), 彼 = 石(申.fid);
  const 城 = g.castles.filter((c) => c.faction === 申.fid).length;
  const 説 = {
    親善: "誼を通じたいという。受ければ信用が上がる。ほかに縛りはない。",
    不可侵: "十二か月のあいだ、互いに攻めない。期限が切れれば元に戻る。",
    同盟: "二十四か月の同盟。互いに援軍を頼めるが、そのあいだ攻めることはできない。",
    従属する: "旗の下に入りたいという。毎月の実入りの四分の一を貢として納め、"
      + "求めれば兵を出す。こちらは、その家と隣り合う他家へ攻め入れるようになる。"
      + "そのかわり、この家を攻めることはできなくなる。",
    臣従する: "完全に旗の下へ入りたいという。城々の内政も軍も、こちらの差配となる"
      + "（ただし家中の者は、その家の城の間でしか動かせない――領地安堵である）。"
      + "実入りの四割が貢として入る。この家を攻めることはできなくなる。",
    従属させる: "こちらを従属させたいという。受ければ毎月の実入りの四分の一を納め、"
      + "求められれば兵を出すことになる。外交は主の外交に従う。",
    臣従させる: "こちらを旗の下に入れたいという。受ければ独立の望みを捨てることになる。",
  }[申.key] || "";
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 6 }}>{f.name}よりの申し入れ</div>
        <div style={{ fontSize: 15, marginBottom: 8 }}>
          <b className="mn" style={{ fontSize: 18 }}>{申.key}</b>
        </div>
        <div style={{ fontSize: 12.5, color: U.dim, lineHeight: 1.95, marginBottom: 10 }}>{説}</div>
        <div className="row"><span>いまの間柄</span><span className="v">{r.state}・信用{Math.round(r.trust)}</span></div>
        <div className="row"><span>石高</span>
          <span className="v">自家 {fmt(Math.round(我 / 10000))}万石 ／ {f.name} {fmt(Math.round(彼 / 10000))}万石（{城}城）</span></div>
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginTop: 8 }}>
          断っても戦にはなりませんが、信用はいくらか下がります。
        </div>
        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onPass}>断る</button>
          <button className="btn dark" style={{ flex: 1 }} onClick={onTake}>受ける</button>
        </div>
      </div>
    </div>
  );
}


/* 縁談（GDD 6.8）。他家から姫を迎えるかどうかを問う。
   受ければ婚姻同盟。期限は無く、その姫が世を去るまで続く。
   断れば信用がいくらか下がる。答えぬままにはできない。 */
export function MarriageOffer({ g, 談, onTake, onPass }) {
  const h = (g.hime || []).find((x) => x.id === 談.himeId);
  const f = g.factions[談.fid];
  if (!h || !f) return null;
  const r = relOf(g, g.player, 談.fid);
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 6 }}>縁談</div>
        <div style={{ fontSize: 13.5, lineHeight: 2, marginBottom: 10 }}>
          <b>{f.name}</b>より、<b className="mn" style={{ fontSize: 16 }}>{h.name}</b>
          （{姫の齢(g, h)}歳・外交{h.dip}・統率{h.lead}）を
          こちらへ輿入れさせたい、との申し入れがあった。
        </div>
        {h.伝 && <div style={{ fontSize: 12, color: U.dim, marginBottom: 8 }}>{h.伝}</div>}
        <div className="row"><span>いまの間柄</span><span className="v">{r.state}・信用{Math.round(r.trust)}</span></div>
        <div style={{ fontSize: 12, color: U.dim, lineHeight: 1.9, marginTop: 8 }}>
          受ければ<b style={{ color: U.text }}>同盟</b>となる。期限は無く、
          この縁は{h.name}が世を去るまで続く。<br />
          同盟のあいだ、この家を攻めることはできない。断れば信用が下がる。
        </div>
        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onPass}>断る</button>
          <button className="btn dark" style={{ flex: 1 }} onClick={onTake}>縁を結ぶ</button>
        </div>
      </div>
    </div>
  );
}


/* ------------------------------------------------------ 姫（GDD 6.8）

   大名家には姫がいる。武将としては数えず、戦場にも出ない。
   けれども、家と家を結ぶのは多く姫の縁である。

   この帳では姫の一覧と、三つの使い道を扱う。
     輿入れ … 他家へ嫁いで同盟を結ぶ。縁は姫の存命のあいだ続く
     使者   … 姫が使いに立てば、ただの使者より遙かに重い（三月戻らない）
     縁組   … 家臣に嫁がせる。婿は一門となり、家督にも連なる

   四つめの「家中の統率」は、姫が城にいるだけで効く。何も選ばなくてよい。 */
export function HimeList({ g, onClose, onEnvoy, onWed, onMarry }) {
  const [sel, setSel] = useState(null);            // 選んだ姫の id
  const [mode, setMode] = useState(null);          // "使者" | "輿入れ" | "縁組"
  const mine = (g.hime || []).filter((h) => h.faction === g.player && !h.死);
  const 嫁いだ = (g.hime || []).filter((h) => h.faction === g.player && !h.死
    && h.嫁 && h.嫁.種 === "婚姻");
  const h = sel ? (g.hime || []).find((x) => x.id === sel) : null;
  const 城名 = (cid) => (g.castles.find((c) => c.id === cid) || {}).name || "";
  const 枠 = 姫の枠(g.castles.filter((c) => c.faction === g.player).reduce((a, c) => a + c.koku, 0));
  const 金 = g.factions[g.player].gold;

  /* 縁を結ぶ相手は、近い家から並べる。
     遠国の家と縁を結ぶことはあっても、まず目に入るべきは隣国である。 */
  const 隔たり = useMemo(() => {
    const 自 = g.castles.filter((c) => c.faction === g.player);
    const 表 = {};
    for (const c of g.castles) {
      if (c.faction === g.player) continue;
      const d = Math.min(...自.map((m) => Math.hypot(m.x - c.x, m.y - c.y)));
      if (表[c.faction] == null || d < 表[c.faction]) 表[c.faction] = d;
    }
    return 表;
  }, [g]);
  const 近い順 = useMemo(() => Object.keys(g.factions)
    .filter((fid) => fid !== g.player && g.castles.some((c) => c.faction === fid))
    .sort((a, b) => (隔たり[a] ?? 9e9) - (隔たり[b] ?? 9e9)), [g, 隔たり]);

  const 相手家 = useMemo(() => {
    if (!h) return [];
    return 近い順.slice(0, 14)
      .map((fid) => ({ fid, r: relOf(g, g.player, fid), 可: 婚姻できるか(g, h, fid) }));
  }, [g, h, 近い順]);

  const 婿候補 = useMemo(() => {
    if (!h) return [];
    return g.generals.filter((x) => x.faction === g.player && 嫁がせられるか(g, h, x).ok)
      .sort((a, b) => (b.lead + b.valor + b.wit) - (a.lead + a.valor + a.wit)).slice(0, 20);
  }, [g, h]);

  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>姫</div>
        <div style={{ fontSize: 12, color: U.dim, lineHeight: 1.85, marginBottom: 10 }}>
          姫は武将ではありません。戦場には出ませんが、城にいるあいだはその城の
          守備隊の統率に映ります。家と家を結ぶのは多く姫の縁です。<br />
          家に置ける姫の数は石高によります（いまの限り {枠}人）。十五で世に出ます。
        </div>

        {!mine.length && <div style={{ fontSize: 13, color: U.dim, padding: "12px 0" }}>いま家に姫はいません。</div>}

        {mine.map((x) => {
          const 役 = 姫の役(g, x);
          const 齢 = 姫の齢(g, x);
          const 婿 = x.嫁 && x.嫁.種 === "家臣" ? g.generals.find((q) => q.id === x.嫁.先) : null;
          const 先 = x.嫁 && x.嫁.種 === "婚姻" ? g.factions[x.嫁.先] : null;
          const 使 = x.務め ? g.factions[x.務め.先] : null;
          return (
            <div key={x.id} style={{ padding: "8px 0", borderBottom: `1px solid ${U.line2}`,
              background: sel === x.id ? "rgba(0,0,0,.04)" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
                <span className="mn" style={{ fontSize: 16, minWidth: 92 }}>{x.name}
                  {x.架空 && <span style={{ color: "#9B9384", fontSize: 10, marginLeft: 2 }}
                    title="遊びの中で生まれた者。史実の人物ではありません">〔架空〕</span>}
                </span>
                <span className="num" style={{ color: U.dim, fontSize: 12.5 }}>
                  {齢}歳　外交{x.dip}　統率{x.lead}
                </span>
                <span style={{ fontSize: 12, color: U.dim, flex: 1, textAlign: "right" }}>
                  {役 === "在城" ? `${城名(x.at)}にあり`
                    : 役 === "縁組" ? `${婿 ? 婿.name : ""}の室（${城名(x.at)}）`
                    : 役 === "輿入れ" ? `${先 ? 先.name : ""}へ輿入れ`
                    : 役 === "使者" ? `${使 ? 使.name : ""}へ使者（${x.務め.迄.m}月まで）`
                    : "幼年"}
                </span>
              </div>
              {x.伝 && <div style={{ fontSize: 11, color: U.dim, marginTop: 2 }}>{x.伝}</div>}
              {使える姫(g, x) && (
                <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  {!x.嫁 && (
                    <button className="btn sm" onClick={() => { setSel(x.id); setMode("輿入れ"); }}>
                      輿入れ（婚姻同盟）
                    </button>
                  )}
                  <button className="btn sm" onClick={() => { setSel(x.id); setMode("使者"); }}>使者に立てる</button>
                  {!x.嫁 && (
                    <button className="btn sm" onClick={() => { setSel(x.id); setMode("縁組"); }}>家臣に嫁がせる</button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {嫁いだ.length > 0 && (
          <div style={{ fontSize: 11.5, color: U.dim, marginTop: 10, lineHeight: 1.8 }}>
            輿入れした姫の縁は、その姫が世を去るまで続きます。期限はありません。
          </div>
        )}

        {/* ------------------------------------------------ 相手を選ぶ */}
        {h && mode === "輿入れ" && (
          <div style={{ marginTop: 12 }}>
            <div className="sec">{h.name}を、どの家へ輿入れさせますか（支度 {fmt(婚儀の礼)}貫）</div>
            <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.8 }}>
              姫の外交が高いほど、冷たい家とも結べます（{h.name}の要る信用は
              並の家で {婚姻の要る信用(h, { state: "中立" })}、敵対する家で {婚姻の要る信用(h, { state: "敵対" })}）。
            </div>
            {相手家.map(({ fid, r, 可 }) => (
              <div key={fid} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0",
                borderBottom: `1px solid ${U.line2}`, fontSize: 12.5 }}>
                <span className="mn" style={{ fontSize: 14, flex: 1 }}>{g.factions[fid].name}</span>
                <span className="num" style={{ color: U.dim }}>{r.state}・信用{Math.round(r.trust)}</span>
                <button className="btn sm" disabled={!可.ok || 金 < 婚儀の礼}
                  title={可.why} onClick={() => { onWed(h.id, fid); setMode(null); setSel(null); }}>
                  {可.ok ? "結ぶ" : 可.why || "―"}
                </button>
              </div>
            ))}
            <button className="btn sm" style={{ width: "100%", marginTop: 8 }}
              onClick={() => { setMode(null); setSel(null); }}>やめる</button>
          </div>
        )}

        {h && mode === "使者" && (
          <div style={{ marginTop: 12 }}>
            <div className="sec">{h.name}を、どの家への使いに立てますか（支度 {fmt(使者の礼)}貫・三月）</div>
            {近い順.slice(0, 14).map((fid) => ({ fid, r: relOf(g, g.player, fid) }))
              .map(({ fid, r }) => (
                <div key={fid} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0",
                  borderBottom: `1px solid ${U.line2}`, fontSize: 12.5 }}>
                  <span className="mn" style={{ fontSize: 14, flex: 1 }}>{g.factions[fid].name}</span>
                  <span className="num" style={{ color: U.dim }}>{r.state}・信用{Math.round(r.trust)}</span>
                  <button className="btn sm" disabled={金 < 使者の礼}
                    onClick={() => { onEnvoy(h.id, fid); setMode(null); setSel(null); }}>立てる</button>
                </div>
              ))}
            <button className="btn sm" style={{ width: "100%", marginTop: 8 }}
              onClick={() => { setMode(null); setSel(null); }}>やめる</button>
          </div>
        )}

        {h && mode === "縁組" && (
          <div style={{ marginTop: 12 }}>
            <div className="sec">{h.name}を、どの家臣に嫁がせますか</div>
            <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.8 }}>
              婿は一門に列します。忠誠は九十二まで上がり、以後も七十を下りません。
              他家の誘いにも靡かず、家督の候補にも連なります。姫は婿の城に入ります。
            </div>
            {婿候補.map((x) => (
              <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0",
                borderBottom: `1px solid ${U.line2}`, fontSize: 12.5 }}>
                <span className="mn" style={{ fontSize: 14, minWidth: 84 }}>{x.name}</span>
                <span className="num" style={{ color: U.dim, flex: 1 }}>
                  {x.age}歳 統{x.lead} 武{x.valor} 知{x.wit} 忠{忠誠(x)}
                </span>
                <button className="btn sm"
                  onClick={() => { onMarry(h.id, x.id); setMode(null); setSel(null); }}>嫁がせる</button>
              </div>
            ))}
            {!婿候補.length && <div style={{ fontSize: 12, color: U.dim }}>嫁がせられる家臣がいません。</div>}
            <button className="btn sm" style={{ width: "100%", marginTop: 8 }}
              onClick={() => { setMode(null); setSel(null); }}>やめる</button>
          </div>
        )}

        <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>閉じる</button>
      </div>
    </div>
  );
}


export function GoalPanel({ g, onClose }) {
  const mine = g.castles.filter((c) => c.faction === g.player);
  const near = g.castles.filter((c) => c.faction !== g.player).map((r) => ({
    r, d: Math.min(...mine.map((m) => { const p = findPath(m.id, r.id); return p ? p.length : 99; })),
  })).sort((a, b) => a.d - b.d).slice(0, 4);
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 6 }}>攻略目標</div>
        <div style={{ fontSize: 12, color: U.dim, marginBottom: 12 }}>
          当面の目標は尾張・美濃の統一。史実の順序は強制されません。
        </div>
        {near.map(({ r, d }) => {
          const men = r.local + g.generals.filter((x) => x.at === r.id && x.faction === r.faction).reduce((a, x) => a + x.retinue, 0);
          return (
            <div key={r.id} className="row">
              <span><span className="mn" style={{ fontSize: 15 }}>{r.name}</span>
                <span className="pill" style={{ background: g.factions[r.faction].color, marginLeft: 7 }}>{g.factions[r.faction].name}</span></span>
              <span className="v" style={{ color: U.dim, fontSize: 12 }}>兵{fmt(men)}／城防{Math.round(r.def)}／街道{d - 1}区間</span>
            </div>
          );
        })}
        <button className="btn" style={{ width: "100%", marginTop: 16 }} onClick={onClose}>閉じる</button>
      </div>
    </div>
  );
}


export function CampaignPanel({ g, camp, onAct }) {
  const dest = g.castles.find((c) => c.id === camp.target);
  if (!dest) return null;
  const arm = (id) => g.armies.find((x) => x.id === id);
  const arrived = camp.arrived.map(arm).filter(Boolean);
  const late = camp.armies.filter((id) => !camp.arrived.includes(id)).map(arm).filter(Boolean);
  const men = arrived.reduce((a, x) => a + x.men, 0);
  const lateMen = late.reduce((a, x) => a + x.men, 0);
  const defGens = g.generals.filter((x) => x.at === dest.id && x.faction === dest.faction && !x.captive);
  const defMen = dest.local + defGens.reduce((a, x) => a + x.retinue, 0);
  const nameOf = (a) => {
    const gen = g.generals.find((x) => x.id === a.gens[0]);
    const home = g.castles.find((c) => c.id === a.from);
    return `${home ? home.name : "―"}の${gen ? gen.name : "手勢"}`;
  };
  const eta = (a) => {
    const m = marchMonths(a.path[0], camp.target);
    return m == null ? "?" : m;
  };
  return (
    <div className="modal">
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>{dest.name}攻め　軍議</div>
        <div style={{ fontSize: 12, color: U.dim, marginBottom: 10 }}>
          総大将 {camp.leaderName}（{(g.castles.find((c) => c.id === camp.from) || {}).name}）
          ／ {camp.y}年{camp.m}月に発向 ／ {十日刻みか(g) ? `待った間 ${間の書き(g, camp.waited)}` : `待った月 ${camp.waited}`}
        </div>

        <div className="sec">着陣した軍</div>
        {arrived.map((a) => (
          <div className="row" key={a.id}>
            <span>{nameOf(a)}</span>
            <span className="v">{fmt(a.men)}人／兵糧{Math.round((a.food / Math.max(1, a.men * 0.09)) * 30)}日</span>
          </div>
        ))}
        <div className="row" style={{ fontWeight: 600 }}><span>着陣の合計</span><span className="v">{fmt(men)}人</span></div>

        <div className="sec">まだ着かぬ軍（寄騎）</div>
        {late.length === 0 && <div style={{ fontSize: 12, color: U.dim }}>遅参はない。全軍がそろっている。</div>}
        {late.map((a) => (
          <div className="row" key={a.id}>
            <span>{nameOf(a)}</span>
            <span className="v" style={{ color: "#B0483C" }}>{fmt(a.men)}人／{十日刻みか(g)
              ? `${支度中か(a) ? "支度中。" : ""}${先の日付(g, 着くまでの刻み(g, a))}に着く` : `あと約${eta(a)}か月`}</span>
          </div>
        ))}

        <div className="sec">城方</div>
        <div className="row"><span>{dest.name}（{g.factions[dest.faction].name}）</span>
          <span className="v">{canSee(g, dest) ? `${fmt(defMen)}人／城防${Math.round(dest.def)}` : "内情不明"}</span></div>

        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.7, margin: "12px 0" }}>
          待てば{fmt(lateMen)}人が加わるが、城方は{十日刻みか(g) ? "日ごとに" : "毎月"}備えを固め、こちらは兵糧を減らす。
          先に攻めかかれば数は劣るが、備えの薄いうちに当たれる。決めるのは総大将である。
          {!g.風雲 && <><br />城方の倍以上で寄せ、城の下に城方の援軍もいなければ、城方は打って出ずに籠る。野戦は起きず、そのまま囲みに入る。</>}
        </div>
        <div className="g3">
          <button className="btn dark" onClick={() => onAct(camp, "攻")} disabled={!arrived.length}>
            {late.length ? "待たずに攻めかかる" : "攻めかかる"}
          </button>
          <button className="btn" onClick={() => onAct(camp, "待")} disabled={!late.length}>遅参を待つ</button>
          <button className="btn" onClick={() => onAct(camp, "退")}>兵を退く</button>
        </div>
      </div>
    </div>
  );
}


/* 城に籠る兵の数。城の兵（地域家臣団）に、城にいる将の手勢を足す。全国マップの城の印に添える数・城の札の「兵数」と同じ数え方。
   囲みの札・攻め寄せる先の一覧・号令の城の一覧は、もとは城の兵だけを出していた（葛尾城なら、千二百五十人の城が百二十人と出た） */
const 城方の数 = 見せる城兵;                       // core/kakomi.js。支度のさなかで、まだ城を出ていない軍も数える

/* 荷の段(城, 寄せ手) … 自らの囲みに、小荷駄の段を添える（ui/Konida.jsx。キャンペーンだけ） */
export function SiegePanel({ g, sg, onChoose, 荷の段 = null }) {
  const [gate, setGate] = useState(false);
  const [kits, setKits] = useState({});
  const c = g.castles.find((x) => x.id === sg.castleId);
  const a = g.armies.find((x) => x.id === sg.armyId);
  if (!c || !a) return null;
  const mine = a.faction === g.player;
  const gateOK = a.men >= 540;
  /* 囲みに並ぶ加勢と、城を押す比（core/kakomi.js。キャンペーンだけ）。采配の寄せ手は、この比が三.五倍以上のときに攻めかかる */
  const 加勢 = 囲みの加勢ら(g, c), 比 = 城を押す比(g, [a, ...加勢], 城の兵(g, c)), 押せる = 数で押せるか(比, !!c.出城);
  /* 同じ城への強攻は、前の強攻から三十日をあける（core/toki.js。キャンペーンだけ） */
  const 次 = 次の強攻の日(g, sg), いま来る = 押せる && 囲みの刻み(g, sg) >= 1 && !次;
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card">
        <div className="mn" style={{ fontSize: 21, marginBottom: 10 }}>{c.name}　包囲中（{囲みの長さ(g, sg)}）</div>
        <div className="row"><span>攻め手（{g.factions[a.faction].name}）</span><span className="v">{fmt(a.men)}人／兵糧 {fmt(a.food)}石</span></div>
        {加勢.map((x) => <div className="row" key={x.id}><span>加勢（{g.factions[x.faction].name}）</span><span className="v">{fmt(x.men)}人／兵糧 {fmt(x.food)}石</span></div>)}
        <div className="row"><span>守り手（{g.factions[c.faction].name}）</span><span className="v">{fmt(城方の数(g, c))}人／兵糧 {fmt(c.food)}石</span></div>
        {!g.風雲 && <div className="row"><span>攻め手の押す力</span><span className="v" style={押せる && !mine ? { color: "#B0483C" } : undefined}>
          守り手の{(比 * (c.出城 ? 0.8 : 1)).toFixed(1)}倍<span style={{ color: U.dim, fontSize: 11 }}>　将の器量{c.出城 ? "と出城" : ""}込み</span></span></div>}
        <div className="row"><span>城防／民忠／耐久</span><span className="v">{Math.round(c.def)} / {Math.round(c.min)} / {fmt(c.hp)}</span></div>
        <div className="row"><span>包囲率</span><span className="v">{sg.enc == null ? "―" : `${sg.enc}%`}
          {sg.enc != null && sg.enc < 75 ? <span style={{ color: U.dim, fontSize: 11 }}>　後詰が入り得る</span> : null}</span></div>
        <div className="row"><span>城の井戸</span><span className="v">{Math.round(c.well == null ? 100 : c.well)} / 100</span></div>
        {/* 出城（core/demaru.js）と付城（core/tsukejiro.js） */}
        {c.出城 && <div className="row"><span>出城</span><span className="v">大手の前に構える</span></div>}
        {((sg.付城 || 0) > 0 || (sg.付城普請 || 0) > 0) && (
          <div className="row"><span>付城</span><span className="v">{sg.付城 || 0}／{付城の限り}
            {(sg.付城普請 || 0) > 0 ? <span style={{ color: U.dim, fontSize: 11 }}>　普請 {Math.round(sg.付城普請)}／{付城の普請高}</span> : null}</span></div>
        )}
        {(sg.落橋 || c.落橋) && <div className="row"><span>城の前の橋</span><span className="v">
          {c.落橋 ? `落ちたまま（城防をあと${橋の残り(c)}上げれば架け直す）` : "落としてある"}</span></div>}
        <div style={{ fontSize: 12, color: U.dim, margin: "12px 0" }}>
          強攻を選ぶと、城とその周辺の図へ移ります。城防に応じて曲輪が二重から四重になり、
          門の前には虎口が構えています。門を破って曲輪を進み、本丸を押さえれば落城です。
          {十日刻みか(g) && mine ? "同じ城への強攻は、三十日に一度までです。" : ""}
        </div>
        {mine ? (
          <>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5, marginBottom: 10, lineHeight: 1.6 }}>
              <input type="checkbox" checked={gate && gateOK} disabled={!gateOK} onChange={() => setGate((v) => !v)} />
              <span>
                <b>城門攻撃隊を編成する</b>（槍・攻撃兵300以上が必要。現有 {fmt(a.men)}人{gateOK ? "" : "／不足"}）<br />
                <span style={{ color: U.dim }}>
                  門を破れば城防の効きが3割落ち、守り手の損害が25%増える。代わりに門へ取り付いた300人のうち4分の1が失われる。
                </span>
              </span>
            </label>
            <div className="sec">攻城の道具（強攻のときに使う）</div>
            <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.6 }}>
              槍組の一部を割いて担がせる。効くのは<b>門を破る速さ</b>と<b>城内からの被害</b>だけで、野戦の働きは変わらない。
            </div>
            {(a.gens || []).map((gid) => {
              const gg = g.generals.find((x) => x.id === gid);
              if (!gg) return null;
              const cur = (kits && kits[gid]) || "なし";
              return (
                <div key={gid} style={{ marginBottom: 6 }}>
                  <div className="mn" style={{ fontSize: 12.5 }}>{gg.name}</div>
                  <div className="g4" style={{ marginTop: 3 }}>
                    {Object.keys(SIEGE_KIT).map((k) => (
                      <button key={k} className={`btn sm ${cur === k ? "on" : ""}`}
                        onClick={() => setKits((v) => ({ ...v, [gid]: k }))}>{k}</button>
                    ))}
                  </div>
                </div>
              );
            })}
            <div style={{ fontSize: 11, color: U.dim, marginBottom: 8 }}>
              {Object.entries(SIEGE_KIT).filter(([k]) => k !== "なし").map(([k, v]) => `${k}：${v.note}`).join("　")}
            </div>
            {/* 付城を築く（core/tsukejiro.js）。その月も兵糧攻めは続く */}
            {(() => {
              const 可 = 付城を築けるか(g, sg, a);
              return (sg.付城 || 0) < 付城の限り ? (
                <div style={{ fontSize: 11.5, color: U.dim, margin: "4px 0 8px", lineHeight: 1.7 }}>
                  <b style={{ color: U.text }}>付城</b>　{sg.付城 || 0}／{付城の限り}　普請 {Math.round(sg.付城普請 || 0)}／{付城の普請高}
                  （一度に{fmt(付城の手間(g, a))}貫・{付城の進み(g, a)}進む）<br />
                  城の前に柵と井楼の砦を築く。ひとつにつき包囲率が十二上がり、城の兵糧の減りが速まる
                  （包囲率が七十五を超えれば後詰は城へ入れない）。強攻の盤では、寄せ手は付城から寄せる。
                  {!可.ok && 可.why ? <span style={{ color: "#B0483C" }}>　{可.why}</span> : null}
                </div>
              ) : null;
            })()}
            {荷の段 && 荷の段(c, a)}
            <div className="g2">
              <button className="btn" onClick={() => onChoose("兵糧攻め")}>兵糧攻め</button>
              <button className="btn" disabled={(sg.付城 || 0) >= 付城の限り || !付城を築けるか(g, sg, a).ok}
                onClick={() => onChoose("付城")}>付城を築く</button>
              <button className="btn" disabled={!!次} onClick={() => onChoose("強攻", gate && gateOK, kits)}>{次 ? `強攻（次は${次}から）` : "強攻"}</button>
              <button className="btn" onClick={() => onChoose("撤退")}>撤退</button>
            </div>
          </>
        ) : (
          <>
            {!sg.落橋 && !c.落橋 && 落とせる橋(c.id) && (
              <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
                寄せ手の通り道に、川の橋が架かっている。落としておけば、寄せ手は浅瀬かほかの橋へ回り、
                {落とせる橋(c.id).損 >= 40 ? `およそ${Math.round(落とせる橋(c.id).損 / 10) * 10}歩の遠回りになる` : "わずかに遠回りになる"}
                （寄せ手は夜のうちに仮橋を架け直すことがある）。
                落とした橋は戦のあとも落ちたままで、城防を上げ直すまで架からない（討って出るときもこちらの足が鈍る）。
                <button className="btn sm" style={{ marginLeft: 6 }} onClick={() => onChoose("落橋")}>橋を落とす</button>
              </div>
            )}
            {!g.風雲 && (
              <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 8, lineHeight: 1.7 }}>
                寄せ手が攻めかかってくるのは、押す力が三.五倍以上のときで、着いた次の回から、三十日に一度まで。
                {押せる ? <b style={{ color: "#B0483C" }}>{いま来る ? "この回に攻めかかってくる。" : `${攻めかかる日(g, sg)}に攻めかかってくる。`}</b>
                  : "いまは三.五倍に届かず、囲んで兵糧が尽きるのを待っている。"}
              </div>
            )}
            <div className="g2">
              <button className="btn" onClick={() => onChoose("防衛", false, false)}>籠城して待つ</button>
              <button className="btn" onClick={() => onChoose("防衛", false, true)}>討って出る</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


// 捕らえた武将の処遇を問う（GDD 12.3）
export function CaptiveDialog({ g, gen, onDone }) {
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState(false);
  const loy = 忠誠(gen);
  const from = g.factions[gen.captive ? gen.captive.from : gen.faction];
  /* 旧主との縁。一門であれば、忠誠がいくら下がっていても降らぬ。
     ここを見ずに persuadeResult だけで判じていたため、
     旧主と血を分けた者まで降ってしまっていた（GDD 12.3）。 */
  const 縁 = canRecruit(gen, g.generals.find((x) => x.faction === (gen.captive ? gen.captive.from : gen.faction)
    && x.lord && !x.captive) || null);
  return (
    <div className="modal">
      <div className="card">
        <div className="mn" style={{ fontSize: 19 }}>{gen.name}を捕らえた</div>
        <div style={{ fontSize: 12.5, color: U.dim, marginTop: 6, lineHeight: 1.8 }}>
          {from ? from.name : "旧主"}の家臣。{gen.age}歳／統率{gen.lead}／武勇{gen.valor}／知略{gen.wit}／政務{gen.gov}<br />
          旧主への忠誠 <b>{loy}</b>
          {failed && <span style={{ color: "#B0483C" }}>　── 降ることを拒んだ</span>}
        </div>
        {!tried && (
          <div style={{ fontSize: 11.5, color: U.dim, margin: "8px 0", lineHeight: 1.7 }}>
            {縁.ok ? "忠誠40以下なら降る。41から70は運による。71以上は決して降らぬ。"
              : 縁.why}
          </div>
        )}
        <div className="g2" style={{ marginTop: 10 }}>
          {!tried && (
            <button className="btn dark" disabled={!縁.ok} title={縁.ok ? "" : 縁.why} onClick={() => {
              if (縁.ok && persuadeResult(gen)) onDone("登用");
              else { setTried(true); setFailed(true); }
            }}>登用する</button>
          )}
          <button className="btn" onClick={() => onDone("逃す")}>逃す</button>
          <button className="btn" onClick={() => onDone("斬首")}>斬首する</button>
          <button className="btn" onClick={() => onDone("捕虜")}>捕虜とする</button>
        </div>
      </div>
    </div>
  );
}

export function PromotionDialog({ promo, onDone }) {
  const [pick, setPick] = useState(promo.candidates[0]);
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 460 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 8 }}>正式武将への昇進</div>
        <div style={{ fontSize: 13, lineHeight: 1.8, marginBottom: 14 }}>
          <span className="mn" style={{ fontSize: 17 }}>{promo.oldName}</span> が戦功を挙げた。<br />
          <span style={{ color: U.dim }}>{promo.feat}</span><br />
          {promo.lordName}より偏諱「<span className="mn" style={{ fontSize: 19 }}>{promo.henki}</span>」の一字を与え、諱を定める。
        </div>
        <div className="g2">
          {promo.candidates.map((n) => (
            <button key={n} className={`btn mn ${pick === n ? "on" : ""}`} style={{ fontSize: 17 }} onClick={() => setPick(n)}>{n}</button>
          ))}
        </div>
        <button className="btn dark" style={{ width: "100%", marginTop: 14 }} onClick={() => onDone(pick)}>{pick} と名乗らせる</button>
      </div>
    </div>
  );
}


/* 在陣の軍を、次の城へ差し向ける（GDD 6.4）。

   落とした城に留まっている軍である。城の兵とは別物で、この城を与えられた
   わけでもない。連れてきた兵をそのまま次へ向ける。

   出陣とは違い、兵も将も既に揃っている。決めるのは行き先だけである。
   兵糧は在陣のあいだに細っているので、それを添えて示す。 */
/* 篩 … 行き先を絞る（無ければこれまでどおり。風雲モードの家老は、主人公の城から攻められる城に限る。ui/MapScreen.jsx） */
export function 攻め寄せる問い({ g, armyId, onClose, onGo, 篩 = null }) {
  const a = (g.armies || []).find((x) => x.id === armyId);
  const 陣 = a && g.castles.find((x) => x.id === a.在陣);
  const 行き先 = useMemo(() => {
    if (!陣) return [];
    return g.castles
      .filter((x) => x.id !== 陣.id && (!篩 || 篩(x)) && 軍の道(g, g.player, 陣.id, x.id))
      .map((x) => { const 道 = 軍の道(g, g.player, 陣.id, x.id) || []; return { c: x, 道, 月: marchMonthsOf(道, g.player) }; })
      .filter((x) => x.月 <= 8)
      .sort((p, q) => p.月 - q.月);
  }, [g, 陣 && 陣.id, 篩]);
  const [to, setTo] = useState(null);
  const [aid, setAid] = useState({});
  const 将ら = a ? (a.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter(Boolean) : [];
  /* 在陣から次を攻めるときも、他の城から兵を催せる（GDD 7.3）。
     陣触れの届く先は、この軍の総大将の身分による。 */
  const 総大将 = 総大将を定める(g, 将ら);
  const offers = (a && 陣 && to) ? reinforceOffers(g, 陣.id, to, 総大将) : [];
  useEffect(() => { setAid({}); }, [to]);
  if (!a || !陣) return null;
  const 先 = 行き先.find((x) => x.c.id === to);
  const 援軍で向かう = !!先 && 先.c.faction !== g.player
    && (underMyBanner(g, g.player, 先.c.faction) || atPeace(g, g.player, 先.c.faction));
  const 日 = Math.round((a.food / Math.max(1, a.men * 0.09)) * 30);
  const 要る = 先 ? Math.round(a.men * 0.09 * (先.月 + 1)) : 0;
  const 選んだ寄騎 = offers.filter((o) => aid[o.castleId] && !o.reason && o.men > 0);
  const 寄騎の兵 = 選んだ寄騎.reduce((t, o) => t + o.men, 0);
  const 運び = 選んだ寄騎.reduce((t, o) => t + (o.賃 || 0), 0);
  const 手元 = g.factions[g.player].gold;
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 520 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>攻め寄せる　{陣.name}の在陣</div>
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 10 }}>
          {陣.name}に在陣している軍を、そのまま次の城へ向けます。兵も将も既に揃っているので、
          決めるのは行き先だけです。<br />
          総勢 <b style={{ color: U.text }}>{fmt(a.men)}人</b>（{将ら.map((x) => x.name).join("・") || "将なし"}）／
          兵糧 <b style={{ color: 日 < 45 ? "#B0483C" : U.text }}>{fmt(Math.round(a.food))}石</b>（残り約{日}日分）
        </div>
        <div className="sec">行き先</div>
        <div style={{ maxHeight: 280, overflow: "auto" }}>
          {行き先.length === 0 && (
            <div style={{ fontSize: 12.5, color: U.dim, padding: "14px 0" }}>
              ここから街道で行ける城がありません。
            </div>
          )}
          {行き先.map(({ c: x, 月, 道 }) => {
            const 味方 = underMyBanner(g, g.player, x.faction);
            // 約束のある他家の城へ向かうのは援軍である（ui/MapScreen.jsx 攻め寄せる）。敵の城と見分けられるようにする
            const 間 = x.faction !== g.player && (味方 || atPeace(g, g.player, x.faction)) ? relOf(g, g.player, x.faction).state : null;
            return (
              <label key={x.id} style={{ display: "flex", gap: 8, alignItems: "center",
                padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${U.line2}` }}>
                <input type="radio" checked={to === x.id} onChange={() => setTo(x.id)} />
                <span className="mn" style={{ fontSize: 15, width: 108 }}>{x.name}</span>
                <span className="pill" style={{ background: g.factions[x.faction].color }}>
                  {g.factions[x.faction].name}</span>
                <span className="num" style={{ color: U.dim, flex: 1, textAlign: "right" }}>
                  {(味方 || 間) && 援けの要る城か(g, x) ? <b style={{ color: "#B0483C" }}>【急】</b> : null}
                  {十日刻みか(g) ? `${出す見込み(g, 道, g.player).着く}に着く` : `約${月}か月`}／城兵 {fmt(城方の数(g, x))}{間 ? `（${間}）` : 味方 ? "（味方）" : ""}
                </span>
              </label>
            );
          })}
        </div>
        {援軍で向かう && (
          <div style={{ fontSize: 12, color: U.dim, marginTop: 8, lineHeight: 1.75 }}>
            {先.c.name}は{g.factions[先.c.faction].name}の城です。攻めではなく、<b style={{ color: U.text }}>援軍</b>として向かいます。
            攻め取るつもりなら、先に外交で手切れをしてください。
          </div>
        )}
        {先 && (
          <div className="row" style={{ marginTop: 8, color: a.food < 要る ? "#B0483C" : undefined }}>
            <span>道中に要る兵糧</span>
            <span className="v">{fmt(要る)} 石（手持ち {fmt(Math.round(a.food))} 石）</span>
          </div>
        )}

        {/* 寄騎（GDD 7.3）。在陣から次を攻めるときも、他の城から兵を催せる。
            届く先は総大将の役による（城主は隣り合う城、国主は一国と隣国、旗頭は方面、当主は天下。core/rank.js 陣触れの届き）。 */}
        {先 && (
          <>
            <div className="sec">加勢を催す</div>
            <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
              {総大将
                ? <>総大将 <b style={{ color: U.text }}>{総大将.name}</b>（{rankName(総大将, g)}）──
                  陣触れの届く先は<b style={{ color: U.text }}>{陣触れの届き(総大将, g)}</b>。</>
                : "総大将がいません。"}
              呼んだ兵は{先.c.name}で合流します。
            </div>
            {offers.length === 0 && (
              <div style={{ fontSize: 12, color: U.dim }}>催せる城がありません。</div>
            )}
            <div style={{ maxHeight: 180, overflow: "auto" }}>
              {offers.map((o) => (
                <label key={o.castleId} style={{ display: "flex", gap: 8, alignItems: "flex-start",
                  padding: "4px 0", fontSize: 12.5 }}>
                  <input type="checkbox" disabled={!!o.reason} checked={!!aid[o.castleId]}
                    onChange={() => setAid((p) => ({ ...p, [o.castleId]: !p[o.castleId] }))} />
                  <span>
                    <span className="mn" style={{ fontSize: 14 }}>{o.name}</span>
                    <span className="pill" style={{ background: g.factions[o.faction].color, marginLeft: 6 }}>{o.kind}</span>
                    <span style={{ color: U.dim, marginLeft: 6 }}>
                      {o.reason ? o.reason
                        : `約${fmt(o.men)}人／${着きの書き(g, o)}／運び賃 ${fmt(o.賃)}貫`}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {選んだ寄騎.length > 0 && (
              <div className="row" style={{ color: 運び > 手元 ? "#B0483C" : undefined }}>
                <span>寄騎</span>
                <span className="v">{fmt(寄騎の兵)} 人／運び賃 {fmt(運び)} 貫（手元 {fmt(手元)} 貫）</span>
              </div>
            )}
          </>
        )}

        <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>取りやめ</button>
          <button className="btn dark" style={{ flex: 2 }} disabled={!先 || 運び > 手元}
            onClick={() => onGo(armyId, to, 選んだ寄騎)}>
            {先 ? `${先.c.name}へ${援軍で向かう ? "援軍に向かう" : "攻め寄せる"}${選んだ寄騎.length ? `（寄騎${fmt(寄騎の兵)}人）` : ""}` : "行き先を選ぶ"}
          </button>
        </div>
        {運び > 手元 && (
          <div style={{ color: "#B0483C", fontSize: 12, marginTop: 7 }}>
            運び賃が足りない。遠国の寄騎を減らすか、金を蓄えねばならぬ。
          </div>
        )}
      </div>
    </div>
  );
}

/* 落とした城を誰に委ねるか（GDD 6.4）。

   在陣は城を得たことではない。城主を据え、所属の将を置いてはじめて、その城で
   内政ができる。置いた将は軍を離れてその城を本領とし、連れていた直属もともに
   移るので、軍はそのぶん痩せる。取るか進むかの判断がここに出る。

   空けたままにもできる。軍は痩せぬが、将のいない城は守備隊の統率が四十に
   落ちるので、旧主に奪い返されることがある。 */
export function 城を委ねる問い({ g, 待ち, onDone, onSkip }) {
  const c = g.castles.find((x) => x.id === 待ち.castleId);
  const a = (g.armies || []).find((x) => x.id === 待ち.armyId);
  const 将ら = a ? (a.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter(Boolean) : [];
  const [城主, set城主] = useState(null);
  const [所属, set所属] = useState([]);
  const [兵, set兵] = useState(a ? Math.round((a.local || 0) * 0.4) : 0);
  // 旗頭が落とした城なら、その寄騎とするか直轄とするかを選ぶ（既定は寄騎）
  const [寄騎にする, set寄騎にする] = useState(true);
  /* 郡代（郡の導入の段階二）。遊ぶ側の申し出は「城を取ったときにも郡代を任命できる
     ようにしてほしい」であった。城主を決めたうえで、郡ごとに一人を選ぶ（城主・当主・
     国主・旗頭・ほかの城を預かる者は選べない）。選んだ将はこの城に残る。 */
  const [郡代, set郡代] = useState({});
  if (!c || !a) return null;
  const 郡ら = 城の郡ら(c.id);
  const 郡代になれる将 = 将ら.filter((x) => x.id !== 城主 && !x.lord && !x.captive && x.faction === c.faction
    && x.役 !== "国主" && x.役 !== "旗頭" && !g.castles.some((o) => o.lordId === x.id));
  const 選んだ郡代 = 城主 ? Object.fromEntries(Object.entries(郡代)
    .filter(([, v]) => 郡代になれる将.some((x) => x.id === v))) : {};
  const 郡代を選ぶ = (郡id, genId) => set郡代((p) => {
    const n = { ...p };
    for (const k of Object.keys(n)) if (n[k] === genId) delete n[k];     // 一人一郡
    if (genId) n[郡id] = genId; else delete n[郡id];
    return n;
  });
  const 置く = [...new Set([...所属, ...(城主 ? [城主] : []), ...Object.values(選んだ郡代)])];
  const 残る将 = 将ら.filter((x) => !置く.includes(x.id));
  const 移る直属 = 将ら.filter((x) => 置く.includes(x.id)).reduce((t, x) => t + x.retinue, 0);
  const 守り = minGarrison(c);
  const 城の兵 = c.local + 兵 + 移る直属;
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 520 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 6 }}>{c.name}を誰に委ねるか</div>
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 10 }}>
          軍はこの城に<b style={{ color: U.text }}>在陣</b>しています。在陣は城を与えられたことではないので、
          このままでは内政ができません。城主を据え、所属の将を置けば、その城は家のものとして動きだします。
          <br />置いた将は軍を離れ、<b style={{ color: U.text }}>この城を本領</b>とします（連れていた直属もともに移ります）。
          <br />空けたままにもできますが、将のいない城は守りが薄く、旧主に奪い返されることがあります。
        </div>

        <div className="sec">城主に据える</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
          <button className={`btn sm ${城主 === null ? "on" : ""}`} onClick={() => set城主(null)}>据えない</button>
          {将ら.map((x) => (
            <button key={x.id} className={`btn sm ${城主 === x.id ? "on" : ""}`}
              onClick={() => set城主(x.id)}>
              {x.name}<span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>{rankName(x, g)}</span>
            </button>
          ))}
        </div>

        {将ら.length > 1 && (<>
          <div className="sec">ほかにこの城へ残す将</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
            {将ら.filter((x) => x.id !== 城主).map((x) => (
              <button key={x.id} className={`btn sm ${所属.includes(x.id) ? "on" : ""}`}
                onClick={() => set所属((p) => (p.includes(x.id) ? p.filter((y) => y !== x.id) : [...p, x.id]))}>
                {x.name}<span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>直属{fmt(x.retinue)}</span>
              </button>
            ))}
          </div>
        </>)}

        {城主 && 郡ら.length > 0 && 郡代になれる将.length > 0 && (<>
          <div className="sec">郡代に据える</div>
          <div style={{ fontSize: 11, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
            郡ごとに一人。選んだ将はこの城に残ります。郡代を置いた郡は年貢が1.00〜1.10倍（政治による）、
            置かない郡は城主が兼ねます。あとから城の帳の「人事」→「郡代」でも任じられます。
          </div>
          {郡ら.map((x) => (
            <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 5, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12.5, minWidth: 100 }}>
                {x.名}{!x.在城 && <span style={{ color: "#8A6A34", fontSize: 10.5, marginLeft: 2 }}>〔城外〕</span>}
              </span>
              <button className={`btn sm ${!選んだ郡代[x.id] ? "on" : ""}`} onClick={() => 郡代を選ぶ(x.id, null)}>据えない</button>
              {郡代になれる将.map((y) => (
                <button key={y.id} className={`btn sm ${選んだ郡代[x.id] === y.id ? "on" : ""}`}
                  onClick={() => 郡代を選ぶ(x.id, y.id)}>
                  {y.name}<span style={{ color: U.dim, fontSize: 10, marginLeft: 3 }}>政{y.gov}</span>
                </button>
              ))}
            </div>
          ))}
        </>)}

        <div className="sec">城へ残す地の兵</div>
        <input type="range" min={0} max={Math.max(0, a.local || 0)} value={兵} style={{ width: "100%" }}
          onChange={(e) => set兵(Number(e.target.value))} />
        <div className="row"><span>残す兵</span>
          <span className="v">{fmt(兵)} 人／軍の地の兵 {fmt(a.local || 0)} 人</span></div>

        <div className="row"><span>この城の兵</span>
          <span className="v" style={{ color: 城の兵 < 守り ? "#B0483C" : undefined }}>
            {fmt(城の兵)} 人（守るに要る目安 {fmt(守り)} 人）</span></div>
        <div className="row"><span>先へ進める軍</span>
          <span className="v">{残る将.length}名／兵 {fmt(Math.max(0, (a.local || 0) - 兵)
            + 残る将.reduce((t, x) => t + x.retinue, 0))} 人</span></div>
        {!城主 && (
          <div style={{ fontSize: 11.5, color: "#B0483C", marginTop: 6, lineHeight: 1.7 }}>
            城主を据えねば、この城では内政ができません（守備隊の統率も四十のままです）。
          </div>
        )}
        {/* 当主をここに据えるのは、本拠を移すということである（GDD 6.4）。

            采配は当主を選ばない（委ねる差配）。大名が自ら城を移るのは国替えで
            あって、下知によるものだからである。遊ぶ側が自ら選んだときだけ、
            何が起きるかを添えて通す。 */}
        {城主 && (() => {
          const 主 = 将ら.find((x) => x.id === 城主);
          if (!主 || !主.lord) return null;
          return (
            <div style={{ fontSize: 11.5, color: "#B0483C", marginTop: 6, lineHeight: 1.7 }}>
              {主.name}は<b>当主</b>です。据えれば<b>ここが本拠</b>となり、陣触れもこの城から出ます。
              敵地の際に当主を置けば、奪い返されたときに当主もろとも失います。
            </div>
          );
        })()}
        {城主 && (() => {
          const 主 = 将ら.find((x) => x.id === 城主);
          if (!主 || 主.lord || (主.役 !== "国主" && 主.役 !== "旗頭")) return null;
          return (
            <div style={{ fontSize: 11.5, color: "#C89A3A", marginTop: 6, lineHeight: 1.7 }}>
              {主.name}は<b>{主.役}</b>です。城は預かれますが、根は{主.役 === "国主" ? "預かる国" : "方面"}に置いたままにします
              （根が動けば役が解け、寄騎も離れるためです）。
            </div>
          );
        })()}

        {/* 旗頭が落とした城は、その旗頭の寄騎とするか、大名の直轄とするかを選ぶ
            （GDD 6.4）。寄騎とすればその城の政務は旗頭が差配し、方面が育つ。
            直轄とすれば大名が自ら見る。干渉地の置きどころを決める手である。 */}
        {城主 && a.旗頭 && (() => {
          const 旗 = g.generals.find((x) => x.id === a.旗頭 && x.役 === "旗頭" && !x.captive);
          if (!旗) return null;
          return (
            <div style={{ marginTop: 10, borderTop: `1px solid ${U.line2}`, paddingTop: 8 }}>
              <div className="sec">この城の差配</div>
              <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
                {旗.name}が方面の兵で落とした城です。{旗.name}の寄騎とすれば、以後の政務は
                {旗.name}が差配します（大名の下知は要りません）。直轄とすれば大名が自ら見ます。
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button className={`btn sm ${寄騎にする ? "on" : ""}`} style={{ flex: 1 }}
                  onClick={() => set寄騎にする(true)}>{旗.name}の寄騎とする</button>
                <button className={`btn sm ${寄騎にする ? "" : "on"}`} style={{ flex: 1 }}
                  onClick={() => set寄騎にする(false)}>大名の直轄とする</button>
              </div>
            </div>
          );
        })()}
        <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onSkip}>空けたまま進む</button>
          <button className="btn dark" style={{ flex: 2 }}
            onClick={() => onDone({ 城主, 所属, 兵, 寄親: 寄騎にする && a.旗頭 ? a.旗頭 : null, 郡代: 選んだ郡代 })}>
            {城主 ? `${(将ら.find((x) => x.id === 城主) || {}).name}に委ねる` : "この差配で決める"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* 陣形の見取り図つき選択。50人組の実配置がそのまま図になる（GDD 8.4） */
export function FormationDiagram({ form, color, size }) {
  const slots = layoutSlots(form, 12);
  const xs = slots.map((s) => s.x), ys = slots.map((s) => s.y);
  const x0 = Math.min(...xs) - 8, x1 = Math.max(...xs) + 8;
  const y0 = Math.min(...ys) - 8, y1 = Math.max(...ys) + 8;
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} width={size} height={size * 0.62}
      preserveAspectRatio="xMidYMid meet" style={{ display: "block" }}>
      {slots.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={7} fill={color} opacity={0.85} />)}
    </svg>
  );
}

export function FormationPicker({ corps, onPick }) {
  return (
    <div style={{ width: "100%" }}>
      <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, margin: "2px 0 5px" }}>陣形</div>
      <div className="g3">
        {FORMATIONS.map((f) => (
          <button key={f} className={`btn sm ${corps.formation === f ? "on" : ""}`} title={FORM_NOTE[f]}
            style={{ padding: "5px 3px", lineHeight: 1.2 }} onClick={() => onPick(f)}>
            <FormationDiagram form={f} color={corps.color} size={54} />
            <span style={{ fontSize: 11.5 }}>{f}</span>
          </button>
        ))}
      </div>
      <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.6, marginTop: 5 }}>{FORM_NOTE[corps.formation]}</div>
    </div>
  );
}


/* ============================================================ 天下（GDD 12.5）

   惣無事令と号令の画面。engine（core/sobuji.js・core/gourei.js）は既に測れる形で
   揃っているので、ここは見せて選ばせるだけにする。 */

/* 一　惣無事令を発する。天下人だけが開ける。 */
export function 惣無事令の帳({ g, onSend, onClose }) {
  const 位 = courtRank(g, g.player);
  const 問 = 問われる家(g, g.player).filter((f) => g.castles.some((c) => c.faction === f));
  const 石 = {};
  for (const c of g.castles) 石[c.faction] = (石[c.faction] || 0) + c.koku;
  /* 見込みは、発したときの応諾（MapScreen の onSend → core/sobuji.js 応諾を決める）と
     同じ式で読む。遠さ（互いの城のいちばん近い隔たり）も入れる。

     もとは遠さを入れず、しかも「見込み五割以上の家の数」を「応じそうな家」としていた。
     応諾は見込みの割で籤を引くので、五割をわずかに超える家が並ぶと、帳では
     「およそ七十三家」と出て、発すれば三十二家しか従わない――ということが起きた。
     いまは見込みの和（従う家の数の当て）を出す。 */
  const 我城 = g.castles.filter((c) => c.faction === g.player);
  const 隔 = (f) => {
    const b = g.castles.filter((c) => c.faction === f);
    if (!我城.length || !b.length) return null;
    let d = Infinity;
    for (const x of 我城) for (const y of b) d = Math.min(d, Math.hypot(x.x - y.x, x.y - y.y));
    return d;
  };
  const 見込 = 問.map((f) => ({ f, 目: 応じる目(g, g.player, f, { 石, 隔たり: 隔(f) }) }))
    .sort((a, b) => b.目 - a.目);
  const 応 = Math.round(見込.reduce((a, x) => a + x.目, 0));
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 520 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>惣無事令</div>
        <div style={{ fontSize: 12.5, lineHeight: 1.95, marginBottom: 10 }}>
          天下の諸大名に私戦の停止を命じます。従う者は<b>臣従</b>して旗の下に入り、
          拒む者は<b style={{ color: "#B0483C" }}>朝敵</b>となります。<br />
          既に臣従している家は問いません。<b>敵対も中立も同盟も従属も、あらためて
          問い直します</b>――秀吉は既にあった間柄を一度ご破算にして、
          「秀吉に従うか否か」に組み替えました。
        </div>
        <div className="row"><span>いまの位</span>
          <span className="v mn">{位 ? 位.key : "なし"}</span></div>
        <div className="row"><span>問う家</span><span className="v num">{問.length} 家</span></div>
        <div className="row"><span>応じそうな家</span>
          <span className="v num">およそ {応} 家</span></div>
        <div style={{ fontSize: 11.5, color: U.dim, margin: "8px 0", lineHeight: 1.8 }}>
          応じるか否かは、力の差・誼・いまの間柄・当主の器量・遠さで決まります。
          誼を積んでおけば応じやすく、遠国の家は応じにくい。
        </div>
        {(() => {
          /* 触れの届かぬ家（GDD 12.5）。蝦夷と琉球、そして誼の無い有力な家。
             「問うたのに何も起こらない」と見えぬよう、訳とともに並べる。 */
          const 外 = 問わぬ家ら(g, g.player);
          if (!外.length) return null;
          return (
            <div style={{ fontSize: 11.5, color: U.dim, margin: "6px 0 8px",
              borderTop: `1px solid ${U.line2}`, paddingTop: 6, lineHeight: 1.8 }}>
              <b style={{ color: "#8A6A2A" }}>触れの及ばぬ家（{外.length}家）</b><br />
              {外.slice(0, 8).map((x) => (
                <div key={x.f}>
                  {(g.factions[x.f] || {}).name}　<span style={{ color: U.dim }}>{x.訳}</span>
                </div>
              ))}
              {外.length > 8 && <div>ほか {外.length - 8} 家</div>}
            </div>
          );
        })()}
        <div style={{ maxHeight: 200, overflow: "auto", borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
          {見込.slice(0, 24).map(({ f, 目 }) => (
            <div key={f} className="row" style={{ fontSize: 12 }}>
              <span>{(g.factions[f] || {}).name}</span>
              <span className="v" style={{ color: 目 >= 0.5 ? "#3E7A3A" : "#B0483C" }}>
                {目 >= 0.75 ? "従うだろう" : 目 >= 0.5 ? "おそらく従う" : 目 >= 0.3 ? "拒みそう" : "拒むだろう"}
              </span>
            </div>
          ))}
          {見込.length > 24 && (
            <div style={{ fontSize: 11, color: U.dim, paddingTop: 4 }}>ほか {見込.length - 24} 家</div>
          )}
        </div>
        <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>今は発しない</button>
          {/* 問う家が一つも無ければ発しない。天下を定めた後に「0家が従い0家が拒んだ」
              という空の令が戦国記に残っていた。 */}
          <button className="btn dark" style={{ flex: 2 }} disabled={!位 || !位.号令 || !問.length}
            onClick={onSend}>{問.length ? "惣無事令を発する" : "問うべき家がない"}</button>
        </div>
      </div>
    </div>
  );
}

/* 二　惣無事令に応じるか、拒むか。遊ぶ側が問われたとき。 */
export function 惣無事令の問い({ g, 問, onObey, onRefuse }) {
  const 主 = g.factions[問.主];
  if (!主) return null;
  const 位 = courtRank(g, 問.主);
  const 石 = (f) => g.castles.filter((c) => c.faction === f).reduce((a, c) => a + c.koku, 0);
  const 我 = 石(g.player), 彼 = 石(問.主);
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 500 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>
          {主.name}が惣無事令を発した
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.9, marginBottom: 10 }}>
          私戦を停め、旗の下に入るよう命じています。
        </div>
        <div className="row"><span>{主.name}の位</span>
          <span className="v mn">{位 ? 位.key : "—"}</span></div>
        <div className="row"><span>石高の差</span>
          <span className="v num">{(彼 / Math.max(1, 我)).toFixed(1)} 倍
            （{Math.round(彼 / 10000)}万石 対 {Math.round(我 / 10000)}万石）</span></div>
        <div style={{ margin: "12px 0", padding: "10px 12px", background: "rgba(74,110,138,0.08)",
          borderLeft: "3px solid #4A6E8A", fontSize: 12, lineHeight: 1.95 }}>
          <b>従えば</b>　{主.name}に<b>臣従</b>します。他家を攻めるには主家の許しが要り、
          号令があれば兵を出さねばなりません。そのかわり、攻められにくくなります。
        </div>
        <div style={{ margin: "12px 0", padding: "10px 12px", background: "rgba(176,72,60,0.08)",
          borderLeft: "3px solid #B0483C", fontSize: 12, lineHeight: 1.95 }}>
          <b style={{ color: "#B0483C" }}>拒めば</b>　<b>朝敵</b>となります。以後、諸家は約束を
          破る咎めなく当家へ兵を出せます。同盟も不可侵も、当家に対しては効きません。<br />
          ただし家中は乱れません。従わぬと決めたことは家臣とも談じたのですから、
          むしろ結束は固まります。
        </div>
        <div style={{ display: "flex", gap: 9 }}>
          <button className="btn" style={{ flex: 1, borderColor: "#B0483C", color: "#B0483C" }}
            onClick={onRefuse}>拒む（朝敵となる）</button>
          <button className="btn dark" style={{ flex: 1 }} onClick={onObey}>従う（臣従する）</button>
        </div>
      </div>
    </div>
  );
}

/* 三　号令を発する。的を選び、参陣の顔ぶれを見せてから発する。 */
/* ==========================================================================
   号令の帳（GDD 12.5）

   一つの家へ、最大三つの城を同時に攻めさせる。城を選び、その城へ向かう手を
   選び、また次の城を選ぶ――という順で決めていく。手は一度きりで、同じ国主を
   二つの城へ向けることはできない。
   ========================================================================== */
export const 号令の口 = 3;                     // 一度に攻められる城の数

export function 号令の帳({ g, onSend, onClose }) {
  const 顔 = useMemo(() => 参陣の顔ぶれ(g, g.player), [g]);
  const 出る = useMemo(() => 顔.filter((x) => x.出られる && x.兵 > 0), [顔]);
  const 出ぬ = 顔.filter((x) => !x.出られる || x.兵 <= 0);
  /* 攻める家をまず決める（一度の号令で相手は一家）。 */
  const 敵家ら = useMemo(() => {
    const m = {};
    for (const c of g.castles) {
      if (c.faction === g.player || 旗の下か(g, g.player, c.faction)) continue;
      if ((g.号令 || []).some((x) => x.的 === c.id)) continue;
      m[c.faction] = (m[c.faction] || 0) + 1;
    }
    return Object.keys(m).map((f) => ({ f, 城数: m[f] })).sort((a, b) => b.城数 - a.城数);
  }, [g]);
  const [敵, set敵] = useState(敵家ら[0] ? 敵家ら[0].f : null);
  /* 組（城と、その城へ向かう手）。段は「城を選ぶ → 手を選ぶ」の繰り返し。 */
  const [組, set組] = useState([]);              // [{ 城: id, 手ら: [key] }]
  const [段, set段] = useState("城");             // "城" か "手"
  const 使った手 = new Set(組.flatMap((x) => x.手ら));
  const 選べる城 = useMemo(() => (敵 ? g.castles
    .filter((c) => c.faction === 敵)
    .filter((c) => !(g.号令 || []).some((x) => x.的 === c.id))
    .filter((c) => !組.some((x) => x.城 === c.id))
    .map((c) => ({ c, 近: (軍の道(g, g.player, (出る[0] || {}).発つ城
      || (g.castles.find((x) => x.faction === g.player) || {}).id, c.id) || []).length }))
    .filter((x) => x.近 > 0)
    .sort((a, b) => a.近 - b.近)
    .slice(0, 30) : []), [g, 敵, 組.length, 出る.length]);
  const 手の名 = (x) => `${x.種別}：${x.将名}（${x.国ら.join("・") || "自家"}）`;
  const 手の鍵 = (x) => `${x.種別}:${x.将}`;
  /* いま手を選んでいる城。手を一つ選んだ途端に枠が消えては、二つめの手が選べない
     （＝「この手立てで決める」の釦ごと消えていた）。段が「手」であるあいだは出す。 */
  const 今の城 = 段 === "手" && 組.length ? 組[組.length - 1].城 : null;
  const 城名 = (id) => (g.castles.find((c) => c.id === id) || {}).name || "";

  const 城を選ぶ = (id) => { set組((前) => [...前, { 城: id, 手ら: [] }]); set段("手"); };
  const 手を選ぶ = (key) => set組((前) => {
    const 次 = 前.slice();
    const 末 = { ...次[次.length - 1] };
    末.手ら = 末.手ら.includes(key) ? 末.手ら.filter((k) => k !== key) : [...末.手ら, key];
    次[次.length - 1] = 末;
    return 次;
  });
  const 組を畳む = () => { if (組[組.length - 1] && 組[組.length - 1].手ら.length) set段("城"); };
  const 戻す = () => { set組((前) => 前.slice(0, -1)); set段("城"); };

  const 揃った = 組.filter((x) => x.手ら.length > 0);
  const 総勢 = (x) => x.手ら.reduce((a, k) => a + ((出る.find((y) => 手の鍵(y) === k) || {}).兵 || 0), 0);
  const 残り口 = 号令の口 - 組.length;
  const 出せる = 揃った.length > 0 && (g.号令 || []).length + 揃った.length <= 号令の限り;

  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 580 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>号令</div>
        <div style={{ fontSize: 12.5, lineHeight: 1.95, marginBottom: 8 }}>
          一つの家へ、<b>最大{号令の口}つの城</b>を同時に攻めさせます。
          城を選び、その城へ向かう手（旗頭・国主・臣従大名）を選ぶ――これを繰り返します。
          同じ手を二つの城へ向けることはできません。<br />
          <b>国主のいない国は参陣しません。</b>
        </div>
        <div className="row"><span>いま発している号令</span>
          <span className="v num">{(g.号令 || []).length} 筋／{号令の限り} 筋まで</span></div>
        <div className="row"><span>参陣できる手</span>
          <span className="v num">{出る.length} 手・{fmt(出る.reduce((a, x) => a + x.兵, 0))} 人</span></div>

        <div className="sec">攻める家</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {敵家ら.slice(0, 12).map(({ f, 城数 }) => (
            <button key={f} className={`btn sm ${敵 === f ? "on" : ""}`}
              onClick={() => { set敵(f); set組([]); set段("城"); }}>
              {(g.factions[f] || {}).name}<span style={{ color: U.dim }}>（{城数}城）</span>
            </button>
          ))}
          {!敵家ら.length && <div style={{ fontSize: 12, color: U.dim }}>攻められる家がありません。</div>}
        </div>

        {/* 決めた組 */}
        {組.length > 0 && (
          <>
            <div className="sec">決めた手立て</div>
            {組.map((x, i) => (
              <div key={i} className="row" style={{ fontSize: 12.5, alignItems: "flex-start" }}>
                <span><b>{i + 1}．{城名(x.城)}</b>
                  <span style={{ color: U.dim, marginLeft: 6 }}>
                    {x.手ら.length ? x.手ら.map((k) => (出る.find((y) => 手の鍵(y) === k) || {}).将名).join("・") : "手を選ぶ"}
                  </span>
                </span>
                <span className="v num">{x.手ら.length ? `${fmt(総勢(x))} 人` : ""}</span>
              </div>
            ))}
          </>
        )}

        {/* 段：城を選ぶ */}
        {敵 && 段 === "城" && 残り口 > 0 && (
          <>
            <div className="sec">{組.length ? `${組.length + 1}つめの城を選ぶ（あと${残り口}つまで）` : "攻める城を選ぶ"}</div>
            <div style={{ maxHeight: 170, overflow: "auto" }}>
              {選べる城.map(({ c, 近 }) => (
                <div key={c.id} onClick={() => 城を選ぶ(c.id)}
                  style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer",
                    padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${U.line2}` }}>
                  <span className="mn" style={{ fontSize: 15, width: 118 }}>{c.name}</span>
                  <span style={{ color: U.dim }}>{c.kuni}</span>
                  <span className="num" style={{ color: U.dim, marginLeft: "auto" }}>
                    城兵 {fmt(城方の数(g, c))}／道のり {近}</span>
                </div>
              ))}
              {!選べる城.length && (
                <div style={{ fontSize: 12, color: U.dim, padding: "10px 0" }}>寄せられる城がありません。</div>
              )}
            </div>
          </>
        )}

        {/* 段：手を選ぶ */}
        {段 === "手" && 今の城 !== null && (
          <>
            <div className="sec">{城名(組[組.length - 1].城)}へ向かう手を選ぶ</div>
            <div style={{ maxHeight: 190, overflow: "auto" }}>
              {出る.map((x) => {
                const k = 手の鍵(x);
                const 済 = 使った手.has(k) && !組[組.length - 1].手ら.includes(k);
                return (
                  <label key={k} style={{ display: "flex", gap: 8, alignItems: "center",
                    padding: "4px 0", fontSize: 12.5, borderBottom: `1px solid ${U.line2}`,
                    opacity: 済 ? 0.4 : 1 }}>
                    <input type="checkbox" disabled={済}
                      checked={組[組.length - 1].手ら.includes(k)}
                      onChange={() => 手を選ぶ(k)} />
                    <span>{手の名(x)}</span>
                    <span className="v num" style={{ marginLeft: "auto" }}>{fmt(x.兵)} 人</span>
                  </label>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn sm" onClick={戻す}>この城をやめる</button>
              <button className="btn sm pri" disabled={!組[組.length - 1].手ら.length}
                onClick={組を畳む}>この手立てで決める</button>
            </div>
          </>
        )}

        {出ぬ.length > 0 && (
          <div style={{ fontSize: 11.5, color: U.dim, marginTop: 8, lineHeight: 1.7 }}>
            出られぬ手：{出ぬ.slice(0, 4).map((x) => `${x.将名 || x.国ら.join("・")}（${x.訳 || "兵がない"}）`).join("、")}
            {出ぬ.length > 4 ? ` ほか${出ぬ.length - 4}手` : ""}
          </div>
        )}

        <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>取りやめる</button>
          <button className="btn dark" style={{ flex: 2 }} disabled={!出せる}
            onClick={() => onSend(揃った.map((x) => ({
              的: x.城,
              手ら: x.手ら.map((k) => 出る.find((y) => 手の鍵(y) === k)).filter(Boolean),
            })))}>
            {揃った.length ? `${揃った.length}筋の号令を発する（${fmt(揃った.reduce((a, x) => a + 総勢(x), 0))}人）`
              : "城と手を選ぶ"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   天下分け目の帳（GDD 12.6）

   挑む相手を選び、野を選ぶ。出す兵は選べない――留守居を除いた全軍が出る。
   ここで決められるのは「誰へ挑むか」と、器量くらべに勝ったときの「どの野か」
   だけである。
   ========================================================================== */
export function 天下分け目の帳({ g, onSend, onClose }) {
  const 的ら = useMemo(() => 挑める家ら(g, g.player), [g]);
  const [的, set的] = useState(的ら[0] || null);
  const [野, set野] = useState(分け目の野[0].id);
  const 我が兵 = useMemo(() => 分け目の兵(g, g.player), [g]);
  const 我が隊 = useMemo(() => 分け目の備えを組む(g, g.player).length, [g]);
  const 彼が兵 = useMemo(() => (的 ? 分け目の兵(g, 的) : 0), [g, 的]);
  const 選ぶ側 = 的 ? 野を選ぶ側(g, g.player, 的) : null;
  const 待 = 的 ? Math.max(集結の月数(g, g.player), 集結の月数(g, 的)) : 0;
  const 器 = (f) => 器量くらべ(g, f);
  const 選べる = 選ぶ側 === g.player;
  const 見 = 分け目の野.find((f) => f.id === 野) || 分け目の野[0];
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 580 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>天下分け目</div>
        <div style={{ fontSize: 12.5, lineHeight: 1.95, marginBottom: 8 }}>
          肩を並べる家へ、全軍を挙げて一戦を挑みます。<b>出す兵は選べません。</b>
          直轄・従属・臣従のすべての城から、留守居を除いた兵が残らず出ます。
          留守は薄くなりますから、その隙に他家が攻めてくることもあります。<br />
          勝てば、こちらの領と接した一国（最大{割譲の限り}城）が手に入り、
          相手の兵は大きく損じます。負ければ同じことが起こります。<br />
          <span style={{ color: U.dim }}>
            渡るのは<b>接した国の城だけ</b>です。領が接していない相手に勝っても、
            城は渡りません（飛び地を作らぬための決まりです）。
          </span>
        </div>
        <div className="row"><span>出せる兵</span>
          <span className="v num">{fmt(我が兵)} 人／{我が隊} 隊</span></div>
        <div className="row"><span>直轄</span>
          <span className="v num">{man(直轄の石高(g, g.player))} 万石</span></div>

        <div className="sec">挑む相手</div>
        {!的ら.length && (
          <div style={{ fontSize: 12.5, color: U.dim, padding: "6px 0" }}>
            いま挑める家はありません。石高で一つ上か一つ下の家で、版図百二十万石を超える相手が要ります。
          </div>
        )}
        {的ら.map((f) => (
          <label key={f} style={{ display: "flex", gap: 8, alignItems: "center",
            padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${U.line2}` }}>
            <input type="radio" checked={的 === f} onChange={() => set的(f)} />
            <span className="pill" style={{ background: (g.factions[f] || {}).color }}>
              {(g.factions[f] || {}).name}</span>
            <span className="v num" style={{ marginLeft: "auto" }}>
              版図 {man(版図の石高(g, f))} 万石／兵 {fmt(分け目の兵(g, f))} 人</span>
          </label>
        ))}

        {的 && (
          <>
            <div className="sec">器量くらべ（知略を倍に見る）</div>
            <div className="row"><span>{(g.factions[g.player] || {}).name}</span>
              <span className="v num">{器(g.player)}</span></div>
            <div className="row"><span>{(g.factions[的] || {}).name}</span>
              <span className="v num">{器(的)}</span></div>
            <div style={{ fontSize: 12, color: 選べる ? "#3E7A3A" : U.dim, margin: "4px 0 2px" }}>
              {選ぶ側 == null ? "器量は伯仲している。野は賽で決まる。"
                : 選べる ? "器量で上回っている。戦う野をこちらが選べる。"
                  : `${(g.factions[的] || {}).name}が野を選ぶ。`}
            </div>

            <div className="sec">戦う野</div>
            {選べる ? (
              <div style={{ maxHeight: 150, overflow: "auto" }}>
                {分け目の野.map((f) => (
                  <label key={f.id} style={{ display: "flex", gap: 8, alignItems: "center",
                    padding: "4px 0", fontSize: 12.5, borderBottom: `1px solid ${U.line2}` }}>
                    <input type="radio" checked={野 === f.id} onChange={() => set野(f.id)} />
                    <span className="mn" style={{ fontSize: 14, width: 150 }}>{f.名}</span>
                    <span style={{ color: U.dim }}>{f.詞}</span>
                  </label>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12.5, color: U.dim }}>相手が選ぶ。どの野になるかは、野に出るまで分からない。</div>
            )}
            {選べる && (
              <div style={{ fontSize: 12, color: U.dim, marginTop: 4 }}>
                {見.特.map((t, i) => <div key={i}>・{t}</div>)}
              </div>
            )}

            <div className="sec">兵の集まり</div>
            <div className="row"><span>本拠に兵が揃うまで</span><span className="v num">{待} ヶ月</span></div>
            <div className="row"><span>相手の兵</span><span className="v num">{fmt(彼が兵)} 人</span></div>
          </>
        )}

        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="btn" onClick={onClose}>やめる</button>
          <button className="btn pri" disabled={!的 || !天下分け目を挑めるか(g, g.player, 的).ok}
            onClick={() => onSend(的, 選べる ? 野 : null)}>天下分け目を挑む</button>
        </div>
      </div>
    </div>
  );
}

/* 戦の跡の帳。勝った側が、敗者の城から十を選んで取る。 */
export function 分け目の沙汰の帳({ g, 勝, 負, 果, onTake }) {
  const 並 = useMemo(() => 割譲できる城ら(g, 勝, 負), [g, 勝, 負]);
  const 見立て = useMemo(() => 取る城を見立てる(g, 勝, 負), [g, 勝, 負]);
  const 勝った = 勝 === g.player;
  const [選, set選] = useState(() => (勝った ? 見立て.slice(0, 割譲の限り) : 見立て));
  const 押す = (id) => set選((前) => {
    if (前.includes(id)) return 前.filter((x) => x !== id);
    if (前.length >= 割譲の限り) return 前;
    return [...前, id];
  });
  const 石 = 選.reduce((a, id) => a + ((並.find((c) => c.id === id) || {}).koku || 0), 0);
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 560 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>
          天下分け目の跡{勝った ? "　――　勝ち" : "　――　負け"}</div>
        <div style={{ fontSize: 12.5, lineHeight: 1.95, marginBottom: 8 }}>
          {勝った
            ? `${(g.factions[負] || {}).name}を野に破りました。相手の城から${割譲の限り}まで選んで取れます（本拠は取れません）。`
            : `${(g.factions[勝] || {}).name}に敗れました。城が${割譲の限り}まで相手の手に渡ります。`}
          <br />敗れた側は兵が逃げ散り、旗の下にあった家はみな離れて独り立ちします。
          この相手とは、以後五年は戦えません。
        </div>
        {果 && (
          <>
            <div className="row"><span>崩れた隊</span>
              <span className="v num">{果.崩れた隊} ／ {果.隊} 隊</span></div>
            <div className="row"><span>逃げ散る兵の割</span>
              <span className="v num">{Math.round(果.割 * 1000) / 10} ％</span></div>
          </>
        )}
        <div className="row"><span>{勝った ? "取る城" : "渡る城"}</span>
          <span className="v num">{選.length} ／ {割譲の限り} 城・{man(石)} 万石</span></div>
        <div className="sec">{勝った ? "城を選ぶ（近い順）" : "渡る城"}</div>
        {!並.length && (
          <div style={{ fontSize: 12.5, color: U.dim, lineHeight: 1.9 }}>
            渡る城はありません。<b>領が接していない</b>からです
            （飛び地は兵も兵糧も届かぬので、離れた国の城は渡りません）。
            兵の逃散と、旗の下にあった家の離散だけが跡に残ります。
          </div>
        )}
        <div style={{ maxHeight: 230, overflow: "auto" }}>
          {並.slice(0, 40).map((c) => {
            const 入 = 選.includes(c.id);
            if (!勝った && !入) return null;
            return (
              <label key={c.id} style={{ display: "flex", gap: 8, alignItems: "center",
                padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${U.line2}`,
                opacity: 勝った || 入 ? 1 : 0.5 }}>
                <input type="checkbox" disabled={!勝った} checked={入} onChange={() => 押す(c.id)} />
                <span className="mn" style={{ fontSize: 15, width: 118 }}>{c.name}</span>
                <span style={{ color: U.dim, fontSize: 12 }}>{c.kuni}</span>
                <span className="v num" style={{ marginLeft: "auto" }}>{man(c.koku)} 万石</span>
              </label>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="btn pri" disabled={勝った && !選.length && 並.length > 0}
            onClick={() => onTake(選)}>
            {勝った ? (並.length ? `この${選.length}城を取る` : "承知した") : "受け入れる"}</button>
        </div>
      </div>
    </div>
  );
}


/* ==========================================================================
   移封の帳（GDD 6.9）

   旗の下の大名を、別の土地へ移す。城の数はそのまま、土地だけを取り替える。
   石高が増えれば信用が増し、減れば減る――減封のほうが重く効く。
   信用が薄く、大きく減らされる移封は拒まれ、その家は旗を離れる。
   ========================================================================== */
export function 移封の帳({ g, 相手, onSend, onClose }) {
  const 家ら = useMemo(() => 移封できる家ら(g, g.player), [g]);
  const [臣, set臣] = useState((相手 && 家ら.includes(相手)) ? 相手 : (家ら[0] || null));
  const [選, set選] = useState([]);
  const 要る = 臣 ? 家の城ら(g, 臣).length : 0;
  const 渡せる = useMemo(() => (臣 ? 渡せる城ら(g, g.player) : []), [g, 臣]);
  const 見 = 臣 ? 移封の見立て(g, g.player, 臣, 選) : null;
  const 押す = (id) => set選((前) => {
    if (前.includes(id)) return 前.filter((x) => x !== id);
    if (前.length >= 要る) return 前;
    return [...前, id];
  });
  const 可 = 臣 ? 移封できるか(g, g.player, 臣) : { ok: false, why: "移せる家がない。" };
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 580 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>移封</div>
        <div style={{ fontSize: 12.5, lineHeight: 1.95, marginBottom: 8 }}>
          旗の下の大名を別の土地へ移します。<b>城の数はそのまま</b>――その家の城はこちらに入り、
          代わりに選んだ城を同じ数だけあてがいます。武将も城について移ります。<br />
          本拠と旗頭の城は渡せません。同じ家を続けて移すことはできません（五年）。
        </div>

        <div className="sec">移す家</div>
        {!家ら.length && (
          <div style={{ fontSize: 12.5, color: U.dim, padding: "6px 0" }}>
            いま移せる家はありません。旗の下の家と、あてがえる城（本拠と旗頭の城を除く）が要ります。
          </div>
        )}
        {家ら.map((f) => (
          <label key={f} style={{ display: "flex", gap: 8, alignItems: "center",
            padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${U.line2}` }}>
            <input type="radio" checked={臣 === f} onChange={() => { set臣(f); set選([]); }} />
            <span className="pill" style={{ background: (g.factions[f] || {}).color }}>
              {(g.factions[f] || {}).name}</span>
            <span className="v num" style={{ marginLeft: "auto" }}>
              {家の城ら(g, f).length} 城・{man(家の城ら(g, f).reduce((a, c) => a + c.koku, 0))} 万石</span>
          </label>
        ))}

        {臣 && (
          <>
            <div className="sec">あてがう城（{選.length} ／ {要る} 城）</div>
            <div style={{ maxHeight: 210, overflow: "auto" }}>
              {渡せる.slice(0, 60).map((c) => (
                <label key={c.id} style={{ display: "flex", gap: 8, alignItems: "center",
                  padding: "4px 0", fontSize: 12.5, borderBottom: `1px solid ${U.line2}` }}>
                  <input type="checkbox" checked={選.includes(c.id)} onChange={() => 押す(c.id)} />
                  <span className="mn" style={{ fontSize: 14, width: 118 }}>{c.name}</span>
                  <span style={{ color: U.dim }}>{c.kuni}</span>
                  <span className="v num" style={{ marginLeft: "auto" }}>{man(c.koku)} 万石</span>
                </label>
              ))}
            </div>
            {見 && (
              <>
                <div className="row"><span>石高</span>
                  <span className="v num">{man(見.旧石)} 万石 → {man(見.新石)} 万石
                    （{見.比 >= 1 ? "+" : ""}{Math.round((見.比 - 1) * 100)}%）</span></div>
                <div className="row"><span>信用の動き</span>
                  <span className="v num" style={{ color: 見.信 > 0 ? "#3E7A3A" : 見.信 < 0 ? "#B0483C" : U.dim }}>
                    {見.信 > 0 ? "+" : ""}{見.信}（いま {Math.round(見.誼)}）</span></div>
                {見.拒む && (
                  <div style={{ fontSize: 12.5, color: "#B0483C", marginTop: 4 }}>
                    信用が薄いうえに大きく減らされる。この移封は<b>拒まれる</b>――その家は旗を離れ、
                    敵となるだろう。
                  </div>
                )}
              </>
            )}
          </>
        )}

        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="btn" onClick={onClose}>やめる</button>
          <button className="btn pri" disabled={!臣 || !可.ok || 選.length !== 要る || !要る}
            onClick={() => onSend(臣, 選)}>移封を申し渡す</button>
        </div>
        {臣 && !可.ok && <div style={{ fontSize: 12, color: "#B0483C", marginTop: 6 }}>{可.why}</div>}
      </div>
    </div>
  );
}

/* 直参に招く帳（GDD 6.9）。旗の下の家の家臣を、こちらの直臣として召し出す。 */
export function 直参の帳({ g, 相手, onSend, onClose }) {
  const 皆 = useMemo(() => 招ける者ら(g, g.player), [g]);
  /* 外交の帳から開いたときは、その家の者だけを並べる。 */
  const 者ら = 相手 ? 皆.filter((x) => x.faction === 相手) : 皆;
  const [選, set選] = useState(者ら[0] ? 者ら[0].id : null);
  const 的 = 者ら.find((x) => x.id === 選) || null;
  return (
    <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
      <div className="card" style={{ maxWidth: 540 }}>
        <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>直参に招く</div>
        <div style={{ fontSize: 12.5, lineHeight: 1.95, marginBottom: 8 }}>
          旗の下の家の家臣を、直臣として召し出します。応じるのは<b>主家への忠誠が薄い者</b>だけで、
          当主とその跡取りは招けません。人だけが移り、城は動きません。<br />
          召し出せば、その家との信用が<b>{招きの咎め}</b>落ちます。招かれた者の忠誠も、低いところから始まります。
        </div>
        <div className="sec">招ける者（{者ら.length}名）</div>
        {!者ら.length && (
          <div style={{ fontSize: 12.5, color: U.dim, padding: "6px 0" }}>
            いま招ける者はいません。旗の下の家に、忠誠の薄い家臣が要ります。
          </div>
        )}
        <div style={{ maxHeight: 250, overflow: "auto" }}>
          {者ら.slice(0, 60).map((x) => (
            <label key={x.id} style={{ display: "flex", gap: 8, alignItems: "center",
              padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${U.line2}` }}>
              <input type="radio" checked={選 === x.id} onChange={() => set選(x.id)} />
              <span className="mn" style={{ fontSize: 15, width: 108 }}>{x.name}</span>
              <span className="pill" style={{ background: (g.factions[x.faction] || {}).color }}>
                {(g.factions[x.faction] || {}).name}</span>
              <span className="v num" style={{ marginLeft: "auto" }}>
                統{x.lead}／武{x.valor}／知{x.wit}　忠誠 {Math.round(x.loyal == null ? 60 : x.loyal)}</span>
            </label>
          ))}
        </div>
        {的 && (
          <div style={{ fontSize: 12, color: U.dim, marginTop: 6 }}>
            {的.name}は{(g.factions[的.faction] || {}).name}の家臣。
            忠誠{Math.round(的.loyal == null ? 60 : 的.loyal)}――主家に不満を抱いている。
          </div>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="btn" onClick={onClose}>やめる</button>
          <button className="btn pri" disabled={!的 || !招けるか(g, g.player, 的).ok}
            onClick={() => onSend(選)}>召し出す</button>
        </div>
      </div>
    </div>
  );
}

/* 音の欄（GDD 15.4）。

   入切と音量はここで決める。携帯は遊ぶ側が触れるまで音を出せない決まりなので、
   入れた折にその場で解錠し、いまの場面の曲を鳴らす。鳴らすのはオーケストラの三曲
   だけなので、本編にあった「試し鳴らし」の一音（合成の音）は置かない。

   小さく … 題名の画面に置く形。説明の文を省き、一行に収める。
   本編の題名の画面では、この欄を画面の右下に浮かせて置いたので、狭い画面では
   折り返した釦と音量の目盛りが記録の欄と版の表示に重なっていた（遊ぶ側の報せ）。
   ここでは欄そのものは浮かせず、置く側が並びの中に入れる（Title.jsx）。 */
export function 音の欄({ 小さく } = {}) {
  const [設定, set設定] = useState(() => 音の設定());
  const 直す = (f) => { f(); set設定(音の設定()); };
  const いま = !設定.入 ? "音は切ってあります"
    : 設定.鳴り ? `いまの曲「${設定.鳴り}」`
    : 設定.題 ? `「${設定.題}」を読み込んでいます（鳴らないときは画面に一度触れてください）`
    : "曲は止まっています";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
      fontSize: 小さく ? 11.5 : 12.5, color: U.dim }}>
      <button className={`btn sm ${設定.入 ? "on" : ""}`}
        onClick={() => 直す(() => { if (入切(!音の設定().入)) 解錠する(); })}>
        ♪ 音 {設定.入 ? "入" : "切"}
      </button>
      <input type="range" min="0" max="100" value={Math.round(設定.音量 * 100)} aria-label="音量"
        style={{ flex: "1 1 120px", maxWidth: 200, minWidth: 0 }}
        onChange={(e) => 直す(() => 音量(Number(e.target.value) / 100))} />
      <span className="num" style={{ minWidth: 22, textAlign: "right" }}>{Math.round(設定.音量 * 100)}</span>
      {!小さく && (
        <span style={{ flexBasis: "100%", fontSize: 11, lineHeight: 1.7 }}>
          政務・野戦・城攻めで曲が替わります（天下分け目と海戦は野戦の曲）。
          鳴らないときは、端末のマナースイッチ（消音）と音量をお確かめください。<br />
          音の座：<b style={{ color: U.text }}>{設定.座}</b>／{いま}
        </span>
      )}
    </div>
  );
}
