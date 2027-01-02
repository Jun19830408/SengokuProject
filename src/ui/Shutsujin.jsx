import React, { useState, useRef, useEffect } from "react";
import { corpsMen } from "../battle/corps.js";
import { 委ねて進める, 委ねて続くか, 日の名 } from "../battle/engine.js";
import { U } from "../core/util.js";
import { inOwnZone } from "../battle/draw.js";
import { 盤を写す, 縄張りを替えて } from "../battle/castleMap.js";
import { 結えるか, 結える長さ, 結った長さ, 柵の費え, 一歩の費え, 隊の前に結う } from "../battle/saku.js";
import { 献じ手を選ぶ, 献言 } from "../battle/kengen.js";

/* 持ち場を解く（GDD 12.6）。合戦画面のそれと同じ。
   手ずから動かした隊を委任に戻すとき、元の持ち場へ戻らせる筋はない。 */
const 持ち場を解く = (c) => { if (c && c.手離れ) { c.持ち場 = null; c.手離れ = false; } };

/* 出陣前の問い（GDD 8.5 / 13.2）。

   合戦に入る前に、自ら采を執るか諸将に委ねるかを決める。委ねれば絵を描かずに
   決着まで進む――BattleScreen の「委ねる」と同じ仕組みである。

   遊ぶ側の申し出は「自ら指揮を取らなければ敗戦の可能性が何パーセントくらい
   あるのかを確認できて、完全委任によるのか自ら指揮するのか選べるようにしたい」
   であった。

   見込みは、別の算段を立てるのではなく、盤をそのまま写して何度か走らせて数える。
   勝敗を占う式を別に拵えれば、それは必ず盤とずれる。実際に委ねたとき動く、
   その仕組みで確かめるのが筋である。

   ただし一戦ぶん走らせるのは安くない。見込みは押したときだけ立てる。

   数えた見込みは、はじめ「何％の見込みで敗れる」と出していた。いまは、参陣した将のうち知略のいちばん高い者（大名を
   除く）の献言として出す（battle/kengen.js）。ためした数と残る兵は、その下に小さく添える。 */

/* 歩幅は、実際に委ねたときと同じものを使う（BattleScreen の 委ねる歩幅）。

   はじめは見込みだけ粗く回して速くしようとした。ところが同じ四十の種で刻みだけ
   変えて測ると、五分の戦の勝率が
     刻み〇.〇五 … 三割八分（一戦 四.二秒）
     刻み〇.一二 … 四割三分（一戦 一.九秒）
     刻み〇.二五 … 五割五分（一戦 〇.八秒）
     刻み〇.五　 … 五割七分（一戦 〇.四五秒）
   と、粗いほど受け手に甘く出た。見込みが本番とずれては、見込みの用をなさない。
   占うものと同じ歩幅で占う。

   城攻めは三日まで続き、一戦が千秒を超える。〇.一秒で刻んでも、落ちる割合・損・かかる刻は〇.〇五秒のときと変わらなかった
   （三倍で寄せた二十戦を同じ種で比べた）ので、〇.一秒で進めて待つ間を半ばにする */
const 委ねる歩幅 = (b) => (b.corps.length > 40 ? 0.25 : b.corps.length > 24 ? 0.12 : b.map ? 0.1 : 0.05);
const 見込みの回数 = 5;

/* g … 武将の帳（献言する将を選ぶ）　onKomoru … 遊ぶ側の城に寄せられた野戦で、打って出ずに籠る（籠れない戦では null） */
export function 出陣前の問い({ ctx, onSelf, onDelegate, onKomoru = null, 出典 = null, g = null }) {
  const b = ctx.b;
  const [見, set見] = useState(null);          // { 済, 負, 分, 囲, 我残, 敵残, 我, 敵, 回 }　我・敵 … たずねたときの兵　回 … たずねた回
  const 回Ref = useRef(0), [手] = useState(() => 献じ手を選ぶ(b, g));
  const [立て中, set立て中] = useState(false);
  const [委ね中, set委ね中] = useState(null);  // 委ねた戦を進めているあいだの、いまの日の名（野戦は空の文字）
  const 止めRef = useRef(false), 委ねRef = useRef(false);
  useEffect(() => () => { 止めRef.current = true; }, []);

  const 兵 = (side) => b.corps.filter((c) => c.side === side && !c.dead && !c.destroyed)
    .reduce((a, c) => a + corpsMen(c), 0);
  const 隊 = (side) => b.corps.filter((c) => c.side === side && !c.dead && !c.destroyed).length;
  const 我兵 = Math.round(兵("P")), 敵兵 = Math.round(兵("E"));

  /* 委ねた形で走らせる盤を一つ拵える。写しなので、元の盤には触れない。 */
  const 写しを立てる = () => {
    const b2 = 盤を写す(b);
    for (const c of b2.corps) if (c.side === "P") { c.auto = true; 持ち場を解く(c); }
    b2.委ねた = true;
    if (b2.phase === "deploy") b2.phase = "fight";
    return b2;
  };
  const 残り = (b2, sd) => b2.corps.filter((c) => c.side === sd && !c.dead && !c.destroyed)
    .reduce((a, c) => a + corpsMen(c), 0);

  /* 一戦ぶんは四秒ほど掛かる。一息に回すと頁が固まるので、
     二十四ミリ秒ずつ進めては手を離す（委ねた戦の進め方と同じ段取りである）。 */
  const 見込みを立てる = () => {
    if (立て中) return;
    set立て中(true);
    const 集 = { 済: 0, 負: 0, 分: 0, 囲: 0, 我残: 0, 敵残: 0, 我: 我兵, 敵: 敵兵, 回: ++回Ref.current };
    set見({ ...集 });
    let b2 = 写しを立てる(), 歩 = 委ねる歩幅(b2);
    const 一区切り = () => {
      if (止めRef.current || 委ねRef.current) return;
      const t0 = Date.now();
      縄張りを替えて(b2.map, () => { while (委ねて続くか(b2) && Date.now() - t0 < 24) 委ねて進める(b2, 歩, { 写し: true }); });
      if (委ねて続くか(b2)) { setTimeout(一区切り, 0); return; }
      集.済++;
      if (b2.兵糧攻めへ) 集.囲++;
      if (b2.result === "E") 集.負++;
      else if (b2.result !== "P") 集.分++;
      集.我残 += 残り(b2, "P"); 集.敵残 += 残り(b2, "E");
      set見({ ...集 });
      if (集.済 < 見込みの回数) {
        b2 = 写しを立てる(); 歩 = 委ねる歩幅(b2);
        setTimeout(一区切り, 0);
      } else set立て中(false);
    };
    setTimeout(一区切り, 0);
  };

  /* 柵の用意（battle/saku.js 金で結う）。遊ぶ人の申し出：「合戦前に金銭を使って開戦前に設置できるように工夫して
     導入してください」。ここで隊の前にまとめて結わせておけば、諸将に委ねる戦でも柵が立つ。自ら采を執るなら、
     布陣の画面で足し引きできる。籠城は隊が門ごとに散るので、布陣の画面で一筋ずつ結う */
  const 柵を出す = !!b.柵の銭 && 結えるか(b, "P");
  const [柵の割, set柵の割] = useState(0);
  const 柵を用意する = (割) => {
    if (立て中 || 委ね中 != null) return;
    隊の前に結う(b, { 割, 結い直す: true, 許す: (x, y) => inOwnZone(b, x, y) });
    set柵の割(割); set見(null);                    // 見込みは立て直し
  };
  /* 諸将に委ねる。城攻めは三日まで続くので、見込みと同じく二十四ミリ秒ずつ進めては手を離す（もとは一息に回しており、
     長い城攻めでは頁が固まった）。立てかけの見込みは、ここでやめる */
  const 委ねる = () => {
    if (委ねRef.current) return;
    委ねRef.current = true;
    const b2 = b, 日 = () => (ctx.mode === "castle" && b2.日数 ? 日の名(b2.日 || 1) : "");
    for (const c of b2.corps) if (c.side === "P") { c.auto = true; 持ち場を解く(c); }
    b2.委ねた = true;
    if (b2.phase === "deploy") b2.phase = "fight";
    const 歩 = 委ねる歩幅(b2);
    set委ね中(日());
    if (立て中) { set立て中(false); set見((v) => (v && v.済 > 0 ? v : null)); }
    const 一区切り = () => {
      if (止めRef.current) return;
      const t0 = Date.now();
      while (委ねて続くか(b2) && Date.now() - t0 < 24) 委ねて進める(b2, 歩);
      if (委ねて続くか(b2)) { set委ね中(日()); setTimeout(一区切り, 0); return; }
      onDelegate(b2);
    };
    setTimeout(一区切り, 0);
  };
  const 塞ぐ = 立て中 || 委ね中 != null, 城攻め = ctx.mode === "castle", 攻める側 = b.attacker === "P";

  const 行 = (名, 値, 色) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
      <span style={{ fontSize: 12, color: U.dim }}>{名}</span>
      <span className="num" style={{ fontSize: 13, color: 色 || U.ink }}>{値}</span>
    </div>
  );

  return (
    <div className="modal">
      <div className="card" style={{ maxWidth: 440 }}>
        <div className="mn" style={{ fontSize: 20 }}>{ctx.古戦場 || ctx.place || "合戦"}</div>
        {ctx.古戦場 && <div style={{ fontSize: 11.5, color: U.dim }}>{ctx.街道の両端.join("と")}を結ぶ街道</div>}
        <div style={{ margin: "10px 0 12px" }}>
          {行(`${ctx.pName}（自軍）`, `${我兵.toLocaleString()}人・${隊("P")}隊`, ctx.pColor)}
          {行(`${ctx.eName}`, `${敵兵.toLocaleString()}人・${隊("E")}隊`, ctx.eColor)}
          {行("兵の比", `${(我兵 / Math.max(1, 敵兵)).toFixed(2)} 対 1`)}
        </div>
        <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, marginBottom: 10 }}>
          自ら采を執れば、隊ごとに下知を出して戦える。諸将に委ねれば、絵を描かずに
          決着まで進む。委ねた戦も、手ずから戦う戦と同じ理屈で決まる。
        </div>
        {柵を出す && (() => {
          const 限 = 結える長さ(b, "P"), 済 = Math.round(結った長さ(b.柵, "P"));
          return (
            <div style={{ border: `1px solid ${U.line}`, borderRadius: 4, padding: "8px 10px", marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 5 }}>
                <span>柵の用意</span>
                <span className="num" style={{ color: U.dim, fontSize: 11.5 }}>蔵 {b.柵の銭.蔵.toLocaleString()}貫</span>
              </div>
              {ctx.mode === "castle" ? null : 限 < 12
                ? <div style={{ fontSize: 11.5, color: U.dim }}>兵か金が足りず、柵は結えない。</div>
                : <div className="柵の割" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 5, marginBottom: 5 }}>
                  {[[0, "結わない"], [0.5, "半分"], [1, "いっぱい"]].map(([割, 名]) => (
                    <button key={名} className={`btn sm ${柵の割 === 割 ? "on" : ""}`} disabled={塞ぐ} onClick={() => 柵を用意する(割)}>
                      {名}{割 > 0 && <span className="num" style={{ display: "block", fontSize: 10.5, opacity: 0.75 }}>{Math.ceil(Math.floor(限 * 割) * 一歩の費え)}貫まで</span>}
                    </button>
                  ))}
                </div>}
              <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7 }}>
                {ctx.mode === "castle"
                  ? `籠城の柵は、自ら采を執って布陣の画面で一筋ずつ結う（一歩${一歩の費え}貫、${限}歩まで）。`
                  : <>{済 > 0 ? <b style={{ color: U.text }}>隊の前に{済}歩、費え{柵の費え(b)}貫。</b> : null}
                    柵は敵の足と突撃を止める。委ねた隊は柵の後ろに並んで待ち受ける。自ら采を執れば、布陣の画面で足し引きできる。費えは開戦で決まる。</>}
              </div>
            </div>
          );
        })()}
        {見 && (() => {
          const 勝 = 見.済 - 見.負 - (城攻め && !攻める側 ? 0 : 見.分), 出た = 見.済 >= 見込みの回数, 人 = (v) => Math.round(v / 見.済).toLocaleString();
          const 申 = 出た ? 献言({ 手, 場: 城攻め ? (攻める側 ? "攻" : "守") : "野", 勝, 済: 見.済, 囲: 見.囲,
            残: 見.我残 / 見.済 / Math.max(1, 見.我), 比: 見.我 / Math.max(1, 見.敵), 種: [ctx.armyId, ctx.castleId, ctx.place, 見.我, 見.敵, 見.回].join("・") }) : null;
          return (
            <div className="献言" style={{ border: `1px solid ${U.line}`, borderLeft: `3px solid ${!申 ? U.line : 申.段 >= 4 ? "#3E7A3A" : 申.段 <= 1 ? "#B0483C" : "#C89A3A"}`,
              borderRadius: 4, padding: "8px 10px 8px 12px", marginBottom: 10 }}>
              <div style={{ fontSize: 12, color: U.dim }}><b style={{ color: U.text }}>{手.名}</b>{手.知略 != null && <span className="num">（知略{手.知略}）</span>}の献言</div>
              <div className="mn" style={{ fontSize: 15, lineHeight: 1.75, margin: "3px 0 5px", color: 申 ? U.ink : U.dim }}>
                {申 ? `「${申.言}」` : 立て中 ? "「双方の備えを見比べておりまする。いましばらく。」" : "「まだ、見極めがついておりませぬ。」"}
              </div>
              {見.済 > 0 && (
                <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7 }}>
                  諸将に委ねる合戦を{見.済}回ためして、{城攻め
                    ? 攻める側 ? `落とせたのは${勝}回${見.囲 ? `（${見.囲}回は兵糧攻めに移る）` : ""}。` : `守りきったのは${勝}回。`
                    : `${勝}勝${見.負}敗${見.分 ? `${見.分}分け` : ""}。`}
                  残る兵は、味方およそ{人(見.我残)}人／敵およそ{人(見.敵残)}人。
                </div>
              )}
            </div>
          );
        })()}
        <button className="btn" style={{ width: "100%", marginBottom: 6, padding: "10px 12px" }}
          onClick={見込みを立てる} disabled={塞ぐ}>
          <span style={{ fontSize: 13 }}>
            {立て中 ? `${手.名}が思案している…（${見 ? 見.済 : 0}／${見込みの回数}）`
              : 見 ? "もう一度たずねる" : `${手.名}の献言を聞く`}
          </span>
        </button>
        <button className="btn" style={{ width: "100%", marginBottom: 6, padding: "11px 12px" }}
          onClick={onSelf} disabled={委ね中 != null}>
          <span className="mn" style={{ fontSize: 15 }}>自ら采を執る</span>
        </button>
        <button className="btn" style={{ width: "100%", padding: "11px 12px" }} onClick={委ねる} disabled={委ね中 != null}>
          <span className="mn" style={{ fontSize: 15 }}>{委ね中 != null ? "委ねている…" : "諸将に委ねる"}</span>
          <span style={{ fontSize: 11, color: U.dim, marginLeft: 8 }}>{委ね中 ? `（${委ね中}）` : 委ね中 == null ? "（決着まで進む）" : ""}</span>
        </button>
        {onKomoru && (
          <button className="btn 城に籠る" style={{ width: "100%", marginTop: 6, padding: "11px 12px" }} onClick={onKomoru} disabled={委ね中 != null}>
            <span className="mn" style={{ fontSize: 15 }}>城に籠る</span>
            <span style={{ fontSize: 11, color: U.dim, marginLeft: 8 }}>（野戦をせず、囲みを受けて援軍を待つ）</span>
          </button>
        )}
        {/* 実際の標高から起こした戦場の、元のデータの出典（使う条件として示す） */}
        {出典 && <div className="戦場の出典" style={{ fontSize: 10, color: U.dim, lineHeight: 1.6, marginTop: 10, paddingTop: 8, borderTop: `1px solid ${U.line2}` }}>戦場の地形　{出典}</div>}
      </div>
    </div>
  );
}
