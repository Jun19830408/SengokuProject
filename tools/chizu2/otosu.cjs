/* 城攻めの盤で、城方が落とせる橋（src/data/otosu.js の帳）を量る。

   使い方  node otosu.cjs <束> <盤の置き場> <i/n> <出.jsonl> [id,…]
   束 … ゲームの決まりを束ねたもの（esbuild。initState・buildCastleMap・layoutCastleField・setBattleMap・城の野を組む・実の場・
        寄せ手の陣・routeToCastleGate・橋を落とす・仮橋を架ける・terrainAt・TERRAIN・RIVER・縄張りを引く を出すもの）
   寄せ手の陣の三所から、外の輪の門それぞれへの道を引き、三分の一より多くが通る橋を、ひとつずつ落として道を引き直す。いちばん損の大きい橋を残す */
const fs = require('fs'), path = require('path'), A = require(process.argv[2]), BA = process.argv[3], [I, N] = process.argv[4].split('/').map(Number), 出 = process.argv[5];
let 種 = 1; Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const s = A.initState('oda'), 名ら = process.argv[6] ? process.argv[6].split(',') : fs.readdirSync(BA).filter((f) => f.startsWith('s_')).map((f) => f.slice(2, -5)).sort(); fs.writeFileSync(出, '');
for (let n = I; n < 名ら.length; n += N) { const id = 名ら[n], t0 = Date.now(); try {
  種 = 0x777; const castle = s.castles.find((x) => x.id === id); if (!castle) continue;
  A.setBattleMap(null); A.setFieldSeed('nagoya', id); A.setFieldKind('街道'); const 元 = JSON.parse(fs.readFileSync(path.join(BA, `s_${id}.json`), 'utf8'));
  const map = A.layoutCastleField(A.buildCastleMap(castle, A.縄張りを引く(id, 元)), { 広く: true, 城id: id, 実: (m, r, 開) => A.城の野を組む(m, 元, r, 開) }); A.setBattleMap(map);
  const 場 = A.実の場, 橋の川 = (b) => 場.実.川.some((r) => r.幅 >= 10 && r.節.some(([x, y]) => Math.hypot(x - b.cx, y - b.cy) < 24));
  const 発 = [0, 1, 2].map((i) => A.寄せ手の陣(map, i, 5)), 門 = map.layers[0].gates, 道ら = () => { const 出 = []; for (const p of 発) for (const g of 門) { const 道 = [{ x: p.x, y: p.y }, ...(A.routeToCastleGate(map, g, p.x, p.y) || [])]; let 費 = 0; const 橋 = new Set();
    for (let k = 1; k < 道.length; k++) { const a = 道[k - 1], b = 道[k], L = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(1, Math.ceil(L / 6)), ux = (b.x - a.x) / (L || 1), uy = (b.y - a.y) / (L || 1); for (let j = 0; j < m; j++) { const x = a.x + (b.x - a.x) * (j + 0.5) / m, y = a.y + (b.y - a.y) * (j + 0.5) / m, t = A.terrainAt(x, y), T = A.TERRAIN[t] || { speed: 1 }; 費 += L / m / Math.max(0.03, T.speed * 場.坂(x, y, ux, uy)); if (t === 'bridge') { const q = 場.橋ら.reduce((v, w) => (!v || Math.hypot(w.cx - x, w.cy - y) < Math.hypot(v.cx - x, v.cy - y) ? w : v), null); if (q && Math.hypot(q.cx - x, q.cy - y) < q.半 + 20) 橋.add(q); } } }
    出.push({ 費, 橋 }); } return 出; };
  const 前 = 道ら(), 数 = new Map(); for (const r of 前) for (const q of r.橋) if (橋の川(q)) 数.set(q, (数.get(q) || 0) + 1);
  const 候 = [...数].filter(([, v]) => v / 前.length > 1 / 3).sort((a, b) => b[1] - a[1]).slice(0, 3); let 良 = null;
  for (const [q, v] of 候) { if (!A.橋を落とす({ x: q.cx, y: q.cy })) continue; const 後 = 道ら(); let 損 = 0, k = 0; 前.forEach((r, i) => { if (r.橋.has(q)) { 損 += 後[i].費 - r.費; k++; } }); 損 = Math.round(損 / k); const g = { x: Math.round(q.cx), y: Math.round(q.cy), 損: Math.max(0, 損), 割: +(v / 前.length).toFixed(2), 長: +(q.半 * 2).toFixed(0) }; if (!良 || g.損 > 良.損) 良 = g; A.仮橋を架ける(); 場.実.落橋 = null; }
  fs.appendFileSync(出, JSON.stringify({ id, 名: castle.name, 橋数: 場.橋ら.length, 道: 前.length, 候: 候.length, 良, ms: Date.now() - t0 }) + '\n');
} catch (e) { fs.appendFileSync(出, JSON.stringify({ id, 誤: (e.stack || String(e)).slice(0, 300) }) + '\n'); } }
fs.appendFileSync(出, JSON.stringify({ 終: 1 }) + '\n');
