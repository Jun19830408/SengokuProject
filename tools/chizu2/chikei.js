/* 盤を量る。いまの盤（battle/field.js の並びと、野の焼き手が据えた高さ図）から、描くための数の並びを起こす。
   読むだけで、規則にも盤にも書かない。起伏・山と丘の森・木の並び・家と橋の形は見映えのためで、足や見通しの判定は元の盤のまま */
import { FIELD, FORESTS, WOODS, HILLS, MOUNTAINS, RIVERS, MARSH, ROADS, ROAD, VILLAGES } from "./src/battle/field.js";
import { 地の丈, 水面の丈 } from "./src/battle/naname.js";
import { 野を焼く, 野の川筋, 野の橋 } from "./src/battle/shinga.js";
import { 木立を据える, 埋め木, 野の散木 } from "./src/battle/mori.js";
import { 家々を据える } from "./src/battle/sato.js";
import { TAU, clamp, mix, sm, nrm, cross, 画布 } from "./gl.js";
import { 乱 } from "./sozai.js";

const 節の = (r) => r.節.map((p) => (p.x != null ? [p.x, p.y] : [p[0], p[1]]));
/* 値の揺らぎ（端のつながらない、盤の所で引くもの） */
const 揺らぎ = (種, n = 64) => { const R = 乱(種), G = new Float32Array(n * n).map(() => R()); return (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), q = (a, b) => G[((b % n + n) % n) * n + ((a % n + n) % n)]; return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v) - 0.5; }; };

/* 線（道・川）の縁からの隔たりの図を引く。赤か緑の値 v から、隔たり ＝ 67 − v/255×96（歩。線の内は負） */
export const 隔てを読む = (v) => 67 - v / 255 * 96;
function 隔ての図(g, k, ら, 色) { g.globalCompositeOperation = "lighten"; g.lineCap = "round"; g.lineJoin = "round"; for (let s = 0; s < 32; s++) { const 余 = 64 - s * 3, v = Math.round((s + 1) / 32 * 255); g.strokeStyle = 色(v); for (const r of ら) { const w = r.幅 + 余 * 2; if (w <= 0) continue; g.lineWidth = Math.max(0.4, w * k); g.beginPath(); r.節.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.stroke(); } } }

export function 盤を量る(設 = {}) {
  const FW = FIELD.w, FH = FIELD.h, 木倍 = 設.木倍 || 2.3, 起伏 = 設.起伏 == null ? 1 : 設.起伏, 刻ら = {}; let t0 = performance.now(); const 刻む = (名) => { const t = performance.now(); 刻ら[名] = Math.round(t - t0); t0 = t; };
  /* 素の焼き（高さ図・水の位・橋の床が据わる） */
  { const c = 画布(1816, Math.round(1816 * FH / FW)), it = 野を焼く(c.getContext("2d", { willReadFrequently: true }), 1816 / FW, { 素: true }); while (!it.next().done) { /* 一息 */ } } 刻む("素の焼き");
  const 道ら = (ROADS.length ? ROADS : [ROAD]).filter((r) => r && r.節 && r.節.length > 1 && r.幅 > 0).map((r) => ({ 幅: r.幅, 節: 節の(r) }));
  const 川ら = 野の川筋().filter((r) => r.節 && r.節.length > 1), 橋ら = 野の橋.map((b) => ({ ...b }));

  /* 図。甲 … 赤 道の縁、緑 森、青 林。乙 … 赤 川の縁、緑 沼、青 村の土 */
  const mw = 2048, mh = Math.round(2048 * FH / FW), mk = mw / FW, 甲 = 画布(mw, mh), 乙 = 画布(mw, mh), ga = 甲.getContext("2d", { willReadFrequently: true }), gb = 乙.getContext("2d", { willReadFrequently: true });
  for (const g of [ga, gb]) { g.fillStyle = "#000"; g.fillRect(0, 0, mw, mh); }
  隔ての図(ga, mk, 道ら, (v) => `rgb(${v},0,0)`); 隔ての図(gb, mk, 川ら, (v) => `rgb(${v},0,0)`);
  const 丸 = (g, o, r0, r1, 色, 縦 = 0.92) => { g.save(); g.translate(o.x * mk, o.y * mk); g.scale(1, 縦); const R = o.r * mk, q = g.createRadialGradient(0, 0, R * r0, 0, 0, R * r1); q.addColorStop(0, 色(1)); q.addColorStop(1, 色(0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R * r1, 0, TAU); g.fill(); g.restore(); };
  ga.globalCompositeOperation = "lighter"; for (const f of FORESTS) 丸(ga, f, 0.8, 1.06, (a) => `rgba(0,255,0,${a})`); for (const f of WOODS) 丸(ga, f, 0.8, 1.06, (a) => `rgba(0,0,255,${a})`);
  gb.globalCompositeOperation = "lighter"; for (const f of MARSH) 丸(gb, { ...f, r: f.r || 60 }, 0.45, 1.05, (a) => `rgba(0,255,0,${a})`); for (const f of VILLAGES) 丸(gb, { ...f, r: f.r || 40 }, 0.35, 1.0, (a) => `rgba(0,0,255,${a})`, 0.84);
  const 甲素 = ga.getImageData(0, 0, mw, mh).data, 乙素 = gb.getImageData(0, 0, mw, mh).data, 図番 = (x, y) => (clamp(Math.round(y * mk), 0, mh - 1) * mw + clamp(Math.round(x * mk), 0, mw - 1)) * 4;
  const 道隔 = (x, y) => 隔てを読む(甲素[図番(x, y)]), 水隔 = (x, y) => 隔てを読む(乙素[図番(x, y)]);
  /* 山と丘の森（見映えだけ。盤の森・林の並びには足さないので、足や見通しの判定は変わらない）。
     山は裾から頂まで、丘は上のほうを木で覆い、丘の裾は草地に残す。ところどころに草地の斑を抜く。
     設.開け … 木を伐り開いた所 [x, y, 半径] の並び（陣の所と、隊の下りて行く道。兵が木に隠れないように、まばらな木だけを残す）
     山林 … 森の濃さ（〇〜一）、疎林 … 伐り開いた所の、まばらに木を残す度（〇〜一） */
  const n4 = 揺らぎ(41), 林升 = 8, 林w = Math.ceil(FW / 林升) + 1, 林h = Math.ceil(FH / 林升) + 1, 山林 = new Float32Array(林w * 林h), 疎林 = new Float32Array(林w * 林h);
  { const 開 = new Float32Array(林w * 林h).fill(1), 回る = (o, R, f) => { for (let j = Math.max(0, Math.floor((o.y - R) / 林升)); j <= Math.min(林h - 1, (o.y + R) / 林升); j++) for (let i = Math.max(0, Math.floor((o.x - R) / 林升)); i <= Math.min(林w - 1, (o.x + R) / 林升); i++) f(i * 林升, j * 林升, j * 林w + i); };
    if (設.開け && 設.開け.length) { const 隔 = new Float32Array(林w * 林h).fill(1e9); for (const [x, y, r] of 設.開け) 回る({ x, y }, r + 130, (X, Y, q) => { 隔[q] = Math.min(隔[q], Math.hypot(X - x, Y - y) - r); });
      for (let q = 0; q < 隔.length; q++) if (隔[q] < 130) { const X = (q % 林w) * 林升, Y = Math.floor(q / 林w) * 林升; 開[q] = 隔[q] <= 0 ? 0 : sm(0, 62, 隔[q] - clamp(4 + n4(X / 90 + 3, Y / 90) * 120 + n4(X / 34, Y / 34 + 8) * 56, -14, 60)); } }
    for (const [o, 内, 外] of [...MOUNTAINS.map((o) => [o, 0.90, 1.05]), ...HILLS.filter((o) => !/裾|高み/.test(o.名 || "")).map((o) => [o, 0.66, 0.96])]) 回る(o, o.r * 1.2, (x, y, q) => { const d = Math.hypot(x - o.x, y - o.y) / o.r + n4(x / 120, y / 120 + 2) * 0.22 + n4(x / 41 + 5, y / 41) * 0.09; if (d > 外) return;
      const 斑 = n4(x / 230 + 3, y / 230) + n4(x / 88, y / 88 + 7) * 0.55, m = 図番(x, y), v = sm(外, 内, d) * sm(4, 26, 隔てを読む(甲素[m])) * sm(3, 16, 隔てを読む(乙素[m])) * (1 - 乙素[m + 2] / 255), 濃 = sm(-0.36, -0.25, 斑) * 開[q];
      山林[q] = Math.max(山林[q], v * 濃); 疎林[q] = Math.max(疎林[q], v * (1 - 濃)); }); }
  const 引く = (図, x, y) => { const a = clamp(x / 林升, 0, 林w - 1.001), b = clamp(y / 林升, 0, 林h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * 林w + i; return (図[o] * (1 - u) + 図[o + 1] * u) * (1 - v) + (図[o + 林w] * (1 - u) + 図[o + 林w + 1] * u) * v; }, 山森 = (x, y) => 引く(山林, x, y);
  { const q = ga.getImageData(0, 0, mw, mh), D = q.data; for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const v = 山森(i / mk, j / mk); if (v > 0.004) { const o = (j * mw + i) * 4 + 1; D[o] = Math.max(D[o], Math.min(255, v * 255)); } } ga.putImageData(q, 0, 0); }
  刻む("道・川・森の図");

  /* 高さの升。盤の高さへ、見映えの起伏を少し足す（道・川・村・橋のそばは平らに） */
  const 刻み = Math.max(4, Math.ceil(Math.sqrt(FW * FH / 1.05e6) * 2) / 2), gw = Math.ceil(FW / 刻み) + 1, gh = Math.ceil(FH / 刻み) + 1; let 高 = new Float32Array(gw * gh);
  const n1 = 揺らぎ(17), n2 = 揺らぎ(29), 峰 = (x, y) => { let s = 0, a = 1, w = 0; for (const f of [1 / 260, 1 / 118, 1 / 55, 1 / 27]) { s += a * (0.5 - Math.abs(n1(x * f + 7 / f * 0.01, y * f)) * 2); w += a; a *= 0.52; } return s / w; };
  const 瀬ら = 川ら.flatMap((r) => (r.渡し || []).filter((w) => w.種 === "浅瀬").map((w) => ({ x: w.x, y: w.y, r: (w.r || 40) + r.幅 * 0.5 }))), 浅さ = (x, y) => { let s = 0; for (const w of 瀬ら) { const d = Math.hypot(x - w.x, y - w.y) / w.r; if (d < 1.15) s = Math.max(s, sm(1.15, 0.7, d)); } return s; };
  const 橋の上 = (x, y, 余 = 0) => { for (const b of 橋ら) { const dx = x - b.cx, dy = y - b.cy; if (Math.abs(dx * b.ux + dy * b.uy) <= b.長 + 余 && Math.abs(dx * b.nx + dy * b.ny) <= b.半 + 4 + 余) return b; } return null; };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = Math.min(FW, i * 刻み), y = Math.min(FH, j * 刻み), m = 図番(x, y), dr = 隔てを読む(甲素[m]), dw = 隔てを読む(乙素[m]), 村 = 乙素[m + 2] / 255, 沼 = 乙素[m + 1] / 255; let h = 地の丈(x, y);
    if (起伏) { const k = sm(-10, 60, dr) * sm(2, 58, dw) * (1 - 村 * 0.85) * (1 - 沼 * 0.8); h += 起伏 * (k * (n1(x / 330, y / 330) * 13 + n1(x / 128 + 9, y / 128) * 5) + n2(x / 47, y / 47 + 5) * 1.3 * (0.35 + 0.65 * k) * sm(-2, 14, dw) + 峰(x, y) * clamp(h - 8, 0, 160) * 0.20 * k); }
    if (dw < 1) { const w = 水面の丈(x, y); if (w != null) h = Math.min(橋の上(x, y) ? w : h, w + 0.4) - mix(6.5, 1.7, 浅さ(x, y)) * sm(1, -13, dw); }
    高[j * gw + i] = h; }
  for (let n = 0; n < 2; n++) { const b = new Float32Array(高.length); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let s = 0, w = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= gw || y >= gh) continue; const k = (di ? 1 : 2) * (dj ? 1 : 2); s += 高[y * gw + x] * k; w += k; } b[j * gw + i] = s / w; } 高 = b; }
  const 内丈 = (x, y) => { const fx = clamp(x / 刻み, 0, gw - 1.001), fy = clamp(y / 刻み, 0, gh - 1.001), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j; return (高[j * gw + i] * (1 - a) + 高[j * gw + i + 1] * a) * (1 - b) + (高[(j + 1) * gw + i] * (1 - a) + 高[(j + 1) * gw + i + 1] * a) * b; };
  /* 盤の外の山（見映えだけ。盤の縁から離れるほど高くなる） */
  const n3 = 揺らぎ(23), 外丈 = (x, y) => { const o = Math.hypot(Math.max(0, -x, x - FW), Math.max(0, -y, y - FH)); if (o <= 0) return 0; const r = (k) => 1 - Math.abs((n3(x / k + 3, y / k) + 0.5) * 2 - 1); return sm(150, 2300, o) * (60 + 520 * Math.pow(r(1500) * 0.60 + r(640) * 0.30 + r(260) * 0.08 + r(110) * 0.02, 1.7)); };
  const 丈 = (x, y) => 内丈(x, y) + 外丈(x, y);
  /* 人の立つ高さ（橋の上は橋の床） */
  const 立丈 = (x, y) => { const h = 内丈(x, y); if (橋ら.length && 水隔(x, y) < 12) { const b = 橋の上(x, y); if (b) return Math.max(h, b.床 + 0.4); } return h; };
  let 低 = 1e9, 峯 = -1e9; for (const v of 高) { if (v < 低) 低 = v; if (v > 峯) 峯 = v; }
  刻む("高さの升");

  /* 面の向きと、周りより高いか低いか（谷は暗く、尾根は明るく） */
  const 均す = (元, r) => { const a = new Float32Array(元.length), b = new Float32Array(元.length); for (let j = 0; j < gh; j++) { let s = 0; for (let i = -r; i <= r; i++) s += 元[j * gw + clamp(i, 0, gw - 1)]; for (let i = 0; i < gw; i++) { a[j * gw + i] = s / (2 * r + 1); s += 元[j * gw + Math.min(gw - 1, i + r + 1)] - 元[j * gw + Math.max(0, i - r)]; } } for (let i = 0; i < gw; i++) { let s = 0; for (let j = -r; j <= r; j++) s += a[clamp(j, 0, gh - 1) * gw + i]; for (let j = 0; j < gh; j++) { b[j * gw + i] = s / (2 * r + 1); s += a[Math.min(gh - 1, j + r + 1) * gw + i] - a[Math.max(0, j - r) * gw + i]; } } return b; };
  const 近均 = 均す(高, Math.max(2, Math.round(45 / 刻み))), 遠均 = 均す(近均, Math.max(4, Math.round(190 / 刻み))), 法画 = new Uint8Array(gw * gh * 4);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, l = 高[o - (i ? 1 : 0)], r = 高[o + (i < gw - 1 ? 1 : 0)], u = 高[o - (j ? gw : 0)], d = 高[o + (j < gh - 1 ? gw : 0)], nx = -(r - l) / (2 * 刻み), nz = -(d - u) / (2 * 刻み), q = 1 / Math.sqrt(nx * nx + nz * nz + 1); 法画[o * 4] = (nx * q * 0.5 + 0.5) * 255 + 0.5; 法画[o * 4 + 1] = (q * 0.5 + 0.5) * 255 + 0.5; 法画[o * 4 + 2] = (nz * q * 0.5 + 0.5) * 255 + 0.5; 法画[o * 4 + 3] = clamp(0.5 + (高[o] - 近均[o]) / 26 + (近均[o] - 遠均[o]) / 150, 0, 1) * 255; }
  刻む("面の向き");

  /* 木。置き場所は盤のまま（森・林・散らばる木）。森と林の縁に、若木と下草を見映えで足す */
  const Rk = 乱(3), 木 = [], 植える = (x, y, h, 型, 駒, 鏡, 色) => { 木.push(x, 丈(x, y), y, h, 型 + 駒 * 8, 鏡, 色, Rk()); };
  const 木数 = { 森: 0, 縁: 0, 外: 0 };
  for (const t of [...木立を据える(), ...埋め木(), ...野の散木()]) { const r0 = Rk(), r1 = Rk(), r2 = Rk(), r3 = Rk(), r4 = Rk(); if (設.道を避ける && 道隔(t.x, t.y) < 7) continue; const h = t.丈 * 木倍 * (0.86 + r0 * 0.3) * (t.種 === 2 ? 0.8 : t.種 === 1 ? 0.82 : 1), k = t.種 === 0 ? (r1 < 0.45 ? 0 : r1 < 0.75 ? 1 : 2) : t.種 === 1 ? (r1 < 0.5 ? 3 : 7) : (r1 < 0.55 ? 4 : 5);
    植える(t.x, t.y, h, k, Math.floor(r2 * 3) % 3, r3 < 0.5 ? -1 : 1, r4); 木数.森++;
    if (r1 * 7.3 % 1 < 0.22) { const a = r2 * TAU, d = 3 + r4 * 9; 植える(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, 2.6 + r0 * 3.4, 6, Math.floor(r3 * 3) % 3, r0 < 0.5 ? -1 : 1, r1); 木数.縁++; } }
  for (const f of [...FORESTS, ...WOODS]) { const 濃 = FORESTS.includes(f), Rf = 乱(Math.round(f.x + f.y * 3)), n = Math.round(f.r * (濃 ? 1.5 : 0.5)); for (let i = 0; i < n; i++) { const a = Rf() * TAU, 波 = 0.5 + 0.5 * Math.sin(a * 5 + f.x) * Math.sin(a * 11 + f.y * 0.7), q = Rf(), rr = f.r * (0.985 + q * q * 0.20 * (0.25 + 波)), x = f.x + Math.cos(a) * rr, y = f.y + Math.sin(a) * rr * 0.92, c = Rf(), e = Rf(), g = Rf(); if (x < 0 || y < 0 || x > FW || y > FH || 道隔(x, y) < 5 || 水隔(x, y) < 5) continue;
    const 若 = c < 0.46, h = 若 ? (8 + e * 13) * (1 - q * 0.35) * 木倍 / 1.9 : 2.4 + e * 4.2; 植える(x, y, h, 若 ? [0, 1, 2, 4, 5, 3][Math.floor(g * 6)] : 6, Math.floor(e * 2.99), g < 0.5 ? -1 : 1, c); 木数.縁++; } }
  /* 山と丘の木（見映えだけ）。升目を崩して植え、松・広葉・杉を群れごとに替える。森の縁と伐り開いた所には、若木と下草とまばらな木を置く */
  { const Ry = 乱(83), 間 = 設.山木の間 || 13.5; 木数.山 = 0; for (let j = 0; j * 間 < FH; j++) for (let i = 0; i * 間 < FW; i++) { const x = (i + 0.5) * 間, y = (j + 0.5) * 間, g = Math.min(林h - 1, Math.round(y / 林升)) * 林w + Math.min(林w - 1, Math.round(x / 林升)); if (山林[g] <= 0 && 疎林[g] <= 0) continue;
    const a = Ry(), b = Ry(), c = Ry(), d = Ry(), e = Ry(), X = x + (a - 0.5) * 間 * 0.95, Y = y + (b - 0.5) * 間 * 0.95, m = 図番(X, Y), v = 山森(X, Y), 疎 = 引く(疎林, X, Y); if (X < 0 || Y < 0 || X > FW || Y > FH || 甲素[m + 1] > 120 || 甲素[m + 2] > 120) continue;
    const 立つ = c <= v * 1.08, 独り = !立つ && c > 1 - 疎 * 0.08; if (!立つ && !独り) { if (d < v * 0.30 + 疎 * 0.18) { 植える(X, Y, 2.2 + e * e * 5.6, 6, Math.floor(e * 2.99), a < 0.5 ? -1 : 1, b); 木数.山++; } continue; }
    const 群 = n4(X / 165 + 11, Y / 165) + n4(X / 60, Y / 60 + 4) * 0.5 + (d - 0.5) * 0.34, 型 = 群 < 0.02 ? (e < 0.5 ? 3 : 7) : 群 < 0.30 || 独り ? (e < 0.56 ? 4 : 5) : Math.floor(e * 2.99); 植える(X, Y, (8.4 + a * 3.6 + d * 1.6) * 木倍 * (型 < 3 ? 1.08 : 型 === 3 || 型 === 7 ? 0.92 : 0.86) * (独り ? 0.62 + b * 0.36 : mix(0.60, 1, sm(0.25, 0.95, v))), 型, Math.floor(b * 2.99), a < 0.5 ? -1 : 1, d); 木数.山++; } }
  /* 盤の外の縁の林（見映えだけ） */
  { const Ro = 乱(61), n = Math.round((FW + FH) * 0.30); for (let i = 0; i < n; i++) { const s = Ro() * 2 * (FW + FH), o = 26 + Math.pow(Ro(), 0.8) * 620, [x, y] = s < FW ? [s, -o] : s < 2 * FW ? [s - FW, FH + o] : s < 2 * FW + FH ? [-o, s - 2 * FW] : [FW + o, s - 2 * FW - FH], r = Ro(), q = Ro(); 植える(x, y, (20 + q * 16) * 木倍 / 2.3, r < 0.6 ? Math.floor(r * 5) : 3 + Math.floor((r - 0.6) * 7.4), Math.floor(q * 2.99), q < 0.5 ? -1 : 1, r); 木数.外++; } }
  /* 升ごとに分ける（升 二百五十六歩）。升の中は、遠くで間引くための番（八つめの値）の小さい順 */
  const 升 = 256, 余升 = 3, cx = Math.ceil(FW / 升) + 余升 * 2, cy = Math.ceil(FH / 升) + 余升 * 2, 箱 = Array.from({ length: cx * cy }, () => []); for (let i = 0; i < 木.length; i += 8) 箱[clamp(Math.floor(木[i + 2] / 升) + 余升, 0, cy - 1) * cx + clamp(Math.floor(木[i] / 升) + 余升, 0, cx - 1)].push(i);
  const 木v = new Float32Array(木.length), 木升 = []; { let q = 0; 箱.forEach((L, c) => { if (!L.length) return; L.sort((a, b) => 木[a + 7] - 木[b + 7]); let lo = 1e9, hi = -1e9; const s = q; L.forEach((i, n) => { for (let k = 0; k < 8; k++) 木v[q * 8 + k] = 木[i + k]; 木v[q * 8 + 7] = (n + 0.5) / L.length; lo = Math.min(lo, 木[i + 1]); hi = Math.max(hi, 木[i + 1] + 木[i + 3]); q++; }); 木升.push({ x: ((c % cx) - 余升 + 0.5) * 升, y: (Math.floor(c / cx) - 余升 + 0.5) * 升, lo, hi, 始: s, 数: L.length }); }); }
  刻む("木");

  /* 水の帯。川の芯に沿って、水の位に張る。頂 … 所3・流れの道のり・芯からの隔たり（−1〜1）・浅さ・幅 */
  const 水v = [], 水i = []; for (const r of 川ら) { const H = r.幅 / 2, P = r.節, 刻2 = Math.max(6, Math.min(16, r.幅 * 0.4)), 点 = []; let L = 0; for (let i = 0; i + 1 < P.length; i++) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), n = Math.max(1, Math.ceil(d / 刻2)); for (let k = 0; k < n; k++) { const t = k / n; 点.push([mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t), L + d * t]); } L += d; } 点.push([P[P.length - 1][0], P[P.length - 1][1], L]);
    /* 水の位は、芯に沿ってならす（升の荒れを出さない） */
    let 位 = 点.map(([x, y]) => { const w = 水面の丈(x, y); return w == null ? null : w; }); { let 前 = 位.find((v) => v != null); if (前 == null) 前 = 0; 位 = 位.map((v) => (v == null ? 前 : (前 = v))); for (let n = 0; n < 6; n++) 位 = 位.map((v, i) => (位[Math.max(0, i - 1)] + v * 2 + 位[Math.min(位.length - 1, i + 1)]) / 4); }
    const m = 7, 始 = 水v.length / 7; 点.forEach(([x, y, s], i) => { const a = 点[Math.max(0, i - 2)], b = 点[Math.min(点.length - 1, i + 2)], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / q, ny = (b[0] - a[0]) / q; for (let j = 0; j < m; j++) { const w = (j / (m - 1) * 2 - 1) * (H + 3), px = x + nx * w, py = y + ny * w; 水v.push(px, 位[i] - 0.25, py, s, w / H, 浅さ(px, py), r.幅); if (i && j) { const k = 始 + i * m + j; 水i.push(k - m - 1, k - 1, k - m, k - m, k - 1, k); } } }); }
  刻む("水");

  /* 家と橋。箱と屋根を組む。頂 … 所3・面の向き3・色3・材（〇 土壁、一 茅、二 瓦、三 木、四 白壁） */
  const 建 = [], 面 = (P, 色, 材) => { const n = nrm(cross([P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]])); for (let i = 1; i + 1 < P.length; i++) for (const p of [P[0], P[i], P[i + 1]]) 建.push(p[0], p[1], p[2], n[0], n[1], n[2], 色[0], 色[1], 色[2], 材); };
  /* 向きをそろえる：芯 c から外を向かせる */
  const 外面 = (P, c, 色, 材) => { const n = cross([P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]]), m = [P[0][0] - c[0], P[0][1] - c[1], P[0][2] - c[2]]; 面(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? P.slice().reverse() : P, 色, 材); };
  const 箱を = (c, U, V, hu, hv, y0, y1, 色, 材, 蓋 = true) => { const q = (a, b, y) => [c[0] + U[0] * a * hu + V[0] * b * hv, y, c[1] + U[1] * a * hu + V[1] * b * hv], 芯 = [c[0], (y0 + y1) / 2, c[1]]; for (const [a0, b0, a1, b1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) 外面([q(a0, b0, y0), q(a1, b1, y0), q(a1, b1, y1), q(a0, b0, y1)], 芯, 色, 材); if (蓋) 外面([q(-1, -1, y1), q(1, -1, y1), q(1, 1, y1), q(-1, 1, y1)], 芯, 色, 材); };
  const Rh = 乱(71); let 家数 = 0; for (const h of 家々を据える()) { const 横長 = h.hw >= h.hh, U = 横長 ? [1, 0] : [0, 1], V = 横長 ? [0, 1] : [1, 0], a = Math.max(h.hw, h.hh), b = Math.min(h.hw, h.hh), r = Rh(), 角 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => 内丈(h.x + p * h.hw, h.y + q * h.hh)), 底 = Math.min(...角) - 0.6, 台 = Math.max(...角);
    const 蔵 = h.種 === "蔵", 瓦 = 蔵 || h.種 === "本堂" || h.種 === "山門" || h.種 === "鐘楼" || h.種 === "庫裏", 板 = h.種 === "町家", 壁高 = 蔵 ? 8.5 : h.種 === "本堂" ? 11 : 瓦 ? 8 : 板 ? 7 : h.種 === "納屋" ? 5 : 6, 軒 = 台 + 壁高, 出 = 蔵 ? 1 : 瓦 ? 3.5 : 板 ? 1.6 : 2.4, 棟高 = 軒 + (b + 出) * (蔵 ? 0.62 : 瓦 ? 0.72 : 板 ? 0.42 : 1.02), 壁色 = 蔵 ? [0.72, 0.70, 0.64] : 瓦 ? [0.36, 0.27, 0.19] : [0.38 + r * 0.06, 0.29 + r * 0.05, 0.19 + r * 0.03], 屋色 = 瓦 ? [0.20, 0.215, 0.235] : 板 ? [0.36, 0.30, 0.235] : [0.44 + r * 0.10, 0.355 + r * 0.08, 0.215 + r * 0.04], 屋材 = 瓦 ? 2 : 板 ? 3 : 1, 壁材 = 蔵 ? 4 : 瓦 || 板 ? 3 : 0;
    箱を([h.x, h.y], U, V, a - 0.6, b - 0.6, 底, 軒 + 0.3, 壁色, 壁材, false);
    const q = (s, t, y) => [h.x + U[0] * s + V[0] * t, y, h.y + U[1] * s + V[1] * t], A = a + 出, B = b + 出, 芯 = [h.x, 台, h.y], 詰 = 蔵 || 板 ? 0 : Math.min(A * 0.86, B * (瓦 ? 0.7 : 0.92)), 棟 = A - 詰, 垂 = 蔵 || 板 ? 0.5 : 1.1;
    外面([q(-A, -B, 軒), q(A, -B, 軒), q(棟, 0, 棟高), q(-棟, 0, 棟高)], 芯, 屋色, 屋材); 外面([q(-A, B, 軒), q(A, B, 軒), q(棟, 0, 棟高), q(-棟, 0, 棟高)], 芯, 屋色, 屋材);
    for (const s of [-1, 1]) 外面([q(s * A, -B, 軒), q(s * A, B, 軒), q(s * 棟, 0, 棟高)], 芯, 詰 ? 屋色 : 壁色, 詰 ? 屋材 : 壁材);
    箱を([h.x, h.y], U, V, A, B, 軒 - 垂, 軒, 屋色.map((v) => v * 0.62), 屋材, false); 面([q(-A, -B, 軒 - 垂), q(A, -B, 軒 - 垂), q(A, B, 軒 - 垂), q(-A, B, 軒 - 垂)], 屋色.map((v) => v * 0.25), 3);
    if (!瓦 && !板) 箱を([h.x, h.y], U, V, 棟 + 1.2, 1.0, 棟高 - 0.9, 棟高 + 0.7, 屋色.map((v) => v * 0.78), 1); else if (瓦) 箱を([h.x, h.y], U, V, 棟 + 0.6, 0.8, 棟高 - 0.5, 棟高 + 0.8, 屋色.map((v) => v * 0.8), 2); 家数++; }
  for (const b of 橋ら) { const U = [b.nx, b.ny], V = [b.ux, b.uy], L = b.半 + 5, w = b.長, y = b.床 + 0.25; 箱を([b.cx, b.cy], U, V, L, w, y - 0.7, y, [0.47, 0.36, 0.235], 3); for (const s of [-1, 1]) { const c = [b.cx + b.ux * w * s, b.cy + b.uy * w * s]; 箱を(c, U, V, L, 0.55, y - 1.6, y + 0.5, [0.36, 0.27, 0.18], 3); const n = Math.max(2, Math.round(L * 2 / 16)); for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * (L - 1.5), p = [c[0] + b.nx * t, c[1] + b.ny * t]; 箱を(p, U, V, 0.5, 0.5, 内丈(p[0], p[1]) - 1.5, y + 3.4, [0.33, 0.25, 0.165], 3); } 箱を(c, U, V, L, 0.28, y + 2.7, y + 3.2, [0.40, 0.31, 0.20], 3); } }
  刻む("家と橋");

  /* 盤の外の地の網（縁から外へ、だんだん粗く）。頂 … 所3・面の向き3 */
  const 外v = [], 外i = []; { const 刻列 = [0, 30, 70, 120, 180, 250, 330, 420, 520, 640], N = 160; while (刻列[刻列.length - 1] < 7450) 刻列.push(Math.round(刻列[刻列.length - 1] * 1.095)); const 全 = N * 4, 所 = (k, o) => { const s = Math.floor(k / N) % 4, t = (k % N) / N, w = FW + 2 * o, h = FH + 2 * o; return s === 0 ? [-o + t * w, -o] : s === 1 ? [FW + o, -o + t * h] : s === 2 ? [FW + o - t * w, FH + o] : [-o, FH + o - t * h]; }; const F = (x, y) => 内丈(x, y) + 外丈(x, y);
    刻列.forEach((o, j) => { for (let k = 0; k <= 全; k++) { const [x, y] = 所(k % 全, o), e = 14 + o * 0.03, n = nrm([-(F(x + e, y) - F(x - e, y)) / (2 * e), 1, -(F(x, y + e) - F(x, y - e)) / (2 * e)]); 外v.push(x, F(x, y), y, ...n); if (j && k) { const m = j * (全 + 1) + k, p = m - 全 - 1; 外i.push(p - 1, m - 1, p, p, m - 1, m); } } }); }
  刻む("盤の外");
  return { FW, FH, 刻み, gw, gh, 高, 法画, 甲, 乙, mw, mh, 低, 峯, 丈, 内丈, 立丈, 外丈, 道隔, 水隔, 山森, 道ら, 川ら, 橋ら, 木v, 木升, 木数, 水v: new Float32Array(水v), 水i: new Uint32Array(水i), 建v: new Float32Array(建), 家数, 外v: new Float32Array(外v), 外i: new Uint32Array(外i), 刻ら };
}

/* 見本三の地形（katachi.json）。いまの規則には無い置き方：重なり合う円で縁のいびつな森を斜面に置き、街道を曲げる。
   森・丘・道の判定に使う部品（円と折れ線）はいまと同じ */
export function 形を据える(形) { const 種 = (o, i) => ({ seed: ((o.x | 0) * 7919 + (o.y | 0) * 31 + i) >>> 0, ...o }); for (const L of [FORESTS, WOODS, HILLS, VILLAGES, MARSH, RIVERS, MOUNTAINS, ROADS]) L.length = 0;
  形.丘.forEach(([x, y, r, rise], i) => HILLS.push(種({ x, y, r, rise }, i))); 形.森.forEach(([x, y, r], i) => FORESTS.push(種({ x, y, r }, i))); (形.林 || []).forEach(([x, y, r], i) => WOODS.push(種({ x, y, r }, i)));
  const P = 形.道, 点 = []; for (let i = 0; i + 1 < P.length; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 10; k++) { const t = k / 10, h = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); 点.push({ x: h(p0[0], p1[0], p2[0], p3[0]), y: h(p0[1], p1[1], p2[1], p3[1]) }); } } 点.push({ x: P[P.length - 1][0], y: P[P.length - 1][1] }); ROAD.節 = 点; ROAD.幅 = 形.幅 || 77; }
