/* 平らな地図。実際の土地の盤を、真上から見た一枚の画に描く。
   使うのは、遠近のある眺め（enkin.js）の支度が済むまでのあいだと、それを描けない機器（WebGL2 が無い）と、背中越しの眺めの地の色。
   読む元（標高・森・草山・田・川・道・家）は、規則（ba.js）とも遠近のある眺めとも同じ */
import { clamp, mix, sm } from "./gl.js";
import { 揺らぎ } from "./buhin.js";
import { 瀬の節 } from "./se.js";
import { 札を控える, 札を控え止める, 地の字, 地の札, 高さ図を据える, 面を据える } from "../naname.js";
import { 曲輪の土 } from "./shiroe.js";
import { 折の地を塗る } from "./nawae.js";

/* 色（草・日なたの草・草山・森・森の影・田・畦） */
const 色ら = {
  秋: { 草: [158, 170, 102], 枯: [186, 180, 118], 山: [122, 142, 82], 森: [52, 78, 48], 暗: [34, 56, 38], 田: [190, 170, 100], 跡: [172, 154, 112], 畦: [134, 140, 84] },
  夏: { 草: [140, 164, 92], 枯: [166, 176, 104], 山: [110, 138, 76], 森: [48, 80, 46], 暗: [32, 56, 36], 田: [126, 150, 96], 跡: [136, 156, 128], 畦: [116, 136, 74] },
};
const 日 = [-0.52, -0.50, 0.69];                                    // 地図の日は左上から（地図の読み方の習わし。ほかの盤の地の画も同じ向き）

/* 畑（街道ごとの戦場にだけある。hirano.js）。遠近のある眺め（toji.js 畑の色）と同じ向きの小さな区画に、土・菜・枯れ草の色 */
const 畑色ら = [[172, 148, 104], [184, 160, 116], [138, 152, 88], [150, 160, 98], [188, 176, 120]];
const 畑の色 = (x, y) => { const qx = x * 0.891 - y * 0.454, qy = x * 0.454 + y * 0.891, 行 = Math.floor(qy / 29), 幅 = 26 + ((行 * 7919) & 31), 列 = Math.floor(qx / 幅 + ((行 * 53) & 7) * 0.4), c = 畑色ら[(((行 * 31 + 列 * 17) % 5) + 5) % 5], 畝 = ((qx * 0.3) & 1) ? 0.95 : 1.02; return [c[0] * 畝, c[1] * 畝, c[2] * 畝]; };

/* g … 描く先、k … 盤の一歩が何画素か。帯ごとに区切って進める。
   窓 … { x0, y0, w, h }（盤の歩）。背中越しの足もと（ashimoto.js）が、まわりだけを細かく描くときに渡す。地に立って見るので、草と土の細かな
   むらを足し、川は水ではなく川床の砂利の色にする（水面は背中越しの側が張る）。橋と家も、背中越しの側が立てるので描かない */
export function* 実の地図を描く(g, k, 場, 窓 = null) {
  const { 実, 橋ら, 設 } = 場, { FW, FH, s, gw, gh, 内, 森, 柴, 田, 畑, 水 } = 実, 水色 = 窓 ? [112, 116, 102] : [84, 118, 146], C = 色ら[設.季] || 色ら.秋, X0 = 窓 ? 窓.x0 : 0, Y0 = 窓 ? 窓.y0 : 0, W = Math.max(1, Math.round((窓 ? 窓.w : FW) * k)), H = Math.max(1, Math.round((窓 ? 窓.h : FH) * k)), n1 = 揺らぎ(11), n2 = 揺らぎ(12);
  if (!窓) 面を据える(null);
  const 帯 = 窓 ? 4 : 24, 番 = new Int32Array(W), 比 = new Float32Array(W); for (let i = 0; i < W; i++) { const a = clamp((X0 + (i + 0.5) / k) / s, 1, gw - 2.001); 番[i] = a | 0; 比[i] = a - (a | 0); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let y0 = 0; y0 < H; y0 += 帯) { const h = Math.min(帯, H - y0), im = g.createImageData(W, h), d = im.data; for (let j = 0; j < h; j++) { const wy = Y0 + (y0 + j + 0.5) / k, b = clamp(wy / s, 1, gh - 2.001), q = b | 0, v = b - q; let p = j * W * 4; for (let i = 0; i < W; i++, p += 4) { const o = q * gw + 番[i], u = 比[i], 補 = (V) => (V[o] * (1 - u) + V[o + 1] * u) * (1 - v) + (V[o + gw] * (1 - u) + V[o + gw + 1] * u) * v, wx = X0 + (i + 0.5) / k;
        const dx = ((内[o + 1] - 内[o - 1]) * (1 - u) + (内[o + 2] - 内[o]) * u) / (2 * s), dy = ((内[o + gw] - 内[o - gw]) * (1 - v) + (内[o + 2 * gw < 内.length ? o + 2 * gw : o + gw] - 内[o]) * v) / (2 * s), l = Math.hypot(dx, dy, 1), 照 = (-dx * 日[0] - dy * 日[1] + 日[2]) / l / 日[2];
        const f = 補(森) / 255, c = 柴 ? 補(柴) / 255 : 0, t = 補(田) / 255, a = n1(wx / 210, wy / 210), e = n2(wx / 27, wy / 27), 林 = sm(0.30, 0.62, f + e * 0.18), 草山 = c * 0.75 * (1 - 林), 水田 = sm(0.35, 0.65, t) * (1 - 林), 深 = 実.深田 ? sm(0.35, 0.65, 補(実.深田) / 255) * 水田 : 0, 畑度 = 畑 ? sm(0.35, 0.65, 補(畑) / 255) * (1 - 林) : 0, 畑色 = 畑度 > 0.02 ? 畑の色(wx, wy) : null;
        /* 田は升目に区切る */
        const qx = wx * 0.978 + wy * 0.208, qy = wy * 0.978 - wx * 0.208, 行 = Math.floor(qy / 15), 幅 = 24 + ((行 * 7919) & 15), 列 = Math.floor(qx / 幅), 縁まで = Math.min(qx - 列 * 幅, 幅 - (qx - 列 * 幅), qy - 行 * 15, 15 - (qy - 行 * 15)), 縁 = 窓 ? 1 - sm(1.4 - 0.62 / k, 1.4 + 0.62 / k, 縁まで) : 縁まで < 1.4 ? 1 : 0, 刈 = ((行 * 31 + 列 * 17) & 7) < 3 ? 1 : 0;
        const 細 = 窓 ? 1 + n2(wx / 5.3, wy / 5.3) * 0.07 + n1(wx / 1.7, wy / 1.7) * 0.05 : 1;
        for (let m = 0; m < 3; m++) { let r = mix(C.草[m], C.枯[m], clamp(0.35 + a * 0.6, 0, 1)); r = mix(r, C.山[m], 草山); if (水田 > 0.02) r = mix(r, mix(刈 ? C.跡[m] : C.田[m], C.畦[m], 縁), 水田); if (深 > 0.02) r = mix(r, mix(r * 0.66 + 4 + m * 5, 118 + m * 9, sm(0.05, 0.5, e + a * 0.4) * 0.45), 深); if (畑色) r = mix(r, 畑色[m], 畑度); r = mix(r, mix(C.森[m], C.暗[m], clamp(0.5 + e * 0.8, 0, 1)), 林); d[p + m] = r * clamp(0.46 + 照 * 0.54, 0.35, 1.28) * (1 + e * 0.035) * 細; } d[p + 3] = 255;
        /* 海と湖（街道ごとの戦場）。地図では水の色、足もとの画では水の底の色（水面は背中越しの側が張る） */
        if (水 && (水[o] | 水[o + 1] | 水[o + gw] | 水[o + gw + 1])) { const k = sm(0.40, 0.60, 補(水) / 255); if (k > 0) for (let m = 0; m < 3; m++) d[p + m] = mix(d[p + m], 水色[m] * (1 + e * 0.03), k); } } } g.putImageData(im, 0, y0); yield; }

  /* 川・道・橋・家 */
  g.setTransform(k, 0, 0, k, -X0 * k, -Y0 * k); g.lineCap = g.lineJoin = "round"; const 引く = (節, 幅, 色) => { g.strokeStyle = 色; g.lineWidth = Math.max(幅, 0.9 / k); g.beginPath(); 節.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  if (実.城) { 城の地を塗る(g, 場, 窓); yield; }
  if (窓) { yield* 足もとの筋(引く, 場, 窓); g.setTransform(1, 0, 0, 1, 0, 0); return; }
  for (const r of 実.川) 引く(r.節, r.幅 + 9, "rgba(120,132,84,0.75)"); for (const r of 実.川) 引く(r.節, r.見幅 || r.幅, "#5F7F96"); for (const r of 実.川) if (r.幅 > 9) 引く(r.節, r.幅 * 0.5, r.深み ? "#46657C" : "#547389");
  /* 瀬。両岸の小石の原と、浅く流れの速い明るい水 */
  g.lineCap = "butt"; for (const q of 実.瀬 || []) { const r = 実.川[q.川], P = 瀬の節(r, q); for (const [余り, 幅, 色] of [[4, r.幅 + 16, "rgba(186,176,142,0.55)"], [0, r.幅 + 8, "rgba(196,186,152,0.8)"], [8, r.幅, "#86A0A4"], [-14, r.幅 * 0.62, "#A3B7B4"]]) 引く(余り ? 瀬の節(r, q, 余り) : P, 幅, 色); } g.lineCap = "round"; yield;
  for (const r of 実.野道 || []) 引く(r.節, r.幅 * 0.8, "rgba(200,184,138,0.8)");
  for (const r of 実.道) 引く(r.節, r.幅 + 3, "rgba(120,104,66,0.55)"); for (const r of 実.道) 引く(r.節, r.幅, "#CDBE94"); yield;
  for (const b of 橋ら) { g.strokeStyle = "#8E6F48"; g.lineCap = "butt"; g.lineWidth = b.長 * 2 + 2; g.beginPath(); g.moveTo(b.cx - b.nx * b.半, b.cy - b.ny * b.半); g.lineTo(b.cx + b.nx * b.半, b.cy + b.ny * b.半); g.stroke(); }
  for (const h of 実.家) { g.save(); g.translate(h.x, h.y); g.rotate(h.向 || 0); const w = h.hw * 2, l = h.hh * 2; g.fillStyle = "rgba(30,34,20,0.35)"; g.fillRect(-w / 2 + 2, -l / 2 + 2, w, l); g.fillStyle = "#A68F63"; g.fillRect(-w / 2, -l / 2, w, l); g.fillStyle = "#8A7450"; g.fillRect(-w / 2, 0, w, l / 2); g.restore(); }
  地の名を控える(g, 場); g.setTransform(1, 0, 0, 1, 0, 0);
  高さを据える(場);
}

/* 城の地（城攻めの盤）。堀の水か空堀の底、曲輪の土、門の前と通い道の踏まれた土。塀・門・建物は、平らな地図では城の画布（battle/draw.js 城の立つものを描く）、背中越しでは
   立つ物の側が描く。足もとの画（窓）では、水堀も底の色にする（水面は背中越しの側が張る） */
function 城の地を塗る(g, 場, 窓) {
  const { 形, 水堀 } = 場.実.城, 色 = 水堀 ? (窓 ? "rgba(112,114,92,0.92)" : "#5F7F96") : "rgba(158,136,98,0.8)", 囲 = (x, y, hw, hh) => g.rect(形.x + x - hw, 形.y + y - hh, hw * 2, hh * 2), { 矩ら, 筋ら } = 曲輪の土(場.実);
  if (形.折) 折の地を塗る(g, 場.実, 窓 ? "rgba(112,114,92,0.92)" : "#5F7F96", "rgba(158,136,98,0.8)"); else { g.fillStyle = 色; g.beginPath(); 囲(0, 0, 形.外[0], 形.外[1]); 囲(0, 0, 形.内[0], 形.内[1]); g.fill("evenodd"); } if (形.出城) { const q = 形.出城; g.fillStyle = "rgba(158,136,98,0.8)"; g.beginPath(); 囲(q.x, q.y, q.hw + 形.t + q.堀, q.hh + 形.t + q.堀); 囲(q.x, q.y, q.hw + 形.t, q.hh + 形.t); g.fill("evenodd"); }
  for (const [x, y, hw, hh, v] of 矩ら) { g.fillStyle = `rgba(196,176,132,${(v * 0.86).toFixed(3)})`; g.fillRect(x - hw, y - hh, hw * 2, hh * 2); }
  for (const [太, a] of [[2.7, 0.16], [1.9, 0.24], [1.1, 0.4]]) { g.strokeStyle = `rgba(200,180,138,${a})`; for (const [p, w] of 筋ら) { g.lineWidth = w * 太; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } }
}

/* 足もとの川床・道・家のまわりの土（窓を切って描くとき）。縁を、幅の違う薄い筆を重ねてぼかす。川床は岸の草から砂利へ、道は草の混じる路肩から
   踏み固めた土へ移り、道のまん中には轍（わだち）の間の草を細く残す */
function* 足もとの筋(引く, 場, 窓) {
  const { 実 } = 場, 余 = 60, 内か = (r) => { const h = (r.見幅 || r.幅) / 2 + 余; return r.節.some(([x, y], i) => { if (!i) return false; const [a, b] = r.節[i - 1]; return Math.max(a, x) > 窓.x0 - h && Math.min(a, x) < 窓.x0 + 窓.w + h && Math.max(b, y) > 窓.y0 - h && Math.min(b, y) < 窓.y0 + 窓.h + h; }); };
  for (const h of 実.家) { if (h.x < 窓.x0 - 40 || h.y < 窓.y0 - 40 || h.x > 窓.x0 + 窓.w + 40 || h.y > 窓.y0 + 窓.h + 40) continue; for (const [r, a] of [[16, 0.16], [10, 0.2], [5, 0.26]]) 引く([[h.x - 0.1, h.y], [h.x + 0.1, h.y]], (h.hw + h.hh) + r * 2, `rgba(186,166,122,${a})`); }
  yield;
  for (const r of 実.川) { if (!内か(r)) continue; const w = r.見幅 || r.幅; for (const [余り, 色] of [[14, "rgba(128,136,86,0.35)"], [9, "rgba(140,138,96,0.45)"], [4, "rgba(150,142,108,0.6)"], [0, "rgba(146,138,112,0.85)"], [-w * 0.45, "rgba(118,116,98,0.8)"]]) 引く(r.節, w + 余り, 色); yield; }
  for (const r of 実.野道 ? [...実.道, ...実.野道] : 実.道) { if (!内か(r)) continue; for (const [余り, 色] of [[4.5, "rgba(150,146,92,0.28)"], [2.4, "rgba(168,152,104,0.45)"], [0.6, "rgba(192,172,126,0.75)"], [-1.2, "rgba(205,188,146,0.9)"]]) 引く(r.節, Math.max(1.2, r.幅 + 余り), 色); if (r.幅 >= 6) 引く(r.節, 0.9, "rgba(158,152,98,0.4)"); yield; }
}

/* 峰と村の名を控える（字は描くたびに立てる。naname.js 地の札） */
export function 地の名を控える(g, 場) {
  札を控える(地の札.野);
  try { g.font = "600 15px 'Hiragino Mincho ProN','Yu Mincho',serif"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "rgba(255,255,255,0.8)"; g.fillStyle = "rgba(52,56,42,0.95)"; const { 丘, 山, 村 } = 場.並び; for (const o of [...丘, ...山]) if (o.札 && o.名) 地の字(g, o.名, o.x, o.y, true); for (const v of 村) if (v.札 && v.名) 地の字(g, v.名, v.x, v.y + (v.r || 40) * 0.6 + 12, true); }
  finally { 札を控え止める(); }
}
/* 高さの図（背中越しの眺めが読む）。いちばん低い所を〇とする */
function 高さを据える(場) { const { 内, gw, gh, s } = 場.実; let 低 = 1e9; for (const v of 内) if (v < 低) 低 = v; 高さ図を据える(Float32Array.from(内, (v) => v - 低), gw, gh, s, 1, null, 場.足もとの手 || null); }
