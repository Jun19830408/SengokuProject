/* 折れ線の縄張りの城（battle/nawabari.js・nawagata.js）の絵。shiroe.js の折れ線の版。

   遊ぶ人の申し出：「調べられる限りリアルな縄張りを採用し、わからないところは現在の城の形でいいと思います。」

   石垣・土塁・塀の断面と材は、四角の城（shiroe.js）と同じものを使い、輪郭の辺に沿って引き延ばす。違うのは次の三つ。
     足 … 塀のすぐ外が堀なので、石垣と土塁の足は、その所の堀の底（門の前の台では台の高さ）まで下ろす
     縁 … 奥の曲輪と外の曲輪が同じ崖の上に塀を持つ所では、奥の曲輪の塀だけを描く
     水 … 水堀の水面は、輪郭の外に並べた升で張る（升どうしは重ねない。際は、掘り下げた地に隠れる）
   値はすべて仮 */
import { clamp, mix } from "./gl.js";
import { 隔, 縁に沿うか, ぐるり, 軸から } from "../kuruwa.js";
import { 台の筋, 塀の断, 塀を塞ぐ, 線で遮る, 門の軸, 石, 石材, 土手, 土手材, 走り, 塀丈, 塀厚 } from "./shiroe.js";
import { 折の道, 門先のv } from "./nawagata.js";

const 足の所 = 12;                                               // 塀の線から、足もとの高さを読む所までの隔たり
/* 角の留めの向き（辺 k の始まり）。鋭い角では、長く尖らないように抑える */
const 留めの向き = (辺) => 辺.map((e, k) => { const p = 辺[(k + 辺.length - 1) % 辺.length], q = Math.max(0.45, 1 + p.nx * e.nx + p.ny * e.ny); return [(p.nx + e.nx) / q, (p.ny + e.ny) / q]; });

/* 台（石垣・土塁）の面。A・B … 塀の線の一切れの両端 { p, m }。上 … 段の高さ、足高(x, y) … 足もとの高さ。どちらも台丈から */
function 台を張る(K, A, B, 外, 台丈, 足高, 上, 石か, 間) {
  const L = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]); if (L < 0.05) return; const { 筋 } = 台の筋(石か, 1), n = Math.max(1, Math.ceil(L / 間)), w = [外[0], 0.25, 外[1]], 色 = 石か ? 石 : 土手, 材 = 石か ? 石材 : 土手材;
  const 所 = (k) => { const t = k / n, q = (d) => [mix(A.p[0] + A.m[0] * d, B.p[0] + B.m[0] * d, t), mix(A.p[1] + A.m[1] * d, B.p[1] + B.m[1] * d, t)], [fx, fy] = q(足の所), 足 = 足高(fx, fy); return 筋.map(([d, f], i) => { const [x, y] = q(d); return [x, 台丈(x, y) + (i ? 足 + (上 - 足) * f : 足 - 1.6), y]; }); };
  let P = 所(0); for (let k = 1; k <= n; k++) { const Q = 所(k); for (let i = 0; i + 1 < 筋.length; i++) { const a = i / (筋.length - 1), b = (i + 1) / (筋.length - 1); K.面([P[i], Q[i], Q[i + 1], P[i + 1]], w, 色, 材, [a, a, b, b]); } P = Q; }
}

/* 曲輪ごとの台（石垣・土塁）と塀 */
export function 折の囲い(K, 実, 控, 作) {
  const { 形, 台丈, 段 } = 実.城, { x: cx, y: cy, 層 } = 形, 間 = 形.平 ? 40 : 18;
  層.forEach((l, i) => {
    const 仕 = 作.層[i], 次 = 層[i + 1], 辺 = l.形.辺, 留 = 留めの向き(辺), { 筋, 塀d } = 台の筋(仕.石, 1), 頭 = 筋[筋.length - 1][0];
    const 上の断 = [{ a: [頭, l.上], b: [-7, l.上 + 0.28], 向: "上", 色: 走り, 材: 0 }, { a: [-7, l.上 + 0.28], b: [-13, l.上 - 0.7], 向: "上", 色: 走り, 材: 0 }, ...塀の断(塀d, l.上 + 0.1, 仕.塀)];
    辺.forEach((e, k) => {
      const L = e.L, 外 = [e.nx, e.ny], 所 = (s) => [cx + e.ax + e.ux * s, cy + e.ay + e.uy * s], 端 = (s) => ({ p: 所(s), m: s < 0.01 ? 留[k] : s > L - 0.01 ? 留[(k + 1) % 辺.length] : 外 });
      /* 奥の曲輪と同じ縁か（奥の輪郭の角で切り分けて見る） */
      const 切 = [0, L]; if (次) for (const [x, y] of 次.形.点) { const s = (x - e.ax) * e.ux + (y - e.ay) * e.uy, d = Math.abs((x - e.ax) * e.nx + (y - e.ay) * e.ny); if (d < 2 && s > 2 && s < L - 2) 切.push(s); } 切.sort((a, b) => a - b);
      /* 門の口と、門の前の台の端 */
      const 口 = [], 台端 = []; for (const g of l.門) { const p = 軸から(g.軸, g.off, g.軸.half), s = (p.x - e.ax) * e.ux + (p.y - e.ay) * e.uy, d = Math.abs((p.x - e.ax) * e.nx + (p.y - e.ay) * e.ny); if (d > 2 || s < 0 || s > L) continue; 口.push([s - g.w / 2 - 10, s + g.w / 2 + 10]); if (l.堀 && !l.堀.切岸) for (const q of [-1, 1]) { const z = s + q * (g.w * 1.5 + 4 + 足の所 - 3); 台端.push(z - 0.06, z + 0.06); } }
      for (let c = 0; c + 1 < 切.length; c++) { const s0 = 切[c], s1 = 切[c + 1]; if (次) { const [a, b] = [所(s0), 所(s1)]; if (縁に沿うか(次.形, a[0] - cx, a[1] - cy, b[0] - cx, b[1] - cy)) continue; }
        let 残 = [[s0, s1, false, false]]; for (const [a, b] of 口) 残 = 残.flatMap(([p, q, x, y]) => (b <= p || a >= q ? [[p, q, x, y]] : [...(a > p + 0.5 ? [[p, a, x, true]] : []), ...(b < q - 0.5 ? [[b, q, true, y]] : [])]));
        for (const [p, q, 始口, 終口] of 残) { const 節 = [p, ...台端.filter((s) => s > p + 0.1 && s < q - 0.1).sort((a, b) => a - b), q];
          for (let z = 0; z + 1 < 節.length; z++) 台を張る(K, 端(節[z]), 端(節[z + 1]), 外, 台丈, 段, l.上, 仕.石, 間);
          const A = 端(p), B = 端(q); K.帯(A, B, 外, 台丈, 上の断, 形.平 ? 48 : 18);
          if (控) { const d = 塀d - 塀厚 / 2, [P, Q] = [A, B].map((E) => [E.p[0] + E.m[0] * d, E.p[1] + E.m[1] * d]); 線で遮る(控.遮, P, Q, (x, y) => 台丈(x, y) + l.上 + 塀丈 + (仕.塀.屋 ? 1.6 : 0)); }
          for (const [E, 口か, 逆] of [[A, 始口, -1], [B, 終口, 1]]) if (口か) { const 向 = [e.ux * 逆, e.uy * 逆], 足 = 段(E.p[0] + 外[0] * 足の所, E.p[1] + 外[1] * 足の所); K.口塞ぎ(E, 向, 台丈, [[-13, 足 - 1.5], ...筋.map(([d, f], j) => [d, j ? 足 + (l.上 - 足) * f : 足 - 1.6]), [-13, l.上 - 0.7]], 仕.石 ? 石 : 走り, 仕.石 ? 石材 : 0); 塀を塞ぐ(K, E, 向, 台丈, 塀d, l.上 + 0.1, 仕.塀); } } } }); });
}

/* 門の内と外の、踏み荒らされた土の形。四角（u ± w、a〜b）の角を丸め、縁を少し揺らしたもの */
const 踏み荒らし = (所, u, a, b, w, 種) => Array.from({ length: 28 }, (_, k) => { const θ = k / 28 * 6.28319, c = Math.cos(θ), s = Math.sin(θ), r = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2) * (1 + 0.07 * Math.sin(θ * 3 + 種) + 0.05 * Math.sin(θ * 7 + 種 * 2.3)); return 所(u + c * r * w, (a + b) / 2 + s * r * (b - a) / 2); });
/* 曲輪の、土の出ている所。形ら … [点の並び（盤の所）, 濃さ]。筋ら … 通い道 */
export function 折の土(実) {
  const { 形 } = 実.城, { x: cx, y: cy, 層, t } = 形, n = 層.length, 盤へ = (P) => P.map(([x, y]) => [x + cx, y + cy]), 濃さ = (i) => (i === n - 1 ? 0.92 : (i === 0 ? 0.36 : 0.46) - 0.12 * 形.坂);
  /* 同じ曲輪の中に、高さの違う平らがいくつもある所は、平らを踏み固めた土、あいだの土手を草にして、平らの形が見分けられるようにする（塗りは、濃いほうが勝つ） */
  const 形ら = 層.flatMap((l, i) => { const 台 = 形.平 ? [] : 形.台ら.filter((q) => q.i === i); return 台.length > 1 && i < n - 1 ? [[盤へ(l.形.点), 0.1], ...台.map((q) => [盤へ(ぐるり(q.形, -4, 12).map((p) => [p.x, p.y])), i ? 0.66 : 0.58])] : [[盤へ(l.形.点), 濃さ(i)]]; });
  if (形.出城) { const q = 形.出城, X = cx + q.x, Y = cy + q.y; 形ら.push([[[X - q.hw, Y - q.hh], [X + q.hw, Y - q.hh], [X + q.hw, Y + q.hh], [X - q.hw, Y + q.hh]], 0.7]); }
  for (const l of 層) for (const g of l.門) { const { 半, 所 } = 門の軸(形, l, g), 先 = 門先のv(形, g, l) + (l.i ? 26 : 14); for (const [u, a, b, w] of [[g.off, 半 - 70, 半 + t + g.masu, g.w * 0.62], [g.開, 半 + t * 2 + g.masu - 6, 先, g.w * 0.7]]) 形ら.push([踏み荒らし(所, u, a, b, w, l.i * 7 + Math.round(g.off)), 0.922]); }
  return { 矩ら: [], 形ら, 筋ら: 折の道(形) };
}

/* 水堀の水面。[x0, x1, y0, y1, 高さ, 切り口] の升の並び（はじめの五つは、四角の城の四つの板と同じ入れ物）。升は、堀の帯に掛かるものだけ。
   切り口 … 堀の外の際をまたぐ升を、際の線で切った形（点の並び。またがない升には無い）。遠くの地の網は粗く、際の土が低く抜けるので、升のままだと、角が堀の外へのこぎりの歯のように出る */
const 水の升 = 28;
export function 折の水面(実) {
  const { 形, 水位, 台丈 } = 実.城, 出 = [], 済 = new Set(), 余 = 水の升 * Math.SQRT1_2, 位ら = new Map(); for (const R of 形.輪ら) if (R.水) 位ら.set(R, 形.平 ? 水位 : Math.min(...ぐるり(R.形, R.内 + R.幅 / 2, 60).map((p) => 台丈(p.x + 形.x, p.y + 形.y))) + 形.層[R.層].下 - 3.4);
  for (const [R, h] of 位ら) { const [x0, y0, x1, y1] = R.形.枠, 外 = R.内 + R.幅 + 余, 同 = [...位ら.keys()].filter((Q) => Math.abs(位ら.get(Q) - h) < 0.01), 際 = (x, y) => Math.min(...同.map((Q) => 隔(Q.形, x, y) - Q.内 - Q.幅));      // 際 … 同じ高さの水面の、外の際からの隔たり（堀の内は負）
    for (let j = Math.floor((y0 - 外) / 水の升); j * 水の升 < y1 + 外; j++) for (let i = Math.floor((x0 - 外) / 水の升); i * 水の升 < x1 + 外; i++) { const 印 = j * 4096 + i; if (済.has(印)) continue; const d = 隔(R.形, (i + 0.5) * 水の升, (j + 0.5) * 水の升) - R.内; if (d < -10 - 余 || d > R.幅 + 余 || (R.外枠 && 隔(R.外枠, (i + 0.5) * 水の升, (j + 0.5) * 水の升) > 余)) continue; 済.add(印);
      const 角 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a * 水の升, b * 水の升]), 値 = 角.map(([x, y]) => 際(x, y)); if (値.every((v) => v > 0)) continue;
      const 切 = 値.some((v) => v > 0) ? 角.flatMap((p, k) => { const q = 角[(k + 1) % 4], a = 値[k], b = 値[(k + 1) % 4], t = a / (a - b); return [...(a <= 0 ? [p] : []), ...(a > 0 !== b > 0 ? [[mix(p[0], q[0], t), mix(p[1], q[1], t)]] : [])]; }).map(([x, y]) => [形.x + x, 形.y + y]) : null;
      出.push([形.x + i * 水の升, 形.x + (i + 1) * 水の升, 形.y + j * 水の升, 形.y + (j + 1) * 水の升, h, ...(切 ? [切] : [])]); } }
  return 出;
}

/* 平らな地図（hira.js 城の地を塗る）の折れ線の版。堀の帯、曲輪の土、門の前と通い道 */
export function 折の地を塗る(g, 実, 水の色, 空の色) {
  const { 形 } = 実.城, { x: cx, y: cy } = 形, 引く = (P) => { P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }, 輪 = (R, d) => 引く(ぐるり(R.形, d, 18).map((p) => [p.x + cx, p.y + cy])), { 形ら, 筋ら } = 折の土(実);
  for (const R of 形.輪ら) { if (R.切岸) continue; g.save(); if (R.外枠) { g.beginPath(); 引く(R.外枠.点.map(([x, y]) => [x + cx, y + cy])); g.clip(); } g.fillStyle = R.水 ? 水の色 : 空の色; g.beginPath(); 輪(R, R.内 + R.幅); 輪(R, R.内); g.fill("evenodd"); g.fillStyle = "rgba(170,158,112,0.95)"; for (const B of R.橋) { const q = (u, v) => { const e = 軸から(B.a, u, v); return [e.x + cx, e.y + cy]; }; g.beginPath(); 引く([q(B.u0, B.v0 - 6), q(B.u1, B.v0 - 6), q(B.u1, B.v1 + 6), q(B.u0, B.v1 + 6)]); g.fill(); } g.restore(); }
  for (const [P, v] of 形ら) { g.fillStyle = `rgba(196,176,132,${(v * 0.86).toFixed(3)})`; g.beginPath(); 引く(P); g.fill(); }
  return 筋ら;
}
/* 曲輪の土を、地の色の下絵（chikei_jitsu.js の青）へ重ねる */
export const 折の土を塗る = (g, k, 形ら) => { for (const [P, v] of 形ら) { g.fillStyle = `rgb(0,0,${Math.round(255 * clamp(v, 0, 1))})`; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.closePath(); g.fill(); } };
