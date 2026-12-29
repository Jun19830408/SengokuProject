/* 川の深みと瀬（せ）。

   遊ぶ人の申し出：「今の合戦では当初決めていたオブジェクトの効果がなくなっているように思います。…川も浅瀬や橋がないところは
   極端にスピードが落ちる、みたいにしていたと思います」。
   実際の土地の野では、川はどこでも瀬として渡れることにしていた。川の幅は十〜二十五歩（十八〜四十五m）ほどなので、足が三割に落ちても
   一秒ほどで渡り切り、橋を通る甲斐が無かった。そこで、幅 深みの幅 歩より広い川は、橋と瀬のほかを深み（battle/field.js の fukami。足は
   四分）とする。渡れない川にはしない（橋も瀬も遠ければ、十秒ほどかけて渉る）。

     深み … 川の芯の幅。足は平地の四分（もとは一割）。両岸の八歩ずつは、これまでどおり浅い（足は三割）
     瀬 … 川に沿って 瀬の半×二 歩ほどの、歩いて渡れる浅い所。川の幅に応じた間をあけて、川の曲がりのゆるい、岸のなだらかな所に置く。
            橋のそばには置かない。河原の広い川には橋を架けていないので（jitsu.js 橋を拾う）、道の横切る所を必ず瀬にする
     小川 … 幅が 深みの幅 に足りない流れ。どこでも渡れる（足は半分）

   川の瀬（浅く流れの速い所）と淵（深くよどむ所）が交互に並ぶことと、瀬が曲がりと曲がりのあいだに出来やすいことは、実際の川の
   性質に倣った。並ぶ間・長さ・深さの値はすべて仮で、その川の記録によるものではない（どこに瀬があったかは分からない）。
   規則（ba.js・battle/route.js・battle/engine.js）と絵（chikei_jitsu.js・hira.js・ashimoto.js）が、同じ瀬を使う */
import { sm } from "./gl.js";

export const 深みの幅 = 10, 瀬の半 = 90;
export const 深みを置かぬ縁 = 40;        // 城攻めの盤で、城山の円の縁からこの歩数の内の川には、深みを置かない（城の堀を兼ねる流れや、門の前の川で、寄せ手が立ち往生しないように）
/* 瀬と瀬のあいだ（歩）。渡り場を要所にするため、もとの五百二十〜千歩から二倍半に広げた（遊ぶ人の申し出：「浅瀬だけでなく、橋もありましたよね？…
   分遣隊が橋を守りに行ったりといった仕様もあったように思います」。もとの間では、橋や瀬を塞いでも、すぐ脇の瀬から二秒ほどの遠回りで渡れた）。値は仮 */
const 瀬の間 = (幅) => (幅 < 15 ? 1300 : 幅 < 25 ? 1600 : 幅 < 45 ? 2050 : 2500);

/* 川 … 盤の内の川（jitsu.js。節・幅・河原）。深みのある川に r.深み を立て、瀬の並び [{ 川, s, x, y, ux, uy, 半, 開 }] を返す。
   x・y … 瀬のまん中、ux・uy … 流れに沿う向き、半 … 川の幅の半分、開 … 流れに沿った瀬の長さの半分。
   交わる … 道と川の交わりを拾う手（jitsu.js 橋を拾う）、丈 … 土地の高さ */
export function 瀬を選ぶ(川, 道, 野道, 交わる, 丈, FW, FH) {
  const 出 = [];
  川.forEach((r, 番) => {
    if (r.幅 < 深みの幅) return; r.深み = true;
    const P = r.節, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const T = L[L.length - 1], S = 瀬の間(r.幅), 半 = r.幅 / 2;
    const 所 = (s) => { const v = Math.max(0, Math.min(T, s)); let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= v) a = m; else b = m; } const l = L[b] - L[a] || 1, t = (v - L[a]) / l; return { x: P[a][0] + (P[b][0] - P[a][0]) * t, y: P[a][1] + (P[b][1] - P[a][1]) * t, ux: (P[b][0] - P[a][0]) / l, uy: (P[b][1] - P[a][1]) / l }; };
    const 道のり = (x, y) => { let 良 = 1e18, s = 0; for (let i = 0; i + 1 < P.length; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], q = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - P[i][0]) * dx + (y - P[i][1]) * dy) / q)), d = Math.hypot(x - P[i][0] - dx * t, y - P[i][1] - dy * t); if (d < 良) { 良 = d; s = L[i] + (L[i + 1] - L[i]) * t; } } return s; };
    const 交 = 交わる({ 道, 野道, 川: [{ ...r, 河原: 0 }] }).map((b) => 道のり(b.cx, b.cy)).sort((a, b) => a - b), 錨 = [];
    const 据える = (s) => { const p = 所(s), q = 所(s - 40), w = 所(s + 40), l = Math.hypot(w.x - q.x, w.y - q.y) || 1; 出.push({ 川: 番, s, x: p.x, y: p.y, ux: (w.x - q.x) / l, uy: (w.y - q.y) / l, 半, 開: 瀬の半 }); };
    /* 河原の広い川の、道の渡し（近いものは一つにまとめる）。橋のある川では、橋が錨 */
    if (r.河原) { for (const s of 交) if (!錨.length || s - 錨[錨.length - 1] > 260) { 錨.push(s); 据える(s); } } else 錨.push(...交);
    /* 所の良し悪し（小さいほど良い）。流れの曲がり・岸の険しさ・盤の縁・ねらいからのずれ */
    const 悪さ = (s, 的) => { const p = 所(s), a = 所(s - 70), b = 所(s + 70), 曲 = Math.abs(Math.atan2(a.ux * b.uy - a.uy * b.ux, a.ux * b.ux + a.uy * b.uy)); let 険 = 0; for (const 側 of [-1, 1]) { const nx = -p.uy * 側, ny = p.ux * 側, d0 = 半 + 14, d1 = 半 + 64; 険 = Math.max(険, Math.abs(丈(p.x + nx * d1, p.y + ny * d1) - 丈(p.x + nx * d0, p.y + ny * d0)) / 50); }
      const 縁 = Math.min(p.x, p.y, FW - p.x, FH - p.y); return 曲 + Math.max(0, 険 - 0.12) * 6 + (縁 < 110 ? 4 + (110 - 縁) / 50 : 0) + Math.abs(s - 的) / S; };
    const 置く = (的, 下, 上) => { let 良 = null; for (let s = Math.max(下, 的 - S * 0.24); s <= Math.min(上, 的 + S * 0.24) + 0.1; s += 20) { const v = 悪さ(s, 的); if (!良 || v < 良.v) 良 = { v, s }; } if (良 && 良.v < 4) 据える(良.s); };
    if (!錨.length) { const n = Math.max(1, Math.round(T / S)); for (let k = 0; k < n; k++) 置く((k + 0.5) * T / n, 0, T); }
    else {
      for (let k = 0; k + 1 < 錨.length; k++) { const G = 錨[k + 1] - 錨[k], n = Math.round(G / S) - 1; for (let j = 1; j <= n; j++) 置く(錨[k] + G * j / (n + 1), 錨[k] + 200, 錨[k + 1] - 200); }
      for (let s = 錨[0] - S; s > S * 0.25; s -= S) 置く(s, 0, 錨[0] - 200); for (let s = 錨[錨.length - 1] + S; s < T - S * 0.25; s += S) 置く(s, 錨[錨.length - 1] + 200, T);
    }
  });
  return 出;
}

/* 絵のための浅さ。城攻めの盤では、城山の円の内の川はどこでも渡れるので、瀬と深みのあいだの色にする */
export const 絵の浅さ = (実, 余 = 0, 端 = 16) => { const 形 = 実.城 ? 実.城.形 : null; return (x, y) => { const v = 瀬の浅さ(実.瀬, x, y, 余, 端); if (!形) return v; const k = 1 - sm(形.域r + 深みを置かぬ縁, 形.域r + 深みを置かぬ縁 + 60, Math.hypot(x - 形.x, y - 形.y)); return v + (Math.max(v, 0.4) - v) * k; }; };
/* その所の浅さ（〇 … 深み、一 … 瀬のまん中）。川の上の所について引く。瀬の端の三十歩ほど（端×二）で、なだらかに深くなる */
export function 瀬の浅さ(瀬ら, x, y, 余 = 0, 端 = 16) {
  let 出 = 0;
  for (const g of 瀬ら) { const dx = x - g.x, dy = y - g.y; if (Math.abs(dx) > 190 || Math.abs(dy) > 190) continue; const a = Math.abs(dx * g.ux + dy * g.uy), c = Math.abs(dy * g.ux - dx * g.uy); if (a > g.開 + 端 || c > g.半 + 60 + 余) continue; const v = 1 - sm(g.開 - 端, g.開 + 端, a); if (v > 出) 出 = v; }
  return 出;
}
/* 瀬の内の、川の芯の折れ線（規則の升に塗り、平らな地図に描くため） */
export function 瀬の節(r, g, 余 = 0) {
  const P = r.節, 出 = []; let s = 0; for (let i = 0; i < P.length; i++) { if (i) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (Math.abs(s - g.s) <= g.開 + 余) 出.push(P[i]); }
  if (出.length < 2) return [[g.x - g.ux * g.開, g.y - g.uy * g.開], [g.x + g.ux * g.開, g.y + g.uy * g.開]]; return 出;
}
