/* 実際の縄張りの分かる城を、折れ線の曲輪で組む（GDD 9.3）。

   遊ぶ人の申し出：「調べられる限りリアルな縄張りを採用し、わからないところは現在の城の形でいいと思います。」

   もとになる縄（data/nawabari.js）は、曲輪の並び・向き・大きさの順・門の所を、出典と実際の土地から城ごとに決めたもの。ここでは
   それを、これまでの四角の縄張り（castleMap.js buildCastleMap）と同じ形の入れ物に組む。層は、奥の曲輪ほど深い入れ子のままで、
   層の輪郭（その層から奥の曲輪をみな合わせた形）だけが折れ線になる。だから、門を破れば次の曲輪へ、本丸を押さえれば落城、という
   城攻めの順はこれまでと変わらない。

     縄 … { 構, 式, 点: [[x, y]…], 層: [{ 名, 周: [点の番…], 堀: { 幅, 種, 側 }, 高差 }], 台: [{ 段, 周, 高 }], 門: [{ 段, 所, 幅, 名, 開, 大手, 枝, 通 }],
             櫓: [{ 段, 所 }], 天守: [x, y], 本丸: [x, y] }
     所はみな、城の芯からの歩（盤の右が x、下が y）。門の幅と高さのほかは、盤の決まりから引く */
import { 盤の方, 盤の隅, 城の回 } from "../data/shiro_muki.js";
import { 張り出しを足す, 最寄り, 軸の面, 軸へ, 軸から, 輪郭を作る, 門の軸を作る, 隔, ぐるり } from "./kuruwa.js";
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), 直角 = Math.PI / 2;

/* 輪郭の内で、縁からいちばん遠い所（外 があれば、その外の輪郭からも離れた所）。十二歩ごとに見て、いちばん良い所を細かく詰める */
export function 内の芯(形, 外の形 = null, 塀 = 0) {
  const [x0, y0, x1, y1] = 形.枠, 良さ = (x, y) => Math.min(-隔(形, x, y), 外の形 ? 隔(外の形, x, y) - 塀 : Infinity);
  let 良 = null, 値 = -Infinity;
  for (let y = y0; y <= y1; y += 12) for (let x = x0; x <= x1; x += 12) { const v = 良さ(x, y); if (v > 値) { 値 = v; 良 = [x, y]; } }
  for (let 刻 = 6; 刻 > 0.6; 刻 /= 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const x = 良[0] + a * 刻, y = 良[1] + b * 刻, v = 良さ(x, y); if (v > 値) { 値 = v; 良 = [x, y]; } }
  return { x: 良[0], y: 良[1], 余: 値 };
}

/* 堀の内の際は、塀の外の面から八歩。門の前では、枡形の外の面から八歩 */
const 堀の際 = 8;

export function 折れ線の縄を組む(castle, 縄, U, 旧) {
  const k = 0.88 + castle.def / 420, t = 10, masu = 34 * k, 回 = 城の回(castle.id), n = 縄.層.length;
  const 堅の元 = (110 + castle.def * 16) * 2;               // 四角の縄張りの門と同じ（castleMap.js の 門の硬さ）
  const 層 = 縄.層.map((s, i) => {
    const 形 = 輪郭を作る(s.周.map((j) => 縄.点[j]));
    return { name: s.名, i, 形, masu, gates: [], 堀: null, 元: s };
  });
  /* 奥の曲輪の芯。どの層も、芯は奥の曲輪に置く（四角のときの寄せ ox, oy の代わり。広がりは、そこから見て輪郭を包む四角） */
  const 奥 = 層[n - 1], 芯 = 縄.本丸 ? { x: 縄.本丸[0], y: 縄.本丸[1] } : 内の芯(奥.形);
  for (const l of 層) { const [x0, y0, x1, y1] = l.形.枠; l.ox = 芯.x; l.oy = 芯.y; l.hw = Math.max(x1 - 芯.x, 芯.x - x0); l.hh = Math.max(y1 - 芯.y, 芯.y - y0); }
  縄.門.forEach((q, 番) => {
    const l = 層[q.段], 縁 = 最寄り(l.形, q.所[0], q.所[1]), 軸 = 門の軸を作る([縁.x, 縁.y], [l.形.辺[縁.辺].nx, l.形.辺[縁.辺].ny]), 大手 = !!q.大手, w = q.幅 * k;      // 門は、いちばん近い辺の上に据え、外はその辺の外向き
    const hp = Math.round(堅の元 * (1 - q.段 * 0.06) * (大手 ? 1 : 0.76) * (q.堅 || 1));
    l.gates.push({ face: 軸の面(軸), layer: q.段, i: l.gates.length, name: q.名, key: `${l.name}${q.名}`, off: 0, w, hp, max: hp, broken: false,
      masu, open: q.開 || 1, slot: null, hold: null, def: 0, 軸, 大手, 番, 枝: q.枝 || null, 通: q.通 || null });
  });
  for (const l of 層) l.gates.sort((a, b) => (b.大手 ? 1 : 0) - (a.大手 ? 1 : 0)).forEach((g, j) => { g.i = j; });
  /* 曲輪ごとの堀（空堀・切岸も）。門の前には、枡形の立つ張り出しを取る */
  for (const l of 層) {
    const 仕 = l.元.堀; if (!仕) continue;
    const 張ら = l.gates.map((g) => ({ a: g.軸, u0: g.off - g.w * 1.5 - 4, u1: g.off + g.w * 1.5 + 4, 深: masu + t }));
    const 堀形 = 張り出しを足す(l.形, 張ら), 外の輪 = l.i ? 層[l.i - 1].形 : null;
    l.堀 = { 形: 堀形, 内: t + 堀の際, 幅: 仕.幅, 外枠: 外の輪 && ぐるり(堀形, t + 堀の際 + 仕.幅, 12).some((p) => 隔(外の輪, p.x, p.y) > -2) ? 外の輪 : null,      // 外枠 … 奥の曲輪の堀が、外の曲輪の塀に突き当たる城だけに持たせる（horiwa.js 輪の隔）
      種: 仕.種 === "水" ? "moat" : "karabori", 切岸: 仕.種 === "切岸",
      掘る: 仕.側 ? l.形.辺.filter((e) => 仕.側.some(([a, b]) => { const P = 縄.点[a], Q = 縄.点[b], 同 = (x, y, p) => Math.hypot(x - p[0], y - p[1]) < 0.5; return (同(e.ax, e.ay, P) && 同(e.bx, e.by, Q)) || (同(e.ax, e.ay, Q) && 同(e.bx, e.by, P)); })) : null };      // 側 … 掘る辺（点の番の組）。無ければ、ぐるりと掘る
  }
  const 外 = 層[0], 外幅 = 外.堀 ? 外.堀.幅 : 0, 際 = 外.堀 ? 外.堀.内 + 外.堀.幅 : t + 2, 包 = (外.堀 ? 外.堀.形 : 外.形).枠;
  const 広がり = { w: Math.max(-包[0], 包[2]) + 際, h: Math.max(-包[1], 包[3]) + 際 };
  let 遠 = 0; for (const [x, y] of (外.堀 ? 外.堀.形 : 外.形).点) 遠 = Math.max(遠, Math.hypot(x, y) + 際);
  const 坂 = 縄.構 === "山城" ? 1 : 縄.構 === "平山城" ? 0.55 : 0;

  /* 矢倉。縄に所があればそこへ、無ければ、その層の帯に面した出っ張った角へ（四角の縄張りと同じく、奥の曲輪を除く層に四つまで）。塀から二十四歩引く */
  const fac = [], 名を付ける = (l, x, y, 使) => { const dx = x - 芯.x, dy = y - 芯.y, 縦 = Math.abs(dy) > Math.abs(dx) * 0.4, 横 = Math.abs(dx) > Math.abs(dy) * 0.4, S = dy > 0 ? "S" : "N", E = dx > 0 ? "E" : "W";
    const 方 = 縦 && 横 ? 盤の隅(回, S, E) : 盤の方(回, 縦 ? S : E); let 名 = `${l.name}矢倉${方}`, j = 2; while (使.has(名)) 名 = `${l.name}矢倉${方}${"二三四五六"[j++ - 2] || j}`; 使.add(名); return 名; };
  const 使 = new Set(), 矢倉を = (l, x, y) => fac.push({ kind: "矢倉", name: 名を付ける(l, x, y, 使), x, y, 向: 辺の向き(l.形.辺[最寄り(l.形, x, y).辺]), r: 15, hp: 260 + castle.def * 3, max: 260 + castle.def * 3, layer: l.i, cool: 0 });
  層.forEach((l, i) => {
    if (i >= n - 1) return;
    const 次 = 層[i + 1], 決 = (縄.櫓 || []).filter((q) => q.段 === i);
    if (決.length) for (const q of 決) 矢倉を(l, q.所[0], q.所[1]);
    else for (const p of 角の所(l, 次, t).slice(0, 4)) 矢倉を(l, p.x, p.y);
    /* 陣鐘櫓は、層と次の層のあいだの、いちばん広い所 */
    const c = 内の芯(l.形, 次.形, t);
    fac.push({ kind: "陣鐘櫓", name: `${l.name}陣鐘`, x: c.x, y: c.y, r: 14, hp: 200 + castle.def * 2, max: 200 + castle.def * 2, layer: i, cool: 0 });
  });
  const m = { cx: 0, cy: 0, t, layers: 層, moat: { band: 外幅, 空堀: !(外.堀 && 外.堀.種 === "moat") }, n, 普請: [], 出城: null, 回, 構: 縄.構, 縄張: 縄.式, 横長: false, 坂,
    gates: 層.flatMap((l) => l.gates), fac, unit: U,
    折: { 縄, 広がり, 台ら: 坂 ? 山の台ら(縄, 層) : [], 域r: Math.round(Math.max(遠 * 1.1 + 90, 遠 + 150)), 旧, 限: masu + t + 際 + 4, 口ら: null } };
  普請を据える(m, 縄, 芯); 名札を据える(m);
  if (castle.出城) {
    m.出城 = 折れ線の出城(castle, m, U, k);
    if (m.出城) { const 出 = m.出城; for (const sx of [-1, 1]) fac.push({ kind: "矢倉", name: `${出.name}矢倉${盤の方(回, sx > 0 ? "E" : "W")}`, 出城: true, x: 出.ox + sx * (出.hw - 22), y: 出.oy + 出.hh - 22, r: 13, hp: 260 + castle.def * 3, max: 260 + castle.def * 3, layer: 0, cool: 0 }); }
  }
  return m;
}

/* 山と丘の城の、曲輪ごとの平らな台。縄に台があればそれ（ひとつの層が、いくつもの曲輪に分かれる）。無ければ、層ひとつが一枚の台
   （奥の層の所は、奥の台に譲る。抜 … その、譲る輪郭）。i … 層の番、高 … 決まった高さ（無ければ、土地から決める） */
const 山の台ら = (縄, 層) => (縄.台 ? 縄.台.map((q) => ({ 形: 輪郭を作る(q.周.map((j) => 縄.点[j])), i: q.段, 高: q.高 ?? null, 抜: null })) : 層.map((l, i) => ({ 形: l.形, i, 高: l.元.高 ?? null, 抜: 層[i + 1] ? 層[i + 1].形 : null })));

/* ---- 城の中の普請 ---- 品は四角の縄張り（castleMap.js）と同じ、本丸の御殿・蔵・井戸と、次の曲輪の馬屋・蔵二つ。絵だけのもので、当たりには関わらない。
   縄に所（普請: [{ 種, 段, 所, 幅, 奥, 向 }]）があればそこへ、無ければ、塀・堀・門の口・矢倉から離れた所を探す。向 … 間口の向き（盤の右から、下へ回る角） */
const 辺の向き = (e) => { const a = Math.atan2(e.uy, e.ux); return a - Math.round(a / 直角) * 直角; };      // 四十五度までの傾きに直す
const 沿う = (e) => { const a = Math.atan2(e.uy, e.ux); return a - Math.round(a / Math.PI) * Math.PI; };           // 間口を辺に沿わせる向き
function 普請を据える(m, 縄, 芯) {
  const { layers: 層, t, fac, 普請 } = m, n = 層.length, 奥 = 層[n - 1], 二 = n > 1 ? 層[n - 2] : null;
  const 長い辺 = (形) => 形.辺.reduce((a, b) => (b.L > a.L ? b : a)), 広さ = (形, 向) => { const c = Math.cos(向), s = Math.sin(向); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, y] of 形.点) { const a = x * c + y * s, b = y * c - x * s; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } return [a1 - a0, b1 - b0]; };
  const 空き = (l, 次, x, y) => Math.min(-隔(l.形, x, y) - 14, 次 ? (次.堀 ? 隔(次.堀.形, x, y) - 次.堀.内 - 次.堀.幅 : 隔(次.形, x, y) - t) - 6 : Infinity);
  const 口の前か = (l, 次, x, y) => l.gates.some((g) => { const { u, v } = 軸へ(g.軸, x, y); return Math.abs(u) < g.w / 2 + 16 && v > g.軸.half - 130 && v < g.軸.half + 20; })
    || (次 ? 次.gates : []).some((g) => { const { u, v } = 軸へ(g.軸, x, y), 先 = g.軸.half + t + g.masu + (次.堀 ? 次.堀.内 + 次.堀.幅 : t); return Math.abs(u) < g.w * 1.5 + 10 && v > g.軸.half && v < 先 + 70; });
  const 置けるか = (l, 次, x, y, w, h, 向, 余) => { const c = Math.cos(向), s = Math.sin(向), a = w / 2, b = h / 2, p = Math.max(1, Math.ceil(w / 26)), q = Math.max(1, Math.ceil(h / 26));
    for (let i = 0; i <= p; i++) for (let j = 0; j <= q; j++) { if (i && j && i < p && j < q) continue; const u = -a + w * i / p, v = -b + h * j / q, X = x + u * c - v * s, Y = y + u * s + v * c; if (空き(l, 次, X, Y) < 余 || 口の前か(l, 次, X, Y)) return false; }
    const 離れ = (f, r) => { const dx = f.x - x, dy = f.y - y, U = Math.max(0, Math.abs(dx * c + dy * s) - a), V = Math.max(0, Math.abs(dy * c - dx * s) - b); return Math.hypot(U, V) > r; };
    return fac.every((f) => 離れ(f, f.r + 12)) && 普請.every((f) => 離れ(f, Math.min(f.w, f.h) / 2 + 12) && Math.hypot(f.x - x, f.y - y) > (Math.max(f.w, f.h) + Math.max(w, h)) * 0.36) && (!m.天守所 || 離れ(m.天守所, m.天守所.半 * 1.42 + 10)); };
  /* 広い所の真ん中へ（中に）、塀に沿って（際に）。値 … 所の良さ。入らなければ、小さくして探し直す */
  const 中に = (l, 次, w, h, 向, 値, 余 = 12) => { for (const k of [1, 0.86, 0.74, 0.62, 0.5, 0.4]) { let 良 = null, 高 = -Infinity; const [x0, y0, x1, y1] = l.形.枠; for (let y = y0 + 10; y < y1; y += 14) for (let x = x0 + 10; x < x1; x += 14) { const v = 値(x, y); if (v > 高 && 空き(l, 次, x, y) > 余 && 置けるか(l, 次, x, y, w * k, h * k, 向, 余)) { 高 = v; 良 = { x, y, w: w * k, h: h * k, 向 }; } } if (良) return 良; } return null; };
  const 際に = (l, 次, w, h, 値, 余 = 6) => { for (const k of [1, 0.84, 0.7, 0.56, 0.44]) { let 良 = null, 高 = -Infinity; const W = w * k, H = h * k; for (const e of l.形.辺) { if (e.L < W * 0.8) continue; for (let s = Math.min(e.L / 2, W / 2 + 14); s <= Math.max(e.L / 2, e.L - W / 2 - 14); s += 18) { const d = 14 + 余 + H / 2 + 2, x = e.ax + e.ux * s - e.nx * d, y = e.ay + e.uy * s - e.ny * d, v = 値(x, y); if (v > 高 && 置けるか(l, 次, x, y, W, H, 沿う(e), 余)) { 高 = v; 良 = { x, y, w: W, h: H, 向: 沿う(e) }; } } } if (良) return 良; } return null; };
  /* 狭い本丸で、塀ぎわにも真ん中にも天守が入らないとき。台を縮めながら、門の通り道だけを空けて、本丸の内の、門から遠い所へ立てる。それも無ければ、塀からいちばん離れた所へ、入る大きさで立てる */
  const 狭い所に = (l, 半元, 向, 値) => { const c = Math.cos(向), s = Math.sin(向), [x0, y0, x1, y1] = l.形.枠, 四隅 = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const k of [1, 0.86, 0.74, 0.64, 0.55]) { const 半 = Math.max(12, 半元 * k); let 良 = null, 高 = -Infinity; for (let y = y0; y <= y1; y += 8) for (let x = x0; x <= x1; x += 8) { const v = 値(x, y); if (v <= 高 || 四隅.some(([a, b]) => 隔(l.形, x + (a * c - b * s) * 半, y + (a * s + b * c) * 半) > -12)
      || l.gates.some((g) => { const { u, v: w } = 軸へ(g.軸, x, y); return Math.abs(u) < g.w / 2 + 半 + 4 && w > g.軸.half - 64 - 半 && w < g.軸.half + 20; }) || fac.some((f) => Math.hypot(f.x - x, f.y - y) < f.r + 半 * 1.2 + 4)) continue; 高 = v; 良 = { x, y, 向, w: 半 * 2.2 }; } if (良) return 良; }
    const p = 内の芯(l.形); return { x: p.x, y: p.y, 向, w: clamp((p.余 - 8) / 1.42, 8, 半元) * 2.2 }; };
  const 建てる = (kind, p) => { if (p) 普請.push({ kind, ...p }); }, 近さ = (x, y, p) => -Math.hypot(x - p.x, y - p.y);
  const 決 = 縄.普請 || [], 決めた = (種, 段) => 決.filter((q) => q.種 === 種 && (q.段 == null || q.段 === 段)).map((q) => ({ x: q.所[0], y: q.所[1], w: q.幅, h: q.奥, 向: q.向 || 0 }));
  /* 本丸 */
  { const 向 = 辺の向き(長い辺(奥.形)), [W, H] = 広さ(奥.形, 向), 小 = Math.min(W, H), 表 = 奥.gates.find((g) => g.大手) || 奥.gates[0], 表口 = 表 ? 軸から(表.軸, 0, 表.軸.half) : 芯, 遠さ = (x, y) => Math.hypot(x - 表口.x, y - 表口.y);
    /* 天守の所。本丸の奥寄り、門からいちばん遠い塀ぎわ。天守の無い城でも、所だけは空けておく */
    const 半 = clamp(小 * 0.13, 22, 56), 天 = 縄.天守 ? { x: 縄.天守[0], y: 縄.天守[1], 向: 縄.天守[2] ?? 向 } : 際に(奥, null, 半 * 2.3, 半 * 2.3, (x, y) => 遠さ(x, y) + 0.3 * 近さ(x, y, 芯), 8) || 中に(奥, null, 半 * 2.2, 半 * 2.2, 向, (x, y) => 遠さ(x, y), 6) || 狭い所に(奥, 半, 向, 遠さ); if (天) m.天守所 = { x: 天.x, y: 天.y, 半: 縄.天守 && 縄.天守[3] ? 縄.天守[3] : 天.w ? Math.min(半, 天.w / 2.2) : 半, 向: 天.向 };
    if (決.length) for (const 種 of ["御殿", "蔵", "井戸", "馬屋"]) for (let i = 0; i < n; i++) for (const p of 決めた(種, i)) if (決.some((q) => q.種 === 種 && (q.段 ?? n - 1) === i && q.所[0] === p.x && q.所[1] === p.y)) 建てる(種, p);
    if (!決.some((q) => q.種 === "御殿")) 建てる("御殿", 中に(奥, null, W * 0.46, H * 0.29, 向, (x, y) => 近さ(x, y, 芯)));
    if (!決.some((q) => q.種 === "蔵" && q.段 === n - 1)) 建てる("蔵", 際に(奥, null, W * 0.15, H * 0.10, (x, y) => 0.6 * 遠さ(x, y) + 近さ(x, y, m.天守所 || 芯)));
    if (!決.some((q) => q.種 === "井戸")) 建てる("井戸", 中に(奥, null, 小 * 0.06, 小 * 0.06, 0, (x, y) => 近さ(x, y, 普請[0] || 芯) - (普請[0] && Math.hypot(x - 普請[0].x, y - 普請[0].y) < Math.max(普請[0].w, 普請[0].h) * 0.6 ? 200 : 0))); }
  if (二 && !決.some((q) => q.段 === n - 2)) { const 向 = 辺の向き(長い辺(二.形)), [W, H] = 広さ(二.形, 向), 裏 = 二.gates.find((g) => !g.大手), 口 = 裏 ? 軸から(裏.軸, 0, 裏.軸.half) : 芯, 表 = 二.gates.find((g) => g.大手), 前 = 表 ? 軸から(表.軸, 0, 表.軸.half) : 芯;
    建てる("馬屋", 際に(二, 奥, clamp(W * 0.20, 60, 190), clamp(H * 0.06, 20, 46), (x, y) => 近さ(x, y, 前)));
    for (let k = 0; k < 2; k++) { const 前の = k ? 普請[普請.length - 1] : null; 建てる("蔵", 際に(二, 奥, clamp(W * 0.11, 44, 110), clamp(H * 0.05, 20, 44), (x, y) => (前の && 前の.kind === "蔵" ? 近さ(x, y, 前の) : 近さ(x, y, 口)))); } }
}
/* 曲輪の名を立てる所（絵の札。jitsu/shiroe.js 城の札所）。いちばん内は芯、ほかは、次の層とのあいだの広い所で、陣鐘櫓と門から離れた所 */
function 名札を据える(m) {
  const { layers: 層, t, fac } = m; 層.forEach((l, i) => { const 次 = 層[i + 1]; if (!次) { l.札 = { x: l.ox, y: l.oy }; return; } const 物 = [...fac.filter((f) => f.layer === i), ...[...l.gates, ...次.gates].map((g) => 軸から(g.軸, 0, g.軸.half))]; let 良 = null, 高 = -Infinity; const [x0, y0, x1, y1] = l.形.枠;
    for (let y = y0; y < y1; y += 20) for (let x = x0; x < x1; x += 20) { const 空 = Math.min(-隔(l.形, x, y), 隔(次.形, x, y) - t); if (空 < 20) continue; const v = Math.min(空, 90) + 0.3 * Math.min(260, ...物.map((q) => Math.hypot(q.x - x, q.y - y))); if (v > 高) { 高 = v; 良 = { x, y }; } }
    l.札 = 良 || { x: l.ox, y: l.oy }; });
}

/* 矢倉を置く角。その層の輪郭の出っ張った角のうち、次の層から離れ、門の正面に掛からないもの。尖った角・離れた角から順に選ぶ */
function 角の所(l, 次, t) {
  const { 辺 } = l.形, n = 辺.length, 候 = [];
  for (let i = 0; i < n; i++) {
    const a = 辺[(i + n - 1) % n], b = 辺[i], 曲 = Math.atan2(a.ux * b.uy - a.uy * b.ux, a.ux * b.ux + a.uy * b.uy);
    if (曲 < 0.45) continue;
    const hx = -(a.nx + b.nx), hy = -(a.ny + b.ny), H = Math.hypot(hx, hy) || 1, 引 = 26 / Math.max(0.5, Math.cos(曲 / 2)), x = b.ax + hx / H * 引, y = b.ay + hy / H * 引;
    if (隔(l.形, x, y) > -18 || 隔(次.形, x, y) < t + 24) continue;
    if (l.gates.some((g) => { const { u, v } = 軸へ(g.軸, x, y); return Math.abs(u) < g.w * 0.5 + 26 && v > g.軸.half - 90 && v < g.軸.half + 10; })) continue;
    候.push({ x, y, 曲 });
  }
  const 選 = [];
  while (候.length && 選.length < 6) {
    let 良 = -1, 値 = -Infinity;
    候.forEach((p, k) => { const 離 = 選.length ? Math.min(...選.map((q) => Math.hypot(q.x - p.x, q.y - p.y))) : 300, v = Math.min(離, 420) + p.曲 * 60; if (離 > 90 && v > 値) { 値 = v; 良 = k; } });
    if (良 < 0) break;
    選.push(候.splice(良, 1)[0]);
  }
  return 選;
}

/* 出城（castleMap.js 出城を組む と同じもの）を、大手の土橋の脇へ据える。出城は四角のまま、前の門は盤の下を向く */
function 折れ線の出城(castle, m, U, k) {
  const o = m.layers[0], 大手 = o.gates[0], t = m.t; if (!大手) return null;
  const hw = Math.round(U.w * 0.68), hh = Math.round(U.d * 1.15), 堀 = Math.round(26 * Math.max(0.9, k)), a = 大手.軸;
  const 外v = a.half + t + 大手.masu + t + 堀の際 + m.moat.band, 横半 = Math.abs(a.ux) * hw + Math.abs(a.uy) * hh, 奥半 = Math.abs(a.vx) * hw + Math.abs(a.vy) * hh;
  const ub = 大手.off + (大手.open > 0 ? 大手.w * 0.9 : -大手.w * 0.9), 側 = ub >= 0 ? -1 : 1, p = 軸から(a, ub + 側 * (大手.w * 0.8 + 70 + 堀 + t + 横半), 外v + 56 + 堀 + t + 奥半);
  const 名 = "出城", hp = Math.round((110 + castle.def * 16) * 0.9);
  const 門 = { face: "S", layer: -1, i: 0, name: "門", key: `${名}の門`, 出城: true, off: 0, w: Math.round(58 * k), hp, max: hp, broken: false, masu: 0, open: 1, slot: null, hold: null, def: 0 };
  const 口側 = clamp((軸から(a, ub, 外v).x - p.x) / hw, -0.55, 0.55);
  return { 出城: true, name: 名, i: -1, hw, hh, ox: Math.round(p.x), oy: Math.round(p.y), masu: 0, 堀, gates: [門], 口: { off: Math.round(口側 * hw), w: 40 }, 落ちた: false };
}
