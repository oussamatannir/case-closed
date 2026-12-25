#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
compiler=$(command -v -- "${1:-mmc}")
compiler=$(realpath -- "$compiler")
grade=${2:-hlc.gc}
mkdir -p .build-windows
exec 9>.build-windows/build.lock
flock 9
for source in src/*.m; do
    target=".build-windows/${source##*/}"
    cmp -s -- "$source" "$target" || cp -- "$source" "$target"
done
(cd .build-windows && "$compiler" --make --keep-going --grade "$grade" --linkage static caseclosed.exe)
if [[ "${3:-}" == --engine-only ]]; then exit 0; fi
staged=$(mktemp ./.caseclosed-win.XXXXXX)
trap 'rm -f -- "$staged"' EXIT
install -m 755 -- .build-windows/caseclosed.exe "$staged"
mv -f -- "$staged" CaseClosed.exe
