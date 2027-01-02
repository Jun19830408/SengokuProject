/* 囲みの札（GDD 9.2）。

   城が囲まれている、あるいはこちらが囲んでいる――そのとき盤の上で何が起きて
   いるのかは、月送りの中にしか書かれていなかった。城の帳を開いても「囲まれて
   います」の一行だけで、寄せ手が何人か、兵糧があと何月もつか、後詰が向かって
   いるかは、どこにも出ない。遊ぶ側の申し出は「包囲している、されている軍の
   情報をわかりやすく城のアラート情報として記載する」であった。

   札は城の名のすぐ下に置き、どの欄を開いていても目に入るようにした。

   ここで縛るのは二つ。見通しが月送りと同じ式から出ていること（見せる数と盤を
   動かす数とが食い違っては、知らせる意味がない）。そして、他家の城の内を
   偵察もせずに読ませないこと。 */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>',
  { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document;
global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafId = 0; const rafMap = new Map();
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: () => () => ({ addColorStop: () => {} }) });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
if (!dom.window.structuredClone) dom.window.structuredClone = structuredClone;
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { React, createRoot, act, CastleSheet, initState, advanceMonth, newRoster,
  囲みの様子, 囲んでいる様子, 城の保ち, 寄せ手の保ち, 城の兵, 守りの寄親,
  城に在る軍, 軍の中身, 軍の帳, findPath } = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};

const root = createRoot(document.getElementById('r'));

let 種 = 0x4C21;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
  let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* 囲まれた城の場を組む。

   見通しを測るときは、他家どうしの囲みを使う。遊ぶ側の城の囲みは、守りを
   旗頭に預けていないかぎり月送りでは進まない――退くか戦うかを大名が決めるまで
   待つ決まりだからである（core/inin.js の 守りを旗頭に任せるか）。進まぬ囲みで
   「何月で落ちるか」は測れない。札の見え方を検めるときだけ、自家の城を使う。 */
const 囲ませる = (opt = {}) => {
  const s = initState('oda');
  const 我が城 = !!opt.我が城;
  const c = 我が城
    ? s.castles.find((x) => x.faction === 'oda' && x.id !== s.factions.oda.本拠)
    : s.castles.find((x) => x.faction !== 'oda');
  const 敵城 = s.castles.find((x) => x.faction !== 'oda' && x.faction !== c.faction);
  const 将 = s.generals.find((x) => x.faction === 敵城.faction && !x.captive && !x.lord);
  if (将) 将.at = null;
  const 兵 = opt.寄せ手 == null ? 9000 : opt.寄せ手;
  const a = { id: 'S1', faction: 敵城.faction, from: 敵城.id, gens: 将 ? [将.id] : [],
    local: 兵, localTrain: 70, rost: newRoster(兵, 'arm-S1'), men: 兵 + (将 ? 将.retinue : 0),
    at: c.id, path: [c.id], prog: 0, food: opt.寄せ手の糧 == null ? 400000 : opt.寄せ手の糧,
    target: c.id, sieging: true };
  s.armies.push(a);
  s.sieges = [{ castleId: c.id, armyId: 'S1', months: 0, decided: null, enc: 60 }];
  if (opt.糧 != null) c.food = opt.糧;
  if (opt.民 != null) c.min = opt.民;
  return { s, c, a, 敵城 };
};

console.log('── 一　見通しは月送りと同じ式から出る');
{
  /* まず目盛りそのものを合わせる。一月送って、城の兵糧と民心が式どおりに
     減るかを見る。ここが合っていなければ、何月もつかの見通しは嘘になる。 */
  const { s, c, a } = 囲ませる({ 寄せ手: 4000, 糧: 40000, 民: 80 });
  const 保 = 城の保ち(s, c);
  const 前糧 = c.food, 前民 = c.min, 前寄糧 = a.food, 前寄兵 = a.men;
  const t = advanceMonth(s, s);
  const c2 = t.castles.find((x) => x.id === c.id);
  確('城の食い扶持は封鎖の扶持と囲みの食い潰しの和である',
    !!c2 && Math.abs((前糧 - c2.food) - 保.食) <= 1,
    `減り ${Math.round(前糧 - c2.food)}／式 ${保.食}`);
  確('民心は月に六.二ずつ離れる（囲みで五、封鎖で一.二）',
    !!c2 && Math.abs((前民 - c2.min) - H.民の離れ) <= 0.01,
    `${前民} → ${c2.min.toFixed(1)}`);
  /* 寄せ手の食いは、十日送って見る（ひと月のうちには、同じ家の加勢が米を持って加わることがある）。賽の目は、あとの見立てと
     ずれないように戻しておく */
  const 目 = 種, 一 = H.時を進める(s, s).armies.find((x) => x.id === 'S1'); 種 = 目;
  確('寄せ手の食い扶持は「総勢×〇.〇九」を月に二度（道中と囲み）。十日では、その三分の一',
    !!一 && Math.abs((前寄糧 - 一.food) - 前寄兵 * 0.09 * 2 / 3) <= 2,
    `減り ${Math.round(前寄糧 - 一.food)}／式 ${Math.round(前寄兵 * 0.09 * 2 / 3)}`);
}
{
  /* 城の保ち。札は「このままなら」と断ってある――強攻や後詰で早まることは
     あっても、何も起きずに見通しを越えて持ちこたえることはない。 */
  const { s, c } = 囲ませる({ 寄せ手: 4000, 糧: 4000, 民: 100 });
  const 保 = 城の保ち(s, c);
  確('兵糧の尽きるほうが早い', 保.訳 === '兵糧が尽きる',
    `兵糧${保.兵糧}ヶ月／民心${保.民心}ヶ月`);
  let t = s, 落ちた = null;
  for (let m = 1; m <= 保.月 + 2 && !落ちた; m++) {
    t = advanceMonth(t, t);
    const c2 = t.castles.find((x) => x.id === c.id);
    if (!c2 || c2.faction !== c.faction) 落ちた = m;
  }
  確('見通しの月を越えて持ちこたえはしない', 落ちた != null && 落ちた <= 保.月 + 1,
    `見通し ${保.月}ヶ月／実際 ${落ちた == null ? '落ちず' : 落ちた + 'ヶ月'}`);
}
{
  /* 民心では城は開かない。遊ぶ側の申し出は「民心25を下回ったら開城してしまうのですか？それは
     変なので辞めたい」であった。もとは民心が二十五を割れば開き、見通しも民心の月で縮んでいた。
     寄せ手が加勢を呼んで強攻に出ると、城は民心と関わりなく攻め落とされる。城兵を多くして
     強攻の目安（城方の三.五倍）に届かせず、囲みだけを進める */
  const { s, c } = 囲ませる({ 寄せ手: 300, 糧: 900000, 民: 40 });
  c.local = 20000;
  const 保 = 城の保ち(s, c);
  確('民心が低くても、見通しは兵糧が尽きる月で出る', 保.訳 === '兵糧が尽きる' && 保.月 === 保.兵糧,
    `兵糧${保.兵糧}ヶ月／民心が二十五を割るまで${保.民心}ヶ月`);
  確('民心が二十五を割るまでの月は、月に六.二の目減りで出る（見せるだけ）',
    保.民心 === Math.floor((40 - 25) / H.民の離れ) + 1, `${保.民心}ヶ月（民心40）`);
  let t = s, 開いた = null;
  for (let m = 1; m <= 5 && !開いた; m++) {
    t = advanceMonth(t, t);
    const c2 = t.castles.find((x) => x.id === c.id);
    if (!c2 || c2.faction !== c.faction) 開いた = m;
  }
  const c3 = t.castles.find((x) => x.id === c.id);
  確('民心が二十五を割っても、兵糧が残るうちは城は開かない', !開いた && !!c3 && c3.min < 25,
    `五か月囲んで民心${c3 ? c3.min.toFixed(1) : '-'}・${開いた ? 開いた + 'ヶ月目に開いた' : '開かない'}`);
}
{
  /* 強攻の見込み。遊ぶ側の申し出は「寄せ手が1.6倍でもほとんど落ちると言うのは流石によくない
     ですね。3倍くらいあって初めて落とせる確率が60%くらいになるようにしたい」であった。
     三倍の六割はそのままに、二倍と二.五倍を、合戦の画面の結果（どちらも一度も落ちなかった）に
     合わせて下げた。画面で測った割合：二.七五倍で四つに一つ、三.五倍で九割余り、四倍と五倍で九割五分ほど */
  const 見 = (r, 出) => Math.round(H.強攻の見込み(r, 出) * 100);
  確('力攻めの見込みは、二倍でまず落ちず、三倍で六割、四倍で九割六分',
    見(2) <= 1 && 見(3) === 60 && 見(4) >= 95,
    `1.6倍${見(1.6)}％・2倍${見(2)}％・2.5倍${見(2.5)}％・2.75倍${見(2.75)}％・3倍${見(3)}％・3.5倍${見(3.5)}％・4倍${見(4)}％`);
  確('二.五倍は一割に届かず、二.七五倍は四つに一つ、三.五倍は九割余り（画面の戦の割合）',
    見(2.5) < 10 && 見(2.75) >= 20 && 見(2.75) <= 32 && 見(3.5) >= 88 && 見(3.5) <= 96);
  let 昇 = true; for (let r = 0; r < 8; r += 0.05) if (H.強攻の見込み(r + 0.05) < H.強攻の見込み(r)) 昇 = false;
  確('寄せ手が多いほど落ちやすく、どれほど多くても必ずは落ちない', 昇 && H.強攻の見込み(20) < 1, `二十倍で${見(20)}％`);
  確('出城のある城は落ちにくい（三倍で四割を切る）', 見(3, true) < 40, `三倍で${見(3, true)}％`);
  /* 遊ぶ側の申し出は「AI(自軍、他国含めて)の基本戦略は包囲とし、城兵の3.5倍以上の兵で攻めた場合のみ強攻する」であった */
  確('采配が攻めかかるのは、キャンペーンでは三.五倍から（見込みは九割余り）',
    H.強攻の比 === 3.5 && !H.数で押せるか(3.49) && H.数で押せるか(3.5) && H.強攻の見込み(3.5) > 0.9,
    `三.五倍の見込み${見(3.5)}％`);
  確('出城のある城へは、比を八割に見て攻めかかる（四.三倍では攻めかからず、四.四倍なら攻めかかる）',
    !H.数で押せるか(4.3, true) && H.数で押せるか(4.4, true));
  確('風雲モードの目安は、もとの二.七倍のまま（見込みは二割ほど。出城があれば八割に見る）',
    !H.数で押せるか(2.7, false, false, true) && H.数で押せるか(2.71, false, false, true) && Math.abs(H.強攻の見込み(2.7) - 0.2) < 0.03
    && !H.数で押せるか(3, true, false, true) && H.数で押せるか(3.4, true, false, true), `二.七倍の見込み${見(2.7)}％`);
  {
    const 出る割 = (盤面, 比) => { let n = 0; for (let i = 0; i < 2000; i++) if (H.強攻に出るか(盤面, 比)) n++; return n / 2000; };
    const 本 = 出る割({}, 3.5), 足らず = 出る割({}, 3.4), 風 = 出る割({ 風雲: {} }, 3.5);
    確('三.五倍に足りていれば、賽を振らずに攻めかかる。風雲モードは月に四割五分の目のまま',
      本 === 1 && 足らず === 0 && Math.abs(風 - 0.45) < 0.05, `三.五倍${本}・三.四倍${足らず}・風雲${風.toFixed(2)}`);
  }
  確('風雲モードで盤に立つ力攻めの目安は、二倍のまま（出城があっても同じ）',
    H.盤で戦う強攻の比 === 2 && !H.数で押せるか(2, false, true) && H.数で押せるか(2.01, false, true)
    && H.数で押せるか(2.01, true, true) && !H.数で押せるか(2.01));
}
{
  /* 二倍の寄せ手は攻めかからない（もとは一.六倍、その次は二倍、さらに二.七倍を超えれば月に四割五分の目で
     攻めかかっていた）。城兵の数は揃え、兵糧は尽きぬようにして囲みだけ進める。
     率いる将が優れていれば押す比が上がる（core/shussei.js 将の利。器量九十五なら一.二五倍）ので、
     ここでは並の将（器量六十）に率いさせる */
  const { s, c, a } = 囲ませる({ 寄せ手: 1000, 糧: 900000, 民: 100 });
  for (const id of a.gens) Object.assign(s.generals.find((x) => x.id === id), { lead: 60, valor: 60, wit: 60 });
  const 守 = H.城の兵(s, c);
  a.local = Math.round(守 * 2); a.men = a.local + (a.gens.length ? (s.generals.find((x) => x.id === a.gens[0]) || {}).retinue || 0 : 0);
  a.rost = H.newRoster(a.local, 'arm-S1');
  let t = s, 攻め = 0, 落ちた = null;
  for (let m = 1; m <= 6 && !落ちた; m++) {
    const n0 = (t.chronicle || []).length;
    t = advanceMonth(t, t);
    for (const e of (t.chronicle || []).slice(n0)) if (String(e.text).includes(c.name) && String(e.text).includes('攻めかかった')) 攻め++;
    const c2 = t.castles.find((x) => x.id === c.id);
    if (!c2 || c2.faction !== c.faction) 落ちた = m;
  }
  const a2 = t.armies.find((x) => x.id === 'S1');
  確('並の将の二倍の寄せ手は攻めかからない（加勢が来て三.五倍に届けば別）',
    攻め === 0 || (a2 && a2.men >= 守 * 3.5), `六か月で${攻め}度攻めかかった${落ちた ? `・${落ちた}か月目に落ちた` : ''}`);
}
{
  const { a } = 囲ませる({ 寄せ手: 6000, 寄せ手の糧: 2000 });
  確('寄せ手の保ちは総勢の〇.〇九の二倍で割って出る',
    寄せ手の保ち(a) === Math.floor(2000 / (Math.round(a.men * 0.09) * 2)),
    `${寄せ手の保ち(a)}ヶ月（兵${a.men}・糧2,000）`);
}

{
  /* 札の見込みは、月送りと同じ量りで出す。率いる将の器量（core/shussei.js 将の利）を込めずに出していたので、
     優れた将の寄せ手では、札の見込みより高い割合で落ちていた */
  const 量る = (器) => {
    const { s, c, a } = 囲ませる({ 寄せ手: 1000, 糧: 900000, 民: 100 });
    for (const id of a.gens) Object.assign(s.generals.find((x) => x.id === id), { lead: 器, valor: 器, wit: 器, retinue: 0 });
    c.出城 = null; const 守 = 城の兵(s, c); a.local = Math.round(守 * 3); a.men = a.local;
    return { 様: 囲みの様子(s, c, { 守りの寄親, 月数: H.marchMonthsOf }), 比: H.城を押す比(s, [a], 守) };
  };
  const 並 = 量る(60), 優 = 量る(95);
  確('三倍の寄せ手は、並の将なら囲んで待ち、優れた将なら数で押せる', !並.様.寄せ手.強攻 && 優.様.寄せ手.強攻,
    `押す比 並の将${並.比.toFixed(2)}・優れた将${優.比.toFixed(2)}`);
  確('札の見込みは、将の器量を込めた比で出る', 優.様.寄せ手.強攻の見込み === H.強攻の見込み(優.比)
    && Math.abs(優.比 - 並.比 * 1.25) < 0.01 && 優.様.寄せ手.強攻の見込み > 0.55,
    `並の将${Math.round(並.様.寄せ手.強攻の見込み * 100)}％・優れた将${Math.round(優.様.寄せ手.強攻の見込み * 100)}％`);
}

console.log('\n── 二　札に要る事柄が揃う');
{
  const { s, c, a, 敵城 } = 囲ませる({ 我が城: true, 糧: 24000, 民: 68 });
  /* 後詰を一手、向かわせておく */
  const 他 = s.castles.find((x) => x.faction === c.faction && x.id !== c.id);
  s.armies.push({ id: 'R1', faction: c.faction, from: 他.id, gens: [], local: 4200,
    localTrain: 70, rost: newRoster(4200, 'arm-R1'), men: 4200, at: 他.id,
    path: [他.id, c.id], prog: 0, food: 9000, target: c.id, relief: c.id });
  s.sieges[0].relief = 'R1';
  const 様 = 囲みの様子(s, c, { 守りの寄親, 月数: H.marchMonthsOf });
  確('囲まれているとわかる', !!様 && 様.囲まれている === true);
  確('寄せ手の家・大将・兵がわかる',
    !!様.寄せ手 && 様.寄せ手.家.name === s.factions[敵城.faction].name && 様.寄せ手.兵 === a.men,
    `${様.寄せ手.家.name}・${様.寄せ手.大将 ? 様.寄せ手.大将.name : '—'}・${様.寄せ手.兵}人`);
  確('寄せ手の兵糧の保ちがわかる', 様.寄せ手.保ち === 寄せ手の保ち(a), `${様.寄せ手.保ち}ヶ月`);
  確('城方の兵がわかる', 様.城方.兵 === 城の兵(s, c), `${様.城方.兵}人`);
  確('城の保ちと訳がわかる', 様.城方.月 === 城の保ち(s, c).月 && !!様.城方.訳,
    `あと${様.城方.月}ヶ月（${様.城方.訳}）`);
  確('強攻の目がわかる', 様.寄せ手.強攻 === H.数で押せるか(H.城を押す比(s, [a], 城の兵(s, c)), !!c.出城),
    様.寄せ手.強攻 ? '数で押される' : '押しきれない');
  確('後詰が向かっているとわかる', 様.後詰ら.length === 1 && 様.後詰ら[0].兵 === 4200,
    様.後詰ら.map((r) => `${r.兵}人・あと${r.月}ヶ月`).join('／') || 'なし');
}
{
  /* 囲まれてはいないが、敵が向かっている城 */
  const s = initState('oda');
  const c = s.castles.find((x) => x.faction === 'oda');
  const 敵城 = s.castles.find((x) => x.faction !== 'oda');
  s.armies.push({ id: 'M1', faction: 敵城.faction, from: 敵城.id, gens: [], local: 7000,
    localTrain: 70, rost: newRoster(7000, 'arm-M1'), men: 7000, at: 敵城.id,
    path: [敵城.id, c.id], prog: 0, food: 9000, target: c.id });
  const 様 = 囲みの様子(s, c, { 守りの寄親, 月数: H.marchMonthsOf });
  確('迫る軍がわかる', !!様 && !様.囲まれている && 様.迫る.length === 1,
    様 ? 様.迫る.map((q) => `${q.家.name}${q.兵}人・あと${q.月}ヶ月`).join('／') : 'なし');
}

console.log('\n── 三　こちらが囲んでいる城');
{
  const s = initState('oda');
  const 的 = s.castles.find((x) => x.faction !== 'oda');
  const 将 = s.generals.find((x) => x.faction === 'oda' && !x.captive && !x.lord);
  将.at = null;
  s.armies.push({ id: 'A1', faction: 'oda', from: s.factions.oda.本拠, gens: [将.id],
    local: 9000, localTrain: 72, rost: newRoster(9000, 'arm-A1'), men: 9000 + 将.retinue,
    at: 的.id, path: [的.id], prog: 0, food: 60000, target: 的.id, sieging: true });
  s.sieges = [{ castleId: 的.id, armyId: 'A1', months: 2, decided: null }];
  const 攻 = 囲んでいる様子(s, 的, 'oda', { 月数: H.marchMonthsOf, 見える: () => false });
  確('囲んでいるとわかる', !!攻 && 攻.囲んでいる === true && 攻.月数 === 2);
  確('味方の兵と兵糧の保ちがわかる', 攻.兵 > 9000 && 攻.保ち > 0,
    `${攻.兵}人・兵糧あと${攻.保ち}ヶ月`);
  確('偵察していなければ城の内は読めない', 攻.見えている === false && 攻.城方 === null);
  const 攻2 = 囲んでいる様子(s, 的, 'oda', { 月数: H.marchMonthsOf, 見える: () => true });
  確('偵察していれば城の内が読める', 攻2.見えている === true && !!攻2.城方,
    攻2.城方 ? `城方${攻2.城方.兵}人・あと${攻2.城方.月}ヶ月` : 'なし');
  /* 三.五倍に届けばひとりでに攻めかかるのは、旗頭に任せた囲みだけ。手ずからの囲みは、遊ぶ人が囲みの帳で決める */
  const 手 = 攻2.月の目; s.armies.find((x) => x.id === 'A1').旗頭 = 将.id;
  const 任 = 囲んでいる様子(s, 的, 'oda', { 月数: H.marchMonthsOf, 見える: () => true }).月の目;
  確('手ずからの囲みでは月の目を言わず、旗頭に任せた囲みで言う', 手 === false && 任 === true);
}

console.log('\n── 四　城の帳に札が出る');
{
  /* 風雲モード：主人公の上司が率いる囲みの力攻めは、城の盤で戦う。目安は二倍のままで、札もそう言う。
     主人公が自ら決める囲みでは、キャンペーンの手ずからの囲みと同じく、月の目を言わない */
  const s = H.initState('oda'); H.風雲を始める(s);
  const 上 = s.generals.find((x) => x.id === s.風雲.上司); 上.at = null;
  const 的 = s.castles.find((x) => x.faction !== 'oda' && !String(x.faction).startsWith('_')); 的.出城 = null;
  const 守 = 城の兵(s, 的);
  const 軍 = { id: 'F1', faction: 'oda', gens: [上.id], local: 守, localTrain: 66, rost: null, men: 守,
    at: 的.id, from: s.風雲.城, path: [的.id], prog: 0, sieging: true, food: 90000, target: 的.id };
  s.armies.push(軍); s.sieges = [{ castleId: 的.id, armyId: 'F1', months: 1, decided: null }];
  const 利 = H.城を押す比(s, [軍], 守);
  const 札 = (比) => {
    軍.men = Math.round(守 * 比 / 利);
    act(() => { root.render(React.createElement(CastleSheet, {
      g: structuredClone(s), castle: 的, land: false, tab: '内政', setTab: () => {}, onClose: () => {} })); });
    return document.body.textContent.replace(/\s+/g, ' ');
  };
  const 句 = (x) => (x.match(/(数で押せる|将の器量も込めて、城方の二倍)[^％]*％/) || ['—'])[0];
  const 二 = 札(2.3);
  確('風雲で上司の率いる囲みは、二倍を超えれば攻めかかると言う', /将の器量も込めて、城方の二倍を超える。月に四割五分の目で攻めかかる。一度の力攻めで落とせる見込み\d+％/.test(二)
    && !/数で押せる/.test(二), 句(二));
  軍.風雲の主の軍 = true;
  const 己二 = 札(2.3), 己三 = 札(3.4);
  確('主人公が自ら決める囲みでは、月の目を言わない', 句(己二) === '—' && /数で押せる/.test(己三) && !/月に四割五分/.test(己三), 句(己三));
}
{
  const { s, c, a } = 囲ませる({ 我が城: true, 糧: 24000, 民: 68 });
  const 読む = (盤) => {
    act(() => { root.render(React.createElement(CastleSheet, {
      g: 盤, castle: 盤.castles.find((x) => x.id === c.id), land: false, tab: '内政', setTab: () => {}, onClose: () => {},
    })); });
    return document.body.textContent.replace(/\s+/g, ' ');
  };
  const 利 = H.城を押す比(s, [a], a.men), 押す = (比) => { const t = structuredClone(s); t.castles.find((x) => x.id === c.id).出城 = null;
    t.armies.find((x) => x.id === 'S1').men = Math.round(城の兵(t, t.castles.find((x) => x.id === c.id)) * 比 / 利); return t; };
  const 文 = 読む(押す(4)), 文三 = 読む(押す(3));
  確('「囲まれている」の札が立つ', /【囲まれている】/.test(文));
  確('寄せ手の兵が読める', /寄せ手/.test(文) && /人/.test(文));
  確('落ちるまでの見通しが読める', /あと(\d+か月)?(\d+日)?で落ちる（[^）]+）/.test(文),
    (文.match(/あと(\d+か月)?(\d+日)?で落ちる（[^）]*）/) || ['—'])[0]);
  確('内政の欄を開いていても出る（どの欄でも目に入る）', /【囲まれている】/.test(文));
  確('三.五倍以上の寄せ手は、着いた次の回から三十日に一度攻めかかってくると言い、落ちる見込みを添える',
    /寄せ手は数で押せる（将の器量も込めて、城方の4\.0倍）。着いた次の回から、三十日に一度攻めかかってくる。/.test(文)
    && /一度の力攻めで落ちる見込み\d+％/.test(文) && !/月に四割五分/.test(文), (文.match(/寄せ手は数で押せる[^％]*％/) || ['—'])[0]);
  確('三.五倍に届かない寄せ手は、囲んで待つと言う',
    /寄せ手は城方の3\.0倍（将の器量込み）。三.五倍に届くまでは攻めかからず、囲んで待つ。/.test(文三) && !/数で押せる/.test(文三),
    (文三.match(/寄せ手は城方の[^。]*。[^。]*。/) || ['—'])[0]);
  {
    const t = 押す(4); t.風雲 = {}; const 文四 = 読む(t);
    確('風雲モードの札は、もとの言い方のまま', /城方の二.七倍を超える/.test(文四) && !/三.五倍/.test(文四), (文四.match(/寄せ手は数で押せる[^％]*％/) || ['—'])[0]);
  }
  /* 他家の城では、内を読ませない */
  const 的 = s.castles.find((x) => x.faction !== 'oda');
  s.sieges.push({ castleId: 的.id, armyId: 'S1', months: 1, decided: null });
  const 文2 = (() => {
    act(() => { root.render(React.createElement(CastleSheet, {
      g: s, castle: 的, land: false, tab: '内政', setTab: () => {}, onClose: () => {},
    })); });
    return document.body.textContent.replace(/\s+/g, ' ');
  })();
  確('他家の城に「囲まれている」の札は出ない', !/【囲まれている】/.test(文2));
}

/* ── 五　城の下に立つ軍（GDD 6.4 / 9.2）

   城の下には、城の兵とは別に軍が立っていることがある。落とした城に留まる手勢、
   救いに着いた後詰、旗の下の家の援軍――どれも「城に入った」わけではないので、
   城の兵数には出てこない。遊ぶ側の申し出は「城が攻められているだけでなく、その城に
   在陣している軍の情報も見れるようにしてほしい」であった。 */
console.log('\n── 五　城の下に立つ軍');
{
  const s = initState('oda');
  const 本拠 = s.castles.find((x) => x.id === s.factions.oda.本拠);
  const 的 = s.castles.find((x) => x.faction !== 'oda');
  const 将ら = s.generals.filter((x) => x.faction === 'oda' && x.at === 本拠.id && !x.lord).slice(0, 2);
  for (const g2 of 将ら) g2.at = null;
  s.armies.push({ id: 'Z1', faction: 'oda', from: 本拠.id, gens: 将ら.map((x) => x.id),
    local: 4800, localTrain: 72, rost: newRoster(4800, 'arm-Z1'),
    men: 4800 + 将ら.reduce((t, x) => t + x.retinue, 0), at: 本拠.id, path: [本拠.id],
    prog: 0, food: 16000, target: null, 在陣: 本拠.id });
  s.armies.push({ id: 'Z2', faction: 的.faction, from: 的.id, gens: [], local: 2600,
    localTrain: 68, rost: newRoster(2600, 'arm-Z2'), men: 2600, at: 本拠.id,
    path: [本拠.id], prog: 0, food: 5000, target: 本拠.id, 在陣: 本拠.id });
  const 在 = 城に在る軍(s, 本拠, { 味方か: (st, a, b) => a === b });
  確('城の下に立つ軍を二手とも数える', 在.length === 2,
    在.map((q) => `${q.家.name}（${q.用}・${q.兵}人）`).join('／'));
  確('味方が先に並ぶ', 在[0].味方 === true && 在[1].味方 === false);
  確('用がわかる', 在[0].用 === '在陣' && 在[1].用 === '城下に陣',
    在.map((q) => q.用).join('／'));
  確('将と兵糧がわかる', 在[0].将ら.length === 将ら.length && 在[0].月 > 0,
    `${在[0].将ら.map((x) => x.name).join('・')}／兵糧${在[0].兵糧}石（${在[0].月}ヶ月分）`);
  /* 囲んでいる寄せ手は、囲みの札が受け持つ。ここでは重ねて出さない。 */
  s.sieges = [{ castleId: 本拠.id, armyId: 'Z2', months: 1, decided: null }];
  const 在2 = 城に在る軍(s, 本拠, { 味方か: (st, a, b) => a === b });
  確('囲んでいる寄せ手は重ねて数えない', 在2.length === 1 && 在2[0].軍.id === 'Z1',
    在2.map((q) => q.軍.id).join('／'));
  /* 城の帳に札が出る */
  s.sieges = [];
  act(() => { root.render(React.createElement(CastleSheet, {
    g: s, castle: 本拠, land: false, tab: '内政', setTab: () => {}, onClose: () => {},
  })); });
  const 文 = document.body.textContent.replace(/\s+/g, ' ');
  確('城の帳に「この城に在る軍」の札が立つ', /【この城に在る軍】/.test(文));
  確('味方の軍の将が読める', 将ら.every((x) => 文.includes(x.name)),
    将ら.map((x) => x.name).join('・'));
  確('他家の軍も出る', 文.includes(s.factions[的.faction].name));
}

/* ── 六　軍の帳（GDD 7.3）

   地図には進んでいる軍が「軍」の印で出ていたが、押しても何も起きなかった。
   総勢の数だけが印の脇に添えてあるきりで、誰が率いているのか、何を積んでどこへ
   向かっているのかは読めない。印を押せば中身が読めるようにした。 */
console.log('\n── 六　軍の帳');
{
  const s = initState('oda');
  const 本拠 = s.castles.find((x) => x.id === s.factions.oda.本拠);
  const 的 = s.castles.find((x) => x.faction !== 'oda');
  const 将ら = s.generals.filter((x) => x.faction === 'oda' && x.at === 本拠.id && !x.lord).slice(0, 3);
  for (const g2 of 将ら) g2.at = null;
  const 道 = findPath(本拠.id, 的.id) || [本拠.id, 的.id];
  const a = { id: 'G1', faction: 'oda', from: 本拠.id, gens: 将ら.map((x) => x.id),
    local: 4800, localTrain: 72,
    rost: newRoster(4800, 'arm-G1', { yari: 56, yumi: 21, teppo: 3, kiba: 20 }),
    men: 4800 + 将ら.reduce((t, x) => t + x.retinue, 0), at: 道[0], path: 道, prog: 0.4,
    food: 16000, target: 的.id };
  s.armies.push(a);
  const 中 = 軍の中身(s, a, { 月数: H.marchMonthsOf });
  確('総勢と内訳がわかる', 中.兵 === a.men && 中.地 === 4800 && 中.直 > 0,
    `総勢${中.兵}（地${中.地}＋直属${中.直}）`);
  確('兵科の割りがわかる',
    Object.keys(中.兵科).length >= 3
    && Math.abs(Object.values(中.兵科).reduce((t, n) => t + n, 0) - 中.兵) <= 5,
    Object.entries(中.兵科).map(([t, n]) => `${t}${n}`).join('・'));
  確('率いる将がわかる', 中.将ら.length === 将ら.length,
    中.将ら.map((x) => x.name).join('・'));
  確('出どころと行き先がわかる',
    中.出どころ.id === 本拠.id && 中.行き先.id === 的.id && 中.月 >= 1,
    `${中.出どころ.name} → ${中.行き先.name}（およそ${中.月}ヶ月）`);
  確('兵糧の保ちがわかる', 中.糧月 >= 30 && 中.兵糧 === 16000,
    `${中.兵糧}石（道中${中.糧月}ヶ月分）`);
  確('用がわかる', 中.用 === '進軍', 中.用);
  act(() => { root.render(React.createElement(軍の帳, { g: s, 軍: a, onClose: () => {} })); });
  const 文 = document.body.textContent.replace(/\s+/g, ' ');
  確('帳に将の名が並ぶ', 将ら.every((x) => 文.includes(x.name)));
  確('帳に兵科が出る', /槍/.test(文) && /騎馬/.test(文), (文.match(/槍 [\d,]+/) || ['—'])[0]);
  確('帳に行き先と着く日が出る', 文.includes(的.name) && /\d+月\d+日に着く/.test(文),
    (文.match(/(\d+年)?\d+月\d+日に着く/) || ['—'])[0]);
}

console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
process.exit(咎.length ? 1 : 0);
