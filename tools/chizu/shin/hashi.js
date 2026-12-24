/* 【試作】橋を、寄りの細かさで描く（板・桁・杭・欄干と、水面に落ちる影）。盤の理の渡れる幅のまま描く */
import { 野の橋 } from "./shinga.js";
import { 地の丈, 水面の丈, 縦の縮み, 斜め, 視 } from "./naname.js";
export function 橋を細かく描く(ctx, cam, W, H) {
  const k = 縦の縮み(), [cvx, cvy] = 視(cam.x, cam.y), s = cam.s, P = (x, y, L) => { const [vx, vy] = 視(x, y); return [(vx - cvx) * s + W / 2, (vy * k - L - cvy * k) * s + H / 2]; };
  const 面 = (点, 色) => { ctx.fillStyle = 色; ctx.beginPath(); 点.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); }, 線 = (a, b, 色, w) => { ctx.strokeStyle = 色; ctx.lineWidth = Math.max(0.5, w * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
  for (const o of 野の橋) {
    const { cx, cy, ux, uy, nx, ny, 長, 半 } = o, D = 半 + 4, 川半 = 半 - 1.5, L = 地の丈(cx, cy) * 斜め.持ち上げ, w0 = 水面の丈(cx, cy), 水 = (w0 == null ? 地の丈(cx, cy) - 3 : w0) * 斜め.持ち上げ, 高 = Math.max(1.2, L - 水);
    const Q = (a, b, l = L) => P(cx + ux * a + nx * b, cy + uy * a + ny * b, l), 角 = [Q(-長, -D), Q(長, -D), Q(長, D), Q(-長, D)];
    const xs = 角.map((p) => p[0]), ys = 角.map((p) => p[1]); if (Math.max(...xs) < -60 || Math.min(...xs) > W + 60 || Math.max(...ys) < -60 || Math.min(...ys) > H + 60) continue;
    ctx.save(); ctx.lineCap = "butt"; ctx.lineJoin = "round";
    { const dx = 高 * 1.2, dy = 高 * 1.38, q = (a, b) => P(cx + ux * a + nx * b + dx, cy + uy * a + ny * b + dy, 水); 面([q(-長, -川半), q(長, -川半), q(長, 川半), q(-長, 川半)], "rgba(10,24,28,0.40)"); }   // 水面の影
    const 手前 = [[長, 視(ux, uy)[1] - 視(0, 0)[1]], [-長, -(視(ux, uy)[1] - 視(0, 0)[1])]].filter((v) => v[1] > 0.15);
    for (const [a] of 手前) { 面([Q(a, -D), Q(a, D), Q(a, D, L - 1.3), Q(a, -D, L - 1.3)], "#4A3826"); const n = Math.max(2, Math.round(川半 * 2 / 9)); for (let i = 0; i <= n; i++) { const b = -川半 + 川半 * 2 * i / n; 線(Q(a, b, L - 1), Q(a, b, 水 - 0.6), "#5A4630", 1.1); 線(Q(a, b + 0.35, L - 1), Q(a, b + 0.35, 水 - 0.6), "rgba(20,14,8,0.5)", 0.4); } 線(Q(a, -川半, L - 高 * 0.55), Q(a, 川半, L - 高 * 0.55), "#5E4A34", 0.6); }
    面(角, "#9A815E");
    const 板 = 2.5, m = Math.round(D * 2 / 板);
    if (板 * s > 1.1) for (let i = 0; i < m; i++) { const b0 = -D + D * 2 * i / m, b1 = -D + D * 2 * (i + 1) / m, t = ((i * 7919 + Math.round(cx)) % 13) / 13, v = 0.86 + t * 0.26, 端 = ((i * 31) % 5) * 0.16;
      面([Q(-長 - 端, b0), Q(長 + 端 * 0.7, b0), Q(長 + 端 * 0.7, b1), Q(-長 - 端, b1)], `rgb(${166 * v | 0},${142 * v | 0},${106 * v | 0})`); 線(Q(-長, b1), Q(長, b1), "rgba(46,32,18,0.62)", 0.28);
      if (s > 2.2) { 線(Q(-長, b0 + 0.35), Q(長, b0 + 0.35), "rgba(232,212,176,0.28)", 0.16); for (let g = 0; g < 2; g++) { const a0 = -長 + 長 * 2 * (((i * 53 + g * 71) % 97) / 97), b = b0 + (b1 - b0) * (0.4 + g * 0.28); 線(Q(a0, b), Q(Math.min(長, a0 + 9 + (i % 4) * 5), b), "rgba(86,62,36,0.34)", 0.14); } } }
    else 面(角, "#A58B66");
    面([Q(-長, -D), Q(長, -D), Q(長, D), Q(-長, D)], "rgba(120,98,66,0.10)");
    { const 筋 = Math.max(1, Math.round(長 * 2 / 26)); for (let i = 1; i < 筋; i++) { const a = -長 + 長 * 2 * i / 筋; 線(Q(a + 0.5, -D), Q(a + 0.5, D), "rgba(30,20,10,0.35)", 0.9); 線(Q(a, -D), Q(a, D), "#6E5638", 0.9); 線(Q(a - 0.2, -D), Q(a - 0.2, D), "rgba(226,204,164,0.35)", 0.25); } }   // 幾筋もの橋を並べた継ぎ目（押さえの丸太）
    for (const a of [-長, 長]) { const n = Math.max(2, Math.round(D * 2 / 8)); 線(Q(a + 0.8, -D, L), Q(a + 0.8, D, L), "rgba(30,20,10,0.30)", 1.0);
      線(Q(a, -D, L + 1.4), Q(a, D, L + 1.4), "#6B5336", 0.42); 線(Q(a, -D, L + 2.7), Q(a, D, L + 2.7), "#7E6444", 0.62); 線(Q(a, -D, L + 2.95), Q(a, D, L + 2.95), "rgba(236,216,180,0.45)", 0.18);
      for (let i = 0; i <= n; i++) { const b = -D + D * 2 * i / n; 線(Q(a, b, L - 0.4), Q(a, b, L + 3.3), "#5C462C", 0.85); 線(Q(a - 0.2, b, L), Q(a - 0.2, b, L + 3.3), "rgba(228,204,164,0.40)", 0.22); } }
    ctx.restore();
  }
}
