
/* ==== ここから下は、新しい地図の試しページ（tools/chizu2）の組み立てのときだけ足す口 ====
   遠近のある眺めで描く兵を集める。盤の見た目の状態（組態・本陣態）を進め、映る兵を一人ずつ 出 へ書く。
     目 … 眺める所 [x, y]（盤の歩）　範 … 状態を進める四角（無ければ盤のすべて）　映る(x, y, 余り) … 画に掛かるか
     出 … { f: 小数の並び（一人八つ：x, y, 丈, 幅, 旗のずれ（差さぬ者は負）, 馬印の番（無ければ〇）, 倒れたか, 組の動き）, k: 札の鍵, 限: 人数の上限,
          間引く: 隔たりから、何人に一人を描くかを返す手（無ければ全員）。間引いたぶん、描く一人を大きくして、隊の濃さを保つ }
   向きの目は、眺める所から兵を見る向きに合わせて一人ずつ決める（画面の真ん中と端とで、見る向きが違うため） */
/* 間引いたときの、一人の大きさ。中ほどの遠さでは少しだけ、数キロ先では一人が一画素を割らないように大きくする */
const 間引きの倍 = (飛) => (飛 <= 1 ? 1 : Math.pow(飛, 飛 > 4 ? 0.42 : 0.2));
export function 遠近の兵(b, nowSec, 目所, 範, 映る, 出) {
  城盤 = false;
  const dt = 新絵状態を進める(b, nowSec, 範 || null), 態 = 盤の態(b), 尺2 = fieldScale(), 段 = 1, 角 = Math.PI / 8;
  動きの時を進める(dt, nowSec, true);
  const F = 出.f, K = 出.k; let 数 = 0;
  const 置く = (x, y, 鍵, 丈, 幅, 旗位, 印, 倒, 動) => { if (数 >= 出.限) return; const o = 数 * 8; F[o] = x; F[o + 1] = y; F[o + 2] = 丈; F[o + 3] = 幅; F[o + 4] = 旗位; F[o + 5] = 印; F[o + 6] = 倒; F[o + 7] = 動; K[数++] = 鍵; };
  const 見向き = (x, y) => -(Math.atan2(y - 目所[1], x - 目所[0]) + Math.PI / 2) / 角;
  for (const e of 態.倒れ) {
    if (e.立t == null || !映る(e.x, e.y, 12)) continue;
    const h = e.立h, 癖r = (h >>> 27) % 16, 経 = 動時.刻 - e.立t, 目 = ((Math.round(e.立a / 角 + 見向き(e.x, e.y)) % 16) + 16) % 16, 旗 = e.型 !== "kiba" && 指物を差すか(h);
    置く(e.x, e.y, 鍵を組む(側番[e.立側] || 0, e.型 === "yumi" ? 種番.yumi : e.型 === "teppo" ? 種番.teppo : 種番.yari, e.立癖 != null ? e.立癖 : 癖r < 12 ? 0 : 癖r < 15 ? 2 : 3, 0, 目, 倒れの姿(Math.min(1, 経 / 1.15), (h >>> 7) % 3, 旗), 段),
      0.9 + ((h >>> 3) % 21) / 100, 0.92 + ((h >>> 9) % 17) / 100, -1, 0, 1, 0);
  }
  for (const c of b.corps) {
    if (c.dead || c.destroyed) continue;
    const 側 = c.日和見 ? "Y" : (c.side === "P" ? "P" : "E");
    for (const q of c.squads) {
      if (q.men <= 0) continue;
      const s = 組態.get(q); if (!s || !s.初 || !映る(s.dx, s.dy, 60)) continue;
      const 飛 = 出.間引く ? 出.間引く(Math.hypot(s.dx - 目所[0], s.dy - 目所[1])) : 1, 倍 = 間引きの倍(飛);
      const alive = Math.max(0, Math.min(50, Math.round(q.men)) - (s.借り || 0)), 場 = q.type === "kiba" ? 馬持場 : 持場, 頭 = 組頭の番(q, c, alive), 変わり = 変わり者(q, 頭);
      for (let n = 0; n < alive; n++) {
        if (!s.生[n] || (飛 > 1 && n % 飛 && n !== 頭)) continue;
        const h = n === 頭 ? 組頭の種(q) : 兵の種(q, n), wx = s.sx[n] + (((h >>> 21) % 7) - 3) * 0.22, wy = s.sy[n] + (((h >>> 24) % 7) - 3) * 0.22;
        if (!映る(wx, wy, 12)) continue;
        let dir = s.描[n] / 角 + 見向き(wx, wy); if (!s.噛) dir += (((h >>> 18) % 9) - 4) * 0.11;
        let 目 = ((Math.round(dir) % 16) + 16) % 16;
        { const 前目 = s.目[n]; if (前目 >= 0) { let dd = dir - 前目; dd -= Math.round(dd / 16) * 16; if (Math.abs(dd) < 0.62) 目 = 前目; } s.目[n] = 目; }
        const 癖 = 被り物の癖(h, n, 変わり), 鍵 = 立体の兵(s, n, q, n === 頭, 側, 場[n][2] < 2, 尺2, b, 目, h, 癖, 段);
        置く(wx, wy, 鍵, (0.9 + ((h >>> 3) % 21) / 100) * 倍, (0.92 + ((h >>> 9) % 17) / 100) * 倍, n !== 頭 && q.type !== "kiba" && 指物を差すか(h) ? ((h >>> 13) % 64) / 64 : -1, 0, 0, s.速[n]);
      }
    }
    const t = 本陣態.get(c); if (!t || !t.初 || !t.広.初) continue; const T = t.広, 飛 = 出.間引く ? 出.間引く(Math.hypot(T.x[0] - 目所[0], T.y[0] - 目所[1])) : 1, 倍 = 間引きの倍(飛);
    for (let n = 0; n < t.数; n++) {
      if (飛 > 1 && n > 1 && n % 飛) continue;
      const wx = T.x[n], wy = T.y[n]; if (!映る(wx, wy, 16) || (n === 0 && c.将討たれ)) continue;
      const 立 = 立体の本陣(T, n, c, 側, 見向き(wx, wy), 段), h = (T.名鍵 + n * 2654435761) >>> 0;
      置く(wx, wy, 立.鍵, (0.96 + ((n * 13) % 10) / 100) * 倍, 倍, n > 1 ? ((n * 29) % 64) / 64 : -1, n === 1 ? { 長旗: 1, 金の扇: 2, 金の唐傘: 3 }[馬印の形[将の格(b, c)]] : 0, 0, T.速[n]);
    }
  }
  出.数 = 数;
  return dt;
}
export { 新絵状態を進める as 兵の見た目を進める };
