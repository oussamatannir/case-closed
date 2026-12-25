#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
if ! command -v mmc >/dev/null || ! mmc --version | grep -q 'Mercury'; then
    printf '%s\n' 'Building requires the Mercury 22.01.x compiler inside Linux or WSL.' >&2
    exit 1
fi
mkdir -p .build bin
exec 9>.build/build.lock
flock 9
for source in src/*.m; do
    target=".build/${source##*/}"
    cmp -s -- "$source" "$target" || cp -- "$source" "$target"
done
(cd .build && mmc --make --keep-going --grade hlc.gc --linkage static caseclosed)
staged=$(mktemp bin/.caseclosed.XXXXXX)
trap 'rm -f -- "$staged"' EXIT
install -m 755 -- .build/caseclosed "$staged"
mv -f -- "$staged" bin/caseclosed
