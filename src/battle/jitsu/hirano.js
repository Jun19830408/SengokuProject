/* 平野の肉付け。街道ごとの戦場（michiba.js）のうち、平らな所に、起伏と物を足す。

   遊ぶ人の申し出：「キャンペーンの合戦ですが、何の凹凸もない戦場になってしまっています。オブジェクトも何もありません。
   合戦モード同様、地形の修正をしてください。」
   戦場の元（標高・今の森・川筋・街道・おおよその村）は、山あいでは十分だが、平野では標高がほとんど平らで、今の森も無いため、
   草の野に街道と川の線だけが残っていた。平野の土地のならいに寄せて、次を足す。

     微高地 … 川ぞいと村の下の、まわりより二、三m高い所（自然堤防）。縁は二十〜四十歩の短い斜面
     田と畑 … 低い所は田、高い所は畑・草の野・小さな林
     村     … 田の中や川ぞいの小さな村（家を散らし、北と西に屋敷林）と、村から街道へ出る小道
     木     … 街道ぎわの松、川岸の柳、畦の木、庭の木、野の小さな林
     川     … 折れ線の角をなめらかにし、細かく曲がらせる（川筋そのものは動かさない）

   どれも、その土地の記録や測った図によるものではなく、所も形も仮のもの。標高の上下（山と谷）と、川筋・街道・今の森は元のまま。
   種は戦場の名から作り、盤の広さ（兵の数）が違っても、同じ所に同じ村や林が立つ。山あい（傾きのある所）には何も足さない。

     平野を読む … 元のひろがりぜんぶ（九キロ×六キロ、三十歩おき）で、平らさ・川と街道からの隔たりを量り、川を直し、村と小道を決める
     起伏を付ける … 盤の内の標高（八歩おき）に、微高地を足す
     草木を置く … 森・柴・田・畑の印に、平野の分を足し、一本立ちの木を並べる */
import { clamp, mix, sm } from "./gl.js";
import { 乱 } from "./sozai.js";
import { 揺らぎ } from "./buhin.js";
import { 川を整える, 合流を細める } from "./shirogata.js";

const 種を = (名) => { let h = 2166136261; for (const c of String(名 || "")) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/* 升の並びを、行と列の移る平均で均す（半幅 r 升を n 度） */
function ならす(V, w, h, r, n = 2) { let a = Float32Array.from(V); const b = new Float32Array(V.length), k = 1 / (2 * r + 1);
  for (let q = 0; q < n; q++) {
    for (let j = 0; j < h; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * w + clamp(i, 0, w - 1)]; for (let i = 0; i < w; i++) { b[j * w + i] = s * k; s += a[j * w + Math.min(w - 1, i + r + 1)] - a[j * w + Math.max(0, i - r)]; } }
    for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[clamp(j, 0, h - 1) * w + i]; for (let j = 0; j < h; j++) { a[j * w + i] = s * k; s += b[Math.min(h - 1, j + r + 1) * w + i] - b[Math.max(0, j - r) * w + i]; } }
  } return a; }
/* 升の並びを、間を補って読む（L … { V, w, h, s }。左上は〇） */
const 読む = (L, x, y) => { const { V, w, h, s } = L, a = clamp(x / s, 0, w - 1.001), b = clamp(y / s, 0, h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * w + i; return (V[o] * (1 - u) + V[o + 1] * u) * (1 - v) + (V[o + w] * (1 - u) + V[o + w + 1] * u) * v; };
/* 折れ線の並びからの隔たり（縁から。限 歩まで）を、升の並びにする */
function 線の隔たり(ら, w, h, s, 限) { const V = new Float32Array(w * h).fill(限); for (const { 節, 半 } of ら) for (let n = 0; n + 1 < 節.length; n++) { const [ax, ay] = 節[n], [bx, by] = 節[n + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, R = 限 + 半;
  for (let j = Math.max(0, Math.ceil((Math.min(ay, by) - R) / s)); j <= Math.min(h - 1, (Math.max(ay, by) + R) / s); j++) for (let i = Math.max(0, Math.ceil((Math.min(ax, bx) - R) / s)); i <= Math.min(w - 1, (Math.max(ax, bx) + R) / s); i++) { const x = i * s, y = j * s, t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - 半, o = j * w + i; if (d < V[o]) V[o] = d; } }
  return { V, w, h, s }; }

/* 折れ線を、およそ 間 歩おきの点に取り直す。三つめの値（水の位）も一緒に運ぶ */
function 刻み直す(P, 間) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const 全 = L[L.length - 1], n = Math.max(2, Math.round(全 / 間)), 出 = []; let i = 1; for (let k = 0; k <= n; k++) { const q = 全 * k / n; while (i < P.length - 1 && L[i] < q) i++; const t = clamp((q - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1); 出.push(P[i].map((v, m) => mix(P[i - 1][m], v, t))); } return 出; }
/* 点の並びを、前後 r 点の重み（山形）で均す。端は動かさない */
const 点をならす = (P, r) => P.map((p, i) => { let a = 0, b = 0, c = 0; const R = Math.min(r, i, P.length - 1 - i); for (let k = -R; k <= R; k++) { const q = P[i + k], w = R + 1 - Math.abs(k); a += q[0] * w; b += q[1] * w; c += w; } return [a / c, b / c, ...p.slice(2)]; });
export const 近い点 = (P, x, y) => { let 良 = null; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (!良 || d < 良.d) 良 = { d, x: ax + dx * t, y: ay + dy * t }; } return 良; };

/* 街道を川から離す。谷あいでは、街道と川の元（別々の地図から取った線）がほぼ同じ所を通り、道が川の上を縫って見える。川のそばを続けて走る所では、入った側の岸へ寄せ、
   渡るのは、向こう岸へ抜けるときの一度だけにする。動かすなか … その所を動かしてはならないか（城の際） */
const 川の見幅 = (r) => (r.幅 < 10 ? Math.max(8, r.幅 * 1.6) : r.幅);
function 川から離す(道, 川ら, 動かすなか) {
  let P = 刻み直す(道.点, 30), 動いた = false; const n = P.length; if (n < 5) return 道.点;
  for (const 幅寄 of [45, 12]) {
    for (const r of 川ら) { const Q = r.点, 余 = 川の見幅(r) / 2 + 道.幅 / 2 + 7 + Math.min(r.河原 || 0, 24) / 2; if (Q.length < 2) continue;
      const 測る = ([x, y]) => { let 良 = null; for (let i = 0; i + 1 < Q.length; i++) { const [ax, ay] = Q[i], dx = Q[i + 1][0] - ax, dy = Q[i + 1][1] - ay, L = dx * dx + dy * dy || 1, t0 = ((x - ax) * dx + (y - ay) * dy) / L, t = clamp(t0, 0, 1), ex = x - ax - dx * t, ey = y - ay - dy * t, d = Math.hypot(ex, ey); if (!良 || d < 良.d) { const l = Math.sqrt(L); 良 = { d, σ: (dx * ey - dy * ex) >= 0 ? d : -d, fx: ax + dx * t, fy: ay + dy * t, nx: -dy / l, ny: dx / l, 先: (i === 0 && t0 < 0) || (i === Q.length - 2 && t0 > 1) }; } } return 良; };
      const M = P.map(測る), 近 = (i) => M[i].d < 余 + 幅寄 && !M[i].先; for (let a = 0; a < n; a++) { if (!近(a)) continue; let b = a; while (b + 1 < n && 近(b + 1)) b++;
        if (M.slice(a, b + 1).some((m) => m.d < 余 - 1)) { const 入 = Math.sign(M[a].σ) || 1, 出 = Math.sign(M[b].σ) || 1; let 渡 = b + 1;      // 渡 … この番から先は、出る側の岸
          if (入 !== 出) { let 費 = 0; for (let i = a; i <= b; i++) 費 += Math.max(0, 余 - 出 * M[i].σ); let 良 = 費; 渡 = a; for (let i = a; i <= b; i++) { 費 += Math.max(0, 余 - 入 * M[i].σ) - Math.max(0, 余 - 出 * M[i].σ); if (費 < 良) { 良 = 費; 渡 = i + 1; } } }
          for (let i = a; i <= b; i++) { const s = i < 渡 ? 入 : 出, m = M[i]; if (s * m.σ >= 余) continue; const x = m.fx + m.nx * s * 余, y = m.fy + m.ny * s * 余; if (動かすなか(P[i][0], P[i][1]) || 動かすなか(x, y)) continue; P[i] = [x, y, ...P[i].slice(2)]; 動いた = true; } }
        a = b; } }
    P = 点をならす(P, 幅寄 > 20 ? 2 : 1); }
  return 動いた ? P : 道.点; }

const 控え = new WeakMap();      // 元 → 読んだ平野
/* 城 … 城攻めの盤だけ（{ x, y, 域r, 隔て(x, y) … 堀の外の際からの隔たり }）。城山の円の内に村を置かず、小道を堀に近づけない */
export function 平野を読む(元, 層, 城 = null) {
  const 済 = 控え.get(元); if (済) return 済; const 鍵 = 元; if (!城) 元 = { ...元, 川: 川を整える(元.川, 元.FW, 元.FH, 層.水) };
  const { V: 板V, w, h, s, 刻 } = 層.板, N = w * h, { FW, FH } = 元, 種 = 種を(元.名), R = 乱(種 % 99991 + 7), 素 = Float32Array.from(板V, (v) => v * 刻), 均 = ならす(素, w, h, 1, 2), 傾 = new Float32Array(N), ox = 種 % 7919, oy = (種 >>> 9) % 6101;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; 傾[o] = Math.hypot(均[i < w - 1 ? o + 1 : o] - 均[i ? o - 1 : o], 均[j < h - 1 ? o + w : o] - 均[j ? o - w : o]) / (2 * s); }
  /* 海と湖の上は、平らな所に数えない（起伏も草木も付けない）。岸から六十歩ほども、しだいに弱める */
  const 林を = (x, y) => 読む(層.林, x, y), 水を = (x, y) => (層.水 ? 読む(層.水, x, y) : 0), 傾均 = ならす(傾, w, h, 2, 1), 水均 = 層.水 ? ならす(Float32Array.from({ length: N }, (_, o) => 水を((o % w) * s, ((o / w) | 0) * s)), w, h, 2, 1) : null, 平 = { V: Float32Array.from(傾均, (v, o) => (1 - sm(0.028, 0.075, v)) * (水均 ? 1 - sm(0.02, 0.45, 水均[o]) : 1)), w, h, s };
  /* まわりの平らな所の高さ（広く均したもの）。平らな所のわずかな高低を、これとの差で強める */
  const 広 = (() => { const a = ならす(平.V.map((p, o) => p * 均[o]), w, h, 16, 2), b = ならす(平.V, w, h, 16, 2); return { V: a.map((v, o) => (b[o] > 0.02 ? v / b[o] : 均[o])), w, h, s }; })();

  /* ---- 川。角をなめらかにし、幅に応じて細かく曲がらせる（平らな所だけ。広い川は実際の川筋のまま）。広い川から先に直し、枝の川の口は、直した本の川へ付け直す ---- */
  const n1 = 揺らぎ(種 % 997 + 11), 順 = 元.川.map((r, i) => i).sort((a, b) => 元.川[b].幅 - 元.川[a].幅); let 川 = 元.川.slice(); const 済川 = [];
  for (const k of 順) { const r = 元.川[k]; if (r.点.length < 2) continue; const P = 刻み直す(r.点, 40), Q = 点をならす(点をならす(P, 3), 2), 波 = clamp(r.幅 * 11, 230, 620), 振 = r.幅 >= 60 ? 0 : 波 * 0.21, 出 = Q.map((p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = 読む(平, p[0], p[1]), 端 = Math.min(1, Math.min(i, Q.length - 1 - i) / 5), 揺 = (n1((p[0] + ox) / 波, (p[1] + oy) / 波) + 0.45 * n1((p[0] + ox) / 波 * 2.3 + 17, (p[1] + oy) / 波 * 2.3)) * 振 * f * 端; return [mix(P[i][0], p[0], f) - (b[1] - a[1]) / l * 揺, mix(P[i][1], p[1], f) + (b[0] - a[0]) / l * 揺, p[2]]; });
    /* 枝の口（元の点が、ほかの川の元の点のすぐそばで尽きる所） */
    for (const [端, 向] of [[0, 1], [出.length - 1, -1]]) { const 元点 = r.点[端 ? r.点.length - 1 : 0]; let 良 = null; for (const q of 済川) { const a = 近い点(q.元, 元点[0], 元点[1]); if (a && a.d < 70) { const b = 近い点(q.節, 出[端][0], 出[端][1]); if (b && (!良 || b.d < 良.d)) 良 = b; } }
      if (良) { const dx = 良.x - 出[端][0], dy = 良.y - 出[端][1]; for (let m = 0; m < 7; m++) { const i = 端 + 向 * m; if (i < 0 || i >= 出.length) break; const t = 1 - sm(0, 7, m); 出[i][0] += dx * t; 出[i][1] += dy * t; } } }
    済川.push({ 元: r.点, 節: 出 }); 川[k] = { ...r, 点: 出 }; }
  川 = 合流を細める(川, 元.川, FW, FH, 層.水);
  /* ---- 街道。平らな所では、幅の広いゆるい曲がりをつける（端と、まん中の通る所はほとんど動かさない） ---- */
  const 街道 = 元.道.map((r) => { const P = 刻み直す(r.点, 60), 出 = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, 揺 = (n1((p[0] + ox) / 640 + 41, (p[1] + oy) / 640) + 0.4 * n1((p[0] + ox) / 250 + 7, (p[1] + oy) / 250)) * 74 * 読む(平, p[0], p[1]) * Math.min(1, Math.min(i, P.length - 1 - i) / 5); return [p[0] - (b[1] - a[1]) / l * 揺, p[1] + (b[0] - a[0]) / l * 揺, ...p.slice(2)]; }); return { ...r, 点: 点をならす(出, 2) }; });
  { const 広い順 = 川.filter((r) => r && r.点.length > 1).sort((a, b) => b.幅 - a.幅), 動かすなか = (x, y) => (城 && 城.隔て(x, y) < 90) || 水を(x, y) > 0.3; 街道.forEach((r, i) => { 街道[i] = { ...r, 点: 川から離す(r, 広い順, 動かすなか) }; }); }
  /* 道の口。もとは、ほかの道の途中で合わさっていた端を、曲がりをつけたあとの道の上へ寄せ直す（寄せ直さないと、十歩から数十歩ほど離れて、道が切れて見える） */
  街道.forEach((r, n) => { const P = r.点, 素 = 元.道[n].点; if (P.length < 2) return; for (const [端, 向] of [[0, 1], [P.length - 1, -1]]) { const 元点 = 素[端 ? 素.length - 1 : 0]; let 良 = null; 街道.forEach((q, m) => { if (m === n) return; const a = 近い点(元.道[m].点, 元点[0], 元点[1]); if (!a || a.d > 45) return; const b = 近い点(q.点, P[端][0], P[端][1]); if (b && (!良 || b.d < 良.d)) 良 = b; }); if (!良 || 良.d < 1 || 良.d > 140) continue; const dx = 良.x - P[端][0], dy = 良.y - P[端][1], 数 = Math.min(6, P.length - 1); for (let k = 0; k < 数; k++) { const i = 端 + 向 * k, t = 1 - sm(0, 数, k); P[i] = [P[i][0] + dx * t, P[i][1] + dy * t, ...P[i].slice(2)]; } } });
  元 = { ...元, 道: 街道 };
  const 川隔 = 線の隔たり(川.map((r) => ({ 節: r.点, 半: r.幅 / 2 })), w, h, s, 420), 道隔 = 線の隔たり(元.道.map((r) => ({ 節: r.点, 半: r.幅 / 2 })), w, h, s, 700);

  /* ---- 村。千百歩四方の升ごとに一つまで。平らで、水と今の森を避け、川ぞい・街道のそば・まわりより少し高い所を選ぶ。両軍のぶつかる盤のまん中（四百三十歩の内）と、街道のすぐそばは空ける ---- */
  const 村 = 元.村.map((v) => ({ ...v })), 升 = 1100, 林均 = { V: ならす(Float32Array.from({ length: N }, (_, o) => 林を((o % w) * s, ((o / w) | 0) * s)), w, h, 2, 1), w, h, s }, 林いっぱい = 層.林.V.reduce((m, v) => Math.max(m, v), 0) || 1;
  const 良さ = (x, y, r) => { if ((城 ? Math.hypot(x - 城.x, y - 城.y) < 城.域r + r + 90 : Math.hypot(x - FW / 2, y - FH / 2) < 430) || 読む(道隔, x, y) < r + 46 || 読む(川隔, x, y) < r * 0.8 + 16) return -1; let p = 0, f = 0; for (let k = 0; k < 9; k++) { const a = k / 8 * 6.2832, q = k < 8 ? r * 1.05 : 0, X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q, e = 読む(平, X, Y); if (水を(X, Y) > 0.02 || e < 0.35) return -1; p += e; f += 読む(林均, X, Y) / 林いっぱい; } if (p < 6.6 || f > 2.6) return -1; for (const v of 村) if (Math.hypot(v.x - x, v.y - y) < 600 + v.r) return -1;
    return p / 9 - f / 9 + 0.45 * (1 - sm(120, 420, 読む(川隔, x, y))) + 0.35 * (1 - sm(160, 650, 読む(道隔, x, y))) + 0.5 * clamp((読む({ V: 均, w, h, s }, x, y) - 読む(広, x, y)) / 2, -1, 1); };
  for (let j = 0; j * 升 < FH; j++) for (let i = 0; i * 升 < FW; i++) { let 良 = null; for (let k = 0; k < 16; k++) { const x = (i + 0.06 + R() * 0.88) * 升, y = (j + 0.06 + R() * 0.88) * 升, r = 82 + R() * 40; if (x < 140 || y < 140 || x > FW - 140 || y > FH - 140) continue; const v = 良さ(x, y, r) + R() * 0.25; if (v > 0.25 && (!良 || v > 良.v)) 良 = { v, x, y, r }; } if (良) 村.push({ 名: `村${村.length + 1}`, x: Math.round(良.x), y: Math.round(良.y), r: Math.round(良.r), 平: 1 }); }
  const 村隔 = (() => { const V = new Float32Array(N).fill(900); for (const v of 村) for (let j = Math.max(0, Math.ceil((v.y - 900 - v.r) / s)); j <= Math.min(h - 1, (v.y + 900 + v.r) / s); j++) for (let i = Math.max(0, Math.ceil((v.x - 900 - v.r) / s)); i <= Math.min(w - 1, (v.x + 900 + v.r) / s); i++) { const d = Math.hypot(i * s - v.x, j * s - v.y) - v.r, o = j * w + i; if (d < V[o]) V[o] = d; } return { V, w, h, s }; })();

  /* ---- 小道。街道から、傾き・森・川を避けて広がる道のりの木を作り、村からそれを街道までたどる（途中で、先に引いた小道に合わされば、そこで終わる） ---- */
  const 野道 = 小道を引く({ 元, 層, 村, 川, 平, 高: { V: 均, w, h, s }, 林均, 林いっぱい, 水を, n1, ox, oy, 城 });
  const 出 = { 種, ox, oy, 層: { 平, 広, 川隔, 道隔, 村隔 }, 川, 村, 野道, 街道: 元.道 }; 控え.set(鍵, 出); return 出;
}

function 小道を引く({ 元, 層, 村, 川, 平, 高, 林均, 林いっぱい, 水を, n1, ox, oy, 城 }) {
  /* 升は、元のひろがりの四方に四百歩の余りを取る（余りが無いと、縁のすぐ外の村から引いた小道が、縁の升に沿って真横に走る）。城の盤は、街道・川・村の元が盤の外の二千四百歩先までひろがるので、
     升もそこまで取る（四百歩で切ると、外の遠い村からの小道が、升の縁まで真っすぐ来て、縁に沿って直角に曲がっていた）。盤の外の高さ・林・水は、粗い層（近）から読む */
  const { FW, FH } = 元, g = 50, 余 = 元.外線 ? 2600 : 400, w = Math.floor((FW + 2 * 余) / g) + 1, h = Math.floor((FH + 2 * 余) / g) + 1, N = w * h, 重 = new Float32Array(N), 丈 = new Float32Array(N), ずらす = (P) => P.map((p) => [p[0] + 余, p[1] + 余]), 太 = 線の隔たり(川.filter((r) => r.幅 >= 40 || r.河原).map((r) => ({ 節: ずらす(r.点), 半: r.幅 / 2 + 6 })), w, h, g, 60), 細 = 線の隔たり(川.filter((r) => r.幅 < 40 && !r.河原).map((r) => ({ 節: ずらす(r.点), 半: r.幅 / 2 })), w, h, g, 60);
  const 外か = (x, y) => !!元.外線 && (x < 0 || y < 0 || x > FW || y > FH), 外を = (L, x, y) => 読む(L, x + L.余, y + L.余), 水も = (x, y) => (外か(x, y) ? (層.水近 ? 外を(層.水近, x, y) : 0) : 水を(x, y)), 外林 = 元.外線 ? 層.林近.V.reduce((m, v) => Math.max(m, v), 0) || 1 : 1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i * g - 余, y = j * g - 余; 丈[j * w + i] = 外か(x, y) ? 外を(層.近, x, y) * 層.近.刻 : 読む(高, x, y); }
  const 平らさ = (i, j, x, y) => { if (!外か(x, y)) return 読む(平, x, y); const o = j * w + i; return 1 - sm(0.028, 0.075, Math.hypot(丈[i < w - 1 ? o + 1 : o] - 丈[i ? o - 1 : o], 丈[j < h - 1 ? o + w : o] - 丈[j ? o - w : o]) / (2 * g)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i, x = i * g - 余, y = j * g - 余; 重[o] = 太.V[o] < 26 || 水も(x, y) > 0.02 || (城 && 城.隔て(x, y) < 70) ? 1e6 : 1 + (1 - 平らさ(i, j, x, y)) * 2.2 + (外か(x, y) ? 外を(層.林近, x, y) / 外林 : 読む(林均, x, y) / 林いっぱい) * 1.6 + (細.V[o] < 30 ? 1.4 : 0) + (n1((x + ox) / 330, (y + oy) / 330) + 0.5) * 1.5; }
  /* 街道の升から広げる（重さの小さい順に取り出す山）。登り下りは傾きに応じて重くする（山では、尾根をまっすぐ越えずに、谷や斜面の横手を縫う）。小道を一本引くたびに、その升も〇にして広げ直す */
  const 距 = new Float64Array(N).fill(1e9), 親 = new Int32Array(N).fill(-1); let 山 = new Float64Array(N), 山升 = new Int32Array(N), 山数 = 0;
  const 入れる = (o, v) => { if (山数 === 山.length) { const a = new Float64Array(山数 * 2), b = new Int32Array(山数 * 2); a.set(山); b.set(山升); 山 = a; 山升 = b; } let i = 山数++; while (i) { const p = (i - 1) >> 1; if (山[p] <= v) break; 山[i] = 山[p]; 山升[i] = 山升[p]; i = p; } 山[i] = v; 山升[i] = o; },
    頂を捨てる = () => { const v = 山[--山数], o = 山升[山数]; let i = 0; for (;;) { const l = i * 2 + 1; let m = i, 小 = v; if (l < 山数 && 山[l] < 小) { m = l; 小 = 山[l]; } if (l + 1 < 山数 && 山[l + 1] < 小) m = l + 1; if (m === i) break; 山[i] = 山[m]; 山升[i] = 山升[m]; i = m; } 山[i] = v; 山升[i] = o; };
  for (const r of 元.道) for (const [x, y] of 刻み直す(r.点, 25)) { const i = Math.round((x + 余) / g), j = Math.round((y + 余) / g); if (i < 0 || j < 0 || i >= w || j >= h) continue; const o = j * w + i; if (距[o]) { 距[o] = 0; 入れる(o, 0); } }
  const 広げる = () => { while (山数) { const v = 山[0], o = 山升[0]; 頂を捨てる(); if (v > 距[o] || v > 1e5) continue; const i = o % w, j = (o / w) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if ((!a && !b) || x < 0 || y < 0 || x >= w || y >= h) continue; const q = y * w + x, 足 = a && b ? 1.4142 : 1, 坂 = Math.abs(丈[q] - 丈[o]) / (g * 足), c = v + (重[o] + 重[q]) / 2 * 足 * (1 + 6 * 坂 + 60 * 坂 * 坂); if (c < 距[q]) { 距[q] = c; 親[q] = o; 入れる(q, c); } } } }; 広げる();
  /* 小道のゆるい曲がり（野では大きく、斜面では小さく）。広い川・海・城の堀へは寄せない */
  const うねる = (P) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, 揺 = (n1((p[0] + ox) / 430 + 11, (p[1] + oy) / 430 + 3) + 0.45 * n1((p[0] + ox) / 170 + 5, (p[1] + oy) / 170 + 29)) * 110 * mix(0.55, 1, 読む(平, p[0], p[1])) * Math.min(1, Math.min(i, P.length - 1 - i) / 4), x = p[0] - (b[1] - a[1]) / l * 揺, y = p[1] + (b[0] - a[0]) / l * 揺; return 読む(太, x + 余, y + 余) < 40 || 水も(x, y) > 0.02 || (城 && 城.隔て(x, y) < 90) ? p : [x, y]; });
  /* 街道か、先に引いた小道に、いちばん近い村から順につなぐ（二本の小道が、すぐ隣を並んで走らないように） */
  const 道ら = [], 残 = 村.filter((v) => !v.道).map((v) => ({ v, o: clamp(Math.round((v.y + 余) / g), 0, h - 1) * w + clamp(Math.round((v.x + 余) / g), 0, w - 1) })); let 番 = 0;
  const つなぐ = () => { while (残.length) { let 次 = 0; for (let i = 1; i < 残.length; i++) if (距[残[i].o] < 距[残[次].o]) 次 = i; if (距[残[次].o] > 12000) return; const [{ v, o: 始 }] = 残.splice(次, 1);
    const P = [[v.x, v.y]], 升 = []; for (let o = 始; o >= 0; o = 親[o]) { 升.push(o); if (o !== 始) P.push([(o % w) * g - 余, ((o / w) | 0) * g - 余]); }
    const 縁へ = 距[升[升.length - 1]] > 0; for (const o of 升) if (距[o] > 0) { 距[o] = 0; 親[o] = -1; 入れる(o, 0); } 広げる();
    /* 口は、街道か、先に引いた小道の線の上に合わせる */
    const 末 = P[P.length - 1]; let 良 = null; for (const r of [...元.道.map((d) => d.点), ...道ら.map((d) => d.点)]) { const a = 近い点(r, 末[0], 末[1]); if (a && (!良 || a.d < 良.d)) 良 = { d: a.d, x: a.x, y: a.y, 端: [r[0], r[r.length - 1]].find((e) => Math.hypot(e[0] - a.x, e[1] - a.y) < 45) }; }
    if (良 && 良.d < 240) P.push(良.端 ? [良.端[0], 良.端[1]] : [良.x, 良.y]);      // 道の端のすぐそばに合わさるなら、端そのものへつなぐ（端だけが短く余らないように）
    if (P.length < 3) continue; 道ら.push({ 名: `小道${++番}`, 幅: 5, 点: 点をならす(うねる(点をならす(点をならす(刻み直す(P, 40), 3), 2)), 1), ...(縁へ && !(良 && 良.d < 240) ? { 縁: 1 } : {}) }); } }; つなぐ();      // 縁 … 終いが、ほかの道でなく、元のひろがりの縁（jitsu.js 先へ延ばす）
  /* 広い川の向こうなど、街道からは行けない村。盤の外から入ってくる道が一本あるものとして縁から引き、あとは村から村へつなぐ（縁の重さ 四十 … 千歩ほどの道のりの分だけ、縁より村を選ぶ）。
     縁へも出られない村は、河原のある川（歩いて渡れる）を渡る道を引く。それでも残る村どうしは、村のあいだだけをつなぐ */
  if (残.length) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; if ((!i || !j || i === w - 1 || j === h - 1) && 重[o] < 1e5 && 距[o] > 12000) { 距[o] = 40; 親[o] = -1; 入れる(o, 40); } } 広げる(); つなぐ(); }
  if (残.length) { const 渡れる = 線の隔たり(川.filter((r) => r.河原).map((r) => ({ 節: ずらす(r.点), 半: r.幅 / 2 + 6 })), w, h, g, 60); for (let o = 0; o < N; o++) { if (重[o] > 1e5 && 渡れる.V[o] < 26 && !(水も((o % w) * g - 余, ((o / w) | 0) * g - 余) > 0.02) && !(城 && 城.隔て((o % w) * g - 余, ((o / w) | 0) * g - 余) < 70)) 重[o] = 12; if (距[o] < 1e5) 入れる(o, 距[o]); } 広げる(); つなぐ(); }
  while (残.length) { const { o } = 残.shift(); 距[o] = 0; 親[o] = -1; 入れる(o, 0); 広げる(); つなぐ(); }
  /* 街道の終わり（行き先の城の所。野の戦では城を描かない）が野の中でぷつりと切れないように、いちばん近い村か道まで、小道でつなぐ */
  const 升へ = (x, y) => clamp(Math.round((y + 余) / g), 0, h - 1) * w + clamp(Math.round((x + 余) / g), 0, w - 1);
  if (!城) for (const r of 元.道) for (const [ex, ey] of [r.点[0], r.点[r.点.length - 1]]) { if (ex < 60 || ey < 60 || ex > FW - 60 || ey > FH - 60 || 村.some((v) => Math.hypot(v.x - ex, v.y - ey) < v.r + 40)) continue; const ほか = [...元.道.filter((q) => q !== r), ...道ら].map((q) => q.点); if (ほか.some((P) => 近い点(P, ex, ey).d < 25)) continue;
    /* 来た街道のすぐ脇は通らない（並んで走るため）。その分の重さは、済んだら戻す */
    const 控 = new Map(); for (const [x, y] of 刻み直す(r.点, 25)) { if (Math.hypot(x - ex, y - ey) < 130) continue; const o = 升へ(x, y); for (const q of [o, o - 1, o + 1, o - w, o + w]) if (q >= 0 && q < N && !控.has(q)) { 控.set(q, 重[q]); 重[q] += 14; } }
    let 良 = null; const 始 = 升へ(ex, ey), 見る = (x, y, 足) => { const o = 升へ(x, y), v = 距[o] + 足; if (v < 1e5 && (!良 || v < 良.v)) 良 = { v, o, x, y }; }, 探す = () => { 距.fill(1e9); 親.fill(-1); 山数 = 0; 距[始] = 0; 入れる(始, 0); 広げる(); for (const v of 村) 見る(v.x, v.y, 0); for (const P of ほか) for (const [x, y] of 刻み直す(P, 50)) if (近い点(r.点, x, y).d > 100) 見る(x, y, 6); }; 探す();
    /* 広い川の岸で終わっている街道は、升がふさがっていてどこへも出られない。川を歩いて渡るつもりで、もう一度探す */
    if (!良) { for (let o = 0; o < N; o++) if (太.V[o] < 26 && 重[o] > 1e5 && !(水を((o % w) * g - 余, ((o / w) | 0) * g - 余) > 0.02)) { if (!控.has(o)) 控.set(o, 重[o]); 重[o] = 4; } 探す(); }
    for (const [q, v] of 控) 重[q] = v; if (!良 || 良.v > 1500) continue;
    const P = [[良.x, 良.y]]; for (let o = 親[良.o]; o >= 0; o = 親[o]) P.push([(o % w) * g - 余, ((o / w) | 0) * g - 余]); P[P.length - 1] = [ex, ey]; if (P.length < 3) continue; 道ら.push({ 名: `小道${++番}`, 幅: 5, 点: 点をならす(うねる(点をならす(点をならす(刻み直す(P, 40), 3), 2)), 1) }); }
  return 道ら; }

/* ---- 平野の目。元のひろがりの所（x・y）から、微高地の度と、草木・田畑の度を引く。盤の内（八歩おき）と外（四十歩おき）が同じものを使う ---- */
const 外なら = (L, x, y, 既定) => (x < 0 || y < 0 || x > (L.w - 1) * L.s || y > (L.h - 1) * L.s ? 既定 : 読む(L, x, y));
function 平野の目(野) {
  const { 種, ox, oy, 層: { 川隔, 道隔, 村隔 } } = 野, a = 揺らぎ(種 % 991 + 21), b = 揺らぎ(種 % 983 + 22), c = 揺らぎ(種 % 977 + 23), e = 揺らぎ(種 % 971 + 31), f = 揺らぎ(種 % 967 + 32), k = 揺らぎ(種 % 953 + 33);
  /* 微高地の地の値。大中小の揺らぎに、川ぞい・村・街道の分を足す */
  const 地 = (x, y) => { const X = x + ox, Y = y + oy; return a(X / 560, Y / 560) + b(X / 240, Y / 240) * 0.6 + c(X / 95, Y / 95) * 0.15 + 0.24 * (1 - sm(40, 170, 外なら(川隔, x, y, 420))) + 0.36 * (1 - sm(-10, 85, 外なら(村隔, x, y, 900))) + 0.08 * (1 - sm(20, 110, 外なら(道隔, x, y, 700))) - 0.02; };
  /* 微高地の縁。所によって、短い崖のような斜面にも、緩い坂にもなる（急 … 縁の幅） */
  const 急 = (x, y) => 0.13 + 0.20 * sm(-0.05, 0.26, k((x + ox) / 270 + 31, (y + oy) / 270)), 段を = (x, y, U, 境, w = 急(x, y)) => sm(境 - w / 2, 境 + w / 2, U), 高み = (x, y, U) => 段を(x, y, U, 0.09);
  /* 高さ（m）。縁で二、三m上がり、そこから中ほどへ向けて、ゆるい丘のように盛り上がる。低い所は、田のための平らな地のまま */
  const 起 = (x, y, U) => { const X = x + ox, Y = y + oy, h = 高み(x, y, U), 丘 = Math.max(0, a(X / 560, Y / 560) + b(X / 240, Y / 240) * 0.62 + 0.02); return h * (0.45 + 0.55 * sm(20, 200, 外なら(川隔, x, y, 420))) * (3.6 + 段を(x, y, U, 0.36) * 4.6 + a(X / 870 + 5, Y / 870) * 1.6 + 27 * 丘 + b(X / 175 + 21, Y / 175) * 7.5 + c(X / 74 + 9, Y / 74) * 1.0); };
  /* 田・畑・林・藪の度。p … 平らさ、h … 微高地の度、芯d … 盤のまん中からの隔たり */
  const 草 = (x, y, p, h, 芯d) => { const X = x + ox, Y = y + oy, 村d = 外なら(村隔, x, y, 900), 川d = 外なら(川隔, x, y, 420), 道d = 外なら(道隔, x, y, 700), f1 = f(X / 205, Y / 205), 縁 = 4 * h * (1 - h);
    const 田 = p * (1 - sm(0.12, 0.42, h)) * sm(-0.2, -0.02, e(X / 620, Y / 620) + f1 * 0.4 + 0.1) * sm(6, 22, 村d), 畑 = p * sm(0.6, 0.92, h) * sm(-0.02, 0.08, f(X / 170 + 13, Y / 170) + 0.40 * (1 - sm(40, 330, 村d)) - 0.15) * sm(-6, 12, 村d);
    /* 野の林：微高地と川ぞいに小さく。街道ぎわと、盤のまん中は空ける */
    const 木地 = k(X / 330 + 2, Y / 330) * 0.62 + f(X / 128 + 7, Y / 128) * 0.80 + k(X / 52, Y / 52 + 5) * 0.34 + 0.12 * h + 0.14 * (1 - sm(14, 110, 川d)) + 0.10 * 縁 - 田 * 0.30 - 畑 * 0.42, 林 = p * sm(0.335, 0.405, 木地) * sm(34, 84, 道d) * sm(150, 330, 芯d) * sm(8, 26, 村d) * sm(4, 26, 川d);
    const 藪 = p * 0.62 * sm(0.0, 0.32, e(X / 215 + 9, Y / 215) * 0.85 + f(X / 66 + 4, Y / 66) * 0.5 + 0.10 + 0.22 * 縁) * (1 - 田) * (1 - 畑) + p * 0.55 * (1 - sm(4, 26, 川d)) * sm(-0.1, 0.25, k(X / 90 + 1, Y / 90));
    return [田, 畑, 林, 藪]; };
  return { 地, 高み, 起, 草, e, f, k }; }

/* ---- 盤の内の起伏。平野の印を、盤の升（八歩おき）で控える：平 … 平らさ、高 … 微高地の度 ---- */
export function 起伏を付ける(内, gw, gh, s, 野, x0, y0) {
  const { 層: { 平, 広 } } = 野, 目 = 平野の目(野), 平図 = new Uint8Array(gw * gh), 高図 = new Uint8Array(gw * gh);
  /* 揺らぎは十六歩おきに量り、あいだは補う（八歩ごとに量ると、時間が四倍かかる） */
  const 倍 = 2, cw = Math.ceil((gw - 1) / 倍) + 2, ch = Math.ceil((gh - 1) / 倍) + 2, 起粗 = new Float32Array(cw * ch), 高粗 = new Float32Array(cw * ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const x = i * 倍 * s + x0, y = j * 倍 * s + y0; if (読む(平, x, y) <= 0.004) continue; const U = 目.地(x, y), o = j * cw + i; 起粗[o] = 目.起(x, y, U); 高粗[o] = 目.高み(x, y, U); }
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = i * s + x0, y = j * s + y0, p = 読む(平, x, y), o = j * gw + i; if (p <= 0.01) continue; const a = i / 倍 | 0, b = j / 倍 | 0, u = i / 倍 - a, v = j / 倍 - b, q = b * cw + a, 補 = (V) => (V[q] * (1 - u) + V[q + 1] * u) * (1 - v) + (V[q + cw] * (1 - u) + V[q + cw + 1] * u) * v; 内[o] += p * (clamp(内[o] - 読む(広, x, y), -4, 4) * 0.8 + 補(起粗)); 平図[o] = 255 * p; 高図[o] = 255 * 補(高粗); }
  return { 平: 平図, 高: 高図 }; }

/* ---- 草木と田畑。toji.js 当時にする の途中（林と柴を置き換えたあと、田を量る前）で呼ぶ。実.森・実.柴 に書き足し、耕（田にする度）・畑 の印と、一本立ちの木（立木）を作る ---- */
const 鳴 = (x, y, n) => { const v = Math.sin(x * 12.9898 + y * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
export function 草木を置く(実) {
  const { FW, FH, s, gw, gh, 森, 柴, 野 } = 実, { ox, oy, x0, y0, 平, 高 } = 野, N = gw * gh, 目 = 平野の目(野), { e, f, k } = 目, 耕 = new Uint8Array(N), 畑 = new Uint8Array(N), 立木 = [], 芯x = 実.城 ? 実.城.形.x : FW / 2, 芯y = 実.城 ? 実.城.形.y : FH / 2;
  const 倍 = 2, cw = Math.ceil((gw - 1) / 倍) + 2, ch = Math.ceil((gh - 1) / 倍) + 2, 粗 = new Float32Array(cw * ch * 4); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const o = Math.min(gh - 1, j * 倍) * gw + Math.min(gw - 1, i * 倍); if (平[o] < 60) continue; 粗.set(目.草(i * 倍 * s + x0, j * 倍 * s + y0, sm(0.35, 0.8, 平[o] / 255), 高[o] / 255, Math.hypot(i * 倍 * s - 芯x, j * 倍 * s - 芯y)), (j * cw + i) * 4); }
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i; if (平[o] < 90) continue; const a = i / 倍 | 0, b = j / 倍 | 0, u = i / 倍 - a, v = j / 倍 - b, q = (b * cw + a) * 4, r = q + cw * 4, 補 = (k) => (粗[q + k] * (1 - u) + 粗[q + 4 + k] * u) * (1 - v) + (粗[r + k] * (1 - u) + 粗[r + 4 + k] * u) * v, 森前 = 森[o] / 255, 田度 = 補(0), 畑度 = 補(1), 林 = 補(2), 藪 = 補(3);
    森[o] = 255 * Math.max(森前, 林); 柴[o] = Math.max(柴[o], 255 * clamp(藪, 0, 1) * (1 - 林)); const 空 = 1 - Math.max(森前, 林); 耕[o] = 255 * 田度 * 空; 畑[o] = 255 * 畑度 * 空; if (耕[o] > 90 || 畑[o] > 90) 柴[o] = Math.min(柴[o], 20); }
  盤の外の草木(実, 目);
  /* 屋敷林。村の北と西を囲む小さな木立と、家のあいだの木 */
  const 塗る = (x, y, q, 濃) => { for (let j = Math.max(0, Math.floor((y - q - 16) / s)); j <= Math.min(gh - 1, (y + q + 16) / s); j++) for (let i = Math.max(0, Math.floor((x - q - 16) / s)); i <= Math.min(gw - 1, (x + q + 16) / s); i++) { const o = j * gw + i, v = 濃 * (1 - sm(q - 7, q + 8, Math.hypot(i * s - x, j * s - y) + f((i * s + x0 + ox) / 17, (j * s + y0 + oy) / 17) * 15)); if (v > 0) { 森[o] = Math.max(森[o], 255 * v); 耕[o] *= 1 - v; 畑[o] *= 1 - v; } } };
  for (const v of 実.村) { if (v.宿) continue; const X = Math.round(v.x + x0), Y = Math.round(v.y + y0); for (let n = 0; n < 6; n++) { const t = (-228 + n * 37 + 鳴(X, Y, n) * 20) / 57.2958, q = v.r * (0.84 + 鳴(X, Y, n + 10) * 0.26); if (鳴(X, Y, n + 20) < 0.84) 塗る(v.x + Math.cos(t) * q, v.y + Math.sin(t) * q * 0.9, 13 + 鳴(X, Y, n + 30) * 13, 0.95); }
    for (let n = 0; n < 4; n++) { const t = 鳴(X, Y, n + 40) * 6.2832, q = v.r * 0.6 * Math.sqrt(鳴(X, Y, n + 50)); 塗る(v.x + Math.cos(t) * q, v.y + Math.sin(t) * q * 0.7, 8 + 鳴(X, Y, n + 60) * 6, 0.7); } }

  /* 一本立ちの木。型は sozai.js の並び（〇〜二 広葉、三・七 松、四・五 杉、六 茂み）。所は元のひろがりの座標で決め、窓の内のものだけを残す */
  const 立てる = (x, y, 丈, 型) => { const a = x - x0, b = y - y0; if (a > 6 && b > 6 && a < FW - 6 && b < FH - 6) 立木.push({ x: a, y: b, 丈, 型 }); }, 読 = (V, x, y) => { const a = x - x0, b = y - y0; return a < 0 || b < 0 || a > FW || b > FH ? 0 : V[Math.min(gh - 1, Math.round(b / s)) * gw + Math.min(gw - 1, Math.round(a / s))] / 255; };
  /* 街道ぎわ。松を主に、途切れ途切れに */
  for (const r of 野.街道) 刻み直す(r.点, 21).forEach(([x, y], i, P) => { const q = P[Math.min(P.length - 1, i + 1)], a = P[Math.max(0, i - 1)], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, nx = -(q[1] - a[1]) / l, ny = (q[0] - a[0]) / l, u = Math.round(x), v = Math.round(y); if (e((x + ox) / 340 + 3, (y + oy) / 340) < -0.02) return; for (const 側 of [-1, 1]) { const g = 鳴(u, v, 側 + 5); if (g > 0.5) continue; const o = 側 * (r.幅 / 2 + 7 + 鳴(u, v, 側 + 9) * 6);  if (読(平, x, y) < 0.35) continue; 立てる(x + nx * o, y + ny * o, 11 + 鳴(u, v, 側 + 17) * 10, g < 0.36 ? (g < 0.18 ? 3 : 7) : 2); } });
  /* 川岸。柳と低い茂み */
  for (const r of 野.川) { if (r.幅 >= 60) continue; 刻み直す(r.点, 24).forEach(([x, y], i, P) => { const q = P[Math.min(P.length - 1, i + 1)], a = P[Math.max(0, i - 1)], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, nx = -(q[1] - a[1]) / l, ny = (q[0] - a[0]) / l, u = Math.round(x), v = Math.round(y); if (読(平, x, y) < 0.35) return; for (const 側 of [-1, 1]) { const g = 鳴(u, v, 側 + 25); if (g > 0.34 + k((x + ox) / 260, (y + oy) / 260) * 0.7) continue; const o = 側 * (Math.max(r.幅, 8) / 2 + (r.河原 || 0) / 2 + 7 + 鳴(u, v, 側 + 29) * 12); 立てる(x + nx * o, y + ny * o, g < 0.16 ? 8 + 鳴(u, v, 側 + 33) * 7 : 3 + 鳴(u, v, 側 + 33) * 4, g < 0.16 ? 2 : 6); } }); }
  /* 田の畦の木と、畑のへりの木 */
  const 間 = 104; for (let j = Math.floor(y0 / 間); j * 間 < y0 + FH; j++) for (let i = Math.floor(x0 / 間); i * 間 < x0 + FW; i++) { const x = (i + 鳴(i, j, 1)) * 間, y = (j + 鳴(i, j, 2)) * 間, g = 鳴(i, j, 3), t = 読(耕, x, y), h = 読(畑, x, y); if (t > 0.5 ? g < 0.42 : h > 0.4 && g < 0.75) 立てる(x, y, 7 + 鳴(i, j, 4) * 8, g < 0.1 ? 3 : g < 0.3 ? 0 : 1); }
  /* 庭の木 */
  for (const h of 実.家) { const u = Math.round(h.x + x0), v = Math.round(h.y + y0); if (読(平, h.x + x0, h.y + y0) < 0.35) continue; for (let n = 0; n < 2; n++) { const g = 鳴(u, v, n + 70); if (g > 0.62) continue; const t = 鳴(u, v, n + 72) * 6.2832, q = 12 + 鳴(u, v, n + 74) * 7, x = h.x + Math.cos(t) * q, y = h.y + Math.sin(t) * q; if (実.家.some((m) => m !== h && Math.abs(m.x - x) < 9 && Math.abs(m.y - y) < 9)) continue; 立てる(x + x0, y + y0, g < 0.4 ? 9 + g * 20 : 3 + g * 5, g < 0.13 ? 4 : g < 0.4 ? 1 : 6); } }
  実.耕 = 耕; 実.畑 = 畑; 実.立木 = 立木; }

/* 盤の外（四十歩おき）の平らな所にも、同じ目で林と田畑を置く（盤の縁で、林や田が真っすぐ切れて見えないように）。盤の縁から三千歩まで。
   実.田外 … 二つずつの並び（田・畑の度）。盤の内は 〇 のまま（内の田は、細かい印で描く） */
function 盤の外の草木(実, 目) {
  const { FW, FH, g, ow, oh, 外余, 外, 森外, 水外, 野: { x0, y0, 種 } } = 実, 田外 = new Uint8Array(ow * oh * 4), 限 = 3000, 木 = [], R = 乱(種 % 9973 + 3);
  const i0 = Math.max(1, Math.floor((外余 - 限) / g)), k群 = (X, Y) => 目.k(X / 190 + 9, Y / 190) > 0.1, i1 = Math.min(ow - 2, Math.ceil((外余 + FW + 限) / g)), j0 = Math.max(1, Math.floor((外余 - 限) / g)), j1 = Math.min(oh - 2, Math.ceil((外余 + FH + 限) / g));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = j * ow + i, x = i * g - 外余, y = j * g - 外余, 外d = Math.max(-x, x - FW, -y, y - FH); if (外d < -g || (水外 && 水外[o] > 100)) continue;
    const 傾 = Math.hypot(外[o + 1] - 外[o - 1], 外[o + ow] - 外[o - ow]) / (2 * g), p = (1 - sm(0.03, 0.075, 傾)) * (1 - sm(限 - 900, 限, 外d)); if (p < 0.05) continue; const X = x + x0, Y = y + y0, U = 目.地(X, Y), [田, 畑, 林] = 目.草(X, Y, p, 目.高み(X, Y, U), 1e9), 空 = 1 - Math.max(森外[o] / 255, 林);
    if (外d > 0) { if (林 > 0.35 && 外d < 1900) for (let n = 外d < 800 ? 7 : 3; n > 0; n--) { const a = R(), b = R(), c = R(), X2 = x + (a - 0.5) * g * 1.1, Y2 = y + (b - 0.5) * g * 1.1; if (Math.max(-X2, X2 - FW, -Y2, Y2 - FH) < 5 || c > 林 * 1.3) continue; 木.push({ x: X2, y: Y2, 丈: 13 + a * 8, 型: k群(X, Y) ? 4 : Math.floor(b * 2.99) }); } 森外[o] = Math.max(森外[o], 255 * 林); } 田外[o * 4] = 255 * 田 * 空; 田外[o * 4 + 1] = 255 * 畑 * 空; }
  実.田外 = 田外; 実.外木 = 木; }
