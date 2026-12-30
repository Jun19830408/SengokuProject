/* ==========================================================================
   軍議の作戦（野戦の、はじめの動き）

   遊ぶ人の申し出：「今後、野戦では布陣すると同時に軍議として、いくつかの作戦が提示され、選択して、最初の動きはその作戦に従って部隊を
   動かすのもいいかなぁと思っています」。案への答え：「別動隊はいったんなしで提案のとおり進めてください」。
     正面     … 全軍が横に並んで進む。敵の前で足をそろえ、いっしょに攻めかかる。総大将の隊も列に残って戦う。あとは隊ごとの戦いになる
     待ち受け … 丘・川岸・橋（か、結った柵）で敵を待つ。自陣の側にそういう所が無ければ選べない
     包む     … 片側の隊（全体の三分の一）が、敵の列の端より外へ出る。敵が寄せて来れば、正面の隊が受け止めるところへ横から攻めかかる。
                来なければ敵の横へ回り、正面の隊と同時に攻めかかる。三隊から
     伏兵     … 選んだ一隊を、敵の来る道の脇の森・林・村に隠して始める。残りは待つ。二隊から
   待ち受けと伏兵で、待っても敵が来なければ、寄せ手はそろって寄せる動きに替える（下の 寄せに移る）。
   受け持つのは、はじめの動きだけ。
     作戦で動いている隊には c.作戦中 の印を付ける。印のある隊には采配（ai.js）が手を出さない（corps.js delegated が偽になる）。
     遊ぶ人が下知した隊・退く隊・崩れた隊は、その場で印が外れる（corps.js issueOrder）。
     はじめの動きが終わった隊は印を外し、委任なら采配の判断に戻り、手ずからの隊はその場で次の下知を待つ。
   敵も、総大将の知略と地形で、同じ四つから選ぶ（下の 作戦を選ばせる）。敵が何を選んだかは画面に出さない。
   使うのは、ふつうの野戦だけ。城攻め・海戦・筋書きの一戦（関ヶ原・長篠・天下分け目）・山賊退治・威力偵察では使わない。

   歩数の決めは、九千人の野（野の尺 三.三）の試しで合わせた。隊の足は野の尺に比べて速くなるので、歩数も野の尺に比べて伸び縮みさせる
   （下の 倍）。秒は変えない。値はみな仮
   ========================================================================== */
import { FIELD, fieldScale, terrainAt, 高低の段, 野の足, 実の場 } from "./field.js";
import { corpsMen, issueOrder, 伏せを出る, setAiIssuing, placeSquads, 伏せられる地, 陸に置く } from "./corps.js";
import { 野の道 } from "./route.js";
import { 寄せ道を引く, 淵を跨ぐ } from "./ai.js";
import { 柵を挟む } from "./saku.js";

export const 作戦の並び = ["正面", "待ち受け", "包む", "伏兵"];
export const 作戦の表 = {
  正面: { 名: "正面から押す", 説: "総大将の隊も並んで、まっすぐ進む", 弱み: "兵が少ないと削り負ける" },
  待ち受け: { 名: "待ち受ける", 説: "丘・川岸・橋で、敵を待つ", 弱み: "敵も動かないと、にらみ合いになる" },
  包む: { 名: "片側から包む", 説: "正面で受け止め、外の隊が横を突く", 弱み: "外の隊が遅れると、正面が先に崩れる" },
  伏兵: { 名: "伏兵を置く", 説: "選んだ隊を、選んだ森に隠して始める", 弱み: "敵が来るまで、その隊は戦わない" },
};
export const 正面の放ち = 520, 正面の限り = 150, 正面の整え = 24;   // 敵がこの歩数に近づくか、この秒が過ぎれば、隊ごとの戦いに移る。その手前で足を止め、息と隊列を整えるのは、長くてこの秒まで
export const 待つ放ち = 240, 待つ限り = 130, 寄せ手の待つ限り = 75, 待つ延べ = 300, 引き付け = 150;   // 待つ隊も同じ（攻めあぐねの決まり（engine.js 膠着）の百八十秒より短くする。寄せ手は、待っても敵が来なければ早めに寄せる）
export const 翼の外 = 380, 翼の前 = 160, 翼の横 = 430, 翼の割 = 3;     // 包む：外へ出る歩数（少なくとも）、前へ出る歩数、敵の列の端からの隔たり、何隊に一隊を外へ出すか
export const 翼の待ち = 30, 正面の詰め = 560;                          // 包む：寄せ手は、三十秒までに敵が来なければ、自分から回る（受け手は、寄せ手の待つ限り に二十秒を足すまで待つ）。そのとき正面の隊はこの歩数まで間を詰める
export const 伏せの放ち = 190;                                       // 伏兵：敵がこの歩数に近づけば飛び出す
export const 坂の丈 = 120;                                          // 待ち受けの丘：敵の来る道が、この歩数のあいだに一割より登る所
const 点の間 = 30, 升 = 48;                                          // 敵の来る道の点の間と、隠れる所を探す升（歩）
const 隠れる地 = new Set(["forest", "yamamori", "wood", "village"]), 水の地 = new Set(["river", "ogawa", "ford", "fukami", "deep", "bridge"]);
const 地の呼び名 = (t) => (t === "village" ? "村" : t === "wood" ? "林" : "森");
const 試しの尺 = 3.3;
export const 倍 = () => Math.max(0.45, Math.min(1.85, fieldScale() / 試しの尺));

const 隔 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const 敵方 = (side) => (side === "P" ? "E" : "P");
const 立つ = (c) => !(c.dead || c.destroyed || c.routed || c.withdraw || c.潰) && corpsMen(c) > 0;
const 噛む = (c) => c.squads.some((q) => q.men > 0 && q.engaged);
const 見えぬ = (c) => c.ambush && !c.revealed;
const 真中 = (cs) => ({ x: cs.reduce((a, c) => a + c.x, 0) / cs.length, y: cs.reduce((a, c) => a + c.y, 0) / cs.length });
const 限り = (b, side) => (side === b.attacker ? 寄せ手の待つ限り : 待つ限り);
/* 作戦に加わる隊。分遣、風雲の手勢と組下の組、去就の定まらぬ隊、動かぬと決めた隊、布陣のあいだに手ずから行き先を決めた隊と伏せた隊は加えない */
export const 作戦の隊ら = (b, side) => { const 策 = b.作戦 && b.作戦[side], 伏 = 策 ? 策.隊 : null; return b.corps.filter((c) => c.side === side && 立つ(c) && !c.detach && !c.手勢 && !c.従い && !c.上司に付く
  && !c.日和見 && !c.不戦 && !c.控え && !c.縛り && !c.作戦外 && !(見えぬ(c) && c.id !== 伏)); };
/* 総大将の隊。当主が出ていれば当主、いなければ並びの先頭（布陣では後ろの真ん中に立つ） */
export const 大将の隊 = (cs) => cs.find((c) => c.gen && c.gen.lord) || cs[0] || null;

/* 軍議を開く野か（ふつうの野戦だけ） */
export const 軍議の野か = (b) => !!(b && !b.map && !b.筋書き && b.陣 && b.陣.P && b.陣.E && b.corps.some((c) => c.side === "E") && b.corps.some((c) => c.side === "P"));

/* 己の陣の真ん中から敵の陣の真ん中への軸。前（敵へ近い）と 横（敵を向いて右が正）で測る。隠れている敵は数えない */
function 軸を取る(b, side) {
  const 己 = 作戦の隊ら(b, side), 敵 = b.corps.filter((c) => c.side !== side && 立つ(c) && !見えぬ(c) && !c.日和見);
  if (!己.length || !敵.length) return null;
  const O = 真中(己), T = 真中(敵), L = Math.hypot(T.x - O.x, T.y - O.y) || 1, ux = (T.x - O.x) / L, uy = (T.y - O.y) / L;
  return { 己, 敵, O, T, L, ux, uy, 前: (p) => (p.x - O.x) * ux + (p.y - O.y) * uy, 横: (p) => (p.y - O.y) * ux - (p.x - O.x) * uy };
}
/* 敵の来る道（敵の陣から己の陣へ、点の間ごとの点）。陣の真ん中が大きく動くまでは、引いたものを使い回す */
function 敵の来る道(b, side, A) {
  const 控 = b.作戦の控え || (b.作戦の控え = {}), 鍵 = [A.T.x, A.T.y, A.O.x, A.O.y].map((v) => Math.round(v / 60)).join(" ");
  if (控[side] && 控[side].鍵 === 鍵) return 控[side].点;
  const 点 = []; let x = A.T.x, y = A.T.y;
  for (const p of 野の道(A.T.x, A.T.y, A.O.x, A.O.y) || [A.O]) {
    const L = Math.hypot(p.x - x, p.y - y) || 1;
    for (let d = 0; d < L; d += 点の間) 点.push({ x: x + (p.x - x) * d / L, y: y + (p.y - y) * d / L });
    x = p.x; y = p.y;
  }
  点.push({ x, y });
  控[side] = { 鍵, 点 };
  return 点;
}

/* 隊を歩ませる所として使えるか（淵・川・堀や、足のほとんど進まぬ地でない） */
function 立てる所か(x, y, 元 = null) {
  if (x < 90 || y < 90 || x > FIELD.w - 90 || y > FIELD.h - 90) return false;
  const t = terrainAt(x, y);
  if (水の地.has(t)) return false;
  if (野の足(t) < 0.2) return false;
  return !(元 && 実の場 && 実の場.渡り && 実の場.渡り.跨ぐ所(元.x, 元.y, x, y) >= 0);     // 元 … 川の同じ側にそろえる
}

/* 待ち受ける所。敵の来る道の、己の陣に近い半分で、川を渡り終えた所か、坂を登りきった所を探す。返すのは { 種, x, y, 向x, 向y（敵の来る向き） }。
   柵を結ってあれば、柵の後ろで待つ（ai.js 柵の後ろで待つ。これまでどおり） */
export function 待つ所(b, side) {
  if ((b.柵 || []).some((s) => s.side === side && !s.破れ)) return { 種: "柵" };
  const A = 軸を取る(b, side); if (!A) return null;
  const 点 = 敵の来る道(b, side, A), n = 点.length, 丈 = Math.round(坂の丈 / 点の間), 退 = 95 * Math.max(1, 倍());
  const 登り = (p, q) => 高低の段(p.x, p.y, q.x, q.y) * (実の場 ? 1 : 4);     // 一で一割の坂。写しの野・賽の野の高さは丘の頂を一とする段なので、その四分の一を一とみなす
  let 良 = null, 越 = 0;                                         // 越 … そこへ出るまでに、己の軍が渡る川の数（小川は半分に数える）
  for (let i = n - 1; i > Math.max(丈, Math.floor(n * 0.5)); i--) {
    const p = 点[i], q = 点[i - 1], 出 = (n - 1 - i) * 点の間;
    let 種 = null, 値 = 0, 岸 = null;
    for (let k = 1; k <= 6; k++) {                              // 水を出て陸に上がる所。幅の狭い川も拾えるよう、細かく見る
      const x = q.x + (p.x - q.x) * k / 6, y = q.y + (p.y - q.y) * k / 6, x0 = q.x + (p.x - q.x) * (k - 1) / 6, y0 = q.y + (p.y - q.y) * (k - 1) / 6, t0 = terrainAt(x0, y0);
      if (水の地.has(t0) && !水の地.has(terrainAt(x, y))) { 種 = t0 === "bridge" ? "橋" : "川"; 値 = t0 === "bridge" ? 1.5 : t0 === "ogawa" ? 1.1 : 1.3; 岸 = { x, y }; }
    }
    const 先 = 越; if (種) 越 += 値 < 1.2 ? 0.5 : 1;
    if (!種) {
      const h = 登り(p, 点[i - 丈]);
      if (h >= 1) { 種 = "丘"; 値 = Math.min(2, h); 岸 = p; }
    }
    if (!種) continue;
    値 -= 出 / A.L * 1.6 + 先 * 0.5;                              // 遠くへ出るほど、着く前に敵に会う。川を渡って出ると、川を背にして戦うことになる
    if (良 && 値 <= 良.値) continue;
    const 前 = 点[Math.max(0, i - 7)], d = Math.hypot(前.x - 岸.x, 前.y - 岸.y) || 1, 向x = (前.x - 岸.x) / d, 向y = (前.y - 岸.y) / d;
    const 後 = 種 === "丘" ? 退 * 0.35 : 退;                     // 川では、水ぎわから少し下がって並ぶ
    良 = { 種, 値, x: 岸.x - 向x * 後, y: 岸.y - 向y * 後, 向x, 向y, 際: { x: 岸.x, y: 岸.y } };
  }
  return 良;
}
/* 待つ所に、いまの並びのまま据えた、隊ごとの持ち場 */
function 待つ席(b, side, 所) {
  const A = 軸を取る(b, side), 大将 = 大将の隊(A.己), 前列 = A.己.length > 1 ? A.己.filter((c) => c !== 大将) : A.己;
  const 前 = 前列.reduce((a, c) => a + A.前(c), 0) / 前列.length, 中 = 前列.reduce((a, c) => a + A.横(c), 0) / 前列.length, 席 = {};
  for (const c of A.己) {
    const f = A.前(c) - 前, s = A.横(c) - 中; let 決 = null;
    for (const k of [1, 0.8, 0.6, 0.4, 0.2, 0]) { for (const 下 of [0, 50, 100, -40]) {
      const x = 所.x + 所.向x * (f - 下) - 所.向y * s * k, y = 所.y + 所.向y * (f - 下) + 所.向x * s * k;
      if (立てる所か(x, y, 所) && !Object.values(席).some((o) => Math.hypot(o.x - x, o.y - y) < 100)) { 決 = { x, y }; break; }
    } if (決) break; }
    席[c.id] = 決 || { x: c.x, y: c.y };
  }
  return 席;
}

/* 伏兵を隠せる所。敵の来る道の脇の、森・林・村のうち、自軍に近い半分にあって、隊が隠れきる所。良い順に、互いに離れたものを返す */
export function 伏せ場ら(b, side, 多くとも = 6) {
  const A = 軸を取る(b, side); if (!A) return [];
  const 点 = 敵の来る道(b, side, A), n = 点.length, k = 倍(), 候 = [];
  /* 隠した隊は軸から外すので、選び直しても所が動かないよう、隠している隊も己の隊に数えてある（作戦の隊ら） */
  for (let y = 升 / 2; y < FIELD.h; y += 升) for (let x = 升 / 2; x < FIELD.w; x += 升) {
    if (!隠れる地.has(terrainAt(x, y)) || !伏せられる地(b, x, y, side)) continue;
    let 近 = Infinity, 何 = 0, 側 = 0;
    for (let i = 1; i < n; i += 2) { const d = Math.hypot(点[i].x - x, 点[i].y - y); if (d < 近) { 近 = d; 何 = i; 側 = Math.sign((点[i].x - 点[i - 1].x) * (y - 点[i].y) - (点[i].y - 点[i - 1].y) * (x - 点[i].x)); } }
    if (近 < 90 || 近 > 420 * k) continue;
    if (A.己.some((c) => !見えぬ(c) && Math.hypot(c.x - x, c.y - y) < 300 * k)) continue;
    let 隠 = 0; for (const dx of [-50, 0, 50]) for (const dy of [-50, 0, 50]) if (隠れる地.has(terrainAt(x + dx, y + dy))) 隠++;
    if (隠 < 7) continue;
    候.push({ x, y, 側: -側, 悪: Math.abs(何 / n - 0.68) * 900 + Math.abs(近 - 200 * k) / k * 0.6 });      // 側 … 己の陣から見て右が正（道は敵から来るので裏返す）
  }
  候.sort((p, q) => p.悪 - q.悪);
  const 出 = [];
  for (const p of 候) { if (出.length >= 多くとも) break; if (出.some((o) => 隔(o, p) < 300 * k)) continue; const t = terrainAt(p.x, p.y); 出.push({ x: p.x, y: p.y, 側: p.側, 種: 地の呼び名(t) }); }
  return 出;
}

/* 選べる作戦の一覧。{ 鍵, 可, 訳（選べないとき）} */
export function 選べる作戦(b, side = "P") {
  if (!軍議の野か(b)) return [];
  const 数 = 作戦の隊ら(b, side).length, 可 = (鍵, 訳) => ({ 鍵, 可: !訳, 訳: 訳 || null });
  return [
    可("正面", 数 ? null : "動かせる隊がいない"),
    可("待ち受け", 待つ所(b, side) ? null : "自陣の近くに、敵の道をさえぎる丘・川・橋がない"),
    可("包む", 数 >= 3 ? null : "三隊いないと選べない"),
    可("伏兵", 数 < 2 ? "二隊いないと選べない" : 伏せ場ら(b, side, 1).length ? null : "敵の来る道のそばに、隠れられる森や村がない"),
  ];
}

/* 伏兵を隠す・戻す */
function 隠す(b, c, 所) {
  const 元 = { x: c.x, y: c.y };
  c.x = 所.x; c.y = 所.y; c.tx = 所.x; c.ty = 所.y; c.wp = null; placeSquads(c, true);
  c.ambush = true; c.revealed = false; c.伏兵無用 = false; c.伏せ場 = null; c.order = "待機";
  return 元;
}
function 戻す(b, c, 元) {
  c.ambush = false; c.revealed = true; c.order = "待機";
  陸に置く(c, 元.x, 元.y); c.tx = c.x; c.ty = c.y;
}
/* 伏兵に使う隊の、おすすめ。総大将と、遊ぶ人の預かる隊（風雲）を除いて、その所にいちばん近い隊 */
export function 伏せる隊ら(b, side) {
  const 隊 = 作戦の隊ら(b, side), 大将 = 大将の隊(隊), 残 = 隊.filter((c) => c !== 大将 && !(b.組下 && b.組下.親 === c.id) && !(b.手勢 && b.手勢.親 === c.id));
  return 残.length ? 残 : [];
}

/* 作戦を決める（布陣のあいだ）。選 … { 隊（伏兵にする隊の id）, 所（隠れる所 { x, y }）, 外（包む側。右 +1・左 −1）, 据えた（その隊はもう隠してある。風雲の
   組下の隊。hitori/gungi.js） }。決めた作戦を返す（選べなければ null）。
   決め直すと、隠した隊はもとの所へ戻る */
export function 作戦を決める(b, side, 鍵, 選 = {}) {
  作戦をやめる(b, side);
  if (!軍議の野か(b) || !(選.据えた || (選べる作戦(b, side).find((r) => r.鍵 === 鍵) || {}).可)) return null;
  const 策 = { 鍵, 始: null, 済: false };
  if (鍵 === "包む") 策.外 = 選.外 || 包む側(b, side);
  if (鍵 === "伏兵" && 選.据えた) { 策.隊 = 選.隊; 策.所 = { x: 選.所.x, y: 選.所.y, 種: 地の呼び名(terrainAt(選.所.x, 選.所.y)) }; 策.場 = [策.所]; }
  else if (鍵 === "伏兵") {
    const 場 = 伏せ場ら(b, side), 候 = 伏せる隊ら(b, side); if (!場.length || !候.length) return null;
    const 所 = 選.所 ? 場.reduce((m, p) => (隔(p, 選.所) < 隔(m, 選.所) ? p : m)) : 場[0];
    const c = 候.find((x) => x.id === 選.隊) || 候.reduce((m, x) => (隔(x, 所) < 隔(m, 所) ? x : m));
    策.場 = 場; 策.所 = 所; 策.隊 = c.id; 策.元 = 隠す(b, c, 所);
  }
  if (鍵 === "待ち受け") 策.待 = 待つ所(b, side);
  (b.作戦 || (b.作戦 = {}))[side] = 策;
  /* 采配の手づくりの伏兵（ai.js 伏兵図）と重ねない */
  (b.伏兵図 || (b.伏兵図 = {}))[side] = "軍議";
  return 策;
}
/* 布陣のあいだに、伏兵の隊を手で動かした。別の森や村の内なら、そこに隠れる。外へ出したら、伏兵の作戦はやめる。やめたなら真を返す */
export function 伏兵を動かした(b, side, c) {
  const 策 = b.作戦 && b.作戦[side]; if (!策 || 策.鍵 !== "伏兵" || 策.隊 !== c.id) return false;
  if (伏せられる地(b, c.x, c.y, side)) { const t = terrainAt(c.x, c.y); 策.所 = { x: c.x, y: c.y, 種: 地の呼び名(t) }; return false; }
  c.ambush = false; c.revealed = true; 策.元 = null; 作戦をやめる(b, side);
  return true;
}
export function 作戦をやめる(b, side) {
  const 策 = b.作戦 && b.作戦[side]; if (!策) return;
  if (策.元 && 策.始 == null) { const c = b.corps.find((x) => x.id === 策.隊); if (c && 見えぬ(c)) 戻す(b, c, 策.元); }
  b.作戦[side] = null;
  if (b.伏兵図 && b.伏兵図[side] === "軍議") delete b.伏兵図[side];
}
/* 望みの所のそばの、隊を立てられる所 */
function そばの所(x, y) {
  for (const r of [0, 60, 120, 180, 240]) for (let i = 0; i < (r ? 8 : 1); i++) { const p = { x: x + r * Math.cos(i * 0.7854), y: y + r * Math.sin(i * 0.7854) }; if (立てる所か(p.x, p.y)) return p; }
  return null;
}
/* 包む作戦で、外の隊が歩く二つの所。一つめは敵の列の端よりも外で、己の陣から少し前（ここで敵を待つ）。二つめはそのまま前へ出た、敵の横。
   敵の端より内を通ると、横へ回る前に敵の正面へ入ってしまう */
const 野の内 = (x, y) => ({ x: Math.max(100, Math.min(FIELD.w - 100, x)), y: Math.max(100, Math.min(FIELD.h - 100, y)) });
/* 敵の横：敵の列の端の隊から、外へ 翼の横 だけ離れた所。O … 測る元、ux・uy … 敵へ向かう向き */
function 敵の横(敵, O, ux, uy, 外, k) {
  const 横 = (p) => ((p.y - O.y) * ux - (p.x - O.x) * uy) * 外, 端 = 敵.reduce((m, e) => (横(e) > 横(m) ? e : m)), p = 野の内(端.x - uy * 外 * 翼の横 * k, 端.y + ux * 外 * 翼の横 * k);
  return { 横: 横(p), 所: そばの所(p.x, p.y) || { x: 端.x, y: 端.y } };
}
function 外の筋(A, c, 外, k) {
  const 二 = 敵の横(A.敵, A.O, A.ux, A.uy, 外, k), 己 = A.横(c) * 外, 辺 = Math.min(己 + 900 * k, Math.max(己 + 翼の外 * k, 二.横)), 前 = A.前(c) + 翼の前 * k;
  const p = 野の内(A.O.x + A.ux * 前 - A.uy * 辺 * 外, A.O.y + A.uy * 前 + A.ux * 辺 * 外);
  return [そばの所(p.x, p.y) || { x: c.x, y: c.y }, 二.所];
}
/* 包む側のおすすめ：外へ出る隊の歩く先の足がよいほう。同じなら、回る道のりが短いほう */
function 包む側(b, side) {
  const A = 軸を取る(b, side); if (!A) return 1;
  const 点 = (外) => { const c = 翼の隊ら(A, 外)[0]; if (!c) return -9; const k = 倍(), [p, q] = 外の筋(A, c, 外, k); let v = 0;
    for (const [a, z] of [[c, p], [p, q]]) for (let i = 1; i <= 4; i++) { const x = a.x + (z.x - a.x) * i / 4, y = a.y + (z.y - a.y) * i / 4; v += 立てる所か(x, y) ? 野の足(terrainAt(x, y)) : -1; }
    return v - (隔(c, p) + 隔(p, q)) / A.L; };
  return 点(1) >= 点(-1) ? 1 : -1;
}
function 翼の隊ら(A, 外) {
  const 大将 = 大将の隊(A.己), 並 = A.己.filter((c) => c !== 大将).sort((p, q) => (A.横(q) - A.横(p)) * 外);
  return 並.slice(0, Math.max(1, Math.round(A.己.length / 翼の割)));
}

/* 包む作戦で外へ出る隊ら（画面に名を出す） */
export const 外へ出る隊ら = (b, side, 外) => { const A = 軸を取る(b, side); return A ? 翼の隊ら(A, 外) : []; };

/* 総大将に作戦を選ばせる（敵。遊ぶ側も、全軍を委ねたときと、風雲で総大将が別にいるときは、総大将が選ぶ）。
   知略の低い将は、考えずに正面から押すことが多い。知略の高い将ほど、地形と兵の数に合う作戦に絞る。
   急ぐ … 寄せ手は待つ作戦を選ばない（風雲。背中越しの合戦は刻の進みが遅く、両軍が待つと、幾分も何も起こらない）。値は仮 */
export function 作戦を選ばせる(b, side, 乱 = Math.random, { 急ぐ, 隠さず } = {}) {
  if (!軍議の野か(b) || (b.作戦 && b.作戦[side])) return null;
  const 隊 = 作戦の隊ら(b, side), 敵 = b.corps.filter((c) => c.side !== side && 立つ(c)); if (!隊.length || !敵.length) return null;
  const 待 = 待つ所(b, side); if (待 && 待.種 === "柵") return null;             // 柵を結った軍は、柵の後ろで待つ（これまでどおり）
  const 将 = (大将の隊(隊).gen) || {}, 知 = 将.wit == null ? 50 : 将.wit, 比 = 隊.reduce((a, c) => a + corpsMen(c), 0) / Math.max(1, 敵.reduce((a, c) => a + corpsMen(c), 0)), 受 = side !== b.attacker;
  const 可 = 選べる作戦(b, side).filter((r) => r.可 && !(隠さず && r.鍵 === "伏兵")).map((r) => r.鍵);
  if (乱() < 0.7 - 知 / 150 || (急ぐ && !受)) return 作戦を決める(b, side, "正面");
  /* 同じ兵・三隊ずつの戦を九つの野で測った勝ちは、寄せ手が 正面四割五分・待ち受け四割七分・包む三割九分・伏兵五割六分、受け手が 四割八分・五割七分・五割二分・
     五割八分。寄せ手が待つのは、兵が少ないときだけ多めにする（両軍が待つと、始まるまでが長い） */
  const 向き = { 正面: 比 >= 1.4 ? 2 : 比 >= 1 ? 1 : 0.5, 待ち受け: 受 ? (比 < 1 ? 2 : 1.3) : 比 < 0.8 ? 0.8 : 0.3, 包む: 比 >= 1.2 ? 1.5 : 比 >= 0.9 ? 1 : 0.7, 伏兵: 受 ? 1.4 : 1 };
  const 重 = 可.map((k) => Math.pow(向き[k], 0.6 + 知 / 60)); let r = 乱() * 重.reduce((a, v) => a + v, 0);
  for (let i = 0; i < 可.length; i++) { r -= 重[i]; if (r <= 0) return 作戦を決める(b, side, 可[i]); }
  return 作戦を決める(b, side, 可[可.length - 1]);
}
/* 遊ぶ側が作戦を決めずに合戦を始めたとき。どの隊も委任のままなら、味方の総大将が、敵と同じ決め方で選ぶ。決めないまま始めると、作戦で動く敵に、
   同じ兵・三隊ずつで五十四戦して八度しか勝てなかった（総大将が後ろに構え、残る二隊で三隊を受ける）。手ずから動かす隊が一つでもあれば、選ばせない。
   伏兵は、遊ぶ人が置いた隊を森へ動かすことになるので、ここでは選ばせない */
export function 任せて始める(b, side = "P", 乱 = Math.random) {
  if (b.作戦 && b.作戦[side]) return null;
  const 隊 = b.corps.filter((c) => c.side === side && 立つ(c));
  return !隊.length || 隊.some((c) => !c.auto) ? null : 作戦を選ばせる(b, side, 乱, { 隠さず: true });
}

/* ------------------------------------------------ 合戦のあいだ */
const 命じる = (b, c, patch) => issueOrder(b, c, patch, { 即: true, 作戦: true });
const 止める = (b, c) => { if (c.order !== "待機" || c.wp) 命じる(b, c, { order: "待機", tx: c.x, ty: c.y }); };
function 歩ませる(b, c, x, y, 令 = "移動") {
  const 道 = 寄せ道を引く(b, c, x, y);
  if (道 === "続行") return;
  if (道) { 命じる(b, c, { order: 令, tx: 道[0].x, ty: 道[0].y, keepPath: true }); c.wp = 道; } else 命じる(b, c, { order: 令, tx: x, ty: y });
}
function 攻める(b, c, e) {
  const d = 隔(c, e) || 1, x = e.x + (c.x - e.x) / d * 38, y = e.y + (c.y - e.y) / d * 38, 道 = 寄せ道を引く(b, c, x, y);
  if (道 === "続行") return;
  if (道) { 命じる(b, c, { order: "接戦", target: e.id, tx: 道[0].x, ty: 道[0].y, keepPath: true }); c.wp = 道; } else 命じる(b, c, { order: "接戦", target: e.id, tx: x, ty: y });
}
/* 並びを崩さずに進む。あいだに川の深みや柵が無ければ真っすぐ、あれば橋や浅瀬へ回る道を辿る（いつも道を引くと、どの隊も同じ街道に
   吸い寄せられて、横に並ばなかった） */
const 進ませる = (b, c, x, y, 令 = "移動") => { if (淵を跨ぐ(c.x, c.y, x, y) || 柵を挟む(c.x, c.y, x, y, c.side)) 歩ませる(b, c, x, y, 令); else { c.道の的 = null; 命じる(b, c, { order: 令, tx: x, ty: y }); } };
/* 作戦から放す。委任なら、このすぐあとの采配（battleAI）が下知する。手ずからの隊は、敵に攻めかかっているのでなければ、その場で待つ */
function 放す(b, c) {
  if (!c.作戦中) return;
  if (c.side === "P" && !c.auto && !噛む(c) && c.order !== "接戦") 止める(b, c);
  c.作戦中 = false; c.道の的 = null;
}
function 近い敵(敵, c) { let 良 = null, d = Infinity; for (const e of 敵) { const v = 隔(e, c); if (v < d) { d = v; 良 = e; } } return { e: 良, d }; }

function 作戦を始める(b, side, 策) {
  策.始 = b.t; 策.段 = 0; 策.印 = {};
  const A = 軸を取る(b, side); if (!A) { 策.済 = true; return; }
  const 出る = (c) => { c.作戦中 = true; 策.印[c.id] = { x: c.x, y: c.y }; };
  if (策.鍵 === "伏兵") {
    const c = b.corps.find((x) => x.id === 策.隊);
    if (!c || !見えぬ(c) || !伏せられる地(b, c.x, c.y, side)) 策.隊 = null;        // 決めたあとで森から動かした
  }
  if (策.鍵 === "待ち受け") {
    策.待 = 待つ所(b, side); if (!策.待 || 策.待.種 === "柵") { 策.済 = true; return; }   // 柵の後ろで待つのは、ai.js 柵の後ろで待つ の受け持ち
    策.席 = 待つ席(b, side, 策.待);
  }
  if (策.鍵 === "包む") 策.翼 = 翼の隊ら(A, 策.外).map((c) => c.id);
  策.軸 = { ux: A.ux, uy: A.uy, L: A.L };
  for (const c of A.己) 出る(c);
}

const 済ます = (b, 策, 隊) => { for (const c of 隊) 放す(b, c); 策.済 = true; };
/* 待っても敵が来なかったとき。寄せ手は、委ねた隊がそろって寄せる（正面 の動きに替える。伏せていた隊も森を出る）。受け手の隊と手ずからの隊は、ここで放す。
   はじめは隊ごとの采配に戻していたが、伏せた隊が森に残ったまま、ほかの隊だけが順に当たって、寄せ手の伏兵は二十三戦して一度も勝てなかった */
function 寄せに移る(b, 策, 隊) {
  const side = 隊[0].side, 行く = side === b.attacker ? 隊.filter((c) => side !== "P" || c.auto) : [];
  for (const c of 隊) if (!行く.includes(c)) 放す(b, c);
  for (const c of 行く) 伏せを出る(b, c);
  const A = 行く.length ? 軸を取る(b, side) : null; if (!A) return 済ます(b, 策, 行く);
  const 前 = (c) => c.x * A.ux + c.y * A.uy, 後 = Math.min(...行く.map(前));
  策.転 = "正面"; 策.軸 = { ux: A.ux, uy: A.uy, L: A.L }; 策.段 = 0; 策.始 = b.t; 策.印 = {};
  /* 前に出ている隊（伏せていた隊など）は、いちばん後ろの隊と並ぶ所から歩き始めたものとして数える。ほかの隊が追いつくのを待ってから進む */
  for (const c of 行く) { const 差 = 前(c) - 後; 策.印[c.id] = { x: c.x - A.ux * 差, y: c.y - A.uy * 差 }; }
}
/* そろって攻めかかる。的は近い敵から選び、味方の隊が向かっている敵は後に回す（みなが一つの隊に集まらないように）。槍を合わせたか、間近まで来たか、
   四十秒が過ぎた隊から放す。手ずからの隊（待 が真のとき）は、ここで放して、次の下知を待たせる */
function そろって攻める(b, 策, 隊, 敵, k, 待) {
  const 数 = new Map();
  for (const c of [...隊].sort((p, q) => 近い敵(敵, p).d - 近い敵(敵, q).d)) {
    const 的 = 敵.reduce((m, e) => { const v = 隔(e, c) + (数.get(e) || 0) * 260 * k - (噛む(e) ? 120 * k : 0); return !m || v < m.v ? { e, v } : m; }, null);
    if (的) 数.set(的.e, (数.get(的.e) || 0) + 1);
    if (!的 || (待 && c.side === "P" && !c.auto) || 噛む(c) || 近い敵(敵, c).d < 170 * Math.min(1, k) || b.t - 策.突 > 40) 放す(b, c); else 攻める(b, c, 的.e);
  }
}
const 整った = (c) => { const l = c.squads.filter((q) => q.men > 0); return (c.fatigue || 0) < 8 && l.reduce((a, q) => a + q.cohesion, 0) > 82 * l.length; };
/* 総大将の隊も列に残して戦わせる（ai.js 総大将の身の置きどころ）。全軍で押すとき（「正面から押す」と、待ちきれずに寄せる軍）、「片側から包む」で
   正面に残る隊が総大将のほかに一隊だけのとき（二隊で受け止める）と、待ち受けと伏兵で敵を受ける受け手の軍で、受け止める隊が総大将のほかに二隊まで
   （伏せた隊は数えない）のとき。
   下がらせると、放したとたんに総大将の隊だけが敵の目の前で背を向けて五百歩ほど後ろへ戻り、三隊の軍なら二隊で（隊を一つ分ける作戦では一隊で）
   敵の全軍を受けることになった（同じ兵の戦で、守る側の「正面から押す」の勝ちは二割六分、「待ち受ける」は三割六分だった）。
   大きな軍の総大将と、寄せ手が待つあいだに敵のほうから攻めて来たときの総大将は、常のとおり後ろに構える（寄せ手にも掛けると、待つ作戦が七割勝った） */
const 列に残す = (列) => { for (const c of 列) if (c.gen.lord && (c.side !== "P" || c.auto)) c.前に立つ = true; };
const 受け手の小勢 = (b, side, 伏せた) => side !== b.attacker && b.corps.filter((c) => c.side === side && 立つ(c) && !c.detach && !c.gen.lord && c.id !== 伏せた).length <= 2;
/* 敵が寄せて来るか：この十秒で、いちばん近い敵との間が詰まったか（動かずに待つ隊で見る） */
function 来るか(策, t, 間, k) { if (!策.見 || t - 策.見.t >= 10) { const 詰 = 策.見 ? 策.見.間 - 間 : 0; 策.来る = 詰 > 90 * k; if (詰 > 40 * k) 策.来た = t; 策.見 = { t, 間 }; } return !!策.来る; }
/* 待つ限りが過ぎたか。敵が寄せて来る最中（この四十五秒の内に一度でも間が詰まった。川や坂では足が鈍るので、わずかな詰まりでも数える。敵は手前で
   足を止めて息を整えることもある）なら、待つ延べ までは持ち場で受ける。
   はじめは限りで必ず放していた。七十五秒待ってから寄せて来る寄せ手の着く刻と、受け手の限りの百三十秒がちょうど重なり、受け手は敵を五百歩先に見ながら
   持ち場を解いて、二十四戦して二十二度負けた */
function 待ちきった(b, 策, 隊, 残, 敵, k) {
  const t = b.t - 策.始, 限 = 限り(b, 隊[0].side);
  if (残.length) 来るか(策, t, Math.min(...残.map((c) => 近い敵(敵, c).d)), k);
  return t > 限 && (策.来た == null || t - 策.来た > 45 || t > 限 + 待つ延べ);
}
function 正面を進める(b, 策, 隊, 敵, k) {
  const { ux, uy, L } = 策.軸, 進み = (c) => (c.x - 策.印[c.id].x) * ux + (c.y - 策.印[c.id].y) * uy, 近 = Math.min(...隊.map((c) => 近い敵(敵, c).d)), 噛 = 隊.some((c) => 噛む(c));
  if (策.段 === 0 && (噛 || 近 < 正面の放ち * k || b.t - 策.始 > 正面の限り)) { 策.段 = 1; 策.整 = b.t; }
  if (策.段 === 1) {
    /* 敵の前で足を止め、遅れた隊が並び、息と隊列が整うのを待って、そろって攻めかかる。敵も寄せて来るときや、正面の整え が過ぎたときは待たない。
       はじめは並びさえすればすぐ攻めかかっていて、槍を合わせるときの隊列が五十七、疲れが三十三（待つ側は八十八と三）と、歩いてきた疲れのまま当たっていた */
    const 軸の = (c) => c.x * ux + c.y * uy, 先 = Math.max(...隊.map(軸の));
    if (噛 || 近 < 330 * k || b.t - 策.整 > 正面の整え || 隊.every((c) => 先 - 軸の(c) < 110 * k && 整った(c))) { 策.段 = 2; 策.突 = b.t; }
    else for (const c of 隊) { const 遅 = 先 - 軸の(c); if (遅 < 70 * k) 止める(b, c); else 進ませる(b, c, c.x + ux * 遅, c.y + uy * 遅, "前進"); }
  }
  if (策.段 === 2) {
    列に残す(隊);
    そろって攻める(b, 策, 隊, 敵, k, true); if (!隊.some((c) => c.作戦中)) 策.済 = true;
  }
  if (策.段) return;
  /* 足並みをそろえる。いちばん遅れた隊より 百二十歩 先へ出た隊は、追いつくのを待つ（一隊が川などで止まったままなら、待つのは合わせて二十五秒まで） */
  const 遅 = Math.min(...隊.map(進み));
  for (const c of 隊) {
    const p = 策.印[c.id], 先 = 進み(c) - 遅;
    if (先 > (p.待 ? 60 : 120) * k && (p.待った || 0) < 25) { p.待 = true; p.待った = (p.待った || 0) + 0.6; 止める(b, c); continue; }
    p.待 = false;
    /* 己の筋（はじめの所から真っすぐ前）の、五百歩ほど先へ。川のあるあいだは、渡り終えた先へ */
    let 前 = 進み(c) + 500 * k; const 所 = (d) => ({ x: Math.max(90, Math.min(FIELD.w - 90, p.x + ux * d)), y: Math.max(90, Math.min(FIELD.h - 90, p.y + uy * d)) });
    for (let n = 0; n < 4 && 前 < L && !立てる所か(所(前).x, 所(前).y); n++) 前 += 120;
    const q = 所(Math.min(L, 前)); 進ませる(b, c, q.x, q.y, "前進");
  }
}
function 待ち受けを進める(b, 策, 隊, 敵, k) {
  if (隊.some((c) => 噛む(c) || 近い敵(敵, c).d < 引き付け * Math.min(1.2, k))) { if (受け手の小勢(b, 隊[0].side)) 列に残す(隊); return 済ます(b, 策, 隊); }
  if (待ちきった(b, 策, 隊, 隊, 敵, k)) return 寄せに移る(b, 策, 隊);
  for (const c of 隊) {
    const s = 策.席[c.id];
    if (隔(c, s) > 50) 歩ませる(b, c, s.x, s.y); else { 止める(b, c); c.faceTo = Math.atan2(策.待.向y, 策.待.向x); }
  }
}
/* 包む。段〇：外の隊が敵の列の端より外へ出て、正面の隊は待つ。敵が寄せて来れば、正面の隊が受け止めるところへ、外の隊が横から攻めかかる（段二）。
   段一：敵が来なければ、外の隊は敵の横へ回り、正面の隊は間を詰めて敵を引き付ける。横へ着いたら、そろって攻めかかる（段二） */
function 包みを進める(b, 策, 隊, 敵, k) {
  const 翼 = 隊.filter((c) => 策.翼.includes(c.id)), 正 = 隊.filter((c) => !策.翼.includes(c.id)), t = b.t - 策.始, { ux, uy, L } = 策.軸;
  const 全正 = b.corps.filter((c) => 策.印[c.id] && !策.翼.includes(c.id) && 立つ(c)), 噛 = 全正.some((c) => 噛む(c)), 間 = 全正.length ? Math.min(...全正.map((c) => 近い敵(敵, c).d)) : Infinity;
  来るか(策, t, 間, k);                                                 // 正面の隊が動かない段〇で見る
  if (!翼.length && 策.段 < 2) { for (const c of 正) 放す(b, c); 策.済 = true; return; }
  const 突く = () => { 策.段 = 2; 策.突 = b.t; if (正.filter((c) => !c.gen.lord).length < 2) 列に残す(正); }, 翼の敵 = Math.min(Infinity, ...翼.map((c) => 近い敵(敵, c).d));
  if (策.段 === 0) {
    if (!策.筋) { const A = 軸を取る(b, 隊[0].side); 策.筋 = {}; for (const c of 翼) 策.筋[c.id] = 外の筋(A, c, 策.外, k); }
    const 着 = 翼.every((c) => 隔(c, 策.筋[c.id][0]) < 60);
    if (噛 || 間 < 待つ放ち * k || 翼の敵 < 240 * k) 突く();
    else if (!策.来る && t > (隊[0].side === b.attacker ? 翼の待ち : 寄せ手の待つ限り + 20) && (着 || t > 90)) 策.段 = 1;
    else { for (const c of 翼) { const p = 策.筋[c.id][0]; if (隔(c, p) > 60) 進ませる(b, c, p.x, p.y); else { 止める(b, c); c.faceTo = Math.atan2(uy, ux); } } for (const c of 正) 止める(b, c); }
  }
  if (策.段 === 1) {
    if (噛 || 間 < 待つ放ち * k || 翼の敵 < 260 * k || 翼.some((c) => 隔(c, 策.筋[c.id][1]) < 140 * k) || t > 190) 突く();
    else {
      const q = 敵の横(敵, 策.印[翼[0].id], ux, uy, 策.外, k).所;           // 敵が動けば、横の所も動く
      翼.forEach((c, i) => { const 筋 = 策.筋[c.id]; if (隔(q, 筋[1]) > 150 * k) 筋[1] = q; 歩ませる(b, c, 筋[1].x + ux * 110 * i, 筋[1].y + uy * 110 * i); });
      for (const c of 正) if (近い敵(敵, c).d < 正面の詰め * k) 止める(b, c); else { const p = 策.印[c.id], f = Math.min(L, (c.x - p.x) * ux + (c.y - p.y) * uy + 400 * k), q = そばの所(p.x + ux * f, p.y + uy * f); if (q) 進ませる(b, c, q.x, q.y, "前進"); else 止める(b, c); }
    }
  }
  if (策.段 === 2) {
    /* 外の隊は、正面の隊と槍を合わせている敵を先に狙う。正面の隊は、敵が寄せて来たのなら持ち場で受け（采配へ戻す）、来ないのなら、そろって攻めかかる */
    for (const c of 翼) { const 的 = [...敵].sort((p, q) => (噛む(q) - 噛む(p)) || 隔(p, c) - 隔(q, c))[0];
      if (!的 || 噛む(c) || 近い敵(敵, c).d < 170 * Math.min(1, k) || b.t - 策.突 > 60) 放す(b, c); else 攻める(b, c, 的); }
    if (!策.詰めた) for (const c of 正) 放す(b, c); else そろって攻める(b, 策, 正, 敵, k, false);
  } else if (策.段 === 1) 策.詰めた = true;
  if (!隊.some((c) => c.作戦中)) 策.済 = true;
}
function 伏兵を進める(b, 策, 隊, 敵, k) {
  const 伏 = 隊.find((c) => c.id === 策.隊) || null, 残 = 隊.filter((c) => c !== 伏), t = b.t - 策.始;
  const 全残 = b.corps.filter((c) => 策.印[c.id] && c.id !== 策.隊), 噛 = 全残.some((c) => 立つ(c) && 噛む(c)), 遅い = 待ちきった(b, 策, 隊, 残, 敵, k);
  if (伏) {
    const n = 近い敵(敵, 伏);
    if (!見えぬ(伏) || 噛む(伏) || n.d < 伏せの放ち * Math.min(1.3, k) || 噛 || (遅い && n.d < 700 * k)) {
      /* 飛び出す。姿を見せて寄せ、すぐに百五十歩まで寄れば、敵の士気と隊列を削る（corps.js 伏せを出る・engine.js 伏兵の段） */
      const 的 = n.d < 700 * k ? n.e : 近い敵(敵.filter(噛む), 伏).e;       // 敵が隠れ場を遠く素通りして残りの隊に当たったら、その後ろへ出る
      if (的) { 伏せを出る(b, 伏); 攻める(b, 伏, 的); }
      放す(b, 伏); 策.出 = b.t;
    } else 伏.作戦中 = true;
  }
  const 寄った = 残.some((c) => 近い敵(敵, c).d < 待つ放ち * k);
  if ((策.出 != null || 噛 || 寄った) && 受け手の小勢(b, 隊[0].side, 策.隊)) 列に残す(残);
  if (策.出 != null && !噛 && b.t - 策.出 < 60) {
    /* 伏兵が出たら、残りも寄せる（采配に戻すと、受け手の隊は持ち場を守ったままで、伏兵だけが囲まれた） */
    const 伏2 = b.corps.find((c) => c.id === 策.隊);
    for (const c of 残) {
      const 的 = [...敵].sort((p, q) => (噛む(q) - 噛む(p)) || 隔(p, 伏2 || c) - 隔(q, 伏2 || c))[0];
      if (!的 || 噛む(c) || 近い敵(敵, c).d < 200 * Math.min(1, k)) 放す(b, c); else 攻める(b, c, 的);
    }
  } else if (策.出 != null || !策.隊 || 噛 || 寄った) for (const c of 残) 放す(b, c);
  else if (遅い && 隊[0].side === b.attacker) return 寄せに移る(b, 策, 隊);
  else for (const c of 残) if (遅い) 放す(b, c); else 止める(b, c);            // 受け手は、待ちきっても、伏せた隊だけは森で敵を待ち続ける
  if (!隊.some((c) => c.作戦中)) 策.済 = true;
}
const 進め方 = { 正面: 正面を進める, 待ち受け: 待ち受けを進める, 包む: 包みを進める, 伏兵: 伏兵を進める };

/* 采配の直前に呼ぶ（engine.js）。はじめの動きが済むまで、作戦の隊を動かす */
export function 作戦を進める(b) {
  if (!b.作戦) return;
  setAiIssuing(true);
  for (const side of ["P", "E"]) {
    const 策 = b.作戦[side]; if (!策 || 策.済) continue;
    if (策.始 == null) 作戦を始める(b, side, 策);
    if (策.済) continue;
    for (const c of b.corps) if (c.作戦中 && c.side === side && !立つ(c)) c.作戦中 = false;
    const 隊 = b.corps.filter((c) => c.side === side && c.作戦中), 敵 = b.corps.filter((c) => c.side !== side && 立つ(c) && !見えぬ(c) && !c.日和見);
    if (!隊.length) { 策.済 = true; continue; }
    if (!敵.length) { 済ます(b, 策, 隊); continue; }
    進め方[策.転 || 策.鍵](b, 策, 隊, 敵, 倍());
  }
  setAiIssuing(false);
}

/* 布陣の画面に重ねる絵。輪（隠れる所。選んだ所は 選 が真）と、破線（隊の行く先）。描くのは draw.js 標識を描く */
export function 作戦の絵(b, side = "P") {
  const 策 = b.作戦 && b.作戦[side], A = 策 && 軸を取る(b, side); if (!A) return null;
  const k = 倍(), 線 = [], 輪 = [], 名 = [];
  const 先 = (c, x, y) => { const 道 = 隔(c, { x, y }) > 40 ? 野の道(c.x, c.y, x, y) : null; 線.push([{ x: c.x, y: c.y }, ...(道 && 道.length ? 道.map((p) => ({ x: p.x, y: p.y })) : [{ x, y }])]); };
  if (策.鍵 === "正面") for (const c of A.己) 線.push([{ x: c.x, y: c.y }, { x: c.x + A.ux * A.L * 0.42, y: c.y + A.uy * A.L * 0.42 }]);
  if (策.鍵 === "待ち受け" && 策.待 && 策.待.種 !== "柵") { const 席 = 待つ席(b, side, 待つ所(b, side) || 策.待); for (const c of A.己) 先(c, 席[c.id].x, 席[c.id].y); 名.push({ x: 策.待.際.x, y: 策.待.際.y, 文: `ここで待つ（${策.待.種}）` }); }
  if (策.鍵 === "包む") for (const c of 翼の隊ら(A, 策.外)) {
    const [p, q] = 外の筋(A, c, 策.外, k), e = 近い敵(A.敵, q).e;
    線.push([{ x: c.x, y: c.y }, p, q, { x: e.x + (q.x - e.x) * 0.35, y: e.y + (q.y - e.y) * 0.35 }]);
  }
  if (策.鍵 === "伏兵") { for (const p of 策.場) 輪.push({ x: p.x, y: p.y, r: 70 * Math.max(1, k), 選: p === 策.所 || 隔(p, 策.所) < 1, 種: p.種 }); 線.push(敵の来る道(b, side, A).filter((_, i, a) => i % 4 === 0 || i === a.length - 1)); 線[線.length - 1].敵 = true; }
  return { 線, 輪, 名 };
}
