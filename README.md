# 나래ES 건설공사 포털 (main_portal) — 작업 매뉴얼

다른 PC(노트북 ↔ 데스크탑)에서 이어서 작업할 때 이 문서부터 읽는다.
마지막 정리: 2026-10-25 (데스크탑 PC)

---

## 1. 한눈에 보기

| 항목 | 내용 |
|---|---|
| 코드 저장소 | https://github.com/Changjin0220/main_portal (**비공개** — 코드에 카카오·VWorld 키가 들어 있음) |
| 운영 서버 | GCP VM `portal-vm` (프로젝트 `eastern-amp-497013-f8`, us-central1-a) |
| 사이트 주소 | http://35.254.145.252:8080 (첫 화면 `construction.html`, 포털 `/index.html`) |
| VM 코드 위치 | `~/management_construction/main_portal` (사용자 `changjin0220`) |
| 로컬 실행 | `run_portal.bat` 더블클릭 → http://localhost:8080 |
| 서버 | `server.py` (Python 표준 라이브러리만 사용, 포트 8080) |

**흐름: 코드는 PC → GitHub → VM 한 방향, 데이터는 VM이 원본.**

```
[노트북/데스크탑]  --git push-->  [GitHub]  --bash deploy.sh-->  [VM 사이트]
   data/ (테스트용)                (data 없음)                    data/ (실제 업무 데이터)
```

`data/`는 일부러 git에서 뺐다(.gitignore). 사이트에서 입력한 데이터는 VM의 `data/`에만
저장되므로, data를 git에 넣으면 VM에서 pull할 때 충돌하거나 사이트 데이터가 덮어써진다.

---

## 2. 노트북에서 처음 다시 시작할 때 (1회)

### 2-1. 예전 노트북 폴더 처리 — 지우지 말 것
노트북에 예전 작업 폴더가 있으면 **이름만 바꿔 보관**한다(예: `main_portal_old`).
그 폴더에 GitHub에 없는 수정이 남아 있을 수 있다. Claude Code에게
"예전 폴더 main_portal_old와 새로 받은 main_portal 차이 비교해줘"라고 하면 확인할 수 있다.

### 2-2. 프로그램 설치 (PowerShell)
```powershell
winget install --id Git.Git -e
winget install --id Python.Python.3.12 -e --scope user
```
- 설치 후 터미널(VS Code 포함)을 껐다 켠다.
- ⚠ `python`을 쳤을 때 Microsoft Store가 뜨면 진짜 Python이 아니다(Windows 껍데기 명령).
  `run_portal.bat`은 `%LOCALAPPDATA%\Programs\Python\Python312\python.exe`를 먼저 찾으므로 위 명령으로 설치하면 된다.

### 2-3. 코드 받기
```powershell
cd C:\AI_PRJ
git clone https://github.com/Changjin0220/main_portal.git
cd main_portal
git config user.name "Changjin0220"
git config user.email "changjin0220@gmail.com"
git config core.autocrlf false
```
처음 clone할 때 GitHub 로그인 창이 뜨면 `Changjin0220` 계정으로 로그인한다.

### 2-4. 데이터 넣기
git에는 `data/`가 없으므로 그대로 실행하면 빈 포털이 뜬다. 다음 중 하나:
- 데스크탑의 `C:\AI_PRJ\main_portal\data` 폴더를 통째로 복사해 넣기
- 예전 노트북 폴더의 `data`를 복사해 넣기(오래된 데이터일 수 있음)
- 실제 데이터가 필요하면 VM에서 받기: VM SSH에서
  `cd ~/management_construction/main_portal && tar czf ~/data.tar.gz data` →
  SSH 창 "파일 다운로드"로 `/home/changjin0220/data.tar.gz` 받기 → 압축 풀어 `data` 폴더 넣기

### 2-5. 실행
`run_portal.bat` 더블클릭 → 브라우저에서 http://localhost:8080 (포털은 `/index.html`).
바탕화면 아이콘: `run_portal.bat` 우클릭 → 바로 가기 만들기 → 바탕화면으로 이동.
- 8080을 다른 프로그램이 쓰고 있으면 서버가 안 뜬다. `netstat -ano | findstr :8080`으로 확인.

---

## 3. 매번 작업 순서

| 언제 | 할 일 |
|---|---|
| 작업 시작 전 | `git pull` — 다른 PC에서 올린 최신 코드 받기 (**꼭 먼저**) |
| 작업 | 코드 수정 → `run_portal.bat`으로 로컬 확인 |
| 작업 끝 | `git add -A` → `git commit -m "무엇을 고쳤는지"` → `git push` |
| 사이트 반영 | VM SSH에서 `cd ~/management_construction/main_portal && bash deploy.sh` |

- 두 PC에서 pull 없이 같은 파일을 고치면 충돌이 난다. 시작 전 pull, 끝나면 push.
- `deploy.sh`는 `server.py`가 바뀐 경우에만 서버를 재시작한다. 화면 파일은 Ctrl+F5만 하면 된다.

---

## 4. VM 접속 · GitHub 연결 상태

- VM 접속: Google Cloud 콘솔 → Compute Engine → VM 인스턴스 → `portal-vm` 행의 **SSH** 버튼.
- **⚠ 미완료(2026-10-25 기준): VM이 GitHub에서 받을 수 있게 하는 읽기 전용 Deploy key 등록.**
  아직 안 했다면 VM SSH에서:
  ```bash
  ssh-keygen -t ed25519 -N "" -C portal-vm -f ~/.ssh/main_portal_deploy
  cat >> ~/.ssh/config <<'EOF'
  Host github-portal
    HostName github.com
    User git
    IdentityFile ~/.ssh/main_portal_deploy
    IdentitiesOnly yes
  EOF
  chmod 600 ~/.ssh/config
  cat ~/.ssh/main_portal_deploy.pub
  ```
  출력된 공개키 한 줄을 GitHub 저장소 → Settings → Deploy keys → Add deploy key에 등록
  (**Allow write access는 체크하지 않음**). 그다음 VM 폴더를 저장소와 연결:
  ```bash
  cp -r ~/management_construction/main_portal ~/main_portal_backup_$(date +%Y%m%d_%H%M)
  cd ~/management_construction/main_portal
  git init -q -b main
  git remote add origin git@github-portal:Changjin0220/main_portal.git
  ssh -o StrictHostKeyChecking=accept-new -T git@github-portal   # "successfully authenticated" 확인
  git fetch origin
  git reset --hard origin/main      # 코드만 맞춤, data/는 git 밖이라 그대로 남음
  git branch -u origin/main
  ```
  `git -C ~/management_construction/main_portal status`가 동작하면 이미 연결된 것이다.

---

## 5. 사이트가 안 열릴 때

1. 콘솔에서 VM 상태가 초록 체크인지 확인(꺼져 있으면 시작).
2. VM SSH에서 `sudo ss -tlnp | grep 8080` →
   - 아무것도 없으면 서버가 죽은 것 → 재시작(아래)
   - `LISTEN 6 5`처럼 첫 숫자가 둘째 숫자보다 크면 서버가 멈춘 것 → 재시작
3. 재시작:
   ```bash
   cd ~/management_construction/main_portal
   pkill -f "python3 (.*/)?server\.py"; sleep 1
   nohup python3 server.py > portal.log 2>&1 &
   curl -I http://localhost:8080
   ```
4. 주소 확인: `http://`(https 아님) + `:8080` 포함.

2026-10-23 장애 원인: 예전 `server.py`가 단일 스레드 `HTTPServer`라 연결 하나가 멈추면 전체가 멈췄다.
지금은 `ThreadingHTTPServer` + `Handler.timeout = 30`으로 고쳐져 있다. 되돌리지 말 것.
남은 과제: VM 재부팅 시 자동 시작(systemd 등록)은 아직 안 함.

---

## 6. 코드 구조 · 최근 변경점

| 위치 | 내용 |
|---|---|
| `index.html` | 포털 본체. 사이드바 순서: 대시보드 → **GIS** → 설계 → 시공 → 예산 |
| `js/app.js` | 공통(API 헬퍼 `A`, 전역 상태 `G`, `EXT_LINKS`). 배관위험성평가는 **외부 사이트 그대로**(`naraees.web.app`) |
| `js/design_dash.js` | 설계 프로젝트 목록·생성. `createDesignProject`, `applyGisQtyRows`, `getDesignProjects` = GIS 연동용 |
| `js/input_amout.js` | 설계 → 도엽별 물량(`qtyRows`) 입력 표 |
| `gis-board/` | GIS 탭. 원본은 JunMinbo/gis-map 저장소(`frontend/gis-board.html` + `data/gis`, `data/route`) |
| `server.py` | 정적 파일 + `/api/*` JSON 저장(`data/*.json`) |
| `deploy.sh` | VM용 반영 스크립트 |

### GIS ↔ 설계탭 연동 (2026-10-25)
- GIS 노선설계에서 처음 "+ 이 수요처 추가"를 누르면 설계 프로젝트를 고르거나 새로 만든다.
  노선설계 패널 위 "설계 프로젝트: ○○ [변경]"으로 바꿀 수 있다.
- AI 노선 추천 후 선택된 안의 내역서가 그 프로젝트 `qtyRows`에 자동으로 들어간다.
  GIS가 넣은 행에는 `gisRoute: true`가 붙고, 안을 바꾸거나 재계산하면 이 행만 교체된다(직접 입력한 행은 유지).
- 값 변환: 본관→메인, 주간→주, DN200→D200, "미판독" 권역·구간상태는 빈칸, 도심지구분 미판독은 비도심지.
  GIS의 "도엽번호"(행 번호)가 도엽 칸에 들어간다. 피팅류(티·벤드)는 아직 안 옮김.
- iframe(gis-board)이 부모 창 함수를 직접 부른다(같은 출처일 때만). 포털의 `G`는 `let`이라
  `parent.G`로 안 보이므로 `getDesignProjects()`를 거친다.
- 실제 지도에서 수요처 → AI 노선 → 내역서 반영까지의 전체 흐름은 사람이 직접 확인 필요(자동 테스트는 연결·교체 동작까지만 함).

### gis-board를 gis-map 저장소 최신본으로 갱신할 때 주의
그대로 덮어쓰면 아래가 사라지므로 다시 적용해야 한다.
1. 키: `VWORLD_API_KEY`·`VWORLD_DATA_API_KEY` = `19E43D8B-14D4-4806-82E8-A2159B837BAB`,
   카카오 기본 키 = `dde5631e39c78617536dcbd17ccd90c6`, `VWORLD_DATA_DOMAIN = location.hostname`
2. 포털 연동 코드: `gis-board.html`에서 `포털 연동`/`portal`로 검색되는 부분(CSS, `#route-portal-link`,
   `#portal-project-modal`, `portalApi()` 이하 함수들, "+ 이 수요처 추가" 클릭 처리, `drawRoutePlan`의 `syncReportToPortal(res)`)
- gis-map 저장소도 비공개다(로그인된 PC에서만 clone 가능).
- 카카오맵·로드뷰·VWorld는 키에 등록된 주소에서만 동작한다(카카오 개발자 콘솔 Web 도메인 / VWorld 서비스 URL).

---

## 7. Claude Code에게 이렇게 말하면 된다

- "README 읽고 git pull 받은 다음 이어서 작업하자"
- "로컬 서버 띄워서 확인해줘"
- "수정한 거 커밋하고 푸시해줘" → 그다음 VM에서 `bash deploy.sh`
- "VM 사이트가 안 열려" → 5번 절차
