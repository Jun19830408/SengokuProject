import { MAP, axisOf, fromUV, 門の口先, gatePos, gateReachable, navPath, nearestOpenGate, routeToCastleGate, 門の輪, 出城が保つ, 出城の退き道, 城の中の道, 堀の岸へ, 門の控え所 } from "./castleMap.js";
import { 渡りの場, 野の道, 道のり } from "./route.js";
import { 騎馬の回り口, 回り口, 要所を守る, 所を探る, 見失った所, 守る要所, 守りの兵, 親に残す兵, 殿の割, 殿の底, 殿の頂, 殿の所, 殿を務める, 渡り場ら } from "./kaname.js";
import { ARM_STATS, FORESTS, HILLS, MAX_CORPS_MEN, RIVER, VILLAGES, WOODS, fieldScale, hasRiver, nearestOf, riverShift, terrainAt, 実の場, 高み, 高みの格 } from "./field.js";
import { clamp } from "../core/util.js";
import { ARMS } from "../data/roads.js";
import { FIELD, MAX_CORPS, passable } from "./field.js";

export const FORMATIONS = ["横陣", "鶴翼", "魚鱗", "鋒矢", "雁行", "方陣", "長蛇"];

// 陣形は数値補正ではなく50人組の実配置。兵科ごとに置きたい位置を持たせる（GDD 8.4）
// wx＝中央0〜翼1、wy＝前0〜後1。原点からの距離は直属を内側へ寄せるのに使う。
export const FORM_ROLE = {
  横陣: { yari: [0.35, 0.10], kiba: [0.90, 0.30], yumi: [0.30, 0.80], teppo: [0.20, 0.72] },
  鶴翼: { yari: [0.45, 0.15], kiba: [1.00, 0.45], yumi: [0.25, 0.70], teppo: [0.15, 0.62] },
  魚鱗: { yari: [0.30, 0.08], kiba: [0.25, 0.05], yumi: [0.35, 0.85], teppo: [0.25, 0.75] },
  鋒矢: { yari: [0.20, 0.10], kiba: [0.10, 0.02], yumi: [0.45, 0.92], teppo: [0.35, 0.85] },
  雁行: { yari: [0.35, 0.20], kiba: [0.95, 0.35], yumi: [0.30, 0.80], teppo: [0.20, 0.70] },
  方陣: { yari: [0.90, 0.30], kiba: [0.55, 0.75], yumi: [0.20, 0.50], teppo: [0.15, 0.45] },
  長蛇: { yari: [0.40, 0.15], kiba: [0.40, 0.55], yumi: [0.35, 0.85], teppo: [0.30, 0.78] },
};

// 陣形の組み直しにかかる時間。統率が高いほど速い（最大6秒）
export const reformTime = (gen) => clamp(7.6 - (gen ? gen.lead : 55) / 16, 2.0, 6.0);

export const FORM_NOTE = {
  横陣: "正面が広く、多くの組が同時に槍を合わせられる。側面は薄い。",
  鶴翼: "両翼を前へ張り出して敵を包み込む。中央は薄く、押し込まれると崩れやすい。",
  魚鱗: "先端に槍と騎馬を集めて一点を破る。正面は狭く、側面を突かれやすい。",
  鋒矢: "矢尻に騎馬を置いて一点へ突き入る突撃専用の陣。突撃が長く続き隊列も崩れにくいが、守りは最も薄い。",
  雁行: "斜めに構え、片翼を前に出す。移動しながら当たるのに向く。",
  方陣: "四方に槍を向けて密集する。包囲や乱戦に強いが、攻めは鈍い。",
  長蛇: "縦一列。狭い道や渡河には向くが、横から突かれると総崩れになる。",
};


export function rot(sx, sy, th) {
  const c = Math.cos(th), s = Math.sin(th);
  return [-sx * s - sy * c, sx * c - sy * s];
}

// 50人組の占める幅（10人駒5個ぶん）に合わせ、組と組が隙間なく並ぶ間隔にする。
export const KOMA = 5.0;                 // 10人駒の間隔

export const SP = 5 * KOMA + 2;          // 50人組の横間隔 ≒ 組の幅

export const ROW = KOMA + 6;             // 列（段）の間隔

/* 陣の縦横（GDD 8.4）。

   組の横間隔 SP は二十七歩、段の間隔 ROW は十一歩である。したがって、組を
   縦横おなじ数だけ並べても、実際の形は横に二.四五倍長い。そこへ「組数の
   平方根の二.二倍を横に並べる」という決めを重ねていたので、横陣は
   正面：奥行が五.四対一になっていた。

   測ると、井伊直政三千六百で正面二百八十一m・奥行五十三m。黒田長政五千四百で
   三百四十六m・六十二m。家康の旗本一万で四百五十四m・八十八mである。
   四百五十mの正面に一列で並ぶ隊は、実在しない。

   史実の一備（七百〜千人）は正面五十〜九十m・奥行九十〜百四十mで、正面より
   奥行のほうが深い。数千の大身はその備を二段三段に重ねたので、隊全体では
   おおむね正方形に近づく。

   そこで、望む縦横比 R から横に並べる数を出すことにした。
     per × SP ： rows × ROW ＝ R、かつ per × rows ＝ n
     → per ＝ √(R × ROW ÷ SP × n) ＝ √(0.407 × R × n)
   横陣は R＝一.五（七つの陣形のうち最も正面が広い、という位置づけは保つ）。
   鶴翼は包み込む陣なのでさらに広く R＝二.二。方陣は文字どおり正方形の R＝一。 */
export const 横に並べる数 = (n, R, 最小 = 4, 最大 = 18) =>
  clamp(Math.round(Math.sqrt(0.407 * R * Math.max(1, n))), 最小, 最大);

export function layoutSlots(form, n) {
  const s = [];
  if (form === "横陣") {
    const want = 横に並べる数(n, 1.5, 4, 18);
    const per = Math.max(3, Math.ceil(n / Math.max(1, Math.ceil(n / want))));
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per), col = i % per, cols = Math.min(per, n - row * per);
      s.push({ x: (col - (cols - 1) / 2) * SP, y: row * ROW, row });
    }
  } else if (form === "鶴翼") {
    // 中央を引き、両翼を前へ張り出して敵を包む（敵に対してV字に開く）
    /* 鶴翼は包み込む陣なので、七つのうちで最も正面が広くなければならない。
       V字に折るぶん奥行が出るので、望む比より大きめの数を並べる。
       三.四では横陣と並んでしまい、翼を張った形に見えなかった（実測二.〇対一）。
       六.五で、もとの鶴翼の広さと薄さに戻る（三千六百人で正面三百二m・六段、
       一万人で四百九十七m・九段）。 */
    const per = 横に並べる数(n, 6.5, 4, 26);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per), idx = i % per, cols = Math.min(per, n - row * per);
      const k = idx - (cols - 1) / 2;
      s.push({ x: k * SP, y: -Math.abs(k) * ROW * 0.62 + row * ROW * 1.2, row });
    }
  } else if (form === "鋒矢") {
    // 先端に一組、その後ろへ左右へ開きながら二列。矢尻から矢柄へと続く形。
    s.push({ x: 0, y: 0, row: 0 });
    let i = 1, row = 1;
    while (i < n) {
      const spread = Math.min(row, 4) * SP * 0.5;   // 矢尻は四段までで開き切り、以降は矢柄が伸びる
      for (const side of [-1, 1]) {
        if (i >= n) break;
        s.push({ x: side * spread, y: row * ROW * 0.95, row });
        i++;
      }
      if (i < n) { s.push({ x: 0, y: row * ROW * 0.95, row }); i++; }
      row++;
    }
  } else if (form === "魚鱗") {
    /* 先端の一点に力を集めて破る陣。段ごとに一組ずつ広げていたが、
       組の横間隔は段の間隔の二.四五倍あるので、出来上がりは底辺が奥行の
       二.四倍という平たい三角になっていた。「正面は狭く」という陣ではない。
       二.四段につき一組ずつ広げることにして、底辺と奥行を揃える。 */
    let i = 0, row = 0;
    while (i < n) {
      const cnt = Math.max(1, Math.round((row + 1) / 2.4));
      for (let j = 0; j < cnt && i < n; j++, i++) s.push({ x: (j - (cnt - 1) / 2) * SP, y: row * ROW, row });
      row++;
    }
  } else if (form === "雁行") {
    const per = Math.min(10, n);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per), idx = i % per, cols = Math.min(per, n - row * per);
      s.push({ x: (idx - (cols - 1) / 2) * SP * 0.9, y: idx * ROW * 0.45 + row * ROW * 1.3, row });
    }
  } else if (form === "方陣") {
    /* 四方へ槍を向けて密集する陣。組を縦横おなじ数だけ並べると、実際の形は
       横に二.四五倍長い長方形になる。包囲されて組む陣が横長では、四方を
       向けたことにならない。歩で測って正方形になる数を並べる。 */
    const side = 横に並べる数(n, 1.0, 2, 24);
    const rows = Math.max(1, Math.ceil(n / side));
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / side), c = i % side, cols = Math.min(side, n - r * side);
      s.push({ x: (c - (cols - 1) / 2) * SP, y: (r - (rows - 1) / 2) * ROW, row: r });
    }
  } else { for (let i = 0; i < n; i++) s.push({ x: 0, y: i * ROW, row: i }); }
  return s;
}

export function makeCorps(side, gen, retinue, local, retTrain, localTrain, x, y, facing, color) {
  // 一隊が抱えられる兵には限りがある。あふれた分は隊として立てられない。
  const over = Math.max(0, retinue + local - MAX_CORPS_MEN);
  if (over > 0) {
    const cutLocal = Math.min(local, over);
    local -= cutLocal;
    retinue -= (over - cutLocal);
  }
  const squads = []; let sid = 0;
  // 名簿があればそれを使う。なければ総数から組み立てる（旧いセーブや守備隊など）。
  /* 名簿から組むときも、一隊の限りを守る（GDD 8.3）。

     限りは総数（retinue・local）の側でだけ切っていた。ところが名簿があれば
     組はそちらから立つので、切った数は使われない――名簿の和がそのまま隊の兵に
     なる。遊ぶ側の申し出は「一部隊が多数になると枠外にはみ出してバグる」で
     あった。実際に十二万二千二百三十二人の一隊が立ち、陣の枠が野をはみ出して
     いた。名簿から立てるぶんも、割り当てられた数で打ち切る。

     あふれた組は盤に出ない。控えの兵として城に残るのと同じ扱いである
     （tests/hikae の「それを超える兵は盤に出ない」）。

     打ち切りは、渡された総数ではなく隊の枠で数える。総数を零にしたまま名簿
     だけを渡す呼び方があり（名簿が人数の控えを兼ねる）、総数で切ると、その
     筋の隊から組がひとつも立たなくなる（tests/kumigashira「名簿から立てた駒は
     組の id を持つ」が零駒になった）。枠は隊ひとつぶんで、直属と地の兵が分け合う。 */
  let 枠 = MAX_CORPS_MEN;
  const build = (total, origin, train, rost) => {
    const list = rost && rost.length
      ? rost.map((q) => ({ men: q.m, type: q.t, src: q.id }))
      : (() => {
          const out = [];
          for (const a of ARMS) {
            let men = Math.round(total * a.ratio);
            while (men > 0) { const m = Math.min(50, men); out.push({ men: m, type: a.key, src: null }); men -= m; }
          }
          return out;
        })();
    for (const u of list) {
        /* 組は五十人組である（GDD 6.2）。名簿の一組に五十一人は入らない。

           ところが名簿の組の id が重なると、戦のあとの書き戻しが人数を倍々に
           膨らませる（core/roster.js の 通し番号を据える を見よ）。実際の記録では
           定員五十の組に十万二千六十八人が入っていた。その数のまま盤へ出すと、
           白兵の取り分（q.men / 50 を掛ける）が二千倍になり、絵も一辺八千画素の
           箱になる。元は名簿の側で断ってあるが、盤を組むここにも床を張る。
           繕う前の記録から立てた盤でも、理の通る戦になる。 */
        const m = Math.min(50, u.men, 枠);
        if (m <= 0) continue;
        枠 -= m;
        const ang = Math.random() * Math.PI * 2;
        squads.push({
          id: `${gen.id}-${sid++}`, type: u.type, men: m, max: m, origin, src: u.src,
          /* 練度を組に覚えさせる（GDD 8.3）。

             これまで練度は「初めの結束」としてしか入らず、戦が始まれば
             落ち着く先（統率だけで決まる）へ吸われて消えていた。練度八十八の
             精鋭も、統率六十の将の下では六十九へ収束する――だから兵を鍛えても
             盤の上では何も変わらなかった（練度八十八対七十で勝率五割八分、
             一対一.二では零）。鍛えた兵は、戦のあいだ鍛えたままである。 */
          練: train,
          cohesion: clamp(train + (Math.random() * 12 - 6), 20, 100),
          x, y, facing, cool: 0, engaged: false, foe: null, link: null, aim: null,
          // 乱れは毎フレーム無作為化せず、この固定した「乱れ目標」へ補間する（GDD 8.3）
          jx: Math.cos(ang), jy: Math.sin(ang), ja: Math.random() * 2 - 1, seed: Math.random() * 1000,
        });
    }
  };
  build(retinue, "直属", retTrain, gen.rost);
  build(local, "地域", localTrain, gen.locRost);
  return {
    id: gen.id, side, gen, name: gen.name, color, x, y, facing, order: "待機",
    auto: true,                          // 委任。大名は諸隊に差配を委ねて戦を始める
    tx: x, ty: y, formation: "横陣", morale: 78 + gen.lead * 0.15,
    squads, routed: false, dead: false, destroyed: false, ambush: false, revealed: true,
    lastSeen: null, seen: false, loss: { 直属: 0, 地域: 0 }, feats: [],
    fatigue: 0, chargeT: 0, reformT: 0, faceTo: null, 陣向き: facing, pending: null, pinch: 0, northStart: hasRiver() && y < RIVER.top,
    bank0: hasRiver() ? (y < (RIVER.top + RIVER.bot) / 2 + riverShift(x) ? -1 : 1) : 0, detach: false, parentId: null, task: null, autonomous: false, boxed: false,
  };
}

export const corpsMen = (c) => c.squads.reduce((s, q) => s + q.men, 0);

export const corpsMax = (c) => c.squads.reduce((s, q) => s + q.max, 0);


/* 組の持ち場を決める。

   割り当て（どの組がどの座席に就くか）と、座席の向き（隊がどちらを向いて
   いるか）は別の話である。もとは両方まとめて「陣形と組数が変わらなければ
   やり直さない」としていたので、隊が向きを変えても座席は元の向きのまま
   凍りついていた。転回を命じても、駒の向きだけが回り、陣形は横に伸びたまま
   ――押した方角へ「陣形自体が向く」ことにならなかった。

     測り（上を向いた隊に「東を向け」と命じて十秒）
       直す前　向き -103度 → 0度、座席 (-14,11) → (-14,11)（回らず）
       直した後　向き -103度 → 0度、座席 (-14,11) → (11,-14)（直角に回る）

   割り当ては重い（座席を組み、費えを測って就ける）ので、これまで通り
   陣形と組数が変わったときだけ。回転は軽いので毎度やり直す。 */
export function placeSquads(c, snap) {
  const live = c.squads.filter((q) => q.men > 0).length;
  const 形骨 = `${c.formation}|${c.order === "突撃" ? "c" : c.order === "射撃" ? "s" : "n"}`;
  const 骨 = `${形骨}|${live}`;
  /* 陣の向きは、隊の向き（facing）とは別に持つ。

     隊の向きは歩くたびに揺れる。それに陣形まで付き合わせると、進みながら
     絶えず組み替えることになり、退くときも城へ寄せるときも隊が回り続けて
     戦そのものが変わってしまった（退く隊が十二のうち一つも退かなくなった）。

     陣の向きが変わるのは、陣形を組み直すときと、転回を命じたときだけである。

     組が一つ討たれただけで向きを取り直してはならない。かつては骨に残り組数を
     含めていたため、横腹を噛まれて組が削られるたび陣の向きが隊の向きへ同期し、
     押し戻される歩みの向きに陣形ごと回っていた。横から回り込んだ利が、数秒で
     消えていたのはこれである（tests/sokumen.cjs）。
     席の割り当ては組数で組み直す（骨）。向きを取り直すのは陣形を変えたとき
     （形骨）と、置き直しのときだけとする。 */
  if (snap || c.形骨 !== 形骨) { c.形骨 = 形骨; c.陣向き = c.facing; }
  if (c.formKey !== 骨) c.formKey = 骨;
  if (c.陣向き == null) c.陣向き = c.facing;
  const key = `${骨}|${Math.round(c.陣向き * 12)}`;
  if (!snap && c.slotKey === key) return;
  c.slotKey = key;
  const slots = layoutSlots(c.formation, c.squads.length);
  // 各位置を「翼か中央か」「前か後か」「武将からの近さ」で表し、
  // 兵科ごとの置きたい位置と、直属を武将周りに寄せる要請から割り当てる。
  const maxX = Math.max(1, ...slots.map((x) => Math.abs(x.x)));
  const minY = Math.min(...slots.map((x) => x.y)), maxY = Math.max(...slots.map((x) => x.y));
  const spanY = Math.max(1, maxY - minY);
  const cy0 = slots.reduce((a, x) => a + x.y, 0) / Math.max(1, slots.length);
  const feat = slots.map((sl) => ({
    fx: Math.abs(sl.x) / maxX, fy: (sl.y - minY) / spanY,
    fd: Math.hypot(sl.x, sl.y - cy0) / Math.max(1, Math.hypot(maxX, spanY / 2)),
  }));
  // 突撃のときは騎馬を前に立てる。組が飛び出すのではなく、陣形の中の持ち場が入れ替わる。
  const CHARGE_ROLE = { yari: [0.40, 0.42], kiba: [0.44, 0.08], yumi: [0.34, 0.88], teppo: [0.30, 0.82] };
  /* 射撃のときは弓と鉄砲を前に出す（GDD 8.4）。

     撃てと命じても、弓鉄砲が後列にいては槍の背中しか撃てない。射撃の下知を
     受けたら、射手が前、槍は後ろに控えて射手を守り、騎馬はさらに後ろへ退く。
     突撃と同じく、組が飛び出すのではなく陣形の中の持ち場が入れ替わる。 */
  const SHOOT_ROLE = { yari: [0.42, 0.72], kiba: [0.50, 0.92], yumi: [0.32, 0.10], teppo: [0.24, 0.06] };
  const role = c.order === "突撃" ? CHARGE_ROLE
    : c.order === "射撃" ? SHOOT_ROLE
    : (FORM_ROLE[c.formation] || FORM_ROLE["横陣"]);
  const cost = (q, i) => {
    const w = role[q.type] || [0.4, 0.4];
    const f = feat[i];
    return (f.fx - w[0]) ** 2 + (f.fy - w[1]) ** 2 + (q.origin === "直属" ? f.fd * 0.55 : -f.fd * 0.35);
  };
  const free = slots.map((_, i) => i);
  const queue = [...c.squads].sort((a, z) => {
    const pri = (q) => (q.origin === "直属" ? 0 : 1) * 10 + (q.type === "yari" ? 0 : q.type === "kiba" ? 1 : 2);
    return pri(a) - pri(z);
  });
  const order = [], slotOf = [];
  for (const q of queue) {
    let best = 0, bv = Infinity;
    for (let k = 0; k < free.length; k++) { const v = cost(q, free[k]); if (v < bv) { bv = v; best = k; } }
    const i = free.splice(best, 1)[0];
    order.push(q); slotOf.push(slots[i]);
  }
  const maxRow = slots.reduce((a, x) => Math.max(a, x.row || 0), 0);
  order.forEach((q, i) => {
    const s = slotOf[i] || { x: 0, y: 0, row: 0 };
    // 最後尾の段は予備隊とし、前線が薄くなるまで前へ出さない（GDD 8.4）
    q.reserve = maxRow >= 2 && (s.row || 0) === maxRow && !c.forceAll;
    q.座席 = { x: s.x, y: s.y };            // 向きを掛ける前の持ち場
  });
  座席を向ける(c, snap);
}

/* 一息に据えた組を、将から塀を跨がない所に収める（GDD 9.3）。

   城の盤で組を一息に据える（開戦の陣形選び・夜明けの持ち場・引き取り）とき、席が塀や閉じた
   門の向こうに掛かれば、組は塀の外へ据えられ、内へ戻る道が無かった。門の持ち場の城方は、
   体が門の側へ伸びる向きで据えられると、組の幾つかが門の外の枡形や塀の上に置かれた（遊ぶ側の
   申し出「守勢側が城門からはみ出している」）。将からまっすぐ見て、塀や門の手前で止める。
   将そのものが塀の上にいるときは触らない。野の盤（城郭図の無い盤）では何もしない */
function 塀の手前に据える(c) {
  if (!MAP || !passable(c.x, c.y)) return;
  for (const q of c.squads) {
    const dx = q.x - c.x, dy = q.y - c.y, L = Math.hypot(dx, dy);
    if (L < 1) continue;
    const n = Math.ceil(L / 3);
    let ok = 0;
    for (let k = 1; k <= n; k++) { if (!passable(c.x + dx * k / n, c.y + dy * k / n)) break; ok = k; }
    if (ok < n) { const t = Math.max(0, ok / n - 4 / L); q.x = c.x + dx * t; q.y = c.y + dy * t; }
  }
}

/* 一息に据えた組を、川の深み（実際の土地の街道の野だけ。battle/jitsu/watari.js）の中や向こうに置かない。隊の中どころの側の岸へ収める
   （合戦の途中で組の持ち場を岸へ寄せるのと同じ所。battle/engine.js） */
function 深みの手前に据える(c) {
  const 渡 = 渡りの場(c.x, c.y); if (!渡) return;
  for (const q of c.squads) { const p = 渡.近い(q.x, q.y) || 渡.近い(c.x, c.y) ? 渡.岸へ(c.x, c.y, q.x, q.y) : null; if (p) { q.x = p.x; q.y = p.y; } }
}

/* 布陣で、隊を渡れない水（淵。海・湖・大河・深い川）の上に置かない（遊ぶ人への問い「布陣のとき、渡れない水の上に隊を置ける」への
   答え：「置けないようにする」）。

   (x, y) に隊を並べてみて、まん中も組も水に掛からなければ、そこに置いて null を返す。まん中が水なら置かず、"水" を返す。まん中は陸でも
   端の組が水に掛かるなら、組がみな陸に載るいちばん近い所（まわり四百歩まで）へ寄せて "寄せた" を返す。寄せる所も無ければ、もとの所に
   戻して "狭い" を返す。可 … 寄せてよい所か（自陣の帯の内か、など）。

   川の深み（実際の土地の街道の野。battle/jitsu/watari.js）も水とみなし、深みをまたいで並ばない所を探す。ただし深みは渉れるので、置くのを
   断らない。押した所が深みなら近い岸へ寄せ、またがずに並びきる所が無ければ、押した所に置いて、向こう岸に掛かる組をこちらの岸へ収める */
export function 陸に置く(c, x, y, 可 = () => true) {
  const 渡 = 渡りの場(x, y), 淵か = (px, py) => terrainAt(px, py) === "deep", 水か = (px, py) => 淵か(px, py) || !!(渡 && 渡.深みか(px, py));
  const 組 = c.squads.filter((q) => q.men > 0), 元 = { x: c.x, y: c.y, tx: c.tx, ty: c.ty };
  const 据える = (px, py) => { c.x = px; c.y = py; c.tx = px; c.ty = py; placeSquads(c, true); return !組.some((q) => 淵か(q.x, q.y)); };
  if (淵か(x, y)) return "水";
  const 陸か = 据える(x, y), 席 = 組.map((q) => [q.slotX, q.slotY]), 載る = (px, py) => !水か(px, py) && 席.every(([a, b]) => !水か(px + a, py + b) && !(渡 && 渡.跨ぐ所(px, py, px + a, py + b) >= 0));
  if (陸か && 載る(x, y)) return null;
  for (let r = 20; r <= 400; r += 20) { const n = Math.max(8, Math.round(r / 10));
    for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, px = Math.round(x + Math.cos(t) * r), py = Math.round(y + Math.sin(t) * r); if (可(px, py) && 載る(px, py) && 据える(px, py)) return "寄せた"; } }
  if (陸か && !水か(x, y)) { 据える(x, y); return null; }
  Object.assign(c, 元); placeSquads(c, true); return "狭い";
}

/* 座席を陣の向きへ回す。割り当てはそのままに、向きだけを掛け直す。 */
function 座席を向ける(c, snap) {
  for (const q of c.squads) {
    const s = q.座席 || { x: 0, y: 0 };
    const [rx, ry] = rot(s.x, s.y, c.陣向き != null ? c.陣向き : c.facing);
    // 陣形維持が高いうちは等間隔・同方向。落ちて初めて乱れが出る（GDD 8.3）
    const dis = clamp((78 - q.cohesion) / 78, 0, 1);
    q.dis = dis;
    const jit = Math.pow(dis, 1.7) * 4.5;   // 見づらくならないよう、間隔の開きは小さく抑える
    q.slotX = rx + q.jx * jit;
    q.slotY = ry + q.jy * jit;
    if (snap) { q.x = c.x + q.slotX; q.y = c.y + q.slotY; q.facing = c.facing; }
  }
  if (snap) { 塀の手前に据える(c); 深みの手前に据える(c); }
  // 据え直したなら、席を測る元の点（engine の 持ち場の元）も代表点へ戻す
  if (snap) { c.席x = c.x; c.席y = c.y; c.席前x = c.x; c.席前y = c.y; }
  席の差し渡しを焼く(c);
}

/* 塊の差し渡し（支え）を、三十二の向きと四つの幅で焼く（GDD 8.3）。

   触れ合う隔たりは、かつて前・後・右・左の四方の張り出しで作った箱で測って
   いた。箱では鶴翼の翼が前いっぱいに張り出すので、翼の居ない正面でも隔たりが
   膨らみ、大軍と小勢が槍を合わせられなかった（上限で蓋をしたのはそのためだが、
   蓋をすれば今度は箱の大きさが消えて、横腹を擦り抜けるようになった）。

   席は陣形と組数で決まり、この関数は席が変わるときだけ中身を回す。だから
   ここで一度焼いておけば、以後の問いは引くだけで済む。

   幅を分けて焼くのは、鶴翼のように前が窪んだ陣があるからである。実測では、
   正面の隔たりを作っていた席は、横へ三百十四歩も逸れた翼の先であった。
   寄せ手はその翼のあいだを通って懐へ入るのだから、隔たりは「寄せ手が実際に
   通る幅の内に、どれだけ席が張り出しているか」で決まる。幅の外の翼は、
   そこを通らぬ者を止めない。 */
export const 支えの向き数 = 32;
export const 支えの幅 = [60, 120, 240, Infinity];
/* 帯の内に席が無いことを表す印。これより小さい値は「空」と見る。 */
export const 空 = -1e9;
export function 席の差し渡しを焼く(c) {
  if (!c.支え || c.支え.length !== 支えの幅.length) {
    c.支え = 支えの幅.map(() => new Float64Array(支えの向き数));
  }
  for (let i = 0; i < 支えの向き数; i++) {
    const a = (Math.PI * 2 * i) / 支えの向き数;
    const nx = Math.cos(a), ny = Math.sin(a);
    /* 射しは負も持つ。代表点より後ろに前列があるなら、張り出しは負である。
       組が討たれて陣形が縮むとそうなる。零に丸めていたとき、中どころが
       二十歩まで寄っても前列どうしに三十九歩の隙が残り、槍が合わぬまま
       戦が凍った（穂先は三十四歩）。帯の内に席が一つも無い向きは、
       そこを塞ぐものが無いということだから、置かない（空）。 */
    const m = 支えの幅.map(() => 空);
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const sx = q.slotX || 0, sy = q.slotY || 0;
      const 射 = sx * nx + sy * ny;                   // その向きへの射し
      const 横 = Math.abs(-sx * ny + sy * nx);        // 中心の筋からの逸れ
      for (let w = 0; w < 支えの幅.length; w++) {
        if (横 <= 支えの幅[w] && 射 > m[w]) m[w] = 射;
      }
    }
    for (let w = 0; w < 支えの幅.length; w++) c.支え[w][i] = m[w];
  }
}

// ------------------------------------------------ 分遣命令（GDD 8.5）
// 指揮能力＝統率・知略から算出。目安は A級3隊 / B級2隊 / C級1隊。
export function commandCapacity(gen) {
  const v = gen.lead * 0.6 + gen.wit * 0.4;
  return v >= 74 ? 3 : v >= 60 ? 2 : 1;
}

/* 殿（しんがり）に残す組。兵の四分の一ほど（百〜四百）を、槍組から、兵の多い順に */
const 殿の組 = (c) => { const 的 = clamp(corpsMen(c) * 殿の割, 殿の底, 殿の頂), 並 = c.squads.filter((q) => q.men >= 15).sort((a, z) => (z.type === "yari") - (a.type === "yari") || z.men - a.men), 出 = []; let 計 = 0; for (const q of 並) { if (計 >= 的) break; 出.push(q); 計 += q.men; } return 出; };
/* 要所の守りに割く組。槍組を、四百まで。親の隊には五百を残す（六百に足りない隊から遊ぶ人が手ずから出すときは、半ばを残す） */
const 守りの組 = (c) => { const 総 = corpsMen(c), 限 = Math.min(守りの兵, 総 - (総 >= 親に残す兵 + 100 ? 親に残す兵 : 総 / 2)), 出 = []; let 計 = 0; for (const q of c.squads) { if (q.type !== "yari" || !(q.men > 0)) continue; if (計 + q.men > 限) break; 出.push(q); 計 += q.men; } return 出; };
/* 名 … 画面と記録に出す名（無ければ key のまま）。need は (親の隊, 割く兵, 戦) を受ける */
export const DETACH_DEFS = [
  {
    key: "騎馬側面攻撃", pick: (c) => c.squads.filter((q) => q.type === "kiba"),
    need: (c, men) => men >= 100 && c.morale >= 50,
    why: "騎馬100以上・士気50以上",
  },
  {
    key: "弓鉄砲高地占拠", pick: (c) => c.squads.filter((q) => ARM_STATS[q.type].range > 0),
    need: (c, men) => men >= 100 && 高み.length > 0, why: "遠隔兵100以上・到達可能な高地",
  },
  {
    key: "橋渡河点防衛", pick: 守りの組,
    名: "要所の守り", need: (c, men, b) => corpsMen(c) >= 500 && men >= 100 && 守れる所(b).length > 0,
    why: "兵500以上・槍100以上・橋か瀬か狭い口",
  },
  {
    key: "森林偵察", pick: (c) => c.squads.filter((q) => q.type === "yumi").slice(0, 1),
    need: (c, men) => (c.gen.wit >= 60 && men >= 50) && FORESTS.length > 0, why: "知略60以上・偵察兵50以上・森が必要",
  },
  {
    key: "殿", pick: 殿の組, need: (c, men, b) => corpsMen(c) >= 殿の底 * 3 && men >= 殿の底 && !!殿の所(b, c),
    why: "兵300以上・退く道の五百歩の内に橋か瀬か狭い口",
  },
];
export const 任の名 = (key) => { const d = DETACH_DEFS.find((x) => x.key === key); return (d && d.名) || key || ""; };
/* 守りを置ける所。盤の橋と瀬のすべてと、要所の一覧（battle/kaname.js）にある狭い口。遊ぶ人が手ずから守りを出すときは、この中から選ぶ */
export const 守れる所 = (b) => (!b || b.map ? [] : [...渡り場ら(), ...((b.要所 && b.要所.一覧) || []).filter((z) => z.種 === "狭い口")]);
/* 分遣隊を、道を辿って行き先へ歩ませる。近ければ真っすぐ。行き先がほとんど変わらなければ、引いた道をそのまま辿る。
   もとは行き先へ真っすぐ歩かせていたので、森も流れも突っ切った */
export function 道を付ける(b, c, x, y) {
  const 遠 = Math.hypot(x - c.x, y - c.y), 的 = c.道の的; c.order = "移動";
  if (遠 < 120) { c.wp = null; c.道の的 = null; c.tx = x; c.ty = y; return; }
  if (的 && b.t - (c.道刻 || -99) < (c.wp && c.wp.length && Math.hypot(的.x - x, 的.y - y) < 60 + 遠 * 0.12 ? 12 : 2.4)) { if (c.wp && c.wp.length) { c.tx = c.wp[0].x; c.ty = c.wp[0].y; } else { c.tx = x; c.ty = y; } return; }
  const 道 = 野の道(c.x, c.y, x, y); c.道の的 = { x, y }; c.道刻 = b.t;
  if (道 && 道.length && (道のり(道, c.x, c.y) < 遠 * 1.7 + 500 || (実の場 && 実の場.渡り && 実の場.渡り.跨ぐ所(c.x, c.y, x, y) >= 0))) { c.wp = 道; c.tx = 道[0].x; c.ty = 道[0].y; c.stuck = 0; c.lastD = null; }
  else { c.wp = null; c.tx = x; c.ty = y; }
}

/* ------------------------------------------------ 伏兵（GDD 8.7）

   森に兵を伏せ、寄せて来る敵の脇腹へ現れる。当たれば相手の士気は十六、
   隊列は十二削れる。桶狭間も、厳島も、要はこれである。

   ただし誰にでもできる芸ではない。伏せるとは、戦の前に戦場を読み、当たる所を
   見切って兵を置くことであるから、それだけの知恵者が軍にいなければ献策すら
   出ない。知略七十八以上――一国に数人という将である。

   伏せられるのは、森・林・集落のうち、自軍に近い半分にある所。敵陣の際に
   伏せても、着く前に見つかる。 */
export const 伏兵の知略 = 78;

/* 手綱を取り戻す（GDD 8.5）。

   委ねると、全隊に委任の印が付き、軍としての引き際まで采配が判ずる（b.委ねた）。
   絵を描き直すだけで盤の側を戻さねば、戻したはずの手が一つも利かない。
   遊ぶ側の申し出は「委ねて結果を見るから、プレイに戻す釦を押してもプレイに
   戻せない」であった。印を外し、隊はその場で指図を待たせる。 */
export function 手綱を取り戻す(b, side = "P") {
  if (!b) return [];
  b.委ねた = false;
  const 戻した = [];
  for (const c of b.corps || []) {
    if (c.side !== side || c.dead || c.destroyed || c.detach) continue;
    if (!c.auto) continue;
    c.auto = false;
    issueOrder(b, c, { order: "待機", tx: c.x, ty: c.y });
    戻した.push(c);
  }
  return 戻した;
}

/* 内応（GDD 11.2 / 9.4）。

   密約を交わした将は、戦のさなかに旗を翻す。これまでは密約の効き目が
   「守り手の士気を削り、大手門を開けておく」だけで、その者自身は最後まで
   敵として戦っていた。内応とは、その者がこちらに付くことである。

   押した時点で側が変わる。名指しの狙いも、追い討ちも一度解く――昨日までの
   味方へ槍を向けるのだから、隊はいったん止まる。 */
export function 内応させる(b, c) {
  if (!c || c.dead || c.destroyed || c.寝返り) return null;
  c.side = c.side === "P" ? "E" : "P";
  /* 旗の色も寝返った先の家の色に替える（遊ぶ側の申し出：「寝返ってその場で相手側に
     色が変わり相手方の軍になる」）。下知は側に付いて移る（遊ぶ側なら遊ぶ側が采を執る） */
  const 仲間 = b && b.corps.find((o) => o !== c && o.side === c.side && !o.寝返り && o.color && !o.dead);
  if (仲間) { c.元の色 = c.color; c.color = 仲間.color; }
  c.寝返り = true;
  c.内応 = false;
  c.order = "待機";
  c.狙い = null;
  c.chasing = false;
  c.sallied = false;
  c.chargeT = 0;
  c.tx = c.x; c.ty = c.y;
  c.seen = true;
  c.auto = false;
  for (const q of c.squads || []) { q.engaged = false; q.target = null; }
  if (b) b.log.push({ t: b.t, text: `${c.gen ? c.gen.name : "内応者"}が旗を翻した。` });
  return c;
}

/* 内応した者が、持ち場の門を開く（GDD 9.4）。

   開けられるのは己の持ち場だけである。城じゅうの門を開かせては、内応が城を
   丸ごと明け渡す下知になってしまう。 */
export function 内応の門を開く(b, c) {
  if (!c || !c.寝返り || !c.holdGate || c.holdGate.broken) return null;
  const g = c.holdGate;
  g.hp = 0; g.broken = true;
  c.門を開いた = true;
  if (b) b.log.push({ t: b.t, text: `${c.gen ? c.gen.name : "内応者"}が持ち場の門を開いた。` });
  return g;
}

export function 伏兵の策士(b, side) {
  const 皆 = b.corps.filter((c) => c.side === side && !c.dead && !c.destroyed && c.gen);
  const 首 = [...皆].sort((a, z) => ((z.gen.wit || 0) - (a.gen.wit || 0)))[0];
  return 首 && (首.gen.wit || 0) >= 伏兵の知略 ? 首.gen : null;
}

// 伏せられる地か（森・林・集落で、自軍に近い半分）
export function 伏せられる地(b, x, y, side) {
  if (b.map || !b.陣) return false;
  const t = terrainAt(x, y);
  if (t !== "forest" && t !== "wood" && t !== "village" && t !== "yamamori") return false;      // yamamori … 山の森（実際の土地の野だけの地。森と同じく伏せられる）
  const 味方 = b.陣[side], 敵 = b.陣[side === "P" ? "E" : "P"];
  if (!味方 || !敵) return false;
  return Math.hypot(x - 味方.x, y - 味方.y) < Math.hypot(x - 敵.x, y - 敵.y);
}

// その隊は、いまいる所で伏せられるか（プレイヤーの釦の可否もこれで決める）
export function 伏兵に置ける(b, c) {
  if (!c || c.detach || c.routed || c.withdraw || c.dead || c.destroyed) return false;
  if (!伏兵の策士(b, c.side)) return false;
  return 伏せられる地(b, c.x, c.y, c.side);
}

/* 伏せ場を探す。自軍に近い半分の、森・林・集落のうち手近な所。
   遠い伏せ場は選ばない。着くまでに戦が始まってしまう。 */
export function 伏せ場を探す(b, c, 限り = 900) {
  if (b.map || !b.陣) return null;
  let best = null, bd = 限り;
  for (const 群 of [FORESTS, WOODS, VILLAGES]) {
    for (const f of 群) {
      const d = Math.hypot(f.x - c.x, f.y - c.y);
      if (d >= bd) continue;
      if (!伏せられる地(b, f.x, f.y, c.side)) continue;
      bd = d; best = { x: f.x, y: f.y };
    }
  }
  return best;
}

/* ------------------------------------------- 丘ひとつに一隊（GDD 8.6）

   丘へは、本隊で登るか、遠隔兵を割いて登らせるか、いずれかである。両方を
   やれば同じ頂へ二重に登ることになる。頂は狭いのだから、翼は裾へはみ出し、
   高みの利は得られぬまま、野に構えるべき戦列だけが薄くなる。

   どちらの形を取るかは、兵の多寡による。

     守勢の隊（受け手であって、しかも兵で優らぬ側）
       … 本隊ごと登って要塞とする。高みは弱者の頼りである。数で押せぬのだから、
         地の利を借りるほかない。この形では遠隔兵を割かない。
     押して出る側（寄せ手、または兵で優る受け手）
       … 本隊は野で敵と当たり、遠隔兵だけを割いて丘へ上げる。数で優るのだから、
         正面を厚く保ったまま高みも取れる。逆に、兵で優らぬ寄せ手は丘に構わない。
         正面で拮抗しているところから兵を割いては、そこから崩れる。

   いずれの形であれ、丘ひとつに一隊である。押さえた丘は b.丘の主 に控えておく
   （丘の番号：押さえた隊の id）。押さえた隊が討たれるか、崩れるか、退くか、
   丘の任を解かれたときにだけ、その丘は空く。 */

// 軍としての優劣。隊ごとではなく、軍全体の兵力（士気ぶんの色を付けたもの）で測る。
export function 兵で優る(b, side) {
  const 量 = (s) => b.corps
    .filter((o) => o.side === s && !o.dead && !o.destroyed && !o.routed)
    .reduce((a, o) => a + corpsMen(o) * (0.7 + o.morale / 330), 0);
  return 量(side) > 量(side === "P" ? "E" : "P") * 1.2;
}

// 守勢の隊か。受け手であって、しかも兵で優らぬ側である。
export const 守勢の隊 = (b, c) => c.side !== b.attacker && !兵で優る(b, c.side);

// その丘が空いているか。押さえ手が退場したなら空く。
export function 丘が空く(b, i, c) {
  const 主 = (b.丘の主 || {})[i];
  if (主 == null || 主 === c.id) return true;
  const o = b.corps.find((x) => x.id === 主);
  if (!o || o.dead || o.destroyed || o.routed || o.withdraw) return true;
  return !!(o.detach && o.task !== "弓鉄砲高地占拠");   // 任を解かれた分遣は手を放す
}

/* いちばん近い空き丘の番号（無ければ −1）。

   いま足を掛けている丘が空いているなら、その丘を選ぶ。これを分けないと、
   麓に立った隊が「自分は丘にいる」と判じて、そこで守りに就いてしまう。
   斜面の裾は高みではない。 */
export function 空き丘を探す(b, c) {
  const 立つ番 = 高み.findIndex((h) => (c.x - h.x) ** 2 + (c.y - h.y) ** 2 < h.r ** 2);
  if (立つ番 >= 0 && 丘が空く(b, 立つ番, c)) return 立つ番;
  let 番 = -1, 近さ = Infinity;
  for (let i = 0; i < 高み.length; i++) {
    if (!丘が空く(b, i, c)) continue;
    /* 山は丘より一段上なので、少しくらい遠くても山を選ぶ（高みの格）。 */
    const d = Math.hypot(c.x - 高み[i].x, c.y - 高み[i].y) / 高みの格(高み[i]);
    if (d < 近さ) { 近さ = d; 番 = i; }
  }
  return 番;
}

export function 丘を押さえる(b, i, c) {
  if (!b.丘の主) b.丘の主 = {};
  b.丘の主[i] = c.id;
}

/* 分遣を出す頃合い（GDD 8.5）。

   これまでは戦の初めの二十五秒のうちに、賽の目ひとつで分遣が出ていた。
   橋を見つければ飛びつき、丘を見つければ飛びつき、敵もおらぬのに騎馬が
   側面へ回り、自陣のそばの森を偵察していた。策ではなく、癖である。

   分遣とは、そこに用があるから割くものである。用があるかどうかは、
   誰が、いつ、どこで、を見て判ずる。

     騎馬側面攻撃 … 相手が正面で味方と噛み合って六秒より経ち、森や流れや
                    急な斜面を通らずに横手へ回り込めるときだけ（kaname.js
                    騎馬の回り口）。ただし統率・武勇・知略の
                    いずれも七十五を超える将は、当たる少し前に回り始める。
                    そういう芸当ができるのは、そういう将だけである。
     弓鉄砲高地占拠 … 押して出る側だけが割く（上の「丘ひとつに一隊」）。
                      守勢の隊は本隊ごと登るので、そのうえ遠隔兵を割いては
                      同じ丘へ二重に登ることになる。兵で優る受け手は自陣の側の
                      近い高みへ、寄せ手は敵陣の間近まで進んでから。
                      いずれも、まだ誰も押さえていない丘に限る。
     橋渡河点防衛 … 要所の守り。五つの条件がみな揃ったときだけ
                    （kaname.js 守る要所）。橋があるというだけでは出さない。
     森林偵察 … 一度見た敵が森や村のそばで見えなくなったときだけ、そこを
                探る（kaname.js 見失った所）。もとは敵の側に森があるだけで
                出していて、一戦に二隊半が出、三割半が討ち果たされていた。
     殿 … 退くときに隊の引き際（engine.js）が出す。ここでは選ばない。

   返すのは、出してよければ、その用（{ 番 } { 所 } { 的 } { 敵, 側 }。makeDetachment へ渡す）。だめなら false */
export function 分遣の頃合い(b, c, key) {
  if (b.map || !b.陣) return false;
  const 味方陣 = b.陣[c.side], 敵陣 = b.陣[c.side === "P" ? "E" : "P"];
  if (!味方陣 || !敵陣) return false;
  const 間 = b.陣間 || 800;
  const 敵陣まで = Math.hypot(敵陣.x - c.x, 敵陣.y - c.y);
  const 自陣まで = Math.hypot(味方陣.x - c.x, 味方陣.y - c.y);
  const 攻め手 = c.side === b.attacker;
  const 生きた敵 = b.corps.filter((o) => !o.dead && !o.destroyed && !o.routed && o.side !== c.side);
  const 近い敵 = 生きた敵.reduce((a, o) => Math.min(a, Math.hypot(o.x - c.x, o.y - c.y)), 1e9);

  if (key === "騎馬側面攻撃") {
    const g = c.gen || {};
    const 名将 = (g.lead || 0) >= 75 && (g.valor || 0) >= 75 && (g.wit || 0) >= 75;
    // 噛み合ってしばらく――正面が支えられると見てから、騎馬を回す。
    // 出会い頭に割いては、正面が薄いまま当たることになる。
    const 馬 = c.squads.filter((q) => q.type === "kiba" && q.men > 0); if (!馬.length) return false;
    if (近い敵 > 900) return false;
    const 馬x = 馬.reduce((t, q) => t + q.x, 0) / 馬.length, 馬y = 馬.reduce((t, q) => t + q.y, 0) / 馬.length;
    return 騎馬の回り口(b, c, 馬x, 馬y, b.corps, 名将 && 近い敵 < 520) || false;       // 名将は、当たる少し前に動ける
  }

  if (key === "弓鉄砲高地占拠") {
    if (!高み.length) return false;
    /* 守勢の隊は本隊ごと丘へ登る（ai.js の「高みを取る」）。そのうえ遠隔兵を
       割いては、同じ丘へ二重に登ることになる。分遣で丘を取るのは押して出る
       側であり、しかも兵で優ると見たときだけである。正面で拮抗している
       ところから兵を割いては、そこから崩れる。 */
    if (守勢の隊(b, c)) return false;
    if (!兵で優る(b, c.side)) return false;
    const 番 = 空き丘を探す(b, c);              // すでに誰かが押さえた丘へは出さない
    if (番 < 0) return false;
    const 丘 = 高み[番];
    const 丘まで = Math.hypot(丘.x - c.x, 丘.y - c.y);
    if (実の場 && 実の場.渡り && 実の場.渡り.跨ぐ所(c.x, c.y, 丘.x, 丘.y) >= 0) return false;      // 深い川の向こうの丘へは出さない
    if (!攻め手) {
      // 兵で優る受け手は、自陣の側の近い高みへ（遠い丘へ兵を割いても戦列が薄くなるだけ）
      return 丘まで < 間 * 0.5 && 丘まで < 700
        && Math.hypot(丘.x - 味方陣.x, 丘.y - 味方陣.y) <= Math.hypot(丘.x - 敵陣.x, 丘.y - 敵陣.y) && { 番 };
    }
    // 寄せ手は敵陣の間近まで進んでから
    return 敵陣まで < 間 * 0.55 && 丘まで < 520 && { 番 };
  }

  if (key === "橋渡河点防衛") {
    return !攻め手 && 守る要所(b, c) || false;                 // 守るのは受け手の役目
  }

  if (key === "森林偵察") {
    /* 見失うとは、戦のうちに一度見た敵が見えなくなることである。戦の初めに遠くて
       まだ見えていないだけの敵は数えない（陣の在り処は互いに知れている。engine.js
       createBattle の lastSeen の据え初め）。広い盤では初めのうち敵が見えないので、
       これを数えていたころは、戦の初めに自陣のそばの森を探る癖が戻っていた */
    return 見失った所(b, c) || false;
  }
  return false;
}

export function detachOptions(b, parent) {
  if (b.map) return [];        // 城攻めに渡河防衛や高地占拠はない
  const used = b.corps.filter((x) => x.parentId === parent.id && !x.dead).length;
  const cap = commandCapacity(parent.gen);
  return DETACH_DEFS.map((d) => {
    const sq = d.pick(parent);
    const men = sq.reduce((a, q) => a + q.men, 0);
    return { ...d, men, ok: used < cap && sq.length > 0 && !!d.need(parent, men, b), cap, used };
  });
}

/* 用 … 采配が出すときは 分遣の頃合い の返した用に 采（真）を添えたもの。遊ぶ人が手ずから出すときは、守りの { 所 }（地図で選んだ橋・瀬・狭い口）か、無し */
export function makeDetachment(b, parent, key, 用 = null) {
  const def = DETACH_DEFS.find((d) => d.key === key);
  const squads = def.pick(parent);
  if (!squads.length) return null;
  parent.squads = parent.squads.filter((q) => !squads.includes(q));
  /* 分遣の中どころは、分けた組のまん中。もとは親の隊の中どころへ置き、組もそこへ一息に据えていたので、百歩ほど跳び、海沿いの戦場では
     親の中どころから見た席が海に掛かって、組が海の上に据えられた。組はいまの所から、自分の足で席へ寄る。まん中が水や塀なら、
     まん中にいちばん近い組の所を中どころにする */
  const 生 = squads.filter((q) => q.men > 0), 組ら = 生.length ? 生 : squads, 中x = 組ら.reduce((t, q) => t + q.x, 0) / 組ら.length, 中y = 組ら.reduce((t, q) => t + q.y, 0) / 組ら.length;
  const 置ける = (x, y) => passable(x, y) && !["deep", "fukami"].includes(terrainAt(x, y)), 近い組 = 組ら.reduce((a, q) => (Math.hypot(q.x - 中x, q.y - 中y) < Math.hypot(a.x - 中x, a.y - 中y) ? q : a), 組ら[0]);
  const 所 = Number.isFinite(中x) ? (置ける(中x, 中y) ? { x: 中x, y: 中y } : 近い組) : parent;
  const c = {
    id: `${parent.id}#${key}`, side: parent.side, gen: parent.gen, color: parent.color,
    name: `${parent.gen.name}隊 ${def.名 || key}`, x: 所.x, y: 所.y, facing: parent.facing,
    order: "移動", tx: 所.x, ty: 所.y, morale: parent.morale, squads,
    formation: key === "橋渡河点防衛" || key === "殿" ? "横陣" : key === "騎馬側面攻撃" ? "雁行" : "方陣",
    routed: false, dead: false, destroyed: false, ambush: false, revealed: true,
    lastSeen: { x: parent.x, y: parent.y, t: b.t }, seen: false,
    loss: { 直属: 0, 地域: 0 }, feats: [], fatigue: parent.fatigue,
    detach: true, parentId: parent.id, task: key, autonomous: false, boxed: false,
    分遣刻: b.t, 手ずから: !(用 && 用.采),
  };
  c.出た兵 = corpsMen(c);
  if (用 && 用.番 != null) c.丘番 = 用.番; if (用 && 用.敵 != null) c.回り = { 敵: 用.敵, 側: 用.側, 段: 0, 刻: b.t }; if (用 && 用.的) { c.探る = 用.的; (b.探った = b.探った || []).push({ 側: c.side, x: 用.的.x, y: 用.的.y, t: b.t }); }
  if (key === "橋渡河点防衛" || key === "殿") {
    /* 守る所。家（自分の側へ渡る向き）が決まっていなければ、親の隊がいま居る側を家とする */
    let z = (用 && 用.所) || (key === "殿" ? (殿の所(b, parent) || {}).所 : null);
    if (!z) for (const g of 守れる所(b)) if (!z || Math.hypot(g.x - parent.x, g.y - parent.y) < Math.hypot(z.x - parent.x, z.y - parent.y)) z = g;
    if (z) c.守る所 = z.家 && z.家[c.side] ? z : { ...z, 家: { [c.side]: (parent.x - z.x) * z.nx + (parent.y - z.y) * z.ny >= 0 ? 1 : -1 } };
  }
  if (key === "殿") { c.morale = Math.max(45, c.morale); for (const q of c.squads) { q.engaged = false; q.link = null; } }      // 殿には気の確かな者が残る。噛み合いを解いて、守る所へ下がる
  placeSquads(c, !Number.isFinite(中x));
  b.corps.push(c);
  b.log.push({ t: b.t, text: key === "殿" ? `${parent.name}隊が、${c.守る所 ? c.守る所.種 : "後ろ"}に殿を残した。` : key === "橋渡河点防衛" && c.守る所 ? `${parent.name}隊より、${c.守る所.種}を守る分遣隊が出た。` : `${parent.name}隊より${key}の分遣隊が出た。` });
  return c;
}

/* 城方の命令（GDD 9.4）。打って出る、城へ戻る、他の門へ移る。 */
export function sallyOut(b, c, MAP) {
  if (!c || c.side === b.attacker) return false;
  const g2 = c.holdGate;
  const foes = b.corps.filter((x) => x.side === b.attacker && !x.dead && !x.destroyed && !x.routed);
  if (!foes.length) return false;
  const t2 = [...foes].sort((x, y2) =>
    Math.hypot(x.x - c.x, x.y - c.y) - Math.hypot(y2.x - c.x, y2.y - c.y))[0];
  c.sallied = true; c.sallyAt = b.t; c.manualSally = true;
  issueOrder(b, c, { order: "接戦", tx: t2.x, ty: t2.y, target: t2.id });
  b.log.push({ t: b.t, text: `${c.gen.name}隊が${g2 ? g2.key : "城"}を開いて討って出た。` });
  return true;
}

export function returnToGate(b, c, MAP) {
  if (!c || !MAP) return false;
  c.sallied = false; c.chasing = false; c.manualSally = false; c.sallyLogged = false;
  const g2 = c.holdGate;
  if (g2 && g2.出城 && MAP.出城 && MAP.出城.落ちた) {
    /* 出城が落ちていれば、戻る先は出城ではない。背の口から大手門の内へ引き取る */
    return 出城から引き取らせる(b, c);
  } else if (g2) {
    const p2 = 門の控え所(MAP, g2, g2.出城 ? 30 : 14);
    issueOrder(b, c, { order: "移動", tx: p2.x, ty: p2.y });
  } else {
    issueOrder(b, c, { order: "移動", tx: MAP.cx, ty: MAP.cy });
  }
  b.log.push({ t: b.t, text: `${c.gen.name}隊に城へ戻るよう命じた。` });
  return true;
}

export function moveToGate(b, c, MAP, gate) {
  if (!c || !MAP) return false;
  c.sallied = false; c.chasing = false; c.manualSally = false;
  if (gate === "本丸") {
    c.holdGate = null;
    issueOrder(b, c, { order: "移動", tx: MAP.cx, ty: MAP.cy });
    b.log.push({ t: b.t, text: `${c.gen.name}隊は本丸へ移った。` });
    return true;
  }
  /* 出城の守り手が城の持ち場へ移るときは、まず背の口から大手門の内へ引き取り、
     そこから行き先の門へ向かう（まっすぐ向かえば出城の塀と城の堀に阻まれる） */
  if (c.holdGate && c.holdGate.出城 && !gate.出城 && MAP.出城) {
    if (!出城から引き取らせる(b, c)) return false;
    c.引き取り.次 = gate;
    return true;
  }
  c.holdGate = gate;
  const p2 = 門の控え所(MAP, gate, gate.出城 ? 30 : 14);
  issueOrder(b, c, { order: "移動", tx: p2.x, ty: p2.y });
  b.log.push({ t: b.t, text: `${c.gen.name}隊は${gate.key}へ移った。` });
  return true;
}

/* 出城から城へ引き取る（GDD 9.3）。castleMap.js 出城の退き道 を辿り、大手門の前まで
   来たら、閉じた門の内へ迎え入れる（門を開けて入れた、とみる）。城方は自分の門を
   内へは抜けられるが、隊の芯は塀の帯に入ると外へ押し出されるので、狭い門を隊のまま
   くぐらせることができない。門の前で内へ移すのはそのためである。

   出城から引き取らせる … 道を据えて歩き出させる（采配の見切りと、遊ぶ側の「城へ戻れ」）
   引き取りを進める     … 一刻ごとに道を辿る。辿り終えれば false */
export function 出城から引き取らせる(b, c) {
  const 道 = MAP && 出城の退き道(MAP);
  if (!道) return false;
  c.sallied = false; c.chasing = false;
  const 引 = { 道: 道.道.map((p) => ({ ...p })), 門: 道.門, 刻: b.t };
  issueOrder(b, c, { order: "移動", tx: 引.道[0].x, ty: 引.道[0].y });   // 下知は引き取りを解くので、先に命じる
  c.引き取り = 引;
  b.log.push({ t: b.t, text: `${c.gen.name}隊は${MAP.出城.name}を出て、${道.門.key}の内へ引き取る。` });
  return true;
}
export function 引き取りを進める(b, c) {
  const 引 = c.引き取り, m = b && b.map;
  if (!引 || !m) return false;
  const p = 引.道[0];
  if (p && Math.hypot(p.x - c.x, p.y - c.y) < (p.r || 30)) { 引.道.shift(); 引.刻 = b.t; }
  /* 寄せ手に阻まれて十二秒進めなければ、その所は飛ばす */
  if (引.道.length > 1 && b.t - 引.刻 > 12) { 引.道.shift(); 引.刻 = b.t; }
  if (引.道.length && !(引.道.length === 1 && b.t - 引.刻 > 12)) {
    const q = 引.道[0]; c.tx = q.x; c.ty = q.y;
    return true;
  }
  // 道の尽きる所は大手門の前。門が閉じていれば内へ迎え入れる
  const g = 引.門, a = axisOf(門の輪(m, g), g);
  if (!g.broken) {
    const 内 = fromUV(m, a, g.off, a.half - 30);
    c.x = 内.x; c.y = 内.y; placeSquads(c, true);
  }
  c.holdGate = g; c.引き取り = null; c.tx = c.x; c.ty = c.y; c.wp = null;
  b.log.push({ t: b.t, text: `${c.gen.name}隊は${g.key}の内へ引き取った。` });
  // 行き先の持ち場が別にあれば、そこへ向かう（moveToGate）
  if (引.次 && 引.次 !== g && !引.次.broken) {
    c.holdGate = 引.次;
    const p2 = 門の控え所(m, 引.次, 50);
    /* 同じ輪の内を回って次の持ち場へ。まっすぐ向かうと内の輪の塀に貼りつく。道は門の五十歩内で
       終える（塀の際まで引くと、塀の帯に踏み込む）。残りは常の持ち場への寄りが詰める */
    const 道 = navPath(m, c.x, c.y, p2.x, p2.y);
    c.城内道 = { 道: [...((道 || []).map((q) => ({ ...q }))).filter((q) => Math.hypot(q.x - p2.x, q.y - p2.y) > 30), { x: p2.x, y: p2.y, r: 26 }], 刻: b.t, 先: 引.次 };
    issueOrder(b, c, { order: "移動", tx: c.城内道.道[0].x, ty: c.城内道.道[0].y });
  }
  return false;
}

/* 城の内の道を辿る（城方が同じ輪の内で持ち場を移るとき）。着いた所は落とし、十二秒進めなければ
   その所を飛ばす（味方や寄せ手に阻まれて動けぬまま立ち尽くさない）。辿り終えれば false */
export function 城内の道を進める(b, c) {
  const 道 = c.城内道;
  if (!道) return false;
  const p = 道.道[0];
  if (p && Math.hypot(p.x - c.x, p.y - c.y) < (p.r || 30)) { 道.道.shift(); 道.刻 = b.t; }
  if (道.道.length > 1 && b.t - 道.刻 > 12) { 道.道.shift(); 道.刻 = b.t; }
  if (!道.道.length || (道.道.length === 1 && b.t - 道.刻 > 12)) { c.城内道 = null; return false; }
  c.tx = 道.道[0].x; c.ty = 道.道[0].y;
  return true;
}


// 分遣隊を呼び戻す（GDD 8.7）。頃合いを待たず、こちらの意思で返す。
export function recallDetachment(b, c) {
  if (!c || !c.detach || c.dead) return false;
  const parent = b.corps.find((x) => x.id === c.parentId);
  if (!parent || parent.dead || parent.destroyed) return false;
  if (c.task !== "殿") c.task = "帰陣";
  c.detachT = 999;
  c.autonomous = false;
  c.order = "移動";
  c.tx = parent.x; c.ty = parent.y;
  c.wp = null;
  b.log.push({ t: b.t, text: `${c.name}に帰陣を命じた。` });
  return true;
}

// 分遣隊の自律行動。指揮圏（本隊から400）を離れると自律AIへ移る。
export function detachAI(b, c, alive) {
  if (!c.task) return false;
  const parent = b.corps.find((x) => x.id === c.parentId);
  /* 殿は本隊へ帰らず、役目を終えたら自ら戦場を退く（kaname.js 殿を務める）。半ばまで討たれたときも同じ */
  if (c.task === "殿") {
    if (corpsMen(c) < (c.出た兵 || corpsMax(c)) * 0.5 || c.detachT > 70 || 殿を務める(b, c, alive, 道を付ける)) {
      if (c.detachT > 70 && parent && !parent.dead && !parent.destroyed && !parent.withdraw) c.task = "帰陣";      // 遊ぶ人が呼び戻した
      else { 退かせる(b, c, true); b.log.push({ t: b.t, text: `${parent ? parent.name : c.gen.name}隊の殿が、役目を終えて退いた。` }); }
    }
    return true;
  }
  /* 分遣は永く離れているものではない。兵が五割五分を切るか、気が萎えるか、采配の出した隊なら百五十秒たてば本隊へ戻る。
     呼び戻し（recallDetachment）は detachT に大きな数を入れて知らせる */
  const 噛合 = c.squads.some((q) => q.engaged);
  const spent = c.detachT > 70 || c.task === "帰陣" || corpsMen(c) < (c.出た兵 || corpsMax(c)) * 0.55 || c.morale < 40 || (!c.手ずから && !噛合 && b.t - (c.分遣刻 || 0) > 150);
  /* 帰る先の本隊がもういないなら、采配の隊は戦場を退く（もとは、その場に立ち尽くした） */
  if (spent && (!parent || parent.dead || parent.destroyed || parent.潰) && delegated(b, c)) { 退かせる(b, c, true); return true; }
  if (spent && parent && !parent.dead && !parent.destroyed) {
    c.task = "帰陣";
    const d0 = Math.hypot(parent.x - c.x, parent.y - c.y);
    if (d0 < 70) {
      /* 本隊に追いついたので組を返す。

         兵の尽きた組は本隊へ戻さない――戻せば陣形の幅が空の組ぶん広がる。
         かといって黙って捨ててはならない。捨てると、その組はどの隊にも
         属さぬまま戦を終えるので、名簿への書き戻し（core/roster.js の
         戦の跡）から漏れる。漏れた組は損害が書かれず、古い人数のまま
         城へ帰り、誰の隊で戦ったかの刻みも付かない。討ち死にした組が
         紙の上では生きて戻ることになる。

         散った組として盤に控えておき、戦の跡はこれも読む。 */
      for (const q of c.squads) {
        if (q.men > 0) parent.squads.push(q);
        else (b.散った = b.散った || []).push({ id: c.id, squads: [q] });
      }
      c.squads = [];
      c.dead = true;
      placeSquads(parent, false);
      b.log.push({ t: b.t, text: `${c.name}が本隊へ帰った。` });
      return true;
    }
    道を付ける(b, c, parent.x, parent.y);
    return true;
  }
  c.autonomous = !parent || parent.dead || Math.hypot(parent.x - c.x, parent.y - c.y) > 400;
  /* 分遣も、崩れた敵は追わない。本隊の采配と同じ理である。
     追い回すと、退いて息をついている隊を狩り尽くすことになり、
     立て直す間もなく盤から消える。測ったところ、崩れた五十八隊のうち
     三十七隊が盤を落ちていた。追わぬようにすると三十三隊に減った。 */
  const foes = alive.filter((o) => o.side !== c.side && !o.routed && (o.seen || !o.ambush));
  const nearest = foes.length
    ? foes.reduce((a, o) => (Math.hypot(o.x - c.x, o.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? o : a), foes[0])
    : null;
  if (c.task === "騎馬側面攻撃") {
    if (!nearest) { c.task = "帰陣"; return true; }   // 当たる相手がおらぬなら本隊へ戻る
    /* 横手（敵の向きから見た左右。もとは盤の東西で決めていたので、東西に向き合う合戦では正面か背中へ出ていた）へ回り込み、そこから当たる。
       相手が崩れたら、正面で噛み合っている次の敵を探す。いなければ本隊へ帰る。遊ぶ人が手ずから出した騎馬は、条件に
       関わらず、いちばん近い敵の近い側の横手へ回る */
    const 立つ = (o) => o && !o.dead && !o.destroyed && !o.routed && !o.withdraw;
    let 敵 = c.回り ? alive.find((o) => o.id === c.回り.敵) : null;
    if (!立つ(敵)) {
      const 近側 = (o) => { const L = 回り口(o, -1), R = 回り口(o, 1); return Math.hypot(L.x - c.x, L.y - c.y) < Math.hypot(R.x - c.x, R.y - c.y) ? -1 : 1; };
      const 次 = 騎馬の回り口(b, c, c.x, c.y, alive) || (c.手ずから && 立つ(nearest) ? { 敵: nearest.id, 側: 近側(nearest) } : null);
      if (!次) { if (!噛合) c.task = "帰陣"; return true; }
      c.回り = { ...次, 段: 0, 刻: b.t }; 敵 = alive.find((o) => o.id === 次.敵);
    }
    const d = Math.hypot(敵.x - c.x, 敵.y - c.y), 向 = 敵.陣向き == null ? 敵.facing : 敵.陣向き;
    if (噛合) c.回り.段 = 1; else if (c.回り.段 === 1 && d > 420) { c.回り.段 = 0; c.回り.刻 = b.t; }
    if (c.回り.段 === 0) {
      const p = 回り口(敵, c.回り.側), 横手 = ((c.x - 敵.x) * Math.cos(向) + (c.y - 敵.y) * Math.sin(向)) / (d || 1) < 0.35;
      if (Math.hypot(p.x - c.x, p.y - c.y) < 90 || (横手 && d < 300)) c.回り.段 = 1;
      else if (!c.手ずから && b.t - c.回り.刻 > 45) { c.task = "帰陣"; return true; }                      // 四十五秒かけても回り込めない
      else { 道を付ける(b, c, p.x, p.y); return true; }
    }
    c.wp = null; c.道の的 = null; c.tx = 敵.x; c.ty = 敵.y; c.order = "接戦";
    return true;
  }
  if (c.task === "弓鉄砲高地占拠") {
    /* 押さえた丘を持ち続ける。丘ひとつに一隊であるから、押さえ損ねていたなら
       次に近い空き丘へ移り、空き丘が無ければ本隊へ帰る。 */
    let 番 = c.丘番;
    if (番 == null || 番 < 0 || !丘が空く(b, 番, c)) 番 = 空き丘を探す(b, c);
    if (番 < 0) { c.丘番 = null; c.task = "帰陣"; return true; }   // 空いた高地のない野もある
    c.丘番 = 番; 丘を押さえる(b, 番, c);
    const h = 高み[番];
    if (Math.hypot(h.x - c.x, h.y - c.y) > 40) 道を付ける(b, c, h.x, h.y);
    else {
      c.order = "射撃"; c.wp = null; c.tx = c.x; c.ty = c.y;
      /* 采配の出した隊は、矢の届く所に二十五秒のあいだ敵がいなければ、本隊へ帰る（戦が余所へ移った） */
      if (!nearest || Math.hypot(nearest.x - c.x, nearest.y - c.y) > 420) c.空き刻 = c.空き刻 || b.t; else c.空き刻 = 0;
      if (!c.手ずから && c.空き刻 && b.t - c.空き刻 > 25) { c.丘番 = null; c.task = "帰陣"; }
    }
    return true;
  }
  if (c.task === "橋渡河点防衛") {
    if (要所を守る(b, c, alive, 道を付ける)) c.task = "帰陣";
    return true;
  }
  if (c.task === "森林偵察") {
    /* 遊ぶ人が手ずから出した物見で、見失った敵がいなければ、いちばん近い森を探る */
    if (!c.探る) { const 見 = 見失った所(b, c, alive), f = 見 ? 見.的 : nearestOf(FORESTS, c.x, c.y); if (f) c.探る = { x: f.x, y: f.y }; }
    if (所を探る(b, c, alive, 道を付ける)) c.task = "帰陣";
    return true;
  }
  return false;
}


/* 名指しで攻めかかるときに狙う所（GDD 8.2）。

   遊ぶ側の申し出は「前後で味方が敵の一隊を挟み撃ちにしており、相手の部隊が間延びしたため、
   真ん中を織田信高の隊で突こうとしたら、なぜか相手の左端(蒲生隊が戦っているほう)に引き寄せ
   られてしまいました。間延びしたところに突撃したかった」であった。名指しの狙いは、敵の隊の芯
   （c.x, c.y。旗の居所）へ向けて〇.六秒ごとに付け直していた（ai.js 名指しの目標）。挟まれて
   間延びした隊では、芯は列の端に寄っていることがあり、どこを突かせても芯のある端へ引かれた。

   いまは、敵の隊の組のひとつを狙う。敵の体を押して命じたなら押した所にいちばん近い組、名札
   （狙い札）や敵の帳から命じたなら、こちらの隊にいちばん近い組である。狙った組（c.狙い組）が
   討ち尽くされれば、こちらの隊にいちばん近い組へ移る。

   ただし組へ向かうのは、その組が陣形の席から大きく（七十歩より）外れているとき――隊が間延び
   しているとき――だけである。まとまった隊なら、これまでどおり芯へ向かう。前の組を狙うと寄せる
   深さが前の組のぶん深くなり、名指しで当たらせた隊どうしの芯が五歩まで寄った（tests/butsukari）。 */
const 間延びの際 = 70;
export const 席から外れた隔 = (t, q) => Math.hypot(q.x - (t.x + (q.slotX || 0)), q.y - (t.y + (q.slotY || 0)));
export function 狙いの組(t, x, y) {
  let 選 = null, 近 = Infinity;
  for (const q of (t && t.squads) || []) {
    if (q.men <= 0) continue;
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < 近) { 近 = d; 選 = q; }
  }
  return 選;
}
export function 狙う所(c, t) {
  const 組 = (c.狙い組 && t.squads.find((q) => q.id === c.狙い組 && q.men > 0)) || 狙いの組(t, c.x, c.y);
  if (組 && 席から外れた隔(t, 組) > 間延びの際) return { x: 組.x, y: 組.y, 組 };
  return { x: t.x, y: t.y, 組 };
}

// ------------------------------- 命令伝達（GDD 8.5：距離による遅延と指揮圏）
// 本陣（総大将、いなければ最も統率の高い隊）から騎馬伝令を出す。
// 伝令の脚は約260／秒。統率が高いほど命令が早く伝わり、指揮圏は 300＋統率×3。
export const COURIER_SPEED = 260;

export function commandPost(b, side) {
  const list = b.corps.filter((c) => c.side === side && !c.dead && !c.destroyed && !c.detach && !c.routed);
  return list.find((c) => c.gen.lord) || list.sort((a, z) => z.gen.lead - a.gen.lead)[0] || null;
}

export function commandRange(post) { return (post ? 300 + post.gen.lead * 3 : 600) * fieldScale(); }

export function commandDelay(b, c) {
  const post = commandPost(b, c.side);
  if (!post || post === c) return 0;
  const d = Math.hypot(post.x - c.x, post.y - c.y);
  const skill = 0.7 + post.gen.lead / 150;
  return clamp((d / (COURIER_SPEED * fieldScale())) / skill + 0.3, 0, 9);
}

export function outOfCommand(b, c) {
  // 城攻めは攻め口ごとに寄手大将を置いて始める。城の反対側にいても命令は通る。
  // （伝令の時間はかかる。届かないのではなく、遅れる。）
  if (b.map) return false;
  const post = commandPost(b, c.side);
  if (!post || post === c) return false;
  return Math.hypot(post.x - c.x, post.y - c.y) > commandRange(post);
}

// 同じ命令のまま狙いを直すだけなら伝令はいらない。命令そのものを変えるときに時間がかかる。
// 戦場に大きな出来事を知らせる（GDD 15.2）
export function notify(b, text, kind) {
  if (!b) return;
  b.notices = b.notices || [];
  b.notices.push({ text, kind: kind || "info", t: b.t });
  if (b.notices.length > 6) b.notices.shift();
  b.log.push({ t: b.t, text });
  /* 鳴らしたい音の列（効果音取り込みの手引き「二」）。理は音を鳴らさず、画面が一コマごとに
     鳴らす（ui/senoto.js 音の列を鳴らす）。緑の知らせは「有利」、赤は「不利」 */
  if (kind === "good" || kind === "bad") 音を積む(b, kind === "good" ? "有利" : "不利");
}
/* 鳴らしたい音の列に積む（効果音取り込みの手引き「二」）。画面が鳴らすまで、多くとも八つまで持つ
   （委ねて絵を描かずに進めるあいだは画面が捨てる） */
export function 音を積む(b, 音) {
  if (!b) return;
  const 列 = b.音 || (b.音 = []);
  列.push(音);
  if (列.length > 8) 列.shift();
}

/* 伏せている隊が、木立を出て動き出す。姿を見せて歩き、出てから 不意の秒 のうちに敵へ百五十歩まで寄せれば、隠れて待った伏兵と同じに
   敵の士気と隊列を削る（engine.js 伏兵の段）。軍議の伏兵が飛び出すとき（sakusen.js）と、遊ぶ人が伏せた隊へ行き先のある下知をしたときに呼ぶ。
   もとは、敵が百五十歩まで来ないかぎり足が出ず、飛び出せと命じても、隊は森の中に残った。値は仮 */
export const 不意の秒 = 12;
export function 伏せを出る(b, c) { if (c.ambush && !c.revealed) { c.revealed = true; c.不意 = b.t + 不意の秒; } }
const 伏せたまま = new Set(["待機", "転回", "守備", "密集防御"]);

export function issueOrder(b, c, patch, { 即, 作戦 } = {}) {
  if (!c || c.dead || c.destroyed) return;
  /* 軍議の作戦（sakusen.js）で動いている隊は、作戦のほかから下知を受けたところで作戦から外れ、その下知に従う。布陣のあいだに手ずから
     行き先のある下知を受けた隊は、作戦に加えない */
  if (!作戦) { c.作戦中 = false; if (b && b.phase === "deploy" && !AI_ISSUING && c.side === "P" && patch && patch.order && patch.order !== "待機" && patch.order !== "転回") c.作戦外 = true; }
  c.pinned = false;                      // 命令を受けたら門の前の据え置きを解く
  /* 退きの印は、別の下知で解ける（GDD 8.3）。

     退かせる は withdraw の印を立てるが、これを降ろす道がどこにも無かった。
     采配が「退け」と命じた隊に、次の刻で「接戦」と命じ直すと、印だけが残る。
     印のある隊は槍を合わせない決まりであり、行き先も自分の居場所に書き換わって
     いるので、退きも戦いもせずその場に立ち尽くす。相手も噛みつけないから、
     どれだけ押しても戦にならず、日没まで睨み合う――遊ぶ側の「攻めないまま
     時間切れになる」はこれである（一万六千九百の織田勢と、退きの印が残った
     上杉勢が、二十八歩を隔てて百五十秒動かなかった）。

     退けと命じたものを、別の下知で取り消すのは当たり前のことである。 */
  if (patch && patch.order && patch.order !== "撤退") c.withdraw = false;
  if (!AI_ISSUING && c.side === "P") {
    c.auto = false;                                   // 手ずから命じた隊は委任を離れる
    c.筋の下知 = null;                                // 筋書きの下知（kassen.js 筋書きで命じる）も、手ずからの下知で取りやめる
    c.引き取り = null;                                // 出城からの引き取りも、別の下知で取りやめる
    if (b) b.手出し = b.t;                            // 遊ぶ側が手を出した刻（膠着の見極めに使う）
    if (b && b.phase !== "deploy" && patch.order && !伏せたまま.has(patch.order)) 伏せを出る(b, c);
  }
  if (!patch.keepPath) { c.wp = null; c.手渡り = null; }      // 新たな命令は道順を打ち消す（川の渡り方の覚え（engine.js 手の渡り）も）
  const apply = () => Object.assign(c, patch);
  /* 即のしるしが立っていれば、伝令を待たずにその場で効かせる（GDD 8.3）。

     退却は本人の判断である。崩れかけた隊が退くのに、本陣からの許しは要らない。
     ところがこれを常の下知と同じ道に通していたので、指揮圏の外にいる隊では
     「命令が届かない」として黙って捨てられ、退きの印だけが残った。
     退きも戦いもせぬ隊が盤に立ち尽くし、日没まで動かない。 */
  if (b.phase === "deploy" || 即 || patch.order === c.order) { apply(); c.pending = null; return; }
  // 味方への指示はすぐに効かせる（伝令の間があると操作が鈍く感じられるため）
  if (c.side === "P") { apply(); c.pending = null; return; }
  if (outOfCommand(b, c)) { c.pending = null; c.autonomous = true; return; }   // 命令が届かない
  // 同じ命令を出し直しても伝令は振り出しに戻らない。狙いだけ差し替える。
  if (c.pending && c.pending.patch.order === patch.order) { c.pending.patch = patch; return; }
  c.pending = { patch, t: commandDelay(b, c) };
}


/* 門を破りに向かわせる（遊ぶ側の「この門へ」「門を破る」、地図で門を押したとき。GDD 9.3）。
   もとは画面（ui/BattleScreen.jsx castleGo）に書いてあったが、試験から同じ道を通せるよう、ここへ移した。
   門を名指ししなければ、いま向かっている門か、いちばん内の近い門。破ったら次の門へ自ら進む（engine.js
   門を破ったら次へ）。道は城の格子で引く（castleMap.js routeToCastleGate。塀ぎわと堀を避ける）。
   命じる は下知の口（画面では咎めと音を添えた 下知、試験では issueOrder） */
export function 門へ向かわせる(b, c, gate, 命じる = issueOrder) {
  const m = b && b.map;
  if (!m || !c) return null;
  const 届く = (g2) => (g2.出城 ? 出城が保つ(m) : gateReachable(m, g2));
  const gt = gate || ((c.gate && !c.gate.broken && 届く(c.gate)) ? c.gate : nearestOpenGate(m, c.x, c.y));
  if (!gt) return null;
  c.gate = gt; c.siegeAuto = true;      // 破ったら次の門へ自ら進む
  c.出城攻め = !!gt.出城;                 // 出城の門なら、破ったあと出城の中へ攻め入る（engine.js）
  const l = 門の輪(m, gt), a = axisOf(l, gt);
  const gp = gatePos(m, l, gt);
  // すでに取り付いていれば呼び戻さない
  if (Math.hypot(c.x - gp.x, c.y - gp.y) < 100 * fieldScale()) { 命じる(b, c, { order: "待機" }); return gt; }
  const wp = routeToCastleGate(m, gt, c.x, c.y);
  if (wp.length) {
    if (命じる(b, c, { order: "前進", tx: wp[0].x, ty: wp[0].y, keepPath: true }) !== false) c.wp = wp;
  } else {
    const p = 門の口先(m, gt, 30);
    命じる(b, c, { order: "前進", tx: p.x, ty: p.y });
  }
  c.stuck = 0; c.lastD = null;
  return gt;
}

/* 城の盤で、押した所へ手ずから動かす（地図を押したときの「移動」）。行き先とのあいだに塀や閉じた門が
   あれば、塀を回り込む道を引く（castleMap.js 城の中の道）。見通せればまっすぐ向かう */
export function 城の中を動かす(b, c, x, y, 命じる = issueOrder, order = "移動") {
  const m = b && b.map;
  /* 堀の中を押したら、岸へ寄せる（隊のいる側の岸。組は堀を踏めない） */
  const 岸 = m ? 堀の岸へ(m, x, y, c.x, c.y) : null;
  if (岸) { x = 岸.x; y = 岸.y; }
  const wp = m ? 城の中の道(m, c.x, c.y, x, y) : null;
  if (wp && wp.length) {
    if (命じる(b, c, { order, tx: wp[0].x, ty: wp[0].y, keepPath: true }) !== false) { c.wp = wp; c.stuck = 0; c.lastD = null; }
    return true;
  }
  return 命じる(b, c, { order, tx: x, ty: y });
}

/* 転回を命じる（GDD 8.3）。

   画面から直に隊へ書き込むと issueOrder を通らず、委任が解けない。解けなければ
   采配が〇.六秒ごとに上書きするので、転回は効かない。命じ方をここに一つ置き、
   画面も試験も同じ道を通す。 */
export function 転回させる(b, c, x, y) {
  if (!b || !c) return;
  issueOrder(b, c, { order: "転回", tx: c.x, ty: c.y, faceTo: Math.atan2(y - c.y, x - c.x) });
}

/* 退く先（GDD 8.2）。

   これまでは「遊ぶ側は南、敵は北」と決め打ちしていた。
     c.ty = c.side === "P" ? FIELD.h + 120 : -120

   ところが自陣がどちらに寄るかは、攻め口の方角（b.face）と、寄せ手か守り手か
   （b.myFar）で決まる。北から攻めれば自陣は盤の北にあり、東西の街道なら
   自陣は左右にある。決め打ちのままでは、撤退を命じた隊が敵陣へ向かって
   歩き出すことになる。押しても退かぬように見えるのは、これである。
   進んだ先には敵がいるので、すぐまた噛み合って、その場から動かなくなる。

   布陣の範囲を決めている ownZone と同じ拠りどころ（face と myFar）から、
   自陣の側を割り出して、そちらの盤外へ落ちる。

   城攻めでは方角ではなく、城の中心から離れる向きへ退く。
   寄せ手は囲みを解いて外へ、城方も同じく城から離れる。 */
/* 立て直す場所（GDD 8.7）。

   崩れた隊は、これまで盤の外へ走り去って二度と戻らなかった。十分な兵を
   抱えたまま戦場から消えるので、戦がそこで終わってしまう。

   崩れるとは、その場で戦えなくなることであって、国へ帰ることではない。
   いくさ場のうち、敵のいない所まで退いて息をつき、士気が戻れば戦列に戻る。

   退き場は、自陣の側で、敵からいちばん遠く、かつ遠すぎない所を選ぶ。
   遠くへ走らせすぎると、立ち直っても戦に戻れずに日が暮れる。 */
export function 退き場(b, c) {
  const 敵 = b.corps.filter((o) => !o.dead && !o.destroyed && o.side !== c.side && !o.routed);
  const 端 = 退き先(b, c);
  const 向 = { x: 端.x - c.x, y: 端.y - c.y };
  const 長 = Math.hypot(向.x, 向.y) || 1;
  let best = null, bs = -1e9;
  for (const 距 of [260, 420, 600, 820]) {
    for (const 横 of [-0.5, -0.22, 0, 0.22, 0.5]) {
      const ux = 向.x / 長, uy = 向.y / 長;
      const x = c.x + ux * 距 - uy * 距 * 横;
      const y = c.y + uy * 距 + ux * 距 * 横;
      if (b.map) {
        if (x < 40 || y < 40 || x > FIELD.w - 40 || y > FIELD.h - 40) continue;
        if (!passable(x, y)) continue;              // 城内は塀だらけ。壁の中は退き場にならない
      } else if (x < 60 || y < 60 || x > FIELD.w - 60 || y > FIELD.h - 60) continue;
      let 近 = 1e9;
      for (const o of 敵) 近 = Math.min(近, Math.hypot(o.x - x, o.y - y));
      if (近 === 1e9) 近 = 900;
      // 敵から遠いほどよい。ただし走る道のりは短いほどよい。
      const 点 = Math.min(近, 900) - 距 * 0.45;
      if (点 > bs) { bs = 点; best = { x, y }; }
    }
  }
  return best || { x: clamp(c.x + (向.x / 長) * 420, 60, FIELD.w - 60),
    y: clamp(c.y + (向.y / 長) * 420, 60, FIELD.h - 60) };
}

/* 城方が崩れたときの退き先（GDD 9.3）。

   野なら敵の来ない所まで走ればよいが、城の中はそうはいかない。城方が崩れたら、
   ひとつ内の曲輪へ下がるのが定石である。門を背にして息をつき、立ち直ったら
   そのままその門を守る。外へ逃げ出す道理はない。

   受け持ちの門より内で、まだ破れていない門のうち、いちばん外の輪を選ぶ。
   同じ輪なら手近な門。破れていない門が尽きたなら、本丸へ籠る。 */
export function 内の門へ退く(b, c) {
  const m = b && b.map;
  if (!m) return null;
  const 今 = c.holdGate;
  const 内 = m.gates.filter((g) => !g.broken && (!今 || g.layer > 今.layer));
  const 候補 = 内.length ? 内 : m.gates.filter((g) => !g.broken);
  if (!候補.length) {
    const h = m.layers[m.layers.length - 1];
    return { 場: { x: m.cx + (h.ox || 0), y: m.cy + (h.oy || 0) }, 門: null, 名: "本丸" };
  }
  const 輪 = Math.min(...候補.map((g) => g.layer));
  const 選 = 候補.filter((g) => g.layer === 輪).sort((x, z) => {
    const px = gatePos(m, m.layers[x.layer], x), pz = gatePos(m, m.layers[z.layer], z);
    return Math.hypot(px.x - c.x, px.y - c.y) - Math.hypot(pz.x - c.x, pz.y - c.y);
  })[0];
  // 門のすぐ内。ここで息をつき、立ち直ったらそのまま門を守る。
  const p = 門の控え所(m, 選, 40);
  return { 場: { x: p.x, y: p.y }, 門: 選, 名: 選.key };
}

/* 盤に現れた後詰の隊を、入り口に据え直す（engine.js 後詰を入れる）。川のどちらの岸から
   出たかも、据えた所で数え直す（渡ったあとの立て直しは、この岸から測る） */
export function 後詰を据える(c, p) {
  c.x = p.x; c.y = p.y; c.facing = p.f; c.陣向き = p.f; c.tx = p.x; c.ty = p.y;
  c.northStart = hasRiver() && p.y < RIVER.top;
  c.bank0 = hasRiver() ? (p.y < (RIVER.top + RIVER.bot) / 2 + riverShift(p.x) ? -1 : 1) : 0;
  placeSquads(c, true);
}

export function 退き先(b, c) {
  /* 盤に現れた後詰（engine.js 後詰を入れる）は、城の中ではなく、来た方の盤の端へ退く */
  if (b && b.map && c.後詰 && c.後詰.外) {
    const 遠 = FIELD.w + FIELD.h;
    return { x: c.x + c.後詰.外.x * 遠, y: c.y + c.後詰.外.y * 遠 };
  }
  if (b && b.map) {
    /* 城の中で崩れたとき。

       城方は外へ逃げる先がない。城の中心から外へ向かって走らせていたので、
       崩れた隊が曲輪の隅に固まっていた。城方は奥へ――本丸へ逃げるものである。
       寄せ手だけが、来た道を戻って盤の外へ落ちる。 */
    if (c.side !== b.attacker) return { x: b.map.cx, y: b.map.cy };
    const ox = c.x - b.map.cx, oy = c.y - b.map.cy, od = Math.hypot(ox, oy) || 1;
    return { x: c.x + (ox / od) * (FIELD.w + FIELD.h), y: c.y + (oy / od) * (FIELD.w + FIELD.h) };
  }
  const face = (b && b.face) || "S", far = !!(b && b.myFar);
  const 縦 = face === "N" || face === "S";
  // ownZone と同じ決め方。true なら遊ぶ側の陣は下（縦のとき）／右（横のとき）
  const 遊ぶ側 = 縦 ? (face === "S" ? far : !far) : (face === "E" ? far : !far);
  const こちら = c.side === "P" ? 遊ぶ側 : !遊ぶ側;
  return 縦
    ? { x: c.x, y: こちら ? FIELD.h + 120 : -120 }
    : { x: こちら ? FIELD.w + 120 : -120, y: c.y };
}

/* 退き口（GDD 8.2）。

   槍を合わせている隊を退かせるのは、戦のうちで最も難しい事である。
   仕組みの上でも、そこが抜けていた。

   組は「持ち場から離れていて、かつ噛み合っていなければ」持ち場へ寄る
   （engine の qd > 2 && !q.engaged）。噛み合った組はその場を動かない。
   一方、隊の代表点は組の重心へ引き戻される。だから、噛み合った隊に撤退を
   命じても、組は動かず、代表点も動かず、一歩も退けなかった。
   百秒待たせて、ただの一歩も動かなかった。

   城攻めでは離れた場所から取り付くので動けたが、野戦では槍を合わせた途端に
   撤退が効かなくなる。これを直す。

   ただし、ただで退けるようにはしない。背を向ければ追い討ちの一撃を受ける。
   統制を保って一斉に退けば（全軍撤退）軽く済み、一隊だけ勝手に抜ければ重い。 */
export function 退かせる(b, c, 統制) {
  if (!c || c.dead || c.destroyed) return null;
  const 噛んでいた = c.squads.filter((q) => q.men > 0 && q.engaged).length;
  c.task = null; c.狙い = null; c.withdraw = true;
  c.pinned = false; c.gate = null; c.siegeAuto = false; c.wp = null;
  for (const q of c.squads) { q.engaged = false; q.link = null; }
  let 損 = 0;
  if (噛んでいた) {
    const 割 = (統制 ? 0.045 : 0.075)
      * Math.min(1, 噛んでいた / Math.max(1, c.squads.length) + 0.3);
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const 落 = Math.round(q.men * 割);
      q.men = Math.max(0, q.men - 落); 損 += 落;
      q.cohesion = Math.max(0, q.cohesion - (統制 ? 10 : 20));
    }
    c.morale = Math.max(0, c.morale - (統制 ? 6 : 12));
  }
  const 先 = 退き先(b, c);
  issueOrder(b, c, { order: "撤退", tx: 先.x, ty: 先.y }, { 即: true });
  return { 噛んでいた, 損 };
}

export let AI_ISSUING = false;                 // AIが出している命令か（委任を解かないため）
// 折を分けたため、合戦AIからはこの口を通して上げ下げする。
export function setAiIssuing(v) { AI_ISSUING = v; }

// 委任された隊はAIが差配する。委任は隊ごとに入り切りでき、
// プレイヤーが命令を出した瞬間に解ける。
// 軍議の作戦（sakusen.js）で動いている隊（c.作戦中）には、はじめの動きが済むまで采配も手を出さない。
export const delegated = (b, c) => !c.作戦中 && (c.side !== "P" || c.auto);
/* 遊ぶ人が手ずから動かしている隊か。委ねた隊・敵の隊・任を負って出ている分遣・上司の隊について歩む手勢・崩れた隊と退く隊は含まない。
   手ずからの隊は、指した所へまっすぐ進む（川の浅瀬や橋へ、勝手には回らない。battle/engine.js 手の渡り） */
export const 手ずからか = (b, c) => c.side === "P" && !c.auto && !c.作戦中 && !(c.detach && c.task) && !c.上司に付く && !(c.手勢 && c.従い) && !c.routed && !c.withdraw;

/* 盤の内へ引き戻す（GDD 8.1）。

   布陣の席は盤の内に取ってあるが、隊には広がりがある――中心が縁の内でも、
   組は外へこぼれる。援軍や寄騎で隊が増えると、席が端へ寄ってなおさら
   はみ出す。どの隊も、組ごと盤の内に収まるまで引き戻す留め。 */
export function 盤に収める(ls, 端 = 60) {
  let 直した = 0;
  for (const c of ls || []) {
    if (!c || !c.squads || !c.squads.length) continue;
    const x0 = c.x, y0 = c.y;
    /* 二度まわす。組を内へ引き戻すと中心が外へ出ることがあり（地物を避けて
       組が片側へ寄った隊で起きる）、その逆もまた起こるためである。 */
    for (let n = 0; n < 2; n++) {
      const nx = clamp(c.x, 端, Math.max(端, FIELD.w - 端));
      const ny = clamp(c.y, 端, Math.max(端, FIELD.h - 端));
      if (nx !== c.x || ny !== c.y) { c.x = nx; c.y = ny; c.tx = c.x; c.ty = c.y; placeSquads(c, true); }
      const xs = c.squads.map((q) => q.x), ys = c.squads.map((q) => q.y);
      const 左 = Math.min(...xs), 右 = Math.max(...xs);
      const 上 = Math.min(...ys), 下 = Math.max(...ys);
      let dx = 0, dy = 0;
      if (左 < 端) dx = 端 - 左; else if (右 > FIELD.w - 端) dx = (FIELD.w - 端) - 右;
      if (上 < 端) dy = 端 - 上; else if (下 > FIELD.h - 端) dy = (FIELD.h - 端) - 下;
      if (!dx && !dy) break;
      c.x += dx; c.y += dy; c.tx = c.x; c.ty = c.y;
      placeSquads(c, true);
    }
    if (c.x !== x0 || c.y !== y0) 直した++;
  }
  return 直した;
}

/* 城攻めの寄せ手の隊数（GDD 9.3）。

   一隊の兵には上限がある（城の中は狭い）。隊の数を将の数だけに縛ると、
   九万の軍でも将が四人なら一万二千しか攻め口に立てない。兵の数でも
   隊を割り、足りない分は将のいない備で埋める。 */
export const 寄せ手の隊数 = (将数, 総兵, 上限 = 3000, 限り = MAX_CORPS) =>
  Math.max(1, Math.min(限り, Math.max(将数 | 0, Math.ceil(Math.max(0, 総兵) / 上限))));

/* 前列の入れ替わり（GDD 8.3）。

   戦の線は、同じ顔ぶれで保つものではない。前で槍を合わせた組は傷つき疲れる。
   そのまま立たせておけば、そこから線が破れる。後ろに控えた新手と入れ替え、
   傷ついた組を下げるのが備えというものである。

   席（陣形の持ち場）を入れ替えるだけでよい。組は席へ寄るので、下がる者と
   出る者がおのずと入れ替わる。並びの横位置は変えない――線は乱れない。 */
export function 前列を入れ替える(c) {
  if (!c || !c.squads || c.squads.length < 4) return 0;
  const 生 = c.squads.filter((q) => q.men > 0 && q.座席);
  if (生.length < 4) return 0;
  const 前後 = 生.map((q) => q.座席.y);
  const 最前 = Math.min(...前後);
  const 前列 = 生.filter((q) => q.座席.y <= 最前 + ROW * 1.2 && ARM_STATS[q.type].range === 0);
  // 新手は二列目から採る。遠くから呼べば、線に着くまでのあいだ穴が空く。
  const 後列 = 生.filter((q) => q.座席.y > 最前 + ROW * 1.2 && q.座席.y <= 最前 + ROW * 3.2
    && ARM_STATS[q.type].range === 0);
  if (!前列.length || !後列.length) return 0;
  let 替えた = 0;
  for (const 疲 of 前列) {
    // 半ば以上を失ったか、隊列の乱れた組は下げる
    const 弱 = 疲.men < 疲.max * 0.5 || 疲.cohesion < 34;
    if (!弱) continue;
    // 新手は、横の並びがいちばん近い者から選ぶ（線の並び順を崩さない）
    const 候補 = 後列.filter((q) => q.men > q.max * 0.72 && q.cohesion > 58 && !q.入替);
    if (!候補.length) break;
    候補.sort((a, b2) => Math.abs(a.座席.x - 疲.座席.x) - Math.abs(b2.座席.x - 疲.座席.x));
    const 新 = 候補[0];
    const t = 疲.座席; 疲.座席 = 新.座席; 新.座席 = t;
    疲.入替 = true; 新.入替 = true;
    替えた++;
    break;                                   // 一度に替えるのは一組。線を一度に崩さない
  }
  if (替えた) { for (const q of c.squads) q.入替 = false; 座席を向ける(c, false); }
  return 替えた;
}
