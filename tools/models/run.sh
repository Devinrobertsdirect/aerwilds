#!/bin/sh
# usage: sh run.sh hero.py C:/full/path/out   Runs a model script in background Blender (Store version) and waits for it.
D="$(cd "$(dirname "$0")" && pwd -W)"; rm -f "$2.done" "$2.err"
cat > "$2.boot.py" <<P
import sys, traceback, io, contextlib
b = io.StringIO()
try:
    with contextlib.redirect_stdout(b): exec(compile(open(r'$D/$1', encoding='utf8').read(), r'$D/$1', 'exec'), {'__file__': r'$D/$1', '__name__': '__main__'})
except BaseException: b.write(traceback.format_exc())
open(r'$2.err', 'w').write(b.getvalue())
P
"$LOCALAPPDATA/Microsoft/WindowsApps/blender-launcher.exe" -b --factory-startup --python "$2.boot.py" -- "$2"
i=0; while [ ! -f "$2.err" ] && [ $i -lt 85 ]; do sleep 1; i=$((i+1)); done; cat "$2.err"; cat "$2.done" 2>/dev/null; echo " (${i}s)"
