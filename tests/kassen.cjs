/* ==========================================================================
   合戦（筋書きのある一戦）── 関ヶ原

   キャンペーンの合戦は、そのときの家と兵から盤を組み立てる。ここで見るのは
   その逆で、地形も布陣も史実に定めた一戦である。

   見るのは八つ。
     一　野が実際の土地どおりに組めているか（標高・坂・川・街道・橋。battle/jitsu/ba.js）
     二　布陣が盤に収まり、隊数と兵数が表と合うか
     三　黄の隊は戦に加わらないか（撃たず・撃たれず・動かず）
     四　南宮山の押さえは、山の去就が決まるまで動けないか
     五　決まれば手が離れるか
     六　小早川は、条件が揃わねば東へ、揃えば西へ傾くか
     七　日暮れまでに決着がつくか
     八　途中の控えから戻せるか
   ========================================================================== */
const path = require('path');
const H = require(path.join(__dirname, '..', 'build', 'harness.cjs'));
const {
  合戦を仕立てる, 合戦を畳む, 合戦の問いに答える, 指図の縛り, 合戦を控える, 合戦を戻す,
  stepBattle, corpsMen, terrainAt, FIELD, MOUNTAINS, HILLS, RIVERS, TERRAIN, 野の道, placeSquads, 山が遮るか,
  setFieldKind, setFieldSeed, layoutField,
} = H;

const 咎 = [];
const 確 = (名, 可, 添 = '') => {
  console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`);
  if (!可) 咎.push(名);
};
const 賽 = (n) => {
  let 種 = n | 0;
  Math.random = function () {
    種 |= 0; 種 = (種 + 0x6D2B79F5) | 0;
    let t = 種; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ------------------------------------------------ 一　野が写しどおりか */
console.log('\n── 一　関ヶ原の野');
賽(11);
{
  const r = 合戦を仕立てる('sekigahara', '西');
  確('筋書きから盤が組める', !!r && !!r.b);
  確('野の広さが実際の土地どおり', FIELD.w === 9905 && FIELD.h === 6490, `${FIELD.w}×${FIELD.h}歩（一歩＝1m）`);
  const 場 = H.実の場;
  確('実際の標高の図を据えている', !!場 && 場.実.内.length === 場.実.gw * 場.実.gh);
  const 峰 = (名) => [...MOUNTAINS, ...HILLS].find((m) => m.名 === 名), 南 = 峰('南宮山'), 松 = 峰('松尾山'), 宿 = 場.丈(3271, 2097);
  確('布陣の山と丘に名が立つ', ['松尾山', '南宮山', '笹尾山', '天満山', '桃配山'].every(峰));
  // 国土の高さ：南宮山は四百歩を超え、松尾山は三百歩に届かない。関ケ原の宿はどちらより百五十歩より低い
  確('南宮山は四百歩、松尾山は二百八十歩ほどに立つ', Math.abs(場.丈(南.x, 南.y) - 410) < 25 && Math.abs(場.丈(松.x, 松.y) - 285) < 20,
    `南宮山 ${場.丈(南.x, 南.y).toFixed(0)} ／ 松尾山 ${場.丈(松.x, 松.y).toFixed(0)} ／ 関ケ原宿 ${宿.toFixed(0)}`);
  確('山は野より百五十歩より高い', 場.丈(松.x, 松.y) - 宿 > 150 && 場.丈(南.x, 南.y) - 宿 > 250);
  確('関ヶ原の野は平らである', TERRAIN[terrainAt(3480, 2300)].speed >= 0.9 && 場.傾き(3480, 2300) < 0.08, `${terrainAt(3480, 2300)} 傾き ${場.傾き(3480, 2300).toFixed(3)}`);
  const 川 = RIVERS.find((x) => x.名 === '相川'), n = 川.節[Math.floor(川.節.length / 2)];
  確('相川は歩いて渡れる浅さである', terrainAt(n.x, n.y) === 'ford', `${terrainAt(n.x, n.y)}`);
  const 橋 = 川.渡し.find((w) => w.種 === '橋');
  確('相川に橋が架かっている', terrainAt(橋.x, 橋.y) === 'bridge', `${terrainAt(橋.x, 橋.y)}`);
  const 道 = 野の道.find((x) => x.名 === '中山道'), d = 道.節[Math.floor(道.節.length / 2)];
  確('中山道が通っている', terrainAt(d.x, d.y) === 'road', `${terrainAt(d.x, d.y)}`);
  確('森と急な斜面は、野より足が鈍る', [TERRAIN.kyushamen, TERRAIN.forest, TERRAIN.yamamori].every((t) => t.speed < TERRAIN.plain.speed) && H.坂の足(6300, 3400, 1, 0, 40) < 0.5,
    `山の森 ${TERRAIN.yamamori.speed} ／ 森 ${TERRAIN.forest.speed} ／ 急斜面 ${TERRAIN.kyushamen.speed}×坂 ${H.坂の足(6300, 3400, 1, 0, 40).toFixed(2)}`);
  // 登りは下りより鈍く、平らな所は変わらない
  const 登 = H.坂の足(6300, 3400, 1, 0, 40), 坂向 = 場.丈(6340, 3400) > 場.丈(6260, 3400), 逆 = H.坂の足(6300, 3400, -1, 0, 40);
  確('登りは下りより足が鈍る', 坂向 ? 登 < 逆 : 逆 < 登, `東へ ${登.toFixed(2)} ／ 西へ ${逆.toFixed(2)}`);
  確('平らな所では坂に足を取られない', H.坂の足(3480, 2300, 1, 0, 40) > 0.85, H.坂の足(3480, 2300, 1, 0, 40).toFixed(2));
  // 山は向こう側を隠す。山の上に居るなら、麓の野が見える
  確('山は向こう側を隠す', 山が遮るか(南.x - 南.r * 2, 南.y, 南.x + 南.r * 1.6, 南.y));
  確('平らな野では隠されない', !山が遮るか(3000, 2000, 3900, 2100));
  確('松尾山の上からは関ヶ原の野が見える', !山が遮るか(松.x, 松.y - 200, 3000, 2300));
  合戦を畳む();
}

/* ------------------------------------- 一の二　山（街道ごとの野） */
console.log('\n── 一の二　山越えの街道に立つ山');
賽(17);
{
  /* 山の数は、道の質で決まる。

     もとは街道〇・山道一・難所二と据えていた。これでは山がめったに野へ出ず、
     山を使って戦う筋がそもそも通らなかった（野に山が立つのは二割七分）。
     いまは難所三・山道二を据え、街道は賽次第（四割二分で一つ）、広い野では
     もう一つ増える。立つ野は七割二分になった。

     一つの種で数を決め打ちにすると、置き場が取れずに縮めて置き直した野で
     すぐ崩れる。十二の野で均して、道の質の順が狂わぬことを見る。 */
  const 山を数える = (質) => {
    let 延 = 0;
    for (let i = 0; i < 12; i++) {
      setFieldKind(質); setFieldSeed('a' + i, 'b' + i); layoutField(8000, 6);
      延 += MOUNTAINS.length;
    }
    return 延 / 12;
  };
  const 街 = 山を数える('街道'), 山路 = 山を数える('山道'), 難 = 山を数える('難所');
  確('街道の野に立つ山は、あっても僅か', 街 <= 1.2, `平均 ${街.toFixed(2)}山`);
  確('山道の野には山が立つ（街道より多い）', 山路 >= 2 && 山路 > 街,
    `街道 ${街.toFixed(2)}山 → 山道 ${山路.toFixed(2)}山`);
  確('難所の野はさらに多い', 難 > 山路, `山道 ${山路.toFixed(2)}山 → 難所 ${難.toFixed(2)}山`);
  // 山を川が貫かないこと（六十の野で）
  let 貫 = 0;
  for (let i = 0; i < 60; i++) {
    setFieldKind(i % 2 ? '難所' : '山道'); setFieldSeed('c' + i, 'd' + i); layoutField(6000 + i * 120, 6);
    for (const m of MOUNTAINS) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const t = terrainAt(m.x + Math.cos(a) * m.r * 0.7, m.y + Math.sin(a) * m.r * 0.7);
        if (t === 'deep' || t === 'ford' || t === 'bridge') { 貫++; k = 99; }
      }
    }
  }
  確('川が山を貫かない', 貫 === 0, `六十の野で ${貫} 件`);
  setFieldKind('街道');
}

/* ------------------------------------------------ 二　布陣 */
console.log('\n── 二　布陣');
賽(12);
{
  const b = 合戦を仕立てる('sekigahara', '西').b;
  const 旗 = (f) => b.corps.filter((c) => c.筋 && c.筋.旗 === f);
  const 兵 = (l) => Math.round(l.reduce((a, c) => a + corpsMen(c), 0));
  確('六十三隊が並ぶ', b.corps.length === 63, `${b.corps.length}隊`);
  確('西軍は二十一隊（南宮山の毛利勢を含む）', 旗('西').length === 21, `${兵(旗('西')).toLocaleString()}人`);
  確('西軍の総勢は六万一千八百', Math.abs(兵(旗('西')) - 61800) < 60, `${兵(旗('西')).toLocaleString()}人`);
  const 戦う西 = 旗('西').filter((c) => !c.不戦);
  確('うち実際に戦うのは三万二千四百（不戦の島津と南宮山を除く）',
    Math.abs(兵(戦う西) - 32400) < 60, `${兵(戦う西).toLocaleString()}人`);
  確('東軍は三十四隊', 旗('東').length === 34, `${兵(旗('東')).toLocaleString()}人`);
  確('去就の定まらぬ隊は小早川勢の八隊', 旗('黄').length === 8, `${兵(旗('黄')).toLocaleString()}人`);
  確('盤からはみ出した隊がない',
    b.corps.every((c) => c.x >= 0 && c.y >= 0 && c.x <= FIELD.w && c.y <= FIELD.h));
  const 三成 = b.corps.find((c) => c.name === '石田三成');
  const 家康 = b.corps.find((c) => /徳川家康/.test(c.name));
  確('三成は西、家康は東に立つ', 三成.x < FIELD.w * 0.3 && 家康.x > FIELD.w * 0.5,
    `三成 x=${Math.round(三成.x)} ／ 家康 x=${Math.round(家康.x)}`);
  確('黄の隊は日和見として置かれる', 旗('黄').every((c) => c.日和見));
  確('南宮山の毛利勢は西軍の不戦（黄ではない）',
    b.corps.filter((c) => c.筋 && c.筋.属 === '南宮山').every((c) => c.不戦 && c.筋.旗 === '西'));
  確('南宮山の押さえは六隊', b.corps.filter((c) => c.縛り).length === 6);
  合戦を畳む();
}

/* ------------------------------------------------ 二の二　川と当たる相手 */
console.log('\n── 二の二　川の位置と、当たる相手');
賽(18);
{
  const b = 合戦を仕立てる('sekigahara', '西').b;
  const 水 = (t) => t === 'deep' || t === 'ford' || t === 'bridge';
  let 濡 = [];
  for (const c of b.corps) {
    let n = 0, w = 0;
    for (const q of c.squads) { if (q.men <= 0) continue; n++; if (水(terrainAt(q.x, q.y))) w++; }
    if (w > n * 0.03) 濡.push(`${c.name} ${Math.round(w / n * 100)}%`);
  }
  確('川の中に布陣している隊がない', 濡.length === 0, 濡.join(' / '));
  const 生 = (f) => b.corps.filter((c) => c.筋 && c.筋.旗 === f && !c.日和見 && !c.控え && !c.縛り);
  const 跨 = (a, z) => { let n = 0;
    for (let k = 1; k < 40; k++) if (terrainAt(a.x + (z.x - a.x) * k / 40, a.y + (z.y - a.y) * k / 40) === 'deep') n++;
    return n; };
  let 挟 = [];
  for (const c of 生('西')) {
    const e = 生('東').map((o) => ({ o, d: Math.hypot(o.x - c.x, o.y - c.y) })).sort((x, y) => x.d - y.d)[0];
    if (跨(c, e.o)) 挟.push(`${c.name}→${e.o.name}`);
  }
  確('正面の敵とのあいだに淵を挟む隊がない', 挟.length === 0, 挟.join(' / '));
  // 史実の当たり
  const 近い敵 = (名) => {
    const c = b.corps.find((x) => x.name === 名);
    return 生('東').map((o) => ({ o, d: Math.hypot(o.x - c.x, o.y - c.y) })).sort((x, y) => x.d - y.d)[0].o.name;
  };
  確('石田隊の正面は黒田長政', 近い敵('石田三成') === '黒田長政', 近い敵('石田三成'));
  確('島左近の正面も黒田長政', 近い敵('島左近') === '黒田長政', 近い敵('島左近'));
  確('宇喜多隊の正面は福島正則', 近い敵('宇喜多秀家') === '福島正則', 近い敵('宇喜多秀家'));
  確('大谷隊の正面は藤堂高虎', 近い敵('大谷吉継') === '藤堂高虎', 近い敵('大谷吉継'));
  確('島津隊の正面は稲葉貞通', 近い敵('島津義弘') === '稲葉貞通', 近い敵('島津義弘'));
  // 西軍は西の高みに拠る（正面の敵より高い所に立つ）
  const 丈 = (c) => H.実の場.丈(c.x, c.y), 高い = 生('西').filter((c) => {
    const e = 生('東').map((o) => ({ o, d: Math.hypot(o.x - c.x, o.y - c.y) })).sort((x, y) => x.d - y.d)[0].o;
    return 丈(c) > 丈(e) + 3; }).length;
  確('西軍は西の高みに拠る（八割が正面の敵より高い）', 高い >= 生('西').length * 0.8, `${高い}／${生('西').length}隊`);
  合戦を畳む();
}

/* ------------------------------------------------ 三　黄の隊は戦に加わらない */
console.log('\n── 三　去就の定まらぬ隊');
賽(13);
{
  const b = 合戦を仕立てる('sekigahara', '西').b;
  b.phase = 'fight'; b.委ねた = true;
  for (const c of b.corps) c.auto = true;
  const 黄 = b.corps.filter((c) => c.日和見);
  const 元 = 黄.map((c) => ({ x: c.x, y: c.y, 兵: corpsMen(c) }));
  for (let i = 0; i < 300; i++) { if (b.筋書き.問い) 合戦の問いに答える(b, false); stepBattle(b, 0.2); }
  const なお黄 = 黄.filter((c) => c.日和見);
  const 動 = なお黄.map((c, k) => Math.hypot(c.x - 元[黄.indexOf(c)].x, c.y - 元[黄.indexOf(c)].y));
  const 損 = なお黄.map((c) => 元[黄.indexOf(c)].兵 - corpsMen(c));
  確('日和見のままの隊は動かない', 動.every((d) => d < 40), `いちばん動いた隊で ${Math.round(Math.max(0, ...動))}歩`);
  確('日和見のままの隊は撃たれない', 損.every((d) => d < 1), `いちばん減った隊で ${Math.round(Math.max(0, ...損))}人`);
  合戦を畳む();
}

/* ------------------------------------------------ 四・五　南宮山の押さえ */
console.log('\n── 四　南宮山の押さえ');
賽(14);
{
  const b = 合戦を仕立てる('sekigahara', '東').b;
  b.phase = 'fight'; b.委ねた = true;
  for (const c of b.corps) c.auto = true;
  const 押 = b.corps.filter((c) => c.縛り);
  const 元 = 押.map((c) => ({ x: c.x, y: c.y }));
  確('押さえには下知できない', !!指図の縛り(b, 押[0]), 指図の縛り(b, 押[0]) || '');
  確('押さえでない隊には下知できる',
    !指図の縛り(b, b.corps.find((c) => /福島正則/.test(c.name))));
  let 決 = null, 決時の動 = null;
  for (let i = 0; i < 4000 && b.phase === 'fight'; i++) {
    if (b.筋書き.問い) 合戦の問いに答える(b, true);
    stepBattle(b, 0.2);
    if (!決 && b.筋書き.南宮山 !== '未') {
      決 = { t: b.t, 状: b.筋書き.南宮山 };
      決時の動 = 押.map((c, k) => Math.hypot(c.x - 元[k].x, c.y - 元[k].y));
      break;
    }
  }
  確('南宮山の去就はいずれ決まる', !!決, 決 ? `${Math.round(決.t)}秒に「${決.状}」` : 'ついに決まらず');
  確('決まるまで押さえはその場を離れない', 決時の動 && 決時の動.every((d) => d < 120),
    決時の動 ? `いちばん動いた隊で ${Math.round(Math.max(...決時の動))}歩` : '');
  確('決まれば縛りが解ける', 押.every((c) => !c.縛り));
  確('解けたあとは下知できる', !指図の縛り(b, 押[0]));
  const 前 = 押.map((c) => ({ x: c.x, y: c.y }));
  for (let i = 0; i < 400 && b.phase === 'fight'; i++) {
    if (b.筋書き.問い) 合戦の問いに答える(b, true);
    stepBattle(b, 0.2);
  }
  const 後動 = 押.map((c, k) => Math.hypot(c.x - 前[k].x, c.y - 前[k].y));
  確('手が離れれば押さえは動き出す', 後動.some((d) => d > 300),
    `いちばん動いた隊で ${Math.round(Math.max(...後動))}歩`);
  合戦を畳む();
}

/* ------------------------------------------------ 六　小早川の分岐 */
console.log('\n── 六　小早川の去就');
賽(15);
{
  // 条件が揃わないとき ── 問鉄砲を受ければ東へ傾く
  const b = 合戦を仕立てる('sekigahara', '東').b;
  b.phase = 'fight'; b.委ねた = true;
  for (const c of b.corps) c.auto = true;
  for (let i = 0; i < 4000 && b.phase === 'fight' && b.筋書き.小早川 === '未'; i++) {
    if (b.筋書き.問い) 合戦の問いに答える(b, true);
    stepBattle(b, 0.2);
  }
  確('条件が揃わなければ小早川は東へ傾く', b.筋書き.小早川 === '東', `${b.筋書き.小早川}`);
  const 小 = b.corps.filter((c) => c.筋 && c.筋.属 === '小早川');
  確('小早川勢は旗色が決まると動き出せる', 小.every((c) => !c.日和見));
  確('小早川勢は遊ぶ側（東軍）に付く', 小.every((c) => c.side === 'P'));
  合戦を畳む();
}
賽(16);
{
  // 条件が揃うとき ── 西軍として山を下りる
  const b = 合戦を仕立てる('sekigahara', '西').b;
  b.phase = 'fight'; b.委ねた = true;
  for (const c of b.corps) c.auto = true;
  /* 遊ぶ側が上手く戦った体を作る：東軍の先手（黒田・福島）を崩し、
     大谷勢を松尾山の麓へ置く。これが小早川を西へ起たせる条件である。 */
  for (const c of b.corps) {
    if (!/黒田長政|福島正則/.test(c.name)) continue;
    c.routed = true; c.morale = 12;
    for (const q of c.squads) q.men *= 0.35;
  }
  let k = 0;
  for (const c of b.corps) {
    if (!/大谷|戸田|木下|平塚/.test(c.name)) continue;
    c.x = 1812 + (k++ % 2 ? 600 : -600); c.y = 4045 - 900; placeSquads(c, true);
  }
  for (let i = 0; i < 200 && b.筋書き.小早川 === '未'; i++) {
    if (b.筋書き.問い) 合戦の問いに答える(b, true);
    stepBattle(b, 0.2);
  }
  確('条件が揃えば小早川は西へ起つ', b.筋書き.小早川 === '西', `${b.筋書き.小早川}`);
  const 小 = b.corps.filter((c) => c.筋 && c.筋.属 === '小早川');
  確('西へ起った小早川勢は遊ぶ側（西軍）に付く', 小.every((c) => c.side === 'P'));
  合戦を畳む();
}

/* ------------------------------------------------ 七　決着 */
console.log('\n── 七　決着');
for (const [側, 種] of [['西', 21], ['東', 22], ['西', 23]]) {
  賽(種);
  const b = 合戦を仕立てる('sekigahara', 側).b;
  b.phase = 'fight'; b.委ねた = true;
  for (const c of b.corps) c.auto = true;
  let n = 0;
  while (b.phase === 'fight' && n < 30000) {
    if (b.筋書き.問い) 合戦の問いに答える(b, true);
    stepBattle(b, 0.2); n++;
  }
  確(`${側}軍で始めた戦が日暮れまでに決着する`, b.phase === 'over' && b.t <= b.dusk + 1,
    `${Math.round(b.t)}秒／日暮れ ${b.dusk}秒　結果=${b.result}　小早川=${b.筋書き.小早川}　南宮山=${b.筋書き.南宮山}`);
  合戦を畳む();
}

/* ------------------------------------------------ 八　途中の控え */
console.log('\n── 八　途中から続ける');
賽(31);
{
  const b = 合戦を仕立てる('sekigahara', '東').b;
  b.phase = 'fight'; b.委ねた = true;
  for (const c of b.corps) c.auto = true;
  for (let i = 0; i < 900; i++) { if (b.筋書き.問い) 合戦の問いに答える(b, true); stepBattle(b, 0.2); }
  const 文 = JSON.stringify(合戦を控える(b));
  const 戻 = 合戦を戻す(JSON.parse(文)).b;
  const 兵 = (x) => Math.round(x.corps.reduce((a, c) => a + corpsMen(c), 0));
  確('控えは小さく収まる', 文.length < 300 * 1024, `${(文.length / 1024).toFixed(0)}KB`);
  確('戻した盤の兵がほぼ揃う', Math.abs(兵(戻) - 兵(b)) < 兵(b) * 0.01,
    `元 ${兵(b).toLocaleString()} ／ 戻 ${兵(戻).toLocaleString()}`);
  確('刻と旗色が揃う', Math.round(戻.t) === Math.round(b.t)
    && 戻.筋書き.小早川 === b.筋書き.小早川 && 戻.筋書き.南宮山 === b.筋書き.南宮山);
  確('日和見と縛りの数が揃う',
    戻.corps.filter((c) => c.日和見).length === b.corps.filter((c) => c.日和見).length
    && 戻.corps.filter((c) => c.縛り).length === b.corps.filter((c) => c.縛り).length);
  for (let i = 0; i < 300 && 戻.phase === 'fight'; i++) stepBattle(戻, 0.2);
  確('戻した盤を続けて動かせる', 戻.t > b.t, `${Math.round(b.t)}秒 → ${Math.round(戻.t)}秒`);
  合戦を畳む();
}

/* ── 九　家康の本陣が崩れれば、そこで戦は決する（GDD 8.9）

   遊ぶ側の申し出：「西軍で全ての条件をクリアし、家康の本陣を敗走させたのに、
   兵数の減りで負けになった」。関ヶ原は西軍が総崩れになって終わった戦だが、
   本陣を破ったのならそこが勝ちである。 */
{
  console.log('\n── 九　家康の本陣が崩れれば決する');
  const r = 合戦を仕立てる('sekigahara', '西');
  const b = r.b;
  b.phase = 'fight'; b.委ねた = true;
  for (const c of b.corps) if (c.side === 'P') c.auto = true;
  const 本陣 = b.corps.find((c) => c.筋 && c.筋.家康);
  確('家康の本陣が盤にある', !!本陣, 本陣 ? `${本陣.name} ${Math.round(corpsMen(本陣))}人` : 'なし');
  for (let i = 0; i < 400 && b.phase === 'fight'; i++) stepBattle(b, 0.25);
  確('本陣が健在なら戦は続く', b.phase === 'fight');
  if (本陣) 本陣.routed = true;                       // 本陣が敗走した
  stepBattle(b, 0.25);
  確('本陣が退けば戦が決する', b.phase === 'over', b.phase);
  確('西軍（遊ぶ側）の勝ち', b.result === 'P', String(b.result));
  確('戦国記に本陣の崩れが残る',
    b.log.slice(-4).some((x) => /本陣が崩れ/.test(x.text)),
    (b.log.slice(-1)[0] || {}).text || '');
  合戦を畳む();
}

/* ── 十　兵の減り方に偏りがないか（同じ隊どうしなら損害も揃う） */
{
  console.log('\n── 十　損害の物差し');
  const r = 合戦を仕立てる('sekigahara', '西');
  const b = r.b;
  /* 実際の土地の盤では、いくつもの隊が一度に槍を合わせる。もとの 0.11 では早く決しすぎるので、資料の側で緩めてある */
  確('損の手加減は両軍に等しく掛かる', b.損の手加減 === 0.085, String(b.損の手加減));
  確('初めの兵から黄と不戦を除いてある',
    b.initial.P < b.corps.filter((c) => c.side === 'P').reduce((a, c) => a + corpsMen(c), 0),
    `初め ${b.initial.P} ／ 盤の西 ${Math.round(b.corps.filter((c) => c.side === 'P').reduce((a, c) => a + corpsMen(c), 0))}`);
  合戦を畳む();
}

console.log(`\n════ 合戦：咎 ${咎.length} 件`);
console.log(咎.length ? 'エラー: ' + 咎.join('、') : 'エラー: なし');
if (咎.length) process.exitCode = 1;
