/* 実際の縄張りの城（折れ線の曲輪。data/nawabari.js・battle/nawabari.js・battle/kuruwa.js）の試験。

   遊ぶ人の申し出は「調べられる限りリアルな縄張りを採用し、わからないところは現在の城の形でいいと思います。」「もちろん、平城は平城など、
   実際のかたちに合わせてほしいです。」であった。入れ子の四角でなくなると、当たり・道・堀・門・采配のどれもが前提を失うので、そこを検める。

     一、形 … 曲輪の輪郭は自ら交わらず、奥の曲輪は外の曲輪の内に収まる。門はまっすぐな辺の上にあり、どの輪にも大手が一つある
     二、閉じ … 門を閉じたままでは、外から本丸まで歩いて入れない。門をくぐれば、本丸まで道がつながる
     三、道 … 寄せ手の陣から、外の輪のどの門へも道があり、塀・堀・深い水を踏まない
     四、枝 … 尾根ごとに分かれた曲輪では、同じ枝の外の門が破れて初めて、内の門へ寄せられる
     五、段 … 曲輪の中は平らで、奥の曲輪ほど高い（山と丘の城）。門の前は登って来られる緩さ
     六、城攻め … 采配どうしで攻めると、外の輪の門から順に破れ、四.七倍の寄せ手なら三日のうちに落ちる。組は堀に落ちない
     七、矢倉 … いくつ届いても、いちどきに射るのは二つぶんまで（同じ所に置いた隊の損を、矢倉が一つのときと、みなあるときで比べる）
     八、添えた縄 … 手で書いた三城のほかは、縄張りが土地の元（公開の置き場の ba/s_<id>.json）に添えてある。その城も同じ決まりで立つ。
         土地の元が無ければ四角の縄張りに戻る。内の門は、城の中でつながっている外の門が破れて初めて寄せられる
     九、塀ぎわ … 塀のすぐ外に立つ隊の升目の中ほどが、塀の内に入っていても、道は隊から見える所から始まる。門の番に当たった隊が
         途中で動けなくなれば、二十秒ほどで次の隊に番を譲る（もとは番を持ったまま止まり、あとの隊がみな待ち続けた） */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'oresen-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export { 縄張りを引く, 縄張りの元 } from "../src/data/nawabari.js";\n'
+ 'export { 隔, 軸から } from "../src/battle/kuruwa.js";\n'
+ 'export { 城の野を組む } from "../src/battle/jitsu/shiroba.js";\n'
+ 'export { FIELD, fieldScale, terrainAt, passable, setFieldKind, setFieldSeed, 橋を落とす } from "../src/battle/field.js";\n'
+ 'export { buildCastleMap, layoutCastleField, setBattleMap, 寄せ手の陣, 付城を据える, axisOf, toUV, fromUV, gatePos, gateOpenU, gateReachable, 門の輪, routeToCastleGate, castleTerrainAt, 曲輪の隔, 本丸への道, buildNav, navPath, 流れの升, 見通せる } from "../src/battle/castleMap.js";\n'
+ 'export { makeCorps, placeSquads, corpsMen, 門へ向かわせる, issueOrder } from "../src/battle/corps.js";\n'
+ 'export { createBattle, stepBattle, 夜を明かす, 寄せ手の夜の思案, 兵糧攻めに移る, 城攻めの日数 } from "../src/battle/engine.js";\n'
+ 'export { 寄せる道のり } from "../src/battle/castleMap.js";\n'
+ 'export { 城方の隊を立てる } from "../src/battle/defense.js";\n'
+ 'export { initState } from "../src/core/state.js";\n');
const out = path.join(ROOT, 'build', 'oresen.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 1;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* 見本の城。s_ … 手で書いた縄張りの三城の土地。n_ … 縄張りを添えた土地（実際の縄張りを資料から起こした城と、土地に沿わせた城） */
const 手書き = Object.keys(A.縄張りの元).filter((id) => fs.existsSync(path.join(__dirname, 'ba', `s_${id}.json`)));
const 添え = fs.readdirSync(path.join(__dirname, 'ba')).filter((f) => /^n_.*\.json$/.test(f)).map((f) => f.slice(2, -5)), 見本 = [...手書き, ...添え];
const 元ら = Object.fromEntries(見本.map((id) => [id, JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', `${手書き.includes(id) ? 's' : 'n'}_${id}.json`), 'utf8'))]));
const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 64, valor: 62, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 60 });

const 盤を立てる = (id, 種の = 1, 守 = 1500) => {
  種 = 0x777 + 種の * 7919;
  const s = A.initState('oda'), castle = s.castles.find((x) => x.id === id), defGens = s.generals.filter((x) => x.at === id && x.faction === castle.faction && !x.captive);
  const 縮 = 守 / (castle.local + defGens.reduce((a, x) => a + (x.retinue || 0), 0));
  castle.local = Math.round(castle.local * 縮); castle.rost = null; for (const g of defGens) { g.retinue = Math.round((g.retinue || 0) * 縮); g.rost = null; }
  A.setFieldSeed('nagoya', id); A.setFieldKind('街道');
  const m = A.layoutCastleField(A.buildCastleMap(castle, A.縄張りを引く(id, 元ら[id])), { 広く: true, 城id: id, 実: (m2, r, 開) => A.城の野を組む(m2, 元ら[id], r, 開) });
  A.setBattleMap(m); A.橋を落とす(); A.付城を据える(m, 0);
  return { s, castle, defGens, m };
};
const 歩けない = new Set(['wall', 'gate', 'moat', 'karabori', 'masuwall', 'deep', 'fukami', 'tower']);

console.log('■ 一、形');
{
  let 交 = 0, はみ = 0, 門外 = 0, 短 = 0, 大手 = 0, 同名 = 0, 門数 = 0; const 短い = [], 天外 = [];
  for (const id of 見本) {
    const { m } = 盤を立てる(id), 鍵 = new Set(), 天 = m.天守所;
    if (!天 || A.隔(m.layers[m.layers.length - 1].形, 天.x, 天.y) > 2 - 天.半) 天外.push(id);
    for (const l of m.layers) {
      const E = l.形.辺; for (let i = 0; i < E.length; i++) for (let j = i + 2; j < E.length; j++) { if (i === 0 && j === E.length - 1) continue; const a = E[i], b = E[j], 横 = (p, x, y) => (x - p.ax) * p.uy - (y - p.ay) * p.ux; if (横(a, b.ax, b.ay) * 横(a, b.bx, b.by) < -1 && 横(b, a.ax, a.ay) * 横(b, a.bx, a.by) < -1) 交++; }
      const 外 = m.layers[l.i - 1]; if (外) for (const [x, y] of l.形.点) if (A.隔(外.形, x, y) > 0.6) はみ++;
      if (l.gates.filter((g) => g.大手).length !== 1) 大手++;
      for (const g of l.gates) { 門数++; if (鍵.has(g.key)) 同名++; 鍵.add(g.key); const p = A.軸から(g.軸, g.off, g.軸.half); if (Math.abs(A.隔(l.形, p.x, p.y)) > 1.5) 門外++;
        for (const e of [-1, 1]) { const q = A.軸から(g.軸, g.off + e * g.w * 0.9, g.軸.half); if (Math.abs(A.隔(l.形, q.x, q.y)) > 2) { 短++; 短い.push(`${id} ${g.key} ${A.隔(l.形, q.x, q.y).toFixed(1)}`); } } }
    }
    A.setBattleMap(null);
  }
  確('見本の城がそろっている', 見本.length >= 3, 見本.join('・'));
  確('輪郭は自ら交わらない', 交 === 0, `${交}`);
  確('奥の曲輪は、外の曲輪の内に収まる', はみ === 0, `はみ出た角 ${はみ}`);
  確('門は塀の線の上にあり、門の幅の倍ほどはまっすぐ', 門外 === 0 && 短 === 0, `門 ${門数}、外れ ${門外}、辺の足りない所 ${短}　${短い.join('　')}`);
  確('どの輪にも大手が一つあり、門の名は重ならない', 大手 === 0 && 同名 === 0, `${大手} ${同名}`);
  確('天守の所は、狭い本丸でも塀の内に決まる', !天外.length, 天外.join('・'));
}

console.log('■ 二、閉じている・三、道');
{
  const 漏 = [], 悪道 = [], 無道 = []; let 道数 = 0;
  for (const id of 見本) {
    const { m } = 盤を立てる(id), 刻 = 5, 半 = Math.ceil((Math.max(m.堀外.hw, m.堀外.hh) + 120) / 刻), W = 半 * 2 + 1;
    const 塗る = () => { const 通 = new Uint8Array(W * W), 見 = new Uint8Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = A.castleTerrainAt(m.cx + (i - 半) * 刻, m.cy + (j - 半) * 刻); 通[j * W + i] = k == null || !['wall', 'gate', 'moat', 'karabori', 'masuwall'].includes(k) ? 1 : 0; }
      const 列 = [0]; 見[0] = 1; for (let h = 0; h < 列.length; h++) { const i = 列[h] % W, j = (列[h] / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, q = J * W + I; if (I < 0 || J < 0 || I >= W || J >= W || 見[q] || !通[q]) continue; 見[q] = 1; 列.push(q); } }
      return m.layers.map((l) => { let n = 0, 全 = 0; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (A.曲輪の隔(m, l, m.cx + (i - 半) * 刻, m.cy + (j - 半) * 刻) < -8) { 全++; if (見[j * W + i]) n++; } return n / Math.max(1, 全); }); };
    const 閉 = 塗る(); if (閉.some((v) => v > 0)) 漏.push(`${id} ${閉.map((v) => v.toFixed(2)).join('/')}`);
    /* 寄せ手の陣から、門ごとの道 */
    const 踏む = (名, 道, x, y) => { 道数++; if (!道 || !道.length) { 無道.push(名); return; } let ax = x, ay = y; for (const p of 道) { const L = Math.hypot(p.x - ax, p.y - ay), n = Math.max(1, Math.ceil(L / 9)); for (let k = 0; k <= n; k++) { const X = ax + (p.x - ax) * k / n, Y = ay + (p.y - ay) * k / n, t = A.terrainAt(X, Y); if (歩けない.has(t)) { 悪道.push(`${名} ${t}(${Math.round(X - m.cx)},${Math.round(Y - m.cy)})`); return; } } ax = p.x; ay = p.y; } };
    const 陣 = A.寄せ手の陣(m, 0, 3); for (const g of m.layers[0].gates) 踏む(`${id} ${g.key}`, A.routeToCastleGate(m, g, 陣.x, 陣.y), 陣.x, 陣.y);
    /* 門をすべて破れば、本丸まで歩ける */
    for (const g of m.gates) { g.broken = true; g.hp = 0; } m.nav = null;
    const 開 = 塗る(); if (開.some((v) => v < 0.55)) 漏.push(`${id} 門を開けても入れない ${開.map((v) => v.toFixed(2)).join('/')}`);
    const 奥道 = A.本丸への道(m, 陣.x, 陣.y); if (!奥道 || !奥道.length) 無道.push(`${id} 本丸`);
    A.setBattleMap(null);
  }
  確('門を閉じたままでは入れず、門を開ければ本丸まで歩ける', 漏.length === 0, 漏.join('　'));
  確('寄せ手の陣から外の輪のどの門へも道があり、塀や堀を踏まない', 悪道.length === 0 && 無道.length === 0, `道 ${道数}　${悪道.concat(無道).slice(0, 4).join('　')}`);
}

console.log('■ 四、枝');
{
  const 門 = (層, 枝, 破 = false) => ({ layer: 層, 枝, broken: 破 }), 東 = 門(0, '東', true), 西 = 門(0, '西'), 内東 = 門(1, '東'), 内西 = 門(1, '西'), 内 = 門(1, null), m = { layers: [{ gates: [東, 西] }, { gates: [内東, 内西, 内] }] };
  確('同じ枝の外の門が破れていれば寄せられ、別の枝だけなら寄せられない', A.gateReachable(m, 内東) && !A.gateReachable(m, 内西) && A.gateReachable(m, 内) && A.gateReachable(m, 西));
}

console.log('■ 八、添えた縄');
{
  確('見本に、縄張りを添えた城がある', 添え.length >= 3, 添え.join('・'));
  確('手で書いた城は、添えた縄より手書きが先', 手書き.every((id) => A.縄張りを引く(id, { 縄: { 層: [], 点: [] } }) !== null && A.縄張りを引く(id, { 縄: { 層: [], 点: [] } }).層.length > 0));
  確('土地の元が無ければ、四角の縄張りに戻る', 添え.every((id) => A.縄張りを引く(id) === null && A.縄張りを引く(id, {}) === null));
  const 早い = [], 開かない = []; let 数 = 0;
  for (const id of 添え) {
    const { m } = 盤を立てる(id);
    for (const g of m.gates.filter((q) => !q.出城 && q.layer > 0 && q.通)) {
      数++; const 外 = m.layers[g.layer - 1].gates, 前 = 外.map((x) => x.broken);
      外.forEach((x) => { x.broken = !g.通.includes(x.番); }); if (外.some((x) => x.broken) && A.gateReachable(m, g)) 早い.push(`${id} ${g.key}`);
      外.forEach((x) => { x.broken = false; }); const 口 = 外.find((x) => g.通.includes(x.番)); if (口) 口.broken = true; if (!口 || !A.gateReachable(m, g)) 開かない.push(`${id} ${g.key}`);
      外.forEach((x, i) => { x.broken = 前[i]; });
    }
    A.setBattleMap(null);
  }
  確('内の門は、つながっている外の門が破れて初めて寄せられる', 数 > 0 && !早い.length && !開かない.length, `内の門 ${数}　${早い.concat(開かない).join('　')}`);
}

console.log('■ 五、段');
{
  const 逆 = [], 凸凹 = [], 急 = [];
  for (const id of 見本) {
    const { m } = 盤を立てる(id), 実 = m.実の地.場.実, 丈 = (x, y) => 実.内[Math.round((m.cy + y) / 実.s) * 実.gw + Math.round((m.cx + x) / 実.s)], 平均 = [];
    m.layers.forEach((l, i) => { const 次 = m.layers[i + 1], z = []; const [x0, y0, x1, y1] = l.形.枠; for (let y = y0; y < y1; y += 14) for (let x = x0; x < x1; x += 14) if (A.隔(l.形, x, y) < -26 && (!次 || A.隔(次.形, x, y) > 60)) z.push(丈(x, y)); z.sort((a, b) => a - b); 平均.push(z[z.length >> 1]); if (!次 && z[Math.floor(z.length * 0.95)] - z[Math.floor(z.length * 0.05)] > 6) 凸凹.push(`${id} ${l.name} ${(z[Math.floor(z.length * 0.95)] - z[Math.floor(z.length * 0.05)]).toFixed(1)}`); });
    for (let i = 1; i < 平均.length; i++) if (!(平均[i] > 平均[i - 1] + 2)) 逆.push(`${id} ${平均.map((v) => v.toFixed(0)).join('→')}`);
    for (const g of m.layers[0].gates) { const v0 = g.軸.half + m.t * 2 + g.masu + (m.layers[0].堀 ? m.layers[0].堀.内 + m.layers[0].堀.幅 : 0) + 6, u = A.gateOpenU(g), p = A.軸から(g.軸, u, v0), q = A.軸から(g.軸, u, v0 + 80); const s = Math.abs(丈(p.x, p.y) - 丈(q.x, q.y)) / 80; if (s > 0.62) 急.push(`${id} ${g.key} ${s.toFixed(2)}`); }
    A.setBattleMap(null);
  }
  確('奥の曲輪ほど高い', 逆.length === 0, 逆.join('　'));
  確('本丸は平ら', 凸凹.length === 0, 凸凹.join('　'));
  確('門の前は登って来られる緩さ', 急.length === 0, 急.join('　'));
}

console.log('■ 九、塀ぎわ');
{
  let 所数 = 0, 升違い = 0, 道数 = 0; const 塀へ = [];
  for (const id of 見本) {
    const { m } = 盤を立てる(id); for (const g of m.gates) { g.broken = true; g.hp = 0; } m.nav = null;      // 門を開けておく（閉じたままだと、塀の内からは道が無い）
    const nv = A.buildNav(m), { CS, w, h, ok, 際 } = nv, 陣 = A.寄せ手の陣(m, 0, 3);
    for (let k = 0; k < w * h; k++) {
      if (!ok[k] || 際[k] !== 1) continue;
      const i = k % w, j = (k / w) | 0, cx = nv.x0 + i * CS + CS / 2, cy = nv.y0 + j * CS + CS / 2;
      for (const [a, c] of [[-8, -8], [8, -8], [-8, 8], [8, 8], [0, -9], [0, 9], [-9, 0], [9, 0]]) {
        const x = cx + a, y = cy + c;
        if (!A.passable(x, y) || A.見通せる(x, y, cx, cy) || Math.hypot(x - m.cx, y - m.cy) > m.域.r) continue;      // 升目の中ほどが塀の向こうにある所だけ
        所数++;
        const q = A.流れの升(nv, x, y), 見える = [-1, 0, 1].some((dj) => [-1, 0, 1].some((di) => (di || dj) && ok[(j + dj) * w + i + di] && A.見通せる(x, y, cx + di * CS, cy + dj * CS)));
        if (見える && !A.見通せる(x, y, nv.x0 + (q % w) * CS + CS / 2, nv.y0 + ((q / w) | 0) * CS + CS / 2)) 升違い++;
        if (見える && 所数 % 3 === 0) { const 道 = A.navPath(m, x, y, 陣.x, 陣.y); if (道 && 道.length) { 道数++; if (!A.見通せる(x, y, 道[0].x, 道[0].y)) 塀へ.push(`${id} ${Math.round(x)},${Math.round(y)}`); } }
      }
    }
    A.setBattleMap(null);
  }
  確('升目の中ほどが塀の向こうにある所では、塀のこちらの升目を取る', 所数 >= 40 && 升違い === 0, `所 ${所数}、違い ${升違い}`);
  確('そこから引いた道は、塀へ向かって始まらない', 道数 >= 12 && 塀へ.length === 0, `道 ${道数}　${塀へ.slice(0, 5).join('　')}${塀へ.length > 5 ? ` ほか${塀へ.length - 5}` : ''}`);

  /* 門の番の譲り。三隊に同じ門を攻めさせ、番に当たった隊を、門前の席に就く前に動けなくする */
  const id = 添え.includes('odani') ? 'odani' : 添え[0], { s, castle, defGens, m } = 盤を立てる(id), g = m.layers[0].gates[0];
  const atk = Array.from({ length: 3 }, (_, i) => { const p = A.寄せ手の陣(m, i, 3), c = A.makeCorps('P', 将(i), 400, 600, 72, 70, p.x, p.y, p.f, '#2F5D8C'); c.formation = '方陣'; A.placeSquads(c, true); c.auto = false; return c; });
  const def = A.城方の隊を立てる(s, castle, m, { defGens, 割り付け: null, side: 'E', color: '#B0483C' }), b = A.createBattle(atk, def, 'P');
  b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.sortie = false; b.日数 = 3; b.日 = 1; b.日の始め = 0; b.日の長さ = 2400; b.dusk = 3000; b.寄せの刻 = 600;
  for (const f of m.fac) f.hp = 0;                                    // 矢倉の矢で隊が崩れないように
  for (const c of atk) A.門へ向かわせる(b, c, g, A.issueOrder);
  let 止 = null, 止刻 = 0, 譲刻 = 0;
  for (let k = 0; k < 20 * 900 && !譲刻 && b.phase === 'fight'; k++) {
    A.stepBattle(b, 0.05);
    if (!止 && g.slot) { const c = atk.find((x) => x.id === g.slot); if (c && !c.門席) { 止 = { c, x: c.x, y: c.y, 組: c.squads.map((q) => [q.x, q.y]) }; 止刻 = b.t; } }
    if (止) { 止.c.x = 止.x; 止.c.y = 止.y; 止.c.squads.forEach((q, i) => { q.x = 止.組[i][0]; q.y = 止.組[i][1]; }); if (g.slot && g.slot !== 止.c.id) 譲刻 = b.t; }
  }
  確('番に当たった隊が動けなくなれば、二十秒ほどで次の隊に番を譲る', !!止 && 譲刻 > 0 && 譲刻 - 止刻 >= 19 && 譲刻 - 止刻 < 45, `${castle.name}　止まってから ${譲刻 ? (譲刻 - 止刻).toFixed(0) : '―'}秒`);
  const 前 = g.hp; for (let k = 0; k < 20 * 120 && !g.broken && b.phase === 'fight'; k++) { A.stepBattle(b, 0.05); 止.c.x = 止.x; 止.c.y = 止.y; 止.c.squads.forEach((q, i) => { q.x = 止.組[i][0]; q.y = 止.組[i][1]; }); }
  確('譲られた隊が門へ取り付き、門が傷む', g.broken || g.hp < 前 * 0.95, `門 ${前.toFixed(0)}→${g.hp.toFixed(0)}`);
  A.setBattleMap(null);
}

console.log('■ 六、城攻め・七、矢倉');
for (const id of 見本) {
  const { s, castle, defGens, m } = 盤を立てる(id), 数 = 7, 一隊 = 600;
  const atk = Array.from({ length: 数 }, (_, i) => { const p = A.寄せ手の陣(m, i, 数), c = A.makeCorps('P', 将(i), 400, 一隊, 72, 70, p.x, p.y, p.f, '#2F5D8C'); c.formation = '方陣'; A.placeSquads(c, true); c.auto = true; return c; });
  const def = A.城方の隊を立てる(s, castle, m, { defGens, 割り付け: null, side: 'E', color: '#B0483C' }), b = A.createBattle(atk, def, 'P');
  b.mode = 'castle'; b.map = m; b.委ねた = true; b.phase = 'fight'; b.sortie = false;
  /* 画面の城攻めと同じく、日が暮れれば夜を越し、三日まで攻める（ui/MapScreen.jsx startAssault・tests/semeguchi.cjs）。険しい山の城は、
     四.七倍でも一日では落ちないことがある（矢倉と狭間の射を、実際の縄張りの城では強めたため） */
  b.日の長さ = Math.round(1080 * Math.max(1, Math.min(3.2, Math.pow((m.旧 ? m.旧.w : A.FIELD.w) / 1600, 0.62))));
  b.dusk = b.日の長さ + Math.round(A.寄せる道のり(m, atk, A.FIELD.h - m.cy) / (34 * A.fieldScale()) * 2.2); b.寄せの刻 = b.dusk - b.日の長さ;
  b.日数 = A.城攻めの日数; b.日 = 1; b.日の始め = 0;
  const 初 = atk.reduce((a, c) => a + A.corpsMen(c), 0), 破 = [], 済 = new Set(); let 堀 = 0, 見 = 0, 順違い = 0, 刻 = 0, 多 = 0;
  const 城外 = def.filter((c) => !['kuruwa', 'honmaru', 'surface', 'plain', 'tower', 'road'].includes(A.terrainAt(c.x, c.y))).length;
  while (b.phase !== 'over' && !b.result) {
    if (b.phase === 'night') { if (A.寄せ手の夜の思案(b) === '退く') { A.兵糧攻めに移る(b); break; } A.夜を明かす(b); continue; }
    A.stepBattle(b, 0.05);
    for (const g of m.gates) if (g.broken && !済.has(g)) { 済.add(g); 破.push(`${g.key}${b.t.toFixed(0)}`); if (g.layer > 0 && !m.layers[g.layer - 1].gates.some((x) => x.broken)) 順違い++; }
    if (++刻 % 20 === 0) { for (const c of atk) if (!c.routed && !c.dead && !c.destroyed && !c.withdraw) for (const q of c.squads) if (q.men > 0) { 見++; const t = A.terrainAt(q.x, q.y); if (t === 'moat' || t === 'wall') 堀++; }
      /* いちどきに射ている矢倉の、効き目の合わせ */
      const 射 = m.fac.filter((f) => f.kind === '矢倉' && f.hp > 0 && !f.出城 && b.t - (f.射時 == null ? -9 : f.射時) < 2.7).length; if (射 > 2) 多++; }
  }
  const 落 = b.result === 'P' || !!b.captured, 損 = 1 - atk.reduce((a, c) => a + (c.routed || c.dead ? 0 : A.corpsMen(c)), 0) / 初;
  確(`${castle.name}：城方の隊は城の中に立つ`, 城外 === 0, `${def.length}隊、外 ${城外}`);
  確(`${castle.name}：外の輪の門から順に破れ、四.七倍で三日のうちに落ちる`, 落 && 順違い === 0, `${b.日}日目 ${b.t.toFixed(0)}秒、寄せ手の損 ${(損 * 100).toFixed(0)}％　${破.join(' ')}`);
  確(`${castle.name}：組は堀に落ちない`, 堀 / Math.max(1, 見) < 0.004, `${堀}／${見}`);
  確(`${castle.name}：寄せ手の損は七割に満たない`, 損 < 0.7, `三つ以上の矢倉がいちどきに射た刻 ${多}`);
  /* 同じ所に置いた隊が二十秒に受ける損。矢倉の無いとき・一つのとき・みなあるときの三通り（狭間の射は矢倉の無いときの損で除く） */
  const 量る = (残す) => {
    const { m } = 盤を立てる(id), 矢倉 = m.fac.filter((f) => f.kind === '矢倉' && !f.出城 && f.hp > 0), 届く = 150 * A.fieldScale(), 数える = (x, y) => 矢倉.filter((f) => Math.hypot(f.x - x, f.y - y) < 届く).length;
    /* 隊を置く所。外の輪の塀の三十歩から百二十歩外で、矢倉のいちばん多く届く所 */
    let 所 = null; for (const 外 of [30, 60, 90, 120]) for (const e of m.layers[0].形.辺) for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) { const px = e.ax + (e.bx - e.ax) * t, py = e.ay + (e.by - e.ay) * t; for (const 向 of [1, -1]) { const x0 = px - e.uy * 外 * 向, y0 = py + e.ux * 外 * 向; if (A.隔(m.layers[0].形, x0, y0) < 外 * 0.9) continue; const n = 数える(m.cx + x0, m.cy + y0); if (!所 || n > 所.n) 所 = { n, x: m.cx + x0, y: m.cy + y0 }; } }
    const { x, y } = 所, 近 = 矢倉.sort((a, c) => Math.hypot(a.x - x, a.y - y) - Math.hypot(c.x - x, c.y - y));
    近.forEach((f, i) => { if (i >= 残す) f.hp = 0; }); const 立つ = 近.slice(0, 残す);      // 立つ … 射る矢倉。測るあいだは寄せ手に崩させない
    const c = A.makeCorps('P', 将(0), 400, 3000, 72, 70, x, y, -Math.PI / 2, '#2F5D8C'); A.placeSquads(c, true); c.order = '待機';
    const d = A.makeCorps('E', 将(1), 400, 300, 72, 70, m.cx, m.cy, Math.PI / 2, '#B0483C'); A.placeSquads(d, true); d.order = '待機';
    const b = A.createBattle([c], [d], 'P'); b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.sortie = false; b.aiClock = 1e9; let 前 = 0; const 射た = new Set();
    for (let t = 0; t < 26; t += 0.05) { b.aiClock = 1e9; c.tx = c.x = x; c.ty = c.y = y; c.morale = 90; for (const f of 立つ) f.hp = 1e6; A.stepBattle(b, 0.05); if (t < 6) 前 = b.射損 || 0; else for (const f of 近) if (f.hp > 0 && b.t - (f.射時 == null ? -9 : f.射時) < 2.7) 射た.add(f); }
    A.setBattleMap(null); return { 損: (b.射損 || 0) - 前, 数: 射た.size };
  };
  const 無 = 量る(0), 一 = 量る(1), 皆 = 量る(99), 倍 = (皆.損 - 無.損) / Math.max(1e-6, 一.損 - 無.損);
  確(`${castle.name}：矢倉がいくつ届いても、効き目は二つぶんまで`, 一.損 > 無.損 && 倍 <= 2.25, `射る矢倉 ${皆.数}、一つのときの ${倍.toFixed(2)} 倍`);
  A.setBattleMap(null);
}
console.log(`エラー: ${咎.length ? 咎.join('／') : 'なし'}`);
process.exit(咎.length ? 1 : 0);
