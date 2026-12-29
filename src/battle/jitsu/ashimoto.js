/* 足もと。背中越しの眺め（hitori/senaka.js・hitori/chi_gl.js）が、実際の土地の盤を、地に立って描くために読むもの。

   遊ぶ人の申し出（背中越しの地を作ったとき）：「川に入っているときの様子が変ですね。ちゃんとリンクさせて欲しいのと、川や山、
   森、林、集落などのオブジェクトもちゃんと一人称で反映してください」。
   高さ・川の深さ・橋・木・家は、盤の規則（ba.js）と遠近のある眺め（enkin.js）が読むものと同じ元から出す。長さはどれも盤の歩。

     高   … その所の地の高さ（盤のいちばん低い所を〇とする）。川の近くは、流れの幅どおりに川床を彫り直す
            （もとの高さは八歩おきで、細い小川が幅十八歩の堀になっているため）。橋のたもとは、道が橋の床へ上がれるように盛る
     粗い高 … 川を彫り直さない高さ（遠くの粗い網のため）
     水   … その所の水面の高さ。水の届く所でなければ null
     橋床 … 橋の上なら、床の高さ。でなければ null
     木を … ある所のまわりの木。遠近のある眺めが量った木（chikei_jitsu.js）があれば、同じ木を渡す
     画を進める … まわりの細かい地の画（hira.js の地図を、窓を切って描く）。歩くにつれて、少しずつ描き替える
     外の画 … 盤の外の山と野の色（粗い画）
   城攻めの盤（実.城）では、さらに
     描く高・向きの高 … 地の網のための高さ（石垣や土塁の裏で段を落とす）と、面の向きを量るための高さ（曲輪の段を除く）。ほかの盤では、どちらも 高 と同じ
     城の丈 … 城の立つものの頂の高さ（盤のもとの高さ）を、背中越しの高さに直す

   川の深さは値は仮（歩いて渡れる川は股まで、小川は膝まで、淵のある川は背の立たない深さ） */
import { clamp, mix, sm, 画布 } from "./gl.js";
import { 実の地図を描く } from "./hira.js";
import { 揺らぎ } from "./buhin.js";
import { 絵の浅さ } from "./se.js";
import { 城の隔たり, 矩の隔たり } from "./shirogata.js";
import { 折の土か } from "./nawagata.js";
import { 水堀の面, 曲輪の土 } from "./shiroe.js";

const 桶の升 = 64, 及 = 30, 岸 = 9;
const 画の幅 = 920, 画の素 = 1024, 画の遊び = 160;      // 細かい地の画は、九百二十歩四方を千二十四画素で。芯から百六十歩離れたら描き直す
const 今ms = () => performance.now();
/* 城の丈（曲輪の段・石垣・塀・門・堀の深さ）を、背中越しで縮める割。遠近のある眺めは兵を一メートル三.二歩（実の一.四七倍）に描き、城の丈もそれに
   合わせてある。背中越しは兵を実の丈（〇.四六m で一歩）で描くので、同じ割だけ縮めて、人と城の釣り合いを二つの眺めでそろえる。値は仮 */
export const 城の丈の割 = 1 / (0.46 * 3.2);

export function 足もとを作る(場) {
  if (場.足もとの手) return 場.足もとの手;
  const { 実, 橋ら, 設 } = 場, { FW, FH, 内, 外, 外余, ow, oh, g: og } = 実; let 低 = 1e9; for (const v of 内) if (v < 低) 低 = v;

  const 浅さ = 実.瀬 ? 絵の浅さ(実) : null;
  /* 川の切れ（節と節のあいだ）を、六十四歩の升ごとに控える */
  const bw = Math.ceil(FW / 桶の升), bh = Math.ceil(FH / 桶の升), 桶 = new Array(bw * bh), 升 = (v, n) => clamp(Math.floor(v / 桶の升), 0, n - 1);
  for (const r of 実.川) {
    const 半 = (r.見幅 || r.幅) / 2, 深 = 設.深い川 && 設.深い川.includes(r.名) ? 3.4 : r.幅 < 10 ? 0.85 : 1.2, R = 半 + 及;
    /* 深みのある川（se.js）は、深みで胸ほど、瀬で膝ほどの深さにする（値は仮） */
    const 深さ = 実.瀬 && r.深み ? r.節.map(([x, y]) => mix(2.8, 0.7, 浅さ(x, y))) : null;
    for (let n = 0; n + 1 < r.節.length; n++) {
      const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], dx = bx - ax, dy = by - ay, 切 = { ax, ay, dx, dy, L2: dx * dx + dy * dy || 1, 半, 深: 深さ ? 深さ[n] : 深, d深: 深さ ? 深さ[n + 1] - 深さ[n] : 0, w: r.位[n] - 低, dw: r.位[n + 1] - r.位[n] };
      if (Math.max(ax, bx) < -R || Math.max(ay, by) < -R || Math.min(ax, bx) > FW + R || Math.min(ay, by) > FH + R) continue;
      for (let j = 升(Math.min(ay, by) - R, bh); j <= 升(Math.max(ay, by) + R, bh); j++) for (let i = 升(Math.min(ax, bx) - R, bw); i <= 升(Math.max(ax, bx) + R, bw); i++) (桶[j * bw + i] || (桶[j * bw + i] = [])).push(切);
    }
  }
  /* いちばん近い流れ（縁からの隔たり d は、水の上なら負）。一コマに何千回も引くので、答えは使い回しの 近 に置く */
  const 近 = { d: 0, 位: 0, 半: 0, 深: 0 };
  const 流れを = (x, y) => {
    const L = 桶[升(y, bh) * bw + 升(x, bw)]; if (!L) return false; let 良 = 1e9;
    for (const c of L) { const t = clamp(((x - c.ax) * c.dx + (y - c.ay) * c.dy) / c.L2, 0, 1), d = Math.hypot(x - c.ax - c.dx * t, y - c.ay - c.dy * t) - c.半; if (d < 良) { 良 = d; 近.位 = c.w + c.dw * t; 近.半 = c.半; 近.深 = c.深 + c.d深 * t; } }
    近.d = 良; return 良 < 及;
  };
  const 外か = (x, y) => x < 0 || y < 0 || x > FW || y > FH;
  /* 盤の外の高さ。縁では盤の縁の高さに寄せる（chikei_jitsu.js 丈 と同じ決まり） */
  const 外の升 = (x, y) => { const fx = clamp((x + 外余) / og, 0, ow - 1.001), fy = clamp((y + 外余) / og, 0, oh - 1.001), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, o = j * ow + i; return (外[o] * (1 - a) + 外[o + 1] * a) * (1 - b) + (外[o + ow] * (1 - a) + 外[o + ow + 1] * a) * b; };
  const 外の高 = (x, y) => { const cx = clamp(x, 0, FW), cy = clamp(y, 0, FH), k = sm(0, 160, Math.hypot(x - cx, y - cy)); return 外の升(x, y) + (場.引く(内, cx, cy) - 外の升(cx, cy)) * (1 - k) - 低; };
  /* 橋。(x, y) が橋の筋にかかるなら、橋に沿う隔たり（芯から）を返す */
  const たもと = 24, 橋を = (x, y, 横余, 縦余) => { for (const b of 橋ら) { const dx = x - b.cx, dy = y - b.cy; if (Math.abs(dx) > 80 || Math.abs(dy) > 80 || Math.abs(dx * b.ux + dy * b.uy) > b.長 + 横余) continue; const a = Math.abs(dx * b.nx + dy * b.ny); if (a <= b.半 + 4 + 縦余) return { b, a, 横: Math.max(0, Math.abs(dx * b.ux + dy * b.uy) - b.長) }; } return null; };
  const 粗い高 = (x, y) => (外か(x, y) ? 外の高(x, y) : 場.引く(内, x, y) - 低);
  /* 城。堀の外の際から十四歩の内は、細かな段の式で引く（盤の高さは八歩おきで、塀や堀の際が鈍るため）。土地の高さ（台丈）はそのままに、段だけを縮める */
  const 城 = 実.城 || null, 城の内 = 城 ? (x, y) => 城の隔たり(城.形, x - 城.形.x, y - 城.形.y) < 14 : () => false, 城の高 = (x, y, 堀だけ, 立つ) => 城.台丈(x, y) + 城.段(x, y, 堀だけ, 立つ) * 城の丈の割 - 低;
  const 城の丈 = (x, y, h) => { const 台 = 城.台丈(x, y); return 台 + (h - 台) * 城の丈の割 - 低; };
  const 折 = 城 && 城.形.折, 堀の位 = 城 && 城.水堀 ? (折 && 城.形.平 ? 城.水位 : 水堀の面(実)[0][4]) - 低 : null, 堀の内 = 折 ? (x, y) => 城.台丈(x, y) + 城.段(x, y, false, true) < 堀の位 + 低 - 0.2 : (x, y) => { const X = x - 城.形.x, Y = y - 城.形.y; return 矩の隔たり(X, Y, 城.形.外[0], 城.形.外[1]) < 0 && 矩の隔たり(X, Y, 城.形.内[0], 城.形.内[1]) > 0; };
  const 高 = (x, y) => {
    if (外か(x, y)) return 外の高(x, y);
    if (城の内(x, y)) return 城の高(x, y, false, true);
    let h = 場.引く(内, x, y) - 低;
    if (流れを(x, y)) { const { d, 位, 半, 深 } = 近; h = d < 0 ? 位 - 0.06 - 深 * Math.min(1, -d / Math.min(半, 5)) : Math.max(h, 位 + Math.min(1.3, d * 0.35) * (1 - sm(14, 及, d))); }
    const 掛 = 橋を(x, y, 6, たもと);
    if (掛 && 掛.a > 掛.b.半) h = Math.max(h, mix(掛.b.床 + 0.3 - 低, h, Math.max(sm(掛.b.半 + 4, 掛.b.半 + 4 + たもと, 掛.a), sm(0.5, 6, 掛.横))));
    return h;
  };
  /* 海と湖（街道ごとの戦場）の水面。盤の内だけ。底は起こした高さ（jitsu.js 水を据える）のまま */
  const 湖の位 = (x, y) => { if (!実.水 || 場.引く(実.水, x, y) <= 127) return null; const w = 実.水位外[clamp(Math.round((y + 外余) / og), 0, oh - 1) * ow + clamp(Math.round((x + 外余) / og), 0, ow - 1)]; return w === w ? w - 低 : null; };
  const 描く高 = (x, y) => (城の内(x, y) ? 城の高(x, y, false, false) : 高(x, y)), 向きの高 = (x, y) => (城の内(x, y) ? 城の高(x, y, true, false) : 高(x, y));
  const 水 = (x, y) => { if (外か(x, y)) return null; if (城の内(x, y)) return 堀の位 != null && 堀の内(x, y) ? 堀の位 : null; if (流れを(x, y) && 近.d < 岸) return 近.位; return 湖の位(x, y); };
  const 橋床 = (x, y) => { const 掛 = 橋を(x, y, 0, 0); return 掛 ? 掛.b.床 + 0.4 - 低 : null; };

  /* (x, y) から縦横 r 歩の内の木。残 … 残す割（遠くの木を間引く）。種 … 〇 杉、一 松、二 広葉、三 若木と藪。高 … 木の丈（歩） */
  const 木を = (x, y, r, 残 = 1) => {
    const 出 = [], 盤 = 場.量った盤;
    if (盤) { const { 木v, 木升 } = 盤; for (const c of 木升) { if (Math.abs(c.x - x) > r + 128 || Math.abs(c.y - y) > r + 128) continue; for (let i = c.始 * 8, 末 = i + Math.ceil(c.数 * 残) * 8; i < 末; i += 8) { const X = 木v[i], Y = 木v[i + 2]; if (Math.abs(X - x) > r || Math.abs(Y - y) > r) continue; const 型 = 木v[i + 4] % 8; 出.push({ x: X, y: Y, 高: 木v[i + 3], 種: 型 === 6 ? 3 : 型 === 3 || 型 === 7 ? 1 : 型 < 3 ? 2 : 0 }); } } return 出; }
    /* 遠近のある眺めを描けない機器では、森の濃さから、升目ごとに決まった所へ立てる */
    const 間 = 9.8, 鳴 = (i, j, k) => { let h = Math.imul(i + 7919 * k, 2654435761) ^ Math.imul(j + 1, 40503 * 65537); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
    for (let j = Math.max(0, Math.floor((y - r) / 間)); j <= Math.min(FH, y + r) / 間; j++) for (let i = Math.max(0, Math.floor((x - r) / 間)); i <= Math.min(FW, x + r) / 間; i++) {
      const X = (i + 鳴(i, j, 1)) * 間, Y = (j + 鳴(i, j, 2)) * 間; if (外か(X, Y) || 鳴(i, j, 4) > 残) continue;
      const c = 鳴(i, j, 3), f = 場.引く(実.森, X, Y) / 255, 疎 = 実.柴 ? 場.引く(実.柴, X, Y) / 255 : 0, 林 = c < f; if ((!林 && c <= 1 - 疎 * 0.16) || (流れを(X, Y) && 近.d < 8)) continue;
      出.push(林 ? { x: X, y: Y, 高: 15 + 鳴(i, j, 5) * 13, 種: 鳴(i, j, 6) < 0.3 ? 0 : 2 } : { x: X, y: Y, 高: 6 + 鳴(i, j, 5) * 9, 種: 1 });
    }
    return 出;
  };

  /* まわりの細かい地の画。二枚の画布を代わる代わる使い、描き上がるまでは前の画を渡す。x0・y0・幅 … 画の覆う四角（歩） */
  let 今 = null, 描中 = null, 空き = null, 版 = 0;
  const 画を進める = (x, y, ms) => {
    if (!描中) {
      if (今 && Math.hypot(今.cx - x, 今.cy - y) < 画の遊び) return 今;
      const cv = 空き || 画布(画の素, 画の素), g = cv.getContext("2d", { willReadFrequently: true }), 窓 = { x0: Math.round(x - 画の幅 / 2), y0: Math.round(y - 画の幅 / 2), w: 画の幅, h: 画の幅 }; 空き = null;
      描中 = { cv, g, 窓, cx: x, cy: y, it: 実の地図を描く(g, 画の素 / 画の幅, 場, 窓) };
    }
    const t = 今ms(); do if (描中.it.next().done) { const { cv, g, 窓, cx, cy } = 描中; 空き = 今 && 今.cv; 今 = { cv, 窓, cx, cy, 素: g.getImageData(0, 0, 画の素, 画の素).data, 版: ++版 }; 描中 = null; break; } while (今ms() - t < ms);
    return 今;
  };
  /* 草を生やしてよい所か（草・枯れ草・草山・森の下草。土の道・川原・刈り跡・田には生やさない）。細かい画の外なら null */
  /* 城の内で、土の出ている所（本丸・門の前・出城）と、塀の足もと（石垣と土塁の裾・塀の裏の踏み固めた高まり）には生やさない */
  const 土ら = 城 ? 曲輪の土(実).矩ら.filter((q) => q[4] > 0.6) : [], 塀ら = 城 ? [...城.形.層, ...(城.形.出城 ? [城.形.出城] : [])] : [];
  if (城 && !折) for (const l of 城.形.層) for (const g of l.門) if (g.masu > 0) { const 横 = g.face === "S" || g.face === "N", s = g.face === "S" || g.face === "E" ? 1 : -1, 半 = 横 ? l.hh : l.hw, 奥 = (城.形.t * 2 + g.masu + 8) / 2, 幅 = g.w * 1.5 + 8, 芯 = 半 + 奥; 土ら.push(横 ? [城.形.x + l.x + g.off, 城.形.y + l.y + s * 芯, 幅, 奥] : [城.形.x + l.x + s * 芯, 城.形.y + l.y + g.off, 奥, 幅]); }     // 枡形の内と、その塀の裾
  const 城の土か = 折 ? (x, y) => 折の土か(城.形, x - 城.形.x, y - 城.形.y) : (x, y) => 土ら.some(([a, b, hw, hh]) => Math.abs(x - a) < hw && Math.abs(y - b) < hh) || 塀ら.some((l) => { const d = 矩の隔たり(x - 城.形.x - l.x, y - 城.形.y - l.y, l.hw, l.hh); return d > -8 && d < 13.5; });
  const 草か = (x, y) => { if (!今) return null; if (城 && 城の内(x, y) && 城の土か(x, y)) return false; const k = 画の素 / 画の幅, i = Math.floor((x - 今.窓.x0) * k), j = Math.floor((y - 今.窓.y0) * k); if (i < 0 || j < 0 || i >= 画の素 || j >= 画の素) return null; const o = (j * 画の素 + i) * 4, r = 今.素[o], g = 今.素[o + 1], b = 今.素[o + 2]; return g >= b && (g > r + 3 || (r - b > r * 0.28 && g > r * 0.94)); };

  /* 盤の外の色。森と草だけ（遠くて霞むので、粗くてよい） */
  let 外絵 = null;
  const 外の画 = () => {
    if (外絵) return 外絵; const { 森外 } = 実, cv = 画布(ow, oh), g = cv.getContext("2d"), im = g.createImageData(ow, oh), n = 揺らぎ(13), 草 = [140, 152, 92], 林 = [58, 82, 54];
    for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) { const o = j * ow + i, f = sm(0.2, 0.6, 森外[o] / 255), e = 1 + n(i / 5, j / 5) * 0.12, dx = 外[o + (i < ow - 1 ? 1 : 0)] - 外[o - (i ? 1 : 0)], 照 = clamp(1 + dx / og * 0.45, 0.72, 1.2); for (let m = 0; m < 3; m++) im.data[o * 4 + m] = 実.水外 && 実.水外[o] > 127 ? [84, 118, 146][m] : mix(草[m], 林[m], f) * e * 照; im.data[o * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return (外絵 = { cv, 余: 外余, 幅: (ow - 1) * og, 丈: (oh - 1) * og });
  };
  return (場.足もとの手 = { 場, FW, FH, 低, 高, 描く高, 向きの高, 城の丈, 粗い高, 水, 橋床, 橋ら: 橋ら.map((b) => ({ ...b, 床: b.床 + 0.4 - 低 })), 家ら: 実.家, 木を, 画を進める, 草か, 外の画 });
}
