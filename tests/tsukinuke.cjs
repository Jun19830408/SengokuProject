/* 突き抜け ─ 前進では敵を抜けない・突き崩すのは差のある突撃だけ・槍合わせの構え・横撃への向き直り。

   遊ぶ人の申し出：「自部隊と敵部隊が当たったとき、前進し続けると突き抜けることができてしまいます。突き抜けることが
   できるとすれば、突撃のみ（武勇や統率の差も必要）という仕様にしていたと思うのですが、普通に前進しているだけでも
   抜けられてしまいます。敵と接するとき、正面からであれば槍隊が槍合わせを行い（少し前からその準備をお互いに行い）、
   側面等であれば気づくのが遅れるとしても、そっちに向けて攻撃を行うという動きにしたいです。自部隊（委任）も敵部隊も
   そうしたいです。」

   理（src/battle/engine.js）
     一、噛み止め ─ 生きている組の二割が噛み合えば、隊は「塊として当たっている」。将（隊の中どころ）は相手の噛んでいる
         組の線を越えず（接敵）、縄は戦の軸に沿ってしか引かず、押し戻しが掛かる（隊の歩み・重なりの押し）。
         前進・移動の下知を出し続けても、相手が崩れるまでは抜けない。
     二、突き崩し ─ 突撃中に 突きの勢い（押し力の比に武勇・統率の差を掛けたもの）が 崩しの敷居 を二秒超えると相手の陣が
         割れ（割れの秒）、そのあいだだけ足止めと押し戻しが外れて塊ごと抜けられる。並の突撃は押し合いに留まる。
     三、構え ─ いちばん近い敵の組が六十歩（構えの間）の内へ来たら、双方とも構えを立て、槍が主の隊は足を落とし、
         歩きながらでも衾を組む。
     四、横撃 ─ 横・後ろから噛まれた隊は、統率で決まる気づきの秒（横撃の気づき秒：二〜四.五秒）のあいだは気づかず、
         気づいてから乱れが募れば、噛んできた隊のほうへ向き直る。

     五、城の内 ─ 門が破れたあとの曲輪でも、野と同じく敵の隊を通り抜けない。前の列が倒れたら次の列が出て、槍を合わせ続ける
         （曲輪の内の相手）。塀や閉じた門の向こうの敵には止められない。

   敵は毎刻み「守備」を据え直す（敵の理の寄り道を測りから外す）。値は仮。 */
const path = require('path');
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 刻み = 0.03;
const 将 = (i, nm, lead = 64, valor = 62) => ({ id: 'g' + i, name: nm, lead, valor, wit: 55, gov: 55,
  retinue: 0, retTrain: 70, unity: 60, arms: { yari: 70, yumi: 10, teppo: 5, kiba: 15 } });
function 乱数(種) {
  let s = 種;
  Math.random = function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* 種 e,f の x=640 は、y 1260〜1700 が平らな野（河も淵もない）。tests/butsukari の据えは河をまたぐ */
const 野 = { 種: ['e', 'f'], x: 640, 上: 1260, 下: 1700 };

/* 味を南から北の敵へ当てる。味の下知は 前進（釦のように百九十歩先を指し続ける）・移動（敵の向こうを指す）・突撃 */
function 当てる(設) {
  乱数(設.種 || 4242);
  H.setFieldSeed(野.種[0], 野.種[1]); H.setFieldKind('街道'); H.setBattleMap(null); H.layoutField(6000, 4);
  const P = H.makeCorps('P', 将(1, '味', 設.味統 || 64, 設.味勇 || 62), 0, 設.味兵 || 1500, 78, 78, 野.x, 野.下, -Math.PI / 2, '#2F5D8C');
  const E = H.makeCorps('E', 将(11, '敵', 64, 62), 0, 設.敵兵 || 1500, 78, 78, 野.x, 野.上, Math.PI / 2, '#B0483C');
  const b = H.createBattle([P], [E], 'P'); b.mode = 'field'; b.dusk = 99999; b.phase = 'fight'; b.face = 'S'; b.myFar = false;
  for (const c of [P, E]) { H.placeSquads(c, true); c.auto = false; }
  const 命 = () => {
    if (設.味 === '前進') { P.wp = null; H.issueOrder(b, P, { order: '前進', tx: P.x, ty: Math.max(60, P.y - 190) }); }
    else if (設.味 === '移動') { const d = Math.hypot(E.x - P.x, E.y - P.y) || 1; H.issueOrder(b, P, { order: '移動', tx: E.x + (E.x - P.x) / d * 150, ty: E.y + (E.y - P.y) / d * 150 }); }
    else if (設.味 === '突撃') H.issueOrder(b, P, { order: '突撃', chargeT: 16, tx: E.x, ty: E.y, target: E.id, 狙い: E.id });
  };
  const 敵据え = () => H.issueOrder(b, E, { order: '守備', tx: 野.x, ty: 野.上, faceTo: Math.PI / 2 }, { 即: true });
  命(); 敵据え();
  const E兵0 = H.corpsMen(E);
  const r = { 名: 設.名, 抜け: null, 崩れぬうちの抜け: null, 入り最大: 0, 向こう最大: 0, 噛み秒: 0, 決着: null, 敵崩: false, 味崩: false,
    構え: { 味: null, 敵: null }, 衾: { 味: null, 敵: null }, 噛み始め: null, 構えの隔たり: { 味: null, 敵: null } };
  for (let k = 0; k * 刻み < (設.秒 || 120); k++) {
    敵据え();
    if (設.繰り返し && k > 0 && k % Math.round(設.繰り返し / 刻み) === 0) 命();
    H.stepBattle(b, 刻み); const t = k * 刻み;
    if (!H.塊として立つ(P) || !H.塊として立つ(E) || P.dead || E.dead) { r.決着 = Math.round(t); r.敵崩 = !!E.routed; r.味崩 = !!P.routed; break; }
    const Eq = E.squads.filter((q) => q.men > 0), Pq = P.squads.filter((q) => q.men > 0);
    const E後 = Math.min(...Eq.map((q) => q.y)), E前 = Math.max(...Eq.map((q) => q.y)), Ex0 = Math.min(...Eq.map((q) => q.x)), Ex1 = Math.max(...Eq.map((q) => q.x));
    /* 組が相手の最後尾より向こうへ出るのも、将と同じく、相手がまだ崩れていないうち（崩走でも割れでもなく、兵が半分より
       多く残るうち）だけを咎める。残り二割に痩せて組が九つになった相手の最後尾は、前列の消えた所まで下がっており、
       そこを越えるのはすり抜けではなく、崩れかけた相手の只中へ踏み込んだ姿である */
    const 崩れぬうち = !E.routed && !E.割れ && H.corpsMen(E) > E兵0 * 0.5;
    const 向こう = 崩れぬうち ? Pq.filter((q) => q.y < E後 - 15).length : 0;
    const 入 = Pq.filter((q) => q.y < E前 - 8 && q.y > E後 - 8 && q.x > Ex0 - 10 && q.x < Ex1 + 10).length;
    r.向こう最大 = Math.max(r.向こう最大, 向こう); r.入り最大 = Math.max(r.入り最大, 入);
    const 噛 = P.squads.some((q) => q.engaged);
    if (噛) { r.噛み秒 += 刻み; if (r.噛み始め == null) r.噛み始め = t; }
    for (const [名, c] of [['味', P], ['敵', E]]) {
      if (c.構え && r.構え[名] == null) { r.構え[名] = t; r.構えの隔たり[名] = c.組の最近; }
      if (c.衾 && r.衾[名] == null) r.衾[名] = t;
    }
    if (P.y - E.y < -10) {
      if (r.抜け == null) r.抜け = Math.round(t);
      /* 相手がまだ崩れていない（崩走でも割れでもなく、兵が半分より多く残る）うちに将が向こうへ出たら、すり抜けである */
      if (崩れぬうち && r.崩れぬうちの抜け == null) r.崩れぬうちの抜け = Math.round(t);
    }
  }
  r.割れ = (b.log || []).filter((l) => /突き崩した/.test(l.text || '')).map((l) => Math.round(l.t));
  return r;
}

console.log('■ 一、前進・移動を続けても、相手が崩れるまでは抜けない');
const 前 = 当てる({ 名: '前進', 味: '前進', 繰り返し: 3, 秒: 150 });
const 移 = 当てる({ 名: '移動', 味: '移動', 繰り返し: 3, 秒: 150 });
for (const r of [前, 移]) {
  確(`${r.名}：相手が崩れも割れもしないうちに（兵が半分より多く残るうちに）、将が相手の向こうへ出ない`, r.崩れぬうちの抜け == null,
    `抜け ${r.抜け == null ? '無し' : r.抜け + '秒'}　決着 ${r.決着 == null ? '未決' : r.決着 + '秒' + (r.敵崩 ? '（敵崩）' : r.味崩 ? '（味崩）' : '')}`);
  確(`${r.名}：相手が崩れぬうちは、組が相手の最後尾より向こうへ出ない`, r.向こう最大 === 0, `向こうへ出た組 最大${r.向こう最大}　塊の内に入った組 最大${r.入り最大}`);
  確(`${r.名}：槍は合っている（すり抜けでも睨み合いでもない）`, r.噛み秒 > 30, `噛み合い ${r.噛み秒.toFixed(0)}秒`);
}

console.log('■ 二、突き崩すのは、差のある突撃だけ');
const 並 = 当てる({ 名: '並の突撃', 味: '突撃', 秒: 100 });
確('並の千五百の突撃は、千五百の守備を突き崩せない', 並.割れ.length === 0 && 並.崩れぬうちの抜け == null,
  `割れ ${並.割れ.length ? 並.割れ.join('・') + '秒' : '無し'}　抜け ${並.抜け == null ? '無し' : 並.抜け + '秒'}`);
const 強 = 当てる({ 名: '強い突撃', 味: '突撃', 味兵: 3000, 味統: 80, 味勇: 85, 秒: 100 });
確('三千（統率80・武勇85）の突撃は、千五百の守備を突き崩す', 強.割れ.length > 0, `割れ ${強.割れ.join('・')}秒`);
確('突き崩したら、将も組も相手の只中へ入り、将は向こうへ出る', 強.抜け != null && 強.入り最大 >= 3,
  `将が向こうへ出た ${強.抜け == null ? '無し' : 強.抜け + '秒'}　塊の内に入った組 最大${強.入り最大}`);
確('突き崩された守備は百秒のうちに塊として立てなくなる（崩走か四散）', 強.決着 != null && !強.味崩,
  `決着 ${強.決着 == null ? '未決' : 強.決着 + '秒'}${強.敵崩 ? '（崩走）' : '（四散）'}`);

console.log('■ 三、槍合わせの構えは、当たる前に双方が立てる');
for (const r of [前]) {
  for (const 名 of ['味', '敵']) {
    確(`${名}は噛み合う前に構える`, r.構え[名] != null && r.噛み始め != null && r.構え[名] < r.噛み始め,
      `構え ${r.構え[名] == null ? '無し' : r.構え[名].toFixed(1) + '秒'}　噛み始め ${r.噛み始め == null ? '無し' : r.噛み始め.toFixed(1) + '秒'}`);
    確(`${名}は組の隔たりが六十歩の内へ来てから構える`, r.構えの隔たり[名] != null && r.構えの隔たり[名] <= H.隊の構えの間 + 3 && r.構えの隔たり[名] > 20,
      `構えたときの組の隔たり ${r.構えの隔たり[名] == null ? '無し' : r.構えの隔たり[名].toFixed(0) + '歩'}`);
    確(`${名}は歩みながら衾を組む`, r.衾[名] != null && r.噛み始め != null && r.衾[名] <= r.噛み始め + 0.5,
      `衾 ${r.衾[名] == null ? '無し' : r.衾[名].toFixed(1) + '秒'}`);
  }
}

console.log('■ 四、横・背から衝かれた隊は、遅れて気づき、そちらへ向き直る');
/* tests/sokumen と同じ据え。正面の甲が赤の目を前に留め、乙が背後から当たる。赤の守備は初めに一度据える（前に敵がいなければ、
   守る隊は寄って来る敵のほうを向くのが元からの理で、横撃にはならない）。正面にも敵を抱えた隊は、横腹を噛まれても陣は
   回さず組だけが顔を向ける（tests/sokumen 四）。陣ごと向き直るのは、噛まれている組の大半が横・後ろから噛まれたとき
   （乱れ八割五分）なので、背後から当てて測る */
function 背を衝く(種 = 777) {
  乱数(種);
  H.setFieldSeed(野.種[0], 野.種[1]); H.setFieldKind('街道'); H.setBattleMap(null); H.layoutField(6000, 4);
  const cx = 野.x, cy = 1480;
  const 赤 = H.makeCorps('E', 将(11, '赤', 64, 62), 0, 1500, 78, 78, cx, cy, -Math.PI / 2, '#B0483C');     // 北を向いて守る
  const 甲 = H.makeCorps('P', 将(2, '甲', 64, 62), 0, 1000, 78, 78, cx, cy - 240, Math.PI / 2, '#2F5D8C');  // 正面から
  const 乙 = H.makeCorps('P', 将(1, '乙', 64, 62), 0, 1000, 78, 78, cx, cy + 300, -Math.PI / 2, '#2F5D8C'); // 背後から
  const b = H.createBattle([甲, 乙], [赤], 'P'); b.mode = 'field'; b.dusk = 99999; b.phase = 'fight'; b.face = 'S'; b.myFar = false;
  for (const c of [赤, 甲, 乙]) { H.placeSquads(c, true); c.auto = false; }
  const 据え = () => H.issueOrder(b, 赤, { order: '守備', tx: cx, ty: cy, faceTo: -Math.PI / 2 }, { 即: true });
  H.issueOrder(b, 甲, { order: '接戦', tx: 赤.x, ty: 赤.y, target: 赤.id, 狙い: 赤.id });
  H.issueOrder(b, 乙, { order: '接戦', tx: 赤.x, ty: 赤.y, target: 赤.id, 狙い: 赤.id }); 据え();
  const 向き0 = -Math.PI / 2; const 回り = (a) => Math.abs(((a - 向き0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const r = { 噛み始め: null, 気づき: null, 向き直り: null, 二秒後の回り: null, 終の回り: 0, 顔: 0, 顔の数: 0 };
  /* 守備は初めに一度だけ据える（tests/sokumen と同じ）。毎刻み据え直すと、据え直しの向き（faceTo）が向き直りを打ち消す */
  for (let k = 0; k * 刻み < 60; k++) {
    H.stepBattle(b, 刻み); const t = k * 刻み;
    if (!H.塊として立つ(赤) || !H.塊として立つ(乙) || !H.塊として立つ(甲)) break;
    const 噛 = 乙.squads.some((q) => q.engaged);                 // 乙（背後）が噛んだ刻
    if (噛 && r.噛み始め == null) r.噛み始め = t;
    if (r.噛み始め != null && r.二秒後の回り == null && t >= r.噛み始め + 1.5) r.二秒後の回り = 回り(赤.facing);
    if (r.気づき == null && H.横撃に気づいた(b, 赤, 乙)) r.気づき = t;
    if (r.向き直り == null && 赤.向き直り刻 != null) r.向き直り = 赤.向き直り刻;
    /* 気づく前の、後ろから噛まれている組の顔（陣の向きからのずれ）。気づくまでは振り向かない */
    if (r.噛み始め != null && r.気づき == null) {
      for (const q of 赤.squads) {
        if (q.men <= 0 || !q.engaged || q.噛む隊 !== 乙) continue;
        r.顔 += Math.abs(((q.facing - 向き0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI); r.顔の数++;
      }
    }
    r.終の回り = 回り(赤.facing);
  }
  return r;
}
const 背 = 背を衝く();
const 度 = (a) => a == null ? '無し' : (a * 180 / Math.PI).toFixed(0) + '度';
確('背後から噛まれてすぐには気づかない（一.五秒後も陣は北のまま）', 背.噛み始め != null && 背.二秒後の回り != null && 背.二秒後の回り < 0.15,
  `噛み始め ${背.噛み始め == null ? '無し' : 背.噛み始め.toFixed(1) + '秒'}　一.五秒後の回り ${度(背.二秒後の回り)}`);
確('気づくまでは、噛まれている組も顔を後ろへ向けない', 背.顔の数 > 0 && 背.顔 / 背.顔の数 < 0.6,
  `気づく前の組の顔のずれ 平均${度(背.顔の数 ? 背.顔 / 背.顔の数 : null)}（${背.顔の数}組刻）`);
確('統率六十四なら、噛まれて二〜四.五秒で気づく', 背.気づき != null && 背.噛み始め != null && 背.気づき - 背.噛み始め >= 1.8 && 背.気づき - 背.噛み始め <= 5,
  `気づき ${背.気づき == null ? '無し' : (背.気づき - (背.噛み始め || 0)).toFixed(1) + '秒後'}`);
/* 正面にも甲を抱えているので、乱れが八割五分に届く刻だけ回り、回りは部分（六十秒で三十度ほど）。背後からだけ噛まれた隊は
   乱れが十割で、気づいてから九十度を四秒ほどで回る */
/* どちらの組が先に討たれるかの賽で、乱れが八割五分に届かず、回らずに終わる戦もある（地形と統率力の仕組みを入れる前も、八戦に一戦）。
   もとは一戦だけで見ていたので、賽の並びが一つずれるだけで外れた。六戦のうち半ばより多くで回ることを見る */
const 六戦 = [1, 2, 3, 4, 5, 6].map((s) => 背を衝く(s)), 回った = 六戦.filter((r) => r.向き直り != null && r.気づき != null && r.向き直り >= r.気づき && r.終の回り > 0.25);
確('気づいてから、噛んできた隊のほうへ陣ごと向き直る（六戦の半ばより多く）', 回った.length > 3,
  `${回った.length}戦　回り ${六戦.map((r) => 度(r.終の回り)).join('・')}`);

console.log('■ 五、城の内（門が破れたあとの曲輪）でも、立って戦う敵の隊を通り抜けない');
/* 曲輪の通り道で向き合わせる。もとは、通り抜けを止める決まりが城の内だけ切ってあり、三秒で相手の向こうへ出た。止めるだけだと、前の組が
   倒れたところで槍が離れ、接戦の下知でも手前で矢玉を撃ち合うだけになる。野と同じく次の列が出て、槍を合わせ続けることも見る */
function 曲輪(種) {
  乱数(種);
  const m = H.layoutCastleField(H.buildCastleMap({ id: 'kuruwa', name: '試の城', def: 62, local: 2600, localTrain: 70, najimi: 70, rost: null }));
  H.setBattleMap(m);
  for (const g of m.gates) if (g.layer === 0) { g.hp = 0; g.broken = true; }
  const a = H.axisOf(m.layers[0], m.layers[0].gates[0]), a1 = H.axisOf(m.layers[1], m.layers[1].gates.find((g) => g.dir === m.layers[0].gates[0].dir) || m.layers[1].gates[0]);
  return { m, 外半: a.half, 内半: a1.half, 点: (u, v) => H.fromUV(m, a, u, v) };
}
function 隊を置く(b側, 名, i, 兵, p, 向, 色) { const c = H.makeCorps(b側, 将(i, 名), 0, 兵, 78, 78, p.x, p.y, 向, 色); return c; }
function 曲輪で当てる(種, 味兵, 敵兵, 下知) {
  const { m, 外半, 内半, 点 } = 曲輪(種), 中 = (外半 + 内半) / 2;
  const p0 = 点(-180, 中), e0 = 点(60, 中), 先 = 点(230, 中), 向 = Math.atan2(e0.y - p0.y, e0.x - p0.x), ux = Math.cos(向), uy = Math.sin(向);
  const P = 隊を置く('P', '味', 1, 味兵, p0, 向, '#2F5D8C'), E = 隊を置く('E', '敵', 11, 敵兵, e0, 向 + Math.PI, '#B0483C');
  const b = H.createBattle([P], [E], 'P'); b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.dusk = 99999;
  for (const c of [P, E]) { H.placeSquads(c, true); c.auto = false; }
  const E兵0 = H.corpsMen(E), r = { 抜け: null, 噛み秒: 0, 決着: null };
  for (let k = 0; k * 刻み < 120; k++) {
    H.issueOrder(b, E, { order: '守備', tx: e0.x, ty: e0.y, faceTo: 向 + Math.PI }, { 即: true });
    if (k % 100 === 0) H.issueOrder(b, P, 下知 === '移動' ? { order: '移動', tx: 先.x, ty: 先.y } : { order: '接戦', tx: E.x, ty: E.y, target: E.id, 狙い: E.id });
    H.stepBattle(b, 刻み);
    if (!H.塊として立つ(P) || !H.塊として立つ(E) || (r.噛み秒 > 25 && Math.hypot(P.x - E.x, P.y - E.y) > 120)) { r.決着 = Math.round(k * 刻み); break; }      // 塊として立てなくなるか、奥へ退くまで
    if (P.squads.some((q) => q.engaged)) r.噛み秒 += 刻み;
    if (r.抜け == null && (E.x - P.x) * ux + (E.y - P.y) * uy < -10 && H.corpsMen(E) > E兵0 * 0.5) r.抜け = Math.round(k * 刻み);
  }
  H.setBattleMap(null);
  return r;
}
for (const [味, 敵] of [[700, 700], [1200, 700], [500, 900]]) {
  for (const 下 of ['移動', '接戦']) {
    const r = 曲輪で当てる(231, 味, 敵, 下);
    確(`${味}対${敵}・${下}：相手が半分より多く残るうちは向こうへ出ず、槍を合わせ続けて決着する`, r.抜け == null && r.噛み秒 > 25 && r.決着 != null,
      `抜け ${r.抜け == null ? '無し' : r.抜け + '秒'}　噛み合い ${r.噛み秒.toFixed(0)}秒　決着 ${r.決着 == null ? '未決' : r.決着 + '秒'}`);
  }
}
{
  /* 塀の向こうの敵には止められない：内の輪の塀のすぐ内に敵を立たせ、塀のすぐ外を歩かせる（門の前の枡形に掛からない所で） */
  const { m, 内半, 点 } = 曲輪(232), 脇 = 270, 踏める = (v) => { const p = 点(脇, v); return !['wall', 'gate', 'moat', 'karabori'].includes(H.terrainAt(p.x, p.y)); };
  let 外v = 内半; while (!踏める(外v)) 外v++; let 内v = 内半; while (!踏める(内v)) 内v--;
  外v += 2; 内v -= 2;
  const p0 = 点(脇 - 130, 外v), e0 = 点(脇, 内v), 先 = 点(脇 + 130, 外v), 向 = Math.atan2(先.y - p0.y, 先.x - p0.x);
  const P = 隊を置く('P', '味', 1, 300, p0, 向, '#2F5D8C'), E = 隊を置く('E', '敵', 11, 300, e0, 向 + Math.PI, '#B0483C');
  const b = H.createBattle([P], [E], 'P'); b.mode = 'castle'; b.map = m; b.phase = 'fight'; b.dusk = 99999;
  for (const c of [P, E]) { H.placeSquads(c, true); c.auto = false; }
  H.issueOrder(b, P, { order: '移動', tx: 先.x, ty: 先.y });
  let 近 = 1e9; for (let k = 0; k * 刻み < 30; k++) { H.issueOrder(b, E, { order: '守備', tx: e0.x, ty: e0.y }, { 即: true }); H.stepBattle(b, 刻み); 近 = Math.min(近, Math.hypot(P.x - E.x, P.y - E.y)); }
  const 残 = Math.hypot(P.x - 先.x, P.y - 先.y);
  確('塀の向こうに立つ敵には、足を止められない', 残 < 12, `いちばん寄った隔たり ${Math.round(近)}歩・行き先まで ${Math.round(残)}歩`);
  H.setBattleMap(null);
}

console.log('');
if (咎.length) { console.log('★背いた事:'); for (const x of 咎) console.log('   ' + x); }
console.log('エラー:', 咎.length ? `${咎.length}件` : 'なし');
process.exit(咎.length ? 1 : 0);
