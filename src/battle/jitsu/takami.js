/* 高い所の一覧（GDD 8.6）。実際の土地の野の高さから、弓・鉄砲を上げたり、受け手が拠ったりできる丘の頂を拾う。

   もとの野では、丘と山は置いた物（field.js HILLS・MOUNTAINS）で、采配はその一覧から拠る所を選んでいた。街道ごとの実際の
   土地の戦場には、置いた丘が無い。高さは盤のすべての所にあるのに一覧が空なので、「高い所へ弓・鉄砲を上げる」「守る側が
   高い所に拠る」という前からの決まりが、新しい地図では一度も働かなかった（七十二戦で〇回）。

   頂とするのは、まわり（輪の外）より高く、上がりきった所がひらけていて（森の中では見通しも射る筋も通らない）、
   水や急な斜面でない所。高い順ではなく、まわりとの差が大きい順に、間を空けて拾う。値はすべて仮

   返すのは { x, y, r, rise, 格 } の並び。r … 頂の広さ（まわりより四m高いところまで。采配は r の四割五分を「頂」とみる）、
   rise … まわりとの差、格 … 選ぶときの重み（差が三十mを超える頂は、少し遠くても選ぶ。field.js 高みの格） */
const 刻み = 40, 輪 = 220, 差の底 = 12, 間 = 300, 縁 = 160, 限り = 24, 向き数 = 16;
const 塞がる地 = new Set(["forest", "yamamori", "deep", "fukami", "ford", "ogawa", "village"]);

export function 高い所を探す(場, 地名) {
  const { FW, FH } = 場.実, 丈 = 場.丈, w = Math.floor((FW - 縁 * 2) / 刻み), h = Math.floor((FH - 縁 * 2) / 刻み);
  if (w < 3 || h < 3) return [];
  const 高 = new Float32Array(w * h), X = (i) => 縁 + i * 刻み, Y = (j) => 縁 + j * 刻み;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) 高[j * w + i] = 丈(X(i), Y(j));
  const 向 = [...Array(向き数).keys()].map((k) => [Math.cos(k * 2 * Math.PI / 向き数), Math.sin(k * 2 * Math.PI / 向き数)]), 候 = [];
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const v = 高[j * w + i]; let 頂 = true;
    for (let dj = -1; 頂 && dj <= 1; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && 高[(j + dj) * w + i + di] > v + 0.4) { 頂 = false; break; }
    if (!頂) continue;
    const x = X(i), y = Y(j); let 和 = 0, 高い向き = 0;
    for (const [ux, uy] of 向) { const d = v - 丈(x + ux * 輪, y + uy * 輪); 和 += Math.min(d, 60); if (d >= 6) 高い向き++; }
    const 差 = 和 / 向き数; if (差 < 差の底 || 高い向き < 向き数 * 0.62) continue;
    /* 上がりきった所が、ひらけていて、立てること */
    let 塞 = 0, 数 = 0; for (let q = -60; q <= 60; q += 30) for (let p = -60; p <= 60; p += 30) { if (p * p + q * q > 3700) continue; 数++; if (塞がる地.has(地名(x + p, y + q))) 塞++; }
    if (塞 > 数 * 0.35 || 塞がる地.has(地名(x, y))) continue;
    候.push({ x, y, 差 });
  }
  候.sort((a, b) => b.差 - a.差); const 出 = [];
  for (const c of 候) {
    if (出.length >= 限り) break; if (出.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 間)) continue;
    const v = 丈(c.x, c.y); let r = 80;
    for (; r < 200; r += 20) { let 和 = 0; for (const [ux, uy] of 向) 和 += Math.min(20, v - 丈(c.x + ux * r, c.y + uy * r)); if (和 / 向き数 > 4) break; }
    出.push({ x: c.x, y: c.y, r, rise: Math.round(c.差), 格: c.差 > 30 ? 1.42 : 1, 生: true });
  }
  return 出;
}
