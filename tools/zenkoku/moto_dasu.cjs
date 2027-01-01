/* 郡・城・街道の帳（src/data）から、地図を作る道具が読む元（gun.json・michi_moto.json）を出す。先に束（build/harness.cjs）を組んでおく。道の端は、城の印を描く所（data/shirushi.js）による。node moto_dasu.cjs（環境 OKIBA＝置き場） */
const fs = require('fs'), path = require('path'); const H = require(path.join(__dirname, '..', '..', 'build', 'harness.cjs')), D = process.env.OKIBA || __dirname, { GUN, CASTLES, ROADS, px, py, 印は } = H;
const 城 = CASTLES.map((c) => ({ id: c.id, 名: c.name, 国: c.kuni, 家: c.faction, x: px(c.lon), y: py(c.lat), 石: c.koku })), 所 = new Map(城.map((c) => [c.id, c]));
fs.writeFileSync(path.join(D, 'gun.json'), JSON.stringify({ 郡: GUN.map((g) => ({ id: `${g.国}|${g.名}`, ...g })), 城 }));
fs.writeFileSync(path.join(D, 'michi_moto.json'), JSON.stringify(ROADS.map(([a, b, , 種]) => { const p = 印は(所.get(a)), q = 印は(所.get(b)); return { a, b, 種, x0: p.x, y0: p.y, x1: q.x, y1: q.y }; })));
console.log('郡', GUN.length, '城', 城.length, '道', ROADS.length);
