/* ==========================================================================
   集落と湿地（GDD 8.10・8.11）── 斜めの眺めで、家を立て、葦を立てる

   遊ぶ側の申し出は「森と川が終わったら、集落と湿地のリアルさへの修正も」であった。

   集落 … 地に描いた屋根は、斜めから見ると地に貼った札にしか見えない。
           家を一軒ずつ、壁の箱と屋根（茅葺・瓦の蔵・板葺の納屋）で立てる。
           大きさは兵に合わせる（一軒は兵六、七人の幅）。兵と同じく奥から手前へ
           重ねるので、家の陰に入った兵は隠れる。家並みは村の道に沿わせる。
   湿地 … 地には水溜まりと泥を焼く（shinga.js）。ここでは葦の株を立てて描く。

   絵だけのものである。当たり（集落・湿地の足止めや見通し）には触れない。
   兵は家をよけて通る（家をよける）。これも絵の上だけで、盤の組は動かさない。
   ========================================================================== */
import { VILLAGES, MARSH, ROADS, 水際まで, 節までの隔たり } from "./field.js";
import { MAP, 外の堀から } from "./castleMap.js";
import { 棟, 瓦, 板葺 } from "./tachimono.js";
import { 画の横, 画の縦, 斜め, 見える範囲, 視の筆へ, 縦の縮み } from "./naname.js";

const 茅 = { 奥: "#BBA36F", 左: "#AC935F", 右: "#7F6A45", 前: "#977E52", 縁: "rgba(74,60,38,0.5)" };

function 種乱(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* 村の道の向き。地の焼き（shinga.js 集落）と家並みとで同じ向きを使う */
/* 村の 横 が決まっていれば（戦場の型の町並み。battle/kata.js）、それに従う */
export function 村の道は横か(v) { return v.横 != null ? !!v.横 : 種乱(Math.round(v.x * 3 + v.y * 5))() < 0.5; }

/* ---- 家並み ---- */
let 家々 = null, 家々の鍵 = "", 家々の数 = -1, 家々の頭 = null;
export function 家々を据える() {
  /* 兵一人ずつの家よけ（家をよける）からも毎刻呼ばれる。野が変わらぬうちは、
     鍵の文字列を作らずに返す（作っていたころは関ヶ原の試しが何倍も遅くなった） */
  if (家々 && VILLAGES.length === 家々の数 && VILLAGES[0] === 家々の頭) return 家々;
  const 鍵 = VILLAGES.map((v) => `${Math.round(v.x)},${Math.round(v.y)},${Math.round(v.r || 40)}${v.横 == null ? "" : v.横 ? "横" : "縦"}`).join(";");
  家々の数 = VILLAGES.length; 家々の頭 = VILLAGES[0] || null;
  if (家々 && 鍵 === 家々の鍵) return 家々;
  家々の鍵 = 鍵;
  const 並 = [];
  for (const v of VILLAGES) {
    if (v.町割) { 町家を並べる(v, 並); continue; }      // 城下・宿場の町の区（battle/kata.js 町）
    if (v.寺) { 寺を立てる(v, 並); continue; }          // 寺の境内
    const R = 種乱(Math.round(v.x * 3 + v.y * 5));
    const r = (v.r || 40) * 0.92;
    const 道の賽 = R();
    const 横道 = v.横 != null ? !!v.横 : 道の賽 < 0.5;         // 村の道は東西か南北に通す（村の道は横か と同じ）
    /* 道に沿った家の間。斜めの眺めでは南北が縮んで見えるので、道が南北に通る村は
       間を広く取る（詰めると家が前後に重なり、柱が並んだように見えた） */
    const 間 = 横道 ? 32 : 46;
    for (let 段 = -1; 段 <= 1; 段 += 2) {                     // 道の両側
      for (let 列 = 0; 列 < 3; 列++) {                       // 道から奥へ三列まで（奥ほどまばら）
        const 奥 = 段 * (16 + 列 * 26 + R() * 5);
        for (let u = -r + (列 % 2) * 間 / 2; u <= r; u += 間) {   // 列ごとに互い違い
          if (R() < 0.28 + 列 * 0.12) continue;               // ところどころ空き地（畑）
          const 寄 = u + (R() - 0.5) * 8;
          const x = v.x + (横道 ? 寄 : 奥), y = v.y + (横道 ? 奥 : 寄);
          if (Math.hypot(x - v.x, (y - v.y) / 0.84) > r * 0.9) continue;
          const 種 = R() < 0.16 ? "蔵" : R() < 0.22 ? "納屋" : "家";
          const 長 = 種 === "蔵" ? 10 + R() * 3 : 種 === "納屋" ? 13 + R() * 4 : 15 + R() * 6;
          const 幅 = 種 === "蔵" ? 8 + R() * 2 : 10 + R() * 3;
          // 棟は道に沿わせる
          const hw = (横道 ? 長 : 幅) / 2, hh = (横道 ? 幅 : 長) / 2;
          /* 川べりの村では、水の上にも岸の際にも家を建てない（村の円が川に掛かると、
             家が川の中に立っていた）。家の対角の半ばに、岸の砂の幅を足して空ける */
          if (水際まで(x, y, 40) < Math.hypot(hw, hh) + 5) continue;
          並.push({ x, y, hw, hh, 種 });
        }
      }
    }
  }
  家々 = 並;
  return 家々;
}
/* 町家を並べる（城下・宿場の町。battle/kata.js 町）。

   区は通りに挟まれた長方形。街道と裏通りに面した長い辺（町割.辺 の 表）に、短冊形の地割を
   切る（間口は十八から二十六、奥行は区の半ば。向かいが田畑なら区の四分の三）。地割ごとに、
   通りに面して表屋（平入り、板葺き。棟は通りに沿う）、奥行があれば中庭を挟んで奥の棟、
   いちばん奥に土蔵。まれに路地と空き地を挟む。横町に面した辺には角の地割の脇が並ぶ。
   もとは区ごとに円い村を置き、区の真ん中を通る村の道に沿って家を固めていたので、通りに
   面さない楕円の家並みになっていた */
function 町家を並べる(v, 並) {
  const R = 種乱(Math.round(v.x * 3 + v.y * 5));
  const m = v.町割;
  const 置く = (x, y, 沿, 交, 横, 種) => {               // 沿 … 通りに沿う長さ、交 … 奥行の向きの長さ
    const hw = (横 ? 沿 : 交) / 2, hh = (横 ? 交 : 沿) / 2;
    if (水際まで(x, y, 40) < Math.hypot(hw, hh) + 5) return;
    並.push({ x, y, hw, hh, 種 });
  };
  for (const e of m.辺 || []) {
    if (e.種 !== "表") continue;
    const 横 = e.ny !== 0;                             // 通りが東西に通る（辺は横に長い）
    const 長 = 横 ? Math.abs(e.x1 - e.x0) : Math.abs(e.y1 - e.y0);
    const s0 = 横 ? Math.min(e.x0, e.x1) : Math.min(e.y0, e.y1);
    const 線 = 横 ? e.y0 : e.x0;                       // 軒先の線（横なら y、縦なら x）
    const 内 = -(横 ? e.ny : e.nx);                    // 区の内へ向かう
    const 奥行 = Math.max(16, e.奥 || 40);             // 地割の奥行
    let u = s0 + 1;
    while (u < s0 + 長 - 10) {
      const 口 = Math.min(18 + R() * 8, s0 + 長 - u);
      if (口 < 12) break;
      const 中 = u + 口 / 2;
      u += 口 + 0.6;
      if (R() < 0.07) continue;                        // 路地・空き地
      const 位 = (d) => 線 + 内 * d;                    // 軒先から奥へ d の所
      const 表 = Math.min(奥行, 13 + R() * 3);
      置く(横 ? 中 : 位(表 / 2), 横 ? 位(表 / 2) : 中, 口 - 1, 表, 横, "町家");
      /* 表屋の奥へ、坪庭を挟んで中の棟、中庭を挟んで奥の棟、いちばん奥に土蔵（八十歩まで） */
      const 限 = Math.min(奥行, 80);
      let d = 表 + 5 + R() * 3;
      for (const [要, 目, 丈, 種] of [[26, 0.72, 11, "町家"], [24, 0.55, 10, "町家"], [14, 0.4, 8, "蔵"]]) {
        if (d + 丈 > 限) break;
        if (R() < 目) {
          const 幅 = 種 === "蔵" ? 9 + R() * 2 : (口 - 1) * (0.62 + R() * 0.3);
          置く(横 ? 中 : 位(d + 丈 / 2), 横 ? 位(d + 丈 / 2) : 中, 幅, 丈, 横, 種);
        }
        d += 丈 + 要 * 0.3 + R() * 4;
      }
    }
  }
}
/* 寺の境内（battle/kata.js 町）。本堂は境内の奥、山門は町の側、鐘楼は脇。どれも瓦葺き。
   寺.nx, 寺.ny は町の側を向く */
function 寺を立てる(v, 並) {
  const t = v.寺, 前横 = t.ny !== 0;                    // 山門が南北を向くか
  const 立 = (dx, dy, 長, 奥, 種) => 並.push({ x: v.x + dx, y: v.y + dy,
    hw: (前横 ? 長 : 奥) / 2, hh: (前横 ? 奥 : 長) / 2, 種 });
  const 前 = (d) => [t.nx * d, t.ny * d], 脇 = (d) => [t.ny * d, t.nx * d];
  { const [x, y] = 前(-8); 立(x, y, 40, 28, "本堂"); }
  { const [x, y] = 前(34); 立(x, y, 15, 9, "山門"); }
  { const [x, y] = 前(14); const [sx, sy] = 脇(30); 立(x + sx, y + sy, 9, 9, "鐘楼"); }
  { const [x, y] = 前(-6); const [sx, sy] = 脇(-34); 立(x + sx, y + sy, 16, 12, "庫裏"); }
}
/* 城下の家並み（城攻めの広い盤。絵だけで、盤の理の村ではない）。

   もとは城の区の画に、円い村（垣で囲み、でたらめな向きの細い道を通したもの）を一つ描いていた。大手道とは
   向きも継ぎ目も合わず、遊ぶ側の申し出は「下部のように集落と不自然に道が繋がっていたりするので、修正して
   ください」であった。大手道（field.js 城の門の道を通す）の両側に、道に沿って家を並べる。道の上・堀と出城の際・
   ほかの家の上には建てない。野の村と同じ大きさの家を、斜めの眺めでは立てて描く */
const 無い家 = [];
let 城下 = 無い家, 城下の元 = null, 城下の道 = null;
export function 城下の家々(m = MAP) {
  if (!m || !m.広い || !m.堀外) return 無い家;
  const 道 = ROADS.find((r) => r.門 && r.名 === "大手道");
  if (!道) return 無い家;
  if (城下の元 === m && 城下の道 === 道) return 城下;
  城下の元 = m; 城下の道 = 道; 城下 = [];
  const R = 種乱(Math.round(m.cx * 3 + m.cy * 7)), 節 = 道.節, 半 = 道.幅 / 2, 出 = m.出城;
  const 所 = (s) => {                                     // 道の端から s 歩の所と、道の向き
    for (let i = 0; i + 1 < 節.length; i++) {
      const a = 節[i], b = 節[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y);
      if (s <= L) return { x: a.x + (b.x - a.x) * s / L, y: a.y + (b.y - a.y) * s / L, ux: (b.x - a.x) / L, uy: (b.y - a.y) / L };
      s -= L;
    }
    return null;
  };
  const 塞がる = (x, y, hw, hh) => {
    const 際 = (cx, cy, w, h) => Math.abs(x - cx) < w + hw + 16 && Math.abs(y - cy) < h + hh + 16;
    if (m.折 ? 外の堀から(m, x, y) < Math.hypot(hw, hh) + 16 : 際(m.cx, m.cy, m.堀外.hw, m.堀外.hh)) return true;
    if (出 && 際(m.cx + 出.ox, m.cy + 出.oy, 出.hw + m.t + 出.堀, 出.hh + m.t + 出.堀)) return true;
    if (ROADS.some((r) => r.幅 > 0 && 節までの隔たり(r.節, x, y) < r.幅 / 2 + Math.hypot(hw, hh) * 0.8 + 2)) return true;
    if (水際まで(x, y, 40) < Math.hypot(hw, hh) + 5) return true;
    return 城下.some((o) => Math.abs(o.x - x) < o.hw + hw + 5 && Math.abs(o.y - y) < o.hh + hh + 5);
  };
  const 始 = m.moat.band + 6 + 34, 終 = 始 + Math.min(330, Math.max(210, m.域.r * 0.24));
  for (let 列 = 0; 列 < 3; 列++) for (const 側 of [-1, 1]) {
    let s = 始 + (列 % 2) * 15 + R() * 8;
    while (s < 終) {
      const p = 所(s);
      if (!p) break;
      const 縦道 = Math.abs(p.uy) > Math.abs(p.ux);          // 道が南北に近い所では、棟を南北に通し、間を広く取る（家々を据える と同じ）
      s += (縦道 ? 38 : 30) + R() * 8;
      if (R() < [0.06, 0.26, 0.5][列]) continue;             // 奥の列ほどまばらに
      const 種 = R() < 0.18 ? "蔵" : R() < 0.2 ? "納屋" : "家";
      const 長 = 種 === "蔵" ? 10 + R() * 3 : 種 === "納屋" ? 13 + R() * 4 : 15 + R() * 6;
      const 幅 = 種 === "蔵" ? 8 + R() * 2 : 10 + R() * 3;
      const hw = (縦道 ? 幅 : 長) / 2, hh = (縦道 ? 長 : 幅) / 2;
      const 奥 = 側 * (半 + 7 + 幅 / 2 + 列 * 25 + R() * 4);
      const x = p.x - p.uy * 奥, y = p.y + p.ux * 奥;
      if (!塞がる(x, y, hw, hh)) 城下.push({ x, y, hw, hh, 種 });
    }
  }
  return 城下;
}
/* 立てて描く家のすべて（野の村と、城下） */
let 立つ家 = null, 立つ家の野 = null, 立つ家の城 = null;
export function 立つ家々() {
  const 野 = 家々を据える(), 城 = 城下の家々();
  if (!城.length) return 野;
  if (立つ家 && 立つ家の野 === 野 && 立つ家の城 === 城) return 立つ家;
  立つ家の野 = 野; 立つ家の城 = 城; 立つ家 = [...野, ...城];
  return 立つ家;
}

/* 家をよける（絵だけ。盤の組の居場所は動かさない）。
   遊ぶ側の申し出は「集落を抜けるとき、兵が家を突き抜けるのは変。せめて各家を
   避けるように進まないと」であった。集落の足の遅さ（field.js village 〇.七八）は
   盤が持っている。ここでは、兵一人ずつの立ち所が家の中に入ったら、いちばん
   近い壁の外へ出す。持ち場（行き先）にも、歩いた後の所にも掛けるので、兵は
   家の角を回り込み、家と家の間の道や空き地へ寄って抜けて行く。 */
const 桝 = 40;
let 家の桝 = null, 家の桝の元 = null;
function 桝を据える() {
  const 家 = 立つ家々();
  if (家の桝 && 家の桝の元 === 家) return 家の桝;
  家の桝の元 = 家; 家の桝 = new Map();
  for (const h of 家) {
    const x0 = Math.floor((h.x - h.hw - 2) / 桝), x1 = Math.floor((h.x + h.hw + 2) / 桝);
    const y0 = Math.floor((h.y - h.hh - 2) / 桝), y1 = Math.floor((h.y + h.hh + 2) / 桝);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
      const k = i * 100003 + j;
      if (!家の桝.has(k)) 家の桝.set(k, []);
      家の桝.get(k).push(h);
    }
  }
  return 家の桝;
}
// 家の中なら壁の外の所 [x, y] を、外なら null を返す。余 は壁からあける隙（歩）
export function 家をよける(x, y, 余 = 0.9) {
  if (!立つ家々().length || !里を立てるか()) return null;
  const 桝ら = 桝を据える();
  const 中 = 桝ら.get(Math.floor(x / 桝) * 100003 + Math.floor(y / 桝));
  if (!中) return null;
  for (const h of 中) {
    const dx = x - h.x, dy = y - h.y, ax = h.hw + 余, ay = h.hh + 余;
    if (Math.abs(dx) >= ax || Math.abs(dy) >= ay) continue;
    // いちばん近い壁の外へ
    if (ax - Math.abs(dx) < ay - Math.abs(dy)) return [h.x + (dx >= 0 ? ax : -ax), y];
    return [x, h.y + (dy >= 0 ? ay : -ay)];
  }
  return null;
}
if (typeof window !== "undefined") window.__家々 = () => 立つ家々();   // 撮る道具・試しが覗く口
export function 家の棟(h) {
  const x0 = h.x - h.hw, x1 = h.x + h.hw, y0 = h.y - h.hh, y1 = h.y + h.hh;
  const s = Math.min(h.hw, h.hh) * 2;
  if (h.種 === "蔵") return 棟(x0, y0, x1, y1, s * 0.75, s * 0.42, 1.0, { 腰: true, 陰: true, 屋根: 瓦 });
  if (h.種 === "納屋") return 棟(x0, y0, x1, y1, s * 0.42, s * 0.5, 1.4, { 壁: "#7C6648", 陰: true, 屋根: 板葺 });
  /* 町家。板の壁に格子窓、板葺きの屋根（平入り。棟は通りに沿う） */
  if (h.種 === "町家") return 棟(x0, y0, x1, y1, s * 0.5, s * 0.42, 1.3, { 壁: "#8C7656", 窓: true, 陰: true, 屋根: 板葺 });
  /* 寺の堂。白壁に瓦の大屋根 */
  if (h.種 === "本堂") return 棟(x0, y0, x1, y1, s * 0.3, s * 0.62, 2.4, { 壁: "#8A6E4E", 陰: true, 屋根: 瓦 });
  if (h.種 === "山門") return 棟(x0, y0, x1, y1, s * 0.6, s * 0.7, 1.8, { 壁: "#7A5A3C", 扉: "#5A4028", 屋根: 瓦 });
  if (h.種 === "鐘楼") return 棟(x0, y0, x1, y1, s * 0.7, s * 0.6, 1.6, { 壁: "#7A5A3C", 屋根: 瓦 });
  if (h.種 === "庫裏") return 棟(x0, y0, x1, y1, s * 0.45, s * 0.5, 1.6, { 壁: "#9C8A6C", 窓: true, 陰: true, 屋根: 板葺 });
  // 家。土壁と板の壁に、厚い茅葺の寄棟
  return 棟(x0, y0, x1, y1, s * 0.38, s * 0.5, 1.8, { 壁: "#9C8A6C", 窓: true, 陰: true, 屋根: 茅 });
}

/* ---- 葦 ---- */
let 葦原 = null, 葦の鍵 = "";
export function 葦を据える() {
  const 鍵 = MARSH.map((m) => `${Math.round(m.x)},${Math.round(m.y)},${Math.round(m.r)},${m.葦 != null ? m.葦 : ""}`).join(";");
  if (葦原 && 鍵 === 葦の鍵) return 葦原;
  葦の鍵 = 鍵;
  const 並 = [];
  for (const m of MARSH) {
    const R = 種乱(Math.round(m.x * 11 + m.y * 7));
    /* 葦 … 間引きの割（戦場の型の深田は株をまばらにし、葦の数も頭打ちにする。battle/kata.js） */
    const n = Math.min(5000, Math.round(Math.PI * m.r * m.r / 120 * (m.葦 != null ? m.葦 : 1)));
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, rr = m.r * Math.sqrt(R());
      const x = m.x + Math.cos(a) * rr, y = m.y + Math.sin(a) * rr * 0.8;
      // 株は群れて生える。群れの外はまばら
      const 群 = Math.sin(x * 0.045 + m.x) * Math.cos(y * 0.05 + m.y);
      if (群 < -0.2 && R() < 0.75) continue;
      const 丈 = 4.5 + R() * 4, 種 = R();
      if (水際まで(x, y, 10) < -1.5) continue;                 // 川に掛かる沼でも、流れの中には生やさない（水際の浅みはよい）
      if (ROADS.some((r) => r.幅 > 0 && 節までの隔たり(r.節, x, y) < r.幅 / 2)) continue;   // 沼を抜ける街道の上にも生やさない
      並.push({ x, y, 丈, 種 });
    }
  }
  葦原 = 並;
  return 葦原;
}
// 葦の株を一つ（視の筆・縦の縮みを戻した筆の中で。x は画の横、y は画の縦）
export function 葦を描く(ctx, t, x, y) {
  const h = t.丈;
  ctx.strokeStyle = t.種 < 0.5 ? "#7A8A4A" : "#8E9858"; ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const dx = (i - 2.5) * 0.45, 傾 = (i - 2.5) * 0.35 + (t.種 - 0.5) * 0.8;
    ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + 傾 * 0.4, y - h * 0.6, x + dx + 傾, y - h * (0.8 + (i % 3) * 0.1));
  }
  ctx.stroke();
  ctx.fillStyle = "#9C7E52";                                 // 穂
  ctx.fillRect(x + (t.種 - 0.5) * 2 - 0.3, y - h * 1.02, 0.6, h * 0.16);
}

/* ---- 並べる・描く ---- */
/* 見えている家と葦を、兵の並び（新絵の兵描き）へ入れる */
export function 里を並べる(並, 見える) {
  if (!(縦の縮み() < 1)) return;
  for (const h of 立つ家々()) if (見える(h.x, h.y)) { const b = 家の棟(h); 並.push({ wx: h.x, wy: h.y, 地y: h.y, 棟: b, 鍵: b.鍵 }); }
  for (const t of 葦を据える()) if (見える(t.x, t.y)) 並.push({ wx: t.x, wy: t.y, 地y: t.y, 葦: t });
}
/* 兵を一人ずつ描かない寄りでも、家と葦は立てて描く */
export function 里を描く(ctx, cam, W, H) {
  if (!(縦の縮み() < 1)) return;
  const { x0, x1, y0, y1 } = 見える範囲(cam, W, H, 30);
  const 中 = (x, y) => x > x0 && x < x1 && y > y0 && y < y1;
  const 並 = [];
  for (const h of 立つ家々()) if (中(h.x, h.y)) { const b = 家の棟(h); 並.push([b.鍵, b]); }
  const k = 縦の縮み();
  for (const t of 葦を据える()) if (中(t.x, t.y)) 並.push([画の縦(t.x, t.y) / k, t]);
  並.sort((a, b) => a[0] - b[0]);
  ctx.save(); 視の筆へ(ctx); ctx.scale(1, 1 / k);
  for (const [, o] of 並) {
    if (o.描) o.描(ctx, k);
    else 葦を描く(ctx, o, 画の横(o.x, o.y), 画の縦(o.x, o.y));
  }
  ctx.restore();
}
export const 里を立てるか = () => 縦の縮み() < 1 && 斜め.入;
