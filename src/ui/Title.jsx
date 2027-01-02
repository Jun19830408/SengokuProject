import React, { useRef, useState } from "react";
import { 題字, 絵にする } from "../data/logo.js";
import { Manual } from "./Manual.jsx";
import { 音の欄 } from "./panels.jsx";
import { U } from "../core/util.js";
import { FACTIONS } from "../data/factions.js";
import { 記録の見出し } from "../save/save.js";
import { 日付 } from "../core/toki.js";

/* 記録の一行。年月・家・石高・城数と、いつ収めたかを並べる。
   空いている枠も「空き」として出す。どこが空いているか見えないと、
   どこへ収めればよいのか分からない。 */
function 記録の札({ 枠, onLoad, onErase }) {
  const h = 記録の見出し(枠.d, FACTIONS);
  const 日時 = h && h.at
    ? new Date(h.at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 9px",
      border: `1px solid ${h ? U.line : U.line2}`, borderRadius: 6,
      background: h ? "rgba(255,255,255,0.5)" : "transparent" }}>
      <span style={{ fontSize: 10.5, color: U.dim, width: 44, letterSpacing: ".08em" }}>{枠.名}</span>
      {h ? (
        <>
          <span className="dot" style={{ background: h.色 }} />
          <button className="btn" style={{ flex: 1, padding: "7px 9px", textAlign: "left", fontSize: 12.5 }}
            onClick={() => onLoad(枠.key)}>
            <b className="mn" style={{ fontSize: 14 }}>{h.家}</b>
            <span className="num" style={{ color: U.dim, marginLeft: 7 }}>
              <span style={{ whiteSpace: "nowrap" }}>{h.日付}／</span><span style={{ whiteSpace: "nowrap" }}>{h.城数}城・{h.万石}万石</span>{h.風雲 ? `／風雲・${h.風雲}` : h.見物 ? "／見物" : ""}
            </span>
            {日時 && <span style={{ color: U.dim, fontSize: 10.5, marginLeft: 7 }}>{日時}</span>}
          </button>
          <button className="btn" style={{ padding: "6px 8px", fontSize: 11 }}
            title="この枠の記録を消す"
            onClick={() => { if (window.confirm(`${枠.名}（${h.家}・${h.日付}）を消します。よろしいですか。`)) onErase(枠.key); }}>消</button>
        </>
      ) : (
        <span style={{ flex: 1, fontSize: 12, color: U.dim, padding: "7px 0" }}>空き</span>
      )}
    </div>
  );
}

export function Title({ saves, onStart, onLoad, onErase, onExport, onImport, onKassen, onFuun }) {
  const [遊び方, set遊び方] = useState(false);
  const 控え口 = useRef(null);
  const 在る = (saves || []).filter((w) => w.d);
  const 最新 = 在る.length
    ? 在る.reduce((a, w) => ((w.d.at || 0) > (a.d.at || 0) ? w : a), 在る[0]) : null;
  /* 中身は上下の余白（margin: auto）で真ん中に寄せる。

     もとは外枠を上下中央寄せ（justify-content: center）にしていた。携帯を横に持つと
     中身が画面より高くなり、上にはみ出した分は送っても戻らない。「続きから」と
     「新しくはじめる」が画面の外に出て押せなかった（844×390 で上へ百四点）。
     余白で寄せれば、余るときは真ん中に、足りぬときは上から並んで送れる。
     地の色は外枠に塗る。送っても画面の地は動かない。 */
  return (
    <div className="sp" style={{ height: "100dvh", alignItems: "center", position: "relative", overflow: "auto",
      background: "linear-gradient(#CFE0EA 0%, #DDE6CC 42%, #C6D5A8 100%)" }}>
      <div style={{ position: "relative", textAlign: "center", padding: "24px 0", margin: "auto 0" }}>
        {/* 題（GDD 1.1）。絵の題字が来たので置き換えた。
            横に組むときは題字を使う、という決まりに従う。印章と副題は題字の中に
            入っているので、ここで字を重ねる必要はない。
            幅は四百六十まで。それより狭い画面では画面なりに縮む。 */}
        <img src={絵にする(題字)} alt="センゴク盤" width="460"
          style={{ width: "min(460px, 92vw)", height: "auto", display: "block", margin: "0 auto" }} />
        <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 9, width: 360, maxWidth: "92vw" }}>
          {最新 && (
            <button className="btn dark" style={{ padding: "13px" }} onClick={() => onLoad(最新.key)}>
              続きから（{最新.名}・{日付(最新.d.state)}・
              {(FACTIONS[最新.d.state.player] || {}).name}{最新.d.state.風雲 ? "・風雲" : ""}）
            </button>
          )}
          {/* 遊び方は三つ（遊ぶ人の申し出：「キャンペーンモード 風雲モード 合戦モード でいきましょうか」）。
              キャンペーンは大名として国を治める。風雲は一人の侍（はじめは足軽）として仕える（hitori/fuun.js）。
              合戦は国を治めずに、決まった一戦だけを遊ぶ（GDD 8.9）。 */}
          <button className={`btn ${最新 ? "" : "dark"}`} style={{ padding: "13px" }} onClick={onStart}>
            キャンペーンモード
          </button>
          <button className="btn" style={{ padding: "13px" }} onClick={onFuun}>
            風雲モード
          </button>
          <button className="btn" style={{ padding: "13px" }} onClick={onKassen}>
            合戦モード（関ヶ原・長篠）
          </button>
          {/* 初めて開いた人が、まず読めるように。遊びの中からも同じものが開ける。 */}
          <button className="btn" style={{ padding: "11px" }} onClick={() => set遊び方(true)}>遊び方を読む</button>
          {在る.some((w) => w.自動) && (
            <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7, textAlign: "left", marginTop: -3 }}>
              新しく始めると、いま「自動」にある盤は空いている枠へ移して取っておきます。
            </div>
          )}
          {/* 音の入切と音量（GDD 15.4）。ここで決めたものは、次に開いたときも保たれる。
              本編では画面の右下に浮かせて置いたので、狭い画面では記録の欄と版の表示に
              重なっていた（遊ぶ側の報せ）。中身の並びに入れて、重ならないようにする */}
          <div style={{ marginTop: 2 }}>
            <音の欄 小さく />
          </div>

          <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 6, textAlign: "left" }}>
            記録所　（押せばその盤から始まります）
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {(saves || []).map((w) => (
              <記録の札 key={w.key} 枠={w} onLoad={onLoad} onErase={onErase} />
            ))}
          </div>
          <div style={{ fontSize: 10.5, color: U.dim, lineHeight: 1.7, textAlign: "left" }}>
            「自動」は、月を送るたび（キャンペーンは十日ごと）に勝手に上書きされます。取っておきたい盤は、
            遊びの中の「記録」から一〜五のどれかへ収めてください。
          </div>

          {/* 控えの出し入れ。
              ブラウザの記憶は履歴を消せば一緒に消える。控えを手元に取っておけば、
              消えても戻せるうえ、別の端末へも移せる。 */}
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            {最新 && (
              <button className="btn" style={{ padding: "9px", fontSize: 12, flex: 1 }}
                onClick={() => onExport(最新.key)}>控えを書き出す</button>
            )}
            <button className="btn" style={{ padding: "9px", fontSize: 12, flex: 1 }}
              onClick={() => 控え口.current && 控え口.current.click()}>控えから戻す</button>
          </div>
          <input ref={控え口} type="file" accept="application/json,.json" style={{ display: "none" }}
            onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) onImport(f); }} />
        </div>
      </div>
      {/* 書き出した日時を出す。ネットに置いたものが古いままか、
          新しく上げ直したものかを、この一行で見分けられる。
          画面の左下に置く。中身の後ろに並べるので、中身が画面より高いときは
          送った先の終わりに出る（中身に重ならない） */}
      <div style={{ alignSelf: "flex-start", flex: "0 0 auto", margin: "0 20px 16px", fontSize: 11, color: U.dim, textAlign: "left" }}>
        ver.0.2.0
        {typeof window !== "undefined" && window.__BUILD__ ? `　書き出し ${window.__BUILD__}` : ""}
      </div>
      {遊び方 && <Manual onClose={() => set遊び方(false)} />}
    </div>
  );
}
