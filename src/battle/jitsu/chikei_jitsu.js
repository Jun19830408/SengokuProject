/* 実際の土地の盤を量る。起こした地形（jitsu.js 実を起こす）から、描くための数の並びを作る。返すものの形は chikei.js 盤を量る と同じ。
   標高・森・川筋・街道は実際の土地のもの。木の一本ずつの所と種類、家の形は見映えのための仮のもの */
import { clamp, mix, sm, TAU, 画布 } from "./gl.js";
import { 乱 } from "./sozai.js";
import { 田を描く } from "./toji.js";
import { 橋を拾う } from "./jitsu.js";
import { 絵の浅さ, 瀬の節 } from "./se.js";
import { 揺らぎ, 隔てを読む, 隔てを書く, 隔ての図, 面の向きを量る, 木を升に分ける, 水の帯, 家と橋を組む, 外の網 } from "./buhin.js";
import { 城の隔たり } from "./shirogata.js";
import { 城の静かなものを組む, 城の動くものを組む, 曲輪を塗る, 水堀の面, 城の段を除く } from "./shiroe.js";

const 屋根 = { 瓦: [0.16, 0.172, 0.188], 板: [0.27, 0.225, 0.175], 茅: (r) => [0.30 + r * 0.08, 0.245 + r * 0.065, 0.155 + r * 0.03] };

/* 盤の外の街道・小道・川（街道ごとの戦場だけ。jitsu.js 外線）。盤の端で道と川がぷつりと切れて見えないよう、元のひろがりの端まで、六歩を一つの点にした絵に引く。
   線の縁からの隔たりを色の濃さで書く（24 − 濃さ×32 歩。線の内は負）。赤 … 道、緑 … 水、青 … 河原。ひろがりの端（端 歩）で消えてゆく。点に細さ（四つめ）があれば、その分だけ線を細くする。
   一度読むだけで、近くでは細く、遠くでは太く描ける（toji.js 外の線筆） */
function 外線を描く({ 角: [x0, y0, w, h], 道, 川, 端 = 160 }, FW, FH) { const 内か = (x, y) => x > 90 && y > 90 && x < FW - 90 && y < FH - 90; const k = 1 / 6, cw = Math.round(w * k), ch = Math.round(h * k), c = 画布(cw, ch), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, cw, ch); g.lineCap = g.lineJoin = "round"; g.globalCompositeOperation = "lighten";
  const 図 = (ら, 色, 幅) => { const 束 = new Map(); for (const r of ら) { const 太 = 幅(r), P = r.節; if (!(太 > 0)) continue; let 前 = null; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay, , a = 1] = P[i], [bx, by, , b = 1] = P[i + 1]; if (内か(ax, ay) && 内か(bx, by)) { 前 = null; continue; } const 細 = (a + b) / 2, v = 細 < 1 ? Math.round(太 * 細 - 30 * (1 - 細)) : 太; if (!束.has(v)) 束.set(v, new Path2D()); const q = 束.get(v); if (前 !== q) q.moveTo((ax - x0) * k, (ay - y0) * k); q.lineTo((bx - x0) * k, (by - y0) * k); 前 = q; } }
    for (let s = 0; s < 16; s++) { g.strokeStyle = 色(Math.round((s + 1) / 16 * 255)); for (const [v, q] of 束) { const w = v + (22 - s * 2) * 2; if (w > 0) { g.lineWidth = Math.max(0.4, w * k); g.stroke(q); } } } };
  図(川, (v) => `rgb(0,0,${v})`, (r) => (r.河原 ? r.幅 + Math.max(6, r.河原 - 20) : 0)); 図(川, (v) => `rgb(0,${v},0)`, (r) => Math.max(8, r.幅)); 図(道, (v) => `rgb(${v},0,0)`, (r) => r.幅);
  g.globalCompositeOperation = "source-over"; const 及 = 端 * k; for (const [ax, ay, bx, by, x, y, a, b] of [[0, 0, 及, 0, 0, 0, 及, ch], [cw, 0, cw - 及, 0, cw - 及, 0, 及, ch], [0, 0, 0, 及, 0, 0, cw, 及], [0, ch, 0, ch - 及, 0, ch - 及, cw, 及]]) { const q = g.createLinearGradient(ax, ay, bx, by); q.addColorStop(0, "rgba(0,0,0,1)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x, y, a, b); }
  return c; }

/* 量りは一秒あまりかかるので、段に割って少しずつ進められるようにする（一段ごとに、その段の名を返す） */
/* 海と湖の岸を、描くために整える。返すものは、描く網の高さ 高 と、岸の色を塗るときに読む水の印 水。人や木の立つ高さ（丈）は、実の高さのまま。
   網は、海と湖の底だけ深くする（遠くの粗い網が、水面の上へ角になって出ないように）。
   城の盤では、堀の外に盛る土手や城山の裾（nawagata.js）が、海や湖の升まで持ち上げていることがある。底のはずの地が水面の上へ出て、水面に暗い四角が
   見えていた（久留米城・宇須岸館）ので、そういう升は、岸の線から 岸の落ち 歩のあいだに、水面の下まで下げる。升ごとに切り立てると、岸がのこぎりの歯のように見えるので、
   岸からの隔たり（水の印の濃さから量り、沖へは隣の升から継ぐ）で、なだらかに落とす。色の岸の線は、落ちた坂が水面に触れる所へ合わせる */
const 岸の落ち = 26;
export function 岸を整える(実) {
  const { 内, 水, 水位外, 城, s, gw, gh, g, ow, oh, 外余 } = 実; if (!水) return { 高: 内, 水 };
  const 高 = Float32Array.from(内), 沈 = new Float32Array(256); for (let f = 128; f < 256; f++) 沈[f] = 7 * sm(0.5, 0.9, f / 255);
  const 列 = Int32Array.from({ length: gw }, (_, i) => clamp(Math.round((i * s + 外余) / g), 0, ow - 1)), 湖の位 = (i, j) => 水位外[clamp(Math.round((j * s + 外余) / g), 0, oh - 1) * ow + 列[i]] - 0.3, 盛 = []; let i0 = gw, i1 = -1, j0 = gh, j1 = -1;
  for (let j = 0, o = 0; j < gh; j++) for (let i = 0; i < gw; i++, o++) { const f = 水[o]; if (f <= 127) continue; 高[o] -= 沈[f]; if (城 && 水位外 && 内[o] > 湖の位(i, j)) { 盛.push(o); if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; } }
  if (!盛.length) return { 高, 水 };
  /* 岸からの隔たり（岸の線の近くは印の濃さから、沖は隣の升から継ぐ） */
  i0 = Math.max(0, i0 - 5); i1 = Math.min(gw - 1, i1 + 5); j0 = Math.max(0, j0 - 5); j1 = Math.min(gh - 1, j1 + 5); const w = i1 - i0 + 1, h = j1 - j0 + 1, 隔 = new Float32Array(w * h), 斜 = s * Math.SQRT2, 印 = Uint8Array.from(水), 線 = new Float32Array(256), 果 = 岸の落ち + 18;
  for (let f = 0; f < 256; f++) 線[f] = f >= 254 ? 果 : 18 * Math.sin(Math.asin((2 * f) / 255 - 1) / 3);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0, o = (j + j0) * gw + i0; i < w; i++, k++, o++) 隔[k] = Math.max(0, 線[水[o]]);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { let d = 隔[k]; if (d <= 0) continue; if (i > 0 && 隔[k - 1] + s < d) d = 隔[k - 1] + s; if (j > 0) { const u = k - w; if (隔[u] + s < d) d = 隔[u] + s; if (i > 0 && 隔[u - 1] + 斜 < d) d = 隔[u - 1] + 斜; if (i < w - 1 && 隔[u + 1] + 斜 < d) d = 隔[u + 1] + 斜; } 隔[k] = d; }
  for (let j = h - 1, k = w * h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--, k--) { let d = 隔[k]; if (d <= 0) continue; if (i < w - 1 && 隔[k + 1] + s < d) d = 隔[k + 1] + s; if (j < h - 1) { const u = k + w; if (隔[u] + s < d) d = 隔[u] + s; if (i > 0 && 隔[u - 1] + 斜 < d) d = 隔[u - 1] + 斜; if (i < w - 1 && 隔[u + 1] + 斜 < d) d = 隔[u + 1] + 斜; } 隔[k] = d; }
  /* 先 … 岸の線から、落ちた坂が水面に触れる所まで。持ち上がった升の岸の側（二升まで）の陸へも及ぼし、色の岸の線をそこまで押し出す */
  const 先 = new Float32Array(w * h);
  for (const o of 盛) { const i = o % gw, j = (o - i) / gw, k = (j - j0) * w + i - i0, 位 = 湖の位(i, j), 上 = 内[o] - 位, e = 岸の落ち * (0.5 - Math.sin(Math.asin(1 - (2 * 上) / (上 + 7)) / 3)); 高[o] = mix(内[o], 位 - 7, sm(0, 岸の落ち, 隔[k])); if (e > 先[k]) 先[k] = e;
    if (隔[k] < 2.9 * s) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const x = i - i0 + a, y = j - j0 + b, q = y * w + x; if (x >= 0 && x < w && y >= 0 && y < h && 水[o + b * gw + a] <= 127 && e > 先[q]) 先[q] = e; } }
  for (let j = 0, k = 0; j < h; j++) for (let i = 0, o = (j + j0) * gw + i0; i < w; i++, k++, o++) { const e = 先[k], f = 水[o]; if (e > 0 && f > 0) 印[o] = Math.round(127.5 * (1 + Math.sin(3 * Math.asin(clamp(((f <= 127 ? 線[f] : 隔[k]) - e - 1) / 18, -0.5, 0.5))))); }
  return { 高, 水: 印 };
}
export function 実の盤を量る(実, 設) { const 手 = 実の盤を量る段(実, 設); for (;;) { const r = 手.next(); if (r.done) return r.value; } }
export function* 実の盤を量る段(実, 設 = {}) {
  const { FW, FH } = 実, 木倍 = 設.木倍 || 2.3, 刻ら = {}; let t0 = performance.now(); const 刻む = (名) => { const t = performance.now(); 刻ら[名] = Math.round(t - t0); t0 = t; };
  const 道ら = 実.野道 ? [...実.道, ...実.野道] : 実.道, 川ら = 実.川.map((r) => (r.見幅 > r.幅 ? { ...r, 幅: r.見幅 } : r));      // 細い小川は、兵の大きさ（実の三.二倍）に合わせて少し太く描く
  const 城 = 実.城 || null, 落 = 実.落橋 || null, 橋ら = 橋を拾う(実).filter((b) => !落 || Math.hypot(b.cx - 落.橋.cx, b.cy - 落.橋.cy) > 1);      // 城攻めの盤で落とされた橋は、動くもの（shiroe.js）の側で描く

  /* 図。甲 … 赤 道の縁、緑 森、青 踏まれた下草。乙 … 赤 川の縁、緑 河原、青 村の土 */
  const mw = 設.図 || 3072, mh = Math.round(mw * FH / FW), mk = mw / FW, 甲 = 画布(mw, mh), 乙 = 画布(mw, mh), ga = 甲.getContext("2d", { willReadFrequently: true }), gb = 乙.getContext("2d", { willReadFrequently: true });
  for (const g of [ga, gb]) { g.fillStyle = "#000"; g.fillRect(0, 0, mw, mh); }
  隔ての図(ga, mk, 道ら, (v) => `rgb(${v},0,0)`); 隔ての図(gb, mk, 川ら, (v) => `rgb(${v},0,0)`);
  gb.globalCompositeOperation = "lighter"; for (const h of 実.家) { const x = h.x * mk, y = h.y * mk, R = 15 * mk, q = gb.createRadialGradient(x, y, R * 0.2, x, y, R); q.addColorStop(0, "rgba(0,0,255,0.55)"); q.addColorStop(1, "rgba(0,0,255,0)"); gb.fillStyle = q; gb.beginPath(); gb.arc(x, y, R, 0, TAU); gb.fill(); }
  gb.globalCompositeOperation = "lighten"; gb.lineCap = gb.lineJoin = "round"; for (const r of 川ら) if (r.河原) for (let s = 0; s < 12; s++) { gb.strokeStyle = `rgb(0,${Math.round((s + 1) / 12 * 255)},0)`; gb.lineWidth = (r.幅 + r.河原 - s * 5) * mk; gb.beginPath(); r.節.forEach(([x, y], i) => (i ? gb.lineTo(x * mk, y * mk) : gb.moveTo(x * mk, y * mk))); gb.stroke(); }
  /* 川の瀬（歩いて渡れる浅い所。se.js）。両岸へ小石の原を広げ（乙の緑）、川の内へは瀬の印を書く（乙の青。引いた眺めで、瀬の水を明るく塗る） */
  if (実.瀬) for (const g of 実.瀬) { const r = 川ら[g.川], 筋 = (余, 幅, 色) => { const P = 瀬の節(r, g, 余); gb.strokeStyle = 色; gb.lineWidth = Math.max(1, 幅 * mk); gb.beginPath(); P.forEach(([x, y], i) => (i ? gb.lineTo(x * mk, y * mk) : gb.moveTo(x * mk, y * mk))); gb.stroke(); };
    for (let s = 0; s < 8; s++) 筋(-10 - s * 3, r.幅 + 30 - s * 3.4, `rgb(0,${Math.round((s + 1) / 8 * 235)},0)`); gb.lineCap = "butt"; for (let s = 0; s < 8; s++) 筋(34 - s * 9, r.幅 - 1, `rgb(0,0,${Math.round((s + 1) / 8 * 255)})`); gb.lineCap = "round"; }
  if (城) 曲輪を塗る(gb, mk, 実);
  /* 海と湖（街道ごとの戦場にだけある）。岸の十歩ほどを、河原と同じ砂の地にする（乙の緑）。水の内は、川と同じく岸からの隔たりを書く（乙の赤。
     地の色と水面の縁・木の植え方が、これを読む。地の網は遠くで粗くなり、その形のまま縁を切ると、岸が角ばって見えるため） */
  const 岸 = 岸を整える(実);
  if (実.水) { const { s: ws, gw: ww, gh: wh } = 実, 水 = 岸.水, D = gb.getImageData(0, 0, mw, mh), a = D.data; for (let j = 0; j < mh; j++) { const y = clamp(j / mk / ws, 0, wh - 1.001), q = y | 0, v = y - q; for (let i = 0; i < mw; i++) { const x = clamp(i / mk / ws, 0, ww - 1.001), p = x | 0, o = q * ww + p; if (!(水[o] | 水[o + 1] | 水[o + ww] | 水[o + ww + 1])) continue; const u = x - p, f = ((水[o] * (1 - u) + 水[o + 1] * u) * (1 - v) + (水[o + ww] * (1 - u) + 水[o + ww + 1] * u) * v) / 255, m = (j * mw + i) * 4 + 1, k = 255 * sm(0.02, 0.5, f), 岸か = 隔てを書く(-18 * Math.sin(Math.asin(clamp(2 * f - 1, -1, 1)) / 3)); if (k > a[m]) a[m] = k; if (岸か > a[m - 1]) a[m - 1] = 岸か; } } gb.putImageData(D, 0, 0); }
  const 甲絵 = ga.getImageData(0, 0, mw, mh), 甲素 = 甲絵.data, 乙素 = gb.getImageData(0, 0, mw, mh).data, 図番 = (x, y) => (clamp(Math.round(y * mk), 0, mh - 1) * mw + clamp(Math.round(x * mk), 0, mw - 1)) * 4;
  const 道隔 = (x, y) => 隔てを読む(甲素[図番(x, y)]), 水隔 = (x, y) => 隔てを読む(乙素[図番(x, y)]);

  /* 森。設.開け … 木を伐り開いた所 [x, y, 半径] の並び（陣の所。兵が木に隠れないように、まばらな木だけを残す） */
  const 道空き = 城 ? 7 : 1;      // 城の盤では、道の両わきを余計に空ける（森の斜面を通る細い山道が、梢に隠れて切れたように見えないように）
  const n4 = 揺らぎ(41), 林升 = 実.s, 林w = 実.gw, 林h = 実.gh, 山林 = new Float32Array(林w * 林h), 疎林 = new Float32Array(林w * 林h);
  { const 隔 = new Float32Array(林w * 林h).fill(1e9), 及 = 60; for (const [x, y, r] of 設.開け || []) for (let j = Math.max(0, Math.ceil((y - r - 及) / 林升)); j <= Math.min(林h - 1, (y + r + 及) / 林升); j++) for (let i = Math.max(0, Math.ceil((x - r - 及) / 林升)); i <= Math.min(林w - 1, (x + r + 及) / 林升); i++) { const q = j * 林w + i, d = Math.hypot(i * 林升 - x, j * 林升 - y) - r; if (d < 隔[q]) 隔[q] = d; }
    for (let q = 0; q < 山林.length; q++) { const f = 実.森[q] / 255; if (f <= 0) continue; const x = (q % 林w) * 林升, y = Math.floor(q / 林w) * 林升, m = 図番(x, y), v = f * sm(道空き, 道空き + 8, 隔てを読む(甲素[m])) * sm(3, 14, 隔てを読む(乙素[m])) * (1 - 乙素[m + 2] / 255), d = 隔[q], 開 = d >= 及 ? 1 : d <= 0 ? 0 : sm(0, 16, d - clamp(2 + n4(x / 60 + 3, y / 60) * 40 + n4(x / 26, y / 26 + 8) * 20, -10, 26)); 山林[q] = v * 開; 疎林[q] = v * (1 - 開); }
    if (実.柴) for (let q = 0; q < 山林.length; q++) { const f = 実.柴[q] / 255; if (f <= 0) continue; const x = (q % 林w) * 林升, y = Math.floor(q / 林w) * 林升, m = 図番(x, y); 疎林[q] = Math.max(疎林[q], f * sm(道空き, 道空き + 8, 隔てを読む(甲素[m])) * sm(3, 14, 隔てを読む(乙素[m])) * (1 - 乙素[m + 2] / 255) * sm(-6, 26, 隔[q])); } }
  const 引く = (図, x, y) => { const a = clamp(x / 林升, 0, 林w - 1.001), b = clamp(y / 林升, 0, 林h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * 林w + i; return (図[o] * (1 - u) + 図[o + 1] * u) * (1 - v) + (図[o + 林w] * (1 - u) + 図[o + 林w + 1] * u) * v; }, 山森 = (x, y) => 引く(山林, x, y);
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const o = (j * mw + i) * 4, v = 山森(i / mk, j / mk), w = 引く(疎林, i / mk, j / mk); if (v > 0.004) 甲素[o + 1] = Math.min(255, v * 255); if (w > 0.004) 甲素[o + 2] = Math.min(255, w * 255); if (実.畑) { const x = Math.min(林w - 1, Math.round(i / mk / 林升)), y = Math.min(林h - 1, Math.round(j / mk / 林升)); if (実.畑[y * 林w + x] | 実.畑[y * 林w + Math.min(林w - 1, x + 1)]) 甲素[o + 3] = 255 - 0.5 * 引く(実.畑, i / mk, j / mk); } } ga.putImageData(甲絵, 0, 0);
  if (実.田) 田を描く(乙, 実, mk); 刻む("道・川・森の図"); yield "道・川・森の図";

  /* 高さ。盤の内は実際の標高（川は岸から掘ってある）、外も実際の標高。境では、外を盤の縁の高さに寄せて段を作らない */
  const 刻み = 実.s, gw = 実.gw, gh = 実.gh, 高 = 実.内, { 外余, g: og, ow, oh } = 実;
  const 橋の上 = (x, y) => { for (const b of 橋ら) { const dx = x - b.cx, dy = y - b.cy; if (Math.abs(dx * b.ux + dy * b.uy) <= b.長 && Math.abs(dx * b.nx + dy * b.ny) <= b.半 + 4) return b; } return null; };
  const 内丈 = (x, y) => { const fx = clamp(x / 刻み, 0, gw - 1.001), fy = clamp(y / 刻み, 0, gh - 1.001), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j; return (高[j * gw + i] * (1 - a) + 高[j * gw + i + 1] * a) * (1 - b) + (高[(j + 1) * gw + i] * (1 - a) + 高[(j + 1) * gw + i + 1] * a) * b; };
  const 実外 = (x, y) => { const fx = clamp((x + 外余) / og, 0, ow - 1.001), fy = clamp((y + 外余) / og, 0, oh - 1.001), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, H = 実.外, h = (H[j * ow + i] * (1 - a) + H[j * ow + i + 1] * a) * (1 - b) + (H[(j + 1) * ow + i] * (1 - a) + H[(j + 1) * ow + i + 1] * a) * b, 先 = Math.max(-x - 外余, x - FW - 外余, -y - 外余, y - FH - 外余, 0); return h * (1 - 0.85 * sm(0, 5000, 先)); };
  const 外丈 = (x, y) => { const o = Math.hypot(Math.max(0, -x, x - FW), Math.max(0, -y, y - FH)); if (o <= 0) return 0; const k = sm(0, 160, o); return 実外(x, y) - 実外(clamp(x, 0, FW), clamp(y, 0, FH)) * (1 - k) - 内丈(x, y) * k; };
  const 丈 = (x, y) => 内丈(x, y) + 外丈(x, y);
  const 立丈 = (x, y) => { if (城 && 城の隔たり(城.形, x - 城.形.x, y - 城.形.y) < 0) return 城.台丈(x, y) + 城.段(x, y, false, true); const h = 内丈(x, y); if (落 && 落.仮) { const b = 落.橋, dx = x - b.cx, dy = y - b.cy; if (Math.abs(dx * b.ux + dy * b.uy) <= b.長 && Math.abs(dx * b.nx + dy * b.ny) <= b.半 + 4) return Math.max(h, b.床 + 0.4); } if (橋ら.length && 水隔(x, y) < 12) { const b = 橋の上(x, y); if (b) return Math.max(h, b.床 + 0.4); } return h; };   // 人の立つ高さ（橋の上は橋の床）
  /* 川の水面の高さ（川でなければ、うんと低い値）。水面は、水の位より四半歩だけ下（buhin.js 水の帯） */
  const 川位 = 実.川位, 水位 = 川位 && 川位.length === gw * gh ? (x, y) => { const w = 川位[clamp(Math.round(y / 刻み), 0, gh - 1) * gw + clamp(Math.round(x / 刻み), 0, gw - 1)]; return w === w ? w - 0.25 : -1e9; } : null;
  let 低 = 1e9, 峯 = -1e9; for (const v of 高) { if (v < 低) 低 = v; if (v > 峯) 峯 = v; }
  const 平高 = 城 ? 城の段を除く(実) : 高, 法画 = 面の向きを量る(平高, gw, gh, 刻み, [60, 260], 34, 実.野 ? 実.野.平 : null), 尾根か = (x, y) => 法画[(Math.min(gh - 1, Math.max(0, Math.round(y / 刻み))) * gw + Math.min(gw - 1, Math.max(0, Math.round(x / 刻み)))) * 4 + 3];
  刻む("面の向き"); yield "面の向き";

  /* 木。升目を崩して植える。今の山の林に寄せて、広葉樹を主に、杉・檜の群れと、尾根の松を混ぜる。丈は十数歩から二十数歩。森の縁と伐り開いた所には、若木と下草を置く */
  const Rk = 乱(3), 木 = [], 植える = (x, y, h, 型, 駒, 鏡, 色) => { 木.push(x, 丈(x, y), y, h, 型 + 駒 * 8, 鏡, 色, Rk()); }, 木数 = { 山: 0, 外: 0 };
  { const Ry = 乱(83), 間 = 設.山木の間 || 9.8, 残 = 設.残す木 == null ? 0.16 : 設.残す木; for (let j = 0; j * 間 < FH; j++) for (let i = 0; i * 間 < FW; i++) { const x = (i + 0.5) * 間, y = (j + 0.5) * 間, g = Math.min(林h - 1, Math.round(y / 林升)) * 林w + Math.min(林w - 1, Math.round(x / 林升)); if (山林[g] <= 0 && 疎林[g] <= 0) continue;
    const a = Ry(), b = Ry(), c = Ry(), d = Ry(), e = Ry(), X = x + (a - 0.5) * 間 * 0.95, Y = y + (b - 0.5) * 間 * 0.95, v = 山森(X, Y), 疎 = 引く(疎林, X, Y); if (X < 0 || Y < 0 || X > FW || Y > FH || 道隔(X, Y) < 4) continue;
    const 立つ = c <= v * 1.08, 独り = !立つ && c > 1 - 疎 * 残; if (!立つ && !独り) { if (d < v * (1 - v) * 3.4 + 疎 * 0.18) { 植える(X, Y, 2.2 + e * e * 5.6, 6, Math.floor(e * 2.99), a < 0.5 ? -1 : 1, b); 木数.山++; } continue; }
    const 群 = n4(X / 165 + 11, Y / 165) + n4(X / 60, Y / 60 + 4) * 0.5 + (d - 0.5) * 0.34, 尾 = 尾根か(X, Y) / 255, 型 = 尾 > 0.66 && c < 0.42 || (独り && (実.柴 ? b < 0.84 : c < 0.93)) ? (e < 0.5 ? 3 : 7) : 群 < 0.17 ? (e < 0.56 ? 4 : 5) : Math.floor(e * 2.99);
    植える(X, Y, (5.7 + a * 3.4 + d * d * 4.4) * 木倍 * (型 < 3 ? 1.02 : 型 === 3 || 型 === 7 ? 0.84 : 0.80) * (独り ? (実.柴 ? 0.40 + a * a * 0.52 : 0.62 + b * 0.36) : mix(0.60, 1, sm(0.25, 0.95, v))), 型, Math.floor(b * 2.99), a < 0.5 ? -1 : 1, d); 木数.山++;
    if (立つ && v < 0.93 && e < 0.62) { 植える(X + (c - 0.5) * 11, Y + (e / 0.62 - 0.5) * 11, 2.4 + b * b * 5.2, 6, Math.floor(a * 2.99), d < 0.5 ? -1 : 1, b); 木数.山++; } } }
  /* 一本立ちの木（hirano.js。街道ぎわ・川岸・畦・庭）。遠くでも残るように、間引きの番を小さくする */
  if (実.立木) for (const { x, y, 丈: h, 型 } of 実.立木) { if (道隔(x, y) < 2.2 || 水隔(x, y) < 2.5 || (実.水 && 引く(実.水, x, y) > 60)) continue; const a = Rk(), b = Rk(); 植える(x, y, h * 木倍 / 2.3, 型, Math.floor(a * 2.99), b < 0.5 ? -1 : 1, b); 木[木.length - 1] *= 0.3; 木数.山++; }
  /* 盤の外の縁の林。ここから先の森は、地の絵だけで表す */
  const 外の筋 = []; if (実.外線) for (const [ら, 余] of [[実.外線.川, 9], [実.外線.道, 5]]) for (const r of ら) for (let i = 0; i + 1 < r.節.length; i++) { const [ax, ay] = r.節[i], [bx, by] = r.節[i + 1], R = r.幅 / 2 + 余; if (Math.max(ax, bx) > -2700 && Math.min(ax, bx) < FW + 2700 && Math.max(ay, by) > -2700 && Math.min(ay, by) < FH + 2700 && !(ax > 60 && bx > 60 && ay > 60 && by > 60 && ax < FW - 60 && bx < FW - 60 && ay < FH - 60 && by < FH - 60)) 外の筋.push([ax, ay, bx - ax, by - ay, (bx - ax) ** 2 + (by - ay) ** 2 || 1, R]); }
  const 筋の上か = (x, y) => 外の筋.some(([ax, ay, dx, dy, L, R]) => { const t = clamp(((x - ax) * dx + (y - ay) * dy) / L, 0, 1); return Math.abs(x - ax - dx * t) < R && Math.abs(y - ay - dy * t) < R; });      // 盤の外の川と道の上には、木を立てない
  { const Ro = 乱(61), n = Math.round((FW + FH) * 1.4), 外林 = (x, y) => 実.森外[clamp(Math.round((y + 外余) / og), 0, oh - 1) * ow + clamp(Math.round((x + 外余) / og), 0, ow - 1)] / 255; for (let i = 0; i < n; i++) { const s = Ro() * 2 * (FW + FH), o = 8 + Ro() * 560, [x, y] = s < FW ? [s, -o] : s < 2 * FW ? [s - FW, FH + o] : s < 2 * FW + FH ? [-o, s - 2 * FW] : [FW + o, s - 2 * FW - FH], r = Ro(), q = Ro(); if (外林(x, y) < 0.35 + r * 0.4 || 筋の上か(x, y)) continue; 植える(x, y, (18 + q * 12) * 木倍 / 2.3, r < 0.6 ? Math.floor(r * 5) : 3 + Math.floor((r - 0.6) * 7.4), Math.floor(q * 2.99), q < 0.5 ? -1 : 1, r); 木数.外++; } }
  for (const { x, y, 丈: h, 型 } of [...(実.外立木 || []), ...(実.外木 || [])]) { const a = Rk(), b = Rk(); if (筋の上か(x, y)) continue; 植える(x, y, h * 木倍 / 2.3, 型, Math.floor(a * 2.99), b < 0.5 ? -1 : 1, b); 木[木.length - 1] *= 0.5; 木数.外++; }
  const { 木v, 木升 } = 木を升に分ける(木, FW, FH, (x, y) => (尾根か(x, y) > 168 ? 0.2 : 1));          // 尾根の木は、遠くでも残す（山の輪郭が毛羽立って見えるように）
  刻む("木"); yield "木";

  const 浅さ = 実.瀬 ? 絵の浅さ(実, 0, 40) : null, 堀の浅さ = (城 && 城.川の浅さ) || null;
  let [水v, 水i] = 水の帯(川ら, null, 実.瀬 ? (x, y, r) => { const v = 堀の浅さ ? 堀の浅さ(x, y, r) : 0.25; return 堀の浅さ && v < 0.2 ? v : r.深み ? mix(0.03, 0.95, 浅さ(x, y)) : 0.3; } : 堀の浅さ || (() => 0.25)), { 建v, 寄v, 家数 } = 家と橋を組む(実.外家 ? [...実.家, ...実.外家] : 実.家, 橋ら, 実.外家 ? 丈 : 内丈, 屋根);
  if (城) { const 静 = 城の静かなものを組む(実), V = new Float32Array(建v.length + 静.length); V.set(建v); V.set(静, 建v.length); 建v = V; }      // 城のものは、引いても大きさを変えない（寄v は家と橋のぶんだけ）
  /* 海と湖の水面（jitsu.js 水を据える の板）。川の水面と同じ筆で描く。筆は二つめの値の大きさで縁を透かすので、縁に当たらない値を入れ、
     波の模様は盤の所（x・y）で引く */
  const 板ら = [...(実.水面 || []), ...(城 ? 水堀の面(実).map(([x0, x1, y0, y1, h, 切]) => [x0, x1, y0, y1, h, true, 切]) : [])];      // 城の水堀は、縁を岸の印で切らず、四角のまま張る（際は、掘り下げた地に隠れる。折れ線の縄張りの城では、際の線で切った形 切 が付く）
  if (板ら.length) { const 川頂 = 水v.length / 7, 点数 = 板ら.reduce((n, q) => n + (q[6] ? q[6].length : 4), 0), V = new Float32Array(水v.length + 点数 * 7), I = new Uint32Array(水i.length + (点数 - 板ら.length * 2) * 3); V.set(水v); I.set(水i); let p = 水v.length, q = 水i.length, k = 川頂;
    for (const [x0, x1, y0, y1, 高さ, 堀, 切 = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]] of 板ら) { const 広 = 堀 ? 9e4 : 2e5; for (const [x, y] of 切) { V[p++] = x; V[p++] = 高さ - 0.05; V[p++] = y; V[p++] = x; V[p++] = y * 2 / 広; V[p++] = 0.1; V[p++] = 広; } for (let n = 1; n + 1 < 切.length; n++) { I[q++] = k; I[q++] = k + n; I[q++] = k + n + 1; } k += 切.length; }
    水v = V; 水i = I; }
  刻む("水と家と橋"); yield "水と家と橋";

  /* 盤の外。粗い網に、細かい面の向きと森を絵で貼る（赤・緑 … 面の向き、青 … 森、透 … 周りより高いか低いか） */
  const 外画 = new Uint8Array(ow * oh * 4); { const H = 実.外, 輪 = [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]; for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) { const o = j * ow + i, l = H[o - (i ? 1 : 0)], r = H[o + (i < ow - 1 ? 1 : 0)], u = H[o - (j ? ow : 0)], d = H[o + (j < oh - 1 ? ow : 0)], nx = -(r - l) / (2 * og), nz = -(d - u) / (2 * og), q = 1 / Math.sqrt(nx * nx + nz * nz + 1); let s = 0, c = 0; for (const [a, b] of 輪) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < ow && y < oh) { s += H[y * ow + x]; c++; } } 外画[o * 4] = (nx * q * 0.5 + 0.5) * 255 + 0.5; 外画[o * 4 + 1] = (nz * q * 0.5 + 0.5) * 255 + 0.5; 外画[o * 4 + 2] = 実.森外[o]; 外画[o * 4 + 3] = clamp(0.5 + (H[o] - s / c) / 60, 0, 1) * 255; } }
  const 刻列 = [0, 30, 70, 120, 180, 250, 330, 420, 520, 640]; while (刻列[刻列.length - 1] < 7450) { const v = 刻列[刻列.length - 1]; 刻列.push(Math.round(v + Math.min(v * 0.095, 設.外幅 || 150))); } 刻列.push(8600, 9700, 10650, 13000, 17000, 26000);      // 端は、霞に消える所まで平らに延ばす
  /* 盤の縁の細かい起伏と、粗い外の網とのあいだに隙間が出て、空の色が覗く。外の網の口を少し下げ、盤の下へ二十六歩もぐり込ませる */
  const 縁の丈 = (x, y) => { const o = Math.max(-x, x - FW, -y, y - FH); return 丈(x, y) - (o < -1 ? 4.2 : o < 1 ? 0.9 : 0); }; 刻列.unshift(-26);
  const { 外v, 外i, 外区 } = 外の網(FW, FH, 縁の丈, 刻列, 設.外細 || 160, 8);
  const 海 = !!(実.水外 && 実.田外); if (海) for (let o = 0; o < 実.水外.length; o++) 実.田外[o * 4 + 2] = 実.水外[o];      // 海と湖の印は、外の田の絵の青に載せる
  刻む("盤の外"); yield "盤の外";
  return { FW, FH, 刻み, gw, gh, 高: 岸.高, 法画, 甲, 乙, mw, mh, 低, 峯, 丈, 内丈, 立丈, 水位, 外丈, 道隔, 水隔, 山森, 道ら, 川ら, 橋ら, 木v, 木升, 木数, 水v, 水i, 建v, 寄v, 家数, 動建: 城 ? 城の動くものを組む(実, 内丈) : null, 外v, 外i, 外区, 外画: { 画: 外画, 田: 実.田外 || null, 海, ...(実.外線 ? { 線: 外線を描く(実.外線, FW, FH), 線角: 実.外線.角 } : {}), w: ow, h: oh, 四角: [-外余, -外余, (ow - 1) * og, (oh - 1) * og] }, 刻ら };
}
