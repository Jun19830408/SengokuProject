/* 要所で決まる水軍と、水軍衆を味方にする道（GDD 10章。第三試作版）。

   遊ぶ人の申し出。
     「海戦ですが、例えば今だと今川家が開始早々に鳥羽城を攻略してしまいます。…要所を味方に
       つけなければ水軍の質や数が集まらず負けるという仕様にすべきかと思います」
     「簡単に遠方の大名が口説けてしまっては本末転倒です。特殊勢力の領地を持たずして協力させる
       ことはできても簡単ではない仕様を考えてください」

   一　軍船の数と水夫の腕は、味方の水軍衆と湊だけで決まる
   二　兵を渡す小舟は戦力に数えず、兵の数で海の強さは変わらない
   三　勝ち目の計り方が、盤の外で解く海戦と合う
   四　他家は勝ち目が六割に届かない海を渡らない（開幕の今川は鳥羽へ渡らない）
   五　土地を持たない家の誘い。道はあるが、遠回りである
   六　合力は二年の約束。滞れば、敗れれば、海を失えば離れる
   七　古い記録でも動き、盤のほかの賽をずらさない
   八　札の勝ち目と、画面の海戦を水主に委ねた結果がそろう
   九　札が描ける */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const 描き損じ = [];
console.error = (...a) => 描き損じ.push(String(a[0]).slice(0, 300));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 種を据える = (n) => { let x = n | 0; Math.random = () => { x |= 0; x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const 写す = (s) => structuredClone(s);
const 町 = (id) => H.TOWNS.find((t) => t.id === id);
const 縁 = (s, id, state, faction) => { s.specials[id] = { state, faction, anger: 0, months: 0 }; return s; };
const s0 = H.initState('bessho');
const 名 = (f) => (s0.factions[f] || {}).name || f;

/* ---------------------------------------------- 一、要所だけで決まること */
console.log('\n── 一　軍船と腕は、水軍衆と湊で決まる');
{
  const 衆ら = H.TOWNS.filter((t) => t.kind === '水軍衆');
  確('東国にも水軍衆がいる', 衆ら.filter((t) => t.lon > 138).length >= 3, 衆ら.filter((t) => t.lon > 138).map((t) => t.name).join('・'));
  確('足した衆は、もとの主がいちばん近い城を押さえている所にある',
    H.足す水軍衆.filter((t) => t.owner).every((t) => H.最寄りの城(s0, t).faction === t.owner),
    H.足す水軍衆.map((t) => `${t.name}＝${H.最寄りの城(s0, t).name}`).join('・'));
  確('どの衆にも船の数と腕がある', 衆ら.every((t) => H.水軍衆の格[t.id]));
  const 前 = H.navalPower(s0, 'imagawa'), 商 = 写す(s0);
  for (const c of 商.castles) if (c.faction === 'imagawa') c.commerce = 100;
  確('城の商いを上げても、軍船は増えない', H.navalPower(商, 'imagawa').ships === 前.ships, `今川${前.ships}艘`);
  const 並 = ['支援', '保護'].map((k) => H.navalPower(縁(写す(s0), 'suruga_sui', k, 'imagawa'), 'imagawa').ships - 前.ships);
  確('支援すれば船がすべて出て、保護なら七割ほど出る', 並[0] > 並[1] && 並[1] > 0 && 並[0] === H.衆の格('suruga_sui').船 - Math.round(H.衆の格('suruga_sui').船 * H.縁の割.もとの縁),
    `もとの縁${前.ships}艘 → 保護${前.ships + 並[1]}艘 → 支援${前.ships + 並[0]}艘`);
  /* 縁を結んだ月から、一年かけて船が出そろう */
  const 結 = 写す(s0); 結.player = 'imagawa'; 結.factions.imagawa.gold = 9000;
  H.最寄りの城(結, 町('chita_sui')).faction = 'imagawa';
  const 送った = (s, n) => { const y = 写す(s); y.year += Math.floor((y.month - 1 + n) / 12); y.month = (y.month - 1 + n) % 12 + 1; return y; };
  const 出す = (s, id) => (H.navalPower(s, 'imagawa').衆.find((v) => v.id === id) || { 艘: 0 }).艘;
  const 知 = H.doSpecial(結, 'chita_sui', '支援'), 駿 = H.doSpecial(結, 'suruga_sui', '支援');
  const 知の並 = [0, 3, 6, 11, 20].map((n) => 出す(送った(知, n), 'chita_sui')), 駿の並 = [0, 3, 6, 11, 20].map((n) => 出す(送った(駿, n), 'suruga_sui'));
  確('土地を取って結んだ衆の船は、一年かけて出そろう', 知の並[0] <= 2 && 知の並.every((v, i) => !i || v >= 知の並[i - 1]) && 知の並[2] < H.衆の格('chita_sui').船 * 0.7 && 知の並[3] === H.衆の格('chita_sui').船 && 知の並[4] === 知の並[3],
    `知多 ${知の並.join('→')}艘（結んだ月・三か月・六か月・十一か月・二十か月あと）`);
  確('もとから付いていた衆は、出していた数から増える', 駿の並[0] >= 出す(結, 'suruga_sui') && 駿の並[1] > 駿の並[0] && 駿の並[3] === H.衆の格('suruga_sui').船, `駿河 ${駿の並.join('→')}艘（結ぶ前は${出す(結, 'suruga_sui')}艘）`);
  確('出そろうまでの月数が読める', H.出そろうまで(知, 町('chita_sui')) === 11 && H.出そろうまで(送った(知, 11), 町('chita_sui')) === 0 && H.出そろうまで(s0, 町('suruga_sui')) === 0);
  const 九 = H.navalPower(s0, 'kuki');
  確('開幕の九鬼は今川より軍船も腕も上', 九.ships > 前.ships && 九.skill > 前.skill, `九鬼${九.ships}艘・腕${九.skill} 対 今川${前.ships}艘・腕${前.skill}`);
  const 失 = 写す(s0); H.最寄りの城(失, 町('ataka_sui')).faction = 'bessho';
  確('土地を失えば、もとの縁は切れる', H.衆の主(s0, 町('ataka_sui')).家 === 'miyoshi' && H.衆の主(失, 町('ataka_sui')) === null);
  縁(失, 'ataka_sui', '支援', 'miyoshi');
  確('支援していても、土地を失えば船は半分になる', H.衆の主(失, 町('ataka_sui')).縁 === '合力' && H.navalPower(失, 'miyoshi').衆.find((v) => v.id === 'ataka_sui').艘 === H.衆の格('ataka_sui').船 / 2);
  const 北 = H.navalPower(s0, 'kitabatake').衆.find((v) => v.id === 'shima_kaizoku');
  確('従えた家の水軍衆は、主家の船戦に半分を出す', !!北 && 北.縁 === '旗の下' && 北.艘 === 九.衆.find((v) => v.id === 'shima_kaizoku').艘 / 2, `北畠に${北 && 北.艘}艘`);
}

/* ---------------------------------------------- 二、兵の数では変わらないこと */
console.log('\n── 二　兵を渡す小舟は戦力に数えない');
{
  const 少 = H.渡海の船立て(s0, 'imagawa', 800), 多 = H.渡海の船立て(s0, 'imagawa', 8000);
  確('兵を十倍にしても、軍船も腕も変わらない', 少.軍船 === 多.軍船 && 少.skill === 多.skill && 少.軍力 === 多.軍力, `軍船${少.軍船}艘・小舟${少.徴船}→${多.徴船}艘`);
  確('小舟が増えても、船立ての力はほとんど動かない', H.船立ての力(多) < H.船立ての力(少) * 1.1, `${H.船立ての力(少).toFixed(1)} → ${H.船立ての力(多).toFixed(1)}`);
  確('迎え撃つ側に、徴した小舟は混じらない', H.迎え撃つ船立て(s0, 'kuki').徴船 === 0);
}

/* ---------------------------------------------- 三、勝ち目の計り方 */
console.log('\n── 三　勝ち目の見込みは、盤の外の海戦と合う');
{
  種を据える(11);
  const 三崎 = s0.castles.find((c) => c.name === '三崎城').id, 館山 = s0.castles.find((c) => c.name === '館山城').id;
  let 外れ = 0; const 書 = [];
  for (const [我, 路] of [['hojo', [三崎, 館山]], ['satomi', [館山, 三崎]], ['imagawa', ['tahara', 'toba']], ['kobayakawa', ['mihara', 'kawanoe']]]) {
    const 軍 = { faction: 我, men: 4000, local: 4000, path: 路, target: 路[1], rost: null };
    const 当 = H.seaInterception(s0, 軍, '海路'), 見 = H.海の勝ち目(s0, 我, 路, 路[1], 4000);
    let 勝 = 0; const N = 1500;
    for (let i = 0; i < N; i++) if (H.resolveSeaBattle(s0, { ...軍 }, 当).win) 勝++;
    if (Math.abs(勝 / N - 見) > 0.045) 外れ++;
    書.push(`${名(我)}→${名(当.by)} 見込み${Math.round(見 * 100)}％・実際${Math.round(100 * 勝 / N)}％`);
  }
  確('見込みと実際の開きは四・五分より小さい', 外れ === 0, 書.join('／'));
}

/* ---------------------------------------------- 四、六割に届かない海は渡らないこと */
console.log('\n── 四　他家は、勝ち目が六割に届かない海を渡らない');
{
  let 阻 = null;
  確('開幕の今川は、鳥羽へ渡る道を選ばない', H.寄せる道(写す(s0), 'imagawa', 'tahara', 'toba', ['tahara', 'toba'], (id) => { 阻 = id; }) === null && 阻 === 'toba');
  const 強 = 縁(写す(s0), 'shima_kaizoku', '討伐', null);
  確('海を握れば、同じ道を渡る', JSON.stringify(H.寄せる道(強, 'imagawa', 'tahara', 'toba', ['tahara', 'toba'])) === '["tahara","toba"]');
  const 陸 = H.陸の道(写す(s0), 'hojo', 'odawara', 'misaki');
  確('陸の道には海路が混じらない', !!陸 && 陸.every((x, i) => !i || H.roadBetween(陸[i - 1], x)[3] !== '海路'), (陸 || []).join('→'));

  /* 世を八か月走らせ、出た軍をすべて検める */
  種を据える(5);
  let s = H.initState('oda'); s.autoPlay = true;
  const 見た = new Set(), 背 = [], 渡 = [];
  let 鳥羽 = null;
  for (let m = 0; m < 8; m++) {
    s = H.advanceMonth(s);
    for (let k = 0; k < 60 && (s.clashes || []).length; k++) s = H.resolveClashOffscreen(s);
    for (const a of s.armies) {
      if (見た.has(a.id)) continue; 見た.add(a.id);
      const 的 = s.castles.find((c) => c.id === a.target), 路 = a.path || [];
      if (!的 || 的.faction === a.faction || !路.some((x, i) => i && (H.roadBetween(路[i - 1], x) || [])[3] === '海路')) continue;
      const p = H.海の勝ち目(s, a.faction, 路, 的.id, a.men);
      渡.push(`${s.factions[a.faction].name}→${的.name}${Math.round(p * 100)}％`);
      if (p < H.渡る勝ち目 - 0.05) 背.push(`${s.factions[a.faction].name}→${的.name} ${Math.round(p * 100)}％`);
    }
    if (!鳥羽 && s.castles.find((c) => c.id === 'toba').faction !== 'kuki') 鳥羽 = m + 1;
  }
  確('八か月のあいだ、勝ち目の足りない海へ出た他家は無い', 背.length === 0, 渡.length ? `渡った軍 ${渡.join('・')}` : '海を渡った軍は無い');
  確('鳥羽城は、開幕から八か月のあいだ九鬼のもの', !鳥羽, 鳥羽 ? `${鳥羽}か月目に落ちた` : '');
}

/* ---------------------------------------------- 五、土地を持たない家の誘い */
console.log('\n── 五　土地を持たない家が誘う道（できるが、簡単ではない）');
{
  const 訳 = (f, id, s = s0) => H.誘えるか(s, f, 町(id));
  確('山国の武田の誘いには乗らない', !訳('takeda', 'suruga_sui').ok, 訳('takeda', 'suruga_sui').why);
  確('遠方の大名の話は届かない（織田は淡路を誘えない）', !訳('oda', 'ataka_sui').ok, 訳('oda', 'ataka_sui').why);
  確('家そのものが水軍の家は、家があるかぎり誘えない（今川は志摩を誘えない）', !訳('imagawa', 'shima_kaizoku').ok, 訳('imagawa', 'shima_kaizoku').why);
  確('土地を押さえた家は、誘うまでもない', !訳('miyoshi', 'ataka_sui').ok && 訳('miyoshi', 'ataka_sui').土地持ち === true);
  const 届く家 = (id) => Object.keys(s0.factions).filter((f) => 訳(f, id).ok).length;
  const 数 = H.TOWNS.filter((t) => t.kind === '水軍衆').map((t) => [t.name, 届く家(t.id)]);
  const 家数 = new Set(s0.castles.map((c) => c.faction)).size;
  確('どの衆も、誘えるのは近くの海の家だけ（一割二分より少ない）', 数.every(([, n]) => n < 家数 * 0.12), `${家数}家のうち ${数.map(([n, v]) => `${n}${v}`).join('・')}`);

  const s = 写す(s0); s.factions.bessho.gold = 20000;
  const 使 = H.使者を選ぶ(s, 'bessho');
  const 前金 = s.factions.bessho.gold, 三前 = H.navalPower(s, 'miyoshi').ships;
  let t = H.doSasoi(s, 'ataka_sui', 使.id);
  確('別所は安宅水軍を誘い始められる（支度の金と使者が要る）', (t.誘い || []).length === 1 && t.factions.bessho.gold === 前金 - H.誘い.支度 && /誘い/.test(t.orders[使.id].cmd),
    `${H.誘い.支度}貫・使者${使.name}`);
  確('始めた月に、すぐ船が増えることはない', H.navalPower(t, 'bessho').ships === 0 && H.navalPower(t, 'miyoshi').ships === 三前);
  const 二 = H.doSasoi(t, 'kumano_sui', (t.generals.find((g) => g.faction === 'bessho' && !g.lord && g.id !== 使.id) || {}).id);
  確('一度に誘えるのは一つまで', (二.誘い || []).length === 1, 二.msg);

  const 送る = (x) => { H.水軍衆の月(x); x.month++; if (x.month > 12) { x.month = 1; x.year++; } x.orders = {}; H.使者を留める(x); };
  let 月 = 0; t.autoPlay = false; t.factions.miyoshi.gold = 0;         // 三好に引き止める金が無いとき
  while ((t.誘い || []).length && 月 < 90) { 送る(t); 月++; }
  const st = t.specials.ataka_sui;
  確('成るまで一年より長くかかる', st.state === '合力' && st.faction === 'bessho' && 月 > 12 && 月 <= 60, `${月}か月・あわせて${前金 - t.factions.bessho.gold}貫`);
  確('成っても、出す船は半分である', H.navalPower(t, 'bessho').ships === H.衆の格('ataka_sui').船 / 2, `${H.navalPower(t, 'bessho').ships}艘（支援なら${H.衆の格('ataka_sui').船}艘）`);
  確('もとの主の船は、そのぶん減る', H.navalPower(t, 'miyoshi').ships < 三前, `三好 ${三前} → ${H.navalPower(t, 'miyoshi').ships}艘`);
  const 使2 = t.generals.find((g) => g.faction === 'bessho' && !g.lord && !g.captive);
  確('土地を持たずに頼れるのは一つまで', !H.誘えるか(t, 'bessho', 町('kumano_sui')).ok && !!使2);

  /* 支援されている衆は、もっと動きにくい */
  const a = H.誘いの歩み(s0, 'bessho', 町('ataka_sui'), 使).月数, b = H.誘いの歩み(縁(写す(s0), 'ataka_sui', '支援', 'miyoshi'), 'bessho', 町('ataka_sui'), 使).月数;
  確('土地の主が支援していれば、さらに長くかかる', b > a * 1.4, `${a}か月 → ${b}か月`);

  /* 使者と金 */
  const u = H.doSasoi(s, 'ataka_sui', 使.id); u.誘い[0].進み = 30; u.factions.miyoshi.gold = 0;
  const v = 写す(u); v.factions.bessho.gold = 0; H.水軍衆の月(v);
  確('音物の金が足りない月は、話が後戻りする', v.誘い[0].進み === 30 - H.誘い.戻り, `30 → ${v.誘い[0].進み}`);
  const w = 写す(u); w.generals.find((g) => g.id === 使.id).at = null; H.水軍衆の月(w);
  確('使者が城を離れた月も、後戻りする', w.誘い[0].進み === 30 - H.誘い.戻り);
  const z = 写す(u); z.player = 'miyoshi'; z.factions.miyoshi.gold = 5000;
  const z1 = H.do引き止め(z, 'ataka_sui', 'bessho'), z2 = H.do引き止め(z1, 'ataka_sui', 'bessho');
  確('土地の主は、月に一度だけ引き止められる', z1.誘い[0].進み === 30 - H.誘い.引き止めの効き && z2.誘い[0].進み === z1.誘い[0].進み && z2.factions.miyoshi.gold === 5000 - H.誘い.引き止めの値, z2.msg);
  確('取りやめれば、使者は手が空く', !(H.誘いをやめる(u, 'ataka_sui').誘い || []).length && !H.誘いをやめる(u, 'ataka_sui').orders[使.id]);
  const 無理 = H.doSpecial(s, 'ataka_sui', '合力');
  確('手順を踏まずに「合力」を命じても、通らない', (無理.specials.ataka_sui || {}).state !== '合力' && 無理.factions.bessho.gold === s.factions.bessho.gold, 無理.msg);
}

/* ---------------------------------------------- 六、合力の続くかどうか */
console.log('\n── 六　合力は二年の約束');
{
  const 盤 = () => { const s = 写す(s0); s.factions.bessho.gold = 5000; s.specials.ataka_sui = { state: '合力', faction: 'bessho', anger: 0, months: 0, 約束: { y: s.year + 2, m: s.month } }; return s; };
  const s = 盤(), 可 = (x) => { const y = 写す(x); y.player = 'miyoshi'; y.factions.miyoshi.gold = 9000; return H.doSpecial(y, 'ataka_sui', '支援').specials.ataka_sui.faction === 'miyoshi'; };
  確('約束のあいだは、土地の主でも引き戻せない', !可(s));
  s.year += 2; s.month += 1;
  確('約束が明ければ、土地の主は誼を通じ直せる', 可(s));
  const a = 盤(); a.factions.bessho.gold = 0; H.水軍衆の月(a); const 一 = a.specials.ataka_sui.state; H.水軍衆の月(a);
  確('銭が二月滞れば離れる', 一 === '合力' && a.specials.ataka_sui.state === '中立');
  const b = 盤(); H.海戦の沙汰(b, 'miyoshi', 'bessho'); H.水軍衆の月(b); const 二 = b.specials.ataka_sui.state; H.海戦の沙汰(b, 'miyoshi', 'bessho'); H.水軍衆の月(b);
  確('船戦に二度続けて敗れれば離れる', 二 === '合力' && b.specials.ataka_sui.state === '中立');
  const c = 盤(); H.海戦の沙汰(c, 'miyoshi', 'bessho'); H.海戦の沙汰(c, 'bessho', 'miyoshi'); H.海戦の沙汰(c, 'miyoshi', 'bessho'); H.水軍衆の月(c);
  確('あいだに勝てば、敗けの数えは消える', c.specials.ataka_sui.state === '合力');
  const d = 盤(); for (const x of d.castles) if (x.faction === 'bessho') x.faction = 'miyoshi'; H.水軍衆の月(d);
  確('海の城を失えば離れる', d.specials.ataka_sui.state === '中立');
  const e = 盤(); H.最寄りの城(e, 町('ataka_sui')).faction = 'bessho'; H.水軍衆の月(e);
  確('その土地を押さえれば、保護に替わる', e.specials.ataka_sui.state === '保護' && e.specials.ataka_sui.faction === 'bessho');
}

/* ---------------------------------------------- 七、古い記録と賽 */
console.log('\n── 七　古い記録と、盤のほかの賽');
{
  const s = 写す(s0); for (const t of H.足す水軍衆) delete s.specials[t.id];
  確('足した衆の控えが無い古い記録でも、軍船を数えられる', H.navalPower(s, 'satomi').ships === H.navalPower(s0, 'satomi').ships);
  let 振 = 0; const 元 = Math.random; Math.random = () => { 振++; return 元(); };
  s.factions.hojo.海の気 = { y: s.year, m: s.month }; s.factions.hojo.gold = 9000;
  s.誘い = [{ fid: 'akamatsu', 町: 'ataka_sui', genId: (H.使者を選ぶ(s, 'akamatsu') || {}).id, 進み: 10, 始: { y: s.year, m: s.month } }];
  let 結 = null;
  for (let k = 0; k < 12; k++) { H.水軍衆の月(s); const r = H.水軍衆の采配(s, 'hojo'); if (r) 結 = r; s.month = (s.month % 12) + 1; s.factions.hojo.海の気 = { y: s.year, m: s.month }; }
  Math.random = 元;
  確('控えは月送りで補われる', H.足す水軍衆.every((t) => s.specials[t.id]));
  確('水軍衆の月と采配は、盤のほかの賽を振らない', 振 === 0, `${振}度`);
  確('海に心を配る他家は、己の土地の衆に船を与える', !!結 && ['支援', '保護'].includes(結.手), 結 ? `北条が${町(結.先).name}に${結.手}` : 'なし');
  const 静 = 写す(s0); 静.factions.hojo.gold = 9000; let 動 = 0;
  for (let k = 0; k < 12; k++) { if (H.水軍衆の采配(静, 'hojo')) 動++; 静.month = (静.month % 12) + 1; }
  確('海の用の無い家は、水軍に金を使わない', 動 === 0);
}

/* ---------------------------------------------- 八、札の勝ち目と画面の海戦

   出陣の札に「五割」と出て、画面では一割しか勝てない海があった。漁船の数が画面の戦の帰趨を
   動かし、盤の外の式は振れが大きすぎたためである。風は軍の札（年・月・番）で決まるので、
   いろいろな年と月で戦わせて割を取る。 */
console.log('\n── 八　札の勝ち目と、画面の海戦');
{
  const 元 = Math.random; let x = 20461; Math.random = () => { x |= 0; x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const 城 = (名) => s0.castles.find((c) => c.name === 名).id, 回 = 48;
  const 戦う = (s, 我, 路, men) => {
    const 将 = s.generals.filter((g) => g.faction === 我 && !g.captive).sort((a, b) => b.lead - a.lead).slice(0, 2).map((g) => g.id);
    let 勝 = 0;
    for (let i = 0; i < 回; i++) {
      const 軍 = { id: `a${1546 + (i * 7) % 40}-${1 + (i * 5) % 12}-${i * 37 + 5}`, faction: 我, men, local: men, gens: 将, path: 路, target: 路[1], rost: null };
      const c = H.海戦を仕立てる(s, 軍, H.seaInterception(s, 軍, '海路'), '海', '#24a', '#a42', '我', '彼');
      H.海戦を裁く(c.b); if (c.b.result === 'P') 勝++;
    }
    return 勝 / 回;
  };
  const 支 = 写す(s0); for (const [id, f] of [['izu_sui', 'hojo'], ['miura_sui', 'hojo'], ['awa_sui', 'satomi']]) 支.specials[id] = { state: '支援', faction: f, anger: 0, months: 0 };
  const 三 = 城('三崎城'), 館 = 城('館山城'), 組 = [['今川→九鬼', s0, 'imagawa', ['tahara', 'toba']], ['北条→里見', s0, 'hojo', [三, 館]], ['里見→北条', s0, 'satomi', [館, 三]],
    ['北条→里見（双方支援）', 支, 'hojo', [三, 館]], ['小早川→河野', s0, 'kobayakawa', ['mihara', 'kawanoe']], ['来島→小早川', s0, 'kurushima', [城('国分山城'), 'mihara']]];
  const 結 = 組.map(([名, s, 我, 路]) => ({ 名, 札: H.海の勝ち目(s, 我, 路, 路[1], 3000), 画: 戦う(s, 我, 路, 3000) }));
  確('どの海でも、札の勝ち目と画面の勝つ割の差は二割五分より小さい', 結.every((r) => Math.abs(r.札 - r.画) < 0.25), 結.map((r) => `${r.名} 札${Math.round(r.札 * 100)}・画面${Math.round(r.画 * 100)}`).join('　'));
  const 少 = 戦う(支, 'hojo', [三, 館], 1500), 多 = 戦う(支, 'hojo', [三, 館], 4500);
  確('連れていく兵（徴した小舟）が多くても少なくても、画面の勝つ割は変わらない', Math.abs(少 - 多) < 0.2, `千五百人${Math.round(少 * 100)}・四千五百人${Math.round(多 * 100)}`);
  const 船団 = H.makeFleet('P', { id: 'a', name: '甲', lead: 60, valor: 60, wit: 60 }, 0, 74, 500, 500, -Math.PI / 2, '#24a', { tekko: 0, atake: 1, seki: 5, kobaya: 6, kobune: 30 });
  const 前 = Math.max(...船団.ships.filter((v) => v.t !== 'kobune').map((v) => v.slotY)), 後 = Math.min(...船団.ships.filter((v) => v.t === 'kobune').map((v) => v.slotY));
  確('徴した小舟は、軍船の後ろに従う', 後 > 前, `軍船の最後尾${Math.round(前)}・小舟の先頭${Math.round(後)}`);
  Math.random = 元;
}

/* ---------------------------------------------- 九、札 */
(async () => {
  console.log('\n── 九　札が描ける');
  const { createRoot, act, React } = H, 枠 = document.getElementById('r');
  const 描く = async (要素) => { const root = createRoot(枠); await act(async () => { root.render(要素); }); const 文 = 枠.textContent.replace(/\s+/g, ' '); await act(async () => { root.unmount(); }); return 文; };
  const 下知 = { 誘う() {}, やめる() {}, 替える() {}, 引き止める() {} };
  const s = 写す(s0); s.factions.bessho.gold = 9000;
  const 一 = await 描く(React.createElement(H.水軍衆の札, { g: s, t: 町('ataka_sui'), 下知 }));
  確('誘う前の札に、船の数・月数・金が出る', /支援 28艘/.test(一) && /土地を持たずに誘う/.test(一) && /約\d+か月/.test(一) && /500貫/.test(一), 一.slice(0, 60));
  const t = H.doSasoi(s, 'ataka_sui', H.使者を選ぶ(s, 'bessho').id);
  const 二 = await 描く(React.createElement(H.水軍衆の札, { g: t, t: 町('ataka_sui'), 下知 }));
  確('誘っているあいだは、進みと使者が出る', /合力を誘っている/.test(二) && /使者を替える/.test(二) && /取りやめる/.test(二));
  const u = 写す(t); u.player = 'miyoshi';
  const 三 = await 描く(React.createElement(H.水軍衆の札, { g: u, t: 町('ataka_sui'), 下知 }));
  確('土地の主の札には、よその誘いと引き止めが出る', /別所家が合力を誘っている/.test(三) && /引き止める（200貫）/.test(三));
  const 四 = await 描く(React.createElement(H.渡海の見込み, { g: s, 家: 'bessho', 路: ['miki', 'sumoto'], 的id: 'sumoto', men: 3000 }));
  確('出陣の札に、双方の軍船と勝ち目が出る', /迎え撃たれます/.test(四) && /三好家　?.*軍船16艘/.test(四) && /およそ0％/.test(四), 四.slice(0, 90));
  const 五 = await 描く(React.createElement(H.渡海の見込み, { g: s, 家: 'oda', 路: ['nagoya', 'kiyosu'], 的id: 'kiyosu', men: 3000 }));
  確('陸の道では、海の札は出ない', 五 === '');
  確('描き損じが無い', 描き損じ.length === 0, 描き損じ[0] || '');

  console.log('');
  if (咎.length) { console.log('★背いた事:'); for (const x of 咎) console.log('   ' + x); }
  console.log('エラー:', 咎.length ? `${咎.length}件` : 'なし');
  process.exit(咎.length ? 1 : 0);
})();
