import { ROW, SP } from "./corps.js";
import { BLOCKED, FIELD, FIELD_SEED, ROAD, TERRAIN, fieldScale, genTerrain, passable, terrainAt, 坂の足, 尺を据える, 野の足 } from "./field.js";
import { 野の道 } from "./route.js";
import { U, clamp } from "../core/util.js";
import { 城の回, 盤の方, 盤の隅 } from "../data/shiro_muki.js";
import { 隔, 軸へ, 軸から } from "./kuruwa.js";
import { 形から出す, 形の兵の所, 形の岸へ, 形の持ち場, 形の水か, 形を回る, 形を跨ぐか, 橋の上, 輪の隔 } from "./horiwa.js";
import { 折れ線の縄を組む } from "./nawabari.js";

/* ==========================================================================
   城郭図（GDD 9.3）。惣構・二の丸・本丸の三層と、門・櫓・堀・狭い曲輪で構成する。
   写実的な城の絵は使わず、構造と通路が読める図式として描く。
   ========================================================================== */
export let MAP = null;                       // 城攻めのときだけ城郭図が入る

export function setBattleMap(m) { MAP = m; }


// 城攻めに立てられる一隊の兵。門は狭く、二万を城壁に押し付けても意味がない。
// あふれた兵は後詰として戦場の外に控える。
export const SIEGE_CORPS_CAP = 3000;

// 城の寸法は「一隊の見た目の大きさ」を単位にする。こうしないと、
// 兵が増えるほど隊が城を追い越し、本丸より一隊が大きいという事態になる。
export function siegeUnit() {
  const sq = Math.ceil(SIEGE_CORPS_CAP / 50);            // 60組
  const side = Math.ceil(Math.sqrt(sq));                 // 方陣なら8×8
  return { w: side * SP, d: side * ROW };                // 216 × 88
}

/* ------------------------------------------------ 城の構え（GDD 9.3）

   これまで、どの城も同じ正方形の三重であった。山城も平城も、堀の広さも
   門の数も同じで、地形との関わりがまるでない。

   城の構えは三つに分ける。

     山城   … 峰の上。曲輪は尾根に沿って細長く、門は少ない。堀は空堀。
              寄せ手は坂を駆け上がることになる（足が鈍り、城方が有利になる）
     平山城 … 丘の上。細長さも堀も中くらい。城下を抱える
     平城   … 平地。曲輪は広く四角く、門は多く、水堀が広く回る

   どれに当たるかは、城の名と防備から判ずる。標高（geo.js の elevationAt）でも
   測ってみたが、盤の稜線が粗く、平地の小田原城が〇.七八、清洲城が〇.六五と出て
   使いものにならなかった。名は嘘をつかない。「〜山城」と名乗る城は山城である。

   いくつかの名の知れた城は、史実に合わせて名指しで直す。 */
const 構えの例外 = {
  odawara: "平山城",        // 相模。丘城だが城下を抱える大城
  ishiyama: "平城",          // 石山本願寺。寺内町であって山城ではない
  gassan: "山城", kannonji: "山城", nanao: "山城", odani: "山城",
  iwamura: "山城", takato: "山城", tsukiyama: "山城", yoshida: "山城",
  kasugayama: "山城", inabayama: "山城", takeda_i: "山城",
  /* 「〜山城」と名乗っていても山城とは限らない。名の末で測る仕掛けが
     取り違える城を、名指しで直す。岡山も富山も、平地に近い城である。 */
  ishiyama_bz: "平山城", toyama: "平城", inuyama: "平山城",
  koriyama: "平山城", matsuyama_m: "平山城",
  tsutsujigasaki: "平城", nijo: "平城", kiyosu: "平城", nagoya: "平城",
  sunpu: "平城", edo: "平城", kofu: "平城",
};

/* ------------------------------------------------ 縄張り（GDD 9.3）

   曲輪の並べ方には三つの基本形がある。

     輪郭式 … 本丸を中心に、二の丸・三の丸が同心に取り巻く。四方に守りが
              等しく、平地の城に多い。二条城・駿府城・山形城・松本城。
     連郭式 … 本丸・二の丸・三の丸を一列に並べる。尾根の上の城は、
              峰の形がそのまま縄張りになるのでこの形をとる。
              月山富田城・七尾城・小谷城・春日山城・水戸城・備中松山城。
     梯郭式 … 本丸を一隅に寄せ、二方または三方だけを曲輪で囲む。
              残る二方は川・崖・海に預ける。岡山城・熊本城・会津黒川城。

   これに、渦を巻くように曲輪を継ぐ渦郭（螺旋）式を加える。姫路城・江戸城。

   これまではどの城も同心の三重であった。図の上でも戦の上でも、
   どの城も同じ形をしている。城の性根は縄張りにあるのだから、そこを分ける。

   名の知れた城は史実に伝わる形をあて、それ以外は構えから起こす。
   尾根の城は峰なりに連ね、丘の城は背を崖に預け、平地の城は同心に囲う。 */
const 縄張の例外 = {
  nijo: "輪郭式", sunpu: "輪郭式", yamagata: "輪郭式", fukashi: "輪郭式",
  ishiyama: "輪郭式", kishiwada: "輪郭式", tsutsujigasaki: "輪郭式",
  gassan: "連郭式", nanao: "連郭式", odani: "連郭式", kasugayama: "連郭式",
  kannonji: "連郭式", takeda: "連郭式", inabayama: "連郭式", takato: "連郭式",
  iwamura: "連郭式", mito: "連郭式", kozukata: "連郭式", matsuyama_bc: "連郭式",
  koriyama_a: "連郭式", tottori: "連郭式", shigisan: "連郭式",
  ishiyama_bz: "梯郭式", kumamoto: "梯郭式", kurokawa: "梯郭式",
  okazaki: "梯郭式", odawara: "梯郭式", oka: "梯郭式", hitoyoshi: "梯郭式",
  himeji: "渦郭式", edo: "渦郭式",
};

export function 城の縄張(castle, 構) {
  if (縄張の例外[castle.id]) return 縄張の例外[castle.id];
  /* 名の伝わらぬ城は構えから起こす。ただし一色にはしない。
     尾根の城でも一隅に本丸を置く城はあり、丘の城でも同心に囲う城はある。
     城の名から起こした数で振り分け、同じ城はいつも同じ形になるようにする。 */
  const h = Math.abs(String(castle.id || castle.name || "x").split("")
    .reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 5));
  if (構 === "山城") return h % 4 === 0 ? "梯郭式" : "連郭式";
  if (構 === "平山城") return h % 3 === 0 ? "輪郭式" : h % 3 === 1 ? "連郭式" : "梯郭式";
  return h % 5 === 0 ? "梯郭式" : "輪郭式";
}

export function 城の構え(castle) {
  if (構えの例外[castle.id]) return 構えの例外[castle.id];
  const n = castle.name || "";
  if (/館$|御所$|居館|寺$|本願寺/.test(n)) return "平城";
  if (/山城$|ヶ城$|嶽|岳|城山|山$/.test(n)) return "山城";
  const d = castle.def || 50;
  return d >= 66 ? "山城" : d >= 50 ? "平山城" : "平城";
}

/* 縄 … 実際の縄張りの分かる城の、折れ線の曲輪（data/nawabari.js 縄張りの元）。渡さなければ、これまでどおり入れ子の四角で組む */
export function buildCastleMap(castle, 縄 = null) {
  const U = siegeUnit();
  if (縄 && 縄.層) return 折れ線の縄を組む(castle, 縄, U, 四角の旧(buildCastleMap(castle)));
  const k = 0.88 + castle.def / 420;                     // 城防で一割ほど前後する
  const t = 10;
  /* 城ごとに同じ形にならぬよう、城の名から種を起こす。
     同じ城を何度攻めても、いつも同じ縄張りである。 */
  const 種 = Math.abs(String(castle.id || castle.name || "x").split("")
    .reduce((a2, c) => (a2 * 33 + c.charCodeAt(0)) | 0, 7));
  const rnd = ((z) => () => {
    z = (z + 0x6D2B79F5) | 0;
    let x = Math.imul(z ^ (z >>> 15), 1 | z);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  })(種 >>> 0);
  const 構 = 城の構え(castle);
  /* 縄張りの癖。
       細長さ … 山城は尾根に沿って細長い。平城は四角い
       門の数 … 山城は少ない。平城は四方に開く
       堀     … 山城は空堀で狭く、平城は水堀が広く回る */
  const 癖 = 構 === "山城"
    ? { 縦横: 0.42 + rnd() * 0.24, 門: -1, 堀: 0.55, 広さ: 0.86, 空堀: true }
    : 構 === "平山城"
      ? { 縦横: 0.72 + rnd() * 0.3, 門: 0, 堀: 0.9, 広さ: 1.0, 空堀: false }
      : { 縦横: 0.94 + rnd() * 0.26, 門: 0, 堀: 1.35, 広さ: 1.18, 空堀: false };
  const 横長 = rnd() < 0.5;                              // 尾根の向き
  const n = castle.def >= 64 ? 4 : castle.def >= 40 ? 3 : 2;
  const names = n === 4 ? ["惣構", "三の丸", "二の丸", "本丸"]
    : n === 3 ? ["惣構", "二の丸", "本丸"] : ["二の丸", "本丸"];
  /* 門の堅さは、城の防備（def）そのものである（GDD 9.3）。

     もとは「三百八十＋防備×八」であった。防備二十の城で五百四十、九十の城で
     千百――二倍しか違わない。土塁に板戸を掛けただけの砦と、石垣に鉄鋲を打った
     城門とが、ほぼ同じ手間で破れることになる。

     「百十＋防備×十六」に改める。防備二十で四百三十、九十で千五百五十。
     三倍半の開きがつく。低い城は容易に破れ、高い城は容易には破れない。
     普請で防備を上げることに、城攻めの上でも意味が出る。 */
  /* 門の硬さは、もとの二倍（GDD 9.3）。遊ぶ側の申し出は「寄せ手が1.6倍でもほとんど落ちると言うのは
     流石によくないですね。3倍くらいあって初めて落とせる確率が60%くらいになるようにしたい(史実の状況に
     合わせたい)」であった。八千の寄せ手は二分ほどで外の門を破っていた。門が保つあいだ、寄せ手は
     矢倉と狭間に射られる（下の 射の倍・engine.js）。二倍と射の三倍で、三日がかりの強攻を八城で測り、
     寄せ手が三.〇四倍で八城のうち五城、二.一七倍で三城が落ちる（出城の無い城・采配どうし） */
  const base = (110 + castle.def * 16) * 2;
  const gn0 = clamp((castle.def >= 64 ? 4 : castle.def >= 40 ? 3 : 2) + 癖.門, 1, 4);
  const FACE = ["S", "N", "E", "W"];
  /* 回 … 盤の下が、実際のどの方角か（data/shiro_muki.js）。脇門と矢倉は、実際の方角で呼ぶ */
  const 回 = 城の回(castle.id);
  const GNAME = { S: "大手門", N: "搦手門", E: `${盤の方(回, "E")}脇門`, W: `${盤の方(回, "W")}脇門` };
  const INAME = { S: "表門", N: "裏門", E: `${盤の方(回, "E")}門`, W: `${盤の方(回, "W")}門` };
  // 本丸は一隊が数隊入れる広さ。曲輪の帯幅は一隊の奥行きより広く取る。
  /* 本丸の広さと曲輪の帯。構えによって細長さが変わる。
     山城は尾根に沿って細く長く、平城は広く四角い。 */
  const 基W = U.w * 1.2 * k * 癖.広さ, 基H = U.d * 2.0 * k * 癖.広さ;
  /* 細長さには歯止めが要る。
     初めは山城を尾根なりに細くしたところ、本丸が千十歩×百四十五歩になった。
     一隊は幅二百十六・奥行八十八であるから、これでは隊がまともに入らない。
     どの向きにも、一隊が二つ並ぶだけの幅は残す。 */
  const 下限W = U.w * 1.1, 下限H = U.d * 2.2;
  const honW = Math.max(下限W, 横長 ? 基W / 癖.縦横 : 基W * 癖.縦横);
  const honH = Math.max(下限H, 横長 ? 基H * 癖.縦横 : 基H / 癖.縦横);
  const 帯 = (U.d * 1.5 + 74) * k * (0.86 + 癖.広さ * 0.2);
  const masu = 34 * k;

  /* 曲輪の寄せ（縄張り）。

     層は入れ子の矩形である。内側の層をどちらへ寄せるかで形が決まる。
       輪郭式 … 寄せない。同心に取り巻く
       連郭式 … 尾根の向きへ一列に寄せる。本丸は端に立つ
       梯郭式 … 縦横の両方へ寄せる。本丸は一隅に立ち、二方は崖に背を預ける
       渦郭式 … 層ごとに向きを九十度ずつ回す。曲輪が渦を巻く

     痩せる側の帯には歯止めが要る。虎口（門の枡形）が収まるだけでは足りない。
     隊は幅二百十六・奥行八十八の塊であるから、奥行きぶんの余地が無ければ
     曲輪の帯を通れず、壁に挟まれて左右に揺れる。測ったところ、帯を虎口ぶんまで
     詰めると隊の折り返しが一折り返し四十九歩から三十歩に増えた。

     そこで、寄せたぶんの半分だけ帯そのものを広げ、痩せた側にも隊一つぶんの
     道を残す。太った側はそのぶん広くなるので、縄張りの偏りは図の上でも判る。 */
  const 縄張 = 城の縄張(castle, 構);
  const 隙 = t * 2 + masu + U.d + 24;
  const 太 = 0.6;                                        // 寄せたぶん、帯をどれだけ広げるか
  const 寄 = 縄張 === "輪郭式" ? 0
    : Math.max(0, Math.min(帯 * 0.7, (帯 - 隙) / (1 - 太)));
  const band = 帯 + 寄 * 太;
  const layers = names.map((name, i) => {
    const back = (n - 1 - i);                            // 外側ほど大きい
    const hw = honW + band * back, hh = honH + band * back;
    const cnt = Math.max(1, gn0 - i);
    const gates = FACE.slice(0, cnt).map((face, j) => {
      const along = (face === "S" || face === "N") ? "x" : "y";
      const span = along === "x" ? hw : hh;
      const w = (96 - i * 8) * k * (face === "S" ? 1 : 0.8);
      const hp = Math.round(base * (1 - i * 0.06) * (face === "S" ? 1 : 0.76));
      const nm = i === 0 ? GNAME[face] : INAME[face];
      return {
        face, layer: i, i: j, name: nm, key: `${name}${nm}`,
        // 門の位置。城ごとに散らす。いつも同じ所に開いていては縄張りにならない。
        off: span * (0.40 - 0.13 * ((j + 種) % 3)) * ((i + j + 種) % 2 ? 1 : -1),
        w, hp, max: hp, broken: false, masu, open: (i + j) % 2 ? 1 : -1,
        slot: null, hold: null, def: 0,
      };
    });
    return { name, i, hw, hh, masu, gates, ox: 0, oy: 0 };
  });
  const 向x = rnd() < 0.5 ? 1 : -1, 向y = rnd() < 0.5 ? 1 : -1;
  const 渦 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let ox = 0, oy = 0;
  layers.forEach((l, i) => {
    if (i > 0) {
      if (縄張 === "連郭式") { if (横長) ox += 寄 * 向x; else oy += 寄 * 向y; }
      else if (縄張 === "梯郭式") { ox += 寄 * 向x; oy += 寄 * 向y; }
      else if (縄張 === "渦郭式") {
        const d = 渦[(i - 1 + (種 % 4)) % 4];
        ox += 寄 * d[0]; oy += 寄 * d[1];
      }
    }
    l.ox = ox; l.oy = oy;
  });
  // 城内の施設。矢倉は曲輪の角、陣鐘櫓は曲輪の奥に一つ。
  const fac = [];
  layers.forEach((l, i) => {
    if (i >= layers.length - 1) return;
    /* 矢倉は曲輪の隅に立てるが、壁そのものには重ねない。

       これまでは隅（hw, hh）にちょうど据えていた。ところが castleTerrainAt は
       施設を壁より先に見るので、櫓の周り二十二歩ぶんが「櫓」になり、壁が消える。
       櫓は通れる地であるから、そこが穴になる。数えたところ、二百四十九城のうち
       二百三十五城は門を一つも破らずに本丸まで歩いて入れた。
       城攻めとは門を破ることなのだから、これでは城ではない。

       櫓を内へ二十四歩引き、壁に掛からぬようにする。
       曲輪の隅に立ち、寄せ手を射るという役目はそのままである。 */
    const 引 = 24;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      fac.push({ kind: "矢倉", name: `${l.name}矢倉${盤の隅(回, sy > 0 ? "S" : "N", sx > 0 ? "E" : "W")}`,
        x: l.ox + sx * Math.max(8, l.hw - 引), y: l.oy + sy * Math.max(8, l.hh - 引),
        r: 15, hp: 260 + castle.def * 3, max: 260 + castle.def * 3, layer: i, cool: 0 });
    }
    /* 陣鐘櫓は、層と層のあいだのいちばん広い帯に据える。
       曲輪を片寄せすると、北の帯が痩せて南が太る。細った側へ据えると
       櫓が壁に埋まってしまうので、その城でいちばん空いている側を選ぶ。 */
    const nx = layers[i + 1];
    const 帯 = [
      { x: (l.ox + nx.ox) / 2, y: (l.oy - l.hh + nx.oy - nx.hh) / 2, 幅: (nx.oy - nx.hh) - (l.oy - l.hh) },
      { x: (l.ox + nx.ox) / 2, y: (l.oy + l.hh + nx.oy + nx.hh) / 2, 幅: (l.oy + l.hh) - (nx.oy + nx.hh) },
      { x: (l.ox - l.hw + nx.ox - nx.hw) / 2, y: (l.oy + nx.oy) / 2, 幅: (nx.ox - nx.hw) - (l.ox - l.hw) },
      { x: (l.ox + l.hw + nx.ox + nx.hw) / 2, y: (l.oy + nx.oy) / 2, 幅: (l.ox + l.hw) - (nx.ox + nx.hw) },
    ].sort((a, z) => z.幅 - a.幅)[0];
    fac.push({ kind: "陣鐘櫓", name: `${l.name}陣鐘`, x: 帯.x, y: 帯.y,
      r: 14, hp: 200 + castle.def * 2, max: 200 + castle.def * 2, layer: i, cool: 0 });
  });
  /* 城の中の普請（GDD 9.3）。

     曲輪の中が空き地のままであった。城とは石垣と門だけのものではない――御殿があり、
     蔵が並び、井戸があり、馬屋がある。城攻めの図は何度も見る画面であるから、
     中身があるかないかで印象が大きく違う。

     これは絵だけのものである（当たりにも、門の押し合いにも関わらない）。
     施設（矢倉・陣鐘櫓）と混ぜぬよう、別の控えに置く。 */
  const 普請 = [];
  {
    const 奥 = layers[layers.length - 1];                 // 本丸
    const 二 = layers.length >= 2 ? layers[layers.length - 2] : null;
    /* 寸法は曲輪から取る。城の大きさはそのまま曲輪の大きさだからである。 */
    if (奥 && 奥.hw > 40 && 奥.hh > 40) {
      普請.push({ kind: "御殿", x: 奥.ox, y: 奥.oy + 奥.hh * 0.10,
        w: 奥.hw * 0.92, h: 奥.hh * 0.58 });
      普請.push({ kind: "蔵", x: 奥.ox - 奥.hw * 0.58, y: 奥.oy - 奥.hh * 0.58,
        w: 奥.hw * 0.30, h: 奥.hh * 0.20 });
      普請.push({ kind: "井戸", x: 奥.ox + 奥.hw * 0.56, y: 奥.oy - 奥.hh * 0.54,
        w: Math.min(奥.hw, 奥.hh) * 0.12, h: Math.min(奥.hw, 奥.hh) * 0.12 });
    }
    if (二 && 二.hw > 60 && 二.hh > 60) {
      普請.push({ kind: "馬屋", x: 二.ox - 二.hw * 0.72, y: 二.oy + 二.hh * 0.70,
        w: 二.hw * 0.40, h: 二.hh * 0.12 });
      普請.push({ kind: "蔵", x: 二.ox + 二.hw * 0.74, y: 二.oy + 二.hh * 0.66,
        w: 二.hw * 0.22, h: 二.hh * 0.10 });
      普請.push({ kind: "蔵", x: 二.ox + 二.hw * 0.74, y: 二.oy + 二.hh * 0.48,
        w: 二.hw * 0.22, h: 二.hh * 0.10 });
    }
  }
  const moat = { band: 38 * k * 癖.堀, 空堀: 癖.空堀 };
  /* 出城（下の 出城を組む）。普請を終えた城にだけ立つ。矢倉は施設と同じ控えに入れる */
  const 出城 = castle.出城 ? 出城を組む(castle, layers, moat, t, U, k) : null;
  if (出城) {
    for (const sx of [-1, 1]) {
      fac.push({ kind: "矢倉", name: `${出城.name}矢倉${盤の方(回, sx > 0 ? "E" : "W")}`, 出城: true,
        x: 出城.ox + sx * (出城.hw - 22), y: 出城.oy + 出城.hh - 22,
        r: 13, hp: 260 + castle.def * 3, max: 260 + castle.def * 3, layer: 0, cool: 0 });
    }
  }
  // 中心は戦場を決めたあとに据える（施設は相対座標で持っておく）
  return { cx: 0, cy: 0, t, layers, moat, n, 普請, 出城, 回,
    構: 構, 縄張, 横長, 坂: 構 === "山城" ? 1 : 構 === "平山城" ? 0.55 : 0,
    gates: layers.flatMap((l) => l.gates), fac, unit: U };
}

/* ------------------------------------------------ 出城（GDD 9.3）

   遊ぶ側の申し出は「付城などは面白い（例えば、真田丸的なものができるとも思います）。
   大阪の冬の陣のように野戦で負けても真田丸を中心に戦って撃退することも考えられる。
   政務フェーズで付け城などを建設できるようになるのもいい」であった。

   出城は、大手の堀の外に築く小さな曲輪である。空堀を回し、土塁に塀を載せ、
   前（南）に門を一つ、前の隅に矢倉を二つ立てる。背（城の側）には木戸を構え、
   守り手が大手の土橋へ引き取れるようにしておく（寄せ手はこの木戸を通れない）。

     据え所 … 大手の土橋の脇。大手へ寄せる道は、出城の横腹の前を通る
     寸法   … 中に一隊（三千）が構えられるだけ
     名     … 「出城」とだけ呼ぶ（遊ぶ側の申し出は「〇〇丸は変なので、出城でいい」であった）

   出城は層（曲輪）とは別に持つ。層は入れ子の矩形で、内へ行くほど深い――その
   決まりの上に城攻めの順（門を破れば次の輪へ）が乗っているので、出城を層に
   混ぜると崩れる。門だけは層の門と同じ形（face, off, w, hp, broken…）で持ち、
   門の輪（m, g）が層の代わりに出城を返す。出城の門の layer は −1 とする
   （どの層よりも外。内の門へ下がる勘定がそのまま通る）。 */
function 出城を組む(castle, layers, moat, t, U, k) {
  const o = layers[0];
  const 大手 = o.gates.find((g) => g.face === "S") || o.gates[0];
  if (!大手) return null;
  const 名 = "出城";                  // 古い記録に「〇〇丸」の名が残っていても、盤では「出城」と呼ぶ
  const hw = Math.round(U.w * 0.68), hh = Math.round(U.d * 1.15);
  const 堀 = Math.round(26 * Math.max(0.9, k));
  const 堀外 = o.hh + t + o.masu + t + 8 + moat.band;   // 城の堀の外の際（南）
  const ub = gateOpenU(大手);                             // 大手の土橋の真ん中
  const 側 = ub >= 0 ? -1 : 1;                            // 土橋の、城の真ん中寄りの側に据える
  const ox = Math.round(ub + 側 * (大手.w * 0.8 + 70 + 堀 + t + hw));
  const oy = Math.round(堀外 + 56 + 堀 + t + hh);
  /* 門は城の大手の九割の堅さ。板の門だが、出城は門を破らせるための曲輪ではない――
     門の前の土橋に寄せ手を集め、三方の狭間から射るための曲輪である */
  const hp = Math.round((110 + castle.def * 16) * 0.9);
  const 門 = { face: "S", layer: -1, i: 0, name: "門", key: `${名}の門`, 出城: true,
    off: 0, w: Math.round(58 * k), hp, max: hp, broken: false,
    masu: 0, open: 1, slot: null, hold: null, def: 0 };
  return { 出城: true, name: 名, i: -1, hw, hh, ox, oy, masu: 0, 堀, gates: [門],
    口: { off: Math.round(-側 * hw * 0.55), w: 40 }, 落ちた: false };
}

/* 大手の門。折れ線の縄張りでは、門がどちらを向いていてもよいので、印で選ぶ */
export const 大手の門 = (l) => l.gates.find((g) => g.大手) || l.gates.find((g) => g.face === "S") || l.gates[0] || null;
/* 曲輪の輪郭（塀の内の面）からの隔たり。内なら負 */
export const 曲輪の隔 = (m, l, x, y) => (l.形 ? 隔(l.形, x - m.cx, y - m.cy)
  : Math.max(Math.abs(x - m.cx - (l.ox || 0)) - l.hw, Math.abs(y - m.cy - (l.oy || 0)) - l.hh));
/* 城のいちばん外の堀の、外の際からの隔たり（堀の外なら正）。堀が無ければ塀の外の面から */
export function 外の堀から(m, x, y) {
  const o = m.layers[0];
  if (!m.折) return Math.max(Math.abs(x - m.cx) - m.堀外.hw, Math.abs(y - m.cy) - m.堀外.hh);
  return 隔(o.堀 ? o.堀.形 : o.形, x - m.cx, y - m.cy) - (o.堀 ? o.堀.内 + o.堀.幅 : m.t);
}
/* 内の門の前の帯の奥行き。門の軸の v で、ひとつ外の曲輪の塀の内の面まで（外の門・出城の門なら Infinity） */
export function 門の外の限(m, l, g) {
  if (g.出城 || !(g.layer > 0)) return Infinity;
  const a = axisOf(l, g), o = m.layers[g.layer - 1];
  if (!o.形) return a.along === "x" ? o.hh + a.sgn * ((o.oy || 0) - a.oy) : o.hw + a.sgn * ((o.ox || 0) - a.ox);
  const ub = gateOpenU(g), v0 = a.half + m.t + g.masu + m.t; let v = v0;
  for (; v < v0 + 700; v += 6) { const p = 軸から(a, ub, v); if (隔(o.形, p.x, p.y) > -3) break; }
  return v;
}
/* 門の内の帯の奥行き。塀の内の面から、ひとつ内の曲輪の塀の外の面（奥の曲輪なら、向こうの塀）まで。内の曲輪に堀があれば、堀の外の縁まで
   （塀までで量ると、城方の隊の持ち場が堀の中に掛かった。引間・岡崎など） */
export function 門の内の奥(m, l, g) {
  const a = axisOf(l, g), 次 = m.layers[l.i + 1];
  if (!l.形) return Math.max(20, a.half - (次 ? (a.along === "x" ? 次.hh : 次.hw) + m.t : 0));
  let d = 0;
  for (; d < 600; d += 6) { const p = 軸から(a, g.off, a.half - d - 6); if (隔(l.形, p.x, p.y) > -2 || (次 && (隔(次.形, p.x, p.y) < m.t || (次.堀 && 輪の隔(次.堀, p.x, p.y) < 次.堀.幅 + 4)))) break; }
  return Math.max(20, d);
}
/* 門のすぐ内の持ち場。深 … 塀の内の面からの奥行き（歩）。実際の縄張りの城には、門のすぐ裏に内の曲輪の堀や塀が迫る門がある（岩付・御着・三木など）。
   そこでは、堀にも塀にも掛からない、いちばん近い所へずらす（ずらさないと、城方の隊が堀の中に立った） */
const 控え所ら = new WeakMap();
export function 門の控え所(m, g, 深) {
  const l = 門の輪(m, g), a = axisOf(l, g), p = fromUV(m, a, g.off, a.half - 深);
  if (!l.形 || g.出城) return p;
  let 覚 = 控え所ら.get(g); if (!覚) 控え所ら.set(g, 覚 = new Map()); if (覚.has(深)) return { ...覚.get(深) };
  const 据 = MAP === m, 塞 = (x, y) => { const t = castleTerrainAt(x, y); return t === "wall" || t === "moat" || t === "karabori" || t === "gate" || t === "masuwall"; };      // ほかの門の枡形の塀など
  const 乾 = (x, y, 余) => !(据 && 塞(m.cx + x, m.cy + y)) && 隔(l.形, x, y) < -余 && m.layers.every((n) => n.i <= l.i || !n.形 || (隔(n.形, x, y) > m.t + 余 && (!n.堀 || 輪の隔(n.堀, x, y) > n.堀.幅 + 余)));
  let 出 = p; const x0 = p.x - m.cx, y0 = p.y - m.cy;
  if (!乾(x0, y0, Math.min(8, 深 * 0.5))) 探: for (const 余 of [16, 8]) for (let r = 10; r <= 280; r += 10) { const n = Math.max(12, Math.round(r / 5)); for (let k = 0; k < n; k++) { const t = k / n * 6.28319, x = x0 + Math.cos(t) * r, y = y0 + Math.sin(t) * r; if (乾(x, y, 余)) { 出 = { x: m.cx + x, y: m.cy + y }; break 探; } } }
  if (据) 覚.set(深, 出); return { ...出 };
}
/* 枡形の口の外、深 歩の所（隊が門へ向かうときに、まず目指す点）。狭い曲輪の内の門では、この点がひとつ外の曲輪の塀や堀に掛かる（稲葉山の本丸門）。
   そこを目指すと、道は塀の外を回り、隊は塀の外の縁に入り込んだまま止まった。掛かるときは、口から見通せる、いちばん近い乾いた所へずらす */
const 口先ら = new WeakMap();
export function 門の口先(m, g, 深) {
  const l = 門の輪(m, g), a = axisOf(l, g);
  if (g.出城) return fromUV(m, a, g.off, a.half + m.t + (l.堀 || 0) + 深);
  const v = a.half + m.t + g.masu + m.t, p = fromUV(m, a, gateOpenU(g), v + 深);
  if (!l.形 || !(g.layer > 0) || MAP !== m) return p;
  let 覚 = 口先ら.get(g); if (!覚) 口先ら.set(g, 覚 = new Map()); if (覚.has(深)) return { ...覚.get(深) };
  const [c0, c1] = 枡形の切れ目(g), 口 = fromUV(m, a, ((g.open > 0 ? c0 : g.off - g.w / 2 + m.t / 2) + (g.open > 0 ? g.off + g.w / 2 - m.t / 2 : c1)) / 2, v + 3);
  const 塞 = (x, y) => { const t = castleTerrainAt(x, y); return t === "wall" || t === "moat" || t === "karabori" || t === "gate" || t === "masuwall" || t === "tower"; };
  const 見 = (x, y) => { const L = Math.hypot(x - 口.x, y - 口.y), n = Math.ceil(L / 3); for (let k = 0; k <= n; k++) if (塞(口.x + (x - 口.x) * k / n, 口.y + (y - 口.y) * k / n)) return false; return true; };
  const 広 = (x, y, 余) => ![[余, 0], [-余, 0], [0, 余], [0, -余]].some(([i, j]) => 塞(x + i, y + j));
  let 出 = p;
  if (塞(p.x, p.y) || !見(p.x, p.y)) 探: for (const 余 of [14, 7, 3]) for (let r = 6; r <= 120; r += 6) for (let k = 0; k < 24; k++) { const x = p.x + Math.cos(k * Math.PI / 12) * r, y = p.y + Math.sin(k * Math.PI / 12) * r; if (Math.hypot(x - 口.x, y - 口.y) >= 6 && !塞(x, y) && 広(x, y, 余) && 見(x, y)) { 出 = { x, y }; break 探; } }
  覚.set(深, 出); return { ...出 };
}
/* 門の輪。門の属する曲輪（出城の門なら出城）。層の門は m.layers[g.layer] と同じ */
export const 門の輪 = (m, g) => (g && g.出城 ? m.出城 : m.layers[g.layer]);
/* 出城がまだ保っているか（築かれていて、落ちていない） */
export const 出城が保つ = (m) => !!(m && m.出城 && !m.出城.落ちた);
/* その所が出城の内か（塀の内。pad だけ広げて測る） */
export function 出城の内か(m, x, y, pad = 0) {
  const 出 = m && m.出城;
  return !!出 && inRect(x - m.cx - 出.ox, y - m.cy - 出.oy, 出.hw + pad, 出.hh + pad);
}
/* 出城から城へ引き取る道（GDD 9.3）。背の口を出て、堀の外を大手の土橋まで回り、
   枡形を抜けて大手門の前まで。門が閉じていれば、門の前で城の内へ迎え入れる
   （ai.js 出城を守る）。返すのは { 道, 門 } */
export function 出城の退き道(m) {
  const 出 = m && m.出城;
  if (!出) return null;
  const 大手 = 大手の門(m.layers[0]);
  const x = m.cx + 出.ox + 出.口.off;
  const 口内 = { x, y: m.cy + 出.oy - 出.hh + 22, r: 26 };
  const 口外 = { x, y: m.cy + 出.oy - 出.hh - m.t - 出.堀 - 24, r: 30 };
  return { 道: [口内, 口外, ...routeToCastleGate(m, 大手, 口外.x, 口外.y)], 門: 大手 };
}
/* 出城の塀の区切り（絵のため。draw.js と tachimono.js）。土塁の天端の帯を、門と背の口の
   間口を抜いて四方に返す。{ face, r: [x0, y0, x1, y1] }（盤の所） */
export function 出城の塀(m) {
  const 出 = m && m.出城;
  if (!出) return [];
  const t = m.t, X = m.cx + 出.ox, Y = m.cy + 出.oy;
  const x0 = X - 出.hw - t, x1 = X + 出.hw + t, y0 = Y - 出.hh - t, y1 = Y + 出.hh + t;
  const 門 = 出.gates[0], 門w = 門.w + (門.broken ? 20 : 0);
  const gL = X + 門.off - 門w / 2, gR = X + 門.off + 門w / 2;
  const kL = X + 出.口.off - 出.口.w / 2, kR = X + 出.口.off + 出.口.w / 2;
  return [
    { face: "S", r: [x0, y1 - t, gL, y1] }, { face: "S", r: [gR, y1 - t, x1, y1] },
    { face: "N", r: [x0, y0, kL, y0 + t] }, { face: "N", r: [kR, y0, x1, y0 + t] },
    { face: "W", r: [x0, y0 + t, x0 + t, y1 - t] }, { face: "E", r: [x1 - t, y0 + t, x1, y1 - t] },
  ].filter((o) => o.r[2] - o.r[0] > 0.5 && o.r[3] - o.r[1] > 0.5);
}
/* 出城の地（castleTerrainAt から）。外なら null */
function 出城の地(m, dx, dy) {
  const 出 = m.出城, t = m.t;
  const lx = dx - 出.ox, ly = dy - 出.oy;
  if (Math.abs(lx) > 出.hw + t + 出.堀 || Math.abs(ly) > 出.hh + t + 出.堀) return null;
  const 門 = 出.gates[0];
  if (Math.abs(lx) > 出.hw + t || Math.abs(ly) > 出.hh + t) {
    // 空堀。門の前と背の口の前は、堀を掘り残した土橋で渡る
    if (ly > 0 && Math.abs(lx - 門.off) <= 門.w * 0.8) return "bridge2";
    if (ly < 0 && Math.abs(lx - 出.口.off) <= 出.口.w * 0.8) return "bridge2";
    return "karabori";
  }
  if (Math.abs(lx) > 出.hw || Math.abs(ly) > 出.hh) {
    if (ly > 出.hh - 1 && Math.abs(lx - 門.off) <= 門.w / 2 + (門.broken ? 10 : 0)) return 門.broken ? "gateopen" : "gate";
    /* 背の口の木戸。城方は通れるが、寄せ手は通れない（field.js passableFor）。
       口を開けたままにしておくと、大手へ寄せる寄せ手が口から出城の中へ流れ込んだ */
    if (ly < -出.hh + 1 && Math.abs(lx - 出.口.off) <= 出.口.w / 2) return "kido";
    return "wall";
  }
  return "demaru";
}

/* 四角の縄張りの、堀の外の際までの半幅・半高 */
const 四角の外 = (m) => { const o = m.layers[0], 余 = m.t + o.masu + m.t + 8 + m.moat.band; return { w: o.hw + 余, h: o.hh + 余 }; };
/* 四角の縄張りの、これまでの城攻めの盤の広さ（足の尺のもと） */
function 四角の旧(m) {
  const ext = 四角の外(m), 余 = m.坂 >= 1 ? 0.68 : 0.6, 広 = (v) => Math.round((v + Math.max(m.unit.d * 2.4 + 160, v * 余)) * 2);
  return { w: 広(ext.w), h: 広(ext.h) };
}
// 城の外に、寄せ手が二列並べるだけの余地を取って戦場を決める
export function layoutCastleField(m, opt = {}) {
  const ext = m.折 ? { ...m.折.広がり } : 四角の外(m);
  // 城の外に、寄せ手が展開して回り込めるだけの野を残す
  /* 城の外に、寄せ手が展開して回り込めるだけの野を残す。
     五隊も出せば城の周りが一杯になり、横に並べて門へ押すのが精一杯だった。
     山城なら坂を大きく取る。駆け上がる道のりが戦の要だからである。 */
  /* 城の外に、寄せ手が展開して回り込めるだけの野を残す。

     野戦の盤を広げたついでに、ここも大きく広げてみた。ところが寄せ手が門へ
     取り付く前に日が暮れ、一万四千の兵で守兵五百の城を落とせなくなった。
     城攻めは門の押し合いであって、野を駆け回る戦ではない。元の広さに戻す。
     山城だけは坂のぶん、わずかに広く取る。 */
  m.旧 = m.折 ? { ...m.折.旧 } : 四角の旧(m);             // 折れ線の縄張りでも、足の尺は、その城の四角の縄張りのときと同じにする
  if (opt.広く) 広い盤に据える(m, ext, opt);
  else {
    /* 狭い盤には出城を据える余地が無い（堀の外の野は寄せ手の構える所である） */
    if (m.出城) { m.出城 = null; m.fac = m.fac.filter((f) => !f.出城); }
    FIELD.w = m.旧.w; FIELD.h = m.旧.h;
    尺を据える(0);                                      // 尺は盤の幅のまま
    m.cx = FIELD.w / 2; m.cy = FIELD.h / 2;
    m.域 = null; m.広い = false;
  }
  for (const f of m.fac) { f.x += m.cx; f.y += m.cy; }   // 相対から絶対へ
  for (const f of m.普請 || []) { f.x += m.cx; f.y += m.cy; }
  if (m.実の地) m.実の地.場.実.城.形.m = m;               // 絵の側（jitsu/shiroe.js）が、門・矢倉・付城・天守のいまの有り様を、この縄張りから読む
  return m;
}

/* ------------------------------------------------ 城攻めの広い盤（GDD 9.3）

   遊ぶ側の申し出は「城攻めにあたっては、もっと広いマップにしたい。野戦から
   移動して、城に向かっていくにあたって野戦に似たようなマップを移動して行って、
   城の近くまで行って、城に取りついて城門を壊す」であった。

   城は今のまま（縄張りも寸法も変えない）、そのまわりに野戦と同じ作りの野を敷く。
     城山（域） … 城の外郭と堀に、構えに応じた裾を足した円。この内は城の地
                  （castleTerrainAt）で判じ、外は野の地（川・森・山・村・道）で判ずる
     城の据え所 … 盤の北寄り。寄せ手は南の端から入り、川を越えて寄せる
     盤の広さ   … 城山の大きさから決める（九千〜一万二千歩、縦は横の四分の三）
   足の尺は、これまでの城攻めの盤の幅で据える（field.js 尺を据える）。城の中の
   足も間合いも今までと同じで、城へ寄せるまでの道のりだけが延びる。 */
export const 広い盤の頭 = 12000;
function 広い盤に据える(m, ext, opt) {
  const 半 = Math.max(ext.w, ext.h) + m.moat.band;
  /* 城山の半径。山城は裾が広く、平山城はそれよりやや狭い。平城は堀の外に城下の
     ぶんを足すだけ */
  let 域r = m.折 ? m.折.域r : Math.round(半 * (m.坂 >= 1 ? 1.34 : m.坂 > 0 ? 1.26 : 1.14) + 60);
  /* 出城は城山の内に収める。野の道と城の道の継ぎ目（半径の九割）より内に置かねば、
     寄せ手の道が出城の塀の中で継がれてしまう */
  if (m.出城) {
    const 出 = m.出城;
    const 遠 = Math.hypot(Math.abs(出.ox) + 出.hw + m.t + 出.堀, Math.abs(出.oy) + 出.hh + m.t + 出.堀);
    域r = Math.max(域r, Math.round((遠 + 70) / 0.88));
  }
  const o = m.layers[0];
  const 大手 = 大手の門(o), 出 = m.出城;
  /* 堀の外の際。外の輪の門の土橋は、ここから城の側へ堀の幅だけ伸びる */
  m.堀外 = { hw: ext.w, hh: ext.h };
  const 芯を据える = (cx, cy) => {
    m.cx = cx; m.cy = cy; m.域 = { x: cx, y: cy, r: 域r }; m.広い = true;
    /* 城の区。城山の円を囲む矩形（盤の内に収める）。城の地と石垣は、この区だけを細かく焼く */
    const x0 = Math.max(0, Math.floor(cx - 域r - 8)), y0 = Math.max(0, Math.floor(cy - 域r - 8));
    const x1 = Math.min(FIELD.w, Math.ceil(cx + 域r + 8)), y1 = Math.min(FIELD.h, Math.ceil(cy + 域r + 8));
    m.区 = { x0, y0, w: x1 - x0, h: y1 - y0 };
  };
  /* 城ごとの実際の土地に据える（battle/jitsu/shiroba.js 城の野を組む。画面が、取り寄せた元とともに opt.実 に渡す）。
     盤の広さと、城の据え所は、土地の側が決める。m.実の地 … { 場, 芯, 口（寄せ手の街道が盤の下の縁を横切る x）, 置ける所 } */
  m.実の地 = null;
  if (opt.実) { m.実の地 = opt.実(m, 域r, gateOpenU); 芯を据える(...m.実の地.芯); return; }
  const W = Math.round(Math.max(9000, Math.min(広い盤の頭, 域r * 5.6)));
  const H = Math.round(W * 0.75);
  FIELD.w = W; FIELD.h = H;
  尺を据える(m.旧.w / 1080);
  /* 城の据え所は、城の名から起こした種で決める（同じ城はいつも同じ所に立つ）。
     城の後ろ（北）にも、搦手へ回り込むだけの野を残す */
  const 種 = Math.abs(String(opt.城id || "x").split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 17));
  const 振 = (種 % 1000) / 1000;
  芯を据える(Math.round(W * (0.3 + 振 * 0.4)), Math.round(域r + Math.max(600, H * 0.08)));
  genTerrain(opt.種 != null ? opt.種 : FIELD_SEED, {
    城: { x: m.cx, y: m.cy, r: 域r, 堀: m.堀外,
      出城: 出 ? { x: m.cx + 出.ox, y: m.cy + 出.oy, hw: 出.hw + m.t + 出.堀, hh: 出.hh + m.t + 出.堀 } : null,
      門ら: o.gates.map((g) => {
        const a = axisOf(o, g), p = fromUV(m, a, gateOpenU(g), a.along === "x" ? ext.h : ext.w), n = fromUV(m, a, gateOpenU(g), (a.along === "x" ? ext.h : ext.w) + 1);
        return { 面: g.face, x: p.x, y: p.y, nx: Math.round(n.x - p.x), ny: Math.round(n.y - p.y), 橋: m.moat.band, 大手: g === 大手 };
      }) },
  });
}

/* 盤を写す（ui/Shutsujin.jsx の見込み。写しの上で戦を走らせて数える）。実際の土地（map.実の地）は、席を選ぶ仕掛けや高さの図を
   抱えていて structuredClone では写せない（写そうとすると誤りで止まる）。土地は戦のあいだ変わらないので、そこだけは写さず、同じものを指す */
export function 盤を写す(b) {
  const 縄 = b.map, 地 = 縄 && 縄.実の地;
  if (!地) return structuredClone(b);
  縄.実の地 = null;
  try { const 写 = structuredClone(b); 写.map.実の地 = 地; return 写; } finally { 縄.実の地 = 地; }
}
/* 縄張り m を据えて f を走らせ、終われば元の縄張りへ戻す。盤の決まりは縄張りを一つだけ覚えていて（上の MAP）、門と矢倉の堅さもそこに付く。
   写した盤を元の縄張りのまま進めると、ためしの戦が本番の城の門を破ってしまう（もとは、見込みを立てたあと門の破れた城で戦が始まっていた） */
export function 縄張りを替えて(m, f) {
  const 元 = MAP; MAP = m || null;
  try { return f(); } finally { MAP = 元; }
}

/* ------------------------------------------------ 付城（GDD 9.3。core/tsukejiro.js）

   囲みのあいだに寄せ手が築いた砦。城山の南の縁の外、大手の麓の前に柵を回した陣を
   据える（二つあれば左右に並べる）。寄せ手は盤の南の端ではなく付城から寄せる――
   川を越え、城の目の前に陣を構えて囲んできたのだから。

     柵   … 丸太を立て並べた囲い。越えられぬほどではないが、足は鈍り、柵の際で戦う者は強い
     内   … 陣の地。踏み固められ、隊列を整えやすい
     口   … 城に向いた北の面に、広く開けておく（打って出る口）
   城山の外にあるので、地は castleTerrainAt の頭で判ずる（城の域の外でも付城は付城）。 */
export function 付城を据える(m, n) {
  m.付城 = null;
  if (!m || !m.広い || !(n > 0)) return null;
  const o = m.layers[0];
  const 大手 = 大手の門(o);
  const x0 = m.折 ? gatePos(m, o, 大手).x : m.cx + (o.ox || 0) + (大手 ? gateOpenU(大手) : 0);
  const y0 = m.域.y + m.域.r + 150;
  const hw = 150, hh = 80, t = 8;
  const 避ける = new Set(["deep", "ford", "ogawa", "fukami", "bridge", "marsh", "forest", "village", "mountain"]);
  /* 柵の内と柵が、川・沼・森・村・山に掛からぬ所を探す（城の盤のうちに収める） */
  const 空き = (cx, cy) => {
    if (cx - hw - t < 80 || cx + hw + t > FIELD.w - 80 || cy - hh - t < 80 || cy + hh + t > FIELD.h - 80) return false;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) {
      const x = cx - hw - t + (hw + t) * 2 * i / 6, y = cy - hh - t + (hh + t) * 2 * j / 4;
      if (避ける.has(terrainAt(x, y))) return false;
    }
    return true;
  };
  const 列 = [];
  const 数 = Math.min(2, Math.round(n));
  for (let k = 0; k < 数; k++) {
    const 振 = 数 > 1 ? (k === 0 ? -1 : 1) * (hw + 90) : 0;
    let 置 = null;
    for (let r = 0; r <= 10 && !置; r++) {
      for (const [dx, dy] of r ? [[r, 0], [-r, 0], [0, r], [r, r], [-r, r]] : [[0, 0]]) {
        const cx = x0 + 振 + dx * 60, cy = y0 + dy * 40;
        if (列.some((f) => Math.abs(f.x - cx) < (hw + t) * 2 + 40 && Math.abs(f.y - cy) < (hh + t) * 2 + 20)) continue;
        if (空き(cx, cy)) { 置 = { x: cx, y: cy }; break; }
      }
    }
    /* 実際の土地では、寄せ手の陣と陸続きの、いちばん平らで近い所を選ぶ */
    if (m.実の地) 置 = m.実の地.付城の所(x0 + 振, y0, hw + t, hh + t, 列.map((f) => [f.x, f.y]), (x, y) => !城の域か(x, y, m)) || 置;
    if (置) 列.push({ ...置, hw, hh, t, 口: 120, name: 数 > 1 ? `付城（${盤の方(m.回, k === 0 ? "W" : "E")}）` : "付城" });
  }
  m.付城 = 列.length ? 列 : null;
  return m.付城;
}
/* 付城の柵の区切り（絵のため）。北の口と南の木戸を抜いて、柵の帯を返す。{ face, r } */
export function 付城の柵(f) {
  const x0 = f.x - f.hw - f.t, x1 = f.x + f.hw + f.t, y0 = f.y - f.hh - f.t, y1 = f.y + f.hh + f.t;
  return [
    { face: "N", r: [x0, y0, f.x - f.口 / 2, y0 + f.t] }, { face: "N", r: [f.x + f.口 / 2, y0, x1, y0 + f.t] },
    { face: "S", r: [x0, y1 - f.t, f.x - 28, y1] }, { face: "S", r: [f.x + 28, y1 - f.t, x1, y1] },
    { face: "W", r: [x0, y0 + f.t, x0 + f.t, y1 - f.t] }, { face: "E", r: [x1 - f.t, y0 + f.t, x1, y1 - f.t] },
  ];
}
/* 付城の地。柵の帯なら saku、内なら jinsho（北の口は内と同じ）。外なら null */
function 付城の地(m, x, y) {
  for (const f of m.付城) {
    const lx = x - f.x, ly = y - f.y;
    if (Math.abs(lx) > f.hw + f.t || Math.abs(ly) > f.hh + f.t) continue;
    if (Math.abs(lx) <= f.hw && Math.abs(ly) <= f.hh) return "jinsho";
    if (ly < 0 && Math.abs(lx) <= f.口 / 2) return "jinsho";              // 北の口
    if (ly > 0 && Math.abs(lx) <= 28) return "jinsho";                   // 南の木戸（後ろの口）
    return "saku";
  }
  return null;
}

/* 広い盤の寄せ手の陣（GDD 9.3）。

   寄せ手は野戦から移ってきたのだから、城の堀の際に湧いて出るのではなく、盤の
   南の端――街道の入り口――に陣を敷き、そこから城へ寄せる。総大将（並びの先頭）を
   後ろの真ん中に据え、ほかの将はその前の段に、中央から外へ振り分けて並べる
   （野戦の布陣 MapScreen の lineup と同じ形）。川・森・沼・村には陣を敷かない。 */
export function 寄せ手の陣(m, i, n) {
  const W = FIELD.w, H = FIELD.h;
  /* 付城があれば、付城の中とその脇に陣を敷く。総大将（並びの先頭）は付城の中ほどに */
  if (m.付城 && m.付城.length) {
    const 置く = (x, y) => ({ x, y, f: Math.atan2(m.cy - y, m.cx - x) });
    if (i === 0) { const f0 = m.付城[0]; return 置く(f0.x, f0.y + f0.hh * 0.35); }
    const j = i - 1, 一つに = 5;
    const f = m.付城[Math.floor(j / 一つに) % m.付城.length];
    const 席 = j % 一つに;
    const 並 = [[-0.55, -0.35], [0.55, -0.35], [-0.55, 0.45], [0.55, 0.45], [0, -0.55]];
    const 周 = Math.floor(j / (一つに * m.付城.length));
    const [ux, uy] = 並[席];
    const x = f.x + ux * f.hw + (周 ? (周 % 2 ? 1 : -1) * (f.hw + 160 + 220 * Math.floor((周 - 1) / 2)) : 0);
    const y = f.y + uy * f.hh + (周 ? f.hh * 0.6 : 0);
    const 避 = new Set(["forest", "wood", "village", "deep", "ford", "ogawa", "fukami", "bridge", "marsh", "mountain"]);
    if (!避.has(terrainAt(x, y))) return 置く(x, y);
    for (let r = 1; r <= 8; r++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x2 = x + dx * r * 60, y2 = y + dy * r * 40;
      if (!避.has(terrainAt(x2, y2))) return 置く(x2, y2);
    }
    return 置く(x, y);
  }
  if (m.実の地) return m.実の地.寄せ手の席(m, i, n);
  const 入 = ROAD.節 && ROAD.節.length ? ROAD.節[0].x : W / 2;   // 街道の南の端
  const 間 = 290, 段間 = 220;
  const 列 = Math.max(1, Math.min(6, n - 1));
  const 段数 = Math.ceil(Math.max(0, n - 1) / 列);
  let 段, 席;
  if (i === 0) { 段 = 段数; 席 = 0; }
  else {
    const j = i - 1;
    段 = Math.floor(j / 列);
    const 残 = Math.min(列, (n - 1) - 段 * 列);
    席 = (j - 段 * 列) - (残 - 1) / 2;
  }
  const 半幅 = (列 * 間) / 2 + 300;
  const cx = clamp(入, 半幅, W - 半幅);
  const 置く = (x, y) => ({ x, y, f: Math.atan2(m.cy - y, m.cx - x) });
  const x0 = cx + 席 * 間, y0 = H - 230 - (段数 - 段) * 段間;
  const 避ける = new Set(["forest", "wood", "village", "deep", "ford", "ogawa", "fukami", "bridge", "marsh", "mountain", "hill"]);
  const 良 = (x, y) => x > 60 && y > 60 && x < W - 60 && y < H - 60 && !避ける.has(terrainAt(x, y));
  if (良(x0, y0)) return 置く(x0, y0);
  for (let r = 1; r <= 8; r++) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = x0 + dx * r * 70, y = y0 + dy * r * 50;
      if (良(x, y)) return 置く(x, y);
    }
  }
  return 置く(x0, y0);
}

/* その所が城山の内か（広い盤のときだけ意味を持つ。狭い盤なら盤じゅうが城）。

   城山の円のほかに、堀の外の際の矩形（m.堀外）の内も城のうちに数える。平城の円は堀の外へ城下のぶんを足した
   だけなので、矩形の堀の四隅が円からはみ出した（八十五城。清洲で百五十歩ほど）。もとは円の外を一律に野の地で
   判じ、絵も円の縁で透かしていたので、四隅の堀が絵から消え、理のうえでも堀が無く、そこから堀と塀のあいだへ
   歩いて入れた */
export function 城の域か(x, y, m = MAP) {
  if (!m) return false;
  if (!m.域) return true;
  const dx = x - m.域.x, dy = y - m.域.y;
  if (dx * dx + dy * dy <= m.域.r * m.域.r) return true;
  if (m.折) return false;                                  // 折れ線の縄張りは、堀まで円の内に収まるように円を取る
  return !!m.堀外 && Math.abs(dx) <= m.堀外.hw && Math.abs(dy) <= m.堀外.hh;
}
/* 城の区の画と高さの図が効く度（〇〜一）。城山の円の八割六分から九割九分と、堀の外の際から五十歩のあいだで、野へ
   なめらかに溶かす。naname.js（高さの図）と shinga.js（区の画の縁）が同じものを使う。区 … { cx, cy, r, 堀外 } */
export function 区の縁の度(区, x, y) {
  const dx = x - 区.cx, dy = y - 区.cy, 滑 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const 円 = 滑((0.99 - Math.hypot(dx, dy) / 区.r) / 0.13);
  if (円 >= 1 || !区.堀外) return 円;
  return Math.max(円, 滑((50 - Math.hypot(Math.max(0, Math.abs(dx) - 区.堀外.hw), Math.max(0, Math.abs(dy) - 区.堀外.hh))) / 42));
}

/* 後詰の入り口（core/gotsume.js 盤に来る後詰・engine.js 後詰を入れる）。

   城の芯から 角 の向きへ延ばした先の、盤の端に隊を並べる。前の列は四隊まで、残りは
   その後ろ（端の側）に並ぶ。森・村・川・沼・山と城山を避け、敵の隊の間近（二百六十歩）
   にも立てない。避けきれなければ、端に沿って横へずらす。向きは城の芯へ向ける */
/* 城の芯から 角 の向きに、盤の際（端から百五十歩）までの長さ */
export function 盤の端まで(m, 角, 際 = 150) {
  const W = FIELD.w, H = FIELD.h, ux = Math.cos(角), uy = Math.sin(角);
  return Math.min(
    ux > 1e-6 ? (W - 際 - m.cx) / ux : ux < -1e-6 ? (際 - m.cx) / ux : Infinity,
    uy > 1e-6 ? (H - 際 - m.cy) / uy : uy < -1e-6 ? (際 - m.cy) / uy : Infinity);
}

export function 後詰の口(m, 角, i, n, 敵ら = []) {
  if (m.実の地) return m.実の地.後詰の席(m, 角, i, n, 敵ら, 盤の端まで(m, 角), (x, y) => !城の域か(x, y, m));
  const W = FIELD.w, H = FIELD.h;
  const ux = Math.cos(角), uy = Math.sin(角), vx = -uy, vy = ux;
  const 長 = 盤の端まで(m, 角);
  const 列 = Math.max(1, Math.min(4, n)), 段数 = Math.ceil(n / 列);
  const 段 = Math.floor(i / 列), 残 = Math.min(列, n - 段 * 列);
  const 席 = (i - 段 * 列) - (残 - 1) / 2;
  const 内 = (段数 - 1 - 段) * 210;                       // 前の列ほど内へ
  const 避 = new Set(["forest", "wood", "village", "deep", "ford", "ogawa", "fukami", "bridge", "marsh", "mountain", "saku"]);
  const 良 = (x, y) => x > 60 && y > 60 && x < W - 60 && y < H - 60 && passable(x, y) && !避.has(terrainAt(x, y))
    && !城の域か(x, y, m) && !敵ら.some((o) => Math.hypot(o.x - x, o.y - y) < 260);
  const 置く = (x, y) => ({ x, y, f: Math.atan2(m.cy - y, m.cx - x) });
  for (const 寄 of [0, 1, -1, 2, -2, 3, -3]) {
    for (let 入 = 0; 入 <= 6; 入++) {
      const d = Math.max(0, 長 - 内 - 入 * 120);
      const x = m.cx + ux * d + vx * (席 * 270 + 寄 * 360), y = m.cy + uy * d + vy * (席 * 270 + 寄 * 360);
      if (良(x, y)) return 置く(x, y);
    }
  }
  const d = Math.max(0, 長 - 内);
  return 置く(clamp(m.cx + ux * d + vx * 席 * 270, 80, W - 80), clamp(m.cy + uy * d + vy * 席 * 270, 80, H - 80));
}

/* 城の前に構える後詰の所（MapScreen startAssault・ai.js 前に構える）。

   遊ぶ側の申し出は「援軍がいる場合で城攻めとなったら、その援軍は城攻めにも参加し、城の外で相手を
   待ち構えるような布陣（城の前面等で布陣して城攻めを防ぐ）」であった。城の下に陣を張っていた
   後詰は、寄せ手の来る側（盤の南）の外の門の前、枡形の先に構え、門へ寄せる寄せ手を迎え撃つ。
   隊が多ければ、南に近い外の門二つに代わる代わる割り振り、同じ門の前では横に並べる。
   川・堀・森・村の上には構えない（そこを避けて外へ、脇へとずらす）。
   向きは城の外（寄せ手の来る方）を向く */
export function 前構えの所(m, i, n) {
  const 外 = m.layers[0];
  const 門ら = 外.gates.filter((g) => !g.出城)
    .map((g) => ({ g, p: gatePos(m, 外, g) }))
    .sort((a, b) => b.p.y - a.p.y)
    .slice(0, Math.min(2, Math.max(1, n)));
  if (!門ら.length) return { x: m.cx, y: Math.min(FIELD.h - 80, m.cy + 600), f: Math.PI / 2 };
  const k = 門ら.length, { g } = 門ら[i % k];
  const 列 = Math.floor(i / k), 列数 = Math.ceil(n / k);
  const 席 = 列 - (列数 - 1) / 2;
  const 尺 = fieldScale();
  const a = axisOf(外, g);
  const 避 = new Set(["forest", "wood", "village", "deep", "ford", "ogawa", "fukami", "bridge", "marsh", "mountain", "saku", "moat", "karabori"]);
  const 良 = (x, y) => x > 60 && y > 60 && x < FIELD.w - 60 && y < FIELD.h - 60 && passable(x, y) && !避.has(terrainAt(x, y));
  const 置く = (x, y) => ({ x, y, f: Math.atan2(y - m.cy, x - m.cx) });
  const 前 = a.half + m.t + (g.masu || 0) + m.t + 150 * 尺;
  /* 実際の土地では、同じ割り付けの所から、水・森・村と、ほかの隊を避けて、いちばん近い所へ */
  if (m.実の地) return m.実の地.前構えの席(m, i, n, (j) => { const h = 門ら[j % k].g, q = Math.floor(j / k) - (列数 - 1) / 2, b = axisOf(外, h); return fromUV(m, b, gateOpenU(h) + q * 170 * 尺, b.half + m.t + (h.masu || 0) + m.t + 150 * 尺); });
  for (let 出 = 0; 出 <= 8; 出++) {
    for (const 寄 of [0, 1, -1, 2, -2]) {
      const p = fromUV(m, a, gateOpenU(g) + (席 * 170 + 寄 * 90) * 尺, 前 + 出 * 60 * 尺);
      if (良(p.x, p.y)) return 置く(p.x, p.y);
    }
  }
  const p = fromUV(m, a, gateOpenU(g) + 席 * 170 * 尺, 前);
  return 置く(clamp(p.x, 80, FIELD.w - 80), clamp(p.y, 80, FIELD.h - 80));
}

/* 寄せ手が構える所（GDD 9.3）。

   これまでは堀の際――門まで九十六歩の所に湧いて出ていた。野戦から移って
   来たのだから、まずは遠くに陣を敷き、そこから城へ寄せるのが順である。
   山城なら坂を登ることになり、足は鈍る。その間、櫓と狭間から矢と鉄砲を浴びる。

   構えるのは、堀の外に残された余地の七割ほど退がった所。盤の縁までは
   下がらない。縁に貼りつくと回り込む道が無くなって隊が重なるためである。
   同じ門を目指す二番手・三番手は、さらに退がって列を成す。 */
export function 寄せ口(m, gt, rank = 0) {
  const o = m.layers[0], a = axisOf(o, gt);
  const 外構 = m.moat.band + o.masu + m.t + 96;
  const 端 = (a.along === "x" ? FIELD.h : FIELD.w) / 2
    - Math.abs(a.along === "x" ? a.oy : a.ox);
  const 余地 = Math.max(0, 端 - (a.half + 外構));
  /* 門の前に並べる。段が深くなったら横へも開く（GDD 9.3）。

     もとは段ごとに七十六歩ずつ下げるだけで、下げ幅は野の余地で頭打ちだった。
     寄せ手が三十隊にもなると、門ごとに七段八段が同じ奥行きへ積み上がり、
     陣の枠が完全に重なる。遊ぶ側の申し出は「城攻めで兵数が多いと変になる」で
     あった（添えられた絵では、同じ所に備が幾重にも重なっていた）。

     三列の格子に組む。横は壁沿いの余地で頭打ちにし、足りなければ詰める。
     一隊の幅はおよそ百八十歩（三千の方陣）なので、それを目安に取る。 */
  const 列 = 3, 段数 = 4;
  const 周 = Math.floor(rank / (列 * 段数));            // 十二隊で一周し、横へずらす
  const r2 = rank % (列 * 段数);
  const 段 = Math.floor(r2 / 列), 列目 = r2 % 列;
  const 壁余地 = Math.max(120, (a.along === "x" ? FIELD.w : FIELD.h) / 2 - 120);
  const 横幅 = Math.min(190, 壁余地 / 2.2);
  /* 奥行きは余地を段で割る。固い歩幅（七十六歩）で下げていたころは、野の余地で
     頭打ちになったあと、何段ぶんもが同じ奥行きへ積み上がって完全に重なった
     （三十隊の城攻めで、構える所の最も近い隔たりが零歩）。
     先手の段（段〇）の位置は動かさない――ここを城へ寄せると、寄せ手が野から
     寄せる筋（tests/yosemichi 一）が死ぬ。後ろへだけ広げる。 */
  const back = 外構 + 余地 * (0.72 + 0.22 * (段 / Math.max(1, 段数 - 1)));
  const 横 = clamp((列目 - (列 - 1) / 2) * 横幅
    + 周 * 横幅 * 0.34 + (段 % 2 ? 横幅 * 0.17 : 0), -壁余地, 壁余地);
  const p = fromUV(m, a, gateOpenU(gt) + 横, a.half + back);
  return { x: p.x, y: p.y, f: Math.atan2(m.cy - p.y, m.cx - p.x), 隔たり: back - a.half * 0 };
}

export const inRect = (dx, dy, hw, hh) => Math.abs(dx) <= hw && Math.abs(dy) <= hh;

// その曲輪の中にいるか。曲輪の寄せを差し引いて測る。
export const inLayer = (m, l, x, y, pad = 0) => (l.形 ? 隔(l.形, x - m.cx, y - m.cy) <= pad
  : inRect(x - m.cx - (l.ox || 0), y - m.cy - (l.oy || 0), l.hw + pad, l.hh + pad));


/* 門は四方にあるので、壁沿いの座標 u と壁からの距離 v で扱う */
/* 門は四方にあるので、壁沿いの座標 u と壁からの距離 v で扱う。
   曲輪ごとに寄せ（ox, oy）があるので、軸にそれを載せて持ち回る。
   こうしておけば、門を扱う側は縄張りの形を知らずに済む。
   折れ線の縄張りの門は、斜めの軸を自分で持つ（kuruwa.js 門の軸を作る。g.軸）。 */
export function axisOf(l, g) {
  if (g.軸) return g.軸;
  const along = (g.face === "S" || g.face === "N") ? "x" : "y";
  return { along, half: along === "x" ? l.hh : l.hw, sgn: (g.face === "S" || g.face === "E") ? 1 : -1,
    ox: l.ox || 0, oy: l.oy || 0 };
}

export const toUV = (a, dx, dy) => {
  if (a.斜) return 軸へ(a, dx, dy);
  const ex = dx - (a.ox || 0), ey = dy - (a.oy || 0);
  return a.along === "x" ? { u: ex, v: ey * a.sgn } : { u: ey, v: ex * a.sgn };
};

export const fromUV = (m, a, u, v) =>
  a.斜 ? { x: m.cx + a.ox + a.ux * u + a.vx * v, y: m.cy + a.oy + a.uy * u + a.vy * v }
    : a.along === "x" ? { x: m.cx + (a.ox || 0) + u, y: m.cy + (a.oy || 0) + a.sgn * v }
      : { x: m.cx + (a.ox || 0) + a.sgn * v, y: m.cy + (a.oy || 0) + u };
/* 門の正面から内へ向かう向き */
export const 門の内向き = (a) => (a.斜 ? Math.atan2(-a.vy, -a.vx) : Math.atan2(a.along === "x" ? -a.sgn : 0, a.along === "x" ? 0 : -a.sgn));

export const gatePos = (m, l, g) => { const a = axisOf(l, g); return fromUV(m, a, g.off, a.half + m.t / 2); };

/* 枡形の正面の塀の切れ目（u の始めと終わり）。切れ目は門の正面から片側へずらしてあり、寄せ手は
   そこで折れて門に向かう。もとは切れ目が枡形の内に門の幅の一割しか重ならず、袖の塀の厚み（五歩）が
   その大半をふさいで、内へ入る隙間は三歩ほどしかなかった。門に取り付いた隊は、枡形の中の門の前へ
   入るまでに八秒ほど詰まって道を引き直し、枡形の塀に押しつけられていた（遊ぶ側の申し出は「城の壁
   などにぶつかってしまいうまく対象の門にたどり着けない」）。切れ目を枡形の内の側へだけ門の幅の
   三割広げる（門の幅七十八歩なら、内へ入る口は二十六歩）。開き口の真ん中（下の gateOpenU。橋と
   土橋と道の向き）は動かさない。当たり（下の masuWall）と、真上の絵（draw.js）と斜めの絵
   （tachimono.js）は、ここから引く */
export const 枡形の口の広げ = 0.3;
export function 枡形の切れ目(g) {
  const gL = g.off - g.w / 2, gR = g.off + g.w / 2;
  return g.open > 0 ? [gR - g.w * (0.1 + 枡形の口の広げ), gR + g.w * 0.9] : [gL - g.w * 0.9, gL + g.w * (0.1 + 枡形の口の広げ)];
}

export function gateOpenU(g) {
  if (g.出城) return g.off;                         // 出城の門に枡形は無い。正面がそのまま開き口
  const gL = g.off - g.w / 2, gR = g.off + g.w / 2;
  const from = g.open > 0 ? gR - g.w * 0.1 : gL - g.w * 0.9;
  return from + g.w / 2;
}

/* 門の控え口（GDD 9.3）。

   門の間口は狭く、取り付けるのは一隊だけである。ところが後続の隊も門へ寄せて
   いたので、堀も橋もお構いなしに前の隊へ重なり、押し合いに弾かれては寄せ直し、
   門前で行きつ戻りつしていた。盤の上では隊が瞬いて動くように見える。

   後続は橋の手前――堀の外に、門に近い者から順に列を作って待つ。
   立ち所は虎口の開き口の正面。取り付いた隊が退けば、次の隊がそのまま前へ出る。 */
export function 門の控え口(m, l, g, 順 = 0) {
  const a = axisOf(l, g);
  if (m.折 && !g.出城) return 折れ線の控え口(m, l, g, Math.max(0, 順));
  // 外周の門には堀が回る。内の門に堀は無い。出城の門の前には出城の空堀がある
  const 堀 = g.出城 ? (l.堀 || 0) + 8 : g.layer === 0 ? (m.moat ? m.moat.band : 0) + 8 : 0;
  /* 取り付いた隊の弓・鉄砲の組は、堀の外の岸に四列ほどで並ぶ（battle/monzeme.js）。順を待つ隊は、その後ろに控える（もとは堀の際から
     五十四歩。並びの奥行きぶん、八十歩下げた） */
  const 並び = 80, v0 = a.half + m.t + g.masu + m.t + 堀 + 54 + 並び;
  順 = Math.max(0, 順);
  /* 内の門の前は、ひとつ外の曲輪の帯である。列を門の正面へ七十歩ずつ伸ばして
     いたので、三番手の控え口は外の塀の向こう（清洲の二の丸裏門なら惣構の塀の外、
     四番手は堀の中）に落ちた。そこを目指す隊は外の塀の内側に貼りつき、門へも
     進めず動かなくなる――遊ぶ側の「見えない壁があって進めない」はこれである。
     帯に収まる段だけ縦に並べ、あふれたぶんは塀沿いに横へ並べる。 */
  if (g.layer > 0) {
    const o = m.layers[g.layer - 1], U = m.unit || { w: 216, d: 88 };
    const 外 = a.along === "x" ? o.hh + a.sgn * ((o.oy || 0) - a.oy) : o.hw + a.sgn * ((o.ox || 0) - a.ox);
    const vmax = Math.max(a.half + m.t + g.masu + m.t + 8, 外 - U.d / 2 - 4);
    const 段数 = Math.max(1, Math.floor((vmax - v0) / 70) + 1);
    /* 帯が浅くて並びの後ろに控える所が無ければ、並びの両脇（弓の列の端から先）に控える */
    const 脇 = vmax < v0;
    const 段 = 順 % 段数, 列 = Math.floor(順 / 段数) + (脇 ? 1 : 0);
    const 幅 = U.w * 0.7;
    const du = 列 ? (列 % 2 ? 1 : -1) * (Math.ceil(列 / 2) * 幅 + (脇 ? 130 + U.w / 2 - 幅 : 0)) : 0;
    const 寄 = a.along === "x" ? (o.ox || 0) - a.ox : (o.oy || 0) - a.oy;
    const 半 = (a.along === "x" ? o.hw : o.hh) - U.w / 2 - 8;
    const u = clamp(gateOpenU(g) + du, 寄 - 半, 寄 + 半);
    return fromUV(m, a, u, Math.min((脇 ? v0 - 並び : v0) + 段 * 70, vmax));
  }
  return fromUV(m, a, gateOpenU(g), v0 + 順 * 70);
}

/* 折れ線の縄張りの控え口。門の口から外へ歩いた道のりで、七十歩ごとに一か所ずつ、門の正面に近く、塀と急な坂から離れた所を選ぶ。
   内の門では、ひとつ外の曲輪の内を先に使い、入りきらなければ、その曲輪の破れた門の外へ下がる。門と格子ごとに一度だけ選ぶ */
const 控えの覚え = new WeakMap(), 門の流れら = new WeakMap();
/* 門の前の口（堀があれば橋の外、無ければ枡形の口の外）から広げた流れ。門と格子ごとに一度だけ作る */
function 門の流れ(m, l, g) {
  const nv = m.nav || buildNav(m), 覚 = 門の流れら.get(g);
  if (覚 && 覚.nv === nv) return 覚.流;
  const 堀 = l.堀 ? l.堀.幅 + 8 : 0, a = axisOf(l, g), 口 = 堀 ? fromUV(m, a, gateOpenU(g), a.half + m.t + g.masu + m.t + 堀 + 10) : 門の口先(m, g, 10), 流 = 流れを作る(m, 口.x, 口.y);
  門の流れら.set(g, { nv, 流 }); return 流;
}
/* その所から門の前の口まで、塀と堀を回って歩く道のり（歩）。格子の外や、着けない所なら null */
export function 門への道のり(m, l, g, x, y) {
  const 流 = 門の流れ(m, l, g), k = 流 ? 流れの升(流.nv, x, y) : -1;
  return k < 0 || 流.距[k] < 0 ? null : 流.距[k] * 流.nv.CS * 0.8;
}
function 折れ線の控え口(m, l, g, 順) {
  const nv = m.nav || buildNav(m), 覚 = 控えの覚え.get(g);
  let 列 = 覚 && 覚.nv === nv ? 覚.列 : null;
  if (!列) {
    const a = axisOf(l, g), 堀 = l.堀 ? l.堀.幅 + 8 : 0, ub = gateOpenU(g), 口v = a.half + m.t + g.masu + m.t + 堀 + 10;
    const 外 = g.layer > 0 ? m.layers[g.layer - 1] : null, { CS, w, 重, 際 } = nv, 流 = 門の流れ(m, l, g);
    列 = [];
    if (流) {
      const 良 = new Array(18).fill(null), 半幅 = 4;
      for (let k = 0; k < 流.距.length; k++) {
        const d = 流.距[k]; if (d < 0) continue;
        const n0 = Math.round((d * CS - 124) / 70); if (n0 < 0 || n0 >= 良.length || Math.abs(d * CS - 124 - n0 * 70) > CS + 半幅) continue;
        const x = nv.x0 + (k % w) * CS + CS / 2, y = nv.y0 + ((k / w) | 0) * CS + CS / 2;
        const uv = toUV(a, x - m.cx, y - m.cy), 内 = 外 ? 隔(外.形, x - m.cx, y - m.cy) : -99;
        const 点 = Math.abs(uv.u - ub) * 0.5 + (重[k] - 1) * 70 + (際[k] ? 90 : 0) + (外 && 内 > -24 ? 60 + Math.min(300, Math.max(0, 内) * 2) : 0) + (uv.v < 口v ? 160 : 0);
        if (!良[n0] || 点 < 良[n0].点) 良[n0] = { x, y, 点 };
      }
      for (const p of 良) if (p) 列.push({ x: p.x, y: p.y });
    }
    if (!列.length) 列.push(fromUV(m, a, ub, 口v + 60));
    控えの覚え.set(g, { nv, 列 });
  }
  const p = 列[Math.min(順, 列.length - 1)], 余 = Math.max(0, 順 - 列.length + 1);
  return 余 ? { x: p.x + (余 % 2 ? 1 : -1) * 34 * Math.ceil(余 / 2), y: p.y + 18 * 余 } : { x: p.x, y: p.y };
}

/* ------------------------------------------------------------ 堀の輪と橋（GDD 9.3）

   遊ぶ人の申し出は「城攻めの堀に落ちまくっているのが気になります。堀に落ちないような移動と
   門の攻めができればしたいです」であった。測ると、寄せ手六千五百の城攻め（清洲）で、兵の一割
   七分ほど（千百人あまり）が水堀の中に立っていた。隊の道は堀を避けて引いてある（下の buildNav
   の重み）が、組（五十人の列）は陣形の席へまっすぐ歩くので、
     ・堀の外を回る隊は、陣の片側が堀に掛かり、
     ・橋を渡る隊は、橋より広い陣の両脇が堀に掛かり、
     ・門に取り付いた隊（代表点は枡形の中）は、陣の後ろの列が堀に掛かった。

   堀は、門ごとの橋（土橋）でしか渡らない。そのために、堀を「輪と橋」の寸法で持つ。
   輪は芯のまわりの四角い帯（内の際〜外の際）、橋は面ごとの横の幅（面に沿う座標 u。S・N の面は
   x、E・W の面は y。芯からの隔たり）。城の堀（水堀・空堀）と、出城の空堀の二つ。地の判じ
   （castleTerrainAt と 出城の地）と同じ寸法を引く。組の歩みは engine.js（堀を踏めるか・下の
   堀の持ち場・堀を回る）を見よ */
export function 堀の輪ら(m) {
  if (m.堀輪) return m.堀輪;
  const 輪 = [], t = m.t;
  const o = m.layers[0], band = m.moat ? m.moat.band : 0;
  if (m.折) {
    /* 折れ線の曲輪ごとの堀（horiwa.js）。橋は、その曲輪の門の前 */
    for (const l of m.layers) if (l.堀) 輪.push({ cx: m.cx, cy: m.cy, 形: l.堀.形, 内: l.堀.内, 幅: l.堀.幅, 種: l.堀.種, 外枠: l.堀.外枠, 帯: 0,
      橋: l.gates.map((g) => { const a = axisOf(l, g), ub = gateOpenU(g), v0 = a.half + t + g.masu + l.堀.内; return { a, u0: ub - g.w * 0.8, u1: ub + g.w * 0.8, v0, v1: v0 + l.堀.幅 }; }) });
  } else if (o && band > 0) {
    const out = o.masu + t + 8;
    輪.push({ cx: m.cx, cy: m.cy, 内w: o.hw + t + out, 内h: o.hh + t + out, 外w: o.hw + t + out + band, 外h: o.hh + t + out + band,
      内口: -3,                                             // 橋の内の口は、堀と枡形のあいだの帯（八歩）の中
      帯: out,                                              // 塀と堀のあいだの帯の幅（五十歩ほど）
      橋: o.gates.map((g) => { const ub = gateOpenU(g) + (g.face === "S" || g.face === "N" ? (o.ox || 0) : (o.oy || 0)); return { face: g.face, u0: ub - g.w * 0.8, u1: ub + g.w * 0.8 }; }) });
  }
  if (m.出城) {
    const 出 = m.出城, 門 = 出.gates[0];
    輪.push({ cx: m.cx + 出.ox, cy: m.cy + 出.oy, 内w: 出.hw + t, 内h: 出.hh + t, 外w: 出.hw + t + 出.堀, 外h: 出.hh + t + 出.堀,
      内口: 3,                                              // 出城の土橋は塀の際まで。内の口は土橋の内の端
      帯: 0,                                                // 出城の空堀は塀の際から（帯が無い）
      橋: [{ face: "S", u0: 門.off - 門.w * 0.8, u1: 門.off + 門.w * 0.8 }, { face: "N", u0: 出.口.off - 出.口.w * 0.8, u1: 出.口.off + 出.口.w * 0.8 }] });
  }
  return (m.堀輪 = 輪);
}
/* 輪の内（0）・帯（1）・外（2）。dx, dy は輪の芯から */
const 輪の側 = (R, dx, dy) => (Math.abs(dx) <= R.内w && Math.abs(dy) <= R.内h ? 0 : Math.abs(dx) <= R.外w && Math.abs(dy) <= R.外h ? 1 : 2);
/* 面の軸。u は面に沿う座標、v は面の外向きの隔たり（芯から） */
const 面のu = (face, dx, dy) => (face === "S" || face === "N" ? dx : dy);
const 面のv = (face, dx, dy) => (face === "S" ? dy : face === "N" ? -dy : face === "E" ? dx : -dx);
const 面から = (R, face, u, v) => (face === "S" ? { x: R.cx + u, y: R.cy + v } : face === "N" ? { x: R.cx + u, y: R.cy - v }
  : face === "E" ? { x: R.cx + v, y: R.cy + u } : { x: R.cx - v, y: R.cy + u });
const 面の内外 = (R, face) => (face === "S" || face === "N" ? [R.内h, R.外h] : [R.内w, R.外w]);
/* 輪の帯のうち、橋でない所（水や空堀の底） */
function 輪の水か(R, dx, dy) {
  if (輪の側(R, dx, dy) !== 1) return false;
  for (const B of R.橋) { const u = 面のu(B.face, dx, dy); if (面のv(B.face, dx, dy) > 0 && u >= B.u0 && u <= B.u1) return false; }
  return true;
}
/* その所が、どれかの堀の帯に掛かるか（橋も含む。engine が地を引く前の早見） */
export function 堀の帯か(m, x, y) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i];
    if (R.形) { const d = 輪の隔(R, x - R.cx, y - R.cy); if (d > 0 && d <= R.幅) return true; } else if (輪の側(R, x - R.cx, y - R.cy) === 1) return true;
  }
  return false;
}
/* 堀に掛かった持ち場（陣形の席）を、橋の幅か岸へ寄せる。寄せるまでもなければ null。

     ・隊（代表点）が堀の外にいれば、堀と、堀の向こう（堀と塀のあいだ）に掛かった席を、隊の側の
       外の岸へ出す（外の際から踏み込んだ深さの四割だけ岸から離す。一線に重ねない）。堀ぎわを
       回る隊は、堀の側の組が岸に沿って詰まる。陣は幅が百四十歩ほどあるので、堀の外を回る
       隊の翼の席は、堀を越えて塀の下まで届く。そこへは橋を渡らねば着けないので、初めは
       その組だけが遠くの橋へ走り、隊は「伸びきった」と見て足を緩めた（搦手へ回る隊が一割遅れた）。
     ・隊が橋の上か、橋の前（橋と横に重なる所。門に取り付いた隊も、門をくぐった隊もここ）にいれば、
       その面の堀に掛かった席を、橋の幅へ絞る（陣の横の並びを、橋の真ん中に合わせて縮める）。
       橋を渡る隊と、門に取り付いた隊の後ろの列は、橋の上に細い列を成す。堀の外に残る列は、
       もとの幅のまま岸で待つ。
     ・隊が塀の下の帯（塀と堀のあいだ）を、橋から離れて行くなら、堀と、堀の向こう（外）に掛かった
       席を、帯の内へ寄せる（外の岸の鏡。初めは、堀に掛かった席をいちばん近い橋へ絞ったので、
       帯を行く隊の組が四百歩先の橋へ走り出した）。
     ・それ以外（城の内にいる隊の、橋から離れた堀の席）は、隊へ寄せて、初めに堀を出た所で止める。
     ・橋の上の席と、堀の内にいる隊の内の席は、そのまま。
   隊の代表点が橋でない堀の上にあるときは、近い際の側にいるものとする。
   半x・半y は陣の横の広がり（席の |x|・|y| のいちばん大きいもの）。絞る割と、橋の前の幅を決める */
export function 堀の持ち場(m, 隊x, 隊y, 半x, 半y, x, y) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i], dx = x - R.cx, dy = y - R.cy;
    if (R.形) {
      const p = 形の持ち場(R, 隊x - R.cx, 隊y - R.cy, 半x, 半y, dx, dy);
      if (p === undefined) continue;
      return p && { x: p.x + R.cx, y: p.y + R.cy };
    }
    const 席側 = 輪の側(R, dx, dy);
    const cdx = 隊x - R.cx, cdy = 隊y - R.cy, 余 = 5;
    let 隊側 = 輪の側(R, cdx, cdy);
    if (隊側 === 1 && 輪の水か(R, cdx, cdy)) {
      const 外まで = Math.min(R.外w - Math.abs(cdx), R.外h - Math.abs(cdy));
      const 内まで = Math.max(Math.abs(cdx) - R.内w, Math.abs(cdy) - R.内h);
      隊側 = 外まで <= 内まで ? 2 : 0;
    }
    /* 隊にいちばん近い橋と、隊がその橋の前（横に重なる所）にいるか */
    let B = null, 近 = Infinity;
    if (隊側 !== 2) {
      for (const b of R.橋) {
        const [内, 外] = 面の内外(R, b.face), p = 面から(R, b.face, (b.u0 + b.u1) / 2, (内 + 外) / 2);
        const d = Math.hypot(p.x - 隊x, p.y - 隊y);
        if (d < 近) { 近 = d; B = b; }
      }
    }
    const 半 = B ? (B.face === "S" || B.face === "N" ? 半x : 半y) || 0 : 0;
    const 寄 = 30 + 半 * 0.5;
    const 橋の前 = !!B && 面のv(B.face, cdx, cdy) > 0 && 面のu(B.face, cdx, cdy) >= B.u0 - 寄 && 面のu(B.face, cdx, cdy) <= B.u1 + 寄;
    /* 塀の下の帯を、橋から離れて行く隊 */
    const 帯の隊 = 隊側 === 0 && R.帯 > 0 && !橋の前 && (Math.abs(cdx) > R.内w - R.帯 || Math.abs(cdy) > R.内h - R.帯);
    if (席側 === 2 && !帯の隊) continue;
    const 水 = 席側 === 1 && 輪の水か(R, dx, dy);
    if (席側 === 1 && !水) return null;                    // 橋の上
    if (隊側 === 2) {
      /* 隊のいる側の外の岸へ。角の外にいる隊は、動かす幅の小さいほうへ */
      let 先 = null, 幅 = Infinity;
      const sx = Math.sign(cdx) || 1, sy = Math.sign(cdy) || 1;
      if (Math.abs(cdy) > R.外h || Math.abs(cdx) <= R.外w) {
        const 深 = R.外h - sy * dy, ny = sy * (R.外h + 余 + Math.max(0, 深) * 0.4);
        if (Math.abs(ny - dy) < 幅) { 幅 = Math.abs(ny - dy); 先 = { x: R.cx + dx, y: R.cy + ny }; }
      }
      if (Math.abs(cdx) > R.外w) {
        const 深 = R.外w - sx * dx, nx = sx * (R.外w + 余 + Math.max(0, 深) * 0.4);
        if (Math.abs(nx - dx) < 幅) { 幅 = Math.abs(nx - dx); 先 = { x: R.cx + nx, y: R.cy + dy }; }
      }
      return 先;
    }
    if (帯の隊) {
      if (席側 === 0) return null;                         // 帯の内・城の内の席はそのまま
      /* 隊のいる面の帯へ。角にいる隊は、動かす幅の小さいほうへ。内の際から踏み出した深さの四割だけ
         際から離す（帯の幅まで） */
      let 先 = null, 幅 = Infinity;
      const sx = Math.sign(cdx) || 1, sy = Math.sign(cdy) || 1, 限 = Math.max(0, R.帯 - 余 * 2 - 4);
      if (Math.abs(cdy) > R.内h - R.帯) {
        const 深 = sy * dy - R.内h, ny = sy * (R.内h - 余 - Math.min(限, Math.max(0, 深) * 0.4));
        if (Math.abs(ny - dy) < 幅) { 幅 = Math.abs(ny - dy); 先 = { x: R.cx + clamp(dx, -(R.内w - 余), R.内w - 余), y: R.cy + ny }; }
      }
      if (Math.abs(cdx) > R.内w - R.帯) {
        const 深 = sx * dx - R.内w, nx = sx * (R.内w - 余 - Math.min(限, Math.max(0, 深) * 0.4));
        if (Math.abs(nx - dx) < 幅) { 幅 = Math.abs(nx - dx); 先 = { x: R.cx + nx, y: R.cy + clamp(dy, -(R.内h - 余), R.内h - 余) }; }
      }
      return 先;
    }
    if (!水) return null;                                  // 堀の内の席（隊も内か橋の上）
    if (B && 橋の前) {
      const [内, 外] = 面の内外(R, B.face), v = 面のv(B.face, dx, dy);
      if (v >= 内 - 0.5 && v <= 外 + 0.5) {
        const 心 = (B.u0 + B.u1) / 2, 幅 = Math.max(4, (B.u1 - B.u0) / 2 - 余);
        const u = 心 + clamp((面のu(B.face, dx, dy) - 面のu(B.face, cdx, cdy)) * Math.min(1, 幅 / Math.max(幅, 半)), -幅, 幅);
        return 面から(R, B.face, u, v);
      }
    }
    /* ほかの堀の席は、隊へ寄せて、初めに堀を出た所で止める */
    const n = Math.max(1, Math.ceil(Math.hypot(cdx - dx, cdy - dy) / 6));
    for (let k = 1; k <= n; k++) {
      const px = dx + (cdx - dx) * k / n, py = dy + (cdy - dy) * k / n;
      if (!輪の水か(R, px, py)) return { x: R.cx + px, y: R.cy + py };
    }
    return { x: 隊x, y: 隊y };
  }
  return null;
}
/* 組の足で（x, y）から（tx, ty）へまっすぐ歩くと堀を跨ぐなら、まず向かう所（橋の口か、輪の角）
   を返す。跨がなければ null。

     ・外から内へ（内から外へ）：行き先にいちばん近く渡れる橋の、手前の口へ。口に着いたら、
       橋の幅の内をまっすぐ向こうの口へ渡る。
     ・外から外へ（城の角を挟んで）：輪の外の角を回る。
   engine は、この先へ歩かせるだけである（堀は踏めないので、岸に沿って滑る） */
export function 堀を回る(m, x, y, tx, ty) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i], qx = x - R.cx, qy = y - R.cy, gx = tx - R.cx, gy = ty - R.cy;
    if (R.形) {
      const p = 形を回る(R, qx, qy, gx, gy);
      if (p === undefined) continue;
      return { x: p.x + R.cx, y: p.y + R.cy };
    }
    const q側 = 輪の側(R, qx, qy), g側 = 輪の側(R, gx, gy);
    if (q側 === 0 && g側 === 0) continue;
    if (Math.min(qx, gx) > R.外w || Math.max(qx, gx) < -R.外w || Math.min(qy, gy) > R.外h || Math.max(qy, gy) < -R.外h) continue;
    const 跨ぐ = (ax, ay, bx, by) => {
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
      for (let k = 1; k <= n; k++) if (輪の水か(R, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return true;
      return false;
    };
    if (!跨ぐ(qx, qy, gx, gy)) continue;
    if (q側 === 2 && g側 === 2) {
      let 先 = null, 安 = Infinity, 近先 = null, 近 = Infinity;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const kx = sx * (R.外w + 8), ky = sy * (R.外h + 8);
        const d0 = Math.hypot(kx - qx, ky - qy), d = d0 + Math.hypot(gx - kx, gy - ky);
        if (d0 < 3) continue;                                // いま居る角
        if (d0 < 近) { 近 = d0; 近先 = { x: R.cx + kx, y: R.cy + ky }; }
        if (d < 安 && !跨ぐ(qx, qy, kx, ky)) { 安 = d; 先 = { x: R.cx + kx, y: R.cy + ky }; }
      }
      return 先 || 近先;
    }
    let 良 = null, 費 = Infinity;
    for (const B of R.橋) {
      const [内, 外] = 面の内外(R, B.face);
      const qu = 面のu(B.face, qx, qy), qv = 面のv(B.face, qx, qy), gu = 面のu(B.face, gx, gy), gv = 面のv(B.face, gx, gy);
      const lo = B.u0 + 7, hi = Math.max(B.u0 + 7, B.u1 - 7), 渡u = clamp(gu, lo, hi);
      const 外口v = 外 + 6, 内口v = 内 + R.内口;
      const 筋 = qv > 0 && qu >= B.u0 + 1 && qu <= B.u1 - 1;           // 橋の幅の内（同じ面の側）
      const 手前v = q側 === 2 ? 外口v : 内口v, 向こうv = g側 === 2 ? 外口v : 内口v;
      const c = (q側 === 1 ? (筋 ? 0 : 1e6) : Math.hypot(qu - 渡u, qv - 手前v)) + Math.hypot(gu - 渡u, gv - 向こうv);
      if (c < 費) { 費 = c; 良 = { B, qu, qv, 渡u, 外口v, 内口v, 筋, lo, hi }; }
    }
    if (!良) continue;
    const { B, qu, qv, 渡u, 外口v, 内口v, 筋, lo, hi } = 良, 真っすぐ = clamp(qu, lo, hi);
    if (q側 === 1) return 面から(R, B.face, 真っすぐ, g側 === 2 ? 外口v : 内口v);
    if (q側 === 2) return 筋 && qv <= 外口v + 8 ? 面から(R, B.face, 真っすぐ, 内口v) : 面から(R, B.face, 渡u, 外口v);
    return 筋 && qv >= 内口v - 8 ? 面から(R, B.face, 真っすぐ, 外口v) : 面から(R, B.face, 渡u, 内口v);
  }
  return null;
}

/* 二点を結ぶ線が、橋でない堀（水や空堀の底）を跨ぐか。六歩ごとに見る */
export function 堀を跨ぐか(m, x0, y0, x1, y1) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i], ax = x0 - R.cx, ay = y0 - R.cy, bx = x1 - R.cx, by = y1 - R.cy;
    if (R.形) { if (形を跨ぐか(R, ax, ay, bx, by)) return true; continue; }
    if (Math.min(ax, bx) > R.外w || Math.max(ax, bx) < -R.外w || Math.min(ay, by) > R.外h || Math.max(ay, by) < -R.外h) continue;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
    for (let k = 0; k <= n; k++) if (輪の水か(R, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return true;
  }
  return false;
}
/* 堀の中の所を、岸へ寄せる（隊の行き先に堀の中を押したとき）。隊が堀の外にいれば外の岸、内にいれば
   内の岸、堀の上なら近いほうの岸。堀の中でなければ null */
export function 堀の岸へ(m, x, y, 隊x, 隊y) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i], dx = x - R.cx, dy = y - R.cy;
    if (R.形) {
      if (!形の水か(R, dx, dy)) continue;
      const p = 形の岸へ(R, dx, dy, 隊x - R.cx, 隊y - R.cy);
      return { x: p.x + R.cx, y: p.y + R.cy };
    }
    if (!輪の水か(R, dx, dy)) continue;
    const 外まで = Math.min(R.外w - Math.abs(dx), R.外h - Math.abs(dy));        // 外の際までの深さ
    const 内まで = Math.max(Math.abs(dx) - R.内w, Math.abs(dy) - R.内h);        // 内の際からの隔たり
    const 隊側 = 輪の側(R, 隊x - R.cx, 隊y - R.cy);
    const 外へ = 隊側 === 2 || (隊側 === 1 && 外まで <= 内まで);
    const sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1, 余 = 8;
    if (外へ) {
      /* 近いほうの外の際を越える */
      return R.外w - Math.abs(dx) <= R.外h - Math.abs(dy) ? { x: R.cx + sx * (R.外w + 余), y } : { x, y: R.cy + sy * (R.外h + 余) };
    }
    /* 内の岸へ。角では両方を内へ入れる */
    return { x: R.cx + sx * Math.min(Math.abs(dx), R.内w - 余), y: R.cy + sy * Math.min(Math.abs(dy), R.内h - 余) };
  }
  return null;
}

/* ---- 堀と兵の絵（絵だけ。盤の組の居場所は動かさない） ----

   上の決まりで、組の代表の点は堀に立たない。けれど一人ずつの兵は組の芯のまわりに散って立つので、岸や橋のきわにいる組では、
   列の後ろや脇の兵が水の上に描かれていた（門の前の帯は、堀と枡形のあいだが八歩しかない。四つの城で量ると、多いときに
   三百から四百六十人）。遊ぶ人の申し出（「城攻めの堀に落ちまくっているのが気になります」）と同じ咎なので、立ち所を岸か橋の上へ
   寄せる。

     堀のきわか   … その所のまわり 幅 の内に、堀の帯が掛かるか（組ごとに一度だけ引く早見）
     堀の兵の所   … 兵の持ち場 (x, y) が堀に掛かるなら、組 (qx, qy) のいる側の岸か橋の上へ寄せた所。そのままなら null。
                    際から越えた深さの 兵の折 だけ岸から離し、残りは岸に沿って脇へ広げる（一列に重ねない）
     堀の兵の道   … 兵が持ち場へまっすぐ歩くと堀を跨ぐなら、先に向かう所（橋の口・輪の角）
     堀から出す   … 押し合いで水へ踏み出した兵を、いちばん近い際へ戻す（三歩まで。深く入った者は、歩いて上がる）
   崩れて堀を越える組（組の芯が堀の中）の兵は寄せない。値は仮 */
const 兵の際 = 1.2, 兵の折 = 0.35, 兵の広げ = 0.5;
export function 堀のきわか(m, x, y, 幅) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i], ax = Math.abs(x - R.cx), ay = Math.abs(y - R.cy);
    if (R.形) { const d = 輪の隔(R, x - R.cx, y - R.cy); if (d > -幅 && d < R.幅 + 幅) return true; continue; }
    if (ax <= R.外w + 幅 && ay <= R.外h + 幅 && (ax >= R.内w - 幅 || ay >= R.内h - 幅)) return true;
  }
  return false;
}
export function 堀の兵の所(m, qx, qy, x, y) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  let r = null;
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i], dx = (r ? r[0] : x) - R.cx, dy = (r ? r[1] : y) - R.cy, ax = Math.abs(dx), ay = Math.abs(dy), cx = qx - R.cx, cy = qy - R.cy;
    if (R.形) { const p = 形の兵の所(R, cx, cy, dx, dy, 兵の際, 兵の折, 兵の広げ); if (p) r = [p[0] + R.cx, p[1] + R.cy]; continue; }
    const 側 = 輪の側(R, cx, cy), 内 = ax <= R.内w - 兵の際 && ay <= R.内h - 兵の際, 外 = ax >= R.外w + 兵の際 || ay >= R.外h + 兵の際;
    if ((内 && 側 !== 2) || (外 && 側 !== 0) || (側 === 1 && 輪の水か(R, cx, cy))) continue;
    /* 橋の幅の内なら、そのまま（橋の口の前も） */
    let B = null, 橋へ = Infinity, 橋u = 0;
    for (const b of R.橋) {
      if (面のv(b.face, dx, dy) <= 0) continue;
      const u = 面のu(b.face, dx, dy), 越 = Math.max(b.u0 + 兵の際 - u, u - (b.u1 - 兵の際));
      if (越 <= 0) { B = null; 橋へ = -1; break; }
      if (越 < 橋へ) { 橋へ = 越; B = b; 橋u = u; }
    }
    if (橋へ < 0) continue;
    /* 内の岸・外の岸・橋のうち、動かす幅のいちばん小さい所へ */
    const 越x = Math.max(0, ax - (R.内w - 兵の際)), 越y = Math.max(0, ay - (R.内h - 兵の際)), 内へ = 側 === 2 ? Infinity : Math.hypot(越x, 越y);
    let 外へ = Infinity, 縦 = false;
    if (側 !== 0) {
      const sx = 側 === 2 ? Math.sign(cx) || 1 : Math.sign(dx) || 1, sy = 側 === 2 ? Math.sign(cy) || 1 : Math.sign(dy) || 1;
      const 横幅 = 側 === 2 && Math.abs(cx) <= R.外w ? Infinity : R.外w + 兵の際 - sx * dx, 縦幅 = 側 === 2 && Math.abs(cy) <= R.外h ? Infinity : R.外h + 兵の際 - sy * dy;
      縦 = 縦幅 <= 横幅; 外へ = Math.min(横幅, 縦幅);
      if (外へ <= 内へ && 外へ <= 橋へ) {
        const 離 = 兵の際 + 兵の折 * Math.min(14, 外へ), 広 = 兵の広げ * Math.min(20, 外へ);
        r = 縦 ? [R.cx + dx + 広 * clamp((dx - cx) / 6, -1, 1), R.cy + sy * (R.外h + 離)] : [R.cx + sx * (R.外w + 離), R.cy + dy + 広 * clamp((dy - cy) / 6, -1, 1)];
        continue;
      }
    }
    if (B && 橋へ < 内へ) {
      const 中 = (B.u1 - B.u0) / 2, 離 = Math.min(中, 兵の際 + 兵の折 * Math.min(14, 橋へ)), v = 面のv(B.face, dx, dy);
      const p = 面から(R, B.face, 橋u < B.u0 + 中 ? B.u0 + 離 : B.u1 - 離, v + 兵の広げ * Math.min(20, 橋へ) * clamp((v - 面のv(B.face, cx, cy)) / 6, -1, 1));
      r = [p.x, p.y]; continue;
    }
    if (内へ === Infinity) continue;
    let nx = dx, ny = dy;
    if (越x > 0) { nx = (Math.sign(dx) || 1) * (R.内w - 兵の際 - 兵の折 * Math.min(14, 越x)); ny += 兵の広げ * Math.min(20, 越x) * clamp((dy - cy) / 6, -1, 1); }
    if (越y > 0) { ny = (Math.sign(dy) || 1) * (R.内h - 兵の際 - 兵の折 * Math.min(14, 越y)); if (!(越x > 0)) nx += 兵の広げ * Math.min(20, 越y) * clamp((dx - cx) / 6, -1, 1); }
    r = [R.cx + clamp(nx, -(R.内w - 兵の際), R.内w - 兵の際), R.cy + clamp(ny, -(R.内h - 兵の際), R.内h - 兵の際)];
  }
  return r;
}
export function 堀の兵の道(m, x, y, tx, ty) {
  if (!堀を跨ぐか(m, x, y, tx, ty)) return null;
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) if ((輪[i].形 ? 形の水か : 輪の水か)(輪[i], x - 輪[i].cx, y - 輪[i].cy)) return null;   // すでに水の中なら、まっすぐ上がる
  return 堀を回る(m, x, y, tx, ty);
}
export function 堀から出す(m, x, y, 幅 = 3) {
  const 輪 = m.堀輪 || 堀の輪ら(m);
  for (let i = 0; i < 輪.length; i++) {
    const R = 輪[i], dx = x - R.cx, dy = y - R.cy;
    if (R.形) {
      if (!形の水か(R, dx, dy)) continue;
      const p = 形から出す(R, dx, dy, 幅);
      return p && [p[0] + R.cx, p[1] + R.cy];
    }
    if (!輪の水か(R, dx, dy)) continue;
    const 余 = 0.8, sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1, 越x = Math.max(0, sx * dx - R.内w), 越y = Math.max(0, sy * dy - R.内h);
    let 良 = Math.hypot(越x, 越y), 先 = [R.cx + (越x > 0 ? sx * (R.内w - 余) : dx), R.cy + (越y > 0 ? sy * (R.内h - 余) : dy)];
    if (R.外w - sx * dx < 良) { 良 = R.外w - sx * dx; 先 = [R.cx + sx * (R.外w + 余), y]; }
    if (R.外h - sy * dy < 良) { 良 = R.外h - sy * dy; 先 = [x, R.cy + sy * (R.外h + 余)]; }
    for (const b of R.橋) {
      const v = 面のv(b.face, dx, dy), u = 面のu(b.face, dx, dy), 越 = Math.max(b.u0 - u, u - b.u1);
      if (v > 0 && 越 < 良) { 良 = 越; const p = 面から(R, b.face, u < b.u0 ? b.u0 + 余 : b.u1 - 余, v); 先 = [p.x, p.y]; }
    }
    return 良 <= 幅 ? 先 : null;
  }
  return null;
}

/* 二点のあいだに塀や閉じた門が無いか。五歩ごとに見る。 */
export function 見通せる(x0, y0, x1, y1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5));
  for (let k = 1; k <= n; k++) {
    if (!passable(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)) return false;
  }
  return true;
}

/* 外の組（x0, y0）から見て、内の組（x1, y1）が、塀と閉じた門の向こうの曲輪にいるか。engine.js は、組どうしの線の途中を二か所だけ
   見て塀を確かめていた。塀は厚みが十歩しかないので、たいていすり抜ける。門の外の弓・鉄砲の組は、塀の向こうの守り手を、野と同じ
   当たりで射ていた（観音寺城で二百六十秒のあいだに千射ほど）。どの曲輪の内にいるかで判じ、門の破れた曲輪だけ、線の上に塀が
   掛かるかを見る。門ごしに射かけるのは、門に取り付いた隊の弓の組の、門ごしの矢だけ（battle/monzeme.js） */
export function 塀の向こうか(m, x0, y0, x1, y1) {
  for (const l of m.layers) {
    if (!inLayer(m, l, x1, y1, m.t)) return false;              // 曲輪は入れ子なので、ここに入っていなければ、奥の曲輪にもいない
    if (inLayer(m, l, x0, y0, 0)) continue;
    return l.gates.some((g) => g.broken) ? !見通せる(x0, y0, x1, y1) : true;
  }
  return false;
}

export function masuWall(m, l, g, dx, dy) {
  if (g.broken) return false;                        // 門が破れれば虎口も崩れる
  const a = axisOf(l, g), { u, v } = toUV(a, dx, dy), t = m.t;
  const v0 = a.half + t, v1 = v0 + g.masu;
  if (v < v0 - 1 || v > v1 + t) return false;
  const gL = g.off - g.w / 2, gR = g.off + g.w / 2;
  if (v <= v1) return Math.abs(u - gL) <= t / 2 || Math.abs(u - gR) <= t / 2;
  const [c0, c1] = 枡形の切れ目(g);
  return u > gL - g.w && u < gR + g.w && !(u > c0 && u < c1);
}


export function castleTerrainAt(x, y) {
  const m = MAP, t = m.t;
  const dx = x - m.cx, dy = y - m.cy;
  if (m.付城) { const 付 = 付城の地(m, x, y); if (付) return 付; }   // 付城は城山の外にある
  /* 広い盤では、城山の外は野の地で判ずる（null を返せば field.js が野を引く） */
  if (m.域 && !城の域か(x, y, m)) return null;
  if (m.折) return 折れ線の地(m, x, y, dx, dy);
  for (const l of m.layers) for (const g of l.gates) if (masuWall(m, l, g, dx, dy)) return "wall";
  // 施設は壁より先に判定する。崩れた施設はもう塞がない。
  for (const f of m.fac) {
    if (f.hp > 0 && Math.hypot(x - f.x, y - f.y) < f.r * 1.5) return "tower";
  }
  if (m.出城) { const 出 = 出城の地(m, dx, dy); if (出) return 出; }
  for (const l of m.layers) {
    const lx = dx - l.ox, ly = dy - l.oy;
    if (inRect(lx, ly, l.hw + t, l.hh + t) && !inRect(lx, ly, l.hw, l.hh)) {
      for (const g of l.gates) {
        const a = axisOf(l, g), { u, v } = toUV(a, dx, dy);
        if (v > a.half - 1 && Math.abs(u - g.off) <= g.w / 2 + (g.broken ? 10 : 0)) {
          return g.broken ? "gateopen" : "gate";
        }
      }
      return "wall";
    }
  }
  const o = m.layers[0], band = m.moat.band, out = o.masu + t + 8;
  if (!inRect(dx, dy, o.hw + t + out, o.hh + t + out)
      && inRect(dx, dy, o.hw + t + out + band, o.hh + t + out + band)) {
    for (const g of o.gates) {
      const a = axisOf(o, g), { u, v } = toUV(a, dx, dy);
      if (v > 0 && Math.abs(u - gateOpenU(g)) <= g.w * 0.8) return "bridge";
    }
    return m.moat.空堀 ? "karabori" : "moat";
  }
  /* 山城の坂（GDD 9.3）。
     堀の外は峰の斜面である。寄せ手は駆け上がることになるので足が鈍い。
     平城には坂がない。城下がそのまま城門の前まで続く。 */
  if (m.坂 > 0) {
    const b2 = o.hw + t + out + band;
    if (!inRect(dx, dy, b2, o.hh + t + out + band)) {
      if (m.実の地 && m.実の地.場.流れか(x, y)) return null;      // 城山の円の内を流れる川は、川のまま（野の地）
      return m.坂 >= 1 ? "sakamichi" : "surface";
    }
  }
  const inner = m.layers[m.layers.length - 1];
  if (inRect(dx - inner.ox, dy - inner.oy, inner.hw, inner.hh)) return "honmaru";
  for (const l of m.layers) if (inRect(dx - l.ox, dy - l.oy, l.hw, l.hh)) return "kuruwa";
  return m.域 ? null : "plain";                       // 広い盤の平城の城下は野の地（道も通る）
}

/* 折れ線の縄張りの地。堀の外は、実際の土地の野の地（登り道・森・急な斜面）のまま（null を返す） */
function 折れ線の地(m, x, y, dx, dy) {
  const t = m.t, 輪 = m.堀輪 || 堀の輪ら(m);
  if (m.出城) { const 出 = 出城の地(m, dx, dy); if (出) return 出; }
  if (隔(m.layers[0].形, dx, dy) > m.折.限) return null;      // 外の堀より外
  for (const l of m.layers) for (const g of l.gates) if (masuWall(m, l, g, dx, dy)) return "wall";
  for (const f of m.fac) if (f.hp > 0 && Math.hypot(x - f.x, y - f.y) < f.r * 1.5) return "tower";
  let 奥 = -1;                                              // いちばん奥の、内にいる層
  for (const l of m.layers) {
    const d = 隔(l.形, dx, dy);
    if (d <= 0) { 奥 = l.i; continue; }
    if (d <= t) {
      for (const g of l.gates) {
        const { u, v } = 軸へ(g.軸, dx, dy);
        if (v > g.軸.half - 1 && v < g.軸.half + t + 3 && Math.abs(u - g.off) <= g.w / 2 + (g.broken ? 10 : 0)) return g.broken ? "gateopen" : "gate";
      }
      return "wall";
    }
    break;                                                  // 曲輪は入れ子なので、ここに入っていなければ、奥の曲輪にもいない
  }
  for (const R of 輪) if (R.形) { const d = 輪の隔(R, dx, dy); if (d > 0 && d <= R.幅) return 橋の上(R, dx, dy) ? "bridge" : R.種; }
  return 奥 < 0 ? null : 奥 === m.layers.length - 1 ? "honmaru" : "kuruwa";
}

// 攻城の道具。槍組の一部を割いて担がせる。効くのは門を破る速さと、矢倉からの被害だけ。
export const SIEGE_KIT = {
  なし:   { gate: 1.0, guard: 1.0, note: "手勢のみ。" },
  破城槌: { gate: 3.0, guard: 1.0, note: "門の破壊が三倍。槍組の一部を割く。" },
  竹束:   { gate: 1.0, guard: 0.4, note: "城内からの射撃を四割に抑える。" },
  井楼:   { gate: 1.1, guard: 0.8, shoot: 1.7, note: "塀ごしに射かけられ、櫓を崩しやすい。" },
};

/* ------------------------------------------- 城内の最短経路（A*）
   壁と堀を避けて実際に通れる道を探す。回り込みの当て推量では、
   曲輪の中で壁をつたうだけになってしまう。 */
/* 塀ぎわの重み。塀に接する升目に二、その隣に一、三升目に〇.三を足す。堀と塀のあいだの帯（五十歩
   ほど）は二升余りなので、帯を回るより、堀の外を回って橋を渡るほうが軽くなる */
export const 塀ぎわの重み = [0, 2, 1, 0.3];
/* 堀（水堀・空堀）の升目の重み。組は堀を踏めない（engine.js 堀を踏めるか）ので、隊の道が堀を突っ切ると、
   旗印だけが堀を越えて、組は遠くの橋へ回ることになる。もとの重み（一を足の速さで割る。水堀で三.六、
   空堀で二.四）では、橋まで百三十歩（空堀なら七十歩）より遠回りになると、道は堀を突っ切った。
   八十なら、堀の幅（五十歩ほど）を渡るのが四千歩ぶんで、城をひと回りするより重い。値は仮。
   塞ぎ切らないのは、枡形の前の帯（八歩）のように、升目では堀としか見えない細い所を通すため */
export const 堀の道の重み = 80;
/* その所の坂の緩さ（一 … 平ら）。四方へ歩むときの坂の足の、いちばん遅いもの */
const 緩さ = (x, y) => Math.min(坂の足(x, y, 1, 0, 30), 坂の足(x, y, -1, 0, 30), 坂の足(x, y, 0, 1, 30), 坂の足(x, y, 0, -1, 30));
export function buildNav(m) {
  /* 格子は二十二歩四方。ところが城壁は十歩しかない。
     升目の真ん中だけを見ていたので、壁は升目と升目のあいだをすり抜け、
     格子の上では城が壁を持たなかった。道を探せば壁を突っ切る道が見つかり、
     隊は行けもしない地点を目指して壁に貼りついていた。

     升目そのものを厳しく見ると（升目に少しでも壁が掛かれば通れぬ、とすると）、
     堀と塀のあいだの帯（五十歩ほど）が丸ごと塞がってしまい、城の周りを
     回ることさえできなくなる。塞ぐべきは升目ではなく、升目と升目の継ぎ目である。

     そこで、隣り合う升目を結ぶ線の上に五歩ごとの目を打ち、そこに壁があれば
     その継ぎ目だけを断つ。升目は真ん中で判ずるまま、壁は越えられなくなる。 */
  const CS = 22, 刻 = 5;
  /* 広い盤では、格子は城山の周りだけに張る（城山の外は野の道さがし route.js に任せる）。
     盤じゅうに二十二歩の格子を張ると二十万升になり、門が破れるたびの張り直しで止まる */
  const 枠 = m.域
    ? { x0: Math.max(0, Math.floor((m.域.x - m.域.r - CS * 2) / CS) * CS), y0: Math.max(0, Math.floor((m.域.y - m.域.r - CS * 2) / CS) * CS),
        x1: Math.min(FIELD.w, m.域.x + m.域.r + CS * 2), y1: Math.min(FIELD.h, m.域.y + m.域.r + CS * 2) }
    : { x0: 0, y0: 0, x1: FIELD.w, y1: FIELD.h };
  const X0 = 枠.x0, Y0 = 枠.y0;
  const w = Math.ceil((枠.x1 - X0) / CS), h = Math.ceil((枠.y1 - Y0) / CS);
  const ok = new Uint8Array(w * h);
  /* 升目の重み（門を名指しした隊の道。遊ぶ側の申し出は「〇〇の門へのコマンドで指示をしたり、
     門を選んで攻撃させたりする場合、城の壁などにぶつかってしまいうまく対象の門にたどり着けない」
     であった）。もとはどの升目も一歩一つの重さで、道は最短を取った。測ると、南から北の搦手門へ
     向かう隊は、城の角で水堀を突っ切り（足は〇.二八倍）、堀と塀のあいだの細い帯を回って、
     途中の門の枡形に挟まり、塀ぎわを一分余り這っていた。足の遅い地は遅さに見合うだけ重く
     （一を足の速さで割る）、塀ぎわの升目は窮屈なので重くする（上の 塀ぎわの重み）。道は堀の外を
     回り、目当ての門の橋を渡って入るようになる */
  const 重 = new Float32Array(w * h), 堀升 = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const t = terrainAt(X0 + i * CS + CS / 2, Y0 + j * CS + CS / 2);
      if (BLOCKED[t]) continue;
      ok[j * w + i] = 1;
      if (t === "moat" || t === "karabori" || (m.実の地 && t === "deep")) 堀升[j * w + i] = 1;   // 実際の土地の盤の淵は、海と湖と大河。渡らない
      重[j * w + i] = 1 / clamp(野の足(t), 0.25, 1);
      if (m.折) 重[j * w + i] /= clamp(緩さ(X0 + i * CS + CS / 2, Y0 + j * CS + CS / 2), 0.2, 1);   // 実際の山の斜面は、急なほど重くする（尾根と登り道を通る）
    }
  }
  // 継ぎ目。eR は右隣へ、eD は下隣へ渡れるか
  const 渡れる = (x0, y0, x1, y1) => {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 刻));
    for (let k = 1; k < n; k++) {
      if (!passable(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)) return 0;
    }
    return 1;
  };
  const eR = new Uint8Array(w * h), eD = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (!ok[k]) continue;
      const x = X0 + i * CS + CS / 2, y = Y0 + j * CS + CS / 2;
      if (i + 1 < w && ok[k + 1]) eR[k] = 渡れる(x, y, x + CS, y);
      if (j + 1 < h && ok[k + w]) eD[k] = 渡れる(x, y, x, y + CS);
    }
  }
  /* 塀ぎわ（塀の升目に接する升目、あるいは継ぎ目が塀で断たれた升目）から何升目か。三升目まで数え、
     近いほど重くする。隊は四、五十歩の幅で進むので、芯の道が塀から二升（四十四歩）より近いと、
     塀の側の組が塀に当たる。曲輪の中のように広ければ道は塀から離れ、枡形や門の内のように狭ければ
     重くても通る（ほかに道が無いので） */
  const 際 = new Uint8Array(w * h);
  const 列 = [];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (!ok[k]) continue;
      let 接 = false;
      for (let dj = -1; dj <= 1 && !接; dj++) for (let di = -1; di <= 1; di++) {
        const ni = i + di, nj = j + dj;
        if ((di || dj) && ni >= 0 && nj >= 0 && ni < w && nj < h && !ok[nj * w + ni]) { 接 = true; break; }
      }
      if (!接) 接 = (i + 1 < w && ok[k + 1] && !eR[k]) || (i > 0 && ok[k - 1] && !eR[k - 1])
        || (j + 1 < h && ok[k + w] && !eD[k]) || (j > 0 && ok[k - w] && !eD[k - w]);
      if (接) { 際[k] = 1; 列.push(k); }
    }
  }
  for (let q = 0; q < 列.length; q++) {
    const k = 列[q];
    if (際[k] >= 3) continue;
    const i = k % w, j = (k / w) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nk = nj * w + ni;
      if (!ok[nk] || 際[nk]) continue;
      際[nk] = 際[k] + 1; 列.push(nk);
    }
  }
  /* 足の遅い地の際も重くする。隊は二、三升の幅で進むので、道の芯が坂や空堀の際を通れば、片側の組が
     遅い地を踏んで隊ごと遅れる（稲葉山城では、搦手門への道が空堀の際を回り、直す前より七十秒遅れた）。
     升目の重みを、上下左右の升目の重みのうち重いほうに揃える */
  const 地の重 = 重.slice();
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (!ok[k]) continue;
      if (i + 1 < w && ok[k + 1] && 地の重[k + 1] > 重[k]) 重[k] = 地の重[k + 1];
      if (i > 0 && ok[k - 1] && 地の重[k - 1] > 重[k]) 重[k] = 地の重[k - 1];
      if (j + 1 < h && ok[k + w] && 地の重[k + w] > 重[k]) 重[k] = 地の重[k + w];
      if (j > 0 && ok[k - w] && 地の重[k - w] > 重[k]) 重[k] = 地の重[k - w];
    }
  }
  /* 堀の升目そのものは、渡らぬものとして重くする（際の升目は、上で揃えたもとの重みのまま） */
  for (let k = 0; k < w * h; k++) if (堀升[k] && 重[k] < 堀の道の重み) 重[k] = 堀の道の重み;
  for (let k = 0; k < w * h; k++) if (際[k]) 重[k] += 塀ぎわの重み[際[k]];
  /* 折れ線の縄張りの堀は斜めにも走り、尾根の堀切は升目より細い（十八から二十四歩）。升目の真ん中だけを見ていると、
     斜めの一歩が堀をすり抜けるので、堀に掛かる継ぎ目（右・下・右下・左下）にも印を付け、渡る重みを足す */
  const 輪ら = m.折 ? (m.堀輪 || 堀の輪ら(m)).filter((R) => R.形) : [], 堀継 = 輪ら.length ? new Uint8Array(w * h) : null;
  if (堀継) for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) {
    const k = j * w + i, x = X0 + i * CS + CS / 2, y = Y0 + j * CS + CS / 2;
    if (!輪ら.some((R) => Math.abs(輪の隔(R, x + CS / 2 - m.cx, y + CS / 2 - m.cy) - R.幅 / 2) < R.幅 / 2 + CS * 1.5)) continue;
    const 掛かる = (x0, y0, x1, y1) => { for (let q = 1; q < 6; q++) { const t = terrainAt(x0 + (x1 - x0) * q / 6, y0 + (y1 - y0) * q / 6); if (t === "moat" || t === "karabori") return true; } return false; };
    堀継[k] = (掛かる(x, y, x + CS, y) ? 1 : 0) | (掛かる(x, y, x, y + CS) ? 2 : 0) | (掛かる(x, y, x + CS, y + CS) ? 4 : 0) | (掛かる(x + CS, y, x, y + CS) ? 8 : 0);
  }
  m.nav = { CS, w, h, ok, eR, eD, 重, 際, 堀継, x0: X0, y0: Y0, 折: !!m.折 };
  return m.nav;
}

/* 格子の内か（広い盤では、城山の内で、かつ格子の張ってある所） */
const 格子の内 = (m, nv, x, y) => !m.域 || (x >= nv.x0 && y >= nv.y0 && x < nv.x0 + nv.w * nv.CS
  && y < nv.y0 + nv.h * nv.CS && 城の域か(x, y, m));

/* 跨がずに回り込みたい地（堀・空堀・川）。継ぎ目と、道の頭を詰めるときに見る */
const 跨がぬ地 = { moat: 1, karabori: 1, deep: 1, ford: 1, ogawa: 1, fukami: 1 };

/* 城山の縁の継ぎ目。城山の外から内へ（内から外へ）向かう道は、ここで野の道と城の道を
   継ぐ。城の中ほどから、外の所の方角へ、城山の半径の九割の所。先 … 城の内の側の端（向かう所か、出てきた所） */
function 継ぎ目(m, x, y, 先) {
  const a = Math.atan2(y - m.域.y, x - m.域.x);
  const 点 = (f, 角 = a) => ({ x: m.域.x + Math.cos(角) * m.域.r * f, y: m.域.y + Math.sin(角) * m.域.r * f });
  /* 九割の所が、堀や空堀の中、あるいは塀ぎわ（堀と塀のあいだの帯）に落ちたなら、同じ向きのまま外へ
     ずらして、開けた所で継ぐ。城の大きい小谷城では、南東から寄せる隊の継ぎ目が塀の角のすぐ外に落ち、
     隊は野の道の終わりにその角へ入り込んで、塀ぎわで詰まっていた */
  const nv = m.nav || buildNav(m);
  const 開けた = (p) => {
    if (!格子の内(m, nv, p.x, p.y)) return false;
    const i = Math.floor((p.x - nv.x0) / nv.CS), j = Math.floor((p.y - nv.y0) / nv.CS);
    if (i < 0 || j < 0 || i >= nv.w || j >= nv.h) return false;
    const k = j * nv.w + i;
    if (!nv.ok[k] || (nv.際 && nv.際[k]) || 跨がぬ地[terrainAt(p.x, p.y)]) return false;
    // 堀の内の帯は開けた所に数えない（堀を越えてしか継げない）
    if (m.折) return 外の堀から(m, p.x, p.y) > 0;
    return !m.堀外 || Math.abs(p.x - m.域.x) > m.堀外.hw || Math.abs(p.y - m.域.y) > m.堀外.hh;
  };
  const 探す = (角) => { for (let f = 0.9; f < 0.995; f += 0.01) { const p = 点(f, 角); if (開けた(p)) return p; } return null; };
  const 直 = 探す(a);
  /* 折れ線の縄張りは、実際の斜面の上にある。まっすぐ入る所が急なら、門の道が城山の縁を横切る所（折.口ら）へ回る */
  if (m.折 && m.折.口ら && m.折.口ら.length) {
    const 費 = (p) => Math.hypot(p.x - x, p.y - y) + (先 ? Math.hypot(p.x - 先.x, p.y - 先.y) : 0) + (1 - 緩さ(p.x, p.y)) * 1500;
    return [...(直 ? [直] : []), ...m.折.口ら.map(([dx, dy]) => ({ x: m.cx + dx, y: m.cy + dy }))].sort((p, q) => 費(p) - 費(q))[0];
  }
  if (直) return 直;
  /* 平城の堀の四隅は城山の円からはみ出すので、その向きには開けた所が無い。左右へ少しずつ向きを振って、
     先に近いほうの辺の前で継ぐ */
  for (let k = 1; k <= 16; k++) {
    const 列 = [探す(a + k * 0.07), 探す(a - k * 0.07)].filter(Boolean);
    if (!列.length) continue;
    if (列.length < 2 || !先) return 列[0];
    const 遠 = (p) => Math.hypot(p.x - x, p.y - y) + Math.hypot(p.x - 先.x, p.y - 先.y);
    return 遠(列[0]) <= 遠(列[1]) ? 列[0] : 列[1];
  }
  return 点(0.9);
}
/* 野の道（route.js）。行き着けなければ真っすぐ */
const 野を行く = (x0, y0, x1, y1) => 野の道(x0, y0, x1, y1) || [{ x: x1, y: y1, r: 40 }];

/* 城山の外にかかる道。外→内は「野の道で継ぎ目まで、そこから城の道」、内→外はその逆、
   外→外は野の道だけ（城山を越える道は、塀と堀を高くつけてあるので回り込む） */
function 継いだ道(m, x0, y0, x1, y1) {
  const nv = m.nav || buildNav(m);
  const 始内 = 格子の内(m, nv, x0, y0), 終内 = 格子の内(m, nv, x1, y1);
  if (!始内 && !終内) return 野を行く(x0, y0, x1, y1);
  if (!始内) {
    const e = 継ぎ目(m, x0, y0, { x: x1, y: y1 });
    const 内 = navPath(m, e.x, e.y, x1, y1);
    return [...野を行く(x0, y0, e.x, e.y).map((p, i, a) => (i === a.length - 1 ? { ...p, r: 60 } : p)), ...(内 || [{ x: x1, y: y1, r: 26 }])];
  }
  const e = 継ぎ目(m, x1, y1, { x: x0, y: y0 });
  const 内 = navPath(m, x0, y0, e.x, e.y);
  return [...(内 || [{ x: e.x, y: e.y, r: 40 }]), ...野を行く(e.x, e.y, x1, y1)];
}

/* 二分の山（道さがしの開いた升目）。値の小さいものから取り出す */
class 二分の山 {
  constructor() { this.k = []; this.f = []; }
  get 数() { return this.k.length; }
  積む(k, f) {
    const K = this.k, F = this.f;
    let i = K.length; K.push(k); F.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (F[p] <= f) break;
      K[i] = K[p]; F[i] = F[p]; i = p;
    }
    K[i] = k; F[i] = f;
  }
  取る() {
    const K = this.k, F = this.f, top = K[0];
    const k = K.pop(), f = F.pop();
    if (K.length) {
      let i = 0;
      const n = K.length;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i, mf = f;
        if (l < n && F[l] < mf) { m = l; mf = F[l]; }
        if (r < n && F[r] < mf) { m = r; mf = F[r]; }
        if (m === i) break;
        K[i] = K[m]; F[i] = F[m]; i = m;
      }
      K[i] = k; F[i] = f;
    }
    return top;
  }
}

export function navPath(m, x0, y0, x1, y1) {
  const nv = m.nav || buildNav(m);
  if (m.域 && (!格子の内(m, nv, x0, y0) || !格子の内(m, nv, x1, y1))) return 継いだ道(m, x0, y0, x1, y1);
  const { CS, w, h, ok, eR, eD, 重 } = nv;
  const X0 = nv.x0 || 0, Y0 = nv.y0 || 0;
  // 升目から升目へ渡れるか。壁を跨ぐ継ぎ目は断たれている。
  const 継 = (i, j, di, dj) => {
    if (di > 0 && !eR[j * w + i]) return false;
    if (di < 0 && !eR[j * w + i - 1]) return false;
    if (dj > 0 && !eD[j * w + i]) return false;
    if (dj < 0 && !eD[(j - 1) * w + i]) return false;
    return true;
  };
  const ix = (x) => clamp(Math.floor((x - X0) / CS), 0, w - 1);
  const iy = (y) => clamp(Math.floor((y - Y0) / CS), 0, h - 1);
  /* 壁の中なら最寄りの通れる格子へ。

     最寄りは、元の所から塀を挟まずに見える格子のうちで選ぶ。塀の脇に立つ隊は、
     升目の中ほどが塀に掛かることがある。見通しを問わずに輪の順で拾うと、塀の
     向こうの升目から道が始まり、隊は塀の外から内の地点へ向かって塀に当たり、
     横へ滑った。委任した隊は道を毎秒引き直すので、そのたびにまた塀の向こうから
     始まり、観音寺城では外郭の塀の外を西へ這い続けた。見える格子が無いときだけ、
     これまでどおり輪の順で拾う。

     己のいる升目が通れる所でも、中ほどが塀の向こうなら使わない（折れ線の縄張りだけ。塀に接する升目だけを見る）。斜めの塀のすぐ外に
     立つ隊の升目の中ほどが、塀の内に入ることがある。道がそこから始まると、隊は塀へ向かったまま一歩も出られず、八秒ごとに引き直しても
     同じ道になった。葛尾城では、本丸の門の番に当たった隊がこうなり、あとの十隊が三百秒近く順番を待ったまま、残り六十二人の城を落とせずに終わった */
  const near = (i0, j0, x, y) => {
    const k0 = j0 * w + i0;
    if (ok[k0] && (!nv.折 || nv.際[k0] !== 1 || 見通せる(x, y, X0 + i0 * CS + CS / 2, Y0 + j0 * CS + CS / 2))) return k0;
    let 見え = -1, 見え隔 = Infinity, 輪の先 = -1;
    for (let r = 1; r <= 6; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = i0 + di, j = j0 + dj;
        if (i < 0 || j < 0 || i >= w || j >= h) continue;
        if (!ok[j * w + i]) continue;
        if (輪の先 < 0) 輪の先 = j * w + i;
        const cx = X0 + i * CS + CS / 2, cy = Y0 + j * CS + CS / 2, d = Math.hypot(cx - x, cy - y);
        if (d < 見え隔 && 見通せる(x, y, cx, cy)) { 見え隔 = d; 見え = j * w + i; }
      }
      if (見え >= 0) return 見え;
    }
    return ok[k0] ? k0 : 輪の先;
  };
  const S = near(ix(x0), iy(y0), x0, y0), T = near(ix(x1), iy(y1), x1, y1);
  if (S < 0 || T < 0) return null;
  if (S === T) return [{ x: x1, y: y1, r: 24 }];
  const N = w * h;
  const g = new Float32Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const seen = new Uint8Array(N);
  const tx = T % w, ty = (T / w) | 0;
  const hOf = (k) => { const i = k % w, j = (k / w) | 0; const dx = Math.abs(i - tx), dy = Math.abs(j - ty);
    return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy); };
  /* 開いた升目は二分の山に積む（重みを入れると探す升目が増えるので、並べ直しを一手ごとに
     走らせていたもとのやり方では遅い） */
  const 山 = new 二分の山();
  山.積む(S, hOf(S));
  g[S] = 0;
  let found = false, guard = 0;
  while (山.数 && guard++ < 60000) {
    const cur = 山.取る();
    if (cur === T) { found = true; break; }
    if (seen[cur]) continue;
    seen[cur] = 1;
    const ci = cur % w, cj = (cur / w) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = ci + di, nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nk = nj * w + ni;
      if (!ok[nk] || seen[nk]) continue;
      if (di && dj && (!ok[cj * w + ni] || !ok[nj * w + ci])) continue;   // 角抜けは禁じる
      if (di && dj) {
        // 斜めは、縦横どちらの回り道でも壁を跨がぬときだけ許す
        const 縦横 = 継(ci, cj, di, 0) && 継(ni, cj, 0, dj);
        const 横縦 = 継(ci, cj, 0, dj) && 継(ci, nj, di, 0);
        if (!縦横 && !横縦) continue;
      } else if (!継(ci, cj, di, dj)) continue;
      /* 一歩の重さは、出る升目と入る升目の重みの中ほど（重みの無い古い格子なら一） */
      let 歩 = (di && dj ? Math.SQRT2 : 1) * (重 ? (重[cur] + 重[nk]) / 2 : 1);
      if (nv.堀継 && nv.堀継[Math.min(cj, nj) * w + Math.min(ci, ni)] & (!dj ? 1 : !di ? 2 : di === dj ? 4 : 8)) 歩 += 堀の道の重み;
      const cost = g[cur] + 歩;
      if (cost < g[nk]) { g[nk] = cost; prev[nk] = cur; 山.積む(nk, cost + hOf(nk)); }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let k = T; k !== -1; k = prev[k]) { cells.push(k); if (k === S) break; }
  cells.reverse();

  /* 曲がり角だけを残す。

     一度は「見通せる限り先まで結び直す（縄をたぐる）」を試した。階段状の道を
     まっすぐに直す常套手段であるが、測ってみると震えは却って増えた。
     一折り返しあたり三十.三歩が二十四.二歩、寄せの無い城でも四十九歩が
     二十一.六歩になる。道が長い直線になるぶん、隊は壁の角へ大きく寄りかかり、
     そこで滑って揺れる。城の中は角だらけなので、この手は合わない。捨てた。 */
  const 中 = (k) => ({ x: X0 + (k % w) * CS + CS / 2, y: Y0 + ((k / w) | 0) * CS + CS / 2 });
  const 角 = [];
  let lastDir = null;
  for (let n = 1; n < cells.length; n++) {
    const a2 = cells[n - 1], b2 = cells[n];
    const d = `${(b2 % w) - (a2 % w)},${((b2 / w) | 0) - ((a2 / w) | 0)}`;
    if (d !== lastDir) { lastDir = d; 角.push(n - 1); }
  }
  /* 角と角を結ぶ線が塀を掠めないようにする。

     升目どうしの継ぎ目は縦横の線の上でしか検めていないので、斜めの並びの角を
     まっすぐ結ぶと、門柱や塀の端を掠めることがある。清洲の外の門では、破れた
     門の脇の一升を斜めに抜ける道が引かれ、隊は門柱の外で塀に当たり、次の角へ
     まっすぐ向かって塀の外を這っていた（遊ぶ側の申し出は「城門を破ったあと、
     攻撃側が門からうまく入れず、外側の壁を這うように移動してしまう」）。
     結ぶ線が塀に掛かる所は、あいだの升目の中ほどを残らず挟み、斜めの一歩も
     塀に掛かるなら、通れる側の折れ目を挟む。 */
  const 並 = [];
  for (let t = 0; t < 角.length; t++) {
    const n0 = 角[t], n1 = t + 1 < 角.length ? 角[t + 1] : cells.length - 1;
    並.push({ ...中(cells[n0]), r: 30 });
    const p0 = 中(cells[n0]), p1 = 中(cells[n1]);
    if (n1 > n0 + 1 && !見通せる(p0.x, p0.y, p1.x, p1.y)) {
      for (let n = n0 + 1; n < n1; n++) 並.push({ ...中(cells[n]), r: 22 });
    }
  }
  if (cells.length > 1) 並.push({ ...中(cells[cells.length - 1]), r: 22 });
  const pts = [];
  for (const p of 並) {
    const a = pts[pts.length - 1];
    if (a && Math.abs(a.x - p.x) === CS && Math.abs(a.y - p.y) === CS && !見通せる(a.x, a.y, p.x, p.y)) {
      const k1 = { x: p.x, y: a.y }, k2 = { x: a.x, y: p.y };
      if (見通せる(a.x, a.y, k1.x, k1.y) && 見通せる(k1.x, k1.y, p.x, p.y)) pts.push({ ...k1, r: 20 });
      else if (見通せる(a.x, a.y, k2.x, k2.y) && 見通せる(k2.x, k2.y, p.x, p.y)) pts.push({ ...k2, r: 20 });
    }
    pts.push(p);
  }
  pts.push({ x: x1, y: y1, r: 26 });
  return pts;
}


/* ------------------------------------------- 将への流れ（城の盤）

   遊ぶ側の申し出は「城門を破ったあと、攻撃側が門からうまく入れず、外側の壁を
   這うように移動してしまう」であった。清洲で測ると、門が破れて将が門をくぐった
   あと、外に残った組の半ば（四百組のうち二百組）が外郭の塀ぞいに並んでいた。
   わけは三つあった。
     一　組は持ち場（将からの陣形の席）へまっすぐ歩き、塀に当たれば塀ぞいに滑る。
         将が門をくぐって塀の内を横へ進めば、外の組は塀の外を同じ向きへ這う。
     二　持ち場そのものが塀の外に掛かれば、組は塀の外で将と並んで歩く。
     三　はぐれた組は隊の来た跡を辿るが、いちばん近い跡の点が塀の向こうにあれば
         やはり塀ぞいに滑る。跡は二十六点しか覚えないので、門をくぐった所は
         じきに忘れられてしまう。

   そこで、将のいる升目から通れる升目を四方へ広げ、升目ごとに「将まで何升か」を
   数えた図（流れ）を作る。壁を跨ぐ継ぎ目は断たれているので、数は門を回った
   道のりになる。
     ・その数が真っすぐの升数（縦横の升の差の和）より大きく膨らむ所は、将から
       見て「塀の向こう」である（回り道か）。
     ・持ち場が塀の向こうに掛かれば、将の側の塀の手前へ引き寄せる（塀のこちら）。
     ・組が塀の向こうにいれば、図を下って門へ回る（流れの先）。 */

// 所（x, y）の升目。升目の中ほどが壁や堀に掛かっていれば、塀を挟まずに見える
// 近くの升目を取る（塀の脇に立つ組を、塀の向こうの升目に数えないため）。
// 折れ線の縄張りでは、通れる升目でも、塀に接していて中ほどが塀の向こうなら、同じように近くの升目を取る（上の navPath の near と同じわけ）。
export function 流れの升(nv, x, y) {
  const { CS, w, h, ok } = nv;
  const X0 = nv.x0 || 0, Y0 = nv.y0 || 0;
  /* 格子の外（広い盤の城山の外）は升を持たない */
  if (x < X0 || y < Y0 || x >= X0 + w * CS || y >= Y0 + h * CS) return -1;
  const i0 = clamp(Math.floor((x - X0) / CS), 0, w - 1), j0 = clamp(Math.floor((y - Y0) / CS), 0, h - 1), k0 = j0 * w + i0;
  if (ok[k0] && !(nv.折 && nv.際[k0] === 1)) return k0;
  /* 見通しを量るので重い（小谷城のような山城では、城攻めの一刻の二割近くがここに
     掛かった）。四歩四方ごとに覚えておく。塀は十歩あるので、四歩の升が塀の両側に
     跨ることはない。門が破れて格子が作り直されれば、覚えも新しくなる。 */
  const 覚 = nv.升の覚え || (nv.升の覚え = new Map());
  const 鍵 = Math.floor(y / 4) * 8192 + Math.floor(x / 4);
  const 前 = 覚.get(鍵);
  if (前 !== undefined) return 前;
  let best = ok[k0] && 見通せる(x, y, X0 + i0 * CS + CS / 2, Y0 + j0 * CS + CS / 2) ? k0 : -1, bd = Infinity;
  for (let r = 1; r <= 2 && best < 0; r++) {
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const i = i0 + di, j = j0 + dj;
      if (i < 0 || j < 0 || i >= w || j >= h || !ok[j * w + i]) continue;
      const cx = X0 + i * CS + CS / 2, cy = Y0 + j * CS + CS / 2, d = Math.hypot(cx - x, cy - y);
      if (d < bd && 見通せる(x, y, cx, cy)) { bd = d; best = j * w + i; }
    }
  }
  if (best < 0 && ok[k0]) best = k0;
  覚.set(鍵, best);
  return best;
}

// 将の所（x, y）から広げた流れ。距 は升目ごとの将までの升数（着けない升目は −1）。
export function 流れを作る(m, x, y) {
  const nv = m.nav || buildNav(m);
  const { w, h, eR, eD, 堀継 } = nv;
  const S = 流れの升(nv, x, y);
  if (S < 0) return null;
  /* 組は堀へ踏み込めないので、折れ線の縄張りの城（堀継 を持つ）では、堀に掛かる継ぎ目も断つ。断たないと、堀の際の組が堀の向こうへ
     導かれ、そこで止まったまま、門前の席へ来なかった（芥川山城） */
  const 右 = 堀継 ? (k) => eR[k] && !(堀継[k] & 1) : (k) => eR[k], 下 = 堀継 ? (k) => eD[k] && !(堀継[k] & 2) : (k) => eD[k];
  const 距 = new Int32Array(w * h).fill(-1);
  const 列 = new Int32Array(w * h);
  let 頭 = 0, 尾 = 0;
  距[S] = 0; 列[尾++] = S;
  while (頭 < 尾) {
    const k = 列[頭++], i = k % w, d = 距[k] + 1;
    if (i + 1 < w && 右(k) && 距[k + 1] < 0) { 距[k + 1] = d; 列[尾++] = k + 1; }
    if (i > 0 && 右(k - 1) && 距[k - 1] < 0) { 距[k - 1] = d; 列[尾++] = k - 1; }
    if (k + w < w * h && 下(k) && 距[k + w] < 0) { 距[k + w] = d; 列[尾++] = k + w; }
    if (k >= w && 下(k - w) && 距[k - w] < 0) { 距[k - w] = d; 列[尾++] = k - w; }
  }
  return { nv, S, si: S % w, sj: (S / w) | 0, 距, 右, 下 };
}

/* 将から見て、その所が塀の向こうか（門を回らねば着けないか）。
   櫓や虎口の角をよける程度の回り（三升まで）は、塀の向こうとしない。 */
export function 回り道か(流, x, y) {
  const k = 流れの升(流.nv, x, y);
  if (k < 0 || 流.距[k] < 0) return true;
  const w = 流.nv.w;
  return 流.距[k] > Math.abs((k % w) - 流.si) + Math.abs(((k / w) | 0) - 流.sj) + 3;
}

/* 塀の向こうに掛かった所を、将と結ぶ線の上で、将の側の塀の手前まで引き寄せる。
   的の側から十一歩ずつ将へ寄せ、初めて将の側に入った所を取る。将の側から外へ
   辿って初めの障りで止めると、櫓の向こうの持ち場まで将の脇へ縮み、隊が団子に
   なった（観音寺城で塀ぞいの組が三倍に増えた）。 */
export function 塀のこちら(流, cx, cy, x, y) {
  const n = Math.max(1, Math.ceil(Math.hypot(x - cx, y - cy) / 11));
  for (let s = n - 1; s >= 1; s--) {
    const px = cx + (x - cx) * s / n, py = cy + (y - cy) * s / n;
    if (passable(px, py) && !回り道か(流, px, py)) return { x: px, y: py };
  }
  return { x: cx, y: cy };
}

/* 図を下って将へ近づく道の、先の升目の中ほど。六升先まで辿り、組から塀を挟まずに
   見える限り先の升目を取る（升目ごとに曲がると、組が階段のように折れて歩く）。 */
export function 流れの先(流, x, y, 先まで = 6) {
  const { nv, 距, 右, 下 } = 流, { CS, w, h } = nv;
  const X0 = nv.x0 || 0, Y0 = nv.y0 || 0;
  let k = 流れの升(nv, x, y);
  if (k < 0 || 距[k] <= 0) return null;
  const 道 = [];
  for (let n = 0; n < 先まで && 距[k] > 0; n++) {
    const i = k % w, d = 距[k] - 1;
    let nk = -1;
    if (i + 1 < w && 右(k) && 距[k + 1] === d) nk = k + 1;
    else if (i > 0 && 右(k - 1) && 距[k - 1] === d) nk = k - 1;
    else if (k + w < w * h && 下(k) && 距[k + w] === d) nk = k + w;
    else if (k >= w && 下(k - w) && 距[k - w] === d) nk = k - w;
    if (nk < 0) break;
    道.push(nk); k = nk;
  }
  for (let n = 道.length - 1; n >= 0; n--) {
    const px = X0 + (道[n] % w) * CS + CS / 2, py = Y0 + ((道[n] / w) | 0) * CS + CS / 2;
    if (n === 0 || 見通せる(x, y, px, py)) return { x: px, y: py };
  }
  return null;
}

/* 門の前の列の順（engine の門の順番待ちと、采配 ai.js の両方で使う）。

   列に着いた順（先着）。門までの近さだけで並べると、近さの似た隊どうしが刻ごとに
   入れ替わり、そのたびに控え口が遠く離れた所へ移って道を引き直す。清洲では、
   外の塀の外にいた隊が四番目と五番目を行き来して、塀の外を東へ西へと這い続けた。
   まだ列に着いていない隊は、門に近い順に後ろへ並べる。engine と采配が別の順を
   使うと、委ねた隊は二つの控え口のあいだで揺れるので、順はここ一つで決める。
   列に着いた印（列の門・列に着いた刻・列に着いた隔）は engine の門の順番待ちが付ける。
   同じ刻に着いた隊どうしは、着いたときの門までの隔（動かない値）で並べる。いまの
   隔で並べると、やはり刻ごとに入れ替わる。門に取り付いた隊も、取り付いたときに
   印を付ける。取り付きを外れた隊が列のいちばん後ろへ回されると、門の間近から
   列の尻まで三百歩も歩いて戻った（稲葉山）。 */
export function 列に着く(c, g, gp, t) {
  if (c.列の門 === g) return;
  c.列の門 = g; c.列に着いた刻 = t;
  c.列に着いた隔 = Math.hypot((c.mx == null ? c.x : c.mx) - gp.x, (c.my == null ? c.y : c.my) - gp.y);
}
export function 列の順(g, gp) {
  const 隔 = (o) => (o.列の門 === g ? o.列に着いた隔
    : Math.hypot((o.mx == null ? o.x : o.mx) - gp.x, (o.my == null ? o.y : o.my) - gp.y));
  const 着 = (o) => (o.列の門 === g ? o.列に着いた刻 : Infinity);
  return (a, b2) => (着(a) - 着(b2)) || (隔(a) - 隔(b2));
}

/* かつては城の外周を回り込む道順（ringPath / routeToGate）を持っていたが、
   同心の矩形を前提とした当て推量であって、縄張りを崩すと通らない。
   いまは城内も外周も navPath（格子の A*）で解いている。用の無いものは残さない。 */

// 目標の門まで、破れた門を順に抜けて至る道順。通り過ぎた地点は落とす。
export function routeToCastleGate(m, g, cx, cy) {
  const l = 門の輪(m, g), a = axisOf(l, g), t = m.t;
  /* 虎口の開き口までを最短経路で。そこから先は門までの短い道筋。
     出城の門には枡形が無い。空堀の土橋の外が開き口で、土橋を渡ればすぐ門である */
  const open = 門の口先(m, g, g.出城 ? 16 : 12);
  const tail = g.出城 ? [{ ...fromUV(m, a, g.off, a.half + t + 14), r: 20 }] : [
    { ...fromUV(m, a, g.off, a.half + t + g.masu / 2), r: 24 },
    { ...fromUV(m, a, g.off, a.half + t + 14), r: 20 },
  ];
  /* 枡形の口の真ん中（正面の塀の切れ目のうち、枡形の内に重なる所）を挟む。開き口の外から枡形の中ほどへ
     まっすぐ向かうと、道が袖の塀の角をかすめ、隊はその角で止まって八秒ごとに道を引き直した（取り付いた
     隊の十三分の一ほどが、門の前へ入れなかった） */
  if (!g.出城 && !g.broken) {
    const [c0, c1] = 枡形の切れ目(g), gL = g.off - g.w / 2, gR = g.off + g.w / 2;
    const 内0 = g.open > 0 ? c0 : gL + t / 2, 内1 = g.open > 0 ? gR - t / 2 : c1;
    if (内1 > 内0) tail.unshift({ ...fromUV(m, a, (内0 + 内1) / 2, a.half + t + g.masu + t / 2), r: 16 });
  }
  /* 破れた門は通り抜ける先まで導く。門の前で止めていたので、
     破った門の内へ入れず、その場で押し合っていた。 */
  if (g.broken) tail.push({ ...fromUV(m, a, g.off, a.half - 20), r: 22 });
  if (Math.hypot(cx - open.x, cy - open.y) < 46) return tail;
  /* もう枡形の中にいる隊は、外の開き口へ出直さず、そのまま門の前へ（門が破れていれば、そのまま通り抜ける） */
  if (!g.出城) {
    const p = toUV(a, cx - m.cx, cy - m.cy);
    if (p.v > a.half && p.v < a.half + t + g.masu && Math.abs(p.u - g.off) < g.w / 2) return tail.slice(g.broken ? -2 : -1);
  }
  const path = navPath(m, cx, cy, open.x, open.y);
  if (!path) return tail;
  return [...道の頭を詰める(path, cx, cy), ...tail];
}

/* 道を歩く刻の重み。土地ごとの足と坂の足で割った長さ（平らな野なら、ほぼ歩数）。円があれば、その円に入る所まで */
export function 足で量る(x, y, 道, 円 = null) {
  let 重 = 0;
  for (const q of 道) {
    const dx = q.x - x, dy = q.y - y, L = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(L / 24));
    for (let k = 0; k < n; k++) {
      const a = x + dx * (k + 0.5) / n, b = y + dy * (k + 0.5) / n;
      if (円 && Math.hypot(a - 円.x, b - 円.y) < 円.r) return 重;
      重 += L / n / Math.max(0.1, 野の足(terrainAt(a, b)) * (L > 1 ? 坂の足(a, b, dx / L, dy / L, 40) : 1));
    }
    x = q.x; y = q.y;
  }
  return 重;
}

/* 寄せ手が大手へ寄せる道のり（日没の刻を決めるため。ui/MapScreen.jsx・engine.js 後詰の道の刻）。
   これまでの野では、南の端から城の芯までの真っすぐの長さで足りた。実際の土地の野では、山や川を回るので、
   いちばん遠くから寄せる三隊の、足で量った道のりも見て、長いほうを取る */
export function 寄せる道のり(m, 隊ら, 真っすぐ) {
  const g = m.実の地 && m.layers[0].gates[0];
  if (!g) return 真っすぐ;
  const gp = gatePos(m, 門の輪(m, g), g), 遠 = [...隊ら].sort((a, b) => Math.hypot(b.x - gp.x, b.y - gp.y) - Math.hypot(a.x - gp.x, a.y - gp.y)).slice(0, 3);
  return Math.max(真っすぐ, ...遠.map((c) => 足で量る(c.x, c.y, routeToCastleGate(m, g, c.x, c.y))));
}

/* 門をくぐる列の道（GDD 9.4。engine.js 門の列を見る）。

   城方が「門を開いて討って出る」とき、もとは門を開けていなかった。討って出た隊は門の脇の
   塀へまっすぐ歩いて行き当たり、三十一の組が塀ぎわの一点に押し詰まった。やがて代表点だけが
   塀の帯から外へ押し出され、組は「代表点より城の芯に近ければ門を通れる」という戻りの決まりを
   逆手に取って、門の升目を一組ずつすり抜け、枡形の正面の塀に突き当たって溜まり、坂道を
   細い列で下った。遊ぶ側の申し出は「守勢側が城門からはみ出している」「兵が下に溢れるように
   落ちて行くのも不自然」であった。

   出るときは、門のすぐ内の持ち場から門・枡形・枡形の口を抜けて、外の 先（的の居所）まで。
   寄せ手が門へ向かう道（routeToCastleGate）を逆に辿る。戻るときは、いま居る所からその道を
   辿って門をくぐり、門のすぐ内の持ち場まで。 */
export function 門をくぐる道(m, g, 向き, x, y) {
  const l = 門の輪(m, g), a = axisOf(l, g);
  const 内 = { ...fromUV(m, a, g.off, a.half - (g.出城 ? 30 : 14)), r: 18 };
  const 外 = routeToCastleGate(m, g, x, y).map((p) => ({ x: p.x, y: p.y, r: Math.min(p.r || 24, 20) }));
  if (向き !== "出") return [...外, 内];
  const 道 = [内, ...外.reverse()];
  /* 出る道の末は、門口（門と枡形）の外に置く。的が枡形の口のすぐ外にいると、道は枡形の口の上で
     終わり、列は口に立ったまま抜けきらない */
  const 末 = 道[道.length - 1];
  if (!門の向こうか(m, g, "出", 末.x, 末.y)) {
    道.push({ ...門の口先(m, g, 30), r: 18 });
  }
  return 道;
}

/* その門で守る側の内か（門の輪の内。出城の門なら出城の内） */
export const 門の内か = (m, g, x, y) => (g.出城 ? 出城の内か(m, x, y) : inLayer(m, 門の輪(m, g), x, y));
/* 門の升目と枡形（門の前の囲い）のうちか。出城の門は土橋の手前まで */
export function 門口の内か(m, g, x, y) {
  const a = axisOf(門の輪(m, g), g), { u, v } = toUV(a, x - m.cx, y - m.cy), t = m.t;
  if (g.出城) return v > a.half - 2 && v < a.half + t + 4 && Math.abs(u - g.off) < g.w / 2 + t;
  return v > a.half - 2 && v < a.half + t + g.masu + t + 4 && Math.abs(u - g.off) < g.w * 1.5 + t;
}
/* 列が門の向こうへ抜けたか。出るなら、輪の外で、門口（門と枡形）も過ぎた所。戻るなら、輪の内 */
export const 門の向こうか = (m, g, 向き, x, y) => (向き === "出"
  ? !門の内か(m, g, x, y) && !門口の内か(m, g, x, y) : 門の内か(m, g, x, y));

/* いま居るところより後ろの地点は捨てる（GDD 9.3）。

   道は「いちばん近い節」から引かれるので、その節が隊の後ろにあることがある。
   引き直すたびに隊は一度後戻りし、着いてはまた引き直され――門前で行きつ戻りつ
   していた。実測では、この隊は百二十秒のあいだに三十八回も前後を繰り返していた。

   もとは「行き先へ近づかない地点」をまとめて捨て、塀の見通せる所まで戻していた。ところが
   城を回り込んで裏の門へ向かう道は、はじめのうち行き先へあまり近づかないので、回り込みの
   地点まで捨てられ、隊は堀を突っ切ってその先の地点へまっすぐ向かった（見通しは塀しか
   見ないので、堀は素通しであった）。いまは、隊がもう通り過ぎた地点（次の地点へは、その地点
   より隊のほうが近い）だけを、次の地点へ塀も堀も跨がずに行けるときに捨てる。塀を回り込む
   地点は捨てない */
export function 素直に行ける(x0, y0, x1, y1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5));
  const 始 = terrainAt(x0, y0);
  for (let k = 1; k <= n; k++) {
    const t = terrainAt(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n);
    if (BLOCKED[t] || (跨がぬ地[t] && !跨がぬ地[始])) return false;
  }
  return true;
}
export function 道の頭を詰める(path, cx, cy) {
  let i = 0;
  while (i < path.length - 1) {
    const p = path[i], q = path[i + 1];
    if (Math.hypot(q.x - cx, q.y - cy) <= Math.hypot(q.x - p.x, q.y - p.y) + 4 && 素直に行ける(cx, cy, q.x, q.y)) i++;
    else break;
  }
  return path.slice(i);
}

/* 城の中を手ずから動かす道（遊ぶ側が地図を押して「移動」を命じたとき）。行き先とのあいだに塀や
   閉じた門があれば、塀を回り込む道を返す。見通せれば null（これまでどおりまっすぐ向かう。森へ入れ
   という下知もありうる）。もとは城の中でもまっすぐ向かったので、塀の向こうを押すと隊は
   塀に当たって止まった（地図で裏の門を押すと、三十六回のうち十八回は塀の前で立ち尽くした）。
   見通せても、まっすぐ歩くと堀を跨ぐなら道を引く（橋を渡る。組は堀を踏めないので、まっすぐ
   向かわせると旗印だけが堀を越える） */
export function 城の中の道(m, x0, y0, x1, y1) {
  if (!m || (見通せる(x0, y0, x1, y1) && !堀を跨ぐか(m, x0, y0, x1, y1))) return null;
  const p = navPath(m, x0, y0, x1, y1);
  return p && p.length ? 道の頭を詰める(p, x0, y0) : null;
}

/* 地図で押した所の門（寄せ手が手ずから「門を破る」を命じる的）。いま攻められる門（破れていない、
   外の門か外側の輪が破れた門。保っている出城の門も）のうち、押した所から 幅 の内でいちばん近いもの。
   門そのもの（塀の線）か、枡形の外の開き口の近くを押せば当たる */
export const 押せる門 = (m) => (m ? [...(出城が保つ(m) ? m.出城.gates : []), ...m.gates]
  .filter((g) => !g.broken && (g.出城 || gateReachable(m, g))) : []);
export function 押した門(m, x, y, 幅) {
  if (!m) return null;
  const 候 = 押せる門(m);
  let 選 = null, 値 = 幅;
  for (const g of 候) {
    const l = 門の輪(m, g), a = axisOf(l, g);
    const 門 = gatePos(m, l, g);
    const 口 = g.出城 ? fromUV(m, a, g.off, a.half + m.t + 30) : fromUV(m, a, gateOpenU(g), a.half + m.t + g.masu + m.t);
    const d = Math.min(Math.hypot(門.x - x, 門.y - y), Math.hypot(口.x - x, 口.y - y));
    if (d < 値) { 値 = d; 選 = g; }
  }
  return 選;
}

/* 枝 … 折れ線の縄張りで、尾根ごとに分かれた曲輪の列。枝のある門は、同じ枝の（か、枝の印の無い）外の門が破れて初めて寄せられる
   通 … その門の前の曲輪へ、塀の内を通って行ける外の層の門の番（縄の門の並びの番）。あれば、そのどれかが破れて初めて寄せられる */
export const gateReachable = (m, g) => !!g.出城 || g.layer === 0
  || m.layers[g.layer - 1].gates.some((x) => x.broken && (g.通 ? g.通.includes(x.番) : !g.枝 || !x.枝 || g.枝 === x.枝));

/* 本丸へ攻め入る道（GDD 9.3）。城攻めの第一の的は本丸に入ることである。
   本丸の門が一つでも破れていれば、近いほうの破れた門をくぐり、本丸の中ほどまで
   の道を返す。破れていなければ null（まだ破るべき門がある）。
   遊ぶ側の申し出は「本丸侵入についてちゃんと設定し、破ったら次の門への設定を
   ちゃんと行う」であった。門を破った隊が、本丸の門が開いているのに別の門を
   破りに引き返していた。 */
export function 本丸への道(m, x, y) {
  const hon = m.layers[m.layers.length - 1];
  const 破 = hon.gates.filter((g) => g.broken);
  if (!破.length) return null;
  const hg = 破.slice().sort((a, b) => {
    const pa = gatePos(m, hon, a), pb = gatePos(m, hon, b);
    return Math.hypot(pa.x - x, pa.y - y) - Math.hypot(pb.x - x, pb.y - y);
  })[0];
  const a = axisOf(hon, hg), 内 = fromUV(m, a, hg.off, a.half - 40), 芯 = { x: m.cx + (hon.ox || 0), y: m.cy + (hon.oy || 0) };
  /* 折れ線の本丸は、尾根に沿って曲がっていることがある。門の内から芯が塀ごしになるなら、塀の内を回る道を引く */
  const 中 = m.折 && !見通せる(内.x, 内.y, 芯.x, 芯.y) ? (navPath(m, 内.x, 内.y, 芯.x, 芯.y) || []).slice(0, -1) : [];
  return [...routeToCastleGate(m, hg, x, y), 内, ...中, 芯];
}
export const 本丸が開いたか = (m) => m.layers[m.layers.length - 1].gates.some((g) => g.broken);

// 抜けられる門のうち、いちばん内側の層を選ぶ。同じ層なら近いほう。
// 外周の門をいくつ破っても城は落ちない。破ったら中へ進むのが筋である。
export function nearestOpenGate(m, x, y) {
  const c = m.gates.filter((g) => !g.broken && gateReachable(m, g));
  if (!c.length) return null;
  const deepest = c.reduce((a, g) => Math.max(a, g.layer), 0);
  const inner = c.filter((g) => g.layer === deepest);
  return inner.sort((a, b) => {
    const pa = gatePos(m, m.layers[a.layer], a), pb = gatePos(m, m.layers[b.layer], b);
    return Math.hypot(pa.x - x, pa.y - y) - Math.hypot(pb.x - x, pb.y - y);
  })[0];
}

/* いま攻められる輪。破れていない門のうち、攻められる（外の輪が破れている）門のいちばん内の輪。
   門が尽きていれば -1 */
export function 攻める輪(m) {
  let 内 = -1;
  for (const g of m.gates) if (!g.broken && gateReachable(m, g)) 内 = Math.max(内, g.layer);
  return 内;
}

/* 門までの道のりの見当。外の輪の塀の外から内の輪の門へ向かうなら、外の輪の破れた門をくぐって
   行く道のりで見る（塀ごしのまっすぐの隔たりで見ると、北の塀の外にいる隊が、南の破れた門から
   回り込まねばならぬ北の門を「近い」と見てしまう） */
export function 門までの見当(m, x, y, g) {
  const p = gatePos(m, m.layers[g.layer], g);
  if (g.layer === 0 || inLayer(m, m.layers[g.layer - 1], x, y)) return Math.hypot(p.x - x, p.y - y);
  let 値 = Infinity;
  for (const o of m.layers[g.layer - 1].gates) {
    if (!o.broken) continue;
    const q = gatePos(m, m.layers[o.layer], o);
    値 = Math.min(値, 門までの見当(m, x, y, o) + Math.hypot(p.x - q.x, p.y - q.y));
  }
  return 値 < Infinity ? 値 : Math.hypot(p.x - x, p.y - y);
}

/* 攻め口を割り振る。采配の寄せ手と「門を破る」を命じた隊が、次に向かう門。

   いま攻められる門のうちから、向かう隊のいちばん少ない門を選ぶ。向かう隊が同じ数の門どうしでは、
   いま攻められるいちばん内の輪（攻める輪）の門を先にし、同じ輪なら門のほうから見ていちばん近い隊を
   引き当てる（南の隊が北の門へ、北の隊が南の門へと行き違わないように）。こうして門の数より隊が
   多ければ、どの門にも隊が回り、余る隊は内の輪の門から順に二番手として控える。

   もとは道のりに「すでにその門へ向かう隊の数×九百歩」を足して選んでいた（engine.js 攻め口を
   選ぶ）。九百歩より遠い門へは隊が回らず、広い盤の小さな城や、寄せ手から見て城の裏に回る門は
   いつまでも手薄だった。遊ぶ側の申し出は「城門が複数ある場合（それぞれの段ごと）、武将が複数
   いるのであれば、満遍なく城門ごとに攻めるように移動させてください」であった。四方の門へ
   同時に寄せれば、城方の守りも門ごとに分かれる。

   外の輪の門も攻め口に数える。もとはいちばん内の輪の門だけから選んだので、表の門が破れたとたんに、裏の搦手門へ
   回っていた隊が着く前に行き先を変え、搦手門は落城まで誰も攻めなかった（岡崎・岩村・長島・小田原で測った）。
   遊ぶ側の申し出は「攻める側は武将数に問題がなければ各攻め口全部を攻めるようにしたいです。ダブるようなら
   その時点でどこかの攻め口で待機する感じです」であった。ただし、その輪の内へ入った隊は外の門へ戻さない。
     要る … 門を選び直す隊の並び
     atkC … 寄せ手の隊のすべて（要る のほかの隊が向かっている門を数える）
   返すのは、隊から門への Map（攻められる門が無ければ空） */
export const 攻められる門ら = (m) => m.gates.filter((g) => !g.broken && gateReachable(m, g));
const 隊の所 = (c) => [c.mx == null ? c.x : c.mx, c.my == null ? c.y : c.my];
/* その隊がその門を攻め口にできるか。いちばん内の輪の門か、その輪の外にいるあいだの外の輪の門 */
export function 攻め口にできるか(m, c, g, 内 = 攻める輪(m)) {
  if (g.layer >= 内) return true;
  const [x, y] = 隊の所(c);
  return !inLayer(m, m.layers[g.layer], x, y);
}
const 立つ寄せ手 = (o) => !o.routed && !o.withdraw && !o.dead && !o.destroyed;
/* 門ごとの、向かっている隊（要る に挙げた隊は数えない） */
function 門の荷(門ら, atkC, 除く) {
  const 荷 = new Map(門ら.map((g) => [g, []]));
  for (const o of atkC) if (o.gate && 荷.has(o.gate) && 立つ寄せ手(o) && !(除く && 除く.has(o))) 荷.get(o.gate).push(o);
  return 荷;
}
export function 攻め口を割り振る(m, 要る, atkC) {
  const 決 = new Map();
  const 内 = 攻める輪(m);
  if (内 < 0 || !要る.length) return 決;
  const 門ら = 攻められる門ら(m);
  const 荷 = new Map([...門の荷(門ら, atkC, new Set(要る))].map(([g, 列]) => [g, 列.length]));
  const 隔 = new Map();
  const 道のり = (c, g) => {
    const 鍵 = c.id + "|" + g.key;
    if (!隔.has(鍵)) 隔.set(鍵, 門までの見当(m, ...隊の所(c), g));
    return 隔.get(鍵);
  };
  const 残り = [...要る];
  while (残り.length) {
    let 選門 = null, 選隊 = -1, 荷値 = Infinity, 輪値 = -1, 値 = Infinity;
    for (const g of 門ら) {
      const n = 荷.get(g);
      if (n > 荷値 || (n === 荷値 && g.layer < 輪値)) continue;
      for (let i = 0; i < 残り.length; i++) {
        if (!攻め口にできるか(m, 残り[i], g, 内)) continue;
        const v = 道のり(残り[i], g);
        if (n < 荷値 || g.layer > 輪値 || v < 値) { 荷値 = n; 輪値 = g.layer; 値 = v; 選門 = g; 選隊 = i; }
      }
    }
    if (選隊 < 0) break;
    const [c] = 残り.splice(選隊, 1);
    決.set(c, 選門);
    荷.set(選門, 荷.get(選門) + 1);
  }
  return 決;
}

/* 攻め口の先手。門ごとに、取り付いている隊か、いなければ向かっている隊のうちいちばん近い一隊。
   先手はその門を破るまで離れず、ほかの隊（二番手から後ろ）は余りとみる */
export function 攻め口の先手(m, atkC) {
  const 先 = new Map();
  for (const [g, 列] of 門の荷(攻められる門ら(m), atkC)) {
    if (!列.length) continue;
    先.set(g, 列.find((c) => c.id === g.slot)
      || 列.reduce((a, c) => (門までの見当(m, ...隊の所(c), g) < 門までの見当(m, ...隊の所(a), g) ? c : a)));
  }
  return 先;
}
/* 空いた攻め口へ回す隊。向かう隊のいない門があれば、余っている隊（先手でない隊）のうちいちばん近い一隊を引き当てる。
   先手の隊が崩れて攻め口が空いたとき、ほかの門の後ろに控えている隊がそこを埋める。
     動かせる … 采配で動かしてよい隊か（遊ぶ側が手ずから下知している隊は動かさない） */
export function 空いた攻め口へ回す(m, atkC, 先, 動かせる) {
  const 内 = 攻める輪(m), 回す = [];
  if (内 < 0) return 回す;
  const 余り = atkC.filter((c) => 立つ寄せ手(c) && c.gate && !c.gate.出城 && 先.has(c.gate) && 先.get(c.gate) !== c
    && 動かせる(c) && !c.squads.some((q) => q.engaged));
  for (const g of 攻められる門ら(m)) {
    if (先.has(g)) continue;
    let 選 = null, 値 = Infinity;
    for (const c of 余り) {
      if (回す.includes(c) || !攻め口にできるか(m, c, g, 内)) continue;
      const v = 門までの見当(m, ...隊の所(c), g);
      if (v < 値) { 値 = v; 選 = c; }
    }
    if (選) 回す.push(選);
  }
  return 回す;
}

/* 一隊だけの攻め口（攻め口を割り振る の一隊ぶん）。向かう隊のいちばん少ない門の、いちばん近いもの */
export function 攻め口を選ぶ(m, c, atkC) {
  return 攻め口を割り振る(m, [c], atkC).get(c) || null;
}
