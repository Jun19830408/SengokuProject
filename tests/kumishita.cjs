/* ============================================================
   組下（物頭・侍大将。hitori/kumishita.js・hitori/FuunYashiki.jsx 組下の欄・ui/BattleScreen.jsx 組を出す）の試験

   遊ぶ人の申し出：「③物頭は100人長とやれることは同じですかね。物頭の内政、合戦で100人長のときとは違う面白いシステムが
   あるか検討して提案してみてください」。案への答え：「⑵いったんその提案内容で実装してみてください」。
     一、組頭：物頭に取り立てられると、家から組頭が三人付く（名・統率・武勇・忠誠・手柄・組の兵科）。物頭より下には無い
     二、目をかける：金二貫で忠誠が八上がる（一人に月に一度。金が足りなければできない）
     三、推挙：手柄三からできる。覚えが六上がり、その組頭は去って新しい組頭が来る（月に一度）
     四、月の初め：目をかけなかった組頭は忠誠が一下がる。忠誠が三十を下回れば逐電しうる（覚えが三下がり、新しい組頭）
     五、内三：組の兵科を替える。鉄砲・馬は組の人数ぶんの空きが要る（手もとの数から、ほかの組の割り当てを除く）。
         住む城の市の相場の一割で買い足す
     六、合戦：組は預かる隊の内にいる（組の兵に印。隊は一つのまま戦い、組を作る前と同じ戦になる）。組頭の兵科の組に替わる。
         山賊退治・威力偵察では預かる隊の兵をみな組に入れる
     七、組を出す：組頭を将とする隊になり（士気は組頭の忠誠で上下する）、下知を待つ。委任に戻せば預かる隊へ帰って内に戻る
     八、裏崩れ：忠誠の低い組は、預かる隊が噛み合って士気が四十五を切ると、隊を離れて崩れる
     九、合戦のあと：組ごとに討ち・損を記し、手柄・忠誠が移る。出した組は合戦の終わりに預かる隊へ戻し（損の帳も移す）、
         預かる隊の勲功に数える
     十、屋敷の画面：組下の欄に組頭ごとの札（統率・武勇・忠誠・手柄・兵科）と、目をかける・推挙・兵科の釦、鉄砲と馬の手もと
     十一、盤の画面：物頭の合戦の右の欄に「組を出す」の釦が並び、押せば組が隊になって選ばれる。委任すれば預かる隊へ帰り、
         預かる隊が選び直される
   を確かめる。値はみな仮。
   ============================================================ */
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="r"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
let rafMap = new Map(), rafId = 0;
global.requestAnimationFrame = (cb) => { rafId++; rafMap.set(rafId, cb); return rafId; };
global.cancelAnimationFrame = (id) => rafMap.delete(id);
global.IS_REACT_ACT_ENVIRONMENT = true; dom.window.IS_REACT_ACT_ENVIRONMENT = true;
const ctxStub = new Proxy({}, { get: (t, p) => {
  if (p === 'measureText') return () => ({ width: 30 });
  if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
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
let 種 = 0x4C21;
const 種を置く = (v) => { 種 = v; };
Math.random = function () { 種 |= 0; 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const 新しい風雲 = (身分) => { const s = initState('oda'); H.風雲を始める(s); s.風雲.身分 = 身分; return s; };
const 兵 = (c) => Math.round(c.squads.reduce((a, q) => a + Math.max(0, q.men), 0));

/* 野の戦を一つ仕立てる（千二百の預かる隊と九百の敵） */
const 仕立てる = (seed, 段 = 'fight') => {
  H.setBattleMap(null); H.setFieldSeed('fuun', seed); H.layoutField(7000, 6);
  const W = H.FIELD.w, Hh = H.FIELD.h;
  const 将 = (i, lord) => ({ id: `g${i}`, name: `将${i}`, lead: 65, valor: 65, wit: 58, gov: 55, retinue: 500, retTrain: 70, unity: 62, lord: !!lord });
  const P = [H.makeCorps('P', 将(0, true), 0, 1200, 75, 75, W * 0.5, Hh * 0.7, -Math.PI / 2, '#2F5D8C')];
  const E = [H.makeCorps('E', 将(10, true), 0, 900, 75, 75, W * 0.5, Hh * 0.3, Math.PI / 2, '#B0483C')];
  for (const c of [...P, ...E]) { c.formation = '横陣'; H.placeSquads(c, true); }
  const b = H.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 段; b.dusk = 1100; b.face = 'S'; b.myFar = false; P[0].auto = true;
  return { b, P, E };
};
const 回す = (b, 秒, dt = 0.25, 止め = null) => { const 終 = b.t + 秒; while (b.t < 終 && b.phase === 'fight') { H.stepBattle(b, dt); if (止め && 止め()) break; } };

(async () => {
  console.log('── 一　組頭（物頭に取り立てられると三人）');
  {
    const s = 新しい風雲('物頭'), f = s.風雲;
    H.組下を整える(s);
    const 頭 = f.組下.組頭ら;
    確('組頭が三人付く（名は重ならない）', 頭.length === H.組頭の数 && H.組頭の数 === 3 && new Set(頭.map((x) => x.名)).size === 3, 頭.map((x) => x.名).join('・'));
    確('統率・武勇は三十〜七十、忠誠は五十五〜七十、手柄は〇、組は槍', 頭.every((x) => x.統率 >= 30 && x.統率 <= 70 && x.武勇 >= 30 && x.武勇 <= 70
      && x.忠誠 >= 55 && x.忠誠 <= 70 && x.手柄 === 0 && x.兵科 === 'yari'), JSON.stringify(頭.map((x) => [x.統率, x.武勇, x.忠誠])));
    const 名ら = 頭.map((x) => x.名).join();
    H.組下を整える(s);
    確('整え直しても組頭は替わらない', f.組下.組頭ら.map((x) => x.名).join() === 名ら);
    確('物頭の組は百五十人、侍大将は三百人', H.組の人数.物頭 === 150 && H.組の人数.侍大将 === 300);
    確('風雲の一人で盤へ組頭と組の人数を渡す', H.風雲の一人(s).組下 && H.風雲の一人(s).組下.組頭ら.length === 3 && H.風雲の一人(s).組下.組の人数 === 150);
    const s2 = 新しい風雲('三百人長'); H.組下を整える(s2);
    確('三百人長には組頭がいない（盤へも渡さない）', !s2.風雲.組下 && !H.風雲の一人(s2).組下);
    確('侍大将にも組頭が付く', (() => { const s3 = 新しい風雲('侍大将'); H.組下を整える(s3); return s3.風雲.組下.組頭ら.length === 3; })());
  }

  console.log('\n── 二　目をかける');
  {
    const s = 新しい風雲('物頭'), f = s.風雲; H.組下を整える(s);
    const x = f.組下.組頭ら[0]; f.金 = 3; const 前 = x.忠誠;
    確('金二貫で忠誠が八上がる', H.目をかける(s, x.id) && x.忠誠 === Math.min(100, 前 + 8) && f.金 === 1, `忠誠 ${前}→${x.忠誠}・金 ${f.金}貫`);
    確('同じ月に二度は目をかけられない', H.目をかけられるか(s, x.id) === '今月はもう目をかけた' && !H.目をかける(s, x.id));
    確('金が足りなければ目をかけられない', H.目をかけられるか(s, f.組下.組頭ら[1].id) === '金が足りない（2貫）');
  }

  console.log('\n── 三　推挙');
  {
    const s = 新しい風雲('物頭'), f = s.風雲; H.組下を整える(s);
    const x = f.組下.組頭ら[0];
    確('手柄が三に届かなければ推挙できない', H.推挙できるか(s, x.id) === '手柄が足りない（0／3）');
    x.手柄 = 3; const 覚え = f.覚え || 0, 名 = x.名;
    const 新 = H.推挙する(s, x.id, H.記す);
    確('推挙すれば覚えが六上がり、その組頭は去って新しい組頭が来る（記に残す）', !!新 && f.覚え === Math.min(100, 覚え + 6) && !f.組下.組頭ら.some((y) => y.名 === 名)
      && f.組下.組頭ら[0] === 新 && 新.手柄 === 0 && /上司に推挙した/.test(f.記.at(-1).文), `${名} → ${新 && 新.名}・覚え ${覚え}→${f.覚え}`);
    f.組下.組頭ら[1].手柄 = 5;
    確('推挙は月に一度', H.推挙できるか(s, f.組下.組頭ら[1].id) === '今月はもう推挙した');
  }

  console.log('\n── 四　月の初め（忠誠の移りと逐電）');
  {
    const s = 新しい風雲('物頭'), f = s.風雲; H.組下を整える(s);
    const [a, b2, c] = f.組下.組頭ら; f.金 = 10; H.目をかける(s, a.id);
    const 前 = [a.忠誠, b2.忠誠, c.忠誠];
    const 文 = H.組下の月の初め(s, () => 0.99);
    確('目をかけた組頭は忠誠が下がらず、ほかは一下がる', a.忠誠 === 前[0] && b2.忠誠 === 前[1] - 1 && c.忠誠 === 前[2] - 1 && 文.length === 0);
    c.忠誠 = 10; const 覚え = f.覚え || 0, 名 = c.名;
    const 文2 = H.組下の月の初め(s, () => 0);
    確('忠誠が三十を下回る組頭は逐電しうる（覚えが三下がり、新しい組頭が来る）', 文2.length === 1 && /逐電した/.test(文2[0]) && !f.組下.組頭ら.some((y) => y.名 === 名)
      && f.覚え === Math.max(0, 覚え - 3), 文2[0]);
    /* 目をかけた月なら忠誠は下がらないので、忠誠二十五のまま逐電を見る */
    const s2 = 新しい風雲('物頭'); H.組下を整える(s2); const y = s2.風雲.組下.組頭ら[0]; y.忠誠 = 25; y.目をかけた = s2.year * 12 + s2.month;
    確('逐電の割は下回るぶん×二分（忠誠二十五なら一割）', H.組下の月の初め(s2, () => 0.11).length === 0 && y.忠誠 === 25 && H.組下の月の初め(s2, () => 0.09).length === 1);
  }

  console.log('\n── 五　内三：組の兵科と得物');
  {
    const s = 新しい風雲('物頭'), f = s.風雲; H.組下を整える(s);
    const [a, b2] = f.組下.組頭ら;
    確('弓の組には得物が要らない', H.組の兵科を替えられるか(f, a.id, 'yumi') === null && H.組の兵科を替える(f, a.id, 'yumi') && a.兵科 === 'yumi');
    確('鉄砲の組には組の人数（百五十）ぶんの鉄砲が要る', H.組の兵科を替えられるか(f, b2.id, 'teppo') === '鉄砲が足りない（空き0／150挺）', H.組の兵科を替えられるか(f, b2.id, 'teppo'));
    const 値 = H.組下の得物の値(s, 'teppo');
    確('鉄砲の値は住む城の市の相場の一割', 値 > 1.5 && 値 < 2.6, `${値.toFixed(2)}貫`);
    f.金 = 2000; const 買 = H.組下の得物を買い足す(s, 'teppo');
    確('買い足すのは三組ぶん（四百五十挺）まで', 買 === 450 && H.組下の得物の数(f, 'teppo') === 450 && H.組下の得物の上(f) === 450 && H.組下の得物を買い足す(s, 'teppo') === 0);
    確('鉄砲が揃えば鉄砲の組にできる', H.組の兵科を替える(f, b2.id, 'teppo') && b2.兵科 === 'teppo');
    f.組下.蓄え[H.兵科の得物.teppo.種] = 200;
    確('ほかの組に割り当てたぶんは空きに数えない（二百挺のうち百五十は使っている）', H.組の兵科を替えられるか(f, f.組下.組頭ら[2].id, 'teppo') === '鉄砲が足りない（空き50／150挺）');
    確('百人長からの手勢の得物（蓄え）を引き継ぐ', (() => { const s2 = 新しい風雲('物頭'); s2.風雲.手勢 = { 蓄え: { horse: 120 } }; H.組下を整える(s2); return H.組下の得物の数(s2.風雲, 'kiba') === 120; })());
  }

  console.log('\n── 六　合戦：組は預かる隊の内にいる');
  {
    const s = 新しい風雲('物頭'); H.組下を整える(s);
    const 一人 = H.風雲の一人(s);
    種を置く(0x51); const 素 = 仕立てる('k6');
    回す(素.b, 400);
    種を置く(0x51); const 組 = 仕立てる('k6');
    const 組ら = H.組を組む(組.b, 'g0', 一人, false);
    const 親 = 組.P[0];
    確('組頭ごとに百五十人の組ができる（預かる隊は一つの隊のまま）', 組ら.length === 3 && 組ら.every((m) => m.初 === 150 && m.隊 === null) && 組.b.corps.filter((c) => c.side === 'P').length === 1,
      組ら.map((m) => `${m.名}${m.初}`).join('・'));
    確('組の兵に組の番と組頭の印が付く', 組ら.every((m) => H.組の兵(組.b, m.k) === 150) && 親.squads.filter((q) => q.組下 != null).every((q) => q.組頭id === 組ら[q.組下].組頭id));
    確('預かる隊には組に入れない兵を四割（四百八十）より多く残す', 兵(親) - 450 >= 480, `組に入れない兵 ${兵(親) - 450}`);
    回す(組.b, 400);
    確('組を出さなければ、組を作る前と同じ戦になる（勝ち負け・損が同じ）', 組.b.result === 素.b.result && 兵(親) === 兵(素.P[0]) && 兵(組.E[0]) === 兵(素.E[0]),
      `組あり ${組.b.result} ${兵(親)}対${兵(組.E[0])}・組なし ${素.b.result} ${兵(素.P[0])}対${兵(素.E[0])}`);
    const s2 = 新しい風雲('物頭'); H.組下を整える(s2); s2.風雲.組下.組頭ら[1].兵科 = 'yumi';
    const 弓 = 仕立てる('k6b'); const 組2 = H.組を組む(弓.b, 'g0', H.風雲の一人(s2), false);
    確('組頭の兵科の組に替わる（弓の組の兵はみな弓）', 弓.P[0].squads.filter((q) => q.組下 === 1).every((q) => q.type === 'yumi') && 組2[1].兵科 === 'yumi');
    const s3 = 新しい風雲('物頭'); H.組下を整える(s3);
    const 務め = H.山賊の務めを決める(s3, () => 0.5), b3 = H.山賊の盤を組む(s3, 務め);
    const 主 = b3.corps.find((c) => c.id === H.主命の組), 主の兵 = 兵(主);
    const 組3 = H.組を組む(b3, H.主命の組, H.風雲の一人(s3), true);
    確('山賊退治では預かる隊（主命の組）の兵をみな組に入れる', 組3.length === 3 && 組3.reduce((a, m) => a + m.初, 0) === 主の兵 && 主.squads.every((q) => !(q.men > 0) || q.組下 != null),
      `主命の組 ${主の兵}人 → ${組3.map((m) => m.初).join('・')}`);
    確('組は二度は組まない（同じ書付けを返す）', H.組を組む(b3, H.主命の組, H.風雲の一人(s3), true) === 組3);
    b3.phase = 'fight';
    const 出1 = H.組を出す(b3, 0), 出2 = H.組を出す(b3, 1);
    確('みな組に入れたときは、終いの一組は出せない（預かる隊を空にしない）', !!出1 && !!出2 && H.組を出せるか(b3, 2) === '預かる隊が空になる' && H.組を出す(b3, 2) === null
      && 兵(主) === 組3[2].初 && !主.destroyed, `預かる隊 ${兵(主)}人`);
    H.stepBattle(b3, 0.05);
    確('組を出しても預かる隊は壊滅としない', !主.destroyed && !b3.log.some((l) => /壊滅/.test(l.text)));
  }

  console.log('\n── 七　組を出す・委任で預かる隊へ戻る');
  {
    const s = 新しい風雲('物頭'); H.組下を整える(s); s.風雲.組下.組頭ら[0].忠誠 = 40;
    種を置く(0x77); const { b, P } = 仕立てる('k7');
    const 組ら = H.組を組む(b, 'g0', H.風雲の一人(s), false), 親 = P[0];
    回す(b, 4);
    const 親の兵 = 兵(親), c = H.組を出す(b, 0);
    確('組を出せば、組頭を将とする隊になる（預かる隊からその組の兵が抜ける）', !!c && b.corps.includes(c) && c.gen.name === 組ら[0].名 && c.name === `${組ら[0].名}の組`
      && 兵(c) === 150 && 兵(親) === 親の兵 - 150 && 組ら[0].隊 === c.id, c ? `${c.name} ${兵(c)}人` : '');
    確('統率・武勇は組頭のもの（知略は並みの五十）、士気は組頭の忠誠で下がる（忠誠四十なら預かる隊より五低い）', c.gen.lead === s.風雲.組下.組頭ら[0].統率 && c.gen.valor === s.風雲.組下.組頭ら[0].武勇 && c.gen.wit === 50
      && c.morale === Math.max(5, Math.min(100, Math.round(親.morale + (40 - 60) * 0.25))), `士気 ${c.morale}（預かる隊 ${Math.round(親.morale)}）`);
    確('出した組は下知を待つ（委任でない）', c.auto === false && c.組の任せ === false && c.parentId === 'g0');
    確('同じ組をもう一度出しても、同じ隊を返す', H.組を出す(b, 0) === c);
    H.issueOrder(b, c, { order: '待機', tx: c.x, ty: c.y });
    回す(b, 10);
    const 離れ = Math.hypot(c.x - 親.x, c.y - 親.y);
    確('下知のあいだは下知のまま（預かる隊が歩んでも、待機の組は留まる）', b.corps.includes(c) && c.order === '待機' && 離れ > 100, `離れ ${Math.round(離れ)}歩`);
    c.auto = true;               // 委任の釦
    回す(b, 30, 0.25, () => !b.corps.includes(c));
    確('委任すれば預かる隊へ帰り、隊の内に戻る（預かる隊の兵が戻る）', !b.corps.includes(c) && 組ら[0].隊 === null && 兵(親) >= 親の兵 - 30 && H.組の兵(b, 0) > 0,
      `預かる隊 ${兵(親)}人（出す前 ${親の兵}人）・盤 ${b.t.toFixed(1)}秒`);
    確('記に出したこと・戻ったことを残す', b.log.some((l) => /の組を預かる隊から出した/.test(l.text)) && b.log.some((l) => /の組が預かる隊に戻った/.test(l.text)));
    確('帰るあいだ、采配はその組に下知しない（上司に付く）', (() => { const c2 = H.組を出す(b, 1); c2.auto = true; H.stepBattle(b, 0.05); return c2.上司に付く === true; })());
  }

  console.log('\n── 八　裏崩れ（忠誠の低い組は、預かる隊が押されると隊を離れて崩れる）');
  {
    const s = 新しい風雲('物頭'); H.組下を整える(s);
    s.風雲.組下.組頭ら[1].忠誠 = 20; s.風雲.組下.組頭ら[0].忠誠 = 60;
    種を置く(0x88); const { b, P } = 仕立てる('k8');
    const 組ら = H.組を組む(b, 'g0', H.風雲の一人(s), false), 親 = P[0];
    回す(b, 200, 0.25, () => 親.squads.some((q) => q.engaged));
    確('預かる隊が噛み合っても、士気が高いうちは崩れない', 親.squads.some((q) => q.engaged) && !組ら[1].崩れ && 組ら.every((m) => m.隊 === null));
    /* 預かる隊の士気を四十に落とし、噛み合っているあいだに見る（見るのは〇.五秒ごと） */
    for (let k = 0; k < 120 && !組ら[1].崩れ && b.phase === 'fight'; k++) { 親.morale = Math.min(親.morale, 40); H.stepBattle(b, 0.25); }
    const c = b.corps.find((x) => x.id === 組ら[1].隊);
    確('士気が四十五を切れば、忠誠二十の組は隊を離れて崩れる（忠誠六十の組は崩れない）', !!c && c.routed && 組ら[1].崩れ && !組ら[0].崩れ && 組ら[0].隊 === null,
      c ? `${c.name} ${c.order}` : '崩れない');
    確('崩れたことを報せる', b.log.some((l) => /の組が預かる隊を離れて崩れた（組頭の忠誠20）/.test(l.text)));
  }

  console.log('\n── 九　合戦のあと（組ごとの討ち・損・手柄・忠誠、預かる隊の勲功）');
  {
    const s = 新しい風雲('物頭'); H.組下を整える(s);
    種を置く(0x99); const { b, P } = 仕立てる('k9');
    const 組ら = H.組を組む(b, 'g0', H.風雲の一人(s), false), 親 = P[0];
    回す(b, 3);
    const c = H.組を出す(b, 2); c.auto = false; H.issueOrder(b, c, { order: '接戦', tx: P[0].x, ty: P[0].y - 400 });
    回す(b, 600);
    確('合戦が終わる', b.phase === 'over', `${b.phase} ${b.result}`);
    const 討ち = b.組下の討ち || {};
    確('組の兵が討った敵の数を組ごとに数える', Object.keys(討ち).length > 0 && Object.values(討ち).every((v) => v > 0), JSON.stringify(Object.fromEntries(Object.entries(討ち).map(([k, v]) => [k, Math.round(v)]))));
    const 出した = b.corps.find((x) => x.id === 組ら[2].隊);
    const 組の損 = 出した ? Object.values(出した.loss).reduce((a, v) => a + v, 0) : 0, 親の損 = Object.values(親.loss).reduce((a, v) => a + v, 0);
    const 勲前 = H.預かる隊の勲功(b, 'g0');
    H.組をみな納める(b);
    確('合戦が終われば、出した組は預かる隊へ戻す（損の帳も移す）', !b.corps.some((x) => x.組下の組 != null) && 組ら.every((m) => m.隊 === null)
      && Math.abs(Object.values(親.loss).reduce((a, v) => a + v, 0) - (親の損 + 組の損)) < 1e-6, `組の損 ${Math.round(組の損)}・預かる隊の損 ${Math.round(親の損)}`);
    const 勲後 = H.預かる隊の勲功(b, 'g0');
    確('預かる隊の勲功は、戻す前と後で同じ（戻した組の手柄も数える）', 勲前.勲功 === 勲後.勲功 && 勲後.勲功 > 0, `${勲後.勲功}：${勲後.文}`);
    const 頭前 = s.風雲.組下.組頭ら.map((x) => ({ ...x }));
    const 文 = H.組下の戦の跡(s, b);
    const 勝 = b.result === 'P';
    確('組下の記に、組ごとの討ち・損・手柄・忠誠の移りを書く', /^組下：/.test(文) && 組ら.every((m) => 文.includes(`${m.名}の組（討ち`)) && /手柄0→/.test(文) && /忠誠/.test(文), 文);
    確('勝てば忠誠が三上がる（崩れた組は五下がる）', s.風雲.組下.組頭ら.every((x, i) => x.忠誠 === Math.max(0, Math.min(100, 頭前[i].忠誠 + (勝 ? 3 : -2) + (組ら[i].崩れ ? -5 : 0)))));
    const 戦った = 組ら.map((m) => (b.組下の破り || {})[m.k] > 0 || (勝 && (m.初 - H.組の兵(b, m.k) > 0.5 || (討ち[m.k] || 0) > 0)));
    確('敵の組を破るか、勝ち戦で槍を合わせた組だけ手柄が一増える（戦わなかった組は増えない）', 戦った.some(Boolean) && s.風雲.組下.組頭ら.every((x, i) => x.手柄 === 頭前[i].手柄 + (戦った[i] ? 1 : 0)),
      戦った.map((v, i) => `${組ら[i].名}${v ? '戦った' : '戦わず'}`).join('・'));
  }

  console.log('\n── 十　屋敷の画面：組下の欄');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 6)); }); };
    const s = 新しい風雲('物頭'); s.風雲.金 = 30;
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
    const 釦ら = (re) => [...document.querySelectorAll('button')].filter((b) => re.test(b.textContent));
    確('屋敷を開けば組頭を迎え、組下の欄が出る（組頭三人・一組百五十人）', !!今.風雲.組下 && /組下（組頭3人・一組150人）/.test(文()));
    確('組頭ごとに統率・武勇・忠誠・手柄と兵科を出す', 今.風雲.組下.組頭ら.every((x) => 文().includes(x.名)) && /統率 \d+・武勇 \d+・忠誠 \d+・手柄 0/.test(文()) && /槍の組/.test(文()));
    確('組を出す・委任で戻る・裏崩れの訳を書く', /「組を出す」/.test(文()) && /預かる隊へ帰る/.test(文()) && /忠誠が40を下回る組は/.test(文()));
    const 目 = 釦ら(/^目をかける/);
    確('目をかける釦が組頭ごとに出る', 目.length === 3 && 目.every((b) => !b.disabled));
    const x0 = 今.風雲.組下.組頭ら[0], 前 = x0.忠誠;
    await act(async () => { 目[0].click(); }); await flush();
    確('押せば忠誠が八上がり、金が二貫減り、その月は押せなくなる', 今.風雲.組下.組頭ら[0].忠誠 === Math.min(100, 前 + 8) && 今.風雲.金 === 28 && 釦ら(/^目をかける/)[0].disabled);
    確('推挙は手柄が足りないうちは押せない', 釦ら(/^推挙/).every((b) => b.disabled));
    const 弓 = 釦ら(/^弓$/)[0];
    await act(async () => { 弓.click(); }); await flush();
    確('兵科の釦で組を弓の組にできる（鉄砲・騎馬は得物が無ければ押せない）', 今.風雲.組下.組頭ら[0].兵科 === 'yumi' && /弓の組/.test(文()) && 釦ら(/^鉄砲$/).every((b) => b.disabled) && 釦ら(/^騎馬$/).every((b) => b.disabled));
    確('鉄砲と馬の手もとの数と、買い足す釦を出す', /鉄砲 0／450挺/.test(文()) && /馬 0／450頭/.test(文()) && 釦ら(/買い足す$/).length >= 1);
    await act(async () => { root.unmount(); }); await flush();
    const s5 = 新しい風雲('三百人長');
    const root2 = createRoot(document.getElementById('r'));
    await act(async () => { root2.render(React.createElement(H.FuunYashiki, { g: s5, land: true, onTitle: () => {}, on月送り: () => {}, on知らせを閉じる: () => {}, on風雲を改める: () => {} })); }); await flush();
    確('三百人長には組下の欄を出さない', !/組下（組頭/.test(document.body.textContent));
    await act(async () => { root2.unmount(); }); await flush();
  }

  console.log('\n── 十一　盤の画面：組を出す');
  {
    const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 8)); }); };
    const 欄 = () => (document.querySelector('.bpanel') || {}).textContent || '';
    const 釦 = (re) => [...document.querySelectorAll('.bpanel button')].find((x) => re.test(x.textContent || ''));
    const 押 = async (el) => { await act(async () => { el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); }); await flush(); };
    const s = 新しい風雲('物頭'); H.組下を整える(s);
    種を置く(0xB1); const { b, P } = 仕立てる('k11', 'deploy');
    P[0].auto = true;
    const 一人 = { 身分: '物頭', ...H.風雲の一人(s), 隊id: 'g0' };
    const ctx = { b, pName: '織田家', eName: '今川家', pColor: '#2F5D8C', eColor: '#B0483C', place: '那古野', mode: 'field', 一人 };
    const root = createRoot(document.getElementById('r'));
    await act(async () => { root.render(React.createElement(H.BattleScreen, { ctx, land: true, onEnd: () => {} })); }); await flush();
    /* 風雲の野戦では、合戦の前に軍議の札が出る（hitori/gungi.js。試しは tests/gungi.cjs）。上司に任せて閉じる */
    const 議 = [...document.querySelectorAll('.modal button')].find((x) => x.textContent === '軍議を終えて合戦へ');
    確('合戦の前に軍議の札が出る（上司に任せて閉じれば、組は預かる隊の内のまま）', !!議);
    if (議) await 押(議);
    const 名ら = s.風雲.組下.組頭ら.map((x) => x.名);
    確('物頭の合戦の右の欄に「組を出す」と、預かる隊・組ごとの釦が出る（組は隊の内）', /組を出す（組ごとに下知する）/.test(欄()) && !!釦(/^預かる隊/) && 名ら.every((n) => !!釦(new RegExp(`^${n}の組150人・隊の内`))), 欄().slice(0, 160));
    確('はじめは預かる隊を選んでいる', /の命令/.test(欄()) && 欄().includes(`${P[0].name} の命令`));
    await 押(釦(new RegExp(`^${名ら[0]}の組`)));
    const c = b.corps.find((x) => x.組下の組 === 0);
    確('組の釦を押せば、組が隊になって選ばれる（下知を待つ）', !!c && 欄().includes(`${c.name} の命令`) && !!釦(new RegExp(`^${名ら[0]}の組150人・下知`)), c ? c.name : '組の隊が無い');
    const 前進 = [...document.querySelectorAll('.bpanel button')].find((x) => x.textContent === '前進');
    await 押(前進);
    確('右の欄の下知はその組に効く（委任でないまま）', c.auto === false && c.組の任せ === false && (c.order === '前進' || /前進/.test(JSON.stringify(c.pending || {}))), `${c.order}`);
    await 押([...document.querySelectorAll('.bpanel button')].find((x) => x.textContent === 'この隊に委任する'));
    確('委任すれば「帰る」になる', !!釦(new RegExp(`^${名ら[0]}の組\\d+人・帰る`)) || !b.corps.includes(c), 欄().slice(0, 200));
    /* 盤を回して組を戻す（jsdom では刻みが回らないので、ここで回す） */
    await act(async () => { 回す(b, 30, 0.25, () => !b.corps.includes(c)); }); await flush();
    for (const cb of [...rafMap.values()]) { rafMap.clear(); await act(async () => { cb(performance.now() + 16); }); }
    await flush();
    確('預かる隊に戻れば「隊の内」に戻り、預かる隊が選び直される', !b.corps.includes(c) && !!釦(new RegExp(`^${名ら[0]}の組\\d+人・隊の内`)) && 欄().includes(`${P[0].name} の命令`), 欄().slice(0, 200));
    await act(async () => { root.unmount(); }); await flush();
  }

  const 拾う = errs.filter((e) => !/act\(|not wrapped|ReactDOMTestUtils/.test(e));
  if (拾う.length) console.log('\n咎めの書き出し:', 拾う.slice(0, 3));
  console.log(咎.length ? `\n★ ${咎.length}件の咎：${咎.join('／')}` : '\n確かめ：みな通った');
  console.log(`エラー: ${拾う.length ? 拾う.length + '件' : 'なし'}`);
  process.exit(咎.length || 拾う.length ? 1 : 0);
})().catch((e) => { console.log('★ 試しが途中で止まった', e && e.stack); process.exit(1); });
