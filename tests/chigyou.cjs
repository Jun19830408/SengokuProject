/* ============================================================
   知行の村（hitori/chigyou.js）と功名・感状（hitori/koumyou.js）の試験。物頭・侍大将

   遊ぶ人への案：「内一『知行の村を治める』：知行を『○郡の○か村』として持ちます。検地・用水の普請・年貢の割を月の行いで行い、
   村の石高を上げれば禄高（＝身分）が上がります。年貢を重くすれば金は増えますが、一揆・逃散の恐れがあります」「戦三『功名と
   感状』：一番槍・一番乗り・殿を数え、主君から感状が出ます（覚え・加増に効く）」。答え：「⑵いったんその提案内容で実装して
   みてください」。
     一、知行の村：物頭・侍大将の知行を、住む城の郡の村として持つ（百石ごとに一か村）。隠し田は知行の一割二分
     二、年貢：毎月、知行×割×〇.五÷十二の金（端は持ち越す）。民の心は割ごとの的へ月に三ずつ寄る
     三、検地：隠し田のうち知行の四分を見つけて知行に足す（民の心が四下がる）。隠し田が尽きれば増えない
     四、普請：金（知行の百分の一、二貫から）で知行を二分（する度に〇.九を掛ける）増やす（民の心が三上がる）。金が足りなければできない
     五、一揆・逃散：民の心が三十を下回れば一揆（その月の年貢は入らず、覚えが五下がり、民の心が十戻る）、二十を下回れば逃散
         （知行が五分減る）
     六、月の行いに検地・普請が出て、月の初めに年貢とまとめて記す。知行が身分の境に届けば身分が上がる
     七、屋敷の知行の村の欄（年貢の割の釦・民の心・隠し田・普請）
     八、功名：一番槍（味方でいちばん先に槍を合わせた隊が主人公の隊）・一番乗り（城攻めでいちばん先に門を破った）・殿（負け戦で
         崩れず槍を合わせた）。感状一通で勲功三・覚え三。合戦の記に添え、屋敷に通数を出す
   を確かめる。値はみな仮。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: (t, p) => { if (p === 'measureText') return () => ({ width: 30 }); return () => ({ addColorStop: () => {} }); } });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 200));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, initState } = H;
const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 0x7C31;
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 物頭にする = (知行 = 200) => { const s = initState('oda'); H.風雲を始める(s); const f = s.風雲; f.身分 = '物頭'; f.知行 = 知行; f.序を見た = true; return s; };
const 並び = (...v) => { let k = 0; return () => v[Math.min(k++, v.length - 1)]; };

(async () => {
  console.log('── 一　知行の村');
  {
    const s = 物頭にする(200), f = s.風雲;
    const 村 = H.知行の村を整える(s);
    確('物頭の知行を、住む城の郡の村として持つ（那古野なら愛知郡、二百石で二か村）', !!村 && 村.郡 === '愛知郡' && H.村の数(f) === 2 && 村.割 === '四公六民' && 村.民 === 60, JSON.stringify(村));
    確('隠し田は知行の一割二分（二十四石）', 村.隠し田 === 24);
    f.知行 = 350; H.知行の村を整える(s);
    確('加増で知行が増えれば、増えたぶんの隠し田を足す（百五十石 → 十八石）', 村.隠し田 === 42 && 村.前の知行 === 350);
    const s2 = initState('oda'); H.風雲を始める(s2); s2.風雲.身分 = '三百人長';
    確('三百人長には知行の村が無い', H.知行の村を整える(s2) === null && !s2.風雲.知行の村);
    確('侍大将も知行の村を持つ', (() => { const s3 = 物頭にする(500); s3.風雲.身分 = '侍大将'; return !!H.知行の村を整える(s3); })());
  }

  console.log('\n── 二　年貢と民の心');
  {
    const s = 物頭にする(200), f = s.風雲; H.知行の村を整える(s); f.金 = 0;
    確('一月の年貢は知行×割×〇.五÷十二（四公六民で三.三貫ほど）', Math.abs(H.月の年貢(f) - 200 * 0.4 * 0.5 / 12) < 1e-9, H.月の年貢(f).toFixed(2));
    const 文 = [0, 1, 2].map(() => H.知行の村の月の初め(s, () => 0.99).年貢);
    確('端は持ち越し、三月で十貫（三・三・四）', f.金 === 10 && /^年貢（四公六民）3貫が納められた/.test(文[0]), `金 ${f.金}貫・${文.join('／')}`);
    確('民の心は四公六民の的（七十）へ月に三ずつ寄る（六十 → 六十九）', f.知行の村.民 === 69, `民 ${f.知行の村.民}`);
    確('年貢の割を替えられる（六公四民。年貢が増える）', H.年貢の割を替える(f, '六公四民') && Math.abs(H.月の年貢(f) - 200 * 0.6 * 0.5 / 12) < 1e-9 && !H.年貢の割を替える(f, '七公三民'));
    H.知行の村の月の初め(s, () => 0.99);
    確('六公四民では民の心が的（三十五）へ下がる', f.知行の村.民 === 66);
  }

  console.log('\n── 三・四　検地と用水の普請');
  {
    const s = 物頭にする(200), f = s.風雲; H.知行の村を整える(s); const 政 = f.政務;
    const 文 = H.検地する(s);
    確('検地で知行の四分（八石）の隠し田を見つけて知行に足す（民の心が四下がり、政務が一上がる）', f.知行 === 208 && f.知行の村.隠し田 === 16 && f.知行の村.民 === 56 && f.政務 === 政 + 1, 文);
    H.検地する(s); H.検地する(s);
    確('隠し田が尽きるまで（二十四石）しか増えない', f.知行 === 224 && f.知行の村.隠し田 === 0 && /隠し田はもう無かった/.test(H.検地する(s)) && f.知行 === 224);
    f.金 = 1;
    確('金が足りなければ普請はできない（知行の百分の一、二貫から）', H.普請の費え(f) === 2 && /金が足りず/.test(H.普請する(s)) && f.知行 === 224 && f.金 === 1);
    f.金 = 10; const 民 = f.知行の村.民;
    const 文2 = H.普請する(s);
    確('普請で知行が二分（四石）増え、金が二貫減り、民の心が三上がる', f.知行 === 228 && f.金 === 8 && f.知行の村.民 === 民 + 3 && f.知行の村.普請 === 1, 文2);
    確('普請はする度に伸びが〇.九倍になる', H.普請の伸び(f) === Math.max(1, Math.round(228 * 0.02 * 0.9)), `${H.普請の伸び(f)}石`);
    確('検地・普請で増えた知行には、隠し田を足さない', (() => { H.知行の村を整える(s); return f.知行の村.隠し田 === 0; })());
  }

  console.log('\n── 五　一揆・逃散');
  {
    const s = 物頭にする(200), f = s.風雲; H.知行の村を整える(s); f.知行の村.民 = 20; f.金 = 0; const 覚え = f.覚え;
    const r = H.知行の村の月の初め(s, () => 0);
    確('民の心が三十を下回れば一揆（その月の年貢は入らず、覚えが五下がり、民の心が十戻る）', r.事ら.length === 1 && /一揆が起きた/.test(r.事ら[0]) && f.金 === 0 && !r.年貢
      && f.覚え === 覚え - 5 && f.知行の村.民 === 33, r.事ら[0]);
    const s2 = 物頭にする(200), f2 = s2.風雲; H.知行の村を整える(s2); f2.知行の村.民 = 5; H.年貢の割を替える(f2, '六公四民');
    const r2 = H.知行の村の月の初め(s2, 並び(0.99, 0));
    確('民の心が二十を下回れば逃散しうる（知行が五分減る）', r2.事ら.length === 1 && /逃散し、知行が200石から190石に減った/.test(r2.事ら[0]) && f2.知行 === 190 && !!r2.年貢, r2.事ら[0]);
    const s3 = 物頭にする(200); H.知行の村を整える(s3); s3.風雲.知行の村.民 = 50;
    確('民の心が三十より上なら、一揆も逃散も起きない', H.知行の村の月の初め(s3, () => 0).事ら.length === 0);
  }

  console.log('\n── 六　月の行いと身分');
  {
    const s = 物頭にする(200), f = s.風雲; H.知行の村を整える(s); f.金 = 5;
    const 一覧 = H.月の行いを見る(f).map((x) => x.名);
    確('物頭の月の行いに検地と普請が出る（開墾・商いなどはそのまま）', 一覧.includes('検地') && 一覧.includes('普請') && 一覧.includes('開墾・商い') && 一覧.includes('交流'), 一覧.join('・'));
    f.行い = ['検地', '普請'];
    H.風雲の月の初め(s);
    const 記 = f.記.map((x) => x.文).find((x) => /^知行の村：/.test(x)) || '';
    確('月の初めに、年貢・検地・普請を一行にまとめて記す', /年貢（四公六民）3貫/.test(記) && /検地で隠し田8石/.test(記) && /用水の普請（金2貫）/.test(記), 記);
    確('三百人長の月の行いには出ない', (() => { const s2 = initState('oda'); H.風雲を始める(s2); s2.風雲.身分 = '三百人長'; return !H.月の行いを見る(s2.風雲).some((x) => x.名 === '検地'); })());
    const s4 = 物頭にする(200), f4 = s4.風雲; H.知行の村を整える(s4);
    const 次 = H.主人公の次の身分(s4);
    確('次の身分の境が分かる', !!次 && 次.要る > 200, 次 ? `${次.key} ${次.要る}石` : '');
    f4.知行 = 次.要る - 3; f4.知行の村.前の知行 = f4.知行; f4.知行の村.隠し田 = 50; f4.行い = ['検地']; f4.賞した勲功 = f4.勲功;
    H.風雲の月の初め(s4);
    確('検地で知行が身分の境に届けば、身分が上がる', f4.身分 === 次.key, `${f4.身分}・知行 ${f4.知行}石（境 ${次.要る}石）`);
  }

  console.log('\n── 七　屋敷の知行の村の欄');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
    const s = 物頭にする(200);
    let 今 = s;
    function 包む() {
      const [g, setG] = React.useState(s);
      今 = g;
      return React.createElement('div', { style: { display: 'flex' } }, React.createElement(H.FuunYashiki, { g, land: true, onTitle: () => {}, on月送り: () => {}, on知らせを閉じる: () => {},
        on風雲を改める: (改) => setG((p) => { const n = structuredClone(p); 改(n.風雲, n); return n; }) }));
    }
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(包む)); }); await flush(); await flush();
    const 文 = () => document.body.textContent;
    const 釦 = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));
    確('屋敷を開けば知行の村を持ち、欄が出る（愛知郡二か村・二百石）', !!今.風雲.知行の村 && /知行の村（愛知郡2か村・200石）/.test(文()));
    確('年貢の割の釦に、月の年貢と民の心の的を出す', !!釦(/^四公六民年貢 月3.3貫・民の心は70へ$/) && !!釦(/^六公四民年貢 月5.0貫・民の心は35へ$/));
    await act(async () => { 釦(/^五公五民/).click(); }); await flush();
    確('釦で年貢の割を替えられる', 今.風雲.知行の村.割 === '五公五民' && 釦(/^五公五民/).classList.contains('on'));
    確('民の心・隠し田・普請を出す', /民の心 60/.test(文()) && /隠し田 あと24石/.test(文()) && /用水の普請 0度（次は金2貫で4石）/.test(文()));
    確('月の行いの欄に検地と普請が出る', [...document.querySelectorAll('button, label')].some((x) => /^検地/.test(x.textContent)) && /用水の普請。金2貫で知行を4石増やす/.test(文()));
    await act(async () => { root.unmount(); }); await flush();
  }

  console.log('\n── 八　功名と感状');
  {
    const 盤 = (改 = {}) => ({ corps: [{ id: 'g0', side: 'P', routed: false, destroyed: false, loss: { 直属: 0, 地域: 30 } }], result: 'P', ...改 });
    確('一番槍：味方でいちばん先に槍を合わせた隊が預かる隊なら', H.合戦の功名(盤({ 一番槍: { P: { 隊: 'g0' } } }), 'g0').join() === '一番槍'
      && H.合戦の功名(盤({ 一番槍: { P: { 隊: 'g1' } } }), 'g0').length === 0);
    確('軍議で組下の隊を率いたなら、組下の隊とそこから出した組の一番槍', H.合戦の功名(盤({ 一番槍: { P: { 隊: 'g0#組下#組1' } }, 軍議: { 隊id: 'g0#組下' }, 組下: { 組ら: [{ k: 0 }, { k: 1 }] } }), 'g0').join() === '一番槍');
    確('一番乗り：城攻めでいちばん先に門を破った', H.合戦の功名(盤({ 門を破った: [{ 門: '大手', 隊: 'g0' }, { 門: '搦手', 隊: 'g2' }] }), 'g0', { 城攻め: '攻め' }).join() === '一番乗り'
      && H.合戦の功名(盤({ 門を破った: [{ 門: '大手', 隊: 'g2' }, { 門: '搦手', 隊: 'g0' }] }), 'g0', { 城攻め: '攻め' }).length === 0);
    確('殿：負け戦で崩れず槍を合わせて退いた', H.合戦の功名(盤({ result: 'E' }), 'g0').join() === '殿'
      && H.合戦の功名(盤({ result: 'E', corps: [{ id: 'g0', side: 'P', routed: true, loss: { 地域: 30 } }] }), 'g0').length === 0
      && H.合戦の功名(盤({ result: 'E', corps: [{ id: 'g0', side: 'P', loss: { 地域: 0 } }] }), 'g0').length === 0);
    const s = 物頭にする(200), f = s.風雲; const 勲 = f.勲功, 覚 = f.覚え;
    const 足し = H.感状を賜る(s, ['一番槍', '殿'], '桶狭間', H.記す);
    const 主 = s.generals.find((x) => x.faction === s.player && x.lord);
    確('感状一通で勲功三・覚え三。主君から賜ったと記す', 足し === 6 && f.勲功 === 勲 + 6 && f.覚え === Math.min(100, 覚 + 6) && f.感状.length === 2
      && f.記.some((x) => x.文 === `桶狭間の戦の一番槍の功名により、${主.name}から感状を賜った。勲功3・覚え3。`), f.記.at(-2).文);
    /* 盤：一番槍を控える */
    H.setBattleMap(null); H.setFieldSeed('fuun', 'k1'); H.layoutField(7000, 6);
    const W = H.FIELD.w, Hh = H.FIELD.h;
    const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 62 });
    const P = [H.makeCorps('P', 将(0), 0, 900, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')], E = [H.makeCorps('E', 将(10), 0, 900, 75, 75, W * 0.5, Hh * 0.3, Math.PI / 2, '#B0483C')];
    for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
    const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 1100; P[0].auto = true;
    for (let k = 0; k < 2400 && !(b.一番槍 && b.一番槍.P); k++) H.stepBattle(b, 0.25);
    const 出どころ = (id) => String(id).split('#')[0];   // 要所を守りに出た分遣隊が先に当たれば、その隊の名で控える
    確('盤はその側でいちばん先に槍を合わせた隊を控える', b.一番槍 && b.一番槍.P && 出どころ(b.一番槍.P.隊) === 'g0' && b.一番槍.E && 出どころ(b.一番槍.E.隊) === 'g10', JSON.stringify(b.一番槍));
    /* 合戦の記：物頭が預かる隊で一番槍 */
    const s2 = 物頭にする(200), f2 = s2.風雲; f2.上司 = 'g0';
    b.result = 'P'; b.phase = 'over';
    H.戦の勲功を記す(s2, b, '那古野', { 隊id: 'g0' });
    確('合戦のあとの記に感状を添える', f2.感状.length === 1 && f2.感状[0].功名 === '一番槍' && f2.記.some((x) => /一番槍の功名により/.test(x.文)), f2.記.map((x) => x.文).slice(-2).join('／'));
    確('家老から上が自ら総大将として率いる戦は数えない', (() => { const s3 = 物頭にする(200); s3.風雲.上司 = 'g0'; H.戦の勲功を記す(s3, b, '那古野', { 隊id: 'g0', 自ら: true }); return !(s3.風雲.感状 || []).length; })());
    /* 屋敷に通数を出す */
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
    const root = createRoot(document.getElementById('r'));
    s.風雲.序を見た = true;
    await act(async () => { root.render(React.createElement(H.FuunYashiki, { g: s, land: true, onTitle: () => {}, on月送り: () => {}, on知らせを閉じる: () => {}, on風雲を改める: () => {} })); }); await flush();
    確('屋敷の身の欄に感状の通数を出す（一番槍1・殿1）', /感状 2 通（一番槍1・殿1）/.test(document.body.textContent));
    await act(async () => { root.unmount(); }); await flush();
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) console.log('\n咎めの書き出し:', 拾う.slice(0, 3));
  console.log(咎.length ? `\n★ ${咎.length}件の咎：${咎.join('／')}` : '\n確かめ：みな通った');
  console.log(`エラー: ${拾う.length ? 拾う.length + '件' : 'なし'}`);
  process.exit(咎.length || 拾う.length ? 1 : 0);
})().catch((e) => { console.log('★ 試しが途中で止まった', e && e.stack); process.exit(1); });
