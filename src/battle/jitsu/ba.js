/* 場。実際の土地の盤（jitsu.js・toji.js）を、合戦の規則が読む形に直す。

   遊ぶ人の申し出：「関ヶ原と長篠の作り替え、試しページの草木もいずれもお願いします。」
   これまでの関ヶ原と長篠は、山を円で、川を折れ線で写した盤であった。この場は、実際の標高・川筋・街道・
   （合戦の頃に寄せた）森と田から起こす。規則が読むのは次の五つで、絵（chikei_jitsu.js）と同じ元から出す。

     格 … 十歩おきの地の名（battle/field.js 地形格 と同じ形）
     丈 … 均した標高（m）。見映えのために足した細かい襞は、規則では数えない
     坂 … 歩む向きの傾きによる足の割。登るほど遅く、下りは少し速く（六分の下りから一割七分まで一割増し）、それより急な下りは
          また遅くなる（二割の下りで平地と同じ、三割で七割）。登りは、トブラーの歩行の式 exp(−3.5·|傾き＋0.05|) を、平らを一としたもの。
          下りの得は、遊ぶ人の申し出「登りはスピードが落ち下りはスピードが少し上がり」による。もとは「緩い下りは変わらず」としていた
     高低 … 斬り合う二組を結ぶ筋の傾きを、段に直したもの（battle/field.js 高低の段）。一割の坂で一段、二割からは二段
     段 … 采配（battle/ai.js）が登りの費えを見積もる高さ。九十mで一段
     網 … 道さがし（battle/route.js）の升の重さと高さ

   設 … { 田: "ta"|"fukada"（水を落とした田か、水の張った深田か）, 深田（田のうち、川の水の位に近い低い所だけを深田とする。街道ごとの戦場。toji.js 深田を量る）, 深い川: [名]（淵のある川。ほかはどこでも渡れる）,
          峰: [{ 名, x, y, r, 山?, 札? }]（名札のための円）, 開け: [{ x, y, 向, 兵 }]（陣の所。木を伐り開く）, 名: { 川8: "連吾川" }（名の分かる川）,
          季: "秋"|"夏"（田と草の色。toji.js 当時の筆を作る）,
          窓: { x0, y0, w, h }（街道ごとの戦場から切り出す窓。jitsu.js 窓に切る。合戦ごとに広さが違うので、起こした場は控えない）,
           城: 城攻めの盤の縄張り（shirogata.js 城の形。所は、窓を切る前の元の盤で） }
  城攻めの盤では、城山の円（battle/castleMap.js 域）の内の決まりは、これまでの城攻めのままとする：坂の足は一、高みの利は無し、見通しは
  遮られない（山城の坂の遅さは、地の名 sakamichi・surface がすでに表している）。円の縁の外で、土地の決まりへなだらかに移る
   海と湖（街道ごとの戦場にだけある。実.水）の升は deep（深い水）とする。道が水を横切る所は、土橋として道のまま残る

   値はすべて仮。割合や境の値は、その土地の記録によるものではない */
import { 実を起こす, 均す, 橋を拾う } from "./jitsu.js";
import { 当時にする, 深田を量る } from "./toji.js";
import { 城を開く, 城の隔たり } from "./shirogata.js";
import { sm, mix } from "./gl.js";
import { 瀬の節, 深みを置かぬ縁 } from "./se.js";
import { 渡りを作る } from "./watari.js";
import { 格種, 塗り手, TERRAIN } from "../field.js";

const 番 = Object.fromEntries(格種.map((n, i) => [n, i]));
const 升 = 10;                       // 地の名の升（歩）
const 緩 = 0.12, 急 = 0.30;           // 草山・急な斜面とみなす傾き
const 道の帯 = 30, 岸の帯 = 16;       // 道とみなす帯の幅、川の幅に足す両岸の幅（歩）
const 一段m = 90;
const 里の輪 = 45;                   // 集落とみなす、家のまわりの広さ（歩）。家の並ぶあいだの庭・畑・垣まで含めて、ひとつづきの集落にする（もとは二十歩で、家ごとの小さな円の
                                     // 切れ切れになり、集落の中を通っても組の三分の一は「平地」と判じられた）
const 深みの帯 = 15;                 // 川の深みとみなす幅の下限（歩）。十歩の升に塗っても、斜めの川が升の角で切れない幅
const 高低の腕 = 60, 高低の一段 = 0.10;      // 高低を測る腕（二組のまん中から前後へ。歩）と、一段とみなす傾き
const 控え = new Map();              // 元 → 場（同じ合戦を何度始めても、起こすのは一度）

export function 場を起こす(元, 設 = {}) {
  const 前 = 設.窓 ? null : 控え.get(元); if (前) return 前;
  const 起 = 当時にする(実を起こす(元, 設.窓 || null, 設.城 || null)), 実 = 陣を開く(起.城 ? 城を開く(起) : 起, 設.開け || []), { FW, FH, s, gw, gh } = 実, 形 = 実.城 ? 実.城.形 : null, 丈図 = 均す(形 && 形.折 ? 城の段の無い地(実) : 実.内, gw, gh, 6);
  const 引く = (V, x, y) => { const a = x <= 0 ? 0 : x / s, b = y <= 0 ? 0 : y / s, i = a >= gw - 1.001 ? gw - 2 : a | 0, j = b >= gh - 1.001 ? gh - 2 : b | 0, u = Math.min(1, a - i), v = Math.min(1, b - j), o = j * gw + i; return (V[o] * (1 - u) + V[o + 1] * u) * (1 - v) + (V[o + gw] * (1 - u) + V[o + gw + 1] * u) * v; };
  const 丈 = (x, y) => 引く(丈図, x, y), 傾き = (x, y) => Math.hypot(丈(x + 20, y) - 丈(x - 20, y), 丈(x, y + 20) - 丈(x, y - 20)) / 40;

  /* ---- 地の名 ---- */
  const 塗 = 塗り手(升, FW, FH), { gw: w, gh: h, d } = 塗, 田の名 = 番[設.田 || "ta"], 橋ら = 橋を拾う(実), 深 = 設.深田 ? 深田を量る(実) : null;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + 0.5) * 升, y = (j + 0.5) * 升, f = 引く(実.森, x, y) / 255, g = 傾き(x, y);
    d[j * w + i] = f >= 0.55 ? (g >= 急 ? 番.yamamori : 番.forest) : f >= 0.22 ? (g >= 急 ? 番.yamamori : 番.wood)
      : 引く(実.田, x, y) > 128 ? (深 && 引く(深, x, y) > 128 ? 番.fukada : 田の名) : g >= 急 ? 番.kyushamen : g >= 緩 ? 番.kusayama : 番.plain;
  }
  const 点ら = (P) => P.map(([x, y]) => ({ x, y }));
  for (const k of 実.家) 塗.丸({ x: k.x, y: k.y, r: 里の輪 }, 番.village);
  for (const r of 実.道) 塗.帯(点ら(r.節), Math.max(r.幅, 道の帯), 番.road);
  /* 深みを置く筋。城攻めの盤では、城山の円の内（と縁の四十歩）を除いた、切れ切れの走り */
  const 深みの筋 = (P) => { if (!形) return [P]; const 出 = []; let 今 = null; for (const p of P) { if (Math.hypot(p[0] - 形.x, p[1] - 形.y) < 形.域r + 深みを置かぬ縁) { 今 = null; continue; } if (!今) 出.push(今 = []); 今.push(p); } return 出.filter((a) => a.length > 1); };
  /* 川。深みのある川（se.js。街道ごとの戦場と城攻めの盤の、幅十歩以上の川）は、岸の八歩ずつを浅い流れ、芯を深みとし、瀬の所だけ浅瀬に戻す。川どうしの落ち合う所で
     深みが切れないよう、小川・岸・芯・瀬の順に塗る。深みの無い盤（関ヶ原・長篠）は、これまでどおり */
  for (const r of 実.川) {
    const 深 = 設.深い川 && 設.深い川.includes(r.名);
    塗.帯(点ら(r.節), r.幅 + 岸の帯, r.幅 < 10 || (r.深み && !形) ? 番.ogawa : 番.ford);
    if (r.深み && 形) for (const P of 深みの筋(r.節)) 塗.帯(点ら(P), r.幅 + 岸の帯, 番.ogawa);
    if (深) 塗.帯(点ら(r.節), r.幅, 番.deep);
  }
  for (const r of 実.川) if (r.深み) for (const P of 深みの筋(r.節)) 塗.帯(点ら(P), Math.max(r.幅, 深みの帯), 番.fukami);
  for (const g of 実.瀬 || []) 塗.帯(点ら(瀬の節(実.川[g.川], g)), 実.川[g.川].幅 + 岸の帯, 番.ford);
  if (形) for (const b of 橋ら) { const r = b.半 + 14; b.下 = []; for (let j = Math.max(0, Math.floor((b.cy - r) / 升)); j <= Math.min(h - 1, (b.cy + r) / 升); j++) for (let i = Math.max(0, Math.floor((b.cx - r) / 升)); i <= Math.min(w - 1, (b.cx + r) / 升); i++) b.下.push([j * w + i, d[j * w + i]]); }      // 橋を架ける前の地の名（下の 橋を落とす）
  for (const b of 橋ら) 塗.丸({ x: b.cx, y: b.cy, r: b.半 + 14 }, 番.bridge);
  if (実.水) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (引く(実.水, (i + 0.5) * 升, (j + 0.5) * 升) > 127) d[j * w + i] = 番.deep;

  /* 水際。いちばん近い流れの縁までの隔たり（歩）。水の上なら負。八十歩より遠ければ八十とする */
  const 桶 = new Map(), B = 80;
  for (const r of 実.川) for (let n = 0; n + 1 < r.節.length; n++) { const [ax, ay] = r.節[n], [bx, by] = r.節[n + 1], k = Math.floor((ax + bx) / 2 / B) + Math.floor((ay + by) / 2 / B) * 1000; if (!桶.has(k)) 桶.set(k, []); 桶.get(k).push([ax, ay, bx - ax, by - ay, r.幅 / 2]); }
  const 水際 = (x, y) => { if (実.水 && 引く(実.水, x, y) > 127) return -1;      // 海と湖の上
    let 出 = B; const i = Math.floor(x / B), j = Math.floor(y / B); for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) for (const [ax, ay, dx, dy, h] of 桶.get(a + b * 1000) || []) { const L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - h; if (d < 出) 出 = d; } return 出; };

  /* ---- 足と高さ ---- */
  const 坂の割 = (g) => (g > 0 ? Math.max(0.16, Math.exp(-3.5 * g)) : g > -0.17 ? 1 + 0.1 * Math.min(1, -g / 0.06) : Math.max(0.2, 1.1 * Math.exp(3.5 * (g + 0.17))));
  const 土の坂 = (x, y, ux, uy, 半 = 30) => 坂の割((丈(x + ux * 半, y + uy * 半) - 丈(x - ux * 半, y - uy * 半)) / (2 * 半));
  /* 城攻めの盤。城山の円の内なら、坂の足は一。規丈 … 規則の高さ（円の内は、同じ向きの円の縁の高さ。道さがしの網が使う）。
     高 … 高みの利を測る高さ（円の内はどこも同じ。縁の外の三百歩で、土地の高さへ移る） */
  const 芯隔 = 形 ? (x, y) => Math.hypot(x - 形.x, y - 形.y) : null, R = 形 ? 形.域r : 0;
  /* 折れ線の縄張りの城（nawagata.js）。城のまわりの斜面も実際の土地のままなので、円ではなく、堀の外の際で分ける。丈 は、段と堀を除いた土地の高さ */
  const 外れ = 形 && 形.折 ? (x, y) => 城の隔たり(形, x - 形.x, y - 形.y) : null;
  const 坂 = !形 ? 土の坂 : 外れ ? (x, y, ux, uy, 半 = 30) => { const k = sm(0, 40, 外れ(x, y)); return k <= 0 ? 1 : mix(1, 土の坂(x, y, ux, uy, 半), k); } : (x, y, ux, uy, 半 = 30) => { const k = sm(R - 40, R + 60, 芯隔(x, y)); return k <= 0 ? 1 : mix(1, 土の坂(x, y, ux, uy, 半), k); };
  const 規丈 = !形 || 外れ ? 丈 : (x, y) => { const d = 芯隔(x, y); if (d >= R) return 丈(x, y); const a = d > 1 ? (x - 形.x) / d : 0, b = d > 1 ? (y - 形.y) / d : 1; return 丈(形.x + a * R, 形.y + b * R); };
  const 縁の丈 = 形 && !外れ ? (() => { let 和 = 0; for (let k = 0; k < 32; k++) { const a = k / 32 * 6.28319; 和 += 丈(形.x + Math.cos(a) * (R + 150), 形.y + Math.sin(a) * (R + 150)); } return 和 / 32; })() : 0;
  const 高 = !形 || 外れ ? 丈 : (x, y) => { const d = 芯隔(x, y); return d <= R ? 縁の丈 : mix(縁の丈, 丈(x, y), sm(R, R + 300, d)); };
  /* 高低（段）。a が b より高ければ正。二組のまん中から、二組を結ぶ筋の前後 高低の腕 歩の高さの差で測る */
  const 高低 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by, L = Math.hypot(dx, dy); if (L < 0.5) return 0; const 半 = Math.max(高低の腕, L / 2), ux = dx / L * 半, uy = dy / L * 半, mx = (ax + bx) / 2, my = (ay + by) / 2, 段 = (高(mx + ux, my + uy) - 高(mx - ux, my - uy)) / (2 * 半) / 高低の一段; return 段 > 2 ? 2 : 段 < -2 ? -2 : 段; };
  /* 見通し。目の高さ三mどうしを結ぶ線が、地に遮られるか */
  const 遮るか = (x1, y1, x2, y2) => { if (形 && (外れ ? 外れ(x1, y1) < 0 || 外れ(x2, y2) < 0 : 芯隔(x1, y1) < R || 芯隔(x2, y2) < R)) return false; const D = Math.hypot(x2 - x1, y2 - y1), n = Math.min(40, Math.ceil(D / 40)), a = 丈(x1, y1) + 3, b = 丈(x2, y2) + 3; for (let k = 1; k < n; k++) { const t = k / n; if (丈(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t) > a + (b - a) * t) return true; } return false; };

  const 場 = { 元, 設, 実, 橋ら, 格: { ce: 升, w, h, d }, 丈, 傾き, 坂, 坂の割, 水際, 遮るか, 段: (x, y) => 高(x, y) / 一段m, 高低, 規丈,
    /* その所の地の名（格の升）が、流れか、水か、橋か。城山の坂（battle/castleMap.js castleTerrainAt）が、川の通る所だけを土地に譲るために見る */
    海: !!実.水,      // 海か湖のある盤か（battle/engine.js 海を回る）
    流れか: (x, y) => { const k = d[Math.max(0, Math.min(h - 1, (y / 升) | 0)) * w + Math.max(0, Math.min(w - 1, (x / 升) | 0))]; return k === 番.ogawa || k === 番.ford || k === 番.deep || k === 番.bridge || k === 番.fukami; },
    淵か: (x, y) => d[Math.max(0, Math.min(h - 1, (y / 升) | 0)) * w + Math.max(0, Math.min(w - 1, (x / 升) | 0))] === 番.deep,
    深みか: (x, y) => d[Math.max(0, Math.min(h - 1, (y / 升) | 0)) * w + Math.max(0, Math.min(w - 1, (x / 升) | 0))] === 番.fukami,
    引く, 網: (歩, 費) => 網を量る(場, 歩, 費), 並び: 並びを作る(実, 橋ら, 設) };
  /* 城攻めの盤の橋（field.js 橋を落とす・仮橋を架ける）。城方が落とすのは、寄せ手が実際に通る橋（所。data/otosu.js）。所 を渡さなければ、寄せ手の来る側で
     城にいちばん近い、街道の橋とする。落ちれば、そこも川の深みか、浅い流れになる。
     夜のうちに寄せ手が仮橋を架けると、もとどおり橋になる。絵の側は 実.落橋（{ 橋, 仮 }）を見る */
  if (形) {
    場.橋を落とす = (所 = null) => { const b = 所 ? 橋ら.filter((q) => Math.hypot(q.cx - 所.x, q.cy - 所.y) < 60).sort((p, q) => Math.hypot(p.cx - 所.x, p.cy - 所.y) - Math.hypot(q.cx - 所.x, q.cy - 所.y))[0]
        : 橋ら.filter((q) => q.長 >= 2.2 && q.半 >= 6 && q.cy > 形.y && Math.abs(q.cx - 形.x) < 2800 && 芯隔(q.cx, q.cy) > R - 100).sort((p, q) => 芯隔(p.cx, p.cy) - 芯隔(q.cx, q.cy))[0]; if (!b || 実.落橋) return null;
      b.上 = b.下.map(([k]) => [k, d[k]]); for (const [k, v] of b.下) if (d[k] === 番.bridge) d[k] = v; 橋ら.splice(橋ら.indexOf(b), 1); 実.落橋 = { 橋: b, 仮: false }; 場.渡り = 渡りを作る(場, 橋ら, 実.瀬); return [Math.round(b.cx - b.半), Math.round(b.cx + b.半)]; };
    場.仮橋を架ける = () => { const L = 実.落橋; if (!L || L.仮) return; for (const [k, v] of L.橋.上) d[k] = v; 橋ら.push(L.橋); L.仮 = true; 場.渡り = 渡りを作る(場, 橋ら, 実.瀬); };
  }
  場.渡り = 渡りを作る(場, 橋ら, 実.瀬);
  if (!設.窓) 控え.set(元, 場);
  return 場;
}

/* 盤の高さから、折れ線の城の堀と曲輪の段だけを除いたもの */
function 城の段の無い地(実) {
  const { 内, gw, gh, s, 城 } = 実, { 形 } = 城, V = Float32Array.from(内), 余 = 24, 下 = Math.max(形.外[1], 形.出城 ? 形.出城.y + 形.出城.hh + 40 + 形.出城.堀 : 0);
  for (let j = Math.max(0, Math.floor((形.y - 形.外[1] - 余) / s)); j <= Math.min(gh - 1, (形.y + 下 + 余) / s); j++) for (let i = Math.max(0, Math.floor((形.x - 形.外[0] - 余) / s)); i <= Math.min(gw - 1, (形.x + 形.外[0] + 余) / s); i++) if (城の隔たり(形, i * s - 形.x, j * s - 形.y) < 9) V[j * gw + i] = 城.地丈(i * s, j * s);
  return V;
}

/* 陣の所の木を伐り開く。開け … { x, y, 向, 兵 }（隊の前列の中ほど・向き・兵の数）か、{ 線: [x0, y0, x1, y1], 幅 }（柵）の並び。隊の広がり（横陣で、半幅が兵の数の
   平方根の一.三六倍、奥が一.九七倍）に十四歩の余りを足した四角の内を開き、縁の十六歩でもとの森へ戻す。伐り残しの木は絵の側で
   まばらに立てる（chikei_jitsu.js） */
function 陣を開く(実, 開け) {
  const { gw, gh, s, 森, 柴 } = 実;
  for (const { x, y, 向, 兵, 線, 幅 } of 開け) {
    /* 柵の線。線から 幅 の内を開く */
    if (線) { const [ax, ay, bx, by] = 線, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, R = 幅 + 16; for (let j = Math.max(0, Math.floor((Math.min(ay, by) - R) / s)); j <= Math.min(gh - 1, (Math.max(ay, by) + R) / s); j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - R) / s)); i <= Math.min(gw - 1, (Math.max(ax, bx) + R) / s); i++) { const t = Math.max(0, Math.min(1, ((i * s - ax) * dx + (j * s - ay) * dy) / L)), 外 = Math.hypot(i * s - ax - dx * t, j * s - ay - dy * t) - 幅; if (外 >= 16) continue; const o = j * gw + i, k = Math.max(0, 外) / 16; 森[o] = 森[o] * k; if (柴) 柴[o] = Math.min(柴[o], 40 + 215 * k); } continue; }
    const 根 = Math.sqrt(兵), 半 = 根 * 1.36 + 14, 奥 = 根 * 1.97 + 14, ux = Math.cos(向), uy = Math.sin(向), R = Math.hypot(半, 奥) + 16;
    for (let j = Math.max(0, Math.floor((y - R) / s)); j <= Math.min(gh - 1, (y + R) / s); j++) for (let i = Math.max(0, Math.floor((x - R) / s)); i <= Math.min(gw - 1, (x + R) / s); i++) {
      const dx = i * s - x, dy = j * s - y, f = dx * ux + dy * uy, w = Math.abs(dy * ux - dx * uy), 外 = Math.max(w - 半, f - 14, -f - 奥, 0); if (外 >= 16) continue;
      const o = j * gw + i, k = 外 / 16; 森[o] = 森[o] * k; if (柴) 柴[o] = Math.min(柴[o], 60 + 195 * k);
    }
  }
  return 実;
}

/* 道さがしの升。重 … 升の内の十六か所の「通りにくさ」の平均（道か橋が通る升は、道の重さ）、丈 … 升の芯の高さ、淵 … 十六か所のうち深い水の数。
   川に深みのある盤（watari.js）では、重 は深みを除いた平均、重込 は深みも含めた平均、深み … 升に深みが掛かるか */
function 網を量る(場, 歩, 費) {
  const { 格, 実: { FW, FH } } = 場, w = Math.ceil(FW / 歩), h = Math.ceil(FH / 歩), 重 = new Float32Array(w * h), 高 = new Float32Array(w * h), 淵 = new Uint8Array(w * h), 重さ = 格種.map((n) => 費(n)), 渡 = !!場.渡り, 重込 = 渡 ? new Float32Array(w * h) : null, 深み = 渡 ? new Uint8Array(w * h) : null;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let 和 = 0, 道 = 0, 深 = 0, 渉 = 0;
    for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const k = 格.d[Math.min(格.h - 1, ((j + (b + 0.5) / 4) * 歩 / 格.ce) | 0) * 格.w + Math.min(格.w - 1, ((i + (a + 0.5) / 4) * 歩 / 格.ce) | 0)]; 和 += 重さ[k]; if (k === 番.road || k === 番.bridge) 道++; if (k === 番.deep) 深++; if (k === 番.fukami) 渉++; }
    if (渡) { 重込[j * w + i] = 和 / 16; 和 = 渉 === 16 ? 重さ[番.ogawa] * 16 : (和 - 渉 * 重さ[番.fukami]) * 16 / (16 - 渉); }
    重[j * w + i] = 道 >= 4 && !深 ? 重さ[番.road] : 和 / 16; 高[j * w + i] = 場.規丈((i + 0.5) * 歩, (j + 0.5) * 歩); 淵[j * w + i] = 深;
  }
  if (渡) for (let q = 0; q < 格.h; q++) for (let p = 0; p < 格.w; p++) if (格.d[q * 格.w + p] === 番.fukami) for (const b of [q * 格.ce, (q + 1) * 格.ce - 1]) for (const a of [p * 格.ce, (p + 1) * 格.ce - 1]) { const i = (a / 歩) | 0, j = (b / 歩) | 0; if (i < w && j < h) 深み[j * w + i] = 1; }
  return { w, h, 重, 高, 淵, ...(渡 ? { 重込, 深み } : {}) };
}

/* 並び。円や折れ線でしか地物を見ない所（名札、伏せる所を探す目、背中越しの眺め）へ渡す、代わりの形 */
function 並びを作る(実, 橋ら, 設) {
  const 峰 = 設.峰 || [], 川の名 = (n) => (設.名 && 設.名[n]) || (/^川[0-9]/.test(n) ? "" : n);     // 番号だけの川と村には、名を付けない
  return {
    村: 実.村.map((v) => ({ 名: v.名 && !/^村[0-9]/.test(v.名) ? v.名 : "", x: v.x, y: v.y, r: v.r, 札: !!v.名 && !/^村[0-9]/.test(v.名) })),
    丘: 峰.filter((o) => !o.山), 山: 峰.filter((o) => o.山),
    森: 円で覆う(実, 0.55, 1.01), 林: 円で覆う(実, 0.22, 0.55),
    道: 実.道.map((r) => ({ 名: r.名, 幅: r.幅, 節: r.節.map(([x, y]) => ({ x, y })) })),
    川: 実.川.map((r) => ({ 名: 川の名(r.名), 幅: r.幅, 浅: true, 節: r.節.map(([x, y]) => ({ x, y })), 渡し: 橋ら.filter((b) => r.節.some(([x, y]) => Math.hypot(x - b.cx, y - b.cy) < 24)).map((b) => ({ x: b.cx, y: b.cy, r: b.半 + 14, 種: "橋" })) })),
  };
}
/* 森の濃さが 下〜上 の所を、重なりの少ない円で覆う（円の半径は三十〜百六十歩） */
function 円で覆う(実, 下, 上) {
  const { gw, gh, s, 森 } = 実, 間 = 3, w = Math.floor(gw / 間), h = Math.floor(gh / 間), g = s * 間, 距 = new Float32Array(w * h), 斜 = g * Math.SQRT2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const f = 森[j * 間 * gw + i * 間] / 255; 距[j * w + i] = f >= 下 && f < 上 ? 1e9 : 0; }
  const 見 = (o, p, k) => { if (距[p] + k < 距[o]) 距[o] = 距[p] + k; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; if (!距[o]) continue; if (!i || !j) { 距[o] = g; continue; } 見(o, o - 1, g); 見(o, o - w, g); 見(o, o - w - 1, 斜); if (i < w - 1) 見(o, o - w + 1, 斜); }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const o = j * w + i; if (!距[o]) continue; if (i === w - 1 || j === h - 1) { 距[o] = Math.min(距[o], g); continue; } 見(o, o + 1, g); 見(o, o + w, g); 見(o, o + w + 1, 斜); if (i) 見(o, o + w - 1, 斜); }
  const 候 = []; for (let o = 0; o < 距.length; o++) if (距[o] >= 30) 候.push(o); 候.sort((a, b) => Math.min(160, 距[b]) - Math.min(160, 距[a]) || a - b);
  const 出 = [], 桶 = new Map(), B = 180; for (const o of 候) { const x = (o % w + 0.5) * g, y = (((o / w) | 0) + 0.5) * g, r = Math.min(160, 距[o]), bi = (x / B) | 0, bj = (y / B) | 0; let 良 = true; for (let j = bj - 1; j <= bj + 1 && 良; j++) for (let i = bi - 1; i <= bi + 1 && 良; i++) for (const c of 桶.get(i + j * 1000) || []) if (Math.hypot(c.x - x, c.y - y) < Math.max(c.r, r) * 0.95) { 良 = false; break; } if (!良) continue; const c = { x: Math.round(x), y: Math.round(y), r: Math.round(r) }; 出.push(c); const k = bi + bj * 1000; if (!桶.has(k)) 桶.set(k, []); 桶.get(k).push(c); }
  return 出;
}

/* 元のデータの出典。合戦を選ぶ画面（ui/KassenScreen.jsx）に示す。推しはかった所と、おおよその所も併せて書く */
export const 実の出典 = "標高 SRTM・GMTED2010（U.S. Geological Survey。AWS Terrain Tiles より）　森 © ESA WorldCover project 2021, Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium（CC BY 4.0。この今の森を元に、合戦の頃の林・草山・松・田を推しはかって置き換えた。当時の記録によるものではない）　川筋・街道・村・陣の所は、おおよその位置";
