/* 【試作】城の区（曲輪の地・石垣・堀）を GPU で描く。
   いまの城の地は、区ぜんたいを一枚に焼いて引き伸ばすので、寄ると石垣が煉瓦のように滲む。ここでは盤の縄張り（m.layers・堀・土橋）の際を
   そのまま網の折れ目にして、段・石垣・堀の岸を折れ目どおりに立てる。当たりの理（壁・堀・門）には触れない。 */
import { FIELD } from "./field.js";
import { 区の丈, 野の丈, 区の効き, 視, 斜め } from "./naname.js";
import { 城の場, 城の地を焼く } from "./shinga.js";
const 平滑 = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function 城の網を張る(m, 区, 区k) {
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(区.w * 区k)); c.height = Math.max(1, Math.round(区.h * 区k));
  { const it = 城の地を焼く(c.getContext("2d"), m, 区k, 区, true); while (!it.next().done) { /* 一息 */ } }
  /* 土橋の上は、焼きでは堀の色のままなので土の色に塗り直す */
  { const g = c.getContext("2d"); g.fillStyle = "rgb(196,178,146)"; for (const q of 城の場.土橋) g.fillRect((q.x0 - 区.x0) * 区k, (q.y0 - 区.y0) * 区k, (q.x1 - q.x0) * 区k, (q.y1 - q.y0) * 区k); }
  const 場 = 城の場, t = m.t, L = 斜め.持ち上げ, o0 = m.layers[0], band = m.moat.band, 空 = 場.空堀, ob = o0.masu + t + 8;
  const 郭ら = m.layers.map((l) => ({ x: m.cx + (l.ox || 0), y: m.cy + (l.oy || 0), hw: l.hw + t, hh: l.hh + t }));
  const 外 = { x: m.cx, y: m.cy, hw: o0.hw + t + ob + band, hh: o0.hh + t + ob + band }, 内 = { x: 外.x, y: 外.y, hw: 外.hw - band, hh: 外.hh - band };
  const 隔 = (x, y, r) => { const dx = Math.abs(x - r.x) - r.hw, dy = Math.abs(y - r.y) - r.hh; return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)); };
  const 土橋か = (x, y) => 場.土橋.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1);
  const 堀か = (x, y) => 隔(x, y, 外) < 0 && 隔(x, y, 内) > 0 && !土橋か(x, y);
  const 丈 = (x, y) => { const n = 野の丈(x, y), w = Math.max(区の効き(x, y), 1 - 平滑(0, 90, 隔(x, y, 外))); return n + (区の丈(x, y) - n) * w; };
  /* 折れ目。[所, 手前へ何歩で測るか, 先へ何歩で測るか]（焼きの高さは一升ぶん滲んでいるので、際から離して測る） */
  const s1 = 場.単 * 1.7 + 0.4, 切 = Math.max(4, Math.min(band * 0.34, 22) + 1.5), 際X = [], 際Y = [];
  for (const r of 郭ら) { 際X.push([r.x - r.hw, s1, s1], [r.x + r.hw, s1, s1]); 際Y.push([r.y - r.hh, s1, s1], [r.y + r.hh, s1, s1]); }
  際X.push([外.x - 外.hw, 3, 切], [外.x + 外.hw, 切, 3], [内.x - 内.hw, 切, 3], [内.x + 内.hw, 3, 切]); 際Y.push([外.y - 外.hh, 3, 切], [外.y + 外.hh, 切, 3], [内.y - 内.hh, 切, 3], [内.y + 内.hh, 3, 切]);
  for (const q of 場.土橋) { if (q.x1 - q.x0 > q.y1 - q.y0) 際X.push([q.x0, s1, s1], [q.x1, s1, s1]); else 際Y.push([q.y0, s1, s1], [q.y1, s1, s1]); }
  const 筋を立てる = (際, a, b) => { 際.sort((p, q) => p[0] - q[0]); const 並 = []; for (const [e, d0, d1] of 際) if (e > a + 1 && e < b - 1) 並.push([e - 0.04, e - d0], [e + 0.04, e + d1]);
    const n = Math.ceil((b - a) / 13); for (let i = 0; i <= n; i++) { const v = a + (b - a) * i / n; if (際.some(([e]) => Math.abs(e - v) < 2.4)) continue; let s = v; for (const [e, d0, d1] of 際) { if (v < e && v > e - d0) s = Math.min(s, e - d0); else if (v > e && v < e + d1) s = Math.max(s, e + d1); } 並.push([v, s]); }
    並.sort((p, q) => p[0] - q[0]); return 並; };
  const X = 筋を立てる(際X, 区.x0, 区.x0 + 区.w), Y = 筋を立てる(際Y, 区.y0, 区.y0 + 区.h), nx = X.length, ny = Y.length;
  const Z = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) Z[j * nx + i] = 丈(X[i][1], Y[j][1]) * L;
  const 水下 = 13 * L;                                     // 水面は岸の地から十三歩（盤の高さ）下
  const 地v = new Float32Array(nx * ny * 3), 地i = [], 壁v = [], 壁i = []; let 壁n = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = (j * nx + i) * 3; 地v[a] = X[i][0]; 地v[a + 1] = Y[j][0]; 地v[a + 2] = Z[j * nx + i]; }
  const 隅まで = (v, r軸, 半) => 半 - Math.abs(v - r軸);
  const 壁を立てる = (px, py, qx, qy, nX, nY, zh0, zh1, zl0, zl1, u0, u1, 種, 隅0, 隅1) => { /* p→q … 際に沿う二点、n … 低い側への向き */
    const [ax, ay] = 視(0, 0), [bx, by] = 視(nX, nY), vx = bx - ax, vy = by - ay; if (vy < -0.5) return;               // 奥を向いた面は見えない
    const H0 = zh0 - zl0, H1 = zh1 - zl1, 勾 = 種 === 1 ? 0.62 : 0.17, b0 = Math.min(種 === 1 ? 14 : 5.5, H0 * 勾), b1 = Math.min(種 === 1 ? 14 : 5.5, H1 * 勾), 明 = vy > 0.5 ? 0.92 : vx < 0 ? 1.12 : 0.66;
    壁v.push(px, py, zh0, u0, H0, H0, 種, 隅0, 明, qx, qy, zh1, u1, H1, H1, 種, 隅1, 明, px + nX * b0, py + nY * b0, zl0, u0, 0, H0, 種, 隅0, 明, qx + nX * b1, qy + nY * b1, zl1, u1, 0, H1, 種, 隅1, 明);
    壁i.push(壁n, 壁n + 2, 壁n + 1, 壁n + 1, 壁n + 2, 壁n + 3); 壁n += 4; };
  /* その折れ目に、ほんとうに段があるか（門の坂の口と、堀の外まで延びた土橋の筋には壁を立てない） */
  const 段か = (横, x, y) => { for (let i = 0; i < 郭ら.length; i++) { const r = 郭ら[i], l = m.layers[i]; if (横 ? Math.abs(Math.abs(y - r.y) - r.hh) < 0.3 && Math.abs(x - r.x) <= r.hw + 0.1 : Math.abs(Math.abs(x - r.x) - r.hw) < 0.3 && Math.abs(y - r.y) <= r.hh + 0.1) { const 面 = 横 ? (y > r.y ? "S" : "N") : (x > r.x ? "E" : "W"), u = 横 ? x - r.x : y - r.y; if (!l.gates.some((g) => g.face === 面 && Math.abs(u - g.off) < g.w / 2 + 3)) return true; } }
    const 近 = 横 ? [[x, y - 4], [x, y + 4]] : [[x - 4, y], [x + 4, y]]; return 堀か(...近[0]) !== 堀か(...近[1]); };
  const 面の仕立て = (x, y, zh, zl) => 堀か(x, y) ? (空 ? [zl, 1] : [zh - 水下, 0]) : [zl, 0];
  const 隅の所 = (x, y, 横) => { let 良 = 1e3; for (const r of [...郭ら, 外, 内]) { if (横 ? Math.abs(Math.abs(y - r.y) - r.hh) < 1 : Math.abs(Math.abs(x - r.x) - r.hw) < 1) { const d = 横 ? 隅まで(x, r.x, r.hw) : 隅まで(y, r.y, r.hh); if (d > -1 && d < 良) 良 = Math.max(0, d); } } return 良; };
  for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, 縦際 = X[i + 1][0] - X[i][0] < 0.2, 横際 = Y[j + 1][0] - Y[j][0] < 0.2; if (縦際 && 横際) continue;
    if (横際) { const d0 = Z[a] - Z[a + nx], d1 = Z[a + 1] - Z[a + nx + 1]; if (Math.max(Math.abs(d0), Math.abs(d1)) > 1.1 && 段か(true, (X[i][0] + X[i + 1][0]) / 2, Y[j][0] + 0.04)) { const 上高 = d0 + d1 > 0, y = Y[j][0] + 0.04, 向 = 上高 ? 1 : -1, xm = (X[i][0] + X[i + 1][0]) / 2; if (d0 * d1 < 0) continue;
      const zh0 = 上高 ? Z[a] : Z[a + nx], zh1 = 上高 ? Z[a + 1] : Z[a + nx + 1], [zl0, 種] = 面の仕立て(xm, y + 向 * 6, zh0, 上高 ? Z[a + nx] : Z[a]), [zl1] = 面の仕立て(xm, y + 向 * 6, zh1, 上高 ? Z[a + nx + 1] : Z[a + 1]);
      壁を立てる(X[i][0], y, X[i + 1][0], y, 0, 向, zh0, zh1, zl0, zl1, X[i][0], X[i + 1][0], 種, 隅の所(X[i][0], y, true), 隅の所(X[i + 1][0], y, true)); continue; } }
    if (縦際) { const d0 = Z[a] - Z[a + 1], d1 = Z[a + nx] - Z[a + nx + 1]; if (Math.max(Math.abs(d0), Math.abs(d1)) > 1.1 && 段か(false, X[i][0] + 0.04, (Y[j][0] + Y[j + 1][0]) / 2)) { const 左高 = d0 + d1 > 0, x = X[i][0] + 0.04, 向 = 左高 ? 1 : -1, ym = (Y[j][0] + Y[j + 1][0]) / 2; if (d0 * d1 < 0) continue;
      const zh0 = 左高 ? Z[a] : Z[a + 1], zh1 = 左高 ? Z[a + nx] : Z[a + nx + 1], [zl0, 種] = 面の仕立て(x + 向 * 6, ym, zh0, 左高 ? Z[a + 1] : Z[a]), [zl1] = 面の仕立て(x + 向 * 6, ym, zh1, 左高 ? Z[a + nx + 1] : Z[a + nx]);
      壁を立てる(x, Y[j][0], x, Y[j + 1][0], 向, 0, zh0, zh1, zl0, zl1, Y[j][0], Y[j + 1][0], 種, 隅の所(x, Y[j][0], false), 隅の所(x, Y[j + 1][0], false)); continue; } }
    地i.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
  }
  /* 堀の水。四方の帯を、土橋の所で切って張る */
  const 水v = [], 水i = []; let 水n = 0;
  if (!空) { const 岸z = (x, y, nX, nY) => { const a = 丈(x + nX * (band / 2 + 4), y + nY * (band / 2 + 4)), b = 丈(x - nX * (band / 2 + 4), y - nY * (band / 2 + 4)); return Math.min(a, b) * L - 水下; };
    const 帯 = (横, 芯, a, b) => { let 切れ = [[a, b]]; for (const q of 場.土橋) { const 当 = 横 ? q.y0 < 芯 && q.y1 > 芯 : q.x0 < 芯 && q.x1 > 芯; if (!当) continue; const [p0, p1] = 横 ? [q.x0, q.x1] : [q.y0, q.y1]; 切れ = 切れ.flatMap(([u, v]) => (p1 <= u || p0 >= v ? [[u, v]] : [[u, Math.min(v, p0)], [Math.max(u, p1), v]].filter(([x, y]) => y - x > 0.5))); }
      for (const [u0, u1] of 切れ) { const n = Math.max(1, Math.ceil((u1 - u0) / 24)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, 内へ = (v, c, h) => Math.max(c - h + 8, Math.min(c + h - 8, v)), z = 横 ? 岸z(内へ(u, 内.x, 内.hw), 芯, 0, 1) : 岸z(芯, 内へ(u, 内.y, 内.hh), 1, 0); for (const s of [-1, 1]) { const w = s * (band / 2 + 1.5); 水v.push(横 ? u : 芯 + w, 横 ? 芯 + w : u, z, u, w, band / 2 + 9, -1); } if (i) 水i.push(水n - 2, 水n - 1, 水n, 水n, 水n - 1, 水n + 1); 水n += 2; } } };
    帯(true, 外.y - 外.hh + band / 2, 外.x - 外.hw, 外.x + 外.hw); 帯(true, 外.y + 外.hh - band / 2, 外.x - 外.hw, 外.x + 外.hw); 帯(false, 外.x - 外.hw + band / 2, 外.y - 外.hh + band, 外.y + 外.hh - band); 帯(false, 外.x + 外.hw - band / 2, 外.y - 外.hh + band, 外.y + 外.hh - band); }
  /* 類の画。赤＝林　緑＝砂の地　青＝区の画を使う度 */
  const n2 = 1024, k2 = document.createElement("canvas"); k2.width = k2.height = n2; { const q = k2.getContext("2d"), im = q.createImageData(n2, n2), d = im.data; for (let y = 0; y < n2; y++) for (let x = 0; x < n2; x++) { const i = (y * n2 + x) * 4, j = Math.min(場.gh - 1, ((y + 0.5) / n2 * 場.gh) | 0) * 場.gw + Math.min(場.gw - 1, ((x + 0.5) / n2 * 場.gw) | 0);
      d[i] = 場.林[j] * 255; d[i + 1] = Math.min(1, 場.郭[j]) * 255; d[i + 2] = Math.min(1, Math.max(場.郭[j], 場.堀域[j], 場.岸[j] * 0.9, 場.道度[j])) * 255; d[i + 3] = 255; } q.putImageData(im, 0, 0); }
  const 木 = 場.木.map(([x, y, r]) => ({ x, y, 丈: Math.max(8, Math.min(15, r * 2.2)), 種: ((x * 7 + y * 3) | 0) % 3 === 0 ? 1 : 2 })); { let s = 77; const R = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; for (let y = 区.y0 + 6; y < 区.y0 + 区.h; y += 11) for (let x = 区.x0 + 6; x < 区.x0 + 区.w; x += 11) { const px = x + (R() - 0.5) * 9, py = y + (R() - 0.5) * 9, j = Math.min(場.gh - 1, ((py - 区.y0) / 場.単) | 0) * 場.gw + Math.min(場.gw - 1, ((px - 区.x0) / 場.単) | 0); if (場.林[j] > 0.3 && Math.hypot(px - m.域.x, py - m.域.y) < m.域.r * 0.97) 木.push({ x: px, y: py, 丈: 12 * (0.75 + R() * 0.5), 種: R() < 0.45 ? 0 : R() < 0.4 ? 1 : 2 }); } }
  return { 画: c, 類: k2, 地v, 地i: new Uint16Array(地i), 壁v: new Float32Array(壁v), 壁i: new Uint16Array(壁i), 水v: new Float32Array(水v), 水i: new Uint16Array(水i), 頂: [nx, ny], 木, 円: [m.域.x, m.域.y, m.域.r], 外: [外.x, 外.y, 外.hw, 外.hh], 区 };
}
