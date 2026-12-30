/* 折れ線の曲輪（GDD 9.3）。

   遊ぶ人の申し出：「調べられる限りリアルな縄張りを採用し、わからないところは現在の城の形でいいと思います。」

   城攻めの縄張り（castleMap.js）は、もとは入れ子の四角であった。実際の縄張りの分かる城では、曲輪の輪郭を折れ線で持つ
   （分からない城は、これまでの四角のまま。四角の道は一歩も変えない）。ここには、折れ線の輪郭の幾何だけを置く。

     輪郭 … { 点, 辺, 枠, … }。点は城の芯からの所（盤の右が x、下が y。一歩が一）。見た目で時計回りに揃える
     隔   … 輪郭からの隔たり。内なら負、外なら正
     最寄り … 輪郭の上のいちばん近い所と、そこから外へ向かう向き
     外の道 … 輪郭から決まった隔たりだけ離れた、ぐるりの道（堀の外の岸に沿って回るときに使う）

   隔ては毎刻、組と兵の数だけ引くので、八歩四方の升ごとに、いちばん近くなりうる辺だけを控えておく（引かれた升だけを量る）。
   輪郭は戦のあいだ変わらない。盤を写すとき（castleMap.js 盤を写す）は、写さずに同じものを指す */

const 升 = 8, 半 = 升 * Math.SQRT1_2, 縁 = 420;

/* 点の並びから輪郭を作る。重なった点を除き、向きを揃える */
export function 輪郭を作る(元) {
  let 点 = 元.map((p) => [+p[0], +p[1]]);
  点 = 点.filter((p, i) => { const q = 点[(i + 1) % 点.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.4; });
  let 面 = 0; 点.forEach((p, i) => { const q = 点[(i + 1) % 点.length]; 面 += p[0] * q[1] - q[0] * p[1]; });
  if (面 < 0) 点.reverse();
  const n = 点.length, 辺 = [], 始 = [0]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const a = 点[i], b = 点[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    辺.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], ux, uy, nx: uy, ny: -ux, L });      // n … 外向き（時計回りなので、進む向きの左）
    始.push(始[i] + L);
    x0 = Math.min(x0, a[0]); y0 = Math.min(y0, a[1]); x1 = Math.max(x1, a[0]); y1 = Math.max(y1, a[1]);
  }
  const X0 = Math.floor(x0 - 縁), Y0 = Math.floor(y0 - 縁), w = Math.ceil((x1 + 縁 - X0) / 升), h = Math.ceil((y1 + 縁 - Y0) / 升);
  return { 点, 辺, 始, 周: 始[n], 面: Math.abs(面) / 2, 枠: [x0, y0, x1, y1], 格: { X0, Y0, w, h, 升: new Array(w * h) } };
}

const 辺まで2 = (e, x, y) => {
  const dx = x - e.ax, dy = y - e.ay, t = dx * e.ux + dy * e.uy;
  if (t <= 0) return dx * dx + dy * dy;
  if (t >= e.L) { const p = x - e.bx, q = y - e.by; return p * p + q * q; }
  const s = dx * e.nx + dy * e.ny;
  return s * s;
};
/* 偶奇で内か外かを判じる（内なら真） */
const 内か0 = (辺, x, y) => {
  let 内 = false;
  for (let i = 0; i < 辺.length; i++) { const e = 辺[i]; if ((e.ay > y) !== (e.by > y) && x < e.ax + (y - e.ay) * (e.bx - e.ax) / (e.by - e.ay)) 内 = !内; }
  return 内;
};
/* 升ひとつを量る。候 … その升の中のどの所からも、いちばん近い辺になりうる辺。側 … 升がまるごと内なら −1、外なら 1、跨るなら 0 */
function 升を量る(形, i, j) {
  const { 辺, 格 } = 形, cx = 格.X0 + (i + 0.5) * 升, cy = 格.Y0 + (j + 0.5) * 升, D = new Float64Array(辺.length);
  let 近 = Infinity;
  for (let k = 0; k < 辺.length; k++) { D[k] = Math.sqrt(辺まで2(辺[k], cx, cy)); if (D[k] < 近) 近 = D[k]; }
  const 候 = []; for (let k = 0; k < 辺.length; k++) if (D[k] <= 近 + 半 * 2) 候.push(k);
  const 側 = 近 > 半 ? (内か0(辺, cx, cy) ? -1 : 1) : 0;
  return (格.升[j * 格.w + i] = { 候, 側 });
}
const 升を引く = (形, x, y) => {
  const 格 = 形.格, i = Math.floor((x - 格.X0) / 升), j = Math.floor((y - 格.Y0) / 升);
  if (i < 0 || j < 0 || i >= 格.w || j >= 格.h) return null;
  return 格.升[j * 格.w + i] || 升を量る(形, i, j);
};

/* 輪郭からの隔たり（内なら負） */
export function 隔(形, x, y) {
  const { 辺 } = 形, s = 升を引く(形, x, y);
  let 良 = Infinity;
  if (!s) { for (let k = 0; k < 辺.length; k++) { const d = 辺まで2(辺[k], x, y); if (d < 良) 良 = d; } return Math.sqrt(良); }      // 控えの外（四百二十歩より遠い）は、必ず外
  const 候 = s.候;
  for (let k = 0; k < 候.length; k++) { const d = 辺まで2(辺[候[k]], x, y); if (d < 良) 良 = d; }
  const d = Math.sqrt(良);
  return s.側 ? s.側 * d : 内か0(辺, x, y) ? -d : d;
}

/* 輪郭の上の、いちばん近い所。{ d（内なら負）, x, y（輪郭の上）, nx, ny（そこから外への向き）, 辺, 道（輪郭に沿う道のり） } */
export function 最寄り(形, x, y) {
  const { 辺, 始 } = 形, s = 升を引く(形, x, y), 候 = s ? s.候 : null, n = 候 ? 候.length : 辺.length;
  let 良 = Infinity, k0 = 0;
  for (let q = 0; q < n; q++) { const k = 候 ? 候[q] : q, d = 辺まで2(辺[k], x, y); if (d < 良) { 良 = d; k0 = k; } }
  const e = 辺[k0], t = Math.max(0, Math.min(e.L, (x - e.ax) * e.ux + (y - e.ay) * e.uy)), px = e.ax + e.ux * t, py = e.ay + e.uy * t;
  const 内 = s && s.側 ? s.側 < 0 : 内か0(辺, x, y), d = Math.sqrt(良), 符 = 内 ? -1 : 1;
  /* 角にいちばん近いときは角からの向き、辺の中ほどなら辺の外向き */
  const 角 = t <= 1e-6 || t >= e.L - 1e-6, [nx, ny] = 角 && d > 0.3 ? [符 * (x - px) / d, 符 * (y - py) / d] : [e.nx, e.ny];
  return { d: 符 * d, x: px, y: py, nx, ny, 辺: k0, 道: 始[k0] + t };
}

/* 輪郭から D 歩はなれたぐるりの点（D が負なら内）。間 歩ごとに、輪郭の辺から外向きに出した点と、出っ張った角を回る点のうち、
   ほかの辺に近づきすぎないもの（隔たりが D を割らないもの）を、輪郭の順に並べる。{ x, y, nx, ny, 道 } */
export function ぐるり(形, D, 間 = 24) {
  const { 辺, 始 } = 形, n = 辺.length, 出 = [], 良 = (x, y) => (D >= 0 ? 隔(形, x, y) >= D - 0.6 : 隔(形, x, y) <= D + 0.6);
  for (let i = 0; i < n; i++) {
    const e = 辺[i], 前 = 辺[(i + n - 1) % n], 曲 = Math.atan2(前.ux * e.uy - 前.uy * e.ux, 前.ux * e.ux + 前.uy * e.uy);      // 正なら（時計回りに）出っ張った角
    if (曲 * D > 0) {
      const m = Math.max(1, Math.ceil(Math.abs(曲 * D) / 間)), a0 = Math.atan2(前.ny, 前.nx);
      for (let k = 0; k <= m; k++) { const a = a0 + 曲 * k / m, nx = Math.cos(a), ny = Math.sin(a), x = e.ax + nx * D, y = e.ay + ny * D; if (良(x, y)) 出.push({ x, y, nx, ny, 道: 始[i] }); }
    }
    const m = Math.max(1, Math.ceil(e.L / 間));
    for (let k = 曲 * D > 0 ? 1 : 0; k < m; k++) { const t = e.L * k / m, x = e.ax + e.ux * t + e.nx * D, y = e.ay + e.uy * t + e.ny * D; if (良(x, y)) 出.push({ x, y, nx: e.nx, ny: e.ny, 道: 始[i] + t }); }
  }
  return 出;
}

/* 輪郭どうしが重なる辺か（内の曲輪の塀が、外の曲輪の塀と同じ崖の上に立つ所）。a から b までのどの所でも、輪 の縁から 幅 のうちなら真 */
export function 縁に沿うか(形, ax, ay, bx, by, 幅 = 2) {
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 10));
  for (let k = 0; k <= n; k++) if (Math.abs(隔(形, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) > 幅) return false;
  return true;
}

/* 門の軸。所 … 塀の線の上の門の真ん中、外 … 塀から外への向き。u は塀に沿う隔たり、v は塀から外への隔たり（塀の内の面が 半）。
   castleMap.js の axisOf が四角の輪の軸と同じ形で返す */
export const 軸の半 = 100;
export function 門の軸を作る([x, y], [vx, vy]) {
  const L = Math.hypot(vx, vy), Vx = vx / L, Vy = vy / L, 縦 = Math.abs(Vy) >= Math.abs(Vx);
  return { 斜: true, ux: Vy, uy: -Vx, vx: Vx, vy: Vy, half: 軸の半, ox: x - Vx * 軸の半, oy: y - Vy * 軸の半, along: 縦 ? "x" : "y", sgn: (縦 ? Vy : Vx) >= 0 ? 1 : -1 };
}
/* 門の軸から、いちばん近い面の名（盤の下 S・上 N・右 E・左 W） */
export const 軸の面 = (a) => (a.along === "x" ? (a.sgn > 0 ? "S" : "N") : a.sgn > 0 ? "E" : "W");
/* 門の軸の座標（u, v）と、城の芯からの所（x, y） */
export const 軸へ = (a, dx, dy) => { const ex = dx - a.ox, ey = dy - a.oy; return { u: ex * a.ux + ey * a.uy, v: ex * a.vx + ey * a.vy }; };
export const 軸から = (a, u, v) => ({ x: a.ox + a.ux * u + a.vx * v, y: a.oy + a.uy * u + a.vy * v });

/* 輪郭に、門の前の張り出し（枡形の立つ台）を合わせた輪郭。堀の内の際は、これを外へ広げた線になる。
   張ら … { a（門の軸）, u0, u1, 深 }。張り出しは、門のある辺より広くてもよい（となりの辺の上や、出っ張った角の外まで、そのまま張り出す） */
export const 沈み = 12;      // 張り出しの四角を、塀の内へ沈める深さ（わずかに曲がる塀とのあいだに、細い隙間を残さない）
export function 張り出しを足す(形, 張ら) {
  let 点 = 形.点;
  張ら.forEach((q, j) => { const c = (u, v) => { const p = 軸から(q.a, u, q.a.half + v); return [p.x, p.y]; }, 深 = q.深 + j * 0.11, 底 = -沈み - j * 0.13; 点 = 合わせる(点, 時計回り([c(q.u0, 底), c(q.u0, 深), c(q.u1, 深), c(q.u1, 底)])); });      // 同じ塀に並ぶ二つの門の張り出しは、縁がぴたり重なると交わりが求まらない。ごくわずかに変える
  return 輪郭を作る(点);
}
const 面積2 = (点) => { let 面 = 0; for (let i = 0; i < 点.length; i++) { const p = 点[i], q = 点[(i + 1) % 点.length]; 面 += p[0] * q[1] - q[0] * p[1]; } return 面; }, 時計回り = (点) => (面積2(点) < 0 ? 点.slice().reverse() : 点);
const 点の内か = (点, [x, y]) => { let 内 = false; for (let i = 0, j = 点.length - 1; i < 点.length; j = i++) { const a = 点[i], b = 点[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) 内 = !内; } return 内; };
/* 二つの輪郭（どちらも時計回り。Q は出っ張りだけの形）を合わせた、外まわりの点。交わる所ごとに、外を通るほうへ乗り換えて一周する。
   入り隅をまたいで中に穴が残るときは、いちばん大きな一周（外まわり）を取る */
function 合わせる(P, Q) {
  const 交 = [];
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], rx = b[0] - a[0], ry = b[1] - a[1]; Q.forEach((c, j) => { const d = Q[(j + 1) % Q.length], sx = d[0] - c[0], sy = d[1] - c[1], 外 = rx * sy - ry * sx; if (Math.abs(外) < 1e-9) return; const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / 外, s = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / 外; if (t > 0 && t < 1 && s > 0 && s < 1) 交.push({ i, t, j, s, p: [a[0] + rx * t, a[1] + ry * t] }); }); });
  if (!交.length) return P;
  const 列 = (S, k, t) => S.flatMap((p, i) => [{ p, i }, ...交.filter((c) => c[k] === i).sort((a, b) => a[t] - b[t])]), A = 列(P, "i", "t"), B = 列(Q, "j", "s"), 済 = new Set(); let 良 = P, 広 = 0;
  A.forEach((始, k0) => {
    if (始.t != null || 済.has(始) || 点の内か(Q, 始.p)) return;
    const 出 = []; let 今 = A, k = k0;
    for (let n = 0; n < 2 * (A.length + B.length); n++) { const q = 今[k]; 出.push(q.p); 済.add(q); if (q.t != null) { 今 = 今 === A ? B : A; k = 今.indexOf(q); } k = (k + 1) % 今.length; if (今 === A && k === k0) break; }
    const 面 = 面積2(出); if (面 > 広) { 広 = 面; 良 = 出; }
  });
  return 良;
}
