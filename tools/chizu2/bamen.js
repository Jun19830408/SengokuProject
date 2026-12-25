/* 試しページの場面。盤の地形と、向かい合う二つの軍勢（どちらも采配を委ねた、本物の合戦の仕組みで動く）。値は仮 */
import { setFieldSeed, setFieldKind, layoutField } from "./src/battle/field.js";
import { setBattleMap } from "./src/battle/castleMap.js";
import { makeCorps, placeSquads } from "./src/battle/corps.js";
import { createBattle } from "./src/battle/engine.js";
import { 形を据える } from "./chikei.js";
import 形 from "./katachi.json";

const 野 = () => { setBattleMap(null); setFieldSeed("h19", "k"); setFieldKind("街道"); layoutField(11000, 10, null); };
export const 場面ら = {
  見本二: { 説: "いまのゲームの地形の置き方のまま、描き方を新しくした盤（山と丘は緩くし、木で覆っています）", 据える: 野, 日方: -36, 眺: { x: 4779, y: 2373, 高: 92, 向: -80, 俯: 17.8 },
    P: [[4560, 2150], [4690, 2120], [4830, 2120], [4970, 2150], [4800, 2250]], E: [[4500, 1800], [4660, 1770], [4830, 1760], [4990, 1780], [4760, 1600]] },
  見本三: { 説: "描き方に加えて、森と丘と道の置き方も変えた盤（山と丘は緩くし、木で覆っています）", 据える: () => { 野(); 形を据える(形); }, 日方: -48, 眺: { x: 3830, y: 3400, 高: 92, 向: -92, 俯: 17.8 },
    P: [[3560, 3140], [3690, 3110], [3830, 3110], [3950, 3160], [3760, 3240]], E: [[3520, 2800], [3640, 2760], [3760, 2760], [3650, 2620], [3600, 2480]] },
};
/* 開戦のときに隊の立つ所。山や丘の森の内なら、そこだけ木を伐り開いておく（chikei.js の 設.開け） */
export const 陣の所 = (場) => { const S = 場面ら[場]; return [...S.P, ...S.E].map(([x, y]) => [x, y, 46]); };
export function 軍勢を据える(場) { const S = 場面ら[場], 隊 = (側, 所ら, 向, 色) => 所ら.map(([x, y], i) => { const c = makeCorps(側, { id: `${側}${i}`, name: `${側 === "P" ? "味方" : "敵"} ${"一二三四五"[i]}番隊`, lead: 72 - i * 2, valor: 70 + i, wit: 64, gov: 60, retinue: 0, rost: null }, 300, 800, 78, 72, x, y, 向, 色); placeSquads(c, true); return c; });
  const b = createBattle(隊("P", S.P, -Math.PI / 2, "#2F5D8C"), 隊("E", S.E, Math.PI / 2, "#B0483C"), "P"); b.mode = "field"; b.委ねた = true; for (const c of b.corps) c.auto = true; b.phase = "fight"; return b; }
