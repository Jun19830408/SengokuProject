import React from "react";
import { U } from "../core/util.js";
import { 作戦の表 } from "../battle/sakusen.js";

/* ==========================================================================
   軍議の窓（野戦）：作戦の並び

   遊ぶ人の申し出：「野戦では布陣すると同時に軍議として、いくつかの作戦が提示され、選択して、最初の動きはその作戦に従って部隊を
   動かすのもいい」。布陣の欄（総大将）と、風雲の軍議の札（物頭・侍大将）の両方が、この並びを使う（ui/BattleScreen.jsx）。
     表   … battle/sakusen.js 選べる作戦（{ 鍵, 可, 訳 }）。選べない作戦は、訳を添えて薄く出す
     今   … 選んでいる作戦の鍵（無ければ null）
     印   … { 鍵: 添え書き }（風雲の「総大将の考え」など）
     中   … 選んだ行の下に出す中身（隊や側を選ぶ釦）
   ========================================================================== */
const 番 = ["一", "二", "三", "四"], 藍 = "#2F5D8C";
export function 作戦の行ら({ 表, 今, 印 = {}, on選ぶ, 中 }) {
  return (
    <div role="radiogroup" aria-label="作戦" style={{ display: "flex", flexDirection: "column", gap: 5, width: "100%" }}>
      {表.map((r, i) => {
        const 定 = 作戦の表[r.鍵], 選 = 今 === r.鍵;
        return (
          <div key={r.鍵} style={{ border: `1px solid ${選 ? 藍 : U.line}`, boxShadow: 選 ? `inset 0 0 0 1px ${藍}` : "none", borderRadius: 7, background: 選 ? "#EAF0F8" : "#fff" }}>
            <button type="button" role="radio" aria-checked={選} disabled={!r.可} onClick={() => on選ぶ(選 ? null : r.鍵)}
              style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 8, width: "100%", textAlign: "left", padding: "6px 9px", border: "none", background: "transparent",
                color: U.text, font: "inherit", lineHeight: 1.45, cursor: r.可 ? "pointer" : "default", opacity: r.可 ? 1 : 0.5 }}>
              <span style={{ fontSize: 12.5, color: U.dim }}>{番[i]}</span>
              <b style={{ fontSize: 13.5, whiteSpace: "nowrap" }}>{定.名}</b>
              <span style={{ fontSize: 11.5, color: U.dim }}>{r.可 ? 定.説 : r.訳}</span>
              {印[r.鍵] && <span style={{ fontSize: 10.5, color: 藍, border: `1px solid ${藍}`, borderRadius: 4, padding: "0 5px" }}>{印[r.鍵]}</span>}
            </button>
            {選 && (
              <div style={{ padding: "0 9px 7px", display: "flex", flexDirection: "column", gap: 5 }}>
                <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.5 }}>弱み：{定.弱み}</div>
                {中 && 中(r.鍵)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* 選んだ作戦の、隊や側の釦の並び。並 … { 鍵, 名, 今 } */
export function 選びの釦ら({ 題, 並, on選ぶ }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
      <span style={{ fontSize: 11.5, color: U.dim, marginRight: 2 }}>{題}</span>
      {並.map((x) => (
        <button key={x.鍵} type="button" className="btn sm" aria-pressed={!!x.今} onClick={() => on選ぶ(x.鍵)}
          style={x.今 ? { background: 藍, borderColor: 藍, color: "#fff" } : undefined}>{x.名}</button>
      ))}
    </div>
  );
}
