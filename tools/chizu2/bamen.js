/* 試しページの場面。見本二・三は、盤の地形と、向かい合う二つの軍勢（どちらも采配を委ねた、本物の合戦の仕組みで動く）。値は仮。
   関ヶ原は、実際の標高・川筋・街道から起こした盤に、両軍の六十三隊を布陣させたもの。草木は今の森から合戦の頃を推しはかって置き換える（toji.js）。いまの規則はこの地形の上を歩けないので、布陣したまま動かさない */
import { FIELD, FORESTS, WOODS, HILLS, MOUNTAINS, RIVERS, MARSH, ROADS, VILLAGES, setFieldSeed, setFieldKind, layoutField } from "./src/battle/field.js";
import { setBattleMap } from "./src/battle/castleMap.js";
import { makeCorps, placeSquads } from "./src/battle/corps.js";
import { createBattle } from "./src/battle/engine.js";
import { 合戦を仕立てる } from "./src/battle/kassen.js";
import { 盤を量る, 形を据える } from "./chikei.js";
import { 実の盤を量る } from "./src/battle/jitsu/chikei_jitsu.js";
import { 実を起こす } from "./src/battle/jitsu/jitsu.js";
import { 当時にする, 当時の筆を作る } from "./src/battle/jitsu/toji.js";
import 形 from "./katachi.json";
import 関ヶ原の元 from "./sekigahara.json";

const 野 = () => { setBattleMap(null); setFieldSeed("h19", "k"); setFieldKind("街道"); layoutField(11000, 10, null); };
export const 場面ら = {
  見本二: { 説: "いまのゲームの地形の置き方のまま、描き方を新しくした盤（山と丘は緩くし、木で覆っています）", 据える: 野, 描: { 日方: -36 }, 眺: { x: 4779, y: 2373, 高: 92, 向: -80, 俯: 17.8 },
    P: [[4560, 2150], [4690, 2120], [4830, 2120], [4970, 2150], [4800, 2250]], E: [[4500, 1800], [4660, 1770], [4830, 1760], [4990, 1780], [4760, 1600]] },
  見本三: { 説: "描き方に加えて、森と丘と道の置き方も変えた盤（山と丘は緩くし、木で覆っています）", 据える: () => { 野(); 形を据える(形); }, 描: { 日方: -48 }, 眺: { x: 3830, y: 3400, 高: 92, 向: -92, 俯: 17.8 },
    P: [[3560, 3140], [3690, 3110], [3830, 3110], [3950, 3160], [3760, 3240]], E: [[3520, 2800], [3640, 2760], [3760, 2760], [3650, 2620], [3600, 2480]] },
  関ヶ原: { 説: "実際の標高から起こした関ヶ原（東西9.9キロ・南北6.5キロ）。草木は、合戦の頃を推しはかったものです。両軍は布陣したままで、戦いません",
    出典: "標高 SRTM・GMTED2010（U.S. Geological Survey。AWS Terrain Tiles より）　森 © ESA WorldCover project 2021, Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium（CC BY 4.0。この今の森を元に、合戦の頃の林・草山・松・田を推しはかって置き換えた。当時の記録によるものではない）　川筋・街道・村・陣の所は、おおよその位置", 実: 関ヶ原の元, 描: { 日方: 28, 日高: 36, 霞: 9000, 筆: 当時の筆を作る("秋"), 間引き: 2, 木明: 0.92, 木遠: 1200, 木残: 0.03 }, 軽描: { 木遠: 800 }, 兵間: [800, 1600, 3000, 5500], 遠: 30000, 遠さ限り: 9000, 測: { x: 2500, y: 2300, 向: -120, 俯: 16, 遠: 900 }, 測引き: 3500, 霞ませ: (遠) => 9000 * Math.max(1, 遠 / 2600), 眺: { x: 8370, y: 1644, 高: 35, 向: 121, 俯: -3, 画角: 44 } },
};
/* 盤を量る。陣の所が山や丘の森の内なら、そこだけ木を伐り開いておく（設.開け） */
export function 場を開く(場) { const S = 場面ら[場]; if (!S.実) { S.据える(); return { 盤: 盤を量る({ 開け: [...S.P, ...S.E].map(([x, y]) => [x, y, 46]) }), b: 軍勢を据える(場) }; }
  const 実 = 当時にする(実を起こす(S.実)), b = 布陣を据える(S.実), 森か = (x, y) => 実.森[Math.min(実.gh - 1, Math.max(0, Math.round(y / 実.s))) * 実.gw + Math.min(実.gw - 1, Math.max(0, Math.round(x / 実.s)))] > 90, 開け = []; for (const c of b.corps) for (const q of c.squads) if (森か(q.x, q.y)) 開け.push([q.x, q.y, 20]);
  return { 盤: 実の盤を量る(実, { 開け }), b }; }
export function 軍勢を据える(場) { const S = 場面ら[場], 隊 = (側, 所ら, 向, 色) => 所ら.map(([x, y], i) => { const c = makeCorps(側, { id: `${側}${i}`, name: `${側 === "P" ? "味方" : "敵"} ${"一二三四五"[i]}番隊`, lead: 72 - i * 2, valor: 70 + i, wit: 64, gov: 60, retinue: 0, rost: null }, 300, 800, 78, 72, x, y, 向, 色); placeSquads(c, true); return c; });
  const b = createBattle(隊("P", S.P, -Math.PI / 2, "#2F5D8C"), 隊("E", S.E, Math.PI / 2, "#B0483C"), "P"); b.mode = "field"; b.委ねた = true; for (const c of b.corps) c.auto = true; b.phase = "fight"; return b; }
/* 関ヶ原の両軍を、書き付けの陣の所へ据える。いまの盤の山・森・川の並びは空にして、広さだけを実際の盤に合わせる（札の大きさを決めるのに使う） */
function 布陣を据える(元) { const { b } = 合戦を仕立てる("sekigahara", "西"); FIELD.w = 元.FW; FIELD.h = 元.FH; for (const L of [FORESTS, WOODS, HILLS, MOUNTAINS, RIVERS, MARSH, ROADS, VILLAGES]) L.length = 0;
  for (const c of b.corps) { const p = 元.陣[c.name]; if (!p) throw new Error("陣の所が無い: " + c.name); const dx = p[0] - c.x, dy = p[1] - c.y; c.x += dx; c.y += dy; if (c.ox != null) { c.ox += dx; c.oy += dy; } for (const q of c.squads) { q.x += dx; q.y += dy; if (q.gx != null) { q.gx += dx; q.gy += dy; } if (q.tx != null) { q.tx += dx; q.ty += dy; } } } b.phase = "fight"; b.動かず = true; return b; }
