/* ============================================================
   風雲モード：主人公の名（core/roster.js 通称を起こす・hitori/fuun.js 名字と名乗り・hitori/FuunYashiki.jsx・ui/App.jsx）

   遊ぶ人の申し出：「プレイヤーの最初の名前は与平ですが、ランダムでその都度変えてください」、
   「風雲のほうで50人長になったら名字を決められるようにしたいです。名字は自分で打ち込んで決めたいです。決めた名字＋それまでの
   名前です。その後、物頭になったら、上司である武将の一字をもらって名前も決めたいですね。例えば、喜平→50人長で木下喜平→
   信長上司で物頭で木下長秀、みたいな感じです。名字は自分で決められ、名前は上司の名前の一字＋もう一字を自分で決められるように
   したいです」。
     一、初めの名（足軽の通称）は、そのつど賽で起こす。材料は組頭の名と同じ
     二、五十人長に取り立てられれば、名字を待つ。名字を自分で入れると、名は 名字＋それまでの名
     三、物頭に取り立てられれば、名乗りを待つ。上司の名乗りの一字を賜り、もう一字を自分で入れる。名は 名字＋賜った一字＋一字
     四、屋敷の窓：名字（五十人長）
     五、屋敷の窓：名乗り（物頭）
     六、家老になって武将の帳に入れば、帳の名も名乗りになる
   値はみな仮。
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
/* 物頭の能力の要件（hitori/fuun.js 取り立ての要件：合戦での統率・武勇・知略か政務が八十）をそろえて取り立て、能力と手勢は元に戻す
   （この試しで見たいのは物頭からの事なので） */
const 要件をそろえて取り立てる = (s) => {
  const f = s.風雲, 元 = { 統率: f.統率, 武勇: f.武勇, 知略: f.知略, 政務: f.政務, 手勢: f.手勢 };
  Object.assign(f, { 統率: 90, 武勇: 90, 知略: 90, 手勢: null });
  H.取り立てを見る(s);
  Object.assign(f, 元);
  return s;
};
let 種 = 0x2B17;
Math.random = () => { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 物頭の手前 = (名 = '与平') => { const s = initState('oda'); H.風雲を始める(s, 名); s.風雲.身分 = '三百人長'; s.風雲.勲功 = 270; return s; };

(async () => {
  console.log('── 一　初めの名（足軽の通称）は、そのつど賽で起こす');
  {
    const 名ら = Array.from({ length: 30 }, () => H.通称を起こす());
    const 違い = new Set(名ら);
    確('三十度起こせば、十より多い違った名が出る', 違い.size > 10, [...違い].slice(0, 8).join('・'));
    確('名は組頭の名と同じ材料（冠・頭・尾）でできる', 名ら.every((n) => /^(権|左|右|小|大|上)?[与藤弥喜孫彦源太半新又小甚伝勘作市角宗](三郎|七郎|九郎|十郎|兵衛|太夫|助|作|市|蔵|介|八|右衛門|左衛門|次郎|五郎|六郎|四郎)$/.test(n)));
    const s = initState('oda'); H.風雲を始める(s, '弥七郎');
    確('風雲を始めるに渡した名で始まる', s.風雲.名 === '弥七郎' && /弥七郎という十三の少年/.test((s.風雲.記 || [])[0].文) && /五人長の.+が率いる組の足軽となる/.test((s.風雲.記 || [])[0].文));
  }

  /* 十人長から五十人長へ取り立てる（五十人長に能力の要件は無い） */
  const 五十人長にする = (名 = '喜平') => { const s = initState('oda'); H.風雲を始める(s, 名); const f = s.風雲; f.身分 = '十人長';
    H.手勢の名簿を整える(f, s.year, s.month); f.勲功 = 90; H.取り立てを見る(s); return s; };
  /* 名字を定めた三百人長（物頭の手前） */
  const 名字のある物頭の手前 = (名 = '喜平', 姓 = '木下') => { const s = 五十人長にする(名); H.名字を定める(s, 姓); s.風雲.身分 = '三百人長'; s.風雲.勲功 = 270; return s; };
  const 上司 = (s) => s.generals.find((x) => x.id === s.風雲.上司);

  console.log('\n── 二　五十人長に取り立てられれば、名字を待つ（名は 名字＋それまでの名）');
  {
    const s = 五十人長にする(), f = s.風雲;
    確('五十人長に取り立てられた', f.身分 === '五十人長');
    確('名字を待つ（段・旧名・取り立ての印）', f.名乗りを待つ && f.名乗りを待つ.段 === '名字' && f.名乗りを待つ.旧名 === '喜平' && f.名乗りを待つ.取り立て === true, JSON.stringify(f.名乗りを待つ));
    確('屋敷の窓が読む待ちも同じ', (H.名乗りの待ちを見る(s) || {}).段 === '名字');
    確('定めるまでは通称のまま', f.名 === '喜平' && !f.姓);
    const 継 = (f.手勢.名簿 || []).find((m) => m.継ぎ);
    確('取り立てで引き継いだ手勢の隊は、主人公の名を冠している', 継 && 継.頭 === '喜平' && 継.名.startsWith('喜平の'), 継 && 継.名);
    確('名字が無ければ定められない', !H.名字を定める(s, '  ').ok && f.名 === '喜平');
    確(`${H.名乗りの限り}字を超えれば定められない`, !H.名字を定める(s, '長宗我部氏').ok && f.名 === '喜平');
    const r = H.名字を定める(s, ' 木下 ');
    確('名字を定める（前後の空きは除く）：名は 名字＋それまでの名', r.ok && f.名 === '木下喜平' && f.姓 === '木下' && f.通称 === '喜平' && !f.名乗り && !f.名乗りを待つ, f.名);
    確('記に残す', (f.記 || []).some((x) => x.文 === '喜平は名字を木下と定め、木下喜平と名乗った。'));
    確('引き継いだ手勢の隊の名も改まる', 継.頭 === '木下喜平' && 継.名.startsWith('木下喜平の') && !/^喜平の/.test(継.名), 継.名);
    確('合戦の盤へ渡す名も改まる', H.風雲の一人(s).名 === '木下喜平');
    確('一度定めれば、もう定め直せない', !H.名字を定める(s, '羽柴').ok && f.名 === '木下喜平');
    H.風雲の月の初め(s);
    確('月を越しても、もう名字を待たない', !f.名乗りを待つ && f.名 === '木下喜平');
    const 長い = 五十人長にする('権兵衛');
    確(`名字は${H.名乗りの限り}字まで入る`, H.名字を定める(長い, '長宗我部').ok && 長い.風雲.名 === '長宗我部権兵衛');
  }
  {
    /* 古い記録：名字の無いまま百人長でいる。月の初めに名字を待つ。十人長までは待たない */
    const s = initState('oda'); H.風雲を始める(s, '孫六'); const f = s.風雲; f.身分 = '百人長'; f.勲功 = 150;
    確('名字の無いまま百人長でいる記録は、まだ待っていない', !f.名乗りを待つ);
    H.風雲の月の初め(s);
    確('月の初めに名字を待つ（取り立ての印は付かない）', f.名乗りを待つ && f.名乗りを待つ.段 === '名字' && f.名乗りを待つ.旧名 === '孫六' && !f.名乗りを待つ.取り立て, JSON.stringify(f.名乗りを待つ));
    const t = initState('oda'); H.風雲を始める(t, '孫六'); t.風雲.身分 = '十人長'; H.風雲の月の初め(t);
    確('十人長までは名字を待たない', !t.風雲.名乗りを待つ);
    確('名字を待っていなければ、名字は定められない（十人長）', !H.名字を定める(t, '木下').ok && t.風雲.名 === '孫六' && !t.風雲.姓);
  }

  console.log('\n── 三　物頭に取り立てられれば、上司の名の一字を賜って名乗りを定める');
  {
    確('賜れる字は、上司の名乗りの字（信長なら信・長）', H.賜れる字('織田信長').join('') === '信長' && H.賜れる字('木下藤吉郎').join('') === '藤吉郎'
      && H.賜れる字('渡辺糺').join('') === '糺', H.賜れる字('織田信長').join('・'));
    const s = 名字のある物頭の手前(), f = s.風雲;
    要件をそろえて取り立てる(s);
    const 上 = 上司(s), 待 = f.名乗りを待つ, 字ら = H.賜れる字(上.name);
    確('物頭に取り立てられた', f.身分 === '物頭');
    確('上司は住む城の城主か当主', !!上 && 上.faction === s.player, 上 && 上.name);
    確('名乗りを待つ（段・旧名・上司・賜れる字）', 待 && 待.段 === '名' && 待.旧名 === '木下喜平' && 待.上司 === 上.name && 待.字ら.join('') === 字ら.join('') && 字ら.length >= 1, JSON.stringify(待));
    確('定めるまでは 名字＋通称 のまま', f.名 === '木下喜平');
    確('賜る一字が上司の名の字でなければ定められない', !H.賜った名乗りを定める(s, '龍', '秀').ok && f.名 === '木下喜平');
    確('自分で決める字が無ければ定められない', !H.賜った名乗りを定める(s, 字ら[0], '').ok && f.名 === '木下喜平');
    確('自分で決める字が二字なら定められない', !H.賜った名乗りを定める(s, 字ら[0], '秀吉').ok && f.名 === '木下喜平');
    const 賜 = 字ら[字ら.length - 1];
    const r = H.賜った名乗りを定める(s, 賜, ' 秀 ');
    確('名乗りを定める：名は 名字＋賜った一字＋自分の一字', r.ok && f.名 === `木下${賜}秀` && f.姓 === '木下' && f.名乗り === `${賜}秀` && f.通称 === '喜平' && !f.名乗りを待つ, f.名);
    確('記に残す（賜った一字と上司）', (f.記 || []).some((x) => x.文 === `${上.name}より「${賜}」の一字を賜り、木下喜平は名乗りを木下${賜}秀と定めた。`));
    確('一度定めれば、もう名乗りを待たない（物頭の支度をし直しても・月を越しても）', (H.名乗りの支度(s), H.風雲の月の初め(s), !s.風雲.名乗りを待つ));
  }
  {
    /* 名字の無いまま物頭になった記録（古い記録・段を飛ばす試し）：名乗りの窓で名字も入れる */
    const s = 物頭の手前(); 要件をそろえて取り立てる(s); const f = s.風雲, 字ら = H.賜れる字(上司(s).name);
    確('名字が無くても名乗りを待つ', f.名乗りを待つ && f.名乗りを待つ.段 === '名' && f.名乗りを待つ.旧名 === '与平');
    確('名乗りを待つあいだは、名字だけを定める口は使えない（名乗りの待ちは消えない）', !H.名字を定める(s, '羽柴').ok && f.名 === '与平' && !f.姓 && f.名乗りを待つ && f.名乗りを待つ.段 === '名');
    確('名字を入れなければ定められない', !H.賜った名乗りを定める(s, 字ら[0], '秀').ok && f.名 === '与平');
    確('名字も入れて定める', H.賜った名乗りを定める(s, 字ら[0], '秀', '羽柴').ok && f.名 === `羽柴${字ら[0]}秀` && f.通称 === '与平' && f.姓 === '羽柴', f.名);
  }
  {
    /* 古い記録の待ち（段が無く、偏諱と候補を持つ）は、いまの上司で読み替える */
    const s = 物頭の手前(); 要件をそろえて取り立てる(s); const f = s.風雲;
    f.名乗りを待つ = { 旧名: '与平', 偏諱: '秀', 当主: '織田信秀', 候補: [{ 姓: '木下', 名: '秀吉' }] };
    const 待 = H.名乗りの待ちを見る(s);
    確('古い待ちは、段「名」・いまの上司の字に読み替える', 待 && 待.段 === '名' && 待.旧名 === '与平' && 待.上司 === 上司(s).name && 待.字ら.join('') === H.賜れる字(上司(s).name).join(''), JSON.stringify(待));
    確('読み替えた待ちでも定められる', H.賜った名乗りを定める(s, 待.字ら[0], '吉', '木下').ok && f.名 === `木下${待.字ら[0]}吉`);
  }
  {
    /* 姓と名をそのまま定める口（試しの支度と、上司も当主もいないとき）は、これまでどおり */
    const s = 物頭の手前(); 要件をそろえて取り立てる(s); const f = s.風雲;
    確('姓が無ければ定められない', !H.名乗りを定める(s, '', '藤吉郎').ok && f.名 === '与平');
    確(`それぞれ${H.名乗りの限り}字を超えれば定められない`, !H.名乗りを定める(s, '木下木下木', '藤吉郎').ok && f.名 === '与平');
    const r = H.名乗りを定める(s, ' 木下 ', '藤吉郎');
    確('姓と名を定める（前後の空きは除く）', r.ok && f.名 === '木下藤吉郎' && f.姓 === '木下' && f.名乗り === '藤吉郎' && f.通称 === '与平' && !f.名乗りを待つ);
    確('記に残す', (f.記 || []).some((x) => x.文 === '与平は名乗りを木下藤吉郎と定めた。'));
  }

  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
  const 窓の釦 = () => [...document.querySelectorAll('.modal button')];
  const 窓で押す = async (字) => { const b = 窓の釦().find((x) => x.textContent.trim() === 字), 押せる = !!b && !b.disabled;   // 押したあとは欄が空いて釦が変わるので、先に見ておく
    if (押せる) await act(async () => { b.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); return 押せる; };
  const 入れる = async (el, v) => { const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set; await act(async () => { set.call(el, v); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); }); };
  const 屋敷を描く = async (s, 受け) => { const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(H.FuunYashiki, { g: s, land: true, onTitle: () => {}, on月送り: () => {}, on知らせを閉じる: () => {},
      on風雲を改める: (fn) => { 受け.改 = fn; } })); }); await flush(); return root; };

  console.log('\n── 四　屋敷の窓：名字（五十人長）');
  {
    const s = 五十人長にする(); s.風雲.知らせ = [];
    const 受け = { 改: null };
    const root = await 屋敷を描く(s, 受け);
    const 文 = () => (document.querySelector('.modal') || { textContent: '' }).textContent;
    確('五十人長に取り立てられると、名字の窓が出る', /名字/.test(文()) && /五十人長に取り立てられた/.test(文()) && /いまは喜平/.test(文()), 文().slice(0, 60));
    const 欄 = [...document.querySelectorAll('.modal input')];
    確('名字を入れる欄が一つ', 欄.length === 1);
    確('入れるまでは名乗る釦を押せない', 窓の釦().length === 1 && 窓の釦()[0].disabled);
    await 入れる(欄[0], '木下'); await flush();
    確('入れた名字で名乗る釦（名字＋それまでの名）', await 窓で押す('木下喜平と名乗る') && typeof 受け.改 === 'function', 窓の釦().map((b) => b.textContent).join('／'));
    const n = structuredClone(s); 受け.改(n.風雲, n);
    確('名乗る釦で、盤の名が定まる', n.風雲.名 === '木下喜平' && n.風雲.姓 === '木下' && !n.風雲.名乗りを待つ);
    await act(async () => { root.unmount(); }); await flush();
    const root2 = await 屋敷を描く(n, 受け);
    確('定めたあとは、名字の窓は出ない', !/名字を名乗ることを許された/.test(document.body.textContent) && /木下喜平/.test(document.body.textContent));
    await act(async () => { root2.unmount(); }); await flush();
  }

  {
    /* 古い記録（名字の無いまま百人長）：月の初めに待つ名字の窓は、取り立ての見出しにしない */
    const s = initState('oda'); H.風雲を始める(s, '孫六'); s.風雲.身分 = '百人長'; s.風雲.勲功 = 150; H.風雲の月の初め(s); s.風雲.知らせ = []; s.風雲.序を見た = true;
    const 受け = { 改: null };
    const root = await 屋敷を描く(s, 受け);
    const 文 = () => (document.querySelector('.modal') || { textContent: '' }).textContent;
    確('古い記録の名字の窓は「名字を名乗る」（取り立ての見出しではない）', /名字を名乗る/.test(文()) && !/取り立てられた/.test(文()) && /いまは孫六/.test(文()), 文().slice(0, 60));
    const 欄 = [...document.querySelectorAll('.modal input')];
    await 入れる(欄[0], '長宗我部氏'); await flush();
    確(`名字が${H.名乗りの限り}字を超えれば、訳を見せて名乗れない`, 窓の釦().length === 1 && 窓の釦()[0].disabled && 文().includes(`名字は${H.名乗りの限り}字までです`), 文().slice(-40));
    await 入れる(欄[0], '長宗我部'); await flush();
    確(`${H.名乗りの限り}字の名字で名乗る釦`, await 窓で押す('長宗我部孫六と名乗る'), 窓の釦().map((b) => b.textContent).join('／'));
    const n = structuredClone(s); 受け.改(n.風雲, n);
    確('名乗る釦で、盤の名が定まる（百人長）', n.風雲.名 === '長宗我部孫六' && n.風雲.姓 === '長宗我部' && !n.風雲.名乗りを待つ);
    await act(async () => { root.unmount(); }); await flush();
  }

  console.log('\n── 五　屋敷の窓：名乗り（物頭）');
  {
    const s = 名字のある物頭の手前(); 要件をそろえて取り立てる(s); s.風雲.知らせ = [];
    const 上 = 上司(s), 字ら = H.賜れる字(上.name), 賜 = 字ら[字ら.length - 1];
    const 受け = { 改: null };
    const root = await 屋敷を描く(s, 受け);
    const 文 = () => (document.querySelector('.modal') || { textContent: '' }).textContent;
    確('物頭に取り立てられると、名乗りの窓が出る', /名乗り/.test(文()) && /物頭に取り立てられた/.test(文()) && 文().includes(`上司の${上.name}より名の一字を賜り`), 文().slice(0, 80));
    確('賜る一字の釦は、上司の名乗りの字', 字ら.every((字) => 窓の釦().some((b) => b.textContent === 字)), 窓の釦().map((b) => b.textContent).join('／'));
    確('自動で決める釦は無い', !窓の釦().some((b) => /自動/.test(b.textContent)));
    const 欄 = [...document.querySelectorAll('.modal input')];
    確('名字はもう定めてあるので、入れる欄はもう一字だけ', 欄.length === 1);
    確('賜る一字を選び、もう一字を入れるまでは名乗れない', 窓の釦().find((b) => /名乗/.test(b.textContent)).disabled);
    await 窓で押す(賜); await flush();
    await 入れる(欄[0], '秀吉'); await flush();
    確('もう一字が二字なら名乗れない', 窓の釦().find((b) => /名乗/.test(b.textContent)).disabled && /一字/.test(文()));
    await 入れる(欄[0], '秀'); await flush();
    確('名字＋賜った一字＋自分の一字で名乗る釦', await 窓で押す(`木下${賜}秀と名乗る`) && typeof 受け.改 === 'function', 窓の釦().map((b) => b.textContent).join('／'));
    const n = structuredClone(s); 受け.改(n.風雲, n);
    確('名乗る釦で、盤の名乗りが定まる', n.風雲.名 === `木下${賜}秀` && n.風雲.名乗り === `${賜}秀` && !n.風雲.名乗りを待つ, n.風雲.名);
    await act(async () => { root.unmount(); }); await flush();
  }
  {
    /* 名字の無いまま物頭になった記録：名字を入れる欄も出る */
    const s = 物頭の手前(); 要件をそろえて取り立てる(s); s.風雲.知らせ = [];
    const 字ら = H.賜れる字(上司(s).name);
    const 受け = { 改: null };
    const root = await 屋敷を描く(s, 受け);
    const 欄 = [...document.querySelectorAll('.modal input')];
    確('名字が無ければ、名字ともう一字の欄が出る', 欄.length === 2);
    await 入れる(欄[0], '羽柴'); await 窓で押す(字ら[0]); await 入れる([...document.querySelectorAll('.modal input')][1], '吉'); await flush();
    確('名字も入れて名乗る釦', await 窓で押す(`羽柴${字ら[0]}吉と名乗る`), 窓の釦().map((b) => b.textContent).join('／'));
    const n = structuredClone(s); 受け.改(n.風雲, n);
    確('名字と名乗りが定まる', n.風雲.名 === `羽柴${字ら[0]}吉` && n.風雲.姓 === '羽柴' && n.風雲.通称 === '与平', n.風雲.名);
    await act(async () => { root.unmount(); }); await flush();
  }

  console.log('\n── 六　家老になって武将の帳に入れば、帳の名も名乗りになる');
  {
    const s = 物頭の手前(); 要件をそろえて取り立てる(s); H.名乗りを定める(s, '木下', '藤吉郎');
    const f = s.風雲, 境 = H.身分の境(s, H.主人公の仮の武将(s));
    f.知行 = 境.侍大将; H.禄高の身分を見る(s); f.知行 = 境.家老; H.禄高の身分を見る(s);
    const g = H.主人公の武将(s);
    確('武将の帳の名も名乗り', g && g.name === '木下藤吉郎');
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) console.log('\n咎めの書き出し:', 拾う.slice(0, 3));
  console.log(咎.length ? `\n★ ${咎.length}件の咎：${咎.join('／')}` : '\n確かめ：みな通った');
  console.log(`エラー: ${拾う.length ? 拾う.length + '件' : 'なし'}`);
  process.exit(咎.length || 拾う.length ? 1 : 0);
})().catch((e) => { console.log('★ 試しが途中で止まった', e && e.stack); process.exit(1); });
