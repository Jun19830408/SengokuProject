/* 【試作】城に立つ物を細かく描く筆。瓦・板・茅の肌を、屋根の流れに沿わせて貼る。塀は地のうねりに沿って一続きにする。
   どこに何が立つか（盤の理と同じ所）は tachimono.js のまま。絵だけを替える。 */
import { 視, 浮き } from "./naname.js";
import { 石の肌理 } from "./kie.js";
let 倍 = 1; export const 城の倍を決める = (s) => { 倍 = Math.max(0.05, s); };
export const 試し城か = () => typeof window !== "undefined" && !!window.__試し城;
const 乱 = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ---- 肌（透ける明暗だけの型紙。下に塗った色へ重ねる）。[画布, 一枚が何歩か] を半分ずつ縮めて持つ ---- */
const 型 = {
  瓦: [6.4, (g, n, R) => { const c = n / 4; for (let i = 0; i < 4; i++) { const x = i * c; const q = g.createLinearGradient(x, 0, x + c, 0); q.addColorStop(0, "rgba(0,0,0,0.42)"); q.addColorStop(0.16, "rgba(0,0,0,0.10)"); q.addColorStop(0.36, "rgba(255,255,255,0.30)"); q.addColorStop(0.58, "rgba(255,255,255,0.05)"); q.addColorStop(0.8, "rgba(0,0,0,0.22)"); q.addColorStop(1, "rgba(0,0,0,0.42)"); g.fillStyle = q; g.fillRect(x, 0, c, n);
    for (let j = 0; j < 4; j++) { const y = j * c + (i % 2) * 0; g.fillStyle = "rgba(0,0,0,0.30)"; g.fillRect(x, y, c, n * 0.022); g.fillStyle = "rgba(255,255,255,0.14)"; g.fillRect(x + c * 0.2, y + n * 0.024, c * 0.4, n * 0.018); const v = R(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${v * 0.18})` : `rgba(255,255,255,${(v - 0.5) * 0.14})`; g.fillRect(x, y, c, c); } } }],
  板: [15, (g, n, R) => { const 段 = 8, d = n / 段; for (let j = 0; j < 段; j++) { let x = -R() * 14; while (x < n) { const w = 7 + R() * 10, v = R(); g.fillStyle = v < 0.6 ? `rgba(20,14,6,${v * 0.30})` : `rgba(255,240,210,${(v - 0.6) * 0.40})`; g.fillRect(x, j * d, w - 0.7, d); g.fillStyle = "rgba(10,6,2,0.30)"; g.fillRect(x + w - 0.9, j * d, 0.9, d); x += w; } g.fillStyle = "rgba(10,6,2,0.42)"; g.fillRect(0, (j + 1) * d - 1.6, n, 1.6); g.fillStyle = "rgba(255,246,224,0.16)"; g.fillRect(0, j * d, n, 1); } }],
  茅: [12, (g, n, R) => { for (let i = 0; i < 900; i++) { const x = R() * n, y = R() * n, v = R(), L = 6 + R() * 16; g.strokeStyle = v < 0.55 ? `rgba(30,20,8,${0.10 + v * 0.3})` : `rgba(255,236,190,${(v - 0.5) * 0.42})`; g.lineWidth = 0.7 + R() * 0.8; for (const oy of [0, y + L > n ? -n : 0]) { g.beginPath(); g.moveTo(x, y + oy); g.lineTo(x + (R() - 0.5) * 2, y + L + oy); g.stroke(); } } }],
  壁: [40, (g, n, R) => { for (let i = 0; i < 60; i++) { const x = R() * n, y = R() * n, r = 3 + R() * 12; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(96,80,54,${0.02 + R() * 0.05})`); q.addColorStop(1, "rgba(96,80,54,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(70,58,40,${R() * 0.07})`; g.fillRect(R() * n, 0, 0.8 + R() * 1.4, n * (0.2 + R() * 0.6)); } }],
};
const 控 = {};
const 肌の段 = (名) => { if (控[名]) return 控[名]; const [歩, 描] = 型[名], c = document.createElement("canvas"); c.width = c.height = 128; 描(c.getContext("2d"), 128, 乱(名.charCodeAt(0))); return (控[名] = { 歩, 段: 縮める(c, 4) }); };
const 縮める = (c, n) => { const 段 = [c]; for (let i = 0; i < n; i++) { const p = 段[i], q = document.createElement("canvas"); q.width = p.width / 2; q.height = p.height / 2; const h = q.getContext("2d"); h.imageSmoothingQuality = "high"; h.drawImage(p, 0, 0, q.width, q.height); 段.push(q); } return 段; };
const 石の段 = () => 控.石 || (控.石 = { 歩: 72, 段: 縮める(石の肌理(), 4) });
const 柄 = new Map();
/* 今の道（beginPath…済み）を肌で塗る。o … 肌の始まり、u・v … 一歩ぶんの横と縦の向き（画の上） */
function 肌を貼る(ctx, 名, o, u, v, 濃 = 1) {
  const K = 名 === "石" ? 石の段() : 肌の段(名), c0 = K.歩 / K.段[0].width; let i = 0; while (i + 1 < K.段.length && c0 * (2 << i) * 倍 < 1.25) i++;
  if (c0 * (1 << i) * 倍 < 0.55 && 名 !== "石") return;                       // 引いた眺めでは肌は見えない
  const 鍵 = 名 + i; let p = 柄.get(鍵); if (!p) { p = ctx.createPattern(K.段[i], "repeat"); 柄.set(鍵, p); }
  const s = c0 * (1 << i); p.setTransform(new DOMMatrix([u[0] * s, u[1] * s, v[0] * s, v[1] * s, o[0], o[1]])); ctx.globalAlpha = 濃; ctx.fillStyle = p; ctx.fill(); ctx.globalAlpha = 1;
}
const 道 = (ctx, ps) => { ctx.beginPath(); ps.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
const 単位 = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };

/* 屋根の色と肌 */
const 瓦色 = { 左: "#8B929C", 前: "#6B727D", 右: "#555C67", 棟: "#4B515B", 縁: "#2F343C", 肌: "瓦" }, 板色 = { 左: "#A8957A", 前: "#8A785F", 右: "#6E5F4A", 棟: "#5A4C3A", 縁: "#3C3226", 肌: "板" }, 茅色 = { 左: "#B79F72", 前: "#9A8358", 右: "#7C6843", 棟: "#6A583A", 縁: "#4A3C26", 肌: "茅" };
/* 屋根。形 … 入母屋・寄棟・切妻。R は棟の高さ、e は軒の出 */
export function 細かい屋根(ctx, k, v, L, R, e, 色, 形 = "入母屋") {
  const P = (x, y, h) => [x, y * k - L - h], x0 = v.x0 - e, x1 = v.x1 + e, y0 = v.y0 - e, y1 = v.y1 + e, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, 横長 = (x1 - x0) >= (y1 - y0), 半 = Math.min(x1 - x0, y1 - y0) / 2;
  const d = 形 === "切妻" ? 0 : 形 === "寄棟" ? 半 : 半 * 0.46, hg = R * d / 半;
  const 塗 = (ps, c, 縁a, 縁b, 上, 濃 = 1) => { const q = ps.map((p) => P(...p)); 道(ctx, q); ctx.fillStyle = c; ctx.fill(); const a = P(...縁a), b = P(...縁b), t = P(...上); const u = 単位(a, b); /* 縦の肌の向きは、軒から棟への流れ */ const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const w = [(t[0] - m[0]), (t[1] - m[1])], 実 = Math.hypot(半, R) || 1; 肌を貼る(ctx, 色.肌, a, u, [w[0] / 実, w[1] / 実], 濃); };
  const 線 = (a, b, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
  ctx.lineCap = "butt"; const 棟太 = Math.max(1.1, Math.min(2.2, 半 * 0.10)), 白 = "rgba(236,232,220,0.75)";
  if (横長) {
    const g0 = x0 + d, g1 = x1 - d, r0 = 形 === "寄棟" ? x0 + 半 : g0, r1 = 形 === "寄棟" ? x1 - 半 : g1;
    if (d > 0) { 塗([[x0, y0, 0], [x0, y1, 0], [g0, y1 - d, hg], [g0, y0 + d, hg]], 色.左, [x0, y0, 0], [x0, y1, 0], [x0 + 半, cy, R]); 塗([[x1, y1, 0], [x1, y0, 0], [g1, y0 + d, hg], [g1, y1 - d, hg]], 色.右, [x1, y1, 0], [x1, y0, 0], [x1 - 半, cy, R]); }
    塗([[x0, y1, 0], [x1, y1, 0], [g1, y1 - d, hg], [r1, cy, R], [r0, cy, R], [g0, y1 - d, hg]], 色.前, [x0, y1, 0], [x1, y1, 0], [cx, cy, R]);
    { const a = P(cx, y1, 0), b = P(cx, cy, R), gr = ctx.createLinearGradient(0, a[1], 0, b[1]); gr.addColorStop(0, "rgba(0,0,0,0.20)"); gr.addColorStop(0.35, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(255,255,255,0.12)"); 道(ctx, [P(x0, y1, 0), P(x1, y1, 0), P(g1, y1 - d, hg), P(r1, cy, R), P(r0, cy, R), P(g0, y1 - d, hg)]); ctx.fillStyle = gr; ctx.fill(); }
    if (d > 0) for (const [a, b] of [[P(x0, y1, 0), P(g0, y1 - d, hg)], [P(x1, y1, 0), P(g1, y1 - d, hg)]]) { 線(a, b, 棟太 * 0.8, 色.棟); if (倍 > 1) 線([a[0] - 0.2, a[1] - 0.35], [b[0] - 0.2, b[1] - 0.35], 棟太 * 0.2, "rgba(255,255,255,0.35)"); }
    if (形 !== "寄棟") for (const g of [g0, g1]) 線(P(g, y1 - d, hg), P(g, cy, R), 棟太 * 0.8, 色.棟);
    const a = P(r0 - 1.2, cy, R), b = P(r1 + 1.2, cy, R); ctx.fillStyle = 色.棟; ctx.fillRect(a[0], a[1] - 棟太, b[0] - a[0], 棟太 * 1.5); if (色.肌 === "瓦") { ctx.fillStyle = 白; ctx.fillRect(a[0], a[1] - 棟太 * 0.25, b[0] - a[0], Math.max(0.28, 棟太 * 0.2)); } ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(a[0], a[1] - 棟太, b[0] - a[0], 棟太 * 0.25);
    ctx.fillStyle = 色.縁; for (const x of [a[0] - 0.5, b[0] - 棟太 * 0.7 + 0.5]) ctx.fillRect(x, a[1] - 棟太 * 1.7, 棟太 * 0.7, 棟太 * 2.2);
  } else {
    const q0 = y0 + d, q1 = y1 - d, r0 = 形 === "寄棟" ? y0 + 半 : q0, r1 = 形 === "寄棟" ? y1 - 半 : q1;
    塗([[x0, y0, 0], [x0, y1, 0], [x0 + d, q1, hg], [cx, r1, R], [cx, r0, R], [x0 + d, q0, hg]], 色.左, [x0, y0, 0], [x0, y1, 0], [cx, cy, R]);
    塗([[x1, y1, 0], [x1, y0, 0], [x1 - d, q0, hg], [cx, r0, R], [cx, r1, R], [x1 - d, q1, hg]], 色.右, [x1, y1, 0], [x1, y0, 0], [cx, cy, R]);
    if (d > 0) 塗([[x0, y1, 0], [x1, y1, 0], [x1 - d, q1, hg], [x0 + d, q1, hg]], 色.前, [x0, y1, 0], [x1, y1, 0], [cx, y1 - 半, R]);
    if (形 !== "寄棟") { const A = P(x0 + d, q1, hg), B = P(x1 - d, q1, hg), T = P(cx, q1, R); 道(ctx, [A, B, T]); ctx.fillStyle = 色.肌 === "瓦" ? "#E4DDCB" : "#8E7A5C"; ctx.fill(); const s = (B[0] - A[0]) / 2; ctx.fillStyle = "rgba(60,46,30,0.55)"; ctx.fillRect(T[0] - s * 0.05, T[1] + s * 0.25, s * 0.1, A[1] - T[1] - s * 0.25); ctx.fillRect(A[0] + s * 0.4, A[1] - (A[1] - T[1]) * 0.36, s * 1.2, Math.max(0.4, s * 0.05));
      線(A, T, 棟太 * 1.1, "#5A4630"); 線(B, T, 棟太 * 1.1, "#4A3A28"); 線([A[0] - 0.4, A[1] - 0.8], [T[0], T[1] - 0.9], 棟太 * 0.7, 色.棟); 線([B[0] + 0.4, B[1] - 0.8], [T[0], T[1] - 0.9], 棟太 * 0.7, 色.縁); }
    if (d > 0) for (const [a, b] of [[P(x0, y1, 0), P(x0 + d, q1, hg)], [P(x1, y1, 0), P(x1 - d, q1, hg)]]) 線(a, b, 棟太 * 0.8, 色.棟);
    const a = P(cx, r0, R), b = P(cx, r1, R); ctx.fillStyle = 色.棟; ctx.fillRect(a[0] - 棟太 * 0.8, a[1] - 棟太, 棟太 * 1.6, b[1] - a[1] + 棟太); ctx.fillStyle = "rgba(255,255,255,0.30)"; ctx.fillRect(a[0] - 棟太 * 0.5, a[1] - 棟太, 棟太 * 0.4, b[1] - a[1] + 棟太); ctx.fillStyle = 色.縁; ctx.fillRect(b[0] - 棟太 * 0.7, b[1] - 棟太 * 1.8, 棟太 * 1.4, 棟太 * 2.2);
  }
  /* 軒先。瓦の頭が並ぶ */
  const a = P(x0, y1, 0), b = P(x1, y1, 0), 厚 = 色.肌 === "茅" ? 1.6 : 0.75; ctx.fillStyle = 色.縁; ctx.fillRect(a[0], a[1] - 0.1, b[0] - a[0], 厚); if (色.肌 === "瓦" && 倍 > 1.9) { ctx.fillStyle = "rgba(190,196,204,0.85)"; ctx.beginPath(); for (let x = a[0] + 0.8; x < b[0]; x += 1.6) { ctx.moveTo(x + 0.42, a[1] + 0.32); ctx.arc(x, a[1] + 0.32, 0.42, 0, 7); } ctx.fill(); }
}
export { 瓦色, 板色, 茅色 };

/* 手前の壁。種 … 白壁（城の建物）・真壁（御殿）・板壁・土壁・海鼠（蔵） */
export function 細かい壁(ctx, x, y, w, h, 種, 窓) {
  const 地 = { 白壁: "#ECE6D8", 真壁: "#E6DECB", 板壁: "#86694A", 土壁: "#AD9470", 海鼠: "#ECE6D8" }[種] || 種; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fillStyle = 地; ctx.fill(); 肌を貼る(ctx, 種 === "板壁" ? "板" : "壁", [x, y], [1, 0], 種 === "板壁" ? [0, 0.4] : [0, 1], 1);
  const 柱 = (間, 色, 太) => { const n = Math.max(1, Math.round(w / 間)); ctx.fillStyle = 色; for (let i = 0; i <= n; i++) ctx.fillRect(x + (w - 太) * i / n, y, 太, h); return n; };
  if (種 === "白壁") { ctx.fillStyle = "#4A4137"; ctx.fillRect(x, y + h * 0.60, w, h * 0.40); if (倍 > 1.2) { ctx.fillStyle = "rgba(20,14,8,0.55)"; for (let u = x + 1; u < x + w; u += 1.7) ctx.fillRect(u, y + h * 0.6, 0.35, h * 0.4); ctx.fillStyle = "rgba(190,170,140,0.35)"; ctx.fillRect(x, y + h * 0.6, w, 0.35); } }
  if (種 === "海鼠") { ctx.fillStyle = "#59606A"; ctx.fillRect(x, y + h * 0.58, w, h * 0.42); if (倍 > 1.2) { ctx.strokeStyle = "rgba(236,230,216,0.85)"; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.save(); ctx.rect(x, y + h * 0.58, w, h * 0.42); ctx.clip(); ctx.beginPath(); for (let u = x - h; u < x + w; u += 2.6) { ctx.moveTo(u, y + h * 0.58); ctx.lineTo(u + h * 0.42, y + h); ctx.moveTo(u, y + h); ctx.lineTo(u + h * 0.42, y + h * 0.58); } ctx.stroke(); ctx.restore(); } }
  if (種 === "真壁") { ctx.fillStyle = "#5E4A34"; const n = Math.max(1, Math.round(w / 5.4)); if (倍 > 0.9) { for (let i = 0; i < n; i++) { const a = x + w * i / n, c = w / n; const m = (i * 7 + (w | 0)) % 5; if (m < 3) { ctx.fillStyle = m === 0 ? "#6E5840" : "#F4EFE2"; ctx.fillRect(a + 0.4, y + h * 0.34, c - 0.8, h * 0.54); if (m && 倍 > 2) { ctx.fillStyle = "rgba(96,76,52,0.6)"; for (let q = 1; q < 4; q++) ctx.fillRect(a + 0.4 + (c - 0.8) * q / 4, y + h * 0.34, 0.18, h * 0.54); ctx.fillRect(a + 0.4, y + h * 0.6, c - 0.8, 0.18); } } } } ctx.fillStyle = "#5E4A34"; 柱(5.4, "#5E4A34", 0.62); ctx.fillStyle = "#5E4A34"; ctx.fillRect(x, y + h * 0.29, w, 0.5); ctx.fillStyle = "#7A6246"; ctx.fillRect(x - 0.6, y + h * 0.88, w + 1.2, h * 0.07); ctx.fillStyle = "rgba(20,14,8,0.75)"; ctx.fillRect(x, y + h * 0.95, w, h * 0.05); }
  if (種 === "土壁" || 種 === "板壁") 柱(6, "#54412C", 0.55);
  if (窓) { const n = Math.max(1, Math.round(w / (窓.間 || 9))), ww = Math.min(窓.幅 || 3.6, w / n * 0.62), hh = h * (窓.丈 || 0.26); for (let i = 0; i < n; i++) { const a = x + (i + 0.5) * w / n - ww / 2, b = y + h * (窓.上 || 0.2); ctx.fillStyle = "#2A251F"; ctx.fillRect(a, b, ww, hh); if (倍 > 1.6) { ctx.fillStyle = 種 === "板壁" ? "#8A7050" : "#DDD5C2"; for (let q = 0.7; q < ww; q += 0.95) ctx.fillRect(a + q, b, 0.4, hh); } } }
  const g = ctx.createLinearGradient(0, y, 0, y + h * 0.42); g.addColorStop(0, "rgba(22,18,14,0.50)"); g.addColorStop(1, "rgba(22,18,14,0)"); ctx.fillStyle = g; ctx.fillRect(x, y, w, h * 0.42);                       // 軒の影
  const g2 = ctx.createLinearGradient(x, 0, x + w, 0); g2.addColorStop(0, "rgba(255,250,236,0.10)"); g2.addColorStop(1, "rgba(24,22,30,0.14)"); ctx.fillStyle = g2; ctx.fillRect(x, y, w, h);
}
/* 地に落ちる影。日は左の奥から差す */
export function 地の影(ctx, k, v, L, H, 濃 = 0.26) { const dx = H * 0.62, dy = H * 0.40 * k, y0 = v.y0 * k - L, y1 = v.y1 * k - L; ctx.fillStyle = `rgba(26,24,18,${濃})`; 道(ctx, [[v.x0, y1], [v.x1, y1], [v.x1, y0], [v.x1 + dx, y0 + dy], [v.x1 + dx, y1 + dy], [v.x0 + dx, y1 + dy]]); ctx.fill(); }
/* 石の面（枡形・天守台・門の袖）。四隅は 左上・右上・右下・左下 */
export function 石の面(ctx, q, u0 = 0) { 道(ctx, q); ctx.fillStyle = "#8C8678"; ctx.fill(); 肌を貼る(ctx, "石", [q[0][0] - u0, q[0][1]], 単位(q[0], q[1]), [0, 1]); const g = ctx.createLinearGradient(0, Math.min(q[0][1], q[1][1]), 0, Math.max(q[2][1], q[3][1])); g.addColorStop(0, "rgba(255,250,236,0.16)"); g.addColorStop(0.5, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(20,18,12,0.36)"); ctx.fillStyle = g; ctx.fill(); }

/* 塀。両端の地の高さを別々に取り、うねりに沿わせて一続きにする（いまは二十四歩ごとの階段に見える） */
export function 細かい塀(ctx, k, a, b, 厚, 丈, La, Lb, 側) { /* a・b … 塀の芯の両端（視の所）。側 … 縦に走る塀の外の向き（左 −1・右 +1） */
  const 横 = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]); if (横 ? a[0] > b[0] : a[1] > b[1]) { [a, b] = [b, a]; [La, Lb] = [Lb, La]; }
  if (横) { const x0 = a[0], x1 = b[0], ya = (a[1] + 厚 / 2) * k - La, yb = (b[1] + 厚 / 2) * k - Lb, 面 = (t0, t1) => 道(ctx, [[x0, ya - 丈 * t1], [x1, yb - 丈 * t1], [x1 + 0.06, yb - 丈 * t0], [x0, ya - 丈 * t0]]), U = 単位([x0, ya], [x1, yb]);
    面(0, 1); ctx.fillStyle = "#EAE4D5"; ctx.fill(); 肌を貼る(ctx, "壁", [0, 0], [1, 0], [0, 1]); 面(0, 0.36); ctx.fillStyle = "#574A3B"; ctx.fill(); if (倍 > 1.4) { ctx.fillStyle = "rgba(20,14,8,0.5)"; const n = Math.max(1, Math.round((x1 - x0) / 1.7)); for (let i = 0; i < n; i++) { const t = i / n, y = ya + (yb - ya) * t; ctx.fillRect(x0 + (x1 - x0) * t, y - 丈 * 0.36, 0.3, 丈 * 0.36); } }
    if (倍 > 0.8) { ctx.fillStyle = "rgba(34,28,22,0.85)"; const n = Math.max(1, Math.round((x1 - x0) / 8)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = ya + (yb - ya) * t - 丈 * 0.58; if (i % 3 === 0) { ctx.beginPath(); ctx.arc(x, y, 0.62, 0, 7); ctx.fill(); } else if (i % 3 === 1) ctx.fillRect(x - 0.45, y - 1.0, 0.9, 1.9); else { ctx.beginPath(); ctx.moveTo(x, y - 0.8); ctx.lineTo(x + 0.75, y + 0.6); ctx.lineTo(x - 0.75, y + 0.6); ctx.fill(); } } }
    const 笠 = 2.5, h0 = 丈 + 0.2; 道(ctx, [[x0, ya - h0 + 0.9 + 0.5], [x1, yb - h0 + 0.9 + 0.5], [x1, yb - h0 + 1.7], [x0, ya - h0 + 1.7]]); ctx.fillStyle = "rgba(20,16,12,0.35)"; ctx.fill();
    道(ctx, [[x0, ya - h0 - 笠 + 0.7], [x1, yb - h0 - 笠 + 0.7], [x1 + 0.06, yb - h0 + 1.0], [x0, ya - h0 + 1.0]]); ctx.fillStyle = 瓦色.前; ctx.fill(); 肌を貼る(ctx, "瓦", [x0, ya - h0 + 1.0], U, [0, -1]);
    ctx.strokeStyle = 瓦色.棟; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x0, ya - h0 - 笠 + 0.6); ctx.lineTo(x1, yb - h0 - 笠 + 0.6); ctx.stroke(); ctx.strokeStyle = "rgba(232,230,222,0.55)"; ctx.lineWidth = 0.28; ctx.beginPath(); ctx.moveTo(x0, ya - h0 - 笠 + 0.35); ctx.lineTo(x1, yb - h0 - 笠 + 0.35); ctx.stroke();
  } else { const x = a[0], y0 = a[1] * k - La - 丈, y1 = b[1] * k - Lb - 丈, w = 厚 / 2 + 0.9; /* 縦に走る塀は笠の二つの流れだけが見える */
    if (側) { 道(ctx, 側 > 0 ? [[x + w, y0], [x + w + 0.0, y1], [x + w + 丈 * 0.42, y1 + 丈 * 0.36], [x + w + 丈 * 0.42, y0 + 丈 * 0.36]] : [[x + w, y0], [x + w, y1], [x + w + 丈 * 0.42, y1 + 丈 * 0.36], [x + w + 丈 * 0.42, y0 + 丈 * 0.36]]); ctx.fillStyle = "rgba(24,22,18,0.20)"; ctx.fill(); }
    道(ctx, [[x - w, y0], [x, y0 - 1.5], [x, y1 - 1.5], [x - w, y1]]); ctx.fillStyle = 瓦色.左; ctx.fill(); 肌を貼る(ctx, "瓦", [x - w, y0], [0, 1], [1, -0.6]); 道(ctx, [[x + w, y0], [x, y0 - 1.5], [x, y1 - 1.5], [x + w, y1]]); ctx.fillStyle = 瓦色.右; ctx.fill(); 肌を貼る(ctx, "瓦", [x + w, y0], [0, 1], [-1, -0.6]); ctx.strokeStyle = 瓦色.棟; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x, y0 - 1.5); ctx.lineTo(x, y1 - 1.5); ctx.stroke(); ctx.strokeStyle = "rgba(232,230,222,0.5)"; ctx.lineWidth = 0.25; ctx.beginPath(); ctx.moveTo(x - 0.2, y0 - 1.6); ctx.lineTo(x - 0.2, y1 - 1.6); ctx.stroke(); }
}
/* 御殿を、廊下でつながる幾つもの棟に割る。盤の所の矩形（中心 x・y、幅 w、奥行 h）の内に収める */
export function 御殿の割り(x, y, w, h) {
  if (w < 70 || h < 44) return [{ r: [x - w / 2, y - h / 2, x + w / 2, y + h / 2], 丈: 10, 屋: Math.min(w, h) * 0.34, 壁: "真壁" }];
  const X = (t) => x - w / 2 + w * t, Y = (t) => y - h / 2 + h * t, 棟 = (a, b, c, d, 丈, 屋, o = {}) => ({ r: [X(a), Y(b), X(c), Y(d)], 丈, 屋: Math.min(X(c) - X(a), Y(d) - Y(b)) * 屋, 壁: "真壁", ...o });
  return [棟(0.02, 0.03, 0.30, 0.36, 8.5, 0.36), 棟(0.70, 0.02, 0.98, 0.34, 9, 0.38, { 板: true, 壁: "土壁" }), 棟(0.33, 0.08, 0.67, 0.50, 11, 0.38), 棟(0.27, 0.24, 0.36, 0.32, 6, 0.40, { 廊: true }), 棟(0.64, 0.22, 0.73, 0.30, 6, 0.40, { 廊: true }), 棟(0.03, 0.44, 0.13, 0.74, 7.5, 0.42), 棟(0.44, 0.50, 0.50, 0.66, 6, 0.4, { 廊: true }), 棟(0.36, 0.64, 0.62, 0.96, 10, 0.38), 棟(0.72, 0.42, 0.90, 0.92, 9.5, 0.40), 棟(0.60, 0.72, 0.74, 0.80, 6, 0.4, { 廊: true })];
}
