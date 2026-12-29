/* 兵が、家と木の幹をよけて歩む（battle/jitsu/yokeru.js、battle/shinga.js 新絵状態を進める）。

   遊ぶ人の申し出は「今のところ、オブジェクトを通り抜けられるようになっていますね」「集落を抜けるとき、兵が家を突き抜けるのは変。せめて
   各家を避けるように進まないと」であった。土地の元を入れ替えたとき、家をよける部品が昔の集落の表だけを見ていたので、実際の土地の盤では
   働いていなかった。次を検める（どれも、いつもの眺めの絵の上の、兵一人ずつの立ち所）。

     一、集落を抜ける隊の兵は、家の壁の中に入らない。幹の上にもほとんど立たない
     二、森を抜ける隊の兵は、幹の上にほとんど立たない
     三、一コマで跳ばない。行きつ戻りつ（チラチラ）しない
     四、止まった隊の兵も、家の中に立たない
     五、よけるのは絵だけで、隊と組の運びは変わらない（同じ種なら、よける・よけないで、着く刻と所が同じ）

   値はすべて仮。木は、絵の支度（WebGL）が無いと生えないので、森の割から同じ間合いで植えた写しを使う */
const path = require('path'), fs = require('fs'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), entry = path.join(ROOT, 'build', 'yokeru-entry.js'), out = path.join(ROOT, 'build', 'yokeru.cjs');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(entry, 'export * from "../src/battle/jitsu/michiba.js";\nexport * from "../src/battle/field.js";\nexport * from "../src/battle/corps.js";\nexport { createBattle, stepBattle } from "../src/battle/engine.js";\nexport { setBattleMap } from "../src/battle/castleMap.js";\n'
  + 'export { 新絵状態を進める, 組の見た目 } from "../src/battle/shinga.js";\nexport { 木を升に分ける } from "../src/battle/jitsu/buhin.js";\n');
esbuild.buildSync({ entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', outfile: out, loader: { '.jsx': 'jsx', '.json': 'json' }, logLevel: 'error' });
globalThis.window = globalThis.window || {}; const A = require(out);

const 咎 = [], 確 = (名, 可, 添 = '') => { console.log(`  ${可 ? '○' : '★'} ${名}${添 ? '　' + 添 : ''}`); if (!可) 咎.push(名); };
let 種 = 11; const 賽 = () => { 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; Math.random = 賽;
const 将 = (i) => ({ id: `g${i}`, name: `将${i}`, lead: 60, valor: 60, wit: 55, gov: 55, retinue: 400, retTrain: 70, unity: 60 });
/* 盤を組み、森の割から木を植える（battle/jitsu/buhin.js の木の並べ方と同じ間合い） */
function 盤(名) {
  A.setBattleMap(null); A.筋書きを解く(); const 場 = A.街道の野を組む(JSON.parse(fs.readFileSync(path.join(__dirname, 'ba', 名 + '.json'), 'utf8')), 9000, 8), 実 = 場.実, 間 = 9.8, 木 = [];
  const 鳴 = (i, j, k) => { let h = Math.imul(i + 7919 * k, 2654435761) ^ Math.imul(j + 1, 40503 * 65537); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  for (let j = 0; j <= 実.FH / 間; j++) for (let i = 0; i <= 実.FW / 間; i++) { const X = (i + 鳴(i, j, 1)) * 間, Y = (j + 鳴(i, j, 2)) * 間; if (X < 1 || Y < 1 || X > 実.FW - 1 || Y > 実.FH - 1 || 鳴(i, j, 3) >= 場.引く(実.森, X, Y) / 255) continue; 木.push(X, 0, Y, 15 + 鳴(i, j, 5) * 13, 0, 0, 0, 鳴(i, j, 6)); }
  場.量った盤 = A.木を升に分ける(木, 実.FW, 実.FH); return 場;
}
/* 一隊を歩かせ、兵一人ずつの立ち所を見る。早さは「通常」の速さ（実の一秒に盤の〇.六秒）、四十コマ */
function 歩く(場, x0, y0, x1, y1, 居る = 0) {
  const 実 = 場.実, W = A.FIELD.w, H = A.FIELD.h, a = Math.atan2(y1 - y0, x1 - x0), P = A.makeCorps('P', 将(1), 400, 800, 70, 70, x0, y0, a, '#2F5D8C'), E = A.makeCorps('E', 将(2), 100, 200, 70, 70, x0 < W / 2 ? W - 60 : 60, y0 < H / 2 ? H - 60 : 60, 0, '#B0483C');
  A.placeSquads(P, true); E.auto = false; E.order = '守備'; E.tx = E.x; E.ty = E.y; const b = A.createBattle([P], [E], 'P'); b.mode = 'field'; b.phase = 'fight'; b.dusk = 1e9; b.weather = '晴'; b.face = 'E'; P.auto = false; P.order = '移動'; P.tx = x1; P.ty = y1;
  const 内か = (h, x, y) => { const dx = x - h.x, dy = y - h.y; if (dx > 14 || dx < -14 || dy > 14 || dy < -14) return false; const c = Math.cos(h.向 || 0), e = Math.sin(h.向 || 0); return Math.abs(dx * c + dy * e) < h.hw && Math.abs(-dx * e + dy * c) < h.hh; };
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, 広 = Math.hypot(x1 - x0, y1 - y0), 家 = 実.家.filter((h) => Math.hypot(h.x - mx, h.y - my) < 広), 幹 = new Map(), 木 = 場.量った盤.木v; for (let i = 0; i < 木.length; i += 8) { if (木[i + 4] % 8 === 6) continue; const X = 木[i], Y = 木[i + 2]; if (Math.hypot(X - mx, Y - my) > 広) continue; const k = Math.floor(X / 8) * 100003 + Math.floor(Y / 8); if (!幹.has(k)) 幹.set(k, []); 幹.get(k).push([X, Y]); }
  const dt = 0.6 / 40, 記 = { 数: 0, 壁: 0, 幹: 0, 跳: 0, 二返: 0, 着: null, 終: null }, 前 = new Map(); let 居 = 0;
  for (let t = 0; t < 40; ) {
    A.stepBattle(b, dt); b.aiClock = 1e9; t += dt; A.新絵状態を進める(b, t, null);
    for (const q of P.squads) { const s = A.組の見た目(q); if (!s) continue; let p = 前.get(q); const 初 = !p; if (初) 前.set(q, p = { x: s.sx.slice(), y: s.sy.slice(), vx: new Float32Array(60), vy: new Float32Array(60), 返: new Float32Array(60).fill(-99) });
      for (let n = 0; n < Math.min(50, Math.round(q.men)); n++) { if (!s.生[n]) continue; const x = s.sx[n], y = s.sy[n]; 記.数++; if (t > 0.3 && 家.some((h) => 内か(h, x, y))) 記.壁++; const L = 幹.get(Math.floor(x / 8) * 100003 + Math.floor(y / 8)); if (t > 0.3 && L && L.some(([X, Y]) => (X - x) ** 2 + (Y - y) ** 2 < 0.64)) 記.幹++;
        if (!初) { const ux = x - p.x[n], uy = y - p.y[n], l = Math.hypot(ux, uy), g = Math.hypot(p.vx[n], p.vy[n]); if (t > 0.3 && l > 記.跳) 記.跳 = l; if (l > 0.25 && g > 0.25 && ux * p.vx[n] + uy * p.vy[n] < -0.3 * l * g) { if (t - p.返[n] < dt * 2.5) 記.二返++; p.返[n] = t; } p.vx[n] = ux; p.vy[n] = uy; p.x[n] = x; p.y[n] = y; } } }
    if (記.着 == null && Math.hypot(P.x - x1, P.y - y1) < 14) { 記.着 = t; 記.終 = [P.x, P.y, ...P.squads.slice(0, 6).flatMap((q) => [q.x, q.y])]; if (!居る) break; } if (記.着 != null && (居 += dt) > 居る) break;
  }
  return 記;
}
/* 集落・森を抜ける筋を拾う */
function 筋を拾う(場, 類, 数) {
  const W = A.FIELD.w, H = A.FIELD.h, 出 = []; for (let k = 0; k < 60000 && 出.length < 数; k++) { const L = 340, x0 = 480 + 賽() * (W - 960), y0 = 480 + 賽() * (H - 960), a = 賽() * 6.283, c = Math.cos(a), s = Math.sin(a), x1 = x0 + c * L, y1 = y0 + s * L; if (x1 < 400 || y1 < 400 || x1 > W - 400 || y1 > H - 400) continue;
    let 合 = 0, 水 = false; for (let i = 0; i <= 20; i++) for (const o of [-40, 0, 40]) { const t = A.terrainAt(x0 + c * L * i / 20 - s * o, y0 + s * L * i / 20 + c * o); if (t === (類 === '集落' ? 'village' : 'forest')) 合++; if (t === 'deep' || t === 'fukami' || t === 'ford') 水 = true; } if (水 || 合 / 63 < (類 === '集落' ? 0.5 : 0.9)) continue;
    if (類 === '集落' && 場.実.家.filter((h) => { const u = (h.x - x0) * c + (h.y - y0) * s, n = Math.abs(-(h.x - x0) * s + (h.y - y0) * c); return u > 40 && u < L && n < 60; }).length < 6) continue; if (出.some((p) => Math.hypot(p[0] - x0, p[1] - y0) < 350)) continue; 出.push([x0, y0, x1, y1]); }
  return 出;
}
const 足す = (v) => v.reduce((a, r) => ({ 数: a.数 + r.数, 壁: a.壁 + r.壁, 幹: a.幹 + r.幹, 二返: a.二返 + r.二返, 跳: Math.max(a.跳, r.跳) }), { 数: 0, 壁: 0, 幹: 0, 二返: 0, 跳: 0 }), 千 = (a, b) => (a / Math.max(1, b) * 1000);

const 村記 = [], 森記 = [], 村無 = [], 森無 = []; let 同 = true, 比べ = 0;
for (const 名 of ['takebeyama--miyazu', 'kannonji--sakamoto']) {
  const 場 = 盤(名); for (const [類, 記, 無] of [['集落', 村記, 村無], ['森', 森記, 森無]]) for (const p of 筋を拾う(場, 類, 2)) {
    const 始 = 種; window.__家よけ無し = false; const r = 歩く(場, ...p, 類 === '集落' ? 1.2 : 0); 種 = 始; window.__家よけ無し = true; const o = 歩く(場, ...p, 類 === '集落' ? 1.2 : 0); window.__家よけ無し = false; 記.push(r); 無.push(o); 比べ++;
    if (r.着 == null || o.着 == null || Math.abs(r.着 - o.着) > 1e-6 || r.終.some((v, i) => Math.abs(v - o.終[i]) > 1e-6)) 同 = false; }
}
const 村 = 足す(村記), 森 = 足す(森記), 村o = 足す(村無), 森o = 足す(森無);
console.log(`  集落 ${村記.length}通り・森 ${森記.length}通り`);
確('集落を抜ける兵は、家の壁の中に入らない', 村記.length >= 3 && 千(村.壁, 村.数) < 0.3 && 千(村o.壁, 村o.数) > 10, `千人に ${千(村.壁, 村.数).toFixed(2)}（よけない組み方では ${千(村o.壁, 村o.数).toFixed(1)}）`);
確('森を抜ける兵は、幹の上にほとんど立たない', 森記.length >= 2 && 千(森.幹, 森.数) < 1 && 千(森o.幹, 森o.数) > 5, `千人に ${千(森.幹, 森.数).toFixed(2)}（よけない組み方では ${千(森o.幹, 森o.数).toFixed(1)}）`);
確('一コマで跳ばない（八歩より大きくは）', 村.跳 < 8 && 森.跳 < 8, `集落 ${村.跳.toFixed(1)}歩・森 ${森.跳.toFixed(1)}歩`);
確('行きつ戻りつしない（続けて二度返るのは千に一つより少ない）', 千(村.二返, 村.数) < 1 && 千(森.二返, 森.数) < 1, `集落 ${千(村.二返, 村.数).toFixed(2)}・森 ${千(森.二返, 森.数).toFixed(2)}`);
確('よけるのは絵だけで、隊と組の運びは変わらない', 比べ >= 6 && 同, `${比べ} 通り`);
A.筋書きを解く();
console.log(咎.length ? `\nエラー: ${咎.join(' / ')}` : '\nエラー: なし'); if (咎.length) process.exit(1);
