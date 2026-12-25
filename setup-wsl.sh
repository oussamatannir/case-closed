#!/usr/bin/env bash
set -euo pipefail
. /etc/os-release
if [[ "$ID" != ubuntu || "$VERSION_CODENAME" != noble || "$(uname -m)" != x86_64 ]]; then
    printf '%s\n' 'This installer targets Ubuntu 24.04 x86-64. See the README for other systems.' >&2
    exit 1
fi
if command -v mmc >/dev/null && mmc --version | grep -q 'Mercury Compiler, version 22.01.8' &&
    mmc --output-stdlib-grades | grep -q 'hlc.gc' && command -v gcc >/dev/null; then
    mmc --version
    exit 0
fi
if [[ "$EUID" -ne 0 ]]; then
    exec sudo bash "$0" "$@"
fi
stage=$(mktemp -d)
trap 'rm -f -- "$stage"/Packages "$stage"/selected "$stage"/*.deb; rmdir -- "$stage"' EXIT
cd "$stage"
base=https://dl.mercurylang.org/deb
curl -fsSL --retry 2 --max-time 30 "$base/dists/noble/main/binary-amd64/Packages" -o Packages
awk 'BEGIN { RS=""; FS="\n" }
    /^Package: mercury-(tools|gc|gc-dev|hlc|hlc-dev)\n/ {
        for (i=1; i<=NF; i++) {
            if ($i ~ /^Filename: /) filename=substr($i, 11)
            if ($i ~ /^SHA256: /) sha=substr($i, 9)
        }
        print filename, sha
    }' Packages > selected
test "$(wc -l < selected)" -eq 5
pids=()
while read -r remote hash; do
    file=${remote##*/}
    (curl -fsSL --retry 3 --max-time 1200 --continue-at - "$base/$remote?caseclosed=22.01.8" -o "$file"
     printf '%s  %s\n' "$hash" "$file" | sha256sum -c -) &
    pids+=("$!")
done < selected
for pid in "${pids[@]}"; do
    wait "$pid"
done
chmod a+rx "$stage"
apt-get install -y --no-install-recommends build-essential ./*.deb
mmc --version
