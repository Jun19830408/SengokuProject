#!/bin/bash
# 全国の地図の絵と線を、はじめから作る。 OKIBA=<置き場> bash tsukuru.sh <dist/shisaku3>   （置き場には二十ギガほどの空きが要る）
# 要るもの：python3（numpy・scipy・Pillow・rasterio・shapely）、gcc、node、組み上げた束（build/harness.cjs）
# 手で置くもの：<置き場>/mura/ten.csv … 「幕末期近世村領域データ」v2.01 の村の点（https://github.com/yaoyue00085856/Kyudaka_agrivillage 、CC BY-SA 4.0）
# 昔の海岸・湖・川筋の決まりは mukashi.py の表にある。そこだけを直すなら「昔の形」の段から下を走らせればよい
set -e; : "${OKIBA:?置き場を OKIBA に入れる}"; export OKIBA; H=$(cd "$(dirname "$0")" && pwd); 出="$1"; : "${出:?出す先（dist/shisaku3）を渡す}"; 印=_n; P=${PY:-python3}
gcc -O2 -o "$OKIBA/hiro" "$H/hiro.c" -lm
node "$H/moto_dasu.cjs"                                                                   # 郡・城・街道の帳
# 元の取り寄せ（AWS Terrain Tiles・ESA WorldCover 2021）
$P "$H/toru_hyoko.py" 8 "$OKIBA/hyoko"; $P "$H/toru_hyoko.py" 10 "$OKIBA/hyoko" "$OKIBA/hyoko"; $P "$H/e1_chi.py"; $P "$H/mori.py" "$OKIBA/mori.npz"; $P "$H/f1_mizu.py"
# 昔の形：海岸と湖 → 今の港の名残を除く → 川筋 → 郡 → 川の水面
$P "$H/f2_mukashi.py" 陸海; $P "$H/f3_kuzu.py" 書; $P "$H/f2_mukashi.py" 川; $P "$H/g1_awase.py"; $P "$H/g2_kawamen.py"
# 絵の札（二倍・四倍・引きの絵）
rm -f "${OKIBA}/moto_1.npz" "${OKIBA}/moto_2.npz" "${OKIBA}/moto_4.npz"
for 倍 in 2 4; do $P "$H/e4_e.py" 札 $倍 512 "$OKIBA/fuda$倍$印"; $P "$H/e6_webp.py" "fuda$倍$印" "w$倍$印" 78; done; $P "$H/e9_hiki.py"
# 線：境 → 道 → 海路 → 道の曲がりの均し → よその城を通り抜けて見える道の引き直し → 遠回りの道の引き直し → 無理な山越えと、道筋の分かる街道の直し → 並んで走る線を一本に合わせる → 川の名 → 小さな湖
# （城の印の所 src/data/shirushi.js だけを動かしたときは、全部を作り直さず、e7d_naosu.py で、その城に届く道だけを引き直し、続けて e7e_yokeru.py から e7h_awaseru.py までを順に走らせる。街道の帳 src/data/roads.js の種別を変えたり道を足したりしたときは、moto_dasu.cjs のあと、e7g_naosu.py から走らせる）
$P "$H/e5_sen.py"; $P "$H/e7_michi.py"; cp "$OKIBA/michi.json" "$OKIBA/michi_mae.json"; $P "$H/e7b_umi.py"; $P "$H/e7c_mi.py"; $P "$H/e7e_yokeru.py"; $P "$H/e7f_tooma.py"; $P "$H/e7g_naosu.py"; $P "$H/e7h_awaseru.py"; $P "$H/g4_kawana.py"; $P "$H/e9_mizuumi.py"
node "$H/e8_tsutsumi.cjs" "$出" "$印"
# 二本の街道の線が重なる区間の表（src/data/kasanari.js。行き合いの判じ src/core/ikiai.js が使う）。線を変えたら、必ず作り直して束を組み直す
node "$H/e10_kasanari.cjs" "$出/zenkoku/moto.json"
