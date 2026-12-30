/* 折れ線の縄張りの城（battle/nawabari.js）の、土地と段。

   遊ぶ人の申し出：「調べられる限りリアルな縄張りを採用し、わからないところは現在の城の形でいいと思います。」

   四角の縄張りの城は shirogata.js のまま、一歩も変えない。ここには、その折れ線の版だけを並べる（shirogata.js の同じ役の手が、
   形.折 の印を見てこちらへ渡す）。四角の城と違うのは、次の四つ。

     台 … 曲輪ひとつごとに平らな台を造る。平城は、ならした土地から少しずつ上げる。山と丘の城は、それぞれの曲輪の所の土地の高さに合わせる
     堀 … 曲輪ごとに持つ。塀の足もとから、そのまま堀の底へ落ちる（門の前だけ、枡形の立つ台を残す）。平城の水堀は、どれも同じ水面にする
     山 … 城のまわりの斜面は、もとの土地のまま残し、曲輪のきわだけを切り盛りする（切岸）。曲輪から離れた斜面の木も残す
     川 … 縄（data/nawabari.js）に昔の川筋があれば、堀につなげて流す

   高さは、四角の城と同じく「台丈（曲輪の段を足す前の高さ）＋段」に分けて返す。山の城では、台丈そのものが、曲輪ごとの平らな段になる
   （どの曲輪でも、台丈＋層の 上 が、その曲輪の地の高さ）。所はみな城の芯から。値はすべて仮 */
import { clamp, mix, sm } from "./gl.js";
import { 隔, 軸へ, 軸から, 沈み } from "../kuruwa.js";
import { 並べて, ならす, 水まで, 本流へ, 先細り, 道をつなぐ, 矩の隔たり, 鳴 } from "./shirogata.js";

const 水の下がり = 3.4, 水の深さ = 12, 空堀の深さ = 15;           // 堀の岸から水面まで、岸から底まで（水堀・空堀）
const 坂の奥 = 28;                                               // 門の内の坂の長さ（shirogata.js 城の段 と同じ）
const 盛り = 1.25, 切り = 1.1;                                   // 山の城の、曲輪のきわの斜面（盛り土と切岸の傾き）
const 岸の坂 = 16, 台の余 = 14, 台の坂 = 12;                    // 堀の外の岸の坂の幅、門の前の台（枡形）のまわりの余りと坂の幅。八歩おきの盤で、岸がぎざぎざに見えない幅にする
const 土手 = 1.3, 土手の幅 = 30, 土手の落ち = 1 / 40;                 // 平城の水堀の外の土手。水面からの高さと、平らな幅と、その先の落ち（水面の板の角は、堀の外へ四十歩まで出る。nawae.js 折の水面）
const 川の上げ = 0.5;                                            // 堀につながる川の水面を、堀の水面よりわずかに上げる（二枚の水面がちらつかないように）

/* 縄張りから、地形と絵の要る寸法を写す（shirogata.js 城の形 の折れ線の版） */
export function 折の形(m, 開き口) {
  const t = m.t, 折 = m.折, o = m.layers[0], 門を = (g) => ({ 元: g, face: g.face, 軸: g.軸 || null, off: g.off, w: g.w, masu: g.masu || 0, open: g.open, 開: 開き口(g) });
  const 幅 = o.堀 ? o.堀.幅 : 0, 外 = [折.広がり.w, 折.広がり.h];
  const 輪ら = m.layers.filter((l) => l.堀).map((l) => { const R = l.堀; return { 層: l.i, 形: R.形, 内: R.内, 幅: R.幅, 外枠: R.外枠 || null, 水: R.種 === "moat", 切岸: !!R.切岸,
    掘る: R.掘る || null, 橋: l.gates.map((g) => { const u = 開き口(g), v0 = g.軸.half + t + g.masu + R.内; return { a: g.軸, u0: u - g.w * 0.8, u1: u + g.w * 0.8, v0, v1: v0 + R.幅 }; }) }; });
  const 出城 = m.出城 ? { x: m.出城.ox, y: m.出城.oy, hw: m.出城.hw, hh: m.出城.hh, 堀: m.出城.堀, 口: m.出城.口, 上: 11, 門: m.出城.gates.map(門を) } : null;
  const 形 = { 折: true, 平: m.坂 <= 0, m, x: m.cx, y: m.cy, t, 坂: m.坂, 域r: m.域 ? m.域.r : 折.域r, 出: o.masu + t + 8, 幅, 内: 外.map((v) => v - 幅), 外, 空堀: !!m.moat.空堀, 出城, 輪ら, 台ら: 折.台ら, 縄: 折.縄,
    層: m.layers.map((l, i) => ({ 名: l.name, i, x: 0, y: 0, 芯: [l.ox, l.oy], hw: l.hw, hh: l.hh, 形: l.形, 堀: 輪ら.find((R) => R.層 === i) || null, 上: 0, 下: 0, 門: l.gates.map(門を) })) };
  if (形.平) 段を積む(形, 形.層.map((_, i) => 高さの割(形, i)));
  return 形;
}
/* 平城の、曲輪ごとの上げ幅。縄に書いてあればそれ、無ければ、外の曲輪は低く、本丸だけ少し高く */
const 高さの割 = (形, i) => { const v = 形.縄.層[i].高; return v != null ? v : i === 形.層.length - 1 ? 8 : i ? 5 : 4; };
const 段を積む = (形, 差) => { let 上 = 0; 形.段差 = 差; 形.段上 = []; 形.層 = 形.層.map((l, i) => { const 下 = 上; 上 += 差[i]; 形.段上.push(上); return { ...l, 上, 下 }; }); };

/* 城の堀（いちばん外の際）からの隔たり */
export function 折の隔たり(形, x, y) {
  let d = Infinity; for (const R of 形.輪ら) { if (R.外枠) continue; const v = 隔(R.形, x, y) - R.内 - R.幅; if (v < d) d = v; }
  if (d === Infinity) d = 隔(形.層[0].形, x, y) - 形.t;
  const q = 形.出城; return q ? Math.min(d, 矩の隔たり(x - q.x, y - q.y, q.hw + 形.t + q.堀, q.hh + 形.t + q.堀)) : d;
}
/* 門の軸の v で、その門の前の堀の外の際 */
export const 門先のv = (形, g, l = 形.層[0]) => g.軸.half + 形.t + g.masu + (l.堀 ? l.堀.内 + l.堀.幅 : 形.t + 3);
/* 道をつなぐ所（shirogata.js 道をつなぐ の 門ら と同じ入れ物。所は盤の所） */
export const 折の門先 = (形) => 形.層[0].門.map((g) => { const v = 門先のv(形, g), p = (q) => { const e = 軸から(g.軸, g.開, q); return [e.x + 形.x, e.y + 形.y]; }; return { g, 大手: !!g.元.大手, 内: p(v - 形.幅 - 6), 外: p(v + 8), 先: p(v + 62) }; });
/* 橋（堀を掘り残した土橋）の上か。一 … 橋の上、〇 … 橋でない。両脇は七歩でなだらかに */
const 橋か = (R, x, y) => { for (const B of R.橋) { const { u, v } = 軸へ(B.a, x, y), 半 = (B.u1 - B.u0) / 2, e = Math.abs(u - (B.u0 + B.u1) / 2); if (e < 半 && v > B.v0 - 14 && v < B.v1 + 14) return 1 - sm(半 - 7, 半, e); } return 0; };
/* 山と丘の城の堀は、平らな土地に続く側だけに掘る（R.掘る … その側の辺。無ければ、ぐるりと掘る）。残りの側は、斜面を削り落とした切岸だけ。一 … 掘る、〇 … 掘らない */
const 掘る割 = (R, x, y) => { if (R.切岸) return 0; if (!R.掘る) return 1; let 良 = 0; for (const e of R.掘る) { const s = (x - e.ax) * e.ux + (y - e.ay) * e.uy, d = (x - e.ax) * e.nx + (y - e.ay) * e.ny; if (d > -4) 良 = Math.max(良, sm(-34, 6, Math.min(s, e.L - s))); } return 良; };
/* 水堀の水の上か（橋の上なら否）。背中越しの足もと（ashimoto.js）が見る */
export const 折の水か = (形, x, y) => { for (const R of 形.輪ら) if (R.水) { const e = 隔(R.形, x, y) - R.内; if (e > 0 && e < R.幅 && 橋か(R, x, y) < 0.5 && !(R.外枠 && 隔(R.外枠, x, y) > 0)) return true; } return false; };

/* 城の内で、草の生えない所か（本丸・門の内外と枡形・出城・塀の足もと）。所は芯から */
export function 折の土か(形, x, y) {
  const n = 形.層.length, q = 形.出城; if (q) { const d = 矩の隔たり(x - q.x, y - q.y, q.hw, q.hh); if (d < 13.5) return true; }
  for (let i = 0; i < n; i++) { const l = 形.層[i], d = 隔(l.形, x, y); if (d > 260) return false; if (i === n - 1 ? d < 13.5 : d > -8 && d < 13.5) return true;
    for (const g of l.門) { const { u, v } = 軸へ(g.軸, x, y), 半 = g.軸.half; if ((Math.abs(u - g.off) < g.w * 0.62 && v > 半 - 70 && v < 半 + 形.t) || (Math.abs(u - g.off) < g.w * 1.5 + 8 && v > 半 && v < 半 + 形.t * 2 + g.masu + 8) || (Math.abs(u - g.開) < g.w * 0.7 && v > 半 && v < 門先のv(形, g, l) + 14)) return true; } }
  return false;
}

/* ---- 元を整える ---- */
export function 折の元を整える(元, 層, 形) {
  const { x: cx, y: cy, 平 } = 形, 板 = 層.板, { w, h, s } = 板, N = w * h, 自 = new Float32Array(N), 隔値 = new Float32Array(N), 隔て = (x, y) => 折の隔たり(形, x - cx, y - cy);
  for (let o = 0; o < N; o++) { 自[o] = 板.V[o] * 板.刻; 隔値[o] = 隔て((o % w) * s, ((o / w) | 0) * s); }
  /* 海と湖。堀の外を軍勢が回れるだけの幅を陸に直す（山の城は、崖の下の水を残すので狭く） */
  const 陸幅 = 平 ? 140 : 60; if (層.水) { const L = 層.水, V = Uint8Array.from(L.V), 濡 = []; for (let o = 0; o < V.length; o++) if (V[o]) 濡.push(Math.max(0, 自[Math.min(N - 1, o)])); const 面 = 並べて(濡, 0.5);
    for (let o = 0; o < V.length; o++) { if (!V[o]) continue; const d = 隔て((o % L.w) * L.s, ((o / L.w) | 0) * L.s); if (d < 陸幅) { V[o] = 0; if (o < N) 自[o] = Math.max(自[o], 面 + 3 + 3 * clamp(1 - d / 陸幅, 0, 1)); } } 層.水 = { ...L, V }; }

  /* 高さ。平城は、城の下と堀のまわりを一枚の平らな土地にならし、まわりへなだらかに戻す。山と丘の城は、もとの土地のまま（城の下だけ、細かな角を一度ならす） */
  const 均 = ならす(自, w, h, 平 ? 3 : 1, 平 ? 2 : 1), 内 = [], 出 = new Float32Array(N); for (let o = 0; o < N; o++) if (隔値[o] < 30) 内.push(均[o]);
  const 岸 = 並べて(内, 0.5), 戻 = clamp((並べて(内, 0.95) - 並べて(内, 0.05)) / 0.03, 200, 560);
  for (let o = 0; o < N; o++) { const d = 隔値[o]; 出[o] = 平 ? (d > 60 + 戻 ? 自[o] : mix(岸, 自[o], sm(60, 60 + 戻, d))) : mix(均[o], 自[o], sm(60, 260, d)); }
  const 読む = (V) => (x, y) => { const a = clamp(x / s, 0, w - 1.001), b = clamp(y / s, 0, h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * w + i; return (V[o] * (1 - u) + V[o + 1] * u) * (1 - v) + (V[o + w] * (1 - u) + V[o + w + 1] * u) * v; };
  const 高さ = 読む(出), 今の水 = 水まで(層.水), 昔 = 昔の川(形, 読む(均), 岸, 隔て), 川 = [...川を堀へ(先細り(本流へ(元.川, 今の水), 元.FW, 元.FH, 今の水), 形, 岸, 隔て), ...昔];
  層.板 = { ...板, V: 出, 刻: 1 };

  /* 森。平城は堀の外百三十歩まで、山の城は曲輪のきわだけ伐る（残りは、起こしたあとで 折を開く） */
  { const L = 層.林, V = Uint8Array.from(L.V), 伐 = 平 ? 130 : 30; for (let o = 0; o < V.length; o++) if (V[o] && 隔て((o % L.w) * L.s, ((o / L.w) | 0) * L.s) < 伐) V[o] = 0; 層.林 = { ...L, V }; }
  const 水か = (x, y) => { const L = 層.水; return !!L && !!L.V[clamp(Math.round(y / L.s), 0, L.h - 1) * L.w + clamp(Math.round(x / L.s), 0, L.w - 1)]; };
  const 川に掛かる = (v) => 昔.some((r) => r.点.some((p) => Math.hypot(p[0] - v.x, p[1] - v.y) < v.r + r.幅 / 2 + 40));
  const 村 = 元.村.filter((v) => Math.hypot(v.x - cx, v.y - cy) > 形.域r + v.r + 120 && 隔て(v.x, v.y) > v.r + 260 && !川に掛かる(v)), 道 = 道をつなぐ(元, 形, 川, 高さ, 水か, 隔て);
  return { ...元, 川, 村, 道, 城の道: 道.城, 城の地: { 水堀: 形.輪ら.some((R) => R.水), 岸, 水位: 岸 - 水の下がり, 戻 } };
}
/* 縄にある、昔の川筋。水の位は、城の堀のそばでは堀の水面に合わせ、離れるほど土地に合わせる（上から下へ、上がることのないように） */
function 昔の川(形, 地, 岸, 隔て) {
  return (形.縄.川 || []).map((r) => { const P = []; r.点.forEach(([x, y], i) => { const b = r.点[i + 1]; P.push([形.x + x, 形.y + y]); if (b) { const n = Math.floor(Math.hypot(b[0] - x, b[1] - y) / 70); for (let k = 1; k < n; k++) P.push([形.x + mix(x, b[0], k / n), 形.y + mix(y, b[1], k / n)]); } });
    let Q = P; for (let q = 0; q < 6; q++) Q = Q.map((p, k) => (k && k < Q.length - 1 ? [(Q[k - 1][0] + p[0] * 2 + Q[k + 1][0]) / 4, (Q[k - 1][1] + p[1] * 2 + Q[k + 1][1]) / 4] : p));
    const 城 = 岸 - 水の下がり + 川の上げ, 近 = Q.map((p) => 隔て(p[0], p[1])), 芯 = 近.indexOf(Math.min(...近)), 位 = Q.map((p, k) => mix(城, 地(p[0], p[1]) - 2.8, sm(120, 1100, 近[k])));
    for (let k = 芯 - 1; k >= 0; k--) 位[k] = Math.max(位[k], 位[k + 1]); for (let k = 芯 + 1; k < 位.length; k++) 位[k] = Math.min(位[k], 位[k - 1]);
    return { 名: r.名, 幅: r.幅, 河原: r.河原 || 0, 点: Q.map((p, k) => [p[0], p[1], 位[k]]) }; });
}

/* 平城の水堀を横切る細い流れ。堀が受けて、向こうの岸からまた流れ出る（曲輪の中には、川を通さない）。水の位は、堀のそばでは堀の水面に合わせる */
function 川を堀へ(川ら, 形, 岸, 隔て) {
  const 広 = Math.max(0, ...形.輪ら.filter((R) => R.水).map((R) => R.幅)), 城 = 岸 - 水の下がり + 川の上げ, 名ら = new Set(); if (!形.平 || !広) return 川ら;
  const 出 = 川ら.flatMap((r) => {
    const P = []; r.点.forEach((a, i) => { const b = r.点[i + 1]; P.push(a); if (b) { const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 24); for (let k = 1; k < n; k++) P.push([0, 1, 2].map((q) => mix(a[q], b[q], k / n))); } });
    const 隔 = P.map((p) => 隔て(p[0], p[1])); if (!隔.some((d) => d < -広 * 0.9)) return [r];
    const 片 = []; let 今 = null; P.forEach((p, k) => { if (隔[k] > -広 * 0.5) { if (!今) { 今 = { 点: [], 頭: k > 0, 尾: false }; 片.push(今); } 今.点.push([p[0], p[1], mix(城, p[2], sm(60, 700, 隔[k]))]); } else { if (今) 今.尾 = true; 今 = null; } });
    return 片.filter((q) => q.点.length > 2).map((q, i) => { const L = q.点; if (q.頭) for (let k = 1; k < L.length; k++) L[k][2] = Math.min(L[k][2], L[k - 1][2]); else for (let k = L.length - 2; k >= 0; k--) L[k][2] = Math.max(L[k][2], L[k + 1][2]);
      const 名 = i ? `${r.名}の${i + 1}` : r.名; 名ら.add(名); return { ...r, 名, 点: L }; }); });
  形.注ぐ = 名ら; return 出;
}

/* 昔の川の水の濃さ（buhin.js 水の帯 の「浅さ」）。城のそばでは負の数を渡して、堀と同じ色の、下の透けない水にする（fude.js 水面）。
   透ける水のままだと、下に敷いた堀の水面の升目が、川の中に段々に見えてしまう */
const 川の浅さ = (形) => { const 名ら = new Set([...(形.縄.川 || []).map((r) => r.名), ...(形.注ぐ || [])]), 広 = Math.max(0, ...形.輪ら.map((R) => R.幅)); return 名ら.size ? (x, y, r) => (名ら.has(r.名) ? mix(-0.3, 0.25, sm(40, 320, 折の隔たり(形, x - 形.x, y - 形.y) - 広)) : 0.25) : null; };

/* ---- 段。起こした盤（八歩おき）の、城のところの高さを書き入れる ---- */
export function 折の段を付ける(V, 素, gw, gh, s, 形0, 地, 川の縁 = null) {
  const 形 = { ...形0 }, { x: cx, y: cy, t, 平, 出城 } = 形, 余 = 平 ? 150 : 340, 下 = Math.max(形.外[1], 出城 ? 出城.y + 出城.hh + 40 + 出城.堀 : 0);
  const i0 = Math.max(0, Math.floor((cx - 形.外[0] - 余) / s)), i1 = Math.min(gw - 1, Math.ceil((cx + 形.外[0] + 余) / s)), j0 = Math.max(0, Math.floor((cy - 形.外[1] - 余) / s)), j1 = Math.min(gh - 1, Math.ceil((cy + 下 + 余) / s)), w = i1 - i0 + 1, h = j1 - j0 + 1, 台 = new Float32Array(w * h);
  const 引く = (F, x, y) => { const a = clamp((x + cx) / s - i0, 0, w - 1.001), b = clamp((y + cy) / s - j0, 0, h - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * w + i; return (F[o] * (1 - u) + F[o + 1] * u) * (1 - v) + (F[o + w] * (1 - u) + F[o + w + 1] * u) * v; };
  const 升ごと = (f) => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f((j - j0) * w + i - i0, j * gw + i, i * s - cx, j * s - cy); };
  let 差 = null;
  if (!平) 差 = 山の台(形, 台, V, 素, 升ごと, 引く);
  const 段 = 折の段(形, 差 && ((x, y) => 引く(差, x, y)));
  /* 平城の台丈は、堀の内ではどこも同じ高さ。堀の外は、起こした土地へ戻す（そばを流れる川の掘り込みは、堀の外の坂のうちから。堀と川のあいだに、細い土の筋を残さない） */
  /* 堀の外の地面が水面より低い所（田の起伏など）には、低い土手を付ける。流れのきわは、そのまま */
  const 守る = 形.輪ら[0] && 形.輪ら[0].水 ? (h, d, k) => Math.max(h, mix(h, 地.岸 - 水の下がり + 土手 - Math.max(0, d - 土手の幅) * 土手の落ち, 川の縁 ? sm(2, 12, 川の縁[k]) : 1)) : (h) => h;
  if (平) 升ごと((o, k, x, y) => { const d = 折の隔たり(形, x, y), v = V[k]; 台[o] = d <= -岸の坂 ? 地.岸 : v < 地.岸 - 0.8 ? 守る(mix(地.岸, v, clamp(1 + d / 岸の坂, 0, 1)), d, k) : mix(地.岸, v, sm(4, 60, d)); });
  升ごと((o, k, x, y) => { V[k] = 台[o] + (差 || 折の隔たり(形, x, y) < 1 ? 段(x, y) : 0); });
  const 台丈 = (x, y) => 引く(台, x - cx, y - cy), 段を = (x, y, 堀だけ, 立つ) => 段(x - cx, y - cy, 堀だけ, 立つ);
  /* 地丈 … 堀と曲輪の段を除いた、土地の高さ（山の城では、曲輪の足もとの高さ）。傾き・高みの利・見通し（ba.js）は、これで量る */
  const 地丈 = 差 ? (x, y) => 引く(台, x - cx, y - cy) + 引く(差, x - cx, y - cy) : 台丈;
  return { 形, ...地, 川の浅さ: 川の浅さ(形), 台丈, 地丈, 段: 段を, 立丈: 立つ高さ(形, 台丈, 段を) };
}
/* 人の立つ高さ（台丈＋段）。兵の数だけ毎コマ引くので、四歩ごとの目で一度だけ量って控え、あいだは均して読む */
function 立つ高さ(形, 台丈, 段) {
  const 刻 = 4, x0 = Math.floor((形.x - 形.外[0] - 40) / 刻), y0 = Math.floor((形.y - 形.外[1] - 40) / 刻), w = Math.ceil((形.外[0] * 2 + 80) / 刻) + 2, h = Math.ceil((形.外[1] * 2 + 80) / 刻) + 2, F = new Float32Array(w * h).fill(NaN);
  const 目 = (i, j) => { const o = j * w + i, v = F[o]; if (v === v) return v; const x = (i + x0) * 刻, y = (j + y0) * 刻; return (F[o] = 台丈(x, y) + 段(x, y, false, true)); };
  return (x, y) => { const a = x / 刻 - x0, b = y / 刻 - y0, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 台丈(x, y) + 段(x, y, false, true); const u = a - i, v = b - j, p = 目(i, j), q = 目(i + 1, j), r = 目(i, j + 1), z = 目(i + 1, j + 1);
    if (Math.max(p, q, r, z) - Math.min(p, q, r, z) > 4) return 目(Math.round(a), Math.round(b));      // 塀と崖のきわは、上か下のどちらかに立つ（あいだの高さに浮かないように）
    return (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + z * u) * v; };
}
/* 台丈に足す分。x・y は芯から。堀だけ・立つ の意味は、shirogata.js 城の段 と同じ。外段 … 山の城の、城の外の土地と台丈の差 */
export function 折の段(形, 外段 = null) {
  const { t, 層, 出城, 平 } = 形;
  const 底 = (R, l) => (R.水 ? (平 ? -水の深さ : l.下 - 水の深さ) : l.下 - 空堀の深さ);
  /* 門の前の台（枡形の立つ所）から堀へ、どれだけ下りたか。〇 … 台の上、一 … 堀の底。台は、塀の線から 沈み だけ内へ入った四角（kuruwa.js 張り出しを足す）。
     曲輪の辺より広い台は、塀の外へ張り出した所の裏側にも、堀が回る */
  const 台を離れ = (l, x, y) => { let 良 = 1; for (const g of l.門) { const { u, v } = 軸へ(g.軸, x, y), a = Math.max(0, Math.abs(u - g.off) - g.w * 1.5 - 4), b = Math.max(0, v - g.軸.half - t - g.masu, g.軸.half - 沈み - v); if (a > 40 || b > 40) continue; 良 = Math.min(良, clamp((Math.hypot(a, b) - 台の余) / 台の坂, 0, 1)); } return 良; };
  return (x, y, 堀だけ = false, 立つ = false) => {
    let v = 外段 ? 外段(x, y) : 0, 前 = -Infinity;
    for (const l of 層) { const d = 隔(l.形, x, y), R = l.堀; if (d > 260) break;
      let 外 = v;
      if (R) { const e = 隔(R.形, x, y) - R.内, 土居 = 前 > -22 && (d > 12 || 前 >= 10);      // 土居 … 内の堀が外の曲輪の塀に突き当たる所。塀の下と、その外は掘らない
        if (e < 0 && !堀だけ) v = 外 = l.下;
        if (e < R.幅 && d > -1 && !R.切岸 && !土居) { const 掘 = Math.min(台を離れ(l, x, y), (R.幅 - e) / 岸の坂) * (1 - 橋か(R, x, y)) * 掘る割(R, x, y); if (掘 > 0) v = 外 = mix(v, 堀だけ ? 底(R, l) - l.下 : 底(R, l), Math.min(1, 掘)); } }
      if (!堀だけ) { if (d < t) v = 立つ ? (d < 5 ? l.上 : l.下) : mix(l.上, 外, sm(-9, -1, d));      // 段は塀の線の内寄りで落とす。石垣や土塁の面（shiroe.js）の裏に隠れる
        for (const g of l.門) { const { u, v: q } = 軸へ(g.軸, x, y); if (Math.abs(u - g.off) > g.w / 2 + 9) continue; const a = g.軸.half + t + g.masu + t, b = g.軸.half - 坂の奥; if (q > b && q < a) v = mix(l.下, l.上, sm(0, 1, (a - q) / (a - b))); } }
      前 = d; }
    if (出城) { const X = x - 出城.x, Y = y - 出城.y, d = 矩の隔たり(X, Y, 出城.hw, 出城.hh);      // 出城は四角のまま（shirogata.js 城の段 と同じ式）
      if (d < t) { if (堀だけ) return 0; v = 立つ ? (d < 5 ? 出城.上 : 0) : mix(出城.上, 0, sm(-4, 4, d)); for (const g of 出城.門) if (Math.abs(X - g.off) < g.w / 2 + 4 && Y > 出城.hh - 24) v = mix(出城.上, 0, sm(出城.hh - 24, 出城.hh + t, Y)); if (Math.abs(X - 出城.口.off) < 出城.口.w / 2 + 3 && Y < -出城.hh + 22) v = mix(出城.上, 0, sm(出城.hh - 22, 出城.hh + t, -Y)); }
      else if (d < t + 出城.堀) { const 掘 = Math.min(1, (d - t) / 7, (t + 出城.堀 - d) / 7), 渡 = (Y > 0 && Math.abs(X - 出城.門[0].off) <= 出城.門[0].w * 0.8) || (Y < 0 && Math.abs(X - 出城.口.off) <= 出城.口.w * 0.8); if (!渡) v = -12 * 掘; } }
    return v; };
}
/* 山と丘の城の台丈。曲輪ごとに、そこの土地の高さから（縄に決めがあればそれで）地の高さを決め、層の 上 を引いたものを、曲輪とその際では平らな台丈とする。
   曲輪と曲輪のあいだは、塀のきわではなだらかにつなぎ（塀の足もとと天端の差を、層の段差に保つため）、塀から離れた内側では、もとの土地に合わせる。
   城の外は、曲輪の足もとから 盛り・切り の傾きより急にならないように、もとの土地を切り盛りした高さ。門の先は、登って来られる緩さの坂にする。
   返すものは、城の外の土地の高さと台丈の差 */
const 門前の坂0 = 0.2, 門前の先0 = 260;                          // 門の先の坂のいちばん急な傾きと、その長さ（尾根の城では、縄の 坂・坂の先 で、もとの尾根なりに急にする）
const 坂の候補 = [[門前の坂0, 門前の先0], [0.26, 260], [0.33, 220], [0.4, 180], [0.5, 120], [0.6, 90]];      // 門ごとに試す、坂の傾きと長さ
const 門前の盛り = 12;                                          // 門から百三十歩より先で、坂のために盛る（削る）高さの限り。山なりの急な所へ、細長い土手を伸ばさない
const 門脇の坂 = 0.75;                                          // 門の先の坂の、両脇の落ち（尾根なりに丸く落とす）
const 段の縁 = 1.15;                                           // 同じ曲輪の中の、高さの違う平らどうしの境の傾き（土手や低い石垣の代わり。城の内なので、足には効かない）
function 山の台(形, 台, V, 素, 升ごと, 引く) {
  const 台ら = 形.台ら, n = 形.層.length, 拾 = 台ら.map(() => []);
  升ごと((o, k, x, y) => { 台[o] = 素[k]; 台ら.forEach((q, i) => { if (隔(q.形, x, y) < -6) 拾[i].push(素[k]); }); });
  const 地 = 台ら.map((q, i) => (q.高 != null ? q.高 : 並べて(拾[i], 0.62)));
  /* 奥の曲輪ほど高く。外の層のいちばん低い曲輪より、八歩は上げる */
  for (let i = 1; i < n; i++) { const 外 = Math.min(...台ら.map((q, k) => (q.i === i - 1 ? 地[k] : Infinity))); 台ら.forEach((q, k) => { if (q.i === i) 地[k] = Math.max(地[k], 外 + 8); }); }
  const 平均 = (i) => { const L = 地.filter((_, k) => 台ら[k].i === i); return L.reduce((a, v) => a + v, 0) / Math.max(1, L.length); };
  段を積む(形, 形.層.map((_, i) => 形.縄.層[i].高差 ?? (i ? clamp(平均(i) - 平均(i - 1), 12, 22) : 14)));
  const 元 = 台ら.map((q, k) => 地[k] - 形.段上[q.i]), 足 = 台ら.map((q, k) => 地[k] - 形.段差[q.i]), 差 = new Float32Array(台.length); 形.台ら = 台ら.map((q, k) => ({ ...q, 地: 地[k] }));
  const 基を = (x, y) => { let 和 = 0, 重 = 0; 台ら.forEach((q, i) => { const g = 1 / (Math.max(0, 隔(q.形, x, y) - 26) + 1.5) ** 2; 和 += 元[i] * g; 重 += g; }); return 和 / 重; };
  /* 外の門の先。門の前の台の端から、足もとの高さを起点に、門前の坂 より急にならないようにする */
  const 門先 = 形.層[0].門.map((g) => { const p = 軸から(g.軸, g.開, g.軸.half + 形.t * 2 + g.masu); return { g, v0: 門先のv(形, g) - 4, z: 基を(p.x, p.y) }; });
  const 外形 = 形.層[0].形, 坂の丈 = (h, z, e, 横, 坂, 先) => { const s = 坂 * Math.max(0, e) + 門脇の坂 * Math.max(0, 横 + 14) ** 2 / (Math.max(0, 横 + 14) + 26); if (形.縄.坂 != null) return mix(clamp(h, z - s, z + s), h, Math.max(sm(8, 90, 横), sm(先, 先 + 120, e))); const 差 = clamp(h, z - s, z + s) - h, 限 = mix(90, 門前の盛り, sm(10, 130, e)); return mix(h + Math.sign(差) * 限 * (1 - Math.exp(-Math.abs(差) / 限)), h, Math.max(sm(8, 90, 横), sm(先, 先 + 120, e))); };
  /* 縄に坂の指定が無ければ、門ごとに 坂の候補 を門の先の筋で試し、いちばん急な四十八歩が、いちばん緩くなるものを選ぶ。もとの山肌が急な所で門のきわだけを
     緩くすると、その先がもとの山肌より急になるため */
  const V片 = new Float32Array(台.length); 升ごと((o, k) => { V片[o] = V[k]; });
  for (const q of 門先) {
    if (形.縄.坂 != null) { q.坂 = 形.縄.坂; q.先 = 形.縄.坂の先 ?? 門前の先0; continue; }
    const 元 = []; for (let e = 0; e <= 456; e += 8) { const { x, y } = 軸から(q.g.軸, q.g.開, q.v0 + e), 離 = 折の隔たり(形, x, y), 自 = mix(引く(台, x, y), 引く(V片, x, y), sm(20, 150, 離)), 外離 = 隔(外形, x, y), f = Math.max(0, 外離 - 13), 基 = 基を(x, y); 元.push(外離 > 300 ? 自 : clamp(自, 基 - 盛り * f, 基 + 切り * f)); }
    let 良 = Infinity; for (const [坂, 先] of 坂の候補) { const z = 元.map((h, i) => 坂の丈(h, q.z, i * 8, -20, 坂, 先)); let 急 = 0; for (let i = 0; i + 6 < z.length; i++) 急 = Math.max(急, Math.abs(z[i + 6] - z[i]) / 48); if (急 < 良 - 0.02) { 良 = 急; q.坂 = 坂; q.先 = 先; } }
    q.急 = 良;
  }
  const 坂に = (h, x, y) => { for (const { g, v0, z, 坂, 先 } of 門先) { const { u, v } = 軸へ(g.軸, x, y), e = v - v0, 横 = Math.abs(u - g.開) - g.w * 0.8 - Math.max(0, e) * 0.12; if (e < -40 || e > 先 + 120 || 横 > 90) continue; h = 坂の丈(h, z, e, 横, 坂, 先); } return h; };
  升ごと((o, k, x, y) => { let 近 = Infinity, 奥 = -1, 壁 = Infinity; const 離 = 折の隔たり(形, x, y), 自 = mix(素[k], V[k], sm(20, 150, 離));
    for (const l of 形.層) { const d = 隔(l.形, x, y); 壁 = Math.min(壁, Math.abs(d)); if (d > 0) break; 奥 = l.i; }
    for (const q of 台ら) 近 = Math.min(近, 隔(q.形, x, y));
    const 基 = 基を(x, y);
    if (奥 >= 0) { const 高 = 形.段上[奥], 低2 = Math.max(...台ら.map((q, i) => (q.i === 奥 ? 地[i] - 段の縁 * Math.max(0, 隔(q.形, x, y) - 3) : -Infinity))), 上2 = Math.min(...台ら.map((q, i) => (q.i === 奥 ? 地[i] + 段の縁 * Math.max(0, 隔(q.形, x, y) - 3) : Infinity))), 内 = 低2 > 上2 ? (低2 + 上2) / 2 : clamp(自, 低2, 上2);
      台[o] = mix(基, 内 - 高, sm(4, 46, 近) * sm(16, 64, 壁)); 差[o] = 0; return; }
    /* 城の外。いちばん外の塀の線から十三歩までは塀の足もとの高さ、その先は、盛り土と切岸の傾きの内に収めて、もとの山肌へつなぐ */
    const 外離 = 隔(外形, x, y), e = Math.max(0, 外離 - 13), 外 = 坂に(外離 > 300 ? 自 : clamp(自, 基 - 盛り * e, 基 + 切り * e), x, y), 台丈 = mix(基, 外, sm(30, 76, 外離)); 台[o] = 台丈; 差[o] = 外 - 台丈; });
  return 差;
}

/* ---- 起こして草木を置いたあとの盤を、城のまわりだけ伐り開く ---- */
export function 折を開く(実, 波) {
  const { 形 } = 実.城, { x: cx, y: cy, 平 } = 形, { gw, gh, s, 森, 柴, 耕, 畑, 田 } = 実, 限 = Math.max(形.外[0], 形.外[1], 形.出城 ? 形.出城.y + 形.出城.hh : 0) + 260;
  const 揺 = (x, y) => (波(x / 210 + 40, y / 210 + 40) + 0.5 * 波(x / 78 + 90, y / 78 + 90)) * (平 ? 60 : 30);
  for (let j = Math.max(0, Math.floor((cy - 限) / s)); j <= Math.min(gh - 1, (cy + 限) / s); j++) for (let i = Math.max(0, Math.floor((cx - 限) / s)); i <= Math.min(gw - 1, (cx + 限) / s); i++) { const o = j * gw + i, x = i * s - cx, y = j * s - cy, d = 折の隔たり(形, x, y), k = 平 ? 1 - sm(70, 130, d + 揺(x, y)) : 1 - sm(10, 62, d + 揺(x, y)); if (k <= 0) continue;
    if (!平 && 柴 && d > 12) 柴[o] = Math.max(柴[o], Math.max(森[o] * 0.62, 150) * k); if (森[o]) 森[o] *= 1 - k; if (柴) 柴[o] *= sm(-10, 平 ? 60 : 34, d); for (const V of [耕, 畑, 田]) if (V) V[o] *= 1 - k; }
  const 立木 = (実.立木 || []).filter((q) => 折の隔たり(形, q.x - cx, q.y - cy) > (平 ? 26 : 40));
  実.立木 = [...立木, ...折の木(形)]; return 実;
}

/* 小さいものから取り出す山（二分木）。広い平城では、並びを端からなめると一分より長くかかった */
const 山へ積む = (山, 物) => { let i = 山.length; 山.push(物); while (i) { const p = (i - 1) >> 1; if (山[p][0] <= 物[0]) break; 山[i] = 山[p]; i = p; } 山[i] = 物; };
const 山から取る = (山) => { const 頭 = 山[0], 物 = 山.pop(), n = 山.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && 山[c + 1][0] < 山[c][0]) c++; if (山[c][0] >= 物[0]) break; 山[i] = 山[c]; i = c; } 山[i] = 物; } return 頭; };

/* 曲輪の中を人が通う道（絵だけ）。門の内から、次の曲輪の門の土橋の先まで、堀と塀を避けて引く。[点の並び, 幅] の並び */
export function 折の道(形) {
  if (形.道ら) return 形.道ら;
  const { 層, t, x: cx, y: cy } = 形, g = 14, 半x = Math.ceil(形.外[0] / g) + 1, 半y = Math.ceil(形.外[1] / g) + 1, w = 半x * 2 + 1, h = 半y * 2 + 1, 出 = [], X = (o) => ((o % w) - 半x) * g, Y = (o) => (((o / w) | 0) - 半y) * g, 升 = (x, y) => clamp(Math.round(y / g) + 半y, 0, h - 1) * w + clamp(Math.round(x / g) + 半x, 0, w - 1);
  const 内口 = (q) => 軸から(q.軸, q.off, q.軸.half - 40), 外口 = (l, q) => 軸から(q.軸, q.開, 門先のv(形, q, l) + 14);
  for (let i = 0; i + 1 < 層.length; i++) { const a = 層[i], b = 層[i + 1], 費 = new Float32Array(w * h);
    for (let o = 0; o < 費.length; o++) { const x = X(o), y = Y(o), d = -隔(a.形, x, y), e = b.堀 ? 隔(b.堀.形, x, y) - b.堀.内 - b.堀.幅 : 隔(b.形, x, y) - t - 50; 費[o] = d < 16 || e < 5 ? 1e9 : 1 + 2.2 * Math.max(0, 1 - Math.min(d - 16, e - 5) / 34); }
    const 引く = (始, 終) => { const 距 = new Float64Array(w * h).fill(1e18), 親 = new Int32Array(w * h).fill(-1), A = 升(始.x, 始.y), B = 升(終.x, 終.y), 山 = [[0, A]]; 距[A] = 0;
      while (山.length) { const [v, o] = 山から取る(山); if (v > 距[o]) continue; if (o === B) break; const p = o % w, q = (o / w) | 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const P = p + x, Q = q + y; if ((!x && !y) || P < 0 || Q < 0 || P >= w || Q >= h) continue; const k = Q * w + P; if (費[k] > 1e8 && k !== B) continue; const c = v + Math.hypot(x, y) * (費[k] > 1e8 ? 1 : 費[k]); if (c < 距[k]) { 距[k] = c; 親[k] = o; 山へ積む(山, [c, k]); } } }
      if (親[B] < 0) return null; let P = []; for (let o = B; o >= 0; o = 親[o]) P.push([X(o), Y(o)]); P.reverse(); P[0] = [始.x, 始.y]; P[P.length - 1] = [終.x, 終.y]; for (let o = B; o >= 0; o = 親[o]) if (費[o] < 1e8) 費[o] *= 0.6;
      for (let q = 0; q < 6; q++) P = P.map((p, k) => (k && k < P.length - 1 ? [(P[k - 1][0] + p[0] * 2 + P[k + 1][0]) / 4, (P[k - 1][1] + p[1] * 2 + P[k + 1][1]) / 4] : p)); return { 長: 距[B], P }; };
    const 済 = new Set(), 足す = (p, q) => { const r = 引く(内口(p), 外口(b, q)); if (r) { 出.push([r.P.map(([x, y]) => [x + cx, y + cy]), 21]); 済.add(p); 済.add(q); } };
    const 近 = (p, L, 所) => L.map((q) => ({ q, d: Math.hypot(所(q).x - p.x, 所(q).y - p.y) })).sort((x, y) => x.d - y.d)[0];
    for (const p of a.門) { const k = 近(内口(p), b.門, (q) => 外口(b, q)); if (k) 足す(p, k.q); } for (const q of b.門) if (!済.has(q)) { const k = 近(外口(b, q), a.門, 内口); if (k) 足す(k.q, q); }
    for (const q of b.門) { const v = 門先のv(形, q, b), p = (z) => { const e = 軸から(q.軸, q.開, z); return [e.x + cx, e.y + cy]; }; 出.push([[p(v + 14), p(q.軸.half + t * 2 + q.masu)], q.w * 0.55]); } }
  { const 奥 = 層[層.length - 1]; for (const q of 奥.門) { const a = 内口(q); 出.push([[[a.x + cx, a.y + cy], [mix(a.x, 奥.芯[0], 0.5) + cx, mix(a.y, 奥.芯[1], 0.5) + cy]], 21]); } }
  return (形.道ら = 出);
}
/* 曲輪の中の木（shirogata.js 曲輪の木 の折れ線の版。塀ぎわと隅に多く、門・通い道・建物・矢倉のそばには植えない） */
function 折の木(形) {
  const { 層, x: cx, y: cy, m, 坂 } = 形, 出 = [], 道 = 折の道(形), 天 = m.天守 && m.天守所, 点線 = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
  層.forEach((l, i) => { const 次 = 層[i + 1], [x0, y0, x1, y1] = l.形.枠, 間 = 坂 ? 40 : 50, 密 = (i === 層.length - 1 ? 0.10 : i === 0 ? 0.34 : 0.24) * (0.62 + 0.5 * 坂);
    for (let j = Math.floor(y0 / 間); j * 間 < y1; j++) for (let k = Math.floor(x0 / 間); k * 間 < x1; k++) { const x = (k + 鳴(k, j, i * 7 + 11)) * 間, y = (j + 鳴(k, j, i * 7 + 12)) * 間, 際 = -隔(l.形, x, y); if (際 < 21) continue; const 内際 = 次 ? (次.堀 ? 隔(次.堀.形, x, y) - 次.堀.内 - 次.堀.幅 : 隔(次.形, x, y) - 20) : 1e9; if (内際 < 12) continue;
      const 縁 = Math.min(際, 内際 + 14), g = 鳴(k, j, i * 7 + 13), 群 = 鳴(Math.floor(k / 3), Math.floor(j / 3), i * 7 + 14); if (g > 密 * (縁 < 62 ? 1.9 : 0.45) * (0.25 + 1.5 * 群)) continue;
      if ((m.普請 || []).some((f) => Math.hypot(x - f.x, y - f.y) < Math.hypot(f.w, f.h) / 2 + 20) || m.fac.some((f) => Math.hypot(x - f.x, y - f.y) < f.r + 24) || (天 && Math.hypot(x - 天.x, y - 天.y) < 天.半 * 1.5 + 20) || 道.some(([p, w]) => p.some((q, n) => n && 点線(x + cx, y + cy, p[n - 1], q) < w / 2 + 12))) continue;
      if ([[l, true], [次, false]].some(([q, 内か]) => q && q.門.some((h) => { const { u, v } = 軸へ(h.軸, x, y), 半 = h.軸.half; return 内か ? Math.abs(u - h.off) < h.w * 0.9 && v > 半 - 130 && v < 半 + 20 : Math.abs(u - h.off) < h.w * 1.8 && v > 半 - 10 && v < 半 + h.masu + 130; }))) continue;
      const c = 鳴(k, j, i * 7 + 15), e = 鳴(k, j, i * 7 + 16); 出.push({ x: x + cx, y: y + cy, 丈: c < 0.72 ? 13 + e * 13 : 4 + e * 4, 型: c < 0.24 ? 3 : c < 0.46 ? 7 : c < 0.72 ? Math.floor(e * 2.99) : 6 }); } });
  return 出;
}
