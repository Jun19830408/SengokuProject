import { captureChance, makePrisoner, takeAsPrisoner } from "../core/capture.js";
import { canRecruit, loyaltyAfterRecruit, ruinedHouse } from "../core/house.js";
import { findPath, findPathVia, marchMonths, nodeById } from "../core/paths.js";
import { marchMonthsOf } from "../core/paths.js";
import { 出す見込み, 十日刻みか, 城にいる軍か, 月の刻み, 着くまでの刻み } from "../core/toki.js";
import { minGarrison, stipendOf, 城主を据え替える, 寄騎に取れるか, 陣触れに応じる, 陣触れの届き, 国主を繕う, 旗頭を繕う } from "../core/rank.js";
import { newRoster, rosterCut, rosterSync, rosterTake, 城の損を分ける, 軍の損を分ける } from "../core/roster.js";
import { atPeace, relOf, 主を探す, 風雲の城を取る勲功, 風雲で守られるか, 風雲の主の軍か } from "../core/state.js";
import { clamp, fmt } from "../core/util.js";
import { tryAmbush } from "../core/ambush.js";
import { persuadeResult } from "../core/capture.js";
import { succeed, pickHeir } from "../core/house.js";
import { 行き合う軍ら } from "../core/ikiai.js";
import { 寄せる道 } from "../core/naval.js";
import { rankName, 軍役の器 } from "../core/rank.js";
import { isVassal } from "../core/state.js";
import { rosterArms } from "../core/roster.js";
import { holdsProvince } from "../core/province.js";
import { underMyBanner, 同じ旗の下, 援けに着く, 本拠を追う, 奪われた本領を繕う, 軍の道, 通れる城 } from "../core/state.js";
import { 難を逃れる } from "../core/capture.js";
import { 城の保ち, 城の兵, 寄せ手の総勢, 籠るか } from "../core/kakomi.js";
import { 郡代を据える, 郡代を整える } from "../core/gun.js";
import { 囲みの加勢か, 城方の後詰ら, 寄せ手に並ぶ軍ら, 野戦の後の後詰 } from "../core/engun.js";

// ------------------------------------------------ 援軍（GDD 7.3 / 7.4）
// 各城・各勢力は「守備最低数・距離・従属度」から派遣・減員・遅参・拒否を判断する。
/* 遠征の兵糧（GDD 7.3）。

   関ヶ原も大坂の陣も、全国から兵が集まった。主君の求めがあれば、九州の
   兵も奥羽の兵も出る。呼べる先を距離で切るのは、その姿に合わない。

   縛るのは兵糧である。軍は月に一人あたり〇.〇九石を食う。囲みを布けば、道中の
   扶持に囲みの扶持が重なって倍食う（govern/month.js の囲みの段）。

   もとは「行程のぶんに陣中の二月を足す」と決め打ちしていた。これだと、着いてから
   囲みを続けられるのはどの軍も一月きりである。遊ぶ側の申し出は「連戦するにあたって、
   兵糧が二、三ヶ月したらすぐになくなる。史実に従って、在陣させる日数の限度はあると
   して、日数に応じて軍が持てる兵糧の数を変更したい」であった。

   陣中の月数を渡せるようにした。持たせるのは「道中のぶん＋陣中のぶん（囲みの倍で
   数える）」である。囲まずに在陣するだけなら、陣中のぶんは倍もつ。

     五千人・道中一月・陣中一月　一,三五〇石（元の決め打ちと同じ）
     五千人・道中三月・陣中六月　六,七五〇石
     五千人・道中三月・陣中十二月　一一,二五〇石

   加えて、城は自らの蔵を空にして援軍を出さない。留守の兵が半年食える
   だけは残す。攻められれば籠らねばならぬからである。

   これで、遠国から大軍を呼ぶには豊かな蔵が要ることになる。天下を統べる
   ほどの身代でなければ、全国からの動員はできない。 */
export const 陣中の食い扶持 = 0.09 * 2;            // 囲みを布けば月に二度食う
export const 遠征の兵糧 = (men, months, 陣中 = 1) =>
  Math.round(men * 0.09 * ((months || 1) + Math.max(0, 陣中) * 2));

/* その兵糧で、着いてから何月戦えるか（GDD 7.3）。
   囲みを続ける月数で数える。囲まずに在陣するだけなら倍もつ。 */
export const 陣中の月数 = (men, 糧, months) => {
  const 残 = Math.max(0, (糧 || 0) - men * 0.09 * Math.max(1, months || 1));
  return Math.floor(残 / Math.max(1, men * 陣中の食い扶持));
};

/* 集結を待つか（GDD 7.4）。

   援軍を城ごとに送ると、着いた順に一手ずつ寄せ手と当たる。遊ぶ側の申し出は
   「援軍が送った城ごとに敵と戦うようになっているため、各個撃破されてしまう。
   その軍だけで戦うか、集結を待つかを選択できるようにしたい」であった。

   待つと決めた軍には待ち合わせの印（待ち合わせ＝救う城）を立てる。印を持つ軍は、
   仲間のうちいちばん遅い者に歩を合わせる――早く着く軍が足を止めて待つ。同じ月送りで
   着けば、着いた先で一手に束ねられる（着いた味方を束ねる）。遅い早いは、支度の残りと
   道の残りを合わせた刻みの数で比べる（core/toki.js 着くまでの刻み。キャンペーンは十日ごと）。

   ただし待ちきれぬときがある。救う城が揃うより先に落ちると見れば、待たずに進む。
   来ぬ者を半年も待つこともしない。 */
/* 仲間は、同じ城を救いに、同じ差し手が差し向けた軍である。差し手は、援軍なら呼んだ家
   （aid の印）、そうでなければ自らの家。援軍の求めに応じるときは、自家の城の兵だけでなく、
   他家の城に頼んで来てもらう兵（頼み）も出せる。もとは家が同じ軍だけを仲間としていたので、
   頼んだ他家の援軍は自家の軍を待たず、先に着いて一手で囲みを衝いていた。遊ぶ側の申し出は
   「援軍に向かっても、他の軍を待つと選択しても、単独で戦うことにしかなりません」であった。 */
const 差し手 = (x) => (x.aid != null ? x.aid : x.faction);
export function 集結を待つか(s, a) {
  if (!a || !a.待ち合わせ || a.dead) return false;
  if (!a.path || a.path.length <= 1) return false;          // もう着いている
  const 残 = (x) => (十日刻みか(s) ? 着くまでの刻み(s, x) : Math.max(0, marchMonthsOf(x.path || []) || 0));
  const 仲間 = (s.armies || []).filter((x) => x !== a && !x.dead
    && x.待ち合わせ === a.待ち合わせ && 差し手(x) === 差し手(a)
    && (x.path || []).length > 1 && !x.待つ);               // 下知で足を止めている軍（govern/gunrei.js）には合わせない
  if (!仲間.length) return false;                           // 待つ相手がいない
  const 我 = 残(a);
  const 最遅 = Math.max(我, ...仲間.map(残));
  if (我 >= 最遅) return false;                             // いちばん遅いのは自分である
  if ((a.待ち月 || 0) >= 6 * 月の刻み(s)) return false;     // 待ちは半年まで（待ち月は、待った刻みの数）
  /* 救う城が、揃うより先に落ちると見れば待たない。 */
  const 的 = (s.castles || []).find((c) => c.id === a.待ち合わせ);
  if (的 && (s.sieges || []).some((x) => x.castleId === 的.id)) {
    if (城の保ち(s, 的).刻 <= 最遅) return false;
  }
  return true;
}

/* 兵糧の運び賃（GDD 7.3）。

   遠征の重みは、米そのものより運ぶ費えに出る。陸送は距離に比例して跳ね
   上がり、人足と馬と船を雇わねばならぬ。秀吉の遠征でも、最も金を食ったのは
   兵站であった。

   蔵の米だけを縛りにしても、大城の蔵は大きいので効かない（天下を持つ盤で
   薩摩へ攻めるとき、二百六十九城が並んで兵糧不足で出せぬ城は一つも無かった）。
   遠国から大軍を呼ぶには、運ぶ金が要る。

     一人・一月につき〇.〇二貫。
     三万を十か月かけて呼べば六千貫。天下を統べるほどの身代でなければ叶わない。

   隣国から呼ぶだけなら僅かである（千人を一月で二十貫）。近くの助けは
   これまで通り気軽に、遠国の動員は覚悟のいることになる。 */
export const 運び賃 = (men, months) => Math.round(men * ((months || 1)) * 0.02);

/* 呼んだ側の金蔵から運び賃を引く。払えぬぶんは引かず、蔵を空にするに留める。
   （画面の側で先に量っているので、ここまで来て足りぬことは普通は起きない） */
export function 運び賃を払う(s, men, months) {
  const f = s.factions[s.player];
  if (!f) return 0;
  const 賃 = Math.min(f.gold, 運び賃(men, months));
  f.gold = Math.round((f.gold - 賃) * 100) / 100;
  return 賃;
}
export const 留守の蓄え = (c) => Math.round((c.local || 0) * 0.08 * 6);

/* 呼べる寄騎（GDD 7.3）。

   縛りは三つある。蔵の兵糧、運び賃、そして総大将の身分である。

   身分の縛りは陣触れの届きによる（core/rank.js）。侍大将が率いる軍には
   自らの城の兵しか集まらず、家老なら一国、宿老と当主なら天下じゅうから
   集まる。柴田を北国へ、明智を丹波へ――方面軍の芽はここにある。

   大将を渡さねば、これまで通り身分では縛らない（援軍の要請など、総大将を
   立てぬ場面がある）。 */
/* 同じ主の下にあるか。こちらに主がいて、相手の主が同じであること。 */
function 同じ主の下(g, me, other) {
  const 我主 = 主を探す(g, me);
  return !!我主 && other !== 我主 && 主を探す(g, other) === 我主;
}

export function reinforceOffers(g, from, target, 大将) {
  const out = [];
  const 本陣 = g.castles.find((x) => x.id === from);
  for (const c of g.castles) {
    if (c.id === from) continue;
    if (c.id === target) continue;              // 攻める相手の城から援軍は呼べない
    // 総大将の身分が、陣触れの届く先を決める
    if (大将 && c.faction === g.player && !陣触れに応じる(g, 大将, 本陣, c)) continue;
    const path = findPath(c.id, target);
    if (!path) continue;
    const legs = path.length - 1;
    const gens = g.generals.filter((x) => x.at === c.id && x.faction === c.faction && !x.captive);
    const avail = Math.max(0, c.local + gens.reduce((a, x) => a + x.retinue, 0) - minGarrison(c));
    /* 指図が通るか、頼むだけか。
       自家と臣従の家には下知が通る。どの将を何人で出すかまでこちらが決める。
       同盟・従属は対等か緩やかな結びつきゆえ、頼むことしかできぬ。
       出るか出ぬか、どれだけ出すかは相手が決める。 */
    let kind = null, ratio = 0, chance = 1, 指図 = false;
    if (c.faction === g.player) { kind = "自領"; ratio = 0.4; 指図 = true; }
    else if (isVassal(g, g.player, c.faction)) { kind = "臣従"; ratio = 0.35; chance = 1; 指図 = true; }
    else {
      const rel = relOf(g, g.player, c.faction);
      if (rel.state === "従属" || rel.state === "臣従") { kind = rel.state; ratio = 0.35; chance = 0.9; }
      else if (rel.state === "同盟") { kind = "同盟"; ratio = 0.25; chance = clamp(rel.trust / 100, 0.2, 0.9); }
      /* 同じ主の下にある家（GDD 12.2）。

         こちらが臣従しているとき、主家だけでなく、その主の下にある兄弟分の家にも
         援軍を頼める。同じ旗の下で戦うのだから、頼む筋はある。ただし対等の間柄
         ゆえ下知は通らない。出るか出ぬかは相手が決める。 */
      else if (同じ主の下(g, g.player, c.faction)) { kind = "同じ主の下"; ratio = 0.25; chance = 0.7; }
      else continue;
    }
    const months = marchMonths(c.id, target, c.faction) || Math.max(1, legs);
    /* 遠いほど兵糧が要る。距離で人数を削るのではなく、蔵の続くかぎり出す。
       もとは遠さで人数を割り引いていたが、それでは「遠国の兵は役に立たぬ」
       ことになってしまう。関ヶ原へ向かった島津も、遠いから兵を減らした
       わけではない。減らすのではなく、出せるか出せないかである。 */
    const 蔵 = Math.max(0, (c.food || 0) - 留守の蓄え(c));
    const 出せる兵糧 = Math.floor(蔵 / Math.max(0.01, 0.09 * (months + 2)));
    const men = Math.min(Math.floor(avail * ratio), 出せる兵糧);
    out.push({
      castleId: c.id, name: c.name, faction: c.faction, kind, men, legs, chance, 指図, months,
      /* いつ着くか（キャンペーン。十日の支度を含む）。風雲モードは月の数で見せるので無い（ui/panels.jsx 着きの書き） */
      到着: 十日刻みか(g) ? `${(出す見込み(g, 軍の道(g, c.faction, c.id, target) || path, c.faction) || {}).着く}に着く` : null,
      // 指図の通る城では、こちらが将と兵を選ぶ。そのための素材も添える。
      gens: 指図 ? gens.map((x) => ({ id: x.id, name: x.name, age: x.age, lead: x.lead, valor: x.valor, wit: x.wit,
        // 率いられる兵の限りは身分では置かない。手勢は知行なりである（GDD 6.4）
        retinue: x.retinue, rank: rankName(x, g), limit: Math.max(軍役の器(x), x.retinue) })) : [],
      local: c.local, avail, garrison: minGarrison(c),
      蔵, 一人の兵糧: Math.round(0.09 * (months + 2) * 100) / 100,
      /* 運び賃は城の蔵ではなく主家の財布から出る。ゆえに城ごとには縛らず、
         呼んだ先を足し合わせた額を、進発の際にまとめて量る（画面の側で見る）。 */
      一人の運び賃: Math.round(months * 0.02 * 100) / 100,
      賃: 運び賃(men, months),
      reason: avail < 400 ? "守備が手薄で出せない"
        : 出せる兵糧 < 200 ? `兵糧が足りぬ（${months}か月の道に蔵${Math.round(蔵)}石）`
        : men < 200 && !指図 ? "出せる兵が少なすぎる" : null,
    });
  }
  /* 指図の通る城は先に並べる。呼べる先が埋もれては困る。
     数でも距離でも切らない。全国から呼べることが、この仕掛けの眼目である。
     盤に並べられる隊は三十二までなので（関ヶ原の参陣数）、呼びすぎても
     戦場に立てるのはそこまでである。 */
  return out.filter((o) => o.men > 0 || o.reason || o.指図)
    .sort((a, z) => (z.指図 ? 1 : 0) - (a.指図 ? 1 : 0) || a.legs - z.legs);
}


/* -------------------------------------- 味方の城へ着いた軍（GDD 9.2）

   後詰は、味方の城を救うために差し向けられる。着いた先は味方の城である。
   ここで「攻め手と守り手」の理屈を当てると、味方どうしが戦うことになる。
   （戦国記に「六角家と六角家が戦い」と出ていたのは、これであった。）

   城が囲まれていれば、囲みを打ち払う戦になる。相手は城ではなく寄せ手の軍である。
   囲みがなければ、ただ城へ入って合流する。 */
/* 味方の城へ着いた軍は、城に入らず在陣する（GDD 6.4 / 9.2）。

   もとは軍が消え、将も兵もその城に吸われていた。援軍を出したほうの城は空になり、
   敵が次の月にまた寄せてきても、援軍はもう城兵の一部でしかない。城攻めは幾度も
   繰り返されるのだから、これでは援軍の意味が薄い。

   落とした城に在陣するのと同じ形にする。軍は軍のまま城の下に留まり、連戦にも
   耐え、要らなくなれば解いて本領へ帰す。城の帳から「次の城へ攻め寄せる」
   「兵を城に入れる」「軍を解く」を選べる。

   他家（同盟・臣従）の城はこれまで通りである。兵だけ守りに加え、将は本国へ帰す。
   援軍のつもりで送った将を、そのまま他家の城へ預けてしまってはいけない。 */
/* 当主が城に入ったその場で、役を検め直す（GDD 6.4）。

   役の繕いは月送りの中にある。ところが軍の着陣は月送りの外（遊ぶ側が画面で
   捌く）で起きるので、当主が国主のいる国へ帰った月は、月が明けるまで当主と
   国主が同じ国に並んで見えた。実測では大友義鑑が久留米城へ帰った一五四七年
   五月がそれである。当主が動いたその場で検めれば、そういう月は生じない。 */
export function 当主が入れば役を繕う(s, fid) {
  if (!fid || !(s.factions || {})[fid]) return;
  /* 役が剥がれたなら、黙って剥がない（GDD 6.4）。

     月送りの中で剥がれたぶんは月報に出るが、着陣の始末はその外で起きるので、
     ここで剥がれた役は誰にも告げられずに消えていた。寄騎が離れた理由が
     遊ぶ側に分からない。剥いだら戦国記に残す。 */
  for (const g of 国主を繕う(s, fid)) {
    s.chronicle = s.chronicle || [];
    s.chronicle.push({ y: s.year, m: s.month,
      text: `${g.name}は${g.役国 || "預かる国"}の国主の役を離れた（根がその国を離れたため）。` });
  }
  for (const g of 旗頭を繕う(s, fid)) {
    s.chronicle = s.chronicle || [];
    s.chronicle.push({ y: s.year, m: s.month, text: `${g.name}は旗頭の役を離れた。` });
  }
}

export function 在陣させる(s, army, castle) {
  army.at = castle.id;
  army.path = [castle.id];
  army.prog = 0;
  army.target = null;
  army.在陣 = castle.id;
  army.sieging = false;
  army.reinforced = false;
  army.seaDone = false;
  /* 陣を張ったら、援けの印は落とす（GDD 7.3）。

     援軍として出した軍は aid の印を持つ。印のある軍は「本隊へ合流する」決まりで、
     同じ所に居て同じ城を狙う本隊があれば、翌月に黙って吸い込まれる。

     ところが用が済んで在陣した援軍にも印が残っていた。城を救ったあと、その軍に
     次の城を攻めよと下知すると、翌月「援軍が本隊へ合流した」と出て軍が消え、
     将も兵も別の軍の中に紛れる。解けば兵は出どころへ割って返るので、遊ぶ側には
     「援軍の武将や兵がバラバラになった」と映る。

     陣を張った軍は、もう誰かの援けではない。一個の軍である。次の城へ攻めるも、
     別の城へ移って在陣するも、解くも、城へ入るも、思いのままとする。 */
  army.aid = null;
  army.助勢 = null;
  s.sieges = (s.sieges || []).filter((x) => x.armyId !== army.id);
  return army;
}

/* 在陣の軍を城へ入れる。もとの「味方の城に着けば合流する」と同じ始末である。
   守りを厚くしたいときは、これを選ぶ。 */
export function 城に合流する(s, army, castle) {
  castle.local += Math.max(0, army.local);
  castle.food += Math.max(0, army.food || 0);
  if (army.rost && army.rost.length) castle.rost = [...(castle.rost || []), ...army.rost];
  rosterSync(castle, "rost", castle.local, `loc-${castle.id}`);
  /* 城に入るとは、その城に所属することである（GDD 6.4）。

     根（本領）もその城へ移す。移さねば、次にどこかで軍を解いたときに元の城へ
     帰ってしまい、移したはずの将が元通りになる。禄高も本領から出るのだから、
     移った先の城で暮らす者の身代が、遠い古巣から出るのはおかしい。

     当主だけは移さない――本拠は当主のいる城を追うので、当主を動かせば本拠も
     動く。それは別の下知（本拠の移し）であるべきで、兵の移動の副作用にしない。 */
  for (const gid of army.gens) {
    const x = s.generals.find((q) => q.id === gid);
    if (!x) continue;
    /* 家の違う者は、その城に入れない（GDD 6.4）。

       軍の中で旗を替えた者（謀反・引き抜き）が混じっていることがある。
       そのまま入れると、他家の城に立つ将ができる。名簿から外し、
       月ごとの見回りに拾わせる。 */
    if (castle.faction !== x.faction) continue;
    x.at = castle.id;
    /* 役を預かる者の根は動かさない（GDD 6.4）。

       役（国主・旗頭）は根の国に結びついている。別の城へ入っただけで根が動けば、
       根の国と役国が食い違い、月ごとの繕いが役を剥ぐ。剥がれれば、その国主に
       付いていた寄騎（その国の城主たち）は残らず解け、旗頭の受け持ちまで
       元の国から新しい国へ化ける。遊ぶ側の目には「勝手に寄親から離れた」と映る。

       在陣も入城も自由であってよい。ただし根＝知行の地を移すのは国替えであり、
       大名の下知（国主に任じる・移封）によってのみ起こる。 */
    if (!x.lord && x.役 !== "国主" && x.役 !== "旗頭") x.本領 = castle.id;
  }
  army.gens = (army.gens || []).filter((gid) => {
    const x = s.generals.find((q) => q.id === gid);
    return x && x.faction !== castle.faction;
  });
  s.armies = s.armies.filter((x) => x.id !== army.id);
  s.sieges = (s.sieges || []).filter((x) => x.armyId !== army.id);
  s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== army.id);
  当主が入れば役を繕う(s, castle.faction);
  return s;
}

/* 他家（従属・同盟・臣従）の城の下に陣を張っている軍が、兵をその城に渡して帰る（GDD 7.4）。

   城に合流する は自家の城のためのもので、将もその城に所属する。他家の城に将は預けられないので、地の兵と
   兵糧だけを城に渡し、将は軍を解いたときと同じ決まりで自家の城へ帰る。返すのは { 兵, 帰 } */
export function 他家の城に兵を渡す(s, army, castle) {
  const 兵 = Math.max(0, army.local || 0);
  castle.local += 兵;
  castle.food += Math.max(0, army.food || 0);
  if (army.rost && army.rost.length) castle.rost = [...(castle.rost || []), ...army.rost];
  rosterSync(castle, "rost", castle.local, `loc-${castle.id}`);
  army.local = 0; army.rost = []; army.food = 0;
  return { 兵, 帰: withdrawArmy(s, army) };
}

function 味方の城へ着く(s, army, castle) {
  const 合流 = () => {
    castle.local += Math.max(0, army.local);
    castle.food += Math.max(0, army.food || 0);
    if (army.rost && army.rost.length) castle.rost = [...(castle.rost || []), ...army.rost];
    rosterSync(castle, "rost", castle.local, `loc-${castle.id}`);
    /* 他家の城であれば、兵だけ守りに加え、将は本国へ帰す。
       援軍のつもりで送った将を、そのまま他家の城へ預けてしまってはいけない。 */
    const 他家 = castle.faction !== army.faction;
    const 本国 = 他家
      ? (s.castles.find((x) => x.id === army.from && x.faction === army.faction)
        || s.castles.find((x) => x.faction === army.faction))
      : null;
    for (const gid of army.gens) {
      const x = s.generals.find((q) => q.id === gid);
      if (!x) continue;
      /* 軍の中で旗を替えた者（引き抜き・謀反）は、その城に入れない（GDD 6.4）。

         入れてしまうと、他家の城に立つ将ができる。巡検が拾ったのは、伊達の軍に
         いるうちに里見へ引き抜かれた伊達稙宗が、伊達の三条城へ入った姿である。
         城に合流する には同じ検めが入っていたが、味方の城へ着く には無かった。
         その者は月ごとの見回りが自家の城へ移す。 */
      if (x.faction !== castle.faction && x.faction !== army.faction) continue;
      if (x.faction !== castle.faction && !他家) continue;
      x.at = 他家 ? (本国 ? 本国.id : castle.id) : castle.id;
    }
    s.armies = s.armies.filter((x) => x.id !== army.id);
  };
  // 自家の城なら、入らずに在陣する。他家の城なら、これまで通り兵だけ入れる。
  const 留まる = () => {
    if (castle.faction === army.faction) 在陣させる(s, army, castle);
    else 合流();
  };

  const sg = s.sieges.find((x) => x.castleId === castle.id);
  const bes = sg && s.armies.find((x) => x.id === sg.armyId);
  if (!bes || bes.faction === army.faction) { 留まる(); return s; }

  // 囲みを打ち払う戦。城の壁は関わらぬ。野で軍と軍が当たる。
  const 将 = (ids) => ids.map((id) => s.generals.find((x) => x.id === id)).filter(Boolean);
  const 統 = (gs) => (gs.length ? gs.reduce((a, x) => a + x.lead, 0) / gs.length : 55);
  const rG = 将(army.gens), bG = 将(bes.gens);
  const 後詰 = army.men * (0.85 + army.localTrain / 250) * (1 + 統(rG) / 300) * (0.85 + Math.random() * 0.3);
  // 寄せ手は城を囲んだまま背後を衝かれる。備えは薄い。
  const 寄手 = bes.men * (0.80 + (bes.localTrain || 60) / 250) * (1 + 統(bG) / 300) * (0.85 + Math.random() * 0.3);
  const 勝 = 後詰 > 寄手;
  const r = Math.min(後詰, 寄手) / Math.max(後詰, 寄手);
  const 後詰損 = Math.round(army.men * (勝 ? 0.14 * r + 0.05 : 0.28 + 0.2 * r));
  const 寄手損 = Math.round(bes.men * (勝 ? 0.30 + 0.2 * r : 0.13 * r + 0.05));
  軍の損を分ける(s, army, 後詰損);
  軍の損を分ける(s, bes, 寄手損);
  s.chronicle.push({ y: s.year, m: s.month,
    text: `${castle.name}の囲みを解こうと${s.factions[army.faction].name}の後詰が${s.factions[bes.faction].name}の陣を衝き、`
      + `${勝 ? "囲みを打ち払った" : "退けられた"}（後詰${fmt(後詰損)}人・寄せ手${fmt(寄手損)}人を失う）。` });

  if (勝) {
    /* 寄せ手は囲みを解いて引き上げる。

       帰り先は必ずその家の城でなければならない。出陣元をid だけで引いていたので、
       囲んでいるあいだに出陣元が他家の手に落ちていると、寄せ手はそのまま他家の
       城へ帰った。巡検が拾ったのは、種三三一七七六の一五五七年一月、蘆名の多功
       長朝と水谷正村が北条の宇都宮城に立っていた姿である。退いた側の筋には家の
       検めがあるのに、打ち払われた側の筋には無かった。 */
    const 本国 = s.castles.find((x) => x.id === bes.from && x.faction === bes.faction)
      || s.castles.find((x) => x.faction === bes.faction);
    if (本国) {
      本国.local += Math.max(0, bes.local);
      if (bes.rost && bes.rost.length) 本国.rost = [...(本国.rost || []), ...bes.rost];
      rosterSync(本国, "rost", 本国.local, `loc-${本国.id}`);
      for (const gid of bes.gens) {
        const x = s.generals.find((q) => q.id === gid);
        if (x && x.faction === 本国.faction) x.at = 本国.id;   // 旗を替えた者は入れない
      }
    }
    s.armies = s.armies.filter((x) => x.id !== bes.id);
    s.sieges = s.sieges.filter((x) => x.castleId !== castle.id);
    報せに足す(s, 後続を引き揚げる(s, bes, castle.id, "の囲みを打ち払われた"));
    留まる();                    // 囲みを打ち払った後詰も、城には入らず在陣する
  } else {
    // 後詰は退く。城は囲まれたままである。
    const 本国 = s.castles.find((x) => x.id === army.from);
    if (本国 && 本国.faction === army.faction) {
      本国.local += Math.max(0, army.local);
      for (const gid of army.gens) {
        const x = s.generals.find((q) => q.id === gid);
        if (x && x.faction === 本国.faction) x.at = 本国.id;   // 旗を替えた者は入れない
      }
    } else 合流();
    s.armies = s.armies.filter((x) => x.id !== army.id);
    if (sg) sg.relief = null;                 // 改めて後詰を差し向けうる
  }
  当主が入れば役を繕う(s, army.faction);
  return s;
}

// 陥落の処理（GDD 9.5）。武将の身の振り方、地域家臣団の去就、戦災を扱う。
export function sackCastle(s, castle, army, hard) {
  /* 風雲：下剋上で旗を揚げた家が、旧主の当主の城を落とせば、下剋上が成る印を立てる（従う城は hitori/daimyo.js 下剋上を成す。
     地図画面が呼ぶ） */
  { const 下 = s.風雲 && s.風雲.下剋上;
    if (下 && !下.済 && castle.id === 下.城 && army && army.faction === 下.家) 下.成った = { 年: s.year, 月: s.month }; }
  /* 風雲：家老から上の主人公が自分の城から仕掛けた戦で城を取れば、城の石高一万石につき 風雲の城を取る勲功（core/state.js）。
     論功行賞で加増に換わる（hitori/fuun.js 論功行賞を見る） */
  if (s.風雲 && !s.風雲.討死 && army && army.風雲の主の軍) {
    const f = s.風雲, 功 = Math.max(1, Math.round(風雲の城を取る勲功 * (castle.koku || 0) / 10000));
    f.勲功 = (f.勲功 || 0) + 功;
    f.記 = [...(f.記 || []), { 年: s.year, 月: s.month, 文: `自ら仕掛けた戦で${castle.name}（${Math.round(castle.koku || 0)}石）を取った。勲功${功}。` }].slice(-60);
  }
  // その家の最後の城か。最後なら、城内の者は散らさず戦後の始末に回す（GDD 12.4）
  const lastOne = s.castles.filter((c2) => c2.faction === castle.faction).length === 1;
  const oldF = castle.faction;
  // 城を守るのは、身が自由な者だけである。囚われの身は戦わぬ。
  /* 風雲の主人公は、城が落ちても討たれも捕らわれもしない（落ち延びる。月の終いに自家の城へ移る：盤の乱れを繕う） */
  const defGens = s.generals.filter((x) => x.at === castle.id && x.faction === oldF && !x.captive && !風雲で守られるか(s, x));   // 大名になれば、キャンペーンの当主と同じ
  // その城に囚われていた者。城が落ちれば身柄も動く。
  const 囚人 = s.generals.filter((x) => x.at === castle.id && x.captive);
  const winner = army.faction;
  const log = (t) => s.chronicle.push({ y: s.year, m: s.month, text: t });
  // 旧主。血を分けた者や忠義の篤い者が靡くかを見るのに要る。
  const oldLord = s.generals.find((x) => x.faction === oldF && x.lord && !x.captive);
  // 捕らえる。当主であれば、家督はその場で残った者へ移る。
  // 当主を捕らえたまま家が主なしでは、以後の差配が立たぬ。
  const 捕らえる = (gen, 文) => {
    const 当主か = !!gen.lord;
    makePrisoner(s, gen, winner, castle.id);
    log(文);
    if (winner === s.player) s.captives = [...(s.captives || []), gen.id];
    if (当主か) { gen.lord = false; succeed(s, gen, "敵手に捕らわれた"); }
  };
  for (const gen of defGens) {
    // 家の最後の城なら、ここで散らさず戦後の始末に回す。
    // 勝者が身の振り方を決めるのが道理であって、勝手に降ったり逃れたりはしない。
    if (lastOne) continue;
    // 統率・武勇が高いほど討死や抵抗に傾き、忠誠が低いほど降る
    const r = Math.random() + (hard ? 0.12 : 0) + gen.valor / 400 - gen.loyal / 320;
    /* 討死。踏みとどまる気概があっても、当主と器量者はそこで果てない。
       配下が殿を務めて落ち延びさせ、あるいは自らの手で斬り抜ける（難を逃れる）。
       ここを免れた者も、なお捕縛と落ち延びの判じには回る。 */
    if (r > 0.86 && Math.random() < 難を逃れる(gen)) {
      const 当主か = !!gen.lord;
      将を除く(s, gen.id);
      log(`${gen.name}は${castle.name}に踏みとどまり討死した。`);
      // 当主が城を枕にしたなら、跡目を立てねばならない。
      // 立てぬまま置けば、家臣はいるのに当主のいない家が残る。
      if (当主か) succeed(s, gen, `${castle.name}に踏みとどまり討死した`);
    } else if (r > 0.70 && Math.random() < captureChance(gen) * 3.2) {
      捕らえる(gen, `${gen.name}は捕らえられた。`);
    } else if (r > 0.70) {
      const refuge = s.castles.find((c2) => c2.faction === oldF && c2.id !== castle.id);
      if (refuge) { gen.at = refuge.id; log(`${gen.name}は囲みを破って${refuge.name}へ逃れた。`); }
      else 捕らえる(gen, `${gen.name}は逃れる先なく、捕らえられた。`);
    } else if (r > 0.48) {
      // 城中で敵手に落ちた者。討死もせず、囲みも破れなかった。
      // その場で旗を替えるのは、心が既に旧主から離れている者だけである。
      //   ・当主は決して降らぬ。家を背負う者が、その場で人に仕えることはない
      //   ・旧主と血を分けた一門、忠誠の篤い者も靡かぬ（canRecruit）
      //   ・残る者も、心が離れていなければ肯んじない（persuadeResult：忠誠40以下は降り、
      //     41〜70は運、71以上は決して降らぬ）
      // 降らぬ者は、そのまま捕虜となる。扶持を与え、月を重ねて心を開かせるほかない。
      const 靡くか = !gen.lord && canRecruit(gen, oldLord).ok && persuadeResult(gen);
      if (靡くか) {
        gen.faction = winner; gen.loyal = loyaltyAfterRecruit(gen);
        gen.at = castle.id; gen.retinue = Math.round(gen.retinue * 0.5);
        log(`${gen.name}は降り、${s.factions[winner].name}に属した。`);
      } else {
        捕らえる(gen, gen.lord
          ? `${gen.name}は城を枕にすることも叶わず、生け捕りにされた。`
          : `${gen.name}は降らず、捕らえられた。`);
      }
    } else {
      const refuge = s.castles.find((c) => c.faction === oldF && c.id !== castle.id);
      // 当主は落ち延びるにも供が要る。逃れる先があっても、必ず落ち延びられるとは限らぬ。
      const 落ち延びる = refuge && (!gen.lord || Math.random() < 0.6);
      if (落ち延びる) { gen.at = refuge.id; gen.retinue = Math.round(gen.retinue * 0.6); log(`${gen.name}は${refuge.name}へ落ち延びた。`); }
      else 捕らえる(gen, `${gen.name}は落ち延びる先なく、捕らえられた。`);
    }
  }
  // 囚われの身の行方（GDD 12.3）。
  // 味方が城を落としたなら解き放たれ、そうでなければ新しい主の手に移る。
  for (const q of 囚人) {
    if (q.faction === winner) {
      q.captive = null; q.warLoyal = undefined;
      q.loyal = clamp((q.loyal == null ? 60 : q.loyal) + 8, 0, 100);   // 救われた恩は忘れぬ
      q.retinue = Math.round(120 + Math.random() * 100);
      log(`${castle.name}に囚われていた${q.name}が解き放たれた。`);
    } else if (q.captive.by !== winner) {
      q.captive = { ...q.captive, by: winner, at: castle.id };
      log(`${castle.name}に囚われていた${q.name}の身柄は${s.factions[winner].name}に移った。`);
      if (winner === s.player) s.captives = [...(s.captives || []), q.id];
    }
  }
  // 地域家臣団の去就
  const before = castle.local;
  const min0 = castle.min;
  const stay = Math.round(before * clamp(min0 / 260 + (hard ? 0 : 0.12), 0.05, 0.45));
  const yield_ = Math.round(before * clamp(0.30 - min0 / 400, 0.05, 0.3));
  const resist = Math.round(before * (hard ? 0.18 : 0.08));
  const scatter = Math.max(0, before - stay - yield_ - resist);
  // 守る者が一人も残っていなければ、去就を記すまでもない（「0人のうち0人が…」と出ていた）
  if (before > 0) log(`${castle.name}の地域家臣団${fmt(before)}人のうち、${fmt(stay)}人が残り、${fmt(yield_)}人が降り、`
    + `${fmt(resist)}人が抗い、${fmt(scatter)}人が散った。`);
  // 戦災
  castle.faction = winner;
  // 名簿。残った者と降った者は元の組のまま残り、攻め手の組が加わる
  const keepN = stay + yield_;
  castle.rost = rosterCut(castle.rost || newRoster(before, `loc-${castle.id}`), Math.max(0, before - keepN));
  /* 攻め手の兵は城に吸われない。軍は軍のまま、この城に在陣する（GDD 6.4）。

     もとは攻め手の地の兵をそのまま城兵に足していた。城を落とせば、連れて
     きた兵がその城の兵になってしまう。しかし在陣は城を与えられたことでは
     ないし、遠征軍の兵は遠征軍のものである。

     城に残るのは、元の守兵のうち留まった者と降った者だけである（三割から
     五割ほど。清洲城なら二千三十四人のうち約八百人）。空にはならないが、
     将は一人もいないので守備隊の統率は四十に落ちる。誰かを置くかどうかは、
     このあと大名が決める。 */
  castle.local = stay + yield_;
  rosterSync(castle, "rost", castle.local, `loc-${castle.id}`);
  castle.koku = Math.round(castle.koku * (hard ? 0.90 : 0.95));
  castle.comm = Math.round(castle.comm * (hard ? 0.80 : 0.90));
  castle.pop = Math.round(castle.pop * (hard ? 0.92 : 0.96));
  castle.food = Math.round(castle.food * (hard ? 0.35 : 0.6));
  castle.def = Math.round(castle.def * (hard ? 0.68 : 0.85));
  castle.hp = Math.round(castle.hp * (hard ? 0.55 : 0.8));
  castle.min = clamp(Math.round(min0 - (hard ? 28 : 16) - resist / Math.max(1, before) * 40), 8, 100);
  castle.najimi = 18;
  castle.lordId = null;
  castle.intrigue = false;
  castle.intrigueBy = null;
  castle.intrigueOwner = null;
  castle.well = 100;
  /* 軍は解かれない。落とした城に在陣する（GDD 6.4）。

     もとはここで軍を消し、本軍の将を全員この城へ移していた。攻め取るたびに
     将がその城に住み着くので、遠征のたびに家中の者が散っていった。
     武将は本領に根付く。落とした城に居るのは在陣であって、移住ではない。

     在陣した軍は、そのまま次の城へ攻め寄せることも、解いて本領へ帰すことも
     できる。城主と所属を決めるのは、それとは別の下知である。 */
  army.at = castle.id;
  army.path = [castle.id];
  army.prog = 0;
  army.target = null;
  army.在陣 = castle.id;
  /* 囲みの印を落とす。城はもう落ちたのだから、囲んでいる軍ではない。

     残していると、その軍が次の城へ向かっても着陣の始末が回らない。
     月送りは「囲んでいない軍」だけを着いた軍として拾うからである
     （govern/month.js）。落とした城から次へ攻め寄せて、着いたきり
     何も起きぬ、というのはこれであった。 */
  army.sieging = false;
  army.reinforced = false;                 // 次の戦では、また寄騎を催せる
  army.seaDone = false;
  s.sieges = (s.sieges || []).filter((x) => x.armyId !== army.id);
  // 寄騎・後詰・同盟軍として来た軍は、それぞれの城へ帰る。
  // 助けに来た将まで奪った城に居着いては、元の城が空になってしまう。
  for (const a2 of s.armies.filter((x) => x.target === castle.id || x.at === castle.id)) {
    if (a2.faction === oldF) continue;                  // 旧主の軍はここでは扱わない
    if (a2.id === army.id) continue;                    // 本軍は在陣する。帰さない
    /* 帰し方は「軍を解く」と同じ理屈に揃える。ここで別に書いていたので、
       将の根が繕われず、持って出た馬と鉄砲も城へ戻らなかった。 */
    const 援け = winner !== a2.faction && (a2.助勢 || a2.relief === castle.id || a2.在陣 === castle.id);
    const 兵 = a2.men;
    const home = withdrawArmy(s, a2);
    if (!home) continue;
    if (a2.faction === s.player && 援け) {
      /* 救いに出した援軍が着く前に城が落ちた。攻めに加わった寄騎ではない */
      const 文 = `${castle.name}が落ちたので、救いに出ていた援軍${fmt(兵)}人は${home.name}へ引き返した。`;
      s.chronicle.push({ y: s.year, m: s.month, text: 文 });
      if (!s.autoPlay) 報せに足す(s, [文]);
      continue;
    }
    if (a2.faction === s.player) {
      s.chronicle.push({ y: s.year, m: s.month,
        text: `${castle.name}攻めに加わった寄騎は${home.name}へ帰陣した。` });
    }
  }
  s.armies = s.armies.filter((x) => x.id === army.id
    || !(x.target === castle.id || x.at === castle.id) || x.faction === oldF);
  s.sieges = s.sieges.filter((x) => x.castleId !== castle.id);
  s.campaigns = (s.campaigns || []).filter((x) => x.target !== castle.id);
  /* 城の主が変われば、その場で根を繕う。

     月ごとの見回りに任せていたので、落城から月が明けるまでのあいだ、逃げた将の
     本領が他家の城を指したままになっていた。落城は合戦の始末の中で起きるから、
     遊ぶ側はその一月をそのまま見る。禄高も帰り先も本領から出るので、置いては
     おけない。奪われた側の本拠も同じ理屈で追い直す。 */
  本拠を追う(s);          // 先に本拠を据え直す。本領の繕いは本拠を当てにする
  奪われた本領を繕う(s);
  /* 根が動けば、役も検め直す（GDD 6.4）。

     城を奪われた当主は、残る城へ根を移す。その先に国主がいれば、当主と国主が
     同じ国に並ぶ。実測では、大内の軍が馬ヶ岳城へ着いた一五四七年五月に大友義鑑の
     根が久留米城（筑後）へ移り、筑後の国主朽網鑑康と並んだ。落城は月送りの外で
     起きるので、月ごとの繕いでは一月遅れる。 */
  当主が入れば役を繕う(s, oldF);
  当主が入れば役を繕う(s, winner);
  log(`${castle.name}が落ち、${s.factions[winner].name}の手に渡った（旧領主：${s.factions[oldF].name}）。`);
  /* 約束を交わした家（同盟・従属・臣従）の城が、画面の外で他家に落とされたら、月の報せにも載せる。もとは戦国記に
     一行残るだけで、助けに向かった先がもう敵の城になっていることに気付けなかった */
  if (!s.autoPlay && winner !== s.player && oldF !== s.player && /同盟|従属|臣従/.test(relOf(s, s.player, oldF).state || "")) {
    報せに足す(s, [`${relOf(s, s.player, oldF).state}の${s.factions[oldF].name}の${castle.name}が落ち、${s.factions[winner].name}の手に渡った。`]);
  }
  方面の報せ(s, army, `${castle.name}（${s.factions[oldF].name}）を落とした。`
    + `城に残った兵${fmt(castle.local)}人。手勢${fmt(army.men)}人はそのまま城下に在陣する。`);

  /* 采配（他家）はその場で差配を決める。遊ぶ側には、画面から問う。
     問うまでのあいだ、城は将のいないまま留守を守る（守備隊の統率は四十）。 */
  /* 攻める家を指しているなら、落とした城の差配も旗頭が決める（GDD 6.4）。

     城ごとに伺いを立てぬと決めた以上、落とすたびに「誰を城主に」と盤の前で
     問われるのでは、結局そこで足が止まる。旗頭は身代のいちばん重い将を城主に
     据え、地の兵の半ばを残して次へ向かう。据え替えは城の帳からいつでもできる。

     家を指していないあいだは、これまでどおり大名が決める。 */
  const 旗主 = army.旗頭 && s.generals.find((g) => g.id === army.旗頭);
  const 任せきり = !!(旗主 && (旗主.的家 || []).length);
  if (winner !== s.player || 任せきり) {
    const 差 = 委ねる差配(s, castle, army);
    城を委ねる(s, castle.id, army.id, 差);
    if (winner === s.player) {
      const 主 = 差.城主 && s.generals.find((g) => g.id === 差.城主);
      方面の報せ(s, army, `${castle.name}の城主に${主 ? 主.name : "将を置かず"}`
        + `${主 ? "を据え" : ""}、地の兵${fmt(差.兵 || 0)}人を残した。`);
    }
  } else {
    s.委ねる待ち = [...(s.委ねる待ち || []).filter((x) => x.castleId !== castle.id),
      { castleId: castle.id, armyId: army.id }];
  }

  /* 一国を丸ごと押さえたら、その場で知らせる（GDD 12.5）。

     国がまとまってはじめて民は落ち着き、竿を入れられ、官位の目も出てくる。
     区切りとして大きいのに、これまでは何も出ず、月送りの民忠の動きから
     察するほかなかった。最後の城を取ったその時に告げる。 */
  if (castle.kuni && holdsProvince(s, winner, castle.kuni)) {
    const 国の城 = s.castles.filter((x) => x.kuni === castle.kuni);
    log(`${s.factions[winner].name}が${castle.kuni}を一国残らず手中にした（${国の城.length}城）。`);
    if (winner === s.player) {
      s.monthEvents = [...(s.monthEvents || []),
        `${castle.kuni}を平定した。国がまとまれば民は落ち着き、竿を入れられる。`];
      s.国平定 = { kuni: castle.kuni, castleId: castle.id, 城数: 国の城.length, y: s.year, m: s.month };
    }
  }
  // すべての城を失えば家は滅ぶ。残った者の始末は勝った側が決める（GDD 12.4）
  if (!s.castles.some((c2) => c2.faction === oldF)) {
    // 拠るべき城を失えば、野に出ている軍も散る。
    // これを残すと、滅んだはずの家が城を攻めてくる。
    for (const a2 of s.armies.filter((x) => x.faction === oldF)) {
      for (const gid of a2.gens) {
        const x = s.generals.find((q) => q.id === gid);
        if (x) x.at = castle.id;              // 将は落城の地へ引き据えられる
      }
    }
    s.armies = s.armies.filter((x) => x.faction !== oldF);
    s.sieges = s.sieges.filter((x) => {
      const bes = s.armies.find((a3) => a3.id === x.armyId);
      return !!bes;
    });
    s.campaigns = (s.campaigns || []).filter((x) => x.faction !== oldF);
    /* 捕虜になった者も、この時点で改めて処遇を問う。
       ただし「捕虜の処遇」と「滅亡の始末」の両方に載せてはならない。
       同じ者を二度問うことになるので、捕虜の列からは落とす。 */
    const 戻す = s.generals.filter((x) => x.faction === oldF && x.captive && x.captive.by === winner);
    for (const q of 戻す) q.captive = null;
    if (戻す.length) {
      const 済 = new Set(戻す.map((q) => q.id));
      s.captives = (s.captives || []).filter((id) => !済.has(id));
    }
    const { lord, retainers } = ruinedHouse(s, oldF);
    if (winner === s.player && (lord || retainers.length)) {
      // 遊ぶ側が勝ったなら、一人ずつ身の振り方を問う
      s.warSettle = { faction: oldF, winner, castleId: castle.id,
        lordId: lord ? lord.id : null,
        queue: [...(lord ? [lord.id] : []), ...retainers.map((x) => x.id)] };
    } else {
      滅んだ家を始末する(s, oldF, winner, castle.id, { lord, retainers });
    }
    s.ruined = [...new Set([...(s.ruined || []), oldF])];
  }
}



// 画面外の合戦。兵数・練度・統率・城防から勝敗と損害を出す
/* 方面軍の顛末は、月報にそのまま立てる（GDD 6.4）。

   旗頭に任せた戦は、これまで戦国記に一行残るだけで、月報には出なかった。遊ぶ側の
   申し出は「攻めたこと等がよくわかるように、単なる記録ではなく、よりわかりやすい
   記載にしたい」であった。任せたからこそ、顛末は大名に分かる形で届かねばならない。

   月送りの中から呼ばれたときは、月報は月送りの側で組み直されるので、そちらで
   立てる（govern/month.js）。ここで立てるのは、着陣の始末（画面の外の合戦）から
   呼ばれたときである。 */
export const 方面の報せ = (s, army, 文) => {
  if (!army || army.faction !== s.player || !army.旗頭) return s;
  /* どの旗頭が、どこを攻めたのか（GDD 6.4）。

     月報には「【方面軍】岐阜城を囲んだ」とだけ並んでいた。方面を幾人にも
     預ければ、同じ月に三つも四つも並ぶ。どれが誰の手柄で、どの方面の話なのかが
     分からない――遊ぶ側の申し出は「どの旗頭がどこを攻めたのかも明記してほしい」
     であった。報せの頭に、旗頭の名と預けた方面を置く。 */
  const 旗 = (s.generals || []).find((g) => g.id === army.旗頭);
  const 主語 = 旗 ? `${旗.name}${旗.役国 ? `（${旗.役国}方面）` : ""}が` : "";
  s.monthEvents = [...(s.monthEvents || []), `【方面軍】${主語}${文}`];
  return s;
};

/* 落とした城を誰に委ねるか（GDD 6.4）。

   在陣は城を与えられたことではない。城主を据え、所属の将を置いてはじめて、
   その城で内政ができる。空けたままにもできるが、将のいない城は守備隊の
   統率が四十に落ち、次に攻められれば脆い。

   置いた将は軍を離れ、その城を本領とする。連れていた直属もともに移るので、
   軍はそのぶん痩せる。取るか進むかの判断がここに出る。

     城主　　その城を預かる者。侍大将以上（身分の縛りは追って入れる）
     所属　　その城に根を移す者。城主のほかに何人でも
     兵　　　軍の地の兵から城へ残す数

   誰も置かねば、城は元の守兵だけで留守を守ることになる。 */
/* 取った城の城主を、誰の寄騎とするか（GDD 6.4）。

   国を束ねるのは国主の役であるから、その国に国主がいればその寄騎とする。
   いなければ、攻め取った旗頭の寄騎とする。旗頭の手の届かぬ国でも、取った以上は
   方面のうちである――寄騎に取れば受け持ちがそこまで伸びるので、以後の繕いでも
   解けない。役を預かる者（国主・旗頭）と当主は、もとより寄騎にならない。 */
export function 新しい城主の寄親を定める(s, c, genId, army) {
  const g = s.generals.find((x) => x.id === genId);
  if (!g || g.lord || g.役 === "国主" || g.役 === "旗頭") return null;
  /* すでに寄親がいても、城を移れば筋は変わる（GDD 6.4）。

     国主が束ねられるのは一国のうちである。他国の城へ移った者は、もとの国主の
     寄騎ではいられない（月ごとの繕いが解く）。解けるに任せて無主にするのではなく、
     移った先の筋へ繋ぎ替える。 */
  if (g.寄親) {
    const 親0 = s.generals.find((x) => x.id === g.寄親);
    const 合う = 親0 && 寄騎に取れるか(s, 親0, { ...g, 寄親: null }).ok;
    if (合う) return 親0;
    g.寄親 = null;
  }
  const 国主 = (s.generals || []).find((x) => x.faction === c.faction && !x.captive
    && x.役 === "国主" && x.役国 === c.kuni && x.id !== g.id);
  if (国主) { g.寄親 = 国主.id; return 国主; }
  const 旗 = (army && army.旗頭 && s.generals.find((x) => x.id === army.旗頭))
    || (army && (army.gens || []).map((id) => s.generals.find((x) => x.id === id))
      .find((x) => x && x.役 === "旗頭" && x.faction === c.faction));
  if (旗 && !旗.captive && 旗.faction === c.faction && 旗.id !== g.id) { g.寄親 = 旗.id; return 旗; }
  return null;
}

export function 城を委ねる(s, castleId, armyId, 差配) {
  const c = s.castles.find((x) => x.id === castleId);
  const a = (s.armies || []).find((x) => x.id === armyId);
  if (!c || !a) return s;
  /* 郡代に選んだ者も、この城に置く（郡代はその城に属する。郡の導入の段階二）。 */
  const 郡代 = 差配.郡代 || {};
  const 置く = [...new Set([...(差配.所属 || []), ...(差配.城主 ? [差配.城主] : []), ...Object.values(郡代)])];
  for (const gid of 置く) {
    if (!(a.gens || []).includes(gid)) continue;        // その軍にいない者は置けない
    const g = s.generals.find((x) => x.id === gid);
    if (!g) continue;
    /* 家の違う者は、その城に置けない（GDD 6.4）。

       軍の中で旗を替えた者（引き抜き・謀反）が混じっていることがある。検めずに
       置いていたので、他家の城に立つ将ができた。巡検が拾ったのは、伊達の軍に
       いるうちに里見へ引き抜かれた伊達稙宗が、伊達の三条城に置かれた姿である。 */
    if (g.faction !== c.faction) continue;
    g.at = c.id;
    // 役を預かる者の根は動かさない（城は預かれるが、国替えは大名の下知による）
    if (g.役 !== "国主" && g.役 !== "旗頭") g.本領 = c.id;   // 根を移す。以後の禄高もこの城から
    a.gens = a.gens.filter((x) => x !== gid);
  }
  if (差配.城主 && 置く.includes(差配.城主)) {
    /* 城を移るとは、元の城を明け渡すことである（GDD 6.4）。
       明けた城は、そこに残る将が継ぐ（格に届かねば城代）。寄親の筋も継ぐ。 */
    const 据 = 城主を据え替える(s, c, 差配.城主);
    for (const m of (据 && 据.明けた) || []) {
      const 移 = s.generals.find((x) => x.id === 差配.城主);
      s.chronicle.push({ y: s.year, m: s.month,
        text: m.継ぐ
          ? `${移 ? 移.name : "城主"}が${c.name}へ移り、${m.城.name}は${m.継ぐ.name}が`
            + `${m.城.城代 ? "城代として預かった" : "城主となった"}。`
          : `${移 ? 移.name : "城主"}が${c.name}へ移り、${m.城.name}は城主不在となった。` });
    }
    /* 取った城の城主を、誰の下に置くか（GDD 6.4）。

       国を束ねるのは国主の役である。その国に国主がいればその寄騎とし、
       いなければ、攻め取った旗頭の寄騎とする。旗頭の手が届かぬ国であっても、
       取った以上は方面のうちである――寄騎に取れば受け持ちがそこまで伸びる。 */
      新しい城主の寄親を定める(s, c, 差配.城主, a);
  }
  /* 落とした城へ当主自らが入ることがある。その国に国主がいれば、当主と国主が
     同じ国に並ぶ。委ねるのは月送りの外（着陣の始末）で起きるので、月ごとの
     繕いでは一月遅れる。実測では、朝倉孝景が建部山城に入った一五四九年九月に
     丹後の国主山崎吉家と並んだ。その場で検める。 */
  当主が入れば役を繕う(s, c.faction);
  /* 郡代を据える（郡の導入の段階二）。遊ぶ側の申し出は「城を取ったときにも郡代を
     任命できるようにしてほしい」であった。城主を据えたあと、置いた将から郡ごとに一人。
     年代記には、城を委ねた一行のあとに記す（地図の画面の側で書く）。 */
  for (const [郡id, gid] of Object.entries(郡代)) 郡代を据える(s, 郡id, gid);
  // 地の兵を残す。軍の名簿から割いて城の名簿へ移す
  const 残 = Math.max(0, Math.min(Math.round(差配.兵 || 0), a.local || 0));
  if (残 > 0) {
    const tk = rosterTake(a.rost || newRoster(a.local, `arm-${a.id}`), 残);
    a.rost = tk.rest;
    a.local = Math.max(0, a.local - 残);
    c.rost = [...(c.rost || []), ...tk.taken];
    c.local += 残;
    rosterSync(c, "rost", c.local, `loc-${c.id}`);
  }
  a.men = (a.local || 0) + (a.gens || []).reduce((t, id) => {
    const g = s.generals.find((x) => x.id === id); return t + (g ? g.retinue : 0);
  }, 0);
  /* 軍に将が一人も残らなければ、軍は解ける。

     もとは「将もおらず、地の兵も尽きたとき」に限って解いていた。ところが
     連れてきた将を残らず城へ置き、地の兵を半分だけ残す差配はごく普通にある。
     すると将のいない軍が兵だけ抱えて在陣し続け、城の帳には「将なし」の軍が並び、
     地図には数字だけが浮いた。遊ぶ側からは、解いたはずの軍が消えないように見える。

     率いる者のいない軍は軍ではない。残る兵は出陣元へ返す（軍を解くのと同じ）。 */
  if (!(a.gens || []).length) {
    const 帰り先 = withdrawArmy(s, a);
    if (帰り先 && (a.local || 0) > 0) {
      s.chronicle.push({ y: s.year, m: s.month,
        text: `${c.name}に将を残らず置いたので軍は解け、残る兵${fmt(a.local)}人は${帰り先.name}へ返した。` });
    }
  }
  return s;
}

/* 将のいない軍を拾って解く（月ごとの見回りと、古い記録の繕い）。

   上の落とし穴は塞いだが、すでにできてしまった軍は残っている。
   将がいなければ率いる者がいないのだから、月が変わるたびにここで解く。 */
export function 将の無い軍を解く(s) {
  const 解いた = [];
  for (const a of [...(s.armies || [])]) {
    if ((a.gens || []).length) continue;
    const 帰り先 = withdrawArmy(s, a);
    解いた.push({ id: a.id, faction: a.faction, men: a.local || 0, 先: 帰り先 });
  }
  return 解いた;
}

/* 采配（他家と、遊ぶ側が委ねたとき）の既定の差配。

   いちばん身分の高い者を城主に据え、地の兵の半ばを残す。将が一人しか
   居らねば置かない――軍が空になっては次が続かないからである。 */
export function 委ねる差配(s, castle, army) {
  /* 役を預かる者は城主に据えない（GDD 6.4）。

     旗頭はもとより、国主も同じである。根が動けば受け持ちが動き、寄騎の筋まで
     一緒に動いてしまう。方面を預かる者は方面に、国を預かる者はその国に、
     根を置いたままとする。

     そもそも役持ちが城を移るのは国替えであって、大名の下知によるものである。
     采配（旗頭の差配・月送りの自動）で勝手に動かしてよいものではない。

     当主はなおさらである（GDD 6.4）。

     当主の禄高は御料――家じゅうの実入り――であるから、身代の重い者を選べば
     必ず当主が選ばれる。当主を城主に据えると、その者の根が最前線の城へ移る。
     本拠は当主のいる城を追うので、陣触れを出す城まで敵地の際へ動く。そのうえ
     次に攻められれば当主ごと討たれ、あるいは捕らわれる。

     遊ぶ側の申し出は「大名で出陣して軍を解いたのに、本拠地に戻らず、最後に
     攻めていた城に入城することがあった。しかも、大名でなくなり、かつ、大名と
     なる者がいなくなる」であった。実測では、清洲・岩倉を落とすたびに織田信秀が
     城主に据えられ、岩倉城を奪い返された月に当主が替わっていた。

     大名が自ら城を移るのは国替えであり、下知によるものである。采配は選ばない。 */
  const 将ら = (army.gens || []).map((id) => s.generals.find((x) => x.id === id))
    .filter(Boolean)
    .filter((g) => g.id !== army.旗頭 && !g.lord && g.役 !== "国主" && g.役 !== "旗頭")
    /* 風雲の主人公（家老から上）も据えない。主人公の城は主君から任されたもので、落とした城へ移るかを采配が決めては
       ならない（hitori/fuun.js 城主に任じる） */
    .filter((g) => !g.風雲の主);
  if (将ら.length <= 1) return { 城主: null, 所属: [], 兵: Math.round((army.local || 0) * 0.3) };
  const 主 = [...将ら].sort((a, b) => stipendOf(s, b) - stipendOf(s, a))[0];
  return { 城主: 主.id, 所属: [主.id], 兵: Math.round((army.local || 0) * 0.5) };
}

/* 同じ月に同じ城へ着いた味方の軍を、一つに束ねる（GDD 7.4）。

   別々に着けば別々に戦う。三つの城から千人ずつ出しても、三千の敵に千ずつ当たって
   順に磨り潰される――各個撃破である。遊ぶ側の申し出は「援軍も複数の城から出した
   場合で同じ時期に到着するのであれば、個別に合戦するのではなく、複数の援軍が
   ともに合戦で戦うようにしてほしい」であった。

   同じ城の前に立ち、同じ城を狙っている味方は、そこで合流して一手となる。兵も
   将も兵糧も一つの軍にまとめる。総大将は兵の多いほうの軍の将である。 */
/* army と同じ城の前で束ねられる軍か。画面の側（MapScreen）が束ねる前に問うときも、
   同じ判じを使う（判じが食い違うと、束ねられぬ軍を待って同じ問いを繰り返す）。 */
export function 束ねられる(s, army, castle, x) {
  if (!x || !army || !castle || x.id === army.id) return false;
  if (x.at !== castle.id) return false;                  // 同じ城の前にいない
  /* 束ねるのは同じ家の軍だけである。旗の下の家の軍まで一つにすると、他家の将が
     こちらの軍に混ざり、解いたときに他家の城へ立つ者ができた（巡検が拾った）。
     家が違えば、兵は並んで戦っても軍は別である。 */
  if (x.faction !== army.faction) return false;
  if (x.path && x.path.length > 1) return false;         // まだ道中である
  /* 狙いが同じ軍だけを束ねる。城を落として在陣している軍は別の用である。 */
  const 同じ狙い = (x.target && x.target === castle.id)
    || (x.aid && (!x.target || x.target === castle.id));
  return !!同じ狙い && !x.sieging;
}
export function 着いた味方を束ねる(s, army, castle) {
  if (!army || !castle) return [];
  const 束ねた = [];
  for (const x of [...(s.armies || [])]) {
    if (!束ねられる(s, army, castle, x)) continue;
    /* 出どころを控える（GDD 7.3）。

       束ねた軍を解けば、兵はことごとく本隊の出陣元へ帰る。加勢に来た城の兵まで
       そこへ入ってしまい、寄騎の城が空になって国主の城だけが膨れた。遊ぶ側の
       申し出は「国主で寄騎とともに出陣し、城を落として軍を解散すると、ほかの城の
       兵数が国主の城に移ってしまう」であった。どの城から何人来たかを控え、
       解くときはその割で返す。 */
    if (!army.出どころ) army.出どころ = [{ from: army.from, local: army.local || 0, gens: [...(army.gens || [])] }];
    army.出どころ.push({ from: x.from, local: x.local || 0, gens: [...(x.gens || [])] });
    army.local = (army.local || 0) + (x.local || 0);
    army.food = (army.food || 0) + (x.food || 0);
    army.gens = [...(army.gens || []), ...(x.gens || [])];
    if (x.rost && x.rost.length) army.rost = [...(army.rost || []), ...x.rost];
    army.men = (army.men || 0) + (x.men || 0);
    s.armies = s.armies.filter((y) => y.id !== x.id);
    s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== x.id);
    s.campaigns = (s.campaigns || []).map((c) => ({
      ...c,
      armies: (c.armies || []).map((id) => (id === x.id ? army.id : id)),
      arrived: (c.arrived || []).filter((id) => id !== x.id),
    }));
    束ねた.push(x);
  }
  if (束ねた.length) {
    s.chronicle.push({ y: s.year, m: s.month,
      text: `${castle.name}の前で${(s.factions[army.faction] || {}).name}の軍${束ねた.length + 1}隊が合流した（${fmt(army.men)}人）。` });
  }
  return 束ねた;
}

/* 囲みに後から着いた味方を、囲んでいる軍に加える（GDD 7.3 / 9.2）。

   遊ぶ側の申し出は「軍勢をいくつか動かし、敵の城に攻めさせると、包囲する
   だけで全く操作できない」であった。先に着いた軍が城を囲んだあと、遅れて
   着いた同じ家の軍が城下の野戦に勝つと、その城の囲みを自分のものに書き
   換えていた。先の軍は「囲み中」の印を負ったまま囲みの帳から外れ、月送りも
   画面もこれを扱わない。兵も将も、ただ城の前に立ち尽くした。

   一　囲みの帳に名の無い「囲み中」の軍は、同じ家が囲んでいればそこへ合流し、
       誰も囲んでいなければ囲みを立て直す。城がもう味方のものなら在陣に戻す。
   二　同じ家が囲んでいる城の前に着いた軍は、囲んでいる軍に合流する。
       後詰（relief）と在陣の軍は別の用であるから加えない。
   三　頼まれて来た他家の軍と、同じ旗の下の家の軍は、合流せずに囲みに並ぶ（core/engun.js 囲みの加勢か。
       キャンペーンだけ）。囲みが終わるか兵糧が尽きれば、自領へ帰る。 */
export function 囲みに加わる(s) {
  const 加わった = [];
  const 束ねる = (host, x) => {
    if (!host.出どころ) host.出どころ = [{ from: host.from, local: host.local || 0, gens: [...(host.gens || [])] }];
    host.出どころ.push({ from: x.from, local: x.local || 0, gens: [...(x.gens || [])] });
    host.local = (host.local || 0) + (x.local || 0);
    host.food = (host.food || 0) + (x.food || 0);
    host.men = (host.men || 0) + (x.men || 0);
    host.gens = [...(host.gens || []), ...(x.gens || [])];
    if (x.rost && x.rost.length) host.rost = [...(host.rost || []), ...x.rost];
    s.armies = s.armies.filter((y) => y.id !== x.id);
    s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== x.id);
    s.campaigns = (s.campaigns || []).map((c) => ({
      ...c,
      armies: (c.armies || []).map((id) => (id === x.id ? host.id : id)),
      arrived: (c.arrived || []).filter((id) => id !== x.id),
    }));
    加わった.push({ host, x });
  };
  if (!Array.isArray(s.sieges)) s.sieges = [];
  /* 陣触れの軍は、着けば軍議を待つあいだ「囲み中」の印だけを負う（囲みの帳には
     軍議が攻めかかると決めてから載る）。取り残された軍と取り違えぬよう除く。 */
  const 戦役の軍 = new Set((s.campaigns || []).flatMap((c) => [...(c.armies || []), ...(c.arrived || [])]));
  // 一　取り残された「囲み中」の軍
  for (const x of [...(s.armies || [])]) {
    if (!x.sieging || 戦役の軍.has(x.id) || s.sieges.some((sg) => sg.armyId === x.id)) continue;
    const c = s.castles.find((y) => y.id === x.at);
    if (!c) continue;
    if (c.faction === x.faction || 同じ旗の下(s, x.faction, c.faction)) { 在陣させる(s, x, c); continue; }
    if (囲みの加勢か(s, x, c)) { if ((x.food || 0) <= 0) 加勢を帰す(s, x, c, "兵糧が尽きたので"); continue; }
    if (!s.風雲 && x.aid && x.aid !== x.faction) { 加勢を帰す(s, x, c, "囲みが終わったので"); continue; }
    const sg = s.sieges.find((y) => y.castleId === c.id);
    const host = sg && s.armies.find((h) => h.id === sg.armyId);
    if (host && host.faction === x.faction) { 束ねる(host, x); continue; }
    if (!sg) { s.sieges.push({ castleId: c.id, armyId: x.id, months: 0, decided: null }); continue; }
    x.sieging = false;                                   // 他家が囲んでいる。着いた軍として捌き直す
  }
  // 二　囲んでいる城の前に、後から着いた同じ家の軍
  for (const sg of [...s.sieges]) {
    const host = s.armies.find((h) => h.id === sg.armyId);
    if (!host) continue;
    for (const x of [...s.armies]) {
      if (x !== host && x.faction !== host.faction && !x.sieging && !戦役の軍.has(x.id)) {
        const c = x.at === sg.castleId && (!x.target || x.target === sg.castleId) && s.castles.find((y) => y.id === sg.castleId);
        if (c && 囲みの加勢か(s, x, c)) 囲みに並ぶ(s, x, c);
        continue;
      }
      if (x === host || x.faction !== host.faction || x.at !== sg.castleId) continue;
      if ((x.path && x.path.length > 1) || x.sieging || x.在陣 || x.relief || 戦役の軍.has(x.id)) continue;
      if (x.target && x.target !== sg.castleId) continue;
      束ねる(host, x);
    }
  }
  for (const q of 加わった) {
    const c = s.castles.find((y) => y.id === q.host.at);
    q.文 = `${c ? c.name : "城"}を囲む${(s.factions[q.host.faction] || {}).name}の軍に、`
      + `後から着いた${fmt(q.x.men)}人が加わった（${fmt(q.host.men)}人）。`;
    s.chronicle.push({ y: s.year, m: s.month, text: q.文 });
    if (q.host.faction === s.player) s.monthEvents = [...(s.monthEvents || []), q.文];
  }
  return 加わった;
}

/* 囲みの加勢（core/engun.js 囲みの加勢か）が並ぶ・帰る。どちらも戦国記に残し、遊ぶ側の軍の囲みなら月の報せにも載せる */
function 囲みに並ぶ(s, x, castle) {
  const sg = (s.sieges || []).find((y) => y.castleId === castle.id);
  const 主 = sg && s.armies.find((y) => y.id === sg.armyId);
  x.sieging = true;
  s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== x.id);
  const 文 = `${castle.name}を囲む${((主 && s.factions[主.faction]) || {}).name || ""}の軍に、${s.factions[x.faction].name}の加勢${fmt(x.men)}人が並んだ。`;
  s.chronicle.push({ y: s.year, m: s.month, text: 文 });
  if (主 && 主.faction === s.player && !s.autoPlay) 報せに足す(s, [文]);
}
function 加勢を帰す(s, x, castle, 訳) {
  const 兵 = Math.max(0, x.men || 0), 帰 = withdrawArmy(s, x);
  const 文 = `${castle.name}を囲んでいた${s.factions[x.faction].name}の加勢${fmt(兵)}人は、${訳}${帰 ? 帰.name : "自領"}へ引き揚げた。`;
  s.chronicle.push({ y: s.year, m: s.month, text: 文 });
  if ((x.aid === s.player || x.faction === s.player) && !s.autoPlay) 報せに足す(s, [文]);
}

/* 籠った城を囲む（GDD 9.2。core/kakomi.js 籠るか）。城下の野戦は起きず、寄せ手はそのまま囲みに入る。同じ月に着いた
   味方の軍も囲みに並ぶ。攻めかかるのは次の月から（month.js 囲みの進み）。返すのは戦国記に残した文 */
export function 籠る城を囲む(s, army, castle) {
  const 守 = 城の兵(s, castle), 総勢 = 寄せ手の総勢(s, castle, army), 並ぶ = 寄せ手に並ぶ軍ら(s, castle, army);
  army.sieging = true;
  s.sieges = [...(s.sieges || []).filter((x) => x.castleId !== castle.id),
    { castleId: castle.id, armyId: army.id, months: 0, decided: null }];
  for (const a of 並ぶ) if (a.faction !== army.faction) a.sieging = true;
  const 待つ = new Set([army.id, ...並ぶ.filter((a) => a.faction !== army.faction).map((a) => a.id)]);
  s.pendingArrivals = (s.pendingArrivals || []).filter((id) => !待つ.has(id));
  const 文 = `${castle.name}の${s.factions[castle.faction].name}勢${fmt(守)}人は、${fmt(総勢)}人の寄せ手を見て打って出ず、`
    + `門を閉ざして籠った。${s.factions[army.faction].name}の軍がこれを囲んだ。`;
  s.chronicle.push({ y: s.year, m: s.month, text: 文 });
  方面の報せ(s, army, `${castle.name}へ寄せた。城方${fmt(守)}人は打って出ずに籠ったので、これを囲んだ（寄せ手${fmt(総勢)}人）。`
    + `城兵の三.五倍が揃えば攻めかかり、それまでは兵糧が尽きるのを待つ。`);
  return 文;
}

/* 陣触れの軍で、籠った城を囲む（ui/MapScreen.jsx 陣触れの「攻めかかる」。キャンペーンだけ）。着陣した自家の軍は主の軍に
   束ね、他家の加勢は囲みに並ぶ。まだ道中の軍は、着いた月に囲みに加わる（上の 囲みに加わる）。軍議はここで終わる */
export function 陣触れの軍で囲む(s, camp, army, castle) {
  for (const id of camp.arrived || []) { const a = s.armies.find((x) => x.id === id); if (a) a.sieging = false; }
  着いた味方を束ねる(s, army, castle);
  const 文 = 籠る城を囲む(s, army, castle);
  s.campaigns = (s.campaigns || []).filter((x) => x.id !== camp.id);
  return 文;
}

/* 遊ぶ側の城で、打って出ずに籠る（ui/Shutsujin.jsx の「城に籠る」。キャンペーンだけ）。城の下に陣を張る自軍と、同じ月に
   着いた自軍の援軍は、城へ入って共に籠る。一時のことなので、将の本領は移さない（城に合流する は移す）。寄せ手は
   そのまま囲みに入る。返すのは月の報せに載せる文 */
export function 城に籠る(s, 寄せ手, castle) {
  for (const a of 城方の後詰ら(s, castle, 寄せ手)) {
    if (a.faction !== castle.faction) continue;
    const 本領 = new Map((a.gens || []).map((id) => [id, (s.generals.find((x) => x.id === id) || {}).本領]));
    城に合流する(s, a, castle);
    for (const [id, 元] of 本領) { const x = s.generals.find((q) => q.id === id); if (x) x.本領 = 元; }
  }
  return 籠る城を囲む(s, 寄せ手, castle);
}

export function resolveOffscreen(prev, armyId, castleId) {
    const s = structuredClone(prev);
    const army = s.armies.find((x) => x.id === armyId);
    const castle = s.castles.find((x) => x.id === castleId);
    s.pendingArrivals = (s.pendingArrivals || []).slice(1);
    if (!army || !castle) return s;
    /* 月送りの外で着いた敵（街道の戦に勝って着いた軍など）にも、支度中の軍は出るのをやめて城を守る */
    報せに足す(s, 支度を解いて守る(s, [army]));
    着いた味方を束ねる(s, army, castle);

    /* 味方の城に着いた軍は、味方と戦わない。
       後詰であれば囲みを打ち払う戦になり、そうでなければ城へ合流する。

       同盟の家へ差し向けた援軍もここに入る。faction を比べるだけでは
       他家の城なので、盤の外でも同盟国と戦うことになっていた。 */
    if (援けに着く(s, army, castle) || 同じ旗の下(s, army.faction, castle.faction)) {
      const t = 味方の城へ着く(s, army, castle);
      城主の札を繕う(t);
      return t;
    }

    /* 頼まれて来た他家の軍（aid の印。キャンペーンだけ）。頼んだ家がもう囲んでいる城なら、戦わずに囲みに並ぶ。頼んだ家の
       本隊が同じ月に着いていて、まだ裁かれていなければ、本隊を先に裁く。もとは別々に城へ当たり、後から着いた加勢が
       城下で勝つと、頼んだ家の囲みを自分の囲みに書き換えていた */
    if (!s.風雲) {
      if (囲みの加勢か(s, army, castle)) { 囲みに並ぶ(s, army, castle); return s; }
      if (army.aid && army.aid !== army.faction && s.armies.some((x) => x.id !== army.id && x.faction === army.aid
        && x.at === castle.id && x.target === castle.id && s.pendingArrivals.includes(x.id))) {
        s.pendingArrivals = [...s.pendingArrivals.filter((id) => id !== army.id), army.id];
        return s;
      }
    }

    const aGens = army.gens.map((id) => s.generals.find((x) => x.id === id)).filter(Boolean);
    const dGens = s.generals.filter((x) => x.at === castle.id && x.faction === castle.faction && !x.captive);
    const lead = (gs) => (gs.length ? gs.reduce((a, x) => a + x.lead, 0) / gs.length : 55);
    const dMen = castle.local + dGens.reduce((a, x) => a + x.retinue, 0);
    // 寡兵ならば奇襲を試みる。総大将を討てば、兵力比は意味を失う。
    const wx = s.weather || "晴";
    const amb = tryAmbush(s, army, castle, aGens, dGens, wx);
    /* 奇襲が当たったときの始末（GDD 8.7）。

       もとは当たれば必ず総大将が討たれた。桶狭間が毎年起こることになる。
       当たっても、たいていは本陣を突き崩して混乱させるまでである。首を取るのは、
       よほどの将が、よほどの機を得たときだけである（core/ambush.js の 奇襲の段）。

       兵の目減りは戦の前に効かせる。奇襲とは、当たる前に相手を削ることだからである。 */
    let 乱れ = 1, 勢い = 1;
    if (amb && amb.ok) {
      const 段 = amb.段;
      乱れ = 段.乱れ; 勢い = 段.勢い;
      const 主 = amb.target ? s.generals.find((x) => x.id === amb.target.id) : null;
      // 総大将の備え
      if (主 && 段.大将備え < 1) 主.retinue = Math.round(主.retinue * 段.大将備え);
      // 相手の兵ぜんたい（城の兵と、諸将の手勢）
      if (段.全体欠け > 0) {
        const 残 = 1 - 段.全体欠け;
        castle.local = Math.max(0, Math.round(castle.local * 残));
        for (const x of dGens) {
          if (主 && x.id === 主.id && 段.大将備え < 1) continue;   // 総大将は別に数えた
          x.retinue = Math.round(x.retinue * 残);
        }
      }
      let 文 = `${amb.by.name}が${castle.name}の本陣を衝いた。`;
      if (段.大将討死 && 主) {
        将を除く(s, 主.id);
        // 跡目は家督の筋（succeed）で立てる。ここだけ別に立てていたので、
        // 家名の改め（姓の違う者が継いだとき）も家中の揺れも起きなかった。
        if (主.lord) succeed(s, 主, "本陣を衝かれて討死した");
        文 += `${主.name}は討たれ、${s.factions[castle.faction].name}の軍は瓦解した。`;
        if (army.faction === s.player) s.msg = `${amb.by.name}が敵の本陣を衝き、${主.name}を討ち取った。`;
      } else if (段.大将退く && 主) {
        // 本陣は壊滅し、大将は身一つで退く。近い自領の城へ落ちる。
        const 落ち先 = s.castles.filter((x) => x.faction === 主.faction && x.id !== castle.id)
          .sort((a, z) => Math.hypot(a.lon - castle.lon, a.lat - castle.lat)
            - Math.hypot(z.lon - castle.lon, z.lat - castle.lat))[0];
        if (落ち先) 主.at = 落ち先.id;
        文 += `${主.name}の備えは壊滅し、本人は本陣を捨てて退いた。`;
      } else {
        文 += `${s.factions[castle.faction].name}の備えは乱れた。`;
      }
      s.chronicle.push({ y: s.year, m: s.month, text: 文 });
    } else if (amb && !amb.ok && army.faction === s.player) {
      s.chronicle.push({ y: s.year, m: s.month, text: `${amb.by.name}は敵の隙を窺ったが、機を得なかった。` });
    }
    // 奇襲で削れたあとの兵で戦う
    const dGens2 = s.generals.filter((x) => x.at === castle.id && x.faction === castle.faction && !x.captive);
    const dMen2 = castle.local + dGens2.reduce((a, x) => a + x.retinue, 0);
    /* 城方の後詰（core/engun.js 城方の後詰ら）。城の下に陣を張る味方の軍と、同じ月に着いた後詰も
       城の兵と並んで戦う。城の防備の利は城の兵だけのもので、後詰は野の軍として数える */
    const 後詰ら = 城方の後詰ら(s, castle, army);
    /* 劣勢の城方は打って出ずに籠る（core/kakomi.js 籠るか。キャンペーンだけ）。野戦は起きず、そのまま囲みに入る */
    if (籠るか(s, castle, army)) {
      籠る城を囲む(s, army, castle);
      城主の札を繕う(s);
      return s;
    }
    const 後詰の力 = 後詰ら.reduce((t, a) => {
      const ag = (a.gens || []).map((id) => s.generals.find((x) => x.id === id)).filter(Boolean);
      return t + a.men * (0.85 + (a.localTrain || 60) / 250) * (1 + lead(ag) / 300);
    }, 0);
    let atk = army.men * (0.8 + army.localTrain / 250) * (1 + lead(aGens) / 300) * (0.85 + Math.random() * 0.3) * 勢い;
    let def = (dMen2 * (0.85 + castle.localTrain / 250) * (1 + castle.def / 200 + lead(dGens2) / 300) + 後詰の力)
      * (0.85 + Math.random() * 0.3) * 乱れ;
    const atkWon = atk > def;
    const r = Math.min(atk, def) / Math.max(atk, def);
    /* 寄せて敗れた側の損は、一割二分から二割四分（両軍が拮抗するほど重い）。もとは三割から
       五割で、城に寄せて退けられただけの軍が半ばを失っていた。遊ぶ側の申し出は「8割は大きすぎる
       ので、史実に従ったかたちに修正してください」であった（battle/engine.js 日の引き際）。
       上田合戦（天正十三年）の徳川勢（七千余とされる）の討たれた者は、真田信幸の書状に千三百余、
       『三河物語』では三百ほどとする解説もある */
    const aLoss = Math.round(army.men * (atkWon ? 0.16 * r + 0.06 : 0.12 + 0.12 * r));
    const 守の割 = atkWon ? 0.34 + 0.2 * r : 0.14 * r + 0.05;
    const dLoss = Math.round(dMen2 * 守の割);
    軍の損を分ける(s, army, aLoss);
    /* 城方の損は、城の兵と、城にいる将の手勢とで、頭数の割に負う（core/roster.js 城の損を分ける） */
    城の損を分ける(s, castle, dLoss);
    /* 城方の後詰も同じ割で損を負う */
    let 後詰損 = 0;
    const 後詰の発った兵 = new Map(後詰ら.map((a) => [a.id, a.men]));
    for (const a of 後詰ら) {
      const 損 = Math.round(a.men * 守の割);
      後詰損 += 損;
      軍の損を分ける(s, a, 損);
    }
    s.chronicle.push({ y: s.year, m: s.month,
      text: `${castle.name}下で${s.factions[army.faction].name}と${s.factions[castle.faction].name}が戦い、${atkWon ? "攻め手" : "守り手"}が勝った（攻${fmt(aLoss)}人・守${fmt(dLoss + 後詰損)}人を失う${後詰ら.length ? `。城方には後詰${fmt([...後詰の発った兵.values()].reduce((t, v) => t + v, 0))}人が加わった` : ""}）。` });
    方面の報せ(s, army, `${castle.name}の城下で${s.factions[castle.faction].name}勢と戦い、`
      + `${atkWon ? "これを破った" : "敗れた"}（味方${fmt(aLoss)}人・敵${fmt(dLoss)}人を失う）。`);
    /* 城方の後詰の身の振り（core/engun.js 野戦の後の後詰）。この月にもう一度戦わないよう、着いた軍の
       控えからも外す。城が落ちれば退く（下の 落ちた城の後詰） */
    const 後詰を始末する = () => {
      for (const a of 後詰ら) {
        if (!s.armies.includes(a)) continue;
        s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== a.id);
        const 味方の城 = castle.faction === a.faction || 同じ旗の下(s, castle.faction, a.faction);
        const 道 = 味方の城 && (a.gens || []).length ? 野戦の後の後詰(!atkWon, a.men, 後詰の発った兵.get(a.id)) : "退く";
        if (道 === "留まる") 在陣させる(s, a, castle);
        else withdrawArmy(s, a);
      }
    };
    if (atkWon && castle.local < 200) {
      sackCastle(s, castle, army, true);
      後詰を始末する();
    } else if (atkWon) {
      後詰を始末する();
      army.sieging = true;
      s.sieges = [...s.sieges.filter((x) => x.castleId !== castle.id), { castleId: castle.id, armyId: army.id, months: 0, decided: null }];
      const 城方 = castle.local + dGens2.reduce((a, x) => a + Math.max(0, x.retinue || 0), 0);
      方面の報せ(s, army, `${castle.name}を囲んだ（城兵${fmt(城方)}人・寄せ手${fmt(army.men)}人）。`
        + `兵糧が尽きるか、城兵が崩れるまで囲みを続ける。`);
    } else {
      後詰を始末する();
      const 帰 = withdrawArmy(s, army);        // 出陣元が奪われていても、必ずどこかの自領へ戻す
      方面の報せ(s, army, `${castle.name}攻めに敗れ、${帰 ? 帰.name : "自領"}へ退いた。`);
      報せに足す(s, 後続を引き揚げる(s, army, castle.id));
    }
    城主の札を繕う(s);              // 家を移った者の札を、その場で外す
    return s;
}


/* 敵が着いた城で、まだ支度をしていた軍の始末（キャンペーン。core/toki.js 支度）。

   支度のあいだ、軍はまだ城にいる。そこへ敵が着けば、出陣は取りやめて城を守る。
     ・その城の兵だけの軍 … 城の兵に戻る
     ・ほかの城の兵も集めていた軍と、よその家の軍 … 城の下に陣を張り、城方の後詰に立つ（core/engun.js 城方の後詰ら）
   寄せ手とも約束のある家の軍は、手を出さない（支度を続ける）。返すのは、遊ぶ側に見せる報せ */
export function 支度を解く軍ら(s, 敵) {
  const 城 = 敵 && !敵.dead && s.castles.find((x) => x.id === 敵.at);
  if (!城 || 敵.target !== 城.id || (敵.path || []).length > 1 || 同じ旗の下(s, 敵.faction, 城.faction) || 援けに着く(s, 敵, 城)) return [];
  return s.armies.filter((a) => 城にいる軍か(a) && a.at === 城.id && a.id !== 敵.id && (同じ旗の下(s, a.faction, 城.faction)
    || (atPeace(s, a.faction, 城.faction) && !atPeace(s, a.faction, 敵.faction))));
}
export function 支度を解いて守る(s, 着いた = []) {
  const 文ら = [];
  for (const 敵 of 着いた) {
    const 城 = 敵 && s.castles.find((x) => x.id === 敵.at);
    for (const a of 支度を解く軍ら(s, 敵)) {
      const 的 = s.castles.find((x) => x.id === a.target), 兵 = a.men;
      const 陣 = a.faction !== 城.faction || a.from !== 城.id || (a.出どころ || []).some((q) => q.from !== 城.id);
      if (陣) {
        const 米 = a.food; a.food = 0; 支度の費えを返す(s, a); a.food = 米;
        在陣させる(s, a, 城); a.relief = null;
        s.campaigns = (s.campaigns || []).map((c) => ({ ...c,
          armies: (c.armies || []).filter((id) => id !== a.id), arrived: (c.arrived || []).filter((id) => id !== a.id),
        })).filter((c) => c.armies.length);
      } else withdrawArmy(s, a);
      if (s.autoPlay || !同じ旗の下(s, s.player, a.faction)) continue;
      文ら.push(`${城.name}に${s.factions[敵.faction].name}の軍が着いたので、${的 ? `${的.name}へ発つ支度をしていた` : "支度中の"}`
        + `${a.faction === s.player ? "" : `${s.factions[a.faction].name}の`}軍${fmt(兵)}人は出陣を取りやめ、`
        + `${陣 ? "城の下に陣を張った" : "城に戻った"}。`);
    }
  }
  return 文ら;
}

/* ================================================== 行軍の道を検め直す（GDD 7.1）

   兵を出すときは、通ってよい城（自家・旗の下・借りた道）だけを通る道を採る（core/state.js 軍の道）。ところが道のりは
   何月にも及ぶことがあり、そのあいだに途中の城の持ち主が替わる。もとは出るときに一度判じたきりだったので、敵の手に
   渡った城を、そのまま通り抜けていた。遊ぶ側の申し出は「敵が道を通れるような関係でもないのに自軍を通れるようなことが
   あってはならない」であった。

   軍が動く前に、行く手の城をもう一度見る。塞がれていれば、通れる道を採り直す。道が無ければ、
     他家の軍 … 国元へ引き返す
     遊ぶ側の軍 … いまいる味方の城に陣を張って、次の下知を待つ（味方の城にいなければ引き返す）
   遊ぶ側の軍と、遊ぶ側が呼んだ援軍は、はじめから他家の領を抜ける道で出ることがある（旗の下の城へ送る軍など）。
   その城では止めない。出た後に塞がれた城だけを見る（道の控え）。惣無事令の下の号令の軍は、もとより道の掟を受けない。

   返すのは、遊ぶ側に見せる報せ。 */
export function 道を検め直す(s) {
  const 報せ = [];
  const 城 = (id) => s.castles.find((c) => c.id === id);
  const 名 = (id) => (城(id) || {}).name || "";
  const 家名 = (fid) => (s.factions[fid] || {}).name || "";
  for (const a of [...(s.armies || [])]) {
    if (a.dead || a.sieging || a.在陣 || !a.target || !a.path || a.path.length < 3) continue;     // 途中の城が無い
    if (a.号令 && (s.惣無事令の控え || {})[a.aid || a.faction]) continue;
    const 遊ぶ側 = 風雲の主の軍か(s, a) || (!s.autoPlay && (a.faction === s.player || a.aid === s.player));
    const 掟 = 通れる城(s, a.faction);
    const 可 = !遊ぶ側 ? 掟 : (id) => {
      if (掟(id)) return true;
      const st = relOf(s, s.player, 城(id).faction).state;             // 出陣の画面と同じ緩さ（同盟の領も通れる）
      return 城(id).faction === s.player || st === "同盟" || st === "従属" || st === "臣従";
    };
    let 塞 = a.path.slice(1, -1).filter((id) => !可(id));
    if (遊ぶ側) {
      if (!a.道の控え || a.道の控え.的 !== a.target) a.道の控え = { 的: a.target, 城: 塞 };
      塞 = 塞.filter((id) => !a.道の控え.城.includes(id));
    }
    if (!塞.length) continue;
    /* 採り直す。道の半ばなら、次の城まで進んでから（そこが塞がれた城なら、発った城へ戻ってから） */
    const 引く = (from) => (遊ぶ側 ? findPathVia(from, a.target, 可)
      : 寄せる道(s, a.faction, from, a.target, 軍の道(s, a.faction, from, a.target)));
    const 次 = a.prog > 0 && a.path[1] !== 塞[0] ? a.path[1] : null;
    const 先 = 次 ? 引く(次) : null;
    /* 道の半ばで引き返した軍（govern/gunrei.js）は、いまの区間の始まりが、行けなかった敵の城のことがある。そこへは戻さない */
    const 道 = 先 && 先[1] !== a.path[0] ? [a.path[0], ...先] : a.折り返し && !可(a.path[0]) ? null : 引く(a.path[0]);
    const 塞いだ = `${家名((城(塞[0]) || {}).faction)}の${名(塞[0])}`;
    const 見せる = 遊ぶ側 || (!s.autoPlay && 同じ旗の下(s, s.player, (城(a.target) || {}).faction));
    const 書く = (文) => { s.chronicle.push({ y: s.year, m: s.month, text: 文 }); if (見せる) 報せ.push(文); };
    if (道) {
      if (!(先 && 道[1] === a.path[1])) { a.prog = 0; a.at = 道[0]; }
      a.path = 道; a.seaDone = false;
      if (遊ぶ側) 書く(`${名(a.target)}へ向かう${家名(a.faction)}の軍は、行く手を${塞いだ}に塞がれ、別の道へ回った。`);
      continue;
    }
    const 居 = 城(a.path[0]);
    if (遊ぶ側 && a.faction === s.player && 居 && 可(居.id)) {
      const 的 = a.target;
      在陣させる(s, a, 居);
      s.campaigns = (s.campaigns || []).map((c) => ({ ...c,
        armies: (c.armies || []).filter((id) => id !== a.id), arrived: (c.arrived || []).filter((id) => id !== a.id),
      })).filter((c) => c.armies.length);
      書く(`${名(的)}へ向かう道を${塞いだ}に塞がれ、${家名(a.faction)}の軍${fmt(a.men)}人は${居.name}に陣を張った。`);
      continue;
    }
    const 的 = a.target, 兵 = a.men;
    const 帰 = withdrawArmy(s, a);
    書く(`${名(的)}へ向かっていた${家名(a.faction)}の軍${fmt(兵)}人は、行く手を${塞いだ}に塞がれ、${帰 ? `${帰.name}へ` : ""}引き返した。`);
  }
  s.危急 = (s.危急 || []).filter((q) => s.armies.some((a) => a.id === q.armyId));
  return 報せ;
}

/* ================================================== 街道での行き合い（GDD 9.1）

   どの軍とどの軍が行き合うかは core/ikiai.js が判じる。ここには、行き合った後の始末を置く。

   行き合ったならば、まず野戦である。数軍で出ていれば、同じ側の軍はみな一つの戦に立つ。勝ったほうがそのまま道を進み、
   着いていれば城攻めに移る。負けたほうは出陣元の城へ退く。 */

const 地名 = (id) => { const n = nodeById(id); return n ? n.name : ""; };

/* 一つの側の名。数家で立つときは「・」で連ねる */
export const 側の名 = (s, 軍ら) => [...new Set(軍ら.map((a) => a.faction))]
  .map((f) => (s.factions[f] || {}).name || "").join("・");

/* 行き合いの済んだ軍を、先へ進ませる。もう目当ての城に着いている者は、着いた軍の列の先頭に置く（そのまま城攻めに移る） */
export function 行き合いの後に進ませる(s, 軍ら) {
  const 着 = 軍ら.filter((a) => s.armies.includes(a) && a.target && !a.sieging && !a.在陣 && (!a.path || a.path.length <= 1))
    .map((a) => a.id);
  s.pendingArrivals = [...着, ...(s.pendingArrivals || []).filter((id) => !着.includes(id))];
}

// 野で当たる力。城の壁は関わらぬ。兵の数と練度と、率いる将の統率で決まる。
export function clashPower(s, army) {
  const gens = army.gens.map((id) => s.generals.find((x) => x.id === id)).filter(Boolean);
  const lead = gens.length ? gens.reduce((a, x) => a + x.lead, 0) / gens.length : 55;
  return army.men * (0.85 + (army.localTrain || 60) / 250) * (1 + lead / 300) * (0.85 + Math.random() * 0.3);
}

// 負けた軍は出陣元へ退く。将も兵も、もとの城へ戻る。
/* 退く先の城。出陣元がまだ自家のものならそこへ、そうでなければ手近な自領へ。

   出陣元だけを見て `s.castles.find((x) => x.id === army.from)` としていた箇所が
   あちこちにあった。これには二つの穴がある。

     一、留守の間に出陣元を奪われていると、城は「見つかる」が敵の城である。
         そこへ兵を足し、将を置いてしまう。
     二、出陣元が滅びて城ごと消えていると、城は見つからない。
         すると将は at が空のまま軍だけが消え、盤上のどこにもいなくなる。

   遊ぶ側が合戦に敗れて「武将が消えた」のは、二つ目である。 */
export function homeFor(s, army) {
  const 元 = s.castles.find((x) => x.id === army.from);
  if (元 && 元.faction === army.faction) return 元;
  // 出陣元が奪われたか失われた。同じ家の城のうち、いちばん近いところへ落ちる。
  const 自領 = s.castles.filter((x) => x.faction === army.faction);
  if (!自領.length) return null;
  const 近い = 自領
    .map((c) => ({ c, p: findPath(army.at || army.from, c.id) }))
    .filter((x) => x.p)
    .sort((a, z) => a.p.length - z.p.length)[0];
  return 近い ? 近い.c : 自領[0];
}

/* 軍を解く（GDD 6.4）。

   兵は出陣元（無ければ近い自領）へ返し、将はそれぞれの本領へ帰す。

   もとは将を「いま踏んでいる地の城」へ置いていた。落とした城に在陣したまま
   軍を解けば、攻めた将が全員その城に住み着く――在陣を入れる前と同じことに
   なってしまう。武将は本領に根付くのだから、帰る先は本領である。 */
export function 軍を解く(s, army) { return withdrawArmy(s, army); }

/* まだ城を出ていない軍（キャンペーンの支度中。core/toki.js）が出陣をやめるときは、積んだ米はいる城の蔵へ、先に払った
   運び賃（軍.運び賃）は遊ぶ人の金蔵へ、そのまま戻る */
function 支度の費えを返す(s, a) {
  if (!城にいる軍か(a)) return;
  const 居 = s.castles.find((x) => x.id === a.at);
  if (居 && 同じ旗の下(s, a.faction, 居.faction)) { 居.food = (居.food || 0) + Math.max(0, Math.round(a.food || 0)); a.food = 0; }
  const 家 = s.factions[s.player];
  if (a.運び賃 > 0 && 家) 家.gold = Math.round((家.gold + a.運び賃) * 100) / 100;
  delete a.運び賃; delete a.支度;
}

/* 支度中の軍の出陣を取りやめる（キャンペーン）。出た城の兵なら、兵も将も米も城へ戻す。よその城から来て陣を張っていた軍
   （出陣元が、いまいる城ではない軍）は、陣に戻る。返すのは { 陣: 陣に戻ったか, 城 } */
export function 出陣を取りやめる(s, a) {
  const 居 = s.castles.find((x) => x.id === a.at);
  if (!居 || a.from === 居.id || !(同じ旗の下(s, a.faction, 居.faction) || atPeace(s, a.faction, 居.faction))) return { 陣: false, 城: withdrawArmy(s, a) };
  const 米 = a.food;                                       // 陣を張っていた軍の米は、もとから軍の積み荷である
  a.food = 0; 支度の費えを返す(s, a); a.food = 米;
  在陣させる(s, a, 居); a.relief = null;
  return { 陣: true, 城: 居 };
}

/* 月の報せに足す（月送りの外、着陣の始末のなかで起きたこと） */
function 報せに足す(s, 文ら) {
  if (文ら.length) s.monthEvents = [...(s.monthEvents || []), ...文ら];
}

/* 敗れて退いた軍の、後に続く軍も引き揚げる（GDD 9.2）。

   遊ぶ側の申し出は「敵も城攻めに失敗して敗退したのなら後続軍も含めて撤退すべきですね」であった。もとは
   一手ずつが別々の軍で、先の軍が敗れて退いても、同じ城へ向かっている次の軍や、加勢に出た他家の軍は、
   そのまま進んで来ていた。

   同じ城へ向かっている、次の軍を引き揚げさせる。
     ・敗れた軍と同じ家の軍（先手が敗れたときの本隊も）
     ・その家への加勢（寄騎。aid の印）と、その家に臣従する家の軍
   引き揚げないのは、敗れた軍の主家の軍（臣従の家の軍が敗れても、主家は退かない）、遊ぶ側の軍（退くかは
   遊ぶ人が決める）、風雲の主人公の軍。同じ家の別の軍がその城をまだ囲んでいるときは、攻めは終わって
   いないので、どの軍も引き揚げない。
   返すのは、月の報せに載せる文（遊ぶ側に関わる城のときだけ。戦国記にはどれも残す） */
/* 敗れて退いた家は、しばらくその城を攻めない（値は仮）。

   後に続く軍を引き返させても、翌月にまた兵を立てて同じ城へ寄せて来れば、遊ぶ側からは後続が来続けて
   いるのと変わらない（刈谷城の下で今川家を退けた形を六通り進めると、二通りで翌月にまた四千六百人を
   発たせていた）。敗れた月の翌月から三か月のあいだ、采配はその城へ軍を立てない（month.js の攻め先
   選び）。城の主が替われば解ける。別の城を攻めることは妨げない。遊ぶ側の家には掛からない。 */
export const 攻めを控える月 = 3;
const 通し月 = (s) => (s.year || 0) * 12 + (s.month || 0);
export function 攻めを控えるか(s, 家, castle) {
  return !!castle && (s.攻め控え || []).some((q) => q.家 === 家 && q.城 === castle.id && q.主 === castle.faction
    && 通し月(s) - q.月 <= 攻めを控える月);
}
export function 攻めを控えさせる(s, 家, castle) {
  const 今 = 通し月(s);
  s.攻め控え = [...(s.攻め控え || []).filter((q) => 今 - q.月 <= 攻めを控える月 && !(q.家 === 家 && q.城 === castle.id)),
    { 家, 城: castle.id, 主: castle.faction, 月: 今 }];
}

export function 後続を引き揚げる(s, 敗軍, castleId, 訳 = "攻めに敗れた") {
  const castle = 敗軍 && castleId && (s.castles || []).find((x) => x.id === castleId);
  if (!castle) return [];
  const 家 = 敗軍.faction;
  const 遊ぶ側か = (fid) => fid === s.player && !s.autoPlay;
  if (遊ぶ側か(家)) return [];
  if (同じ旗の下(s, 家, castle.faction)) return [];            // もう味方の城。向かっているのは攻める軍ではない
  if ((s.sieges || []).some((sg) => sg.castleId === castleId && sg.armyId !== 敗軍.id
    && (s.armies.find((x) => x.id === sg.armyId) || {}).faction === 家)) return [];
  攻めを控えさせる(s, 家, castle);
  const 退く = s.armies.filter((a) => a.id !== 敗軍.id && a.target === castleId && !a.在陣 && !a.sieging
    && a.faction !== castle.faction && !援けに着く(s, a, castle)
    && (a.faction === 家 || a.aid === 家 || underMyBanner(s, 家, a.faction))
    && !遊ぶ側か(a.faction) && !風雲の主の軍か(s, a));
  if (!退く.length) return [];
  const 兵 = new Map();
  for (const a of 退く) {
    兵.set(a.faction, (兵.get(a.faction) || 0) + Math.max(0, a.men || 0));
    withdrawArmy(s, a);
  }
  s.危急 = (s.危急 || []).filter((q) => s.armies.some((a) => a.id === q.armyId));
  const 文ら = [];
  for (const [fid, n] of 兵) {
    const 文 = `${s.factions[家].name}が${castle.name}${訳}ので、`
      + `${fid === 家 ? "後に続いていた軍" : `加勢に向かっていた${s.factions[fid].name}の軍`}${fmt(n)}人も引き返した。`;
    s.chronicle.push({ y: s.year, m: s.month, text: 文 });
    文ら.push(文);
  }
  const 関わる = !s.autoPlay && (同じ旗の下(s, s.player, castle.faction) || atPeace(s, s.player, castle.faction)
    || 同じ旗の下(s, s.player, 家));
  return 関わる ? 文ら : [];
}

/* 旗頭の陣を払う（GDD 6.4）。

   落とした城に在陣した軍は、次の下知が無ければそこに居続ける。実測では、方面軍の
   在陣が三つ積み上がったまま三年動かず、九千の兵が遊んでいた。攻める先が無い
   （断られた、あるいは受け持ちに敵がいない）なら、陣を払って兵を城へ返す。 */
export function 旗頭の陣を払う(s, 旗頭id) {
  const 払った = [];
  for (const a of [...(s.armies || [])]) {
    if (a.旗頭 !== 旗頭id || a.sieging || a.target) continue;
    const 陣 = s.castles.find((c) => c.id === (a.在陣 || a.at));
    const 兵 = a.men;
    const 帰 = withdrawArmy(s, a);
    if (帰) 払った.push({ 陣, 帰, 兵 });
  }
  return 払った;
}

export function withdrawArmy(s, army) {
  const home = homeFor(s, army);
  支度の費えを返す(s, army);
  /* 寄せ集めた兵は、来た城へ返す（GDD 7.3）。

     出どころの控えがあれば、その割で分けて返す。控えが無ければ、これまでどおり
     出陣元へまとめて返す。控えた城が他家の手に落ちていれば、そのぶんは本隊の
     帰り先へ回す――帰る城が無いのだから致し方ない。 */
  const 割って返す = () => {
    const 元 = (army.出どころ || []).filter((q) => q && q.local > 0);
    if (元.length < 2 || !(army.local > 0)) return false;
    const 総 = 元.reduce((a2, q) => a2 + q.local, 0);
    if (総 <= 0) return false;
    let 残 = Math.max(0, army.local);
    let 名簿 = [...(army.rost || [])];
    const 配る = [];
    元.forEach((q, i) => {
      const c = s.castles.find((x) => x.id === q.from && x.faction === army.faction);
      const 分 = i === 元.length - 1 ? 残 : Math.min(残, Math.round(army.local * (q.local / 総)));
      残 -= 分;
      配る.push({ c, 分 });
    });
    const 余り = 配る.filter((q) => !q.c).reduce((a2, q) => a2 + q.分, 0);
    for (const { c, 分 } of 配る) {
      if (!c || 分 <= 0) continue;
      const tk = rosterTake(名簿, 分);
      名簿 = tk.rest;
      c.local += 分;
      c.rost = [...(c.rost || []), ...tk.taken];
      rosterSync(c, "rost", c.local, `loc-${c.id}`);
    }
    if (余り > 0 && home) {
      const tk = rosterTake(名簿, 余り);
      名簿 = tk.rest;
      home.local += 余り;
      home.rost = [...(home.rost || []), ...tk.taken];
      rosterSync(home, "rost", home.local, `loc-${home.id}`);
    }
    return true;
  };
  const 割った = 割って返す();
  if (home && !割った) {
    home.local += Math.max(0, army.local);
    // 生き残った騎馬と鉄砲の数だけ、馬と鉄砲が城へ戻る（GDD 6.3）
    const 残 = rosterArms(army.rost);
    home.horse = Math.max(0, (home.horse || 0) + 残.kiba);
    home.gun = Math.max(0, (home.gun || 0) + 残.teppo);
    if (army.rost && army.rost.length) home.rost = [...(home.rost || []), ...army.rost];
    rosterSync(home, "rost", home.local, `loc-${home.id}`);
  } else if (home && 割った) {
    /* 馬と鉄砲は、束ねた本隊の帰り先へ返す（どの城の分かまでは控えていない）。 */
    const 残2 = rosterArms(army.rost);
    home.horse = Math.max(0, (home.horse || 0) + 残2.kiba);
    home.gun = Math.max(0, (home.gun || 0) + 残2.teppo);
  }
  /* 将も兵と同じ城へ帰る（GDD 6.4）。

     もとは兵を出陣元へ返し、将はそれぞれの本領へ散らしていた。行き先が割れて
     いたので、稲葉山から陣触れして落城させ、軍を解くと、兵だけ稲葉山に入り
     将は方々の城へ帰るという形になった。連れて出た者が連れ帰られない。
     出陣元は「元の城」である。兵と将を分ける理由がない。

     当主だけは本拠へ入る。本拠は家の本城であり、当主のいるべき場所である。
     陣中にあるあいだ本拠は動かないので、帰るところは必ずある。

     城主は己の城へ帰る。城主が他所に根を移しては、城の帳尻が合わない。

     帰り先は必ずその将の家の城でなければならない。かつては最後の当てを
     s.castles[0] としていたが、これは盤の先頭の城というだけで、他家の城で
     あることも多い。解いた途端に将が敵城へ湧く筋があった。 */
  const 自家の最寄り = (fid) => {
    const 自領 = s.castles.filter((c) => c.faction === fid);
    if (!自領.length) return null;            // 家が滅んだ。行き場は無い
    const 近い = 自領
      .map((c) => ({ c, p: findPath(army.at || army.from, c.id) }))
      .filter((v) => v.p)
      .sort((a, z) => a.p.length - z.p.length)[0];
    return 近い ? 近い.c : 自領[0];
  };
  /* どの将がどの城から出たか（GDD 7.3）。

     陣触れで諸城から兵を催せば、軍は一つでも出どころは幾つもある。兵は
     出どころの割で返すのに、将だけ本隊の出陣元へ入れていたので、解くたび
     家中の者が大名の城に積み上がった。遊ぶ側の申し出は「陣触れをして大名の城と
     他の城も合わせて出陣したあと、軍を解くと参加した武将と兵が全て大名の城に
     所属してしまう」であった。将も、己の出た城へ帰す。 */
  const 出た城 = (() => {
    const 表 = new Map();
    for (const q of (army.出どころ || [])) {
      for (const gid of (q && q.gens) || []) 表.set(gid, q.from);
    }
    return (gid) => {
      const id = 表.get(gid);
      if (!id) return null;
      const c = s.castles.find((y) => y.id === id);
      return c && c.faction === army.faction ? c : null;
    };
  })();
  const 落ちる先 = (x) => {
    if (x.lord) {
      const 拠 = (s.factions[x.faction] || {}).本拠;
      const c = 拠 && s.castles.find((y) => y.id === 拠 && y.faction === x.faction);
      if (c) return c;
    }
    /* 役を預かる者は、己の根へ帰る（GDD 6.4）。

       国主も旗頭も、預かる国はその根で決まる。陣触れに参じただけで根が動けば、
       役が解け、寄騎もことごとく離れる。実測では、大名の陣触れに旗頭と国主
       三人が参じ、軍を解いた途端に四人とも役を失い、寄騎が零になった。

       在陣していようと遠くへ出ていようと、帰る先は己の城である。根が移るのは
       「他の城に入る」と決めたときだけ（城に合流する）で、そのときは役も寄騎も
       解ける。それは別の下知であって、兵を返す副作用ではない。 */
    if (x.役 === "国主" || x.役 === "旗頭") {
      const 根 = x.本領 && s.castles.find((c) => c.id === x.本領 && c.faction === x.faction);
      if (根) return 根;
    }
    const 己の城 = s.castles.find((c) => c.lordId === x.id && c.faction === x.faction);
    if (己の城) return 己の城;
    const 出 = 出た城(x.id);                      // 加勢として出てきた者は、その城へ帰る
    if (出 && 出.faction === x.faction) return 出;
    if (home && home.faction === x.faction) return home;
    return 自家の最寄り(x.faction);
  };
  for (const gid of army.gens) {
    const x = s.generals.find((q) => q.id === gid);
    if (!x || x.captive) continue;
    const 先 = 落ちる先(x);
    if (!先) continue;
    x.at = 先.id;
    /* 帰った城が、その者の根である。ただし役を預かる者の根は動かさない
       ――役は根に付いて回るので、根が動けば役が解ける。 */
    if (x.役 !== "国主" && x.役 !== "旗頭") x.本領 = 先.id;
  }
  s.armies = s.armies.filter((x) => x.id !== army.id);
  s.sieges = s.sieges.filter((x) => x.armyId !== army.id);
  s.pendingArrivals = (s.pendingArrivals || []).filter((id) => id !== army.id);
  s.campaigns = (s.campaigns || []).map((c) => ({
    ...c,
    armies: (c.armies || []).filter((id) => id !== army.id),
    arrived: (c.arrived || []).filter((id) => id !== army.id),
  })).filter((c) => c.armies.length);
  当主が入れば役を繕う(s, army.faction);
  return home;
}

/* 迷子になった武将を城へ戻す（毎月の見回り）。

   軍にも属さず、城にもいない将は、盤のどこにも現れない。消えたのと同じである。
   落とし穴は一つずつ塞いだが、見落としがあっても月ごとにここで拾う。 */
export function restoreStrays(s) {
  const 出陣中 = new Set();
  for (const a of s.armies) for (const gid of a.gens) 出陣中.add(gid);
  const 戻した = [];
  for (const q of s.generals) {
    if (q.captive || 出陣中.has(q.id)) continue;
    if (q.at && s.castles.some((c) => c.id === q.at)) continue;
    const 自領 = s.castles.filter((c) => c.faction === q.faction);
    if (!自領.length) continue;                    // 城なき家は別のところで始末する
    q.at = 自領[0].id;
    戻した.push(q);
  }
  return 戻した;
}

/* 城を失ったまま残っている家を始末する（毎月の見回り）。

   城が落ちる筋は落城だけではない。内応で最後の城が移ることもあれば、寝返りで
   移ることもある。そのすべてに滅亡の始末を書き添えるより、月ごとに「城を持たぬ
   のに人だけ残っている家」を見つけて片づけるほうが漏れがない。

   勝った家は、当主のいま立っている城の主とする。城に立っていなければ、
   最も多くの者が立っている城の主。それも分からねば、始末はつけない。 */
export function 城なき家を片づける(s) {
  const 片づけた = [];
  for (const fid of Object.keys(s.factions || {})) {
    if (s.castles.some((c) => c.faction === fid)) continue;
    const 残 = s.generals.filter((g) => g.faction === fid && !g.captive);
    if (!残.length) continue;
    if (s.warSettle && s.warSettle.faction === fid) continue;      // 遊ぶ側が問われている最中
    const 数 = new Map();
    for (const g of 残) {
      const c = g.at && s.castles.find((x) => x.id === g.at);
      if (!c) continue;
      数.set(c.id, (数.get(c.id) || 0) + (g.lord ? 100 : 1));
    }
    /* 野に出ている軍も散る。拠るべき城が無いのだから、行き先も帰る先もない。
       残しておくと、滅んだはずの家が城を攻めてくる。 */
    const 野の軍 = s.armies.filter((a) => a.faction === fid);
    const 陣 = 野の軍.map((a) => s.castles.find((c) => c.id === (a.在陣 || a.at))).filter(Boolean);
    for (const a of 野の軍) for (const gid of (a.gens || [])) {
      const g = s.generals.find((q) => q.id === gid);
      if (g) g.at = (陣[0] || {}).id || g.at;
    }
    if (野の軍.length) {
      const 散 = new Set(野の軍.map((a) => a.id));
      s.armies = s.armies.filter((a) => !散.has(a.id));
      s.sieges = (s.sieges || []).filter((x) => !散.has(x.armyId));
      s.campaigns = (s.campaigns || []).filter((x) => x.faction !== fid);
      s.pendingArrivals = (s.pendingArrivals || []).filter((id) => !散.has(id));
    }
    for (const g of 残) {
      const c = g.at && s.castles.find((x) => x.id === g.at);
      if (!c) continue;
      数.set(c.id, (数.get(c.id) || 0) + (g.lord ? 100 : 1));
    }
    const [castleId] = [...数.entries()].sort((a, z) => z[1] - a[1])[0] || [];
    const 城 = castleId && s.castles.find((x) => x.id === castleId);
    if (!城) continue;
    滅んだ家を始末する(s, fid, 城.faction, 城.id);
    s.ruined = [...new Set([...(s.ruined || []), fid])];
    片づけた.push({ fid, winner: 城.faction });
  }
  return 片づけた;
}

/* 将を盤から除く（討死・切腹・出奔・寿命）。

   これまでは s.generals から抜くだけであった。抜いただけでは、城の帳面に城主の
   札が残り、軍の名簿にも名が残る。巡検が「城主が居ない」「軍に幽霊の将がいる」
   として拾ったのは、これである。月ごとの見回りで拾えはするが、遊ぶ側はその
   一月をそのまま見るのだから、抜くその場で片づけるのが筋である。 */
export function 将を除く(s, id) {
  /* 盤から消えた者は控えに載せる（GDD 6.7）。

     載せずに抜くだけだと、記録を読み直すたびに「まだ盤にいない武将」と見なされ、
     盤の増補（state.js の 盤の増補を取り込む）が据え直してしまう。実測では、
     二十年遊んだ記録を読み直すと五十九人が生き返った――斎藤道三も武田信虎も
     松平広忠も、討たれたはずの者が城に立っていた。死んだ者は死んだままにする。 */
  /* 控えは足すのではなく作り直す。盤の写しの間で同じ帳を分け合っていると、
     捨てた写しで除いた者まで控えに載ってしまう。 */
  if (!Array.isArray(s.物故)) s.物故 = [];
  if (!s.物故.includes(id)) s.物故 = [...s.物故, id];
  s.generals = (s.generals || []).filter((x) => x.id !== id);
  for (const c of s.castles || []) if (c.lordId === id) c.lordId = null;
  for (const a of s.armies || []) if ((a.gens || []).includes(id)) a.gens = a.gens.filter((g) => g !== id);
  for (const g of s.generals) if (g.寄親 === id) g.寄親 = null;
  return s;
}

/* 滅んだ家の残る者を、采配で始末する（GDD 12.4）。

   多くは召し抱えられ、一部は斬られ、一部は捕らわれる。当主は決して降らない。
   遊ぶ側が勝ったときは一人ずつ問う（warSettle）ので、こちらは通らない。

   ここを一つの名にしておくのは、巡検（tools/junken.cjs）が盤を自動で走らせる
   ときに、問いに答える者がいないからである。問いを溜めたままにすると、
   滅んだ家の将が敵城に立ったまま何十年も残り、本当の乱れが見えなくなる。 */
export function 滅んだ家を始末する(s, oldF, winner, castleId, 面々) {
  const { lord, retainers } = 面々 || ruinedHouse(s, oldF);
  for (const g2 of [lord, ...retainers].filter(Boolean)) {
    const rec = canRecruit(g2, lord);
    if (g2 === lord || !rec.ok || Math.random() < 0.25) {
      if (Math.random() < 0.4) { 将を除く(s, g2.id); }
      else takeAsPrisoner(s, g2, winner, castleId);
    } else {
      g2.faction = winner; g2.loyal = loyaltyAfterRecruit(g2); g2.lord = false;
      g2.at = castleId;
    }
  }
  s.chronicle.push({ y: s.year, m: s.month,
    text: `${(s.factions[oldF] || {}).name}は最後の城を失い、滅亡した。` });
  城主の札を繕う(s);
  return s;
}

/* 盤の乱れを繕う（毎月の見回り）。

   巡検（tools/junken.cjs）で拾った乱れを、月ごとにまとめて直す。
   落とし穴は見つけ次第ふさぐが、城の持ち主が変わる筋も、将が盤から消える筋も
   数が多い。そのどこか一つを見落とせば、遊ぶ側には「武将が敵の城にいる」
   「解いた軍に死んだ者が残っている」という形で現れる。網を一枚張っておく。

   一　軍の名簿から、盤にいない者・捕らわれた者・城に立っている者を落とす。
   二　他家の城に立っている将を、自家の城へ戻す。捕虜は除く（囚われの身は
       他家の城にいて当然である）。城を持たぬ家の者も除く（滅亡の始末に回る）。 */
/* 城主の札を繕う（GDD 6.4）。

   引き抜かれても寝返っても、城の帳面には名が残ったままだった。城主の居ない城
   として扱えばよい。外した城の id を返す。

   月ごとの見回りのほかに、着陣の締めでも回す。将が家を移るのは合戦の始末の
   中で起きるが、その始末は月送りの外（遊ぶ側が画面で捌く）にあるので、
   見回りだけでは一月遅れる。巡検が拾ったのは、種三三九六九五の一五五四年二月、
   尼子へ移った宇喜多直家が浦上の天神山城と備中松山城の城主のままでいた姿である。 */
export function 城主の札を繕う(s) {
  const 外した = [];
  for (const c of s.castles || []) {
    if (!c.lordId) continue;
    const g = (s.generals || []).find((x) => x.id === c.lordId);
    if (g && !g.captive && g.faction === c.faction) continue;
    c.lordId = null;
    外した.push(c.id);
  }
  /* 郡代も併せて整える（郡の導入の段階二）。家を移った者・城を失った家の郡代を外す。 */
  郡代を整える(s);
  return 外した;
}

export function 盤の乱れを繕う(s) {
  const 直し = { 名簿: [], 居所: [] };
  const 盤にいる = new Map(s.generals.map((g) => [g.id, g]));
  const 見た = new Set();
  for (const a of s.armies) {
    const 元 = (a.gens || []).length;
    a.gens = (a.gens || []).filter((id) => {
      const g = 盤にいる.get(id);
      if (!g) return false;                     // 討死・滅亡で盤から消えた者
      if (g.captive) return false;              // 捕らわれた者は軍にいない
      if (g.at != null) return false;           // 城に立つ者は軍にいない
      if (見た.has(id)) return false;           // 二つの軍に跨がることはない
      見た.add(id); return true;
    });
    if (a.gens.length !== 元) 直し.名簿.push({ armyId: a.id, 落とした: 元 - a.gens.length });
  }
  /* 二の二　消えた軍を指したままの囲み・戦役・着陣待ちを落とす。

     軍が盤から消える筋は多い（討たれる、合流する、解かれる、家が滅ぶ）。その
     一つ一つで囲みを片づけていたが、合流と討死の二箇所が漏れていた。囲みが
     幽霊の軍を指したまま残ると、その城はいつまでも囲まれた扱いになり、兵も
     出せず、政務もできない。巡検が前橋で拾った。 */
  const 居る = new Set((s.armies || []).map((a) => a.id));
  const 囲前 = (s.sieges || []).length;
  s.sieges = (s.sieges || []).filter((x) => 居る.has(x.armyId) && s.castles.some((c) => c.id === x.castleId));
  if (s.sieges.length !== 囲前) 直し.名簿.push({ 落とした囲み: 囲前 - s.sieges.length });
  s.campaigns = (s.campaigns || []).map((c) => ({
    ...c,
    armies: (c.armies || []).filter((id) => 居る.has(id)),
    arrived: (c.arrived || []).filter((id) => 居る.has(id)),
  })).filter((c) => c.armies.length && s.castles.some((x) => x.id === c.target));
  s.pendingArrivals = (s.pendingArrivals || []).filter((id) => 居る.has(id));

  /* 三　城主が他家の者になっていれば、その札を外す。 */
  for (const c of 城主の札を繕う(s)) 直し.名簿.push({ castleId: c, 城主を外した: true });
  /* 四　城を持ちながら当主のいない家に、跡目を立てる。

     当主が盤から消える筋はいくつもある（落城の討死、内応、出奔、寿命）。
     そのどれか一つで家督の筋を通し忘れると、家臣はいるのに当主のいない家が
     残る。陣触れも外交も当主から出るのだから、その家は動かなくなる。 */
  for (const fid of Object.keys(s.factions || {})) {
    if (!s.castles.some((c) => c.faction === fid)) continue;
    const 家中 = s.generals.filter((g) => g.faction === fid && !g.captive);
    if (!家中.length || 家中.some((g) => g.lord)) continue;
    const 継 = pickHeir(s, { id: null, faction: fid, name: "", 姓: (s.factions[fid].name || "").replace(/家$/, "") });
    if (!継) continue;
    継.lord = true;
    s.chronicle.push({ y: s.year, m: s.month,
      text: `${s.factions[fid].name}は当主を欠いていたが、${継.name}が家督を継いだ。` });
    直し.名簿.push({ fid, 当主を立てた: 継.name });
  }
  for (const g of s.generals) {
    if (g.captive || g.at == null) continue;
    const c = s.castles.find((x) => x.id === g.at);
    if (c && c.faction === g.faction) continue;
    const 自領 = s.castles.filter((x) => x.faction === g.faction);
    if (!自領.length) continue;                 // 城なき家は滅亡の始末に回す
    const 近い = 自領
      .map((x) => ({ x, p: g.at ? findPath(g.at, x.id) : null }))
      .filter((v) => v.p)
      .sort((a2, z) => a2.p.length - z.p.length)[0];
    const 先 = 近い ? 近い.x : 自領[0];
    g.at = 先.id;
    if (!s.castles.some((x) => x.id === g.本領 && x.faction === g.faction)) g.本領 = 先.id;
    直し.居所.push({ gen: g, 先 });
  }
  /* 五　城も軍も持たぬ家との約束を解く。

     家が滅んでも、主従・同盟の間柄は表に残ったままであった。織田が天下を
     定めたとき、とうに滅んだ加賀一向衆と神保家が「従属」のまま数えられ、
     戦国記の「諸家は一つも残らなかった」と記録の旗下二家が食い違った。
     滅んだ家の旗はもう立たない。信用は残す（再び立つことがあれば昔の誼が効く）。 */
  const 立つ家 = new Set([...s.castles.map((c) => c.faction), ...(s.armies || []).map((a) => a.faction)]);
  for (const k of Object.keys(s.relations || {})) {
    const r = s.relations[k];
    if (!r || r.state === "中立" || r.state === "敵対") continue;
    const [a, b] = k.split("|");
    if (立つ家.has(a) && 立つ家.has(b)) continue;
    r.state = "中立"; r.master = null; r.until = null;
    直し.名簿.push({ 間柄を解いた: k });
  }
  if (Array.isArray(s.ruined)) s.ruined = [...new Set(s.ruined)];
  /* 六　物故の控えに載りながら盤で仕えている者は、生きている側を正とする。

     一五八八年の記録で、物故の控えに載ったまま城を預かり兵を率いている者が
     四人いた（真壁道無・小鴨元清・山田有信・正木憲時）。北条氏房は二月続けて
     「出奔した」と記されていた。どの筋で起きたかはこの版では掴めていない。
     盤で働いている者を消せば遊ぶ側には不意打ちになるので、控えのほうを外す。 */
  if (Array.isArray(s.物故) && s.物故.length) {
    const 居る = new Set(s.generals.map((g) => g.id));
    const 外す = s.物故.filter((id) => 居る.has(id));
    if (外す.length) {
      s.物故 = s.物故.filter((id) => !居る.has(id));
      直し.名簿.push({ 物故から外した: 外す });
    }
  }
  /* 七　囲みから取り残された軍を、囲みに戻す（囲みに加わる）。 */
  for (const q of 囲みに加わる(s)) 直し.名簿.push({ 囲みに加えた: q.x.id, 先: q.host.id });
  return 直し;
}

/* 行き合いの野戦を画面の外で解く。勝った側の軍を返す。勝った軍は、それぞれの道をそのまま進む。 */
export function resolveClash(s, cl) {
  const [甲, 乙] = 行き合う軍ら(s, cl);
  if (!甲.length || !乙.length) return [...甲, ...乙];        // 先の戦に敗れて退いた側がある。残った側はそのまま進む
  const 力 = (軍ら) => 軍ら.reduce((t, a) => t + clashPower(s, a), 0);
  const pa = 力(甲), pb = 力(乙);
  const 勝 = pa >= pb ? 甲 : 乙, 負 = pa >= pb ? 乙 : 甲;
  const r = Math.min(pa, pb) / Math.max(1, pa, pb);
  const 失う = (軍ら, 割) => 軍ら.reduce((t, a) => {
    const n = Math.round(a.men * 割);
    軍の損を分ける(s, a, n);
    return t + n;
  }, 0);
  const 勝損 = 失う(勝, 0.13 * r + 0.05), 負損 = 失う(負, 0.30 + 0.2 * r);
  s.chronicle.push({ y: s.year, m: s.month,
    text: `${cl.place}で${側の名(s, 甲)}と${側の名(s, 乙)}の軍が行き合い、野戦となった。`
      + `${側の名(s, 勝)}が勝ち、${側の名(s, 負)}は兵を退いた`
      + `（勝ち手${fmt(勝損)}人・負け手${fmt(負損)}人を失う）。` });
  const 的ら = 負.map((a) => [a, a.target]);
  const 帰 = [...new Set(負.map((a) => withdrawArmy(s, a)).filter(Boolean).map((c) => c.name))];
  if (帰.length) s.chronicle.push({ y: s.year, m: s.month,
    text: `${側の名(s, 負)}の軍は${帰.join("・")}へ退き、${側の名(s, 勝)}は`
      + (勝[0].sieging ? `${地名(勝[0].target)}の囲みを続けた。` : `${地名(勝[0].target)}へ道を進めた。`) });
  const 済 = new Set();
  for (const [a, 的] of 的ら) {
    if (済.has(`${a.faction} ${的}`)) continue;
    済.add(`${a.faction} ${的}`);
    後続を引き揚げる(s, a, 的, "へ向かう途中で敗れた");
  }
  return 勝;
}

// 画面を出さずに、控えている行き合いを一つ解く（見物・画面外用）
export function resolveClashOffscreen(prev) {
  const s = structuredClone(prev);
  const cl = (s.clashes || [])[0];
  if (!cl) return s;
  s.clashes = s.clashes.slice(1);
  行き合いの後に進ませる(s, resolveClash(s, cl));
  城主の札を繕う(s);
  return s;
}
