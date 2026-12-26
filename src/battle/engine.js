import { battleAI } from "./ai.js";
import { MAP, SIEGE_KIT, 城の域か, axisOf, buildNav, fromUV, gatePos, gateReachable, inLayer, navPath, nearestOpenGate, routeToCastleGate, 見通せる, 門の控え口, 本丸への道, 本丸が開いたか, 流れの升, 流れを作る, 回り道か, 塀のこちら, 流れの先, 列の順, 列に着く, 門の輪, 出城が保つ, 攻める輪, 攻め口を割り振る, 出城の内か, 出城の退き道, 後詰の口, 盤の端まで, 門をくぐる道, 門の内か, 門の向こうか, 攻め口にできるか, 攻め口の先手, 攻められる門ら, 空いた攻め口へ回す } from "./castleMap.js";
import { ROW, SP, corpsMax, corpsMen, notify, placeSquads, 前列を入れ替える, 支えの向き数, 支えの幅, 空 } from "./corps.js";
import { 組の鍵 } from "../core/roster.js";
import { ARM_STATS, BASE, FIELD, TERRAIN, WEATHER, fieldScale, 広げの倍, passable, passableFor, terrainAt, 山が遮るか, 踏み込んだ地, 隊の地, 足もとの高さ, 坂の足, 実の場, 仮橋を架ける, 率いの刻比 } from "./field.js";
import { clamp, fmt } from "../core/util.js";
import { 角を切るか, 細かく回る, 繕いの輪 } from "./route.js";
import { 柵を踏めるか, 柵を挟む, 突撃を阻む, 柵越しの倍, 柵を斬る, 柵を整える, 柵を解く, 柵を置く } from "./saku.js";
import { px, py } from "../data/geo.js";
import { delegated, issueOrder, 内の門へ退く, 退き場, 退き先, 退かせる, 引き取りを進める, 後詰を据える } from "./corps.js";

/* 水馴れ（GDD 8.1）。

   知略八十を超える将は、瀬の踏み場・渡る間合い・馬の入れ方を心得ている。
   同じ淵を渡っても足がさほど落ちない。ただし戦う力は落ちたままである。
   水の中で当たれば不利、というところは動かさない。渡り方の巧拙であって、
   水の中で強くなるわけではない。 */
export function 水馴れの足(c, 地, 足, b = null) {
  if (地 !== "deep" && 地 !== "ford" && 地 !== "moat" && 地 !== "karabori") return 足;
  /* 背中越しに遊ぶ人が率いる手勢は、淵でも与平が一人で渡るのと同じく、ふだんの足の四分の一より遅くしない（hitori/senaka.js
     地の足。遊ぶ人の申し出：「5人組で移動していたところ、川でやはり先に進めなくなります」。淵の足〇.一のままでは、与平が
     一人で渡るより二倍半遅く、背中越しで川を渡り切るのに十分ほどかかった） */
  if (地 === "deep" && b && c && c.手勢 && 率いの刻比(b, c)) 足 = Math.max(足, 率いる淵の足);
  const 知 = (c.gen && c.gen.wit) || 55;
  if (知 < 80) return 足;
  const k = 0.45 + Math.min(1, (知 - 80) / 20) * 0.25;   // 知略八十で四割五分、百で七割ぶん埋める
  return 足 + (1 - 足) * k;
}

export function createBattle(playerCorps, enemyCorps, attackerSide) {
  const r = Math.random();
  const weather = r < 0.18 ? "雨" : r < 0.45 ? "曇" : "晴";
  const b = {
    t: 0, phase: "deploy", corps: [...playerCorps, ...enemyCorps],
    initial: { P: playerCorps.reduce((s, c) => s + corpsMen(c), 0), E: enemyCorps.reduce((s, c) => s + corpsMen(c), 0) },
    log: [], result: null, attacker: attackerSide, aiClock: 0,
    /* 日没までの刻。盤の広さに合わせる。

       野を広げたので、寄せ合うだけで刻を食うようになった。四百八十秒のままでは、
       両軍が触れる前に日が暮れる。広い野を与えておきながら、渡り切る時を
       与えないのでは、広げた意味がない。 */
    /* 盤を広げたときは（field.js 尺を据える）、尺は広げる前の幅で据えてあり、
       道のりだけが延びる。日没も、延びた道のりのぶん遅らせる（広げの倍） */
    weather, dusk: Math.round(480 * clamp(Math.pow(fieldScale(), 0.62), 1, 3.2) * 広げの倍()),
    retreat: null, orderly: false, fx: [],
  };
  for (const c of b.corps) { placeSquads(c, true); c.lastSeen = { x: c.x, y: c.y, t: 0 }; }
  /* 両軍の布陣の中心を覚えておく（GDD 8.5）。

     分遣を出すか否かは、どこで出すかによる。自陣のそばで森を探っても、
     敵がいるはずがない。敵陣のそばで橋を守っても、守るべきものがない。
     「自陣の側か、敵陣の側か」を測るために、初めの布陣を控えておく。 */
  const 中 = (arr) => {
    const 生 = arr.filter((c) => corpsMen(c) > 0);
    const n = 生.length || 1;
    return { x: 生.reduce((a, c) => a + c.x, 0) / n, y: 生.reduce((a, c) => a + c.y, 0) / n };
  };
  b.陣 = { P: 中(playerCorps), E: 中(enemyCorps) };
  b.陣間 = Math.max(200, Math.hypot(b.陣.P.x - b.陣.E.x, b.陣.P.y - b.陣.E.y));
  /* 柵（saku.js）。盤ごとに据え直す。布陣で結ったもの、筋書きの布陣にあるもの、軍師が結うもの
     （柵を整える。布陣の画面と stepBattle の初めが呼ぶ）が b.柵 に溜まる */
  柵を解く(); b.柵 = []; 柵を置く(b.柵);
  return b;
}

export function applyDamage(b, fCorps, e, dmg, flank, valor, byCorps, byQ, 正味) {
  /* 正味（一人働き。src/hitori/tsunagi.js 兵を討つ）。与平が一人を討ったときは、
     挟撃の割増しも筋書きの手加減も掛けず、ちょうど dmg 人を減らす。
     一人を討ったのに〇.二人しか減らなければ、駒の数にも一人ずつの絵にも出ない。
     帳簿（損・隊列の乱れ・士気の削れ・武功）は、ふだんの損害と同じく下で付ける。 */
  // 挟撃を受けている隊は受ける損害がやや増える（二方向1.12倍、三方向以上1.22倍）
  const pinch = 正味 ? 1 : fCorps.pinch >= 3 ? 1.22 : fCorps.pinch === 2 ? 1.12 : 1;
  const before = e.men;
  /* 筋書きのある一戦は、損害の出方を緩める（GDD 8.9）。

     街道の合戦は百秒ほどで片が付く。一回で遊びきる関ヶ原を同じ速さで
     走らせると、布陣を見終わらぬうちに三十四秒で決着した。それでは
     小早川も南宮山も出番が無い。史実の関ヶ原は六時間戦っている。 */
  e.men = Math.max(0, e.men - dmg * pinch * (正味 ? 1 : (b.損の手加減 || 1)));
  const lost = before - e.men;
  fCorps.loss[e.origin] += lost;
  /* 最後に損害を与えた敵の隊（風雲モードの勲功：敵の隊を潰した隊。下の 隊を潰した） */
  if (byCorps && byCorps !== fCorps && lost > 0) fCorps.最後の手 = byCorps.id;
  /* 風雲モードの手勢が倒した敵の数（隊長の勲功。hitori/fuun.js 討ち取りの勲功。遊ぶ人の申し出：「自分の隊のメンバーが敵を
     倒した場合もプレイヤー(隊長)の勲功にすべきです」）。背中越しの突く（全体）で倒した者（正味の一人）も、盤の斬り合いの損も数える */
  if (byCorps && byCorps.手勢 && byCorps.side !== fCorps.side && lost > 0) byCorps.討ち数 = (byCorps.討ち数 || 0) + lost;
  /* 物頭・侍大将の組下の組（hitori/kumishita.js。組の兵に q.組下 の印）が討った敵の数と、潰した敵の組（組下の戦の跡で組頭の手柄にする） */
  if (byQ && byQ.組下 != null && byCorps && byCorps.side !== fCorps.side && lost > 0) {
    b.組下の討ち = b.組下の討ち || {}; b.組下の討ち[byQ.組下] = (b.組下の討ち[byQ.組下] || 0) + lost;
    if (before > 0 && e.men <= 0) { b.組下の破り = b.組下の破り || {}; b.組下の破り[byQ.組下] = (b.組下の破り[byQ.組下] || 0) + 1; }
  }
  /* 駒の長の武功（GDD 6.2）。

     盤の駒は名簿の一組と一対一であり、組ひとつに長がひとり居る。敵の駒を
     討ち取ったなら、それは討ち取った駒の長の手柄である。ここで数えておき、
     戦が終わってから盤の側（state）へ書き戻す。

     数えるのは「駒を潰した数」であって、討った人数ではない。人数で数えると
     大きな駒を削っただけの隊が上位に来る。討ち取ってこそ手柄である。 */
  /* 戦の痕を野に残す（GDD 8.1）。

     踏み荒らされた土、倒れた者の跡。合戦が進むにつれて野が荒れていくのを、
     絵のほうでも見せる。ここでは印を控えるだけで、焼くのは画面の側である
     （跡の画布へ焼き足すので、毎こまの費えは増えない）。 */
  if (lost > 6) {
    b.跡 = b.跡 || [];
    if (b.跡.length < 900) {
      b.跡.push({ x: e.x + (Math.random() - 0.5) * 16, y: e.y + (Math.random() - 0.5) * 16,
        k: "血", r: 4 + Math.min(9, lost * 0.5) });
    }
  }
  if (before > 0 && e.men <= 0 && byQ && byQ.src) {
    b.武功 = b.武功 || {};
    const 鍵 = 組の鍵(byQ.src);
    b.武功[鍵] = (b.武功[鍵] || 0) + 1;
  }
  // 武勇は「相手の陣形を崩す圧力」として効く。士気そのものは下げない（GDD 8.3）
  // 零より下へは落とさぬ。負のまま持ち越すと、戦のあと整え直すのに際限がなくなる。
  /* 槍衾は衝を吸う（GDD 8.4）。構えているあいだは隊列の削れが半ば以下。
     これが無いと、最初の一当てで隊列が乱れて衾が崩れ、構えた意味が消える。 */
  e.cohesion = Math.max(0, e.cohesion - lost * 0.7 * flank * (0.55 + (valor || 60) / 100)
    * (fCorps.衾 ? 0.3 : 1));
  /* 損害による士気の削れ（GDD 8.7）。

     もとは「失った兵の割 × 二.二」であった。一割を失えば士気が二十二も落ちる
     ので、五分の勝負をしているうちに士気が十五を切り、まだ八割の兵を抱えた隊が
     崩れて盤から消えた。戦がそこで終わってしまう。

     削れを半ばに緩め、統率で堪えられるようにした。統率九十の将なら、
     同じ損害でも九分ほどしか響かない。 */
  /* 損害の割は、隊の大きさで割る。ところが城方の隊は小さく（九百人ほど）、
     寄せ手は大きい（二千四百人ほど）。同じ人数を失っても、小さい隊は割が
     二倍半にも出るので、士気の落ち方がまるで違ってくる。城攻めで城方だけが
     次々に崩れていたのは、主にこれである。
     千二百人を下限に置き、小さい隊が割を食いすぎぬようにする。 */
  const share = lost / Math.max(1200, corpsMax(fCorps));
  /* 堪えは、将の統率と兵の練れの両方で決まる（GDD 8.7 / 6.2）。

     もとは統率だけであった。鍛えた兵が損害に動じないのは、将の統率とは
     別の事である――新兵は一割の損で浮き足立ち、歴戦の兵は半ばを失っても
     列を保つ。練度が盤に出ない元の一つがこれであった。
       統率六十・練度七十 … 一.〇〇（これまでと同じ）
       統率九十・練度八十八 … 〇.八一
       統率四十五・練度五十五 … 一.一三 */
  const 堪え = clamp(1.3 - ((fCorps.gen && fCorps.gen.lead) || 60) / 200
    - ((fCorps.練 == null ? 70 : fCorps.練) - 70) / 380, 0.72, 1.25);
  /* 削れをさらに緩める。二.二 → 一.一五 → 〇.六。

     一.一五でも、槍を合わせている隊は毎秒二つ三つと士気を落としていた。
     半刻もせずに十五を切って崩れ、退いて戻り、また崩れる。盤の上では
     旗が上がったり下がったりし続けて、戦の綾がまるで読めない。

     削れた量はここでは引かず、いったん溜める。一秒あたりに落ちる幅に
     歯止めを掛けるためである（engine の 士気の目減り）。 */
  fCorps.士気の溜 = (fCorps.士気の溜 || 0) + share * 100 * 0.6 * (1 + (flank - 1) * 0.8) * 堪え;
  // 押しているか押されているかを数える（士気の上げ下げに使う。刻ごとに褪せる）
  fCorps.損 = (fCorps.損 || 0) + lost;
  if (byCorps) byCorps.功 = (byCorps.功 || 0) + lost;
}

/* 城の内か（GDD 9.3）。城攻めの広い盤では、城山の内だけが城の盤の理で動き、
   外は野戦と同じ理で動く（押し合いの届き・塊の重なり・渡り場の混み・淵の前の迷い）。
   狭い盤なら城の盤じゅうが城の内、野戦なら常に外である。 */
const 城内 = (x, y) => !!MAP && 城の域か(x, y);

/* 隊の流れ（城の盤。castleMap.js 将への流れ）。将が別の升目へ移るか、
   通れる所が変われば（門が破れて道さがしの格子が作り直されれば）作り直す。 */
function 隊の流れ(c) {
  const nv = MAP.nav || buildNav(MAP);
  const f = c.流れ;
  if (f && f.nv === nv && f.S === 流れの升(nv, c.x, c.y)) return f;
  c.流れ = 流れを作る(MAP, c.x, c.y);
  return c.流れ;
}

/* 門をくぐる列（GDD 9.4）。

   城方は「寄せ手が弱れば門を開いて討って出る」（説明書）。ところが盤の上の門は開いておらず、
   討って出た隊は門の脇の塀に行き当たって組が一点に押し詰まり、代表点が塀の外へ押し出されると、
   組は門の升目を一組ずつすり抜け、枡形の正面の塀に溜まり、坂道を細い列で流れ落ちた
   （稲葉山の大手門。castleMap.js 門をくぐる道）。

   討って出るときは、門を開いて列で出る。代表点が先に立って門・枡形・枡形の口を抜ける道を
   辿り、組はめいめい同じ道を辿る（組ごとに道のどこまで来たかを持つ）。門はこの隊とその組に
   だけ開く（field.js passableFor）。道を抜けた組から持ち場（陣形の席）へ散る。戻るときも同じ
   道を逆に辿って門をくぐる。列が門を使っているあいだは、門の扉を開けて描く（tachimono.js）。
   代表点も組も歩いて通るので、塀を抜けたり跳んだりしない。 */
const 列の寿命 = 75;                   // 列を立ててから、これより長く掛かれば打ち切る（秒）
function 列で通れる(c, b, x0, y0, x1, y1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
  for (let k = 1; k <= n; k++) if (!passableFor(c, b, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)) return false;
  return true;
}
/* 道の上で、どこまで来たか。着いた点は先へ、先の点がまっすぐ通れてそちらのほうが近ければ先へ
   （後戻りしない）。十二秒進めなければ、その点を飛ばす。返すのは次に向かう点の番（道の長さなら抜けた） */
function 列の歩み(c, b, x, y, 道, k, 刻, 今) {
  while (k < 道.length) {
    const p = 道[k];
    if (Math.hypot(p.x - x, p.y - y) < (p.r || 18)) { k++; 刻 = 今; continue; }
    if (k + 1 < 道.length) {
      const n2 = 道[k + 1];
      if (Math.hypot(n2.x - x, n2.y - y) < Math.hypot(n2.x - p.x, n2.y - p.y) && 列で通れる(c, b, x, y, n2.x, n2.y)) { k++; 刻 = 今; continue; }
    }
    break;
  }
  if (k < 道.length && 今 - 刻 > 12) { k++; 刻 = 今; }
  return [k, 刻];
}
function 列を立てる(b, c, g, 向き, x, y) {
  const m = MAP, gp = gatePos(m, 門の輪(m, g), g);
  const 道 = 門をくぐる道(m, g, 向き, x, y);
  const a = axisOf(門の輪(m, g), g), 外へ = fromUV(m, a, g.off, a.half + 1), 内へ = fromUV(m, a, g.off, a.half);
  const L = { 門: g, 向き, 道, k: 0, 刻: b.t, 始: b.t, id: (b.列の番 = (b.列の番 || 0) + 1),
    gx: gp.x, gy: gp.y, 半: g.w / 2 + m.t, nx: 外へ.x - 内へ.x, ny: 外へ.y - 内へ.y };
  c.門の列 = L;                                       // 先に据える（下の 列で通れる は門を通れるものとして量る）
  /* 道のどこから辿るか。もう門の向こうへ抜けていれば辿らない。出るときに輪の内にいれば道の頭
     （門のすぐ内）から。門口や外にいれば、門を挟まずに行ける点のうち、いちばん近い点から */
  const 始め = (px, py) => {
    if (門の向こうか(m, g, 向き, px, py)) return 道.length;
    if (向き === "出" && 門の内か(m, g, px, py)) return 0;
    let k0 = 0, bd = 1e18;
    for (let k = 0; k < 道.length; k++) {
      const d = Math.hypot(道[k].x - px, 道[k].y - py);
      if (d < bd && 列で通れる(c, b, px, py, 道[k].x, 道[k].y)) { bd = d; k0 = k; }
    }
    return k0;
  };
  L.k = 始め(c.x, c.y);
  for (const q of c.squads) {
    if (q.men <= 0) continue;
    const k0 = 始め(q.x, q.y);
    if (k0 >= 道.length) q.列抜け = L.id;
    else { q.列k = k0; q.列刻 = b.t; q.列抜け = null; }
  }
  if (向き === "出") c.出た門 = g;
  return L;
}
function 門の列を見る(b, c) {
  const m = MAP, g = c.holdGate;
  /* 門を出て戦うのは、討って出た隊と、崩れた寄せ手へ追い討ちに出た隊 */
  const 出る = !!(c.sallied || c.chasing);
  let L = c.門の列;
  if (L && (L.門.broken || c.routed || b.t - L.始 > 列の寿命 || (L.向き === "出") !== 出る)) { c.門の列 = null; L = null; }
  if (!L && g && !g.broken && !c.routed && !c.後詰 && !c.城外 && !c.引き取り && !c.sortie) {
    const gp = gatePos(m, 門の輪(m, g), g);
    const 近く = (x, y, R) => Math.hypot(x - gp.x, y - gp.y) < R;
    const 向き = 出る ? "出" : "入";
    /* 出るなら、まだ門のこちら（輪の内・門口）に残る者があれば列を立てる。戻るなら（いちど
       この門から出た隊だけ）、まだ外や門口に残る者があれば立てる */
    if (出る || c.出た門 === g) {
      const R = 出る ? 300 : 4000;
      const 残る組 = c.squads.filter((q) => q.men > 0 && !門の向こうか(m, g, 向き, q.x, q.y) && 近く(q.x, q.y, R));
      const 将残る = !門の向こうか(m, g, 向き, c.x, c.y) && 近く(c.x, c.y, R);
      if (残る組.length || 将残る) {
        let 元 = { x: c.tx, y: c.ty };
        if (向き === "入") {
          if (将残る) 元 = { x: c.x, y: c.y };
          else {                                      // 将はもう内。外に残る組の重心から道を引く
            let sx = 0, sy = 0; for (const q of 残る組) { sx += q.x; sy += q.y; }
            元 = { x: sx / 残る組.length, y: sy / 残る組.length };
          }
        }
        L = 列を立てる(b, c, g, 向き, 元.x, 元.y);
      } else if (向き === "入") c.出た門 = null;
    }
  }
  if (!L) return;
  L.門.開いている = true;
  // 代表点は道を先に立って辿る。辿り終えたら、行き先は采配の下知に任せる
  if (L.k < L.道.length) {
    [L.k, L.刻] = 列の歩み(c, b, c.x, c.y, L.道, L.k, L.刻, b.t);
    if (L.k >= L.道.length && !門の向こうか(m, L.門, L.向き, c.x, c.y) && b.t - L.始 < 列の寿命 - 5) L.k = L.道.length - 1;   // 門の向こうへ入りきるまで
    if (L.k < L.道.length) { c.tx = L.道[L.k].x; c.ty = L.道[L.k].y; }
  }
  const 残る = c.squads.some((q) => q.men > 0 && q.列抜け !== L.id);
  if (L.k >= L.道.length && !残る) {
    c.門の列 = null;
    if (L.向き === "入") c.出た門 = null;
  }
}

/* 背中越しに率いる手勢を、方向キーで淵へ押し続けて入るまでの実の秒（下の stepBattle 水際）と、率いる手勢の淵の足の下限
   （上の 水馴れの足。与平が一人で渡る足 hitori/senaka.js 地の足 と同じ）。値は仮 */
export const 押して淵へ入る秒 = 0.6, 率いる淵の足 = 0.25;
/* 隊の野の足（盤の歩／盤の秒）。下の 隊の歩み の足のうち、地・押し合い・伸び・混み・下知によらぬもの（兵科・盤の広さ・天気・
   士気・疲れ）。背中越しに手勢を率いるとき、与平の歩みをこの足までに抑える（hitori/senaka.js 与平を率いて歩ませる。
   与平が手勢より速く歩めば、手勢の列のうしろに追い付いてしまう）。式は 隊の歩み の v と同じに保つこと */
export function 隊の野の足(b, c) {
  const 生 = (c.squads || []).filter((q) => q.men > 0);
  const avg = 生.length ? 生.reduce((s, q) => s + ARM_STATS[q.type].speed * q.men, 0) / Math.max(1, corpsMen(c)) : 30;
  const 遅 = 生.length ? Math.min(...生.map((q) => ARM_STATS[q.type].speed)) : avg;
  return Math.min(avg, 遅 * 1.12) * fieldScale() * ((b && b.足の手加減) || 1) * WEATHER[(b && b.weather) || "晴"].speed
    * (0.6 + (c.morale == null ? 70 : c.morale) / 250) * (1 - (c.fatigue || 0) / 240);
}

/* 淵（深い川）は、決めてからでなければ踏み込まない（GDD 8.1）。

   道さがしは淵を法外な費えとして避けるが、道が引けなかったときや、持ち場が
   対岸にあるときに、組が水へ歩き入っていた。実測では、川のある野で兵の三.六％が
   常時どこかの淵に立っていた。槍を水の中で合わせれば、足も隊列も戦う力も落ちる。

   足元の水は、将が決めて入るものである。押し渡ると決めた隊、崩れて逃げる兵、
   すでに水中にいて岸へ上がろうとする組――この三つだけが水を踏める。 */
/* 二点を結ぶ筋が淵（深い川）を跨ぐか（八つに刻んで地を見る）。下の 接敵の段で、川向こうの敵を最寄りの相手に取らないために使う */
function 淵を跨ぐ(x0, y0, x1, y1) {
  for (let k = 1; k < 8; k++) if (terrainAt(x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8) === "deep") return true;
  return false;
}
function 淵を踏めるか(c, b, x, y, 足元) {
  if (!c) return true;
  if (terrainAt(x, y) !== "deep") return true;
  if (c.押し渡る && b && b.t < c.押し渡る) return true;     // 押し渡ると決めた隊
  if (c.routed || c.withdraw) return true;                 // 崩れた兵は何でも渡る
  if (足元 === "deep") return true;                        // すでに水の中。岸へ上がるために動く
  return false;
}

/* 隊の前面までの隔たり（GDD 8.3）。

   軍勢は点ではなく、幅と丈を持つ人の塊である。向き u の先に、その塊の縁が
   どれだけ張り出しているかを返す。

   初めは「向きに沿った半丈」と「横の半幅」の二つで菱形に見積もったが、陣形は
   前後で対称ではない。横陣なら前へ四十歩、後ろへ七十六歩。前後の大きいほうで
   測ると、正面から当たっても前列どうしが四十四歩離れたところで止まり、
   槍がまるで合わなかった（噛み合う組が一つも立たない）。

   そこで前・後・右・左の四方それぞれの張り出しを持ち、向き u に応じて足す。
   組を一つ一つ当たれば厳密だが、隊の数だけ掛け算が増える。これで桁は合う。 */
export function 前面まで(c, ux, uy) {
  const fx = Math.cos(c.facing), fy = Math.sin(c.facing);
  const 前後 = ux * fx + uy * fy;                 // ＋なら相手は前方
  const 左右 = -ux * fy + uy * fx;
  return Math.max(0, 前後) * (c.張り前 || 0) + Math.max(0, -前後) * (c.張り後 || 0)
    + Math.max(0, 左右) * (c.張り右 || 0) + Math.max(0, -左右) * (c.張り左 || 0);
}

/* 触れ合う隔たり（GDD 8.3）。

   隊の代表点は陣の前列にある（横陣なら前へ〇歩・後ろへ七十七歩）。だから
   正面から当たれば、二つの代表点のあいだに残るのは前列と前列の隙だけである。
   隙は十八歩――槍の間合い（二十二歩で槍を合わせる）よりわずかに狭く取る。
   これより広いと槍が届かず、狭いと前列が重なって兵が混じる。 */
export const 触れ隙 = 18;
/* 戦の線の相手を替えない粘り。触れ合いが途切れても、〇.四秒のあいだ、三十歩のうちに
   居るかぎりは、同じ相手に向けて線を引き続ける（下の「戦の線の相手」）。 */
export const 線の粘り = 30;
export const 線の粘り秒 = 0.4;
/* 持ち場から百九十歩を超えて離れた組を、将のそばへ据え直すまでの猶予（秒）。 */
export const 据え直す猶予 = 3;
/* 持ち場の元（組の席を測る元の点。下の「持ち場の元」）。代表点が一刻みに動いた幅のうち、
   この足（尺を掛ける前。騎馬の足）で歩ける幅までは同じだけ動き、超えたぶんは一秒の遅れで
   追う。ずれが百二十歩を超えたら、代表点へ据え直す。 */
export const 持ち場の歩ける足 = 56;
export const 持ち場の粘り秒 = 1.0;
export const 持ち場の離れの限り = 120;
/* 触れ合う隔たりの上限。いまは席の差し渡しを持たない相手（軍船など）に
   四方の箱で測るときの、ただの歯止めである（GDD 8.3）。

   塊は前が狭く後ろが深いので、斜に向き合うと後ろの厚みと横幅が效いて、触れる
   隔たりばかりが大きくなる。それでは前列が槍の間合いに入れない。

   上限は槍の間合い（二十二歩で槍を合わせる）より狭く取らねばならない。三十四歩に
   していたとき、一万六千九百の大軍と千の小勢が四十二歩を隔てて睨み合い、槍が一度も
   合わぬまま日没を迎えた（遊ぶ側の申し出はこれである）。塊が触れるのは縁と縁で
   あって、腹ではない。触れたところで槍が届かねば、戦にならない。 */
export const 触れ上限 = 26;
/* 実際の土地の野で、槍を合わせた隊が相手を押して進む足（毎秒の歩。値は仮） */
const 押し進む足 = 4;
/* 組と組が槍を合わせられる間合い。 */
export const 噛み間 = 34;

/* 塊が触れ合う隔たり（GDD 8.3）。

   隊の体は、組の席が作る形である。向き u の上で二つの形が触れ合うまでの、
   中どころと中どころの隔たりを返す。

   形ごとの差し渡しは、席が変わるときに三十二の向きで焼いてある
   （corps.js の 席の差し渡しを焼く）。二つの形は、互いのどれか一つの向きで
   離せていればよいから、「いちばん早く離せる向き」で決まる。

   正面から当たれば、代表点はどちらも前列にあるので隔たりはほぼ触れ隙だけ――
   前列と前列が槍の間合いに入る。横から当たれば横幅のぶん、後ろから当たれば
   奥行きのぶん、ちゃんと離れて止まる。四方の箱ではないので、鶴翼の翼が
   正面の隔たりを膨らませることもない。 */
const 支え向き = (() => {
  const t = [];
  for (let i = 0; i < 支えの向き数; i++) {
    const a = (Math.PI * 2 * i) / 支えの向き数;
    t.push([Math.cos(a), Math.sin(a)]);
  }
  return t;
})();
/* 相手が通る幅に合う帯を選ぶ。相手の横の張り出しで決める。 */
const 帯を選ぶ = (o, i) => {
  const 半 = 支えの向き数 / 4;
  const 幅 = Math.max(o.支え[支えの幅.length - 1][(i + 半) % 支えの向き数],
                      o.支え[支えの幅.length - 1][(i + 支えの向き数 - 半) % 支えの向き数]);
  for (let w = 0; w < 支えの幅.length; w++) if (幅 <= 支えの幅[w]) return w;
  return 支えの幅.length - 1;
};
export function 触れる隔たり(c, o, ux, uy) {
  // 席の差し渡しを持たない相手（軍船など）は、四方の箱で測る
  if (!c.支え || !o.支え) {
    return Math.min(触れ上限, 前面まで(c, ux, uy) + 前面まで(o, -ux, -uy) + 触れ隙);
  }
  const 半 = 支えの向き数 / 2;
  let 最 = Infinity;
  for (let i = 0; i < 支えの向き数; i++) {
    const n = 支え向き[i];
    const un = n[0] * ux + n[1] * uy;
    if (un < 0.08) continue;                   // この向きでは離せない
    const j = (i + 半) % 支えの向き数;
    const 己 = c.支え[帯を選ぶ(o, i)][i], 彼 = o.支え[帯を選ぶ(c, j)][j];
    if (己 <= 空 || 彼 <= 空) continue;          // どちらかの帯が空――塞ぐものが無い
    const d = (己 * (c.締まり == null ? 1 : c.締まり)
             + 彼 * (o.締まり == null ? 1 : o.締まり)) / un;
    if (d < 最) 最 = d;
  }
  return (Number.isFinite(最) ? 最 : 0) + 触れ隙;
}

/* 突撃の足（遊ぶ人の申し出：「突撃の際の効果ですが、通常より速度を増やしてほしいです。増やしすぎずに自然なかたちで」）。

   もとは突撃の瞬間から一律一.三五倍で、地も兵種も見なかった（森の中でも一.三五倍）。
     ・駆け出し … 下知から 駆け出しの秒 かけて足を上げる（馬が駆け足になるまで）。
     ・峰 … 一.三五＋〇.三五×騎馬の割（兵の数で重みをつけた騎馬の割）。徒だけの隊は今までどおり一.三五倍、
            騎馬三割の隊で一.四五倍ほど、騎馬ばかりの分遣隊で一.七倍。
     ・地 … 丘は増しの九掛け。突撃できない地（森・湿地・橋・浅瀬・淵・山・集落・柵）では増しなし（駆けられない）。
     ・終わり … 突撃の残り 息切れの秒 は馬が疲れ、一.一倍まで落ちる。
   隊列の削れ・疲れ・突撃の長さは変えない。速いぶんだけ早く息が切れる。値は仮 */
const 駆け出しの秒 = 2.5, 息切れの秒 = 4, 息切れの足 = 1.1;
export function 騎馬の割(c) {
  let 総 = 0, 馬 = 0;
  for (const q of c.squads) if (q.men > 0) { 総 += q.men; if (q.type === "kiba") 馬 += q.men; }
  return 総 > 0 ? 馬 / 総 : 0;
}
export function 突撃の足(c, terr) {
  if (!(c.chargeT > 0)) return 1;
  if (terr && terr.charge === false) return 1;
  let 峰 = 1.35 + 0.35 * 騎馬の割(c);
  if (terr && terr.label === "丘") 峰 = 1 + (峰 - 1) * 0.9;
  const 経過 = c.突撃経過 || 0;
  let f = 峰;
  if (経過 < 駆け出しの秒) f = 1 + (峰 - 1) * (経過 / 駆け出しの秒);
  if (c.chargeT < 息切れの秒) f = Math.min(f, 息切れの足 + (峰 - 息切れの足) * (c.chargeT / 息切れの秒));
  return f;
}

// 押し合う力。兵の数が第一、士気と勢いがそれに乗る。
export const 押し力 = (c) => Math.max(1, corpsMen(c)) * (0.5 + c.morale / 200)
  * (c.chargeT > 0 ? 1.25 : 1) * (c.order === "守備" ? 1.12 : 1) * (1 - c.fatigue / 300);

/* 噛み合いの縛りと突き崩し（GDD 8.3。遊ぶ人の申し出：「自部隊と敵部隊が当たったとき、前進し続けると突き抜けることが
   できてしまいます。突き抜けることができるとすれば、突撃のみ（武勇や統率の差も必要）」）。

   塊と塊が触れたかは、席の差し渡し（触れる隔たり）で測っていた。ところが槍を合わせて前列が押し戻され、組が入り組むと、
   その向きの差し渡しが痩せて「触れていない」と出る（千五百対千五百を正面から当てると、当たって五秒で触れる隔たりが
   十八歩から七歩、〇歩へ落ち、接敵が外れた）。接敵が外れれば足止めが解け、行き先が敵の向こうにある隊（前進・移動）は
   歩き出し、重なりを解く押しに横へ流されながら敵の塊を通り抜けた（二十七秒で中どころが抜け、三十一組のうち二十六組が
   敵の最後尾より向こうへ出た。tests/tsukinuke）。接戦・突撃は行き先が敵の手前なので抜けなかった。

   槍を合わせている組が一つでもあるなら、その相手の隊とは「触れている」。差し渡しがどう出ようと、噛み合いの相手へは
   踏み込まず、横へも回らず（隊の歩み）、懐へも入らず（敵の隊とはすれ違わない）、離れてからも 噛みの粘り秒 は縛りを保つ。

   抜けられるのは突撃だけである。突撃中に噛み合っている相手との勢いの比（押し力に武勇・統率の差を掛けたもの）が
   崩しの敷居 を超えているあいだ 崩し勢 が溜まり、崩しの溜め に届けば相手の陣は割れる（割れ）。割れた相手とは 割れの秒 の
   あいだ足止めも押し戻しも掛からず、突き抜ける。勢いが敷居に届かぬ突撃は、これまでどおり押し合いに留まる。
   千五百対千五百で将の器量が同じなら勢いは一.一二（突撃の一.二五を守備の一.一二で割る）で敷居に届かない。武勇で
   二十五、統率で十五勝れば一.三七となり、九秒ほどで割る。三千対八百なら一秒足らずである。値は仮 */
export const 噛みの粘り秒 = 3;
/* 縛りが掛かる噛み合いの割。生きている組のこれ以上が噛み合っていてはじめて、隊は「塊として当たっている」。
   鶴翼の大軍の端の二組が小勢を噛んだだけでは縛らない（大軍は懐へ寄り続ける。tests/nirami 四） */
export const 噛み止めの割 = 0.2;
export const 線の割 = 0.1;                 // この割より多くの組が噛んでいれば、将は相手の噛んでいる組の線を越えず（下の 接敵）、睨み合いとは数えない（隊の歩み）
export const 将の余白 = 6;                  // 将（隊の中どころ）が、相手の噛んでいる組の線を越えてよい幅（歩）
export const 崩しの敷居 = 1.15;
export const 崩しの溜め = 2.0;
export const 割れの秒 = 8;
export const 割れている = (b, o, c) => !!(o && c && o.割れ && o.割れ.by === c.id && o.割れ.まで > b.t);
export const 突きの勢い = (c, o) => (押し力(c) / Math.max(1e-6, 押し力(o)))
  * (1 + ((c.gen.valor || 60) - (o.gen.valor || 60)) / 150)
  * (1 + ((c.gen.lead || 60) - (o.gen.lead || 60)) / 300);
/* 迫る敵に構える間（歩）。絵の構え（shinga.js の s.構）と同じ六十歩。槍が主の隊は、この内へ入ると足を落として穂先を揃える
   （遊ぶ人の申し出：「正面からであれば槍隊が槍合わせを行い（少し前からその準備をお互いに行い）」）。値は仮 */
export const 構えの間 = 60;
export const 構えの足 = 0.55;
/* 横腹・背を噛まれたことに気づくまでの秒。統率が高いほど早い（九十で二.五秒、七十で三.二秒、四十で四.二秒）。値は仮
   （遊ぶ人の申し出：「側面等であれば気づくのが遅れるとしても、そっちに向けて攻撃を行う」） */
export const 横撃の気づき秒 = (c) => clamp(5.5 - ((c.gen && c.gen.lead) || 60) / 30, 2.0, 4.5);
export const 横撃に気づいた = (b, c, f) => !!(f && c.横撃刻 && c.横撃刻[f.id] && b.t - c.横撃刻[f.id].始 >= 横撃の気づき秒(c));

// 塊として押し合う相手か（崩れた隊・退く隊・伏兵は数に入れない）
export const 塊として立つ = (c) => !c.routed && !c.withdraw && !c.detach && !c.destroyed
  && !(c.ambush && !c.revealed) && c.squads.some((q) => q.men > 0);

/* 放った跡（GDD 8.11）。

   弓と鉄砲が放ったことを、盤の上で見えるようにする。これまでは矢が一瞬の
   細線、鉄砲が小さな火と薄い煙だけで、遊ぶ側からは「撃っているように見えない」
   という申し出であった。放った跡は三つに分けて置く。

     矢　　束になって飛び、弧を描いて落ちる（arrow）
     火　　筒先の閃きと弾道（shot）。一瞬で消える
     煙　　筒先の白煙（煙）。長く残り、風下へ流れて薄れる

   煙は数が要る――一斉射の白い帯は、一つ二つの丸では出ない。矢と火とは別の
   枠で数えて、互いに押し出さぬようにする。

   射手 … 放った組（矢倉の射撃のように組が無ければ null）。的 … 狙った敵の組。
   絵は、この組の兵の立ち所から矢を放ち、的の組の兵の立ち所へ落とす（draw.js）。
   盤の組の居所と、絵の兵の立ち所は少しずれる（兵は組を歩いて追う）ので、居所だけで
   描くと、矢が射手のいない所から飛んで見えた。どちらも数に出ない印（列挙しない）で
   付けるので、記録にも、盤の写し（tests/shinga 三）にも現れない。 */
const 射の印 = (f, 射手, 的) => {
  if (射手) Object.defineProperty(f, "射手", { value: 射手 });
  if (的) Object.defineProperty(f, "的", { value: 的 });
  return f;
};
export function 放った跡(b, 型, x, y, x2, y2, 射手 = null, 的 = null) {
  if (!b || !b.fx) return;
  const 乱 = (x * 0.37 + y * 0.71 + b.t * 1.3) % 1;
  if (型 === "teppo") {
    if (b.fx.length < 180) {
      b.fx.push(射の印({ k: "shot", x, y, x2, y2, t: 0, life: 0.22, 乱 }, 射手, 的));
    }
    /* 煙は別枠。帯になってこそ一斉射に見えるので、多めに許す。 */
    const 煙数 = b.fx.reduce((n, f) => n + (f.k === "煙" ? 1 : 0), 0);
    if (煙数 < 150) {
      const d = Math.hypot(x2 - x, y2 - y) || 1;
      const ux = (x2 - x) / d, uy = (y2 - y) / d;
      const px = -uy, py = ux;                        // 横へ広げる向き
      /* 煙は筒先に立つ。組の中どころではなく、前列の鼻先へ置く。
         横にも散らして、一組の斉射が帯に見えるようにする。 */
      for (let k = 0; k < 3; k++) {
        const 乱k = ((乱 * (17 + k * 11)) % 1);
        const 前 = 5.5 + k * 2.0 + 乱k * 1.6;
        const 横 = (k - 1) * 3.6 + (乱k - 0.5) * 3.0;
        b.fx.push(射の印({ k: "煙", x: x + ux * 前 + px * 横, y: y + uy * 前 + py * 横,
          vx: ux * 2.0 + (乱k - 0.5) * 2.2,
          vy: uy * 2.0 + ((乱k * 7) % 1 - 0.5) * 1.8,
          r0: 1.5 + 乱k * 1.2, t: 0, life: 1.8 + 乱k * 1.0, 乱: 乱k }, 射手, null));
      }
    }
  } else if (b.fx.length < 180) {
    b.fx.push(射の印({ k: "arrow", x, y, x2, y2, t: 0, life: 0.8, 乱 }, 射手, 的));
  }
}

/* ============================================ 数日がかりの城攻め（GDD 9.3）

   城攻めは一日では終わらない。日が暮れれば両軍とも兵を引き、夜を明かして、
   翌朝また攻める。一度の城攻め（地図の一月の強攻）は三日までとする。

   夜ごとに、寄せ手は「翌日の強攻」か「兵糧攻めに移る」かを選ぶ（遊ぶ側の申し出は
   「１日の終わりまで勝負がつかない場合は、兵糧攻めに移るか、２日目の強行に移るか
   選べるようにする」であった）。兵糧攻めに移れば合戦を閉じ、地図の側でその月の
   兵糧攻めを当てて結果を報せる（MapScreen 城攻めの後始末）。三日目が暮れても落ち
   なければ、選ぶまでもなく兵糧攻めに移る。

   夜のうちに起きること。
     ・両軍とも士気が戻り（八十へ向けて半ば）、疲れが抜け（七割）、乱れた隊列は整う。
       崩れて逃げた隊も夜のうちに立て直す（盤を去った隊は戻らない）
     ・寄せ手は、はじめの陣（一日目に寄せ始めた所）へ戻り、翌朝そこから寄せ直す。
       寄せる道のりのぶん、翌日も一日目と同じ長さがある
     ・城方は持ち場の門へ戻り、破れていない門を一割ほど、櫓を一分ほど繕う。破れた門は
       破れたまま、兵の数も前の日のまま。遊ぶ側の城方は、朝の布陣で構えを直せる
       （一つの門に兵を集める、城の外に出て野で戦う。BattleScreen 朝の布陣）
     ・兵糧を一日ぶん食う（地図の月の扶持の三十分の一。b.兵糧）
   采配の寄せ手は、兵が初めの三割五分を切るか、士気が三十を切るか、兵糧が一日に
   満たなければ兵糧攻めに移る（寄せ手の夜の思案）。 */
export const 城攻めの日数 = 3;
/* 門を破る速さの倍（城攻めの四つの直し。上の 城の射の倍 を見よ）。門の硬さは「三倍で六割」の折に
   二倍にしてあった（castleMap.js）。矢玉を抑えたので、押す速さもそれに見合うだけ上げる */
export const 門を破る倍 = 2;
/* 門の順を待つ隊が浴びる矢玉の割（竹束と仕寄りの陰に控える）。門に取り付けるのは一隊だけなので、
   残りの隊は堀の外に列を作って待つ。これまでは列ごと矢倉と狭間に射られ、取り付く前に崩れる隊が
   出ていた */
export const 控えの陰 = 0.35;
export const 刻の名 = ["卯", "辰", "巳", "午", "未", "申", "酉"];
export const 日の名 = (n) => `${["一", "二", "三", "四", "五", "六", "七"][Math.max(1, n) - 1] || n}日目`;
/* 今の刻（卯の刻＝六時に夜が明け、酉の刻＝十八時に日が暮れる） */
export function 今の刻(b) {
  const 始 = b.日の始め || 0, 長 = Math.max(1, (b.dusk || 1) - 始);
  const 時 = 6 + 12 * clamp((b.t - 始) / 長, 0, 1);
  return 刻の名[clamp(Math.floor((時 - 5) / 2), 0, 6)];
}
/* 兵糧の残りの日数（側は "寄せ手" か "城方"） */
export function 兵糧の日(b, 側) {
  const f = b.兵糧 && b.兵糧[側];
  if (!f) return null;
  return Math.max(0, Math.floor((f.石 - f.食った) / Math.max(1, f.日に)));
}
/* 盤の上の兵の比（寄せ手÷城方）。崩れている隊は半ばに数える（合戦の終わりの判じの 手勢の勘定 と同じ）。
   城方には盤に現れた後詰も入る。去就の定まらぬ隊は数えない */
export function 盤の比(b, 崩れを半ば = true) {
  let 寄 = 0, 受 = 0;
  for (const c of b.corps) {
    if (c.dead || c.destroyed || c.潰 || c.withdraw || c.日和見) continue;
    const n = corpsMen(c) * (崩れを半ば && c.routed ? 0.5 : 1);
    if (c.side === b.attacker) 寄 += n; else 受 += n;
  }
  return 寄 / Math.max(1, 受);
}
/* 城攻めを通しての寄せ手の損の割（初めの兵から、いまの盤の兵がどれだけ減ったか。盤に現れた後詰も初めに入る） */
export function 通しの損(b) {
  const 初 = (b.initial && b.initial[b.attacker]) || 0;
  if (!(初 > 0)) return 0;
  const 今 = b.corps.reduce((a, c) => (c.side !== b.attacker || c.dead || c.destroyed || c.潰 || c.withdraw) ? a : a + corpsMen(c), 0);
  return Math.max(0, 1 - 今 / 初);
}
/* 寄せ手の夜の思案。盤の上の兵の比（上の 盤の比）で決める。
     三倍あれば … 翌日も攻める（城方はもう支えきれない）
     二倍に届かねば … 兵糧攻めに移る
     その間 … この日に門を一つでも破っていれば翌日も攻め、破れていなければ兵糧攻めに移る
   士気が三十を切るか、兵糧が一日に満たなければ、比にかかわらず兵糧攻めに移る。城攻めを通して兵の
   半ばを失ったときも、四倍に届かなければ兵糧攻めに移る（出城のある城で、比では勝ちながら三日攻め
   続け、寄せ手が七割を失って落とせなかった）。
   はじめは寄せ手の損（初めの六割を切れば退く）で決めていたが、測ると、三倍で寄せた城の多くで
   城方は兵の七割から九割五分を失っていたのに、寄せ手は己の損だけを見て退き、城は「保った」
   ことになっていた（千鳥城は城方二百四十四人、寄せ手六千余で退いた）。退くか攻めるかは、
   己の損ではなく彼我の比で決める。 */
export function 寄せ手の夜の思案(b) {
  const 寄 = b.corps.filter((c) => c.side === b.attacker && !c.dead && !c.destroyed && !c.withdraw);
  const 気 = 寄.length ? 寄.reduce((a, c) => a + c.morale, 0) / 寄.length : 0;
  const 糧 = 兵糧の日(b, "寄せ手");
  if (気 < 30 || (糧 != null && 糧 < 1)) return "退く";
  const 比 = 盤の比(b, false);
  if (通しの損(b) >= 通しの引き際 && 比 < 4) return "退く";       // 軍の半ばを失った（下の 日の引き際の四）
  if (比 >= 3) return "続ける";
  if (比 < 2) return "退く";
  const 今日破った = MAP ? MAP.gates.filter((g) => g.broken).length - ((b.日の構え && b.日の構え.破) || 0) : 0;
  return 今日破った > 0 ? "続ける" : "退く";
}
/* ------------------------------------------------ 日の引き際（GDD 9.3 数日がかり）

   遊ぶ側の申し出は「1は尼子の吉田郡山攻めの失敗や大内の月山富田攻めをモチーフにしています。
   ただ、8割は大きすぎるので、史実に従ったかたちに修正してください」であった。
   測ると、強攻に敗れた寄せ手は一日目のうちに初めの兵の八割を失い、総崩れになっていた
   （清洲城・一.七四倍。寄せ手八千のうち六千四百）。城から射られて兵が減っても士気は九十から
   百のまま戻り続け、どの隊も兵の八割を失って崩れるまで門へ寄せていた。

   参照した史料の記述（いずれも原典は読めておらず、解説・報告書・事典の記述による）。
     ・上田合戦（天正十三年）… 徳川勢は七千余とされる。討たれた者は、真田信幸の書状に千三百余と
       あり、『三河物語』では三百ほどとする解説もある（当事者の数字で、割り引いて読む）
     ・吉田郡山城（天文九年から十年）… 『毛利元就郡山籠城日記』の記す尼子方の討死は、一つの
       戦で数十から二百余とされる。天文十年一月十三日、毛利勢と大内方の陶勢が尼子の陣を攻め、
       尼子久幸が討死し、その夜に尼子勢は退いた（島根県古代文化センターの報告）
     ・月山富田城（天文十二年）… 大内勢は国衆の寝返りののち五月に退き、退き口で大内晴持・
       小早川正平らを失った（島根県の資料・解説記事）
   一度の強攻で寄せ手の八割が討たれる、という形は、これらのどれにも当たらない
   寄せ手の大将は、攻めが進まぬまま兵が減れば、引き鉦を打ってその日の攻めをやめ、陣へ退く。
   采配の寄せ手（他家と、遊ぶ側が委ねた寄せ手）は、次のどれかで引き鉦を打つ。
     一、この日に寄せた兵の二割を失い、攻めが進んでいない（この九十秒に門を破らず、この
         六十秒に門を削れてもいない）。ただし盤の兵がまだ城方の三倍あれば押し続ける。
         この日にまだどの門にも取り付いていなければ、寄せている最中とみて引かない
     二、この日に寄せた兵の三割を失い、盤の比が朝より下がっている（城方より速く減っている）、
         あるいは三倍に満たない
     三、寄せ手の兵の半ばが崩れている（総崩れになる前に引く）。三倍あれば引かない
     四、城攻めを通して、初めの兵の半ばを失った。四倍あれば押し続ける
     五、この日に寄せた兵の四割を失った（比にかかわらず）
   本丸の門が破れていれば引かない（あと一押しで城が落ちる）。
   比を見ずに己の損だけで引いていたころは、三倍で寄せて城方を九割まで減らしながら引き、
   翌日も同じ損を重ねていた（上の 寄せ手の夜の思案）。手ずから率いる遊ぶ側は、
   一括命令の「引き鉦」で同じことができる（BattleScreen）。
   引き鉦のあとは日暮れと同じく夜の段へ移り、夜のうちに翌日も攻めるかを決める
   （上の 寄せ手の夜の思案）。城方は追い討ちをかけない――寄せ手は備えを崩さずに退く。 */
export const 日の引き際の損 = 0.20;            // 一の割（攻めが進んでいないとき）
export const 日の引き際の大損 = 0.30;          // 二の割
export const 日の引き際の限り = 0.40;          // 五の割（この日の損の限り）
export const 通しの引き際 = 0.5;               // 四の割（城攻めを通しての損）
const 攻めの進みの刻 = 90;
/* 攻めが進んでいるか。この九十秒に門を破ったか、この六十秒に、まだ破れていない門のどれかを
   その門の固さの八分より多く削ったか（寄せ手が門に取り付いて押している）。
   十秒ごとに、破れていない門の傷みを控えておく（下の 門の傷みを控える） */
function 攻めが進んでいるか(b) {
  /* まだどの門にも取り付いていなければ、寄せている最中である（城攻めの四つの直し）。もとは
     門を削れていなければ「進んでいない」と数えたので、寄せる道のりで矢玉に二割を失うと、
     門に着く前に引き鉦を打っていた */
  if (b.日の構え && !b.日の構え.取り付いた) return true;
  if (b.t - (b.門の破れた刻 == null ? -Infinity : b.門の破れた刻) < 攻めの進みの刻) return true;
  const 控 = b.門の傷み || [];
  const 前 = 控.find((x) => b.t - x.t <= 60);
  const 今 = 控[控.length - 1];
  if (!前 || !今 || 前 === 今) return false;
  const 割 = 0.08;
  for (const [鍵, hp] of Object.entries(前.hp)) {
    const g = MAP.gates.find((x) => x.key === 鍵) || (MAP.出城 && MAP.出城.gates.find((x) => x.key === 鍵));
    if (!g || g.broken || !(g.max > 0)) continue;
    if (hp - (今.hp[鍵] == null ? g.hp : 今.hp[鍵]) >= g.max * 割) return true;
  }
  return false;
}
function 門の傷みを控える(b) {
  if (!MAP) return;
  const 控 = b.門の傷み || (b.門の傷み = []);
  if (控.length && b.t - 控[控.length - 1].t < 10) return;
  const hp = {};
  for (const g of [...MAP.gates, ...(MAP.出城 ? MAP.出城.gates : [])]) if (!g.broken) hp[g.key] = g.hp;
  控.push({ t: b.t, hp });
  while (控.length > 8) 控.shift();
}
/* 攻め口を選ぶ（城攻めの四つの直し）。采配の寄せ手と「門を破る」を命じた隊が、次に向かう門。
   もとはいちばん近い門（castleMap.js nearestOpenGate）で、南から寄せる七隊がみな大手門ひとつに
   並び、門に取り付けるのは一隊だけなので、残りは列ごと射られていた。選び方は castleMap.js
   攻め口を割り振る に移した（采配 ai.js も画面の「全軍門を破る」も同じ選び方を使う）。ここからも
   出しておく（試験 semeguchi はここから取る） */
export { 攻め口を選ぶ } from "./castleMap.js";
/* いまの攻め口を保つか。破れておらず、なお攻められる門で、いま攻められる輪の門なら保つ。
   外の輪のどこかが破れて内の輪へ進めるようになったら、外に残る門の先手（取り付いて破っている隊か、
   向かっている隊のうちいちばん近い一隊。castleMap.js 攻め口の先手）はそのまま攻め切り、列に控えている
   隊と二番手から後ろの隊は、内の輪の門から選び直す（castleMap.js 攻め口を割り振る）。みな外の門の列に
   控えたままでは、破れた口から内へ攻め入る手が細り、内の輪の門に寄せる隊が減って城が落ちにくくなった
   （稲葉山で測った）。
   もとは取り付いた隊だけを残し、道中の隊はみな内へ引いていた。裏の搦手門へ回る隊は着く前に表の門が
   破れて引き返し、搦手門は落城まで誰も攻めなかった。遊ぶ側の申し出は「武将数に問題がなければ各攻め口
   全部を攻めるようにしたいです」であった。隊の数が攻められる門の数に足りなければ（足りる が偽）、
   これまでどおり道中の先手も内の輪へ向かう。
   遊ぶ側が手ずから「門を破る」を命じた隊（委任していない隊）は、その門が破れるまで向かい続ける */
function 攻め口を保つ(c, cur, 内, 先, 足りる) {
  if (!cur || cur.broken || cur.出城 || !gateReachable(MAP, cur)) return false;
  if (cur.layer >= 内) return true;
  if (c.side === "P" && !c.auto) return true;
  return cur.slot === c.id || (足りる && 先.get(cur) === c && 攻め口にできるか(MAP, c, cur, 内));
}
/* この日の寄せ手と城方の兵を控える（朝、寄せ始める刻に） */
function 日の構えを控える(b) {
  for (const c of b.corps) c.朝の兵 = (c.dead || c.destroyed || c.潰 || c.withdraw) ? 0 : corpsMen(c);
  b.日の構え = { t: b.t, 日: b.日 || 1, 破: MAP ? MAP.gates.filter((g) => g.broken).length : 0, 比: 盤の比(b) };
  b.門の破れた刻 = -Infinity;
  b.門の傷み = [];
}
/* この日の寄せ手の損の割（朝にいた隊のうち、討たれた兵の割。後から来た隊は数えない） */
export function この日の損(b) {
  let 朝 = 0, 今 = 0;
  for (const c of b.corps) {
    if (c.side !== b.attacker || !c.朝の兵) continue;
    朝 += c.朝の兵;
    今 += Math.min(c.朝の兵, corpsMen(c));
  }
  return 朝 > 0 ? 1 - 今 / 朝 : 0;
}
export function 日の引き際(b) {
  if (!MAP || !b.日の構え || b.phase !== "fight") return null;
  門の傷みを控える(b);
  if (本丸が開いたか(MAP)) return null;
  const 損 = この日の損(b);
  const 進み = 攻めが進んでいるか(b);
  const 大損 = 日の引き際の大損, 小損 = 日の引き際の損;
  const 比 = 盤の比(b);
  const 押せる = 3, 大いに押せる = 4;              // 盤の兵が城方の三倍・四倍あれば押し続ける
  /* 城攻めの四つの直し。二の割は、盤の比が朝より下がっていれば（城方より速く減っていれば）引く。
     もとは「四倍あれば押し続ける」で、城方も減っていくと比が四倍を割らず、寄せ手が一日で七割を
     失うまで押していた（清洲城・三倍）。四倍の留めの代わりに、この日の損の限り（四割）を置く */
  const 朝の比 = (b.日の構え && b.日の構え.比) || 比;
  if (損 >= 日の引き際の限り) return `この日の攻めで兵の${Math.round(損 * 10)}割を失い`;
  if (損 >= 大損 && 比 < Math.max(押せる, 朝の比)) return `この日の攻めで兵の${Math.round(損 * 10)}割を失い`;
  if (損 >= 小損 && !進み && 比 < 押せる) return `攻めあぐねて兵の${Math.round(損 * 10)}割を失い`;
  const 寄 = b.corps.filter((c) => c.side === b.attacker && !c.dead && !c.destroyed && !c.潰 && !c.withdraw && !c.日和見);
  const 兵 = 寄.reduce((a, c) => a + corpsMen(c), 0);
  const 崩 = 寄.filter((c) => c.routed).reduce((a, c) => a + corpsMen(c), 0);
  if (兵 > 0 && 崩 >= 兵 * 0.5 && 比 < 押せる) return "隊の半ばが崩れ";
  if (通しの損(b) >= 通しの引き際 && 比 < 大いに押せる) return "城攻めを通して兵の半ばを失い";
  return null;
}
/* 引き鉦を打つ。寄せ手はこの日の攻めをやめ、夜の段へ移る（日数が尽きていれば兵糧攻めに移る）。
   訳 … 報せに添える訳（「門を破れぬまま兵の二割を失い」など）。遊ぶ側が打てば訳は無い */
export function 引き鉦を打つ(b, 訳 = "") {
  if (!MAP || b.phase !== "fight") return false;
  const 損 = Math.round(b.corps.filter((c) => c.side === b.attacker && c.朝の兵)
    .reduce((a, c) => a + Math.max(0, c.朝の兵 - corpsMen(c)), 0));
  for (const c of b.corps) { c.chasing = false; c.sallied = false; }
  const 名 = b.attacker === "P" ? "味方" : "寄せ手";
  const 文 = `${名}は${訳 ? 訳 + "、" : ""}引き鉦を打って陣へ退いた（この日の寄せ手の損 ${fmt(損)}人）。`;
  notify(b, 文, b.attacker === "P" ? "bad" : "good");
  if (b.日数 && (b.日 || 1) < b.日数) {
    b.phase = "night"; b.夜 = { 日: b.日 || 1, 引き鉦: true };
    return true;
  }
  b.phase = "over"; b.orderly = true;
  b.result = b.attacker === "P" ? "E" : "P";
  if (b.日数) {
    b.兵糧攻めへ = true;
    b.log.push({ t: b.t, text: "強攻で城は落ちず、寄せ手は兵糧攻めに移った。" });
  } else b.log.push({ t: b.t, text: "城は落ちず、寄せ手は囲みへ戻った。" });
  return true;
}
/* 兵糧攻めに移る。強攻はここで終わり、城は落ちなかった（城方の勝ち）。地図の側
   （MapScreen 城攻めの後始末）が b.兵糧攻めへ を見て、その月の兵糧攻めを当てる */
export function 兵糧攻めに移る(b) {
  if (b.phase !== "night") return;
  b.phase = "over"; b.orderly = true;
  b.result = b.attacker === "P" ? "E" : "P";
  b.夜 = null; b.兵糧攻めへ = true;
  b.log.push({ t: b.t, text: "寄せ手は夜のうちに強攻の陣を払い、兵糧攻めに移った。城は落ちなかった。" });
}
export const 陣を払う = 兵糧攻めに移る;      // もとの名（試験と古い呼び方のため）
/* ------------------------------------------------ 囲みの輪（GDD 9.4）

   遊ぶ側の申し出は「イ（後詰）とハ（囲みの輪）は入れたい」であった。囲師必闕――
   城を囲むなら一方を空けておけ、と孫子は言う。四方を塞がれた城兵は逃げ場がなく、
   死兵となって最後まで戦う。一方が空いていれば、気の尽きた者はそこから落ち延び、
   城は早く落ちる（ただし将は逃れる）。

     測り方 … 城の芯から見て北・東・南・西の四方に、寄せ手の隊（二百人より多い）が
              いるかどうか。広い盤では城山の半径の一.三五倍の内だけを数える
     四方   … 城が傾けば（城の傾き三割より上）城兵は死兵となる。士気は三十より下がらず、
              兵が尽きかけるまで崩れず、斬り合いの力が一割増す
     一方でも空けば … 崩れて士気が二十五を切った城兵は、空いた方へ落ち延びる
              （十秒ほど走ったのち盤を去る。戦のあとで将は同じ家の城へ移る） */
export const 囲みの方ら = [["北", -Math.PI / 2], ["東", 0], ["南", Math.PI / 2], ["西", Math.PI]];
export function 囲みを測る(b, atkC) {
  const m = MAP, R = m.域 ? m.域.r * 1.35 : Infinity;
  const 押さえ = new Set();
  for (const c of atkC) {
    if (corpsMen(c) < 200) continue;
    const x = c.mx == null ? c.x : c.mx, y = c.my == null ? c.y : c.my;
    if (Math.hypot(x - m.cx, y - m.cy) > R) continue;
    const a = Math.atan2(y - m.cy, x - m.cx);
    for (const [名, 角] of 囲みの方ら) {
      if (Math.abs(((a - 角 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) <= Math.PI / 4) 押さえ.add(名);
    }
  }
  const 空き = 囲みの方ら.map(([名]) => 名).filter((n) => !押さえ.has(n));
  return { 数: 4 - 空き.length, 空き, 刻: b.t + 2 };
}

/* ------------------------------------------------ 盤に現れる後詰（GDD 9.2 / 9.4）

   城を救いに向かっている軍のうち、ひと月の道のりの内にいる者は、城攻めのさなかに
   来た方の盤の端から現れる（選び方と着く刻は core/gotsume.js、隊立ては ui/MapScreen.jsx
   城攻めを始める）。b.後詰 に { 日, 刻（日のうちの割）, 角, 方, 側, corps } を控えておく。
   刻は城に着く刻である。広い盤は大きく、端から城山の際まで歩けば寄せ手が野を渡るのと
   同じだけかかる（日没の刻の決め方と同じ尺で見積もる）。端にはそのぶん早く現れる。
   着く日の朝より前には現れない。夜のあいだも入れない（夜が明けてから現れる）。

   後詰が現れたら、
     城方の士気 … 八上がる（後詰の旗が見えた）
     寄せ手の士気 … 五下がる（背を衝かれる）
   後詰が城に迫ったら（城山の際の一.四倍の内に入るか、寄せ手と槍を合わせたら）、城方は
   呼応する。六十秒のあいだ（後詰が寄せ手と槍を合わせているあいだは延びる）、采配の城方は
   門から三百歩の内の寄せ手へ門を開いて打って出る（ai.js 呼応の的）。
   現れた刻に呼応させると、後詰がまだ盤の端にいるうちに城方だけが打って出て、寄せ手の
   只中で孤立する
   後詰の隊は城の守りの決まり（持ち場・死兵・落ち延び・内の門へ退く）に乗らず、野戦の
   隊として寄せ手に当たる。崩れれば来た方の盤の端へ退く（corps.js 退き先）。 */
/* 盤の端から城山の際まで歩く刻（秒）。日没の刻の決め方（寄せ手が南の端から寄せる道のり）と同じ尺 */
export function 後詰の道の刻(m, 角) {
  const 道 = Math.max(0, 盤の端まで(m, 角) - (m.域 ? m.域.r : 0));
  return 道 / (34 * fieldScale()) * 2.2;
}

export function 後詰を入れる(b) {
  if (!MAP || !b.後詰 || !b.後詰.length) return;
  const 始 = b.日の始め || 0, 長 = Math.max(1, (b.dusk || 1) - 始);
  const 割 = (b.t - 始) / 長, 日 = b.日 || 1;
  for (const r of b.後詰) {
    if (r.入った) { 後詰に呼応する(b, r); continue; }
    const 出る割 = r.刻 - 後詰の道の刻(MAP, r.角) / 長;    // 城に着く刻から、道のりのぶん早く現れる
    if (日 < r.日 || (日 === r.日 && 割 < 出る割)) continue;
    r.入った = true; r.入った刻 = b.t; r.入った日 = 日;
    const 敵ら = b.corps.filter((o) => !o.dead && !o.destroyed && o.side !== r.側);
    let 兵 = 0;
    r.corps.forEach((c, i) => {
      const p = 後詰の口(MAP, r.角, i, r.corps.length, 敵ら);
      後詰を据える(c, p);
      c.後詰.口 = { x: p.x, y: p.y };
      c.lastSeen = { x: c.x, y: c.y, t: b.t };
      b.corps.push(c);
      兵 += corpsMen(c);
    });
    b.initial = b.initial || {};
    b.initial[r.側] = (b.initial[r.側] || 0) + 兵;
    for (const c of b.corps) {
      if (c.dead || c.destroyed || c.後詰) continue;
      if (c.side === r.側) c.morale = Math.min(100, c.morale + 8);
      else c.morale = Math.max(0, c.morale - 5);
    }
    notify(b, `後詰が来た。${r.家}の${r.将}が${r.方}から現れた（${fmt(兵)}人）。`, r.側 === "P" ? "good" : "bad");   // 報せは戦の記にも残る
  }
}
/* 後詰が城に迫ったら、城方は呼応して打って出る構えを取る（上の 後詰を入れる）。一度きり。
   実際に門を開くかは隊ごとに采配が決め（ai.js 呼応の的）、出た隊はその旨を記に残す。
   報せは「構え」までにとどめる――手近に当たれる寄せ手がいなければ、誰も出ないことがある */
function 後詰に呼応する(b, r) {
  if (r.呼応した) {
    /* 後詰が寄せ手と槍を合わせているあいだは、呼応の刻を延ばす。迫った刻から六十秒で切ると、
       後詰が城山の際を回って寄せ手に当たるころには呼応が尽きていた（吉田郡山城で、迫って
       九十六秒後に槍を合わせた） */
    if (b.呼応 && b.呼応.側 === r.側
      && r.corps.some((c) => !c.dead && !c.destroyed && !c.routed && c.squads.some((q) => q.engaged))) {
      b.呼応.まで = Math.max(b.呼応.まで, b.t + 15);
    }
    return;
  }
  const R = MAP.域 ? MAP.域.r * 1.4 : Infinity;
  const 迫った = r.corps.some((c) => !c.dead && !c.destroyed && !c.routed
    && (Math.hypot(c.x - MAP.cx, c.y - MAP.cy) < R || c.squads.some((q) => q.engaged)));
  if (!迫った) return;
  r.呼応した = true;
  b.呼応 = { まで: b.t + 60, 側: r.側 };
  notify(b, `${r.家}の後詰が城に迫った。城方は呼応して打って出る構えを取る。`, r.側 === "P" ? "good" : "bad");
}

export function 夜を明かす(b) {
  if (b.phase !== "night" || !MAP) return;
  const m = MAP, o = m.layers[0];
  if (b.兵糧) for (const 側 of ["寄せ手", "城方"]) if (b.兵糧[側]) b.兵糧[側].食った += b.兵糧[側].日に;
  /* 塀の外から、外郭の塀までの隔たり（外が正） */
  const 塀まで = (x, y) => {
    const dx = Math.abs(x - m.cx - (o.ox || 0)) - o.hw, dy = Math.abs(y - m.cy - (o.oy || 0)) - o.hh;
    return Math.max(dx, dy);
  };
  /* 保っている出城の塀までの隔たり（外が正）。出城の矢倉と狭間も、夜は寄せ手を退かせる */
  const 出 = 出城が保つ(m) ? m.出城 : null;
  const 出城まで = (x, y) => (出
    ? Math.max(Math.abs(x - m.cx - 出.ox) - 出.hw, Math.abs(y - m.cy - 出.oy) - 出.hh) : Infinity);
  const 引く間 = 190 * fieldScale() + 160;              // 弓の届き（百九十歩×尺）の外
  b.夜の割り = 0;
  for (const c of b.corps) {
    if (c.dead || c.destroyed || c.withdraw || c.潰) continue;
    c.x = clamp(c.x, 60, FIELD.w - 60); c.y = clamp(c.y, 60, FIELD.h - 60);   // 逃げて盤の縁を越えかけた隊も、盤の内で夜を明かす
    if (c.morale < 80) c.morale += (80 - c.morale) * 0.5;
    c.fatigue = (c.fatigue || 0) * 0.3;
    c.routed = false; c.chargeT = 0; c.chasing = false; c.sallied = false; c.pinned = false;
    c.order = "待機"; c.wp = null; c.狙い = null; c.接敵 = null;
    c.噛む敵 = null; c.噛み止め = false; c.割れ = null; c.崩し勢 = 0; c.横撃刻 = null; c.横撃元 = null; c.突き抜け先 = null;
    for (const q of c.squads || []) { q.engaged = false; q.target = null; q.foe = null; q.cohesion = Math.max(q.cohesion || 0, 72); }
    if (c.side === b.attacker && c.初陣) {
      /* はじめの陣へ戻る。翌朝はそこから寄せ直す（破った門の内に入った隊も引く） */
      c.x = c.初陣.x; c.y = c.初陣.y; c.facing = c.初陣.f; c.陣向き = c.初陣.f;
      c.gate = null; c.出城攻め = false; c.本丸攻め = false; c.gate待ち = 0; c.stuck = 0; c.lastD = null;
    } else if (c.side === b.attacker) {
      /* はじめの陣を控えていない盤（古い記録・試験）では、これまでどおり、
         城の中ほどから外へ、塀から引く間の所まで退く（通れぬなら少しずつ外へ）。
         出城が保っていれば、出城の塀からも引く間だけ離れる（城から遠ざかる向きへ） */
      const 離れ = (x, y) => Math.min(塀まで(x, y), 出城まで(x, y));
      const d = 離れ(c.x, c.y);
      if (d > 0 && d < 引く間) {
        const ax = c.x - m.cx, ay = c.y - m.cy, al = Math.hypot(ax, ay) || 1;
        for (let 足 = 引く間 - d; 足 < 引く間 * (出 ? 4 : 3); 足 += 40) {
          const nx = c.x + (ax / al) * 足, ny = c.y + (ay / al) * 足;
          if (nx > 40 && ny > 40 && nx < FIELD.w - 40 && ny < FIELD.h - 40 && passable(nx, ny) && terrainAt(nx, ny) !== "deep"
            && (!出 || 離れ(nx, ny) >= 引く間 - 1)) {
            c.x = nx; c.y = ny; break;
          }
        }
      }
      c.gate = null; c.出城攻め = false;
    } else if (c.前構え) {
      /* 城の前に構えた後詰（ai.js 前に構える）は、夜のうちに持ち場へ戻って構え直す */
      c.x = c.前構え.x; c.y = c.前構え.y;
      c.facing = Math.atan2(c.y - m.cy, c.x - m.cx); c.陣向き = c.facing;
    } else if ((c.side !== "P" || c.auto) && !c.後詰 && !(c.holdGate && c.holdGate.出城 && 出)
      && (!c.holdGate || c.holdGate.broken || m.gates.some((x) => !x.出城 && x.layer === c.holdGate.layer && x.broken))) {
      /* 采配の城方は、夜のうちに受け持ちを組み直す（GDD 9.3 数日がかり）。破れた門や、破れた輪の門を
         受け持っていた隊は、寄せ手が次に寄せる輪（まだ破れていない、いちばん外の輪）の門に就く。
         破れ口に向いた門から順に、二隊ずつ割り振る（遊ぶ側の申し出「残った城門の一つに兵を
         集中する」の采配の形）。夜のうちに移るので、朝には持ち場に立っている */
      const 残り = m.gates.filter((x) => !x.broken && !x.出城 && !m.gates.some((y) => !y.出城 && y.layer === x.layer && y.broken));
      if (残り.length) {
        const 輪 = Math.min(...残り.map((x) => x.layer));
        const 破れ口 = m.gates.filter((x) => x.broken && !x.出城).map((x) => gatePos(m, 門の輪(m, x), x));
        const 口まで = (x) => { const p = gatePos(m, 門の輪(m, x), x); return 破れ口.length ? Math.min(...破れ口.map((q) => Math.hypot(q.x - p.x, q.y - p.y))) : 0; };
        const 門ら = 残り.filter((x) => x.layer === 輪).sort((x, y) => 口まで(x) - 口まで(y));
        b.夜の割り = (b.夜の割り || 0) + 1;
        const 次 = 門ら[Math.floor((b.夜の割り - 1) / 2) % 門ら.length];
        const l = 門の輪(m, 次), a = axisOf(l, 次);
        const p = fromUV(m, a, 次.off, a.half - 14);
        c.holdGate = 次; c.x = p.x; c.y = p.y; c.持ち場に着いた = true; c.引き取り = null; c.城内道 = null;
      } else {
        c.holdGate = null; c.x = m.cx; c.y = m.cy;                  // 守る門が尽きた。本丸に籠る
      }
    } else if (c.holdGate && !c.holdGate.broken && !(c.holdGate.出城 && !出)) {
      const l = 門の輪(m, c.holdGate), a = axisOf(l, c.holdGate);
      const p = fromUV(m, a, c.holdGate.off, a.half - (c.holdGate.出城 ? 30 : 14));
      c.x = p.x; c.y = p.y; c.持ち場に着いた = true;
      /* 門の外を向けて据える。隊は前の列を芯にして後ろへ伸びるので、内を向けたまま門のすぐ内に
         据えると、隊の体が門の外の枡形へはみ出す（corps.js 塀の手前に据える も参照） */
      const 外 = fromUV(m, a, c.holdGate.off, a.half + 50);
      c.facing = Math.atan2(外.y - p.y, 外.x - p.x); c.陣向き = c.facing;
    }
    c.tx = c.x; c.ty = c.y;
    placeSquads(c, true);
  }
  for (const g of [...m.gates, ...(出 ? 出.gates : [])]) {
    g.slot = null; g.hold = null;
    if (!g.broken) g.hp = Math.min(g.max, g.hp + g.max * 0.1);
  }
  for (const f of m.fac) if (f.hp > 0) f.hp = Math.min(f.max, f.hp + f.max * 0.01 * 5);
  /* 落とされた橋は、寄せ手が夜のうちに仮橋を架け直す（field.js 仮橋を架ける）。
     野の絵は画面が焼き直す（BattleScreen の 夜を明かして焼く） */
  if (仮橋を架ける()) {
    b.野を焼き直す = true;
    b.log.push({ t: b.t, text: "寄せ手は夜のうちに、落ちた橋に仮橋を架けた。" });
  }
  m.nav = null; b.mapDirty = true;
  b.日 = (b.日 || 1) + 1;
  b.日の始め = b.t;
  /* 寄せ手ははじめの陣から寄せ直すので、一日目と同じく寄せる道のりの刻を足す */
  b.dusk = b.t + (b.日の長さ || b.dusk) + (b.初陣を控えた ? (b.寄せの刻 || 0) : 0);
  b.phase = "fight"; b.夜 = null; b.朝 = b.日;
  日の構えを控える(b);
  b.log.push({ t: b.t, text: `${日の名(b.日)}の朝。城方は夜のうちに門を繕った。寄せ手ははじめの陣から寄せ直す。` });
}

/* 報せに出す隊の呼び名。分遣隊（battle/corps.js makeDetachment）は本隊の将を持つので、将の名だけでは
   本隊が崩れたように読める。野戦で三十秒ほどで「〇〇隊が崩れ、退いた」と出たのは、本隊から出た
   百人ほどの分遣隊（騎馬側面攻撃など）であった。分遣隊なら務めの名を添える */
export function 隊の呼び名(c) {
  return c.detach ? `${c.gen.name}隊の${c.task || ""}分遣隊` : `${c.gen.name}隊`;
}
/* 放ちの窓（盤の秒）。放ての下知ののち、この間だけ撃ち控えの手勢が放つ（一つの組は、込め直しの間のうちに二度は放たない）。値は仮 */
export const 放ちの窓 = 0.35;
export function stepBattle(b, dt) {
  if (b.phase !== "fight") return;
  柵を整える(b);                                         // 受け手の軍師の柵（布陣の画面が先に呼んでいれば何もしない。saku.js）
  for (const c of b.corps) if (c.放ち要求) { c.放ち盤 = b.t; c.放ち要求 = false; }   // 放ての下知（上の 放ちの窓）
  /* 城攻めの寄せ手の、はじめの陣（布陣を終えて戦が動き出した所）。翌日の強攻は
     ここから寄せ直す（上の 夜を明かす） */
  if (MAP && b.日数 && !b.初陣を控えた) {
    b.初陣を控えた = true;
    for (const c of b.corps) if (c.side === b.attacker && !c.dead && !c.destroyed) c.初陣 = { x: c.x, y: c.y, f: c.facing };
  }
  if (MAP && !b.日の構え) 日の構えを控える(b);     // この日の寄せ手の兵（日の引き際の損を測る）
  b.t += dt; b.aiClock -= dt;
  for (const c of b.corps) {
    if (!c.pending) continue;
    c.pending.t -= dt;
    if (c.pending.t <= 0) { Object.assign(c, c.pending.patch); c.pending = null; }
  }
  if (b.後詰) 後詰を入れる(b);                // 刻の来た後詰を盤に入れる（上の 後詰を入れる）
  if (b.fx.length) {
    for (const f of b.fx) f.t += dt;
    b.fx = b.fx.filter((f) => f.t < f.life);
  }
  if (b.aiClock <= 0) {
    if (b.采配の前) b.采配の前(b);              // 筋書きの一戦が、采配の前に揃えておく印（長篠の控え。battle/kassen.js 合戦を仕立てる）
    battleAI(b); b.aiClock = 0.6;
  }
  if (MAP) { for (const g of MAP.gates || []) g.開いている = false; if (MAP.出城) for (const g of MAP.出城.gates || []) g.開いている = false; }
  /* 筋書きのある一戦は、分岐と備の差配をここで進める。

     采配（battleAI）のあとに置く。前に置いていたころは、備ごとにまとめて
     当たらせた下知を、その直後に采配が隊ごとの下知で塗り潰していた。 */
  if (b.進行) b.進行(b, dt);
  /* 主人公の手勢（風雲モード・五人長から三百人長）を、上司の隊について動かす（hitori/tezei.js 手勢を親に付ける）。
     盤の視点でも委ねていても、刻みごとに */
  if (b.手勢 && b.手勢を付ける) b.手勢を付ける(b, b.手勢);
  /* 物頭・侍大将の組下の組（hitori/kumishita.js 組の刻み）。預かる隊から出した組を委任に戻せば預かる隊へ帰し、内の組の裏崩れを見る */
  if (b.組下 && b.組を付ける) b.組を付ける(b);
  /* 去就の定まらぬ隊（日和見）は、盤の上にいるが戦には加わらない（GDD 8.9）。

     松尾山の小早川も、南宮山の毛利も、開戦から昼まで一歩も動かなかった。
     旗色が決まるまでは、見えてはいるが撃ちも撃たれもしない。
     生きている隊の数から外すことで、動きも、狙いも、士気も止まる。 */
  const alive = b.corps.filter((c) => !c.dead && !c.destroyed && !c.日和見);

  /* この刻、どの隊・どの組がどの地にかかっているかを、はじめに一度だけ判ずる。
     一点で測るのではなく、踏み場の大半がその地であるときに限る（field.js を参照）。
     以降の足・疲れ・戦う力・視界は、すべてこの判じを使う。 */
  for (const c of alive) {
    for (const q of c.squads) { q.地 = 踏み込んだ地(q.x, q.y); q.高 = 足もとの高さ(q.x, q.y); }
    c.地芯 = 踏み込んだ地(c.x, c.y);
    c.地 = 隊の地(c);
  }
  柵を斬る(b, alive, dt);                                 // 柵の際に取り付いた敵の組が斬り壊す（saku.js）

  /* 隊の張り出しを前・後・右・左の四方で測る（前面までの隔たりに使う）。

     測るのは、いま組が立っている所ではなく、陣形の席（持ち場）である。
     組の居場所で測ると、槍を合わせに前へ出た組がそのまま塊を膨らませ、
     膨らんだぶん押し合いが強まって互いを弾き、弾かれた組がまた追う――
     塊が自分で自分を押し広げる。実測では、ぶつかった直後に隊が九十一歩から
     二百四十八歩まで離れ、以後は槍を合わせぬまま撃ち合うだけになった。

     席は陣形と隊の数で決まり、戦いのあいだも揺れない。塊の大きさとしては
     こちらが正しい。 */
  for (const c of alive) {
    let 前 = 0, 後 = 0, 右 = 0, 左 = 0;
    const fx = Math.cos(c.facing), fy = Math.sin(c.facing);
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const rx = q.slotX || 0, ry = q.slotY || 0;       // 席は盤の軸で持っている
      const a2 = rx * fx + ry * fy, b2 = -rx * fy + ry * fx;
      if (a2 > 前) 前 = a2; if (-a2 > 後) 後 = -a2;
      if (b2 > 右) 右 = b2; if (-b2 > 左) 左 = -b2;
    }
    c.張り前 = 前; c.張り後 = 後; c.張り右 = 右; c.張り左 = 左;
    /* 陣形の締まり（GDD 8.3）。

       塊の体がどれだけ形を保っているか。列が整っていれば、寄せ手は体の縁で
       止められる。崩れた塊、横腹を噛まれて内に敵を入れた塊は、懐まで入られる。
       「乱れた槍には騎馬が乗り入る」のはこれである――衾が立たぬだけでなく、
       そもそも列の隙から馬が入る。 */
    let 和 = 0, 兵 = 0;
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      和 += q.cohesion * q.men; 兵 += q.men;
    }
    const 締 = 兵 > 0 ? 和 / 兵 : 60;
    c.締まり = (0.55 + 0.45 * clamp(締 / 80, 0, 1)) * (1 - 0.35 * (c.乱れ || 0));
  }

  /* 退きの印が宙に浮いた隊を繕う（GDD 8.3）。

     退きの印は「撤退」の下知とともに立つ。下知だけが別のものに替わって印が残ると、
     退きも戦いもせぬ隊になる。古い盤（いま戦っている最中の盤）にもこの姿が残って
     いるので、毎刻ここで検める。 */
  for (const c of alive) {
    if (!c.withdraw) continue;
    if (c.order === "撤退") continue;
    if (c.pending && c.pending.patch && c.pending.patch.order === "撤退") continue;  // 伝令が走っている
    /* 退く途中で追われて崩れた隊（下知が「敗走」に替わった）は、新たな下知を受けたのではない。
       印を降ろすと、次の刻にまた「支えきれず、戦場を退いた」と退き直し、報せが重なった
       （城の前に構えた後詰が大軍に押されて退いたとき、同じ報せが三度出た） */
    if (c.routed) continue;
    c.withdraw = false;
  }

  /* いま塊として触れ合っている敵を控える（GDD 8.3）。

     足を止めた隊でも「触れているかどうか」は要る。組の配り（前列が戦の線を
     作る）も、足の止め方も、ここを見て決まる。 */
  for (const c of alive) {
    c.接敵 = null;
    c.敵向 = null;
    if (城内(c.x, c.y) || !塊として立つ(c)) { c.線の敵 = null; c.噛む敵 = null; continue; }
    let 近 = 1e9, 敵近 = 1e9;
    let 最寄 = null, 最寄d = 噛み間 * 2;     // 中どころが噛み間の二倍の内に居る、いちばん近い敵の隊（下の 戦の線の相手）
    for (const o of alive) {
      if (o.side === c.side || !塊として立つ(o)) continue;
      const ex = o.x - c.x, ey = o.y - c.y, ed = Math.hypot(ex, ey);
      if (ed < 0.5) continue;
      if (ed < 敵近 && ed < 320) { 敵近 = ed; c.敵向 = Math.atan2(ey, ex); }
      /* 背中越しに率いている手勢（率いの刻比）は兵と兵とで槍を合わせるので、最寄りの相手には取らない（取ると、敵の前列が
         手勢との戦の線へ歩み出て手勢の兵に押し付け、与平が押し込めず横へも動けなくなった。tests/tezei_ugoki 九） */
      /* 淵を挟んだ相手も取らない（取ると、前列が川向こうの戦の線へ出ようとして水際に詰まり、隊が行き先を持ったまま
         二十秒余り水の縁で立ち尽くした。tests/kawa_watari 二）。押し渡ると決めた隊は別 */
      if (ed < 最寄d && !o.routed && !o.withdraw && !率いの刻比(b, o) && ((c.押し渡る && b.t < c.押し渡る) || !淵を跨ぐ(c.x, c.y, o.x, o.y))) { 最寄 = o; 最寄d = ed; }
      if (ed > 460 || ed >= 近) continue;
      if (ed > 触れる隔たり(c, o, ex / ed, ey / ed) + 6) continue;
      近 = ed; c.接敵 = o;
    }
    /* 噛み合っている相手は、差し渡しがどう出ようと「触れている」（上の 噛みの粘り秒）。
       組が噛み合った相手の隊（q.噛む隊。組の狙いの段で書く）のうち、いちばん多くの組が噛んでいる隊を 噛む敵 とする。
       離れてからも 噛みの粘り秒 は保つ（噛み合いは刻みごとに立ったり消えたりする）。背中越しに率いている手勢
       （field.js 率いの刻比）は兵と兵とで槍を合わせるので、どちらの側でもこの縛りには載せない。突き崩した相手
       （割れている）には縛りを掛けない */
    {
      // 生きている組の重心（下の 敵の隊とはすれ違わない で、噛み合う隊どうしの押し戻しの軸に使う）
      let sx = 0, sy = 0, n = 0;
      for (const q of c.squads) if (q.men > 0) { sx += q.x; sy += q.y; n++; }
      if (n > 0) { c.重x = sx / n; c.重y = sy / n; } else { c.重x = c.x; c.重y = c.y; }
    }
    if (!率いの刻比(b, c)) {
      const 数 = new Map();
      for (const q of c.squads) {
        const f = q.噛む隊;
        if (q.men <= 0 || !q.engaged || !f || f.side === c.side || f.dead || f.destroyed || !塊として立つ(f) || 率いの刻比(b, f)) continue;
        数.set(f, (数.get(f) || 0) + 1);
      }
      let 最 = null, n = 0;
      for (const [f, k] of 数) if (k > n) { 最 = f; n = k; }
      if (最) { c.噛む敵 = 最; c.噛む敵刻 = b.t; }
      else if (c.噛む敵 && (b.t - (c.噛む敵刻 == null ? -99 : c.噛む敵刻) > 噛みの粘り秒
        || c.噛む敵.dead || c.噛む敵.destroyed || !塊として立つ(c.噛む敵))) c.噛む敵 = null;
      let 生 = 0, 噛 = 0, sx = 0, sy = 0;
      for (const q of c.squads) if (q.men > 0) { 生++; sx += q.x; sy += q.y; if (q.engaged) 噛++; }
      /* 噛み合いの割の分母は、こちらと相手の生きている組の少ないほう。大軍が小勢に当たるとき、大軍の組の数で割ると
         いつまでも「端が触れただけ」になる（三千対八百で六十一組のうち八組が噛んでも一割三分） */
      let 敵生 = 0;
      if (c.噛む敵) for (const q of c.噛む敵.squads) if (q.men > 0) 敵生++;
      c.噛み割 = 生 ? 噛 / Math.max(1, Math.min(生, 敵生 || 生)) : 0;
      /* 噛み止め（隊の歩み で、噛み合う相手へ踏み込まず横へも回らない。c.縛り は筋書きの据え置き――kassen.js――で別物）は、
         割が 噛み止めの割 に届いたら掛かり、噛む敵 を覚えているあいだ（粘り秒。組が一つも噛まなくなって 噛みの粘り秒）保つ。
         前列が討たれて次の列が出るまでの一、二秒は噛む組が無くなる。そこで外すと、線も止めも解けた隊が歩き出し、
         相手の脇へ回って向こうへ抜けた（tests/tsukinuke） */
      c.噛み止め = !!(c.噛む敵 && (c.噛み割 >= 噛み止めの割 || c.噛み止め));
      /* 将は、相手の槍を合わせている組の線を越えない（上の 将の余白）。

         隊の中どころ（将の居所）は陣の前列にあり、組の持ち場はそこから測る。噛み合っている組は持ち場へ戻らない
         決まりなので、中どころが組を置いて敵の向こうへ出ると、持ち場もろとも組を敵の只中へ引きずり込む。
         重なりを解く押しも、中どころどうしを離すので、中どころが相手の中どころを越えてしまうと「離す」が
         「もっと向こうへ押す」になる（千五百対千五百で、越えた途端に一刻みで四十歩から九十七歩も跳び回った）。
         戦の軸（こちらの組の重心から相手の組の重心へ）に沿って、相手の噛んでいる組のうちこちらに最も近い組の線より
         将の余白 だけ向こうまでしか居られないものとする（こちらの組を基準にすると、端の一組が脇で噛んだだけで
         将が引き戻され、隊が触れ合えなかった）。退く隊・崩れた隊・突き崩して抜ける隊（割れている）・城内には掛けない */
      /* 突き崩された側（割れている(b, c, 噛む敵)）には掛けない。崩した相手の組が只中へ入ってくると、その組の線が刻みごとに
         こちらの将を追い越し、将は毎刻み線の外へ押し戻されて、隊ごと四十歩毎秒で後ろへ流された（三千の突撃に千五百の守備が
         四百八十歩押し流され、抜かれもせず散った。tests/tsukinuke 二）。崩された隊はその場に立ち、崩した側が抜ける */
      if (c.噛む敵 && 噛 > 0 && 生 > 0 && c.噛み割 >= 線の割 && !c.routed && !c.withdraw && !割れている(b, c.噛む敵, c) && !割れている(b, c, c.噛む敵) && !城内(c.x, c.y)) {
        const o = c.噛む敵;
        let ox = 0, oy = 0, on = 0;
        for (const q of o.squads) if (q.men > 0) { ox += q.x; oy += q.y; on++; }
        if (on > 0) {
          let ux = ox / on - sx / 生, uy = oy / on - sy / 生;
          const ul = Math.hypot(ux, uy);
          if (ul > 0.5) {
            ux /= ul; uy /= ul;
            let 線 = Infinity, 線2 = Infinity;
            for (const q of o.squads) {
              if (q.men <= 0 || !q.engaged) continue;
              const v = q.x * ux + q.y * uy;
              if (q.噛む隊 === c) { if (v < 線) 線 = v; } else if (v < 線2) 線2 = v;
            }
            if (!Number.isFinite(線)) 線 = 線2;
            if (Number.isFinite(線)) {
              const 越 = c.x * ux + c.y * uy - (線 + 将の余白);
              if (越 > 0) {
                const nx = c.x - ux * 越, ny = c.y - uy * 越;
                // 淵へは押し戻さない（岸で槍を合わせている隊の将が水へ落ちる）。すでに水の中なら動ける
                if (passable(nx, ny) && (terrainAt(nx, ny) !== "deep" || terrainAt(c.x, c.y) === "deep")) { c.x = nx; c.y = ny; }
              }
            }
          }
        }
      }
    } else { c.噛む敵 = null; c.噛み割 = 0; c.噛み止め = false; }
    /* 戦の線の相手（GDD 8.3）。

       前列の組は、触れ合っている敵とのあいだに引いた「戦の線」に並ぶ（下の 前列か）。
       ところが触れ合いは六歩の幅で決まるので、押し合いで塊がわずかに離れるたびに
       立ったり消えたりする。消えた刻、前列の組は線を捨てて陣形の席へ戻ろうとし、
       次の刻にはまた線へ向かう。鶴翼の翼の先では席と線とが百歩あまり離れているので、
       組は一刻みごとに向きを変えて全速で行きつ戻りつした（測ると、騎馬の一組が
       〇.〇〇四秒ごとに四歩ずつ、席まで百十六歩と百十九歩のあいだを往復し続けた）。

       線を引く相手は、触れ合いが途切れても、〇.四秒のあいだは替えない（三十歩より
       離れれば、すぐ替える）。刻みごとの立ち消えを跨ぐだけの短い間である。長く
       留めると、退いていく敵に対しても中ほどの線に並んだまま追わなくなる（粘りを
       隔たりだけで決めたとき、乱れた槍へ突き入った騎馬が線に留まり、槍が四百しか
       減らなかった。tests/heika の「乱れた槍には、騎馬がほとんど無傷で勝つ」）。
       足を止める・押し通るの判じ（接敵）は、これまでどおり六歩の幅で見る。 */
    if (率いの刻比(b, c)) c.線の敵 = null;     // 率いている手勢は戦の線に並ばない（陣形のまま。上の 噛み合いの段を見よ）
    else if (c.接敵) { c.線の敵 = c.接敵; c.線の刻 = b.t; }
    /* 差し渡しの触れ合いが外れていても、噛む敵を覚えているあいだは、その相手との戦の線に並び続ける（前列が討たれて
       次の列が出るまでのあいだも線を解かない）
       （上の 線の割）。前列が討たれて差し渡しが痩せると触れ合いが外れ、次の列が席に留まって槍が届かなかった */
    else if (c.噛む敵 && !割れている(b, c.噛む敵, c) && !割れている(b, c, c.噛む敵)) { c.線の敵 = c.噛む敵; c.線の刻 = b.t; }   // 崩された側も線を解く（上の 接敵の但し書き）
    /* 中どころどうしが噛み間の二倍（六十八歩）まで寄っていて、組どうしもその二.二倍の内なら、まだ噛み合っていなくても
       その隊との戦の線に前列を出す。前の列が討たれ尽くすと、残った列は席（中どころの三十〜八十歩後ろ）に留まり、
       相手の残った列とのあいだが五十歩余り空く。塊の差し渡しは痩せて触れ合いにならず、接戦の行き先（相手の手前
       三十八歩）にはもう着いているので、どちらも動かぬまま矢玉の撃ち合いだけになった（千五百を横から当てた盤で、
       七十秒から先の五十秒、槍が一度も合わなかった。tests/sokumen 三）。槍合わせの構え（上の 構えの間）と同じく、
       間近の敵へは前列が歩み出る */
    else if (最寄 && !c.routed && !c.withdraw && (c.組の最近 == null || c.組の最近 <= 噛み間 * 2.2) && !割れている(b, 最寄, c) && !割れている(b, c, 最寄)) { c.線の敵 = 最寄; c.線の刻 = b.t; }
    else if (c.線の敵) {
      const o = c.線の敵;
      const ex = o.x - c.x, ey = o.y - c.y, ed = Math.hypot(ex, ey);
      if (b.t - (c.線の刻 == null ? -99 : c.線の刻) > 線の粘り秒
        || o.dead || o.destroyed || o.日和見 || o.side === c.side || !塊として立つ(o) || ed < 0.5
        || ed > 触れる隔たり(c, o, ex / ed, ey / ed) + 6 + 線の粘り) c.線の敵 = null;
    }
    /* 槍衾（GDD 8.4）。

       長柄の槍は、密集して穂先を揃えてこそのものである。足を止めて（二秒）、
       敵に正対し（±六十度）、隊列が保たれている（槍組の平均五十五以上）なら、
       槍隊はおのずと衾を作る。正面から乗り入れた騎馬は勢いを削がれ、穂先の
       返しを受ける。横と後ろには効かない――回り込みこそが騎馬の答えである。 */
    /* 迫る敵に構える（上の 構えの間。遊ぶ人の申し出：「正面からであれば槍隊が槍合わせを行い（少し前からその準備を
       お互いに行い）」）。いちばん近い敵の隊が前（±六十度）にあり、敵の組が六十歩の内へ来たら 構え を立てる。構えた隊は
       足を止めていなくとも衾を作れ（下）、槍が主の隊は足を落とす（隊の歩み の 構えの足）。突撃中は構えない（駆けている）。
       絵の構え（shinga.js s.構）も六十歩で立つので、盤の理と絵とが揃う。双方に等しく効くので、正面から寄り合う槍隊は
       互いに穂先を下ろしながら寄り、当たって槍を合わせる */
    c.構え = false;
    if (c.敵向 != null && !c.routed && !c.withdraw && !(c.chargeT > 0) && !率いの刻比(b, c)
      && (c.組の最近 == null ? Infinity : c.組の最近) <= 構えの間) {
      const 差 = Math.abs(((c.敵向 - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (差 < Math.PI / 3) c.構え = true;
    }
    c.前衾 = c.衾;
    c.衾 = false;
    /* 横撃に気づいて向き直った隊は、四秒のあいだ衾を組めない（横撃に気づいて向き直る）。回り込んだ騎馬が当たる
       までの隙である。値は仮 */
    const 向き直ったばかり = c.向き直り刻 != null && b.t - c.向き直り刻 < 4;
    if (((c.静止t || 0) >= 2 || c.構え) && !向き直ったばかり && c.敵向 != null && !c.routed && !c.withdraw) {
      const 差 = Math.abs(((c.敵向 - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (差 < Math.PI / 3) {
        let 槍n = 0, 槍coh = 0, 総 = 0;
        for (const q of c.squads) {
          if (q.men <= 0) continue;
          総 += q.men;
          if (q.type === "yari") { 槍n += q.men; 槍coh += q.cohesion * q.men; }
        }
        const 要る = c.前衾 ? 35 : 55;              // 一度立てば、崩れるまで粘る
        if (槍n > 0 && 槍n >= 総 * 0.4 && 槍coh / 槍n >= 要る) c.衾 = true;
      }
    }
  }

  for (const c of alive) {
    const foes = alive.filter((o) => o.side !== c.side);
    let seen = false;
    for (const f of foes) {
      if (b.筋書き) break;      // 筋書きの一戦は互いに見えている（すぐ下）。判じても結果は変わらないので、手間を省く
      // 山の陰に回った隊は見えない（GDD 8.6）。隊と隊の中どころで判ずる。
      if (山が遮るか(c.x, c.y, f.x, f.y)) continue;
      for (const q of f.squads) {
        const t = TERRAIN[c.地];
        const sight = (c.ambush && !c.revealed ? 95 : t.sight) * WEATHER[b.weather].sight * fieldScale();
        if (Math.hypot(q.x - c.x, q.y - c.y) < sight) { seen = true; break; }
      }
      if (seen) break;
    }
    /* 筋書きの一戦は、互いに見えている（GDD 8.9）。

       関ヶ原は開けた盆地で、両軍は夜明けから互いの旗指物を見ていた。
       霧が晴れたあとは隠れようがない。見えぬ敵を点線の「敵影」で描くと、
       南宮山の押さえのように遠くに構える隊が盤から消えてしまう
       （遊ぶ側からは「徳川軍が突然消えた」と見える）。 */
    c.seen = seen || !!b.筋書き;
    if (c.seen) c.lastSeen = { x: c.x, y: c.y, t: b.t };
    // 挟撃：いくつの方角から敵に取り付かれているか。四方位で数える。
    const dirs = new Set();
    for (const o of foes) {
      if (o.destroyed || Math.hypot(o.x - c.x, o.y - c.y) > 190) continue;
      dirs.add(Math.round((Math.atan2(o.y - c.y, o.x - c.x) + Math.PI) / (Math.PI / 2)) % 4);
    }
    c.pinch = dirs.size;
    if (c.ambush && !c.revealed) {
      for (const f of foes) {
        if (Math.hypot(f.x - c.x, f.y - c.y) < 150) {
          c.revealed = true; f.morale -= 16;
          for (const q of f.squads) q.cohesion -= 12;
          b.log.push({ t: b.t, text: `${c.name}隊の伏兵が${f.name}隊に現れた。` });
          c.feats.push("伏兵成功");
        }
      }
    }
  }

  // 代表点（武将の位置）を兵の側に留める。敗走中や分遣も含め、すべての隊に及ぼす。
  for (const c of alive) {
    c.歩いた幅 = 0;                                  // この刻に自分の足で進んだ幅。歩みの段で書く
    // 代表点（武将の位置）が兵から離れすぎないようにする。
    // 兵が川や壁で足止めされている間に武将だけが先へ出てしまうのを防ぐ。
    {
      let mx2 = 0, my2 = 0, mn = 0;
      for (const q of c.squads) { if (q.men <= 0) continue; mx2 += q.x * q.men; my2 += q.y * q.men; mn += q.men; }
      if (mn > 0) {
        const cx2 = mx2 / mn, cy2 = my2 / mn;
        // 武将の居所は隊の後ろ寄り。旗本は兵の後ろに構えるもので、単騎で前へ出ることはない。
        let depth = 0;
        for (const q of c.squads) {
          if (q.men <= 0) continue;
          const rel = (q.x - cx2) * Math.cos(c.facing) + (q.y - cy2) * Math.sin(c.facing);
          if (-rel > depth) depth = -rel;
        }
        // 最後尾ではなく、後ろから二列目。背後には一列の組を残す（後方の守り）。
        const back = Math.max(0, Math.min(depth, 90) - ROW * 1.6);
        let gx2 = cx2 - Math.cos(c.facing) * back, gy2 = cy2 - Math.sin(c.facing) * back;
        if (!passable(gx2, gy2)) { gx2 = cx2; gy2 = cy2; }
        c.gx = gx2; c.gy = gy2;

        /* 代表点そのものを、兵から離れすぎないようにする（GDD 8.3）。

           これまで縛っていたのは「絵に描く武将の位置（gx,gy）」だけで、
           隊の代表点（x,y）は自由に歩いていた。組の持ち場は代表点から測るので、
           代表点が先へ行けば持ち場も先へ行く。ところが噛み合っている組は
           持ち場へ戻らない決まりである（戻らせると前後に震える）。

           結果、槍を合わせている組を置き去りにして代表点だけが進み、
           組は百十歩の「はぐれ」に落ちて隊の来た道を辿り始める。関ヶ原で
           測ると、組の一割八分がこの「はぐれ」であった。盤の上では、
           隊が左右へ流れて崩れたように見える。

           大将は兵を置いて先へは行かない。代表点は、兵の重心から
           隊の広がりぶんまでしか離れられないものとする。 */
        let 広 = 0;
        for (const q of c.squads) {
          if (q.men <= 0) continue;
          const r = Math.hypot(q.x - cx2, q.y - cy2);
          if (r > 広) 広 = r;
        }
        c.広がり = 広;
        /* 縄の長さは、槍を合わせているかどうかで変える。

           行軍のあいだに短い縄で縛ると、代表点が毎瞬引き戻されるので、隊は
           組の足でしか進めなくなる。測ると、丘へ登る隊が三つとも頂に届かず、
           前へ出る隊も一歩も出なくなった。歩いているあいだは組がちゃんと
           追いつくのだから、縄は長くてよい――代表点が兵を置き去りにして
           野を突っ切るのを止めれば足りる。

           槍を合わせたら短くする。噛み合った組は持ち場へ戻らない決まりなので、
           ここで縄が長いと、斬り結んでいる組を置いて代表点だけが進む。 */
        const 噛んでいる = c.squads.some((q) => q.men > 0 && q.engaged);
        /* 縄は野の話である。城内では隊の居場所は門で決まっており（持ち場に
           据えられる）、代表点を兵の重心へ引けば持ち場から外れる。実際、
           外の門が残っているのに城方が本丸の門へ就き替えた。 */
        if (!城内(c.x, c.y) && !c.routed && !c.withdraw) {
          const 縄 = 噛んでいる ? clamp(広 * 0.38, 34, 120) : clamp(広 * 0.95, 70, 280);
          const dx2 = c.x - cx2, dy2 = c.y - cy2, dd = Math.hypot(dx2, dy2);
          if (dd > 縄) {
            /* 縄で引き戻すときも、行き先から遠ざける向きには効かせない。
               行き先に着いて組の追いつくのを待っている隊が、組の重心へ
               引かれて後ずさりして見えた（実測、着いた隊が三十〜五十歩戻った）。 */
            const nx2 = cx2 + (dx2 / dd) * 縄, ny2 = cy2 + (dy2 / dd) * 縄;
            let mx3 = nx2 - c.x, my3 = ny2 - c.y;
            /* 「行き先から遠ざける向き」は、行き先への向きではなく隊の向き（facing）で測る。

               行き先への向きで測ると、行き先が近い（十数歩）のに組が遠く（百歩余り）置き去りのとき、
               縄が横へ引くたびに行き先への向きが大きく回り、次の刻みには逆の横へもっと大きく引く。
               千五百対千五百を正面から当てた盤で、代表点が一刻みごとに左右へ〇.三、〇.五、一、二、四、
               六、十、十六、二十四、二十九歩と振れを増して、十二刻みで八十歩跳んだ。隊の向きは
               ゆっくりとしか回らないので、横へ引いても軸は回らず、振れは収まる（tests/butsukari） */
            const 行2 = Math.hypot(c.tx - c.x, c.ty - c.y);
            if (行2 > 12) {
              /* 噛み合っている（噛む敵を覚えている）あいだだけ隊の向きで測る。噛み合っていない隊は、これまでどおり行き先への
                 向きで測る（橋を渡る手勢の中どころの寄せ方まで変えない。tests/kawa_watari 四） */
              const ux = c.噛む敵 ? Math.cos(c.facing) : (c.tx - c.x) / 行2, uy = c.噛む敵 ? Math.sin(c.facing) : (c.ty - c.y) / 行2;
              const 沿 = mx3 * ux + my3 * uy;
              if (沿 < 0) { mx3 -= 沿 * ux; my3 -= 沿 * uy; }
            }
            /* 槍を合わせている隊（噛み止め。上の 噛みの粘り秒）の縄は、戦の軸――こちらの組の重心から相手の組の重心へ――に
               沿う成分だけにする。当たっている側の翼の組から討たれていくので、生き残りの重心は接触点と反対の側へ
               ずれる。それを縄で追うと、代表点とともに持ち場がずれ、隊ぜんたいが接触点から横へ滑って逃げる。
               前進で当たられた守備の隊が、一秒に十〜二十歩ずつ脇へ流れ、当たった側はその脇を抜けて向こうへ出た
               （tests/tsukinuke）。線を保つ隊は、翼が欠けても横へは動かない（欠けた所は後列が埋める）。 */
            if (c.噛み止め && c.噛む敵 && c.噛む敵.重x != null && c.重x != null) {
              let ax = c.噛む敵.重x - c.重x, ay = c.噛む敵.重y - c.重y;
              const al = Math.hypot(ax, ay);
              /* 相手から遠ざかる向き（こちらの後ろ）には引かない。隊の向きで測る上の但し書きは、向きが行き先へ斜めに
                 残っていると横の成分を残し、それが軸に落ちて後ろ向きの引きになった。後列が川を渡れずに取り残された隊の
                 重心は後ろへ寄るので、将が毎秒三歩ずつ後ろへ流され、席ごと川の中へ下がって、前列が討たれ尽くしたあと
                 残りの組が渡れずに睨み合いになった（tests/butsukari 四）。噛み合っている将は、相手の線を越えぬ留め
                 （上の 将の余白）で前へ出すぎを抑えているので、縄で後ろへ引く要は無い */
              if (al > 0.5) { ax /= al; ay /= al; const 沿 = Math.max(0, mx3 * ax + my3 * ay); mx3 = 沿 * ax; my3 = 沿 * ay; }
              /* 実際の土地の野は広く、組の足も速い。押し勝つ隊の組が相手を追い、縄が将を引き、将が相手を押す、が一刻みごとに巡ると、
                 槍を合わせた二隊がそろって毎秒四十歩も流れた（関ヶ原で毛利秀元隊と徳川の後備が、六十秒で二千歩、盤の隅まで）。
                 押して地を得るのは、毎秒 押し進む足 まで */
              if (実の場) { const 引 = Math.hypot(mx3, my3), 最 = 押し進む足 * dt; if (引 > 最) { mx3 *= 最 / 引; my3 *= 最 / 引; } }
            }
            /* 縄でも淵へは落ちない（上の 動かす と同じ理）。縦横に分けても淵なら、その刻は引かない */
            const 水中 = terrainAt(c.x, c.y) === "deep";
            if (水中 || terrainAt(c.x + mx3, c.y + my3) !== "deep") { c.x += mx3; c.y += my3; }
            else if (terrainAt(c.x + mx3, c.y) !== "deep") c.x += mx3;
            else if (terrainAt(c.x, c.y + my3) !== "deep") c.y += my3;
          }
        }
      }
    }
  }

  // 味方の武将隊どうしの重なりだけを押し戻す。
  // 「離れすぎたら本隊へ戻す」ような、命じていない移動はさせない。
  /* 主人公の手勢（hitori/tezei.js。率いていても、盤の視点で上司の隊について動いていても）は、味方と押し合わない
     （押されもせず、押しもしない）。手勢は上司の隊の前の列から分けた十人から三百人で、上司の隊に属し、その塊の
     そばに立つ。押し合いは百五十歩のうちの味方から掛かるので、手勢を歩ませると上司の隊から押し出されて横へ流れ
     （実の秒で毎秒〇.八m ほど。持ち場の円の外へも流される）、上司の隊について動くときは、手勢と上司の隊とが押し
     合って上司の隊まで向きが揺れた。小さな手勢は味方の隊のあいだを縫って歩む */
  const 率いる手勢 = alive.filter((c) => c.手勢);
  for (const c of alive) {
    if (c.detach || c.routed || c.withdraw || (c.ambush && !c.revealed)) continue;
    if (率いる手勢.length && 率いる手勢.includes(c)) continue;
    /* 槍を合わせている隊は、隣に押されて横へ動かない（GDD 8.3）。
       噛み合いとは足を止めて斬り結ぶことである。そこへ味方の押し合いを
       掛けると、戦列が横へ流れ、置き去りにされた組がはぐれる。

       その場を動かぬと決めている隊（控えの旗本・山の押さえ・戦わぬ島津）も
       同じである。押されて持ち場から流れては、動かぬと決めた意味がない
       （八百秒で五百八十歩も流されていた）。 */
    /* まったく押されなくすると、押し合いが片側だけになる。動かぬ隊は壁になり、
       隣の隊はその壁から一方的に押され続けて、盤の外まで流れ出た（実測、
       小西行長隊が八十秒で盤の左外へ）。押し返さないのではなく、押されにくい。 */
    const 踏ん張る = c.squads.some((q) => q.men > 0 && q.engaged) || c.不戦 || c.控え || c.縛り;
    const mates = alive.filter((o) => o !== c && o.side === c.side && !o.detach && !o.routed && !o.withdraw && !率いる手勢.includes(o));
    if (!mates.length) continue;
    /* 押し合いは、重なったときだけ（GDD 8.3）。

       味方が百五十歩のうちにいれば、常に押し戻す力が掛かっていた。門前のように
       隊が寄り集まる場では、この押し合いと「行き先へ進め」の下知とが毎瞬打ち消し
       合い、隊はその場で前後に揺れる。実測では、城攻めで隊の動きの二七％が前と逆。

       行き先に着いて留まっている隊は、よほど重なっていない限り押されない。避けるのは
       通りかかる側の務めであって、陣を敷いている側ではない。城内は狭いので、
       押し合いの届きも野より短く取る。 */
    const 届き = 城内(c.x, c.y) ? 96 : 150;
    const 停まっている = Math.hypot(c.tx - c.x, c.ty - c.y) <= 6;
    let sx = 0, sy = 0;
    for (const o of mates) {
      const d = Math.hypot(o.x - c.x, o.y - c.y);
      if (d <= 0.1 || d >= 届き) continue;
      if (停まっている && d > 36) continue;          // 陣を敷いている隊は、重ならぬ限り動かさない          // 陣を敷いている隊は、重ならぬ限り動かさない
      sx += ((c.x - o.x) / d) * (届き - d); sy += ((c.y - o.y) / d) * (届き - d);
    }
    // 隊どうしが押し合う力。これも城壁を越えてはならない。
    if (c.pinned) continue;              // 門に取り付いた隊は動かない
    // 押し合いの力が行軍の足より強いと、隣の隊に阻まれて一歩も進めなくなる。
    const 城の中 = 城内(c.x, c.y);
    const cap = 城の中 ? 12 : 40;
    const 踏 = 踏ん張る ? 0.16 : 1;
    let px = clamp(sx * (城の中 ? 0.3 : 0.55), -cap, cap) * dt * 踏;
    let py = clamp(sy * (城の中 ? 0.3 : 0.55), -cap, cap) * dt * 踏;
    /* 押し合いで、行き先から遠ざかることはない（GDD 8.3）。

       味方に押されて後ろへ下がる隊があった。測ると、槍も合わせていない
       隊の動きの二割八分が「行き先から遠ざかる向き」で、ひどいものは
       三百歩、八百歩と押し流されていた。遊ぶ側から見れば、下知したはずの
       隊が勝手に退いているとしか見えない。

       避けるのは構わないが、避けるなら横へ避ける。行き先へ向かう成分を
       打ち消す向きの押しは落とす。 */
    const 行 = Math.hypot(c.tx - c.x, c.ty - c.y);
    if (行 > 12) {
      const ux = (c.tx - c.x) / 行, uy = (c.ty - c.y) / 行;
      const 沿 = px * ux + py * uy;
      if (沿 < 0) { px -= 沿 * ux; py -= 沿 * uy; }
    }
    const 前の隔 = Math.hypot(c.tx - c.x, c.ty - c.y);
    const 押す前x = c.x, 押す前y = c.y;
    if (passable(c.x + px, c.y + py)) { c.x += px; c.y += py; }
    else if (passable(c.x + px, c.y)) c.x += px;
    else if (passable(c.x, c.y + py)) c.y += py;
    /* 押し合いで行き先から引き離されない（GDD 8.3）。

       横へ避けるのは構わないが、押されて行き先から遠ざかるのは後退である。
       いま居る所より遠くへは流されない――ただし、行き先にぴたりと着いて
       いる隊が身じろぎもできぬのでは、重なった隊が離れられないので、
       四十歩の遊びだけは残す。 */
    {
      const 後の隔 = Math.hypot(c.tx - c.x, c.ty - c.y);
      const 許 = Math.max(前の隔, 40);
      if (後の隔 > 許 + 0.001) {
        const k = 許 / 後の隔;
        const nx = c.tx + (c.x - c.tx) * k, ny = c.ty + (c.y - c.ty) * k;
        /* 引き寄せる先が塀の中なら押す前へ戻す。ここで塀に埋まった隊は、
           すぐ下の「壁の帯に入り込んだ隊」の段で城の外向きへ押し出され、
           塀の内側に貼りついていた隊が塀の外へ抜けていた。 */
        if (!MAP || passable(nx, ny)) { c.x = nx; c.y = ny; }
        else { c.x = 押す前x; c.y = 押す前y; }
      }
    }
    /* 押されて盤の外へ出ない。盤を落ちるのは崩れて逃げる隊だけである。 */
    if ((!MAP || MAP.域) && !c.routed && !c.withdraw) {
      c.x = clamp(c.x, 30, FIELD.w - 30);
      c.y = clamp(c.y, 30, FIELD.h - 30);
    }
  }

  /* 敵の隊とはすれ違わない（GDD 8.3）。

     味方どうしの押し合いは入れてあったが、敵味方には何も無かった。だから
     正面から当たらせると、二つの隊は互いをすり抜け、代表点が入れ替わる。
     測ると、千六百刻のうち千百十二刻――七割の刻で、味方の隊は敵の後ろへ
     抜けていた。持ち場（陣形の席）は代表点から測るので、席は敵を越えて
     向こう側へ行く。斬り結んでいる組はそこへ引き戻され、敵に背を向けて歩く。
     間近の敵から遠ざかる組の動きの八割が、この「席へ戻る」であった。
     遊ぶ側の目には「ぶつかる前に弾き合っている」と映る。

     軍勢は人の塊である。塊と塊は重ならない。前面が触れたらそこで止まり、
     あとは押し合いになる――押し勝つ側がじりじりと地を得て、負ける側が
     譲る。ここではその「重なりを解く」ことだけを行う。勝敗はいつもどおり
     兵と士気が決める。 */
  if (!MAP || MAP.域) {
    const 寄せ戻し = 0.6;                    // 重なりは一刻で六割ほど解く（残りは次の刻へ）
    for (let i = 0; i < alive.length; i++) {
      const c = alive[i];
      if (!塊として立つ(c) || 城内(c.x, c.y)) continue;
      for (let j = i + 1; j < alive.length; j++) {
        const o = alive[j];
        if (o.side === c.side || !塊として立つ(o) || 城内(o.x, o.y)) continue;
        if (割れている(b, o, c) || 割れている(b, c, o)) continue;   // 突き崩して抜ける最中は押し戻さない（上の 割れの秒）
        const dx = o.x - c.x, dy = o.y - c.y;
        let d = Math.hypot(dx, dy);
        if (d > 460) continue;
        /* 重なりきったときの軸（GDD 8.3）。

           代表点どうしが半歩より近いと押し合いを飛ばしていた。隊は互いの
           只中で軸を失い、そのまま突き抜ける――遊ぶ側の目には「接戦なのに
           相手の腹へ滑り込む」と映る。近すぎるときは相手の向きを軸に取る。 */
        let ux, uy;
        if (d < 0.5) { ux = -Math.cos(o.facing); uy = -Math.sin(o.facing); d = 0.5; }
        else { ux = dx / d; uy = dy / d; }
        const wc = 押し力(c), wo = 押し力(o);
        const kc = wo / (wc + wo), ko = wc / (wc + wo);      // 弱いほうが多く譲る
        /* 押されて淵へ落ちない（歩みと同じく、すでに水の中なら動ける。岸で噛み合う隊の将が川へ押し出されて、組の付いて
           来られぬ水の中に立ち尽くした。tests/kawa_watari 二） */
        const 踏める押 = (x, nx, ny) => passable(nx, ny) && (terrainAt(nx, ny) !== "deep" || terrainAt(x.x, x.y) === "deep");
        const 動かす = (x, k, sx, sy) => {
          const nx = x.x + sx * k, ny = x.y + sy * k;
          if (踏める押(x, nx, ny)) { x.x = nx; x.y = ny; }
          else if (踏める押(x, nx, x.y)) x.x = nx;
          else if (踏める押(x, x.x, ny)) x.y = ny;
        };
        /* 隊の只中へ滑り込ませない縛りは、方角で場合分けしない。

           いちど「相手の前線を越えない」「相手の体を箱と見て押し出す」と
           置いてみたが、どちらも方角によって矛盾した。前線の面で縛れば
           背面から回った隊が永久に近づけず、箱で縛れば鶴翼の大軍が前の
           小勢を押し出して槍が合わない。

           隊と隊が重ならないのは、触れ合いの隔たり（触れる隔たり）の仕事である。
           そこを席の差し渡しで測るようにしたので、前からも横からも後ろからも、
           同じ一つの理で止まる。ここでは、食い込んだぶんを押し戻すだけでよい。 */
        const dx2 = o.x - c.x, dy2 = o.y - c.y;
        let d2 = Math.hypot(dx2, dy2);
        let vx2, vy2;
        if (d2 < 0.5) { vx2 = -Math.cos(o.facing); vy2 = -Math.sin(o.facing); d2 = 0.5; }
        else { vx2 = dx2 / d2; vy2 = dy2 / d2; }
        /* 噛み合っている隊どうしは、押し戻す軸を互いの向きで取る（上の 噛みの粘り秒）。中どころを結ぶ軸で押すと、
           中どころが少し横へずれているだけで斜めに押し、押し合ううちに塊が横へ流れた（脇から抜ける元）。
           正面から当たっていれば向きの軸は前後そのものである。横から当たれば、当てた側の向きへ押す。
           中どころの軸と大きく食い違うとき（擦れ違い）は、これまでどおり中どころの軸 */
        if ((c.噛む敵 === o || o.噛む敵 === c) && c.重x != null && o.重x != null) {
          let ax = o.重x - c.重x, ay = o.重y - c.重y;
          const al = Math.hypot(ax, ay);
          if (al > 0.5) {
            ax /= al; ay /= al;
            vx2 = ax; vy2 = ay;
            /* 隔たりは軸に沿った符号つき。中どころが相手の中どころを越えていれば負になり、押し戻しが大きく出て
               元の並びへ戻す（越えたままでは「離す」押しが、もっと向こうへ押すことになる） */
            d2 = dx2 * ax + dy2 * ay;
          }
        }
        /* 懐の窪みへは入れる（GDD 8.3）。

           鶴翼のように前が窪んだ陣では、翼の差し渡しで押し出すと、懐に入った
           小勢が翼の線まで吐き出され、どちらの槍も届かぬまま撃ち合うだけに
           なった（一万六千九百の大軍と二千五百の小勢で、組どうしの最短が
           七十一歩――穂先は三十四歩である）。

           どちらの組も敵の組を噛み間に捉えていないなら、まだ押し合う間柄では
           ない。塊はもう一歩、懐へ入れる。ただし中どころが重なるまでは許さない。 */
        const 槍が届く = (x) => (x.組の最近 == null ? Infinity : x.組の最近) <= 噛み間 * 1.4;
        const 懐に入る = !槍が届く(c) && !槍が届く(o) && d2 > 触れ隙 * 1.5
          && c.噛む敵 !== o && o.噛む敵 !== c;            // 噛み合っている相手の懐へは入らない（上の 噛みの粘り秒）
        /* 中どころどうしは、どの向きからでも寄りすぎない（GDD 8.3）。

           触れ合う隔たりは席の差し渡しで測る。兵の減った隊どうしが、互いに組の居ない向きから
           寄ると「塞ぐものが無い」と出て（隔たりが負になる）、押し戻しが働かない。二つの
           代表点はそのまま重なる（tests/butsukari の盤を十二の種で回すと、一つで中どころが
           三歩まで寄り、三百刻みのあいだ八歩を割っていた）。席の差し渡しがどう出ようと、
           中どころどうしは触れ隙の六割（十一歩）より寄らないものとする。懐へ入るのを
           許すのは二十七歩までなので、そちらには掛からない。 */
        /* 背中越しに率いている手勢（field.js 率いの刻比）と敵の隊とは、塊の差し渡しでは押し戻さない（中どころが重ならない
           ことだけを守る）。塊の差し渡しで押し戻すと、手勢の兵の槍が敵の兵に届かない。手勢は兵と兵とが槍の間合いまで
           寄ったところで止める（hitori/senaka.js 手勢の突き合い・hitori/tezei.js 手勢へ下知） */
        const 率いる手勢か = 率いの刻比(b, c) || 率いの刻比(b, o);
        const 重 = 率いる手勢か ? 触れ隙 * 0.6 - d2 : Math.max(懐に入る ? -1 : 触れる隔たり(c, o, vx2, vy2) - d2, 触れ隙 * 0.6 - d2);
        if (重 > 0) {
          /* 一刻みで押し戻す幅には限りを置く（毎秒九十歩まで。値は仮）。差し渡しが大きく出た刻に中どころが
             数十歩も跳ぶと、組が置き去りになり、絵の上では隊が瞬きする */
          const 押 = Math.min(重 * 寄せ戻し, 90 * dt);
          動かす(c, kc, -vx2 * 押, -vy2 * 押);
          動かす(o, ko, vx2 * 押, vy2 * 押);
        }
      }
    }
    for (const c of alive) {
      if (c.routed || c.withdraw) continue;
      c.x = clamp(c.x, 30, FIELD.w - 30);
      c.y = clamp(c.y, 30, FIELD.h - 30);
    }
  }

  // 隊の来た道を覚える。はぐれた組は武将と同じ道筋を辿って戻る。
  for (const c of alive) {
    c.trailT = (c.trailT || 0) - dt;
    if (c.trailT <= 0) {
      c.trailT = 0.6;
      c.trail = c.trail || [];
      const last = c.trail[c.trail.length - 1];
      if (!last || Math.hypot(last.x - c.x, last.y - c.y) > 18) {
        c.trail.push({ x: c.x, y: c.y });
        // 踏み跡。大軍の通ったあとは草が倒れ、土が覗く
        b.跡 = b.跡 || [];
        if (b.跡.length < 900 && corpsMen(c) > 200) {
          b.跡.push({ x: c.x, y: c.y, k: "踏", r: 16 + Math.min(26, corpsMen(c) / 90) });
        }
      }
      if (c.trail.length > 26) c.trail.shift();
    }
  }

  for (const c of alive) {
    // 壁の帯に入り込んだ隊は身動きが取れない。城の中心から遠ざかる向きへ押し出す。
    /* ただし城の内にいる城方は、内へ押し戻す（城の芯へ向かう）。外へ押し出していたので、門の
       すぐ内の持ち場へ寄った城方が塀の外の枡形へ出され、そこを持ち場と思って立っていた */
    if (MAP && !passable(c.x, c.y) && !(c.門の列 && passableFor(c, b, c.x, c.y))) {
      /* 城の外に出ている城方（朝の布陣で城外に置いた隊・打って出た隊・追い討ちの隊）は、これまでどおり
         外へ押し出す（内へ押せば塀を抜けて城に入ってしまう） */
      const 内へ = c.side !== b.attacker && !c.後詰 && !c.sortie && !c.sallied && !c.城外 && !c.chasing;
      const ox = (c.x - MAP.cx) * (内へ ? -1 : 1), oy = (c.y - MAP.cy) * (内へ ? -1 : 1), od = Math.hypot(ox, oy) || 1;
      for (let k = 1; k <= 12; k++) {
        const nx = c.x + (ox / od) * k * 14, ny = c.y + (oy / od) * k * 14;
        if (passable(nx, ny)) { c.x = nx; c.y = ny; break; }
      }
    }
    /* 出城から城へ引き取る道（corps.js 引き取りを進める）。崩れた隊は下の崩れの段が進める */
    if (MAP && c.引き取り && !c.routed) 引き取りを進める(b, c);
    /* 門をくぐる列（上の 門の列を見る）。討って出る・戻る城方 */
    if (MAP && c.side !== b.attacker && (c.門の列 || c.sallied || c.出た門)) 門の列を見る(b, c);
    /* 門をくぐる列の道を辿っているあいだは、守りの下知でも足を止めない（門の外で「持ち場に
       着いた」と止められ、門をくぐれずにいた） */
    const HOLD = (c.order === "待機" || c.order === "守備" || c.order === "転回") && !(c.門の列 && c.門の列.k < c.門の列.道.length);
    // 城内では道順を順に辿る。行き詰まったら次の地点へ進む。
    if (c.wp && c.wp.length && !HOLD) {
      const w0 = c.wp[0];
      const d0 = Math.hypot(w0.x - c.x, w0.y - c.y);
      /* 着いたとするのは、地点とのあいだに塀が無いときだけ。地点の輪（三十歩）は
         塀より厚いので、塀の外から塀の内の地点に「着いた」ことになり、隊は次の
         地点へまっすぐ向かって塀の外を這っていた */
      /* 野の盤では、ここで曲がると次の地点へ向かう筋が淵（深い川）をかすめるなら、まだ着いたとしない（地点そのものから
         なら、かすめない時に限る。道が淵を渡ると決めているなら止めない）。輪の縁で曲がって橋の袂の脇の淵の角へ入り込み、
         出られなくなっていた（遊ぶ人の申し出：「5人組で移動していたところ、川でやはり先に進めなくなります」）。
         地点のすぐそば（六歩のうち）まで来れば着いたとする */
      const 着いた = d0 < (w0.r || 40) && (!MAP || 見通せる(c.x, c.y, w0.x, w0.y))
        && !(!MAP && d0 > 6 && c.wp.length > 1 && 角を切るか(c.x, c.y, w0, c.wp[1]));   // battle/route.js 角を切るか
      if (着いた) { c.wp.shift(); c.stuck = 0; c.lastD = null; }
      else {
        // まったく進めていないときだけ「詰まった」とみなす。
        // 他の隊に阻まれて遅いだけの場合に地点を捨てると、城壁へ突っ込んで動けなくなる。
        /* 「進めていない」は、一刻みに〇.〇四歩より縮まないこと。ただし刻みが〇.〇五秒より細かければ、盤の一秒に〇.八歩
           より縮まないこと（刻みの幅に比べて量る）。もとは刻みの幅に関わらず一刻みに〇.〇四歩と決めていたので、背中越し
           （微速。一刻み〇.〇〇〇七秒）や盤の微速では、浅瀬・森などをふつうに歩む隊まで「詰まった」とされ、八秒で地点を
           捨てて、川の向こうの次の地点へ真っすぐ向かい水際で止まった。〇.〇五秒より粗い刻みは、これまでどおり */
        if (c.lastD != null && d0 > c.lastD - Math.min(0.04, 0.8 * dt)) c.stuck = (c.stuck || 0) + dt;
        else c.stuck = 0;
        c.lastD = d0;
        if (c.stuck > 8) {
          c.stuck = 0; c.lastD = null;
          // 地点を捨てるのではなく、いまの場所から道順を引き直す
          const gt2 = c.gate;
          const re = (MAP && gt2 && !gt2.broken && gateReachable(MAP, gt2))
            ? routeToCastleGate(MAP, gt2, c.x, c.y) : null;
          if (re && re.length) c.wp = re; else c.wp.shift();
        }
      }
      if (c.wp.length) { c.tx = c.wp[0].x; c.ty = c.wp[0].y; }
    }
    /* 射撃の間合い（GDD 8.4）。

       弓と鉄砲の隊は、敵と間を置いて撃つのが本分である。射撃を命じたら、
       隊はその間合いを取りに行く――遠ければ寄り、近すぎれば撃ちながら退く。

       かつては「近すぎたら退く」しか置いていなかった。撃てと命じても、敵が
       射程の外にいれば隊はその場に立ち尽くしたままで、一発も放たなかった
       （遊ぶ側から「射撃コマンドが効いていない」との申し出はこれである）。

       狙いを名指ししてあればその敵へ、していなければいちばん近い敵へ寄る。
       間合いは隊の持つ得物で決まる――弓は百九十歩、鉄砲は百五十歩。
       射手のいない隊に射撃を命じても間合いは取らない（取る意味がない）。

       ただで下がれはしない――後ろ歩きの足は六割で、疲れも常のとおり積もる。
       追う側は必ず追いつける。槍を合わせてしまえば、もう下がれない。 */
    c.後退中 = false;
    if (!城内(c.x, c.y) && c.order === "射撃" && !c.routed && !c.withdraw
      && !c.squads.some((q) => q.engaged)) {
      /* 隊の届き。いちばん遠くまで届く得物に合わせる */
      let 届 = 0;
      for (const q of c.squads) {
        if (q.men <= 0) continue;
        const r = ARM_STATS[q.type].range;
        if (r > 届) 届 = r;
      }
      if (届 > 0) {
        /* 狙いが決まっていればその敵、でなければいちばん近い敵 */
        let 的 = null, nd = 1e9;
        if (c.狙い) {
          const t2 = alive.find((o) => o.id === c.狙い && o.side !== c.side && 塊として立つ(o));
          if (t2) { 的 = t2; nd = Math.hypot(t2.x - c.x, t2.y - c.y); }
        }
        if (!的) {
          for (const o of alive) {
            if (o.side === c.side || !塊として立つ(o)) continue;
            if (c.side === "P" && o.ambush && !o.revealed) continue;   // 見えぬ伏兵は狙えない
            const d2 = Math.hypot(o.x - c.x, o.y - c.y);
            if (d2 < nd) { nd = d2; 的 = o; }
          }
        }
        if (的) {
          const 保ち = 届 * 0.88;                     /* ここに立って撃つ */
          const ux = (c.x - 的.x) / (nd || 1), uy = (c.y - 的.y) / (nd || 1);
          if (nd > 保ち + 10) {
            /* 遠い。撃てる所まで寄る */
            c.tx = clamp(的.x + ux * 保ち, 40, FIELD.w - 40);
            c.ty = clamp(的.y + uy * 保ち, 40, FIELD.h - 40);
          } else if (nd < 保ち * 0.8) {
            /* 近すぎる。撃ちながら後ずさる */
            c.tx = clamp(c.x + ux * 70, 40, FIELD.w - 40);
            c.ty = clamp(c.y + uy * 70, 40, FIELD.h - 40);
            c.後退中 = true;
          }
        }
      }
    }
    /* 背中越しに率いている手勢は、足の慣性と向き直りを実の秒で効かせる（field.js 率いの刻比）。率いていなければ null。
       向きを保つ（hitori/tezei.js 手勢へ下知：写しの手前へ押したとき）なら、向き直らずに前を向いたまま下がる */
    const 率刻 = 率いの刻比(b, c), 向きを保つ = !!(率刻 && c.向きを保つ);
    /* 与平に付く（hitori/tezei.js 手勢へ下知。遊ぶ人の答え：「案Aでいきましょう」）。背中越しに方向キーで与平を歩ませている
       あいだ、手勢は与平の前の陣の所（c.tx）へ寄る。行き先は与平とともに一コマごとに動くので、ふだんの隊のように六歩のうちで
       足を止めず（〇.六歩まで寄る）、残りの隔たりに見合う足（寄せ秒で寄り切る足。隊の足の 倍 まで）で歩む。向きは歩む向きでなく、
       陣の向き（付く.向。写しの前）へ 付く.回り（実の秒で一秒の角）で回る */
    const 付く = 率刻 && c.手勢 && c.与平に付く ? c.与平に付く : null, 歩み出す隔 = 付く ? 0.6 : 6;
    /* 突き崩した相手（上の 割れの秒）の只中を抜ける。突撃の行き先は相手の中どころ（の手前二十歩）なので、着けばそこで
       足が止まり、崩したのに相手の内へ入らなかった（三千・統率八十・武勇八十五の突撃が千五百の守備を六秒で崩しても、
       中どころは二十五歩手前のまま。tests/tsukinuke）。割れているあいだは、行き先を相手の広がりの向こう四十歩に置き直す。
       突き抜けた隊はそこで止まる（次の下知を待つ） */
    /* 抜ける先は、崩した刻に一度だけ決めて覚える（c.突き抜け先）。相手の中どころは押し合いで刻みごとに跳ぶので、
       刻みごとに測り直すと行き先が前後左右へ振れ、隊はその場で足踏みした。相手の組の重心（重x）から測る */
    if (c.chargeT > 0 && c.噛む敵 && 割れている(b, c.噛む敵, c) && !率刻) {
      const o = c.噛む敵;
      if (!c.突き抜け先 || c.突き抜け先.敵 !== o.id) {
        const ox = (o.重x == null ? o.x : o.重x) - c.x, oy = (o.重y == null ? o.y : o.重y) - c.y, od = Math.hypot(ox, oy);
        if (od > 0.5) {
          const 先 = od + (o.広がり || 60) + 40;
          c.突き抜け先 = { 敵: o.id, x: clamp(c.x + (ox / od) * 先, 40, FIELD.w - 40), y: clamp(c.y + (oy / od) * 先, 40, FIELD.h - 40) };
        }
      }
      if (c.突き抜け先) { c.tx = c.突き抜け先.x; c.ty = c.突き抜け先.y; c.wp = null; }
    } else if (c.突き抜け先 && !(c.噛む敵 && 割れている(b, c.噛む敵, c))) c.突き抜け先 = null;
    const dx = c.tx - c.x, dy = c.ty - c.y, dist = Math.hypot(dx, dy);
    if (!(dist > 歩み出す隔) || HOLD || (c.ambush && !c.revealed)) {
      // 止まる隊の足は、すっと止まらず、少しずつ落ちる
      if (c.速) { c.速.x *= Math.max(0, 1 - dt / 0.4); c.速.y *= Math.max(0, 1 - dt / 0.4); }
      c.静止t = (c.静止t || 0) + dt;             // 足を止めている刻（槍衾の条件）
    }
    if (dist > 歩み出す隔 && !HOLD && !(c.ambush && !c.revealed)) {
      c.静止t = 0;
      const terr = TERRAIN[c.門の列 && c.地 === "gate" ? "gateopen" : c.地];   // 列が開けた門は開いた門の足（上の 門の列を見る）
      const avgSpeed = c.squads.length ? c.squads.reduce((s, q) => s + ARM_STATS[q.type].speed * q.men, 0) / Math.max(1, corpsMen(c)) : 30;
      const engaged = c.squads.some((q) => q.engaged);
      const W = WEATHER[b.weather];
      const chg = 突撃の足(c, terr) * (c.reformT > 0 ? 0.55 : 1)    // 突撃中は速く（上の 突撃の足）、陣形替え中は鈍い
        * (率刻 && c.駆け足 ? 2 : 1);   // 背中越しに率いている手勢の駆け足（hitori/tezei.js 手勢へ下知。遊ぶ人の申し出「ダッシュもできません」）
      // 隊が伸びきっていたら足を緩めて組の追いつきを待つ。
      // これをしないと、遅れた組を置き去りにして武将だけが先へ出てしまう。
      let far = 0, nq = 0;
      for (const q of c.squads) {
        if (q.men <= 0) continue;
        nq++;
        const dq = Math.hypot(q.x - c.x, q.y - c.y);
        if (dq > far) far = dq;
      }
      const room = 60 + Math.sqrt(Math.max(1, nq)) * SP * 0.7;
      /* 隊が伸びきっていたら足を緩めて組の追いつきを待つ。
         ただし交戦中は隊が広がるのが当たり前なので、伸びを理由に足を止めない。

         退いている隊も待たせない。槍を合わせていた組は散らばっているので、
         この足かせを掛けると lag が0.12まで落ちる。撤退を命じても這うようにしか
         下がらず、盤の外へ出るまでに何十分もかかっていた。
         退き口とは、隊形を捨てて離れることである。遅れた者は自力で追う。 */
      /* 上司の隊について歩む手勢（hitori/tezei.js 手勢を親に付ける の c.従い）も待たない。十人から三百人の小さな隊で、組は隊に
         ぴたりと付いて追う（下の 追いつき）。待てば、座へ追い付くあいだに隊が組を待って足を落とし、盤の視点で自隊だけが
         遅れて見えた（遊ぶ人の申し出：「盤にしても自隊だけ遅れており変です」） */
      const lag = (engaged || c.withdraw || c.routed || (c.手勢 && c.従い) || 付く) ? 1
        : far <= room ? 1 : far > room * 1.8 ? 0.12 : 0.55;
      /* 隊は、いちばん遅い兵科の足に合わせて進む。

         これまでは兵科の平均（男数で重みをつけたもの）で進んでいた。
         槍三十四・鉄砲三十であれば平均は三十六ほどになり、鉄砲は隊についていけない。
         一度離されたら二度と追いつけず、進むほど隊が伸びて崩れていた。

         行軍とは、遅い者に合わせて歩くことである。
         ただし組み打ちの最中は隊が広がるのが当たり前なので、この縛りは掛けない。 */
      const 生きた組 = c.squads.filter((q) => q.men > 0);
      const 最も遅い足 = 生きた組.length
        ? Math.min(...生きた組.map((q) => ARM_STATS[q.type].speed)) : avgSpeed;
      const 隊の足 = engaged ? avgSpeed : Math.min(avgSpeed, 最も遅い足 * 1.12);
      /* 寄せ道の足（GDD 9.3）。

         城攻めの寄せ手は、城の外を渡るあいだ足を緩める。楯を並べ、隊列を
         整え、矢を防ぎながら寄せるからである。駆けて行けば的になる。

         これを入れないと、盤が広がるほど足も速くなる決まり（fieldScale）の
         せいで、どれだけ遠くに構えても数秒で城門に着いてしまい、
         坂を登ることにも、射かけられることにも意味が無くなる。

         曲輪の中へ入れば常の足に戻る。そこは槍と刀の間合いである。 */
      /* 橋の混み（GDD 8.1）。

         橋は狭い。同じ板の上に幾隊も乗れば、当然つかえる。これまで隊は互いを
         擦り抜けていたので、渡り場に何隊集まろうと誰も待たなかった。それでは
         「橋が混んでいるから瀬を押し渡る」という判断が生まれようがない。

         自分より先に渡っている味方の数だけ足を落とす。押し合いへし合いである。
         実際の土地の野（field.js 実の場）の川は、どこからでも渡れるので、浅瀬では数えない（橋だけ） */
      let 混み = 1;
      if (!城内(c.x, c.y) && (c.地 === "bridge" || (c.地 === "ford" && !実の場)) && dist > 6) {
        let 前 = 0;
        for (const o of alive) {
          if (o === c || o.side !== c.side || o.地 !== c.地) continue;
          if (Math.hypot(o.x - c.x, o.y - c.y) > 130) continue;
          if (Math.hypot(c.tx - o.x, c.ty - o.y) < Math.hypot(c.tx - c.x, c.ty - c.y)) 前++;
        }
        if (前) 混み = Math.max(0.3, 1 - 前 * 0.3);
      }
      let 寄せ道 = 1;
      if (城内(c.x, c.y) && c.side === b.attacker && !engaged && !c.withdraw && !c.routed) {
        const o = MAP.layers[0];
        const 外 = !inLayer(MAP, o, c.x, c.y, MAP.t + o.masu + MAP.t + 8);
        if (外) 寄せ道 = 0.6;
      }
      /* 突き崩した相手の只中を抜けるときは、噛み合っていても足を七割残す（上の 割れている）。槍が主の隊が構えているときは
         足を落とす（上の 構えの足。噛み合ってからは、足はもう止まっている） */
      const 突き抜け中 = !!(c.噛む敵 && 割れている(b, c.噛む敵, c));
      const 槍が主 = (c.槍組数 || 0) >= (c.立つ組数 || 1) * 0.4;
      /* 坂の足（field.js 坂の足。実際の土地の野だけで効く）。歩む向きの前後四十歩の傾きで測る */
      const 坂 = 坂の足(c.x, c.y, dx / dist, dy / dist, 40);
      const v0 = 隊の足 * 坂 * fieldScale() * (b.足の手加減 || 1) * 水馴れの足(c, c.地, terr.speed, b) * W.speed * chg * (engaged ? (突き抜け中 ? 0.7 : 0.35) : 1)
        * (c.構え && 槍が主 && !engaged && !率刻 ? 構えの足 : 1)
        * (0.6 + c.morale / 250) * (1 - c.fatigue / 240) * lag * 寄せ道 * 混み
        * (c.後退中 ? 0.62 : 1) * (向きを保つ ? 0.6 : 1)
        /* 背中越しに率いている手勢が詰まった向きへ押すときの押し込み（hitori/tezei.js 手勢へ下知 の c.押し込み）と、盤で上司の
           隊について歩む手勢の追い付き（hitori/tezei.js 手勢を親に付ける の c.追い付き）。遊ぶ人の申し出：「敵と戦うと
           プレイヤー自体が身動きできなくなったり」「盤にしても自隊だけ遅れており変です」 */
        * (率刻 && c.押し込み > 0 ? c.押し込み : 1) * ((c.手勢 || c.上司に付く) && c.従い && c.追い付き > 0 ? c.追い付き : 1);   // 追い付きは、背中越しで静まって付いて歩むときも。組下の組（hitori/kumishita.js）も
      /* 与平に付く手勢（上の 付く）は、陣の所までの隔たりを 付く.寄せ秒（実の秒）で寄り切る足に抑える（陣の所の手前で
         ゆるやかに止まる）。遅れていれば 付く.倍 まで足を上げて追い付く */
      const v = 付く ? Math.min(v0 * (付く.倍 || 1), dist / Math.max(1e-6, (付く.寄せ秒 || 0.35) * 率刻)) : v0;
      /* 行き過ぎない（GDD 8.3）。

         歩幅を残りの隔たりで頭打ちにしていなかった。足は毎秒三十歩ほど、刻みは
         〇.二秒であるから一歩が六歩ぶん。止まる幅（六歩）とちょうど同じ寸法なので、
         隊は的を飛び越しては引き返し、その場で前後に揺れていた。実測では、城攻めで
         隊の動きの三六％が前と逆であった。組は隊に付いて動くので、揺れは隊のぶんだけ
         そのまま組へ伝わる。残りの隔たりを超えて踏み出さないようにする。 */
      /* 足取りの慣性（GDD 8.3）。

         隊には幾つもの力が掛かる――下知の引き、味方との押し合い、壁の押し返し、
         門の順番待ち。これらが毎瞬入れ替わるので、隊はその場で前後に振れていた。
         軍勢は独楽ではない。いま進んでいる向きは、次の瞬間も残る。

         望む足を、いまの足へ半秒ほどかけて寄せる。相反する下知は打ち消し合う前に
         鈍り、隊は滑らかに向きを変える。 */
      let 望x = (dx / dist) * v, 望y = (dy / dist) * v;
      /* 触れ合った敵の中へは踏み込まない（GDD 8.3）。

         塊と塊が触れたあとも「敵の中どころへ進め」と足を出し続けると、
         重なりを解く押しと下知の引きとが一歩ごとに殴り合い、隊はその場で
         前後に震える（測ると、隊の動きの三八％が前と逆になった）。

         触れたらそこが戦の線である。敵へ踏み込む成分は落とし、横へ回る
         成分だけを残す。押して地を得るのは足ではなく、押し合いの勝ち負けで
         決まる（下の「敵の隊とはすれ違わない」）。 */
      /* 睨み合いのまま時を過ごさない（GDD 8.3）。

         触れ合いの留めは、塊が重ならぬためのものである。ところが下知を受けて
         攻めかかった隊が、触れたきり槍も合わせずに立ち尽くしては、戦にならない。
         攻めの下知を受け、敵がすぐそこに居るのに、しばらく一組も噛み合わぬなら、
         留めを解いて押し通る。 */
      /* 留めを解くのは、攻めの下知のときだけではない（GDD 8.3）。

         もとは「接戦・突撃・前進」の三つだけを数えていた。ところが行き先の
         ある隊は、下知が何であれ、触れたまま立ち尽くしては困る。采配が道を
         引いて「移動」と命じた隊が、川向こうの敵と触れ合ったまま足を止め、
         そのまま日が暮れた戦があった（八隊の野で、味方の最後の一隊が九百秒
         一歩も動かず引き分けになった）。

         留めは塊が重ならぬためのものであって、隊を縛るためのものではない。
         行き先を持つ隊がしばらく一組も噛み合わぬなら、どの下知であれ押し通る。
         足を止める下知（待機・守備・転回・射撃）は、そもそも行き先を持たない。 */
      const 止まる下知 = c.order === "待機" || c.order === "守備"
        || c.order === "転回" || c.order === "射撃";
      /* 端の一組二組が噛んだだけ（噛み合いの割が 線の割 に満たない）も、睨み合いに数える。そこで足を止めたままだと、
         隊の体は槍の届かぬ所に立ち尽くし、二組だけが斬り結ぶ膠着になった（千五百二隊が千五百を正面と斜めから
         抑えた盤で、五十秒から後、三隊とも一人も討たれず百二十秒が過ぎた） */
      if (!止まる下知 && c.接敵 && (c.噛み割 || 0) < 線の割) {
        c.睨み = (c.睨み || 0) + dt;
      } else c.睨み = 0;
      /* 背中越しに率いている手勢（上の 率刻）は、塊どうしの触れ合いでは足を止めない。塊の広がりで測る触れ合いは、手勢の兵と
         敵の兵とのあいだに二十m ほど残すので、手勢の兵の槍が届かなかった。手勢は、兵と兵とが槍の間合いまで寄ったところで
         止める（hitori/senaka.js 手勢の突き合い が c.詰まり を書き、hitori/tezei.js 手勢へ下知 が前へ出るのを止める）。
         中どころが重なるのは、下の段で、これまでどおり許さない */
      /* 塊として噛み合っている相手（上の 噛み止めの割）。接敵（席の差し渡しで測る触れ合い）が外れていても、こちらを触れた敵とする */
      const 噛む敵 = !率刻 && c.噛む敵 && c.噛み止め && !割れている(b, c.噛む敵, c) ? c.噛む敵 : null;
      const 触れた敵 = 率刻 || (c.睨み || 0) > 6 ? null : (c.接敵 || 噛む敵);
      let 噛み縛り = false;                      // 噛み合っている相手へ踏み込もうとした（横へも回らない。上の 噛みの粘り秒）
      if (!城内(c.x, c.y) && 触れた敵) {
        for (const o of alive) {
          if (o.side === c.side || !塊として立つ(o)) continue;
          if (割れている(b, o, c)) continue;                       // 突き崩した相手は、抜ける（上の 割れの秒）
          const ex = o.x - c.x, ey = o.y - c.y, ed = Math.hypot(ex, ey);
          if (ed < 0.5 || ed > 460) continue;
          const ux = ex / ed, uy = ey / ed;
          const 噛む = 噛む敵 === o;
          if (!噛む && ed > 触れる隔たり(c, o, ux, uy) + 6) continue;      // まだ触れていない（噛み合っている相手は、差し渡しによらず触れている）
          /* 槍がまだ届かぬなら、足は止めない（懐の窪みへ入る。上の押し合いと同じ理）。
             中どころが重なるほど近ければ、そこで止まる。噛み合っている相手の懐へは入らない */
          if (!噛む && ed > 触れ隙 * 1.5
              && (c.組の最近 == null ? Infinity : c.組の最近) > 噛み間 * 1.4
              && (o.組の最近 == null ? Infinity : o.組の最近) > 噛み間 * 1.4) continue;
          const 沿 = 望x * ux + 望y * uy;
          if (沿 > 0) { 望x -= 沿 * ux; 望y -= 沿 * uy; if (噛む) 噛み縛り = true; }
        }
        /* 噛み合っている相手の向こうに行き先がある隊は、横へも回らない（上の 噛みの粘り秒）。

           前へ出る成分を落とすだけでは、残った横の成分で相手の前を滑り、重なりを解く押しに流されて脇から
           抜けた。槍を合わせている最中に、隊は相手の脇へ歩いて回り込めない。行き先が後ろや横（前へ出る成分が
           無い）なら、退く・離れるのは、これまでどおりできる */
        if (噛み縛り) { 望x = 0; 望y = 0; }
        /* 触れたら、そこで足を止める（GDD 8.3）。

           前へ出る成分を落としただけでは、残った横の成分で敵の前を滑って歩く。
           滑るたび「行き先」の向きが変わるので隊は斜を向き、押し合いに流されては
           また向き直る――当たったはずの二隊が、互いの前で踊るように見える。

           塊と塊が触れたら、そこが戦の線である。横へ回るのは、そう下知された
           ときだけでよい（行き先が明らかに横にあるなら、この段は通らない）。 */
        if (触れた敵 && Math.hypot(望x, 望y) < v * 0.34) { 望x = 0; 望y = 0; }
      }
      /* 睨みで足止めを解いたあとでも、中どころが重なるのは許さない（GDD 8.3）。

         上の足止めには二つの逃げ道がある。槍がまだ届かぬうち（懐の窪みへ
         入るため）と、睨みが六秒続いたとき（届かぬ相手の前で凍りつかぬため）
         である。どちらも要るものだが、そのあいだ寄せ手は相手の只中まで歩ける。

         両軍とも寄せ合っているうちは、互いに押し合って釣り合うので目立たない。
         片方が持ち場を守って動かぬと、押し戻されるそばから寄せ手が行き先へ
         向かい直し、中どころが一歩まで重なった――高みを守らせるようにして
         初めて表に出た（tests/butsukari 一）。

         懐へ入るのも、睨みを解くのも、触れ隙の一.五倍までである。そこから先は、
         どんな理由があろうと塊は塊を通り抜けない。 */
      if (!城内(c.x, c.y)) {
        const 中の限り = 率刻 ? 触れ隙 * 0.6 : 触れ隙 * 1.5;          // 率いている手勢は十一歩まで（上の 率刻）
        for (const o of alive) {
          if (o.side === c.side || !塊として立つ(o)) continue;
          if (割れている(b, o, c)) continue;                       // 突き崩した相手の只中は抜ける（上の 割れの秒）
          const ex = o.x - c.x, ey = o.y - c.y, ed = Math.hypot(ex, ey);
          if (ed < 0.01 || ed > 中の限り) continue;
          const ux = ex / ed, uy = ey / ed;
          const 沿 = 望x * ux + 望y * uy;
          if (沿 > 0) { 望x -= 沿 * ux; 望y -= 沿 * uy; }
        }
      }
      const 速 = c.速 || { x: 望x, y: 望y };
      /* 向きを変えるのに要る間は、おおよそ一秒弱。千の兵が一度に向き直れはしない。
         背中越しに率いている手勢（十人から三百人）は、実の秒で〇.二秒。盤で上司の隊について歩む手勢は〇.一二秒（小さな隊が
         座へ向き直るのに一秒かけると、向き直るあいだ足が半ばまで落ち、そのうえ前の向きへ流れて、自隊だけが遅れて見えた。
         値は仮） */
      const 寄せ = Math.min(1, dt / (率刻 ? 0.2 * 率刻 : c.手勢 && c.従い ? 0.12 : 0.9));
      速.x += (望x - 速.x) * 寄せ; 速.y += (望y - 速.y) * 寄せ;
      c.速 = 速;
      const 速さ = Math.hypot(速.x, 速.y) || 1;
      const 歩 = Math.min(速さ * dt, dist);
      const mvx = (速.x / 速さ) * 歩, mvy = (速.y / 速さ) * 歩;
      // 城壁と閉じた門は通れない。ぶつかったら壁沿いに滑る。
      /* 「すでに水の中か」は、踏み場の判じ（c.地）ではなく足元の一点で見る。
         踏み場の判じは岸寄りや細い川では「平地」と出るので、淵に立つ隊が
         どちらの岸へも一歩も踏み出せなくなっていた。 */
      const 足元 = terrainAt(c.x, c.y) === "deep" ? "deep" : c.地;
      const 元x = c.x, 元y = c.y;
      /* 破れていない敵の柵も踏めない（saku.js 柵を踏めるか。壁と同じく沿って滑る）。代表点は陣の前列にあるので、
         柵に当たるのはまず代表点である。突撃していれば、ここで突撃が止む（騎馬の組は列が削れる。saku.js 突撃を阻む） */
      if (c.chargeT > 0) { const 柵s = 柵を挟む(c.x, c.y, c.x + mvx, c.y + mvy, c.side); if (柵s) 突撃を阻む(b, c, null, 柵s); }
      const 踏める = (nx, ny) => passableFor(c, b, nx, ny) && 淵を踏めるか(c, b, nx, ny, 足元) && 柵を踏めるか(c, nx, ny);
      if (踏める(c.x + mvx, c.y + mvy)) { c.x += mvx; c.y += mvy; }
      else if (踏める(c.x + mvx, c.y)) c.x += mvx;
      else if (踏める(c.x, c.y + mvy)) c.y += mvy;
      else if (!城内(c.x, c.y) && terrainAt(c.x + mvx, c.y + mvy) === "deep") {
        /* 淵の縁を伝う（遊ぶ人の申し出：「川を橋などから渡らず川の中腹を渡ったりして止まり、そのまま動かなくなる」）。前が淵で、
           縦横に滑っても淵なら、行き先へ寄る向き（左右三十度・六十度）のうち踏める所へ出る。道は橋の袂へ向かっていても、袂の
           角の淵に前を塞がれて一歩も出られず、水際で四十秒ほど立ち尽くしたのち淵を押し渡っていた。行き先へ寄らない向き
           （横や後ろ）へは出ない（岸をさまよわない） */
        for (const a of [0.52, -0.52, 1.05, -1.05]) {
          const ca = Math.cos(a), sa = Math.sin(a), nx = mvx * ca - mvy * sa, ny = mvx * sa + mvy * ca;
          if (踏める(c.x + nx, c.y + ny)) { c.x += nx; c.y += ny; break; }
        }
      }
      c.歩いた幅 = Math.hypot(c.x - 元x, c.y - 元y);       // この刻に自分の足で進んだ幅（下の「持ち場の元」）
      /* 「進めた」は、実際に足が出たかで判ずる。横へ滑るだけで零歩でも進んだことに
         していたので、水際に立ち尽くしたまま足止めを数えられなかった。 */
      const 進めた = Math.hypot(c.x - 元x, c.y - 元y) > 歩 * 0.25;
      /* 水際で足が止まったなら、渡ると決める（GDD 8.1）。

         淵を厭うのはよいが、行き先が川の向こうにあって渡り場への道も引けなければ、
         隊は岸に立ち尽くすほかなくなる。それでは戦にならない。二秒のあいだ一歩も
         進めず、その足止めが水のせいであるなら、そこで腹を決めて押し渡る。
         決めて渡るのだから、足も隊列も落ちるのは承知の上である。 */
      /* 渡ると腹を決めるのは、水際で足を止めた隊すべてである。

         もとは委ねた隊を除いていた。采配には渡り場を探す目がある（ai.js の
         寄せ道・橋待ち・奇襲の渡河）から、水際で待てばよい、という理屈である。
         ところがその目は寄せ手にしか付いていない。受け手の隊が道さがしの末に
         水際へ出ると、渡るとも退くとも決められぬまま、そこで固まった。実測では、
         八隊の野で敵の一隊が川の縁に九百秒立ち尽くし、両軍が触れぬまま日が
         暮れて引き分けになった。

         委ねたか否かは、腹の決め方とは関わりがない。足が出ぬまま時が過ぎたなら、
         渡るか退くかを決めねばならぬ――それはどの隊にも等しく要ることである。
         待つ長さは知略で変わるので、渡り場を探せる将ほど遅く決める。 */
      /* 背中越しに遊ぶ人が手勢を率いて、方向キーで淵へ押しているなら（hitori/tezei.js 手勢へ下知 の 下知.様「動く」）、
         押し続けた実の秒が 押して淵へ入る秒 に届けば入る（遊ぶ人の申し出：「5人組で移動していたところ、川でやはり先に
         進めなくなります」。与平が一人のときは淵でも這うように渡れた（hitori/senaka.js 地の足）のに、手勢を率いると
         淵の手前で止まり、腹を決めるまでの二十四秒から八十秒は、背中越しの微速では実の十分から三十分にあたった）。
         率いるときの将は遊ぶ人で、押して入るのが「決めて入る」ことにあたる。岸に沿って滑っていても、押した向きの
         前が淵なら数える（斜めに押して滑るあいだに数えが戻って、いつまでも入れないことのないように） */
      const 押して淵へ = !!(率刻 && c.手勢 && c.下知 && c.下知.様 === "動く");
      if (!城内(c.x, c.y) && (!進めた || 押して淵へ) && !c.押し渡る && terrainAt(元x + mvx, 元y + mvy) === "deep") {
        c.水際 = (c.水際 || 0) + dt;
        /* 待つ長さは知略で変わる。ものを知らぬ将ほど早く焦れて水へ入る、のではない。
           逆である――渡り場を探して回るだけの才があるかどうかで、腹を決めるまでの
           長さが変わる。知略の高い将は先に別の道を探し、それでも駄目なら渡る。 */
        const 待つ = 押して淵へ ? 押して淵へ入る秒 * 率刻 : 24 + Math.max(0, 80 - (c.gen.wit || 55)) * 0.7;
        if (c.水際 > 待つ) {
          c.押し渡る = b.t + 120; c.水際 = 0;
          b.log.push({ t: b.t, text: `${c.gen.name}隊は渡り場を待たず、淵を押し渡る。` });
        }
      } else if (進めた) c.水際 = 0;
      /* 淵の窪みから回り出る（遊ぶ人の申し出：「5人組で移動していたところ、川でやはり先に進めなくなります。盤の視点でも
         同じです」）。道（c.wp）を辿る隊と、上司の隊について歩む手勢は、行き先へ淵を通らずに行けるはずである。それでも
         前が淵で足が止まるのは、曲がるときの足の慣性（向き直りに盤の一秒ほど）で筋から外れ、橋の袂の脇の岸と淵の角とに
         挟まれた窪みへ入り込んだときで、行き先へ寄るどの向きも淵になる。盤の刻みが〇.〇五秒なら一歩が大きく細い淵を
         跨ぎ越していたが、背中越しや盤の微速では一歩が細かく出られなかった。そこで、前が淵で盤の〇.〇四秒足が止まれば、
         いまの所から行き先の地点まで、まわりだけを細かい升で探して淵を通らない回り道を引き、道の頭に挟む（battle/route.js
         細かく回る。盤の〇.五秒に一度まで）。道を持たない隊（行き先が川の向こうで、渡り場を探していない）は、これまで
         どおり腹を決めて押し渡るまで待つ。城の盤では回らない（回り道は淵だけを避け、塀や堀を見ないので） */
      if (!MAP && !城内(c.x, c.y) && !進めた && !c.押し渡る && !押して淵へ && terrainAt(元x + mvx, 元y + mvy) === "deep"
          && ((c.wp && c.wp.length) || (c.手勢 && c.従い))) {
        c.淵詰まり = (c.淵詰まり || 0) + dt;
        if (c.淵詰まり > 0.04 && b.t - (c.淵回り刻 == null ? -9 : c.淵回り刻) > 0.5) {
          c.淵回り刻 = b.t; c.淵詰まり = 0;
          const 的 = c.wp && c.wp.length ? c.wp[0] : { x: c.tx, y: c.ty, r: 8 };
          if (terrainAt(的.x, 的.y) !== "deep") {
            const 回り = 細かく回る({ x: c.x, y: c.y }, 的);
            if (回り && 回り.length) {
              c.wp = [...回り.map((p) => ({ x: p.x, y: p.y, r: 繕いの輪, 回り: true })), ...(c.wp && c.wp.length ? c.wp : [{ ...的, 末: true }])];
              c.tx = c.wp[0].x; c.ty = c.wp[0].y; c.stuck = 0; c.lastD = null;
            }
          }
        }
      } else if (進めた) c.淵詰まり = 0;
      /* 壁に突き当たったら、押し返さずに壁沿いへ滑らせる（GDD 8.3 / 9.3）。

         もとは壁から遠ざかる向きへ押し返していた。城内は壁だらけであるから、
         行き先へ引く力と押し返す力が一歩ごとに殴り合い、隊はその場で前後に震えた。
         実測した震えは、押し返し四.五歩と下知五.七歩がぴたりと交互に出る形で、
         一折り返しあたり十八歩――遊ぶ側の目には「隊が小刻みに震える」と映る。

         壁は押し返すものではない。突き当たったなら、壁に沿って行き先へ近いほうへ
         滑る。壁の中へ埋まってしまったときだけ、外へ押し出す（これは救いである）。 */
      if (MAP && !進めた) {
        if (!passable(c.x, c.y)) {
          // 壁の中に埋まっている。城の中心から遠ざかる向きへ押し出す
          const ox = c.x - MAP.cx, oy = c.y - MAP.cy, od = Math.hypot(ox, oy) || 1;
          for (let k = 1; k <= 12; k++) {
            const nx3 = c.x + (ox / od) * k * 14, ny3 = c.y + (oy / od) * k * 14;
            if (passable(nx3, ny3)) { c.x = nx3; c.y = ny3; break; }
          }
        }
        /* 壁に突き当たっただけなら、押しも滑りもしない。待つ。

           押し返せば下知と殴り合って震え、滑らせれば行き先の僅かな揺れで左右へ
           振れる（測ると、押し返しで一折り返し十八歩、滑らせて二十三歩）。
           突き当たったなら、そこで足を止めるのが理に適う。行き先へ届かぬままなら
           「詰まった」と数えられ、道順が引き直される（上の c.stuck）。 */
      }
      if (c.chargeT > 0 && b.fx.length < 160 && Math.random() < dt * 6 && (c.side === "P" || c.seen)) {
        b.fx.push({ k: "dust", x: c.x - Math.cos(c.facing) * 14, y: c.y - Math.sin(c.facing) * 14, t: 0, life: 0.7 });
      }
      /* 水飛沫。川の中を進む組の足元から上がる（GDD 8.1）。

         川は足を三割に落とし、陣形を十四も削る。その重さが盤の上から読めなかった。
         泥濘を漕いでいるのだと目で分かれば、渡り場を選ぶ手が生きてくる。 */
      if (b.fx.length < 200 && (c.side === "P" || c.seen)) {
        for (const q of c.squads) {
          if (q.men <= 0) continue;
          const t2 = q.地;
          if (t2 !== "ford" && t2 !== "deep" && t2 !== "moat" && t2 !== "ogawa") continue;
          if (Math.random() > dt * (t2 === "deep" ? 2.4 : 1.8)) continue;
          if (実の場 && 実の場.水際(q.x, q.y) > 6) continue;        // 実際の土地の野では、岸の帯では上げない（流れの上だけ）
          b.fx.push({ k: "splash", x: q.x + (Math.random() - 0.5) * 12, y: q.y + (Math.random() - 0.5) * 8,
            t: 0, life: 0.5 + Math.random() * 0.25, big: t2 === "deep" });
        }
      }
      // 疲労：移動・登坂・渡渉・悪天候で増える（GDD 8.8）
      /* 噛み縛り（上の 噛みの粘り秒）で足を止めた隊には積まない。行き先が相手の向こうにあるのでこの歩みの段に入るが、
         一歩も歩いていない。歩いた扱いで積むと、当たった側だけ斬り結びの疲れに歩く疲れが重なり（一秒に一.一のところ
         一.六五）、千五百対千五百の正面でも当たった側が六十秒で疲れ切った（tests/sokumen 三）。噛み合っていない隊の
         積み方は変えない（川岸や行列で足が止まる隊の疲れは、これまでどおり） */
      if (進めた || !噛み縛り) c.fatigue = Math.min(100, c.fatigue + (0.55 + (1 / Math.max(0.1, terr.speed * 坂) - 1) * 0.5) * W.fatigue * (c.chargeT > 0 || (率刻 && c.駆け足) ? 1.8 : 1) * dt);
      /* 歩けば、歩く方へ向き直る。ただし槍を合わせている隊は向きを変えない。

         噛み合った隊は押し合いで持ち場から押し出され、持ち場へ戻ろうと歩く。
         その歩みに向きを付き合わせると、横腹を噛まれた隊が押し戻されるついでに
         敵のほうへ向き直ってしまう。兵がそちらへ顔を向けるのはよいが、陣ごと
         向き直るには「転回」の下知が要る（tests/sokumen.cjs）。 */
      /* 背中越しに率いている手勢は、実の秒で一秒に二.四（九十度をおよそ〇.七秒。値は仮）。向きを保つなら向き直らない */
      if (!c.squads.some((q) => q.engaged) && !向きを保つ && !付く) {
        const want = Math.atan2(dy, dx);
        const diff = ((want - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const 回 = 率刻 ? 2.4 * (c.統率の効き ? c.統率の効き.回り : 1) / 率刻 : 1.4;   // 率いている手勢は統率で遅くなる（hitori/tezei.js 統率の効き）
        c.facing += clamp(diff, -回 * dt, 回 * dt);
      }
      c.faceTo = null;
    } else if (c.faceTo != null) {
      /* その場で向きだけ変える。統率が高いほど早く据わる。

         回頭のあいだは、陣の向きも隊の向きに合わせて回す。こうしないと駒だけが
         回り、陣形は元の向きに伸びたまま――「押した方角へ陣形が向く」ことに
         ならない（corps.js の placeSquads を参照）。 */
      const diff = ((c.faceTo - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const rate = 率刻 ? 2.0 * (c.統率の効き ? c.統率の効き.回り : 1) / 率刻 : 0.45 + (c.歩みの統率 != null ? c.歩みの統率 : c.gen.lead) / 130;     // 率いている手勢は実の秒で（上の 率刻）。統率の効きを掛ける。盤で上司について歩む手勢は上司の統率で（hitori/tezei.js 歩みの統率）
      if (Math.abs(diff) < 0.05) {
        c.facing = c.faceTo; c.faceTo = null;
        c.陣向き = c.facing;
        if (c.order === "転回") { c.order = "待機"; c.tx = c.x; c.ty = c.y; }
      } else {
        c.facing += clamp(diff, -rate * dt, rate * dt);
        c.陣向き = c.facing;
        for (const q of c.squads) q.cohesion = Math.max(0, q.cohesion - 1.3 * dt);
      }
    }
    /* 横撃に気づいて向き直る（上の 横撃の気づき秒。遊ぶ人の申し出：「側面等であれば気づくのが遅れるとしても、そっちに向けて
       攻撃を行う」）。噛まれている組の過半が横や後ろから噛まれていて（乱れ）、気づきの秒が過ぎたら、転回の下知を待たずに
       陣ごとその相手へ向き直る。足は転回と同じ（統率で速い）。向き直るあいだ隊列は削れる。正面にも敵を抱えている隊
       （乱れが八割五分に届かない）は陣を回さない――兵だけが横を向く（組の向き の段）。背中越しに率いている手勢は除く */
    /* 陣ごと向き直るのは、横・後ろから噛んでくる相手が隊として掛かってきたとき（横から噛まれている組が、生きている組の
       一割五分、少なくとも二組）。脇で噛みついた小勢（討って出た千五百の翼に、崩れかけの百四十人が噛んだ）に陣を回すと、
       翼の組の席が塀の裏へ回って門へ戻れなくなった（tests/demon 二）。小勢へは組だけが顔を向けて討つ。門をくぐる列の
       あいだ（門の列）も回さない */
    const 横撃の組 = c.横撃元 && c.横撃刻 && c.横撃刻[c.横撃元.id] ? (c.横撃刻[c.横撃元.id].組 || 0) : 0;
    const 要る横撃 = Math.max(2, Math.ceil((c.立つ組数 || c.squads.filter((q) => q.men > 0).length) * 0.15));
    /* 相手は塊として立っていて（崩れて逃げる残りを追い斬りする組は、横から噛んでいる数に入っても相手ではない）、
       兵がこちらの一割はあること。値は仮 */
    const 横撃の相手 = !!(c.横撃元 && 塊として立つ(c.横撃元) && corpsMen(c.横撃元) >= corpsMen(c) * 0.1);
    if (!率刻 && !c.routed && !c.withdraw && !c.門の列 && 横撃の相手 && (c.乱れ || 0) >= 0.85 && 横撃に気づいた(b, c, c.横撃元)
      && 横撃の組 >= 要る横撃 && c.squads.some((q) => q.engaged)) {
      const f = c.横撃元;
      const ax = c.gx == null ? c.x : c.gx, ay = c.gy == null ? c.y : c.gy;
      const fx = f.gx == null ? f.x : f.gx, fy = f.gy == null ? f.y : f.gy;
      if (Math.hypot(fx - ax, fy - ay) > 0.5) {
        const want = Math.atan2(fy - ay, fx - ax);
        const diff = ((want - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        /* 槍を合わせながらの向き直りは、転回の下知の四割の足（統率七十で九十度に四秒あまり）。値は仮 */
        const rate = (0.45 + (c.歩みの統率 != null ? c.歩みの統率 : c.gen.lead) / 130) * 0.4;
        if (Math.abs(diff) > 0.05) {
          c.facing += clamp(diff, -rate * dt, rate * dt);
          c.陣向き = c.facing;
          c.向き直り刻 = b.t;                                   // 衾は、向き直ってすぐには組めない（衾の段）
          for (const q of c.squads) q.cohesion = Math.max(0, q.cohesion - 1.3 * dt);
        }
      }
    }
    /* 与平に付く手勢（上の 付く）は、歩んでいても止まっていても、陣の向き（写しの前）へ回る。組が一つなら陣の向きも
       ともに回す（組が二つ以上なら、陣の組み直しは hitori/tezei.js が〇.六秒に一度まで行う） */
    if (付く && 付く.向 != null) {
      const diff = ((付く.向 - c.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const 回 = (付く.回り || 2.4) / 率刻;
      c.facing += clamp(diff, -回 * dt, 回 * dt);
      if (c.squads.filter((q) => q.men > 0).length <= 1) c.陣向き = c.facing;
    }
    placeSquads(c, false);
    // 「移動」は行き先へ進む命令。近くの敵に食いつくのは接戦・突撃・前進・射撃のとき。
    // 移動でも敵を追わせると、指示した場所へ着かずに流れていってしまう。
    // 「移動」は行き先へ進む命令。近くの敵に食いつくのは接戦・突撃・前進・射撃のとき。
    const aggressive = c.order === "接戦" || c.order === "突撃" || c.order === "前進" || c.order === "射撃";
    const 流 = MAP ? 隊の流れ(c) : null;              // 城の盤だけ（下の 回り先）
    const 曲輪の内 = (x, y) => MAP.layers.some((L) => inLayer(MAP, L, x, y));
    const 将は内 = 流 ? 曲輪の内(c.x, c.y) : false;
    /* 持ち場の元（GDD 8.3）。

       組の持ち場（席）は、隊の代表点から直に測っていた。ところが斬り結ぶ隊の代表点は細かく
       跳ぶ。兵の重心へ引き戻す縄は、槍が合った刹那に長いものから短いものへ替わり、外へ出た
       ぶんを一刻みで引き戻す（稲葉山城下の野戦を〇.〇〇四秒で刻むと、一刻みに六・十一・
       十七・二十一・十七歩と続けて跳んだ）。重なった敵を押し戻す決まりは、重なりの六割を
       一刻みで解く（触れ合う隔たりの帯が替わった刻に、一息に六歩、十二歩）。そのたび席が
       丸ごと跳び、組は二.四倍の駆け足でそれを追う。遊ぶ側の申し出は「隊が四方八方に瞬間
       移動というか、あっちこっちに動き回っていて変」であった。いちばん遅い速さ（微速）で
       寄って見ると、斬り結ぶ脇を組が滑るように走り回る。

       代表点の理（縄・押し戻し・足の止め方）には手を付けない。跳ぶのを嫌って縄を少しずつ
       引くようにすると、代表点が敵の前面の手前に留まり、正面から当たった二隊の噛み合いが
       半分に減った（tests/nirami 一の盤を十通りにずらして、延べ二千十六が九百五十五）。
       戦の中身まで変えてしまう。

       席を測る元の点を、代表点とは別に持つ。代表点が一刻みに動いた幅のうち、騎馬の足で
       歩ける幅までは、同じだけ動く（行軍も、押し合いで地を得るのも、これまでどおり）。
       それを超えたぶん――歩いたのではなく跳んだぶん――は、一秒の遅れで追う。盤を粗く刻む
       速い進みでは、跳びも一刻みで歩ける幅に収まるので、席はこれまでと寸分違わない
       （〇.二秒刻みで回す tests/sokumen は、この点を入れる前と後で数字が一つも変わら
       なかった）。遅い速さほど、跳びが均される。

       城の内は持ち場を門で決めており、崩れた隊・退く隊は走るので、代表点そのままとする。
       同じ野戦（十八隊・八秒・〇.〇〇四秒刻み）で、組が刻みごとに向きを取り替えて行きつ
       戻りつする数は、二万四千から数百へ減った。 */
    {
      const 前x = c.席前x == null ? c.x : c.席前x, 前y = c.席前y == null ? c.y : c.席前y;
      c.席前x = c.x; c.席前y = c.y;
      if (c.席x == null || 城内(c.x, c.y) || c.routed || c.withdraw) { c.席x = c.x; c.席y = c.y; }
      else {
        /* 歩ける幅は、騎馬の足と、隊がこの刻に自分の足で進んだ幅の一倍半の、大きいほう。
           突撃の隊は騎馬の足より速い（一.三五倍から、騎馬ばかりなら一.七倍。上の 突撃の足）。騎馬の足だけで限ると、突撃のあいだ席が
           代表点から遅れ続ける（騎馬ばかりの隊を〇.〇〇四秒刻みで突撃させると、席が代表点の
           九十歩あまり後ろに残った）。隊が自分の足で進んだぶんは跳びではないので、席も
           そのまま進める。 */
        let mx = c.x - 前x, my = c.y - 前y;
        const 動 = Math.hypot(mx, my);
        const 幅 = Math.max(持ち場の歩ける足 * fieldScale() * dt, (c.歩いた幅 || 0) * 1.5);
        if (動 > 幅) { mx *= 幅 / 動; my *= 幅 / 動; }
        c.席x += mx; c.席y += my;
        const 寄 = 1 - Math.exp(-dt / 持ち場の粘り秒);
        c.席x += (c.x - c.席x) * 寄; c.席y += (c.y - c.席y) * 寄;
        // 配り直しや盤の縁の留めで代表点が大きく移ったら、追わずに据え直す
        if (Math.hypot(c.x - c.席x, c.y - c.席y) > 持ち場の離れの限り) { c.席x = c.x; c.席y = c.y; }
      }
    }
    const 元x = c.席x, 元y = c.席y;
    /* 生きている組のいちばん前の列（座席）。前列が討たれたら、次の列が前列として戦の線に出る（下の 前列か）。
       もとは座席の y を決め打ちで見ていたので、前の二列が討ち取られると残りの列は席に留まり、槍が届かぬまま
       睨み合いになった（千五百対千五百を正面から当てると、二十秒で双方の前列が消えて前と前とが四十歩空き、
       縛りの切れた隊が脇から抜けた。tests/tsukinuke） */
    let 最前座 = Infinity;
    for (const q of c.squads) if (q.men > 0 && q.座席 && !q.reserve && ARM_STATS[q.type].range === 0 && q.座席.y < 最前座) 最前座 = q.座席.y;
    if (!Number.isFinite(最前座)) 最前座 = 0;
    for (const q of c.squads) {
      let targetX = 元x + q.slotX, targetY = 元y + q.slotY;
      const st0 = ARM_STATS[q.type];
      /* 前列は戦の線を作る（GDD 8.3）。

         これまで組は、めいめい「いちばん近い敵」へ寄っていた。斜めに向かい合う
         二つの隊では、組が思い思いの方角へ食いつくので、前列は線ではなく
         幾つもの塊になり、間に隙が空く。空いた隙へ後ろの組が吸い込まれ、
         また引き戻される――遊ぶ側の目には、当たる前から弾き合っているように映る。

         塊として敵に触れているあいだ、前列の組は「戦の線」に並ぶ。線とは、
         こちらの前面と敵の前面の中ほどに引いた、敵へ向かう軸と直交する線である。
         横の並び順は陣形の席のまま――つまり隊列を崩さずに線を作る。
         後列は席を保ち、押し支えながら前が空くのを待つ。 */
      const 前列か = c.線の敵 && !q.reserve && st0.range === 0
        && (q.座席 ? (q.座席.y || 0) <= 最前座 + ROW * 1.2 : false);
      if (c.線の敵 && 前列か) {
        const o = c.線の敵;
        // 線も、持ち場の元どうしのあいだに引く（代表点が跳んでも線は跳ばない）
        const ex = (o.席x == null ? o.x : o.席x) - 元x, ey = (o.席y == null ? o.y : o.席y) - 元y, ed = Math.hypot(ex, ey) || 1;
        const ux = ex / ed, uy = ey / ed;
        const vx = -uy, vy = ux;                       // 線に沿う向き
        // 席の横のずれを、そのまま線の上の並びに移す
        const 横 = (q.slotX || 0) * vx + (q.slotY || 0) * vy;
        const 前へ = Math.max(0, ed / 2 - 9);          // 前面と前面の中ほどの、少し手前
        targetX = 元x + ux * 前へ + vx * 横;
        targetY = 元y + uy * 前へ + vy * 横;
      } else if (aggressive && !c.routed && q.foe && !q.reserve
        /* 接戦では騎馬は翼で控える（GDD 8.4）。

           槍が前で合わせ、弓鉄砲が後ろから撃ち、騎馬は翼で待つ。使いどころは
           「騎馬側面攻撃」（分遣）か、突撃の下知である。敵が翼まで来れば、
           持ち場で迎え撃つ（噛み合いは間合いで起きる）。

           控えるのは、槍の前列を持つ隊の騎馬だけである。騎馬ばかりの隊まで
           控えさせては、守るべき前列も無いのに全軍が棒立ちになる。 */
        && !(c.order === "接戦" && q.type === "kiba" && !c.detach
          && (c.槍組数 || 0) >= 3 && (c.槍組数 || 0) >= (c.立つ組数 || 1) * 0.3)) {
        const want = st0.range > 0 ? st0.range * 0.75 : 15;
        // 射撃優先では遠隔は射程を保ち、白兵は隊列を守って前へ出ない
        if (c.order === "射撃" && st0.range === 0) { /* 陣形位置を維持 */ }
        else if (q.foe.d > want) {
          const ux = (q.x - q.foe.x) / Math.max(1, q.foe.d), uy = (q.y - q.foe.y) / Math.max(1, q.foe.d);
          targetX = q.foe.x + ux * want; targetY = q.foe.y + uy * want;
        }
        // 隊列から離れられるのは持ち場の周りだけ。隊を飛び出して単独で敵へ向かわない。
        const homeX = 元x + q.slotX, homeY = 元y + q.slotY;
        const off = Math.hypot(targetX - homeX, targetY - homeY);
        // 組の第一の務めは陣形を保つこと。持ち場の周りをわずかに動くだけ。
        const leash = c.chargeT > 0 ? 24 : 14;
        if (off > leash) {
          targetX = homeX + ((targetX - homeX) / off) * leash;
          targetY = homeY + ((targetY - homeY) / off) * leash;
        }
      }
      /* 城の盤では、塀を挟んだ持ち場へまっすぐ歩かせない（castleMap.js 将への流れ）。
         持ち場が将から見て塀の向こうに掛かれば、将の側の塀の手前へ引き寄せる。
         組が塀の向こうにいれば、将への流れを下って門へ回る（回り先）。
         どちらも無ければ、これまでどおり持ち場へまっすぐ歩く。

         効かせるのは、将か、持ち場か、組のどれかが曲輪の内にいるとき（塀を挟むとき）
         だけである。将が城の外の野にいて、持ち場が堀と塀のあいだの帯に掛かるとき
         （門の前へ出てきた城方と、橋を渡って斬り結ぶとき）まで将の側へ引き寄せると、
         寄せ手は門前の敵に手が出せない。稲葉山では、大手門の外へ出た斎藤高政隊を
         崩すのが三十秒から五十五秒に延びた。 */
      let 回り先 = null;
      /* 門をくぐる列の途中の組（上の 門の列を見る）は、下で列の道を辿る。回り道も据え直しもしない */
      const 列 = c.門の列, 列中 = !!(列 && q.列抜け !== 列.id && q.列k != null);
      if (流 && !列中) {
        if (回り道か(流, targetX, targetY) && (将は内 || 曲輪の内(targetX, targetY))) {
          /* 引き寄せた所は、将からのずれとして〇.五秒覚える（将が同じ升目にいて、
             持ち場のずれが四歩の内なら使い回す）。塀のこちらは十一歩ごとに地を
             量るので、塀ぞいを進む隊では一刻ごとに量ると重い */
          const 覚 = q.引き寄せ, ox = targetX - c.x, oy = targetY - c.y;
          if (覚 && 覚.流 === 流 && Math.abs(覚.ox - ox) < 4 && Math.abs(覚.oy - oy) < 4 && b.t - 覚.t < 0.5) {
            targetX = c.x + 覚.px; targetY = c.y + 覚.py;
          } else {
            const p = 塀のこちら(流, c.x, c.y, targetX, targetY);
            q.引き寄せ = { 流, ox, oy, px: p.x - c.x, py: p.y - c.y, t: b.t };
            targetX = p.x; targetY = p.y;
          }
        }
        if (回り道か(流, q.x, q.y) && (将は内 || 曲輪の内(q.x, q.y))) {
          // 升目の先は見通しを量るので重い。着くか、〇.四秒たつまで覚えておく
          const 覚 = q.回り先;
          if (覚 && b.t - 覚.t < 0.4 && Math.hypot(覚.x - q.x, 覚.y - q.y) > 14) 回り先 = 覚;
          else { 回り先 = 流れの先(流, q.x, q.y); if (回り先) 回り先.t = b.t; }
        }
        q.回り先 = 回り先;
      }
      /* 隊からはぐれた組は、まず隊の来た道を辿って追いつく。追いついたら定位置へ戻る。

         ただし槍を合わせている組は「はぐれ」ではない。足を止めて斬り結んで
         いるあいだに隊が前へ出れば、隔たりは百十歩を超える。そこで来た道を
         辿らせると、組は敵に背を向け、隊の通ってきた道筋を大きく迂回して
         戻る――盤の上では、戦列が左右へ流れて崩れたように見える。
         関ヶ原で測ると、組の一割八分がこの状態であった。

         噛み合っている組と、離れたばかりの組は、はぐれとしない。 */
      const homeD = Math.hypot(q.x - targetX, q.y - targetY);
      const 噛み最近 = q.engaged || (b.t - (q.噛み刻 == null ? -99 : q.噛み刻) < 3);
      if (homeD > 110 && !噛み最近) q.lost = true;
      else if (homeD < 40 || 噛み最近) q.lost = false;
      // それでも大きく離れたままなら、武将のそばへ引き戻す。
      // 壁や堀を挟んで取り残された一組が、隊全体の足を止めてしまうのを防ぐ。
      /* ただし城の盤で、組と持ち場のあいだに塀や閉じた門があるときは、すぐには飛ばさない。
         飛ばしていたころは、狭い門を抜けきれなかった組が塀を越えて内へ移り、
         遊ぶ側には「閉じた門や塀を兵がすり抜けている」と見えた。そのあいだは下の
         「はぐれ」として隊の道筋（門をくぐった跡）を辿らせ、二十五秒たっても
         越えられないときだけ引き戻す。 */
      /* 門へ回っている組（回り先）は、遠く離れていても飛ばさない。回り道は長く、
         城の向こう側からなら二十五秒では着かないことがある */
      const 塀越し = homeD > 190 && MAP && !見通せる(q.x, q.y, targetX, targetY);
      q.塀越し刻 = 塀越し && !回り先 ? (q.塀越し刻 || 0) + dt : 0;
      /* 据え直しは、歩いても戻れぬ組にだけ（GDD 8.3）。

         もとは持ち場から百九十歩を超えた刻に、その場で将のそばへ飛ばしていた。
         盤を広げて足を速めた（尺）のに、この百九十歩は元のままである。鶴翼の翼や、
         斬り結びながら置いて行かれた組は、歩けば一秒足らずで戻れるのに、目の前で
         消えて持ち場に現れた。壁や堀に阻まれて歩けぬ組を救うための決まりなのだから、
         三秒のあいだ離れたままのときにだけ据え直す。そのあいだは歩いて追う。 */
      q.遠い刻 = homeD > 190 && !列中 ? (q.遠い刻 || 0) + dt : 0;
      if (回り先) { q.lost = false; targetX = 回り先.x; targetY = 回り先.y; }
      else if (塀越し && q.塀越し刻 <= 25) q.lost = true;
      else if (homeD > 190 && q.遠い刻 >= 据え直す猶予) {
        q.塀越し刻 = 0; q.遠い刻 = 0;
        let put = null;
        for (let k = 0; k < 18 && !put; k++) {
          const ang = k * 2.399, rr = k === 0 ? 0 : 12 + k * 8;
          const nx2 = targetX + Math.cos(ang) * rr, ny2 = targetY + Math.sin(ang) * rr;
          /* 城の盤では、隊の将から塀を挟まずに見える所にだけ置く。持ち場が本丸の際に
             掛かっていると、閉じた本丸の内へ組を置いてしまい、門も破らずに本丸を
             押さえたことになった */
          if (passable(nx2, ny2) && 淵を踏めるか(c, b, nx2, ny2, null)
            && (!MAP || 見通せる(c.x, c.y, nx2, ny2))) put = { x: nx2, y: ny2 };
        }
        if (put) { q.x = put.x; q.y = put.y; q.lost = false; q.cohesion = Math.max(0, q.cohesion - 8); }
      }
      if (列中) {
        /* 列の道を辿る。門の向こうへ入りきったら、持ち場へ散る（戻りなら、将が入るまで門の内で待つ） */
        [q.列k, q.列刻] = 列の歩み(c, b, q.x, q.y, 列.道, q.列k, q.列刻 == null ? b.t : q.列刻, b.t);
        if (q.列k >= 列.道.length && !門の向こうか(MAP, 列.門, 列.向き, q.x, q.y) && b.t - 列.始 < 列の寿命 - 5) q.列k = 列.道.length - 1;
        if (q.列k >= 列.道.length) {
          q.列抜け = 列.id;
          if (列.向き === "入") q.列待ち = { x: q.x - 列.nx * 24, y: q.y - 列.ny * 24 };
        } else { targetX = 列.道[q.列k].x; targetY = 列.道[q.列k].y; q.lost = false; q.塀越し刻 = 0; }
      } else if (列 && 列.向き === "入" && 列.k < 列.道.length && q.列待ち && q.列抜け === 列.id) {
        targetX = q.列待ち.x; targetY = q.列待ち.y; q.lost = false;
      } else if (q.lost && c.trail && c.trail.length) {
        /* はぐれた組は、隊の来た道筋の「いちばん近い区間」を、隊寄りの端へ辿る（GDD 8.3）。

           もとは「いちばん近い道筋の点から二十六歩より遠ければその点へ、近ければ
           ひとつ隊寄りの点へ」と決めていた。道筋の点は〇.六秒ごとに打つ。盤を広げて
           足を速めてからは、点と点のあいだが百歩を超える。組は近い点の二十六歩の内に
           入って次の点へ向かうが、一歩出ればまだ同じ点がいちばん近く、今度は二十六歩の
           外なので、その点へ引き返す。そこでまた次の点へ――二つの向きを刻みごとに
           取り替えて、同じ所を行きつ戻りつするだけで、隊へは戻れなかった（稲葉山城下の
           野戦で測ると、平手政秀隊の騎馬八組が五百歩うしろで足踏みを続け、やがて
           持ち場へ据え直された。盤の上では、組が震えたのちに消えて現れる）。

           点ではなく区間で見る。道筋から外れていれば、まず道筋のいちばん近い所へ戻り、
           道筋の上にいれば、その区間の隊寄りの端へ進む。端に着けば次の区間が
           いちばん近くなるので、引き返すことがない。

           道筋の末（隊のいま居る辺り）から先は、その組の行き先（持ち場。前列なら戦の線）
           までを、もう一本の区間として継ぐ。道筋だけを辿らせると、組は将のそばまで戻った
           きり持ち場へ向かわない――「はぐれ」が解けるのは持ち場まで四十歩に寄ったとき
           なのに、辿る先は道筋の末だからである。もとは足踏みのうちに据え直されていたので
           表に出なかった。歩いて戻れるようにすると、組が将の足元に溜まり、槍が一つも
           合わぬまま隊の塊だけが敵を押して野を渡った（tests/chirabaru 三。四隊が一点に
           重なり、七十五秒のあいだ噛み合う組が無かった）。 */
        const T = c.trail, 末 = T.length;
        const 行x = targetX, 行y = targetY;
        const 端 = (k) => (k < 末 ? T[k] : { x: 行x, y: 行y });
        let 先 = 末, bd = 1e18, 近x = 行x, 近y = 行y;
        for (let k = 0; k < 末; k++) {
          const ax = T[k].x, ay = T[k].y, bx = 端(k + 1).x - ax, by = 端(k + 1).y - ay;
          const L2 = bx * bx + by * by;
          const t = L2 > 0 ? clamp(((q.x - ax) * bx + (q.y - ay) * by) / L2, 0, 1) : 0;
          const px = ax + bx * t, py = ay + by * t;
          const d2 = (q.x - px) * (q.x - px) + (q.y - py) * (q.y - py);
          if (d2 <= bd) { bd = d2; 先 = k + 1; 近x = px; 近y = py; }   // 同じ隔たりなら隊寄りの区間
        }
        /* 区間の端まで十六歩に寄れば、着いたものとして次の端へ進む。端の手前で足を
           止める幅（二歩）に入ると、いつまでも「端の手前」のままで次の区間へ移れない */
        const 着いた = (k) => Math.hypot(端(k).x - q.x, 端(k).y - q.y) < 16;
        if (着いた(先)) { while (先 < 末 && 着いた(先)) 先++; targetX = 端(先).x; targetY = 端(先).y; }
        else if (bd > 26 * 26) { targetX = 近x; targetY = 近y; }
        else { targetX = 端(先).x; targetY = 端(先).y; }
      }
      const qd = Math.hypot(targetX - q.x, targetY - q.y);
      const terr = TERRAIN[c.門の列 && q.地 === "gate" ? "gateopen" : q.地];   // 列が開けた門は開いた門の足。閉じた門の地の足（百分の一）で這わせない
      /* 退いている隊の組は、噛み合っていても動く。
         そうでないと、組は動かず、隊の代表点は組の重心へ引き戻され、
         撤退を命じても一歩も退けない（corps.js の退かせる を参照）。 */
      /* 噛み合った組は、離れるまで持ち場へ戻らない（GDD 8.3）。

         噛み合いは一瞬ごとに立ったり消えたりする（間合いの外へ出れば消える）。
         消えた隙に持ち場へ引き戻され、次の瞬間また前へ出る――前後に往復して
         「震えている」ように見えたのはこれである。噛み合ってから一.二秒は、
         その場で斬り結んでいるものとして扱う。

         止まる幅も広げる。二歩の隔たりで足を出しては、いつまでも足踏みになる。 */
      /* 突き崩した相手の只中を抜けている隊（上の 突き抜け先）の組は、噛み合っていても足を止めない。止めると、
         中どころだけが相手の向こうへ出て、組は相手の前に残り、縄で中どころが引き戻される。崩した側の組は斬り結び
         ながら持ち場（中どころとともに進む）へ歩み、塊ごと相手を割って抜ける */
      const 突き抜け中q = !!(c.突き抜け先 && c.噛む敵 && 割れている(b, c.噛む敵, c));
      const 噛み中 = !突き抜け中q && (q.engaged || (b.t - (q.噛み刻 == null ? -99 : q.噛み刻) < 1.2));
      /* 足踏みしない幅。城内は隊も組も密なので広く取る（門前の震えはここが効く）。
         野では組がぴたりと寄るほうがよく、狭く取る。 */
      /* 背中越しに率いている手勢（上の 率刻）は、組がぴたりと付いて歩み出す（〇.三歩）。二歩のままでは、押してから
         組が歩み出すまでに隊が二歩進むのを待つことになる */
      const 止まる幅 = 城内(c.x, c.y) ? 5 : 率刻 ? 0.3 : 2;
      /* 噛み合っている組も、持ち場から大きく離れたら戻る（GDD 8.3）。

         もとは「噛み合ったら持ち場へ戻らない」と決めていた。噛み合いは一瞬ごとに
         立ったり消えたりするので、消えた隙に引き戻されて前後に震えたからである。

         ところが、そのあいだ隊は前へ出る。斬り結んでいる組は置いていかれ、
         戦列は伸びて陣形の体を成さなくなる。関ヶ原で測ると、噛み合っている組の
         五分五厘が持ち場から六十歩以上離れていた。

         震えるのは「わずかな隔たりで足を出す」からであって、戻ること自体では
         ない。噛み合っている組には広い遊び（二十四歩）を与え、それを超えたら
         半分の足で寄り直す。二十四歩は組の幅ほどで、斬り結ぶ間合いを損なわない。 */
      const 噛み遊び = 24;
      const 噛みでも戻る = 噛み中 && qd > 噛み遊び;
      /* 足を止めていても、間近の敵へ顔を向ける（GDD 8.3）。

         かつて顔の向きは、歩く段の中でだけ決めていた。足を止めて斬り結ぶ組は
         最後に歩いたときの向きのままで、横から噛まれても振り向かなかった。
         横腹を衝かれた隊の「その辺の兵がそちらを向く」はこれである――兵は
         振り向くが、陣形は元の向きに伸びたままで、そこが横撃の利になる
         （tests/sokumen.cjs）。一息には向き直らず、二秒ほどで据わる。 */
      /* 組の向きは、相手の組ではなく、相手の隊の方角で決める（GDD 8.3）。

         もとは「いちばん近い敵の組」の方角へ向けていた。槍を合わせて入り乱れると、前の敵、
         横の敵、背の敵が、みな十数歩の内に居る。相手は数刻みごとに入れ替わり、同じ相手でも
         脇を擦れ違えば方角が半回りする。歩いている組は向きを一息に据え直していたので、
         一刻みで百七十度あまり跳び、絵の兵はそれを追って回り続けた（稲葉山城下の野戦を
         〇.〇〇四秒で刻むと、一秒足らずのあいだに、組の向きが延べ九百から千四百度も
         変わった）。遊ぶ側の申し出は「横一列の隊がクルクル回るような変な挙動」であった。

         一人一人の兵は目の前の敵へ顔を向ける（絵の側で、兵ごとに決めている）。組――
         五十人の列――が向くのは、斬り結んでいる相手の「隊」のほうである。隊と隊の方角は
         ゆっくりとしか変わらないので、入り乱れても列は回らない。横から別の隊に噛まれた組は、
         その隊のほうへ向き直る（横腹を衝かれた兵が振り向くのは、これまでどおり）。
         隊どうしが二十歩より寄って方角が定まらぬうちは、陣の向きのままとし、四十歩までの
         あいだで滑らかに移す。相手の居ない行軍では、隊の向きにそろえる。

         歩いているときも、一息には向き直らない。もとは歩くたびに向きを据え直していた
         （相手を見失った刹那に、三十度ほど跳ぶ）。向きは盤の理には使っておらず、絵が
         読むだけなので、いつでも同じ速さ（一秒に百五十度まで）で寄せる。 */
      const 顔 = q.顔敵 && q.顔敵.men > 0 && Math.hypot(q.顔敵.x - q.x, q.顔敵.y - q.y) < 140 ? q.顔敵 : null;
      {
        let 的 = c.facing;
        if (顔) {
          /* 隊と隊の方角は、兵の重心（将の居所）どうしで測る。代表点は陣の前列にあり、
             斬り結べば相手の代表点と擦れ違うので、代表点どうしで測ると向きが裏返る */
          const f = q.顔隊;
          const ax = c.gx == null ? 元x : c.gx, ay = c.gy == null ? 元y : c.gy;
          const fx = f ? (f.gx == null ? f.x : f.gx) : 顔.x, fy = f ? (f.gy == null ? f.y : f.gy) : 顔.y;
          const 隔 = Math.hypot(fx - ax, fy - ay);
          const 陣 = c.陣向き == null ? c.facing : c.陣向き;
          const 寄 = clamp((隔 - 20) / 20, 0, 1);
          const 開 = 隔 > 0.5 ? ((Math.atan2(fy - ay, fx - ax) - 陣 + Math.PI * 3) % (Math.PI * 2)) - Math.PI : 0;
          /* 横や後ろ（陣の前の九十度より外）の相手へは、気づくまで顔を向けない（上の 横撃の気づき秒。遊ぶ人の申し出：
             「側面等であれば気づくのが遅れるとしても、そっちに向けて攻撃を行う」）。気づけばこれまでどおり向く */
          const 気づかぬ = Math.abs(開) > 1.1 && f && !率刻 && !横撃に気づいた(b, c, f);
          的 = 気づかぬ ? 陣 : 陣 + 開 * 寄;
        }
        const 望向 = 的 + q.ja * Math.pow(q.dis || 0, 2.4) * 0.85;
        const 差 = ((望向 - q.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const 組回 = 率刻 ? 3.0 * (c.統率の効き ? c.統率の効き.回り : 1) / 率刻 : 2.6;   // 率いている手勢は実の秒で一秒に三（上の 率刻）に統率の効き
        q.facing += clamp(差, -組回 * dt, 組回 * dt);
      }
      if (qd > 止まる幅 && (!噛み中 || 噛みでも戻る || c.withdraw || c.routed)) {
        /* 持ち場へ追いつくための足（GDD 8.3）。

           組は自分の兵科の速さでしか歩けなかった。ところが隊そのものは
           兵科の平均で進む。鉄砲は三十、平均は三十六ほどであるから、
           遅い兵科は一度離されると二度と追いつけない。
           進むほど隊は伸び、崩れたまま戦に入っていた。

           持ち場から遅れているぶんだけ、足を速められるようにする。
           駆け足で列に戻る、というだけのことである。追いついた組は元の速さに戻り、
           行き過ぎることもない（歩幅は残りの隔たりで頭打ちにしてある）。 */
        const 遅れ = Math.hypot(q.x - (元x + q.slotX), q.y - (元y + q.slotY));
        /* 門をくぐる列の組は、列の足（一.四倍まで）で歩く。持ち場から遠いからといって駆け込むと、
           狭い門の口で組が重なり合う */
        /* 背中越しに率いている手勢（上の 率刻）は、遅れ六歩で倍の足（ふだんは三十四歩）。遅れを溜めたまま歩むと、
           止めたあとも組が持ち場へ向けて数m 歩き続けた */
        const 追いつき = c.routed ? 1 : clamp(1 + 遅れ / (率刻 || (c.手勢 && c.従い) ? 6 : 34), 1, 列中 ? 1.4 : 2.4);   // 上司の隊について歩む手勢の組も、隊にぴたりと付く
        // 斬り結びながら寄り直すのだから、足は半ばである
        const v = st0.speed * 坂の足(q.x, q.y, (targetX - q.x) / qd, (targetY - q.y) / qd, 15) * 追いつき * (噛みでも戻る ? 0.45 : 1) * fieldScale() * (b.足の手加減 || 1) * 水馴れの足(c, q.地, terr.speed, b) * (q.type === "kiba" ? terr.horse : 1) * WEATHER[b.weather].speed * (0.7 + q.cohesion / 300)
          * (率刻 && c.駆け足 ? 2 : 1);           // 背中越しに率いている手勢の駆け足（組も隊と同じく倍の足）
        const sx = ((targetX - q.x) / qd) * Math.min(v * dt, qd);
        const sy = ((targetY - q.y) / qd) * Math.min(v * dt, qd);
        const 足元q = terrainAt(q.x, q.y) === "deep" ? "deep" : q.地;   // 隊と同じく一点で見る
        /* 城の盤では、踏み出す先だけでなく道筋の途中も四歩ごとに見る。広い盤では尺が大きく、
           持ち場へ追いつく組の一歩は一刻みで十歩を超える。先の一点だけを見ていたので、厚さ十歩
           ほどの出城の塀を踏み越え、門の閉じた出城の内へ組が入り込んだ（tests/demaru。寄せ手が
           門ごとに分かれて寄せるようになり、出城の塀ぎわを回る隊が出て表に出た） */
        const 跨がぬ = (nx, ny) => {
          if (!MAP) return true;
          const 長 = Math.hypot(nx - q.x, ny - q.y), n = Math.floor(長 / 4);
          for (let k = 1; k <= n; k++) {
            const t = k / (n + 1);
            if (!passableFor(c, b, q.x + (nx - q.x) * t, q.y + (ny - q.y) * t)) return false;
          }
          return true;
        };
        /* いま足元が門の升目に掛かっている組は、抜け出す一歩の道筋を咎めない（足元からして
           通れないので、一歩も出られなくなる）。門をくぐる列が門を閉じた刹那に、門の升目の
           上に残った組がこれで動けなくなっていた。塀の上の組には許さない（塀の向こう――内の
           輪の中――へ抜け出て、閉じ込められる） */
        const 足元塞 = !!MAP && terrainAt(q.x, q.y) === "gate" && !passableFor(c, b, q.x, q.y);
        /* 破れていない敵の柵（saku.js）。組も踏めない。突撃している隊の組が当たれば突撃は止む
           （騎馬は列が削れる）。一歩の道筋で跨ぐかを見る（組の一歩は厚み八歩を越えることがある） */
        if (c.chargeT > 0) { const 柵s = 柵を挟む(q.x, q.y, q.x + sx, q.y + sy, c.side); if (柵s) 突撃を阻む(b, c, q, 柵s); }
        const 踏めるq = (nx, ny) => passableFor(c, b, nx, ny) && 淵を踏めるか(c, b, nx, ny, 足元q) && (足元塞 || 跨がぬ(nx, ny))
          && 柵を踏めるか(c, nx, ny) && !(c.routed ? null : 柵を挟む(q.x, q.y, nx, ny, c.side));
        if (踏めるq(q.x + sx, q.y + sy)) { q.x += sx; q.y += sy; }
        else if (踏めるq(q.x + sx, q.y)) q.x += sx;
        else if (踏めるq(q.x, q.y + sy)) q.y += sy;
        /* 行軍のあいだの陣形維持（GDD 8.3）。

           これまでは、歩けば毎秒じわじわ減るだけで、歩きながら整える道がなかった。
           平地でも百秒で零、森なら二十四秒で零になる。零になれば足は三割落ち、
           崩れがまた遅れを呼び、隊は崩れたまま戦に入っていた。

           行軍とは陣形が壊れていく過程ではない。良い地なら隊列は保てるし、
           悪路や川では乱れる。そこで「その地で落ち着く先」を置き、そこへ寄せる。
           平地では将の統率しだいで七割前後に落ち着き、森や湿地ではもっと下がる。 */
        /* 行軍のあいだに落ち着く結束（GDD 8.3）。

           もとは将の統率だけで決めていた。鍛えた兵も、鍛えていない兵も、
           同じ将の下なら同じ所へ収束する。それでは練度が盤に出ない。
           落ち着く先は、兵の練れと将の統率の両方で決まる。
             練度七十・統率六十 → 六十八（これまでと同じ）
             練度八十八・統率九十 → 八十三
             練度八十八・統率六十 → 七十五（将が凡庸でも精鋭は崩れにくい）
             練度五十五・統率九十 → 七十四（将が良ければ新兵も保つ） */
        const 落ち着く先 = clamp(28 + (q.練 == null ? 70 : q.練) * 0.34
          + c.gen.lead * 0.28 + terr.cohesion * 4, 12, 96);
        q.cohesion += ((落ち着く先 - q.cohesion) * 0.10 + terr.cohesion * 0.25) * dt;
      } else {
        // 統率が陣形維持の回復に効く。疲労が回復を鈍らせる（GDD 6.1 / 8.8）
        const rec = (1.2 + c.gen.lead / 40) * (q.engaged ? 0.15 : 1) * (1 - c.fatigue / 200);
        /* 足を止めていても、その地べたで組める隊列には限りがある（GDD 8.3）。

           地形の乱れ（terr.cohesion）は、歩いているときの「落ち着く先」にしか
           入っていなかった。足を止めれば、どんな地べたでも隊列は百まで整う。
           山に座った受け手は結束八十二.七を保ち、登ってくる寄せ手は四十一.九まで
           崩れる――白兵の取り分で三割六分の差である。山に拠った寡兵が一.四三倍の
           兵を八割三分で撃ち返していたのは、高みの利ではなく、これであった
           （槍を合わせている組の高さの差は平均〇.〇一しかない。寄せ手はちゃんと
           登ってきて、同じ高さで戦っている）。

           岩と木立と狭い足場の上で、平地と同じ備えは組めない。地べたごとに
           「ここまでしか整わない」という天井を置く。
           ただし、天井を置くのは「足場の悪い地べた」だけである。

           はじめは地形の乱れにそのまま比例させた。すると丘の天井が九十一に
           なる。ところが野の過半は丘である――受け手の組が立っている刻を
           数えると、五割五分が丘の上で、その三割で天井に頭を押さえられて
           いた。緩い起伏は足場が悪いのではない。そこで隊列が組めぬと
           するのは行き過ぎで、守る側だけが野のどこでも弱くなった
           （五分の戦の受け手の勝率、四割六分 → 二割一分）。

           乱れが二までは、地べたのせいにしない。そこから先に天井を置く。
             平地・街道・丘 百／林・集落 九十二／森・橋 七十六／山 六十
             湿地 四十四／渡し・淵 二十
           歩けばさらに崩れる（落ち着く先）ことは、これまでどおりである。 */
        const 地の上限 = clamp(100 + Math.min(0, terr.cohesion + 4) * 13.5, 20, 100);
        /* 上限より整っているなら、そこまで落ちる。平地で組んだ備えのまま山へ
           登れば、登り着いた先で崩れる――上限に頭を押さえるだけでは足りない。 */
        /* 天井までは、ゆっくり下げる。

           一割の速さで引くと、地べたをまたぐたびに結束が急に落ちる。結束は
           隊の足と隊列の乱れに効くので、落ちるたびに歩みが鈍り、押し合いと
           噛み合って前後に揺れた（tests/butsukari 四で、揺れが三割一分から
           三割六分へ）。行き着く先は同じであるから、道中を緩やかにする。 */
        q.cohesion += q.cohesion > 地の上限
          ? (地の上限 - q.cohesion) * 0.07 * dt
          : (rec + terr.cohesion * 0.25) * dt;
      }
      q.cohesion = clamp(q.cohesion, 0, 100);
      q.cool -= dt; q.engaged = false;
    }
  }

  // 城門を破る（GDD 9.3）。門の間口は狭く、取り付けるのは一隊だけ。
  // 残りは控えに回り、取り付いた隊が疲れれば入れ替わる。
  if (MAP) {
    // 隊の代表点は壁を越えて動くので、実際の兵の重心で判る
    for (const c of alive) {
      let sx = 0, sy = 0, n2 = 0;
      for (const q of c.squads) { if (q.men <= 0) continue; sx += q.x * q.men; sy += q.y * q.men; n2 += q.men; }
      c.mx = n2 ? sx / n2 : c.x; c.my = n2 ? sy / n2 : c.y;
    }
    const atkC = alive.filter((c) => c.side === b.attacker && !c.routed && !c.withdraw);
    /* 城方の束には、盤の外から来た後詰を入れない（城の内の士気・門の支え・狭間は城兵だけのこと） */
    const defC = alive.filter((c) => c.side !== b.attacker && !c.routed && !c.後詰);
    const attached = new Set();
    /* 囲みの輪（上の 囲みを測る）。二秒ごとに測り直す。四方を囲み、城が傾けば死兵となる */
    if (!b.囲み || b.t >= (b.囲み.刻 || 0)) b.囲み = 囲みを測る(b, atkC);
    if (!b.死兵 && b.囲み.数 >= 4 && (b.press || 0) >= 0.3) {
      b.死兵 = true;
      notify(b, "四方を囲まれ、逃げ場を失った城兵は死兵となった。最後の一兵まで戦う構えである。", b.attacker === "P" ? "bad" : "good");
    }
    /* 門の押し合い。層の門に、保っている出城の門を加える（castleMap.js 出城を組む） */
    const 門の組 = [];
    for (const l of MAP.layers) for (const g of l.gates) 門の組.push([l, g]);
    if (出城が保つ(MAP)) for (const g of MAP.出城.gates) 門の組.push([MAP.出城, g]);
    for (const [l, g] of 門の組) {
      if (g.broken) { g.slot = null; g.hold = null; g.def = 0; continue; }
      const gp = gatePos(MAP, l, g);
      const R = 104 * fieldScale();
      const near = atkC.filter((c) => (c.gate === g || !c.gate)
        && Math.hypot((c.mx == null ? c.x : c.mx) - gp.x, (c.my == null ? c.y : c.my) - gp.y) < R);
      // 内側で門を支える城方の兵。多いほど門は破れない。
      const a2 = axisOf(l, g);
      const ins = fromUV(MAP, a2, g.off, a2.half - 52 * fieldScale());
      g.def = defC.filter((c) => Math.hypot((c.mx == null ? c.x : c.mx) - ins.x, (c.my == null ? c.y : c.my) - ins.y) < 120 * fieldScale())
        .reduce((t2, c) => t2 + corpsMen(c), 0);
      if (!near.length) { g.slot = null; g.hold = null; continue; }
      if (!g.slot || !near.some((c) => c.id === g.slot)) {
        // 破城槌を担ぐ隊が先手。次に疲れの少ない大きな隊。
        const pick = [...near].sort((x, y2) =>
          ((SIEGE_KIT[y2.kit] ? SIEGE_KIT[y2.kit].gate : 1) - (SIEGE_KIT[x.kit] ? SIEGE_KIT[x.kit].gate : 1))
          || ((x.gateFat || 0) - (y2.gateFat || 0)) || (corpsMen(y2) - corpsMen(x)))[0];
        if (g.slot) b.log.push({ t: b.t, text: `${pick.gen.name}隊が${g.key}に取り付いた。` });
        g.slot = pick.id;
      }
      const holder = near.find((c) => c.id === g.slot);
      if (!holder) continue;
      attached.add(holder.id); g.hold = holder.gen.name;
      if (b.日の構え) b.日の構え.取り付いた = true;     // この日に門へ取り付いた（日の引き際）
      列に着く(holder, g, gp, b.t);                     // 取り付きを外れたら列の先頭へ（castleMap.js 列の順）
      // 取り付いた隊は門の前に据わる。押し合いで少しずつ流されて、
      // いつのまにか門から離れてしまわないようにする。
      const a3 = axisOf(l, g);
      const stand = fromUV(MAP, a3, g.off, a3.half + MAP.t + 22);
      // 別の命令を受けた隊は据え置かない（門の前で操作できなくなるのを防ぐ）
      if (holder.gate === g && !holder.wp) {
        holder.tx = stand.x; holder.ty = stand.y;
        holder.pinned = true;
      }
      /* 後続は橋の手前で待つ（GDD 9.3）。

         門に取り付けるのは一隊だけである。ところが「全軍門を破る」と下知すれば、
         後続の隊も堀も橋もお構いなしに門へ寄せ、前の隊と重なって押し合った。
         弾かれては寄せ直すので、盤の上では隊が瞬いて動き、小刻みに震えて見える。
         采配（委任した隊）には門の順番待ちを入れてあったが、遊ぶ側の下知には
         効いていなかった。門は一つ、列は engine が持つ――ここで一本にする。

         列に着くのは、この門を目指していて（c.gate === g）、まだ槍を合わせて
         いない隊である。門に近い者から順に、堀の外へ並ぶ。取り付いた隊が退けば
         次の隊がそのまま前へ出る。 */
      const 待ち = atkC.filter((c) => c.id !== holder.id && c.gate === g && !c.detach
        && !c.squads.some((q) => q.engaged));
      // 列の順は先着（castleMap.js 列の順。采配 ai.js も同じ順を使う）
      const 門への隔 = (x) => Math.hypot((x.mx == null ? x.x : x.mx) - gp.x, (x.my == null ? x.y : x.my) - gp.y);
      待ち.sort(列の順(g, gp));
      待ち.forEach((c, i) => {
        const 控 = 門の控え口(MAP, l, g, i);
        const 門まで = 門への隔(c);
        const 控まで = Math.hypot(c.x - 控.x, c.y - 控.y);
        /* 遠くを進んでいる隊は、道順に任せる。列に着くのは門の間近まで来た隊だけ。
           ここで横から手を出すと、壁を突っ切る向きへ引かれて道に迷う。 */
        if (門まで > R * 3.2 && 控まで > R * 3.2) { c.gate待ち = 0; c.列の門 = null; return; }
        列に着く(c, g, gp, b.t);
        c.gate待ち = i + 1;                       // 何番目に控えているか（帳に出す）
        c.pinned = false;
        if (控まで > 46) {
          /* 控え口が見通せれば、まっすぐ引く。もとは外の門（出城の門も）なら見通しを問わずにまっすぐ
             引いていたので、城の角を回ってくる隊は、門の四百歩手前で道を捨てて塀の角へ向かい、
             塀に当たって這った（遊ぶ側の申し出は「〇〇の門へのコマンドで指示をしたり、門を選んで
             攻撃させたりする場合、城の壁などにぶつかってしまいうまく対象の門にたどり着けない」） */
          if (見通せる(c.x, c.y, 控.x, 控.y)) {
            if (門まで < R * 1.6 || !c.wp || !c.wp.length) {
              // 門前に重なっているか、道順を持たぬ隊は、控え口へ引く
              c.wp = null; c.tx = 控.x; c.ty = 控.y; c.控の的 = null;
            }
          } else if (!c.wp || !c.wp.length || !c.控の的
              || Math.hypot(c.控の的.x - 控.x, c.控の的.y - 控.y) > 30) {
            /* 控え口が塀の向こうなら、まっすぐ引かずに道を引く。
               R の一.六倍（四百歩余り）は塀を幾重も跨ぐ。外の塀の外にいる隊を
               まっすぐ引くと、塀に貼りついたまま動けなかった。 */
            const p = navPath(MAP, c.x, c.y, 控.x, 控.y);
            if (p && p.length) { c.wp = p; c.tx = p[0].x; c.ty = p[0].y; c.stuck = 0; c.lastD = null; }
            c.控の的 = { x: 控.x, y: 控.y };
          }
        } else {
          c.wp = null; c.tx = c.x; c.ty = c.y; c.控の的 = null;   // 着いたらその場で待つ
        }
      });
      holder.gate待ち = 0;
      holder.gateFat = Math.min(100, (holder.gateFat || 0) + 5.0 * dt);
      // 破れる手応えが士気を支える。ただし〇.四では、門を押すだけで士気が
      // 満ちきってしまい、寄せ手が終始百のまま崩れなくなる。
      holder.morale = Math.min(100, holder.morale + 0.16 * dt);
      /* 出城の門の前は狭い土橋である。門を押せるのは七百人まで、残りは空堀に溢れて
         狭間と矢倉に射られる（大坂冬の陣の真田丸の前で、寄せ手はこうして討たれた） */
      const men = g.出城 ? Math.min(corpsMen(holder), 700) : corpsMen(holder);
      const eff = 1 - (holder.gateFat / 100) * 0.66;
      // 内から支える兵が門を保たせる。ただし支える側も無傷では済まない。
      const push = men / (men + g.def * 1.1);
      const kit = SIEGE_KIT[holder.kit] || SIEGE_KIT["なし"];
      g.hp -= men * 0.016 * 門を破る倍 * kit.gate * eff * push * (b.gateParty ? 1.25 : 1) * dt;
      // 門を隔てた押し合いは、支える城方にも損害を与える。
      // これがないと、城方は門に張りつくだけで日暮れまで凌げてしまう。
      if (g.def > 0) {
        const a4 = axisOf(l, g);
        const ins2 = fromUV(MAP, a4, g.off, a4.half - 52 * fieldScale());
        const guards = defC.filter((c2) => Math.hypot((c2.mx == null ? c2.x : c2.mx) - ins2.x,
          (c2.my == null ? c2.y : c2.my) - ins2.y) < 120 * fieldScale());
        let hurt = men * 0.0016 * eff * dt;
        for (const c2 of guards) {
          const share = hurt / guards.length;
          let left2 = share;
          for (const q2 of c2.squads) {
            if (left2 <= 0) break;
            if (q2.men <= 0) continue;
            const take = Math.min(q2.men, left2);
            q2.men -= take; left2 -= take;
          }
          c2.morale -= share / Math.max(1, corpsMax(c2)) * 90;
        }
      }
      /* 門を叩く。火花だけでは「木の扉を破ろうとしている」ことが伝わらない。
         打ち込みの閃きと、飛び散る木屑を出す。 */
      if (b.fx.length < 200 && Math.random() < dt * 3) {
        b.fx.push({ k: "gate", x: gp.x, y: gp.y, t: 0, life: 0.42, a: Math.random() * 7 });
        for (let i = 0; i < 3; i++) {
          const a2 = Math.random() * Math.PI * 2, v = 26 + Math.random() * 46;
          b.fx.push({ k: "chip", x: gp.x, y: gp.y, vx: Math.cos(a2) * v, vy: Math.sin(a2) * v - 18,
            t: 0, life: 0.5 + Math.random() * 0.3 });
        }
      }
      if (holder.gateFat > 70) {
        const next = near.filter((c) => c.id !== holder.id && (c.gateFat || 0) < 32)
          .sort((x, y2) => ((SIEGE_KIT[y2.kit] ? SIEGE_KIT[y2.kit].gate : 1) - (SIEGE_KIT[x.kit] ? SIEGE_KIT[x.kit].gate : 1))
            || ((x.gateFat || 0) - (y2.gateFat || 0)))[0];
        if (next) {
          g.slot = next.id;
          b.log.push({ t: b.t, text: `${holder.gen.name}隊が疲れ、${next.gen.name}隊と入れ替わった。` });
        }
      }
      if (g.hp <= 0) {
        g.hp = 0; g.broken = true; g.slot = null; g.hold = null;
        /* 門を破った隊を控える（風雲モードの勲功。hitori/fuun.js 預かる隊の勲功） */
        (b.門を破った || (b.門を破った = [])).push({ 門: g.key, 隊: holder.id });
        /* 門が破れたら、道の格子を組み直す（GDD 9.3）。
           格子は戦の初めに一度だけ作っていたので、門が開いてもそこは壁のままで、
           寄せ手は破った門を通り抜けられず、壁際で押し合っていた。 */
        MAP.nav = null;
        b.mapDirty = true; MAP.nav = null;        // 通れる場所が変わった
        notify(b, `${g.key}が破られた。`, b.attacker === "P" ? "good" : "bad");
        b.門の破れた刻 = b.t;                      // 寄せ手の日の引き際で「攻めが進んでいるか」を見る
        /* 出城の門は城の門ほどには響かない（出城そのものが落ちたときに、もう一度響く） */
        const 響 = g.出城 ? 0.5 : 1;
        for (const o of alive) {
          if (o.side !== b.attacker) o.morale -= 8 * 響;
          else o.morale = Math.min(100, o.morale + 5 * 響);
        }
      }
    }
    for (const c of atkC) {
      if (!attached.has(c.id)) { c.gateFat = Math.max(0, (c.gateFat || 0) - 3.4 * dt); c.pinned = false; }
    }
    /* 門を破ったら次へ（GDD 9.3）。委任された隊と、遊ぶ側が「門を破る」を命じた隊
       （破ったら次の門へ自ら進む：c.siegeAuto）は、門が破れたら自ら次へ向かう。
       siegeAuto は画面が立てるだけで、ここで読んでいなかった――門を破った隊は、
       新たに命じるまでその場に立ち尽くした。
       次の的は、本丸の門が破れていれば本丸（城攻めの第一の的）、さもなくば
       抜けられる門のうちいちばん内側の門。 */
    const 本丸 = MAP.layers[MAP.layers.length - 1];
    const 開 = 本丸が開いたか(MAP);
    const 内の輪 = 攻める輪(MAP);
    /* 攻め口の先手と、隊の数が攻められる門の数に足りるか（castleMap.js 攻め口の先手）。先手を失った門があれば、
       余っている隊を一つずつ回す（空いた攻め口へ回す） */
    const 先手 = 攻め口の先手(MAP, atkC);
    const 足りる = atkC.filter((c) => !c.routed && !c.withdraw && !c.detach && !c.出城攻め).length >= 攻められる門ら(MAP).length;
    const 回す = new Set(足りる && !開 ? 空いた攻め口へ回す(MAP, atkC, 先手, (c) => !(c.side === "P" && !c.auto) && !c.detach) : []);
    const 選び直す = [];                 // 門を選び直す隊（下でまとめて割り振る：castleMap.js 攻め口を割り振る）
    for (const c of atkC) {
      if (c.side === "P" && !c.auto && !c.siegeAuto) continue;
      /* 出城に当たる隊（ai.js 出城に当てる、遊ぶ側が出城の門を破らせた隊）。出城が保つ
         あいだは、門を破れば出城の中へ攻め入る。出城が落ちれば常の的（城の門）へ移る */
      if (c.出城攻め) {
        if (出城が保つ(MAP)) {
          const 出 = MAP.出城, 門 = 出.gates[0];
          if (門.broken) {
            if (!出城の内か(MAP, c.mx == null ? c.x : c.mx, c.my == null ? c.y : c.my, -6)
              && (!c.wp || !c.wp.length) && (c.出城刻 || 0) <= b.t) {
              const wp = [...routeToCastleGate(MAP, 門, c.x, c.y), { x: MAP.cx + 出.ox, y: MAP.cy + 出.oy, r: 50 }];
              c.gate = null; c.wp = wp; c.tx = wp[0].x; c.ty = wp[0].y; c.order = "前進"; c.stuck = 0; c.lastD = null; c.pinned = false;
              c.出城刻 = b.t + 5;
            }
          } else if (c.gate !== 門) {
            c.gate = 門; c.pinned = false;
            const wp = routeToCastleGate(MAP, 門, c.x, c.y);
            if (wp.length) { c.wp = wp; c.tx = wp[0].x; c.ty = wp[0].y; c.order = "前進"; c.stuck = 0; c.lastD = null; }
          }
          continue;
        }
        c.出城攻め = false; if (c.gate && c.gate.出城) c.gate = null;
      }
      if (開) {
        if (inLayer(MAP, 本丸, c.x, c.y)) { c.本丸攻め = true; continue; }   // もう入った。あとは斬り結ぶ
        if (c.本丸攻め && ((c.wp && c.wp.length) || (c.本丸刻 || 0) > b.t)) continue;
        const wp = 本丸への道(MAP, c.mx == null ? c.x : c.mx, c.my == null ? c.y : c.my);
        if (wp && wp.length) { c.gate = null; c.wp = wp; c.tx = wp[0].x; c.ty = wp[0].y; c.order = "前進"; c.stuck = 0; c.lastD = null; c.pinned = false; }
        if (!c.本丸攻め) b.log.push({ t: b.t, text: `${c.gen.name}隊は本丸へ攻め入る。` });
        c.本丸攻め = true; c.本丸刻 = b.t + 5;      // 道が尽きて入れずにいれば、五秒ごとに引き直す
        continue;
      }
      if (!回す.has(c) && 攻め口を保つ(c, c.gate, 内の輪, 先手, 足りる)) continue;
      選び直す.push(c);
    }
    /* 選び直す隊は、まとめて割り振る。一隊ずつ選ばせると、並びの先の隊から近い門を取っていき、
       西の隊が東の門へ、東の隊が西の門へと行き違う */
    if (選び直す.length) {
      const 決 = 攻め口を割り振る(MAP, 選び直す, atkC);
      for (const c of 選び直す) {
        const cur = c.gate, nx = 決.get(c);
        if (!nx || nx === cur) continue;
        c.gate = nx; c.pinned = false;
        const wp = routeToCastleGate(MAP, nx, c.x, c.y);
        if (wp.length) { c.wp = wp; c.tx = wp[0].x; c.ty = wp[0].y; c.order = "前進"; c.stuck = 0; c.lastD = null; }
        b.log.push({ t: b.t, text: `${c.gen.name}隊は${nx.key}へ向かう。` });
      }
    }
    // 道順が尽きたのに門から遠いままの隊は、道順を組み直す
    for (const c of atkC) {
      if (c.wp && c.wp.length) continue;
      /* 列に控えている隊は、組み直さない（GDD 9.3）。
         控え口は門から百三十歩より遠いので、この段が五秒ごとに門へ引き戻し、
         列の留めと引っ張り合っていた。待っているのだから、道は要らない。 */
      if (c.gate待ち) continue;
      const gt = c.gate;
      if (!gt || gt.broken || !gateReachable(MAP, gt) || (gt.出城 && !出城が保つ(MAP))) continue;
      const gp = gatePos(MAP, 門の輪(MAP, gt), gt);
      if (Math.hypot(c.x - gp.x, c.y - gp.y) < 130) continue;
      c.reroute = (c.reroute || 0) - dt;
      if (c.reroute > 0) continue;
      c.reroute = 5;
      const wp = routeToCastleGate(MAP, gt, c.x, c.y);
      if (wp.length) { c.wp = wp; c.tx = wp[0].x; c.ty = wp[0].y; c.stuck = 0; c.lastD = null; }
    }

    /* 出城の勝ち鬨。出城に当たった寄せ手の隊が崩れれば、城方は勢いづく（一隊につき一度） */
    if (出城が保つ(MAP)) {
      for (const c of alive) {
        if (c.side !== b.attacker || !c.出城攻め || !c.routed || c.出城で崩れた) continue;
        c.出城で崩れた = true;
        b.log.push({ t: b.t, text: `${MAP.出城.name}に当たった${c.gen.name}隊が崩れた。城方は勢いづく。` });
        for (const o of defC) o.morale = Math.min(100, o.morale + 4);
      }
    }
    /* 出城の落ち（GDD 9.3）。塀の内に城方が一隊も残らず、寄せ手が入ったか門が破れて
       いれば、出城は落ちた。矢倉は焼け落ち、城方は気を落とし、寄せ手は勢いづく。
       はじめから守り手を置かなかった出城は、捨てたものとみる（響きは無い） */
    if (出城が保つ(MAP)) {
      const 出 = MAP.出城;
      const 内 = (c) => 出城の内か(MAP, c.mx == null ? c.x : c.mx, c.my == null ? c.y : c.my, 8);
      const 守る = defC.some(内), 入った = atkC.some(内);
      const 捨てた = !守る && !出.守られた;
      if (守る) 出.守られた = true;
      if (捨てた || (!守る && (入った || 出.gates.some((g) => g.broken)))) {
        出.落ちた = true; 出.落ちた刻 = b.t; 出.捨てた = 捨てた;
        for (const f of MAP.fac) if (f.出城 && f.hp > 0) f.hp = 0;
        b.mapDirty = true; MAP.nav = null;
        if (捨てた) b.log.push({ t: b.t, text: `${出.name}には守り手がいない。` });
        else {
          notify(b, `${出.name}が落ちた。矢倉は焼け落ちた。`, b.attacker === "P" ? "good" : "bad");
          for (const o of alive) {
            if (o.side !== b.attacker) o.morale -= 6;
            else o.morale = Math.min(100, o.morale + 4);
          }
        }
      }
    }

    // ── 城内の施設 ──
    const fsN = fieldScale();
    /* 城から射かける矢玉は、もとの三倍（矢倉も狭間も。GDD 9.3）。塀と櫓に拠る城方は、寄せ手を
       門へ取り付くまでに削る。もとは矢倉ひとつが一秒に四人ほど、狭間は射手四百で一秒に一人ほどで、
       寄せ手の損の多くは門が破れたあとの斬り合いで出ていた。門の硬さの二倍（castleMap.js）と
       合わせて、三日がかりの強攻で寄せ手が三倍なら六割ほど落ちるところに置く */
    /* 城の射の倍を三から0.5に改める（城攻めの四つの直し）。遊ぶ側の申し出は「城が強行で落とすのが
       困難」「特に城攻めでは敗走、撤退してしまい城攻めがさらに難しくなっている」であった（清洲城を
       七千で攻め、千五百の城方に一日目で落とせず、二日目で兵糧攻めに移った）。同じ形を組んで測ると、
       寄せ手は二日で七千のうち三千五百を失い、門は一つも破れず、損の九割余りは矢倉の矢玉であった。
       三倍は引き鉦の無いころに「三倍で六割落ちる」に合わせた値で、寄せ手は兵の八割を失うまで
       攻め続けて門を破っていた。引き鉦（下の 日の引き際）が入ってからは、門に取り付く前に矢玉で
       二割三割を失って引くので、四.七倍でも落ちなかった。矢倉は己の曲輪の外の敵だけを射ることに
       し（下の 矢倉）、門の順を待つ隊は竹束と仕寄りの陰に控え（下の 控えの陰）、采配の寄せ手は
       攻め口を分ける（攻め口を選ぶ）。そのうえで、ここの倍と門を破る速さ（門を破る倍）を、他家
       どうしの強攻と同じ見込み（core/kakomi.js 強攻の見込み：二倍で二割・三倍で六割・四倍で九割）
       に寄せて定めた。清洲・小谷・稲葉山・岡崎の四城（城方千五百）を采配の寄せ手に二度ずつ攻め
       させると、三倍で八度のうち六度、四倍で八度とも落ち、落とした寄せ手の損は三倍で五割、四倍で
       四割ほど（〇.六なら三倍で十二度のうち七度、四倍の損は四割七分）。二倍では、采配の寄せ手は
       一日目に引き鉦を打って兵糧攻めに移る（下の 日の引き際・上の 寄せ手の夜の思案）ので落ちない */
    const 城の射の倍 = 0.5;
    for (const f of MAP.fac) {
      if (f.hp <= 0) continue;
      if (f.kind === "矢倉") {
        // 近づいた寄せ手を射て兵を削る。竹束を担いだ隊は被害が軽い。
        f.cool -= dt;
        if (f.cool <= 0) {
          /* 矢倉は塀の上から外へ向けて射る。己の曲輪の内に入った敵には射かけない――そこは槍と刀の
             間合いである（下の 狭間 と同じ）。外の門を破ったあとも、外輪の矢倉が曲輪の内の寄せ手を
             射続けていたので、門を破ってからの損が攻めの前の損と同じほど出ていた */
          const tgt = atkC.filter((c) => Math.hypot(c.x - f.x, c.y - f.y) < 165 * fsN
            && !(MAP.layers[f.layer] && inLayer(MAP, MAP.layers[f.layer], c.mx == null ? c.x : c.mx, c.my == null ? c.y : c.my)))
            .sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
          if (tgt) {
            f.cool = 2.6;
            const kit = SIEGE_KIT[tgt.kit] || SIEGE_KIT["なし"];
            /* 出城の矢倉は鉄砲櫓。一発が重い（常の矢倉の三倍）。
               城の守りで寄せ手を最も削るのは、多くの城で矢倉である（出城の無い四城を測ると、三城で
               矢倉がいちばんで、寄せ手の損の四割から七割半。小さな館では斬り合いが勝る）。門の射手が
               持ち場を出ては呼び戻される往き来を止めると、本城の守りが固くなり、出城に将と兵を
               割いた城のほうが寄せ手の損が軽くなった（出城の有無で〇.九八倍。tests/demaru）。
               出城の値打ちは寄せ手を引きつけて射ることにあるので、出城の矢倉を一.五倍から上げた */
            let hit = 11 * kit.guard * (f.出城 ? 3 : 1) * 城の射の倍 * (tgt.gate待ち > 0 ? 控えの陰 : 1);
            const qs = tgt.squads.filter((q) => q.men > 0)
              .sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y));
            for (const q of qs) {
              if (hit <= 0) break;
              const take = Math.min(q.men, hit);
              q.men -= take; hit -= take;
              b.射損 = (b.射損 || 0) + take;          // 城から射かけて削った兵（試験と記録のため）
              /* 隊の損害帳にも付ける。ここを落としていたため、城から射かけて
                 削った兵が「損害」に一人も出ず、戦のあとで兵だけが減っていた。
                 遊ぶ側からは、勝ったのに兵が消えたようにしか見えない。 */
              tgt.loss[q.origin] = (tgt.loss[q.origin] || 0) + take;
              q.cohesion = Math.max(0, q.cohesion - 3);
            }
            tgt.morale -= 0.45;
            b.射気 = (b.射気 || 0) + 0.45;
            放った跡(b, "teppo", f.x, f.y, qs[0] ? qs[0].x : tgt.x, qs[0] ? qs[0].y : tgt.y, null, qs[0] || null);
          }
        }
      } else if (!MAP.layers[f.layer].gates.some((g) => g.broken)) {
        // 陣鐘は城方を励まし、寄せ手をじわじわ削る。曲輪を抜かれれば鳴りやむ。
        for (const c of defC) c.morale = Math.min(100, c.morale + 0.22 * dt);
        for (const c of atkC) c.morale -= 0.045 * dt;
      }
      // 寄せ手は施設を崩せる。取り付けば早く、射かければ遅い。
      let dmg = 0;
      for (const c of atkC) {
        if (Math.hypot((c.mx == null ? c.x : c.mx) - f.x, (c.my == null ? c.y : c.my) - f.y) > 260 * fsN) continue;
        const kit = SIEGE_KIT[c.kit] || SIEGE_KIT["なし"];
        for (const q of c.squads) {
          if (q.men <= 0) continue;
          const dq = Math.hypot(q.x - f.x, q.y - f.y);
          const st = ARM_STATS[q.type];
          if (dq < f.r + 30 * fsN) dmg += q.men * 0.011 * dt;
          else if (st.range > 0 && dq < st.range * 1.05) dmg += q.men * 0.0042 * (kit.shoot || 1) * dt;
        }
      }
      if (dmg > 0) {
        f.hp -= dmg;
        if (f.hp <= 0) {
          f.hp = 0; b.mapDirty = true; MAP.nav = null;
          b.log.push({ t: b.t, text: `${f.name}を崩した。` });
          if (f.kind === "矢倉") { for (const c of atkC) c.morale = Math.min(100, c.morale + 3); }
          else { for (const c of defC) c.morale -= 8; for (const c of atkC) c.morale = Math.min(100, c.morale + 5); }
        }
      }
    }
    /* 狭間からの射撃（GDD 9.3）。

       塀には狭間が切ってある。城方は壁の内に立ったまま、寄せて来る敵へ矢と
       鉄砲を放つ。これまでは矢倉だけが射ており、塀の兵は寄せ手が門に取り付く
       まで何もしなかった。野を渡って来る敵を黙って見ている城方はいない。

       坂を登る寄せ手が削られるのはここである。遠くから寄せるほど長く撃たれる。
       竹束を担いだ隊は被害が四割に収まるので、道具を選ぶ意味が出る。

       曲輪の中まで攻め込まれた相手には撃たない。そこは槍と刀の間合いであり、
       常の戦いの決まりが働く。二重に削ってはならない。 */
    for (const c of defC) {
      c.狭間 = (c.狭間 || 0) - dt;
      if (c.狭間 > 0) continue;
      const 射手 = c.squads.reduce((a2, q) => (q.men > 0 && ARM_STATS[q.type].range > 0 ? a2 + q.men : a2), 0);
      if (射手 < 20) { c.狭間 = 2.6; continue; }
      /* 出城の守り手は出城の塀の内から射る。出城は小さいので、前と両の横腹へ射かけられる */
      const 出城の守り = !!(c.holdGate && c.holdGate.出城 && 出城が保つ(MAP));
      const 層 = c.holdGate && (!c.holdGate.出城 || 出城の守り) ? 門の輪(MAP, c.holdGate) : MAP.layers[MAP.layers.length - 1];
      const R = 235 * fsN;
      /* 射かけられるのは、己の受け持つ塀の外にいる敵だけである。
         曲輪をぐるりと回った向こう側、角の陰にいる敵には矢は届かない。
         すべての門に守備隊を置くようにしてから、裏の門の兵まで表の寄せ手を
         射ていた。城の四方の兵が一点へ撃ち込む勘定になり、寄せ手が異様に削れた。 */
      const 芯x = MAP.cx + (出城の守り ? MAP.出城.ox : 0), 芯y = MAP.cy + (出城の守り ? MAP.出城.oy : 0);
      const 面 = Math.atan2(c.y - 芯y, c.x - 芯x);
      const 角 = Math.PI * (出城の守り ? 0.68 : 0.42);   // 七十六度まで（出城は百二十二度）。それより向こうは角の陰
      const 角の内 = (ax, ay) => {
        const 向 = Math.atan2(ay - 芯y, ax - 芯x);
        const d = Math.abs(((向 - 面 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        return d <= 角;
      };
      const 的 = atkC
        .filter((x) => {
          const ax = x.mx == null ? x.x : x.mx, ay = x.my == null ? x.y : x.my;
          if (Math.hypot(ax - c.x, ay - c.y) > R) return false;
          /* 門に取り付いた隊は門の押し合いで削れる。ただし出城の門は小さく、左右の塀の
             狭間から横ざまに射られる（出城の守り手は、取り付いた寄せ手も射る） */
          if (attached.has(x.id) && !出城の守り) return false;
          if (!角の内(ax, ay)) return false;
          return !inLayer(MAP, 層, ax, ay);          // 曲輪の中の敵は常の戦いに任せる
        })
        .sort((x, y2) => Math.hypot((x.mx == null ? x.x : x.mx) - c.x, (x.my == null ? x.y : x.my) - c.y)
          - Math.hypot((y2.mx == null ? y2.x : y2.mx) - c.x, (y2.my == null ? y2.y : y2.my) - c.y))[0];
      if (!的) { c.狭間 = 1.4; continue; }
      c.狭間 = 3.0;
      const kit = SIEGE_KIT[的.kit] || SIEGE_KIT["なし"];
      /* 出城は寄せ手を引きつけて射るための曲輪である。狭間は三方に切られ、土塁の上から
         撃ち下ろす。城の塀の狭間の三倍の矢玉を浴びせ、空堀に落ちた寄せ手にはさらに
         一.五倍（大坂冬の陣の真田丸。寄せ手は空堀の底から撃ち上げることもできなかった） */
      const 空堀の底 = 出城の守り && 出城の内か(MAP, 的.mx == null ? 的.x : 的.mx, 的.my == null ? 的.y : 的.my, MAP.t + MAP.出城.堀 + 4)
        && !出城の内か(MAP, 的.mx == null ? 的.x : 的.mx, 的.my == null ? 的.y : 的.my, MAP.t);
      let hit = 射手 * 0.0095 * kit.guard * (出城の守り ? (空堀の底 ? 4.5 : 3) : 1) * 城の射の倍 * (的.gate待ち > 0 ? 控えの陰 : 1);
      const qs = 的.squads.filter((q) => q.men > 0)
        .sort((x, y2) => Math.hypot(x.x - c.x, x.y - c.y) - Math.hypot(y2.x - c.x, y2.y - c.y));
      for (const q of qs) {
        if (hit <= 0) break;
        const take = Math.min(q.men, hit);
        q.men -= take; hit -= take;
        b.射損 = (b.射損 || 0) + take;
        的.loss[q.origin] = (的.loss[q.origin] || 0) + take;   // 狭間の射も損害帳に付ける
        q.cohesion = Math.max(0, q.cohesion - 2);
      }
      的.morale -= 0.3;
      b.射気 = (b.射気 || 0) + 0.3;
      /* 放つのは、的にいちばん近い守り手の組である。隊の芯（c.x, c.y）から描いていた
         ころは、曲輪の真ん中の誰もいない所から弾が飛んで見えた */
      if (qs[0]) {
        const 射手 = c.squads.filter((q) => q.men > 0)
          .sort((p, r) => Math.hypot(p.x - qs[0].x, p.y - qs[0].y) - Math.hypot(r.x - qs[0].x, r.y - qs[0].y))[0];
        放った跡(b, "teppo", 射手 ? 射手.x : c.x, 射手 ? 射手.y : c.y, qs[0].x, qs[0].y, 射手 || null, qs[0]);
      }
    }

    // 城の傾き。門と曲輪を失うほど城方は士気を保てない（GDD 9.3）
    // どの曲輪まで抜かれたかで測る。同じ曲輪の門をいくつ破っても、深さは変わらない。
    let deepest = -1;
    for (const l of MAP.layers) if (l.gates.some((g) => g.broken)) deepest = Math.max(deepest, l.i);
    const bw = deepest + 1, tw = MAP.layers.length;
    const hon = MAP.layers[MAP.layers.length - 1];
    const inL = (i) => atkC.some((c) => inLayer(MAP, MAP.layers[i], c.mx == null ? c.x : c.mx, c.my == null ? c.y : c.my));
    const deep = inL(MAP.layers.length - 1) ? 0.44 : MAP.layers.length > 2 && inL(MAP.layers.length - 2) ? 0.22 : 0.06;
    const fLost = MAP.fac.length ? MAP.fac.filter((f) => f.hp <= 0).length / MAP.fac.length : 0;
    b.press = clamp((bw / tw) * 0.52 + fLost * 0.14 + deep, 0, 1);
    /* 城の傾きで城方の士気を抑える。

       もとは上限を一気に八十二も下げ、しかもその場で切り落としていた。
       門がひとつ破れた瞬間に、城中の隊の士気が二十も三十も消える。
       城攻めでの士気の落ち方が異常に見えたのは、主にこれである。

       下げ幅を五十五に緩め、切り落とすのをやめて、じわりと近づける
       （一秒に一.六まで）。落城の気配が士気を蝕むことに変わりはないが、
       階段ではなく坂になる。 */
    const cap = 100 - 55 * b.press;
    for (const c of defC) {
      if (c.morale > cap) c.morale = Math.max(cap, c.morale - 1.6 * dt);
      if (inL(MAP.layers.length - 1)) c.morale = Math.max(0, c.morale - 1.4 * dt);
      if (b.死兵) c.morale = Math.max(c.morale, 30);   // 死兵は士気では崩れない（上の 囲みを測る）
    }
  }

  /* side ごとに格子へ振り分け、近傍だけを調べる。

     升目の鍵は数にする。文字を繋いだ鍵（"12,7"）は、組ひとつにつき四十九回
     作っては捨てることになる。関ヶ原の盤は組が三千五百あるので、刻ごとに
     十七万の文字が生まれていた（測ったら、この探索だけで一こまの三割八分）。 */
  const CS = 90;
  const KEY = (gx, gy) => gx * 8192 + gy;
  const grids = { P: new Map(), E: new Map() };
  const 組の帳 = new Map();                         // 組の id → [隊, 組]。相手を覚えておくために要る
  for (const c of alive) {
    if (c.ambush && !c.revealed) continue;
    const gmap = grids[c.side];
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const k = KEY((q.x / CS) | 0, (q.y / CS) | 0);
      let arr = gmap.get(k);
      if (!arr) { arr = []; gmap.set(k, arr); }
      arr.push([c, q]);
      組の帳.set(q.id, [c, q]);
    }
  }
  // 城攻めでは、壁や閉じた門を隔てた相手とは戦えない
  /* 出城のまわり（塀と空堀の帯）。出城の塀は十歩しかないので、目と鼻の先でも塀を隔てている
     ことがある。ここだけは近くても塀の真ん中を確かめる（城の塀は持ち場が塀から離れている） */
  const 出城際 = MAP && MAP.出城 && !MAP.出城.落ちた
    ? (x, y) => 出城の内か(MAP, x, y, MAP.t + 6) && !出城の内か(MAP, x, y, -MAP.t - 6) : null;
  const wallBetween = (x1, y1, x2, y2) => {
    if (!MAP) return false;
    if (Math.abs(x2 - x1) + Math.abs(y2 - y1) < 22) {                 // 目と鼻の先は調べるまでもない
      if (!出城際 || (!出城際(x1, y1) && !出城際(x2, y2))) return false;
      const tt = terrainAt((x1 + x2) / 2, (y1 + y2) / 2);
      return tt === "wall" || tt === "gate" || tt === "tower";
    }
    for (let k = 1; k <= 2; k++) {
      const t2 = k / 3;
      const tt = terrainAt(x1 + (x2 - x1) * t2, y1 + (y2 - y1) * t2);
      if (tt === "wall" || tt === "gate" || tt === "tower") return true;
    }
    return false;
  };
  const nearestFoeSquad = (c, q) => {
    const gmap = grids[c.side === "P" ? "E" : "P"];
    const cx = (q.x / CS) | 0, cy = (q.y / CS) | 0;
    let best = null, bd = 1e9;
    for (let ring = 0; ring <= 3; ring++) {
      for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const arr = gmap.get(KEY(cx + dx, cy + dy));
        if (!arr) continue;
        for (const [f, e] of arr) {
          const d = Math.hypot(e.x - q.x, e.y - q.y);
          if (d < bd) { bd = d; best = { f, e, d }; }
        }
      }
      if (best && bd <= ring * CS) break;      // この輪より外に、より近い敵はいない
    }
    // 壁や閉じた門を隔てていれば、その相手とは戦えない
    if (best && MAP && wallBetween(q.x, q.y, best.e.x, best.e.y)) return [null, 1e9];
    /* 組み合った相手は、そう易々と取り替えない（GDD 8.3）。

       毎瞬いちばん近い敵を選び直していた。門前のように敵味方が密集する場では、
       ほぼ同じ隔たりの敵が幾つも並ぶので、選ぶ相手が瞬きのたびに入れ替わる。
       相手が替われば目指す先も替わるので、組はその場で小刻みに震えた。
       実測では、城攻めで動いた標本の三六％が前と逆へ折り返していた。

       いま組み合っている相手が生きていて、間合いのうちにいるなら、そのまま
       組み合い続ける。乗り換えるのは、よほど近い敵が現れたときだけである。 */
    const 前 = q.foeId && 組の帳.get(q.foeId);
    if (前) {
      const [pf, pe] = 前;
      const pd = Math.hypot(pe.x - q.x, pe.y - q.y);
      const 見える = pe.men > 0 && !(MAP && wallBetween(q.x, q.y, pe.x, pe.y));
      const 間合 = Math.max(46, (ARM_STATS[q.type].range || 0) * 1.2);
      if (見える && pd < 間合 && (!best || bd > pd * 0.8)) {
        return [{ f: pf, e: pe, d: pd }, pd];
      }
    }
    if (best) q.foeId = best.e.id;
    return best ? [best, bd] : [null, 1e9];
  };
  /* 敵が遠い隊は、組ごとの探索そのものを省く（GDD 8.3）。

     組は最も遠くて二百七十歩先の敵としか関わらない（弓の届きが百九十歩）。
     隊と隊の中どころが、互いの広がりを足しても届かぬほど離れているなら、
     その隊の組は一つとして敵に触れない。関ヶ原のように広い盤では、
     大半の隊が大半の刻をそうして過ごしている。 */
  for (const c of alive) {
    let 広 = 0;
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const d = Math.hypot(q.x - c.x, q.y - c.y);
      if (d > 広) 広 = d;
    }
    c.広がり = 広;
  }
  for (const c of alive) {
    c.敵が近い = false;
    for (const o of alive) {
      if (o.side === c.side) continue;
      if (Math.hypot(o.x - c.x, o.y - c.y) < c.広がり + o.広がり + 320) { c.敵が近い = true; break; }
    }
  }
  for (const c of alive) {
    /* いちばん近い敵の組までの隔たりを覚えておく（GDD 8.3）。

       触れ合う隔たりで足を止めるのは、槍が届いてからでよい。鶴翼のように
       前が窪んだ陣では、翼の差し渡しで止まると懐の組に穂先が届かない。
       組と組が噛み間に入っていないなら、塊はもう一歩寄れるものとする。 */
    c.組の最近 = c.組の最近次 == null ? Infinity : c.組の最近次;
    c.組の最近次 = null;
    if (!c.敵が近い) {
      for (const q of c.squads) { q.foe = null; q.link = null; q.顔敵 = null; q.顔隊 = null; }
      continue;
    }
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const st = ARM_STATS[q.type];
      const [melee, mdist] = nearestFoeSquad(c, q);
      q.foe = melee ? { x: melee.e.x, y: melee.e.y, d: mdist } : null;
      /* 顔を向ける相手は、たやすく替えない（GDD 8.3。向きの決め方は、組の足の段の
         「組の向き」を参照）。いちど顔を向けた相手は、討たれるか、百四十歩より離れるか、
         別の敵がその七割より近くへ寄るまで、替えない。噛み合い・間合い・射かけの相手
         （q.foe・q.link）は、これまでどおりいちばん近い敵で決める。 */
      {
        const 今 = q.顔敵;
        let 保つ = false;
        if (今 && 今.men > 0 && melee) {
          const 隔 = Math.hypot(今.x - q.x, 今.y - q.y);
          保つ = 隔 < 140 && mdist > 隔 * 0.7;
        }
        if (!保つ) { q.顔敵 = melee ? melee.e : null; q.顔隊 = melee ? melee.f : null; }
      }
      if (melee && mdist < (c.組の最近次 == null ? Infinity : c.組の最近次)) c.組の最近次 = mdist;
      q.link = null;
      if (!melee) continue;
      const terr = TERRAIN[q.地];
      /* 噛み合う間合い。ふだんは二十二歩だが、槍衾は穂先が長い。
         構えた側・構えを衝く側は、離れても穂先が届いて斬り結び続ける。
         これが無いと、当たった直後に押し合いで離れ、衾が空を切る。 */
      /* 背中越しに率いている手勢（field.js 率いの刻比）は、盤の組どうしの斬り合いに入らない。手勢の組は噛み合わず
         （足を止められず、間合いへ引き寄せられない）、手勢との斬り合いの損は、どちらへも盤では付けない。手勢の兵と
         敵の兵とは、背中越しで一人ずつ槍を合わせる（hitori/senaka.js 手勢の突き合い）。遊ぶ人の申し出：「部隊が敵と
         戦うよう指示したら基本的に動けなくなってしまいます」「掛かれはあくまでも一人のときに槍をついていたのを部隊
         全体で突くようにするだけに」。敵の組は、手勢に向かって噛み合う（足を止め、間合いを詰める） */
      const 我が率い = !!率いの刻比(b, c), 相手が率い = !!率いの刻比(b, melee.f);
      if (mdist < 噛み間 && 我が率い) { /* 率いている手勢の組は噛み合わない（上） */ }
      else if (mdist < 噛み間) {
        /* 退いている隊は組み合わない。背を向けて離れていく。
           相手を掴み直すこともしないし、相手からも掴まれない。
           ただし離れきるまでは追い討ちの刃を受ける（下の applyDamage は通る）。 */
        const 引く = c.withdraw || c.routed;
        const 相手も引く = melee.f.withdraw || melee.f.routed;
        if (!引く) {
          q.engaged = true; q.噛む隊 = melee.f;                 // 噛み合った相手の隊（接敵の段の 噛む敵、横撃の気づきに使う）
          if (!相手も引く && !相手が率い) { if (!melee.e.engaged) melee.e.噛む隊 = c; melee.e.engaged = true; }
          /* 一番槍（風雲モードの功名。hitori/koumyou.js）：その側でいちばん先に敵と槍を合わせた隊 */
          if (!b.一番槍) b.一番槍 = {};
          if (!b.一番槍[c.side]) b.一番槍[c.side] = { 隊: c.id, t: b.t };
          if (!相手も引く && !b.一番槍[melee.f.side]) b.一番槍[melee.f.side] = { 隊: melee.f.id, t: b.t };
          q.link = { x: melee.e.x, y: melee.e.y };      // 組み合っている相手
          q.噛み刻 = b.t;                                // 噛み合った刻。持ち場へ戻すのを控える
          /* 噛み合いは間合いを保つ（GDD 8.3）。

             もとは毎瞬たがいへ詰め寄っていた。双方が同じことをするので二つの組は
             重なるまで寄り、重なれば近傍の敵が入れ替わり、また別の方へ詰め寄る。
             これが門前の「小刻みな震え」の正体である。

             槍を合わせる間合いというものがある。離れていれば詰め、詰まりすぎれば
             それ以上は寄らない。間合いに収まっていれば、その場で斬り結ぶ。 */
          const 間合 = 15;
          if (mdist > 間合 + 2) {
            const pull = 1.6 * dt;
            const ax = ((melee.e.x - q.x) / Math.max(1, mdist)) * pull;
            const ay = ((melee.e.y - q.y) / Math.max(1, mdist)) * pull;
            // 詰め寄るときも淵は踏まない。水の中で槍を合わせに行く道理はない
            const 寄れる = (nx, ny) => (MAP && MAP.出城 ? passableFor(c, b, nx, ny) : passable(nx, ny)) && 淵を踏めるか(c, b, nx, ny, q.地)
              && 柵を踏めるか(c, nx, ny) && !柵を挟む(q.x, q.y, nx, ny, c.side);   // 柵越しに槍を合わせる。柵の中へは寄らない
            if (寄れる(q.x + ax, q.y + ay)) { q.x += ax; q.y += ay; }
            else if (寄れる(q.x + ax, q.y)) q.x += ax;
            else if (寄れる(q.x, q.y + ay)) q.y += ay;
          }
        }
        // 接戦の火花。見づらくならないよう間引いて出す。
        if (b.fx.length < 200 && (c.side === "P" || c.seen)) {
          const mx2 = (q.x + melee.e.x) / 2, my2 = (q.y + melee.e.y) / 2;
          if (Math.random() < dt * 2.4) {
            b.fx.push({ k: "clash", x: mx2, y: my2, t: 0, life: 0.34, big: c.chargeT > 0 });
          }
          /* 土煙。火花だけでは、遠目にどこで槍を合わせているのか読めない。
             踏み荒らされた地から土が立つ。長く残し、薄く広げる。 */
          if (Math.random() < dt * 1.5) {
            b.fx.push({ k: "dust", x: mx2 + (Math.random() - 0.5) * 16, y: my2 + (Math.random() - 0.5) * 16,
              t: 0, life: 1.1 + Math.random() * 0.6, r0: 5 + Math.random() * 4 });
          }
        }
        /* 横撃・背面撃の判じ（GDD 8.3）。

           これまでは「噛まれている組の顔がどこを向いているか」で測っていた。
           ところが組は、間近の敵のほうへ顔を向ける（この下の q.facing を参照）。
           横から噛まれた組もすぐ振り向くので、横撃の利はほとんど立たなかった。

           兵が振り向くのと、陣形が向き直るのは別の事である。横から来た敵へ
           その辺の兵が槍を向けても、隊の列はまだ元の向きに伸びている。
           だから軸は陣の向き（placeSquads の 陣向き）に取る。
           陣ごと向き直るには「転回」の下知が要り、その間は陣形が削れる。 */
        const 敵の陣向 = melee.f.陣向き == null ? melee.f.facing : melee.f.陣向き;
        const ang = Math.atan2(q.y - melee.e.y, q.x - melee.e.x);
        const rel = Math.abs(((ang - 敵の陣向 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const flank = rel > 2.2 ? 2.0 : rel > 1.1 ? 1.45 : 1.0;
        const charge = q.type === "kiba" && terr.charge ? 1 + c.gen.valor / 260 : 1;
        const push = c.chargeT > 0 && terr.charge ? 1.3 : 1;              // 突撃中の圧力
        const guard = melee.f.order === "守備" ? 0.85 : 1;                 // 密集して守る側は硬い
        /* 騎馬の本領と天敵（GDD 8.4）。

           騎馬は、崩れた敵にこそ強い。隊列の乱れた組への白兵は五割五分増し、
           崩走中の隊へは七割増し――討死の大半は崩走で出る、という史実の写しである。
           崩れた隊は騎馬に追われているあいだ、息をつけない（立ち直りが遅れる）。

           逆に、構えた槍衾へ正面から乗り入れれば勢いは三分五厘削がれ、
           穂先の返しを受ける。それでも騎馬は強い（白兵一.九）――ただし
           「崩れた槍・横から回った槍」との差が、はっきり出るようになる。 */
        let 騎 = 1;
        if (q.type === "kiba") {
          if (melee.f.routed) { 騎 *= 1.7; melee.f.追われ = b.t; }
          else if (melee.e.cohesion < 40) 騎 *= 1.55;
          if (flank === 1.0 && melee.f.衾 && !相手が率い) {
            騎 *= 0.5;
            // 穂先の返し。受け止めた槍組の厚みに応じて、馬側が削られる
            applyDamage(b, c, q, 1.0 * (melee.e.men / 50) * terr.fight * dt,
              1, melee.f.gen.valor, melee.f, melee.e);
          }
        }
        /* 後ろが押し支える（GDD 8.3）。

           塊と塊がすれ違えなくなったので、槍を合わせるのは前列だけになった。
           人の戦としてはそれが正しい。ただし戦う組が三分の一に減ったぶん、
           決着までの時が倍近くに延びた（百三十二秒→二百三十五秒）。日没までの
           長さは変えていないのだから、これでは引き分けばかりになる。

           実の戦でも、前列だけが働くのではない。後ろは槍を押し込み、傷ついた者と
           入れ替わり、崩れた所を埋める。だから「後ろにどれだけ控えているか」で
           前列の働きが変わるものとする。厚みのある隊ほど押しが強い。 */
        const 支え = 1 + clamp(((c.立つ組数 || 1) / Math.max(1, c.噛み組数 || 1) - 1) * 0.05, 0, 0.35);
        /* 陣形の乱れ（GDD 8.3）。

           横腹や背から噛まれた隊は、内に敵を入れて列が割れる。味方同士が
           槍を合わせる向きを失い、押し支えも効かない。攻めは三割落ち、
           受けも三割五分ぶん脆くなる。乱れの度合いは、噛まれている組のうち
           何割が前の九十度より外から噛まれているかで測る（下の c.乱れ）。 */
        const 乱れ攻 = 1 - 0.30 * (c.乱れ || 0);
        const 乱れ受 = 1 + 0.35 * (melee.f.乱れ || 0);
        /* 将の器量は、槍先そのものに効く（GDD 8.3 / 6.2）。

           測ると、器量九十の将は六十の将に比べて白兵の取り分がわずか一割しか
           無かった。内訳は士気（八十七→九十一.五）と結束（六十九→七十七）の
           二つだけで、武勇にいたっては騎馬の駆けにしか効いていない――兵の
           二割にしか届かない。蘭徹斯特の二乗則で効く盤では、一割の差は兵数
           五分の差にしかならない。名将を揃えても一.二倍の兵に勝てなかった
           （器量九十対六十で一対一.二の勝率が八分）のはこれが元である。

           統率は隊列を保ち、武勇は槍先を鋭くする。どちらも白兵の働きそのもの
           であるから、ここで直に掛ける。
             器量 六十 … 一.〇〇（これまでと同じ）
             器量 九十 … 一.一七
             器量 四十五 … 〇.九二
           九十対四十五で二割七分の差。結束と士気の差と合わせて四割ほどになる。 */
        const 器 = 0.72 + ((c.gen.lead || 60) + (c.gen.valor || 60)) / 428;
        /* 鍛えた兵は、槍の使い方そのものが違う（GDD 6.3 / 8.3）。

           練度は結束と崩れ際には効くようにしたが、槍先には触れていなかった。
           鍛えるとは、隊列を保つことだけを習うのではない。
             練度七十 … 一.〇〇　練度八十八 … 一.〇六　練度五十五 … 〇.九五 */
        const 練れ = 0.78 + (q.練 == null ? 70 : q.練) / 318;
        /* 高みの利（GDD 8.1）。相手より高ければ強く、低ければ弱い。

           地べたの力（TERRAIN.fight）は「そこで戦う難しさ」であって、
           「相手より高い」ことではない。山へ攻め登る隊にも頂の隊と同じ
           一.二八が付いていたので、拠った高みが利かなかった。
           効き方は測って決めた。はじめ一段あたり一割八分（山の頂と麓で一.三六
           対〇.七四、比にして一.八四）としたところ、山を守った寡兵が一.四三倍の
           兵を八割七分で撃ち返した（交換比二.〇六）。勝てることと、必ず勝つことは
           違う。一割二分に落ち着かせる。
             丘の頂から麓へ 一.一二／麓から丘の頂へ 〇.八九（比 一.二五）
             山の頂から麓へ 一.二四／麓から山の頂へ 〇.八一（比 一.五四） */
        /* 高みの利は、槍を合わせている組の足もとで測る。

           一度、隊の居場所どうしで測るように改めたことがある。組の足もとでは
           高さの差が平均〇.〇〇――寄せ手が頂まで登り切って同じ高さで殴り合う
           ――ので、高みの利が一度も立たないと見たからである。ところが隊の
           居場所で測っても差は〇.〇二しかなく（受け手〇.八四、寄せ手〇.八二）、
           得るものが無いまま、背後から衝かれた隊の損じだけが二百七十五人から
           三百三人へ増えた（tests/sokumen 三）。平らな野でも、隊の中心が
           わずかに低いだけで不利が付くからである。組の足もとへ戻す。

           山に拠った受け手が弱かったのは、高みの利ではなく結束の天井が
           丘にまで掛かっていたことと、頂に居ない守り手が持ち場を失って
           敵へ歩き出していたことであった（それぞれ engine の 地の上限、
           ai の 頂際 を見よ）。 */
        const 高差 = clamp((q.高 || 0) - (melee.e.高 || 0), -2, 2);
        const 高みの利 = 高差 >= 0 ? 1 + 高差 * 0.12 : 1 / (1 - 高差 * 0.12);
        const 死兵の力 = b.死兵 && c.side !== b.attacker && !c.後詰 ? 1.1 : 1;   // 死兵は斬り合いの力が一割増す（城兵だけ）
        const 柵越 = 柵越しの倍(c, q, melee.e);   // 柵越しの斬り合い（saku.js）。外から斬り込めば半分、内から突けば一割五分増し
        if (!相手が率い) applyDamage(b, melee.f, melee.e,
          st.melee * (q.men / 50) * (0.45 + q.cohesion / 160) * (0.6 + c.morale / 200)
          * terr.fight * flank * charge * push * guard * 支え * 騎 * (1 - c.fatigue / 260)
          * 乱れ攻 * 乱れ受 * 器 * 練れ * 高みの利 * 死兵の力 * 柵越 * dt,
          flank, c.gen.valor * (c.chargeT > 0 ? 1.2 : 1), c, q);
      } else if (st.range > 0 && mdist < st.range && q.cool <= 0 && !(c.撃ち控え && 我が率い && !(c.放ち盤 != null && b.t - c.放ち盤 < 放ちの窓))) {
        /* 弓・鉄砲の手勢を背中越しに率いているあいだは、放ての下知（hitori/senaka.js 突く。c.放ち要求 を stepBattle が c.放ち盤 に
           写す）から 放ちの窓 のうちだけ放つ（撃ち控え。hitori/tezei.js 手勢を組む）。控えているあいだに 初弾の利 が溜まる */
        if (melee.f.seen || mdist < TERRAIN[melee.e.地 || terrainAt(melee.e.x, melee.e.y)].sight * fieldScale()) {
          /* 三段の構え（GDD 8.4）。

             鉄砲を三組以上並べた隊は、放つ者・込める者を分けて撃ち継げる。
             実効の間が四.二秒から二.八秒へ縮む。数を揃えることに意味が出る。 */
          q.cool = (q.type === "teppo" && (c.鉄砲組数 || 0) >= 3) ? 2.8 : st.rof;
          /* 初弾の利（GDD 8.4）。

             六秒以上放たずに引きつけ、間合いの内（八割）で放つ最初の斉射は
             一.五倍。狙いを定め、火蓋を切って待った一発である。 */
          const 初弾 = (b.t - (q.放った刻 == null ? -99 : q.放った刻) >= 6
            && mdist < st.range * 0.8) ? 1.5 : 1;
          q.放った刻 = b.t;
          b.発射数 = b.発射数 || {};
          b.発射数[c.id] = (b.発射数[c.id] || 0) + 1;
          q.aim = { x: melee.e.x, y: melee.e.y, t: b.t };   // 狙っている相手
          if (c.side === "P" || c.seen) 放った跡(b, q.type, q.x, q.y, melee.e.x, melee.e.y, q, melee.e);
          const wet = q.type === "teppo" ? WEATHER[b.weather].teppo : 1;
          /* 出城の土塁と板塀は、内の者を矢玉から守る（castleMap.js 出城を組む）。
             塀の外から射かけても、狭間の陰の者には三分の一しか当たらない */
          const 塀陰 = MAP && MAP.出城 && !MAP.出城.落ちた && 出城の内か(MAP, melee.e.x, melee.e.y)
            && !出城の内か(MAP, q.x, q.y, 4) ? 0.34 : 1;
          applyDamage(b, melee.f, melee.e, st.vol * wet * 初弾 * (q.men / 50) * (0.5 + q.cohesion / 150) * terr.fight * 塀陰, 1, c.gen.valor, c, q);
        }
      }
    }
  }

  for (const c of alive) {
    const ratio = corpsMen(c) / Math.max(1, corpsMax(c));
    const fighting = c.squads.some((q) => q.engaged);
    // 陣形を変えている間は隊列が乱れ、動きも鈍る
    if (c.reformT > 0) {
      c.reformT -= dt;
      for (const q of c.squads) q.cohesion = Math.max(0, q.cohesion - 1.6 * dt);
    }
    // 突撃は長く続かない。時間が切れれば通常の接戦へ戻る。
    if (c.chargeT > 0) {
      // 突撃の経過（上の 突撃の足 の駆け出し）。新たな突撃の下知で残りが増えたら、数え直す
      if (c.chargeT > (c.前chargeT || 0) + 1e-6) c.突撃経過 = 0;
      c.突撃経過 = (c.突撃経過 || 0) + dt;
      c.chargeT -= dt;
      const wear = c.formation === "鋒矢" ? 1.0 : 2.2;
      for (const q of c.squads) q.cohesion = Math.max(0, q.cohesion - wear * dt);
      if (c.chargeT <= 0) { c.chargeT = 0; c.突撃経過 = 0; if (c.order === "突撃") c.order = "接戦"; }
    }
    c.前chargeT = c.chargeT;
    /* 突き崩し（上の 崩しの敷居・崩しの溜め・割れの秒）。突撃中に噛み合っている相手との勢いの比が敷居を超えるあいだ
       溜まり、溜めに届けば相手の陣が割れる。割れた隊は士気と隊列を削られ、割れの秒のあいだ突き抜けられる。 */
    if (c.chargeT > 0 && c.噛む敵 && fighting && !率いの刻比(b, c) && !率いの刻比(b, c.噛む敵)) {
      const o = c.噛む敵;
      c.崩し勢 = Math.max(0, (c.崩し勢 || 0) + (突きの勢い(c, o) - 崩しの敷居) * dt);
      if (c.崩し勢 >= 崩しの溜め && !割れている(b, o, c)) {
        o.割れ = { by: c.id, まで: b.t + 割れの秒 };
        c.崩し勢 = 0;
        o.morale = Math.max(0, o.morale - 12);
        for (const q of o.squads) if (q.men > 0) q.cohesion = Math.max(0, q.cohesion - 15);
        b.log.push({ t: b.t, text: `${c.gen.name}隊が${o.gen.name}隊の陣を突き崩した。` });
      }
    } else c.崩し勢 = 0;
    if (c.order === "守備") for (const q of c.squads) q.cohesion = Math.min(100, q.cohesion + 1.1 * dt);
    // 前線が薄くなれば予備隊を繰り上げる
    const front = c.squads.filter((q) => !q.reserve && q.men > 0).length;
    const res = c.squads.filter((q) => q.reserve && q.men > 0);
    if (res.length && front < c.squads.filter((q) => !q.reserve).length * 0.55) {
      res[0].reserve = false;
      if (!c.feats.includes("予備投入")) c.feats.push("予備投入");
    }
    // 総大将が前線に出ているか（敵との距離・接戦・射撃圏内）
    if (c.gen.lord && !c.detach) {
      const near = alive.some((o) => o.side !== c.side && Math.hypot(o.x - c.x, o.y - c.y) < 190);
      if (near || fighting) c.frontTime = (c.frontTime || 0) + dt;
    }
    // 槍を合わせている刻。分遣（騎馬の回り込み）を出す頃合いを測るのに使う。
    c.噛み刻 = fighting ? (c.噛み刻 || 0) + dt : 0;
    /* 傷ついた前列を、後ろの新手と入れ替える（GDD 8.3）。
       槍を合わせているあいだ、七秒ごとに見る。 */
    if (fighting && !城内(c.x, c.y)) {
      c.入替刻 = (c.入替刻 || 0) - dt;
      if (c.入替刻 <= 0) {
        c.入替刻 = 10;
        const n = 前列を入れ替える(c);
        if (n && c.side === "P") b.log.push({ t: b.t, text: `${c.gen.name}隊が前列を入れ替えた。` });
      }
    }
    /* 横腹・背を噛まれた度合い。陣の向きを軸に、噛まれている組の相手が
       前の九十度より外に居るかを数える。中へ侵されるほど一に近づく。 */
    {
      const 陣向 = c.陣向き == null ? c.facing : c.陣向き;
      let 噛 = 0, 横 = 0;
      const 横数 = new Map();
      for (const q of c.squads) {
        if (q.men <= 0 || !q.engaged || !q.foe) continue;
        噛++;
        const a = Math.atan2(q.foe.y - q.y, q.foe.x - q.x);
        const r = Math.abs(((a - 陣向 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (r > 1.1) { 横++; if (q.噛む隊) 横数.set(q.噛む隊, (横数.get(q.噛む隊) || 0) + 1); }
      }
      c.乱れ = 噛 > 0 ? 横 / 噛 : 0;
      /* 横腹・背を噛んでいる相手と、噛まれ始めた刻（上の 横撃の気づき秒）。気づくまでは組も陣も振り向かない
         （組の向き の段と、横撃に気づいて向き直る）。噛み合いは刻みごとに立ったり消えたりするので、一刻で忘れると
         気づくまでの二〜四秒がいつまでも溜まらない（横から当てた盤で、守る側の組の顔が最後まで陣の向きのまま
         であった。tests/sokumen 四）。噛みの粘り秒 のあいだ噛まれなければ忘れる */
      {
        const 刻 = c.横撃刻 && typeof c.横撃刻 === "object" ? c.横撃刻 : (c.横撃刻 = {});
        let 元 = null, n = 0;
        for (const [f, k] of 横数) {
          const e = 刻[f.id];
          if (e) { e.見 = b.t; e.隊 = f; e.組 = k; } else 刻[f.id] = { 始: b.t, 見: b.t, 隊: f, 組: k };   // 組：横から噛まれている組の数
          if (k > n) { 元 = f; n = k; }
        }
        for (const id of Object.keys(刻)) if (b.t - 刻[id].見 > 噛みの粘り秒) delete 刻[id];
        if (!元) { let 新 = -1; for (const id of Object.keys(刻)) if (刻[id].見 > 新) { 新 = 刻[id].見; 元 = 刻[id].隊; } }
        c.横撃元 = 元 && !元.dead && !元.destroyed ? 元 : null;
      }
      // 列が割れていく。乱れた組は向きもずれ、見た目にも隊形が崩れる。
      if (c.乱れ > 0.2) {
        for (const q of c.squads) {
          if (q.men > 0) q.cohesion = Math.max(0, q.cohesion - c.乱れ * 1.8 * dt);
        }
      }
    }
    // 前列で槍を合わせている組の数。後ろが支える度合いを測るのに使う。
    c.噛み組数 = c.squads.filter((q) => q.men > 0 && q.engaged).length;
    c.立つ組数 = c.squads.filter((q) => q.men > 0).length;
    /* 隊の練れ。損害で士気がどれだけ削れるかに使う（applyDamage の 堪え）。 */
    { let 和 = 0, 数 = 0;
      for (const q of c.squads) if (q.men > 0) { 和 += q.練 == null ? 70 : q.練; 数++; }
      c.練 = 数 ? 和 / 数 : 70; }
    c.鉄砲組数 = c.squads.filter((q) => q.men > 0 && q.type === "teppo").length;
    c.槍組数 = c.squads.filter((q) => q.men > 0 && q.type === "yari").length;
    c.fatigue = clamp(c.fatigue + (fighting ? 1.1 : c.order === "待機" ? -1.4 : 0) * dt, 0, 100);
    if (c.pinch >= 2) c.morale -= (c.pinch - 1) * 0.22 * dt;   // 挟まれると士気がじわりと落ちる
    // 押し引きの覚え。刻とともに褪せる（半減およそ七秒）
    const 褪 = Math.pow(0.905, dt);
    c.功 = (c.功 || 0) * 褪; c.損 = (c.損 || 0) * 褪;
    /* 士気の上げ下げ（GDD 8.7）。

       もとは兵の残りだけで決めていた。押していようが押されていようが、兵さえ
       残っていれば上がり、減れば下がる。戦の綾がまるで映らない。

       改めて、次の三つで動かす。
         一、槍を合わせている間は、押していれば上がり、押されていれば下がる。
             押し引きは、この十秒ばかりに討った兵と討たれた兵の差で測る。
         二、戦っていなければ、少しずつ戻る。将の器量が高いほど早く戻る
             （統率五分・武勇三分・知略二分。将が立て直すのは、この三つの技である）。
             敵が間近で睨み合っているうちは、戻りは鈍い。
         三、崩れた隊は、敵の目の届かぬ所まで退けば、より早く戻る。
             敵に追われていれば、逆に削られる。 */
    const 器量 = ((c.gen.lead || 60) * 0.5 + (c.gen.valor || 60) * 0.3 + (c.gen.wit || 60) * 0.2);
    const 立ち直り = 0.30 + clamp((器量 - 45) / 55, 0, 1.1) * 0.45;
    const 敵近 = alive.some((o) => o.side !== c.side && !o.routed
      && Math.hypot(o.x - c.x, o.y - c.y) < 240);
    /* 溜めた削れを、少しずつ効かせる（GDD 8.7）。

       一撃ごとにその場で引くと、大きな損害を受けた刻に士気が階段状に落ちる。
       一秒に一.二までとし、残りは次の刻へ持ち越す。落ちる速さに歯止めが
       掛かるので、崩れるときも崩れ方が緩やかになる。 */
    if (c.士気の溜 > 0) {
      /* 城攻めはさらに緩める。門の押し合いは、小さな城方の隊にとって
         損害の割が大きく出るので、同じ削れでも士気の落ち方が急になる。
         測ってみると、城方は毎秒一.二ずつ落ち、五十秒で八十八から十四まで
         下がっていた。門ひとつの攻防で城中の隊が総崩れになる勘定である。 */
      /* 筋書きの一戦（関ヶ原など）は、士気の落ちを緩める（GDD 8.9）。
         一回で遊びきる戦であるから、半刻で総崩れになっては筋書きが進まない。
         史実の関ヶ原も、六時間のあいだ押し合っていた。 */
      const 早さ = b.筋書き ? 0.72 : 城内(c.x, c.y) ? 0.7 : 1.2;
      const 引く = Math.min(c.士気の溜, 早さ * dt);
      c.morale -= 引く; c.士気の溜 -= 引く;
      if (c.士気の溜 < 0.01) c.士気の溜 = 0;
    }
    let 動 = 0;
    if (fighting) {
      const 押し = ((c.功 || 0) - (c.損 || 0)) / Math.max(70, corpsMax(c) * 0.05);
      動 = clamp(押し, -1.1, 1.1) * 0.35;
    } else if (敵近) {
      動 = 立ち直り * 0.3;
    } else {
      動 = 立ち直り * (c.routed ? 1.6 : 1);
    }
    if (c.routed && 敵近) 動 -= 0.4;                    // 追われている崩れ隊は削られる
    // 総大将が前線に出れば全軍の士気が上がる（GDD 8.7）
    const near = alive.some((o) => o.side === c.side && o.gen.lord && Math.hypot(o.x - c.x, o.y - c.y) < 260);
    c.morale = clamp(c.morale + (動 + (ratio - 0.45) * 0.35 + (near ? 0.3 : 0)) * dt, 0, 100);
    /* 密集防御から戻る（GDD 8.3）。

       三方から取り付かれた隊は方陣を組む。ところが一度組んだら二度と解けず、
       関ヶ原で測ると五十隊のうち二十隊が終始「密集防御」のままであった。
       囲みが解けたなら、陣は元へ戻さねばならない。方陣は攻めの鈍い陣なので、
       解かぬままでは押し返せず、盤は密集防御の札で埋まる。 */
    if (c.boxed) {
      if ((c.pinch || 0) <= 1) {
        c.囲み解け = (c.囲み解け || 0) + dt;
        if (c.囲み解け > 6) {
          c.boxed = false; c.囲み解け = 0;
          c.formation = c.元の陣 || "横陣"; placeSquads(c, false);
          b.log.push({ t: b.t, text: `${c.name}隊は囲みを脱し、${c.formation}に戻った。` });
        }
      } else c.囲み解け = 0;
    }
    if (!c.routed && !c.boxed && fighting) {
      if ((c.pinch || 0) >= 3) {
        c.元の陣 = c.formation;
        c.boxed = true; c.formation = "方陣"; placeSquads(c, false);
        b.log.push({ t: b.t, text: `${c.name}隊が包囲されかけ、方陣で密集防御に移った。` });
        c.feats.push("密集防御");
      }
    }
    /* 崩れ（GDD 8.7）。

       士気が十五を切れば、その隊はもう戦えない。掴み合いを解いて退く。
       兵の残りでも崩れる。もとは四分の一で崩れ、まだ戦える隊が盤から消えるので
       十五分の一まで下げたが、下げすぎた。士気の落ち方を緩めたところ、隊は
       士気では崩れなくなり、兵が一割四分になるまで戦って全滅同然になった。
       二割二分に戻す。三隊のうち二隊を失えば、その隊はもう戦列を保てない。 */
    /* 崩れる際は、将の器量と兵の練れで動く（GDD 8.7 / 6.2）。

       もとは「士気十五、あるいは兵二割二分」の決め打ちで、誰が率いていようと
       同じ所で崩れた。名将の手勢も新兵も、同じ二割二分で走り出す。器量と練度が
       盤に出ない元の一つがこれである――戦の決着は討ち取りよりも崩れで付くの
       だから、崩れ際が動かなければ、将も鍛錬も勝敗を動かさない。

       鍛えた兵は粘り、気の据わった将は踏み止まらせる。
         器量六十・練度七十 … 兵二割二分／士気十五（これまでと同じ）
         器量九十・練度八十八 … 兵一割四分／士気十一
         器量四十五・練度五十五 … 兵二割六分／士気十七 */
    const 崩れ器量 = (c.gen.lead || 60) * 0.5 + (c.gen.valor || 60) * 0.3 + (c.gen.wit || 60) * 0.2;
    const 崩れ練 = c.squads.length
      ? c.squads.reduce((a2, q) => a2 + (q.練 == null ? 70 : q.練), 0) / c.squads.length : 70;
    const 崩れ際 = clamp(0.22 - (崩れ器量 - 60) / 550 - (崩れ練 - 70) / 900, 0.11, 0.30);
    const 気の際 = clamp(15 - (崩れ器量 - 60) * 0.12, 9, 20);
    const 死兵 = MAP && b.死兵 && c.side !== b.attacker && !c.後詰;
    if (!c.routed && ((!死兵 && c.morale <= 気の際) || ratio < 崩れ際 * (死兵 ? 0.5 : 1))) {
      c.routed = true; c.order = "敗走";
      c.立て直し = null; c.退き門 = null; c.崩れた刻 = b.t;
      for (const q of c.squads) { q.engaged = false; q.link = null; }   // 崩れた者は掴み合いを解いて走る
      notify(b, `${隊の呼び名(c)}が崩れ、退いた。`, c.side === "P" ? "bad" : "good");   // notify が記録にも書く（二行にしない）
      /* そばの味方が揺らぐ。分遣隊（百人ほどの組）の崩れは、本隊の崩れの三割しか響かない（城攻めの四つの
         直し。遊ぶ側の申し出は「双方共に簡単に敗走してしまう」であった） */
      const 響き = c.detach || c.組下の組 != null ? 0.3 : 1;      // 預かる隊から出した組下の組（百五十人ほど。hitori/kumishita.js）も分遣隊と同じ
      for (const o of alive) if (o.side === c.side && Math.hypot(o.x - c.x, o.y - c.y) < 200) o.morale -= 6 * 響き;
    }
    /* 隊の引き際（GDD 8.7）。

       崩れた隊は盤の上で息をつくので、勝った側に追い回されて削られ続ける。
       隊を預かる者は、そこまで待たない。三隊のうち一隊も残らぬところまで
       削られたら、あるいは士気が尽きたら、戦場を離れる。

       これが効くのは、他家の隊と、遊ぶ側が委ねた隊だけである（delegated）。
       手ずから率いる隊を盤が勝手に退かせては、采配にならない。引くも引かぬも
       遊ぶ側が決める。委ねたのなら、他家と同じ判断で退く。 */
    /* 引き際は、削られ切る前に来る（GDD 8.7）。

       もとは「兵が一割になるか、士気が尽きるか」であった。ところが隊は二割二分で
       崩れるので、この目に掛かる隊はほとんどいない。つまり委ねた隊は、退くより先に
       潰れていた。戦を預かる者は、そこまで待たない。

       大勢が決したなら――盤の上の味方が敵の半ばを大きく割ったなら――半ばまで
       削られた隊、気の萎えた隊から順に戦場を離れる。軍を残して退くのは恥ではない。 */
    const 我が兵 = alive.filter((o) => o.side === c.side).reduce((a2, o) => a2 + corpsMen(o), 0);
    const 敵の兵 = alive.filter((o) => o.side !== c.side).reduce((a2, o) => a2 + corpsMen(o), 0);
    const 大勢 = 我が兵 / Math.max(1, 我が兵 + 敵の兵);
    if (!c.withdraw && !c.潰 && !c.dead && delegated(b, c)
      && (ratio <= 0.10 || c.morale <= 0
        /* 早めの引き際は、野の戦だけの話である。城に籠る側に退く先は無い――
           城が持ち場なのだから、崩れても内の曲輪へ下がるのが筋である（下の 内の門へ退く）。
           これを分けずに入れたところ、城方が二隊、城を捨てて盤の外へ歩いて出た。 */
        /* 大勢の目は、筋書きの一戦が資料で緩められる（b.引き際の大勢。kassen.js）。長篠の武田は初めから
           一対二.七で数に劣るので、〇.三四のままでは一隊が半ばまで削れた途端に次々と戦場を退き、五分で軍が
           退いた。史実では未の刻まで五番手が懸かった */
        || (!(MAP && c.side !== b.attacker && !c.後詰) && 大勢 < (b.引き際の大勢 || 0.34)
          && (ratio <= 0.45 || c.morale <= 28)))) {
      退かせる(b, c, true);                              // 統制のとれた退却
      notify(b, `${隊の呼び名(c)}は支えきれず、戦場を退いた。`, c.side === "P" ? "bad" : "good");
      continue;
    }

    /* 崩れた隊の行方。

       これまでは盤の外へ走り去って、そのまま退場した。八割の兵を抱えたまま
       戦場から消えるので、野戦も城攻めも尻すぼみに終わっていた。

       いまは、いくさ場のうち敵のいない所まで退いて息をつく。士気が三十四まで
       戻れば戦列に復する。ただし逃げ場がなく、追われて士気も兵も尽きたときは、
       盤の外へ落ちるほかない（潰走）。落ちた隊の将は捕らわれやすい。 */
    if (c.routed && !c.潰) {
      if (c.morale <= 0 || corpsMen(c) <= 0) {
        c.潰 = true;
        b.log.push({ t: b.t, text: `${c.name}隊は支えを失い、戦場を落ちていった。` });
      } else if (c.morale >= 40 && ratio >= 0.26 && !c.withdraw   // 戦場を退くと決めた隊は、戦列には戻らない
        && b.t - (c.崩れた刻 || 0) > 30 && !(c.立ち直り数 >= 1)
        && b.t - (c.追われ || -99) > 8) {                 // 騎馬に追われているうちは息をつけない
        /* 兵が戻らぬ隊は立ち直らない。

           崩れる目は二つある――士気が十五を切ること、兵が十五分の一を割ること。
           士気は休めば戻るが、兵は戻らない。それを見ずに戦列へ返していたので、
           返した刻にもう一度「兵が足りぬ」で崩れ、また退き、また返る。
           立ち直ってから再び崩れるまでの間を測ったら、平均〇秒であった。
           これが「敗走と復帰をすぐに繰り返す」の正体である。 */
        /* 立ち直れるのは一度きり。

           二度三度と戻れるようにしたところ、崩れては戻り、戻っては崩れる隊が
           出た。盤の上では旗が上がったり下がったりし続け、戦の綾が読めない。
           一度崩れて持ち直した隊が、もう一度崩れたなら、その日はもう戦えない。 */
        c.立ち直り数 = (c.立ち直り数 || 0) + 1;
        c.routed = false; c.潰 = false; c.立て直し = null;
        c.order = "待機"; c.tx = c.x; c.ty = c.y;
        for (const q of c.squads) q.cohesion = Math.max(q.cohesion, 40);
        notify(b, `${隊の呼び名(c)}が立ち直り、戦列に戻った。`, c.side === "P" ? "good" : "bad");
        b.log.push({ t: b.t, text: `${c.name}隊が立ち直った。` });
      } else {
        /* 退き場へ走る。着いて、敵が寄って来なければ、そこで息をつく。

           はじめは「敵が近くになければその場に留まる」としていたが、崩れた所は
           たいてい敵の目の前である。留まった隊は追い立てられ、士気が戻るどころか
           尽きて盤を落ちた。六十五隊が崩れて、立ち直ったのは十隊しかなかった。
           崩れたら、まず走る。走った先で息をつく。 */
        /* 囲師必闕（上の 囲みを測る）。囲みの空いた方があれば、気の尽きた城兵はそこから
           落ち延びる。十秒ほど走ったのち、あるいは城山を出れば盤を去る */
        if (MAP && c.side !== b.attacker && !c.後詰 && !c.落ち延び && !b.死兵 && b.囲み && b.囲み.空き.length
          && c.morale < 25 && !c.引き取り) {
          const 方 = 囲みの方ら.filter(([名]) => b.囲み.空き.includes(名))
            .sort((p1, p2) => Math.hypot(c.x - MAP.cx - Math.cos(p1[1]) * 500, c.y - MAP.cy - Math.sin(p1[1]) * 500)
              - Math.hypot(c.x - MAP.cx - Math.cos(p2[1]) * 500, c.y - MAP.cy - Math.sin(p2[1]) * 500))[0];
          const R = MAP.域 ? MAP.域.r * 1.2 : Math.max(FIELD.w, FIELD.h);
          c.落ち延び = { x: clamp(MAP.cx + Math.cos(方[1]) * R, 40, FIELD.w - 40), y: clamp(MAP.cy + Math.sin(方[1]) * R, 40, FIELD.h - 40),
            方: 方[0], 刻: b.t };
          c.sortie = true; c.holdGate = null; c.立て直し = null;
          b.log.push({ t: b.t, text: `${c.name}隊は囲みの空いた${方[0]}から落ち延びようとしている。` });
        }
        if (MAP && c.落ち延び) {
          c.tx = c.落ち延び.x; c.ty = c.落ち延び.y;
          if (b.t - c.落ち延び.刻 > 10 || (MAP.域 && !城の域か(c.x, c.y))) {
            c.dead = true; c.落ちた = true;
            notify(b, `${c.gen.name}隊は囲みの空いた${c.落ち延び.方}から落ち延びた。`, c.side === "P" ? "bad" : "good");
          }
        } else if (MAP && c.side !== b.attacker && !c.後詰) {
          /* 城方はひとつ内の門へ下がる（GDD 9.3）。後詰は野の隊として、来た方へ退く（下の else）。

             野なら敵の来ない所まで走ればよいが、城の中でそれをやると、
             壁を背にした隅で息をつくことになり、門はがら空きになる。
             城方が崩れたら、内の曲輪へ下がって門を背に息をつき、立ち直ったら
             そのままその門を守る。それが城の戦い方である。

             選び直すのは、受け持ちの門が破れたときだけ。敵が近いからと
             選び直していては、壁ごしの敵に押されて奥へ奥へと下がってしまう。 */
          /* 出城で崩れた隊は、背の口から大手門の内へ引き取る（まっすぐ走れば出城の塀に貼りつく） */
          if (!c.引き取り && c.holdGate && c.holdGate.出城 && 出城の内か(MAP, c.x, c.y, 40)) {
            const 道 = 出城の退き道(MAP);
            if (道) { c.引き取り = { 道: 道.道.map((p) => ({ ...p })), 門: 道.門, 刻: b.t };
              b.log.push({ t: b.t, text: `${c.name}隊は${MAP.出城.name}を捨て、${道.門.key}の内へ逃げ込む。` }); }
          }
          if (c.引き取り) { 引き取りを進める(b, c); c.立て直し = null; c.退き門 = c.holdGate; }
          else if (!c.立て直し || !c.退き門 || c.退き門.broken) {
            const 先 = 内の門へ退く(b, c);
            if (先) {
              c.立て直し = 先.場; c.退き門 = 先.門;
              if (先.門) c.holdGate = 先.門;          // 立ち直ったらこの門を守る
              /* 内の輪の外にいれば、道を辿って門の前まで走り、内へ迎え入れられる
                 （まっすぐ走れば内の輪の塀に貼りつき、追い討ちに討たれる） */
              if (先.門 && !inLayer(MAP, 門の輪(MAP, 先.門), c.x, c.y)) {
                const 道 = routeToCastleGate(MAP, 先.門, c.x, c.y);
                if (道 && 道.length) c.引き取り = { 道: 道.map((q) => ({ ...q })), 門: 先.門, 刻: b.t };
              }
              b.log.push({ t: b.t, text: `${c.name}隊は${先.名}の内へ下がって立て直す。` });
            }
          }
          if (c.立て直し && !c.引き取り) { c.tx = c.立て直し.x; c.ty = c.立て直し.y; }
        } else {
          const 迫る = (p) => alive.some((o) => o.side !== c.side && !o.routed && !o.destroyed
            && Math.hypot(o.x - p.x, o.y - p.y) < 260);
          const 着いた = c.立て直し && Math.hypot(c.立て直し.x - c.x, c.立て直し.y - c.y) < 70;
          if (!c.立て直し || 迫る(c.立て直し) || (着いた && 迫る(c))) c.立て直し = 退き場(b, c);
          c.tx = c.立て直し.x; c.ty = c.立て直し.y;
        }
      }
    }
    if (c.潰 || c.withdraw) {
      // 退く先は自陣の側。決め打ちの「南」では、自陣が北にある戦で敵陣へ歩いてしまう。
      const p2 = 退き先(b, c); c.tx = p2.x; c.ty = p2.y;
      /* 戦場の外へ落ち延びた隊は退場させる。横に抜けた場合も見落とさない。
         境は盤の縁で、画面にはその線を引いてある（draw.js 境の線を引く）。遊ぶ側の申し出は
         「撤退した部隊が範囲線を越えたら完全撤退に」であった。もとは縁から六十歩外で
         退場させていたので、線を越えた隊が少しのあいだ盤の外に見えていた */
      if (c.y > FIELD.h || c.y < 0 || c.x > FIELD.w || c.x < 0) c.dead = true;
    }
    if (corpsMen(c) <= 0 && !c.destroyed) {
      c.destroyed = true; c.order = "待機";
      /* 潰した隊を控える（風雲モードの勲功。hitori/fuun.js 預かる隊の勲功）。最後に損害を与えた敵の隊の手柄とする */
      if (c.最後の手) { b.隊を潰した = b.隊を潰した || {}; b.隊を潰した[c.id] = c.最後の手; }
      notify(b, `${c.gen.name}隊は壊滅した。`, c.side === "P" ? "bad" : "good");
    }
  }

  /* 手勢の勘定。

     崩れた隊を丸ごと除いていたので、一隊崩れただけで勝敗が決することがあった。
     崩れても盤の上にいて、立ち直れば戦列に戻るのだから、半ばに数える。
     盤を落ちた隊（潰走）と、手ずから退かせた隊だけを除く。 */
  const 勘 = (side) => b.corps.filter((c) => c.side === side && !c.dead && !c.潰 && !c.withdraw && !c.日和見)
    .reduce((s, c) => s + corpsMen(c) * (c.routed ? 0.5 : 1), 0);
  const pm = 勘("P"), em = 勘("E");
  // 本丸を押さえれば城は落ちる（GDD 9.3）
  if (MAP) {
    const h = MAP.layers[MAP.layers.length - 1];
    // 本丸に「兵が」入っているかで見る。隊の代表点だけでは壁の内と外を取り違える。
    const inHon = (c) => c.squads.some((q) => q.men > 0 && inLayer(MAP, h, q.x, q.y));
    const atk = b.corps.some((c) => !c.dead && !c.destroyed && !c.routed && c.side === b.attacker && inHon(c));
    const def = b.corps.some((c) => !c.dead && !c.destroyed && !c.routed && c.side !== b.attacker && inHon(c));
    if (atk && !def) {
      b.hold = (b.hold || 0) + dt;
      if (b.hold > 12) {
        b.phase = "over"; b.result = b.attacker; b.captured = true;
        notify(b, "本丸を押さえた。城は落ちた。", b.attacker === "P" ? "good" : "bad");   // notify が記にも書く
        return;
      }
    } else b.hold = 0;
  }
  /* 攻めあぐねた戦は、そこで終いにする（GDD 8.8）。

     川を挟む、渡り場が詰まる、道が引けない――両軍が互いに届かぬまま刻だけが
     過ぎることがある。日没までは千二百秒あるので、遊ぶ側は何も起こらぬ盤を
     延々と眺めることになる。遊ぶ側の申し出は「撤退した相手がマップ外に出たのに
     合戦が終わらない（場合によっては引き分けになる）」であった。

     止まった戦は、次の三つがいずれも起こらぬことで知れる。
       一、どこかで槍が合っている
       二、両軍の最も近いところが縮んでいる（まだ寄せている）
       三、兵が減っている（矢玉は飛んでいる）
     加えて、遊ぶ側が下知を出していれば、まだ戦は動いているものとみなす。

     三分（百八十秒）そのどれも起こらなければ、寄せ手は攻めあぐねたのである。
     兵を退く――引き分けではなく、寄せ手の退却として裁く。日没の引き分けは、
     槍を合わせながら決着がつかなかった戦のために取っておく。 */
  if (!b.膠着) b.膠着 = { 刻: b.t, 近: Infinity, 兵: Infinity, 道: Infinity, 見た: -9 };
  if (b.t - b.膠着.見た >= 1) {
    b.膠着.見た = b.t;
    const 立つ = (sd) => b.corps.filter((c) => c.side === sd && !c.dead && !c.destroyed
      && !c.潰 && !c.withdraw && !c.日和見);
    const P立 = 立つ("P"), E立 = 立つ("E");
    let 近 = Infinity;
    for (const a of P立) for (const z of E立) {
      const d = Math.hypot(a.x - z.x, a.y - z.y);
      if (d < 近) 近 = d;
    }
    const 兵 = [...P立, ...E立].reduce((t, c) => t + corpsMen(c), 0);
    const 噛 = b.corps.some((c) => !c.dead && !c.destroyed && c.squads.some((q) => q.engaged));
    /* 城攻めの盤では、寄せ手が道順を辿って道のりを縮めているあいだも、まだ寄せているうちに
       数える。広い盤では、城方が落とした橋を避けて浅瀬へ回る道が、しばらく城から遠ざかる
       向きに延びる。両軍の隔たりだけを見ていたので、浅瀬へ向かう寄せ手を三分で「攻めあぐね
       た」と裁き、強攻を委ねると寄せ手は一人も損じぬまま囲みへ戻っていた */
    let 道 = Infinity;
    if (MAP) {
      道 = 0;
      for (const c of b.attacker === "P" ? P立 : E立) {
        const wp = c.wp;
        if (!wp || !wp.length) continue;
        let d = Math.hypot(wp[0].x - c.x, wp[0].y - c.y);
        for (let i = 0; i + 1 < wp.length; i++) d += Math.hypot(wp[i + 1].x - wp[i].x, wp[i + 1].y - wp[i].y);
        道 += d;
      }
    }
    /* 二と三は、最後に動きを認めたときの値と比べる。

       もとは比べる値を毎秒いまの値へ引き直していた。それでは一秒のうちに四十歩縮む
       か二十人減るかしか見えず、ゆっくり寄せる隊（足軽の足は一秒に三十余歩）や、
       矢玉で少しずつ削り合う戦（一秒に二十人より遅い減り）を「何も起こらない」と
       数えていた。上の注の二「まだ寄せている」、三「矢玉は飛んでいる」と食い違う。
       兵が増えた（後詰が入った）ときは、増えた所から減りを数え直す */
    if (噛 || 近 < b.膠着.近 - 40 || 兵 < b.膠着.兵 - 20 || 道 < b.膠着.道 - 40 || (b.手出し || -9) > b.膠着.刻) {
      b.膠着.刻 = b.t; b.膠着.近 = 近; b.膠着.兵 = 兵; b.膠着.道 = 道;
    } else if (兵 > b.膠着.兵) b.膠着.兵 = 兵;
  }
  if (b.t - b.膠着.刻 > 180) {
    b.phase = "over"; b.orderly = true;
    /* 攻めあぐねたと言えるのは、受け手が道を塞いでいるときだけである（GDD 8.8）。

       測った――一隊を森に伏せるだけで、兵力差に関わりなく勝率が七割五分になった。
       一対一.四三でも、一対二でも、一対三でも、ぴたりと同じ七割五分である。
       十二戦のうち九勝、そのすべてが「攻めあぐね」で、打ち破った戦は一つも無い。
       交換比は〇.五五から〇.八九――負けているのに勝ちになっていた。

       からくりはこうである。丘の三隊が討ち取られたあと、森に伏せた一隊だけが
       残る。伏せた隊は見えぬから噛めず、寄せ手は取り付く相手を失う。槍も合わず、
       隔たりも縮まず、兵も減らぬまま百八十秒が過ぎ、「寄せ手は攻めあぐねた」と
       裁かれる。野には寄せ手しか立っていないのに、である。

       攻めあぐねとは「立ちはだかる者を破れなかった」ことである。立ちはだかる者が
       いないなら、それは攻めあぐねではない。道を塞ぐ隊――崩れておらず、退いても
       おらず、伏せてもいない隊――が受け手に一つも無ければ、寄せ手の勝ちとする。 */
    const 塞ぐ = (sd) => b.corps.filter((c) => c.side === sd && !c.dead && !c.destroyed
      && !c.潰 && !c.withdraw && !c.routed && !c.日和見 && !(c.ambush && !c.revealed)
      && corpsMen(c) > 0).length;
    const 受 = b.attacker === "P" ? "E" : "P";
    if (塞ぐ(受) === 0 && 塞ぐ(b.attacker) > 0) {
      b.result = b.attacker;
      const 文2 = MAP ? "城方は野に立つ者を失い、寄せ手が攻め口を押さえた。"
        : "立ちはだかる者は無く、寄せ手が野を押さえた。";
      notify(b, 文2, b.result === "P" ? "good" : "bad");
      return;
    }
    b.result = b.attacker === "P" ? "E" : "P";
    const 文 = MAP ? "寄せ手は攻め口を開けぬまま刻を費やし、囲みへ戻った。"
      : "寄せ手は攻めあぐね、兵を退いた。";
    notify(b, 文, b.result === "P" ? "good" : "bad");
    return;
  }
  /* 采配の寄せ手の日の引き際（上の 日の引き際）。手ずから率いる遊ぶ側には効かせない */
  if (MAP && (b.attacker !== "P" || b.委ねた) && b.t >= (b.引き際を見た || 0) + 1) {
    b.引き際を見た = b.t;
    const 訳 = 日の引き際(b);
    if (訳) { 引き鉦を打つ(b, 訳); return; }
  }
  // 日没。攻撃側だけを一律敗北にはせず、両軍が兵を退く（GDD 8.8）
  if (b.t >= b.dusk) {
    /* 数日がかりの城攻め（下の 夜を明かす）。日数が残っていれば夜の段へ移る */
    if (MAP && b.日数 && (b.日 || 1) < b.日数) {
      b.phase = "night"; b.夜 = { 日: b.日 || 1 };
      b.log.push({ t: b.t, text: `${日の名(b.日 || 1)}の日が暮れた。両軍とも兵を引いて夜を待つ。` });
      return;
    }
    b.phase = "over"; b.orderly = true;
    if (MAP) {
      // 城攻めは日暮れで打ち切り。城は落ちず、寄せ手は囲みへ戻る。
      b.result = b.attacker === "P" ? "E" : "P";
      if (b.日数) {
        /* 数日がかりの強攻を尽くした。選ぶまでもなく兵糧攻めに移る（上の 兵糧攻めに移る） */
        b.兵糧攻めへ = true;
        b.log.push({ t: b.t, text: `${日の名(b.日 || 1)}の日が暮れた。強攻で城は落ちず、寄せ手は兵糧攻めに移った。` });
      } else b.log.push({ t: b.t, text: "日が暮れた。城は落ちず、寄せ手は囲みへ戻った。" });
    } else {
      b.result = "日没";
      b.log.push({ t: b.t, text: "日が落ちた。両軍とも兵を退いた。" });
    }
    return;
  }
  if (b.retreat === "P" && pm === 0) { b.phase = "over"; b.result = "E"; b.orderly = true; return; }

  /* 戦の終わり（GDD 8.8 / 9.3）。

     これまでは「兵が三割を切ったら攻めきれず退く」「二割二分を切ったら城を開く」
     としていた。日はまだ高く、士気も七割あるのに、勝手に囲みを解いてしまう。
     退くか退かぬかは、采配を預かる者の決めることであって、盤が決めることでは
     ない。それに、兵が三割減っただけで軍が消えるのでは、戦にならない。

     終わるのは、次のいずれかに限る。
       一、日が暮れる
       二、片方の兵が尽きる（盤の上に一兵も残らない）
       三、片方の士気が尽きる（残る隊がみな士気零）
       四、片方の隊がひとつ残らず盤を去る（撤退・潰走・壊滅）
         、あるいは残る隊がみな崩れたまま三十秒が過ぎる（総崩れ）
     城攻めではこれに「本丸を押さえる」が加わる（上で見た）。 */
  if (!b.総崩れ) b.総崩れ = {};
  const 尽きた = (side) => {
    const 生 = b.corps.filter((c) => c.side === side && !c.dead && !c.destroyed && !c.潰 && !c.withdraw && !c.日和見);
    if (!生.length) return "隊が尽きた";                     // 四
    const 兵 = 生.reduce((a, c) => a + corpsMen(c), 0);
    if (兵 <= 0) return "兵が尽きた";                        // 二
    const 気 = 生.reduce((a, c) => a + c.morale * corpsMen(c), 0) / Math.max(1, 兵);
    if (気 <= 0.5) return "士気が尽きた";                    // 三
    /* 残る隊がひとつ残らず崩れているとき（総崩れ）。

       崩れた隊は盤の上で息をついているので、右の三つには当たらない。
       ところが采配は崩れた隊を狙わないので、勝った側は立ち尽くし、負けた側は
       休んだまま、日が暮れるまで何も起こらない。それは戦ではない。
       三十秒それが続いたら、戦列は無いものとみなす。 */
    if (生.every((c) => c.routed)) {
      if (!b.総崩れ[side]) b.総崩れ[side] = b.t;
      if (b.t - b.総崩れ[side] > 30) return "総崩れ";
    } else b.総崩れ[side] = 0;
    return null;
  };
  /* 軍としての引き際（GDD 8.8）。

     右の四つは「もう一兵も動かせない」ところまで待つ判じである。隊ごとには
     士気十五・兵二割二分で崩れる仕掛けがあるが、崩れた隊は盤の上で息をつく
     ので、戦そのものは終わらない。勝った側が追い回し、負けた側は削られ続ける。
     測ると、負けた側は初めの兵の一割から一割三分まで減ってから終わっていた。

       四千五百 対 三千（六度）  受け手の残り 一割三分・平均百五十秒
       六千 対 三千             受け手の残り 九分

     実際の野戦はそうではない。三方ヶ原の徳川も、姉川の浅井も、負けはしたが
     軍は残って城へ退いた。全滅するまで戦うのは、退き場を失ったときだけである。

     軍を預かる者は、支えきれぬと見れば退く。兵が初めの十分の一を切るか、
     残る隊の士気が尽きたら、その軍は退く。統制のとれた退却として扱うので、
     将が討たれ捕らわれる目も下がる。退いた兵は城へ戻る（画面の側で数える）。 */
  const 引き際 = (side) => {
    const 生 = b.corps.filter((c) => c.side === side && !c.dead && !c.destroyed && !c.潰 && !c.withdraw && !c.日和見);
    if (!生.length) return null;                       // 「隊が尽きた」で既に拾う
    /* 城方は、本丸の門が破れるまで退かない（城に籠った兵に退く先は無い）。門ごとに戦えば
       城兵は減るので、兵が五分の一を切ったところで城を明け渡していた――本丸の門も破られぬ
       うちに、二の丸で踏み止まっていた城が「軍を退いた」として落ちた（GDD 9.3） */
    if (MAP && side !== b.attacker && !本丸が開いたか(MAP)) return null;
    const 初 = (b.initial || {})[side] || 0;
    const 兵 = 生.reduce((a, c) => a + corpsMen(c), 0);
    if (初 > 0 && 兵 <= 初 * 0.20) return "兵が五分の一を切り、軍を退いた";
    const 気 = 生.reduce((a, c) => a + c.morale * corpsMen(c), 0) / Math.max(1, 兵);
    if (気 <= 15) return "士気が尽き、軍を退いた";
    return null;
  };
  /* 軍としての引き際も、委ねた側にだけ効かせる。遊ぶ側が手ずから率いて
     いるあいだは、退くか踏み止まるかを盤が決めてはならない。 */
  const 委ねた側 = (side) => side !== "P" || b.委ねた;
  const P退 = 委ねた側("P") ? 引き際("P") : null;
  const E退 = 引き際("E");
  if (P退 || E退) {
    b.phase = "over";
    b.orderly = true;                                  // 統制撤退。将の目減りが軽い
    b.result = P退 && E退 ? (pm > em ? "P" : "E") : (P退 ? "E" : "P");
    const 負 = P退 ? "P" : "E";
    const 名 = 負 === b.attacker ? "寄せ手" : MAP ? "城方" : "受け手";
    b.log.push({ t: b.t, text: `${名}は${P退 || E退}。` });
    return;
  }

  const P尽 = 尽きた("P"), E尽 = 尽きた("E");
  if (P尽 || E尽) {
    b.phase = "over";
    b.result = P尽 && E尽 ? (pm > em ? "P" : "E") : (P尽 ? "E" : "P");
    const 負 = P尽 ? "P" : "E";
    const 名 = 負 === b.attacker ? "寄せ手" : MAP ? "城方" : "受け手";
    if (MAP && b.result === b.attacker) b.opened = true;
    b.log.push({ t: b.t, text: `${名}は${P尽 || E尽}。` });
    notify(b, `${名}は${P尽 || E尽}。`, (b.result === "P") ? "good" : "bad");
  }
}
