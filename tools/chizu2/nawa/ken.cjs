/* 作った縄張りを、ゲームの決まりの上で確かめる。node ken.cjs <木> <ba> <縄の置き場> <始> <飛び> [id,…]
   形（交わり・はみ出し・門の辺）、閉じ（門を閉じたまま入れないか）、道（陣から外の門、門を破ったあとの内の門と本丸）、段（奥ほど高いか・本丸の平らさ・門先の坂） */
const fs = require('fs'), path = require('path');
const [, , 木, ba, 縄場, 始 = '0', 飛 = '1', 名ら] = process.argv;
const A = require(path.join(木, 'build', 'oresen.cjs'));
const 城ら = (名ら ? 名ら.split(',') : fs.readdirSync(縄場).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()).filter((_, i) => i % +飛 === +始);
const 歩けない = new Set(['wall', 'gate', 'moat', 'karabori', 'masuwall', 'deep', 'fukami']); let 深 = 0;
for (const id of 城ら) {
  const t0 = Date.now(), 咎 = []; let 言 = ''; 深 = 0;
  try {
    const 縄 = JSON.parse(fs.readFileSync(path.join(縄場, `${id}.json`), 'utf8')); if (縄.四角) { console.log(`－ ${id} 四角のまま`); continue; }
    A.縄張りの元[id] = 縄; const s = A.initState('oda'), castle = s.castles.find((x) => x.id === id), 元 = JSON.parse(fs.readFileSync(path.join(ba, `s_${id}.json`), 'utf8'));
    A.setFieldSeed('nagoya', id); A.setFieldKind('街道');
    const m = A.layoutCastleField(A.buildCastleMap(castle, A.縄張りを引く(id)), { 広く: true, 城id: id, 実: (m2, r, 開) => A.城の野を組む(m2, 元, r, 開) }); A.setBattleMap(m); A.橋を落とす(); A.付城を据える(m, 0);
    /* 形 */
    for (const l of m.layers) {
      const E = l.形.辺; let 交 = 0; for (let i = 0; i < E.length; i++) for (let j = i + 2; j < E.length; j++) { if (i === 0 && j === E.length - 1) continue; const a = E[i], b = E[j], 横 = (p, x, y) => (x - p.ax) * p.uy - (y - p.ay) * p.ux; if (横(a, b.ax, b.ay) * 横(a, b.bx, b.by) < -1 && 横(b, a.ax, a.ay) * 横(b, a.bx, a.by) < -1) 交++; } if (交) 咎.push(`${l.name}の輪郭が交わる${交}`);
      const 外 = m.layers[l.i - 1]; if (外) { let q = 0, 最 = 0; for (const [x, y] of l.形.点) { const d = A.隔(外.形, x, y); if (d > 1.2) { q++; 最 = Math.max(最, d); } } if (q) 咎.push(`${l.name}が外へはみ出す${q}(${最.toFixed(1)})`); }
      if (!l.gates.length) 咎.push(`${l.name}に門が無い`); else if (l.gates.filter((g) => g.大手).length !== 1) 咎.push(`${l.name}の大手が一つでない`);
      for (const g of l.gates) for (const e of [-1, 1]) { const q = A.軸から(g.軸, g.off + e * g.w * 0.9, g.軸.half), d = A.隔(l.形, q.x, q.y); if (Math.abs(d) > 5.5) 咎.push(`${g.key}の辺が短い(${d.toFixed(0)})`); }
    }
    /* 閉じ */
    const 刻 = 5, 半 = Math.ceil((Math.max(m.堀外.hw, m.堀外.hh) + 120) / 刻), W = 半 * 2 + 1;
    const 塗る = () => { const 通 = new Uint8Array(W * W), 見 = new Uint8Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = A.castleTerrainAt(m.cx + (i - 半) * 刻, m.cy + (j - 半) * 刻); 通[j * W + i] = k == null || !['wall', 'gate', 'moat', 'karabori', 'masuwall'].includes(k) ? 1 : 0; }
      const 列 = new Int32Array(W * W); let 尾 = 1; 見[0] = 1; for (let h = 0; h < 尾; h++) { const i = 列[h] % W, j = (列[h] / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, q = J * W + I; if (I < 0 || J < 0 || I >= W || J >= W || 見[q] || !通[q]) continue; 見[q] = 1; 列[尾++] = q; } }
      return m.layers.map((l) => { let n = 0, 全 = 0; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (A.曲輪の隔(m, l, m.cx + (i - 半) * 刻, m.cy + (j - 半) * 刻) < -8) { 全++; if (見[j * W + i]) n++; } return n / Math.max(1, 全); }); };
    const 閉 = 塗る(); if (閉.some((v) => v > 0)) 咎.push(`閉じても入れる ${閉.map((v) => v.toFixed(2)).join('/')}`);
    /* 道 */
    const 陣 = A.寄せ手の陣(m, 0, 3), 踏む = (名, 道) => { if (!道 || !道.length) { 咎.push(`${名}への道が無い`); return; } let ax = 陣.x, ay = 陣.y; for (const p of 道) { const L = Math.hypot(p.x - ax, p.y - ay), n = Math.max(1, Math.ceil(L / 9)); for (let k = 0; k <= n; k++) { const X = ax + (p.x - ax) * k / n, Y = ay + (p.y - ay) * k / n, t = A.terrainAt(X, Y); if (歩けない.has(t) && !(/deep|fukami/.test(t) && Math.hypot(X - m.cx, Y - m.cy) > m.折.域r + 60 && (深 += 1))) { 咎.push(`${名}への道が${t}を踏む(${Math.round(X - m.cx)},${Math.round(Y - m.cy)})`); return; } } ax = p.x; ay = p.y; } };
    for (const g of m.layers[0].gates) 踏む(g.key, A.routeToCastleGate(m, g, 陣.x, 陣.y));
    /* 外の層の門を一つだけ破ったとき、そこから寄せられるはずの内の門（通 の決まり）へ、乾いた道があるか */
    const 閉める = () => { for (const g of m.gates) { g.broken = false; g.hp = g.max; } }; let 組数 = 0;
    for (const l of m.layers.slice(1)) for (const x of m.layers[l.i - 1].gates) {
      const 先ら = l.gates.filter((g) => !g.通 || g.通.includes(x.番)); if (!先ら.length) continue;
      閉める(); for (const q of m.layers.slice(0, l.i - 1)) for (const g of q.gates) g.broken = true; x.broken = true; m.nav = null;
      for (const g of 先ら) { if (!A.gateReachable(m, g)) 咎.push(`${g.key}が寄せられない`); 組数++; 踏む(`${x.key}→${g.key}`, A.routeToCastleGate(m, g, 陣.x, 陣.y)); }
    }
    for (const l of m.layers.slice(1)) for (const g of l.gates) if (g.通 && !g.通.length) 咎.push(`${g.key}に通る門が無い`);
    for (const g of m.gates) { g.broken = true; g.hp = 0; } m.nav = null; const 開 = 塗る(); if (開.some((v) => v < 0.6)) 咎.push(`門を開けても届かない所が多い ${開.map((v) => v.toFixed(2)).join('/')}`);
    { const 道 = A.本丸への道(m, 陣.x, 陣.y); if (!道 || !道.length) 咎.push('本丸への道が無い'); else 踏む('本丸', 道); }
    /* 段 */
    const 実 = m.実の地.場.実, 丈 = (x, y) => 実.内[Math.max(0, Math.min(実.gh - 1, Math.round((m.cy + y) / 実.s))) * 実.gw + Math.max(0, Math.min(実.gw - 1, Math.round((m.cx + x) / 実.s)))], 平均 = [];
    m.layers.forEach((l, i) => { const 次 = m.layers[i + 1], z = []; const [x0, y0, x1, y1] = l.形.枠; for (let y = y0; y < y1; y += 14) for (let x = x0; x < x1; x += 14) if (A.隔(l.形, x, y) < -22 && (!次 || A.隔(次.形, x, y) > 40)) z.push(丈(x, y)); z.sort((a, b) => a - b); 平均.push(z.length ? z[z.length >> 1] : NaN); if (!z.length) 咎.push(`${l.name}に広い所が無い`); if (!次 && !縄.別 && z[Math.floor(z.length * 0.95)] - z[Math.floor(z.length * 0.05)] > 24) 咎.push(`本丸がでこぼこ ${(z[Math.floor(z.length * 0.95)] - z[Math.floor(z.length * 0.05)]).toFixed(0)}`); });
    if (平均[平均.length - 1] < Math.max(...平均) - 30 || 平均[平均.length - 1] < 平均[0] - 16) if (!縄.別) 咎.push(`奥が低い ${平均.map((v) => v.toFixed(0)).join('→')}`);
    const 坂 = []; for (const g of m.layers[0].gates) { const v0 = g.軸.half + m.t * 2 + g.masu + (m.layers[0].堀 ? m.layers[0].堀.内 + m.layers[0].堀.幅 : 0) + 6, u = A.gateOpenU(g), p = A.軸から(g.軸, u, v0), q = A.軸から(g.軸, u, v0 + 80), a = Math.abs(丈(p.x, p.y) - 丈(q.x, q.y)) / 80; 坂.push(a.toFixed(2)); if (a > 0.62) 咎.push(`${g.key}の前が急 ${a.toFixed(2)}`); }
    言 = `段 ${平均.map((v) => v.toFixed(0)).join('→')} 坂 ${坂.join('/')} 組 ${組数}${深 ? ` 外の深み${深}` : ''} 矢倉 ${m.fac.filter((f) => f.kind === '矢倉').length} 普請 ${m.普請.length}${m.天守所 ? '' : ' 天守の所なし'} 門 ${m.layers.map((l) => l.gates.length).join('/')}`;
    A.setBattleMap(null);
  } catch (e) { 咎.push('★ ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')); A.setBattleMap(null); }
  console.log(`${咎.length ? '×' : '○'} ${id} ${((Date.now() - t0) / 1000).toFixed(1)}s ${言} ${咎.join('；')}`);
}
console.log('終');
