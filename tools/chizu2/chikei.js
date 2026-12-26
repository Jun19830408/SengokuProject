/* 盤を量る。いまの盤（battle/field.js の並びと、野の焼き手が据えた高さ図）から、描くための数の並びを起こす。
   読むだけで、規則にも盤にも書かない。起伏・山と丘の森・木の並び・家と橋の形は見映えのためで、足や見通しの判定は元の盤のまま */
import { FIELD, FORESTS, WOODS, HILLS, MOUNTAINS, RIVERS, MARSH, ROADS, ROAD, VILLAGES } from "./src/battle/field.js";
import { 地の丈, 水面の丈 } from "./src/battle/naname.js";
import { 野を焼く, 野の川筋, 野の橋 } from "./src/battle/shinga.js";
import { 木立を据える, 埋め木, 野の散木 } from "./src/battle/mori.js";
import { 家々を据える } from "./src/battle/sato.js";
import { TAU, clamp, mix, sm, 画布 } from "./src/battle/jitsu/gl.js";
import { 乱 } from "./src/battle/jitsu/sozai.js";
import { 揺らぎ, 隔てを読む, 隔ての図, 面の向きを量る, 木を升に分ける, 水の帯, 家と橋を組む, 外の網 } from "./src/battle/jitsu/buhin.js";

const 節の = (r) => r.節.map((p) => (p.x != null ? [p.x, p.y] : [p[0], p[1]]));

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

  const 法画 = 面の向きを量る(高, gw, gh, 刻み, [45, 190], 26);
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
  const { 木v, 木升 } = 木を升に分ける(木, FW, FH);
  刻む("木");

  const [水v, 水i] = 水の帯(川ら, 水面の丈, 浅さ);
  刻む("水");

  const { 建v, 家数 } = 家と橋を組む(家々を据える(), 橋ら, 内丈);
  刻む("家と橋");

  /* 盤の外の地の網 */
  const 刻列 = [0, 30, 70, 120, 180, 250, 330, 420, 520, 640]; while (刻列[刻列.length - 1] < 7450) 刻列.push(Math.round(刻列[刻列.length - 1] * 1.095));
  const { 外v, 外i, 外区 } = 外の網(FW, FH, (x, y) => 内丈(x, y) + 外丈(x, y), 刻列, 160);
  刻む("盤の外");
  return { FW, FH, 刻み, gw, gh, 高, 法画, 甲, 乙, mw, mh, 低, 峯, 丈, 内丈, 立丈, 外丈, 道隔, 水隔, 山森, 道ら, 川ら, 橋ら, 木v, 木升, 木数, 水v, 水i, 建v, 家数, 外v, 外i, 外区, 刻ら };
}

/* 見本三の地形（katachi.json）。いまの規則には無い置き方：重なり合う円で縁のいびつな森を斜面に置き、街道を曲げる。
   森・丘・道の判定に使う部品（円と折れ線）はいまと同じ */
export function 形を据える(形) { const 種 = (o, i) => ({ seed: ((o.x | 0) * 7919 + (o.y | 0) * 31 + i) >>> 0, ...o }); for (const L of [FORESTS, WOODS, HILLS, VILLAGES, MARSH, RIVERS, MOUNTAINS, ROADS]) L.length = 0;
  形.丘.forEach(([x, y, r, rise], i) => HILLS.push(種({ x, y, r, rise }, i))); 形.森.forEach(([x, y, r], i) => FORESTS.push(種({ x, y, r }, i))); (形.林 || []).forEach(([x, y, r], i) => WOODS.push(種({ x, y, r }, i)));
  const P = 形.道, 点 = []; for (let i = 0; i + 1 < P.length; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 10; k++) { const t = k / 10, h = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); 点.push({ x: h(p0[0], p1[0], p2[0], p3[0]), y: h(p0[1], p1[1], p2[1], p3[1]) }); } } 点.push({ x: P[P.length - 1][0], y: P[P.length - 1][1] }); ROAD.節 = 点; ROAD.幅 = 形.幅 || 77; }
