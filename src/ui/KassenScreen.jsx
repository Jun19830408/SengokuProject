import React, { useEffect, useRef, useState } from "react";
import { 場面を選ぶ } from "../audio/oto.js";
import { BattleScreen } from "./BattleScreen.jsx";
import { 合戦一覧, 合戦を仕立てる, 合戦を控える, 合戦を戻す, 合戦を畳む, 合戦の結び, 控えの鍵, 続けられる控えか } from "../battle/kassen.js";
import { 実の出典 } from "../battle/jitsu/ba.js";
import { 置き場 } from "../save/store.js";
import { U, fmt } from "../core/util.js";
import { corpsMen } from "../battle/corps.js";

/* ==========================================================================
   合戦（GDD 8.9）

   キャンペーンとは別の遊び方である。国も月も暦も無く、決まった一戦だけを
   戦う。記録は残さない――ただし、うっかり頁を閉じたときのために控えを
   ひとつだけ取っておき、次に開いたときはそこから続けられる。
   新しい合戦を始めれば、その控えは消える。
   ========================================================================== */

/* 旗の説（名・将・兵・詞）、日付、隊数、旗の名と色は資料（data/sekigahara.js・data/nagashino.js の 筋書き）が持つ。
   一戦を足すときは資料と battle/kassen.js の 手配 を足せばよく、この画面は変えない。 */

export function KassenScreen({ land, onTitle }) {
  const [ctx, setCtx] = useState(null);
  const [控え, set控え] = useState(undefined);       // undefined＝まだ調べていない
  const [選び, set選び] = useState(合戦一覧[0].id);
  const [終, set終] = useState(null);
  const ctxRef = useRef(null);

  /* この画面を離れるときは、筋書きの野を畳む。畳まずに去ると、
     次に国を治めて合戦に入ったときまで関ヶ原の升目が残る。 */
  useEffect(() => () => { 合戦を畳む(); }, []);

  useEffect(() => {
    let 生きている = true;
    (async () => {
      try {
        const 文 = await 置き場().読む(控えの鍵);
        const 読 = 文 ? JSON.parse(文) : null;
        if (生きている) set控え(続けられる控えか(読) ? 読 : null);      // 盤が替わる前の控えは続けられない（battle/kassen.js 控えの版）
      } catch (e) { if (生きている) set控え(null); }
    })();
    return () => { 生きている = false; };
  }, []);

  const 控える = async () => {
    const c = ctxRef.current;
    if (!c || !c.b || c.b.phase === "over") return;
    try { await 置き場().書く(控えの鍵, JSON.stringify(合戦を控える(c.b))); } catch (e) { /* 置けぬなら諦める */ }
  };
  const 控えを消す = async () => { try { await 置き場().消す(控えの鍵); } catch (e) { /* なくてよい */ } };

  /* 頁を閉じるとき、そのときの盤を控える。 */
  useEffect(() => {
    const 閉じ際 = () => {
      const c = ctxRef.current;
      if (!c || !c.b || c.b.phase === "over") return;
      try { window.localStorage.setItem(控えの鍵, JSON.stringify(合戦を控える(c.b))); } catch (e) { /* 諦める */ }
    };
    window.addEventListener("pagehide", 閉じ際);
    window.addEventListener("beforeunload", 閉じ際);
    const 時 = setInterval(控える, 20000);
    return () => {
      window.removeEventListener("pagehide", 閉じ際);
      window.removeEventListener("beforeunload", 閉じ際);
      clearInterval(時);
    };
  }, []);

  /* 身分 … 一人働き（武将一人プレイ）の試し。"足軽"・"物頭" を渡せば、総大将としてでなく、その身分の
     一人として戦う（下知は身分で分ける：ui/BattleScreen.jsx の 身分）。省けばこれまでどおり総大将 */
  const 仕立てる = (r, 旗, 身分 = null) => {
    if (!r) return;
    const 旗ら = r.筋書き.旗ら || ["西", "東"];
    const 敵旗 = 旗ら.find((f) => f !== 旗) || 旗ら[0];
    const c = {
      b: r.b, 筋書き: r.筋書き, mode: "kassen", armyId: `kassen-${r.筋書き.id}-${旗}${身分 ? `-${身分}` : ""}`,
      一人: 身分 ? { 身分 } : null,
      playerIsAtk: (r.筋書き.寄せ手 || "東") === 旗,
      pName: `${旗}軍`, eName: `${敵旗}軍`,
      pColor: "#2F5D8C", eColor: "#B0483C",
      place: r.筋書き.所,
    };
    ctxRef.current = c; setCtx(c); set終(null);
    /* 合戦の曲（GDD 15.4）。城攻めの筋書きなら城攻めの曲。野の筋書き（関ヶ原）は大軍どうしの
       天下分け目なので、大合戦の曲（分け目「天下決戦」）を鳴らす。 */
    場面を選ぶ(r.筋書き && r.筋書き.城 ? "城攻め" : "分け目");
  };

  const 始める = async (旗, 身分 = null) => {
    await 控えを消す(); set控え(null);
    仕立てる(合戦を仕立てる(選び, 旗), 旗, 身分);
  };
  const 続きから = () => { if (控え) 仕立てる(合戦を戻す(控え), 控え.味方旗); };

  const 終わる = async (b) => {
    await 控えを消す(); set控え(null);
    set終({ 果: b.result, 旗: ctxRef.current ? ctxRef.current.pName : "",
      味方: b.corps.filter((c) => c.side === "P").reduce((a, c) => a + corpsMen(c), 0),
      敵: b.corps.filter((c) => c.side === "E").reduce((a, c) => a + corpsMen(c), 0),
      損: b.corps.filter((c) => c.side === "P").reduce((a, c) => a + c.loss["直属"] + c.loss["地域"], 0),
      筋: b.筋書き });
    ctxRef.current = null; setCtx(null); 合戦を畳む();
    場面を選ぶ(null);
  };

  if (ctx) return <BattleScreen key={ctx.armyId} ctx={ctx} land={land} onEnd={終わる} />;

  const k = 合戦一覧.find((x) => x.id === 選び) || 合戦一覧[0];
  return (
    <div className="sp" style={{ height: "100dvh", overflow: "auto", background: U.paper }}>
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "20px 16px 40px" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <h1 className="mn" style={{ fontSize: 26, margin: 0 }}>合戦</h1>
          <span style={{ fontSize: 12, color: U.dim }}>決まった一戦だけを戦う。一回で遊びきり、記録は残らない。</span>
        </div>

        {終 && (
          <div style={{ marginTop: 14, padding: "12px 14px", border: `1px solid ${U.line}`, borderRadius: 8,
            background: 終.果 === "P" ? "rgba(62,122,58,0.10)" : "rgba(176,72,60,0.10)" }}>
            <b className="mn" style={{ fontSize: 20, color: 終.果 === "P" ? "#3E7A3A" : "#B0483C" }}>
              {終.果 === "P" ? "勝利" : 終.果 === "日没" ? "日没・両軍撤収" : "敗北"}
            </b>
            <div style={{ fontSize: 12.5, color: U.dim, marginTop: 6, lineHeight: 1.9 }}>
              残兵 {fmt(終.味方)}／敵 {fmt(終.敵)}　損害 {fmt(終.損)}人<br />
              {合戦の結び(終.筋)}
            </div>
          </div>
        )}

        {控え && !終 && (
          <div style={{ marginTop: 14, padding: "12px 14px", border: `1px solid ${U.line}`, borderRadius: 8, background: "rgba(255,255,255,0.55)" }}>
            <div style={{ fontSize: 13, marginBottom: 8 }}>
              前に途中で閉じた一戦があります（{(合戦一覧.find((x) => x.id === 控え.id) || k).名}・{控え.味方旗}軍・{Math.round(控え.t / 60)}分ほど戦ったところ）。
            </div>
            <button className="btn dark" style={{ padding: "10px 16px" }} onClick={続きから}>続きから</button>
          </div>
        )}

        {合戦一覧.length > 1 && (
          <div style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
            {合戦一覧.map((x) => (
              <button key={x.id} className={`btn${x.id === k.id ? " dark" : ""}`} style={{ padding: "8px 14px" }}
                onClick={() => set選び(x.id)}>{x.名}</button>
            ))}
          </div>
        )}
        <div style={{ marginTop: 合戦一覧.length > 1 ? 10 : 18, padding: "14px 16px", border: `1px solid ${U.line}`, borderRadius: 8, background: "rgba(255,255,255,0.55)" }}>
          <div className="mn" style={{ fontSize: 21 }}>{k.名}</div>
          <div style={{ fontSize: 12, color: U.dim, marginTop: 2 }}>
            {k.日付文}　{k.所}　{k.隊数文}
          </div>
          <div style={{ fontSize: 13, lineHeight: 2.0, marginTop: 10 }}>{k.詞}</div>

          <div style={{ display: "flex", flexDirection: land ? "row" : "column", gap: 12, marginTop: 16 }}>
            {(k.旗ら || ["西", "東"]).map((旗, i) => (
              <div key={旗} style={{ flex: 1, border: `1px solid ${U.line2}`, borderRadius: 8, padding: "12px 13px",
                background: i === 0 ? "rgba(47,93,140,0.07)" : "rgba(176,72,60,0.07)" }}>
                <b className="mn" style={{ fontSize: 17 }}>{k.旗の説[旗].名}</b>
                <div style={{ fontSize: 11.5, color: U.dim, marginTop: 3 }}>{k.旗の説[旗].将}</div>
                <div style={{ fontSize: 11.5, color: U.dim }}>兵 {k.旗の説[旗].兵}</div>
                <div style={{ fontSize: 12.5, lineHeight: 1.95, marginTop: 8, minHeight: 96 }}>{k.旗の説[旗].詞}</div>
                <button className="btn dark" style={{ width: "100%", padding: 11, marginTop: 8 }}
                  onClick={() => 始める(旗)}>{k.旗の説[旗].名}で戦う</button>
                {/* 一人働き（武将一人プレイ）の試し。総大将でなく、足軽・物頭の一人として戦う */}
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                  {["足軽", "物頭"].map((身) => (
                    <button key={身} className="btn" style={{ flex: 1, padding: "8px 6px", fontSize: 12.5 }}
                      onClick={() => 始める(旗, 身)}>{身}として戦う<span style={{ display: "block", fontSize: 10.5, color: U.dim }}>一人働き・試し</span></button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.9, marginTop: 12 }}>
            選んだ側が<b style={{ color: "#2F5D8C" }}>青</b>、敵が<b style={{ color: "#B0483C" }}>赤</b>
            {k.布陣.some((d) => d.旗 === "黄") ? <>、去就の定まらぬ隊が<b style={{ color: "#B08A10" }}>黄</b>である。黄の隊は撃ちも撃たれもしない。
            条件が揃えば旗色が決まり、そこで初めて動き出す。</> : <>である。{k.柵 && k.柵.length ? "柵は結った側の兵だけが越えられる。寄せ手は虎口（切れ目）を突くか、取り付いて斬り壊すほかない。" : ""}</>}
          </div>
          {/* 実際の標高から起こした盤の、元のデータの出典（使う条件として示す） */}
          {k.元 && <div style={{ fontSize: 10, color: U.dim, lineHeight: 1.6, marginTop: 10, paddingTop: 8, borderTop: `1px solid ${U.line2}` }}>戦場の地形　{実の出典}</div>}
        </div>

        <button className="btn" style={{ marginTop: 18, padding: "10px 16px" }} onClick={onTitle}>題へ戻る</button>
      </div>
    </div>
  );
}
