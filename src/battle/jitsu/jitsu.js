/* 実際の土地の盤。詰めた地形の元（moto/<名>.json）を解き、描くための細かい盤（八メートルおき）を起こす。
   元に入っているのは、粗い標高（盤の内は三十メートルおき、まわりは六十・百五十メートルおき）、森か否か、川筋・街道・村のおおよその点だけ。
   細かい尾根と沢、川の掘り込みと水の位、曲がり角のなめらかな道、家並みは、ここで計算して起こす（見映えのためで、もとのデータには無い） */
import { clamp, mix, sm } from "./gl.js";
import { 乱 } from "./sozai.js";
import { 読み手, 層を通す } from "./fugou.js";
import { 平野を読む, 起伏を付ける, 近い点 } from "./hirano.js";
import { 城の元を整える, 城の段を付ける, 城の隔たり } from "./shirogata.js";
import { 瀬を選ぶ, 瀬の浅さ, 深みを置かぬ縁 } from "./se.js";

const 解く = (字) => { const s = atob(字), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
/* 端のつながらない揺らぎ（−一〜一） */
const 揺らぎ = (種, n = 64) => { const R = 乱(種), G = new Float32Array(n * n).map(() => R() * 2 - 1), m = n - 1; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = (j & m) * n, q = ((j + 1) & m) * n, c = i & m, d = (i + 1) & m; return (G[p + c] * (1 - u) + G[p + d] * u) * (1 - v) + (G[q + c] * (1 - u) + G[q + d] * u) * v; }; };
/* 三次の重み（ミッチェルとネトラバリの式。角を立てず、なまりすぎもしない） */
const 三次 = (t) => { const a = Math.abs(t); return a < 1 ? (7 * a * a * a - 12 * a * a + 16 / 3) / 6 : a < 2 ? (-7 / 3 * a * a * a + 12 * a * a - 20 * a + 32 / 3) / 6 : 0; };
/* 粗い並び V（w×h、s おき、左上は −余）から、別の升（gw×gh、g おき、左上は −外）へ引き伸ばす */
function 引き伸ばす(V, w, h, s, 余, gw, gh, g, 外) {
  const 重 = (数, m) => { const 番 = new Int32Array(数), 値 = new Float32Array(数 * 4); for (let i = 0; i < 数; i++) { const x = (i * g - 外 + 余) / s, k = Math.floor(x); 番[i] = k; for (let q = 0; q < 4; q++) 値[i * 4 + q] = 三次(x - (k - 1 + q)); } return [番, 値, m]; };
  const [cx, vx] = 重(gw), [cy, vy] = 重(gh), 中 = new Float32Array(gw * h), 出 = new Float32Array(gw * gh);
  for (let j = 0; j < h; j++) for (let i = 0; i < gw; i++) { let a = 0; for (let q = 0; q < 4; q++) a += V[j * w + clamp(cx[i] - 1 + q, 0, w - 1)] * vx[i * 4 + q]; 中[j * gw + i] = a; }
  for (let j = 0; j < gh; j++) { const r = [0, 1, 2, 3].map((q) => clamp(cy[j] - 1 + q, 0, h - 1) * gw), [a, b, c, d] = vy.subarray(j * 4, j * 4 + 4); for (let i = 0; i < gw; i++) 出[j * gw + i] = 中[r[0] + i] * a + 中[r[1] + i] * b + 中[r[2] + i] * c + 中[r[3] + i] * d; }
  return 出; }
/* 五つの升で均すことを n 度くり返す */
export function 均す(V, w, h, n) { let a = Float32Array.from(V), b = new Float32Array(V.length); for (let k = 0; k < n; k++) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; b[o] = (a[o] * 2 + a[i ? o - 1 : o] + a[i < w - 1 ? o + 1 : o]) / 4; } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; a[o] = (b[o] * 2 + b[j ? o - w : o] + b[j < h - 1 ? o + w : o]) / 4; } } return a; }
/* 折れ線を、点を通るなめらかな線に直す（刻みはおよそ 歩）。三つめの値（水の位）も一緒に運ぶ */
function 曲げる(P, 歩) { const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], m = Math.max(2, Math.floor(Math.hypot(c[0] - b[0], c[1] - b[1]) / 歩)); for (let k = 0; k < m; k++) { const t = k / m, q = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); o.push(b.length > 2 ? [q(0), q(1), mix(b[2], c[2], t)] : [q(0), q(1)]); } } o.push(P[P.length - 1].slice()); return o; }

/* 街道ごとの戦場（九キロ×六キロ）から、合戦の広さの窓を切り出す。窓 … { x0, y0, w, h }（歩。x0・y0 は三百の倍数で、どの層の升目にも重なる）。
   層は升目をそのまま切り、川・道・村は窓の左上を原点に移す */
function 窓に切る(元, 層, { x0, y0, w, h }) {
  for (const k of Object.keys(層)) { const L = 層[k], nw = Math.ceil((w + 2 * L.余) / L.s) + 1, nh = Math.ceil((h + 2 * L.余) / L.s) + 1, di = Math.round(x0 / L.s), dj = Math.round(y0 / L.s), V = new L.V.constructor(nw * nh);
    for (let j = 0; j < nh; j++) { const 行 = Math.min(L.h - 1, j + dj) * L.w; for (let i = 0; i < nw; i++) V[j * nw + i] = L.V[行 + Math.min(L.w - 1, i + di)]; }
    層[k] = { ...L, V, w: nw, h: nh }; }
  const 移す = (P) => P.map((p) => [p[0] - x0, p[1] - y0, ...p.slice(2)]);
  return { ...元, FW: w, FH: h, 川: 元.川.map((r) => ({ ...r, 点: 移す(r.点) })), 道: 元.道.map((r) => ({ ...r, 点: 移す(r.点) })), 野道: (元.野道 || []).map((r) => ({ ...r, 点: 移す(r.点) })),
    ...((L) => { const 内か = (v) => v.x > v.r * 0.5 && v.y > v.r * 0.5 && v.x < w - v.r * 0.5 && v.y < h - v.r * 0.5; return { 村: L.filter(内か), 外村: L.filter((v) => !内か(v)) }; })(元.村.map((v) => ({ ...v, x: v.x - x0, y: v.y - y0 }))), 陣: {} };
}
/* 続きの点を、良 に合う間だけの切れ切れの走りに分ける（窓の外へ出て戻る川と道、海や湖へ注ぐ川） */
const 走り = (P, 良) => { const 出 = []; let 今 = null; for (const p of P) { if (良(p)) { if (!今) 出.push(今 = []); 今.push(p); } else 今 = null; } return 出.filter((Q) => Q.length > 1); };

/* 元の層だけを解いて返す（盤は起こさない）。{ 名: { 名, s, 余, w, h, V, … } } */
export function 層を読む(元) { const 層 = {}; 層を通す(読み手(解く(元.料)), 元, null).forEach((V, k) => { 層[元.層[k].名] = { ...元.層[k], V }; }); return 層; }

/* 窓 … 街道ごとの戦場から切り出す窓（窓に切る）。渡さなければ、元の盤をそのまま起こす（関ヶ原と長篠）。
   城 … 城攻めの盤の縄張り（shirogata.js 城の形。所は元の盤で）。渡せば、城の所の土地を整え、曲輪の段と堀を付ける */
export function 実を起こす(元, 窓 = null, 城 = null) {
  const 層 = 層を読む(元);
  if (城) 元 = 城の元を整える(元, 層, 城);
  /* 街道ごとの戦場では、平らな所に起伏と物を足す（hirano.js） */
  const 野 = 窓 ? 平野を読む(元, 層, 城 ? { x: 城.x, y: 城.y, 域r: 城.域r, 隔て: (x, y) => 城の隔たり(城, x - 城.x, y - 城.y) } : null) : null, 元広 = [元.FW, 元.FH]; if (窓) 元 = 窓に切る({ ...元, 川: 野.川, 道: 野.街道, 村: 野.村, 野道: 野.野道 }, 層, 窓);
  const { FW, FH } = 元, s = 8, gw = Math.ceil(FW / s) + 1, gh = Math.ceil(FH / s) + 1;

  /* ---- 盤の内。平地は一メートル刻みの段をならし、山はそのまま引き伸ばす ---- */
  const 板 = 層.板, 粗 = Float32Array.from(板.V, (v) => v * 板.刻), 粗均 = 均す(粗, 板.w, 板.h, 1), 粗平 = 均す(粗, 板.w, 板.h, 4), 傾粗 = new Float32Array(粗.length);
  for (let j = 0; j < 板.h; j++) for (let i = 0; i < 板.w; i++) { const o = j * 板.w + i, dx = 粗均[i < 板.w - 1 ? o + 1 : o] - 粗均[i ? o - 1 : o], dy = 粗均[j < 板.h - 1 ? o + 板.w : o] - 粗均[j ? o - 板.w : o]; 傾粗[o] = Math.hypot(dx, dy) / (2 * 板.s); }
  const 傾均 = 均す(傾粗, 板.w, 板.h, 1); for (let o = 0; o < 粗.length; o++) 粗[o] = mix(粗平[o], 粗[o], sm(0.045, 0.155, 傾均[o]));
  const 内 = 引き伸ばす(粗, 板.w, 板.h, 板.s, 0, gw, gh, s, 0), 傾 = 引き伸ばす(傾均, 板.w, 板.h, 板.s, 0, gw, gh, s, 0), 城の素 = 城 ? Float32Array.from(内) : null;
  /* 細かい尾根と沢（斜面だけ。標高の間隔より細かい襞を足す）と、平地のゆるい起伏 */
  const n1 = 揺らぎ(5), n2 = 揺らぎ(6), n3 = 揺らぎ(7), n4 = 揺らぎ(9);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, k = clamp((傾[o] - 0.08) / 0.25, 0, 1), x = i * s, y = j * s; if (k > 0) 内[o] += k * 7 * ((0.5 - Math.abs(n1(x / 170, y / 170))) + (0.5 - Math.abs(n2(x / 85, y / 85))) * 0.6 + (0.5 - Math.abs(n3(x / 40, y / 40))) * 0.4); if (k < 1) 内[o] += n4(x / 300, y / 300) * 0.5 * (1 - k); }
  const 野の印 = 野 ? 起伏を付ける(内, gw, gh, s, 野, 窓.x0, 窓.y0) : null;

  /* ---- 道。窓を切ったときは、窓のまわり四百歩の内だけを残す ---- */
  const 道 = 元.道.flatMap((r) => { const P = 曲げる(r.点, 14); return (窓 ? 走り(P, ([x, y]) => x > -400 && x < FW + 400 && y > -400 && y < FH + 400) : [P]).map((節) => ({ 名: r.名, 幅: r.幅, 節 })); });
  const 野道 = (元.野道 || []).flatMap((r) => 走り(曲げる(r.点, 16), ([x, y]) => x > -120 && x < FW + 120 && y > -120 && y < FH + 120).map((節) => ({ 名: r.名, 幅: r.幅, 節 })));
  /* ---- 海と湖（街道ごとの戦場にだけある層）。盤の内の水の印（〇〜二五五。百二十八から上が水）。道の通る所は水にしない（土橋） ---- */
  const 水を = (L, w, h, 刻, 外) => { const F = 引き伸ばす(均す(L.V, L.w, L.h, 1), L.w, L.h, L.s, L.余, w, h, 刻, 外), n = 揺らぎ(35), o = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o[j * w + i] = 255 * sm(0.38, 0.62, F[j * w + i] + n(i * 刻 / 95, j * 刻 / 95) * 0.07); return o; };
  const 水有 = !!(層.水 && 層.水遠 && 層.水近 && (層.水.V.some((v) => v) || 層.水近.V.some((v) => v) || 層.水遠.V.some((v) => v)));
  const 水 = 水有 ? 水を(層.水, gw, gh, s, 0) : null, 水か = (x, y) => !!水 && 水[clamp(Math.round(y / s), 0, gh - 1) * gw + clamp(Math.round(x / s), 0, gw - 1)] > 127;
  if (水) for (const r of 道) for (let n = 0; n + 1 < r.節.length; n++) { const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, R = 46;
    for (let j = Math.max(0, Math.ceil((Math.min(ay, by) - R) / s)); j <= Math.min(gh - 1, (Math.max(ay, by) + R) / s); j++) for (let i = Math.max(0, Math.ceil((Math.min(ax, bx) - R) / s)); i <= Math.min(gw - 1, (Math.max(ax, bx) + R) / s); i++) { const o = j * gw + i; if (!水[o]) continue; const x = i * s, y = j * s, t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d < R) 水[o] = Math.min(水[o], 255 * sm(24, R, d)); } }

  /* ---- 川。水の位に合わせて岸を下げ、底を掘る。窓を切ったときと海や湖のあるときは、窓の外と水の上で切って、切れ切れの走りに分ける ---- */
  const 川 = 元.川.flatMap((r) => { const P = 曲げる(r.点, 20), 内か = ([x, y]) => x > -90 && x < FW + 90 && y > -90 && y < FH + 90; return (窓 || 水 ? 走り(P, (p) => 内か(p) && !水か(p[0], p[1])) : [P.filter(内か)]).map((P) => ({ 名: r.名, 幅: r.幅, 河原: r.河原 || 0, 節: P.map((p) => [p[0], p[1]]), 位: P.map((p) => p[2]), 見幅: r.幅 < 10 ? Math.max(8, r.幅 * 1.6) : r.幅 })); }).filter((r) => r.節.length > 1);
  const 縁 = new Float32Array(gw * gh).fill(1e9), 位 = new Float32Array(gw * gh), 及 = 130;
  for (const r of 川) for (let n = 0; n + 1 < r.節.length; n++) { const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, 半 = r.幅 < 10 ? Math.max(r.幅 / 2, s * 1.1) : r.幅 / 2, R = 及 + 半;      // 升より細い小川は、升ふたつぶんの幅で掘る（掘り残した所で、流れが地に隠れて途切れるため）
     for (let j = Math.max(0, Math.ceil((Math.min(ay, by) - R) / s)); j <= Math.min(gh - 1, (Math.max(ay, by) + R) / s); j++) for (let i = Math.max(0, Math.ceil((Math.min(ax, bx) - R) / s)); i <= Math.min(gw - 1, (Math.max(ax, bx) + R) / s); i++) { const x = i * s, y = j * s, t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - 半, o = j * gw + i; if (d < 縁[o]) { 縁[o] = d; 位[o] = mix(r.位[n], r.位[n + 1], t); } } }
  /* 深みと瀬（se.js。街道ごとの戦場と、城攻めの盤）。瀬は膝ほど、深みは胸ほどの深さに掘る。城山の円の内を流れる川には、深みを置かない（ba.js 深みの筋） */
  const 瀬 = 野 ? 瀬を選ぶ(川, 道, 野道, 橋を拾う, (x, y) => 内[clamp(Math.round(y / s), 0, gh - 1) * gw + clamp(Math.round(x / s), 0, gw - 1)], FW, FH) : null, 深 = 瀬 ? new Uint8Array(gw * gh) : null;
  if (瀬) for (const r of 川) if (r.深み) for (const [x, y] of r.節) { const R = Math.ceil((r.幅 / 2 + 14) / s), a = Math.round(x / s), b = Math.round(y / s); for (let j = Math.max(0, b - R); j <= Math.min(gh - 1, b + R); j++) for (let i = Math.max(0, a - R); i <= Math.min(gw - 1, a + R); i++) if (!城 || Math.hypot(i * s + 窓.x0 - 城.x, j * s + 窓.y0 - 城.y) > 城.域r + 深みを置かぬ縁) 深[j * gw + i] = 1; }
  for (let o = 0; o < 内.length; o++) { const e = 縁[o]; if (e > 及) continue; const w = 位[o]; if (e <= 0) { 内[o] = w - 0.5 - (深 && 深[o] ? mix(2.7, 0.5, 瀬の浅さ(瀬, (o % gw) * s, Math.floor(o / gw) * s)) : 1.6) * clamp(-e / 6, 0, 1); continue; } const h = Math.min(内[o], w + 0.9 + e * 0.05 + Math.max(0, e - 26) * 0.55); 内[o] = mix(e < 60 ? Math.max(h, w + 0.7 * clamp(e / 6, 0, 1)) : h, 内[o], sm(90, 及, e)); }

  /* ---- 盤の外。四十メートルおき。近い層から遠い層へ、境をぼかして移る ---- */
  const g = 40, 近 = 層.近, 遠 = 層.遠, 外余 = Math.floor(遠.余 / g) * g, ow = Math.floor((FW + 2 * 外余) / g) + 1, oh = Math.floor((FH + 2 * 外余) / g) + 1, 外 = 引き伸ばす(Float32Array.from(遠.V, (v) => v * 遠.刻), 遠.w, 遠.h, 遠.s, 遠.余, ow, oh, g, 外余);
  { const 近e = Math.floor(近.余 / g) * g, nw = Math.floor((FW + 2 * 近e) / g) + 1, nh = Math.floor((FH + 2 * 近e) / g) + 1, F = 引き伸ばす(Float32Array.from(近.V, (v) => v * 近.刻), 近.w, 近.h, 近.s, 近.余, nw, nh, g, 近e), 差 = (外余 - 近e) / g; for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { const o = (j + 差) * ow + i + 差; 外[o] = mix(外[o], F[j * nw + i], sm(0, 9, Math.min(i, j, nw - 1 - i, nh - 1 - j))); } }
  /* 遠い山の細かい襞（もとの間隔が粗いので、斜面にだけ足す） */
  { const a = 均す(外, ow, oh, 1); for (let j = 1; j < oh - 1; j++) for (let i = 1; i < ow - 1; i++) { const o = j * ow + i, k = clamp((Math.hypot(a[o + 1] - a[o - 1], a[o + ow] - a[o - ow]) / (2 * g) - 0.08) / 0.3, 0, 1); if (k <= 0) continue; const x = i * g, y = j * g; 外[o] += k * ((0.5 - Math.abs(n1(x / 520 + 9, y / 520))) * 34 + (0.5 - Math.abs(n2(x / 230, y / 230 + 5))) * 18); } }

  /* ---- 森 ---- */
  const 森を = (L, w, h, 刻, 外, 種) => { const F = 引き伸ばす(均す(L.V, L.w, L.h, 1), L.w, L.h, L.s, L.余, w, h, 刻, 外), n = 揺らぎ(種), o = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o[j * w + i] = 255 * sm(0.34, 0.66, F[j * w + i] + n(i * 刻 / (L.s * 2.2), j * 刻 / (L.s * 2.2)) * 0.16); return o; };
  const 森 = 森を(層.林, gw, gh, s, 0, 31), 森外 = 森を(層.林遠, ow, oh, g, 外余, 32); { const L = 層.林近, e = Math.floor(L.余 / g) * g, w = Math.floor((FW + 2 * e) / g) + 1, h = Math.floor((FH + 2 * e) / g) + 1, F = 森を(L, w, h, g, e, 33), 差 = (外余 - e) / g; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) 森外[(j + 差) * ow + i + 差] = F[j * w + i]; }

  /* ---- 海と湖。水面は、つながった水のかたまりごとに平ら。底は水面より下げ、岸の陸は水面より上げる ---- */
  const 湖 = 水 ? 水を据える({ FW, FH, s, gw, gh, 内, g, ow, oh, 外余, 外, 森, 森外, 水, 縁 }, 層, 水を) : null;
  const 盤内 = 均す(内, gw, gh, 1), 盤の城 = 城 ? 城の段を付ける(盤内, 城の素, gw, gh, s, { ...城, x: 城.x - (窓 ? 窓.x0 : 0), y: 城.y - (窓 ? 窓.y0 : 0) }, 元.城の地, 縁) : null;
  /* 街道ごとの戦場は、川と街道の元が九千歩×六千歩の端で尽きる。関ヶ原と長篠も、盤の縁の少し先で尽きる。引いた眺めでぷつりと切れて見えないよう、盤の外の線（絵だけ）を、まわりの土地の低い方・平らな方へ千五百歩だけ延ばす。
     延ばした先もいずれ尽きるので、終いの千歩ほどは、先へ行くほど細くして消す（点の四つめ。1 … 元の幅、0 … 消える。広い川が野の中ほどで断ち切れて見えないように）。平らな所で定規のように真っすぐにならないよう、行く手をゆるく左右に振る。
     城の盤は、街道と川の元が盤の外にもあるので延ばさない（川を延ばす の終わりを見よ）。盤の外から入れた小道（縁）だけは、城の盤でも延ばす（盤のすぐ外でぷつりと切れていた）。
     延ばした川は、ほかの川に出会ったら、そこで合流して終わる（幅の広い川を先に決める。点は後でならして動くので、ならした線で出会いを見る。
     元の支流は、本流をわずかに越えて終わることがあるので、終いの二百歩の内の出会いでも切る） */
  const 先 = 1500, 外高 = (x, y) => 外[clamp(Math.round((y + 外余) / g), 0, oh - 1) * ow + clamp(Math.round((x + 外余) / g), 0, ow - 1)], 端か = (p) => (窓 ? Math.min(p[0] + 窓.x0, 元広[0] - 窓.x0 - p[0], p[1] + 窓.y0, 元広[1] - 窓.y0 - p[1]) <= 60 : Math.max(-p[0], p[0] - FW, -p[1], p[1] - FH) >= 15), 先へ延ばす = (P, 川か, 継 = [0, 0], 必 = !元.外線) => { if (!必 || P.length < 2) return P; const 端へ = (P, 継) => { const n = P.length, p = P[n - 1], q = P[Math.max(0, n - 7)]; if (継 || !端か(p)) return P; const 向 = Math.atan2(p[1] - q[1], p[0] - q[0]), 出 = P.slice(); let a = 向, [x, y] = p, h = 外高(x, y); const 相 = (p[0] * 0.013 + p[1] * 0.021) % 6.283; for (let k = 0; k < 19; k++) { let 良 = null; const 振 = (川か ? 0.21 : 0.13) * Math.cos(k * 0.42 + 相); for (const t of [0, -0.2, 0.2, -0.42, 0.42]) { const b = a + 振 + t; if (Math.abs(b - 向) > 1) continue; const X = x + Math.cos(b) * 80, Y = y + Math.sin(b) * 80, H = 外高(X, Y), v = (川か ? H : Math.abs(H - h)) + Math.abs(t) * 2.4 + Math.abs(b - 向) * 1.2; if (!良 || v < 良.v) 良 = { v, b, X, Y, H }; } ({ b: a, X: x, Y: y, H: h } = 良); 出.push([x, y, p[2], Math.min(1, (18 - k) / 12)]); } return 出; }; return 端へ(端へ(P, 継[1]).slice().reverse(), 継[0]).reverse(); }, 川を延ばす = (ら) => { const 線 = ら.map((r) => 外でならす(先へ延ばす(r.点, true, r.継), FW, FH)), 済 = new Set();
    for (const i of [...ら.keys()].sort((a, b) => ら[b].幅 - ら[a].幅)) { const 他 = [...済].map((j) => 線[j]);
      const 外か = (p) => p.length > 3 || (窓 ? p[0] + 窓.x0 < 0 || p[1] + 窓.y0 < 0 || p[0] + 窓.x0 > 元広[0] || p[1] + 窓.y0 > 元広[1] : p[0] < -90 || p[1] < -90 || p[0] > FW + 90 || p[1] > FH + 90), 断つ = (P) => { if (元.外線) return P; let n = P.length - 1; while (n > 0 && 外か(P[n])) n--; let 始 = Math.max(1, n); for (let 戻 = 0; 始 > 1 && 戻 < 200; 始--) 戻 += Math.hypot(P[始][0] - P[始 - 1][0], P[始][1] - P[始 - 1][1]); for (let k = 始; k + 1 < P.length; k++) { const 会 = 出会い(P[k], P[k + 1], 他); if (会) return [...P.slice(0, k + 1).map((p, m) => (m > n ? p.slice(0, 3) : p)), [...会, P[n][2]]]; } return P; };
      線[i] = 断つ(断つ(線[i]).slice().reverse()).reverse(); 済.add(i); }
    /* 城の盤の川は延ばさないが、元の川筋が盤の外の野の中ほどで尽きる所は、広いままぷつりと切れて見える。ほかの川にも水にも着かない端は、盤の外にある分の中で、先へ行くほど細くして消す */
    const 外へ = (p) => Math.max(-p[0], p[0] - FW, -p[1], p[1] - FH), 水際か = (p) => !!湖 && [0, 1, 2, 3, 4, 5, 6, 7].some((k) => 湖.水外[clamp(Math.round((p[1] + Math.sin(k * 0.7854) * 90 + 外余) / g), 0, oh - 1) * ow + clamp(Math.round((p[0] + Math.cos(k * 0.7854) * 90 + 外余) / g), 0, ow - 1)] > 100),
      細らす = (P, i) => { const n = P.length - 1, p = P[n]; if (ら[i].幅 <= 12 || n < 1 || p.length > 3 || 外へ(p) < 90 || 線.some((o, m) => m !== i && 近い点(o, p[0], p[1]).d < ら[m].幅 / 2 + 30) || 水際か(p)) return P; const L = [0]; let k = n; while (k > 0 && 外へ(P[k - 1]) > 60) { L.push(L[n - k] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); k--; } const 長 = Math.min(L[L.length - 1], clamp(ら[i].幅 * 8, 300, 1000)); return 長 < 60 ? P : P.map((q, m) => (n - m < L.length && L[n - m] < 長 ? [q[0], q[1], q[2], L[n - m] / 長] : q)); };
    return 元.外線 ? 線.map((P, i) => 細らす(細らす(P, i).slice().reverse(), i).reverse()) : 線; };
  /* 川の水の位（升ごと。川の外は NaN）。川を渡る兵の、水に浸かる深さを量るのに使う（chikei_jitsu.js 水位） */
  const 川位 = 川.length ? 位.map((w, o) => (縁[o] < s * 1.3 ? w : NaN)) : null;
  const 実 = { 名: 元.名, FW, FH, s, gw, gh, 川位, 内: 盤内, g, ow, oh, 外余, 外, 森, 森外, 川, ...(瀬 ? { 瀬 } : {}), 道, 村: 水 ? 元.村.filter((v) => !水か(v.x, v.y)) : 元.村, 陣: 元.陣 || {}, ...(野 ? { 野道, 外線: { 端: 元.外線 ? 1000 : 160, 角: 元.外線 ? [元.外線[0] - 窓.x0, 元.外線[1] - 窓.y0, 元.外線[2] - 元.外線[0], 元.外線[3] - 元.外線[1]] : [-窓.x0 - 先, -窓.y0 - 先, 元広[0] + 2 * 先, 元広[1] + 2 * 先], 道: 口を合わせる([...元.道.map((r) => ({ ...r, 点: 先へ延ばす(r.点) })), ...(元.野道 || []).map((r) => (r.縁 ? { ...r, 点: 先へ延ばす(r.点, false, [1, 0], true) } : r))].map((r) => ({ 幅: r.幅, 節: 外でならす(r.点, FW, FH) })), FW, FH), 川: 川を延ばす(元.川).map((節, i) => ({ 幅: 元.川[i].幅, 河原: 元.川[i].河原 || 0, 節 })) }, 野: { ...野, 街道: 野.街道, x0: 窓.x0, y0: 窓.y0, ...野の印 } } : 窓 ? {} : { 外線: { 角: [-先, -先, FW + 2 * 先, FH + 2 * 先], 道: 元.道.map((r) => ({ 幅: r.幅, 節: 外でならす(先へ延ばす(曲げる(r.点, 14)), FW, FH) })), 川: 川を延ばす(元.川.map((r) => ({ 幅: r.幅, 点: 曲げる(r.点, 20) }))).map((節, i) => ({ 幅: 元.川[i].幅, 河原: 元.川[i].河原 || 0, 節 })) } }), ...(湖 || {}), ...(盤の城 ? { 城: 盤の城 } : {}), ...(元.所 ? { 所: 元.所 } : {}), ...(元.始 ? { 始: 元.始, 終: 元.終 } : {}) };
  実.家 = 家を並べる(実); if (野) 外の村を置く(実, 元.外村); return 実;
}

/* 海と湖を据える。水外 … 盤の外まで含む水の印（四十メートルおき）、水位外 … その升の水面の高さ（水にも岸にも当たらない升は NaN）、
   水面 … 水面の板 [x0, x1, y0, y1, 高さ] の並び（水の印を二升ふくらませた所を、行ごとの帯にまとめたもの。岸の下へもぐり込ませて、
   水際は地の高さで決める）。内・外・森・森外・水 は、ここで書き換える */
function 水を据える(盤, 層, 水を) {
  const { FW, FH, s, gw, gh, 内, g, ow, oh, 外余, 外, 森, 森外, 水, 縁 } = 盤, N = ow * oh;
  const 水外 = 水を(層.水遠, ow, oh, g, 外余); { const L = 層.水近, e = Math.floor(L.余 / g) * g, w = Math.floor((FW + 2 * e) / g) + 1, h = Math.floor((FH + 2 * e) / g) + 1, F = 水を(L, w, h, g, e), 差 = (外余 - e) / g; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) 水外[(j + 差) * ow + i + 差] = F[j * w + i]; }
  /* 盤の内は、細かい印（水）に合わせる（外の升の芯が盤の内なら、そこの細かい印を写す） */
  const 内の升か = (o) => { const x = (o % ow) * g - 外余, y = ((o / ow) | 0) * g - 外余; return x >= 0 && y >= 0 && x <= FW && y <= FH ? Math.min(gh - 1, Math.round(y / s)) * gw + Math.min(gw - 1, Math.round(x / s)) : -1; };
  for (let o = 0; o < N; o++) { const q = 内の升か(o); if (q >= 0) 水外[o] = 水[q]; }
  /* かたまりに分け、水面の高さを決める（かたまりの升の高さの、まん中の値。海は〇より下げない） */
  const 札 = new Int32Array(N).fill(-1), 高さ = [], 積 = new Int32Array(N);
  for (let 種 = 0; 種 < N; 種++) { if (水外[種] <= 127 || 札[種] >= 0) continue; const 番 = 高さ.length, 値 = []; let n = 0; 積[n++] = 種; 札[種] = 番;
    while (n) { const o = 積[--n], i = o % ow, j = (o / ow) | 0, q = 内の升か(o); if (値.length < 60000 || (o & 3) === 0) 値.push(Math.max(0, q >= 0 ? 内[q] : 外[o]));
      if (i && 水外[o - 1] > 127 && 札[o - 1] < 0) { 札[o - 1] = 番; 積[n++] = o - 1; } if (i < ow - 1 && 水外[o + 1] > 127 && 札[o + 1] < 0) { 札[o + 1] = 番; 積[n++] = o + 1; }
      if (j && 水外[o - ow] > 127 && 札[o - ow] < 0) { 札[o - ow] = 番; 積[n++] = o - ow; } if (j < oh - 1 && 水外[o + ow] > 127 && 札[o + ow] < 0) { 札[o + ow] = 番; 積[n++] = o + ow; } }
    値.sort((a, b) => a - b); 高さ.push(値[値.length >> 1]); }
  /* 岸の二升まで、かたまりの札を広げる */
  const 広 = Int32Array.from(札); for (let k = 0; k < 2; k++) { const 前 = Int32Array.from(広); for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) { const o = j * ow + i; if (前[o] >= 0) continue; let v = -1; for (let b = -1; b <= 1 && v < 0; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < ow && y < oh && 前[y * ow + x] >= 0) { v = 前[y * ow + x]; break; } } 広[o] = v; } }
  const 水位外 = new Float32Array(N).fill(NaN); for (let o = 0; o < N; o++) if (広[o] >= 0) 水位外[o] = 高さ[広[o]];
  /* 外の底と岸 */
  for (let o = 0; o < N; o++) { if (広[o] < 0) continue; const w = 水位外[o]; if (水外[o] > 127) { 外[o] = w - 5; 森外[o] = 0; } else 外[o] = Math.max(外[o], w + 0.4); }
  /* 内の底と岸。水面の高さの分からない水（外の印と食い違う細い入り江）は、陸に戻す。川の溝は埋めない（海や湖へ注ぐ口で、流れが地に隠れるため） */
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = j * gw + i, q = clamp(Math.round((j * s + 外余) / g), 0, oh - 1) * ow + clamp(Math.round((i * s + 外余) / g), 0, ow - 1), w = 水位外[q];
    if (w !== w) { 水[o] = Math.min(水[o], 100); continue; } const f = 水[o] / 255; if (f > 0.5) { 内[o] = w - 0.3 - 1.5 * sm(0.5, 0.95, f); 森[o] = 0; } else { if (縁[o] > 3) 内[o] = Math.max(内[o], w + 0.3); if (f > 0.3) 森[o] = 0; } }
  /* 水面の板。行ごとに、つながった升を一枚にまとめる。盤の外の端に届く板は、霞に消える所まで延ばす */
  const 水面 = [], 遠 = 26000; for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) { if (広[j * ow + i] < 0) continue; let e = i; const 番 = 広[j * ow + i]; while (e + 1 < ow && 広[j * ow + e + 1] === 番) e++;
    水面.push([i ? (i - 0.5) * g - 外余 : -遠, e < ow - 1 ? (e + 0.5) * g - 外余 : FW + 遠, j ? (j - 0.5) * g - 外余 : -遠, j < oh - 1 ? (j + 0.5) * g - 外余 : FH + 遠, 高さ[番]]); i = e; }
  return { 水, 水外, 水位外, 水面 };
}

/* 橋。道が川を横切る所に架ける（河原の広い川は、歩いて渡る）。規則（ba.js）と絵（chikei_jitsu.js）が、同じ所を使う */
const 囲み = (P) => { const L = []; for (let i = 0; i + 1 < P.length; i += 12) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = i; k <= Math.min(P.length - 1, i + 12); k++) { a = Math.min(a, P[k][0]); b = Math.min(b, P[k][1]); c = Math.max(c, P[k][0]); d = Math.max(d, P[k][1]); } L.push([a, b, c, d, i, Math.min(P.length - 1, i + 12)]); } return L; };      // 十二の線分ごとの囲む箱（離れた所どうしの突き合わせを省く）
export function 橋を拾う(実) { const 落 = 実.落橋 && !実.落橋.仮 ? 実.落橋.橋 : null, 出 = [], 川箱 = 実.川.map((r) => (r.河原 ? null : 囲み(r.節))); for (const d of [...実.道, ...(実.野道 || [])]) { const 道箱 = 囲み(d.節); 実.川.forEach((r, 番) => { if (r.河原) return; for (const A of 道箱) for (const B of 川箱[番]) { if (A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) continue; for (let i = A[4]; i < A[5]; i++) for (let j = B[4]; j < B[5]; j++) { const [ax, ay] = d.節[i], [bx, by] = d.節[i + 1], [cx, cy] = r.節[j], [ex, ey] = r.節[j + 1], q = (bx - ax) * (ey - cy) - (by - ay) * (ex - cx); if (!q) continue; const s = ((cx - ax) * (ey - cy) - (cy - ay) * (ex - cx)) / q, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / q; if (s < 0 || s >= 1 || u < 0 || u >= 1) continue; const l = Math.hypot(bx - ax, by - ay), n = [(bx - ax) / l, (by - ay) / l], 斜 = Math.abs(q) / l / Math.hypot(ex - cx, ey - cy); 出.push({ cx: ax + (bx - ax) * s, cy: ay + (by - ay) * s, nx: n[0], ny: n[1], ux: -n[1], uy: n[0], 長: d.幅 / 2, 半: Math.min(40, r.幅 / 2 / Math.max(0.4, 斜) + 3), 床: r.位[j] + 2.6 }); } } }); } return 落 ? 出.filter((b) => Math.hypot(b.cx - 落.cx, b.cy - 落.cy) > 6) : 出; }

/* 盤の外の村（街道ごとの戦場だけ）。盤の外へ続く小道の先に、家と木立を置く（見えるだけで、規則には関わらない）。盤の縁から二千六百歩まで */
/* 盤の外の道と川の線（絵だけ）。折れ線の角を、盤の縁から離れるほど、前後百六十歩でならして丸める */
/* 線 a〜b が、折れ線の束のどれかと初めに交わる所 */
const 出会い = (a, b, ら) => { let 良 = null; const dx = b[0] - a[0], dy = b[1] - a[1]; for (const P of ら) for (let i = 0; i + 1 < P.length; i++) { const ex = P[i + 1][0] - P[i][0], ey = P[i + 1][1] - P[i][1], m = dx * ey - dy * ex; if (Math.abs(m) < 1e-6) continue; const px = P[i][0] - a[0], py = P[i][1] - a[1], t = (px * ey - py * ex) / m, u = (px * dy - py * dx) / m; if (t > 0 && t <= 1 && u >= 0 && u <= 1 && (!良 || t < 良)) 良 = t; } return 良 && [a[0] + dx * 良, a[1] + dy * 良]; };
const 外でならす = (P, FW, FH) => P.map((p, i) => { const k = clamp((Math.max(-p[0], p[0] - FW, -p[1], p[1] - FH) - 20) / 220, 0, 1), n = Math.min(4, i, P.length - 1 - i); if (!k || !n) return p; let x = 0, y = 0; for (let j = i - n; j <= i + n; j++) { x += P[j][0]; y += P[j][1]; } const m = 2 * n + 1; return [mix(p[0], x / m, k), mix(p[1], y / m, k), ...p.slice(2)]; });
/* 丸めると、ほかの道の途中に着く端が、相手の線から数十歩ずれる（盤の外の道が、合わせ目でぷつりと切れて見えた）。丸めた相手の線まで、一足だけ延ばす */
const 口を合わせる = (ら, FW, FH) => ら.map((r, n) => { const 足す = (p) => { if (p.length > 3 || Math.max(-p[0], p[0] - FW, -p[1], p[1] - FH) < 20) return []; let 良 = null; ら.forEach((o, m) => { const a = m !== n && 近い点(o.節, p[0], p[1]); if (a && (!良 || a.d < 良.d)) 良 = a; }); return 良 && 良.d > 1 && 良.d < 60 ? [[良.x, 良.y]] : []; }; return { ...r, 節: [...足す(r.節[0]), ...r.節, ...足す(r.節[r.節.length - 1])] }; });
function 外の村を置く(実, 村ら) { const { FW, FH, 外線, g, ow, oh, 外余, 水外 } = 実, 家 = [], 木 = [], R = 乱(11), 外d = (x, y) => Math.max(-x, x - FW, -y, y - FH), 近 = (ら, x, y, 余) => ら.some((r) => { const P = r.節, q = r.幅 / 2 + 余; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < q) return true; } return false; }), 水か = (x, y) => !!水外 && 水外[clamp(Math.round((y + 外余) / g), 0, oh - 1) * ow + clamp(Math.round((x + 外余) / g), 0, ow - 1)] > 60;
  const 近所 = (ら, v) => { const R = v.r * 1.3 + 90; return ら.flatMap((r) => { const 出 = []; for (let i = 0; i + 1 < r.節.length; i++) { const a = r.節[i], b = r.節[i + 1]; if (Math.max(a[0], b[0]) < v.x - R || Math.min(a[0], b[0]) > v.x + R || Math.max(a[1], b[1]) < v.y - R || Math.min(a[1], b[1]) > v.y + R) continue; 出.push({ 幅: r.幅, 節: [a, b] }); } return 出; }); };
  for (const v of 村ら || []) { if (外d(v.x, v.y) > 2600) continue; let 数 = 0; const 道 = 近所(外線.道, v), 川 = 近所(外線.川, v); for (let n = 0; n < 60 && 数 < 16; n++) { const a = R() * 6.283, q = Math.sqrt(R()) * v.r * 0.7, x = v.x + Math.cos(a) * q, y = v.y + Math.sin(a) * q * 0.7; if (外d(x, y) < 14 || 水か(x, y) || 近(道, x, y, 9) || 近(川, x, y, 14) || 家.some((k) => Math.hypot(k.x - x, k.y - y) < 21)) continue; 家.push({ x, y, hw: 5.8 + R() * 1.6, hh: 3.8 + R() * 0.7, 種: "家", 向: (R() - 0.5) * 0.5 }); 数++; }
    for (let n = 0; n < 34; n++) { const a = (-215 + R() * 170) / 57.3, q = v.r * (0.82 + R() * 0.42), x = v.x + Math.cos(a) * q, y = v.y + Math.sin(a) * q * 0.9, r = R(); if (外d(x, y) < 6 || 水か(x, y) || 近(道, x, y, 5) || 近(川, x, y, 8)) continue; 木.push({ x, y, 丈: 13 + r * 9, 型: r < 0.55 ? Math.floor(R() * 2.99) : r < 0.85 ? 4 : 3 }); } }
  実.外家 = 家; 実.外立木 = 木; }

/* 家並み。村の内の街道に沿って三列に並べる（宿場は詰めて、村はまばらに）。街道から外れた村は、丸く散らす。数と所は見映えのための仮のもの */
function 家を並べる(実) { const { FW, FH, s, gw, gh, 内 } = 実, R = 乱(5), 家 = [], 高 = (x, y) => 内[clamp(Math.floor(y / s), 0, gh - 1) * gw + clamp(Math.floor(x / s), 0, gw - 1)], 近い = (P, x, y, r) => { const q = r * r; for (const p of P) { const a = p[0] - x, b = p[1] - y; if (a * a + b * b < q) return true; } return false; };
  const 水の上 = (x, y) => !!実.水 && 実.水[clamp(Math.round(y / s), 0, gh - 1) * gw + clamp(Math.round(x / s), 0, gw - 1)] > 40;
  const よし = (x, y, r) => { if (!(x > 20 && y > 20 && x < FW - 20 && y < FH - 20) || 水の上(x, y) || 実.川.some((k) => 近い(k.節, x, y, k.幅 / 2 + 16)) || 実.道.some((k) => 近い(k.節, x, y, 8.5)) || (実.野道 || []).some((k) => 近い(k.節, x, y, 9.5))) return false; const h = [高(x - 10, y - 10), 高(x + 10, y - 10), 高(x - 10, y + 10), 高(x + 10, y + 10)]; return Math.max(...h) - Math.min(...h) <= 5 && !家.some((k) => Math.hypot(k.x - x, k.y - y) <= r); };
  for (const v of 実.村) { const d = 実.道.find((r) => r.名 === v.道); if (!d) { for (let n = 0; n < (v.平 ? 120 : 60); n++) { const a = R() * 6.283, q = Math.sqrt(R()) * v.r * 0.75, x = v.x + Math.cos(a) * q, y = v.y + Math.sin(a) * q * 0.7; if (よし(x, y, 20)) 家.push({ x, y, hw: 5.8 + R() * 1.6, hh: 3.8 + R() * 0.7, 種: "家", 向: (R() - 0.5) * 0.5 }); } continue; }
    const P = d.節, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); let c = 0; P.forEach((p, i) => { if (Math.hypot(p[0] - v.x, p[1] - v.y) < Math.hypot(P[c][0] - v.x, P[c][1] - v.y)) c = i; });
    const 点 = (q) => { let i = 1; while (i < L.length - 1 && L[i] < q) i++; const t = clamp((q - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1); return [mix(P[i - 1][0], P[i][0], t), mix(P[i - 1][1], P[i][1], t), Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0])]; };
    [[11.5, v.宿 ? 13 : 21, v.宿 ? 0.92 : 0.72], [31, 19, v.宿 ? 0.62 : 0.45], [52, 26, v.宿 ? 0.35 : 0.22]].forEach(([奥, 間, 残], 列) => { for (let t = -v.r; t < v.r; t += 間) for (const 側 of [-1, 1]) { if (R() > 残 * (1 - 0.45 * (t / v.r) ** 2)) continue; const [px, py, a] = 点(L[c] + t + (R() - 0.5) * 4), o = 側 * (奥 + R() * 4), x = px - Math.sin(a) * o, y = py + Math.cos(a) * o; if (!よし(x, y, v.宿 ? 11.5 : 14)) continue;
      const r = R(), 種 = v.宿 && !列 && r < 0.45 ? "町家" : r < 0.52 && 列 ? "蔵" : r < 0.68 && 列 ? "納屋" : "家", 大 = 種 === "家" || 種 === "町家"; 家.push({ x, y, hw: 大 ? 5.6 + R() * 1.8 : 4 + R(), hh: 大 ? 3.7 + R() * 0.8 : 3 + R() * 0.5, 種, 向: a + (R() - 0.5) * 0.14 + (列 && R() < 0.3 ? Math.PI / 2 : 0) }); } }); }
  return 家; }
