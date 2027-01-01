/* 地図に描く街道の線（公開の置き場 zenkoku/moto.json の「道」）から、二本の線が重なる区間の表を作り、src/data/kasanari.js に書く。
   node tools/zenkoku/e10_kasanari.cjs <moto.json>　　tests/ikiai.cjs が同じ 重なりを拾う を使い、表と線が食い違っていないかを確かめる。
   二本の街道の線は、ところどころで同じ所を通る（谷や峠を分け合う）。そこを敵味方が逆向きに通れば行き合う（src/core/ikiai.js）ので、
   どの街道のどこからどこまでが、どの街道のどこに当たるかを、あらかじめ測っておく。海路は見ない。 */
const fs = require('fs'), path = require('path');
const 幅 = .7, 刻 = .5, 短い限り = 3;      // 線の隔たり（キロ）・測る間（キロ）・これより短い重なりは数えない（キロ）
function 重なりを拾う(道) {
  const 線 = 道.map((r) => { const X = [], Y = []; for (let i = 3; i < r.length; i += 2) { const lon = 124.2 + r[i] / 3700 * 22, lat = 45.8 - r[i + 1] / 3900 * 21.8; X.push((lon - 136) * 111.32 * Math.cos(lat * Math.PI / 180)); Y.push(lat * 110.95); }
    const c = [0]; for (let i = 1; i < X.length; i++) c.push(c[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1])); const 長 = c[c.length - 1], n = Math.max(2, Math.floor(長 / 刻) + 1), x = new Float64Array(n), y = new Float64Array(n); let k = 0;
    for (let i = 0; i < n; i++) { const q = 長 * i / (n - 1); while (k < c.length - 2 && c[k + 1] < q) k++; const t = c[k + 1] > c[k] ? (q - c[k]) / (c[k + 1] - c[k]) : 0; x[i] = X[k] + (X[k + 1] - X[k]) * t; y[i] = Y[k] + (Y[k + 1] - Y[k]) * t; }
    return { 海: r[0] === 3, 長, n, x, y, x0: Math.min(...x) - 幅, x1: Math.max(...x) + 幅, y0: Math.min(...y) - 幅, y1: Math.max(...y) + 幅 }; });
  const 出 = [];
  for (let i = 0; i < 線.length; i++) for (let j = i + 1; j < 線.length; j++) { const A = 線[i], B = 線[j]; if (A.海 || B.海 || A.x0 > B.x1 || B.x0 > A.x1 || A.y0 > B.y1 || B.y0 > A.y1) continue;
    const 近 = new Int32Array(A.n).fill(-1); for (let m = 0; m < A.n; m++) { if (A.x[m] < B.x0 || A.x[m] > B.x1 || A.y[m] < B.y0 || A.y[m] > B.y1) continue; let d = 幅 * 幅; for (let k = 0; k < B.n; k++) { const e = (A.x[m] - B.x[k]) ** 2 + (A.y[m] - B.y[k]) ** 2; if (e < d) { d = e; 近[m] = k; } } }
    for (let m = 0; m < A.n; m++) { if (近[m] < 0) continue; let e = m; for (let k = m + 1; k < A.n && k <= e + 3; k++) if (近[k] >= 0) e = k;      // 一キロ半までの離れは、続きとみる
      const s0 = m / (A.n - 1), s1 = e / (A.n - 1), t0 = 近[m] / (B.n - 1), t1 = 近[e] / (B.n - 1); if ((s1 - s0) * A.長 >= 短い限り && Math.abs(t1 - t0) * B.長 >= 短い限り * .6) 出.push([道[i][1], 道[i][2], 道[j][1], 道[j][2], ...[s0, s1, t0, t1].map((v) => Math.round(v * 100))]); m = e; } }
  return 出.map((r) => r.join(' ')).sort().join('\n');
}
module.exports = { 重なりを拾う };
if (require.main === module) { const 表 = 重なりを拾う(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).道), 先 = path.join(__dirname, '..', '..', 'src', 'data', 'kasanari.js');
  fs.writeFileSync(先, `/* 地図の上で、二本の街道の線が重なる区間（tools/zenkoku/e10_kasanari.cjs が zenkoku/moto.json の線から作る。手で書き換えない）。
   一行に、甲の街道の両端・乙の街道の両端・重なる所（甲の始めの城からの百分で二つ、乙の始めの城からの百分で二つ）。乙の二つが
   大きい順なら、甲と乙は逆の向きに重なっている。使うのは core/ikiai.js */
export const 重なる道 = \`${表}\`;\n`); console.log('重なる区間', 表.split('\n').length, '字', 表.length); }
