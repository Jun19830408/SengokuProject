import React, { useState } from "react";
import { U, fmt } from "../core/util.js";
import { nodeById, roadBetween } from "../core/paths.js";
import { navalPower, seaInterception, 渡海の船立て, 海の勝ち目, 縁の割, 衆の主, 衆の出す割, 出そろうまで } from "../core/naval.js";
import { 衆の格 } from "../data/suigun.js";
import { 使者に立てるか, 使者の器, 誘い, 誘いの様子, 誘いの歩み, 誘えるか } from "../govern/suigun.js";

/* ==========================================================================
   水軍の札（GDD 10章。第三試作版）

   どの衆を味方にすれば船が何艘増えるのか、渡れば誰が出てくるのか、勝ち目はいくらか。
   海の決まりを要所で決めたので、それを出陣の前に読めるようにする。
   ========================================================================== */

const 海の色 = "#2F5D8C", 赤 = "#B0483C", 緑 = "#3E7A3A", 黄 = "#A9781E";
const 出どころ = (p) => [...(p.衆 || []), ...(p.湊 || [])].map((v) => `${v.名}${v.艘}（${v.縁}）`).join("・");

/* 水軍衆がいまどの家に、どの縁で付いているか（見出しの横に出す短い札）。
   盤の控えだけを見ると、もとの縁の衆も「中立」になってしまう */
export function 衆の縁書き(g, t) {
  const 主 = 衆の主(g, t);
  return 主 ? `${(g.factions[主.家] || {}).name}（${主.縁}）` : "どの家にも付いていない";
}

/* 家の水軍を一行で */
export function 家の水軍({ g, 家 }) {
  const p = navalPower(g, 家), 出 = 出どころ(p);
  return (
    <div style={{ padding: "8px 10px", background: "rgba(47,93,140,0.08)", borderLeft: `3px solid ${海の色}`, fontSize: 12, lineHeight: 1.8 }}>
      <b style={{ color: 海の色 }}>{(g.factions[家] || {}).name}の水軍</b>　
      {p.ships ? <span className="num">軍船{p.ships}艘・水夫の腕{p.skill}</span> : "軍船なし"}
      {(出 || p.tekko > 0) && <div style={{ fontSize: 11, color: U.dim }}>{出}{p.tekko ? `${出 ? "・" : ""}鉄甲船${p.tekko}` : ""}</div>}
    </div>
  );
}

/* 水軍衆ひとつの札。船の数・いまの縁・誘いの進み・誘う下知。
     下知 … { 誘う(町, 将), やめる(町), 替える(町, 将), 引き止める(町, 家) }。月の初めでなければ null（キャンペーンの十日と二十日。
     読むだけで、釦は押せない） */
export function 水軍衆の札({ g, t, 下知 }) {
  const [使者, set使者] = useState("");
  const 我 = g.player, 格 = 衆の格(t.id), 主 = 衆の主(g, t), 誘ら = 誘いの様子(g, t.id);
  const 我の誘い = 誘ら.find((q) => q.fid === 我), 可 = 誘えるか(g, 我, t), 金 = (g.factions[我] || {}).gold || 0;
  const 候 = g.generals.filter((x) => 使者に立てるか(g, 我, x)).sort((a, b) => 使者の器(b) - 使者の器(a));
  const 暇 = 候.filter((x) => !(g.orders || {})[x.id]);
  const 選んだ = 候.find((x) => x.id === 使者) || (我の誘い && 候.find((x) => x.id === 我の誘い.genId)) || 暇[0] || null;
  const 見 = 選んだ && (可.ok || 我の誘い) ? 誘いの歩み(g, 我, t, 選んだ) : null;
  const 隣 = 可.土地持ち || (可.隣 && 可.隣.faction === 我), 残月 = 出そろうまで(g, t);
  const 選び = (
    <select value={選んだ ? 選んだ.id : ""} onChange={(e) => set使者(e.target.value)}
      style={{ fontSize: 12, padding: "4px 6px", flex: 1, minWidth: 0, background: U.paper, border: `1px solid ${U.line}` }}>
      {!候.length && <option value="">使者に立てる者がいない</option>}
      {候.map((x) => (
        <option key={x.id} value={x.id} disabled={!!(g.orders || {})[x.id] && !(我の誘い && 我の誘い.genId === x.id)}>
          {x.name}（政務{x.gov}・知略{x.wit}）{(g.orders || {})[x.id] ? "・務めあり" : ""}
        </option>
      ))}
    </select>
  );
  return (
    <div style={{ fontSize: 12, lineHeight: 1.8 }}>
      <div className="num">
        出す軍船　支援 <b>{格.船}</b>艘／保護 <b>{Math.round(格.船 * 縁の割.保護)}</b>艘／合力 <b>{Math.round(格.船 * 縁の割.合力)}</b>艘　（水夫の腕 {格.腕}）
      </div>
      <div style={{ color: U.dim }}>
        {主 ? <>いまは<b style={{ color: U.text }}>{(g.factions[主.家] || {}).name}</b>のために{Math.round(格.船 * 衆の出す割(g, t, 主))}艘を出す（{主.縁}{残月 ? `。あと${残月}か月で${Math.round(格.船 * 縁の割[主.縁])}艘に出そろう` : ""}）</>
          : "いまは、どの家のためにも船を出していない"}
      </div>
      {誘ら.filter((q) => q.fid !== 我).map((q) => (
        <div key={q.fid} style={{ marginTop: 5, padding: "6px 9px", background: "rgba(176,72,60,0.10)", borderLeft: `3px solid ${赤}` }}>
          <b style={{ color: 赤 }}>{q.家名}が合力を誘っている</b>　<span className="num">進み {q.割}／100</span>
          {隣 && (
            <div>
              <button className="btn sm" disabled={!下知 || 金 < 誘い.引き止めの値 || q.止 === g.year * 12 + g.month}
                onClick={() => 下知.引き止める(t.id, q.fid)}>引き止める（{誘い.引き止めの値}貫）</button>
              <span style={{ fontSize: 11, color: U.dim }}>　進みを{誘い.引き止めの効き}戻す。月に一度</span>
            </div>
          )}
        </div>
      ))}
      {我の誘い && (
        <div style={{ marginTop: 5, padding: "6px 9px", background: "rgba(62,122,58,0.10)", borderLeft: `3px solid ${緑}` }}>
          <b style={{ color: 緑 }}>合力を誘っている</b>　<span className="num">進み {我の誘い.割}／100
            {見 ? `・あと約${Math.max(1, Math.ceil((100 - 我の誘い.進み) / 見.月に))}か月・月に${見.月々}貫` : ""}</span>
          <div style={{ display: "flex", gap: 6, marginTop: 4, alignItems: "center" }}>
            {選び}
            <button className="btn sm" disabled={!下知 || !選んだ || 選んだ.id === 我の誘い.genId}
              onClick={() => 下知.替える(t.id, 選んだ.id)}>使者を替える</button>
            <button className="btn sm" disabled={!下知} onClick={() => 下知.やめる(t.id)}>取りやめる</button>
          </div>
        </div>
      )}
      {!我の誘い && !隣 && (可.ok ? (
        <div style={{ marginTop: 5, padding: "6px 9px", background: "rgba(169,120,30,0.10)", borderLeft: `3px solid ${黄}` }}>
          <b style={{ color: 黄 }}>土地を持たずに誘う</b>
          <div style={{ fontSize: 11, color: U.dim }}>
            使者を立て、年月と金をかけて合力を約させます。成っても出す船は半分で、約束は{誘い.約束}か月。
            使者は成るまでほかの務めができません。土地の主には知れ、引き止められることもあります。
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 4, alignItems: "center" }}>
            {選び}
            <button className="btn sm" disabled={!下知 || !選んだ || !!(g.orders || {})[選んだ.id] || 金 < 誘い.支度}
              onClick={() => 下知.誘う(t.id, 選んだ.id)}>誘う（{誘い.支度}貫）</button>
          </div>
          {見 && (
            <div className="num" style={{ fontSize: 11, color: U.dim }}>
              成るまで約{見.月数}か月・月に{見.月々}貫（あわせて{fmt(見.計)}貫ほど）
              {見.遠い ? "／遠いので歩みが遅い" : ""}{見.主家 ? `／${(g.factions[見.主家] || {}).name}に付いている（${見.縁}）ので歩みが遅い` : ""}
            </div>
          )}
        </div>
      ) : (
        <div style={{ marginTop: 5, fontSize: 11.5, color: 赤 }}>土地を持たずに誘うこともできません。{可.why}。</div>
      ))}
    </div>
  );
}

/* 渡海の見込み（出陣の札）。こちらの船立てと、的の家の船立てを並べ、勝ち目を示す。
   もとは航路の近くの家をすべて並べ、実際の決まり（的の家だけが迎え撃つ）と違う式で見込みを出していた。
   いまは月送りと同じ関門（core/naval.js seaInterception）をくぐらせる。 */
export function 渡海の見込み({ g, 家, 路, 的id, men }) {
  const 海 = [];
  for (let i = 1; i < (路 || []).length; i++) {
    const r = roadBetween(路[i - 1], 路[i]);
    if (r && r[3] === "海路") 海.push([路[i - 1], 路[i]]);
  }
  if (!海.length) return null;
  const 我 = 渡海の船立て(g, 家, men), 我の = navalPower(g, 家);
  const 当 = 海.map((k) => seaInterception(g, { faction: 家, target: 的id, men, path: k }, "海路")).filter(Boolean);
  const 彼 = 当[0], p = Math.round(海の勝ち目(g, 家, 路, 的id, men) * 100);
  const 目の色 = p >= 60 ? 緑 : p >= 35 ? 黄 : 赤;
  return (
    <div style={{ marginTop: 8, padding: "9px 11px", background: "rgba(60,110,140,0.10)",
      borderLeft: "3px solid #3C6E8C", fontSize: 12.5, lineHeight: 1.85 }}>
      <b style={{ color: "#3C6E8C" }}>海路を{海.length}度渡ります。</b>
      　<span style={{ color: U.dim, fontSize: 11.5 }}>{海.map(([a, b]) => `${nodeById(a).name}〜${nodeById(b).name}`).join("／")}</span><br />
      <span className="num">自家　軍船{我.軍船}艘（水夫の腕{我.skill}）{我.徴船 ? `・兵を渡す小舟${我.徴船}艘` : ""}</span>
      <div style={{ fontSize: 11, color: U.dim }}>{出どころ(我の) || "味方の水軍衆も湊もないので、軍船が出ない"}{我の.tekko ? `・鉄甲船${我の.tekko}` : ""}</div>
      {彼 ? (
        <>
          <span className="num">{(g.factions[彼.by] || {}).name}　軍船{彼.foe.軍船}艘（水夫の腕{彼.foe.skill}）</span>
          <div style={{ fontSize: 11, color: U.dim }}>{出どころ(彼.foe)}</div>
          <span>この海で<b style={{ color: 赤 }}>迎え撃たれます</b>。</span>
          <span style={{ color: 目の色 }}>水主に委ねたときの勝ち目は、およそ<b className="num">{p}％</b>。</span>
          <div style={{ fontSize: 11, color: U.dim }}>
            敗れれば兵は海に沈み、残りは国元へ引き返します。
            {p < 60 ? "軍船の数と水夫の腕は、味方にした水軍衆と湊で決まります。地図の舟の印を押すと、出す船の数が読めます。" : ""}
          </div>
        </>
      ) : <span style={{ color: U.dim }}>この海で迎え撃ってくる水軍はいません。</span>}
    </div>
  );
}
