/* 出陣前の献言（src/battle/kengen.js）。
   献じ手の選び方（大名を除いて知略のいちばん高い将）と、勝ち目ごとの言葉を確かめる。画面は tests/mikomi.cjs */
const path = require('path'), fs = require('fs'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), out = path.join(ROOT, 'build', 'kengen.cjs');
fs.mkdirSync(path.dirname(out), { recursive: true });
esbuild.buildSync({ stdin: { contents: 'export * from "./src/battle/kengen.js"; export { initState } from "./src/core/state.js"; export { 総大将を定める } from "./src/core/rank.js";', resolveDir: ROOT, loader: 'js' },
  bundle: true, format: 'cjs', outfile: out, loader: { '.jsx': 'jsx' }, logLevel: 'error' });
const A = require(out);
const 咎 = [];
const 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };

console.log('■ 献じ手');
{
  const g = A.initState('takeda'), 将 = (id) => { const x = g.generals.find((y) => y.id === id); if (!x) throw new Error('居ない: ' + id); return x; };
  const 隊 = (x, side = 'P', 他 = {}) => ({ id: x.id, side, gen: { ...x }, ...他 }), 盤 = (...cs) => ({ attacker: 'P', corps: cs });
  const 主 = g.generals.find((x) => x.faction === 'takeda' && x.lord), 家来 = g.generals.filter((x) => x.faction === 'takeda' && !x.lord && !x.captive).sort((a, b) => b.wit - a.wit);
  const 一 = 家来[0], 二 = 家来.find((x) => x.wit < 一.wit), 末 = 家来[家来.length - 1];
  let 手 = A.献じ手を選ぶ(盤(隊(主), 隊(末), 隊(二), 隊(一)), g);
  確('大名が出ていれば、大名を除いて知略のいちばん高い将が献じる', 主.wit > 一.wit && 手.id === 一.id && 手.名 === 一.name && 手.知略 === 一.wit && 手.主在 && !手.大将か, `${主.name}${主.wit}・${一.name}${一.wit} → ${手.名}`);
  手 = A.献じ手を選ぶ(盤(隊(末), 隊(二)), g);
  確('大名が出ていなければ、総大将も含めて知略のいちばん高い将が献じる', 手.id === 二.id && !手.主在, 手.名);
  const 大 = A.総大将を定める(g, [末, 二]); 手 = A.献じ手を選ぶ(盤(隊(大)), g);
  確('総大将ひとりなら、総大将自身が献じる', 手.id === 大.id && 手.大将か, 手.名);
  手 = A.献じ手を選ぶ(盤(隊(末), 隊({ ...将('sessai') }, 'P', { ally: '援軍', allyFaction: 'imagawa' }), 隊(将('motonari'), 'E')), g);
  確('援軍に来た他家の将と、敵の将は入れない', 手.id === 末.id, 手.名);
  手 = A.献じ手を選ぶ(盤(隊(主)), g);
  確('大名ひとりの出陣なら、物見の者が申し上げる', 手.id === null && 手.名 === '物見の者' && 手.知略 === null);
  手 = A.献じ手を選ぶ({ attacker: 'E', map: {}, corps: [{ id: 'gar-x-P', side: 'P', gen: { id: 'gar-x-P', name: '守備隊', wit: 45, lead: 52 } }] }, g);
  確('守備隊だけの城なら、留守居の者が申し上げる', 手.id === null && 手.名 === '留守居の者' && 手.家 === 'takeda');
  手 = A.献じ手を選ぶ({ attacker: 'P', corps: [{ id: 'g1', side: 'P', gen: { id: 'g1', name: '将1', wit: 58, lead: 60 } }] });
  確('帳が無くても落ちない', 手.名 === '物見の者');
  const 主人公 = { id: 'fuun-nushi', name: '某', faction: 'takeda', wit: 99, lead: 50, valor: 50, 風雲の主: true, fief: 3000 }; g.generals.push(主人公); g.風雲 = {};
  手 = A.献じ手を選ぶ(盤(隊(主人公), 隊(末)), g);
  確('風雲の主人公は、献じる側に入れない。率いるのは主人公なので、献じ手は総大将の口をきかない', 手.id === 末.id && 手.風雲 && 手.主在 && !手.大将か, 手.名);
  const o = A.initState('oda'), 信 = ['nobuhide', 'nobunaga'].map((id) => o.generals.find((x) => x.id === id));
  手 = A.献じ手を選ぶ(盤(...信.map((x) => 隊(x))), o);
  確('大名の子が献じるときは「父上」と呼ぶ', 手.id === 'nobunaga' && 手.子か && /^父上、/.test(A.献言({ 手, 場: '野', 勝: 0, 済: 5, 囲: 0, 残: 0.5, 比: 1, 種: [...Array(200).keys()].map(String).find((種) => /^父上|^殿/.test(A.献言({ 手, 場: '野', 勝: 0, 済: 5, 囲: 0, 残: 0.5, 比: 1, 種 }).言)) }).言), 手.名);
  確('知略が並べば総大将、次に統率の高い者', (() => { const s = A.initState('takeda'), x = s.generals.find((y) => y.id === 一.id), y = s.generals.find((z) => z.id === 二.id); y.wit = x.wit; const 将ら = [x, y], T = A.総大将を定める(s, 将ら); return A.献じ手を選ぶ(盤(隊(x), 隊(y)), s).id === T.id && A.献じ手を選ぶ(盤(隊(y), 隊(x)), s).id === T.id; })());
}

console.log('■ 言葉');
{
  const 名も無い = { id: null, 名: '物見の者', 知略: null, 大将か: false, 主在: true, 主: null, 家: 'takeda', 風雲: false };
  const 智 = { ...名も無い, id: 'x', 名: '智の将', 知略: 88 }, 並 = { ...智, 知略: 60 };
  const 種ら = Array.from({ length: 60 }, (_, i) => `種${i}`), 出る = (問) => new Set(種ら.map((種) => A.献言({ 囲: 0, 残: 0.8, 比: 2, 済: 5, ...問, 種 }).言));
  確('五度ためした勝ちの数が、そのまま段になる', [0, 1, 2, 3, 4, 5].every((n) => A.勝ち目の段(n, 5) === n) && A.勝ち目の段(1, 1) === 5 && A.勝ち目の段(0, 0) === 0);
  let 全 = new Set(), 悪 = [], 少 = [], 長 = 0;
  for (const 場 of ['野', '攻', '守']) for (let 勝 = 0; 勝 <= 5; 勝++) for (const 手 of [名も無い, 並, 智, { ...智, 大将か: true, 主在: false }, { ...智, 家: 'imagawa', id: 'sessai', 大将か: true }]) for (const 比 of [0.3, 0.7, 1.5, 3.4, 6, 12]) for (const 残 of [0.5, 0.95]) for (const 囲 of [0, 2]) {
    const S = 出る({ 場, 勝, 手, 比, 残, 囲 }); if (S.size < 2) 少.push([場, 勝].join());
    for (const t of S) { 全.add(t); 長 = Math.max(長, t.length); if (/[{}]|undefined|null|NaN|、、|。。|^、/.test(t) || !/。$/.test(t)) 悪.push(t); }
  }
  確('どの場・どの勝ち目にも言葉があり、差し込みの抜けが無い', 悪.length === 0 && 少.length === 0, `${全.size}通り・いちばん長いもの ${長}字${悪[0] ? '　' + 悪[0] : ''}`);
  確('一息に読める長さに収まる', 長 <= 110, `${長}字`);
  確('勝ち目がいちばん高いとき、「勝算の見込みは高うございます」と申す', ['野', '攻', '守'].every((場) => [...出る({ 場, 勝: 5, 手: 並 })].some((t) => t.startsWith('勝算の見込みは高うございます。'))));
  確('ほかの段では「高うございます」とは申さない', ['野', '攻', '守'].every((場) => [0, 1, 2, 3, 4].every((勝) => [...出る({ 場, 勝, 手: 智 })].every((t) => !/高うございます/.test(t)))));
  確('勝ち目の低い段では、勝てる・落とせる・守りきれるとは申さない', ['野', '攻', '守'].every((場) => [0, 1].every((勝) => [...出る({ 場, 勝, 手: 智 }), ...出る({ 場, 勝, 手: { ...智, 大将か: true } })].every((t) => !/勝てまする|落とせましょう|守りきれまする|お任せくださいませ/.test(t)))));
  const 数字 = { 1: ['二つ', '八分'], 2: ['四分'], 3: ['六分', '四分'], 4: ['八つ', '八分'] };
  確('言葉の中の数は、ためした数のとおり', ['野', '攻', '守'].every((場) => [1, 2, 3, 4].every((勝) => [...出る({ 場, 勝, 手: 並 })].flatMap((t) => t.match(/[一二三四五六七八九]つ(?=ほど|は)|[一二三四六七八九]分(?=の|ど|は)/g) || []).every((x) => 数字[勝].includes(x)))));
  確('兵法の書は、知略七十五以上の将だけが引く', [0, 1, 2, 3, 4, 5].every((勝) => ['野', '攻', '守'].every((場) => [0.3, 1.5, 6, 12].every((比) => [...出る({ 場, 勝, 手: 並, 比 }), ...出る({ 場, 勝, 手: 名も無い, 比 })].every((t) => !/孫子|三略|申します。こたびの算|善の善|百戦/.test(t))))) && [...出る({ 場: '野', 勝: 5, 手: 智 })].some((t) => /孫子/.test(t)));
  確('「五なれば攻めよ」は、兵が五倍以上のときだけ', [...出る({ 場: '攻', 勝: 5, 手: 智, 比: 4.9 })].every((t) => !/五なれば/.test(t)) && [...出る({ 場: '攻', 勝: 5, 手: 智, 比: 5.2 })].some((t) => /兵は城方の五倍/.test(t)) && [...出る({ 場: '攻', 勝: 5, 手: 智, 比: 12 })].some((t) => /十倍を超え/.test(t)));
  確('囲みに移った回があれば、その道も申し上げる', [...出る({ 場: '攻', 勝: 2, 手: 並, 囲: 3 })].some((t) => /囲みに移って/.test(t)) && [...出る({ 場: '攻', 勝: 2, 手: 並, 囲: 0 })].every((t) => !/囲みに移って/.test(t)));
  確('損が重ければ、勝ち目が高くても申し添える', [...出る({ 場: '攻', 勝: 5, 手: 並, 残: 0.6 })].some((t) => /損も軽くは/.test(t)) && [...出る({ 場: '攻', 勝: 5, 手: 並, 残: 0.8 })].every((t) => !/損も軽くは/.test(t)));
  確('書を引いたあとに、もう一つ書を重ねて引かない', [...出る({ 場: '野', 勝: 5, 手: 智, 残: 0.5 }), ...出る({ 場: '攻', 勝: 5, 手: 智, 残: 0.5, 比: 6 })].every((t) => (t.match(/申します|孫子/g) || []).length <= 1) && [...出る({ 場: '野', 勝: 5, 手: 智, 残: 0.5 })].some((t) => /百戦百勝/.test(t)));
  const 総 = [...出る({ 場: '攻', 勝: 5, 手: { ...並, 大将か: true, 主在: false } })];
  確('総大将自身なら「それがしにお任せくださいませ」、僧なら「拙僧」', 総.some((t) => /それがしにお任せ/.test(t)) && [...出る({ 場: '攻', 勝: 5, 手: { ...並, id: 'sessai', 家: 'imagawa', 大将か: true } })].some((t) => /拙僧にお任せ/.test(t)));
  確('大名が陣にいれば「御自ら采を」、いなければ「お指図を」', [...出る({ 場: '野', 勝: 2, 手: 並 })].some((t) => /御自ら采/.test(t)) && [...出る({ 場: '野', 勝: 2, 手: { ...並, 主在: false } })].every((t) => !/御自ら/.test(t)));
  const ゆ = (手, 問) => [...出る({ 場: '野', 手: { ...並, ...手 }, ...問 })];
  確('ゆかりの家と将は、その言葉を口にする', ゆ({ id: 'norikage', 家: 'asakura' }, { 勝: 5 }).some((t) => /犬ともいえ/.test(t)) && ゆ({ 家: 'mori', 主: 'motonari' }, { 勝: 0 }).some((t) => /謀多きは勝ち/.test(t)) && ゆ({ 家: 'hojo' }, { 勝: 4 }).some((t) => /勝って兜の緒を締めよ/.test(t)) && ゆ({ 家: 'takeda' }, { 勝: 5 }).some((t) => /疾きこと風の如く/.test(t)));
  確('毛利元就の言葉は、元就が当主のあいだだけ。知恵の鏡の皮肉は、信長自身は申さない', ゆ({ 家: 'mori', 主: 'takamoto' }, { 勝: 0 }).every((t) => !/謀多きは/.test(t)) && ゆ({ 家: 'oda', id: 'nobunaga' }, { 勝: 0 }).every((t) => !/知恵の鏡/.test(t)) && ゆ({ 家: 'oda' }, { 勝: 0 }).some((t) => /知恵の鏡/.test(t)));
  確('大名の呼び方は、屋形号の家なら御屋形様、公方家は公方様、ほかは殿。寺社と惣国には付けない', A.大名の呼び('imagawa') === '御屋形様' && A.大名の呼び('ashikaga') === '公方様' && A.大名の呼び('oda') === '殿' && A.大名の呼び('honganji') === '' && ゆ({ 家: 'honganji' }, { 勝: 0 }).every((t) => !/殿|様/.test(t)) && ゆ({ 家: 'oda', 風雲: true }, { 勝: 0 }).every((t) => !/殿、/.test(t)));
  確('同じ合戦で同じ回なら、同じ言葉', 種ら.every((種) => { const 問 = { 手: 智, 場: '攻', 勝: 3, 済: 5, 囲: 1, 残: 0.7, 比: 3, 種 }; return A.献言(問).言 === A.献言(問).言; }));
}

console.log(`\nエラー: ${咎.length ? 咎.join(' / ') : 'なし'}`);
process.exit(咎.length ? 1 : 0);
