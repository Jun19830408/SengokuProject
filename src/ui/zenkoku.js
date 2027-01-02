/* 全国の地図の絵。
   下絵（実際の標高・森・川を焼いた絵の札）・勢力の色・境の線・道を、一枚の控えに描いておき、指を動かすあいだは控えを貼るだけにする。
   焼くのは重いので、見える所から先に、足りない所だけを焼く（下の 焼き）。遊ぶ人の申し出：「全国マップですが非常にいいと思います。しかし、重すぎますね。もう少し軽くしてください」
   境は一本ずつ格を決めて、一度だけ引く：持ち主の家が違えば勢力の境、国が違えば国境、同じ国の中なら郡境（寄ったときだけ）、同じ郡を城ごとに分けた所は引かない。 */
import { MAPW, MAPH, px, py } from "../data/geo.js";
import { GUN } from "../data/gun.js";
import { 印の所 } from "../data/shirushi.js";
import { buildTerrainCanvas } from "../core/terrainCanvas.js";

/* 札の置き場。頁と同じ置き場の zenkoku/。住所の末尾の「/」を省いて開いた頁（…/shisaku3）でも届くように、そのときは頁の名を頭に付ける。
   決め方は合戦の盤の元（battle/jitsu/michiba.js 場の置き場）と同じ。ただし、その部品をここで読み込んではいけない。
   この部品は題名の画面から読まれるので、合戦の部品が先に立ち上がる順になり、柵（battle/saku.js）が地の障りとして登録されなくなる */
const 置場 = () => { const p = typeof window === "undefined" || !window.location ? "" : window.location.pathname || "", 末 = p.slice(p.lastIndexOf("/") + 1); return (末 && !末.includes(".") ? 末 + "/" : "") + "zenkoku/"; };
const 元 = { 状: 0, 境: [], 道: [], 郡路: new Map(), 札: { 2: new Set(), 4: new Set() }, 絵: new Map(), 版: 0 };
let 報せる = () => {};
let 報 = 0;
export const 地図の報せ = (f) => { 報せる = f || (() => {}); if (!f) 控えを捨てる(); };      // 画面を離れるときは控えも捨てる（次の画面に、別の盤の家の色が一瞬でも出ないように）
/* 画面へ報せる種：「元」＝地図の元が届いた・読めないと分かった（名の置き方から描き直す）。「札」＝絵の札が届いた、「焼」＝焼き上がった（どちらも貼り直すだけでよい） */
const 知らせる = () => { 元.版 += 1; 報せる("元"); };
const まとめて知らせる = () => { 元.版 += 1; if (!報) 報 = setTimeout(() => { 報 = 0; 次を決める(); 報せる("札"); }, 60); };      // 札は続けて何枚も届く。一枚ごとに描き直さない
function 絵(名) {
  let e = 元.絵.get(名);
  if (e && !(e.誤 && performance.now() - e.始 > 15000)) { e.時 = performance.now(); return e.済 ? e.im : null; }      // 届かなかった札は、十五秒おいて取り直す
  e = { im: new Image(), 済: false, 時: performance.now(), 始: performance.now() }; 元.絵.set(名, e);
  e.im.onload = () => { const 済む = () => { e.済 = true; まとめて知らせる(); }; if (e.im.decode) e.im.decode().then(済む, 済む); else 済む(); }; e.im.onerror = () => { e.誤 = true; };
  e.im.src = 置場() + 名 + ".webp";
  /* 絵を開いておく枚数を抑える（一枚で約一MBを使う）。二十八枚を超えたら古い札から捨てる。ただし、いまの眺めで使っている札は残す（広い画面では、眺めだけで二十八枚を超える） */
  if (元.絵.size > 28) { let 古 = null; for (const [k, v] of 元.絵) if (k !== "0" && v.時 < 焼き.始 && (!古 || v.時 < 古[1].時)) 古 = [k, v]; if (古) 元.絵.delete(古[0]); }
  return null;
}
export const 地図は整ったか = () => 元.状 === 2;
export const 地図は読めぬか = () => 元.状 === -1;
/* もとの下絵（手描きの海岸と山）。新しい地図の札が読めないとき（書類を手元で開いたときなど）だけ、そのとき初めて作る */
let もとの下絵 = null;
export const 古い下絵 = () => (もとの下絵 || (もとの下絵 = typeof document === "undefined" ? null : buildTerrainCanvas()));
/* 札が届くまでのあいだの眺め。海の色だけ敷き、引きの絵が先に届いていれば、それを見せる */
export function 地図を待つ(ctx, view, W, H) { ctx.fillStyle = "#4A7496"; ctx.fillRect(0, 0, W, H); const 引 = 元.状 ? 絵("0") : null, s = view.s; if (引) ctx.drawImage(引, -view.x * s + W / 2, -view.y * s + H / 2, MAPW * s, MAPH * s); }
export function 地図を取り寄せる() {
  if (元.状 || typeof fetch === "undefined" || typeof Image === "undefined" || typeof document === "undefined") return;      // 絵を読む仕組みの無い所（試験の環境）では取り寄せない
  元.状 = 1; 絵("0"); 取りに行く(0);
}
/* つながりが切れていて届かなければ、もとの下絵に替えて描き、三十秒おきに二十度まで取り直す。届けば新しい地図に替わる */
function 取りに行く(度) {
  fetch(置場() + "moto.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    for (const k of [2, 4]) for (const [i, j] of d.札[k]) 元.札[k].add(i * 1000 + j);
    元.境 = d.境.map((r) => 線にする(r, 2)); 元.道 = d.道.map((r) => ({ 種: r[0], 端: [r[1], r[2]], ...線にする([0, 0, ...r.slice(3)], 2) })); 元.無郡 = d.無郡; 元.川名 = d.川名 || [];
    引く区間(元.道).forEach((v, n) => { const r = 元.道[n], p = r.ps; r.路 = new Path2D(); for (const [a, b] of v) { r.路.moveTo(p[a * 2], p[a * 2 + 1]); for (let i = a + 1; i <= b; i++) r.路.lineTo(p[i * 2], p[i * 2 + 1]); } });
    元.湖ら = (d.湖 || []).map((r) => { const l = 線にする([0, 0, ...r], 2); l.路.closePath(); return l; });
    輪にする(); 元.状 = 2; 知らせる();
  }).catch(() => { if (元.状 !== 2) { if (元.状 !== -1) { 元.状 = -1; 知らせる(); } if (度 < 20) setTimeout(() => 取りに行く(度 + 1), 30000); } });
}
function 線にする(r, k) {
  const ps = new Float32Array(r.slice(k)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < ps.length; i += 2) { x0 = Math.min(x0, ps[i]); x1 = Math.max(x1, ps[i]); y0 = Math.min(y0, ps[i + 1]); y1 = Math.max(y1, ps[i + 1]); }
  const 路 = new Path2D(); 路.moveTo(ps[0], ps[1]); for (let i = 2; i < ps.length; i += 2) 路.lineTo(ps[i], ps[i + 1]);
  return { 左: r[0], 右: r[1], ps, x0, y0, x1, y1, 路 };
}
/* 道どうしが同じ筋を通る区間は、格の高い道（街道・山道・難所・海路の順）の一本だけを引く。破線の道が二本重なると、互いのすき間を埋め合って、実線（街道）に見えた。
   線の元は、同じ筋を通る道に同じ点を持たせてある（tools/zenkoku/e7h_awaseru.py 点をそろえる）ので、線分の両端の点で見分ける。返すのは、道ごとの、引く点の番（始めと終わり）の並び */
export function 引く区間(道ら) {
  const 済 = new Set(), 出 = 道ら.map(() => []), 鍵 = (p, i) => Math.round(p[i] * 10) * 100000 + Math.round(p[i + 1] * 10);
  for (const 種 of [0, 1, 2, 3]) 道ら.forEach((r, n) => {
    if (r.種 !== 種) return; const p = r.ps, 末 = p.length / 2 - 1; let 始 = -1;
    for (let i = 0; i < 末; i++) { const a = 鍵(p, i * 2), b = 鍵(p, i * 2 + 2), k = a < b ? a + "," + b : b + "," + a; if (済.has(k)) { if (始 >= 0) 出[n].push([始, i]); 始 = -1; } else { 済.add(k); if (始 < 0) 始 = i; } }
    if (始 >= 0) 出[n].push([始, 末]);
  });
  return 出;
}
/* 郡ごとの囲みの輪。線の端どうしを結ぶ。郡を左に見る向きに揃える（隣り合う郡を一つの塗りに重ねたとき、継ぎ目が出ない） */
function 輪にする() {
  const 持 = new Map(), 足す = (k, l, 逆) => { if (k < 0) return; if (!持.has(k)) 持.set(k, []); 持.get(k).push({ l, 逆 }); };
  for (const l of 元.境) { 足す(l.左, l, false); 足す(l.右, l, true); }
  const 鍵 = (x, y) => Math.round(x * 10) * 100000 + Math.round(y * 10);
  for (const [k, L] of 持) {
    const 始 = new Map(), 残 = new Set(L), 路 = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of L) { const p = q.l.ps, n = p.length, a = q.逆 ? 鍵(p[n - 2], p[n - 1]) : 鍵(p[0], p[1]); q.尾 = q.逆 ? 鍵(p[0], p[1]) : 鍵(p[n - 2], p[n - 1]); if (!始.has(a)) 始.set(a, []); 始.get(a).push(q); q.頭 = a; x0 = Math.min(x0, q.l.x0); y0 = Math.min(y0, q.l.y0); x1 = Math.max(x1, q.l.x1); y1 = Math.max(y1, q.l.y1); }
    for (const q0 of L) {
      if (!残.has(q0)) continue;
      let q = q0, 初 = true;
      while (q) {
        残.delete(q); const p = q.l.ps, n = p.length;
        if (q.逆) for (let i = n - 2; i >= 0; i -= 2) { if (初) { 路.moveTo(p[i], p[i + 1]); 初 = false; } else 路.lineTo(p[i], p[i + 1]); }
        else for (let i = 0; i < n; i += 2) { if (初) { 路.moveTo(p[i], p[i + 1]); 初 = false; } else 路.lineTo(p[i], p[i + 1]); }
        if (q.尾 === q0.頭) break;
        q = (始.get(q.尾) || []).find((z) => 残.has(z)) || null;
      }
      路.closePath();
    }
    元.郡路.set(k, { 路, x0, y0, x1, y1 });
  }
}
function 持ち主ら(g) {
  const 印 = g.castles.map((c) => c.faction).join();
  if (元.主の印 === 印) return 元.主;
  const 家 = new Map(g.castles.map((c) => [c.id, c.faction])), 主 = new Map();
  for (const k of 元.郡路.keys()) { const 城 = k >= 2000 ? (元.無郡[k] || null) : GUN[k] && GUN[k].城; 主.set(k, 城 ? 家.get(城) || null : null); }
  元.主の印 = 印; 元.主 = 主;
  return 主;
}
const 国 = (k) => (k >= 2000 ? "蝦夷" : (GUN[k] || {}).国), 郡名 = (k) => (k >= 2000 ? k : (GUN[k] || {}).元 || (GUN[k] || {}).名);
const 締 = (v, a, b) => Math.max(a, Math.min(b, v)), 混 = (a, b, t) => a + (b - a) * 締(t, 0, 1);
/* 線の片側に、幅 w（地図の目）の帯を敷くための、ずらした道 */
function ずらす(路, ps, w, 始 = 0, 終 = ps.length / 2 - 1) {
  const n = ps.length / 2; let px = 0, py = 0;
  for (let i = 始; i <= 終; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = ps[b * 2] - ps[a * 2], dy = ps[b * 2 + 1] - ps[a * 2 + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    px = ps[i * 2] + dy * w; py = ps[i * 2 + 1] - dx * w; if (i > 始) 路.lineTo(px, py); else 路.moveTo(px, py);
  }
}
/* 長い線を十二区ずつに分けて、それぞれを囲む四角を持つ。線の片側の帯を焼くとき、焼く所から離れた点まで並べないため */
const 区の長さ = 12;
function 区に分ける(l) { const ps = l.ps, n = ps.length / 2 - 1, m = Math.ceil(n / 区の長さ), v = new Float32Array(m * 4); for (let j = 0; j < m; j++) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = j * 区の長さ; i <= Math.min(n, (j + 1) * 区の長さ); i++) { a = Math.min(a, ps[i * 2]); b = Math.min(b, ps[i * 2 + 1]); c = Math.max(c, ps[i * 2]); d = Math.max(d, ps[i * 2 + 1]); } v.set([a, b, c, d], j * 4); } return (l.区 = v); }
/* 控え。い＝いま見せているもの、下＝裏で焼いている途中のもの、空＝使い回す板。回＝縮尺や家の色が替わって焼いた数、足＝帯や札の所だけを焼き足した数。
   焼くのは重いので、三つに分けて手間を減らす。
     全 … 縮尺や家の色が替わったとき。まず画面に見える所だけを焼いて差し替える（早くくっきりさせる）。画面の外の余りは、指が止まってから足す
     足 … 引きずって動いたとき。重なる所は前の控えから写し、新しく見えてくる帯だけを焼く。絵の札があとから届いたときは、その札の所だけを焼き直す
   どちらも途中で手を休めながら焼く。yield の所で手を止め、指の動きや描き直しを先に通す */
export const 焼き = { い: null, 下: null, 空: null, 回: 0, 足: 0, 手: 0, 始: 0 };      // 手＝次に焼くものを決める待ち
/* 板 q のうち、域（板の画素の四角 [左, 上, 右, 下]）だけを焼く。線の帯は隣の域からはみ出してくるので、線は少し広めに拾う。域の継ぎ目で絵がずれないよう、どの域も同じ縮尺・同じ画素の目で描く */
function* 焼く(q, 域, g) {
  const { cv, x, y, s, dpr } = q, c = cv.getContext("2d"), w = cv.width, h = cv.height, k = s * dpr, ox = w / 2 - x * k, oy = h / 2 - y * k, [X0, Y0, X1, Y1] = 域;
  c.save(); try {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.setLineDash([]); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.beginPath(); c.rect(X0, Y0, X1 - X0, Y1 - Y0); c.clip();
  const 倍 = k > 2.5 ? 4 : k > .85 ? 2 : 0, 札の番 = (倍) => { const 目 = 512 / 倍; return [Math.max(0, Math.floor((X0 - ox) / k / 目)), Math.floor((X1 - 1 - ox) / k / 目), Math.max(0, Math.floor((Y0 - oy) / k / 目)), Math.floor((Y1 - 1 - oy) / k / 目), 目]; };
  /* 下に敷く二倍の札は、上に重なる四倍の札がすべて揃うなら要らない（取り寄せもしない） */
  const 上で隠れる = (i, j) => { const [a0, a1, b0, b1] = 札の番(4); for (let b = Math.max(b0, j * 2); b <= Math.min(b1, j * 2 + 1); b++) for (let a = Math.max(a0, i * 2); a <= Math.min(a1, i * 2 + 1); a++) if (!元.札[4].has(a * 1000 + b)) return false; return true; };
  const 敷き詰まる = (倍) => { const [a0, a1, b0, b1] = 札の番(倍); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const e = 元.札[倍].has(a * 1000 + b) && 元.絵.get(`${倍}/${a}_${b}`); if (!e || !e.済) return false; } return true; };      // その所の札が、もうすべて手元にある
  if (!倍 || !(敷き詰まる(倍) || (倍 === 4 && 敷き詰まる(2)))) { c.fillStyle = "#4A7496"; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); const 引 = 絵("0"); if (引) c.drawImage(引, ox, oy, MAPW * k, MAPH * k); else q.欠.set("0", null); }      // いちばん下の粗い絵。札ですっかり隠れるなら描かない
  const 札を敷く = function* (倍, 下敷き) {
    const [i0, i1, j0, j1, 目] = 札の番(倍);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!元.札[倍].has(i * 1000 + j) || (下敷き && 上で隠れる(i, j))) continue; const 名 = `${倍}/${i}_${j}`, im = 絵(名), a = Math.round(ox + i * 目 * k), b = Math.round(oy + j * 目 * k), a2 = Math.round(ox + (i + 1) * 目 * k), b2 = Math.round(oy + (j + 1) * 目 * k);
      if (!im) { q.欠.set(名, [a, b, a2, b2]); continue; } c.drawImage(im, a, b, a2 - a, b2 - b); yield 1.2;
    }
  };
  yield 4.5; if (倍 === 4) yield* 札を敷く(2, true); if (倍) yield* 札を敷く(倍, false);
  if (元.状 !== 2) return;
  c.setTransform(k, 0, 0, k, ox, oy);
  const 一 = 1 / s, 細 = 締(s / .62, .34, 1), 食 = 20 * 一, wx0 = (X0 - ox) / k, wx1 = (X1 - ox) / k, wy0 = (Y0 - oy) / k, wy1 = (Y1 - oy) / k;       // 一＝画面の一画素ぶんの目。細＝全国を一目で見る眺めほど、境の線を細くする割。食＝隣からはみ出してくる線の帯の幅
  const 見 = (q) => q.x1 >= wx0 - 食 && q.x0 <= wx1 + 食 && q.y1 >= wy0 - 食 && q.y0 <= wy1 + 食, 主 = 持ち主ら(g);
  const 片帯 = (路, l, w) => { const v = l.区 || 区に分ける(l), m = v.length / 4, 末 = l.ps.length / 2 - 1; let 始 = -1; for (let j = 0; j <= m; j++) { const 内 = j < m && v[j * 4 + 2] >= wx0 - 食 && v[j * 4] <= wx1 + 食 && v[j * 4 + 3] >= wy0 - 食 && v[j * 4 + 1] <= wy1 + 食; if (内) { if (始 < 0) 始 = j; } else if (始 >= 0) { ずらす(路, l.ps, w, 始 * 区の長さ, Math.min(末, j * 区の長さ)); 始 = -1; } } };
  /* 家の色。引いた眺めほど濃く（誰の土地か）、寄るほど薄く（土地の姿） */
  const 塗 = s < 1 ? .46 : s < 3 ? 混(.40, .22, (s - 1) / 2) : 混(.22, .08, (s - 3) / 4);
  const 明 = s < 3 ? .17 : 混(.17, .08, (s - 3) / 3), 色割 = 混(.9, .6, (s - .8) / 1.6), 塗割 = 混(.55, .3, (s - .8) / 1.6);      // 明＝土地を少し明るく沈める割。色割・塗割＝家の色を、色合いとして重ねる割と、上から塗る割
  const 陸 = new Path2D(), 家ら = new Map(); for (const [n, r] of 元.郡路) { if (!見(r)) continue; 陸.addPath(r.路); const f = 主.get(n); if (!f) continue; let 路 = 家ら.get(f); if (!路) 家ら.set(f, 路 = new Path2D()); 路.addPath(r.路); }
  c.globalAlpha = 明; c.fillStyle = "#F2EACB"; c.fill(陸, "nonzero"); yield 1.4;
  for (const [f, 路] of 家ら) { c.globalCompositeOperation = "color"; c.globalAlpha = Math.min(1, 塗 * 色割); c.fillStyle = (g.factions[f] || {}).color || "#888"; c.fill(路, "nonzero"); yield .3; }
  c.globalCompositeOperation = "source-over"; for (const [f, 路] of 家ら) { c.globalAlpha = Math.min(1, 塗 * 塗割); c.fillStyle = (g.factions[f] || {}).color || "#888"; c.fill(路, "nonzero"); yield; }
  /* 郡の内の小さな湖。家の色がかかって紫や赤に見えるので、下絵の湖の色で塗り直す（島は残る） */
  { const 湖 = new Path2D(); let 有 = false; for (const r of 元.湖ら) if (見(r)) { 湖.addPath(r.路); 有 = true; } if (有) { c.globalAlpha = 1; c.fillStyle = "#6793AB"; c.fill(湖, "evenodd"); if (s > 1) { c.globalAlpha = .6; c.lineWidth = 締(.5 + s * .1, .6, 1.2) * 一; c.strokeStyle = "#16303C"; c.stroke(湖); c.globalAlpha = 1; } yield; } }
  /* 海岸。海の側に明るい帯、境目に暗い細い線（青い家の色がかぶっても、陸と海を見分けられる） */
  { const 岸 = new Path2D(), 沖 = new Path2D(), 幅 = 締(2 + s * 1.1, 2.5, 7) * 細; for (const l of 元.境) { if ((l.左 >= 0) === (l.右 >= 0) || !見(l)) continue; 岸.addPath(l.路); 片帯(沖, l, (l.左 < 0 ? 1 : -1) * 幅 / 2 * 一); } c.lineCap = "butt"; c.lineJoin = "round"; c.globalAlpha = .3; c.lineWidth = 幅 * 一; c.strokeStyle = "#D6ECF2"; c.stroke(沖); yield 1.4; c.globalAlpha = .5; c.lineWidth = 幅 * .45 * 一; const 渚 = new Path2D(); for (const l of 元.境) { if ((l.左 >= 0) === (l.右 >= 0) || !見(l)) continue; 片帯(渚, l, (l.左 < 0 ? 1 : -1) * 幅 * .22 * 一); } c.stroke(渚); yield .9; c.globalAlpha = .78; c.lineWidth = 締(.7 + s * .14, .8, 1.5) * 細 * 一; c.strokeStyle = "#16303C"; c.stroke(岸); c.globalAlpha = 1; } yield .6;
  /* 道。山や川と同じ「土地のもの」なので、境の線より下に置く */
  c.lineCap = "round"; c.lineJoin = "round";
  if (s > .5) {
    const 太 = 締(.8 + s * .42, 1, 3); for (const 種 of [3, 2, 1, 0]) {
      if (種 && s < 1.1) continue; if (種 === 2 && s < 1.6) continue;
      const 路 = new Path2D(); let 有 = false; for (const r of 元.道) if (r.種 === 種 && 見(r)) { 路.addPath(r.路); 有 = true; } if (!有) continue;
      if (種 === 3) { c.globalAlpha = .55; c.setLineDash([4 * 一, 5 * 一]); c.lineWidth = 1.3 * 一; c.strokeStyle = "#F4F8FA"; c.stroke(路); c.setLineDash([]); yield; continue; }
      const 幅 = 太 * [1, .78, .6][種]; c.setLineDash([]); c.globalAlpha = [.62, .5, .4][種]; c.lineWidth = (幅 + 1.5) * 一; c.strokeStyle = "#4A3214"; c.stroke(路);
      c.globalAlpha = [.98, .92, .85][種]; c.lineWidth = 幅 * 一; c.strokeStyle = ["#FFE9B4", "#F6DDA6", "#EBD3A0"][種]; if (種) c.setLineDash(種 === 1 ? [6 * 一, 4 * 一] : [1.5 * 一, 4 * 一]); c.stroke(路); c.setLineDash([]); yield 1;
    }
  }
  /* 境。一本ずつ格を決めて、一度だけ引く */
  const 郡境 = new Path2D(), 国境 = new Path2D(), 勢境 = new Path2D(), 帯 = new Map(), 帯幅 = 締(5 + s * 2.2, 6, 16) * 細; let 郡有 = false;
  for (const l of 元.境) {
    if (l.左 < 0 || l.右 < 0 || !見(l)) continue; const a = 主.get(l.左), b = 主.get(l.右);
    if (a !== b) { 勢境.addPath(l.路); for (const [f, 向] of [[a, 1], [b, -1]]) { if (!f) continue; if (!帯.has(f)) 帯.set(f, []); 帯.get(f).push([l, 向]); } }
    else if (国(l.左) !== 国(l.右)) 国境.addPath(l.路);
    else if (s > 3 && 郡名(l.左) !== 郡名(l.右)) { 郡境.addPath(l.路); 郡有 = true; }
  }
  yield; if (郡有) { c.globalAlpha = 混(.25, .6, (s - 3) / 1.5); c.setLineDash([1.6 * 一, 3.6 * 一]); c.lineWidth = 1.2 * 一; c.strokeStyle = "#1E1608"; c.stroke(郡境); c.setLineDash([]); }
  c.globalAlpha = .34; c.lineWidth = 2.8 * 細 * 一; c.strokeStyle = "#FFF8E4"; c.stroke(国境); c.globalAlpha = .82; c.lineWidth = 1.15 * 細 * 一; c.setLineDash([8 * 一, 3 * 一, 1.5 * 一, 3 * 一]); c.strokeStyle = "#2A1E0C"; c.stroke(国境); c.setLineDash([]); yield;
  for (const [f, L] of 帯) for (const [割, 濃] of 帯幅 > 9 ? [[1, .12], [.84, .13], [.68, .14], [.52, .16], [.36, .18], [.2, .2]] : [[1, .22], [.64, .26], [.32, .32]]) { const ww = 帯幅 * 割 * 一, 路 = new Path2D(); for (const [l, 向] of L) 片帯(路, l, 向 * ww / 2); c.lineCap = "butt"; c.globalAlpha = 濃; c.lineWidth = ww; c.strokeStyle = (g.factions[f] || {}).color || "#888"; c.stroke(路); yield; }
  c.lineCap = "round";
  c.globalAlpha = .5; c.lineWidth = 3.6 * 細 * 一; c.strokeStyle = "#FFF6DC"; c.stroke(勢境); c.globalAlpha = .95; c.lineWidth = 2 * 細 * 一; c.strokeStyle = "#1E1408"; c.stroke(勢境); yield 1;
  c.globalAlpha = 1;
  } finally { c.restore(); }
}
const 余 = 140;                                     // 控えを、画面の外へどれだけ広く焼いておくか（画面の目）
let 望 = null;                                      // いま見せたい所 { x, y, s, W, H, dpr, 印, g, 動, 刻, 速 }。動＝所か縮尺が最後に動いた時、刻＝最後に描いた時、速＝引きずる速さ（一ミリ秒に動く画面の目。横と縦）
const 合う = (q) => !!q && !!望 && q.s === 望.s && q.W === 望.W && q.H === 望.H && q.dpr === 望.dpr && q.印 === 望.印;
/* 板の上で、画面に見える所（板の画素の四角） */
const 見える所 = (q) => { const k = q.s * q.dpr, a = q.cv.width / 2 + (望.x - q.x) * k, b = q.cv.height / 2 + (望.y - q.y) * k, hw = q.W * q.dpr / 2, hh = q.H * q.dpr / 2; return [a - hw, b - hh, a + hw, b + hh]; };
/* 四角 全 から、四角 有 を引いた残り（四つまで） */
export function 残りの域(全, 有) {
  const [a, b, c, d] = 全; if (!有) return [全]; const p = Math.max(a, 有[0]), q = Math.max(b, 有[1]), r = Math.min(c, 有[2]), t = Math.min(d, 有[3]); if (p >= r || q >= t) return [全];
  return [[a, b, c, q], [a, t, c, d], [a, q, p, t], [r, q, c, t]].filter((v) => v[0] < v[2] && v[1] < v[3]);
}
/* 欠けたまま焼いた札のうち、あとから届いたもの */
const 届いた札 = (q) => [...q.欠.keys()].filter((n) => { const e = 元.絵.get(n); return e && e.済; });
function 板を出す(種, x, y) {
  const cv = 焼き.空 || document.createElement("canvas"), w = Math.round((望.W + 余 * 2) * 望.dpr), h = Math.round((望.H + 余 * 2) * 望.dpr); 焼き.空 = null; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const q = { 種, cv, x, y, s: 望.s, W: 望.W, H: 望.H, dpr: 望.dpr, 印: 望.印, 欠: new Map(), 有: null, 仕: null };
  /* この眺めで使う札に、使った時を記す（焼き足すときは一部の札しか開かないので、記しておかないと、使っている札まで捨てられる） */
  焼き.始 = performance.now(); const k = q.s * q.dpr; for (const 倍 of k > 2.5 ? [4, 2] : k > .85 ? [2] : []) { const 目 = 512 / 倍, hw = w / 2 / k, hh = h / 2 / k; for (let j = Math.floor((y - hh) / 目); j <= (y + hh) / 目; j++) for (let i = Math.floor((x - hw) / 目); i <= (x + hw) / 目; i++) { const e = 元.絵.get(`${倍}/${i}_${j}`); if (e) e.時 = 焼き.始; } }
  return q;
}
function 全を支度() {      // 見える所だけを焼く
  const q = 板を出す("全", 望.x, 望.y), 端 = Math.floor(余 * q.dpr), 域 = [端, 端, q.cv.width - 端, q.cv.height - 端]; q.広 = (域[2] - 域[0]) * (域[3] - 域[1]) / 1e6; q.数 = 1; q.仕 = (function* () { yield* 焼く(q, 域, 望.g); q.有 = 域; })(); return q;
}
/* 裏の仕事の手間の見当（ミリ秒）。帯＝下絵を百万画素焼く手間、名＝名の板を一枚描く手間、間＝指が動いているあいだの一コマの長さ。仕事が済むたびに測り直すので、端末の速さに合う */
const 手間 = { 帯: 50, 名: 20, 間: 17, 見え: 0 };
const 均す = (前, v) => 前 * .6 + v * .4, 分の限 = () => 見えぬ() ? 14 : 締(手間.間 * .5, 14, 40);      // 分の限＝一コマに進める裏の仕事の、いちばん長い長さ。遅い端末ほど一コマが長いので、それに合わせて延ばす（描きの手間が見えないブラウザでは延ばさない。延ばすと描きが固まり、コマがさらに長くなる）
const かかる = (ms) => ms / 分の限() * 手間.間;      // その手間の仕事が、引きずりながら済むまでの時
/* 横（または縦）の余りが足りないか。引きずっているときは進む側の余りだけを、止まっていれば狭いほうの余りを見る。要＝これだけは要る余り、時＝焼き上がるまでの時 */
const 足りぬ = (手前, 先, v, 要, 時) => (v > .15 ? 先 : v < -.15 ? 手前 : Math.min(手前, 先)) < Math.max(要, Math.abs(v) * (時 + 60));
/* 引きずる向きの先へ、どれだけ寄せて焼くか（画面の目）。焼き上がるまでに進む分に、そのあとの百十ミリ秒ぶんを足す */
const 見越し = (v, 余, 時) => v * 時 + 締(v * 110, 20 - 余, 余 - 20);
/* 控えを、どれだけ動かして焼き足すか（板の画素） */
const 帯の時 = () => かかる(手間.帯 * .6 * (望.W * 望.H * 望.dpr ** 2) / 1.32e6);      // ふつうの帯（画面の四割五分ほどの広さ）が焼き上がるまでの時
const ずらし = () => { const o = 焼き.い, k = o.s * o.dpr, 時 = 帯の時(); return [0, 1].map((i) => Math.round((i ? 望.y - o.y : 望.x - o.x) * k + 見越し(望.速[i], 余, 時) * o.dpr)); };
function 足を支度() {      // 重なる所を前の控えから写し、足りない所だけを焼く
  const o = 焼き.い, k = o.s * o.dpr, [dx, dy] = ずらし(), q = 板を出す("足", o.x + dx / k, o.y + dy / k), w = q.cv.width, h = q.cv.height, 全 = [0, 0, w, h];
  const 残 = [Math.max(0, o.有[0] - dx), Math.max(0, o.有[1] - dy), Math.min(w, o.有[2] - dx), Math.min(h, o.有[3] - dy)], 写せる = 残[0] < 残[2] && 残[1] < 残[3], 域ら = 残りの域(全, 写せる ? 残 : null);
  if (写せる) {
    const c = q.cv.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.imageSmoothingEnabled = false; c.drawImage(o.cv, 残[0] + dx, 残[1] + dy, 残[2] - 残[0], 残[3] - 残[1], 残[0], 残[1], 残[2] - 残[0], 残[3] - 残[1]);
    const 着 = new Set(届いた札(o)); for (const [n, r] of o.欠) { const v = r ? [r[0] - dx, r[1] - dy, r[2] - dx, r[3] - dy] : 全, a = [Math.max(残[0], v[0]), Math.max(残[1], v[1]), Math.min(残[2], v[2]), Math.min(残[3], v[3])]; if (a[0] >= a[2] || a[1] >= a[3]) continue; if (着.has(n)) 域ら.push(a); else q.欠.set(n, r && v); }
  }
  const 焼く所 = まとめる(域ら); q.広 = 焼く所.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0) / 1e6; q.数 = 焼く所.length; q.仕 = (function* () { for (const 域 of 焼く所) yield* 焼く(q, 域, 望.g); q.有 = 全; })(); return q;
}
/* 焼く域が重なり合うときは、ひと回り大きい一つの四角にまとめる（同じ所を二度焼かない） */
function まとめる(L) {
  const 出 = L.map((r) => r.slice()), 広 = (r) => (r[2] - r[0]) * (r[3] - r[1]); let 変 = true;
  while (変) { 変 = false; 外: for (let i = 0; i < 出.length; i++) for (let j = i + 1; j < 出.length; j++) { const a = 出[i], b = 出[j], u = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; if (広(u) > 広(a) + 広(b)) continue; 出.splice(j, 1); 出[i] = u; 変 = true; break 外; } }
  return 出;
}
/* 焼きかけをやめる（描きかけの板の状を元へ戻してから、使い回す） */
const やめる = () => { clearTimeout(焼き.手); 焼き.手 = 0; if (焼き.下) { 外す(焼き.下); 焼き.空 = 焼き.下.cv; 焼き.下 = null; } };
/* 画面を離れるときは、板の中身ごと手放す（合戦の画面のために、場所を空ける） */
const 控えを捨てる = () => { やめる(); 望 = null; for (const cv of [焼き.空, 焼き.い && 焼き.い.cv]) if (cv) cv.width = cv.height = 0; 焼き.空 = 焼き.い = null; };
const 差し替える = (q) => { if (q.種 === "全") 焼き.回 += 1; else 焼き.足 += 1; 焼き.下 = null; 焼き.空 = 焼き.い ? 焼き.い.cv : null; 焼き.い = q; };
/* ブラウザは板への描きを溜めておき、板を使うときにまとめて描く。溜めたままだと、差し替えの一コマに全部がのしかかる。
   一画素の板へ写して、ここまでの分を描き切らせる（写した先はすぐ空にする。控えの写しを抱えさせないため） */
let 一画素 = null;
/* 一段の重さの目安（ミリ秒）。yield が数を返せばその数、返さなければ、仕事の 並（なければ下の 並）。
   スマホのブラウザの多くは、板への描きを別の工程に任せるので、頁の時計で測った時には、描きの手間がほとんど入らない。測った時だけで分けると、帯ひとつ分の描きが一コマに固まって、そのコマがつかえる。
   下絵の焼きで、板への描きを描き切らせるのにかかった時が、目安の三割に届かないときは、手間が見えていないものとみなし、測った時と目安の大きいほうを、かかった手間として数える。目安は、手間の見えるブラウザで測った値から決めた（値は仮） */
const 並 = .22, 見えぬ = () => 手間.見え < .3;
function 吐き出す(cv) { if (!一画素) { const k = document.createElement("canvas"); k.width = k.height = 1; 一画素 = k; } 一画素.getContext("2d").drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1); 一画素.width = 1; }
/* 進む側の余りが尽きるまでの時（ミリ秒）。q＝板、有＝板のうち描けている四角 */
const 尽きるまで = (q, 有) => { const r = 見える所(q); return Math.max(0, Math.min(...[0, 1].map((i) => { const v = 望.速[i]; return Math.abs(v) < .05 ? 2000 : (v > 0 ? 有[i + 2] - r[i + 2] : r[i] - 有[i]) / q.dpr / Math.abs(v); }))); };
/* 焼き上がった帯に替えると、いまより良くなるか。先を見越して寄せてあるので、焼いているあいだに指が止まったり戻ったりすると、後ろの側が足りないことがある */
const 余り = (q) => { const r = 見える所(q), e = q.有; return Math.min(r[0] - e[0], r[1] - e[1], e[2] - r[2], e[3] - r[3]); };
const 良くなる = (q) => !合う(焼き.い) || 余り(q) >= 0 || 余り(q) > 余り(焼き.い);
/* 次に焼くものを決める。拡げ縮めのあいだは焼き始めない（九十ミリ秒止まったら始める）。外の余りは、二百二十ミリ秒止まってから足す。引きずっていて余りが六割を切ったとき（速いほど早めに）・札が届いたときは、すぐに始める */
function 次を決める(描き中 = false) {
  const い = 焼き.い; if (!望 || !い) return;
  if (焼き.下) { if (合う(焼き.下)) return; やめる(); }
  clearTimeout(焼き.手); 焼き.手 = 0; const 静 = performance.now() - 望.動; let 全 = true, 待 = 0;
  if (合う(い)) {
    全 = false; const r = 見える所(い), e = い.有, 比 = い.dpr, 着 = 届いた札(い).length > 0, [dx, dy] = ずらし(), 時 = 帯の時() + 50, 足す = 足りぬ((r[0] - e[0]) / 比, (e[2] - r[2]) / 比, 望.速[0], 余 * .6, 時) || 足りぬ((r[1] - e[1]) / 比, (e[3] - r[3]) / 比, 望.速[1], 余 * .6, 時);
    if (!着 && (!足す || (e[0] === 0 && Math.max(Math.abs(dx), Math.abs(dy)) < 24 * 比))) return;
    if (!着 && Math.abs(い.x - 望.x) * い.s < 1 && Math.abs(い.y - 望.y) * い.s < 1) 待 = 220 - 静;
  } else if (い.s !== 望.s) 待 = 90 - 静;
  if (待 > 0) { 焼き.手 = setTimeout(() => 次を決める(), 待 + 1); return; }
  焼き.下 = 全 ? 全を支度() : 足を支度(); const q = 焼き.下; q.見込 = 見えぬ() ? q.数 * 18 + q.広 * 25 : q.広 * 手間.帯; q.猶予 = () => 尽きるまで(焼き.い, 焼き.い.有); q.捨てる = () => { 焼き.下 = null; 焼き.空 = q.cv; };
  q.済んだら = () => { const 見 = q.流 / q.目; 手間.見え = 手間.見え ? 均す(手間.見え, 見) : 見; 手間.帯 = 締(均す(手間.帯, q.費 / q.広), 5, 800); if (q.種 === "足" && !良くなる(q)) q.捨てる(); else { 差し替える(q); 報せる("焼"); } 次を決める(); }; 頼む(q, 全 || 動いている(), 描き中);      // 止まっているときに画面の外へ足すぶんは、名の置き直しより後でよい
}
/* 裏の仕事（下絵の焼きと、名の板）は一つの列に並べる。指が動いているあいだは、一コマに一度だけ（コマの絵を出したあと）進める。
   進める長さは、ふつうは八ミリ秒。画面の外の余りの四割（コマの長い、遅い端末では、もっとゆったり）が尽きるまでに済みそうにないときだけ、分の限（手間 の所）まで延ばす。予定より延びている仕事があれば、十四ミリ秒までは延ばす。仕事が二つあれば、余りが先に尽きるほうから進める。止まっているときは、八ミリ秒ずつ続けて進める（描きの手間が見えないブラウザでは、止まっていても一コマに一度だけ、目安で二十四ミリ秒ずつ）。
   仕事は { cv, 仕, 見込, 始, 番, 費, 実, 目, 流, 溜, 並, 猶予, 済んだら, 捨てる }。見込＝済むまでの手間の見当（描きの手間が見えないときは目安の和なので、焼く四角の数と広さから出す）、始＝頼まれた時、番＝頼まれた順、費＝これまでにかけた手間（実＝測った時の和、目＝目安の和）、流＝描き切らせるのにかかった時の和、溜＝まだ描き切らせていない分、猶予＝あと何ミリ秒で余りが尽きるか。途中でしくじった仕事（壊れた絵など）は捨てて、いまの板を見せ続ける（次に動いたときに、また焼く） */
const 列 = []; let 列手 = 0, 列番 = 0;
const 動いている = () => !!望 && performance.now() - 望.動 < 80;
const 続けて = (描き中) => { if (列手 || !列.length) return; 列手 = 1; if (!描き中 && (動いている() || 見えぬ()) && typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(進める, 0)); else setTimeout(進める, 0); };
const 頼む = (q, 先に, 描き中) => { q.費 = q.実 = q.目 = q.溜 = q.流 = 0; q.番 = ++列番; q.始 = performance.now(); if (先に) 列.unshift(q); else 列.push(q); 続けて(描き中); };      // 描き中＝コマの絵を出している最中に頼まれた（そのコマの絵を出したあと、すぐ一回目を進める）
const 外す = (q) => { const i = 列.indexOf(q); if (i >= 0) 列.splice(i, 1); q.仕.return(); };
const 一コマの分 = () => { if (!動いている()) return 見えぬ() ? 24 : 8; let 積 = 0, 要 = 8; const 今 = performance.now(), 延 = 帯の時() + 50; for (const q of 列) { if (今 - q.始 > 延) 要 = Math.max(要, 14); 積 += Math.max(2, q.見込 - q.費); 要 = Math.max(要, 積 / Math.max(1, q.猶予() * 締(手間.間 / 42, .4, 1) / 手間.間)); } return Math.min(要, 分の限()); };
function 進める() {
  列手 = 0; if (!望) return; if (列.length > 1 && 動いている()) 列.sort((a, b) => a.猶予() - b.猶予() || a.番 - b.番);      // 余りが先に尽きるほうから。どちらも尽きていれば、先に頼まれたほうから
  const 始 = performance.now(), 限 = 一コマの分(), 隠 = 見えぬ(); let 今 = 始, 目計 = 0;
  while (列.length && (隠 ? Math.max(今 - 始, 目計) : 今 - 始) < 限) {
    const q = 列[0]; let 済 = true, 目 = 並; try { const r = q.仕.next(); 済 = r.done; 目 = r.value || q.並 || 並; q.溜 += 目; if (!隠 || 済 || q.溜 >= 4) { const 前 = performance.now(); q.溜 = 0; 吐き出す(q.cv); q.流 += performance.now() - 前; } } catch (e) { q.破 = true; }
    const 後 = performance.now(); q.実 += 後 - 今; q.目 += 目; q.費 = 隠 ? Math.max(q.実, q.目) : q.実; 今 = 後; 目計 += 目;
    if (済) { 列.splice(列.indexOf(q), 1); if (q.破) q.捨てる(); else q.済んだら(); }
  }
  続けて();
}
/* 見ている所を、控えの画素の目に合わせる（引きずるあいだ、下絵と、上に貼る名と印の板が、別々に半画素ずつ揺れないように） */
export const 目に合わせる = (v, dpr) => { const o = 焼き.い; if (!o || o.s !== v.s || o.dpr !== dpr) return v; const k = v.s * dpr; return { x: o.x + Math.round((v.x - o.x) * k) / k, y: o.y + Math.round((v.y - o.y) * k) / k, s: v.s }; };
/* 画面へ。控えの焼けている所を貼る。縮尺が控えと違えば、控えを伸び縮みさせて貼っておき、裏で焼き直す。動くだけ＝指の動きのあいだの一コマ（家の持ち主は変わっていない） */
export function 地図を描く(ctx, view, W, H, dpr, g, 動くだけ = false) {
  const 前 = 望, 同所 = 前 && 前.x === view.x && 前.y === view.y && 前.s === view.s, 印 = 動くだけ && 前 ? 前.印 : 元.状 === 2 ? g.castles.map((c) => c.faction).join() : "", 今 = performance.now(), 経 = 前 ? 今 - 前.刻 : 1e9;
  /* 動きの速さ。コマの間はばらつくので（長いコマのぶんの動きは、次の短いコマに出る）、一コマごとの速さではなく、少し前までの動いた幅の和と、かかった時の和の比で見る */
  const 切 = !前 || 前.s !== view.s || 今 - 前.動 > 120, 移 = 切 ? [0, 0, 0] : 同所 ? 前.移 : [(view.x - 前.x) * view.s, (view.y - 前.y) * view.s, 今 - 前.動].map((v, i) => 前.移[i] * .6 + v), 速 = 切 ? [0, 0] : 同所 ? 前.速 : [移[0], 移[1]].map((v) => v / Math.max(8, 移[2]));
  望 = { x: view.x, y: view.y, s: view.s, W, H, dpr, 印, g, 動: 同所 ? 前.動 : 今, 刻: 今, 移, 速 };
  if (経 < 250 && !同所) 手間.間 = 手間.間 * .8 + 締(経, 8, 110) * .2;
  if (!焼き.い) { やめる(); const q = 全を支度(); while (!q.仕.next().done); 差し替える(q); }      // 初めの一枚（見える所だけ）は、その場で焼き切る
  次を決める(true);
  const o = 焼き.い, f = (view.s * dpr) / (o.s * o.dpr), [e0, e1, e2, e3] = o.有, cw = W * dpr, ch = H * dpr, X = cw / 2 + (o.x - view.x) * view.s * dpr - (o.cv.width / 2) * f, Y = ch / 2 + (o.y - view.y) * view.s * dpr - (o.cv.height / 2) * f;
  if (X + e0 * f > .5 || Y + e1 * f > .5 || X + e2 * f < cw - .5 || Y + e3 * f < ch - .5) 地図を待つ(ctx, view, W, H);      // 控えの外は、引きの絵で埋めておく
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (f === 1) { ctx.imageSmoothingEnabled = false; ctx.drawImage(o.cv, e0, e1, e2 - e0, e3 - e1, Math.round(X) + e0, Math.round(Y) + e1, e2 - e0, e3 - e1); } else { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "low"; ctx.drawImage(o.cv, e0, e1, e2 - e0, e3 - e1, X + e0 * f, Y + e1 * f, (e2 - e0) * f, (e3 - e1) * f); } ctx.restore();
}
/* 名と印の板。名の置き方を決めて書くのは手間がかかるので、画面より 板の余 だけ広い板に描いておき、指の動きのあいだは貼るだけにする。縮尺が変わるあいだは、板ごと伸び縮みさせる。
   余りが半分を切ったか、縮尺が二割より変わったら、いまの所の板を裏で少しずつ描き、できたら差し替える（前の板は、それまで貼り続ける）。画面の中身が変わったとき（軽 でないとき）だけは、その場で描き上げる。
   描く(筆, 見, 外) は、途中で手を休める所に yield を置いた働き（function*）。画面の目で描けばよい */
export const 板の余 = 160;
const 板を始める = (帳, 見, W, H, dpr, 描く) => {
  const cv = 帳.空 || document.createElement("canvas"), w = Math.round((W + 板の余 * 2) * dpr), h = Math.round((H + 板の余 * 2) * dpr), c = cv.getContext("2d"); 帳.空 = null; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(dpr, 0, 0, dpr, (w - W * dpr) / 2, (h - H * dpr) / 2); return { cv, x: 見.x, y: 見.y, s: 見.s, W, H, dpr, 仕: 描く(c, 見, 板の余) };
};
const 板をやめる = (帳) => { if (帳.裏) { 外す(帳.裏); 帳.空 = 帳.裏.cv; 帳.裏 = null; } };
const 板を替える = (帳, q) => { 帳.裏 = null; 帳.空 = 帳.板 ? 帳.板.cv : null; 帳.板 = q; };
const 板を裏で描く = (帳, 見, W, H, dpr, 描く) => { const q = 帳.裏 = 板を始める(帳, 見, W, H, dpr, 描く); q.見込 = 手間.名; q.並 = 2; q.猶予 = () => (帳.板.s === 望.s ? 尽きるまで(帳.板, [0, 0, 帳.板.cv.width, 帳.板.cv.height]) : 500); q.済んだら = () => { 手間.名 = 締(均す(手間.名, q.費), 2, 800); 板を替える(帳, q); 帳.軽く(); }; q.捨てる = () => { 帳.裏 = null; 帳.空 = q.cv; }; 頼む(q); };
export function 板を貼る(帳, ctx, 見, W, H, dpr, 軽, 描く) {
  const 前 = 帳.板; if (!軽 || !前 || 前.W !== W || 前.H !== H || 前.dpr !== dpr) { 板をやめる(帳); const q = 板を始める(帳, 見, W, H, dpr, 描く); while (!q.仕.next().done); 板を替える(帳, q); }
  else if (!帳.裏) {
    const f = 見.s / 前.s, dx = (見.x - 前.x) * 見.s, dy = (見.y - 前.y) * 見.s, 横 = (W / 2 + 板の余) * f - W / 2, 縦 = (H / 2 + 板の余) * f - H / 2, v = 帳.止 || !望 ? [0, 0] : 望.速, 時 = かかる(手間.名);
    if (帳.止 ? f !== 1 || Math.hypot(dx, dy) > 60 : f > 1.2 || f < 1 / 1.2 || 足りぬ(横 + dx, 横 - dx, v[0], 板の余 * .5, 時 + 50) || 足りぬ(縦 + dy, 縦 - dy, v[1], 板の余 * .5, 時 + 50)) { 板を裏で描く(帳, 目に合わせる({ x: 見.x + 見越し(v[0], 板の余, 時) / 見.s, y: 見.y + 見越し(v[1], 板の余, 時) / 見.s, s: 見.s }, dpr), W, H, dpr, 描く); }
  }
  const 板 = 帳.板, c = 板.cv, f = 見.s / 板.s, X = W * dpr / 2 + (板.x - 見.x) * 見.s * dpr - c.width / 2 * f, Y = H * dpr / 2 + (板.y - 見.y) * 見.s * dpr - c.height / 2 * f;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (f === 1) { ctx.imageSmoothingEnabled = false; ctx.drawImage(c, Math.round(X), Math.round(Y)); } else { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "low"; ctx.drawImage(c, X, Y, c.width * f, c.height * f); } ctx.restore();
}
/* 画面の描き手の世話。次のコマで一度だけ軽く描く・すぐ描く・止まってから要るときだけ名を置き直す。描く（軽 を受け取る）は、画面の側が持つ */
export const 描き手 = (描く) => {
  const 手 = { 板: null, 裏: null, 空: null, 小図: null, 次: 0, 静: 0, 止: false };
  手.すぐ = () => { if (手.次) cancelAnimationFrame(手.次); 手.次 = 0; 描く.current(false); };
  手.軽く = () => { if (!手.次) 手.次 = requestAnimationFrame(() => { 手.次 = 0; 描く.current(true); }); };
  手.動いた = () => { 手.止 = false; 手.軽く(); clearTimeout(手.静); 手.静 = setTimeout(() => { 手.止 = true; if (望) 望.速 = [0, 0]; 手.軽く(); }, 120); };      // 止まったら（止）、引きずる速さを零に戻し（下絵の余りを、進む側だけでなく四方とも見るように）、縮尺が替わったか、だいぶ動いたときだけ、名を置き直す（次に動くときのために、余りも戻る）
  手.去る = () => { clearTimeout(手.静); if (手.次) cancelAnimationFrame(手.次); 手.次 = 0; 板をやめる(手); for (const cv of [手.空, 手.板 && 手.板.cv]) if (cv) cv.width = cv.height = 0; 手.空 = 手.板 = null; };
  return 手;
};

export const 川の名ら = () => 元.川名 || [];
export const 引きの絵 = () => 絵("0");

/* 名の置き場。大事な城（押した城・自家・本城・石高の多い城）から先に置く。上・下・右・左の順に空きを探し、どこも塞がっていれば、その縮尺では出さない（押した城と自家の城は必ず出す）。
   軍の兵数は、自家の軍なら自家の城の名のあと、よその軍なら城の名が済んだあとに置く。城の兵数と町の名は、そのあとの空きにだけ出す。
   塞＝先に場所を取る札（号令の札）。城出す＝城の名を書く縮尺か（書かないのに場所だけ取ると、国の名が出なくなる） */
export function 名を置く(ctx, { 塞 = [], 軍ら = [], 城ら, 町ら, 重み, 必, 城字, 城高, 町字, 兵字, 城出す = true, 兵出す, 町出す, 軍は必ず = false, 枠外, 国を }) {
  const 置 = [], 升 = new Map(), 番 = (v) => Math.floor(v / 64), 出 = { 城: new Map(), 兵: new Map(), 町: new Set(), 軍: new Map() };
  const 置く = (r) => { 置.push(r); for (let i = 番(r[0]); i <= 番(r[2]); i++) for (let j = 番(r[1]); j <= 番(r[3]); j++) { const k = i * 4096 + j, L = 升.get(k); if (L) L.push(r); else 升.set(k, [r]); } };
  const 当 = (r, 身) => { for (let i = 番(r[0]); i <= 番(r[2]); i++) for (let j = 番(r[1]); j <= 番(r[3]); j++) { const L = 升.get(i * 4096 + j); if (L) for (const o of L) if (o[4] !== 身 && o[0] < r[2] && r[0] < o[2] && o[1] < r[3] && r[1] < o[3]) return true; } return false; };
  for (const r of 塞) 置く(r);
  const L = 城ら.filter((q) => 枠外(q.x, q.y)).sort((a, b) => 重み(b.c) - 重み(a.c));
  for (const q of L) { 置く([q.x - q.大 - 2, q.y - q.大 - 2, q.x + q.大 + 2, q.y + q.大 + 2, q.c.id]); if (q.札) 置く([q.x + q.大 - .4, q.y + q.大 + 1.3, q.x + q.大 + 10.6, q.y + q.大 + 9.2, "札"]); }
  for (const a of 軍ら) if (!a.城) 置く([a.x - 12, a.y - 12, a.x + 12, a.y + 12, "軍" + a.番]);      // 道の上の軍の印
  const 町の印を取る = () => { for (const t of 町ら) if (枠外(t.x, t.y)) 置く([t.x - 6, t.y - 6, t.x + 6, t.y + 6, "町" + t.id]); };
  if (町出す) 町の印を取る();      // 寄った眺めでは、町の印が城のすぐ脇に来る。城の名に隠れないよう、先に場所を取る。引いた眺めでは城の名を先にする
  const 空きを探す = (候, w, 高, 身) => { for (const [x, y, 揃] of 候) { const a = 揃 === "center" ? x - w / 2 : 揃 === "left" ? x : x - w, r = [a - 2, y - 高, a + w + 2, y + 2, 身]; if (!当(r, 身)) return [x, y, 揃, r]; } return null; };
  const まし = (候, w, 高, 身) => { let 良 = null, 少 = 1e9; for (const [x, y, 揃] of 候) { const a = 揃 === "center" ? x - w / 2 : 揃 === "left" ? x : x - w, r = [a - 2, y - 高, a + w + 2, y + 2, 身]; let 積 = 0; for (const o of 置) if (o[4] !== 身) { const dx = Math.min(r[2], o[2]) - Math.max(r[0], o[0]), dy = Math.min(r[3], o[3]) - Math.max(r[1], o[1]); if (dx > 0 && dy > 0) 積 += dx * dy; } if (積 < 少) { 少 = 積; 良 = [x, y, 揃, r]; } } return 良; };      // どこも塞がっているとき、いちばん重なりの少ない所
  /* 軍の兵数。道の上の軍は印のまわり、城に重なる軍は城の名と兵数をよけた脇。空きが無ければ、自家の軍と、寄った眺めの軍だけは、いちばん重なりの少ない所に書く（全体図では、どの軍も空きのある所だけ） */
  const 軍を置く = (自) => {
    ctx.font = 兵字;
    for (const a of 軍ら) {
      if (!!a.自 !== 自 || !枠外(a.x, a.y)) continue; const n = a.城 && 出.城.get(a.城), 横 = n && n[2] !== "center", 右 = a.x + a.大 + 6, 左 = a.x - a.大 - 6, 上 = a.y - (横 ? 城高 * .64 + 3 : 4), 下 = a.y + (横 ? 城高 * .36 + 26 : 24), w = ctx.measureText(a.字).width;
      const 候 = a.城 ? [[右, 上, "left"], [左, 上, "right"], [右, 上 - 12, "left"], [左, 上 - 12, "right"], [a.x, a.y - a.大 - 9 - (n && n[1] < a.y && !横 ? 城高 + 2 : 0), "center"], [右, 下, "left"], [左, 下, "right"], [a.x, a.y + a.大 + 18 + (n && n[1] > a.y && !横 ? 城高 + 2 : 0), "center"]]
        : [[a.x + 14, a.y + 4, "left"], [a.x - 14, a.y + 4, "right"], [a.x, a.y - 15, "center"], [a.x, a.y + 24, "center"], [a.x + 11, a.y - 11, "left"], [a.x - 11, a.y - 11, "right"], [a.x + 11, a.y + 20, "left"], [a.x - 11, a.y + 20, "right"]];
      const 可 = 空きを探す(候, w, 10, "軍" + a.番) || ((自 && 城出す) || 軍は必ず ? まし(候, w, 10, "軍" + a.番) : null);
      if (可) { 置く(可[3]); 出.軍.set(a.番, 可); }
    }
    ctx.font = 城字;
  };
  ctx.font = 城字; let 国は済み = !国を, 自軍は済み = false;
  for (const q of L) {
    if (!自軍は済み && 重み(q.c) < 1e7) { 自軍は済み = true; 軍を置く(true); }
    if (!国は済み && 重み(q.c) < 1e6) { 国は済み = true; 国を((r) => !当(r, "空"), (r) => 置く([...r, null])); ctx.font = 城字; }      // 引いた眺めでは、本城と自家の城の名のあと、ほかの城より先に国の名を置く
    if (!城出す) continue;
    const w = ctx.measureText(q.c.name).width, 候 = [[q.x, q.y - q.大 - 9, "center"], [q.x, q.y + q.大 + 城高 + 7, "center"], [q.x + q.大 + 6, q.y + 城高 * .36, "left"], [q.x - q.大 - 6, q.y + 城高 * .36, "right"]]; let 可 = 空きを探す(候, w, 城高, q.c.id);
    if (!可 && 必(q.c)) { const 脇 = q.大 + 2, 斜 = [[q.x + 脇, q.y - 脇 - 2, "left"], [q.x - 脇, q.y - 脇 - 2, "right"], [q.x + 脇, q.y + 脇 + 城高, "left"], [q.x - 脇, q.y + 脇 + 城高, "right"]]; 可 = 空きを探す(斜, w, 城高, q.c.id) || まし([...候, ...斜], w, 城高, q.c.id); }      // 押した城と自家の城は、四方が塞がっていれば斜めも探し、それも塞がっていれば、いちばん重なりの少ない所に書く
    if (可) { 置く(可[3]); 出.城.set(q.c.id, 可); }
  }
  if (!自軍は済み) 軍を置く(true); 軍を置く(false);
  if (兵出す) { ctx.font = 兵字; for (const q of L) { const n = 出.城.get(q.c.id); if (!n) continue; const w = ctx.measureText(q.兵).width, 印 = q.札 ? 8 : 0; for (const [x, y, 揃] of n[2] === "left" ? [[q.x + q.大 + 6 + 印 * .9, q.y + 城高 * .36 + 13, "left"]] : (n[2] === "center" && n[1] > q.y ? [9, 6] : [12, 15]).flatMap((下) => [[q.x + q.大 + 5 + 印, q.y + 下, "left"], [q.x - q.大 - 5, q.y + 下, "right"]])) { const a = 揃 === "left" ? x : x - w, r = [a - 1, y - 10, a + w + 1, y + 2, q.c.id + "兵"]; if (当(r, "兵")) continue; 置く(r); 出.兵.set(q.c.id, [x, y, 揃]); break; } } }
  if (!町出す) 町の印を取る();
  if (町出す) { ctx.font = 町字; for (const t of 町ら) { if (!枠外(t.x, t.y)) continue; const w = ctx.measureText(t.名).width, r = [t.x - w / 2 - 1, t.y + t.r + 4, t.x + w / 2 + 1, t.y + t.r + 17, "町" + t.id]; if (当(r, "町" + t.id)) continue; 置く(r); 出.町.add(t.id); } }
  if (!国は済み) 国を((r) => !当(r, "空"), (r) => 置く([...r, null]));
  出.置 = 置; 出.空くか = (r) => !当(r, "空"); 出.取る = (r) => 置く([...r, null]);
  return 出;
}

/* 城の印を描く所。二十八の城は、決まりの所（data/castles.js）が実際の城跡から離れているので、この地図では城跡の所に描く（data/shirushi.js）。
   名・道の端・城に居る軍の印・押したときの当たりも、みなこの所による。もとの粗い下絵（この地図を取り寄せられなかったとき）では使わない。q＝{ id, x, y } */
const 印の表 = new Map(Object.entries(印の所).map(([id, [経, 緯]]) => [id, { x: px(経), y: py(緯) }]));
export const 印は = (q) => 印の表.get(q.id) || q;

/* 城の印の半径。引いた眺めでは小さくする（土地の色が隠れないように） */
export const 城の丸 = (c, s) => 締(4.4 + Math.sqrt(c.koku / 10000) * 1.5, 4.4, 11) * 締(0.5 + s * 0.42, 0.55, 1) * 締(s / 0.5, 0.6, 1);

/* 町・湊・寺社の印を置く所。城と同じ土地にある町は、そのまま描くと印が重なって押せないので、画面の上で重ならないだけ離す。寄るほど実際の所に近づく。
   前は、城のそばの町を、どの縮尺でも地図の上で十五（約九キロ）離していた（core/town.js 町の印の位置。もとの下絵では今もこれを使う）。海岸の細かい地図では、湊の印が沖に浮いて見えた。
   離す向きは城の反対側。ほとんど同じ所なら、町の名から起こす（同じ町はいつも同じ向きに出る）。長島の願証寺だけは、その向きだと海へ出るので、輪中の続く北へ離す。描くほうも押すほうも、この所を使う */
const 町の向き = { nagashima_t: [0, -1] };
const 町の隣 = new WeakMap(); let 町の控え = { 城: null, s: 0, 所: null };
function 隣を調べる(城ら, 町ら) {
  return 町ら.map((t, i) => {
    const x = px(t.lon), y = py(t.lat), 近 = []; let h = 7; for (const ch of String(t.id)) h = (h * 33 + ch.charCodeAt(0)) | 0; const a = ((Math.abs(h) % 360) * Math.PI) / 180;
    for (const c of 城ら) { const o = 印は(c); if (Math.hypot(o.x - x, o.y - y) < 42) 近.push([o, c]); }
    const 先 = []; for (let j = 0; j < i; j++) if (Math.hypot(px(町ら[j].lon) - x, py(町ら[j].lat) - y) < 42) 先.push(j); return { id: t.id, x, y, 近, 先, 向: 町の向き[t.id] || [Math.cos(a), Math.sin(a)] };
  });
}
export function 町の所ら(城ら, 町ら, s) {
  if (町の控え.城 === 城ら && 町の控え.s === s) return 町の控え.所; let N = 町の隣.get(城ら); if (!N) 町の隣.set(城ら, N = 隣を調べる(城ら, 町ら)); const 所 = new Map(), 並 = [];
  for (const q of N) {
    let x = q.x, y = q.y;
    for (let k = 0; k < 6; k++) {
      let 咎 = 0.02, 的 = null; const 見 = (ox, oy, 間) => { const d = Math.hypot(x - ox, y - oy), e = (間 - d) * s; if (e > 咎) { 咎 = e; 的 = [ox, oy, 間, d]; } };
      for (const [o, c] of q.近) 見(o.x, o.y, (城の丸(c, s) + 11.5) / s); for (const j of q.先) 見(並[j].x, 並[j].y, 15 / s); if (!的) break;
      const [ox, oy, 間, d] = 的, u = d > 0.6 ? [(x - ox) / d, (y - oy) / d] : q.向; x = ox + u[0] * 間; y = oy + u[1] * 間;
    }
    const r = { x, y }; 並.push(r); 所.set(q.id, r);
  }
  町の控え = { 城: 城ら, s, 所 }; return 所;
}

/* その点が、その国（旧国）の内か。海の名なら陸の外か。名をずらすときに、よその国や海へ出さないために使う */
let 当て板 = null;
export function 国の内か(名, x, y) {
  if (元.状 !== 2) return true; if (!当て板) 当て板 = document.createElement("canvas").getContext("2d"); if (!元.国路) { 元.国路 = new Map(); for (const [k, q] of 元.郡路) { const n = 国(k); if (!元.国路.has(n)) 元.国路.set(n, []); 元.国路.get(n).push(q); } }
  const L = 元.国路.get(名); if (!L) return 名 === "海" ? ![...元.郡路.values()].some((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1 && 当て板.isPointInPath(q.路, x, y)) : null; return L.some((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1 && 当て板.isPointInPath(q.路, x, y));
}
/* 軍の居所と行く手。道の線に沿わせる（端から端までの進みの割は、もとの決まりのまま） */
function 道の線(a, b) { if (!元.道表) { 元.道表 = new Map(); for (const r of 元.道) { const [x, y] = r.端, n = r.ps.length; const 順 = []; for (let i = 0; i < n; i += 2) 順.push([r.ps[i], r.ps[i + 1]]); 元.道表.set(x + ">" + y, 順); 元.道表.set(y + ">" + x, [...順].reverse()); } } return 元.道表.get(a + ">" + b) || null; }
export function 道の上(a, b, 割) { const P = 道の線(a, b); if (!P) return null; let L = 0; const l = [0]; for (let i = 1; i < P.length; i++) l.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const d = L * 締(割, 0, 1); let i = 1; while (i < P.length - 1 && l[i] < d) i++; const t = (d - l[i - 1]) / (l[i] - l[i - 1] || 1); return { x: P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, y: P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, 先: [[P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t], ...P.slice(i)] }; }
export function 行く手(path, prog, 名所) { const 出 = []; for (let i = 0; i + 1 < path.length; i++) { const q = 道の上(path[i], path[i + 1], i ? 0 : prog); if (q) 出.push(...q.先); else { const a = 名所(path[i]), b = 名所(path[i + 1]); if (a && b) 出.push(i ? [a.x, a.y] : [a.x + (b.x - a.x) * prog, a.y + (b.y - a.y) * prog], [b.x, b.y]); } } return 出; }
