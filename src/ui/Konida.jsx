/* 小荷駄の画面（GDD 7.3 / 9.2。キャンペーンだけ。決まりは govern/konida.js）
     小荷駄の段   … 囲みの帳に添える。双方の兵糧があとどれだけ持つかと、向かっている小荷駄、送る釦
     小荷駄を送る … 発つ城と積む量を選ぶ。着く日・護衛・運び賃・襲われるおそれのある城を、送る前に見せる
     小荷駄の帳   … 地図の「荷」の印を押すと開く。敵の小荷駄なら、襲う下知をここで出す（初めて襲えるようになった日には、
                    問いとして一度だけ開く） */
import React, { useMemo, useState } from "react";
import { relOf } from "../core/state.js";
import { 囲む軍は } from "../core/engun.js";
import { 城の保ち, 寄せ手の刻み } from "../core/kakomi.js";
import { 先の日付, 間の書き } from "../core/toki.js";
import { U, fmt } from "../core/util.js";
import { 固い囲みか, 奪う見込み, 小荷駄ら, 次に襲える城ら, 荷の刻み, 荷の月ら, 荷の米, 荷の運び賃, 荷を出せる城ら, 襲いに出せる兵,
  襲える将ら, 護衛の数, 遊ぶ人が襲える城ら, 道を襲える城ら } from "../govern/konida.js";
import { 外を押して閉じる } from "./panels.jsx";

const 赤 = "#B0483C";
const 城は = (g, id) => g.castles.find((c) => c.id === id);
const 家付き = (g, c) => `${c.name}（${g.factions[c.faction].name}）`;

export function 小荷駄の段({ g, 軍, 城, onOpen }) {
  const 荷ら = 小荷駄ら(g).filter((k) => k.城 === 城.id && k.家 === 軍.faction);
  return (
    <div style={{ fontSize: 11.5, color: U.dim, margin: "4px 0 8px", lineHeight: 1.7 }}>
      <b style={{ color: U.text }}>小荷駄</b>　兵糧は、こちらがあと{間の書き(g, 寄せ手の刻み(g, 軍))}、城があと{間の書き(g, 城の保ち(g, 城).刻)}持つ。
      足りなければ、味方の城から小荷駄で兵糧を運べる。
      {荷ら.map((k) => (
        <div key={k.id} style={{ color: U.text }}>
          {城は(g, k.出).name}から、兵糧{fmt(k.米)}石（護衛{k.護衛}人）が{先の日付(g, 荷の刻み(k))}に着く。
        </div>
      ))}
      <button className="btn sm" style={{ marginTop: 4 }} onClick={onOpen}>小荷駄を送る</button>
    </div>
  );
}

export function 小荷駄を送る({ g, sg, onClose, onGo }) {
  const 囲城 = 城は(g, sg.castleId), 軍 = g.armies.find((x) => x.id === sg.armyId);
  const 一月 = 荷の米(軍, 1), 手元 = (g.factions[g.player] || {}).gold || 0;
  /* 近い順に十二まで。おそれのある城は、道の初めから終わりまでを見て出す */
  const 城ら = useMemo(() => 荷を出せる城ら(g, g.player, sg.castleId, 一月).slice(0, 12)
    .map((v) => ({ ...v, 襲: 道を襲える城ら(g, g.player, sg.castleId, v.道) })), [g, sg.castleId, 一月]);
  const [元, set元] = useState(null), [月, set月] = useState(3);
  const 選 = 城ら.find((v) => v.城.id === 元) || 城ら[0];
  const 積める月 = (m) => !!選 && 荷の米(軍, m) <= 選.積める && 荷の運び賃(軍, m) <= 手元;
  const 使う月 = 積める月(月) ? 月 : [...荷の月ら].reverse().find(積める月) || 0;
  const 米 = 荷の米(軍, 使う月);
  return (
    <div className="modal" {...外を押して閉じる(onClose)}>
      <div className="card" style={{ maxWidth: 480 }}>
        <div className="mn" style={{ fontSize: 20, marginBottom: 4 }}>小荷駄を送る</div>
        <div style={{ fontSize: 12, color: U.dim, lineHeight: 1.8, marginBottom: 8 }}>
          {囲城.name}を囲む軍（{fmt(軍.men)}人・一月に{fmt(一月)}石を食う）へ、味方の城の蔵から兵糧を運ぶ。
        </div>
        {!選 ? (
          <div style={{ fontSize: 12.5, color: 赤, lineHeight: 1.8 }}>
            兵糧を出せる城がありません（囲む軍の一か月分より多い余りが蔵にあり、道の通じた城が要ります。留守の兵が半年食べる分は出しません）。
          </div>
        ) : (<>
          <div className="sec">発つ城</div>
          <div style={{ maxHeight: 200, overflowY: "auto" }}>
            {城ら.map((v) => (
              <button key={v.城.id} className={`btn sm ${v === 選 ? "on" : ""}`} onClick={() => set元(v.城.id)}
                style={{ display: "block", width: "100%", textAlign: "left", marginBottom: 4, lineHeight: 1.6 }}>
                {v.城.name}　{先の日付(g, v.刻)}に着く・{fmt(v.積める)}石まで
                <span style={{ display: "block", fontSize: 11, opacity: 0.85 }}>
                  {v.襲.length ? `襲われるおそれ：${v.襲.map((c) => c.name).join("・")}` : "道につながる敵の城は無い"}</span>
              </button>
            ))}
          </div>
          <div className="sec">積む量（囲む軍の何か月分か）</div>
          <div className="g3">
            {荷の月ら.map((m) => (
              <button key={m} className={`btn sm ${m === 使う月 ? "on" : ""}`} disabled={!積める月(m)} onClick={() => set月(m)}>{m}か月</button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 8 }}><span>荷</span>
            <span className="v">護衛{護衛の数(米)}人・兵糧{fmt(米)}石</span></div>
          <div className="row"><span>道のり</span>
            <span className="v">{先の日付(g, 1)}に発ち、{先の日付(g, 選.刻)}に着く</span></div>
          <div className="row"><span>運び賃</span>
            <span className="v">{fmt(荷の運び賃(軍, 使う月))}貫（手元 {fmt(Math.round(手元))}貫）</span></div>
          <div style={{ fontSize: 11.5, lineHeight: 1.8, margin: "8px 0", color: !使う月 || 選.襲.length ? 赤 : U.dim }}>
            {!使う月 ? `手元の金が足りず、いちばん少ない一か月分の運び賃（${fmt(荷の運び賃(軍, 1))}貫）も払えません。`
              : 選.襲.length ? `${選.襲.map((c) => 家付き(g, c)).join("・")}から襲われるおそれがあります。奪われた兵糧は`
              + (固い囲みか(sg) ? `、襲った城の蔵に入ります（付城を二つ築いてあるので、${囲城.name}へは運び込まれません）。`
                : `${囲城.name}へ運び込まれ、囲みが長引きます（付城を二つ築き上げれば、城へは入りません）。`)
              : "この道には、襲ってくる敵の城がつながっていません。途中で敵の軍に行き合えば、奪われます。"}
          </div>
        </>)}
        <div style={{ display: "flex", gap: 9 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>やめる</button>
          <button className="btn dark" style={{ flex: 1 }} disabled={!選 || !使う月}
            onClick={() => onGo({ 出: 選.城.id, 城: 囲城.id, 月: 使う月 })}>送る</button>
        </div>
      </div>
    </div>
  );
}

export function 小荷駄の帳({ g, 荷: k, 問い = false, onClose, on襲う }) {
  const 城ら = useMemo(() => (k ? 遊ぶ人が襲える城ら(g, k) : []), [g, k]);
  const [元, set元] = useState(null), [将id, set将] = useState(null);
  if (!k) return null;
  const 家 = g.factions[k.家], 囲城 = 城は(g, k.城), 軍 = 囲む軍は(g, 囲城), 我 = k.家 === g.player;
  const 固 = 固い囲みか(g.sieges.find((x) => x.castleId === k.城));
  const 襲城 = 城ら.find((c) => c.id === 元) || 城ら[0];
  const 将ら = 襲城 ? [...襲える将ら(g, 襲城)].sort((a, b) => b.valor + b.wit - a.valor - a.wit) : [];
  const 将 = 将ら.find((x) => x.id === 将id) || 将ら[0], 兵 = 襲城 ? 襲いに出せる兵(g, 襲城) : 0;
  const 下知済み = k.襲う && 城は(g, k.襲う.城), 下知の将 = 下知済み && g.generals.find((x) => x.id === k.襲う.将);
  const 危 = 我 ? 道を襲える城ら(g, k.家, k.城, k.path).filter((c) => !(k.済 || []).includes(c.id)) : [], 迫る = 我 ? 次に襲える城ら(g, k) : [];
  return (
    <div className="modal" {...(問い ? { onMouseDown: (e) => e.stopPropagation(), onMouseUp: (e) => e.stopPropagation() } : 外を押して閉じる(onClose))}>
      <div className="card" style={{ maxWidth: 480 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 8 }}>
          <span className="pill" style={{ background: 家.color || "#666" }}>{家.name}</span>
          <div className="mn" style={{ fontSize: 20 }}>{問い ? "敵の小荷駄を襲いますか" : "小荷駄"}</div>
          {!我 && <span className="pill" style={{ background: "#4A6E8A" }}>{relOf(g, g.player, k.家).state}</span>}
        </div>
        <div className="row"><span>荷</span><span className="v">護衛{k.護衛}人・兵糧{fmt(k.米)}石</span></div>
        <div className="row"><span>発った城</span><span className="v">{(城は(g, k.出) || {}).name || "—"}</span></div>
        <div className="row"><span>届け先</span>
          <span className="v" style={{ textAlign: "right" }}>{囲城.name}を囲む{軍 ? `${g.factions[軍.faction].name}の軍` : "軍"}</span></div>
        <div className="row"><span>着く日</span>
          <span className="v">{k.支度 > 0 ? `支度中。${先の日付(g, k.支度)}に発ち、` : ""}{先の日付(g, 荷の刻み(k))}</span></div>
        {我 && (
          <div style={{ fontSize: 11.5, lineHeight: 1.8, margin: "8px 0", color: 危.length ? 赤 : U.dim }}>
            {危.length ? `${危.map((c) => 家付き(g, c)).join("・")}から襲われるおそれがあります${迫る.length ? `（次の十日は${迫る.map((c) => c.name).join("・")}）` : ""}。`
              : "この先の道には、襲ってくる敵の城がつながっていません。"}
          </div>
        )}
        {下知済み && (
          <div style={{ fontSize: 12.5, lineHeight: 1.8, margin: "8px 0" }}>
            {下知済み.name}の{下知の将 ? 下知の将.name : "将"}に、この小荷駄を襲うよう下知してあります。次の十日のうちに襲います。
          </div>
        )}
        {!下知済み && 襲城 && 将 && (<>
          <div className="sec">襲う城</div>
          <div className="g2">
            {城ら.map((c) => (
              <button key={c.id} className={`btn sm ${c === 襲城 ? "on" : ""}`} onClick={() => { set元(c.id); set将(null); }}>
                {c.name}　兵{fmt(襲いに出せる兵(g, c))}人</button>
            ))}
          </div>
          <div className="sec">率いる将</div>
          <div className="g2" style={{ maxHeight: 170, overflowY: "auto" }}>
            {将ら.map((x) => (
              <button key={x.id} className={`btn sm ${x === 将 ? "on" : ""}`} onClick={() => set将(x.id)}>
                {x.name}<span style={{ fontSize: 11, opacity: 0.85 }}>　武{x.valor}・知{x.wit}</span></button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 8 }}><span>奪える見込み</span>
            <span className="v">{Math.round(奪う見込み(将, 兵, k.護衛) * 100)}％</span></div>
          <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.8, margin: "6px 0 8px" }}>
            次の十日のうちに襲い、済めば城へ戻ります。奪った兵糧は{固
              ? `${襲城.name}の蔵に入れます（付城に阻まれて、${囲城.name}へは運び込めません）` : `${囲城.name}へ運び込みます`}。
          </div>
        </>)}
        <div style={{ display: "flex", gap: 9 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>{問い ? "見送る" : "閉じる"}</button>
          {!下知済み && 襲城 && 将 && (
            <button className="btn dark" style={{ flex: 1 }} onClick={() => on襲う(k.id, 襲城.id, 将.id)}>襲う</button>
          )}
        </div>
      </div>
    </div>
  );
}
