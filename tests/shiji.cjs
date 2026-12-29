/* 手ずからの指図と、物の効き目（battle/engine.js 手の渡り・渡河の足・水馴れの足、battle/jitsu/watari.js 筋の口・口へ、battle/tousotsu.js 橋を渡る、
   battle/kaname.js 要所を探る・家側か、battle/corps.js 守りの組、battle/field.js 実の足・隊の地）。

   遊ぶ人の申し出は「木々や集落など、本来はリアルに通り抜けられないことによる制限を加えたかったですが…スピードを落とすようにしたいです。
   オブジェクトの効果はちゃんと効いてますか？川も普通にスピードに乗って進みますし、しかも勝手に浅瀬のみを通ろうとします。オブジェクトの
   効果を明確に出してください。また、プレイヤーが指示したらその通りに動くべきで、委任以外ではプレイヤーの指示に基づくようにしてください」
   であった。次を検める。

     一、手ずから指した隊は、森・林・集落・川へも、まっすぐ入って向こうへ着く。橋や瀬へ大きく逸れず、途中で立ち止まらない
     二、平地に比べて、林・森・集落・川で、はっきり遅くなる
     三、道の上を行く隊も、兵の多くが家のあいだにいれば、集落の足になる
     四、瀬の中から岸へ上がる短い指図でも、水の中で立ちつくさない（三戸と浪岡のあいだの盤で起きた）
     五、橋は一組ずつ、順に渡る。待つ組は水の中に立たず、はぐれず、隊はまとまって渡り終える（二俣と乾のあいだの盤で起きた）
     六、要所（橋・瀬・狭い口）は、両の陣を分ける所だけを挙げる。守りの組は四百人までで、親に五百人を残す

   値はすべて仮。見本の元は tests/ba/ */
const path = require('path'), fs = require('fs'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), entry = path.join(ROOT, 'build', 'shiji-entry.js'), out = path.join(ROOT, 'build', 'shiji.cjs');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry, 'export * from "../src/battle/jitsu/michiba.js";\nexport * from "../src/battle/field.js";\nexport * from "../src/battle/corps.js";\nexport * from "../src/battle/kaname.js";\n'
  + 'export { 野の道 } from "../src/battle/route.js";\nexport { createBattle, stepBattle } from "../src/battle/engine.js";\nexport { setBattleMap } from "../src/battle/castleMap.js";\n');
esbuild.buildSync({ entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', outfile: out, loader: { '.jsx': 'jsx', '.json': 'json' }, logLevel: 'error' });
const A = require(out);

const 咎 = [], 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 7; const 賽 = () => { 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; Math.random = 賽;
const 盤 = (名, 兵 = 9000, 隊 = 8) => { A.setBattleMap(null); A.筋書きを解く(); return A.街道の野を組む(JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', 名 + '.json'), 'utf8')), 兵, 隊); };
const 将 = (i, w = 55, L = 60) => ({ id: `g${i}`, name: `将${i}`, lead: L, valor: 60, wit: w, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
const 隊を = (側, i, x, y, 向, 兵) => A.makeCorps(側, 将(i), 400, 兵 - 400, 72, 72, x, y, 向, 側 === 'P' ? '#2F5D8C' : '#B0483C');
const 中央 = (v) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const 戦を = (P, E) => { const b = A.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 1e9; b.weather = '晴'; b.face = 'E'; b.aiClock = 1e9; return b; };
/* 手ずから (x1, y1) を指した一隊を歩かせる。まっすぐの筋からの外れ・着いた刻・止まっていた刻 */
function 歩かせる(x0, y0, x1, y1, 兵 = 1200, 限 = 60, 知 = 55) {
  const W = A.FIELD.w, H = A.FIELD.h, a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), c = 隊を('P', 1, x0, y0, a, 兵), e = 隊を('E', 9, x0 < W / 2 ? W - 80 : 80, y0 < H / 2 ? H - 80 : 80, 0, 300 + 200);
  c.gen.wit = 知; A.placeSquads(c, true); e.auto = false; e.order = '守備'; const b = 戦を([c], [e]); A.issueOrder(b, c, { order: '移動', tx: x1, ty: y1 }); c.auto = false; let 外 = 0, 止 = 0, 止刻 = 0, px = c.x, py = c.y;
  for (let k = 0; k < 限 * 10; k++) { A.stepBattle(b, 0.1); b.aiClock = 1e9; const n = Math.abs(-(c.x - x0) * (y1 - y0) + (c.y - y0) * (x1 - x0)) / L; if (n > 外) 外 = n;
    if (Math.hypot(c.x - px, c.y - py) < 0.2 && Math.hypot(c.x - x1, c.y - y1) > 14) { 止刻 += 0.1; if (止刻 > 止) 止 = 止刻; } else 止刻 = 0; px = c.x; py = c.y; if (Math.hypot(c.x - x1, c.y - y1) < 14) return { 着: b.t, 外, 止, c }; }
  return { 着: null, 外, 止, c };
}

console.log('■ 一・二、まっすぐ進むか、物の中で遅くなるか');
{
  const 記 = { 平地: [], 林: [], 森: [], 集落: [], 川: [] }, 数 = { 平地: 3, 林: 2, 森: 3, 集落: 4, 川: 4 };
  for (const 名 of ['maebashi--fukaya', 'takebeyama--miyazu', 'kannonji--sakamoto', 'sakurao--kuragake', 'kosokabe--aki']) {
    盤(名); const W = A.FIELD.w, H = A.FIELD.h, 取 = Object.fromEntries(Object.keys(記).map((k) => [k, []]));
    for (let k = 0; k < 60000; k++) {
      const L = 400, x0 = 480 + 賽() * (W - 960), y0 = 480 + 賽() * (H - 960), a = 賽() * 6.283, ux = Math.cos(a), uy = Math.sin(a), x1 = x0 + ux * L, y1 = y0 + uy * L; if (x1 < 400 || y1 < 400 || x1 > W - 400 || y1 > H - 400) continue;
      const 地 = {}; let 芯深 = 0, 端水 = false; for (let i = -1; i <= 21; i++) for (const s of [-60, -30, 0, 30, 60]) { const t = A.terrainAt(x0 + ux * L * i / 20 - uy * s, y0 + uy * L * i / 20 + ux * s); 地[t] = (地[t] || 0) + 1; if (t === 'fukami' && !s) { 芯深++; if (i < 6 || i > 14) 端水 = true; } if ((i < 5 || i > 15) && (t === 'fukami' || t === 'ford')) 端水 = true; }
      if (地.deep) continue; const 割 = (...ts) => ts.reduce((v, t) => v + (地[t] || 0), 0) / 115; const g = A.実の場.丈 ? Math.abs(A.実の場.丈(x1, y1) - A.実の場.丈(x0, y0)) / L : 0; if (g > 0.05) continue;
      const 類 = 芯深 && !端水 && 割('plain', 'ta', 'road', 'kusayama', 'ogawa', 'fukami', 'ford', 'bridge') > 0.97 ? '川' : 地.fukami || 地.ford || 地.ogawa ? null : 割('plain', 'road') > 0.97 ? '平地' : 割('wood') > 0.6 && !地.forest ? '林' : 割('forest') > 0.85 ? '森' : 割('village') > 0.5 ? '集落' : null;
      if (!類 || 取[類].length >= 数[類] || 取[類].some((p) => Math.hypot(p[0] - x0, p[1] - y0) < 300)) continue; 取[類].push([x0, y0, x1, y1]); if (Object.entries(取).every(([n, v]) => v.length >= 数[n])) break;
    }
    for (const [類, v] of Object.entries(取)) for (const p of v) 記[類].push({ 名, p: p.map(Math.round), ...歩かせる(...p) });
  }
  const 全 = Object.values(記).flat(), 時 = (k) => 中央(記[k].map((r) => r.着 == null ? 99 : r.着)), 平 = 時('平地');
  console.log('  ' + Object.entries(記).map(([k, v]) => `${k} ${v.length}例 ${時(k).toFixed(1)}秒（平地の${(時(k) / 平).toFixed(1)}倍）`).join('・'));
  確('どの物へ入っても、みな向こうへ着く', 全.every((r) => r.着 != null), 全.filter((r) => r.着 == null).map((r) => r.名 + r.p).join(' / '));
  確('途中で立ち止まらない（二秒より長くは）', 全.every((r) => r.止 <= 2), `いちばん長く ${Math.max(...全.map((r) => r.止)).toFixed(1)}秒`);
  確('指した所へのまっすぐの筋から、大きく逸れない', 中央(記.川.map((r) => r.外)) < 30 && Math.max(...全.map((r) => r.外)) < 130, `川の中央 ${中央(記.川.map((r) => r.外)).toFixed(0)}歩・いちばん大きく ${Math.max(...全.map((r) => r.外)).toFixed(0)}歩`);
  確('林は平地の一.三倍、集落は一.四倍、森は一.九倍、川は一.八倍より長くかかる', 記.平地.length >= 6 && 記.川.length >= 6 && 記.集落.length >= 6 && 記.森.length >= 6 && 時('林') > 平 * 1.3 && 時('集落') > 平 * 1.4 && 時('森') > 平 * 1.9 && 時('川') > 平 * 1.8);
  /* 知略の高い将の隊（もとは、深みを平地の半分の足で渡っていた） */
  盤('maebashi--fukaya'); const 川ら = 記.川.filter((r) => r.名 === 'maebashi--fukaya').slice(0, 3), 智 = 中央(川ら.map((r) => 歩かせる(...r.p, 1200, 60, 99).着 || 99)), 並 = 中央(川ら.map((r) => r.着 || 99));
  確('知略九十九の将の隊も、川では平地よりはっきり遅い', 川ら.length >= 2 && 智 > 平 * 1.5 && 智 <= 並 * 1.05, `平地 ${平.toFixed(1)}秒・知略五十五 ${並.toFixed(1)}秒・知略九十九 ${智.toFixed(1)}秒`);
}

console.log('■ 三、道の上でも、家のあいだを行けば集落の足');
{
  盤('takebeyama--miyazu'); let n = 0, 村 = 0; const 外れ = [], W = A.FIELD.w, H = A.FIELD.h;
  for (let k = 0; k < 60000 && n < 12; k++) { const x = 400 + 賽() * (W - 800), y = 400 + 賽() * (H - 800); if (A.terrainAt(x, y) !== 'road') continue; const c = 隊を('P', 1, x, y, 0, 1200); A.placeSquads(c, true); let 内 = 0, 全 = 0; for (const q of c.squads) { 全 += q.men; if (A.terrainAt(q.x, q.y) === 'village') 内 += q.men; } if (内 < 全 * 0.7) continue; n++; const 地 = A.隊の地(c); if (A.野の足(地) <= A.野の足('village')) 村++; else 外れ.push(地); }
  確('真ん中が道の上でも、兵の多くが家のあいだにいれば、集落の足になる', n >= 5 && 村 === n, `${村}／${n}${外れ.join('・')}`);
}

console.log('■ 四、瀬の中から岸へ上がる');
{ 盤('sannohe--namioka'); const r = 歩かせる(1025.2, 743.8, 750.1, 453.5); 確('水の中で立ちつくさずに、岸へ上がって着く', r.着 != null && r.着 < 30 && r.止 < 2, r.着 == null ? '着かず' : `${r.着.toFixed(1)}秒・止まり ${r.止.toFixed(1)}秒`); }

console.log('■ 五、橋を渡る順番');
{
  盤('futamata--inui', 9000, 6); const x0 = 960, y0 = 2045, x1 = 1410, y1 = 2850, c = 隊を('P', 1, x0, y0, 0.6, 1700), e = 隊を('E', 9, A.FIELD.w - 80, 80, 0, 500); e.order = '守備'; e.auto = false; A.placeSquads(c, true); const b = 戦を([c], [e]), 道 = A.野の道(x0, y0, x1, y1);
  c.order = '移動'; c.auto = true; c.wp = (道 || []).slice(); c.tx = c.wp.length ? c.wp[0].x : x1; c.ty = c.wp.length ? c.wp[0].y : y1; let 済 = null, 深 = 0, 深最 = 0, 迷 = 0;
  for (let t = 0; t < 90 && 済 == null; t += 0.1) { A.stepBattle(b, 0.1); b.aiClock = 1e9; let 向こう = 0, 全 = 0, 水 = 0; for (const q of c.squads) { 全 += q.men; if (q.y > 2400) 向こう += q.men; if (A.terrainAt(q.x, q.y) === 'fukami') 水 += q.men; if (q.橋待ち && q.lost) 迷++; } 深 += 水 / 全 * 0.1; if (水 / 全 > 深最) 深最 = 水 / 全; if (向こう > 全 * 0.9) 済 = t; }
  確('隊の九割が、四十五秒のうちに向こうへ渡る', !!道 && 済 != null && 済 < 45, 済 == null ? '渡り終えず' : `${済.toFixed(0)}秒`);
  確('待つ組は水の中に立たず、はぐれた組にもならない', 深最 < 0.3 && 迷 === 0, `深みにいた割の最大 ${(深最 * 100).toFixed(0)}%・はぐれ ${迷}`);
}

console.log('■ 六、要所と守りの組');
{
  let 判 = 0, 誤 = 0, 有 = 0;
  for (const 名 of ['futamata--inui', 'sannohe--namioka', 'yatsushiro--izumi', 'takebeyama--miyazu', 'odawara--tamanawa', 'maebashi--fukaya', 'sakurao--kuragake', 'shoryuji--tamonyama']) {
    const 場 = 盤(名, 15000, 10), 間 = Math.round(175 * A.fieldScale()), 段厚 = Math.round(78 * A.fieldScale()), W = A.FIELD.w, H = A.FIELD.h, 陣 = A.街道の陣を決める(場, true, 間, 段厚, { 寄: 5, 受: 5 }); if (!陣) continue; const 面 = 陣.面, 横 = 面 === 'E' || 面 === 'W', 遠側 = 面 === 'E' || 面 === 'S', 軸長 = 横 ? W : H;
    const 所 = (側, j) => { const 帯 = 陣.帯[側], 割 = 帯.前 || 0.14, 軸 = 軸長 * ((側 === '寄') === 遠側 ? 1 - 割 : 割), u = 帯.中 + (j - 2) * Math.min(帯.幅 / 5, 間); return 横 ? [軸, u] : [u, 軸]; }, P = [0, 1, 2, 3, 4].map((j) => 隊を('P', j, ...所('寄', j), 0, 1500)), E = [0, 1, 2, 3, 4].map((j) => 隊を('E', 20 + j, ...所('受', j), 0, 1500));
    const b = A.createBattle(P, E, 'P'); b.mode = 'field'; b.phase = 'fight'; b.face = 面; b.myFar = true; for (let i = 0; i < 80 && !(b.要所 && b.要所.済); i++) A.要所を探る(b);
    for (const z of b.要所.一覧) { 有++; for (const [側, 敵] of [['P', 'E'], ['E', 'P']]) { if (!z.家[側]) continue; 判++; const 己側 = A.家側か(z, 側, b.陣[側].x, b.陣[側].y), 敵側 = A.家側か(z, 側, b.陣[敵].x, b.陣[敵].y); if (敵側 || (z.寄 ? !己側 : 己側)) 誤++; } if (z.損 < A.要所の損) 誤++; }
  }
  確('要所は、両の陣を分け、塞げば二百歩より損をさせる所だけ', 有 >= 3 && 誤 === 0, `要所 ${有}・判じ ${判}・誤り ${誤}`);
  盤('maebashi--fukaya'); let 良 = true; const 記 = []; for (const 兵 of [1000, 1500, 3000]) { const c = 隊を('P', 1, 2600, 1500, 0, 兵), e = 隊を('E', 2, 4600, 3000, 0, 1500), b = 戦を([c], [e]), 前 = A.corpsMen(c), z = A.守れる所(b)[0], d = z && A.makeDetachment(b, c, '橋渡河点防衛', { 所: z }); if (!d) { 良 = false; 記.push('出ず'); continue; } const 出 = A.corpsMen(d), 残 = A.corpsMen(c); 記.push(`${前}→守り${出}・親${残}`); if (出 > 450 || 残 < 500 || Math.abs(前 - 出 - 残) > 1) 良 = false; }
  確('守りの組は四百人ほどまでで、親に五百人より多く残す', 良, 記.join('／')); A.筋書きを解く();
}

console.log(咎.length ? `\nエラー: ${咎.join(' / ')}` : '\nエラー: なし'); if (咎.length) process.exit(1);
