/* 街道の種別と、地図に引いた線のつながり。

   遊ぶ人の申し出は、次の四つであった。
   ・岩村と鳴海を結ぶ道は山中行軍になるので、山の点線にすべきで、移動にも時間がかかるのではないか
   ・勝幡と那古野が、街道で繋がっていない
   ・大垣から近江へは、最も主要な街道のはずなのに、山道になっている
   ・佐和山から長島への道は長島の近くの街道に、伊賀上野から松ヶ島への道は大河内からの街道に、接続するのが自然ではないか
   続けて、山を越えるのに街道のままだった九本を山道にし、近いのにじかの道が無かった八組に道を足すことを、了承された。

   一、帳（src/data/roads.js）の種別と、行軍の足
   二、地図の線の道筋（関ヶ原の谷・萱津のあたり）と、街道への合わせ方
   三、並んで走る線を二重に引かない。折れ返りの棘が無い（全国）
   地図の線は tests/ba/zenkoku_moto.json.gz（公開の置き場の zenkoku/moto.json と同じもの）。値は仮 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { initState, ROADS, ROAD_SPEED, roadBetween, findPath, findPathVia, marchMonthsOf } = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
const s0 = initState('oda'), 名 = (id) => (s0.castles.find((c) => c.id === id) || {}).name || id;

console.log('■ 一、街道の帳と、行軍の足');
{
  const 種 = (a, b) => (roadBetween(a, b) || [])[3], 足 = (p) => p.slice(1).reduce((t, id, i) => { const r = roadBetween(p[i], id); return t + r[2] / ROAD_SPEED[r[3]]; }, 0);
  確('鳴海城―岩村城は、山道', 種('narumi', 'iwamura') === '山道'); 確('同じ線を通る岡崎城―岩村城も、山道', 種('okazaki', 'iwamura') === '山道');
  確('大垣城から近江へは、街道（佐和山城・小谷城）', 種('ogaki', 'sawayama') === '街道' && 種('ogaki', 'odani') === '街道');
  const 勝 = roadBetween('shobata', 'nagoya'); 確('勝幡城と那古野城は、街道でじかに結ばれている', !!勝 && 勝[3] === '街道', JSON.stringify(勝 || null));
  確('勝幡城から那古野城へは、清洲城を通らずに行ける', (findPath('shobata', 'nagoya') || []).length === 2 && (findPathVia('shobata', 'nagoya', (id) => id !== 'kiyosu') || []).length === 2);
  const 直 = ['narumi', 'iwamura'], 回 = findPath('narumi', 'iwamura');
  確('山道は、同じ長さの街道の一・五倍より時がかかる', 足(直) > 1.5 * roadBetween(...直)[2], `${roadBetween(...直)[2]}キロが、街道の${足(直).toFixed(0)}キロにあたる`);
  確('道のりの城がみな通れるなら、軍は犬山城のほうの街道を回る（そのほうが早い）', 回.includes('inuyama') && 足(回) < 足(直), `${回.map(名).join('→')}　街道の${足(回).toFixed(0)}キロ`);
  const 塞 = findPathVia('iwamura', 'narumi', (id) => id === 'iwamura' || id === 'narumi');
  確('犬山城などを通れない家は、山道をじかに行く', 塞 && 塞.length === 2, 塞 ? `${塞.map(名).join('→')}　${marchMonthsOf(塞)}か月` : '道なし');
  /* 高い山を越えるのに、街道のままだった九本 */
  const 九 = [['nagashino', 'iwamura'], ['inui', 'iwamura'], ['sunpu', 'inui'], ['kuniyoshi', 'yamamotoyama'], ['iwadono', 'katsuyama_k'], ['iida', 'naegi'], ['kaizu', 'negoshi'], ['torigoe', 'ichijodani'], ['okochi', 'takatori']];
  確('高い山を越える九本は、山道', 九.every(([a, b]) => 種(a, b) === '山道'), 九.filter(([a, b]) => 種(a, b) !== '山道').map((p) => p.map(名).join('―')).join('・') || 九.map((p) => p.map(名).join('―')).join('・'));
  /* 近いのに、ほかの城を回るほかなかった八組。塞がる家があっても、じかに行ける */
  const 八 = [['ogaki', 'kamihirai', '街道'], ['yamamotoyama', 'kamihirai', '街道'], ['yoshida', 'iinoya', '街道'], ['nagashino', 'iinoya', '山道'], ['fukaya', 'hirai', '街道'], ['wakae', 'shigisan', '山道'], ['kanagawa', 'takamatsu_bc', '山道'], ['akizuki', 'fukumaru', '街道']];
  const 悪 = 八.filter(([a, b, k]) => 種(a, b) !== k || (findPathVia(a, b, (id) => id === a || id === b) || []).length !== 2 || marchMonthsOf([a, b]) !== 1);
  確('近い八組は、じかの道で結ばれ、一か月で着く', 悪.length === 0, 悪.map(([a, b]) => `${名(a)}―${名(b)}`).join('・') || 八.map(([a, b, k]) => `${名(a)}―${名(b)}（${k}${roadBetween(a, b)[2]}キロ）`).join('・'));
}

/* ------------------------------------------------ 地図の線 */
const 元 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'ba', 'zenkoku_moto.json.gz'))));
const 地 = (x, y) => [124.2 + x / 3700 * 22, 45.8 - y / 3900 * 21.8], 陸 = 元.道.filter((r) => r[0] !== 3);
/* キロの平面に移した点の並び。横の縮みは、線の真ん中の緯度で取る */
const 平 = (r, 緯) => { const P = []; for (let i = 3; i < r.length; i += 2) { const [lo, la] = 地(r[i], r[i + 1]); P.push([lo * Math.cos(緯 * Math.PI / 180) * 111.32, la * 110.95]); } return P; };
const 中緯 = (r) => { let t = 0, n = 0; for (let i = 4; i < r.length; i += 2) { t += 地(0, r[i])[1]; n++; } return t / n; };
const 隔 = (P, [x, y]) => { let d = 1e9; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; d = Math.min(d, Math.hypot(ax + dx * t - x, ay + dy * t - y)); } return d; };
const 刻む = (P, 刻 = .1) => { const 出 = [P[0]]; let 余 = 0; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, l = Math.hypot(dx, dy); let t = 刻 - 余; for (; t <= l; t += 刻) 出.push([ax + dx * t / l, ay + dy * t / l]); 余 = l - (t - 刻); } return 出; };
const 線 = (a, b) => { const r = 元.道.find((q) => (q[1] === a && q[2] === b) || (q[1] === b && q[2] === a)); if (!r || r[1] === a) return r; const 裏 = r.slice(0, 3); for (let i = r.length - 2; i >= 3; i -= 2) 裏.push(r[i], r[i + 1]); return [裏[0], a, b, ...裏.slice(3)]; };
const 所 = (経, 緯, 基) => [経 * Math.cos(基 * Math.PI / 180) * 111.32, 緯 * 110.95];

console.log('■ 二、線の道筋と、街道への合わせ方');
{
  const 種番 = { 街道: 0, 山道: 1, 難所: 2, 海路: 3 }, 違 = ROADS.filter((r) => { const q = 線(r[0], r[1]); return !q || q[0] !== 種番[r[3]]; });
  確('地図の線の種別は、帳と同じ', 違.length === 0 && 元.道.length === ROADS.length, `${ROADS.length}本　違う ${違.map((r) => `${名(r[0])}―${名(r[1])}`).join('・') || 'なし'}`);
  /* 垂井・関ヶ原・今須・柏原のあたりの谷の底。ここを外れると、南の山を越える線になる */
  for (const [a, b, 点ら] of [['ogaki', 'sawayama', [[136.527, 35.367], [136.467, 35.364], [136.437, 35.3485], [136.404, 35.346], [136.346, 35.325]]], ['ogaki', 'odani', [[136.527, 35.367], [136.467, 35.364], [136.437, 35.3485], [136.404, 35.346]]], ['shobata', 'nagoya', [[136.780, 35.203], [136.823, 35.191], [136.850, 35.186]]],
    /* 越前街道（関ヶ原から北へ）と、本坂通（嵩山・本坂峠・本坂・三ヶ日） */
    ['ogaki', 'kamihirai', [[136.527, 35.367], [136.469, 35.3635]]], ['yoshida', 'iinoya', [[137.467, 34.798], [137.4907, 34.7965], [137.5085, 34.8036], [137.553, 34.8036]]]]) {
    const r = 線(a, b), P = r && 平(r, 35.3), 外 = P ? 点ら.map(([経, 緯]) => 隔(P, 所(経, 緯, 35.3))) : [99];
    確(`${名(a)}―${名(b)}の線は、宿や谷のあたりを通る`, Math.max(...外) < 1, `いちばん離れた所で ${Math.max(...外).toFixed(1)}キロ`);
  }
  /* 城から線をたどり、ほかの街道の線から離れる所までの道のり。それまでは、街道の上に重なっている */
  const 離れるまで = (a, b, 緯) => { const P = 刻む(平(線(a, b), 緯)), 街 = 陸.filter((q) => q[0] === 0 && !([a, b].includes(q[1]) && [a, b].includes(q[2]))).map((q) => 平(q, 緯)); let n = 0; while (n < P.length && Math.min(...街.map((Q) => 隔(Q, P[n]))) < .12) n++; return n * .1; };
  const 長 = 離れるまで('nagashima', 'sawayama', 35.1), 松 = 離れるまで('matsugashima', 'ueno_iga', 34.6);
  確('佐和山城からの道は、長島城の手前で、近くの街道に合わさる', 長 > 4 && 長 < 12, `城から${長.toFixed(1)}キロは、街道の上`);
  確('伊賀上野からの道は、松ヶ島城の手前で、大河内城からの街道に合わさる', 松 > 1.5 && 松 < 6, `城から${松.toFixed(1)}キロは、街道の上`);
  { const P = 刻む(平(線('matsugashima', 'ueno_iga'), 34.6)), Q = 平(線('matsugashima', 'okochi'), 34.6); 確('合わさる先は、大河内城からの街道', P.slice(0, 15).every((p) => 隔(Q, p) < .12)); }
}

console.log('■ 三、全国の線：二重に引かない・棘が無い');
{
  const t0 = Date.now(), 棘 = [], 列 = 陸.map((r) => { const P = 平(r, 中緯(r)); for (let i = 1; i + 1 < P.length; i++) { const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), b = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]); let t = Math.abs(a - b) * 180 / Math.PI; if (t > 180) t = 360 - t; if (t > 120) 棘.push(`${名(r[1])}―${名(r[2])}`); } return r; });
  確('線に、折れ返りの棘が無い', 棘.length === 0, 棘.join('・') || `${列.length}本`);
  /* 二本の線が、重ならずに（百メートルより離れて）一キロの内を並んで走る長さ */
  const 箱 = 列.map((r) => { const P = 刻む(平(r, 36), .25); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return { r, P, Q: 平(r, 36), a, b, c, d }; }); let 最 = [0, ''], 延 = 0;
  for (let i = 0; i < 箱.length; i++) for (let j = 0; j < 箱.length; j++) {
    const A = 箱[i], B = 箱[j]; if (i === j || A.a > B.b + 1 || B.a > A.b + 1 || A.c > B.d + 1 || B.c > A.d + 1) continue; let n = 0;
    for (const p of A.P) { if (p[0] < B.a - 1 || p[0] > B.b + 1 || p[1] < B.c - 1 || p[1] > B.d + 1) continue; const d = 隔(B.Q, p); if (d >= .1 && d < 1) n++; }
    if (i < j) 延 += n * .25; if (n * .25 > 最[0]) 最 = [n * .25, `${名(A.r[1])}―${名(A.r[2])} と ${名(B.r[1])}―${名(B.r[2])}`];
  }
  確('同じ谷を通る二本の線を、並べて二重に引かない（並ぶ長さは、どの組も六キロまで）', 最[0] <= 6, `いちばん長い組 ${最[0].toFixed(1)}キロ（${最[1]}）　延べ${延.toFixed(0)}キロ　${Date.now() - t0}ミリ秒`);
}

console.log(`\n════ 街道の種別と線のつながり：咎 ${咎.length} 件`);
console.log(咎.length ? 'エラー: ' + 咎.join(' / ') : 'エラー: なし');
process.exit(咎.length ? 1 : 0);
