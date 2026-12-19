/* ============================================================
   風雲：武将の帳に載らない家中の者の名字と名乗り
   （hitori/tezei_meibo.js 名字・hitori/kakuu.js 架空の上役・hitori/kumishita.js 組頭・hitori/soshiki.js 組織の木）の試験

   遊ぶ人の申し出：「50人長になると名字を取得するので、家中の組織の中で50人長以上の者が出てくるときは、全て名字ありに
   してください。また、物頭以上で架空の者が出てくるときは名字も名前もありにしましょう」。
     一、架空の上役：物頭は名字と名乗り（二字）、三百人長・百人長・五十人長は名字と名、十人長・五人長・同じ組の足軽は名だけ。
         名字を足す前の記録でも、物頭の名字・三百人長から下の名・同じ組の足軽の名は変わらない。主人公が名を改めても変わらない
     二、見本の組み合わせは、武将の帳の者（これから世に出る者・改名の後の名も）と同じ名にならない。物頭の名乗りは、
         武将の帳の誰の名乗りとも重ならない
     三、家中の組織（組織の木）：武将の帳に載らない五十人長から上の者は、みな名字がある。手勢の五十人隊も長の名字つきで出る
     四、手勢の名簿：五十人隊の長（五十人長）は名字と名。五人隊・十人隊の長は名だけ。名字を足しても素質・練れ・武勇・扶持・名は
         変わらない。候補どうし・名簿の長・主人公と同じ名字は並ばない
     五、古い記録：名字の無いまま雇われていた五十人隊の長（名簿と、その月の候補）に名字が付く。引き継いだ隊（もとの手勢）・
         新参・欠員は変わらない
     六、組頭（物頭・侍大将の組下）：名字と名。名・統率・武勇・忠誠は名字を足す前と同じ。古い記録の組頭にも名字が付く。
         合戦の組の名も名字つき
     七、屋敷の画面：古い記録を開けば名簿・組頭に名字が付き、家中の組織に名字つきで出る
   を確かめる。値はみな仮。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  if (p === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
  return () => ({ addColorStop: () => {} });
} });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctxStub;
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get() { return 960; } });
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
dom.window.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 960, height: 600, right: 960, bottom: 600 }; };
const errs = []; console.error = (...a) => errs.push(String(a[0]).slice(0, 200));
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const { createRoot, act, React, initState } = H;
const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 0x5A17;
Math.random = () => { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 始める = (家 = 'oda', 名 = '喜平') => { const s = initState(家); H.風雲を始める(s, 名); return s; };
const 姓ら = H.姓の見本, 上役の名 = H.上役の名の見本, 百姓の名 = H.名の見本, 字ら = H.名乗りの字の見本;
/* 名を 名字＋残り に分ける（名字の見本のうち、頭に合ういちばん長いもの）。名字が無ければ null */
const 名字を見る = (n) => [...姓ら].sort((a, z) => z.length - a.length).find((氏) => String(n).startsWith(氏) && String(n).length > 氏.length) || null;
const 残り = (n) => { const 氏 = 名字を見る(n); return 氏 ? n.slice(氏.length) : n; };
const 名乗りか = (t) => { const c = Array.from(t); return c.length === 2 && c[0] !== c[1] && c.every((x) => 字ら.includes(x)); };
const 節みな = (n) => [n, ...n.子.flatMap(節みな)];
const 節を探す = (n, 合う) => 節みな(n).find(合う) || null;

(async () => {
  console.log('── 一　架空の上役：物頭は名字と名乗り、三百人長・百人長・五十人長は名字と名、それより下は名だけ');
  {
    const s = 始める(), 役 = H.架空の上役(s);
    確('物頭は名字（見本）と名乗り（名乗りの字の見本から違う二字）', !!名字を見る(役.物頭) && 名乗りか(残り(役.物頭)), 役.物頭);
    const 中 = ['三百人長', '百人長', '五十人長'];
    確('三百人長・百人長・五十人長は名字（見本）と名（上役の名の見本）', 中.every((身) => !!名字を見る(役[身]) && 上役の名.includes(残り(役[身]))), 中.map((身) => `${身} ${役[身]}`).join('・'));
    確('十人長・五人長・同じ組の足軽は名だけ（百姓の名の見本）', [役.十人長, 役.五人長, ...役.同輩].every((n) => 百姓の名.includes(n)), [役.十人長, 役.五人長, ...役.同輩].join('・'));
    確('名字を持つ上役の身分は 物頭・三百人長・百人長・五十人長', H.名字の上役の身分.join('・') === '物頭・三百人長・百人長・五十人長');
    const 四 = H.名字の上役の身分.map((身) => 名字を見る(役[身]));
    確('四人の名字は互いに違う', new Set(四).size === 4, 四.join('・'));
    確('何度呼んでも同じ名', JSON.stringify(H.架空の上役(s)) === JSON.stringify(役));
    /* 名字を足す前の束（claude/hitori 24b9674 まで）で出ていた名。織田・武田・今川、主人公は喜平、天文十五年四月の始まり */
    const 前 = {
      oda: { 物頭の名字: '岡部', 三百人長: '半兵衛', 百人長: '七郎次', 五十人長: '弥五郎', 十人長: '徳次', 五人長: '長吉', 同輩: ['平作', '伝八', '卯助', '辰五郎'] },
      takeda: { 物頭の名字: '大島', 三百人長: '助之進', 百人長: '惣兵衛', 五十人長: '伝右衛門', 十人長: '長吉', 五人長: '与作', 同輩: ['新六', '八郎', '仁助', '亀蔵'] },
      imagawa: { 物頭の名字: '石黒', 三百人長: '与三郎', 百人長: '源左衛門', 五十人長: '権兵衛', 十人長: '巳之助', 五人長: '長吉', 同輩: ['吉蔵', '清六', '次郎作', '仁助'] },
    };
    for (const 家 of Object.keys(前)) {
      const t = 始める(家), 今 = H.架空の上役(t), 元 = 前[家];
      確(`${家}：名字を足す前の記録と比べて、物頭の名字・三百人長から下の名・同じ組の足軽の名は変わらない`,
        t.year === 1546 && t.month === 4 && 名字を見る(今.物頭) === 元.物頭の名字 && 中.every((身) => 残り(今[身]) === 元[身])
        && 今.十人長 === 元.十人長 && 今.五人長 === 元.五人長 && 今.同輩.join() === 元.同輩.join(), JSON.stringify(今));
    }
    /* 主人公が名字を名乗り、物頭の名乗りを定めても、上役の名は変わらない */
    const u = 始める(), 始 = JSON.stringify(H.架空の上役(u));
    u.風雲.身分 = '五十人長'; H.名字の支度(u); H.名字を定める(u, '木下');
    確('主人公が名字を名乗っても（喜平 → 木下喜平）、上役の名は変わらない', u.風雲.名 === '木下喜平' && JSON.stringify(H.架空の上役(u)) === 始);
    u.風雲.名 = '木下長秀';
    確('主人公が名乗りを改めても（木下長秀）、上役の名は変わらない', JSON.stringify(H.架空の上役(u)) === 始);
    u.風雲.姓 = 名字を見る(JSON.parse(始).百人長);
    確('主人公の名字が上役の名字と同じでも、上役の名は変わらない（記録に置かない名なので、途中で名を変えない）', JSON.stringify(H.架空の上役(u)) === 始);
  }

  console.log('\n── 二　見本の組み合わせは、武将の帳の者と同じ名にならない');
  {
    const 帳 = H.武将の帳の名ら();
    確('武将の帳の名（始めの盤・これから世に出る者・改名の後の名）を控えている', 帳.名.has('織田信長') && 帳.名.has('丹羽長秀') && 帳.名.has('羽柴秀吉') && 帳.名.size > 1500
      && 帳.名乗り.has('信長') && 帳.名乗り.has('秀吉') && 帳.名乗り.has('貞勝'), `名 ${帳.名.size}・名乗り ${帳.名乗り.size}`);
    /* 名字＋名（上役の名・百姓の名）：三百人長から五十人長の上役、手勢の五十人隊の長、組頭 */
    const 重なり = [];
    for (const 氏 of 姓ら) for (const 名 of [...上役の名, ...百姓の名]) if (帳.名.has(氏 + 名)) 重なり.push(氏 + 名);
    確('名字＋名（上役の名の見本・百姓の名の見本）のどの組み合わせも、武将の帳の名と重ならない', 重なり.length === 0, `${姓ら.length}×${上役の名.length + 百姓の名.length} 通り${重なり.length ? '・重なり ' + 重なり.join('・') : ''}`);
    /* 物頭の名乗り：家と始まりの年月を変えて量る */
    const 家ら = Object.keys(H.FACTIONS);
    let 数 = 0; const 悪い = [], 出た名乗り = new Set(), 出た名字 = new Set();
    for (const 家 of 家ら) {
      let s; try { s = 始める(家); } catch (e) { continue; }
      if (!s || !s.風雲) continue;
      for (let 年 = 1546; 年 <= 1560; 年 += 2) for (const 月 of [1, 4, 9]) {
        s.風雲.始め = { 年, 月 };
        const 役 = H.架空の上役(s), 氏 = 名字を見る(役.物頭), 乗 = 残り(役.物頭);
        数++; 出た名乗り.add(乗); 出た名字.add(氏);
        const 四 = H.名字の上役の身分.map((身) => 名字を見る(役[身]));
        if (!氏 || !名乗りか(乗) || 帳.名乗り.has(乗) || 帳.名.has(役.物頭) || new Set(四).size !== 4
          || ['三百人長', '百人長', '五十人長'].some((身) => !上役の名.includes(残り(役[身])) || 帳.名.has(役[身]))
          || s.generals.some((g) => [役.物頭, 役.三百人長, 役.百人長, 役.五十人長].includes(g.name))) 悪い.push(`${家}${年}-${月}:${JSON.stringify(役)}`);
      }
    }
    確('どの家・どの始まりでも：物頭は名字＋名乗り、名乗りは武将の帳の誰の名乗りとも重ならず、四人の名字は互いに違い、名は武将の帳の名と重ならない',
      数 > 500 && 悪い.length === 0, `${数} 通り・名乗り ${出た名乗り.size} 種・名字 ${出た名字.size} 種${悪い.length ? '・悪い ' + 悪い.slice(0, 2).join(' ') : ''}`);
  }

  console.log('\n── 三　家中の組織（組織の木）：武将の帳に載らない五十人長から上の者は、みな名字がある');
  {
    /* 今川家：上司の武将が侍大将なので、架空の物頭から五人長までが筋に出る */
    const s = 始める('imagawa'), 木 = H.組織の木(s), 筋 = H.自分の筋(木), 役 = H.架空の上役(s);
    const 架空 = 筋.filter((n) => !n.武将 && !n.自分);
    確('足軽の筋に、架空の物頭・三百人長・百人長・五十人長・十人長・五人長が出る', 架空.map((n) => n.身分).join('・') === '物頭・三百人長・百人長・五十人長・十人長・五人長', 筋.map((n) => `${n.身分}${n.名}`).join(' → '));
    確('筋の物頭は名字と名乗り', (() => { const n = 架空.find((x) => x.身分 === '物頭'); return n.名 === 役.物頭 && !!名字を見る(n.名) && 名乗りか(残り(n.名)); })());
    確('筋の三百人長・百人長・五十人長は名字と名', ['三百人長', '百人長', '五十人長'].every((身) => { const n = 架空.find((x) => x.身分 === 身); return n.名 === 役[身] && !!名字を見る(n.名) && 上役の名.includes(残り(n.名)); }));
    確('筋の十人長・五人長と同じ組の足軽は名だけ', ['十人長', '五人長'].every((身) => 百姓の名.includes(架空.find((x) => x.身分 === 身).名))
      && 節みな(木).filter((n) => n.身分 === '足軽' && !n.自分).every((n) => 百姓の名.includes(n.名)));
    /* 木の全部：武将の帳に載らず、身分が五十人長から上の者（主人公を除く）は、みな名字がある */
    const 上の身分 = ['物頭', '三百人長', '百人長', '五十人長'];
    const 見る = (t) => 節みな(H.組織の木(t)).filter((n) => !n.武将 && !n.自分 && !n.手勢 && 上の身分.includes(n.身分));
    let 悪い = [], 数 = 0;
    for (const 家 of ['oda', 'imagawa', 'takeda', 'uesugi', 'mouri', 'hojo', 'shimazu']) for (const 身分 of ['足軽', '五人長', '十人長', '五十人長', '百人長', '三百人長']) {
      let t; try { t = 始める(家); } catch (e) { continue; }
      t.風雲.身分 = 身分; if (H.名簿の形を見る(身分)) H.手勢の名簿を整える(t.風雲, t.year, t.month);
      for (const n of 見る(t)) { 数++; if (!名字を見る(n.名)) 悪い.push(`${家}・${身分}：${n.身分}${n.名}`); }
    }
    確('七つの家・足軽から三百人長まで：木に出る武将の帳に載らない五十人長から上の者に、名字の無い者はいない', 数 > 20 && 悪い.length === 0, `${数} 人${悪い.length ? '・' + 悪い.slice(0, 3).join(' ') : ''}`);
    /* 手勢（百人長・三百人長）：雇った五十人隊は、長の名字つきの名で出る */
    const t = 始める(), f = t.風雲;
    f.身分 = '百人長'; f.金 = 9999; H.手勢の名簿を整える(f, t.year, t.month);
    for (const 候 of [...f.手勢.候補]) H.手勢を雇う(f, 候.id);
    const 自 = 節を探す(H.組織の木(t), (n) => n.自分), 雇った = f.手勢.名簿.filter((m) => m.頭);
    確('百人長の手勢：雇った五十人隊は「名字＋名の五十人」で木に出る', 雇った.length >= 1 && 雇った.every((m) => 自.子.some((k) => k.手勢 && k.身分 === '五十人隊' && k.名 === m.名 && k.名 === `${m.姓}${残り(m.頭)}の五十人`)),
      自.子.map((k) => `${k.身分} ${k.名}`).join('／'));
    const 身 = H.身の上を見る(t);
    確('身の上の自隊にも、長の名字つきの名で出る', 雇った.every((m) => 身.隊.列.some((x) => x.名 === m.名)), 身.隊.列.map((x) => x.名).join('／'));
  }

  console.log('\n── 四　手勢の名簿：五十人隊の長（五十人長）は名字と名');
  {
    /* 名字を足す前の束で出ていた候補（百人長・天文十九年三月・主人公は喜平） */
    const 前百 = [['候1550-3-0', '巳之助', 35, 0.71, 56, 100], ['候1550-3-1', '留吉', 65, 0.78, 44, 200], ['候1550-3-2', '善六', 49, 0.63, 46, 150]];
    const 百 = H.候補を作る('百人長', 1550, 3, '喜平', null, [], null);
    確('百人長の候補（五十人隊）：長は名字（見本）と名。隊の名は「名字＋名の五十人」', 百.length === 3 && 百.every((x) => 姓ら.includes(x.姓) && x.頭.startsWith(x.姓) && 百姓の名.includes(x.頭.slice(x.姓.length)) && x.名 === `${x.頭}の五十人`),
      百.map((x) => x.名).join('／'));
    確('名字を足す前と比べて、id・長の名・素質・練れ・武勇・扶持は変わらない', 百.every((x, i) => x.id === 前百[i][0] && H.長の通称(x) === 前百[i][1] && x.素質 === 前百[i][2] && x.練れ === 前百[i][3] && x.武勇 === 前百[i][4] && x.扶持 === 前百[i][5]),
      百.map((x) => `${H.長の通称(x)} ${x.素質}/${x.練れ}/${x.武勇}/${x.扶持}`).join('・'));
    const 前三 = [['清六', 40, 0.75, 50], ['伝八', 52, 0.87, 59], ['辰五郎', 43, 0.85, 45], ['久蔵', 39, 0.92, 39], ['茂作', 44, 0.85, 46], ['梅吉', 78, 0.79, 69], ['亀蔵', 47, 0.89, 54], ['徳次', 37, 0.91, 50]];
    const 三 = H.候補を作る('三百人長', 1550, 3, '喜平', null, [], null);
    確('三百人長の候補も同じ（八つ。長の名・素質・練れ・武勇は名字を足す前と同じ）', 三.length === 8 && 三.every((x, i) => 姓ら.includes(x.姓) && H.長の通称(x) === 前三[i][0] && x.素質 === 前三[i][1] && x.練れ === 前三[i][2] && x.武勇 === 前三[i][3]),
      三.map((x) => x.頭).join('・'));
    確('同じ月の候補どうしで、名字は重ならない', new Set(三.map((x) => x.姓)).size === 三.length && new Set(百.map((x) => x.姓)).size === 百.length);
    確('同じ月に作り直しても同じ候補（名字も）', JSON.stringify(H.候補を作る('三百人長', 1550, 3, '喜平', null, [], null)) === JSON.stringify(三));
    const 避 = 三.slice(0, 4).map((x) => x.姓), 三2 = H.候補を作る('三百人長', 1550, 3, '喜平', null, [], null, 避);
    確('避ける名字（名簿の長・主人公の名字）は候補に付かない。名・素質は変わらない', 三2.every((x) => !避.includes(x.姓)) && 三2.every((x, i) => H.長の通称(x) === 前三[i][0] && x.素質 === 前三[i][1]), 三2.map((x) => x.頭).join('・'));
    /* 五人隊・十人隊の長と、足軽は名だけ */
    const 前五十 = [['辰五郎', '辰五郎の十人'], ['権六', '権六の十人'], ['茂作', '茂作の十人'], ['留吉', '留吉の十人'], ['市蔵', '市蔵の十人'], ['弥助', '弥助の十人'], ['佐吉', '佐吉の十人']];
    const 五十 = H.候補を作る('五十人長', 1550, 3, '喜平', null, [], null);
    確('五十人長の候補（十人隊）：長（十人長）は名だけ。名字を足す前と同じ', 五十.every((x, i) => !x.姓 && x.頭 === 前五十[i][0] && x.名 === 前五十[i][1]), 五十.map((x) => x.名).join('／'));
    確('十人長の候補（五人隊）・五人長の候補（足軽）も名だけ', H.候補を作る('十人長', 1550, 3, '喜平').every((x) => !x.姓 && 百姓の名.includes(x.頭))
      && H.候補を作る('五人長', 1550, 3, '喜平').every((x) => !x.姓 && !x.頭 && 百姓の名.includes(x.名)));
    /* 雇う・呼び名・次の月 */
    const s = 始める(), f = s.風雲;
    f.身分 = '五十人長'; H.手勢の名簿を整える(f, s.year, s.month);
    H.名字の支度(s); H.名字を定める(s, '木下');
    f.身分 = '三百人長'; f.金 = 9999; f.開墾 = 12; H.手勢の名簿を整える(f, s.year, s.month);
    for (const 候 of [...f.手勢.候補]) H.手勢を雇う(f, 候.id);
    const 名簿 = f.手勢.名簿, 継ぎ = 名簿.find((m) => m.継ぎ), 雇った = 名簿.filter((m) => m.頭 && !m.継ぎ);
    確('雇えば、名簿の長も名字つき（姓の控えを持つ）', 雇った.length === 5 && 雇った.every((m) => 姓ら.includes(m.姓) && m.頭.startsWith(m.姓) && m.名 === `${m.頭}の五十人`), 雇った.map((m) => m.頭).join('・'));
    確('取り立てで引き継いだ隊（もとの手勢）は主人公の名のまま（名字を付けない）', !!継ぎ && 継ぎ.頭 === '木下喜平' && 継ぎ.名 === '木下喜平の五十人（もとの手勢）' && !継ぎ.姓 && !H.長の名字が要るか(継ぎ));
    const 呼 = H.名簿の呼び名ら(名簿);
    確('隊の呼び名は「五十人長 名字＋名の隊」', 雇った.every((m) => 呼.get(m.id) === `五十人長 ${m.頭}の隊`), [...呼.values()].join('／'));
    確('名簿の長の名（候補と重ねないための名）は、名字を除いた名', H.名簿の長の名ら(名簿).join() === [継ぎ.頭, ...雇った.map((m) => m.頭.slice(m.姓.length))].join() && H.名簿の長の姓ら(名簿).join() === 雇った.map((m) => m.姓).join());
    s.month += 1; H.手勢の名簿を整える(f, s.year, s.month);
    const 名簿の姓 = new Set(H.名簿の長の姓ら(f.手勢.名簿)), 名簿の名 = new Set(H.名簿の長の名ら(f.手勢.名簿));
    確('次の月の候補は、名簿の長とも主人公（木下）とも名字が重ならず、名も重ならない', f.手勢.候補.length >= 8 && f.手勢.候補.every((x) => !名簿の姓.has(x.姓) && x.姓 !== '木下' && !名簿の名.has(H.長の通称(x))),
      f.手勢.候補.map((x) => x.頭).join('・'));
    /* 主人公が名を改めても、雇った長の名は変わらない（引き継いだ隊だけ改まる） */
    const 前の長 = 雇った.map((m) => m.頭).join();
    H.名乗りを定める(s, '木下', '長秀');
    確('主人公が名を改めても、雇った長の名は変わらない（もとの手勢の隊だけ主人公の名に改まる）', f.手勢.名簿.filter((m) => m.頭 && !m.継ぎ).map((m) => m.頭).join() === 前の長
      && f.手勢.名簿.find((m) => m.継ぎ).頭 === f.名 && f.名 === '木下長秀', f.手勢.名簿.map((m) => m.名).join('／'));
  }

  console.log('\n── 五　古い記録：名字の無いまま雇われていた五十人隊の長に名字が付く');
  {
    for (const 身分 of ['百人長', '三百人長']) {
      const s = 始める(), f = s.風雲;
      f.身分 = '五十人長'; H.手勢の名簿を整える(f, s.year, s.month);
      f.身分 = 身分; f.金 = 9999; f.開墾 = 12; H.手勢の名簿を整える(f, s.year, s.month);
      const 雇う数 = 身分 === '百人長' ? 1 : 4;
      for (const 候 of f.手勢.候補.slice(0, 雇う数)) H.手勢を雇う(f, 候.id);
      /* 三百人長は終いの枠を欠員にしておく（百人長は枠が二つで、引き継いだ隊と雇った隊で埋まる） */
      if (身分 === '三百人長') f.手勢.名簿[f.手勢.名簿.length - 1] = H.欠員を作る(H.名簿の形を見る(身分), 99);
      /* 古い記録に戻す：名字の控えを外し、長の名と隊の名を名字の無い形にする */
      const 古く = (m) => { if (!m.姓) return m; const { 姓, ...他 } = m; const 頭 = m.頭.slice(姓.length); return { ...他, 頭, 名: `${頭}の五十人` }; };
      f.手勢.名簿 = f.手勢.名簿.map(古く); f.手勢.候補 = f.手勢.候補.map(古く);
      const 前 = structuredClone(f.手勢);
      確(`${身分}：古い記録には、名字の要る長がいる`, H.名字の要る長がいるか(f.手勢) && 前.名簿.filter((m) => m.頭 && !m.継ぎ).every((m) => !名字を見る(m.頭)), 前.名簿.map((m) => m.名).join('／'));
      H.手勢の名簿を整える(f, s.year, s.month);
      const 名簿 = f.手勢.名簿, 候補 = f.手勢.候補, 雇った = 名簿.filter((m) => m.頭 && !m.継ぎ);
      確(`${身分}：整えれば、雇った長と候補の長に名字が付く（隊の名も）`, !H.名字の要る長がいるか(f.手勢) && 雇った.length === 雇う数
        && [...雇った, ...候補].every((m) => 姓ら.includes(m.姓) && m.頭.startsWith(m.姓) && m.名 === `${m.頭}の五十人`), 名簿.map((m) => m.名).join('／'));
      const 同 = (a, z) => a.id === z.id && a.人 === z.人 && a.定 === z.定 && a.素質 === z.素質 && a.練れ === z.練れ && a.武勇 === z.武勇 && a.扶持 === z.扶持 && (a.頭 || '').endsWith(z.頭 || '');
      確(`${身分}：名字のほか（id・人数・素質・練れ・武勇・扶持・名）は変わらない。候補の月・雇った控えもそのまま`, 名簿.every((m, i) => 同(m, 前.名簿[i])) && 候補.every((m, i) => 同(m, 前.候補[i]))
        && f.手勢.候補の月 === 前.候補の月 && JSON.stringify(f.手勢.雇った) === JSON.stringify(前.雇った));
      const 欠 = 名簿.find((m) => m.欠), 前の欠 = 前.名簿.find((m) => m.欠);
      確(`${身分}：引き継いだ隊（もとの手勢）${前の欠 ? '・欠員' : ''}は変わらない`, JSON.stringify(名簿.find((m) => m.継ぎ)) === JSON.stringify(前.名簿.find((m) => m.継ぎ))
        && !!名簿.find((m) => m.継ぎ) && !!前の欠 === (身分 === '三百人長') && JSON.stringify(欠) === JSON.stringify(前の欠) && !(欠 && 欠.姓));
      確(`${身分}：雇った者と、候補に残るその写しは同じ名`, 雇った.every((m) => (候補.find((c) => `雇${c.id}` === m.id) || {}).頭 === m.頭), 雇った.map((m) => m.頭).join('・'));
      確(`${身分}：付けた名字は、名簿と候補を通して重ならない（雇った者の写しを除く）`, new Set([...雇った.map((m) => m.姓), ...候補.filter((c) => !雇った.some((m) => m.id === `雇${c.id}`)).map((c) => c.姓)]).size === 候補.length,
        候補.map((c) => c.姓).join('・'));
      const 文 = JSON.stringify(f.手勢); H.手勢の名簿を整える(f, s.year, s.month);
      確(`${身分}：もう一度整えても変わらない`, JSON.stringify(f.手勢) === 文);
    }
    /* 新参の隊・五十人長の名簿（十人隊）には何もしない */
    const s = 始める(), f = s.風雲; f.身分 = '百人長'; H.手勢の名簿を整える(f, s.year, s.month);
    確('新参の五十人隊（長がいない）には名字を付けない', f.手勢.名簿.every((m) => m.新参 && !m.姓 && m.名 === '新参の五十人') && !H.長の名字が要るか(f.手勢.名簿[0]));
    const t = 始める(), g = t.風雲; g.身分 = '五十人長'; g.金 = 999; H.手勢の名簿を整える(g, t.year, t.month);
    for (const 候 of g.手勢.候補.slice(0, 3)) H.手勢を雇う(g, 候.id);
    確('五十人長の名簿（十人隊の長＝十人長）には名字を付けない', !H.名字の要る長がいるか(g.手勢) && g.手勢.名簿.filter((m) => m.頭).length === 3 && g.手勢.名簿.every((m) => !m.姓), g.手勢.名簿.map((m) => m.名).join('／'));
  }

  console.log('\n── 六　組頭（物頭・侍大将の組下）：名字と名');
  {
    /* 名字を足す前の束で出ていた組頭（織田・主人公は喜平・天文十五年四月） */
    const 前 = [['組頭1', '半兵衛', 60, 55, 59], ['組頭2', '孫三郎', 50, 51, 56], ['組頭3', '八郎兵衛', 45, 41, 57]];
    const s = 始める(), f = s.風雲; f.身分 = '物頭'; H.組下を整える(s);
    const 頭 = f.組下.組頭ら;
    確('組頭は三人とも名字（見本）と名（上役の名の見本）', 頭.length === 3 && 頭.every((x) => 姓ら.includes(x.姓) && x.名 === x.姓 + H.組頭の通称(x) && 上役の名.includes(H.組頭の通称(x))), 頭.map((x) => x.名).join('・'));
    確('名字を足す前と比べて、id・名・統率・武勇・忠誠は変わらない', 頭.every((x, i) => x.id === 前[i][0] && H.組頭の通称(x) === 前[i][1] && x.統率 === 前[i][2] && x.武勇 === 前[i][3] && x.忠誠 === 前[i][4]),
      頭.map((x) => `${H.組頭の通称(x)} ${x.統率}/${x.武勇}/${x.忠誠}`).join('・'));
    確('三人の名字は互いに違う', new Set(頭.map((x) => x.姓)).size === 3);
    /* 主人公の名字とは重ねない：主人公の名字を、いま一人目に付いた名字にして作り直す */
    const u = 始める(), fu = u.風雲; fu.身分 = '物頭'; fu.姓 = 頭[0].姓; H.組下を整える(u);
    確('主人公の名字と同じ名字は組頭に付けない（名・統率は変わらない）', fu.組下.組頭ら.every((x) => x.姓 !== fu.姓) && fu.組下.組頭ら.every((x, i) => H.組頭の通称(x) === 前[i][1] && x.統率 === 前[i][2]),
      `主人公 ${fu.姓}・組頭 ${fu.組下.組頭ら.map((x) => x.名).join('・')}`);
    /* 推挙で替わる組頭も名字つき。記にも名字つきで残る */
    頭[0].手柄 = H.推挙の手柄; const 去る = 頭[0].名, 記 = [];
    const 新 = H.推挙する(s, 頭[0].id, (ss, 文) => 記.push(文));
    確('推挙で来る新しい組頭も名字と名（残る二人と名字・名が重ならない）', !!新 && 姓ら.includes(新.姓) && 上役の名.includes(H.組頭の通称(新)) && new Set(f.組下.組頭ら.map((x) => x.姓)).size === 3
      && new Set(f.組下.組頭ら.map(H.組頭の通称)).size === 3, f.組下.組頭ら.map((x) => x.名).join('・'));
    確('記にも名字つきの名で残る', 記.length === 1 && 記[0].includes(`組頭の${去る}`) && 記[0].includes(`新しい組頭に${新.名}が来た`), 記[0]);
    /* 古い記録：名字の無い組頭に名字が付く */
    const o = 始める(), fo = o.風雲; fo.身分 = '物頭'; fo.姓 = '木下'; fo.名 = '木下長秀'; H.組下を整える(o);
    fo.組下.組頭ら = fo.組下.組頭ら.map((x) => { const { 姓, ...他 } = x; return { ...他, 名: x.名.slice(姓.length), 手柄: 2, 忠誠: 44 }; });
    const 古 = structuredClone(fo.組下.組頭ら);
    確('古い記録には、名字の要る組頭がいる', H.名字の要る組頭がいるか(fo) && 古.every((x) => !x.姓 && 上役の名.includes(x.名)), 古.map((x) => x.名).join('・'));
    H.組下を整える(o);
    const 今 = fo.組下.組頭ら;
    確('整えれば名字が付く（名は 名字＋それまでの名。ほかの値は変わらない。主人公の名字とも互いとも重ならない）', !H.名字の要る組頭がいるか(fo) && 今.every((x, i) => 姓ら.includes(x.姓) && x.名 === x.姓 + 古[i].名
      && x.id === 古[i].id && x.統率 === 古[i].統率 && x.武勇 === 古[i].武勇 && x.忠誠 === 44 && x.手柄 === 2 && x.姓 !== '木下') && new Set(今.map((x) => x.姓)).size === 3, 今.map((x) => x.名).join('・'));
    const 文 = JSON.stringify(fo.組下); H.組下を整える(o);
    確('もう一度整えても変わらない', JSON.stringify(fo.組下) === 文);
    /* 合戦：組の名も名字つき */
    H.setBattleMap(null); H.setFieldSeed('fuun', 7); H.layoutField(7000, 6);
    const W = H.FIELD.w, Hh = H.FIELD.h;
    const 将 = (i, lord) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 62, lord: !!lord });
    const P = [H.makeCorps('P', 将(0, true), 0, 1200, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')];
    const E = [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.3, Math.PI / 2, '#B0483C')];
    for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
    const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight';
    const 組ら = H.組を組む(b, P[0].id, H.風雲の一人(o, P[0].id));
    確('合戦の組の名は、組頭の名字つきの名', 組ら.length === 3 && 組ら.every((m, i) => m.名 === 今[i].名 && b.組下.頭[m.組頭id].名 === 今[i].名), 組ら.map((m) => `${m.名}の組`).join('・'));
  }

  console.log('\n── 七　屋敷の画面：古い記録を開けば名簿・組頭に名字が付き、家中の組織に名字つきで出る');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
    const 描く = async (s) => {
      let 今 = s;
      function 包む() {
        const [g, setG] = React.useState(s);
        今 = g;
        return React.createElement(H.FuunYashiki, { g, land: true, onTitle: () => {}, on月送り: () => {}, on知らせを閉じる: () => {},
          on風雲を改める: (改) => setG((p) => { const n = structuredClone(p); 改(n.風雲, n); return n; }) });
      }
      const root = createRoot(document.getElementById('r'));
      await act(async () => { root.render(React.createElement(包む)); }); await flush(); await flush();
      return { root, 今: () => 今 };
    };
    const 文 = () => document.body.textContent;
    const 釦 = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t);
    /* 三百人長の古い記録（名字の無い長を雇っている。その月の候補もそのまま） */
    {
      const s = 始める(), f = s.風雲; f.序を見た = true;
      f.身分 = '五十人長'; H.手勢の名簿を整える(f, s.year, s.month); H.名字の支度(s); H.名字を定める(s, '木下');
      f.身分 = '三百人長'; f.金 = 9999; f.開墾 = 12; H.手勢の名簿を整える(f, s.year, s.month);
      for (const 候 of f.手勢.候補.slice(0, 3)) H.手勢を雇う(f, 候.id);
      const 古く = (m) => { if (!m.姓) return m; const { 姓, ...他 } = m; const 頭 = m.頭.slice(姓.length); return { ...他, 頭, 名: `${頭}の五十人` }; };
      f.手勢.名簿 = f.手勢.名簿.map(古く); f.手勢.候補 = f.手勢.候補.map(古く); f.知らせ = [];
      const 古い長 = f.手勢.名簿.filter((m) => m.頭 && !m.継ぎ).map((m) => m.頭);
      const { root, 今 } = await 描く(s);
      const 名簿 = 今().風雲.手勢.名簿.filter((m) => m.頭 && !m.継ぎ);
      確('屋敷を開けば（月が同じでも）、名簿の長に名字が付く', 名簿.length === 3 && 名簿.every((m, i) => 姓ら.includes(m.姓) && m.頭 === m.姓 + 古い長[i]) && !H.名字の要る長がいるか(今().風雲.手勢), 名簿.map((m) => m.頭).join('・'));
      確('屋敷の名簿の札に、名字つきの長の名が出る', 名簿.every((m) => 文().includes(m.頭) && 文().includes(`${m.頭}の五十人`)));
      await act(async () => { 釦('家中の組織').click(); }); await flush();
      const 窓 = [...document.querySelectorAll('.modal')].find((m) => /家中の組織/.test(m.textContent));
      const 役 = H.架空の上役(今()), 筋 = H.自分の筋(H.組織の木(今()));
      確('家中の組織に、名字つきの五十人隊と、名字と名乗りの物頭（筋に架空の物頭がいれば）が出る', !!窓 && 名簿.every((m) => 窓.textContent.includes(`${m.頭}の五十人`))
        && 筋.filter((n) => !n.武将 && n.身分 === '物頭').every((n) => n.名 === 役.物頭 && 窓.textContent.includes(役.物頭)), 筋.map((n) => `${n.身分}${n.名}`).join(' → '));
      await act(async () => { root.unmount(); }); await flush();
    }
    /* 物頭の古い記録（名字の無い組頭） */
    {
      const s = 始める(), f = s.風雲; f.序を見た = true; f.身分 = '物頭'; f.姓 = '木下'; f.名 = '木下長秀'; f.通称 = '喜平'; f.知行 = 300; H.組下を整える(s);
      f.組下.組頭ら = f.組下.組頭ら.map((x) => { const { 姓, ...他 } = x; return { ...他, 名: x.名.slice(姓.length) }; });
      const 古 = f.組下.組頭ら.map((x) => x.名); f.知らせ = [];
      const { root, 今 } = await 描く(s);
      const 頭 = 今().風雲.組下.組頭ら;
      確('屋敷を開けば、組頭に名字が付く', 頭.length === 3 && 頭.every((x, i) => 姓ら.includes(x.姓) && x.名 === x.姓 + 古[i]), 頭.map((x) => x.名).join('・'));
      確('屋敷の組下の欄に、名字つきの組頭の名が出る', 頭.every((x) => 文().includes(x.名)));
      await act(async () => { root.unmount(); }); await flush();
    }
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) console.log('\n咎めの書き出し:', 拾う.slice(0, 3));
  console.log(咎.length ? `\n★ ${咎.length}件の咎：${咎.join('／')}` : '\n確かめ：みな通った');
  console.log(`エラー: ${拾う.length ? 拾う.length + '件' : 'なし'}`);
  process.exit(咎.length || 拾う.length ? 1 : 0);
})().catch((e) => { console.log('★ 試しが途中で止まった', e && e.stack); console.log('エラー: 例外'); process.exit(1); });
