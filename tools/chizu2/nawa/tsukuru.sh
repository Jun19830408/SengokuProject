#!/bin/bash
# 城の縄張りを、資料の記録（kiroku.txt）と土地の形から作り、土地の元（s_<城>.json）に添える。
#   bash tools/chizu2/nawa/tsukuru.sh <仕事場> [元の ba の置き場] [城,…]      出来上がりは <仕事場>/ba（城を書けば、その城だけ作る）
# 記録のある城は jitsu.py（資料の曲輪の並び）、無い城は nawa_moto.py（今の決まりの曲輪を土地に沿わせる）。
# haba.json＝城ごとに選んだ通り道の幅、kime.json＝土地に沿わせる城の決め、nuku.json＝兵の通れない門、kaku.json＝城の所の確かさ、kawa.json＝曲輪の中を通る今の川筋を城の外へ曲げる城と、堀から出てすぐ堀へ戻る小川の弧を除く城。
# 元の ba は、縄張りを添える前の土地（公開中の ba でもよい。古い「縄」は除いて作り直す）。川を曲げたあとの土地から作り直すと、川ぎわの城の形が少し変わることがある。
# 検め（ken.cjs）は build/oresen.cjs を使うので、先に一度 node tests/oresen.cjs を走らせておく。python は numpy・scipy・shapely・pillow が要る。
set -e
P=${PY:-python3}; H=$(cd "$(dirname "$0")" && pwd); K=$(cd "$H/../../.." && pwd); mkdir -p "$1"; W=$(cd "$1" && pwd); B=${2:-$K/dist/shisaku3/ba}; S=${3:-}
BA=$B node "$H/ji.cjs" "$W/ji" ${S:+"$S"}
cd "$H"
A=$(ls "$W/ji" | grep json$ | sed 's/.json$//')
J=$(grep '^@' kiroku.txt | cut -c2- | awk '{print $1}' | grep -xF -f <(echo "$A") | paste -sd,)
Z=$(echo "$A" | grep -vxF -f <(echo "$J,inabayama,inuyama,kiyosu" | tr , '\n') | paste -sd,) || true
[ -z "$J" ] || "$P" jitsu.py "$W/ji" kiroku.txt "$W/nawa" "$J"
[ -z "$Z" ] || KIME=kime.json "$P" nawa_moto.py "$W/ji" "$W/nawa" "$Z"
"$P" nuku.py "$W/nawa" $(ls "$W"/nawa/*.json)
"$P" awaseru.py "$B" "$W/nawa" "$W/ba"
Y=$("$P" -c 'import json,sys,os; k=json.load(open("kawa.json",encoding="utf8")); print(",".join(i for i in [*k["曲げる"],*k["始める"]] if os.path.exists(sys.argv[1]+"/s_"+i+".json")))' "$W/ba")
[ -z "$Y" ] || node kawa_yoke.cjs "$W/ba" "$W/ba" "$Y"
node ken.cjs "$K" "$B" "$W/nawa" > "$W/ken.txt"; grep -c '^○' "$W/ken.txt"; grep '^×' "$W/ken.txt" || true
