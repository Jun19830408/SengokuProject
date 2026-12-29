/* 城攻めの盤を、城ごとの実際の土地に据える。

   遊ぶ人の申し出：「城攻めのマップは今までと変わりがありません。こちらも合戦モード同様、リアルに作り変えていきたいです。」

   城ごとに、土地の元（9000 歩 × 7800 歩。街道ごとの戦場と同じ形。tools/chizu2/shiro.cjs が作る）がある。本体には入れず、街道の戦場と
   同じ置き場の ba/s_<城の id>.json に置いて、城攻めのたびに一つだけ取り寄せる（michiba.js 場を取り寄せる）。取り寄せられないときは、
   これまでどおりの野を敷く（battle/castleMap.js 広い盤に据える）。

     一歩は五十センチ … 城の縄張りは、五十人の列が動ける広さに描いてあって、実際の城より大きい。土地のほうを二倍に引き延ばして、城が山に載るようにした
     盤の下 … かならず寄せ手の来る側。実際のどの方角を下にするかは、土地の形から城ごとに選んである（元.城.回。data/shiro_muki.js）
     窓 … 城の大きさに合わせて、元の上と下を切り落とす

   castleMap.js は、このファイルを読み込まない（読み込むと、盤の部品どうしが輪になる）。画面（ui/MapScreen.jsx）が、城の野を組む を渡す。
   値はすべて仮 */
import { 筋書きの野を組む, 格種 } from "../field.js";
import { 場を起こす } from "./ba.js";
import { 城の形, 城の隔たり } from "./shirogata.js";
import { 門先のv } from "./nawagata.js";
import { 軸から } from "../kuruwa.js";
import { clamp } from "./gl.js";

export const 城の場の名 = (id) => (id ? `s_${id}` : null);

/* 城の北に五百六十歩、城山の円の南に三千〜四千歩（これまでの盤と同じくらい）の野を残す。y0 は三百の倍数（どの層の升目にも重なる） */
export function 城の窓(元, 域r) {
  const 刻 = 300, y0 = clamp(Math.floor((元.城.y - 域r - 560) / 刻) * 刻, 0, 元.FH - 刻), cy = 元.城.y - y0, 南 = clamp(6150 - 2 * 域r, 3000, 4000);
  return { x0: 0, y0, w: 元.FW, h: Math.min(元.FH - y0, Math.ceil((cy + 域r + 南) / 刻) * 刻) };
}

/* 縄張り m（castleMap.js buildCastleMap。旧 と 堀外 まで決めたもの）を、土地の元に据える。返すものは m.実の地 になる：
   { 場, 芯: [x, y], 口（寄せ手の街道が盤の下の縁を横切る x）, 寄せ手の席, 後詰の席, 前構えの席, 付城の所 } */
export function 城の野を組む(m, 元の, 域r, 開き口, 設 = {}) {
  const ず = m.折 && m.折.縄.芯, 元 = ず ? { ...元の, 城: { ...元の.城, x: 元の.城.x + ず[0], y: 元の.城.y + ず[1] } } : 元の;      // 実際の縄張りの城は、縄のまん中を城の芯にする（data/nawabari.js）
  const 窓 = 城の窓(元, 域r), 形 = 城の形({ ...m, cx: 元.城.x, cy: 元.城.y, 域: { r: 域r } }, 開き口), 芯 = [元.城.x - 窓.x0, 元.城.y - 窓.y0]; let 場 = null;
  筋書きの野を組む({ w: 窓.w, h: 窓.h, 升: 10, 尺: m.旧.w / 1080, 実: () => (場 = 場を起こす(元, { 田: "ta", 季: "秋", ...設, 窓, 城: 形 })) });
  /* 大手の門の先（土橋の外）から、水を渡らずに行ける所 */
  const 大手 = 形.層[0].門.find((g) => (形.折 ? g.元.大手 : g.face === "S")) || 形.層[0].門[0], 前 = 形.折 ? 軸から(大手.軸, 大手.開, 門先のv(形, 大手) + 60) : { x: 大手.face === "S" || 大手.face === "N" ? 大手.開 : 0, y: 形.外[1] + 60 }, 陸 = 陸続き(場, 芯[0] + 前.x, 芯[1] + 前.y);
  const 地 = { 場, 芯, 口: 下の口(場.実) }, 所 = (x, y, 半, 可, 限) => 置ける所(場, 陸, x, y, 半, 可, 限), 離れ = (席, a, b, w, h) => 席.every((s) => Math.abs(s.x - a) >= w || Math.abs(s.y - b) >= h), 向けて = (p) => ({ ...p, f: Math.atan2(芯[1] - p.y, 芯[0] - p.x) });

  /* 寄せ手の陣（castleMap.js 寄せ手の陣 と同じ並び。総大将が後ろのまん中、ほかの将はその前の段）。水・急な斜面・森・村を避けて、近い所へずらす */
  const 並びの控え = new Map(); 地.寄せ手の席 = (_, i, n) => { let 席 = 並びの控え.get(n); if (!席) { 席 = []; const 列 = clamp(n - 1, 1, 6), 段数 = Math.ceil(Math.max(0, n - 1) / 列), 半幅 = 列 * 145 + 300, W = 窓.w, H = 窓.h, x中 = clamp(地.口, 半幅, W - 半幅);
      for (let k = 0; k < n; k++) { let 段 = 段数, 横 = 0; if (k) { const j = k - 1; 段 = Math.floor(j / 列); 横 = j - 段 * 列 - (Math.min(列, n - 1 - 段 * 列) - 1) / 2; } const x = x中 + 横 * 290, y = H - 230 - (段数 - 段) * 220, 外か = (a, b) => b > 芯[1] + 域r * 0.5 && Math.hypot(a - 芯[0], b - 芯[1]) > 域r + 420;
        席.push(所(x, y, 95, (a, b) => 外か(a, b) && 離れ(席, a, b, 250, 185), 2600) || 所(x, y, 40, (a, b) => 離れ(席, a, b, 200, 150), 4000) || { x, y }); } 並びの控え.set(n, 席); } return 向けて(席[Math.min(i, 席.length - 1)]); };

  /* 後詰の口（castleMap.js 後詰の口 と同じく、角 の向きの盤の端から。前の列は四隊まで）。海や湖の向き、渡れない水の向こう、隊の数ぶんの席が
     取れない向きなら、近い向きへ振る。席は、隊の数ぶんをひとまとめに決める（一隊ずつ決めると、別の向きへ振った席どうしが重なった） */
  let 後控 = null; 地.後詰の席 = (_, 角, i, n, 敵ら, 長, 外か) => { if (!(後控 && 後控.角 === 角 && 後控.n === n && (後控.敵ら === 敵ら || !(後控.敵ら.length + 敵ら.length)))) 後控 = { 角, n, 敵ら, 席: 後詰を並べる(角, n, 敵ら, 長, 外か) }; const p = 後控.席[i]; return 向けて(p || 所(芯[0], 窓.h - 300, 60, 外か, 5000) || { x: 芯[0], y: 窓.h - 200 }); };
  const 後詰を並べる = (角, n, 敵ら, 長, 外か) => { const 列 = clamp(n, 1, 4), 段数 = Math.ceil(n / 列); let 多 = []; for (const 広 of [true, false]) for (const 振 of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1]) { const a = 角 + 振, ux = Math.cos(a), uy = Math.sin(a), 端 = 振 ? 盤の端(窓, 芯, ux, uy) : 長, 席 = []; for (let k = 0; k < n; k++) { const 段 = Math.floor(k / 列), 横 = k - 段 * 列 - (Math.min(列, n - 段 * 列) - 1) / 2, d = Math.max(域r + 260, 端 - (段数 - 1 - 段) * 210), p = 所(芯[0] + ux * d - uy * 横 * 270, 芯[1] + uy * d + ux * 横 * 270, 95, (x, y) => (!広 || 陸.広(x, y)) && 外か(x, y) && 離れ(席, x, y, 230, 170) && !敵ら.some((o) => Math.hypot(o.x - x, o.y - y) < 260), 900); if (!p) break; 席.push(p); } if (席.length >= n) return 席; if (席.length > 多.length) 多 = 席; }
    return 多; };

  /* 城の前に構える後詰の席（castleMap.js 前構えの所）。割り付けの所 理想(j) から、堀の外で、ほかの隊から離れた、いちばん近い所。城の外を向く */
  const 前の控え = new Map(); 地.前構えの席 = (_, i, n, 理想) => { let 席 = 前の控え.get(n); if (!席) { 席 = []; for (let j = 0; j < n; j++) { const p = 理想(j), 良 = (a, b) => 城の隔たり(形, a - 芯[0], b - 芯[1]) > 90 && 離れ(席, a, b, 230, 170); 席.push(所(p.x, p.y, 80, 良, 1500) || 所(p.x, p.y, 30, 良, 3000) || p); } 前の控え.set(n, 席); } const p = 席[Math.min(i, 席.length - 1)]; return { ...p, f: Math.atan2(p.y - 芯[1], p.x - 芯[0]) }; };

  /* 付城の所。城山の下で、四角の内（半幅 hw・半高 hh）が乾いて平らな、いちばん近い所。険しい土地しか無い城では、傾きと林には目をつぶる（銭を払って
     築いた付城が、立たずに終わらないように）。済 … もう決めた付城の芯 */
  地.付城の所 = (x, y, hw, hh, 済, 外か) => { for (const [限り, 緩] of [[0.2, false], [0.32, false], [0.5, false], [0.5, true], [0.9, true], [9, true]]) for (let r = 0; r <= 1700; r += 50) { const n = r ? Math.max(8, Math.round(r / 22)) : 1; for (let k = 0; k < n; k++) { const t = 1.5708 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / n * 6.28319, a = x + Math.cos(t) * r, b = y + Math.sin(t) * r; if (b < 芯[1] + 域r * 0.4 || a - hw < 90 || a + hw > 窓.w - 90 || b + hh > 窓.h - 420 || 済.some(([p, q]) => Math.abs(p - a) < hw * 2 + 40 && Math.abs(q - b) < hh * 2 + 20)) continue; let 良 = true, 低 = 1e9, 高 = -1e9; for (let j = 0; j <= 4 && 良; j++) for (let i = 0; i <= 6; i++) { const p = a - hw + hw * i / 3, q = b - hh + hh * j / 2; if (!外か(p, q) || !陸.良(p, q, 緩)) { 良 = false; break; } const h = 場.丈(p, q); if (h < 低) 低 = h; if (h > 高) 高 = h; } if (良 && (高 - 低) / (hh * 2) <= 限り) return { x: a, y: b }; } }
    return null; };
  return 地;
}

const 盤の端 = (窓, [cx, cy], ux, uy, 際 = 150) => Math.min(ux > 1e-6 ? (窓.w - 際 - cx) / ux : ux < -1e-6 ? (際 - cx) / ux : 1e9, uy > 1e-6 ? (窓.h - 際 - cy) / uy : uy < -1e-6 ? (際 - cy) / uy : 1e9);
/* 街道が、盤の下の縁を横切る所。いくつもあれば、まん中に近く、幅の広いもの。無ければ盤のまん中 */
function 下の口(実) {
  const { FW, FH } = 実; let 良 = null;
  for (const r of 実.道) for (let i = 0; i + 1 < r.節.length; i++) { const [ax, ay] = r.節[i], [bx, by] = r.節[i + 1]; if ((ay - FH + 2) * (by - FH + 2) > 0 || ay === by) continue; const x = ax + (bx - ax) * (FH - 2 - ay) / (by - ay); if (x < 200 || x > FW - 200) continue; const v = Math.abs(x - FW / 2) - r.幅 * 40; if (!良 || v < 良.v) 良 = { v, x }; }
  return 良 ? 良.x : FW / 2;
}

/* 大手の先から、水を渡らずに行ける升。良(x, y, 緩) … その所が、陸続きで、隊を置ける地か（緩 なら、水と橋のほかはどこでも）。
   広(x, y) … 淵の際（三十歩）を避けても、大手の先から行ける所か（細い土橋だけでつながる、水の向こうの陸を外す。後詰の来る所に使う） */
const 置けぬ名 = ["deep", "ford", "ogawa", "fukami", "bridge", "marsh", "village", "forest", "yamamori", "kyushamen", "mountain", "wood"];
function 陸続き(場, x0, y0) {
  const { w, h, ce, d } = 場.格, 見 = new Uint8Array(w * h), q = new Int32Array(w * h), 淵 = 格種.indexOf("deep"), 避 = new Uint8Array(格種.length), 濡 = new Uint8Array(格種.length); let 頭 = 0, 尾 = 0; for (const n of 置けぬ名) if (格種.indexOf(n) >= 0) 避[格種.indexOf(n)] = 1; for (const n of 置けぬ名.slice(0, 4)) 濡[格種.indexOf(n)] = 1;
  const 番 = (x, y) => Math.max(0, Math.min(h - 1, (y / ce) | 0)) * w + Math.max(0, Math.min(w - 1, (x / ce) | 0)), 入 = (k) => { if (!見[k] && d[k] !== 淵) { 見[k] = 1; q[尾++] = k; } }; 入(番(x0, y0));
  while (頭 < 尾) { const k = q[頭++], x = k % w, y = (k / w) | 0; if (x) 入(k - 1); if (x < w - 1) 入(k + 1); if (y) 入(k - w); if (y < h - 1) 入(k + w); }
  const 際 = new Uint8Array(w * h), 広 = new Uint8Array(w * h); for (let k = 0; k < w * h; k++) if (d[k] === 淵) { const x = k % w, y = (k / w) | 0; for (let b = Math.max(0, y - 3); b <= Math.min(h - 1, y + 3); b++) for (let a = Math.max(0, x - 3); a <= Math.min(w - 1, x + 3); a++) 際[b * w + a] = 1; }
  頭 = 尾 = 0; const 入広 = (k) => { if (!広[k] && !際[k]) { 広[k] = 1; q[尾++] = k; } }; 入広(番(x0, y0)); while (頭 < 尾) { const k = q[頭++], x = k % w, y = (k / w) | 0; if (x) 入広(k - 1); if (x < w - 1) 入広(k + 1); if (y) 入広(k - w); if (y < h - 1) 入広(k + w); }
  const W = w * ce, H = h * ce; return { 広: (x, y) => 広[番(x, y)] === 1, 良: (x, y, 緩) => { if (x < 40 || y < 40 || x > W - 40 || y > H - 40) return false; const k = 番(x, y); return !!見[k] && !(緩 ? 濡 : 避)[d[k]]; }, 淵か: (x, y) => x < 0 || y < 0 || x >= W || y >= H ? false : d[番(x, y)] === 淵 };
}
/* 隊を置く所。x・y から近い順に見て、陸続きの、水・急な斜面・森・村でない所。半 … 隊の半幅（歩。このまわりに淵があれば避ける）。可(x, y) … ほかの決まり */
function 置ける所(場, 陸, x, y, 半 = 60, 可 = null, 限 = 1400) {
  for (const 緩 of [false, true]) for (let r = 0; r <= 限; r += 45) { const n = r ? Math.max(8, Math.round(r / 14)) : 1; for (let k = 0; k < n; k++) { const t = 1.5708 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / n * 6.28319, a = x + Math.cos(t) * r, b = y + Math.sin(t) * r; if (!陸.良(a, b, 緩) || (可 && !可(a, b))) continue; let 良 = true; for (let q = 0; q < 8 && 良; q++) if (陸.淵か(a + Math.cos(q * 0.7854) * 半, b + Math.sin(q * 0.7854) * 半)) 良 = false; if (良) return { x: a, y: b }; } }
  return null;
}
