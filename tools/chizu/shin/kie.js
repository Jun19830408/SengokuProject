/* 【試作】木の絵と、地の肌理。どれも始めに一度だけ、筆で描いて控える（外からの絵は使わない） */
const 乱 = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const 混 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const 色 = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const 三 = (暗, 中, 明, t) => { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 混(暗, 中, t * 2) : 混(中, 明, t * 2 - 1); };
export const 木幅 = 128, 木高 = 256, 木の種 = 3, 木の変 = 3;

function 杉(g, R) {
  const cx = 64 + (R() - 0.5) * 4;
  const 幹 = g.createLinearGradient(cx - 5, 0, cx + 6, 0); 幹.addColorStop(0, "#8A6A4C"); 幹.addColorStop(1, "#3E2E22");
  g.fillStyle = 幹; g.beginPath(); g.moveTo(cx - 5, 252); g.lineTo(cx + 5, 252); g.lineTo(cx + 1.5, 60); g.lineTo(cx - 1.5, 60); g.fill();
  g.lineCap = "round"; const 太 = 36 + R() * 8;
  for (let i = 0; i <= 34; i++) {
    const t = i / 34, y = 214 - t * 204, w = Math.max(2, 太 * Math.pow(1 - t, 0.82) * (0.86 + R() * 0.28)) + 2;
    const n = Math.round(w * 1.7) + 4;
    for (let k = 0; k < n; k++) {
      const u = (R() * 2 - 1) * (0.55 + 0.45 * Math.sqrt(R())), x = cx + u * w, 垂 = 5 + R() * 9 + Math.abs(u) * 4;
      const l = 0.44 - u * 0.4 + (R() - 0.5) * 0.36 - Math.abs(u) * 0.08 + t * 0.12;
      g.strokeStyle = 色(三([22, 40, 27], [48, 78, 44], [118, 146, 82], l), 0.95); g.lineWidth = 1.4 + R() * 1.6;
      g.beginPath(); g.moveTo(x - u * 3, y - 2); g.quadraticCurveTo(x + u * 2, y, x + u * 5, y + 垂); g.stroke();
    }
  }
}
function 松(g, R) {
  const 曲 = (R() - 0.5) * 34; const 道 = (t) => [64 + Math.sin(t * 3.0) * 曲 * 0.5 + 曲 * 0.35 * t, 252 - t * 196];
  for (let i = 0; i < 46; i++) { const t = i / 46, [x, y] = 道(t), w = 6.4 * (1 - t * 0.68);
    g.fillStyle = 色(混([126, 82, 58], [92, 62, 46], R())); g.fillRect(x - w, y - 5, w * 2, 6); g.fillStyle = "rgba(40,24,18,0.45)"; g.fillRect(x + w * 0.25, y - 5, w * 0.8, 6); g.fillStyle = "rgba(214,166,128,0.35)"; g.fillRect(x - w, y - 5, w * 0.5, 6); }
  const 葉ら = []; const n = 7;
  for (let i = 0; i < n; i++) { const t = 0.42 + 0.58 * (i / (n - 1)), [x, y] = 道(t), s = i % 2 ? 1 : -1, 伸 = i === n - 1 ? 0 : (22 + R() * 14) * (1.15 - t * 0.5); 葉ら.push([x + s * 伸, y - 4 - R() * 6, (32 - t * 11) * (0.9 + R() * 0.25), (12.5 - t * 2.5) * (0.9 + R() * 0.25), x, y]); }
  for (const [px, py, rx, ry, x, y] of 葉ら) { g.strokeStyle = "#5E4232"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + px) / 2, y - 2, px, py + 3); g.stroke(); }
  for (const [px, py, rx, ry] of 葉ら) {
    for (let k = 0; k < 330; k++) { const a = R() * 6.283, r = Math.sqrt(R()), u = Math.cos(a) * r, v = Math.sin(a) * r, x = px + u * rx, y = py + v * ry + 2;
      const l = 0.5 - v * 0.42 - u * 0.24 + (R() - 0.5) * 0.3;
      g.strokeStyle = 色(三([26, 44, 28], [58, 90, 48], [140, 164, 88], l), 0.95); g.lineWidth = 1.1 + R() * 0.8; const an = -1.57 + (R() - 0.5) * 2.2, L = 3.5 + R() * 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * L, y + Math.sin(an) * L); g.stroke(); }
  }
}
function 広葉(g, R, 色調) {
  g.strokeStyle = "#5C4735"; g.lineCap = "round"; g.lineWidth = 8; g.beginPath(); g.moveTo(64, 252); g.quadraticCurveTo(62, 214, 64, 170); g.stroke();
  g.strokeStyle = "rgba(182,150,116,0.45)"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(61.5, 250); g.quadraticCurveTo(59.5, 214, 61.5, 172); g.stroke();
  g.strokeStyle = "#5C4735"; for (const s of [-1, 1]) { g.lineWidth = 4; g.beginPath(); g.moveTo(64, 196); g.quadraticCurveTo(64 + s * 12, 176, 64 + s * 28, 156); g.stroke(); }
  const 房 = []; for (let i = 0; i < 17; i++) { const a = R() * 6.283, r = Math.sqrt(R()); 房.push([64 + Math.cos(a) * r * 38, 116 + Math.sin(a) * r * 56, 17 + R() * 9]); }
  房.push([64, 58, 21], [50, 92, 24], [80, 96, 22], [64, 130, 26]); 房.sort((a, b) => b[1] - a[1]);
  for (const [bx, by, br] of 房) {
    const 全 = 0.52 - (bx - 64) / 130 - (by - 112) / 210;
    for (let k = 0; k < 250; k++) { const a = R() * 6.283, r = Math.sqrt(R()), u = Math.cos(a) * r, v = Math.sin(a) * r;
      const l = 全 * 0.55 + 0.24 - u * 0.24 - v * 0.34 + (R() - 0.5) * 0.3; g.fillStyle = 色(三(色調[0], 色調[1], 色調[2], l), 0.96);
      g.beginPath(); g.ellipse(bx + u * br, by + v * br * 0.92, 1.5 + R() * 1.9, 1.1 + R() * 1.3, R() * 3, 0, 7); g.fill(); }
  }
}
let 控 = null;
/* 木の絵。[種][変] の画布。小さく写すとちらつくので、半分ずつに縮めたものも控える（段[0] が元） */
export function 木の絵ら() {
  if (控 || typeof document === "undefined") return 控;
  控 = [];
  const 調 = [[[34, 58, 30], [72, 108, 46], [150, 176, 84]], [[40, 62, 28], [88, 116, 48], [172, 184, 92]], [[30, 56, 34], [62, 100, 52], [132, 166, 88]]];
  for (let s = 0; s < 木の種; s++) { 控.push([]);
    for (let v = 0; v < 木の変; v++) { const c = document.createElement("canvas"); c.width = 木幅; c.height = 木高; const g = c.getContext("2d"), R = 乱(1009 * (s + 1) + 77 * v + 5);
      if (s === 0) 杉(g, R); else if (s === 1) 松(g, R); else 広葉(g, R, 調[v]);
      const 段 = [c]; for (let i = 0; i < 4; i++) { const p = 段[i], q = document.createElement("canvas"); q.width = p.width / 2; q.height = p.height / 2; const h = q.getContext("2d"); h.imageSmoothingEnabled = true; h.imageSmoothingQuality = "high"; h.drawImage(p, 0, 0, q.width, q.height); 段.push(q); }
      控[s].push(段); } }
  return 控;
}

/* ---- 地の肌理（端がつながる画。緑の値〇.五を中ほどとし、下地の色に掛ける） ---- */
const 輪 = (n, seed, 段) => { /* 端のつながる雑音 n×n。段＝[升の数, 強さ]… */
  const out = new Float32Array(n * n); let 和 = 0;
  for (const [m, a] of 段) { 和 += a; const R = 乱(seed + m * 31), G = new Float32Array(m * m); for (let i = 0; i < G.length; i++) G[i] = R();
    for (let y = 0; y < n; y++) { const fy = y / n * m, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), j0 = (y0 % m) * m, j1 = ((y0 + 1) % m) * m;
      for (let x = 0; x < n; x++) { const fx = x / n * m, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), i0 = x0 % m, i1 = (x0 + 1) % m;
        const p = G[j0 + i0] + (G[j0 + i1] - G[j0 + i0]) * sx, q = G[j1 + i0] + (G[j1 + i1] - G[j1 + i0]) * sx; out[y * n + x] += (p + (q - p) * sy) * a; } } }
  for (let i = 0; i < out.length; i++) out[i] /= 和; return out; };
/* 草。赤＝草の葉（近く）　緑＝群れの濃淡（中ほど）　青＝枯れ草の割り */
export function 草の肌理(n = 512) {
  const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"); g.fillStyle = "rgb(118,118,118)"; g.fillRect(0, 0, n, n);
  const R = 乱(4242), 群 = 輪(n, 9, [[6, 1], [13, 0.8], [29, 0.5]]); g.lineCap = "round";
  const 葉 = (x, y, L, 傾, w, v, a) => { g.strokeStyle = `rgba(${v},${v},${v},${a})`; g.lineWidth = w;
    for (const ox of x < 20 ? [0, n] : x > n - 20 ? [0, -n] : [0]) for (const oy of y < 26 ? [0, n] : y > n - 26 ? [0, -n] : [0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + 傾 * L * 0.25, y + oy - L * 0.6, x + ox + 傾 * L, y + oy - L); g.stroke(); } };
  const 株 = []; for (let i = 0; i < 1900; i++) { const x = R() * n, y = R() * n, d = 群[(y | 0) * n + (x | 0)]; if (R() < (d - 0.3) * 2.6) 株.push([x, y, d]); }
  株.sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < 5200; i++) 葉(R() * n, R() * n, 3 + R() * 5, (R() - 0.5) * 1.1, 0.9 + R() * 0.6, R() < 0.5 ? 84 + R() * 26 : 130 + R() * 34, 0.5);
  for (const [x, y, d] of 株) { const m = 7 + (R() * 6 | 0), h = 7 + d * 10;
    g.fillStyle = "rgba(48,48,48,0.28)"; g.beginPath(); g.ellipse(x + 2, y + 1, 5, 2, 0, 0, 7); g.fill();
    for (let k = 0; k < m; k++) { const s = (k / (m - 1) - 0.5) * 2; 葉(x + s * 3, y + (R() - 0.5) * 2, h * (0.6 + R() * 0.5) * (1 - Math.abs(s) * 0.25), s * 0.5 + (R() - 0.5) * 0.3, 1 + R() * 0.7, (s < 0 ? 146 : 104) + R() * 44, 0.72); } }
  const im = g.getImageData(0, 0, n, n), d = im.data, 粗 = 輪(n, 77, [[4, 1], [9, 0.9], [21, 0.7], [47, 0.5]]), 枯 = 輪(n, 501, [[5, 1], [11, 0.7], [37, 0.5]]);
  for (let i = 0; i < n * n; i++) { d[i * 4 + 1] = 粗[i] * 255; d[i * 4 + 2] = 枯[i] * 255; d[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
/* 土と砂利。赤＝粒　緑＝轍や踏み跡のむら　青＝小石 */
export function 土の肌理(n = 256) {
  const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, n, n); const R = 乱(88);
  for (let i = 0; i < 620; i++) { const x = R() * n, y = R() * n, r = 0.8 + R() * R() * 4.2, a = R() * 3; for (const ox of [0, x < 8 ? n : x > n - 8 ? -n : 0]) for (const oy of [0, y < 8 ? n : y > n - 8 ? -n : 0]) {
    g.fillStyle = "rgb(0,0,70)"; g.beginPath(); g.ellipse(x + ox + r * 0.35, y + oy + r * 0.4, r, r * 0.72, a, 0, 7); g.fill(); g.fillStyle = `rgb(0,0,${150 + R() * 105 | 0})`; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.72, a, 0, 7); g.fill(); } }
  const im = g.getImageData(0, 0, n, n), d = im.data, 細 = 輪(n, 5, [[32, 1], [64, 0.9], [128, 0.8]]), 粗 = 輪(n, 15, [[4, 1], [9, 0.8], [19, 0.6]]);
  for (let i = 0; i < n * n; i++) { d[i * 4] = 細[i] * 255; d[i * 4 + 1] = 粗[i] * 255; d[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); return c;
}
/* 水面のさざ波。赤・緑＝面の傾き　青＝高さ */
export function 水の肌理(n = 256) {
  const h = 輪(n, 321, [[5, 1], [11, 0.85], [23, 0.6], [47, 0.34], [91, 0.16]]); const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), im = g.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, gx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], gy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    d[i * 4] = Math.max(0, Math.min(255, 128 + gx * 1500)); d[i * 4 + 1] = Math.max(0, Math.min(255, 128 + gy * 1500)); d[i * 4 + 2] = h[i] * 255; d[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
/* 石垣。大きさの違う石を段ごとに積み、間に小石を詰めた肌（打込接）。横五百十二画素＝七十二歩 */
export function 石の肌理(w = 512, h = 256) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), R = 乱(7071); g.fillStyle = "#4A443A"; g.fillRect(0, 0, w, h);
  const 段 = [31, 26, 34, 28, 25, 32, 27, 29, 24]; let y = 0;
  const 石 = (x, y0, bw, bh, 小) => { const 色値 = 118 + R() * 52, 暖 = R(), rr = 色値 * (1.0 + 暖 * 0.05), gg = 色値 * (0.97 + 暖 * 0.01), bb = 色値 * (0.90 - 暖 * 0.09), j = 小 ? 1 : 3.4;
    const p = [[x + 1 + R() * j, y0 + 1 + R() * j], [x + bw * (0.35 + R() * 0.3), y0 + 0.6 + R() * j * 0.7], [x + bw - 1 - R() * j, y0 + 1 + R() * j], [x + bw - 0.6 - R() * j * 0.6, y0 + bh * (0.4 + R() * 0.2)], [x + bw - 1 - R() * j, y0 + bh - 1 - R() * j], [x + bw * (0.35 + R() * 0.3), y0 + bh - 0.6 - R() * j * 0.7], [x + 1 + R() * j, y0 + bh - 1 - R() * j], [x + 0.6 + R() * j * 0.6, y0 + bh * (0.4 + R() * 0.2)]];
    const 粒 = []; for (let i = 0; i < bw * bh / 26; i++) 粒.push([R(), R(), R()]);
    for (const ox of [0, x + bw > w ? -w : 0]) { if (ox === 0 || ox < 0) { g.save(); g.translate(ox, 0); g.beginPath(); const n = p.length, 中 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const s = 中(p[n - 1], p[0]); g.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const e = 中(p[i], p[(i + 1) % n]); g.quadraticCurveTo(p[i][0], p[i][1], e[0], e[1]); } g.closePath();
      const gr = g.createLinearGradient(x, y0, x + bw * 0.25, y0 + bh); gr.addColorStop(0, 色([rr * 1.16, gg * 1.16, bb * 1.16])); gr.addColorStop(0.45, 色([rr, gg, bb])); gr.addColorStop(1, 色([rr * 0.70, gg * 0.70, bb * 0.72])); g.fillStyle = gr; g.fill(); g.clip();
      for (const [a, b, v] of 粒) { g.fillStyle = v < 0.5 ? `rgba(30,28,22,${0.06 + v * 0.18})` : `rgba(255,250,236,${(v - 0.5) * 0.28})`; g.fillRect(x + a * bw, y0 + b * bh, 1 + v * 2.4, 1 + (1 - v) * 1.8); }
      g.strokeStyle = "rgba(255,250,234,0.34)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p[7][0] + 1, p[7][1]); g.lineTo(p[0][0] + 1, p[0][1] + 1); g.lineTo(p[1][0], p[1][1] + 1); g.lineTo(p[2][0], p[2][1] + 1); g.stroke(); g.restore(); } } };
  for (const bh of 段) { let x = R() * 20; const 止 = x + w; while (x < 止 - 6) { let bw = 26 + R() * 38; if (止 - x - bw < 24) bw = 止 - x; if (R() < 0.2 && bw > 40) { 石(x, y, bw - 13, bh); 石(x + bw - 13, y, 13, bh * 0.52, true); 石(x + bw - 13, y + bh * 0.52, 13, bh * 0.48, true); } else 石(x, y, bw, bh); x += bw; } y += bh; }
  return c;
}
