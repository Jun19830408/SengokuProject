/* ==========================================================================
   天下分け目（GDD 12.6）

   挑める条件、出す兵（出し惜しみができないこと）、集結、野の選び、
   六十四隊の盤、そして戦の跡（割譲・逃散・間柄・将の生き死に）を検める。
   ========================================================================== */
const path = require('path');
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const {
  initState, advanceMonth, migrateSave, 出せる兵, minGarrison,
  分け目の野, 野を探す, 直轄の石高, 版図の石高, 石高の順, 並びの隣か,
  天下分け目を挑めるか, 挑める家ら, 器量くらべ, 野を選ぶ側, 分け目の顔ぶれ, 分け目の兵,
  分け目の備えを組む, 集結の月数, 天下分け目を起こす, 分け目を進める,
  割譲できる城ら, 取る城を見立てる, 割譲の限り, 再び挑める月, 逃散の割, 兵を逃散させる, 上下の縁を解く,
  敗れた将の始末, 城を割譲する, 分け目の沙汰, 分け目の限り, 分け目の暮れ,
  分け目の盤を組む, 分け目の戦果, stepBattle, corpsMen, 圧す, 解す, 野の見立て, 挑める見込み,
  陣立てを敷く, 国が隣り合うか,
} = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};

/* 賽を固定する。もとへ戻すには Math.random = もとの賽 */
const もとの賽 = Math.random;
const 種を据える = (n) => { let 種 = n; Math.random = () => { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* 大身の家を二つこしらえる。城を配って石高と兵を持たせる。 */
function 大身の盤() {
  const s = initState('oda');
  const 国ら = [...new Set(s.castles.map((c) => c.kuni))];
  const 甲 = 'oda', 乙 = 'imagawa';
  /* 東西に分けて、隣り合う版図にする。 */
  const 並 = s.castles.slice().sort((a, b) => (a.x || 0) - (b.x || 0));
  const 半 = Math.floor(並.length / 2);
  並.forEach((c, i) => {
    c.faction = i < 半 ? 乙 : 甲;
    c.koku = Math.max(c.koku, 30000);
    c.local = Math.max(c.local, 1200);
    c.rost = null;
  });
  for (const g of s.generals) {
    const 城 = s.castles.find((c) => c.id === g.at);
    if (城) g.faction = 城.faction; else g.faction = 甲;
    g.captive = null;
    g.retinue = Math.max(g.retinue || 0, 200);
  }
  /* 当主を一人ずつ立てる。 */
  for (const f of [甲, 乙]) {
    const 己 = s.generals.filter((g) => g.faction === f);
    for (const g of 己) g.lord = false;
    if (己[0]) 己[0].lord = true;
    s.factions[f].本拠 = (s.castles.find((c) => c.faction === f) || {}).id;
  }
  /* 他の家は盤から下ろす（並びの隣どうしにするため）。 */
  s.armies = [];
  void 国ら;
  return { s, 甲, 乙 };
}

console.log('── 一　挑める条件');
{
  const { s, 甲, 乙 } = 大身の盤();
  確('直轄も版図も足りている', 直轄の石高(s, 甲) >= 2000000 && 版図の石高(s, 乙) >= 1200000,
    `${Math.round(直轄の石高(s, 甲) / 10000)}万石 × ${Math.round(版図の石高(s, 乙) / 10000)}万石`);
  確('石高の並びで隣り合っている', 並びの隣か(s, 甲, 乙));
  const 可 = 天下分け目を挑めるか(s, 甲, 乙);
  確('挑める', 可.ok, 可.why || '');
  確('挑める家に挙がる', 挑める家ら(s, 甲).includes(乙));

  /* 惣無事令を発していれば挑めない。 */
  const t = JSON.parse(JSON.stringify(s));
  t.惣無事令の控え = { [甲]: { y: t.year, m: t.month } };
  確('惣無事令を発したら挑めない', !天下分け目を挑めるか(t, 甲, 乙).ok,
    (天下分け目を挑めるか(t, 甲, 乙).why || '').slice(0, 24));

  /* 小身の家へは挑めない。 */
  const u = JSON.parse(JSON.stringify(s));
  const 小 = 'asakura';
  u.factions[小] = u.factions[小] || { name: '朝倉家', color: '#888' };
  const 一城 = u.castles.find((c) => c.faction === 乙);
  一城.faction = 小; 一城.koku = 10000;
  確('版図の足りぬ家へは挑めない', !天下分け目を挑めるか(u, 甲, 小).ok);

  /* 一度決した相手へは、信用が薄れるまで挑めない。 */
  const v = JSON.parse(JSON.stringify(s));
  v.分け目の控え = { [[甲, 乙].sort().join('|')]: { y: v.year, m: v.month, 勝: 甲, 負: 乙 } };
  v.relations[[甲, 乙].sort().join('|')] = { trust: 60, state: '中立', until: null };
  確('一度決した相手へは続けて挑めない', !天下分け目を挑めるか(v, 甲, 乙).ok,
    (天下分け目を挑めるか(v, 甲, 乙).why || '').slice(0, 30));
  v.year += 4;
  確('四年では、まだ挑めない', !天下分け目を挑めるか(v, 甲, 乙).ok);
  v.year += 1;
  確('五年経てばまた挑める', 天下分け目を挑めるか(v, 甲, 乙).ok, `${再び挑める月}ヶ月`);
  /* 信用を上げ下げしても、月が経たねば挑めない（誼まかせにしない）。 */
  const v2 = JSON.parse(JSON.stringify(s));
  v2.分け目の控え = { [[甲, 乙].sort().join('|')]: { y: v2.year, m: v2.month, 勝: 甲, 負: 乙 } };
  v2.relations[[甲, 乙].sort().join('|')] = { trust: 10, state: '中立', until: null };
  確('誼が薄れても、五年経たねば挑めない', !天下分け目を挑めるか(v2, 甲, 乙).ok);
}

console.log('\n── 一の二　挑める家がいないあいだは、盤に触れない');
{
  /* 月送りのたびに賽を引くと、それだけで賽の流れがずれ、天下分け目とは関わりの
     ない盤まで別の歴史になる（実測：三十年走らせて一度も起きていないのに、
     古い記録の試験が倒れた）。挑めるほどの家がいるかを先に検め、いなければ
     賽を引かずに切り上げる。 */
  const 素 = initState('oda');
  確('開いた盤では、挑める見込みがない', 挑める見込み(素) === false);
  const 大 = initState('oda');
  let 積 = 0;
  for (const c of 大.castles) { c.faction = 'oda'; c.koku = 200000; 積 += c.koku; }
  確('直轄が二百万石を超えれば見込みが立つ', 挑める見込み(大) === true, `${Math.round(積 / 10000)}万石`);
  /* 月送りを走らせても、挑める家がいなければ賽の流れは変わらない
     ――同じ種から同じ盤が出る。 */
  const 走 = (種0) => {
    let 種 = 種0;
    const 元 = Math.random;
    Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let u = initState('oda'); u.autoPlay = true;
    for (let m = 0; m < 24; m++) u = advanceMonth(u);
    Math.random = 元;
    return u.castles.map((c) => `${c.id}:${c.faction}:${c.local}`).join('|');
  };
  確('同じ種からは同じ盤が出る（触れが立たぬあいだ）', 走(9) === 走(9));
}

console.log('\n── 二　出す兵（出し惜しみができないこと）');
{
  const { s, 甲 } = 大身の盤();
  const 顔 = 分け目の顔ぶれ(s, 甲);
  const 兵 = 分け目の兵(s, 甲);
  const 総 = s.castles.filter((c) => c.faction === 甲).reduce((a, c) => a + 出せる兵(s, c), 0);
  確('自領のすべての城が出る', 顔.length === s.castles.filter((c) => c.faction === 甲
    && 出せる兵(s, c) > 0 && s.generals.some((g) => g.at === c.id && g.faction === 甲)).length,
    `${顔.length}城`);
  確('出す兵は「出せる兵」の総和に等しい', 兵 === 総, `${兵}人`);
  const 備 = 分け目の備えを組む(s, 甲);
  確('隊は三十二を超えない', 備.length <= 分け目の限り, `${備.length}隊`);
  確('城が多くても兵は落ちない', 備.reduce((a, x) => a + x.兵, 0) === 兵,
    `${備.reduce((a, x) => a + x.兵, 0)}人`);
}

console.log('\n── 三　野の選びと集結');
{
  const { s, 甲, 乙 } = 大身の盤();
  確('野は十枚ある', 分け目の野.length === 10, `${分け目の野.length}枚`);
  確('どの野にも守勢と攻勢の陣立てがある',
    分け目の野.every((f) => f.陣 && (f.陣.守.備 || []).length > 0 && (f.陣.攻.備 || []).length > 0),
    分け目の野.map((f) => `${f.陣.守.名}／${f.陣.攻.名}`).slice(0, 3).join('、') + ' …');
  確('陣立ては三十隊ぶんの立ち位置を出す',
    分け目の野.every((f) => 陣立てを敷く(f.陣.守.備, 30).length === 30
      && 陣立てを敷く(f.陣.攻.備, 30).length === 30));
  確('隊どうしが重ならない（二百歩以上あく）', (() => {
    for (const f of 分け目の野) {
      for (const 陣 of [f.陣.守, f.陣.攻]) {
        const ps = 陣立てを敷く(陣.備, 30);
        for (let i = 0; i < ps.length; i++) {
          for (let j = i + 1; j < ps.length; j++) {
            if (Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) < 190) return false;
          }
        }
      }
    }
    return true;
  })());
  const 器 = (f) => 器量くらべ(s, f);
  const 選 = 野を選ぶ側(s, 甲, 乙);
  確('器量くらべで野を選ぶ側が決まる', 選 === null || 選 === 甲 || 選 === 乙,
    `${器(甲)} 対 ${器(乙)} → ${選 ? (s.factions[選] || {}).name : 'どちらとも決まらず'}`);
  /* 相手が野を選ぶときの見立て。兵で劣る側は狭い野を選ぶ。 */
  {
    const 狭 = ['toride', 'airo', 'futakawa', 'ochiai', 'kougen'];
    let 狭を選んだ = 0;
    for (let i = 0; i < 40; i++) {
      const t = JSON.parse(JSON.stringify(s));
      /* 乙を兵で劣らせる（城の兵を削る） */
      for (const c of t.castles) if (c.faction === 乙) c.local = Math.round(c.local * 0.3);
      if (狭.includes(野の見立て(t, 乙, 甲))) 狭を選んだ++;
    }
    確('兵で劣る側は狭い野を選ぶ', 狭を選んだ >= 30, `${狭を選んだ}／40`);
  }
  const 月 = 集結の月数(s, 甲);
  確('集結の月数は一から半年', 月 >= 1 && 月 <= 6, `${月}ヶ月`);
  const w = 天下分け目を起こす(s, 甲, 乙, { 野: 'futakawa' });
  確('触れが立つ', !!w && w.挑 === 甲 && w.受 === 乙 && !!野を探す(w.野), w ? w.野 : '');
  確('待ち月が入る', w.残り >= 1 && w.残り === w.待ち, `${w.残り}ヶ月`);
  let n = 0;
  while (s.分け目 && s.分け目.残り > 0 && n < 12) { 分け目を進める(s); n++; }
  確('月を送れば兵が集まる', s.分け目 && s.分け目.残り === 0, `${n}ヶ月`);
}

console.log('\n── 四　六十四隊の盤');
{
  const { s, 甲, 乙 } = 大身の盤();
  s.player = 甲;
  天下分け目を起こす(s, 甲, 乙, { 野: 'daiheiya' });
  const 出せた = 分け目の兵(s, 甲);        // 盤を組むと帳から引かれるので、先に数える
  const 組 = 分け目の盤を組む(s, s.分け目, { 味方: 甲 });
  確('盤が組める', !!組 && !!組.b, 組 ? `${組.b.corps.length}隊` : '');
  const b = 組.b;
  const P = b.corps.filter((c) => c.side === 'P'), E = b.corps.filter((c) => c.side === 'E');
  確('片軍は三十二隊まで', P.length <= 分け目の限り && E.length <= 分け目の限り, `${P.length}隊 対 ${E.length}隊`);
  確('双方とも隊が立っている', P.length > 0 && E.length > 0);
  確('日暮れは常の合戦より遠い', b.dusk === 分け目の暮れ, `${b.dusk}`);
  確('互いに見えている（筋書きの野）', b.筋書き === true);
  const 兵 = (ls) => ls.reduce((a, c) => a + corpsMen(c), 0);
  確('盤に載った兵は、出せる兵と釣り合う', Math.abs(兵(P) - 出せた) < 出せた * 0.02,
    `盤${兵(P)}人 対 台帳${出せた}人`);
  /* 両軍が離れて向き合っているか（陣が重なっていないこと）。 */
  const 平 = (ls) => ({ x: ls.reduce((a, c) => a + c.x, 0) / ls.length, y: ls.reduce((a, c) => a + c.y, 0) / ls.length });
  const a = 平(P), e = 平(E);
  const 隔 = Math.hypot(a.x - e.x, a.y - e.y);
  確('両軍は千五百歩以上離れて向かい合う', 隔 > 1500, `${Math.round(隔)}歩`);
  /* 少し回して、盤が動くことを見る（布陣の段から戦へ移す）。 */
  b.phase = 'fight';
  for (let i = 0; i < 200; i++) stepBattle(b, 0.5);
  確('盤が回る', b.t > 0 && b.corps.some((c) => c.order !== '待機'), `t=${Math.round(b.t)}秒`);
  const 果 = 分け目の戦果(b, 甲);
  確('戦果が数えられる', 果.出した兵 > 0 && 果.隊 > 0,
    `出した兵${果.出した兵}／崩れた隊${果.崩れた隊}`);
}

console.log('\n── 四の三　持ち場（高みと押さえ）');
{
  /* 盤の作りと戦の賽を固定する（遊ぶ人の了解「はい」）。固定しないと、賽の目しだいで通ったり落ちたりした。
     種は、ほかと比べずに初めの一を選んだ */
  種を据える(1);
  const { s, 甲, 乙 } = 大身の盤();
  s.player = 甲;
  天下分け目を起こす(s, 甲, 乙, { 野: 'toride' });
  s.分け目.野 = 'toride';
  const 組 = 分け目の盤を組む(s, s.分け目, { 味方: 甲 });
  const b = 組.b; b.phase = 'fight';
  const 役数 = {};
  for (const c of b.corps) 役数[c.役 || '—'] = (役数[c.役 || '—'] || 0) + 1;
  確('隊に役がついている', (役数['高み'] || 0) > 0 && (役数['押さえ'] || 0) > 0 && (役数['本隊'] || 0) > 0,
    Object.entries(役数).map(([k, v]) => `${k}${v}`).join('・'));
  確('高みと押さえには持ち場がある',
    b.corps.filter((c) => c.役 === '高み' || c.役 === '押さえ').every((c) => c.持ち場 && c.持ち場.縄 > 0));
  確('本隊には持ち場がない', b.corps.filter((c) => c.役 === '本隊').every((c) => !c.持ち場));
  /* 総大将は本陣に座り、前線より後ろにいる。 */
  for (const side of ['P', 'E']) {
    const 大将 = b.corps.find((c) => c.side === side && c.gen && c.gen.lord);
    const 前 = b.corps.filter((c) => c.side === side && c.役 !== '本陣');
    const 敵 = b.corps.filter((c) => c.side !== side);
    const 中 = { x: 敵.reduce((a, c) => a + c.x, 0) / 敵.length, y: 敵.reduce((a, c) => a + c.y, 0) / 敵.length };
    const 将まで = 大将 ? Math.hypot(大将.x - 中.x, 大将.y - 中.y) : 0;
    const 前まで = 前.reduce((a, c) => a + Math.hypot(c.x - 中.x, c.y - 中.y), 0) / Math.max(1, 前.length);
    確(`${side}の総大将は本陣に座る`, !!大将 && 大将.役 === '本陣' && 将まで > 前まで,
      大将 ? `${大将.gen.name}　敵まで${Math.round(将まで)}歩（前線は${Math.round(前まで)}歩）` : 'なし');
  }

  const 初 = new Map(b.corps.map((c) => [c.id, { x: c.x, y: c.y }]));
  /* 自分から離れた歩：槍を合わせていない間に、持ち場から遠ざかった分（戻れば減る） */
  const 自離 = new Map(b.corps.filter((c) => c.役 === '高み').map((c) => [c.id, { 隔: 0, 歩: 0, 槍: false }]));
  for (let i = 0; i < 2400; i++) {
    stepBattle(b, 0.25);
    for (const c of b.corps) {
      const k = 自離.get(c.id);
      if (!k) continue;
      const p = 初.get(c.id), 隔 = Math.hypot(c.x - p.x, c.y - p.y), 槍 = c.squads.some((q) => q.men > 0 && q.engaged);
      if (!槍 && !k.槍) k.歩 = Math.max(0, k.歩 + 隔 - k.隔);
      k.隔 = 隔; k.槍 = 槍;
    }
  }
  const 離 = (役) => {
    const ls = b.corps.filter((c) => c.役 === 役 && !c.dead && !c.destroyed && !c.routed);
    if (!ls.length) return 0;
    return Math.round(ls.reduce((a, c) => {
      const p = 初.get(c.id); return a + Math.hypot(c.x - p.x, c.y - p.y);
    }, 0) / ls.length);
  };
  const 高離 = 離('高み'), 別離 = 離('別働');
  /* 縄には見切りがある（GDD 12.6）。

     高みを押さえる値打ちがあるのは、そこが争われているあいだだけである。
     もとは縄の内に敵が来なくても永久に守備のままで、六十四隊の盤では
     二十八隊が縄に繋がれ、そのうち十五隊が一歩も動かぬまま戦が終わっていた
     ――遊ぶ側の申し出は「決戦で委任しても一部の部隊しか動かない」であった。
     いまは二分のあいだ縄の内に敵が来なければ縄を解き、常の隊として戦う。

     ゆえに「持ち場を離れない」は、縄を抱えているあいだの話になる。
     縄を抱えたままの隊は八百歩の内に留まり、見限った隊は戦へ向かう。

     測るのは、隊が自分から離れた分である。持ち場で槍を合わせた隊は、敵に押されて下がる（種一では一隊が
     五千歩ほど押し下げられた）。それは持ち場を捨てたのではないので、押された分は控えとして書き出すだけにする */
  const 縄持ち = b.corps.filter((c) => c.役 === '高み' && c.持ち場
    && !c.dead && !c.destroyed && !c.routed);
  const 均 = (f) => (縄持ち.length ? Math.round(縄持ち.reduce((a, c) => a + f(c), 0) / 縄持ち.length) : 0);
  const 縄離 = 均((c) => 自離.get(c.id).歩), 隔ら = 縄持ち.map((c) => Math.round(自離.get(c.id).隔)).sort((a, z) => z - a);
  確('縄を抱えている高みの隊は、自分からは持ち場を離れない（八百歩の内）', 縄離 < 800,
    `${縄離}歩（${縄持ち.length}隊。敵に押された分も入れた隔たりは平均${均((c) => 自離.get(c.id).隔)}歩、遠い順に ${隔ら.slice(0, 3).join('・')}歩）`);
  確('敵の来ない高みは、いつまでも抱えない',
    縄持ち.length < b.corps.filter((c) => c.役 === '高み' && !c.dead && !c.destroyed).length
    || 高離 < 800,
    `縄を抱えたまま ${縄持ち.length}隊／高みの隊 `
    + `${b.corps.filter((c) => c.役 === '高み' && !c.dead && !c.destroyed).length}隊`);
  確('別働の隊は大きく回る（千五百歩より遠く）', 別離 === 0 || 別離 > 1500, `${別離}歩`);

  /* 遊ぶ側が手を離して委任に戻した隊は、縄が解けて近い敵に当たる。

     確かめるのは、まだ縄を抱えている高みの隊である。もとは高みの隊の初めの一つを選んで
     いたが、その隊は縄の見切り（二分）で既に縄を解き、常の隊として斬り合っていることが
     ある。前線が動かなければ三百秒で百歩も動かず、賽の目しだいで落ちた（賽を固定すると、
     どの版の作りでも同じに落ちる）。持ち場で槍を合わせた隊も、戦っている */
  const 高 = 縄持ち[0] || null;
  if (高) {
    高.持ち場 = null;                       // 画面の「委任に戻す」がこれを行う
    const 前 = { x: 高.x, y: 高.y };
    let 噛んだ = false;
    for (let i = 0; i < 1200; i++) {
      stepBattle(b, 0.25);
      if (高.squads.some((q) => q.engaged)) 噛んだ = true;
    }
    const 動 = Math.round(Math.hypot(高.x - 前.x, 高.y - 前.y));
    確('縄を解けば持ち場を離れて戦う', 高.dead || 高.destroyed || 動 > 100 || 噛んだ,
      `${動}歩${噛んだ ? '・槍を合わせた' : ''}`);
  } else console.log('  （縄を抱えた高みの隊が残っていないので、縄を解く確かめは見送った）');
  Math.random = もとの賽;
}

console.log('\n── 四の二　兵の出納');
{
  const { s, 甲, 乙 } = 大身の盤();
  s.player = 甲;
  天下分け目を起こす(s, 甲, 乙, { 野: 'daiheiya' });
  const 帳 = () => s.castles.filter((c) => c.faction === 甲).reduce((a, c) => a + (c.local || 0), 0)
    + s.generals.filter((gg) => gg.faction === 甲 && !gg.captive).reduce((a, gg) => a + (gg.retinue || 0), 0);
  const 城のみ = () => s.castles.filter((c) => c.faction === 甲).reduce((a, c) => a + (c.local || 0), 0);
  const 前 = 帳(), 前城 = 城のみ();
  const 出せた = 分け目の兵(s, 甲);
  const 組 = 分け目の盤を組む(s, s.分け目, { 味方: 甲 });
  const 後 = 帳(), 後城 = 城のみ();
  const 盤兵 = 組.b.corps.filter((c) => c.side === 'P')
    .reduce((a, c) => a + c.squads.reduce((t, q) => t + q.men, 0), 0);
  /* 隊の頭の手勢（直属）は、戦が終わるまで将の帳に載ったままである（常の野戦と同じ）。
     引かれるのは、それ以外――城の在地の兵と、供の将の手勢である。 */
  const 盤の直属 = 組.b.corps.filter((c) => c.side === 'P')
    .reduce((a, c) => a + c.squads.filter((q) => q.origin === '直属').reduce((t, q) => t + q.men, 0), 0);
  確('盤へ出した兵は、国の帳から引かれている',
    Math.abs((前 - 後) - (盤兵 - 盤の直属)) < 盤兵 * 0.02,
    `帳 ${前}→${後}（−${前 - 後}）／盤 ${盤兵}（うち直属 ${盤の直属}）`);
  確('引かれた兵は「出せる兵」に釣り合う', Math.abs(出せた - (前 - 後)) < 出せた * 0.05,
    `出せる兵 ${出せた}／引かれた ${前 - 後}`);
  確('留守居は城に残る', 後城 > 0 && 後城 < 前城, `${前城}→${後城}人`);
}

console.log('\n── 五　戦の跡');
{
  const { s, 甲, 乙 } = 大身の盤();
  /* 旗の下の家を一つ作る（沙汰で独り立ちするのを見る）。 */
  const 丙 = 'takeda';
  const 城 = s.castles.filter((c) => c.faction === 乙).slice(0, 2);
  for (const c of 城) c.faction = 丙;
  for (const g of s.generals) if (城.some((c) => c.id === g.at)) g.faction = 丙;
  s.relations[[乙, 丙].sort().join('|')] = { trust: 70, state: '臣従', master: 乙, until: null };
  /* 丙へ回した城が本拠だったなら、本拠を据え直す（渡らぬ城として残る）。 */
  if (!s.castles.some((c) => c.id === s.factions[乙].本拠 && c.faction === 乙)) {
    s.factions[乙].本拠 = (s.castles.find((c) => c.faction === 乙) || {}).id;
  }

  const 並 = 割譲できる城ら(s, 甲, 乙);
  確('渡せる城が並ぶ', 並.length > 0, `${並.length}城`);
  確('本拠は渡せない', !並.some((c) => c.id === (s.factions[乙] || {}).本拠));
  const 見立 = 取る城を見立てる(s, 甲, 乙);
  確('AI の見立ては十城まで', 見立.length <= 割譲の限り && 見立.length > 0, `${見立.length}城`);

  const 前の兵 = s.castles.filter((c) => c.faction === 乙).reduce((a, c) => a + c.local, 0);
  const 出た将ら = s.generals.filter((g) => g.faction === 乙).map((g) => g.id);
  const 報 = [];
  const 跡 = 分け目の沙汰(s, { 勝: 甲, 負: 乙, 城ら: 見立, 敗走兵: 6000, 出した兵: 20000,
    出た将ら, 告げる: (t) => 報.push(t) });

  確('城が渡った', 跡.渡った城.length > 0 && 跡.渡った城.every((id) =>
    s.castles.find((c) => c.id === id).faction === 甲), `${跡.渡った城.length}城`);
  確('渡る城は十まで', 跡.渡った城.length <= 割譲の限り, `${跡.渡った城.length}／${割譲の限り}城`);
  確('敗者の本拠は残る',
    s.castles.some((c) => c.id === (s.factions[乙] || {}).本拠 && c.faction === 乙));
  確('渡った城の武将は敗者のまま', s.generals.every((g) => !跡.渡った城.includes(g.at) || g.faction !== 乙)
    && s.generals.some((g) => g.faction === 乙), '本拠へ引き移る');
  const 割 = 逃散の割(6000, 20000);
  確('逃散の割は敗走の割に連れる', Math.abs(跡.割 - 割) < 1e-9 && 割 > 0.05 && 割 < 0.2,
    `${Math.round(割 * 1000) / 10}%`);
  const 後の兵 = s.castles.filter((c) => c.faction === 乙).reduce((a, c) => a + c.local, 0);
  確('兵が逃げ散っている', 後の兵 < 前の兵 && 跡.逃散 > 0, `${前の兵}→${後の兵}`);
  確('旗の下の家が独り立ちした',
    (s.relations[[乙, 丙].sort().join('|')] || {}).state === '中立'
    && (s.relations[[乙, 丙].sort().join('|')] || {}).trust === 0, 跡.解けた.join(','));
  確('勝者との信用は六十', Math.round((s.relations[[甲, 乙].sort().join('|')] || {}).trust) === 60);
  確('同じ相手への控えが残る', !!(s.分け目の控え || {})[[甲, 乙].sort().join('|')]);
  確('触れは畳まれる', s.分け目 == null);
  確('当主は捕らわれない', !s.generals.some((g) => g.lord && g.captive));
  const 討 = 跡.討.length, 捕 = 跡.捕.length;
  確('討死は捕縛より稀', 討 <= Math.max(1, 捕), `討死${討}／捕縛${捕}／出た将${出た将ら.length}`);
}

console.log('\n── 五の二　渡るのは接した国の城だけ');
{
  /* 飛び地を作らない（GDD 12.6）。

     遊ぶ側の記録（一五七〇年二月）では、陸奥の南部家が豊後の大友家を破って
     九州の十城を得、さらに薩摩の島津家を破って十城を得ていた。遊ぶ側の
     申し出は「突然、九州のほうに東北の南部家が現れた」であった。 */
  const s = initState('oda');
  const 名 = (f) => ((s.factions[f] || {}).name || f);
  const 国ら = (f) => [...new Set(s.castles.filter((c) => c.faction === f).map((c) => c.kuni))];
  const 探 = (re) => Object.keys(s.factions).find((f) => re.test(名(f))
    && s.castles.some((c) => c.faction === f));
  const 陸奥 = 探(/南部/), 薩摩 = 探(/島津/), 豊後 = 探(/大友/);
  確('陸奥と九州の家が盤にある', !!陸奥 && !!薩摩 && !!豊後,
    `${名(陸奥)}（${国ら(陸奥).join('・')}）／${名(薩摩)}（${国ら(薩摩).join('・')}）／${名(豊後)}（${国ら(豊後).join('・')}）`);
  if (陸奥 && 薩摩 && 豊後) {
    確('陸奥の家は、九州の家から城を取れない（島津）',
      割譲できる城ら(s, 陸奥, 薩摩).length === 0 && 取る城を見立てる(s, 陸奥, 薩摩).length === 0);
    確('陸奥の家は、九州の家から城を取れない（大友）',
      割譲できる城ら(s, 陸奥, 豊後).length === 0 && 取る城を見立てる(s, 陸奥, 豊後).length === 0);
    const 隣 = 割譲できる城ら(s, 薩摩, 豊後);
    確('隣り合う家からは取れる', 隣.length > 0,
      隣.slice(0, 5).map((c) => `${c.name}(${c.kuni})`).join('・'));
    確('取れるのは接した国の城だけ',
      隣.every((c) => 国ら(薩摩).some((k) => c.kuni === k || 国が隣り合うか(s, k, c.kuni))),
      [...new Set(隣.map((c) => c.kuni))].join('・'));
  }
}

console.log('\n── 六　記録に残る');
{
  const { s, 甲, 乙 } = 大身の盤();
  天下分け目を起こす(s, 甲, 乙, { 野: 'yato' });
  /* 記録は JSON を圧して置く。同じ道で往復させる。 */
  const 戻 = JSON.parse(解す(圧す(JSON.stringify(s))));
  /* 野を選ぶのは器量で上回った側である（望んだ野が通るのは挑んだ側が選ぶときだけ）。
     ここで見るのは往復で崩れぬことなので、決まった野と比べる。 */
  確('集結の最中でも記録に収まる', !!戻.分け目 && 戻.分け目.野 === s.分け目.野
    && 戻.分け目.残り === s.分け目.残り, `あと${戻.分け目.残り}ヶ月・野 ${戻.分け目.野}`);
  const 古 = JSON.parse(JSON.stringify(s));
  delete 古.分け目;
  const m = migrateSave(古);
  確('分け目を知らぬ古い記録も読める', !!m && m.分け目 == null);
}

console.log('');
if (咎.length) { console.log('★背いた事:'); for (const x of 咎) console.log('   ' + x); }
console.log('エラー:', 咎.length ? `${咎.length}件` : 'なし');
process.exit(咎.length ? 1 : 0);
