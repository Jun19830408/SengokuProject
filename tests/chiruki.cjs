/* 野に散らす木が、同じ所へ重ならない（src/battle/shinga.js の 散らす賽）。

   もとは地を焼く筆と同じ賽（野乱）で木の置き所を振っていた。野乱 は掛け算が五十三桁（二進）を超えて
   丸められ、短い周期で同じ数を繰り返すので、木は百八か所に三十本ずつ重なり、黒い塊に見えていた。
   ここで見るのは、置き所の賽が繰り返さないことと、野と城の二つの筆がその賽を使っていることである。 */
const fs = require('fs'), path = require('path');
const 文 = fs.readFileSync(path.join(__dirname, '..', 'src', 'battle', 'shinga.js'), 'utf8'), 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`${可 ? '  ○' : '  ×'} ${名}${添 ? `（${添}）` : ''}`); if (!可) 咎.push(名); };

const 賽文 = (文.match(/const 散らす賽 = (\(種\) => [^\n]*);\n/) || [])[1];
確('木の置き所の賽がある', !!賽文);
if (賽文) {
  const 散らす賽 = eval(賽文);
  for (const 種 of [606, 8086]) {
    const 賽 = 散らす賽(種), 所 = new Set(), 升 = new Array(100).fill(0), 数 = 40000;
    for (let i = 0; i < 数; i++) { const x = 賽(), y = 賽(); 所.add(`${x.toFixed(6)},${y.toFixed(6)}`); 升[(x * 10 | 0) * 10 + (y * 10 | 0)]++; }
    確(`種 ${種}：四万の置き所が、ほぼ一つも重ならない`, 所.size > 数 * 0.999, `違う所 ${所.size}`);
    確(`種 ${種}：盤の十掛ける十の升に、むらなく散る`, Math.min(...升) > 数 / 100 * 0.75 && Math.max(...升) < 数 / 100 * 1.25, `少ない升 ${Math.min(...升)}、多い升 ${Math.max(...升)}`);
  }
}
const 筆 = 文.split(/const 散乱 = 散らす賽\(/).slice(1).map((s) => s.slice(0, s.indexOf('木.sort(')));
確('野と城の、二つの筆が使っている', 筆.length === 2);
確('木を散らす手順に、繰り返す賽（野乱）が残っていない', 筆.length > 0 && 筆.every((s) => s.length > 0 && !/野乱\(\)/.test(s)));

console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
process.exit(咎.length ? 1 : 0);
