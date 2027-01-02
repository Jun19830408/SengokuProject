import { 天守を見る } from "../data/tenshu.js";
import { 縄張りを引く } from "../data/nawabari.js";
import { 落とす損, 落とせる橋 } from "../data/otosu.js";
import * as 政務 from "../govern/commands.js";
import * as 月送り from "../govern/month.js";
import * as 合戦裁定 from "../govern/war.js";
import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from "react";
import { flushSync } from "react-dom";
import { SIEGE_CORPS_CAP, SIEGE_KIT, axisOf, buildCastleMap, fromUV, gateOpenU, layoutCastleField, setBattleMap, 寄せ口, 寄せ手の陣, 寄せる道のり, 付城を据える, 後詰の口, 前構えの所 } from "../battle/castleMap.js";
import { corpsMax, corpsMen, makeCorps, notify, placeSquads, 寄せ手の隊数, 盤に収める, 陸に置く } from "../battle/corps.js";
import { 城方の隊を立てる } from "../battle/defense.js";
import { drawMon, sideHue } from "../battle/draw.js";
import { createBattle, 城攻めの日数, 日の名 } from "../battle/engine.js";
import { 盤に来る後詰, 方の名 } from "../core/gotsume.js";
import { 行き合う軍ら } from "../core/ikiai.js";
/* 小荷駄（囲む軍へ兵糧を運ぶ荷。キャンペーンだけ。govern/konida.js） */
import { 小荷駄ら, 小荷駄を出す, 荷の印ら, 襲いを下知する, 襲うか問う荷 } from "../govern/konida.js";
import { 小荷駄の段, 小荷駄の帳, 小荷駄を送る } from "./Konida.jsx";
import { 囲みの加勢ら, 城方の後詰ら, 野戦の後の後詰, 寄せる軍ら, 援けの要る城か, 城下で迎え撃つ援軍, 他家の城に留まるか, 援軍の求めを立てる, 使者の文か, 敵の兵が分かるか } from "../core/engun.js";
import { 支度が知れるか, 城の保ち, 城の兵, 城を押す比, 囲みの食い, 強攻に出るか, 籠るか, 籠れるか } from "../core/kakomi.js";
import { 付城の普請, 付城の締め, 付城を築けるか, 付城の手間, 付城の限り } from "../core/tsukejiro.js";
/* 時の刻み（キャンペーンは十日ごと、風雲モードは月ごと。core/toki.js） */
import { いまの旬, 先の日付, 刻みの目, 刻みの札, 十日刻みか, 囲みの刻み, 囲みの長さ, 囲みを進める, 強攻の間があいたか, 強攻を記す, 支度を付ける,
  支度中か, 政務の日か, 旬の日, 日付, 月の刻み, 月の旬数, 着くまでの刻み, 途中の報せら, 間の書き } from "../core/toki.js";
/* 道の上の軍と、支度中の軍への下知（govern/gunrei.js。キャンペーンだけ） */
import { 下知できる軍か, 引き返させる, 支度を取りやめさせる, 待たせる, 進ませる, 行き先を変える } from "../govern/gunrei.js";
import { 橋を落としたままにする, 橋を架け直す幅 } from "../core/hashi.js";
import { FIELD, FIELD_SEED, MAX_CORPS, fieldScale, layoutField, setFieldKind, setFieldSeed, terrainAt, 橋を落とす, 野の型, 野の広さ, 陣の帯 } from "../battle/field.js";
import { 野の型を決める } from "../battle/kata.js";
import { 街道の性格 } from "../core/senjo.js";
import { ambushChance, ambushPlan, tryAmbush } from "../core/ambush.js";
import { captureChance, makePrisoner, payRansom, ransomAccept, ransomCost, takeAsPrisoner } from "../core/capture.js";
import { 取り立てる, COMING_OF_AGE, actingHead, bearChild, canRecruit, emergeGenerals, hasHouse, heirCandidates, houseName, inheritHouse, lifeSpan, loyaltyAfterRecruit, makePromotion, needsGuardian, ruinedHouse, succeed } from "../core/house.js";
import { resolveSeaBattle, seaInterception } from "../core/naval.js";
import { findPath, marchMonths, marchMonthsOf, nodeById, roadBetween } from "../core/paths.js";
import { 遠征の兵糧, 運び賃を払う } from "../govern/war.js";
import { 取り違えに答えた, 城を返す, 近い自家の城 } from "../govern/kaesu.js";
import { courtRank, 号令できるか, holdsProvince, kenchiCost, kenchiDone, provinceGrip, provincesHeld, rankBonus, runKenchi } from "../core/province.js";
import { fiefOf, fiefRoom, fiefWanted, loyaltyDrift, minGarrison, stipendOf, troopCap, 寄騎に取る, 寄騎を解く, 城を守る将, 旗頭の受け持ち, 出征の割 } from "../core/rank.js";
import { newRoster, rosterSum, rosterSync, rosterTake, 組の鍵, 長の名, 長の階, 取り立てるべき組, 組頭の働きを記す, 戦の跡, 戦の跡を記す } from "../core/roster.js";
import { atPeace, forecast, lv, relKey, relOf, specialBonus, 軍の道, canSee } from "../core/state.js";
import { SEASON, U, clamp, fmt, man, monthsBetween } from "../core/util.js";
import { TOWNS } from "../data/castles.js";
import { DIPLO, PLOTS, SPECIAL_OPTIONS } from "../data/diplo.js";
import { KUNI_LABELS, MAPH, MAPW, RIVERS, SEA_LABELS, px, py } from "../data/geo.js";
import { FATED, NEWCOMERS, PARENT } from "../data/newcomers.js";
import { GOKINAI } from "../data/provinces.js";
import { MARCH_PER_MONTH, MOB_POLICY, ROAD_SPEED } from "../data/roads.js";
import { reviewAim } from "../govern/ai.js";
import { checkUnified } from "../govern/unify.js";
import { sackCastle, 城を委ねる, 軍を解く, 在陣させる, 城に合流する, 将を除く, 後続を引き揚げる, 他家の城に兵を渡す } from "../govern/war.js";
import { BattleScreen } from "./BattleScreen.jsx";
import { 出陣前の問い } from "./Shutsujin.jsx";
import { 柵の銭を持たせる, 柵の費え, 結った長さ } from "../battle/saku.js";
/* 風雲モード（一人の侍の立身）。遊ぶ家もAIに任せ（見物と同じ）、主人公の上司が野で戦うときだけ盤を開く。
   政務の画面は全国地図を真ん中に出し、主人公の屋敷の欄をその横に置く（hitori/fuun.js・hitori/FuunYashiki.jsx） */
import { 風雲の戦か, 風雲の一人, 戦の勲功を記す, 風雲の問いに答える, 風雲の月の初め, 風雲の城攻めか, 風雲の隊を選ぶ, 風雲の城攻めの隊,
  主人公の城, 風雲の攻め先か } from "../hitori/fuun.js";
import { FuunYashiki, 風雲の帯 } from "../hitori/FuunYashiki.jsx";
import { 組織の図, 身の上の図 } from "../hitori/Soshiki.jsx";
/* 風雲モードの主命（上司から下される務め。山賊退治は盤の小さな戦。hitori/shumei.js） */
import { 主命の月の初め, 主命の月が明けた, 山賊の盤を組む, 山賊退治の果て, 主命の組, 偵察の組, 山賊の月か, 偵察の月か, 山賊の務めを決める,
  山賊退治を任せるか, 任せた山賊退治を裁く, 任せた山賊退治の果て,
  偵察の的を選ぶ, 偵察の盤を組む, 偵察の果て, 偵察を見合わせる, 山賊の街道, 偵察の街道 } from "../hitori/shumei.js";
import { SeaScreen, 海戦を仕立てる } from "./SeaScreen.jsx";
import { CastleSheet } from "./CastleSheet.jsx";
import { seatOf } from "./DaimyoSelect.jsx";
import { CampaignPanel, CaptiveDialog, Chronicle, FactionInfo, GeneralList, 郡の帳, 軍の帳, GoalPanel, MonthReport, PromotionDialog, SiegePanel, SortieDialog, 城を委ねる問い, 攻め寄せる問い, 攻めの願い問い } from "./panels.jsx";
import { 郡の地点ら, 郡の境の線ら, 郡を引く } from "../core/gun.js";
import { 地図の報せ, 地図を取り寄せる, 地図は整ったか, 地図は読めぬか, 古い下絵, 地図を待つ, 地図を描く, 目に合わせる, 板を貼る, 描き手, 川の名ら, 引きの絵, 名を置く, 印は, 城の丸, 町の所ら, 国の内か, 道の上, 行く手 } from "./zenkoku.js";
import { SallyDialog, 音の欄 } from "./panels.jsx";
import { 入切, 場面を選ぶ, 音の設定, 解錠する } from "../audio/oto.js";
import { 惣無事令を発する, 応諾を決める, 朝敵を検め直す, 朝敵か } from "../core/sobuji.js";
import { 号令を発する, 号令の限り } from "../core/gourei.js";
import { 惣無事令の帳, 惣無事令の問い as 惣無事令の問い札, 号令の帳, 天下分け目の帳, 分け目の沙汰の帳, 移封の帳, 直参の帳 } from "./panels.jsx";
import { 移封する, 直参に招く } from "../core/ihou.js";
import { 挑める家ら, 天下分け目を起こす, 分け目の沙汰, 取る城を見立てる } from "../core/wakeme.js";
import { 分け目の盤を組む, 分け目の戦果 } from "../battle/wakemeikusa.js";
import { 筋書きを解く } from "../battle/field.js";
import { 街道の場の名, 持つ場, 場を取り寄せるべきか, 場を取り寄せる, 街道の野を組む, 街道の陣を決める, 陸続きか, 陸へ寄せる, 街道の場の出典, 城の場の出典 } from "../battle/jitsu/michiba.js";
import { 城の場の名, 城の野を組む } from "../battle/jitsu/shiroba.js";
import { Manual } from "./Manual.jsx";
import { Ending } from "./Ending.jsx";
import { ReinforceDialog, GateDeployDialog, HimeList, MarriageOffer, DiploOffer } from "./panels.jsx";
import { underMyBanner, 同じ旗の下, 己の盟約, 主家, 裏切りの出陣か } from "../core/state.js";
import { 忠誠, 守備隊の統率, castellanOf, rankName, 国主を繕う, 方面の軍を移す, 旗頭を繕う, 旗頭を継がせる } from "../core/rank.js";
import { 城主の札を据える } from "../core/state.js";
import { 守りの割り付け } from "../core/garrison.js";
import { 使者に立てる, 婚姻を結ぶ, 家臣に嫁がせる, 縁談を受ける, 縁談を断る } from "../core/hime.js";
import { 蓄えに合わせる } from "../core/roster.js";
import { 援けに着く } from "../core/state.js";
import { 風雲の主のid, 風雲の主の軍か, 風雲の主の籠る城か, 風雲の大名か, 風雲で守られるか } from "../core/state.js";
import { 下剋上を起こす, 下剋上を成す, 独立する, 下剋上の在陣先か } from "../hitori/daimyo.js";
/* 風雲：主人公の妻子（大名になってからの元服の問い。hitori/kazoku.js） */
import { 元服を待つ子, 元服させる } from "../hitori/kazoku.js";
import { 元服の問い } from "../hitori/Kazoku.jsx";
import { 攻められるか, 許しの要る主, 許されているか, 許しを与える, 容認するか, 臣従の主 } from "../core/yurushi.js";
import { 城の寄親, 守りを旗頭に任せるか, 差配を預けた城, 大名が直に見る城, 預け高, 預けの段, 旗頭に許す, 旗頭に断る, 自ら采配するか } from "../core/inin.js";
import { 難を逃れる, 囚われた年 } from "../core/capture.js";
import { 記録の訳を読む, 記録の見出し } from "../save/save.js";
import { 外を押して閉じる } from "./panels.jsx";
import { rosterCut } from "../core/roster.js";
import { drawTownMark, 町の印の位置, 町の様子 } from "../core/town.js";
import { doSasoi, do引き止め, 使者を替える, 海戦の沙汰, 誘いをやめる } from "../govern/suigun.js";
import { 水軍衆の札, 衆の縁書き } from "./Suigun.jsx";
import { 特殊勢力の可否 } from "../core/town.js";
import { findPathVia } from "../core/paths.js";

/* ============================================================ 政略マップ */
/* 武功による取り立て（GDD 6.7 / 9.3）。

   手柄を立てた隊の主が、名も無き者を武将に取り立てる。
   隊が「◯◯城守備隊」であっても武功は武功である。名は伝わらぬが、
   門を守り抜いたのはその者たちである。その場合は城を預かる者の名で取り立て、
   取り立てられた者はその城に留まる。 */
/* 手柄の隊（GDD 6.7）。

   もとは「手柄が一つでもあるか、直属を六十人失った隊」であった。一度の
   武功で足りたので、勝つたびに名も無き者が武将に取り立てられ、架空の者が
   増えすぎた。取り立てるに値するのは、一つの戦で幾つも手柄を重ねた隊か、
   一隊の直属を大きく損なってなお戦い抜いた隊である。

   数ある中から、いちばん働いた隊を選ぶ（先に見つかった隊ではない）。 */
/* 物頭に届いた組頭を、名指しで取り立てる（GDD 6.2 / 6.7）。

   組頭は敵の駒を討ち取るたびに手柄を重ね、勲功が物頭に届けば武将に取り立てる
   資格を得る。そのとき提示するのは「名も無き者」ではなく、盤の上で手柄を
   重ねてきたその人である。誰が何をしてきたかは、家中の帳に載っている。

   取り立てられた者は組を離れる。組はそのまま残るので、代を一つ進めて
   次の長を立てる（代を進めなければ、同じ名の者がもう一度そこに現れる）。 */
function 物頭を取り立てる(s, corps) {
  let best = null;
  for (const c of corps) {
    const gen = s.generals.find((x) => x.id === c.id);
    if (!gen || gen.faction !== s.player) continue;
    const q = 取り立てるべき組(gen.rost);
    if (q && (!best || q.功 > best.q.功)) best = { q, gen };
  }
  if (!best) return null;
  const promo = makePromotion(best.gen, s.generals, {
    faction: best.gen.faction, at: best.gen.at, 旧名: 長の名(best.q.id, best.q.代),
    勲功: best.q.功 || 0,                          // 勲功を重ねた者ほど器量が高い（house.js）
  });
  best.q.代 = (best.q.代 || 0) + 1;                  // 組には次の長が立つ
  best.q.功 = 0;
  return promo;
}

function 手柄の隊(s, corps, castle) {
  const 値 = (c) => (c.feats || []).length * 2 + (c.loss["直属"] > 160 ? 2 : 0);
  const 候 = corps.filter((c) => 値(c) >= 4).sort((a, b) => 値(b) - 値(a));
  const hero = 候[0];
  if (!hero) return null;
  const gen = s.generals.find((x) => x.id === hero.id);
  if (gen) return { lord: gen, at: gen.at, faction: gen.faction, 守備隊: false };
  if (!hero.守備隊 || !castle) return null;
  const 主 = 城を守る将(s, castle)
    || s.generals.find((x) => x.faction === castle.faction && x.id === (s.factions[castle.faction] || {}).lord);
  if (!主) return null;
  return { lord: 主, at: castle.id, faction: castle.faction, 守備隊: true };
}

/* 大合戦の野（GDD 15.4）。

   野の広さは、兵の数と隊の数で決まる（battle/field.js の layoutField）。広く組まれた
   野の戦は、大軍どうしの長い一戦になる。そこで、この幅（歩）を超える野では、天下分け目と
   同じ大合戦の曲（分け目「天下決戦」）を鳴らす。

   六千歩は、両軍あわせて「二万人・八隊」「三万人・六隊」「一万人・十六隊」ほどの戦に
   あたる（兵の数×隊の数が、おおむね十五万五千を超えるとき）。野の幅の上限は八千六百歩。
   境目は本編（main の MapScreen.jsx）と同じ。

   試作版の野は、本編と同じ式で出した幅を一.五倍に広げて組む（field.js layoutField 野の倍）。
   比べるのは広げる前の幅（足の尺の幅。本編の野の幅と同じ物差し）である。広げた幅で比べると、
   兵九千余り・十三隊の野（広げる前は五千三百歩ほど）まで大合戦になってしまう。 */
const 大合戦の幅 = 6000;

/* 誰の兵として立っているのか（GDD 7.4 / 12.2）。
   同盟の援軍か、旗の下から出た兵か、主家から来た兵か――
   盤の上で見分けがつくよう、隊に付ける印。家 … 援けを受ける家、a … 援けに来た軍。
   野戦の援軍と、囲みに並ぶ加勢が使う */
const 援軍の印 = (g, 家, a) => {
  if (a.faction === 家) return "自領援軍";
  const st = relOf(g, 家, a.faction).state;
  if (st === "同盟") return "同盟軍";
  if (st === "臣従" || st === "従属") {
    return 主家(g, 家, a.faction) === 家
      ? `${st}軍` : `主家（${g.factions[a.faction].name}）の援軍`;
  }
  return "援軍";
};

/* 兵糧攻めを一度進める（GDD 9.2）。キャンペーンは十日ぶん、風雲モードはひと月ぶんである（core/toki.js。下の 刻）。
   囲みの札で兵糧攻め（付城）を選んだときと、強攻のあとで兵糧攻めに移ったとき（城攻めの後始末）に当てる。包囲率を測って城の兵糧と士気を削り、疫病を振り、
   兵糧か士気が尽きれば開城させる。囲みの長さ（sg.months）は呼ぶ側が進める（core/toki.js 囲みを進める） */
function 兵糧攻めを進める(s, sg, castle, army) {
  const 刻 = 1 / 月の刻み(s);
  // 包囲率。取り囲む軍の数と兵力差で決まり、締め方と援軍の入りやすさを左右する。
  // 付城はひとつにつき十二上げる（core/tsukejiro.js 付城の締め）
  const besieging = s.armies.filter((x) => x.target === castle.id && x.sieging);
  const dGens = s.generals.filter((x) => x.at === castle.id && x.faction === castle.faction && !x.captive);
  const dMen = castle.local + dGens.reduce((a, x) => a + x.retinue, 0);
  const 加勢 = 囲みの加勢ら(s, castle);             // 囲みに並ぶ他家の加勢（core/engun.js。キャンペーンだけ）
  const enc = clamp(0.28 + 0.18 * besieging.length
    + 0.36 * Math.min(1, 加勢.reduce((t, a) => t + a.men, army.men) / Math.max(1, dMen * 1.5))
    + 付城の締め(sg), 0.2, 1);
  sg.enc = Math.round(enc * 100);
  /* 囲みの食い（core/kakomi.js）。地の兵と城へ逃げ込んだ民が食い、囲みが固いほど外から米が入らない */
  castle.food = Math.max(0, castle.food - Math.round(囲みの食い(castle, enc) * (castle.intrigue ? 1.8 : 1) * 刻));
  /* 囲みが長引けば城は痩せる（采配どうしの囲みと同じ。govern/month.js）。三月を過ぎれば、城兵は
     月に三分ずつ落ち延び、防備と練度も下がる */
  if ((sg.months || 0) >= 3) {
    castle.def = Math.max(10, castle.def - 1.5 * 刻);
    castle.localTrain = Math.max(25, castle.localTrain - 1.5 * 刻);
    const 落 = Math.round(castle.local * 0.03 * 刻);
    if (落 > 0) {
      castle.local = Math.max(0, castle.local - 落);
      rosterSync(castle, "rost", castle.local, `loc-${castle.id}`);
    }
  }
  // 井戸が傷んでいれば水に窮する
  const well = castle.well == null ? 100 : castle.well;
  const thirst = well < 50 ? (50 - well) / 12 : 0;
  castle.min = Math.max(0, castle.min - (castle.intrigue ? 11 : 5) * 刻 - thirst * 刻);
  if (thirst > 0 && 囲みの刻み(s, sg) % (2 * 月の刻み(s)) === 0) {
    s.chronicle.push({ y: s.year, m: s.month, text: `${castle.name}は水に窮している（井戸${Math.round(well)}）。` });
  }
  // 疫病。長引くほど、また囲みが緩いほど起こりやすい。
  if (Math.random() < 刻みの目(s, 0.045 * sg.months * (1.4 - enc))) {
    const a1 = Math.round(army.men * (0.04 + Math.random() * 0.05));
    const d1 = Math.round(castle.local * (0.05 + Math.random() * 0.06));
    army.men -= a1; army.local = Math.max(0, army.local - a1);
    castle.local = Math.max(0, castle.local - d1);
    castle.min = Math.max(0, castle.min - 4);
    s.chronicle.push({ y: s.year, m: s.month,
      text: `${castle.name}の囲みに疫病が出た。寄せ手${fmt(a1)}人、城方${fmt(d1)}人を失った。` });
  }
  army.food -= Math.round(army.men * 0.09 * 刻);
  for (const a of 加勢) a.food = Math.max(0, (a.food || 0) - Math.round(a.men * 0.09 * 刻));
  /* 城が開くのは兵糧が尽きたときだけである。もとは民心が二十五を割っても開いていた。
     遊ぶ側の申し出は「民心25を下回ったら開城してしまうのですか？それは変なので辞めたい」で
     あった。民心は囲まれれば下がり続け、年貢や一揆には効く */
  if (castle.food <= 0) {
    s.chronicle.push({ y: s.year, m: s.month, text: `兵糧尽き、${castle.name}は開城した。` });
    sackCastle(s, castle, army, false);     // 開城なので城下の荒れは軽い
    下剋上を見る(s);                          // 風雲：下剋上の城なら、同じ書き換えの中で成す（hitori/daimyo.js）
  }
}

/* 月の途中の報せ。月初報告とは別の板（panels.jsx MonthReport の 途中「兵糧攻めの報せ」）で、頭に出す。強攻を打ち切って
   兵糧攻めに移った月と、遊ぶ側の城が兵糧攻めで落ちた月に記す。記されれば、地図の画面が開いて見せる */
const 途中の報せに足す = (s, 文) => { s.途中の報せ = { y: s.year, m: s.month, ...(十日刻みか(s) ? { 札: 刻みの札(s) } : {}), 文: [...途中の報せら(s), 文] }; };

/* 風雲：下剋上で旧主の当主の城を落としたら（govern/war.js sackCastle が印を立てる）、同じ書き換えの中で下剋上を成す
   （一族の始末・従う城。hitori/daimyo.js）。捕虜や滅んだ家の問いは、成したのちの盤で出す */
const 下剋上を見る = (s) => { const 下 = s && s.風雲 && s.風雲.下剋上; if (下 && 下.成った && !下.済) 下剋上を成す(s); };

export function MapScreen({ g, setG, land, onSave, saves, onTitle }) {
  const cvRef = useRef(null), miniRef = useRef(null), wrapRef = useRef(null);
  /* 地図の眺め（見ている所と縮尺）。前は状（useState）に持っていたので、指を動かすたびに画面の全体（帯・釦・帳）が組み直され、名の置き方まで決め直していた。
     地図のほかにこれを読む所は無いので控え（useRef）に持ち、動いたときは地図だけを描き直す（下の 動かす） */
  const 眺Ref = useRef(null);
  if (!眺Ref.current) 眺Ref.current = (() => {
    /* 風雲モードは、主人公の城を真ん中にして始める */
    const 風雲の城 = g.風雲 && g.castles.find((c) => c.id === g.風雲.城), 真ん中 = (c) => { const q = 印は(c); return { x: q.x, y: q.y, s: 2.4 }; };
    if (風雲の城) return 真ん中(風雲の城);
    const seat = seatOf(g.castles, g.generals, g.player);
    return seat ? 真ん中(seat) : { x: MAPW / 2, y: MAPH / 2, s: 0.9 };
  })();
  const [sel, setSel] = useState(null);
  const [在陣, set在陣] = useState(null);   // 次の城へ攻め寄せる在陣の軍
  const [tab, setTab] = useState("内政");
  const [modal, setModal] = useState(null);
  const [, set音の札] = useState(0);         // 音の入切を押したときの描き直し
  const [battle, setBattle] = useState(null);
  const [分け目の跡, set分け目の跡] = useState(null);
  const [移封の相手, set移封の相手] = useState(null);   // 外交の帳から開いた相手
  const [小図, set小図] = useState(true);               // 左下の日本全土図を出すか
  /* 風雲モードの全土図。縦長の画面では地図が低く、左の釦と重なるので、畳んだ形で始める */
  const [風雲の小図, set風雲の小図] = useState(land);
  /* 風雲モードの地図の左の「組織」「身の上」の窓（hitori/Soshiki.jsx） */
  const [風雲の窓, set風雲の窓] = useState(null);
  /* 風雲モード：務め（山賊退治・威力偵察）の盤のあと、屋敷へ戻してから月を送っているあいだ（下の 務めのあとで月を送る） */
  const [月を送っている, set月を送っている] = useState(false);
  const [sea, setSea] = useState(null);        // 盤の上の海戦
  const [townSel, setTownSel] = useState(null); // 押した特殊勢力
  const [raid, setRaid] = useState(null);        // 合戦前の奇襲の献策
  const 途中の数 = 途中の報せら(g).length, 見せた途中Ref = useRef(途中の数);      // 月の途中の報せ（上の 途中の報せに足す）
  useEffect(() => {
    if (途中の数 > 見せた途中Ref.current) setModal("report_mid");
    見せた途中Ref.current = 途中の数;
  }, [途中の数]);
  /* 街道ごとの実際の戦場（battle/jitsu/michiba.js）を取り寄せているあいだ（戦場の名）。取り寄せが済んだら、控えた startBattle を呼び直す */
  const [場の支度, set場の支度] = useState(null);
  const 場の支度Ref = useRef(null), startBattleRef = useRef(null), startAssaultRef = useRef(null), 門の備えRef = useRef(null);
  const [breakVow, setBreakVow] = useState(null); // 約束を交わした相手へ兵を出すときの問い
  const [sally, setSally] = useState(null);      // 囲まれた城が討って出るかの問い
  const [攻めの許し願い, set攻めの許し願い] = useState(null);   // 主家へ攻めの許しを願う問い
  /* 地図で押した軍（GDD 7.3）。印を押せば中身が読める。 */
  const [軍sel, set軍sel] = useState(null);
  const [callAid, setCallAid] = useState(null);  // 援軍を呼ぶ画面（攻められた城）
  const [荷の囲み, set荷の囲み] = useState(null);   // 小荷駄を送る窓を開いている囲みの城
  const 終幕を見た = !!g.終幕を見た;
  const [rotate, setRotate] = useState(true);
  const [savedMsg, setSavedMsg] = useState("");
  /* 記録が収まらなかったときの報せ。一度出したら、同じ訳では二度出さない
     （月ごとに塞き止めては遊べない）。帯のほうは出し続ける。 */
  const [kirokuDame, setKirokuDame] = useState("");
  const 告げた訳 = useRef("");
  const [wide, setWide] = useState(false);
  /* 上の帯（下の .bar.seimu）。もとは一行で、収まらないぶんは横に繰らせていた（遊ぶ人の申し出：「上の石高や兵数を見るところが
     横にスライドしないといけなくて見づらいです。画面を広くするためのものなので、帯を広くしたくはないですが、ぱっと見れるように
     してください」）。描くたびに測って、次の順に詰める。帯の丈は変えない（css。tests/obi.cjs が測る）。
       一　一行に収まれば、もとのまま。
       二　収まらなければ二行にする（ni）。上の行に家と年月、下の行に石高・兵数・金銭・拠点。
       三　行が帯の幅に余れば、見出しを一字に縮める（tsume。石・兵・金。月の出入りは半角の括弧）。
       四　それでも余る行は、その行だけ字を縮める（七割二分まで。それより縮めると読めないので、余りは帯の端で切れる）。
     中身と帯の幅が変わらないあいだは測り直さない（画面を組み直すたびに呼ばれるので） */
  const 帯Ref = useRef(null), 帯の印 = useRef(null);
  const 帯を収める = () => {
    const bar = 帯Ref.current; if (!bar || typeof bar.querySelector !== "function") return;
    const el = bar.querySelector(".barin"); if (!el) return;
    const 印 = `${bar.textContent}|${bar.clientWidth}|${typeof window !== "undefined" ? window.innerHeight : 0}`;
    if (帯の印.current && 帯の印.current.el === bar && 帯の印.current.印 === 印) return;
    帯の印.current = { el: bar, 印 };
    const 行ら = [...el.children].filter((x) => x.classList && (x.classList.contains("bar1") || x.classList.contains("bar2")));
    for (const 行 of 行ら) 行.style.transform = "";
    bar.classList.remove("ni", "tsume");
    if (el.scrollWidth <= el.clientWidth + 0.5) return;
    bar.classList.add("ni");
    /* 行の使える幅。上の行は、試作版の札を避けて頭を右へ送ってあるぶん狭い（css の --han-no-fuda） */
    const 幅 = (行) => el.clientWidth - (parseFloat(getComputedStyle(行).marginLeft) || 0);
    if (行ら.some((行) => 行.scrollWidth > 幅(行) + 0.5)) bar.classList.add("tsume");
    for (const 行 of 行ら) { const 要 = 行.scrollWidth, 入 = 幅(行); if (要 > 入 + 0.5) 行.style.transform = `scale(${Math.max(0.72, 入 / 要).toFixed(3)})`; }
  };
  (typeof window !== "undefined" ? useLayoutEffect : useEffect)(帯を収める);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const 測り直す = () => { 帯の印.current = null; 帯を収める(); };
    window.addEventListener("resize", 測り直す);
    return () => window.removeEventListener("resize", 測り直す);
  }, []); // eslint-disable-line
  const drag = useRef(null);
  // 進めるたびに自動で記録する（キャンペーンは十日ごと、風雲モードは月ごと）
  const lastSave = useRef("");
  useEffect(() => {
    const key = 刻みの札(g);
    if (lastSave.current === key || battle) return;
    lastSave.current = key;
    /* 記録は一呼吸おいてから収める。盤を描き終えてからのほうが、指の下が軽い。

       収まらなかったときは、必ず告げる（GDD 15.3）。もとは返り値を捨てていた
       ので、月送りの記録が撥ねられても画面には何も出なかった。遊ぶ側は収まって
       いるつもりで進み、気づいたときには何年ぶんも失われている――実際に、
       一五八四年まで進めた盤が丸ごと消えた。黙って失うのがいちばん悪い。 */
    setTimeout(async () => {
      const ok = await onSave(g);
      if (ok) return;
      const 訳 = 記録の訳を読む() || "記録できない環境";
      setSavedMsg(訳);                       // 帯には出し続ける（消えない）
      if (告げた訳.current !== 訳) { 告げた訳.current = 訳; setKirokuDame(訳); }
    }, 0);
  }, [g.year, g.month, g.旬, battle]); // eslint-disable-line

  const pf = g.factions[g.player];
  const mine = g.castles.filter((c) => c.faction === g.player);
  const myGens = g.generals.filter((x) => x.faction === g.player);

  /* 地図は二枚を重ねて描く。下＝土地の絵と境と道（ui/zenkoku.js 地図を描く）、上＝名と印の板（下の 図を描く）。
     どちらも画面より少し広く描いておき、指が動いているあいだは、一コマに一度、貼り直すだけにする。名の置き方を決め直すのは、画面の中身が変わったとき・
     板の余りが減ったとき・縮尺が二割より変わったとき・拡げ縮めが止まったときだけ。
     遊ぶ人の申し出：「全国マップですが非常にいいと思います。しかし、重すぎますね。もう少し軽くしてください」 */
  const drawRef = useRef(null), 手Ref = useRef(null), 画面の寸 = useRef([0, 0]); if (!手Ref.current) 手Ref.current = 描き手(drawRef);
  /* 名・印・軍・国の名など、土地の上に載せるもの。外＝画面の外へどれだけ余分に描くか（画面の目）。yield は、裏で描くときに手を休める所（ui/zenkoku.js 板を貼る） */
  const 図を描く = function* (ctx, 見, W, H, 外, 新) {
    const { x: vx, y: vy, s } = 見, S = (wx, wy) => [(wx - vx) * s + W / 2, (wy - vy) * s + H / 2];
    const 内か = (x, y, 幅 = 90, 丈 = 60) => x > -外 - 幅 && x < W + 外 + 幅 && y > -外 - 丈 && y < H + 外 + 丈;
    // 版図。土地はいちばん近い城の家に属するものとして塗り分ける。
    // 境目がはっきり出るので、誰がどこを持つかが一目で分かる。
    if (!新) {
      const cell = 20;
      ctx.save();
      ctx.globalAlpha = 0.19;
      const cs = g.castles.map((c) => ({ x: c.x, y: c.y, col: g.factions[c.faction].color,
        w: 1 + Math.sqrt(c.koku / 10000) * 0.34 }));
      for (let sy = 0; sy < H; sy += cell) {
        for (let sx = 0; sx < W; sx += cell) {
          const wx = (sx + cell / 2 - W / 2) / s + vx, wy = (sy + cell / 2 - H / 2) / s + vy;
          let best = null, bd = 1e9;
          for (const c of cs) {
            const d2 = Math.hypot(c.x - wx, c.y - wy) / c.w;
            if (d2 < bd) { bd = d2; best = c; }
          }
          if (!best || bd > 230) continue;         // 遠すぎる土地は誰のものでもない
          ctx.fillStyle = best.col;
          ctx.fillRect(sx, sy, cell + 1, cell + 1);
        }
      }
      ctx.restore();
    }
    /* 名札を書く（GDD 13.1）。

       もとは名の後ろに白い帯を敷いていた。帯は ctx.measureText で幅を測り、
       fillRect で四角を塗り、そのあと fillText で字を置く――という三手であって、
       字の置きどころが少しでも変われば帯だけが取り残される。実際に取り残された。
       間柄の印（下の「属・臣・盟・侵」）で ctx.textAlign を "center" に立てたまま
       戻していなかったので、それ以降の城名だけが左へ半分ずれ、白帯が右に残った。

       帯をやめ、字そのものを白く縁取る。縁は字と同じ字形から描かれるので、
       ずれようがない。地図も透けて見えるようになる。
       揃えと下端は、書くたびに必ず言い直す。前に誰が何を立てたかに拠らない。 */
    const 名札 = (t, x, y, 色, 縁太 = 3.2, 揃 = "center", 下 = "alphabetic") => {
      ctx.textAlign = 揃; ctx.textBaseline = 下;
      ctx.lineJoin = "round"; ctx.miterLimit = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.92)"; ctx.lineWidth = 縁太;
      ctx.strokeText(t, x, y);
      ctx.fillStyle = 色; ctx.fillText(t, x, y);
    };

    // 旧国の名。盤の外の国は薄く添えるにとどめる。
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    if (!新) for (const q of KUNI_LABELS) {      // 新しい地図では、城と町の名を置いたあとの空きに置く（下の「国の名」）
      const [a, b2] = S(q.x, q.y);
      if (a < -60 || a > W + 60 || b2 < -40 || b2 > H + 40) continue;
      const sz = Math.round(clamp(15 + s * 9, 14, 30));
      ctx.font = `${sz}px 'Hiragino Mincho ProN',serif`;
      ctx.fillStyle = q.on ? `rgba(96,86,66,${clamp(0.20 + s * 0.16, 0.2, 0.42)})`
        : `rgba(140,134,120,${clamp(0.12 + s * 0.08, 0.12, 0.24)})`;
      ctx.fillText(q.name, a, b2);
    }
    /* 郡の名（郡の導入の段階一）。寄せたときだけ、郡の地点に薄く添える。
       郡は六百を越えるので、遠目に出すと図が字で埋まる。城の名より控えめにし、
       色は旧国の名と同じ筋にする（国の中の区切りであることが見て取れるように）。 */
    if (新 && s > 3) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; const 字高 = Math.round(clamp(7 + s * 1.3, 11, 16)); ctx.font = `${字高}px 'Hiragino Mincho ProN','IPAPMincho',serif`; ctx.lineJoin = "round";
      const 濃 = clamp(0.45 + (s - 3) * 0.3, 0.45, 0.9), 置いた = [];
      for (const q of 郡の地点ら) {
        const [a, b2] = S(q.x, q.y); if (!内か(a, b2, 50, 20)) continue; const 半 = ctx.measureText(q.名).width / 2 + 3, 枠 = [a - 半, b2 - 字高 / 2 - 1, a + 半, b2 + 字高 / 2 + 1];
        if (置いた.some((o) => o[0] < 枠[2] && 枠[0] < o[2] && o[1] < 枠[3] && 枠[1] < o[3])) continue; 置いた.push(枠);
        ctx.lineWidth = 2.6; ctx.strokeStyle = `rgba(34,28,12,${0.5 * 濃})`; ctx.strokeText(q.名, a, b2); ctx.fillStyle = `rgba(250,244,214,${濃})`; ctx.fillText(q.名, a, b2);
      }
      ctx.textBaseline = "alphabetic"; yield;
    }
    if (!新 && s > 1.3) {
      /* 郡の境（目安）。村の点から引いた線なので、細い点線で控えめに引く。
         同じ郡を城ごとに分けた所は、さらに細かい点で見分ける。 */
      ctx.save();
      ctx.lineWidth = 1;
      for (const 分け目 of [false, true]) {
        ctx.strokeStyle = `rgba(78,62,40,${clamp(0.3 + (s - 1.3) * 0.2, 0.3, 0.62) * (分け目 ? 0.8 : 1)})`;
        ctx.lineWidth = 分け目 ? 1 : 1.3;
        ctx.setLineDash(分け目 ? [1.5, 3] : [6, 3]);
        ctx.beginPath();
        const wx0 = vx - W / 2 / s, wx1 = vx + W / 2 / s, wy0 = vy - H / 2 / s, wy1 = vy + H / 2 / s;
        for (const l of 郡の境の線ら) {
          if (l.分け目 !== 分け目 || l.x1 < wx0 || l.x0 > wx1 || l.y1 < wy0 || l.y0 > wy1) continue;
          const [a0, b0] = S(l.ps[0], l.ps[1]);
          ctx.moveTo(a0, b0);
          for (let i = 2; i < l.ps.length; i += 2) { const [a, b2] = S(l.ps[i], l.ps[i + 1]); ctx.lineTo(a, b2); }
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `${Math.round(clamp(8 + s * 1.8, 11, 15))}px 'Hiragino Mincho ProN',serif`;
      // 地の色の上でも読めるよう、白く細く縁取る（城の名札より薄く）
      const 濃 = clamp(0.3 + (s - 1.3) * 0.3, 0.3, 0.62);
      ctx.lineJoin = "round"; ctx.lineWidth = 2.4;
      ctx.strokeStyle = `rgba(255,255,255,${濃 * 0.8})`;
      ctx.fillStyle = `rgba(96,86,66,${濃 + 0.12})`;
      /* 名どうしが重なるところ（美濃の西のように郡の細かい所）は、大きな郡を先に置き、
         重なる名は出さない。寄せれば間が開いて、隠れていた名も出てくる。 */
      const 置いた = [], 字高 = Math.round(clamp(8 + s * 1.8, 11, 15));
      for (const q of 郡の地点ら) {
        const [a, b2] = S(q.x, q.y);
        if (a < -50 || a > W + 50 || b2 < -20 || b2 > H + 20) continue;
        const 半 = ctx.measureText(q.名).width / 2 + 3;
        const 枠 = [a - 半, b2 - 字高 / 2 - 1, a + 半, b2 + 字高 / 2 + 1];
        if (置いた.some((o) => o[0] < 枠[2] && 枠[0] < o[2] && o[1] < 枠[3] && 枠[1] < o[3])) continue;
        置いた.push(枠);
        ctx.strokeText(q.名, a, b2);
        ctx.fillText(q.名, a, b2);
      }
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";   // 立てたら戻す
    }
    // 海と湖の名
    ctx.fillStyle = 新 ? `rgba(226,240,246,${clamp(0.4 + s * 0.14, 0.4, 0.72)})` : `rgba(70,104,128,${clamp(0.3 + s * 0.2, 0.3, 0.6)})`;
    for (const q of SEA_LABELS) {
      if (新) break;
      const [a, b2] = S(q.x, q.y);
      if (a < -60 || a > W + 60 || b2 < -40 || b2 > H + 40) continue;
      ctx.font = `${Math.round(clamp(13 + s * 6, 12, 22))}px 'Hiragino Mincho ProN',serif`;
      ctx.fillText(q.name, a, b2);
    }
    ctx.textAlign = "left";
    const 川の名を書く = (空くか) => {
      ctx.textAlign = "center"; ctx.font = "12px 'Hiragino Mincho ProN','IPAPMincho',serif"; ctx.lineJoin = "round"; ctx.lineWidth = 2.6;
      for (const r of 川の名ら()) { const [a, b2] = S(r.x, r.y); if (!内か(a, b2)) continue; const 半 = ctx.measureText(r.名).width / 2, 横 = Math.abs(Math.cos(r.角)) * 半 + 7, 縦 = Math.abs(Math.sin(r.角)) * 半 + 7; if (!空くか([a - 横, b2 - 縦 - 4, a + 横, b2 + 縦 - 4])) continue; ctx.save(); ctx.translate(a, b2); ctx.rotate(r.角); ctx.strokeStyle = "rgba(16,48,70,.55)"; ctx.strokeText(r.名, 0, -5); ctx.fillStyle = "rgba(206,232,246,.96)"; ctx.fillText(r.名, 0, -5); ctx.restore(); }
      ctx.textAlign = "left";
    };
    if (!新 && s > 0.72) {
      ctx.font = "13px 'Hiragino Mincho ProN',serif"; ctx.fillStyle = "rgba(56,96,124,.9)";
      for (const r of RIVERS) {
        const p = r.pts[Math.floor(r.pts.length / 2)];
        const [a, b2] = S(p[0] + 8, p[1]);
        ctx.fillText(r.name, a, b2);
      }
    }
    const 号令の札 = (号, x, y, 大) => { const 字 = 号.主 === g.player ? "号令" : `${((g.factions[号.主] || {}).name || "").replace(/家$/, "")}の号令`; ctx.font = "700 11px 'Hiragino Sans',sans-serif"; return { 字, 左: x + 大 + 9, 上: y - 大 - 26, 幅: ctx.measureText(字).width + 12 }; };
    const 軍ら = [], 塞 = [], 印所 = (c) => (新 ? 印は(c) : c), 城へ = (c) => { const q = 印所(c); return S(q.x, q.y); };      // 城へ＝その城の印の、画面の上の所
    /* まだ城で出陣の支度をしている軍（キャンペーン。core/toki.js）は「支度」と書く。よその家の支度は城の内のことで、外からは
       見えない。急報が届くまでは印を出さず、その兵は城の兵の数に入れておく（数が急に減って、支度と知れてしまわないように） */
    const 伏せた兵 = new Map();
    for (const a of [...g.armies, ...荷の印ら(g)]) {
      if (!支度が知れるか(g, a)) { 伏せた兵.set(a.at, (伏せた兵.get(a.at) || 0) + a.men); continue; }
      const 支度 = 支度中か(a), 数 = a.荷 ? `${fmt(a.荷)}石` : !支度 || 敵の兵が分かるか(g, a) || 同じ旗の下(g, g.player, a.faction) ? fmt(a.men) : "";
      const n0 = nodeById(a.path[0]), n1 = a.path.length > 1 ? nodeById(a.path[1]) : n0;
      const 所 = 新 && a.path.length > 1 ? 道の上(a.path[0], a.path[1], a.prog) : null;
      const p0 = 印所(n0), p1 = 印所(n1), [ax, ay] = 所 ? S(所.x, 所.y) : S(p0.x + (p1.x - p0.x) * a.prog, p0.y + (p1.y - p0.y) * a.prog);
      const col = g.factions[a.faction].color;
      /* 在陣の軍は行き先を持たない（落とした城に留まっている）。
         破線を引く先が無いので、そこだけ飛ばす。印は城の上に重なる。 */
      const dst = a.target ? nodeById(a.target) : null;
      if (dst) {
        const [dx2, dy2] = S(dst.x, dst.y);
        /* 号令で動く軍の道は朱で引く（GDD 12.5）。諸家の手が一つの城へ寄せていくのが、
           地図を見ただけで読めるように。家の色の破線のままでは、ほかの出陣と見分けがつかなかった。 */
        if (a.号令) { ctx.strokeStyle = "rgba(176,72,60,0.82)"; ctx.setLineDash([7, 4]); ctx.lineWidth = 2.6; }
        else { ctx.strokeStyle = col + "77"; ctx.setLineDash([5, 5]); ctx.lineWidth = 2; }
        ctx.beginPath(); ctx.moveTo(ax, ay);
        if (新) { const 手 = 行く手(a.path, a.prog, (id) => 印所(nodeById(id))); ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 5; ctx.setLineDash([]); for (const q of 手) ctx.lineTo(...S(q[0], q[1])); ctx.lineJoin = "round"; ctx.stroke(); ctx.strokeStyle = a.号令 ? "rgba(176,72,60,.95)" : col; ctx.lineWidth = 3; ctx.setLineDash([7, 4]); }
        else ctx.lineTo(dx2, dy2);
        ctx.stroke(); ctx.setLineDash([]);
      }
      /* 軍は丸、小荷駄は四角の印 */
      const 形 = (r) => { ctx.beginPath(); if (a.荷) ctx.rect(ax - r + 1, ay - r + 1, r * 2 - 2, r * 2 - 2); else ctx.arc(ax, ay, r, 0, 7); ctx.fill(); };
      ctx.fillStyle = "#fff"; 形(11); ctx.fillStyle = col; 形(8.5);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#fff"; ctx.font = "600 10px sans-serif";
      ctx.fillText(a.荷 ? "荷" : a.在陣 ? "陣" : 支度 ? "支" : "軍", ax - 5, ay + 3.5);
      ctx.font = "11px sans-serif";
      /* 城を出たばかり・着いたところ・在陣の軍は、印が城の印の下に隠れ、兵数の字も城の兵数に重なって読めなかった。
         新しい地図では、城の名を置いたあとの空きに書く（下の 名ら）。城に重なる軍には「軍」「陣」の字を添える */
      if (!新) { 名札(支度 ? `支度 ${数}` : 数, ax + 14, ay + 4, "#33332F", 2.6, "left"); continue; }
      const 城で = [n0, n1].find((n) => { const [nx, ny] = 城へ(n); return Math.hypot(nx - ax, ny - ay) < 15; });
      const 城 = 城で && g.castles.find((c) => c.id === 城で.id), [nx, ny] = 城 ? 城へ(城) : [ax, ay];
      軍ら.push({ 番: a.id, x: nx, y: ny, 大: 城 ? 城の丸(城, s) : 11, 城: 城 && s > 0.5 ? 城.id : null, 自: a.faction === g.player, 字: 城 ? `${a.荷 ? "荷" : a.在陣 ? "陣" : 支度 ? "支度" : "軍"} ${数}` : 数 });
    }
    /* 名を、重ならない空きへ少しずらして書く。国の名はその国の内、海の名は海の上にしか置かない（どこも塞がっていれば出さない） */
    const 置いて書く = (q, 国, 字, 大, 隙, 色, 縁, 空くか, 取る) => {
      const [a0, b0] = S(q.x, q.y); if (!内か(a0, b0, 120, 90)) return; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round"; ctx.font = 字; if ("letterSpacing" in ctx) ctx.letterSpacing = `${隙}px`; const 半 = ctx.measureText(q.name).width / 2;
      const 候 = [[0, 0]]; for (const 遠 of 国 === "海" ? [1.1] : [1.3, 2.6, 3.9, 5.2]) for (const [ux, uy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]]) 候.push([ux * 大 * 遠 * 1.2, uy * 大 * 遠]);
      for (const [dx, dy] of 候) {
        const a = a0 + dx, b2 = b0 + dy, r = [a - 半 - 2, b2 - 大 * .9, a + 半 + 2, b2 + 大 * .18]; if (!空くか(r)) continue; if ((dx || dy) && !国の内か(国, (a - W / 2) / s + vx, (b2 - 大 * .35 - H / 2) / s + vy)) continue; 取る(r);
        if (縁) { ctx.lineWidth = 3.4; ctx.strokeStyle = 縁; ctx.strokeText(q.name, a, b2); } ctx.fillStyle = 色; ctx.fillText(q.name, a, b2); break;
      }
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    };
    const 国の名を置く = (空くか, 取る) => { const 高 = clamp(12 + s * 6, 13, 27), 隙 = Math.round(clamp(1 + s * 4, 2, 16)); for (const q of KUNI_LABELS) { const 濃 = (q.on ? 1 : 0.7) * (s < 3 ? 1 : clamp(1 - (s - 3) / 5, 0.45, 1)); 置いて書く(q, q.name, `${高.toFixed(0)}px 'Hiragino Mincho ProN','IPAPMincho',serif`, 高, 隙, `rgba(255,250,228,${0.94 * 濃})`, `rgba(38,30,14,${0.6 * 濃})`, 空くか, 取る); } };
    /* 名の置き場（ui/zenkoku.js 名を置く） */
    const 輪細 = 新 ? clamp(s / 0.7, 0.42, 1) : 1;      // 全国を一目で見る眺めでは、印の縁と輪も細くする（土地の色が隠れないように）
    const 丸 = (c) => (新 ? 城の丸(c, s) : clamp(4.4 + Math.sqrt(c.koku / 10000) * 1.5, 4.4, 11)), 町所 = 新 ? 町の所ら(g.castles, TOWNS, s) : null, 城高 = Math.round(clamp(11 + s * 3, 11, 15)), 手勢 = new Map();
    for (const q of g.generals) if (q.at && !q.captive) { const k = q.at + "|" + q.faction; 手勢.set(k, (手勢.get(k) || 0) + q.retinue); }
    const 兵の数 = (c) => c.local + (手勢.get(c.id + "|" + c.faction) || 0) + (伏せた兵.get(c.id) || 0);      // 城ごとに武将を全員なめず、一度で数えておく
    /* 自家との間柄（城の右下の小さな印）。数は印の右へずらして置く */
    const 間柄 = new Map(), 間柄の印 = (f) => { if (f === g.player) return null; if (!間柄.has(f)) { const rel = relOf(g, g.player, f); 間柄.set(f, ["従属", "臣従", "同盟", "不可侵"].includes(rel.state) || 朝敵か(g, f)); } return 間柄.get(f); };
    for (const 号 of 新 ? g.号令 || [] : []) { const c = g.castles.find((q) => q.id === 号.的); if (!c) continue; const [x, y] = 城へ(c), { 左, 上, 幅 } = 号令の札(号, x, y, 丸(c)); 塞.push([左 - 1, 上 - 1, 左 + 幅 + 1, 上 + 19, "号令"]); }
    /* 本城・囲まれた城・家ごとの間柄の印は、先に一度だけ調べておく（城ごとに武将を全員なめると、描き直すたびに手間がかさむ） */
    const 本 = new Set(g.generals.filter((q) => q.lord && !q.captive).map((q) => `${q.at}|${q.faction}`)), 囲 = new Set(g.sieges.map((sg) => sg.castleId)), 輪ら = new Map();
    const 名ら = 新 ? (() => {
      return 名を置く(ctx, { 塞, 軍ら, 城出す: s > 0.5, 軍は必ず: s > 1.7, 城ら: g.castles.map((c) => { const [x, y] = 城へ(c), 大 = 丸(c), 輪 = (g.号令 || []).some((号) => 号.的 === c.id) ? 14 : 0; return { c, x, y, 大: 大 + 輪, 兵: s > 1.05 ? fmt(兵の数(c)) : "", 札: !輪 && 大 >= 6.2 && 間柄の印(c.faction) }; }), 町ら: s < 0.9 ? [] : TOWNS.map((t) => { const 印 = 町所.get(t.id), [x, y] = S(印.x, 印.y); return { id: t.id, 名: t.name, x, y, r: 町の様子(g, t).誼 ? 5.6 : 4.6 }; }),
        重み: (c) => (sel === c.id ? 1e9 : 0) + (c.faction === g.player ? 1e7 : 0) + (本.has(`${c.id}|${c.faction}`) ? 1e6 : 0) + c.koku, 必: (c) => s > 0.9 && (sel === c.id || c.faction === g.player), 城字: `600 ${城高}px 'Hiragino Sans',sans-serif`, 城高, 兵字: "11px sans-serif", 町字: "11.5px 'Hiragino Sans',sans-serif", 兵出す: s > 1.05, 町出す: s > 1.9, 枠外: (x, y) => 内か(x, y, 70, 40), 国を: s < 1.1 ? 国の名を置く : null });
    })() : null;
    yield; let 数 = 0;
    /* 海の名・川の名（寄った眺めでは国の名も）。城と町の名に重ならない空きへ置く */
    if (新) {
      if (s >= 1.1) 国の名を置く(名ら.空くか, 名ら.取る); const 海高 = Math.round(clamp(13 + s * 6, 12, 22));
      for (const q of SEA_LABELS) 置いて書く(q, "海", `${海高}px 'Hiragino Mincho ProN','IPAPMincho',serif`, 海高, 2, `rgba(226,240,246,${clamp(0.5 + s * 0.14, 0.5, 0.8)})`, null, 名ら.空くか, 名ら.取る);
      if (s > 1.5) 川の名を書く(名ら.空くか); ctx.textAlign = "left"; yield;
    }
    /* 特殊勢力（GDD 5.4 / 13.1）。
       これまではどの町も同じ灰色の点で、名を読まねば湊か寺社か分からなかった。
       種ごとの形にし、誼を通じた家があればその家の色で塗る。 */
    for (const t of TOWNS) {
      if (新 && s < 0.9 && townSel !== t.id) continue;
      /* 町の座標は lon/lat のままで、x/y は入っていない（paths.js が別に
         NODES へ写しているだけである）。そのため S(t.x, t.y) は NaN を返し、
         町は一つも描かれていなかった。印を種ごとの形にしても、
         そもそも描かれていなければ意味がない。ここで地図の座標へ直す。 */
      const 印 = 町所 ? 町所.get(t.id) : 町の印の位置(t, g.castles, px, py);
      const [x, y] = S(印.x, 印.y);
      if (!内か(x, y)) continue;
      if (++数 % 8 === 0) yield;
      const 様 = 町の様子(g, t);
      // 城より控えめにする。町は城の合間にあるので、同じ重さで描くと図が煩い。
      const r = 様.誼 ? 5.6 : 4.6;
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      ctx.beginPath(); ctx.arc(x + 0.8, y + 1.2, r + 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, r + 2.4, 0, 7); ctx.fill();
      if (様.誼) {                              // 誼を通じた家があれば、その色の輪をかける
        ctx.strokeStyle = 様.色; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(x, y, r + 2.4, 0, 7); ctx.stroke();
      }
      if (townSel === t.id) {
        ctx.strokeStyle = 様.色; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(x, y, r + 8, 0, 7); ctx.stroke();
      }
      drawTownMark(ctx, t.kind, x, y, r, 様.色);
      /* 町の名は、寄せたときだけ出す。城の名札と重なって図が読めなくなるからである。
         印そのものは遠目にも出しておく。何かがそこに在る、とだけ分かればよい。 */
      if (新 ? (名ら.町.has(t.id) || townSel === t.id) : s > 0.85) {
        ctx.font = "11.5px 'Hiragino Sans',sans-serif";
        名札(t.name, x, y + r + 15, "#4A4840", 3.0);
        if (s > (新 ? 3.4 : 1.45)) {
          ctx.font = "10px sans-serif";
          名札(`（${t.kind}${様.主名 ? `・${様.主名}` : ""}）`, x, y + r + 27, U.dim, 2.8);
        }
      }
    }
    // 城。石高の大きさを丸の大きさで表し、囲まれていれば赤い環を添える。
    for (const c of g.castles) {
      const [x, y] = 城へ(c);
      if (!内か(x, y)) continue;
      if (++数 % 8 === 0) yield;
      const col = g.factions[c.faction].color;
      const big = 丸(c);
      const besieged = 囲.has(c.id);
      if (sel === c.id) {
        ctx.strokeStyle = col; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(x, y, big + 11, 0, 7); ctx.stroke();
      }
      if (besieged) {
        ctx.strokeStyle = "rgba(176,72,60,0.85)"; ctx.lineWidth = 2.4; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(x, y, big + 7, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.fillStyle = "rgba(0,0,0,0.16)"; ctx.beginPath(); ctx.arc(x + 1, y + 1.5, big + 3.2 * 輪細, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, big + 3.0 * 輪細, 0, 7); ctx.fill();
      // 家紋。小さすぎると潰れるので、遠目には色の丸で示す。
      const mon = (g.factions[c.faction] || {}).mon;
      if (mon && big >= 6.5) drawMon(ctx, mon, x, y, big, col, "#fff");
      else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, big * 0.82, 0, 7); ctx.fill(); }
      /* 間柄の印（GDD 12.1 / 12.2）。自家との結びを、城の下に小さな帯で示す。
         青＝不可侵、緑＝同盟、金の帯＝こちらの旗の下（従属・臣従）、
         金の枠＝こちらが膝を屈している相手。地図を見ただけで境が読める。 */
      if (c.faction !== g.player) {
        if (!輪ら.has(c.faction)) 輪ら.set(c.faction, (() => {
        const rel = relOf(g, g.player, c.faction);
        const 下 = ["従属", "臣従"].includes(rel.state) ? (主家(g, g.player, c.faction) === g.player ? "下" : "上") : null;
        const 印 = 下 === "下" ? { c: "#C8A44A", t: rel.state === "臣従" ? "臣" : "属" }
          : 下 === "上" ? { c: "#8A6B3A", t: rel.state === "臣従" ? "臣" : "属" }
          : rel.state === "同盟" ? { c: "#3E7A3A", t: "盟" }
          : rel.state === "不可侵" ? { c: "#4A6E8A", t: "侵" }
          /* 朝敵（惣無事令を拒んだ家。GDD 12.5）。朱の輪と「朝」の印。
             惣無事令を発しても地図が何も変わらず、誰が拒んだのか戦国記を開かねば分からなかった。 */
          : 朝敵か(g, c.faction) ? { c: "#B0483C", t: "朝" }
          : null;
        return { 印, 下 };
        })());
        const { 印, 下 } = 輪ら.get(c.faction);
        if (印) {
          // 城を囲む輪。旗の下（従属・臣従）は太く、誼（同盟・不可侵）は細く。朝敵は朱の太めの破線。
          ctx.strokeStyle = 印.c; ctx.lineWidth = (下 ? 3.0 : 印.t === "朝" ? 2.6 : 2.0) * 輪細;
          if (!下) ctx.setLineDash(印.t === "朝" ? [5, 2.6] : [3.2, 2.6]);
          ctx.beginPath(); ctx.arc(x, y, big + 5.6 * 輪細, 0, 7); ctx.stroke();
          ctx.setLineDash([]);
          if (big >= 6.2) {                          // 近づけば字を添える
            const bx = x + big + 4.6, by = y + big + 3.2;
            ctx.fillStyle = 印.c;
            ctx.beginPath(); ctx.arc(bx, by, 5.4, 0, 7); ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "700 7.4px system-ui, sans-serif";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(印.t, bx, by + 0.4);
            ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";   // 立てたら戻す
          }
        }
      }
      // 本城には金の輪をつける
      const isSeat = 本.has(`${c.id}|${c.faction}`);
      if (isSeat) {
        ctx.strokeStyle = "#C8A44A"; ctx.lineWidth = 1.8 * 輪細;
        ctx.beginPath(); ctx.arc(x, y, big + 4.2 * 輪細, 0, 7); ctx.stroke();
      }
      if (s > 0.5) {
        ctx.font = `600 ${Math.round(clamp(11 + s * 3, 11, 15))}px 'Hiragino Sans',sans-serif`;
        if (!新) 名札(c.name, x, y - big - 9, "#2A2A28", 3.4); else { const n = 名ら.城.get(c.id); if (n) 名札(c.name, n[0], n[1], "#22201A", 3.6, n[2]); }
      }
      if (s > 1.05) {
        const men = 兵の数(c);
        ctx.font = "11px sans-serif";
        if (!新) 名札(`${fmt(men)}`, x + big + 5, y + 12, col, 2.6, "left"); else { const n = 名ら.兵.get(c.id); if (n) 名札(`${fmt(men)}`, n[0], n[1], col, 2.8, n[2]); }
      }
    }
    yield; if (新) { ctx.font = "11px sans-serif"; for (const q of 軍ら) { const n = 名ら.軍.get(q.番); if (n) 名札(q.字, n[0], n[1], "#33332F", 2.8, n[2]); } ctx.textAlign = "left"; }
    /* 号令の的（GDD 12.5）。号令を受けている城に朱の二重の輪と「号令」の札を立てる。
       諸家の手（号令の軍）の朱の道が、この城へ寄り集まる。 */
    for (const 号 of (g.号令 || [])) {
      const c = g.castles.find((q) => q.id === 号.的);
      if (!c) continue;
      const [x, y] = 城へ(c);
      const big = 丸(c);
      ctx.strokeStyle = "rgba(176,72,60,0.95)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, big + 10, 0, 7); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, big + 15, 0, 7); ctx.stroke();
      const { 字, 左: tx, 上: ty, 幅: w } = 号令の札(号, x, y, big);
      ctx.fillStyle = "rgba(176,72,60,0.96)";
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, ty, w, 18, 4) : ctx.rect(tx, ty, w, 18); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(字, tx + 6, ty + 9.5);
      ctx.textBaseline = "alphabetic";
    }
  };
  const 小図を描く = (見, W, H) => {
    const mv = miniRef.current; if (!mv) return;
    /* 小図の寸法は札に合わせる（畳んだり、狭い画面で縮んだりする）。
       決め打ちで百三十にしていたので、縮めた札の中で絵がはみ出していた。 */
    const 幅 = Math.max(40, Math.round(mv.clientWidth || 112)), 高 = Math.max(40, Math.round(mv.clientHeight || 120)), mc = mv.getContext("2d"), 引き = 地図は整ったか() && 引きの絵(), 種 = `${幅}|${高}|${引き ? 1 : 地図は読めぬか() ? 2 : 0}`;
    if (mv.width !== 幅 || mv.height !== 高) { mv.width = 幅; mv.height = 高; }
    /* 下の絵は大きい（千八百五十の千九百五十）ので、小図の寸法に縮めたものを一度だけ作っておく */
    let 地 = 手Ref.current.小図; if (!地 || 地.種 !== 種) {
      const cv = 地 ? 地.cv : document.createElement("canvas"); cv.width = 幅; cv.height = 高; const c = cv.getContext("2d"); 手Ref.current.小図 = 地 = { cv, 種 };
      if (引き) c.drawImage(引き, 0, 0, 引き.width, 引き.height, 0, 0, 幅, 高); else if (地図は読めぬか()) c.drawImage(古い下絵(), 0, 0, MAPW, MAPH, 0, 0, 幅, 高); else { c.fillStyle = "#4A7496"; c.fillRect(0, 0, 幅, 高); }
    }
    mc.clearRect(0, 0, 幅, 高); mc.drawImage(地.cv, 0, 0); const k = 幅 / MAPW;
    mc.strokeStyle = "#fff"; mc.lineWidth = 2;
    mc.strokeRect((見.x - W / 2 / 見.s) * k, (見.y - H / 2 / 見.s) * k, (W / 見.s) * k, (H / 見.s) * k);
  };
  /* 検分と試験のための覗き口（BattleScreen の window.__合戦 と同じ趣である）。
     地図のどこを見ているかが分からねば、盤の上の一点を押す検めが書けない。 */
  const 覗かせる = ({ x, y, s }) => { const [W, H] = 画面の寸.current; if (typeof window !== "undefined") window.__地図 = { 見: { x, y, s }, 画面: (wx, wy) => [(wx - x) * s + W / 2, (wy - y) * s + H / 2], 幅: W, 高: H }; };
  /* 軽＝指の動きのあいだの一コマ（名の板は、使えるかぎり使い回す） */
  const draw = (軽 = false) => {
    const cv = cvRef.current, wrap = wrapRef.current; if (!cv || !wrap) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = wrap.clientWidth, H = wrap.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    画面の寸.current = [W, H]; const 新 = 地図は整ったか(), 見 = 新 ? 目に合わせる(眺Ref.current, dpr) : 眺Ref.current, ctx = cv.getContext("2d"); 覗かせる(見);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingQuality = "high";
    if (新) { 地図を描く(ctx, 見, W, H, dpr, g, 軽); 板を貼る(手Ref.current, ctx, 見, W, H, dpr, 軽, (c, v, 外) => 図を描く(c, v, W, H, 外, true)); }
    else if (!地図は読めぬか()) { 地図を待つ(ctx, 見, W, H); return; }
    else { ctx.drawImage(古い下絵(), -見.x * 見.s + W / 2, -見.y * 見.s + H / 2, MAPW * 見.s, MAPH * 見.s); for (const _ of 図を描く(ctx, 見, W, H, 0, false)); }
    小図を描く(見, W, H);
  };
  drawRef.current = draw;
  /* 眺めを動かす。一度に＝釦で飛ぶとき（すぐに、名の置き方から描き直す）。指や輪で動くあいだは貼り直すだけにし、止まってから、要るときだけ名を置き直す */
  const 動かす = (v, 一度に = false) => { 眺Ref.current = v; if (一度に) { 手Ref.current.すぐ(); return; } 覗かせる(v); 手Ref.current.動いた(); };
  const [, 地図の版] = useState(0);
  useEffect(() => {
    地図の報せ((種) => { if (種 === "元") 地図の版((n) => n + 1); else 手Ref.current.軽く(); }); 地図を取り寄せる();
    return () => { 地図の報せ(null); 手Ref.current.去る(); };
  }, []); // eslint-disable-line
  useEffect(() => { draw(); });
  useEffect(() => {
    const on = () => drawRef.current();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  // 地図のドラッグが端末のスクロールや引っ張り更新に伝わらないようにする
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const block = (e) => { if (e.target === cvRef.current) e.preventDefault(); };
    el.addEventListener("touchmove", block, { passive: false });
    el.addEventListener("touchstart", block, { passive: false });
    return () => { el.removeEventListener("touchmove", block); el.removeEventListener("touchstart", block); };
  }, []);

  // 地図の操作は、地図そのもの（canvas）を触ったときだけ受け付ける。
  // シートやボタンの押下が地図に伝わって選択が解除されるのを防ぐ。
  const onDown = (e) => {
    if (e.target !== cvRef.current) { drag.current = null; return; }
    const view = 眺Ref.current;
    // 二本指なら拡げ縮め。地図に指を二本置いたときの当然の振る舞いである。
    if (e.touches && e.touches.length === 2) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const r = wrapRef.current.getBoundingClientRect();
      const mx = (t1.clientX + t2.clientX) / 2 - r.left - r.width / 2;
      const my = (t1.clientY + t2.clientY) / 2 - r.top - r.height / 2;
      drag.current = {
        pinch: true, moved: 99,
        d0: Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY),
        s0: view.s, vx: view.x, vy: view.y,
        wx: mx / view.s + view.x, wy: my / view.s + view.y,   // 指の間にある土地
      };
      return;
    }
    const p = e.touches ? e.touches[0] : e;
    drag.current = { x: p.clientX, y: p.clientY, vx: view.x, vy: view.y, moved: 0 };
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    if (d.pinch) {
      if (!e.touches || e.touches.length < 2) return;
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dd = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      if (!d.d0 || !dd) return;
      const r = wrapRef.current.getBoundingClientRect();
      const mx = (t1.clientX + t2.clientX) / 2 - r.left - r.width / 2;
      const my = (t1.clientY + t2.clientY) / 2 - r.top - r.height / 2;
      const ns = clamp(d.s0 * (dd / d.d0), 0.28, 12);
      // 指の間にある土地が動かないように、見ている中心をずらす
      動かす({ x: d.wx - mx / ns, y: d.wy - my / ns, s: ns });
      return;
    }
    const p = e.touches ? e.touches[0] : e;
    const dx = p.clientX - d.x, dy = p.clientY - d.y;
    d.moved = Math.max(d.moved, Math.hypot(dx, dy));
    const s = 眺Ref.current.s; 動かす({ x: d.vx - dx / s, y: d.vy - dy / s, s });
  };
  // 指の追跡が断たれたとき（着信・画面の切り替えなど）。掴んだままにしない。
  const onCancel = () => { drag.current = null; };
  const 当たる城 = (wx, wy, 限) => { let hit = null, best = 限; const 新 = 地図は整ったか(); for (const c of g.castles) { const q = 新 ? 印は(c) : c, dd = Math.hypot(q.x - wx, q.y - wy); if (dd < best) { best = dd; hit = c.id; } } return [hit, best]; };      // 押した所にいちばん近い城（印の描いてある所で見る）
  const onUp = (e) => {
    const d = drag.current; drag.current = null;
    if (!d || d.moved > 6 || e.target !== cvRef.current) return;
    const wrap = wrapRef.current, r = wrap.getBoundingClientRect(), view = 眺Ref.current;
    const p = e.changedTouches ? e.changedTouches[0] : e;
    const wx = (p.clientX - r.left - r.width / 2) / view.s + view.x;
    const wy = (p.clientY - r.top - r.height / 2) / view.s + view.y;
    let [hit, best] = 当たる城(wx, wy, 26 / view.s);
    // 特殊勢力を押したら、その帳を開く（城より狭い当たり）
    let ht = null, bt = 20 / view.s; const 町所 = 地図は整ったか() ? 町の所ら(g.castles, TOWNS, view.s) : null;
    for (const t of TOWNS) {
      if (町所 && view.s < 0.9 && townSel !== t.id) continue;      // 描いていない印は押せない
      const 印 = 町所 ? 町所.get(t.id) : 町の印の位置(t, g.castles, px, py);
      const dd = Math.hypot(印.x - wx, 印.y - wy);
      if (dd < bt) { bt = dd; ht = t.id; }
    }
    if (hit && 町所 && ht && bt < best) hit = null;      // 新しい地図では、町の印が城のすぐ脇に来る。押した所に近いほうを取る
    /* 道を行く軍の印を押したら、その軍の帳を開く（GDD 7.3）。

       城より狭い当たりで、風雲モードでは城を外したときだけ見る。在陣の軍は城の上に重なっているので、城の帳の「この城に在る軍」が
       受け持つ。キャンペーンでは、街道の軍へ下知を出せるので（govern/gunrei.js）、城の印のそばを行く軍も押せるよう、押した所に
       近いほうを開く（城の上の軍は城の印と同じ所にあるので、城の帳が開く） */
    let ha = null, ba = 18 / view.s;
    for (const a of [...g.armies, ...荷の印ら(g)]) {
      if (!支度が知れるか(g, a)) continue;            // 地図に出していない軍
      const n0 = nodeById(a.path[0]);
      const n1 = a.path.length > 1 ? nodeById(a.path[1]) : n0;
      if (!n0 || !n1) continue;
      const 所 = 地図は整ったか() && a.path.length > 1 ? 道の上(a.path[0], a.path[1], a.prog) : null;      // 新しい地図では、印は道の曲がりの上に描いてある
      const p0 = 地図は整ったか() ? 印は(n0) : n0, p1 = 地図は整ったか() ? 印は(n1) : n1, axw = 所 ? 所.x : p0.x + (p1.x - p0.x) * a.prog, ayw = 所 ? 所.y : p0.y + (p1.y - p0.y) * a.prog;
      const dd = Math.hypot(axw - wx, ayw - wy);
      if (dd < ba) { ba = dd; ha = a.id; }
    }
    if (十日刻みか(g) && ha && ba < best - 0.5 / view.s && (!ht || ba < bt)) { hit = null; ht = null; }
    if (hit) { setSel(hit); setTownSel(null); setTab("内政"); return; }
    if (ht) { setTownSel(ht); setSel(null); set軍sel(null); return; }
    if (ha) { set軍sel(ha); setSel(null); setTownSel(null); return; }
    setSel(null); setTownSel(null); set軍sel(null);
  };
  /* 風雲モード（大名になる前）の地図の押し。地図は見るだけだが、城を押せば、その城の様子を開く（遊ぶ人の申し出：
     「風雲モードですが、少なくとも自家の情報(城を押して情報が見れる)はわかるようにしたいです」。初めは自家の城だけにしていたが、
     よその家の城も読むだけで開けるようにした）。開くのは城の帳の上の段（城主・石高・兵数・兵糧・城防・所属武将など）だけで、
     下知の欄は出さない（ui/CastleSheet.jsx 見るだけ）。よその家の城の内情は、キャンペーンと同じ決まり（家が偵察しているか）で伏せる。
     町と軍は、これまでどおり押しても開かない。当たりは上の onUp と同じ（指の幅ぶん。引きずったあとは開かない） */
  const 風雲の押し = (e) => {
    const d = drag.current; drag.current = null;
    if (!d || d.moved > 6 || e.target !== cvRef.current) return;
    const wrap = wrapRef.current, r = wrap.getBoundingClientRect(), view = 眺Ref.current;
    const p = e.changedTouches ? e.changedTouches[0] : e;
    const wx = (p.clientX - r.left - r.width / 2) / view.s + view.x;
    const wy = (p.clientY - r.top - r.height / 2) / view.s + view.y;
    setSel(当たる城(wx, wy, 26 / view.s)[0]);
  };
  /* 拡げられる限り（GDD 13.1）。

     三.二倍までしか拡げられなかったので、近い城どうし――大内氏館と高嶺城
     （三歩）、松倉城と魚津城（五.六歩）、姫路城と御着城（六.四歩）――の印が
     重なったまま離れなかった。二十六歩ぶん離すには八.六倍が要る。
     九倍まで拡げられるようにした。 */
  const zoom = (k, 続けて = false) => { const v = 眺Ref.current; 動かす({ ...v, s: clamp(v.s * k, 0.28, 12) }, !続けて); };      // 続けて＝マウスの輪で続けざまに変えるとき
  const focus = (id) => { const n = nodeById(id), q = n && (地図は整ったか() ? 印は(n) : n); if (n) 動かす({ x: q.x, y: q.y, s: Math.max(1.2, 眺Ref.current.s) }, true); };
  const whole = () => 動かす({ x: MAPW / 2, y: MAPH / 2, s: 0.30 }, true);

  /* ---------------------------------------------------------- 政務 */
  const runCommand = (castleId, cmd, genId) => {
    setG((prev) => 政務.runCommand(prev, castleId, cmd, genId, g));
  };

  const appoint = (castleId, genId) => setG((prev) => 政務.appoint(prev, castleId, genId));

  // 外交（GDD 11.1）。約束の残り期間はゲーム上の情報として保持する。
  // 検地（GDD 4.6）。一国を丸ごと押さえてはじめて竿を入れられる。
  const doKenchi = (kuni, genId) => setG((prev) => 政務.doKenchi(prev, kuni, genId));

  // 戦後の始末（GDD 12.4）。捕らえた将をどう遇するか。
  const settleCaptive = (genId, kind) => setG((prev) => 政務.settleCaptive(prev, genId, kind));

  // 隠居（GDD 6.3）。生きているうちに家督を譲れば、家中は揺れない。
  const doRetire = (heirId) => setG((prev) => 政務.doRetire(prev, heirId));
  // 捕虜の処遇（GDD 12.3）。外交の「捕虜」から選ぶ。
  const doCaptive = (genId, how) => setG((prev) => 政務.doCaptive(prev, genId, how));
  const doDiplo = (fid, key, 使者) => setG((prev) => 政務.doDiplo(prev, fid, key, 使者));

  // 調略（GDD 11.2）。接触から成立・拒否・露見まで数か月かかる。
  const doPlot = (castleId, type, genId, matoId, 離間先) => setG((prev) => 政務.doPlot(prev, castleId, type, genId, matoId, 離間先));

  // 特殊勢力（GDD 11.3）
  const doSpecial = (townId, key) => setG((prev) => 政務.doSpecial(prev, townId, key));
  /* 水軍衆を誘う・引き止める（第三試作版。govern/suigun.js） */
  const 水軍の下知 = {
    誘う: (町, 将) => setG((prev) => doSasoi(prev, 町, 将)),
    やめる: (町) => setG((prev) => 誘いをやめる(prev, 町)),
    替える: (町, 将) => setG((prev) => 使者を替える(prev, 町, 将)),
    引き止める: (町, 家) => setG((prev) => do引き止め(prev, 町, 家)),
  };

  // 人事・褒賞（GDD 4.2 / 12.1）
  // 知行を与える／減らす（GDD 6.1）
  const grantFief = (genId, delta) => setG((prev) => 政務.grantFief(prev, genId, delta));
  const reward = (genId) => setG((prev) => 政務.reward(prev, genId));

  /* キャンペーンは十日、風雲モードはひと月を進める。月が替わったときは、月初報告をいつも開く。十日と二十日は、報せることが
     あったときだけ開く（着いた軍の始末は、このすぐ後に画面の側で捌くので、それが済むまで待って見る） */
  const 報せを待つRef = useRef(false);
  const 送りの名 = 十日刻みか(g) ? ["10日へ", "20日へ", "次月へ"][いまの旬(g)] : "次月へ";
  const nextMonth = () => {
    const 月が替わる = !十日刻みか(g) || いまの旬(g) === 月の旬数 - 1;
    報せを待つRef.current = !月が替わる;
    setG((prev) => 月送り.時を進める(prev, g));
    if (月が替わる) setModal("report");
    else setModal((m) => (m === "report" ? null : m));      // 前の報せを開いたまま進めても、報せの無い十日に空の窓を残さない
  };
  useEffect(() => {
    if (!報せを待つRef.current) return;
    if (g.aidCall || g.救援の問い || callAid) return;      // 使者の口上と、援軍を決める窓が済むまで待つ（窓を重ねない）
    if ((g.monthEvents || []).some((文) => !使者の文か(文))) { 報せを待つRef.current = false; setModal("report"); return; }
    if (!g.seaCall && !(g.clashes || []).length && !(g.pendingArrivals || []).length) 報せを待つRef.current = false;
  }, [g, callAid]);

  /* 海路での行き合い（GDD 10章）。

     渡海を阻まれたら、盤の上で船戦をする。月送りはそこで止めてあるので
     （month.js が s.seaCall を積んで break する）、決着したら続きを進める。 */
  useEffect(() => {
    if (!g.seaCall || sea || battle) return;
    const call = g.seaCall;
    const army = g.armies.find((x) => x.id === call.armyId);
    if (!army) { setG((p) => ({ ...p, seaCall: null })); return; }
    const 地 = `${nodeById(call.from).name}〜${nodeById(call.to).name}`;
    const ctx2 = 海戦を仕立てる(g, army, { by: call.by, mine: call.mine, foe: call.foe },
      地, g.factions[g.player].color, g.factions[call.by].color,
      g.factions[g.player].name, g.factions[call.by].name);
    setSea({ ...ctx2, key: call.armyId, call });
  }, [g.seaCall, sea, battle]); // eslint-disable-line

  /* 船戦の始末。盤の帰趨を、そのまま軍と海の記録へ移す。 */
  const 海戦を終える = (bb) => {
    const ctx2 = sea;
    setSea(null);
    setG((prev) => {
      const s = structuredClone(prev);
      const call = s.seaCall || (ctx2 && ctx2.call);
      s.seaCall = null;
      const a = s.armies.find((x) => x.id === (call && call.armyId));
      if (!a) return s;
      const 我残 = bb.fleets.filter((f) => f.side === "P" && !f.dead)
        .reduce((t, f) => t + f.ships.filter((x) => !x.sunk).length, 0);
      const 初 = ctx2.初め.P || 1;
      const 沈 = Math.max(0, 初 - 我残);
      const 敵残 = bb.fleets.filter((f) => f.side === "E" && !f.dead)
        .reduce((t, f) => t + f.ships.filter((x) => !x.sunk).length, 0);
      /* 沈んだ船の割だけ、兵が海に沈む。船に乗せて渡っているのだから、
         船を失えば人も失う。勝っても無傷では済まない。 */
      const 割 = clamp(沈 / 初, 0, 1);
      const 失 = Math.round(a.men * clamp(割 * 0.9, 0, 0.85));
      a.men = Math.max(0, a.men - 失);
      a.local = Math.max(0, a.local - 失);
      if (a.rost) rosterCut(a.rost, 失);
      const 勝 = bb.result === "P";
      if (bb.result !== "日没") 海戦の沙汰(s, 勝 ? s.player : call.by, 勝 ? call.by : s.player);
      const 地 = `${nodeById(call.from).name}と${nodeById(call.to).name}の間の海`;
      const 文 = 勝
        ? `${地}で${s.factions[s.player].name}が${s.factions[call.by].name}の水軍を破った（船${沈}艘・${fmt(失)}人を失う）。`
        : bb.result === "日没"
          ? `${地}で${s.factions[call.by].name}の水軍と渡り合い、日暮れに互いが離れた（船${沈}艘・${fmt(失)}人を失う）。`
          : `${地}で${s.factions[s.player].name}が${s.factions[call.by].name}の水軍に敗れた（船${沈}艘・${fmt(失)}人が海に沈んだ）。`;
      s.chronicle.push({ y: s.year, m: s.month, text: 文 });
      s.monthEvents = [...(s.monthEvents || []), 文];
      const rel = s.relations[relKey(s.player, call.by)];
      if (rel) rel.trust = clamp(rel.trust - 10, 0, 100);
      /* 船戦に敗れれば、渡海は成らない。国元へ引き返す。

         これを入れずにいたため、海で打ち負かされても兵を減らしただけで
         そのまま上陸できていた。それでは「海路を阻む」ということの意味がない。
         海の上に退き場はなく、押し通ることもできない。
         日暮れで両軍が離れたのなら、渡ることはできる。 */
      if (!勝 && bb.result !== "日没") {
        const home = s.castles.find((c2) => c2.id === a.from);
        if (home) {
          home.local += Math.max(0, a.local);
          home.food += Math.max(0, a.food || 0);
          if (a.rost && a.rost.length) home.rost = [...(home.rost || []), ...a.rost];
          rosterSync(home, "rost", home.local, `loc-${home.id}`);
          for (const gid of a.gens) { const x = s.generals.find((q) => q.id === gid); if (x) x.at = home.id; }
        }
        s.armies = s.armies.filter((x) => x.id !== a.id);
        s.campaigns = (s.campaigns || []).filter((c2) => !(c2.armies || []).includes(a.id));
        s.monthEvents = [...(s.monthEvents || []),
          `海路を阻まれ、渡海は成らなかった。${home ? `${home.name}へ引き返した。` : ""}`];
      }
      return s;
    });
  };

  /* 街道での行き合い（GDD 9.1。core/ikiai.js）。
     敵どうしの軍が、同じ月に同じ街道を逆に進めば、途中で必ず行き合う。
     まず野で当たり、勝ったほうが道を進む。城攻めの始末はその後である。 */
  useEffect(() => {
    if (!g.clashes || !g.clashes.length || battle) return;
    const cl = g.clashes[0];
    const [甲, 乙] = 行き合う軍ら(g, cl);
    /* この月の先の行き合いに敗れて、片方がもう退いた。野戦は起こらず、残った側はそのまま進む */
    if (!甲.length || !乙.length) {
      setG((p) => {
        const s = structuredClone(p), q = s.clashes[0];
        s.clashes = s.clashes.slice(1);
        if (q) 合戦裁定.行き合いの後に進ませる(s, 行き合う軍ら(s, q).flat());
        return s;
      });
      return;
    }
    // 旗頭に預けた手勢の行き合いも、旗頭が捌く（GDD 6.4）
    /* 風雲モードでは、主人公の上司が加わる行き合いだけ盤を開く（hitori/fuun.js 風雲の戦か） */
    const 風雲の組 = g.風雲 ? 甲.flatMap((a) => 乙.map((b) => [a, b])).find(([a, b]) => 風雲の戦か(g, a, null, b)) : null;
    const 直の手勢 = (軍ら) => 軍ら.find((a) => 自ら采配するか(g, a, null));
    if (!風雲の組 && (g.autoPlay || (!直の手勢(甲) && !直の手勢(乙)))) {
      setG((prev) => 合戦裁定.resolveClashOffscreen(prev));
      return;
    }
    const [a, b] = 風雲の組 || [直の手勢(甲) || 甲[0], 直の手勢(乙) || 乙[0]];
    const mine = a.faction === g.player ? a : b;
    startClash(mine, mine === a ? b : a, cl);
  }, [g.clashes, battle]); // eslint-disable-line

  useEffect(() => {
    if (g.clashes && g.clashes.length) return;      // 行き合いの野戦が先である
    if (!g.pendingArrivals || !g.pendingArrivals.length || battle) return;
    const a = g.armies.find((x) => x.id === g.pendingArrivals[0]);
    const dest = a && g.castles.find((c) => c.id === a.at);
    if (!a || !dest) { setG((p) => ({ ...p, pendingArrivals: p.pendingArrivals.slice(1) })); return; }
    /* 街道で行き合った野戦に勝って着いた敵は、月送りの側の始末（govern/month.js）を経ていない。その城で出陣の支度をしていた軍は、
       ここで出るのをやめて城を守る（war.js 支度を解いて守る。キャンペーンだけ） */
    if (合戦裁定.支度を解く軍ら(g, a).length) {
      setG((p) => {
        const s = structuredClone(p), x = s.armies.find((y) => y.id === a.id);
        const 文ら = x ? 合戦裁定.支度を解いて守る(s, [x]) : [];
        for (const 文 of 文ら) s.chronicle.push({ y: s.year, m: s.month, text: 文 });
        if (文ら.length) s.monthEvents = [...(s.monthEvents || []), ...文ら];
        return s;
      });
      return;
    }
    /* その城の下にもう陣を張っている遊ぶ側の軍は、着いた軍として捌き直さない（城下で迎え撃って勝った在陣の軍など）。
       捌き直すと、約束のある他家の城では「攻め寄せた軍」と読まれるおそれがある */
    if (a.在陣 === dest.id && a.faction === g.player && !g.autoPlay
      && (同じ旗の下(g, a.faction, dest.faction) || atPeace(g, a.faction, dest.faction))) {
      setG((p) => ({ ...p, pendingArrivals: (p.pendingArrivals || []).filter((id) => id !== a.id) }));
      return;
    }
    /* 味方がすでに囲んでいる城へ着いたなら、囲んでいる軍に加わる（war.js 囲みに加わる）。
       着いた軍として野戦を始めると、勝った後で囲みを書き換え、先に囲んでいた軍が
       「囲み中」のまま取り残されて、二度と操作できなくなっていた。
       入る条件は 囲みに加わる と同じにする（陣触れの軍・後詰・在陣は加わらない）。
       加われぬ軍をここへ通すと、着陣待ちから落ちて誰にも捌かれなくなる。 */
    const 戦役の軍 = (g.campaigns || []).some((c) => [...(c.armies || []), ...(c.arrived || [])].includes(a.id));
    if (!a.relief && !a.在陣 && !戦役の軍 && (!a.target || a.target === dest.id)
      && g.sieges.some((x) => x.castleId === dest.id && x.armyId !== a.id
        && (g.armies.find((y) => y.id === x.armyId) || {}).faction === a.faction)) {
      setG((p) => {
        const s = structuredClone(p);
        合戦裁定.囲みに加わる(s);
        return s;
      });
      return;
    }
    /* 同じ月に同じ囲みへ着いた後詰は、遊ぶ側の軍を先に捌く（GDD 7.4 / 9.2）。

       他家の後詰（遊ぶ側が頼んで来てもらった援軍や、城の主が自ら出した後詰）が先に
       並んでいると、盤の外で一手ずつ囲みを衝いてしまい、遊ぶ側の後詰の戦に立てなかった。
       遊ぶ側の軍を先に捌けば、他家の後詰もその戦に同じ側として立つ（startBattle の 援軍ら）。 */
    if (a.faction !== g.player && !g.autoPlay) {
      const 囲 = g.sieges.find((x) => x.castleId === dest.id);
      const 囲む = 囲 && g.armies.find((x) => x.id === 囲.armyId);
      const 後詰の側 = (x) => !!囲む && x.faction !== 囲む.faction && !同じ旗の下(g, x.faction, 囲む.faction)
        && x.at === dest.id && (!x.path || x.path.length <= 1) && !x.sieging;
      if (後詰の側(a) && (a.relief === dest.id || a.aid === g.player)) {
        const 我 = (g.pendingArrivals || []).map((id) => g.armies.find((x) => x.id === id))
          .find((x) => x && x.faction === g.player && 後詰の側(x)
            && (x.relief === dest.id || 同じ旗の下(g, x.faction, dest.faction) || 援けに着く(g, x, dest)));
        if (我) {
          setG((p) => ({ ...p, pendingArrivals: [我.id, ...(p.pendingArrivals || []).filter((id) => id !== 我.id)] }));
          return;
        }
      }
    }
    /* 約束のある他家（従属・同盟・臣従）の城で、寄せてきた敵と遊ぶ側の援軍が出会えば、城下で迎え撃つ（GDD 7.4 / 9.2）。

       遊ぶ側の申し出は「従属に援軍を出したのに攻め取ったことになっている」であった。自家の城だけは下の「後詰の野戦」に
       なっていたが、他家の城では、寄せ手と城の戦がこの下で画面の外に回り、援軍が当たる前に城が落ちていた。

       援軍と同じ月に敵も着いているなら、敵を先に捌く。先に捌けば、援軍はその戦に立てる（自家の城と同じ）。 */
    if (!g.autoPlay && dest.faction !== g.player) {
      if (同じ旗の下(g, a.faction, dest.faction) || 援けに着く(g, a, dest)) {
        const 待ち = new Set(g.pendingArrivals || []);
        const 着いた寄せ手 = g.armies.find((x) => x.id !== a.id && 待ち.has(x.id) && x.at === dest.id
          && (!x.path || x.path.length <= 1) && !x.sieging
          && !同じ旗の下(g, x.faction, dest.faction) && !援けに着く(g, x, dest) && 城下で迎え撃つ援軍(g, dest, x));
        if (着いた寄せ手) {
          setG((p) => ({ ...p,
            pendingArrivals: [着いた寄せ手.id, ...(p.pendingArrivals || []).filter((id) => id !== 着いた寄せ手.id)] }));
          return;
        }
      } else if (a.faction !== g.player) {
        /* 旗頭に預けた援軍なら、これまでどおり画面の外で裁く（城方の後詰として数えられる） */
        const 援 = 城下で迎え撃つ援軍(g, dest, a);
        if (援 && 自ら采配するか(g, 援, dest)) { 城下で当たる(a, 援, dest); return; }
      }
    }
    // 自勢力が関わらない合戦は画面に出さず、同じ規則で自動解決する（GDD 13.2）
    // 試走のときは自勢力の合戦も自動で解く
    /* 旗頭に預けた手勢が他家へ寄せる戦は、盤面に出さず旗頭に任せる（GDD 6.4）。
       自家の城が的なら守りの戦だから、大名が采配を執る。 */
    /* 守りを旗頭に預けた城なら、寄せ手が来ても旗頭が受ける（GDD 6.4）。
       方面を預けたのだから、その国々の守りまで大名が出る謂れはない。 */
    const 守り任せ = 守りを旗頭に任せるか(g, dest, a);
    /* 風雲モードでは、主人公の上司が野に立つ着陣だけ、下の盤の道へ進める（それ以外は見物と同じく盤の外で裁く） */
    const 風雲戦 = 風雲の着陣か(a, dest);
    if (!風雲戦 && (g.autoPlay || (!自ら采配するか(g, a, dest) && dest.faction !== g.player) || 守り任せ)) {
      autoResolve(a.id, dest.id); return;
    }
    // 後詰が包囲中の城へ着いたら、囲みを解くための野戦になる。
    // 相手は城ではなく、城を囲んでいる軍そのものである。
    /* 後詰の印（relief）は、出陣のときに城が囲まれていた軍にしか付かない。出たあとで
       敵が着いて囲みが始まると、印の無い援軍は「味方の城に着いた軍」として城の下に
       陣を張るだけで、囲む敵には当たらなかった。遊ぶ側の申し出は「救援に向かわせても
       合戦にならず、自軍も在陣するだけ、敵も包囲し続けるだけ」であった。
       印が無くとも、身内の城が敵に囲まれていれば後詰の戦とする（盤の外の裁き
       war.js 味方の城へ着く も、印ではなく囲みを見ている）。 */
    const 救う囲み = g.sieges.find((x) => x.castleId === dest.id);
    const 囲む敵 = 救う囲み && g.armies.find((x) => x.id === 救う囲み.armyId);
    const 後詰に着いた = !!囲む敵 && 囲む敵.faction !== a.faction
      && !同じ旗の下(g, 囲む敵.faction, a.faction)
      && (a.relief === dest.id || 同じ旗の下(g, a.faction, dest.faction) || 援けに着く(g, a, dest));
    if (後詰に着いた) {
      /* 同じ月に同じ囲みへ着いた自家の援軍は、一手に束ねてから囲みを衝く（war.js 着いた味方を束ねる）。
         束ねる処理がこの手前で働いていなかったので、「味方の集結を待つ」で同じ月に着いても、
         先に捌いた一手だけが囲みに当たり、残りは後から一手ずつ当たっていた。 */
      if (g.armies.some((x) => 合戦裁定.束ねられる(g, a, dest, x))) {
        setG((p) => {
          const s = structuredClone(p);
          const ar = s.armies.find((x) => x.id === a.id);
          const c = s.castles.find((x) => x.id === dest.id);
          if (ar && c) 合戦裁定.着いた味方を束ねる(s, ar, c);
          return s;
        });
        return;
      }
      const bes = 囲む敵;
      {
        /* 城方に討って出る機会を与えるのは、旗の下に限らない。従属や同盟の城を
           救いに行ったときも、内と外から挟み撃ちにするのが後詰の形である。 */
        if (a.faction === g.player
          && (underMyBanner(g, g.player, dest.faction) || 援けに着く(g, a, dest))) {
          /* 風雲モード：城方が討って出るかは城の主の判断で、足軽には問わない（討って出ない形で盤を開く） */
          if (g.風雲 && !風雲の大名か(g)) startBattle(a, { ...dest, name: `${dest.name}の囲み` }, null, null, bes);
          else setSally({ armyId: a.id, castleId: dest.id, foeId: bes.id });
        } else if (bes.faction === g.player || a.faction === g.player) {
          startBattle(a, { ...dest, name: `${dest.name}の囲み` }, null, undefined, bes);
        } else autoResolve(a.id, dest.id);
        return;
      }
    }
    /* 後詰の野戦（GDD 9.2）。

       敵の軍が自家の城へ着いた月に、こちらも他の城から援軍を出していたなら、
       その援軍は城下で敵と当たるべきである。それが後詰というものである。

       これまでは、敵の到着と味方の到着が別々に処理されていた。味方の援軍は
       「味方の城へ着いた軍」として黙って入城し、野戦には出ない。そして野戦に
       敗れて城攻めに移ってから、城の中の守兵として現れる。これでは援軍を出した
       意味がない。援軍を出したのに、間に合わなかったようにしか見えない。

       敵が着いたとき、同じ城へ向かっている味方の軍があれば、そちらを主として
       城下の野戦にする。城方に討って出る機会も与える（囲みを解く後詰と同じ形）。 */
    if (dest.faction === g.player && !同じ旗の下(g, a.faction, dest.faction) && !援けに着く(g, a, dest)) {
      /* 同じ月に着いた味方の軍だけでなく、すでにその城に在陣している軍も後詰に立つ。
         援軍を城に入れず在陣させるようにしたので、二度目以降の寄せにも
         その軍が城下で迎え撃つ。立たねば、置いておく意味がない。

         主になるのは遊ぶ側の軍である（core/engun.js 城下で迎え撃つ援軍）。臣従の家の援軍だけがいるときに
         その軍を主にすると、盤の上で遊ぶ側が寄せ手の側に立ってしまう。そのときは下の道で、城の兵を主に、
         臣従の家の軍は城方の後詰として並ぶ */
      const 後詰 = 城下で迎え撃つ援軍(g, dest, a);
      if (後詰) {
        /* 風雲モード：上司が後詰の軍にいるときだけここへ来る（風雲の着陣か）。城方は討って出ない形で盤を開く */
        if (g.風雲 && !風雲の大名か(g)) startBattle(後詰, { ...dest, name: `${dest.name}城下` }, null, null, a);
        else 城下で当たる(a, 後詰, dest);
        return;
      }
    }
    // 自勢力の戦役なら、着いた軍を集結として記録し、開戦の判断は総大将に委ねる
    // 旗の下の城なら、軍議にはかけない。味方に向かって軍議を開く筋はない。
    // 旗の下の城へ着いた軍は、味方と戦わない。
    // 自家の城なら将もそこへ入る。臣従の家の城なら、兵だけ守りに加え、将は本国へ帰る。
    if (同じ旗の下(g, a.faction, dest.faction) || 援けに着く(g, a, dest)) {
      /* 入城する前に、同じ城へ敵の軍も着いていないかを見る。

         着いているなら、そちらを先に捌く。ここで黙って入城してしまうと、
         そのあとの野戦には出られず、「援軍を出したのに間に合わなかった」形に
         なる。捌く順を入れ替えるだけで、城下の野戦（後詰）に持ち込める。 */
      const 待ち = new Set(g.pendingArrivals || []);
      const 寄せ手 = g.armies.find((x) => x.id !== a.id && x.at === dest.id
        && (!x.path || x.path.length <= 1) && !x.sieging && 待ち.has(x.id)
        && !同じ旗の下(g, x.faction, dest.faction) && !援けに着く(g, x, dest));
      if (寄せ手 && dest.faction === g.player) {
        setG((p) => ({ ...p,
          pendingArrivals: [寄せ手.id, ...(p.pendingArrivals || []).filter((id) => id !== 寄せ手.id)] }));
        return;
      }
      setG((p) => {
        const s = structuredClone(p);
        const ar = s.armies.find((x) => x.id === a.id);
        const c = s.castles.find((x) => x.id === ar.at);
        /* 自家の城なら、入らずに在陣する（GDD 6.4 / 9.2）。

           もとは軍が消え、将も兵もその城に吸われていた。援軍を出したほうの城は
           空になり、敵が次の月にまた寄せてきても、援軍はもう城兵の一部でしかない。
           城の下に陣を張ったまま留まれば、連戦にも耐え、要らなくなれば解ける。 */
        /* 旗の下の軍は、城の主の手勢として陣を張る（GDD 7.4）。

           もとは「家が違えば兵だけ城に入れ、将は本国へ帰す」としていた。
           臣従した大名に下知して当家の城へ援軍を出させると、その軍は消えて
           城の兵になり、こちらの軍として使えなかった（遊ぶ側の申し出はこれである）。
           下知の通る家の軍なら、城の下に陣を張らせる――主が動かせる手勢である。
           逆に、こちらが旗の下の家の城へ出した援軍は、これまでどおり兵だけ渡す。 */
        /* 援軍として他家の城に着いた軍は、軍のまま城の下に留まる（core/engun.js 他家の城に留まるか）。決まりの書は
           「助けに行った味方の城にも、軍は軍のまま留まる」と定めていたのに、ここで兵だけを城に入れ、将を帰していた */
        const 他家 = c.faction !== ar.faction && !underMyBanner(s, c.faction, ar.faction) && !他家の城に留まるか(s, ar, c);
        if (!他家) {
          在陣させる(s, ar, c);
          ar.救った = null;
          s.pendingArrivals = s.pendingArrivals.slice(1);
          if (ar.faction === s.player) {
            const よその城 = c.faction !== ar.faction;
            const msg = `${c.name}${よその城 ? `（${s.factions[c.faction].name}）` : ""}に着き、城の下に陣を張った（${fmt(ar.men)}人）。`
              + `次の城へ攻め寄せるか、${よその城 ? "兵を城に渡すか" : "城に入れるか"}、軍を解くかは、城の帳から決められる。`;
            s.monthEvents = [...(s.monthEvents || []), msg];
            s.chronicle.push({ y: s.year, m: s.month, text: msg });
          }
          return s;
        }
        // 臣従・同盟の家の城であれば、将までは預けぬ。兵だけ入れ、本国へ帰す。
        c.local += ar.local; c.food += ar.food;
        if (ar.rost && ar.rost.length) { c.rost = [...(c.rost || []), ...ar.rost]; }
        rosterSync(c, "rost", c.local, `loc-${c.id}`);
        const 本国 = s.castles.find((x) => x.id === ar.from && x.faction === ar.faction)
          || s.castles.find((x) => x.faction === ar.faction);
        for (const gid of ar.gens) {
          const x = s.generals.find((q) => q.id === gid);
          if (x) x.at = 本国 ? 本国.id : c.id;
        }
        s.armies = s.armies.filter((x) => x.id !== ar.id);
        s.pendingArrivals = s.pendingArrivals.slice(1);
        if (ar.faction === s.player) {
          const msg = `${c.name}（${s.factions[c.faction].name}）へ援軍${fmt(ar.local)}人を入れた。将は${本国 ? 本国.name : "本国"}へ帰陣した。`;
          s.monthEvents = [...(s.monthEvents || []), msg];
          s.chronicle.push({ y: s.year, m: s.month, text: msg });
        }
        return s;
      });
      return;
    }
    const camp = (g.campaigns || []).find((c) => c.armies.includes(a.id) && c.target === a.at);
    if (camp && !camp.arrived.includes(a.id)) {
      setG((p2) => {
        const s = structuredClone(p2);
        const cc = s.campaigns.find((x) => x.id === camp.id);
        if (cc && !cc.arrived.includes(a.id)) {
          cc.arrived.push(a.id);
          const ar = s.armies.find((x) => x.id === a.id);
          if (ar) ar.sieging = true;              // 到着後は毎月の再判定に回さない
          const late = cc.armies.filter((id) => !cc.arrived.includes(id) && s.armies.some((x) => x.id === id));
          s.monthEvents = [...(s.monthEvents || []),
            `${nodeById(cc.target).name}の手前に着陣した。${late.length ? `遅参${late.length}隊を待つか、先に攻めかかるかを決める。` : "全軍がそろった。"}`];
        }
        s.pendingArrivals = s.pendingArrivals.slice(1);
        return s;
      });
      return;
    }
    /* 同じ月に同じ城の前へ着いた自家の軍は、一つに束ねてから戦う（war.js 着いた味方を束ねる）。
       一隊ずつ戦わせると、先の隊が勝って囲んだ城へ後の隊がまた野戦を挑み、その勝ちで
       囲みが書き換わって先の隊が取り残された。 */
    if (dest.faction !== a.faction && g.armies.some((x) => x.id !== a.id && x.faction === a.faction
      && x.at === dest.id && (!x.path || x.path.length <= 1) && !x.sieging && !x.在陣 && !x.relief
      && x.target === dest.id)) {
      setG((p) => {
        const s = structuredClone(p);
        const ar = s.armies.find((x) => x.id === a.id);
        const c = s.castles.find((x) => x.id === dest.id);
        if (ar && c) 合戦裁定.着いた味方を束ねる(s, ar, c);
        return s;
      });
      return;
    }
    /* 将のいない城は、城下の野戦をしない（GDD 9.2）。

       いままでは守備隊だけが野へ出て陣を敷いていた。将のいない城が門を開いて
       野で当たる道理はない。城兵は城に籠るだけである。
       そういう城へ着いたら、野戦を飛ばしてそのまま囲みに入る。

       姫がいても同じである。姫は戦場に出ない（統率だけが守備隊に及ぶ）。 */
    const 城将 = g.generals.filter((x) => x.at === dest.id && x.faction === dest.faction && !x.captive);
    /* 城の下に後詰が陣を張っていれば（core/engun.js 城方の後詰ら）、将のいない城でも後詰が城下の野戦に立つ */
    if (!城将.length && !dest.intrigue && !城方の後詰ら(g, dest, a).length) {
      setG((p) => {
        const s = structuredClone(p);
        const ar = s.armies.find((x) => x.id === a.id);
        const c = s.castles.find((x) => x.id === dest.id);
        s.pendingArrivals = (s.pendingArrivals || []).slice(1);
        if (!ar || !c) return s;
        ar.sieging = true;
        s.sieges = [...s.sieges.filter((x) => x.castleId !== c.id),
          { castleId: c.id, armyId: ar.id, months: 0, decided: null }];
        const 文 = `${c.name}には将がおらず、城方は籠って門を閉ざした。${s.factions[ar.faction].name}の軍がこれを囲んだ。`;
        s.chronicle.push({ y: s.year, m: s.month, text: 文 });
        if (ar.faction === s.player || c.faction === s.player) {
          s.monthEvents = [...(s.monthEvents || []), 文];
        }
        return s;
      });
      return;
    }
    /* 劣勢の城方は打って出ずに籠る（core/kakomi.js 籠るか。キャンペーンだけ）。遊ぶ側の城では、打って出るか籠るかを
       出陣前の画面で遊ぶ人が選ぶ */
    if (dest.faction !== g.player && 籠るか(g, dest, a)) {
      setG((p) => {
        const s = structuredClone(p);
        const ar = s.armies.find((x) => x.id === a.id), c = s.castles.find((x) => x.id === dest.id);
        s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== a.id);
        if (ar && c) s.monthEvents = [...(s.monthEvents || []), 合戦裁定.籠る城を囲む(s, ar, c)];
        return s;
      });
      return;
    }
    startBattle(a, dest);
  }, [g.pendingArrivals, g.clashes, battle]); // eslint-disable-line

  /* 同じ月にいくつもの家から援軍を求められていれば、一つ答えたところで次の使者を通す（core/engun.js 援軍の求めを立てる）。
     【急報】の行は月送りのときに載せてあるので、ここでは使者の来た文だけを足す */
  const 次の使者 = (s) => {
    if (s.aidCall) return s;
    const 文ら = 援軍の求めを立てる(s).filter((文) => !文.startsWith("【急報】"));
    for (const 文 of 文ら) s.chronicle.push({ y: s.year, m: s.month, text: 文 });
    if (文ら.length) s.monthEvents = [...(s.monthEvents || []), ...文ら];
    return s;
  };
  /* 使者を見直す。返事を待たせているあいだに、その城が他家に落ちたら、求めを取り下げて知らせる。援軍を選ぶ窓を開いて
     いるときも同じ（敵の城へ「援軍」を出さないため） */
  useEffect(() => {
    const ac = g.aidCall;
    const 的 = ac && g.castles.find((x) => x.id === ac.castleId);
    if (ac && (!的 || !g.factions[ac.faction] || 的.faction !== ac.faction)) {
      setG((p) => {
        const s = structuredClone(p);
        s.aidCall = null;
        if (的) s.msg = `援軍の求めがあった${的.name}は、${(s.factions[的.faction] || {}).name || "他家"}に落とされた。`;
        return 次の使者(s);
      });
    }
    const 先 = callAid && g.castles.find((x) => x.id === callAid);
    if (先 && 先.faction !== g.player && !同じ旗の下(g, g.player, 先.faction) && !atPeace(g, g.player, 先.faction)) {
      setCallAid(null);
      setG((p) => ({ ...p, msg: `${先.name}は${(p.factions[先.faction] || {}).name || "他家"}に落とされた。援軍は出せない。` }));
    }
  }, [g.aidCall, g.castles, callAid]); // eslint-disable-line

  /* 風雲モード：大名（遊ぶ家）に宛てた問いは、主人公の手の届かぬことなので、AIと同じ答えを自動で返す
     （捕虜・身代金・仕官の願い・申し入れ・縁談・城の預け・滅んだ家の始末・取り立て・家督・旗頭の願いと継ぎ・
     一国平定の知らせ・天下分け目。hitori/fuun.js 風雲の問いに答える） */
  useEffect(() => {
    if (!g.風雲 || 風雲の大名か(g) || battle) return;              // 大名なら、問いはキャンペーンと同じく遊ぶ人が答える
    const 待つ = (g.captives || []).length || g.ransomOffer || g.仕官の願い || g.申し入れ || g.縁談
      || (g.委ねる待ち || []).length || g.warSettle || g.promo || g.succession || g.旗頭の願い || g.旗頭継ぎ待ち
      || g.国平定 || (g.分け目 && (g.分け目.挑 === g.player || g.分け目.受 === g.player) && g.分け目.残り <= 0);
    if (!待つ) return;
    setG((p) => { const r = 風雲の問いに答える(structuredClone(p)); return r.変えた ? r.s : p; });
  }, [g.captives, g.ransomOffer, g.仕官の願い, g.申し入れ, g.縁談, g.委ねる待ち, g.warSettle, g.promo,
    g.succession, g.旗頭の願い, g.旗頭継ぎ待ち, g.国平定, g.分け目, battle]); // eslint-disable-line

  /* 風雲：下剋上の旗揚げ（hitori/daimyo.js 下剋上を起こす）ののち、すぐ当主の城を急襲する（城攻めの盤。場所の名に「下剋上」） */
  useEffect(() => {
    const 下 = g.風雲 && g.風雲.下剋上;
    if (!下 || !下.盤を待つ || battle) return;
    const sg = (g.sieges || []).find((x) => x.castleId === 下.城 && x.armyId === 下.軍);
    setG((p) => ({ ...p, 風雲: { ...p.風雲, 下剋上: { ...p.風雲.下剋上, 盤を待つ: false } } }));
    if (sg) startAssault(sg, null, null);
  }, [!!(g.風雲 && g.風雲.下剋上 && g.風雲.下剋上.盤を待つ), battle]); // eslint-disable-line
  /* 風雲：当主の城を落とせば（govern/war.js sackCastle が印を立てる）、下剋上を成す（城主ごとに従うかを決める） */
  useEffect(() => {
    const 下 = g.風雲 && g.風雲.下剋上;
    if (!下 || !下.成った || 下.済 || battle) return;
    setG((p) => { const s = structuredClone(p); 下剋上を成す(s); return s; });
  }, [!!(g.風雲 && g.風雲.下剋上 && g.風雲.下剋上.成った), battle]); // eslint-disable-line

  /* 風雲モード：上司が寄せ手か籠る側にいる城攻め（月送りが s.風雲の城攻め に積んだもの）を、城の盤で戦う。
     行き合いと着陣を先に捌いてから、一つずつ開く */
  useEffect(() => {
    if (!g.風雲 || battle || 場の支度Ref.current || !(g.風雲の城攻め || []).length) return;      // 戦場の支度の最中は、次を抜き取らない（済めば、また見る）
    if ((g.clashes || []).length || (g.pendingArrivals || []).length) return;
    const 先 = g.風雲の城攻め[0];
    setG((p) => ({ ...p, 風雲の城攻め: (p.風雲の城攻め || []).slice(1) }));
    const sg = g.sieges.find((x) => x.castleId === 先.castleId && x.armyId === 先.armyId);
    if (sg) startAssault(sg, null, null);
  }, [g.風雲の城攻め, battle, g.clashes, g.pendingArrivals, 場の支度]); // eslint-disable-line

  /* 風雲モード：この着陣で、主人公の上司が野に立つか（上の着陣の道と同じ順に見る）。
       囲みを衝く後詰の戦 … 上司が後詰の軍か、囲む軍にいる
       城下の後詰の戦   … 上司が後詰の軍にいる（城に籠る上司は討って出ない。盤の外で裁く）
       ふつうの着陣     … 上司が着いた軍にいて敵の城へ着いたか、上司のいる自家の城へ敵が着いた
     味方の城へ着いた軍は戦わない。将のいない城は、野戦をせずに囲む（下の道のまま） */
  const 風雲の着陣か = (a, dest) => {
    if (!g.風雲 || 風雲の大名か(g)) return false;
    const 囲 = g.sieges.find((x) => x.castleId === dest.id);
    const 囲む敵 = 囲 && g.armies.find((x) => x.id === 囲.armyId);
    if (囲む敵 && 囲む敵.faction !== a.faction && !同じ旗の下(g, 囲む敵.faction, a.faction)
      && (a.relief === dest.id || 同じ旗の下(g, a.faction, dest.faction) || 援けに着く(g, a, dest))) {
      return 風雲の戦か(g, a, null, 囲む敵);
    }
    if (同じ旗の下(g, a.faction, dest.faction) || 援けに着く(g, a, dest)) return false;
    if (dest.faction === g.player) {
      const 後詰 = 城下で迎え撃つ援軍(g, dest, a);
      if (後詰) { const 選 = 風雲の隊を選ぶ(g, 後詰, null, a); return !!選 && (後詰.gens || []).includes(選.隊id); }
    }
    return 風雲の戦か(g, a, dest, null);
  };
  /* 城下で当たる（後詰の野戦）。敵も味方も、同じ月に同じ城へ着いた同じ家の軍は、一手に束ねてから当たる（war.js 着いた味方を
     束ねる）。束ねると着陣の控えが書き換わるので、上の着陣の道がもう一度見直し、束ねた形でここへ戻ってくる */
  const 城下で当たる = (寄せ手, 後詰, dest) => {
    const 束ねる軍 = [後詰, 寄せ手].find((m) => g.armies.some((x) => 合戦裁定.束ねられる(g, m, dest, x)));
    if (束ねる軍) {
      setG((p) => {
        const s = structuredClone(p);
        const ar = s.armies.find((x) => x.id === 束ねる軍.id);
        const c = s.castles.find((x) => x.id === dest.id);
        if (ar && c) 合戦裁定.着いた味方を束ねる(s, ar, c);
        return s;
      });
      return;
    }
    setSally({ armyId: 後詰.id, castleId: dest.id, foeId: 寄せ手.id, 城下: true });
  };
  /* 風雲モードの月送り（屋敷の「月を送る」）。先に … 同じ書き換えの中で先に行う始末（山賊退治の盤のあと） */
  const 風雲の月を送る = (行い, 先に = null) => setG((prev) => {
    const s = structuredClone(prev);
    if (先に) 先に(s);
    if (!s.風雲 || s.風雲.討死) return s;
    s.風雲.行い = 行い;
    風雲の月の初め(s);
    主命の月の初め(s);
    const n = 月送り.時を進める(s, g);
    主命の月が明けた(n);
    return n;
  });
  /* 務め（山賊退治・威力偵察）の盤のあとの月送り（遊ぶ人の申し出：「一人の段階で、戦さが終わり戦場を離れるを押しても
     戻らないバグがあります」）。

     もとは「戦場を離れる」を押したその手で、働きを記すのと一緒に月を送っていた（風雲の月を送る の 先に）。月送りは
     天下じゅうの家を一月動かす重い仕事で、本物の頁で量ると、押してから画面が変わるまで四秒ほど、CPU を四分の一に
     落とすと十三秒ほどかかった。そのあいだ盤の画面が「戦場を離れる」の釦を出したまま止まるので、押しても戻らない
     ように見えた。

     いまは、働き（果て）だけを記してすぐ屋敷へ戻し、屋敷を描き終えてから（一コマ待ってから）月を送る。そのあいだ
     屋敷の月を送る釦は「月を送っている…」と出して押せなくする。月送りの中身（風雲の月を送る）はもとのまま。
     働きで討死していれば、風雲の月を送る はもとどおり月を送らない。月送りは flushSync で一息に描く
     （待ちのあいだに押された釦で描きが割り込まれ、重い月送りをやり直すことのないように）。
     「描き終えてから」は、次の絵の折（requestAnimationFrame）のあとの一手で量る。絵の折が来ない所（裏に回した頁は
     表に戻れば来る。試しの jsdom では来ない）のために、一秒たっても送っていなければ送る（どちらか先の一度だけ） */
  const 務めのあとで月を送る = (行い, 果て) => {
    setBattle(null);
    setG((prev) => { const s = structuredClone(prev); 果て(s); return s; });
    set月を送っている(true);
    let 送った = false;
    const 送る = () => {
      if (送った) return;
      送った = true;
      flushSync(() => { 風雲の月を送る(行い); set月を送っている(false); });
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(送る, 0));
    setTimeout(送る, 1000);
  };
  /* 務めの戦の土地（街道の実際の土地。hitori/tsutome_ba.js）を取り寄せてから始める。取り寄せられないとき（つながっていない・海路しか
     無い）は、これまでの撒いた野で始める。支度のあいだは、ふだんの合戦と同じ「戦場を支度しています」の窓を出す（下の startBattle と同じ） */
  const 務めの場を支度する = (街道, 始める) => {
    const 名 = 街道 && 街道.名;
    if (!名 || !(場を取り寄せるべきか(名) || 持つ場(名))) { 始める(null); return; }
    if (場の支度Ref.current) return;
    場の支度Ref.current = 名; set場の支度(名);
    Promise.all([場を取り寄せる(名), new Promise((r) => setTimeout(r, 40))]).then(() => { 場の支度Ref.current = null; set場の支度(null); 始める(持つ場(名)); });
  };
  /* 屋敷の「月を送る」。務めの月なら、先に盤を開く（遊ぶ人の申し出：三か月ごとに山賊との戦い・半年に一度の威力偵察。
     hitori/shumei.js）。威力偵察は、上司が出陣中なら翌月へ、的が無ければ半年先へ見合わせて、そのまま月を送る */
  const 風雲の月送り = (行い) => {
    const f = g.風雲;
    const 家 = g.factions[g.player] || {};
    const 城 = f && g.castles.find((c) => c.id === f.城);
    if (f && !f.討死 && 偵察の月か(g)) {
      const 的 = 偵察の的を選ぶ(g);
      if (!的.城) { 風雲の月を送る(行い, (s) => 偵察を見合わせる(s, 的.訳)); return; }
      const 敵家 = g.factions[的.家] || {};
      務めの場を支度する(偵察の街道(g, 的), (元) => setBattle({
        出陣前: false, mode: "偵察", b: 偵察の盤を組む(g, 的, Math.random, 元), armyId: `teisatsu-${g.year}-${g.month}`, castleId: 的.城.id, 実の戦場: !!元,
        playerIsAtk: true, 一人: { ...風雲の一人(g), 隊id: 偵察の組 }, 行い,
        pName: 家.name, eName: 敵家.name || "", pColor: sideHue(家.color || "#2F5D8C", true), eColor: sideHue(敵家.color || "#B0483C", false),
        place: `${的.城.name}の近く`,
      }));
      return;
    }
    /* 三か月ごとの山賊退治（務め）。前の記録の主命（山賊退治）は、これまでどおり「主命に励む」で出る */
    const 務め = f && !f.討死 && 山賊の月か(g) ? 山賊の務めを決める(g) : null;
    const 古い主命 = !務め && (行い || []).includes("主命に励む") && f && f.主命 && f.主命.種 === "山賊退治";
    /* 百人長から上：山賊退治は手勢の隊（五十人長）の一つを行かせ、盤を開かずに裁く（遊ぶ人の申し出：「山賊退治に配下の50人長の
       いずれかを行かせる(自分が指揮せず、自動で勝ち負けや能力変化の結果だけ次月報告)」。hitori/shumei.js 任せた山賊退治）。
       裁き（盤の理を回す）は月送りの外で一度だけ行い、跡を移すのは月送りの先に */
    if (務め && 山賊退治を任せるか(f)) {
      const 果 = 任せた山賊退治を裁く(g, 務め);
      風雲の月を送る(行い, (s) => 任せた山賊退治の果て(s, 務め, 果));
      return;
    }
    if (務め || 古い主命) {
      務めの場を支度する(山賊の街道(g), (元) => { const 盤 = 山賊の盤を組む(g, 務め, null, 元); setBattle({
        出陣前: false, mode: "主命", b: 盤, armyId: `shumei-${g.year}-${g.month}`, castleId: f.城, 実の戦場: !!元,
        playerIsAtk: true, 一人: { ...風雲の一人(g), 隊id: 主命の組 }, 行い, 務め,
        pName: 家.name, eName: "山賊", pColor: sideHue(家.color || "#2F5D8C", true), eColor: sideHue("#6B5A48", false),
        place: `${城 ? 城.name : ""}の${盤.務めの所 || "近在の山"}`,
      }); });
      return;
    }
    風雲の月を送る(行い);
  };
  /* 遊ぶ側の城に寄せてきた軍を、打って出ずに籠って受ける（GDD 9.2。キャンペーンだけ）。遊ぶ側の申し出は「劣勢で籠るのは
     重要です」「今まで必ず野戦になっていたのが問題ですね」であった。城の下の野戦に入る前（出陣前の画面と、奇襲の献策の窓）に
     選べる。相手を軍として渡す戦（行き合い・囲みを衝く戦・城下で迎え撃つ戦）と、本陣を衝いたあとの戦では選べない */
  const 城に籠れる戦か = (armyId, castleId) => {
    const a = g.armies.find((x) => x.id === armyId), c = g.castles.find((x) => x.id === castleId);
    return !!a && !!c && c.faction === g.player && a.faction !== g.player && 籠れるか(g, c, a);
  };
  const 城に籠る手 = (armyId, castleId) => {
    if (battle && battle.実の戦場) 筋書きを解く();          // 支度した街道の戦場を畳む（finishBattle と同じ）
    setG((p) => {
      const s = structuredClone(p);
      const ar = s.armies.find((x) => x.id === armyId), c = s.castles.find((x) => x.id === castleId);
      s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== armyId);
      if (ar && c) s.monthEvents = [...(s.monthEvents || []), 合戦裁定.城に籠る(s, ar, c)];
      return s;
    });
    setRaid(null); setBattle(null);
  };
  // 画面外の合戦。兵数・練度・統率・城防から勝敗と損害を出し、結果だけを記録する。
  const autoResolve = (armyId, castleId) => setG((prev) => 合戦裁定.resolveOffscreen(prev, armyId, castleId));

  /* 姫の下知（GDD 6.8）。輿入れ・使者・縁組のいずれも、盤を直に書き換えて
     結果の一行を報せに出す。断られる筋（信用が足りぬなど）は帳の側で塞いである。 */
  const 姫の下知 = (行う) => setG((prev) => {
    const s = structuredClone(prev);
    const r = 行う(s);
    if (!r || !r.ok) { s.msg = (r && r.why) || "できなかった"; return s; }
    s.monthEvents = [...(s.monthEvents || []), r.文];
    s.msg = r.文;
    return s;
  });

  /* 城方が遊ぶ側のときは、城攻めの前に門の備えを問う（GDD 9.3）。
     どの門に誰を置くか、兵をどう割るかを決めてから戦が始まる。
     「すべて任せる」を選べば采配の案がそのまま用いられる。 */
  const [門の帳, set門の帳] = useState(null);
  const 門の備えを問う = (sg, gateParty, kits, 場の支度済み = false) => {
    const castle = g.castles.find((x) => x.id === sg.castleId);
    if (!castle || castle.faction !== g.player || g.autoPlay) { startAssault(sg, gateParty, kits); return; }
    /* 門の並びは、盤と同じ縄張りで決める。縄張りは土地の元といっしょに取り寄せるので、手もとに無ければ、先に取り寄せてから問う（下の startAssault と同じ。取り寄せられなければ、四角の縄張り） */
    const 場名 = 城の場の名(castle.id);
    if (!場の支度済み && 場を取り寄せるべきか(場名)) {
      if (場の支度Ref.current) return;
      場の支度Ref.current = 場名; set場の支度(場名);
      場を取り寄せる(場名).finally(() => { 場の支度Ref.current = null; set場の支度(null); 門の備えRef.current(sg, gateParty, kits, true); });
      return;
    }
    const map = buildCastleMap(castle, 持つ場(場名) ? 縄張りを引く(castle.id, 持つ場(場名)) : null);
    const gates = [...(map.出城 ? map.出城.gates : []), ...map.layers.flatMap((l) => l.gates)];   // 出城の門も持ち場に入れる
    set門の帳({ sg, gateParty, kits, castle, gates });
  };

  // 強攻＝城郭図の上での2D戦（GDD 9.3）
  const startAssault = (sg, gateParty, kits, 場の支度済み = false) => {
    const army = g.armies.find((x) => x.id === sg.armyId);
    const castle = g.castles.find((x) => x.id === sg.castleId);
    /* 風雲モード：上司が寄せ手か籠る側にいる城攻めは、見物でも盤を開く。主人公は足軽として出る（出陣前の問いは経ない） */
    const 風雲の城の選び = g.風雲 ? 風雲の城攻めの隊(g, army, castle) : null;
    const 風雲城攻め = !!風雲の城の選び;
    if (g.autoPlay && !風雲城攻め) return;
    if (!army || !castle) return;
    /* 城ごとの実際の土地（battle/jitsu/shiroba.js）。遊ぶ人の申し出は「城攻めのマップは今までと変わりがありません。こちらも合戦モード同様、
       リアルに作り変えていきたいです。」。街道の戦場（下の startBattle）と同じく、土地の元がまだ手もとに無ければ、取り寄せてから始め直す。
       取り寄せられないとき（つながっていない・その城の元が無い）は、これまでどおりの野を敷く */
    const 場名 = 城の場の名(castle.id);
    if (!場の支度済み && (場を取り寄せるべきか(場名) || 持つ場(場名))) {
      if (場の支度Ref.current) return;
      場の支度Ref.current = 場名; set場の支度(場名);
      Promise.all([場を取り寄せる(場名), new Promise((r) => setTimeout(r, 40))]).then(() => {
        startAssaultRef.current(sg, gateParty, kits, true);
      }).finally(() => { 場の支度Ref.current = null; set場の支度(null); });
      return;
    }
    const 場の元 = 持つ場(場名);
    /* 城攻めの盤は、城のまわりに野を敷いた広い盤である（castleMap.js 広い盤に据える）。
       野の種と街道の質は、野戦と同じく寄せ手の来た道から決める */
    setFieldSeed(army.from, castle.id);
    { const r = roadBetween(army.from, castle.id); setFieldKind(r ? r[3] : "街道"); }
    const 縄 = buildCastleMap(castle, 場の元 ? 縄張りを引く(castle.id, 場の元) : null); 縄.天守 = 天守を見る(g, castle);      // 史実に天守のある城、盤で大きな家の本拠になった城（data/tenshu.js）。据える前に決める（曲輪の木を、天守の所に植えないように）
    const map = layoutCastleField(縄, { 広く: true, 城id: castle.id, 実: 場の元 ? (m, 域r, 開き口) => 城の野を組む(m, 場の元, 域r, 開き口) : null });
    setBattleMap(map);
    /* 城の前の川の橋（field.js 橋を落とす）。遊ぶ側の城なら囲みの札の印（「橋を落とす」）、
       采配の城は、寄せ手が城の兵の倍を超えていて、しかも落とせば寄せ手が 落とす損 歩より長く
       回ることになる城だけが落とす（賽は振らない）。実際の土地の盤で落とすのは、寄せ手が実際に
       通る橋で、その所と損は城ごとに量ってある（data/otosu.js）。通り道に橋の無い城では落とさない。
       前の城攻めで落としたまま架け直していない城は、始めから橋が無い（core/hashi.js） */
    const 城兵0 = castle.local + g.generals.filter((x) => x.at === castle.id && x.faction === castle.faction && !x.captive)
      .reduce((a2, x) => a2 + (x.retinue || 0), 0);
    const 落ちたまま = !!castle.落橋;
    const 要の橋 = 落とせる橋(castle.id);
    const 落とす = 落ちたまま || !!sg.落橋 || (castle.faction !== g.player && army.men >= 城兵0 * 2 && (!場の元 || (!!要の橋 && 要の橋.損 >= 落とす損)));
    const 橋落 = 落とす && (場の元 ? !!要の橋 && 橋を落とす(要の橋) : 橋を落とす());
    /* 付城（core/tsukejiro.js）。囲みのあいだに築いた付城を、城山の南の外に据える */
    付城を据える(map, sg.付城 || 0);
    const atkGens = army.gens.map((id) => g.generals.find((x) => x.id === id)).filter(Boolean);
    const defGens = g.generals.filter((x) => x.at === castle.id && x.faction === castle.faction);
    /* 寄せ手の隊立て（GDD 9.3）。

       一隊の兵には上限がある（城の中は狭い。三千で一隊）。ところが隊の数を
       将の数だけに縛っていたので、九万の軍でも将が四人なら一万二千しか
       攻め口に立てず、残りはみな後詰に回っていた――遊ぶ側からは「野戦では
       九万いたのに城攻めでは一万二千になった」と見える。

       将のいない寄せ手の備（足軽の組）も立てられるようにする。隊の数は
       「兵÷三千」で決め、三十二隊まで。これで九万の軍なら九万六千まで
       攻め口に就ける。それでも余る兵は、これまでどおり後詰として控える
       （城の外で待ち、戦が終われば軍へ戻る）。 */
    const 総兵 = Math.max(0, army.local) + atkGens.reduce((a2, x) => a2 + (x.retinue || 0), 0);
    const nAtk = 寄せ手の隊数(atkGens.length, 総兵, SIEGE_CORPS_CAP, MAX_CORPS);
    /* 囲みに並ぶ他家の加勢（core/engun.js 囲みの加勢ら。キャンペーンだけ）も、寄せ手の側に立つ。席は本隊の並びの続きに取り、
       本隊と合わせて MAX_CORPS 隊まで。一軍六隊・一隊三千まで。あふれた兵は盤に出ず、軍に残る。損は戦のあとで加勢の軍へ
       返す（finishAssault の 加勢の始末） */
    const 加勢の立て = [];
    let 寄せる隊数 = nAtk;
    for (const ra of 囲みの加勢ら(g, castle)) {
      const 将ら = (ra.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter((x) => x && !x.captive);
      const 総 = Math.max(0, ra.local || 0) + 将ら.reduce((a2, x) => a2 + (x.retinue || 0), 0);
      const 空き = Math.min(6, MAX_CORPS - 寄せる隊数);
      if (空き <= 0 || 総 <= 0) continue;
      const n = 寄せ手の隊数(将ら.length, 総, SIEGE_CORPS_CAP, 空き);
      const 隊将 = 将ら.slice(0, n);
      for (let i = 隊将.length; i < n; i++) {
        隊将.push({ id: `${ra.id}-kasei${i}`, name: `加勢${i - 将ら.length + 1}の備`,
          lead: 54, valor: 54, wit: 48, gov: 44, retinue: 0, retTrain: ra.localTrain || 62 });
      }
      加勢の立て.push({ ra, 隊将, 始め: 寄せる隊数 });
      寄せる隊数 += n;
    }
    /* 将が足りなければ、足軽の備で埋める。 */
    const 寄せ手ら = atkGens.slice(0, nAtk);
    for (let i = 寄せ手ら.length; i < nAtk; i++) {
      寄せ手ら.push({ id: `${army.id}-yose${i}`, name: `寄手${i - atkGens.length + 1}の備`,
        lead: 54, valor: 54, wit: 48, gov: 44, retinue: 0, retTrain: army.localTrain || 62 });
    }
    const retSum = 寄せ手ら.reduce((a2, x) => a2 + (x.retinue || 0), 0);
    const room = Math.max(0, SIEGE_CORPS_CAP * nAtk - retSum);
    const useLocal = Math.min(Math.max(0, army.local), room);
    const reserveMen = Math.max(0, army.local - useLocal);
    let reserveRost = [];
    let commitRost = army.rost || null;
    if (army.rost && reserveMen > 0) {
      const cp = JSON.parse(JSON.stringify(army.rost));
      const tk = rosterTake(cp, useLocal);
      commitRost = tk.taken; reserveRost = tk.rest;
    }
    const playerIsAtk = army.faction === g.player;
    const atkColor = g.factions[army.faction].color, defColor = g.factions[castle.faction].color;
    const atkSide = playerIsAtk ? "P" : "E", defSide = playerIsAtk ? "E" : "P";

    const mk = (gens0, local, train, side, color, spots, srcRost) => {
      const gens = (gens0.length ? gens0
        : [{ id: `gar-${castle.id}-${side}`, name: `${castle.name}守備隊`, lead: 52, valor: 50, wit: 45, gov: 45, retinue: 0, retTrain: train }])
        .slice(0, MAX_CORPS);
      const n = gens.length, per = Math.floor(local / n);
      let pool = srcRost && srcRost.length ? JSON.parse(JSON.stringify(srcRost)) : null;
      return gens.map((gen, i) => {
        const sp = spots(i, n);
        const slice = pool ? (() => { const tk = rosterTake(pool, per); pool = tk.rest; return tk.taken; })() : null;
        return makeCorps(side, { ...gen, locRost: slice }, gen.retinue, per,
          Math.round(gen.retTrain * 0.7 + (gen.unity || 60) * 0.3),
          Math.round(train * 0.7 + (castle.najimi == null ? 70 : castle.najimi) * 0.3),
          sp.x, sp.y, sp.f, color);
      });
    };
    /* 寄せ手は野から寄せる。構える所は castleMap の 寄せ口 が決める（GDD 9.3）。 */
    const outer = map.layers[0], og = outer.gates;
    const 寄せ手の席 = (i) => {
      if (map.広い) return 寄せ手の陣(map, i, 寄せる隊数);         // 南の端から入る
      const gt = og[i % og.length];
      return 寄せ口(map, gt, Math.floor(i / og.length));
    };
    const atk = mk(寄せ手ら, useLocal, army.localTrain, atkSide, atkColor, (i) => 寄せ手の席(i), commitRost);
    const 加勢の控え = [];                                   // 盤に出なかった兵の数（戦のあとで軍へ戻す）
    for (const { ra, 隊将, 始め } of 加勢の立て) {
      const 直 = 隊将.reduce((a2, x) => a2 + (x.retinue || 0), 0), 地 = Math.max(0, ra.local || 0);
      const 出す = Math.min(地, Math.max(0, SIEGE_CORPS_CAP * 隊将.length - 直));
      const 出る組 = ra.rost && 地 > 出す ? rosterTake(JSON.parse(JSON.stringify(ra.rost)), 出す).taken : ra.rost || null;
      const 隊 = mk(隊将, 出す, ra.localTrain || 62, atkSide, g.factions[ra.faction].color, (i) => 寄せ手の席(始め + i), 出る組);
      for (const c of 隊) { c.加勢 = ra.id; c.ally = 援軍の印(g, army.faction, ra); c.allyFaction = ra.faction; }
      atk.push(...隊);
      加勢の控え.push({ 軍: ra.id, 控え: 地 - 出す });
    }
    /* 城方の隊立ては battle/defense.js に置いてある（門ごとの守備隊もそこで立つ）。 */
    const def = 城方の隊を立てる(g, castle, map, {
      defGens, 割り付け: sg.割り付け || null, side: defSide, color: defColor });
    /* 城の前に構える後詰（core/engun.js 城方の後詰ら・castleMap.js 前構えの所）。遊ぶ側の申し出は「援軍が
       いる場合で城攻めとなったら、その援軍は城攻めにも参加し、城の外で相手を待ち構えるような布陣（城の
       前面等で布陣して城攻めを防ぐ）」であった。城の下に陣を張る味方の軍は、寄せ手の来る側の外の門の前に
       布陣し、門へ寄せる寄せ手を迎え撃つ（ai.js 前に構える）。隊は始めから盤に立つ。後詰の印を付けて
       おき、戦のあとは城の帳ではなく後詰の軍へ返す（finishAssault の 後詰の始末：城が保てば城の下に
       陣を張ったまま、落ちれば退く）。広い盤だけ（狭い盤には城の外の野が無い）。一隊三千まで・
       三軍まで。あふれた兵は盤に出ず、軍に残る */
    const 前構えの控え = [], 前の隊 = [];
    if (map.広い) {
      const 立て = [];
      for (const ra of 城方の後詰ら(g, castle, army).slice(0, 3)) {
        const 将ら = (ra.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter((x) => x && !x.captive);
        const 総 = Math.max(0, ra.local || 0) + 将ら.reduce((a2, x) => a2 + (x.retinue || 0), 0);
        if (!将ら.length || 総 <= 0) continue;
        const n = 寄せ手の隊数(将ら.length, 総, SIEGE_CORPS_CAP, 6);
        const 隊将 = 将ら.slice(0, n);
        for (let i2 = 隊将.length; i2 < n; i2++) {
          隊将.push({ id: `${ra.id}-mae${i2}`, name: `後詰${i2 - 将ら.length + 1}の備`,
            lead: 54, valor: 54, wit: 48, gov: 44, retinue: 0, retTrain: ra.localTrain || 62 });
        }
        立て.push({ ra, 将ら, 隊将 });
      }
      const 全 = 立て.reduce((a2, x) => a2 + x.隊将.length, 0);
      let 席 = 0;
      for (const { ra, 将ら, 隊将 } of 立て) {
        const 直 = 隊将.reduce((a2, x) => a2 + (x.retinue || 0), 0);
        const 出す = Math.min(Math.max(0, ra.local || 0), Math.max(0, SIEGE_CORPS_CAP * 隊将.length - 直));
        let 出る組 = ra.rost || null, 控えの組 = [];
        if (ra.rost && (ra.local || 0) - 出す > 0) {
          const tk = rosterTake(JSON.parse(JSON.stringify(ra.rost)), 出す);
          出る組 = tk.taken; 控えの組 = tk.rest;
        }
        const 始め = 席;
        const 隊 = mk(隊将, 出す, ra.localTrain || 62, defSide, g.factions[ra.faction].color,
          (i2, n2) => 前構えの所(map, 始め + i2, 全), 出る組);
        席 += 隊.length;
        const 他家 = ra.faction !== castle.faction;
        for (const c of 隊) {
          /* 崩れたら、城の脇（構えた側の盤の端）へ退く。城の中へも、寄せ手の来た南へも逃げない */
          c.後詰 = { 軍: ra.id, 外: { x: c.x < map.cx ? -1 : 1, y: 0 } };
          c.前構え = { x: c.x, y: c.y };
          c.ally = 他家 ? "後詰・援軍" : "後詰"; c.allyFaction = ra.faction;
          c.formation = "横陣"; placeSquads(c, true);
        }
        前の隊.push(...隊);
        前構えの控え.push({ 軍: ra.id, 家: g.factions[ra.faction].name, 将: 将ら[0] ? 将ら[0].name : "後詰",
          側: defSide, 日: 1, 刻: 0, 角: Math.PI / 2, 方: "城の前", corps: 隊,
          入った: true, 入った刻: 0, 入った日: 1, 呼応した: true, 前構え: true,
          控え: Math.max(0, (ra.local || 0) - 出す), 控えの組 });
      }
    }

    if (kits) for (const c of atk) { const k = kits[c.id]; if (k && SIEGE_KIT[k]) c.kit = k; }
    const P = playerIsAtk ? atk : [...def, ...前の隊], E = playerIsAtk ? [...def, ...前の隊] : atk;
    const bb = createBattle(P, E, atkSide);
    bb.mode = "castle";
    bb.map = map;
    // 城攻めは一日がかり。盤の広さに合わせて伸ばす（山城は坂を登る道のりが長い）
    /* 広い盤では、城の大きさ（これまでの盤の幅）で決め、初日だけ南の端から寄せる道のりの
       ぶんを足す。城攻めは三日まで続く（engine.js 夜を明かす）。二日目からは陣が城に近い */
    bb.日の長さ = Math.round(1080 * clamp(Math.pow((map.旧 ? map.旧.w : FIELD.w) / 1600, 0.62), 1, 3.2));
    /* 付城から寄せるなら、寄せる道のりは付城から城までである */
    const 寄せ始め = map.付城 && map.付城.length ? Math.max(...map.付城.map((f) => f.y)) : FIELD.h;
    bb.dusk = bb.日の長さ + (map.広い ? Math.round(寄せる道のり(map, atk, 寄せ始め - map.cy) / (34 * fieldScale()) * 2.2) : 0);
    /* 寄せる道のりの刻。翌日の強攻も、はじめの陣から寄せ直すので同じだけ足す（engine.js 夜を明かす） */
    bb.寄せの刻 = bb.dusk - bb.日の長さ;
    if (map.広い) {
      bb.日数 = 城攻めの日数; bb.日 = 1; bb.日の始め = 0;
      /* 兵糧（GDD 9.2）。地図の月の扶持（core/kakomi.js）の三十分の一を一日に食う。
         寄せ手は月に二度（道中と囲み）、城は封鎖の扶持と囲みの食い潰しを食う */
      const 城保 = 城の保ち(g, castle);
      bb.兵糧 = {
        寄せ手: { 石: Math.max(0, Math.round(army.food || 0)), 日に: Math.max(1, Math.round(Math.round(army.men * 0.09) * 2 / 30)), 食った: 0 },
        城方: { 石: Math.max(0, Math.round(castle.food || 0)), 日に: Math.max(1, Math.round(城保.食 / 30)), 食った: 0 },
      };
      /* 城の兵糧は、遊ぶ側の城か、内を探った城でなければ読めない（城の帳と同じ見え方） */
      bb.兵糧見える = !playerIsAtk || canSee(g, castle);
    }
    for (const c of atk) { c.formation = "方陣"; placeSquads(c, true); }   // 狭い道を寄せるので固まる
    bb.gateParty = !!gateParty;
    bb.城の井戸 = castle.well == null ? 100 : castle.well;   // 水の手の断ちやすさ（battle/keiryaku.js）
    bb.橋を落とした = 橋落;                                     // 戦のあと、橋は落ちたままになる（core/hashi.js）
    // 守り手が打って出るか籠るか。優勢なら討って出る。
    const dMen = def.reduce((a, c) => a + corpsMen(c), 0);
    const aMen = atk.reduce((a, c) => a + corpsMen(c), 0);
    bb.sortie = playerIsAtk ? dMen > aMen * 0.85 : !!sg.sortie;
    bb.log.push({ t: 0, text: bb.sortie ? "守り手は城門を開いて討って出た。" : "守り手は曲輪に籠って寄せ手を待つ。" });
    const 渡り方 = map.実の地 ? "浅瀬か、ほかの橋へ回る" : "浅瀬へ回る";
    if (橋落) bb.log.push({ t: 0, text: 落ちたまま
      ? `城の前の川の橋は、前の戦で落ちたまま架け直されていない。寄せ手は${渡り方}。`
      : `城の前の川に架かる橋は、城方が落としてある。寄せ手は${渡り方}。` });
    if (map.付城 && map.付城.length) bb.log.push({ t: 0, text: `寄せ手は${map.付城.length > 1 ? "二つの付城" : "付城"}から寄せる。` });
    if (map.出城) bb.log.push({ t: 0, text: `大手の前には${map.出城.name}が構えている。` });
    /* 後詰（core/gotsume.js）。城を救いに向かう軍のうち、ひと月の道のりの内にいる者は、
       この城攻めのさなかに来た方の盤の端から現れる（engine.js 後詰を入れる）。
       隊はここで立てておき、刻が来るまで盤には置かない。広い盤だけ（狭い盤には端の野が無い）。
       一隊三千まで・六隊まで。あふれた兵は盤に出ず、軍に残る（寄せ手の控えと同じ） */
    bb.後詰 = [...前構えの控え];
    if (前構えの控え.length) {
      bb.log.push({ t: 0, text: `城の前には${前構えの控え.map((r) => `${r.家}の後詰（${r.将}・${fmt(r.corps.reduce((a2, c) => a2 + corpsMen(c), 0))}人）`).join("・")}が構え、寄せ手を待ち構えている。` });
    }
    /* 後詰の来る方。実際の土地の盤は、盤の下がいつも寄せ手の来た方とは限らず、城ごとに決まっている（map.回）ので、地図の上の向きの
       まま、盤の回りのぶんだけ戻して据える。言い表すのは、実際の方角（門の名と同じ） */
    const 回り = (map.回 || 0) * Math.PI / 2, 来る方 = (来) => { const 角 = map.実の地 && 来.実角 != null ? 来.実角 - 回り : 来.角; return { ...来, 角, 方: 方の名(角 + 回り) }; };
    if (map.広い) {
      for (const 来 of 盤に来る後詰(g, castle, army, 城攻めの日数).slice(0, 2).map(来る方)) {
        const ra = 来.軍;
        const 将ら = (ra.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter((x) => x && !x.captive);
        const 総 = Math.max(0, ra.local || 0) + 将ら.reduce((a2, x) => a2 + (x.retinue || 0), 0);
        if (総 <= 0) continue;
        const n = 寄せ手の隊数(将ら.length, 総, SIEGE_CORPS_CAP, 6);
        const 隊将 = 将ら.slice(0, n);
        for (let i = 隊将.length; i < n; i++) {
          隊将.push({ id: `${ra.id}-gotsume${i}`, name: `後詰${i - 将ら.length + 1}の備`,
            lead: 54, valor: 54, wit: 48, gov: 44, retinue: 0, retTrain: ra.localTrain || 62 });
        }
        const 直 = 隊将.reduce((a2, x) => a2 + (x.retinue || 0), 0);
        const 出す = Math.min(Math.max(0, ra.local || 0), Math.max(0, SIEGE_CORPS_CAP * n - 直));
        let 出る組 = ra.rost || null, 控えの組 = [];
        if (ra.rost && (ra.local || 0) - 出す > 0) {
          const tk = rosterTake(JSON.parse(JSON.stringify(ra.rost)), 出す);
          出る組 = tk.taken; 控えの組 = tk.rest;
        }
        const 隊 = mk(隊将, 出す, ra.localTrain || 62, defSide, g.factions[ra.faction].color,
          (i, n2) => 後詰の口(map, 来.角, i, n2), 出る組);
        const 他家 = ra.faction !== castle.faction;
        for (const c of 隊) {
          c.後詰 = { 軍: ra.id, 外: { x: Math.cos(来.角), y: Math.sin(来.角) } };
          c.ally = 他家 ? "後詰・援軍" : "後詰"; c.allyFaction = ra.faction;
          c.formation = "横陣"; placeSquads(c, true);
        }
        bb.後詰.push({ 軍: ra.id, 家: g.factions[ra.faction].name, 将: 将ら[0] ? 将ら[0].name : "後詰",
          側: defSide, 日: 来.日, 刻: 来.刻, 角: 来.角, 方: 来.方, corps: 隊, 入った: false,
          控え: Math.max(0, (ra.local || 0) - 出す), 控えの組 });
      }
      /* 城方には後詰の来る見込みが知らされている。寄せ手には知らせない（不意に現れる） */
      if (bb.後詰.length && !playerIsAtk) {
        const r0 = bb.後詰[0];
        bb.log.push({ t: 0, text: `${r0.家}の後詰（${r0.将}）が近くまで来ている。${日の名(r0.日)}のうちに${r0.方}から着く見込み。` });
      }
    }
    /* 内応（GDD 11.2 / 9.4）。

       密約を交わした側は、戦のさなかにその者を寝返らせられる。控えが無い古い
       記録では、これまでどおり寄せ手のものと読む。 */
    const 密約の主 = castle.intrigue
      ? (castle.intrigueOwner || (playerIsAtk ? g.player : army.faction)) : null;
    if (密約の主) {
      const 内応の側 = 密約の主 === (playerIsAtk ? g.player : castle.faction) ? "P" : "E";
      for (const c of bb.corps) {
        if (c.side !== defSide) continue;
        c.morale -= 20; for (const q of c.squads) q.cohesion -= 12;
        if (castle.intrigueBy && c.id === castle.intrigueBy) { c.内応 = true; c.内応の主 = 内応の側; }
      }
      const l0 = map.layers[0].gates[0]; l0.hp = 0; l0.broken = true;
      bb.log.push({ t: 0, text: "内応の手引きで大手門が開かれている。" });
      if (bb.corps.some((c) => c.内応)) {
        bb.log.push({ t: 0, text: "城中に内応を約した者がいる。頃合いを見て旗を翻させられる。" });
      }
    }
    if (!playerIsAtk && 柵を買えるか()) 柵の銭を持たせる(bb, g.factions[g.player].gold);      // 籠城の柵（battle/saku.js 金で結う）
    const 城の自ら = !!(風雲の城の選び && 風雲の城の選び.自ら);      // 家老から上の自ら率いる城攻め・籠城（上の野戦と同じ）
    setBattle({ 十日刻み: 十日刻みか(g),
      出陣前: !風雲城攻め || 城の自ら,
      ...(風雲城攻め ? { 一人: { ...風雲の一人(g), 隊id: 風雲の城の選び.隊id, 陣借り: 風雲の城の選び.陣借り, ...(城の自ら ? { 身分: null, 自ら: true } : {}) } } : {}),
      b: bb, armyId: army.id, castleId: castle.id, playerIsAtk, mode: "castle",
      実の戦場: !!map.実の地,                                        // 城ごとの実際の土地で戦う（出典を示し、戦のあとは盤を畳む。下の startBattle と同じ）
      reserveMen, reserveRost, 加勢: 加勢の控え,
      pName: g.factions[playerIsAtk ? army.faction : castle.faction].name,
      eName: g.factions[playerIsAtk ? castle.faction : army.faction].name,
      pColor: sideHue(playerIsAtk ? atkColor : defColor, true),
      eColor: sideHue(playerIsAtk ? defColor : atkColor, false),
      place: sg.下剋上 ? `${castle.name}（下剋上）` : castle.name,   // 風雲の下剋上の急襲（hitori/daimyo.js）
    });
  };

  // 戦役の判断（GDD 7.2）。総大将が、遅参を待つか先に攻めかかるかを決める。
  const campaignAct = (camp, act) => {
    if (act === "攻") {
      const list = camp.arrived.map((id) => g.armies.find((x) => x.id === id)).filter(Boolean);
      if (!list.length) return;
      const dest = g.castles.find((c) => c.id === camp.target);
      const main = list.find((a) => a.id === camp.armies[0]) || list[0];
      /* 劣勢の城方は打って出ずに籠る（core/kakomi.js 籠るか。キャンペーンだけ）。野戦は起きず、着陣した軍がそのまま囲みに
         入る。この月に強攻するか、囲んで待つかは、続けて開く囲みの帳で決める */
      if (dest && 籠るか(g, dest, main)) {
        setG((p2) => {
          const s = structuredClone(p2);
          const cc = s.campaigns.find((x) => x.id === camp.id);
          const ar = s.armies.find((x) => x.id === main.id), c = s.castles.find((x) => x.id === camp.target);
          if (cc && ar && c) s.monthEvents = [...(s.monthEvents || []), 合戦裁定.陣触れの軍で囲む(s, cc, ar, c)];
          return s;
        });
        return;
      }
      setG((p2) => {
        const s = structuredClone(p2);
        const cc = s.campaigns.find((x) => x.id === camp.id);
        if (cc) cc.decided = 刻みの札(s);
        return s;
      });
      startBattle(main, dest, camp);
      return;
    }
    setG((prev) => {
      const s = structuredClone(prev);
      const cc = s.campaigns.find((x) => x.id === camp.id);
      if (!cc) return s;
      cc.decided = 刻みの札(s);
      const castle = s.castles.find((c) => c.id === cc.target);
      if (act === "待") {
        const 刻 = 1 / 月の刻み(s);              // キャンペーンは十日ぶん、風雲モードはひと月ぶん
        cc.waited++;
        // 待てば敵は備えを固め、こちらは兵糧と士気を減らす
        castle.def = Math.min(100, castle.def + 2 * 刻);
        castle.food = Math.round(castle.food * 1.02 ** 刻);
        castle.localTrain = Math.min(100, castle.localTrain + 1.5 * 刻);
        for (const id of cc.arrived) {
          const a = s.armies.find((x) => x.id === id);
          if (!a) continue;
          a.food -= Math.round(a.men * 0.11 * 刻);
          if (a.food < 0) { a.food = 0; a.men = Math.round(a.men * 0.97 ** 刻); a.local = Math.round(a.local * 0.97 ** 刻); }
        }
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${cc.leaderName}は遅参を待った。${castle.name}の備えは固くなった（${十日刻みか(s) ? `待って${間の書き(s, cc.waited)}` : `${cc.waited}か月目`}）。` });
      } else {
        for (const id of [...cc.armies]) {
          const a = s.armies.find((x) => x.id === id);
          if (!a) continue;
          合戦裁定.withdrawArmy(s, a);          // 出陣元が奪われていても自領へ戻す
        }
        s.campaigns = s.campaigns.filter((x) => x.id !== cc.id);
        s.chronicle.push({ y: s.year, m: s.month, text: `${cc.leaderName}は兵を退いた。${castle.name}の攻略は成らなかった。` });
      }
      return s;
    });
  };

  /* 柵を金で結えるのは、遊ぶ人が家の蔵を預かる身のときだけ（キャンペーンと、風雲で大名になったあと）。
     風雲で主家に仕えるあいだは、これまでどおり（蔵は主家のもので、受け手なら兵の数だけで結える） */
  const 柵を買えるか = () => !!g.factions[g.player] && (!g.風雲 || 風雲の大名か(g));

  // 攻め口の方角。出陣元と目標の位置関係から東西南北に振り分ける。
  const attackFace = (fromId, toId) => {
    const a = nodeById(fromId), t = nodeById(toId);
    if (!a || !t) return "S";
    const dx = a.x - t.x, dy = a.y - t.y;      // 目標から見た攻め手の向き
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "E" : "W") : (dy > 0 ? "S" : "N");
  };
  // 城下に着いた。合戦の前に、寡兵ならば奇襲の策が献じられる（GDD 8.7）
  // foe を渡せば、城ではなく軍と軍の野戦になる（街道での行き合い）。
  const startBattle = (army, dest, camp, ambush, foe, sally, 場の支度済み = false) => {
    /* 風雲モード：主人公の上司が野に立つ戦は、見物でも盤を開く。奇襲の献策と出陣前の問い（自ら采を執るか
       委ねるか）は総大将の判断なので、足軽には問わない */
    /* 主人公が出る隊（上司の隊。陣借りなら、その戦の家の将の隊）。hitori/fuun.js 風雲の隊を選ぶ */
    const 風雲の選び = g.風雲 ? 風雲の隊を選ぶ(g, army, foe ? null : dest, foe || null) : null;
    const 風雲戦 = !!風雲の選び;
    if (風雲戦) ambush = null;
    /* 街道での行き合いで、ともに戦う軍（startClash が渡す id の並び） */
    const 居合わせた = (ids) => (ids || []).map((id) => g.armies.find((x) => x.id === id)).filter(Boolean);
    // 見物のときは画面を開かず、同じ規則で自動に解く
    if (g.autoPlay && !風雲戦) {
      if (foe) setG((prev) => 合戦裁定.resolveClashOffscreen(prev));
      else autoResolve(army.id, dest.id);
      return;
    }
    /* 奇襲の献策を挟むときは、相手の軍と、討って出た城方も一緒に控える。

       もとは { plan, army, dest, camp } しか控えず、答えたあとの再びの呼び出しで
       foe と sally が落ちていた。相手の軍が落ちれば、向かい合うのは軍ではなく城に
       なる。自家の城を救いに行った援軍が、その城を攻める形になり、盤の帯には
       「織田家 対 織田家」と出た。討って出た城方の兵も、そのまま消えていた。 */
    if (ambush === undefined) {
      const 束ねる = (a, ids) => [a, ...居合わせた(ids)].reduce((t, x) => ({ ...t, men: t.men + x.men, gens: [...t.gens, ...(x.gens || [])] }), { ...a, men: 0, gens: [] });
      const plan = dest.行き合い ? ambushPlan(g, 束ねる(army, dest.行き合い.味方), dest, 束ねる(foe, dest.行き合い.敵方)) : ambushPlan(g, army, dest, foe);
      if (plan) { setRaid({ plan, army, dest, camp, foe, sally }); return; }   // 献策を問う
    }
    /* 街道ごとの実際の戦場（battle/jitsu/michiba.js）。遊ぶ人の申し出は「キャンペーンの合戦マップもリアルなやつを実装して
       くださいね」。戦う街道の土地の元がまだ手もとに無ければ、取り寄せてから始め直す（奇襲の問いは、もう済んでいる）。
       取り寄せられないとき（つながっていない・その街道の元が無い・海路）は、これまでどおりの野で戦う */
    /* 戦う街道は、寄せ手が最後に通った街道。着いた軍には道が残っていないので、出陣元からの道の、目当ての一つ手前の宿で測る
       （城攻めの盤の向きと同じ決め方。core/gotsume.js 盤に来る後詰）。街道での行き合いは、行き合った区間（startClash が渡す）。
       寄せ手に来た道が無いとき（その城から出た軍）は、相手の軍の来た街道で、寄せ手は城の側に立つ */
    const 手前の宿 = (from, to) => { const 道 = from && to && from !== to ? findPath(from, to) : null; return 道 && 道.length >= 2 ? 道[道.length - 2] : null; };
    let 来る側 = null, 向かう側 = dest.id;
    if (dest.街道) [来る側, 向かう側] = dest.街道;
    else if (!(来る側 = 手前の宿(army.from, dest.id)) && foe) { const 敵の手前 = 手前の宿(foe.from, dest.id); if (敵の手前) { 来る側 = dest.id; 向かう側 = 敵の手前; } }
    const 場名 = 街道の場の名(来る側, 向かう側);
    if (!場の支度済み && (場を取り寄せるべきか(場名) || 持つ場(場名))) {
      if (場の支度Ref.current) return;                    // 支度の最中。始まりの合図が重なっても、始めるのは一度だけ
      場の支度Ref.current = 場名; set場の支度(場名);
      /* 「戦場を支度しています」の窓を一度描かせてから（四十ミリ秒）、盤の組み立てに入る。組み立て（土地を起こす）は一〜数秒かかり、
         そのあいだ画面は止まる。元を持っている街道（二度めの戦）でも、黙って止まらないよう窓を出す */
      Promise.all([場を取り寄せる(場名), new Promise((r) => setTimeout(r, 40))]).then(() => {
        場の支度Ref.current = null; set場の支度(null); startBattleRef.current(army, dest, camp, ambush ?? null, foe, sally, true);
      });
      return;
    }
    const 場の元 = 持つ場(場名);
    setBattleMap(null);
    const [戦の元, 戦の先] = dest.街道 || [army.from, dest.id];      // 行き合いなら、行き合った区間
    setFieldSeed(戦の元, 戦の先);      // 街道ごとに戦場が決まる
    /* 山越えの街道で戦うなら、野には山が立つ（GDD 8.1）。
       地図の上で山道・難所と引いてある道が、盤の上では平野になっていた。
       南宮山のような山を戦場に置けるようにしたので、街道の質をそのまま渡す。 */
    { const r = roadBetween(戦の元, 戦の先); setFieldKind(r ? r[3] : "街道"); }
    const atkGens = army.gens.map((id) => g.generals.find((x) => x.id === id)).filter(Boolean);
    // 行き合いなら、向かい合うのは城の守備ではなく相手の軍である
    const defGens = foe
      ? foe.gens.map((id) => g.generals.find((x) => x.id === id)).filter(Boolean)
      : g.generals.filter((x) => x.at === dest.id && x.faction === dest.faction && !x.captive);
    const playerIsAtk = army.faction === g.player;
    const defLocal = foe ? Math.max(0, foe.local)
      : Math.max(0, dest.local - Math.round(minGarrison(dest) * 0.4));
    // 出てくる兵の総数から戦場の広さを決める
    /* 同着した援軍は同じ側に立つ（GDD 7.4）。

       相手を軍として渡す戦（foe）のうち、街道での行き合い（startClash。場に 行き合い の控え）は、
       居合わせた者だけの戦である（core/ikiai.js が、同じ相手に当たる軍を一つの戦に束ねて渡す）。
       囲みを衝く後詰の戦や、城下で迎え撃つ戦は、相手は軍でも
       場は城である。もとは foe があればみな行き合いと同じに扱って援軍を載せなかったので、
       同じ月に同じ城へ着いた援軍（遊ぶ側が呼んだ他家の援軍・城の主が出した後詰）がいても、
       着いた一手だけで戦っていた。遊ぶ側の申し出は「同盟国から援軍要請があり、援軍に
       向かっても、他の軍を待つと選択しても、単独で戦うことにしかなりません」であった。 */
    /* 相手を軍として渡す城下の戦では、army はいつも城の側に立つ。その城に陣を張る味方の軍（在陣）や、その城を的に着いた
       援軍も、同じ側に並べる（core/engun.js 城方の後詰ら） */
    const 城方の軍 = new Set(foe && !dest.行き合い ? 城方の後詰ら(g, dest, foe).map((a) => a.id) : []);
    const 援軍ら = !foe
      ? g.armies.filter((a) => a.id !== army.id && a.at === dest.id
        && (a.aid === army.faction || (camp && camp.arrived.includes(a.id))))
      : dest.行き合い ? 居合わせた(dest.行き合い.味方)
        : g.armies.filter((a) => a.id !== army.id && a.id !== foe.id && a.at === dest.id
          && (!a.path || a.path.length <= 1) && !a.sieging
          && a.faction !== foe.faction && !同じ旗の下(g, a.faction, foe.faction)
          && (a.aid === army.faction || a.relief === dest.id || 城方の軍.has(a.id)));
    const aidMen = 援軍ら.reduce((t, a) => t + a.men, 0);
    /* 城方の後詰（core/engun.js 城方の後詰ら）。城の下に陣を張る味方の軍と、同じ月に着いた後詰は、
       城の兵と並んで城下の野戦に立つ。もとは城の兵だけが野に出て、陣を張る軍は眺めていた。
       相手を軍として渡す戦（囲みを衝く後詰の戦・城下で迎え撃つ戦）は、城方の側に城の兵が
       立たないので載せない。街道での行き合いでは、相手とともに居合わせた軍が、相手の側に並ぶ */
    const 城方の援軍ら = !foe ? 城方の後詰ら(g, dest, army) : dest.行き合い ? 居合わせた(dest.行き合い.敵方) : [];
    const 城方援兵 = 城方の援軍ら.reduce((t, a) => t + a.men, 0);
    /* 野の広さは、兵の数と隊の数で決める。隊が多いほど、翼を伸ばし、伏せ、
       迂回する余地が要る。兵数だけで決めていたころは、五隊も出せば戦場が
       一杯になり、横に並べて前へ出るのが精一杯であった。 */
    /* 総大将を並びの先頭に置く。布陣（lineup）は先頭を後ろの真ん中に据えるので、
       これで大将が本陣に座り、諸将がその前を固める形になる。
       当主が出ていなければ、器量の勝る者が大将である。 */
    const 出る将 = (army.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter(Boolean)
      .sort((a, b) => (b.lord ? 1 : 0) - (a.lord ? 1 : 0)
        || (b.lead + b.gov + b.wit) - (a.lead + a.gov + a.wit));
    /* 野の広さは、盤に立つ隊の数で決める。援軍の将を数え落としていたので、
       加勢が多い戦ほど野が狭く組まれ、隊が端へ押しつけられていた。 */
    const 援将数 = 援軍ら.reduce((t, a) => t + ((a.gens || []).length), 0)
      + (sally ? (sally.gens || []).length : 0)
      + 城方の援軍ら.reduce((t, a) => t + ((a.gens || []).length), 0);
    const 隊数 = Math.max(2, 出る将.length + 援将数 + Math.max(1, defGens.length));
    // 攻め口の方角に応じ、盤の四辺のどこから寄せるかを決める（GDD 8.1）
    let face = attackFace(戦の元, 戦の先);
    /* 戦場の型（GDD 8.1 / battle/kata.js）。戦う街道の性格――難所か山道か、大河を渡るか、
       湖のそばか、海沿いか、道のりが短いか――から野の型を決める。型は攻め口の向きに
       合わせて盤へ写すので、向きを先に決める。型に当たらない街道は、これまでどおり
       賽で撒いた野になる。 */
    const 総兵 = army.men + aidMen + 城方援兵 + defLocal + defGens.reduce((t, x) => t + x.retinue, 0);
    /* 街道の実際の戦場があれば、その土地に盤を据える。攻め口の方角は、街道が盤を横切る向きから決め直し、布陣は街道の
       通る開けた地に寄せる（街道の陣。下の lineup）。戦場の型は使わない */
    let 街道の陣 = null, 街道の場 = null;
    if (場の元) {
      const 場 = 街道の場 = 街道の野を組む(場の元, 総兵, 隊数);
      const 数える = (軍ら) => 軍ら.reduce((t, a) => t + (a.gens || []).length, 0);
      街道の陣 = 街道の陣を決める(場, 場の元.始 === 来る側, Math.round(175 * fieldScale()), Math.round(78 * fieldScale()), {
        寄: Math.min(MAX_CORPS, Math.max(1, atkGens.length) + 数える(援軍ら) + (sally ? (sally.gens || []).length : 0)),
        受: Math.min(MAX_CORPS, Math.max(1, defGens.length) + 数える(城方の援軍ら)) });
      if (街道の陣) face = 街道の陣.面;
    } else {
      const 型 = 野の型を決める(街道の性格(戦の元, 戦の先, face), FIELD_SEED, face);
      layoutField(総兵, 隊数, 型);
    }
    /* 初めの布陣（GDD 8.1）。

       横一列に並べていたので、隊が多いと盤からはみ出して端まで延びていた。
       十隊も出せば左右に千七百歩、野の幅を越える。

       段に分けて構える。総大将（並びの先頭）を後ろの真ん中に据え、
       ほかの将はその前を、中央から外へ振り分けて固める。
       一段に並べる数は野の幅から決めるので、どれだけ隊が増えても盤に収まる。 */
    const lineup = (isAtk, i, n) => {
      const 間 = Math.round(175 * fieldScale());   // 隊の間は隊の大きさ（足の尺）で取る
      /* 型の野が布陣の帯を渡したら（湖や海や山に脇を塞がれた野）、その帯の内に並べる。
         帯は攻め口に横切る向きの芯と幅（field.js 陣の帯）。東西から寄せる盤では、
         隊を並べる間を〇.六六に詰めている（下の E・W）ので、そのぶん列を多く取る */
      const 帯 = 街道の陣 ? 街道の陣.帯[isAtk ? "寄" : "受"] : 陣の帯.幅 > 0 ? 陣の帯 : null;
      const 詰め = face === "E" || face === "W" ? 0.66 : 1;
      const 列 = Math.max(1, Math.min(n, Math.floor((帯 ? 帯.幅 / 詰め : FIELD.w * 0.78) / Math.max(1, 間))));
      const 段数 = Math.ceil(n / 列);
      /* 前の列の、盤の縁からの割合。帯のある野は一段に並べる隊が少なく、段が深くなる。
         段の深さが盤の縁までに収まらなければ、前の列を前へ出す（三割六分まで）。さもないと
         後ろの段が盤の縁に押しつけられて、隊が重なった。帯の無い野はこれまでどおり。街道の実際の戦場で、縁から一割四分の列に
         街道のそばの広い陸が無いとき（海や湖が掛かる盤）は、帯が前の列の所（帯.前）を渡すので、そこまで内へ寄せる */
      const 段厚 = Math.round(78 * fieldScale());
      const 軸長 = face === "E" || face === "W" ? FIELD.w : FIELD.h;
      const near = 帯 ? Math.min(0.36, Math.max(0.14, 帯.前 || 0, (段数 * 段厚 + 80) / 軸長)) : 0.14, far = 1 - near;
      /* 並びの先頭は総大将である。後ろの段の真ん中に置き、
         残りを前の段から順に、中央から外へ埋める。 */
      /* 総大将には段を一つ与える。最後の段が半端に埋まると、そこへ大将が重なり、
         同じ所に旗が二つ立って見えた（浅井久政と熊谷直之）。本陣は独立させる。 */
      const 位 = i === 0 ? { 段: 段数, 席: 0, 幅: 1 } : (() => {
        const j = i - 1;                             // 総大将を除いた通し番号
        const 段 = Math.min(段数 - 1, Math.floor(j / 列));
        const 中 = j - 段 * 列;
        const 残 = Math.min(列, (n - 1) - 段 * 列);
        return { 段, 席: 中 - (残 - 1) / 2, 幅: 残 };
      })();
      const t2 = 位.席 * 間;
      const 奥 = 位.段 * 段厚;                       // 段の厚み（後ろへ下がる）
      const put = (ax, ay, f2) => ({ x: ax, y: ay, f: f2 });
      const 締 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const X = (v) => 締(v, 40, FIELD.w - 40), Y = (v) => 締(v, 40, FIELD.h - 40);
      // 後ろへ下がる向きは、盤のどちら側に立つかで決まる
      const 横芯 = 帯 ? 帯.中 : null;
      const S = () => put(X((横芯 ?? FIELD.w / 2) + t2), Y(isAtk ? FIELD.h * far + 奥 : FIELD.h * near - 奥), isAtk ? -Math.PI / 2 : Math.PI / 2);
      const N = () => put(X((横芯 ?? FIELD.w / 2) + t2), Y(isAtk ? FIELD.h * near - 奥 : FIELD.h * far + 奥), isAtk ? Math.PI / 2 : -Math.PI / 2);
      const E = () => put(X(isAtk ? FIELD.w * far + 奥 : FIELD.w * near - 奥), Y((横芯 ?? FIELD.h / 2) + t2 * 0.66), isAtk ? Math.PI : 0);
      const W = () => put(X(isAtk ? FIELD.w * near - 奥 : FIELD.w * far + 奥), Y((横芯 ?? FIELD.h / 2) + t2 * 0.66), isAtk ? 0 : Math.PI);
      const p0 = face === "N" ? N() : face === "E" ? E() : face === "W" ? W() : S();
      return 置ける所へ(p0);
    };

    /* 布陣の地を選ぶ（GDD 8.1）。

       森・林・川・集落・深田に陣は敷かない。木立の中で隊を組めば出るのに手間取り、
       村を踏めば民が逃げ、川と深田は言うまでもない。
       丘と山は、頂ではなく麓に構える。頂から降りるには時が要る。
       置けぬ地に当たったら、そのまわりを少しずつ探して、初めに見つかった
       置ける所へ寄せる。どこも駄目なら、元の所にそのまま置く（街道の実際の戦場の、水の上だけは別。下）。 */
    /* 後ろの五つは、街道の実際の戦場だけにある地（山の森・急な斜面・小川・川の深み・深田） */
    const 避ける地 = new Set(["forest", "wood", "village", "river", "deep", "ford", "marsh", "hill", "sakamichi", "yamamori", "kyushamen", "ogawa", "fukami", "fukada"]);
    /* 街道の実際の戦場では、街道の通る陸と地続きの所だけに置く（離れ小島や、盤の外でしかつながらない岬に置かない） */
    const 良 = (x, y) => x > 30 && y > 30 && x < FIELD.w - 30 && y < FIELD.h - 30
      && !避ける地.has(terrainAt(x, y)) && (!街道の場 || 陸続きか(街道の場, x, y));
    const 置ける所へ = (p0) => {
      if (良(p0.x, p0.y)) return p0;
      const 刻 = Math.round(46 * fieldScale());
      for (let r = 1; r <= 5; r++) {
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const x = p0.x + dx * 刻 * r, y = p0.y + dy * 刻 * r;
          if (良(x, y)) return { ...p0, x, y };
        }
      }
      /* 街道の実際の戦場で、水の上（渡れない淵。海・湖・大河）に残った隊は、いちばん近い陸へ移す（海や湖に沿う盤で、列の後ろの
         段が水に掛かったとき。michiba.js 陸へ寄せる）。移した先のまわりでも、同じように置ける所を探す */
      if (街道の場 && terrainAt(p0.x, p0.y) === "deep") {
        const 陸 = 陸へ寄せる(街道の場, p0, Math.round(88 * fieldScale()));
        if (陸 && terrainAt(陸.x, 陸.y) !== "deep") return 置ける所へ({ ...p0, x: 陸.x, y: 陸.y });
      }
      return p0;
    };
    /* 街道の実際の戦場で、隊の重なりを解く。置けぬ地に当たった隊は、まわりの置ける所へ寄せるが（上）、森や急な斜面の多い盤では、
       寄せた先がほかの隊の席のすぐそばになり、二つの隊が同じ所に重なって始まった（旗が一つに見える）。隊を並べ終えてから、
       ほかの隊に段の厚みの九分より近い隊を、いちばん近い、置けて、ほかの隊から離れた所へ移す。前の列を動かさないよう、
       総大将（並びの先頭）は後に回す。移す先は、敵から遠い側を先に探す。隊には広がりがあるので、まわりに淵（海・湖・大河）の
       ある所へは移さない（組が水に掛かる）。見つからなければ、そのまま。賽の野（これまでの戦場）は変えない */
    const 重なりを解く = (ls) => {
      if (!街道の場 || !ls || ls.length < 2) return 0;
      const 隔 = Math.round(78 * fieldScale()) * 0.9, 刻 = Math.round(46 * fieldScale()) / 2, 済 = [];
      const 幅 = Math.round(88 * fieldScale()), 八方 = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
      const 水際 = (x, y) => 八方.some(([dx, dy]) => terrainAt(x + dx * 幅, y + dy * 幅) === "deep" || terrainAt(x + dx * 幅 / 2, y + dy * 幅 / 2) === "deep");
      let 移した = 0;
      for (const c of [...ls.slice(1), ls[0]]) {
        const 近い = (x, y) => 済.some((o) => Math.hypot(o.x - x, o.y - y) < 隔);
        if (近い(c.x, c.y)) {
          const 向 = c.facing || 0, 候 = [];
          for (let r = 1; r <= 14 && !候.length; r++) {
            for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
              if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
              const x = c.x + i * 刻, y = c.y + j * 刻;
              if (良(x, y) && !近い(x, y) && !水際(x, y)) 候.push({ x, y, 点: Math.hypot(i, j) + 0.3 * (i * Math.cos(向) + j * Math.sin(向)) / r });
            }
          }
          if (候.length) {
            const 先 = 候.reduce((m, q) => (q.点 < m.点 ? q : m));
            c.x = Math.round(先.x); c.y = Math.round(先.y); c.tx = c.x; c.ty = c.y;
            if (c.squads) placeSquads(c, true);
            移した++;
          }
        }
        済.push(c);
      }
      return 移した;
    };
    const build = (gens0, local, train, side, yBase, facing, color, srcRost, isAtk) => {
      const gens = (gens0.length ? gens0 : [{ id: `gar-${dest.id}-${side}`, name: `${dest.name}守備隊`, lead: 52, valor: 50, wit: 45, gov: 45, retinue: 0, retTrain: train }])
        .slice(0, MAX_CORPS);
      const n = gens.length, per = Math.floor(local / n);
      const najimi = dest.najimi == null ? 70 : dest.najimi;
      // 地域家臣団の名簿を隊ごとに切り分ける（欠けた組は欠けたまま）
      let pool = srcRost && srcRost.length ? JSON.parse(JSON.stringify(srcRost)) : null;
      return gens.map((gen, i) => makeCorps(
        side, { ...gen, locRost: pool ? (() => { const tk = rosterTake(pool, per); pool = tk.rest; return tk.taken; })() : null },
        gen.retinue, per,
        Math.round(gen.retTrain * 0.7 + (gen.unity || 60) * 0.3),   // 直属は結束が効く
        Math.round(train * 0.7 + najimi * 0.3),                      // 地域は馴染が効く
        ...(() => { const p2 = lineup(isAtk, i, n); return [p2.x, p2.y, p2.f]; })(), color));
    };
    /* 向かい合う家は、城ではなく相手の軍である（行き合い・城下の野戦）。
       ここを城の家のままにしていたので、自家の城の下で戦うと
       「織田家 対 織田家」と出た。 */
    const defFaction = foe ? foe.faction : dest.faction;
    const atkColor = g.factions[army.faction].color, defColor = g.factions[defFaction].color;
    /* 内応（GDD 11.2）。密約を結んだのが遊ぶ側とは限らない。 */
    /* 相手を軍として渡す戦（行き合い・囲みを衝く・城下で迎え撃つ）では、向かい合うのは城の守り手ではない。城に内応の
       約束があっても、寄せてきた軍の士気は乱れない */
    const betray = !foe && !!dest.intrigue
      && ((dest.intrigueOwner || (army.faction === g.player ? g.player : null)) != null);
    // 同着した他家の援軍と、戦役に加わった寄騎は、自前の旗色のまま同じ側に立つ（GDD 7.4）
    // 街道での行き合いは、居合わせた者だけの戦である。後から来る寄騎は間に合わぬ。
    // 城方が討って出るなら、寄せ手の背を衝く形で同じ側に立つ（GDD 9.2）
    const allies = [...援軍ら, ...(sally ? [sally] : [])];
    const atkSide = playerIsAtk ? "P" : "E";
    const atkCorpsList = build(atkGens, army.local, army.localTrain, atkSide, playerIsAtk ? FIELD.h * 0.875 : FIELD.h * 0.14,
      playerIsAtk ? -Math.PI / 2 : Math.PI / 2, atkColor, army.rost, true);
    // 援軍は本隊の脇に並ぶ
    let off = 1;
    let slots = MAX_CORPS - atkCorpsList.length;      // 参陣できる残りの隊数
    for (const a of allies) {
      if (slots <= 0) break;
      const ag = a.gens.map((id) => g.generals.find((x) => x.id === id)).filter(Boolean);
      const col = g.factions[a.faction].color;
      const kind = 援軍の印(g, army.faction, a);
      /* 末の isAtk を渡していなかったので、援軍は寄せ手ではなく守り手の端に並んでいた。
         横の位置だけ後で振り直していたため、味方の援軍が敵陣の中に立っていた。 */
      const list = build(ag.slice(0, slots), a.local, a.localTrain, atkSide,
        playerIsAtk ? FIELD.h * 0.875 : FIELD.h * 0.14,
        playerIsAtk ? -Math.PI / 2 : Math.PI / 2, col, null, true);
      slots -= list.length;
      list.forEach((c, i) => {
        /* 援軍も本隊と同じ陣立てに連ねる（GDD 8.1）。

           もとは「盤の真ん中から左右へ、隊の幅ずつずらす」だけで、盤の縁を
           まるで見ていなかった。援軍が増えるほど端からはみ出し、野の外に隊が
           立っていた（遊ぶ側の申し出はこれである）。本隊の並びの続きとして
           席を採り、盤の内に収める。 */
        const 席 = atkCorpsList.length + i;
        const p2 = lineup(true, 席 + 1, 席 + 2);      // 総大将の席（0）は本隊が使う
        c.x = p2.x; c.y = p2.y; c.facing = p2.f; c.陣向き = p2.f;
        c.tx = c.x; c.ty = c.y;
        c.ally = kind; c.allyFaction = a.faction; c.armyId = a.id;
        placeSquads(c, true);
      });
      off++;
      atkCorpsList.push(...list);
    }
    /* 相手を軍として渡す戦では、その軍の名簿と練度で隊を立てる。もとは「城の守り手」の形のまま、その城の名簿から組んで
       いたので、小さな城の下では、何千の軍が来ていても、その城の地の兵の数までしか盤に立たなかった */
    const defList = build(defGens, defLocal, foe ? (foe.localTrain || 60) : dest.localTrain, playerIsAtk ? "E" : "P",
      playerIsAtk ? FIELD.h * 0.14 : FIELD.h * 0.875, playerIsAtk ? Math.PI / 2 : -Math.PI / 2, defColor, foe ? foe.rost : dest.rost, false);
    /* 城方の後詰は城の兵の脇に並ぶ（寄せ手の援軍と同じ陣立ての続き）。隊に armyId と 城方の後詰 の印を
       付け、戦のあとは城の帳ではなく後詰の軍へ返す（finishBattle の 城方の後詰の始末） */
    {
      let 席の残り = MAX_CORPS - defList.length;
      for (const a of 城方の援軍ら) {
        if (席の残り <= 0) break;
        const ag = (a.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter((x) => x && !x.captive);
        if (!ag.length) continue;
        const list = build(ag.slice(0, 席の残り), Math.max(0, a.local || 0), a.localTrain || 60, playerIsAtk ? "E" : "P",
          playerIsAtk ? FIELD.h * 0.14 : FIELD.h * 0.875, playerIsAtk ? Math.PI / 2 : -Math.PI / 2,
          g.factions[a.faction].color, a.rost, false);
        席の残り -= list.length;
        const kind = foe ? (a.faction === foe.faction ? "自領援軍" : "援軍") : a.faction === dest.faction ? "後詰" : "後詰・援軍";
        list.forEach((c, i) => {
          const 席 = defList.length + i;
          const p2 = lineup(false, 席 + 1, 席 + 2);
          c.x = p2.x; c.y = p2.y; c.facing = p2.f; c.陣向き = p2.f;
          c.tx = c.x; c.ty = c.y;
          c.ally = kind; c.allyFaction = a.faction; c.armyId = a.id; c.城方の後詰 = !foe;
          placeSquads(c, true);
        });
        defList.push(...list);
      }
    }
    /* 街道の実際の戦場では、並べ終えた隊の重なりを解く（上の 重なりを解く）。援軍や後詰も並べ終えてから、側ごとに見る */
    重なりを解く(atkCorpsList); 重なりを解く(defList);
    /* 川の深みをまたいで並んだ隊は、またがない所へ寄せる（battle/corps.js 陸に置く。ほかの隊に重ならない、置ける所だけ。無ければその
       まま置き、向こう岸に掛かる組をこちらの岸へ収める） */
    if (街道の場 && 街道の場.渡り) for (const ls of [atkCorpsList, defList]) {
      const 隔 = Math.round(78 * fieldScale()) * 0.9;
      for (const c of ls) 陸に置く(c, c.x, c.y, (x, y) => 良(x, y) && !ls.some((o) => o !== c && Math.hypot(o.x - x, o.y - y) < 隔));
    }
    /* 念のための留め（GDD 8.1）。

       布陣の席は盤の内に取ってあるが、隊には広がりがある――中心が縁の内でも、
       組は外へこぼれる。どの隊も、組ごと盤の内に収まるまで引き戻す。
       援軍や寄騎で隊が増えたときの取りこぼしを、ここで一括して塞ぐ。 */
    盤に収める(atkCorpsList); 盤に収める(defList);
    const P = playerIsAtk ? atkCorpsList : defList;
    const E = playerIsAtk ? defList : atkCorpsList;
    const bb = createBattle(P, E, playerIsAtk ? "P" : "E");
    // 自陣がどちらの側かを控える。攻め口の方角で変わるので、下側に決め打ちできない。
    bb.face = face;
    bb.myFar = playerIsAtk;      // 寄せ手は遠い側（far）から入る
    /* 戦場の型の名と一言（GDD 8.1）。合戦の初めに報せ、記録にも残す */
    if (野の型.名) {
      bb.野の型 = 野の型.名;
      bb.log.push({ t: 0, text: `戦場は${野の型.名}。${野の型.詞}。` });
    }
    if (dest.行き合い) {
      for (const [側, 軍ら] of [["味方", 援軍ら], ["敵", 城方の援軍ら]]) if (軍ら.length) {
        bb.log.push({ t: 0, text: `${側}には${軍ら.map((a) => `${g.factions[a.faction].name}の手勢${fmt(a.men)}人`).join("・")}が加わっている。` });
      }
    } else if (城方の援軍ら.length) {
      const 名 = 城方の援軍ら.map((a) => {
        const 頭 = g.generals.find((x) => x.id === (a.gens || [])[0]);
        return `${頭 ? 頭.name : g.factions[a.faction].name}の後詰${fmt(a.men)}人`;
      }).join("・");
      bb.log.push({ t: 0, text: `${dest.name}の城方には${名}が加わっている。` });
    }
    if (betray) {
      const 内応の側 = (dest.intrigueOwner || g.player) === g.player ? "P" : "E";
      for (const c of bb.corps) {
        if (c.side !== (playerIsAtk ? "E" : "P")) continue;
        c.morale -= 18; for (const q of c.squads) q.cohesion -= 10;
        if (dest.intrigueBy && c.id === dest.intrigueBy) { c.内応 = true; c.内応の主 = 内応の側; }
      }
      bb.log.push({ t: 0, text: "城内の内応者が動き、守り手の士気が乱れている。" });
      if (bb.corps.some((c) => c.内応)) {
        bb.log.push({ t: 0, text: "敵中に内応を約した者がいる。頃合いを見て旗を翻させられる。" });
      }
    }
    // 合戦の前に本陣を衝いた首尾を、盤の上に映す（GDD 8.7）
    if (ambush && ambush.done) {
      const mySide = ambush.atkIsPlayer ? "P" : "E";
      const foeSide = mySide === "P" ? "E" : "P";
      if (ambush.hit) {
        // 敵の総大将を討った。その隊は消え、残る敵は大きく崩れる。
        const tgt = ambush.target && bb.corps.find((c) => c.side === foeSide && c.id === ambush.target.id);
        if (tgt) { tgt.destroyed = true; tgt.order = "待機"; for (const q of tgt.squads) q.men = 0; }
        for (const c of bb.corps) {
          if (c.side !== foeSide || c === tgt) continue;
          c.morale = clamp(c.morale - 42, 5, 100);
          for (const q of c.squads) q.cohesion = clamp(q.cohesion - 26, 0, 100);
        }
        for (const c of bb.corps) if (c.side === mySide) c.morale = Math.min(100, c.morale + 12);
        bb.notices = [{ t: 0, kind: mySide === "P" ? "good" : "bad",
          text: `${ambush.head.name}が本陣を衝いた${ambush.target ? `。${ambush.target.name}討死` : ""}` }];
        bb.log.push({ t: 0, text: `${ambush.head.name}が敵の本陣を衝いた。${ambush.target ? `${ambush.target.name}は討たれ、` : ""}敵軍は崩れている。` });
        bb.ambushHit = true;
      } else {
        // 伏勢が露見した。こちらの士気が落ちる。
        for (const c of bb.corps) {
          if (c.side !== mySide) continue;
          c.morale = clamp(c.morale - 20, 5, 100);
          for (const q of c.squads) q.cohesion = clamp(q.cohesion - 10, 0, 100);
        }
        bb.notices = [{ t: 0, kind: mySide === "P" ? "bad" : "good", text: "伏勢が露見した" }];
        bb.log.push({ t: 0, text: `${ambush.head.name}の伏勢は露見した。味方の士気が落ちている。` });
      }
    }
    if (野の型.名) bb.notices = [...(bb.notices || []), { t: 0, kind: "info", text: `戦場：${野の型.名}` }];
    /* 家老から上で主人公が自ら率いる戦（自城の守りも）は、キャンペーンのふだんの合戦と同じに、出陣前の問い（自ら采を執るか
       委ねるか）を経て、総大将の下知で戦う（盤の身分は無し。勲功は主人公の隊で数える。hitori/fuun.js 主人公の戦の隊） */
    const 自ら = !!(風雲の選び && 風雲の選び.自ら);
    /* 柵を金で結う（battle/saku.js）。城へ寄せる側は結えない。軍と軍の野戦（foe：街道の行き合い・囲みを衝く・城下で
       迎え撃つ）は、盤の印では遊ぶ側が寄せ手になることが多いが、城へ寄せるのではないので結える */
    if ((!playerIsAtk || foe) && 柵を買えるか()) 柵の銭を持たせる(bb, g.factions[g.player].gold);
    setBattle({
      出陣前: !風雲戦 || 自ら,
      ...(風雲戦 ? { 一人: { ...風雲の一人(g), 隊id: 風雲の選び.隊id, 陣借り: 風雲の選び.陣借り, ...(自ら ? { 身分: null, 自ら: true } : {}) } } : {}),
      b: bb, armyId: army.id, castleId: dest.id, playerIsAtk, campId: camp ? camp.id : null,
      mode: foe ? "clash" : undefined, foeId: foe ? foe.id : null,
      /* 城の下・囲みの前の戦（街道での行き合いではない）。戦のあとの始末（finishClash）が、城は城の家に残ることを書く */
      城の戦: foe && !dest.行き合い ? dest.id : null,
      行き合い: dest.行き合い || null,
      奇襲済み: !!(ambush && ambush.done),                          // 本陣を衝いたあとは、城に籠る道は無い（下の 籠れる戦か）
      城方の後詰: foe ? [] : 城方の援軍ら.map((a) => ({ id: a.id, men: a.men })),
      /* 広く組まれる戦は、大合戦の曲にする（場面の曲）。街道の実際の戦場は盤の広さに頭打ちがあるので、頭打ちの前の広さで見る */
      大合戦: 野の広さ(総兵, 隊数).w0 > 大合戦の幅,
      実の戦場: !!場の元,
      /* 名のある古戦場を通る街道なら、見出し（出陣前の画面・合戦の上の帯）にその名を出す（遊ぶ人への問い「見出しに戦場の名を出すか」への
         答え：「出す」）。戦の後の文と年代記は、これまでどおり城の名で書く */
      ...(場の元 && 場の元.所 ? { 古戦場: 場の元.所, 街道の両端: [場の元.始, 場の元.終].map((id) => (nodeById(id) || {}).name || id) } : {}),
      sally: sally ? { castleId: sally.castleId, gens: sally.gens, local: sally.local } : null,
      pName: g.factions[playerIsAtk ? army.faction : defFaction].name,
      eName: g.factions[playerIsAtk ? defFaction : army.faction].name,
      // 上部に出す目印は、盤の駒と同じ色にする（自軍は藍、敵軍は朱）。
      // ここだけ家の色のままだと、数を見比べるときにどちらが自軍か紛れる。
      pColor: sideHue(playerIsAtk ? atkColor : defColor, true),
      eColor: sideHue(playerIsAtk ? defColor : atkColor, false),
      place: dest.name,
    });
  };

  startBattleRef.current = startBattle; startAssaultRef.current = startAssault; 門の備えRef.current = 門の備えを問う;
  /* 街道での行き合い（GDD 9.1）。城の壁は関わらぬ。野で軍と軍が当たる。
     相手の軍を、その場かぎりの「守り手」に仕立てて盤へ載せる。 */
  const startClash = (mine, foe, cl) => {
    const [甲, 乙] = 行き合う軍ら(g, cl), 先 = 甲.includes(mine);
    const 街道 = 先 ? [cl.u, cl.v] : [cl.v, cl.u];                     // 行き合った区間。こちらの来る側が先（実際の戦場の向き）
    /* 行き合い の控え：居合わせた軍だけの戦。味方・敵方 は、mine と foe のほかにともに戦う軍（startBattle・finishClash が使う） */
    const ほか = (軍ら, 主) => 軍ら.filter((a) => a !== 主).map((a) => a.id);
    startBattle(mine, {
      id: 街道[1], name: cl.place, faction: foe.faction, 街道,
      local: Math.max(0, foe.local), localTrain: foe.localTrain || 60,
      najimi: 70, def: 0, min: 60, hp: 0, rost: foe.rost, intrigue: false,
      行き合い: { aId: cl.aId, bId: cl.bId, 味方: ほか(先 ? 甲 : 乙, mine), 敵方: ほか(先 ? 乙 : 甲, foe) },
    }, null, null, foe);
  };

  /* 内応した者の始末（GDD 11.2）。

     戦のさなかに旗を翻した者は、そのまま新しい主のもとへ入る。役も寄騎の筋も
     いったん解け、城主の札も外れる――昨日までの家の差配を、そのまま引き継ぐ
     筋はない。忠誠は低いところから始まる（旧主を売った者である）。

     行き先は、新しい主の城のうち戦場にいちばん近いもの。落とした城があれば
     そこへ入る。 */
  const 内応の始末 = (s, b, { 攻め手, 守り手, atkSide, 落ちた城 }) => {
    for (const c of b.corps.filter((x) => x.寝返り)) {
      const gen = s.generals.find((x) => x.id === c.id);
      if (!gen) continue;
      const 新家 = c.side === atkSide ? 攻め手 : 守り手;
      if (!新家 || gen.faction === 新家) continue;
      const 旧家 = gen.faction;
      gen.faction = 新家;
      gen.役 = null; gen.役国 = null; gen.方面 = null; gen.寄親 = null; gen.的家 = null;
      for (const x of s.generals) if (x.寄親 === gen.id) x.寄親 = null;
      for (const cc of s.castles) if (cc.lordId === gen.id) cc.lordId = null;
      gen.loyal = Math.min(gen.loyal == null ? 60 : gen.loyal, 55);
      const 行き先 = (落ちた城 && 落ちた城.faction === 新家 ? 落ちた城 : null)
        || s.castles.find((cc) => cc.faction === 新家 && cc.id === (gen.本領 || gen.at))
        || s.castles.find((cc) => cc.faction === 新家);
      if (行き先) { gen.at = 行き先.id; gen.本領 = 行き先.id; } else { gen.at = null; }
      s.chronicle.push({ y: s.year, m: s.month,
        text: `${gen.name}が内応し、${(s.factions[旧家] || {}).name}を離れて`
          + `${(s.factions[新家] || {}).name}に付いた。` });
    }
  };

  const finishAssault = (b, ctx) => {
    setBattleMap(null);
    setG((prev) => {
      const s = structuredClone(prev);
      const army = s.armies.find((x) => x.id === ctx.armyId);
      const castle = s.castles.find((x) => x.id === ctx.castleId);
      if (!castle) { setBattle(null); return s; }
      const atkSide = ctx.playerIsAtk ? "P" : "E";
      const won = !!b.captured || b.result === atkSide;
      /* 囲みに並んで共に攻めた加勢の隊（startAssault の 加勢の立て）も、本隊とは別に数えて加勢の軍へ返す */
      const 加勢の軍 = (c) => c.加勢 || (c.detach && (b.corps.find((x) => x.id === c.parentId) || {}).加勢) || null;
      const 加勢の隊 = b.corps.filter((c) => 加勢の軍(c));
      const atkCorps = b.corps.filter((c) => c.side === atkSide && !加勢の隊.includes(c));
      /* 盤に現れた後詰の隊（engine.js 後詰を入れる）は城兵ではない。城の帳とは別に、
         後詰の軍へ返す（下の 後詰の始末） */
      const 後詰の隊 = b.corps.filter((c) => c.後詰);
      const defCorps = b.corps.filter((c) => c.side !== atkSide && !c.後詰);
      writeBackRosters(s, b, [...atkCorps, ...defCorps], army, castle);
      for (const c of [...atkCorps, ...加勢の隊, ...defCorps, ...後詰の隊]) {
        const gen = s.generals.find((x) => x.id === c.id);
        if (gen && !gen.rost) gen.retinue = Math.max(0, Math.round(gen.retinue - c.loss["直属"]));
      }
      const 加勢の始末 = [];
      for (const r of ctx.加勢 || []) {
        const ra = s.armies.find((x) => x.id === r.軍);
        if (!ra) continue;
        const 隊 = 加勢の隊.filter((c) => 加勢の軍(c) === ra.id);
        writeBackRosters(s, b, 隊, ra, null);
        if (!ra.rost) {
          ra.local = (r.控え || 0) + Math.round(隊.reduce((a2, c) => a2
            + c.squads.filter((q) => q.origin === "地域").reduce((t, q) => t + q.men, 0), 0));
        }
        加勢の始末.push({ ra, 失: Math.round(隊.reduce((a2, c) => a2 + c.loss["直属"] + c.loss["地域"], 0)) });
      }
      const 後詰の始末 = [];
      for (const r of b.後詰 || []) {
        if (!r.入った) continue;                       // 間に合わなかった後詰は、道中のまま
        const ra = s.armies.find((x) => x.id === r.軍);
        if (!ra) continue;
        const 隊 = 後詰の隊.filter((c) => c.後詰.軍 === ra.id);
        writeBackRosters(s, b, 隊, ra, null);
        const 地 = Math.round(隊.reduce((a2, c) => a2 + c.squads.filter((q) => q.origin === "地域").reduce((t, q) => t + q.men, 0), 0));
        if (!ra.rost) ra.local = 地 + (r.控え || 0);
        後詰の始末.push({ ra, r, 失: Math.round(隊.reduce((a2, c) => a2 + c.loss["直属"] + c.loss["地域"], 0)) });
      }
      const left = (corps) => Math.round(corps.reduce((a, c) => a + c.squads.filter((q) => q.origin === "地域").reduce((t, q) => t + q.men, 0), 0));
      const aLeft = left(atkCorps), dLeft = left(defCorps);
      // 戦場の外に控えていた後詰を軍へ戻す
      const back = ctx.reserveMen || 0;
      if (army) {
        if (ctx.reserveRost && ctx.reserveRost.length) army.rost = [...(army.rost || []), ...ctx.reserveRost];
        army.local = aLeft + back;
        if (army.rost) rosterSync(army, "rost", army.local, `arm-${army.id}`);
        army.men = army.local + atkCorps.reduce((a, c) => a + (s.generals.find((x) => x.id === c.id)?.retinue || 0), 0);
      }
      castle.local = Math.max(0, dLeft);
      /* 囲みの空いた方から落ち延びた城兵（engine.js 囲みを測る）。将も兵も、同じ家の
         いちばん近い城へ移る。城が落ちても、落ち延びた将は捕らわれない */
      { const 落 = defCorps.filter((c) => c.落ちた);
        const 逃げ先 = 落.length ? s.castles.filter((c2) => c2.faction === castle.faction && c2.id !== castle.id)
          .sort((a2, z) => Math.hypot(a2.x - castle.x, a2.y - castle.y) - Math.hypot(z.x - castle.x, z.y - castle.y))[0] : null;
        if (逃げ先) {
          const 地の兵 = Math.round(落.reduce((a2, c) => a2 + c.squads.filter((q) => q.origin === "地域").reduce((t, q) => t + q.men, 0), 0));
          castle.local = Math.max(0, castle.local - 地の兵);
          逃げ先.local = (逃げ先.local || 0) + 地の兵;
          if (逃げ先.rost) rosterSync(逃げ先, "rost", 逃げ先.local, `loc-${逃げ先.id}`);
          const 名ら = [];
          for (const c of 落) {
            const gen = s.generals.find((x) => x.id === c.id);
            if (gen && gen.at === castle.id && !gen.captive) { gen.at = 逃げ先.id; 名ら.push(gen.name); }
          }
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${castle.name}の城兵${fmt(地の兵)}人${名ら.length ? `（${名ら.join("・")}）` : ""}は囲みの空いた方から${逃げ先.name}へ落ち延びた。` });
        } }
      if (castle.rost) rosterSync(castle, "rost", castle.local, `loc-${castle.id}`);
      /* 数日がかりの城攻めで食った兵糧（engine.js 夜を明かす）。地図の月の扶持とは別に、
         夜を越すたびに一日ぶんずつ食っている */
      if (b.兵糧) {
        if (army && b.兵糧.寄せ手) army.food = Math.max(0, Math.round((army.food || 0) - b.兵糧.寄せ手.食った));
        if (b.兵糧.城方) castle.food = Math.max(0, Math.round((castle.food || 0) - b.兵糧.城方.食った));
      }
      内応の始末(s, b, {
        攻め手: army ? army.faction : (ctx.playerIsAtk ? s.player : castle.faction),
        守り手: castle.faction, atkSide, 落ちた城: won ? castle : null,
      });
      /* 城の傷み（GDD 9.3）。

         門は次の攻めまでに直る。焼けた板を張り替え、閂を打ち直せばよい。
         ところが、石垣を崩され、櫓を焼かれ、堀を埋められた城は、そう容易には
         元に戻らない。直せるのはその城の防備なりのものである――防備を上げて
         おかねば、脆い門しか建て直せない。

         そこで、攻めのあいだに壊された割に応じて、城の防備そのものを下げる。
         門の傷み（残った耐えの割）を七割五分、崩れた櫓の割を二割五分で見て、
         その半ばぶんを防備から引く。丸ごと壊された城は防備が半ばになる。
         次にこの城を攻めれば、門はそのぶん脆い（門の堅さ＝百十＋防備×十六）。

         もとは「破れた門一つにつき八分」であった。門を九分どおり削っても、
         破りきらなければ城は無傷のままで、攻めた甲斐がなかった。 */
      const 門ら = b.map.gates;
      const 総 = 門ら.reduce((a, g) => a + g.max, 0);
      const 残 = 門ら.reduce((a, g) => a + Math.max(0, g.hp), 0);
      const 門の傷 = 総 ? 1 - 残 / 総 : 0;
      const 本の施設 = b.map.fac.filter((f) => !f.出城);          // 出城の矢倉は城の防備に数えない（下の出城の始末）
      const 櫓の傷 = 本の施設.length ? 本の施設.filter((f) => f.hp <= 0).length / 本の施設.length : 0;
      const 崩れ = Math.max(0, Math.min(1, 門の傷 * 0.75 + 櫓の傷 * 0.25));
      const broke = 門ら.filter((gt) => gt.broken).length;
      const 前の防備 = Math.round(castle.def);
      castle.hp = Math.max(0, castle.hp - Math.round(castle.hp * 0.15 * broke));
      castle.def = Math.max(6, Math.round(castle.def * (1 - 崩れ * 0.5)));
      if (前の防備 - castle.def >= 1) {
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${castle.name}は門と櫓を破られ、防備が${前の防備}から${castle.def}に落ちた。`
            + `普請で建て直さねば、次の寄せ手には脆い門しか向けられない。` });
      }
      const aLoss = atkCorps.reduce((a, c) => a + c.loss["直属"] + c.loss["地域"], 0) | 0;
      const dLoss = defCorps.reduce((a, c) => a + c.loss["直属"] + c.loss["地域"], 0) | 0;
      s.chronicle.push({ y: s.year, m: s.month,
        text: `${castle.name}への強攻。${broke}つの門が破れ、寄せ手${fmt(aLoss)}人・守り手${fmt(dLoss)}人を失った。`
          + 加勢の始末.map(({ ra, 失 }) => `共に攻めた${s.factions[ra.faction].name}の加勢は${fmt(失)}人を失った。`).join("")
          + (won ? "城は落ちた。" : "寄せ手は退けられた。") });
      /* 計略の傷（battle/keiryaku.js）。水の手を断たれた城は井戸が傷み、焼き働きを受けた城は
         防備が少し落ちる（城下と外曲輪が焼けた）。どちらも成った数だけ */
      if (b.水の手) castle.well = Math.max(0, (castle.well == null ? 100 : castle.well) - 15 * b.水の手);
      if (b.焼き働き) castle.def = Math.max(6, Math.round(castle.def - b.焼き働き));
      if (b.水の手 || b.焼き働き) {
        s.chronicle.push({ y: s.year, m: s.month, text: `${castle.name}は${[b.水の手 ? "水の手を断たれ" : "", b.焼き働き ? "城下を焼かれ" : ""].filter(Boolean).join("、")}た。` });
      }
      /* 出城（castleMap.js 出城を組む）。落とされた出城は焼かれて失われ、普請し直さねば
         次の戦には立たない。持ちこたえた出城は残る。守り手を置かなかった出城は焼かれない */
      { const 出 = b.map.出城;
        if (出 && castle.出城) {
          if (出.落ちた && !出.捨てた) {
            s.chronicle.push({ y: s.year, m: s.month, text: `${castle.name}の${出.name}は寄せ手に落とされ、焼かれた。` });
            castle.出城 = null;
          } else if (!出.落ちた && !won) {
            s.chronicle.push({ y: s.year, m: s.month, text: `${出.name}は寄せ手を退け、持ちこたえた。` });
          }
        } }
      /* 武将の生死（GDD 12.3）。

         これは城が落ちる前に裁く。順序が肝心である。
           ・落城のあとでは城主が入れ替わっており、誰が誰を捕らえたのか判らなくなる
           ・落城のあとでは「滅亡の始末」の列が既に組まれている。そこから討死者を
             抜くと列の先頭が欠け、身の振り方を問う画面が丸ごと出なくなる
         かつては sackCastle のあとに置いていたため、大名を滅ぼしても
         登用の問いが出ない、ということが起きていた。 */
      for (const c of [...atkCorps, ...加勢の隊, ...defCorps, ...後詰の隊]) {
        const gen = s.generals.find((x) => x.id === c.id);
        if (!gen || c.detach || c.落ちた) continue;      // 落ち延びた将は、討たれも捕らわれもしない
        if (風雲で守られるか(s, gen)) continue;                      // 風雲の主人公（家老から上）は、総大将として出ても討たれも捕らわれもしない（値は仮。大名になればキャンペーンの当主と同じ）
        const lossRate = 1 - corpsMen(c) / Math.max(1, corpsMax(c));
        /* 潰走（士気も兵も尽きて戦場を落ちた隊）の将は、逃れる術が乏しい。
           捕らわれる目は大きく上げ、討たれる目はわずかに上げるにとどめる。
           討死ばかりでは、遊んでいて面白くない。 */
        /* 討死と捕縛の境（GDD 12.3）。

           落城のとき、城方の隊はたいてい壊滅している。壊滅の重み（＋〇.三）が
           そのまま乗るので、城が落ちるたびに四人も五人も討死していた。
           一度の攻城で名のある将が次々に消えるのでは、家が続かない。

           武将は雑兵ではない。旗本に囲まれ、落ちるか、捕らわれる。
           討たれるのは、そのうちのごく一部である。
           壊滅の重みを半ばに落とし、討死の境を上げ、あいだを捕縛にした。 */
        let risk = lossRate * 0.5 + (c.routed ? 0.14 : 0) + (c.潰 ? 0.08 : 0) + (c.destroyed ? 0.15 : 0)
          - gen.valor / 380 + Math.random() * 0.3 - 0.15;
        if (c.将討たれ) risk = 1;   // 一人働きで首を取られた将（hitori/tsunagi.js 将を討つ）は討死
        if (risk <= 0.60) continue;
        if (risk > 0.86) {
          // 討死。跡目は家督の定めに従う。
          notify(b, `${gen.name}、討死。`, c.side === "P" ? "bad" : "good");
          const heir = s.generals.find((x) => x.faction === gen.faction && x.id !== gen.id && !x.captive && !x.風雲の主);
          if (heir) heir.retinue += Math.round(gen.retinue * 0.5);
          const wasLord = gen.lord;
          将を除く(s, gen.id);
          if (wasLord) {
            if (gen.faction === s.player) s.succession = { dead: gen, cause: "討死した" };
            else succeed(s, gen, "討死した");
          } else s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が討死した${c.将討たれ && c.将討たれ.手 ? `（${c.将討たれ.手}が首を取った）` : ""}。` });
        } else {
          /* 捕縛。盤上から消さず、捕虜として相手の手に落ちる（GDD 12.3）。
             ここは castle を見る。かつては dest という在りもしない名を書いていたため、
             城攻めで誰かが捕らわれるたびに例外が起き、決着の始末が丸ごと流れていた。 */
          const winner = c.side === "P"
            ? (ctx.playerIsAtk ? castle.faction : army.faction)
            : (ctx.playerIsAtk ? army.faction : castle.faction);
          const g2 = s.generals.find((x) => x.id === gen.id);
          if (!g2) continue;
          notify(b, `${gen.name}、捕縛。`, c.side === "P" ? "bad" : "good");
          makePrisoner(s, g2, winner, castle.id);
          g2.retinue = Math.round(g2.retinue * 0.3);
          if (g2.lord) {
            const next = s.generals.filter((x) => x.faction === g2.faction && x.id !== g2.id && !x.captive && !x.風雲の主)
              .sort((a, z) => z.lead - a.lead)[0];
            if (next) { next.lord = true; g2.lord = false; }
          }
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${gen.name}は${s.factions[winner].name}に捕らえられた。` });
          // 捕らえたのが遊ぶ側なら、処遇を問う（野戦の側では前からそうしている）
          if (winner === s.player) s.captives = [...(s.captives || []), g2.id];
        }
      }
      /* 城が落ちた（GDD 9.3）。

         ここで army.local を aLeft（盤に立っていた隊の生き残り）で上書きしていた。
         戦場の外に控えていた後詰（back）が、勝った途端に消えていたことになる。
         一隊三千を超える兵は盤に出ないから、大軍で攻めるほど大きく消えた。
         二万で寄せて城を落とすと、一万二千が忽然と失せる。
         上（後詰を戻す件）で足したものを、そのまま捨ててはならない。 */
      /* 加勢の軍の将と総勢を数え直す。城が落ちれば、加勢は落城の始末（sackCastle）で自領へ帰る。落ちなければ、囲みに並んだ
         ままでいる（囲みが終わるか兵糧が尽きれば帰る。govern/war.js 囲みに加わる） */
      for (const { ra } of 加勢の始末) {
        ra.gens = (ra.gens || []).filter((id) => s.generals.some((x) => x.id === id && !x.captive));
        ra.men = Math.max(0, ra.local || 0)
          + ra.gens.reduce((a2, id) => a2 + ((s.generals.find((x) => x.id === id) || {}).retinue || 0), 0);
      }
      if (won && army) { army.local = aLeft + back; sackCastle(s, castle, army, true); 下剋上を見る(s); }
      /* 兵糧攻めに移った（engine.js 兵糧攻めに移る、または三日目の暮れ）。遊ぶ側の申し出は
         「兵糧攻めを選んだら、そのまま政務フェーズに戻って1カ月が経過するかたちとなり、
         兵糧攻めの結果が知らされる」であった。囲みの札で兵糧攻めを選んだ月と同じく、その月の
         兵糧攻めを当てて報せる（この月の囲みの札は強攻に使ったので、ここで兵糧攻めに替える）。
         城の兵糧と民心は、遊ぶ側の城か、内を探った城でなければ書かない（城の帳と同じ見え方）。
         報せは月の報せ（MonthReport）の「報せ」に足し、地図へ戻ったところで開いて見せる */
      if (!won && b.兵糧攻めへ && army && s.armies.includes(army)) {
        const sg = s.sieges.find((x) => x.castleId === castle.id && x.armyId === army.id);
        if (sg) {
          const 前の糧 = Math.round(castle.food || 0), 前の民 = Math.round(castle.min || 0);
          army.sieging = true;
          囲みを進める(s, sg);
          兵糧攻めを進める(s, sg, castle, army);
          const 開いた = castle.faction === army.faction;
          const 見える = castle.faction === s.player || canSee(s, castle);
          s.chronicle.push({ y: s.year, m: s.month, text: `${castle.name}への強攻を打ち切り、兵糧攻めに移った。` });
          const 報 = 開いた
            ? `${castle.name}への強攻を打ち切り、兵糧攻めに移った。${十日刻みか(s) ? "十日" : "ひと月"}の囲みで兵糧が尽き、${castle.name}は開城した。`
            : `${castle.name}への強攻を打ち切り、兵糧攻めに移った。${十日刻みか(s) ? "十日" : "ひと月"}囲んだ（囲みの締め${sg.enc}％・囲んで${囲みの長さ(s, sg)}）。`
              + (見える ? `城の兵糧 ${fmt(前の糧)}→${fmt(Math.round(castle.food))}、民心 ${前の民}→${Math.round(castle.min)}。`
                : "城の内は窺えない。");
          s.monthEvents = [...(s.monthEvents || []), 報];
          途中の報せに足す(s, 報);
        }
      }
      if (b.result === "P" && !ctx.playerIsAtk) {
        /* まず、物頭に届いた組頭を見る。居れば必ず提示する（盤の上で
           五十戦も働いた者であるから、賽で流してはならない）。
           居なければ、これまで通り手柄の隊から名も無き者を取り立てる。 */
        組頭の働きを記す(s, b, "P", castle ? castle.name : null);
        s.promo = 物頭を取り立てる(s, b.corps.filter((c) => c.side === "P"));
        if (!s.promo) {
          const 功 = 手柄の隊(s, b.corps.filter((c) => c.side === "P"), castle);
          if (功 && Math.random() < 0.30) s.promo = makePromotion(功.lord, s.generals, 功);
        }
      }
      /* 盤に現れた後詰の行く末（core/gotsume.js）。間に合った後詰は城の下に着いたものとする。
         城が保てば、身内の後詰は城の下に陣を張る（月送りで着いた後詰と同じ。囲みが続くなら、
         次の月に囲みを衝く）。他家の後詰は役を果たして引き揚げる。城が落ちていれば退く */
      for (const { ra, r, 失 } of 後詰の始末) {
        if (!s.armies.includes(ra)) continue;
        ra.gens = (ra.gens || []).filter((id) => s.generals.some((x) => x.id === id && !x.captive));
        ra.men = Math.max(0, ra.local || 0)
          + ra.gens.reduce((a2, id) => a2 + ((s.generals.find((x) => x.id === id) || {}).retinue || 0), 0);
        const 名 = `${r.家}の後詰`;
        /* 城の前に構えた後詰（startAssault の 前構えの控え）は、駆けつけたのではなく、はじめから城の前で
           寄せ手を迎え撃った */
        const 働き = r.前構え ? `${castle.name}の城の前に構えて寄せ手を迎え撃った` : `${castle.name}の城攻めのさなかに駆けつけ、寄せ手を衝いた`;
        if (!won && ra.men > 0 && (ra.faction === castle.faction || 同じ旗の下(s, ra.faction, castle.faction))) {
          合戦裁定.在陣させる(s, ra, castle);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${名}は${働き}（${fmt(失)}人を失う）。${r.前構え ? "城の下に陣を張ったままでいる。" : "城の下に陣を張った。"}` });
        } else {
          const home = 合戦裁定.withdrawArmy(s, ra);
          s.chronicle.push({ y: s.year, m: s.month,
            text: won
              ? `${名}は${r.前構え ? "城の前に構えて戦ったが" : "駆けつけたが"}、${castle.name}は落ちた（${fmt(失)}人を失う）。${home ? `${home.name}へ退いた。` : "帰る城がなかった。"}`
              : `${名}は${働き}（${fmt(失)}人を失う）。役を果たして${home ? `${home.name}へ` : ""}引き揚げた。` });
        }
      }
      /* 落とした橋は、戦のあとも落ちたままである（core/hashi.js）。城の防備を上げ直すまで
         架からない。城が落ちていれば、落とした城の傷んだ防備が起点になる */
      if (b.橋を落とした) {
        const 前から = !!castle.落橋;
        橋を落としたままにする(castle);
        if (!前から) {
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${castle.name}の前の川の橋は落ちたままである（防備を${橋を架け直す幅}上げ直せば架け直せる）。` });
        }
      }
      return s;
    });
    setBattle(null);
  };

  // 合戦の損害を組の名簿へ書き戻す。欠けた組は欠けたまま残る。
  const writeBackRosters = (s, b, corpsList, army, castle) => {
    /* 生き残り・手柄・誰の隊で戦ったかを名簿へ帰す。
       中身は core/roster.js の 戦の跡／戦の跡を記す にある（測れるように外へ出した）。 */
    const 跡 = 戦の跡(corpsList, b);
    for (const c of corpsList) {
      const gen = s.generals.find((x) => x.id === c.id);
      if (gen && gen.rost) { gen.rost = 戦の跡を記す(gen.rost, 跡); gen.retinue = rosterSum(gen.rost); }
    }
    if (army && army.rost) { army.rost = 戦の跡を記す(army.rost, 跡); army.local = rosterSum(army.rost); }
    if (castle && castle.rost) { castle.rost = 戦の跡を記す(castle.rost, 跡); }
  };

  /* 街道での行き合いと、城下の野戦（相手を軍として渡す戦）の決着。
     行き合いでは、勝った側の軍がそのまま道を進み、着いていれば城攻めに移る。負けた側は出陣元の城へ退く。
     日没ならば、双方とも兵を退く。 */
  const finishClash = (b, ctx) => {
    setG((prev) => {
      const s = structuredClone(prev);
      const mine = s.armies.find((x) => x.id === ctx.armyId);
      const foe = s.armies.find((x) => x.id === ctx.foeId);
      /* 行き合い の控え（startClash）。この戦の分だけを帳から落とす。同じ月に、ほかの敵とも行き合っていることがある */
      const 行 = ctx.行き合い || null;
      s.clashes = (s.clashes || []).filter((x) => (行 ? !(x.aId === 行.aId && x.bId === 行.bId) : !(x.aId === ctx.armyId || x.bId === ctx.armyId)));
      if (!mine || !foe) return s;
      const mySide = ctx.playerIsAtk ? "P" : "E", foeSide = ctx.playerIsAtk ? "E" : "P";
      const myCorps = b.corps.filter((c) => c.side === mySide);
      const foeCorps = b.corps.filter((c) => c.side === foeSide);
      writeBackRosters(s, b, [...myCorps, ...foeCorps], mine, null);
      writeBackRosters(s, b, [...myCorps, ...foeCorps], foe, null);
      for (const c of [...myCorps, ...foeCorps]) {
        const gen = s.generals.find((x) => x.id === c.id);
        if (gen && !gen.rost) gen.retinue = Math.max(0, Math.round(gen.retinue - c.loss["直属"]));
      }
      const left = (corps) => Math.round(corps.reduce((a, c) => a + c.squads.filter((q) => q.origin === "地域").reduce((t, q) => t + q.men, 0), 0));
      const ret = (corps) => corps.reduce((a, c) => a + (s.generals.find((x) => x.id === c.id)?.retinue || 0), 0);
      /* 城方が討って出ていたなら、その隊は本隊とは別に数える。
         討って出た兵は城の兵であって、後詰の軍の兵ではない。 */
      const 出撃 = ctx.sally || null;
      const 出撃隊 = 出撃 ? myCorps.filter((c) => 出撃.gens.includes(c.id)) : [];
      /* 同じ側に立った援軍（startBattle の 援軍ら。隊に armyId の印）も本隊とは別に数え、
         損害はそれぞれの軍へ返す。 */
      const 援の隊 = myCorps.filter((c) => c.armyId && c.armyId !== mine.id);
      const 敵の援の隊 = foeCorps.filter((c) => c.armyId && c.armyId !== foe.id);      // 行き合いで、相手とともに居合わせた軍
      const 本隊 = myCorps.filter((c) => !(出撃 && 出撃.gens.includes(c.id)) && !援の隊.includes(c));
      const 敵の本隊 = foeCorps.filter((c) => !敵の援の隊.includes(c));
      mine.local = left(本隊); mine.men = mine.local + ret(本隊);
      foe.local = left(敵の本隊); foe.men = foe.local + ret(敵の本隊);
      const 軍ら = (ids) => ids.map((id) => s.armies.find((x) => x.id === id)).filter(Boolean);
      const 援の軍 = 軍ら(行 ? 行.味方 : [...new Set(援の隊.map((c) => c.armyId))]);
      for (const ra of 援の軍) {
        const 隊 = 援の隊.filter((c) => c.armyId === ra.id);
        if (!隊.length) continue;
        ra.local = left(隊); ra.men = ra.local + ret(隊);
        if (ra.rost && ra.rost.length) rosterSync(ra, "rost", ra.local, `arm-${ra.id}`);
      }
      const 敵の援の軍 = 行 ? 軍ら(行.敵方) : [];
      for (const ra of 敵の援の軍) {
        const 隊 = 敵の援の隊.filter((c) => c.armyId === ra.id);
        if (!隊.length) continue;
        if (ra.rost) writeBackRosters(s, b, 隊, ra, null);
        else ra.local = left(隊);
        ra.men = ra.local + ret(隊);
      }
      const 我ら = [mine, ...援の軍], 敵ら = [foe, ...敵の援の軍];
      if (出撃) {
        const 城 = s.castles.find((x) => x.id === 出撃.castleId);
        if (城) {
          const 生還 = left(出撃隊);
          const 失った = Math.max(0, 出撃.local - 生還);
          城.local = Math.max(0, 城.local - 失った);
          if (城.rost) rosterSync(城, "rost", 城.local, `loc-${城.id}`);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${城.name}の城方は門を開いて討って出た（${fmt(出撃.local)}人のうち${fmt(失った)}人を失う）。` });
        }
      }
      const draw = b.result === "日没";
      const winSide = draw ? null : b.result;
      const 勝 = winSide == null ? null : (winSide === mySide ? mine : foe);
      const 負 = 勝 == null ? null : (勝 === mine ? foe : mine);
      /* 城の下・囲みの前の戦（startBattle の 城の戦）。mine は城を援けに来た側、foe は寄せてきた（囲んでいる）側である。
         どちらが勝っても、城は城の家のものである。街道での行き合いとは、書き残す文を分ける */
      const 城の戦 = ctx.城の戦 ? s.castles.find((x) => x.id === ctx.城の戦) : null;
      const 家名 = (fid) => (s.factions[fid] || {}).name || "";
      const 囲んでいた = !!foe.sieging;
      const 報せ = [];
      const 名乗る = (主, みな) => (行 ? 合戦裁定.側の名(s, みな) : s.factions[主.faction].name);
      const 我の名 = 名乗る(mine, 我ら), 敵の名 = 名乗る(foe, 敵ら);
      s.chronicle.push({ y: s.year, m: s.month,
        text: draw
          ? `${ctx.place}で${我の名}と${敵の名}の軍が${城の戦 ? "当たったが" : "行き合ったが"}、`
            + `日没により決着せず、両軍が兵を退いた（天候：${b.weather}）。`
          : `${ctx.place}で${我の名}と${敵の名}の軍が${城の戦 ? "当たり" : "行き合い"}、野戦となった。`
            + `${勝 === mine ? 我の名 : 敵の名}が勝った（天候：${b.weather}${b.orderly ? "・統制撤退" : ""}）。` });
      // 武将の生死（GDD 12.3）。野戦と同じ理屈で裁く。
      const 勝家 = 勝 ? 勝.faction : null;
      const 収める城 = () => {
        if (!勝家) return null;
        const home = s.castles.find((x) => x.id === 勝.from && x.faction === 勝家)
          || s.castles.find((x) => x.faction === 勝家);
        return home ? home.id : null;
      };
      for (const c of [...myCorps, ...foeCorps]) {
        const gen = s.generals.find((x) => x.id === c.id);
        if (!gen || c.detach) continue;
        if (風雲で守られるか(s, gen)) continue;                      // 風雲の主人公（家老から上）は討たれも捕らわれもしない（上の城攻めと同じ）
        const lossRate = 1 - corpsMen(c) / Math.max(1, corpsMax(c));
        /* 潰走（士気も兵も尽きて戦場を落ちた隊）の将は、逃れる術が乏しい。
           捕らわれる目は大きく上げ、討たれる目はわずかに上げるにとどめる。
           討死ばかりでは、遊んでいて面白くない。 */
        let risk = lossRate * 0.5 + (c.routed ? 0.14 : 0) + (c.潰 ? 0.08 : 0) + (c.destroyed ? 0.18 : 0)
          + ((c.frontTime || 0) > 40 ? 0.12 : 0) - gen.valor / 420 - (b.orderly ? 0.12 : 0);
        risk += Math.random() * 0.3 - 0.15;
        /* 討死。当主と器量者は、配下に守られ、あるいは自らの手で斬り抜けて
           戦場を離れる（難を逃れる）。大名が野戦で討たれるのは稀な事である。 */
        let fate = null;
        if (c.将討たれ) fate = "討死";   // 一人働きで首を取られた将（hitori/tsunagi.js 将を討つ）は討死
        else if (risk > 0.86 && Math.random() < 難を逃れる(gen)) fate = "討死";
        else if (勝家 && risk > 0.58
          && Math.random() < captureChance(gen) * (1 + (c.routed ? 1.4 : 0) + (c.潰 ? 1.2 : 0))) fate = "捕縛";
        if (fate) notify(b, `${gen.name}、${fate}。`, c.side === "P" ? "bad" : "good");
        else if (risk > 0.52) fate = "重傷"; else if (risk > 0.34) fate = "軽傷";
        if (!fate) continue;
        if (fate === "捕縛") {
          const hold = 収める城();
          if (!hold) { gen.hurt = 3; continue; }
          const heir = s.generals.find((x) => x.faction === gen.faction && x.id !== gen.id && !x.captive && !x.風雲の主);
          if (heir) heir.retinue += Math.round(gen.retinue * 0.5);
          if (gen.lord) {
            const next = s.generals.filter((x) => x.faction === gen.faction && x.id !== gen.id && !x.captive && !x.風雲の主)
              .sort((a, z) => z.lead - a.lead)[0];
            if (next) { next.lord = true; gen.lord = false; }
          }
          makePrisoner(s, gen, 勝家, hold);
          s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が捕らえられた。` });
          if (勝家 === s.player) s.captives = [...(s.captives || []), gen.id];
        } else if (fate === "討死") {
          const heir = s.generals.find((x) => x.faction === gen.faction && x.id !== gen.id);
          if (heir) heir.retinue += Math.round(gen.retinue * 0.5);
          将を除く(s, gen.id);
          if (gen.lord) {
            if (gen.faction === s.player) s.succession = { dead: gen, cause: "討死した" };
            else succeed(s, gen, "討死した");
          } else s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が討死した${c.将討たれ && c.将討たれ.手 ? `（${c.将討たれ.手}が首を取った）` : ""}。` });
        } else if (fate === "重傷") {
          gen.hurt = 3; gen.unity = Math.max(20, (gen.unity || 60) - 8);
          s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が重傷を負い、しばらく戦えない。` });
        } else {
          s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が軽傷を負った。` });
        }
      }
      if (行) {
        /* 街道での行き合い。勝った側の軍は、ともに戦った者もみなそのまま道を進み、もう着いていれば城攻めに移る。
           負けた側はみな出た城へ退き、後に続く軍も引き揚げる。日没なら、どちらも退く */
        const 勝ち手 = draw ? [] : 勝 === mine ? 我ら : 敵ら;
        const 的の名 = 勝 ? (nodeById(勝.target) || {}).name || "" : "";
        const 的ら = (draw ? [] : 勝 === mine ? 敵ら : 我ら).map((a) => [a, a.target]);      // 退いた軍からは的が消えるので、先に控える
        for (const 側 of [我ら, 敵ら]) {
          if (側 === 勝ち手) continue;
          const 帰 = [...new Set(側.map((a) => 合戦裁定.withdrawArmy(s, a)).filter(Boolean).map((c) => c.name))].join("・") || "本国";
          s.chronicle.push({ y: s.year, m: s.month,
            text: draw ? `${側 === 我ら ? 我の名 : 敵の名}の軍は${帰}へ退いた。`
              : `${側 === 我ら ? 我の名 : 敵の名}の軍は${帰}へ退き、${側 === 我ら ? 敵の名 : 我の名}は`
                + (勝.sieging ? `${的の名}の囲みを続けた。` : `${的の名}へ道を進めた。`) });
        }
        合戦裁定.行き合いの後に進ませる(s, 勝ち手);
        if (!draw) 報せ.push(勝.faction === s.player ? `${ctx.place}の野戦に勝った。軍はそのまま${的の名}へ向かう。`
          : `${ctx.place}の野戦に敗れ、軍は退いた。`);
        const 済 = new Set();
        for (const [a, 的] of 的ら) {
          if (!的 || 済.has(`${a.faction} ${的}`)) continue;
          済.add(`${a.faction} ${的}`);
          報せ.push(...後続を引き揚げる(s, a, 的, "へ向かう途中で敗れた"));
        }
        s.危急 = (s.危急 || []).filter((q) => s.armies.some((a) => a.id === q.armyId));      // 退いた軍の急報は落とす
      } else if (draw) {
        // どちらも道を進めない。それぞれ出陣元へ退く。
        for (const a of [mine, foe]) {
          const home = 合戦裁定.withdrawArmy(s, a);
          if (home) s.chronicle.push({ y: s.year, m: s.month,
            text: `${s.factions[a.faction].name}の軍は${home.name}へ退いた。` });
        }
        if (城の戦) {
          報せ.push(`${城の戦.name}の城下の野戦は日没により決着せず、両軍が兵を退いた。`,
            ...後続を引き揚げる(s, foe, 城の戦.id, "攻めを果たせなかった"));
        }
      } else {
        const home = 合戦裁定.withdrawArmy(s, 負);
        const 退き先 = home ? home.name : "本国";
        s.chronicle.push({ y: s.year, m: s.month,
          text: 勝 === mine
              ? `${家名(foe.faction)}の軍は${退き先}へ退いた。${城の戦.name}は${家名(城の戦.faction)}のもとに残った。`
              : `${家名(mine.faction)}の援軍は${退き先}へ退き、`
                + (囲んでいた ? `${城の戦.name}の囲みは続いている。` : `${家名(foe.faction)}の軍は${城の戦.name}へ寄せる。`) });
        // 援けた城には、軍のまま留まる（core/engun.js 他家の城に留まるか）
        if (城の戦 && 勝 === mine && mine.在陣 !== 城の戦.id) mine.救った = 城の戦.id;
        // すでに敵城の下まで来ていたなら、そのまま城攻めに移る
        /* ただし城を囲んでいた軍が後詰を退けたなら、囲みをそのまま続ける。着いた軍として
           並べ直していたので、囲みのさなかの城へ改めて寄せ、城の守り手ともう一度野戦を
           していた。 */
        /* その城の下に陣を張っていた軍が勝ったなら、陣を張ったままである。着いた軍として並べ直さない */
        if ((!勝.path || 勝.path.length <= 1) && !勝.sieging && !(城の戦 && 勝.在陣 === 城の戦.id)) {
          s.pendingArrivals = [勝.id, ...(s.pendingArrivals || []).filter((id) => id !== 勝.id)];
        }
        報せ.push(
          勝.faction !== s.player ? `${城の戦.name}の城下の野戦に敗れ、軍は退いた。`
              : 勝 === mine
                ? `${城の戦.name}の城下で${家名(foe.faction)}の軍を退けた。`
                  + `${城の戦.faction === s.player ? "" : `城は${家名(城の戦.faction)}のもとに残る。`}`
                : `${城の戦.name}の城下で${家名(mine.faction)}の援軍を退けた。`
                  + (囲んでいた ? "囲みは続いている。" : `軍はそのまま${城の戦.name}へ寄せる。`));
        /* 敗れて退いた軍の、後に続く軍も引き揚げる（govern/war.js 後続を引き揚げる）。援けに来た側が敗れたときは、後に続く
           のは攻める軍ではないので見ない */
        if (負 === foe) 報せ.push(...後続を引き揚げる(s, 負, 城の戦.id, 囲んでいた ? "の囲みを打ち払われた" : undefined));
      }
      if (報せ.length) s.monthEvents = [...(s.monthEvents || []), ...報せ];
      /* 同じ側に立った援軍の始末。勝てば城の前に残り、着いた軍として捌かれる（囲みの解けた
         城へ入るか、本国へ帰る）。敗れたか決着がつかねば、本隊と同じく退く。同じ月に
         もう一度、盤の外で囲みを衝かせない。（街道での行き合いは、上で済ませてある） */
      for (const ra of 行 ? [] : 援の軍) {
        if (!s.armies.includes(ra)) continue;
        if (!draw && 勝 === mine) continue;
        const home = 合戦裁定.withdrawArmy(s, ra);
        s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== ra.id);
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${s.factions[ra.faction].name}の援軍は${fmt(Math.max(0, ra.men))}人を残して${home ? `${home.name}へ` : ""}引き揚げた。` });
      }
      if (b.result === "P") {
        組頭の働きを記す(s, b, "P", null);
        s.promo = 物頭を取り立てる(s, b.corps.filter((c) => c.side === "P"));
        if (!s.promo) {
          const 功 = 手柄の隊(s, b.corps.filter((c) => c.side === "P"), null);
          if (功 && Math.random() < 0.35) s.promo = makePromotion(功.lord, s.generals, 功);
        }
      }
      return s;
    });
    setBattle(null);
  };

  /* ------------------------------------------------------ 天下分け目（GDD 12.6）

     兵が本拠に揃ったら野へ出る。盤は「分け目の盤を組む」が組む――どの城の誰が
     来たかで、その都度ちがう陣ができる。戦い終えたら、盤の上の兵を国の帳へ帰し、
     取る国を決めて沙汰を下す。 */
  const 野へ出る = () => {
    const w0 = g.分け目;
    if (!w0 || w0.残り > 0) return;
    /* 盤を組むと、出した兵が城の帳から引かれる。引いた盤をそのまま持ち回る。 */
    const s = structuredClone(g);
    const 組 = 分け目の盤を組む(s, s.分け目, { 味方: s.player });
    if (!組) {
      /* 野に立てる隊がない（城も将も尽きた）。触れを畳む。 */
      setG((p) => {
        const s2 = structuredClone(p);
        s2.分け目 = null;
        s2.msg = "野に出せる手が残っていない。天下分け目の触れは立ち消えた。";
        return s2;
      });
      return;
    }
    setG(s);
    const w = s.分け目;
    const 敵 = w.挑 === g.player ? w.受 : w.挑;
    setBattle({
      b: 組.b, mode: "wakeme", armyId: `wakeme-${w.挑}-${w.受}-${w.野}`,
      playerIsAtk: w.挑 === g.player,
      覚え: 組.覚え, 野: 組.野.id,
      pName: (g.factions[g.player] || {}).name, eName: (g.factions[敵] || {}).name,
      pColor: sideHue((g.factions[g.player] || {}).color, true),
      eColor: sideHue((g.factions[敵] || {}).color, false),
      place: 組.野.名,
    });
  };

  /* 天下分け目の決着。盤の兵を国の帳へ帰し、跡の帳を開く。 */
  const finishWakeme = (b, ctx) => {
    /* 筋書きの野（升目に焼いた地形）を畳む。畳まずに地図へ戻ると、次の野戦まで
       天下分け目の野が残る。 */
    筋書きを解く();
    setG((prev) => {
      const s = structuredClone(prev);
      const w = s.分け目;
      setBattle(null);
      if (!w) return s;
      const 私 = s.player;
      const 敵 = w.挑 === 私 ? w.受 : w.挑;
      /* 盤の上の兵を国の帳へ帰す。隊ごとに、出てきた城へ戻す。 */
      const 城の分 = {};
      for (const c of b.corps) {
        const 印 = c.分け目;
        const gen = s.generals.find((x) => x.id === c.id);
        const 直 = Math.round(c.squads.filter((q) => q.origin === "直属").reduce((a, q) => a + q.men, 0));
        const 地 = Math.round(c.squads.filter((q) => q.origin === "地域").reduce((a, q) => a + q.men, 0));
        if (gen) gen.retinue = Math.max(0, 直);
        if (!印) continue;
        const 先 = (印.城ら || [])[0];
        if (先) 城の分[先] = (城の分[先] || 0) + 地;
      }
      /* 生き残った在地の兵を、出てきた城へ帰す（出すときに引いてあるので足す）。 */
      for (const [cid, 兵] of Object.entries(城の分)) {
        const 城 = s.castles.find((c) => c.id === cid);
        if (!城) continue;
        城.local = Math.max(0, Math.round((城.local || 0) + 兵));
        城.rost = newRoster(城.local, `loc-${城.id}`);
      }
      const 引き分け = b.result === "日没";
      const 勝側 = b.result === "P" ? 私 : 敵;
      const 果私 = 分け目の戦果(b, 私), 果敵 = 分け目の戦果(b, 敵);
      if (引き分け) {
        /* 日暮れまで決着がつかなければ、双方とも兵を退く。国は動かない。 */
        s.分け目 = null;
        const 文 = "日が暮れた。天下分け目は決せぬまま、双方とも兵を退いた。";
        s.chronicle.push({ y: s.year, m: s.month, text: 文 });
        s.monthEvents = [...(s.monthEvents || []), 文];
        s.msg = 文;
        return s;
      }
      const 負側 = 勝側 === 私 ? 敵 : 私;
      const 果 = 負側 === 私 ? 果私 : 果敵;
      const 出た将ら = (ctx.覚え || []).filter((x) => x.家 === 負側
        || ((s.generals.find((gg) => gg.id === x.id) || {}).faction === 負側)).map((x) => x.id);
      set分け目の跡({ 勝: 勝側, 負: 負側, 出た将ら,
        果: { ...果, 割: 0.05 + 0.15 * (果.出した兵 ? 果.敗走兵 / 果.出した兵 : 0) } });
      return s;
    });
  };

  const finishBattle = (b, ctx) => {
    /* 街道の実際の戦場（battle/jitsu/michiba.js）で戦ったあとは、その盤を畳む（升目に焼いた地形を、地図へ持ち帰らない） */
    if (ctx.実の戦場) 筋書きを解く();
    /* 柵の費え（battle/saku.js 金で結う）。開戦までに遊ぶ側が結った柵のぶんを、蔵から払う */
    const 柵代 = 柵の費え(b);
    if (柵代 > 0) {
      const 歩 = Math.round(結った長さ(b.柵, "P"));
      setG((prev) => {
        const s = structuredClone(prev), f = s.factions[s.player];
        f.gold = Math.max(0, f.gold - 柵代);
        s.chronicle.push({ y: s.year, m: s.month, text: `${ctx.place || "野"}の戦に柵${歩}歩を結った（費え${柵代}貫）。` });
        return s;
      });
    }
    /* 風雲モード：主命の山賊退治の盤のあと。働きを記して屋敷へ戻り、それからその月を送る（選んでいた月の行い ctx.行い。
       上の 務めのあとで月を送る） */
    if (ctx.mode === "主命") { 務めのあとで月を送る(ctx.行い, (s) => 山賊退治の果て(s, b, ctx.務め || null)); return; }
    /* 風雲モード：威力偵察の盤のあと。討たれた兵を城と上司の手勢から減らし、働きを記して屋敷へ戻り、それからその月を送る */
    if (ctx.mode === "偵察") { 務めのあとで月を送る(ctx.行い, (s) => 偵察の果て(s, b)); return; }
    /* 風雲モード：主人公の働き（盤の b.一人働き：討ち取り・体力・討死）を記す。勝ち負けと損害は、下のふだんの道で書き戻す */
    if (ctx.一人 && ctx.一人.風雲) {
      const 場所 = ctx.mode === "castle" ? `${ctx.place || ""}${ctx.playerIsAtk ? "攻め" : "の籠城"}` : ctx.place;
      setG((prev) => 戦の勲功を記す(structuredClone(prev), b, 場所, { 陣借り: !!ctx.一人.陣借り, 隊id: ctx.一人.隊id, 自ら: !!ctx.一人.自ら,
        城攻め: ctx.mode === "castle" ? (ctx.playerIsAtk ? "攻め" : "守り") : null }));
    }
    if (ctx.mode === "wakeme") return finishWakeme(b, ctx);
    if (ctx.mode === "castle") return finishAssault(b, ctx);
    if (ctx.mode === "clash") return finishClash(b, ctx);
    setG((prev) => {
      const s = structuredClone(prev);
      const army = s.armies.find((x) => x.id === ctx.armyId);
      const castle = s.castles.find((x) => x.id === ctx.castleId);
      const draw = b.result === "日没";
      const playerWon = b.result === "P";
      const atkWon = draw ? false : (ctx.playerIsAtk ? playerWon : !playerWon);
      const side = (sd) => b.corps.filter((c) => c.side === sd);
      const atkCorps = ctx.playerIsAtk ? side("P") : side("E");
      const defCorps = ctx.playerIsAtk ? side("E") : side("P");
      writeBackRosters(s, b, [...atkCorps, ...defCorps], army, castle);
      for (const c of [...atkCorps, ...defCorps]) {
        const gen = s.generals.find((x) => x.id === c.id);
        if (gen && !gen.rost) gen.retinue = Math.max(0, Math.round(gen.retinue - c.loss["直属"]));
      }
      const left = (corps) => Math.round(corps.reduce((a, c) => a + c.squads.filter((q) => q.origin === "地域").reduce((t, q) => t + q.men, 0), 0));
      /* 同じ側に立った援軍（寄せ手の 援軍ら・城方の 城方の後詰。隊に armyId の印）は、本隊の兵でも城の兵でも
         ない。それぞれの軍へ返す（下の 城方の後詰の始末・援軍の帰国）。もとは本隊と城の帳に数えたうえで
         援軍の軍にも返していたので、援軍の生き残りが二重になっていた */
      const atkLeft = left(atkCorps.filter((c) => !c.armyId)), defLeft = left(defCorps.filter((c) => !c.armyId));
      if (army) { army.local = atkLeft; army.men = atkLeft + atkCorps.reduce((a, c) => a + (s.generals.find((x) => x.id === c.id)?.retinue || 0), 0); }
      /* 城に残った守備兵の名簿も欠けたまま持ち越す。

         残した数は、城の在地兵のうち野へ出さなかった分である。守備の最低数を
         そのまま足していたので、在地兵がその数に満たない小城では、戦のあとに
         兵が湧いていた（岡豊城は在地百九十九人、最低数の四割は二百五十六人。
         野戦のたびに五十七人ずつ増えていた）。城が抱えていた数を超えない。 */
      const keep = Math.min(castle.local, Math.round(minGarrison(castle) * 0.4));
      castle.local = Math.max(0, keep + defLeft);
      if (castle.rost) rosterSync(castle, "rost", castle.local, `loc-${castle.id}`);
      内応の始末(s, b, {
        攻め手: army ? army.faction : s.player, 守り手: castle.faction,
        atkSide: ctx.playerIsAtk ? "P" : "E", 落ちた城: null,
      });
      s.chronicle.push({ y: s.year, m: s.month,
        text: draw ? `${castle.name}下の野戦は日没により決着せず、両軍が兵を退いた（天候：${b.weather}）。`
          : `${castle.name}下の野戦。${atkWon ? "攻め手" : "守り手"}が勝利した（天候：${b.weather}${b.orderly ? "・統制撤退" : ""}）。` });
      // 武将の生死（GDD 12.3）
      for (const c of [...atkCorps, ...defCorps]) {
        const gen = s.generals.find((x) => x.id === c.id);
        if (!gen || c.detach) continue;
        if (風雲で守られるか(s, gen)) continue;                      // 風雲の主人公（家老から上）は討たれも捕らわれもしない（上の城攻めと同じ）
        const lossRate = 1 - corpsMen(c) / Math.max(1, corpsMax(c));
        /* 潰走（士気も兵も尽きて戦場を落ちた隊）の将は、逃れる術が乏しい。
           捕らわれる目は大きく上げ、討たれる目はわずかに上げるにとどめる。
           討死ばかりでは、遊んでいて面白くない。 */
        let risk = lossRate * 0.5 + (c.routed ? 0.14 : 0) + (c.潰 ? 0.08 : 0) + (c.destroyed ? 0.18 : 0)
          + ((c.frontTime || 0) > 40 ? 0.12 : 0) - gen.valor / 420 - (b.orderly ? 0.12 : 0);
        risk += Math.random() * 0.3 - 0.15;
        /* 討死。当主と器量者は、配下に守られ、あるいは自らの手で斬り抜けて
           戦場を離れる（難を逃れる）。大名が野戦で討たれるのは稀な事である。 */
        let fate = null;
        if (c.将討たれ) fate = "討死";   // 一人働きで首を取られた将（hitori/tsunagi.js 将を討つ）は討死
        else if (risk > 0.86 && Math.random() < 難を逃れる(gen)) fate = "討死";
        else if (risk > 0.58
          && Math.random() < captureChance(gen) * (1 + (c.routed ? 1.4 : 0) + (c.潰 ? 1.2 : 0))) fate = "捕縛";
        if (fate) notify(b, `${gen.name}、${fate}。`, c.side === "P" ? "bad" : "good");
        else if (risk > 0.52) fate = "重傷"; else if (risk > 0.34) fate = "軽傷";
        if (!fate) continue;
        if (fate === "捕縛") {
          // 捕らえた側の勢力と、その者を収める城
          const winner = b.result === "P" ? (ctx.playerIsAtk ? army.faction : castle.faction)
            : (ctx.playerIsAtk ? castle.faction : army.faction);
          const hold = winner === castle.faction ? castle.id
            : (s.castles.find((x) => x.faction === winner) || castle).id;
          const heir = s.generals.find((x) => x.faction === gen.faction && x.id !== gen.id && !x.captive && !x.風雲の主);
          if (heir) heir.retinue += Math.round(gen.retinue * 0.5);
          if (gen.lord) {
            const next = s.generals.filter((x) => x.faction === gen.faction && x.id !== gen.id && !x.captive && !x.風雲の主)
              .sort((a, z) => z.lead - a.lead)[0];
            if (next) { next.lord = true; gen.lord = false; }
          }
          makePrisoner(s, gen, winner, hold);
          s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が捕らえられた。` });
          if (winner === s.player) s.captives = [...(s.captives || []), gen.id];   // 処遇を問う
        } else if (fate === "討死") {
          const heir = s.generals.find((x) => x.faction === gen.faction && x.id !== gen.id);
          if (heir) heir.retinue += Math.round(gen.retinue * 0.5);
          将を除く(s, gen.id);
          if (gen.lord) {
            if (gen.faction === s.player) s.succession = { dead: gen, cause: "討死した" };
            else succeed(s, gen, "討死した");
          } else s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が討死した${c.将討たれ && c.将討たれ.手 ? `（${c.将討たれ.手}が首を取った）` : ""}。` });
        } else if (fate === "重傷") {
          gen.hurt = 3; gen.unity = Math.max(20, (gen.unity || 60) - 8);
          s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が重傷を負い、しばらく戦えない。` });
        } else {
          s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}が軽傷を負った。` });
        }
      }

      /* 救いに来た城は、勝っても落とさない（GDD 9.2）。

         囲みを解く後詰の戦は、城ではなく囲んでいる軍と当たるものである。
         ところが盤の上では、その戦も「城を的とする合戦」の形で立てていた
         （startBattle に城を渡し、名だけ「◯◯の囲み」と改めていた）。勝った
         あとの始末が城を的と見なすので、救ったはずの城をそのまま落としていた。

         実際、織田が従属の水野から援軍を求められて出し、囲みを打ち払って
         勝ったのに、そのまま水野の城を攻め落とす形になった。援軍が城を奪うなら、
         誰も援軍を頼めない。

         味方の城（自家・臣従・従属・同盟――約束のある間柄すべて）であれば、
         勝っても囲みを解くだけにする。 */
      const 救いの戦 = !!army && !!castle && castle.faction !== army.faction
        && (援けに着く(s, army, castle) || underMyBanner(s, army.faction, castle.faction));
      if (atkWon && army && 救いの戦) {
        /* 囲みは解けた。城はそのまま城主のもとに残り、軍は城下に在陣する。 */
        s.sieges = (s.sieges || []).filter((x) => x.castleId !== castle.id);
        army.sieging = false;
        合戦裁定.在陣させる(s, army, castle);
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${castle.name}の囲みを打ち払った。城は${s.factions[castle.faction].name}のもとに残り、`
            + `${s.factions[army.faction].name}の軍は城下に陣を張った。` });
      } else if (atkWon && army) {
        if (castle.local < 200) {
          army.local = atkLeft;
          sackCastle(s, castle, army, true);
          下剋上を見る(s);                        // 風雲：下剋上の城なら、同じ書き換えの中で成す
        } else {
          army.sieging = true;
          s.sieges = [...s.sieges.filter((x) => x.castleId !== castle.id), { castleId: castle.id, armyId: army.id, months: 0, decided: null }];
        }
      } else if (army) {
        /* 敗れた（あるいは日没で決着せぬ）軍は退く。
           出陣元だけを探して見つからなければ何もしない、という書き方をしていたため、
           留守に出陣元を奪われていると、軍だけ消えて将は at が空のまま残っていた。
           盤にも城の帳面にも現れず、遊ぶ側からは「武将が消えた」と映る。
           withdrawArmy は、出陣元が駄目なら手近な自領へ落とし、
           それも無ければいま踏んでいる地の城へ将を預ける。 */
        army.local = atkLeft;
        const home = 合戦裁定.withdrawArmy(s, army);
        s.chronicle.push({ y: s.year, m: s.month,
          text: home
            ? `${s.factions[army.faction].name}の軍は${home.name}へ退いた（${fmt(Math.max(0, atkLeft))}人）。`
            : `${s.factions[army.faction].name}の軍は退いたが、帰る城がなかった。` });
        /* 攻めに敗れて退いた軍の、後に続く軍も引き揚げる（govern/war.js 後続を引き揚げる）。遊ぶ側の申し出は「敵も城攻めに
           失敗して敗退したのなら後続軍も含めて撤退すべきですね」であった */
        const 退いた文 = 後続を引き揚げる(s, army, castle.id, draw ? "攻めを果たせなかった" : undefined);
        if (退いた文.length) s.monthEvents = [...(s.monthEvents || []), ...退いた文];
      }
      /* 城方の後詰の始末（startBattle の 城方の援軍ら・core/engun.js 野戦の後の後詰）。損害を後詰の軍へ返す。
         城方が勝てば、城の下に陣を張ったまま次の寄せにも立つ。城が囲まれたなら、兵が残っていれば城の下に
         踏みとどまり（城攻めの盤では城の前に構え、翌月には囲みを衝く後詰に立つ）、残っていなければ退く。
         城が落ちれば退く。この月にもう一度戦わないよう、着いた軍の控えからも外す */
      for (const a of [...s.armies]) {
        const 隊 = b.corps.filter((c) => c.armyId === a.id && c.城方の後詰);
        if (!隊.length) continue;
        const 発 = ((ctx.城方の後詰 || []).find((x) => x.id === a.id) || {}).men || a.men;
        if (a.rost) writeBackRosters(s, b, 隊, a, null);
        else a.local = left(隊);
        a.gens = (a.gens || []).filter((id) => s.generals.some((x) => x.id === id && !x.captive && x.faction === a.faction));
        a.men = Math.max(0, a.local || 0) + a.gens.reduce((t, id) => t + ((s.generals.find((x) => x.id === id) || {}).retinue || 0), 0);
        s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== a.id);
        const 今の城 = s.castles.find((x) => x.id === castle.id);
        const 味方の城 = !!今の城 && (今の城.faction === a.faction || 同じ旗の下(s, 今の城.faction, a.faction));
        const 道 = 味方の城 && a.gens.length ? 野戦の後の後詰(!atkWon, a.men, 発) : "退く";
        const 名 = `${s.factions[a.faction].name}の後詰`;
        const 失 = Math.max(0, Math.round(発 - a.men));
        if (道 === "留まる") {
          合戦裁定.在陣させる(s, a, 今の城);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${名}は${castle.name}の城下の野戦に加わり（${fmt(失)}人を失う）、${atkWon ? "城が囲まれても" : ""}城の下に陣を張った。` });
        } else {
          const home = 合戦裁定.withdrawArmy(s, a);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${名}は${castle.name}の城下の野戦に加わったが（${fmt(失)}人を失う）、${home ? `${home.name}へ` : ""}退いた。` });
        }
      }
      // 援軍は損害を反映して帰国させる（城方の後詰は上で始末した）
      for (const a of [...s.armies]) {
        const corpsOf = b.corps.filter((c) => c.armyId === a.id && !c.城方の後詰);
        if (!corpsOf.length) continue;
        const men = corpsOf.reduce((t, c) => t + c.squads.filter((q) => q.origin === "地域").reduce((u, q) => u + q.men, 0), 0);
        a.local = Math.round(men);
        const home = 合戦裁定.withdrawArmy(s, a);       // 寄騎の帰り先も同じ理屈で探す
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${s.factions[a.faction].name}の援軍は${Math.round(men)}人を残して${home ? `${home.name}へ` : ""}引き揚げた。` });
      }
      if (playerWon) {
        組頭の働きを記す(s, b, "P", castle ? castle.name : null);
        s.promo = 物頭を取り立てる(s, side("P"));
        if (!s.promo) {
          const 功 = 手柄の隊(s, side("P"), castle);
          if (功 && Math.random() < 0.35) s.promo = makePromotion(功.lord, s.generals, 功);
        }
      }
      /* 着陣の控えから、戦った軍を外す。もとは先頭の一つを落としていたが、敗れて退いた軍はもう控えに無いので、次に着く
         はずの別の軍が落ちて、城の前に立ったまま誰にも捌かれなかった */
      s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== ctx.armyId);
      if (ctx.campId) s.campaigns = (s.campaigns || []).filter((x) => x.id !== ctx.campId);
      return s;
    });
    setBattle(null);
  };

  /* 城id … 囲みの帳に出した囲みの城（キャンペーン）。もとは「まだ決めていない、いちばん古い囲み」に当てていたので、旗頭に任せた
     囲みがほかにあると、帳に出したのとは別の囲みに当たることがあった。風雲モードはもとのまま（城id を渡さない） */
  const resolveSiege = (mode, gate, kits, 城id) => {
    setG((prev) => {
      const s = structuredClone(prev);
      const key = 刻みの札(s);
      // 自勢力に関係しない包囲は自動で進める
      for (const other of s.sieges) {
        const a2 = s.armies.find((x) => x.id === other.armyId);
        const c2 = s.castles.find((x) => x.id === other.castleId);
        if (a2 && c2 && a2.faction !== s.player && c2.faction !== s.player) other.decided = key;
      }
      const sg = s.sieges.find((x) => x.decided !== key && (!城id || x.castleId === 城id));
      if (!sg) return s;
      sg.decided = key;
      const castle = s.castles.find((x) => x.id === sg.castleId);
      const army = s.armies.find((x) => x.id === sg.armyId);
      if (!army) { s.sieges = s.sieges.filter((x) => x !== sg); return s; }
      army.sieging = true;
      /* 采配の寄せ手は、二月囲んで落ちなければ付城を築く（蓄えのあるとき。賽は振らない） */
      if (mode === "兵糧攻め" && army.faction !== s.player && (sg.months || 0) >= 2
        && (sg.付城 || 0) < 付城の限り && 付城を築けるか(s, sg, army).ok
        && (s.factions[army.faction] || {}).gold > 付城の手間(s, army) * 4 * 月の刻み(s)) mode = "付城";
      if (mode === "兵糧攻め" || mode === "付城") {
        囲みを進める(s, sg);
        /* 付城を築く（core/tsukejiro.js）。その月も兵糧攻めは続ける */
        if (mode === "付城") {
          const r = 付城の普請(s, sg, army);
          if (!r.ok) s.msg = r.why;
          else if (r.成) s.chronicle.push({ y: s.year, m: s.month,
            text: `${castle.name}の囲みに付城を築いた（${r.数}つ目）。城の兵糧の入る道が細った。` });
          else if (army.faction !== s.player) s.msg = `寄せ手は${castle.name}の前に付城を築きはじめた（普請 ${r.後}／100）。`;
          else s.msg = `${castle.name}の付城の普請が進んだ（${r.前}→${r.後}／100、${fmt(r.費)}貫）。`;
        }
        兵糧攻めを進める(s, sg, castle, army);
        /* 遊ぶ側の城が兵糧攻めで落ちたときは、月の途中の報せとして見せる */
        if (城id && army.faction !== s.player && castle.faction === army.faction) {
          const 報 = `${castle.name}は兵糧が尽き、${s.factions[army.faction].name}に開城した。`;
          s.monthEvents = [...(s.monthEvents || []), 報];
          途中の報せに足す(s, 報);
        }
      } else if (mode === "強攻") {
        // 城門攻撃隊を出すと城防の効きが3割落ち、守り手の損害が25%増す。
        // 代わりに門へ取り付いた300人のうち4分の1が失われる。
        const gateOK = gate && army.men >= 540;
        const defPower = castle.local + castle.def * 14 * (gateOK ? 0.7 : 1);
        const ratio = army.men / Math.max(1, defPower);
        let aL = Math.round(army.men * clamp(0.34 / ratio, 0.08, 0.55));
        if (gateOK) aL = Math.round(aL * 0.85 + 300 * 0.25);
        const dL = Math.round(castle.local * clamp(0.5 * ratio, 0.1, 0.85) * (gateOK ? 1.25 : 1));
        army.men -= aL; army.local = Math.max(0, army.local - aL);
        castle.local = Math.max(0, castle.local - dL);
        castle.hp = Math.max(0, castle.hp - Math.round(dL * 1.5 * (gateOK ? 1.6 : 1)));
        if (gateOK) s.chronicle.push({ y: s.year, m: s.month, text: `${castle.name}の城門へ攻撃隊を差し向けた。` });
        if (castle.local < 120) {
          s.chronicle.push({ y: s.year, m: s.month, text: `${castle.name}、強攻により陥落。攻め手${fmt(aL)}人、守り手${fmt(dL)}人を失った。` });
          sackCastle(s, castle, army, true);
          下剋上を見る(s);                        // 風雲：下剋上の城なら、同じ書き換えの中で成す
        } else {
          s.chronicle.push({ y: s.year, m: s.month, text: `${castle.name}への強攻は退けられた。攻め手${fmt(aL)}人を失った。` });
        }
      } else {
        合戦裁定.withdrawArmy(s, army);        // 出陣元が奪われていても自領へ戻す
        s.sieges = s.sieges.filter((x) => x !== sg);
      }
      return s;
    });
  };

  // 包囲中の選択。強攻を選べば城郭図の上での戦いに移る。
  // 第三引数は、強攻なら攻城の道具、防衛なら出撃の別。
  const onSiegeChoice = (mode, gate, extra) => {
    /* 橋を落とす（城方の選び）。月の決めには数えない。囲みの札に印を付けるだけで、
       城攻めの盤を起こすときに城の前の川の橋が落ちる（startAssault） */
    if (mode === "落橋") {
      setG((p) => {
        const s = structuredClone(p);
        const x = s.sieges.find((y) => !y.落橋 && y.decided !== 刻みの札(s) && (() => {
          const c2 = s.castles.find((z) => z.id === y.castleId);
          return c2 && c2.faction === s.player && (!s.風雲 || 風雲の主の籠る城か(s, c2));
        })());
        if (x) {
          x.落橋 = true;
          const c2 = s.castles.find((z) => z.id === x.castleId);
          s.chronicle.push({ y: s.year, m: s.month, text: `${c2 ? c2.name : "城"}の前の川に架かる橋を落とした。` });
        }
        return s;
      });
      return;
    }
    const kits = mode === "強攻" ? extra : null;
    const sortie = mode === "防衛" ? extra : null;
    const sg = g.sieges.find((x) => 遊ぶ人の囲みか(x));          // 囲みの帳に出したのと同じ囲み（下の 遊ぶ人の囲みか）
    if (!sg) return;
    const army = g.armies.find((x) => x.id === sg.armyId);
    const mark = (強攻か) => setG((p) => {
      const s = structuredClone(p);
      const x = s.sieges.find((y) => y.castleId === sg.castleId);
      if (x) { x.decided = 刻みの札(s); if (強攻か) 強攻を記す(s, x); }
      return s;
    });
    if (mode === "強攻" && !強攻の間があいたか(g, sg)) return;      // 同じ城への強攻は、前の強攻から三十日をあける（core/toki.js）
    if (mode === "強攻" && army && army.faction === g.player) { mark(true); startAssault(sg, gate, kits); return; }
    if (mode === "防衛" && !g.風雲) {
      /* キャンペーン。討って出れば、必ず城の盤で戦う。籠って待つあいだに寄せ手が攻めかかってくるのは、将の器量も込めて城方の
         三.五倍以上（core/kakomi.js 強攻に出るか。囲みに並ぶ加勢も数える）で、囲んだ次の回からである。同じ城への強攻は三十日に
         一度までなので、攻めかかってこない回は、囲みが十日進む。もとは、兵の数に関わらず三度に一度攻めかかってきた。残りの
         月は、月の決めを先に記していたために囲みが進まず、城の兵糧も寄せ手の兵糧も減らなかった */
      const 城 = g.castles.find((x) => x.id === sg.castleId);
      const 来る = !!army && !!城 && 囲みの刻み(g, sg) >= 1
        && 強攻に出るか(g, 城を押す比(g, [army, ...囲みの加勢ら(g, 城)], 城の兵(g, 城)), !!城.出城, false, sg);
      if (sortie || 来る) { mark(来る && !sortie); 門の備えを問う({ ...sg, sortie }, army && army.men >= 540); return; }
      resolveSiege("兵糧攻め", null, null, sg.castleId);
      return;
    }
    if (mode === "防衛") {
      mark();
      // 寄せ手が攻めかかるかは向こうの判断。三度に一度ほど城壁に取り付く。
      if (Math.random() < 0.34) { 門の備えを問う({ ...sg, sortie }, army && army.men >= 540); return; }
      resolveSiege("兵糧攻め");
      return;
    }
    resolveSiege(mode, gate, kits, g.風雲 ? null : sg.castleId);
  };

  /* 援軍を差し向ける（GDD 7.3 / 7.4）。
     出す軍には助勢の印をつける。着いた先を攻めるか援けるかは、この印で判ずる。
     印がないと、同盟の城は「旗の下」に入らないので、攻撃として扱われてしまう。
     下知の通る城（自家・臣従）からは、選んだ将と兵をそのまま出す。
     頼むだけの家（同盟・従属）は、応じるか否かを相手が決める。 */
  /* 画面から出す軍を盤に足す。キャンペーンでは、十日の支度をしてから発つ（core/toki.js）。先に払った運び賃を控えておき、支度の
     うちに取りやめれば返す（govern/war.js 出陣を取りやめる） */
  const 発たせる = (s, 軍, 賃) => {
    if (十日刻みか(s) && 賃 > 0) 軍.運び賃 = 賃;
    s.armies.push(支度を付ける(s, 軍));
    return 軍;
  };
  /* いつ着くか（戦国記に添える）。風雲モードは何も添えない */
  const 着く日 = (s, 軍) => (十日刻みか(s) ? `（${先の日付(s, 軍.支度 || 0)}に発ち、${先の日付(s, 着くまでの刻み(s, 軍))}に着く）` : "");

  /* 援軍を差し向ける。盤を直に扱う形にしてある。
     画面から呼ぶときは sendAid、月送りの下知に応じるときはここを直に呼ぶ。 */
  const sendAidState = (s, target, plan) => {
    const 的 = s.castles.find((x) => x.id === target);
    if (!的) return s;
    /* 使者の窓を開いているあいだに、その城が他家に落ちていることがある。敵の城へ「援軍」を出せば、着いた月に城攻めに
       なる（遊ぶ側の申し出「従属に援軍を出したのに攻め取ったことになっている」の元の一つ） */
    if (的.faction !== s.player && !同じ旗の下(s, s.player, 的.faction) && !atPeace(s, s.player, 的.faction)) {
      s.msg = `${的.name}は${(s.factions[的.faction] || {}).name || "他家"}の城になっている。援軍は出せない。`;
      return s;
    }
    const 囲まれている = s.sieges.some((sg) => sg.castleId === target);
    let 出た = 0;

    for (const req of (plan.下知 || [])) {
      const c2 = s.castles.find((x) => x.id === req.castleId);
      if (!c2) continue;
      const gens = req.gens.map((id) => s.generals.find((x) => x.id === id))
        .filter((x) => x && x.at === c2.id && !x.captive);
      const send = Math.max(0, Math.min(req.local, c2.local));
      const men = send + gens.reduce((a, x) => a + x.retinue, 0);
      if (men < 100) continue;
      /* 遠征の兵糧（GDD 7.3）。行程のぶんに陣中の二月を足して持たせる。
         一律に人数の六割としていたころは、九州から奥羽へ向かう軍も
         隣国へ行く軍も同じだけしか持たず、途中で飢えて溶けていた。 */
      const 道 = 軍の道(s, c2.faction, c2.id, target) || findPath(c2.id, target);
      const 月 = marchMonthsOf(道, c2.faction);
      /* 陣中の月数は遊ぶ側が選ぶ（GDD 7.3）。選ばれていなければ、これまでの一月。 */
      const 陣 = Math.max(1, plan.陣中月 || 1);
      const 糧 = 遠征の兵糧(men, 月, 陣);
      c2.local -= send;
      c2.food = Math.max(0, c2.food - 糧);
      /* 運び賃は主家の金蔵から出る（GDD 7.3）。米は城の蔵から、金は家から。
         遠国ほど人足と馬と船がかさむので、月数に比例して取る。 */
      const 賃 = 運び賃を払う(s, men, 月 + 陣);
      for (const t of gens) t.at = null;
      const tk = rosterTake(c2.rost || newRoster(c2.local + send, `loc-${c2.id}`), send);
      c2.rost = tk.rest;
      const 軍 = 発たせる(s, {
        id: 月送り.軍の名(s, "aid"), faction: c2.faction, from: c2.id,
        gens: gens.map((x) => x.id), local: send, localTrain: c2.localTrain, rost: tk.taken,
        men, at: c2.id, path: 道, prog: 0, food: 糧,
        target, aid: s.player, 助勢: true, ...(囲まれている ? { relief: target } : {}),
        /* 集結を待つなら、待ち合わせの印を立てる（GDD 7.4）。 */
        ...(plan.集結 ? { 待ち合わせ: target, 待ち月: 0 } : {}),
      }, 賃);
      出た += men;
      s.chronicle.push({ y: s.year, m: s.month,
        text: `${c2.name}より援軍${fmt(men)}人（${gens.map((x) => x.name).join("・") || "将なし"}）が${的.name}へ向かう${着く日(s, 軍)}。` });
    }

    // 頼むだけの家。応じるか否かは相手が決める。
    for (const req of (plan.頼み || [])) {
      const c2 = s.castles.find((x) => x.id === req.castleId);
      if (!c2) continue;
      if (req.reason) {
        s.chronicle.push({ y: s.year, m: s.month, text: `${c2.name}は兵を出せなかった（${req.reason}）。` });
        continue;
      }
      if (Math.random() > req.chance) {
        const rel = s.relations[relKey(s.player, c2.faction)];
        if (rel) rel.trust = clamp(rel.trust - 4, 0, 100);
        s.chronicle.push({ y: s.year, m: s.month, text: `${s.factions[c2.faction].name}は援軍の求めに応じなかった。` });
        continue;
      }
      const rgens = s.generals.filter((x) => x.at === c2.id && x.faction === c2.faction && !x.captive);
      const send = Math.min(req.men, Math.max(0, c2.local));
      if (send < 100 || !rgens.length) continue;
      const take = [...rgens].sort((a, z) => z.lead - a.lead).slice(0, 1);
      const 勢 = send + take.reduce((a, x) => a + x.retinue, 0);
      const 頼み月 = marchMonthsOf(findPath(c2.id, target), c2.faction);
      const 頼み陣 = Math.max(1, plan.陣中月 || 1);
      c2.local -= send;
      c2.food = Math.max(0, c2.food - 遠征の兵糧(勢, 頼み月, 頼み陣));
      // 頼んで来てもらう兵でも、道中の費えはこちらが持つ。
      const 賃 = 運び賃を払う(s, 勢, 頼み月 + 頼み陣);
      for (const t of take) t.at = null;
      const tk = rosterTake(c2.rost || newRoster(c2.local + send, `loc-${c2.id}`), send);
      c2.rost = tk.rest;
      const 軍 = 発たせる(s, {
        id: 月送り.軍の名(s, "aid"), faction: c2.faction, from: c2.id,
        gens: take.map((x) => x.id), local: send, localTrain: c2.localTrain, rost: tk.taken,
        men: send + take.reduce((a, x) => a + x.retinue, 0), at: c2.id,
        path: findPath(c2.id, target), prog: 0,
        food: 遠征の兵糧(send + take.reduce((a, x) => a + x.retinue, 0), 頼み月, 頼み陣),
        target, aid: s.player, 助勢: true, ...(囲まれている ? { relief: target } : {}),
        ...(plan.集結 ? { 待ち合わせ: target, 待ち月: 0 } : {}),
      }, 賃);
      s.chronicle.push({ y: s.year, m: s.month,
        text: `${s.factions[c2.faction].name}が${c2.name}より援軍${fmt(send)}人を${的.name}へ差し向けた${着く日(s, 軍)}。` });
    }

    s.msg = 出た > 0 ? `${的.name}へ援軍${fmt(出た)}人を差し向けた。` : "援軍の使者を送った。";
    // 応じれば信用が増す（GDD 11.1）
    if (的.faction !== s.player && 出た > 0) {
      const rel = s.relations[relKey(s.player, 的.faction)];
      if (rel) rel.trust = clamp(rel.trust + 12, 0, 100);
    }
    return s;
  };

  const sendAid = (target, plan) => setG((prev) => sendAidState(structuredClone(prev), target, plan));

  /* 臣従している相手からの下知に応じる。誰をどれだけ出すかは向こうが決めるので、
     こちらは最寄りの城から、守備を残せるだけの兵を出すほかない。 */
  const 臣従の供出 = (s, target) => {
    const 下知 = [];
    const 候補 = s.castles.filter((c2) => c2.faction === s.player)
      .map((c2) => ({ c2, p: findPath(c2.id, target) })).filter((x) => x.p)
      .sort((a, z) => a.p.length - z.p.length);
    for (const { c2 } of 候補) {
      const gens = s.generals.filter((x) => x.at === c2.id && x.faction === s.player && !x.captive);
      if (!gens.length) continue;
      const 余 = c2.local + gens.reduce((a, x) => a + x.retinue, 0) - minGarrison(c2);
      if (余 < 500) continue;
      const 将 = [...gens].sort((a, z) => z.lead - a.lead).slice(0, 1);
      const 兵 = Math.max(0, Math.min(c2.local, Math.round(余 * 0.5)));
      if (兵 + 将[0].retinue < 100) continue;
      下知.push({ castleId: c2.id, gens: 将.map((x) => x.id), local: 兵 });
      break;                                   // 下知に応じるのは一手で足りる
    }
    return { 下知 };
  };

  /* 出陣の道。出陣先を選ぶときと同じ道を、実際にも進ませる（GDD 7.1）。

     選ぶときは「通れる所だけを通る道」で判じておきながら、進むときは
     いちばん安い道を辿っていた。それでは、通れぬはずの他家の城を素通りする。 */
  const 出陣の道 = (s, from, to) => {
    const 的 = s.castles.find((x) => x.id === to);
    if (的 && underMyBanner(s, s.player, 的.faction)) return findPath(from, to);
    const 通れる = (id) => {
      const mid = s.castles.find((y) => y.id === id);
      if (!mid) return true;
      if (mid.faction === s.player) return true;
      const st = relOf(s, s.player, mid.faction).state;
      return st === "同盟" || st === "従属" || st === "臣従";
    };
    return findPathVia(from, to, 通れる) || findPath(from, to);
  };


  /* 加勢を出す（GDD 7.3）。

     出陣のときも、在陣から次の城へ攻め寄せるときも、催し方は同じである。
     一つに束ねておかねば、片方だけが古くなる。 */
  /* 助勢 … 約束のある他家の城へ援軍に行く本隊に付ける加勢。印が無いと、本隊と別に着いたとき、救うはずの城へ攻め寄せた軍と
     読まれる（core/state.js 援けに着く） */
  const 加勢を出す = (s, 一覧, 目標, { 陣中月 = 1, 集結 = false, 助勢 = false } = {}) => {
    for (const req of 一覧) {
        const rc2 = s.castles.find((x) => x.id === req.castleId);
        if (!rc2) continue;
        if (req.reason) {
          s.chronicle.push({ y: s.year, m: s.month, text: `${rc2.name}は兵を出せなかった（${req.reason}）。` });
          continue;
        }
        if (Math.random() > req.chance) {
          const rel = s.relations[relKey(s.player, rc2.faction)];
          if (rel) rel.trust = clamp(rel.trust - 4, 0, 100);
          s.chronicle.push({ y: s.year, m: s.month, text: `${s.factions[rc2.faction].name}は加勢の求めに応じなかった。` });
          continue;
        }
        const rgens = s.generals.filter((x) => x.at === rc2.id && x.faction === rc2.faction && !x.captive);
        if (!rgens.length) continue;
        /* 誰を何人で出すか。指図の通る城では、遊ぶ側が出陣の画面で選んでいる。
           選ばれていなければ（同盟・従属へ頼んだ場合）、相手が将と数を決める。 */
        const 指名 = (req.genIds || []).map((id) => rgens.find((x) => x.id === id)).filter(Boolean);
        const take = 指名.length ? 指名 : [...rgens].sort((a, z) => z.lead - a.lead).slice(0, 1);
        const send = Math.min(Math.max(0, req.men), Math.max(0, rc2.local));
        const 総勢 = send + take.reduce((a, x) => a + x.retinue, 0);
        if (総勢 < 100) {
          s.chronicle.push({ y: s.year, m: s.month, text: `${rc2.name}の寄騎は数が足らず、取りやめとなった。` });
          continue;
        }
        const path = 軍の道(s, rc2.faction, rc2.id, 目標) || findPath(rc2.id, 目標);
        const 寄月 = marchMonthsOf(path, rc2.faction);
        const 寄糧 = 遠征の兵糧(総勢, 寄月, 陣中月);
        rc2.local -= send;
        rc2.food = Math.max(0, rc2.food - 寄糧);
        const 賃 = 運び賃を払う(s, 総勢, 寄月 + 陣中月);
        for (const t of take) t.at = null;
        const 軍 = 発たせる(s, {
          id: 月送り.軍の名(s, "r"), faction: rc2.faction, from: rc2.id,
          gens: take.map((x) => x.id), local: send, localTrain: rc2.localTrain,
          rost: (() => { const tk = rosterTake(rc2.rost || newRoster(rc2.local + send, `loc-${rc2.id}`), send); rc2.rost = tk.rest; return tk.taken; })(),
          men: send + take.reduce((a, x) => a + x.retinue, 0), at: rc2.id,
          path, prog: 0, food: 寄糧, target: 目標, aid: s.player, ...(助勢 ? { 助勢: true } : {}),
          ...(集結 ? { 待ち合わせ: 目標, 待ち月: 0 } : {}),
        }, 賃);
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${rc2.name}より寄騎${fmt(総勢)}人（${take.map((x) => x.name).join("・")}）が${nodeById(目標).name}へ向かう${着く日(s, 軍) || `（約${req.months}か月）`}。` });
      }
  };

  const launchSortie = (p) => {
    if (!p.to || !findPath(p.from, p.to)) return;      // 行けない目標は受け付けない
    /* 約束を交わした相手へ兵を出そうとしていないか（GDD 11.1）。

       同盟・従属・臣従・不可侵の相手の城へ兵を出せば、それは援軍ではなく攻撃である。
       着いた月に合戦が始まり、約束は破れ、周辺の家々の信用も落ちる。
       これまでは黙って実行し、あとから戦国記に「裏切りとして……」と出るだけだった。
       取り返しがつかぬので、出す前に一度問う。
       （旗の下の城＝自家と臣従の家の城へ送るのは後詰であって、攻撃ではない。問わない。） */
    const 目標 = g.castles.find((x) => x.id === p.to);
    /* 臣従しているなら、主家の許しなくして他家は攻められない（GDD 12.2）。

       出す家は「出陣元の城の家」である。自家が臣従しているときも、こちらが
       主で臣従の家の城から出すときも、ここで見る家はその城の家である。
       主家が遊ぶ側自身であれば、願う相手がいないので許しは要らない。 */
    const 出す家 = (g.castles.find((x) => x.id === p.from) || {}).faction || g.player;
    if (目標 && !攻められるか(g, 出す家, p.to)) {
      set攻めの許し願い({ p, 臣: 出す家, 主: 許しの要る主(g, 出す家, p.to), castle: 目標 });
      return;
    }
    /* 約束のある家の、囲まれた城へ送るのは後詰である（GDD 9.2 / 12.1）。

       もとは「旗の下（自家と臣従）」だけを後詰と見なし、従属や同盟の城へ送ろうと
       すると「約束を破って兵を出すか」と問うていた。従属の水野に援軍を求められて
       出したのに、攻撃として扱われる――援けを求められて応じるのに、約束を破れと
       問われるのでは筋が通らない。

       囲まれてからでは遅い。敵の軍がその城へ向かっているときも同じに見る（core/engun.js 援けの要る城か）。
       危うい味方の城を攻め取るつもりなら、先に手切れをする。 */
    const 救いに行く = !!目標 && 目標.faction !== g.player
      && atPeace(g, g.player, 目標.faction)
      && 援けの要る城か(g, 目標);
    if (!p.覚悟 && 目標 && !救いに行く && !underMyBanner(g, g.player, 目標.faction)
      && atPeace(g, g.player, 目標.faction)) {
      setBreakVow({ p, castle: 目標, state: relOf(g, g.player, 目標.faction).state });
      return;
    }
    /* 旗の下の家の城へ兵を出すときは、心づもりを問う（GDD 12.2）。

       これまでは何も問わずに後詰として扱い、着いた月に兵だけ城へ吸われていた。
       遊ぶ側の申し出は「臣従大名を攻めようとしたところ、なぜか兵だけがその
       臣従大名の城に吸収されるバグがあった」であった。攻める気で出したのに
       援軍になるのでは、旗の下の家を攻める道が無い。
       兵を入れるのか、手切れして攻めるのか、ここで決める。 */
    if (!p.覚悟 && 目標 && !救いに行く && 目標.faction !== g.player
      && underMyBanner(g, g.player, 目標.faction)) {
      setBreakVow({ p, castle: 目標, state: relOf(g, g.player, 目標.faction).state, 旗下: true });
      return;
    }
    setG((prev) => {
      const s = structuredClone(prev);
      /* 手切れしてから出す。旗の下の家を攻めると決めたときである。
         切ってからでなければ、着いた先で「味方の城」と読まれて兵が吸われる。 */
      if (p.手切れ) {
        const 的家 = (s.castles.find((x) => x.id === p.to) || {}).faction;
        if (的家 && 的家 !== s.player) {
          const r = 政務.外交を結ぶ(s, s.player, 的家, "手切れ", null);
          if (r && r.ok) s.monthEvents = [...(s.monthEvents || []), r.文];
        }
      }
      const c = s.castles.find((x) => x.id === p.from);
      const dest = s.castles.find((x) => x.id === p.to);
      // 寄騎（援軍）を出す。各城は守備最低数と距離、従属度から派遣を決める（GDD 7.3）
      加勢を出す(s, p.reinforce || [], p.to, { 陣中月: p.陣中月 || 1, 集結: !!p.集結,
        助勢: !!dest && dest.faction !== s.player && (underMyBanner(s, s.player, dest.faction)
          || (atPeace(s, s.player, dest.faction) && 援けの要る城か(s, dest))) });
      /* 不可侵・同盟を破れば「裏切り」として信用と威信を失う。

         ただし、囲まれた味方の城を救いに行くのは裏切りではない。ここを見ずに
         罰を先に科していたので、間柄が中立に落ち、そのあとで「後詰か否か」を
         判ずるときには約束が消えていた――従属の水野を救いに出したはずが、
         そのまま水野を攻める戦役になっていた元はこれである。 */
      const 救いに行く2 = !!dest && dest.faction !== s.player
        && atPeace(s, s.player, dest.faction)
        && 援けの要る城か(s, dest);
      /* 旗の下の家の城へ兵を移すのは、裏切りではない（GDD 12.2）。

         臣従した家の軍は大名が動かせる。その家の城から、同じ家の城へ移しただけで
         「約束を破って兵を出した」と咎められ、臣従が中立に落ちていた。遊ぶ側の
         申し出は「臣従大名をその大名の領地内で移動させたら、攻めた判定になって
         臣従関係が切れた」であった。

         出す家は、出陣元の城の家である（臣従の城から出せば、その家の軍になる）。
         行き先が同じ旗の下にあるなら、身内の移し替えである。 */
      const 出す家 = (c && c.faction) || s.player;
      if (裏切りの出陣か(s, s.player, 出す家, dest, { 救いに行く: 救いに行く2 })) {
        const r = s.relations[relKey(s.player, dest.faction)];
        r.state = "中立"; r.until = null; r.trust = 0;
        for (const k of Object.keys(s.relations)) if (己の盟約(k, s.player)) s.relations[k].trust = clamp(s.relations[k].trust - 15, 0, 100);
        s.factions[s.player].prestige = clamp(s.factions[s.player].prestige - 12, 0, 100);
        for (const x of s.generals.filter((q) => q.faction === s.player && !q.lord)) x.loyal = Math.max(0, x.loyal - 5);
        s.chronicle.push({ y: s.year, m: s.month, text: `${s.factions[dest.faction].name}との約束を破って兵を出した。裏切りとして周辺勢力の警戒を招いた。` });
      }
      c.local -= p.local; c.food -= p.food;
      const mainId = 月送り.軍の名(s, "a");   // 時計から取らない（month.js の「軍に名を付ける」を見よ）
      /* 兵科の割りに従って隊を仕立てる（GDD 8.1）。

         槍と弓は村々の百姓が自前で携えて出るが、騎馬には馬が、鉄砲には鉄砲が要る。
         城の蓄えを超えては立てられぬので、足りぬぶんは槍が埋める。
         連れて行った馬と鉄砲は城から出る。帰ってくれば、生き残ったぶんだけ戻る。 */
      const 割 = 蓄えに合わせる(p.mix, p.local, { horse: c.horse || 0, gun: c.gun || 0 });
      c.rost = rosterTake(c.rost || newRoster(c.local + p.local, `loc-${c.id}`), p.local).rest;
      const takeMain = { taken: newRoster(p.local, `arm-${mainId}`, 割) };
      c.horse = Math.max(0, (c.horse || 0) - 割.kiba);
      c.gun = Math.max(0, (c.gun || 0) - 割.teppo);
      if (割.足りぬ馬 || 割.足りぬ鉄砲) {
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${c.name}では${[割.足りぬ馬 ? `馬が${fmt(割.足りぬ馬)}頭` : "", 割.足りぬ鉄砲 ? `鉄砲が${fmt(割.足りぬ鉄砲)}挺` : ""].filter(Boolean).join("・")}足りず、そのぶんは槍で立てた。` });
      }
      // 味方の城が囲まれているなら、これは後詰である。着けば囲みを解くための野戦になる。
      /* 後詰の印。自家の城だけでなく、旗の下や約束のある家の囲まれた城にも立てる。
         これを立てねば、着いた月に「囲みを解く野戦」ではなく城攻めになる。 */
      const 救う = !!dest && s.sieges.some((sg) => sg.castleId === dest.id)
        && (dest.faction === s.player || underMyBanner(s, s.player, dest.faction)
          || atPeace(s, s.player, dest.faction));
      /* 運び賃は本隊にも掛かる（GDD 7.3）。米は城の蔵から、金は家の蔵から。
         長く陣を張るほど人足と馬と船が要る。 */
      const 賃 = 運び賃を払う(s, p.local + p.gens.reduce((a2, id) => a2 + ((s.generals.find((x) => x.id === id) || {}).retinue || 0), 0),
        (p.道月 || 1) + (p.陣中月 || 1));
      const 本隊 = 発たせる(s, {
        /* 出す家。臣従した家の城から出すなら、その家の軍である（GDD 12.2）。
           旗の下の軍であるから、着いた先の扱い（後詰か攻めか）は自家と同じに読む。 */
        id: mainId, faction: (s.castles.find((c2) => c2.id === p.from) || {}).faction || s.player, from: p.from, gens: p.gens, local: p.local, rost: takeMain.taken,
        localTrain: c.localTrain, men: p.local + p.gens.reduce((a, id) => a + s.generals.find((x) => x.id === id).retinue, 0),
        at: p.from, path: 出陣の道(s, p.from, p.to), prog: 0, food: p.food, target: p.to,
        ...(救う ? { relief: p.to } : {}),
        /* 集結を待つなら、待ち合わせの印を立てる（GDD 7.4）。
           印を持つ軍は、仲間のいちばん遅い者に歩を合わせて同じ月に着く。 */
        ...(p.集結 ? { 待ち合わせ: p.to, 待ち月: 0 } : {}),
        /* 助勢の印。援けに着く（core/state.js）はこれを見て、着いた城と戦うか
           否かを判ずる。立てねば、救いに行った城で合戦が始まる。 */
        ...(dest && dest.faction !== s.player
          && (underMyBanner(s, s.player, dest.faction) || atPeace(s, s.player, dest.faction))
          ? { 助勢: true } : {}),
        /* 風雲：主人公（家老から上）が自分の城から出した軍。加勢・囲み・在陣の始末をAIが捌かない（core/state.js 風雲の主の軍か） */
        ...(p.風雲の主 ? { 風雲の主の軍: true } : {}),
      }, 賃);
      for (const gid of p.gens) s.generals.find((x) => x.id === gid).at = null;
      if (救う) {
        // 後詰に軍議は要らぬ。着いた先で囲みを衝くのみである。
        const sg = s.sieges.find((x) => x.castleId === p.to);
        if (sg) sg.relief = mainId;
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${十日刻みか(s) ? `${c.name}で後詰の支度にかかった` : `${c.name}より後詰が発した`}。${dest.name}の囲みを解きに向かう${着く日(s, 本隊)}。` });
        return s;
      }
      /* 旗の下の城へ向かうのは、攻めではない。援軍であり、持ち場替えである。
         ここで戦役を起こすと、着いた先で「攻めかかるか」と軍議が開かれ、
         味方の城を攻めることになってしまう。戦役は敵城へ向かうときだけ起こす。 */
      /* 味方の城へ向かうのは攻めではない。戦役を起こせば、着いた先で
         「攻めかかるか」と軍議が開かれ、味方を攻めることになる。

         旗の下（自家・臣従）だけでなく、従属や同盟の城も同じである。従属の城を
         救いに行ったのに軍議が開かれ、そこで攻めかかれば味方を討つ形になった。 */
      if (underMyBanner(s, s.player, dest ? dest.faction : null)
        || (dest && dest.faction !== s.player && atPeace(s, s.player, dest.faction))) {
        s.chronicle.push({ y: s.year, m: s.month,
          text: dest.faction === s.player
            ? `${c.name}より${dest.name}へ兵を移す（${fmt(p.local + p.gens.reduce((a2, id) => a2 + (s.generals.find((x) => x.id === id) || {}).retinue || 0, 0))}人）${着く日(s, 本隊)}。`
            : 救う
              ? `${十日刻みか(s) ? `${c.name}で後詰の支度にかかった` : `${c.name}より後詰が発した`}。${s.factions[dest.faction].name}の${dest.name}の囲みを解きに向かう${着く日(s, 本隊)}。`
              : `${c.name}より${s.factions[dest.faction].name}の${dest.name}へ援軍を送る${着く日(s, 本隊)}。` });
        return s;
      }
      // 戦役を起こす。総大将は出陣を発した城の城主。
      const lead = s.generals.find((x) => x.id === (c.lordId || p.gens[0]));
      const camp = {
        id: 月送り.軍の名(s, "c"), target: p.to, from: p.from,
        leader: lead ? lead.id : p.gens[0], leaderName: lead ? lead.name : "総大将",
        armies: [mainId], arrived: [], y: s.year, m: s.month, decided: null, waited: 0,
      };
      for (const a of s.armies) if (a.aid === s.player && a.target === p.to && !camp.armies.includes(a.id)) camp.armies.push(a.id);
      s.campaigns = [...(s.campaigns || []), camp];
      s.chronicle.push({ y: s.year, m: s.month,
        text: 十日刻みか(s)
          ? `${c.name}で出陣の支度にかかった。総大将は${camp.leaderName}。${nodeById(p.to).name}を攻める${着く日(s, 本隊)}。`
          : `${c.name}より出陣。総大将は${camp.leaderName}。${nodeById(p.to).name}を攻める。` });
      return s;
    });
    setModal(null);
  };

  /* 在陣の軍を次の城へ差し向ける（GDD 6.4）・在陣を解く。キャンペーンの城の帳と、風雲の屋敷（家老から上の主人公の軍）の両方から */
  const 攻め寄せる = (armyId, to, 寄騎) => {
    setG((p) => {
      const s2 = structuredClone(p);
      const a = (s2.armies || []).find((x) => x.id === armyId);
      const 先 = s2.castles.find((x) => x.id === to);
      if (!a || !先) return s2;
      const 道 = 軍の道(s2, a.faction, a.在陣, to) || findPath(a.在陣, to);
      if (!道) return s2;
      const 陣 = s2.castles.find((x) => x.id === a.在陣);
      a.在陣 = null; a.target = to; a.path = 道; a.prog = 0; a.at = 道[0];
      a.sieging = false; a.reinforced = false; a.relief = null;
      // 陣を払って自ら攻める軍は、もう誰かの援けではない（GDD 7.3）
      a.aid = null; a.助勢 = null;
      /* 約束のある家（従属・同盟・不可侵・臣従）の城へ向かうのは、攻めではなく援軍である。もとは印を付けていなかったので、
         着いた月に、約束の相手の城を黙って攻めていた。攻め取るつもりなら、先に手切れをする */
      const 援軍 = 先.faction !== a.faction && (同じ旗の下(s2, a.faction, 先.faction) || atPeace(s2, a.faction, 先.faction));
      if (援軍) a.助勢 = true;
      支度を付ける(s2, a);                          // 陣を払うにも十日の支度が要る（キャンペーン。core/toki.js）
      s2.chronicle.push({ y: s2.year, m: s2.month,
        text: `${陣 ? 陣.name : ""}の在陣を払い、${援軍 ? `${s2.factions[先.faction].name}の${先.name}へ援軍に` : `${先.name}へ`}向かう（${fmt(a.men)}人）${着く日(s2, a)}。` });
      // 在陣から攻め寄せるときも、他の城から兵を催せる
      // 加勢を出す関数は一つである（かつて 寄騎を出す という無い名を呼んでいた）
      if ((寄騎 || []).length) 加勢を出す(s2, 寄騎, to, { 助勢: 援軍 });
      return s2;
    });
    setModal(null); set在陣(null);
  };
  /* 道の上の軍と、支度中の軍への下知（軍の帳 ui/panels.jsx。govern/gunrei.js）。軍ら … 命じる軍の id */
  const 軍に命じる = ({ 軍ら, 事, to }) => setG((p) => {
    const s = structuredClone(p);
    for (const id of 軍ら) {
      const a = s.armies.find((x) => x.id === id);
      if (!下知できる軍か(s, a)) continue;
      if (事 === "取りやめる") 支度を取りやめさせる(s, a);
      else if (事 === "引き返す") 引き返させる(s, a);
      else if (事 === "待つ") 待たせる(s, a);
      else if (事 === "進む") 進ませる(s, a);
      else if (事 === "変える" && to) 行き先を変える(s, a, to, 月送り.軍の名);
    }
    return s;
  });
  /* 敵の小荷駄を襲うかの問いと、その下知（小荷駄の帳 ui/Konida.jsx。govern/konida.js）。城と将を渡さなければ、見送り */
  const 襲う荷 = useMemo(() => 襲うか問う荷(g), [g]);
  const 荷を襲わせる = (id, 城, 将) => { set軍sel(null); setG((p) => 襲いを下知する(structuredClone(p), id, 城, 将)); };
  /* 政務の下知を出す窓の釦。十日と二十日は薄くして、押せば断りを出す（キャンペーン。core/toki.js 政務の日か） */
  const 月初めの釦 = (窓, 色) => ({ className: "mbtn", onClick: () => setModal(政務の日か(g) ? 窓 : "月初めに"),
    style: { width: 66, ...(色 ? { color: 色 } : {}), ...(政務の日か(g) ? {} : { opacity: 0.5 }) } });
  const 陣を解く = (id) => setG((p) => {
    const s2 = structuredClone(p);
    const a = (s2.armies || []).find((x) => x.id === id);
    if (a) {
      const 城 = s2.castles.find((x) => x.id === a.在陣);
      軍を解く(s2, a);
      s2.chronicle.push({ y: s2.year, m: s2.month,
        text: `${城 ? 城.name + "の" : ""}在陣を解き、兵も将も元の城へ帰った。` });
    }
    return s2;
  });

  const totalMen = mine.reduce((a, c) => a + c.local, 0) + myGens.filter((x) => x.at).reduce((a, x) => a + x.retinue, 0)
    + g.armies.filter((a) => a.faction === g.player).reduce((a, x) => a + x.men, 0);
  // 軍議は敵城に対してのみ開く。旗の下の城に向かって軍議を開く筋はない。
  const openCamp = (g.campaigns || []).find((c) => {
    if (c.decided === 刻みの札(g) || !c.arrived.length) return false;
    /* 風雲：軍議を開くのは主人公の軍の戦役だけ（hitori/fuun.js 家老から上） */
    if (g.風雲 && !風雲の大名か(g) && !(c.armies || []).some((id) => 風雲の主の軍か(g, g.armies.find((x) => x.id === id)))) return false;
    const t = g.castles.find((x) => x.id === c.target);
    return t && !underMyBanner(g, g.player, t.faction);
  });
  /* 旗頭に預けた手勢の囲みは問わない（GDD 6.4）。

     方面軍を預けたのだから、城の攻め口まで大名が決める謂れはない。月送りの
     側（govern/month.js）が旗頭の差配として捌き、顛末だけを月報に出す。
     ただし自家の城が囲まれているときは守りの戦だから、大名が采配を執る。 */
  const 旗頭に任せた囲みか = (x) => {
    const a2 = g.armies.find((y) => y.id === x.armyId), c2 = g.castles.find((y) => y.id === x.castleId);
    if (!a2 || !c2) return false;
    if (!!a2.旗頭 && a2.faction === g.player && c2.faction !== g.player) return true;
    /* 守りを預けた城が囲まれているときも、城攻めの受けは旗頭が執る。 */
    return !!守りを旗頭に任せるか(g, c2, a2);
  };
  /* 遊ぶ人が一度ずつ決める囲み（囲みの帳 SiegePanel・onSiegeChoice。キャンペーンは十日、風雲モードはひと月）。風雲モードでは、主人公の軍の囲みと、主人公の籠る
     城の囲みだけ（ほかの家の囲みは月送りのAIが捌く。govern/month.js） */
  const 遊ぶ人の囲みか = (x) => {
    if (x.decided === 刻みの札(g)) return false;
    if (旗頭に任せた囲みか(x)) return false;
    const a2 = g.armies.find((y) => y.id === x.armyId), c2 = g.castles.find((y) => y.id === x.castleId);
    if (!a2 || !c2) return false;
    if (g.風雲 && !風雲の大名か(g)) return 風雲の主の軍か(g, a2) || 風雲の主の籠る城か(g, c2);
    return a2.faction === g.player || c2.faction === g.player;
  };
  const openSiege = g.sieges.find(遊ぶ人の囲みか);
  /* 風雲：家老から上の主人公の城から兵を出せる先（出陣の画面・攻め寄せる問いの篩。hitori/fuun.js 風雲の攻め先か） */
  /* 宿老は、当主の城へも兵を移せる（そこに在陣して下剋上の構えをとる。hitori/daimyo.js 下剋上の在陣先か） */
  const 風雲の篩 = useCallback((x) => 風雲の攻め先か(g, x) || 下剋上の在陣先か(g, x), [g]);
  const selCastle = g.castles.find((c) => c.id === sel);

  /* 場面の曲（GDD 15.4）。政務は「天下静謐」、戦は野と城で分ける（「疾風の陣」と
     「攻城の刻」）。天下分け目と、広く組まれた野の大軍どうしの戦（大合戦）は「天下決戦」。
     海戦は野の戦として「疾風の陣」を鳴らす（audio/oto.js 場面の曲）。 */
  const 戦の場面 = !battle ? null
    : battle.mode === "wakeme" || battle.大合戦 ? "分け目"
    : battle.mode === "castle" ? "城攻め" : "野戦";
  useEffect(() => {
    場面を選ぶ(戦の場面 || (sea ? "海戦" : "政務"));
  }, [戦の場面, !!sea]);

  // 合戦中は戦略画面の帯を出さず、画面全体を戦場にする（GDD 15.1）
  if (sea) return <SeaScreen key={sea.key} ctx={sea} land={land} onEnd={(bb) => 海戦を終える(bb)} />;
  /* 合戦に入る前の問い（GDD 8.5 / 13.2）。

     自ら采を執るか、諸将に委ねるか。委ねれば絵を描かずに決着まで進む
     （BattleScreen の 委ねる と同じ仕組みである）。

     遊ぶ側の申し出は「自ら指揮を取らなければ敗戦の可能性が何パーセントくらい
     あるのかを確認できて、完全委任によるのか自ら指揮するのか選べるようにしたい」
     であった。見込みは、盤を写して何度か走らせて数える――別の算段を立てるのでは
     なく、実際に委ねたときに動くその仕組みで、そのまま確かめる。 */
  if (battle && battle.出陣前) {
    const 籠れる = !battle.mode && !battle.奇襲済み && 城に籠れる戦か(battle.armyId, battle.castleId);
    return (
      <出陣前の問い ctx={battle} g={g} 出典={battle.実の戦場 ? (battle.mode === "castle" ? 城の場の出典 : 街道の場の出典) : null}
        onKomoru={籠れる ? () => 城に籠る手(battle.armyId, battle.castleId) : null}
        onSelf={() => setBattle((x) => ({ ...x, 出陣前: false }))}
        onDelegate={(bb) => finishBattle(bb, battle)} />
    );
  }
  if (battle) return <BattleScreen key={battle.armyId} ctx={battle} land={land} onEnd={(bb) => finishBattle(bb, battle)} />;
  /* 記録所の窓。キャンペーンの帯の「記録」と、風雲の帯の「記録」（遊ぶ人の申し出：「あと、記録するボタンがないです」）の
     どちらからも開く。枠の行には、題の画面の記録の並び（ui/Title.jsx）と同じく、風雲の記録なら「風雲・身分」、見物なら
     「見物」を添える（風雲とキャンペーンの記録が同じ五つの枠に並ぶので、上書きする枠を取り違えないように） */
  const 記録所の窓 = () => {
    /* 記録所（GDD 15.3）。

       記録が一つきりだと、分かれ道を試したくても、いまの歩みを捨てるほかない。
       五つの枠を設けた。自動の枠は月が替わるたびに勝手に上書きされるので、
       取っておきたい盤は、ここで一〜五のどれかへ収める。 */
    const 収める = async (key, 名) => {
      const ok = await onSave(g, key);
      /* 収まらなかった訳をそのまま出す。「記録できない環境」と一括りにすると、
         棚が一杯なだけのときも「この端末では無理」と読めてしまい、
         古い枠を消せばよい、ということが分からない。 */
      const 訳 = 記録の訳を読む();
      setSavedMsg(ok ? `${名}へ記録した${訳 ? `（${訳}）` : ""}` : (訳 || "記録できない環境"));
      setTimeout(() => setSavedMsg(""), 2600);
      setModal(null);
    };
    return (
      <div className="modal" {...外を押して閉じる(() => setModal(null))}>
        <div className="card" style={{ maxWidth: 460 }}>
          <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>記録所</div>
          <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 10, lineHeight: 1.8 }}>
            いまの盤は{日付(g)}（{g.factions[g.player].name}／
            {g.castles.filter((c) => c.faction === g.player).length}城）。収める枠を選んでください。<br />
            「自動」は{十日刻みか(g) ? "十日ごと" : "月を送るたび"}に上書きされます。取っておきたい盤は一〜五へ。
            {/* いま動いている版を、いつでも見られる所に出す（GDD 15.3）。

                配り直しても、開いたままの画面は古い仕掛けのまま動き続ける。
                直したはずの不具合が直らない、という食い違いはここから起きる。
                版を出しておけば、繋ぎ直せばよいのか、直りが足りないのかが判る。 */}
            {typeof window !== "undefined" && window.__BUILD__ && (
              <><br />いまの版：{window.__BUILD__}
                <span style={{ color: U.dim }}>（配り直しても、この画面を開いたままでは古い版のままです。
                  版が古ければ、いったん閉じて開き直してください）</span></>
            )}
          </div>
          {(saves || []).map((w) => {
            const h = 記録の見出し(w.d, g.factions);
            return (
              <button key={w.key} className="btn" style={{ width: "100%", textAlign: "left",
                padding: "9px 11px", marginBottom: 5, fontSize: 12.5 }}
                onClick={() => 収める(w.key, w.名)}>
                <span style={{ fontSize: 10.5, color: U.dim, letterSpacing: ".08em" }}>{w.名}</span>
                　{h
                  ? <>
                      <b className="mn">{h.家}</b>
                      <span className="num" style={{ color: U.dim, marginLeft: 6 }}>
                        <span style={{ whiteSpace: "nowrap" }}>{h.日付}／</span><span style={{ whiteSpace: "nowrap" }}>{h.城数}城・{h.万石}万石</span>{h.風雲 ? `／風雲・${h.風雲}` : h.見物 ? "／見物" : ""}
                      </span>
                      <span style={{ color: "#B0483C", marginLeft: 6, fontSize: 11 }}>上書き</span>
                    </>
                  : <span style={{ color: U.dim }}>空き</span>}
              </button>
            );
          })}
          <button className="btn" style={{ width: "100%", marginTop: 8 }} onClick={() => setModal(null)}>閉じる</button>
        </div>
      </div>
    );
  };
  /* 風雲モード：地図の代わりに主人公の屋敷を出す。月の行いを決めて月を送る（hitori/FuunYashiki.jsx）。
     月の初めに行いを行ってから（主命の働きかけも）、世界をキャンペーンと同じに一月進める（主家も諸家もAI）。
     明けた月に、主命の期限を見て、主命が無ければ上司から新たに下される（hitori/shumei.js）。
     「主命に励む」を選んだ月の主命が山賊退治なら、先に盤を開いて戦い、戦のあとでその月を送る（finishBattle） */
  /* 風雲モードの政務の画面も、キャンペーンと同じ全国地図を真ん中に出す（遊ぶ人の申し出：「政務フェーズですが、
     キャンペーンモードと同じで全国地図をメインにしてください。家の図は小さくでも構いません」）。屋敷の欄
     （家の絵・身分・月の行い・月を送る・記）は、横長の画面では地図の右に、縦長の画面では地図の下に置く。
     主人公は大名ではないので、地図は見るだけ（拡げ縮め・居所・全体図・全土図は使える）。軍や町を押しても帳は開かないが、
     城は、押せば城の様子を見るだけの帳が開く（上の 風雲の押し）。帳は地図と屋敷の欄の上に重ねる
     （縦長の画面では下から、横長の画面では右の端に。キャンペーンの城の帳と同じ置き方） */
  /* 大名になれば（hitori/daimyo.js）、屋敷でなくキャンペーンと同じ画面で家を差配する */
  if (g.風雲 && !風雲の大名か(g)) return (
    <div className="sp" style={{ height: "100dvh" }}>
      <風雲の帯 g={g} onTitle={onTitle} on記録={() => setModal("save")} 記録の文={savedMsg} 帯ref={帯Ref} />
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: land ? "row" : "column", position: "relative" }}>
        <div className="mapwrap" ref={wrapRef}
          onMouseDown={onDown} onMouseMove={onMove} onMouseUp={風雲の押し} onMouseLeave={() => (drag.current = null)}
          onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={風雲の押し} onTouchCancel={onCancel}
          onWheel={(e) => { if (e.target === cvRef.current) zoom(e.deltaY < 0 ? 1.12 : 0.89, true); }}>
          <canvas ref={cvRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none" }} />
          {/* 釦の列は、全土図を畳んでいるあいだは下の端まで使う（css の .mapctl.l は全土図の分を空けて詰める） */}
          {/* 全体図の下に「組織」（家中の組織の木）と「身の上」（自分と自隊）を置く（遊ぶ人の申し出：「左の全体図の下あたりで
              見れるようにしたいです」「自身のパラメーターと自隊の情報を一括して見れるものも組織ツリーの下に」「一人のときから見れる
              ように」）。釦が六つになるので、風雲の列は詰めて並べ、丈が足りなければ列を指で送れる（css の .mapctl.l.fuun） */}
          <div className="mapctl l fuun" style={風雲の小図 ? undefined : { maxHeight: "calc(100% - 48px)" }}
            onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
            <div className="mbtn" onClick={() => zoom(1.25)}><b>＋</b>拡大</div>
            <div className="mbtn" onClick={() => zoom(0.8)}><b>−</b>縮小</div>
            <div className="mbtn" onClick={() => focus(g.風雲.城 || (mine[0] && mine[0].id))}><b>◎</b>居所</div>
            <div className="mbtn" onClick={whole}><b>⛶</b>全体図</div>
            <div className="mbtn" onClick={() => set風雲の窓("組織")}><b>系</b>組織</div>
            <div className="mbtn" onClick={() => set風雲の窓("身の上")}><b>身</b>身の上</div>
          </div>
          {風雲の小図 ? (
            <>
              <div className="minifold" onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); set風雲の小図(false); }}>全土図を畳む ▾</div>
              <canvas className="mini" ref={miniRef} onClick={whole} />
            </>
          ) : (
            <div className="minitab" onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); set風雲の小図(true); }}>▴ 全土図</div>
          )}
        </div>
        <FuunYashiki g={g} land={land} onTitle={onTitle} on月送り={風雲の月送り} 月を送っている={月を送っている}
          on知らせを閉じる={() => setG((p) => ({ ...p, 風雲: { ...p.風雲, 知らせ: [] } }))}
          on風雲を改める={(改) => setG((p) => { const n = structuredClone(p); 改(n.風雲, n); return n; })}
          on盤を改める={(改) => setG((p) => 改(p))}
          on出陣={() => setModal("sortie")} on攻め寄せる={(id) => { set在陣(id); setModal("marchon"); }} on陣を解く={陣を解く}
          on下剋上={(id) => setG((p) => { const s = structuredClone(p); const r = 下剋上を起こす(s, id); return r.ok ? s : { ...p, 風雲: { ...p.風雲, 下準備の文: r.訳 } }; })}
          on独立={() => setG((p) => { const s = structuredClone(p); const r = 独立する(s); return r.ok ? s : { ...p, 風雲: { ...p.風雲, 下準備の文: r.訳 } }; })} />
        {/* 城の様子（見るだけ。上の 風雲の押し）。自家の城が人手に渡れば、よその家の城としての見え方（内情を伏せる）に替わる */}
        {selCastle && !battle && (
          <CastleSheet g={g} castle={selCastle} land={land} tab={tab} setTab={setTab} onClose={() => setSel(null)} 見るだけ />
        )}
      </div>
      {風雲の窓 === "組織" && <組織の図 g={g} on閉じる={() => set風雲の窓(null)} />}
      {風雲の窓 === "身の上" && <身の上の図 g={g} on閉じる={() => set風雲の窓(null)} />}
      {modal === "save" && 記録所の窓()}
      {/* 家老から上：主人公の城からの出陣・在陣からの攻め寄せ・軍議・囲みの帳は、キャンペーンと同じ画面を使う */}
      {modal === "sortie" && 主人公の城(g) && (
        <SortieDialog g={g} from={主人公の城(g).id} 篩={風雲の篩} 必ず={風雲の主のid}
          onClose={() => setModal(null)} onGo={(p) => launchSortie({ ...p, 風雲の主: true })} />
      )}
      {modal === "marchon" && 在陣 && (
        <攻め寄せる問い g={g} armyId={在陣} 篩={風雲の篩} onClose={() => { setModal(null); set在陣(null); }} onGo={攻め寄せる} />
      )}
      {openCamp && !battle && <CampaignPanel g={g} camp={openCamp} onAct={campaignAct} />}
      {openSiege && !battle && !openCamp && <SiegePanel g={g} sg={openSiege} onChoose={onSiegeChoice} />}
    </div>
  );

  return (
    <div className="sp" style={{ height: "100dvh" }}>
      {!wide && (
      <div className="bar seimu" ref={帯Ref}>
        {/* 帯の中身は二組に分ける（上の 帯を収める）。一行に収まるうちは、二組とも一行に並ぶ（もとの並びと同じ）。
            .naga は見出しを一字に縮めるときに畳む字、.mijika はそのときだけ出す字 */}
        <div className="barin">
        <span className="bar1">
          <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span className="dot" style={{ background: pf.color }} />
            <b className="mn" style={{ fontSize: 16 }}>{pf.name}</b>
          </span>
          <span className="kv num"><b>{g.year}年 {g.month}月{十日刻みか(g) ? ` ${旬の日[いまの旬(g)]}日` : ""}</b>
            <span style={{ background: "#EFEDE4", borderRadius: 3, padding: "1px 6px", fontSize: 11 }}>{SEASON(g.month)}</span></span>
        </span>
        <span className="bar2">
          <span className="kv"><span>石<span className="naga">高</span></span> <b className="num">{man(mine.reduce((a, c) => a + c.koku, 0))}<span className="naga"> </span>万<span className="naga">石</span></b></span>
          <span className="kv"><span>兵<span className="naga">数</span></span> <b className="num">{fmt(totalMen)}</b></span>
          {/* 金銭は、蔵の高だけでなく月の出入りも並べる（GDD 6.2）。
              兵を雇えば扶持が増え、田を開き商いを興せば入りが増える。
              いま懐がどちらへ向いているかは、常に見えていなければならない。 */}
          <span className="kv"><span>金<span className="naga">銭</span></span> <b className="num">{fmt(pf.gold)}<span className="naga"> 貫</span></b>
            {(() => {
              const 月 = Math.round(forecast(g, g.player).netGold);
              return (
                <span className="num tsuki" style={{ color: 月 >= 0 ? "#3E7A3A" : "#B0483C", fontSize: 11.5 }}>
                  <span className="naga">（月{月 >= 0 ? "＋" : "−"}{fmt(Math.abs(月))}）</span>
                  <span className="mijika">({月 >= 0 ? "+" : "−"}{fmt(Math.abs(月))})</span>
                </span>
              );
            })()}
          </span>
          <span className="kv"><span className="naga">拠点 </span><b className="num">{mine.length}<span className="naga"> </span>城</b></span>
          {(() => {
            const cr = courtRank(g, g.player);
            if (!cr) return null;
            return (
              <span className="kv" style={{ color: "#8A6A2A" }}>
                <b>{cr.key}</b><span className="naga">（兵×{cr.troop}）</span>
              </span>
            );
          })()}
          {(() => {
            const lord = g.generals.find((x) => x.faction === g.player && x.lord && !x.captive);
            if (!lord || !needsGuardian(lord)) return null;
            const gd = actingHead(g, g.player);
            return (
              <span className="kv" style={{ color: "#8A5A3A" }}>
                当主 <b>{lord.name}</b>（{lord.age}歳）は幼年。
                {gd && gd.id !== lord.id ? <> <b>{gd.name}</b>が後見</> : " 後見なし"}
              </span>
            );
          })()}
        </span>
        <span className="hiro" style={{ flex: 1 }} />
        </div>
        {/* 記録と次月へは、帯の右端に留めて繰らせない（GDD 15.1）。

            帯を横に繰れるようにしたところ、狭い画面では「記録」が画面の外へ
            出たままになった。繰る余地があることは絵からは分からない。記録は
            この盤で最も失ってはならない口である。遊び方・戦国記・タイトルは
            右の指図列へ移し、帯には記録だけを留める。 */}
        <button className="btn sm tsugi" onClick={() => setModal("save")}>
          記録{savedMsg ? `：${savedMsg}` : ""}
        </button>
        <button className="btn dark sm tsugi" disabled={!!battle || !!openSiege} onClick={nextMonth}>{送りの名}</button>
      </div>
      )}

      <div className="mapwrap" ref={wrapRef}
        onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={() => (drag.current = null)}
        onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={onUp} onTouchCancel={onCancel}
        onWheel={(e) => { if (e.target === cvRef.current) zoom(e.deltaY < 0 ? 1.12 : 0.89, true); }}>
        <canvas ref={cvRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none" }} />
        {/* 上の帯（天下の触れ）。天下分け目・号令・惣無事令を、地図の上に重ねて出す。
            号令と惣無事令は、もとは発しても戦国記に一行残るだけで、地図は何も変わらなかった
            （遊ぶ側の申し出「号令と惣無事令を地図に出すように」）。地図の上では、号令の的の城と
            号令の軍の朱の道、朝敵の家の城の「朝」の印を描く（上の draw を見よ）。 */}
        {!battle && (() => {
          /* 狭い画面（スマホの縦持ち）では帯の中で折り返す。一行に収めようとすると画面の外へはみ出す */
          const 帯 = { background: "rgba(44,40,32,0.94)", color: "#F6F2E6", padding: "7px 16px", borderRadius: 8,
            display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 12px", alignItems: "center", fontSize: 13,
            maxWidth: "100%", boxSizing: "border-box" };
          const 帯ら = [];
          /* 天下分け目の触れ（GDD 12.6）。集結の月数を出し、揃えば野へ出る釦を出す。 */
          if (g.分け目 && !分け目の跡 && (g.分け目.挑 === g.player || g.分け目.受 === g.player)) {
            const w = g.分け目;
            const 敵 = w.挑 === g.player ? w.受 : w.挑;
            const 揃 = w.残り <= 0;
            帯ら.push(
              <div key="wakeme" style={帯}>
                <span className="mn" style={{ fontSize: 15 }}>天下分け目</span>
                <span>{(g.factions[敵] || {}).name}と{w.挑 === g.player ? "の一戦（挑んだ側）" : "の一戦（受けた側）"}</span>
                <span style={{ color: "#D9A62A" }}>
                  {揃 ? "兵が本拠に揃った" : `兵が寄っている（あと${w.残り}ヶ月）`}</span>
                {揃 && (
                  <button className="btn pri" style={{ padding: "4px 12px" }} onClick={野へ出る}>野へ出る</button>
                )}
              </div>);
          }
          /* 号令（GDD 12.5）。発している筋ごとに、的の城と、寄せている手と兵を出す。
             兵はいま地図の上にいる号令の軍の兵（討たれ、散れば減る）。 */
          const 号ら = (g.号令 || []).filter((x) => x.主 === g.player);
          if (号ら.length) {
            const 城名 = (id) => (g.castles.find((c) => c.id === id) || {}).name || "城";
            帯ら.push(
              <div key="gourei" style={帯}>
                <span className="mn" style={{ fontSize: 15, color: "#E89A8C" }}>号令</span>
                {号ら.slice(0, 3).map((x) => {
                  const 軍ら = (x.手 || []).map((h) => (g.armies || []).find((a) => a.id === h.armyId)).filter(Boolean);
                  const 兵 = 軍ら.length ? 軍ら.reduce((a, q) => a + (q.men || 0), 0) : (x.手 || []).reduce((a, h) => a + (h.兵 || 0), 0);
                  return <span key={x.id}>{城名(x.的)}へ　{軍ら.length || (x.手 || []).length}手・{fmt(兵)}人</span>;
                })}
                {号ら.length > 3 && <span>ほか{号ら.length - 3}筋</span>}
                <span style={{ color: "#BDB6A4" }}>{号ら.length}／{号令の限り}筋</span>
              </div>);
          }
          /* 惣無事令（GDD 12.5）。発した月から三月のあいだ、応じた数を出す。朝敵の数は今の数。 */
          const 控 = (g.惣無事令の控え || {})[g.player];
          if (控 && 控.従 != null && (g.year * 12 + g.month) - (控.y * 12 + 控.m) <= 2) {
            const 朝敵いま = Object.keys(g.朝敵 || {}).filter((f) => f !== g.player
              && (g.朝敵[f] || {}).主 === g.player && g.castles.some((c) => c.faction === f)).length;
            帯ら.push(
              <div key="sobuji" style={帯}>
                <span className="mn" style={{ fontSize: 15, color: "#E2C877" }}>惣無事令</span>
                <span>{控.y}年{控.m}月</span>
                <span><b style={{ color: "#E2C877" }}>{控.従}</b>家が旗の下に入り、<b style={{ color: "#E89A8C" }}>{控.拒}</b>家が拒んで朝敵となった</span>
                <span style={{ color: "#BDB6A4" }}>（いま朝敵 {朝敵いま}家）</span>
              </div>);
          }
          if (!帯ら.length) return null;
          return (
            <div style={{ position: "absolute", left: "50%", top: 12, transform: "translateX(-50%)", zIndex: 7,
              display: "flex", flexDirection: "column", gap: 6, alignItems: "center",
              width: "max-content", maxWidth: "calc(100% - 150px)" }}
              onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
              {帯ら}
            </div>
          );
        })()}
        <div className="mapctl l" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
          <div className="mbtn" onClick={() => zoom(1.25)}><b>＋</b>拡大</div>
          <div className="mbtn" onClick={() => zoom(0.8)}><b>−</b>縮小</div>
          <div className="mbtn" onClick={() => focus(mine[0] && mine[0].id)}><b>◎</b>本拠</div>
          <div className="mbtn" onClick={whole}><b>⛶</b>全体図</div>
          <div className={`mbtn ${wide ? "on" : ""}`} onClick={() => setWide((v) => !v)}>
            <b>{wide ? "▤" : "⤢"}</b>{wide ? "戻す" : "広く"}
          </div>
        </div>
        {!wide && (
          <div className="mapctl r" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
            {/* 陣触れ（GDD 6.4）。本拠から兵を催す。
                総大将は陣触れを出す城にいる者であるから、本拠から出せば当主が率い、
                陣触れは天下に届く。近場の小競り合いは、城ごとの「出陣」で足りる。 */}
            <div className="mbtn" style={{ width: 66 }} onClick={() => {
              const 本拠 = g.castles.find((c) => c.id === (g.factions[g.player] || {}).本拠)
                || mine[0];
              if (!本拠) return;
              setSel(本拠.id); focus(本拠.id); setModal("sortie");
            }}><b>⚐</b>陣触れ</div>
            {/* 天下（GDD 12.5）。関白か征夷大将軍だけが開ける。
                位に届かぬあいだは出さない――押せぬ釦を並べても仕方がない。 */}
            {号令できるか(g, g.player) && (
              <>
                <div {...月初めの釦("sobuji", "#8A6A2A")}><b>璽</b>惣無事令</div>
                <div className="mbtn" style={{ width: 66, color: "#8A6A2A" }}
                  onClick={() => setModal("gourei")}><b>⚔</b>号令</div>
              </>
            )}
            {!g.分け目 && 挑める家ら(g, g.player).length > 0 && (
              <div {...月初めの釦("wakeme", "#8A3A2A")}><b>⚔</b>天下分け目</div>
            )}
            <div className="mbtn" style={{ width: 66 }} onClick={() => setModal("factions")}><b>⚑</b>勢力情報</div>
            <div className="mbtn" style={{ width: 66 }} onClick={() => setModal("generals")}><b>☗</b>武将一覧</div>
            <div className="mbtn" style={{ width: 66 }} onClick={() => setModal("gun")}><b>郡</b>郡の帳</div>
            <div {...月初めの釦("hime")}><b>◇</b>姫</div>
            <div className="mbtn" style={{ width: 66 }} onClick={() => setModal("goal")}><b>◈</b>攻略目標</div>
            <div className="mbtn" style={{ width: 66 }} onClick={() => setModal("seisaku")}><b>政</b>方針</div>
            {/* 音（GDD 15.4）。押せば入れ切りする。入れた折はその場で解錠し、いまの場面の曲を鳴らす。
                携帯は釦を押した折がいちばん確かに解ける。音量は「方針」の欄で決める */}
            <div className="mbtn" style={{ width: 66 }} onClick={() => {
              if (入切(!音の設定().入)) 解錠する();
              set音の札((n) => n + 1);
            }}><b>♪</b>音{音の設定().入 ? "入" : "切"}</div>
            <div className="mbtn" style={{ width: 66 }} onClick={() => setModal("manual")}><b>？</b>遊び方</div>
            {/* 帯から移した口（GDD 15.1）。同じ帳を「履歴」と「戦国記」の二つの名で
                呼んでいたので、戦国記に揃えた。 */}
            <div className="mbtn" style={{ width: 66 }} onClick={() => setModal("chronicle")}><b>▤</b>戦国記</div>
            <div className="mbtn" style={{ width: 66 }} onClick={onTitle}><b>⌂</b>タイトル</div>
          </div>
        )}
        {/* 日本全土の小図（GDD 15.1）。畳めば地図がそのぶん広く見える。 */}
        {!wide && 小図 && (
          <>
            <div className="minifold" onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); set小図(false); }}>全土図を畳む ▾</div>
            <canvas className="mini" ref={miniRef} onClick={whole} />
          </>
        )}
        {!wide && !小図 && (
          <div className="minitab" onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); set小図(true); }}>▴ 全土図</div>
        )}
        {wide && (
          <div style={{ position: "absolute", left: 12, bottom: 12, zIndex: 6, display: "flex", gap: 8, alignItems: "center",
            background: "rgba(255,255,255,.94)", border: `1px solid ${U.line}`, borderRadius: 20, padding: "6px 12px", fontSize: 12 }}>
            <span className="dot" style={{ background: pf.color }} />
            <b className="mn">{pf.name}</b>
            <span className="num">{日付(g)}</span>
            <span className="num">兵{fmt(totalMen)}</span>
            <button className="btn sm" disabled={!!battle || !!openSiege || !!openCamp} onClick={nextMonth}>{送りの名}</button>
          </div>
        )}
        {!sel && !wide && <div className="hint">城も軍もタップすると詳細が開きます</div>}


        {selCastle && (
          <CastleSheet g={g} castle={selCastle} land={land} tab={tab} setTab={setTab}
            onClose={() => setSel(null)} onCommand={runCommand} onAppoint={appoint}
            onGundai={(郡id, genId) => setG((p) => (genId ? 政務.郡代に任ずる(p, 郡id, genId) : 政務.郡代を退ける(p, 郡id)))}
            on軍の下知={(id) => set軍sel(id)}
            onShirogae={(genId, toId) => setG((p) => 政務.城替え(p, genId, toId))}
            onTrade={(id, kind, n) => setG((prev) => 政務.doTrade(prev, id, kind, n))}
            onSortie={() => setModal("sortie")}
            onMarchOn={(id) => { set在陣(id); setModal("marchon"); }}
            onDisband={陣を解く}
            onJoinCastle={(id) => setG((p) => {
              const s2 = structuredClone(p);
              const a = (s2.armies || []).find((x) => x.id === id);
              const 城 = a && s2.castles.find((x) => x.id === (a.在陣 || a.at));
              if (a && 城 && 城.faction !== a.faction) {
                /* 他家（従属・同盟・臣従）の城には、兵と兵糧だけを渡す。将は預けられないので本国へ帰る
                   （govern/war.js 他家の城に兵を渡す） */
                const r = 他家の城に兵を渡す(s2, a, 城);
                s2.chronicle.push({ y: s2.year, m: s2.month,
                  text: `${城.name}（${s2.factions[城.faction].name}）の下の陣を畳み、兵${fmt(r.兵)}人を城に渡した。`
                    + `将は${r.帰 ? r.帰.name : "本国"}へ帰陣した。` });
                return s2;
              }
              if (a && 城) {
                const 兵 = a.men;
                城に合流する(s2, a, 城);
                s2.chronicle.push({ y: s2.year, m: s2.month,
                  text: `${城.name}の陣を畳み、${fmt(兵)}人が城へ入った。` });
              }
              return s2;
            })}
            onHatagashira={(kuni, genId) => setG((p) => 政務.国主に任ずる(p, kuni, genId))}
            onHatagashiraCorps={(genId) => setG((p) => 政務.旗頭に任ずる(p, genId))}
            onHatagashiraRelease={(genId) => setG((p) => 政務.旗頭を解く下知(p, genId))}
            onHatagashiraMato={(genId, 家ら) => setG((p) => 政務.旗頭の的家を指す(p, genId, 家ら))}
            onYoriki={(genId, 取るか, 寄親id) => setG((p) => {
              const s2 = structuredClone(p);
              const g2 = s2.generals.find((x) => x.id === genId);
              if (取るか) {
                const r = 寄騎に取る(s2, 寄親id, genId);
                if (!r.ok) { s2.msg = r.why; return p; }
                const 親 = s2.generals.find((x) => x.id === 寄親id);
                s2.chronicle.push({ y: s2.year, m: s2.month,
                  text: `${g2.name}を${親.name}の寄騎に付けた（${親.役国}）。` });
              } else {
                const 親 = g2 && g2.寄親 && s2.generals.find((x) => x.id === g2.寄親);
                寄騎を解く(s2, genId);
                if (親) s2.chronicle.push({ y: s2.year, m: s2.month,
                  text: `${g2.name}を${親.name}の寄騎から解いた。` });
              }
              return s2;
            })}
            onCallAid={(id) => setCallAid(id)} onDiplo={doDiplo} onHime={() => setModal("hime")} onPlot={doPlot}
            onIhou={(fid) => { set移封の相手(fid); setModal("ihou"); }}
            onChokusan={(fid) => { set移封の相手(fid); setModal("chokusan"); }}
            onSpecial={doSpecial} 水軍の下知={水軍の下知} onReward={reward} onCaptive={doCaptive} onFief={grantFief} onRetire={doRetire} onSettle={settleCaptive} onKenchi={doKenchi} />
        )}
        {modal === "sortie" && selCastle && <SortieDialog g={g} from={selCastle.id} onClose={() => setModal(null)} onGo={launchSortie} />}
        {/* 在陣の軍を次の城へ差し向ける（GDD 6.4）。兵も将も揃っているので、決めるのは行き先だけ。 */}
        {modal === "marchon" && 在陣 && (
          <攻め寄せる問い g={g} armyId={在陣} onClose={() => { setModal(null); set在陣(null); }} onGo={攻め寄せる} />
        )}
        {/* 約束を交わした相手へ兵を出す前の問い（GDD 11.1）。
            取り返しがつかぬ手なので、何が失われるかを数で示してから選ばせる。 */}
        {breakVow && breakVow.旗下 && (() => {
          /* 旗の下の家の城へ兵を出す（GDD 12.2）。後詰か、手切れか。 */
          const bv = breakVow;
          const f = g.factions[bv.castle.faction];
          const rel = relOf(g, g.player, bv.castle.faction);
          const 味方 = Object.keys(g.relations)
            .filter((k) => 己の盟約(k, g.player) && g.relations[k].trust >= 40).length;
          return (
            <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
              <div className="card" style={{ maxWidth: 470 }}>
                <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>
                  {f.name}は旗の下にある（{bv.state}）
                </div>
                <div style={{ fontSize: 12.5, lineHeight: 1.95, marginTop: 8 }}>
                  <b>{bv.castle.name}</b>は身内の城です。このまま出せば<b>後詰</b>となり、
                  兵は城へ入り、将は本国へ帰ります。<br />
                  攻め取るつもりなら、まず<b>手切れ</b>して敵に戻さねばなりません。
                </div>
                <div style={{ margin: "12px 0", padding: "10px 12px", background: "rgba(176,72,60,0.08)",
                  borderLeft: "3px solid #B0483C", fontSize: 12, lineHeight: 1.95 }}>
                  <b style={{ color: "#B0483C" }}>手切れで失うもの</b><br />
                  ・{f.name}との<b>{bv.state}</b>は切れ、敵対となる（いまの信用 {Math.round(rel.trust)}　→　0）<br />
                  ・{f.name}は旗の下を離れ、貢も加勢も絶える<br />
                  ・<b>威信</b>が下がる（{Math.round(g.factions[g.player].prestige)} → {Math.round(Math.max(0, g.factions[g.player].prestige - 10))}）<br />
                  ・<b>他家すべての信用</b>が8下がる（いま信用40以上の相手 {味方} 家）
                </div>
                <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
                  <button className="btn" style={{ flex: "1 1 46%" }} onClick={() => setBreakVow(null)}>取りやめる</button>
                  <button className="btn" style={{ flex: "1 1 46%" }}
                    onClick={() => { const q = bv.p; setBreakVow(null); launchSortie({ ...q, 覚悟: true }); }}>
                    後詰として入れる
                  </button>
                  <button className="btn dark" style={{ flex: "1 1 100%" }}
                    onClick={() => { const q = bv.p; setBreakVow(null); launchSortie({ ...q, 覚悟: true, 手切れ: true }); }}>
                    手切れして攻める
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        {breakVow && !breakVow.旗下 && (() => {
          const bv = breakVow;
          const f = g.factions[bv.castle.faction];
          const rel = relOf(g, g.player, bv.castle.faction);
          const 味方 = Object.keys(g.relations)
            .filter((k) => 己の盟約(k, g.player) && g.relations[k].trust >= 40).length;
          return (
            <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
              <div className="card" style={{ maxWidth: 470 }}>
                <div className="mn" style={{ fontSize: 21, marginBottom: 4 }}>
                  {f.name}は{bv.state}の間柄にある
                </div>
                <div style={{ fontSize: 12.5, lineHeight: 1.95, marginTop: 8 }}>
                  <b>{bv.castle.name}</b>へ兵を出せば、それは後詰ではなく<b>攻撃</b>です。
                  着いた時に合戦が始まり、{f.name}とは<b>敵対</b>することになります。
                </div>
                <div style={{ margin: "12px 0", padding: "10px 12px", background: "rgba(176,72,60,0.08)",
                  borderLeft: "3px solid #B0483C", fontSize: 12, lineHeight: 1.95 }}>
                  <b style={{ color: "#B0483C" }}>失うもの</b><br />
                  ・{f.name}との<b>{bv.state}</b>は破れ、中立に戻る（いまの信用 {Math.round(rel.trust)}　→　0）<br />
                  ・<b>威信</b>が下がる（{Math.round(g.factions[g.player].prestige)} → {Math.round(Math.max(0, g.factions[g.player].prestige - 12))}）<br />
                  ・<b>他家すべての信用</b>が15下がる（いま信用40以上の相手 {味方} 家）<br />
                  ・<b>家臣の忠誠</b>が5下がる。義に悖る主とみなされます
                </div>
                <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 12 }}>
                  一度破った約束は戻りません。結び直すには、改めて金銭と年月を要します。
                </div>
                <div style={{ display: "flex", gap: 9 }}>
                  <button className="btn" style={{ flex: 1 }} onClick={() => setBreakVow(null)}>取りやめる</button>
                  <button className="btn dark" style={{ flex: 1 }}
                    onClick={() => { const q = bv.p; setBreakVow(null); launchSortie({ ...q, 覚悟: true }); }}>
                    承知のうえで出陣する
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        {kirokuDame && (
          <div className="modal">
            <div className="card" style={{ maxWidth: 420 }}>
              <div className="mn" style={{ fontSize: 20, marginBottom: 6 }}>記録が収まらなかった</div>
              <div style={{ fontSize: 12.5, color: U.dim, lineHeight: 1.9, marginBottom: 12 }}>
                {kirokuDame}<br />
                このまま進めると、ここから先の歩みは残りません。
                記録所で古い枠を消すか、控えを書き出して控えておいてください。
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn" style={{ flex: 1 }}
                  onClick={() => { setKirokuDame(""); setModal("save"); }}>記録所をひらく</button>
                <button className="btn" style={{ flex: 1 }}
                  onClick={() => setKirokuDame("")}>このまま続ける</button>
              </div>
            </div>
          </div>
        )}
        {modal === "save" && 記録所の窓()}
        {townSel && !battle && !sea && (() => {
          /* 特殊勢力の帳（GDD 5.4）。
             地図の印を押したら、それが何をする所で、いま誰に付いていて、
             こちらから手が届くのかどうかを、その場で読めるようにする。 */
          const t = TOWNS.find((x) => x.id === townSel);
          if (!t) { setTownSel(null); return null; }
          const 様 = 町の様子(g, t);
          const 可 = 特殊勢力の可否(g, t, g.player);
          const opts = (SPECIAL_OPTIONS[t.kind] || []).filter((o) => !o.遠);
          const 隣 = 可.隣;
          return (
            <div className="modal" {...外を押して閉じる(() => setTownSel(null))}>
              <div className="card" style={{ maxWidth: 430 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 6 }}>
                  <span className="dot" style={{ background: 様.色 }} />
                  <span className="mn" style={{ fontSize: 21 }}>{t.name}</span>
                  <span className="pill" style={{ background: 様.色 }}>{t.kind}</span>
                </div>
                <div className="row"><span>いまの関係</span>
                  <span className="v">{t.kind === "水軍衆" ? 衆の縁書き(g, t) : 様.誼 ? `${様.主名}と${様.誼.state}` : "中立"}</span></div>
                {様.st.anger > 0 && (
                  <div className="row"><span>反発</span><span className="v">{Math.round(様.st.anger)}</span></div>
                )}
                {隣 && (
                  <div className="row"><span>いちばん近い城</span>
                    <span className="v">{隣.name}（{g.factions[隣.faction].name}）</span></div>
                )}
                <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.85, marginTop: 8 }}>
                  {t.kind === "港" && "船を出し、兵糧を運ぶ。味方の湊は、わずかながら軍船も出す（従属4艘・同盟3艘・制圧1艘）。"}
                  {t.kind === "水軍衆" && "海に生きる者たち。海戦に出る軍船の数と水夫の腕は、味方にした水軍衆と湊で決まる。"}
                  {t.kind === "商業都市" && "諸国の品と金の集まる所。押さえれば金が回る。"}
                  {t.kind === "町" && "市の立つ在所。商いがわずかに伸びる。"}
                  {t.kind === "寺社" && "門徒と僧兵を抱える。民の心もここに寄る。"}
                  {t.kind === "忍びの里" && "人を潜ませ、敵情を探る。調略の助けとなる。"}
                  {t.kind === "鉱山" && "金銀を掘る。掘れば掘るほど金になる。"}
                  {t.kind === "牧" && "馬を育てる所。押さえれば毎年、春に馬が届く。騎馬を揃える道である。"}
                  {t.kind === "鉄砲鍛冶" && "鉄砲を打つ里。抱えれば毎年、春に鉄砲が届く。商人から買わずに済む。"}
                </div>
                {t.kind === "水軍衆" && (
                  <>
                    <div className="sec">船</div>
                    <水軍衆の札 g={g} t={t} 下知={政務の日か(g) ? 水軍の下知 : null} />
                  </>
                )}
                <div className="sec">{t.kind === "水軍衆" ? "土地を押さえた家にできること" : "できること"}</div>
                {opts.map((o) => (
                  <div key={o.key} style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8 }}>
                    <b style={{ color: U.text }}>{o.key}</b>
                    {o.cost ? `（${o.cost}貫）` : o.once ? `（${o.once}貫を得る）` : ""}
                    　{o.desc}
                  </div>
                ))}
                <div style={{ marginTop: 10, padding: "9px 11px", fontSize: 12, lineHeight: 1.85,
                  background: 可.ok ? "rgba(62,122,58,0.10)" : "rgba(176,72,60,0.10)",
                  borderLeft: `3px solid ${可.ok ? "#3E7A3A" : "#B0483C"}` }}>
                  {可.ok
                    ? <>手が届きます。<b>{隣 ? 隣.name : "近くの城"}</b>の帳面の「特殊勢力」から誼を通じられます。</>
                    : <><b style={{ color: "#B0483C" }}>手が届きません。</b>{可.why}。</>}
                  <br />
                  <span style={{ color: U.dim, fontSize: 11 }}>
                    湊も寺社も忍びの里も、その土地に根を張っています。いちばん近い城を
                    押さえている家だけが、その町と誼を通じられます。
                    {t.kind === "水軍衆" ? "水軍衆だけは、土地を持たない家にも、年月と金をかけて合力を誘う道があります。" : ""}
                  </span>
                </div>
                <button className="btn" style={{ width: "100%", marginTop: 12 }}
                  onClick={() => setTownSel(null)}>閉じる</button>
              </div>
            </div>
          );
        })()}
        {modal === "report" && <MonthReport g={g} onClose={() => setModal(null)}
          onAid={(id) => { setModal(null); setCallAid(id); }} />}
        {modal === "report_mid" && <MonthReport g={g} 途中 onClose={() => setModal(null)}
          onAid={(id) => { setModal(null); setCallAid(id); }} />}
        {modal === "manual" && <Manual onClose={() => setModal(null)} />}
        {/* 終幕（GDD 15.5）。天下が定まるか、家が絶えたら一度だけ告げる。
            閉じれば盤へ戻れる。見たかどうかは盤に控えておく（記録にも残る）。 */}
        {!終幕を見た && ((g.unified && g.unified.fid === g.player) || g.滅び) && (
          <Ending g={g} onTitle={onTitle}
            onClose={() => setG((p) => ({ ...p, 終幕を見た: true }))} />
        )}
        {modal === "chronicle" && <Chronicle g={g} onClose={() => setModal(null)} />}
        {modal === "factions" && <FactionInfo g={g} onClose={() => setModal(null)} />}
        {軍sel && !battle && (小荷駄ら(g).some((k) => k.id === 軍sel) ? (
          <小荷駄の帳 g={g} 荷={小荷駄ら(g).find((k) => k.id === 軍sel)} on襲う={荷を襲わせる} onClose={() => set軍sel(null)} />
        ) : (
          <軍の帳 g={g} 軍={(g.armies || []).find((a) => a.id === 軍sel)}
            on下知={軍に命じる} onClose={() => set軍sel(null)} />
        ))}
        {/* 敵の小荷駄が、こちらの城から襲える所へ来たとき（一つの小荷駄につき一度だけ尋ねる）。ほかの窓がみな済んでから開く */}
        {襲う荷 && !modal && !軍sel && !battle && !sea && !openCamp && !openSiege && !callAid && !raid && !sally && !門の帳 && !場の支度
          && !g.aidCall && !g.救援の問い && !(g.pendingArrivals || []).length && !(g.clashes || []).length && (
          <小荷駄の帳 key={襲う荷.id} g={g} 荷={襲う荷} 問い on襲う={荷を襲わせる} onClose={() => 荷を襲わせる(襲う荷.id)} />
        )}
        {modal === "gun" && <郡の帳 g={g} onClose={() => setModal(null)}
          onGundai={政務の日か(g) ? (郡id, genId) => setG((p) => 政務.郡代に任ずる(p, 郡id, genId)) : null}
          onOpenCastle={(id) => { setModal(null); setSel(id); setTownSel(null); setTab("人事"); focus(id); }} />}
        {modal === "generals" && <GeneralList g={g} onClose={() => setModal(null)}
          onOpenCastle={(id) => { setModal(null); setSel(id); setTownSel(null); setTab("人事"); focus(id); }}
          onYakume={政務の日か(g) ? (x) => setG((p) => (x.解く
            ? 政務.旗頭を解く下知(p, x.解く)
            : 政務.旗頭に任ずる(p, x.任じる))) : null} />}
        {/* 十日と二十日は、軍勢の下知だけを受ける（キャンペーン）。政務の釦を押したときの断り */}
        {modal === "月初めに" && (
          <div className="modal" {...外を押して閉じる(() => setModal(null))}>
            <div className="card" style={{ maxWidth: 420 }}>
              <div className="mn" style={{ fontSize: 19, marginBottom: 6 }}>政務の下知は月の初めに</div>
              <div style={{ fontSize: 12.5, color: U.dim, lineHeight: 1.9 }}>
                いまは{日付(g)}です。十日と二十日は、出陣・援軍など軍勢の下知だけを出せます。
                内政・人事・外交・調略などは、次の月の初め（{先の日付(g, 月の旬数 - いまの旬(g))}）に出せます。
              </div>
              <button className="btn" style={{ width: "100%", marginTop: 14 }} onClick={() => setModal(null)}>閉じる</button>
            </div>
          </div>
        )}
        {/* こちらが臣従しているとき、主家へ攻めの許しを願う（GDD 12.2）。
            使者はその月のうちに戻る。容認されれば、そのまま出陣できる。 */}
        {攻めの許し願い && !battle && (() => {
          const q = 攻めの許し願い;
          const 主 = g.factions[q.主], 的 = g.factions[q.castle.faction];
          if (!主) { set攻めの許し願い(null); return null; }
          return (
            <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
              <div className="card">
                <div className="mn" style={{ fontSize: 21, marginBottom: 6 }}>{主.name}の許しを乞う</div>
                <div style={{ fontSize: 13.5, lineHeight: 1.9, marginBottom: 10 }}>
                  {q.castle.name}（{的 ? 的.name : ""}）を攻めるには、旗の下に入っている
                  {主.name}の許しが要ります。
                </div>
                <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 12 }}>
                  臣従とは外交を主に預けることです。勝手に隣国へ攻めかかれば、主家の外交が破れます。<br />
                  容認されればそのまま出陣でき、落とした城はこちらの領となります。援軍を主家に求めることもできます。<br />
                  却下されれば、その城へは兵を出せません。
                </div>
                <div style={{ display: "flex", gap: 9 }}>
                  <button className="btn" style={{ flex: 1 }} onClick={() => set攻めの許し願い(null)}>やめる</button>
                  <button className="btn dark" style={{ flex: 1 }} onClick={() => {
                    const 判 = 容認するか(g, q.主, q.臣, q.castle.id);
                    set攻めの許し願い(null);
                    if (!判.ok) {
                      setG((prev) => {
                        const s = structuredClone(prev);
                        const 文 = `${主.name}は${q.castle.name}攻めを容認しなかった（${判.why}）。`;
                        s.chronicle.push({ y: s.year, m: s.month, text: 文 });
                        s.msg = 文;
                        return s;
                      });
                      return;
                    }
                    setG((prev) => {
                      const s = structuredClone(prev);
                      許しを与える(s, q.臣, q.castle.id);
                      const 文 = `${主.name}が${q.castle.name}攻めを許した。`;
                      s.chronicle.push({ y: s.year, m: s.month, text: 文 });
                      s.msg = 文;
                      return s;
                    });
                    // 許しが下りたので、そのまま出陣へ進む
                    setTimeout(() => launchSortie(q.p), 0);
                  }}>願い出る</button>
                </div>
              </div>
            </div>
          );
        })()}
        {/* 旗頭からの攻めの願い（GDD 6.4）。

            方面を預けたのだから、どこを攻めるかは旗頭が見立てる。ただし攻める前に
            大名の許しを乞う――どこへ攻め入るかは家の運を決めるからである。
            容認すれば、旗頭が方面の城から自ら兵を出す。 */}
        {g.旗頭の願い && !battle && (() => {
          const 願 = g.旗頭の願い;
          const 旗 = g.generals.find((x) => x.id === 願.旗頭);
          const 城 = g.castles.find((x) => x.id === 願.castleId);
          if (!旗 || !城) { setG((p) => ({ ...p, 旗頭の願い: null })); return null; }
          const 的 = g.factions[城.faction];
          const 守 = 城.local + g.generals.filter((x) => x.at === 城.id && x.faction === 城.faction && !x.captive)
            .reduce((a, x) => a + x.retinue, 0);
          const r = relOf(g, g.player, 城.faction);
          return (
            <div className="modal" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()}>
              <div className="card">
                <div className="mn" style={{ fontSize: 21, marginBottom: 6 }}>{旗.name}よりの願い</div>
                <div style={{ fontSize: 13.5, lineHeight: 1.9, marginBottom: 10 }}>
                  <b className="mn">{城.name}</b>（{的 ? 的.name : ""}）を攻めたい、と申しております。
                </div>
                <div className="row"><span>受け持ち</span><span className="v">{旗頭の受け持ち(g, 旗).join("・") || "—"}</span></div>
                <div className="row"><span>その城の兵</span><span className="v num">{fmt(守)} 人</span></div>
                <div className="row"><span>石高</span><span className="v num">{fmt(Math.round(城.koku))} 石</span></div>
                <div className="row"><span>その家との間柄</span>
                  <span className="v">{r.state}（信用 {Math.round(r.trust)}）</span></div>
                <div style={{ fontSize: 11.5, color: U.dim, marginTop: 8, lineHeight: 1.8 }}>
                  容認すれば、{旗.name}が受け持ちの城から自ら兵を出します（在陣していれば、その陣を進めます）。
                  落とせば、誰を城主に据えるか、そして{旗.name}の寄騎とするか直轄とするかを、そのとき問います。<br />
                  却下すれば陣を払って帰り、その城へは一年のあいだ向かいません。許しは城ごとで、落とすまで続きます。<br />
                  城ごとに伺いを立てさせたくなければ、城の帳で<b style={{ color: U.text }}>攻める家</b>を指してください。
                  指したあいだ、{旗.name}は伺いを立てず、落とせばそのまま次の城へ向かいます。
                  {["同盟", "不可侵", "従属", "臣従"].includes(r.state) && (
                    <><br /><span style={{ color: "#B0483C" }}>
                      自家は{的 ? 的.name : "その家"}と{r.state}の間柄にあります。攻めれば、その約束は破れます。
                    </span></>
                  )}
                </div>
                <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
                  <button className="btn" style={{ flex: 1 }} onClick={() => setG((prev) => {
                    const s2 = structuredClone(prev);
                    s2.旗頭の願い = null;
                    /* 却下したなら、陣を払って帰す（GDD 6.4）。

                       断ったのに在陣したままでは、兵が遠国に遊ぶ。そのうえ翌月には
                       同じ城をまた願い出ていた。断った城には一年のあいだ向かわない。 */
                    旗頭に断る(s2, 願.旗頭, 願.castleId);
                    let 文 = `${旗.name}の${城.name}攻めを却下した。`;
                    for (const q of 合戦裁定.旗頭の陣を払う(s2, 願.旗頭)) {
                      文 += `${q.陣 ? q.陣.name : "陣"}の陣を払い、${fmt(q.兵)}人が${q.帰.name}へ帰陣した。`;
                    }
                    s2.chronicle.push({ y: s2.year, m: s2.month, text: 文 });
                    s2.msg = 文;
                    return s2;
                  })}>却下する</button>
                  <button className="btn dark" style={{ flex: 1 }} onClick={() => setG((prev) => {
                    const s2 = structuredClone(prev);
                    s2.旗頭の願い = null;
                    旗頭に許す(s2, 願.旗頭, 願.castleId);
                    const 文 = `${旗.name}に${城.name}攻めを許した。`;
                    s2.chronicle.push({ y: s2.year, m: s2.month, text: 文 });
                    s2.msg = 文;
                    return s2;
                  })}>容認する</button>
                </div>
              </div>
            </div>
          );
        })()}
        {/* 臣従した家からの攻めの願い（GDD 12.2）。容認すればその家が自ら攻める。 */}
        {/* 惣無事令を発する（GDD 12.5）。天下人の権である。 */}
        {modal === "sobuji" && !battle && (
          <惣無事令の帳 g={g} onClose={() => setModal(null)}
            onSend={() => { setModal(null); setG((p) => {
              const s2 = structuredClone(p);
              const 令 = 惣無事令を発する(s2, s2.player);
              s2.惣無事令の控え = { ...(s2.惣無事令の控え || {}), [s2.player]: { y: s2.year, m: s2.month } };
              const 石 = {};
              for (const c of s2.castles) 石[c.faction] = (石[c.faction] || 0) + c.koku;
              let 従 = 0, 拒 = 0;
              for (const 相 of 令.列) {
                /* 遠さも見る。手が届くと思えぬ相手は膝を屈さない。 */
                const a = s2.castles.filter((c) => c.faction === s2.player);
                const b = s2.castles.filter((c) => c.faction === 相);
                let d = null;
                if (a.length && b.length) {
                  d = Infinity;
                  for (const x of a) for (const y of b) d = Math.min(d, Math.hypot(x.x - y.x, x.y - y.y));
                }
                const r = 応諾を決める(s2, s2.player, 相, { 石, 隔たり: d });
                if (r.従う) 従++; else 拒++;
              }
              朝敵を検め直す(s2);
              /* 応じた数を控えに残す。地図の上の帯がこれを読んで、発した月から三月のあいだ出す。 */
              s2.惣無事令の控え[s2.player] = { ...s2.惣無事令の控え[s2.player], 従, 拒 };
              const 文 = `惣無事令を発した。${従}家が旗の下に入り、${拒}家が拒んで朝敵となった。`;
              s2.chronicle.push({ y: s2.year, m: s2.month, text: 文 });
              s2.monthEvents = [...(s2.monthEvents || []), 文];
              s2.msg = 文;
              return s2;
            }); }} />
        )}

        {/* 惣無事令に応じるか、拒むか（GDD 12.5）。 */}
        {g.惣無事令の問い && !battle && (() => {
          const 答 = (従う) => setG((p) => {
            const s2 = structuredClone(p);
            const 主 = s2.惣無事令の問い.主;
            const k = relKey(s2.player, 主);
            const r = s2.relations[k] || { trust: 45 };
            if (従う) {
              s2.relations[k] = { ...r, state: "臣従", master: 主, until: null,
                trust: clamp((r.trust == null ? 45 : r.trust) + 10, 0, 100) };
              /* 旗の下に入れば、自家が従えていた家は解ける（又貸しを認めない）。 */
              for (const key of Object.keys(s2.relations)) {
                const q = s2.relations[key];
                if (!q || (q.state !== "臣従" && q.state !== "従属")) continue;
                if (q.master !== s2.player) continue;
                q.state = "中立"; q.master = null; q.until = null;
              }
              const 文 = `${s2.factions[主].name}の惣無事令に従い、旗の下に入った。`;
              s2.chronicle.push({ y: s2.year, m: s2.month, text: 文 });
              s2.monthEvents = [...(s2.monthEvents || []), 文];
            } else {
              s2.relations[k] = { ...r, state: "敵対", master: null, until: null,
                trust: Math.min(r.trust == null ? 45 : r.trust, 20) };
              s2.朝敵 = { ...(s2.朝敵 || {}),
                [s2.player]: { 主, y: s2.year, m: s2.month, 理由: "惣無事令を拒んだ" } };
              const 文 = `${s2.factions[主].name}の惣無事令を拒んだ。当家は朝敵となった。`;
              s2.chronicle.push({ y: s2.year, m: s2.month, text: 文 });
              s2.monthEvents = [...(s2.monthEvents || []), 文];
            }
            s2.惣無事令の問い = null;
            return s2;
          });
          return <惣無事令の問い札 g={g} 問={g.惣無事令の問い}
            onObey={() => 答(true)} onRefuse={() => 答(false)} />;
        })()}

        {/* 号令を発する（GDD 12.5）。 */}
        {modal === "gourei" && !battle && (
          <号令の帳 g={g} onClose={() => setModal(null)}
            onSend={(組ら) => { setModal(null); setG((p) => {
              const s2 = structuredClone(p);
              const 文ら = [];
              for (const { 的, 手ら } of 組ら) {
                const 号 = 号令を発する(s2, s2.player, 的, 手ら, {
                  軍の名: (st, 頭) => 月送り.軍の名(st, 頭),
                  道を引く: (st, fid, a, b) => 軍の道(st, fid, a, b),
                  素の道: (a, b) => findPath(a, b),          // 惣無事令を経ていれば道の掟を措く
                  兵糧: (人, 月) => 遠征の兵糧(人, 月),
                  運び賃を払う: (st, 人, 月) => 運び賃を払う(st, 人, 月),
                });
                if (!号) continue;
                const 城 = s2.castles.find((c) => c.id === 的);
                const 出ず = (号.出られず || []).length;
                文ら.push(`${城 ? 城.name : "城"}へ号令を発した。${号.手.length}手・`
                  + `${fmt(号.手.reduce((a, h) => a + h.兵, 0))}人が寄せる。`
                  + (出ず ? `（${出ず}手は${号.出られず[0].訳}）` : ""));
              }
              if (!文ら.length) { s2.msg = "参陣できる手がなかった。"; return s2; }
              for (const t of 文ら) s2.chronicle.push({ y: s2.year, m: s2.month, text: t });
              s2.monthEvents = [...(s2.monthEvents || []), ...文ら];
              s2.msg = 文ら.join("　");
              return s2;
            }); }} />
        )}

        {/* 移封（GDD 6.9）。旗の下の大名を別の土地へ移す。 */}
        {modal === "ihou" && !battle && (
          <移封の帳 g={g} 相手={移封の相手} onClose={() => setModal(null)}
            onSend={(臣, 城ら) => { setModal(null); setG((p) => {
              const s2 = structuredClone(p);
              const 報 = [];
              const 果 = 移封する(s2, s2.player, 臣, 城ら, { 告げる: (t) => 報.push(t) });
              if (!果.ok) { s2.msg = 果.why || "移封できなかった。"; return s2; }
              for (const t of 報) s2.chronicle.push({ y: s2.year, m: s2.month, text: t });
              s2.monthEvents = [...(s2.monthEvents || []), ...報];
              s2.msg = 報[0] || "移封を申し渡した。";
              /* 城と将が大きく動く。役と札を繕い直す。 */
              城主の札を据える(s2);
              for (const fid of Object.keys(s2.factions)) { 国主を繕う(s2, fid); 旗頭を繕う(s2, fid); }
              return s2;
            }); }} />
        )}

        {/* 直参に招く（GDD 6.9）。旗の下の家の家臣を召し出す。 */}
        {modal === "chokusan" && !battle && (
          <直参の帳 g={g} 相手={移封の相手} onClose={() => setModal(null)}
            onSend={(id) => { setModal(null); setG((p) => {
              const s2 = structuredClone(p);
              const 報 = [];
              const 果 = 直参に招く(s2, s2.player, id, { 告げる: (t) => 報.push(t) });
              if (!果.ok) { s2.msg = 果.why || "招けなかった。"; return s2; }
              for (const t of 報) s2.chronicle.push({ y: s2.year, m: s2.month, text: t });
              s2.monthEvents = [...(s2.monthEvents || []), ...報];
              s2.msg = 報[0] || "直参に召し出した。";
              城主の札を据える(s2);
              for (const fid of Object.keys(s2.factions)) { 国主を繕う(s2, fid); 旗頭を繕う(s2, fid); }
              return s2;
            }); }} />
        )}

        {/* 天下分け目を挑む（GDD 12.6）。 */}
        {modal === "wakeme" && !battle && (
          <天下分け目の帳 g={g} onClose={() => setModal(null)}
            onSend={(的, 野) => { setModal(null); setG((p) => {
              const s2 = structuredClone(p);
              const w = 天下分け目を起こす(s2, s2.player, 的, { 野 });
              if (!w) { s2.msg = "いまは挑めない。"; return s2; }
              const 文 = `${(s2.factions[的] || {}).name}へ天下分け目を挑んだ。`
                + `兵は${w.待ち}ヶ月のうちに本拠へ集まる。`;
              s2.chronicle.push({ y: s2.year, m: s2.month, text: 文 });
              s2.monthEvents = [...(s2.monthEvents || []), 文];
              s2.msg = 文;
              return s2;
            }); }} />
        )}

        {/* 戦の跡。取る国を決める（負けたときは相手が取る国を見るだけ）。 */}
        {分け目の跡 && !battle && (
          <分け目の沙汰の帳 g={g} 勝={分け目の跡.勝} 負={分け目の跡.負} 果={分け目の跡.果}
            onTake={(城ら) => {
              const 跡 = 分け目の跡; set分け目の跡(null);
              setG((p) => {
                const s2 = structuredClone(p);
                /* 勝ったなら選んだ城、負けたなら相手（AI）の見立てで決まる。 */
                const 選 = 跡.勝 === s2.player ? 城ら : 取る城を見立てる(s2, 跡.勝, 跡.負);
                const 報 = [];
                分け目の沙汰(s2, { 勝: 跡.勝, 負: 跡.負, 城ら: 選,
                  敗走兵: 跡.果 ? 跡.果.敗走兵 : 0, 出した兵: 跡.果 ? 跡.果.出した兵 : 0,
                  出た将ら: 跡.出た将ら || [], 告げる: (t) => 報.push(t) });
                for (const t of 報) s2.chronicle.push({ y: s2.year, m: s2.month, text: t });
                s2.monthEvents = [...(s2.monthEvents || []), ...報];
                s2.msg = 報[0] || "天下分け目は決した。";
                return s2;
              });
            }} />
        )}

        {g.攻めの願い && !battle && (
          <攻めの願い問い g={g} 願={g.攻めの願い}
            onTake={() => setG((prev) => {
              const s = structuredClone(prev);
              const 願 = s.攻めの願い; s.攻めの願い = null;
              許しを与える(s, 願.臣, 願.castleId);
              const 城 = s.castles.find((c) => c.id === 願.castleId);
              const 文 = `${s.factions[願.臣].name}に${城 ? 城.name : ""}攻めを許した。`;
              s.chronicle.push({ y: s.year, m: s.month, text: 文 });
              s.msg = 文;
              return s;
            })}
            onPass={() => setG((prev) => {
              const s = structuredClone(prev);
              const 願 = s.攻めの願い; s.攻めの願い = null;
              const 城 = s.castles.find((c) => c.id === 願.castleId);
              /* 却下は臣下の不満を招く。旗の下にありながら手柄の道を塞がれるのだから、
                 誼が少し薄れるのは道理である。 */
              const rel = s.relations[[s.player, 願.臣].sort().join("|")];
              if (rel) rel.trust = Math.max(0, rel.trust - 4);
              const 文 = `${s.factions[願.臣].name}の${城 ? 城.name : ""}攻めを却下した。`;
              s.chronicle.push({ y: s.year, m: s.month, text: 文 });
              s.msg = 文;
              return s;
            })} />
        )}
        {g.申し入れ && !battle && (
          <DiploOffer g={g} 申={g.申し入れ}
            onTake={() => setG((prev) => {
              const s = structuredClone(prev);
              const 申 = s.申し入れ; s.申し入れ = null;
              const r = 政務.外交を結ぶ(s, 申.fid, s.player, 申.key);
              s.msg = r.ok ? r.文 : (r.why || "その話は流れた");
              if (r.ok) s.monthEvents = [...(s.monthEvents || []), r.文];
              return s;
            })}
            onPass={() => setG((prev) => {
              const s = structuredClone(prev);
              const 申 = s.申し入れ; s.申し入れ = null;
              const k = [s.player, 申.fid].sort().join("|");
              const rel = s.relations[k];
              if (rel) rel.trust = Math.max(0, rel.trust - 6);
              const 文 = `${s.factions[申.fid].name}よりの「${申.key}」を断った。`;
              s.chronicle.push({ y: s.year, m: s.month, text: 文 });
              s.msg = 文;
              return s;
            })} />
        )}
        {g.縁談 && !battle && (
          <MarriageOffer g={g} 談={g.縁談}
            onTake={() => 姫の下知((s) => { const r = 縁談を受ける(s, s.縁談); s.縁談 = null; return r; })}
            onPass={() => 姫の下知((s) => { const r = 縁談を断る(s, s.縁談); s.縁談 = null; return r; })} />
        )}
        {/* 風雲：大名になってからも、子が十五になれば名を自分で決めるか自動で決めるかを問う（hitori/kazoku.js） */}
        {g.風雲 && 風雲の大名か(g) && !g.縁談 && !battle && 元服を待つ子(g).length > 0 && (
          <元服の問い g={g} on決める={(id, 名) => setG((prev) => { const s = structuredClone(prev); 元服させる(s, id, 名); return s; })} />
        )}
        {modal === "hime" && (
          <HimeList g={g} onClose={() => setModal(null)}
            onEnvoy={(hid, fid) => 姫の下知((s) => 使者に立てる(s, hid, fid))}
            onWed={(hid, fid) => 姫の下知((s) => 婚姻を結ぶ(s, hid, fid))}
            onMarry={(hid, gid) => 姫の下知((s) => 家臣に嫁がせる(s, hid, gid))} />
        )}
        {/* 家の方針（GDD 6.4／15.1）。

            動員と預けの目盛りは、長らく上の帯に置いていた。帯を一段に詰めた
            ので、狭い画面では繰らねば届かない。右の指図列から開く帳に移す。 */}
        {modal === "seisaku" && (
          <div className="modal" onClick={() => setModal(null)}>
            <div className="card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: "0 0 4px" }}>家の方針</h3>
              <div className="sub" style={{ marginBottom: 14 }}>
                動員の段は、一万石あたり何人を兵に取るかを決める。重くすれば兵は増えるが、
                田畑が荒れて実入りが落ち、民の心も離れる。
              </div>
              {!政務の日か(g) && <div className="sub" style={{ marginBottom: 10 }}>動員と預けは、月の初めに決められる。</div>}
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <select className="sel" value={pf.mobilization} disabled={!政務の日か(g)}
                onChange={(e) => setG((p) => { const s = structuredClone(p); s.factions[s.player].mobilization = +e.target.value; return s; })}>
                {/* 小身の家には軍役の割増がかかる（GDD 6.4）。段の素の値だけを出していると、
                    田を開いて器が広がっても「動員率が変わっていない」と読めてしまう。
                    当家の城をならした実の率を添える。 */}
                {(() => {
                  const 我 = g.castles.filter((c) => c.faction === g.player);
                  const 石 = 我.reduce((a, c) => a + c.koku, 0);
                  const 実 = (i) => (石 <= 0 ? null
                    : Math.round(我.reduce((a, c) => a + troopCap(c, i, g), 0) / (石 / 10000)));
                  /* 出征の割は家の大きさで変わる（core/rank.js 出征の割）。十万石までの
                      小身は縛らないので、段の素の割ではなく当家の割を出す。 */
                  return MOB_POLICY.map((m, i) => {
                    const v = 実(i);
                    const 割 = 出征の割(g, g.player, i);
                    return (<option key={m.name} value={i}>
                      {`動員：${m.name}（一万石 ${m.per}人${v && v > m.per + 4 ? `／当家は ${v}人` : ""}・${割 >= 0.995 ? "小身ゆえ出征の縛りなし" : `出征は家の兵の${Math.round(割 * 10)}割まで`}）`}
                    </option>);
                  });
                })()}
              </select>
              {/* 預けの目盛り（GDD 6.4）。家全体で一つ。

                  委ねた城が生んだ実入りを、そのまま寄親に預けるのを「並」とする。
                  少なめにすれば余りが本家の蔵に残り、多めにすれば本家が足してやる。
                  金そのものは動かさない――これは「その月に使ってよい額の上限」である。

                  預けた城が一つも無ければ、目盛りを出しても意味がないので隠す。 */}
              {差配を預けた城(g, g.player).length > 0 && (
                <select className="sel" value={pf.預け == null ? 1 : pf.預け} disabled={!政務の日か(g)}
                  onChange={(e) => setG((p) => { const s = structuredClone(p); s.factions[s.player].預け = +e.target.value; return s; })}>
                  {預けの段.map((x, i) => {
                    const 高 = 預け高(g, g.player).reduce((a, v) => a + v.預け, 0);
                    const 並 = Math.round(高 / (預けの段[pf.預け == null ? 1 : pf.預け].率 || 1));
                    return (<option key={x.名} value={i}>
                      {`預け：${x.名}（${差配を預けた城(g, g.player).length}城・月${fmt(Math.round(並 * x.率))}貫）`}
                    </option>);
                  })}
                </select>
              )}
              </div>
              {/* 音（GDD 15.4）。政務・野戦・城攻めで曲が替わる */}
              <div className="sec" style={{ marginTop: 14 }}>音</div>
              <音の欄 />
              <div style={{ textAlign: "right", marginTop: 16 }}>
                <button className="btn" onClick={() => setModal(null)}>閉じる</button>
              </div>
            </div>
          </div>
        )}
        {modal === "goal" && <GoalPanel g={g} onClose={() => setModal(null)} />}
        {openCamp && !battle && <CampaignPanel g={g} camp={openCamp} onAct={campaignAct} />}
        {openSiege && !battle && !openCamp && <SiegePanel g={g} sg={openSiege} onChoose={onSiegeChoice}
          荷の段={十日刻みか(g) ? (c2, a2) => <小荷駄の段 g={g} 軍={a2} 城={c2} onOpen={() => set荷の囲み(c2.id)} /> : null} />}
        {荷の囲み && openSiege && openSiege.castleId === 荷の囲み && !battle && (
          <小荷駄を送る g={g} sg={openSiege} onClose={() => set荷の囲み(null)} onGo={(x) => { set荷の囲み(null);
            setG((p) => { const s = structuredClone(p); 小荷駄を出す(s, { ...x, 家: s.player, 払う: true }); return s; }); }} />
        )}
        {門の帳 && !battle && (
          <GateDeployDialog g={g} castle={門の帳.castle} gates={門の帳.gates}
            寄せ手={g.armies.find((x) => x.id === 門の帳.sg.armyId)}
            onClose={() => { const t = 門の帳; set門の帳(null); startAssault(t.sg, t.gateParty, t.kits); }}
            onGo={(割) => { const t = 門の帳; set門の帳(null); startAssault({ ...t.sg, 割り付け: 割 }, t.gateParty, t.kits); }} />
        )}
        {(g.captives || []).length > 0 && (() => {
          const gen = g.generals.find((x) => x.id === g.captives[0]);
          if (!gen) { setG((p) => { const s = structuredClone(p); s.captives = s.captives.slice(1); return s; }); return null; }
          return <CaptiveDialog g={g} gen={gen} onDone={(how) => setG((p) => {
            const s = structuredClone(p);
            const q = s.generals.find((x) => x.id === gen.id);
            s.captives = (s.captives || []).filter((id) => id !== gen.id);
            if (!q) return s;
            const log = (t) => s.chronicle.push({ y: s.year, m: s.month, text: t });
            if (how === "登用") {
              q.faction = s.player; q.captive = null;
              q.loyal = clamp(45 + Math.random() * 20, 0, 100);
              q.retinue = Math.round(140 + Math.random() * 120);
              log(`${q.name}が降り、${s.factions[s.player].name}に属した。`);
            } else if (how === "逃す") {
              const home = s.castles.find((c) => c.faction === q.captive.from) || s.castles[0];
              q.captive = null; q.at = home.id; q.retinue = Math.round(180 + Math.random() * 120);
              q.loyal = clamp((q.loyal == null ? 60 : q.loyal) + 6, 0, 100);
              log(`${q.name}を放った。${home.name}へ帰った。`);
            } else if (how === "斬首") {
              将を除く(s, q.id);
              log(`${q.name}を斬った。`);
            } else {
              log(`${q.name}を捕虜として留め置いた。`);
            }
            return s;
          })} />;
        })()}
        {g.ransomOffer && (() => {
          const o = g.ransomOffer;
          const gen = g.generals.find((x) => x.id === o.genId);
          if (!gen) { setG((p) => { const s = structuredClone(p); s.ransomOffer = null; return s; }); return null; }
          const from = g.factions[o.from];
          return (
            <div className="modal">
              <div className="card">
                <div className="mn" style={{ fontSize: 18 }}>{from.name}より身代金の申し出</div>
                <div style={{ fontSize: 12.5, color: U.dim, marginTop: 8, lineHeight: 1.9 }}>
                  捕虜の<b>{gen.name}</b>（{o.rank}の器量）を返してほしいという。<br />
                  差し出す身代金は<b>金 {fmt(o.gold)}貫</b>と<b>兵糧 {fmt(o.food)}石</b>。
                </div>
                <div className="g2" style={{ marginTop: 12 }}>
                  <button className="btn dark" onClick={() => setG((p) => {
                    const s = structuredClone(p);
                    const q = s.generals.find((x) => x.id === o.genId);
                    if (q && q.captive) {
                      /* 取り立てが立たぬこともある（相手の家が滅んでいるとき）。
                         payRansom は偽を返すので、そのまま paid.gold を読むと落ちる。
                         古い記録には、滅んだ家からの申し出が残っていることがある。 */
                      const paid = payRansom(s, q);
                      if (!paid) {
                        s.msg = `${(s.factions[o.from] || {}).name || "旧主"}はすでに滅んでいる。身代金の話は流れた。`;
                      } else {
                        const rel = s.relations[relKey(s.player, o.from)];
                        if (rel) rel.trust = clamp(rel.trust + 5, 0, 100);
                        s.chronicle.push({ y: s.year, m: s.month,
                          text: `${s.factions[o.from].name}より身代金を受け、${q.name}を返した（金${fmt(paid.gold)}貫・兵糧${fmt(paid.food)}石）。` });
                      }
                    }
                    s.ransomOffer = null; return s;
                  })}>受ける</button>
                  <button className="btn" onClick={() => setG((p) => {
                    const s = structuredClone(p);
                    const rel = s.relations[relKey(s.player, o.from)];
                    if (rel) rel.trust = clamp(rel.trust - 6, 0, 100);
                    s.chronicle.push({ y: s.year, m: s.month, text: `${s.factions[o.from].name}の身代金の申し出を退けた。` });
                    s.ransomOffer = null; return s;
                  })}>退ける</button>
                </div>
              </div>
            </div>
          );
        })()}
        {g.仕官の願い && !g.ransomOffer && !battle && (() => {
          /* 心を移した捕虜の仕官の願い（GDD 12.4・core/capture.js 仕官を願えるか）。 */
          const o = g.仕官の願い;
          const gen = g.generals.find((x) => x.id === o.genId);
          if (!gen || !gen.captive || gen.captive.by !== g.player) {
            setG((p) => { const s = structuredClone(p); s.仕官の願い = null; return s; });
            return null;
          }
          const 旧 = (g.factions[gen.captive.from] || {}).name;
          const 年 = 囚われた年(gen);
          return (
            <div className="modal">
              <div className="card">
                <div className="mn" style={{ fontSize: 18 }}>{gen.name}より仕官の願い</div>
                <div style={{ fontSize: 12.5, color: U.dim, marginTop: 8, lineHeight: 1.9 }}>
                  捕虜の<b>{gen.name}</b>{旧 ? `（旧${旧}）` : ""}が、当家に仕えたいと願い出ている。<br />
                  統率{gen.lead}・武勇{gen.valor}・知略{gen.wit}・政務{gen.gov}
                  {年 != null && g.year - 年 >= 1 ? `。囚われて${g.year - 年}年になる` : ""}。
                </div>
                <div className="g2" style={{ marginTop: 12 }}>
                  <button className="btn dark" onClick={() => setG((p) => {
                    const q = p.generals.find((x) => x.id === o.genId);
                    const s = q && q.captive && q.captive.ruin
                      ? 政務.settleCaptive(p, o.genId, "登用")
                      : 政務.doCaptive(p, o.genId, "登用");
                    s.仕官の願い = null;
                    const r = s.generals.find((x) => x.id === o.genId);
                    if (r && !r.captive) s.msg = `${r.name}を召し抱えた。`;
                    return s;
                  })}>召し抱える</button>
                  <button className="btn" onClick={() => setG((p) => {
                    const s = structuredClone(p);
                    const q = s.generals.find((x) => x.id === o.genId);
                    if (q && q.captive) q.captive = { ...q.captive, 断った: { y: s.year, m: s.month } };
                    s.chronicle.push({ y: s.year, m: s.month, text: `${gen.name}の仕官の願いを退けた。` });
                    s.仕官の願い = null; return s;
                  })}>断る（捕虜のまま）</button>
                </div>
              </div>
            </div>
          );
        })()}
        {/* --------------------------------- 盟友からの援軍の要請（GDD 7.4）

            同盟・従属の相手からは「頼み」であり、応じるか否かも、誰をどれだけ
            出すかもこちらが決める。臣従している相手からは「下知」であって、
            断る筋はなく、誰を出すかも向こうが決める。 */}
        {/* 一国を平定したときの知らせ（GDD 12.5）。
            最後の城を取ったその時に、はっきり告げる。 */}
        {g.国平定 && !battle && (() => {
          const k = g.国平定;
          const 城 = g.castles.find((x) => x.id === k.castleId);
          const 国の城 = g.castles.filter((x) => x.kuni === k.kuni);
          const 石 = 国の城.reduce((a, x) => a + x.koku, 0);
          const 全国 = provincesHeld(g, g.player) || [];
          return (
            <div className="modal">
              <div className="card" style={{ maxWidth: 440, textAlign: "center" }}>
                <div style={{ fontSize: 12, color: U.dim, letterSpacing: ".3em" }}>一国平定</div>
                <div className="mn" style={{ fontSize: 32, margin: "10px 0 4px" }}>{k.kuni}</div>
                <div style={{ fontSize: 12.5, color: U.dim, lineHeight: 1.9 }}>
                  {城 ? `${城.name}を落とし、` : ""}{k.kuni}の{k.城数}城をことごとく手中にしました。<br />
                  <span className="num">石高 {fmt(石)}石</span>
                </div>
                <div style={{ margin: "14px 0", padding: "10px 12px", background: "rgba(74,110,138,0.08)",
                  borderLeft: "3px solid #4A6E8A", fontSize: 12, lineHeight: 1.95, textAlign: "left" }}>
                  国がまとまれば、民は落ち着きます（民忠の落ち着く先が上がります）。<br />
                  <b>検地</b>が行えるようになり、石高を改められます。<br />
                  {GOKINAI.includes(k.kuni) ? "五畿の一国です。すべて押さえれば朝廷より官位を賜ります。" : ""}
                </div>
                <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 12 }}>
                  平定した国：{全国.length}国（{全国.slice(0, 8).join("・")}{全国.length > 8 ? "ほか" : ""}）
                </div>
                <button className="btn dark" style={{ width: "100%" }}
                  onClick={() => setG((p2) => ({ ...p2, 国平定: null }))}>了</button>
              </div>
            </div>
          );
        })()}
        {g.救援の問い && !battle && (() => {
          /* 援軍に出した先の城が、自家の城になってしまった記録（前の版の誤り）。元の家へ返すかを、一度だけ伺う
             （govern/kaesu.js） */
          const 件 = g.救援の問い;
          const 城 = g.castles.find((x) => x.id === 件.城);
          const 名 = (fid) => (g.factions[fid] || {}).name || "";
          if (!城) return null;
          const 移る先 = 近い自家の城(g, 城);
          const 答える = (返す) => setG((prev) => {
            const s2 = structuredClone(prev);
            const r = 返す ? 城を返す(s2, s2.救援の問い) : null;
            if (返す && !r.ok) s2.msg = "城を返せなかった。";
            return 取り違えに答えた(s2);
          });
          return (
            <div className="modal">
              <div className="card" style={{ maxWidth: 480 }}>
                <div className="mn" style={{ fontSize: 20 }}>{城.name}を{名(件.家)}へ返しますか</div>
                <div style={{ fontSize: 12.5, lineHeight: 1.95, marginTop: 8 }}>
                  この記録では、{件.y}年{件.m}月に{件.間柄.state}の{名(件.家)}を救うために出した援軍が、先に
                  {城.name}を落としていた{名(件.敵)}から城を取った形になっています
                  {件.滅 ? `。${名(件.家)}は滅んだままです` : ""}。前の版の誤りです。
                </div>
                <div style={{ margin: "12px 0", padding: "9px 11px", background: "rgba(74,110,138,0.10)",
                  borderLeft: "3px solid #4A6E8A", fontSize: 12, lineHeight: 1.9 }}>
                  返すと、次のようになります。<br />
                  ・{城.name}は{名(件.家)}の城に戻り、{件.間柄.state}の間柄に戻ります<br />
                  {件.者.length ? <>・{件.者.join("・")}が{名(件.家)}へ戻ります<br /></> : null}
                  ・城にいる当家の将は{移る先 ? 移る先.name : "近い城"}へ移ります<br />
                  ・城の兵は、始めの人数に戻ります。多いぶんは{移る先 ? 移る先.name : "近い城"}へ移ります<br />
                  ・この城へ向かっている{名(件.敵)}の軍は引き返します
                </div>
                <div style={{ fontSize: 11.5, color: U.dim, margin: "0 0 10px", lineHeight: 1.8 }}>
                  お尋ねするのは一度だけです。このままにすれば、{城.name}は当家の城のままです。
                </div>
                <div style={{ display: "flex", gap: 9 }}>
                  <button className="btn" style={{ flex: 1 }} onClick={() => 答える(false)}>このままにする</button>
                  <button className="btn dark" style={{ flex: 1 }} onClick={() => 答える(true)}>{名(件.家)}へ返す</button>
                </div>
              </div>
            </div>
          );
        })()}
        {g.aidCall && !g.救援の問い && !battle && (() => {
          const ac = g.aidCall;
          const 的 = g.castles.find((x) => x.id === ac.castleId);
          const f = g.factions[ac.faction];
          if (!的 || !f || 的.faction !== ac.faction) return null;       // 上の 使者を見直す が取り下げる
          const 閉 = (s2) => { s2.aidCall = null; 次の使者(s2); return s2; };
          /* 寄せてくる軍の兵の数と、着くまでの月。敵と同じ月に着く援軍を出せるかを、ここで量れるようにする */
          const 迫る = 寄せる軍ら(g, 的).map((x) => (十日刻みか(g)
            ? `${(g.factions[x.faction] || {}).name}の軍${敵の兵が分かるか(g, x) ? `${fmt(x.men)}人` : "・兵の数は分からない"}・${支度中か(x) ? "支度中で、早ければ" : ""}${先の日付(g, 着くまでの刻み(g, x))}に着く`
            : `${(g.factions[x.faction] || {}).name}の軍${fmt(x.men)}人・約${Math.max(1, marchMonthsOf(x.path || []) || 1)}ヶ月で着く`));
          const 寄せ手の文 = 迫る.length ? 迫る.join("／") : (ac.寄せ手 || []).map((x) => (g.factions[x] || {}).name).join("・");
          if (ac.下知) {
            // 下知。向こうが将と兵を決める。こちらは受けるだけ。
            const 出す = () => setG((prev) => {
              const s2 = structuredClone(prev);
              const plan = 臣従の供出(s2, ac.castleId);
              const t = plan.下知.length ? sendAidState(s2, ac.castleId, plan) : s2;
              if (!plan.下知.length) t.msg = `${f.name}の下知に応じたが、出せる兵がなかった。`;
              return 閉(t);
            });
            return (
              <div className="modal">
                <div className="card" style={{ maxWidth: 460 }}>
                  <div className="mn" style={{ fontSize: 20 }}>{f.name}よりの下知</div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.95, marginTop: 8 }}>
                    <b>{的.name}</b>が{ac.囲まれ ? "囲まれている" : "攻められようとしている"}
                    {寄せ手の文 ? `（${寄せ手の文}）` : ""}。
                    ただちに援軍を差し向けよ、との下知です。<br />
                    <span style={{ color: U.dim }}>
                      こちらは{f.name}に<b>臣従</b>しています。断る筋はなく、
                      誰をどれだけ出すかも{f.name}が決めます。
                    </span>
                  </div>
                  <div style={{ margin: "12px 0", padding: "9px 11px", background: "rgba(74,110,138,0.10)",
                    borderLeft: "3px solid #4A6E8A", fontSize: 12, lineHeight: 1.9 }}>
                    最寄りの城から、守備を残せるだけの兵を出します。
                  </div>
                  <button className="btn dark" style={{ width: "100%" }} onClick={出す}>下知を承る</button>
                </div>
              </div>
            );
          }
          // 頼み。応じるか否かも、誰をどれだけ出すかもこちらが決める。
          return (
            <div className="modal">
              <div className="card" style={{ maxWidth: 470 }}>
                <div className="mn" style={{ fontSize: 20 }}>{f.name}よりの援軍の求め</div>
                <div style={{ fontSize: 12.5, lineHeight: 1.95, marginTop: 8 }}>
                  <b>{的.name}</b>が{ac.囲まれ ? "囲まれています" : "攻められようとしています"}
                  {寄せ手の文 ? `（${寄せ手の文}）` : ""}。
                  {ac.state}の誼をもって、援軍を求めてきました。
                </div>
                <div style={{ fontSize: 11.5, color: U.dim, margin: "10px 0", lineHeight: 1.8 }}>
                  応じれば信用が増します。断れば減ります。<br />
                  放っておけばこの家は削られ、やがて隣に強い敵が立ちます。
                </div>
                <div style={{ display: "flex", gap: 9 }}>
                  <button className="btn" style={{ flex: 1 }} onClick={() => setG((prev) => {
                    const s2 = structuredClone(prev);
                    const rel = s2.relations[relKey(s2.player, ac.faction)];
                    if (rel) rel.trust = clamp(rel.trust - 10, 0, 100);
                    s2.chronicle.push({ y: s2.year, m: s2.month,
                      text: `${f.name}の援軍の求めを断った。` });
                    return 閉(s2);
                  })}>断る</button>
                  <button className="btn dark" style={{ flex: 1 }}
                    onClick={() => { setG((p2) => ({ ...p2, aidCall: null })); setCallAid(ac.castleId); }}>
                    誰を出すか決める
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        {callAid && (
          <ReinforceDialog g={g} target={callAid}
            title={`援軍を呼ぶ　${(g.castles.find((x) => x.id === callAid) || {}).name || ""}`}
            note={g.sieges.some((sg) => sg.castleId === callAid)
              ? "この城は囲まれています。着いた援軍は、囲みを解くための野戦に向かいます。"
              : `敵が向かっています。敵と同じ${十日刻みか(g) ? "日" : "月"}に着けば、城下の野戦で迎え撃ちます`
                + "（城方も門を開いて加われます）。先に着けば城の下に陣を張って待ち、遅れて城が囲まれていれば、囲みを解く野戦になります。"}
            onClose={() => { setCallAid(null); setG((p) => 次の使者(structuredClone(p))); }}
            onGo={(plan) => { const 先 = callAid; setCallAid(null);
              setG((p) => 次の使者(sendAidState(structuredClone(p), 先, plan))); }} />
        )}
        {sally && (() => {
          const 軍 = g.armies.find((x) => x.id === sally.armyId);
          const 城 = g.castles.find((x) => x.id === sally.castleId);
          const 寄手 = g.armies.find((x) => x.id === sally.foeId);
          if (!軍 || !城 || !寄手) { setSally(null); return null; }
          const 始める = (出撃) => {
            setSally(null);
            // 囲みを解く後詰なら「囲み」、着いたばかりの敵を迎え撃つなら「城下」
            startBattle(軍, { ...城, name: `${城.name}${sally.城下 ? "城下" : "の囲み"}` }, null, undefined, 寄手,
              出撃 ? { id: `sally-${城.id}`, castleId: 城.id, faction: 城.faction,
                gens: 出撃.gens, local: 出撃.local, localTrain: 城.localTrain, rost: null } : null);
          };
          return <SallyDialog g={g} castleId={sally.castleId} foeId={sally.foeId} 城下={!!sally.城下}
            onClose={() => 始める(null)} onGo={始める} />;
        })()}
        {/* 街道の実際の戦場を取り寄せて、盤を組むまでのあいだ。済めば、控えた合戦がそのまま始まる */}
        {場の支度 && !battle && (
          <div className="modal">
            <div className="card" style={{ maxWidth: 340, textAlign: "center" }}>
              <div className="mn" style={{ fontSize: 17 }}>戦場を支度しています</div>
              <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.7, marginTop: 8 }}>{場の支度.startsWith("s_") ? "城のまわりの土地の形から、戦場を起こしています。" : "街道の土地の形から、戦場を起こしています。"}</div>
            </div>
          </div>
        )}
        {raid && (() => {
          const r = raid.plan;
          const atkIsPlayer = raid.army.faction === g.player;
          const pct = Math.round(r.p * 100);
          const wx = r.weather === "雨" ? "雨が降っている" : r.weather === "雪" ? "雪が舞っている"
            : r.weather === "曇" ? "空は曇っている" : "空は晴れている";
          const tr = r.terr === "hill" ? "山がちの地" : "森の多い地";
          return (
            <div className="modal">
              <div className="card">
                <div className="mn" style={{ fontSize: 20 }}>{raid.dest.name}{raid.dest.行き合い ? "" : "下"}・軍議</div>
                <div style={{ fontSize: 13, color: U.dim, margin: "10px 0", lineHeight: 1.9 }}>
                  味方 <b style={{ color: U.text }}>{fmt(r.myMen)}人</b>　対　
                  敵 <b style={{ color: U.text }}>{fmt(r.foeMen)}人</b>
                  （{(r.ratio * 10).toFixed(1)}割の兵）<br />
                  {wx}。{tr}である。
                </div>
                <div style={{ borderLeft: `3px solid ${U.line}`, paddingLeft: 12, margin: "12px 0", lineHeight: 1.9, fontSize: 14 }}>
                  <b>{r.head.name}</b>（{r.head.age}歳・知略{r.head.wit}・統率{r.head.lead}）が申し出ております。<br />
                  <span style={{ color: U.dim }}>
                    「正面から当たっては勝ち目がござらぬ。
                    {r.target ? `${r.target.name}の本陣を衝きまする。` : "敵の本陣を衝きまする。"}」
                  </span>
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.9 }}>
                  成算は<b style={{ color: pct >= 30 ? "#3E7A3A" : pct >= 15 ? "#C89A3A" : "#B0483C", fontSize: 17 }}>およそ{pct}％</b>。<br />
                  <span style={{ color: U.dim, fontSize: 12.5 }}>
                    当たれば敵の総大将を討ち、敵軍は崩れた形で合戦が始まる。<br />
                    外せば伏勢が露見し、味方の士気が落ちたまま戦うことになる。
                  </span>
                </div>
                <div className="g2" style={{ marginTop: 16 }}>
                  <button className="btn dark" onClick={() => {
                    const hit = Math.random() < r.p;
                    const { army, dest, camp, foe, sally } = raid;
                    setRaid(null);
                    if (hit && r.target) {
                      setG((p2) => {
                        const s2 = structuredClone(p2);
                        const t2 = s2.generals.find((x) => x.id === r.target.id);
                        if (t2) {
                          s2.generals = s2.generals.filter((x) => x.id !== t2.id);
                          if (t2.lord) {
                            const nx = s2.generals.filter((x) => x.faction === t2.faction && !x.captive)
                              .sort((a, z) => z.lead - a.lead)[0];
                            if (nx) nx.lord = true;
                          }
                          s2.chronicle.push({ y: s2.year, m: s2.month,
                            text: `${r.head.name}が${dest.name}の本陣を衝き、${t2.name}を討ち取った。` });
                        }
                        return s2;
                      });
                    }
                    startBattle(army, dest, camp, { done: true, hit, head: r.head, target: r.target, atkIsPlayer }, foe, sally);
                  }}>本陣を衝く</button>
                  <button className="btn" onClick={() => {
                    const { army, dest, camp, foe, sally } = raid;
                    setRaid(null);
                    startBattle(army, dest, camp, null, foe, sally);
                  }}>正面から当たる</button>
                </div>
                {!raid.foe && 城に籠れる戦か(raid.army.id, raid.dest.id) && (
                  <button className="btn" style={{ width: "100%", marginTop: 8 }}
                    onClick={() => 城に籠る手(raid.army.id, raid.dest.id)}>打って出ずに、城に籠る</button>
                )}
              </div>
            </div>
          );
        })()}
        {g.warSettle && (() => {
          const ws = g.warSettle;
          /* 列の先頭から順に問う。ただし、もう盤にいない者は飛ばす。
             討死した者や、別のところで始末のついた者が先頭に残っていると、
             かつては「すべて片づいた」と見なして問いそのものを閉じてしまい、
             残る家臣の身の振り方を問えなくなっていた。 */
          const 残り = ws.queue.filter((id) => g.generals.some((x) => x.id === id));
          const gen = g.generals.find((x) => x.id === 残り[0]);
          const lord = ws.lordId ? g.generals.find((x) => x.id === ws.lordId) : null;
          const fname = (g.factions[ws.faction] || {}).name || "";
          if (gen && 残り.length !== ws.queue.length) {
            // 欠けた者を落として組み直す。次の描き直しで先頭から問う。
            setG((p2) => ({ ...p2, warSettle: { ...p2.warSettle, queue: 残り } }));
            return null;
          }
          if (!gen) {
            // すべて片づいた。滅亡を知らせて政務へ戻る。
            setG((p2) => {
              const s2 = structuredClone(p2);
              s2.warSettle = null;
              s2.chronicle.push({ y: s2.year, m: s2.month, text: `${fname}は最後の城を失い、滅亡した。` });
              s2.monthEvents = [...(s2.monthEvents || []), `${fname}を滅ぼした。`];
              s2.msg = `${fname}は滅亡した。`;
              return s2;
            });
            return null;
          }
          const isLord = gen.id === ws.lordId;
          const rec = isLord
            ? { ok: false, why: `${fname}を背負った当主。降って人に仕える身ではない` }
            : canRecruit(gen, lord);
          const nextOne = (s2) => {
            s2.warSettle = { ...s2.warSettle, queue: s2.warSettle.queue.slice(1) };
            if (!s2.warSettle.queue.length) {
              s2.warSettle = null;
              s2.chronicle.push({ y: s2.year, m: s2.month, text: `${fname}は最後の城を失い、滅亡した。` });
              s2.monthEvents = [...(s2.monthEvents || []), `${fname}を滅ぼした。`];
              s2.msg = `${fname}は滅亡した。`;
            }
          };
          const act2 = (kind) => setG((p2) => {
            const s2 = structuredClone(p2);
            const g2 = s2.generals.find((x) => x.id === gen.id);
            if (!g2) { nextOne(s2); return s2; }
            if (kind === "斬") {
              s2.generals = s2.generals.filter((x) => x.id !== g2.id);
              s2.chronicle.push({ y: s2.year, m: s2.month, text: `${g2.name}は斬られた。` });
            } else if (kind === "捕") {
              takeAsPrisoner(s2, g2, ws.winner, ws.castleId);
              s2.chronicle.push({ y: s2.year, m: s2.month, text: `${g2.name}は捕らわれ、${(s2.castles.find((c2) => c2.id === ws.castleId) || {}).name}に留め置かれた。` });
            } else {
              g2.faction = ws.winner; g2.lord = false; g2.captive = null;
              g2.loyal = loyaltyAfterRecruit(g2); g2.at = ws.castleId;
              s2.chronicle.push({ y: s2.year, m: s2.month, text: `${g2.name}は${s2.factions[ws.winner].name}に仕えた（忠誠${忠誠(g2)}）。` });
            }
            nextOne(s2);
            return s2;
          });
          return (
            <div className="modal">
              <div className="card">
                <div className="mn" style={{ fontSize: 20 }}>{fname}、滅亡</div>
                <div style={{ fontSize: 12, color: U.dim, margin: "6px 0 12px" }}>
                  残る{ws.queue.length}名の身の振り方を定めます。
                </div>
                <div style={{ borderLeft: `3px solid ${isLord ? "#C8A44A" : U.line}`, paddingLeft: 12, marginBottom: 12, lineHeight: 1.9 }}>
                  <b style={{ fontSize: 16 }}>{gen.name}</b>
                  {isLord && <span style={{ color: "#C8A44A", fontSize: 12, marginLeft: 6 }}>【旧当主】</span>}
                  <br />
                  <span className="num" style={{ fontSize: 12, color: U.dim }}>
                    {gen.age}歳／統{gen.lead}・武{gen.valor}・知{gen.wit}・政{gen.gov}
                    {isLord ? `／${fname}当主` : `／旧主への忠誠 ${忠誠(gen)}`}
                  </span>
                  {!rec.ok && rec.why && (
                    <div style={{ fontSize: 12, color: "#B0483C", marginTop: 6 }}>{rec.why}。</div>
                  )}
                  {rec.ok && (
                    <div style={{ fontSize: 12, color: "#3E7A3A", marginTop: 6 }}>
                      召し抱えれば、忠誠{loyaltyAfterRecruit(gen)}にて仕えましょう。
                    </div>
                  )}
                </div>
                {rec.ok && (
                  <button className="btn dark" style={{ width: "100%", marginBottom: 6 }} onClick={() => act2("登")}>召し抱える</button>
                )}
                <div className="g2">
                  <button className="btn" onClick={() => act2("捕")}>捕虜とする</button>
                  <button className="btn" onClick={() => act2("斬")}>斬る</button>
                </div>
                <div style={{ fontSize: 11, color: U.dim, marginTop: 10, lineHeight: 1.7 }}>
                  捕虜とすれば、城の「戦後の始末」で扶持を与え、心を開かせて召し抱える道が開けます。
                </div>
              </div>
            </div>
          );
        })()}
        {g.succession && (() => {
          const su = g.succession;
          const cands = heirCandidates(g, su.dead);
          if (!cands.length) {
            setG((p2) => { const s2 = structuredClone(p2);
              s2.chronicle.push({ y: s2.year, m: s2.month, text: `${su.dead.name}が${su.cause}。跡を継ぐ者なく、家は絶えた。` });
              s2.succession = null; return s2; });
            return null;
          }
          return (
            <div className="modal">
              <div className="card">
                <div className="mn" style={{ fontSize: 20 }}>{su.dead.name}、{su.cause}</div>
                <div style={{ fontSize: 12.5, color: U.dim, margin: "8px 0 12px", lineHeight: 1.8 }}>
                  跡目を定めねばならぬ。<br />
                  <span style={{ fontSize: 11.5 }}>
                    血筋の者が継げば家中は落ち着く。他家の出であれば忠誠が大きく下がり、
                    幼年であればさらに侮られる。
                  </span>
                </div>
                {cands.map(({ gen, blood }) => (
                  <button key={gen.id} className="btn"
                    style={{ width: "100%", textAlign: "left", marginBottom: 6, padding: "9px 12px" }}
                    onClick={() => setG((p2) => {
                      const s2 = structuredClone(p2);
                      const d2 = s2.generals.find((x) => x.id === su.dead.id);
                      succeed(s2, d2 || su.dead, su.cause, gen.id, false);
                      s2.generals = s2.generals.filter((x) => x.id !== su.dead.id);
                      s2.succession = null;
                      return s2;
                    })}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span className="mn" style={{ fontSize: 15 }}>
                        {gen.name}
                        <span style={{ fontSize: 11, color: blood ? "#3E7A3A" : "#B0483C", marginLeft: 8 }}>
                          {blood ? "血筋" : "他家の出"}{gen.age < 16 ? "・幼年" : ""}
                        </span>
                      </span>
                      <span className="num" style={{ fontSize: 11.5, color: U.dim }}>
                        {gen.age}歳／統{gen.lead}・武{gen.valor}・知{gen.wit}・政{gen.gov}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
        {/* 家督を継いだ者の方面を、誰に継がせるか（GDD 6.4）。

            旗頭だった者が家督を継げば、その役はその場で解ける。当主のいる国に
            旗頭は置かぬ決めだから、受け持ちは宙に浮く。誰に継がせるかは家の
            大事であるから、盤が決めずに大名へ問う。候補は、もとの寄騎のうち
            宿老の身分を備えた者である。 */}
        {g.旗頭継ぎ待ち && (() => {
          const 待 = g.旗頭継ぎ待ち;
          const 候 = (待.候補 || []).map((x) => ({ ...x, gen: g.generals.find((q) => q.id === x.id) }))
            .filter((x) => x.gen && !x.gen.captive);
          if (!候.length) {
            setG((p2) => { const s2 = structuredClone(p2); s2.旗頭継ぎ待ち = null; return s2; });
            return null;
          }
          const 決める = (id) => setG((p2) => {
            const s2 = structuredClone(p2);
            const w = s2.旗頭継ぎ待ち;
            s2.旗頭継ぎ待ち = null;
            if (!w) return s2;
            if (!id) {
              for (const q of w.寄騎 || []) {
                const x = s2.generals.find((y) => y.id === q); if (x) x.寄親 = null;
              }
              /* 誰にも継がせぬと決めたなら、その方面の軍も旗を外す。
                 外さねば、もう旗頭でない者の名のまま在陣し続ける。 */
              const 軍 = 方面の軍を移す(s2, w.先, null);
              s2.chronicle.push({ y: s2.year, m: s2.month,
                text: `${w.先の名}は家督を継ぎ、旗頭の役を離れた。${w.国 || ""}方面は大名が自ら差配する。`
                  + (軍 ? `在陣していた${軍}軍は大名の手に移った。` : "") });
              s2.msg = `${w.国 || ""}方面は大名が自ら差配する。`;
              return s2;
            }
            const r = 旗頭を継がせる(s2, w.faction, id, w.寄騎, w.先);
            if (!r.継者) { s2.msg = r.why || "方面を継がせられなかった。"; return s2; }
            s2.chronicle.push({ y: s2.year, m: s2.month,
              text: `${w.先の名}は家督を継ぎ、${w.国 || ""}方面の旗頭を${r.継者.name}に譲った`
                + `（寄騎${r.寄騎}名を引き継ぐ`
                + (r.軍 ? `。在陣の${r.軍}軍も手に移る` : "") + `）。` });
            s2.msg = `${r.継者.name}が${r.継の国}の旗頭となり、${w.国 || ""}方面を継いだ（寄騎${r.寄騎}名`
              + (r.軍 ? `・在陣${r.軍}軍` : "") + `）。`;
            return s2;
          });
          return (
            <div className="modal">
              <div className="card">
                <div className="mn" style={{ fontSize: 20 }}>{待.国 || ""}方面の旗頭を定める</div>
                <div style={{ fontSize: 12.5, color: U.dim, margin: "8px 0 12px", lineHeight: 1.8 }}>
                  {待.先の名}が家督を継ぎ、旗頭の役を離れた。<br />
                  <span style={{ fontSize: 11.5 }}>
                    当主のいる国に旗頭は置かぬ。もとの寄騎のうち宿老の身分を備えた者から、
                    方面を継ぐ者を選べ。「引き継ぐ」は、その者が寄騎に取れる数である。
                  </span>
                </div>
                {候.map(({ gen, 国, 取れる }) => (
                  <button key={gen.id} className="btn"
                    style={{ width: "100%", textAlign: "left", marginBottom: 6, padding: "9px 12px" }}
                    onClick={() => 決める(gen.id)}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span className="mn" style={{ fontSize: 15 }}>
                        {gen.name}
                        <span style={{ fontSize: 11, color: U.dim, marginLeft: 8 }}>{国}</span>
                      </span>
                      <span className="num" style={{ fontSize: 11.5, color: U.dim }}>
                        {rankName(gen, g)}／{Math.round(stipendOf(g, gen) / 1000)}千石
                        ・統{gen.lead}・政{gen.gov}・知{gen.wit}
                        ・寄騎{取れる}名を引き継ぐ
                      </span>
                    </div>
                  </button>
                ))}
                <button className="btn" style={{ width: "100%", marginTop: 4, padding: "9px 12px" }}
                  onClick={() => 決める(null)}>
                  <span style={{ fontSize: 13 }}>誰にも継がせぬ（大名が自ら差配する）</span>
                </button>
              </div>
            </div>
          );
        })()}
        {/* 落とした城を誰に委ねるか（GDD 6.4）。
            落城のたびに一つずつ問う。空けたまま進むこともできる。 */}
        {(g.委ねる待ち || []).length > 0 && (() => {
          const 待ち = g.委ねる待ち[0];
          const 済 = (差配) => setG((p) => {
            const s = structuredClone(p);
            if (差配) 城を委ねる(s, 待ち.castleId, 待ち.armyId, 差配);
            s.委ねる待ち = (s.委ねる待ち || []).filter((x) => x.castleId !== 待ち.castleId);
            const c = s.castles.find((x) => x.id === 待ち.castleId);
            const 主 = 差配 && 差配.城主 && s.generals.find((x) => x.id === 差配.城主);
            /* 旗頭が落とした城は、その旗頭の寄騎とすることができる（GDD 6.4）。
               寄騎とすれば、以後その城の政務は旗頭が差配する。 */
            let 寄せた = null;
            if (主 && 差配.寄親) {
              const r = 寄騎に取る(s, 差配.寄親, 主.id);
              if (r.ok) 寄せた = s.generals.find((x) => x.id === 差配.寄親);
            }
            if (c) {
              s.chronicle.push({ y: s.year, m: s.month,
                text: 主
                  ? `${c.name}を${主.name}に委ねた${寄せた ? `（${寄せた.name}の寄騎とする）` : "（大名の直轄）"}。`
                  : `${c.name}には城主を置かず、軍は在陣のまま進む。` });
            }
            /* 据えた郡代を、委ねた一行のあとに記す（郡の導入の段階二）。 */
            for (const [郡id, gid] of Object.entries((差配 && 差配.郡代) || {})) {
              if ((s.郡代 || {})[郡id] !== gid) continue;           // 据えられなかった
              const x = s.generals.find((y) => y.id === gid), 郡 = 郡を引く(郡id);
              if (x && 郡) s.chronicle.push({ y: s.year, m: s.month, text: `${x.name}を${郡.名}の郡代に任じた。` });
            }
            return s;
          });
          return <城を委ねる問い g={g} 待ち={待ち} onDone={済} onSkip={() => 済(null)} />;
        })()}
        {g.promo && <PromotionDialog promo={g.promo} onDone={(name) => setG((p) => {
          const s = structuredClone(p);
          /* 名が定まれば、その者は家中に加わる。これまでは記録に一行残るだけで、
             どこにも仕えぬままであった。取り立てとは、人が増えることである。 */
          const 新 = 取り立てる(s, s.promo, name);
          const 城 = 新 && s.castles.find((c) => c.id === 新.at);
          s.chronicle.push({ y: s.year, m: s.month, text: `${s.promo.oldName}、戦功により正式な武将に列し、${s.promo.lordName}より偏諱を賜って${name}と名乗る。${城 ? `（${城.name}）` : ""}` });
          s.promo = null; return s;
        })} />}
      </div>
    </div>
  );
}

