/* 柵（GDD 8.12）。線の障害物。

   遊ぶ人の申し出：「全モードでの合戦に柵の導入をするとともに、長篠の戦いを合戦モードに
   新たに入れたい」「敵兵や障害物への当たり判定をリアルなかたちにしていきたい」。

   柵は、丸太を立てて横木を渡しただけの、幅のない線である。城の塀（castleMap.js）とは
   違い、野のどこにでも引け、斬り壊せば抜けられ、壊されるまでは敵の隊を通さない。
   長篠の馬防柵は、武田の騎馬を止め、柵の内の鉄砲に撃たせるためのものであった。

   決まり（値は仮）
   ・柵は線分の集まり。厚みは八歩（盤の判じのため。見た目は杭の列）。
   ・長い柵は八十歩ごとの「片」に分けて持つ（結った一筋は 線 の番で束ねる）。斬り壊すのは片ごと
     なので、長い柵でも取り付いた所だけが破れて口が開く（一筋まるごとの耐久にすると、二千歩の
     馬防柵は誰にも破れない）。
   ・耐久は片の長さに比例（一歩あたり六）。敵の組が際に取り付いて斬り壊す。
     槍の組がいちばん速く（一人あたり毎秒〇.〇四）、弓〇.四、騎馬〇.三、鉄砲〇.二の倍。
     噛み合っている組は三割の速さでしか壊せない。耐久が尽きれば「破れた柵」になり、
     誰でも通れる（足は六掛け）。
   ・結った側（c.side が柵の side）の隊・組は、破れていなくても越えられる（足は三.五掛け、
     TERRAIN.saku）。崩れた隊（routed）も乗り越える。それ以外の隊（代表点）も組も、
     破れていない柵は越えられない。騎馬も徒も同じである（はじめは徒だけ遅い足で越せる
     案だったが、八歩の厚みを二割の足で抜けるのに一秒余りしか掛からず、柵が無いも同然
     になるので、壊すか虎口（柵の切れ目）を回るかに絞った）。
   ・突撃している隊の騎馬の組が破れていない敵の柵に当たれば、突撃は止む（chargeT を
     〇へ）。当たった組は隊列が十削れる。隊ごとに一度だけ記す（「〜隊の突撃は柵に阻まれた」）。
   ・柵越しの斬り合い。組と相手の組を結ぶ線が破れていない柵を跨ぐなら、柵の外から
     斬り込む側の損の与えは半分、柵の内から突く側は一割五分増し。矢玉は遮らない
     （柵は塀ではない。長篠の鉄砲はまさに柵越しに撃った）。
   ・道さがし（route.js）は、破れていない柵の升を通りにくさ三十として避け、虎口を回る。
     軍師（ai.js）は、柵を挟むなら水を挟むときと同じく、遠回りでも道を引く。
   ・柵の守り（下の 柵の守りを見る）。己の側の柵が残っているあいだ、委ねた隊も敵の受け手の隊も、柵の後ろに並んで待つ。
   ・結う。布陣のあいだ、受け手（b.attacker でない側）だけが結える。結える長さは兵の数
     ÷十二歩（二千の兵で百六十六歩。値は仮）。盤を二度押して線を引く（ui/BattleScreen.jsx）。
     敵が受け手なら、軍師が兵二千以上かつ鉄砲の割一割五分以上のとき、隊の前に虎口を
     空けた柵を結う（下の 受け手の柵を結う）。筋書きの一戦（関ヶ原など）は布陣のとおり
     （b.柵 に書かれたもの）だけ。

   ・金で結う（キャンペーン）。遊ぶ人の申し出：「キャンペーンで柵を設置する方法として、合戦前に金銭を
     使って開戦前に設置できるように工夫して導入してください」。b.柵の銭 = { 蔵 }（ui/MapScreen.jsx が
     盤を組むときに持たせる）があれば、遊ぶ側の柵は一歩一貫。結える長さは、兵の数÷十二歩と、
     蔵の金で買える長さの、短いほう。出陣前の問い（ui/Shutsujin.jsx）でまとめて用意し、布陣の画面で
     足し引きできる。開戦までは出し入れ自由で、開戦（柵を締める）で費えが決まる。払いは戦のあと
     （ui/MapScreen.jsx finishBattle）。盤の印で「寄せ手」でも、城へ寄せるのでない戦（街道の行き合い・
     囲みを衝く・城下で迎え撃つ）では結える（長篠も、囲みを救いに出た側が結った）。

   一覧はこの綴りの中に一つだけ持つ（castleMap.js の MAP と同じ作り）。盤を組むたびに
   createBattle（engine.js）が 柵を解く／柵を置く で据え直す。b.柵 は同じ配列を指す。 */
import { FIELD, TERRAIN, terrainAt, 地形を改めた, 線の障りを据える } from "./field.js";
import { 回り道の延び, 道のりの図 } from "./route.js";

export const 柵の厚 = 8;              // 歩。盤の判じの帯の厚み
export const 一歩の耐久 = 6;          // 長さ一歩あたりの耐久
export const 結う歩の割 = 12;         // 兵の数 ÷ これ ＝ 結える長さ（歩）
export const 一歩の費え = 1;         // 貫。キャンペーンで遊ぶ側が払う（b.柵の銭 があるとき）。はじめは〇.五貫。柵の後ろで待つようになって効き目が大きくなったので、遊ぶ人へ伺って倍にした
export const 斬る率 = { yari: 1.0, yumi: 0.4, kiba: 0.3, teppo: 0.2 };   // 兵科ごとの壊す速さの倍
export const 一人の斬り = 0.04;       // 一人が一秒に削る耐久
export const 取り付く間 = 12;         // 柵の芯からこの歩数の内の組が壊せる
export const 柵越しの攻め = 0.5, 柵内の突き = 1.15;
export const 阻まれの削れ = 10;
export const 片の長さ = 80;           // 歩。これより長い柵は片に分ける

let 柵 = [];
let 線の番 = 0;

function 片にする(s) {
  const 長 = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
  const h = 柵の厚 / 2 + 0.5;
  const 線 = s.線 != null ? s.線 : ++線の番;
  if (s.線 != null && s.線 > 線の番) 線の番 = s.線;
  const n = s.片 ? 1 : Math.max(1, Math.ceil(長 / 片の長さ));     // 読み戻した片（片: true）は分けない
  const 片ら = [];
  for (let i = 0; i < n; i++) {
    const x0 = s.x0 + (s.x1 - s.x0) * i / n, y0 = s.y0 + (s.y1 - s.y0) * i / n;
    const x1 = s.x0 + (s.x1 - s.x0) * (i + 1) / n, y1 = s.y0 + (s.y1 - s.y0) * (i + 1) / n;
    const 片長 = 長 / n;
    片ら.push({
      x0, y0, x1, y1, side: s.side || "E", 長: 片長, 線, 片: true,
      耐久の初め: s.耐久の初め != null ? s.耐久の初め : (s.耐久 != null ? s.耐久 : 片長 * 一歩の耐久),
      耐久: s.耐久 != null ? s.耐久 : 片長 * 一歩の耐久,
      破れ: !!s.破れ, 済: !!s.済,                 // 済 … 費えの決まった柵（柵を締める）。布陣に戻っても外せない
      bx0: Math.min(x0, x1) - h, bx1: Math.max(x0, x1) + h,
      by0: Math.min(y0, y1) - h, by1: Math.max(y0, y1) + h,
    });
  }
  return 片ら;
}

/* 点から線分までの隔たりの二乗 */
function 隔二(s, x, y) {
  const vx = s.x1 - s.x0, vy = s.y1 - s.y0;
  const L2 = vx * vx + vy * vy;
  let t = L2 > 0 ? ((x - s.x0) * vx + (y - s.y0) * vy) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = s.x0 + vx * t - x, dy = s.y0 + vy * t - y;
  return dx * dx + dy * dy;
}
const 当たる = (s, x, y) => x >= s.bx0 && x <= s.bx1 && y >= s.by0 && y <= s.by1 && 隔二(s, x, y) <= (柵の厚 / 2) * (柵の厚 / 2);

export function 柵の一覧() { return 柵; }
export function 柵を解く() { if (柵.length) { 柵 = []; 地形を改めた(); } }
/* 一覧を据える。b.柵 と同じ配列を使い続ける（中の線分は整えて置き換える） */
export function 柵を置く(list) {
  const arr = list || [];
  const 片ら = [];
  for (const s of arr) 片ら.push(...片にする(s));
  arr.length = 0; arr.push(...片ら);
  柵 = arr;
  地形を改めた();
  return 柵;
}
/* 一筋を足す。片に分けて入れる。返すのは片の並び */
export function 柵を足す(list, side, x0, y0, x1, y1, 覚 = {}) {
  const 片ら = 片にする({ x0, y0, x1, y1, side, ...覚 });
  list.push(...片ら);
  if (list === 柵) 地形を改めた(); else 柵を置く(list);
  return 片ら;
}
/* 一片を外す */
export function 柵を外す(list, s) {
  const i = list.indexOf(s);
  if (i >= 0) { list.splice(i, 1); 地形を改めた(); }
}
/* 一筋（同じ 線 の片みな）を外す */
export function 柵の線を外す(list, 線) {
  let n = 0;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].線 === 線) { list.splice(i, 1); n++; }
  if (n) 地形を改めた();
  return n;
}

/* 地の判じ（field.js terrainAt が初めに呼ぶ）。破れていなければ "saku"、破れていれば "sakuyabure" */
export function 柵の地(x, y) {
  for (let i = 0; i < 柵.length; i++) { const s = 柵[i]; if (当たる(s, x, y)) return s.破れ ? "sakuyabure" : "saku"; }
  return null;
}
線の障りを据える(柵の地);

/* その点に掛かる柵（破れているものも） */
export function 柵を引く(x, y) {
  for (let i = 0; i < 柵.length; i++) if (当たる(柵[i], x, y)) return 柵[i];
  return null;
}

/* 二点を結ぶ線が、破れていない柵を跨ぐか。跨ぐならその柵を返す。
   side を与えれば、その側の結った柵は跨いでも数えない（己の柵は越せる） */
function 交わる(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}
export function 柵を挟む(x0, y0, x1, y1, side = null) {
  if (!柵.length) return null;
  const lx0 = Math.min(x0, x1) - 柵の厚, lx1 = Math.max(x0, x1) + 柵の厚;
  const ly0 = Math.min(y0, y1) - 柵の厚, ly1 = Math.max(y0, y1) + 柵の厚;
  for (let i = 0; i < 柵.length; i++) {
    const s = 柵[i];
    if (s.破れ || (side && s.side === side)) continue;
    if (s.bx1 < lx0 || s.bx0 > lx1 || s.by1 < ly0 || s.by0 > ly1) continue;
    if (交わる(x0, y0, x1, y1, s.x0, s.y0, s.x1, s.y1)) return s;
    // 端が帯の中にあるときも跨いだものとする
    if (当たる(s, x1, y1) || 当たる(s, x0, y0)) return s;
  }
  return null;
}

/* 隊（c）や組（q）がその点を踏めるか。破れていない敵の柵は踏めない。
   結った側と崩れた隊は越えられる（上の決まり） */
export function 柵を踏めるか(c, x, y) {
  if (!柵.length || !c) return true;
  const s = 柵を引く(x, y);
  if (!s || s.破れ) return true;
  if (s.side === c.side || c.routed) return true;
  return false;
}

/* 突撃している隊の騎馬の組が、破れていない敵の柵に当たった。
   突撃は止み、組の隊列が削れる。隊ごとに一度だけ記す。engine.js の組の足の段が呼ぶ */
export function 突撃を阻む(b, c, q, s) {
  if (!(c.chargeT > 0)) return false;
  c.chargeT = 0; c.突撃経過 = 0;
  if (c.order === "突撃") c.order = "接戦";
  /* 馬が柵の前で棹立つ。徒は足を止めるだけ。組を指して呼ばれればその組、代表点が当たったときは
     柵から六十歩の内の騎馬の組みな（突撃の組は代表点に遅れて付いて来る） */
  if (q) { if (q.type === "kiba") q.cohesion = Math.max(0, q.cohesion - 阻まれの削れ); }
  else for (const o of c.squads) if (o.men > 0 && o.type === "kiba" && 隔二(s, o.x, o.y) < 60 * 60) o.cohesion = Math.max(0, o.cohesion - 阻まれの削れ);
  if (!q) q = c.squads.find((o) => o.men > 0) || { x: c.x, y: c.y };
  if (c.柵に阻まれた == null || b.t - c.柵に阻まれた > 30) {
    c.柵に阻まれた = b.t;
    if (c.side === "P" || c.seen) b.log.push({ t: b.t, text: `${c.gen.name}隊の突撃は柵に阻まれた。` });
    if (b.fx && b.fx.length < 200) b.fx.push({ k: "dust", x: q.x, y: q.y, t: 0, life: 1.4, r0: 9 });
  }
  return true;
}

/* 柵越しの斬り合いの倍（attacker の組 q が相手の組 e を突く）。
   跨いでいなければ一。柵の外から斬り込む側は半分、柵の内から突く側は一割五分増し */
export function 柵越しの倍(c, q, e) {
  if (!柵.length) return 1;
  const s = 柵を挟む(q.x, q.y, e.x, e.y);
  if (!s) return 1;
  return s.side === c.side ? 柵内の突き : 柵越しの攻め;
}

/* 柵を斬り壊す。毎刻 stepBattle が呼ぶ。破れていない柵の際（取り付く間）にいる敵の組が、
   兵の数と兵科に応じて耐久を削る。尽きれば破れる */
export function 柵を斬る(b, alive, dt) {
  if (!柵.length) return;
  for (const s of 柵) {
    if (s.破れ) continue;
    let 削 = 0, 誰 = null;
    for (const c of alive) {
      if (c.side === s.side || c.routed || c.withdraw) continue;
      if (c.x < s.bx0 - 600 || c.x > s.bx1 + 600 || c.y < s.by0 - 600 || c.y > s.by1 + 600) continue;
      for (const q of c.squads) {
        if (q.men <= 0) continue;
        if (q.x < s.bx0 - 取り付く間 || q.x > s.bx1 + 取り付く間 || q.y < s.by0 - 取り付く間 || q.y > s.by1 + 取り付く間) continue;
        if (隔二(s, q.x, q.y) > (柵の厚 / 2 + 取り付く間) ** 2) continue;
        削 += q.men * (斬る率[q.type] || 0.5) * 一人の斬り * (q.engaged ? 0.3 : 1);
        if (!誰) 誰 = c;
      }
    }
    if (削 <= 0) continue;
    s.耐久 -= 削 * dt;
    if (s.耐久 <= 0) {
      s.耐久 = 0; s.破れ = true;
      地形を改めた();
      if (誰 && (誰.side === "P" || 誰.seen || s.side === "P")) b.log.push({ t: b.t, text: `${誰.gen.name}隊が柵を破った。` });
      if (b.fx && b.fx.length < 200) b.fx.push({ k: "dust", x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, t: 0, life: 1.6, r0: 12 });
    }
  }
}

/* 結える長さ（歩）。受け手の兵の数 ÷ 結う歩の割 */
export function 結える長さ(b, side) {
  let men = 0;
  for (const c of b.corps) if (c.side === side && !c.dead && !c.destroyed) for (const q of c.squads) men += Math.max(0, q.men);
  const 人手 = Math.floor(men / 結う歩の割);
  return side === "P" && b.柵の銭 ? Math.min(人手, Math.floor(b.柵の銭.蔵 / 一歩の費え)) : 人手;
}
export function 結った長さ(list, side) {
  let L = 0;
  for (const s of list || []) if (s.side === side) L += s.長;
  return L;
}
/* 柵を結えるか（布陣のあいだ、受け手だけ。筋書きの一戦は結えない）。
   柵の銭を持つ遊ぶ側は、行き合い・囲みを衝く・城下で迎え撃つ戦でも結える（持たせるかは ui/MapScreen.jsx が決める） */
export function 結えるか(b, side) {
  return !!b && b.phase === "deploy" && !b.筋書き && (b.attacker !== side || (side === "P" && !!b.柵の銭));
}
/* 金で結う（キャンペーン）。蔵 … 遊ぶ家の持ち金（貫） */
export function 柵の銭を持たせる(b, 蔵) { b.柵の銭 = { 蔵: Math.max(0, Math.floor(蔵 || 0)) }; }
/* 遊ぶ側の柵の費え（貫）。破れた柵も払う。銭を持たない盤（合戦モードなど）では〇 */
export function 柵の費え(b) { return b && b.柵の銭 ? Math.ceil(結った長さ(b.柵, "P") * 一歩の費え - 1e-6) : 0; }
/* 開戦。ここまでに結った柵の費えを決め、翌朝の布陣でも外せなくする */
export function 柵を締める(b) { for (const s of (b && b.柵) || []) if (s.side === "P") s.済 = true; }
/* 線分が柵を結べる地か（淵・塀・門・堀を跨がない。盤の内） */
export function 結える地か(x0, y0, x1, y1) {
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
  for (let k = 0; k <= n; k++) {
    const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
    if (x < 4 || y < 4 || x > FIELD.w - 4 || y > FIELD.h - 4) return false;
    const t = terrainAt(x, y);
    const T = TERRAIN[t];
    if (t === "deep" || t === "saku" || t === "sakuyabure" || !T || T.speed < 0.3) return false;
  }
  return true;
}

/* 軍師が受け手の柵を結う（敵が受け手のとき）。隊の前に、虎口を空けた一筋。
   条件：兵二千以上、鉄砲の割一割五分以上。結える長さの内で、隊の並びの幅いっぱいに引く。
   虎口は三百歩ごとに九十歩（道さがしの升は四十八歩。虎口は二升分以上空ける）。 */
export const 柵を結う兵 = 2000, 柵を結う鉄砲の割 = 0.15, 虎口の間 = 300, 虎口の幅 = 90, 柵の前 = 70;
/* 柵の場を選ぶ。遊ぶ人へ申し上げて承諾を得た直し：「端を回られにくい所に柵を結ぶ」。

   もとは、隊の並びの真ん中の前に、敵へ直角に引いていた。はじめの測りでは、寄せ手の八割ほどが柵の端を回り込んでおり、
   柵は無いのとほとんど変わらなかった。柵の端が川・山・森・湿地に掛かり、敵が遠回りを強いられる所を探して引く。

   見方：敵の並びの左・真ん中・右から野のどこへも、敵の道さがしと同じ勘定で道のりを出しておき（route.js 道のりの図）、柵を
   引いたときに敵が柵の裏へ回って出る道のりがどれだけ延びるかを量る。はじめに、柵の線の外のどこかを抜けて裏を真っすぐ歩いて
   来るとみた粗い見積もりで並べ（ほんとうの道のりより短くはならない）、上から順に、裏から逆に辿って確かめる（回り道の延び）。
   延びの平均と、いちばん延びない敵の点の延びとを半々に見て、隊の並びから離れるほど、向きを敵から逸らすほど、己の隊の
   立つ側の足場が悪いほど減ずる。離れの減点は一歩につき半歩。街道二十四本の野にゲームと同じ布陣をして測ると、延びは真ん前の
   百十四歩に対し、減点〇.〇八で二百三十歩（柵を平均四百四十六歩動かす）、〇.五で二百八歩（百三十七歩）、〇.八で百九十三歩
   （百六歩）であった。延びをほとんど損なわずに、動かす歩が三分の一で済む〇.五を採る（値は仮）。森や林は、柵の両側とも同じなら減じない（平らな野に森だけを足して測ると、両側が森なら己の損は
   野より四割から五割少なく、己の側だけが森だと一割余り多かった）。
     基 … { mx, my, ux, uy }（隊の前に真っすぐ引くときの芯と、敵へ向かう向き）。幅 … 虎口も入れた柵の幅。敵ら … 敵の隊
     味ら … 柵の後ろに就く己の隊。敵が柵の前に着くまでに己の隊が余裕をもって席に着けない所（川や山の向こうなど）は取らない。
     はじめはこれを見ずに選んでいて、二十四の野のうち五つで、隊の幾つかが柵に着けぬまま当たられた
     半 … 横へ動かしてよい歩、後 … 後ろへ下げてよい歩、前 … 前へ出してよい歩（値は仮） */
export const 回り道の頭 = 1200, 場の刻み = 48, 場の確かめ = 48, 先着の割 = 0.55;
const 悪い地 = { forest: 0.5, wood: 0.15, village: 0.15, mountain: 1, marsh: 1, ford: 1, deep: 1, saku: 1, sakuyabure: 1 };
const 木の地 = { forest: 1, wood: 1 };
function 場を選ぶ(基, 幅, 敵ら, 味ら, { 半, 後, 前, 許す }) {
  if (!敵ら.length) return null;
  // 敵の並びの左・真ん中・右（隊の数が三つに満たなければ、いるだけ）
  const 横 = (c) => (c.y - 基.my) * 基.ux - (c.x - 基.mx) * 基.uy, 並 = 敵ら.slice().sort((a, z) => 横(a) - 横(z));
  const 三つ = (列) => (列.length <= 3 ? 列 : [列[0], 列[列.length >> 1], 列[列.length - 1]]), 点ら = 三つ(並);
  const 図ら = 点ら.map((c) => 道のりの図(c.x, c.y)), { w, h, 升, 重 } = 図ら[0];
  // 己の並びの左・真ん中・右からの道のり。席は柵の左・真ん中・右の後ろ（隊の並びのまま横に割り当てる。下の 席を割る）
  const 味点 = 三つ(味ら.slice().sort((a, z) => 横(a) - 横(z))), 味図 = 味点.map((c) => 道のりの図(c.x, c.y).値);
  const 味の座 = 味点.map((_, i) => (味点.length < 2 ? 0 : (i / (味点.length - 1) - 0.5) * 幅 * 0.7));
  const 番 = (x, y) => (x < 0 || y < 0 || x >= FIELD.w || y >= FIELD.h ? -1 : Math.floor(y / 升) * w + Math.floor(x / 升));
  const 刻 = 場の刻み, 角0 = Math.atan2(基.uy, 基.ux), 候 = [];
  for (const 傾 of [0, 0.2, -0.2, 0.4, -0.4]) {
    const ux = Math.cos(角0 + 傾), uy = Math.sin(角0 + 傾), px = -uy, py = ux;
    for (let f = -後; f <= 前; f += 60) {
      const n = Math.ceil((半 + 幅 / 2 + 回り道の頭) / 刻), M = 2 * n + 1;
      const 到 = 図ら.map(() => new Float32Array(M)), 裏 = new Float32Array(M + 1), 結 = new Uint8Array(M), 悪 = new Float32Array(M), 底 = 図ら.map(() => Infinity);
      for (let j = 0; j < M; j++) {
        const s = (j - n) * 刻, x = 基.mx + ux * f + px * s, y = 基.my + uy * f + py * s;
        const k = 番(x + ux * 24, y + uy * 24), r1 = 番(x - ux * 60, y - uy * 60), r2 = 番(x - ux * 130, y - uy * 130);
        for (let i = 0; i < 図ら.length; i++) { const v = k < 0 ? Infinity : 図ら[i].値[k]; 到[i][j] = v; if (v < 底[i]) 底[i] = v; }
        裏[j + 1] = 裏[j] + Math.min(r1 < 0 ? 30 : 重[r1], r2 < 0 ? 30 : 重[r2]) * 刻;
        if (Math.abs(s) > 半 + 幅 / 2 + 刻) continue;
        const 地 = (g) => { const X = x + ux * g, Y = y + uy * g; return X < 30 || Y < 30 || X > FIELD.w - 30 || Y > FIELD.h - 30 ? "deep" : terrainAt(X, Y); };
        const t = 地(0), T = TERRAIN[t]; 結[j] = T && t !== "deep" && T.speed >= 0.3 && (!許す || 許す(x, y)) ? 1 : 0;
        const 前木 = 木の地[地(60)] || 木の地[地(120)], 足場 = (q) => (前木 && 木の地[q] ? 0 : 悪い地[q] || 0);
        悪[j] = (足場(地(-50)) + 足場(地(-130))) / 2;
      }
      for (let c0 = -Math.floor(半 / 刻) * 刻; c0 <= 半; c0 += 刻) {
        const m = Math.round(c0 / 刻) + n, a = Math.round((c0 - 幅 / 2) / 刻) + n, z = Math.round((c0 + 幅 / 2) / 刻) + n;
        if (a < 1 || z > M - 2) continue;
        let 可 = 0, 損 = 0; for (let j = a; j <= z; j++) { 可 += 結[j]; 損 += 悪[j]; }
        const 本 = z - a + 1; if (可 < 本 * 0.92) continue;                        // 結べない所の多い筋は取らない
        const 芯 = 番(基.mx + ux * (f - 90) + px * c0, 基.my + uy * (f - 90) + py * c0); if (芯 < 0) continue;
        // 己の隊のいちばん遅い者が席に着くまでの道のりと、敵のいちばん早い者が柵の前に出るまでの道のり
        let 我着 = 0, 敵着 = Infinity;
        for (let i = 0; i < 味図.length; i++) { const k = 番(基.mx + ux * (f - 60) + px * (c0 + 味の座[i]), 基.my + uy * (f - 60) + py * (c0 + 味の座[i])); 我着 = Math.max(我着, k < 0 ? Infinity : 味図[i][k]); }
        for (let i = 0; i < 図ら.length; i++) for (let j = a; j <= z; j++) if (到[i][j] < 敵着) 敵着 = 到[i][j];
        if (!(我着 < 敵着 * 先着の割)) continue;
        const 罰 = 0.5 * Math.hypot(c0, f * (f < 0 ? 1 : 1.6)) + Math.abs(傾) * 150 + 損 / 本 * 400;
        let 和 = 0, 小 = Infinity;
        for (let i = 0; i < 図ら.length; i++) {
          let v = 回り道の頭; const 素 = 図ら[i].値[芯];
          for (let j = 0; j < M; j++) { if (j >= a && j <= z) continue; const u = 到[i][j] + Math.abs(裏[j] - 裏[m]) - 素; if (u < v) v = u; }
          v = Math.max(0, v); 和 += v; if (v < 小) 小 = v;
        }
        候.push({ 見: (和 / 図ら.length + 小) / 2 - 罰, 罰, 底, mx: 基.mx + ux * f + px * c0, my: 基.my + uy * f + py * c0, ux, uy });
      }
    }
  }
  候.sort((p, q) => q.見 - p.見);
  let 良 = null, 値 = -Infinity;
  for (let i = 0; i < 候.length && i < 場の確かめ; i++) {
    const c = 候[i]; if (c.見 + 60 <= 値) break;                                    // 粗い見積もりでも及ばない（六十歩は升の粗さのぶん）
    const 延 = 回り道の延び(図ら, { mx: c.mx, my: c.my, ux: c.ux, uy: c.uy, 半: 幅 / 2 }, c.底, { 限: 回り道の頭 }); if (!延) continue;
    const v = (延.reduce((p, q) => p + q, 0) / 延.length + Math.min(...延)) / 2 - c.罰;
    if (v > 値) { 値 = v; 良 = { ...c, 延 }; }
  }
  return 良;
}

export function 受け手の柵を結う(b, side, { 問わず = false, 限り = Infinity, 隊ら = null, 向き = null, 許す = null, 選ぶ = true } = {}) {
  const 隊 = 隊ら || b.corps.filter((c) => c.side === side && !c.dead && !c.destroyed && !c.detach);
  if (!隊.length) return [];
  let men = 0, 鉄 = 0;
  for (const c of 隊) for (const q of c.squads) { men += Math.max(0, q.men); if (q.type === "teppo") 鉄 += Math.max(0, q.men); }
  if (!問わず && (men < 柵を結う兵 || 鉄 / Math.max(1, men) < 柵を結う鉄砲の割)) return [];
  /* 向き：敵の重心へ。隊の重心から見て、前へ 柵の前 だけ出た所に、向きと直角の線を引く */
  const 敵 = b.corps.filter((c) => c.side !== side && !c.dead && !c.destroyed);
  const gx = 隊.reduce((a, c) => a + c.x, 0) / 隊.length, gy = 隊.reduce((a, c) => a + c.y, 0) / 隊.length;
  let ux, uy;
  if (向き != null) { ux = Math.cos(向き); uy = Math.sin(向き); }
  else if (敵.length) {
    const ex = 敵.reduce((a, c) => a + c.x, 0) / 敵.length, ey = 敵.reduce((a, c) => a + c.y, 0) / 敵.length;
    const d = Math.hypot(ex - gx, ey - gy) || 1; ux = (ex - gx) / d; uy = (ey - gy) / d;
  } else { ux = Math.cos(隊[0].facing); uy = Math.sin(隊[0].facing); }
  const px = -uy, py = ux;                        // 線の向き（前と直角）
  // 隊の前端（前へいちばん出た隊の、前面の張り出し込み）と、横の広がり
  let 前 = -Infinity, 左 = Infinity, 右 = -Infinity;
  for (const c of 隊) {
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const f = (q.x - gx) * ux + (q.y - gy) * uy, s = (q.x - gx) * px + (q.y - gy) * py;
      if (f > 前) 前 = f; if (s < 左) 左 = s; if (s > 右) 右 = s;
    }
  }
  if (!isFinite(前)) return [];
  左 -= 40; 右 += 40;
  /* 結える長さに収める。虎口の数は幅で決め、幅を縮めても虎口は残す */
  const 中 = (左 + 右) / 2;
  let 幅 = 右 - 左;
  let 切 = Math.max(0, Math.floor(幅 / 虎口の間));
  const 予算 = Math.max(0, Math.min(限り, 結える長さ(b, side) - 結った長さ(b.柵, side)));
  if (幅 - 切 * 虎口の幅 > 予算) {
    /* 縮めた幅に見合う虎口の数を、〇から数え上げて決める。もとは広いままの虎口の数で幅を出してから数だけ減らして
       いたので、減らした虎口のぶんまで柵で埋まり、結える長さの二倍を超えることがあった（兵五千で四百二十六歩のはずが千五十六歩） */
    切 = 0;
    for (let i = 0; i < 40; i++) { const 次 = Math.floor((予算 + 切 * 虎口の幅) / 虎口の間); if (次 === 切) break; 切 = 次; }
    幅 = 予算 + 切 * 虎口の幅;
  }
  /* 置き所。並びの真ん中の前から始め、端を回られにくい所があれば移す（上の 場を選ぶ）。委ねた隊は柵の後ろへ自ら寄る
     （ai.js 柵の後ろで待つ）ので広く探し、手ずから率いる隊がいれば、その並びの前から大きくは離さない */
  const 委 = 隊.every((c) => side !== "P" || c.auto), 並 = 右 - 左;
  const 基 = { mx: gx + ux * (前 + 柵の前) + px * 中, my: gy + uy * (前 + 柵の前) + py * 中, ux, uy };
  const 場 = 選ぶ ? 場を選ぶ(基, 幅, 敵.filter((c) => !c.ambush), 隊, 委 ? { 半: Math.max(240, Math.min(1000, 並 * 0.6)), 後: 300, 前: 180, 許す }
    : { 半: Math.max(80, Math.min(400, (並 - 幅) / 2)), 後: 0, 前: 120, 許す }) : null;
  const 芯 = 場 || 基;
  左 = -幅 / 2; 右 = 幅 / 2;
  const 点 = (s) => [芯.mx - 芯.uy * s, 芯.my + 芯.ux * s];
  const list = b.柵 || (b.柵 = []);
  const 節 = 切 + 1, 一節 = (幅 - 切 * 虎口の幅) / 節;
  if (一節 < 12) return list;
  let s = 左;
  for (let i = 0; i < 節; i++) {
    const a = s, z = s + 一節;
    // 淵や塀に掛かる所は飛ばし、結える所だけを結う（二十四歩刻みで見る）
    const n = Math.max(1, Math.ceil((z - a) / 24));
    let 始 = null;
    for (let k = 0; k <= n; k++) {
      const u = a + (z - a) * k / n;
      const 次 = a + (z - a) * (k + 1) / n;
      const 良 = k < n && 結える地か(...点(u), ...点(次)) && (!許す || (許す(...点(u)) && 許す(...点(次))));
      if (良 && 始 == null) 始 = u;
      if (!良 && 始 != null) {
        const [x0, y0] = 点(始), [x1, y1] = 点(u);
        if (Math.hypot(x1 - x0, y1 - y0) >= 12) 柵を足す(list, side, x0, y0, x1, y1);
        始 = null;
      }
    }
    s = z + 虎口の幅;
  }
  if (list !== 柵) 柵を置く(list);
  return list;
}

/* 遊ぶ側の隊の前に、まとめて結う（出陣前の問いと、布陣の画面の「隊の前に結う」）。軍師の柵と同じ引き方で、
   隊の向いている方へ七十歩出た所に、虎口を空けて引く。兵の数や鉄砲の割は問わない。
     割 … 結える長さのうち、どれだけ使うか（〇〜一）。隊ら … その隊の前だけに引く。許す(x, y) … 結べる所か（自陣の帯）
     結い直す … まだ費えの決まっていない柵を、先にみな外す
   返すのは、結った長さ（歩） */
export function 隊の前に結う(b, { 割 = 1, 隊ら = null, 許す = null, 結い直す = false } = {}) {
  if (!結えるか(b, "P")) return 0;
  if (!b.柵) b.柵 = [];
  if (柵 !== b.柵) 柵を置く(b.柵);                    // 見込み（盤の写し）が一覧を取り替えていることがある
  if (結い直す) { for (let i = b.柵.length - 1; i >= 0; i--) if (b.柵[i].side === "P" && !b.柵[i].済) b.柵.splice(i, 1); 地形を改めた(); }
  const 前 = 結った長さ(b.柵, "P");
  const 隊 = 隊ら || b.corps.filter((c) => c.side === "P" && !c.dead && !c.destroyed && !c.detach);
  if (!(割 > 0) || !隊.length) return 0;
  const 向き = Math.atan2(隊.reduce((a, c) => a + Math.sin(c.facing), 0), 隊.reduce((a, c) => a + Math.cos(c.facing), 0));
  受け手の柵を結う(b, "P", { 問わず: true, 限り: Math.floor(結える長さ(b, "P") * 割), 隊ら: 隊, 向き, 許す, 選ぶ: !隊ら });
  return 結った長さ(b.柵, "P") - 前;
}

/* 盤の初めに柵を整える（受け手の軍師の柵）。stepBattle の初めと、布陣の画面が呼ぶ。一度だけ */
export function 柵を整える(b) {
  if (!b || b.柵決め) return;
  b.柵決め = true;
  if (!b.柵) b.柵 = [];
  if (柵 !== b.柵) 柵を置く(b.柵);
  if (b.筋書き || b.map || (b.mode && b.mode !== "field")) return;
  if (b.attacker === "P") 受け手の柵を結う(b, "E", { 選ぶ: false });          // 敵の柵は、これまでどおり並びの真ん前（場を選ぶのは遊ぶ側の柵だけ）
}

/* ------------------------------------------------ 柵の守り（委ねた隊が柵の後ろで待つ。ai.js 柵の後ろで待つ）

   遊ぶ人へ申し上げて承諾を得た直し：「委ねた隊が柵の後ろで待ち、端を回られにくい所に柵を結ぶ」。
   もとは、柵を結んでも、委ねた隊も敵の受け手の隊も、開戦とともに柵を越えて前へ出ていた。はじめは委ねた隊にだけ掛け、
   敵に掛けるかは別に伺って承諾を得た（待たせると敵が強くなるため）。敵が柵を結ぶのは、これまでどおり兵二千以上かつ
   鉄砲の割一割五分以上のときだけで、置き所も並びの真ん前のまま（場を選ぶのは遊ぶ側の柵だけ）。

   ・己の側の柵が残っている側は、委ねた隊のぶんだけ、柵の後ろに席を割る。前の列は柵の後ろに横に並び、入りきらない
     隊は後ろの列に、柵の両の端の後ろから先に置く（回り込む敵に当たる）。
   ・解くのは、柵の六割五分が破れたとき、敵の戦える兵がこちらの四割五分を切ったとき（柵を出て追う）、敵が寄せて
     来ぬまま一分たったとき、遠いまま五分たったとき（丘の持ち場の見限りと同じ考え。値は仮）。一度解いたら戻さない。
   ・筋書きの一戦（長篠など）は、布陣と進退がその手引きで決まっているので、掛けない */
export const 守りの縄 = 300, 守りの間 = 26, 後ろの列 = 120, 席の幅 = 108, 守りの空き = 60, 守りの遠さ = 300;
const 隊の兵 = (c) => c.squads.reduce((a, q) => a + Math.max(0, q.men), 0);

/* 柵の形を読む。軸（柵の芯・敵へ向かう向き・横の向き）と、横に並べた筋 [{ s0, s1, f }]。f は柵の前後の座 */
function 柵の形を読む(片ら, 敵) {
  let cx = 0, cy = 0, L = 0, c2 = 0, s2 = 0;
  for (const s of 片ら) {
    const 長 = Math.max(1, s.長), t = 2 * Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
    cx += (s.x0 + s.x1) / 2 * 長; cy += (s.y0 + s.y1) / 2 * 長; L += 長; c2 += Math.cos(t) * 長; s2 += Math.sin(t) * 長;
  }
  cx /= L; cy /= L;
  const 角 = Math.atan2(s2, c2) / 2;
  let ux = -Math.sin(角), uy = Math.cos(角);
  const ex = 敵.reduce((a, o) => a + o.x, 0) / 敵.length - cx, ey = 敵.reduce((a, o) => a + o.y, 0) / 敵.length - cy;
  if (ex * ux + ey * uy < 0) { ux = -ux; uy = -uy; }
  const px = -uy, py = ux, 座 = (x, y) => [(x - cx) * px + (y - cy) * py, (x - cx) * ux + (y - cy) * uy];
  const 線 = 片ら.map((s) => { const [a, f0] = 座(s.x0, s.y0), [z, f1] = 座(s.x1, s.y1); return a <= z ? { a, z, f0, f1 } : { a: z, z: a, f0: f1, f1: f0 }; });
  const 先 = Math.max(...線.map((l) => Math.max(l.f0, l.f1)));
  // 二重三重の柵は、いちばん内の柵の後ろに立つ（前の柵から百六十歩より内に離れた柵は数えない）
  const 筋 = [];
  for (const l of 線.filter((l) => Math.min(l.f0, l.f1) > 先 - 160 - Math.abs(l.f1 - l.f0)).sort((a, b) => a.a - b.a)) {
    const 末 = 筋[筋.length - 1], f = Math.min(l.f0, l.f1);
    if (末 && l.a <= 末.s1 + 170) { 末.s1 = Math.max(末.s1, l.z); 末.点.push([l.a, l.f0], [l.z, l.f1]); 末.f = Math.min(末.f, f); }   // 虎口は一続きとみなす
    else 筋.push({ s0: l.a, s1: l.z, f, 点: [[l.a, l.f0], [l.z, l.f1]] });
  }
  return { cx, cy, ux, uy, px, py, 筋: 筋.filter((k) => k.s1 - k.s0 >= 40) };
}
/* 横 s の所の、柵の前後の座（いちばん内の柵） */
function 柵の前後(筋, s) {
  let f = Infinity;
  for (let i = 0; i + 1 < 筋.点.length; i += 2) {
    const [a, f0] = 筋.点[i], [z, f1] = 筋.点[i + 1];
    if (s >= a - 60 && s <= z + 60) f = Math.min(f, f0 + (f1 - f0) * Math.max(0, Math.min(1, (s - a) / Math.max(1, z - a))));
  }
  return f === Infinity ? 筋.f : f;
}

/* 柵の守りを見る。采配の一巡ごとに、側ごとに一度呼ぶ。返すのは守りの覚え（無ければ・解いたあとは null） */
export function 柵の守りを見る(b, side, alive, 委ねたか) {
  if (b.筋書き || b.map || !b.柵 || !b.柵.length) return null;
  const 帳 = b.柵の守り || (b.柵の守り = {});
  let 守 = 帳[side];
  if (守 && 守.解いた) return null;
  const 片ら = b.柵.filter((s) => s.side === side && !s.破れ);
  if (!片ら.length && !守) return null;
  const 敵 = alive.filter((o) => o.side !== side && !o.routed && !o.withdraw && !o.不戦 && (o.seen || !o.ambush));
  const 味 = alive.filter((o) => o.side === side && !o.routed && !o.withdraw);
  if (!敵.length) return null;
  if (!守) {
    const 形 = 柵の形を読む(片ら, 敵);
    if (!形.筋.length) return null;
    守 = 帳[side] = { ...形, 長0: 結った長さ(片ら, side), 席: {}, 組: "", 近: Infinity, 空き: 0, 遠い: 0 };
  }
  const 解く = (文) => { 守.解いた = true; 守.席 = {}; if (文 && side === "P") b.log.push({ t: b.t, text: 文 }); return null; };
  if (結った長さ(片ら, side) < 守.長0 * 0.35) return 解く("柵の大半が破られ、委ねた隊は柵を離れて戦う。");
  const 我 = 味.reduce((a, c) => a + 隊の兵(c), 0), 彼 = 敵.reduce((a, c) => a + 隊の兵(c), 0);
  if (彼 < 我 * 0.45) return 解く("敵の勢いが尽きた。委ねた隊が柵を出て追う。");
  /* 寄せて来ない敵を、いつまでも待たない。噛み合っているあいだと、敵が近づいているあいだは数え直す。近づいたとみなすのは
     四十歩から（もとは八歩で、じりじりと数歩ずつ動くだけの敵を、いつまでも待っていた） */
  let 近 = Infinity, 噛 = false;
  for (const c of 味) { if (c.squads.some((q) => q.engaged)) 噛 = true; for (const o of 敵) 近 = Math.min(近, Math.hypot(o.x - c.x, o.y - c.y)); }
  if (噛 || 近 < 守.近 - 40) { 守.空き = 0; 守.近 = 近; } else 守.空き += 0.6;
  守.遠い = !噛 && 近 > 1400 ? 守.遠い + 0.6 : 0;
  if (守.空き > 守りの空き || 守.遠い > 守りの遠さ) return 解く("敵は寄せて来ない。委ねた隊が柵を出る。");
  /* 席を割る。委ねた隊の顔ぶれが変わったときだけ組み直す */
  /* 総大将は後ろに控える。ただし敵が軍議の作戦で寄せて来る戦では、受け手の小さな軍（分遣を除いて三隊まで）の総大将も席に就く。残る二隊だけで
     柵を支えると、そろって寄せる敵に一隊ずつ押し潰された（三隊ずつの戦で、柵を結った側の勝ちが三割。就けると七割。sakusen.js 受け手の小勢 と
     同じ直し）。敵に作戦が無い戦（諸将に委ねて一息に決着させるとき）にも掛けると、九割を超えて勝つので、そちらはこれまでどおり */
  const 敵の作戦 = !!(b.作戦 && b.作戦[side === "P" ? "E" : "P"]), 控える数 = side !== b.attacker && 敵の作戦 ? 3 : 2, 本隊数 = 味.filter((c) => !c.detach).length;
  const 隊 = 味.filter((c) => 委ねたか(c) && !c.detach && !(c.gen.lord && 本隊数 > 控える数) && !c.控え && !c.縛り && !c.不戦 && !c.上司に付く && !c.伏せ場 && !c.ambush);
  const 組 = 隊.map((c) => c.id).sort().join(",");
  if (組 !== 守.組) { 守.組 = 組; 席を割る(b, 守, 隊, 味.filter((c) => !隊.includes(c))); }
  return 守;
}
function 席を割る(b, 守, 隊, ほか) {
  守.席 = {};
  if (!隊.length) return;
  const 横 = (c) => (c.x - 守.cx) * 守.px + (c.y - 守.cy) * 守.py, 縦 = (c) => (c.x - 守.cx) * 守.ux + (c.y - 守.cy) * 守.uy;
  const 点 = (s, f) => ({ x: 守.cx + 守.px * s + 守.ux * f, y: 守.cy + 守.py * s + 守.uy * f });
  const 立てる = ({ x, y }) => { if (x < 40 || y < 40 || x > FIELD.w - 40 || y > FIELD.h - 40) return false; const T = TERRAIN[terrainAt(x, y)]; return !!T && T.speed >= 0.4; };   // 山（〇.四二）までは立てる。浅瀬・淵・堀には立たない
  /* 前の列の席。手ずから率いる隊がすでに柵の後ろに立っている所は空ける */
  const 塞 = ほか.filter((c) => !c.detach).map((c) => [横(c), 縦(c)]);
  const 前 = [];
  for (const k of 守.筋) {
    const 長 = k.s1 - k.s0, n = Math.max(1, Math.floor((長 + 24) / 席の幅));
    for (let i = 0; i < n; i++) {
      const s = k.s0 + (i + 0.5) * 長 / n, f = 柵の前後(k, s);
      if (塞.some(([a, z]) => Math.abs(a - s) < 80 && z < f && z > f - 220)) continue;
      前.push({ s, f: f - 守りの間, 筋: k });
    }
  }
  if (!前.length) return;
  /* 前の列に立つのは、鉄砲と弓の割の高い隊から */
  const 射 = (c) => { let m = 0, r = 0; for (const q of c.squads) { m += Math.max(0, q.men); if (q.type === "teppo") r += q.men; else if (q.type === "yumi") r += q.men * 0.5; } return r / Math.max(1, m); };
  const 順 = 隊.slice().sort((a, z) => 射(z) - 射(a) || 隊の兵(z) - 隊の兵(a) || (a.id < z.id ? -1 : 1));
  let 席前 = 前;
  if (前.length > 順.length) {                       // 席が余れば、筋の長さに応じて散らす（端から端までを等しく覆う）
    const 総 = 守.筋.reduce((a, k) => a + k.s1 - k.s0, 0);
    席前 = []; let 残 = 順.length;
    守.筋.forEach((k, i) => {
      const n = i === 守.筋.length - 1 ? 残 : Math.min(残, Math.round(順.length * (k.s1 - k.s0) / 総)); 残 -= n;
      for (let j = 0; j < n; j++) { const s = k.s0 + (j + 0.5) * (k.s1 - k.s0) / n; 席前.push({ s, f: 柵の前後(k, s) - 守りの間, 筋: k }); }
    });
  }
  const 座 = (c, 席) => { for (const 退 of [0, 30, 60, 100]) { const p = 点(席.s, 席.f - 退); if (立てる(p)) { 守.席[c.id] = { ...p, s: 席.s, 列: 席.列 || 0 }; return; } } };
  const 並べる = (隊ら, 席ら) => { const a = 隊ら.slice().sort((x, z) => 横(x) - 横(z)), k = 席ら.slice().sort((x, z) => x.s - z.s); a.forEach((c, i) => 座(c, k[i])); };
  並べる(順.slice(0, 席前.length), 席前);
  /* 後ろの列。両の端の後ろ、次いで内へ */
  let 余 = 順.slice(席前.length), 列 = 1;
  const s0 = Math.min(...守.筋.map((k) => k.s0)), s1 = Math.max(...守.筋.map((k) => k.s1)), f0 = Math.min(...前.map((x) => x.f));
  while (余.length) {
    const 幅 = s1 - s0 + 60, 入 = Math.max(2, Math.floor(幅 / 席の幅) + 1), n = Math.min(入, 余.length), 席ら = [];
    for (let i = 0; i < n; i++) 席ら.push({ s: n === 1 ? (s0 + s1) / 2 : s0 - 30 + 幅 * i / (n - 1), f: f0 - 後ろの列 * 列, 列 });
    並べる(余.slice(0, n), 席ら); 余 = 余.slice(n); 列++;
  }
}

/* 控え（kassen.js 合戦を控える／戻す） */
export function 柵を書き出す(list) {
  return (list || []).map((s) => [Math.round(s.x0), Math.round(s.y0), Math.round(s.x1), Math.round(s.y1), s.side, Math.round(s.耐久), s.破れ ? 1 : 0, Math.round(s.耐久の初め), s.線 || 0]);
}
export function 柵を読み戻す(rows) {
  return (rows || []).map((r) => ({ x0: r[0], y0: r[1], x1: r[2], y1: r[3], side: r[4], 耐久: r[5], 破れ: !!r[6], 耐久の初め: r[7], 線: r[8] || undefined, 片: true }));
}
