import { ambushChance } from "../core/ambush.js";
import { 城を押す比, 強攻に出るか, 強攻の見込み, 囲みの食い, 攻めに積む糧, 蔵の限り } from "../core/kakomi.js";
import { 売値 } from "../data/market.js";
import { 自立に入る城, 自立する } from "../core/jiritsu.js";
import { 城の上がり, 大身の割, 蔵の目減り } from "../core/keizai.js";
import { 城の年貢の割, 郡代を整える, 郡代を任ずる差配 } from "../core/gun.js";
import { ransomCost, takeAsPrisoner, 仕官を願えるか, 他家が召し抱える, 囚われた年 } from "../core/capture.js";
import { 姫を整える, 姫の年送り, 姫の居場所, 使者の帰り, 姫の采配 } from "../core/hime.js";
import { 鉄甲船の普請, 鉄甲船を造れるか } from "../core/naval.js";
import { 出城を築けるか, 出城の普請 } from "../core/demaru.js";
import { 橋の普請を見る } from "../core/hashi.js";
import { 付城を築けるか, 付城の普請, 付城の手間, 付城の締め, 付城の限り } from "../core/tsukejiro.js";
import { 鉄甲 } from "../data/ships.js";
import { COMING_OF_AGE, bearChild, emergeGenerals, hasHouse, houseName, inheritHouse, isMainClan, is架空, lifeSpan, needsGuardian, ruinedHouse, succeed, 一族の格, 一族の枠, 子の数の限り, 生まれる目, 架空の上限, 親の } from "../core/house.js";
import { resolveSeaBattle, seaInterception, 寄せる道 } from "../core/naval.js";
/* 水軍衆の誘いと合力（第三試作版。govern/suigun.js） */
import { 使者を留める, 海に阻まれる, 海戦の沙汰, 水軍衆の月, 水軍衆の采配 } from "./suigun.js";
import { findPath, marchMonths, marchMonthsOf, nodeById, roadBetween, 蝦夷の重み, 道のりの尺 } from "../core/paths.js";
/* 時の刻み（キャンペーンは十日ごと、風雲モードは月ごと。core/toki.js） */
import { いまの旬, 先の日付, 刻みの目, 刻みの足, 十日刻みか, 囲みを進める, 囲みの刻み, 囲みの長さ, 強攻を記す, 支度の刻み, 支度を付ける,
  支度中か, 月の刻み, 月の旬数, 着くまでの刻み, 考える旬, 通し刻み, 道の刻み } from "../core/toki.js";
import { courtRank, 旗の下の城数, 天下人の直轄, 天下人の版図, holdsProvince, kenchiCost, kenchiDone, provinceGrip, provincesHeld, runKenchi } from "../core/province.js";
import { fiefWanted, loyaltyDrift, minGarrison, stipendOf, troopCap , 軍役の器, 出征の余地, 国主を繕う, 寄騎を繕う, 旗頭を繕う, 旗頭の受け持ち, 旗頭の的家, 家の尺を改める } from "../core/rank.js";
import { newRoster, rosterSync, rosterTake, 軍の損を分ける } from "../core/roster.js";
import { atPeace, lv, relKey, relOf, specialBonus, 盟約の相手, 主を探す, 二重の城主を解く, 城主の札を据える, 城の名を改める, 武将の名を改める, 風雲の主の城か, 風雲の主の軍か, 風雲の主の籠る城か, 風雲で守られるか } from "../core/state.js";
import { clamp, fmt, monthsBetween } from "../core/util.js";
import { PLOTS } from "../data/diplo.js";
import { FATED, NEWCOMERS, PARENT } from "../data/newcomers.js";
import { GOKINAI } from "../data/provinces.js";
import { MOB_POLICY, ROAD_SPEED } from "../data/roads.js";
import { reviewAim } from "./ai.js";
import { 外交の采配, 調略の采配, 特殊勢力の采配, 旗頭の調略 } from "./aiDiplo.js";
import { checkUnified } from "./unify.js";
import { 囲みの加勢ら, 急報の文, 援軍の求めを立てる, 援けの要る城か, 敵の兵が分かるか } from "../core/engun.js";
import { 支度を解いて守る, 囲みに加わる, 後続を引き揚げる, 攻めを控えるか, 集結を待つか, 側の名, 道を検め直す, resolveClash, restoreStrays, sackCastle, withdrawArmy, 将の無い軍を解く, 盤の乱れを繕う, 城なき家を片づける, 城に合流する, 軍を解く, 将を除く, 旗頭の陣を払う } from "./war.js";
/* 道の上の軍と、支度中の軍への下知（キャンペーン。govern/gunrei.js） */
import { 帰り先を検める, 帰陣させる } from "./gunrei.js";
import { 旗の下を狙う戦役を落とす } from "../core/state.js";
import { houseAlive } from "../core/state.js";
import { 忠誠 } from "../core/rank.js";
import { isVassal, underMyBanner, 援けに着く, 本拠を追う, 奪われた本領を繕う, 旗の下を検め直す, 軍の道, 同じ旗の下 } from "../core/state.js";
import { 一足, 行き合いを拾う, 行き合う軍ら } from "../core/ikiai.js";
import { 攻めの腰, 出せる軍の数, 気風, 治めの腰 } from "../core/kiryou.js";
import { 城攻めの比, 野で当たる比, 連戦の余り } from "../core/shussei.js";
import { 惣無事令を発する, 応諾を決める, 問われる家, 朝敵か, 朝敵を検め直す, 問い直しの間 } from "../core/sobuji.js";
import { 済んだ号令を片づける } from "../core/gourei.js";
import { 分け目を進める, 挑める見込み } from "../core/wakeme.js";
import { 天下分け目の采配, 盤を開かずに裁く } from "./aiWakeme.js";
/* 風雲モード（一人の侍の立身）：上司が関わる城攻めと、街道での行き合いは盤で戦う（hitori/fuun.js）。風雲でない盤には何もしない */
import { 風雲の城攻めか, 風雲の戦か } from "../hitori/fuun.js";
/* 風雲：主人公の妻子（縁談・子の生まれ・元服。hitori/kazoku.js） */
import { 風雲の家の正月, 風雲の家の月 } from "../hitori/kazoku.js";
import { いまの段, 段の上乗せ, 段 as 天下の段, 京の城 } from "../core/tenkabito.js";
import { 容認するか, 許しの要る主, 許されているか, 許しを与える, 済んだ許しを片づける } from "../core/yurushi.js";
import { 旗頭が城主を宛てがう, 城の寄親, 守りの寄親, 守りを旗頭に任せるか, 差配を預けた城, 預け高, 旗頭の狙い, 旗頭に許す, 旗頭は許されているか, 旗頭の済んだ許しを片づける, 旗頭の預け高, 旗頭に任せきりか, 旗頭は断られたか, 旗頭の古い断りを片づける, 断りの直後か } from "../core/inin.js";
import { 謀反の見回り, 謀反の目, 走る先 } from "../core/muhon.js";
/* ==========================================================================
   月送り ─ 天下じゅうの一月
   この一手で、諸家の内政・調略・出陣・包囲・寿命・一揆・官位までが動く。
   画面から切り離してあるので、絵を描かずに何百年でも回せる。
   ========================================================================== */

/* 軍に名（id）を付ける。

   もとは `r${Date.now()}${Math.random()}` と、時計から取っていた。時計は
   走らせるたびに違う値を返すので、盤の中身が走らせるたびに変わる。
   賽を固定した試験でも、結果が揃わない。実際 gaiko の「二十五年のうちに
   間柄が動く」は、同じ種で三度走らせて 11→11／11→15／11→11 と揺れていた。
   もっとも、これを直しても揺れは止まらなかった（11→15／11→13／11→14）。
   より重い因は卓の印にあった。state.js の「印は賽から起こす」を見よ。

   盤の中身は時計から切り離す。年と月と、盤ごとの通し番号で名を付ける。
   同じ種・同じ盤なら、何度走らせても同じ名が付く。 */
/* 近隣の城から兵を寄せる（GDD 7.3）。

   他家の采配は、月に一手ずつしか出せない。ゆえに三つの城から同じ城を狙っても、
   別々の月に別々の軍が向かい、着いた順に磨り潰された――各個撃破である。
   遊ぶ側の申し出は「敵AIもプレイヤー同様、ある程度集結させて攻めるようにして
   ほしい」であった。

   遊ぶ側は陣触れで近隣の城から加勢を呼び、一手にまとめて出す。同じことを采配にも
   させる。出陣を発する城から街道で三歩までの自家の城に声をかけ、守りに要る兵を
   残したうえで、出せる兵の六割までを寄せる。将も一人ずつ加わる。

   声をかけるのは三城まで。囲まれている城、門前に敵軍が来ている城からは呼ばない
   ――そこは守るのが先である。

   キャンペーンでは、遠い城の兵を待つぶん、軍の支度が延びる（発つ城までの道のりが六十五キロまでなら十日、百三十キロまで
   なら二十日、その先は三十日。core/toki.js 支度の刻み）。もとは、どれほど遠い城の兵も、呼んだその月に発つ城へ揃っていた。
   支度の限り を渡せば、支度がそれより延びる城には声をかけない（城下の戦に間に合わせたい援軍など） */
/* 風雲モードで主人公の仕える家なら、主人公の上司の id（そうでなければ null）。
   遊ぶ人の申し出（「家が出陣するときに上司を軍に加えやすくする」案でいく）により、この家が兵を寄せるときは
   上司のいる城から先に呼び、その城からは上司を率いる将として呼ぶ。風雲モードでない盤では何も変えない */
/* 物頭から上は、住む城の城主が上司になる（hitori/fuun.js 上司を見直す）。当主の城に住めば上司は当主であるが、
   当主を上司だからといって軍に入れ急がせはしない（当主が毎度出陣する家になってしまうため） */
export const 風雲の主家の上司 = (s, fid) => {
  const id = (s && s.風雲 && !s.風雲.討死 && fid === s.player && s.風雲.上司) || null;
  if (!id) return null;
  const 上 = (s.generals || []).find((x) => x.id === id);
  return 上 && 上.lord ? null : id;
};
const 上司の城を先に = (s, 上司id) => (a, b) => {
  const 居 = (x) => ((s.generals || []).some((q) => q.id === 上司id && q.at === x.x.id) ? 1 : 0);
  return 居(b) - 居(a) || a.歩 - b.歩;
};
export function 近隣から兵を寄せる(s, fid, 発つ城, 軍, { 道, 限り = 3, 歩 = 3, 選べる, 要る, 支度の限り = Infinity } = {}) {
  const 寄せた = [];
  const 上司id = 風雲の主家の上司(s, fid);
  const 近い = (s.castles || []).filter((x) => {
    if (x.faction !== fid || x.id === 発つ城.id || 風雲の主の城か(s, x)) return false;   // 風雲の主人公の城は遊ぶ人が差配する
    if (選べる && !選べる(x)) return false;
    if ((s.sieges || []).some((sg) => sg.castleId === x.id)) return false;
    return !(s.armies || []).some((a2) => a2.faction !== fid && a2.target === x.id
      && (a2.at === x.id || !a2.path || a2.path.length <= 1));
  }).map((x) => {
    const p = 道 ? 道(s, fid, x.id, 発つ城.id) : null;
    return p && { x, 歩: p.length - 1, 支度: 十日刻みか(s) ? 支度の刻み(道のりの尺(p, fid)) : 0 };
  }).filter((q) => !!q && q.歩 <= 歩 && q.支度 <= 支度の限り)
    .sort(上司id ? 上司の城を先に(s, 上司id) : (a, b) => a.歩 - b.歩);

  for (const { x, 支度 } of 近い) {
    if (寄せた.length >= 限り) break;
    if (要る && 軍.men >= 要る) break;                     // 足りたら、それ以上は呼ばない
    const gens = (s.generals || []).filter((q) => q.at === x.id && q.faction === fid && !q.captive && !q.lord && !q.風雲の主);
    const 余り = x.local + gens.reduce((a2, q) => a2 + q.retinue, 0) - minGarrison(x);
    if (余り < 400) continue;                            // 出せるほどの余りが無い
    /* 出征の余地（core/rank.js）。後詰は家を守る戦なので縛らない。 */
    const 余地 = 軍.relief ? Infinity
      : 出征の余地(s, fid) - ((s.armies || []).includes(軍) ? 0 : (軍.men || 0));
    if (余地 < 200) break;
    const 出す = Math.min(Math.round(余り * 0.6), 余地);
    const 将 = (上司id && gens.find((q) => q.id === 上司id)) || [...gens].sort((a2, b2) => b2.lead - a2.lead)[0];
    const 地 = Math.max(0, Math.min(x.local, 出す - (将 ? 将.retinue : 0)));
    if (地 + (将 ? 将.retinue : 0) < 200) continue;
    const tk = rosterTake(x.rost || newRoster(x.local, `loc-${x.id}`), 地);
    x.rost = tk.rest;
    x.local -= 地;
    /* 攻めの軍に加わる兵は、半年分の兵糧を持って来る（core/kakomi.js 攻めに積む糧）。後詰に加わる兵はもとのまま */
    const 糧 = Math.max(0, Math.min(Math.round(x.food), Math.round((地 + (将 ? 将.retinue : 0)) * (軍.relief ? 0.6 : 攻めに積む糧(s)))));
    x.food = Math.max(0, x.food - 糧);
    /* どの城から何人来たかを控える。解くときはその割で返す（GDD 7.3）。
       控えねば、寄せ集めた兵がことごとく本隊の出陣元に入り、呼ばれた城が
       空になって出した城だけが膨れる。 */
    if (!軍.出どころ) 軍.出どころ = [{ from: 軍.from, local: 軍.local || 0, gens: [...(軍.gens || [])] }];
    軍.出どころ.push({ from: x.id, local: 地, gens: 将 ? [将.id] : [] });
    軍.local += 地;
    軍.men += 地 + (将 ? 将.retinue : 0);
    軍.food = (軍.food || 0) + 糧;
    軍.rost = [...(軍.rost || []), ...tk.taken];
    if (将) { 軍.gens = [...(軍.gens || []), 将.id]; 将.at = null; }
    支度を付ける(s, 軍, 支度);                              // いちばん遠い城の兵が着くまで発てない
    寄せた.push({ 城: x, 兵: 地 + (将 ? 将.retinue : 0), 将, 地, 糧, 名簿: tk.taken });
  }
  return 寄せた;
}
/* 寄せられる兵の見込み（GDD 7.3）。近隣から兵を寄せる と同じ選び方で、盤を動かさずに数える。
   発つ城の余りの八割五分と、近くの城の余りの六割の和（出征の余地を超えない）。狙う城を選ぶとき、
   この見込みで落とせる城（出征の見立ての「要る」に届く城）から選ぶ */
export function 寄せられる見込み(s, fid, 発つ城, { 道, 限り = 3, 歩 = 3, 選べる } = {}) {
  const 上司id = 風雲の主家の上司(s, fid);
  const 余り = (x) => {
    const gs = (s.generals || []).filter((q) => q.at === x.id && q.faction === fid && !q.captive && !q.風雲の主);
    return x.local + gs.reduce((a2, q) => a2 + q.retinue, 0) - minGarrison(x);
  };
  let 余地 = 出征の余地(s, fid);
  let 計 = Math.max(0, Math.min(Math.round(余り(発つ城) * 0.85), 余地));
  余地 -= 計;
  const 近い = (s.castles || []).filter((x) => {
    if (x.faction !== fid || x.id === 発つ城.id || 風雲の主の城か(s, x)) return false;   // 風雲の主人公の城は遊ぶ人が差配する
    if (選べる && !選べる(x)) return false;
    if ((s.sieges || []).some((sg) => sg.castleId === x.id)) return false;
    if ((s.armies || []).some((a2) => a2.faction !== fid && a2.target === x.id
      && (a2.at === x.id || !a2.path || a2.path.length <= 1))) return false;
    const p = 道 ? 道(s, fid, x.id, 発つ城.id) : null;
    return !!p && p.length - 1 <= 歩;
  }).map((x) => ({ x, 歩: (道(s, fid, x.id, 発つ城.id) || []).length - 1 }))
    .sort(上司id ? 上司の城を先に(s, 上司id) : (a, b) => a.歩 - b.歩);
  let n = 0;
  for (const { x } of 近い) {
    if (n >= 限り || 余地 < 200) break;
    const r = 余り(x);
    if (r < 400) continue;
    const 出す = Math.min(Math.round(r * 0.6), 余地);
    if (出す < 200) continue;
    計 += 出す; 余地 -= 出す; n++;
  }
  return 計;
}
/* 攻められる城へ援軍を集める（GDD 9.2）。

   遊ぶ側の申し出は「政務フェーズで、例えばプレイヤーが2万人の兵である城を攻めた場合、敵側も
   できるだけ兵数を集めて戦うようにする。もちろん、距離が間に合う、間に合わないということはあると
   思いますが、間に合わなくても第二陣として戦うかどうか選択できればいいと思います。…援軍（特に
   自軍からの援軍）を活用するようにしてください」であった。

   もとは、采配の家が後詰を出すのは城が囲まれてからで（advanceMonth の「後詰」）、それも囲みが
   緩いときに賽を振り、いちばん近い一城から出すだけであった。敵が城へ向かっているあいだは何も
   しないので、城下の野戦には城の兵だけが出て、攻め落としやすかった。

   いま、采配の家は月送りのたび（軍が動く前。キャンペーンは十日ごと）に、敵の軍が向かっている自家の城（四月のうちに
   着く城と、囲まれた城）を危うい順に見て、ほかの自家の城から後詰を出す。敵がまだ支度をしているうちから手を打つ。
   後詰にも十日の支度が要るので（core/toki.js）、敵が支度を始めてすぐに動けば、敵と同じ日に着ける城がある。
     望む     … 城下の野戦で寄せ手に勝てる兵（寄せ手の一.二五倍）。城の兵のうち野に出る兵（守りの
                最低の四割を残した兵と、将の手勢）と、すでに陣を張る・向かっている味方を引いた残りを
                集める
     出せる城 … 囲まれておらず、自らも敵に狙われていない自家の城。当主は出さず、将を一人は残す。
                出すのは守りの最低を残した余りの七割五分まで（後詰は家を守る戦なので、出征の余地は
                問わない）。近くの城の兵も寄せて一手にする（近隣から兵を寄せる）
     一陣     … 敵より先か同じ月送りで着ける城から出す。城の兵と並んで城下の野戦に立ち（core/engun.js
                城方の後詰ら）、城が囲まれれば城攻めの盤で城の前に構える
     二陣     … 間に合わない城から出す。一陣と城の兵でも望むに届かないとき、遅れて着く兵を揃えれば
                寄せ手の八割に届くなら、いちばん近い城に兵を寄せて一手で出す。着く頃に城が囲まれて
                いれば、囲みを衝く後詰の戦になる。届かなければ見送る（小勢を一手ずつ送っても、囲みを
                衝く前に磨り潰されるだけである）
   城の兵と一陣を合わせても寄せ手の半ばに届かなければ、城下で当たっても勝ち目は無いので一陣は
   出さない（二陣だけを見る）。囲まれた城へは、すべて二陣として見る。
   一つの城へは、出した月から二月は重ねて出さない。
   着く早さは、支度と道のりを合わせた刻みの数で比べる（キャンペーンは十日ごと、風雲モードは月ごと）。
   返すのは、出した後詰の控え { 城, 陣, 軍, 寄, 刻, 敵家, 敵兵 } の並び */
export const 援軍の望み = 1.25;
export const 二陣の見込み = 0.8;
export const 援軍の遠さ = 4;
export function 城を救う援軍を出す(s, fid) {
  const 出した = [];
  if (!s || !s.factions || !s.factions[fid]) return 出した;
  const 敵か = (f) => !!f && f !== fid && !同じ旗の下(s, f, fid) && !atPeace(s, fid, f);
  const 十日 = 十日刻みか(s), 月ぶん = 月の刻み(s), 支度 = 十日 ? 1 : 0;
  const 我が城 = (s.castles || []).filter((c) => c.faction === fid);
  if (我が城.length < 2) return 出した;
  /* 一、危うい城。敵の軍が四月のうちに着く城と、囲まれた城 */
  const 危 = new Map();
  for (const a of s.armies || []) {
    if (!a || a.dead || !(a.men > 0) || !a.target || !敵か(a.faction)) continue;
    const c = 我が城.find((x) => x.id === a.target);
    if (!c) continue;
    const 囲む = (s.sieges || []).some((sg) => sg.castleId === c.id && sg.armyId === a.id);
    if (a.sieging && !囲む) continue;
    const 刻 = 囲む ? 0 : 着くまでの刻み(s, a);
    if (刻 > 援軍の遠さ * 月ぶん) continue;
    const e = 危.get(c.id) || { c, 敵兵: 0, 刻: Infinity, 囲: false, 敵家: [] };
    e.敵兵 += a.men; e.刻 = Math.min(e.刻, 刻); e.囲 = e.囲 || 囲む;
    if (!e.敵家.includes(a.faction)) e.敵家.push(a.faction);
    危.set(c.id, e);
  }
  if (!危.size) return 出した;
  const 通し = 十日 ? 通し刻み(s) : s.year * 12 + s.month, 控え = 十日 ? "後詰を出した刻み" : "後詰を出した月";
  const 囲まれた = (x) => (s.sieges || []).some((sg) => sg.castleId === x.id);
  const 将ら = (x) => (s.generals || []).filter((q) => q.at === x.id && q.faction === fid && !q.captive && !q.風雲の主);
  const 使った = new Set();
  /* 出せる兵。当主は出さず、将を一人は残す。率いるのは器量の高い者から二人まで */
  const 出せる兵 = (x) => {
    const gs = 将ら(x);
    const take = gs.filter((q) => !q.lord).sort((p, q) => q.lead - p.lead).slice(0, Math.min(2, Math.max(0, gs.length - 1)));
    if (!take.length) return null;
    const 余 = x.local + take.reduce((t, q) => t + (q.retinue || 0), 0) - minGarrison(x);
    if (余 < 300) return null;
    return { take, 出す: Math.round(余 * 0.75) };
  };
  /* 後詰を一手発たせる。近くの城の兵も寄せる（寄せられる城は 選べる で絞る） */
  const 発たせる = (v, c, 出す, 陣, 要る, 選べる, 支度の限り) => {
    const x = v.x;
    const 直 = v.take.reduce((t, q) => t + (q.retinue || 0), 0);
    const 地 = Math.max(0, Math.min(x.local, 出す - 直));
    if (地 + 直 < 300) return null;
    const tk = rosterTake(x.rost || newRoster(x.local, `loc-${x.id}`), 地);
    x.rost = tk.rest; x.local -= 地;
    const 糧 = Math.max(0, Math.min(Math.round(x.food || 0), Math.round((地 + 直) * 0.6)));
    x.food = Math.max(0, (x.food || 0) - 糧);
    const 軍 = { id: 軍の名(s, "z"), faction: fid, from: x.id, gens: v.take.map((q) => q.id),
      local: 地, localTrain: x.localTrain, rost: tk.taken, men: 地 + 直, at: x.id,
      path: v.道, prog: 0, food: 糧, target: c.id, relief: c.id, 後詰の陣: 陣 };
    for (const q of v.take) q.at = null;
    使った.add(x.id);
    支度を付ける(s, 軍);
    const 寄 = 近隣から兵を寄せる(s, fid, x, 軍, { 道: 軍の道, 限り: 3, 歩: 3, 要る, 支度の限り,
      選べる: (y) => y.id !== c.id && !危.has(y.id) && !使った.has(y.id) && 選べる(y) });
    for (const q of 寄) 使った.add(q.城.id);
    s.armies.push(軍);
    return { 軍, 寄 };
  };
  for (const e of [...危.values()].sort((p, q) => p.刻 - q.刻 || q.敵兵 - p.敵兵)) {
    const c = e.c;
    if (c[控え] != null && 通し - c[控え] < 2 * 月ぶん) continue;
    const 野の守 = e.囲 ? 0 : Math.max(0, c.local - Math.round(minGarrison(c) * 0.4))
      + 将ら(c).reduce((t, q) => t + (q.retinue || 0), 0);
    let 間に合う = 0, 遅れる = 0;
    for (const a of s.armies || []) {
      if (!a || a.dead || !(a.men > 0) || a.sieging) continue;
      if (a.faction !== fid && !同じ旗の下(s, a.faction, fid)) continue;
      if (!(a.在陣 === c.id || a.relief === c.id || a.target === c.id)) continue;
      if (着くまでの刻み(s, a) <= e.刻) 間に合う += a.men; else 遅れる += a.men;
    }
    const 望む = Math.round(e.敵兵 * 援軍の望み);
    let 足りぬ = 望む - 野の守 - 間に合う;
    if (足りぬ <= 0) continue;
    const 候 = 我が城.filter((x) => x.id !== c.id && !危.has(x.id) && !囲まれた(x) && !使った.has(x.id) && !風雲の主の城か(s, x))
      .map((x) => {
        const 出 = 出せる兵(x);
        if (!出) return null;
        const 道 = 軍の道(s, fid, x.id, c.id);
        if (!道 || 道.length < 2) return null;
        const 行 = 道の刻み(s, 道, fid), 刻 = 支度 + 行;
        if (刻 > Math.max(1, e.刻) + 3 * 月ぶん) return null;   // 三月より遅れる城からは出さない
        return { x, 道, 行, 刻, ...出 };
      }).filter(Boolean).sort((p, q) => p.刻 - q.刻 || q.出す - p.出す);
    const 一陣の候 = e.囲 ? [] : 候.filter((v) => v.刻 <= e.刻);
    const 一陣の見込み = 一陣の候.reduce((t, v) => t + v.出す, 0);
    const 張り合える = !e.囲 && 野の守 + 間に合う + 一陣の見込み >= e.敵兵 * 0.5;
    const 立てた = [];
    if (張り合える) {
      const 間に合う城 = new Set(一陣の候.map((v) => v.x.id));
      for (const v of 一陣の候) {
        if (足りぬ <= 0) break;
        if (使った.has(v.x.id)) continue;
        /* 近くの城の兵を寄せるのも、敵が着くまでに間に合う支度のうちで済む城に限る */
        const r = 発たせる(v, c, Math.min(v.出す, 足りぬ + 300), "一陣", 足りぬ, (y) => 間に合う城.has(y.id), e.刻 - v.行);
        if (!r) continue;
        足りぬ -= r.軍.men;
        立てた.push({ ...r, 陣: "一陣" });
      }
    }
    if (足りぬ > 0) {
      /* 二陣は間に合わない城からだけ出す（囲まれた城へは、どの城から出しても遅れて着く）。城下で張り合え
         ないと見て一陣を見送ったとき、間に合う城を頭にすると、二陣が城下の野戦に着いてしまう */
      const 二陣の候 = 候.filter((v) => !使った.has(v.x.id) && (e.囲 || v.刻 > e.刻));
      const 二陣の見込み2 = 二陣の候.reduce((t, v) => t + v.出す, 0) + 遅れる + (e.囲 ? 間に合う : 0);
      if (二陣の候.length && 二陣の見込み2 >= e.敵兵 * 二陣の見込み) {
        const 二陣の城 = new Set(二陣の候.map((v) => v.x.id));
        const v = 二陣の候[0];
        const r = 発たせる(v, c, v.出す, "二陣", 足りぬ, (y) => 二陣の城.has(y.id));
        if (r) {
          足りぬ -= r.軍.men;
          立てた.push({ ...r, 陣: "二陣" });
          if (e.囲) { const sg = (s.sieges || []).find((x) => x.castleId === c.id); if (sg) sg.relief = r.軍.id; }
        }
      }
    }
    if (!立てた.length) continue;
    c[控え] = 通し;
    for (const r of 立てた) 出した.push({ 城: c, 陣: r.陣, 軍: r.軍, 寄: r.寄, 刻: 着くまでの刻み(s, r.軍), 敵家: e.敵家, 敵兵: e.敵兵 });
  }
  return 出した;
}
/* 自家の城が危ういか（敵の軍が四月のうちに着くか、囲まれているか）。采配が在陣を畳むときに見る */
export function 城が危ういか(s, fid, castleId) {
  if ((s.sieges || []).some((sg) => sg.castleId === castleId)) return true;
  return (s.armies || []).some((a) => a && !a.dead && (a.men || 0) > 0 && a.target === castleId
    && a.faction !== fid && !同じ旗の下(s, a.faction, fid) && !atPeace(s, fid, a.faction)
    && (!a.path || a.path.length <= 1 ? !!a.sieging : 着くまでの刻み(s, a) <= 援軍の遠さ * 月の刻み(s)));
}
/* 寄せた兵を城へ返す（揃わずに出陣を取りやめたとき）。地の兵・兵糧・名簿・将をもとの城へ。
   もとは地の兵と将だけを返していたので、寄せた城の兵糧と名簿が軍とともに消えていた */
export function 寄せを返す(寄) {
  for (const q of 寄 || []) {
    q.城.local += q.地 != null ? q.地 : q.兵 - (q.将 ? q.将.retinue : 0);
    if (q.糧) q.城.food = (q.城.food || 0) + q.糧;
    if (q.名簿 && q.名簿.length) q.城.rost = [...(q.城.rost || []), ...q.名簿];
    if (q.将) q.将.at = q.城.id;
  }
}

export function 軍の名(s, 頭) {
  s.軍番 = (s.軍番 || 0) + 1;
  return `${頭}${s.year}-${s.month}-${s.軍番}`;
}

/* 出征の見立て（GDD 6.4 / 9.1・core/shussei.js）。

   城の守りだけを見て出していたので、着いたところへ隣の城から後詰が来て押し返され、
   同じ城を何度も攻めては退く戦になっていた。遊ぶ側の申し出は「敵城を攻め取れるに
   十分な兵数を出したい。ある程度大きな兵で出して連戦させたい」であった。そこで守兵と
   来うる後詰の和に一.六を掛けていたが、のちの申し出は「そもそも、旗頭が出す軍が少な
   過ぎます。あえて1.6倍とか2倍の設定をするからだと思います。…最低3倍の兵が集められる
   のであれば積極的に出征すべきです」であった。一.六の割増をやめ、core/shussei.js の
   物差しに改めた。

   数えるのは三つ。
     守     … 城そのものの兵（地の兵と、城にいる将の手勢）。これに城攻めの比（三倍。
              率いる将が優れていれば二.四倍まで下がる）を掛ける
     後詰   … 来うる後詰――街道で二歩までにある同じ家（と旗の下）の城が出せる兵の半ば
     野の敵 … 城に陣を張る相手方の軍（在陣）と、城へ向かっている後詰・援軍。約束のある他家の城に
              陣を張る軍と、そこへ向かう援軍も数える
   後詰と野の敵は城の外で当たるので、その一.三倍（野で当たる比）を足す。
   他家の采配は難易度（aiNeed）で前後する（易しいで一割四分重く、難しいで一割軽く）。
   返すのは { 守, 後詰, 野の敵, 比, 野, 要る, 望む }。望むは連戦の余り（要るの一.三倍）。 */
export function 出征の見立て(s, fid, 的, 将ら = []) {
  const 守り手 = 的.faction;
  const dg = (s.generals || []).filter((x) => x.at === 的.id && x.faction === 守り手 && !x.captive);
  const 守 = 的.local + dg.reduce((a, x) => a + x.retinue, 0);
  const 後詰 = (s.castles || []).reduce((a2, x) => {
    if (x.id === 的.id) return a2;
    if (x.faction !== 守り手 && !underMyBanner(s, 守り手, x.faction)) return a2;
    const p2 = 軍の道(s, x.faction, x.id, 的.id);
    if (!p2 || p2.length - 1 > 2) return a2;
    const gs2 = (s.generals || []).filter((q) => q.at === x.id && q.faction === x.faction && !q.captive);
    const 余 = x.local + gs2.reduce((t, q) => t + q.retinue, 0) - minGarrison(x);
    return a2 + Math.max(0, 余) * 0.5;
  }, 0);
  const 相手方 = (f) => f !== fid && !(fid && underMyBanner(s, fid, f))
    && (f === 守り手 || underMyBanner(s, 守り手, f) || underMyBanner(s, f, 守り手));
  const 助勢の軍 = (a) => a.faction !== fid && a.faction !== 守り手 && !(fid && atPeace(s, fid, a.faction))
    && ((a.在陣 === 的.id && atPeace(s, a.faction, 守り手)) || (a.助勢 && 援けに着く(s, a, 的)));
  const 野の敵 = (s.armies || []).reduce((t, a) => {
    if (!(a.men > 0) || !(相手方(a.faction) || 助勢の軍(a))) return t;
    const 居 = a.在陣 || (a.sieging ? null : a.at);
    const 寄る = 居 === 的.id || a.relief === 的.id || ((a.aid || a.助勢) && a.target === 的.id);
    return 寄る ? t + a.men : t;
  }, 0);
  const 難 = fid && fid !== s.player ? (lv(s).aiNeed || 1.05) / 1.05 : 1;
  const 比 = 城攻めの比(将ら) * 難;
  const 野 = 野で当たる比(将ら) * 難;
  const 要る = Math.round(守 * 比 + (後詰 + 野の敵) * 野);
  return { 守, 後詰: Math.round(後詰), 野の敵, 比, 野, 要る, 望む: Math.round(要る * 連戦の余り) };
}
/* 攻めに要る兵（もとの名。出征の見立ての「要る」だけを返す） */
export function 攻めに要る兵(s, 的, 将ら = []) {
  return 出征の見立て(s, null, 的, 将ら).要る;
}

/* 好機に付け入る目（第三試作版。上の出陣の腰を見よ）。寄せられる兵が要る兵の一.四倍に届く城を「楽に落とせる城」とし、
   腰のくじに外れた月でも八割五分までは出る */
export const 好機の余裕 = 1.4, 好機の腰 = 0.85;
/* 風雲モードで主人公の仕える家だけ、攻め気をさらに上げる（遊ぶ人の申し出：「プレイヤーの所属する大名家のみ、
   より攻め気を上げればいい」）。腰のくじを一.五倍（一を超えない）、好機は毎月見て、楽に落とせる城の見立てを
   一.二倍に緩める。値は仮 */
export const 主家の腰の倍 = 1.5, 主家の好機の余裕 = 1.2, 主家の好機の腰 = 1;
/* 時を一度進める。天下じゅうの家が、この一手で動く。

   キャンペーンは十日、風雲モードはひと月を進める（core/toki.js）。年貢・外交・調略・内政・官位・寿命といった政務の段は、
   月が替わるときにだけ回す（下の 月替）。行軍・着陣・囲み・援軍・急報は、進めるたびに回す。ひと月ぶんの食い扶持や損耗は
   刻 を掛けて三つに割り、月に一度の賽の目は 刻みの目 で直すので、ひと月を通した量はもとと変わらない */
export function 時を進める(prev, g) {
      const s = structuredClone(prev);
      const 十日 = 十日刻みか(s), 始旬 = いまの旬(s), 月替 = !十日 || 始旬 === 月の旬数 - 1, 刻 = 1 / 月の刻み(s);
      const events = [];
      const 記の始め = (s.chronicle || []).length;   // この月送りで年代記に積んだ分を見分ける
      /* 進めた先の日から数えて n 刻み先の日付。日を改めるのはこの関数の後ろのほうなので、それより前では一つ多く数える */
      let 改めた = false;
      const 先の日 = (n) => 先の日付(s, 改めた ? n : n + 1);
      /* 軍がいつ発ち、いつ着くか（報せに添える） */
      const 着く見込み = (a) => (!十日 ? `およそ${Math.max(1, marchMonthsOf(a.path || []) || 1)}ヶ月`
        : `${a.支度 > 0 ? `${先の日(a.支度)}に発ち、` : ""}${先の日(着くまでの刻み(s, a))}に着く`);
      const 城の名 = (id) => (s.castles.find((x) => x.id === id) || {}).name || "";
      /* 他家の軍が城を発った報せ。加わった兵は、軍の控え（出どころ）から数える */
      const 出陣の文 = (a) => {
        const 寄 = (a.出どころ || []).filter((q) => q.from !== a.from);
        const 寄兵 = 寄.reduce((t, q) => t + (q.local || 0)
          + (q.gens || []).reduce((t2, id) => t2 + ((s.generals.find((x) => x.id === id) || {}).retinue || 0), 0), 0);
        return `${s.factions[a.faction].name}が${城の名(a.from)}より出陣。${城の名(a.target)}を目指す`
          + `${a.先手 ? "（先手。城に陣を張る軍を野で削り、本隊を待つ）" : ""}。`
          + (寄.length ? `（${寄.map((q) => 城の名(q.from)).join("・")}より${fmt(寄兵)}人が加わる）` : "");
      };
      const 陣を払う文 = (a) => `${城の名(a.at)}の在陣を払い、${s.factions[a.faction].name}の軍が${城の名(a.target)}へ向かう。`;
      // その月の空模様。梅雨と冬は降りやすい。合戦の奇襲はこれに左右される。
      {
        const mo = s.month;
        const wet = [6, 7].includes(mo) ? 0.42 : [12, 1, 2].includes(mo) ? 0.34 : [9, 10].includes(mo) ? 0.30 : 0.20;
        const r2 = Math.random();
        s.weather = r2 < wet ? ([12, 1, 2].includes(mo) ? "雪" : "雨")
          : r2 < wet + 0.28 ? "曇" : "晴";
      }
      // 試走（見物）のときは自家もAIに任せる
      const auto = (fid) => fid !== s.player || !!s.autoPlay;
      // 前月比を出すための記録（GDD 4.4）。月の初めに取る
      if (始旬 === 0) {
        s.prev = {};
        for (const c of s.castles) {
          s.prev[c.id] = { koku: c.koku, pop: c.pop, food: c.food, min: c.min, localTrain: c.localTrain,
            men: c.local + s.generals.filter((x) => x.at === c.id && x.faction === c.faction).reduce((a, x) => a + x.retinue, 0) };
        }
        s.prevGold = s.factions[s.player].gold;
      }
      let 帰農 = 0, 売り米 = 0, 売り金 = 0;
      /* 囲まれた城（進める前の囲み）。年貢と、手勢を調える段でも使う */
      const 囲まれた城 = new Set((s.sieges || []).map((sg) => sg.castleId));
      /* 囲まれた城は封鎖される。年貢も商いも入らず、蓄えを食い潰すだけになる（進めるたびに引く） */
      for (const c of s.castles) {
        if (!囲まれた城.has(c.id)) continue;
        const ret2 = s.generals.filter((x) => x.at === c.id && x.faction === c.faction && !x.captive).reduce((a, x) => a + x.retinue, 0);
        const up2 = MOB_POLICY[s.factions[c.faction].mobilization].upkeep;
        c.food -= Math.round((c.local + ret2) * 0.08 * up2 * 刻);
        if (c.food < 0) {
          c.food = 0; c.min = Math.max(0, c.min - 6 * 刻); c.localTrain = Math.max(20, c.localTrain - 3 * 刻);
          const lost2 = Math.round(c.local * 0.05 * 刻); c.local -= lost2;
          if (c.faction === s.player) events.push(`${c.name}は囲まれ、兵糧が尽きて${fmt(lost2)}人が脱走した。`);
        }
        c.min = Math.max(0, c.min - 1.2 * 刻);
      }
      /* ---------------- ここから政務の段（年貢・外交・調略・徴兵と普請）。月が替わるときだけ ---------------- */
      if (月替) {
      for (const fid of Object.keys(s.factions)) {
        const f = s.factions[fid];
        let gold = 0;
        /* 上がりの計と家の石高（core/keizai.js）。大身の費えと蔵の目減りに使う。 */
        let 上がり計 = 0, 総石高 = 0;
        for (const c of s.castles.filter((x) => x.faction === fid)) {
          総石高 += c.koku || 0;
          if (囲まれた城.has(c.id)) continue;           // 封鎖された城には、収入も人口の増えも開墾もない（食い潰しは上で引いた）
          const harvest = [9, 10, 11].includes(s.month) ? 3 : 1;
          const ret = s.generals.filter((x) => x.at === c.id && x.faction === fid && !x.captive).reduce((a, x) => a + x.retinue, 0);
          const troops = c.local + ret;
          const up = MOB_POLICY[f.mobilization].upkeep;
          /* 年貢は郡を治める者の手腕で増減する（core/gun.js）。郡代を置けば上がり、
             能のある郡代ほど上がる。米も金も同じ割である。 */
          const 年貢の割 = 城の年貢の割(s, c);
          c.food += Math.round((c.koku / 12) * 0.5 * harvest * (c.min / 80) * 年貢の割) - Math.round(troops * 0.08 * up);
          /* 蔵の限り（core/kakomi.js）。城の蔵に収まらぬ年貢米は、市の売値で売り払う。
             もとは限りが無く、年貢が積み上がる一方で、二年も経てば兵糧攻めが効かなくなっていた */
          const 限 = 蔵の限り(c);
          if (c.food > 限) {
            const 余 = Math.round(c.food - 限);
            const 金 = 売値(s, c, "food", 余);
            c.food = 限; gold += 金;
            if (fid === s.player) { 売り米 += 余; 売り金 += 金; }
          }
          /* 扶持は地の兵にだけ掛かる（GDD 6.2）。

             兵は養うものである。扶持が軽すぎると金が余り、兵を抱える判断が生まれない。
             ――ただし養う者は誰かという話である。手勢（直属）は、その武将の知行から
             出る兵である。知行はすでに城の石高から配ってあるのだから、大名の蔵から
             さらに扶持を引くのは二重取りになる。

             実測では、武田家の兵一万七千のうち手勢が一万六百九十（六割）を占め、
             二重に引いたぶんで月の実入りが百四十四貫まで痩せていた。城を一つ取って
             兵を二万まで増やすと十貫になる。それでは普請も調略もできない。

             大名の蔵が負うのは地の兵――城が直に抱える兵である。 */
          const 上がり = 城の上がり(c, 年貢の割) * (fid === s.player ? lv(s).tribute : 1);
          上がり計 += 上がり;
          gold += 上がり - c.local * 0.075 * up;
          /* 軍役の器を超えた地の兵は、月に四分ずつ村へ帰る（帰農）。
             もとは器を超えても減らなかったので、総動員で集めてから平時に戻せば、
             扶持だけ軽くして兵はそのまま抱えられた。一五八八年の記録では地の兵が
             一万石あたり九百六十六人に達していた。 */
          const 器 = troopCap(c, f.mobilization, s);
          if (c.local > 器) {
            const 帰 = Math.max(1, Math.round((c.local - 器) * 0.04));
            c.local -= 帰;
            rosterSync(c, "rost", c.local, `loc-${c.id}`);
            if (fid === s.player) 帰農 += 帰;
          }
          if (c.food < 0) {
            c.food = 0; c.min = Math.max(0, c.min - 4); c.localTrain = Math.max(20, c.localTrain - 3);
            const lost = Math.round(c.local * 0.04); c.local -= lost;
            if (fid === s.player) events.push(`${c.name}で兵糧が尽き、${fmt(lost)}人が脱走した。`);
          }
          c.pop = Math.round(c.pop * (1 + 0.0012 * (c.min / 80)));
          if (c.koku < c.kokuMax) c.koku = Math.min(c.kokuMax, c.koku + Math.round(c.kokuMax * 0.0015));
          // 国を丸ごと押さえてこそ民は落ち着く。飛び地は治まらぬ（GDD 12.5）
          // 国を丸ごと押さえてこそ民は落ち着く。飛び地は治まりの水準が低い（GDD 12.5）
          const grip = provinceGrip(s, fid, c.kuni);
          const rest = 42 + grip * 46;                 // 落ち着く先。丸ごとなら88、半ばなら65
          const gap = rest - c.min;
          const settle = clamp(gap * 0.05, -0.9, 0.7);
          c.min = clamp(c.min + settle + specialBonus(s, fid, "min"), 0, 100);
          c.comm = clamp(c.comm + specialBonus(s, fid, "comm"), 0, 100);
          // 城主が代わると地域家臣団の馴染は低い状態から始まり、徐々に育つ（GDD 6.2 / 9.5）
          c.najimi = clamp((c.najimi == null ? 70 : c.najimi) + 1.4, 0, 100);
        }
        /* 軍役に応じて手勢を調える（GDD 6.4）。

           加増すれば軍役の器が増える。だが兵はその月に湧かない。
           在郷の次三男を募り、槍を持たせ、隊に組み入れるには時が要る。
           月に三分ずつ、器へ向かって近づけていく。
           器に満ちている者、身分の限りに達している者は増えない。 */
        for (const q of s.generals) {
          if (q.faction !== fid || q.captive) continue;
          /* 囲まれた城の中では、在郷の者を募れない（遊ぶ側の申し出は「包囲されている城は毎月兵を
             雇用でき増えていく」であった） */
          if (囲まれた城.has(q.at)) continue;
          // 手勢の器は知行なり（軍役）。身分では縛らない（GDD 6.4）
          const 器 = 軍役の器(q);
          if (器 <= q.retinue) continue;
          const 増 = Math.max(4, Math.round(q.retinue * 0.03));
          q.retinue = Math.min(器, q.retinue + 増);
          rosterSync(q, "rost", q.retinue, `ret-${q.id}`);
        }
        /* 大身の費え（core/keizai.js）。領国が広がれば、治める費えが嵩む。 */
        const 大身 = Math.round(上がり計 * 大身の割(総石高));
        gold -= 大身;
        gold += specialBonus(s, fid, "gold") - specialBonus(s, fid, "upkeep");
        f.prestige = clamp((f.prestige || 50) + specialBonus(s, fid, "prestige"), 0, 100);
        /* 貢（GDD 12.2）。旗の下にある家は、毎月の実入りのうちいくらかを主へ納める。
           従属は四分の一、臣従は四割。米も同じ割りで蔵から移す。
           納めるほうは痩せ、納められるほうは肥える。これが旗の下に入るということである。 */
        const 主 = 主を探す(s, fid);
        if (主 && s.factions[主] && gold > 0) {
          const st = relOf(s, fid, 主).state;
          const 割 = st === "臣従" ? 0.40 : 0.25;
          const 貢 = Math.round(gold * 割);
          if (貢 > 0) {
            gold -= 貢;
            s.factions[主].gold = Math.round((s.factions[主].gold || 0) + 貢);
            f.貢 = 貢;
            if (主 === s.player || fid === s.player) {
              const 蔵 = s.castles.filter((c2) => c2.faction === 主);
              if (蔵.length) {
                // 米は主の本拠へ入れる（城の蔵から蔵へ移す）
                const 米 = Math.round(s.castles.filter((c2) => c2.faction === fid)
                  .reduce((a, c2) => a + c2.food, 0) * 割 * 0.02);
                if (米 > 0) {
                  let 残 = 米;
                  for (const c2 of s.castles.filter((c3) => c3.faction === fid)) {
                    const 出 = Math.min(c2.food, Math.round(米 / Math.max(1, s.castles.filter((c3) => c3.faction === fid).length)));
                    c2.food -= 出; 残 -= 出;
                  }
                  蔵[0].food += 米 - Math.max(0, 残);
                }
                events.push(主 === s.player
                  ? `${f.name}より貢が届いた（金${fmt(貢)}貫・米${fmt(米)}石）。`
                  : `${s.factions[主].name}へ貢を納めた（金${fmt(貢)}貫・米${fmt(米)}石）。`);
              }
            }
          }
        }
        f.gold = Math.round(f.gold + gold);
        /* 蔵の目減り（core/keizai.js）。上がりの半年分を超えた金は、進物・献金・普請に出ていく。 */
        const 減 = 蔵の目減り(f.gold, 上がり計);
        f.gold -= 減;
        f.費え = { 大身, 目減り: 減 };
      }
      if (帰農 >= 50) events.push(`軍役の器を超えた城で、地の兵${fmt(帰農)}人が村へ帰った（帰農）。`);
      if (売り米 >= 100) events.push(`城の蔵に収まらぬ年貢米${fmt(売り米)}石を市で売り払った（${fmt(売り金)}貫）。`);
      // 外交の残り期間（GDD 11.1）
      /* 家ごとの石高は、ここで一度だけ数える。間柄ごとに数え直していたら、
         二百七十の城を千八百組ぶん走査することになり、三十年の走りが数分
         遅くなった（tests/captive.cjs が重くなって気づいた）。 */
      const 石高表 = (() => {
        const t = {};
        for (const c of s.castles || []) t[c.faction] = (t[c.faction] || 0) + (c.koku || 0);
        return t;
      })();
      for (const k of Object.keys(s.relations)) {
        const r = s.relations[k];
        if (r.until && monthsBetween(s.year, s.month, r.until.y, r.until.m) <= 0) {
          r.until = null; r.state = "中立";
          const 相手 = 盟約の相手(k, s.player);
          if (相手 && s.factions[相手]) events.push(`${s.factions[相手].name}との約束の期限が切れた。`);
        }
        /* 信用が尽きれば、約束も上下も解ける（GDD 12.1）。

           誼は積むだけのものではない。離間を仕掛けられ、あるいは背信を重ねて
           信用が零に落ちれば、不可侵も同盟も、従属も臣従も、その月に切れて
           敵対になる。武将の忠誠と同じく、他家との信用も抱えつづける値である。

           中立はもともと約束が無いので、切れるものがない。 */
        if (r.trust <= 0 && ["不可侵", "同盟", "従属", "臣従"].includes(r.state)) {
          const 前 = r.state;
          const 両 = k.split("|");
          r.state = "敵対"; r.until = null; r.master = null;
          const 名 = 両.map((x) => (s.factions[x] || {}).name || x).join("と");
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${名}のあいだの信用が尽き、${前}は切れた。以後は敵対である。` });
          const 相手 = 盟約の相手(k, s.player);
          if (相手 && s.factions[相手]) {
            events.push(`${s.factions[相手].name}との信用が尽きた。${前}は切れ、以後は敵対である。`);
          }
        }
        /* 誼の落ち着き所（GDD 12.1）。

           もとは毎月かならず〇.四ずつ積まれた。年に四.八、放っておくだけで
           十二年ほどで満ちる。二十五年を走らせて測ったところ、九千三百十六組の
           うち九千二百九十組が信用百であった。これでは間柄に要る信用も、
           使者の器量で分けた親善の段も、意味を成さない。

           誼は放っておいて篤くなるものではない。落ち着き所（四十五）へ向かって
           戻るものとする。それより薄ければ年月が癒し、篤ければ薄れていく。
           ただし約束が誼を支える――同盟・婚姻・上下のあいだは薄れない。 */
        const 落ち着き = 45;
        const 約束あり = ["同盟", "従属", "臣従"].includes(r.state) || !!r.婚姻;
        if (r.trust < 落ち着き) r.trust = Math.min(落ち着き, r.trust + 0.4);
        else if (r.trust > 落ち着き && !約束あり) r.trust = Math.max(落ち着き, r.trust - 0.25);
        /* 旗の下の誼は、主の力で保たれる（GDD 12.1 / 12.2）。

           貢を納め、兵を出し、外交まで預けるのは、独りでは立ち行かぬからである。
           その家が力をつければ、頭を下げ続ける謂れは薄れていく。

           遊ぶ側の申し出は「親睦値が低い従属臣従大名も反旗を翻さなかったのは、
           手切れの道が無かったせいではないか」であった。道を開くだけでは足りない。
           誼そのものが動かねば、翻す理も生まれない。下が主に並ぶほど肥えたときに
           限って、年月とともに誼が薄れるようにする。主が十分に大きいあいだは、
           これまでどおり落ち着き所へ戻るだけで薄れはしない。 */
        if (["従属", "臣従"].includes(r.state) && r.master) {
          const 両2 = k.split("|");
          const 下家 = 両2[0] === r.master ? 両2[1] : 両2[0];
          const 比 = (石高表[下家] || 0) / Math.max(1, 石高表[r.master] || 0);
          if (比 > 0.5) r.trust = Math.max(0, r.trust - Math.min(1.2, (比 - 0.5) * 1.6));
        }
        r.trust = clamp(r.trust, 0, 100);
      }
      /* 水軍衆の誘いと合力（第三試作版）。誘いを一月進め、合力の続くかどうかを検める */
      水軍衆の月(s, { 告げる: (文, 家ら) => { if (家ら.includes(s.player)) events.push(文); } });
      // 調略の進行と成否（GDD 11.2：即時成功にしない）
      const plotBonus = specialBonus(s, s.player, "plot");
      s.plots = s.plots.filter((pl) => {
        pl.monthsLeft--;
        if (pl.monthsLeft > 0) return true;
        const target = s.castles.find((x) => x.id === pl.castleId);
        const gen = s.generals.find((x) => x.id === pl.genId);
        if (!target || !gen) return false;
        /* 仕掛けた家が滅んだか、的の城がすでに仕掛けた家のものになっていれば、
           調略は宙に浮く。天下を定めた後、自領の首里城への密約が「不調に終わった」
           と戦国記に残っていた。 */
        if (target.faction === pl.faction || !s.castles.some((c) => c.faction === pl.faction)) return false;
        // 知略が事の難しさを上回るほど確かに成る（GDD 11.2）。
        // 定めの知略に達していれば、民忠の並みの城には必ず通じる。
        const def2 = PLOTS.find((x) => x.key === pl.type) || { need: 85, hard: 1 };
        const skill = gen.wit + (pl.faction === s.player ? plotBonus * 100 : 0);
        // 民忠が並み（70）なら定めの知略でちょうど確実に成る。堅い城ほど余分に要る。
        const need2 = def2.need + (target.min - 70) * def2.hard * 0.42
          + (target.faction === s.player ? 8 : 0);
        // 定めに届けばその事の天井まで届く。ただし天井は一を超えぬ。
        // どれほどの知略でも、しくじる目は残る。
        const cap2 = def2.cap == null ? 0.85 : def2.cap;
        const gap = skill - need2;
        const base = gap >= 0
          ? Math.min(cap2 + Math.max(0, gap) * 0.002, cap2 + 0.04)   // 余れば僅かに上がる
          : clamp(cap2 + gap * def2.hard * 0.055, 0.03, cap2);
        const roll = Math.random();
        // 自勢力の報せは月次報告に載せ、末尾で戦国記へ一度だけ記録する
        const say = (t) => { if (pl.faction === s.player) events.push(t); else s.chronicle.push({ y: s.year, m: s.month, text: t }); };
        if (roll > base + (1 - base) * 0.55) {      // 露見（しくじりのうち半ばは露見する）
          const rel = s.relations[relKey(pl.faction, target.faction)];
          if (rel) rel.trust = clamp(rel.trust - 12, 0, 100);
          say(`${target.name}への${pl.type}が露見した。`);
          return false;
        }
        if (roll > base) { say(`${target.name}への${pl.type}は不調に終わった。`); return false; }
        if (pl.type === "内応") {
          /* 城主の心が離れていなければ通じない。城ごと寝返らせる。
             誰を口説くかは仕掛けるときに選んである。選ばれた者がすでに城を
             去っていれば（討たれた、移された）、城中で最も心の離れた者に当たる。 */
          /* 当主は内応の的にならない（引き抜きと同じ理である）。
             家そのものである者が、その家を裏切って城ごと敵に渡す筋はない。
             ここを塞いでいなかったため、当主が城ごと寝返って一つの家に当主が
             二人並ぶ、ということが起きていた。 */
          const 城中 = s.generals.filter((x) => x.at === target.id && x.faction === target.faction
            && !x.lord && !x.captive && !x.風雲の主);
          const 名指し = pl.matoId ? 城中.find((x) => x.id === pl.matoId) : null;
          const lordOf = 名指し || 城中.sort((a, b) => (a.loyal || 60) - (b.loyal || 60))[0];
          const loy = lordOf ? (lordOf.loyal == null ? 60 : lordOf.loyal) : 100;
          const wit2 = gen.wit;
          const chance = clamp((72 - loy) / 90 + (wit2 - 60) / 260, 0, 0.85);
          if (!lordOf || loy > 72 || Math.random() > chance) {
            say(`${target.name}の${lordOf ? lordOf.name : "城方"}は内応に応じなかった。`);
            const rel2 = s.relations[relKey(pl.faction, target.faction)];
            if (rel2) rel2.trust = clamp(rel2.trust - 8, 0, 100);
            return false;
          }
          // 城ごと寝返る。兵も地域家臣団もそのまま移る。
          const oldF = target.faction;
          target.faction = pl.faction;
          target.najimi = 42;                       // 新しい主に馴染むには時が要る
          target.min = Math.max(0, target.min - 8);
          for (const x of s.generals.filter((q) => q.at === target.id && q.faction === oldF && !q.captive)) {
            /* 当主は城を明け渡さない。城が寝返っても、当主だけは家に残る
               （他の城へ落ちる。行き場がなければ、その家はそこで絶える）。 */
            if (x.lord) {
              const ref0 = s.castles.find((c2) => c2.faction === oldF && c2.id !== target.id);
              if (ref0) x.at = ref0.id;
              continue;
            }
            if (x === lordOf || Math.random() < 0.55) { x.faction = pl.faction; x.loyal = clamp(48 + Math.random() * 18, 0, 100); }
            else {
              const ref = s.castles.find((c2) => c2.faction === oldF && c2.id !== target.id);
              if (ref) x.at = ref.id;
              else {
                const 当主か = !!x.lord;
                将を除く(s, x.id);
                if (当主か) succeed(s, x, "内応の混乱のうちに落命した");
              }
            }
          }
          const rel3 = s.relations[relKey(pl.faction, oldF)];
          if (rel3) rel3.trust = clamp(rel3.trust - 20, 0, 100);
          // 城の主が変われば、その場で根を繕う（落城と同じ理屈。war.js の sackCastle を見よ）
          本拠を追う(s);
          奪われた本領を繕う(s);
          say(`${lordOf.name}が内応し、${target.name}は戦わずして${s.factions[pl.faction].name}のものとなった。`);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${target.name}城主${lordOf.name}が内応。城は${s.factions[pl.faction].name}に渡った（旧主：${s.factions[oldF].name}）。` });
          // 内応で最後の城が移れば、その家は滅ぶ（GDD 12.4）
          if (!s.castles.some((c2) => c2.faction === oldF)) {
            for (const a2 of s.armies.filter((x) => x.faction === oldF)) {
              for (const gid of a2.gens) {
                const x = s.generals.find((q) => q.id === gid);
                if (x) x.at = target.id;
              }
            }
            s.armies = s.armies.filter((x) => x.faction !== oldF);
            s.sieges = s.sieges.filter((x) => s.armies.some((a3) => a3.id === x.armyId));
            s.campaigns = (s.campaigns || []).filter((x) => x.faction !== oldF);
            for (const q of s.generals.filter((x) => x.faction === oldF && x.captive && x.captive.by === pl.faction)) q.captive = null;
            const { lord: rl, retainers: rr } = ruinedHouse(s, oldF);
            if (pl.faction === s.player && (rl || rr.length)) {
              s.warSettle = { faction: oldF, winner: pl.faction, castleId: target.id,
                lordId: rl ? rl.id : null,
                queue: [...(rl ? [rl.id] : []), ...rr.map((x) => x.id)] };
            } else {
              for (const g2 of [rl, ...rr].filter(Boolean)) {
                if (Math.random() < 0.4) 将を除く(s, g2.id);
                else takeAsPrisoner(s, g2, pl.faction, target.id);
              }
              s.chronicle.push({ y: s.year, m: s.month,
                text: `${s.factions[oldF].name}は最後の城を失い、滅亡した。` });
            }
            s.ruined = [...new Set([...(s.ruined || []), oldF])];
          }
          return false;
        }
        /* 離間（GDD 11.2 / 12.1）。他家どうしの誼を裂く。

           削るのは「その城の家」と「指した相手の家」との信用である。自家と
           その家との信用ではない。裂いた二家の信用が尽きれば、その月のうちに
           不可侵も同盟も上下も切れて敵対になる（月送りの外交の手当て）。

           削れ高は使者の知略で決まる。親善が月に一から六しか積めないのだから、
           三月かけて裂くならそれを上回らねば、仕掛ける値打ちがない。 */
        if (pl.type === "離間") {
          const 相 = pl.離間先;
          const r2 = 相 && s.relations[relKey(target.faction, 相)];
          if (!r2 || 相 === target.faction) { say(`離間の相手が定まらず、企ては立ち消えた。`); return false; }
          const 前 = Math.round(r2.trust);
          const 削 = Math.round(14 + Math.max(0, (gen.wit || 60) - 86) * 0.6);
          r2.trust = clamp(r2.trust - 削, 0, 100);
          const 名 = (x) => (s.factions[x] || {}).name || x;
          say(`${名(target.faction)}と${名(相)}のあいだを裂いた（信用 ${前} → ${Math.round(r2.trust)}）。`);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${名(pl.faction)}の手の者が${名(target.faction)}と${名(相)}のあいだを裂いた（信用 ${前} → ${Math.round(r2.trust)}）。` });
          return false;
        }
        if (pl.type === "偵察") { s.intel[target.id] = { y: s.year, m: s.month }; say(`${target.name}の内情を掴んだ。`); }
        else if (pl.type === "流言") {
          /* 一人に絞れば深く刺さり、城中に広く撒けば浅く広がる。
             噂は的を絞るほど効く。誰それが敵に通じている、という形になるからである。 */
          const 名指し = pl.matoId
            ? s.generals.find((x) => x.id === pl.matoId && x.at === target.id && !x.captive && !x.風雲の主)
            : null;
          if (名指し) {
            target.min = Math.max(0, target.min - 4);
            名指し.loyal = Math.max(0, (名指し.loyal == null ? 60 : 名指し.loyal) - 18);
            say(`${target.name}に${名指し.name}を疑う噂が流れた（忠誠 ${Math.round(名指し.loyal)}）。`);
          } else {
            target.min = Math.max(0, target.min - 9);
            for (const x of s.generals.filter((q) => q.at === target.id && !q.風雲の主)) x.loyal = Math.max(0, x.loyal - 6);
            say(`${target.name}に流言が広がり、民忠と武将の忠誠が下がった。`);
          }
        } else if (pl.type === "城工作") {
          const ways = ["櫓への放火", "兵糧庫の破壊", "城門の閂を折る", "井戸への投げ込み", "堀の水を落とす"];
          const w = ways[Math.floor(Math.random() * ways.length)];
          target.def = Math.max(0, target.def - 6);
          target.food = Math.round(target.food * (w === "兵糧庫の破壊" ? 0.7 : 0.88));
          target.min = Math.max(0, target.min - 4);
          if (w === "井戸への投げ込み") target.well = Math.max(0, (target.well == null ? 100 : target.well) - 34);
          if (w === "堀の水を落とす") target.def = Math.max(0, target.def - 4);
          say(`${target.name}で城工作が成った（${w}）。城の備えが落ちた。`);
        } else if (pl.type === "密約") {
          target.intrigue = true;
          const 者 = pl.matoId ? s.generals.find((x) => x.id === pl.matoId) : null;
          target.intrigueBy = 者 ? 者.id : null;
          /* 誰が結んだ密約かを控える。合戦の場でその者に「内応させる」を出すのは
             結んだ家だけである。控えが無ければ、その場は寄せ手のものと読む
             （古い記録のため）。 */
          target.intrigueOwner = pl.faction;
          say(者
            ? `${target.name}の${者.name}と密約が成った。攻め寄せた時に門を開く。`
            : `${target.name}の内応者と密約が成った。攻め寄せた時に効く。`);
        } else if (pl.type === "引き抜き") {
          /* 誰を誘うかは仕掛けるときに選んである。
             選んだ者の心が離れていなければ、いくら手を尽くしても応じない。
             選ばれた者が城を去っていれば、城中で最も心の離れた者に当たる。 */
          const 城中 = s.generals.filter((x) => x.at === target.id && x.faction === target.faction && !x.lord && !x.captive && !x.風雲の主);
          const cand = (pl.matoId ? 城中.find((x) => x.id === pl.matoId) : null)
            || [...城中].sort((a, b) => (a.loyal || 60) - (b.loyal || 60))[0];
          if (cand && (cand.loyal == null ? 60 : cand.loyal) < 70) {
            /* 引き抜いた者は、大名の本拠へ入れる（GDD 6.4 / 11.2）。

               もとは「その家の最初の城」であった。旗頭が方面で引き抜いた者まで
               どこか端の城に置かれていた。人を抱えるのは大名の権であるから、
               引き抜いた者は本拠へ出仕させる。旗頭が勝手に人を囲い込まない。 */
            cand.faction = pl.faction; cand.loyal = 60;
            const home = s.castles.find((x) => x.id === (s.factions[pl.faction] || {}).本拠)
              || s.castles.find((x) => x.faction === pl.faction);
            cand.at = home ? home.id : cand.at;
            if (home) cand.本領 = home.id;
            say(`${cand.name}が${s.factions[pl.faction].name}へ寝返った。`);
          } else {
            say(cand
              ? `${cand.name}は誘いに応じなかった（忠誠${Math.round(cand.loyal == null ? 60 : cand.loyal)}。70を下回らねば動かぬ）。`
              : `${target.name}に誘える武将がいなかった。`);
          }
        }
        return false;
      });
      for (const fid of Object.keys(s.factions)) {
        if (fid === s.player) continue;
        const f = s.factions[fid];
        for (const c of s.castles.filter((x) => x.faction === fid)) {
          /* 囲まれた城では、兵を募ることも普請もできない（下の 采配の内政と同じ）。遊ぶ側の申し出は
             「包囲されている城は毎月兵を雇用でき増えていく」であった。ここには囲みの留めが無く、
             兵が器の八割に満たなければ、囲まれていても足りぬ分の三割五分を月ごとに募っていた */
          if (s.sieges.some((sg) => sg.castleId === c.id)) continue;
          const gen = s.generals.filter((x) => x.at === c.id && x.faction === fid && !x.captive).sort((a, b) => b.gov - a.gov)[0];
          if (!gen || f.gold < 260) continue;
          const cap = troopCap(c, f.mobilization, g || s);
          const cur = c.local + s.generals.filter((x) => x.at === c.id && x.faction === fid && !x.captive).reduce((a, x) => a + x.retinue, 0);
          if (cur < cap * 0.8 && f.gold > 900) {
            const n = Math.min(Math.round((cap - cur) * 0.35), Math.floor((f.gold - 400) / 0.45), Math.floor(c.pop * 0.012));
            if (n > 0) { c.local += n; f.gold -= Math.round(n * 0.45); c.pop -= Math.round(n * 0.2);
              rosterSync(c, "rost", c.local, `loc-${c.id}`); }
          } else if (c.koku < c.kokuMax * 0.92) {
            c.koku = Math.min(c.kokuMax, c.koku + Math.round((c.kokuMax - c.koku) * 0.06 * (0.5 + gen.gov / 100)));
            f.gold -= 140;
          } else { c.def = Math.min(100, c.def + 2); f.gold -= 220; }
        }
      }
      }
      /* ---------------- 政務の段ここまで ---------------- */
      /* 攻められる城へ援軍を集める（上の 城を救う援軍を出す）。軍が動く前に出すので、後詰は敵の軍と
         同じ月送りから支度と道のりを進める（遊ぶ側が急報を受けて援軍を出すのと同じ間合い）。遊ぶ側の軍が攻める城なら、
         物見の報せとして伝える。キャンペーンでは、支度のあいだは外から見えないので、発ったときに伝える（下の 発つ軍） */
      const 後詰の報せ = (fid, 城, 軍, 陣, 刻数) => {
        const 出 = [...new Set([軍.from, ...(軍.出どころ || []).map((q) => q.from)])]
          .map((id) => (s.castles.find((c2) => c2.id === id) || {}).name).filter(Boolean);
        return `${s.factions[fid].name}は${城.name}を救おうと、${出.join("・") || "近くの城"}より`
          + `後詰${fmt(軍.men)}人を発たせた（${陣 === "一陣" ? "一陣・城下の野戦に間に合う見込み" : "二陣・遅れて着く"}`
          + `／${十日 ? `${先の日(刻数)}に着く` : `およそ${刻数}ヶ月`}）。`;
      };
      for (const fid of Object.keys(s.factions)) {
        if (!auto(fid)) continue;
        for (const r of 城を救う援軍を出す(s, fid)) {
          if (十日) continue;
          const 文 = 後詰の報せ(fid, r.城, r.軍, r.陣, r.刻);
          s.chronicle.push({ y: s.year, m: s.month, text: 文 });
          if (r.敵家.includes(s.player)) events.push(`【物見】${文}`);
        }
      }
      /* 下知で引き返している軍の、帰る城が失われていれば、別の城へ向きを変える（govern/gunrei.js） */
      if (十日) 帰り先を検める(s);
      /* 行く手の城が、通れない家の手に渡った軍は、道を採り直すか引き返す（war.js 道を検め直す） */
      for (const 文 of 道を検め直す(s)) events.push(文);
      const arrivals = [];
      /* この月に、どの軍がどの道のどこからどこまでを、どちら向きに通ったか。街道での行き合いを判じるのに使う
         （core/ikiai.js）。帳には残さない */
      const 足取り = new Map();
      const 発つ軍 = [];
      for (const a of s.armies) {
        /* 支度のさなかの軍は、まだ城を出ない（core/toki.js）。そのあいだは、軍の積み荷ではなく城の蔵の米を食う。
           支度が整えば、次に進めるときに歩き出す */
        if (a.支度 > 0) {
          a.支度 -= 1;
          const 居 = s.castles.find((c2) => c2.id === a.at && c2.faction === a.faction);
          if (居) 居.food = Math.max(0, (居.food || 0) - Math.round(a.men * 0.09 * 刻));
          if (a.支度 <= 0) 発つ軍.push(a);
          continue;
        }
        delete a.支度; delete a.運び賃;                          // 城を出た。もう運び賃は戻らない
        let budget = 刻みの足(s, a);
        /* 集結を待つ軍は、仲間のいちばん遅い者に歩を合わせる（GDD 7.4）。

           城ごとに送った援軍が着いた順に当たっては、各個に撃破される。待つと
           決めた軍は足を止め、同じ月送りで着いて一手に束ねられる（着いた味方を束ねる）。
           救う城が揃うより先に落ちると見れば、待たずに進む。

           待ち月 は、待った刻みの数である。キャンペーンでは、待ち始めたときだけ知らせる */
        if (集結を待つか(s, a)) {
          a.待ち月 = (a.待ち月 || 0) + 1;
          budget = 0;
          if (a.faction === s.player && (!十日 || a.待ち月 === 1)) {
            const 的 = s.castles.find((c2) => c2.id === a.待ち合わせ);
            const 居 = s.castles.find((c2) => c2.id === a.path[0]);
            events.push(`${(s.generals.find((x) => x.id === (a.gens || [])[0]) || {}).name || "軍"}の`
              + `${fmt(a.men)}人は${居 ? 居.name + "で" : ""}味方の集結を待っている`
              + `（${的 ? 的.name : "救う城"}へ向かう手勢${十日 ? "" : `・${a.待ち月}ヶ月目`}）。`);
          }
        } else if (a.待ち合わせ) a.待ち月 = 0;
        /* 下知で待つ軍（govern/gunrei.js 待たせる）は、その場に留まる。敵がそこを通れば行き合うので、留まった所を控えておく */
        if (a.待つ && a.path.length > 1) { budget = 0; 足取り.set(a.id, [一足(a.path[0], a.path[1], a.prog, a.prog, 0, 1)]); }
        const 手いっぱい = budget;
        while (budget > 0 && a.path.length > 1) {
          const r = roadBetween(a.path[0], a.path[1]);
          // 蝦夷を知らぬ軍は、そこを進むのに二.六倍の日数がかかる（GDD 7.1）
          const need = (r ? r[2] : 10) / ROAD_SPEED[r ? r[3] : "街道"]
            * 蝦夷の重み(a.faction, a.path[0], a.path[1]);
          const rem = need * (1 - a.prog);
          // 海に乗り出す。渡りきるまで岸に足はつけられぬ（GDD 10章）
          if (r && r[3] === "海路" && a.prog === 0 && !a.seaDone) {
            a.seaDone = true;
            const inter = seaInterception(s, a, "海路");
            /* 遊ぶ側の軍が阻まれたなら、盤の上で船戦をする（GDD 10章）。
               ここでは決着させず、申し送りに積んで月送りを止める。
               画面が受け取り、海戦が終わってから続きを進める。
               見物のときと、他家どうしの海戦は、これまで通りその場で解く。 */
            if (inter && a.faction === s.player && !s.autoPlay) {
              s.seaCall = {
                armyId: a.id, by: inter.by, from: a.path[0], to: a.path[1],
                mine: inter.mine, foe: inter.foe,
              };
              break;
            }
            if (inter) {
              const res = resolveSeaBattle(s, a, inter);
              海戦の沙汰(s, res.win ? a.faction : inter.by, res.win ? inter.by : a.faction);
              const from = nodeById(a.path[0]), to = nodeById(a.path[1]);
              const txt = res.win
                ? `${from.name}と${to.name}の間の海で${s.factions[a.faction].name}が${res.foeName}の水軍を破った（${fmt(res.lost)}人を失う）。`
                : `${from.name}と${to.name}の間の海で${s.factions[a.faction].name}が${res.foeName}の水軍に敗れた（${fmt(res.lost)}人が海に沈んだ）。`;
              s.chronicle.push({ y: s.year, m: s.month, text: txt });
              if (a.faction === s.player || inter.by === s.player) events.push(txt);
              // 敗れれば渡海は成らない（盤の上で戦うときと同じ筋）
              if (!res.win) {
                // 兵も将も国元へ戻す。海の上に置き去りにはしない。
                const home = s.castles.find((c2) => c2.id === a.from);
                if (home) {
                  home.local += Math.max(0, a.local);
                  home.food += Math.max(0, a.food || 0);
                  if (a.rost && a.rost.length) home.rost = [...(home.rost || []), ...a.rost];
                  rosterSync(home, "rost", home.local, `loc-${home.id}`);
                  for (const gid of a.gens) { const x = s.generals.find((q) => q.id === gid); if (x) x.at = home.id; }
                }
                s.campaigns = (s.campaigns || []).filter((c2) => !(c2.armies || []).includes(a.id));
                a.dead = true;
                break;
              }

            }
          }
          const 着く = budget >= rem;
          if (!足取り.has(a.id)) 足取り.set(a.id, []);
          足取り.get(a.id).push(一足(a.path[0], a.path[1], a.prog, 着く ? 1 : a.prog + budget / need,
            1 - budget / 手いっぱい, 着く ? 1 - (budget - rem) / 手いっぱい : 1, a.prog === 0 && a.path[0] === a.from));
          if (着く) {
            budget -= rem; a.prog = 0; a.path.shift(); a.at = a.path[0]; delete a.折り返し;
            a.seaDone = false;                          // 次の区間でまた海に出うる
          } else { a.prog += budget / need; budget = 0; }
        }
        if (a.dead) continue;
        const 前の日数 = a.food / Math.max(1, a.men * 0.09) * 30;
        a.food -= Math.round(a.men * 0.09 * 刻);
        /* 在陣の軍は、自前の兵糧が尽きれば足下の城の蔵から食う（現地調達）。

           落とした城に居座るのだから、蔵を開けさせるのは道理である。ただし
           城の蔵は痩せる。長く居座れば、その城は次の冬を越せなくなる。
           蔵も尽きれば、あとは兵が減っていくだけである。在陣に自ずと限りが出る。 */
        if (a.在陣 && a.food <= 0) {
          const 足下 = s.castles.find((c2) => c2.id === a.在陣 && c2.faction === a.faction);
          if (足下 && 足下.food > 0) {
            const 要 = Math.round(a.men * 0.09 * 刻);
            const 取 = Math.min(足下.food, 要 - a.food);
            足下.food -= 取; a.food += 取;
            if (a.faction === s.player && 月替 && 足下.food < Math.round(a.men * 0.09) * 2) {
              events.push(`${足下.name}に在陣する軍が城の蔵を食っている（残り${fmt(Math.round(足下.food))}石）。`);
            }
          }
        }
        if (a.faction === s.player) {
          const days = Math.round((a.food / Math.max(1, a.men * 0.09)) * 30);
          /* キャンペーンは十日ごとに見るので、尽きたときと月の変わり目、四十五日・十五日を割ったときにだけ知らせる */
          const 割った = [45, 15].some((d) => days < d && 前の日数 >= d);
          if (a.food <= 0) {
            if (月替 || 前の日数 > 0) events.push(`${a.在陣 ? "在陣中" : "進軍中"}の軍の兵糧が尽きた。士気と兵が落ちている。`);
          } else if (days < 45 && (!十日 || 割った)) {
            events.push(`${a.在陣 ? "在陣中" : "進軍中"}の軍の兵糧が残り約${days}日分。補給が切れかけている。`);
          }
        }
        if (a.food <= 0) { a.food = 0; a.men = Math.round(a.men * 0.96 ** 刻); }
        /* 在陣の軍は「着いた軍」ではない。もう着いて、留まっている。
           ここへ入れると毎月あらためて着陣の始末が回り、同じ城を何度も
           攻め落とすことになる。 */
        if (a.path.length === 1 && !a.sieging && !a.在陣) arrivals.push(a);
      }
      /* 下知で引き返した軍が着いた。軍を解き、兵と将と米を城へ戻す（帰った城が囲まれていれば、着いた軍として囲みを衝く） */
      for (const a of 十日 ? arrivals.filter((x) => x.帰陣) : []) {
        const 文 = 帰陣させる(s, a);
        if (文) { events.push(文); arrivals.splice(arrivals.indexOf(a), 1); } else delete a.帰陣;
      }
      /* 討たれた軍を落とす。囲みも一緒に落とさねば、幽霊の軍を指した囲みが
         残り、その城はいつまでも囲まれた扱いになる。 */
      const 討 = new Set(s.armies.filter((a) => a.dead).map((a) => a.id));
      s.armies = s.armies.filter((a) => !a.dead);
      if (討.size) {
        s.sieges = (s.sieges || []).filter((x) => !討.has(x.armyId));
        s.pendingArrivals = (s.pendingArrivals || []).filter((id) => !討.has(id));
      }
      /* 支度を終えた軍が発ったことを伝える（キャンペーン。他家の軍と、遊ぶ側の軍）。支度のあいだは、狙われた家への急報の
         ほかには伝えない（下の 危急の報せ） */
      for (const a of 発つ軍) {
        if (a.dead || !a.target) continue;
        if (!auto(a.faction)) {
          events.push(`${城の名(a.at)}の軍${fmt(a.men)}人が支度を終え、${城の名(a.target)}へ向けて発った（${着く見込み(a)}）。`);
          continue;
        }
        const 城 = a.relief && a.後詰の陣 && s.castles.find((c2) => c2.id === a.relief);
        if (城) {
          const 文 = 後詰の報せ(a.faction, 城, a, a.後詰の陣, 着くまでの刻み(s, a));
          s.chronicle.push({ y: s.year, m: s.month, text: 文 });
          if (s.armies.some((x) => x.target === 城.id && !x.在陣 && x.faction === s.player && !援けに着く(s, x, 城))) events.push(`【物見】${文}`);
        } else if (a.aid) continue;                          // 寄騎は、向かわせたときに伝えてある
        else if (a.at !== a.from) s.chronicle.push({ y: s.year, m: s.month, text: 陣を払う文(a) });
        else if (月替) events.push(出陣の文(a));
        else {
          /* 十日と二十日に発ったよその家の軍は、その日の窓では報せず、月の初めの報せにまとめて載せる。どこかの家が毎回のように
             発つので、窓がそのたびに開いて煩わしかった（自家と味方に関わるものは、急報と使者が別に報せる）。発った日を頭に添える。
             戦国記には、この月で残す */
          const 文 = 出陣の文(a);
          s.chronicle.push({ y: s.year, m: s.month, text: 文 });
          s.よその報せ = [...(s.よその報せ || []), `${先の日(0)}、${文}`];
        }
      }
      /* 敵の軍が着いた城で、まだ支度をしていた軍は、出るのをやめて城を守る（war.js 支度を解いて守る） */
      for (const 文 of 支度を解いて守る(s, arrivals)) events.push(文);
      // 同じ拠点へ着いた本隊と援軍は合流する（GDD 7.3 集結）
      for (const a of [...s.armies]) {
        if (a.aid == null || a.path.length > 1) continue;
        const host = s.armies.find((h) => h !== a && h.at === a.at && h.target === a.target && h.aid == null && h.faction === a.faction);
        if (!host) continue;
        /* 出どころを控える（GDD 7.3）。

           ここを控えていなかったので、陣触れで諸城から催した援軍が本隊へ
           合流した途端に出どころが消え、軍を解くと兵も将も残らず大名の城に
           入った。束ねる筋（war.js の 着いた味方を束ねる）と同じ控えを置く。 */
        if (!host.出どころ) host.出どころ = [{ from: host.from, local: host.local || 0, gens: [...(host.gens || [])] }];
        host.出どころ.push({ from: a.from, local: a.local || 0, gens: [...(a.gens || [])] });
        host.local += a.local; host.men += a.men; host.food += a.food;
        host.gens = [...host.gens, ...a.gens];
        if (a.rost) host.rost = [...(host.rost || []), ...a.rost];
        s.armies = s.armies.filter((x) => x.id !== a.id);
        足取り.set(host.id, [...(足取り.get(host.id) || []), ...(足取り.get(a.id) || [])]);   // 通った道も引き継ぐ（行き合いの判じ）
        // 合流して消える軍が囲んでいれば、その囲みは本隊へ引き継ぐ
        for (const sg of (s.sieges || [])) if (sg.armyId === a.id) sg.armyId = host.id;
        s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== a.id);
        const idx = arrivals.indexOf(a);
        if (idx >= 0) arrivals.splice(idx, 1);
        if (host.faction === s.player || a.aid === s.player) {
          events.push(`${s.factions[a.faction].name}の援軍${fmt(a.men)}人が本隊へ合流した。`);
        }
      }
      /* 囲まれた身内の城に在陣している軍は、囲みを衝く後詰に立つ（GDD 9.2）。

         援軍が先に着いて陣を張り、あとから敵が来て囲みに入った場合、敵の着陣の
         月には城下の野戦（後詰）があるが、その戦に出られなかった軍や、囲みの
         始まった後に着いて陣を張った軍は、城の下に座ったまま囲みを眺めていた。
         着いた軍として捌き直せば、囲む敵との野戦になる。 */
      for (const a of s.armies) {
        if (!a.在陣 || a.sieging || (a.men || 0) < 300) continue;
        const c3 = s.castles.find((y) => y.id === a.在陣);
        const sg3 = c3 && (s.sieges || []).find((y) => y.castleId === c3.id);
        const bes3 = sg3 && s.armies.find((y) => y.id === sg3.armyId);
        if (!bes3 || bes3.faction === a.faction) continue;
        if (underMyBanner(s, a.faction, bes3.faction) || underMyBanner(s, bes3.faction, a.faction)) continue;
        /* 約束のある他家（従属・同盟・不可侵）の城に在陣する軍も、同じに立つ。ただし囲む家とも約束があるなら
           手を出さない。立つときは助勢の印を付ける（core/state.js 援けに着く。印が無いと、その城へ攻め寄せた
           軍として扱われる） */
        const 他家の城 = !(c3.faction === a.faction || underMyBanner(s, a.faction, c3.faction) || underMyBanner(s, c3.faction, a.faction));
        if (他家の城 && (!atPeace(s, a.faction, c3.faction) || atPeace(s, a.faction, bes3.faction))) continue;
        a.在陣 = null; a.在陣待ち = 0; a.relief = c3.id; a.target = c3.id;
        if (c3.faction !== a.faction) a.助勢 = true;
        a.path = [c3.id]; a.prog = 0; a.at = c3.id;
        sg3.relief = a.id;
        if (!arrivals.includes(a)) arrivals.push(a);
      }
      /* 味方が囲んでいる城へ後から着いた軍は、囲んでいる軍に加わる（war.js 囲みに加わる）。
         着いた軍として捌くと、城下の野戦に勝った後で囲みを書き換え、先の軍が取り残される。 */
      for (const q of 囲みに加わる(s)) {
        const idx2 = arrivals.indexOf(q.x);
        if (idx2 >= 0) arrivals.splice(idx2, 1);
        if (q.host.faction === s.player) events.push(q.文);
      }
      /* 街道での行き合い（GDD 9.1。core/ikiai.js）。
         敵どうしの軍が、同じ月に同じ街道を逆の向きに進めば、すれ違うことはない。どこかで行き合い、まず野戦になる。
         勝ったほうがそのまま道を進み、着いていれば城攻めに移る。 */
      s.clashes = [];
      const 行き合い留め = new Set();                 // 野戦の決着がつくまで、城攻めには進ませない
      for (const cl of 行き合いを拾う(s, 足取り)) {
        const [甲, 乙] = 行き合う軍ら(s, cl);
        if (!甲.length || !乙.length) continue;      // この月の先の行き合いに敗れて、もう退いた
        if ((!s.autoPlay && [...甲, ...乙].some((x) => x.faction === s.player))
          || (s.風雲 && 甲.some((x) => 乙.some((y) => 風雲の戦か(s, x, null, y))))) {
          // 遊ぶ側が関わるなら、盤の上で戦う（風雲では、主人公の上司の軍か、主人公の率いる軍がいるとき）
          s.clashes.push(cl);
          for (const x of [...甲, ...乙]) 行き合い留め.add(x.id);
          events.push(`${cl.place}で${側の名(s, 甲)}と${側の名(s, 乙)}の軍が行き合った。野戦になる。`);
          continue;
        }
        // 画面の外なら、その場で解く。負けた軍は退いて s.armies から落ちるので、
        // 末尾で pendingArrivals を組むときに自ずと外れ、城攻めには進まない。
        resolveClash(s, cl);
      }
      /* 盟友からの援軍の要請は、月送りの終いに立てる（下の【急報】と同じ所。core/engun.js 援軍の求めを立てる） */

      /* ---------------- 政務の段（身代金・捕虜・寿命）。月が替わるときだけ ---------------- */
      if (月替) {
      // 相手方から身代金の申し出。こちらが捕らえている武将について月ごとに起こりうる。
      for (const q of s.generals) {
        if (!q.captive || q.captive.by !== s.player || s.ransomOffer) continue;
        /* 滅んだ家からは使者が来ない。
           勢力の記録は盤に残り、金も残ったままなので、城を一つも持たぬ家が
           身代金を申し出ていた。身請けする家がもう無いのだから、話が立たない。 */
        if (!houseAlive(s, q.captive.from)) continue;
        const worth = (q.lead + q.valor + q.wit + q.gov) / 400;
        if (Math.random() > 0.10 + worth * 0.18) continue;
        const cost = ransomCost(s, q);
        const f = s.factions[cost.payer];
        const foodHave = s.castles.filter((c2) => c2.faction === cost.payer).reduce((a, c2) => a + c2.food, 0);
        if (!f || f.gold < cost.gold || foodHave < cost.food) continue;
        s.ransomOffer = { genId: q.id, gold: cost.gold, food: cost.food, rank: cost.rank, from: cost.payer };
        break;
      }
      /* 裁きを待つ捕虜を、年の初めに知らせる（GDD 12.4）。

         心を移した報せは一度きりなので、見落とすとそのまま幾年も留め置かれる。
         一五八八年の記録では四十六人が裁かれぬまま残り、最も長い者（岡部元信）は
         一五五五年から三十三年囚われていた。 */
      if (s.month === 1) {
        const 囚 = s.generals.filter((q) => q.captive && q.captive.by === s.player);
        if (囚.length) {
          const 年数 = (q) => { const y = 囚われた年(q); return y == null ? 0 : s.year - y; };
          const 古 = [...囚].sort((a, b) => 年数(b) - 年数(a))[0];
          events.push(`裁きを待つ捕虜が${囚.length}人いる`
            + `${年数(古) >= 1 ? `（最も長い${古.name}は${年数(古)}年）` : ""}。`
            + `処遇は城の帳の「外交」の捕虜から決められる。`);
        }
      }
      // 滅んだ家の捕虜は、囚われの月を重ねるごとに心をほぐしていく（GDD 12.4）
      for (const q of s.generals) {
        if (!q.captive || !q.captive.ruin) continue;
        q.warLoyal = clamp((q.warLoyal || 0) + 2, 0, 100);
        q.fed = false;                        // 扶持は月に一度
      }
      /* 牧と鉄砲鍛冶の実り（GDD 6.3）。
         年に一度、春に届く。近い城の蓄えへ積む。
         馬も鉄砲も城の蓄えとして数えているのに、その出どころが盤の上に
         無かった。牧を押さえれば騎馬が揃い、鍛冶を抱えれば鉄砲が揃う。 */
      if (s.month === 4) {
        for (const fid of Object.keys(s.factions)) {
          const 馬 = specialBonus(s, fid, "horse"), 砲 = specialBonus(s, fid, "gun");
          if (!馬 && !砲) continue;
          const 城 = s.castles.filter((c) => c.faction === fid);
          if (!城.length) continue;
          const 本 = 城.find((c) => s.generals.some((q) => q.lord && q.at === c.id && q.faction === fid)) || 城[0];
          if (馬) 本.horse = (本.horse || 0) + 馬;
          if (砲) 本.gun = (本.gun || 0) + 砲;
          if (fid === s.player) {
            events.push(`牧と鍛冶より${馬 ? `馬${馬}頭` : ""}${馬 && 砲 ? "・" : ""}${砲 ? `鉄砲${砲}挺` : ""}が${本.name}へ届いた。`);
          }
        }
      }
      // 人は年を取る。春（四月）を年の改まりとし、皆ひとつ齢を加える。
      if (s.month === 4) {
        for (const q of s.generals) q.age = (q.age || 30) + 1;
        // 姫も老いる（齢は生年から数えるので、加えるのは死の判じだけである）
        姫の年送り(s, { 告げる: (t) => events.push(t) });
        for (const q of [...s.generals]) {
          if (風雲で守られるか(s, q)) continue;          // 風雲の主人公は寿命で没しない（大名になれば、キャンペーンの当主と同じ）
          const a = q.age;
          const cap = lifeSpan(q);
          // 史実で没する年が定まっている者は、その年に没する。
          const fated = FATED[q.id] && s.year >= FATED[q.id];
          /* 定めの齢に達すれば必ず没する。それ以前も、老いれば病を得る。

             人の齢は八十を常の限りとする――これが決めであった。ところが
             毎年の病没の目が重すぎて、決めと中身が食い違っていた。

               もとの目　四十八〜一.五分／五十四〜三.五分／六十〜七.五分
                         七十〜十六分／（限りの四年前）〜三十四分
               これだと四十八の者が八十まで生きる見込みは二分三厘しかない。
               六十から七十まで生きる見込みでさえ四割六分――六十代で半数が
               病に倒れる。遊ぶ側の申し出は「柴田勝家が六十で死去した。
               原則は八十まで生きるものだったはず」であった。

             史実で没年の定まっている者（FATED）は、その年に没する。それ以外の
             者が病を得るのは、六十を越えてからとする。目も軽くする。

               六十〜〇.八分／六十五〜一.五分／七十〜二.八分／七十五〜五分
               これで六十の者が八十まで生きる見込みは六割。老いれば危ういが、
               八十まで生きるのが常、という決めのとおりになる。

             史実で病没した者に早く没してほしければ、FATED にその年を書く。
             賽の目を重くするのではなく、名指しで定めるのが筋である。 */
          const reached = fated || a >= cap;
          if (!reached && a < 60) continue;
          const p = reached ? 1
            : a >= 75 ? 0.05 : a >= 70 ? 0.028 : a >= 65 ? 0.015 : 0.008;
          if (Math.random() > p) continue;
          const wasLord = q.lord;
          将を除く(s, q.id);
          if (wasLord) {
            if (q.faction === s.player && !s.autoPlay) {
              // 跡目は当主が選ぶ。誰を立てるかで家中の様相が変わる。
              s.succession = { dead: q, cause: "病没した" };
            } else succeed(s, q, "病没した");
          } else {
            // 家を持つ者は、子が跡を継ぐ（GDD 6.7）
            const h = inheritHouse(s, q);
            if (h) {
              const txt = `${q.name}が病没した（${a}歳）。${h.name}が${houseName(q)}の家を継いだ（禄高${fmt(stipendOf(s, h))}石）。`;
              s.chronicle.push({ y: s.year, m: s.month, text: txt });
              if (q.faction === s.player) events.push(txt);
            } else {
              s.chronicle.push({ y: s.year, m: s.month,
                text: `${q.name}が病没した（${a}歳）。${hasHouse(s, q) ? `${houseName(q)}の家は跡を継ぐ者なく絶えた。` : ""}` });
            }
          }
          if (q.faction === s.player) events.push(`${q.name}が病没した（${a}歳）。`);
        }
      }
      }
      /* ---------------- 政務の段ここまで ---------------- */
      // 城を失った家の軍が残っていれば散らす。
      // 滅んだはずの家が城を攻めてくることのないように。
      for (const fid of [...new Set(s.armies.map((a) => a.faction))]) {
        if (s.castles.some((c) => c.faction === fid)) continue;
        for (const a2 of s.armies.filter((x) => x.faction === fid)) {
          for (const gid of a2.gens) {
            const x = s.generals.find((q) => q.id === gid);
            if (x && !s.castles.some((c) => c.id === x.at)) {
              const near = s.castles[0];
              if (near) x.at = near.id;
            }
          }
        }
        s.armies = s.armies.filter((x) => x.faction !== fid);
        s.sieges = s.sieges.filter((x) => s.armies.some((a3) => a3.id === x.armyId));
        s.campaigns = (s.campaigns || []).filter((x) => x.faction !== fid);
      }
      /* ---------------- 政務の段（官位・橋・一揆・仕官）。月が替わるときだけ ---------------- */
      if (月替) {
      // 官位。五畿を制した者は朝廷より高官に叙せられる（GDD 12.5）
      for (const fid of Object.keys(s.factions)) {
        if (!s.castles.some((c) => c.faction === fid)) continue;
        const cr = courtRank(s, fid);
        const had = (s.courtRanks || {})[fid];
        if (!cr) { if (had) { s.courtRanks = { ...(s.courtRanks || {}), [fid]: null }; } continue; }
        if (had === cr.key) continue;
        s.courtRanks = { ...(s.courtRanks || {}), [fid]: cr.key };
        const f4 = s.factions[fid];
        f4.prestige = clamp((f4.prestige || 50) + cr.prestige, 0, 100);
        const txt = cr.key === "征夷大将軍"
          ? `${f4.name}が畿内より関東までを制し、征夷大将軍に任ぜられた。幕府を開き、天下に号令する。`
          : `${f4.name}が五畿をことごとく制し、朝廷より${cr.key}に叙せられた。`;
        s.chronicle.push({ y: s.year, m: s.month, text: txt });
        events.push(txt);
      }
      /* 落ちたままの橋（core/hashi.js）。防備を上げ直した城は、橋を架け直す。
         防備が下がっていれば、上げ直す起点も下げる */
      for (const c of s.castles) {
        if (!c.落橋 || !橋の普請を見る(c)) continue;
        const txt = `${c.name}の前の川に橋を架け直した（防備が${Math.round(c.def)}まで戻った）。`;
        s.chronicle.push({ y: s.year, m: s.month, text: txt });
        if (c.faction === s.player) events.push(txt);
      }
      // 一揆（GDD 12.5）。国がまとまらず民忠も低い城では、百姓が蜂起する。
      for (const c of s.castles) {
        const grip = provinceGrip(s, c.faction, c.kuni);
        if (grip >= 0.999 || c.min >= 58) continue;
        const p2 = clamp((58 - c.min) / 2400 * (1.4 - grip), 0, 0.012);
        if (Math.random() > p2) continue;
        const lost = Math.round(c.local * (0.06 + Math.random() * 0.08));
        c.local = Math.max(0, c.local - lost);
        c.koku = Math.round(c.koku * 0.97);
        c.min = clamp(c.min - 4, 0, 100);
        const txt = `${c.name}で一揆が起きた。${fmt(lost)}人を失い、田も荒れた。`;
        s.chronicle.push({ y: s.year, m: s.month, text: txt });
        if (c.faction === s.player) events.push(txt);
      }
      // 幼き当主のもとでは家中がまとまらぬ。後見がいれば、その器量が家を支える。
      for (const fid of Object.keys(s.factions)) {
        const lord = s.generals.find((x) => x.faction === fid && x.lord && !x.captive);
        if (!lord || !needsGuardian(lord)) continue;
        const gd = s.generals.find((x) => x.id === lord.guardian && !x.captive);
        // 後見の器量が高ければ揺れは小さい。後見がいなければ大きく揺れる。
        const drift = gd ? clamp(1.4 - (gd.lead + gd.gov) / 150, 0.1, 1.4) : 2.2;
        for (const x of s.generals.filter((q) => q.faction === fid && !q.lord && !q.captive && !q.風雲の主)) {
          if (x.id === lord.guardian) continue;
          if (x.loyal != null) x.loyal = clamp(x.loyal - drift, 0, 100);
        }
        // 他家からも侮られる
        const f3 = s.factions[fid];
        if (f3) f3.prestige = clamp((f3.prestige || 50) - 0.3, 0, 100);
      }
      // 知行と忠誠（GDD 6.1）。禄が器量に見合わなければ、心は離れていく。
      for (const q of s.generals) {
        if (q.captive || q.風雲の主) continue;           // 風雲の主人公は遊ぶ人なので、心は離れない
        const d = loyaltyDrift(q, s);
        /* 一門は禄の多寡で心が離れない。姫を娶った婿も同じである（GDD 6.8）。
           家の内の者であるから、下がるにも底がある。 */
        const 底 = q.一門 ? 70 : 0;
        q.loyal = clamp((q.loyal == null ? 60 : q.loyal) + d, 底, 100);
        if (q.loyal <= 12 && !q.lord) {
          // 出奔。あるいは近隣の家へ走る。
          const near = s.castles.filter((c2) => c2.faction !== q.faction);
          const to = near.length ? near[Math.floor(Math.random() * near.length)] : null;
          if (Math.random() < 0.18) {
            /* 守る将のいない城が近くにあれば、そこに入って自立する（core/jiritsu.js）。 */
            const 拠る = 自立に入る城(s, q);
            if (拠る) {
              const oldF = q.faction;
              const 旧名 = s.factions[oldF].name;
              const nid = 自立する(s, q, 拠る);
              const msg = `${q.name}が${旧名}を出奔し、${拠る.name}に入って自立した（${s.factions[nid].name}）。`;
              s.chronicle.push({ y: s.year, m: s.month, text: msg });
              if (oldF === s.player) events.push(msg);
            } else if (to) {
              const oldF = q.faction;
              q.faction = to.faction; q.at = to.id; q.loyal = 45; q.fief = Math.round(fiefWanted(q, s) * 0.8);
              const msg = `${q.name}が${s.factions[oldF].name}を去り、${s.factions[to.faction].name}に走った。`;
              s.chronicle.push({ y: s.year, m: s.month, text: msg });
              if (oldF === s.player || to.faction === s.player) events.push(msg);
            } else {
              将を除く(s, q.id);
              s.chronicle.push({ y: s.year, m: s.month, text: `${q.name}が出奔した。` });
              if (q.faction === s.player) events.push(`${q.name}が出奔した。`);
            }
          } else if (q.faction === s.player) {
            events.push(`${q.name}の心が離れつつある（忠誠${忠誠(q)}）。知行を見直すべきである。`);
          }
        }
      }
      // 捕虜は日を重ねるごとに旧主への思いが薄れる（GDD 12.3）
      for (const q of s.generals) {
        if (!q.captive) continue;
        const home = s.factions[q.captive.from];
        if (!home || !s.castles.some((c2) => c2.faction === q.captive.from)) {
          /* 旧主が滅んだ。帰る家はもうない。

             かつては、この場で捕らえた家の者にしていた。だがそれでは、
             旧主と血を分けた一門も、忠義の篤い者も、問答無用で家臣になる。
             捕虜の一覧からも消えるので、遊ぶ側からは「捕虜がいなくなった」と映る。

             家が絶えたからといって、心まで移るわけではない。
             身は囚われたまま、扶持を与え、月を重ねて心が開くのを待つほかない。
             降るかどうかは、ほかの捕虜と同じ関門（登用の可否）を通す（GDD 12.4）。 */
          if (!q.captive.ruin) {
            q.captive = { ...q.captive, ruin: true };
            q.lord = false;                        // 家が絶えれば当主の座もない
            q.warLoyal = q.warLoyal || 0;
            const 文 = `${q.name}は旧主を失い、${s.factions[q.captive.by].name}の手に残された。`;
            s.chronicle.push({ y: s.year, m: s.month, text: 文 });
            if (q.captive.by === s.player) events.push(`捕虜の${q.name}は旧主を失った。処遇を決められる。`);
          }
          // 拠り所を失えば、旧主への思いは早く薄れる
          q.loyal = clamp((q.loyal == null ? 60 : q.loyal) - 1.6, 0, 100);
          if (q.loyal <= 40 && !q.captive.ready) {
            q.captive.ready = true;
            if (q.captive.by === s.player) events.push(`捕虜の${q.name}が心を移した。登用できる。`);
          }
          continue;
        }
        // 旧主との縁。厚ければ忠誠は下がりにくく、薄ければ早く離れる。
        if (q.captive.bond == null) {
          q.captive.bond = q.loyal >= 78 ? 1 : q.loyal <= 45 ? -1 : 0;
        }
        const step = q.captive.bond > 0 ? 0.5 : q.captive.bond < 0 ? 1.8 : 1;
        q.loyal = clamp((q.loyal == null ? 60 : q.loyal) - step, 0, 100);
        if (q.loyal <= 40 && !q.captive.ready) {
          q.captive.ready = true;
          if (q.captive.by === s.player) events.push(`捕虜の${q.name}が心を移した。登用できる。`);
        }
      }
      /* 心を移した捕虜は、みずから仕官を願い出る（GDD 12.4・core/capture.js 仕官を願えるか）。
         遊ぶ家の捕虜は願いの札を出し、他家の捕虜は他家がそのまま召し抱える。 */
      for (const q of s.generals) {
        if (!q.captive || !仕官を願えるか(s, q)) continue;
        if (Math.random() > 0.3) continue;
        if (q.captive.by === s.player) {
          if (s.仕官の願い || s.ransomOffer) continue;
          s.仕官の願い = { genId: q.id, y: s.year, m: s.month };
          events.push(`捕虜の${q.name}が仕官を願い出た。`);
        } else if (s.factions[q.captive.by]) {
          const 旧 = (s.factions[q.captive.from] || {}).name || "";
          他家が召し抱える(s, q);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `捕虜の${q.name}が${s.factions[q.faction].name}に仕えた${旧 ? `（旧${旧}）` : ""}。` });
        }
      }
      }
      /* ---------------- 政務の段ここまで ---------------- */
      // 他家も寄騎を出す。一城の兵だけでは堅い城は落ちない。
      for (const a of s.armies) {
        if (!auto(a.faction) || a.aid) continue;
        if (風雲の主の軍か(s, a)) continue;                // 風雲の主人公の軍の加勢は、出陣のとき遊ぶ人が決める
        if (a.reinforced || a.path.length > 1) continue;
        a.reinforced = true;
        const tgt = s.castles.find((c2) => c2.id === a.target);
        if (!tgt) continue;
        const dg3 = s.generals.filter((x) => x.at === tgt.id && x.faction === tgt.faction && !x.captive);
        const need = (tgt.local + dg3.reduce((t2, x) => t2 + x.retinue, 0)) * 1.5 - a.men;
        if (need <= 0) continue;
        let sent = 0;
        for (const c2 of s.castles.filter((x) => x.faction === a.faction && x.id !== a.from && !風雲の主の城か(s, x))) {
          if (sent >= need) break;
          const gs = s.generals.filter((x) => x.at === c2.id && x.faction === a.faction && !x.captive && !x.風雲の主);
          const spare = c2.local + gs.reduce((t2, x) => t2 + x.retinue, 0) - minGarrison(c2);
          if (spare < 400 || !gs.length) continue;
          const take = [...gs].sort((x, y2) => y2.lead - x.lead).slice(0, 1);
          const send = Math.min(Math.round(spare * 0.6), c2.local);
          if (send < 200) continue;
          // 他家の領を素通りしては行けない。道が無ければ出さない（GDD 7.1）
          const 道 = 寄せる道(s, a.faction, c2.id, a.target, 軍の道(s, a.faction, c2.id, a.target));   // 負ける海は渡らない
          if (!道) continue;
          c2.local -= send;
          for (const t2 of take) t2.at = null;
          const tk = rosterTake(c2.rost || newRoster(c2.local + send, `loc-${c2.id}`), send);
          c2.rost = tk.rest;
          s.armies.push(支度を付ける(s, {
            id: 軍の名(s, "r"), faction: a.faction, from: c2.id,
            gens: take.map((x) => x.id), local: send, localTrain: c2.localTrain, rost: tk.taken,
            men: send + take.reduce((t2, x) => t2 + x.retinue, 0), at: c2.id,
            path: 道, prog: 0, food: Math.round(send * 0.6),
            target: a.target, aid: a.faction,
          }));
          sent += send;
        }
        if (sent > 0) s.chronicle.push({ y: s.year, m: s.month,
          text: `${s.factions[a.faction].name}が${tgt.name}攻めへ寄騎${fmt(sent)}人を向かわせた。` });
      }
      // 他家の包囲を進める。放っておくと囲んだまま何年も動かない。
      for (const sg2 of [...s.sieges]) {
        const bes = s.armies.find((x) => x.id === sg2.armyId);
        const cs = s.castles.find((x) => x.id === sg2.castleId);
        if (!bes || !cs || 行き合い留め.has(bes.id)) continue;      // 行き合いの野戦の決着が先である
        /* 旗頭に預けた手勢の囲みは、旗頭が捌く（GDD 6.4）。

           遊ぶ側の申し出は「旗頭による自動合戦でも、城攻めは今のところ遊ぶ側が
           しなければならない。城攻めも自動化して結果だけ示してほしい」であった。
           方面軍を預けたのだから、城の攻め口まで大名が決める謂れはない。
           ただし自家の城が囲まれているときは守りの戦だから、大名が采配を執る。 */
        const 旗頭に任せた囲み = !!bes.旗頭 && bes.faction === s.player && cs.faction !== s.player;
        /* 守りを旗頭に預けた城が囲まれているときも、受けは旗頭が執る（GDD 6.4）。
           遊ぶ側の申し出は「旗頭の城が攻められた場合でも、プレイヤーが防戦と
           防御側で城攻めをしなければならない。これも旗頭が対応するように」であった。 */
        const 守りを任せた囲み = cs.faction === s.player && !!守りを旗頭に任せるか(s, cs, bes);
        if (!s.autoPlay && !旗頭に任せた囲み && !守りを任せた囲み
          && (bes.faction === s.player || cs.faction === s.player)) {
          /* 遊ぶ人が自ら守る城を囲む敵も、兵糧が尽きれば囲みを解く（キャンペーンだけ。采配どうしの囲みの、下の決まりと同じ）。
             もとはここで素通りしていたので、兵糧が尽きても囲んだまま動かなかった */
          if (!s.風雲 && bes.faction !== s.player && !((bes.food || 0) > 0)) {
            const 兵 = bes.men;
            withdrawArmy(s, bes);
            s.sieges = s.sieges.filter((x) => x !== sg2);
            const 文 = `${s.factions[bes.faction].name}の軍${fmt(兵)}人は兵糧が尽き、${cs.name}の囲みを解いて引き揚げた。`;
            s.chronicle.push({ y: s.year, m: s.month, text: 文 });
            events.push(文);
            for (const 文2 of 後続を引き揚げる(s, bes, cs.id, "の囲みを解いた")) events.push(文2);
          }
          continue;
        }
        /* 風雲：主人公の軍の囲みと、主人公の籠る城の囲みは、遊ぶ人が囲みの帳で一月ずつ決める（ui/MapScreen.jsx。
           キャンペーンで遊ぶ側の囲みを月送りが捌かないのと同じ）。主人公が留守の城は、これまでどおり月送りが捌く */
        if (s.風雲 && (風雲の主の軍か(s, bes) || 風雲の主の籠る城か(s, cs))) continue;
        // 試走では自家の包囲も自動で進める
        囲みを進める(s, sg2);
        const 囲みの間 = 十日 ? 囲みの長さ(s, sg2) : `${sg2.months}ヶ月`;
        /* 付城（core/tsukejiro.js）。二月囲んで落ちなければ、蓄えのある寄せ手は付城を築く（金は、ひと月ぶんの四倍より多く
           持つときだけ）。賽は振らない（振れば他の出来事の目がずれる） */
        if (sg2.months >= 2 && (sg2.付城 || 0) < 付城の限り && 付城を築けるか(s, sg2, bes).ok
          && (s.factions[bes.faction] || {}).gold > 付城の手間(s, bes) * 4 * 月の刻み(s)) {
          const r = 付城の普請(s, sg2, bes);
          if (r.ok && r.成) s.chronicle.push({ y: s.year, m: s.month,
            text: `${s.factions[bes.faction].name}が${cs.name}の囲みに付城を築いた（${r.数}つ目）。` });
        }
        // 囲みが長引けば城は痩せる。守り手が回復し続けて落ちない、という膠着を防ぐ。
        if (sg2.months >= 3) {
          cs.def = Math.max(10, cs.def - 1.5 * 刻);
          cs.localTrain = Math.max(25, cs.localTrain - 1.5 * 刻);
          cs.local = Math.max(0, cs.local - Math.round(cs.local * 0.03 * 刻));
          if (sg2.months >= 6 && Math.random() < 刻みの目(s, 0.12)) {
            const turn = s.generals.filter((x) => x.at === cs.id && x.faction === cs.faction && !x.captive && !x.lord)
              .sort((a2, b2) => (a2.loyal || 60) - (b2.loyal || 60))[0];
            if (turn && (turn.loyal || 60) < 55) {
              s.chronicle.push({ y: s.year, m: s.month, text: `${cs.name}の${turn.name}が城を開いて寝返った。` });
              sackCastle(s, cs, bes, false);
              continue;
            }
          }
        }
        const dg2 = s.generals.filter((x) => x.at === cs.id && x.faction === cs.faction && !x.captive);
        const dMen2 = cs.local + dg2.reduce((a, x) => a + x.retinue, 0);
        /* 囲みに並ぶ他家の加勢（core/engun.js。キャンペーンだけ）。囲む軍と同じだけ食い、強攻にも加わって同じ割で損を負う */
        const 加勢 = 囲みの加勢ら(s, cs), 寄せ手の兵 = 加勢.reduce((t, a) => t + a.men, bes.men);
        /* 預けた城が囲まれていることは、毎月知らせる（キャンペーンは囲まれた初めと、月の変わり目）。
           任せたからといって黙っていては、気づいたときには落ちている。 */
        if (守りを任せた囲み && (月替 || 囲みの刻み(s, sg2) === 1)) {
          const 守旗0 = 守りの寄親(s, cs);
          events.push(`【方面軍】${cs.name}が${s.factions[bes.faction].name}に囲まれている`
            + `（${守旗0 ? 守旗0.name : "方面軍"}の受け持ち・囲み${囲みの間}`
            + `／城方${fmt(dMen2)}人・寄せ手${fmt(寄せ手の兵)}人）。`);
        }
        // 兵糧を削り、頃合いを見て攻めかかる。付城があれば兵糧の入る道が細り、減りが速い
        /* 囲みの食い（core/kakomi.js）。采配どうしの囲みの締めは六割とみて、付城の締めを足す */
        cs.food = Math.max(0, cs.food - Math.round(囲みの食い(cs, 0.6 + 付城の締め(sg2)) * 刻));
        cs.min = Math.max(0, cs.min - 5 * 刻);
        bes.food -= Math.round(bes.men * 0.09 * 刻);
        for (const a of 加勢) a.food = Math.max(0, (a.food || 0) - Math.round(a.men * 0.09 * 刻));
        /* 城が開くのは兵糧が尽きたときだけ（民心では開かない。ui/MapScreen.jsx 兵糧攻めのひと月） */
        if (cs.food <= 0) {
          const 守旗 = 守りを任せた囲み ? 守りの寄親(s, cs) : null;
          sackCastle(s, cs, bes, false);
          if (守旗) {
            events.push(`【方面軍】${cs.name}は兵糧が尽きて開き、${s.factions[bes.faction].name}の手に渡った`
              + `（${守旗.name}の受け持ち・囲み${囲みの間}）。`);
          }
          if (旗頭に任せた囲み) {
            const 旗4 = s.generals.find((x) => x.id === bes.旗頭);
            events.push(`【方面軍】${cs.name}は兵糧が尽きて開いた（${旗4 ? 旗4.name : "方面軍"}の差配・`
              + `囲み${囲みの間}）。手勢${fmt(bes.men)}人はそのまま城下に在陣する。`);
          }
          continue;
        }
        if (bes.food <= 0) {                                  // 兵糧が尽きれば囲みを解く
          const 旗5 = 旗頭に任せた囲み && s.generals.find((x) => x.id === bes.旗頭);
          const 兵5 = bes.men;
          const 帰5 = withdrawArmy(s, bes);                   // 出陣元が奪われていても自領へ戻す
          s.sieges = s.sieges.filter((x) => x !== sg2);
          s.chronicle.push({ y: s.year, m: s.month, text: `${s.factions[bes.faction].name}は${cs.name}の囲みを解いた。` });
          for (const 文 of 後続を引き揚げる(s, bes, cs.id, "の囲みを解いた")) events.push(文);
          if (旗頭に任せた囲み) {
            events.push(`【方面軍】兵糧が尽き、${旗5 ? 旗5.name : "方面軍"}は${cs.name}の囲みを解いた`
              + `（${fmt(兵5)}人が${帰5 ? 帰5.name : "自領"}へ帰陣）。`);
          }
          continue;
        }
        /* 数で押せるなら強攻する（城方の三.五倍以上。core/kakomi.js 強攻に出るか）。同じ城への強攻は、前の強攻から
           三十日をあける（core/toki.js）。落ちるかどうかは、盤の上の城攻めと同じ見込みで決める（同じ 強攻の見込み）。
           もとは二.七倍を超えれば月に四割五分の目で、さらに前は一.六倍で攻めかかっていた。一.六倍のころは、そのたびに
           城兵を四割ずつ削って、百五十を割れば落としていた――一.六倍の寄せ手が、数か月のうちに
           どの城も落とせた。損は、落とせば寄せ手が一割から一割八分、しくじれば一割五分から二割三分
           （見込みが低いほど重い）。城方は、しくじらせても一割五分を失う。出城は寄せ手に横矢を浴びせる */
        /* 率いる将が優れていれば、そのぶん少ない兵で押せる（core/shussei.js 将の利）。
           しくじったときの損は、もとは二割から三割であったが、一割五分から二割三分に改めた
           （engine.js 日の引き際――上田合戦の徳川勢（七千余とされる）の討たれた者は、真田信幸の書状に
           千三百余、『三河物語』では三百ほどとする解説もある。この盤では、強攻に敗れた寄せ手は囲みに移る） */
        const 押す比 = 城を押す比(s, [bes, ...加勢], dMen2);
        /* 風雲モード：主人公の上司が寄せ手にいるか、囲まれた城に籠っている強攻は、ここで裁かずに積み、
           地図画面が城の盤を開いて主人公を足軽として出す（ui/MapScreen.jsx 風雲の城攻め）。攻めかかる目安は
           二倍のまま（core/kakomi.js 盤で戦う強攻の比） */
        const 盤で戦う = !!s.風雲 && 風雲の城攻めか(s, bes, cs);
        if (強攻に出るか(s, 押す比, !!cs.出城, 盤で戦う, sg2)) {
          強攻を記す(s, sg2);
          if (盤で戦う) {
            s.風雲の城攻め = [...(s.風雲の城攻め || []), { castleId: cs.id, armyId: bes.id }];
            continue;
          }
          const 見込 = 強攻の見込み(押す比, !!cs.出城);
          const 落ちる = Math.random() < 見込;
          const 損の割 = (兵) => Math.round(兵 * ((落ちる ? 0.10 : 0.15) + 0.08 * (1 - 見込)) * (cs.出城 ? 1.2 : 1));
          const 主の損 = 損の割(bes.men);
          const dL = Math.round(cs.local * (落ちる ? 0.6 : 0.15));
          軍の損を分ける(s, bes, 主の損);
          let aL = 主の損;
          for (const a of 加勢) { const 損 = 損の割(a.men); aL += 損; 軍の損を分ける(s, a, 損); }
          cs.local = Math.max(0, cs.local - dL);
          const 文 = `${s.factions[bes.faction].name}が${cs.name}へ攻めかかった`
            + `（攻${fmt(aL)}人・守${fmt(dL)}人を失う）。`;
          s.chronicle.push({ y: s.year, m: s.month, text: 文 });
          if (守りを任せた囲み) {
            const 守旗2 = 守りの寄親(s, cs);
            events.push(`【方面軍】${cs.name}が寄せ手を受けた`
              + `（${守旗2 ? 守旗2.name : "方面軍"}の受け持ち／城方${fmt(dL)}人・寄せ手${fmt(aL)}人を失う`
              + `／囲み${囲みの間}）。`);
          }
          if (旗頭に任せた囲み) {
            const 旗2 = s.generals.find((x) => x.id === bes.旗頭);
            events.push(`【方面軍】${旗2 ? 旗2.name : "方面軍"}が${cs.name}へ攻めかかった`
              + `（味方${fmt(aL)}人・城方${fmt(dL)}人を失う／囲み${囲みの間}）。`);
          }
          if (落ちる) {
            const 守旗3 = 守りを任せた囲み ? 守りの寄親(s, cs) : null;
            sackCastle(s, cs, bes, true);
            if (守旗3) {
              events.push(`【方面軍】${cs.name}が攻め落とされた（${守旗3.name}の受け持ち）。`);
            }
            if (旗頭に任せた囲み) {
              const 旗3 = s.generals.find((x) => x.id === bes.旗頭);
              events.push(`【方面軍】${cs.name}を攻め落とした（${旗3 ? 旗3.name : "方面軍"}の差配）。`
                + `城に残った兵${fmt(cs.local)}人。手勢${fmt(bes.men)}人はそのまま城下に在陣する。`);
            }
          }
        }
      }
      // 後詰。囲みが緩ければ、城方の勢力が救援を差し向ける（GDD 9.2）
      for (const sg2 of s.sieges) {
        const cs = s.castles.find((x) => x.id === sg2.castleId);
        const bes = s.armies.find((x) => x.id === sg2.armyId);
        if (!cs || !bes || sg2.relief) continue;
        /* 包囲率。遊ぶ側の囲みは月の決めで測ってある（付城の締めも入る）。
           采配同士の囲みは六十とみて、付城の締めを足す */
        const enc = (sg2.enc == null ? 60 + 付城の締め(sg2) * 100 : sg2.enc) / 100;
        if (enc > 0.75) continue;                       // 固く囲まれていれば入れない
        if (Math.random() > 刻みの目(s, 0.55 * (1 - enc))) continue;
        const from = s.castles.filter((c2) => c2.faction === cs.faction && c2.id !== cs.id && !風雲の主の城か(s, c2))
          .map((c2) => ({ c2, p: 軍の道(s, c2.faction, c2.id, cs.id) })).filter((x) => x.p)
          .sort((a, b) => a.p.length - b.p.length)[0];
        if (!from) continue;
        const fg = s.generals.filter((x) => x.at === from.c2.id && x.faction === from.c2.faction && !x.captive && !x.風雲の主);
        const avail = from.c2.local + fg.reduce((a, x) => a + x.retinue, 0) - minGarrison(from.c2);
        if (avail < 500 || !fg.length) continue;
        const take = [...fg].sort((a, b) => b.lead - a.lead).slice(0, 2);
        const send = Math.min(Math.round(avail * 0.6), from.c2.local);
        if (send < 200) continue;
        from.c2.local -= send;
        for (const t of take) t.at = null;
        const rid = 軍の名(s, "f");
        const 後 = 支度を付ける(s, {
          id: rid, faction: cs.faction, from: from.c2.id, gens: take.map((x) => x.id),
          local: send, localTrain: from.c2.localTrain,
          rost: (() => { const tk = rosterTake(from.c2.rost || newRoster(from.c2.local + send, `loc-${from.c2.id}`), send); from.c2.rost = tk.rest; return tk.taken; })(),
          men: send + take.reduce((a, x) => a + x.retinue, 0), at: from.c2.id,
          path: from.p, prog: 0, food: Math.round(send * 0.6), target: cs.id, relief: cs.id,
        });
        s.armies.push(後);
        sg2.relief = rid;
        /* キャンペーンの他家の後詰は、発ったときに伝える（上の 発つ軍） */
        if (十日 && auto(cs.faction)) 後.後詰の陣 = "二陣";
        else events.push(`${s.factions[cs.faction].name}が${cs.name}へ後詰を差し向けた（${from.c2.name}より${fmt(send)}人`
          + `${十日 ? `・${着く見込み(後)}` : ""}）。`);
      }
      /* ---------------- 政務の段（他家の内政・預けた城の内政・惣無事令・天下分け目）。月が替わるときだけ ---------------- */
      if (月替) {
      /* 他家も国を治める。捨て置くと兵も石高も増えず、天下の形がいつまでも動かない。

         遊ぶ側の城のうち、差配を寄親に預けたものも同じ手で治める（GDD 6.4）。
         大名がいちいち下知せずとも、寄親の差配で開墾・治水・徴募・訓練が進む。
         これが寄騎を与えることの利である。

         使ってよい額は「預け高」で縛る。財布は家に一つのままで、金そのものは
         動かさない――予算とは承認であって、口座を分けることではない。 */
      const 預け帳 = new Map();
      for (const v of 預け高(s, s.player)) 預け帳.set(v.親.id, { 残: v.預け, 使: 0, 親: v.親, 石: 0, 兵: 0 });
      for (const fid of Object.keys(s.factions)) {
        const 委任あり = fid === s.player && 預け帳.size > 0;
        if (!auto(fid) && !委任あり) continue;
        const f2 = s.factions[fid];
        for (const c of s.castles.filter((x) => x.faction === fid && !風雲の主の城か(s, x))) {   // 風雲の主人公の城の内政は遊ぶ人が
          /* 遊ぶ側の城は、差配を預けたものだけを采配が治める。
             自ら見る城には手を出さない。 */
          let 蔵 = null;
          if (fid === s.player) {
            const 親 = 城の寄親(s, c);
            if (!親) continue;
            蔵 = 預け帳.get(親.id);
            if (!蔵 || 蔵.残 <= 0) continue;
          }
          if (s.sieges.some((sg) => sg.castleId === c.id)) continue;   // 囲まれた城では何もできない
          const gens2 = s.generals.filter((x) => x.at === c.id && x.faction === fid && !x.captive);
          const gov2 = gens2.length ? Math.max(...gens2.map((x) => x.gov)) : 50;
          /* 預けた城では、兵を満たすのが先である（GDD 6.4）。

             遊ぶ側の申し出は「旗頭の政務は最優先が兵数。まず兵数をマックスにし、
             その上で富国の各政策を行い、次に調略」であった。方面を預かる者の
             第一の務めは、いつでも出られる兵を揃えておくことである。田を拓くのは
             その次でよい。

             兵が満ちるまでは、預け高を開墾・治水・築城へ回さない。満ちた城から
             順に富国に移る。調略は、受け持ちの城がみな満ちてから（下の
             旗頭の調略 を見よ）。 */
          const 器 = troopCap(c, f2.mobilization, s);
          const いまの兵 = c.local + gens2.reduce((a, x) => a + x.retinue, 0);
          const 兵が満ちた = いまの兵 >= 器 * 0.98;
          if (蔵) { 蔵.欠け = (蔵.欠け || 0) + Math.max(0, 器 - いまの兵); }
          /* 費えを払う。委任した城では、預け高の残りからも引く。
             残りが足りねば、その手は打たない。 */
          const 払える = (額) => (!蔵 ? f2.gold >= 額 : 蔵.残 >= 額 && f2.gold >= 額);
          const 払う = (額) => { f2.gold -= 額; if (蔵) { 蔵.残 -= 額; 蔵.使 += 額; } };
          // 開墾と治水
          /* 内政の手を打つ繁さは当主の政治で決まる（GDD 6.2）。
             政治に長けた大名の領は年ごとに肥え、疎い大名の領は痩せたままになる。 */
          if ((!蔵 || 兵が満ちた)
            && f2.gold > 400 && 払える(180) && Math.random() < 治めの腰(s, fid, 0.5) * lv(s).aiGrow) {
            const room = c.kokuMax - c.koku;
            const 前石 = c.koku;
            if (room > c.kokuMax * 0.04) {
              c.koku += Math.round(room * 0.12 * (0.5 + gov2 / 100) * lv(s).aiGrow); 払う(140);
            } else {
              const cap2 = c.kokuCap || c.kokuMax;
              const add = Math.min(Math.max(0, cap2 - c.kokuMax), Math.round(c.kokuMax * 0.03 * (0.5 + gov2 / 100)));
              if (add > 0) { c.kokuMax += add; 払う(180); }
            }
            if (蔵) 蔵.石 += c.koku - 前石;
          }
          // 徴募
          const cap = 器;
          const cur = いまの兵;
          // 一国を丸ごと押さえたら竿を入れる。国を治める者の当然の務めである。
          if (!蔵 && (!f2.kenchiTried || s.month === 4)) {   // 竿入れは家の差配。預けた城では行わない
            for (const kuni of provincesHeld(s, fid)) {
              if (kenchiDone(s, kuni)) continue;
              const cost2 = kenchiCost(s, kuni);
              if (f2.gold < cost2.gold * 1.6) continue;
              const gov3 = Math.max(60, ...s.generals.filter((x) => x.faction === fid && !x.captive).map((x) => x.gov));
              f2.gold -= cost2.gold;
              const r2 = runKenchi(s, fid, kuni, gov3);
              s.chronicle.push({ y: s.year, m: s.month,
                text: `${f2.name}が${kuni}に竿を入れた。石高が${fmt(r2.before)}石より${fmt(r2.after)}石に改まった。` });
              break;
            }
            f2.kenchiTried = true;
          }
          /* 兵は養うもの。限度いっぱいまで抱えると国が痩せ、城が難攻不落になって
             天下が凍る――采配の家はそこまで抱えない。

             ただし預けた城は別である。方面を預かる者には「まず兵を満たせ」と
             命じてあるのだから、器いっぱいまで抱える。 */
          const want = 蔵 ? cap : Math.round(cap * 0.7);
          if (f2.gold > 700 && cur < want) {
            const 出せる = 蔵 ? Math.floor(蔵.残 / 0.45) : Infinity;
            const n = Math.max(0, Math.min(want - cur, Math.floor((f2.gold - 500) / 0.45),
              Math.floor(c.pop * 0.010), 出せる));
            if (n > 60) {
              c.local += n; 払う(Math.round(n * 0.45));
              rosterSync(c, "rost", c.local, `loc-${c.id}`);
              c.pop -= Math.round(n * 0.2);
              if (蔵) 蔵.兵 += n;
            }
          }
          if (Math.random() < 0.25) c.localTrain = Math.min(100, c.localTrain + 2);
        }
      }
      /* 預けた者の報せ（GDD 6.4）。任せたのだから細かくは出さず、
         月に一行――何城を預かり、いくら預けていくら使い、何を成したか。 */
      for (const v of 預け帳.values()) {
        if (!v.使 && !v.石 && !v.兵) continue;
        const 城数 = 差配を預けた城(s, s.player).filter((c) => (城の寄親(s, c) || {}).id === v.親.id).length;
        events.push(`${v.親.name}が${城数}城を差配（預け${fmt(v.残 + v.使)}貫のうち${fmt(v.使)}貫を用い、`
          + `石高${v.石 > 0 ? `+${fmt(Math.round(v.石))}石` : "は据え置き"}`
          + `${v.兵 > 0 ? `・兵+${fmt(v.兵)}人` : ""}）。`);
      }
      // 家ごとに方針を見直す（GDD 13.2）
      for (const fid of Object.keys(s.factions)) {
        if (!auto(fid)) continue;
        reviewAim(s, fid);
        /* 姫の采配（GDD 6.8）。年に一度、家ごとに一手だけ。
           己より大きい隣家を恐れれば縁を結びに行き、恐れる相手がなければ
           家中を固める。遊ぶ側への輿入れは、こちらから決めず縁談として申し込む。 */
        if (s.month === 4) {
          姫の采配(s, fid, {
            // 事の記録は姫の側で戦国記に残す。ここでは遊ぶ側に関わるものだけ報せる。
            告げる: (t) => { if (t.includes(s.factions[s.player].name)) events.push(t); },
            申し込む: (談) => {
              // 縁談は一度に一つだけ受け付ける。返事をするまで次は来ない。
              if (!s.縁談) { s.縁談 = 談; events.push(`${s.factions[談.fid].name}より縁談の申し入れがあった。`); }
            },
          });
        }
        const fa = s.factions[fid];
        /* 鉄甲船を造る（GDD 10.5）。天正六年よりのち、湊を持ち、蓄えのある家は
           鉄を張った大船を仕立てる。賽は振らない（振れば他の出来事の目がずれる）。
           金がかかるので、蓄えの薄い家は手を出せない。 */
        if (s.year >= 鉄甲.始まりの年 && fa.gold > 2600 && (fa.鉄甲船 || 0) < 鉄甲.限り) {
          const 湊城 = s.castles.filter((c2) => c2.faction === fid)
            .find((c2) => 鉄甲船を造れるか(s, c2).ok);
          if (湊城) {
            const 匠 = s.generals.filter((q) => q.at === 湊城.id && q.faction === fid && !q.captive)
              .sort((a, b) => b.gov - a.gov)[0];
            const r = 鉄甲船の普請(s, 湊城, 匠);
            if (r.ok && r.成) {
              s.chronicle.push({ y: s.year, m: s.month,
                text: `${湊城.name}で${fa.name}が鉄甲船を一艘仕立てた（${r.数}艘目）。` });
            }
          }
        }
        /* 出城の普請（core/demaru.js）。蓄えの厚い家は、本拠の大手の前に出城を築く。
           賽は振らない（鉄甲船と同じ理由）。防備の低い本拠（五十五より下）には築かない
           ――守りの薄い城の前に出城を張り出しても、先に本の城が落ちる */
        if (fa.gold > 3200) {
          const 当主 = s.generals.find((q) => q.faction === fid && q.lord && !q.captive);
          const 本拠 = 当主 && s.castles.find((c2) => c2.id === 当主.at && c2.faction === fid);
          if (本拠 && !本拠.出城 && 本拠.def >= 55 && 出城を築けるか(s, 本拠).ok) {
            const 匠 = s.generals.filter((q) => q.at === 本拠.id && q.faction === fid && !q.captive)
              .sort((a, b) => b.gov - a.gov)[0];
            const r = 出城の普請(s, 本拠, 匠);
            if (r.ok && r.成) {
              s.chronicle.push({ y: s.year, m: s.month,
                text: `${fa.name}が${本拠.name}の大手の前に出城を築いた。` });
            }
          }
        }
        /* 外交と調略（GDD 12.1 / 11.2）。他家も遊ぶ側と同じ手を打つ。
           膝を屈し、従え、誼を通じ、旗を翻し、狙う城へ手の者を入れる。
           報せに出すのは、遊ぶ側に関わるものだけである。 */
        {
          const 我 = s.factions[s.player] ? s.factions[s.player].name : "";
          const 関 = (t) => t.includes(我);
          外交の采配(s, fid, {
            告げる: (t) => { if (関(t)) events.push(t); },
            申し入れる: (申) => {
              /* 他家からの申し入れは、一度に一つだけ受け付ける。
                 返事をするまで次は来ない（返事を待たずに勝手には結ばれない）。 */
              if (!s.申し入れ) {
                s.申し入れ = 申;
                events.push(`${s.factions[申.fid].name}より「${申.key}」の申し入れがあった。`);
              }
            },
          });
          調略の采配(s, fid, { 告げる: (t) => { if (関(t)) events.push(t); } });
          /* 海で行き詰まった家は、まず水軍を調える（第三試作版）。ほかの特殊勢力との誼は、そのあと */
          if (!水軍衆の采配(s, fid, { 告げる: (t) => { if (関(t)) events.push(t); } })) {
            特殊勢力の采配(s, fid, { 告げる: (t) => { if (関(t)) events.push(t); } });
          }
        }
        // 気性ごとの振る舞い
        if (fa.temper === "陰謀" && fa.aim && fa.gold > 500 && Math.random() < 0.3 * lv(s).aiPlot) {
          const t = s.castles.find((c2) => c2.id === fa.aim.target);
          if (t) {
            fa.gold -= 220;
            t.min = Math.max(0, t.min - 3);
            for (const x of s.generals.filter((q) => q.at === t.id && q.faction === t.faction && !q.captive && !q.風雲の主)) {
              x.loyal = Math.max(0, (x.loyal == null ? 60 : x.loyal) - 2);
            }
            if (t.faction === s.player) events.push(`${s.factions[fid].name}の手の者が${t.name}で流言を広めている。`);
          }
        }
        if (fa.temper === "堅実" && fa.gold > 600 && Math.random() < 0.35) {
          // 狙われている城の備えを固める
          const risk = s.castles.filter((c2) => c2.faction === fid)
            .sort((a, b) => a.def - b.def)[0];
          if (risk) { risk.def = Math.min(100, risk.def + 2); risk.hp += 150; fa.gold -= 240; }
        }
      }
      /* 惣無事令（GDD 12.5）。

         天下人（関白・征夷大将軍）は諸大名に私戦の停止を命じられる。従えば
         臣従し、拒めば朝敵となる。秀吉の九州も小田原も、この筋で起きた戦である。

         采配の天下人は、位に叙せられた翌月に発する。一度きりではない――版図が
         広がればまた発せるが、拒んだ家へ立て続けに問うのは無体なので、年を措く。 */
      朝敵を検め直す(s);
      for (const fid2 of Object.keys(s.factions)) {
        if (!s.castles.some((c) => c.faction === fid2)) continue;
        const 位 = courtRank(s, fid2);
        if (!位 || !位.号令) continue;
        if (fid2 === s.player && !s.autoPlay) continue;   // 遊ぶ側は自ら発する（画面から）
        const 前 = (s.惣無事令の控え || {})[fid2];
        if (前 && (s.year - 前.y) * 12 + (s.month - 前.m) < 問い直しの間) continue;
        if (!問われる家(s, fid2).length) continue;       // 問う相手の無い令は発しない
        const 令 = 惣無事令を発する(s, fid2);
        s.惣無事令の控え = { ...(s.惣無事令の控え || {}), [fid2]: { y: s.year, m: s.month } };
        const 文 = `${s.factions[fid2].name}が惣無事令を発した。私戦を停め、旗の下に入るよう諸大名に命じる。`;
        s.chronicle.push({ y: s.year, m: s.month, text: 文 });
        if (fid2 !== s.player) events.push(文);
        /* 応諾を捌く。遊ぶ側は自ら答えるので、ここでは決めずに問いを立てる。 */
        const 石2 = {};
        for (const c of s.castles) 石2[c.faction] = (石2[c.faction] || 0) + c.koku;
        let 従 = 0, 拒 = 0;
        for (const 相 of 令.列) {
          if (相 === s.player && !s.autoPlay) { s.惣無事令の問い = { 主: fid2, y: s.year, m: s.month }; continue; }
          const 隔 = (() => {
            const a = s.castles.filter((c) => c.faction === fid2), b = s.castles.filter((c) => c.faction === 相);
            if (!a.length || !b.length) return null;
            let d = Infinity;
            for (const x of a) for (const y of b) d = Math.min(d, Math.hypot(x.x - y.x, x.y - y.y));
            return d;
          })();
          const r = 応諾を決める(s, fid2, 相, { 石: 石2, 隔たり: 隔 });
          if (r.従う) 従++; else 拒++;
        }
        const 報 = `${従}家が旗の下に入り、${拒}家が拒んで朝敵となった。`;
        s.chronicle.push({ y: s.year, m: s.month, text: 報 });
        if (fid2 !== s.player) events.push(報);
        break;                                            // 一月に一つ
      }
      朝敵を検め直す(s);
      /* 天下分け目の集結（GDD 12.6）。兵が本拠へ寄るのを月ごとに待つ。
         どちらかの家が滅びたり旗の下に入ったりすれば、話は立ち消える。 */
      if (s.分け目) {
        const 我が事 = s.分け目.挑 === s.player || s.分け目.受 === s.player;
        const 跡 = 分け目を進める(s, { 告げる: (t) => { if (我が事) events.push(t); } });
        if (跡 && 跡.立ち消え) { if (我が事) events.push("天下分け目の触れは立ち消えた。"); }
        /* 遊ぶ側の関わらぬ一戦は、兵が集まった月に盤を開かずに裁く。
           六十四隊を日暮れまで回せば月送りが止まるからである。 */
        else if (s.分け目 && s.分け目.残り <= 0 && !我が事) {
          const 果 = 盤を開かずに裁く(s, s.分け目, { 告げる: (t) => {
            s.chronicle.push({ y: s.year, m: s.month, text: t });
          } });
          if (果) {
            events.push(`${(s.factions[果.勝] || {}).name}が${(s.factions[果.負] || {}).name}を野に破った（天下分け目）。`);
          }
        }
      } else if (挑める見込み(s) && Math.random() < 0.5) {
        /* AI の大身が一戦を挑む（月に一件まで）。
           賽を引くのは、挑めるほどの家が盤にいるときだけにする――
           引くだけで賽の流れがずれ、関わりのない盤まで別の歴史になる。 */
        天下分け目の采配(s, { 告げる: (t) => {
          s.chronicle.push({ y: s.year, m: s.month, text: t });
          if (s.分け目 && (s.分け目.挑 === s.player || s.分け目.受 === s.player)) events.push(t);
        } });
      }
      }
      /* ---------------- 政務の段ここまで ---------------- */
      /* 済んだ号令を片づける。的が落ちたか、参陣の軍が尽きれば終わりである。 */
      for (const q of 済んだ号令を片づける(s)) {
        if (q.主 !== s.player) continue;
        const c = s.castles.find((x) => x.id === q.的);
        events.push(q.落ちた ? `${c ? c.name : '的の城'}が落ち、号令は成った。`
          : `${c ? c.name : '的の城'}への号令は、参陣の軍が尽きて解けた。`);
      }

      /* 上洛の志（GDD 12.5）。

         版図の二つの関門（直轄が全国の一割二分・旗の下が全城の三割）を満たした
         家は、五畿へ向かう。塞いでいるのは五畿だからである――四十年走らせても
         天下人が一人も現れず、courtRank は五畿を先に見て満たさねば位そのものを
         返さない。畿内は三好と六角に割れたまま四十年が過ぎていた。

         身代が調えば都を目指す、というのは戦国のならいである。信長の上洛も、
         尾張と美濃を押さえてからのことであった。 */
      const 全国石高 = s.castles.reduce((a, c) => a + c.koku, 0);
      /* 志を抱く関門は、天下人の関門より低くする。

         初めは同じ関門にしたが、それでは堂々巡りであった。天下人になるには
         五畿が要り、五畿を狙うには天下人の身代が要る、では誰も動かない。
         実際、四十年走らせて北条が直轄一割七分九厘まで伸びても、旗の下が
         二割九分で三割に一分届かず、志が一度も立たなかった。

         志は、資格より先に立つものである。信長が上洛したのは尾張と美濃を
         押さえた時分で、天下人の身代にはほど遠かった。 */
      /* 天下への道筋（GDD 13.2）。家の大きさによって、目指すものが違う。

         弱い家は存続を目指す。強い家は天下を目指すが、一足飛びには行かない。
         足場を固め、周りを鎮め、京を目指し、五畿を制し、天下へ――と段を踏む。
         関東・奥羽の家は、まず関東を固めてから西へ向かう（頼朝も家康も、
         関東を押さえてから天下を論じた）。

         もとは「上洛の志」の一枚きりで、志が立てば直ちに五畿へ向かった。
         背に敵を置いたまま京へ走るので、足場が固まらぬうちに遠征して痩せた。 */
      const 旗の下判じ = (st, a, b) => underMyBanner(st, a, b);
      /* 京までの歩数。盤の街道は動かないので、月に一度だけ数えて控える。
         上洛の段では、京へ近い城ほど重く見る（道々を切り従えながら進む）。 */
      const 京歩の控え = new Map();
      const 京までの歩 = (id) => {
        if (京歩の控え.has(id)) return 京歩の控え.get(id);
        const p2 = findPath(id, 京の城);
        const v = p2 ? p2.length - 1 : null;
        京歩の控え.set(id, v);
        return v;
      };
      const 天下の道 = new Map();
      /* 新しい戦を考えるのは、キャンペーンでは家ごとに月に一度、一日・十日・二十日のうちの決まった日（core/toki.js 考える旬）。
         どの家も同じ日に兵を立てると、急報が月の初めに重なる。攻められたときの手当て（援軍・後詰）は、どの家も十日ごと */
      const 次の旬 = (始旬 + 1) % 月の旬数;
      const 考える日か = (id) => !十日 || 考える旬(id) === 次の旬;
      for (const fid2 of Object.keys(s.factions)) {
        if (!考える日か(fid2)) continue;
        if (!s.castles.some((c) => c.faction === fid2)) continue;
        const 状 = いまの段(s, fid2, { 旗の下か: 旗の下判じ });
        if (状 && !状.志なし) 天下の道.set(fid2, 状);
      }

      /* 家ごとの城の数を一度だけ数える。的を選ぶたびに数え直しては重い。 */
      const 家の城数 = new Map();
      for (const c2 of s.castles) 家の城数.set(c2.faction, (家の城数.get(c2.faction) || 0) + 1);
      const 弱み = (t2) => {
        const n = 家の城数.get(t2.faction) || 1;
        return n <= 2 ? 12 : n <= 4 ? 8 : n <= 8 ? 3 : 0;
      };
      for (const fid of Object.keys(s.factions)) {
        if (!auto(fid) || !考える日か(fid)) continue;
        /* 一度に出せる軍の数は、家の大きさで決まる（GDD 7.2）。

           もとは「軍が一つでも出ていれば次は出さない」であった。十六城の大身も
           一城の小家も、同じ一軍しか動かせない。それでは大きい家が大きくならず、
           地方に大勢力が育たない。四城につき一手を目安とする。 */
        if (s.armies.filter((a) => a.faction === fid && !a.aid).length >= 出せる軍の数(s, fid)) continue;
        const fa = s.factions[fid];
        /* 腰の重さは当主の武勇で決まる（GDD 6.2）。もとは家の名を数にした
           「気性」で、代替わりしても変わらなかった。器量で決めれば、当主が
           替われば家の動きも変わる。 */
        const 主家の上司id = 風雲の主家の上司(s, fid), 主家 = !!主家の上司id;
        /* 風雲：威力偵察で兵を減らした城（hitori/shumei.js 偵察の果て）。半年のあいだ、主人公の家は毎月その城を狙う
           （遊ぶ人の申し出：「敵の兵を減らして積極的に本来の野戦をしかける」） */
        const 偵 = 主家 && s.風雲.偵察の的 && s.year * 12 + s.month <= s.風雲.偵察の的.迄 ? s.風雲.偵察の的.城 : null;
        const 偵の城 = 偵 ? s.castles.find((x) => x.id === 偵 && x.faction !== fid) : null;
        const eager = 主家 ? (偵の城 ? 1 : Math.min(1, 攻めの腰(s, fid) * lv(s).aiEager * 主家の腰の倍)) : 攻めの腰(s, fid) * lv(s).aiEager;
        /* 好機に付け入る（第三試作版。遊ぶ人の申し出：「AIももっと積極的に戦さを仕掛けるように」「よりチャンスと
           見れば積極的に戦さをするように」）。腰のくじに外れた月でも、楽に落とせる城（寄せられる兵が要る兵の
           好機の余裕倍に届く城）があれば出る（好機の腰まで）。出征の物差し（城兵の三倍。core/shussei.js）と
           出せる軍の数は変えない。くじに当たった月は、これまでどおり。くじの目は一つで、引く数も変えない */
        const 腰の目 = Math.random();
        const 好機だけ = 腰の目 > eager;
        if (好機だけ && 腰の目 > (主家 ? 主家の好機の腰 : 好機の腰)) continue;
        const aim = fa.aim;
        let order = aim ? [s.castles.find((x) => x.id === aim.from), ...s.castles.filter((x) => x.faction === fid && x.id !== aim.from)]
          : s.castles.filter((x) => x.faction === fid);
        /* 風雲：主人公の上司のいる城から先に出陣を試す（上司を軍に加えやすくする） */
        const 上司 = 主家 ? (s.generals || []).find((x) => x.id === 主家の上司id && x.faction === fid && !x.captive) : null;
        const 上司の城 = 上司 && 上司.at ? s.castles.find((x) => x.id === 上司.at && x.faction === fid) : null;
        if (上司の城) order = [上司の城, ...order.filter((x) => x && x.id !== 上司の城.id)];
        /* 一つの月に、別々の城へ向ける軍を幾つも立てられる（出せる軍の数まで）。寄せても兵が
           揃わなければ兵は城へ返す。それを二度しくじれば、その月はもう試さない（重いので） */
        let 試し = 2;
        for (const c of order.filter(Boolean)) {
          if (c.faction !== fid || 風雲の主の城か(s, c)) continue;     // 風雲の主人公の城からは、遊ぶ人が出陣を決める
          // 囲まれた城、敵軍が門前まで来ている城からは兵を出さない。
          // 留守にすれば、そのまま城を取られる。守るのが先である。
          if (s.sieges.some((sg) => sg.castleId === c.id)) continue;
          if (s.armies.some((a2) => a2.faction !== fid && a2.target === c.id
            && (a2.at === c.id || !a2.path || a2.path.length <= 1))) continue;
          const gens = s.generals.filter((x) => x.at === c.id && x.faction === fid && !x.captive && !x.風雲の主);
          const avail = c.local + gens.reduce((a, x) => a + x.retinue, 0) - minGarrison(c);
          /* 出陣に要る余り兵は七百。ただし天下を目指す段にある家が、五畿の内に
             飛び地を持っているときは四百でよい。

             京を得た黒田が、そこから残る五畿へ一歩も出られずに二十年止まって
             いた。二条御所は兵千四百・守りに六百三十を要る城で、余りは八百――
             月々の出入りで七百を割ると、もう出られない。近くに敵城が並んで
             いるのに、遠い本国からは十四歩あって届かない。

             天下人を目指す者が都に足がかりを得たのなら、そこから小さく出るのは
             理に適う。信長の上洛も、はじめは寡兵であった。 */
          const 天下の段にある = 天下の道.has(fid)
            && [天下の段.上洛, 天下の段.五畿, 天下の段.天下].includes((天下の道.get(fid) || {}).段);
          const 要る余り = (天下の段にある && GOKINAI.includes(c.kuni)) ? 400 : 700;
          if (avail < 要る余り) continue;
          /* この城から寄せる道。海を渡るなら船戦の勝ち目まで見て、六割に届かなければ陸の道に替える
             （第三試作版。core/naval.js 寄せる道）。陸の道も無ければ、その城は狙わない */
          const 路の控え = new Map(), 陸に替えた = new Set();
          const 路 = (id) => {
            if (!路の控え.has(id)) {
              const 素 = 軍の道(s, fid, c.id, id);
              const 路 = 寄せる道(s, fid, c.id, id, 素, (的id) => 海に阻まれる(s, fid, 的id));
              if (路 && 路 !== 素) 陸に替えた.add(id);
              路の控え.set(id, 路);
            }
            return 路の控え.get(id);
          };
          const passable2 = (t2) => {
            /* 他家の領を素通りしてはならない（GDD 7.1）。遊ぶ側の画面には
               この掟が入っていたが、他家の采配には入っていなかった。
               蘆名の軍が二階堂と白河結城の領を素通りして那須を攻める、
               ということが起きていた。 */
            const path = 路(t2.id);
            if (!path) return false;
            /* 遠征の限り（GDD 7.1）。常は六月まで。

               ただし天下を目指す段（京を目指す・五畿を制する・天下へ）にある家は、
               十月まで厭わない。天下人の戦は長い――秀吉の九州征伐も小田原も、
               年をまたいで兵を動かしている。

               これを見ずに一律六月としていたので、京を得た黒田が、残る五畿へ
               十三歩・十四歩の隔たりに阻まれて手が出せず、五畿の段のまま二十年
               動かなかった。段はそこまで進んでいるのに、足だけが届かない。 */
            const 遠征の限り = 天下の道.has(fid)
              && [天下の段.上洛, 天下の段.五畿, 天下の段.天下].includes((天下の道.get(fid) || {}).段)
              ? 10 : 6;
            if ((marchMonths(c.id, t2.id, fid) || 99) > 遠征の限り) return false;
            if (陸に替えた.has(t2.id) && (marchMonthsOf(path, fid) || 99) > 遠征の限り) return false;   // 陸へ回った道は、その長さで見る
            for (let i = 1; i < path.length - 1; i++) {
              const mid = s.castles.find((y) => y.id === path[i]);
              if (!mid) return false;
              if (mid.faction === fid) continue;
              const st = relOf(s, fid, mid.faction).state;
              if (st !== "同盟" && st !== "従属" && st !== "臣従") return false;
            }
            return true;
          };
          /* すでに己の軍が向かっている城へは重ねて出さない（別々の城へ向ける）。ただし先手が
             野の敵を削りに出ている城へは、後から本隊を送る（下の 先手） */
          const 己の手 = (x) => (s.armies || []).filter((a2) => a2.faction === fid && a2.target === x.id && !a2.aid);
          /* 攻めに敗れて退いた城へは、三か月のあいだ軍を立てない（war.js 攻めを控えるか） */
          const reach = s.castles.filter((x) => x.faction !== fid && !atPeace(s, fid, x.faction) && !攻めを控えるか(s, fid, x) && passable2(x)
            && (!己の手(x).length || 己の手(x).some((a2) => a2.先手)));
          // 国をまとめる利を知る（GDD 12.5）。
          // あと一城二城で一国を丸ごと押さえられるなら、そこを先に取る。
          // 五畿の残り城はさらに重い。官位という報いがあるからである。
          const worth = (t2) => {
            const cs2 = s.castles.filter((x) => x.kuni === t2.kuni);
            if (!cs2.length) return 0;
            const rest = cs2.filter((x) => x.faction !== fid && x.id !== t2.id).length;
            let w = rest === 0 ? 60 : rest === 1 ? 24 : rest === 2 ? 8 : 0;
            // 段に応じた上乗せ（足場・関東・上洛・五畿・天下）
            w += 段の上乗せ(天下の道.get(fid), t2, { 旗の下か: 旗の下判じ, 京までの歩 });
            /* 朝敵は討たれるべき者である。天下人の号によるのだから、討てば名も立つ。 */
            if (朝敵か(s, t2.faction)) w += 30;
            if (GOKINAI.includes(t2.kuni)) {
              // 五畿は特別である。四国まで押さえていれば、残る一国は何を措いても取る。
              const got = GOKINAI.filter((k) => holdsProvince(s, fid, k)).length;
              w += rest === 0 ? 40 + got * 22 : 10 + got * 6;
            }
            return w;
          };
          /* 弱きから呑む（GDD 13.2）。同じ手間なら、小さい家の城を先に取る。

             大身どうしが噛み合ったまま睨み合っていては、地方はいつまでも絞られない。
             実際、四十年走らせても中部だけは八割を覆うのに四家を要していた。
             二十二城の武田と十三城の伊達が押し合う脇で、一城二城の国人がいつまでも
             残る。戦国の地方は、まず在地の小家が呑まれて形になった。 */
          /* 遊ぶ側への当たり（GDD 13.2）。難易度で、諸家が遊ぶ側の城を
             どれだけ重く見るかが変わる。難しければ寄ってたかって狙う。 */
          const 当たり = (x) => (x.faction === s.player ? (lv(s).aiVsPlayer - 1) * 20 : 0);
          const scored2 = reach.map((x) => ({
            x, s2: worth(x)
              /* 段の狙いに沿う城は、遠くとも厭わない。上洛とはそういうものである。 */
              - (路(x.id) || []).length
                * (段の上乗せ(天下の道.get(fid), x, { 旗の下か: 旗の下判じ, 京までの歩 }) > 0 ? 0.4 : 1.2)
              + (aim && aim.target === x.id ? 14 : 0) + 弱み(x) + 当たり(x)
              + (己の手(x).some((a2) => a2.先手) ? 30 : 0)        // 先手の後を追う本隊
              + (偵の城 && x.id === 偵の城.id ? 40 : 0),          // 風雲：威力偵察で兵を減らした城
          })).sort((a, b) => b.s2 - a.s2);
          /* 采配の切れ味（GDD 13.2）。易しければ二番手三番手の城へ向かい、
             好機を逃す。難しければ最も値打ちのある城を選ぶ。
             世界の速さを落として易しくするのではなく、選び損ねさせる。 */
          const 鋭 = lv(s).aiSharp == null ? 0.8 : lv(s).aiSharp;
          /* 狙う城は、集められる兵で落とせる城から選ぶ（GDD 7.3・出征の見立て）。

             出征の見立ては、城の兵の三倍に、来うる後詰と城に陣を張る軍の一.三倍を足したもの。
             率いるのはこの城の将の上位三人で、器量の高い将が率いれば三倍を下回っても出る。
             もとは当主の武勇で決まる比（一.〇二倍から一.八倍）で発ち、寄せ集めは守兵と後詰の
             一.六倍で止めていた。値打ちの高い城を先に選び、そこへ寄せられる兵（寄せられる見込み）
             で要る兵に届くかを見る。届かぬ城は飛ばし、届く城のうち値打ちの高いものを狙う。
             値打ちだけで選んで寄せてみると、三年で千八百余り試して発てたのは十六度であった
             （寄せた兵は中ほどで要る兵の二割四分）。もとの作りでは、発つ城の兵が城兵の
             一.三五倍あるかを先に見ていたので、手の届く城を狙っていた */
          let take = [...gens].sort((a, b) => b.lead - a.lead).slice(0, 3);
          /* 風雲：上司のいる城から出るなら、上司を率いる将に入れる（統率の上位三人に入らなくても） */
          if (上司 && 上司.at === c.id && !take.includes(上司)) take = [...take.slice(0, 2), 上司];
          // 常に優勢でなければ動かぬ、という将ばかりでは天下は動かぬ。
          // 知略に優れた者は、雨の月に、劣勢を承知で勝負に出る。桶狭間はそういう戦であった。
          /* 奇襲の目があれば、要る兵を二割（目が厚く、雨の月か知略八十八以上なら三割）減らして発つ。
             もとはここで「城の兵の三分の一でも出る」としていたが、発つときには守兵と後詰の一.六倍を
             求めていたので、実際に寡兵で発つことはなかった。物差しを三倍に改めた際、その求めが外れて
             五年で五十八の小勢が出たので、減らし方を物差しの割に改めた（要る兵は城兵の一.七倍を
             下回らない） */
          const head2 = [...gens].sort((x, y2) => (y2.wit + y2.lead) - (x.wit + x.lead))[0];
          const 奇襲の割 = (守) => {
            if (!head2 || head2.wit < 78) return 1;
            const wet = s.weather === "雨" || s.weather === "雪" || s.weather === "曇";
            const p2 = ambushChance(head2, s.weather || "晴", "forest", avail / Math.max(1, 守));
            return p2 > 0.22 && (wet || head2.wit >= 88) ? 0.7 : p2 > 0.15 ? 0.8 : 1;
          };
          const 見込みの控え = new Map();
          const 見込み = (x) => {
            if (!見込みの控え.has(x.faction)) {
              const 境 = (y0) => (s.castles || []).some((y) => {
                if (y.faction === y0.faction || y.faction === x.faction) return false;
                if (underMyBanner(s, y0.faction, y.faction) || atPeace(s, y0.faction, y.faction)) return false;
                const p3 = findPath(y0.id, y.id);
                return p3 && p3.length - 1 <= 1;
              });
              見込みの控え.set(x.faction, 寄せられる見込み(s, fid, c, { 道: 軍の道, 限り: 6, 歩: 5, 選べる: (y0) => !境(y0) }));
            }
            return 見込みの控え.get(x.faction);
          };
          const 当たる = scored2.slice(0, 6).map(({ x }) => {
            const 見 = 出征の見立て(s, fid, x, take);
            /* 先手の後を追う本隊は、先手の兵を差し引いた分を集めれば足りる */
            const 先に出た = 己の手(x).reduce((a2, y) => a2 + (y.men || 0), 0);
            let 要る = Math.max(0, 見.要る - 先に出た), 望む = Math.max(0, 見.望む - 先に出た), 奇襲で = false;
            const 割 = 奇襲の割(見.守);
            if (割 < 1 && 要る > 0) {
              奇襲で = true;
              要る = Math.max(Math.round(要る * 割), Math.round(見.守 * 1.7));
              望む = Math.max(要る, Math.round(望む * 割));
            }
            const 寄 = 見込み(x);
            /* 先手は一つの城に一度だけ。後を追う本隊は要る兵を揃えて発ち、先手の兵ですでに要る兵に
               届いていれば重ねて出さない */
            const 先手で = !奇襲で && !先に出た && 見.野の敵 > 0 && 寄 < 要る && 寄 >= Math.max(見.野の敵 * 見.野, 見.守 * 1.5);
            return { x, 見, 要る, 望む, 奇襲で, 先に出た, 立つ: (要る > 0 || !先に出た) && (寄 >= 要る || 先手で),
              好機: !奇襲で && !先手で && 要る > 0 && 寄 >= 要る * (主家 ? 主家の好機の余裕 : 好機の余裕) };
          }).filter((v) => v.立つ && (!好機だけ || v.好機));
          const 頭 = 当たる.slice(0, 3);             // 采配の切れ味（上）は、落とせる城のうちで効かせる
          const 選 = !頭.length ? null
            : (Math.random() < 鋭 ? 頭[0] : 頭[Math.floor(Math.random() * 頭.length)]);
          if (!選) continue;
          const cand = 選.x, 見 = 選.見, foeMen2 = 見.守, 先に出た = 選.先に出た, 奇襲で = 選.奇襲で;
          const 要る = 選.要る, 望む = 選.望む;
          const 攻め道 = 路(cand.id);
          if (!攻め道) continue;                      // 通れる領が無ければ攻められない

          /* 臣従した家は、主家の許しなくして他家を攻められない（GDD 12.2）。

             許しは城ごとに一度。まだ無ければ願い出る。主家が遊ぶ側なら
             諾否を待つ（返事があるまで出陣しない）。主家も他家なら、その場で
             采配が決める。 */
          const 主 = 許しの要る主(s, fid, cand.id);
          if (主 && !許されているか(s, fid, cand.id)) {
            /* 主が遊ぶ側であれば、願い出ない（遊ぶ側の申し出による）。

               臣従した家は毎月のように「あの城を攻めたい」と伺いを立ててきた。
               旗の下に五家six家と抱えれば、月送りのたびに諾否を迫られる。
               臣従は旗の下に完全に入ることであり、戦を起こすか否かは主が決める
               ――臣下から持ちかけるものではない、と改めた。攻めさせたいなら、
               主が自ら臣従した家を動かせばよい（城の「旗の下」から）。

               従属はこれまでどおりである。従属は独立した家であって、
               そもそも許しを要しない（許しの要る主 が null を返す）。 */
            if (主 === s.player) break;              // 今月は動かない
            const 判 = 容認するか(s, 主, fid, cand.id);
            if (!判.ok) break;                        // 退けられた。今月は動かない
            許しを与える(s, fid, cand.id);
            s.chronicle.push({ y: s.year, m: s.month,
              text: `${s.factions[主].name}が${s.factions[fid].name}に${cand.name}攻めを許した。` });
          }
          /* 出征の余地（core/rank.js）。家の兵のうち、一度に外へ出せる割まで。 */
          const 余地 = 出征の余地(s, fid);
          if (余地 < 400) break;
          const send = Math.min(Math.round(avail * 0.85), 余地);
          const localSend = Math.max(0, Math.min(c.local, send - take.reduce((a, x) => a + x.retinue, 0)));
          /* 持たせる兵糧は、城の蔵にある分を超えない。

             かつては欲しいだけ引いていたので、城の兵糧が負に落ちた（巡検が
             鳥羽城で −491 石を拾った）。蔵にない米は持ち出せない。
             足りなければ、持てるだけ持って出る。 */
          /* 攻めの軍には半年分を積む（core/kakomi.js 攻めに積む糧）。出すか出さないかの目安は、もとの量のまま
             （一人あたり〇.六石の三割五分） */
          const 糧 = Math.max(0, Math.min(Math.round(c.food), Math.round(send * 攻めに積む糧(s))));
          if (糧 < Math.round(send * 0.6) * 0.35) continue;   // 兵糧の当てが無ければ、この城からは出さない
          c.local -= localSend;
          const tkA = rosterTake(c.rost || newRoster(c.local + localSend, `loc-${c.id}`), localSend);
          c.rost = tkA.rest;
          const 軍 = {
            id: 軍の名(s, "a"), faction: fid, from: c.id, gens: take.map((x) => x.id),
            local: localSend, localTrain: c.localTrain, rost: tkA.taken,
            men: localSend + take.reduce((a, x) => a + x.retinue, 0),
            at: c.id, path: 攻め道, prog: 0, food: 糧, target: cand.id,
          };
          支度を付ける(s, 軍);                                // キャンペーンは十日の支度のうえで発つ（遠い城の兵を待つなら、下でさらに延びる）
          for (const t of take) t.at = null;
          c.food = Math.max(0, c.food - 糧);
          /* 近隣の城から兵を寄せ、一手にまとめて出す（各個撃破を避ける）。

             これまでは「近くの三城から、道は三歩まで」で、要る数も置かずに寄せていた。
             出て行くのは常にぎりぎりの兵で、城の守りと後詰に押し返され、同じ城へ
             何度も寄せては退く戦になっていた。旗頭と同じ物差し（出征の見立て）を当てる。
             寄せるのは「望む」（要る兵の一.三倍。落としたあと次の城へ進む余り）まで。
             要る兵に届かねば、その月は出さずに兵を蓄える。 */
          /* 兵を寄せる城は選ぶ（GDD 7.3）。

             別の敵と境を接している城から根こそぎ引くと、そこが手薄になって
             次の月に喰われる。攻める相手以外の敵と隣り合う城からは呼ばない。
             呼べる城が無ければ、その月は出さずに蓄える。 */
          const 敵と境を接する = (x) => (s.castles || []).some((y) => {
            if (y.faction === x.faction || y.faction === cand.faction) return false;
            if (underMyBanner(s, x.faction, y.faction) || atPeace(s, x.faction, y.faction)) return false;
            const p3 = findPath(x.id, y.id);
            return p3 && p3.length - 1 <= 1;                  // 隣の城
          });
          const 寄 = 近隣から兵を寄せる(s, fid, c, 軍, { 道: 軍の道, 限り: 6, 歩: 5, 要る: 望む,
            選べる: (x) => !敵と境を接する(x) });
          /* まとまって攻める（GDD 7.3）。

             実測（十五年・種五）では、他家の出陣八十八件のうち四十八分が二千に
             満たなかった。中央値二千十六人――千で出て、次の月に三千で出て、と
             小刻みに送っては各個に磨り潰される。遊ぶ側の申し出はこれである。
             出征の見立ての「要る」に届くまで出さない（もとは守兵と後詰の一.六倍、
             あるいは守兵の二.二倍で発っていた）。 */
          /* 出陣の底（GDD 7.3）。小勢で出ては各個に潰される。ただし家そのものが
             小さければ、千五百を待っていては永久に動けない――その家が出せる兵の
             六割を上限として底を置く。 */
          const 家の出せる = (s.castles || []).filter((x) => x.faction === fid && !風雲の主の城か(s, x))
            .reduce((a2, x) => {
              const gs3 = (s.generals || []).filter((q) => q.at === x.id && q.faction === fid && !q.captive && !q.風雲の主);
              return a2 + Math.max(0, x.local + gs3.reduce((t, q) => t + (q.retinue || 0), 0) - minGarrison(x));
            }, 0);
          const 底 = Math.min(1500, Math.round(家の出せる * 0.6));
          /* 先手（野で削る）。遊ぶ側の申し出に「野戦によって相手の軍を削り、後続の本隊で
             一気にけりをつけることも考えられます」とある。的の城に相手方の軍が陣を張って
             いるとき（あるいは後詰が向かっているとき）は、城を落とすに足る兵が揃わずとも、
             その軍を野で破れるだけの兵（野の敵の一.三倍）と、着いて城兵を退けるだけの兵
             （城兵の一.五倍）があれば先手として出す。囲めば、城に陣を張る軍は囲みを衝く
             後詰に立つので、城下の野戦になる。本隊はあとから同じ城へ送る（上の 己の手）。 */
          const 先手 = !奇襲で && !先に出た && 軍.men < 要る && 見.野の敵 > 0
            && 軍.men >= Math.max(底, 見.野の敵 * 見.野, foeMen2 * 1.5);
          if (軍.men < 底 || (軍.men < 要る && !先手)) {
            /* 揃わなければ出さない。兵は城へ返す。 */
            c.local += localSend; c.rost = [...(c.rost || []), ...tkA.taken];
            c.food += 糧;
            for (const t2 of take) t2.at = c.id;
            寄せを返す(寄);
            if (!(上司の城 && c.id === 上司の城.id) && --試し <= 0) break;   // 風雲：上司の城の試しは数えない
            continue;
          }
          if (先手) 軍.先手 = true;
          if (奇襲で) 軍.奇襲 = true;
          if (先に出た > 0) 軍.本隊 = true;            // 先手の後を追う本隊
          軍.要り = 要る; 軍.的の守 = foeMen2;          // 発ったときの見立て（報せと検めのため）
          s.armies.push(軍);
          /* キャンペーンでは、支度のあいだは狙われた家にだけ急報が届く（下の 危急の報せ）。発ったことは、発つ日に伝える（上の 発つ軍） */
          if (!十日) events.push(出陣の文(軍));
          /* 出せる軍の数に届くまで、次の城から別の城へ向ける軍を立てる */
          if (s.armies.filter((a2) => a2.faction === fid && !a2.aid).length >= 出せる軍の数(s, fid)) break;
          continue;
        }
      }
      /* 采配は在陣を畳む（GDD 6.4）。

         城を落とした軍はその城に在陣する。遊ぶ側には三択の画面がある――次の城へ
         攻め寄せるか、城に入れるか、解くか。ところが采配にはその筋が無かった。
         そのため他家の軍は、初めて城を落とした地に何十年も座り込んだ。

         実測（種を固定し、着陣の始末を回して二十五年）：
           野に残る軍　六十一　うち在陣のまま　六十一（全部）
           囲み　常に零　　出陣　初めの五年 286 → 次の五年 34 と細る
           家の数　137 → 101 で止まる（大身は十六城から増えない）

         人も兵も在陣に縛られるので、次の戦が起こせない。盤が止まる元はこれである。
         畳み方は三つ。手近に落とせそうな敵城があれば攻め寄せ、足下の城の守りが
         薄ければ城に入れ、そのどちらでもなければ解いて本領へ帰す。 */
      for (const a of [...s.armies]) {
        if (!a.在陣) continue;
        /* 遊ぶ側の軍が在陣している他家の城が、もう約束の無い家のものなら、そこには居られない（手切れ・離反・
           約束の年限）。本国へ引き揚げる */
        if (!auto(a.faction)) {
          const 居 = s.castles.find((c2) => c2.id === a.在陣);
          if (居 && 居.faction !== a.faction && !同じ旗の下(s, a.faction, 居.faction) && !atPeace(s, a.faction, 居.faction)) {
            const 兵 = a.men, 帰 = 軍を解く(s, a);
            events.push(`${s.factions[居.faction].name}との約束が切れたので、${居.name}の下に陣を張っていた軍${fmt(兵)}人は`
              + `${帰 && 帰.name ? `${帰.name}へ` : ""}引き揚げた。`);
          }
          continue;
        }
        if (a.aid) continue;
        if (風雲の主の軍か(s, a)) continue;                // 風雲の主人公の軍は、在陣を払うか解くかを遊ぶ人が決める
        /* 采配に預けた遊ぶ側の軍が、他家の城に在陣したまま残っていれば、城が危うくなくなった月に解く
           （試走・風雲に切り替えたとき） */
        if (a.faction === s.player) {
          const 他 = s.castles.find((c2) => c2.id === a.在陣 && c2.faction !== a.faction);
          if (他 && !援けの要る城か(s, 他)) { 軍を解く(s, a); continue; }
        }
        const 陣 = s.castles.find((c2) => c2.id === a.在陣 && c2.faction === a.faction);
        if (!陣) continue;
        /* 城を救いに来た後詰（城を救う援軍を出す）は、その城が危ういあいだは陣を払わない。
           敵がまだ向かっているのに解いては、集めた意味が無い */
        if (城が危ういか(s, a.faction, 陣.id)) { a.在陣待ち = 0; continue; }
        a.在陣待ち = (a.在陣待ち || 0) + 1;                // 待った刻みの数
        if (a.在陣待ち <= 月の刻み(s)) continue;      // 落としてひと月のうちに発つのは慌ただしい
        const 将 = (a.gens || []).map((id) => s.generals.find((x) => x.id === id)).filter(Boolean);
        // 一　手近な敵城。落とせる見込みがあれば攻め寄せる
        let 次 = null;
        if (将.length && a.men > 600 && a.food > a.men * 0.25) {
          const 的ら = s.castles
            .filter((x) => x.faction !== a.faction && !underMyBanner(s, a.faction, x.faction) && !atPeace(s, a.faction, x.faction))
            .map((x) => ({ x, 道: 軍の道(s, a.faction, 陣.id, x.id) }))
            .filter((v) => v.道 && v.道.length <= 3)
            .map((v) => ({ ...v, 道: 寄せる道(s, a.faction, 陣.id, v.x.id, v.道) }))      // 負ける海は渡らない
            .filter((v) => v.道 && v.道.length <= 3)
            .sort((p, q) => p.道.length - q.道.length);
          /* 次の城も、出征の見立ての「要る」に届くなら攻め寄せる（もとは城の地の兵の一.四倍） */
          次 = 的ら.find((v) => a.men >= 出征の見立て(s, a.faction, v.x, 将).要る) || null;
        }
        if (次) {
          a.在陣 = null; a.在陣待ち = 0; a.relief = null; a.target = 次.x.id; a.path = 次.道; a.prog = 0;
          a.at = 次.道[0]; a.sieging = false; a.reinforced = false;
          支度を付ける(s, a);
          if (!十日) s.chronicle.push({ y: s.year, m: s.month, text: 陣を払う文(a) });
          continue;
        }
        // 二　足下の守りが薄ければ、そのまま城に入る
        if (陣.local < minGarrison(陣)) {
          城に合流する(s, a, 陣);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${陣.name}の陣を畳み、${s.factions[a.faction].name}の兵が城へ入った。` });
          continue;
        }
        // 三　することが無ければ解く。人も兵も、遊ばせておく謂れはない
        軍を解く(s, a);
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${陣.name}の在陣を解き、${s.factions[a.faction].name}の兵と将は元の城へ帰った。` });
      }

      /* 旗の下の城を狙う戦役は落とす。
         寝返りや従属で、狙っていた城が味方になることがある。
         そのまま残せば、味方に向かって軍議が開かれる。 */
      旗の下を狙う戦役を落とす(s);
      /* 家が絶えたか（GDD 12.4）。

         拠るべき城が無ければ家は立たない。遊ぶ側の城が一つも残らなければ、
         そこで一局が終わる。これまでは何も告げず、城のない地図が残るだけであった。
         いつ終わったのかも分からぬのでは、遊びとして収まりがつかない。 */
      if (!s.滅び && !s.castles.some((c) => c.faction === s.player)) {
        s.滅び = { y: s.year, m: s.month };
        events.push("拠るべき城が一つも残らなかった。家はここに絶える。");
        s.chronicle.push({ y: s.year, m: s.month,
          text: `${(s.factions[s.player] || {}).name || "当家"}は最後の城を失い、絶えた。` });
      }
      // 天下が定まったか（報せに載せるため、月を進める前に判ずる）
      if (!s.unified) {
        const u = checkUnified(s);
        if (u) {
          s.unified = { fid: u.fid, y: s.year, m: s.month, vassals: u.vassals, direct: u.direct };
          const nm = s.factions[u.fid].name;
          const how = u.direct ? "すべての城を握り" : `${u.vassals.map((v) => s.factions[v].name).join("・")}を従え`;
          const gd = u.grade === "一統" ? "天下ことごとくを直に治め、諸家は一つも残らなかった"
            : u.grade === "大成" ? `${u.mine}城を直に治め、残るは旗下の家々である`
            : u.grade === "覇" ? `${u.mine}城を直に治め、なお多くの家を従えている`
            : `${u.mine}城を直に治めるのみで、大半は従属する家々である`;
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${nm}が${how}、この地に天下を定めた。${gd}。` });
          events.push(u.fid === s.player ? "天下が定まった。この地に並ぶ者はない。" : `${nm}がこの地を統べた。`);
        }
      }
      /* 時を進める。キャンペーンは十日（一日→十日→二十日→翌月一日）、風雲モードはひと月 */
      改めた = true;
      if (十日) s.旬 = 次の旬;
      if (月替) s.month++;
      if (月替 && s.month > 12) {
        s.month = 1; s.year++;
        // 元服。幼き当主が十五に達すれば、後見が解ける（GDD 6.6）
        for (const q of s.generals) {
          if (!q.lord || !q.guardian) continue;
          if ((q.age || 30) < COMING_OF_AGE) continue;
          const gd = s.generals.find((x) => x.id === q.guardian);
          q.guardian = null;
          const txt = `${q.name}が元服し、みずから家督を執った。${gd ? `${gd.name}の後見は解けた。` : ""}`;
          s.chronicle.push({ y: s.year, m: s.month, text: txt });
          if (q.faction === s.player) events.push(txt);
        }
        /* 家を持つ者に子が生まれる（GDD 6.7）。
           すでに子がある者、史実の子が後年に現れる者には、重ねて生まれない。

           「子があるか」は、一人ずつ名簿を舐めていた。武将が千人、史実の
           親子帳が千五百件あるので、年ごとに二百五十万回も引くことになる。
           千五百人まで増やしたいま、これが年送りで目立つ（測って二十五ミリ秒）。
           親の名を一度だけ集めておけば、あとは一件ずつ見るだけで済む。 */
        /* 史実の子が後年に現れる者には、重ねて生まれない。 */
        const 史実の子を待つ = new Set();
        for (const n of NEWCOMERS) { const p = PARENT[n.id]; if (p && n.y > s.year) 史実の子を待つ.add(p); }
        const 子の数 = new Map();
        for (const x of s.generals) {
          if (x.captive) continue;
          const p = 親の(s, x.id);
          if (p) 子の数.set(p, (子の数.get(p) || 0) + 1);
        }
        /* 架空の者の上限。生まれた子がまた子をなすので、目を落としても数は
           膨らむ。一五八八年の記録では四十二年で百七十四名、武将の二割に達した。
           盤にいる架空の者が全体の 架空の上限 を超えれば、その年は生まれない。
           ただし継ぐ者のいない当主には、家を絶やさぬために生まれる。 */
        let 架空の数 = s.generals.filter((x) => is架空(x)).length;
        /* 一族の頭数は一度だけ数える（当主と一門は家ごとに一つ、ほかは家と姓ごと）。 */
        const 一族の鍵 = (x) => (x.lord || isMainClan(s, x) ? `${x.faction}|主家` : `${x.faction}|${houseName(x)}`);
        const 一族の数 = new Map();
        for (const x of s.generals) {
          if (x.captive) continue;
          const k = 一族の鍵(x);
          一族の数.set(k, (一族の数.get(k) || 0) + 1);
        }
        for (const q of [...s.generals]) {
          if (q.風雲の主) continue;                       // 風雲の主人公の子は、妻があるときだけ生まれる（大名になっても。hitori/kazoku.js）
          const 格 = 一族の格(s, q);
          if (!格) continue;
          const 鍵 = 一族の鍵(q);
          /* 上限を超えていても、継ぐ者のいない当主（一族が当主ひとり）には生まれる。 */
          if (架空の数 >= s.generals.length * 架空の上限
            && !(格 === "当主" && (一族の数.get(鍵) || 0) <= 1)) continue;
          const a2 = q.age || 30;
          if (a2 < 18 || a2 > 52) continue;
          if (史実の子を待つ.has(q.id)) continue;
          if ((子の数.get(q.id) || 0) >= 子の数の限り[格]) continue;
          if ((一族の数.get(鍵) || 0) >= 一族の枠[格]) continue;
          /* 子が生まれる目（GDD 6.7）。家を背負う者に限ったので、一人あたりの目は
             もとの二分五厘より高い。当主は一割、国主・旗頭は五分、城主と一門は三分。 */
          if (Math.random() > 生まれる目[格]) continue;
          const kid = bearChild(s, q);
          if (kid) { 子の数.set(q.id, (子の数.get(q.id) || 0) + 1); 一族の数.set(鍵, (一族の数.get(鍵) || 0) + 1); 架空の数++; }
          if (kid && q.faction === s.player) events.push(`${q.name}に子が生まれた（${kid.name}）。`);
        }
        // 年が改まれば、若い者が世に出る（GDD 6.1）
        for (const t of emergeGenerals(s)) {
          s.chronicle.push({ y: s.year, m: s.month, text: t });
          events.push(t);
        }
        /* 姫も世に出る（GDD 6.8）。名の伝わる姫は齢十五に達した年に、
           そのほかは家の石高に応じた数だけ。 */
        姫を整える(s, { 告げる: (t, h) => {
          s.chronicle.push({ y: s.year, m: s.month, text: t });
          if (h.faction === s.player) events.push(t);
        } });
        /* 風雲：正月に、主君の縁談（家老から上で妻のいない主人公に）と、妻のある主人公の子の生まれ（hitori/kazoku.js） */
        if (s.風雲) 風雲の家の正月(s, { 告げる: (t) => events.push(t) });
      }
      // 使いに出た姫が戻る／落城した城の姫を他の城へ移す（GDD 6.8）
      使者の帰り(s, { 告げる: (t) => events.push(t) });
      姫の居場所(s, { 告げる: (t) => events.push(t) });
      /* 風雲：妻を見る・大名なら子を盤に入れる・十五になった子の名の候補を支度する（hitori/kazoku.js） */
      if (s.風雲) 風雲の家の月(s);

      /* 迷子の見回り。軍にも属さず城にもいない将を、自領へ戻す。
         落とし穴は一つずつ塞いだが、見落としがあっても、ここで月ごとに拾う。
         将が盤のどこにもいない、という状態だけは残してはならない。 */
      /* 盤の乱れの見回り（巡検が拾ったもの）。
         軍の名簿に残る幽霊、他家の城に立つ将を、月ごとに繕う。 */
      for (const q of restoreStrays(s)) {
        if (q.faction !== s.player) continue;
        events.push(`${q.name}の所在が知れずにいたが、${(s.castles.find((c) => c.id === q.at) || {}).name}に戻った。`);
      }
      /* 将のいない軍も同じである。率いる者がいなければ軍ではない。
         地図に数字だけが浮き、城の帳には「将なし」の軍が並ぶことになる。 */
      /* 謀反の見回り（GDD 6.4 / 12.3）。

         寄騎を多く預けた寄親ほど危うい。忠誠七十を保てば起きないので、
         褒賞・加増・寄騎を減らす、という手が効く。段を踏ませ、いきなりは
         起こさない――手が打てたのに打たなかった不幸だけが物語になる。 */
      for (const fid2 of 月替 ? Object.keys(s.factions) : []) {
        const 起 = 謀反の見回り(s, fid2, {
          告げる: (t) => {
            s.chronicle.push({ y: s.year, m: s.month, text: t });
            if (fid2 === s.player) events.push(t);
          },
        });
        if (起.length && fid2 === s.player) {
          const f3 = s.factions[fid2];
          f3.prestige = clamp((f3.prestige == null ? 50 : f3.prestige) - 5, 0, 100);
        }
      }
      /* 旗頭に戦を任せる（GDD 6.4）。

         方面軍を預けたのだから、どの城をいつ攻めるかは旗頭が見立てる。大名が引くのは
         絵図の大枠――どの家と戦うか――までである。

         攻める家を指したなら、城ごとの伺いは立てない。落とせばそのまま次の城へ向かう。
         もとは城ごとに許しを乞うていたが、許しは一度に一つしか受けられないので、
         落とすたびに月をまたいで伺いを立てることになり、実測では在陣した軍が三つ
         積み上がったまま三年動かなかった。九千の兵が遊んでいたことになる。

         家を指していないあいだは、これまでどおり城ごとに願い出る。却下されたなら
         陣を払って帰す（一年のあいだ、その城には向かわない）。 */
      旗頭の済んだ許しを片づける(s);
      旗頭の古い断りを片づける(s);
      /* 主のいない方面軍を帰す（GDD 6.4）。

         旗頭が没したり役を解かれたりすると、その名を負った軍は誰の差配も受けず、
         城を落とした地に在陣したまま残った。攻めにも囲みにも出ていない手は帰す。 */
      for (const a of [...s.armies]) {
        if (a.faction !== s.player || !a.旗頭 || a.target || a.sieging || !a.在陣) continue;
        const 主 = s.generals.find((g) => g.id === a.旗頭);
        if (主 && 主.役 === "旗頭" && !主.captive && 主.faction === s.player
          && 旗頭の受け持ち(s, 主).length) continue;
        const 陣 = s.castles.find((c2) => c2.id === a.在陣);
        const 兵 = a.men, 帰 = withdrawArmy(s, a);
        if (帰) events.push(`【方面軍】差配する旗頭が無く、${陣 ? 陣.name : "陣"}の陣を払った`
          + `（${fmt(兵)}人が${帰.name}へ帰陣）。`);
      }
      for (const 旗 of s.generals.filter((g) => g.faction === s.player && g.役 === "旗頭" && !g.captive && !g.風雲の主)) {
        const 受 = 旗頭の受け持ち(s, 旗);
        if (!受.length) continue;
        const 受けの城 = new Set(s.castles.filter((c2) => c2.faction === s.player && 受.includes(c2.kuni))
          .map((c2) => c2.id));
        const 手勢 = () => s.armies.filter((a) => a.faction === s.player && a.旗頭 === 旗.id);

        /* ────────────── 一、守り（GDD 6.4 / 9.2）

           方面を預かる者の第一の務めは、預かった国を保つことである。攻める先を
           探すのはそのあとでよい。遊ぶ側の申し出は「方面軍としての旗頭は第一に
           攻められている自分のおさめる寄騎等の城を守りに行くことを第一とする」で
           あった。

           もとは守りの筋がまるで無かった。旗頭は攻める先しか見ておらず、受け持ちの
           城が囲まれていようと、よその城へ兵を出していた。囲まれた城は大名が
           自ら救うほかなく、方面を預けた意味が薄い。

           囲まれた城と、敵が二月のうちに着く城を危うい順に並べ、近い城から
           後詰を差し向ける。出すのは受け持ちの城からで、危うい城そのものからは
           引かない（守りを薄くしては本末が転倒する）。 */
        const 危うい城 = [];
        for (const c2 of s.castles) {
          if (!受けの城.has(c2.id)) continue;
          const 囲 = (s.sieges || []).find((x) => x.castleId === c2.id);
          const 迫 = (s.armies || []).filter((a) => a.target === c2.id && a.faction !== s.player
            && !underMyBanner(s, a.faction, s.player) && !atPeace(s, s.player, a.faction));
          if (!囲 && !迫.length) continue;
          const 寄せ手 = 囲 ? (s.armies.find((a) => a.id === 囲.armyId) || null) : null;
          /* 着くまでの刻み（キャンペーンは十日ごと、支度の残りも数える。風雲モードは月ごと） */
          const 刻数 = 囲 ? 0
            : Math.min(...迫.map((a) => (十日 ? 着くまでの刻み(s, a) : Math.max(1, marchMonthsOf(a.path || []) || 1))));
          危うい城.push({ c: c2, 囲, 寄せ手, 迫, 刻: 刻数,
            敵兵: (寄せ手 ? 寄せ手.men : 0) + 迫.reduce((t, a) => t + a.men, 0) });
        }
        危うい城.sort((a, b) => a.刻 - b.刻 || b.敵兵 - a.敵兵);
        /* 後詰を一手立てる。立てられたら真を返す。 */
        const 後詰を立てる = (危) => {
          const 要 = Math.max(700, Math.round(危.敵兵 * 0.8));
          const 拠ら = s.castles.filter((c2) => 受けの城.has(c2.id) && c2.id !== 危.c.id)
            .map((c2) => ({ c2, 道: 軍の道(s, s.player, c2.id, 危.c.id) })).filter((x) => x.道)
            .sort((a, b) => a.道.length - b.道.length);
          for (const { c2, 道 } of 拠ら) {
            const gs = s.generals.filter((x) => x.at === c2.id && x.faction === s.player
              && !x.captive && !x.lord);
            if (!gs.length) continue;
            const 余 = c2.local + gs.reduce((a, x) => a + x.retinue, 0) - minGarrison(c2);
            if (余 < 400) continue;
            const take = [...gs].sort((a, b) => b.lead - a.lead).slice(0, 2);
            const 出 = Math.round(余 * 0.8);
            const loc = Math.max(0, Math.min(c2.local, 出 - take.reduce((a, x) => a + x.retinue, 0)));
            if (loc < 150) continue;
            c2.local -= loc;
            const tk = rosterTake(c2.rost || newRoster(c2.local + loc, `loc-${c2.id}`), loc);
            c2.rost = tk.rest;
            const 糧 = Math.max(0, Math.min(Math.round(c2.food), Math.round(出 * 0.5)));
            c2.food = Math.max(0, c2.food - 糧);
            const a2 = { id: 軍の名(s, "g"), faction: s.player, from: c2.id,
              gens: take.map((x) => x.id), local: loc, localTrain: c2.localTrain, rost: tk.taken,
              men: loc + take.reduce((t, x) => t + x.retinue, 0), at: c2.id,
              path: 道, prog: 0, food: 糧, target: 危.c.id, relief: 危.c.id, 旗頭: 旗.id };
            for (const t of take) t.at = null;
            支度を付ける(s, a2);
            /* 一城だけでは後詰にならない。近隣の受け持ちからも寄せる。まだ囲まれていない城なら、敵が着くまでに
               間に合う支度で済む城から寄せる（間に合わぬときも、十日の支度で済む城からは寄せる） */
            const 支度の限り = 危.囲 ? Infinity : Math.max(1, 危.刻 - 道の刻み(s, 道, s.player));
            const 寄 = 近隣から兵を寄せる(s, s.player, c2, a2, { 道: 軍の道, 限り: 3, 歩: 4, 要る: 要, 支度の限り,
              選べる: (x) => 受けの城.has(x.id) && x.id !== 危.c.id });
            s.armies.push(a2);
            if (危.囲) 危.囲.relief = a2.id;
            const 敵名 = 危.寄せ手 ? (s.factions[危.寄せ手.faction] || {}).name
              : (s.factions[(危.迫[0] || {}).faction] || {}).name || "寄せ手";
            events.push(`【方面軍】${旗.name}が${危.c.name}へ後詰を差し向けた`
              + `（${c2.name}より${fmt(a2.men)}人`
              + `${寄.length ? `・${寄.map((q) => q.城.name).join("・")}より加勢` : ""}`
              + `／${着く見込み(a2)}）。${危.c.name}は${敵名}の`
              + `${fmt(危.敵兵)}人に${危.囲 ? "囲まれている" : "迫られている"}。`);
            return true;
          }
          return false;
        };
        for (const 危 of 危うい城) {
          if (危.刻 > 2 * 月の刻み(s)) continue;          // まだ遠い（二月より先）。手を割かない
          /* すでに救いの手が向かっているなら、重ねて出さない。 */
          if ((s.armies || []).some((a) => a.faction === s.player && a.relief === 危.c.id)) continue;
          if (危.囲 && 危.囲.relief) continue;
          後詰を立てる(危);
        }

        /* ────────────── 一の二、用の済んだ陣を払う（GDD 6.4）

           在陣したまま次の下知の無い手が、何か月も残っていた。攻めの手がほかに
           出ているあいだは陣払いが走らず、受け持ちのどこかが危ういだけでも
           払わなかったからである。兵も将も城に戻らず、人事も政務も止まる。

           守っている城がまだ危ういなら残す。そうでなければ、在陣の月を数え、
           三月を越えて用が無ければ帰す。次の攻めに要るなら、そのとき改めて
           受け持ちから催せばよい。 */
        for (const a of 手勢()) {
          if (!a.在陣 || a.sieging || a.target) continue;
          if (a.relief && 危うい城.some((x) => x.c.id === a.relief)) { a.在陣待ち = 0; continue; }
          a.在陣待ち = (a.在陣待ち || 0) + 1;              // 待った刻みの数
          if (a.在陣待ち <= 3 * 月の刻み(s)) continue;
          const 陣 = s.castles.find((c2) => c2.id === a.在陣);
          const 兵 = a.men, 帰 = withdrawArmy(s, a);
          if (帰) events.push(`【方面軍】${陣 ? 陣.name : "陣"}の在陣が長く、用も無いので${旗.name}は陣を払った`
            + `（${fmt(兵)}人が${帰.name}へ帰陣）。`);
        }

        /* ────────────── 二、攻め（GDD 6.4）

           もとは「手勢がひとつでも動いていれば何もしない」としていたので、旗頭は
           一度にひとつの城しか攻められなかった。四国五国を預けても戦は一筋である。
           遊ぶ側の申し出は「多方面に軍を展開するようにする。城を防衛しに行きつつ、
           他城を攻めたり、複数の城を攻めたりして合理的に動くようにしてほしい」で
           あった。

           預かる国の数で手数を決める。一国二国なら一手、三国四国で二手、五国から
           三手までとする。後詰は手数のうちに数えない――守りは攻めの都合で止める
           ものではないからである。

           キャンペーンでは、攻めを考えるのは旗頭ごとに月に一度（core/toki.js 考える旬）。守りは上のとおり十日ごと */
        if (!考える日か(旗.id)) continue;
        const 手数 = Math.min(3, 1 + Math.floor(Math.max(0, 受.length - 1) / 2));
        const 任せ = 旗頭に任せきりか(s, 旗, 旗頭の的家);
        /* いま攻めに出ている手。後詰（relief）と、在陣して次を待つ手は数えない。 */
        const 攻めの手 = () => 手勢().filter((a) => !a.relief && (a.target || a.sieging)).length;
        /* 狙い済みの城には重ねて手を立てない。ただし先手が野の敵を削りに出ている城へは、
           あとから本隊を送る（下の 攻めを立てる・先手） */
        const 狙い済み = () => new Set(手勢().filter((a) => a.target && !a.先手).map((a) => a.target));
        const 試した = new Set();                     // この月に当たってみた城（兵が揃わなかった城も）
        let 待ちを報せた = false;
        const 避ける = (c2) => 旗頭は断られたか(s, 旗.id, c2.id) || 狙い済み().has(c2.id) || 試した.has(c2.id);
        /* 旗頭も、船戦の勝ち目が六割に届かない海は渡らない（第三試作版）。渡れずにいることは、
           同じ城について半年に一度だけ伝える */
        const 海も見る道 = (s2, f2, a2, b2) => 寄せる道(s2, f2, a2, b2, 軍の道(s2, f2, a2, b2));
        const 見立てる = (道 = 海も見る道) => 旗頭の狙い(s, 旗, { 道, 旗の下: underMyBanner,
          受け持ち: 旗頭の受け持ち, 的家: 旗頭の的家, 避ける });
        const 海を告げる = (的) => {
          const 今 = s.year * 12 + s.month, 前 = (s.旗頭の海待ち || {})[旗.id];
          if (前 && 前.城 === 的.id && 今 - 前.月 < 6) return;
          s.旗頭の海待ち = { ...(s.旗頭の海待ち || {}), [旗.id]: { 城: 的.id, 月: 今 } };
          events.push(`【方面軍】${旗.name}は、海の向こうの${的.name}（${s.factions[的.faction].name}）へ渡れずにいる`
            + "（船戦の勝ち目が六割に届かない）。水軍衆を味方にするか、陸の道を開けば進める。");
        };
        /* 許された城（大名が城ごとに許したもの）。手数のぶんだけ順に当たる。 */
        const 許された = () => (s.旗頭の許し || []).filter((x) => x.旗頭 === 旗.id)
          .map((x) => s.castles.find((c2) => c2.id === x.castleId))
          .filter((c3) => c3 && c3.faction !== s.player && !underMyBanner(s, s.player, c3.faction)
            && !狙い済み().has(c3.id));

        /* 一手を立てる。在陣している手勢があればそれを進め、無ければ受け持ちから催す。

           残る手が多いうちは、近隣から寄せる城の数を絞る。手数のぶん別々の城へ
           向けると決めたのに、一手目が受け持ちじゅうの兵を吸い上げては、二手目を
           立てる兵が残らない。実測では、五国を預けた旗頭が一手目に一万二千を集め、
           二手目が一度も立たなかった。 */
        const 攻めを立てる = (的, 残る手) => {
          /* 出征の見立て（上の 出征の見立て・core/shussei.js）で、城兵の三倍（将が優れていれば
             二.四倍まで）と、来うる後詰・城に陣を張る軍の一.三倍を集める。寄せるのは望む
             （要るの一.三倍）まで。もとは守兵と後詰の一.六倍を要るとし、その九割で発っていた */
          const 寄せ限り = 残る手 > 1 ? 4 : 6;
          const 寄せ歩 = 残る手 > 1 ? 4 : 6;
          const 先に出た = 手勢().filter((a) => a.先手 && a.target === 的.id).reduce((t, a) => t + (a.men || 0), 0);
          const 在 = 手勢().find((a) => a.在陣 && !a.sieging && !a.target && !a.relief);
          if (在) {
            const 陣城 = s.castles.find((c2) => c2.id === (在.在陣 || 在.at));
            const 道 = 陣城 && 海も見る道(s, s.player, 陣城.id, 的.id);
            if (陣城 && 道) {
              const 在の将 = (在.gens || []).map((id) => s.generals.find((x) => x.id === id)).filter(Boolean);
              const 見在 = 出征の見立て(s, s.player, 的, 在の将);
              const 要る兵 = Math.max(0, 見在.要る - 先に出た), 望む兵 = Math.max(0, 見在.望む - 先に出た);
              /* 寄せる前の軍の姿を控える。揃わずに陣を進めないなら、寄せた兵をもとの城へ戻し、
                 軍も寄せる前に戻す（寄せを返す は城の側だけを戻す）。戻さねば、揃わぬ月に寄せた兵と
                 将が、そのあと陣を払うときに在陣の軍の帰り先へまとめて入ってしまう */
              const 寄せる前 = { local: 在.local, men: 在.men, food: 在.food, rost: 在.rost, gens: 在.gens,
                支度: 在.支度, 出どころ: 在.出どころ ? [...在.出どころ] : undefined };
              const 寄 = 在.men < 望む兵
                ? 近隣から兵を寄せる(s, s.player, 陣城, 在, { 道: 軍の道, 限り: 寄せ限り, 歩: 寄せ歩,
                  要る: 望む兵, 選べる: (x) => 受けの城.has(x.id) })
                : [];
              if (在.men >= 要る兵) {
                /* 在陣の軍が次の城へ向かうときも、合わせて半年分になるまで積む（core/kakomi.js 攻めに積む糧。もとの
                   〇.六石を下回らせない） */
                const 積 = Math.max(0, Math.min(Math.round(陣城.food),
                  Math.max(Math.round(在.men * 0.6), Math.round(在.men * 攻めに積む糧(s) - (在.food || 0)))));
                陣城.food = Math.max(0, 陣城.food - 積);
                在.food = (在.food || 0) + 積;
                在.在陣 = null; 在.在陣待ち = 0; 在.target = 的.id; 在.path = 道; 在.prog = 0;
                在.sieging = false; 在.reinforced = false; 在.seaDone = false;
                在.from = 陣城.id; 在.at = 陣城.id;
                支度を付ける(s, 在);
                events.push(`【方面軍】${旗.name}が${陣城.name}の陣を進め、${的.name}`
                  + `（${s.factions[的.faction].name}）へ向かう`
                  + `${寄.length ? `。${寄.map((q) => q.城.name).join("・")}より加勢` : ""}`
                  + `／兵${fmt(在.men)}人・要り${fmt(要る兵)}人・${着く見込み(在)}。`);
                return true;
              }
              if (寄.length) {
                寄せを返す(寄);
                Object.assign(在, 寄せる前);
                if (!在.出どころ) delete 在.出どころ;
                if (在.支度 == null) delete 在.支度;
              }
              if (!待ちを報せた) {
                待ちを報せた = true;
                events.push(`【方面軍】${旗.name}は${陣城.name}に在陣し、${的.name}を攻めるに足る兵`
                  + `（${fmt(要る兵)}人）が揃うのを待っている（いま${fmt(在.men)}人）。`);
              }
              return false;
            }
          }
          /* 催す城は一つに決め打ちしない（GDD 6.4）。

             もとは「いちばん近い城」だけを見て、そこに出せる将や兵が無ければ
             その月は何もしなかった。受け持ちが十国あっても、手前の一城が痩せて
             いるというだけで方面軍が止まる。近い順に当たり、出せる城が見つかる
             まで下っていく。 */
          const 拠ら = s.castles.filter((c2) => 受けの城.has(c2.id))
            .map((c2) => ({ c2, 道: 海も見る道(s, s.player, c2.id, 的.id) })).filter((x) => x.道)
            .sort((a, b) => a.道.length - b.道.length);
          if (!拠ら.length && s.castles.some((c2) => 受けの城.has(c2.id) && 軍の道(s, s.player, c2.id, 的.id))) 海を告げる(的);
          for (const 発 of 拠ら) {
          const { c2, 道 } = 発;
          const gens3 = s.generals.filter((x) => x.at === c2.id && x.faction === s.player
            && !x.captive && !x.lord);
          if (!gens3.length) continue;
          const avail3 = c2.local + gens3.reduce((a, x) => a + x.retinue, 0) - minGarrison(c2);
          if (avail3 < 400) continue;
          const 余地3 = 出征の余地(s, s.player);           // 方面軍も家の出征の余地の内
          if (余地3 < 400) continue;
          const take3 = [...gens3].sort((a, b) => b.lead - a.lead).slice(0, 3);
          const send3 = Math.min(Math.round(avail3 * 0.85), 余地3);
          const loc3 = Math.max(0, Math.min(c2.local, send3 - take3.reduce((a, x) => a + x.retinue, 0)));
          if (loc3 < 200) continue;
          c2.local -= loc3;
          const tk3 = rosterTake(c2.rost || newRoster(c2.local + loc3, `loc-${c2.id}`), loc3);
          c2.rost = tk3.rest;
          /* 攻めの軍には、蔵にあるだけ半年分までを積む（core/kakomi.js 攻めに積む糧）。蔵が乏しくても、もとの〇.六石は持たせる */
          const 糧3 = Math.max(Math.round(send3 * 0.6), Math.min(Math.round(c2.food || 0), Math.round(send3 * 攻めに積む糧(s))));
          const 軍2 = {
            id: 軍の名(s, "h"), faction: s.player, from: c2.id, gens: take3.map((x) => x.id),
            local: loc3, localTrain: c2.localTrain, rost: tk3.taken,
            men: loc3 + take3.reduce((a, x) => a + x.retinue, 0), at: c2.id,
            path: 道, prog: 0, food: 糧3, target: 的.id, 旗頭: 旗.id,
          };
          支度を付ける(s, 軍2);
          for (const t3 of take3) t3.at = null;
          const 蔵3 = c2.food;
          c2.food = Math.max(0, c2.food - 糧3);
          /* 方面軍も、別の敵と境を接する城からは根こそぎ引かない（GDD 6.4）。
             受け持ちの守りを空けて出れば、留守を突かれる。 */
          const 旗の境 = (x) => (s.castles || []).some((y) => {
            if (y.faction === x.faction || y.faction === 的.faction) return false;
            if (underMyBanner(s, x.faction, y.faction) || atPeace(s, x.faction, y.faction)) return false;
            const p4 = findPath(x.id, y.id);
            return p4 && p4.length - 1 <= 1;
          });
          const 見2 = 出征の見立て(s, s.player, 的, take3);
          const 要る兵 = Math.max(0, 見2.要る - 先に出た), 望む兵 = Math.max(0, 見2.望む - 先に出た);
          const 寄 = 近隣から兵を寄せる(s, s.player, c2, 軍2, {
            道: 軍の道, 限り: 寄せ限り, 歩: 寄せ歩, 要る: 望む兵,
            選べる: (x) => 受けの城.has(x.id) && !旗の境(x),
          });
          /* 方面軍も、まとまるまで出さない。小刻みに出しては各個に潰される。
             ただし城に相手方の軍が陣を張っていれば、それを野で破れるだけの兵（野の敵の一.三倍）と、
             着いて城兵を退けるだけの兵（城兵の一.五倍）で先手として出す（采配の先手と同じ） */
          const 旗の底 = Math.min(1500, 要る兵);
          const 先手 = 軍2.men < 要る兵 && 見2.野の敵 > 0 && !先に出た
            && 軍2.men >= Math.max(旗の底, 見2.野の敵 * 見2.野, 見2.守 * 1.5);
          if ((軍2.men < 要る兵 && !先手) || 軍2.men < 旗の底) {
            c2.local += loc3; c2.rost = [...(c2.rost || []), ...tk3.taken];
            c2.food = s.風雲 ? c2.food + 糧3 : 蔵3;
            for (const t3 of take3) t3.at = c2.id;
            寄せを返す(寄);
            continue;
          }
          if (先手) 軍2.先手 = true;
          軍2.要り = 要る兵; 軍2.的の守 = 見2.守;
          s.armies.push(軍2);
          events.push(`【方面軍】${旗.name}が${c2.name}${十日 ? "で出陣の支度にかかった" : "より出陣"}。${的.name}`
            + `（${s.factions[的.faction].name}）を目指す`
            + `${先手 ? "（先手。城に陣を張る軍を野で削り、本隊を待つ）" : ""}`
            + `${寄.length ? `。${寄.map((q) => q.城.name).join("・")}より加勢` : ""}`
            + `／兵${fmt(軍2.men)}人・要り${fmt(要る兵)}人・${着く見込み(軍2)}。`);
          return true;
          }
          return false;
        };

        /* 手数のぶんだけ、別々の城へ向ける。兵の揃わぬ城は飛ばして次の城に当たる
           （攻められそうな城があれば攻める）。一つの月に当たるのは四城まで。 */
        let 残る手 = 手数 - 攻めの手();
        while (残る手 > 0 && 試した.size < 4) {
          let 的 = 許された().find((c3) => !試した.has(c3.id)) || null;
          if (!的 && 任せ) {
            const 狙 = 見立てる();
            if (狙) 的 = 狙.的;
            /* 攻める先が海の向こうにしか無いのなら、動かない訳を伝える */
            else if (!試した.size) { const 海の先 = 見立てる(軍の道); if (海の先) 海を告げる(海の先.的); }
          }
          if (!的) break;
          試した.add(的.id);
          if (攻めを立てる(的, 残る手)) 残る手--;
        }
        /* 攻める先が無いなら、願い出るか、陣を払う。 */
        if (!攻めの手()) {
          const 在 = 手勢().find((a) => a.在陣 && !a.sieging && !a.target && !a.relief);
          if (!任せ && !許された().length && !s.旗頭の願い && !断りの直後か(s, 旗.id)) {
            const 狙 = 見立てる();
            if (狙) {
              s.旗頭の願い = { 旗頭: 旗.id, castleId: 狙.的.id, y: s.year, m: s.month };
              const 陣 = 在 && s.castles.find((c2) => c2.id === 在.在陣);
              events.push(`【方面軍】${旗.name}より、${狙.的.name}（${s.factions[狙.的.faction].name}）を`
                + `攻めたいとの願いがあった`
                + `${陣 ? `（いまは${陣.name}に在陣・${fmt(在.men)}人）` : ""}。`);
              continue;
            }
          }
          /* 攻める先も願いも無いのに陣を張り続けては、兵が遊ぶ。陣を払って城へ返す。
             ただし受け持ちが危ういうちは払わない――そこが次の戦場になる。 */
          if (在 && !危うい城.length && !(s.旗頭の願い && s.旗頭の願い.旗頭 === 旗.id)) {
            for (const q of 旗頭の陣を払う(s, 旗.id)) {
              events.push(`【方面軍】攻める先が無く、${旗.name}は${q.陣 ? q.陣.name : "陣"}の陣を払った`
                + `（${fmt(q.兵)}人が${q.帰.name}へ帰陣）。`);
            }
          }
        }
      }
      /* 旗頭は調略も差配する（GDD 6.4 / 11.2）。月に一度。
         金は旗頭に預けた高から出る。方面の実入りに目盛りを掛けたものである。 */
      for (const 旗 of s.generals.filter((g) => 月替 && g.faction === s.player && g.役 === "旗頭" && !g.captive && !g.風雲の主)) {
        const 高 = 旗頭の預け高(s, 旗, { 受け持ち: 旗頭の受け持ち });
        const 使 = (s.plots || []).filter((p) => p.旗頭 === 旗.id).length;
        if (使) continue;                                  // 一人一つ
        /* 調略は後回しである（GDD 6.4）。

           方面を預かる者の務めは、まず兵を満たすこと、次に国を富ませること、
           そのうえで敵の内を崩すことである。受け持ちの城に兵の欠けがあるうちは、
           金を調略へ回さない。 */
        const 欠け = 高.城.reduce((a2, c2) => {
          const gs2 = s.generals.filter((x) => x.at === c2.id && x.faction === c2.faction && !x.captive);
          const 器2 = troopCap(c2, s.factions[c2.faction].mobilization, s);
          return a2 + Math.max(0, 器2 - (c2.local + gs2.reduce((t, x) => t + x.retinue, 0)));
        }, 0);
        if (欠け > 0) continue;
        旗頭の調略(s, 旗, { 残: 高.預け, 告げる: (t) => events.push(t), 受け持ち: 旗頭の受け持ち });
      }
      // 済んだ攻めの許しを片づける（落とした城・主の変わった家）
      済んだ許しを片づける(s);
      // 本拠は当主のいる城を追う。陣触れはここから出る（GDD 6.4）
      本拠を追う(s);
      for (const q of 将の無い軍を解く(s)) {
        if (q.faction !== s.player || !q.先) continue;
        events.push(`将のいない軍を解き、兵${fmt(q.men)}人は${q.先.name}へ返した。`);
      }
      /* 危急の報せ（GDD 7.4 / 9.2）。

         自家の城へ敵の軍が向かっているなら、着く前に告げる。着いてから援軍を出しても間に合わない。
         出すか出さぬかを決められるのは、いましかない。

         着いた月送りに味方の援軍も着けば、城下の野戦になる（MapScreen の後詰の野戦）。

         キャンペーンでは、敵が支度を始めたときに告げる（遊ぶ側の申し出：「対象の家には準備の段階で急報として報告させる
         ほうがいいですよね」）。敵の支度も援軍の支度も十日かかるので、発ってからの急報では、援軍が敵より十日遅れる。
         兵の数は、発つ城を偵察してあるときだけ分かる（そうでなければ、発ったときに分かる）。告げるのは、支度を始めたときと
         発ったときの二度。十日ごとに同じことを繰り返さない */
      if (!s.autoPlay) {
        s.危急 = [];
        for (const a of s.armies) {
          if (!a.target || a.sieging) continue;
          if (underMyBanner(s, a.faction, s.player)) continue;      // 味方の軍
          const c = s.castles.find((x) => x.id === a.target);
          if (!c || !underMyBanner(s, s.player, c.faction)) continue;
          if (援けに着く(s, a, c)) continue;                        // 援けに来る軍（従属・同盟の家や、主家の援軍）
          if (十日) {
            const 刻数 = 着くまでの刻み(s, a), 支度中 = 支度中か(a);
            s.危急.push({ castleId: c.id, armyId: a.id, 家: a.faction, men: 敵の兵が分かるか(s, a) ? a.men : null,
              月: Math.max(1, Math.ceil(刻数 / 月の刻み(s))), 刻: 刻数, 支度中, 元: a.at });
            const 文 = 急報の文(s, a, c);
            if (文) events.push(文);
            continue;
          }
          const 月 = Math.max(1, marchMonthsOf(a.path || []) || 1);
          s.危急.push({ castleId: c.id, armyId: a.id, 家: a.faction, men: a.men, 月 });
          events.push(`【急報】${c.name}へ${s.factions[a.faction].name}の軍${fmt(a.men)}人が向かっている`
            + `（およそ${月}ヶ月で着く）。援軍を出すなら、いま他の城から${c.name}へ出陣させよ。`);
        }
      }
      /* 約束を交わした家（同盟・従属・臣従）の城が危うければ、使者が来る（core/engun.js 援軍の求めを立てる）。
         もとは月送りの半ば、采配が兵を出す前に見ていた。敵が発った月には使者が来ず、着く月の初めに来る
         ので、近い城では、使者の窓を読んでいるあいだに城が落ちていた */
      for (const 文 of 援軍の求めを立てる(s)) events.push(文);
      /* 旗頭と寄騎の筋を繕う（GDD 6.4）。
         国を失えばその国の旗頭は役を離れ、旗頭でなくなれば寄騎も解ける。
         城が動くのは月送りの中なので、繕いもここで回す。 */
      for (const fid of Object.keys(s.factions)) {
        for (const g of 国主を繕う(s, fid)) {
          if (fid === s.player) events.push(`${g.name}は預かる国を失い、国主の役を離れた。`);
        }
        for (const g of 寄騎を繕う(s, fid)) {
          if (fid === s.player) events.push(`${g.name}は寄親を離れた。`);
        }
        for (const g of 旗頭を繕う(s, fid)) {
          if (fid === s.player) events.push(`${g.name}は受け持ちを保てなくなり、旗頭の役を離れた。`);
        }
        /* 受け持ちの城から城主が欠けたら、旗頭が手許の城から宛てがう（GDD 6.4）。
           繕いのあとに回す――役と寄親の筋が定まってから人を配るためである。 */
        for (const r of 旗頭が城主を宛てがう(s, fid)) {
          if (fid !== s.player) continue;
          events.push(`【方面軍】${r.旗.name}が${r.城.name}の城主に${r.将.name}を据えた`
            + `（${r.元.name}より／${r.城代 ? "身代が足らず城代" : "城主"}）。`);
          s.chronicle.push({ y: s.year, m: s.month,
            text: `${r.旗.name}が${r.城.name}に${r.将.name}を入れた。` });
        }
      }
      if (月替) s.orders = {};
      使者を留める(s);                            // 水軍衆を誘っている使者は、成るまでその務めにかかりきりになる
      // 行き合いの野戦を控えている軍は、決着がつくまで城攻めに進ませない。
      // 退いた軍もここで落ちる。
      /* 着いた順（GDD 9.2）。

         同じ城へ、敵の軍と味方の援軍が同じ月に着くことがある。このとき味方を先に
         処理すると、援軍は黙って入城してしまい、そのあとの野戦には出られない。
         援軍を出したのに間に合わなかったようにしか見えない。

         敵の到着を先に処理する。そうすれば、まだ入城していない味方の援軍を見つけて、
         城下の野戦（後詰）に持ち込める。 */
      const 敵地 = (a) => {
        const c = s.castles.find((x) => x.id === a.at);
        return c && !underMyBanner(s, a.faction, c.faction) && !援けに着く(s, a, c) ? 0 : 1;
      };
      s.pendingArrivals = arrivals
        .filter((a) => !行き合い留め.has(a.id) && s.armies.some((x) => x.id === a.id))
        .sort((x, y) => 敵地(x) - 敵地(y))
        .map((a) => a.id);
      /* 代替わりの報せ（GDD 6.3）。

         succeed は月送りのあちこちから呼ばれる（寿命、討死、捕縛、内応、隠居）。
         そのつど戦国記に一行残るだけだったので、自家の当主が替わっても気づかぬ
         ことがあった。家の大事であるから、月送りの報せに必ず立てる。 */
      for (const k of s.代替わり || []) {
        const fn = (s.factions[k.faction] || {}).name || "家";
        if (k.faction === s.player) {
          events.push(k.retire
            ? `【代替わり】${k.先代}が隠居し、${k.当主}が当主となった。`
            : `【代替わり】${k.先代}が${k.cause}。${k.当主}（${k.age}歳）が家督を継いだ。`
              + `${k.blood ? "" : "血筋の者ではなく、家中は揺れている。"}`);
          if (k.改名) events.push(`【家名】${k.改名.前}を改め、以後${k.改名.後}と称する。`);
        } else {
          events.push(k.改名
            ? `${k.改名.前}で代替わりがあり、${k.当主}が継いで${k.改名.後}と称した。`
            : `${fn}で代替わりがあり、${k.当主}が家督を継いだ。`);
        }
      }
      /* 盤の見回りは、月送りの締めに置く（GDD 6.4）。

         合戦も内応も寝返りも、この月のうちに起きる。見回りを途中に置くと、
         その後で城の主が変わった場合に、乱れたまま一月が終わる。遊ぶ側には
         「敵城に将が立っている」姿がそのまま見えてしまう。締めで拾えば、
         月が明けたときの盤は必ず整っている。 */
      {
        /* 城を失ったまま人だけ残る家を片づける。落城のほかに内応・寝返りでも
           最後の城は移る。その一つ一つに書き添えるより、ここで拾うほうが漏れがない。 */
        for (const q of 城なき家を片づける(s)) {
          if (q.winner !== s.player) continue;
          events.push(`${(s.factions[q.fid] || {}).name}の残党を始末した。`);
        }
        /* 奪われた城を本領としたままの者を繕う（GDD 6.4）。
           禄高は本領から出る。他家のものとなった城から己の身代が出てはならない。 */
        /* 旗の下が保てるか、月ごとに検め直す（GDD 12.1）。
           石高の比は結ぶ瞬間にしか見ていなかった。主が力を失えば旗は保てない。 */
        for (const q of 月替 ? 旗の下を検め直す(s) : []) {
          const 主名 = (s.factions[q.主] || {}).name, 下名 = (s.factions[q.下] || {}).name;
          const 文 = q.後 === "中立"
            ? `${下名}が${主名}の旗の下を離れ、自立した（${主名}の石高は${下名}の${q.比.toFixed(1)}倍に落ちていた）。`
            : `${下名}が${主名}への臣従を解き、従属に改めた（石高の差が縮んだ）。`;
          s.chronicle.push({ y: s.year, m: s.month, text: 文 });
          if (q.主 === s.player || q.下 === s.player) events.push(文);
        }
        本拠を追う(s);                            // 本領の繕いは本拠を当てにする。先に据える
        for (const q of 奪われた本領を繕う(s)) {
          if (q.faction !== s.player) continue;
          events.push(`${q.name}は本領を失い、${(s.castles.find((c) => c.id === q.本領) || {}).name}に居を移した。`);
        }
        const 繕 = 盤の乱れを繕う(s);
        for (const q of 繕.居所) {
          if (q.gen.faction !== s.player) continue;
          events.push(`${q.gen.name}は${q.先.name}へ引き移った。`);
        }
        /* 役の繕いも、締めでもう一度回す（GDD 6.4）。

           役の繕いは月送りの半ばにある。ところが当主が居を移すのはそれより後で
           あるから、当主が国主のいる国へ移った月だけ、当主と国主が同じ国に並ぶ。
           実測では大友義鑑が久留米城へ居を移した一五四七年五月がそれで、翌月には
           繕われるものの、その一月は掟に背いた盤が遊ぶ側に見えていた。
           動きがことごとく済んだここで、もう一度検める。 */
        /* 城主の札の絶えた城に、いまの城主を据え直す（GDD 6.4）。

           城主は任じた者に固定するのだから、討たれても出奔しても、そのままでは
           札の無い城が残る。札が無い城は「居る者のうち最も身代の高い者」に落ちて
           しまい、また月ごとに揺れる。留守を預かる者をそのまま札にする。 */
        /* 年が改まれば、城の名も改まる（GDD 4.7）。稲葉山が岐阜に、黒川が若松に。 */
        /* 報せは events に積むだけでよい。月送りの締めで年代記へ流し込まれるので、
           ここで s.chronicle にも積むと同じ一行が二度並ぶ（実測：一五六七年の岐阜）。 */
        for (const q of 月替 ? 城の名を改める(s, { 告げる: (t) => events.push(t) }) : []) {
          /* 本拠や名指しの控えは id で持つので、名が変わっても壊れない。 */
          void q;
        }
        /* 人の名も年につれて改まる（GDD 4.7）。藤吉郎が秀吉に、元康が家康に。 */
        if (月替) 武将の名を改める(s, { 告げる: (t) => events.push(t) });
        /* 家の尺（core/rank.js）。この月に上がった身分を控えてから、家の石高で尺を
           量り直す。城を取り、また失ったぶんは、ここで次の月の境に映る。役の繕いは
           改めた境で測るが、古参の身分は控えで据え置かれる。 */
        for (const r of 月替 ? 家の尺を改める(s, { 恩賞: auto }) : []) {
          /* 遊ぶ側の家の尺が一割上がるごとに知らせる。望む知行も身分の境も上がる。 */
          if (r.fid !== s.player) continue;
          const f = s.factions[r.fid];
          if (f.尺の報せ == null) f.尺の報せ = r.前;    // 前に知らせた尺。そこから一割上がれば知らせる
          if (r.後 >= f.尺の報せ + 0.1) {
            events.push(`家が大きくなった（家の尺 ${f.尺の報せ.toFixed(2)} → ${r.後.toFixed(2)}）。家臣の望む知行と身分の境が上がる。`
              + `すでに就いた身分はそのまま。望みに足りぬ者には加増を。`);
            f.尺の報せ = r.後;
          } else if (r.後 < f.尺の報せ) f.尺の報せ = r.後;
        }
        二重の城主を解く(s);
        城主の札を据える(s);
        for (const fid of Object.keys(s.factions)) {
          for (const g of 国主を繕う(s, fid)) {
            if (fid === s.player) events.push(`${g.name}は国主の役を離れた。`);
          }
          for (const g of 旗頭を繕う(s, fid)) {
            if (fid === s.player) events.push(`${g.name}は受け持ちを保てなくなり、旗頭の役を離れた。`);
          }
          寄騎を繕う(s, fid);
        }
        /* 郡代（郡の導入の段階二）。務められなくなった者を外し、他家の城と、差配を
           国主・旗頭に預けた城の空いた郡を埋める。遊ぶ側の直轄の城は遊ぶ側が任じる。
           寄親が任じたときだけ、遊ぶ側に知らせる。 */
        郡代を整える(s);
        for (const r of 月替 ? 郡代を任ずる差配(s) : []) {
          if (r.寄親) events.push(`${r.x.name}が${r.郡.名}の郡代に任じられた（${r.寄親.name}の差配）。`);
        }
      }
      s.代替わり = [];
      s.monthEvents = 月替 ? [...(s.よその報せ || []), ...events] : events;
      if (月替) delete s.よその報せ;
      /* 締めで年代記へ流す。ただし、すでにこの月の年代記に載っている一行は重ねない。

         報せの積み方は場所によって二通りある。年代記へ直に積んでから、遊ぶ側の
         家の分だけ events にも積む所（同盟・寝返り・出奔など）と、events だけに
         積む所（改名・役の繕いなど）である。前者は遊ぶ側の出来事にかぎって
         年代記に二度並んでいた（実測：二十年で四百行のうち四十七行）。
         同じ文が本当に二度起きることもある（兵糧の尽きた軍が二つ）ので、
         数で引く――events にある数から、すでに載っている数を差し引いた分だけ足す。

         「すでに載っている」は、この月送りで積んだ行で数える。月は途中で改まる
         ので、改まる前に直に積んだ行は前の月の日付を持つ。日付で数えると、
         出奔・自立のような行が前の月と今月に二度並んでいた（一五八八年の記録を
         送って、自立の報せがみな二度ずつ出た）。 */
      if (events.length) {
        const 既 = {};
        for (const x of s.chronicle.slice(記の始め)) 既[x.text] = (既[x.text] || 0) + 1;
        for (const t of events) {
          if (既[t]) { 既[t]--; continue; }
          s.chronicle.push({ y: s.year, m: s.month, text: t });
        }
      }
      if (s.chronicle.length > 400) s.chronicle = s.chronicle.slice(-400);   // 古い記録は流す
      return s;
}

/* ひと月をまとめて送る。試験と、試走の道具（tools/）が使う。ゲームの画面は 時を進める を一度ずつ呼ぶ。

   月が替わるまで進め、途中の報せもつなげて返す。遊ぶ人の返事を待つこと（街道での行き合い・船戦）が起きたら、
   そこで止めて返す（もう一度呼べば、続きから月の終わりまで進む）。風雲モードは、もとより一度でひと月進む */
export function advanceMonth(prev, g) {
  let s = 時を進める(prev, g);
  const 報せ = [...(s.monthEvents || [])];
  while (いまの旬(s) !== 0 && !(s.clashes || []).length && !s.seaCall) {
    s = 時を進める(s, g);
    報せ.push(...(s.monthEvents || []));
  }
  s.monthEvents = 報せ;
  return s;
}
