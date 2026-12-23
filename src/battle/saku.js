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
   ・結う。布陣のあいだ、受け手（b.attacker でない側）だけが結える。結える長さは兵の数
     ÷十二歩（二千の兵で百六十六歩。値は仮）。盤を二度押して線を引く（ui/BattleScreen.jsx）。
     敵が受け手なら、軍師が兵二千以上かつ鉄砲の割一割五分以上のとき、隊の前に虎口を
     空けた柵を結う（下の 受け手の柵を結う）。筋書きの一戦（関ヶ原など）は布陣のとおり
     （b.柵 に書かれたもの）だけ。

   ・金で結う（キャンペーン）。遊ぶ人の申し出：「キャンペーンで柵を設置する方法として、合戦前に金銭を
     使って開戦前に設置できるように工夫して導入してください」。b.柵の銭 = { 蔵 }（ui/MapScreen.jsx が
     盤を組むときに持たせる）があれば、遊ぶ側の柵は一歩〇.五貫。結える長さは、兵の数÷十二歩と、
     蔵の金で買える長さの、短いほう。出陣前の問い（ui/Shutsujin.jsx）でまとめて用意し、布陣の画面で
     足し引きできる。開戦までは出し入れ自由で、開戦（柵を締める）で費えが決まる。払いは戦のあと
     （ui/MapScreen.jsx finishBattle）。盤の印で「寄せ手」でも、城へ寄せるのでない戦（街道の行き合い・
     囲みを衝く・城下で迎え撃つ）では結える（長篠も、囲みを救いに出た側が結った）。

   一覧はこの綴りの中に一つだけ持つ（castleMap.js の MAP と同じ作り）。盤を組むたびに
   createBattle（engine.js）が 柵を解く／柵を置く で据え直す。b.柵 は同じ配列を指す。 */
import { FIELD, TERRAIN, terrainAt, 地形を改めた, 線の障りを据える } from "./field.js";

export const 柵の厚 = 8;              // 歩。盤の判じの帯の厚み
export const 一歩の耐久 = 6;          // 長さ一歩あたりの耐久
export const 結う歩の割 = 12;         // 兵の数 ÷ これ ＝ 結える長さ（歩）
export const 一歩の費え = 0.5;       // 貫。キャンペーンで遊ぶ側が払う（b.柵の銭 があるとき）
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
export function 受け手の柵を結う(b, side, { 問わず = false, 限り = Infinity, 隊ら = null, 向き = null, 許す = null } = {}) {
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
  左 = 中 - 幅 / 2; 右 = 中 + 幅 / 2;
  const 前線 = 前 + 柵の前;
  const 点 = (s) => [gx + ux * 前線 + px * s, gy + uy * 前線 + py * s];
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
  受け手の柵を結う(b, "P", { 問わず: true, 限り: Math.floor(結える長さ(b, "P") * 割), 隊ら: 隊, 向き, 許す });
  return 結った長さ(b.柵, "P") - 前;
}

/* 盤の初めに柵を整える（受け手の軍師の柵）。stepBattle の初めと、布陣の画面が呼ぶ。一度だけ */
export function 柵を整える(b) {
  if (!b || b.柵決め) return;
  b.柵決め = true;
  if (!b.柵) b.柵 = [];
  if (柵 !== b.柵) 柵を置く(b.柵);
  if (b.筋書き || b.map || (b.mode && b.mode !== "field")) return;
  if (b.attacker === "P") 受け手の柵を結う(b, "E");
}

/* 控え（kassen.js 合戦を控える／戻す） */
export function 柵を書き出す(list) {
  return (list || []).map((s) => [Math.round(s.x0), Math.round(s.y0), Math.round(s.x1), Math.round(s.y1), s.side, Math.round(s.耐久), s.破れ ? 1 : 0, Math.round(s.耐久の初め), s.線 || 0]);
}
export function 柵を読み戻す(rows) {
  return (rows || []).map((r) => ({ x0: r[0], y0: r[1], x1: r[2], y1: r[3], side: r[4], 耐久: r[5], 破れ: !!r[6], 耐久の初め: r[7], 線: r[8] || undefined, 片: true }));
}
