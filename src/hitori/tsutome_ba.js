/* 務めの戦（山賊退治・威力偵察。hitori/shumei.js）の土地。

   遊ぶ人の申し出：「添付のように一人称視点と俯瞰視点で画質というか絵の差がありすぎて、一人称視点(特に風雲モードで)がチープに
   感じます。俯瞰視点の絵を一人称視点にも反映してもらえないでしょうか？」
   務めの戦だけは、街道の実際の土地ではなく、賽で撒いた野で戦っていた。遠近のある眺め（battle/jitsu/egaku.js）は実際の土地の
   盤でしか描けないので、務めの戦も、住む城（威力偵察は的の城）につながる街道の土地（battle/jitsu/michiba.js）で戦う。

     窓の所     … 戦の広さ（千六百五十×千百歩ほど）は、街道の土地（九キロ×六キロ）のごく一部なので、街道に沿って所を選ぶ。どちらも、
                  まん中のそばに幅十歩以上の川があるか、海や湖の掛かる所は避ける（川を挟んだ小さな戦にしない）。
                    山賊退治 … 林と坂のほどよくある所（近在の山）。平らな国では、林のいちばん多い所
                    威力偵察 … 街道のまん中（ふだんの合戦の戦場）にいちばん近い所。ひどく急な所は避ける
     隊の所     … 窓のまん中から街道に沿って前後に離れた所。間は、撒いた野のときと同じ（盤の奥行きの三割八分）。水・急な斜面・
                  森に当たれば、すぐそばの開けた所へ寄せる。遊ぶ側は、来る側の城に近いほうに立つ
     土地の元が無いとき（取り寄せられない・海路しか無い）は、これまでの撒いた野で戦う

   値はみな仮 */
import { FIELD, layoutField, setFieldKind, setFieldSeed, terrainAt } from "../battle/field.js";
import { 場の窓, 街道の野を組む, 陣の芯を決める, 陸続きか } from "../battle/jitsu/michiba.js";
import { 層を読む } from "../battle/jitsu/jitsu.js";

const 刻 = 300;                              // 窓の左上は、三百歩の倍数（battle/jitsu/jitsu.js 窓に切る）
const 望む林 = 0.55, 望む坂 = 0.08, 急な坂 = 0.14;   // 山賊退治の所：林の割と、坂の平均の傾き
const 川の幅 = 10, 川の隔 = 400;             // この幅からの川が、窓のまん中からこの隔ての内にあれば避ける
export const 務めの間合い = 0.38;            // 二つの隊の間（盤の奥行きに対する割）

/* 街道に沿った窓の候補を測る。返すのは { x0, y0, 林, 坂, 高, 川, 水, 中 }（中 … 街道の土地のまん中からの隔たり） */
export function 窓の候補(元, 兵) {
  const { 窓: { w, h } } = 場の窓(元, 兵, 2), 層 = 層を読む(元), { 林, 板, 水 } = 層, 出 = [], 済 = new Set();
  const 測る = (x0, y0) => {
    let 木 = 0, n = 0, 坂 = 0, m = 0, 低 = 1e9, 高 = -1e9, 水数 = 0;
    for (let y = y0 + 10; y < y0 + h; y += 林.s) for (let x = x0 + 10; x < x0 + w; x += 林.s) { n++; if (林.V[Math.min(林.h - 1, Math.round(y / 林.s)) * 林.w + Math.min(林.w - 1, Math.round(x / 林.s))]) 木++; }
    for (let j = Math.ceil(y0 / 板.s) + 1; j < Math.min(板.h - 1, (y0 + h) / 板.s - 1); j++) for (let i = Math.ceil(x0 / 板.s) + 1; i < Math.min(板.w - 1, (x0 + w) / 板.s - 1); i++) {
      const o = j * 板.w + i, v = 板.V[o] * 板.刻; 低 = Math.min(低, v); 高 = Math.max(高, v); m++;
      坂 += Math.hypot(板.V[o + 1] - 板.V[o - 1], 板.V[o + 板.w] - 板.V[o - 板.w]) * 板.刻 / (2 * 板.s); }
    if (水) for (let y = y0; y < y0 + h; y += 水.s) for (let x = x0; x < x0 + w; x += 水.s) if (水.V[Math.min(水.h - 1, Math.round(y / 水.s)) * 水.w + Math.min(水.w - 1, Math.round(x / 水.s))]) 水数++;
    const cx = x0 + w / 2, cy = y0 + h / 2; let 川 = false;
    for (const r of 元.川) { if (r.幅 < 川の幅) continue; for (let i = 0; i + 1 < r.点.length && !川; i++) { const [ax, ay] = r.点[i], [bx, by] = r.点[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / L2)); if (Math.hypot(cx - ax - dx * t, cy - ay - dy * t) < 川の隔) 川 = true; } }
    return { x0, y0, 林: 木 / Math.max(1, n), 坂: 坂 / Math.max(1, m), 高: 高 - 低, 川, 水: 水数, 中: Math.hypot(cx - 元.FW / 2, cy - 元.FH / 2) };
  };
  for (const r of 元.道) for (let i = 0; i + 1 < r.点.length; i++) {
    const [ax, ay] = r.点[i], [bx, by] = r.点[i + 1], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 100));
    for (let j = 0; j < k; j++) {
      const x0 = Math.round((ax + (bx - ax) * j / k - w / 2) / 刻) * 刻, y0 = Math.round((ay + (by - ay) * j / k - h / 2) / 刻) * 刻, 名 = `${x0},${y0}`;
      if (x0 < 0 || y0 < 0 || x0 + w > 元.FW || y0 + h > 元.FH || 済.has(名)) continue;
      済.add(名); 出.push(測る(x0, y0));
    }
  }
  return 出;
}
/* 窓の所を選ぶ。山 … 山賊退治（林と坂のほどよい所）か、威力偵察（街道のまん中に近い所）か。候補が無ければ null */
export function 窓の所を選ぶ(元, 兵, 山) {
  const 候 = 窓の候補(元, 兵), 良い = 候.filter((c) => !c.川 && !c.水), 見る = 良い.length ? 良い : 候;
  if (!見る.length) return null;
  const 点 = 山 ? (c) => -Math.abs(c.林 - 望む林) - Math.max(0, c.坂 - 急な坂) * 4 + Math.min(c.坂, 望む坂) * 2.5
    : (c) => -c.中 / 1000 - Math.max(0, c.坂 - 急な坂) * 40;
  return 見る.reduce((a, c) => (点(c) > 点(a) ? c : a));
}

/* 隊を置ける所へ寄せる。そこか、近くの（二十歩きざみで二百四十歩まで）、まわり三十五歩が水でも急な斜面でも森でもなく、街道の通る陸と
   地続きの所。無ければ、もとの所 */
const 置けぬ地 = new Set(["deep", "river", "ford", "ogawa", "fukami", "marsh", "fukada", "yamamori", "kyushamen", "forest", "mountain", "bridge"]);
function 置ける所(場, p) {
  const 開け = (x, y) => { if (x < 60 || y < 60 || x > FIELD.w - 60 || y > FIELD.h - 60 || !陸続きか(場, x, y)) return false;
    for (let a = 0; a < 8; a++) for (const r of [0, 18, 35]) if (置けぬ地.has(terrainAt(x + Math.cos(a * Math.PI / 4) * r, y + Math.sin(a * Math.PI / 4) * r))) return false; return true; };
  if (開け(p.x, p.y)) return p;
  for (let r = 20; r <= 240; r += 20) { let 良 = null; const n = Math.max(8, Math.round(r / 6)); for (let k = 0; k < n; k++) { const x = p.x + Math.cos(k / n * Math.PI * 2) * r, y = p.y + Math.sin(k / n * Math.PI * 2) * r; if (開け(x, y)) { const d = Math.abs((x - p.x) * p.ux + (y - p.y) * p.uy); if (!良 || d < 良.d) 良 = { x, y, d }; } } if (良) return { x: 良.x, y: 良.y }; }
  return { x: p.x, y: p.y };
}

/* 務めの戦の盤を据える。元 … 街道の土地の元（無ければ撒いた野）。設 … { 山（山賊退治か）, 来る側（遊ぶ側の来る城の id）, 質（撒いた野の型）,
   種: [a, b]（撒いた野の種） }。返すのは { 実, 所（選んだ窓）, 我: { x, y, f }, 敵: { x, y, f }, 面 }。面 … 遊ぶ側の立つ側（b.face。遊ぶ側は
   寄せ手なので、b.myFar は true） */
export function 務めの野を組む(元, 兵, 設) {
  if (元) {
    const 所 = 窓の所を選ぶ(元, 兵, !!設.山), 場 = 街道の野を組む(元, 兵, 2, 所 ? { 窓の所: { x0: 所.x0, y0: 所.y0 } } : {});
    /* 街道が曲がっていて間合いの九割に足りなければ、街道に沿ってもう少し離れた所を見る。どこまで離れても足りなければ、いちばん離れた組とする */
    const 間 = FIELD.h * 務めの間合い, 始側 = 元.始 === 設.来る側; let 組 = null;
    for (const 倍 of [1, 1.2, 1.4, 1.7, 2]) {
      const 芯 = 陣の芯を決める(場, 始側, 間 / 2 * 倍); if (!芯) continue;
      const a = 置ける所(場, { ...芯.寄, ux: 芯.ux, uy: 芯.uy }), b = 置ける所(場, { ...芯.受, ux: 芯.ux, uy: 芯.uy }), 離 = Math.hypot(a.x - b.x, a.y - b.y);
      if (!組 || 離 > 組.離) 組 = { a, b, 離 };
      if (組.離 >= 間 * 0.9) break;
    }
    if (!組) 組 = { a: 置ける所(場, { x: FIELD.w / 2, y: FIELD.h / 2 + 間 / 2, ux: 0, uy: -1 }), b: 置ける所(場, { x: FIELD.w / 2, y: FIELD.h / 2 - 間 / 2, ux: 0, uy: -1 }) };
    const { a: 我, b: 敵 } = 組, dx = 我.x - 敵.x, dy = 我.y - 敵.y, 向 = Math.atan2(-dy, -dx);
    return { 実: true, 所, 我: { x: 我.x, y: 我.y, f: 向 }, 敵: { x: 敵.x, y: 敵.y, f: Math.atan2(dy, dx) }, 面: Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "E" : "W") : dy > 0 ? "S" : "N" };
  }
  setFieldSeed(設.種[0], 設.種[1]);
  setFieldKind(設.質);
  layoutField(兵, 2, null);
  return { 実: false, 所: null, 我: { x: FIELD.w * 0.5, y: FIELD.h * 0.7, f: -Math.PI / 2 }, 敵: { x: FIELD.w * 0.5, y: FIELD.h * (0.7 - 務めの間合い), f: Math.PI / 2 }, 面: "S" };
}
/* 山賊退治の所の呼び名（合戦の上の帯に出す） */
export const 近在の名 = (所) => (!所 || 所.高 >= 40 || 所.坂 >= 0.06 ? "近在の山" : 所.林 >= 0.15 ? "近在の林" : "近在の野");
