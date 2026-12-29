/* 【試作】地形と統率力。隊列を保つ力と、向きや陣形を素早く変える力（展開）を、足元の地が縛る。縛りの受け方は将の統率と兵の練れで変わる。値はみな仮 */
import { 山が遮るか, TERRAIN } from "./field.js";
/* 揺 … 木や家をよけて、組が持ち場からずれる幅（歩）　展 … 向き直り・組み替え・列へ戻る足の割　陰 … 中にいる者に矢玉が当たる割　衾 … 槍衾を組めるか */
export const 地の縛り = {
  forest: { 揺: 30, 展: 0.45, 陰: 0.6, 衾: false, 群: 0.3 }, yamamori: { 揺: 32, 展: 0.4, 陰: 0.6, 衾: false, 群: 0.3 }, wood: { 揺: 14, 展: 0.75, 陰: 0.8, 衾: true },
  village: { 揺: 34, 展: 0.5, 陰: 0.65, 衾: false, 群: 0.3 }, kyushamen: { 揺: 10, 展: 0.6, 陰: 1, 衾: true }, ta: { 揺: 5, 展: 0.85, 陰: 1, 衾: true }, fukada: { 揺: 16, 展: 0.5, 陰: 1, 衾: true },
  ogawa: { 揺: 14, 展: 0.6, 陰: 1, 衾: false, 群: 0.5 }, ford: { 揺: 16, 展: 0.5, 陰: 1, 衾: false, 群: 0.5 }, fukami: { 揺: 24, 展: 0.2, 陰: 1, 衾: false }, bridge: { 揺: 0, 展: 0.5, 陰: 1, 衾: true, 群: 0.3 },
};
const 無 = { 揺: 0, 展: 1, 陰: 1, 衾: true };
export const 縛り = (地) => 地の縛り[地] || 無;
/* 縛りの受け方。一 … 統率六十・練度七十。統率三十で一.四五、九十で〇.五五 */
export const 受け方 = (c) => { let 練 = 0, 兵 = 0; for (const q of c.squads) if (q.men > 0) { 練 += (q.練 == null ? 70 : q.練) * q.men; 兵 += q.men; } const r = 兵 ? 練 / 兵 : 70; return Math.min(1.7, Math.max(0.4, 1 - (c.gen.lead - 60) * 0.015 - (r - 70) * 0.006)); };
const 目 = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const 滑 = (t) => t * t * (3 - 2 * t);
const 波 = (x, y, k) => { const X = x / 74, Y = y / 74, i = Math.floor(X), j = Math.floor(Y), u = 滑(X - i), v = 滑(Y - j); const a = 目(i, j, k), b = 目(i + 1, j, k), c = 目(i, j + 1, k), d = 目(i + 1, j + 1, k); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; };
/* 組の、持ち場からのずれ。木や家や水に入れば一秒ほどで列が割れ、出たあとは統率に応じた刻をかけて戻る（足を止めれば早い）。中で足を止めていれば、
   木の間なりに詰まる（三割五分まで）。率いている手勢（背中越し）と城の内では使わない */
/* 越えると一度に列が割れる物（隊列から引く値。受け方で変わる）。細い川や橋は、いる刻が短いので、刻に比例する引き方では効かない */
const 越える = { ford: 18, ogawa: 8, fukami: 25, bridge: 8, forest: 6, yamamori: 6, village: 6, fukada: 5, kyushamen: 4 };
export function 並びの乱れ(c, q, dt, 刻 = 0) {
  if (q.地 !== q.前地) { const 落 = 越える[q.地]; if (落 && !(刻 - ((q.越刻 || {})[q.地] ?? -99) < 4)) { q.cohesion = Math.max(0, q.cohesion - 落 * (c.受け方 || 1)); q.揺 = Math.max(q.揺 || 0, 縛り(q.地).揺 * (c.受け方 || 1)); (q.越刻 = q.越刻 || {})[q.地] = 刻; } q.前地 = q.地; }
  const s = 縛り(q.地), 受 = c.受け方 || 1, 静 = c.静止t || 0, 的 = s.揺 * 受 * (1 - 0.65 * Math.min(1, 静 / (8 * 受))), 今 = q.揺 || 0;
  q.揺 = 的 > 今 ? Math.min(的, 今 + 的 * dt * 1.2) : 的 + (今 - 的) * Math.exp(-dt / ((静 > 0.6 ? 3 : 6) * 受));
  if (q.揺 < 0.3) { q.乱x = q.乱y = 0; return; }
  q.乱x = (波(q.x, q.y, 11) - 0.5) * 2.6 * q.揺; q.乱y = (波(q.x + 911, q.y - 377, 23) - 0.5) * 2.6 * q.揺;
}
/* 展開の割。隊の足元の地（組の兵数で均す）と、本陣から旗が見えるか */
export function 展開の割(c, 本陣) {
  let 和 = 0, 兵 = 0; for (const q of c.squads) if (q.men > 0) { 和 += 縛り(q.地).展 * q.men; 兵 += q.men; } const 展 = 兵 ? 和 / 兵 : 1;
  let 見 = 1; if (本陣 && 本陣 !== c) { const 隠 = 縛り(c.地).陰 < 0.7 || 山が遮るか(本陣.x, 本陣.y, c.x, c.y); 見 = 隠 ? 0.9 : 1.1; }
  return Math.pow(展, Math.min(1.5, c.受け方 || 1)) * 見;
}
/* 橋の渡り方。橋の手前に三組ずつの列を作り、一組ずつ橋へ乗り、前の組と 橋間 をあけて渡る。渡った先の口で味方が 口先の限り だけ斬り合っていれば、
   橋の上で待つ。返すのは組の次の行き先（橋に掛からなければ null）。値はみな仮 */
const 橋間 = 14, 口先の限り = 3;
/* 順番を待つ所。隊の来た道（跡）を、橋の口からさかのぼった所に並べる。道の無いときだけ、口の筋に沿って並べる。横のずれが川の深みに掛かれば、道の上へ詰める */
function 待ち場(g, 向, 口x, 口y, 段, 横, 跡, 渡) {
  let x = 口x, y = 口y, dx = -g.nx * 向, dy = -g.ny * 向, 残 = 段 * 17;
  if (跡 && 残 > 0) {
    let k = 跡.length - 1; while (k >= 0 && ((跡[k].x - g.x) * g.nx + (跡[k].y - g.y) * g.ny) * 向 > -g.半) k--;       // 橋の手前にいた終わりの所
    if (k >= 0 && Math.hypot(跡[k].x - 口x, 跡[k].y - 口y) < 200) for (; k >= 0 && 残 > 0; k--) { const ax = 跡[k].x - x, ay = 跡[k].y - y, L = Math.hypot(ax, ay); if (L < 1) continue; const e = Math.min(L, 残); dx = ax / L; dy = ay / L; x += dx * e; y += dy * e; 残 -= e; }
  }
  x += dx * 残; y += dy * 残;
  if (渡) { for (const f of [1, 0.5, 0, -0.5, -1]) { const ax = x - dy * 横 * f, ay = y + dx * 横 * f; if (!渡.深みか(ax, ay) && 渡.跨ぐ所(x, y, ax, ay) < 0) return { x: ax, y: ay }; } return 渡.上がる(x, y, 口x, 口y) || { x: 口x, y: 口y }; }
  return { x: x - dy * 横, y: y + dx * 横 };
}
export function 橋を渡る(b, q, 経, 口ら, tx, ty, 軍, 跡 = null, 渡 = null) {
  const 記 = b.橋記 || (b.橋記 = new Map());
  const 帳 = (o) => { let v = 記.get(o); if (!v) 記.set(o, v = { 上: new Map(), 待: new Map(), 先: new Map(), 次: 1 }); return v; };
  const 古 = (M) => { for (const [o, v] of M) if (b.t - v.t > 0.45 || o.men <= 0) M.delete(o); };
  let g = q.橋上;
  if (g) {
    const v = 帳(g), s = (q.x - g.x) * g.nx + (q.y - g.y) * g.ny, m = (q.x - g.x) * g.ux + (q.y - g.y) * g.uy, 先s = (tx - g.x) * g.nx + (ty - g.y) * g.ny;
    if (先s * q.橋向 < -g.半) q.橋向 = -q.橋向;                                           // 行き先が手前に変われば、返す
    const 向 = q.橋向, 進 = s * 向; if (進 > g.半 || Math.abs(m) > 60 || 進 < -g.半 - 40) { q.橋上 = null; v.上.delete(q); return null; }
    古(v.上); v.上.set(q, { t: b.t, 進, 向 }); let 限 = g.半 + 8; for (const [o, w] of v.上) if (o !== q && w.向 === 向 && w.進 > 進 && w.進 - 橋間 < 限) 限 = w.進 - 橋間;
    古(v.先); let 数 = 0; for (const [o, w] of v.先) if (w.側 === 向 && w.軍 === 軍 && o !== q) 数++; if (数 >= 口先の限り) 限 = Math.min(限, g.半 - 3);
    const 的 = Math.max(進, 限) * 向; return { x: g.x + g.nx * 的, y: g.y + g.ny * 的, 待: 限 <= 進 + 0.5 };
  }
  const 決 = 経 && 経.口 && 経.口.橋 ? 経.口 : null;                                       // 渡り場の部品が選んだ橋。選んでいなければ、まっすぐの筋が橋の上を通るときだけ渡る
  for (const o of 口ら) {
    if (!o.橋) continue; const dx = q.x - o.x, dy = q.y - o.y; if (Math.abs(dx) > 130 || Math.abs(dy) > 130) continue;
    const s0 = dx * o.nx + dy * o.ny, m0 = dx * o.ux + dy * o.uy, s1 = (tx - o.x) * o.nx + (ty - o.y) * o.ny, m1 = (tx - o.x) * o.ux + (ty - o.y) * o.uy;
    if (q.engaged && Math.abs(s0) > o.半 * 0.6 && Math.abs(s0) < o.半 + 36 && Math.abs(m0) < 50) 帳(o).先.set(q, { t: b.t, 側: Math.sign(s0), 軍 });
    if (決 ? o !== 決 : s0 * s1 >= 0 || Math.abs(m0 + (m1 - m0) * s0 / (s0 - s1)) > o.開 + 8) continue; g = o;
    const v = 帳(g), 向 = 決 ? 経.側 : s0 > 0 ? -1 : 1, 口x = g.x - g.nx * 向 * (g.半 + 1), 口y = g.y - g.ny * 向 * (g.半 + 1), 隔 = Math.hypot(q.x - 口x, q.y - 口y);
    古(v.待); 古(v.上); const 旧 = v.待.get(q); const 我 = { t: b.t, 向, 番: 旧 && 旧.向 === 向 ? 旧.番 : v.次++ }; v.待.set(q, 我);
    let 位 = 0; for (const [o2, w] of v.待) if (o2 !== q && w.向 === 向 && w.番 < 我.番) 位++;
    let 空 = true; for (const [, w] of v.上) if (w.向 === 向 && w.進 < -g.半 + 橋間 || w.向 !== 向) 空 = false;
    if (位 === 0 && 空 && 隔 < 12) { q.橋上 = g; q.橋向 = 向; v.待.delete(q); v.上.set(q, { t: b.t, 進: s0 * 向, 向 }); return { x: g.x - g.nx * 向 * (g.半 - 橋間), y: g.y - g.ny * 向 * (g.半 - 橋間), 待: false }; }
    const 段 = 位 === 0 ? 0 : 1 + Math.floor((位 - 1) / 3), 横 = 位 === 0 ? 0 : ((位 - 1) % 3 - 1) * 26;
    return { ...待ち場(g, 向, 口x, 口y, 段, 横, 跡, 渡), 待: false };
  }
  return null;
}
