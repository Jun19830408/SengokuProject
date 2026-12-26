/* 兵の棚。いまのゲームの立体の兵（battle/rittai.js）を、眺めの高さ（仰角）と日の向きに合わせて焼き、
   札の束（一度に描ける四角の並び）にする。長柄・指物の竿・矢は、立体の所の二点を結ぶ細い札にする。
   砲煙・土煙・火も同じ束に入れ、奥から手前へ並べて一度に描く */
import { 兵の部品, 指物の部品, 馬印の部品, 部品を描く, 焼く眺めを据える, 焼く眺めを戻す, 指物の寸, 槍の寸, 馬印の寸, 色組 } from "../rittai.js";
import { 鍵の仕様, 鍵を組む, 種番, 馬印の姿, 動時 } from "../rittai_fuda.js";
import { 組の見た目 } from "../shinga.js";
import { 射の端 } from "../draw.js";
import { TAU, rad, clamp, 画布 } from "./gl.js";

const M = 3.2;                                    // 一m の盤の歩（いまのゲームと同じ）
const 仰ら = [3, 10, 18, 27, 37, 48, 62, 80];       // 焼く眺めの高さ（度）。見える高さに近いものを使う
const 印名 = [null, "長旗", "金の扇", "金の唐傘"];
const 倍24 = 16777216;

export function 兵の棚を作る(G, 設 = {}) {
  const gl = G.gl, 寸 = 設.寸 || 1024, 層数 = 設.層 || 12, Kら = 設.K || [56, 30, 16, 8], コマら = 設.コマ || [12, 8, 6, 4], 日方数 = 設.日方数 || 8, 即 = !!設.即, 側色 = 設.側色 || null;      // 側色 … 小さく映る兵に掛ける旗の側の色（{ P, E, Y }。馬の栗毛や槍の柄の赤みで、藍の隊が朱に見えるのを防ぐ）
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.SRGB8_ALPHA8, 寸, 寸, 層数); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); G.計.絵の量 += 寸 * 寸 * 4 * 層数;
  const 下 = 画布(640, 640), g = 下.getContext("2d", { willReadFrequently: true }), 計 = { 焼: 0, 焼ms: 0, 空け: 0, 札: 0, 影: 0, 兵: 0, 欠: 0, 影欠: 0 };
  let 枚 = 1, 札ら = new Map(), 影札ら = new Map(); const 層ら = Array.from({ length: 層数 }, () => ({ 棚: [], y: 0, 使: 0, 札: [] }));

  /* 場所を取る。背の近い棚へ左から詰める。無ければ、いちばん長く使っていない層を空ける（〇番の層は空けない） */
  const 場所 = (w, h) => { const H = Math.ceil(h / 8) * 8; const 入れる = (L, 番) => { for (const s of L.棚) if (s.h === H && s.x + w <= 寸) { const o = { l: 番, x: s.x, y: s.y }; s.x += w; return o; } if (L.y + H <= 寸) { const s = { y: L.y, h: H, x: w }; L.棚.push(s); L.y += H; return { l: 番, x: 0, y: s.y }; } return null; };
    for (let i = 0; i < 層数; i++) { const o = 入れる(層ら[i], i); if (o) return o; }
    let 古 = -1; for (let i = 1; i < 層数; i++) if (層ら[i].使 < 枚 && (古 < 0 || 層ら[i].使 < 層ら[古].使)) 古 = i; if (古 < 0) return null;
    const L = 層ら[古]; for (const [m, k] of L.札) m.delete(k); L.棚 = []; L.y = 0; L.札 = []; if (控絵[古]) 控絵[古].fill(0); 計.空け++; return 入れる(L, 古); };
  /* 下書きの画布の (0,0,w,h) を、手元の控えへ写す（濃さを先に掛ける）。描く装置へは、一コマぶんを層ごとにまとめて送る（一枚ずつ送ると遅い） */
  const 控絵 = Array.from({ length: 層数 }, () => null), 汚 = Array.from({ length: 層数 }, () => null);
  /* 影の縁を柔らかくする（隣の画素と混ぜる。画布の filter は遅く、使えない機器もあるため） */
  const 濃さを暈す = (d, w, h) => { const e = new Uint8ClampedArray(d.length); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4 + 3, u = i - w * 4, v = i + w * 4; e[i] = (d[u - 4] + 2 * d[u] + d[u + 4] + 2 * d[i - 4] + 4 * d[i] + 2 * d[i + 4] + d[v - 4] + 2 * d[v] + d[v + 4]) / 16; } return e; };
  const 写す = (w, h, 控, m, k, 暈す) => { const o = 場所(w, h); if (!o) return null; let d = g.getImageData(0, 0, w, h).data; if (暈す) d = 濃さを暈す(d, w, h); const B = 控絵[o.l] || (控絵[o.l] = new Uint8Array(寸 * 寸 * 4)); for (let y = 0; y < h; y++) { let p = ((o.y + y) * 寸 + o.x) * 4, i = y * w * 4; for (let x = 0; x < w; x++, p += 4, i += 4) { const a = d[i + 3]; if (a === 255) { B[p] = d[i]; B[p + 1] = d[i + 1]; B[p + 2] = d[i + 2]; } else { B[p] = d[i] * a / 255; B[p + 1] = d[i + 1] * a / 255; B[p + 2] = d[i + 2] * a / 255; } B[p + 3] = a; } }
    const 今 = 汚[o.l]; if (!今) 汚[o.l] = [o.x, o.y, o.x + w, o.y + h]; else { 今[0] = Math.min(今[0], o.x); 今[1] = Math.min(今[1], o.y); 今[2] = Math.max(今[2], o.x + w); 今[3] = Math.max(今[3], o.y + h); }
    const q = 65535 / 寸; Object.assign(控, { l: o.l, u0: (o.x + 0.5) * q, v0: (o.y + 0.5) * q, u1: (o.x + w - 0.5) * q, v1: (o.y + h - 0.5) * q, w: w - 1, h: h - 1 }); 層ら[o.l].札.push([m, k]); return 控; };
  const 送る = () => { let 有 = false; 汚.forEach((r, l) => { if (!r) return; if (!有) { 有 = true; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 寸); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 寸); } gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, r[0]); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, r[1]); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, r[0], r[1], l, r[2] - r[0], r[3] - r[1], 1, gl.RGBA, gl.UNSIGNED_BYTE, 控絵[l]); 汚[l] = null; }); if (有) { gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); } };
  const 下ごしらえ = (w, h) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, w + 2, h + 2); };

  /* いつも使う札（〇番の層）：槍（長さで三つ × 家の色三つ）、竿、矢、煙、土煙、火、地の影 */
  const 常 = {}, 常名 = new Map(); { const 色 = (c, k = 1) => `rgb(${c.map((v) => clamp(Math.round(v * k), 0, 255)).join(",")})`;
    const 作る = (名, w, h, 描) => { 下ごしらえ(w, h); 描(w, h); 常[名] = 写す(w, h, {}, 常名, 名); };
    ["P", "E", "Y"].forEach((側) => [4.5, 3.2, 2.2].forEach((L, i) => 作る(`槍${側}${i}`, 14, 256, (w, h) => { const 穂 = h * 槍の寸.穂 / L; g.fillStyle = 色(槍の寸.木, 0.62); g.fillRect(4, 穂, 6, h - 穂); g.fillStyle = 色(槍の寸.木, 1.12); g.fillRect(5, 穂, 3, h - 穂); g.fillStyle = 色((色組[側] || 色組.P).帯, 0.9); g.fillRect(3.5, 穂 - 1, 7, 7); g.fillStyle = 色(槍の寸.穂色, 0.86); g.beginPath(); g.moveTo(7, 0); g.lineTo(11.5, 穂 * 0.72); g.lineTo(8, 穂); g.lineTo(6, 穂); g.lineTo(2.5, 穂 * 0.72); g.closePath(); g.fill(); g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(6.5, 2, 1, 穂 - 3); })));
    作る("竿", 6, 64, (w, h) => { g.fillStyle = 色(指物の寸.竿色); g.fillRect(1, 0, 4, h); g.fillStyle = 色(指物の寸.竿色, 1.5); g.fillRect(2, 0, 1, h); });
    作る("矢", 8, 64, (w, h) => { g.fillStyle = "#3A3424"; g.fillRect(3, 0, 2, h); g.fillStyle = "#E9E3D2"; g.fillRect(1.5, h - 15, 5, 13); g.fillStyle = "#C8CCD0"; g.fillRect(2.5, 0, 3, 5); });
    const 玉 = (種, 数) => (w, h) => { let s = 種; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const 丸 = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(0.55, `rgba(255,255,255,${a * 0.5})`); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, w, h); }; for (let i = 0; i < 数; i++) { const a = R() * TAU, d = Math.sqrt(R()) * w * 0.24; 丸(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d * 0.85, w * (0.13 + R() * 0.13), 0.30); } };
    [11, 29, 47, 83].forEach((s, i) => 作る(`煙${i}`, 96, 96, 玉(s * 7919, 15)));
    作る("火", 48, 48, (w, h) => { const q = g.createRadialGradient(24, 24, 0, 24, 24, 24); q.addColorStop(0, "rgba(255,250,226,1)"); q.addColorStop(0.25, "rgba(255,214,120,0.9)"); q.addColorStop(1, "rgba(255,150,50,0)"); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    作る("斑", 32, 32, (w, h) => { const q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, "rgba(0,0,0,0.9)"); q.addColorStop(0.5, "rgba(0,0,0,0.6)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, w, h); }); }

  /* 札を焼く。段 … 大きさの番、仰番、日番、旗 … 指物を絵に入れるか、印 … 馬印の番 */
  const 日の向き = [0.5, 0.6, 0.5]; let 日番 = 0;
  const 焼く = (m, k, 鍵, 段, 仰番, 旗, 印) => { const t0 = performance.now(), K = Kら[段], 遠 = K < 24, 種 = (鍵 >>> 16) & 15, o = 鍵の仕様(鍵); o.K = K; o.画 = 1; o.x = 0; o.y = 0; o.細か = K >= 20; o.影 = false; delete o.柄細; delete o.穂細; delete o.口金; delete o.頭;
    焼く眺めを据える(仰ら[仰番], 日の向き); if (遠) { o.焼 = false; o.柄細 = K < 12 ? 0.24 : 0.40; o.穂細 = K < 12 ? 0.22 : 0.36; o.口金 = 0; if (旗) o.指物 = true; if (印) o.馬印 = 印名[印]; } else { o.焼 = true; o.柄無し = true; }
    const C = 種 === 種番.指物 ? 指物の部品({ ...o, 焼: false }) : 種 === 種番.馬印 ? 馬印の部品({ ...o, 焼: false }) : 兵の部品(o), w = C.枠; if (!(w[2] >= w[0])) return null;
    const x0 = Math.floor(w[0]) - 3, y0 = Math.floor(w[1]) - 3, tw = Math.min(638, Math.ceil(w[2]) + 3 - x0), th = Math.min(638, Math.ceil(w[3]) + 3 - y0); 下ごしらえ(tw, th); g.translate(-x0, -y0); 部品を描く(g, C);
    const n = { 鍵: k, K, ax: -x0 - 0.5, ay: -y0 - 0.5, 使: 0, 槍: null, 指: null, 竿: null }; if (!遠) { const 芯 = Math.sin(仰ら[仰番] * rad); if (C.槍) n.槍 = { a: C.槍.世a, b: C.槍.世b, 前: C.槍.z > 芯 }; if (C.指) n.指 = { a: C.指.世肩, b: C.指.世上, 前: C.指.前 }; if (C.竿) n.竿 = { a: C.竿.世a, b: C.竿.世b }; }
    const r = 写す(tw, th, n, m, k); if (r) m.set(k, r); 計.焼++; 計.焼ms += performance.now() - t0; return r; };
  /* 地に落ちる影（真上から見た形。盤の向きのまま） */
  const 影K = 設.影K || 12, 世日 = [0.4, 0.6, 0.6]; const 影を焼く = (k, 鍵, 旗) => { const t0 = performance.now(), o = 鍵の仕様(鍵); o.K = 影K; o.画 = 1; o.x = 0; o.y = 0; o.細か = false; o.影 = true; o.焼 = false; if (旗) o.指物 = true; delete o.頭; 焼く眺めを据える(90, 世日); const C = 兵の部品(o); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of C.影) for (const [x, y] of p) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } if (!(c >= a)) return null;
    const x0 = Math.floor(a) - 3, y0 = Math.floor(b) - 3, tw = Math.min(638, Math.ceil(c) + 3 - x0), th = Math.min(638, Math.ceil(d) + 3 - y0); 下ごしらえ(tw, th); g.translate(-x0, -y0); g.fillStyle = "#000"; for (const p of C.影) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); } const n = { ax: -x0 - 0.5, ay: -y0 - 0.5, K: 影K }; const r = 写す(tw, th, n, 影札ら, k, true); if (r) 影札ら.set(k, r); 計.焼++; 計.焼ms += performance.now() - t0; return r; };

  /* 姿の間引き。小さく映る兵ほど、コマと色と被り物の違いを省く */
  const 間引く = (鍵, 段) => { let 姿 = 鍵 & 255; const コマ = コマら[段]; if (姿 >= 32 && 姿 < 80 + 24) { if (姿 < 80) { const b = 32 + 24 * (((姿 - 32) / 24) | 0), q = 24 / コマ; 姿 = b + Math.floor(Math.floor((姿 - b) / q) * q); } } else if (姿 >= 8 && 姿 < 18 && 段 > 0) 姿 = 8 + Math.floor((姿 - 8) / (段 + 1)) * (段 + 1); let r = (鍵 & ~255) | 姿; if (段 >= 1) r &= ~(3 << 12); if (段 >= 2) r &= ~(3 << 14); return r; };

  /* ---- 一コマぶんを束にする ---- */
  const 限 = 設.限 || 26000, 札限 = 限 * 2 + 9000, 札buf = new ArrayBuffer(札限 * 48), 札f = new Float32Array(札buf), 札s = new Uint16Array(札buf), 札b = new Uint8Array(札buf), 影buf = new ArrayBuffer(限 * 44), 影f = new Float32Array(影buf), 影s = new Uint16Array(影buf), 影b = new Uint8Array(影buf);
  const B札 = gl.createBuffer(), B影 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B札); gl.bufferData(gl.ARRAY_BUFFER, 札buf.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, B影); gl.bufferData(gl.ARRAY_BUFFER, 影buf.byteLength, gl.DYNAMIC_DRAW);
  let n札 = 0, n影 = 0;
  /* 札を一枚積む：根 A・先 B・半幅・細さの下限（画素）・絵・色・種（〇 兵、一 煙、二 光る物、三 線） */
  const 積む = (ax, ay, az, bx, by, bz, hw, 下限, s, r, gg, b, a, 種) => { if (n札 >= 札限) return; const f = n札 * 12, u = n札 * 24, c = n札 * 48; 札f[f] = ax; 札f[f + 1] = ay; 札f[f + 2] = az; 札f[f + 3] = hw; 札f[f + 4] = bx; 札f[f + 5] = by; 札f[f + 6] = bz; 札f[f + 7] = 下限; 札s[u + 16] = s.u0; 札s[u + 17] = s.v0; 札s[u + 18] = s.u1; 札s[u + 19] = s.v1; 札b[c + 40] = r; 札b[c + 41] = gg; 札b[c + 42] = b; 札b[c + 43] = a; 札b[c + 44] = s.l; 札b[c + 45] = 種; n札++; };
  const 頭数 = new Int32Array(4097), 奥行 = new Float32Array(限 + 6000), 番 = new Int32Array(限 + 6000), 桶 = new Int32Array(限 + 6000), 代 = new Map();

  /* 札を引く。無ければ、その一コマの焼く間のうちで焼く */
  let 焼いた = 0, 焼限 = 設.焼ms || 5, 前日番 = 0; const 札鍵 = (鍵, 段, 仰番, 日, 旗, 印) => 鍵 + 倍24 * (段 + 8 * (仰番 + 8 * (日 + 16 * (旗 + 2 * 印))));
  const 引く = (鍵, 段, 仰番, 旗, 印) => { const k = 札鍵(鍵, 段, 仰番, 日番, 旗, 印), s = 札ら.get(k); if (s) return s; if (!即 && 焼いた >= 焼限) return null; const t = performance.now(), r = 焼く(札ら, k, 鍵, 段, 仰番, 旗, 印); 焼いた += performance.now() - t; return r; };
  /* 焼く間が無いときの代わり：日の向きだけ前のもの → 眺めの高さが隣のもの → 同じ向きの立ち姿 → 同じ向き（なければ近い向き）の、いま使っているもの */
  const 代り = (鍵, 段, 仰番, 旗, 印) => { for (const d of [前日番, 日番]) for (const e of [仰番, 仰番 - 1, 仰番 + 1]) if (e >= 0 && e < 仰ら.length) { const s = 札ら.get(札鍵(鍵, 段, e, d, 旗, 印)) || 札ら.get(札鍵(鍵 & ~255, 段, e, d, 旗, 印)); if (s) return s; } const 種側 = (鍵 >>> 16) & 63, 目 = (鍵 >>> 8) & 15; for (const 差 of [0, 1, -1, 2, -2]) for (let q = 段; q < Kら.length + 段; q++) { const s = 代.get(種側 + 64 * ((q % Kら.length) + 8 * ((目 + 差 + 16) & 15))); if (s && 層ら[s.l].札.length && 札ら.get(s.鍵) === s) return s; } return null; };

  const 段を = (px) => { let 段 = Kら.length - 1; while (段 > 0 && Kら[段] < px * 0.92) 段--; return 段; }, 仰を = (dy, hd) => { const 仰 = Math.atan2(dy, hd) / rad; let 番 = 0; for (let e = 1; e < 仰ら.length; e++) if (Math.abs(仰ら[e] - 仰) < Math.abs(仰ら[番] - 仰)) 番 = e; return 番; };

  /* 兵 … 遠近の兵 の書いた並び。眺 … { 目, 前向（水平）, 焦（画面の高さの半分÷正接。画素）, 日（向き）, 立丈(x, y), 地丈(x, y) }、跡 … b.fx */
  const 組む = (兵, 眺, b) => { 枚++; n札 = 0; n影 = 0; const 前欠 = 計.欠 > 0 || 枚 < 4; 計.欠 = 計.影欠 = 0; const N = 兵.数, F = 兵.f, K0 = 兵.k, [ex, ey, ez] = 眺.目, 焦 = 眺.焦, t0 = performance.now(); 焼いた = 0; 焼限 = 眺.焼ms || 設.焼ms || 5;
    /* 日の向き（画面に対して）。画の真ん中の向きで決め、段を行き来しないよう少し粘る */
    { const φ = Math.atan2(眺.前向[2], 眺.前向[0]), 日方 = Math.atan2(眺.日[2], 眺.日[0]), 差 = (日方 - φ) / TAU * 日方数, c = ((Math.round(差) % 日方数) + 日方数) % 日方数; let d = 差 - 日番; d -= Math.round(d / 日方数) * 日方数; if (Math.abs(d) > 0.62) { 前日番 = 日番; 日番 = c; } const r = 日番 / 日方数 * TAU, h = Math.hypot(眺.日[0], 眺.日[2]); 日の向き[0] = Math.sin(r) * h; 日の向き[1] = 眺.日[1]; 日の向き[2] = -Math.cos(r) * h; if (世日[0] !== 眺.日[0] || 世日[2] !== 眺.日[2]) { 世日[0] = 眺.日[0]; 世日[1] = 眺.日[1]; 世日[2] = 眺.日[2]; } }
    /* 跡（矢・火・煙・土煙）を、兵と同じ並びへ入れるための控え */
    const 跡 = []; if (b && b.fx) for (const f of b.fx) { const a = 1 - f.t / f.life, u = f.t / f.life;
      if (f.k === "煙") { const s = f.射手 ? 組の見た目(f.射手) : null, sx = s && s.初 ? s.dx - f.射手.x : 0, sy = s && s.初 ? s.dy - f.射手.y : 0, x = f.x + sx + (f.vx || 0) * f.t, y = f.y + sy + (f.vy || 0) * f.t; for (let k = 0; k < 2; k++) { const w = (f.乱 * (3 + k * 5)) % 1, r = (f.r0 || 2) * 1.5 + u * 8.5 + k * 1.6; 跡.push([x + (w - 0.5) * 5 * (1 + u), y + (((w * 7) % 1) - 0.5) * 5 * (1 + u), 4.6 + 2.4 * f.t + u * 3.5 + k * 1.2, r, "煙", (f.乱 * 13 + k * 2 | 0) % 4, Math.min(1, f.t / 0.10) * Math.pow(1 - u, 1.35) * 0.62]); } }
      else if (f.k === "dust") 跡.push([f.x, f.y, 2 + (1 - a) * 5, (f.r0 || 4) * 0.8 + (1 - a) * 10, "塵", ((f.x * 7 + f.y * 3) | 0) & 3, a * a * 0.34]);
      else if (f.k === "clash") 跡.push([f.x, f.y, 1.6 + (1 - a) * 2, 2.4 + (1 - a) * 5, "塵", ((f.x * 5 + f.y * 11) | 0) & 3, a * a * 0.30]);
      else if (f.k === "splash") 跡.push([f.x, f.y, 1.5 + (1 - a) * 2, 2.5 + (1 - a) * 5, "沫", ((f.x * 5 + f.y * 11) | 0) & 3, a * 0.5]);
      else if (f.k === "shot") { const { O, T } = 射の端(f, 3, true); for (let k = 0; k < O.length; k++) { const [ox, oy] = O[k], [tx, ty] = T[k], d = Math.hypot(tx - ox, ty - oy) || 1; if (a > 0.3) 跡.push([ox + (tx - ox) / d * 2.8, oy + (ty - oy) / d * 2.8, 4.4, 1.0 + (1 - a) * 1.4, "火", 0, (a - 0.3) / 0.7]); } }
      else if (f.k === "arrow") { const { O, T } = 射の端(f, 7, false); for (let k = 0; k < O.length; k++) { const ず = ((f.乱 || 0) * 97 + k * 13) % 1, q = clamp(u * (1.12 - ず * 0.22), 0, 1); if (q <= 0 || (q >= 1 && a < 0.1)) continue; const [ox, oy] = O[k], [tx, ty] = T[k], d = Math.hypot(tx - ox, ty - oy) || 1, 弧 = Math.min(26, d * 0.085), h0 = 眺.立丈(ox, oy), h1 = 眺.立丈(tx, ty), 所 = (v) => [ox + (tx - ox) * v, h0 + (h1 - h0) * v + Math.sin(Math.PI * v) * 弧 + 4.4 * (1 - v) + 1.2 * v, oy + (ty - oy) * v]; 跡.push([0, 0, 0, 0, "矢", 所(q), 所(Math.max(0, q - 3.0 / d))]); } } }
    /* 奥から手前へ（一歩刻みの桶） */
    const 全 = Math.min(N + 跡.length, 奥行.length); 頭数.fill(0); for (let i = 0; i < 全; i++) { let x, y; if (i < N) { x = F[i * 8]; y = F[i * 8 + 1]; } else { const q = 跡[i - N]; if (q[4] === "矢") { x = q[5][0]; y = q[5][2]; } else { x = q[0]; y = q[1]; } } const d = Math.hypot(x - ex, y - ez); 奥行[i] = d; const c = 4095 - Math.min(4095, d | 0); 桶[i] = c; 頭数[c + 1]++; } for (let c = 0; c < 4096; c++) 頭数[c + 1] += 頭数[c]; for (let i = 0; i < 全; i++) 番[頭数[桶[i]]++] = i;
    const 旗波 = 動時.刻 / 1.2;
    /* 前のコマで絵が足りなかったときは、手前の兵のぶんから先に焼く */
    if (!即 && 前欠) for (let j = 全 - 1; j >= 0 && 焼いた < 焼限; j--) { const i = 番[j]; if (i >= N) continue; const o = i * 8, hd = 奥行[i] || 1, dy = ey - 眺.立丈(F[o], F[o + 1]) - 3, 段 = 段を(焦 / Math.hypot(hd, dy) * M), 遠 = Kら[段] < 24; 引く(間引く(K0[i], 段), 段, 仰を(dy, hd), 遠 && F[o + 4] >= 0 && !F[o + 6] ? 1 : 0, 遠 ? F[o + 5] : 0); }
    for (let j = 0; j < 全; j++) { const i = 番[j];
      if (i >= N) { const q = 跡[i - N]; if (q[4] === "矢") { const A = q[6], B = q[5]; 積む(A[0], A[1], A[2], B[0], B[1], B[2], 0.10, 0.42, 常.矢, 255, 255, 255, 235, 3); continue; } const [x, y, h, r, 種, v, a] = q, z = 眺.立丈(x, y) + h, dx = ex - x, dy = ey - z, dz = ez - y, L = Math.hypot(dx, dz) || 1, D = Math.hypot(L, dy) || 1, ux = -dx / L * dy / D, uy = L / D, uz = -dz / L * dy / D; const s = 種 === "火" ? 常.火 : 常[`煙${v}`], 色 = 種 === "煙" ? [240, 238, 232, 1] : 種 === "塵" ? [186, 164, 126, 1] : 種 === "沫" ? [235, 242, 246, 1] : [255, 255, 255, 2]; 積む(x - ux * r, z - uy * r, y - uz * r, x + ux * r, z + uy * r, y + uz * r, r, 0, s, 色[0], 色[1], 色[2], clamp(a, 0, 1) * 255, 色[3]); continue; }
      const o = i * 8, x = F[o], y = F[o + 1], 丈 = F[o + 2], 幅 = F[o + 3], 旗位 = F[o + 4], 印 = F[o + 5], 倒 = F[o + 6], z = 眺.立丈(x, y), hd = 奥行[i] || 1, dy = ey - z - 3, D = Math.hypot(hd, dy), px = 焦 / D * M;
      const 段 = 段を(px), 遠 = Kら[段] < 24, 仰番 = 仰を(dy, hd), 鍵 = 間引く(K0[i], 段), 絵旗 = 遠 && 旗位 >= 0 && !倒 ? 1 : 0, 絵印 = 遠 ? 印 : 0, 種側 = (鍵 >>> 16) & 63; let s = 引く(鍵, 段, 仰番, 絵旗, 絵印);
      if (!s) { 計.欠++; s = 代り(鍵, 段, 仰番, 絵旗, 絵印); if (!s) continue; }
      if (s.使 !== 枚) { s.使 = 枚; 層ら[s.l].使 = 枚; } if (!倒 && (鍵 & 255) < 80) 代.set(種側 + 64 * (段 + 8 * ((鍵 >>> 8) & 15)), s);
      const rx = -(y - ez) / hd, rz = (x - ex) / hd, tx = (ex - x) / hd, tz = (ez - y) / hd, ce = hd / D, se = dy / D, Ux = -tx * se, Uy = ce, Uz = -tz * se, mx = M / s.K * 幅, my = M / s.K * 丈;
      /* 影 */
      if (眺.影か !== false && D < 1500) { const 影段 = 遠 ? 1 : 0, 世目 = (((((鍵 >>> 8) & 15) + Math.round((Math.atan2(y - ez, x - ex) + Math.PI / 2) / (Math.PI / 8))) % 16) + 16) % 16; let 姿 = 鍵 & 255; if (姿 >= 32 && 姿 < 80) { const q = 32 + 24 * (((姿 - 32) / 24) | 0); 姿 = 遠 ? 0 : q + Math.floor((姿 - q) / 6) * 6; } else if (姿 >= 6 && 姿 < 32) 姿 = 5; const 影鍵0 = (鍵 & (63 << 16)) | (世目 << 8) | 姿 | (1 << 22), 旗か = 旗位 >= 0 && !倒 ? 1 : 0, 影鍵 = 影鍵0 + 倍24 * (旗か + 2 * 影段); let q = 影札ら.get(影鍵); if (!q) { if (即 || 焼いた < 焼限) { const t = performance.now(); q = 影を焼く(影鍵, 影鍵0, 旗か); 焼いた += performance.now() - t; } else 計.影欠++; }
        if (q && n影 < 限) { 層ら[q.l].使 = 枚; const m = M / q.K, x0 = x - q.ax * m, y0 = y - q.ay * m, x1 = x0 + q.w * m, y1 = y0 + q.h * m, f = n影 * 11, u = n影 * 22, c = n影 * 44, H = 眺.立丈; 影f[f] = x0; 影f[f + 1] = y0; 影f[f + 2] = x1; 影f[f + 3] = y1; 影f[f + 4] = H(x0, y0); 影f[f + 5] = H(x1, y0); 影f[f + 6] = H(x0, y1); 影f[f + 7] = H(x1, y1); 影s[u + 16] = q.u0; 影s[u + 17] = q.v0; 影s[u + 18] = q.u1; 影s[u + 19] = q.v1; 影b[c + 40] = q.l; 影b[c + 41] = 255; n影++; } }
      const 側 = "PEY"[(鍵 >>> 20) & 3] || "P"; const 点 = (p) => [x + (rx * p[0] + tx * p[2]) * M * 幅, z + p[1] * M * 丈, y + (rz * p[0] + tz * p[2]) * M * 幅];
      const 槍を積む = () => { const a = 点(s.槍.a), b2 = 点(s.槍.b), L = Math.hypot(a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]) / M; 積む(...a, ...b2, 槍の寸.柄 * M * 1.16, 0.95, 常[`槍${側}${L > 3.8 ? 0 : L > 2.6 ? 1 : 2}`], 255, 255, 255, 255, 3); };
      const 指物を積む = () => { const a = 点(s.指.a), b2 = 点(s.指.b); 積む(...a, ...b2, 指物の寸.竿 * M * 0.75, 0.45, 常.竿, 255, 255, 255, 255, 3); const 波 = (((旗波 + 旗位) % 1 + 1) % 1 * 12) | 0, fk = ((鍵 >>> 20) & 3) << 20 | 種番.指物 << 16 | (鍵 & (15 << 8)) | (段 ? 波 & ~1 : 波) | (1 << 22); 旗札(fk, b2, 0); };
      const 旗札 = (fk, p) => { const q = 引く(fk, 段, 仰番, 0, 0) || 代り(fk, 段, 仰番, 0, 0); if (!q) return; q.使 = 枚; 層ら[q.l].使 = 枚; const m = M / q.K, cxs = (q.w / 2 - q.ax) * m, bt = -(q.h - q.ay) * m, tp = q.ay * m, cx = p[0] + rx * cxs, cz = p[2] + rz * cxs; 積む(cx + Ux * bt, p[1] + Uy * bt, cz + Uz * bt, cx + Ux * tp, p[1] + Uy * tp, cz + Uz * tp, q.w / 2 * m, 0, q, 255, 255, 255, 255, 0); };
      const 体を積む = () => { const cxs = (s.w / 2 - s.ax) * mx, bt = -(s.h - s.ay) * my, tp = s.ay * my, cx = x + rx * cxs, cz = y + rz * cxs; 積む(cx + Ux * bt, z + Uy * bt, cz + Uz * bt, cx + Ux * tp, z + Uy * tp, cz + Uz * tp, s.w / 2 * mx, 0, s, 色r, 色g, 色b, 255, 0); };
      let 色r = 255, 色g = 255, 色b = 255; if (側色 && px < 26) { const c = 側色[側], w = px < 10 ? 1 : (26 - px) / 16; 色r = 255 - (255 - c[0]) * w; 色g = 255 - (255 - c[1]) * w; 色b = 255 - (255 - c[2]) * w; }
      if (遠 || 倒) { 体を積む(); continue; }
      if (s.槍 && !s.槍.前) 槍を積む(); if (s.指 && 旗位 >= 0 && !s.指.前) 指物を積む(); 体を積む(); if (s.指 && 旗位 >= 0 && s.指.前) 指物を積む(); if (s.槍 && s.槍.前) 槍を積む();
      if (s.竿 && 印) { const a = 点(s.竿.a), b2 = 点(s.竿.b); 積む(...a, ...b2, 馬印の寸.竿 * M * 0.6, 0.6, 常.竿, 255, 255, 255, 255, 3); const 波 = 印 === 1 ? ((旗波 * 0.7 % 1 + 1) % 1 * 12) | 0 : 0; 旗札(((鍵 >>> 20) & 3) << 20 | 種番.馬印 << 16 | (鍵 & (15 << 8)) | (馬印の姿[印名[印]] + 波) | (1 << 22), b2); } }
    焼く眺めを戻す(); 送る(); 計.札 = n札; 計.影 = n影; 計.兵 = N; 計.棚の札 = 札ら.size + 影札ら.size; 計.組むms = performance.now() - t0; 計.焼いたms = 焼いた;
    gl.bindBuffer(gl.ARRAY_BUFFER, B札); gl.bufferData(gl.ARRAY_BUFFER, 札buf.byteLength, gl.DYNAMIC_DRAW); if (n札) gl.bufferSubData(gl.ARRAY_BUFFER, 0, 札b, 0, n札 * 48); gl.bindBuffer(gl.ARRAY_BUFFER, B影); gl.bufferData(gl.ARRAY_BUFFER, 影buf.byteLength, gl.DYNAMIC_DRAW); if (n影) gl.bufferSubData(gl.ARRAY_BUFFER, 0, 影b, 0, n影 * 44); };
  return { tex, 組む, 計, get 札数() { return n札; }, get 影数() { return n影; }, B札, B影, 札ら, 日を替えた: () => { 影札ら.forEach((v, k) => 影札ら.delete(k)); } };
}
