#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
bash build.sh
bash run.sh --check-scenarios
bash run.sh --self-test
python3 tests/playthrough.py
