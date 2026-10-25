#!/bin/bash
# VM에서 GitHub 최신 코드를 받아 서버에 반영한다. 사용: main_portal 폴더에서  bash deploy.sh
# data/(업무 데이터)는 git에 없으므로 건드리지 않는다.
set -e
cd "$(dirname "$0")"

before=$(git rev-parse HEAD)
git pull --ff-only
after=$(git rev-parse HEAD)
if [ "$before" = "$after" ]; then
  echo "이미 최신입니다."
  exit 0
fi
git log --oneline "$before..$after"

# server.py가 바뀌었을 때만 재시작 — 화면 파일(html/js/css)은 새로고침만 하면 된다
if git diff --name-only "$before" "$after" | grep -qx "server.py"; then
  pkill -f "python3 (.*/)?server\.py" || true
  sleep 1
  nohup python3 server.py > portal.log 2>&1 &
  echo "server.py가 바뀌어 서버를 재시작했습니다."
fi
echo "반영 완료 — 브라우저에서 Ctrl+F5로 새로고침하세요."
