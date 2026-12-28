/* 分遣の頃合い（GDD 8.5）。

   これまでは戦の初めの二十五秒のうちに、賽の目ひとつで分遣が出ていた。
   橋を見つければ飛びつき、丘を見つければ飛びつき、敵もおらぬのに騎馬が
   側面へ回り、自陣のそばの森を偵察していた。策ではなく、癖である。

   分遣とは、そこに用があるから割くものである。用があるかどうかは、
   誰が、いつ、どこで、を見て判ずる。

     騎馬側面攻撃 … 槍を合わせて六秒――正面が支えられると見てから回り込む。
                    ただし統率・武勇・知略のいずれも七十五を超える将は、
                    当たる少し前（五百二十歩）から回り始めてよい。
     弓鉄砲高地占拠 … 受け手は初めから近くの高みへ（自陣の側の、五百歩ほどの
                      丘に限る）。寄せ手は敵陣の間近まで進んで、まだ誰も
                      取っていない高みが目に入ったときだけ。
     橋渡河点防衛 … 受け手だけ。しかも渡り場が自陣の側にあるときだけ。
     森林偵察 … 敵陣の側の森を探る。自陣のそばの森に敵はおらぬ。
                ただし敵の姿を見失っているなら、伏せられている見込みがある。

   十六戦で測ると、直す前は初めの二十五秒に分遣が湧いた。いまは
     弓鉄砲高地占拠 十七（受け手十五・寄せ手二）
     騎馬側面攻撃   六十四（噛み合う前は零。名将のみ一）
     橋渡河点防衛   二十七（すべて受け手）
     森林偵察       六（すべて寄せ手・平均六十四秒）
   となった。

   のち、丘ひとつに一隊と定めた（ai.js の「高みを取る」）。丘の取り合いが
   分遣の判じに響いていないかを、同じ十六戦で検め直した。

                    一丘一隊の前   あと
     弓鉄砲高地占拠   二十三        二十八（受け手 二十→二十三）
     騎馬側面攻撃     八十一        八十八（噛み合う前は、いずれも零）
     橋渡河点防衛     二十七        二十（すべて受け手）
     森林偵察         八            八（すべて寄せ手）

   高地占拠はむしろ増えている。丘を取り合う隊が減って空き丘が残るので、
   本隊が丘へ登らぬかわりに遠隔兵を割く戦が増えたためである。
   丘の取り合いは分遣の判じを鈍らせていない。 */
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const entry = path.join(ROOT, 'build', 'bunken-entry.js');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry,
  'export { layoutField, setFieldSeed, FIELD, HILLS, FORESTS, RIVER, hasRiver } from "../src/battle/field.js";\n'
+ 'export { makeCorps, placeSquads, corpsMen, detachOptions, 分遣の頃合い } from "../src/battle/corps.js";\n'
+ 'export { battleAI } from "../src/battle/ai.js";\n'
+ 'export { createBattle, stepBattle } from "../src/battle/engine.js";\n'
+ 'export { setBattleMap } from "../src/battle/castleMap.js";\n');
const out = path.join(ROOT, 'build', 'bunken.cjs');
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', outfile: out,
  loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};

let 種 = 0;
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const 将 = (i, o = {}) => ({ id: `g${i}`, name: `将${i}`, lead: o.lead || 62, valor: o.valor || 60,
  wit: o.wit || 66, gov: 55, retinue: 400, retTrain: 70, unity: 60 });

/* ------------------------------------- 一、戦を通して、いつ何が出たかを数える */
function 一戦(i, 名将) {
  種 = 0x6000 + i * 401;
  A.setBattleMap(null); A.setFieldSeed('d' + i, 'x'); A.layoutField(9000, 6);
  const W = A.FIELD.w, H = A.FIELD.h;
  const 器 = 名将 ? { lead: 80, valor: 82, wit: 78 } : {};
  const P = [0, 1, 2].map((k) => A.makeCorps('P', 将(k, k === 0 ? 器 : {}), 400, 1100, 75, 75,
    W * (0.3 + k * 0.2), H * 0.84, -Math.PI / 2, '#2F5D8C'));
  const E = [0, 1, 2].map((k) => A.makeCorps('E', 将(10 + k), 400, 1100, 75, 75,
    W * (0.3 + k * 0.2), H * 0.16, Math.PI / 2, '#B0483C'));
  for (const c of [...P, ...E]) { c.formation = '横陣'; A.placeSquads(c, true); c.auto = true; }
  const b = A.createBattle(P, E, 'P');
  b.mode = 'field'; b.phase = 'fight'; b.dusk = 1100; b.face = 'S'; b.myFar = false;
  const 出た = [];
  let 触 = null, 触前頃合い = 0;
  for (let k = 0; k < 3000; k++) {
    A.stepBattle(b, 0.25);
    if (k % 3 === 0) A.battleAI(b);
    if (触 === null && b.corps.some((c) => c.squads.some((q) => q.engaged))) 触 = b.t;
    /* 名将の隊（P[0]）が、まだ全軍のどこも槍を合わせぬうちに
       「回り込む頃合い」と判ぜられているか。 */
    if (触 === null && !P[0].detach && !P[0].dead && !P[0].destroyed
      && A.分遣の頃合い(b, P[0], '騎馬側面攻撃')) 触前頃合い++;
    for (const c of b.corps) {
      if (c.detach && !c.数えた) {
        c.数えた = true;
        const 敵陣 = b.陣[c.side === 'P' ? 'E' : 'P'];
        出た.push({ 任: c.task, t: b.t, 攻: c.side === b.attacker, 触前: 触 === null,
          敵陣まで: Math.hypot(敵陣.x - c.x, 敵陣.y - c.y) / b.陣間 });
      }
    }
    if (b.result) break;
  }
  return { 出た, 触前頃合い };
}
function 集める(名将) {
  const 全 = [];
  let 触前に回れる戦 = 0;
  for (let i = 0; i < 16; i++) {
    const r = 一戦(i, 名将);
    全.push(...r.出た);
    if (r.触前頃合い > 0) 触前に回れる戦++;
  }
  const 数 = { 触前に回れる戦 };
  for (const d of 全) {
    const v = 数[d.任] = 数[d.任] || { 計: 0, 攻: 0, 守: 0, 触前: 0, 刻: 0, 敵陣近: 0 };
    v.計++; v[d.攻 ? '攻' : '守']++; if (d.触前) v.触前++; v.刻 += d.t;
    if (d.敵陣まで < 0.75) v.敵陣近++;
  }
  return 数;
}
{
  const 並 = 集める(false);
  const 名 = 集める(true);
  const 見 = (数, k) => 数[k] || { 計: 0, 攻: 0, 守: 0, 触前: 0, 刻: 0, 敵陣近: 0 };

  const 騎 = 見(並, '騎馬側面攻撃');
  確('騎馬の側面攻撃は、槍を合わせてから出す', 騎.計 > 0 && 騎.触前 === 0,
    `十六戦で${騎.計}回、いずれも噛み合ったあと（平均${Math.round(騎.刻 / Math.max(1, 騎.計))}秒）`);
  /* 名将の「当たる前から回り込む」を、湧いた分遣の数で測るのはやめた。

     分遣が実際に湧くには、五秒ごとの検めに当たり、そのうえで十のうち三の
     賽に当たらねばならない。名将が回り込めるのは敵まで五百二十歩を切って
     から槍を合わせるまでの短い間だけなので、十六戦を通しても零回から四回の
     あいだで揺れる。賽をずらすだけで零になる（同じ采配のまま、野の賽を
     d→w に替えると零であった）。これは仕様ではなく当たり外れである。

     測るべきは「回り込む頃合いと判じたか」であって「賽に当たったか」では
     ない。判じのほうを数えると、名将は十六戦のうち九から十三戦で、
     並の将は零戦で、当たる前から回り込む頃合いに達している。 */
  確('統率・武勇・知略いずれも七十五を超える将は、当たる前から回り込める',
    名.触前に回れる戦 >= 6 && 並.触前に回れる戦 === 0,
    `噛み合う前に回り込む頃合いと判じた戦 ─ 名将 ${名.触前に回れる戦}／16・並 ${並.触前に回れる戦}／16`
    + `（実際に湧いた分遣は名将 ${見(名, '騎馬側面攻撃').触前}回）`);

  const 橋 = 見(並, '橋渡河点防衛');
  確('渡河点の守りは受け手だけが出す', 橋.計 > 0 && 橋.攻 === 0,
    `十六戦で${橋.計}回、すべて受け手`);

  /* 高地占拠の使い分けを改めた（corps.js の「丘ひとつに一隊」）。

     丘へは本隊で登るか、遠隔兵を割いて登らせるか、いずれかである。守勢の隊は
     本隊ごと登って要塞とするので、そのうえ遠隔兵を割いては同じ丘へ二重に登る
     ことになる。分遣で丘を取るのは押して出る側――寄せ手、または兵で優る受け手
     ――であって、しかも兵で優ると見たときだけである。

     したがって、五分で始まる戦では初めに一つも出ない。損害が出て優劣がついて
     から、すなわち噛み合ったあとに出る。直す前は二十三回のうち十二回が噛み合う
     前であった。いまは十五回すべてが噛み合ったあとである。
     使い分けそのものは、下の「三」で直に検める。 */
  const 丘 = 見(並, '弓鉄砲高地占拠');
  確('高地占拠は、兵で優ると見てから出す（五分の戦では初めには出ない）',
    丘.計 > 0 && 丘.触前 === 0,
    `十六戦で${丘.計}回、いずれも噛み合ったあと（受け手${丘.守}・寄せ手${丘.攻}）`);

  /* 森林偵察は敵陣の側の森を探る。ただし敵の姿を見失っているときは、
     手近な森であれば自陣の側でも探る（伏せられている見込みがあるため）。
     したがって「すべてが敵陣の側」とまでは言えない。大半がそうであればよい。 */
  /* 十六戦では八回ほどしか出ないので、賽の並びが一つずれるだけで割合が半々まで揺れた（地形の
     効き目を直したあと、八回のうち四回になった。決まりは変えていない）。並の将の戦を十八戦足し、
     十数回から二十回ほどで割合を見る（足したあとは、直す前が十五回のうち十二、直した後が十八回のうち十三）。 */
  const 森 = { ...見(並, '森林偵察') };
  for (let i = 16; i < 34; i++) for (const d of 一戦(i, false).出た) if (d.任 === '森林偵察') { 森.計++; 森.刻 += d.t; if (d.敵陣まで < 0.75) 森.敵陣近++; }
  確('森林偵察は、おおむね敵陣の側で出す', 森.計 === 0 || 森.敵陣近 >= 森.計 * 0.6,
    森.計 ? `三十四戦で${森.計}回のうち敵陣寄りが${森.敵陣近}回（平均${Math.round(森.刻 / 森.計)}秒）` : '出ず');
}

/* --------------------- 二、自陣のそばでは、どの分遣も頃合いではないこと */
{
  種 = 0x91;
  A.setBattleMap(null);
  let 見つけた = null;
  for (let i = 1; i < 60 && !見つけた; i++) {
    A.setFieldSeed('e' + i, 'x'); A.layoutField(9000, 6);
    if (A.hasRiver() && A.HILLS.length && A.FORESTS.length) 見つけた = i;
  }
  const W = A.FIELD.w, H = A.FIELD.h;
  const P = [0, 1].map((k) => A.makeCorps('P', 将(k), 400, 1100, 75, 75,
    W * (0.35 + k * 0.2), H * 0.9, -Math.PI / 2, '#2F5D8C'));
  const E = [0, 1].map((k) => A.makeCorps('E', 将(10 + k), 400, 1100, 75, 75,
    W * (0.35 + k * 0.2), H * 0.1, Math.PI / 2, '#B0483C'));
  for (const c of [...P, ...E]) { c.formation = '横陣'; A.placeSquads(c, true); c.auto = true; }
  const b = A.createBattle(P, E, 'P');
  b.mode = 'field'; b.phase = 'fight'; b.dusk = 1100; b.face = 'S'; b.myFar = false;
  for (const c of b.corps) c.seen = true;             // 見失ってはいない
  const 寄 = P[0];                                     // 寄せ手。自陣に立っている
  確('寄せ手は、自陣にいるうちは渡河点を守らない', !A.分遣の頃合い(b, 寄, '橋渡河点防衛'),
    '守るべきものが後ろにない');
  確('寄せ手は、自陣のそばで森を探らない', !A.分遣の頃合い(b, 寄, '森林偵察'),
    '自陣の森に敵はおらぬ');
  確('騎馬は、まだ当たってもいないのに回り込まない',
    !A.分遣の頃合い(b, 寄, '騎馬側面攻撃'), '並の将であれば');
  // 名将なら、敵が間近に迫れば当たる前でも回り込める
  const 名 = A.makeCorps('P', 将(9, { lead: 80, valor: 82, wit: 78 }), 400, 1100, 75, 75,
    E[0].x + 300, E[0].y + 300, -Math.PI / 2, '#2F5D8C');
  A.placeSquads(名, true);
  b.corps.push(名);
  確('名将は、敵が間近なら当たる前でも回り込む', A.分遣の頃合い(b, 名, '騎馬側面攻撃'),
    `敵まで${Math.round(Math.hypot(E[0].x - 名.x, E[0].y - 名.y))}歩`);
  A.setBattleMap(null);
}

/* ------------- 三、丘は本隊で取るか、分遣で取るか（GDD 8.6）

   丘ひとつに一隊である。守勢の隊（受け手であって、しかも兵で優らぬ側）は
   本隊ごと登って要塞とするので、遠隔兵は割かない。分遣で丘を取るのは押して
   出る側――寄せ手、または兵で優る受け手――であり、しかも兵で優ると見たとき
   だけである。兵で優らぬ寄せ手は丘に構わない。正面で拮抗しているところから
   兵を割いては、そこから崩れる。

   戦を回して数えるのではなく、頃合いの判じそのものを直に問う。 */
{
  種 = 0x4321;
  A.setBattleMap(null);
  let 見つけた = null;
  for (let i = 1; i < 60 && !見つけた; i++) {
    A.setFieldSeed('g' + i, 'x'); A.layoutField(9000, 6);
    if (A.HILLS.length) 見つけた = i;
  }
  const 丘 = A.HILLS.slice().sort((a, z) => z.r - a.r)[0];
  /* 受け手の陣を丘のそばに、寄せ手の陣を遠くに置く。そのうえで寄せ手の一隊を
     丘の際まで進めておく（寄せ手が丘へ割くのは敵陣の間近まで進んでからである）。 */
  const 組む = (寄の倍, 受の倍) => {
    const P = [0, 1].map((k) => A.makeCorps('P', 将(k),
      Math.round(400 * 寄の倍), Math.round(1100 * 寄の倍), 75, 75,
      丘.x + (k - 0.5) * 200, 丘.y + 1200, -Math.PI / 2, '#2F5D8C'));
    const E = [0, 1].map((k) => A.makeCorps('E', 将(10 + k),
      Math.round(400 * 受の倍), Math.round(1100 * 受の倍), 75, 75,
      丘.x + (k - 0.5) * 200, 丘.y - 300, Math.PI / 2, '#B0483C'));
    for (const c of [...P, ...E]) { c.formation = '横陣'; A.placeSquads(c, true); c.auto = true; }
    const b = A.createBattle(P, E, 'P');
    b.mode = 'field'; b.phase = 'fight'; b.dusk = 4000; b.face = 'S'; b.myFar = false;
    for (const c of b.corps) c.seen = true;
    P[0].x = 丘.x + 200; P[0].y = 丘.y + 200;      // 丘の際まで進んだ寄せ手
    return { b, P, E };
  };
  const 五分 = 組む(1, 1);
  確('五分なら、寄せ手は丘へ兵を割かない',
    !A.分遣の頃合い(五分.b, 五分.P[0], '弓鉄砲高地占拠'), '拮抗した正面から兵は割けぬ');
  確('五分の受け手も丘へ兵を割かない（本隊ごと登るため）',
    !A.分遣の頃合い(五分.b, 五分.E[0], '弓鉄砲高地占拠'), '守勢の隊は本隊で登る');
  const 寄優 = 組む(2.2, 1);
  確('兵で優る寄せ手は、丘へ遠隔兵を割く',
    A.分遣の頃合い(寄優.b, 寄優.P[0], '弓鉄砲高地占拠'), '本隊は野で敵と当たる');
  確('その相手（兵で劣る受け手）は割かない',
    !A.分遣の頃合い(寄優.b, 寄優.E[0], '弓鉄砲高地占拠'), '本隊ごと登るほうである');
  const 受優 = 組む(1, 2.2);
  確('兵で優る受け手も、丘へ遠隔兵を割く（押して出る側だから）',
    A.分遣の頃合い(受優.b, 受優.E[0], '弓鉄砲高地占拠'), '守勢ではない');
  A.setBattleMap(null);
}

console.log('');
if (咎.length) { console.log('★背いた事:'); for (const x of 咎) console.log('   ' + x); }
console.log('エラー:', 咎.length ? `${咎.length}件` : 'なし');
process.exit(咎.length ? 1 : 0);
