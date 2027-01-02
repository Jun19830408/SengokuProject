import React, { useState } from "react";
import { RANSOM_DIV, ransomRank } from "../core/capture.js";
import { heirCandidates, isGuardian, isNameless, needsGuardian } from "../core/house.js";
import { marchMonths, marchMonthsOf } from "../core/paths.js";
import { holdsProvince, kenchiCost, kenchiDone } from "../core/province.js";
import { 軍役の割増, 身分の境, 家の尺, 次の身分, castellanOf, 城を守る将, castleRankNeed, extraIncome, fiefBurden, fiefOf, fiefRoom, fiefWanted, foodDays, goryoOf, minGarrison, rankName, stipendOf, troopCap, 身分の位, 国の国主, 国主の枠, 国主たち, 寄騎たち, 寄騎に取れるか, 旗頭の枠, 旗頭たち, 旗頭の受け持ち, 旗頭の的にできる家, 旗頭の的家, 的家の限り, 旗の下の当主か, 城主か } from "../core/rank.js";
import { canSee, forecast, relOf, isVassal, 主を探す, 出征の元 } from "../core/state.js";
import { 城の姫, 使える姫, 婚姻の要る信用 } from "../core/hime.js";
import { 鉄甲船を造れるか } from "../core/naval.js";
import { 出城の手間, 出城の進み, 出城の普請高 } from "../core/demaru.js";
import { 橋の残り } from "../core/hashi.js";
import { 鉄甲 } from "../data/ships.js";
import { U, clamp, fmt, monthsBetween } from "../core/util.js";
import { TOWNS } from "../data/castles.js";
import { DIPLO, PLOTS, SPECIAL_OPTIONS } from "../data/diplo.js";
import { 移封できるか, 招ける者ら } from "../core/ihou.js";
import { px, py } from "../data/geo.js";
import { captiveRecruit } from "../core/capture.js";
import { houseAlive } from "../core/state.js";
import { 忠誠 } from "../core/rank.js";
import { canHoldCastle } from "../core/rank.js";
import { 基準値, 売値, 相場, 買値 } from "../data/market.js";
import { diploStat } from "../core/rank.js";
import { 主家 } from "../core/state.js";
import { 城の寄親, 守りの寄親, 守りを旗頭に任せるか } from "../core/inin.js";
import { 伏せた支度ら, 囲みの様子, 囲んでいる様子, 城に在る軍, 支度のさなかか, 蔵の限り } from "../core/kakomi.js";
import { 十日刻みか, 政務の日か } from "../core/toki.js";
import { 下知できる軍か } from "../govern/gunrei.js";
import { 風雲の城攻めか } from "../hitori/fuun.js";
import { is架空 } from "../core/house.js";
import { 特殊勢力の可否 } from "../core/town.js";
import { 家の水軍, 水軍衆の札, 衆の縁書き } from "./Suigun.jsx";
import { 城の姿 } from "./ShiroSugata.jsx";
import { 郡の石高ら, 城の郡ら, 郡の治め, 郡代の候補, 郡代の郡, 郡代の者, 郡代の割, 城の年貢の割 } from "../core/gun.js";

/* ------------------------------------------------------------ 城詳細シート */
/* 在陣の軍（GDD 6.4）。

   落とした城に留まっている軍と、援軍として来て城の下に陣を張った軍である。城の兵とは別のもので、
   この城を与えられたわけでもない。次の城へ攻め寄せるか、軍を解いて本領へ帰すかを、ここで決める。

   これが無かったころは、盤に「陣」の印が出るのに何もできず、軍が宙に浮いていた。 */
function 在陣の軍({ g, c, onMarchOn, onDisband, onJoinCastle }) {
  const 陣 = (g.armies || []).filter((a) => a.在陣 === c.id && a.faction === g.player);
  if (!陣.length) return null;
  const よその城 = c.faction !== g.player;
  const 家名 = (g.factions[c.faction] || {}).name || "";
  return 陣.map((a) => {
    const 将ら = (a.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter(Boolean);
    const 日 = Math.round((a.food / Math.max(1, a.men * 0.09)) * 30);
    return (
      <div key={a.id} style={{ border: `1px solid ${U.line2}`, borderLeft: "3px solid #8A6A34",
        padding: "8px 10px", marginBottom: 10, background: "rgba(200,164,74,.06)" }}>
        <div className="mn" style={{ fontSize: 15, marginBottom: 2 }}>この城に在陣する軍</div>
        {/* 落とした城に留まる軍と、援軍として来て城の下に陣を張った軍。
            どちらも「城に入った」わけではないので、断り書きを分ける。 */}
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
          {よその城
            ? `援軍として着き、城の下に陣を張っています。城は${家名}のものです。`
            : a.from === c.id || (g.castles.find((x) => x.id === a.from) || {}).faction !== c.faction
              ? "城を与えられたわけではありません。ここに留まっているだけです。"
              : "援軍として着き、城の下に陣を張っています。城には入っていません。"}
          次の城へ攻め寄せるか、{よその城 ? "兵を城に渡すか" : "兵を城に入れるか"}、軍を解いて元の城へ帰すかを決めてください。
        </div>
        <div className="row"><span>総勢</span>
          <span className="v">{fmt(a.men)} 人（地の兵 {fmt(a.local || 0)}）</span></div>
        <div className="row"><span>将</span>
          <span className="v">{将ら.map((x) => x.name).join("・") || "なし"}</span></div>
        <div className="row"><span>兵糧</span>
          <span className="v" style={{ color: 日 < 45 ? "#B0483C" : undefined }}>
            {fmt(Math.round(a.food))} 石（残り約{日}日分）</span></div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button className="btn dark" style={{ flex: 2 }}
            onClick={() => onMarchOn && onMarchOn(a.id)}>次の城へ攻め寄せる</button>
          <button className="btn" style={{ flex: 1 }}
            onClick={() => onDisband && onDisband(a.id)}>軍を解く</button>
        </div>
        {/* 守りを厚くしたいときは、そのまま城へ入れる。
            以前は味方の城に着けば必ずこうなっていた。選べる形にした。 */}
        <button className="btn" style={{ width: "100%", marginTop: 8 }}
          onClick={() => onJoinCastle && onJoinCastle(a.id)}>{よその城 ? "兵を城に渡す（軍を畳む）" : "兵を城に入れる（軍を畳む）"}</button>
        <div style={{ fontSize: 11, color: U.dim, marginTop: 6, lineHeight: 1.7 }}>
          軍を解けば、兵も将も出陣元（元の城）へ帰ります。当主だけは本拠へ入ります。
          {よその城
            ? `城に渡せば、兵と兵糧は${家名}の城のものになり、将だけが本国へ帰ります。`
            : "城に入れれば、兵も将もこの城のものになり、将の本領もこの城へ移ります。"}
        </div>
      </div>
    );
  });
}

export function CastleSheet({ g, castle: c, land, tab: 選んだ頁, setTab, 水軍の下知, onClose, onCommand, onTrade, onAppoint, onShirogae, onSortie, onMarchOn, onDisband, onJoinCastle, onHatagashira, onHatagashiraCorps, onHatagashiraRelease, onHatagashiraMato, onYoriki, onCallAid, onDiplo, onPlot, onSpecial, onReward, onCaptive, onFief, onRetire, onSettle, onKenchi, onHime, onIhou, onChokusan, onGundai, on軍の下知, 見るだけ }) {
  const f = g.factions[c.faction];
  /* 十日と二十日は、軍勢の下知だけを受ける（キャンペーン。core/toki.js）。命令の欄は軍事の頁だけを開く */
  const 政務の日 = 政務の日か(g), tab = 政務の日 ? 選んだ頁 : "軍事";
  /* よその城で出陣の支度をしている軍は、まだ城の内にいる。兵も将も、発つまでは城の数に入れて見せる（core/kakomi.js 伏せた支度ら）。
     支度のさなかかどうかは、下の「出陣の支度」の行に出す */
  const 伏せた支度 = 伏せた支度ら(g, c);
  const gens = [...g.generals.filter((x) => x.at === c.id && x.faction === c.faction && !x.captive),
    ...伏せた支度.flatMap((a) => a.gens || []).map((id) => g.generals.find((x) => x.id === id)).filter(Boolean)];
  /* この城から出征している者。城には立っていないが、この城の家臣である。
     人事に並べねば、出征のあいだ褒賞も知行も与えられない。 */
  const 出征中の者 = g.generals.filter((x) => x.faction === c.faction && x.at == null && !x.captive
    && (出征の元(g, x) || {}).城 === c);
  const ret = gens.reduce((a, x) => a + x.retinue, 0);
  const 地の兵 = c.local + 伏せた支度.reduce((t, a) => t + (a.local || 0), 0), total = 地の兵 + ret;
  const mine = c.faction === g.player;
  /* 臣従した家の城は、自家の城と同じように差配できる（GDD 12.2）。
     内政も軍事も調略もこちらの下知で動く。ただし所領は安堵されているので、
     その家の者を自家の城へ移すことはできない（出陣の行き先で縛ってある）。 */
  /* 見るだけ（風雲モードで、大名になる前の主人公が城を押したとき。ui/MapScreen.jsx）。城の様子（上の段）は、自家の城ならみな見せ、
     よその家の城ならキャンペーンと同じ決まりで内情を伏せる。下知の欄（命令）は出さない。主人公は城の主ではないので、差配はできない */
  const 差配 = !見るだけ && (mine || isVassal(g, g.player, c.faction));
  // その城の政務を預けている相手（寄親）。いれば大名は下知しない（GDD 6.4）
  const 預け先 = mine ? 城の寄親(g, c) : null;
  const lord = castellanOf(g, c);
  /* 城主が出陣していれば、城に残る者が城代として留守を預かる（GDD 6.4）。当主の城も同じで、
     城主は当主のまま変わらない（rank.js 当主の城の主）。
     身分は問わない。城主が帰れば、また城主が座を取る。 */
  const 留守 = mine && lord && lord.at !== c.id ? 城を守る将(g, c) : null;
  const [cmd, setCmd] = useState("開墾");
  const [genId, setGenId] = useState(null);
  const [plot, setPlot] = useState("偵察");
  const [使者, set使者] = useState(null);       // 外交の使者。親善の効き目はこの将の器量で決まる
  const [plotTarget, setPlotTarget] = useState(null);
  const [plotMato, setPlotMato] = useState(null);   // 調略を仕掛ける相手の武将
  const [離間先, set離間先] = useState(null);       // 離間で裂く相手の家
  /* 人事の小口（GDD 6.4）。

     大名の城の人事には、城主・知行・国主・旗頭・家督・捕虜の下知が一続きに
     並んでいた。本拠では画面が巻物のように伸び、目当ての下知に辿り着くまで
     延々と繰ることになる。遊ぶ側の申し出は「大名の城の人事コマンドがやたらと
     長くなるので、旗頭のことなのか、褒章関係なのかなど、トピックがわかり
     やすく工夫してほしい」であった。話の筋ごとに分ける。 */
  const [人事口, set人事口] = useState("城と知行");
  const [姿, set姿] = useState(false);              // 城の姿と城門の画面を開いているか
  const [替え者, set替え者] = useState(null);       // 城替えで動かす者
  const [城替え探, set城替え探] = useState("");     // 城替えの行き先さがし
  const 人事の小口 = (() => {
    const 当主 = g.generals.find((x) => x.faction === g.player && x.lord && !x.captive);
    const 継げる = !!当主 && 当主.at === c.id
      && heirCandidates(g, 当主).filter(({ gen }) => gen.age >= 12).length > 0;
    const 虜 = g.generals.some((x) => x.captive && x.captive.ruin
      && x.captive.by === g.player && x.at === c.id);
    return [["城と知行", true], ["郡代", mine && 城の郡ら(c.id).length > 0], ["国と方面", mine], ["家督", 継げる], ["捕虜", 虜]]
      .filter((x) => x[1]).map((x) => x[0]);
  })();
  const 口 = 人事の小口.includes(人事口) ? 人事口 : (人事の小口[0] || "城と知行");
  const [diploTarget, setDiploTarget] = useState(null);
  const cur = genId && gens.some((x) => x.id === genId) ? genId : (gens[0] && gens[0].id);
  // 月の働きは武将ごとに数える。手の空いている者がいれば、まだ命じられる。
  const busy = (id) => !!g.orders[id];
  const freeGens = gens.filter((x) => !busy(x.id) && !x.captive);
  const done = freeGens.length === 0;
  const garrison = minGarrison(c);
  const cap = troopCap(c, f.mobilization, g || s);
  const open = mine || canSee(g, c);
  const V = (v, unit) => (open ? `${fmt(v)}${unit || ""}` : "？");
  const N = (v) => (open ? Math.round(v) : "？");
  const stop = (e) => e.stopPropagation();

  // 交渉の相手は近い家から並べる。百を超える家を名の順に並べても選べない。
  const myCastles = g.castles.filter((x) => x.faction === g.player);
  const distTo = (fid) => {
    const cs = g.castles.filter((x) => x.faction === fid);
    if (!cs.length || !myCastles.length) return 1e9;
    let best = 1e9;
    for (const a of myCastles) for (const b of cs) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < best) best = d;
    }
    return best;
  };
  const foeFactions = Object.values(g.factions)
    .filter((x) => x.id !== g.player && g.castles.some((c2) => c2.faction === x.id))
    .map((x) => ({ ...x, dist: distTo(x.id) }))
    .sort((a, b) => a.dist - b.dist)
    .map((x) => ({ ...x, full: `${x.name}（${g.castles.filter((c2) => c2.faction === x.id).length}城・${relOf(g, g.player, x.id).state}）` }));
  const dt = (diploTarget && foeFactions.some((x) => x.id === diploTarget))
    ? diploTarget : (foeFactions[0] ? foeFactions[0].id : g.player);
  const rel = relOf(g, g.player, dt);
  const myKoku = g.castles.filter((x) => x.faction === g.player).reduce((a, x) => a + x.koku, 0);
  const youKoku = g.castles.filter((x) => x.faction === dt).reduce((a, x) => a + x.koku, 0);
  // 調略の相手も近い城から並べる
  const foeCastles = g.castles.filter((x) => x.faction !== g.player)
    .map((x) => ({ ...x, dist: myCastles.length ? Math.min(...myCastles.map((a) => Math.hypot(a.x - x.x, a.y - x.y))) : 0 }))
    .sort((a, b) => a.dist - b.dist);
  const pt = (plotTarget && foeCastles.some((x) => x.id === plotTarget))
    ? plotTarget : (foeCastles[0] && foeCastles[0].id);
  const running = g.plots.filter((x) => x.faction === g.player);
  /* 手の届く町だけを並べる。全国の町を距離で並べるだけでは、播磨に座ったまま
     淡路の水軍衆へ金を積める。手の届かぬ町は、なぜ届かぬかを添えて末に置く。 */
  const nearTowns = TOWNS.slice()
    .map((t) => ({ t, 可: 特殊勢力の可否(g, t, g.player),
      d: Math.hypot(px(t.lon) - c.x, py(t.lat) - c.y) }))
    .sort((a, z) => (a.可.ok === z.可.ok ? a.d - z.d : (a.可.ok ? -1 : 1)))
    .filter((x) => x.可.ok || x.d < 260);

  return (
    <>
    {/* 城の姿の画面は、帳（縦に繰る枠）の外に出す。繰る枠の中に置くと、携帯の Safari では枠の形に切り取られて、上の「戻る」が見えなくなるおそれがある */}
    {姿 && open && <城の姿 g={g} castle={c} land={land} onClose={() => set姿(false)} on地図へ={() => { set姿(false); onClose(); }} />}
    <div className="sheet" onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onTouchEnd={stop} onWheel={stop}
      style={land ? {
        left: "auto", right: 0, top: 0, bottom: 0, width: 390, maxHeight: "100%",
        borderRadius: 0, borderTop: "none", borderLeft: `1px solid ${U.line}`, boxShadow: "-6px 0 24px rgba(0,0,0,.10)",
      } : undefined}>
      <div className="sheet-h">
        <button className="btn sm" onClick={onClose}>← 戻る</button>
        <span className="mn" style={{ fontSize: 22 }}>{c.name}</span>
        {/* どの国の城かを、常に出す（GDD 13.1）。

            もとは自分の城の「竿を入れる」欄と「国主」欄でしか国が読めなかった。
            他家の城を開いても国が分からず、どこにも属していないように見える。
            国は一国平定・竿入れ・国主・陣触れの届きに関わるので、城の名の次に
            置くべき事柄である。 */}
        <span className="pill" style={{ background: "#6E6558" }}>{c.kuni}</span>
        <span className="pill" style={{ background: f.color }}>{f.name}</span>
        {!mine && (
          <span className="pill" style={{ background: open ? "#5C8C4A" : "#8A8478" }}>
            {open ? "偵察済み" : "内情不明"}
          </span>
        )}
        {!mine && relOf(g, g.player, c.faction).state !== "中立" && (
          <span className="pill" style={{ background: "#4A6E8A" }}>
            {relOf(g, g.player, c.faction).state}
            {relOf(g, g.player, c.faction).until
              ? `（残${monthsBetween(g.year, g.month, relOf(g, g.player, c.faction).until.y, relOf(g, g.player, c.faction).until.m)}か月）` : ""}
          </span>
        )}
        <span style={{ flex: 1 }} />
        {mine && !見るだけ && 政務の日 && <span style={{ fontSize: 11, color: U.dim }}>
          {done ? "本月の務めは済んだ" : `働ける者 ${freeGens.length}名`}
        </span>}
      </div>

      {/* 囲みの札（GDD 9.2）。

          城が囲まれている、あるいはこちらが囲んでいる――そのとき何が起きている
          のかは、これまで軍事の欄の末に一行あるきりであった。寄せ手が何人か、
          兵糧があと何月もつか、後詰が向かっているかは、どこにも出ない。
          遊ぶ側の申し出は「包囲している、されている軍の情報をわかりやすく城の
          アラート情報として記載する」であった。

          城の名のすぐ下に、どの欄を開いていても目に入るように置く。見通しは
          月送りと同じ式から起こす（core/kakomi.js）。 */}
      {(() => {
        const 味方か = (st, a, b) => a === b
          || ["同盟", "不可侵", "従属", "臣従"].includes(relOf(st, a, b).state);
        const 様 = 囲みの様子(g, c, { 守りの寄親, 守りを旗頭に任せるか, 月数: marchMonthsOf, 味方か, 盤で戦うか: 風雲の城攻めか });
        const 攻 = 囲んでいる様子(g, c, g.player, { 月数: marchMonthsOf, 見える: (st, x) => canSee(st, x), 盤で戦うか: 風雲の城攻めか });
        /* 城の下に立っている軍（GDD 6.4 / 9.2）。城の兵とは別のものである。 */
        const 在 = 城に在る軍(g, c, { 味方か });
        if ((!様 || !(c.faction === g.player || isVassal(g, g.player, c.faction))) && !攻 && !在.length) return null;
        /* 「囲まれている」札は、内を知る城にだけ出す。他家の城の兵糧や民心を
           偵察もせずに読めては、内情不明の札が意味を失う。 */
        const 我が城 = c.faction === g.player;
        const 内を知る = 我が城 || isVassal(g, g.player, c.faction);
        const 行 = { fontSize: 11.5, lineHeight: 1.75, color: U.dim };
        const 強 = { color: U.text, fontWeight: 600 };
        const 帯 = (色, 中) => (
          <div style={{ borderLeft: `3px solid ${色}`, background: "rgba(0,0,0,0.025)",
            padding: "7px 10px", margin: "0 0 8px" }}>{中}</div>
        );
        return (
          <>
            {様 && 内を知る && 様.囲まれている && 帯("#B0483C", (<>
              <div style={{ fontSize: 13, color: "#B0483C", fontWeight: 600, marginBottom: 2 }}>
                【囲まれている】{c.name}　囲み{様.長さ}
              </div>
              {様.寄せ手 && (
                <div style={行}>
                  寄せ手　<span style={強}>{様.寄せ手.家.name}</span>
                  {様.寄せ手.大将 ? `・${様.寄せ手.大将.name}` : ""}
                  {"　"}<span style={強}>{fmt(様.寄せ手.兵)}人</span>
                  <span style={{ marginLeft: 6 }}>（兵糧あと{様.寄せ手.保ちの間}。尽きれば囲みを解く）</span>
                  {様.寄せ手.加勢.length > 0 && <>{"　"}加勢　{様.寄せ手.加勢.map((x) => `${x.家.name} ${fmt(x.兵)}人`).join("・")}</>}
                </div>
              )}
              <div style={行}>
                城方　<span style={強}>{fmt(様.城方.兵)}人</span>（守るに要る{fmt(様.城方.要る)}人）
                {"　"}兵糧あと<span style={強}>{様.城方.間}</span>
                {"　"}民心 {様.城方.民}
              </div>
              <div style={{ ...行, color: 様.城方.月 <= 2 ? "#B0483C" : U.dim }}>
                このままなら<span style={{ ...強, color: 様.城方.月 <= 2 ? "#B0483C" : U.text }}>
                あと{様.城方.間}</span>で落ちる（{様.城方.訳}）
              </div>
              {様.寄せ手 && 様.寄せ手.強攻 && (
                <div style={{ ...行, color: "#B0483C" }}>
                  {様.寄せ手.盤で戦う ? `寄せ手は、将の器量も込めて城方の二倍を超える。${様.寄せ手.月の目 ? "月に四割五分の目で攻めかかってくる。" : ""}`
                    : g.風雲 ? `寄せ手は数で押せる（将の器量も込めて、城方の二.七倍を超える）。${様.寄せ手.月の目 ? "月に四割五分の目で攻めかかってくる。" : ""}`
                      : `寄せ手は数で押せる（将の器量も込めて、城方の${様.寄せ手.比.toFixed(1)}倍）。${様.寄せ手.月の目 ? `${様.寄せ手.攻める日}に攻めかかってくる。` : "着いた次の回から、三十日に一度攻めかかってくる。"}`}一度の力攻めで落ちる見込み{Math.round((様.寄せ手.強攻の見込み || 0) * 100)}％
                </div>
              )}
              {!g.風雲 && 様.寄せ手 && !様.寄せ手.強攻 && (
                <div style={行}>
                  寄せ手は城方の{様.寄せ手.比.toFixed(1)}倍（将の器量込み）。三.五倍に届くまでは攻めかからず、囲んで待つ。
                </div>
              )}
              {様.後詰ら.length > 0 ? (
                <div style={{ ...行, color: "#3E7A3A" }}>
                  後詰　{様.後詰ら.map((r) => `${fmt(r.兵)}人が${r.支度中 ? "支度中。" : ""}${r.着}`).join("／")}
                </div>
              ) : 我が城 ? (
                <div style={{ ...行, color: "#C89A3A" }}>後詰は向かっていない</div>
              ) : null}
              {様.守りの寄親 && (
                <div style={行}>
                  この城の守りは<span style={強}>{様.守りの寄親.name}</span>（旗頭）が執る
                </div>
              )}
            </>))}
            {様 && 内を知る && 様.迫る.length > 0 && 帯("#C89A3A", (<>
              <div style={{ fontSize: 13, color: "#C89A3A", fontWeight: 600, marginBottom: 2 }}>
                【敵が迫っている】{c.name}
              </div>
              {様.迫る.map((q, i) => (
                <div key={i} style={行}>
                  <span style={強}>{q.家.name}</span>
                  {q.兵は知れるか ? <>の<span style={強}>{fmt(q.兵)}人</span></> : <>の軍<span style={{ fontSize: 10.5 }}>（兵の数は分からない）</span></>}
                  {q.支度中 ? "　出陣の支度中。早ければ" : "　"}{q.着}
                </div>
              ))}
              {!様.囲まれている && (
                <div style={行}>
                  城方　<span style={強}>{fmt(様.城方.兵)}人</span>（守るに要る{fmt(様.城方.要る)}人）
                </div>
              )}
            </>))}
            {在.length > 0 && 帯("#6E6558", (<>
              <div style={{ fontSize: 13, color: U.text, fontWeight: 600, marginBottom: 2 }}>
                【この城に在る軍】{在.length}手
              </div>
              <div style={{ ...行, fontSize: 10.5, marginBottom: 2 }}>
                {在.every((q) => q.発つ) ? "この城で出陣の支度をしている軍です。兵も兵糧も、城とは別に数えています。"
                  : `城の下に立っている軍です。城の兵とは別のもので、城に入ったわけではありません。${在.some((q) => q.発つ) ? "支度中の軍は、この城で出陣の支度をしています。" : ""}`}
              </div>
              {在.map((q, i) => (
                <div key={i} style={行}>
                  <span style={{ ...強, color: q.味方 ? U.text : "#B0483C" }}>{q.家.name}</span>
                  <span style={{ marginLeft: 5, fontSize: 10.5,
                    padding: "0 5px", borderRadius: 3, background: "rgba(0,0,0,0.06)" }}>{q.用}</span>
                  {"　"}<span style={強}>{fmt(q.兵)}人</span>
                  <span style={{ fontSize: 10.5 }}>（地の兵{fmt(q.地)}）</span>
                  {q.将ら.length > 0 && <>{"　"}{q.将ら.map((x) => x.name).join("・")}</>}
                  {q.味方 && <>{"　"}兵糧{fmt(q.兵糧)}石<span style={{ fontSize: 10.5 }}>（{q.月}ヶ月分）</span></>}
                  {q.発つ && <>{"　"}<span style={{ fontSize: 10.5 }}>{q.行き先}へ{q.発つ}に発つ</span></>}
                  {!見るだけ && on軍の下知 && 下知できる軍か(g, q.軍) && (
                    <button className="btn sm" style={{ marginLeft: 8 }} onClick={() => on軍の下知(q.軍.id)}>下知</button>
                  )}
                  {q.旗頭 && <>{"　"}<span style={{ fontSize: 10.5 }}>{q.旗頭.name}の方面軍</span></>}
                </div>
              ))}
              {!見るだけ && 在.some((q) => q.味方 && q.軍.faction === g.player && !q.発つ) && (
                <div style={{ ...行, fontSize: 10.5 }}>
                  {差配 ? "進ませる・解く・城へ入れるは「軍事」の欄から。" : "進ませる・解く・兵を渡すは、下の「援軍」の欄から。"}
                </div>
              )}
            </>))}
            {攻 && 帯("#4A6E8A", (<>
              <div style={{ fontSize: 13, color: "#4A6E8A", fontWeight: 600, marginBottom: 2 }}>
                【{攻.囲んでいる ? "囲んでいる" : "城下に在る"}】{c.name}
                {攻.囲んでいる ? `　囲み${攻.長さ}` : ""}
              </div>
              <div style={行}>
                味方　<span style={強}>{fmt(攻.兵)}人</span>（{攻.我が軍.length}手）
                {"　"}兵糧あと<span style={強}>{攻.保ちの間}</span>
                <span style={{ marginLeft: 6, fontSize: 10.5 }}>（尽きれば囲みを解いて帰る）</span>
                {攻.加勢.length > 0 && <>{"　"}加勢　{攻.加勢.map((x) => `${x.家.name} ${fmt(x.兵)}人`).join("・")}</>}
              </div>
              {攻.見えている && 攻.城方 ? (
                <>
                  <div style={行}>
                    城方　<span style={強}>{fmt(攻.城方.兵)}人</span>
                    {"　"}兵糧あと<span style={強}>{攻.城方.間}</span>{"　"}民心 {攻.城方.民}
                  </div>
                  <div style={{ ...行, color: "#3E7A3A" }}>
                    このままなら<span style={{ ...強, color: "#3E7A3A" }}>あと{攻.城方.間}</span>
                    で開く（{攻.城方.訳}）
                  </div>
                </>
              ) : (
                <div style={行}>城の内はまだ知れない（偵察すれば兵糧と民心が読める）</div>
              )}
              {攻.強攻 && (
                <div style={{ ...行, color: "#3E7A3A" }}>
                  {攻.盤で戦う ? `将の器量も込めて、城方の二倍を超える。${攻.月の目 ? "月に四割五分の目で攻めかかる。" : ""}`
                    : g.風雲 ? `数で押せる（将の器量も込めて、城方の二.七倍を超える）。${攻.月の目 ? "月に四割五分の目で攻めかかる。" : ""}`
                      : `数で押せる（将の器量も込めて、城方の三.五倍以上）。${攻.月の目 ? `${攻.攻める日}に攻めかかる。` : ""}`}一度の力攻めで落とせる見込み{Math.round((攻.強攻の見込み || 0) * 100)}％
                </div>
              )}
              {!g.風雲 && 攻.囲んでいる && !攻.強攻 && 攻.見えている && (
                <div style={行}>
                  城方の{攻.比.toFixed(1)}倍（将の器量込み）。{攻.月の目 ? "三.五倍に届くまでは攻めかからず、囲んで待つ。" : "三.五倍に届けば、力攻めで落とせる見込みは九割ほどになる。"}
                </div>
              )}
              {攻.後詰ら.length > 0 && (
                <div style={{ ...行, color: "#B0483C" }}>
                  敵の後詰　{攻.後詰ら.map((r) => `${fmt(r.兵)}人が${r.着}`).join("／")}
                </div>
              )}
            </>))}
          </>
        );
      })()}

      <div className="split" style={land ? { flexDirection: "column", gap: 10 } : undefined}>
        <div>
          <div className="tbl">
            <span className="k">{c.城代 ? "城代" : "城主"}</span>
            <span className="v mn">
              {open ? (lord ? lord.name : "―") : "？"}
              {open && 留守 && (
                <span style={{ fontSize: 11, color: U.dim, marginLeft: 6 }}>
                  （出陣中。{留守.name}が城代として預かる）
                </span>
              )}
              {open && lord && (
                <span style={{ fontSize: 11, color: U.dim, marginLeft: 6 }}>
                  {lord.lord
                    ? (needsGuardian(lord) ? `（当主・${lord.age}歳）` : "（当主）")
                    : isGuardian(g, lord) ? "（後見）"
                    : `（${rankName(lord, g)}・禄高${fmt(stipendOf(g, lord))}石）`}
                </span>
              )}
            </span>
            {open && (() => {
              /* 城にある姫（GDD 6.8）。戦場には出ないが、守備隊の統率に映る。 */
              const 姫 = 城の姫(g, c.id).filter((h) => h.faction === c.faction);
              if (!姫.length) return null;
              return (
                <>
                  <span className="k">姫</span>
                  <span className="v mn">
                    {姫.map((h) => h.name).join("・")}
                    <span style={{ fontSize: 11, color: U.dim, marginLeft: 6 }}>
                      （統率{Math.max(...姫.map((h) => h.lead))}・門の守備隊に映る）
                    </span>
                  </span>
                </>
              );
            })()}
            <span className="k">城主の格</span>
            <span className="v">
              {open ? <>禄高 {fmt(castleRankNeed(c))}石 以上</> : "？"}
              {open && (
                <span style={{ fontSize: 11, color: U.dim, marginLeft: 6 }}>
                  （この城の身代に応じた格）
                </span>
              )}
            </span>
            <span className="k">石高</span><span className="v">{V(c.koku)} / {V(c.kokuMax)} 石</span>
            {(() => {
              /* 石高の内訳（郡の導入の段階一）。郡は城に従う。城のない郡〔城外〕も
                 この城の石高のうちに数える。郡の名は地図にも出ているので伏せず、
                 石高だけを内情として伏せる。蝦夷・琉球の城は郡を持たない。 */
              const 郡 = 郡の石高ら(c);
              if (!郡.length) return null;
              return (
                <>
                  <span className="k">郡</span>
                  <span className="v" style={{ fontSize: 12, lineHeight: 1.75 }}>
                    {郡.map(({ 郡: x, 石高 }) => (
                      <span key={x.id} style={{ whiteSpace: "nowrap", marginRight: 10, display: "inline-block" }}>
                        {x.名}
                        {!x.在城 && <span style={{ color: "#8A6A34", fontSize: 10.5 }}>〔城外〕</span>}
                        <span className="num" style={{ color: U.dim, marginLeft: 4 }}>
                          {open ? `約${fmt(石高)}石` : "？"}
                        </span>
                        {open && (() => {
                          // 郡代を置いた郡は、その名を添える（郡の導入の段階二）
                          const 代 = 郡代の者(g, x);
                          return 代 ? <span style={{ color: "#4A7E5A", marginLeft: 4 }}>郡代{代.name}</span> : null;
                        })()}
                      </span>
                    ))}
                  </span>
                </>
              );
            })()}
            <span className="k">人口</span><span className="v">{V(c.pop)}</span>
            <span className="k">兵数</span><span className="v">{V(total)}</span>
            {/* 偵察した城が、出陣の支度のさなかかどうか（遊ぶ人の申し出：「偵察完了しており、城の情報が見れる場合、軍の準備中かどうかも
                見れるようにしてください」）。どこへ向かうかは、狙われた家に急報が届くまで分からない */}
            {open && !mine && 十日刻みか(g) && (<>
              <span className="k">出陣の支度</span>
              <span className="v" style={支度のさなかか(g, c) ? { color: "#B0483C", fontWeight: 600 } : undefined}>
                {支度のさなかか(g, c) ? "支度中" : "なし"}</span>
            </>)}
            <span className="k">武将</span><span className="v">{open ? `${gens.length} 名` : "？"}</span>
            <span className="k">兵糧</span><span className="v">{open ? `${fmt(c.food)} 石（${foodDays(c.food, total)} 日分・蔵の限り ${fmt(蔵の限り(c))} 石）` : "？"}</span>
          </div>
          <div style={{ height: 10 }} />
          <div className="tbl">
            <span className="k">城防</span><span className="v">{N(c.def)} / 100</span>
            <span className="k">商業</span><span className="v">{N(c.comm)} / 100</span>
            <span className="k">民忠</span><span className="v">{N(c.min)} / 100</span>
            <span className="k">耐久</span><span className="v">{V(c.hp)}</span>
            {/* 出城（core/demaru.js）。見える城だけ。普請の途中なら進みを出す */}
            {(c.出城 || (open && c.出城普請 > 0)) && (<>
              <span className="k">出城</span>
              <span className="v">{c.出城 ? "大手の前に構える" : open ? `普請 ${Math.round(c.出城普請)}／${出城の普請高}` : "？"}</span>
            </>)}
            {/* 落ちたままの橋（core/hashi.js）。防備を上げ直せば架け直す。橋が落ちているのは外から見える */}
            {c.落橋 && (<>
              <span className="k">城の前の橋</span>
              <span className="v">落ちたまま（城防をあと{橋の残り(c)}上げれば架け直す）</span>
            </>)}
          </div>
          {/* 城攻めで使う城の姿と、城門ごとの数字（ui/ShiroSugata.jsx）。よその家の城は、内情が分かるあいだだけ開ける */}
          <button className="btn" disabled={!open} style={{ width: "100%", marginTop: 10, opacity: open ? 1 : 0.55 }} onClick={() => set姿(true)}>
            {open ? "城の姿と城門を見る" : "城の姿と城門（偵察すれば見られる）"}
          </button>
          {!open && (
            <div style={{ fontSize: 12, color: U.dim, marginTop: 10, lineHeight: 1.6 }}>
              {見るだけ ? "内情は掴めていない。家が偵察すれば、一年のあいだ分かる。" : "内情は掴めていない。調略の「偵察」を行うか、忍びの里を味方につければ分かる。"}
            </div>
          )}
          {open && (
            <>
              <div className="sec">兵力の内訳</div>
              <div className="row"><span>直属家臣団</span><span className="v">{fmt(ret)} 人</span></div>
              <div className="row"><span>地域家臣団（練度 {Math.round(c.localTrain)}）</span><span className="v">{fmt(地の兵)} 人</span></div>
              <div className="row"><span>地域家臣団の馴染</span><span className="v">{Math.round(c.najimi == null ? 70 : c.najimi)} / 100</span></div>
              {/* 軍役の器は地域家臣団だけを縛る。手勢は武将の禄が養う（GDD 6.4）。
                  「あと雇える兵」を出さねば、田を開いて器が広がったことが読めない。 */}
              <div className="row" style={{ color: f.color, fontWeight: 600 }}>
                <span>あと雇える兵</span><span className="v">{fmt(Math.max(0, cap - c.local))} 人</span>
              </div>
              <div className="meter"><i style={{ width: `${Math.min(100, (c.local / Math.max(1, cap)) * 100)}%`, background: f.color }} /></div>
              <div style={{ fontSize: 11, color: U.dim, marginTop: 4 }}>
                軍役上限 {fmt(cap)} 人 ＝ 一万石あたり {fmt(Math.round(cap / Math.max(1, c.koku / 10000)))} 人
                {軍役の割増(c.koku) > 1.01 && `（小身の割増 ×${軍役の割増(c.koku).toFixed(2)}）`}
                。馴染が低いと動員も落ちる
              </div>
              {/* 守備最低数は目安である。城を空にして野に出るのも一つの決断（GDD 9.2）。 */}
              <div className="row"><span>出せる兵</span><span className="v">{fmt(total)} 人</span></div>
              <div className="row"><span>守るに要る兵</span><span className="v">{fmt(garrison)} 人（目安）</span></div>
              {c.intrigue && <div style={{ fontSize: 12, color: "#8A6A34", marginTop: 6 }}>この城には内応の密約が仕込まれている。</div>}
            </>
          )}
        </div>

        <div>
          <div className="sec">所属武将</div>
          {!open && <div style={{ fontSize: 12, color: U.dim }}>不明。</div>}
          {open && gens.length === 0 && <div style={{ fontSize: 12, color: U.dim }}>在城の武将はいない。</div>}
          {open && gens.map((x) => (
            <div key={x.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: `1px solid ${U.line2}`, fontSize: 13, gap: 8 }}>
              <span className="mn" style={{ fontSize: 15 }}>
                {x.name}
                {x.lord ? (
                  <>
                    <span className="pill" style={{ background: f.color, marginLeft: 6 }}>当主</span>
                    {needsGuardian(x) && (
                      <span style={{ fontSize: 10.5, color: "#B0483C", marginLeft: 4 }}>
                        幼年（{x.age}歳）
                      </span>
                    )}
                  </>
                ) : isGuardian(g, x) ? (
                  <span className="pill" style={{ background: "#8A7A5A", marginLeft: 6 }}>後見</span>
                ) : (
                  <span style={{ fontSize: 10.5, color: U.dim, marginLeft: 6 }}>{rankName(x, g)}</span>
                )}
              </span>
              <span className="num" style={{ color: U.dim, fontSize: 11 }}>
                {x.age}歳 統{x.lead} 武{x.valor} 知{x.wit} 政{x.gov} 忠{忠誠(x)}／
                {x.lord ? `御料${fmt(goryoOf(g, x.faction).total)}石` : `禄高${fmt(stipendOf(g, x))}石`}
                ・直属{fmt(x.retinue)}
              </span>
            </div>
          ))}
          {/* 囚われの身にある者。使えぬが、この城に留め置かれている（GDD 12.3・12.4）*/}
          {open && (() => {
            const pris = g.generals.filter((x) => x.at === c.id && x.captive && x.captive.by === c.faction);
            if (!pris.length) return null;
            return (
              <>
                <div style={{ fontSize: 11.5, color: U.dim, margin: "10px 0 4px" }}>
                  この城に留め置かれている者（用いることはできません）
                </div>
                {pris.map((x) => (
                  <div key={x.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0",
                    borderBottom: `1px solid ${U.line2}`, fontSize: 13, gap: 8, opacity: 0.62 }}>
                    <span className="mn" style={{ fontSize: 15 }}>
                      <span className="pill" style={{ background: "#8A7A6A", marginRight: 6 }}>囚</span>
                      {x.name}
                      <span style={{ fontSize: 11, color: U.dim, marginLeft: 6 }}>
                        旧{(g.factions[x.captive.from] || {}).name}
                      </span>
                    </span>
                    <span className="num" style={{ color: U.dim, fontSize: 11 }}>
                      {x.age}歳 統{x.lead} 武{x.valor} 知{x.wit} 政{x.gov}
                      {x.captive.ruin ? `／心 ${x.warLoyal || 0}／50` : `／忠${忠誠(x)}`}
                    </span>
                  </div>
                ))}
              </>
            );
          })()}

          {/* 従属・同盟・不可侵の家の城に陣を張る、こちらの援軍。この家の城は差配できないので「命令」の欄は出ないが、
              こちらの軍の行き先は決められねばならない（援軍は軍のまま城の下に留まる。core/engun.js 他家の城に留まるか） */}
          {!差配 && !見るだけ && (g.armies || []).some((a) => a.在陣 === c.id && a.faction === g.player) && (
            <>
              <div className="sec">援軍</div>
              <在陣の軍 g={g} c={c} onMarchOn={onMarchOn} onDisband={onDisband} onJoinCastle={onJoinCastle} />
            </>
          )}
          {差配 && (
            <>
              <div className="sec">命令</div>
              {!mine && (
                <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 6 }}>
                  <b style={{ color: U.text }}>{f.name}</b>は旗の下にあります（臣従）。
                  内政も軍事も調略も、こちらの下知で動きます。ただし所領は安堵されており、
                  この家の者を自家の城へ移すことはできません。
                </div>
              )}
              <div className="g4" style={{ marginBottom: 10 }}>
                {(mine ? ["内政", "軍事", "人事", "外交", "調略", "特殊勢力"] : ["内政", "軍事", "調略"]).map((k) => (
                  <button key={k} className={`btn sm ${tab === k ? "on" : ""}`} disabled={!政務の日 && k !== "軍事"} onClick={() => setTab(k)}>{k}</button>
                ))}
              </div>
              {!政務の日 && (
                <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 8 }}>
                  十日と二十日は、軍勢の下知だけを出せます。{mine ? "内政・人事・外交・調略・特殊勢力" : "内政と調略"}の下知は、月の初めに出せます。
                </div>
              )}

              {/* 差配を預けた城（GDD 6.4）。政務は寄親が行うので、大名は下知しない。
                  任せたのだから細かくは見せず、誰に預けているかだけを示す。
                  成果と収支は月報に一行で出る。 */}
              {tab === "内政" && 預け先 && (
                <div style={{ border: `1px solid ${U.line2}`, borderLeft: "3px solid #4A6E8A",
                  padding: "8px 10px", marginBottom: 10, background: "rgba(74,110,138,.06)" }}>
                  <div className="mn" style={{ fontSize: 15, marginBottom: 2 }}>
                    {預け先.name}に差配を預けています
                  </div>
                  <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75 }}>
                    この城の政務は{預け先.name}（{預け先.役}）が行います。大名が下知する要はありません。<br />
                    使う金は預け高で縛られ、成果と収支は月の報せに出ます。
                    自ら見たいときは、城の「人事」から寄騎を解いてください。
                  </div>
                </div>
              )}
              {tab === "内政" && !預け先 && (done ? (
                <div style={{ fontSize: 12, color: U.dim }}>
                  この城の者はみな本月の務めを果たした。{十日刻みか(g) ? "月が替われば" : "次月へ進めば"}、また働ける。
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6 }}>
                    手の空いている者 {freeGens.length}名／在城 {gens.filter((x) => !x.captive).length}名。
                    一人が一つの務めにあたります。
                  </div>
                  <div className="g4" style={{ marginBottom: 8 }}>
                    {["開墾", "治水", "商業", "築城", "訓練", "徴募"].map((k) => (
                      <button key={k} className={`btn sm ${cmd === k ? "on" : ""}`} onClick={() => setCmd(k)}>{k}</button>
                    ))}
                    {/* 鉄甲船（GDD 10.5）。造れる城でだけ出す。 */}
                    {鉄甲船を造れるか(g, c).ok && (
                      <button className={`btn sm ${cmd === "造船" ? "on" : ""}`} onClick={() => setCmd("造船")}>造船</button>
                    )}
                    {/* 出城の普請（core/demaru.js）。まだ出城の無い城でだけ出す */}
                    {!c.出城 && (
                      <button className={`btn sm ${cmd === "出城" ? "on" : ""}`} onClick={() => setCmd("出城")}>出城</button>
                    )}
                  </div>
                  {cmd === "出城" && !c.出城 && (() => {
                    const 担 = freeGens.find((x) => x.id === cur) || freeGens[0] || null;
                    const 進 = 出城の進み(担);
                    const 今 = Math.round(c.出城普請 || 0);
                    return (
                      <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.85, marginBottom: 8 }}>
                        出城の普請 <b style={{ color: U.text }}>{今}</b>／{出城の普請高}
                        （一度の下知で{fmt(出城の手間(c))}貫。{担 ? `${担.name}なら一度に${進}進み、あと${Math.max(1, Math.ceil((出城の普請高 - 今) / 進))}度で成る` : ""}）<br />
                        大手の堀の外に、空堀と土塁と板塀で囲った小さな曲輪を築く。城攻めのとき、寄せ手は
                        出城の前を通らねば大手へ寄せられず、出城の守り手は塀の内から寄せ手の横腹を射る
                        （大坂冬の陣の真田丸）。落とされれば焼かれる。
                      </div>
                    );
                  })()}
                  {/* 打つ前に、月の懐がどう動くかを示す（GDD 6.2）。

                      田を開けば入りが増え、商いを興せばさらに増え、兵を雇えば扶持が増える。
                      打ってからでは遅い手もあるので、選んだ段で見通しを出す。 */}
                  {["開墾", "商業", "徴募"].includes(cmd) && (() => {
                    const 前 = Math.round(forecast(g, c.faction).netGold);
                    const 仮 = structuredClone(g);
                    const c2 = 仮.castles.find((x) => x.id === c.id);
                    let 添 = "";
                    if (cmd === "徴募") {
                      const cap = troopCap(c, g.factions[c.faction].mobilization, g);
                      const n = Math.max(0, Math.min(cap - c.local,
                        Math.floor((g.factions[c.faction].gold - 60) / 0.45), Math.floor(c.pop * 0.012)));
                      c2.local += n;
                      添 = `${fmt(n)}人を雇えば`;
                    } else if (cmd === "商業") {
                      c2.comm = Math.min(100, c2.comm + 3);
                      添 = "商いが三つ上がれば";
                    } else {
                      const room = c2.kokuMax - c2.koku;
                      c2.koku += Math.max(0, Math.round(room * 0.16 * 0.9));
                      添 = "田を開けば";
                    }
                    const 後 = Math.round(forecast(仮, c.faction).netGold);
                    if (前 === 後) return null;
                    return (
                      <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.85, marginBottom: 8 }}>
                        {添}、家の月の金銭は
                        <b className="num" style={{ color: U.text }}>　{前 >= 0 ? "＋" : "−"}{fmt(Math.abs(前))}</b>
                        <span> → </span>
                        <b className="num" style={{ color: 後 >= 0 ? "#3E7A3A" : "#B0483C" }}>{後 >= 0 ? "＋" : "−"}{fmt(Math.abs(後))}</b> 貫。
                        <span>（扶持は地の兵に掛かる。手勢は武将の知行が養う）</span>
                      </div>
                    );
                  })()}
                  {(cmd === "造船" || (g.factions[c.faction].鉄甲船 || 0) > 0
                    || (g.factions[c.faction].鉄甲普請 || 0) > 0) && 鉄甲船を造れるか(g, c).ok && (
                    <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.85, marginBottom: 8 }}>
                      鉄甲船 <b style={{ color: U.text }}>{g.factions[c.faction].鉄甲船 || 0}</b>／{鉄甲.限り}艘
                      　普請 {Math.round(g.factions[c.faction].鉄甲普請 || 0)}／{鉄甲.普請}
                      （一度の下知で{鉄甲.手間}貫）<br />
                      舷に鉄を張った大船。火矢も焙烙も通らず、大筒を遠くまで撃つ。
                      ただし極めて鈍く、風にも乗らない。海戦のときは必ず出る。
                    </div>
                  )}
                  {/* 離間は「どの家との誼を裂くか」を定めねば立たない（GDD 11.2）。
                      裂けるのは、その城の家が中立より篤く結んでいる相手だけである。 */}
                  {(() => {
                    const d4 = PLOTS.find((x) => x.key === plot);
                    if (!d4 || !d4.家を指す || !pt) return null;
                    const 城 = g.castles.find((x) => x.id === pt);
                    if (!城) return null;
                    const 列 = Object.keys(g.factions)
                      .filter((fid2) => fid2 !== 城.faction && g.castles.some((x) => x.faction === fid2))
                      .map((fid2) => ({ fid2, r: relOf(g, 城.faction, fid2) }))
                      .filter((x) => ["不可侵", "同盟", "従属", "臣従"].includes(x.r.state) || x.r.trust >= 40)
                      .sort((a, b) => b.r.trust - a.r.trust);
                    if (!列.length) return (
                      <div style={{ fontSize: 12, color: "#B0483C", marginBottom: 8, lineHeight: 1.7 }}>
                        {g.factions[城.faction].name}には裂くほどの誼がない。
                      </div>
                    );
                    const 今 = 列.some((x) => x.fid2 === 離間先) ? 離間先 : 列[0].fid2;
                    if (今 !== 離間先) setTimeout(() => set離間先(今), 0);
                    return (
                      <select className="sel" style={{ width: "100%", marginBottom: 8 }} value={今}
                        onChange={(e) => set離間先(e.target.value)}>
                        {列.map((x) => (
                          <option key={x.fid2} value={x.fid2}>
                            {`${g.factions[城.faction].name} と ${g.factions[x.fid2].name}（${x.r.state}・信用${Math.round(x.r.trust)}）を裂く`}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                  <select className="sel" style={{ width: "100%", marginBottom: 8 }}
                    value={freeGens.some((x) => x.id === cur) ? cur : (freeGens[0] || {}).id || ""}
                    onChange={(e) => setGenId(e.target.value)}>
                    {freeGens.map((x) => (
                      <option key={x.id} value={x.id}>{`担当：${x.name}（${x.age}歳 統${x.lead} 政${x.gov} 知${x.wit}）`}</option>
                    ))}
                  </select>
                  <button className="btn dark" style={{ width: "100%" }}
                    disabled={!freeGens.length}
                    onClick={() => onCommand(c.id, cmd, freeGens.some((x) => x.id === cur) ? cur : freeGens[0].id)}>
                    {cmd}を実行
                  </button>

                  {/* --------------------------------------- 商人（GDD 5.x）

                      城下の市で、兵糧・馬・鉄砲を金で売り買いする。
                      槍と弓は村々の百姓が自前で携えて出るので、ここでは商わない。
                      値は月で動く。取り入れのあとの兵糧は安く、端境には高い。 */}
                  {mine && (
                    <>
                      <div className="sec">商人</div>
                      <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
                        市が立っています。<b style={{ color: U.text }}>{g.year}年{g.month}月</b>の相場です。
                        売るときは商人の口銭を引かれます（買ってすぐ売れば損をします）。
                        槍と弓は百姓が自前で携えるので、商いません。
                      </div>
                      {["food", "horse", "gun"].map((k) => {
                        const b2 = 基準値[k];
                        const r = 相場(g, c, k);
                        const 持 = k === "food" ? c.food : k === "horse" ? (c.horse || 0) : (c.gun || 0);
                        return (
                          <div key={k} style={{ borderBottom: `1px solid ${U.line2}`, padding: "5px 0" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                              <span><b>{b2.名}</b>　<span className="num" style={{ color: U.dim }}>
                                手持ち {fmt(持)}{b2.単位}</span></span>
                              <span className="num" style={{ color: U.dim, fontSize: 11 }}>
                                買 {r.buy < 1 ? `${fmt(Math.ceil(r.buy * 1000))}貫/千${b2.単位}` : `${r.buy.toFixed(1)}貫/${b2.単位}`}
                                ／売 {r.sell < 1 ? `${fmt(Math.floor(r.sell * 1000))}貫/千${b2.単位}` : `${r.sell.toFixed(1)}貫/${b2.単位}`}
                              </span>
                            </div>
                            <div className="g4" style={{ marginTop: 3 }}>
                              {b2.刻み.map((n) => (
                                <button key={`b${n}`} className="btn sm"
                                  disabled={g.factions[g.player].gold < 買値(g, c, k, n)}
                                  title={`${fmt(買値(g, c, k, n))}貫`}
                                  onClick={() => onTrade(c.id, k, n)}>買{fmt(n)}</button>
                              ))}
                              <button className="btn sm" disabled={持 <= 0}
                                title={`${fmt(売値(g, c, k, Math.min(持, b2.刻み[1])))}貫`}
                                onClick={() => onTrade(c.id, k, -Math.min(持, b2.刻み[1]))}>
                                売{fmt(Math.min(持, b2.刻み[1]))}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                  {/* 検地。一国を丸ごと押さえてはじめて行える（GDD 4.6） */}
                  {(() => {
                    if (!mine) return null;
                    const kuni = c.kuni;
                    if (!kuni) return null;
                    const holds = holdsProvince(g, g.player, kuni);
                    const done = kenchiDone(g, kuni);
                    const cs = g.castles.filter((x) => x.kuni === kuni);
                    const mineN = cs.filter((x) => x.faction === g.player).length;
                    const cost = kenchiCost(g, kuni);
                    const who = freeGens.length
                      ? [...freeGens].sort((a, b) => b.gov - a.gov)[0] : null;
                    return (
                      <>
                        <div className="sec">検地</div>
                        {done ? (
                          <div style={{ fontSize: 12, color: U.dim, lineHeight: 1.7 }}>
                            {kuni}にはすでに竿が入っている。
                          </div>
                        ) : !holds ? (
                          <div style={{ fontSize: 12, color: U.dim, lineHeight: 1.7 }}>
                            {kuni}の{cs.length}城のうち、当家のものは{mineN}城。<br />
                            <b style={{ color: "#B0483C" }}>一国を丸ごと押さえねば、竿は入れられない。</b><br />
                            <span style={{ fontSize: 11 }}>
                              国境をまたいで検地はできず、他家の城が一つでも残れば帳簿は改まりません。
                            </span>
                          </div>
                        ) : (
                          <>
                            <div style={{ fontSize: 12, color: U.dim, marginBottom: 8, lineHeight: 1.8 }}>
                              <b style={{ color: "#3E7A3A" }}>{kuni}一国を押さえた。竿を入れられる。</b><br />
                              国中{cs.length}城の実りが改まり、<b style={{ color: U.text }}>石高の限りも伸びます</b>。<br />
                              費用 金{fmt(cost.gold)}貫／民忠は九つ下がります。
                              {who && `　奉行：${who.name}（政務${who.gov}）`}
                            </div>
                            <button className="btn dark" style={{ width: "100%" }}
                              disabled={!who || g.factions[g.player].gold < cost.gold}
                              onClick={() => onKenchi(kuni, who.id)}>
                              {kuni}に竿を入れる
                            </button>
                          </>
                        )}
                      </>
                    );
                  })()}
                  {gens.filter((x) => busy(x.id)).length > 0 && (
                    <div style={{ fontSize: 11, color: U.dim, marginTop: 8, lineHeight: 1.6 }}>
                      本月すでに務めた者：{gens.filter((x) => busy(x.id)).map((x) => `${x.name}（${g.orders[x.id].cmd}）`).join("、")}
                    </div>
                  )}
                </>
              ))}

              {tab === "軍事" && (
                <>
                  <在陣の軍 g={g} c={c} onMarchOn={onMarchOn} onDisband={onDisband} onJoinCastle={onJoinCastle} />
                  <div style={{ fontSize: 12, color: U.dim, marginBottom: 8 }}>
                    出せる兵 {fmt(total)} 人（守るに要る兵 {fmt(garrison)} 人は目安。
                    城を空にして出ることもできるが、攻められれば落ちる）
                  </div>
                  <button className="btn dark" style={{ width: "100%" }} disabled={total < 200 || !gens.length} onClick={onSortie}>出陣</button>
                  {/* 攻められているときは、他の城から援軍を呼べる（GDD 7.3） */}
                  {(() => {
                    if (c.faction !== g.player) return null;
                    const 囲まれ = g.sieges.some((sg) => sg.castleId === c.id);
                    const 迫る = g.armies.filter((a) => a.target === c.id && a.faction !== c.faction
                      && !g.relations[[a.faction, c.faction].sort().join("|")]?.state?.match(/同盟|不可侵|従属|臣従/));
                    if (!囲まれ && !迫る.length) return null;
                    return (
                      <>
                        <div style={{ fontSize: 12.5, color: "#B0483C", marginTop: 12, lineHeight: 1.8,
                          borderLeft: "3px solid #B0483C", paddingLeft: 10 }}>
                          <b>{c.name}は危うい。</b><br />
                          <span style={{ color: U.dim, fontSize: 11.5 }}>
                            {囲まれ ? "囲まれています。" : ""}
                            {迫る.length ? `${迫る.map((a) => g.factions[a.faction].name).join("・")}の軍が向かっています。` : ""}
                          </span>
                        </div>
                        <button className="btn" style={{ width: "100%", marginTop: 8 }} onClick={() => onCallAid(c.id)}>
                          援軍を呼ぶ
                        </button>
                      </>
                    );
                  })()}
                </>
              )}

              {tab === "人事" && (
                <>
                  {人事の小口.length > 1 && (
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 10,
                      borderBottom: `1px solid ${U.line2}`, paddingBottom: 8 }}>
                      {人事の小口.map((k) => (
                        <button key={k} className={`btn sm ${口 === k ? "on" : ""}`}
                          onClick={() => set人事口(k)}>{k}</button>
                      ))}
                    </div>
                  )}
                  {口 === "城と知行" && (
                    <>
                  <div style={{ fontSize: 12, color: U.dim, marginBottom: 8 }}>
                    城主を定めます。城主が代わると地域家臣団の馴染は下がり、月ごとに戻ります。
                  </div>
                  <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 8, lineHeight: 1.7 }}>
                    城主になれるのは<b style={{ color: U.text }}>侍大将以上</b>で、禄高
                    <b style={{ color: U.text }}>{fmt(castleRankNeed(c))}石</b>以上の者です
                    （一門は身分を問いません）。届かぬ者は<b style={{ color: U.text }}>城代</b>として
                    留守を預かります。城主はその城を本領としますが、城代は預かるだけです。<br />
                    この城の石高 <b style={{ color: U.text }}>{fmt(c.koku)}石</b>（配れる知行の限り）／
                    家臣に配った知行 {fmt(fiefBurden(g, c.id))}石<br />
                    この城の余禄 <b style={{ color: U.text }}>{fmt(extraIncome(c))}石</b>
                    （湊の運上・市の役銭・山の産）<br />
                    <span style={{ fontSize: 11 }}>
                      知行に余禄の分け前を加えたものが<b>禄高</b>で、身分はこれで定まります。
                      石高が増えれば、配れる知行も増えます。
                    </span>
                  </div>
                  {(() => { const rm = fiefRoom(g, g.player); return (
                    <div className="row" style={{ borderBottom: `1px solid ${U.line2}`, paddingBottom: 4 }}>
                      <span>配れる知行</span>
                      <span className="v num" style={{ color: rm.left <= 0 ? "#B0483C" : U.text }}>
                        {rm.left > 0 ? `${fmt(rm.left)}石` : "なし"} <span style={{ color: U.dim, fontSize: 11 }}>
                        （石高 {fmt(rm.cap)}石のうち {fmt(rm.used)}石を配分済
                        {rm.left < 0 ? `／${fmt(-rm.left)}石の配りすぎ` : ""}）</span></span>
                    </div>
                  ); })()}
                  {(() => {
                    /* この家の身分の境（core/rank.js 家の尺）。家の大きさで動く。
                       すでに就いた身分は、就いたときの境で据え置かれる。 */
                    const 境 = 身分の境(g, { faction: g.player });
                    return (
                      <div style={{ fontSize: 11, color: U.dim, padding: "4px 0", borderBottom: `1px solid ${U.line2}`, lineHeight: 1.7 }}>
                        この家の身分の境（禄高）　侍大将 {fmt(境.侍大将)}石・家老 {fmt(境.家老)}石・宿老 {fmt(境.宿老)}石
                        <span style={{ marginLeft: 6 }}>（家の尺 {家の尺(g, g.player).toFixed(2)}）</span><br />
                        家が大きくなれば境も上がり、望む知行も増えます。すでに就いた身分は、就いたときの境を禄高が割らぬかぎり保たれます。
                      </div>
                    );
                  })()}
                  {[...gens, ...出征中の者].filter((x) => !x.captive).map((x) => {
                    const want = fiefWanted(x, g), have = fiefOf(x);
                    const 出征 = x.at == null ? 出征の元(g, x) : null;
                    const r = have / Math.max(1, want);
                    const mood = r >= 1.0 ? "満ちている" : r >= 0.75 ? "不足はない" : r >= 0.5 ? "不満がある" : "強い不満";
                    const col = r >= 0.75 ? U.dim : r >= 0.5 ? "#C89A3A" : "#B0483C";
                    return (
                      <div key={x.id} style={{ borderBottom: `1px solid ${U.line2}`, padding: "6px 0" }}>
                        <div style={{ display: "flex", gap: 6 }}>
                          {(() => {
                            /* 城主か、城代か（GDD 6.4）。

                               城主になれるのは侍大将以上で、かつその城の身代に見合う
                               禄高を持つ者である。届かぬ者は城代として預かる。
                               門番と足軽を束ねて留守を守るのが役目であって、その城を
                               知行として与えられたわけではない（本領は移らない）。

                               もとは届かぬ者の釦を押せなくしていた。城主になれぬ者にも
                               留守を預ける道はあるのだから、押せぬようにする筋はない。 */
                            const 城主か = canHoldCastle(x, g, c);
                            const 要る = castleRankNeed(c), いま = stipendOf(g, x);
                            const 身分足らず = 身分の位(x, g) < 2 && !x.lord;
                            // 出征中の者は城に居ないので、城を預けるのは帰陣してから
                            if (出征) return (
                              <span style={{ flex: 1, fontSize: 13, padding: "3px 0" }}>
                                {x.name}
                                <span style={{ fontSize: 10.5, color: "#4A6E8A", marginLeft: 6 }}>
                                  出征中{出征.様 ? `（${出征.様}）` : ""}・城を預けるのは帰陣の後
                                </span>
                              </span>
                            );
                            return (
                              <button className={`btn sm ${lord && lord.id === x.id ? "on" : ""}`}
                                style={{ flex: 1, textAlign: "left" }}
                                title={城主か ? "" : `城主には侍大将以上の身分と禄高${fmt(要る)}石が要る（いま${rankName(x, g)}・${fmt(いま)}石）。城代としてなら預けられる`}
                                onClick={() => onAppoint(c.id, x.id)}>
                                {x.name} を{城主か ? "城主" : "城代"}に
                                {!城主か && <span style={{ fontSize: 10.5, color: "#8A6A34", marginLeft: 6 }}>
                                  {身分足らず ? `${rankName(x, g)}ゆえ城主にはなれぬ`
                                    : `城主には禄高あと${fmt(Math.max(0, 要る - いま))}石`}
                                </span>}
                              </button>
                            );
                          })()}
                          <button className="btn sm" onClick={() => onReward(x.id)}>褒賞300貫</button>
                        </div>
                        <div style={{ fontSize: 11, marginTop: 2 }}>
                          <span style={{ color: "#8A7A5A" }}>{rankName(x, g)}</span>
                          {!x.lord && (() => {
                            if (x.lord) return <span style={{ color: U.dim, marginLeft: 6 }}>　御料{fmt(goryoOf(g, x.faction).total)}石</span>;
                            /* 次の身分までの禄高。境は家の大きさで動き、古参は就いたときの
                               境で据え置かれる（core/rank.js 身分の境・次の身分）。
                               若年で齢に止められているときは、就ける齢を出す。 */
                            const st = stipendOf(g, x);
                            const nx = 次の身分(g, x);
                            return nx ? <span style={{ color: U.dim, marginLeft: 6 }}>
                              　禄高{fmt(st)}石{nx.齢 ? `（${nx.齢}歳になれば${nx.key}）` : `（あと${fmt(nx.足りぬ)}石で${nx.key}）`}
                            </span> : <span style={{ color: U.dim, marginLeft: 6 }}>　禄高{fmt(st)}石</span>;
                          })()}
                        </div>
                        <div className="num" style={{ fontSize: 11.5, color: col, marginTop: 3 }}>
                          {isNameless(x) ? <span style={{ color: "#9B9384" }} title="名の伝わらぬ在地の長。実在の人名ではありません">〔伝〕</span> : null}
                          {is架空(x) ? <span style={{ color: "#9B9384" }} title="遊びの中で生まれた者。史実の人物ではありません">〔架空〕</span> : null}
                          {x.retired ? <span style={{ color: "#8A7A5A" }}>【隠居】</span> : null}
                          {x.lord ? <span style={{ color: "#C8A44A" }}>【当主】</span> : null}
                          忠誠{忠誠(x)}／知行 {fmt(have)}石
                          （望むところ {fmt(want)}石・{mood}）
                        </div>
                        <div className="g4" style={{ marginTop: 3 }}>
                          {[500, 1500, 4000].map((n) => (
                            <button key={n} className="btn sm" onClick={() => onFief(x.id, n)}>＋{fmt(n)}石</button>
                          ))}
                          <button className="btn sm" onClick={() => onFief(x.id, -1500)}>−1,500石</button>
                        </div>
                      </div>
                    );
                  })}
                  {g.generals.filter((x) => x.captive && x.captive.at === c.id && x.captive.by === c.faction).length > 0 && (
                    <>
                      <div className="sec">この城に留め置く捕虜</div>
                      {g.generals.filter((x) => x.captive && x.captive.at === c.id && x.captive.by === c.faction).map((x) => (
                        <div key={x.id} style={{ display: "flex", justifyContent: "space-between",
                          color: "#A9A499", fontSize: 12.5, padding: "4px 0" }}>
                          <span>【捕虜】{x.name}</span>
                          <span className="num">
                            {x.age}歳／統{x.lead}／武{x.valor}／知{x.wit}／政{x.gov}　
                            旧主への忠誠 {忠誠(x)}
                          </span>
                        </div>
                      ))}
                      <div style={{ fontSize: 11, color: U.dim, marginTop: 4 }}>
                        捕虜は城主にも褒賞にも与れない。処遇は外交の「捕虜」で決める。
                      </div>
                    </>
                  )}
                  {/* 城替え（GDD 6.4）。自家の城のあいだで人を入れ替える。 */}
                  {mine && (() => {
                    const 動かせる = gens.filter((x) => !x.lord && !x.captive);
                    const 者 = 替え者 && 動かせる.find((x) => x.id === 替え者) ? 替え者 : null;
                    const g1 = 者 && 動かせる.find((x) => x.id === 者);
                    const 役持ち = (x) => x && (x.役 === "国主" || x.役 === "旗頭");
                    const 先ら = g.castles.filter((x) => x.faction === g.player && x.id !== c.id)
                      .filter((x) => !g1 || !役持ち(g1) || x.kuni === c.kuni)
                      .filter((x) => !城替え探 || x.name.includes(城替え探) || (x.kuni || "").includes(城替え探));
                    return (
                      <>
                        <div className="sec">城替え</div>
                        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
                          自家の城のあいだで人を入れ替えます。
                          <b style={{ color: U.text }}>行き先に人がいれば交換</b>（互いの城へ根を移します）、
                          <b style={{ color: U.text }}>行き先が空なら移って城主</b>となり、元の城は残る者が継ぐか空きます。<br />
                          当主は動かせません（当主の居る城が本拠となるからです）。
                          国主と旗頭は、役の根が国に結びついているので<b style={{ color: U.text }}>同じ国のうち</b>でだけ移せます。
                        </div>
                        {!動かせる.length ? (
                          <div style={{ fontSize: 12, color: U.dim }}>この城に動かせる者がいません。</div>
                        ) : (
                          <>
                            <div style={{ fontSize: 12, marginBottom: 4 }}>一、動かす者</div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
                              {動かせる.map((x) => (
                                <button key={x.id} className={`btn sm ${者 === x.id ? "on" : ""}`}
                                  onClick={() => set替え者(者 === x.id ? null : x.id)}>
                                  {x.name}
                                  <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>
                                    {lord && lord.id === x.id ? (c.城代 ? "城代" : "城主") : rankName(x, g)}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                        {g1 && (
                          <>
                            <div style={{ fontSize: 12, marginBottom: 4 }}>
                              二、{g1.name}を移す先
                              {役持ち(g1) && <span style={{ color: U.dim }}>（{g1.役}につき{c.kuni}のうちだけ）</span>}
                            </div>
                            <input value={城替え探} onChange={(e) => set城替え探(e.target.value)}
                              placeholder="城か国の名でしぼる"
                              style={{ width: "100%", boxSizing: "border-box", marginBottom: 6, padding: "4px 6px",
                                background: "transparent", color: U.text, border: `1px solid ${U.line2}`, fontSize: 12 }} />
                            <div style={{ maxHeight: 240, overflowY: "auto" }}>
                              {先ら.length === 0 && (
                                <div style={{ fontSize: 12, color: U.dim }}>移せる城がありません。</div>
                              )}
                              {先ら.map((x) => {
                                /* 入れ替わる相手は、下知と同じ見方で選ぶ（当主は動かない）。
                                   画面に城主の名を出して、下知が別の者を動かすのでは話が合わない。 */
                                const 居 = g.generals.filter((q) => q.at === x.id && q.faction === g.player
                                  && !q.captive && !q.lord);
                                const 札2 = x.lordId && 居.find((q) => q.id === x.lordId);
                                const 相手 = 札2 || [...居].sort((a, b) => stipendOf(g, b) - stipendOf(g, a))[0] || null;
                                const 障り = 相手 && 役持ち(相手) && x.kuni !== c.kuni
                                  ? `${相手.name}は${相手.役}（国を出られません）` : null;
                                return (
                                  <div key={x.id} style={{ display: "flex", justifyContent: "space-between",
                                    alignItems: "center", borderBottom: `1px solid ${U.line2}`, padding: "4px 0" }}>
                                    <span style={{ fontSize: 12.5 }}>
                                      {x.name}<span style={{ color: U.dim, fontSize: 11 }}>（{x.kuni}）</span>
                                      <span style={{ color: U.dim, fontSize: 11, marginLeft: 6 }}>
                                        {障り || (相手 ? `${相手.name}と入れ替え` : "将がいない（移って城主に）")}
                                      </span>
                                    </span>
                                    <button className="btn sm" disabled={!!障り}
                                      onClick={() => { onShirogae && onShirogae(g1.id, x.id); set替え者(null); }}>
                                      {相手 ? "入れ替える" : "移す"}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </>
                    );
                  })()}
                    </>
                  )}
                  {/* 郡代（郡の導入の段階二）。

                      遊ぶ側の申し出は「郡代の任命ができないので、…通常の政務フェーズに
                      おいて人事で任命できるようにしてください」「郡代を任命したほうが
                      収入が上がり、郡代の能力が良ければさらに収入が上がる仕組みを」で
                      あった。郡ごとに、いま誰が治め、年貢が幾らの割かを示し、この城に
                      属する者から任じる。候補の多い城でも崩れぬよう、選ぶのは引き出しにする。 */}
                  {口 === "郡代" && (() => {
                    const 郡 = 郡の石高ら(c);
                    const 候補 = 郡代の候補(g, c);
                    const 寄親 = 城の寄親(g, c);
                    const 割の色 = (割) => (割 >= 1.0 ? "#4A7E5A" : 割 < 0.9 ? "#B0483C" : U.text);
                    return (
                      <>
                        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 8, lineHeight: 1.75 }}>
                          郡代は<b style={{ color: U.text }}>この城に属する者</b>から、一郡に一人を任じます
                          （ほかの城の者は「城替え」で移してから。城主・当主・国主・旗頭はなれません）。<br />
                          郡代の治める郡は、年貢（金と兵糧）が<b style={{ color: U.text }}>1.00〜1.10倍</b>になります（郡代の政治が高いほど多い）。
                          郡代を置かない郡は城主が兼ねて<b style={{ color: U.text }}>0.90〜1.00倍</b>（城主の政治による）、
                          城代しかいなければさらに一割減ります。郡代が出陣しているあいだは城主が兼ねます。
                        </div>
                        {寄親 && (
                          <div style={{ fontSize: 11.5, color: "#4A6E8A", marginBottom: 8, lineHeight: 1.7 }}>
                            この城の差配は{寄親.name}（{寄親.役}）に預けています。空いた郡には、月が改まると
                            {寄親.name}が郡代を任じます。ここから任じ直すこともできます。
                          </div>
                        )}
                        <div className="row" style={{ borderBottom: `1px solid ${U.line2}`, paddingBottom: 4 }}>
                          <span>この城の年貢の割（郡をならして）</span>
                          <span className="v num" style={{ color: 割の色(城の年貢の割(g, c)) }}>×{城の年貢の割(g, c).toFixed(3)}</span>
                        </div>
                        {郡.map(({ 郡: x, 石高 }) => {
                          const 治 = 郡の治め(g, c, x);
                          const 代 = 治.役 === "郡代" ? 治.者 : 治.出陣中の郡代;
                          const 選べる = 候補.filter((y) => !代 || y.id !== 代.id);
                          return (
                            <div key={x.id} style={{ borderBottom: `1px solid ${U.line2}`, padding: "7px 0" }}>
                              <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                                <span className="mn" style={{ fontSize: 14 }}>{x.名}</span>
                                {!x.在城 && <span style={{ color: "#8A6A34", fontSize: 10.5 }}>〔城外〕</span>}
                                <span className="num" style={{ color: U.dim, fontSize: 12 }}>約{fmt(石高)}石</span>
                                <span style={{ flex: 1 }} />
                                <span className="num" style={{ fontSize: 12.5, color: 割の色(治.割) }}>年貢×{治.割.toFixed(2)}</span>
                              </div>
                              <div style={{ fontSize: 12, color: U.dim, marginTop: 2 }}>
                                {治.役 === "郡代"
                                  ? <>郡代 <b style={{ color: U.text }}>{治.者.name}</b>（政治{治.者.gov}）</>
                                  : 治.者
                                    ? <>{治.役} {治.者.name}が兼ねる（政治{治.者.gov}）{代 ? `　郡代の${代.name}は出陣中` : ""}</>
                                    : "治める者がいない（城に将がいない）"}
                              </div>
                              <div style={{ display: "flex", gap: 6, marginTop: 5, alignItems: "center" }}>
                                {選べる.length > 0 ? (
                                  <select className="sel" style={{ flex: 1 }} value=""
                                    onChange={(e) => e.target.value && onGundai && onGundai(x.id, e.target.value)}>
                                    <option value="">{代 ? "郡代を替える…" : "郡代を任じる…"}</option>
                                    {選べる.map((y) => {
                                      const 務め = 郡代の郡(g, y.id);
                                      return (
                                        <option key={y.id} value={y.id}>
                                          {`${y.name}（政治${y.gov}・年貢×${郡代の割(y.gov).toFixed(2)}${務め ? `・いま${務め.名}の郡代` : ""}）`}
                                        </option>
                                      );
                                    })}
                                  </select>
                                ) : !代 && (
                                  <span style={{ fontSize: 11.5, color: U.dim, flex: 1 }}>
                                    郡代になれる者がこの城にいません（城替えで将を移せば任じられます）。
                                  </span>
                                )}
                                {代 && <button className="btn sm" onClick={() => onGundai && onGundai(x.id, null)}>郡代を解く</button>}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    );
                  })()}
                  {口 === "国と方面" && (
                    <>
                  {/* 国主。家が城を持つ国につき一人（GDD 6.4）。
                      新しい国へ進出すれば、そこにもう一人任じられる。 */}
                  {mine && (() => {
                    const 主 = 国の国主(g, g.player, c.kuni);
                    const 枠 = 国主の枠(g, g.player);
                    const いま = 国主たち(g, g.player).length;
  // その国に根を持つ家老以上（国主に就くには家老の身分が要る）
                    const 候 = g.generals.filter((x) => x.faction === g.player && !x.captive && !x.lord
                      && 身分の位(x, g) >= 3
                      && (g.castles.find((y) => y.id === (x.本領 || x.at)) || {}).kuni === c.kuni);
                    return (
                      <div style={{ border: `1px solid ${U.line2}`, borderLeft: "3px solid #4A6E8A",
                        padding: "8px 10px", marginBottom: 10 }}>
                        <div className="mn" style={{ fontSize: 15, marginBottom: 2 }}>
                          {c.kuni}の国主　
                          <span style={{ fontSize: 13 }}>{主 ? 主.name : "（空いている）"}</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
                          国主は<b style={{ color: U.text }}>家老</b>以上が就く役です。その下に寄騎が付きます。
                          家が城を持つ国につき一人まで置けます。
                          新しい国へ進出すれば、そこにもう一人任じられます。
                          <br />選べるのは<b style={{ color: U.text }}>{c.kuni}に本領を持つ家老以上</b>。
                          国を預かるのですから、その国に根を持たぬ者では務まりません。
                          <br />いま {いま}名／枠 {枠}名（持つ国の数）
                        </div>
                        {候.length === 0 && (
                          <div style={{ fontSize: 12, color: U.dim }}>
                            {c.kuni}に本領を持つ家老以上がいません。加増して身代を上げれば、候補になります。
                          </div>
                        )}
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                          {候.map((x) => (
                            <button key={x.id} className={`btn sm ${主 && 主.id === x.id ? "on" : ""}`}
                              onClick={() => onHatagashira && onHatagashira(c.kuni, x.id)}>
                              {x.name}
                              <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>
                                {rankName(x, g)}・{fmt(stipendOf(g, x))}石
                              </span>
                            </button>
                          ))}
                        </div>

                        {/* 寄騎（GDD 6.4）。国主・旗頭の下に付けられる者たちである。
                            寄騎は大名の直臣であって寄親の家臣ではない。いつでも解ける。 */}
                        {主 && (() => {
                          const 従 = 寄騎たち(g, 主.id);
                          const 取れる = g.generals.filter((x) => x.faction === g.player && !x.captive
                            && x.id !== 主.id && !x.寄親
                            && 寄騎に取れるか(g, 主, x).ok);
                          return (
                            <div style={{ marginTop: 10, borderTop: `1px solid ${U.line2}`, paddingTop: 8 }}>
                              <div style={{ fontSize: 12.5, marginBottom: 4 }}>
                                <b>{主.name}の寄騎</b>
                                <span style={{ color: U.dim, marginLeft: 6 }}>{従.length}名</span>
                              </div>
                              <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
                                寄騎に取れるのは<b style={{ color: U.text }}>{c.kuni}の城主</b>だけです。
                                城を預かる者を差配下に置くのが寄騎であって、城を持たぬ者では預けるものがありません
                                （城にいるだけの者は、その城主の手の者と見なします）。<br />
                                寄騎は<b style={{ color: U.text }}>大名の直臣</b>であって、寄親の家臣ではありません。
                                いつでも解けます。寄親を出陣させれば、寄騎も従って一手の軍となります。
                                <br />そして<b style={{ color: U.text }}>寄騎の城は、その月の政務を寄親が差配します</b>。
                                大名が下知せずとも、開墾・治水・徴募・訓練が進みます。
                                使う金は「預け高」で縛られます（委ねた城の実入りに、地図の「預け」の目盛りを掛けたもの）。
                              </div>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                                {従.map((x) => (
                                  <button key={x.id} className="btn sm on"
                                    title="押せば寄騎を解く"
                                    onClick={() => onYoriki && onYoriki(x.id, false)}>
                                    {x.name}
                                    <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>解く</span>
                                  </button>
                                ))}
                                {取れる.map((x) => (
                                  <button key={x.id} className="btn sm"
                                    onClick={() => onYoriki && onYoriki(x.id, true, 主.id)}>
                                    {x.name}
                                    <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>
                                      {rankName(x, g)}を寄騎に
                                    </span>
                                  </button>
                                ))}
                              </div>
                              {/* 取れぬ城には、その理由を添える（GDD 6.4）。

                                  もとは取れる者だけを並べていた。城が一覧に出て
                                  こなくても、遊ぶ側にはなぜか分からない――将を置いて
                                  いないのか、城主が出陣中なのか、既に他の寄親に
                                  付いているのか。黙って落とすのが一番いけない。 */}
                              {(() => {
                                const 国の城 = g.castles.filter((x) => x.kuni === c.kuni && x.faction === g.player);
                                const 訳 = [];
                                for (const x of 国の城) {
                                  const 主2 = castellanOf(g, x);
                                  if (主2 && 主2.id === 主.id) continue;                    // 国主その人の城
                                  if (主2 && 従.some((q) => q.id === 主2.id)) continue;      // すでに寄騎
                                  if (主2 && 取れる.some((q) => q.id === 主2.id)) continue;  // 取れる
                                  if (!主2) { 訳.push(`${x.name}　将がいない（城主を置けば取れる）`); continue; }
                                  if (主2.寄親) {
                                    const 先 = g.generals.find((q) => q.id === 主2.寄親);
                                    訳.push(`${x.name}　${主2.name}はすでに${先 ? 先.name : "他の者"}の寄騎`);
                                    continue;
                                  }
                                  const 可 = 寄騎に取れるか(g, 主, 主2);
                                  if (!可.ok) 訳.push(`${x.name}　${可.why}`);
                                }
                                if (!訳.length) return null;
                                return (
                                  <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.8, marginTop: 6,
                                    borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
                                    <b>寄騎に取れぬ城</b><br />
                                    {訳.map((t, i) => <span key={i}>・{t}<br /></span>)}
                                  </div>
                                );
                              })()}
                              {!従.length && !取れる.length && (
                                <div style={{ fontSize: 12, color: U.dim }}>
                                  寄騎に取れる者がいません（{c.kuni}の城主が要ります）。
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}

                  {/* 旗頭を選ぶ（GDD 6.4）。方面を預ける役である。

                      置けるのは本拠だけとする。方面軍を立てるのは家の根本の差配で
                      あって、支城で決めることではない。柴田を北国へ、明智を丹波へ
                      ――信長がそれを決めたのは安土である。

                      寄騎に取れるのは、受け持ちとそれに隣り合う国の城主・
                      国主である。国主を取れば、その国主の下にある城主たちも
                      旗頭の下に連なる（下に木の形で並べる）。 */}
                  {mine && c.id === (g.factions[g.player] || {}).本拠 && (() => {
                    const 枠 = 旗頭の枠(g, g.player);
                    const 旗ら = 旗頭たち(g, g.player);
                    const 国主ら = 国主たち(g, g.player).filter((x) => x.役国);
                    return (
                      <div style={{ border: `1px solid ${U.line2}`, borderLeft: "3px solid #8A6A34",
                        padding: "8px 10px", marginBottom: 10, background: "rgba(200,164,74,.05)" }}>
                        <div className="mn" style={{ fontSize: 15, marginBottom: 2 }}>旗頭を選ぶ</div>
                        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
                          旗頭は<b style={{ color: U.text }}>方面軍</b>を率いる役です。宿老（いまの境は禄高{fmt(身分の境(g, { faction: g.player }).宿老)}石）以上で、
                          かつ国主を務める者から選びます。受け持ちは任じるときに決めるのではなく、
                          <b style={{ color: U.text }}>国主を寄騎に取るたびに一国ずつ広がります</b>。
                          置けるのは四国につき一人。<b style={{ color: U.text }}>本拠でのみ</b>定められます。
                          <br />いま {旗ら.length}名／枠 {枠}名（{Math.floor(枠 * 4)}国以上で {枠}名）
                        </div>
                        {枠 === 0 && (
                          <div style={{ fontSize: 12, color: U.dim }}>
                            まだ旗頭は置けません（四国を領してはじめて一人）。
                          </div>
                        )}
                        {枠 > 0 && !旗ら.length && !国主ら.length && (
                          <div style={{ fontSize: 12, color: U.dim }}>
                            国主がいません。まず各国の城で国主を任じてください。
                          </div>
                        )}
                        {枠 > 0 && 旗ら.length < 枠 && 国主ら.length >= 1 && (
                          <div style={{ marginBottom: 8 }}>
                            <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 4 }}>
                              旗頭に任じる（宿老の身代が要ります）
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                              {国主ら.filter((x) => 身分の位(x, g) >= 4).map((x) => (
                                <button key={x.id} className="btn sm"
                                  onClick={() => onHatagashiraCorps && onHatagashiraCorps(x.id)}>
                                  {x.name}
                                  <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>
                                    {x.役国}の国主・{fmt(stipendOf(g, x))}石
                                  </span>
                                </button>
                              ))}
                            </div>
                            {!国主ら.some((x) => 身分の位(x, g) >= 4) && (
                              <div style={{ fontSize: 12, color: U.dim }}>
                                宿老（いまの境は禄高{fmt(身分の境(g, { faction: g.player }).宿老)}石）に届く国主がいません。加増して身代を上げてください。
                              </div>
                            )}
                          </div>
                        )}

                        {/* 旗頭ごとに、その寄騎を木の形で並べる */}
                        {旗ら.map((旗) => {
                          const 己城 = g.castles.find((x) => x.id === (旗.本領 || 旗.at));
                          const 従 = 寄騎たち(g, 旗.id);
                          const 取れる = g.generals.filter((x) => x.faction === g.player && !x.captive
                            && x.id !== 旗.id && !x.寄親 && 寄騎に取れるか(g, 旗, x).ok);
                          /* 臣従した家の当主も、受け持ちに隣り合う領を持つなら寄騎に取れる
                             （GDD 6.4 / 12.2）。家ごと方面軍に組み入れる形である。 */
                          const 臣従ら = g.generals.filter((x) => x.lord && !x.captive
                            && x.faction !== g.player && 旗の下の当主か(g, g.player, x));
                          const 臣従取れる = 臣従ら.filter((x) => !x.寄親 && 寄騎に取れるか(g, 旗, x).ok);
                          const 臣従取れぬ = 臣従ら.filter((x) => x.寄親 !== 旗.id && !寄騎に取れるか(g, 旗, x).ok)
                            .map((x) => ({ 者: x, 訳: 寄騎に取れるか(g, 旗, x).why }));
                          /* 取れない国主には訳を添える（GDD 6.4）。
                             候補に出てこない理由が読めないと、遊ぶ側からは不具合にしか見えない。 */
                          const 取れぬ国主 = g.generals.filter((x) => x.faction === g.player && !x.captive
                            && x.役 === "国主" && x.id !== 旗.id && x.寄親 !== 旗.id
                            && !寄騎に取れるか(g, 旗, x).ok)
                            .map((x) => ({ 者: x, 訳: 寄騎に取れるか(g, 旗, x).why }));
                          return (
                            <div key={旗.id} style={{ marginTop: 10, borderTop: `1px solid ${U.line2}`, paddingTop: 8 }}>
                              <div style={{ fontSize: 12.5, marginBottom: 2 }}>
                                <b>{旗.name}</b>
                                <span style={{ color: U.dim, marginLeft: 6 }}>
                                  受け持ち {旗頭の受け持ち(g, 旗).join("・") || "—"}／寄騎 {従.length}名
                                </span>
                                <button className="btn sm" style={{ marginLeft: 8 }}
                                  onClick={() => onHatagashiraRelease && onHatagashiraRelease(旗.id)}>旗頭を解く</button>
                              </div>
                              {/* 攻める家を指す（GDD 6.4）。指すのは家までで、
                                  どの城をいつ攻めるかは旗頭が見立てる。 */}
                              {(() => {
                                const 選べる = 旗頭の的にできる家(g, 旗);
                                const いま = 旗頭の的家(g, 旗);
                                return (
                                  <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
                                    攻める家（{的家の限り}家まで。どの城をいつ攻めるかは{旗.name}が見立てます）
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 3 }}>
                                      {選べる.length ? 選べる.map((f) => {
                                        const 選 = いま.includes(f);
                                        return (
                                          <button key={f} className={`btn sm ${選 ? "on" : ""}`}
                                            disabled={!選 && いま.length >= 的家の限り}
                                            onClick={() => onHatagashiraMato && onHatagashiraMato(旗.id,
                                              選 ? いま.filter((x) => x !== f) : [...いま, f])}>
                                            {(g.factions[f] || {}).name}
                                          </button>
                                        );
                                      }) : <span>受け持ちに国境を接する家がありません。</span>}
                                    </div>
                                    {いま.length ? (
                                      <div style={{ fontSize: 11, marginTop: 2 }}>
                                        指しているあいだ、{旗.name}は城ごとの伺いを立てません。自ら城と時機を選び、
                                        落とせば城主を据えてそのまま次の城へ向かいます（顛末は月報に【方面軍】として出ます）。
                                      </div>
                                    ) : 選べる.length ? (
                                      <div style={{ fontSize: 11, marginTop: 2 }}>
                                        指していないあいだは、手近な敵から順に、城ごとに攻めの願いを出してきます。
                                        家を指せば、以後は伺いを立てず連戦します。
                                      </div>
                                    ) : null}
                                  </div>
                                );
                              })()}
                              <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.75, marginBottom: 6 }}>
                                取れるのは<b style={{ color: U.text }}>受け持ちと、それに隣り合う国</b>の
                                城主・国主と、<b style={{ color: U.text }}>そこに領を持つ臣従大名</b>です。
                                {取れぬ国主.map(({ 者, 訳 }) => (
                                  <div key={者.id} style={{ fontSize: 11, marginTop: 2 }}>
                                    ・{者.name}（{者.役国}の国主）は取れません — {訳}
                                  </div>
                                ))}
                                {臣従取れぬ.map(({ 者, 訳 }) => (
                                  <div key={者.id} style={{ fontSize: 11, marginTop: 2 }}>
                                    ・{(g.factions[者.faction] || {}).name}（臣従）は取れません — {訳}
                                  </div>
                                ))}
                              </div>
                              {/* いま従えている者 */}
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 6 }}>
                                {従.map((x) => (
                                  <button key={x.id} className="btn sm on" title="押せば寄騎を解く"
                                    onClick={() => onYoriki && onYoriki(x.id, false)}>
                                    {x.name}
                                    <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>
                                      {x.faction !== g.player ? `${(g.factions[x.faction] || {}).name}（臣従）`
                                        : x.役 === "国主" ? `${x.役国}の国主` : "城主"}
                                    </span>
                                  </button>
                                ))}
                                {取れる.map((x) => (
                                  <button key={x.id} className="btn sm"
                                    onClick={() => onYoriki && onYoriki(x.id, true, 旗.id)}>
                                    {x.name}
                                    <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>
                                      {x.役 === "国主" ? `${x.役国}の国主を寄騎に` : "城主を寄騎に"}
                                    </span>
                                  </button>
                                ))}
                                {臣従取れる.map((x) => (
                                  <button key={x.id} className="btn sm"
                                    onClick={() => onYoriki && onYoriki(x.id, true, 旗.id)}>
                                    {x.name}
                                    <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>
                                      {(g.factions[x.faction] || {}).name}（臣従）を寄騎に
                                    </span>
                                  </button>
                                ))}
                              </div>
                              {/* 寄騎に取った国主の下に、その国の城主を並べる。
                                  すでにその国主の寄騎である者と、まだ誰にも付いていない者を分けて示す。 */}
                              {従.filter((x) => x.役 === "国主" && x.役国).map((国) => {
                                const 国の城主 = g.generals.filter((x) => x.faction === g.player && !x.captive
                                  && x.id !== 国.id && (城主か(g, x) || {}).kuni === 国.役国);
                                if (!国の城主.length) return null;
                                return (
                                  <div key={国.id} style={{ marginLeft: 12, borderLeft: `2px solid ${U.line2}`,
                                    paddingLeft: 8, marginBottom: 6 }}>
                                    <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 3 }}>
                                      └ {国.役国}（{国.name}の下）の城主
                                    </div>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                                      {国の城主.map((x) => {
                                        const 付 = x.寄親 === 国.id ? "国主の寄騎"
                                          : x.寄親 === 旗.id ? "旗頭の寄騎"
                                          : x.寄親 ? "他の寄親" : "誰にも付いていない";
                                        const 旗へ = 寄騎に取れるか(g, 旗, x).ok;
                                        return (
                                          <button key={x.id}
                                            className={`btn sm ${x.寄親 ? "on" : ""}`}
                                            disabled={!旗へ && !x.寄親}
                                            title={旗へ ? "押せば旗頭の寄騎にする" : x.寄親 ? "押せば寄騎を解く" : ""}
                                            onClick={() => {
                                              if (x.寄親) onYoriki && onYoriki(x.id, false);
                                              else if (旗へ) onYoriki && onYoriki(x.id, true, 旗.id);
                                            }}>
                                            {x.name}
                                            <span style={{ color: U.dim, fontSize: 10, marginLeft: 4 }}>{付}</span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                    </>
                  )}
                  {口 === "家督" && (
                    <>
                  {(() => {
                    const lord = g.generals.find((x) => x.faction === g.player && x.lord && !x.captive);
                    if (!lord || lord.at !== c.id) return null;
                    const cands = heirCandidates(g, lord).filter(({ gen }) => gen.age >= 12);
                    if (!cands.length) return null;
                    return (
                      <>
                        <div className="sec">家督を譲る（隠居）</div>
                        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 6, lineHeight: 1.7 }}>
                          存命のうちに譲れば、先代が後見に立つため<b>家中はほとんど揺れません</b>。
                          没してから継がせると、血筋でない者なら忠誠が九つ、幼年ならさらに五つ下がります。<br />
                          先代（{lord.name}・{lord.age}歳）は家臣として残り、直属の半ばを新当主に渡します。
                        </div>
                        {cands.slice(0, 4).map(({ gen, blood }) => (
                          <button key={gen.id} className="btn sm" style={{ width: "100%", textAlign: "left", marginBottom: 4 }}
                            onClick={() => onRetire(gen.id)}>
                            {gen.name}に譲る　
                            <span style={{ color: blood ? "#3E7A3A" : "#B0483C", fontSize: 11 }}>
                              {blood ? "血筋" : "他家の出"}{gen.age < 16 ? "・幼年" : ""}
                            </span>
                            <span className="num" style={{ color: U.dim, fontSize: 11 }}>
                              　{gen.age}歳／統{gen.lead}・武{gen.valor}・知{gen.wit}・政{gen.gov}
                            </span>
                          </button>
                        ))}
                      </>
                    );
                  })()}
                    </>
                  )}
                  {口 === "捕虜" && (
                    <>
                  {(() => {
                    // 戦後の始末。滅んだ家から捕らえた将を、どう遇するか。
                    const pris = g.generals.filter((x) => x.captive && x.captive.ruin
                      && x.captive.by === g.player && x.at === c.id);
                    if (!pris.length) return null;
                    return (
                      <>
                        <div className="sec">戦後の始末</div>
                        <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 8, lineHeight: 1.7 }}>
                          滅ぼした家から捕らえた者です。囚われの月を重ねるごとに心がほぐれ（月に二）、
                          扶持を与えればさらに開きます（月に一度・四）。<b>五十に達すれば召し抱えられます。</b>
                        </div>
                        {pris.map((x) => {
                          const wl = x.warLoyal || 0;
                          const cost = Math.round(120 + (x.lead + x.gov + x.wit) * 1.4);
                          const food = Math.round(60 + x.retinue * 0.4);
                          return (
                            <div key={x.id} style={{ borderBottom: `1px solid ${U.line2}`, padding: "8px 0" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                                <span className="mn" style={{ fontSize: 15 }}>
                                  {x.name}
                                  <span style={{ fontSize: 11, color: U.dim, marginLeft: 6 }}>
                                    旧{(g.factions[x.captive.from] || {}).name}
                                  </span>
                                </span>
                                <span className="num" style={{ fontSize: 12, color: wl >= 50 ? "#3E7A3A" : U.dim }}>
                                  心 {wl}／50
                                </span>
                              </div>
                              <div className="num" style={{ fontSize: 11, color: U.dim, marginTop: 2 }}>
                                {x.age}歳／統{x.lead}・武{x.valor}・知{x.wit}・政{x.gov}
                              </div>
                              <div className="g3" style={{ marginTop: 6 }}>
                                <button className="btn sm" disabled={wl < 50}
                                  onClick={() => onSettle(x.id, "登用")}>召し抱える</button>
                                <button className="btn sm" disabled={x.fed}
                                  onClick={() => onSettle(x.id, "扶持")}>
                                  扶持{x.fed ? "済" : ""}
                                </button>
                                <button className="btn sm" onClick={() => onSettle(x.id, "切腹")}>切腹</button>
                              </div>
                              {!x.fed && (
                                <div style={{ fontSize: 10.5, color: U.dim, marginTop: 3 }}>
                                  扶持には金{fmt(cost)}貫・兵糧{fmt(food)}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </>
                    );
                  })()}
                    </>
                  )}
                </>
              )}

              {tab === "外交" && (
                <>
                  <select className="sel" style={{ width: "100%", marginBottom: 8 }} value={dt} onChange={(e) => setDiploTarget(e.target.value)}>
                    {foeFactions.map((x) => <option key={x.id} value={x.id}>{x.full}</option>)}
                  </select>
                  {(() => {
                    /* 上下のある間柄では、どちらが上かをはっきり示す。
                       これまでは「従属」とだけ出ていたので、従えているのか
                       従っているのか、画面から読み取れなかった。 */
                    const 主 = 主家(g, g.player, dt);
                    const 向き = 主 == null ? "" : 主 === g.player ? "（こちらが上）" : "（こちらが下）";
                    return (
                      <div className="row"><span>現在の関係</span>
                        <span className="v">{rel.state}{向き}
                          {rel.until ? `（残${monthsBetween(g.year, g.month, rel.until.y, rel.until.m)}か月）` : ""}</span></div>
                    );
                  })()}
                  <div className="row"><span>信用</span><span className="v">{Math.round(rel.trust)} / 100</span></div>
                  <div className="meter"><i style={{ width: `${rel.trust}%`, background: "#4A6E8A" }} /></div>
                  {(() => {
                    // 石高の比と威信は、上下を結べるかの要になる。表に出しておく。
                    const 私 = diploStat(g, g.player), 敵 = diploStat(g, dt);
                    const 比 = 私.koku > 0 ? 敵.koku / 私.koku : 9;
                    return (
                      <div className="num" style={{ fontSize: 11.5, color: U.dim, marginTop: 6, lineHeight: 1.8 }}>
                        石高　自家 {fmt(Math.round(私.koku))}石 ／ {g.factions[dt].name} {fmt(Math.round(敵.koku))}石
                        （<b style={{ color: U.text }}>自家の{Math.round(比 * 100)}％</b>）<br />
                        威信 {Math.round(私.prestige)}／官位の験 {私.diplo}
                        　<span style={{ color: U.dim }}>威信が高いほど、要る信用が緩みます</span>
                      </div>
                    );
                  })()}
                  {/* 使者に立てる将（GDD 12.1）。

                      親善の効き目は、使者の政務と知略の平均で決まる。
                        九十以上 六　八十以上 五　七十以上 四
                        六十以上 三　五十以上 二　それ未満 一
                      誰を遣るかが効くのだから、誰を遣るかを選べねばならない。 */}
                  {(() => {
                    const 使える = gens.filter((x) => !g.orders[x.id]);
                    if (!使える.length) return (
                      <div style={{ fontSize: 11.5, color: "#B0483C", marginTop: 8 }}>
                        この城に手の空いた将がいない。使者を立てられないので、親善の効きは一に留まる。
                      </div>
                    );
                    return (
                      <div style={{ marginTop: 10 }}>
                        <div style={{ fontSize: 11, color: U.dim, marginBottom: 4 }}>使者に立てる将</div>
                        <select className="sel" style={{ width: "100%" }} value={使者 || ""}
                          onChange={(e) => set使者(e.target.value || null)}>
                          <option value="">（立てない・親善の効きは一）</option>
                          {使える.map((x) => {
                            const 器 = Math.round(((x.gov || 0) + (x.wit || 0)) / 2);
                            const 効 = 器 >= 90 ? 6 : 器 >= 80 ? 5 : 器 >= 70 ? 4 : 器 >= 60 ? 3 : 器 >= 50 ? 2 : 1;
                            return <option key={x.id} value={x.id}>
                              {x.name}（政{x.gov}／知{x.wit}　親善＋{効}）
                            </option>;
                          })}
                        </select>
                      </div>
                    );
                  })()}
                  {(() => {
                    const 主 = 主家(g, g.player, dt);
                    const 下 = 主 == null ? null : 主 !== g.player;
                    const 私 = diploStat(g, g.player), 敵 = diploStat(g, dt);
                    const 群 = [
                      { 名: "誼を通じる", 列: ["親善", "不可侵", "同盟", "道を借りる"] },
                      { 名: "相手を従える", 列: ["従属させる", "臣従させる", "解き放つ"] },
                      { 名: "自らが膝を屈する", 列: ["従属する", "臣従する", "独立"] },
                      /* 結んだものを切る（GDD 12.1）。手切れが無かったころは、
                         同盟も不可侵も、相手の城へ兵を出すまで切れなかった。 */
                      { 名: "結んだものを切る", 列: ["手切れ"] },
                    ];
                    return 群.map((grp) => (
                      <div key={grp.名} style={{ marginTop: 10 }}>
                        <div style={{ fontSize: 11, color: U.dim, marginBottom: 4 }}>{grp.名}</div>
                        <div className="g3">
                          {grp.列.map((k) => {
                            const d = DIPLO.find((x) => x.key === k);
                            if (!d) return null;
                            const 成る = d.need(rel, 私, 敵, 下);
                            const 金 = g.factions[g.player].gold >= d.cost;
                            return (
                              <button key={d.key} className="btn sm" disabled={!成る || !金}
                                title={`${d.why}${d.cost ? `／${d.cost}貫` : "／金は要らぬ"}${!成る ? "" : !金 ? "　【金が足りぬ】" : ""}`}
                                onClick={() => onDiplo(dt, d.key, 使者)}>{d.key}</button>
                            );
                          })}
                        </div>
                      </div>
                    ));
                  })()}
                  {/* 旗の下の家への差配（GDD 6.9）。移封と、家臣の召し出し。
                      外交の欄に置くのは、どちらも相手のある話だからである。 */}
                  {(() => {
                    const 可 = 移封できるか(g, g.player, dt);
                    const 招 = 招ける者ら(g, g.player).filter((x) => x.faction === dt);
                    const 旗の下 = 主家(g, g.player, dt) === g.player && rel.state === "臣従";
                    if (!旗の下) return null;
                    return (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ fontSize: 11, color: U.dim, marginBottom: 4 }}>旗の下の家へ</div>
                        <div className="g2">
                          <button className="btn sm" disabled={!可.ok || !onIhou}
                            title={可.ok ? "城をそっくり取り替えて、別の土地へ移す" : 可.why}
                            onClick={() => onIhou && onIhou(dt)}>移封</button>
                          <button className="btn sm" disabled={!招.length || !onChokusan}
                            title={招.length ? `${招.length}名が耳を貸す` : "忠誠の薄い家臣がいない"}
                            onClick={() => onChokusan && onChokusan(dt)}>直参に招く</button>
                        </div>
                        <div style={{ fontSize: 11, color: U.dim, marginTop: 5, lineHeight: 1.8 }}>
                          <b style={{ color: U.text }}>移封</b>＝城の数はそのままに土地を取り替えます。
                          加増すれば信用が増し、減封すれば減ります（信用が薄いうえに大きく減らせば拒まれ、旗を離れます）。<br />
                          <b style={{ color: U.text }}>直参に招く</b>＝忠誠の薄い家臣を召し出します。
                          人だけが移り、城は動きません。その家との信用は落ちます。
                        </div>
                      </div>
                    );
                  })()}
                  {/* 姫の縁（GDD 6.8）。輿入れと使者は姫の帳から出す。
                      外交の欄を開いた者が、姫のことに気づけるようにしておく。 */}
                  {(() => {
                    const 姫ら = (g.hime || []).filter((h) => h.faction === g.player && !h.死 && 使える姫(g, h));
                    const 縁 = rel.婚姻 ? (g.hime || []).find((h) => h.id === rel.婚姻) : null;
                    return (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ fontSize: 11, color: U.dim, marginBottom: 4 }}>姫の縁</div>
                        {縁 && (
                          <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 5 }}>
                            この家とは<b style={{ color: U.text }}>{縁.name}</b>の縁で結ばれています
                            （{縁.死 ? "すでに世を去りました" : "存命のあいだ同盟は続きます"}）。
                          </div>
                        )}
                        <button className="btn sm" style={{ width: "100%" }}
                          disabled={!姫ら.length || !onHime}
                          onClick={() => onHime && onHime()}>
                          {姫ら.length
                            ? `姫を使う（輿入れ・使者）　いま ${姫ら.length}人`
                            : "使える姫がいません"}
                        </button>
                        <div style={{ fontSize: 11, color: U.dim, marginTop: 5, lineHeight: 1.8 }}>
                          <b style={{ color: U.text }}>輿入れ</b>＝姫を嫁がせて同盟を結ぶ。期限は無く、
                          その姫が世を去るまで続きます（信用は{婚姻の要る信用({ dip: 60 }, rel)}ほど要り、姫の外交で緩みます）。<br />
                          <b style={{ color: U.text }}>使者</b>＝姫が使いに立てば、親善より遙かに信用が上がります（三月戻りません）。
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ fontSize: 11, color: U.dim, marginTop: 10, lineHeight: 1.8 }}>
                    <b style={{ color: U.text }}>従える</b>には、相手が十分に小さく、かつ誼が篤いことが要ります
                    （従属＝6割未満・信用60／臣従＝35％未満・信用72。官位と威信で緩みます）。<br />
                    <b style={{ color: U.text }}>膝を屈する</b>のに金も信用も要りません。相手が十分に大きければ、
                    いつでも降れます（従属＝1.7倍超／臣従＝2.6倍超）。攻め滅ぼされる前の道です。<br />
                    約束を破って攻めれば裏切りとなり、信用・威信・家臣の忠誠が下がります。
                  </div>
                  {(() => {
                    const held = g.generals.filter((x) => x.captive && x.captive.by === g.player);
                    if (!held.length) {
                      return (
                        <>
                          <div className="sec">捕虜（0名）</div>
                          <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.7 }}>
                            捕らえた武将はいません。合戦や城攻めで敵将を捕らえると、ここで
                            登用・逃す・斬首・身代金を選べます。
                          </div>
                        </>
                      );
                    }
                    return (
                      <>
                        <div className="sec">捕虜（{held.length}名）</div>
                        {held.map((x) => {
                          const loy = 忠誠(x);
                          const from = g.factions[x.captive.from];
                          const bond = x.captive.bond || 0;
                          return (
                            <div key={x.id} style={{ borderBottom: `1px solid ${U.line2}`, padding: "6px 0" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                                <span>【捕虜】{x.name}</span>
                                <span className="num" style={{ color: U.dim }}>
                                  {from ? from.name : "旧主"}への忠誠 {loy}
                                </span>
                              </div>
                              <div className="num" style={{ fontSize: 11.5, color: U.dim, marginTop: 2 }}>
                                {x.age}歳／統率{x.lead}／武勇{x.valor}／知略{x.wit}／政務{x.gov}
                                {bond > 0 ? "　旧主と厚い縁（忠誠が下がりにくい）" : bond < 0 ? "　旧主に含むところあり（忠誠が下がりやすい）" : ""}
                              </div>
                              <div className="g4" style={{ marginTop: 4 }}>
                                {(() => {
                                  // 可否は capture.js の captiveRecruit ひとつで判ずる。
                                  // 画面と処理で判じ方が食い違うと、押せるのに降らぬ、が起きる。
                                  const 可 = captiveRecruit(g, x);
                                  return (
                                    <button className="btn sm" disabled={!可.ok} title={可.why}
                                      onClick={() => onCaptive(x.id, "登用")}>登用</button>
                                  );
                                })()}
                                <button className="btn sm" onClick={() => onCaptive(x.id, "逃す")}>逃す</button>
                                <button className="btn sm" onClick={() => onCaptive(x.id, "斬首")}>斬首</button>
                                {(() => {
                                  // 旧主が滅んでいれば、身請けする相手がいない。
                                  const 在る = houseAlive(g, x.captive.from);
                                  return (
                                    <button className="btn sm" disabled={!在る}
                                      onClick={() => onCaptive(x.id, "身代金")}
                                      title={在る
                                        ? `${ransomRank(x)}の器量。旧主の金銭・兵糧の${RANSOM_DIV[ransomRank(x)]}分の1を求める`
                                        : `${from ? from.name : "旧主"}は滅んでいる。身請けする者がいない`}>
                                      身代金（{ransomRank(x)}）
                                    </button>
                                  );
                                })()}
                              </div>
                            </div>
                          );
                        })}
                        <div style={{ fontSize: 11, color: U.dim, marginTop: 6, lineHeight: 1.7 }}>
                          捕虜は月ごとに旧主への忠誠を失います。40以下になれば降ります。<br />
                          旧主が滅んだ者は、身代金を求める相手がいません（登用・逃す・斬首のみ）。<br />
                          ただし旧主と血を分けた一門は、忠誠が下がっても降りません。
                        </div>
                      </>
                    );
                  })()}
                </>
              )}

              {tab === "調略" && (
                <>
                  <select className="sel" style={{ width: "100%", marginBottom: 8 }} value={pt || ""} onChange={(e) => setPlotTarget(e.target.value)}>
                    {foeCastles.slice(0, 30).map((x) => (
                      <option key={x.id} value={x.id}>
                        {`${x.name}（${g.factions[x.faction].name}）　約${marchMonths(c.id, x.id) || "?"}か月`}
                      </option>
                    ))}
                  </select>
                  <div style={{ fontSize: 11, color: U.dim, marginBottom: 8 }}>
                    近い城から順に三十まで示します。手の者は遠国へは容易に入れません。
                  </div>
                  <div className="g3" style={{ marginBottom: 8 }}>
                    {PLOTS.map((x) => (
                      <button key={x.key} className={`btn sm ${plot === x.key ? "on" : ""}`} onClick={() => setPlot(x.key)}>{x.key}</button>
                    ))}
                  </div>
                  <div style={{ fontSize: 12, color: U.dim, marginBottom: 8, lineHeight: 1.8 }}>
                    {(PLOTS.find((x) => x.key === plot) || {}).desc}<br />
                    費用{(PLOTS.find((x) => x.key === plot) || {}).cost}貫／
                    判明まで{(PLOTS.find((x) => x.key === plot) || {}).months}か月／
                    要する知略 <b style={{ color: U.text }}>{(PLOTS.find((x) => x.key === plot) || {}).need}</b>／
                    見込みの上限 {Math.round(((PLOTS.find((x) => x.key === plot) || {}).cap || 0.85) * 100)}％
                  </div>
                  {(() => {
                    const d2 = PLOTS.find((x) => x.key === plot);
                    const who = freeGens.some((x) => x.id === cur) ? freeGens.find((x) => x.id === cur) : freeGens[0];
                    const tgt = g.castles.find((x) => x.id === pt);
                    if (!d2 || !who || !tgt) return null;
                    const need2 = d2.need + (tgt.min - 70) * d2.hard * 0.42;
                    const cap2 = d2.cap == null ? 0.85 : d2.cap;
                    const gap = who.wit - need2;
                    const p2 = gap >= 0
                      ? Math.min(cap2 + Math.max(0, gap) * 0.002, cap2 + 0.04)
                      : clamp(cap2 + gap * d2.hard * 0.055, 0.03, cap2);
                    const pct = Math.round(p2 * 100);
                    return (
                      <div style={{ fontSize: 12.5, marginBottom: 8, lineHeight: 1.8,
                        borderLeft: `3px solid ${pct >= 80 ? "#3E7A3A" : pct >= 45 ? "#C89A3A" : "#B0483C"}`, paddingLeft: 10 }}>
                        {who.name}（知略{who.wit}）が{tgt.name}へ仕掛ける見込み　
                        <b style={{ fontSize: 16, color: pct >= 80 ? "#3E7A3A" : pct >= 45 ? "#C89A3A" : "#B0483C" }}>
                          {pct}％
                        </b><br />
                        <span style={{ color: U.dim, fontSize: 11.5 }}>
                          この城は民忠{Math.round(tgt.min)}。堅い城ほど余分に知略を要します。
                          しくじれば半ばは露見し、信用が下がります。
                        </span>
                      </div>
                    );
                  })()}
                  {(() => {
                    /* 誰に仕掛けるか（GDD 11.2）。

                       流言・密約・引き抜き・内応は、城ではなく人に仕掛けるものである。
                       これまでは城を指すだけで、実際に誰が寝返るかは盤が勝手に決めていた
                       （忠誠の最も低い者）。忠誠を検めて狙いを定める、という調略の
                       いちばん面白いところが、遊ぶ側の手から漏れていた。

                       内情を掴んでいなければ、城中の顔ぶれも忠誠も知れない。
                       まず偵察を入れること。 */
                    const d3 = PLOTS.find((x) => x.key === plot);
                    const tgt = g.castles.find((x) => x.id === pt);
                    if (!d3 || !tgt || d3.mato === "無") return null;
                    const 知れる = !!(g.intel || {})[tgt.id];
                    const 城中 = g.generals.filter((x) => x.at === tgt.id && x.faction === tgt.faction && !x.captive);
                    const 城主 = castellanOf(g, tgt);
                    const 列 = d3.mato === "城主"
                      ? 城中.filter((x) => 城主 && x.id === 城主.id)
                      : d3.mato === "要" ? 城中.filter((x) => !x.lord) : 城中;
                    const 選 = 列.some((x) => x.id === plotMato) ? plotMato : (列[0] || {}).id || "";
                    if (選 !== plotMato) setTimeout(() => setPlotMato(選), 0);
                    return (
                      <>
                        <div style={{ fontSize: 11, color: U.dim, marginBottom: 4 }}>
                          誰に仕掛けるか
                          {d3.mato === "任意" && "（選ばねば城中へ広く撒く。一人に絞るほうが深く刺さる）"}
                          {d3.mato === "城主" && "（城を明け渡せるのは城を預かる者だけ）"}
                        </div>
                        {!知れる && (
                          <div style={{ fontSize: 11.5, color: "#C89A3A", marginBottom: 6, lineHeight: 1.7 }}>
                            この城の内情はまだ掴んでいません。忠誠は当てになりません。まず偵察を。
                          </div>
                        )}
                        {列.length ? (
                          <select className="sel" style={{ width: "100%", marginBottom: 8 }}
                            value={d3.mato === "任意" && plotMato === "" ? "" : 選}
                            onChange={(e) => setPlotMato(e.target.value)}>
                            {d3.mato === "任意" && <option value="">城中へ広く撒く（民忠−9・皆の忠誠−6）</option>}
                            {列.map((x) => (
                              <option key={x.id} value={x.id}>
                                {`${x.name}（${x.age}歳・知${x.wit}・忠誠${知れる ? 忠誠(x) : "？"}${x.lord ? "・当主" : 城主 && x.id === 城主.id ? "・城主" : ""}）`}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div style={{ fontSize: 12, color: "#B0483C", marginBottom: 8, lineHeight: 1.7 }}>
                            {d3.mato === "城主" ? "この城に城主がいません。内応は通じません。"
                              : "この城に仕掛けられる武将がいません。"}
                          </div>
                        )}
                        {(() => {
                          const 的 = 列.find((x) => x.id === 選);
                          if (!的 || !知れる) return null;
                          const loy = 忠誠(的);
                          const 見 = plot === "引き抜き"
                            ? (loy < 70 ? `忠誠${loy}。70を下回っているので、企てが成れば応じます。` : `忠誠${loy}。70を下回らねば、企てが成っても応じません。`)
                            : plot === "内応"
                            ? (loy > 72 ? `忠誠${loy}。72を超える城主は城を売りません。まず流言で崩すこと。`
                              : `忠誠${loy}。応じる見込みは約${Math.round(Math.min(0.85, Math.max(0, (72 - loy) / 90)) * 100)}％です。`)
                            : plot === "流言" ? `忠誠${loy} → ${Math.max(0, loy - 18)} まで落ちます。`
                            : `忠誠${loy}。`;
                          return (
                            <div style={{ fontSize: 11.5, color: U.dim, marginBottom: 8, lineHeight: 1.8 }}>
                              {的.name}：{見}
                            </div>
                          );
                        })()}
                      </>
                    );
                  })()}
                  <select className="sel" style={{ width: "100%", marginBottom: 8 }}
                    value={freeGens.some((x) => x.id === cur) ? cur : (freeGens[0] || {}).id || ""}
                    onChange={(e) => setGenId(e.target.value)}>
                    {freeGens.map((x) => <option key={x.id} value={x.id}>{`担当：${x.name}（知${x.wit}）`}</option>)}
                  </select>
                  {(() => {
                    const d3 = PLOTS.find((x) => x.key === plot);
                    const 要る = d3 && (d3.mato === "要" || d3.mato === "城主");
                    const 立つ = (!要る || !!plotMato) && (!d3 || !d3.家を指す || !!離間先);
                    return (
                      <button className="btn dark" style={{ width: "100%" }}
                        disabled={!freeGens.length || !pt || !立つ}
                        onClick={() => onPlot(pt, plot, freeGens.some((x) => x.id === cur) ? cur : freeGens[0].id,
                          d3 && d3.mato !== "無" ? plotMato : null,
                          d3 && d3.家を指す ? 離間先 : null)}>
                        {立つ ? `${plot}を仕掛ける` : `${plot}は相手を定めねば仕掛けられぬ`}
                      </button>
                    );
                  })()}
                  {!freeGens.length && (
                    <div style={{ fontSize: 12, color: "#B0483C", marginTop: 8, lineHeight: 1.7 }}>
                      この城の者はみな本月の務めに就いており、調略に手を回せない。<br />
                      <span style={{ color: U.dim, fontSize: 11.5 }}>
                        内政と調略は同じ手を使う。謀を巡らすなら、誰かの手を空けておくこと。
                      </span>
                    </div>
                  )}
                  {running.length > 0 && (
                    <>
                      <div className="sec">進行中の調略</div>
                      {running.map((x, i) => (
                        <div className="row" key={i}>
                          <span>{(g.castles.find((y) => y.id === x.castleId) || {}).name}／{x.type}
                            {x.matoId && `／${(g.generals.find((y) => y.id === x.matoId) || {}).name || "―"}`}</span>
                          <span className="v">あと{x.monthsLeft}か月</span>
                        </div>
                      ))}
                    </>
                  )}
                </>
              )}

              {tab === "特殊勢力" && (
                <>
                  <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 8 }}>
                    湊も水軍衆も寺社も、その土地に根を張っています。誰と誼を通じるかは、
                    その土地を誰が押さえているかで決まります。<br />
                    近くに自家の城が無ければ話を持ちかける筋がなく、
                    他家の勢力圏であれば、その家を退けねば手は出せません。
                    ただし水軍衆だけは、年月と金をかけて合力を誘う道があります。
                  </div>
                  <div style={{ marginBottom: 10 }}><家の水軍 g={g} 家={g.player} /></div>
                  {nearTowns.map(({ t, 可 }) => {
                    const st = g.specials[t.id] || {};
                    const opts = 可.ok ? (SPECIAL_OPTIONS[t.kind] || []).filter((o) => !o.遠) : [];
                    return (
                      <div key={t.id} style={{ borderBottom: `1px solid ${U.line2}`, paddingBottom: 8, marginBottom: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className="mn" style={{ fontSize: 15 }}>{t.name}</span>
                          <span className="pill" style={{ background: "#8A8478" }}>{t.kind}</span>
                          <span style={{ fontSize: 12, color: U.dim }}>
                            {t.kind === "水軍衆" ? 衆の縁書き(g, t) : st.faction === g.player ? `関係：${st.state}` : st.faction ? `他勢力が${st.state}` : "中立"}
                            {st.anger > 0 ? `／反発${Math.round(st.anger)}` : ""}
                          </span>
                        </div>
                        {可.ok ? (
                          <>
                            <div className="g3" style={{ marginTop: 6 }}>
                              {opts.map((o) => (
                                <button key={o.key} className={`btn sm ${st.faction === g.player && st.state === o.key ? "on" : ""}`}
                                  title={o.desc} disabled={g.factions[g.player].gold < (o.cost || 0)}
                                  onClick={() => onSpecial(t.id, o.key)}>{o.key}</button>
                              ))}
                            </div>
                            <div style={{ fontSize: 11, color: U.dim, marginTop: 4, lineHeight: 1.6 }}>
                              {opts.map((o) => `${o.key}：${o.desc}`).join("　")}
                            </div>
                          </>
                        ) : (
                          <div style={{ fontSize: 11.5, color: "#B0483C", marginTop: 5, lineHeight: 1.7 }}>
                            手が届きません。{可.why}。
                          </div>
                        )}
                        {t.kind === "水軍衆" && <div style={{ marginTop: 6 }}><水軍衆の札 g={g} t={t} 下知={水軍の下知} /></div>}
                      </div>
                    );
                  })}
                </>
              )}

              {g.ledger.length > 0 && (
                <>
                  <div className="sec">実行前 → 実行後</div>
                  {g.ledger.slice(0, 3).map((l, i) => (
                    <div className="led" key={i}>
                      <div style={{ marginBottom: 3 }}><b>{l.castle}／{l.cmd}</b>　担当 {l.general}　費用 {fmt(l.cost)}貫</div>
                      {l.lines.map((x, j) => {
                        if (x.text) return <div key={j}>{x.text}</div>;
                        const d = x.after - x.before;
                        return (
                          <div key={j} className="num">
                            {x.label}　{fmt(x.before)} → {fmt(x.after)}{x.unit}
                            {d !== 0 && <span className={d < 0 ? "dn" : "up"}>　{d > 0 ? "+" : ""}{fmt(d)}</span>}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
    </>
  );
}

