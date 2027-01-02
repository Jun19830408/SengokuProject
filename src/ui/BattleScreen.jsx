import { 木立を焼く } from "../battle/mori.js";
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { MAP, axisOf, fromUV, gateReachable, inLayer, 本丸への道, 出城が保つ, 出城の内か, 押した門, 押せる門, 攻め口を割り振る } from "../battle/castleMap.js";
import { corpsMen, detachOptions, issueOrder, makeDetachment, 守れる所, 任の名, 転回させる, moveToGate, notify, outOfCommand, placeSquads, recallDetachment, reformTime, returnToGate, sallyOut, 手綱を取り戻す, 狙いの組, 狙う所, 門へ向かわせる, 城の中を動かす, 陸に置く } from "../battle/corps.js";
import { drawBattle, drawCastleBuildings, drawCastleTerrain, drawFieldTerrain, inOwnZone, 跡を焼き足す } from "../battle/draw.js";
import { 結えるか, 結える長さ, 結った長さ, 結える地か, 柵を足す, 柵の線を外す, 柵を整える, 柵の費え, 柵を締める, 一歩の費え, 隊の前に結う } from "../battle/saku.js";
import { 野の川筋, 新絵か, 野を焼く, 城の地を焼く, 新絵の寄り限り, 新絵の画布上限, 城の画布上限, 城の地の画布上限, 城山の形 } from "../battle/shinga.js";
import { 立体の札を捨てる } from "../battle/rittai_fuda.js";
import { stepBattle, 夜を明かす, 兵糧攻めに移る, 寄せ手の夜の思案, 今の刻, 日の名, 兵糧の日, 引き鉦を打つ, この日の損, 囲みの方の名 } from "../battle/engine.js";
import { 計略を仕掛ける, 計略の見込み, 計略の減り, 仕掛け手, 仕掛けた, 内応の者 } from "../battle/keiryaku.js";
import { 鼓舞する, 鼓舞の残り, 鼓舞の見込み, 鼓舞の割, 鼓舞の大将か, 近くにも届くか, 鼓舞の回数 } from "../battle/kobu.js";
import { 平らな盤にする, 真ん中に据える, 縦の縮み, 盤へ戻す, 斜めに焼く, 斜めに写す, 高さ図があるか, 視点を読む, 視点を替える as 斜めを替える, 斜め, 向きを据える, 視, 視から盤, 視の寸, 区の高さ図を外す, 今の面, 面を据える } from "../battle/naname.js";
import { ARM_STATS, BASE, FIELD, FORESTS, MARSH, MOUNTAINS, HILLS, RIVER, TERRAIN, VILLAGES, WEATHER, WOODS, fieldScale, passable, terrainAt, 実の場, 野の足 } from "../battle/field.js";
/* 実際の土地の合戦（関ヶ原・長篠）の遠近のある眺めと、その支度のあいだの平らな地図 */
import { 遠近を作る } from "../battle/jitsu/enkin.js";
import { 実の地図を描く } from "../battle/jitsu/hira.js";
import { 足もとを作る } from "../battle/jitsu/ashimoto.js";
import { U, clamp, fmt } from "../core/util.js";
import { FormationPicker } from "./panels.jsx";
import { 二本の指, 捻り始め, 捻りを読む, 捻った向き, 地を指へ, 向きを正す, 次の四方, 手前の方角, 四方の捻り } from "./hineri.js";
import { 伏せ場を探す, 伏兵に置ける, 伏兵の策士, 退かせる, 内応させる, 内応の門を開く } from "../battle/corps.js";
import { 合戦の問いに答える, 指図の縛り, 筋書きの覚え } from "../battle/kassen.js";
import { 朝の受け持ちを決める } from "../battle/defense.js";
import { 要所を探る } from "../battle/kaname.js";
import { 縦列中 } from "../battle/juretsu.js";
/* 合戦の効果音（効果音取り込みの手引き「三」）。理からは鳴らさず、ここから鳴らす */
import { 効果を鳴らす, 兵の音を掛ける, 効果を止める, 音の列を鳴らす, 下知の音, 陣形の音, 地の名, 一人ずつの先の隊, 終わりの締め } from "./senoto.js";
/* 一人働き（武将一人プレイ）のつなぎ。いまは撮る道具・試しの覗き口（window.__一人働き）を据えるだけ */
import "../hitori/tsunagi.js";
/* 一人働きの背中越しの視点（試し）。左下の釦で、盤の代わりに与平の背中越しに描く。与平は自分で動かす
   （札と釦は hitori/SenakaFuda.jsx。与平の動きと突き合いは hitori/senaka.js） */
import { 背中を始める, 背中を描く, 与平の今, 背中の速さ, 与平の組を選ぶ, 寄った所の組, 歩の尺, 寄りで動ける境 } from "../hitori/senaka.js";
import SenakaFuda from "../hitori/SenakaFuda.jsx";
import { 手勢を組む } from "../hitori/tezei.js";
import { 組を組む, 組を出す, 組を出せるか, 組の兵, 組をみな納める } from "../hitori/kumishita.js";
import { 軍議を開けるか, 軍議を決める, 軍議の持ち場, 持ち場の並び, 軍議の策, 策の見込み, 策の所, 策の功 } from "../hitori/gungi.js";
/* 軍議の作戦（野戦の、はじめの動き。battle/sakusen.js） */
import { 軍議の野か, 作戦の表, 選べる作戦, 作戦を決める, 作戦をやめる, 作戦を選ばせる, 任せて始める, 大将の隊, 作戦の隊ら, 伏せる隊ら, 外へ出る隊ら, 伏兵を動かした, 作戦の絵 } from "../battle/sakusen.js";
import { 作戦の行ら, 選びの釦ら } from "./GungiMado.jsx";

/* 早送り（GDD 8.1・9.3）。

   野戦の盤を一.五倍に広げ、城攻めには城のまわりに野を敷いたので、寄せ合うまでの
   道のりが長い。行軍そのものも見どころなので、速さは遊ぶ側が選ぶ（自ずから
   速めはしない）。速さの釦に「早送り」（通常の四倍）を足す。
   速い刻みは一コマに何度かに割って踏む。一歩の大きさ（通常で〇.〇三秒まで）は
   変わらないので、隊の動きや当たりの理は通常と同じである。 */
export const 早送りの速さ = 2.4;
const 一歩の上限 = 0.6;                            // 一歩で進める速さ（通常）

/* --------------------------------------------------------------- 合戦画面 */
export function BattleScreen({ ctx, land, onEnd }) {
  const canvasRef = useRef(null), terrainRef = useRef(null), bRef = useRef(ctx.b), wrapRef = useRef(null);
  const 城Ref = useRef(null), 焼きRef = useRef(null);
  /* 斜めの眺め（battle/naname.js）。地を焼き直すたびに版を上げ、斜めの地を焼き直す */
  const 地版Ref = useRef(0), 斜め地Ref = useRef(null);
  const 城版Ref = useRef(0), 斜め城Ref = useRef(null), 斜め木Ref = useRef(null);   // 城に立つもの（石垣・門・櫓）の斜めの写し
  /* 城攻めの広い盤（GDD 9.3）。城のまわり（区）の地は別の画布に細かく焼き、野の画布の
     上に重ねる。斜めに焼くときに切り立った面の肌を取り違えぬよう、野と区の面をそれぞれ控える */
  const 区Ref = useRef(null), 斜め区Ref = useRef(null), 野の面Ref = useRef(null), 区の面Ref = useRef(null);
  const [視点, set視点] = useState(() => 視点を読む());
  /* 盤の向き（naname.js 向き）。九十度ずつ回して、山の向こう側も見えるようにする。遠近のある眺めでは、
     二本の指で捻ればどの角へも回る（ui/hineri.js）ので、向きRef は四方のあいだの値も取る。
     合戦ごとに南からの眺めで始める。
     useRef(向きを据える(0, …)) と書くと、据える方は描き直しのたびに呼ばれ、盤の向きが
     次のコマまで南へ戻っていた（その間に画面を触ると、回した眺めでは命じた先がずれる）。
     初めの一度だけ据える。 */
  const 向きRef = useRef(null);
  if (向きRef.current === null) 向きRef.current = 向きを据える(0, FIELD.w, FIELD.h);
  const [, force] = useState(0);
  /* 実際の土地の合戦（関ヶ原・長篠。battle/jitsu/）。盤を遠近のある眺めで描く。描く画布は 宿Ref の内に置き、これまでの画布は
     その上の透けた画布として、名札と空模様を描く。支度（数秒）のあいだと、描けない機器では、平らな地図（battle/jitsu/hira.js）で描く */
  const 宿Ref = useRef(null), 遠Ref = useRef(null), 触ったRef = useRef(false), 実か = useRef(null), 平描きRef = useRef(0);
  if (実か.current === null) { 実か.current = !!実の場; 平らな盤にする(実か.current); }
  const [sel, setSel] = useState(null);
  const [speed, setSpeedState] = useState(0);
  const [phase, setPhase] = useState("deploy");
  const [panel, setPanel] = useState(true);
  /* 縦に持った画面の下の欄（下の 下の欄）。出ているか。遊ぶ人の申し出：「フィールドが全てなはずで、今は説明も長いし、隠せも
     しないので操作しづらいです」。一人働き（足軽から物頭）の合戦は、しまって始める（欄には委ねる釦と説明だけで、下知は無い。
     物頭の下知は つまみ で出す）。ふだんの合戦（総大将）は布陣と下知の欄なので、出して始める */
  const [下欄, set下欄] = useState(() => !(ctx.一人 && ctx.一人.身分));
  const 下欄Ref = useRef(null), 下欄の丈Ref = useRef(0), 指の始めRef = useRef(new Map());
  const 欄の下Ref = useRef({ 丈: 0, 刻: 0 });      // 下の欄に隠れている盤の丈と、欄を出した刻（遠近の眺めは、隠れている所を描かない）
  const [下欄の丈, set下欄の丈] = useState(0);
  const [説明を開く, set説明を開く] = useState(false);   // 一人の欄の操作の説明（下の 一人の欄）
  /* 開戦を待っているか（下の 開戦する）。風雲の背中越しで始まる足軽から三百人長の合戦は、止めたまま方向キーの手引きと開戦の釦を出し、
     開戦の釦を押すまで始めない（遊ぶ人の申し出：「開戦ボタンを作って、そのボタンが押されるまで表示、押したら消すかたちにしましょう」） */
  const [開戦待ち, set開戦待ち] = useState(false);
  const 開戦待ちRef = useRef(false);
  /* 背の仕上げ：背中越しで始まる野の合戦（風雲モード）で、描き手の支度が済んだあと、肩の後ろから見える兵の絵を焼き終えるまで待つあいだの控え
     { 始（ミリ秒）}。支度と仕上げのあいだは無地に「戦場を支度しています」とだけ出し、手引きと開戦の釦は、眺めがそろってから出す */
  const 仕上げRef = useRef(null);
  const [selAll, setSelAll] = useState(false);
  const [wide, setWide] = useState(false);
  const [faceMode, setFaceMode] = useState(false);
  const [柵結い, set柵結い] = useState(false);        // 柵を結っている（布陣。盤を二度押して線を引く。battle/saku.js）
  const 柵結いRef = useRef(false);
  const [所選び, set所選び] = useState(null);         // 要所の守りの置き場を、地図で選んでいる隊の id（下の 所を選ぶ押し）
  const 所選びRef = useRef(null);
  const 所選びを = (id) => { 所選びRef.current = id; set所選び(id); b.選べる所 = id ? 守れる所(b) : null; };
  // 受け手の軍師の柵は布陣の画面に出す（battle/saku.js 柵を整える。合戦が始まれば stepBattle も呼ぶが、一度きり）
  useEffect(() => { const b0 = bRef.current; if (b0 && b0.phase === "deploy") 柵を整える(b0); }, []);
  /* 軍議（battle/sakusen.js）。ふつうの野戦で、布陣と同時に作戦を選ぶ。遊ぶ人の申し出：「野戦では布陣すると同時に軍議として、いくつかの作戦が提示され、選択して、
     最初の動きはその作戦に従って部隊を動かす」。城攻め・筋書きの一戦・山賊退治・威力偵察では開かない。
     敵の総大将も、布陣のときに同じ四つから選ぶ（画面には出さない）。風雲で総大将が別にいる合戦では、味方の総大将も選ぶ */
  const 軍議ありRef = useRef(null);
  if (軍議ありRef.current === null) 軍議ありRef.current = !["castle", "主命", "偵察"].includes(ctx.mode) && 軍議の野か(bRef.current);
  const [軍議開き, set軍議開き] = useState(true);    // 布陣の欄に、軍議の窓を出しているか
  const 作戦の表Ref = useRef([]);                    // 選べる作戦の控え（隊を動かすたびに量り直す。下の 作戦を量る）
  const 作戦を量る = () => {
    const b0 = bRef.current; if (!軍議ありRef.current || !b0 || b0.phase !== "deploy") return;
    作戦の表Ref.current = 選べる作戦(b0, "P");
    const 策 = b0.作戦 && b0.作戦.P;
    if (策 && !(作戦の表Ref.current.find((r) => r.鍵 === 策.鍵) || {}).可) 作戦をやめる(b0, "P");      // 隊を動かして、選べなくなった
    b0.作戦の絵 = 作戦の絵(b0, "P");
    force((n) => (n + 1) % 1000);
  };
  useEffect(() => {
    const b0 = bRef.current; if (!軍議ありRef.current || !b0 || b0.phase !== "deploy") return;
    const 一人の身 = !!(ctx.一人 && ctx.一人.身分);
    作戦を選ばせる(b0, "E", Math.random, { 急ぐ: 一人の身 });
    if (!一人の身) { 作戦を量る(); return; }
    /* 物頭・侍大将の軍議（下の 軍議の札）は、総大将の考えと、献じられる策を並べる。伏兵は、組下が隠れる */
    const 下 = 一人Ref.current && 一人Ref.current.軍議 ? b0.corps.find((c) => c.id === 一人Ref.current.隊id) : null;
    if (下) 作戦の表Ref.current = 選べる作戦(b0, "P").map((r) => (r.鍵 !== "伏兵" ? r : 策の所(b0, "伏兵", 下) ? { 鍵: "伏兵", 可: true, 訳: null } : { 鍵: "伏兵", 可: false, 訳: "敵の来る道のそばに、隠れられる森や村がない" }));
    作戦を選ばせる(b0, "P", Math.random, { 急ぐ: true });
  }, []);
  /* 橋・瀬・狭い口の値打ちは、布陣のあいだに一つずつ量っておく（battle/kaname.js。量り終わらずに合戦が始まれば、残りは采配が一手に一つずつ量る） */
  useEffect(() => { let 止 = false, 番 = 0; const 量る = () => { const b0 = bRef.current; if (止 || !b0 || b0.map || b0.phase !== "deploy" || (b0.要所 && b0.要所.済)) return; if (要所を探る(b0) || !b0.要所) return; 番 = setTimeout(量る, 80); }; 番 = setTimeout(量る, 1500); return () => { 止 = true; clearTimeout(番); }; }, []);
  const [foeSel, setFoeSel] = useState(null);        // 押した敵の隊（帳面を見る／名指しで狙う）
  const [退き確認, set退き確認] = useState(null);     // 撤退の念押し
  const [軍議選び, set軍議選び] = useState(null);     // 軍議の札（物頭・侍大将。hitori/gungi.js）：{ 持ち場, 策 }。開いていなければ null
  const [咎め, set咎め] = useState(null);            // 「いま下知できぬ」訳を束の間出す
  const [, 問い直し] = useState(0);                  // 筋書きの問いに答えたら描き直す
  const [覚え開く, set覚え開く] = useState(false);    // 筋書きの覚え（分岐の条件）
  const [背中, set背中] = useState(false);            // 地に降りきっている（背中越しの視点・見物の地の眺め）
  const 背中Ref = useRef(null);                       // 地の眺めの状態（与平の組・カメラ）。降りてくる途中から据える
  /* 盤から地へ降りる（遊ぶ人の申し出：「ピンチイン、アウトでスムーズに一人称視点までいけるようにしたい」
     「通常のキャンペーンモードでも、一人モードと同じような視点まで拡大できるとさらに迫力が増す」）。
     盤をいちばん寄せた所から、さらに寄せる（ピンチ・車）と地へ降り、引けば盤へ昇る。
       降りRef … { u（〇＝盤・一＝地）, 的（釦で降りる・昇るときの行き先。指や車で動かすあいだは null）,
                   盤（降り始めた盤の写し：真ん中・倍・向き・傾き。hitori/senaka.js 降りの写し）,
                   与平の所（前のコマの与平の盤の所。下の 寄りの途中でも写しが与平に付く） }
       降り段 … null（盤）・"途中"・"地"。札（hitori/SenakaFuda.jsx）は途中から出して指と車を受け、名札や釦は地で出す
                 （寄りの途中でも、地に近く動けるあいだは出す。下の 寄りで動ける）
     一人働きなら与平（物頭なら預かる隊の組）のうしろへ降りる。ふだんの合戦なら、盤の真ん中にいちばん近い組の
     うしろへ降りて見物する（見るだけ。下知はこれまでどおり右の欄から） */
  const 降りRef = useRef(null);
  const [降り段, set降り段] = useState(null);
  const 板Ref = useRef(null);                         // 降りる途中、地の眺めを描いて盤に重ねる画布
  /* 一人働き（武将一人プレイ）の合戦では、遊ぶ人の身分（ctx.一人.身分：足軽・物頭）で使える下知を分ける。
     遊ぶ人の申し出：「背中視点でできるのは物頭未満の指示、物頭以降は背中視点できるが、それまでの指示は
     逆にできず、部隊としての通常（全軍指示はできない）の指示」。下知は、見ている視点でなく身分で決まる。
       足軽 … 自分（与平）を動かすだけ。盤の視点でも見るだけで、隊は選べない
       物頭 … 預かる隊（一つ）への通常の下知だけ（盤の視点でも背中の視点でも）。全軍への下知・内応はできない
     ふだんの合戦（総大将）は 身分 null で、これまでどおり。
     預かる隊（足軽なら与平の隊）は、合戦の初めに、敵にいちばん近い味方の隊を選ぶ（hitori/senaka.js 与平の組を選ぶ） */
  const 身分 = (ctx.一人 && ctx.一人.身分) || null;
  const 一人Ref = useRef(null);
  const 撮りの速さRef = useRef(null);                  // 撮る道具が盤の速さを決めているあいだ（window.__速さ）は、背中越しの速さに戻さない
  /* 風雲モードでは、預かる隊は上司の隊（ctx.一人.隊id）で、主人公の体力・武勇を盤へ持ち込む（hitori/fuun.js 風雲の一人） */
  const 一人の備え = ctx.一人 && ctx.一人.風雲 ? ctx.一人 : null;
  /* 開戦の釦を押すまで待つ身か（上の 開戦待ち）：風雲の、背中越しで始まる足軽から三百人長の合戦（自ら率いる戦は盤から始まるので除く） */
  const 開戦を待つ身か = !!(身分 === "足軽" && 一人の備え && !一人の備え.自ら);
  if (身分 && !一人Ref.current) {
    const 選 = 与平の組を選ぶ(bRef.current, (ctx.一人 && ctx.一人.隊id) || null);
    let 隊id = 選 ? 選.隊.id : null;
    /* 五人長から三百人長は、上司の隊から手勢を分けて率いる（hitori/tezei.js）。与平は手勢の組に立つ */
    if (身分 === "足軽" && ctx.一人 && ctx.一人.手勢 > 0 && 隊id) { const 手 = 手勢を組む(bRef.current, 隊id, ctx.一人); if (手) 隊id = 手.id; }
    /* 物頭・侍大将は、預かる隊の内に組頭ごとの組を持ち、右の欄の「組を出す」で組を隊にして組ごとに下知する（hitori/kumishita.js。
       遊ぶ人の答え：物頭の案は「いったんその提案内容で実装してみてください」）。山賊退治・威力偵察では、預かる隊の兵をみな組に入れる */
    if (身分 === "物頭" && ctx.一人 && ctx.一人.組下 && 隊id) 組を組む(bRef.current, 隊id, ctx.一人, ctx.mode === "主命" || ctx.mode === "偵察");
    /* 風雲の野戦では、合戦の前に軍議を開く（hitori/gungi.js。案の 戦一） */
    const 軍議 = 身分 === "物頭" && !軍議を開けるか(bRef.current, ctx.一人, ctx.mode);
    一人Ref.current = { 身分, 隊id, 態: null, 軍議 };
  }
  /* 地に降りきって、自分の身で戦っている（足軽・物頭）か。ふだんの合戦の見物は含めない（見るだけで、
     速さも下知もふだんどおり）。撮る道具の覗き口（window.__背中）で、ふだんの合戦に与平を立てたときも含める */
  /* 寄りの途中で動けるあいだ（hitori/senaka.js 寄りで動ける境）も、地に降りきったときと同じく札（方向キー・釦・名札）を出す */
  const 寄りで動ける = !!(降り段 === "途中" && 背中Ref.current && 背中Ref.current.寄りで動ける);
  const 地の身 = !!((背中 || 寄りで動ける) && 背中Ref.current && 背中Ref.current.身分 !== "見物");
  /* 速さの縛り（停止と微速だけ）。遊ぶ人の申し出：「視点を盤にしたときはスピードを速いものも選べるように。一人視点では
     微速のみのままで」。もとは一人働きの合戦なら盤の視点でも縛っていた。いまは背中越し（自分の身で戦っている）の
     あいだだけ縛り、盤の視点では一人働きの合戦でも低速・通常・早送りを選べる。盤と背中越しのあいだ（降り昇りの途中。
     ピンチや車で少しだけ寄せたままのときも）も縛る：画は背中越しに近いので、盤の速さのままでは兵が速く走って見える */
  const 速さ縛り = !!(降り段 && 背中Ref.current && 背中Ref.current.身分 !== "見物");
  /* 背中越しの微速。遊ぶ人の申し出：「普通の合戦に参加した際、周りの所属している部隊も含めてスピードが早すぎて
     ついていけない」。盤は兵の多い合戦ほど広く、隊の足を野の倍（battle/field.js fieldScale）だけ速めて、広い盤も
     同じ刻で渡り切れるようにしている。ところが背中越しは一歩を〇.四六m に決めて描くので、広い盤では兵が倍の速さで
     走って見えた（山賊退治の小さな盤は倍一なので、見かけどおり）。背中越し（と一人働きの合戦）の微速は、その倍で
     割る。どの盤でも、兵の歩みは毎秒一.九m ほど（与平の歩み二.四m より少し遅い）に見える */
  const 背中の今の速さ = () => 背中の速さ / fieldScale();
  const 微速の値 = 速さ縛り ? 背中の今の速さ() : 0.12;
  /* 極微速（GDD 8.11）。寄って眺めるための、微速よりさらに遅い速さ。遊ぶ人の申し出：広い盤の行軍の足運びは
     「（案の）2にしましょう」――寄って眺めるための、さらに遅い速さを足す。
     広い盤（関ヶ原など）では、隊の足を野の倍（battle/field.js fieldScale）と合戦モードの足の手加減（battle/kassen.js）だけ
     掛けてあるので、同じ微速でも兵は画面の上を三.八倍ほどの速さで進み、寄って見る立体の兵（battle/rittai.js）は駆け足になる。
     極微速は、微速をその倍で割った速さで（関ヶ原で〇.〇三二ほど）、兵は歩く姿になる。合戦の進みも、その倍だけ遅くなる。
     微速はそのまま残す。釦を出すのは、倍が一.五以上の盤だけ（値は仮）。平地の徒の足は倍一の盤の微速で毎秒一.二五m ほどに見え、
     駆け足の姿に変わるのは毎秒二.四m あたり（battle/rittai_fuda.js 足を進める）――倍にして一.九ほどから。それより狭い盤では
     微速のままで歩く姿なので、釦を増やさない（上の帯が狭まるだけになる）。背中越し（速さの縛り）でも出さない */
  const 眺めの倍 = fieldScale() * ((bRef.current && bRef.current.足の手加減) || 1);
  const 極微速の値 = 0.12 / 眺めの倍;
  const 極微速あり = !速さ縛り && 眺めの倍 >= 1.5;
  const faceRef = useRef(false);
  const speedRef = useRef(0), selRef = useRef(null), uiRef = useRef(0), allRef = useRef(false);
  const camRef = useRef({ x: FIELD.w / 2, y: FIELD.h / 2, s: 0.7 });
  const gesture = useRef(null);
  const setSpeed = (v) => { speedRef.current = v; setSpeedState(v); };
  /* 隊を選べば「自軍を選ぶ」の音（小鼓の「ポン」）。選びを外したときは鳴らさない */
  const pickCorps = (v) => {
    /* 一人働き：足軽は隊を選べない（見るだけ）。物頭は預かる隊だけを、選んだままにする */
    if (身分 === "足軽") return;
    /* 預かる隊から出した組下の組（hitori/kumishita.js 組を出す）も選べる */
    const 出した組か = (id) => !!(bRef.current.組下 && bRef.current.組下.組ら.some((m) => m.隊 === id));
    if (身分 === "物頭" && v !== (一人Ref.current && 一人Ref.current.隊id) && !出した組か(v)) return;
    if (所選びRef.current && 所選びRef.current !== v) 所選びを(null);      // 別の隊を選んだら、守る所を選ぶのをやめる
    selRef.current = v; setSel(v); if (v) { allRef.current = false; setSelAll(false); 効果を鳴らす("自軍を選ぶ"); set軍議開き(false); }   // 隊を選んだら、軍議の窓を畳んで、その隊の陣形を出す
  };
  const setFace = (v) => { faceRef.current = v; setFaceMode(v); };

  /* 下知の関所（GDD 8.9）。

     筋書きの一戦では、いま動かしてはならぬ隊がある。南宮山の押さえに当たる
     六隊は、山の去就が知れるまでその場を離れられない。押したときに黙って
     何も起きないのでは、壊れているのか決まりなのか分からないので、訳を出す。 */
  const 下知 = (bb, c, patch) => {
    const 訳 = 指図の縛り(bb, c);
    if (訳) { set咎め(訳); return false; }
    issueOrder(bb, c, patch);
    if (c && c.組下の組 != null) { c.組の任せ = false; c.auto = false; }   // 組下の組（hitori/kumishita.js）：下知すれば、任せ（上司について戦う）をやめて下知のまま
    下知の音(bb, c, patch && patch.order);     // 前進・後退・転回・移動は陣太鼓、射撃は鉄砲か弓（合戦の最中だけ）
    return true;
  };

  const brokeRef = useRef(-1);
  const 地Ref = useRef(0);                 // 寄ったときの兵の音を判じた刻
  const 跡Ref = useRef(null);
  /* 地の画布の寸法（GDD 8.1）。

     これまでは野と同じ寸法で焼いていた。街道の野はいちばん広くて七千二百歩なので
     それで足りていたが、関ヶ原の盤は八千百五十六×五千八百九十四――四千八百万画素、
     一枚で百九十二MBになる。焼くだけで頁が固まった（実際、画面が出なくなった）。

     二千万画素を上限とし、それを超える野は間引いて焼く。貼るときに引き伸ばすので、
     遠目には変わらない。寄って見れば地の描き込みが少し甘くなるが、
     地の絵が甘いのと戦が始まらないのとでは、比べるまでもない。 */
  /* 新しい野は画素ごとに塗るので、二千万画素では焼くのに三十秒かかる。
     三百万画素で焼き、細かさは近景の肌理（寄ったときに画面の縮尺で重ねる）に
     持たせる。引きで見れば差は分からず、寄れば肌理のほうが効く。 */
  const 画布の倍 = () => {
    /* 城攻めは、地を小さく焼いて引き伸ばし、石垣や天守はこの寸法で描く。
       だから画布そのものは野より大きく取る（GDD 8.11）。
       広い盤の城攻めは、野の画布は野戦と同じ寸法で、城のまわり（区）だけを大きく取る（区の倍） */
    const 上限 = !ctx.b || !新絵か(ctx.b) ? 2.0e7
      : ctx.mode === "castle" && ctx.b.map && !ctx.b.map.広い ? 城の画布上限 : 新絵の画布上限;
    return Math.min(1, Math.sqrt(上限 / Math.max(1, FIELD.w * FIELD.h)));
  };
  const 広い盤 = () => !!(ctx.mode === "castle" && ctx.b && ctx.b.map && ctx.b.map.広い && 新絵か(ctx.b));
  // 城の区の画布の倍（石垣・門・櫓）
  const 区の倍 = (上限) => { const q = ctx.b.map.区; return Math.min(1, Math.sqrt(上限 / Math.max(1, q.w * q.h))); };
  /* 城に立つもの（石垣・門・櫓・天守）だけを描き直す。
     門が破れても地は変わらないので、ここだけ焼けばよい。 */
  const paintCastle = () => {
    if (!(ctx.b && ctx.b.map && 新絵か(ctx.b))) { 城Ref.current = null; return false; }
    const 区 = 広い盤() ? ctx.b.map.区 : null;
    const k = 区 ? 区の倍(城の画布上限) : 画布の倍();
    const c = 城Ref.current || document.createElement("canvas");
    c.width = Math.max(1, Math.round((区 ? 区.w : FIELD.w) * k)); c.height = Math.max(1, Math.round((区 ? 区.h : FIELD.h) * k));
    drawCastleBuildings(c.getContext("2d"), ctx.b.map, k, 縦の縮み() < 1, 区);   // 斜めなら門・櫓は立てて描く側へ回す
    城Ref.current = c; 城版Ref.current++;
    return true;
  };
  /* 地を二段で焼く（GDD 8.11）。

     一段目は十六分の一ほどの寸法で一息に焼いて引き伸ばす（百ミリ秒ほど）。
     二段目は同じ絵を本来の寸法で、帯に割って描き直しの輪から汲む。
     色も形も同じ絵なので、差し替わってもぼけが締まるだけで見た目は飛ばない。

     一息で焼いていたころは、城攻めに入るたび、門が破れるたびに一.五秒止まった。 */
  const 粗の画素 = 1.6e5;
  /* 寸 … 焼く画の盤の寸法（野なら盤じゅう、城の区なら区）。拭う … 貼る前に拭う（縁を透かした
     区の画は、溶暗で重ねると縁の透けが濃くなるので、溶暗せず拭ってから一度で貼る）。
     済んだら 後 を呼ぶ（野のあとに区を焼く）。控え … 焼き手が据えた面を控える先 */
  const 焼きを仕込む = (t, 地k, 作る, opt = {}) => {
    const 盤w = opt.寸 ? opt.寸.w : FIELD.w, 盤h = opt.寸 ? opt.寸.h : FIELD.h;
    const 粗k = Math.min(地k, Math.sqrt(粗の画素 / Math.max(1, 盤w * 盤h)));
    const 寸 = (kk) => [Math.max(1, Math.round(盤w * kk)), Math.max(1, Math.round(盤h * kk))];
    const 貼る = (元, 濃 = 1) => {
      const g = t.getContext("2d");
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (opt.拭う) { if (濃 < 1) return; g.clearRect(0, 0, t.width, t.height); }
      g.imageSmoothingEnabled = true;
      if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high";
      g.globalAlpha = 濃;
      g.drawImage(元, 0, 0, t.width, t.height);
      g.globalAlpha = 1;
      地版Ref.current++;
    };
    const [w0, h0] = 寸(粗k);
    const c0 = document.createElement("canvas"); c0.width = w0; c0.height = h0;
    const it0 = 作る(c0.getContext("2d"), 粗k);
    while (!it0.next().done) { /* 粗焼きは一息で */ }
    if (opt.控え) opt.控え.current = 今の面();
    貼る(c0);
    const [w1, h1] = 寸(地k);
    const c1 = document.createElement("canvas"); c1.width = w1; c1.height = h1;
    return { it: 作る(c1.getContext("2d"), 地k), 細: c1, 貼る, 済: false, 溶: 0, 控え: opt.控え || null, 後: null };
  };
  /* 夜を明かす（engine.js）。夜のうちに仮橋が架かれば、野の絵を焼き直す */
  const 夜を明かして焼く = (bb) => {
    夜を明かす(bb);
    if (bb.野を焼き直す) { bb.野を焼き直す = false; if (実の場) 実の場.足もとの手 = null; paintTerrain(); }
  };
  const paintTerrain = () => {
    const t = terrainRef.current || document.createElement("canvas");
    const k = 画布の倍();
    t.width = Math.max(1, Math.round(FIELD.w * k)); t.height = Math.max(1, Math.round(FIELD.h * k));
    const g2 = t.getContext("2d");
    const 焼始 = (typeof performance !== "undefined" ? performance.now() : 0);
    焼きRef.current = null; 城Ref.current = null;
    if (typeof window !== "undefined") window.__焼き済み = false;
    const 新 = 新絵か(ctx.b);
    if (!広い盤() || 実か.current) { 区の高さ図を外す(); 区Ref.current = null; 斜め区Ref.current = null; }
    if (実か.current && 実の場) {
      /* 実際の土地の盤（合戦モード・街道の戦場・城攻め）の平らな地図。遠近のある眺めの支度が済むまでと、それを描けない機器で使う。
         城攻めなら、塀と門と櫓は、これまでどおり別の画布に描いて重ねる */
      足もとを作る(実の場);                                       // 背中越しの眺めが読む、地の高さ・水・橋・木（hira.js が高さの図に添える）
      焼きRef.current = 焼きを仕込む(t, k, (g, kk) => 実の地図を描く(g, kk, 実の場), { 控え: 野の面Ref });
      if (ctx.mode === "castle" && ctx.b.map) paintCastle();
    } else if (ctx.mode === "castle" && ctx.b.map && 広い盤()) {
      /* 広い盤の城攻め。野は野戦と同じ寸法で焼き（城山も同じ式で盛る）、城のまわりの区を
         細かく焼いて重ねる。野の粗焼き → 区の粗焼き → 野の本焼き → 区の本焼き の順 */
      const m = ctx.b.map, 区 = m.区, 山 = 城山の形(m);
      const 野 = 焼きを仕込む(t, k, (g, kk) => 野を焼く(g, kk, { 城山: 山 }), { 控え: 野の面Ref });
      const q = 区Ref.current || document.createElement("canvas");
      const 区k = 区の倍(城の地の画布上限);
      q.width = Math.max(1, Math.round(区.w * 区k)); q.height = Math.max(1, Math.round(区.h * 区k));
      区Ref.current = q;
      const 城 = 焼きを仕込む(q, 区k, (g, kk) => 城の地を焼く(g, m, kk, 区), { 寸: 区, 拭う: true, 控え: 区の面Ref });
      野.後 = 城;
      焼きRef.current = 野;
      paintCastle();
    } else if (ctx.mode === "castle" && ctx.b.map) {
      if (新) {
        /* 地は野より粗く焼いて引き伸ばす。石垣や天守の線は画布の寸法で描く（別画布） */
        const 地k = Math.min(k, Math.sqrt(城の地の画布上限 / Math.max(1, FIELD.w * FIELD.h)));
        const m = ctx.b.map;
        焼きRef.current = 焼きを仕込む(t, 地k, (g, kk) => 城の地を焼く(g, m, kk), { 控え: 野の面Ref });
        paintCastle();
      } else {
        g2.setTransform(k, 0, 0, k, 0, 0); drawCastleTerrain(g2, ctx.b.map, k);
      }
    } else if (新) {
      焼きRef.current = 焼きを仕込む(t, k, (g, kk) => 野を焼く(g, kk), { 控え: 野の面Ref });
    } else {
      g2.setTransform(k, 0, 0, k, 0, 0); drawFieldTerrain(g2);
    }
    g2.setTransform(1, 0, 0, 1, 0, 0);
    if (typeof window !== "undefined") {
      window.__野焼き = Math.round(performance.now() - 焼始) + "ms / "
        + Math.round(t.width) + "x" + Math.round(t.height);
    }
    terrainRef.current = t;
    /* 戦の痕の画布（GDD 8.1）。地の半分の寸法で足りる――跡はどれも滲んだ形である。
       記憶を惜しむのは、地の画布が既に十九MB（城攻めなら四十六MB）あるからである。 */
    const a = 跡Ref.current || document.createElement("canvas");
    const ak = Math.min(0.5, 画布の倍());
    a.width = Math.ceil(FIELD.w * ak); a.height = Math.ceil(FIELD.h * ak);
    a.getContext("2d").clearRect(0, 0, a.width, a.height);
    跡Ref.current = a;
    if (ctx.b) { ctx.b.跡 = []; ctx.b.跡焼済 = 0; }
  };
  /* 実際の土地の城攻めで、画の上の釦の列（狭い画面では横一列）に隠れる丈（点）。城は盤の奥にあるので、そのまま収めると釦の下に入ってしまう。
     釦が縦一列に並ぶ広い画面と、ほかの合戦では〇 */
  const 釦の下 = () => { const w = wrapRef.current, e = w && ctx.b.map && 実の場 && 実の場.実.城 ? w.querySelector(".bctl") : null; if (!e) return 0; const p = e.getBoundingClientRect(), q = w.getBoundingClientRect(); return p.width > p.height * 1.5 ? clamp(p.bottom - q.top + 8, 0, q.height * 0.3) : 0; };
  /* 筋書きの一戦の、はじめに画に収める四角（盤の歩）。まだ戦わない隊（南宮山の毛利勢など）は数えない。
     実際の土地の城攻めでは、城の外堀と寄せ手の陣が収まる四角 */
  const 初めの四角 = () => {
    if (!ctx.b.筋書き && ctx.b.map && 実か.current && 実の場 && 実の場.実.城) {
      const { 形 } = 実の場.実.城, 攻 = ctx.b.corps.filter((c) => c.side === ctx.b.attacker && !c.dead), xs = [形.x - 形.外[0] - 120, 形.x + 形.外[0] + 120], ys = [形.y - 形.外[1] - 120, 形.y + 形.外[1] + 120];
      for (const c of 攻) { xs.push(c.x - 160, c.x + 160); ys.push(c.y + 160); }
      const 上 = Math.min(...ys), 下 = Math.max(...ys);                // 城の奥は、隊の札のぶんだけ広めに取る
      return [Math.max(0, Math.min(...xs)), Math.max(0, 上 - (下 - 上) * 0.08), Math.min(FIELD.w, Math.max(...xs)), Math.min(FIELD.h, 下)];
    }
    const 主 = ctx.b.筋書き ? ctx.b.corps.filter((c) => !c.日和見 && !c.控え && !c.縛り && !c.不戦) : [];
    if (!主.length) return null;
    const 余 = 700, xs = 主.map((c) => c.x), ys = 主.map((c) => c.y);
    return [Math.min(...xs) - 余, Math.min(...ys) - 余, Math.max(...xs) + 余, Math.max(...ys) + 余];
  };
  useEffect(() => {
    paintTerrain();
    if (実か.current && 実の場 && 宿Ref.current) 遠Ref.current = 遠近を作る(実の場, 宿Ref.current);
    const w = wrapRef.current;
    if (w && w.clientWidth) {
      /* 初めから全体が映るようにする（盤が広いときは 0.2 では収まらない）。

         ただし筋書きの一戦は、盤が野の広がりそのものなので、全体を映すと
         隊が芥子粒になる。関ヶ原の盤は八千百五十六歩あるが、初めに槍を
         合わせるのは西の三千歩ほどである。まず戦う隊だけを枠に収める。 */
      const 四角 = 初めの四角();
      if (四角) {
        const [x0, y0, x1, y1] = 四角;
        camRef.current.x = (x0 + x1) / 2; camRef.current.y = (y0 + y1) / 2;
        camRef.current.s = clamp(Math.min(w.clientWidth / (x1 - x0), w.clientHeight / ((y1 - y0) * 縦の縮み())) * 0.96, 0.08, 3);
      } else {
        const 収 = Math.min(w.clientWidth / FIELD.w, w.clientHeight / (FIELD.h * 縦の縮み()));
        camRef.current.s = clamp(収 * 0.98, Math.min(0.2, 収 * 0.9), 3);
      }
    }
  }, []);

  /* 戦場のドラッグが端末側のスクロールや戻る操作に伝わらないようにする。

     ただし止めてよいのは、盤そのもの（canvas）に触れたときだけである。
     これまでは戦場の枠に触れた指をすべて止めていた。枠の中には道具立て
     （拡大・縮小・全体・収納・広く）も入っているので、釦を叩いた指も
     ここで止まる。指の触れはじめを止めると、端末はそのあとの click を
     起こさない――つまり onClick が呼ばれない。

     実機（携帯の幅四三〇）で測ると、五つの釦すべてで既定が殺され、画面は
     何も変わらなかった。鼠で押せば効くので、卓の上では気づけない。
     政務の地図は初めから「盤に触れたときだけ」としてあり、そちらは効いていた。 */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const block = (e) => { if (e.target === canvasRef.current) e.preventDefault(); };
    el.addEventListener("touchmove", block, { passive: false });
    el.addEventListener("touchstart", block, { passive: false });
    return () => { el.removeEventListener("touchmove", block); el.removeEventListener("touchstart", block); };
  }, [land, panel]);

  useEffect(() => {
    if (!咎め) return;
    const h = setTimeout(() => set咎め(null), 3200);
    return () => clearTimeout(h);
  }, [咎め]);

  // Esc で選択解除（GDD 8.2）
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") pickCorps(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------------------------------------------- 委ねて結果を見る（GDD 8.5）

     新たな勝敗の算段は設けない。いま戦っているこの仕組みのまま、
     全軍を諸将に委ね、絵を描かずに時だけを進めて決着を待つ。
     手ずから戦っても、委ねても、同じ理屈で決まる。

     一歩は 0.05 秒。これは画面を見ながら戦うときの歩幅の上限と同じで、
     この仕組みが元より想定している刻みである。 */
  /* 一歩は 0.05 秒。ただし天下分け目のような大軍どうしの一戦では、隊が六十を
     超え、日暮れまで四千四百秒ある。0.05 秒刻みで回すと一戦に十分以上かかり、
     委ねたのに頁が固まったように見える（実測：六十四隊で十三分）。
     隊数に応じて歩幅を伸ばす。委ねた戦の結果は、もとより細かく見せない。 */
  const 委ねる歩幅 = bRef.current.corps.length > 40 ? 0.25
    : bRef.current.corps.length > 24 ? 0.12 : ctx.mode === "castle" ? 0.1 : 0.05;    // 城攻めは〇.一秒（ui/Shutsujin.jsx 委ねる歩幅）
  const [委ね中, set委ね中] = useState(false);
  const 委ねRef = useRef(false);
  const 委ねる = () => {
    const b2 = bRef.current;
    if (b2.phase === "over" || 委ねRef.current) return;
    for (const c of b2.corps) if (c.side === "P") { c.auto = true; 持ち場を解く(c); }   // 全軍を委任する
    b2.委ねた = true;                                              // 伏兵の判断まで任せる
    if (b2.phase === "deploy" && 軍議ありRef.current && !(b2.作戦 && b2.作戦.P)) 作戦を選ばせる(b2, "P");   // 軍議で作戦を決めていなければ、総大将に任せる
    if (b2.phase === "deploy") {
      if (b2.朝の布陣) { if (b2.attacker !== "P") 朝の受け持ちを決める(b2, MAP, "P"); b2.朝の布陣 = false; }
      b2.phase = "fight"; setPhase("fight"); 効果を鳴らす("法螺貝");
    }
    setSpeed(0);
    委ねRef.current = true; set委ね中(true);
  };
  /* 背中越し（一人視点）のあいだは、盤の速さを微速に固定する（遊ぶ人の申し出：一人視点では、速さは固定、
     もしくは委ねる。停止はできるように）。速さの釦は停止と微速のほかは押せなくし、委ねて結果を見るは
     そのまま使える。合戦開始・手綱を取り戻す・問いへの答えなどで速さが変わっても、ここで微速へ戻す
     （止めている〇はそのまま）。委ねているあいだは手を出さない */
  useEffect(() => {
    if (!速さ縛り || 委ねRef.current || bRef.current.phase !== "fight" || 撮りの速さRef.current != null) return;
    if (speed !== 0 && Math.abs(speed - 背中の今の速さ()) > 1e-9) setSpeed(背中の今の速さ());
  }, [速さ縛り, speed, phase, 委ね中]);
  /* 盤の視点へ昇りきったとき、背中越しの微速（野の倍で割った値）のままなら、盤の微速（〇.一二）にする
     （盤の視点の速さの釦のどれかが選ばれた形にする）。止めている〇や、撮る道具が決めた速さはそのまま */
  const 前の縛り = useRef(速さ縛り);
  useEffect(() => {
    if (前の縛り.current && !速さ縛り && 撮りの速さRef.current == null && !委ねRef.current && speedRef.current !== 0
      && Math.abs(speedRef.current - 背中の今の速さ()) < 1e-9) setSpeed(0.12);
    前の縛り.current = 速さ縛り;
  }, [速さ縛り]);
  /* 一人働きの合戦は、布陣を待たずに始まる。足軽も物頭も、布陣と合戦開始は総大将の役で、遊ぶ人には
     押せない（総大将は諸将の采配に任せる。隊ははじめ委任で戦う：battle/corps.js）。速さは微速から。
     物頭は預かる隊を選んだ形で始める（右の欄にその隊の下知が出る） */
  /* 鳴らす … 法螺貝を鳴らすか（開戦を待つ合戦は、開戦の釦で鳴らす。下の 開戦する） */
  const 合戦を始める = (鳴らす = true) => {
    const b2 = bRef.current;
    if (b2.phase === "deploy") {
      /* 城攻め（風雲モードの城攻め・籠城）の朝の布陣も、総大将の役なので、合戦開始の釦と同じに据えて始める */
      if (b2.朝の布陣) { if (b2.attacker !== "P") 朝の受け持ちを決める(b2, MAP, "P"); b2.朝の布陣 = false; }
      b2.phase = "fight"; setPhase("fight"); if (鳴らす) 効果を鳴らす("法螺貝");
    }
    if (b2.phase === "fight") setSpeed(速さ縛り ? 背中の今の速さ() : 0.12);
    if (身分 === "物頭" && 一人Ref.current && 一人Ref.current.隊id) pickCorps(一人Ref.current.隊id);
  };
  useEffect(() => {
    if (!身分) return;
    /* 軍議（物頭・侍大将の風雲の野戦）を開くなら、軍議を終えるまで合戦は始めない（下の 軍議の札） */
    if (一人Ref.current && 一人Ref.current.軍議) {
      set軍議選び({ 持ち場: null, 策: null });
      if (一人Ref.current.隊id) pickCorps(一人Ref.current.隊id);
      return;
    }
    合戦を始める(!開戦を待つ身か);
  }, []);
  /* 開戦の釦を押した（背中越しの手引きの釦か、盤の視点の一人の欄の釦）。手引きを消し、法螺貝を鳴らして、微速で合戦を始める */
  const 開戦する = () => {
    if (!開戦待ちRef.current) return;
    開戦待ちRef.current = false; set開戦待ち(false);
    if (bRef.current.phase !== "fight") return;
    効果を鳴らす("法螺貝");
    setSpeed(速さ縛り ? 背中の今の速さ() : 0.12);
  };
  /* 開戦の釦を押さずに、上の速さの釦（微速など）や委ねて結果を見るで合戦を進めたときも、開戦したことにする（手引きを消す） */
  useEffect(() => {
    if (!開戦待ちRef.current || !(speed > 0 || 委ね中)) return;
    開戦待ちRef.current = false; set開戦待ち(false);
    効果を鳴らす("法螺貝");
  }, [speed, 委ね中]);
  /* 軍議を終える。持ち場か策が容れられれば、主人公は組下の隊を率いて出るので、預かる隊をその隊に替え、地の眺めも組下の隊へ
     移す（hitori/gungi.js 軍議を決める）。それから合戦を始める */
  const 軍議を終える = () => {
    const b2 = bRef.current, 果 = 軍議を決める(b2, ctx.一人, 軍議選び || {}, ctx.mode);
    if (一人Ref.current) {
      一人Ref.current.軍議 = false;
      if (果.隊) {
        一人Ref.current.隊id = 果.隊.id; 一人Ref.current.態 = null;
        if (背中Ref.current) {
          const 態 = 地の態を据える();
          if (態) { const cam = camRef.current, 所 = 与平の今(態); ({ x: cam.x, y: cam.y } = 真ん中に据える(所.x, 所.y)); }
        }
      }
    }
    set軍議選び(null);
    合戦を始める();
    if (!背中Ref.current) 始めの降り();
    force((n) => (n + 1) % 1000);
  };
  useEffect(() => {
    if (!委ね中) return;
    let 止め = false;
    const b2 = bRef.current;
    // 一息に走らせると画面が固まる。少しずつ進め、合間に手を離す。
    const 一区切り = () => {
      if (止め) return;
      const t0 = Date.now();
      while (b2.phase === "fight" && Date.now() - t0 < 24) {
        stepBattle(b2, 委ねる歩幅);
        /* 数日がかりの城攻めの夜は、采配の思案で越す（寄せ手が退くか続けるか） */
        if (b2.phase === "night") { if (寄せ手の夜の思案(b2) === "退く") 兵糧攻めに移る(b2); else 夜を明かして焼く(b2); }
      }
      force((n) => (n + 1) % 1000);
      if (b2.phase === "fight") setTimeout(一区切り, 0);
      else { 委ねRef.current = false; set委ね中(false); }
    };
    一区切り();
    return () => { 止め = true; };
  }, [委ね中]);

  useEffect(() => {
    let alive = true, handle = 0, last = 0;
    const loop = (ts) => {
      if (!alive) return;
      const b = bRef.current;
      /* 一コマで進める刻の頭打ち。背中越し（地の眺め）では、与平の歩み（hitori/senaka.js 背中を描く）と同じ〇.一秒にする。
         もとはどちらでも〇.〇五秒で、描きの重い端末（一コマ〇.〇五秒より長い）では、盤の兵だけがその割で遅れ、与平は
         ふつうに歩んだ（遊ぶ人の申し出：「移動中もスピードが出ずに他の隊から出遅れたり」）。背中越しの盤は微速なので、
         〇.一秒ぶんを一息に踏んでも盤の刻は〇.〇〇二秒に満たない */
      const dt = last ? Math.min(背中Ref.current ? 0.1 : 0.05, (ts - last) / 1000) : 0;
      last = ts;
      const sp = speedRef.current;
      // 委ねている間は絵を描かない。描かぬぶんだけ時が速く進む。
      // 鳴らしたい音の列も、委ねているあいだは鳴らさずに捨てる（決着の締めだけを鳴らす）
      if (委ねRef.current) { if (b.音) b.音.length = 0; 兵の音を掛ける(null); handle = requestAnimationFrame(loop); return; }
      const 遠 = 遠Ref.current;                 // 遠近のある眺め（実際の土地の合戦だけ）。支度が済むまでは戦を進めない
      let 算ms = 0;                              // このコマで戦の計算に掛かった時
      if (b.phase === "fight" && sp > 0 && !(遠 && 遠.段 === "支度") && !仕上げRef.current) {
        /* 早送り（上の 早送りの速さ）は、一コマを幾つかの刻みに割って踏む */
        const 回 = Math.max(1, Math.ceil(sp / 一歩の上限 - 1e-9)), 算始 = performance.now();
        for (let i = 0; i < 回 && b.phase === "fight"; i++) stepBattle(b, (dt * sp) / 回);
        算ms = performance.now() - 算始;
        /* 選んでいた組下の組が預かる隊へ戻ったなら（hitori/kumishita.js 組を戻す）、預かる隊を選び直す */
        if (身分 === "物頭" && b.組下 && selRef.current && 一人Ref.current && selRef.current !== 一人Ref.current.隊id
          && !b.corps.some((c) => c.id === selRef.current)) pickCorps(一人Ref.current.隊id);
      }
      /* 一人働き（足軽・物頭）の城攻めの夜：翌日も強攻するか兵糧攻めに移るかは総大将の判断なので、
         委ねたときと同じ采配の思案で夜を越す（朝の布陣も経ない。遊ぶ人の申し出の C：城攻め・籠城に出る） */
      if (身分 && b.phase === "night") { if (寄せ手の夜の思案(b) === "退く") 兵糧攻めに移る(b); else 夜を明かして焼く(b); force((n) => (n + 1) % 1000); }
      /* 遠近の眺めは、描く細かさを「絵を描く時」だけで決める（battle/jitsu/shitsu.js）。戦の計算の時は、そこから差し引くために渡す。
         遊ぶ人のご指示（案の一）：早送りで戦の計算が重いだけのときに、絵の細かさを落とさない */
      if (遠) 遠.算ms = 算ms;
      音の列を鳴らす(b);                       // 理が積んだ音（知らせの有利・不利、鼓舞の勝鬨など）
      /* 地の焼きを少しずつ進める（GDD 8.11）。一コマ十ミリ秒を上限に汲み、
         焼き上がったら数コマかけて溶暗で差し替える。 */
      /* 遠近の眺めの支度を先に済ませる。細かい平らな地図は、遠近の眺めを描けない機器のほかは要らない（背中越しも、遠近の眺めの描き手で描く。hitori/senaka.js 遠い絵で描く） */
      const 焼 = 遠 && (遠.段 === "支度" || 遠.段 === "済") ? null : 焼きRef.current;
      if (焼) {
        if (!焼.済) {
          const t0 = performance.now();
          while (performance.now() - t0 < 10) { if (焼.it.next().done) { 焼.済 = true; break; } }
        } else {
          /* 溶暗。四コマ（六十ミリ秒ほど）かけて細かい地へ移る。
             最後は濃さ一で置くので、粗い下地はきれいに消える。 */
          const 濃 = [0.35, 0.5, 0.7, 1][焼.溶] ?? 1;
          if (焼.溶 === 0 && 焼.控え) 焼.控え.current = 今の面();     // 焼き手が据えた面を控える
          焼.貼る(焼.細, 濃);
          if (++焼.溶 >= 4) {
            /* 続きの仕事（野のあとの城の区）があれば汲み続ける */
            焼きRef.current = 焼.後 || null;
            if (!焼.後 && typeof window !== "undefined") window.__焼き済み = true;   // 撮る道具が本焼きを待つための印
          }
        }
      }
      // 門が破れたら城の立つものを描き直す（地は変わらないので焼き直さない）
      if (b.map && !(遠 && 遠.段 === "済")) {                  // 遠近のある眺めは、門の傷みと破れを自分で組み直す（battle/jitsu/shiroe.js 城の動くものを組む）
        /* 描き直しの頃合い。

           門の傷み帯は毎コマ上から描くので、画布を焼き直すのは
           「門が破れた」「櫓が落ちた」「門の板の色が一段黒ずんだ」ときだけでよい。
           かつては傷みの数を三十で割って見ていたので、攻めているあいだ
           絶え間なく焼き直していた――そのうえ地まで一緒に焼いていた。 */
        const bk = b.map.gates.filter((g) => g.broken).length * 100000
          + b.map.fac.filter((f) => f.hp <= 0).length * 3000
          + Math.round(b.map.gates.reduce((a, g) => a + g.hp / Math.max(1, g.max), 0) * 8);
        if (bk !== brokeRef.current) {
          brokeRef.current = bk;
          if (!paintCastle()) paintTerrain();   // 旧い絵のときは今までどおり丸ごと
        }
      }
      const cv = canvasRef.current, wrap = wrapRef.current;
      if (cv && wrap && terrainRef.current) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = wrap.clientWidth || 800, H = wrap.clientHeight || 500;
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
          cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); 平描きRef.current = 0;
        }
        // 新しく増えた戦の痕だけを、跡の画布へ焼き足す
        if (跡Ref.current && !(遠 && 遠.段 === "済")) 跡を焼き足す(跡Ref.current.getContext("2d"), b, Math.min(0.5, 画布の倍()));
        /* 斜めの地。高さの図がある野だけ焼き直す（溶暗の最中は待つ） */
        let 斜め地 = null;
        const 四方 = 向きを据える(向きRef.current, FIELD.w, FIELD.h);     // 野の寸法は戦ごとに違うので、毎コマ据え直す
        if (縦の縮み() < 1 && 高さ図があるか()) {
          const 焼2 = 焼きRef.current;
          const 版 = `${地版Ref.current}:${斜め.入 ? 1 : 0}:${四方}`;
          if ((!斜め地Ref.current || 斜め地Ref.current.版 !== 版) && !(焼2 && 焼2.済)) {
            const 焼t0 = performance.now();
            const 今 = 今の面();
            面を据える(野の面Ref.current || 今);
            斜め地Ref.current = { ...斜めに焼く(terrainRef.current, FIELD.w, FIELD.h), 版 };
            /* 城の区（広い盤）。区の面で、区の原点から焼く */
            const 区 = b.map && b.map.区;
            if (区 && 区Ref.current && 広い盤()) {
              面を据える(区の面Ref.current);
              斜め区Ref.current = 斜めに焼く(区Ref.current, 区.w, 区.h, false, { x0: 区.x0, y0: 区.y0 });
            } else 斜め区Ref.current = null;
            面を据える(今);
            if (typeof window !== "undefined") window.__斜め焼き = Math.round(performance.now() - 焼t0);
          }
          斜め地 = 斜め地Ref.current;
          if (斜め地 && 斜め区Ref.current) 斜め地 = { ...斜め地, 区: 斜め区Ref.current };
          /* 引いた眺めのための木の画（mori.js 木立を焼く）。地を焼き直したら焼き直す */
          if (斜め地 && 斜め地.画 && (!斜め木Ref.current || 斜め木Ref.current.版 !== 斜め地.版)) {
            斜め木Ref.current = { ...(木立を焼く(斜め地) || {}), 版: 斜め地.版 };
          }
          if (斜め木Ref.current && 斜め木Ref.current.画) 斜め地 = { ...斜め地, 木: 斜め木Ref.current };
          /* 城に立つものも同じ高さで持ち上げて写す。門が破れて描き直したら写し直す */
          if (城Ref.current && 斜め地 && 斜め地.画) {
            const 版2 = `${斜め地.版}:${城版Ref.current}`;
            const 区2 = 広い盤() ? b.map.区 : null;
            if (!斜め城Ref.current || 斜め城Ref.current.版 !== 版2) {
              斜め城Ref.current = { ...(区2 ? 斜めに写す(城Ref.current, 区2.w, 区2.h, { x0: 区2.x0, y0: 区2.y0 })
                : 斜めに写す(城Ref.current, FIELD.w, FIELD.h)), 版: 版2 };
            }
            斜め地 = { ...斜め地, 城: 斜め城Ref.current };
          }
        }
        const 描t0 = performance.now();
        /* 背中越しの視点のあいだは、盤の代わりに与平の背中越しに描く（hitori/senaka.js。兵は盤の一人ずつの絵の兵をそのまま読む）。
           盤を止めているあいだ（速さ〇。合戦の段でないときも）は、与平も止める */
        /* 盤から地へ降りる途中は、釦で降りる・昇るときの行き先（的）へ u を進め、盤に地の眺めを重ねる。
           u が〇.三五に届くまでは、盤を下に描き、地の眺めを別の画布に描いて濃さ（なめらかに〇→一）で重ねる */
        const 降り = 降りRef.current;
        if (降り && 降り.的 != null) {
          const 歩 = dt * 1.15;
          降り.u = 降り.u < 降り.的 ? Math.min(降り.的, 降り.u + 歩) : Math.max(降り.的, 降り.u - 歩);
          if (降り.u === 降り.的) 降り.的 = null;
          降りの段を合わせる();
        }
        const 地 = 背中Ref.current, 降り2 = 降りRef.current, u = 降り2 ? 降り2.u : 1;
        if (遠 && 遠.段 === "支度") {
          遠.据える(camRef.current, W, H, 向きRef.current, !斜め.入);
          if (!触ったRef.current && !降りRef.current && 初めの四角()) { 触ったRef.current = "初め"; const 四角 = 初めの四角(); Object.assign(camRef.current, 遠.収める(...四角, W, H, 向きRef.current, !斜め.入, 0.96, 欄の下Ref.current.丈, 釦の下())); 遠.据える(camRef.current, W, H, 向きRef.current, !斜め.入); }
          if (地 && u >= 1) { 遠.背で始める = true; if (!仕上げRef.current) 仕上げRef.current = { 始: 0 }; } else { 遠.背で始める = false; 仕上げRef.current = null; }
          遠.進める(b, 45);
        }
        if (仕上げRef.current && !(地 && 遠 && u >= 1 && (遠.段 === "支度" || 遠.段 === "済"))) { 仕上げRef.current = null; if (遠) { 遠.焼ms = 6; 遠.仕上げ中 = false; } }      // 盤へ昇った・描けなかったときは、待たずにふだんどおり描く
        const 盤を描く = () => {
          if (遠 && 遠.段 === "済") {
            隠れを据える(); 遠.焼ms = 6;
            遠.据える(camRef.current, W, H, 向きRef.current, !斜め.入);
            if (遠.描く(cv.getContext("2d"), b, { sel: selRef.current, selAll: allRef.current }, dpr, ts)) return;
          } else if (遠 && 遠.段 === "支度") { if (ts - 平描きRef.current < 400) return; 平描きRef.current = ts; }      // 支度のあいだは、平らな地図を間を置いて描く（支度を早く済ませるため）
          平らに描く();
        };
        const 平らに描く = () => drawBattle(cv.getContext("2d"), b, selRef.current, terrainRef.current, camRef.current, W, H, dpr, allRef.current, 跡Ref.current, 城Ref.current, 斜め地, 区Ref.current);
        const 止め = sp === 0 || b.phase !== "fight";
        /* 実際の土地の合戦（野も城攻めも）では、背中越しも俯瞰と同じ描き手で描く（hitori/senaka.js 遠い絵で描く）。盤から降りる途中も一枚の絵のまま、
           写しだけを盤の眺めから肩の後ろへ運ぶので、盤の絵を下に敷いて重ねない */
        const 隠れを据える = () => { const r = 欄の下Ref.current; 遠.隠れ = r.丈 && ts - r.刻 > 320 ? r.丈 : 0; };      // 下の欄が出きってから、隠れた所を描くのをやめる。しまい始めたらすぐ下まで描く
        const 無地を描く = () => { const g = cv.getContext("2d"); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#AEB9B6"; g.fillRect(0, 0, cv.width, cv.height); g.restore(); };
        if (仕上げRef.current && 遠.段 === "支度") 無地を描く();
        else if (地 && 遠 && 遠.段 === "済") {
          const 仕 = 仕上げRef.current; if (仕) { 仕.始 = 仕.始 || ts; 遠.焼ms = 45; 遠.仕上げ中 = true; } else 遠.焼ms = 止め ? 18 : 6;      // 戦を止めているあいだ（開戦の釦を待つあいだなど）は、足りない兵の絵を多めに焼く
          隠れを据える(); if (u < 1) 遠.据える(camRef.current, W, H, 向きRef.current, !斜め.入);
          背中を描く(cv.getContext("2d"), b, 地, W, H, dpr, ts / 1000, 止め || !!仕, 降り2 && u < 1 ? 降り2 : null, terrainRef.current, 地版Ref.current, 遠, { sel: selRef.current, selAll: allRef.current });
          if (仕) { const 計 = 遠.棚 && 遠.棚.計; if (!計 || !(計.欠 + 計.影欠) || ts - 仕.始 > 8000) { 仕上げRef.current = null; 遠.焼ms = 6; 遠.仕上げ中 = false; } 無地を描く(); }
        } else if (地 && u < 寄りで動ける境) {
          盤を描く();
          const 板 = 板Ref.current || (板Ref.current = document.createElement("canvas"));
          if (板.width !== cv.width || 板.height !== cv.height) { 板.width = cv.width; 板.height = cv.height; }
          背中を描く(板.getContext("2d"), b, 地, W, H, dpr, ts / 1000, 止め, 降り2, terrainRef.current, 地版Ref.current);
          const g2 = cv.getContext("2d"), v = Math.max(0, Math.min(1, u / 寄りで動ける境));
          g2.save(); g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalAlpha = v * v * (3 - 2 * v); g2.drawImage(板, 0, 0); g2.restore();
        } else if (地) 背中を描く(cv.getContext("2d"), b, 地, W, H, dpr, ts / 1000, 止め, 降り2 && u < 1 ? 降り2 : null, terrainRef.current, 地版Ref.current);
        /* 背中越しの地（起伏・川の水面）は、盤の地の画（terrainRef）と高さの図から描く（hitori/chi_gl.js） */
        else 盤を描く();
        /* 寄りの途中でも写しが与平に付くように、降り始めの盤の写しの真ん中（降りの写しの盤の側の芯）と盤の写し（camRef）の
           真ん中を、与平に付けて動かす。遊ぶ人の申し出：「添付の視点のときにもコントローラーで動かせるといいなと思います」
           （hitori/senaka.js 寄りで動ける境）。もとは降り始めた所に据えたままだったので、背中越しで歩いたのちに少し引くと、写しが
           降り始めた所のほうへ寄り、与平が画の外へ外れていった。
             ・地に降りきっているあいだは、与平を盤の真ん中に据える所（釦で降りるときと同じ）に据え直す（盤のよそを寄せて
               降りてきても、引けば与平のまわりを見下ろす。地では盤の写しは画に効かないので、据え直しても画は跳ばない）
             ・寄りの途中は、与平が動いたぶんだけ動かす（画が跳ばない）
           盤へ昇りきれば、盤は与平のいるあたりを映す。一人働き（足軽・物頭）だけ。見物（ふだんの合戦）は、これまでどおり
           降りた所に据える */
        if (地 && 降り2 && 地.身分 !== "見物") {
          const 今 = 与平の今(地);
          if (今 && u >= 1) {
            const 真 = 真ん中に据える(今.x, 今.y);
            camRef.current.x = 真.x; camRef.current.y = 真.y; 降り2.盤.x = 真.x; 降り2.盤.y = 真.y;
          } else if (今 && 降り2.与平の所) {
            const dx = 今.x - 降り2.与平の所.x, dy = 今.y - 降り2.与平の所.y;
            if (dx || dy) { 降り2.盤.x += dx; 降り2.盤.y += dy; camRef.current.x += dx; camRef.current.y += dy; }
          }
          if (今) 降り2.与平の所 = { x: 今.x, y: 今.y };
        }
        /* 一コマを描くのに要った時（直近六十コマ）。重さを測るための覗き窓 */
        if (typeof window !== "undefined") {
          const 刻ら = window.__描きの刻 || (window.__描きの刻 = []);
          刻ら.push(performance.now() - 描t0); if (刻ら.length > 60) 刻ら.shift();
        }
        /* 寄ったときの兵の音（地）。兵が一人ずつ描かれるまで寄れば、一人ずつ描く隊のうち画面の
           真ん中にいちばん近い隊の様子で選ぶ（行軍・接戦・突撃・接敵・退却）。引けば止める。
           夜の段・朝の布陣のあいだも止める。半秒に一度判じる */
        if (ts - 地Ref.current > 500) {
          地Ref.current = ts;
          兵の音を掛ける(b.phase === "fight" ? 地の名(一人ずつの先の隊(b)) : null);
        }
      }
      /* 合戦が終わった折に一度だけ、勝ち負けの締めを鳴らす（日没・兵糧攻めへは鳴らさない） */
      if (b.phase === "over") 終わりの締め(b, { mode: ctx.mode, playerIsAtk: ctx.playerIsAtk });
      if (b.phase === "over" && speedRef.current !== 0) setSpeed(0);
      if (ts - uiRef.current > 100) { uiRef.current = ts; force((n) => (n + 1) % 1000); }
      handle = requestAnimationFrame(loop);
    };
    handle = requestAnimationFrame(loop);
    /* 合戦の画面を離れれば音を止める。寄ったときの立体の兵の絵（battle/rittai_fuda.js の棚。多いときで五十メガほど）も畳んで場所を返す
       （次の合戦で寄れば、また焼く） */
    return () => { alive = false; cancelAnimationFrame(handle); 効果を止める(); 立体の札を捨てる(); if (遠Ref.current) { 遠Ref.current.捨てる(); 遠Ref.current = null; } 平らな盤にする(false); };
  }, []);

  const b = bRef.current;
  const 押した所Ref = useRef(null);          // 敵の体を押した所（狙う組を決める）
  const selC = b.corps.find((c) => c.id === sel && !c.dead);

  /* ---- 座標変換とカメラ操作（GDD 8.2 / 15.2） ---- */
  /* 遠近のある眺めが使えるなら、いまのカメラに据えて返す（支度のあいだは平らな地図なので null） */
  const 遠を使う = () => {
    const 遠 = 遠Ref.current, w = wrapRef.current;
    if (!遠 || 遠.段 !== "済" || !w || !w.clientWidth) return null;
    遠.据える(camRef.current, w.clientWidth, w.clientHeight, 向きRef.current, !斜め.入);
    return 遠;
  };
  const 画の点 = (clientX, clientY) => { const r = wrapRef.current.getBoundingClientRect(); return [clientX - r.left, clientY - r.top]; };
  const toField = (clientX, clientY) => {
    const 遠 = 遠を使う(); if (遠) { const 点 = 画の点(clientX, clientY); return { ...遠.地へ(...点), 点 }; }
    const wrap = wrapRef.current, r = wrap.getBoundingClientRect();
    const cam = camRef.current;
    /* 斜めの眺めでは、画の縦から盤の縦へ戻す（地の持ち上げも解く） */
    /* 盤を回した眺めでは、画の横・縦は回した野の上の所。盤の所へ戻す */
    const [cvx, cvy] = 視(cam.x, cam.y);
    const vx = (clientX - r.left - r.width / 2) / cam.s + cvx;
    const 画y = (clientY - r.top - r.height / 2) / cam.s + cvy * 縦の縮み();
    return 盤へ戻す(vx, 画y);
  };
  /* 縮められる限りは、盤の広さで決める。

     二割五分で頭打ちにしていた。標準の野なら全体が映るが、隊数で野を広げたので、
     いちばん縮めても盤の一部しか見えなくなった。全体を見渡せぬのでは、
     どこへ回り込むかも決められない。
     盤が枠に収まる倍率の、さらに九割まで縮められるようにする。 */
  // 新しい絵では、一人ずつが見える深さまで寄れる（関ヶ原だけ・GDD 8.11）
  const 寄りの限り = () => (新絵か(ctx.b) ? 新絵の寄り限り : 3.2);
  const 縮みの限り = () => {
    const w = wrapRef.current;
    if (!w || !w.clientWidth) return 0.25;
    if (遠を使う()) return 遠Ref.current.縮みの限り(w.clientWidth, w.clientHeight, 向きRef.current, !斜め.入);
    const 寸 = 視の寸();
    const 収まる = Math.min(w.clientWidth / 寸.w, w.clientHeight / (寸.h * 縦の縮み()));
    return Math.min(0.25, 収まる * 0.9);
  };
  /* ---- 盤から地へ降りる・地から盤へ昇る（上の 降りRef の説明） ---- */
  const 降りの倍 = 2.6;                     // 盤をいちばん寄せた所から、さらに二.六倍ぶん寄せれば地に着く（車なら九目盛りほど）
  /* 城攻めの盤でも降りられる（背中越しの視点が城の造作を立てて描く：hitori/shiro_senaka.js。遊ぶ人の申し出の C） */
  const 降りられるか = () => !委ねRef.current && (!身分 || bRef.current.phase === "fight");
  /* 降り始めの盤の写し。地の色は、いま描いている盤の画から草地らしい色（緑の勝つ点）を拾って平らにならす
     （hitori/senaka.js 降りの写し：高いところでは地をこの色に寄せる）。拾えなければ寄せない */
  const 盤の地色 = () => {
    if (遠Ref.current && 遠Ref.current.段 === "済") return [150, 162, 100];      // 描く画布から色を拾えないので、草地の色を決めておく
    try {
      const cv = canvasRef.current; if (!cv || !cv.width) return null;
      /* 盤の画を二十四×十六に縮めて写し（大きな画をそのまま読むと重い）、緑の勝つ点だけを平らにならす */
      const 小 = document.createElement("canvas"); 小.width = 24; 小.height = 16;
      const g2 = 小.getContext("2d"); g2.drawImage(cv, 0, 0, 24, 16);
      const d = g2.getImageData(0, 0, 24, 16).data; if (!d || !d.length) return null;
      let r = 0, g = 0, bl = 0, n = 0;
      for (let k = 0; k < d.length; k += 4) if (d[k + 1] > d[k] && d[k + 1] > d[k + 2]) { r += d[k]; g += d[k + 1]; bl += d[k + 2]; n++; }
      return n >= 12 ? [r / n, g / n, bl / n] : null;
    } catch (e) { return null; }
  };
  const 盤の写し = () => { const cam = camRef.current; return { x: cam.x, y: cam.y, s: cam.s, 向き: 遠を使う() ? 向きRef.current : Math.round(向きRef.current) % 4, 傾き: 遠Ref.current && 遠Ref.current.段 === "済" && 遠Ref.current.目 ? Math.sin(遠Ref.current.目.形.俯 * Math.PI / 180) : 縦の縮み(), 地色: 盤の地色() }; };
  /* 地の眺めを据える。一人働きなら与平（物頭なら預かる隊の組）で、与平の態は合戦のあいだ一つを保つ
     （盤へ戻ってまた降りても、居所・体力・勲功はそのまま。盤のあいだ与平は止まっている）。
     ふだんの合戦なら、盤の真ん中にいちばん近い組を、そのつど選んで見物する */
  const 地の態を据える = () => {
    const b2 = bRef.current, cam = camRef.current;
    let 態 = null;
    if (身分) 態 = 一人Ref.current.態 || (一人Ref.current.態 = 背中を始める(b2, 一人Ref.current.隊id, 身分, null, 一人の備え));
    else { const 選 = 寄った所の組(b2, cam.x, cam.y); if (選) 態 = 背中を始める(b2, null, "見物", 選); }
    if (!態) return null;
    態.cam = null; 態.前秒 = 0;
    背中Ref.current = 態;
    return 態;
  };
  const 降りの段を合わせる = () => {
    const 降り = 降りRef.current; if (!降り) return;
    if (降り.u <= 0) { 降りRef.current = null; 背中Ref.current = null; set降り段(null); set背中(false); return; }
    const 段 = 降り.u >= 1 ? "地" : "途中";
    set降り段(段); set背中(段 === "地");
  };
  const 降りを動かす = (du) => {
    const 降り = 降りRef.current; if (!降り) return;
    降り.的 = null; 降り.u = clamp(降り.u + du, 0, 1);
    降りの段を合わせる();
  };
  /* 釦で降りる：盤をいちばん寄せ、与平（物頭なら預かる組）を真ん中に据えてから、なめらかに降りる（〇.九秒ほど） */
  const 釦で降りる = () => {
    if (!降りられるか()) return;
    const 態 = 地の態を据える(); if (!態) return;
    const cam = camRef.current, 所 = 与平の今(態);
    ({ x: cam.x, y: cam.y } = 真ん中に据える(所.x, 所.y)); cam.s = 寄りの限り();
    降りRef.current = { u: 0.001, 的: 1, 盤: 盤の写し() };
    降りの段を合わせる();
  };
  const 釦で昇る = () => { const 降り = 降りRef.current; if (降り) 降り.的 = 0; };
  /* 盤の左下の「背中の視点／盤の視点」の釦（遊ぶ人の申し出：「風雲モード、合戦中に人視点、盤視点が突然押せなくなるバグが
     あります」）。

     もとは click で受けていた。指で遊ぶ端末は、ほかの指を画面に置いたまま（背中越しなら左の方向キーを押さえたまま、盤なら
     盤をなぞっている指があるまま）二本目の指で叩いても、それを click にしない（叩いたことにならない）。本物の頁で、方向キー
     を押さえたまま釦を叩くと、釦に pointerdown・touchstart は届くのに click が来ず、視点が替わらなかった。指を離してから
     叩けば替わるので、遊んでいると「突然押せなくなる」ように見える。

     いまは、突く・受ける・駆けるの釦（hitori/SenakaFuda.jsx）と同じく、指（鼠）が触れた時（pointerdown）に替える。
     鼠で押したときや一本の指で叩いたときは、そのあとに click も来るので、pointerdown で替えた押しの click は捨てる。
     pointerdown を伴わない click（試しが送る click など）は、これまでどおり替える。 */
  const 視点の押しRef = useRef(0);       // pointerdown で視点を替えた刻（直後の click を捨てる）
  const 視点を替える = () => { if (降りRef.current) 釦で昇る(); else 釦で降りる(); };
  const 視点の釦の手当て = {
    onPointerDown: (e) => {
      e.stopPropagation();
      if (e.button > 0) return;                       // 鼠の右・中の釦は替えない
      視点の押しRef.current = Date.now();
      視点を替える();
    },
    onClick: () => {
      if (Date.now() - 視点の押しRef.current < 10000) { 視点の押しRef.current = 0; return; }   // pointerdown で替えた押しの click
      視点を替える();
    },
  };
  /* 風雲モードの合戦は、始めから背中越しで始める（遊ぶ人の申し出：「風雲モードのみ最初から背中越しにしましょう」）。
     盤をいちばん寄せて与平を真ん中に据え、降りきった所から始める。盤へはピンチ・車・釦でこれまでどおり昇れる。
     関ヶ原の試し入り口とふだんの合戦は、これまでどおり盤から始める */
  /* 軍議（物頭・侍大将の風雲の野戦）を開いたときは、合戦が始まるのは軍議を終えてからなので、そこで降りる（上の 軍議を終える） */
  const 始めの降り = () => {
    /* 家老から上で自ら率いる戦（ctx.一人.自ら。総大将の下知で戦う）は、ふだんの合戦と同じく盤から始める */
    if (!一人の備え || 一人の備え.自ら || !降りられるか()) return false;
    const 態 = 地の態を据える(); if (!態) return false;
    const cam = camRef.current, 所 = 与平の今(態);
    ({ x: cam.x, y: cam.y } = 真ん中に据える(所.x, 所.y)); cam.s = 寄りの限り();
    降りRef.current = { u: 1, 的: null, 盤: 盤の写し() };
    降りの段を合わせる();
    return true;
  };
  /* 背中越しで始まれば、足軽から三百人長は開戦の釦を押すまで止めて待つ（上の 開戦待ち）。降りられなければ、これまでどおり始める */
  useEffect(() => {
    const 降りた = 始めの降り();
    if (!開戦を待つ身か) return;
    if (降りた && bRef.current.phase === "fight") { 開戦待ちRef.current = true; set開戦待ち(true); setSpeed(0); }
    else 効果を鳴らす("法螺貝");
  }, []); // eslint-disable-line
  /* 回 … 二本の指の捻りで眺めを回す角、元 … 動く前の指（ui/hineri.js）。捻っているあいだは、動く前の指の真ん中にあった地が、
     いまの指の真ん中へ付いて来るように回す */
  const zoomAt = (k, clientX, clientY, 回 = 0, 元 = null) => {
    const cam = camRef.current;
    /* 降りている途中と地にいるあいだは、寄せれば降り、引けば昇る */
    if (降りRef.current) { 降りを動かす(Math.log(k) / Math.log(降りの倍)); return; }
    const 限り = 寄りの限り();
    const 余り = k > 1 && cam.s * k > 限り && 降りられるか() ? Math.log((cam.s * k) / 限り) / Math.log(降りの倍) : 0;
    const 回す = !!回 && !!遠を使う();
    const before = clientX == null ? null : 回す ? toField(元.x, 元.y) : toField(clientX, clientY);
    if (回す) 向きRef.current = 捻った向き(向きRef.current, 回);
    cam.s = clamp(cam.s * k, 縮みの限り(), 限り); 触ったRef.current = true;
    const 遠 = 遠を使う();
    if (遠 && 回す) 地を指へ(遠, cam, before, ...画の点(clientX, clientY), Math.hypot(clientX - 元.x, clientY - 元.y), 回, k);
    else if (遠) { if (before && !before.空) 遠.合わせる(cam, before, ...画の点(clientX, clientY), 遠.目.D * 2); }      // 指の下の所を、指の下に保つ
    else if (before) {
      const after = toField(clientX, clientY);
      cam.x += before.x - after.x; cam.y += before.y - after.y;
    }
    /* 盤をいちばん寄せた所から、さらに寄せれば地へ降りる（寄せた余りのぶんだけ降りる） */
    if (余り > 0 && 地の態を据える()) { 降りRef.current = { u: 0, 的: null, 盤: 盤の写し() }; 降りを動かす(余り); }
    force((n) => (n + 1) % 1000);
  };
  /* 写しを撮るための取っ手（GDD 15.4）。

     説明書と紹介資料の絵は、描き起こさずに実物から撮る（tools/shots.cjs）。
     ところが「槍の噛み合いを寄って写す」には、盤のどこで槍が合っているかを
     外から知る術がない。釦を押して寄っても、真ん中が空地なら空地が写る。

     そこで、盤そのものと「その只中へ寄る」手だけを窓に出しておく。遊びの側から
     呼ばれることはなく、撮る道具だけが使う。 */
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__合戦 = b;
    /* 背中越しの視点を入れる・切る（撮る道具・試しが使う）。名を渡せば、その名を含む味方の隊の組に与平を立てる */
    window.__背中 = (入, 名) => {
      if (入 === undefined) { const 態 = 背中Ref.current; if (!態) return null; return { 名: 態.名, 組: 態.組.id, ...与平の今(態) }; }   // いまの与平（居所・体力・気力・勲功）
      if (!入) { 降りRef.current = null; 背中Ref.current = null; set降り段(null); set背中(false); return null; }
      let 態;
      if (身分) 態 = 地の態を据える();
      else {
        const 隊 = 名 ? b.corps.find((c) => c.side === "P" && !c.dead && !c.destroyed && c.name.includes(名)) : null;
        態 = 背中を始める(b, 隊 ? 隊.id : selRef.current, "足軽"); if (態) 背中Ref.current = 態;
      }
      if (!態) return null;
      降りRef.current = { u: 1, 的: null, 盤: 盤の写し() }; 降りの段を合わせる();
      return { 名: 態.名, 組: 態.組.id, ...与平の今(態) };
    };
    /* 与平を盤の所（x, y）へ据える。撮る道具・試しが、城の造作や壁の当たりを確かめるのに使う（遊びには使わない） */
    window.__与平を据える = (x, y, 向, 組id) => {
      const 態 = 背中Ref.current; if (!態 || !態.我) return null;
      /* 撮る道具は、与平の属する組も据えられる（写しは組の向きに合わせて回るので、鉄砲組・弓組・騎馬の組のうしろから撮るため） */
      if (組id) { for (const c of b.corps) { const q = (c.squads || []).find((s) => s.id === 組id); if (q) { 態.組 = q; 態.隊 = c; 態.名 = c.name; break; } } }
      態.我.x = x * 歩の尺; 態.我.z = -y * 歩の尺; 態.cam = null;
      if (向 != null) { 態.我.fx = Math.cos(向); 態.我.fz = -Math.sin(向); }        // 盤の角（撮る道具が向きも据える）
      return 与平の今(態);
    };
    /* いまの背中越しの態（与平・写し・視点の回し）。試し（tests/shiten.cjs）が覗く。遊びには使わない */
    window.__背中の態 = () => 背中Ref.current;
    /* 降り始めの盤の写し（降りの写しの盤の側の芯）と盤の写しの真ん中を、試しが覗く（寄りの途中でも写しが与平に付くかを
       確かめる。上の 寄りの途中でも写しが与平に付く）。遊びには使わない */
    window.__降りの盤 = () => (降りRef.current ? { ...降りRef.current.盤, 盤x: camRef.current.x, 盤y: camRef.current.y } : null);
    /* 盤から地へ降りる途中を、撮る道具・試しが据える（u：〇＝盤・一＝地）。降りていなければ、いまの盤から降り始める */
    window.__降り = (u) => {
      if (u === undefined) return 降りRef.current ? 降りRef.current.u : 0;
      if (!降りRef.current) { if (!降りられるか() || !地の態を据える()) return null; 降りRef.current = { u: 0, 的: null, 盤: 盤の写し() }; }
      降りRef.current.的 = null; 降りRef.current.u = clamp(u, 0, 1); 降りの段を合わせる();
      return 降りRef.current ? 降りRef.current.u : 0;
    };
    /* 倍率は絶対値で受ける（一.六なら一.六倍）。寄る先は「いちばん激しく噛んで
       いる隊」とその相手の中ほどである。噛み合い全体の重心を取ると、両軍の
       あいだの空地が真ん中に来てしまう。 */
    /* いま槍を合わせている組の数。撮る道具が「いちばん噛み合った時」を待つのに使う。 */
    window.__噛み = () => b.corps.reduce((n, c) => n + (c.dead || c.destroyed ? 0
      : (c.squads || []).filter((q) => q.engaged && q.men > 0).length), 0);
    /* 名のある隊の将の只中へ寄る。新しい絵（将と馬廻）を撮って検めるために使う。 */
    /* 写しを撮るための取っ手。カメラを盤の所へ据える（斜めの眺めの確かめに使う） */
    /* 隊に下知を出す取っ手（撮る道具が山を登らせたりするのに使う）。縛り・控えも解く */
    /* 撮る道具が盤の速さを決める取っ手（両軍が遠いあいだを早く進めて撮るため）。null で背中越しの速さへ戻す */
    window.__速さ = (v) => { 撮りの速さRef.current = v == null ? null : v; setSpeed(v == null ? 背中の今の速さ() : v); return v; };
    window.__下知 = (名, order, tx, ty) => {
      const c = b.corps.find((x) => !x.dead && !x.destroyed && x.name.includes(名));
      if (!c) return null;
      c.縛り = null; c.控え = false; c.不戦 = false; c.auto = false;
      issueOrder(b, c, { order, tx, ty });
      return { x: Math.round(c.x), y: Math.round(c.y) };
    };
    /* 湿地の見本を撮るための取っ手。沼を一つ足して地を焼き直す（撮る道具だけが使う。足した沼は理の地形にも効きうる） */
    window.__沼を足す = (x, y, r) => { MARSH.push({ x, y, r, seed: 7 }); paintTerrain(); return MARSH.length; };
    window.__向き = (r) => { 向きRef.current = 向きを正す(r); 向きを据える(r, FIELD.w, FIELD.h); force((n) => (n + 1) % 1000); return 向きRef.current; };
    window.__カメラ = (x, y, 倍) => {
      const cam = camRef.current;
      ({ x: cam.x, y: cam.y } = 真ん中に据える(x, y)); cam.s = clamp(倍, 縮みの限り(), 寄りの限り());
      force((n) => (n + 1) % 1000);
      const 丸 = (o) => [Math.round(o.x), Math.round(o.y), Math.round(o.r)];
      return { 丘: HILLS.map(丸), 山: MOUNTAINS.map(丸), 森: FORESTS.map(丸), 林: WOODS.map(丸), 村: VILLAGES.map(丸), 沼: MARSH.map(丸),
        川: 野の川筋().map((r) => ({ 幅: Math.round(r.幅), 節: r.節.filter((_, i) => i % 6 === 0).map((p) => p.map(Math.round)), 渡し: r.渡し })) };
    };
    window.__将へ = (名, 倍 = 4) => {
      const c = b.corps.find((x) => !x.dead && !x.destroyed
        && (名 ? x.name.includes(名) : x.side === "P"));
      if (!c) return null;
      const 所 = { x: c.gx == null ? c.x : c.gx, y: c.gy == null ? c.y : c.gy };
      const cam = camRef.current;
      ({ x: cam.x, y: cam.y } = 真ん中に据える(所.x, 所.y)); cam.s = clamp(倍, 縮みの限り(), 寄りの限り());
      force((n) => (n + 1) % 1000);
      return { 名: c.name, x: Math.round(所.x), y: Math.round(所.y), s: cam.s };
    };
    window.__寄る = (倍 = 1.4) => {
      /* 寄る先は「槍の合っている点」である。隊の重心ではなく、噛んでいる組
         （squad）の居所から取る。両軍の組が入り混じっているのがその場所で、
         隊の重心を取ると両軍のあいだの空地が真ん中に来てしまう。 */
      const 生 = b.corps.filter((c) => !c.dead && !c.destroyed);
      const 点 = [];
      for (const c of 生) {
        for (const q of c.squads || []) {
          if (q.engaged && q.men > 0) 点.push({ x: q.x, y: q.y });
        }
      }
      if (!生.length) return false;
      let cx, cy;
      if (点.length) {
        /* 噛み合いが二か所に分かれていれば、その平均は空地に落ちる。いちばん
           人の密なところを選び、その周りだけで中心を取る。 */
        const 間 = 340;
        let 主 = 点[0], 数 = -1;
        for (const p of 点) {
          const n = 点.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 間).length;
          if (n > 数) { 数 = n; 主 = p; }
        }
        const 群 = 点.filter((q) => Math.hypot(q.x - 主.x, q.y - 主.y) < 間);
        cx = 群.reduce((a2, p) => a2 + p.x, 0) / 群.length;
        cy = 群.reduce((a2, p) => a2 + p.y, 0) / 群.length;
      } else {
        cx = 生.reduce((a2, c) => a2 + c.x, 0) / 生.length;
        cy = 生.reduce((a2, c) => a2 + c.y, 0) / 生.length;
      }
      const cam = camRef.current;
      ({ x: cam.x, y: cam.y } = 真ん中に据える(cx, cy));
      /* 倍率に零以下を渡せば、噛み合っている塊がちょうど収まる寄りを自ら選ぶ。
         塊の広がりを測り、盤の七割に収める。 */
      let 倍2 = 倍;
      if (!(倍 > 0)) {
        const w = wrapRef.current;
        const 群 = 点.length ? 点.filter((q) => Math.hypot(q.x - cx, q.y - cy) < 340) : [];
        const 幅 = 群.length ? Math.max(120, ...群.map((q) => Math.abs(q.x - cx))) * 2 : 600;
        const 丈 = 群.length ? Math.max(120, ...群.map((q) => Math.abs(q.y - cy))) * 2 : 600;
        const vw = w ? w.clientWidth : 1000, vh = w ? w.clientHeight : 800;
        /* 噛み合いだけを画いっぱいにすると、隣の隊も地形も切れて何の戦か分からない。
           塊が画の四割ほどに収まるようにして、周りの戦列も入れる。 */
        倍2 = Math.min(vw * 0.42 / 幅, vh * 0.42 / 丈);
      }
      cam.s = clamp(倍2, 縮みの限り(), 寄りの限り());
      force((n) => (n + 1) % 1000);
      return { 隊: 生.length, 噛み合い: 点.length, x: Math.round(cx), y: Math.round(cy), s: cam.s };
    };
    return () => {
      try { delete window.__与平を据える; delete window.__合戦; delete window.__寄る; delete window.__噛み; delete window.__将へ; delete window.__カメラ; delete window.__向き; delete window.__下知; delete window.__沼を足す; delete window.__速さ; } catch (e) { /* よい */ }
    };
  }, [b]);

  const fitAll = () => {
    const w = wrapRef.current;
    const cam = camRef.current;
    if (遠を使う()) { Object.assign(cam, 遠Ref.current.収める(0, 0, FIELD.w, FIELD.h, w.clientWidth, w.clientHeight, 向きRef.current, !斜め.入, 0.98, 欄の下Ref.current.丈, 釦の下())); force((n) => (n + 1) % 1000); return; }
    cam.x = FIELD.w / 2; cam.y = FIELD.h / 2;
    const 寸 = 視の寸();
    if (w) cam.s = clamp(Math.min(w.clientWidth / 寸.w, w.clientHeight / (寸.h * 縦の縮み())) * 0.98, 縮みの限り(), 寄りの限り());
    force((n) => (n + 1) % 1000);
  };
  // 隊のどこを押しても選べるようにする。50人組の広がりと、頭上の武将名の札を当たり判定にする。
  const hitCorps = (p, ownOnly, 点) => {
    const sc = Math.max(0.25, camRef.current.s);
    const cands = b.corps.filter((c) => !c.dead && !c.destroyed && (!ownOnly || c.side === "P"));
    const 遠 = 点 && 遠を使う(); if (遠) return 遠.隊を当てる(...画の点(点.clientX, 点.clientY), cands);
    let best = null, bd = 1e9;
    for (const c of cands) {
      // 武将名の札（隊の少し上）
      const lw = 46 / sc, lh = 13 / sc, ly = c.y - 30 / sc;
      if (Math.abs(p.x - c.x) < lw && Math.abs(p.y - ly) < lh) return c;
      // 50人組の広がり
      let d = Math.hypot(c.x - p.x, c.y - p.y);
      for (const q of c.squads) {
        if (q.men <= 0) continue;
        const dq = Math.hypot(q.x - p.x, q.y - p.y);
        if (dq < d) d = dq;
      }
      const R = Math.max(26 / sc, 30);
      if (d < R && d < bd) { bd = d; best = c; }
    }
    return best;
  };

  const pointerOf = (e) => (e.touches && e.touches.length ? e.touches[0] : e.changedTouches ? e.changedTouches[0] : e);
  const onDown = (e) => {
    if (e.touches && e.touches.length === 2) {
      const [a, c2] = [e.touches[0], e.touches[1]];
      gesture.current = { mode: "pinch", ...捻り始め(二本の指(a, c2)) };
      return;
    }
    const p = pointerOf(e);
    const f = toField(p.clientX, p.clientY);
    const own = hitCorps(f, true, p);
    /* 部隊の上から始めたドラッグは移動・布陣、そのほかはカメラ移動（GDD 8.2）。

       ただし「選んでいる隊」の上から始めたときだけである。何も選んでいない
       のに盤を指でなぞると、たまたま指の下にいた隊が勝手に歩き出していた。
       寄った画では画面の大半が隊なので、盤を少し動かすたびに命令が飛ぶ。
       選んでいない隊は、掴んでも動かない――選ぶのが先である。 */
    const 掴める = !柵結いRef.current && !所選びRef.current && own && (allRef.current || selRef.current === own.id);   // 柵を結っている間は隊を掴まない
    gesture.current = {
      mode: 掴める ? "unit" : "camera", corps: 掴める ? own : null, moved: 0,
      sx: p.clientX, sy: p.clientY, camX: camRef.current.x, camY: camRef.current.y, 掴: f, lx: p.clientX, ly: p.clientY,
    };
  };
  const onMove = (e) => {
    const g = gesture.current;
    if (!g) return;
    if (降りRef.current && g.mode !== "pinch") return;   // 降りているあいだは盤を動かさない
    if (g.mode === "pinch" && e.touches && e.touches.length === 2) {
      /* 隔たりで拡げ縮め、傾きで回す（ui/hineri.js） */
      const { 倍, 回, 元 } = 捻りを読む(g, 二本の指(e.touches[0], e.touches[1]));
      if (回 && !降りRef.current && !遠を使う()) {      // 平らな地図は四方からしか描けないので、六十度捻るごとに隣の向きへ
        g.余 += 回; if (Math.abs(g.余) > 四方の捻り) { 向きRef.current = 向きを据える(Math.round(向きRef.current) + Math.sign(g.余), FIELD.w, FIELD.h); g.余 = 0; }
      }
      zoomAt(倍, g.指.x, g.指.y, 回, 元);
      return;
    }
    const p = pointerOf(e);
    g.moved = Math.max(g.moved, Math.hypot(p.clientX - g.sx, p.clientY - g.sy));
    if (g.mode === "camera") {
      const cam = camRef.current, 遠 = 遠を使う(); 触ったRef.current = true;
      /* 遠近のある眺めでは、つかんだ所を指の下に保つ（空をつかんだら、指の動いたぶんだけずらす） */
      if (遠) {
        const dx = p.clientX - g.lx, dy = p.clientY - g.ly; g.lx = p.clientX; g.ly = p.clientY;
        if (g.掴 && !g.掴.空) 遠.合わせる(cam, g.掴, ...画の点(p.clientX, p.clientY), 3.5 * Math.hypot(dx, dy) / cam.s); else 遠.ずらす(cam, dx, dy);
        return;
      }
      /* 引いた分だけ、回した眺めの上で動かしてから盤の所へ戻す */
      const [vx, vy] = 視(g.camX, g.camY);
      const [x, y] = 視から盤(vx - (p.clientX - g.sx) / cam.s, vy - (p.clientY - g.sy) / (cam.s * 縦の縮み()));
      cam.x = x; cam.y = y;
    }
  };
  /* 柵を結う（GDD 8.12。battle/saku.js）。布陣のあいだ、受け手だけ。一度目の押しで始点、二度目で線を引く。
     結える長さは兵の数÷十二歩。自陣（青い帯）の中に、淵・塀・柵を跨がずに結う */
  const 柵を結う押し = (f) => {
    if (!結えるか(b, "P")) { set咎め("柵は布陣のあいだ、受け手だけが結える。"); return; }
    const 始 = b.柵結い始点;
    if (!inOwnZone(b, f.x, f.y)) { set咎め("柵は自陣（青い帯の中）に結う。"); return; }
    if (!始) { b.柵結い始点 = { x: f.x, y: f.y }; force((n) => (n + 1) % 1000); return; }
    const 長 = Math.hypot(f.x - 始.x, f.y - 始.y);
    if (長 < 10) { b.柵結い始点 = null; force((n) => (n + 1) % 1000); return; }   // 同じ所を押せば取り消し
    const 残 = 結える長さ(b, "P") - 結った長さ(b.柵, "P");
    if (長 > 残 + 0.5) { set咎め(`${b.柵の銭 && b.柵の銭.蔵 / 一歩の費え <= 結える長さ(b, "P") + 1 ? "蔵の金" : "結える長さ"}が足りない（残り${Math.max(0, Math.floor(残))}歩、この線は${Math.round(長)}歩）。`); return; }
    if (!結える地か(始.x, 始.y, f.x, f.y)) { set咎め("淵や塀、柵の上には結えない。"); return; }
    柵を足す(b.柵, "P", 始.x, 始.y, f.x, f.y);
    b.柵結い始点 = null;
    force((n) => (n + 1) % 1000);
  };
  /* 要所の守り（battle/corps.js makeDetachment）の置き場を、地図で選ぶ。釦を入れると、置ける橋・瀬・狭い口に輪が出るので、守りたい所の近くを押す。
     采配が守りを出すときの条件（battle/kaname.js 守る要所）には縛られない */
  const 所を選ぶ押し = (f) => {
    const c = b.corps.find((x) => x.id === 所選びRef.current); if (!c || c.dead || c.destroyed) { 所選びを(null); return; }
    let 良 = null; for (const z of 守れる所(b)) { const d = Math.hypot(z.x - f.x, z.y - f.y); if (d < Math.max(200, 44 / Math.max(0.05, camRef.current.s)) && (!良 || d < 良.d)) 良 = { d, z }; }
    if (!良) { set咎め("輪の付いた橋・浅瀬・狭い口の近くを押す。"); return; }
    if (!detachOptions(b, c).some((o) => o.ok && o.key === "橋渡河点防衛") || !makeDetachment(b, c, "橋渡河点防衛", { 所: 良.z })) set咎め("この隊からは、いま守りを割けない。");
    所選びを(null); force((n) => (n + 1) % 1000);
  };
  /* 軍議の伏兵（battle/sakusen.js）。布陣のあいだ、地図の輪を押して、隠れる所を選ぶ。選んでいる輪を押したときは、隊を選ぶ押しのまま */
  const 伏せ場を選ぶ押し = (f) => {
    const 策 = b.作戦 && b.作戦.P; if (!軍議ありRef.current || 身分 || !策 || 策.鍵 !== "伏兵" || !策.場) return false;
    let 良 = null; for (const z of 策.場) { const d = Math.hypot(z.x - f.x, z.y - f.y); if (d < Math.max(110, 34 / Math.max(0.05, camRef.current.s)) && (!良 || d < 良.d)) 良 = { d, z }; }
    if (!良 || Math.hypot(良.z.x - 策.所.x, 良.z.y - 策.所.y) < 1) return false;
    作戦を決める(b, "P", "伏兵", { 隊: 策.隊, 所: 良.z }); 作戦を量る();
    return true;
  };
  /* 布陣で隊を置く。渡れない水の上には置かず、水際で隊がはみ出すなら陸へ寄せる（battle/corps.js 陸に置く） */
  const 布陣の内か = (x, y) => inOwnZone(b, x, y) && (!b.朝の布陣 || passable(x, y));
  const 陸へ置く = (c, x, y) => {
    const 咎 = 陸に置く(c, x, y, 布陣の内か);
    if (咎 === "水") set咎め("渡れない水の上には、隊を置けない。");
    else if (咎 === "狭い") set咎め("水際に近く、隊が陸に並びきらない。");
  };
  /* 押した所の門。遠近のある眺めでは、門の札か、画の上で門にいちばん近い所を押したかで選ぶ（f.点 … 押した画面の点。toField が添える） */
  const 押した所の門 = (f) => { const 遠 = f.点 && 遠を使う(); return 遠 ? 遠.門を当てる(...f.点, 押せる門(b.map)) : 押した門(b.map, f.x, f.y, Math.max(60 * fieldScale(), 44 / Math.max(0.4, camRef.current.s))); };
  const orderTo = (c, f, foe, 門を見る = true) => {
    c.task = null;                       // 手動命令は分遣任務より優先する
    if (faceRef.current) {
      /* 前進はせず、その場で向きだけ変えて陣形を組み直す。

         もとはここで c に直に書き込んでいた。issueOrder を通さないので
         「手ずから命じた隊は委任を離れる」の一行が働かず、隊は委任のまま
         残る。采配は〇.六秒ごとに諸隊へ下知するので、転回はその場で
         「移動」などに書き換えられ、向きは変わらなかった。

           測り（十秒後）   直す前：order 移動・向き 257度 → 228度（東を向かず）
                            直した後：order 待機・向き 0度（東を向く）

         向きが変われば、組の座席は placeSquads が向きごと回すので、
         陣形そのものが押した方角へ向き直る。 */
      if (指図の縛り(b, c)) { set咎め(指図の縛り(b, c)); setFace(false); return; }
      転回させる(b, c, f.x, f.y);
      下知の音(b, c, "転回");                  // 向きを変える下知も陣太鼓（合戦の最中だけ）
      setFace(false);
      return;
    }
    if (b.phase === "deploy") {
      /* 筋書きの一戦は、布陣を動かせない（GDD 8.9）。
         関ヶ原の隊は当時の布陣図どおりに置いてある。並べ替えられては、
         史実の布陣から始めるという肝が消える。陣形と向きだけは決められる。 */
      /* 天下分け目（battle/wakemeikusa.js）も筋書きの印を立てて陣立てどおりに置くが、史実の
         布陣ではない。もとは天下分け目でも「史実のまま」と咎めていた */
      if (b.筋書き) {
        set咎め(b.分け目 ? "この戦の布陣は陣立てのままである。陣形と向きだけ決められる。"
          : "この戦の布陣は史実のままである。陣形と向きだけ決められる。");
        return;
      }
      /* 朝の布陣（数日がかりの城攻め）では、城方は城の内にも外にも置ける。塀や門の上には置かない */
      if (布陣の内か(f.x, f.y)) {
        陸へ置く(c, f.x, f.y);
        if (伏兵を動かした(b, "P", c)) set咎め("森や村の外へ出したので、伏兵の作戦はやめた。");
        作戦を量る();
      }
      return;
    }
    if (foe) {
      /* 押した所にいちばん近い敵の組へ向かう（間延びした隊なら。battle/corps.js 狙う所。芯へ向かうと、
         間延びした隊の端へ引かれる） */
      const 組0 = 狙いの組(foe, f.x, f.y);
      const 組 = 狙う所({ x: c.x, y: c.y, 狙い組: 組0 ? 組0.id : null }, foe);
      const d = Math.hypot(c.x - 組.x, c.y - 組.y) || 1;
      // 指示したときはまっすぐ向かう。森へ入れ、山を登れ、川を渡れという命令もありうる。
      const gx = 組.x + ((c.x - 組.x) / d) * 38, gy = 組.y + ((c.y - 組.y) / d) * 38;
      下知(b, c, { order: "接戦", tx: gx, ty: gy });
    } else {
      /* 城攻めの寄せ手が門を押したら、その門を破りに向かわせる（「この門へ」と同じ）。城の中で
         塀の向こうを押したら、塀を回り込む道を引く（battle/corps.js 城の中を動かす）。遊ぶ側の申し出は
         「門を選んで攻撃させたりする場合、城の壁などにぶつかってしまいうまく対象の門にたどり着けない」
         であった。もとはどちらもまっすぐの「移動」で、塀に当たって止まった */
      const 門 = isCastle && iAmAttacker && 門を見る ? 押した所の門(f) : null;
      if (門) { castleGo(c, "門を破る", 門); return; }
      c.siegeAuto = false; c.gate = null;
      if (isCastle) { 城の中を動かす(b, c, f.x, f.y, 下知); return; }
      下知(b, c, { order: "移動", tx: f.x, ty: f.y });
    }
  };
  // 指の追跡が断たれたとき。掴んだままにしない。
  const onCancel = () => { gesture.current = null; };
  const onUp = (e) => {
    const g = gesture.current; gesture.current = null;
    if (!g || g.mode === "pinch" || 降りRef.current) return;
    const p = pointerOf(e);
    const f = toField(p.clientX, p.clientY);
    if (g.mode === "unit" && g.moved > 8) { if (!f.空) orderTo(g.corps, f, null); return; }   // 部隊ドラッグ＝移動／布陣（遠近のある眺めで、空へ引いたときは何もしない）
    if (g.moved > 8) return;                                                       // カメラ移動だった
    if (柵結いRef.current && b.phase === "deploy") { 柵を結う押し(f); return; }   // 柵を結う（下の 柵を結う押し）
    if (b.phase === "deploy" && !f.空 && 伏せ場を選ぶ押し(f)) return;              // 軍議の伏兵：輪を押して、隠れる所を選ぶ
    if (所選びRef.current) { if (!f.空) 所を選ぶ押し(f); return; }                 // 要所の守りの置き場を選ぶ
    /* 狙い札を先に見る（GDD 8.2）。

       敵をタップして差し向ける仕掛けは、隊が重なると押せなかった。槍を合わせて
       いる敵はなおさらで、味方の駒と重なって指が届かない。味方の隊を選んでいる
       あいだ、敵の名札を「狙い札」として押せるようにしてある（draw.js）。
       札は重ならぬよう逃がして並べてあるので、団子になっていても押し分けられる。 */
    const 札 = (() => {
      const wrap = wrapRef.current; if (!wrap || !b.狙い札) return null;
      const r = wrap.getBoundingClientRect();
      const px = p.clientX - r.left, py = p.clientY - r.top;
      const hit = b.狙い札.find((t) => px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h);
      return hit ? b.corps.find((c) => c.id === hit.id) : null;
    })();
    const own = 札 ? null : hitCorps(f, true, p);
    if (own && !allRef.current) { pickCorps(sel === own.id ? null : own.id); setFoeSel(null); return; }  // 再タップで解除
    const 遠 = 遠を使う(), 見える敵 = (c) => !c.dead && !c.destroyed && c.side === "E" && c.seen;
    const foe = 札 || (遠 ? 遠.芯で当てる(...画の点(p.clientX, p.clientY), b.corps.filter(見える敵), 42)
      : b.corps.find((c) => 見える敵(c) && Math.hypot(c.x - f.x, c.y - f.y) < 42 / Math.max(0.4, camRef.current.s)));
    /* 敵の隊を押したら、その隊の帳面を開く（GDD 8.2）。
       これまでは、自隊を選んでいるときだけ「そこへ攻めかかれ」の意味しか持たず、
       何も選んでいなければただの移動先になっていた。敵の様子を検めてから
       どの隊をぶつけるか決める、という手が打てなかった。 */
    if (foe) { setFoeSel(foe.id); 効果を鳴らす("敵を選ぶ"); } else setFoeSel(null);
    /* 敵の体を押した所を控える（名札を押したときは控えない）。敵の帳から突撃や接戦を命じたとき、
       押した所にいちばん近い組を狙う（battle/corps.js 狙う所） */
    押した所Ref.current = foe && !札 ? { id: foe.id, x: f.x, y: f.y } : null;
    if (foe && !selC && !allRef.current) return;         // 自隊を選んでいなければ、見るだけ
    if (allRef.current) {
      // 全部隊選択中は、まとまりを保ったまま全隊へ同じ目標を与える
      const live = b.corps.filter((c) => c.side === "P" && !c.dead && !c.destroyed && !c.routed);
      const cx = live.reduce((a, c) => a + c.x, 0) / Math.max(1, live.length);
      const cy = live.reduce((a, c) => a + c.y, 0) / Math.max(1, live.length);
      const 的 = 札 ? { x: 札.x, y: 札.y } : f;
      /* 門を押したなら、どの隊もその門へ（順は門前の列で決まる） */
      const 門 = !foe && isCastle && iAmAttacker ? 押した所の門(f) : null;
      if (門) { for (const c of live) if (!c.detach) castleGo(c, "門を破る", 門); return; }
      for (const c of live) orderTo(c, { x: 的.x + (c.x - cx), y: 的.y + (c.y - cy) }, foe, false);
      return;
    }
    if (!selC || (f.空 && !札 && !(isCastle && iAmAttacker && b.phase === "fight" && 押した所の門(f)))) return;
    orderTo(selC, 札 ? { x: 札.x, y: 札.y } : f, foe);
  };

  /* 一括命令（GDD 8.2）。

     もとは c.order へ直に書き込んでいた。命令は入るが、委任（c.auto）が
     解けないので、采配の次の刻に残らず上書きされる――遊ぶ側には「全軍弓優先を
     押したのに射撃をしない」としか見えない。遊ぶ側の申し出は「射撃の修正が
     ちゃんと入っているか。やはり射撃をしていないように思う」であった。

     一括命令も手ずからの下知である。一隊ずつと同じ道（corpsOrder → 下知 →
     issueOrder）を通す。委任が解け、持ち場も組み直され、射撃なら弓と鉄砲が
     前に出る。 */
  const allOrder = (o) => {
    for (const c of b.corps) {
      if (c.side !== "P" || c.dead || c.destroyed || c.routed) continue;
      // 旗色の定まらぬ隊と、山を押さえて動けぬ隊には、一括命令も届かない
      if (c.日和見 || 指図の縛り(b, c)) continue;
      if (o === "撤退") { c.task = null; 退かせる(b, c, true); continue; }   // 一斉に退けば統制は保たれる
      corpsOrder(c, o);
    }
    if (o === "撤退") { b.retreat = "P"; b.orderly = true; b.log.push({ t: b.t, text: "全軍に退き鉦。統制を保って戦場を離れる。" }); }
  };

  /* 兵の数には、去就の定まらぬ隊を数えない（GDD 8.9）。
     松尾山と南宮山の四万五千まで味方に数えては、いま槍を合わせられる兵が
     いくらなのか分からない。旗色が決まれば、そこで数に入る。 */
  const livingP = b.corps.filter((c) => c.side === "P" && !c.dead && !c.destroyed && !c.日和見);
  const pMen = livingP.reduce((s, c) => s + corpsMen(c), 0);
  const eMen = b.corps.filter((c) => c.side === "E" && !c.dead && !c.destroyed && !c.日和見 && (c.seen || !c.ambush))
    .reduce((s, c) => s + corpsMen(c), 0);
  const 日和見の兵 = b.corps.filter((c) => c.日和見 && !c.dead && !c.destroyed)
    .reduce((s, c) => s + corpsMen(c), 0);
  const pMor = Math.round(livingP.reduce((s, c) => s + c.morale, 0) / Math.max(1, livingP.length));
  const opts = selC && !selC.detach ? detachOptions(b, selC) : [];
  const stop = (e) => e.stopPropagation();

  // 選択中の一隊へ個別命令を出す（GDD 8.2 の一括命令と対で使う）
  const nearestFoe = (c) => {
    const foes = b.corps.filter((x) => x.side === "E" && !x.dead && !x.destroyed && x.seen);
    if (!foes.length) return null;
    return foes.reduce((a, x) => (Math.hypot(x.x - c.x, x.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? x : a), foes[0]);
  };
  /* 伏兵の釦（GDD 8.7）。

     もとは布陣の帳にしかなく、しかも「いま森の上に立っているとき」だけ押せた。
     布陣のとき隊は横に並べて置かれるので、たまたま森に立っていることは稀である。
     押せる目のないまま、委ねた隊が采配の判断で勝手に伏せられていた。
     プレイヤーが選べぬのに強いられるのでは、策とは言えない。

     いまは、
       ・森・林・集落のうち自軍に近い半分にいるなら、その場で伏せる
       ・そうでないなら、手近な伏せ場へ向かわせる（着いたら伏せる）
       ・伏せている隊は、押せば解ける。解いた隊を采配が伏せ直すことはない
     合戦中の帳にも同じ釦を出す。 */
  const 伏兵の釦 = (c) => {
    if (!c || isCastle) return null;
    /* 軍議で伏兵の策を献じた主人公の組下の隊（hitori/gungi.js）は、献じた主人公が策士（伏せを解ける） */
    const 策 = 伏兵の策士(b, c.side) || (c.組下の隊 && b.軍議 && b.軍議.策 === "伏兵" ? { name: c.gen.name } : null);
    const 伏せ中 = c.ambush && !c.revealed;
    const 向かい中 = !!c.伏せ場;
    const ここで置ける = 伏兵に置ける(b, c);
    const 場 = 策 && !ここで置ける ? 伏せ場を探す(b, c, 1200) : null;
    const 訳 = !策 ? "知略七十八以上の将が軍におらぬ"
      : 伏せ中 ? "押すと伏兵を解く"
        : 向かい中 ? "伏せ場へ向かっている。押すと取りやめる"
          : ここで置ける ? `${策.name}の献策：この木立に伏せる`
            : 場 ? `${策.name}の献策：手近な木立へ回って伏せる`
              : "自軍に近い半分に、伏せられる森・林・集落がない";
    const 押せる = !!策 && (伏せ中 || 向かい中 || ここで置ける || !!場);
    return (
      <button className={`btn sm ${伏せ中 || 向かい中 ? "on" : ""}`}
        disabled={!押せる} title={訳}
        onClick={() => {
          if (伏せ中 || 向かい中) {
            c.ambush = false; c.revealed = true; c.伏せ場 = null;
            c.伏兵無用 = true;                     // 采配が伏せ直さぬように
            下知(b, c, { order: "待機", tx: c.x, ty: c.y });
          } else if (ここで置ける) {
            c.ambush = true; c.revealed = false; c.伏せ場 = null; c.伏兵無用 = false;
            下知(b, c, { order: "待機", tx: c.x, ty: c.y });
            b.log.push({ t: b.t, text: `${c.gen.name}隊が木立に伏せた。` });
          } else if (場) {
            c.伏せ場 = 場; c.伏兵無用 = false;
            下知(b, c, { order: "移動", tx: 場.x, ty: 場.y });
            b.log.push({ t: b.t, text: `${c.gen.name}隊が木立へ回り、身をひそめる。` });
          }
          force((n) => (n + 1) % 1000);
        }}>
        {伏せ中 ? "伏兵を解く" : 向かい中 ? "伏せ場へ向かう（押すと取消）" : "伏兵に置く"}
      </button>
    );
  };

  const corpsOrder = (c, o) => {
    if (c && isCastle && o !== "待機") { c.siegeAuto = false; c.gate = null; }
    if (!c || c.dead || c.destroyed || c.routed) return;
    c.task = null;
    c.狙い = null; c.狙い組 = null;      // 別の命令を出せば、名指しの狙いは解ける
    const t = nearestFoe(c);
    const 近い敵 = (self) => {
      let 近 = null, nd = 1e9;
      for (const o of b.corps) {
        if (o.side === self.side || o.dead || o.destroyed || o.routed) continue;
        if (o.ambush && !o.revealed) continue;
        const d = Math.hypot(o.x - self.x, o.y - self.y);
        if (d < nd) { nd = d; 近 = o; }
      }
      return 近;
    };
    const standoff = (foe, gap) => {
      const d = Math.hypot(c.x - foe.x, c.y - foe.y) || 1;
      return { tx: foe.x + ((c.x - foe.x) / d) * gap, ty: foe.y + ((c.y - foe.y) / d) * gap };
    };
    let patch;
    /* 前進と後退は、隊の向いている方を前として動かす（向き直っている途中なら、向き直る先を前とする） */
    const 前向 = c.faceTo != null ? c.faceTo : c.facing != null ? c.facing : -Math.PI / 2;
    const 向きへ = (歩) => ({ tx: clamp(c.x + Math.cos(前向) * 歩, 60, FIELD.w - 60), ty: clamp(c.y + Math.sin(前向) * 歩, 60, FIELD.h - 60) });
    if (o === "前進") { c.wp = null; patch = { order: "前進", ...向きへ(190) }; }
    else if (o === "接戦") patch = { order: "接戦", ...(t ? standoff(t, 38) : { tx: c.tx, ty: c.ty }) };
    else if (o === "突撃") patch = { order: "突撃", chargeT: c.formation === "鋒矢" ? 26 : 16, ...(t ? standoff(t, 20) : {}) };
    else if (o === "射撃") {
      /* 射撃は「間合いを取って撃つ」下知である。名指しの敵があればその敵へ、
         なければいちばん近い敵へ、得物の届く所まで寄る（engine が毎刻
         取り直すので、ここで決めるのは出だしの行き先だけでよい）。 */
      let 届 = 0;
      for (const q of c.squads) { if (q.men > 0) 届 = Math.max(届, ARM_STATS[q.type].range); }
      const 的 = t || 近い敵(c);
      patch = (届 > 0 && 的)
        ? { order: "射撃", ...standoff(的, Math.min(Math.hypot(c.x - 的.x, c.y - 的.y), 届 * 0.88)) }
        : { order: "射撃", tx: c.x, ty: c.y };
    }
    else if (o === "守備") patch = { order: "守備", formation: "方陣", tx: c.x, ty: c.y, reformT: reformTime(c.gen) };
    else if (o === "後退") {
      if (t) { const d = Math.hypot(c.x - t.x, c.y - t.y) || 1;
        patch = { order: "移動", tx: c.x + ((c.x - t.x) / d) * 170, ty: c.y + ((c.y - t.y) / d) * 170 }; }
      else patch = { order: "移動", ...向きへ(-170) };
    } else patch = { order: "待機", tx: c.x, ty: c.y };
    下知(b, c, patch);
    force((n) => (n + 1) % 1000);
  };
  /* 名指しで攻めかかる（GDD 8.2）。
     この隊は、あの敵の隊に当たれ、という命令。敵が動けば狙いも動く（ai.js）。 */
  const 狙って命じる = (c, foe, o) => {
    if (!c || !foe || c.dead || c.destroyed || c.routed) return;
    c.task = null; c.狙い = foe.id;
    if (isCastle) { c.siegeAuto = false; c.gate = null; }
    /* 狙う組（battle/corps.js 狙う所）。敵の体を押していれば押した所の組、名札や敵の帳からなら
       こちらの隊にいちばん近い組。敵の隊の芯へ向かうと、間延びした隊の端へ引き寄せられる */
    const 押 = 押した所Ref.current && 押した所Ref.current.id === foe.id ? 押した所Ref.current : null;
    const 組0 = 押 ? 狙いの組(foe, 押.x, 押.y) : 狙いの組(foe, c.x, c.y);
    const 組 = 狙う所({ x: c.x, y: c.y, 狙い組: 組0 ? 組0.id : null }, foe);
    const d = Math.hypot(c.x - 組.x, c.y - 組.y) || 1;
    const 間 = o === "突撃" ? 20 : o === "射撃" ? Math.min(d, 150) : 38;
    const patch = { order: o, target: foe.id, 狙い: foe.id, 狙い組: 組0 ? 組0.id : null,
      tx: 組.x + ((c.x - 組.x) / d) * 間, ty: 組.y + ((c.y - 組.y) / d) * 間 };
    if (o === "突撃") patch.chargeT = c.formation === "鋒矢" ? 26 : 16;
    下知(b, c, patch);
    notify(b, `${c.gen.name}隊が${foe.gen.name}隊へ${o}。`, "info");
    force((n) => (n + 1) % 1000);
  };

  const changeForm = (c, f) => {
    if (!c || c.formation === f) return;
    c.formation = f;
    陣形の音(b);                                // 合戦の最中に陣形を選び直せば陣太鼓
    /* 遊ぶ側が選んだ陣形には印をつける。采配は開戦の一手目で兵力差を見て
       陣形を選び直すので、印がないと、布陣のときに選んだ陣がその場で
       書き換えられてしまう（選んだそばから鶴翼や魚鱗になっていた）。 */
    c.陣を選んだ = true;
    c.reformT = reformTime(c.gen);   // 統率が高いほど速く組み直せる
    placeSquads(c, b.phase === "deploy");
    if (b.phase === "deploy" && !b.筋書き) 陸へ置く(c, c.x, c.y);      // 陣形を変えて、端の組が水の上へ出ないように
    force((n) => (n + 1) % 1000);
  };
  const ORDERS = ["前進", "接戦", "突撃", "射撃", "守備", "後退", "待機"];
  const isCastle = ctx.mode === "castle" && !!b.map;
  const iAmAttacker = b.attacker === "P";
  // 城攻めの命令。門・本丸・施設を目標に据える。
  const castleGo = (c, kind, gate) => {
    const m = b.map;
    if (!m || !c) return;
    if (kind === "門を破る") {
      /* 中身は battle/corps.js 門へ向かわせる（試験から同じ道を通せるよう、そちらへ移した） */
      門へ向かわせる(b, c, gate, 下知);
    } else if (kind === "本丸へ") {
      /* 本丸の門が開いていれば本丸へ。閉じていれば門を破りに行き、破ったら次の門へ、
         本丸の門が破れたら本丸へと自ら進む（engine.js 門を破ったら次へ） */
      const wp = 本丸への道(m, c.x, c.y);
      if (wp && wp.length) {
        c.gate = null; c.siegeAuto = true; c.本丸攻め = true; c.本丸刻 = b.t + 5;
        下知(b, c, { order: "前進", tx: wp[0].x, ty: wp[0].y, keepPath: true });
        c.wp = wp;
      } else castleGo(c, "門を破る");
    } else if (kind === "施設を崩す") {
      c.siegeAuto = false;
      const cand = m.fac.filter((f) => f.hp > 0 && (f.出城 ? 出城が保つ(m) : f.layer === 0 ? m.layers[0].gates.some((x) => x.broken)
        : m.layers[f.layer].gates.some((x) => x.broken || gateReachable(m, x))));
      const f = cand.sort((x, y2) => Math.hypot(x.x - c.x, x.y - c.y) - Math.hypot(y2.x - c.x, y2.y - c.y))[0];
      if (f) 城の中を動かす(b, c, f.x, f.y, 下知, "前進");     // 塀の向こうの施設へは、塀を回り込む道で
      else castleGo(c, "門を破る");
    }
    force((n) => (n + 1) % 1000);
  };
  const castleAll = (kind) => {
    const 隊ら = b.corps.filter((c) => c.side === "P" && !c.dead && !c.destroyed && !c.routed && !c.detach);
    /* 全軍で門を破るときは、いま攻められる輪の門へ満遍なく分ける（battle/castleMap.js 攻め口を割り振る）。
       もとはどの隊もいちばん近い門へ向かい、七隊がみな大手門ひとつに並んだ。門を名指しした隊は、
       その門が破れるまでそのまま向かう */
    const 決 = kind === "門を破る" && b.map
      ? 攻め口を割り振る(b.map, 隊ら.filter((c) => !(c.gate && !c.gate.broken
        && (c.gate.出城 ? 出城が保つ(b.map) : gateReachable(b.map, c.gate)))), 隊ら)
      : null;
    for (const c of 隊ら) castleGo(c, kind, 決 ? 決.get(c) : undefined);
  };
  const CASTLE_ORDERS = ["門を破る", "本丸へ", "施設を崩す"];
  // 城方は門を閉ざして守る。外へ出るのは「打って出る」を選んだときだけ。
  const sortieOut = (c) => {
    if (!c || !b.map || iAmAttacker) return;
    const m = b.map;
    /* 出城にいる隊は、出城の門を開いて出る。戻るときも出城へ戻る（下の sortieBack） */
    const 出城から = 出城が保つ(m) && 出城の内か(m, c.x, c.y, 20);
    let li = 0;
    for (let i = m.layers.length - 1; i >= 0; i--) {
      if (inLayer(m, m.layers[i], c.x, c.y)) { li = i; break; }
    }
    const 輪 = 出城から ? m.出城 : m.layers[li];
    const gt = 輪.gates[0];
    const a2 = axisOf(輪, gt);
    const p2 = fromUV(m, a2, gt.off, a2.half + m.t + (出城から ? m.出城.堀 : 0) + 90);
    c.sortie = true; c.holdGate = null; c.出た門 = 出城から ? gt : null;
    下知(b, c, { order: "移動", tx: p2.x, ty: p2.y });
    notify(b, `${c.gen.name}隊が城門を開いて討って出た。`, "info");
    force((n) => (n + 1) % 1000);
  };
  const sortieBack = (c) => {
    if (!c || !b.map) return;
    c.sortie = false;
    const m = b.map, g0 = c.出た門;
    if (g0 && 出城が保つ(m)) {                // 出城から出た隊は出城の門の内へ戻り、また出城を守る
      const a0 = axisOf(m.出城, g0), p0 = fromUV(m, a0, g0.off, a0.half - 30);
      c.holdGate = g0; c.出た門 = null;
      下知(b, c, { order: "移動", tx: p0.x, ty: p0.y });
      force((n) => (n + 1) % 1000);
      return;
    }
    下知(b, c, { order: "移動", tx: b.map.cx, ty: b.map.cy });
    force((n) => (n + 1) % 1000);
  };
  const orderHint = {
    前進: "隊列を保って前へ出る。", 接戦: "最寄りの敵と槍を合わせる。",
    突撃: "16秒だけ駆けて当たる。徒は駆け足、騎馬は走って先に出る。攻めは強まるが、受ける損も増え、隊列と疲労を大きく損なう。",
    転回: "前進せず、その場で向きだけ変える。",
    射撃: "弓鉄砲を前に立て、射程まで寄って撃つ。近づかれたら退きつつ撃つ。", 守備: "方陣で密集し、受ける損害を抑える。",
    後退: "敵から距離を取り直す。", 待機: "その場で隊列を整える。",
  };

  /* 背中越し（一人視点）のあいだの右の欄。与平は足軽で、物頭に届かない。遊ぶ人の申し出（身分に応じて
     使える下知を増やしていく。物頭未満は、これまでの下知は使えず、自分を動かす・指揮下の組を動かす
     独自の下知だけ）に従い、布陣・一括命令・隊を選んでの下知・計略などは出さない。委ねて結果を見るは
     使える（一人視点の速さは、固定か委ねるか）。報せの一行は下知でないので、ふだんの欄と同じく出す */
  const 一人の欄 = (
    <div style={{ display: "flex", flexDirection: "column", gap: 7, width: "100%" }}>
      {開戦待ち && <button className="btn dark" onClick={開戦する}>開戦</button>}
      <button className="btn" onClick={委ねる} disabled={委ね中}>{委ね中 ? "委ねている…" : "委ねて結果を見る"}</button>
      {/* 手勢を率いる身の説明は長いので、はじめの一文（身分でできないこと）だけを出し、操作の説明は押せば開く（遊ぶ人の申し出：
          「今は説明も長いし、隠せもしないので操作しづらいです」） */}
      <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.65, borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
        {b.手勢 && ctx.一人 && ctx.一人.段
          ? <>
              {`${ctx.一人.段}の身では、全軍への下知も上司の隊の差配もできない。`}
              <button type="button" className="btn sm" aria-expanded={説明を開く} onClick={() => set説明を開く((v) => !v)}
                style={{ marginLeft: 6, padding: "1px 8px", fontSize: 11 }}>{説明を開く ? "▾ 操作の説明" : "▸ 操作の説明"}</button>
              {説明を開く && <div style={{ marginTop: 4 }}>{`率いる手勢（${b.手勢.手勢}人）は上司の隊に属し、ふだんは上司の隊について動く。背中の視点では、方向キーで自分が動き、手勢は自分の前に陣を組んで付いてくる（陣は視点の前を向く）。突く・受ける・駆けるは手勢の全体で行う。一騎駆け（L）で自ら戦い、もう一度押せばいつでも手勢へ戻る。`}</div>}
            </>
          : `足軽の身では、全軍への下知も隊の差配もできない。自分（${(ctx.一人 && ctx.一人.名) || "与平"}）を動かすことだけができる。`}
      </div>
      <div style={{ fontSize: 11, color: U.dim, borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
        {b.log.length ? b.log[b.log.length - 1].text : "　"}
      </div>
    </div>
  );

  /* 足軽の欄を出すか。一人働きでは身分で決める（足軽なら盤の視点でも出す）。ふだんの合戦では背中越しのあいだ
     （撮る道具・試しの覗き口 window.__背中 で入ったとき）だけ */
  const 足軽の欄か = 身分 ? 身分 === "足軽" : 地の身;
  /* 軍議の窓（総大将の布陣の欄）。四つの作戦を並べ、選べば地図に動きを描く。伏兵は隊を釦で、隠れる所を地図の輪で選ぶ。包むは側を選ぶ。
     選んだ作戦をもう一度押せば、作戦なし（合戦を始めるときに、味方の総大将が選ぶ。sakusen.js 任せて始める） */
  const 今の策 = 軍議ありRef.current && b.作戦 ? b.作戦.P : null;
  const 合戦開始を押す = () => {
    柵結いRef.current = false; set柵結い(false); b.柵結い始点 = null;
    柵を締める(b);                          // 結った柵の費えが決まる（battle/saku.js）
    if (b.朝の布陣) { if (b.attacker !== "P") 朝の受け持ちを決める(b, MAP, "P"); b.朝の布陣 = false; }
    const 任 = !今の策 && 軍議ありRef.current ? 任せて始める(b) : null;      // 決めずに始めたら、どの隊も委任のままなら、味方の総大将が選ぶ
    /* 作戦の一行は、記の頭に入れる。欄に出るのは記の終いの一行だけなので、終いに足すと、初めの知らせ（「城方には…の後詰が加わっている」
       「戦場は…」）が隠れる。作戦は、欄の作戦の行に出ている */
    if (今の策) b.log.unshift({ t: b.t, text: `軍議で「${作戦の表[今の策.鍵].名}」と決めた。` });
    else if (任) b.log.unshift({ t: b.t, text: `作戦は${大将の隊(作戦の隊ら(b, "P")).gen.name}に任せた。「${作戦の表[任.鍵].名}」と決まった。` });
    b.phase = "fight"; setPhase("fight"); setSpeed(0.3);
    効果を鳴らす("法螺貝");                 // 合戦の始まり（城攻めの翌朝に寄せ直すときも一度）
  };
  const 軍議の窓 = 軍議ありRef.current && !身分 && b.phase === "deploy" ? (() => {
    const 決め = (鍵, 選) => { if (鍵) 作戦を決める(b, "P", 鍵, 選); else 作戦をやめる(b, "P"); 作戦を量る(); };
    const 中 = (鍵) => {
      if (鍵 === "待ち受け" && 今の策.待) return <div style={{ fontSize: 11.5 }}>待つ所：{今の策.待.種 === "柵" ? "結った柵の後ろ" : `${今の策.待.種}（地図の矢の先）`}</div>;
      if (鍵 === "包む") return <>
        <選びの釦ら 題="回る側" 並={[{ 鍵: -1, 名: "左から", 今: 今の策.外 < 0 }, { 鍵: 1, 名: "右から", 今: 今の策.外 > 0 }]} on選ぶ={(外) => 決め("包む", { 外 })} />
        <div style={{ fontSize: 11.5 }}>外へ出る隊：{外へ出る隊ら(b, "P", 今の策.外).map((c) => c.gen.name).join("・")}</div>
      </>;
      if (鍵 === "伏兵") return <>
        <選びの釦ら 題="隠す隊" 並={伏せる隊ら(b, "P").map((c) => ({ 鍵: c.id, 名: c.gen.name, 今: c.id === 今の策.隊 }))} on選ぶ={(隊) => 決め("伏兵", { 隊, 所: 今の策.所 })} />
        <div style={{ fontSize: 11.5 }}>隠れる所：地図の輪を押して選ぶ（いまは{今の策.所.種}）</div>
      </>;
      return null;
    };
    if (!軍議開き) return (
      <button className="btn" style={{ width: "100%" }} onClick={() => set軍議開き(true)}>軍議　{今の策 ? `作戦：${作戦の表[今の策.鍵].名}` : "作戦は決めていない"}</button>
    );
    return (
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
          <span className="mn" style={{ fontSize: land ? 15 : 14, flex: 1, whiteSpace: "nowrap" }}>どの作戦で始めますか</span>
          <button className="btn sm" onClick={() => set軍議開き(false)}>布陣を直す</button>
          {/* 縦の画面と、横に持ったスマホでは欄の丈が足りず、下の「合戦開始」が隠れるので、見出しの脇にも出す */}
          {(!land || (typeof window !== "undefined" && window.innerHeight < 560)) && <button className="btn sm dark" onClick={合戦開始を押す}>合戦開始</button>}
        </div>
        <作戦の行ら 表={作戦の表Ref.current} 今={今の策 ? 今の策.鍵 : null} on選ぶ={(鍵) => 決め(鍵)} 中={中} />
        <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.55 }}>作戦が受け持つのは、はじめの動きだけです。途中で指図した隊は、その場で指図に従います。選ばずに始めると、味方の総大将が一つ選びます。委任を外した隊があるときは選びません。</div>
      </div>
    );
  })() : null;
  const panelBody = (
    <>
      {足軽の欄か && (b.phase === "deploy" || b.phase === "fight") && 一人の欄}
      {b.phase === "deploy" && !足軽の欄か && !身分 && (
        <div style={{ display: "flex", flexDirection: land ? "column" : "row", gap: 8, alignItems: land ? "stretch" : "center", flexWrap: "wrap", width: "100%" }}>
          {/* 縦の画面の城攻めは、説明を幅いっぱいに据え、釦をその下に並べる。横に並べると、釦の名の長い二日目の朝は説明が一行五字ほどに
              つぶれて縦に伸び、「二日目の強攻を始める」が欄の下へ押し出されて見えなかった */}
          {軍議の窓}
          <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.65, flex: !land && isCastle ? "1 1 100%" : 1, display: 軍議の窓 && 軍議開き ? "none" : undefined }}>
            {/* 天下分け目は筋書きの印を立てるが、関ヶ原ではない。もとは関ヶ原の文（当時の布陣・
                条件が揃えば動く黄の隊）が出ていた。天下分け目の黄の隊を動かす決まりは無い */}
            {b.分け目
              ? "布陣は陣立てのままです。隊を選び、陣形と向きだけ決めてください。高みと押さえの隊は持ち場を守り、敵が来なければやがて持ち場を離れて戦います。黄の隊は去就が定まっていません――撃ちも撃たれもせず、己の側が優勢になる（敵の減りが味方の減りを一割ほど上回る。忠誠の薄い将ほど大きな優勢を待つ）まで動きません。優勢になれば旗色を定めて加わります。"
              : b.筋書き
              ? (b.corps.some((c) => c.日和見)
                ? "布陣は当時のままです。隊を選び、陣形と向きだけ決めてください。黄の隊は去就が定まっていません――撃ちも撃たれもせず、条件が揃うまで動きません。"
                : "布陣は当時のままです。隊を選び、陣形と向きだけ決めてください。柵は結った側の兵だけが越えられます。")
              : b.朝の布陣
                ? (b.attacker === "P"
                  ? `${日の名(b.日 || 2)}の朝。寄せ手ははじめの陣に戻っています（青い帯の中なら置き直せます）。城は前の日のまま――破れた門は破れたまま、兵も減ったままです。城方も夜のうちに構えを直しています。`
                  : `${日の名(b.日 || 2)}の朝。城方は布陣を整え直せます（青い帯の中なら、城の内にも外にも置けます）。門のすぐ内に置いた隊はその門を受け持ち、一つの門に幾隊も集められます。城の外に置いた隊は野に出て寄せ手と戦い、弱れば近い門から城へ引き取ります。破れた門は破れたままです。寄せ手ははじめの陣から寄せ直してきます。`)
              : ctx.mode === "castle"
                ? (b.map && b.map.広い
                  ? (b.attacker === "P"
                    ? `寄せ手は城の${囲みの方の名("南", b.map)}の野に布陣しています（青い帯の中なら置き直せます）。川があれば${b.map.実の地 ? "橋を使うか、歩いて渡り" : "橋か浅瀬を渡り"}、大手道を上って門に取り付きます。門を破れば次の曲輪へ進み、本丸を押さえれば城は落ちます。`
                    : `城方は曲輪に籠っています。寄せ手は${囲みの方の名("南", b.map)}の野から寄せてきます。門を支え、狭間から射かけて寄せ手を退けてください。`)
                  : "寄せ手は大手口の前に布陣しています。門に取り付けば門扉が傷み、破れば次の曲輪へ進めます。本丸を押さえれば城は落ちます。")
                : "隊を選び、自陣（青い帯の中）をタップかドラッグして布陣。森に置いた隊は伏兵にできます。"}<br />
            駒＝10人。<b style={{ color: ctx.pColor }}>藍＝自軍</b>／<b style={{ color: ctx.eColor }}>朱＝敵軍</b>{b.筋書き && b.corps.some((c) => c.日和見) ? <>／<b style={{ color: "#B08A10" }}>黄＝去就未定</b></> : null}、<b>明るく白縁＝直属</b>／<b>暗く黒縁＝地域</b>、
            <b>形＝兵科</b>（槍は三角、騎馬は細長、弓は背が凹む、鉄砲は中央に点）。<br />
            最後尾の段は予備隊で、前線が薄くなるまで前へ出ません。<br />
            天候は<b>{b.weather}</b>：{WEATHER[b.weather].note}
          </div>
          {selC && (
            <>
              {/* 城方の命令（GDD 9.4） */}
              {isCastle && selC.side !== b.attacker && (() => {
                const MAPX = MAP;
                if (!MAPX) return null;
                const held = selC.holdGate;
                const gates = MAPX.gates.filter((g) => !g.broken && g !== held);
                return (
                  <>
                    <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 4 }}>
                      城方の指図　{held ? `いま ${held.key}` : "本丸"}
                      {selC.sallied ? "・出撃中" : selC.chasing ? "・追い討ち中" : ""}
                    </div>
                    <div className="g2">
                      <button className="btn sm" disabled={!!selC.sallied}
                        onClick={() => { sallyOut(b, selC, MAPX); force((n) => (n + 1) % 1000); }}>
                        打って出る
                      </button>
                      <button className="btn sm"
                        onClick={() => { returnToGate(b, selC, MAPX); force((n) => (n + 1) % 1000); }}>
                        城へ戻る
                      </button>
                    </div>
                    <select className="sel" style={{ width: "100%", marginTop: 4, fontSize: 12 }}
                      value=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) return;
                        const g = v === "本丸" ? "本丸" : MAPX.gates.find((x) => x.key === v);
                        if (g) { moveToGate(b, selC, MAPX, g); force((n) => (n + 1) % 1000); }
                        e.target.value = "";
                      }}>
                      <option value="">他の持ち場へ移る…</option>
                      {gates.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.key}（{Math.round((g.hp / g.max) * 100)}%）
                        </option>
                      ))}
                      <option value="本丸">本丸に立て籠る</option>
                    </select>
                  </>
                );
              })()}
              <FormationPicker corps={selC} onPick={(f) => changeForm(selC, f)} />
              {伏兵の釦(selC)}
            </>
          )}
          {/* 柵を結う（battle/saku.js）。受け手だけ。釦を入れて盤を二度押すと線になる。外すは最後に結った一筋を解く */}
          {結えるか(b, "P") && !(軍議の窓 && 軍議開き) && (() => {
            const 残 = Math.max(0, Math.floor(結える長さ(b, "P") - 結った長さ(b.柵, "P")));
            const 我が柵 = (b.柵 || []).filter((s) => s.side === "P" && !s.済);      // 済 … 前の日に費えの決まった柵は外せない
            return (
              /* 幅いっぱいを取って、己の一行に据える。取らずにいると、横に並ぶ操作の説明（伸び縮みする欄）を押しつぶし、
                 六百画素ほどの幅の画面では「合戦開始」が欄の下へ押し出されて見えなくなった */
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", width: "100%" }}>
                <span style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim }}>柵　残り<span className="num">{残}</span>歩</span>
                {b.柵の銭 && <span style={{ fontSize: 10.5, color: U.dim }}>費え<b className="num" style={{ color: U.text }}>{柵の費え(b)}</b>貫／蔵<span className="num">{b.柵の銭.蔵.toLocaleString()}</span>貫（一歩{一歩の費え}貫。開戦で決まる）</span>}
                {/* キャンペーン：選んだ隊（選んでいなければ全隊）の前へ、まとめて結う。籠城は一筋ずつ */}
                {b.柵の銭 && ctx.mode !== "castle" && <button className="btn sm" disabled={残 < 12} onClick={() => {
                  柵結いRef.current = false; set柵結い(false); b.柵結い始点 = null;
                  const 長 = 隊の前に結う(b, { 隊ら: selC && selC.side === "P" && !selAll ? [selC] : null, 許す: (x, y) => inOwnZone(b, x, y) });
                  if (!(長 > 0)) set咎め("隊の前に、柵を結べる所がない。");
                  force((n) => (n + 1) % 1000);
                }}>{selC && selC.side === "P" && !selAll ? "この隊の前に結う" : "全隊の前に結う"}</button>}
                <button className={`btn sm ${柵結い ? "on" : ""}`} onClick={() => {
                  const v = !柵結い; set柵結い(v); 柵結いRef.current = v;
                  if (!v) { b.柵結い始点 = null; }
                  else { setFaceMode(false); pickCorps(null); }
                }}>{柵結い ? (b.柵結い始点 ? "終わりの点を押す" : "始めの点を押す") : "柵を結う"}</button>
                <button className="btn sm" disabled={!我が柵.length} onClick={() => { 柵の線を外す(b.柵, 我が柵[我が柵.length - 1].線); force((n) => (n + 1) % 1000); }}>外す</button>
                {我が柵.length > 0 && ctx.mode !== "castle" && <span style={{ fontSize: 10.5, color: U.dim }}>委ねた隊は柵の後ろに並んで待ち受けます。</span>}
              </div>
            );
          })()}
          <button className="btn dark" onClick={合戦開始を押す}>{b.朝の布陣 ? `${日の名(b.日 || 2)}の強攻を始める` : "合戦開始"}</button>
          {/* 諸将に委ね、決着だけを見る。戦い方はいまの仕組みのまま変わらない。 */}
          <button className="btn" onClick={委ねる}>委ねて結果を見る</button>
        </div>
      )}

      {b.phase === "fight" && !足軽の欄か && (
        <div style={{ display: "flex", flexDirection: "column", gap: 7, width: "100%" }}>
          {/* 途中からでも諸将に委ねられる。以後は絵を描かず、決着まで一息に進む。 */}
          <button className="btn" onClick={委ねる} disabled={委ね中}>
            {委ね中 ? "委ねている…" : "委ねて結果を見る"}
          </button>
          {/* 軍議で決めた作戦（battle/sakusen.js）の、はじめの動きのあいだ */}
          {今の策 && 今の策.鍵 && !今の策.済 && (
            <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.5 }}>{身分 ? "総大将の作戦" : "作戦"}：<b style={{ color: U.text }}>{作戦の表[今の策.鍵].名}</b>　はじめの動きの途中。指図した隊は、その指図に従う。</div>
          )}
          {/* 組下の組（物頭・侍大将。hitori/kumishita.js）：組ははじめ預かる隊の内にいる。組の釦で組を預かる隊から出して選び、右の欄の
             下知はその組へ（出した組は下知を待つ）。出した組を委任に戻せば、預かる隊へ帰って隊の内に戻る */}
          {身分 === "物頭" && 一人Ref.current && b.組下 && b.組下.組ら.length > 0 && (() => {
            const 親id = 一人Ref.current.隊id, 親 = b.corps.find((x) => x.id === 親id);
            const 親の人 = 親 ? Math.round(親.squads.reduce((a, q) => a + Math.max(0, q.men), 0)) : 0;
            return (
              <div>
                <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim }}>組を出す（組ごとに下知する）</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 3 }}>
                  <button className={`btn sm ${sel === 親id ? "on" : ""}`} disabled={!親 || 親.dead || 親.destroyed} onClick={() => pickCorps(親id)}>
                    {b.組下.預かる隊 ? "組下の隊" : "預かる隊"}<span className="num" style={{ fontSize: 10.5, opacity: 0.8, marginLeft: 4 }}>{親 && !親.destroyed ? `${親の人}人` : "討たれた"}</span></button>
                  {b.組下.組ら.map((m) => {
                    const c = m.隊 ? b.corps.find((x) => x.id === m.隊) : null;
                    const 人 = 組の兵(b, m.k), 生き = 人 > 0 && !(c && (c.dead || c.destroyed));
                    const 様 = !生き ? "討たれた" : c ? (c.routed ? "崩れ" : c.組の任せ || c.auto ? "帰る" : "下知") : m.崩れ ? "崩れ" : "隊の内";
                    const 出せぬ訳 = c ? null : 組を出せるか(b, m.k);      // 預かる隊を空にはしない（山賊退治・威力偵察の終いの一組）
                    return <button key={m.k} className={`btn sm ${c && sel === c.id ? "on" : ""}`} title={出せぬ訳 || ""} disabled={!生き || (!c && (m.崩れ || !親 || 親.routed || !!出せぬ訳))}
                      onClick={() => { const c2 = c || 組を出す(b, m.k); if (c2) pickCorps(c2.id); }}>
                      {m.名}の組<span className="num" style={{ fontSize: 10.5, opacity: 0.8, marginLeft: 4 }}>{生き ? `${人}人・${様}` : 様}</span></button>;
                  })}
                </div>
              </div>
            );
          })()}
          {/* 一括命令は全軍への下知なので、総大将だけ（一人働きの物頭には出さない） */}
          {!身分 && <>
          <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim }}>一括命令</div>
          <div className="g4">
            <button className="btn sm" onClick={() => {
              for (const c of b.corps) if (c.side === "P" && !c.dead && !c.destroyed) { c.auto = true; 持ち場を解く(c); }
              b.委ねた = true;              // 采配に伏兵まで任せるのは、こう命じたときだけ
              force((n) => (n + 1) % 1000);
            }}>全軍委任</button>
            <button className="btn sm" onClick={() => {
              for (const c of b.corps) if (c.side === "P" && !c.dead && !c.destroyed && !c.日和見 && !指図の縛り(b, c)) { c.auto = false; c.手離れ = true; 下知(b, c, { order: "待機", tx: c.x, ty: c.y }); }
              force((n) => (n + 1) % 1000);
            }}>全軍委任解除</button>
            <button className={`btn sm ${selAll ? "on" : ""}`}
              onClick={() => { const v = !allRef.current; allRef.current = v; setSelAll(v); if (v) { selRef.current = null; setSel(null); } }}>
              全部隊選択
            </button>
            {isCastle && iAmAttacker ? (
              <>
                <button className="btn sm" onClick={() => castleAll("門を破る")}>全軍門を破る</button>
                <button className="btn sm" onClick={() => castleAll("施設を崩す")}>全軍施設を崩す</button>
                <button className="btn sm" onClick={() => castleAll("本丸へ")}>全軍本丸へ</button>
                <button className="btn sm" onClick={() => allOrder("接戦")}>全軍接戦</button>
                {/* 引き鉦（engine.js 日の引き際・引き鉦を打つ）。この日の攻めをやめて陣へ退き、夜の段へ移る */}
                {b.phase === "fight" && <button className="btn sm" onClick={() => set退き確認({ 引き鉦: true })}>引き鉦</button>}
                <button className="btn sm" onClick={() => set退き確認({ 全軍: true })}>全軍撤退</button>
              </>
            ) : (
              <>
                <button className="btn sm" onClick={() => allOrder("前進")}>全軍前進</button>
                <button className="btn sm" onClick={() => allOrder("接戦")}>全軍接戦</button>
                <button className="btn sm" onClick={() => allOrder("射撃")}>全軍弓優先</button>
                <button className="btn sm" onClick={() => allOrder("待機")}>全軍待機</button>
                <button className="btn sm" onClick={() => set退き確認({ 全軍: true })}>全軍撤退</button>
              </>
            )}
          </div>
          </>}
          {/* 三つの計略（battle/keiryaku.js）。寄せ手が遊ぶ側のときだけ、戦のさなかに仕掛けられる */}
          {isCastle && iAmAttacker && b.phase === "fight" && !身分 && (() => {
            const 手 = 仕掛け手(b, selC);
            const 内 = 内応の者(b, "P");
            const 札 = (kind, 説) => {
              const 済 = 仕掛けた(b, kind);
              const p = 手 ? 計略の見込み(b, kind, 手) : 0;
              return (
                <div key={kind} style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 0" }}>
                  <button className="btn sm" style={{ flex: "0 0 auto", minWidth: 64 }} disabled={!手 || 済}
                    onClick={() => { 計略を仕掛ける(b, kind, selC); force((n) => (n + 1) % 1000); }}>{kind}</button>
                  <span style={{ fontSize: 10.5, color: U.dim, lineHeight: 1.5 }}>
                    {済 ? "今日はもう仕掛けた" : `成る見込み ${Math.round(p * 100)}%`}　{説}
                  </span>
                </div>
              );
            };
            const 減水 = 手 ? 計略の減り("水の手", 手) : null, 減火 = 手 ? 計略の減り("焼き働き", 手) : null;
            return (
              <div style={{ borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
                <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim }}>
                  計略　仕掛け手 {手 ? `${手.gen.name}（知略${手.gen.wit}）` : "なし"}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 0" }}>
                  <button className="btn sm" style={{ flex: "0 0 auto", minWidth: 64 }} disabled={!内}
                    onClick={() => { 計略を仕掛ける(b, "内応", selC); force((n) => (n + 1) % 1000); }}>内応</button>
                  <span style={{ fontSize: 10.5, color: U.dim, lineHeight: 1.5 }}>
                    {内 ? `${内.gen.name}が旗を翻し、色も下知もこちらへ移る` : "調略で密約を結んだ者がいない"}
                  </span>
                </div>
                {札("水の手", 減水 ? `成れば城兵の士気 −${減水.士気}` : "")}
                {札("焼き働き", 減火 ? `成れば城兵 −${(減火.兵 * 100).toFixed(1)}%・士気 −${減火.士気}・門と櫓が焼ける` : "")}
                <div style={{ fontSize: 10, color: U.dim, lineHeight: 1.5 }}>
                  水の手と焼き働きは一日に一度ずつ。減り方は仕掛け手の知略で決まり、しくじれば仕掛けた隊が少し損じる。
                </div>
              </div>
            );
          })()}
          {isCastle && (
            <div style={{ borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
              <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim }}>
                城門の押し合い（城の傾き {Math.round((b.press || 0) * 100)}%）
              </div>
              {[...(出城が保つ(b.map) ? b.map.出城.gates : []), ...b.map.gates]
                .filter((gt) => !gt.broken && gateReachable(b.map, gt)).map((gt) => {
                /* 門前の列に並んでいる隊の数（engine.js の gate待ち） */
                const q = b.corps.filter((c) => c.side === b.attacker && corpsMen(c) > 0 && c.id !== gt.slot
                  && c.gate === gt && c.gate待ち > 0).length;
                return (
                  <div key={gt.key} style={{ borderBottom: `1px solid ${U.line2}`, padding: "4px 0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <span>{gt.key}</span><span className="num">{Math.round((gt.hp / gt.max) * 100)}%</span>
                    </div>
                    <div style={{ fontSize: 10.5, color: U.dim }}>
                      {gt.hold ? `取付 ${gt.hold}${q ? `／控え${q}隊` : ""}` : "取り付いている隊はない"}
                      {gt.def ? `　内に城兵${fmt(Math.round(gt.def))}` : ""}
                    </div>
                    {selC && iAmAttacker && (
                      <button className="btn sm" style={{ width: "100%", marginTop: 3 }}
                        onClick={() => castleGo(selC, "門を破る", gt)}>{selC.gen.name}をこの門へ</button>
                    )}
                  </div>
                );
              })}
              <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 6 }}>城内の施設</div>
              {b.map.fac.map((f) => (
                <div key={f.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, padding: "1px 0" }}>
                  <span style={{ color: f.hp <= 0 ? U.dim : U.text }}>{f.name}</span>
                  <span className="num" style={{ color: f.hp <= 0 ? U.dim : U.text }}>
                    {f.hp <= 0 ? "崩落" : `${Math.round((f.hp / f.max) * 100)}%`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 押した敵の隊（GDD 8.2）。
              様子を検め、そのまま名指しで攻めかからせる。 */}
          {(() => {
            const foe = foeSel && b.corps.find((c) => c.id === foeSel);
            if (!foe || foe.dead || foe.destroyed || !foe.seen) return null;
            const coh = Math.round(foe.squads.reduce((a, q) => a + q.cohesion, 0) / Math.max(1, foe.squads.length));
            const 兵科 = { yari: "槍", yumi: "弓", teppo: "鉄砲", kiba: "騎馬" };
            const 内訳 = ["kiba", "teppo", "yumi", "yari"]
              .map((k) => [兵科[k], foe.squads.filter((q) => q.type === k).reduce((a, q) => a + q.men, 0)])
              .filter(([, v]) => v > 0).map(([k, v]) => `${k}${fmt(Math.round(v))}`).join("・");
            return (
              <div style={{ borderTop: `2px solid ${ctx.eColor}`, paddingTop: 6, marginTop: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 10.5, letterSpacing: ".14em", color: ctx.eColor }}>敵の隊</span>
                  <span className="mn" style={{ fontSize: 15, flex: 1 }}>{foe.gen.name}隊</span>
                  <button className="btn sm" style={{ padding: "1px 8px" }} onClick={() => setFoeSel(null)}>閉じる</button>
                </div>
                <div className="num" style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.6 }}>
                  {fmt(corpsMen(foe))}人／士気{Math.round(foe.morale)}／陣形{coh}／疲労{Math.round(foe.fatigue)}／
                  {foe.formation || "―"}／{TERRAIN[foe.地 || terrainAt(foe.x, foe.y)].label}
                  {foe.routed ? "／敗走中" : ""}{foe.withdraw ? "／退却中" : ""}
                  {foe.chargeT > 0 ? "／突撃中" : ""}
                  {foe.squads.some((q) => q.engaged) ? "／交戦中" : ""}
                </div>
                <div className="num" style={{ fontSize: 11.5, color: U.text, lineHeight: 1.6 }}>
                  {foe.gen.age ? <>齢 <b>{foe.gen.age}</b>　</> : null}
                  統率 <b>{foe.gen.lead}</b>　武勇 <b>{foe.gen.valor}</b>　知略 <b>{foe.gen.wit}</b>
                  {foe.gen.lord ? <span style={{ color: ctx.eColor }}>　【総大将】</span> : null}
                </div>
                {内訳 && <div className="num" style={{ fontSize: 11.5, color: U.dim }}>兵科　{内訳}</div>}
                {/* 内応（GDD 11.2 / 9.4）。密約を結んだ側だけが、この釦を持つ。
                    押した時点でその隊はこちらに付く。 */}
                {foe.内応 && foe.内応の主 === "P" && !foe.寝返り && !身分 && (
                  <>
                    <button className="btn sm" style={{ width: "100%", marginTop: 5,
                      borderColor: "#8A6A34", color: "#6B4E1E" }}
                      onClick={() => {
                        内応させる(b, foe);
                        pickCorps(foe.id); setFoeSel(null);
                        force((n) => (n + 1) % 1000);
                      }}>
                      内応させる（この隊を味方に付ける）
                    </button>
                    <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7, marginTop: 3 }}>
                      密約を交わした者です。押せばその場で旗を翻します。
                      {foe.holdGate ? "城方であれば、寝返ったのち持ち場の門を開かせられます。" : ""}
                    </div>
                  </>
                )}
                {selC && !selC.routed && !selC.detach ? (
                  <>
                    <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 5 }}>
                      {selC.gen.name}隊を{foe.gen.name}隊へ差し向ける
                    </div>
                    <div className="g3">
                      {["接戦", "突撃", "射撃"].map((o) => (
                        <button key={o} className={`btn sm ${selC.狙い === foe.id && selC.order === o ? "on" : ""}`}
                          onClick={() => 狙って命じる(selC, foe, o)}>{o}</button>
                      ))}
                    </div>
                    <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7, marginTop: 3 }}>
                      名指しで命じた隊は、その敵が動いても追います。槍を合わせている間は狙いを変えません。
                      ほかの命令を出せば、名指しは解けます。
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7, marginTop: 4 }}>
                    自軍の隊を選べば、この隊へ名指しで攻めかからせられます。
                  </div>
                )}
              </div>
            );
          })()}

          {selC ? (
            <>
              <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
                {selC.detach ? `${selC.gen.name}隊 ${任の名(selC.task) || "分遣"}` : selC.name} の命令
                {selC.ally && selC.ally !== "自領援軍" && (
                  <span style={{ fontSize: 10.5, color: U.dim, marginLeft: 6 }}>〔{selC.ally}〕</span>
                )}
              </div>
              <div className="num" style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.6 }}>
                {fmt(corpsMen(selC))}人／士気{Math.round(selC.morale)}／陣形
                {Math.round(selC.squads.reduce((a, q) => a + q.cohesion, 0) / Math.max(1, selC.squads.length))}／
                疲労{Math.round(selC.fatigue)}／{TERRAIN[selC.地 || terrainAt(selC.x, selC.y)].label}
                {(() => { /* 平地に比べた足。歩んでいるあいだは坂も水も込みで、立っているあいだは足もとの地の足 */
                  const v = selC.足割 != null && b.t - selC.足割刻 < 0.5 ? selC.足割 : 野の足(selC.地 || terrainAt(selC.x, selC.y));
                  return v > 0.955 && v < 1.045 ? "" : `（足は平地の${v < 0.1 ? (v * 100).toFixed(1).replace(/\.0$/, "") : Math.round(v * 100)}％）`;
                })()}
                {縦列中(selC) ? "／狭い道を縦の列で進む" : ""}
                {selC.chargeT > 0 ? `／突撃中 残${Math.ceil(selC.chargeT)}秒（攻め強・守り弱）` : ""}
                {selC.reformT > 0 ? `／陣形替え中 残${Math.ceil(selC.reformT)}秒` : ""}
                {selC.作戦中 ? "／作戦で動いている" : ""}
                {selC.faceTo != null ? "／回頭中" : ""}
                {selC.pending ? `／伝令中 残${Math.ceil(selC.pending.t)}秒` : ""}
                {outOfCommand(b, selC) ? "／指揮圏外（命令が届かない）" : ""}
                {selC.pinch >= 2 ? `／${selC.pinch}方向から挟撃を受けている` : ""}
                {(() => {
                  const t = selC.狙い && b.corps.find((x) => x.id === selC.狙い);
                  return t && !t.destroyed ? `／${t.gen.name}隊を狙っている` : "";
                })()}
                {isCastle && selC.kit && selC.kit !== "なし" ? `／${selC.kit}` : ""}
                {isCastle && selC.gateFat > 3 ? `／門攻めの疲れ${Math.round(selC.gateFat)}` : ""}
              </div>
              <div className="num" style={{ fontSize: 11.5, color: U.text, lineHeight: 1.6 }}>
                {selC.gen.age ? <>齢 <b>{selC.gen.age}</b>　</> : null}統率 <b>{selC.gen.lead}</b>　武勇 <b>{selC.gen.valor}</b>　知略 <b>{selC.gen.wit}</b>
                <span style={{ color: U.dim }}>
                  　（統率＝指揮圏と伝令・陣形替えの速さ、武勇＝白兵の強さ、知略＝伏兵と分遣の判断）
                </span>
              </div>
              {isCastle && iAmAttacker && (
                <div className="g4">
                  {CASTLE_ORDERS.map((o) => (
                    <button key={o} className="btn sm" onClick={() => castleGo(selC, o)}>{o}</button>
                  ))}
                </div>
              )}
              {isCastle && !iAmAttacker && (
                <div className="g2">
                  <button className="btn sm" onClick={() => sortieOut(selC)}>打って出る</button>
                  <button className="btn sm" onClick={() => sortieBack(selC)}>城内へ戻る</button>
                </div>
              )}
              {/* 内応した者の手（GDD 9.4）。開けられるのは己の持ち場だけである。 */}
              {isCastle && selC.寝返り && selC.holdGate && !selC.holdGate.broken && (
                <>
                  <button className="btn sm" style={{ width: "100%", marginBottom: 5,
                    borderColor: "#8A6A34", color: "#6B4E1E" }}
                    onClick={() => { 内応の門を開く(b, selC); force((n) => (n + 1) % 1000); }}>
                    持ち場の門を開く
                  </button>
                  <div style={{ fontSize: 11, color: U.dim, lineHeight: 1.7, marginBottom: 4 }}>
                    内応した者は、己の受け持っていた門だけを開けます。
                  </div>
                </>
              )}
              <button className={`btn sm ${selC.auto ? "on" : ""}`} style={{ width: "100%", marginBottom: 5 }}
                onClick={() => {
                  selC.auto = !selC.auto;
                  if (!selC.auto) { selC.手離れ = true; 下知(b, selC, { order: "待機", tx: selC.x, ty: selC.y }); }
                  else 持ち場を解く(selC);
                  force((n) => (n + 1) % 1000);
                }}>
                {selC.auto ? "委任中（押すと解除）" : "この隊に委任する"}
              </button>
              <div className="g4">
                {ORDERS.map((o) => (
                  <button key={o} className={`btn sm ${selC.order === o || (o === "突撃" && selC.chargeT > 0) ? "on" : ""}`}
                    title={orderHint[o]} onClick={() => { setFace(false); corpsOrder(selC, o); }}>{o}</button>
                ))}
                <button className={`btn sm ${faceMode ? "on" : ""}`} title="前進せず、その場で向きだけ変えて陣形を組み直す"
                  onClick={() => setFace(!faceMode)}>転回</button>
                <button className="btn sm" title="この隊だけ戦場を離れる。一度退いた隊は戻せない"
                  onClick={() => set退き確認({ corps: selC })}>撤退</button>
                {伏兵の釦(selC)}
              </div>
              {faceMode && (
                <div style={{ fontSize: 11.5, color: "#4A6E8A", lineHeight: 1.6 }}>
                  向けたい方角をタップしてください。その場で回頭し、陣形を組み直します。統率が高いほど速く据わります。
                </div>
              )}
              {/* 城方の命令（GDD 9.4） */}
              {isCastle && selC.side !== b.attacker && (() => {
                const MAPX = MAP;
                if (!MAPX) return null;
                const held = selC.holdGate;
                const gates = MAPX.gates.filter((g) => !g.broken && g !== held);
                return (
                  <>
                    <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 4 }}>
                      城方の指図　{held ? `いま ${held.key}` : "本丸"}
                      {selC.sallied ? "・出撃中" : selC.chasing ? "・追い討ち中" : ""}
                    </div>
                    <div className="g2">
                      <button className="btn sm" disabled={!!selC.sallied}
                        onClick={() => { sallyOut(b, selC, MAPX); force((n) => (n + 1) % 1000); }}>
                        打って出る
                      </button>
                      <button className="btn sm"
                        onClick={() => { returnToGate(b, selC, MAPX); force((n) => (n + 1) % 1000); }}>
                        城へ戻る
                      </button>
                    </div>
                    <select className="sel" style={{ width: "100%", marginTop: 4, fontSize: 12 }}
                      value=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) return;
                        const g = v === "本丸" ? "本丸" : MAPX.gates.find((x) => x.key === v);
                        if (g) { moveToGate(b, selC, MAPX, g); force((n) => (n + 1) % 1000); }
                        e.target.value = "";
                      }}>
                      <option value="">他の持ち場へ移る…</option>
                      {gates.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.key}（{Math.round((g.hp / g.max) * 100)}%）
                        </option>
                      ))}
                      <option value="本丸">本丸に立て籠る</option>
                    </select>
                  </>
                );
              })()}
              <FormationPicker corps={selC} onPick={(f) => changeForm(selC, f)} />
              {/* 計略「鼓舞」（battle/kobu.js）。将が兵を励まし、失った士気を取り戻させる。
                  大名と総大将は全軍も、統率八十五以上の将は近くの味方の隊も励ませる */}
              {!selC.detach && selC.side === "P" && (() => {
                const 残 = 鼓舞の残り(selC), 見込 = 鼓舞の見込み(selC), 割 = 鼓舞の割(selC);
                const 大 = 鼓舞の大将か(b, selC), 近 = 近くにも届くか(selC);
                const 押す = (全軍) => { 鼓舞する(b, selC, { 全軍 }); force((n) => (n + 1) % 1000); };
                return (
                  <>
                    <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim }}>
                      計略　鼓舞（この合戦で残り{残}回／{鼓舞の回数(selC)}回）
                    </div>
                    <div className={大 && !身分 ? "g2" : ""}>
                      {大 && !身分 && (
                        <button className="btn sm" style={{ width: "100%" }} disabled={残 <= 0 || selC.routed}
                          onClick={() => 押す(true)}>鼓舞（全軍）</button>
                      )}
                      <button className="btn sm" style={{ width: "100%" }} disabled={残 <= 0 || selC.routed}
                        onClick={() => 押す(false)}>{近 ? "鼓舞（自部隊と近くの隊）" : "鼓舞（自部隊）"}</button>
                    </div>
                    <div style={{ fontSize: 10, color: U.dim, lineHeight: 1.5 }}>
                      成る見込み {Math.round(見込 * 100)}%。成れば失った士気の{Math.round(割 * 100)}%を取り戻す
                      （この隊なら士気{Math.round(selC.morale)}→{Math.round(selC.morale + (100 - selC.morale) * 割)}）。
                      統率か知略の高いほう（{Math.max(selC.gen.lead || 0, selC.gen.wit || 0)}）で決まる。
                      {大 && !身分 ? "大名・総大将は全軍も励ませる。" : ""}
                      {近 ? "統率八十五以上なので、近く（三百歩）の味方の隊にも届く。" : ""}
                      統率か知略が七十以上なら一つの合戦で二度、それ未満は一度。崩れている隊の将は鼓舞できない。
                    </div>
                  </>
                );
              })()}
              {!selC.detach && (
                <>
                  <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim }}>
                    分遣 {opts[0] ? `${opts[0].used}／${opts[0].cap}` : ""}
                  </div>
                  <div className="g2">
                    {opts.map((o) => (
                      <button key={o.key} className={`btn sm ${o.key === "橋渡河点防衛" && 所選び === selC.id ? "on" : ""}`} disabled={!o.ok} title={o.why}
                        onClick={() => {
                          if (o.key === "橋渡河点防衛") 所選びを(所選び === selC.id ? null : selC.id);      // 守る所を地図で選ぶ
                          else { makeDetachment(b, selC, o.key); }
                          force((n) => (n + 1) % 1000);
                        }}>
                        {o.key === "橋渡河点防衛" && 所選び === selC.id ? "守る所の輪を押す" : 任の名(o.key)}
                      </button>
                    ))}
                  </div>
                  {/* 出した分遣隊を呼び戻す（GDD 8.7） */}
                  {(() => {
                    const mine = b.corps.filter((x) => x.detach && !x.dead && x.parentId === selC.id);
                    if (!mine.length) return null;
                    return (
                      <>
                        <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 4 }}>
                          出している分遣
                        </div>
                        {mine.map((x) => (
                          <button key={x.id} className="btn sm" style={{ width: "100%", marginBottom: 3 }}
                            disabled={x.task === "帰陣"}
                            onClick={() => { recallDetachment(b, x); force((n) => (n + 1) % 1000); }}>
                            {x.task === "帰陣" ? "帰陣中" : `${任の名(x.task) || "分遣"}を本隊へ戻す`}
                            <span style={{ fontSize: 10, color: U.dim, marginLeft: 5 }}>{fmt(corpsMen(x))}人</span>
                          </button>
                        ))}
                      </>
                    );
                  })()}
                </>
              )}
              {/* 分遣隊そのものを選んだときも戻せる */}
              {selC.detach && selC.task !== "帰陣" && (
                <button className="btn sm" style={{ width: "100%" }}
                  onClick={() => { recallDetachment(b, selC); force((n) => (n + 1) % 1000); }}>
                  本隊へ戻す
                </button>
              )}
              {selC.detach && selC.task === "帰陣" && (
                <div style={{ fontSize: 11.5, color: U.dim }}>本隊へ帰陣中。</div>
              )}
            </>
          ) : (
            <div style={{ fontSize: 11.5, color: U.dim, lineHeight: 1.6, borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
              隊をタップして選ぶと、その隊だけに前進・接戦・突撃・射撃・守備・後退を出せます。
              地面や敵をタップかドラッグでも命令できます。Escで選択解除。
            </div>
          )}
          <div style={{ fontSize: 11, color: U.dim, borderTop: `1px solid ${U.line2}`, paddingTop: 6 }}>
            {b.log.length ? b.log[b.log.length - 1].text : "　"}
          </div>
        </div>
      )}

      {b.phase === "night" && (() => {
        /* 夜の段（engine.js 夜を明かす）。寄せ手が遊ぶ側なら、翌日の強攻か兵糧攻めかを選ぶ。
           城方が遊ぶ側なら、寄せ手（采配）の思案を聞く。翌日の強攻なら、夜を明かしてから
           朝の布陣の段を挟み、両軍とも布陣を整え直す（寄せ手ははじめの陣から寄せ直す） */
        const 朝を迎える = () => {
          夜を明かして焼く(b);
          if (b.phase === "fight") { b.phase = "deploy"; b.朝の布陣 = true; setPhase("deploy"); }
          force((n) => (n + 1) % 1000);
        };
        const 寄せ手 = b.attacker === "P";
        const 采配の思案 = 寄せ手 ? null : 寄せ手の夜の思案(b);
        const 糧我 = 兵糧の日(b, 寄せ手 ? "寄せ手" : "城方"), 糧彼 = 兵糧の日(b, 寄せ手 ? "城方" : "寄せ手");
        const 門 = b.map ? b.map.gates : [];
        const 破れ = 門.filter((g) => g.broken).length;
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
            <div style={{ fontSize: 13.5, lineHeight: 1.7 }}>
              <b className="mn" style={{ fontSize: 17 }}>{b.夜 && b.夜.引き鉦
                ? `${日の名(b.日 || 1)}、${寄せ手 ? "味方" : "寄せ手"}は引き鉦を打って陣へ退いた`
                : `${日の名(b.日 || 1)}の日が暮れた`}</b>
              <span style={{ color: U.dim, marginLeft: 8 }}>（城攻めは{日の名(b.日数 || 3)}まで）</span><br />
              破れた門 {破れ}／{門.length}。夜のうちに両軍とも士気が戻り、疲れが抜け、崩れた隊も列に戻ります。城方は破れていない門の傷みを六割ほど繕います
              （破れた門は破れたまま、兵も減ったまま）。翌日の強攻なら、朝に両軍とも布陣を整え直し、寄せ手ははじめの陣から攻め直します。
              兵糧攻めに移れば合戦を終え、{ctx.十日刻み ? "この十日は囲みを続けます（十日" : "この月は囲みを続けます（ひと月"}の兵糧攻めの結果は政務の画面で報せます）。
              {RIVER.落ちた橋 ? "城の前の落ちた橋には、寄せ手が夜のうちに仮橋を架けます。" : ""}
              {糧我 != null && <><br />兵糧　味方 あと{糧我}日{糧彼 != null && 寄せ手 ? "" : ""}{!寄せ手 && 糧彼 != null ? `　寄せ手 あと${糧彼}日` : ""}</>}
            </div>
            {寄せ手 ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="btn dark" onClick={朝を迎える}>{日の名((b.日 || 1) + 1)}の強攻に移る（はじめの陣から攻め直す）</button>
                <button className="btn" onClick={() => { 兵糧攻めに移る(b); force((n) => (n + 1) % 1000); }}>兵糧攻めに移る（合戦を終え、この{ctx.十日刻み ? "十日" : "月"}は囲む）</button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: 12.5, color: 采配の思案 === "退く" ? "#3E7A3A" : U.dim, flex: 1 }}>
                  {采配の思案 === "退く" ? "寄せ手は強攻をやめ、兵糧攻めに移る気配です。"
                    : "寄せ手は明朝、はじめの陣から寄せ直してくる気配です。城方も布陣を整え直せます。"}
                </span>
                <button className="btn dark" onClick={() => { if (采配の思案 === "退く") { 兵糧攻めに移る(b); force((n) => (n + 1) % 1000); } else 朝を迎える(); }}>
                  {采配の思案 === "退く" ? "夜が明ける（寄せ手は兵糧攻めに移った）" : "夜を明かして布陣を整える"}
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {b.phase === "over" && (
        <div style={{ display: "flex", flexDirection: land ? "column" : "row", gap: 8, alignItems: land ? "stretch" : "center", width: "100%" }}>
          {/* 寄せ手が兵糧攻めに移った（engine.js 兵糧攻めに移る・三日目の暮れ）。遊ぶ側が寄せ手なら
              「撤退」ではなく、強攻を打ち切って囲みを続けることを見出しにする */}
          <span className="mn" style={{ fontSize: 19, color: b.result === "P" ? "#3E7A3A" : b.result === "日没" || (b.兵糧攻めへ && b.attacker === "P") ? "#7C7668" : "#B0483C" }}>
            {b.result === "P" ? "勝利" : b.result === "日没" ? "日没・両軍撤収" : b.兵糧攻めへ && b.attacker === "P" ? "兵糧攻めへ" : b.orderly ? "撤退" : "敗北"}
          </span>
          <span style={{ fontSize: 12, color: U.dim, flex: 1 }}>
            {b.兵糧攻めへ && <>{b.attacker === "P" ? `強攻を打ち切り、兵糧攻めに移った（この${ctx.十日刻み ? "十日" : "月"}は囲みを続け、結果は政務の画面で報せる）。` : "寄せ手は強攻を打ち切り、兵糧攻めに移った。"}<br /></>}
            損害　直属 {fmt(b.corps.filter((c) => c.side === "P").reduce((a, c) => a + c.loss["直属"], 0))}人／
            地域 {fmt(b.corps.filter((c) => c.side === "P").reduce((a, c) => a + c.loss["地域"], 0))}人
          </span>
          <button className="btn dark" onClick={() => { 組をみな納める(b); onEnd(b); }}>戦場を離れる</button>
        </div>
      )}
    </>
  );

  /* 撤退の念押し（GDD 8.2）。

     撤退は取り返しがつかない。一括命令の並びに「全軍撤退」があり、その隣は
     「全軍待機」である。指の下で一つずれれば、押した瞬間に全軍が戦場を離れる。
     押したら必ず問い、了解を得てから退く。 */
  /* 持ち場を解く（GDD 12.6）。

     天下分け目の高み・押さえは、采配のもとでは持ち場を離れない。しかし遊ぶ側が
     一度手ずから動かした隊を、また委ねたときに元の持ち場へ戻らせるのは筋が違う
     ――もうそこにはいないし、遊ぶ側の考えで動かした結果である。手を離した隊が
     委任に戻ったら、縄を解いて、常のとおり近い敵に当たらせる。 */
  const 持ち場を解く = (c) => {
    if (!c || !c.手離れ) return;
    c.持ち場 = null; c.手離れ = false;
  };

  const 退き実行 = () => {
    const k = 退き確認;
    set退き確認(null);
    if (!k) return;
    if (k.引き鉦) { 引き鉦を打つ(b); force((n) => (n + 1) % 1000); return; }
    if (k.全軍) allOrder("撤退");
    else if (k.corps && k.corps.gen.lord && !b.筋書き) {
      /* 総大将が退けば、軍は退く（GDD 8.7）。

         大将の旗が戦場を去ったのに、諸将だけが踏み止まるということはない。
         総大将の撤退は全軍の撤退である。念押しの文でもそう告げる。 */
      allOrder("撤退");
      b.log.push({ t: b.t, text: `${k.corps.gen.name}の旗が退いた。全軍がこれに続く。` });
    }
    else if (k.corps) {
      const c = k.corps;
      const r = 退かせる(b, c, false);            // 一隊だけ抜けるので追い討ちは重い
      b.log.push({ t: b.t, text: r && r.損
        ? `${c.gen.name}隊が槍を引いて戦場を離れる。背を追われ${fmt(r.損)}人を失った。`
        : `${c.gen.name}隊が戦場を離れる。` });
      if (r && r.損) notify(b, `${c.gen.name}隊、退き口で${fmt(r.損)}人を失う。`, "bad");
    }
    force((n) => (n + 1) % 1000);
  };
  /* 軍議の札（物頭・侍大将の風雲の野戦。hitori/gungi.js。遊ぶ人への案の 戦一「軍議で持ち場を願い出る・策を献じる」）。
     持ち場（先手・脇備え・後備え）は覚えで、策（伏兵・迂回）は知略で容れられる。どれも選ばなければ、これまでどおり預かる隊の内で
     戦う。選び直せば外れる */
  const 軍議の札 = 軍議選び && 一人Ref.current && (() => {
    const 一人 = ctx.一人 || {}, 覚え = 一人.覚え == null ? 50 : 一人.覚え, 知略 = 一人.知略 == null ? 25 : 一人.知略, 選 = 軍議選び;
    const 預 = b.corps.find((c) => c.id === 一人Ref.current.隊id);
    const 割 = Math.round(策の見込み(知略) * 10);
    const 小 = { fontSize: 10.5, opacity: 0.8, marginLeft: 4 };
    return (
      <div className="modal" onMouseDown={stop} onMouseUp={stop}>
        <div className="card" style={{ maxWidth: 470 }}>
          <div className="mn" style={{ fontSize: 20, marginBottom: 6 }}>軍議</div>
          <div style={{ fontSize: 12.5, lineHeight: 1.9 }}>
            合戦の前に軍議が開かれた。{預 ? `${預.name}の隊` : "預かる隊"}にいる物頭として、持ち場を願い出て、策を献じることができる。
            容れられれば、組下（組頭の組をみな）を率いて隊を離れ、その所に立つ。
          </div>
          <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 9 }}>持ち場を願い出る（いまの覚え {覚え}）</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 3 }}>
            {持ち場の並び.map((k) => {
              const 定 = 軍議の持ち場[k], 通る = 覚え >= 定.覚え;
              return <button key={k} className={`btn sm ${選.持ち場 === k ? "on" : ""}`} title={定.説}
                onClick={() => set軍議選び({ ...選, 持ち場: 選.持ち場 === k ? null : k })}>
                {k}<span className="num" style={小}>勲功{定.倍}倍・{定.覚え ? `覚え${定.覚え}から` : "いつでも"}{通る ? "" : "（覚えが足りない）"}</span></button>;
            })}
            <button className={`btn sm ${!選.持ち場 ? "on" : ""}`} onClick={() => set軍議選び({ ...選, 持ち場: null })}>上司に任せる</button>
          </div>
          <div style={{ fontSize: 10.5, letterSpacing: ".14em", color: U.dim, marginTop: 9 }}>策を献じる（いまの知略 {知略}・容れられる見込み {割}割）</div>
          {/* 全軍のはじめの動き（battle/sakusen.js の四つの作戦）。総大将の考えに印を付け、別の作戦を押せば、それを献じる */}
          <div style={{ marginTop: 4 }}>
            <作戦の行ら 表={作戦の表Ref.current} 今={選.策 === "迂回" ? null : 選.策 || (今の策 && 今の策.鍵)} 印={今の策 ? { [今の策.鍵]: "総大将の考え" } : {}}
              on選ぶ={(k) => set軍議選び({ ...選, 策: !k || (今の策 && k === 今の策.鍵) ? null : k })}
              中={(k) => (k === "伏兵" && 選.策 === "伏兵" ? <div style={{ fontSize: 11.5 }}>組下を率いて、道ぞいの森や村に隠れる</div> : null)} />
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
            {["迂回"].map((k) => {
              const 場 = 預 ? 策の所(b, k, 預) : null;
              return <button key={k} className={`btn sm ${選.策 === k ? "on" : ""}`} disabled={!場} title={場 ? 軍議の策[k].説 : "回り込める地がない"}
                onClick={() => set軍議選び({ ...選, 策: 選.策 === k ? null : k })}>
                {k}<span className="num" style={小}>{場 ? `組下だけで、${軍議の策[k].説}` : "できない"}</span></button>;
            })}
            <button className={`btn sm ${!選.策 ? "on" : ""}`} onClick={() => set軍議選び({ ...選, 策: null })}>献じない</button>
          </div>
          <div style={{ margin: "10px 0", padding: "9px 11px", background: "rgba(47,93,140,0.08)", borderLeft: "3px solid #2F5D8C", fontSize: 11.5, lineHeight: 1.9 }}>
            伏兵か迂回が容れられれば、持ち場の代わりにその所に立つ（容れられなければ持ち場を見る）。ほかの作戦が容れられれば、全軍のはじめの動きがそれに変わる。勲功は組下の隊の働きで量り、持ち場の倍を掛ける。策が当たれば（勝ち戦で、伏兵は伏せが敵に現れ、ほかは槍を合わせれば）勲功を{策の功}足す。
          </div>
          <button className="btn dark" style={{ width: "100%" }} onClick={軍議を終える}>軍議を終えて合戦へ</button>
        </div>
      </div>
    );
  })();
  /* 引き鉦の念押し。この日の攻めをやめる（一日を費やすので、指の滑りでは打たせない） */
  const 引き鉦の札 = 退き確認 && 退き確認.引き鉦 && (() => {
    const 損 = Math.round(この日の損(b) * 100);
    const 終い = !(b.日数 && (b.日 || 1) < b.日数);
    return (
      <div className="modal" onMouseDown={stop} onMouseUp={stop}>
        <div className="card" style={{ maxWidth: 430 }}>
          <div className="mn" style={{ fontSize: 20, marginBottom: 6 }}>この日の攻めをやめますか</div>
          <div style={{ fontSize: 12.5, lineHeight: 1.95 }}>
            引き鉦を打ち、全軍を陣へ退かせます（この日の損は寄せた兵の<b>{損}％</b>）。
            {終い ? <>今日は{日の名(b.日 || 1)}で強攻の日数が尽きているので、<b>兵糧攻め</b>に移ります。</>
              : <>この日の攻めはここまでとし、<b>夜の段</b>に移ります（翌日も攻めるか、兵糧攻めに移るかを選べます）。</>}
          </div>
          <div style={{ margin: "10px 0", padding: "9px 11px", background: "rgba(47,93,140,0.08)",
            borderLeft: "3px solid #2F5D8C", fontSize: 11.5, lineHeight: 1.9 }}>
            備えを崩さずに退くので、追い討ちは受けません。破った門は破れたまま、城方の兵も減ったままです
            （城方は夜のうちに、破れていない門の傷みを六割ほど繕います）。
          </div>
          <div style={{ display: "flex", gap: 9 }}>
            <button className="btn" style={{ flex: 1 }} onClick={() => set退き確認(null)}>取りやめる</button>
            <button className="btn dark" style={{ flex: 1 }} onClick={退き実行}>承知。引き鉦を打つ</button>
          </div>
        </div>
      </div>
    );
  })();
  const 退きの札 = 退き確認 && !退き確認.引き鉦 && (() => {
    const 全 = !!退き確認.全軍;
    const c = 退き確認.corps;
    const 兵 = 全 ? pMen : c ? corpsMen(c) : 0;
    const 隊数 = b.corps.filter((x) => x.side === "P" && !x.dead && !x.destroyed && !x.routed).length;
    return (
      <div className="modal" onMouseDown={stop} onMouseUp={stop}>
        <div className="card" style={{ maxWidth: 430 }}>
          <div className="mn" style={{ fontSize: 20, marginBottom: 6 }}>
            {全 ? "全軍を退かせますか"
              : c.gen.lord && !b.筋書き ? `${c.gen.name}は総大将です。退けば全軍が退きます`
                : `${c.gen.name}隊を退かせますか`}
          </div>
          <div style={{ fontSize: 12.5, lineHeight: 1.95 }}>
            {全
              ? <>退き鉦を鳴らし、<b>{隊数}隊{fmt(兵)}人</b>が戦場を離れます。この合戦は<b>撤退</b>として終わります。</>
              : <><b>{fmt(兵)}人</b>が戦場を離れます。一度退いた隊は、この合戦には戻せません。</>}
          </div>
          <div style={{ margin: "10px 0", padding: "9px 11px", background: "rgba(176,72,60,0.08)",
            borderLeft: "3px solid #B0483C", fontSize: 11.5, lineHeight: 1.9 }}>
            {全
              ? "一斉に退き鉦を鳴らすので統制は保たれ、追い討ちの損は小さく済みます（槍を合わせている隊は兵の四分ほどを失います）。ただし城は落ちず、兵と兵糧は費えます。"
              : "一隊だけ槍を引くので、背を追われます（槍を合わせていれば兵の七分ほどを失い、士気と隊列も崩れます）。残る隊だけで戦うことになります。"}
          </div>
          <div style={{ display: "flex", gap: 9 }}>
            <button className="btn" style={{ flex: 1 }} onClick={() => set退き確認(null)}>取りやめる</button>
            <button className="btn dark" style={{ flex: 1 }} onClick={退き実行}>
              {全 ? "承知。全軍退く" : "承知。この隊を退かせる"}
            </button>
          </div>
        </div>
      </div>
    );
  })();

  /* 筋書きの問い（GDD 8.9）。

     好機はいつも同じ形で訪れるとは限らない。条件が揃ったところで盤が問い、
     遊ぶ側が諾否を決める。家康を前へ出すか、問鉄砲を撃つか――どれも
     取り返しのつかぬ一手であるから、黙って進めるわけにはいかない。 */
  /* 筋書きの札（問いと覚え）は関ヶ原の一戦のものである。天下分け目は同じ
     「筋書きの野」の仕組みに乗っているが、分岐の覚えも問いも持たない。 */
  const 筋 = b.分け目 ? null : b.筋書き;
  const 問いの札 = 筋 && 筋.問い && (
    <div className="modal" onMouseDown={stop} onMouseUp={stop}>
      <div className="card" style={{ maxWidth: 460 }}>
        <div className="mn" style={{ fontSize: 19, marginBottom: 8 }}>好機</div>
        <div style={{ fontSize: 13, lineHeight: 2.0 }}>{筋.問い.文}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button className="btn dark" style={{ flex: 1, padding: 11 }}
            onClick={() => { 合戦の問いに答える(b, true); setSpeed(speedRef.current || 1); 問い直し((n) => n + 1); }}>
            {筋.問い.諾文}
          </button>
          <button className="btn" style={{ flex: 1, padding: 11 }}
            onClick={() => { 合戦の問いに答える(b, false); 問い直し((n) => n + 1); }}>
            {筋.問い.否文}
          </button>
        </div>
      </div>
    </div>
  );
  /* 筋書きの覚え（GDD 8.9）。分岐の条件を並べ、揃ったものに印をつける。 */
  const 覚え = 筋 ? 筋書きの覚え(b) : [];
  const 覚えの札 = 筋 && (
    <div style={{ position: "absolute", right: 8, bottom: 8, zIndex: 40, maxWidth: "min(430px, 92vw)" }}
      onMouseDown={stop} onMouseUp={stop}>
      <button className="btn" style={{ padding: "7px 12px", fontSize: 12, background: "rgba(255,255,255,0.92)" }}
        onClick={() => set覚え開く((v) => !v)}>
        筋書きの覚え {覚え開く ? "▼" : "▲"}
        <span style={{ color: U.dim, marginLeft: 7 }}>
          {覚え.filter((x) => x.済).length}／{覚え.length}
        </span>
      </button>
      {覚え開く && (
        <div style={{ marginTop: 6, background: "rgba(255,255,255,0.95)", border: `1px solid ${U.line}`,
          borderRadius: 8, padding: "10px 12px", maxHeight: "58vh", overflow: "auto" }}>
          {覚え.map((x) => (
            <div key={x.題} style={{ marginBottom: 9 }}>
              <div className="mn" style={{ fontSize: 13.5, color: x.済 ? "#3E7A3A" : "#33332F" }}>
                {x.済 ? "✔" : "□"} {x.題}
              </div>
              {x.但 && <div style={{ fontSize: 10.5, color: U.dim, lineHeight: 1.7 }}>{x.但}</div>}
              {x.条.map((j, k) => (
                <div key={k} style={{ fontSize: 11.5, lineHeight: 1.85, marginLeft: 10,
                  color: j.可 ? "#3E7A3A" : U.dim }}>
                  {j.可 ? "○" : "×"} {j.文}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  /* 下知を断られた訳。束の間だけ盤の下に出す。 */
  const 咎めの帯 = 咎め && (
    <div style={{ position: "absolute", left: "50%", bottom: 132, transform: "translateX(-50%)",
      background: "rgba(44,40,32,0.92)", color: "#F6F2E6", padding: "9px 16px", borderRadius: 7,
      fontSize: 13, zIndex: 60, pointerEvents: "none", maxWidth: "86vw", textAlign: "center" }}>
      {咎め}
    </div>
  );

  /* ---- 縦に持った画面の下の欄（遊ぶ人の申し出：「他のiphoneも含めて、フィールド部分を増やしてください。下の部分をフィールドを
     動かすと下に隠れるなどして、フィールドを見やすくしてください。フィールドが全てなはずで、今は説明も長いし、隠せもしないので
     操作しづらいです」） ----
     もとは盤の下に欄を並べ（丈の四割まで）、盤はそのぶん狭かった。背中の視点では左の釦の列（収納・広く）も出ないので、欄を
     しまう手立てが無かった。いまは縦に持った画面では、盤を下まで広げ、欄は盤の上に重ねて下から出す（下の欄）。
       ・盤（背中越しも）を指でなぞる・二本の指で摘む・車を回すと、欄は下へしまう（叩くだけではしまわない。隊を選んで下知する
         ため）。欄・釦の上から始めた指は数えない
       ・盤の下の真ん中の つまみ（▲展開／▼収納）で出し入れする。左の釦の列の「収納／展開」も同じ
       ・欄が出ているあいだは、盤の下に置いた物（視点の釦・報せ・背中越しの方向キーと釦）を欄の上へ持ち上げる（隠れない）
     横に持った画面は、これまでどおり盤の右に欄を並べる */
  const 縦の欄 = !land && !wide;
  /* 報せ（b.notices）の置き場（下の 報せら）。背中越しで突く・受ける・駆ける・一騎駆けの釦（hitori/SenakaFuda.jsx）が出ている縦の
     画面では、盤の上に置かず、左上の札の列（名札・「合戦を止めている」などの下）に積む（遊ぶ人の申し出：「この威力偵察の記載不要
     です。邪魔ですよね？…書くとしたら上か下かこれまでのところに記載してください」。もとは釦の上の右の半ばに持ち上げていて、盤の
     真ん中にかかっていた） */
  const 今の報せ = (b.notices || []).filter((n) => b.t - n.t < 6).slice(-3);
  const 丸釦が出る = !!(降り段 && 身分 === "足軽");
  const 報せを左上に = 丸釦が出る && !land && (降り段 === "地" || 寄りで動ける);
  const 欄の内か = (t) => !!(t && t.closest && t.closest(".bsheet, button, .mbtn, .grip"));
  const 下欄をしまう = () => { if (縦の欄) set下欄(false); };
  const 指の手当て = {
    onPointerDownCapture: (e) => {
      if (!縦の欄 || 欄の内か(e.target)) return;
      指の始めRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (指の始めRef.current.size >= 2) 下欄をしまう();            // 二本の指（摘む）
    },
    onPointerMoveCapture: (e) => {
      const 始 = 指の始めRef.current.get(e.pointerId);
      if (始 && Math.hypot(e.clientX - 始.x, e.clientY - 始.y) > 8) { 指の始めRef.current.delete(e.pointerId); 下欄をしまう(); }   // なぞる（八画素より動いた）
    },
    onPointerUpCapture: (e) => { 指の始めRef.current.delete(e.pointerId); },
    onPointerCancelCapture: (e) => { 指の始めRef.current.delete(e.pointerId); },
    onWheelCapture: (e) => { if (!欄の内か(e.target)) 下欄をしまう(); },
  };
  /* 欄の丈を量って、盤の下に置いた物を持ち上げる丈にする（--sheet-h。出ていなければ〇）。つまみの丈は --tab-h */
  useLayoutEffect(() => {
    const el = 下欄Ref.current, h = el ? el.offsetHeight : 0;
    if (Math.abs(h - 下欄の丈Ref.current) > 1) { 下欄の丈Ref.current = h; set下欄の丈(h); }
  });
  const つまみの丈 = 30;
  { const 隠 = 縦の欄 && 下欄 ? 下欄の丈 : 0, r = 欄の下Ref.current; if (!r.丈 && 隠) r.刻 = performance.now(); r.丈 = 隠; }
  const 盤の下の丈 = { "--sheet-h": 縦の欄 && 下欄 ? `${下欄の丈}px` : "0px", "--tab-h": 縦の欄 ? `${つまみの丈}px` : "0px" };

  return (
    <div className="sp" style={{ height: "100dvh", background: U.paper, overscrollBehavior: "none", position: "relative" }} onMouseDown={stop} onMouseUp={stop}>
      {退きの札}
      {引き鉦の札}
      {軍議の札}
      {!地の身 && !身分 && 問いの札 /* 好機の問いは総大将の判断なので、自分の身で戦っているあいだと一人働きの合戦では出さない */}
      {咎めの帯}
      {!地の身 && 覚えの札 /* 自分の身で戦っているあいだは出さない（盤だけを広げたとき、右下の突くの釦に重なる） */}
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", minHeight: 0 }}>
        {!wide && (
        <div className="bar bt">
          {/* 戦況は横に繰り、速さの指図だけは右端に留める（GDD 15.1）。
              帯を一段に詰めたとき、狭い画面では速さの釦が画面の外へ出ていた。
              盤を止められないのは、遊ぶ側にとって手綱を失うに等しい。 */}
          <div className="barin">
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className="dot" style={{ background: ctx.pColor }} /><b className="mn" style={{ fontSize: 14 }}>{ctx.pName}</b>
          </span>
          <span className="kv">兵 <b className="num">{fmt(pMen)}</b></span>
          <span className="kv">士気 <b className="num">{pMor}</b></span>
          <span className="mn" style={{ color: U.dim }}>対</span>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className="dot" style={{ background: ctx.eColor }} /><b className="mn" style={{ fontSize: 14 }}>{ctx.eName}</b>
          </span>
          <span className="kv">兵 <b className="num">{fmt(eMen)}</b></span>
          {日和見の兵 > 0 && (
            <span className="kv" style={{ color: "#8A6A10" }}>
              去就未定 <b className="num">{fmt(日和見の兵)}</b>
            </span>
          )}
          {/* 盤の名にすでに「城下」「の囲み」が付いていれば、重ねて添えない（城下下と出ていた） */}
          <span className="kv">{ctx.古戦場 ? `${ctx.古戦場.replace(/（.*$/, "")}の野戦` : <>{ctx.place}{/城下$|の囲み$/.test(ctx.place || "") ? ""
            : ctx.mode === "castle" ? (/城$/.test(ctx.place || "") ? "攻め" : "城攻め") : ctx.mode === "clash" ? "の野戦" : "下"}</>}・{b.weather}</span>
          {/* 数日がかりの城攻め（engine.js 夜を明かす）。何日目・刻と、両軍の兵糧の残り。
              門の傷みの並びより前に置く（並びが長く、狭い画面では後ろが押し出される） */}
          {b.日数 ? (
            <span className="kv" style={{ whiteSpace: "nowrap" }}>
              <b>{日の名(b.日 || 1)}　{b.phase === "night" ? "夜" : `${今の刻(b)}の刻`}</b>
              {b.兵糧 && (
                <span style={{ color: U.dim, marginLeft: 6 }}>
                  兵糧 {b.attacker === "P" ? "味方" : "寄せ手"}<b className="num">{兵糧の日(b, "寄せ手")}</b>日
                  {(b.attacker !== "P" || b.兵糧見える) ? <>・{b.attacker === "P" ? "城方" : "味方"}<b className="num">{兵糧の日(b, "城方")}</b>日</> : null}
                </span>
              )}
            </span>
          ) : null}
          {/* 囲みの輪（engine.js 囲みを測る）。四方を囲めば城兵は死兵となり、空けておけば落ち延びる */}
          {ctx.mode === "castle" && b.map && b.囲み && b.phase === "fight" ? (
            <span className="kv" style={{ whiteSpace: "nowrap", color: b.死兵 ? "#B0483C" : U.dim }}
              title="四方を囲めば城兵は死兵となって最後まで戦い、一方を空けておけば崩れた城兵はそこから落ち延びる（囲師必闕）">
              {b.死兵 ? "死兵（四方を囲む）" : b.囲み.数 >= 4 ? "四方を囲む"
                : `囲み${["零", "一", "二", "三"][b.囲み.数]}方（${b.囲み.空き.map((n) => 囲みの方の名(n, b.map)).join("・")}が空く）`}
            </span>
          ) : null}
          {/* 後詰（engine.js 後詰を入れる）。城方には着く見込みを出す。寄せ手には着くまで知らせない */}
          {ctx.mode === "castle" && b.後詰 && b.後詰.length ? (() => {
            const 城方 = b.後詰[0].側 === "P";
            const 着 = b.後詰.filter((r) => r.入った), 待 = b.後詰.filter((r) => !r.入った);
            const 刻名 = (r) => ["朝", "昼前", "昼", "昼すぎ", "夕刻"][Math.min(4, Math.floor(r.刻 * 5))];
            const 文 = 着.length ? `後詰着到（${着.map((r) => r.家).join("・")}）`
              : 城方 && 待.length ? `後詰 ${日の名(待[0].日)}の${刻名(待[0])}ごろ・${待[0].方}から` : null;
            return 文 ? (
              <span className="kv" style={{ whiteSpace: "nowrap", color: 着.length ? (城方 ? "#5C8A3A" : "#B0483C") : U.dim }}
                title="城を救いに来た後詰。着けば来た方の盤の端から現れ、城方は呼応して打って出る">{文}</span>
            ) : null;
          })() : null}
          {ctx.mode === "castle" && b.map && b.map.gates.map((gt) => (
            <span key={gt.key} style={{ fontSize: 11, color: U.dim }}>
              {gt.key}
              <b style={{ color: gt.broken ? "#B0483C" : gt.hp / gt.max > 0.4 ? U.text : "#C89A3A" }}>
                {gt.broken ? "破" : `${Math.round((gt.hp / gt.max) * 100)}%`}
              </b>
            </span>
          ))}
          {ctx.mode === "castle" && b.map && b.press != null && (
            <span style={{ fontSize: 11, color: U.dim }}>
              城の傾き<b style={{ color: b.press > 0.6 ? "#B0483C" : U.text }}>{Math.round(b.press * 100)}%</b>
            </span>
          )}
          <span style={{ flex: 1 }} />
          <span className="kv num">
            {Math.floor(b.t / 60)}:{String(Math.floor(b.t % 60)).padStart(2, "0")}
            <span style={{ color: U.dim }}>／日没まで{Math.max(0, Math.ceil((b.dusk - b.t) / 60))}分</span>
          </span>
          </div>
          {phase === "fight" && (
            /* 背中越し（一人視点）のあいだは、停止と微速だけ。ほかの速さは押せなくする（上の 速さ縛り・背中の速さ の説明）。
               盤の視点では、一人働きの合戦でも低速・通常・早送りを選べる */
            <span className={`tsugi hayasa${極微速あり ? " tsume" : ""}`} title={速さ縛り ? "一人視点（背中越し）では停止と微速だけ（盤の視点では速い速さも選べる。委ねて結果を見ることもできる）" : undefined}>
              <button className={`btn sm ${speed === 0 ? "on" : ""}`} onClick={() => setSpeed(0)}>停止</button>
              {極微速あり && <button className={`btn sm ${Math.abs(speed - 極微速の値) < 1e-9 ? "on" : ""}`} onClick={() => setSpeed(極微速の値)}
                title={`寄って眺めるための遅さ。兵が歩く姿になります（合戦の進みは微速の約${Math.round(眺めの倍 * 10) / 10}分の一）`}>極微速</button>}
              <button className={`btn sm ${Math.abs(speed - 微速の値) < 1e-9 ? "on" : ""}`} onClick={() => setSpeed(微速の値)}>微速</button>
              <button className={`btn sm ${speed === 0.3 ? "on" : ""}`} disabled={速さ縛り} onClick={() => setSpeed(0.3)}>低速</button>
              <button className={`btn sm ${speed === 0.6 ? "on" : ""}`} disabled={速さ縛り} onClick={() => setSpeed(0.6)}>通常</button>
              <button className={`btn sm ${speed === 早送りの速さ ? "on" : ""}`} disabled={速さ縛り} onClick={() => setSpeed(早送りの速さ)}
                title="通常の四倍で進めます（行軍の間など）">早送り</button>
            </span>
          )}
        </div>
        )}

        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: land ? "row" : "column", position: "relative", overflow: "hidden", ...盤の下の丈 }}
          {...指の手当て}>
          <div ref={wrapRef} className="fieldwrap"
            style={{ flex: 1, minWidth: 0, minHeight: 0, position: "relative", background: "#B9C99C", overflow: "hidden" }}
            onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={() => (gesture.current = null)}
            onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={onUp} onTouchCancel={onCancel}
            onWheel={(e) => zoomAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY)}>
            {/* 遠近のある眺めの画布の置き場（下）と、その支度の知らせ。上の画布は透けていて、名札と空模様を描く */}
            {実か.current && <div ref={宿Ref} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />}
            <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none", position: "relative" }} />
            {遠Ref.current && (遠Ref.current.段 === "支度" || 仕上げRef.current) && !委ね中 && (
              <div className="mn" style={{ position: "absolute", left: "50%", top: "42%", transform: "translate(-50%,-50%)", zIndex: 5, pointerEvents: "none", textAlign: "center",
                padding: "10px 20px", borderRadius: 8, background: "rgba(40,40,36,.88)", color: "#fff", fontSize: 15, lineHeight: 1.7 }}>
                戦場を支度しています<div style={{ fontSize: 12, opacity: 0.85 }}>{遠Ref.current.進み}</div>
              </div>
            )}
            {/* 委ねている間の目安。戦場の刻がどこまで進んだかを示す。 */}
            {委ね中 && (
              <div style={{ position: "absolute", inset: 0, zIndex: 20, background: "rgba(244,241,232,.92)",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
                <div className="mn" style={{ fontSize: 22 }}>諸将に委ねている</div>
                <div style={{ fontSize: 12, color: U.dim }}>
                  戦場の刻　{Math.floor(b.t / 60)}:{String(Math.floor(b.t % 60)).padStart(2, "0")}
                  　／　日没まで {Math.max(0, Math.round((b.dusk - b.t) / 60))} 分
                </div>
                <div style={{ width: 240, height: 6, background: "#EEEBE2", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ width: `${Math.min(100, (b.t / b.dusk) * 100)}%`, height: "100%", background: U.ink }} />
                </div>
                <div style={{ fontSize: 11.5, color: U.dim }}>
                  <span className="dot" style={{ background: ctx.pColor, marginRight: 5 }} />{fmt(pMen)}
                  <span style={{ margin: "0 8px" }}>対</span>
                  <span className="dot" style={{ background: ctx.eColor, marginRight: 5 }} />{fmt(eMen)}
                </div>
                {/* 委ねたあとでも、途中から手綱を取り戻せる（GDD 8.5）。
                    委ね直すこともできる。任せきりにするかどうかは、その都度の判断である。 */}
                <button className="btn" style={{ marginTop: 6 }}
                  onClick={() => {
                    /* 手綱を取り戻す（GDD 8.5）。

                       もとは絵を描き直すだけで、盤の側は委ねたままであった。隊は
                       みな委任の印を負い、軍としての引き際も采配が判ずるので、
                       戻したはずの手が一つも利かない。遊ぶ側の申し出は「委ねて
                       結果を見るから、プレイに戻す釦を押してもプレイに戻せない」
                       であった。委任の印を外し、軍の引き際も己の判断に返す。 */
                    手綱を取り戻す(bRef.current, "P");
                    委ねRef.current = false; set委ね中(false); setSpeed(0.6);
                    force((n) => (n + 1) % 1000);
                  }}>
                  手綱を取り戻す
                </button>
              </div>
            )}
            {(() => {
              const 報せら = 今の報せ;
              if (!報せら.length || 報せを左上に) return null;           // 背中越しの縦の画面では左上の札の列に出す（上の 報せを左上に）
              /* 報せは盤の下に出す。上に出していたころは、縦に持った携帯で
                 左上の道具立て（拡大・縮小・全体・収納・広く）と重なって、
                 釦が読めなくなっていた。下は空いている。
                 縦に持った画面では、下の欄とつまみの上へ持ち上げる（上の 下の欄）。
                 下の釦とは重ねない（遊ぶ人の答え：「務め：…」の報せが「人」の釦と重なる件は「直してください」）。
                   ・左下の視点の釦（人・盤。下の 視点の釦）が出ていれば、報せはその右から並べる
                   ・背中越しで突く・受ける・駆ける・一騎駆けの釦（hitori/SenakaFuda.jsx。右下の、下から二百あまりまで）が
                     出ているとき（足軽から三百人長）は、横に持った画面なら釦の左までに収める。縦に持った画面（幅が足りない）
                     では盤の下に置かず、左上の札の列に積む（上の 報せを左上に。hitori/SenakaFuda.jsx 報せら）。もとは釦の上へ
                     持ち上げて右の半ばに置いていたが、盤の真ん中にかかって邪魔だった（遊ぶ人の申し出：「邪魔ですよね？…書くと
                     したら上か下かこれまでのところに」）
                 字が釦のあいだに収まらなければ、切らずに折り返す（もとは一行に切り詰めて「…」で終わり、務めの文が読めなかった）。
                 重ねる段は、折り返した高さに合わせて積む */
              const 視点の釦が出る = !!(身分 && (bRef.current.phase === "fight" || 降り段));
              /* 視点の釦の幅は五十四（指で触れる画面では六十六。ui/css.js .mbtn）。広いほうに八の間を足す */
              const 釦の右 = "calc(max(12px, env(safe-area-inset-left)) + 74px)";
              return (
                <div style={{ position: "absolute", zIndex: 5, pointerEvents: "none", display: "flex", flexDirection: "column-reverse", alignItems: "center", gap: 6,
                  left: 視点の釦が出る ? 釦の右 : "4%",
                  right: 丸釦が出る && land ? "calc(max(12px, env(safe-area-inset-right)) + 212px)" : "4%",
                  bottom: "calc(16px + var(--sheet-h, 0px) + var(--tab-h, 0px))" }}>
                  {報せら.map((n, i) => (
                    <div key={`${n.t}-${i}`} className="mn"
                      style={{ padding: "7px 16px", borderRadius: 8, fontSize: 15, lineHeight: 1.45, maxWidth: "100%", textAlign: "center",
                        background: n.kind === "bad" ? "rgba(176,72,60,0.93)" : n.kind === "good" ? "rgba(62,122,58,0.93)" : "rgba(40,40,36,0.9)",
                        color: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,0.25)" }}>
                      {n.text}
                    </div>
                  ))}
                </div>
              );
            })()}
            {/* しまったときの要約。盤の上に浮かせるので、盤は狭まらない。
                縦に持った携帯では幅が足りぬので、字も間合いも詰める。 */}
            {wide && (
              <div style={{ position: "absolute", right: 8, top: 8, zIndex: 6, display: "flex",
                gap: land ? 6 : 極微速あり ? 3 : 4, alignItems: "center", opacity: 0.92,
                background: "rgba(255,255,255,.90)", border: `1px solid ${U.line}`, borderRadius: 18,
                padding: land ? "5px 10px" : 極微速あり ? "3px 6px" : "3px 7px", fontSize: land ? 11.5 : 10.5 }}
                onMouseDown={stop} onMouseUp={stop}>
                <span className="dot" style={{ background: ctx.pColor }} /><b className="num">{fmt(pMen)}</b>
                <span style={{ color: U.dim }}>対</span>
                <span className="dot" style={{ background: ctx.eColor }} /><b className="num">{fmt(eMen)}</b>
                <span className="num" style={{ color: U.dim }}>{Math.floor(b.t / 60)}:{String(Math.floor(b.t % 60)).padStart(2, "0")}</span>
                {phase === "fight" && [["停", 0], ...(極微速あり ? [["極", 極微速の値]] : []), ["微", 微速の値], ["低", 0.3], ["通", 0.6], ["早", 早送りの速さ]].map(([lb, v]) => (
                  <button key={lb} className={`btn sm ${Math.abs(speed - v) < 1e-9 ? "on" : ""}`} disabled={速さ縛り && v !== 0 && v !== 微速の値}
                    style={{ padding: land ? "3px 6px" : 極微速あり ? "2px 4px" : "2px 5px", fontSize: land ? 12 : 10.5 }}
                    onClick={() => setSpeed(v)}>{lb}</button>
                ))}
              </div>
            )}
            {/* 道具立て（GDD 8.1）。

                縦に持った携帯では、上の帯と下の欄に挟まれて盤が狭い。「広く」を
                押せば、帯も欄も左の釦もまとめて引っ込み、盤だけが残る。
                残るのは隅の取っ手一つで、押せば同じ道を通って戻ってくる。

                もとは「収納」と「広く」が別々で、二度押さねば広くならず、
                しかも左の釦の列は残ったままであった。 */}
            <div className={`mapctl l bctl${wide || 降り段 ? " hid" : ""}`}
              onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onTouchEnd={stop}>
              <div className="mbtn" onClick={() => zoomAt(1.3, null)}><b>＋</b>拡大</div>
              <div className="mbtn" onClick={() => zoomAt(0.77, null)}><b>−</b>縮小</div>
              <div className="mbtn" onClick={fitAll}><b>⛶</b>全体</div>
              {/* 縦に持った画面では下の欄を出し入れする（上の 下の欄）。横に持った画面では右の欄 */}
              <div className="mbtn" onClick={() => (land ? setPanel((v) => !v) : set下欄((v) => !v))}><b>▤</b>{(land ? panel : 下欄) ? "収納" : "展開"}</div>
              <div className="mbtn" onClick={() => setWide(true)}><b>⤢</b>広く</div>
              {/* 視点（battle/naname.js）。斜めから見下ろすか、真上から見るか */}
              <div className="mbtn" onClick={() => {
                /* カメラは盤の所で持っているので、替えても同じ所が真ん中に映る */
                set視点(斜めを替える(!視点));                        // 下の 視点を替える（背中越しへの釦）とは別のもの。もとは名が重なり、この釦で背中越しへ降りてしまっていた
                斜め地Ref.current = null; 斜め城Ref.current = null;
                if (実か.current) { force((n) => (n + 1) % 1000); return; }      // 実際の土地の合戦は、地を焼き直さなくてよい
                // 斜めと真上で、城の画布と野の地に描くもの（門・櫓、集落の家）が違うので焼き直す
                if (!paintCastle()) paintTerrain();
                force((n) => (n + 1) % 1000);
              }}><b>{視点 ? "◇" : "□"}</b>{視点 ? "斜め" : "真上"}</div>
              {/* 盤を九十度ずつ回す（二本の指で捻って斜めに回してあれば、次の四方へ揃える）。真ん中に映る所はそのまま。名は手前（画面の下）に来る方角で、
                  向き一は東が手前（東から西を見る）、向き三は西が手前（battle/naname.js 視）。城攻めの盤は、下が南とは限らないので、実際の方角に直して言う */}
              <div className="mbtn" onClick={() => {
                向きRef.current = 向きを据える(次の四方(向きRef.current), FIELD.w, FIELD.h);
                force((n) => (n + 1) % 1000);
              }}><b>↻</b>{手前の方角(向きRef.current, (b.map && b.map.回) || 0)}から</div>
            </div>
            {/* 背中越しの視点（一人働きの試し）。選んだ隊（無ければ敵にいちばん近い味方の隊）の組の後ろに与平を立て、
                その背中越しに描く。もう一度押せば盤へ戻る。盤にしか効かない左の釦の列は、背中越しのあいだは隠す。
                置き場は盤の左下。左の釦の列はどの画面の形でも盤の左上にあり（css.js：縦一列／狭い画面と丈の短い画面では横に寝かせる）、
                列の右隣では、横に寝かせた列に重なる。左下は合戦の盤では空いている（小図は政務の地図だけ）。
                野戦だけに出す（地を平らに描くので、城攻めの盤（b.map）では塀も門も描けない）。
                合戦のさなかだけ出す。足軽の身では布陣も合戦開始もできない（一人の欄）ので、布陣の段で入っても
                合戦が始められない。背中越しのあいだは、盤へ戻るためにいつでも出す */}
            {身分 && (bRef.current.phase === "fight" || 降り段) && <div className="mbtn" style={{ position: "absolute", left: "max(12px, env(safe-area-inset-left))", bottom: "calc(max(12px, env(safe-area-inset-bottom)) + var(--sheet-h, 0px))", zIndex: 5, touchAction: "none", transition: "bottom .25s ease" }}
              onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onTouchEnd={stop}
              {...視点の釦の手当て /* 指が触れた時に替える（上の 視点の釦の手当て。ほかの指を置いたままでも効く） */}><b>{降り段 ? "盤" : "人"}</b>{降り段 ? "盤の視点" : "背中の視点"}</div>}
            {/* 与平の札と釦（名札・体力・気力・方向キー・突く／受ける／駆ける・討死の札）。左下の釦より下に重ねる */}
            {/* 縦に持った画面では、下の欄とつまみの上までを札の場とする（方向キー・釦が欄やつまみに隠れない。上の 下の欄） */}
            {降り段 && 背中Ref.current && (
              <div style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: "calc(var(--sheet-h, 0px) + var(--tab-h, 0px))", zIndex: 4, transition: "bottom .25s ease" }}>
                <SenakaFuda 態={背中Ref.current} b={bRef.current} 段={寄りで動ける ? "地" : 降り段} 止め={仕上げRef.current ? "" : bRef.current.phase !== "fight" ? "段" : speed === 0 ? "停止" : ""}
                  報せら={報せを左上に ? 今の報せ : null} 開戦待ち={開戦待ち && !仕上げRef.current} on開戦={開戦する} on寄り={(k) => zoomAt(k)} onLeave={釦で昇る} />
              </div>
            )}
            {wide && (
              <div className="grip l" title="道具立てを戻す"
                onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onTouchEnd={stop}
                onClick={() => setWide(false)}>▤</div>
            )}
          </div>

          {land && panel && !wide && (
            <div className="bpanel" onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onTouchEnd={stop}
              style={{
                flex: "0 0 auto", background: U.card, padding: "8px 10px", overflowY: "auto",
                width: 246, maxHeight: "none", borderLeft: `1px solid ${U.line}`, borderTop: "none",
              }}>
              {panelBody}
            </div>
          )}
          {/* 縦に持った画面の下の欄（上の 下の欄）。盤の上に重ね、しまえば下へ滑ってつまみだけが残る。丈は盤の四割まで */}
          {縦の欄 && (
            <div ref={下欄Ref} className="bsheet" onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onTouchEnd={stop}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 8, maxHeight: "40%", display: "flex", flexDirection: "column",
                transform: 下欄 ? "translateY(0)" : "translateY(calc(100% - env(safe-area-inset-bottom, 0px)))", transition: "transform .25s ease" }}>
              <button type="button" className="bsheet-tab" aria-expanded={下欄} aria-label={下欄 ? "下の欄をしまう" : "下の欄を出す"}
                onClick={() => set下欄((v) => !v)}
                style={{ position: "absolute", bottom: "100%", left: "50%", transform: "translateX(-50%)", height: つまみの丈, minWidth: 84,
                  padding: "0 14px", border: `1px solid ${U.line}`, borderBottom: "none", borderRadius: "10px 10px 0 0", background: U.card,
                  color: U.text, fontSize: 12.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 4, cursor: "pointer" }}>
                {下欄 ? "▼ 収納" : "▲ 展開"}
              </button>
              <div className="bpanel" style={{ flex: "1 1 auto", minHeight: 0, background: U.card, padding: "8px 10px max(8px, env(safe-area-inset-bottom))",
                overflowY: "auto", borderTop: `1px solid ${U.line}` }}>
                {panelBody}
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

