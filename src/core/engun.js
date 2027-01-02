import { atPeace, canSee, isVassal, relOf, underMyBanner, 同じ旗の下, 援けに着く } from "./state.js";
import { marchMonthsOf } from "./paths.js";
import { 先の日付, 十日刻みか, 支度中か, 着くまでの刻み } from "./toki.js";
import { fmt } from "./util.js";

/* ==========================================================================
   城方の後詰（GDD 9.2）

   遊ぶ側の申し出は「政務フェーズで、例えばプレイヤーが2万人の兵である城を攻めた場合、敵側も
   できるだけ兵数を集めて戦うようにする。…現在は、攻められた城の兵のみが野戦に出るだけなので、
   攻め落としやすくなっています。援軍（特に自軍からの援軍）を活用するようにしてください」、
   そして「援軍がいる場合で城攻めとなったら、その援軍は城攻めにも参加し、城の外で相手を
   待ち構えるような布陣（城の前面等で布陣して城攻めを防ぐ）」であった。

   もとは、敵の軍が城に着いたときの野戦（城下の野戦）に出るのは城の兵だけで、城の下に陣を張る
   味方の軍（在陣）や、同じ月に着いた後詰は加わらなかった（遊ぶ側の城だけは「後詰の野戦」に
   なっていた）。在陣の軍は、城が囲まれた翌月に囲みを衝く後詰に立つだけで、城下の野戦にも
   城攻めの盤にも出なかった。

   城方の後詰ら は、城下の野戦と城攻めの盤で城方に立つ味方の軍を選ぶ。
     ・城に着いている（道の残りが無い）。囲みに出ている軍は除く
     ・城の家と同じ家か、同じ旗の下の家の軍。約束のある他家（従属・同盟・不可侵）へ助勢に立った軍も
       同じに数える（下の 他家の助勢か）
     ・寄せ手の家とその旗の下の家の軍は除く
     ・その城に陣を張っている（在陣）か、その城を救いに来た（後詰の印 relief、あるいはその城を
       的として着いた）軍
   ========================================================================== */

/* 約束のある他家の城に、助勢として立つ軍か。
     ・援軍として着いた軍（助勢の印。core/state.js 援けに着く）… 相手がどの家でも城方に立つ
     ・その城の下に陣を張ったままの軍（在陣。印はもう無い）…… 寄せ手の家とも約束があるなら、手を出さない */
const 他家の助勢か = (s, a, castle, 寄家) => a.faction !== castle.faction
  && (a.在陣 === castle.id
    ? atPeace(s, a.faction, castle.faction) && !(寄家 && atPeace(s, a.faction, 寄家))
    : 援けに着く(s, a, castle));

export function 城方の後詰ら(s, castle, 寄せ手) {
  if (!s || !castle) return [];
  const 寄id = 寄せ手 ? 寄せ手.id : null, 寄家 = 寄せ手 ? 寄せ手.faction : null;
  return (s.armies || []).filter((a) => a && a.id !== 寄id && !a.dead && (a.men || 0) > 0
    && a.at === castle.id && (!a.path || a.path.length <= 1) && !a.sieging
    && (a.faction === castle.faction || 同じ旗の下(s, a.faction, castle.faction) || 他家の助勢か(s, a, castle, 寄家))
    && !(寄家 && (a.faction === 寄家 || 同じ旗の下(s, a.faction, 寄家)))
    && (a.在陣 === castle.id || a.relief === castle.id || a.target === castle.id));
}

/* 寄せ手の側に立つ、ほかの軍（GDD 7.4）。

   囲みの加勢 … キャンペーンだけ。城方が籠れば城下の野戦が起きないので、頼まれて来た他家の軍（aid の印）にも戦う場が
   無い。もとのように野戦の後で帰していては、来ただけで帰ることになる。そこで、囲みが続くあいだは城の前に並ばせる。
   囲みの帳に載るのは一軍だけで、加勢は「囲み中」の印だけを負う。包囲率と、強攻の比と、強攻の盤に数える。囲みが
   終わるか、兵糧が尽きれば自領へ帰る（govern/war.js 囲みに加わる）。囲む軍と同じ旗の下の家の軍が、同じ城の前に
   いるときも同じに数える */
const 着いている = (a, castle) => !!a && !a.dead && (a.men || 0) > 0 && a.at === castle.id && (!a.path || a.path.length <= 1);
const 寄せ手に付く家か = (s, 寄家, a) => a.faction !== 寄家 && (a.aid === 寄家 || 同じ旗の下(s, 寄家, a.faction));
export function 囲む軍は(s, castle) {
  const sg = s && castle && (s.sieges || []).find((x) => x.castleId === castle.id);
  return sg ? (s.armies || []).find((x) => x.id === sg.armyId) || null : null;
}
export function 囲みの加勢か(s, a, castle) {
  if (!s || s.風雲 || !castle || !着いている(a, castle) || a.在陣 || a.relief) return false;
  const 主 = 囲む軍は(s, castle);
  return !!主 && 主.id !== a.id && !同じ旗の下(s, 主.faction, castle.faction) && 寄せ手に付く家か(s, 主.faction, a);
}
/* いま囲みに並んでいる加勢の軍 */
export const 囲みの加勢ら = (s, castle) =>
  (!s || s.風雲 || !castle ? [] : (s.armies || []).filter((a) => a && a.sieging && 囲みの加勢か(s, a, castle)));
/* 寄せ手と同じ城を的として、もう城の前に着いている味方の軍（同じ家の軍と、頼まれて来た他家の軍）。城方が籠るかどうかは、
   これも合わせた総勢で見る（core/kakomi.js 籠るか） */
export const 寄せ手に並ぶ軍ら = (s, castle, 寄せ手) =>
  (!s || !castle || !寄せ手 ? [] : (s.armies || []).filter((a) => 着いている(a, castle) && a.id !== 寄せ手.id
    && a.target === castle.id && !a.在陣 && !a.relief
    && (a.faction === 寄せ手.faction || 寄せ手に付く家か(s, 寄せ手.faction, a))));

/* 城下の野戦のあと、城方に立った後詰の軍の身の振り（GDD 9.2）。
     城方が勝った（寄せ手が退いた）… 城の下に陣を張ったまま残る（次の寄せにも立つ）
     城方が敗れて城が囲まれた     … 兵が三百を超え、発ったときの三割を保っていれば、城の下に
                                     踏みとどまる（城攻めの盤では城の前に構え、翌月には囲みを
                                     衝く後詰に立つ）。そうでなければ退く
   返すのは "留まる" か "退く" */
export function 野戦の後の後詰(勝った, 兵, 発った兵) {
  if (勝った) return "留まる";
  return 兵 >= 300 && 兵 >= (発った兵 || 兵) * 0.3 ? "留まる" : "退く";
}

/* ==========================================================================
   他家への援軍（GDD 7.4 / 9.2）

   遊ぶ側の申し出は「今川が水野を攻めました。水野は従属しているので援軍の要請があったため織田家から
   援軍を出し、今川軍を撃退しました。ところが、なぜか刈谷城を織田家が攻め取ったことになっており、
   水野家が滅んでしまいました」であった。

   元は二つあった。
     一　求めの使者が、敵の着く月の初めに来ていた。使者の窓を読んでいるあいだに、画面の外で城が落ち、
         家も滅んだ。その城（もう敵の城）へ援軍が着き、敵の城を攻め取る形になった
     二　約束のある他家の城では、敵と援軍が同じ月に着いても城下の野戦にならず、敵と城の戦が画面の外で
         先に済んでいた（自家の城だけは「後詰の野戦」になっていた）

   使者は敵の軍が発った月に来るようにし、敵と援軍が城の下で出会えば城下で迎え撃つ。勝っても負けても
   城はその家のものである。
   ========================================================================== */

/* その城へ寄せる軍（まだ囲んでいないもの）。城の家・旗の下・約束のある家の軍と、援けに向かう軍は除く */
export function 寄せる軍ら(s, castle) {
  if (!s || !castle) return [];
  return (s.armies || []).filter((a) => a && !a.dead && (a.men || 0) > 0 && a.target === castle.id
    && !a.在陣 && !a.sieging && a.faction !== castle.faction
    && !援けに着く(s, a, castle) && !atPeace(s, castle.faction, a.faction));
}

/* 援けの要る城か。敵が囲んでいるか、敵の軍が向かっている城 */
export function 援けの要る城か(s, castle) {
  if (!s || !castle) return false;
  const 囲まれ = (s.sieges || []).some((sg) => {
    if (sg.castleId !== castle.id) return false;
    const 囲む = (s.armies || []).find((x) => x.id === sg.armyId);
    return !囲む || !同じ旗の下(s, 囲む.faction, castle.faction);
  });
  return 囲まれ || 寄せる軍ら(s, castle).length > 0;
}

/* 城下で迎え撃つ、遊ぶ側の軍（GDD 9.2）。

   敵の軍が城に着いたとき、その城の下に陣を張っているか、同じ月に着いた遊ぶ側の軍があれば、それを主として
   城下の野戦にする。自家の城でも、約束のある他家の城でも同じである。ほかの味方の軍は、同じ側に立って
   ともに戦う（城方の後詰ら）。遊ぶ側の軍が無ければ null を返し、城の兵を主とした戦になる
   （臣従の家の援軍だけがいるときに、その軍を主にすると、遊ぶ側が寄せ手の側に立ってしまう） */
export function 城下で迎え撃つ援軍(s, castle, 寄せ手) {
  if (!s || !castle || !寄せ手) return null;
  const 寄家 = 寄せ手.faction;
  if (援けに着く(s, 寄せ手, castle)) return null;
  const 待つ = new Set(s.pendingArrivals || []);
  return (s.armies || []).find((a) => a && a.id !== 寄せ手.id && a.faction === s.player && !a.dead && (a.men || 0) > 0
    && a.at === castle.id && (!a.path || a.path.length <= 1) && !a.sieging
    && !同じ旗の下(s, a.faction, 寄家)
    && (a.在陣 === castle.id
      ? (同じ旗の下(s, a.faction, castle.faction) || 他家の助勢か(s, a, castle, 寄家))
      : 待つ.has(a.id) && 援けに着く(s, a, castle))) || null;
}

/* 他家の城に着いた遊ぶ側の軍が、軍のまま城の下に留まるか（GDD 6.4）。

   決まりの書（data/shiyou.js 在陣）は「助けに行った味方の城にも、軍は軍のまま留まる」と定めている。
   ところが着陣の始末は、他家の城なら兵だけを城に入れ、将を本国へ帰していた。敵より先に着いた援軍が
   城の兵に化けて、援軍として戦えなかった。
     ・従属・同盟・不可侵の家の城 … 留まる
     ・臣従の家の城 …………………… 援けに来た軍（援軍・後詰の印、救いの戦に立った、城が危うい）なら留まる。
                                     ただ兵を送っただけなら、これまでどおり兵を城に入れる */
export function 他家の城に留まるか(s, a, castle) {
  if (!s || !a || !castle || s.autoPlay || a.faction !== s.player || castle.faction === a.faction) return false;
  if (underMyBanner(s, a.faction, castle.faction)) {
    return !!(a.aid || a.relief === castle.id || a.救った === castle.id || 援けの要る城か(s, castle));
  }
  return atPeace(s, a.faction, castle.faction);
}

/* 急報（GDD 7.4 / 9.2。キャンペーン）。

   攻められる家へは、敵が支度を始めたときに知らせる。遊ぶ側の申し出は「合戦の準備をして他家に攻める場合ですが、
   対象の家には準備の段階で急報として報告させるほうがいいですよね(自軍が攻められるときも)？」であった。敵の支度も
   援軍の支度も十日かかるので、発ってから知らせたのでは、援軍は敵より十日遅れる。

   知らせるのは、どの家が・どの城で・どの城を狙って兵を集めているかと、早ければいつ着くか。兵の数は、発つ城を偵察して
   あるときだけ分かり、そうでなければ発ったときに分かる。同じ軍について知らせるのは、支度を始めたときと発ったときの
   二度だけにする（軍に控える）。返すのは報せの文。知らせることが無ければ null */
export const 敵の兵が分かるか = (s, a) => {
  if (!支度中か(a)) return true;
  const 元 = (s.castles || []).find((x) => x.id === a.at);
  return !!元 && canSee(s, 元);
};
export function 急報の文(s, a, c, 家付き = false) {
  const 段 = 支度中か(a) ? 1 : 2, 前 = a.急報 && a.急報.的 === c.id ? a.急報.段 : 0;
  if (段 <= 前) return null;
  a.急報 = { 的: c.id, 段 };
  const 家 = s.factions[a.faction].name, 元 = (s.castles.find((x) => x.id === a.at) || {}).name || "領内";
  const 的 = 家付き ? `${c.name}（${s.factions[c.faction].name}）` : c.name, 日 = 先の日付(s, 着くまでの刻み(s, a));
  const 勧め = 前 ? "" : `援軍を${家付き ? "厚くする" : "出す"}なら、いま他の城から${c.name}へ出陣させよ。`;
  return 段 === 1
    ? `【急報】${家}が${元}で兵を集めている。狙いは${的}、早ければ${日}に着く`
      + `（${敵の兵が分かるか(s, a) ? `兵${fmt(a.men)}人` : "兵の数はまだ分からない"}）。${勧め}`
    : `【急報】${家}の軍${fmt(a.men)}人が${前 ? `${元}を発ち、` : ""}${的}へ向かっている（${日}に着く）。${勧め}`;
}

/* 援軍の求め（GDD 7.4）。約束を交わした家の城が攻められれば、使者が来る。

   こちらが同盟・従属の間柄なら、応じるか否かも、誰をどれだけ出すかもこちらが決める。対等な間柄だから
   である。こちらが臣従している相手からの求めは下知で、断る筋はない。

   月送りの終いに、敵の軍が発ったのを見てから呼ぶ（govern/month.js。自家の城の【急報】と同じ所）。行軍は
   どれも一月はかかるので、ここで報せれば、敵と同じ月に着く援軍を出せる。もとは敵が着く月の初めに使者が
   来たので、近い城では、返事をする前に城が落ちていた。
   キャンペーンでは、敵が支度を始めたときに使者が来る（上の 急報）。援軍にも十日の支度が要るからである。

   こちらの軍がもうその城に在るか向かっているときは、使者は来ない。かわりに、寄せる軍を【急報】で知らせる。
   返すのは月の報せに載せる文 */
export function 援軍の求めを立てる(s) {
  const 報 = [];
  if (!s) return 報;
  // 危うさが去った城は、また改めて使者を寄越しうる
  if ((s.aidAsked || []).length) {
    s.aidAsked = s.aidAsked.filter((id) => {
      const c = s.castles.find((x) => x.id === id);
      return !!c && 援けの要る城か(s, c);
    });
  }
  // 返事を待たせていた求めも、城が別の家に落ちたか、危うさが去っていれば取り下げる
  if (s.aidCall) {
    const 的 = s.castles.find((x) => x.id === s.aidCall.castleId);
    if (!的 || 的.faction !== s.aidCall.faction || !援けの要る城か(s, 的)) s.aidCall = null;
  }
  if (s.autoPlay) return 報;
  for (const c of s.castles) {
    if (c.faction === s.player) continue;
    const st = relOf(s, s.player, c.faction).state;
    if (st !== "同盟" && st !== "従属" && st !== "臣従") continue;
    if (underMyBanner(s, s.player, c.faction)) continue;   // 旗の下の家の城は、自家の城と同じに【急報】で知らせる
    const sg = (s.sieges || []).find((x) => x.castleId === c.id);
    const 囲む = sg && s.armies.find((x) => x.id === sg.armyId);
    /* 着いたばかりの軍（道の残りが無い）は、この月のうちに裁かれる。いま使者が来ても間に合わないので数えない */
    const 迫る = 寄せる軍ら(s, c).filter((a) => (a.path || []).length > 1);
    if (!sg && !迫る.length) continue;
    const 家名 = s.factions[c.faction].name;
    if (s.armies.some((a) => a.faction === s.player
      && (a.在陣 === c.id || (a.target === c.id && 援けに着く(s, a, c))))) {
      for (const a of 迫る) {
        if (十日刻みか(s)) { const 文 = 急報の文(s, a, c, true); if (文) 報.push(文); continue; }
        報.push(`【急報】${c.name}（${家名}）へ${s.factions[a.faction].name}の軍${fmt(a.men)}人が向かっている`
          + `（およそ${Math.max(1, marchMonthsOf(a.path) || 1)}ヶ月で着く）。援軍を厚くするなら、いま他の城から${c.name}へ出陣させよ。`);
      }
      continue;
    }
    if (s.aidCall || (s.aidAsked || []).includes(c.id)) continue;   // 求めは一つずつ。同じ城から何度も寄越さない
    // こちらが臣従している相手なら下知。そうでなければ頼みである。
    const 下知 = st === "臣従" && isVassal(s, c.faction, s.player);
    s.aidCall = {
      castleId: c.id, faction: c.faction, state: st, 下知, 囲まれ: !!sg,
      寄せ手: [...new Set([...(囲む ? [囲む.faction] : []), ...迫る.map((a) => a.faction)])],
      y: s.year, m: s.month,
    };
    s.aidAsked = [...(s.aidAsked || []), c.id];
    /* 使者の口上で、寄せる軍のことはこちらにも知れる（支度のさなかの軍も、地図と城の帳に出せる） */
    if (十日刻みか(s)) for (const a of 迫る) if (!a.急報) a.急報 = { 的: c.id, 段: 支度中か(a) ? 1 : 2 };
    報.push(下知
      ? `${家名}より${c.name}への援軍の下知が届いた。`
      : `${家名}より${c.name}への援軍を求められた。`);
  }
  return 報;
}

/* 使者が来たことを告げる報せの文か。使者の口上の窓がすぐに開くので、十日と二十日は、この文だけなら報せの窓を開かない（ui/MapScreen.jsx） */
export const 使者の文か = (文) => /への援軍(を求められた|の下知が届いた)。$/.test(文);
