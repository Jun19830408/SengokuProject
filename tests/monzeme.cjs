/* 門攻めの並びと、門ごしの矢（battle/monzeme.js）。

   遊ぶ人の申し出は「せっかく破城槌で門を叩く様子が見えていたのですが、途中からさっと後方に逃げて弓等だけで攻撃をするように
   なりました。あと、弓で門を攻撃しているような感じですね。…見え方としては、破城槌や槍隊が門前で門を壊す様子があり、後方から
   弓隊が門を守っている敵兵に矢を撃ちかけるという隊列と行動になるべきです。弓兵による攻撃は敵兵自体の損傷となるも、門を隔てて
   いるので限定的にしてほしいです。」であった。次を検める。

     一、席 … どの見本の城のどの門でも、槍の席は門の前と橋の上（あふれた組は岸）、弓・鉄砲の席は槍より後ろの、堀の外の岸にある。
         席は堀・深い水・塀に掛からず、組は重ならない
     二、並び … 城攻めを回すと、門を打っているあいだ、槍の組が門の前に、弓・鉄砲の組がその後ろにいる。弓が槍より門に近づかない
     三、槌の隊は、着けば門が破れるまで（打ち手が尽きるか、矢玉に気を落とすか、崩れるまで）門前を離れない。気を落として下がった槌の隊は、
         気が満ちるまで戻らない（数秒ごとに出入りしない）。槌の無い隊は、気が保てば五十秒ほど打ってから入れ替わる（battle/oshihiki.js）
     四、門は、門の前に槍の組が着くまで傷まない。矢玉では傷まない
     五、弓は門を守る城兵を門ごしに射る。鉄砲は射ない。当たりは、野で同じ隔たりを射るときの三割に満たない
     六、槌の隊が近くまで来れば、槌の無い隊は場所を譲る
     七、組は堀に落ちず、塀を越えて跳ばない
     八、別の下知を受ければ、その場で席を離れて下知に従う。背中越しに率いている手勢は、席に縛られない
     九、門の前に着いた槍の組は、噛み合う敵がいなくても槍を門へ繰り出す（絵） */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'monzeme-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export * from "../src/battle/monzeme.js";\n'
+ 'export { 城の野を組む } from "../src/battle/jitsu/shiroba.js";\n'
+ 'export { FIELD, TERRAIN, ARM_STATS, fieldScale, terrainAt, passable, setFieldKind, setFieldSeed, 橋を落とす } from "../src/battle/field.js";\n'
+ 'export { buildCastleMap, layoutCastleField, setBattleMap, 寄せ手の陣, 付城を据える, axisOf, toUV, fromUV, gatePos, gateOpenU, 門の輪, routeToCastleGate, 見通せる } from "../src/battle/castleMap.js";\n'
+ 'export { makeCorps, placeSquads, corpsMen, issueOrder } from "../src/battle/corps.js";\n'
+ 'export { createBattle, stepBattle } from "../src/battle/engine.js";\n'
+ 'export { 城方の隊を立てる } from "../src/battle/defense.js";\n'
+ 'export { 組の見た目, 組頭の番, 遠近の兵 } from "../src/battle/shinga.js";\n'
+ 'export { 動時 } from "../src/battle/rittai_fuda.js";\n'
+ 'export { initState } from "../src/core/state.js";\n');
const out = path.join(ROOT, 'build', 'monzeme.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 1;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 見本 = ['kiyosu', 'odani', 'nagashima', 'oka', 'wakasa'];
const 元ら = Object.fromEntries(見本.map((id) => [id, JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', `s_${id}.json`), 'utf8'))]));
const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 64, valor: 62, wit: 58, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
const 平 = (L) => (L.length ? L.reduce((a, x) => a + x, 0) / L.length : 0);

/* 盤と、寄せ手・城方を立てる。道具ら … 隊ごとの道具（''なら無し） */
const 立てる = (id, { 道具ら = [], 守 = 1500, 寄 = 7000, 数 = 7, 種の = 1 } = {}) => {
  種 = 0x777 + 種の * 7919;
  const s = A.initState('oda'), castle = s.castles.find((x) => x.id === id), defGens = s.generals.filter((x) => x.at === id && x.faction === castle.faction && !x.captive);
  const 縮 = 守 / (castle.local + defGens.reduce((a, x) => a + (x.retinue || 0), 0));
  castle.local = Math.round(castle.local * 縮); castle.rost = null; for (const g of defGens) { g.retinue = Math.round((g.retinue || 0) * 縮); g.rost = null; }
  A.setFieldSeed('nagoya', id); A.setFieldKind('街道');
  const m = A.layoutCastleField(A.buildCastleMap(castle), { 広く: true, 城id: id, 実: (m2, r, 開) => A.城の野を組む(m2, 元ら[id], r, 開) });
  A.setBattleMap(m); A.橋を落とす(); A.付城を据える(m, 0);
  const 一隊 = Math.max(100, Math.floor(寄 / 数) - 400);
  const atk = Array.from({ length: 数 }, (_, i) => { const p = A.寄せ手の陣(m, i, 数), c = A.makeCorps('P', 将(i), 400, 一隊, 72, 70, p.x, p.y, p.f, '#2F5D8C'); c.formation = '方陣'; A.placeSquads(c, true); c.auto = true; if (道具ら[i]) c.kit = 道具ら[i]; return c; });
  const def = A.城方の隊を立てる(s, castle, m, { defGens, 割り付け: null, side: 'E', color: '#B0483C' }), b = A.createBattle(atk, def, 'P');
  b.mode = 'castle'; b.map = m; b.委ねた = true; b.phase = 'fight'; b.sortie = false; b.日の長さ = b.dusk = 99999; b.寄せの刻 = 0; b.日数 = 1; b.日 = 1; b.日の始め = 0;
  return { b, m, atk, def, castle };
};
const 輪 = (m, g) => A.門の輪(m, g), 隔 = (m, g, x, y) => { const a = A.axisOf(輪(m, g), g), p = A.toUV(a, x - m.cx, y - m.cy); return { u: p.u, v: p.v - a.half - m.t }; };   // 門の外の面から測った隔たり

console.log('■ 一、席（五つの城のすべての門）');
{
  let 門数 = 0, 席数 = 0, 悪地 = 0, 弓前 = 0, 重 = 0, 無席 = 0, 弓内 = 0; const 悪 = [];
  for (const id of 見本) {
    const { b, m, atk } = 立てる(id, { 寄: 7700 });
    for (const g of m.gates) {
      const l = 輪(m, g), c = atk[0], a = A.axisOf(l, g), 堀 = g.layer === 0 && m.moat ? m.moat.band : 0;
      const p = A.fromUV(m, a, A.gateOpenU(g), a.half + m.t + g.masu + m.t + 堀 + 30); c.x = p.x; c.y = p.y; c.門席 = null; for (const q of c.squads) q.門席 = null;
      if (!A.席に就く頃か(m, l, g, c)) 無席++;
      A.門攻めに就く(b, m, l, g, c); 門数++;
      const Q = c.squads.filter((q) => q.men > 0), 打 = Q.filter((q) => q.type === 'yari'), 射 = Q.filter((q) => A.ARM_STATS[q.type].range > 0);
      if (Q.some((q) => !q.門席)) { 無席++; continue; }
      for (const q of Q) { 席数++; const 地 = A.terrainAt(q.門席.x, q.門席.y); if (!A.passable(q.門席.x, q.門席.y) || ['moat', 'karabori', 'deep', 'fukami', 'wall', 'gate', 'tower'].includes(地)) { 悪地++; 悪.push(`${id}/${g.key}/${q.type}/${地}`); } }
      const V = (q) => 隔(m, g, q.門席.x, q.門席.y).v, 槍奥 = Math.max(...打.map(V)), 弓手前 = Math.min(...射.map(V));
      if (弓手前 < 槍奥 - 1) { 弓前++; 悪.push(`${id}/${g.key} 槍${槍奥.toFixed(0)} 弓${弓手前.toFixed(0)}`); }
      if (弓手前 < g.masu + m.t + 堀 + 6) 弓内++;
      for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) if (Q[i].門席.番 >= 0 && Q[j].門席.番 >= 0 && Math.hypot(Q[i].門席.x - Q[j].門席.x, Q[i].門席.y - Q[j].門席.y) < 9.5) 重++;
    }
    A.setBattleMap(null);
  }
  確('どの門でも、隊のどの組にも席がある', 無席 === 0 && 門数 >= 20, `門 ${門数}、席 ${席数}、席の無い門 ${無席}`);
  確('席は堀・深い水・塀に掛からない', 悪地 === 0, `${悪地}${悪.slice(0, 4).join(' ')}`);
  確('弓・鉄砲の席は、槍の席より後ろにある', 弓前 === 0, `前に出た門 ${弓前}`);
  確('弓・鉄砲の席は、堀（内の門なら枡形）の外にある', 弓内 === 0, `内に入った門 ${弓内}`);
  確('組の席は重ならない', 重 === 0, `重なり ${重}`);
}

/* 城攻めを回して、門ごとの出来事を書き留める */
const 回す = (id, 道具ら, 終い, 見る) => {
  const { b, m, atk, def } = 立てる(id, { 道具ら }), 記 = { 刻: 0, 並: 0, 逆: 0, 弓中: 0, 空傷: 0, 堀: 0, 見: 0, 跳: [], 番: new Map(), 替: [], 替え文: 0, 進め文: 0, 破: new Map(), 槌退: [], 射鉄砲: 0 };
  const 前所 = new Map(), 前堅 = new Map(); let 前 = -1, 読 = 0;
  while (b.phase === 'fight' && !b.result && b.t < 終い) {
    A.stepBattle(b, 0.05);
    for (const g of m.gates) {
      /* 門前の番の移り変わり */
      const 今 = g.broken ? null : g.slot, 覚 = 記.番.get(g);
      if ((覚 ? 覚.id : null) !== 今) {
        const 次 = 今 && atk.find((x) => x.id === 今);
        if (覚) { const c = atk.find((x) => x.id === 覚.id); 記.替.push({ 気落: b.log.slice(-6).some((x) => b.t - x.t < 0.3 && x.text.startsWith(c.gen.name + '隊が矢玉に気を落とし')), 士気: c.morale, 門: g.key, 具: c.kit || '', 秒: b.t - 覚.t, 打秒: 覚.打, 初疲: 覚.初疲, 譲: !!次 && 次.kit === '破城槌', 破: g.broken, 崩: c.routed || c.withdraw || c.dead || c.destroyed, 打ち手: A.打ち手の数(c), 目: c.gate === g }); }
        記.番.set(g, 今 ? { id: 今, t: b.t, 打: 0, 初疲: 次.gateFat || 0 } : null);
      }
      if (g.broken && !記.破.has(g)) 記.破.set(g, b.t);
      const c = 今 && atk.find((x) => x.id === 今); if (!c) { 前堅.set(g, g.hp); continue; }
      const 打 = A.門を打つ手(m, 輪(m, g), g, c), 減 = (前堅.has(g) ? 前堅.get(g) : g.hp) - g.hp, v = 記.番.get(g); 前堅.set(g, g.hp);
      if (減 > 1e-6) { if (v) v.打 += 0.05; if (打.前 <= 0 && v && v.前無 && !((c.門待ち || 0) > 24.5)) 記.空傷++; }
      if (v) v.前無 = 打.前 <= 0;                       // 一刻み前にも、門の前に誰もいなかったか
    }
    for (const c of atk) if (c.門席 && !c.routed && !c.withdraw) for (const q of c.squads) { if (!(q.men > 0)) { 前所.delete(q); continue; } const p = 前所.get(q); if (p && Math.hypot(q.x - p[0], q.y - p[1]) > 14) 記.跳.push(`${b.t.toFixed(1)} ${c.gen.name} ${Math.round(Math.hypot(q.x - p[0], q.y - p[1]))}`); 前所.set(q, [q.x, q.y]); } else for (const q of c.squads) 前所.delete(q);
    if (b.t - 前 >= 0.5) {
      前 = b.t;
      for (const g of m.gates) {
        const c = !g.broken && g.slot && atk.find((x) => x.id === g.slot); if (!c || !c.門席) continue;
        const 打 = A.門を打つ手(m, 輪(m, g), g, c); if (!(打.前 > 0)) continue;
        const Q = c.squads.filter((q) => q.men > 0), 近 = Q.filter((q) => q.type === 'yari' && q.門席 && q.門席.内).map((q) => 隔(m, g, q.x, q.y).v), 弓 = Q.filter((q) => A.ARM_STATS[q.type].range > 0).map((q) => 隔(m, g, q.x, q.y));
        if (!近.length || !弓.length) continue;
        記.刻++; if (平(近) < 平(弓.map((p) => p.v)) - 20) 記.並++; if (Math.min(...弓.map((p) => p.v)) < Math.min(...近)) 記.逆++;
        if (弓.some((p) => p.v < g.masu && p.v > 0 && Math.abs(p.u - g.off) < g.w / 2)) 記.弓中++;
      }
      for (const c of atk) if (!c.dead && !c.destroyed && !c.routed) for (const q of c.squads) if (q.men > 0) { 記.見++; if (['moat', 'karabori', 'deep'].includes(A.terrainAt(q.x, q.y))) 記.堀++; }
      if (見る) 見る(b, m, atk, def);
    }
    while (読 < b.log.length) { const t = b.log[読++].text; if (/入れ替わった/.test(t)) 記.替え文++; if (/破城槌を.*前へ進めた/.test(t)) 記.進め文++; }
  }
  for (const c of [...atk]) for (const q of c.squads) q.門席 = q.門席 || null;
  return { b, m, atk, def, 記 };
};

console.log('■ 二〜五・七、城攻めを回す');
const 総 = { 気落: [], 槌退: [], 素替: [], 逆: 0, 並: 0, 刻: 0, 弓中: 0, 空傷: 0, 堀: 0, 見: 0, 跳: [], 破: 0, 門ごし: 0, 押し: 0, 進め: 0, 兵: 0 };
const 戦ら = [['kiyosu', ['破城槌', '', '竹束', '', '井楼'], 260], ['odani', ['', '破城槌', '', '竹束'], 260], ['nagashima', [], 260], ['oka', ['', '', '破城槌', '破城槌'], 260]];
for (const [id, 道具ら, 終い] of 戦ら) {
  const { b, m, def, 記 } = 回す(id, 道具ら, 終い);
  for (const r of 記.替) {
    if (r.破 || r.崩 || !r.目) continue;
    if (r.気落) { 総.気落.push(r); continue; }          // 矢玉に気を落として下がった番（battle/oshihiki.js）は別に数える
    if (r.具 === '破城槌') { if (r.打ち手 >= 100 && r.打秒 > 0) 総.槌退.push(`${id}/${r.門} ${r.打秒.toFixed(0)}秒`); }
    else if (r.打秒 > 0 && !r.譲 && r.初疲 < 5) 総.素替.push(r.打秒);
  }
  for (const k of ['逆', '並', '刻', '弓中', '空傷', '堀', '見']) 総[k] += 記[k];
  総.跳.push(...記.跳.map((x) => `${id} ${x}`)); 総.破 += 記.破.size; 総.門ごし += b.門ごし損 || 0; 総.押し += b.門押し損 || 0; 総.進め += 記.進め文; 総.兵 += 1500;
  console.log(`    ${id}　破れた門 ${[...記.破].map(([g, t]) => `${g.key} ${t.toFixed(0)}秒`).join('、') || 'なし'}　入れ替わり ${記.替え文}`);
  A.setBattleMap(null);
}
確('門を打つあいだ、槍の組は弓・鉄砲より門に近い（平均で二十歩より前）', 総.刻 > 300 && 総.並 / 総.刻 > 0.97, `${総.並}／${総.刻}`);
確('弓・鉄砲の組が、いちばん前の槍の組より門に近づくことはない', 総.逆 === 0, `${総.逆}`);
確('弓・鉄砲の組は、枡形の中へ入らない', 総.弓中 / Math.max(1, 総.刻) < 0.01, `${総.弓中}／${総.刻}`);
確('槌の隊は、門を打ち始めたら、破れるか力尽きるまで門前を離れない', 総.槌退.length === 0, 総.槌退.join('、'));
確('矢玉に気を落として下がる隊は、気を落とすまでは門前に留まる（数秒ごとに出入りしない）', 総.気落.length === 0 || 総.気落.filter((r) => r.秒 < 6).length <= 総.気落.length * 0.1, `気を落として下がった番 ${総.気落.length}、六秒に満たない番 ${総.気落.filter((r) => r.秒 < 6).length}`);
確('槌の無い隊は、気が保てば五十秒ほど打ってから入れ替わる（もとは十四秒ほど）', 総.素替.length === 0 || (Math.min(...総.素替) > 35 && 平(総.素替) < 75), `${総.素替.length}度、平均 ${平(総.素替).toFixed(0)}秒、短くて ${Math.min(...総.素替).toFixed(0)}秒`);
確('門の前に槍の組が着くまで、門は傷まない', 総.空傷 === 0, `${総.空傷}`);
確('どの城でも、外の門が破れる', 総.破 >= 戦ら.length * 2, `${総.破}`);
確('組は堀に落ちない', 総.堀 / 総.見 < 0.001, `${総.堀}／${総.見}`);
確('門に取り付いた隊の組は、跳ばない（一刻みに十四歩まで）', 総.跳.length === 0, `${総.跳.length}　${総.跳.slice(0, 5).join('、')}`);
確('弓は門ごしに城兵を射るが、門の押し合いで失う兵より少ない', 総.門ごし > 0 && 総.門ごし < 総.押し, `門ごしの矢 ${総.門ごし.toFixed(0)}人、押し合い ${総.押し.toFixed(0)}人（城兵 ${総.兵}人）`);
console.log(`    槌の隊へ場所を譲った 四つの城で ${総.進め}度（決まりは下の「六」で直に検める）`);

console.log('■ 五、門ごしの矢の当たり');
{
  /* 同じ弓の組が、同じ数の城兵を、門ごしに射るときと、野で同じ隔たりから射るとき */
  const { b, m, atk, def } = 立てる('kiyosu', {}), g = m.layers[0].gates[0], l = 輪(m, g), a = A.axisOf(l, g), c = atk[0];
  const p = A.fromUV(m, a, A.gateOpenU(g), a.half + m.t + g.masu + m.t + m.moat.band + 30); c.x = p.x; c.y = p.y; c.gate = g; A.門攻めに就く(b, m, l, g, c);
  const 弓 = c.squads.filter((q) => q.type === 'yumi'), 砲 = c.squads.filter((q) => q.type === 'teppo'); for (const q of [...弓, ...砲]) { q.x = q.門席.x; q.y = q.門席.y; }
  const 守隊 = def.find((x) => x.squads.length >= 4), 内 = A.fromUV(m, a, g.off, a.half - 40); 守隊.squads.forEach((q, i) => { const r = A.fromUV(m, a, g.off + (i % 5 - 2) * 24, a.half - 30 - Math.floor(i / 5) * 12); q.x = r.x; q.y = r.y; }); 守隊.x = 内.x; 守隊.y = 内.y;
  const 守 = A.門を守る組(m, l, g, def), 的 = 弓.map((q) => A.門ごしの的(b, q, 守));
  確('門のすぐ内の城兵が的になる', 守.length >= 4 && 的.every((t) => t && t.f.side === 'E'), `守る組 ${守.length}、弓の組 ${弓.length}`);
  確('当たりは野の三割に満たず、間も長い', A.門の陰 > 0 && A.門の陰 / A.門ごしの間 < 0.3, `当たり ${A.門の陰}、間 ${A.門ごしの間}倍`);
  確('どの弓の組からも届く', 弓.every((q, i) => 的[i] && Math.hypot(的[i].e.x - q.x, 的[i].e.y - q.y) < A.ARM_STATS.yumi.range * A.門ごしの届き), `${弓.map((q, i) => (的[i] ? Math.round(Math.hypot(的[i].e.x - q.x, 的[i].e.y - q.y)) : '—')).join('・')}歩`);
  A.setBattleMap(null);
}

console.log('■ 六、槌の隊へ場所を譲る');
{
  /* 四つの城の戦に任せると、槌の隊がいつも先に着いて、一度も起きないことがある。槌の無い隊が門を打っているところで、近くで順を待つ隊に槌を持たせて見る */
  const { b, m, atk } = 立てる('kiyosu', {}); let 隊 = null, 門 = null, 槌 = null;
  while (b.t < 200 && !槌) {
    A.stepBattle(b, 0.05);
    for (const g of m.gates) {
      const c = !g.broken && g.hp > g.max * 0.4 && g.slot && atk.find((x) => x.id === g.slot); if (!c || !c.門席 || !(A.門を打つ手(m, 輪(m, g), g, c).前 > 100)) continue;
      const gp = A.gatePos(m, 輪(m, g), g); 槌 = atk.find((x) => x !== c && x.gate === g && !x.routed && !x.squads.some((q) => q.engaged) && Math.hypot((x.mx == null ? x.x : x.mx) - gp.x, (x.my == null ? x.y : x.my) - gp.y) < 330); if (槌) { 隊 = c; 門 = g; break; }
    }
  }
  確('槌の無い隊が門を打ち、近くで別の隊が順を待つ', !!槌, 槌 ? `${b.t.toFixed(0)}秒　${門.key}` : '');
  if (槌) {
    槌.kit = '破城槌'; const 文 = b.log.length; for (let i = 0; i < 20; i++) A.stepBattle(b, 0.05);
    確('槌の隊が近くまで来れば、槌の無い隊は場所を譲る', 門.slot === 槌.id && !隊.門席 && b.log.slice(文).some((x) => /破城槌を.*前へ進めた/.test(x.text)));
    let 打 = 0; for (let i = 0; i < 1200 && !門.broken; i++) { A.stepBattle(b, 0.05); if (門.slot === 槌.id && 槌.門席 && A.門を打つ手(m, 輪(m, 門), 門, 槌).前 > 0) 打++; }
    確('譲られた槌の隊が、六十秒のうちに門を打ち始める', 打 > 0, 門.broken ? '門は破れた' : '');
    /* 譲った隊の芯は、塀の際に掛かっても、四秒のうちに列へ戻る（稲葉山城の二の丸二ノ門で、塀からの押し出しと引き戻しが打ち消し合い、日が暮れるまで止まっていた） */
    確('譲った隊は、門前から列へ戻り切る', !隊.芯寄せ);
    const a = A.axisOf(輪(m, 門), 門), 内 = A.fromUV(m, a, 門.off + 90, a.half - 70); 隊.門席 = null; 隊.gate = null; 隊.wp = null; 隊.芯寄せ = [内]; for (let i = 0; i < 90 && 隊.芯寄せ; i++) A.stepBattle(b, 0.05);
    確('戻る道が塀をまたいでも、塀の際で止まらない', !隊.芯寄せ && Math.hypot(隊.x - 内.x, 隊.y - 内.y) < 60, `着いた所まで ${Math.hypot(隊.x - 内.x, 隊.y - 内.y).toFixed(0)}歩`);
  }
  A.setBattleMap(null);
}

console.log('■ 八、下知');
{
  const { b, m, atk } = 立てる('kiyosu', {}); let 隊 = null, 門 = null;
  while (b.t < 120 && !隊) { A.stepBattle(b, 0.05); for (const g of m.gates) { const c = !g.broken && g.slot && atk.find((x) => x.id === g.slot); if (c && c.門席 && A.門を打つ手(m, 輪(m, g), g, c).前 > 100) { 隊 = c; 門 = g; } } }
  確('門を打つ隊が現れる', !!隊, 隊 ? `${b.t.toFixed(0)}秒` : '');
  if (隊) {
    const 外 = A.fromUV(m, A.axisOf(輪(m, 門), 門), 門.off, A.axisOf(輪(m, 門), 門).half + 420), p0 = [隊.x, 隊.y];
    隊.auto = false; A.issueOrder(b, 隊, { order: '移動', tx: 外.x, ty: 外.y }); 隊.gate = null; A.stepBattle(b, 0.05);
    確('別の下知を受ければ、すぐに席を離れる', !隊.門席 && 隊.squads.every((q) => !q.門席));
    for (let i = 0; i < 500; i++) A.stepBattle(b, 0.05);
    確('下知の所へ歩く', Math.hypot(隊.x - p0[0], 隊.y - p0[1]) > 60, `二十五秒で ${Math.round(Math.hypot(隊.x - p0[0], 隊.y - p0[1]))}歩`);
  }
  A.setBattleMap(null);
}
{
  /* 背中越しに率いているあいだ（率い刻比 が毎刻み書かれる。hitori/senaka.js）は、門の番を持っていても席に縛られない。手を離せば、また席に就く */
  const { b, m, atk } = 立てる('kiyosu', {}); let 隊 = null, 門 = null;
  while (b.t < 120 && !隊) { A.stepBattle(b, 0.05); for (const g of m.gates) { const c = !g.broken && g.slot && atk.find((x) => x.id === g.slot); if (c && c.門席 && A.門を打つ手(m, 輪(m, g), g, c).前 > 100) { 隊 = c; 門 = g; } } }
  確('門を打つ隊が現れる（率いる）', !!隊);
  if (隊) {
    let 縛 = 0; for (let i = 0; i < 40; i++) { 隊.率い刻比 = 0.2; 隊.率い盤t = b.t; A.stepBattle(b, 0.002); if (隊.門席 || 隊.squads.some((q) => q.門席)) 縛++; }
    確('背中越しに率いているあいだは、席に縛られない', 縛 === 0 && 隊.gate === 門, `${縛}／40`);
    隊.率い刻比 = null; 隊.従い = true; A.stepBattle(b, 0.05); const 従 = !!隊.門席; 隊.従い = false;
    確('主人公に付いて歩く手勢も、席に縛られない', !従);
    for (let i = 0; i < 10; i++) A.stepBattle(b, 0.05);
    確('率いるのをやめれば、また門の前の席に就く', 門.broken || 門.slot !== 隊.id || !!隊.門席, 門.broken ? '門は破れた' : '');
  }
  A.setBattleMap(null);
}

console.log('■ 九、門の前で槍を繰り出す絵');
{
  const { b, m, atk } = 立てる('kiyosu', { 道具ら: ['破城槌'] }); let 隊 = null, 門 = null;
  while (b.t < 120 && !隊) { A.stepBattle(b, 0.05); for (const g of m.gates) { const c = !g.broken && g.slot && atk.find((x) => x.id === g.slot); if (c && c.門席 && c.squads.filter(A.門に手が届くか).length >= 3) { 隊 = c; 門 = g; } } }
  確('門の扉に手の届く槍の組がいる', !!隊, 隊 ? `${b.t.toFixed(0)}秒、${隊.squads.filter(A.門に手が届くか).length}組` : '');
  if (隊) {
    const 出 = { f: new Float32Array(20000 * 8), k: new Int32Array(20000), 限: 20000, 数: 0, 間引く: null }, 範 = { x0: -9999, y0: -9999, x1: 99999, y1: 99999 };
    let 今 = 7000, 前見 = 0, 前下 = 0, 突 = 0, 後見 = 0, 後下 = 0, 弓打 = 0, 向誤 = 0, 向見 = 0;
    Object.assign(A.動時, { 刻: 0, 前: null, 比: 0.12, 倍: 0, 動dt: 0, 溜: 0 });
    for (let i = 0; i < 160 && !門.broken; i++) {
      今 += 0.05; A.stepBattle(b, 0.006); A.遠近の兵(b, 今, [m.cx, m.cy + 1200], 範, () => true, 出);
      if (i < 60) continue;                                    // 構えを下ろす間
      for (const q of 隊.squads) {
        if (!(q.men > 0) || q.engaged) continue;
        const s = A.組の見た目(q); if (!s || !s.立) continue;
        if (q.type !== 'yari') { if (s.門打) 弓打++; continue; }
        const 届 = A.門に手が届くか(q), 頭 = A.組頭の番(q, 隊, 50), 数 = Math.min(50, Math.round(q.men)) - (s.借り || 0);
        for (let n = 0; n < 数; n++) { if (!s.生[n] || n === 頭) continue; const 下 = s.立.構[n] > 0.5; if (届 && n < 20) { 前見++; if (下) 前下++; } else if (届) { 後見++; if (下) 後下++; } }
        if (届) { 向見++; if (Math.abs(Math.atan2(Math.sin(s.敵角 - q.門席.向), Math.cos(s.敵角 - q.門席.向))) > 0.01) 向誤++; }
      }
      for (let j = 0; j < 出.数; j++) { const 姿 = 出.k[j] & 255, 種2 = (出.k[j] >>> 16) & 15; if (種2 === 0 && 姿 >= 8 && 姿 < 18) 突++; }
    }
    確('扉に手の届く組の前の二列は、槍を下ろして門へ向けている', 前見 > 500 && 前下 / 前見 > 0.8 && 向見 > 0 && 向誤 === 0, `${前下}／${前見}、向き違い ${向誤}／${向見}`);
    確('後ろの三列は、槍を立てたまま', 後見 > 500 && 後下 / 後見 < 0.05, `${後下}／${後見}`);
    確('槍を繰り出す姿が描かれる', 突 > 200, `のべ ${突}`);
    確('弓・鉄砲・騎馬の組は、門を打つ姿にならない', 弓打 === 0);
  }
  A.setBattleMap(null);
}

console.log('');
console.log('エラー: ' + (咎.length ? 咎.join('、') : 'なし'));
process.exit(咎.length ? 1 : 0);
