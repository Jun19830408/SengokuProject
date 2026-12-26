/* 実際の土地の盤。詰めた地形の元（moto/<名>.json）を解き、描くための細かい盤（八メートルおき）を起こす。
   元に入っているのは、粗い標高（盤の内は三十メートルおき、まわりは六十・百五十メートルおき）、森か否か、川筋・街道・村のおおよその点だけ。
   細かい尾根と沢、川の掘り込みと水の位、曲がり角のなめらかな道、家並みは、ここで計算して起こす（見映えのためで、もとのデータには無い） */
import { clamp, mix, sm } from "./gl.js";
import { 乱 } from "./sozai.js";
import { 読み手, 層を通す } from "./fugou.js";

const 解く = (字) => { const s = atob(字), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
/* 端のつながらない揺らぎ（−一〜一） */
const 揺らぎ = (種, n = 64) => { const R = 乱(種), G = new Float32Array(n * n).map(() => R() * 2 - 1), m = n - 1; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = (j & m) * n, q = ((j + 1) & m) * n, c = i & m, d = (i + 1) & m; return (G[p + c] * (1 - u) + G[p + d] * u) * (1 - v) + (G[q + c] * (1 - u) + G[q + d] * u) * v; }; };
/* 三次の重み（ミッチェルとネトラバリの式。角を立てず、なまりすぎもしない） */
const 三次 = (t) => { const a = Math.abs(t); return a < 1 ? (7 * a * a * a - 12 * a * a + 16 / 3) / 6 : a < 2 ? (-7 / 3 * a * a * a + 12 * a * a - 20 * a + 32 / 3) / 6 : 0; };
/* 粗い並び V（w×h、s おき、左上は −余）から、別の升（gw×gh、g おき、左上は −外）へ引き伸ばす */
function 引き伸ばす(V, w, h, s, 余, gw, gh, g, 外) {
  const 重 = (数, m) => { const 番 = new Int32Array(数), 値 = new Float32Array(数 * 4); for (let i = 0; i < 数; i++) { const x = (i * g - 外 + 余) / s, k = Math.floor(x); 番[i] = k; for (let q = 0; q < 4; q++) 値[i * 4 + q] = 三次(x - (k - 1 + q)); } return [番, 値, m]; };
  const [cx, vx] = 重(gw), [cy, vy] = 重(gh), 中 = new Float32Array(gw * h), 出 = new Float32Array(gw * gh);
  for (let j = 0; j < h; j++) for (let i = 0; i < gw; i++) { let a = 0; for (let q = 0; q < 4; q++) a += V[j * w + clamp(cx[i] - 1 + q, 0, w - 1)] * vx[i * 4 + q]; 中[j * gw + i] = a; }
  for (let j = 0; j < gh; j++) { const r = [0, 1, 2, 3].map((q) => clamp(cy[j] - 1 + q, 0, h - 1) * gw), [a, b, c, d] = vy.subarray(j * 4, j * 4 + 4); for (let i = 0; i < gw; i++) 出[j * gw + i] = 中[r[0] + i] * a + 中[r[1] + i] * b + 中[r[2] + i] * c + 中[r[3] + i] * d; }
  return 出; }
/* 五つの升で均すことを n 度くり返す */
export function 均す(V, w, h, n) { let a = Float32Array.from(V), b = new Float32Array(V.length); for (let k = 0; k < n; k++) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; b[o] = (a[o] * 2 + a[i ? o - 1 : o] + a[i < w - 1 ? o + 1 : o]) / 4; } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; a[o] = (b[o] * 2 + b[j ? o - w : o] + b[j < h - 1 ? o + w : o]) / 4; } } return a; }
/* 折れ線を、点を通るなめらかな線に直す（刻みはおよそ 歩）。三つめの値（水の位）も一緒に運ぶ */
function 曲げる(P, 歩) { const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], m = Math.max(2, Math.floor(Math.hypot(c[0] - b[0], c[1] - b[1]) / 歩)); for (let k = 0; k < m; k++) { const t = k / m, q = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); o.push(b.length > 2 ? [q(0), q(1), mix(b[2], c[2], t)] : [q(0), q(1)]); } } o.push(P[P.length - 1].slice()); return o; }

export function 実を起こす(元) {
  const 層 = {}; 層を通す(読み手(解く(元.料)), 元, null).forEach((V, k) => { 層[元.層[k].名] = { ...元.層[k], V }; });
  const { FW, FH } = 元, s = 8, gw = Math.ceil(FW / s) + 1, gh = Math.ceil(FH / s) + 1;

  /* ---- 盤の内。平地は一メートル刻みの段をならし、山はそのまま引き伸ばす ---- */
  const 板 = 層.板, 粗 = Float32Array.from(板.V, (v) => v * 板.刻), 粗均 = 均す(粗, 板.w, 板.h, 1), 粗平 = 均す(粗, 板.w, 板.h, 4), 傾粗 = new Float32Array(粗.length);
  for (let j = 0; j < 板.h; j++) for (let i = 0; i < 板.w; i++) { const o = j * 板.w + i, dx = 粗均[i < 板.w - 1 ? o + 1 : o] - 粗均[i ? o - 1 : o], dy = 粗均[j < 板.h - 1 ? o + 板.w : o] - 粗均[j ? o - 板.w : o]; 傾粗[o] = Math.hypot(dx, dy) / (2 * 板.s); }
  const 傾均 = 均す(傾粗, 板.w, 板.h, 1); for (let o = 0; o < 粗.length; o++) 粗[o] = mix(粗平[o], 粗[o], sm(0.045, 0.155, 傾均[o]));
  const 内 = 引き伸ばす(粗, 板.w, 板.h, 板.s, 0, gw, gh, s, 0), 傾 = 引き伸ばす(傾均, 板.w, 板.h, 板.s, 0, gw, gh, s, 0);
  /* 細かい尾根と沢（斜面だけ。標高の間隔より細かい襞を足す）と、平地のゆるい起伏 */
  const n1 = 揺らぎ(5), n2 = 揺らぎ(6), n3 = 揺らぎ(7), n4 = 揺らぎ(9);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, k = clamp((傾[o] - 0.08) / 0.25, 0, 1), x = i * s, y = j * s; if (k > 0) 内[o] += k * 7 * ((0.5 - Math.abs(n1(x / 170, y / 170))) + (0.5 - Math.abs(n2(x / 85, y / 85))) * 0.6 + (0.5 - Math.abs(n3(x / 40, y / 40))) * 0.4); if (k < 1) 内[o] += n4(x / 300, y / 300) * 0.5 * (1 - k); }

  /* ---- 川。水の位に合わせて岸を下げ、底を掘る ---- */
  const 川 = 元.川.map((r) => { const P = 曲げる(r.点, 20).filter(([x, y]) => x > -90 && x < FW + 90 && y > -90 && y < FH + 90); return { 名: r.名, 幅: r.幅, 河原: r.河原 || 0, 節: P.map((p) => [p[0], p[1]]), 位: P.map((p) => p[2]), 見幅: r.幅 < 10 ? Math.max(8, r.幅 * 1.6) : r.幅 }; }).filter((r) => r.節.length > 1);
  const 縁 = new Float32Array(gw * gh).fill(1e9), 位 = new Float32Array(gw * gh), 及 = 130;
  for (const r of 川) for (let n = 0; n + 1 < r.節.length; n++) { const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, 半 = r.幅 < 10 ? Math.max(r.幅 / 2, s * 1.1) : r.幅 / 2, R = 及 + 半;      // 升より細い小川は、升ふたつぶんの幅で掘る（掘り残した所で、流れが地に隠れて途切れるため）
     for (let j = Math.max(0, Math.ceil((Math.min(ay, by) - R) / s)); j <= Math.min(gh - 1, (Math.max(ay, by) + R) / s); j++) for (let i = Math.max(0, Math.ceil((Math.min(ax, bx) - R) / s)); i <= Math.min(gw - 1, (Math.max(ax, bx) + R) / s); i++) { const x = i * s, y = j * s, t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - 半, o = j * gw + i; if (d < 縁[o]) { 縁[o] = d; 位[o] = mix(r.位[n], r.位[n + 1], t); } } }
  for (let o = 0; o < 内.length; o++) { const e = 縁[o]; if (e > 及) continue; const w = 位[o]; if (e <= 0) { 内[o] = w - 0.5 - 1.6 * clamp(-e / 6, 0, 1); continue; } const h = Math.min(内[o], w + 0.9 + e * 0.05 + Math.max(0, e - 26) * 0.55); 内[o] = mix(e < 60 ? Math.max(h, w + 0.7 * clamp(e / 6, 0, 1)) : h, 内[o], sm(90, 及, e)); }
  const 盤内 = 均す(内, gw, gh, 1);

  /* ---- 盤の外。四十メートルおき。近い層から遠い層へ、境をぼかして移る ---- */
  const g = 40, 近 = 層.近, 遠 = 層.遠, 外余 = Math.floor(遠.余 / g) * g, ow = Math.floor((FW + 2 * 外余) / g) + 1, oh = Math.floor((FH + 2 * 外余) / g) + 1, 外 = 引き伸ばす(Float32Array.from(遠.V, (v) => v * 遠.刻), 遠.w, 遠.h, 遠.s, 遠.余, ow, oh, g, 外余);
  { const 近e = Math.floor(近.余 / g) * g, nw = Math.floor((FW + 2 * 近e) / g) + 1, nh = Math.floor((FH + 2 * 近e) / g) + 1, F = 引き伸ばす(Float32Array.from(近.V, (v) => v * 近.刻), 近.w, 近.h, 近.s, 近.余, nw, nh, g, 近e), 差 = (外余 - 近e) / g; for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { const o = (j + 差) * ow + i + 差; 外[o] = mix(外[o], F[j * nw + i], sm(0, 9, Math.min(i, j, nw - 1 - i, nh - 1 - j))); } }
  /* 遠い山の細かい襞（もとの間隔が粗いので、斜面にだけ足す） */
  { const a = 均す(外, ow, oh, 1); for (let j = 1; j < oh - 1; j++) for (let i = 1; i < ow - 1; i++) { const o = j * ow + i, k = clamp((Math.hypot(a[o + 1] - a[o - 1], a[o + ow] - a[o - ow]) / (2 * g) - 0.08) / 0.3, 0, 1); if (k <= 0) continue; const x = i * g, y = j * g; 外[o] += k * ((0.5 - Math.abs(n1(x / 520 + 9, y / 520))) * 34 + (0.5 - Math.abs(n2(x / 230, y / 230 + 5))) * 18); } }

  /* ---- 森 ---- */
  const 森を = (L, w, h, 刻, 外, 種) => { const F = 引き伸ばす(均す(L.V, L.w, L.h, 1), L.w, L.h, L.s, L.余, w, h, 刻, 外), n = 揺らぎ(種), o = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o[j * w + i] = 255 * sm(0.34, 0.66, F[j * w + i] + n(i * 刻 / (L.s * 2.2), j * 刻 / (L.s * 2.2)) * 0.16); return o; };
  const 森 = 森を(層.林, gw, gh, s, 0, 31), 森外 = 森を(層.林遠, ow, oh, g, 外余, 32); { const L = 層.林近, e = Math.floor(L.余 / g) * g, w = Math.floor((FW + 2 * e) / g) + 1, h = Math.floor((FH + 2 * e) / g) + 1, F = 森を(L, w, h, g, e, 33), 差 = (外余 - e) / g; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) 森外[(j + 差) * ow + i + 差] = F[j * w + i]; }

  const 道 = 元.道.map((r) => ({ 名: r.名, 幅: r.幅, 節: 曲げる(r.点, 14) })), 実 = { 名: 元.名, FW, FH, s, gw, gh, 内: 盤内, g, ow, oh, 外余, 外, 森, 森外, 川, 道, 村: 元.村, 陣: 元.陣 || {} };
  実.家 = 家を並べる(実); return 実;
}

/* 橋。道が川を横切る所に架ける（河原の広い川は、歩いて渡る）。規則（ba.js）と絵（chikei_jitsu.js）が、同じ所を使う */
export function 橋を拾う(実) { const 出 = []; for (const d of 実.道) for (const r of 実.川) { if (r.河原) continue; for (let i = 0; i + 1 < d.節.length; i++) for (let j = 0; j + 1 < r.節.length; j++) { const [ax, ay] = d.節[i], [bx, by] = d.節[i + 1], [cx, cy] = r.節[j], [ex, ey] = r.節[j + 1], q = (bx - ax) * (ey - cy) - (by - ay) * (ex - cx); if (!q) continue; const s = ((cx - ax) * (ey - cy) - (cy - ay) * (ex - cx)) / q, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / q; if (s < 0 || s >= 1 || u < 0 || u >= 1) continue; const l = Math.hypot(bx - ax, by - ay), n = [(bx - ax) / l, (by - ay) / l], 斜 = Math.abs(q) / l / Math.hypot(ex - cx, ey - cy); 出.push({ cx: ax + (bx - ax) * s, cy: ay + (by - ay) * s, nx: n[0], ny: n[1], ux: -n[1], uy: n[0], 長: d.幅 / 2, 半: Math.min(40, r.幅 / 2 / Math.max(0.4, 斜) + 3), 床: r.位[j] + 2.6 }); } } return 出; }

/* 家並み。村の内の街道に沿って三列に並べる（宿場は詰めて、村はまばらに）。街道から外れた村は、丸く散らす。数と所は見映えのための仮のもの */
function 家を並べる(実) { const { FW, FH, s, gw, gh, 内 } = 実, R = 乱(5), 家 = [], 高 = (x, y) => 内[clamp(Math.floor(y / s), 0, gh - 1) * gw + clamp(Math.floor(x / s), 0, gw - 1)], 近い = (P, x, y, r) => { const q = r * r; for (const p of P) { const a = p[0] - x, b = p[1] - y; if (a * a + b * b < q) return true; } return false; };
  const よし = (x, y, r) => { if (!(x > 20 && y > 20 && x < FW - 20 && y < FH - 20) || 実.川.some((k) => 近い(k.節, x, y, k.幅 / 2 + 16)) || 実.道.some((k) => 近い(k.節, x, y, 8.5))) return false; const h = [高(x - 10, y - 10), 高(x + 10, y - 10), 高(x - 10, y + 10), 高(x + 10, y + 10)]; return Math.max(...h) - Math.min(...h) <= 5 && !家.some((k) => Math.hypot(k.x - x, k.y - y) <= r); };
  for (const v of 実.村) { const d = 実.道.find((r) => r.名 === v.道); if (!d) { for (let n = 0; n < 60; n++) { const a = R() * 6.283, q = Math.sqrt(R()) * v.r * 0.75, x = v.x + Math.cos(a) * q, y = v.y + Math.sin(a) * q * 0.7; if (よし(x, y, 20)) 家.push({ x, y, hw: 5.8 + R() * 1.6, hh: 3.8 + R() * 0.7, 種: "家", 向: (R() - 0.5) * 0.5 }); } continue; }
    const P = d.節, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); let c = 0; P.forEach((p, i) => { if (Math.hypot(p[0] - v.x, p[1] - v.y) < Math.hypot(P[c][0] - v.x, P[c][1] - v.y)) c = i; });
    const 点 = (q) => { let i = 1; while (i < L.length - 1 && L[i] < q) i++; const t = clamp((q - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1); return [mix(P[i - 1][0], P[i][0], t), mix(P[i - 1][1], P[i][1], t), Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0])]; };
    [[11.5, v.宿 ? 13 : 21, v.宿 ? 0.92 : 0.72], [31, 19, v.宿 ? 0.62 : 0.45], [52, 26, v.宿 ? 0.35 : 0.22]].forEach(([奥, 間, 残], 列) => { for (let t = -v.r; t < v.r; t += 間) for (const 側 of [-1, 1]) { if (R() > 残 * (1 - 0.45 * (t / v.r) ** 2)) continue; const [px, py, a] = 点(L[c] + t + (R() - 0.5) * 4), o = 側 * (奥 + R() * 4), x = px - Math.sin(a) * o, y = py + Math.cos(a) * o; if (!よし(x, y, v.宿 ? 11.5 : 14)) continue;
      const r = R(), 種 = v.宿 && !列 && r < 0.45 ? "町家" : r < 0.52 && 列 ? "蔵" : r < 0.68 && 列 ? "納屋" : "家", 大 = 種 === "家" || 種 === "町家"; 家.push({ x, y, hw: 大 ? 5.6 + R() * 1.8 : 4 + R(), hh: 大 ? 3.7 + R() * 0.8 : 3 + R() * 0.5, 種, 向: a + (R() - 0.5) * 0.14 + (列 && R() < 0.3 ? Math.PI / 2 : 0) }); } }); }
  return 家; }
