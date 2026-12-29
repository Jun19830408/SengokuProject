/* 川の渡り方。深みのある川（se.js・ba.js）で、組（五十人の列）が橋と瀬を通るようにする。

   隊の中どころは、道さがし（battle/route.js）が橋か瀬へ連れて行く。ところが組はめいめいの持ち場へ真っすぐ歩くので、横に広がった隊の
   翼の組は、橋のとなりの深みへ入ってしまう。深みは足が四分に落ち、列が割れる。そこで、
     一、持ち場が、隊の中どころから見て深みの向こうに掛かれば、深みの手前へ引き寄せる（川の手前に並ぶ。中どころが橋の上なら、橋の幅に絞られる）
     二、組と持ち場のあいだに深みがあれば、近い橋か瀬の口を通って渡る。どの口も遠ければ、そのまま深みを渉る（立ち尽くさない）
     三、深みの中にいれば、早く岸へ上がる（川筋に沿って水の中を歩かない）。水の中に掛かった持ち場は、近い岸へ移す（水の中で待たない）
   城攻めの堀（battle/castleMap.js 堀の持ち場・堀を回る）と同じ考えである。深みの無い盤では null を返し、何もしない。値はすべて仮 */
const 粗 = 40, 刻 = 7, 広がり = 130;       // 深みの近さを見る粗い升（歩）、筋を見る刻み（深みの帯十五歩の半分より細かく）、近いとみなす隔たり
const 回りの限り = 900;                  // 口を通る回り道が、まっすぐ渉るよりこれより長ければ、そのまま渉る（歩。深み十五〜二十五歩は、足が四分なので三百八十〜六百三十歩ぶんの手間で、列も割れる）

export function 渡りを作る(場, 橋ら, 瀬) {
  if (!瀬 || !場.実.川.some((r) => r.深み)) return null;
  const { FW, FH, 川 } = 場.実, 深 = 場.深みか, 淵 = 場.淵か, w = Math.ceil(FW / 粗), h = Math.ceil(FH / 粗), 近 = new Uint8Array(w * h);
  for (const r of 川) if (r.深み) { const R = Math.ceil((広がり + r.幅 / 2) / 粗); for (let i = 0; i < r.節.length; i += 2) { const a = (r.節[i][0] / 粗) | 0, b = (r.節[i][1] / 粗) | 0; for (let q = Math.max(0, b - R); q <= Math.min(h - 1, b + R); q++) for (let p = Math.max(0, a - R); p <= Math.min(w - 1, a + R); p++) 近[q * w + p] = 1; } }
  const 近い = (x, y) => 近[Math.max(0, Math.min(h - 1, (y / 粗) | 0)) * w + Math.max(0, Math.min(w - 1, (x / 粗) | 0))] === 1;
  /* 口（橋と瀬）。n … 渡る向き、u … 口の幅に沿う向き、半 … 口のまん中から岸を出るまで、開 … 口の幅の半分（組の芯が通ってよい幅） */
  const 口 = [];
  for (const b of 橋ら) if (川.some((r) => r.深み && r.節.some(([x, y]) => Math.hypot(x - b.cx, y - b.cy) < 24))) 口.push({ x: b.cx, y: b.cy, nx: b.nx, ny: b.ny, ux: b.ux, uy: b.uy, 半: b.半 + 16, 開: 11, 橋: true });
  for (const g of 瀬) 口.push({ x: g.x, y: g.y, nx: -g.uy, ny: g.ux, ux: g.ux, uy: g.uy, 半: g.半 + 20, 開: g.開 - 26, 橋: false });
  /* 橋の口。両の岸の、橋のまん中の筋の上の点（道さがしの網に足す。battle/route.js）。対 … 向こうの口の番 */
  const 橋の口 = []; for (const g of 口) if (g.橋) { const n = 橋の口.length; 橋の口.push({ x: g.x + g.nx * g.半, y: g.y + g.ny * g.半, 対: n + 1 }, { x: g.x - g.nx * g.半, y: g.y - g.ny * g.半, 対: n }); }
  const 深みの長さ = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(L / 4)); let 数 = 0; for (let k = 0; k <= n; k++) if (深(ax + dx * k / n, ay + dy * k / n)) 数++; return 数 * L / (n + 1); };
  /* a から b への筋が、深みに入る初めの所（〇〜一）。入らなければ -1 */
  const 跨ぐ所 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, n = Math.ceil(Math.hypot(dx, dy) / 刻); for (let k = 1; k <= n; k++) if (深(ax + dx * k / n, ay + dy * k / n)) return k / n; return -1; };
  /* 三。深みの中 (x, y) から行き先 (tx, ty) へ向かうときに、まず上がる岸。十六の向きのうち、深みを出るまで（足が四分なので二十五倍に数える）と、
     出た所から行き先まで（遠ければ向きだけを見る。途中でまた深みに入るなら、それも二十五倍）の和がいちばん短い所。海や淵へは出ない */
  const 上がる = (x, y, tx = x, ty = y) => {
    const L = Math.hypot(tx - x, ty - y), 先 = L > 160 ? 160 / L : 1, gx = x + (tx - x) * 先, gy = y + (ty - y) * 先; let 良 = null, 費 = Infinity;
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, ux = Math.cos(a), uy = Math.sin(a); let d = 4; while (d < 90 && 深(x + ux * d, y + uy * d)) d += 4;
      const ex = x + ux * (d + 6), ey = y + uy * (d + 6); if (d >= 90 || 淵(ex, ey) || 深(ex, ey) || ex < 20 || ey < 20 || ex > FW - 20 || ey > FH - 20) continue;
      const v = d * 25 + Math.hypot(gx - ex, gy - ey) + 深みの長さ(ex, ey, gx, gy) * 25; if (v < 費) { 費 = v; 良 = { x: ex, y: ey }; }
    }
    return 良;
  };
  /* 一。持ち場 (tx, ty) を、隊の中どころ (cx, cy) の側の岸へ引き寄せる。変えないなら null。中どころが深みの中なら、水の中の持ち場だけを近い岸へ移す */
  const 岸へ = (cx, cy, tx, ty) => { if (深(cx, cy)) return 深(tx, ty) ? 上がる(tx, ty) : null; const t = 跨ぐ所(cx, cy, tx, ty); if (t < 0) return null; const L = Math.hypot(tx - cx, ty - cy), s = Math.max(0, t - (刻 + 5) / L); return { x: cx + (tx - cx) * s, y: cy + (ty - cy) * s }; };
  /* 口 g の、どちらの岸が行き先 (tx, ty) の側か（一か −一。口の向き n の側が一）。行き先が川筋に沿った先にあって、口の向きからは決めにくい
     ときは、それぞれの岸から行き先までに残る深みの長さを比べる。もとは「いま居る側の反対の岸」へ渡っていたので、口のまん中を越える
     たびに渡る先が入れ替わり、行き先が川筋に沿った先にある隊は、浅瀬の中で行きつ戻りつして止まった */
  const 渡り終え = 8;                    // 渡った先の岸の口まで、あとこれだけ（歩）なら、渡り終えたとみなす。隊は行き先の六歩手前で足を止めるので、これより短いと、出口の際で立ち止まる
  const 先の側 = (g, tx, ty) => { const e = (tx - g.x) * g.nx + (ty - g.y) * g.ny; if (Math.abs(e) > g.半 + 60) return e > 0 ? 1 : -1; const 残 = (k) => 深みの長さ(g.x + g.nx * k * (g.半 + 4), g.y + g.ny * k * (g.半 + 4), tx, ty), 甲 = 残(1), 乙 = 残(-1); return Math.abs(甲 - 乙) < 1 ? (e >= 0 ? 1 : -1) : 甲 < 乙 ? 1 : -1; };
  /* 二。組 (x, y) から持ち場 (tx, ty) へ行くのに、深みを跨ぐなら、通る口の、次に向かう所を返す。跨がないか、どの口も遠ければ null。
     組の横のずれ（持ち場の、隊の中どころからのずれ。横x・横y）を口の幅の内に写し、広い瀬では横に広がったまま渡る */
  const 口へ = (x, y, tx, ty, 横x = 0, 横y = 0, 決 = null, 決側 = 0) => {
    if (深(x, y)) return 上がる(x, y, tx, ty);
    if (跨ぐ所(x, y, tx, ty) < 0) return null;
    const 直 = Math.hypot(tx - x, ty - y); let 良 = null, 良の側 = 1, 費 = 直 + 回りの限り;
    for (const g of 決 ? [決] : 口) {
      const v = Math.hypot(g.x - x, g.y - y) + Math.hypot(tx - g.x, ty - g.y); if (v >= 費) continue;
      const s = (x - g.x) * g.nx + (y - g.y) * g.ny, m = (x - g.x) * g.ux + (y - g.y) * g.uy, k = (決 && 決側) || 先の側(g, tx, ty); if (s * k > (Math.abs(m) <= g.開 + 6 ? g.半 - 渡り終え : 決側 ? g.半 : 0)) continue;      // もう行き先の側の岸にいる（ほかの川を渡る口か、渡り終えた口）
      費 = v; 良 = g; 良の側 = k;
    }
    if (!良) return null;
    const g = 良, s = (x - g.x) * g.nx + (y - g.y) * g.ny, m = (x - g.x) * g.ux + (y - g.y) * g.uy, 横 = Math.max(-g.開, Math.min(g.開, 横x * g.ux + 横y * g.uy));
    /* もう口の幅の内にいれば（岸の内か、口の前）、渡り切った向こうの岸へ。まだなら、手前の岸の口へ */
    const 内 = Math.abs(m) <= g.開 + 6 && Math.abs(s) <= g.半 + 10, a = 内 ? Math.max(-g.開, Math.min(g.開, m)) : 横, d = 内 ? 良の側 * (g.半 + 4) : -良の側 * (g.半 + 2);
    return { x: g.x + g.nx * d + g.ux * a, y: g.y + g.ny * d + g.uy * a, 口: g, 側: 良の側, 内 };
  };
  /* 筋の口。a から b へのまっすぐの筋が深みに入る所（割 t）の脇、寄せ 歩の内にある橋か瀬の口（近いほう）。渡った先の岸から b までに残る深みが、
     まっすぐ行くときより短くなる口だけ（ならないなら、渡っても仕方が無い）。返すのは { 口, 側（渡った先の岸。一か −一） } か null。
     手ずから指された隊は、これがあるときだけ口へ寄る（battle/engine.js 手の渡り） */
  const 筋の口 = (ax, ay, bx, by, t, 寄せ) => { const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; let 良 = null, 近d = 寄せ; for (const g of 口) { const dx = x - g.x, dy = y - g.y; if (Math.abs(dx * g.nx + dy * g.ny) > g.半 + 40) continue; const d = Math.max(0, Math.abs(dx * g.ux + dy * g.uy) - g.開); if (d > 近d) continue; const 側 = (ax - g.x) * g.nx + (ay - g.y) * g.ny > 0 ? -1 : 1, 岸 = 側 * (g.半 + 4), 直 = Math.hypot(bx - ax, by - ay), m = Math.max(-g.開, Math.min(g.開, (ax - g.x) * g.ux + (ay - g.y) * g.uy)), qx = g.x + g.ux * m, qy = g.y + g.uy * m;
    if (Math.hypot(qx - g.nx * 岸 - ax, qy - g.ny * 岸 - ay) + 2 * g.半 + Math.hypot(bx - qx - g.nx * 岸, by - qy - g.ny * 岸) > 直 + 寄せ * 1.5) continue;      // 後ろへ戻るか、大きく回る口は選ばない
    if (深みの長さ(g.x + g.nx * 側 * (g.半 + 4), g.y + g.ny * 側 * (g.半 + 4), bx, by) > 深みの長さ(ax, ay, bx, by) - 2) continue; 近d = d; 良 = { 口: g, 側 }; } return 良; };
  return { 近い, 口, 橋の口, 深みか: 深, 深みの長さ, 跨ぐ所, 筋の口, 上がる, 岸へ, 口へ };
}
