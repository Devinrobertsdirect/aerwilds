#!/bin/sh
# sh tools/models/one.sh <work folder> <name>: a finished shape (<name>-1.npz) and its two cut-out paintings (<name>-front.png, <name>-back.png) become assets/models/<name>.*
D="$(cd "$(dirname "$0")" && pwd -W)"; R="$D/../.."; W="$1"; N="$2"; cd "$W" || exit 1
python -I "$D/dress.py" $N-1.npz $N-front.png $N-back.png $N-fit.npz 2>&1 | grep -v WARN && sh "$D/run.sh" lowpoly.py "$W/$N-fit" | grep -v Info && python -I "$D/rig.py" $N-fit "$D/spots.json" && cd "$R" && node tools/models/pack-painted.mjs "$W/$N-fit" $N && python -I -c "
import sys; from PIL import Image
for k, q in (('colour', 86), ('bump', 80)): Image.open(f'{sys.argv[1]}-{k}.png').convert('RGB').resize((1536, 1536), Image.LANCZOS).save(f'{sys.argv[2]}-{k}.webp', quality=q, method=6)" "$W/$N-fit" "assets/models/$N"
