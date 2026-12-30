/* 城の地形。城攻めの盤（battle/castleMap.js）の縄張りを、城ごとの実際の土地（tools/chizu2/shiro.py が作る元。一歩が五十センチ）の上に載せる。

   遊ぶ人の申し出：「城攻めのマップは今までと変わりがありません。こちらも合戦モード同様、リアルに作り変えていきたいです。」

   縄張り（曲輪・門・塀・堀・矢倉の所と大きさ）は、これまでの城攻めのまま、一歩も変えない。変えるのは、その下とまわりの土地である。
   城の縄張りは四角の入れ子で、実際の城跡より大きい。土地はその下で次のように整える（どれも見え方のためで、記録によるものではない）。

     山   … 縄張りの内の高低を、曲輪が載るように縮める（もとの四割五分まで）。本丸は、いちばん高い所で平らにする
     段   … 塀の線ごとに一段ずつ上がる。門の所は、枡形の内から門の奥まで坂にする
     堀   … 水堀は水平。堀の通る所の高低が大きい城は、水を張れないので空堀として描く
     水   … 城のすぐそばの海・湖・川は、軍勢が堀の外を回れるように、陸に直すか、外へ寄せる
     道   … 街道は堀の手前で切り、大手から順に、門の土橋へつなぎ直す
     木   … 城のまわりは伐り開き、草と低い柴とまばらな松だけにする

   値はすべて仮 */
import { clamp, mix, sm } from "./gl.js";
import { 揺らぎ } from "./buhin.js";
import { 折の形, 折の隔たり, 折の元を整える, 折の門先, 折の段を付ける, 折を開く, 折の道 } from "./nawagata.js";      // 折れ線の縄張りの城（battle/nawabari.js）。四角の城とは、下の手の頭で分かれる

/* 芯のまわりの四角（半幅 hw・半高 hh）の縁からの隔たり。内なら負 */
export const 矩の隔たり = (x, y, hw, hh) => { const a = Math.abs(x) - hw, b = Math.abs(y) - hh; return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };
/* 門の軸（castleMap.js axisOf・toUV と同じ）。u は塀に沿う座標、v は塀から外への隔たり（曲輪の芯から） */
const 門のuv = (l, g, dx, dy) => { const ex = dx - l.x, ey = dy - l.y; return g.face === "S" ? [ex, ey, l.hh] : g.face === "N" ? [ex, -ey, l.hh] : g.face === "E" ? [ey, ex, l.hw] : [ey, -ex, l.hw]; };
const 門から = (l, g, u, v) => (g.face === "S" ? [l.x + u, l.y + v] : g.face === "N" ? [l.x + u, l.y - v] : g.face === "E" ? [l.x + v, l.y + u] : [l.x - v, l.y + u]);

/* 縄張りから、地形と絵の要る寸法を写す。所はすべて縄張りの芯（m.cx, m.cy）から。開 … 門の土橋と枡形の開き口のまん中（castleMap.js gateOpenU） */
export function 城の形(m, 開き口) {
  if (m.折) return 折の形(m, 開き口);
  const t = m.t, o = m.layers[0], 出 = o.masu + t + 8, 幅 = m.moat.band, 門を = (g) => ({ 元: g, face: g.face, off: g.off, w: g.w, masu: g.masu || 0, open: g.open, 開: 開き口(g) });
  const 段差 = m.layers.map((_, i) => (i === 0 ? (m.坂 >= 1 ? 18 : m.坂 > 0 ? 16 : 14) : i === m.layers.length - 1 ? 25 : 18)), 段上 = []; 段差.reduce((a, d, i) => (段上[i] = a + d), 0);
  const 出城 = m.出城 ? { x: m.出城.ox, y: m.出城.oy, hw: m.出城.hw, hh: m.出城.hh, 堀: m.出城.堀, 口: m.出城.口, 上: 11, 門: m.出城.gates.map(門を) } : null;
  return { m, x: m.cx, y: m.cy, t, 坂: m.坂, 域r: m.域 ? m.域.r : 0, 出, 幅, 内: [o.hw + t + 出, o.hh + t + 出], 外: [o.hw + t + 出 + 幅, o.hh + t + 出 + 幅], 空堀: !!m.moat.空堀, 段差, 段上, 出城,
    層: m.layers.map((l, i) => ({ 名: l.name, i, x: l.ox || 0, y: l.oy || 0, hw: l.hw, hh: l.hh, 上: 段上[i], 下: i ? 段上[i - 1] : 0, 門: l.gates.map(門を) })) };
}
/* 城の堀（と出城の堀）の外の際からの隔たり。x・y は芯から */
export const 城の隔たり = (形, x, y) => { if (形.折) return 折の隔たり(形, x, y); const d = 矩の隔たり(x, y, 形.外[0], 形.外[1]), q = 形.出城; return q ? Math.min(d, 矩の隔たり(x - q.x, y - q.y, q.hw + 形.t + q.堀, q.hh + 形.t + q.堀)) : d; };

export const 並べて = (L, p) => { const a = Float32Array.from(L).sort(); return a.length ? a[clamp(Math.floor(p * (a.length - 1)), 0, a.length - 1)] : 0; };
export function ならす(V, w, h, r, n) { let a = Float32Array.from(V); const b = new Float32Array(V.length), k = 1 / (2 * r + 1); for (let q = 0; q < n; q++) {
  for (let j = 0; j < h; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * w + clamp(i, 0, w - 1)]; for (let i = 0; i < w; i++) { b[j * w + i] = s * k; s += a[j * w + Math.min(w - 1, i + r + 1)] - a[j * w + Math.max(0, i - r)]; } }
  for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[clamp(j, 0, h - 1) * w + i]; for (let j = 0; j < h; j++) { a[j * w + i] = s * k; s += b[Math.min(h - 1, j + r + 1) * w + i] - b[Math.max(0, j - r) * w + i]; } } } return a; }

/* ---- 元を整える。解いたばかりの層（jitsu.js 実を起こす）を書き換え、川・道・村を城に合わせて直した元を返す ---- */
export function 城の元を整える(元, 層, 形) {
  if (形.折) return 折の元を整える(元, 層, 形);
  const { x: cx, y: cy } = 形, 板 = 層.板, { w, h, s } = 板, N = w * h, 自 = new Float32Array(N), 隔 = new Float32Array(N), 隔て = (x, y) => 城の隔たり(形, x - cx, y - cy);
  for (let o = 0; o < N; o++) { 自[o] = 板.V[o] * 板.刻; 隔[o] = 隔て((o % w) * s, ((o / w) | 0) * s); }
  /* ---- 水。堀の外を軍勢が回れるだけの幅（百八十歩）を陸に直す ---- */
  const 陸幅 = 180, 元の水 = 層.水; if (層.水) { const L = 層.水, V = Uint8Array.from(L.V), 濡 = []; for (let o = 0; o < V.length; o++) if (V[o]) 濡.push(Math.max(0, 自[Math.min(N - 1, o)])); const 面 = 並べて(濡, 0.5);
    for (let o = 0; o < V.length; o++) { if (!V[o]) continue; const d = 隔て((o % L.w) * L.s, ((o / L.w) | 0) * L.s); if (d < 陸幅) { V[o] = 0; if (o < N) 自[o] = Math.max(自[o], 面 + 3 + 3 * clamp(1 - d / 陸幅, 0, 1)); } } 層.水 = { ...L, V }; }

  /* ---- 高さ ---- */
  const 均 = ならす(自, w, h, 3, 2), 本 = 形.層[形.層.length - 1], 本隔 = (o) => 矩の隔たり((o % w) * s - cx - 本.x, ((o / w) | 0) * s - cy - 本.y, 本.hw, 本.hh), 内升 = [], 輪升 = [], 本升 = [];
  for (let o = 0; o < N; o++) { if (隔[o] < 0) 内升.push(o); if (Math.abs(隔[o] + 形.幅 / 2) < 30) 輪升.push(o); if (本隔(o) < 0) 本升.push(o); }
  const 拾う = (V, L) => L.map((o) => V[o]), 平均 = (V, L) => L.reduce((a, o) => a + V[o], 0) / Math.max(1, L.length), 低 = 並べて(拾う(均, 内升), 0.12), 高 = Math.max(平均(均, 本升), 並べて(拾う(均, 内升), 0.95)), 起 = 高 - 低;
  const 最大 = 形.坂 >= 1 ? 240 : 形.坂 > 0 ? 130 : 60, 最小 = 形.坂 >= 1 ? 90 : 形.坂 > 0 ? 34 : 4, κ = 起 > 最大 ? Math.max(0.45, 最大 / 起) : 1, 据 = 並べて(拾う(均, 内升), 0.4), 台 = Float32Array.from(均, (v) => 据 + κ * (v - 据));
  /* 本丸が、まわりより最小の丈だけ高くなるように、足りなければ丘を足す */
  const 足り = 最小 - (平均(台, 本升) - 並べて(拾う(台, 輪升), 0.5)), 裾 = Math.max(260, Math.min(形.外[0], 形.外[1]) * 0.8); if (足り > 0) for (let o = 0; o < N; o++) { const d = 本隔(o); if (d < 裾) 台[o] += 足り * (1 - sm(0, 裾, Math.max(0, d))); }
  const 頂 = 平均(台, 本升); for (let o = 0; o < N; o++) { const d = 本隔(o); if (d < 200) 台[o] = mix(台[o], 頂, 0.92 * (1 - sm(12, 200, Math.max(0, d)))); }
  /* 堀の水は水平。堀の通る所の高低が大きい城は、空堀として描く */
  const 輪値 = 拾う(台, 輪升), 輪差 = 並べて(輪値, 0.94) - 並べて(輪値, 0.06), 水堀 = !形.空堀 && 輪差 <= 30, 岸 = 並べて(輪値, 0.45);
  if (水堀) for (let o = 0; o < N; o++) { const d = 隔[o] + 形.幅 / 2, k = d >= 0 ? 1 - sm(60, 230, d) : 1 - sm(50, 200, -d); if (k > 0) 台[o] = mix(台[o], 岸, k); }
  /* まわりの土地へ、なだらかに戻す */
  const 差 = 並べて(輪升.map((o) => Math.abs(台[o] - 均[o])), 0.92), 戻 = clamp(差 / 0.3, 160, 560), 出 = new Float32Array(N); for (let o = 0; o < N; o++) 出[o] = 隔[o] > 70 + 戻 ? 自[o] : mix(台[o], 自[o], sm(70, 70 + 戻, 隔[o]));
  const 読む = (V) => (x, y) => { const a = clamp(x / s, 0, w - 1.001), b = clamp(y / s, 0, h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * w + i; return (V[o] * (1 - u) + V[o + 1] * u) * (1 - v) + (V[o + w] * (1 - u) + V[o + w + 1] * u) * v; };
  const 川の筋 = 川を外へ(元.川, 形, 読む(自), 読む(台), 水まで(元の水), 水まで(層.水)); 裾と川(出, 自, 隔, 板, 川の筋, 70 + 戻); const 川 = 先細り(本流へ(川の筋.川, 水まで(層.水)), 元.FW, 元.FH, 水まで(層.水));
  層.板 = { ...板, V: 出, 刻: 1 };

  /* ---- 森。堀の外、百三十歩までは伐る（その先の山の斜面は、起こしたあとで、まばらな松と柴にする。城を開く） ---- */
  { const L = 層.林, V = Uint8Array.from(L.V); for (let o = 0; o < V.length; o++) if (V[o] && 隔て((o % L.w) * L.s, ((o / L.w) | 0) * L.s) < 130) V[o] = 0; 層.林 = { ...L, V }; }

  const 高さ = 読む(出);
  const 水か = (x, y) => { const L = 層.水; return !!L && !!L.V[clamp(Math.round(y / L.s), 0, L.h - 1) * L.w + clamp(Math.round(x / L.s), 0, L.w - 1)]; };
  const 村 = 元.村.filter((v) => Math.hypot(v.x - cx, v.y - cy) > 形.域r + v.r + 120 && 隔て(v.x, v.y) > v.r + 260);
  const 道 = 道をつなぐ(元, 形, 川, 高さ, 水か, 隔て);
  return { ...元, 川, 村, 道, 城の道: 道.城, 城の地: { 水堀, 岸, 頂, 低, κ, 輪差, 戻, 足り: Math.max(0, 足り), 川の隔: 川の筋.隔 } };
}

/* 城の堀の外の際（出城も含めた四角）から 隔 歩はなれた、角の丸い輪。所(t) … 道のり t の所 [x, y, 外への向きの x, y]、道のり(p) … p にいちばん近い所の道のり */
function 外の輪(形, 隔) {
  const { x: cx, y: cy } = 形, q = 形.出城, hw = 形.外[0], 上 = 形.外[1], 下 = Math.max(上, q ? q.y + q.hh + 形.t + q.堀 : 0), W = hw * 2, H = 上 + 下, 弧 = 隔 * Math.PI / 2, 周 = 2 * (W + H) + 4 * 弧;
  const 辺 = [[W, -hw, -上, 1, 0, 0, -1], [H, hw, -上, 0, 1, 1, 0], [W, hw, 下, -1, 0, 0, 1], [H, -hw, 下, 0, -1, -1, 0]];
  const 所 = (t) => { t = ((t % 周) + 周) % 周; for (const [L, x0, y0, ux, uy, nx, ny] of 辺) { if (t <= L) return [cx + x0 + ux * t + nx * 隔, cy + y0 + uy * t + ny * 隔, nx, ny]; t -= L; if (t <= 弧) { const c = Math.cos(t / 隔), n = Math.sin(t / 隔), a = nx * c + ux * n, b = ny * c + uy * n; return [cx + x0 + ux * L + a * 隔, cy + y0 + uy * L + b * 隔, a, b]; } t -= 弧; } return 所(0); };
  const 道のり = ([px, py]) => { const x = px - cx, y = py - cy, p = x - clamp(x, -hw, hw), r = y - clamp(y, -上, 下);
    if (!p && !r) { const d = [y + 上, hw - x, 下 - y, x + hw], k = d.indexOf(Math.min(...d)); return k === 0 ? x + hw : k === 1 ? W + 弧 + y + 上 : k === 2 ? W + H + 2 * 弧 + hw - x : 2 * W + H + 3 * 弧 + 下 - y; }
    if (!p) return r < 0 ? x + hw : W + H + 2 * 弧 + hw - x; if (!r) return p > 0 ? W + 弧 + y + 上 : 2 * W + H + 3 * 弧 + 下 - y;
    return p > 0 ? (r < 0 ? W + Math.atan2(p, -r) * 隔 : W + 弧 + H + Math.atan2(r, p) * 隔) : r > 0 ? 2 * W + H + 2 * 弧 + Math.atan2(-p, r) * 隔 : 2 * W + 2 * H + 3 * 弧 + Math.atan2(-r, -p) * 隔; };
  return { 周, 所, 道のり, 内か: (p) => 矩の隔たり(p[0] - cx, p[1] - cy - (下 - 上) / 2, hw, H / 2) < 隔 };
}

/* 海や湖の升（層.水）のうち、p から 限 歩のうちでいちばん近いもの。返す { d, 所 } */
export const 水まで = (L) => (p, 限) => { if (!L || !L.V) return null; let 良 = null; const i0 = Math.max(0, Math.floor((p[0] - 限) / L.s)), i1 = Math.min(L.w - 1, Math.ceil((p[0] + 限) / L.s)), j0 = Math.max(0, Math.floor((p[1] - 限) / L.s)), j1 = Math.min(L.h - 1, Math.ceil((p[1] + 限) / L.s)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (L.V[j * L.w + i]) { const d = Math.hypot(i * L.s - p[0], j * L.s - p[1]); if (d <= 限 && (!良 || d < 良.d)) 良 = { d, 所: [i * L.s, j * L.s] }; } return 良; };

/* 川の筋が城の堀のまわりに入るところを、堀から離れた輪に沿って回す。もとの川が城の芯のどちら側を通っていたかで、回る向きを決める。水の位は、
   もとの続きのまま（入る所から出る所へ、なだらかに）。回した川どうしは、同じ輪の上で一つに合わさる（幅の広い川を先に通し、あとの川はそこへ
   注ぎ、離れる所からまた流れ出る）。城の内で湧く川と、城の内で尽きる川は、その先を捨てる。ただし、ほかの川に注ぐ川（そこから分かれる川）は
   輪の上でその川へ、海や湖に注ぐ川は輪に沿って水ぎわまでつなぐ。元の支流は、本流の少し手前（およそ百歩）で終わっているので、先に本流まで延ばす。
   離す隔たりは百十歩から六百歩まで試し、城側の斜面が急になりすぎず、対岸の山も深く切り通さずにすむ所を、城ごとに一つ選ぶ
   （近くを回すと、高い城の足もとに、堀に沿った深い溝ができた）。返す 回 … 回した点を一とした印 */
const 離れ = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/* 筋 P の上で、p にいちばん近い所。返す { d, q: [x, y, 位] } */
const 筋へ = (P, p) => { let 良 = { d: 1e9, q: null }; for (let k = 0; k + 1 < P.length; k++) { const [ax, ay, aw] = P[k], [bx, by, bw] = P[k + 1], dx = bx - ax, dy = by - ay, t = clamp(((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(p[0] - ax - dx * t, p[1] - ay - dy * t); if (d < 良.d) 良 = { d, q: [ax + dx * t, ay + dy * t, mix(aw, bw, t)] }; } return 良; };
/* 元の支流は、本流の少し手前（およそ百歩）で終わっている。海や湖に注がない川の末を、百八十歩のうちにあるほかの川まで延ばす */
export const 本流へ = (川ら, 水) => 川ら.map((r) => { const p = r.点[r.点.length - 1]; if (水(p, 40)) return r; let 良 = null; for (const o of 川ら) if (o !== r) { const q = 筋へ(o.点, p), v = q.d - o.幅 / 2; if (v < 180 && (!良 || v < 良.v)) 良 = { ...q, v }; } return 良 && 良.d > 1 ? { ...r, 点: [...r.点, [良.q[0], 良.q[1], Math.min(p[2], 良.q[2])]] } : r; });
/* 折れ線を、六十歩（または、刻 歩）より粗くない点に刻む */
const 細かく = (点, 刻 = 60) => { const P = []; for (let i = 0; i < 点.length; i++) { const a = 点[i], b = 点[i + 1]; P.push(a); if (b) { const n = Math.floor(離れ(a, b) / 刻); for (let k = 1; k < n; k++) P.push([0, 1, 2].map((m) => mix(a[m], b[m], k / n))); } } return P; };
/* 幅を変えるために切り分けた川の、継ぎ目の印（始・末）。継ぎ目は川の端ではないので、盤の外へ延ばさない（jitsu.js 先へ延ばす） */
const 継ぐ = (ら) => ら.map((r, i) => { const 元 = r.継 || [0, 0]; return { ...r, 継: [i ? 1 : 元[0], i < ら.length - 1 ? 1 : 元[1]] }; });
/* 陸の中ほどから始まる広い川は、六歩の細さで始めて、下るにつれて広げる（一歩につき〇.〇九歩。十二歩広がるごとに切れを分ける） */
export const 先細り = (川ら, W, H, 水) => 川ら.flatMap((r) => { const p = r.点[0]; if (r.幅 <= 12 || p[0] < 60 || p[1] < 60 || p[0] > W - 60 || p[1] > H - 60 || 水(p, 60) || 川ら.some((o) => o !== r && 筋へ(o.点, p).d < o.幅 / 2 + 30)) return [r];
  const P = 細かく(r.点), 出 = []; let 始 = 0, d = 0, 幅 = 6; for (let k = 1; k < P.length && 幅 < r.幅; k++) { d += 離れ(P[k - 1], P[k]); const w = 6 + d * 0.09; if (w < 幅 + 12 && k < P.length - 1) continue; 出.push({ ...r, 名: `${r.名}の先${出.length + 1}`, 幅: Math.min(r.幅, Math.round(幅)), 河原: 0, 点: P.slice(始, k + 1) }); 始 = k; 幅 = w; }
  return 継ぐ(始 < P.length - 1 ? [...出, { ...r, 点: P.slice(始) }] : 出); });
/* 広い川が、それより狭い川に突き当たって終わるときは、合流の手前で少しずつ狭める（広いまま丸く終わって見えないように。元の幅は川の格から決めたもので、合流の先のほうが狭いことがある）。
   hirano.js 平野を読む が、曲がりをつけたあとの筋（川ら。元の筋は 元ら の同じ番）にかける。曲がりで離れた端は、相手の川の上へ寄せ直す */
export const 合流を細める = (川ら, 元ら, W, H, 水の層) => { const 水 = 水まで(水の層); return 川ら.flatMap((r, k) => { const p = 元ら[k].点[元ら[k].点.length - 1]; if (r.幅 < 14 || r.点.length < 4 || p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H || (r.継 && r.継[1]) || 水(p, 60)) return [r];
  const 触 = [...元ら.keys()].filter((m) => m !== k && 元ら[m].点.length > 1 && 筋へ(元ら[m].点, p).d < 元ら[m].幅 / 2 + 30); if (!触.length || 触.some((m) => 元ら[m].幅 * 1.25 >= r.幅)) return [r];
  const Q = r.点.map((q) => q.slice()).reverse(), { q } = 触.map((m) => 筋へ(川ら[m].点, Q[0])).sort((a, b) => a.d - b.d)[0], dx = q[0] - Q[0][0], dy = q[1] - Q[0][1]; for (let m = 0; m < 7 && m < Q.length; m++) { const t = 1 - sm(0, 7, m); Q[m][0] += dx * t; Q[m][1] += dy * t; }
  const 全 = Q.reduce((s, q, i) => s + (i ? 離れ(q, Q[i - 1]) : 0), 0), 的 = Math.max(6, ...触.map((m) => 元ら[m].幅)), 長 = Math.min(全 / 2, Math.max(200, (r.幅 - 的) * 6)), 出 = []; let 終 = 1, 始 = 0, d = 0, 幅 = 的;
  for (let 走 = 離れ(Q[0], Q[1]); 終 < Q.length - 1 && 走 < 長; 終++) 走 += 離れ(Q[終], Q[終 + 1]); const P = [...細かく(Q.slice(0, 終 + 1), 20), ...Q.slice(終 + 1)];      // 狭める所だけを細かく刻む
  for (let i = 1; i < P.length - 1 && d < 長; i++) { d += 離れ(P[i - 1], P[i]); const w = mix(的, r.幅, Math.min(1, d / 長)); if (w < 幅 + Math.max(3, r.幅 * 0.04) && d < 長) continue; 出.push({ ...r, 名: `${r.名}の末${出.length + 1}`, 幅: Math.round(幅), 河原: Math.round((r.河原 || 0) * 幅 / r.幅), 点: P.slice(始, i + 1).reverse() }); 始 = i; 幅 = w; }
  return 継ぐ([{ ...r, 点: P.slice(始).reverse() }, ...出.reverse()]); }); };

/* 街道ごとの戦場の川（hirano.js 平野を読む）。支流を本流まで延ばし、陸の中ほどから急に始まる広い川は、細く始める */
export const 川を整える = (川ら, W, H, 水の層) => 先細り(本流へ(川ら, 水まで(水の層)), W, H, 水まで(水の層));

function 川を外へ(川ら, 形, 地, 際, 元の水, 今の水) {
  const { x: cx, y: cy } = 形, 相 = (形.外[0] * 7 + 形.外[1] * 13) % 6.283;
  /* 城の近くで、前の末と次の始めが重なる二本は、一本の川にしてから回す */
  const 素 = 本流へ(川ら, 元の水);
  for (let 続 = true; 続;) { 続 = false; for (const a of 素) { const p = a.点[a.点.length - 1], b = 素.find((b) => b !== a && 離れ(p, b.点[0]) < 60 && Math.abs(p[2] - b.点[0][2]) < 3 && Math.abs(a.幅 - b.幅) <= 0.3 * Math.max(a.幅, b.幅) && 城の隔たり(形, p[0] - cx, p[1] - cy) < 700); if (b) { 素[素.indexOf(a)] = { ...a, 点: [...a.点, ...b.点.slice(1)] }; 素.splice(素.indexOf(b), 1); 続 = true; break; } } }
  const 細 = 素.map((r) => ({ r, P: 細かく(r.点) }));
  const 試す = (隔) => {
    const 半 = Math.max(0, ...細.filter(({ r, P }) => P.some(外の輪(形, 隔 + r.幅 / 2).内か)).map(({ r }) => r.幅 / 2)), 離 = 隔 + 半, 輪 = 外の輪(形, 離), 周 = 輪.周, 振幅 = clamp(隔 * 0.3, 30, 90), 占 = [], 置 = [], 出 = [];
    const 覆う = (t) => 占.some(([a, L]) => (((t - a) % 周) + 周) % 周 <= L), 所 = (t, 淡) => { const [x, y, nx, ny] = 輪.所(t), 振 = 振幅 * 淡 * (0.5 + 0.28 * Math.sin(x / 260 + y / 410 + 相) + 0.22 * Math.sin(y / 170 - x / 230 + 相 * 2)); return [x + nx * 振, y + ny * 振]; };
    const 着く = (t) => { const q = 所(t, 1); let 良 = null; for (const p of 置) { const d = 離れ(p, q); if (!良 || d < 良.d) 良 = { d, p }; } return 良 && 良.d < 260 ? 良.p : null; };
    /* 輪の上の筋（道のり a から L だけ。L は負にもなる）。位は w0 から w1 へ。はじめと終わりの四点で、揺れを淡くする（始淡・末淡） */
    const 筋 = (a, L, w0, w1, 始淡, 末淡) => { const n = Math.max(1, Math.round(Math.abs(L) / 70)); return Array.from({ length: n + 1 }, (_, k) => [...所(a + L * k / n, Math.min(1, 始淡 ? k / 4 : 1, 末淡 ? (n - k) / 4 : 1)), mix(w0, w1, k / n)]); };
    const 端が内 = (P) => 輪.内か(P[0]) || 輪.内か(P[P.length - 1]), 順 = 細.filter(({ P }) => P.some(輪.内か)).sort((a, b) => (端が内(a.P) ? 1 : 0) - (端が内(b.P) ? 1 : 0) || b.r.幅 - a.r.幅), 片ら = new Map();
    for (const { r, P } of 順) {
      const 片 = []; let 点 = [], 印 = []; const 足す = (Q, 印に) => { for (const q of Q) { 点.push(q); 印.push(印に); } }, 閉じる = () => { if (点.length > 2) 片.push({ 点, 印 }); 点 = []; 印 = []; }, 新占 = [];
      for (let i = 0; i < P.length;) {
        if (!輪.内か(P[i])) { 足す([P[i++]], 0); continue; }
        let j = i; while (j < P.length && 輪.内か(P[j])) j++; const 始か = i === 0, 末か = j >= P.length;
        if (始か || 末か) { if (始か && 末か) break; const 端 = 始か ? P[0] : P[P.length - 1], 口 = 始か ? P[j - 1] : P[i], t0 = 輪.道のり(口); let 良 = null;
          let 海 = null; if (元の水(端, 60)) { for (const 向 of [1, -1]) for (let d = 0; d < 周 * 0.6; d += 70) if (今の水(所(t0 + 向 * d, 1), 30)) { if (!良 || d < 良.d) 良 = { 向, d }; break; }      // 輪に沿って、水ぎわまで
            if (良) 海 = []; else { const q = 今の水(端, 2600); if (q) { const 前 = (((輪.道のり(q.所) - t0) % 周) + 周) % 周; 良 = 前 <= 周 / 2 ? { 向: 1, d: 前 } : { 向: -1, d: 周 - 前 }; 海 = [[...q.所, 端[2]]]; } } }      // 水が輪から遠ければ、水にいちばん近い所で輪を離れる
          if (!良 && (元の水(端, 60) || 細.some((o) => o.r !== r && 筋へ(o.P, 端).d < 90))) for (const 向 of [1, -1]) for (let d = 0; d < 周 * 0.6; d += 70) if (覆う(t0 + 向 * d)) { if (!良 || d < 良.d) 良 = { 向, d }; break; }
          const M = 良 && (海 ? [...所(t0 + 良.向 * 良.d, 1), 端[2]] : 着く(t0 + 良.向 * 良.d)); if (M) { const Q = 良.d ? 筋(t0, 良.向 * 良.d, 口[2], M[2], true, false).slice(0, -1) : []; Q.push(M); if (海 && 海.length) Q.push(...細かく([M, ...海]).slice(1)); if (始か) Q.reverse(); 足す(Q, 1); if (良.d > 70) 新占.push(良.向 > 0 ? [t0, 良.d] : [t0 - 良.d, 良.d]); }
          if (末か) 閉じる(); i = j; continue; }
        /* 通り抜ける川 */
        const a = 輪.道のり(P[i]), 前 = (((輪.道のり(P[j - 1]) - a) % 周) + 周) % 周; let 回り = 0, 芯から = 1e9; for (let k = i; k < j; k++) { 芯から = Math.min(芯から, Math.hypot(P[k][0] - cx, P[k][1] - cy)); if (k > i) { let d = Math.atan2(P[k][1] - cy, P[k][0] - cx) - Math.atan2(P[k - 1][1] - cy, P[k - 1][0] - cx); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; 回り += d; } }
        const L = (芯から > 0.25 * Math.min(形.外[0], 形.外[1]) ? 回り > 0 : 前 <= 周 / 2) ? 前 : 前 - 周, n = Math.max(1, Math.round(Math.abs(L) / 70)), 被 = Array.from({ length: n + 1 }, (_, k) => 覆う(a + L * k / n)), w = (k) => mix(P[i][2], P[j - 1][2], k / n);
        for (let k = 0; k <= n;) { let m = k; while (m <= n && 被[m] === 被[k]) m++; if (!被[k]) { const 前M = k ? 着く(a + L * (k - 1) / n) : null, 後M = m <= n ? 着く(a + L * m / n) : null; if (前M) 足す([前M], 1); 足す(筋(a + L * k / n, L * (m - 1 - k) / n, 前M ? 前M[2] : w(k), 後M ? 後M[2] : w(m - 1), !k, m > n), 1); if (後M) { 足す([後M], 1); 閉じる(); } } else { if (!k) { const M = 着く(a); if (M) 足す([M], 1); 閉じる(); } if (m > n) { const M = 着く(a + L); if (M) 足す([M], 1); } } k = m; }
        新占.push(L > 0 ? [a, L] : [a + L, -L]); i = j; }
      閉じる(); 占.push(...新占);
      for (const q of 片) { for (let 度 = 0; 度 < 3; 度++) q.点 = q.点.map((p, k) => (k && k < q.点.length - 1 && (!度 || q.印[k] || q.印[k - 1] || q.印[k + 1]) ? [(q.点[k - 1][0] + p[0] * 2 + q.点[k + 1][0]) / 4, (q.点[k - 1][1] + p[1] * 2 + q.点[k + 1][1]) / 4, p[2]] : p)); q.点.forEach((p, k) => { if (q.印[k]) 置.push(p); }); }
      片ら.set(r, 片); }
    for (const { r } of 細) if (片ら.has(r)) 片ら.get(r).forEach((q, k) => 出.push([{ ...r, 名: k ? `${r.名}の${k + 1}` : r.名, 点: q.点 }, q.印])); else 出.push([r, null]);
    let 費 = 隔 / 100; if (順.length || 隔 <= 110) for (const [r, 印] of 出) for (let k = 0; k < r.点.length; k++) { const p = r.点[k], [x, y, nx, ny] = 輪.所(輪.道のり(p)), ex = x - nx * 離, ey = y - ny * 離, d = Math.hypot(p[0] - ex, p[1] - ey), 長 = k ? 離れ(p, r.点[k - 1]) / 70 : 0; if (d > 650 || !長) continue; 費 += 長 / 12 * (10 * Math.max(0, (際(ex, ey) - p[2]) / (Math.max(30, d - r.幅 / 2) * 0.5) - 0.6) + (印 && 印[k] ? 0.15 * Math.max(0, 地(p[0], p[1]) - p[2] - 5) + 0.4 : 0)); }
    return { 隔, 費, 川: 出.map((q) => q[0]), 回: 出.map((q) => q[1]) }; };
  let 良 = null; for (const 隔 of [110, 150, 200, 260, 330, 410, 500, 600]) { const o = 試す(隔); if (!良 || o.費 < 良.費) 良 = o; } return 良;
}

/* 城山の裾と川。裾は川を越えさせない（川の向こうは、もとの土地のまま）。城の側は、堀の外の道の幅（七十歩）から川の岸まで、まっすぐ下る斜面にする。
   回した川の対岸は、一歩につき〇.四メートルより急に切り立たないように開く（回した所から五百歩かけて、もとの土地へ戻す） */
function 裾と川(出, 自, 隔, 板, { 川, 回 }, 及) {
  const { w, h, s } = 板, N = w * h, 近 = new Float32Array(N).fill(1e9), 位 = new Float32Array(N), 率 = new Float32Array(N), 離 = new Float32Array(N), 堰 = new Uint8Array(N), 広 = 720, 升 = (x, y) => clamp(Math.round(y / s), 0, h - 1) * w + clamp(Math.round(x / s), 0, w - 1); let 有 = false;
  川.forEach((r, 番) => { const P = r.点, 印 = 回[番], 度 = new Float32Array(P.length).fill(1e9); if (印) { let d = 1e9; for (let k = 0; k < P.length; k++) { d = 印[k] ? 0 : k ? d + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]) : 1e9; 度[k] = d; } d = 1e9; for (let k = P.length - 1; k >= 0; k--) { d = 印[k] ? 0 : k < P.length - 1 ? d + Math.hypot(P[k][0] - P[k + 1][0], P[k][1] - P[k + 1][1]) : 1e9; 度[k] = Math.min(度[k], d); } }
    for (let k = 0; k + 1 < P.length; k++) { const [ax, ay, aw] = P[k], [bx, by, bw] = P[k + 1], 隔k = 隔[升((ax + bx) / 2, (ay + by) / 2)]; if (隔k > 及 + 広 && 度[k] > 500) continue; 有 = true; const L = Math.hypot(bx - ax, by - ay), L2 = L * L || 1, m = Math.max(1, Math.ceil(L / s * 3)); for (let q = 0; q <= m; q++) 堰[升(mix(ax, bx, q / m), mix(ay, by, q / m))] = 1;
      for (let j = Math.max(0, Math.ceil((Math.min(ay, by) - 広) / s)); j <= Math.min(h - 1, (Math.max(ay, by) + 広) / s); j++) for (let i = Math.max(0, Math.ceil((Math.min(ax, bx) - 広) / s)); i <= Math.min(w - 1, (Math.max(ax, bx) + 広) / s); i++) { const x = i * s, y = j * s, t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2, 0, 1), d = Math.max(0, Math.hypot(x - mix(ax, bx, t), y - mix(ay, by, t)) - r.幅 / 2), o = j * w + i; if (d < 近[o]) { 近[o] = d; 位[o] = mix(aw, bw, t); 率[o] = 1 - sm(0, 500, mix(度[k], 度[k + 1], t)); 離[o] = 隔[升(mix(ax, bx, t), mix(ay, by, t))] - r.幅 / 2; } } } });
  if (!有) return;
  /* 城から、川を渡らずに行ける升（裾の及ぶ限り） */
  const 岸内 = new Uint8Array(N), 列 = new Int32Array(N); let 頭 = 0, 尾 = 0; for (let o = 0; o < N; o++) if (隔[o] < 0) { 岸内[o] = 1; 列[尾++] = o; }
  while (頭 < 尾) { const o = 列[頭++], i = o % w; for (const k of [i ? o - 1 : -1, i < w - 1 ? o + 1 : -1, o - w, o + w]) if (k >= 0 && k < N && !岸内[k] && !堰[k] && 隔[k] < 及 + 60) { 岸内[k] = 1; 列[尾++] = k; } }
  for (let o = 0; o < N; o++) { if (隔[o] <= 70) continue; const e = 近[o], u = 位[o] + 2; if (!岸内[o] && !堰[o] && 隔[o] < 及 + 60) 出[o] = 自[o]; if (e >= 広) continue;
    if (岸内[o] || 堰[o]) { if (離[o] > 及 && !率[o]) continue; const v = u + e * Math.max(0.3, (出[o] - u) / Math.max(60, 離[o] - 70)); 出[o] = Math.min(出[o], mix(Math.max(自[o], v), v, 率[o])); }
    else if (率[o]) 出[o] = Math.min(出[o], mix(出[o], u + e * 0.4, 率[o])); }
}

/* 道。堀の手前二百二十歩で切り、門の土橋へつなぎ直す。大手の門からは、盤の下の縁（寄せ手の来る側）へ出る道へ。ほかの切り口は、近い門か、先につないだ道へ。
   どの道にもつながらない門からは、近い道へ。四十歩の升で、坂と川と水を避けて引く */
export function 道をつなぐ(元, 形, 川, 高さ, 水か, 隔て) {
  const { x: cx, y: cy } = 形, g = 40, 半 = Math.ceil((Math.max(形.外[0], 形.外[1], 形.出城 ? 形.出城.y + 形.出城.hh + 形.出城.堀 + 40 : 0) + 900) / g), n = 半 * 2 + 1, X = (i) => cx + (i - 半) * g, Y = (j) => cy + (j - 半) * g, N = n * n, 費 = new Float32Array(N), 切 = 220, H = 元.FH, W = 元.FW;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = X(i), y = Y(j), d = 隔て(x, y); 費[j * n + i] = x < 30 || y < 30 || x > W - 30 || y > H - 30 || d < 46 || 水か(x, y) ? 1e9 : 1 + (d < 100 ? 1.2 : 0); }
  for (const r of 川) for (let k = 0; k + 1 < r.点.length; k++) { const [ax, ay] = r.点[k], [bx, by] = r.点[k + 1], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 20)); for (let q = 0; q <= m; q++) { const i = Math.round((mix(ax, bx, q / m) - cx) / g) + 半, j = Math.round((mix(ay, by, q / m) - cy) / g) + 半; if (i >= 0 && j >= 0 && i < n && j < n && 費[j * n + i] < 1e8) 費[j * n + i] = 5 + r.幅 / 12; } }
  const 丈 = new Float32Array(N); for (let o = 0; o < N; o++) 丈[o] = 高さ(X(o % n), Y((o / n) | 0));
  const 升 = (x, y) => clamp(Math.round((y - cy) / g) + 半, 0, n - 1) * n + clamp(Math.round((x - cx) / g) + 半, 0, n - 1), 窓か = (x, y) => Math.abs(x - cx) < 半 * g && Math.abs(y - cy) < 半 * g;
  /* 始の所から広げ、的（升の番 → 足す費え）のうち、いちばん安い所までの筋を返す */
  const 引く = (始, 的) => { const 距 = new Float64Array(N).fill(1e18), 親 = new Int32Array(N).fill(-1), 山 = [], 入 = (o, v) => { 山.push([v, o]); let i = 山.length - 1; while (i) { const p = (i - 1) >> 1; if (山[p][0] <= 山[i][0]) break; [山[p], 山[i]] = [山[i], 山[p]]; i = p; } }, 出す = () => { const t = 山[0], e = 山.pop(); if (山.length) { 山[0] = e; let i = 0; for (;;) { let m = i; const l = i * 2 + 1; if (l < 山.length && 山[l][0] < 山[m][0]) m = l; if (l + 1 < 山.length && 山[l + 1][0] < 山[m][0]) m = l + 1; if (m === i) break; [山[m], 山[i]] = [山[i], 山[m]]; i = m; } } return t; };
    const a = 升(始[0], 始[1]); 距[a] = 0; 入(a, 0); let 良 = -1, 値 = 1e17; while (山.length) { const [v, o] = 出す(); if (v > 距[o]) continue; if (v >= 値) break; if (的.has(o) && v + 的.get(o) < 値) { 値 = v + 的.get(o); 良 = o; } const i = o % n, j = (o / n) | 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const x = i + p, y = j + q; if ((!p && !q) || x < 0 || y < 0 || x >= n || y >= n) continue; const k = y * n + x; if (費[k] > 1e8) continue; const l = (p && q ? 1.4142 : 1) * g, 坂 = Math.abs(丈[k] - 丈[o]) / l, c = v + l * (1 + 6 * 坂 + 60 * 坂 * 坂) * ((費[o] > 1e8 ? 3 : 費[o]) + 費[k]) / 2; if (c < 距[k]) { 距[k] = c; 親[k] = o; 入(k, c); } } }
    if (良 < 0) return null; const P = []; for (let o = 良; o >= 0; o = 親[o]) P.push([X(o % n), Y((o / n) | 0)]); return P.reverse(); };
  const 均 = (P, 回 = 3) => { let a = P; for (let q = 0; q < 回; q++) a = a.map((p, k) => (k && k < a.length - 1 ? [(a[k - 1][0] + p[0] * 2 + a[k + 1][0]) / 4, (a[k - 1][1] + p[1] * 2 + a[k + 1][1]) / 4] : p)); return a; };

  /* 切った残りの道と、その切り口 */
  const 残 = [], 口 = []; for (const r of 元.道) { const P = []; for (let i = 0; i < r.点.length; i++) { const a = r.点[i], b = r.点[i + 1]; P.push([a[0], a[1]]); if (b) { const m = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 50); for (let k = 1; k < m; k++) P.push([mix(a[0], b[0], k / m), mix(a[1], b[1], k / m)]); } }
    /* 城の際を出入りして、両の端とも切り口になった短い切れ端（千二百歩まで）は、どこにもつながらずに残るので捨てる */
    let 今 = [], 頭切 = false; const 閉 = (切れたか) => { if (今.length > 2 && !(頭切 && 切れたか && 今.length * 50 < 1200)) { const 番 = 残.length; 残.push({ ...r, 点: 今 }); if (切れたか) 口.push({ 番, 所: 今[今.length - 1] }); if (頭切 && 切れたか) 口.push({ 番, 所: 今[0] }); } 今 = []; 頭切 = true; }; for (const p of P) { if (隔て(p[0], p[1]) < 切) { if (今.length) 閉(true); 頭切 = true; } else 今.push(p); } 閉(false); }
  /* 切り口から始まる走り（城の内を通り抜けた先）は、切り口が始まりの側にある */
  for (const q of 残) if (隔て(q.点[0][0], q.点[0][1]) < 切 + 60 && !口.some((k) => 残[k.番] === q)) { q.点 = q.点.slice().reverse(); 口.push({ 番: 残.indexOf(q), 所: q.点[q.点.length - 1] }); }
  const 門ら = (形.折 ? 折の門先(形) : 形.層[0].門.map((g) => { const p = (v) => { const [a, b] = 門から(形.層[0], g, g.開, v); return [a + cx, b + cy]; }, 深 = g.face === "S" || g.face === "N" ? 形.外[1] : 形.外[0]; return { g, 大手: g.face === "S", 内: p(深 - 形.幅 - 6), 外: p(深 + 8), 先: p(深 + 62) }; })).sort((a, b) => (b.大手 ? 1 : 0) - (a.大手 ? 1 : 0));
  const 網 = new Map(), なぞる = (P, f) => { for (let i = 0; i + 1 < P.length; i++) { const m = Math.max(1, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 25)); for (let k = 0; k <= m; k++) { const x = mix(P[i][0], P[i + 1][0], k / m), y = mix(P[i][1], P[i + 1][1], k / m); if (窓か(x, y)) f(升(x, y), x, y); } } }, 足す = (P) => なぞる(P, (o) => 網.set(o, 0));
  const つなぎ = [], 近い所 = (P, x, y) => { let 良 = null; for (const Q of P) for (const p of Q) { const d = Math.hypot(p[0] - x, p[1] - y); if (!良 || d < 良.d) 良 = { d, p }; } return 良; };
  /* 城の際で切り取られた道に合わさっていた、ほかの道の端も、切り口として扱う（放っておくと、野の中でぷつりと終わる） */
  残.forEach((q, 番) => { for (const 所 of [q.点[0], q.点[q.点.length - 1]]) { const [x, y] = 所; if (!窓か(x, y) || x < 60 || y < 60 || x > W - 60 || y > H - 60 || 口.some((k) => k.所 === 所) || 残.some((o) => o !== q && 近い所([o.点], x, y).d < 60)) continue; 口.push({ 番, 所 }); } });
  /* 門から的まで引き、土橋の内の口から始まる一本の道にする */
  const 門から引く = (門, 的, 合わせ) => { const P = 引く(門.先, 的); if (!P) return null; const 末 = P[P.length - 1], q = 合わせ && 近い所(合わせ, 末[0], 末[1]), Q = [門.先, ...P.slice(1)]; if (q && q.d < 90) Q.push(q.p); return [門.内, 門.外, ...均([門.先, ...Q.slice(1)], 4)]; };
  /* 大手。盤の下の縁へ出る道の切り口へ */
  const 下へ = (r) => r.点.some((p) => p[1] > H - 60 && Math.abs(p[0] - cx) < 3000), 大手 = 門ら[0]; let 済 = new Set();
  const 口の的 = (L) => { const M = new Map(); for (const k of L) if (窓か(k.所[0], k.所[1])) M.set(升(k.所[0], k.所[1]), 0); return M; };
  const 下口 = 口.filter((k) => 下へ(残[k.番])), 選 = 口の的(下口.length ? 下口 : 口); if (選.size) { const P = 門から引く(大手, 選, 口.map((k) => [k.所])); if (P) { つなぎ.push(P); 足す(P.slice(2)); const 末 = P[P.length - 1]; for (const k of 口) { const 隙 = Math.hypot(k.所[0] - 末[0], k.所[1] - 末[1]), Z = 残[k.番].点; if (隙 >= 90) continue; 済.add(k); if (隙 > 12 && !残.some((o, i) => i !== k.番 && 近い所([o.点], k.所[0], k.所[1]).d < 12)) { if (Z[0] === k.所) Z.unshift(末); else Z.push(末); } 足す(Z); } } }      // 大手の道のすぐ手前で終わる道は、隙を空けずに合わせる
  /* 残りの切り口。門の先か、先につないだ道へ。両の端とも切り口の道は、もう一方の端がつながれば自分も網に入っているので、自分へつないで終わりにしないように外す（すぐ脇を並んで戻ることもさせない） */
  for (const k of 口) { if (済.has(k)) continue; const M = new Map(網), 控 = new Map(); if (口.some((z) => z !== k && z.番 === k.番 && 済.has(z))) なぞる(残[k.番].点, (o, x, y) => { M.delete(o); if (費[o] < 1e8 && !控.has(o) && Math.hypot(x - k.所[0], y - k.所[1]) > 130) { 控.set(o, 費[o]); 費[o] += 14; } });
    for (const q of 門ら) if (!つなぎ.some((P) => P[0] === q.内)) M.set(升(q.先[0], q.先[1]), 0); const P = 窓か(k.所[0], k.所[1]) ? 引く(k.所, M) : null; for (const [o, v] of 控) 費[o] = v; if (P) { const 末 = P[P.length - 1], q = 門ら.find((q) => 升(q.先[0], q.先[1]) === 升(末[0], 末[1]) && !つなぎ.some((Z) => Z[0] === q.内)); const Q = [k.所, ...P.slice(1)];
      if (q) つなぎ.push([q.内, q.外, ...均([q.先, ...Q.slice(0, -1).reverse()], 4)]); else { const 近 = 近い所([...つなぎ.map((Z) => Z.slice(2)), ...残.filter((_, i) => i !== k.番 && [...済].some((z) => z.番 === i)).map((r) => r.点)], 末[0], 末[1]); つなぎ.push(均([...Q, ...(近 && 近.d < 90 ? [近.p] : [])], 4)); } 足す(つなぎ[つなぎ.length - 1].slice(q ? 2 : 0)); } 済.add(k); 足す(残[k.番].点); }
  /* 道の無い門 */
  for (const q of 門ら) { if (つなぎ.some((P) => P[0] === q.内)) continue; const P = 網.size ? 門から引く(q, 網, [...つなぎ.map((Z) => Z.slice(2)), ...残.map((r) => r.点)]) : null; if (P) { つなぎ.push(P); 足す(P.slice(2)); } else つなぎ.push([q.内, q.外, q.先]); }
  /* 両の端とも、どこにもつながらない短い切れ端（四百歩まで）は捨てる（城の芯をずらした城で、もとの芯へ来ていた街道の終わりだけが、城の外に残る） */
  const 切れ端か = (r) => r.点.length * 50 < 450 && [r.点[0], r.点[r.点.length - 1]].every(([x, y]) => { if (x < 60 || y < 60 || x > W - 60 || y > H - 60) return false; const q = 近い所([...つなぎ, ...残.filter((o) => o !== r).map((o) => o.点)], x, y); return !q || q.d > 60; });
  const 出 = [...残.filter((r) => !切れ端か(r)).map((r) => ({ ...r, 点: r.点.filter((_, i, a) => !i || i === a.length - 1 || i % 2 === 0) })), ...つなぎ.filter((P) => P.length > 1).map((P, i) => ({ 名: `城の道${i + 1}`, 幅: i ? 5 : 7, 点: P }))]; 出.城 = つなぎ; return 出;
}

/* ---- 段。土地の高さに足す分（曲輪の高さ・堀の深さ・門の坂）。x・y は芯から ---- */
export function 城の段(形, 水堀) {
  const { t, 層, 内, 外, 出城 } = 形, 深 = 水堀 ? 12 : 15, 奥 = 28;
  const 橋か = (門ら, l, x, y) => { for (const g of 門ら) { const [u, v] = 門のuv(l, g, x, y); if (v > 0 && Math.abs(u - g.開) <= g.w * 0.8) return 1 - sm(g.w * 0.8 - 7, g.w * 0.8, Math.abs(u - g.開)); } return 0; };
  /* 堀だけ … 曲輪の段と坂を除いた高さ（面の向きを量るのに使う。段の崖は石垣や土塁の絵が覆うので、地の陰りには出さない）
     立つ   … 人の立つ高さ。塀のきわでも曲輪の高さのまま（段は石垣と土塁の中で落ちるので、塀の内に立つ者の足が埋まらないように） */
  return (x, y, 堀だけ = false, 立つ = false) => {
    let v = 0;
    if (!堀だけ) for (const l of 層) { const d = 矩の隔たり(x - l.x, y - l.y, l.hw, l.hh); if (d < t) v = 立つ ? (d < 5 ? l.上 : l.下) : mix(l.上, l.下, sm(-4, 4, d));      // 段は塀の線の内寄りで落とす。石垣や土塁の面（shiroe.js）の裏に隠れ、荒い網の地がその前へはみ出さない
      /* 門の坂。枡形の口（外）から、門の奥（内）まで */
      for (const g of l.門) { const [u, q, 半] = 門のuv(l, g, x, y); if (Math.abs(u - g.off) > g.w / 2 + 9) continue; const a = 半 + t + g.masu + t, b = 半 - 奥; if (q > b && q < a) v = mix(l.下, l.上, sm(0, 1, (a - q) / (a - b))); } }
    if (矩の隔たり(x, y, 内[0], 内[1]) > 0) { const 外d = 矩の隔たり(x, y, 外[0], 外[1]); if (外d < 0) { const 掘 = Math.min(1, -外d / 7, 矩の隔たり(x, y, 内[0], 内[1]) / 7); v = -深 * 掘 * (1 - 橋か(層[0].門, 層[0], x, y)); } }
    if (出城) { const X = x - 出城.x, Y = y - 出城.y, d = 矩の隔たり(X, Y, 出城.hw, 出城.hh);
      if (d < t) { if (堀だけ) return 0; v = 立つ ? (d < 5 ? 出城.上 : 0) : mix(出城.上, 0, sm(-4, 4, d)); for (const g of 出城.門) if (Math.abs(X - g.off) < g.w / 2 + 4 && Y > 出城.hh - 24) v = mix(出城.上, 0, sm(出城.hh - 24, 出城.hh + t, Y)); if (Math.abs(X - 出城.口.off) < 出城.口.w / 2 + 3 && Y < -出城.hh + 22) v = mix(出城.上, 0, sm(出城.hh - 22, 出城.hh + t, -Y)); }
      else if (d < t + 出城.堀) { const 掘 = Math.min(1, (d - t) / 7, (t + 出城.堀 - d) / 7), 渡 = (Y > 0 && Math.abs(X - 出城.門[0].off) <= 出城.門[0].w * 0.8) || (Y < 0 && Math.abs(X - 出城.口.off) <= 出城.口.w * 0.8); if (!渡) v = -12 * 掘; } }
    return v; };
}
/* 起こした盤（八歩おき）の、城のところの高さを書き入れる。素 … 引き伸ばしたばかりの、襞も川の掘り込みも無い高さ。川の縁 … 升ごとの、川の岸からの隔たり（川の中は負） */
export function 城の段を付ける(V, 素, gw, gh, s, 形, 地, 川の縁 = null) {
  if (形.折) return 折の段を付ける(V, 素, gw, gh, s, 形, 地, 川の縁);
  const { x: cx, y: cy } = 形, 段 = 城の段(形, 地.水堀), 余 = 150, i0 = Math.max(0, Math.floor((cx - 形.外[0] - 余) / s)), i1 = Math.min(gw - 1, Math.ceil((cx + 形.外[0] + 余) / s)), 下 = Math.max(形.外[1], 形.出城 ? 形.出城.y + 形.出城.hh + 40 + 形.出城.堀 : 0), j0 = Math.max(0, Math.floor((cy - 形.外[1] - 余) / s)), j1 = Math.min(gh - 1, Math.ceil((cy + 下 + 余) / s)), w = i1 - i0 + 1, h = j1 - j0 + 1, 台 = new Float32Array(w * h);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = j * gw + i, x = i * s - cx, y = j * s - cy, d = 城の隔たり(形, x, y), b = d <= 30 ? 素[o] : mix(素[o], V[o], sm(30, 120, d)); 台[(j - j0) * w + i - i0] = b; V[o] = b + (d < 1 ? 段(x, y) : 0); }
  const 台丈 = (x, y) => { const a = clamp(x / s - i0, 0, w - 1.001), b = clamp(y / s - j0, 0, h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * w + i; return (台[o] * (1 - u) + 台[o + 1] * u) * (1 - v) + (台[o + w] * (1 - u) + 台[o + w + 1] * u) * v; };
  return { 形, ...地, 台丈, 段: (x, y, 堀だけ, 立つ) => 段(x - cx, y - cy, 堀だけ, 立つ) };      // 台丈 … 曲輪の段を足す前の土地の高さ（絵が、塀や石垣の足もとに使う）
}

/* ---- 起こして草木を置いたあとの盤（toji.js 当時にする）を、城のまわりだけ伐り開く。堀の内は木も草も無く、城山の斜面は、草と低い柴とまばらな松 ---- */
export const 鳴 = (x, y, n) => { const v = Math.sin(x * 12.9898 + y * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
export function 城を開く(実) {
  if (実.城.形.折) return 折を開く(実, 揺らぎ(実.野 ? 実.野.種 % 941 + 51 : 51));
  const { 形 } = 実.城, { x: cx, y: cy, 域r, 坂 } = 形, { gw, gh, s, 森, 柴, 耕, 畑, 田 } = 実, 山 = 坂 > 0, R = 山 ? 域r + 40 : 0, 限 = Math.max(R, Math.max(形.外[0], 形.外[1]) + 200, 形.出城 ? 形.出城.y + 形.出城.hh + 200 : 0) + 60 + (山 ? 130 : 0);
  /* 伐り開いた縁は、まん丸に見えないように、所によって外へ張り出させる（〇〜百三十歩） */
  const 波 = 揺らぎ(実.野 ? 実.野.種 % 941 + 51 : 51), 張 = (x, y) => clamp((波(x / 210 + 40, y / 210 + 40) + 0.5 * 波(x / 78 + 90, y / 78 + 90)) * 170 + 55, 0, 130);
  for (let j = Math.max(0, Math.floor((cy - 限) / s)); j <= Math.min(gh - 1, (cy + 限) / s); j++) for (let i = Math.max(0, Math.floor((cx - 限) / s)); i <= Math.min(gw - 1, (cx + 限) / s); i++) { const o = j * gw + i, x = i * s - cx, y = j * s - cy, d = 城の隔たり(形, x, y), 円 = 山 ? 1 - sm(R - 90, R, Math.hypot(x, y) - 張(x, y)) : 0, 際 = 1 - sm(70, 130, d), k = Math.max(円, 際); if (k <= 0) continue;
    if (森[o]) { if (山 && 柴 && d > 20) 柴[o] = Math.max(柴[o], 森[o] * 0.62 * 円); 森[o] *= 1 - k; } if (柴) 柴[o] *= sm(-10, 60, d); for (const V of [耕, 畑, 田]) if (V) V[o] *= 1 - k; }
  /* 斜面の松。二百歩四方に五、六本 */
  const 立木 = (実.立木 || []).filter((t) => 城の隔たり(形, t.x - cx, t.y - cy) > 26); if (山) { const 間 = 84; for (let j = Math.floor((cy - R) / 間); j * 間 < cy + R; j++) for (let i = Math.floor((cx - R) / 間); i * 間 < cx + R; i++) { const x = (i + 鳴(i, j, 1)) * 間, y = (j + 鳴(i, j, 2)) * 間, g = 鳴(i, j, 3), d = 城の隔たり(形, x - cx, y - cy); if (g > 0.62 || d < 34 || Math.hypot(x - cx, y - cy) > R || x < 8 || y < 8 || x > 実.FW - 8 || y > 実.FH - 8) continue; if (実.道.some((r) => r.節.some((p) => Math.abs(p[0] - x) < 16 && Math.abs(p[1] - y) < 16))) continue; 立木.push({ x, y, 丈: 10 + 鳴(i, j, 4) * 12, 型: g < 0.42 ? (g < 0.2 ? 3 : 7) : 6 }); } }
  実.立木 = [...立木, ...曲輪の木(形)]; return 実;
}
/* 曲輪の中を人が通う道。曲輪と曲輪の間の真ん中を一回りし、門と門をつなぐ。[点の並び, 幅] の並び（絵だけ。足には効かない） */
export function 曲輪の道(形) {
  if (形.折) return 折の道(形);
  const { 層, x: cx, y: cy } = 形, 出 = []; for (let i = 0; i + 1 < 層.length; i++) { const a = 層[i], b = 層[i + 1], x0 = (a.x - a.hw + b.x - b.hw) / 2, x1 = (a.x + a.hw + b.x + b.hw) / 2, y0 = (a.y - a.hh + b.y - b.hh) / 2, y1 = (a.y + a.hh + b.y + b.hh) / 2, r = 40, 環 = [];
    for (const [x, y, s] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let k = 0; k <= 4; k++) { const q = (s + k / 4) * Math.PI / 2; 環.push([cx + x + Math.cos(q) * r, cy + y + Math.sin(q) * r]); }
    /* 真っすぐの所は、少しうねらせる */
    { const 出環 = [], 周 = 環.length; let L = 0; for (let k = 0; k < 周; k++) { const p = 環[k], q = 環[(k + 1) % 周], d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(d / 34)); for (let j = 0; j < n; j++) { const t = j / n, w = d > 60 ? Math.sin(t * Math.PI) : 0, z = (Math.sin((L + d * t) / 61 + i) * 7 + Math.sin((L + d * t) / 23 + i * 2) * 3) * Math.min(1, w * 3); 出環.push([mix(p[0], q[0], t) - (q[1] - p[1]) / d * z, mix(p[1], q[1], t) + (q[0] - p[0]) / d * z]); } L += d; } 出環.push(出環[0]); 出.push([出環, 21]); }
    const 環へ = (x, y, 横) => (横 ? [x, Math.abs(y - (cy + y0)) < Math.abs(y - (cy + y1)) ? cy + y0 : cy + y1] : [Math.abs(x - (cx + x0)) < Math.abs(x - (cx + x1)) ? cx + x0 : cx + x1, y]);
    for (const [l, 内か] of [[a, true], [b, false]]) for (const g of l.門) { const 横 = g.face === "S" || g.face === "N", s = g.face === "S" || g.face === "E" ? 1 : -1, 半 = 横 ? l.hh : l.hw, u = 内か ? g.off : g.開, v = 内か ? 半 - 20 : 半 + 形.t * 2 + g.masu, p = 横 ? [cx + l.x + u, cy + l.y + s * v] : [cx + l.x + s * v, cy + l.y + u]; 出.push([[p, 環へ(p[0], p[1], 横)], g.w * 0.55]); } }
  return 出;
}
/* 曲輪の中の木。塀ぎわと隅に多く、門・通い道・建物・矢倉のそばには植えない。山の城ほど多い（見映えのための仮のもの。足にも矢にも効かない）。
   盤に据える途中で呼ばれるので、建物と矢倉の所（m.普請・m.fac）は、まだ城の芯からの隔たり */
function 曲輪の木(形) {
  const { 層, x: cx, y: cy, m, 坂 } = 形, 出 = [], 道 = 曲輪の道(形), 天 = m.天守 ? Math.min(層[層.length - 1].hw, 層[層.length - 1].hh) * 0.3 : 0, 点線 = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
  層.forEach((l, i) => { const 内 = 層[i + 1], 間 = 坂 ? 40 : 50, 密 = (i === 層.length - 1 ? 0.10 : i === 0 ? 0.34 : 0.24) * (0.62 + 0.5 * 坂); for (let j = -Math.ceil(l.hh / 間); j * 間 < l.hh; j++) for (let k = -Math.ceil(l.hw / 間); k * 間 < l.hw; k++) { const X = (k + 鳴(k, j, i * 7 + 11)) * 間, Y = (j + 鳴(k, j, i * 7 + 12)) * 間, 際 = -矩の隔たり(X, Y, l.hw, l.hh), x = cx + l.x + X, y = cy + l.y + Y; if (際 < 21) continue; const 内際 = 内 ? 矩の隔たり(x - cx - 内.x, y - cy - 内.y, 内.hw, 内.hh) : 1e9; if (内際 < 30) continue;
      const 縁 = Math.min(際, 内際), g = 鳴(k, j, i * 7 + 13), 群 = 鳴(Math.floor(k / 3), Math.floor(j / 3), i * 7 + 14); if (g > 密 * (縁 < 62 ? 1.9 : 0.45) * (0.25 + 1.5 * 群)) continue;
      if ((m.普請 || []).some((f) => Math.abs(x - cx - f.x) < f.w / 2 + 20 && Math.abs(y - cy - f.y) < f.h / 2 + 20) || m.fac.some((f) => Math.hypot(x - cx - f.x, y - cy - f.y) < f.r + 24)) continue; if (天 && Math.hypot(x - cx - l.x, y - cy - l.y + l.hh * 0.55) < 天 * 1.5 + 20) continue; if (道.some(([p, w]) => p.some((q, n) => n && 点線(x, y, p[n - 1], q) < w / 2 + 12))) continue;
      if ([[l, true], [内, false]].some(([q, 内か]) => q && q.門.some((h) => { const [u, v, 半] = 門のuv(q, h, x - cx, y - cy); return 内か ? Math.abs(u - h.off) < h.w * 0.9 && v > 半 - 130 : Math.abs(u - h.off) < h.w * 1.8 && v > 0 && v < 半 + h.masu + 110; }))) continue;
      const c = 鳴(k, j, i * 7 + 15), e = 鳴(k, j, i * 7 + 16); 出.push({ x, y, 丈: c < 0.72 ? 13 + e * 13 : 4 + e * 4, 型: c < 0.24 ? 3 : c < 0.46 ? 7 : c < 0.72 ? Math.floor(e * 2.99) : 6 }); } });
  return 出;
}
