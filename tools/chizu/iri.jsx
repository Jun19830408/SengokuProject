/* 地図の試作のページ（ゲームとは別のページ）。野戦・城攻め・海戦の盤を一つずつ開き、いまの地図と試作の地図を
   その場で切り替えて、手元の機器での速さを確かめる。ゲームの記録には触れない（置き場の鍵を分ける。tsukuru.cjs） */
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { css } from "../../src/ui/css.js";
import { BattleScreen } from "../../src/ui/BattleScreen.jsx";
import { SeaScreen, 海戦を仕立てる } from "../../src/ui/SeaScreen.jsx";
import { initState } from "../../src/core/state.js";
import { seaInterception } from "../../src/core/naval.js";
import { roadBetween } from "../../src/core/paths.js";
import { 天守を見る } from "../../src/data/tenshu.js";
import { FIELD, fieldScale, layoutField, setFieldKind, setFieldSeed, 橋を落とす } from "../../src/battle/field.js";
import { buildCastleMap, layoutCastleField, setBattleMap, 寄せ手の陣, 付城を据える } from "../../src/battle/castleMap.js";
import { 城方の隊を立てる } from "../../src/battle/defense.js";
import { makeCorps, placeSquads } from "../../src/battle/corps.js";
import { createBattle, 城攻めの日数 } from "../../src/battle/engine.js";
import { SEA } from "../../src/battle/sea.js";

/* ------------------------------------------------------------ 盤の仕込み */
const 将ら = (s, 家, n) => s.generals.filter((x) => x.faction === 家 && !x.captive).sort((a, z) => z.lead - a.lead).slice(0, n);
const 野戦を組む = () => {
  const s = initState("oda"); setBattleMap(null); setFieldSeed("m41", "k"); setFieldKind("街道"); 橋を落とす(); layoutField(11000, 10);
  const w = FIELD.w, h = FIELD.h, 列 = (側, 家, 兵, x, 向, 色) => 将ら(s, 家, 5).map((g, i) => { const c = makeCorps(側, { ...g, retinue: 0, rost: null }, 兵, 兵, 74, 78, w * x, h * (0.26 + 0.12 * i), 向, 色); placeSquads(c, true); return c; });
  const b = createBattle(列("P", "oda", 1000, 0.70, Math.PI, "#2F5D8C"), 列("E", "imagawa", 1200, 0.30, 0, "#B0483C"), "E"); b.mode = "field";
  return { b, mode: "field", armyId: "chizu-no", playerIsAtk: false, pName: "織田家", eName: "今川家", pColor: "#2F5D8C", eColor: "#B0483C", place: "街道の野" };
};
const 城攻めを組む = (城id = "kiyosu", 元 = "nagoya") => {
  const s = initState("oda"), castle = s.castles.find((c) => c.id === 城id);
  setFieldSeed(元, castle.id); { const r = roadBetween(元, castle.id); setFieldKind(r ? r[3] : "街道"); }
  const map = layoutCastleField(buildCastleMap(castle), { 広く: true, 城id: castle.id }); map.天守 = 天守を見る(s, castle); setBattleMap(map); 橋を落とす(); 付城を据える(map, 0);
  const 隊 = 将ら(s, "oda", 6), atk = 隊.map((g, i) => { const p = 寄せ手の陣(map, i, 隊.length), c = makeCorps("P", { ...g, retinue: 0, rost: null }, 1100, 1100, 74, 76, p.x, p.y, p.f, "#2F5D8C"); c.formation = "方陣"; placeSquads(c, true); return c; });
  const defGens = s.generals.filter((x) => x.at === castle.id && x.faction === castle.faction && !x.captive);
  const def = 城方の隊を立てる(s, castle, map, { defGens, 割り付け: null, side: "E", color: "#B0483C" });
  const b = createBattle(atk, def, "P"); b.mode = "castle"; b.map = map; b.sortie = false;
  b.日の長さ = Math.round(1080 * Math.max(1, Math.min(3.2, Math.pow((map.旧 ? map.旧.w : FIELD.w) / 1600, 0.62)))); b.dusk = b.日の長さ + Math.round((FIELD.h - map.cy) / (34 * fieldScale()) * 2.2); b.寄せの刻 = b.dusk - b.日の長さ; b.日数 = 城攻めの日数; b.日 = 1; b.日の始め = 0;
  return { b, mode: "castle", armyId: "chizu-shiro", castleId: castle.id, playerIsAtk: true, pName: "織田家", eName: s.factions[castle.faction].name, pColor: "#2F5D8C", eColor: "#B0483C", place: castle.name };
};
const 海戦を組む = () => {
  const s = initState("bessho"), 将 = 将ら(s, "bessho", 2);
  const army = { id: "a1", faction: "bessho", men: 3000, local: 3000, gens: 将.map((g) => g.id), path: ["miki", "sumoto"], target: "sumoto" }, inter = seaInterception(s, army, "海路");
  const 割 = (t, a, k, b) => ({ tekko: t, atake: a, seki: k, kobaya: b });      // どの船の種も並ぶように決めた割り
  return 海戦を仕立てる(s, army, { by: inter.by, mine: { ...inter.mine, 内訳: 割(1, 2, 7, 10), 艘: 20 }, foe: { ...inter.foe, 内訳: 割(0, 3, 8, 9), 艘: 20 } }, "三木〜洲本", "#2F5D8C", "#B0483C", "別所家", "三好家");
};
const 盤ら = {
  野戦: { 組む: 野戦を組む, 説: "川・森・山・沼・村のある街道の野。五隊どうし、一万一千人。" },
  城攻め: { 組む: 城攻めを組む, 説: "清洲城。水堀と三重の曲輪、門ごとの道と城下の家並み。" },
  海戦: { 組む: 海戦を組む, 説: "三木から洲本へ渡る海の上。両軍あわせて四十艘。" },
};

/* ------------------------------------------------------------ 描く装置と、コマの刻 */
const 装置 = (() => {
  try {
    const gl = document.createElement("canvas").getContext("webgl"); if (!gl) return { 名: "使えない", 使える: false };
    const x = gl.getExtension("WEBGL_debug_renderer_info"), 名 = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "不明");
    const 遅い = /swiftshader|llvmpipe|software|basic render/i.test(名); const e = gl.getExtension("WEBGL_lose_context"); if (e) e.loseContext();
    return { 名, 使える: true, 遅い };
  } catch (e) { return { 名: "使えない", 使える: false }; }
})();
const 印を立てる = (新) => { window.__試し地 = 新; window.__試し城 = 新; window.__試し海 = 新; };
const 待つ = (秒) => new Promise((r) => setTimeout(r, 秒 * 1000));
const コマ = () => new Promise((r) => requestAnimationFrame(r));
const 並べ直し = (a) => a.slice().sort((x, y) => x - y);
const 括る = (間ら) => { const s = 並べ直し(間ら), 平 = s.reduce((a, v) => a + v, 0) / Math.max(1, s.length); return { 枚: Math.round(1000 / Math.max(1, 平)), 遅い時: Math.round(s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] || 0) }; };

/* 眺めごとの写し。野戦と城攻めは盤の真ん中のあたり、海戦は船の並ぶあたりを、左右と上下へゆっくり動かす */
const 眺めら = (場, 初) => (場 === "海戦"
  ? [["全体", { x: SEA.w / 2, y: SEA.h / 2, s: 初.s }, 0.06], ["寄り", { x: SEA.w / 2, y: SEA.h * 0.8, s: 2.2 }, 0.16]]
  : [["全体", { x: 初.x, y: 初.y, s: 初.s * 1.25 }, 0.05], ["中ほど", { x: FIELD.w * 0.5, y: FIELD.h * 0.5, s: 0.9 }, 0.06], ["寄り", { x: FIELD.w * 0.5, y: FIELD.h * 0.5, s: 2.6 }, 0.03]]);
/* はじめて開くときに、いまの地図に加えて掛かる支度（地の絵を焼き、網を張る手間）。二度目からは控えが効いて短くなるので、
   作り手（battle/chi_ue.js・umi_ue.js）が控えた、はじめの一度の数を使う */
const 初の支度 = (場) => { const c = (場 === "海戦" ? window.__海の計 : window.__試し計) || {}; return ((c.支度 || 0) + (c.素の焼き || 0) + (c.網 || 0)) / 1000; };
async function 速さを測る(場, 進み) {
  const 写 = window.__写し && window.__写し.current; if (!写) return null;
  const 初 = { ...写 }, 広 = 場 === "海戦" ? SEA : FIELD, 果 = [];
  for (const 新 of [false, true]) {
    if (新 && !装置.使える) break;
    進み(`${新 ? "試作の地図" : "いまの地図"}の支度`); await 待つ(0.05); 印を立てる(新); await コマ(); await コマ(); await コマ(); const 支度 = 初の支度(場);
    for (const [名, 所, 振] of 眺めら(場, 初)) {
      進み(`${新 ? "試作の地図" : "いまの地図"}・${名}`);
      const 間ら = []; let 前 = 0; const 始 = performance.now();
      for (;;) { const t = await コマ(), u = (performance.now() - 始) / 1000; if (u > 3.6) break; 写.s = 所.s; 写.x = 所.x + Math.sin(u * 1.7) * 広.w * 振; 写.y = 所.y + Math.sin(u * 1.1) * 広.h * 振; if (前 && u > 0.6) 間ら.push(t - 前); 前 = t; }
      果.push({ 新, 名, ...括る(間ら), 支度 });
    }
  }
  Object.assign(写, 初); return 果;
}
const 果を文に = (場, 果) => {
  const z = (n) => String(n).padStart(2, "0"), d = new Date(), 並 = [...new Set(果.map((r) => r.名))], 字 = (r) => (r ? `1秒に${r.枚}枚（遅い時 ${r.遅い時}ミリ秒）` : "―");
  return [`地図の試作　速さの控え　${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}　${window.__BUILD__ || ""}`, `盤 ${場}　画面 ${window.innerWidth}×${window.innerHeight}（倍率 ${Math.round((window.devicePixelRatio || 1) * 100) / 100}）　描く装置 ${装置.名}`,
    ...並.map((名) => `${名}　いま ${字(果.find((r) => !r.新 && r.名 === 名))}　試作 ${字(果.find((r) => r.新 && r.名 === 名))}`), `試作の支度（初めて開くとき、いまの地図に加えて） ${(果.find((r) => r.新) || { 支度: 0 }).支度.toFixed(1)}秒`].join("\n");
};

/* ------------------------------------------------------------ 画面 */
function use横長() { const [横, set] = useState(window.innerWidth >= window.innerHeight * 1.05); useEffect(() => { const f = () => set(window.innerWidth >= window.innerHeight * 1.05); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []); return 横; }
function 盤の画面({ 場, 戻る }) {
  const [ctx] = useState(() => 盤ら[場].組む()), 横 = use横長(), 計 = useRef(null), 測中 = useRef(false), 任せ = useRef(true);
  const [新, set新] = useState(装置.使える && !装置.遅い), [進み, set進み] = useState(null), [果, set果] = useState(null), [断り, set断り] = useState(null), [写した, set写した] = useState(false);
  const 新の今 = useRef(新); 新の今.current = 新;
  if (!測中.current) 印を立てる(新);
  useEffect(() => () => 印を立てる(false), []);
  /* いまの速さを帯に出す。試作の地図が続けて重いときは、いまの地図へ戻す（一度だけ。選び直せば戻さない） */
  useEffect(() => {
    let 生 = true, 前 = 0, 溜 = [], 出し = 0, 遅 = 0; const 始 = performance.now();
    const 回 = (t) => { if (!生) return; requestAnimationFrame(回); if (前) 溜.push(t - 前); 前 = t; if (t - 出し < 500 || !溜.length) return; 出し = t; const r = 括る(溜); 溜 = []; if (計.current && !測中.current) 計.current.textContent = `1秒に${r.枚}枚`;
      if (測中.current || document.hidden || !新の今.current || !任せ.current || performance.now() - 始 < 9000) { 遅 = 0; return; }
      遅 = r.枚 < 18 ? 遅 + 1 : 0; if (遅 >= 8) { 任せ.current = false; set新(false); set断り("この機器では試作の地図が重いので、いまの地図に戻しました。"); } };
    requestAnimationFrame(回); return () => { 生 = false; };
  }, []);
  const 選ぶ = (v) => { 任せ.current = false; set断り(null); set新(v); };
  const 測る = async () => { if (測中.current) return; 測中.current = true; set果(null); set断り(null); const r = await 速さを測る(場, set進み); 測中.current = false; 印を立てる(新の今.current); set進み(null); set果(r); set写した(false); };
  const 写す = async () => { const 文 = 果を文に(場, 果); try { await navigator.clipboard.writeText(文); set写した(true); } catch (e) { const a = document.getElementById("chizu-bun"); if (a) { a.focus(); a.select(); } } };
  const 画 = 場 === "海戦" ? <SeaScreen ctx={ctx} land={横} onEnd={戻る} /> : <BattleScreen ctx={ctx} land={横} onEnd={戻る} />;
  return (
    <div className="chizu">
      <div className="obi">
        <button className="btn sm" onClick={戻る}>戻る</button>
        <span className="kiri">
          <button className={`btn sm${新 ? "" : " dark"}`} disabled={!!進み} onClick={() => 選ぶ(false)}>いまの地図</button>
          <button className={`btn sm${新 ? " dark" : ""}`} disabled={!!進み || !装置.使える} onClick={() => 選ぶ(true)}>試作の地図</button>
        </span>
        <button className="btn sm" disabled={!!進み} onClick={測る}>速さを測る</button>
        <span ref={計} className="kei" />
        {進み ? <span className="kei">測っています：{進み}</span> : 断り ? <span className="kei">{断り}</span> : null}
      </div>
      <div className="ban">{画}</div>
      {果 && 果.length ? <div className="ura" onClick={() => set果(null)}><div className="hyo" onClick={(e) => e.stopPropagation()}>
        <h2>{場}の速さ</h2>
        <table><thead><tr><th /><th>いまの地図</th><th>試作の地図</th></tr></thead><tbody>
          {[...new Set(果.map((r) => r.名))].map((名) => <tr key={名}><th>{名}</th>{[false, true].map((v) => { const r = 果.find((x) => x.新 === v && x.名 === 名); return <td key={String(v)}>{r ? <>1秒に{r.枚}枚<small>遅い時 {r.遅い時}ミリ秒</small></> : "―"}</td>; })}</tr>)}
        </tbody></table>
        <p>画面を動かしながら、三秒ずつ測った値です。{果.some((r) => r.新) ? `試作の地図は、初めて開くときの支度に、いまの地図に加えて ${(果.find((r) => r.新)).支度.toFixed(1)}秒かかりました。` : ""}</p>
        <textarea id="chizu-bun" readOnly rows={7} value={果を文に(場, 果)} />
        <div className="oshi"><button className="btn dark" onClick={写す}>{写した ? "写しました" : "結果を写し取る"}</button><button className="btn" onClick={() => set果(null)}>閉じる</button></div>
      </div></div> : null}
    </div>);
}
function 入口() {
  const [場, set場] = useState(null), [支度, set支度] = useState(null);
  const 開く = async (名) => { set支度(名); await 待つ(0.06); set場(名); set支度(null); };
  if (場) return <盤の画面 key={場} 場={場} 戻る={() => { 印を立てる(false); set場(null); }} />;
  return (
    <div className="chizu-iri">
      <h1>地図の試作</h1>
      <p>合戦の地図の新しい描き方を、いまの描き方と見比べるためのページです。ゲームとは別のページなので、記録には触れません。</p>
      {Object.entries(盤ら).map(([名, v]) => <button key={名} className="btn ban-e" disabled={!!支度} onClick={() => 開く(名)}><b>{名}</b><span>{支度 === 名 ? "支度をしています…" : v.説}</span></button>)}
      <p>盤を開いたら、上の帯の「いまの地図」「試作の地図」で切り替わります。「速さを測る」を押すと、画面が自動で動き、二十五秒ほどで両方の速さが表に出ます。</p>
      <p>地上に降りた眺め（兵の背中越し）は、今回の試作に入っていません。</p>
      <p className="ko">描く装置　{装置.名}{装置.使える ? (装置.遅い ? "（画像用の装置が働いていないので、試作の地図は重くなります）" : "") : "（試作の地図は出せません。いまの地図だけになります）"}<br />{window.__BUILD__ || ""}</p>
    </div>);
}
const 様式 = `
.chizu{display:flex;flex-direction:column;height:100dvh;background:#F4F1E8}
.chizu .obi{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px max(10px,env(safe-area-inset-right)) 6px max(10px,env(safe-area-inset-left));background:#EAE5D6;border-bottom:1px solid #CFC8B4;font-size:12.5px;color:#3A362C}
.chizu .kiri{display:inline-flex;gap:0}.chizu .kiri .btn:first-child{border-radius:5px 0 0 5px}.chizu .kiri .btn:last-child{border-radius:0 5px 5px 0;border-left:0}
.chizu .kei{font-variant-numeric:tabular-nums}
.chizu .ban{flex:1;min-height:0;position:relative}.chizu .ban>.sp{height:100% !important}
.chizu .ura{position:fixed;inset:0;background:rgba(30,26,18,.45);display:flex;align-items:center;justify-content:center;padding:14px;z-index:60}
.chizu .hyo{background:#FBF9F3;border-radius:8px;padding:16px 18px;max-width:560px;width:100%;max-height:92dvh;overflow:auto;color:#2A261E;font-size:14px;line-height:1.7}
.chizu .hyo h2{margin:0 0 8px;font-size:17px}.chizu .hyo table{border-collapse:collapse;width:100%}.chizu .hyo th,.chizu .hyo td{border-bottom:1px solid #DDD6C4;padding:6px 8px;text-align:left;font-variant-numeric:tabular-nums}
.chizu .hyo small{display:block;color:#6E6757;font-size:12px}.chizu .hyo textarea{width:100%;box-sizing:border-box;font-size:12px;line-height:1.6;border:1px solid #CFC8B4;border-radius:5px;padding:8px;background:#fff;color:#2A261E}
.chizu .oshi{display:flex;gap:8px;margin-top:8px}
.chizu-iri{max-width:560px;margin:0 auto;padding:28px 18px 40px;color:#2A261E;font-size:15px;line-height:1.8;height:100dvh;overflow:auto;box-sizing:border-box}
.chizu-iri h1{font-size:24px;margin:0 0 8px}.chizu-iri .ban-e{display:block;width:100%;text-align:left;margin:10px 0;padding:12px 14px}.chizu-iri .ban-e b{display:block;font-size:17px}.chizu-iri .ban-e span{font-size:13px;color:#5E584A}
.chizu-iri .ko{font-size:12px;color:#6E6757;word-break:break-all}`;
createRoot(document.getElementById("root")).render(<><style>{css}</style><style>{様式}</style><入口 /></>);
