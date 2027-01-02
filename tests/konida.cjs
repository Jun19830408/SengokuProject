/* 小荷駄：囲む軍へ兵糧を運ぶ荷の列と、それを襲う城（GDD 7.3 / 9.2。キャンペーンだけ。govern/konida.js）。

   遊ぶ側の申し出は「輸送部隊(名称は史実にしたがって考えてください)を別途送れるようにしたいですね。輸送部隊は数十人から100人程度で
   構成され、半年分までの追加の兵糧を輸送して包囲軍に届けるものです。これに対しても、もし敵の他の城(包囲されている城はもちろん兵を
   出せない)とこの部隊が通る道が繋がっていたら輸送部隊を襲うことができて、相手に襲われたら逆に奪われて包囲されている城に入れられて
   しまい、兵糧攻めの期間が延びる、みたいな仕様にしたいです」であった。

     一　編成：護衛は五十人から百人。積むのは囲む軍の一か月分から半年分。発つ城には留守の蓄えを残す
     二　送る：米・護衛・運び賃を引き、十日の支度をしてから発つ。見せた日に着き、米は囲む軍へ、護衛は元の城へ
     三　襲える城：通る道の城や町に、街道・山道で直につながる敵の城。囲まれた城、難所・海路の先の城、約束のある家の城は襲わない
     四　奪われた米は囲まれた城へ。付城が二つあれば、襲った城の蔵へ。追い払えば荷は先へ進む。兵も米も、途中で湧かず消えない
     五　遊ぶ人の下知：尋ねるのは一度だけ。選んだ城と将が、次の十日のうちに襲う
     六　途中で敵の軍と行き合えば、その軍に奪われる。囲みが解ければ引き返し、城が落ちていれば城の蔵へ入れる。
         囲まれた城には出入りできない（発つ前に囲まれたら取りやめ、帰る城が囲まれていれば、ほかの城へ入る）
     七　采配：寄せ手の兵糧が二か月を切り、城のほうが長く持つときに送る。足りていれば送らない
     八　月送りの中で進む。風雲モードには無い */
const path = require('path');
console.error = () => {};
let 種 = 0x6b1d;
const 賽 = () => {
  種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Math.random = 賽;
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { initState, relOf, 時, 時を進める, 荷駄, ROAD_ADJ, roadBetween, 一足, 留守の蓄え, 陣中の食い扶持 } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 人 = (n) => Math.round(n).toLocaleString('ja-JP');
const 城 = (s, id) => s.castles.find((c) => c.id === id);
const 出目 = (v, f) => { const 元 = Math.random; Math.random = typeof v === 'function' ? v : () => v; try { return f(); } finally { Math.random = 元; } };
const 敵か = (s, a, b) => a !== b && ['同盟', '従属', '臣従', '不可侵'].every((k) => relOf(s, a, b).state !== k);
const 将ら = (s, id) => s.generals.filter((g) => g.at === id && g.faction === 城(s, id).faction && !g.captive);

/* 囲む側の城（元）・囲まれた城（的）・的の家のもう一つの城（横）の組。横は、元か的と、種ら のどれかの道でつながる */
function 組(種ら) {
  const s = initState('oda');
  for (const 的 of s.castles) for (const m of ROAD_ADJ[的.id] || []) {
    const 元 = 城(s, m), 道 = 元 && roadBetween(的.id, m);
    if (!元 || String(元.faction + 的.faction).includes('_') || !敵か(s, 元.faction, 的.faction) || !['街道', '山道'].includes(道[3])) continue;
    if (!将ら(s, 元.id).length) continue;
    for (const 端 of [元.id, 的.id]) for (const y of ROAD_ADJ[端] || []) {
      const 横 = 城(s, y), 道2 = 横 && roadBetween(端, y);
      if (!横 || y === 的.id || y === 元.id || 横.faction !== 的.faction || !種ら.includes(道2[3]) || !将ら(s, y).length) continue;
      const ほか = [元.id, 的.id].flatMap((n) => (ROAD_ADJ[n] || []).map((z) => [n, z])).filter(([n, z]) => z === y).map(([n, z]) => roadBetween(n, z)[3]);
      if (!種ら.every(() => ほか.every((k) => 種ら.includes(k)))) continue;
      return { 家: 元.faction, 元: 元.id, 的: 的.id, 横: y };
    }
  }
  return null;
}
/* 盤を組む。遊ぶ家を選べる。寄せ手の兵糧は 糧か月 分 */
function 盤(q, { 遊 = q.家, 兵 = 4000, 糧か月 = 1, 元の米 = 30000, 付城 = 0, 旗頭 = null } = {}) {
  const s = initState(遊), 元 = 城(s, q.元), 的 = 城(s, q.的), 横 = 城(s, q.横), 将 = 将ら(s, q.元)[0];
  s.armies = []; s.sieges = []; s.campaigns = []; delete s.小荷駄;
  元.food = 元の米; 元.local = 2000; 横.local = 1500; 横.food = 3000; 的.local = 900; 的.food = 3000;
  将.at = null;
  s.armies.push({ id: 'k1', name: '囲みの軍', faction: q.家, from: 元.id, gens: [将.id], men: 兵, local: 兵 - (将.retinue || 0), localTrain: 60, at: 的.id, path: [的.id], prog: 0,
    sieging: true, target: 的.id, food: Math.round(兵 * 陣中の食い扶持 * 糧か月), ...(旗頭 ? { 旗頭 } : {}) });
  s.sieges.push({ castleId: 的.id, armyId: 'k1', months: 1, decided: null, 付城 });
  return s;
}
const 兵の和 = (s) => s.castles.reduce((t, c) => t + c.local, 0) + s.armies.reduce((t, a) => t + a.men, 0) + 荷駄.小荷駄ら(s).reduce((t, k) => t + k.護衛, 0);
const 米の和 = (s) => Math.round(s.castles.reduce((t, c) => t + c.food, 0) + s.armies.reduce((t, a) => t + (a.food || 0), 0) + 荷駄.小荷駄ら(s).reduce((t, k) => t + k.米, 0));
const 送 = (s, q, 月 = 3) => 荷駄.小荷駄を出す(s, { 家: q.家, 出: q.元, 城: q.的, 月, 払う: s.player === q.家 });
/* 道につながるほかの城（従属の家の城など）は、もう襲ったことにして、残す の城だけが襲えるようにする */
const 襲うのは = (s, q, k, 残す = null) => { k.済 = 荷駄.道を襲える城ら(s, q.家, q.的, k.path).map((c) => c.id).filter((id) => id !== 残す); return k; };
/* 支度を済ませ、着くか失せるまで進める。返すのは報せ */
const 着くまで = (s, 限 = 12) => { const 報 = []; for (let i = 0; i < 限 && 荷駄.小荷駄ら(s).length; i++) 報.push(...荷駄.小荷駄を進める(s)); return 報; };

const 近 = 組(['街道', '山道']);
if (!近) { console.log('エラー: 試しに使える城の組が無い'); process.exit(1); }
{ const s = initState(近.家); console.log(`（${s.factions[近.家].name}の${城(s, 近.元).name}から${城(s, 近.的).name}の囲みへ。${s.factions[城(s, 近.的).faction].name}の${城(s, 近.横).name}が道につながる）`); }

console.log('── 一　編成');
{
  const 数 = [100, 1000, 3000, 5000, 12000].map(荷駄.護衛の数);
  確('護衛は五十人から百人。三千石なら八十人', 数.every((n) => n >= 50 && n <= 100) && 荷駄.護衛の数(3000) === 80, 数.join('・'));
  確('積めるのは一か月分から半年分。一か月分は、囲む軍が一月に食う米', 荷駄.荷の月ら[0] === 1 && 荷駄.荷の月ら[荷駄.荷の月ら.length - 1] === 6 && 荷駄.荷の米({ men: 4000 }, 1) === Math.round(4000 * 陣中の食い扶持));
  const s = 盤(近, { 元の米: 5000 }), 元 = 城(s, 近.元), 出 = 荷駄.荷を出せる城ら(s, 近.家, 近.的, 1).find((v) => v.城.id === 近.元);
  確('発つ城には、留守の蓄えを残す', !!出 && 出.積める === Math.round(元.food - 留守の蓄え(元)), 出 ? `蔵${人(元.food)}石・積める${人(出.積める)}石` : '');
  確('蔵に足りない量は積めない', 送(s, 近, 6) === null && !荷駄.小荷駄ら(s).length && 元.food === 5000);
}

console.log('── 二　送る');
{
  const s = 盤(近), 元 = 城(s, 近.元), 前 = { 米: 元.food, 兵: 元.local, 金: s.factions[近.家].gold }, 兵 = 兵の和(s), 米 = 米の和(s);
  s.factions[近.家].gold = 前.金 = 5000;
  const 見 = 荷駄.荷を出せる城ら(s, 近.家, 近.的, 1).find((v) => v.城.id === 近.元), 賃 = 荷駄.荷の運び賃(s.armies[0], 3), k = 送(s, 近, 3);
  確('米・護衛・運び賃が引かれる', !!k && 元.food === 前.米 - k.米 && 元.local === 前.兵 - k.護衛 && Math.abs(s.factions[近.家].gold - (前.金 - 賃)) < 0.01,
    k ? `兵糧${人(k.米)}石・護衛${k.護衛}人・運び賃${賃}貫` : '');
  確('兵も米も、家の中で数が合う', 兵の和(s) === 兵 && 米の和(s) === 米);
  const 覚 = structuredClone(s); 荷駄.小荷駄を進める(覚);
  確('初めの十日は支度で、城を発たない', 覚.小荷駄 && 覚.小荷駄[0].prog === 0 && 覚.小荷駄[0].支度 === 0 && !荷駄.荷の印ら(s).length && 荷駄.荷の印ら(覚).length === 1);
  const 軍の前 = s.armies[0].food, 刻 = 荷駄.荷の刻み(k); let 回 = 0, 報 = [];
  出目(0.99, () => { while (荷駄.小荷駄ら(s).length && 回 < 20) { 報 = 荷駄.小荷駄を進める(s); 回++; } });      // 襲われない目で進める
  確('送る前に見せた日に着く', 回 === 見.刻 && 刻 === 見.刻, `見込み${見.刻}回・着いた${回}回`);
  確('米は囲む軍へ、護衛は発った城へ戻り、報せが出る', s.armies[0].food === 軍の前 + k.米 && 元.local === 前.兵 && 兵の和(s) === 兵 && 米の和(s) === 米 && /小荷駄が着き/.test(報.join('')), 報.join('／'));
}
{
  /* 他家と旗頭は運び賃を払わない（軍を出すときと同じ） */
  const s = 盤(近, { 遊: 城(initState(近.家), 近.的).faction }), 金 = s.factions[近.家].gold; 送(s, 近, 3);
  確('他家の小荷駄は運び賃を払わない（軍を出すときと同じ）', s.factions[近.家].gold === 金);
}
{
  /* 囲まれた味方の城からは出せず、通り道からも外す */
  const s = 盤(近); s.sieges.push({ castleId: 近.元, armyId: 'zz', months: 1 });
  確('囲まれている城からは送れない', 送(s, 近) === null && !荷駄.荷を出せる城ら(s, 近.家, 近.的, 1).some((v) => v.城.id === 近.元 || v.道.slice(1, -1).includes(近.元)));
}

console.log('── 三　襲える城');
{
  const s = 盤(近), 道 = 荷駄.荷の道(s, 近.家, 近.元, 近.的), 名ら = () => 荷駄.道を襲える城ら(s, 近.家, 近.的, 道).map((c) => c.id);
  確('道につながる、囲まれた家のほかの城が挙がる', 名ら().includes(近.横), 名ら().map((id) => 城(s, id).name).join('・'));
  確('囲まれている城そのものは挙がらない', !名ら().includes(近.的));
  s.sieges.push({ castleId: 近.横, armyId: 'zz', months: 1 });
  確('囲まれた城からは襲えない', !名ら().includes(近.横)); s.sieges.pop();
  const 横 = 城(s, 近.横), 元の家 = 横.faction, 他 = Object.keys(s.factions).find((f) => !f.startsWith('_') && f !== 元の家 && f !== 近.家 && 敵か(s, f, 近.家) && 敵か(s, f, 元の家));
  const 間 = (a, b, st) => { const k = [a, b].sort().join('|'), 鍵 = Object.keys(s.relations).find((x) => x.split(/[|:-]/).sort().join('|') === k) || H.relKey(a, b); s.relations[鍵] = { ...(s.relations[鍵] || { trust: 50 }), state: st }; };
  横.faction = 他; 確('かかわりの無い家の城は襲わない', !名ら().includes(近.横), s.factions[他].name);
  間(他, 元の家, '同盟'); 確('囲まれた家と同盟の家の城は襲える', relOf(s, 他, 元の家).state === '同盟' && 名ら().includes(近.横));
  間(他, 元の家, '不可侵'); 確('不可侵だけの家は襲わない', !名ら().includes(近.横));
  間(他, 元の家, '同盟'); 間(他, 近.家, '不可侵'); 確('送る家と約束のある家は襲わない', !名ら().includes(近.横));
}
{
  const 険 = 組(['難所', '海路']);
  if (険) { const s = 盤(険), 道 = 荷駄.荷の道(s, 険.家, 険.元, 険.的);
    確('難所と海路の先の城からは襲えない', !!道 && !荷駄.道を襲える城ら(s, 険.家, 険.的, 道).some((c) => c.id === 険.横), `${城(s, 険.元).name}から${城(s, 険.的).name}へ。${城(s, 険.横).name}`); }
  else console.log('  （難所か海路だけでつながる組は、始まりの盤に無い）');
}

console.log('── 四　奪う・追い払う');
{
  const 将 = { valor: 80, wit: 80 }, 弱 = { valor: 20, wit: 20 };
  確('兵が多く将が優れるほど奪いやすく、護衛が多いほど奪いにくい', 荷駄.奪う見込み(将, 300, 80) > 荷駄.奪う見込み(弱, 300, 80) && 荷駄.奪う見込み(将, 300, 80) > 荷駄.奪う見込み(将, 100, 80)
    && 荷駄.奪う見込み(将, 300, 50) > 荷駄.奪う見込み(将, 300, 100), [[将, 300, 80], [弱, 300, 80], [将, 100, 80], [将, 300, 100]].map((v) => `${Math.round(荷駄.奪う見込み(...v) * 100)}％`).join('・'));
  for (const 付城 of [0, 1, 2]) {
    const s = 盤(近, { 付城 }), k = 送(s, 近, 2), 米 = 米の和(s), 的 = 城(s, 近.的), 横 = 城(s, 近.横), 前 = { 的: 的.food, 横: 横.food, 軍: s.armies[0].food, 兵: 兵の和(s) };
    的.food = 前.的 = 500; const 米2 = 米 - 2500;
    const 報 = 出目(0, () => 着くまで(s)), 記 = s.chronicle.map((e) => e.text).filter((t) => /小荷駄/.test(t));
    const 入 = 的.food - 前.的, 横入 = 横.food - 前.横;
    確(`付城${付城}つ：奪われた米は${付城 < 2 ? '囲まれた城へ入り、城が長く持つ' : '城へは入らず、襲った城の蔵に入る'}`,
      (付城 < 2 ? 入 > 0 && 入 + 横入 === k.米 : 入 === 0 && 横入 === k.米) && s.armies[0].food === 前.軍 && 米の和(s) === 米2 && 兵の和(s) < 前.兵,
      `${人(k.米)}石のうち城へ${人(入)}石・襲った城へ${人(横入)}石。失った兵${人(前.兵 - 兵の和(s))}人`);
    if (!付城) 確('奪われたことが、報せと戦国記に載る', /石を奪った/.test(報.join('')) && 記.length === 1, 記[0] || '');
  }
  {
    /* 襲われても追い払えば、荷は着く。一つの城が襲うのは一度まで */
    let n = 0; const s = 盤(近), k = 襲うのは(s, 近, 送(s, 近, 2), 近.横), 米 = k.米, 前 = s.armies[0].food;
    const 報 = 出目(() => (n++ % 2 === 0 ? 0 : 0.999), () => 着くまで(s));
    const 襲 = 報.filter((t) => /追い払われた/.test(t));
    確('追い払えば荷は先へ進み、囲む軍へ届く', 襲.length === 1 && s.armies[0].food === 前 + 米, 襲[0] || 報.join('／'));
  }
  {
    /* 采配の城は、守りに要る兵を割いてまでは襲わない */
    const s = 盤(近); 城(s, 近.横).local = 120; for (const g of 将ら(s, 近.横)) g.retinue = 0; 襲うのは(s, 近, 送(s, 近, 2), 近.横);
    const 前 = s.armies[0].food; 出目(0, () => 着くまで(s));
    確('守りに要る兵しかいない城は、襲いに出ない', s.armies[0].food > 前);
  }
}

console.log('── 五　遊ぶ人の下知');
{
  const 的の家 = 城(initState(近.家), 近.的).faction, s = 盤(近, { 遊: 的の家 }), k = 襲うのは(s, 近, 送(s, 近, 2), 近.横);
  確('支度のさなかの敵の小荷駄は見えず、尋ねられない', 荷駄.襲うか問う荷(s) === null && !荷駄.荷の印ら(s).length);
  出目(0, () => 荷駄.小荷駄を進める(s));
  /* 道の長い組では、届く所まで来てから尋ねられる */
  for (let i = 0; i < 9 && !荷駄.襲うか問う荷(s) && 荷駄.小荷駄ら(s).length; i++) 出目(0.999, () => 荷駄.小荷駄を進める(s));
  const 問 = 荷駄.襲うか問う荷(s);
  確('襲える所へ来たら、尋ねられる', !!問 && 問.id === k.id && 荷駄.遊ぶ人が襲える城ら(s, 問).some((c) => c.id === 近.横));
  const 見送 = structuredClone(s); 荷駄.襲いを下知する(見送, k.id);
  const 前2 = 見送.armies[0].food; 確('見送れば、二度は尋ねない', 荷駄.襲うか問う荷(見送) === null);
  出目(0, () => 着くまで(見送)); 確('見送れば、自家の城は勝手に襲わない', 見送.armies[0].food === 前2 + k.米);
  const 将 = 将ら(s, 近.横)[0], 的 = 城(s, 近.的); 的.food = 500; 荷駄.襲いを下知する(s, k.id, 近.横, 将.id);
  const 報 = 出目(0, () => 荷駄.小荷駄を進める(s));
  確('下知した城の将が襲い、米を奪って囲まれた城へ入れる', 的.food > 500 && new RegExp(`${城(s, 近.横).name}の${将.name}が兵300人で襲い`).test(報.join('')), 報.join('／'));
  /* 下知したあとで将が城を離れていれば、襲えなかったと知らせる */
  const t = 盤(近, { 遊: 的の家 }), k2 = 送(t, 近, 2); k2.支度 = 0; 荷駄.襲いを下知する(t, k2.id, 近.横, 将ら(t, 近.横)[0].id); 将ら(t, 近.横).forEach((g) => { g.at = null; });
  const 報2 = 出目(0.999, () => 着くまで(t)); 確('将が城を離れていれば、襲えなかったと知らせる', /襲うことはできなかった/.test(報2.join('')), 報2[0] || '');
}

console.log('── 六　敵の軍・囲みの行方');
{
  const s = 盤(近), 敵家 = 城(s, 近.的).faction, k = 送(s, 近, 2), 前 = s.armies[0].food, 米 = 米の和(s), 長 = H.道のりの尺([近.元, 近.的], 近.家); 荷駄.小荷駄を進める(s);
  s.armies.push({ id: 'e1', faction: 敵家, from: 近.横, gens: [], men: 2000, local: 2000, at: 近.元, path: [近.的, 近.元], prog: 0.5, target: 近.元, food: 100 });
  const 足取り = new Map([['e1', [一足(近.的, 近.元, 0, Math.min(1, 65 / 長), 0, 1)]]]), 報 = 出目(0.999, () => { const r = []; for (let i = 0; i < 6 && 荷駄.小荷駄ら(s).length; i++) r.push(...荷駄.小荷駄を進める(s, 足取り)); return r; });
  const e = s.armies.find((a) => a.id === 'e1');
  確('途中で敵の軍と行き合えば、米はその軍に奪われる', e.food === 100 + k.米 && s.armies[0].food === 前 && 米の和(s) === 米 + 100, 報.join('／'));
}
{
  const s = 盤(近), 元 = 城(s, 近.元), 前 = [元.food, 元.local]; 送(s, 近, 2); 荷駄.小荷駄を進める(s); s.sieges = []; s.armies = [];
  const 報 = 荷駄.小荷駄を進める(s);
  確('囲みが解ければ引き返し、米も護衛も城へ戻る', 元.food === 前[0] && 元.local === 前[1] && !s.小荷駄, 報.join('／'));
  const t = 盤(近), k = 送(t, 近, 2), 的 = 城(t, 近.的); 荷駄.小荷駄を進める(t); t.sieges = []; 的.faction = 近.家; 的.food = 200;
  出目(0.999, () => 着くまで(t)); 確('城が味方の手に落ちていれば、その城の蔵へ届ける', 的.food === 200 + k.米 && !t.小荷駄);
}
{
  /* 囲まれた城には出入りできない */
  const 囲 = (s, id) => s.sieges.push({ castleId: id, armyId: 'zz', months: 1 });
  const s = 盤(近), 元 = 城(s, 近.元), 前 = [元.food, 元.local]; 送(s, 近, 2); 囲(s, 近.元); const 報 = 荷駄.小荷駄を進める(s);
  確('支度のあいだに発つ城が囲まれたら取りやめ、米も護衛も城へ戻る', 元.food === 前[0] && 元.local === 前[1] && !s.小荷駄 && /取りやめた/.test(報.join('')), 報.join('／'));
  const u = 盤(近), k1 = 送(u, 近, 2), 元1 = 城(u, 近.元), 前1 = [元1.food, 元1.local]; 元1.faction = 城(u, 近.的).faction; const 報1 = 荷駄.小荷駄を進める(u);
  確('発つ城が落ちたら、米は城とともに奪われる', 元1.food === 前1[0] + k1.米 && 元1.local === 前1[1] && !u.小荷駄 && /奪われた/.test(報1.join('')), 報1.join('／'));
  /* 発ったあとで囲みが解け、発った城も囲まれた：米は近くの自家の城へ。入れる城が無ければ散る */
  const t = 盤(近), k = 送(t, 近, 2), 別 = t.castles.find((c) => c.faction === 近.家 && c.id !== 近.元), 他 = 別 || t.castles.find((c) => c.id !== 近.元 && c.id !== 近.的 && c.id !== 近.横 && H.findPath(近.元, c.id));
  他.faction = 近.家; const 道の家 = t.castles.filter((c) => (H.findPath(近.元, 他.id) || []).includes(c.id)); for (const c of 道の家) c.faction = 近.家;
  荷駄.小荷駄を進める(t); k.prog = 0.3; t.sieges = []; t.armies = []; 囲(t, 近.元); const 総 = () => t.castles.filter((c) => c.faction === 近.家 && c.id !== 近.元).reduce((a, c) => a + c.food, 0), 前2 = [総(), 城(t, 近.元).food];
  荷駄.小荷駄を進める(t); 確('帰る城が囲まれていれば、近くの自家の城へ入る', 総() === 前2[0] + k.米 && 城(t, 近.元).food === 前2[1] && !t.小荷駄, `${人(k.米)}石`);
  /* 落とした城が囲み返されていれば、入れずに引き返す */
  const v = 盤(近), k3 = 送(v, 近, 2), 元3 = 城(v, 近.元), 的3 = 城(v, 近.的), 前3 = 元3.food + k3.米; 荷駄.小荷駄を進める(v); v.sieges = []; v.armies = []; 的3.faction = 近.家; 的3.food = 200; 囲(v, 近.的);
  const 報3 = 荷駄.小荷駄を進める(v); 確('落とした城が敵に囲み返されていれば、引き返す', 的3.food === 200 && 元3.food === 前3 && !v.小荷駄, 報3.join('／'));
}

console.log('── 七　采配');
{
  const 采 = (o) => { const s = 盤(近, { 遊: 城(initState(近.家), 近.的).faction, ...o }); if (o.城の米 != null) 城(s, 近.的).food = o.城の米; 荷駄.小荷駄の采配(s, () => true); return { s, k: 荷駄.小荷駄ら(s)[0] }; };
  const 乏 = 采({ 糧か月: 1, 城の米: 12000 }), 足 = 采({ 糧か月: 5, 城の米: 12000 }), 先 = 采({ 糧か月: 1.5, 城の米: 300 });
  確('寄せ手の兵糧が二か月を切り、城のほうが長く持てば送る', !!乏.k && 乏.k.家 === 近.家 && 乏.k.米 >= 荷駄.荷の米(乏.s.armies[0], 2) - 1 && 乏.k.米 <= 荷駄.荷の米(乏.s.armies[0], 6), 乏.k ? `${人(乏.k.米)}石・護衛${乏.k.護衛}人` : '');
  確('兵糧が足りていれば送らない', !足.k);
  確('城のほうが先に尽きるなら送らない', !先.k);
  荷駄.小荷駄の采配(乏.s, () => true); 確('一つの囲みに、同時に二つは送らない', 荷駄.小荷駄ら(乏.s).length === 1);
  const 外 = 盤(近); 荷駄.小荷駄の采配(外, () => false); 確('遊ぶ人の囲みへは、勝手に送らない', !外.小荷駄);
}

console.log('── 八　月送り');
{
  let s = 盤(近); s.autoPlay = false; s.旬 = 0; const k = 送(s, 近, 3), 札 = JSON.stringify(k), 控 = JSON.parse(JSON.stringify(s)); 確('記録に残しても、荷は変わらない', JSON.stringify(控.小荷駄[0]) === 札);
  襲うのは(s, 近, k);                                                          // だれも襲わなければ、そのまま着く
  let 着 = '', 回 = 0; const 見 = 荷駄.荷の刻み(k);
  for (; 回 < 10 && !着; 回++) {
    s = 時を進める(s, s); 着 = (s.monthEvents || []).find((t) => /小荷駄/.test(t)) || '';
    if (!(s.sieges || []).some((x) => x.castleId === 近.的)) break;
  }
  確('月送りを重ねると、見込みの日に着いて報せが出る', 回 === 見 && /小荷駄が着き/.test(着), `${時.日付(s)}　${着}`);
  const f = 盤(近); f.風雲 = {}; 確('風雲モードでは送れず、襲う問いも出ない', !荷駄.荷を出せる城ら(f, 近.家, 近.的, 1).length && 荷駄.襲うか問う荷({ ...f, 小荷駄: [{ ...k, 支度: 0 }] }) === null);
}

console.log(咎.length ? `\nエラー: ${咎.length}件が通らなかった（${咎.join('／')}）` : '\nエラー: なし');
process.exit(咎.length ? 1 : 0);
