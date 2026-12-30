/* ==========================================================================
   立体の兵（GDD 8.11）。盤の寄りの兵と馬を、骨組み（m）で組み、斜めの眺めへ写して描く

   盤の斜めの眺めは、地から三十五度見上げた所からの平行な写しである（battle/naname.js 傾き〇.五八）。
   兵と馬を骨組みで組み、その写しで一点ずつ写して、部位ごとに奥から描く。
     写し … 画の横＝X、画の縦＝〇.五七×Z（手前が正）−〇.八二×Y（上が正）。K … 一m あたりの筆の幅
     日   … 画面の左の奥の上から（盤の地と同じ。影は右の手前へ落ちる）。手前から弱い返しの光
     兵の座標 … [右, 上, 前]（m）。向き a … 〇＝画面の右、九十度＝手前

   ここは「形を作る」ところだけを持つ。毎コマこれで全員を描くと重い（関ヶ原の寄りで、三千九百人に
   部品が十七万、一コマ二.六秒）。盤では、姿ごとに一度だけ絵に焼いて貼る（battle/rittai_fuda.js）。
   焼くときは o.焼 と o.定 を立てる。
     定 … 一人ずつの癖（鍵から引く乱数）と刻（t）で揺れる所を止め、決まった姿にする（同じ絵を何人にも貼るため）
     焼 … 長柄と竿は画布からはみ出すので、広がり（枠）に数えず、両端を控える（はみ出すぶんは貼る側が線で引く）。
           背の指物と馬印の旗は描かない（貼る側が、はためきのコマを替えながら別の絵で重ねる）
   ここにあるのは描きだけで、理には一切関わらない。
   ========================================================================== */
const TAU = Math.PI * 2;
let EL = 35 * Math.PI / 180;
let CE = Math.cos(EL), SE = Math.sin(EL);
export let GZ = SE, GY = CE;
let V = [0, SE, CE];                                     // 兵から写しへ
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const frac = (v) => v - Math.floor(v);
export let SUN = norm([-0.5, 0.82, -0.28]);
const FILL = norm([0.45, 0.3, 0.84]);
let HALF = norm(add(SUN, V));
/* 影の落ちる向き（高さ一m あたりの地のずれ） */
export let 影X = -SUN[0] / SUN[1], 影Z = -SUN[2] / SUN[1];
/* 焼く眺めを替える口。遠近のある眺め（battle/jitsu/hei.js）では、見下ろす角と日の向きがその時々で違う。
   仰 … 見上げの角（度）、日 … 日の向き [右, 上, 手前]。焼き終えたら必ず 焼く眺めを戻す を呼び、盤の斜めの眺めの値へ戻す
   （ほかの戦の兵の絵は、いつもの三十五度の眺めで焼く） */
const 元の眺め = { EL, CE, SE, V, SUN, HALF, 影X, 影Z };
export function 焼く眺めを据える(仰, 日) {
  EL = 仰 * Math.PI / 180; CE = Math.cos(EL); SE = Math.sin(EL); GZ = SE; GY = CE; V = [0, SE, CE];
  SUN = norm(日); HALF = norm(add(SUN, V)); 影X = -SUN[0] / Math.max(0.12, SUN[1]); 影Z = -SUN[2] / Math.max(0.12, SUN[1]);
}
export function 焼く眺めを戻す() { ({ EL, CE, SE, V, SUN, HALF, 影X, 影Z } = 元の眺め); GZ = SE; GY = CE; }

/* 面の明るさ（n … 面の向き） */
function lum(n) {
  const nl = Math.max(0, dot(n, SUN)), nf = Math.max(0, dot(n, FILL));
  return 0.5 + 0.17 * (0.5 + 0.5 * n[1]) + 0.52 * nl + 0.3 * nf;
}
const spec = (n, p = 20) => Math.pow(Math.max(0, dot(n, HALF)), p);
const css = (rgb, k = 1, s = 0) => {
  const f = (v) => clamp(Math.round(v * k + s), 0, 255);
  return `rgb(${f(rgb[0])},${f(rgb[1])},${f(rgb[2])})`;
};
const tone = (rgb, n, gloss = 0) => css(rgb, lum(n), gloss ? gloss * spec(n) : 0);
const 混 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* 乱数（鍵から。兵ごとの癖） */
const hash = (k, i) => { let h = Math.imul((k | 0) ^ 0x9E3779B9, 2654435761) ^ Math.imul(i + 1, 40503); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

/* 凸包 */
function hull(pts) {
  const a = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const lo = [], up = [];
  for (const p of a) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}
function poly(g, pts, fill) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); g.fillStyle = fill; g.fill();
}

/* 側ごとの色。具足は漆（濃紺・暗赤）、家の色は帯・縅・指物へ（今の絵の決まりと同じ） */
export const 色組 = {
  P: { 漆: [38, 54, 98], 縅: [84, 136, 214], 帯: [98, 154, 236], 旗: [46, 86, 168], 布: [[72, 86, 120], [92, 96, 108], [82, 100, 112], [102, 98, 116]] },
  E: { 漆: [96, 38, 27], 縅: [214, 98, 70], 帯: [236, 114, 84], 旗: [164, 46, 36], 布: [[124, 82, 68], [112, 94, 82], [128, 98, 74], [116, 78, 76]] },
  Y: { 漆: [88, 72, 26], 縅: [216, 180, 70], 帯: [240, 204, 86], 旗: [186, 148, 42], 布: [[122, 110, 70], [112, 104, 84], [130, 116, 76], [108, 100, 72]] },
};
const 肌ら = [[216, 174, 138], [202, 160, 124], [224, 184, 152]];
const 鋼 = [70, 72, 80], 黒漆 = [34, 33, 38], 木 = [120, 90, 56], 藁 = [176, 152, 104], 髪 = [30, 27, 26], 金 = [226, 190, 96], 朱 = [186, 52, 40];
/* 馬の毛色：鹿毛・栗毛・黒鹿毛・青毛・芦毛。[体, たてがみと尾, 脚の先] */
const 毛色ら = [
  [[112, 72, 44], [30, 24, 22], [40, 30, 26]], [[136, 84, 50], [96, 58, 34], [120, 76, 46]],
  [[78, 52, 36], [26, 22, 20], [34, 26, 22]], [[46, 40, 38], [24, 22, 22], [36, 32, 30]],
  [[168, 164, 156], [110, 108, 104], [120, 116, 110]], [[122, 78, 46], [34, 26, 22], [44, 32, 26]],
];

/* 二つの骨で届かせる（根 A・先 B・長さ l1 l2・曲げの向き pole）。届かなければ先を引き寄せる */
function ik(A, B, l1, l2, pole) {
  const d = sub(B, A), L = Math.hypot(d[0], d[1], d[2]) || 1e-6, u = mul(d, 1 / L);
  if (L >= l1 + l2 - 1e-4) { const J = add(A, mul(u, l1)); return [J, add(A, mul(u, l1 + l2))]; }
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pk = dot(pole, u); const n = norm(sub(pole, mul(u, pk)));
  return [[A[0] + u[0] * x + n[0] * h, A[1] + u[1] * x + n[1] * h, A[2] + u[2] * x + n[2] * h], B];
}
const rotY = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
const rotX = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };

/* ---------------------------------------------------------------------------
   描く場。写し・奥行き・影と、形の部品（筒・張り・板・玉・線）を持つ
   --------------------------------------------------------------------------- */
function 場(o) {
  const K = o.K, 画 = o.画 || 1, x0 = o.x, y0 = o.y, a = o.a || 0, ca = Math.cos(a), sa = Math.sin(a);
  const C = { K, 画, 品: [], 影: [], 移: null, t: o.t || 0 };
  const 画素 = K * 画;                                     // 一m の画面の画素
  C.細か = o.細か != null ? !!o.細か : 画素 >= 15; C.極 = 画素 >= 21;   // o.細か … 細かな筋（縅の糸・馬の繋）を、絵の大きさによらず描くか決める（遠目の絵。rittai_fuda.js）
  const 細 = C.細 = (v, 最小) => Math.max(v, 最小 / 画);       // 太さの下限（画面の画素で）
  const 世 = C.世 = (p) => { const q = C.移 ? C.移(p) : p; return [-sa * q[0] + ca * q[2], q[1], ca * q[0] + sa * q[2]]; };
  /* 写した点の広がり（枠＝[左, 上, 右, 下]）。焼くときの画布の広さを、これで決める */
  const 枠 = C.枠 = [1e9, 1e9, -1e9, -1e9];
  const S = C.S = (v) => { const X = x0 + K * v[0], Y = y0 + K * (GZ * v[2] - GY * v[1]);
    if (X < 枠[0]) 枠[0] = X; if (Y < 枠[1]) 枠[1] = Y; if (X > 枠[2]) 枠[2] = X; if (Y > 枠[3]) 枠[3] = Y; return [X, Y]; };
  const S0 = C.S0 = (v) => [x0 + K * v[0], y0 + K * (GZ * v[2] - GY * v[1])];   // 広がりに数えない写し（長柄・竿）
  const 地 = C.地 = (v) => [x0 + K * (v[0] + 影X * Math.max(0, v[1])), y0 + K * GZ * (v[2] + 影Z * Math.max(0, v[1]))];
  const 奥 = C.奥 = (v) => v[2] * CE + v[1] * SE;
  C.写 = (p) => S(世(p));
  C.影の包み = (pts3) => { if (o.影 !== false) C.影.push(hull(pts3.map((p) => 地(世(p))))); };

  /* 先細りの筒（肢・竿）。幅の向きに明暗を移す */
  C.肢 = (A3, B3, ra, rb, rgb, opt = {}) => {
    const Av = 世(A3), Bv = 世(B3), P = opt.枠外 ? S0 : S, A = P(Av), B = P(Bv);
    const ax = norm(sub(Bv, Av));
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
    const wa = 細(ra * 2 * K, opt.最小 || 0.9), wb = 細(rb * 2 * K, opt.最小 || 0.8);
    if (opt.影 !== false && o.影 !== false) {
      const A0 = 地(Av), B0 = 地(Bv), ex = B0[0] - A0[0], ey = B0[1] - A0[1], el = Math.hypot(ex, ey);
      if (el > 1e-6) { const nx = -ey / el, ny = ex / el, ha = wa * 0.5, hb = wb * 0.5;
        C.影.push([[A0[0] + nx * ha, A0[1] + ny * ha], [B0[0] + nx * hb, B0[1] + ny * hb], [B0[0] - nx * hb, B0[1] - ny * hb], [A0[0] - nx * ha, A0[1] - ny * ha]]); }
    }
    const z = (opt.z != null ? opt.z : 奥(lerp3(Av, Bv, opt.奥比 == null ? 0.5 : opt.奥比))) + (opt.dz || 0);
    const 艶 = opt.艶 || 0;
    const item = { z, f: (g) => {
      if (L < 0.3 / 画) { g.fillStyle = tone(rgb, V, 艶); g.beginPath(); g.arc(A[0], A[1], Math.max(wa, wb) / 2, 0, TAU); g.fill(); return; }
      const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      let side = cross(ax, V); const sl = Math.hypot(side[0], side[1], side[2]);
      side = sl > 1e-3 ? mul(side, 1 / sl) : [1, 0, 0];
      if (side[0] * nx + (GZ * side[2] - GY * side[1]) * ny < 0) side = mul(side, -1);
      const mid = norm(sub(V, mul(ax, dot(V, ax))));
      const w = Math.max(wa, wb) / 2, Mx = (A[0] + B[0]) / 2, My = (A[1] + B[1]) / 2;
      if (w * 2 * 画 >= 2.4) {
        const gr = g.createLinearGradient(Mx - nx * w, My - ny * w, Mx + nx * w, My + ny * w);
        gr.addColorStop(0, tone(rgb, norm(add(mul(side, -0.9), mul(mid, 0.42))), 艶));
        gr.addColorStop(0.5, tone(rgb, mid, 艶));
        gr.addColorStop(1, tone(rgb, norm(add(mul(side, 0.9), mul(mid, 0.42))), 艶));
        g.fillStyle = gr;
      } else g.fillStyle = tone(rgb, mid, 0);
      const ha = wa / 2, hb = wb / 2;
      g.beginPath();
      g.moveTo(A[0] + nx * ha, A[1] + ny * ha); g.lineTo(B[0] + nx * hb, B[1] + ny * hb);
      if (opt.角) g.lineTo(B[0] - nx * hb, B[1] - ny * hb); else g.quadraticCurveTo(B[0] + ux * hb * 1.3, B[1] + uy * hb * 1.3, B[0] - nx * hb, B[1] - ny * hb);
      g.lineTo(A[0] - nx * ha, A[1] - ny * ha);
      if (opt.角) g.closePath(); else g.quadraticCurveTo(A[0] - ux * ha * 1.3, A[1] - uy * ha * 1.3, A[0] + nx * ha, A[1] + ny * ha);
      g.fill();
      if (opt.筋 && C.細か) {
        g.strokeStyle = opt.筋; g.lineWidth = Math.max(0.45 / 画, w * 0.2); g.beginPath();
        g.moveTo(A[0] - nx * ha * 0.3, A[1] - ny * ha * 0.3); g.lineTo(B[0] - nx * hb * 0.3, B[1] - ny * hb * 0.3); g.stroke();
      }
      if (opt.後) opt.後(g, A, B);
    } };
    C.品.push(item); return item;
  };
  /* 張り（輪を重ねた筒）。写しを向く面だけ、面の向きの明るさで塗る */
  C.張る = (輪ら, rgb, opt = {}) => {
    const W = 輪ら.map((r) => r.map(世)), n = W[0].length, 面 = [];
    const 芯 = W.map((r) => { let c = [0, 0, 0]; for (const p of r) c = add(c, p); return mul(c, 1 / n); });
    for (let i = 0; i < W.length - 1; i++) for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, q0 = W[i][k], q1 = W[i][j], q2 = W[i + 1][j], q3 = W[i + 1][k];
      let nw = cross(sub(q2, q0), sub(q3, q1)); const l = Math.hypot(nw[0], nw[1], nw[2]); if (l < 1e-10) continue; nw = mul(nw, 1 / l);
      const 中 = mul(add(add(q0, q1), add(q2, q3)), 0.25);
      if (dot(nw, sub(中, lerp3(芯[i], 芯[i + 1], 0.5))) < 0) nw = mul(nw, -1);
      if (dot(nw, V) <= 0.012) continue;
      const c = (opt.色関 && opt.色関(i, k)) || rgb;
      面.push([S(q0), S(q1), S(q2), S(q3), tone(c, nw, opt.艶 || 0)]);
    }
    const 蓋 = [];
    for (const [idx, flag] of [[0, opt.蓋下], [W.length - 1, opt.蓋上]]) {
      if (!flag) continue;
      const r = W[idx], other = 芯[idx === 0 ? 1 : W.length - 2];
      let nw = norm(cross(sub(r[(n / 3) | 0], r[0]), sub(r[((2 * n) / 3) | 0], r[0])));
      if (dot(nw, sub(芯[idx], other)) < 0) nw = mul(nw, -1);
      if (dot(nw, V) > 0.012) 蓋.push([r.map(S), tone(flag === true ? rgb : flag, nw, opt.艶 || 0)]);
    }
    if (opt.影 !== false && o.影 !== false) C.影.push(hull(W.flat().map(地)));
    let 芯均 = [0, 0, 0]; for (const c of 芯) 芯均 = add(芯均, c); 芯均 = mul(芯均, 1 / 芯.length);
    const z = (opt.z != null ? opt.z : 奥(芯均)) + (opt.dz || 0), lw = 0.55 / 画;
    const item = { z, f: (g) => {
      g.lineWidth = lw; g.lineJoin = "round";
      for (const m of 面) { g.fillStyle = m[4]; g.strokeStyle = m[4]; g.beginPath(); g.moveTo(m[0][0], m[0][1]); g.lineTo(m[1][0], m[1][1]); g.lineTo(m[2][0], m[2][1]); g.lineTo(m[3][0], m[3][1]); g.closePath(); g.fill(); g.stroke(); }
      for (const [pts, c] of 蓋) poly(g, pts, c);
      if (opt.後) opt.後(g);
    } };
    C.品.push(item); return item;
  };
  /* 板（両面の平らな面） */
  C.板 = (pts3, rgb, opt = {}) => {
    const W = pts3.map(世);
    let nw = cross(sub(W[1], W[0]), sub(W[W.length - 1], W[0])); const l = Math.hypot(nw[0], nw[1], nw[2]) || 1; nw = mul(nw, 1 / l);
    const 表 = dot(nw, V) >= 0; if (!表) nw = mul(nw, -1);
    const P = W.map(S), c = css(rgb, lum(nw) * (opt.明 || 1), opt.艶 ? opt.艶 * spec(nw) : 0);
    if (opt.影 !== false && o.影 !== false) C.影.push(W.map(地));
    let 中 = [0, 0, 0]; for (const p of W) 中 = add(中, p); 中 = mul(中, 1 / W.length);
    const item = { z: (opt.z != null ? opt.z : 奥(中)) + (opt.dz || 0), f: (g) => { poly(g, P, c); if (opt.縁) { g.strokeStyle = opt.縁 === true ? c : opt.縁; g.lineWidth = (opt.縁幅 || 0.55) / 画; g.stroke(); } if (opt.後) opt.後(g, P, 表); } };
    C.品.push(item); return item;
  };
  /* 玉 */
  C.玉 = (c3, r, rgb, opt = {}) => {
    const v = 世(c3), p = S(v), R = 細(r * K, 0.8);
    if (opt.影 !== false && o.影 !== false) { const c = 地(v), pts = []; for (let i = 0; i < 8; i++) { const th = (i / 8) * TAU; pts.push([c[0] + Math.cos(th) * R, c[1] + Math.sin(th) * R * GZ]); } C.影.push(pts); }
    const item = { z: 奥(v) + (opt.dz || 0), f: (g) => {
      if (R * 画 < 1.6) g.fillStyle = css(rgb, 0.92);
      else { const gr = g.createRadialGradient(p[0] - R * 0.35, p[1] - R * 0.45, R * 0.1, p[0], p[1], R); gr.addColorStop(0, css(rgb, 1.2, opt.艶 || 0)); gr.addColorStop(1, css(rgb, 0.6)); g.fillStyle = gr; }
      g.beginPath(); g.arc(p[0], p[1], R, 0, TAU); g.fill();
      if (opt.後) opt.後(g, p, R);
    } };
    C.品.push(item); return item;
  };
  /* 細い線（手綱・紐） */
  C.線 = (pts3, w, 色, opt = {}) => {
    const W = pts3.map(世), P = W.map(S);
    let 中 = [0, 0, 0]; for (const p of W) 中 = add(中, p); 中 = mul(中, 1 / W.length);
    C.品.push({ z: (opt.z != null ? opt.z : 奥(中)) + (opt.dz || 0), f: (g) => {
      g.strokeStyle = 色; g.lineWidth = 細(w * K, 0.5); g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(P[0][0], P[0][1]);
      for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.stroke(); g.lineCap = "butt";
    } });
  };
  return C;
}

/* 水平な輪の点（芯・横の半径 rx・前後の半径 rz・ひねり） */
const 輪 = (芯, rx, rz, ひねり, n) => { const pts = []; for (let i = 0; i < n; i++) { const th = (i / n) * TAU; pts.push(add(芯, rotY([Math.sin(th) * rx, 0, Math.cos(th) * rz], ひねり))); } return pts; };
/* 軸に直な輪（軸 d・幅 w・厚み h。馬の首や頭） */
const 縦輪 = (芯, d, w, h, n, 捻 = 0) => {
  const 横 = rotY([1, 0, 0], 捻), 上 = norm(cross(d, 横)); const pts = [];
  for (let i = 0; i < n; i++) { const th = (i / n) * TAU; pts.push(add(芯, add(mul(横, Math.sin(th) * w), mul(上, Math.cos(th) * h)))); }
  return pts;
};

/* ---------------------------------------------------------------------------
   人の姿勢。動きの度合いを混ぜて、骨組みの点を返す（兵の座標・m。丈一倍）
     動 … { 相: 歩みの一巡り（〇〜一）, 歩: 歩みの度合い（〇〜一）, 走: 駆けの度合い, 構: 槍を下ろす度合い,
             突: 突きの一巡り（〇〜一。無ければ −一）, 射: 放ちの一巡り }
   --------------------------------------------------------------------------- */
/* 立っているときの見回し（首を振る角）。貼る側も同じ式で、見回しのコマを選ぶ */
export const 見回しの角 = (t, 個3, 個) => Math.sin(t * 0.23 + 個3 * TAU) * 0.5 * sm((Math.sin(t * 0.11 + 個 * 5) - 0.1) * 2.5);
/* 旗持の竿の向き（馬上で、わずかに後ろへ倒す） */
const 竿の向き = norm([-0.015, 1, -0.05]);
function 人の姿勢(o) {
  const 型 = o.型 || "yari", 鍵 = o.鍵 || 1, t = o.t || 0, 動 = o.動 || {}, 騎 = !!o.騎, 役 = o.役 || "";
  const 定 = !!o.定;
  const 個 = 定 ? 0.5 : hash(鍵, 1), 個2 = 定 ? 0.5 : hash(鍵, 2), 個3 = 定 ? 0.5 : hash(鍵, 3);
  const 相 = frac(動.相 || 0), w歩 = clamp(動.歩 || 0, 0, 1), 走 = clamp(動.走 || 0, 0, 1) * w歩, 構 = 騎 ? 0 : clamp(動.構 || 0, 0, 1);
  const 受 = clamp(動.受 || 0, 0, 1);                        // 槍を斜めに渡して受ける（背中越しの自分と、受けよと命じた手勢。hitori/senaka.js）
  const φ = 相 * TAU;
  /* 槍を下ろして歩む・駆けるときは、上体だけを構えの形にし、足は歩みの運びに任せる（構えの足つきのまま運ぶと、足が地を滑る） */
  const 構脚 = 構 * (1 - w歩 * 0.75);
  let 突 = 0, 溜 = 0;
  if (動.突 != null && 動.突 >= 0 && 構 > 0) { const p = frac(動.突);
    溜 = (p < 0.3 ? sm(p / 0.3) : p < 0.4 ? 1 - sm((p - 0.3) / 0.1) : 0) * 構;
    突 = (p < 0.3 ? 0 : p < 0.4 ? sm((p - 0.3) / 0.1) : p < 0.56 ? 1 : 1 - sm((p - 0.56) / 0.34)) * 構; }
  const 静 = 1 - w歩;
  const 息 = 定 ? 0 : Math.sin(t * 1.45 + 個 * TAU);
  const 寄り = 定 ? 0 : (Math.sin(t * 0.31 + 個2 * TAU) * 0.7 + Math.sin(t * 0.83 + 個 * 9) * 0.3) * 静 * (1 - 構 * 0.7);
  /* 歩みの形。立ち脚は地を後ろへ送り（地に着いたまま）、遊び脚は前へ運ぶ */
  /* 一巡りで進む道のり（動.周・m）を受け取り、立ち脚が地を送る幅をそれに合わせる（足が滑らない） */
  const β = lerp(0.6, 0.38, 走), 周長 = 動.周 || lerp(1.4, 2.1, 走), 幅L = clamp(β * 周長, 0.12, 1.02);
  const 前端 = 幅L * lerp(0.5, 0.37, 走), 上げ = lerp(0.07, 0.22, 走) * clamp(幅L / 0.6, 0.4, 1);
  const 腰基 = lerp(0.87, 0.85, 走);
  const 上下 = (走 > 0.5 ? -0.04 * Math.cos(TAU * (2 * 相 - 0.38)) : 0.02 * Math.cos(TAU * (2 * 相 - 0.6))) * w歩;
  const 沈 = 0.9 - (腰基 * w歩 + 0.9 * 静) - 上下 + 構 * 0.07 + 突 * 0.06 - 息 * 0.003 * 静 + Math.abs(寄り) * 0.006;
  const 傾 = (0.035 + 0.14 * 走) * w歩 + 0.012 * 静 + 構 * 0.1 + 突 * 0.17 - 溜 * 0.06;
  const 腰回し = Math.cos(φ) * (0.1 + 0.06 * 走) * w歩 * (1 - 構) + 構 * (0.45 - 突 * 0.22) * (1 - w歩 * 0.45) + 寄り * 0.05;
  const 肩回し = -Math.cos(φ) * (0.07 + 0.1 * 走) * w歩 * (1 - 構) + 構 * (0.6 - 突 * 0.42 + 溜 * 0.1) + 寄り * 0.03;
  const 横寄り = Math.sin(φ) * 0.016 * w歩 + 寄り * 0.02;
  const 前出 = 突 * 0.2 - 溜 * 0.06;
  /* 胴の芯（高さ y の点）。腰から上を前へ傾ける */
  const 胴 = (y) => { const u = (y - 0.9) / 0.47; return [横寄り * (1 - 0.35 * clamp(u, 0, 1)), y - 沈, 前出 + 傾 * u * 0.47]; };
  const ひねり = (y) => lerp(腰回し, 肩回し, clamp((y - 0.93) / 0.4, 0, 1));
  /* 脚 */
  const 脚 = [];
  for (const k of [-1, 1]) {
    const 股 = add(rotY([k * 0.095, 0.87 - 沈, 0], 腰回し), [横寄り, 0, 前出]);
    if (騎) {                                                   // 鞍にまたがる。膝を前へ出し、鐙を踏む
      const 膝 = [k * 0.3, 0.72, 0.3], 首 = [k * 0.33, 0.36, 0.15];
      脚.push({ k, 股, 膝, 首, 先: add(首, [k * 0.02, -0.035, 0.17]), 踵: add(首, [0, -0.03, -0.06]) }); continue;
    }
    const u = frac(相 + (k < 0 ? 0 : 0.5));
    let gz = 0, gy = 0, 蹴 = 0, 爪 = 0;
    if (u < β) { const s = u / β; gz = lerp(前端, 前端 - 幅L, s); 蹴 = sm((s - 0.68) / 0.32); gy = 蹴 * lerp(0.07, 0.11, 走); 爪 = sm((0.12 - s) / 0.12); }
    else { const s = (u - β) / (1 - β); gz = lerp(前端 - 幅L, 前端, sm(s)); gy = Math.sin(Math.PI * Math.pow(s, 0.85)) * 上げ + (1 - s) * (1 - s) * lerp(0.07, 0.11, 走); 蹴 = 1 - sm(s / 0.5); 爪 = sm((s - 0.6) / 0.4); }
    gz *= w歩; gy *= w歩; 蹴 *= w歩; 爪 *= w歩;
    const 立x = k * 0.112 + 寄り * 0.006, 立z = (k < 0 ? 0.035 : -0.03) * 静;
    const 構x = k < 0 ? -0.1 : 0.17, 構z = k < 0 ? 0.3 + 突 * 0.3 - 溜 * 0.03 : -0.32;
    const 首 = [lerp(lerp(立x, k * 0.085, w歩), 構x, 構脚), 0.075 + gy, lerp(立z, 構z, 構脚) + gz * (1 - 構脚 * 0.6)];
    const [膝, 首2] = ik(股, 首, 0.43, 0.43, [k * 0.1, 0.05, 1]);
    const 開 = lerp(k * 0.2, k < 0 ? -0.15 : 1.05, 構脚);                               // 爪先の開き（構えは後ろ足を横へ）
    const 先 = add(首2, rotY([0, -0.05 - 蹴 * 0.075 + 爪 * 0.05, 0.165], 開));
    const 踵 = add(首2, rotY([0, -0.045 + 蹴 * 0.03, -0.06], 開));
    脚.push({ k, 股, 膝, 首: 首2, 先, 踵 });
  }
  const 肩 = (k) => add(rotY([k * 0.2, 0, 0], 肩回し), 胴(1.345));
  const 肩R = 肩(1), 肩L = 肩(-1), 首根 = 胴(1.4);
  const 見回し = 定 ? (動.見 || 0) : 見回しの角(t, 個3, 個);
  const 頭回し = 肩回し * (構 ? 0.1 : 0.4) + 見回し * 静 * (1 - 構);
  const 頭 = add(胴(1.565), [0, 0, 0.02 + 構 * 0.035 + 0.01 * 走]);
  /* 腕の振り（空いた手）。脚と逆に振る */
  const 振り = (k) => { const th = -k * Math.cos(φ) * (0.4 + 0.5 * 走) * w歩, r = lerp(0.52, 0.4, 走), 曲 = 走 * 0.5;
    return add(肩(k), rotY([k * (0.05 + 静 * 0.012), -Math.cos(th) * r * (1 - 曲 * 0.5), Math.sin(th) * r + 曲 * 0.2 + 0.03], 腰回し * 0.5)); };
  const 得 = { 槍: null, 弓: null, 筒: null, 采: null, 竿: null };
  let 手R = 振り(1), 手L = 振り(-1), 極R = [0.4, -0.3, -1], 極L = [-0.4, -0.3, -1];
  if (騎) {
    /* 馬上。左手は手綱、右手は得物 */
    手L = add(胴(1.0), [-0.07, 0.0, 0.3]); 極L = [-1, -0.4, -0.2];
    if (役 === "将") {
      const 揚 = 定 ? 0.5 + 0.5 * Math.sin(((動.閑 || 0) / 4) * TAU) : 0.5 + 0.5 * Math.sin(t * 0.4 + 個 * TAU);
      手R = add(胴(1.08), [0.3, 0.06 * 揚, 0.26]); 極R = [1, -0.5, -0.3];
      得.采 = { 元: 手R, 向: norm([0.25, 0.75 + 0.2 * 揚, 0.6]) };
    } else if (役 === "旗持") {
      const 元 = [0.34, 0.38, 0.2], 向 = 定 ? 竿の向き : norm([-0.015 + Math.sin(t * 0.7) * 0.01, 1, -0.05]);
      得.竿 = { a: 元, b: add(元, mul(向, 4.3)), 向 };
      手R = add(元, mul(向, 0.74)); 極R = [1, -0.4, -0.4];
    } else {
      /* 持槍。立てて持ち、石突を鐙に預ける。駆ければ前へ傾ける */
      const 伏 = sm(走) * 0.55;
      let 元 = [0.36, 0.42, 0.2], 向 = norm([0.03 + (個 - 0.5) * 0.06, 1 - 伏 * 0.5, -0.05 + 伏 * 0.9]), 握隔 = 0.72;
      /* 背中越しの自分だけ、馬上で槍を前へ下ろして構え、突き、斜めに渡して受ける（動.馬構 〇〜一、動.馬突 −〇.三五〜一） */
      const 下 = clamp(動.馬構 || 0, 0, 1);
      if (下 > 0) { 元 = lerp3(元, 受 > 0 ? [0.34, 0.5, -0.24] : [0.36, 0.98, -0.62 + (動.馬突 || 0) * 0.55], 下); 向 = norm(lerp3(向, 受 > 0 ? [-0.5, 0.6, 0.62] : [-0.05, -0.03, 1], 下)); 握隔 = lerp(0.72, 0.95, 下); }
      手R = add(元, mul(向, 握隔)); 極R = [1, -0.4, -0.4];
      得.槍 = { a: 元, b: add(元, mul(向, 2.9)), 握: 手R };
    }
  } else if (型 === "yari") {
    /* 立ち：石突を地に突いて握る／歩み：右肩に預けて担ぐ／構え：水平に下ろして両手で持つ */
    const 槍長 = 4.4, 揺 = Math.sin(φ * 2 + 0.6) * 0.022 * w歩;
    const 握立 = [0.3 + 寄り * 0.012, 1.1 - 沈, 0.13], 向立 = norm([(個 - 0.5) * 0.07 + 寄り * 0.02, 1, (個2 - 0.5) * 0.07 - 0.02]);
    const 握担 = add(胴(0.98), rotY([0.21, 0, 0.17], 腰回し * 0.4)), 向担 = norm([-0.03 + (個 - 0.5) * 0.09, 0.93, -0.36 + (個2 - 0.5) * 0.14 + 揺 * 2]);
    const 伸 = 突 * 0.6 - 溜 * 0.24;
    const 握構 = add(胴(0.97), [0.16, 0, -0.34 + 伸 - 前出]), 向構 = norm([-0.03, 0.035 - 突 * 0.02 + 揺 * 0.6, 1]);
    const w構 = 構, w担 = w歩 * (1 - 構), w立 = 静 * (1 - 構);
    let 握 = add(add(mul(握立, w立), mul(握担, w担)), mul(握構, w構));
    let 向 = norm(add(add(mul(向立, w立), mul(向担, w担)), mul(向構, w構)));
    let 尻 = lerp(lerp(1.1, 0.55, w歩), 0.5, 構);                                         // 握りから石突まで
    /* 受け：右の腰の後ろから左の肩の先へ、槍を斜めに立てて渡す */
    if (受 > 0) { 握 = lerp3(握, add(胴(1.06), [0.2, 0, 0.2]), 受); 向 = norm(lerp3(向, [-0.5, 0.62, 0.6], 受)); 尻 = lerp(尻, 0.95, 受); }
    得.槍 = { a: sub(握, mul(向, 尻)), b: add(握, mul(向, 槍長 - 尻)), 握 };
    手R = 握; 極R = lerp3([0.5, -0.5, -0.7], [0.8, -0.3, -0.5], 構);
    手L = lerp3(手L, add(握, mul(向, 0.64 - 突 * 0.1)), 構); 極L = lerp3(極L, [-0.7, -0.6, 0.1], 構);
  } else if (型 === "yumi") {
    /* 弓。立ち・歩みは左手に提げ、構えは引き絞る。射で放つ */
    const 射 = 動.射 != null && 動.射 >= 0 ? frac(動.射) : -1;
    const 引 = 構 * (射 < 0 ? 0 : 射 < 0.75 ? sm(射 / 0.6) : 1 - sm((射 - 0.75) / 0.05));
    const 提 = add(振り(-1), [0, 0.06, 0.03]), 掲 = add(肩(-1), rotY([-0.08, 0.02, 0.5], 肩回し * 0.3));
    手L = lerp3(提, 掲, 構); 極L = [-0.6, -0.6, -0.2];
    const 弦手 = lerp3(add(手L, [0.12, -0.02, -0.16]), add(肩(1), [0.02, 0.1, -0.02]), 引);
    手R = lerp3(手R, 弦手, 構); 極R = [0.7, 0.2, -0.7];
    得.弓 = { 握: 手L, 上: norm(lerp3([-0.12, 1, 0.1], [-0.05, 1, 0.02], 構)), 前: norm(lerp3([0.2, 0, 1], [0, 0.03, 1], 構)), 弦: 構 > 0.5 ? 手R : null, 引 };
  } else if (型 === "teppo") {
    /* 鉄砲。立ち・歩みは右肩に担ぎ、構えは頬付けで狙う */
    const 担 = { 元: add(胴(1.0), rotY([0.2, 0, 0.14], 腰回し * 0.4)), 向: norm([-0.02, 0.9, -0.42]) };
    const 狙 = { 元: add(肩(1), [-0.07, 0.07, 0.1]), 向: norm([-0.04, -0.02, 1]) };
    const 元 = lerp3(担.元, 狙.元, 構), 向 = norm(lerp3(担.向, 狙.向, 構));
    得.筒 = { a: sub(元, mul(向, lerp(0.1, 0.22, 構))), b: add(元, mul(向, lerp(1.2, 1.08, 構))), 火: 構 > 0.8 && 動.射 != null && 動.射 >= 0 && frac(動.射) < 0.07 };
    手R = add(元, mul(向, lerp(0, 0.06, 構))); 極R = [0.9, -0.3, -0.5];
    手L = lerp3(手L, add(元, mul(向, 0.5)), 構); 極L = [-0.5, -0.8, 0.1];
  }
  const [肘R, 手R2] = ik(肩R, 手R, 0.29, 0.26, 極R), [肘L, 手L2] = ik(肩L, 手L, 0.29, 0.26, 極L);
  return { 沈, 傾, 腰回し, 肩回し, 脚, 胴, ひねり, 肩R, 肩L, 肘R, 肘L, 手R: 手R2, 手L: 手L2, 首根, 頭, 頭回し, 得, w歩, 走, 構, 突, φ, 個, 個2, 個3, 騎 };
}

/* 倒れ：膝が抜けて沈み、足もとを軸に倒れる（進み 〇→一）。点を移す関数を返す */
function 倒れの移し(進, 向き) {
  const 沈み = sm(進 / 0.3) * 0.2;
  const θ = 1.52 * (進 < 0.22 ? 0.1 * sm(進 / 0.22) : 0.1 + 0.9 * Math.pow(sm((進 - 0.22) / 0.6), 1.5)) + (進 > 0.82 && 進 < 1 ? -Math.sin((進 - 0.82) / 0.18 * Math.PI) * 0.035 : 0);
  const c = Math.cos(θ), s = Math.sin(θ), ax = Math.sin(向き), az = Math.cos(向き);      // 倒れる向き（右-前の面）
  return (p) => {
    const y = Math.max(0, p[1] - 沈み * Math.min(1, p[1] / 0.9));
    const h = p[0] * ax + p[2] * az, ox = p[0] - h * ax, oz = p[2] - h * az;
    const nh = h * c + y * s, ny = -h * s + y * c;
    return [ox + nh * ax, Math.max(0.035, ny), oz + nh * az];
  };
}

/* 槍の寸法（m）と色。焼いた絵からはみ出す柄と穂は、貼る側（shinga.js）が同じ寸法で線に引く
     柄 … 柄の太さ　穂 … 穂の長さ　穂幅 … 穂の半幅（柄の太さの何倍か）　穂明 … 穂の明るさ [下, 揺れ幅]
   穂は、はじめ長さ〇.三六m・半幅一.一倍・明るさ〇.八〜一.一であった。密な場面で穂の白い点が目に立ちすぎたので小さくした */
export const 槍の寸 = { 柄: 0.034, 穂: 0.26, 穂幅: 0.85, 穂明: [0.72, 0.22], 穂色: [208, 212, 216], 木: [120, 90, 56] };
/* 槍を描く（柄・穂・口金の印）。
     o.柄細・o.穂細 … 柄の太さと穂の半幅の下限（画面の画素。無ければ〇.九と〇.八）　o.口金 … 口金の印の大きさの倍（〇なら描かない）
   遠目の絵（rittai_fuda.js の段）では下限を小さくする：下限のままだと、引いた眺めで柄と穂が体より目に立ち、槍の林に兵が隠れた */
function 槍を置く(C, 槍, o, z) {
  const 色 = 色組[o.側] || 色組.P, { 世 } = C, S = o.焼 ? C.S0 : C.S, px = (m) => m * C.K;
  const Av = 世(槍.a), Bv = 世(槍.b), A = S(Av), B = S(Bv);
  if (z == null) z = C.奥(lerp3(Av, Bv, 0.3));
  if (o.焼) C.槍 = { a: A, b: B, 地a: C.地(Av), 地b: C.地(Bv), z, 世a: Av, 世b: Bv };
  if (o.柄無し) return;                                  // 遠近のある眺めでは、長柄は立体の所の二点を結ぶ別の札にする
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const 穂 = Math.min(L * 0.5, px(槍の寸.穂)), w = C.細(px(槍の寸.柄), o.柄細 || 0.9);
  const 口倍 = o.口金 == null ? 1 : o.口金;
  if (o.影 !== false && !o.焼) { const A0 = C.地(Av), B0 = C.地(Bv), ex = B0[0] - A0[0], ey = B0[1] - A0[1], el = Math.hypot(ex, ey) || 1, nx = -ey / el * w * 0.5, ny = ex / el * w * 0.5;
    C.影.push([[A0[0] + nx, A0[1] + ny], [B0[0] + nx, B0[1] + ny], [B0[0] - nx, B0[1] - ny], [A0[0] - nx, A0[1] - ny]]); }
  const 光 = o.定 ? 0.5 : 0.5 + 0.5 * Math.sin(C.t * 2.3 + hash(o.鍵 || 1, 3) * TAU);
  C.品.push({ z, f: (g) => {
    g.lineCap = "butt";
    g.strokeStyle = css(木, 0.5); g.lineWidth = w * 1.35; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0] - ux * 穂, B[1] - uy * 穂); g.stroke();
    g.strokeStyle = css(木, 1.08); g.lineWidth = w * 0.82; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0] - ux * 穂, B[1] - uy * 穂); g.stroke();
    const bx = B[0] - ux * 穂, by = B[1] - uy * 穂, hw = Math.max((o.穂細 || 0.8) / C.画, w * 槍の寸.穂幅);
    g.fillStyle = css(槍の寸.穂色, 槍の寸.穂明[0] + 槍の寸.穂明[1] * 光);
    g.beginPath(); g.moveTo(B[0], B[1]); g.lineTo(bx - uy * hw, by + ux * hw); g.lineTo(bx - ux * 穂 * 0.12, by - uy * 穂 * 0.12); g.lineTo(bx + uy * hw, by - ux * hw); g.closePath(); g.fill();
    if (口倍 > 0) { g.fillStyle = css(色.帯, 0.9); g.beginPath(); g.arc(bx - ux * w, by - uy * w, w * 0.9 * 口倍, 0, TAU); g.fill(); }   // 口金の印（家の色）
  } });
}

/* 旗（竿の先から垂らす布。風ではためく）。返すのは無し（場に積む）
     根 … 布の上の端の竿側、下向 … 竿に沿う下向き、横 … 布の張る向き、紋v … 紋の高さの割 */
function 旗を置く(C, 根, 下向, 横, 幅, 丈, rgb, opt = {}) {
  const t = C.t, N = opt.N || 3, M = opt.M || 3, 位 = opt.位 || 0, 強 = opt.強 || 0.05, { 世, 奥 } = C;
  const 厚 = norm(cross(横, 下向));
  /* 輪 … はためきを一巡りで閉じる（焼いたコマを繰り返し貼るため。二つ目の波を、一つ目のちょうど二倍の速さにする） */
  const 風 = (u, v) => { const ph = t * (opt.速 || 5.2) + 位 - u * 2.6 - v * (opt.縦波 || 1.3); return (Math.sin(ph) * 強 + Math.sin(ph * (opt.輪 ? 2 : 1.7) + 1) * 強 * 0.36 * v) * (opt.根も ? 0.25 + 0.75 * u : u); };
  const 点 = (u, v) => add(add(根, mul(下向, v * 丈)), add(mul(横, u * 幅), add(mul(厚, 風(u, v)), [0, -u * v * 0.03, 0])));
  const zz = 奥(世(点(0.5, 0.5))) + (opt.dz || 0);
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const q = [点(i / N, j / M), 点((i + 1) / N, j / M), 点((i + 1) / N, (j + 1) / M), 点(i / N, (j + 1) / M)];
    C.板(q, opt.色関 ? opt.色関(i, j) || rgb : rgb, { 明: 1.06, 縁: true, z: zz, 影: false });
  }
  C.影の包み([点(0, 0), 点(1, 0), 点(1, 1), 点(0, 1)]);
  const 紋v = opt.紋v == null ? 0.42 : opt.紋v, 紋r = opt.紋r || 0.1;
  const 心 = C.写(点(0.5, 紋v)), a0 = C.写(点(0, 紋v)), a1 = C.写(点(1, 紋v)), b0 = C.写(点(0.5, 0)), b1 = C.写(点(0.5, 1));
  const 乳a = C.写(点(0, 0)), 乳b = C.写(点(1, 0)), px = (m) => m * C.K;
  const 縁点 = opt.縁色 ? [[0, 0], [1 / 3, 0], [2 / 3, 0], [1, 0], [1, 1 / 3], [1, 2 / 3], [1, 1], [2 / 3, 1], [1 / 3, 1], [0, 1], [0, 2 / 3], [0, 1 / 3]].map(([u, v]) => C.写(点(u, v))) : null;      // 旗の縁取り（背中越しの自分の旗。hitori/senaka.js）。写すのは旗と同じ刻（あとで写すと、騎馬の鞍の上の高さが抜ける）
  C.品.push({ z: zz + 0.004, f: (g) => {
    g.strokeStyle = css([66, 52, 36], 1); g.lineWidth = C.細(px(0.013), 0.6); g.beginPath(); g.moveTo(乳a[0], 乳a[1]); g.lineTo(乳b[0], 乳b[1]); g.stroke();
    if (C.K * C.画 >= 7) {                                         // 白抜きの紋
      g.save(); g.transform((a1[0] - a0[0]) / 幅, (a1[1] - a0[1]) / 幅, (b1[0] - b0[0]) / 丈, (b1[1] - b0[1]) / 丈, 心[0], 心[1]);
      g.beginPath(); g.arc(0, 0, 紋r, 0, TAU); g.restore(); g.fillStyle = "rgba(240,236,224,0.88)"; g.fill();
    }
    if (縁点) { g.beginPath(); 縁点.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.lineJoin = "round"; g.strokeStyle = css(opt.縁色, 1); g.lineWidth = C.細(px(0.032), 1.2); g.stroke(); }
  } });
}

/* 馬印（旗持が掲げる、将の居場所の印。GDD 8.11）。格で分ける――一般の将は長旗（家の色の幟）、総大将は金の扇、大名は金の唐傘。
   先 … 竿の先、向 … 竿の向き。波 … はためきの一巡り（〇〜一。焼くコマ用。無ければ刻で揺らす） */
export const 馬印の寸 = { 旗幅: 0.62, 旗丈: 2.0, 扇: 0.82, 傘: 0.8, 竿: 0.036, 竿色: [62, 48, 32] };
function 馬印を置く(C, 先, 向, 形, 色, 波) {
  if (形 === "金の扇") {
    /* 要を下に、開いた扇を竿の先に立てる。骨は濃い金の筋 */
    const 要 = add(先, mul(向, -0.1)), R = 馬印の寸.扇, 横 = [1, 0, 0], n = 8, 開き = 1.1, 点 = [要];
    for (let i = 0; i <= n; i++) { const th = (i / n * 2 - 1) * 開き; 点.push(add(要, add(mul(横, Math.sin(th) * R), mul(向, Math.cos(th) * R)))); }
    C.板(点, 金, { 艶: 110, 縁: css(金, 0.5), 縁幅: 0.7, dz: 0.02, 後: (g, P) => {
      g.strokeStyle = css(金, 0.6); g.lineWidth = C.細(0.012 * C.K, 0.5); g.beginPath();
      for (let i = 2; i < P.length - 1; i++) { g.moveTo(P[0][0], P[0][1]); g.lineTo(P[i][0], P[i][1]); }
      g.stroke(); } });
    C.玉(要, 0.04, 金, { 影: false, dz: 0.05 });
    return;
  }
  if (形 === "金の唐傘") {
    /* 唐傘は一段（二段に重ねるのは仏具の天蓋）。縁に白熊（はぐま）の毛を回し、頂に露の玉を置く */
    const R = 馬印の寸.傘, n = 16, 輪y = (r, y) => { const pts = []; for (let i = 0; i < n; i++) { const th = (i / n) * TAU; pts.push(add(先, [Math.sin(th) * r, y, Math.cos(th) * r])); } return pts; };
    const 縁 = 輪y(R, -0.3), 輪ら = [縁, 輪y(R * 0.74, -0.13), 輪y(R * 0.4, -0.035), 輪y(0.05, 0)];
    for (let i = 0; i < n; i++) { const th = (i / n) * TAU, p = 縁[i];
      C.肢(add(p, [0, 0.01, 0]), add(p, [Math.sin(th) * 0.03, -0.3, Math.cos(th) * 0.03]), 0.034, 0.014, [246, 244, 238], { 影: false, 最小: 0.9 }); }
    const 筋 = 輪ら.map((r) => r.map((q) => C.S(C.世(q))));
    C.張る(輪ら, 金, { 艶: 120, 蓋上: 金, dz: 0.02, 後: (g) => {
      g.strokeStyle = css(金, 0.6); g.lineWidth = C.細(0.011 * C.K, 0.45); g.beginPath();
      for (let i = 0; i < n; i += 2) { g.moveTo(筋[3][i][0], 筋[3][i][1]); for (let j = 2; j >= 0; j--) g.lineTo(筋[j][i][0], 筋[j][i][1]); }
      g.stroke(); } });
    C.玉(add(先, [0, 0.07, 0]), 0.06, 金, { 艶: 60, dz: 0.5, 影: false });
    return;
  }
  /* 長旗（幟）。下の三分は濃い色 */
  旗を置く(C, add(先, mul(向, -0.06)), mul(向, -1), [1, 0, 0], 馬印の寸.旗幅, 馬印の寸.旗丈, 色.旗.map((v) => v * 1.12), { N: 3, M: 6, 強: 0.09, 速: 3.6, 縦波: 2.4, 根も: true, 紋v: 0.3, 紋r: 0.19, dz: 0.02,
    色関: (i, j) => (j >= 4 ? 色.漆.map((v) => v * 1.5) : null), ...(波 != null ? { 位: 波 * TAU, 輪: true } : null) });
}
/* 背の指物の寸法（m）。高 … 竿の先の高さ　丈・幅 … 旗　竿 … 竿の太さ */
export const 指物の寸 = { 高: 2.3, 丈: 0.54, 幅: 0.29, 竿: 0.025, 竿色: [66, 52, 36] };
/* ---------------------------------------------------------------------------
   人を着せる（場 C に部品を積む）
   --------------------------------------------------------------------------- */
function 人を着せる(C, 姿, o) {
  const 鍵 = o.鍵 || 1, 癖 = o.癖 || 0, 役 = o.役 || "", 色 = 色組[o.側] || 色組.P, t = C.t;
  const 太 = o.太 || 1, 頭倍 = o.頭倍 || 1, K = C.K, px = (m) => m * K;
  /* 布・漆の明るさ・肌。鍵から一人ずつ引く。焼くときは色の組（色番 〇〜三）で決める */
  const 番 = o.色番;
  const h4 = 番 != null ? [0.1, 0.6, 0.35, 0.85][番 & 3] : hash(鍵, 4), h5 = 番 != null ? [0.3, 0.8, 0.55, 0.05][番 & 3] : hash(鍵, 5), h6 = 番 != null ? [0.1, 0.5, 0.8, 0.4][番 & 3] : hash(鍵, 6);
  const 布 = 色.布[(h4 * 4) | 0].map((v) => v * (0.92 + h5 * 0.2));
  const 肌 = 肌ら[(h6 * 3) | 0];
  const 上役 = 役 === "将" || 役 === "組頭" || 役 === "馬廻" || 役 === "旗持";
  const 漆 = (役 === "将" ? 混(色.漆, [22, 20, 24], 0.35) : 色.漆).map((v) => v * (0.93 + h5 * 0.18));
  const { 世, S, 奥 } = C;

  /* ---- 脚 ---- */
  for (const L of 姿.脚) {
    C.肢(L.股, L.膝, 0.088 * 太, 0.066 * 太, 布);
    C.肢(L.膝, L.首, 0.06 * 太, 0.046 * 太, 鋼, { 筋: "rgba(150,154,164,0.5)", 艶: 70 });
    C.肢(L.踵, L.先, 0.042 * 太, 0.038 * 太, 藁, { dz: 0.005 });
  }
  /* ---- 草摺（腰の板。七枚。腿に押されて開く） ---- */
  {
    const n板 = 7, 腰芯 = 姿.胴(0.905), 回 = 姿.腰回し, 芯w = 世(腰芯);
    for (let i = 0; i < n板; i++) {
      const th = (i / n板) * TAU + 0.22, d = 0.4;
      let 押 = 0;
      for (const L of 姿.脚) {
        const 腿前 = L.膝[2] - L.股[2], 腿横 = (L.膝[0] - L.股[0]) * L.k;
        const 近前 = Math.cos(th - Math.atan2(L.k * 0.6, 1)), 近後 = Math.cos(th - Math.atan2(L.k * 0.6, -1)), 近横 = Math.cos(th - L.k * Math.PI / 2);
        if (近前 > 0.3 && 腿前 > 0) 押 = Math.max(押, 腿前 * 近前 * 0.6);
        if (近後 > 0.3 && 腿前 < 0) 押 = Math.max(押, -腿前 * 近後 * 0.4);
        if (近横 > 0.3 && 腿横 > 0) 押 = Math.max(押, 腿横 * 近横 * 0.7);
      }
      const 上点 = (dth) => add(腰芯, rotY([Math.sin(th + dth) * 0.17, 0, Math.cos(th + dth) * 0.128], 回));
      const 下点 = (dth) => add(腰芯, rotY([Math.sin(th + dth) * (0.235 + 押 * 0.55), -0.3 + 押 * 0.13, Math.cos(th + dth) * (0.178 + 押)], 回));
      const q = [上点(-d), 上点(d), 下点(d * 0.9), 下点(-d * 0.9)];
      const 外向 = norm(sub(世(add(腰芯, rotY([Math.sin(th), 0.3, Math.cos(th)], 回))), 芯w));
      const 見 = dot(外向, V) > -0.08;
      C.板(q, 見 ? 漆 : 漆.map((v) => v * 0.55), { 艶: 見 ? 70 : 0, dz: 見 ? 0.03 : -0.14, 縁: css(漆, 0.4), 縁幅: 0.5, 後: (g, P) => {
        if (!見 || !C.細か) return;
        g.strokeStyle = css(色.縅, 0.95); g.lineWidth = C.細(px(0.013), 0.5); g.beginPath();
        for (const u of [0.36, 0.7]) { g.moveTo(lerp(P[0][0], P[3][0], u), lerp(P[0][1], P[3][1], u)); g.lineTo(lerp(P[1][0], P[2][0], u), lerp(P[1][1], P[2][1], u)); }
        g.stroke();
      } });
    }
  }
  /* ---- 胴（桶側胴。輪を重ねる）と帯 ---- */
  {
    const 段 = [[0.895, 0.166, 0.127], [0.955, 0.169, 0.13], [1.07, 0.177, 0.137], [1.19, 0.187, 0.141], [1.3, 0.19, 0.131], [1.375, 0.168, 0.102]];
    const n = 14, 輪ら = 段.map(([yy, rx, rz]) => 輪(姿.胴(yy), rx, rz, 姿.ひねり(yy), n));
    const 筋 = C.細か ? 輪ら.slice(2, 5).map((r, i) => { const cw = 世(姿.胴(段[i + 2][0])); return r.map((p) => { const w = 世(p); return dot(norm(sub(w, cw)), V) > 0.06 ? S(w) : null; }); }) : null;
    C.張る(輪ら, 漆, { 艶: 100, 蓋上: 漆.map((v) => v * 0.8), 色関: (i) => (i === 0 ? 色.帯 : null), 後: (g) => {
      if (!筋) return;
      g.strokeStyle = "rgba(6,6,10,0.5)"; g.lineWidth = C.細(px(0.011), 0.5);
      for (const pts of 筋) { g.beginPath(); let on = false; for (let k = 0; k <= n; k++) { const p = pts[k % n]; if (!p) { on = false; continue; } if (on) g.lineTo(p[0], p[1]); else { g.moveTo(p[0], p[1]); on = true; } } g.stroke(); }
    } });
  }
  /* ---- 腕 ---- */
  for (const [肩, 肘, 手] of [[姿.肩R, 姿.肘R, 姿.手R], [姿.肩L, 姿.肘L, 姿.手L]]) {
    C.肢(肩, 肘, 0.064 * 太, 0.052 * 太, 布);
    C.肢(肘, 手, 0.048 * 太, 0.04 * 太, 黒漆.map((v) => v * 1.25), { 艶: 50 });
    C.玉(手, 0.04 * 太, 肌, { dz: 0.012, 影: false });
    if (上役) {                                                 // 袖（肩の板）
      const 外 = norm(sub(肩, 姿.胴(1.345))), 前 = rotY([0, 0, 1], 姿.肩回し), a0 = add(肩, [0, 0.035, 0]);
      const q = [add(a0, mul(前, 0.085)), add(a0, mul(前, -0.085)), add(add(a0, mul(外, 0.075)), add(mul(前, -0.095), [0, -0.2, 0])), add(add(a0, mul(外, 0.075)), add(mul(前, 0.095), [0, -0.2, 0]))];
      C.板(q, 役 === "将" ? 混(漆, 色.縅, 0.45) : 漆, { 艶: 70, dz: 0.03, 縁: css(漆, 0.45), 縁幅: 0.45, 影: false, 後: (g, P) => {
        if (!C.細か) return;                                      // 縅の糸（二筋）
        g.strokeStyle = css(色.縅, 0.9); g.lineWidth = C.細(px(0.012), 0.45); g.beginPath();
        for (const u of [0.4, 0.74]) { g.moveTo(lerp(P[0][0], P[3][0], u), lerp(P[0][1], P[3][1], u)); g.lineTo(lerp(P[1][0], P[2][0], u), lerp(P[1][1], P[2][1], u)); }
        g.stroke();
      } });
    }
  }
  /* ---- 首・頭・被り物 ---- */
  {
    const 頭r = 0.105 * 頭倍, 頭v = 世(姿.頭), H = S(頭v), r = C.細(px(頭r), 1);
    C.肢(姿.首根, 姿.頭, 0.052, 0.052, 肌.map((v) => v * 0.82), { 影: false, dz: -0.03 });
    const 首始 = C.品.length;                                    // ここから下が頭（顔・髷・被り物）の部品
    const 顔 = norm(sub(世(add(姿.頭, rotY([0, 0, 1], 姿.頭回し))), 頭v)), 対 = dot(顔, V);
    const 笠 = 癖 !== 2 && 癖 !== 3, 兜 = 癖 === 3;
    if (o.影 !== false) { const c = C.地(頭v), rr = px(笠 ? 0.195 * 頭倍 : 0.12 * 頭倍), pts = []; for (let i = 0; i < 10; i++) { const th = (i / 10) * TAU; pts.push([c[0] + Math.cos(th) * rr, c[1] + Math.sin(th) * rr * GZ]); } C.影.push(pts); }
    C.品.push({ z: 奥(頭v) + 0.03, f: (g) => {
      const gr = g.createRadialGradient(H[0] - r * 0.4, H[1] - r * 0.45, r * 0.1, H[0], H[1], r);
      gr.addColorStop(0, css(髪, 1.7)); gr.addColorStop(1, css(髪, 0.85));
      g.fillStyle = gr; g.beginPath(); g.arc(H[0], H[1], r, 0, TAU); g.fill();
      if (対 > -0.4) {                                           // 顔（見える側へ肌を重ねる）
        const f2 = [顔[0], GZ * 顔[2] - GY * 顔[1]];
        const cx = H[0] + f2[0] * r * 0.42, cy = H[1] + f2[1] * r * 0.42 + r * 0.05;
        g.save(); g.beginPath(); g.arc(H[0], H[1], r, 0, TAU); g.clip();
        const gf = g.createLinearGradient(cx - r, cy - r, cx + r * 0.8, cy + r);
        gf.addColorStop(0, css(肌, 1.1)); gf.addColorStop(1, css(肌, 0.7));
        g.fillStyle = gf; g.beginPath(); g.ellipse(cx, cy, r * (0.5 + 0.42 * Math.max(0, 対)), r * 0.9, 0, 0, TAU); g.fill();
        if (C.極 && 対 > 0.3) { const 横 = [-顔[2], GZ * 顔[0]]; g.fillStyle = "rgba(30,22,16,0.75)";
          for (const s2 of [-1, 1]) { g.beginPath(); g.ellipse(cx + 横[0] * r * 0.33 * s2, cy - r * 0.02 + 横[1] * r * 0.33 * s2, r * 0.1, r * 0.065, 0, 0, TAU); g.fill(); } }
        g.restore();
      }
      if (!笠 && !兜) {                                          // 鉢巻
        g.strokeStyle = css([236, 232, 220], 0.96); g.lineWidth = Math.max(0.8 / C.画, r * 0.3);
        g.beginPath(); g.ellipse(H[0], H[1] - r * 0.3, r * 0.98, r * 0.52, 0, 0.08 * Math.PI, 0.92 * Math.PI); g.stroke();
      }
    } });
    if (!笠 && !兜) C.玉(add(姿.頭, rotY([0, 0.1 * 頭倍, -0.045], 姿.頭回し)), 0.04 * 頭倍, 髪, { dz: 0.05, 影: false });   // 髷
    if (笠) {
      /* 陣笠：浅い円錐。上から見るので、つばの楕円の内に頂が入る */
      const n = 18, R = 0.195 * 頭倍, 傾ぎ = 姿.傾 * 0.6, 阿弥陀 = 0.042 * 頭倍;
      const 芯 = add(姿.頭, rotY([0, 0.07 * 頭倍, -0.014 * 頭倍], 姿.頭回し)), 頂 = add(芯, [0, 0.1 * 頭倍, 傾ぎ * 0.04]);
      const つば = []; for (let i = 0; i < n; i++) { const th = (i / n) * TAU; つば.push(add(芯, rotY([Math.sin(th) * R, Math.cos(th) * (阿弥陀 - 傾ぎ * R * 0.35), Math.cos(th) * R], 姿.頭回し))); }
      const 頂w = 世(頂), つばw = つば.map(世), 頂s = S(頂w), つばs = つばw.map(S), 芯w = 世(芯);
      const 笠色 = 混(黒漆, 漆, 0.3), 面 = [];
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; let nw = norm(cross(sub(つばw[j], つばw[i]), sub(頂w, つばw[i]))); if (nw[1] < 0) nw = mul(nw, -1); 面.push([つばs[i], つばs[j], tone(笠色, nw, 150)]); }
      const 紋s = S(世(add(lerp3(頂, add(芯, rotY([0, 0, R], 姿.頭回し)), 0.56), [0, 0.006, 0])));
      const 手前 = つばw.map((p) => norm(sub(p, 芯w))[2] > 0.15);
      C.品.push({ z: 奥(頂w) + 0.07, f: (g) => {
        g.lineWidth = 0.55 / C.画; g.lineJoin = "round";
        for (const m of 面) { g.fillStyle = m[2]; g.strokeStyle = m[2]; g.beginPath(); g.moveTo(m[0][0], m[0][1]); g.lineTo(m[1][0], m[1][1]); g.lineTo(頂s[0], 頂s[1]); g.closePath(); g.fill(); g.stroke(); }
        g.strokeStyle = 癖 === 1 ? css(色.帯, 0.85) : "rgba(8,8,10,0.6)"; g.lineWidth = C.細(px(0.016), 0.55); g.beginPath();   // つばの縁（手前）
        let on = false; for (let i = 0; i <= n; i++) { const k = i % n; if (!手前[k]) { on = false; continue; } const p = つばs[k]; if (on) g.lineTo(p[0], p[1]); else { g.moveTo(p[0], p[1]); on = true; } } g.stroke();
        if (K * C.画 >= 9) { const rr = C.細(px(0.036 * 頭倍), 0.6); g.fillStyle = css(混(色.帯, 笠色, 0.25), 0.9); g.beginPath(); g.ellipse(紋s[0], 紋s[1], rr, rr * 0.66, 0, 0, TAU); g.fill(); }
      } });
    } else if (兜) {
      /* 頭形兜：鉢と錣。将は金の鍬形 */
      const n = 12, 芯 = 姿.頭, 回 = 姿.頭回し, s2 = 頭倍;
      const 鉢色 = 役 === "将" ? [38, 36, 42] : 黒漆.map((v) => v * 1.35);
      const 鉢 = [輪(add(芯, [0, 0.02 * s2, 0]), 0.119 * s2, 0.127 * s2, 回, n), 輪(add(芯, [0, 0.085 * s2, 0]), 0.1 * s2, 0.108 * s2, 回, n), 輪(add(芯, [0, 0.128 * s2, 0]), 0.052 * s2, 0.056 * s2, 回, n)];
      /* 錣（うしろと横の裾）。前の四半分は鉢に寄せて畳む */
      const 裾 = (R, y, 後) => { const pts = []; for (let i = 0; i < n; i++) { const th = (i / n) * TAU, 前 = Math.cos(th), k = 前 > 0.55 ? 0.62 : 1; pts.push(add(芯, rotY([Math.sin(th) * R * k * s2, (前 > 0.55 ? 0.02 : y) * s2, (Math.cos(th) * R * k - 後) * s2], 回))); } return pts; };
      C.張る([裾(0.2, -0.085, 0.02), 裾(0.125, 0.025, 0)], 役 === "将" ? 混(漆, 色.縅, 0.4) : 漆, { 艶: 80, 影: false, dz: 0.045 });
      C.張る(鉢, 鉢色, { 艶: 170, 蓋上: 鉢色.map((v) => v * 1.3), 影: false, dz: 0.07 });
      if (役 === "将" || o.前立て) {
        const 根 = add(芯, rotY([0, 0.07 * s2, 0.125 * s2], 回));
        for (const k of [-1, 1]) { const 先 = add(根, rotY([k * 0.15 * s2, 0.22 * s2, 0.02], 回)), 中 = add(根, rotY([k * 0.1 * s2, 0.06 * s2, 0.01], 回));
          C.肢(根, 中, 0.014, 0.02, 金, { 艶: 120, 影: false, dz: 0.1, 最小: 0.8 }); C.肢(中, 先, 0.02, 0.007, 金, { 艶: 120, 影: false, dz: 0.1, 最小: 0.7 }); }
      }
    }
    /* 頭の部品の範囲と、頭の芯の画の所・奥行き（焼くとき、頭を体の絵と分けるため。下の 頭を分ける） */
    C.首 = { 域: [首始, C.品.length], 点: C.S0(頭v), 奥: 奥(頭v) + 0.03 };
  }
  /* ---- 背の指物 ---- */
  if (o.指物 || o.焼) {
    const w0 = -0.165, 高 = 指物の寸.高 + (o.旗高 || 0), 旗丈 = 指物の寸.丈 * (o.指物丈 || 1), 旗幅 = 指物の寸.幅 * (o.指物幅 || 1);
    const 揺 = Math.sin(姿.φ * 2 + 1) * 0.02 * 姿.w歩 + (o.定 ? 0 : Math.sin(t * 1.1 + 姿.個 * 9) * 0.008);
    const 下3 = add(姿.胴(1.1), rotY([0, 0, w0], 姿.肩回し)), 上3 = add(add(姿.胴(1.36), [0, 高 - 1.36, 揺 + 姿.傾 * 0.25]), rotY([0, 0, w0 - 0.035], 姿.肩回し));
    const 途 = (y) => lerp3(下3, 上3, clamp((y - 1.1) / (高 - 1.1), 0, 1));
    if (o.焼 && !o.指物) {
      /* 焼く絵には指物を入れない（差す兵と差さぬ兵が同じ絵を使う）。竿の肩の高さの点と先を控えておき、貼る側が竿を線で引いて旗を重ねる。
         前 … 竿が頭より手前にあるか（背を向けた兵）。手前なら肩から引き、奥なら頭の上から引く */
      const 肩w = 世(途(1.44)), 上w = 世(上3);
      C.指 = { 世肩: 肩w, 世上: 上w, 肩: C.S0(肩w), 上: C.S0(上w), 地肩: C.地(肩w), 地上: C.地(上w), 前: 奥(肩w) > 奥(世(姿.頭)), 回: 姿.肩回し };
    } else {
      const 竿色 = 指物の寸.竿色, 肩3 = 途(1.44), 頭上3 = 途(1.86);
      C.肢(下3, 肩3, 0.013, 0.013, 竿色, { 最小: 0.6, z: 奥(世(下3)) - 0.02 });          // 胴の陰（前から見れば胴に隠れ、後ろから見れば背の上）
      C.肢(肩3, 頭上3, 0.013, 0.012, 竿色, { 最小: 0.6, dz: 0.03 });                    // 頭と笠の陰
      C.肢(頭上3, 上3, 0.012, 0.011, 竿色, { 最小: 0.6 });
      旗を置く(C, 上3, norm(sub(下3, 上3)), rotY([o.旗左 ? -1 : 1, 0, 0], 姿.肩回し), 旗幅, 旗丈, 色.旗, { 位: 姿.個2 * TAU, dz: -0.02, 紋r: 0.07, 強: 0.035 + 姿.個3 * 0.03, 縁色: o.旗縁 });
    }
  }
  /* ---- 得物 ---- */
  const 得 = 姿.得;
  if (得.槍) 槍を置く(C, 得.槍, o, 奥(世(得.槍.握)) + (姿.構 > 0.5 ? 0.035 : 姿.騎 ? 0.03 : -0.012));
  if (得.弓) {
    const { 握, 上, 前 } = 得.弓, 半 = 1.05, 弧 = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8 * 2 - 1; 弧.push(add(握, add(mul(上, u * 半), mul(前, -u * u * 0.16)))); }
    C.線(弧, 0.022, css([96, 60, 34], 1), { dz: 0.02 });
    C.線(得.弓.弦 ? [弧[0], 得.弓.弦, 弧[8]] : [弧[0], 弧[8]], 0.006, "rgba(236,232,220,0.85)", { dz: 0.015 });
    if (得.弓.弦 && 得.弓.引 > 0.2) C.線([得.弓.弦, add(得.弓.弦, mul(前, 0.86))], 0.01, css([200, 186, 150], 1), { dz: 0.03 });
  }
  if (得.筒) {
    C.肢(得.筒.a, 得.筒.b, 0.028, 0.017, [44, 40, 40], { 艶: 60, dz: 0.03, 最小: 0.9 });
    C.肢(得.筒.a, lerp3(得.筒.a, 得.筒.b, 0.42), 0.034, 0.024, [112, 78, 46], { dz: 0.025, 影: false, 最小: 0.9 });
    if (得.筒.火) { const p = C.写(得.筒.b); C.品.push({ z: 奥(世(得.筒.b)) + 0.2, f: (g) => { const r = px(0.16); const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); gr.addColorStop(0, "rgba(255,246,220,0.95)"); gr.addColorStop(0.5, "rgba(255,206,110,0.7)"); gr.addColorStop(1, "rgba(255,180,80,0)"); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); } }); }
  }
  if (得.采) {                                                   // 采配（柄と白い房）
    const 先 = add(得.采.元, mul(得.采.向, 0.34));
    C.肢(sub(得.采.元, mul(得.采.向, 0.08)), 先, 0.012, 0.012, [40, 30, 22], { 影: false, dz: 0.05, 最小: 0.7 });
    for (let i = 0; i < 5; i++) { const th = i / 5 * TAU + t * 0.9, 垂 = add(先, [Math.cos(th) * 0.08 + Math.sin(t * 2 + i) * 0.015, -0.17, Math.sin(th) * 0.08]);
      C.肢(先, 垂, 0.012, 0.02, [240, 238, 230], { 影: false, dz: 0.06, 最小: 0.8 }); }
  }
  if (得.竿) {                                                   // 馬印の竿と、その先の印
    const { a, b, 向 } = 得.竿;
    if (!o.柄無し) C.肢(a, b, 0.02, 0.016, 馬印の寸.竿色, { 最小: 0.8, z: 奥(世(姿.手R)) + 0.03, 枠外: !!o.焼, 影: !o.焼 });
    if (o.焼) { const aw = 世(a), bw = 世(b); C.竿 = { 世a: aw, 世b: bw, a: C.S0(aw), b: C.S0(bw), 地a: C.地(aw), 地b: C.地(bw) }; }
    else 馬印を置く(C, b, 向, o.馬印 || "長旗", 色, null);
  }
  /* ---- 腰の刀 ---- */
  {
    const 根 = add(姿.胴(0.94), rotY([-0.185, 0, 0.09], 姿.腰回し)), 尻 = add(姿.胴(0.94), rotY([-0.27, -0.13, -0.5], 姿.腰回し)), 柄 = add(姿.胴(0.94), rotY([-0.15, 0.045, 0.3], 姿.腰回し));
    C.肢(根, 尻, 0.02, 0.016, [28, 24, 26], { 艶: 90, 影: false, 最小: 0.7 });
    C.肢(根, 柄, 0.019, 0.017, [100, 84, 62], { 影: false, 最小: 0.7 });
  }
}

/* ---------------------------------------------------------------------------
   馬。姿勢（立ち・常歩・駆歩）と形
     動 … { 相, 歩: 〇〜一, 走: 〇〜一（駆け） }
   --------------------------------------------------------------------------- */
function 馬の姿勢(o) {
  const 鍵 = o.鍵 || 1, t = o.t || 0, 動 = o.動 || {};
  /* 定 … 焼くときの決まった姿。立っているときの小さな動き（首を回す・後ろ脚を休める・首を下げる・尾を振る）は、閑（〇〜三）の四つの形にする */
  const 定 = !!o.定, 閑 = (動.閑 | 0) & 3;
  const 個 = 定 ? 0.5 : hash(鍵, 11), 個2 = 定 ? 0.5 : hash(鍵, 12);
  const 相 = frac(動.相 || 0), w歩 = clamp(動.歩 || 0, 0, 1), 走 = clamp(動.走 || 0, 0, 1) * w歩, 静 = 1 - w歩, φ = 相 * TAU;
  /* 脚の拍。常歩は左後・左前・右後・右前の四拍。駆歩は左後 → 右後と左前 → 右前の三拍 */
  const 拍 = (歩, 駆) => lerp(歩, 駆, 走);
  const 割 = { 左後: 拍(0, 0), 左前: 拍(0.25, 0.24), 右後: 拍(0.5, 0.22), 右前: 拍(0.75, 0.46) };
  const β = lerp(0.62, 0.3, 走), 周長 = 動.周 || lerp(1.36, 3.3, 走), L = clamp(β * 周長, 0.15, 1.02) * w歩, 上げ = lerp(0.1, 0.26, 走) * w歩;
  const 上下 = (走 > 0.5 ? 0.055 * Math.sin(φ - 1.1) : 0.012 * Math.sin(2 * φ)) * w歩 + (定 ? 0 : Math.sin(t * 1.1 + 個 * TAU) * 0.004 * 静);
  const 傾ぎ = (走 > 0.5 ? 0.075 * Math.sin(φ - 2.4) : 0.008 * Math.sin(2 * φ + 1)) * w歩;
  const 体移 = (p) => { const q = rotX([p[0], p[1] - 1.05, p[2] + 0.05], 傾ぎ); return [q[0], q[1] + 1.05 + 上下, q[2] - 0.05]; };
  const 脚 = [];
  for (const [名, k, 前] of [["左後", -1, 0], ["左前", -1, 1], ["右後", 1, 0], ["右前", 1, 1]]) {
    const u = frac(相 + 割[名]);
    /* 離 … 地を離れる間際（踵が上がり、蹄の先で地を押す）と、離れた直後 */
    let gz = 0, gy = 0, 浮 = 0, 離 = 0;
    if (w歩 > 0) {
      if (u < β) { const s = u / β; gz = lerp(0.5, -0.5, s) * L; 離 = sm((s - 0.66) / 0.34) * w歩; }
      else { const s = (u - β) / (1 - β); gz = lerp(-0.5, 0.5, sm(s)) * L; gy = Math.sin(Math.PI * s) * 上げ; 浮 = Math.sin(Math.PI * s) * w歩; 離 = (1 - sm(s / 0.3)) * w歩; }
    }
    const 休め = !前 && k > 0 ? (定 ? (閑 === 2 ? 1 : 0) : sm((Math.sin(t * 0.17 + 個2 * TAU) - 0.55) * 4)) * 静 : 0;       // 立っているとき、ときどき後ろ脚を休める
    if (前) {
      /* 前脚。立てば真っ直ぐ。肩（肩甲骨）が脚と一緒に前後へ振れる */
      const 根 = 体移([k * 0.165, 0.94 - Math.abs(gz) * 0.12, 0.47 + gz * 0.4]), 球 = [k * 0.17, 0.16 + gy + 離 * 0.04, 0.5 + gz + 離 * 0.07];
      const [膝, 球2] = ik(根, 球, 0.44, 0.34, [0, 0.1, 1]);
      脚.push({ 名, k, 前, 根, 節: 膝, 球: 球2, 蹄: add(球2, [0, -0.115 - 離 * 0.04 + 浮 * 0.03, 0.045 - 離 * 0.07 - 浮 * 0.1]), 浮 });
    } else {
      /* 後ろ脚。腿（腰から膝）は足の前後につれて振れ、飛節は後ろへ折れる。管はほぼ真っ直ぐ下りる */
      const 腰 = 体移([k * 0.175, 1.02, -0.58]), θ = lerp(0.62, 0.25 + gz * 1.3, w歩) - 休め * 0.12;
      const 膝 = add(腰, [k * 0.025, -Math.cos(θ) * 0.3, Math.sin(θ) * 0.3]);
      const 球 = [k * 0.18, 0.16 + gy + 離 * 0.05 + 休め * 0.04, -0.68 + gz + 離 * 0.09 + 休め * 0.05];
      const [飛, 球2] = ik(膝, 球, 0.41, 0.33, [0, 0.15, -1]);
      const 蹄 = add(球2, lerp3([0, -0.115 - 離 * 0.05 + 浮 * 0.03, 0.045 - 離 * 0.09 - 浮 * 0.1], [0, -0.15, -0.02], 休め));
      脚.push({ 名, k, 前, 根: 腰, 膝, 節: 飛, 球: 球2, 蹄, 浮 });
    }
  }
  /* 首と頭。歩めば首を振り、駆ければ伸ばす。立てば見回し、ときに首を下げる */
  const 見 = (定 ? [0, 0.3, 0, -0.3][閑] : Math.sin(t * 0.19 + 個 * TAU) * 0.3 * sm((Math.sin(t * 0.09 + 個2 * 7) + 0.2) * 2)) * 静;
  const 頷 = (走 > 0.5 ? 0.1 * Math.sin(φ - 0.6) : 0.05 * Math.sin(2 * φ + 0.4)) * w歩 + (定 ? 0 : Math.sin(t * 0.7 + 個 * 3) * 0.015 * 静);
  const 首角 = lerp(lerp(0.9, 0.72, w歩), 0.52, 走) + 頷 - (定 ? (閑 === 3 ? 0.5 : 0) : sm((Math.sin(t * 0.13 + 個 * 9) - 0.8) * 5)) * 0.25 * 静;   // 水平からの角
  const 首根 = 体移([0, 1.2, 0.56]), 首向 = rotY([0, Math.sin(首角), Math.cos(首角)], 見 * 0.6);
  const 項 = add(首根, mul(首向, 0.66));
  const 頭角 = -lerp(0.95, 0.75, 走) + 頷 * 0.6;
  const 頭向 = rotY([0, Math.sin(頭角), Math.cos(頭角)], 見);
  const 鼻 = add(項, mul(頭向, 0.55));
  const 尾振 = 定 ? [0, 0.1, -0.05, -0.1][閑] * 静 + Math.sin(φ * 2) * 0.05 * w歩
    : Math.sin(t * 1.3 + 個 * TAU) * 0.1 * 静 + Math.sin(φ * 2) * 0.05 * w歩 + (Math.sin(t * 0.37 + 個2 * 5) > 0.93 ? Math.sin(t * 9) * 0.25 * 静 : 0);
  return { 脚, 体移, 首根, 首向, 項, 頭向, 鼻, 見, 尾振, 上下, 傾ぎ, 走, w歩, φ, 個, 個2 };
}

function 馬を置く(C, 馬, o) {
  const 鍵 = o.鍵 || 1, 色 = 色組[o.側] || 色組.P, 役 = o.役 || "", K = C.K, px = (m) => m * K;
  const [体色, 鬣色, 脚先] = 毛色ら[o.毛 != null ? o.毛 : (hash(鍵, 13) * (役 === "将" ? 4 : 毛色ら.length)) | 0];
  const { 世, S } = C, 体移 = 馬.体移, n = 12;
  /* 胴。輪 [前後, 芯の高さ, 横の半径, 縦の半径] */
  const 段 = [[0.68, 1.1, 0.14, 0.19], [0.52, 1.08, 0.232, 0.29], [0.26, 1.05, 0.272, 0.3], [-0.05, 1.04, 0.292, 0.285], [-0.35, 1.07, 0.284, 0.27], [-0.58, 1.1, 0.272, 0.262], [-0.8, 1.1, 0.17, 0.19]];
  const 胴輪 = 段.map(([f, cu, rx, ry]) => { const pts = []; for (let i = 0; i < n; i++) { const th = (i / n) * TAU; pts.push(体移([Math.sin(th) * rx, cu + Math.cos(th) * ry, f])); } return pts; });
  /* 鞍の下の布（切付）。将の馬は家の色の馬鎧を広く掛ける */
  const 将馬 = 役 === "将";
  const 布色 = 将馬 ? 色.旗.map((v) => v * 1.05) : [44, 42, 50];
  const 上か = (k, 幅) => Math.cos(((k + 0.5) / n) * TAU) > 幅;
  C.張る(胴輪, 体色, { 蓋下: 体色, 蓋上: 体色, 艶: 26, 色関: (i, k) => {
    if ((i === 2 || i === 3) && 上か(k, 将馬 ? -0.3 : 0.1)) return 布色;
    if (将馬 && (i === 1 || i === 4) && 上か(k, -0.3)) return 布色.map((v) => v * 0.9);
    return null; }, 後: (g) => {
    if (!C.細か) return;                                         // 胸繋と尻繋（朱の紐）。見える側だけ
    g.strokeStyle = css(朱, 0.9); g.lineWidth = C.細(px(0.018), 0.55); g.lineCap = "round";
    for (const i of [1, 5]) { const r = 胴輪[i], cw = 世(体移([0, 段[i][1], 段[i][0]])); g.beginPath(); let on = false;
      for (let k = 0; k <= n; k++) { const kk = k % n, w = 世(r[kk]);
        if (Math.cos((kk / n) * TAU) < -0.5 || dot(norm(sub(w, cw)), V) < 0.05) { on = false; continue; } const p = S(w); if (on) g.lineTo(p[0], p[1]); else { g.moveTo(p[0], p[1]); on = true; } }
      g.stroke(); }
    g.lineCap = "butt";
  } });
  /* 鞍（前輪と後輪） */
  for (const [f, 高] of [[0.27, 0.11], [-0.19, 0.13]]) {
    const pts = []; for (let i = -3; i <= 3; i++) { const th = i / 3 * 0.95; pts.push(体移([Math.sin(th) * 0.2, 1.3 + Math.cos(th) * 高, f])); }
    C.線(pts, 0.05, css(将馬 ? 金 : 黒漆, 将馬 ? 0.95 : 1.5), { dz: 0.06 });
  }
  /* 脚 */
  for (const L of 馬.脚) {
    if (L.前) { C.肢(L.根, L.節, 0.085, 0.05, 体色, { 奥比: 0.6 }); C.肢(L.節, L.球, 0.045, 0.036, 混(体色, 脚先, 0.7)); }
    else { C.肢(L.根, L.膝, 0.14, 0.09, 体色, { 影: false, dz: -0.05 }); C.肢(L.膝, L.節, 0.085, 0.048, 体色); C.肢(L.節, L.球, 0.045, 0.036, 混(体色, 脚先, 0.7)); }
    C.肢(L.球, L.蹄, 0.04, 0.05, [34, 30, 28], { 角: true });
  }
  /* 首とたてがみ */
  {
    const d = 馬.首向, 根 = 馬.首根, 項 = 馬.項, 反 = norm(cross(d, [1, 0, 0]));
    const 輪ら = [縦輪(add(根, mul(d, -0.1)), d, 0.17, 0.27, n, 0), 縦輪(add(lerp3(根, 項, 0.5), mul(反, -0.02)), d, 0.115, 0.18, n, 馬.見 * 0.3), 縦輪(項, d, 0.085, 0.125, n, 馬.見 * 0.6)];
    C.張る(輪ら, 体色, { 艶: 24, dz: 0.02 });
    const 背 = (u) => add(lerp3(根, 項, u), mul(反, -(lerp(0.27, 0.125, u) + 0.01)));
    for (let i = 0; i < 4; i++) { const a = 背(0.08 + i * 0.23), b = 背(0.08 + (i + 1) * 0.23), 垂 = [-0.05, -0.1, 0];
      C.板([a, b, add(b, 垂), add(a, 垂)], 鬣色, { dz: 0.05, 影: false, 縁: true }); }
  }
  /* 頭 */
  {
    const d = 馬.頭向, 項 = 馬.項, 鼻 = 馬.鼻;
    const 横 = rotY([1, 0, 0], 馬.見), 上 = norm(cross(d, 横));
    const 輪ら = [縦輪(add(項, mul(d, -0.06)), d, 0.1, 0.136, 10, 馬.見), 縦輪(lerp3(項, 鼻, 0.38), d, 0.106, 0.14, 10, 馬.見), 縦輪(lerp3(項, 鼻, 0.8), d, 0.07, 0.084, 10, 馬.見), 縦輪(鼻, d, 0.06, 0.068, 10, 馬.見)];
    C.張る(輪ら, 体色, { 艶: 24, 蓋上: 混(体色, [40, 34, 32], 0.6), 蓋下: 体色, dz: 0.05, 色関: (i) => (i === 2 ? 混(体色, [44, 38, 36], 0.45) : null), 後: (g) => {
      if (!C.極) return;
      for (const k of [-1, 1]) { const ew = 世(add(lerp3(項, 鼻, 0.3), add(mul(横, k * 0.092), mul(上, -0.03)))), cw = 世(lerp3(項, 鼻, 0.3)); if (dot(norm(sub(ew, cw)), V) < 0.15) continue;
        const p = S(ew); g.fillStyle = "rgba(14,10,8,0.9)"; g.beginPath(); g.arc(p[0], p[1], C.細(px(0.016), 0.6), 0, TAU); g.fill(); }
    } });
    for (const k of [-1, 1]) { const 根 = add(add(項, mul(d, -0.02)), add(mul(横, k * 0.06), mul(上, -0.1)));   // 耳
      C.板([add(根, mul(横, 0.03)), add(根, mul(横, -0.03)), add(根, add(mul(上, -0.12), mul(d, -0.03)))], 混(体色, 鬣色, 0.4), { dz: 0.09, 影: false }); }
    C.板([add(項, mul(上, -0.125)), add(add(項, mul(上, -0.1)), mul(d, 0.16)), add(add(項, mul(上, -0.125)), add(mul(d, 0.1), mul(横, 0.05)))], 鬣色, { dz: 0.1, 影: false });   // 前髪
    if (C.細か) {                                               // 面繋と手綱
      const 口 = lerp3(項, 鼻, 0.82);
      if (C.極) C.線([add(口, mul(横, 0.075)), add(add(lerp3(項, 鼻, 0.25), mul(横, 0.108)), mul(上, -0.02)), add(項, mul(上, -0.136)), add(add(lerp3(項, 鼻, 0.25), mul(横, -0.108)), mul(上, -0.02)), add(口, mul(横, -0.075))], 0.01, css(朱, 0.72), { dz: 0.085 });
      if (o.手綱) for (const k of [-1, 1]) { const a = add(口, mul(横, k * 0.07)), m = lerp3(a, o.手綱, 0.5); C.線([a, [m[0], m[1] - 0.06, m[2]], o.手綱], 0.011, "rgba(40,30,24,0.9)", { dz: 0.06 }); }
    }
  }
  /* 尾 */
  {
    const 根 = 体移([0, 1.2, -0.82]), s = 馬.尾振;
    const p1 = add(根, [s * 0.25, -0.1, -0.15]), p2 = add(根, [s * 0.8, -0.5, -0.2 - 馬.走 * 0.25]), p3 = add(根, [s * 1.2, -0.82 + 馬.走 * 0.2, -0.16 - 馬.走 * 0.45]);
    C.肢(根, p1, 0.05, 0.06, 鬣色); C.肢(p1, p2, 0.06, 0.075, 鬣色); C.肢(p2, p3, 0.075, 0.03, 鬣色);
  }
  /* 将の馬の房（厚総） */
  if (将馬 && C.細か) for (const k of [-1, 1]) for (const f of [0.5, 0.2, -0.1, -0.4]) {
    const a = 体移([k * 0.3, 0.95, f]); C.肢(a, add(a, [k * 0.02, -0.13, 0]), 0.018, 0.026, 朱, { 影: false, dz: 0.06, 最小: 0.7 }); }
}

/* ---------------------------------------------------------------------------
   兵の部品を作る（描く前の下ごしらえ）。返す場 C の 品（奥から描く部品）と 影（地に落ちる影の多角形）を使う
     o … { x, y（足もとの筆の所）, K（一m の筆の幅）, 画（筆の一の画面の画素）, a（向き）, 型（yari・yumi・teppo・kiba）,
            役（組頭・馬廻・将・旗持）, 側, 動, 倒（倒れの進み 〇〜一）, 鍵, t, 丈, 幅, 癖, 指物, 太, 頭倍 }
   --------------------------------------------------------------------------- */
export function 兵の部品(o) {
  const C = 場(o);
  const 騎 = o.型 === "kiba" || o.役 === "将" || o.役 === "旗持" || o.役 === "馬廻" || o.役 === "組頭";
  const 丈 = o.丈 || 1, 幅 = (o.幅 || 1) * (o.体幅 || 1);
  const 拡 = (p) => [p[0] * 幅, p[1] * 丈, p[2] * (0.5 + 0.5 * 幅)];
  if (o.倒 != null && o.倒 > 0) {
    /* 倒れる。膝が抜け、腕の力が抜け、得物は手を離れて別に倒れる */
    const 向き = (o.定 ? 0 : (hash(o.鍵 || 1, 7) - 0.5) * 2.2) + Math.PI + (o.倒向 || 0), 進 = clamp(o.倒, 0, 1);
    const 構0 = (o.動 && o.動.構) || 0;
    const 姿 = 人の姿勢({ ...o, 騎: false, 役: "", 型: o.型 === "kiba" ? "yari" : o.型, 動: { ...(o.動 || {}), 歩: 0, 構: 構0 * (1 - sm(進 / 0.2)), 突: -1 } });
    const 力 = sm(進 / 0.35);
    姿.手R = lerp3(姿.手R, add(姿.肩R, [0.3, 0.15, -0.2]), 力); 姿.手L = lerp3(姿.手L, add(姿.肩L, [-0.34, 0.05, -0.1]), 力);
    姿.肘R = ik(姿.肩R, 姿.手R, 0.29, 0.26, [0.6, -0.4, -0.6])[0]; 姿.肘L = ik(姿.肩L, 姿.手L, 0.29, 0.26, [-0.6, -0.4, -0.6])[0];
    const 槍 = 姿.得.槍; 姿.得 = { 槍: null, 弓: 姿.得.弓, 筒: 姿.得.筒, 采: null, 竿: null };
    const 体倒 = 倒れの移し(進, 向き);
    C.移 = (p) => 体倒(拡(p));
    人を着せる(C, 姿, { ...o, 役: "", 焼: false });               // 倒れた者の指物は体と一緒に倒れる（絵に焼き込む）
    if (槍) { const 槍倒 = 倒れの移し(clamp(進 * 1.25 - 0.06, 0, 1), 向き + 0.9 + (o.定 ? 0.5 : hash(o.鍵 || 1, 8)) * 1.2); C.移 = (p) => 槍倒(拡(p)); 槍を置く(C, 槍, o, null); }
    C.移 = null;
    return C;
  }
  if (騎) {
    const 馬 = 馬の姿勢(o), 姿 = 人の姿勢({ ...o, 騎: true });
    const 乗 = (p) => { const q = 拡(p); return 馬.体移([q[0], q[1] + 0.5, q[2] + 0.04]); };
    馬を置く(C, 馬, { ...o, 手綱: 乗(姿.手L) });
    C.移 = 乗;
    人を着せる(C, 姿, { ...o, 癖: o.癖 == null ? 3 : o.癖 });
    C.移 = null;
    return 頭を分ける(C, o);
  }
  C.移 = 拡;
  人を着せる(C, 人の姿勢(o), o);
  C.移 = null;
  return 頭を分ける(C, o);
}
/* 焼くとき、頭（顔・髷・被り物）を体の絵と分ける（rittai_fuda.js）。被り物の違う兵が、体の絵を共に使えるようにする。
     o.頭 … "無" は体だけ（首までと、頭の影は残す）、"只" は頭だけを残す。指定が無ければ分けない */
function 頭を分ける(C, o) {
  if (!o.頭 || !C.首) return C;
  const [i0, i1] = C.首.域;
  if (o.頭 === "只") { C.品 = C.品.slice(i0, i1); C.影.length = 0; C.槍 = null; C.指 = null; C.竿 = null; }
  else C.品.splice(i0, i1 - i0);
  return C;
}

/* 背の指物の旗だけ（竿の先を原点に吊る）。盤では、焼いた体の絵の上に、はためきのコマ（波 〇〜一）を替えながら重ねる。
     o … { K, 画, a（兵の向き＋肩の回し）, 側, 波 } */
export function 指物の部品(o) {
  const C = 場({ ...o, x: 0, y: 0, 影: false }), 色 = 色組[o.側] || 色組.P;
  旗を置く(C, [0, 0, 0], [0, -1, 0], [1, 0, 0], 指物の寸.幅, 指物の寸.丈, 色.旗, { 位: (o.波 || 0) * TAU, 輪: true, 紋r: 0.07, 強: 0.05 });
  return C;
}
/* 馬印だけ（竿の先を原点に）。長旗は旗持の向きで、金の扇と金の唐傘は向きによらず一つの絵（扇は面をこちらへ向ける）。
     o … { K, 画, a, 側, 形, 波 } */
export function 馬印の部品(o) {
  const 旗か = o.形 !== "金の扇" && o.形 !== "金の唐傘";
  const C = 場({ ...o, x: 0, y: 0, 影: false, a: 旗か ? o.a : -Math.PI / 2 });
  馬印を置く(C, [0, 0, 0], 竿の向き, o.形, 色組[o.側] || 色組.P, o.波 || 0);
  return C;
}

/* 影を一つの道にまとめる（向きをそろえて重ねるので、重なっても濃くならない） */
export function 影を道へ(path, 影ら) {
  for (const pts of 影ら) {
    let 面 = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; 面 += p[0] * q[1] - q[0] * p[1]; }
    if (Math.abs(面) < 1e-9) continue;
    if (面 > 0) { path.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]); }
    else { const m = pts.length - 1; path.moveTo(pts[m][0], pts[m][1]); for (let i = m - 1; i >= 0; i--) path.lineTo(pts[i][0], pts[i][1]); }
    path.closePath();
  }
}
export function 影を塗る(g, 影ら, 濃さ = 0.3) {
  if (!影ら.length) return;
  const path = new Path2D(); 影を道へ(path, 影ら);
  g.save(); g.globalAlpha *= 濃さ; g.fillStyle = "rgb(20,26,14)"; g.fill(path, "nonzero"); g.restore();
}
export function 部品を描く(g, C) { C.品.sort((p, q) => p.z - q.z); for (const p of C.品) p.f(g); }
/* 一人を描く（影も一緒に。見本の頁用） */
export function 兵を描く(g, o) {
  const C = 兵の部品(o);
  if (o.影 !== false) 影を塗る(g, C.影, o.影の濃さ == null ? 0.3 : o.影の濃さ);
  部品を描く(g, C);
  return C;
}
