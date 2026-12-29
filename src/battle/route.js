import { FIELD, RIVER, RIVERS, TERRAIN, hasRiver, 地形の代, terrainAt, 実の場 } from "./field.js";
import { 柵の一覧 } from "./saku.js";
import { MAP, 城の域か } from "./castleMap.js";

/* ==========================================================================
   野の道さがし（GDD 8.1 / 8.6）

   隊は行き先へ真っすぐ歩いていた。あいだに川があれば押し渡り、森があれば
   突っ切る。足は落ち、隊列は乱れ、川の中で槍を合わせて負ける。
   橋を目指す道理は入れてあったが、渡り場ひとつを見て曲がるだけの当て推量で
   あったから、蛇行や森や丘がからむと、たちまち破れた。

   道理で曲がるのをやめ、道を引くことにした。野を升目に割り、地物ごとに
   「通りにくさ」を与えて、いちばん安い道を探す（A*）。橋が近ければ橋を通り、
   遠ければ浅瀬へ回り、どちらも法外なら押し渡る。森も丘も湿地も、同じ勘定で
   避けたり抜けたりする。道理を書き足さずに済むのがよい。

   通りにくさは、足の遅さに、そこで戦う危うさを足したもの。
     橋   … 平地よりわずかに高い（狭いので隊が伸びる）
     浅瀬 … 高い。それでも淵よりはるかに安い
     淵   … 法外。塞いではいないので、渡り場が遥かに遠ければ押し渡る
     丘   … 少し高い。ただし登れば見晴らしと戦う力を得るので、法外にはしない
     山   … 丘よりずっと高い。迂回できるなら迂回する
     森・林・湿地・集落 … 足の遅さなり
   ========================================================================== */
export const 通りにくさ = {
  plain: 1.0,
  road: 0.82,          // 街道。踏み固められて歩きよい。道さがしもここを好む
  bridge: 1.15,
  wood: 1.75,
  village: 1.95,       // 家と垣が行く手を塞ぐので、林より遅い
  hill: 2.0,
  mountain: 3.4,      // 山。森より避けたいが、湿地ほどではない。越えられぬわけではない
  forest: 2.6,
  marsh: 4.0,
  ford: 3.2,
  deep: 26,
  /* 柵（saku.js）。破れていなければ淵より避けたい（斬り壊さねば通れない）。虎口を回る。
     破れた柵は杭の間を抜けるだけで、湿地の半分ほど */
  saku: 30,
  sakuyabure: 2.0,
  /* 実際の土地の野だけの地（battle/jitsu/ba.js）。登り下りの費えは傾きから別に足す（下の 重さを引く） */
  kusayama: 1.12, kyushamen: 1.5, yamamori: 2.4, ta: 1.35, fukada: 2.6, ogawa: 2.4,
  /* 川の深み（battle/jitsu/se.js）。足は四分で、列も割れる。芯が十五〜二十五歩なので、横切る手間は、九百〜千五百歩の回り道にあたる。橋か瀬がそれより近ければ回る */
  fukami: 60,
};

// 押し渡ると決めた隊のための目。水を厭わず、地物だけを避ける。
const 押し渡る目 = { ...通りにくさ, deep: 2.2, ford: 1.4, ogawa: 1.3, fukami: 6 };
/* 実際の土地の野の目。足の落ち方（field.js 実の足）に、列の割れる損を足したもの */
const 実の目 = { ...通りにくさ, village: 2.8, wood: 1.8, forest: 2.9, yamamori: 3.2, ford: 6, ogawa: 3.6 };
/* 城方が橋を落とした野の目（field.js 橋を落とす）。

   城攻めの盤では、橋は城山の脇に架けてある。橋があれば寄せ手は橋まで回り込み、
   橋が無ければ淵を真っすぐ押し渡った――淵は細いので、遠回りより早く着いてしまう。
   橋を落とした甲斐が無い。城の前の川を、大軍が具足のまま泳いで渡るものではない。
   橋の落ちた野では、淵をよほどのことがなければ渡らぬ重さにして、浅瀬へ回らせる */
const 落橋の目 = { ...通りにくさ, deep: 90 };

/* 川の深みの渡り方（battle/jitsu/watari.js）を使う所なら、その手を返す。城攻めの盤では城山の円の外だけ（円の内の川は、どこでも渡れる） */
export const 渡りの場 = (x, y) => (実の場 && 実の場.渡り && !(MAP && 城の域か(x, y)) ? 実の場.渡り : null);
/* 道が避ける水。淵（渡れない水）と、川の深み（渉れるが極端に遅い） */
const 水の名 = (t) => t === "deep" || t === "fukami";
const 費 = (t, 目) => 目[t] || (TERRAIN[t] ? 1 / Math.max(0.08, TERRAIN[t].speed) : 1);

const 升 = 48;
export const 渡り場の輪 = 14;        // 渡り場（橋・浅瀬）の脇の曲がり角に着いたとみなす輪（歩。下の 野の道。値は仮）
let 網 = null, 網の印 = "";

function 網を張る() {
  const 印 = `${FIELD.w}x${FIELD.h}:${地形の代()}`;
  if (網 && 網の印 === 印) return 網;
  const w = Math.ceil(FIELD.w / 升), h = Math.ceil(FIELD.h / 升);
  const 地 = new Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) 地[j * w + i] = terrainAt(i * 升 + 升 / 2, j * 升 + 升 / 2);
  }
  /* 柵（saku.js）は厚み八歩の線なので、升の芯を拾うだけでは網の目から漏れる。
     線の上を升の半分ずつ辿り、掛かる升をみな柵にする */
  for (const s of 柵の一覧()) {
    const 長 = Math.hypot(s.x1 - s.x0, s.y1 - s.y0), n = Math.max(1, Math.ceil(長 / (升 / 2)));
    const 名 = s.破れ ? "sakuyabure" : "saku";
    for (let k = 0; k <= n; k++) {
      const x = s.x0 + (s.x1 - s.x0) * k / n, y = s.y0 + (s.y1 - s.y0) * k / n;
      const i = Math.max(0, Math.min(w - 1, Math.floor(x / 升))), j = Math.max(0, Math.min(h - 1, Math.floor(y / 升)));
      if (地[j * w + i] !== "deep") 地[j * w + i] = 名;
    }
  }
  網 = { w, h, 地 }; 網の印 = 印;
  return 網;
}

/* 実際の土地の野（field.js 実の場）の升の重さと高さ。升の芯の一点ではなく、升の内の地の割で重さを出す（十歩に足りない
   小川も、升の芯に掛からずとも費えに入る）。淵と柵の升だけは、これまでどおり升の名で量る。ほかの野では null */
function 重さを引く(g, 目) {
  if (!実の場) return null;
  if (!g.重ら) g.重ら = new Map();
  let r = g.重ら.get(目);
  if (!r) {
    r = 実の場.網(升, (t) => 費(t, 目));
    for (let k = 0; k < g.地.length; k++) if (g.地[k] === "deep" || g.地[k] === "saku" || g.地[k] === "sakuyabure") { r.重[k] = 費(g.地[k], 目); if (r.重込) r.重込[k] = r.重[k]; }
    /* 城攻めの盤（実際の土地）。城山の内は、城の地の名（塀・堀・坂。castleMap.js castleTerrainAt）で量る。城山を抜ける道は、これまでどおり塀と堀で高くつく。
       円の内まで入り込んだ海と湖の際の升は、淵の割だけ重くする（芯が陸でも、岸をなぞる道が水へ踏み込むため） */
    if (MAP && MAP.実の地) for (let k = 0; k < g.地.length; k++) if (城の域か((k % g.w + 0.5) * 升, (((k / g.w) | 0) + 0.5) * 升)) r.重[k] = Math.max(費(g.地[k], 目), r.淵[k] ? 1 + 費("deep", 目) * r.淵[k] / 16 : 0);
    g.重ら.set(目, r);
  }
  return r;
}

/* 小さな二分ヒープ。升目が一万を超えるので、開いた表を舐めていては間に合わない。 */
function ヒープ() {
  const k = [], f = [];
  return {
    len: () => k.length,
    push(key, val) {
      k.push(key); f.push(val);
      let i = k.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (f[p] <= f[i]) break;
        [k[p], k[i]] = [k[i], k[p]]; [f[p], f[i]] = [f[i], f[p]]; i = p;
      }
    },
    pop() {
      const top = k[0];
      const lk = k.pop(), lf = f.pop();
      if (k.length) {
        k[0] = lk; f[0] = lf;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < k.length && f[l] < f[m]) m = l;
          if (r < k.length && f[r] < f[m]) m = r;
          if (m === i) break;
          [k[m], k[i]] = [k[i], k[m]]; [f[m], f[i]] = [f[i], f[m]]; i = m;
        }
      }
      return top;
    },
  };
}

/* 二つの線分（a から b への筋と、s の線）が交わるか。塞がれた所（下の opt.塞ぐ）と、道が渡り場を跨ぐかを見るのに使う（battle/kaname.js） */
export function 交わる(ax, ay, bx, by, s) {
  const sx = s.x1 - s.x0, sy = s.y1 - s.y0, d1 = sx * (ay - s.y0) - sy * (ax - s.x0), d2 = sx * (by - s.y0) - sy * (bx - s.x0);
  if (d1 * d2 > 0) return false;
  const rx = bx - ax, ry = by - ay, d3 = rx * (s.y0 - ay) - ry * (s.x0 - ax), d4 = rx * (s.y1 - ay) - ry * (s.x1 - ax);
  return d3 * d4 <= 0 && !(d1 === 0 && d2 === 0);
}

/* 野を行く道。行き着けなければ null（そのときは真っすぐ行くほかない）。

   返すのは曲がり角だけ。隊はこれを順に辿る（engine の c.wp）。
   opt … { 押し渡る（水を厭わない目）, 塞ぐ（通れない線の並び。{ x0, y0, x1, y1 }。要所を塞いだときの遠回りを量る） } */
export function 野の道(x0, y0, x1, y1, opt = {}) {
  const g = 網を張る();
  const { w, h, 地 } = g;
  const 目 = opt.押し渡る ? 押し渡る目 : RIVER.落ちた橋 ? 落橋の目 : 実の場 ? 実の目 : 通りにくさ;
  if (実の場 && 実の場.渡り) return 深みの野の道(g, 目, x0, y0, x1, y1, opt.塞ぐ);      // 川に深みのある野（街道ごとの戦場と、城攻めの盤。下）
  const 実 = 重さを引く(g, 目);                          // 実際の土地の野の、升の重さと高さ（ほかの野では null）
  const ix = (x) => Math.max(0, Math.min(w - 1, Math.floor(x / 升)));
  const iy = (y) => Math.max(0, Math.min(h - 1, Math.floor(y / 升)));
  const S = iy(y0) * w + ix(x0), T = iy(y1) * w + ix(x1);
  if (S === T) return null;
  const N = w * h;
  const gc = new Float32Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const 済 = new Uint8Array(N);
  const tx = T % w, ty = (T / w) | 0;
  const 見 = (k) => {
    const i = k % w, j = (k / w) | 0;
    const dx = Math.abs(i - tx), dy = Math.abs(j - ty);
    return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy);
  };
  const 開 = ヒープ();
  gc[S] = 0; 開.push(S, 見(S));
  let 着 = false, 番 = 0;
  while (開.len() && 番++ < 40000) {
    const cur = 開.pop();
    if (cur === T) { 着 = true; break; }
    if (済[cur]) continue;
    済[cur] = 1;
    const ci = cur % w, cj = (cur / w) | 0;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
        const nk = nj * w + ni;
        if (済[nk]) continue;
        if (opt.塞ぐ && opt.塞ぐ.some((s) => 交わる((ci + 0.5) * 升, (cj + 0.5) * 升, (ni + 0.5) * 升, (nj + 0.5) * 升, s))) continue;
        // 斜めは、縦横どちらかが同じくらい安いときだけ（角を舐めて淵へ落ちぬように）
        const 歩 = di && dj ? Math.SQRT2 : 1;
        const c2 = gc[cur] + (実
          ? ((実.重[cur] + 実.重[nk]) / 2) * 歩 / 実の場.坂の割((実.高[nk] - 実.高[cur]) / (升 * 歩))   // 登りと急な下りは、足の割だけ費えが増す
          : ((費(地[cur], 目) + 費(地[nk], 目)) / 2) * 歩);
        if (c2 < gc[nk]) { gc[nk] = c2; prev[nk] = cur; 開.push(nk, c2 + 見(nk)); }
      }
    }
  }
  if (!着) return null;
  const 列 = [];
  for (let k = T; k !== -1; k = prev[k]) { 列.push(k); if (k === S) break; }
  列.reverse();
  // 曲がり角だけを残す。まっすぐな区間に地点を置いても意味がない。
  /* 渡り場（橋・浅瀬に接する升）の曲がり角は、着いたとみなす輪を狭める（渡り場の輪）。輪が升より広い（五十二歩）と、隊は
     橋の袂の角に着く前に「着いた」ことになり、次の地点（橋の上）へまっすぐ向かって袂の角の淵をかすめた（遊ぶ人の申し出：
     「川を橋などから渡らず川の中腹を渡ったりして止まり、そのまま動かなくなる」。淵の縁を伝って寄るのは battle/engine.js）。
     淵に接するだけの升（岸沿いの曲がり角）までは狭めない。狭めると、隊は角の芯まで寄ろうとして混み合い、森・林・湿地・
     集落にいる刻が増えた（tests/chikei。百分の十三を超えた） */
  const 渡り場の脇か = (k) => {
    const i = k % w, j = (k / w) | 0;
    let 渡 = false, 淵 = !実;                             // 実際の土地の野の浅瀬は、どこからでも渡れる。淵の隣の渡り場だけを狭める
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const t = 地[nj * w + ni];
      if (t === "bridge" || t === "ford") 渡 = true;
      if (t === "deep") 淵 = true;
    }
    return 渡 && 淵;
  };
  const 道 = [], 番ら = [];                             // 番ら … 道の地点が 列 の何番目の升か（下の 淵をかすめぬよう繕う）
  let 前の向き = null;
  for (let n = 1; n < 列.length; n++) {
    const a = 列[n - 1], z = 列[n];
    const v = `${(z % w) - (a % w)},${((z / w) | 0) - ((a / w) | 0)}`;
    if (v !== 前の向き) {
      前の向き = v;
      道.push({ x: (z % w) * 升 + 升 / 2, y: ((z / w) | 0) * 升 + 升 / 2, r: 渡り場の脇か(z) ? 渡り場の輪 : 52 }); 番ら.push(n);
    }
  }
  道.push({ x: x1, y: y1, r: 40 }); 番ら.push(列.length - 1);
  /* 城の盤（城山の外の野を含む）では繕わない。城の盤の道は城の道と継いで使い（battle/castleMap.js 継いだ道）、繕いの
     回り道は淵だけを避けて塀や堀を見ないので、橋を落とした城で寄せ手が城山へ着けなくなった（tests/tsukejiro） */
  return MAP ? (MAP.実の地 ? 曲がる升を挟む(道, 番ら, 列, w) : 道) : 淵をかすめぬよう繕う(道, 番ら, 列, w, x0, y0, x1, y1);
}
/* 城攻めの盤（実際の土地）。道は、曲がったあとの初めの升を地点にするので、地点どうしを真っすぐ結ぶと、曲がり角を一升ぶん切る。その筋が淵をかすめるときだけ、
   曲がる升そのものを挟む（升の並びの上なので、塀や堀へは出ない） */
function 曲がる升を挟む(道, 番ら, 列, w) {
  const 出 = []; for (let k = 0; k < 道.length; k++) { const p = 道[k], q = 出[出.length - 1], n = 番ら[k] - 1; if (q && n > 0 && 淵をかすめる(q.x, q.y, p.x, p.y)) { const z = 列[n], x = (z % w) * 升 + 升 / 2, y = ((z / w) | 0) * 升 + 升 / 2; if (Math.hypot(x - q.x, y - q.y) > 1 && Math.hypot(x - p.x, y - p.y) > 1) 出.push({ x, y, r: 30 }); } 出.push(p); }
  return 出;
}

/* 二点を結ぶ真っすぐな筋が淵（深い川）をかすめるか。両端は見ず、そのあいだを三歩ごとに見る。
   升は芯の一点で地を見るので、橋の脇の細い淵の角のような、升より細い淵も拾う */
export const 繕いの輪 = 8;          // 繕いで挟んだ地点に着いたとみなす輪（歩。ほぼ通り抜ける。値は仮）
export const 川がある = () => hasRiver() || RIVERS.length > 0;
export function 淵をかすめる(ax, ay, bx, by) {
  if (!川がある()) return false;
  const L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L / 3);
  for (let s = 1; s < n; s++) { const t = s / n; if (水の名(terrainAt(ax + (bx - ax) * t, ay + (by - ay) * t))) return true; }
  return false;
}
/* 隊がいまの所（x, y）で地点 w0 に着いたとして曲がり、次の地点 w1 へ真っすぐ向かうと、淵の角を切るか（battle/engine.js 地点を
   辿る）。地点そのものから次の地点へはかすめない時に限る（道が淵を渡ると決めているなら止めない）。地点から次の地点への
   かすめは、地点に控える（同じ次の地点なら量り直さない）。いまの所からの筋は、はじめの百六十歩だけを見る（曲がる所の
   近くで切るので。長い筋を一刻みごとに舐めない） */
export function 角を切るか(x, y, w0, w1) {
  if (!w1 || !川がある()) return false;
  if (w0.次の印 !== w1 || w0.次の印x !== w1.x || w0.次の印y !== w1.y) { w0.次の印 = w1; w0.次の印x = w1.x; w0.次の印y = w1.y; w0.次かすめ = 淵をかすめる(w0.x, w0.y, w1.x, w1.y); }
  if (w0.次かすめ) return false;
  const L = Math.hypot(w1.x - x, w1.y - y); if (!(L > 0)) return false;
  const 長 = Math.min(L, 160);
  return 淵をかすめる(x, y, x + (w1.x - x) * 長 / L, y + (w1.y - y) * 長 / L);
}
/* 繕い（遊ぶ人の申し出：「5人組で移動していたところ、川でやはり先に進めなくなります。盤の視点でも同じです」）。

   道は曲がり角だけを残すので、角と角を結ぶ真っすぐな筋が、升の並びの通らない淵の端をかすめることがある。升は芯の
   一点で地を見るので、升の並びが淵を通らなくても、斜めに結んだ筋は橋の袂の脇の淵の角を切る。盤の刻みが〇.〇五秒なら
   隊の一歩は四歩ほどあり、その細い淵を跨ぎ越して橋へ乗っていたが、背中越し（微速。一刻み〇.〇〇〇七秒）や盤の微速では
   一歩が細かく、岸と橋の脇の淵とに挟まれた角へ入り込み、行き先へ寄るどの向きも淵で、そこから出られなくなった（量ると、
   同じ道を一刻み〇.〇一秒以下で歩ませると、上司の隊は橋の袂の角で止まって渡れなかった。手勢の有無に関わらない）。
   そこで、淵をかすめる筋は、そのあいだの升の芯を辿り直す。斜めの一歩そのものが淵の角を切るなら、縦横の隣の升の芯を
   挟む。そのうえで、淵をかすめずに真っすぐ結べるいちばん遠い所まで一息に結ぶ（地点を増やしすぎない）。挟んだ地点の
   輪は 繕いの輪 とする（早く「着いた」として角を切らない）。升の並びそのもの（どの橋・浅瀬を通るか）は変えない
   （道の重みを変えると、城攻めの寄せ手が橋を避けて浅瀬へ回った：tests/tsukejiro）。升の並びが淵を通る（押し渡ると決めた
   隊や、渡り場が無い野）なら繕わない */
/* 細かく回る：二点（どちらも淵でない）を、そのまわりだけの細かい升（八歩）で、淵を通らずに結ぶ。斜めの一歩は、縦横の
   隣がどちらも淵でないときだけ（淵の角を切らない）。見つかれば、淵をかすめずに真っすぐ結べるところは一息に結んだ
   あいだの地点（終わりの点は含めない）を返す。見つからなければ null */
const 細升 = 8;
export function 細かく回る(A, Z) {
  const 余 = 64;
  const x0 = Math.max(0, Math.min(A.x, Z.x) - 余), y0 = Math.max(0, Math.min(A.y, Z.y) - 余);
  const x1 = Math.min(FIELD.w, Math.max(A.x, Z.x) + 余), y1 = Math.min(FIELD.h, Math.max(A.y, Z.y) + 余);
  const w = Math.max(1, Math.ceil((x1 - x0) / 細升)), h = Math.max(1, Math.ceil((y1 - y0) / 細升)), N = w * h;
  if (N > 40000) return null;
  const 升の芯 = (k) => ({ x: x0 + (k % w) * 細升 + 細升 / 2, y: y0 + ((k / w) | 0) * 細升 + 細升 / 2 });
  const 番 = (p) => Math.min(h - 1, Math.max(0, ((p.y - y0) / 細升) | 0)) * w + Math.min(w - 1, Math.max(0, ((p.x - x0) / 細升) | 0));
  const S = 番(A), T = 番(Z);
  const 通れ = new Uint8Array(N);
  for (let k = 0; k < N; k++) { const c = 升の芯(k); 通れ[k] = 水の名(terrainAt(c.x, c.y)) ? 0 : 1; }
  通れ[S] = 1; 通れ[T] = 1;
  const gc = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), 済 = new Uint8Array(N);
  const tx = T % w, ty = (T / w) | 0;
  const 見 = (k) => Math.hypot((k % w) - tx, ((k / w) | 0) - ty);
  const 開 = ヒープ(); gc[S] = 0; 開.push(S, 見(S));
  let 着 = false, 回 = 0;
  while (開.len() && 回++ < 60000) {
    const cur = 開.pop();
    if (cur === T) { 着 = true; break; }
    if (済[cur]) continue; 済[cur] = 1;
    const ci = cur % w, cj = (cur / w) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nk = nj * w + ni; if (済[nk] || !通れ[nk]) continue;
      if (di && dj && (!通れ[cj * w + ni] || !通れ[nj * w + ci])) continue;
      const c2 = gc[cur] + (di && dj ? Math.SQRT2 : 1);
      if (c2 < gc[nk]) { gc[nk] = c2; prev[nk] = cur; 開.push(nk, c2 + 見(nk)); }
    }
  }
  if (!着) return null;
  const 列 = [];
  for (let k = T; k !== -1; k = prev[k]) { 列.push(k); if (k === S) break; }
  列.reverse();
  const 並 = [A, ...列.slice(1, -1).map(升の芯), Z];
  const 出 = [];
  let i = 0;
  while (i < 並.length - 1) {
    let j = 並.length - 1;
    while (j > i + 1 && 淵をかすめる(並[i].x, 並[i].y, 並[j].x, 並[j].y)) j--;
    if (j < 並.length - 1) 出.push(並[j]);
    i = j;
  }
  return 出;
}
function 淵をかすめぬよう繕う(道, 番ら, 列, w, x0, y0, x1, y1) {
  const 芯 = (k) => ({ x: (k % w) * 升 + 升 / 2, y: ((k / w) | 0) * 升 + 升 / 2 });
  const 所 = (n) => (n === 0 ? { x: x0, y: y0 } : n === 列.length - 1 ? { x: x1, y: y1 } : 芯(列[n]));
  const 淵か = (p) => terrainAt(p.x, p.y) === "deep";
  const 出 = [];
  let 前 = { x: x0, y: y0 }, 前の番 = 0;
  for (let k = 0; k < 道.length; k++) {
    const 末 = 道[k], 末の番 = 番ら[k];
    let 繕う = 淵をかすめる(前.x, 前.y, 末.x, 末.y) && !淵か(前) && !淵か(末);
    for (let n = 前の番 + 1; 繕う && n < 末の番; n++) if (淵か(所(n))) 繕う = false;   // 升の並びが淵を通るなら、そのまま
    if (!繕う) { 出.push(末); 前 = 末; 前の番 = 末の番; continue; }
    /* あいだの升の芯を並べる（斜めの一歩が淵の角を切るなら、縦横の隣の升の芯を挟む） */
    const 並 = [前];
    for (let n = 前の番 + 1; n <= 末の番; n++) {
      const a = 列[n - 1], z = 列[n], di = (z % w) - (a % w), dj = ((z / w) | 0) - ((a / w) | 0);
      const A = 並[並.length - 1], Z = n === 末の番 ? 末 : 所(n);
      if (di && dj && 淵をかすめる(A.x, A.y, Z.x, Z.y)) {
        for (const 隣 of [a + di, a + dj * w]) {
          const C = 芯(隣);
          if (!淵か(C) && !淵をかすめる(A.x, A.y, C.x, C.y) && !淵をかすめる(C.x, C.y, Z.x, Z.y)) { 並.push(C); break; }
        }
      }
      並.push(Z);
    }
    /* 淵をかすめずに結べるいちばん遠い所まで、一息に結ぶ。隣の地点へさえ淵をかすめずに行けなければ（升より細い淵の
       割れ目が、岸の窪みと浅瀬・橋とのあいだにあるとき）、そのあいだを細かい升で探し直す（下の 細かく回る） */
    let i = 0;
    while (i < 並.length - 1) {
      let j = 並.length - 1;
      while (j > i + 1 && 淵をかすめる(並[i].x, 並[i].y, 並[j].x, 並[j].y)) j--;
      if (j === i + 1 && 淵をかすめる(並[i].x, 並[i].y, 並[j].x, 並[j].y)) {
        const 回り = 細かく回る(並[i], 並[j]);
        if (回り) for (const p of 回り) 出.push({ x: p.x, y: p.y, r: 繕いの輪 });
      }
      出.push(j === 並.length - 1 ? 末 : { x: 並[j].x, y: 並[j].y, r: 繕いの輪 });
      i = j;
    }
    前 = 末; 前の番 = 末の番;
  }
  return 出;
}

/* 川に深みのある野（実の場.渡り。battle/jitsu/watari.js）の道。

   川は幅十五〜二十五歩しかなく、四十八歩の升では、升の芯だけを見ても、升の内の割で量っても、川を挟む二つの岸を分けられない（川沿いの道を
   行く升まで重くなり、斜めの一歩は升の角で川を抜ける）。そこで、重さは深みを除いた升の割で量り、升から升への一歩ごとに、筋が深みを横切る長さを
   足す。橋は口が四十歩ほどしかないので、両の岸の口を網の点として足し、そこを通る。瀬は百八十歩あるので、升のままで通れる。
   返すのは、ほかの野と同じ曲がり角の並び。橋の口は 渡り場の輪 まで寄せる */
function 芯を据える(g) {
  if (g.芯x) return;
  const { w, h, 地 } = g, N = w * h; g.芯x = new Float32Array(N); g.芯y = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const x0 = (k % w) * 升, y0 = ((k / w) | 0) * 升; let x = x0 + 升 / 2, y = y0 + 升 / 2;
    /* 芯が深みに掛かる升は、升の内の、深みでない所（道か橋があれば、その上）へ芯をずらす */
    if (地[k] === "fukami") { let 良 = null; for (let b = 0; b < 6; b++) for (let a = 0; a < 6; a++) { const px = x0 + (a + 0.5) * 8, py = y0 + (b + 0.5) * 8, t = terrainAt(px, py); if (水の名(t)) continue; const v = Math.hypot(px - x, py - y) + (t === "road" || t === "bridge" ? 0 : t === "ford" ? 20 : 40); if (!良 || v < 良.v) 良 = { v, px, py }; } if (良) { x = 良.px; y = 良.py; } }
    g.芯x[k] = x; g.芯y[k] = y;
  }
}
function 深みの野の道(g, 目, x0, y0, x1, y1, 塞ぐ = null) {
  const { w, h } = g, 実 = 重さを引く(g, 目), 渡 = 実の場.渡り, N = w * h, 口 = 渡.橋の口, M = N + 口.length; 芯を据える(g);
  const 番 = (x, y) => Math.max(0, Math.min(h - 1, Math.floor(y / 升))) * w + Math.max(0, Math.min(w - 1, Math.floor(x / 升)));
  const S = 番(x0, y0), T = 番(x1, y1); if (S === T) return null;
  const X = (k) => (k === S ? x0 : k === T ? x1 : k >= N ? 口[k - N].x : g.芯x[k]), Y = (k) => (k === S ? y0 : k === T ? y1 : k >= N ? 口[k - N].y : g.芯y[k]);
  if (!g.口の升) { g.口の升 = new Map(); 口.forEach((p, i) => { const k = 番(p.x, p.y), ci = k % w, cj = (k / w) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = ci + di, b = cj + dj; if (a < 0 || b < 0 || a >= w || b >= h) continue; const m = b * w + a; if (!g.口の升.has(m)) g.口の升.set(m, []); g.口の升.get(m).push(N + i); } }); }
  const gc = new Float32Array(M).fill(Infinity), prev = new Int32Array(M).fill(-1), 済 = new Uint8Array(M), 開 = ヒープ(), 深重 = 目.fukami / 升;
  const 見 = (k) => Math.hypot(X(k) - x1, Y(k) - y1) / 升 * 0.9;
  const 深み長 = (a, b) => 渡.深みの長さ(X(a), Y(a), X(b), Y(b));
  const 塞がる = 塞ぐ && 塞ぐ.length ? (a, b) => 塞ぐ.some((s) => 交わる(X(a), Y(a), X(b), Y(b), s)) : null;
  const 試す = (cur, nk, 費え) => { const v = gc[cur] + 費え; if (v < gc[nk] && !(塞がる && 塞がる(cur, nk))) { gc[nk] = v; prev[nk] = cur; 開.push(nk, v + 見(nk)); } };
  gc[S] = 0; 開.push(S, 見(S)); let 着 = false, 回 = 0;
  while (開.len() && 回++ < 40000) {
    const cur = 開.pop(); if (cur === T) { 着 = true; break; } if (済[cur]) continue; 済[cur] = 1;
    if (cur >= N) {                                    // 橋の口。向こうの口と、まわりの升へ
      const p = 口[cur - N], 向 = N + p.対; if (!済[向]) 試す(cur, 向, Math.hypot(口[p.対].x - p.x, 口[p.対].y - p.y) / 升 * 目.bridge);
      const k0 = 番(p.x, p.y), ci = k0 % w, cj = (k0 / w) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = ci + di, b = cj + dj; if (a < 0 || b < 0 || a >= w || b >= h) continue; const nk = b * w + a; if (!済[nk] && !深み長(cur, nk)) 試す(cur, nk, Math.hypot(X(nk) - p.x, Y(nk) - p.y) / 升 * 実.重[nk]); }
      continue;
    }
    const ci = cur % w, cj = (cur / w) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = ci + di, nj = cj + dj; if ((!di && !dj) || ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nk = nj * w + ni; if (済[nk]) continue; const 歩 = di && dj ? Math.SQRT2 : 1;
      試す(cur, nk, ((実.重[cur] + 実.重[nk]) / 2) * 歩 / 実の場.坂の割((実.高[nk] - 実.高[cur]) / (升 * 歩)) + (実.深み[cur] || 実.深み[nk] ? 深み長(cur, nk) * 深重 : 0));
    }
    for (const nk of g.口の升.get(cur) || []) if (!済[nk] && !深み長(cur, nk)) 試す(cur, nk, Math.hypot(X(nk) - X(cur), Y(nk) - Y(cur)) / 升 * 実.重[cur]);
  }
  if (!着) return null;
  const 列 = []; for (let k = T; k !== -1; k = prev[k]) { 列.push(k); if (k === S) break; } 列.reverse();
  /* 曲がり角だけを残す（ほかの野と同じ、曲がったあとの初めの升）。橋の口は必ず残す */
  const 点 = 列.map((k) => ({ x: X(k), y: Y(k), k })), 残 = [0]; let 前の向き = null;
  for (let n = 1; n < 列.length; n++) {
    const a = 列[n - 1], z = 列[n], 口か = z >= N; if (n === 列.length - 1) { 残.push(n); break; }
    if (口か) { 残.push(n); 前の向き = null; continue; }
    const v = a >= N ? null : `${(z % w) - (a % w)},${((z / w) | 0) - ((a / w) | 0)}`; if (v === null || v !== 前の向き) 残.push(n); 前の向き = v;
  }
  /* 角と角を結ぶ筋が水（淵・深み）をかすめるなら、あいだの升の芯を挟む。となりどうしの芯さえ結べなければ、まわりを細かい升で探す（細かく回る）。
     それでも無ければ、深みを渉ると決めた一歩なので、そのまま */
  const 出 = [], 終 = 列.length - 1, 地点 = (n, r) => ({ x: 点[n].x, y: 点[n].y, r: n === 終 ? 40 : 点[n].k >= N ? 渡り場の輪 : r }), 水か = (n) => 水の名(terrainAt(点[n].x, 点[n].y));
  for (let q = 1; q < 残.length; q++) {
    let i = 残[q - 1]; const j = 残[q];
    if (!淵をかすめる(点[i].x, 点[i].y, 点[j].x, 点[j].y)) { 出.push(地点(j, 52)); continue; }
    while (i < j) {
      let m = j; while (m > i + 1 && 淵をかすめる(点[i].x, 点[i].y, 点[m].x, 点[m].y)) m--;
      if (m === i + 1 && !水か(i) && !水か(m) && !(MAP && (城の域か(点[i].x, 点[i].y) || 城の域か(点[m].x, 点[m].y))) && 淵をかすめる(点[i].x, 点[i].y, 点[m].x, 点[m].y)) { const 回り = 細かく回る(点[i], 点[m]); if (回り && 道のり([...回り, 点[m]], 点[i].x, 点[i].y) < 260) for (const p of 回り) 出.push({ x: p.x, y: p.y, r: 繕いの輪 }); }
      出.push(地点(m, m === j ? 52 : 繕いの輪)); i = m;
    }
  }
  return 出;
}

/* 道のりの図。ある所（x0, y0）から野のどの升へも、道さがしと同じ勘定（通りにくさ）でどれだけ掛かるかを一度に出す。
   柵の場を選ぶ（saku.js 場を選ぶ）のに使う。返すのは { w, h, 升, 値, 重 }。値も重も「平地の歩」に直してある */
export function 道のりの図(x0, y0) {
  const g = 網を張る(), { w, h, 地 } = g, N = w * h, 実 = 重さを引く(g, 実の目);
  const 重 = 実 ? 実.重込 || 実.重 : new Float32Array(N), 値 = new Float32Array(N).fill(Infinity), 済 = new Uint8Array(N);
  if (!実) for (let k = 0; k < N; k++) 重[k] = 費(地[k], 通りにくさ);
  const S = Math.max(0, Math.min(h - 1, Math.floor(y0 / 升))) * w + Math.max(0, Math.min(w - 1, Math.floor(x0 / 升)));
  const 開 = ヒープ(); 値[S] = 0; 開.push(S, 0);
  while (開.len()) {
    const cur = 開.pop(); if (済[cur]) continue; 済[cur] = 1;
    const ci = cur % w, cj = (cur / w) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = ci + di, nj = cj + dj; if ((!di && !dj) || ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nk = nj * w + ni; if (済[nk]) continue;
      const 歩 = di && dj ? Math.SQRT2 : 1;
      const v = 値[cur] + (重[cur] + 重[nk]) / 2 * 升 * 歩 / (実 ? 実の場.坂の割((実.高[nk] - 実.高[cur]) / (升 * 歩)) : 1);
      if (v < 値[nk]) { 値[nk] = v; 開.push(nk, v); }
    }
  }
  return { w, h, 升, 値, 重 };
}
/* 柵を引いたとき、敵（図ら：敵の点それぞれからの 道のりの図）が柵の裏（柵の芯から 奥 歩うしろ）へ回って出る道のりは、柵の無い
   ときよりどれだけ延びるか。裏から逆に辿り、柵の線の延長を柵の外で越えた升で、敵からの図と継ぐ（柵の前の側はもう辿らない）。
     線 … { mx, my, ux, uy, 半 }（芯・敵へ向かう向き・柵の幅の半分）。底 … 敵の点ごとの、線の前の升の図の値のいちばん小さいもの
     限 … これより長い延びは、みな同じとみる（歩）
   返すのは敵の点ごとの延び（歩）。裏が川の中などで立てなければ null */
export function 回り道の延び(図ら, 線, 底, { 奥 = 90, 限 = 1200 } = {}) {
  const { w, h, 重 } = 図ら[0], { mx, my, ux, uy, 半 } = 線;
  const tx = mx - ux * 奥, ty = my - uy * 奥; if (tx < 10 || ty < 10 || tx > FIELD.w - 10 || ty > FIELD.h - 10) return null;
  const T = Math.floor(ty / 升) * w + Math.floor(tx / 升); if (重[T] > 3.5) return null;
  // 作業の帳は図に持たせて使い回し、触れた升だけを戻す（候補ごとに盤のすべてを作り直さない）
  const 帳 = 図ら[0].帳 || (図ら[0].帳 = { 値: new Float32Array(w * h).fill(Infinity), 済: new Uint8Array(w * h), 触: [] }), { 値, 済, 触 } = 帳;
  for (const k of 触) { 値[k] = Infinity; 済[k] = 0; } 触.length = 0;
  const 素 = 図ら.map((z) => z.値[T]), 良 = 素.map((v) => v + 限), 開 = ヒープ(); 値[T] = 0; 触.push(T); 開.push(T, 0);
  const 前後 = (i, j) => ((i + 0.5) * 升 - mx) * ux + ((j + 0.5) * 升 - my) * uy, 横 = (i, j) => ((j + 0.5) * 升 - my) * ux - ((i + 0.5) * 升 - mx) * uy;
  while (開.len()) {
    const cur = 開.pop(); if (済[cur]) continue; 済[cur] = 1;
    const r = 値[cur]; if (良.every((v, k) => r + 底[k] >= v)) break;
    const ci = cur % w, cj = (cur / w) | 0, f0 = 前後(ci, cj), s0 = 横(ci, cj);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = ci + di, nj = cj + dj; if ((!di && !dj) || ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nk = nj * w + ni, v = r + (重[cur] + 重[nk]) / 2 * 升 * (di && dj ? Math.SQRT2 : 1), f1 = 前後(ni, nj);
      if (f1 > 0) {
        const s1 = 横(ni, nj), t = f0 >= 0 ? 0 : -f0 / (f1 - f0);
        if (Math.abs(s0 + (s1 - s0) * t) < 半 + 升 / 2) continue;                   // 柵に塞がれている
        for (let k = 0; k < 図ら.length; k++) { const u = v + 図ら[k].値[nk]; if (u < 良[k]) 良[k] = u; }
      } else if (!済[nk] && v < 値[nk]) { if (値[nk] === Infinity) 触.push(nk); 値[nk] = v; 開.push(nk, v); }
    }
  }
  return 良.map((v, k) => Math.max(0, v - 素[k]));
}

/* この道は、真っすぐ行くのと比べてどれほど高くつくか。
   回り道が法外なら、道さがしを捨てて真っすぐ行かせる目安に使う。 */
export function 道のり(道, x0, y0) {
  let d = 0, px = x0, py = y0;
  for (const p of 道) { d += Math.hypot(p.x - px, p.y - py); px = p.x; py = p.y; }
  return d;
}
