/* 柵 ─ 線の障害物（src/battle/saku.js）。

   遊ぶ人の申し出：「全モードでの合戦に柵の導入をするとともに、長篠の戦いを合戦モードに新たに入れたい」
   「敵兵や障害物への当たり判定をリアルなかたちにしていきたい」

   見るもの
     一　地の判じ … 柵の帯は "saku"、破れれば "sakuyabure"。線が柵を跨ぐかの判じ。
     二　当たり … 破れていない敵の柵は、隊の代表点も組も越えない。突撃して当たれば突撃は止み、記される。
     三　斬り壊し … 際に取り付いた敵の組が耐久を削り、尽きれば破れて通れる。
     四　虎口 … 道さがし（route.js）は柵の切れ目を回る。
     五　柵越しの斬り合い … 外から斬り込めば半分、内から突けば一割五分増し。
     六　結う … 受け手だけ、布陣のあいだ、兵の数÷十二歩。淵や柵の上には結えない。
     七　軍師の柵 … 受け手の敵が兵二千以上・鉄砲一割五分以上なら、隊の前に虎口を空けて結う。
     九　金で結う … キャンペーンの柵の銭。結える長さは人手と蔵の金の短いほう。寄せ手の印でも結え、開戦で費えが決まる。
     八　控え … 書き出して読み戻しても耐久と破れが保たれる。
   値は仮。 */
const path = require('path');
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 刻み = 0.05;
const 丸 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const 将 = (i, nm, arms, 兵 = 1200) => ({ id: 'g' + i, name: nm, lead: 64, valor: 62, wit: 55, gov: 55,
  retinue: 0, retTrain: 70, unity: 60, locRost: H.newRoster(兵, 'g' + i + '-在', arms) });
function 乱数(種) {
  let s = 種;
  Math.random = function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* 種 a,e の x=880 は y 50〜2300 がすべて平地（tests/tosshin_ashi と同じ野） */
const 野 = { 種: ['a', 'e'], x: 880 };
const 柵y = 1200;

/* 盤を組む。P を南（y=下）に、E を北の遠くに置く。E の柵を y=柵y に引く（線分の並び） */
function 組む({ arms = { yari: 100 }, 兵 = 1200, 下 = 1700, 柵ら = [[580, 1180]], E兵 = 600, E騎 = null, attacker = 'P' } = {}) {
  乱数(7);
  H.setFieldSeed(野.種[0], 野.種[1]); H.setFieldKind('街道'); H.setBattleMap(null); H.layoutField(6000, 4);
  const P = H.makeCorps('P', 将(1, '味', arms, 兵), 0, 兵, 78, 78, 野.x, 下, -Math.PI / 2, '#2F5D8C');
  const E = H.makeCorps('E', 将(11, '敵', E騎 || { yari: 100 }, E兵), 0, E兵, 78, 78, 野.x, 700, Math.PI / 2, '#B0483C');
  const b = H.createBattle([P], [E], attacker); b.mode = 'field'; b.dusk = 99999; b.phase = 'fight'; b.face = 'S'; b.myFar = false;
  for (const c of [P, E]) { H.placeSquads(c, true); c.auto = false; }
  H.issueOrder(b, E, { order: '守備', tx: E.x, ty: E.y }, { 即: true });
  for (const [x0, x1] of 柵ら) H.柵を足す(b.柵, 'E', x0, 柵y, x1, 柵y);
  b.柵決め = true;                         // 軍師の柵は別に試す（七）
  return { b, P, E };
}
function 進める(b, 秒, 毎 = null) {
  for (let k = 0; k * 刻み < 秒; k++) { H.stepBattle(b, 刻み); if (毎) 毎(k * 刻み); }
}
const 北端 = (c) => Math.min(...c.squads.filter((q) => q.men > 0).map((q) => q.y));   // 組のいちばん北（小さい y）

console.log('── 一　地の判じ');
{
  const { b } = 組む();
  確('柵の帯は "saku"', H.terrainAt(880, 柵y) === 'saku' && H.terrainAt(880, 柵y + 3) === 'saku', `${H.terrainAt(880, 柵y)} / ${H.terrainAt(880, 柵y + 3)}`);
  確('帯の外は地のまま（厚み八歩）', H.terrainAt(880, 柵y + 10) === 'plain' && H.terrainAt(880, 柵y - 10) === 'plain', `${H.terrainAt(880, 柵y + 10)}`);
  確('柵の端の外は柵でない', H.terrainAt(1200, 柵y) !== 'saku' && H.terrainAt(560, 柵y) !== 'saku');   // 平地が約束されているのは x=880 の筋だけ
  確('二点を結ぶ線が柵を跨ぐ', !!H.柵を挟む(880, 柵y + 60, 880, 柵y - 60));
  確('結った側（E）には跨ぐと数えない', !H.柵を挟む(880, 柵y + 60, 880, 柵y - 60, 'E') && !!H.柵を挟む(880, 柵y + 60, 880, 柵y - 60, 'P'));
  確('同じ側どうしは跨がない', !H.柵を挟む(700, 柵y + 60, 1000, 柵y + 60));
  const s = b.柵[0];
  確('長い柵は八十歩ごとの片に分かれる（六百歩→八片）', b.柵.length === 8 && b.柵.every((p) => Math.abs(p.長 - 75) < 1e-6 && p.線 === b.柵[0].線), `${b.柵.length}片、長 ${丸(b.柵[0].長)}`);
  確('耐久は片の長さ×一歩の耐久', Math.abs(s.耐久 - 75 * H.一歩の耐久) < 1e-6, `${s.耐久}`);
  const s4 = H.柵を引く(840, 柵y);          // x=840 の掛かる片（805〜880。片の境目は避ける）
  s4.破れ = true; H.地形を改めた();
  確('破れた片の帯は "sakuyabure"。隣の片は柵のまま', H.terrainAt(840, 柵y) === 'sakuyabure' && H.terrainAt(700, 柵y) === 'saku');
  確('破れた片は跨いでも数えない', !H.柵を挟む(840, 柵y + 60, 840, 柵y - 60));
  s4.破れ = false; H.地形を改めた();
  確('破れた柵も、結った側も、崩れた隊も踏める。敵の破れていない柵は踏めない',
    (s4.破れ = true, H.柵を踏めるか({ side: 'P' }, 840, 柵y)) && (s4.破れ = false, H.柵を踏めるか({ side: 'E' }, 840, 柵y)) && H.柵を踏めるか({ side: 'P', routed: true }, 840, 柵y) && !H.柵を踏めるか({ side: 'P' }, 840, 柵y));
}

console.log('\n── 二　当たり（破れていない敵の柵は越えない）');
{
  const { b, P } = 組む({ 柵ら: [[380, 1380]] });   // 広い柵（千歩。四十秒では壊れない）
  H.issueOrder(b, P, { order: '移動', tx: 野.x, ty: 400 }, { 即: true });
  let 組北 = Infinity, 代表北 = Infinity;
  進める(b, 60, () => { 組北 = Math.min(組北, 北端(P)); 代表北 = Math.min(代表北, P.y); });
  確('隊の代表点は柵の手前で止まる', 代表北 > 柵y + 4, `代表点の北端 y=${丸(代表北)}（柵 y=${柵y}）`);
  確('組も柵を越えない（北端が柵の帯より南）', 組北 > 柵y - 4, `組の北端 y=${丸(組北)}`);
  確('柵は破れていない（どの片も）', b.柵.every((p) => !p.破れ), `耐久 ${b.柵.map((p) => Math.round(p.耐久)).join(',')}`);
  確('隊は柵の際に着いている（止まった所は柵から百歩の内）', P.y < 柵y + 100, `y=${丸(P.y)}`);
}
{
  const { b, P } = 組む({ arms: { kiba: 100 }, 下: 1500, 柵ら: [[380, 1380]] });
  H.issueOrder(b, P, { order: '突撃', chargeT: 16, tx: 野.x, ty: 400 }, { 即: true });
  let 組北 = Infinity, 止んだ刻 = null, 列の底 = 100;
  進める(b, 20, (t) => { 組北 = Math.min(組北, 北端(P)); if (止んだ刻 == null && !(P.chargeT > 0)) 止んだ刻 = t;
    for (const q of P.squads) if (q.men > 0) 列の底 = Math.min(列の底, q.cohesion); });
  確('突撃の騎馬も柵を越えない', 組北 > 柵y - 4, `組の北端 y=${丸(組北)}`);
  確('柵に当たって突撃が止む（十六秒より前に chargeT が〇）', 止んだ刻 != null && 止んだ刻 < 12, `止んだ刻 ${止んだ刻 == null ? '―' : 丸(止んだ刻)}秒`);
  確('当たった騎馬の組は列が削れる（九十を下回る組が出る）', 列の底 < 90, `列の底 ${丸(列の底)}`);
  確('「突撃は柵に阻まれた」と記される', b.log.some((l) => /突撃は柵に阻まれた/.test(l.text)), b.log.map((l) => l.text).filter((t) => /柵/.test(t)).join('｜'));
}

console.log('\n── 三　斬り壊し');
{
  const { b, P } = 組む({ 柵ら: [[840, 920]] });   // 八十歩の柵（耐久 四百八十）
  H.issueOrder(b, P, { order: '移動', tx: 野.x, ty: 400 }, { 即: true });
  let 破れた刻 = null, 越えた刻 = null, 着いた刻 = null;
  進める(b, 240, (t) => {
    if (着いた刻 == null && P.y < 柵y + 60) 着いた刻 = t;
    if (破れた刻 == null && b.柵[0].破れ) 破れた刻 = t;
    if (越えた刻 == null && 北端(P) < 柵y - 8) 越えた刻 = t;
  });
  確('八十歩の柵は、千二百の槍が取り付けばやがて破れる（二百四十秒の内）', 破れた刻 != null, `着いた ${着いた刻 == null ? '―' : 丸(着いた刻)}秒 → 破れた ${破れた刻 == null ? '―' : 丸(破れた刻)}秒`);
  確('破れるまでは越えない。破れてから越える', 破れた刻 != null && 越えた刻 != null && 越えた刻 >= 破れた刻, `越えた ${越えた刻 == null ? '―' : 丸(越えた刻)}秒`);
  確('破れたあとは隊の代表点も柵を越えて進む', P.y < 柵y - 20, `y=${丸(P.y)}`);
  確('「柵を破った」と記される', b.log.some((l) => /柵を破った/.test(l.text)));
  確('破れるまでの時は、すぐでも果てしなくでもない（二十秒〜二百秒）', 破れた刻 != null && 着いた刻 != null && 破れた刻 - 着いた刻 > 20 && 破れた刻 - 着いた刻 < 200, `${破れた刻 == null || 着いた刻 == null ? '―' : 丸(破れた刻 - 着いた刻)}秒`);
}
{
  /* 噛み合っている組は三割の速さでしか壊せない：倍だけ見る */
  const 率 = H.斬る率;
  確('兵科ごとの壊す速さ：槍が最も速く、騎馬・鉄砲は鈍い', 率.yari > 率.yumi && 率.yumi > 率.kiba && 率.kiba > 率.teppo, JSON.stringify(率));
}

console.log('\n── 四　虎口（道さがしは柵の切れ目を回る）');
{
  const { b } = 組む({ 柵ら: [[380, 830], [930, 1380]] });   // 真ん中に百歩の虎口
  const 道 = H.野を行く道(600, 1700, 600, 400);                   // 柵の左半分の真下から、真上へ
  確('道が引ける', !!(道 && 道.length), `${道 ? 道.length : 0}点`);
  if (道 && 道.length) {
    let 近 = null;
    for (const p of 道) if (近 == null || Math.abs(p.y - 柵y) < Math.abs(近.y - 柵y)) 近 = p;
    確('道は虎口（x 八百三十〜九百三十）を抜ける', 近 && 近.x > 820 && 近.x < 940, `柵の高さでの x=${近 ? 丸(近.x) : '―'}`);
    確('道の点はどれも破れていない柵の上を通らない', 道.every((p) => H.terrainAt(p.x, p.y) !== 'saku'));
  }
  const 跨 = H.野を行く道(600, 1700, 600, 400);
  void 跨; void b;
}

console.log('\n── 五　柵越しの斬り合い');
{
  const { b } = 組む(); void b;
  const 外 = { side: 'P' }, 内 = { side: 'E' };
  確('外から柵越しに斬り込めば半分', Math.abs(H.柵越しの倍(外, { x: 880, y: 柵y + 10 }, { x: 880, y: 柵y - 10 }) - 0.5) < 1e-6);
  確('内から柵越しに突けば一割五分増し', Math.abs(H.柵越しの倍(内, { x: 880, y: 柵y - 10 }, { x: 880, y: 柵y + 10 }) - 1.15) < 1e-6);
  確('柵を挟まなければ一', H.柵越しの倍(外, { x: 880, y: 柵y + 10 }, { x: 900, y: 柵y + 20 }) === 1);
}

console.log('\n── 六　結う');
{
  const { b, P } = 組む({ 柵ら: [], attacker: 'E' });
  b.phase = 'deploy';
  const men = P.squads.reduce((a, q) => a + Math.max(0, q.men), 0);
  確('結える長さは兵の数÷十二歩', H.結える長さ(b, 'P') === Math.floor(men / H.結う歩の割), `${H.結える長さ(b, 'P')}歩（兵 ${men}）`);
  確('受け手は布陣のあいだ結える', H.結えるか(b, 'P'));
  確('寄せ手は結えない', !H.結えるか(b, 'E'));
  b.phase = 'fight'; 確('戦が始まれば結えない', !H.結えるか(b, 'P')); b.phase = 'deploy';
  b.筋書き = { id: 'x' }; 確('筋書きの一戦では結えない', !H.結えるか(b, 'P')); b.筋書き = null;
  H.柵を足す(b.柵, 'P', 700, 1500, 1000, 1500);
  確('結った長さを数える', Math.abs(H.結った長さ(b.柵, 'P') - 300) < 1e-6);
  確('柵の上には結えない', !H.結える地か(850, 1450, 850, 1550));
  確('平地には結える', H.結える地か(700, 1600, 1000, 1600));
  確('盤の外には結えない', !H.結える地か(700, 2, 1000, 2));
  確('一筋は片に分かれても、外せば筋ごと消える', (H.柵の線を外す(b.柵, b.柵[0].線), b.柵.length === 0 && H.terrainAt(850, 1500) === 'plain'));
}

console.log('\n── 七　軍師の柵（受け手の敵）');
{
  const { b, E } = 組む({ 柵ら: [], E兵: 2400, E騎: { yari: 50, teppo: 30, yumi: 10, kiba: 10 } });
  b.柵決め = false; H.柵を整える(b);
  const 柵ら = b.柵.filter((s) => s.side === 'E');
  確('兵二千四百・鉄砲三割の受け手は柵を結う', 柵ら.length >= 1, `${柵ら.length}片`);
  if (柵ら.length) {
    const 前 = 北端({ squads: E.squads });   // E は南を向いている（P が南）。隊の前は y の大きい側
    const 南端 = Math.max(...E.squads.filter((q) => q.men > 0).map((q) => q.y));
    確('柵は隊の前（P の側）に立つ', 柵ら.every((s) => s.y0 > 南端 + 20 && s.y1 > 南端 + 20), `柵 y=${丸(柵ら[0].y0)}、隊の南端 y=${丸(南端)}`);
    void 前;
    const 長 = H.結った長さ(b.柵, 'E');
    確('結った長さは結える長さの内', 長 <= H.結える長さ(b, 'E') + 1e-6, `${丸(長)}／${H.結える長さ(b, 'E')}歩`);
    確('一度だけ結う（柵を整える を重ねて呼んでも増えない）', (H.柵を整える(b), b.柵.length === 柵ら.length));
    確('軍師の一筋も片に分かれ、同じ 線 の番を持つ', 柵ら.every((p) => p.線 === 柵ら[0].線 && p.長 <= H.片の長さ + 1e-6));
  }
  const 小 = 組む({ 柵ら: [], E兵: 1200, E騎: { yari: 50, teppo: 30, yumi: 10, kiba: 10 } });
  小.b.柵決め = false; H.柵を整える(小.b);
  確('兵が二千に満たねば結わない', 小.b.柵.length === 0);
  const 槍 = 組む({ 柵ら: [], E兵: 2400, E騎: { yari: 90, kiba: 10 } });
  槍.b.柵決め = false; H.柵を整える(槍.b);
  確('鉄砲が一割五分に満たねば結わない', 槍.b.柵.length === 0);
  const 寄 = 組む({ 柵ら: [], E兵: 2400, E騎: { yari: 50, teppo: 30, yumi: 10, kiba: 10 }, attacker: 'E' });
  寄.b.柵決め = false; H.柵を整える(寄.b);
  確('敵が寄せ手なら結わない', 寄.b.柵.length === 0);
}
{
  /* 幅の広い受け手には虎口が空く：三隊を横に並べる */
  乱数(9);
  H.setFieldSeed(野.種[0], 野.種[1]); H.setFieldKind('街道'); H.setBattleMap(null); H.layoutField(6000, 4);
  const P = H.makeCorps('P', 将(1, '味', { yari: 100 }, 1200), 0, 1200, 78, 78, 880, 1900, -Math.PI / 2, '#2F5D8C');
  const Es = [0, 1, 2].map((i) => H.makeCorps('E', 将(20 + i, '敵' + i, { yari: 50, teppo: 30, yumi: 10, kiba: 10 }, 1500), 0, 1500, 78, 78, 560 + i * 320, 700, Math.PI / 2, '#B0483C'));
  const b = H.createBattle([P], Es, 'P'); b.mode = 'field';
  for (const c of [P, ...Es]) H.placeSquads(c, true);
  H.柵を整える(b);
  const xs = b.柵.map((s) => [Math.min(s.x0, s.x1), Math.max(s.x0, s.x1)]).sort((a, z) => a[0] - z[0]);
  let 虎口 = 0;
  for (let i = 1; i < xs.length; i++) if (xs[i][0] - xs[i - 1][1] >= H.虎口の幅 - 1) 虎口++;
  const 線数 = new Set(b.柵.map((s) => s.線)).size;
  確('三隊（四千五百）の前の柵には虎口が空く', 線数 >= 2 && 虎口 >= 1, `${線数}筋（${b.柵.length}片）、虎口 ${虎口}`);
  確('柵は同じ高さ（一筋の線）に並ぶ', b.柵.every((s) => Math.abs(s.y0 - b.柵[0].y0) < 2), `y=${b.柵.map((s) => 丸(s.y0)).join(',')}`);
}

{ /* 隊が横に広く散って、柵が並びの幅に足りないとき。敵の軍師の柵も、遊ぶ側の「隊の前に結う」も、結える長さを超えない */
  for (const [side, attacker] of [['E', 'P'], ['P', 'E']]) {
    乱数(7); H.setFieldSeed(野.種[0], 野.種[1]); H.setFieldKind('街道'); H.setBattleMap(null); H.layoutField(20000, 12);
    const 隊 = [0, 1, 2, 3, 4].map((i) => H.makeCorps(side, 将(20 + i, '並' + i, { yari: 60, teppo: 40 }, 1000), 0, 1000, 78, 78, 400 + i * 500, side === 'E' ? 700 : 1700, side === 'E' ? Math.PI / 2 : -Math.PI / 2, '#888'));
    const 相 = H.makeCorps(side === 'E' ? 'P' : 'E', 将(40, '相', { yari: 100 }, 1000), 0, 1000, 78, 78, 1400, side === 'E' ? 1700 : 700, side === 'E' ? -Math.PI / 2 : Math.PI / 2, '#888');
    const b = H.createBattle(side === 'P' ? 隊 : [相], side === 'P' ? [相] : 隊, attacker); b.mode = 'field'; b.phase = 'deploy';
    for (const c of b.corps) H.placeSquads(c, true);
    if (side === 'E') H.柵を整える(b); else { b.柵決め = true; H.柵の銭を持たせる(b, 5000); H.隊の前に結う(b); }
    const 長 = H.結った長さ(b.柵, side), 限 = H.結える長さ(b, side);
    確(`広く散った五隊でも、結える長さを超えない（${side === 'E' ? '敵の軍師' : '遊ぶ側'}）`, 長 > 限 * 0.5 && 長 <= 限 + 1e-6, `${丸(長)}／${限}歩`);
  }
}

console.log('\n── 八　控え');
{
  const { b } = 組む({ 柵ら: [[580, 880], [900, 1180]] });   // 四片＋四片
  b.柵[0].耐久 = 123; b.柵[5].破れ = true;
  const 元 = b.柵.length, 元線 = b.柵[5].線;
  const 写 = H.柵を読み戻す(JSON.parse(JSON.stringify(H.柵を書き出す(b.柵))));
  const 戻 = H.柵を置く(写);
  確('書き出して読み戻しても、片・線・側・耐久・破れが保たれる', 戻.length === 元 && 戻[0].耐久 === 123 && !戻[0].破れ && 戻[5].破れ && 戻[5].線 === 元線 && 戻[5].side === 'E' && 戻[0].x0 === 580 && 戻[0].x1 === 655,
    JSON.stringify(H.柵を書き出す(戻).slice(0, 2)));
  確('読み戻した柵も地の判じに効く', H.terrainAt(600, 柵y) === 'saku' && H.terrainAt(1000, 柵y) === 'sakuyabure');
}

console.log('\n── 九　金で結う（キャンペーン）');
{
  const { b, P } = 組む({ 柵ら: [], 兵: 2400, attacker: 'P' }); b.phase = 'deploy';
  確('銭を持たない盤では、寄せ手は結えず、費えも掛からない', !H.結えるか(b, 'P') && H.隊の前に結う(b) === 0 && H.柵の費え(b) === 0);
  H.柵の銭を持たせる(b, 1000);
  const 人手 = Math.floor(P.squads.reduce((a, q) => a + Math.max(0, q.men), 0) / H.結う歩の割);
  確('銭を持てば、寄せ手の印でも遊ぶ側は結える。敵の側は変わらない', H.結えるか(b, 'P') && H.結えるか(b, 'E') === (b.attacker !== 'E'));
  確('金が足りていれば、結える長さは人手のまま', H.結える長さ(b, 'P') === 人手, `${H.結える長さ(b, 'P')}歩`);
  const 長 = H.隊の前に結う(b, { 割: 1 });
  const 北 = 北端(P), 我 = b.柵.filter((s) => s.side === 'P');
  確('隊の前（向いている方）へ結う。鉄砲が無くても結う', 長 > 60 && 我.length > 0 && 我.every((s) => s.y0 < 北 - 20 && s.y1 < 北 - 20), `${丸(長)}歩、柵 y=${我[0] && 丸(我[0].y0)}、隊の北端 y=${丸(北)}`);
  確('結った長さは結える長さの内', H.結った長さ(b.柵, 'P') <= H.結える長さ(b, 'P') + 1e-6);
  確('費えは一歩〇.五貫（端は切り上げ）', H.柵の費え(b) === Math.ceil(H.結った長さ(b.柵, 'P') * H.一歩の費え - 1e-6), `${H.柵の費え(b)}貫`);
  確('同じ所へ重ねては結わない', H.結った長さ(b.柵, 'P') - 長 < 1e-6 && (H.隊の前に結う(b), H.結った長さ(b.柵, 'P') - 長 < 1e-6));
  const 半 = H.隊の前に結う(b, { 割: 0.5, 結い直す: true });
  確('結い直せば、先の柵は外れて長さが改まる', Math.abs(H.結った長さ(b.柵, 'P') - 半) < 1e-6 && 半 <= 人手 * 0.5 + 1e-6 && 半 > 0, `${丸(半)}歩`);
  const 写 = structuredClone(b); 写.phase = 'fight'; for (let i = 0; i < 40; i++) H.stepBattle(写, 刻み);
  H.隊の前に結う(b, { 割: 0.5, 結い直す: true });
  確('盤の写しで見込みを立てたあとでも、元の盤に結い直せる', H.柵の一覧() === b.柵 && Math.abs(H.結った長さ(b.柵, 'P') - 半) < 1e-6);
  確('自陣の外（許す が偽）には結わない', H.隊の前に結う(b, { 結い直す: true, 許す: () => false }) === 0 && H.柵の費え(b) === 0);
  H.柵の銭を持たせる(b, 30);
  確('金が乏しければ、買える長さまで', H.結える長さ(b, 'P') === 60 && H.隊の前に結う(b, { 結い直す: true }) <= 60 + 1e-6 && H.柵の費え(b) <= 30, `${H.柵の費え(b)}貫`);
  const 代 = H.柵の費え(b); H.柵を締める(b);
  確('開戦で費えが決まり、結い直しでも外れない', (H.隊の前に結う(b, { 割: 0, 結い直す: true }), H.柵の費え(b) === 代 && 代 > 0));
  b.柵[0].破れ = true;
  確('破れた柵のぶんも払う', H.柵の費え(b) === 代);
  確('据え直しても、費えの決まった印は残る', H.柵を置く(b.柵).every((s) => s.済));
}

console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
process.exit(咎.length ? 1 : 0);
