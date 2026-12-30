/* 盤を量る二つの手（chikei.js ＝ いまの盤、chikei_jitsu.js ＝ 実際の土地の盤）が、ともに使う部品 */
import { clamp, mix, nrm, cross } from "./gl.js";
import { 乱 } from "./sozai.js";

/* 値の揺らぎ（端のつながらない、盤の所で引くもの） */
export const 揺らぎ = (種, n = 64) => { const R = 乱(種), G = new Float32Array(n * n).map(() => R()), 輪 = (a) => (a % n + n) % n; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), i0 = 輪(i), i1 = i0 + 1 === n ? 0 : i0 + 1, j0 = 輪(j), 上 = j0 * n, 下 = j0 + 1 === n ? 0 : 上 + n; return mix(mix(G[上 + i0], G[上 + i1], u), mix(G[下 + i0], G[下 + i1], u), v) - 0.5; }; };

/* 線（道・川）の縁からの隔たりの図を引く。赤か緑の値 v から、隔たり ＝ 67 − v/255×96（歩。線の内は負） */
export const 隔てを読む = (v) => 67 - v / 255 * 96, 隔てを書く = (d) => Math.max(0, Math.min(255, (67 - d) / 96 * 255));
export function 隔ての図(g, k, ら, 色) { g.globalCompositeOperation = "lighten"; g.lineCap = "round"; g.lineJoin = "round"; for (let s = 0; s < 32; s++) { const 余 = 64 - s * 3, v = Math.round((s + 1) / 32 * 255); g.strokeStyle = 色(v); for (const r of ら) { const w = r.幅 + 余 * 2; if (w <= 0) continue; g.lineWidth = Math.max(0.4, w * k); g.beginPath(); r.節.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.stroke(); } } }

/* 面の向きと、周りより高いか低いか（谷は暗く、尾根は明るく）。幅 … 近い均しと遠い均しの半幅（歩）、割 … 近い均しとの差を割る数
   平 … 平らさの印（〇〜二五五。hirano.js）。平野の低い段や窪みは差が数mしかなく、山と同じ量り方では陰影に出ないので、平らな所ほど強めて写す */
export function 面の向きを量る(高, gw, gh, 刻み, 幅, 割, 平 = null) {
  const 均す = (元, r) => { const a = new Float32Array(元.length), b = new Float32Array(元.length); for (let j = 0; j < gh; j++) { let s = 0; for (let i = -r; i <= r; i++) s += 元[j * gw + clamp(i, 0, gw - 1)]; for (let i = 0; i < gw; i++) { a[j * gw + i] = s / (2 * r + 1); s += 元[j * gw + Math.min(gw - 1, i + r + 1)] - 元[j * gw + Math.max(0, i - r)]; } } for (let i = 0; i < gw; i++) { let s = 0; for (let j = -r; j <= r; j++) s += a[clamp(j, 0, gh - 1) * gw + i]; for (let j = 0; j < gh; j++) { b[j * gw + i] = s / (2 * r + 1); s += a[Math.min(gh - 1, j + r + 1) * gw + i] - a[Math.max(0, j - r) * gw + i]; } } return b; };
  const 近均 = 均す(高, Math.max(2, Math.round(幅[0] / 刻み))), 遠均 = 均す(近均, Math.max(4, Math.round(幅[1] / 刻み))), 法画 = new Uint8Array(gw * gh * 4);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, l = 高[o - (i ? 1 : 0)], r = 高[o + (i < gw - 1 ? 1 : 0)], u = 高[o - (j ? gw : 0)], d = 高[o + (j < gh - 1 ? gw : 0)], 強 = 平 ? 平[o] / 255 : 0, mx = -(r - l) / (2 * 刻み), mz = -(d - u) / (2 * 刻み), m = Math.sqrt(mx * mx + mz * mz), 増 = 強 && m > 1e-5 ? 1 + 0.11 * 強 * (1 - Math.exp(-m / 0.05)) / m : 1, nx = mx * 増, nz = mz * 増, q = 1 / Math.sqrt(nx * nx + nz * nz + 1); 法画[o * 4] = (nx * q * 0.5 + 0.5) * 255 + 0.5; 法画[o * 4 + 1] = (q * 0.5 + 0.5) * 255 + 0.5; 法画[o * 4 + 2] = (nz * q * 0.5 + 0.5) * 255 + 0.5; 法画[o * 4 + 3] = clamp(0.5 + (高[o] - 近均[o]) / (割 * (1 - 0.3 * 強)) + (近均[o] - 遠均[o]) / (150 * (1 - 0.84 * 強)), 0, 1) * 255; }
  return 法画; }

/* 木を升ごとに分ける（升 二百五十六歩）。升の中は、遠くで間引くための番（八つめの値）の小さい順。重 … 番に掛ける重み（小さいほど、遠くでも残す） */
export function 木を升に分ける(木, FW, FH, 重 = null) {
  const 升 = 256, 余升 = 3, cx = Math.ceil(FW / 升) + 余升 * 2, cy = Math.ceil(FH / 升) + 余升 * 2, 箱 = Array.from({ length: cx * cy }, () => []); for (let i = 0; i < 木.length; i += 8) 箱[clamp(Math.floor(木[i + 2] / 升) + 余升, 0, cy - 1) * cx + clamp(Math.floor(木[i] / 升) + 余升, 0, cx - 1)].push(i);
  const 木v = new Float32Array(木.length), 木升 = []; let q = 0; if (重) for (let i = 0; i < 木.length; i += 8) 木[i + 7] *= 重(木[i], 木[i + 2]);
  箱.forEach((L, c) => { if (!L.length) return; L.sort((a, b) => 木[a + 7] - 木[b + 7]); let lo = 1e9, hi = -1e9; const s = q; L.forEach((i, n) => { for (let k = 0; k < 8; k++) 木v[q * 8 + k] = 木[i + k]; 木v[q * 8 + 7] = (n + 0.5) / L.length; lo = Math.min(lo, 木[i + 1]); hi = Math.max(hi, 木[i + 1] + 木[i + 3]); q++; }); 木升.push({ x: ((c % cx) - 余升 + 0.5) * 升, y: (Math.floor(c / cx) - 余升 + 0.5) * 升, lo, hi, 始: s, 数: L.length }); });
  return { 木v, 木升 }; }

/* 水の帯。川の芯に沿って、水の位に張る。頂 … 所3・流れの道のり・芯からの隔たり（−1〜1）・浅さ・幅
   位を … 所から水の位を引く手（引けない所は null）。r.位 があれば、川の節ごとの位を使う。浅さ … 所と川から、浅さ（〇〜一）を引く手 */
export function 水の帯(川ら, 位を, 浅さ) {
  const 水v = [], 水i = []; for (const r of 川ら) { const H = r.幅 / 2, P = r.節, 刻2 = Math.max(6, Math.min(16, r.幅 * 0.4)), 点 = [], 節位 = []; let L = 0; for (let i = 0; i + 1 < P.length; i++) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), n = Math.max(1, Math.ceil(d / 刻2)); for (let k = 0; k < n; k++) { const t = k / n; 点.push([mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t), L + d * t]); if (r.位) 節位.push(mix(r.位[i], r.位[i + 1], t)); } L += d; } 点.push([P[P.length - 1][0], P[P.length - 1][1], L]); if (r.位) 節位.push(r.位[P.length - 1]);
    /* 水の位は、芯に沿ってならす（升の荒れを出さない） */
    let 位 = r.位 ? 節位 : 点.map(([x, y]) => { const w = 位を(x, y); return w == null ? null : w; }); { let 前 = 位.find((v) => v != null); if (前 == null) 前 = 0; 位 = 位.map((v) => (v == null ? 前 : (前 = v))); for (let n = 0; n < 6; n++) 位 = 位.map((v, i) => (位[Math.max(0, i - 1)] + v * 2 + 位[Math.min(位.length - 1, i + 1)]) / 4); }
    const m = 7, 始 = 水v.length / 7; 点.forEach(([x, y, s], i) => { const a = 点[Math.max(0, i - 2)], b = 点[Math.min(点.length - 1, i + 2)], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / q, ny = (b[0] - a[0]) / q; for (let j = 0; j < m; j++) { const w = (j / (m - 1) * 2 - 1) * (H + 3), px = x + nx * w, py = y + ny * w; 水v.push(px, 位[i] - 0.25, py, s, w / H, 浅さ(px, py, r), r.幅); if (i && j) { const k = 始 + i * m + j; 水i.push(k - m - 1, k - 1, k - m, k - m, k - 1, k); } } }); }
  return [new Float32Array(水v), new Uint32Array(水i)]; }

/* 家と橋。箱と屋根を組む。頂 … 所3・面の向き3・色3・材（〇 土壁、一 茅、二 瓦、三 木、四 白壁）
   家の 向 … 棟の向き（弧度）。無ければ、横長なら東西・縦長なら南北。色ら … 屋根の色（瓦・板・茅） */
export const 屋根の色 = { 瓦: [0.20, 0.215, 0.235], 板: [0.36, 0.30, 0.235], 茅: (r) => [0.44 + r * 0.10, 0.355 + r * 0.08, 0.215 + r * 0.04] };
/* 家の寸（歩）。壁高 … 地から軒まで、出 … 軒の出、上 … 棟の高さ（軒から棟まで）を「短い側の半幅＋軒の出」で割った数 */
export const 家の寸 = (種) => { const 蔵 = 種 === "蔵", 瓦 = 蔵 || 種 === "本堂" || 種 === "山門" || 種 === "鐘楼" || 種 === "庫裏", 板 = 種 === "町家"; return { 壁高: 蔵 ? 8.5 : 種 === "本堂" ? 11 : 瓦 ? 8 : 板 ? 7 : 種 === "納屋" ? 5 : 6, 出: 蔵 ? 1 : 瓦 ? 3.5 : 板 ? 1.6 : 2.4, 上: 蔵 ? 0.62 : 瓦 ? 0.72 : 板 ? 0.42 : 1.02 }; };
export function 家と橋を組む(家ら, 橋ら, 内丈, 色ら = 屋根の色) {
  const 建 = [], 寄 = []; let 今 = null; const 面 = (P, 色, 材) => { const n = nrm(cross([P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]])); for (let i = 1; i + 1 < P.length; i++) for (const p of [P[0], P[i], P[i + 1]]) { 建.push(p[0], p[1], p[2], n[0], n[1], n[2], 色[0], 色[1], 色[2], 材); if (今) 寄.push((p[0] - 今[0]) * 256, (p[1] - 今[1]) * 256, (p[2] - 今[2]) * 256, 0); else 寄.push(0, 0, 0, 0); } };
  /* 向きをそろえる：芯 c から外を向かせる */
  const 外面 = (P, c, 色, 材) => { const n = cross([P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]]), m = [P[0][0] - c[0], P[0][1] - c[1], P[0][2] - c[2]]; 面(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? P.slice().reverse() : P, 色, 材); };
  const 箱を = (c, U, V, hu, hv, y0, y1, 色, 材, 蓋 = true) => { const q = (a, b, y) => [c[0] + U[0] * a * hu + V[0] * b * hv, y, c[1] + U[1] * a * hu + V[1] * b * hv], 芯 = [c[0], (y0 + y1) / 2, c[1]]; for (const [a0, b0, a1, b1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) 外面([q(a0, b0, y0), q(a1, b1, y0), q(a1, b1, y1), q(a0, b0, y1)], 芯, 色, 材); if (蓋) 外面([q(-1, -1, y1), q(1, -1, y1), q(1, 1, y1), q(-1, 1, y1)], 芯, 色, 材); };
  const Rh = 乱(71); let 家数 = 0; for (const h of 家ら) { const 横長 = h.hw >= h.hh, 傾 = h.向 != null, U = 傾 ? [Math.cos(h.向), Math.sin(h.向)] : 横長 ? [1, 0] : [0, 1], V = 傾 ? [-U[1], U[0]] : 横長 ? [0, 1] : [1, 0], a = Math.max(h.hw, h.hh), b = Math.min(h.hw, h.hh), r = Rh(), 角 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => (傾 ? 内丈(h.x + U[0] * p * h.hw + V[0] * q * h.hh, h.y + U[1] * p * h.hw + V[1] * q * h.hh) : 内丈(h.x + p * h.hw, h.y + q * h.hh))), 底 = Math.min(...角) - 0.6, 台 = Math.max(...角); 今 = [h.x, 台, h.y];
    const 蔵 = h.種 === "蔵", 瓦 = 蔵 || h.種 === "本堂" || h.種 === "山門" || h.種 === "鐘楼" || h.種 === "庫裏", 板 = h.種 === "町家", { 壁高, 出, 上 } = 家の寸(h.種), 軒 = 台 + 壁高, 棟高 = 軒 + (b + 出) * 上, 壁色 = 蔵 ? [0.72, 0.70, 0.64] : 瓦 ? [0.36, 0.27, 0.19] : [0.38 + r * 0.06, 0.29 + r * 0.05, 0.19 + r * 0.03], 屋色 = 瓦 ? 色ら.瓦 : 板 ? 色ら.板 : 色ら.茅(r), 屋材 = 瓦 ? 2 : 板 ? 3 : 1, 壁材 = 蔵 ? 4 : 瓦 || 板 ? 3 : 0;
    箱を([h.x, h.y], U, V, a - 0.6, b - 0.6, 底, 軒 + 0.3, 壁色, 壁材, false);
    const q = (s, t, y) => [h.x + U[0] * s + V[0] * t, y, h.y + U[1] * s + V[1] * t], A = a + 出, B = b + 出, 芯 = [h.x, 台, h.y], 詰 = 蔵 || 板 ? 0 : Math.min(A * 0.86, B * (瓦 ? 0.7 : 0.92)), 棟 = A - 詰, 垂 = 蔵 || 板 ? 0.5 : 1.1;
    外面([q(-A, -B, 軒), q(A, -B, 軒), q(棟, 0, 棟高), q(-棟, 0, 棟高)], 芯, 屋色, 屋材); 外面([q(-A, B, 軒), q(A, B, 軒), q(棟, 0, 棟高), q(-棟, 0, 棟高)], 芯, 屋色, 屋材);
    for (const s of [-1, 1]) 外面([q(s * A, -B, 軒), q(s * A, B, 軒), q(s * 棟, 0, 棟高)], 芯, 詰 ? 屋色 : 壁色, 詰 ? 屋材 : 壁材);
    箱を([h.x, h.y], U, V, A, B, 軒 - 垂, 軒, 屋色.map((v) => v * 0.62), 屋材, false); 面([q(-A, -B, 軒 - 垂), q(A, -B, 軒 - 垂), q(A, B, 軒 - 垂), q(-A, B, 軒 - 垂)], 屋色.map((v) => v * 0.25), 3);
    if (!瓦 && !板) 箱を([h.x, h.y], U, V, 棟 + 1.2, 1.0, 棟高 - 0.9, 棟高 + 0.7, 屋色.map((v) => v * 0.78), 1); else if (瓦) 箱を([h.x, h.y], U, V, 棟 + 0.6, 0.8, 棟高 - 0.5, 棟高 + 0.8, 屋色.map((v) => v * 0.8), 2); 家数++; }
  今 = null; for (const b of 橋ら) { const U = [b.nx, b.ny], V = [b.ux, b.uy], L = b.半 + 5, w = b.長, y = b.床 + 0.25; 箱を([b.cx, b.cy], U, V, L, w, y - 0.7, y, [0.47, 0.36, 0.235], 3); for (const s of [-1, 1]) { const c = [b.cx + b.ux * w * s, b.cy + b.uy * w * s]; 箱を(c, U, V, L, 0.55, y - 1.6, y + 0.5, [0.36, 0.27, 0.18], 3); const n = Math.max(2, Math.round(L * 2 / 16)); for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * (L - 1.5), p = [c[0] + b.nx * t, c[1] + b.ny * t]; 箱を(p, U, V, 0.5, 0.5, 内丈(p[0], p[1]) - 1.5, y + 3.4, [0.33, 0.25, 0.165], 3); } 箱を(c, U, V, L, 0.28, y + 2.7, y + 3.2, [0.40, 0.31, 0.20], 3); } }
  return { 建v: new Float32Array(建), 寄v: Int16Array.from(寄, (v) => clamp(Math.round(v), -32767, 32767)), 家数 }; }

/* 盤の外の地の網（縁から外へ、だんだん粗く）。頂 … 所3・面の向き3。刻列 … 縁からの隔たりの並び、N … 一辺の刻み数
   分 … 一辺をいくつに区切るか（〇なら区切らず、いつも全部を描く）。区切ると、映る区だけを描ける（外区：囲む箱と、三角の並びの始めと数） */
export function 外の網(FW, FH, F, 刻列, N, 分 = 0) {
  const 外v = [], 外i = [], 外区 = [], 全 = N * 4, 所 = (k, o) => { const s = Math.floor(k / N) % 4, t = (k % N) / N, w = FW + 2 * o, h = FH + 2 * o; return s === 0 ? [-o + t * w, -o] : s === 1 ? [FW + o, -o + t * h] : s === 2 ? [FW + o - t * w, FH + o] : [-o, FH + o - t * h]; };
  刻列.forEach((o, j) => { for (let k = 0; k <= 全; k++) { const [x, y] = 所(k % 全, o), e = 14 + o * 0.03, n = nrm([-(F(x + e, y) - F(x - e, y)) / (2 * e), 1, -(F(x, y + e) - F(x, y - e)) / (2 * e)]); 外v.push(x, F(x, y), y, ...n); if (!分 && j && k) { const m = j * (全 + 1) + k, p = m - 全 - 1; 外i.push(p - 1, m - 1, p, p, m - 1, m); } } });
  if (分) { const 幅 = N / 分, 段 = 13; for (let j0 = 0; j0 < 刻列.length - 1; j0 += 段) for (let k0 = 0; k0 < 全; k0 += 幅) { const 始 = 外i.length, 箱 = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let j = j0; j <= Math.min(刻列.length - 1, j0 + 段); j++) for (let k = k0; k <= k0 + 幅; k++) { const m = j * (全 + 1) + k; for (let q = 0; q < 3; q++) { const v = 外v[m * 6 + q]; if (v < 箱[q]) 箱[q] = v; if (v > 箱[q + 3]) 箱[q + 3] = v; } if (j > j0 && k > k0) { const p = m - 全 - 1; 外i.push(p - 1, m - 1, p, p, m - 1, m); } } 外区.push({ 箱, 始, 数: 外i.length - 始 }); } }
  else 外区.push({ 箱: null, 始: 0, 数: 外i.length });
  return { 外v: new Float32Array(外v), 外i: new Uint32Array(外i), 外区 }; }
