#!/bin/sh
# 版を上げる：tools/bump.sh 4  （全 import の ?v=N、index.html、sw.js の CACHE、core.js の VER をそろえる）
cd "$(dirname "$0")/.." || exit 1
N="$1"; [ -z "$N" ] && { echo "usage: bump.sh N"; exit 1; }
sed -i -E "s/\?v=[0-9]+(['\"])/?v=$N\1/g" index.html js/*.js js/data/*.js tools/*.mjs 2>/dev/null
sed -i -E "s/thz-v[0-9]+/thz-v$N/" sw.js
sed -i -E "s/export const VER = [0-9]+;/export const VER = $N;/" js/core.js
grep -rho "?v=[0-9]*" index.html js | sort | uniq -c
