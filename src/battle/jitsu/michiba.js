/* 街道ごとの戦場。キャンペーンと風雲の野戦を、戦う街道の実際の土地で戦う。

   遊ぶ人の申し出：「理想はキャンペーンや風雲では戦う街道(攻め入る街道)によって戦場を決めてしまいある程度その周辺でリアルに
   戦場となったところを実際の地図から落とし込んで戦場を今回のようにリアルに仕上げていきたいです。」「キャンペーンの合戦マップも
   リアルなやつを実装してくださいね。」

   陸の街道の一本ごとに、戦場の元（九キロ×六キロ。関ヶ原と長篠の元と同じ形。tools/chizu2/michi.cjs が作る）がある。元は本体に
   入れず、頁と同じ置き場の ba/<城id>--<城id>.json に置いて、合戦のたびに一つだけ取り寄せる（一つ二十〜六十キロバイト）。
   取り寄せられないとき（つながっていない・置いていない・頁を手もとの写しで開いた）は null を返し、呼ぶ側はこれまでどおりの野を組む。

     街道の場の名 … 二つの城の id から、戦場の名（"城id--城id"。data/roads.js の並びのとおり）。海路と、道の無い組は null
     場を取り寄せる … 名から元を取り寄せる約束（取り寄せたものは控える）
     街道の野を組む … 元から、合戦の広さの窓を切り出して、盤に据える（field.js 筋書きの野を組む）。返すのは場
     街道の陣を決める … 街道が盤を横切る向きから攻め口の方角を決め、寄せ手と受け手の前の列を並べる帯を測る
     陸続きか … その所が、街道の通る陸から淵（渡れない水）を踏まずに行ける所か
     陸へ寄せる … 水の上（渡れない淵）に当たった隊の所を、いちばん近い陸へ移す

   値はすべて仮 */
import { ROADS } from "../../data/roads.js";
import { BASE, 格種, 筋書きの野を組む, 野の広さ } from "../field.js";
import { 場を起こす } from "./ba.js";
import { 高い所を探す } from "./takami.js";

/* 元のデータの出典。出陣前の画面（ui/Shutsujin.jsx）と説明書（data/manual.js「合戦」）に示す。推しはかった所と、おおよその所も併せて書く */
const 元の出典 = "標高 SRTM・GMTED2010（U.S. Geological Survey。AWS Terrain Tiles より）　森・海・湖 © ESA WorldCover project 2021, Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium（CC BY 4.0。この今の森を元に、合戦の頃の林・草山・松・田を推しはかって置き換えた。海と湖の岸も、今の形から、港や埋立地の形と当時なかった湖・池を除いて均した。いずれも当時の記録によるものではない）", 足した物 = "川筋・街道は、土地の形から起こしたおおよその位置。村・畑・小道・小さな林と、平地の小さな高低、川や街道の細かな曲がりは、想像で足したもの";
export const 街道の場の出典 = 元の出典 + "　" + 足した物 + "。戦場の所は、名のある古戦場のそばを通る街道の一部ではその古戦場のあたり、ほかは街道の道筋から選んだ所で、合戦のあった所とは限らない";
/* 城攻めの盤（shiroba.js）。城の所の確かめ方は tools/chizu2/shiro_koko.json（二百七十一城のうち二十三城は、よりどころが薄い） */
export const 城の場の出典 = 元の出典 + "　城の所は、城跡の名（Overture Maps Foundation の places で確かめた）や山の形から定めたもので、二十三の城は推測による。土地は、城が載るように二倍に引き延ばし、城の山の頂と高さ、城のそばの水を直した。曲輪・堀・門の並びは、資料のある百七十七の城ではそれに寄せ、ほかの城ではこの遊びの決まりで定めた。建物の並びと寄せ手の来る側は、どの城もこの遊びの決まりで定めた。" + 足した物;

export function 街道の場の名(a, b) {
  const r = ROADS.find((r) => (r[0] === a && r[1] === b) || (r[0] === b && r[1] === a));
  return r && r[3] !== "海路" ? `${r[0]}--${r[1]}` : null;
}

/* ---- 取り寄せ ---- */
const 控え = new Map();      // 名 → 元（取り寄せた）か、{ 失: 刻 }（取り寄せられなかった。一分は取り寄せ直さない）
const 途中 = new Map();      // 名 → 約束
const 待ち = 9000;           // これより待たない（ミリ秒）
/* 置き場。http(s) で開いた頁の、同じ置き場の ba/。手もとの写し（file:）や頁の無い所、試験の仮の頁（jsdom）では null */
export function 場の置き場() {
  if (typeof window === "undefined" || !window.location || !/^https?:$/.test(window.location.protocol) || typeof fetch !== "function") return null;
  if (/jsdom/i.test((window.navigator && window.navigator.userAgent) || "")) return null;
  if (typeof window.__場の置き場 === "string") return window.__場の置き場;
  const p = window.location.pathname, 末 = p.slice(p.lastIndexOf("/") + 1);
  return window.location.origin + (p.endsWith("/") ? p : 末.includes(".") ? p.slice(0, p.lastIndexOf("/") + 1) : p + "/") + "ba/";
}
/* 確かめと試験のために、取り寄せずに元を据える */
export function 場を据え置く(名, 元) { if (元) 控え.set(名, 元); else 控え.delete(名); }
/* いま持っている元（無ければ null）と、取り寄せを試みるべきか */
export const 持つ場 = (名) => { const v = 名 ? 控え.get(名) : null; return v && !v.失 ? v : null; };
export function 場を取り寄せるべきか(名) {
  if (!名) return false; const v = 控え.get(名); if (v && !v.失) return false;
  if (v && Date.now() - v.失 < 60000) return false;
  return !!場の置き場();
}
export function 場を取り寄せる(名) {
  const 有 = 持つ場(名); if (有) return Promise.resolve(有);
  const 元の所 = 場の置き場(); if (!名 || !元の所) return Promise.resolve(null);
  if (途中.has(名)) return 途中.get(名);
  const 止 = typeof AbortController === "function" ? new AbortController() : null, 時 = setTimeout(() => { if (止) 止.abort(); }, 待ち);
  const 約 = fetch(元の所 + 名 + ".json", 止 ? { signal: 止.signal } : undefined)
    .then((r) => (r.ok ? r.json() : null))
    .then((元) => (元 && 元.料 && 元.FW && Array.isArray(元.層) ? 元 : null))
    .catch(() => null)
    .then((元) => { clearTimeout(時); 途中.delete(名); 控え.set(名, 元 || { 失: Date.now() }); return 元; });
  途中.set(名, 約); return 約;
}

/* ---- 盤に据える ---- */
/* 合戦の広さ（field.js 野の広さ。兵の数と隊の数で決まる）を、戦場の元の広さで頭打ちにし、元のまん中（街道の通る所）から切る。
   窓の左上は三百歩の倍数（どの層の升目にも重なる。jitsu.js 窓に切る）。所 … { x0, y0 }（窓の左上を指すとき。三百の倍数。務めの小さな戦。
   hitori/tsutome_ba.js） */
export function 場の窓(元, 兵, 隊数, 所 = null) {
  const 広 = 野の広さ(兵, 隊数), 率 = Math.min(1, 元.FW / 広.w, 元.FH / 広.h), w = Math.floor(広.w * 率), h = Math.floor(広.h * 率), 刻 = 300;
  const 寄せ = (全, 幅) => Math.max(0, Math.min(Math.floor((全 - 幅) / 刻) * 刻, Math.round((全 - 幅) / 2 / 刻) * 刻));
  return { 窓: { x0: 所 ? 所.x0 : 寄せ(元.FW, w), y0: 所 ? 所.y0 : 寄せ(元.FH, h), w, h }, 尺の幅: 広.w0 * 率 };
}
/* 設 … { 季: "秋"|"夏", 窓の所: { x0, y0 }（場の窓 の 所） }。田は、水を落とした田（どの季も同じ足）とする */
export function 街道の野を組む(元, 兵, 隊数, { 窓の所 = null, ...設 } = {}) {
  const { 窓, 尺の幅 } = 場の窓(元, 兵, 隊数, 窓の所); let 場 = null;
  筋書きの野を組む({ w: 窓.w, h: 窓.h, 升: 10, 尺: 尺の幅 / BASE.w, 実: () => (場 = 場を起こす(元, { 田: "ta", 季: "秋", 街道の列: true, 深田: true, ...設, 窓 })), 高い所: 高い所を探す });
  return 場;
}

/* ---- 陣の芯 ---- */
/* 盤のまん中にいちばん近い街道の走りを、まん中に近い点から両側へたどり、まん中から 隔 歩はなれた所を陣の芯とする。街道がそこまで
   届かなければ、届いた先の向きへまっすぐ延ばす。盤の縁からは 縁 歩より内に置く。
   始側 … 寄せ手が、元の 始 の城（街道の筋の始まりの側）から来るか。返すのは { 寄: {x, y}, 受: {x, y}, ux, uy }（ux・uy は寄せ手から
   受け手への向き。長さ一）。街道が無ければ null */
export function 陣の芯を決める(場, 始側, 隔, 縁 = 60) {
  const { 実 } = 場, { FW, FH } = 実, cx = FW / 2, cy = FH / 2; let 良 = null;
  for (const r of 実.道) r.節.forEach(([x, y], i) => { const d = Math.hypot(x - cx, y - cy); if (!良 || d < 良.d) 良 = { d, r, i }; });
  if (!良 || 良.r.節.length < 2) return null;
  const P = 良.r.節, 内へ = (x, y) => [Math.max(縁, Math.min(FW - 縁, x)), Math.max(縁, Math.min(FH - 縁, y))];
  const たどる = (向) => { let 前 = P[良.i]; for (let i = 良.i + 向; i >= 0 && i < P.length; i += 向) { const [x, y] = P[i]; if (Math.hypot(x - cx, y - cy) >= 隔 || x < 縁 || y < 縁 || x > FW - 縁 || y > FH - 縁) return 内へ(x, y); 前 = P[i]; }
    /* 街道が尽きた。まん中から尽きた所への向き（尽きた所がまん中なら、街道の終いの向き）へ延ばす */
    let dx = 前[0] - cx, dy = 前[1] - cy; if (Math.hypot(dx, dy) < 30) { const a = P[Math.max(0, Math.min(P.length - 1, 良.i + 向 * 3))]; dx = a[0] - P[良.i][0]; dy = a[1] - P[良.i][1]; }
    const l = Math.hypot(dx, dy); if (l < 1e-6) return null; return 内へ(cx + dx / l * 隔, cy + dy / l * 隔); };
  let 前側 = たどる(-1), 後側 = たどる(1);
  if (!前側 && !後側) return null;
  if (!前側) 前側 = 内へ(2 * cx - 後側[0], 2 * cy - 後側[1]); if (!後側) 後側 = 内へ(2 * cx - 前側[0], 2 * cy - 前側[1]);
  const [寄, 受] = 始側 ? [前側, 後側] : [後側, 前側], dx = 受[0] - 寄[0], dy = 受[1] - 寄[1], l = Math.hypot(dx, dy);
  if (l < 隔 * 0.8) return null;      // 街道が折り返していて、両の芯が近すぎる
  return { 寄: { x: 寄[0], y: 寄[1] }, 受: { x: 受[0], y: 受[1] }, ux: dx / l, uy: dy / l };
}

/* ---- 陸続き ---- */
/* 街道の通る陸から、淵（渡れない水。海・湖・大河）を踏まずに行き来できる升（盤の内だけを見る。橋は陸）。海や湖に沿う盤には、
   離れ小島や、盤の外でしかつながらない岬が写り込む。そこに隊を置くと、敵のもとへ行けない。始まりは、盤のまん中に近い順に見て、
   淵でない初めの街道の節。街道が無いか、どの節も淵なら、淵でない升をすべて陸続きとする。返すのは升ごとの印（一 … 陸続き） */
const 陸続きの控え = new WeakMap();
function 陸続きを測る(場) {
  const 済 = 陸続きの控え.get(場); if (済) return 済;
  const { 格, 実 } = 場, { w, h, ce, d } = 格, { FW, FH } = 実, 淵 = 格種.indexOf("deep"), 見 = new Uint8Array(w * h), 節ら = [];
  for (const r of 実.道) for (const [x, y] of r.節) if (x >= 0 && y >= 0 && x < FW && y < FH) 節ら.push([Math.hypot(x - FW / 2, y - FH / 2), Math.min(h - 1, (y / ce) | 0) * w + Math.min(w - 1, (x / ce) | 0)]);
  節ら.sort((a, b) => a[0] - b[0]);
  const 始 = 節ら.find(([, k]) => d[k] !== 淵);
  if (!始) { for (let k = 0; k < 見.length; k++) 見[k] = d[k] !== 淵 ? 1 : 0; }
  else {
    const q = new Int32Array(w * h); let 頭 = 0, 尾 = 0; q[尾++] = 始[1]; 見[始[1]] = 1;
    const 入れる = (k) => { if (!見[k] && d[k] !== 淵) { 見[k] = 1; q[尾++] = k; } };
    while (頭 < 尾) { const k = q[頭++], x = k % w, y = (k / w) | 0; if (x > 0) 入れる(k - 1); if (x < w - 1) 入れる(k + 1); if (y > 0) 入れる(k - w); if (y < h - 1) 入れる(k + w); }
  }
  陸続きの控え.set(場, 見); return 見;
}
const 升の番 = (格, x, y) => Math.max(0, Math.min(格.h - 1, (y / 格.ce) | 0)) * 格.w + Math.max(0, Math.min(格.w - 1, (x / 格.ce) | 0));
export function 陸続きか(場, x, y) { return 陸続きを測る(場)[升の番(場.格, x, y)] === 1; }

/* ---- 布陣 ---- */
const 並べぬ地 = new Set(["deep", "yamamori", "kyushamen", "forest", "mountain"]);
/* 街道に沿って向かい合う陣立てを決める。
     面 … 寄せ手のいる側（"E"|"W"|"S"|"N"。全体マップの野戦の「攻め口の方角」と同じ意味）。街道が盤を横切る向きから決める
     帯 … 寄せ手（寄）と受け手（受）それぞれの、前の列を並べる帯 { 中, 幅, 前 }（中・幅 は列に沿った座標。field.js 陣の帯 と同じ形。
          前 は、前の列を盤の縁から軸のどれだけ内に置くか。一割四分より内へ寄せたときだけ付く）。街道が
          その列を横切る所にできるだけ寄せ、海・湖・山の斜面・森を外した、続いた開けた地の内に取る（開けた地が街道から遠ければ、
          街道に留まって森の内に取る）。陣の芯が決まれば、帯はかならず返す
   始側 … 寄せ手が、元の 始 の城の側から来るか。間 … 隊の間（歩）、段厚 … 段の厚み（歩）。
   隊数 … { 寄, 受 }。その側に立つ隊の数（援軍も数える）。帯の幅は、その数の隊が一段に並ぶ幅までとし、余る分は帯を街道へ寄せる
   のに使う（幅いっぱいの帯にすると、帯のまん中に並んで、街道から外れる）。
   前の列は、盤の縁から軸の一割四分の所（全体マップの野戦の布陣と同じ）。そこに街道のそばの広い陸が無い盤（海や湖が掛かる）だけ、
   三割四分まで内へ寄せる */
export function 街道の陣を決める(場, 始側, 間, 段厚, 隊数 = {}) {
  const { 実, 格 } = 場, { FW, FH } = 実, 芯 = 陣の芯を決める(場, 始側, Math.min(FW, FH) * 0.33);
  if (!芯) return null;
  const dx = 芯.寄.x - 芯.受.x, dy = 芯.寄.y - 芯.受.y, 横 = Math.abs(dx) >= Math.abs(dy);      // 横 … 東西に向かい合う
  const 面 = 横 ? (dx > 0 ? "E" : "W") : (dy > 0 ? "S" : "N"), 遠側 = 面 === "E" || 面 === "S";   // 遠側 … 寄せ手が、軸の大きい側にいる
  const 軸長 = 横 ? FW : FH, 全 = 横 ? FH : FW, 縁 = 40, 刻 = 20, 前の割 = 0.14, 前の割ら = [0.14, 0.18, 0.22, 0.26, 0.3, 0.34];
  const 地 = (軸, 列) => { const x = 横 ? 軸 : 列, y = 横 ? 列 : 軸, i = Math.max(0, Math.min(格.w - 1, (x / 格.ce) | 0)), j = Math.max(0, Math.min(格.h - 1, (y / 格.ce) | 0)); return 格種[格.d[j * 格.w + i]]; };
  const 続 = 陸続きを測る(場), 続く = (軸, 列) => 続[升の番(格, 横 ? 軸 : 列, 横 ? 列 : 軸)] === 1;      // 街道の通る陸と地続きか（離れ小島を帯にしない）
  /* 街道が、軸の 前 の所を横切る列の座標。まん中にいちばん近い街道の走りを、まん中に近い点から両へたどる。横切らなければ、
     軸の座標が 前 にいちばん近い点 */
  let 良 = null; for (const r of 実.道) r.節.forEach(([x, y], i) => { const d = Math.hypot(x - FW / 2, y - FH / 2); if (!良 || d < 良.d) 良 = { d, P: r.節, i }; });
  const 軸の = (p) => (横 ? p[0] : p[1]), 列の = (p) => (横 ? p[1] : p[0]);
  const 道の列 = (前) => { const { P, i: 中 } = 良;
    for (const 向 of [-1, 1]) for (let i = 中; i + 向 >= 0 && i + 向 < P.length; i += 向) { const a = 軸の(P[i]), b = 軸の(P[i + 向]); if ((a - 前) * (b - 前) <= 0 && a !== b) return 列の(P[i]) + (列の(P[i + 向]) - 列の(P[i])) * (前 - a) / (b - a); }
    let 近 = P[0]; for (const p of P) if (Math.abs(軸の(p) - 前) < Math.abs(軸の(近) - 前)) 近 = p; return 列の(近); };
  const 測る = (寄せ手か) => {
    const 奥側 = 寄せ手か === 遠側, 後 = 奥側 ? 1 : -1, 淵 = new Set(["deep"]);
    const n = (寄せ手か ? 隊数.寄 : 隊数.受) || 0, 詰め間 = 間 * (横 ? 0.66 : 1), 足 = Math.max(間, n > 0 ? 詰め間 * Math.ceil(n / 2) : 0);      // 東西に向かい合う盤は、隊の間を〇.六六に詰める（MapScreen lineup）。足 … 隊を二段に並べられる幅
    const 要る半 = n > 0 ? (Math.max(1, n - 1) * 詰め間 + 間) / 2 : Infinity;
    /* 前の列が、盤の縁から軸の 割 の所にあるときの走りを見る */
    const 見る = (割) => {
      const 前 = 軸長 * (奥側 ? 1 - 割 : 割), 道 = Math.max(縁, Math.min(全 - 縁, 道の列(前)));
      /* 列に沿って二十歩おきに、前の列とその後ろ二段（段 が一なら前の列だけ）の地を見る。並べられない地の短い切れ目（小さな林など。
         隊の間の六分まで）は、水の上でなければ帯を切らない（そこに当たった隊は、MapScreen の 置ける所へ が寄せる）。街道の通る陸と
         地続きでない升（離れ小島）は、走りに入れない */
      const 走りら = (避, 継ぐ, 段 = 3) => { const 可 = [], 水 = [];
        for (let t = 縁; t <= 全 - 縁; t += 刻) { const 軸ら = [0, 1, 2].slice(0, 段).map((k) => Math.max(30, Math.min(軸長 - 30, 前 + 後 * k * 段厚))), 地ら = 軸ら.map((a) => 地(a, t)); 可.push(地ら.every((v) => !避.has(v)) && 軸ら.every((a) => 続く(a, t))); 水.push(地ら.includes("deep")); }
        if (継ぐ > 0) for (let i = 0; i < 可.length; i++) { if (可[i]) continue; let j = i; while (j < 可.length && !可[j]) j++; if (i > 0 && j < 可.length && (j - i) * 刻 <= 継ぐ && !水.slice(i, j).includes(true)) for (let k = i; k < j; k++) 可[k] = true; i = j; }
        const 出 = []; let 始 = null; for (let i = 0; i <= 可.length; i++) { const v = i < 可.length && 可[i]; if (v && 始 == null) 始 = i; if (!v && 始 != null) { 出.push([縁 + 始 * 刻, 縁 + (i - 1) * 刻]); 始 = null; } } return 出; };
      const 離れ = (r) => (道 < r[0] ? r[0] - 道 : 道 > r[1] ? 道 - r[1] : 0);
      const 選ぶ = (R, 最小) => { const 足る = R.filter(([a, b]) => b - a >= 最小); return 足る.length ? 足る.reduce((m, r) => (離れ(r) < 離れ(m) ? r : m)) : null; };
      return { 道, 離れ, 選ぶ, 開 : 選ぶ(走りら(並べぬ地, 間 * 0.6), 間 * 2), 陸三: 走りら(淵, 0), 陸一: 走りら(淵, 0, 1) };
    };
    const 帯にする = (走, 道, 割) => { const 半 = Math.min(全 * 0.39, (走[1] - 走[0]) / 2, 要る半); return { 中: Math.round(Math.max(走[0] + 半, Math.min(走[1] - 半, 道))), 幅: Math.max(間, Math.round(半 * 2)), ...(割 > 前の割 ? { 前: 割 } : {}) }; };
    /* 開けた地の走りのうち、隊を二つ並べられる幅があり、街道にいちばん近いもの。それが街道から隊の間ひとつより離れているとき
       （森や山あいを抜ける道）と、無いときは、街道に留まる：水の上でないだけの走りから選ぶ（開けた地を探して街道を離れるより、道を
       挟んで森の内に陣を取る。隊はそれぞれ、MapScreen の 置ける所へ が近くの空き地へ寄せる）。
       海や湖が前の列に掛かる盤（海沿い・湖岸・入り江）では、縁から一割四分の列に、街道のそばの広い陸が無いことがある。隊を二段に
       並べられる幅（足）の陸が、街道から隊の間ふたつの内に無ければ、前の列を内へ寄せて（三割四分まで）探す：後ろ二段も陸の走り、
       無ければ前の列だけ陸の走り。狭い岸に陣を取ると隊が重なり、街道から遠い陸に取ると入り江の向こう岸に立つ。どの列にも無ければ、
       一割四分の列の取れるかぎりの走り、それも無ければ（列がすべて水の上）、街道の通る所に隊の間ひとつの帯を置く。帯を返さないと、
       MapScreen の lineup が盤のまん中の線に並べて、隊が水の上に出る。水に掛かった隊は、MapScreen の 置ける所へ が 陸へ寄せる で
       陸へ移す。水の掛からない盤では、後ろ二段も陸の走りは列のすべてで、一割四分の列でそのまま決まる（これまでどおり） */
    let 控 = null;
    for (const 割 of 前の割ら) {
      const { 道, 離れ, 選ぶ, 開, 陸三, 陸一 } = 見る(割), 近い = (r) => (r && 離れ(r) <= 間 * 2 ? r : null);
      const 走 = (開 && 離れ(開) <= 間 ? 開 : null) || 近い(選ぶ(陸三, 足)) || 近い(選ぶ(陸一, 足));
      if (走) return 帯にする(走, 道, 割);
      if (!控) 控 = { 道, 走: 選ぶ(陸三, 間) || 開 || 選ぶ(陸一, 間) || 選ぶ(陸一, 0) };
    }
    return 控.走 ? 帯にする(控.走, 控.道, 前の割) : { 中: Math.round(控.道), 幅: 間 };
  };
  return { 面, 帯: { 寄: 測る(true), 受: 測る(false) } };
}

/* 水の上（渡れない淵。海・湖・大河）に当たった隊の所を、いちばん近い陸へ移す。
   海や湖に沿う盤では、列の後ろの段や帯の端が水に掛かることがあり、MapScreen の 置ける所へ（まわり五刻み）では陸に届かないことが
   ある。街道の通る陸と地続き（陸続き）で、水でも沼でもない升のうち、岸から 幅 歩より内（まわり八方の 幅 歩先が淵でない）の、
   いちばん近い所を返す。隊のまん中だけ陸に上げても、並んだ組の端が水に出るため、岸から離す。そういう升が無ければ、地続きの
   いちばん近い升、それも無ければ淵でないいちばん近い升。盤の縁から三十歩は避ける。陸が無ければ null */
const 水の地 = new Set(["deep", "river", "ford", "ogawa", "marsh", "fukami"]);
const 八方 = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
export function 陸へ寄せる(場, p, 幅 = 0) {
  const { 格, 実 } = 場, { w, h, ce, d } = 格, { FW, FH } = 実, 淵 = 格種.indexOf("deep");
  const 淵か = (x, y) => d[Math.max(0, Math.min(h - 1, (y / ce) | 0)) * w + Math.max(0, Math.min(w - 1, (x / ce) | 0))] === 淵;
  const 続 = 陸続きを測る(場); let 良 = null, 陸 = null, 浅 = null;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, v = d[k]; if (v === 淵) continue;
    const x = (i + 0.5) * ce, y = (j + 0.5) * ce; if (x <= 30 || y <= 30 || x >= FW - 30 || y >= FH - 30) continue;
    const 距 = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (!浅 || 距 < 浅.距) 浅 = { x, y, 距 };
    if (!続[k]) continue;
    if (!陸 || 距 < 陸.距) 陸 = { x, y, 距 };
    if ((!良 || 距 < 良.距) && !水の地.has(格種[v]) && 八方.every(([dx, dy]) => !淵か(x + dx * 幅, y + dy * 幅))) 良 = { x, y, 距 };
  }
  const 取 = 良 || 陸 || 浅;
  return 取 ? { x: Math.round(取.x), y: Math.round(取.y) } : null;
}
