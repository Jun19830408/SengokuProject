/* 十日刻みの進め方と、出陣の支度・急報・街道の軍への下知（GDD 7.1。キャンペーンだけ）。

   遊ぶ側の申し出は「軍事フェーズとして今のマップ上の軍勢の動きだけ10日ごとに進め、１ヶ月で3ターンに分ける」「他家に
   攻める場合ですが、対象の家には準備の段階で急報として報告させるほうがいいですよね(自軍が攻められるときも)？」であった。

     一　日付：月送りは一日・十日・二十日と進み、政務は月が替わるときだけ動く。風雲モードは月ごとのまま
     二　支度：軍は十日の支度をしてから発ち、十日に六十五キロ進む。支度のあいだは城にいて、蔵の米を食う
     三　急報：狙われた城の家へ、支度の段階で知らせる。兵の数は、発つ城を偵察してあるときだけ
     四　下知：支度の取りやめ・引き返す・待つ・行き先を変える。兵も将も米も、途中で失われない
     五　待つ軍のいる所を敵が通れば、行き合って野戦になる
     六　強攻は、同じ城へ三十日に一度まで */
const path = require('path');
console.error = () => {};
let 種 = 0x70a5;
Math.random = function () {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { initState, findPath, newRoster, relOf, 時, 時を進める, advanceMonth, 軍令, 城の兵, 支度を解いて守る, 城に在る軍, 囲みの様子,
  支度のさなかか, 行き合いを拾う, 一足, marchMonthsOf, 道のりの尺 } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 人 = (n) => Math.round(n).toLocaleString('ja-JP');
const 名 = (s, id) => (s.castles.find((c) => c.id === id) || {}).name || '';
const 城 = (s, id) => s.castles.find((c) => c.id === id);
const 軍 = (s, id) => s.armies.find((a) => a.id === id);
const 進 = (s) => 時を進める(s, s);
const 報 = (s) => s.monthEvents || [];

/* 遊ぶ家の城と、そこから道が一つ先の他家の城 */
function 隣の組(s, 条 = () => true) {
  for (const c of s.castles.filter((x) => x.faction === s.player)) {
    for (const d of s.castles) {
      if (!d.faction || d.faction === c.faction || String(d.faction).startsWith('_')) continue;
      const p = findPath(c.id, d.id) || [];
      if (p.length === 2 && ['同盟', '従属', '臣従', '不可侵'].every((k) => relOf(s, c.faction, d.faction).state !== k) && 条(c, d, p)) return { 自: c, 敵: d, 道: p };
    }
  }
  return null;
}
/* 隣の敵の城まで、ちょうどよい遠さ（下から上まで。街道の尺）の組がある家で始めた盤。家は順に探す */
function 遠い組(下, 上) {
  const s = initState('oda');
  for (const c of s.castles) for (const d of s.castles) {
    if (!c.faction || !d.faction || c.faction === d.faction || String(c.faction + d.faction).includes('_')) continue;
    const p = findPath(c.id, d.id) || [], 尺 = p.length === 2 ? 道のりの尺(p, c.faction) : 0;
    if (尺 < 下 || 尺 > 上 || ['同盟', '従属', '臣従', '不可侵'].some((k) => relOf(s, c.faction, d.faction).state === k)) continue;
    if (!s.generals.some((g) => g.at === c.id && g.faction === c.faction) || !s.generals.some((g) => g.at === d.id && g.faction === d.faction)) continue;
    const t = initState(c.faction);
    return { s: t, 自: 城(t, c.id), 敵: 城(t, d.id), 道: p, 尺, 家: c.faction };
  }
  return null;
}
/* 軍を一つ、ある城から出す（遊ぶ人の出陣と同じ形）。城から兵と米を引く */
function 出す(s, id, 家, 元, 先, 兵, 他 = {}) {
  const 将 = s.generals.find((g) => g.at === 元.id && g.faction === 家 && !g.captive && !g.lord) || s.generals.find((g) => g.at === 元.id && g.faction === 家 && !g.captive);
  const 手 = 将 ? 将.retinue || 0 : 0;
  if (将) 将.at = null;
  const 地 = Math.max(0, 兵 - 手), 米 = Math.round(兵 * 0.6);
  元.local = Math.max(0, 元.local - 地); 元.food -= 米;
  const a = 時.支度を付ける(s, { id, faction: 家, from: 元.id, gens: 将 ? [将.id] : [], local: 地, localTrain: 66, rost: newRoster(地, `arm-${id}`),
    men: 地 + 手, at: 元.id, path: findPath(元.id, 先.id), prog: 0, food: 米, target: 先.id, ...他 }, 1);
  s.armies.push(a);
  if (家 === s.player && 先.faction !== 家) {
    s.campaigns = [...(s.campaigns || []), { id: `c-${id}`, target: 先.id, from: 元.id, leader: 将 ? 将.id : null, leaderName: 将 ? 将.name : '総大将',
      armies: [id], arrived: [], y: s.year, m: s.month, decided: null, waited: 0 }];
  }
  return a;
}

console.log('── 一　日付と、月ごとの政務');
{
  let s = initState('oda'); const 初 = { y: s.year, m: s.month, 金: s.factions.oda.gold };
  確('始まりは一日', 時.日付(s) === `${初.y}年${初.m}月1日` && 時.政務の日か(s), 時.日付(s));
  const 金 = [s.factions.oda.gold], 日 = [時.日付(s)];
  for (let i = 0; i < 3; i++) { s = 進(s); 日.push(時.日付(s)); 金.push(s.factions.oda.gold); }
  確('一度押すごとに十日・二十日・翌月一日と進む', 日[1].endsWith(`${初.m}月10日`) && 日[2].endsWith(`${初.m}月20日`) && 日[3].endsWith('月1日') && s.month === (初.m % 12) + 1, 日.join('→'));
  確('年貢や禄などの金の出入りは、月が替わるときだけ', 金[0] === 金[1] && 金[1] === 金[2] && 金[3] !== 金[2], 金.map((x) => Math.round(x)).join('→'));
  const t = initState('oda'), u = 進({ ...structuredClone(t), 風雲: { 城: t.factions.oda.本拠 } });
  確('風雲モードは、一度押せばひと月進む', u.month === (初.m % 12) + 1 && 時.日付({ ...u, 風雲: {} }) === `${u.year}年${u.month}月`, `${初.m}月→${u.month}月`);
  確('先の日付は、月と年をまたいでも正しい', 時.先の日付({ year: 1560, month: 12, 旬: 2 }, 1) === '1561年1月1日' && 時.先の日付({ year: 1560, month: 5, 旬: 0 }, 2) === '5月20日' && 時.先の日付({ year: 1560, month: 5, 旬: 1 }, 2) === '6月1日');
  確('間の書きは、月と日に分けて書く', 時.間の書き({}, 4) === '1か月10日' && 時.間の書き({}, 2) === '20日' && 時.間の書き({}, 0) === '0日' && 時.間の書き({ 風雲: {} }, 2) === '2か月');
  /* 月ごとに進めていた頃の記録。その月に決めた印と、待った長さを直して、一日から続ける */
  const v = initState('oda'), 札 = `${v.year}-${v.month}`; delete v.旬; const c = v.castles[0];
  v.armies = [{ id: 'K1', faction: 'oda', from: v.factions.oda.本拠, at: v.factions.oda.本拠, path: [v.factions.oda.本拠], prog: 0, gens: [v.generals.find((g) => g.faction === 'oda' && !g.lord).id], local: 500, men: 800, food: 900, 在陣: v.factions.oda.本拠, 在陣待ち: 2, rost: null }];
  v.sieges = [{ castleId: c.id, armyId: 'K1', months: 2, decided: 札 }];
  v.campaigns = [{ id: 'C1', target: c.id, from: v.factions.oda.本拠, armies: ['K1'], arrived: ['K1'], decided: 札, waited: 1 }];
  const w = H.migrateSave(structuredClone(v)), z = H.migrateSave(structuredClone(w));
  確('前の記録は、一日から続く。この回に決めた印と、待った長さも引き継ぐ', w.旬 === 0 && w.sieges[0].decided === 時.刻みの札(w) && w.sieges[0].months === 2 && w.campaigns[0].decided === 時.刻みの札(w)
    && w.campaigns[0].waited === 3 && w.armies[0].在陣待ち === 6, JSON.stringify([w.旬, w.sieges[0].decided, w.campaigns[0].waited, w.armies[0].在陣待ち]));
  確('もう一度読み込んでも、二重には直さない', z.campaigns[0].waited === 3 && z.armies[0].在陣待ち === 6);
}

console.log('── 二　支度をしてから発つ');
{
  let s = initState('oda'); const 組 = 隣の組(s, (c, d, p) => 道のりの尺(p, 'oda') > 20 && 道のりの尺(p, 'oda') <= 65) || 隣の組(s);
  const { 自, 敵 } = 組, 尺 = 道のりの尺(組.道, 'oda');
  const a = 出す(s, 'P1', 'oda', 自, 敵, 600), 米 = a.food;
  確('下知の日には、まだ城にいる', a.支度 === 1 && 時.着くまでの刻み(s, a) === 1 + Math.ceil(尺 / 65), `${自.name}から${敵.name}まで${Math.round(尺)}キロ・着くまで${時.着くまでの刻み(s, a)}刻み`);
  s = 進(s); let b = 軍(s, 'P1');
  確('十日のあいだ支度をし、動かない', !!b && b.支度 === 0 && b.prog === 0 && b.at === 自.id && b.path.length === 2);
  確('支度のあいだは軍の米が減らず、城の蔵から食う', !!b && b.food === 米);
  s = 進(s); b = 軍(s, 'P1');
  const 着いた = !b || b.at === 敵.id, 進んだ = !!b && b.prog > 0;
  確('次の十日で歩き出し、六十五キロまでなら着く', 尺 <= 65 ? 着いた : 進んだ, b ? `いる所${名(s, b.at)}・区間の${Math.round((b.prog || 0) * 100)}％` : '戦で退いた');
  const 遠 = [30, 65, 66, 130, 131, 500].map((x) => 時.支度の刻み(x));
  確('遠い城の兵を呼ぶ軍の支度は、六十五キロまで十日・百三十キロまで二十日・その先は三十日', 遠.join() === '1,1,2,2,3,3', 遠.map((x) => `${x}0日`).join('／'));
}

console.log('── 三　支度の段階の急報');
{
  const 起こす = (偵察) => {
    const s = initState('oda'), { 自, 敵 } = 隣の組(s);
    敵.local = 6000; 敵.food = 60000;
    if (偵察) s.intel = { ...(s.intel || {}), [敵.id]: { y: s.year, m: s.month } };
    const a = 出す(s, 'E1', 敵.faction, 敵, 自, 3000, { 支度: 2 });
    a.支度 = 2;
    return { s, 自, 敵, a };
  };
  const { s, 自, 敵 } = 起こす(false);
  確('狙われた家のほかに、支度の中身は知れない（支度を始めた日）', !城に在る軍(s, 敵, {}).some((q) => q.軍.id === 'E1') && 支度のさなかか(s, 敵));
  const t = 進(s), 文 = 報(t), 急 = 文.find((x) => x.includes('【急報】') && x.includes(自.name)) || '';
  確('支度の段階で急報が来る（家・発つ城・狙われた城・着く日）', 急.includes(t.factions[敵.faction].name) && 急.includes(敵.name) && 急.includes('兵を集めている') && /早ければ.*日に着く/.test(急), 急);
  確('偵察していなければ、兵の数は分からない', 急.includes('兵の数はまだ分からない'));
  const u = 進(t), 急2 = 報(u).find((x) => x.includes('【急報】') && x.includes(自.name)) || '';
  確('発ったときに、兵の数を添えてもう一度だけ知らせる', /を発ち、/.test(急2) && /3,000人/.test(急2), 急2);
  const q = 囲みの様子(t, 城(t, 自.id), { 月数: marchMonthsOf });
  確('狙われた城の札に、いつ着くかが出る', !!q && q.迫る.length === 1 && q.迫る[0].支度中 && /日に着く$/.test(q.迫る[0].着), q ? q.迫る[0].着 : '—');
}

console.log('── 四　支度の取りやめと、街道の軍への下知');
{
  const { s: s0, 自, 敵, 家, 尺 } = 遠い組(75, 130);
  const 総 = (s) => 城の兵(s, 城(s, 自.id)) + s.armies.filter((a) => a.faction === 家).reduce((t, a) => t + a.men, 0);
  const 前兵 = 総(s0), 前米 = 城(s0, 自.id).food, 前金 = s0.factions[家].gold;
  const a = 出す(s0, 'O1', 家, 城(s0, 自.id), 城(s0, 敵.id), 600); a.運び賃 = 30; s0.factions[家].gold -= 30;
  console.log(`     ${s0.factions[家].name}で始め、${自.name}から${敵.name}（${Math.round(尺)}キロ）へ${人(a.men)}人を出す`);
  確('自家の支度中の軍には下知を出せる', 軍令.下知できる軍か(s0, a));
  { const s = structuredClone(s0), r = 軍令.支度を取りやめさせる(s, 軍(s, 'O1'));
    確('支度を取りやめると、兵も将も米も運び賃も戻る', r.ok && !軍(s, 'O1') && 総(s) === 前兵 && 城(s, 自.id).food === 前米 && s.factions[家].gold === 前金 && !(s.campaigns || []).length, r.文); }
  let s = 進(s0); s = 進(s);
  const 道 = 軍(s, 'O1');
  if (!道 || !(道.prog > 0)) 確('道の半ばに出た', false, `尺${Math.round(尺)}`);
  else {
    確('道の半ばに出た', true, 軍令.いまいる所(道).文);
    { const t = structuredClone(s), b = 軍(t, 'O1'), 割 = b.prog, 米 = b.food, 兵 = b.men, r = 軍令.引き返させる(t, b);
      確('引き返せば、いまいる所から向きを変える（進んだぶんを戻る）', r.ok && b.帰陣 && b.target === 自.id && b.path[0] === 敵.id && b.path[1] === 自.id && Math.abs(b.prog - (1 - 割)) < 1e-9 && !(t.campaigns || []).length, r.文);
      const 城米 = 城(t, 自.id).food, 城兵 = 城の兵(t, 城(t, 自.id));
      let u = t, n = 0; while (軍(u, 'O1') && n < 6) { u = 進(u); n++; }
      確('着けば軍を解き、兵と将と米が城に戻る', !軍(u, 'O1') && 城の兵(u, 城(u, 自.id)) >= 城兵 + 兵 - 5 && 報(u).some((x) => x.includes('軍を解いた')), `${n}刻みで着いた・城兵${人(城兵)}→${人(城の兵(u, 城(u, 自.id)))}人`);
    }
    { const t = structuredClone(s), b = 軍(t, 'O1'), 割 = b.prog; 軍令.待たせる(t, b); const u = 進(t), c = 軍(u, 'O1');
      確('待てと命じれば、その場に留まり、軍の米だけを食う', !!c && c.prog === 割 && c.food < b.food && c.待つ);
      軍令.進ませる(u, c); const w = 進(u), d = 軍(w, 'O1');
      確('進めと命じれば、また歩き出す', !d || d.prog !== 割 || d.at !== 自.id); }
    { const t = structuredClone(s), b = 軍(t, 'O1');
      const 先ら = 軍令.変えられる行き先ら(t, b);
      const 味 = 先ら.find((x) => x.c.faction === 家 && x.c.id !== 自.id), 他 = 先ら.find((x) => x.c.faction !== 家 && x.c.id !== 敵.id && !['同盟', '従属', '臣従', '不可侵'].includes(relOf(t, 家, x.c.faction).state));
      確('行き先を変えられる城が、近い順に出る', 先ら.length > 2 && 先ら.every((x, i) => !i || 先ら[i - 1].r.尺 <= x.r.尺), 先ら.slice(0, 4).map((x) => `${x.c.name}${Math.round(x.r.尺)}km`).join('・'));
      if (味) { const u = structuredClone(t), r = 軍令.行き先を変える(u, 軍(u, 'O1'), 味.c.id, (x, k) => `${k}-t`); 確('自家の城へ向け直せる', r.ok && 軍(u, 'O1').target === 味.c.id && !(u.campaigns || []).length, r.文); }
      if (他) { const u = structuredClone(t), r = 軍令.行き先を変える(u, 軍(u, 'O1'), 他.c.id, (x, k) => `${k}-t`);
        const 役 = (u.campaigns || []).find((c) => c.target === 他.c.id);
        確('別の敵の城へ向け直せば、そこへの戦役になる', r.ok && !!役 && 役.armies.join() === 'O1' && (u.campaigns || []).length === 1 && !軍(u, 'O1').支度, r.文); } }
  }
}

console.log('── 五　待つ軍のいる所を、敵が通る');
{
  const { s, 自, 敵, 家 } = 遠い組(30, 130);
  const 味 = 出す(s, 'W1', 家, 自, 敵, 800), 来 = 出す(s, 'W2', 敵.faction, 敵, 自, 700);
  delete 味.支度; delete 来.支度;
  const 拾 = (待, 行) => 行き合いを拾う(s, new Map([['W1', [待]], ['W2', [行]]])).length;
  const 止 = (p) => 一足(自.id, 敵.id, p, p, 0, 1);
  確('道の半ばで待つ軍の所を敵が通れば、行き合う', 拾(止(0.5), 一足(敵.id, 自.id, 0, 1, 0, 1)) === 1);
  確('敵がまだ手前なら、行き合わない', 拾(止(0.5), 一足(敵.id, 自.id, 0, 0.3, 0, 1)) === 0);
  確('通り過ぎた後の敵とは、行き合わない', 拾(止(0.5), 一足(敵.id, 自.id, 0.6, 1, 0, 1)) === 0);
  確('城の前で待つ軍には、そこへ着く敵が当たる', 拾(止(0), 一足(敵.id, 自.id, 0.4, 1, 0, 1)) === 1);
  確('双方とも待っていれば、行き合わない', 拾(止(0.5), 一足(敵.id, 自.id, 0.5, 0.5, 0, 1)) === 0);
}

console.log('── 六　強攻の間と、着いた敵');
{
  const s = initState('oda'), sg = { castleId: 'x', armyId: 'y', months: 1, decided: null };
  確('まだ強攻していなければ、いつでも仕掛けられる', 時.強攻の間があいたか(s, sg));
  時.強攻を記す(s, sg); let t = { ...s, 旬: 1 };
  確('十日後・二十日後は、まだ仕掛けられない', !時.強攻の間があいたか(t, sg) && !時.強攻の間があいたか({ ...s, 旬: 2 }, sg), `次は${時.次の強攻の日(t, sg)}`);
  確('三十日あければ、また仕掛けられる', 時.強攻の間があいたか({ ...s, month: s.month % 12 + 1, year: s.year + (s.month === 12 ? 1 : 0), 旬: 0 }, sg));
  const u = initState('oda'), { 自, 敵 } = 隣の組(u), 前 = 城の兵(u, 自);
  出す(u, 'D1', 'oda', 自, 敵, 600); const e = 出す(u, 'D2', 敵.faction, 敵, 自, 2000);
  e.at = 自.id; e.path = [自.id]; delete e.支度;
  const 文 = 支度を解いて守る(u, [e]);
  確('敵が着いた城では、支度中の軍が出るのをやめて城を守る', !軍(u, 'D1') && 城の兵(u, 城(u, 自.id)) === 前 && 文.length === 1, 文[0] || '');
}

console.log(`\n${咎.length ? `★ ${咎.length}件` : 'すべて○'}`);
console.log(`エラー: ${咎.length ? 咎.join('／') : 'なし'}`);
process.exit(咎.length ? 1 : 0);
