/* 見本の素材。木は枝葉の札を数千枚組んだ立体を作り、八方から見た姿（色・面の向き・奥行き）を一枚の画に焼く。
   草と土は端のつながる画を筆で描く。外からの絵は使わない */
export const 乱 = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* 葉の札の画（256×256 を四つに割る：左上 針葉の小枝、右上 広葉の房、左下 松の葉の束、右下 幹の肌） */
export function 葉の画() {
  const n = 512, h = n / 2, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), R = 乱(77); g.clearRect(0, 0, n, n); g.lineCap = "round";
  const 緑 = (v, 黄 = 0) => `rgb(${(v * (0.62 + 黄 * 0.35)) | 0},${v | 0},${(v * (0.42 - 黄 * 0.12)) | 0})`;
  // 針葉の小枝。左（根）から右（先）へ伸びる軸に、羽根のように小枝が並ぶ
  g.save(); g.beginPath(); g.rect(0, 0, h, h); g.clip();
  for (let b = 0; b < 30; b++) for (const s of [-1, 1]) { const u = 0.04 + b / 30 * 0.9, x0 = u * h, y0 = h / 2, L = h * 0.42 * Math.pow(1 - u * 0.86, 0.75) * (0.8 + R() * 0.35), an = s * (0.95 - u * 0.35) + (R() - 0.5) * 0.24;
    const x1 = x0 + Math.cos(an) * L, y1 = y0 + Math.sin(an) * L; g.strokeStyle = "rgb(70,62,40)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const m = Math.round(L / 2.4); for (let k = 0; k < m; k++) for (const t of [-1, 1]) { const q = k / m, x = mix(x0, x1, q), y = mix(y0, y1, q), l = 9.5 * (1 - q * 0.45) * (0.8 + R() * 0.4), a2 = an + t * (0.75 + R() * 0.25);
      g.strokeStyle = 緑(92 + R() * 60 + q * 48, R() * 0.35 + q * 0.2); g.lineWidth = 2.0; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a2) * l, y + Math.sin(a2) * l); g.stroke(); } }
  g.restore();
  // 広葉の房
  g.save(); g.beginPath(); g.rect(h, 0, h, h); g.clip();
  for (let k = 0; k < 9; k++) { g.strokeStyle = "rgb(84,70,48)"; g.lineWidth = 2; g.beginPath(); g.moveTo(h * 1.5, h * 0.55); g.lineTo(h * 1.5 + Math.cos(k * 0.7) * h * 0.4, h * 0.5 + Math.sin(k * 0.7) * h * 0.4); g.stroke(); }
  for (let k = 0; k < 330; k++) { const a = R() * TAU, r = Math.sqrt(R()) * h * 0.44, x = h * 1.5 + Math.cos(a) * r, y = h * 0.5 + Math.sin(a) * r; g.save(); g.translate(x, y); g.rotate(R() * TAU); g.fillStyle = 緑(100 + R() * 92, 0.15 + R() * 0.45); g.beginPath(); g.ellipse(0, 0, 9 + R() * 4, 4.6 + R() * 2, 0, 0, TAU); g.fill(); g.strokeStyle = "rgba(30,50,14,0.4)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.stroke(); g.restore(); }
  g.restore();
  // 松の葉の束（放射状）
  g.save(); g.beginPath(); g.rect(0, h, h, h); g.clip();
  for (let k = 0; k < 34; k++) { const a = R() * TAU, r = Math.sqrt(R()) * h * 0.30, x = h * 0.5 + Math.cos(a) * r, y = h * 1.5 + Math.sin(a) * r; for (let j = 0; j < 34; j++) { const b = R() * TAU, l = 20 + R() * 17; g.strokeStyle = 緑(84 + R() * 84, 0.12 + R() * 0.3); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); } }
  g.restore();
  // 幹の肌
  g.fillStyle = "rgb(104,80,60)"; g.fillRect(h, h, h, h); for (let k = 0; k < 900; k++) { const x = h + R() * h, y = h + R() * h, v = R(); g.strokeStyle = v < 0.55 ? `rgba(48,34,26,${0.3 + R() * 0.4})` : `rgba(170,136,106,${0.2 + R() * 0.3})`; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 5, y + 10 + R() * 34); g.stroke(); }
  return c;
}

/* 木の立体。丈を一とする。頂点＝所3・面の向き3・画の所2・陰り1・色の振れ1 */
class 組み { constructor() { this.a = []; }
  札(p, u, v, n, r, 陰, 振) { // p 芯、u 右の半分、v 上の半分、n 光を受ける向き、r 画の升 [u0,v0,u1,v1]
    const q = (s, t) => [p[0] + u[0] * s + v[0] * t, p[1] + u[1] * s + v[1] * t, p[2] + u[2] * s + v[2] * t], P = [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], T = [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]];
    for (const i of [0, 1, 2, 0, 2, 3]) this.a.push(...P[i], ...n, ...T[i], 陰, 振); }
  筒(p0, p1, r0, r1, 陰, m = 7) { const d = nrm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]), a = nrm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(d, a);
    for (let k = 0; k < m; k++) { const f = (j, r, p) => { const t = j / m * TAU, c = Math.cos(t), s = Math.sin(t), n = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; return [[p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n]; };
      const A = f(k, r0, p0), B = f(k + 1, r0, p0), C = f(k + 1, r1, p1), D = f(k, r1, p1), u0 = 0.52 + k / m * 0.46, u1 = 0.52 + (k + 1) / m * 0.46;
      for (const [q, u, v] of [[A, u0, 0.98], [B, u1, 0.98], [C, u1, 0.52], [A, u0, 0.98], [C, u1, 0.52], [D, u0, 0.52]]) this.a.push(...q[0], ...q[1], u, v, 陰, 0); } } }
const 升 = { 針: [0.004, 0.004, 0.496, 0.496], 広: [0.504, 0.004, 0.996, 0.496], 松: [0.004, 0.504, 0.496, 0.996] };

export function 杉の形(seed, 太 = 0.17, 尖 = 0.85) { const R = 乱(seed), M = new 組み(); M.筒([0, -0.02, 0], [0, 0.55, 0], 0.017, 0.011, 0.55); M.筒([0, 0.55, 0], [0, 0.985, 0], 0.011, 0.002, 0.8);
  const 段 = 36; for (let i = 0; i < 段; i++) { const t = i / (段 - 1), y = 0.13 + 0.85 * Math.pow(t, 0.94), 長 = (太 * Math.pow(1 - t, 尖) + 0.012) * (0.86 + R() * 0.3) * (t < 0.09 ? 0.55 + t * 5 : 1), n = Math.max(4, Math.round(5 + (1 - t) * 4)), a0 = R() * TAU;
    for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU + (R() - 0.5) * 0.6, L = 長 * (0.72 + R() * 0.42), 仰 = mix(-0.42, 0.55, Math.pow(t, 1.1)) + (R() - 0.5) * 0.25, ca = Math.cos(a), sa = Math.sin(a), m = Math.max(2, Math.round(L / 0.027));
      for (let j = 0; j < m; j++) { const q = (j + 0.75) / m, 垂 = -0.55 * q * q * L * (1 - t * 0.7), p = [ca * L * q, y + L * q * Math.sin(仰) + 垂, sa * L * q], s = (0.030 + 0.012 * (1 - t)) * (0.85 + R() * 0.45);
        const d = nrm([ca, Math.sin(仰) - 0.9 * q * (1 - t * 0.6), sa]), 横0 = nrm(cross([0, 1, 0], d)), 転 = (R() - 0.5) * 1.9, 上0 = cross(d, 横0), 横 = [横0[0] * Math.cos(転) + 上0[0] * Math.sin(転), 横0[1] * Math.cos(転) + 上0[1] * Math.sin(転), 横0[2] * Math.cos(転) + 上0[2] * Math.sin(転)];
        const 法 = nrm([ca * 0.95 + (R() - 0.5) * 0.7, 0.62 + (R() - 0.5) * 0.6, sa * 0.95 + (R() - 0.5) * 0.7]);
        M.札(p, [d[0] * s, d[1] * s, d[2] * s], [横[0] * s * 0.92, 横[1] * s * 0.92, 横[2] * s * 0.92], 法, 升.針, mix(0.20, 1, Math.pow(q, 1.15)) * mix(0.62, 1, t), (R() - 0.5) * 2 + (q > 0.8 ? 0.5 : 0)); } } }
  return new Float32Array(M.a); }

export function 松の形(seed) { const R = 乱(seed), M = new 組み(), 曲 = (R() - 0.5) * 0.16, 曲2 = (R() - 0.5) * 0.12, 芯 = (t) => [Math.sin(t * 2.6) * 曲, t, Math.sin(t * 3.3 + 1) * 曲2 - Math.sin(1) * 曲2];
  for (let i = 0; i < 12; i++) { const a = 芯(i / 12 * 0.94), b = 芯((i + 1) / 12 * 0.94); if (i === 0) a[1] = -0.02; M.筒(a, b, 0.021 * (1 - i / 12 * 0.72), 0.021 * (1 - (i + 1) / 12 * 0.72), 0.75); }
  const 房 = []; const n = 13; for (let i = 0; i < n; i++) { const t = 0.42 + 0.54 * i / (n - 1), a = i * 2.4 + R() * 0.8, L = (0.27 * Math.pow(1.06 - t, 0.62) + 0.02) * (0.7 + R() * 0.5), p0 = 芯(t), p1 = [p0[0] + Math.cos(a) * L, p0[1] + 0.05 + R() * 0.03, p0[2] + Math.sin(a) * L]; M.筒(p0, p1, 0.007, 0.003, 0.6, 5); 房.push([p1, 0.095 * (1.18 - t * 0.55) * (0.8 + R() * 0.4), 0.034], [[mix(p0[0], p1[0], 0.6), mix(p0[1], p1[1], 0.6) + 0.02, mix(p0[2], p1[2], 0.6)], 0.075 * (1.15 - t * 0.5), 0.03]); }
  房.push([芯(0.95), 0.08, 0.045]);
  for (const [c, r, h] of 房) { const m = Math.round(56 * r / 0.08); for (let k = 0; k < m; k++) { const a = R() * TAU, q = Math.sqrt(R()), z = (R() * 2 - 1) * Math.sqrt(1 - q * q * 0.9), p = [c[0] + Math.cos(a) * r * q, c[1] + z * h, c[2] + Math.sin(a) * r * q], s = 0.030 * (0.8 + R() * 0.5), 法 = nrm([Math.cos(a) * q * 0.9 + (R() - 0.5) * 0.4, z * 0.8 + 0.6, Math.sin(a) * q * 0.9 + (R() - 0.5) * 0.4]), 軸 = nrm([R() - 0.5, (R() - 0.5) * 0.5, R() - 0.5]), 縦 = nrm(cross(軸, nrm([R() - 0.5, R() - 0.5, R() - 0.5])));
    M.札(p, 軸.map((v) => v * s), 縦.map((v) => v * s), 法, 升.松, mix(0.32, 1, clamp(z * 0.6 + 0.55, 0, 1)) * mix(0.6, 1, q), (R() - 0.5) * 2); } }
  return new Float32Array(M.a); }

export function 広葉の形(seed, 広 = 0.30) { const R = 乱(seed), M = new 組み(); M.筒([0, -0.02, 0], [0.01, 0.36, 0.01], 0.022, 0.014, 0.6);
  const 房 = [[0, 0.80, 0, 0.12]]; const n = 34; for (let i = 0; i < n; i++) { const a = i * 2.399 + R() * 0.7, t = (i + 0.5) / n, y = 0.32 + 0.58 * t, r = 広 * Math.pow(Math.sin(Math.PI * clamp(0.16 + t * 0.80, 0, 1)), 0.8) * (0.45 + R() * 0.62); 房.push([Math.cos(a) * r, y + (R() - 0.5) * 0.07, Math.sin(a) * r, 0.060 + R() * 0.050]); if (i % 3 === 1) M.筒([0.01, 0.3 + t * 0.25, 0.01], [Math.cos(a) * r * 0.85, y, Math.sin(a) * r * 0.85], 0.007, 0.002, 0.5, 5); }
  for (const [cx, cy, cz, r] of 房) { const m = Math.round(96 * r / 0.085); for (let k = 0; k < m; k++) { const d = nrm([R() * 2 - 1, R() * 2 - 1, R() * 2 - 1]), q = 0.45 + 0.6 * Math.sqrt(R()), p = [cx + d[0] * r * q, cy + d[1] * r * q * 0.8, cz + d[2] * r * q], s = 0.021 * (0.75 + R() * 0.7), 外 = nrm([p[0], (p[1] - 0.54) * 0.9, p[2]]), 法 = nrm([d[0] * 0.42 + 外[0] * 0.75 + (R() - 0.5) * 0.6, d[1] * 0.42 + 外[1] * 0.6 + 0.35, d[2] * 0.42 + 外[2] * 0.75 + (R() - 0.5) * 0.6]);
    const 軸 = nrm([R() - 0.5, (R() - 0.5) * 0.7, R() - 0.5]), 縦 = nrm(cross(軸, nrm([R() - 0.5, R() - 0.5, R() - 0.5]))), 深 = Math.hypot(p[0], (p[1] - 0.56) * 0.95, p[2]) / 0.34; M.札(p, 軸.map((v) => v * s), 縦.map((v) => v * s), 法, 升.広, mix(0.34, 1, clamp(深 * 0.80 + d[1] * 0.16, 0, 1)), (R() - 0.5) * 2); } }
  return new Float32Array(M.a); }

export function 茂みの形(seed) { const R = 乱(seed), M = new 組み(); const 房 = []; for (let i = 0; i < 7; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 0.42; 房.push([Math.cos(a) * q, 0.28 + R() * 0.3, Math.sin(a) * q, 0.26 + R() * 0.12]); }
  for (const [cx, cy, cz, r] of 房) for (let k = 0; k < 90; k++) { const d = nrm([R() * 2 - 1, R() * 1.6 - 0.5, R() * 2 - 1]), p = [cx + d[0] * r, Math.max(0.02, cy + d[1] * r), cz + d[2] * r], s = 0.095 * (0.8 + R() * 0.6), 軸 = nrm([R() - 0.5, R() - 0.5, R() - 0.5]), 縦 = nrm(cross(軸, nrm([R() - 0.5, R() - 0.5, R() - 0.5]))); M.札(p, 軸.map((v) => v * s), 縦.map((v) => v * s), nrm([d[0], d[1] + 0.5, d[2]]), 升.広, mix(0.3, 1, clamp(p[1] / 0.8, 0, 1)), (R() - 0.5) * 2); }
  return new Float32Array(M.a); }

/* 草むらの画（真上から見た草の絨毯。端がつながる）。赤緑青＝色、明暗は筆の重なり */
export function 草の絨毯(n = 1024) { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), R = 乱(31); g.fillStyle = "rgb(58,66,34)"; g.fillRect(0, 0, n, n); g.lineCap = "round";
  const 筆 = (x, y, a, L, w, st) => { g.strokeStyle = st; g.lineWidth = w; const dx = Math.cos(a) * L, dy = Math.sin(a) * L, k = (R() - 0.5) * 0.5; const 横 = x < 40 ? n : x > n - 40 ? -n : 0, 縦 = y < 40 ? n : y > n - 40 ? -n : 0;
    for (const ox of 横 ? [0, 0, 横, 横] : [0, 0]) for (const oy of 縦 ? [0, 0, 縦, 縦] : [0, 0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + dx * 0.5 - dy * k, y + oy + dy * 0.5 + dx * k, x + ox + dx, y + oy + dy); g.stroke(); } };   // 端の筆も、中の筆と同じ四度ずつ重ねる（重ねる度が違うと、端だけ暗くなり、継ぎ目の線が見える）
  const N = 52000; for (let i = 0; i < N; i++) { const t = i / N, v = mix(50, 142, Math.pow(t, 0.8)) * (0.74 + R() * 0.52), 枯 = R() < 0.14 ? R() * 0.8 : 0, r = v * mix(0.80, 1.18, 枯), gg = v * mix(1.0, 1.02, 枯), b = v * mix(0.44, 0.58, 枯); 筆(R() * n, R() * n, R() * TAU, 5 + R() * 9, 1.0 + R() * 1.4, `rgba(${r | 0},${gg | 0},${b | 0},${0.65 + R() * 0.35})`); }
  return c; }
export function 土の画(n = 512) { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), R = 乱(12); g.fillStyle = "rgb(150,128,98)"; g.fillRect(0, 0, n, n);
  const 点 = (x, y, r, st) => { g.fillStyle = st; for (const ox of [0, x < 12 ? n : x > n - 12 ? -n : 0]) for (const oy of [0, y < 12 ? n : y > n - 12 ? -n : 0]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.6 + 0.35), 0.5, 0, TAU); g.fill(); } };
  for (let i = 0; i < 9000; i++) { const v = 105 + R() * 95; 点(R() * n, R() * n, 0.8 + R() * 2.6, `rgba(${v | 0},${v * 0.87 | 0},${v * 0.68 | 0},${0.18 + R() * 0.3})`); }
  for (let i = 0; i < 420; i++) { const x = R() * n, y = R() * n, r = 1.4 + R() * R() * 5, v = 120 + R() * 85; 点(x + r * 0.5, y + r * 0.6, r, "rgba(52,40,28,0.45)"); 点(x, y, r, `rgb(${v | 0},${v * 0.94 | 0},${v * 0.84 | 0})`); }
  return c; }
/* 草の株（立てて描く板）。四つ並び。根もとは詰まり、先は開いて、丈はまちまち */
export function 株の画() { const w = 128, h = 128, c = document.createElement("canvas"); c.width = w * 4; c.height = h; const g = c.getContext("2d"), R = 乱(91); g.lineCap = "round";
  for (let k = 0; k < 4; k++) { g.save(); g.beginPath(); g.rect(k * w, 0, w, h); g.clip(); const m = [26, 20, 32, 16][k]; for (let i = 0; i < m; i++) { const u = (R() + R() + R()) / 1.5 - 1, x = k * w + w / 2 + u * w * 0.30, L = h * (0.28 + R() * 0.66) * (1 - Math.abs(u) * 0.55), 傾 = u * 0.75 + (R() - 0.5) * 0.7, v = 118 + R() * 96, 枯 = R() < 0.3 ? R() * 0.9 : 0;
      const x2 = x + 傾 * L, y2 = h - L, 段 = 8; for (let s = 0; s < 段; s++) { const a = s / 段, b = (s + 1) / 段, f = (t) => [x + 傾 * L * t * t, h - L * (t - 0.10 * t * t)]; const [ax, ay] = f(a), [bx, by] = f(b), q = v * (0.62 + 0.46 * a); g.strokeStyle = `rgb(${q * mix(0.80, 1.12, 枯) | 0},${q | 0},${q * 0.46 | 0})`; g.lineWidth = 4.6 * (1 - a * 0.80); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
      if (k === 3 && i % 3 === 0) { g.fillStyle = i % 2 ? "rgb(244,240,226)" : "rgb(236,206,92)"; for (let p = 0; p < 5; p++) { g.beginPath(); g.arc(x2 + Math.cos(p * 1.26) * 3.4, y2 + Math.sin(p * 1.26) * 3.4 + 12, 2.8, 0, TAU); g.fill(); } } }
    g.restore(); }
  return c; }
