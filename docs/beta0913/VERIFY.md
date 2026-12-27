# 0.9.13 재현 절차

Windows, Node 24.19.0, Python 3.12.14, Playwright Chromium 134.0.6998.35. 페이지는 루프백 주소를 사용한다. 별도 브라우저 컨텍스트와 로컬 시험 여행자만 사용하며 공개 랭킹 연결을 끈다. 아래 경로는 저장소 루트 기준이다. 매 실행에 비어 있는 출력 경로를 쓴다.

## 배포 전 비교

동봉 검사기의 입력과 기준 파일은 그대로 사용한다. BASE는 `f7f925d2e4930ad1584678c85eccfb9ae5db9b00`의 독립 체크아웃, LEGACY는 0.9.11의 `791ee357`, KIT는 0.9.13 압축 해제 폴더다. 양쪽에서 잠금 파일로 의존성을 설치한다.

```powershell
$env:VITE_HALL_FIRESTORE_ENABLED='false'
$Base='../beta0913-base'
$Legacy='../beta0912-base'
$Kit='../beta0913-spec'
$Out='.local-validation/beta0913'
node "$Kit/qa/check-scenes.mjs" $Base "$Out/scenes-before" --base
node "$Kit/qa/schedule-experiment.mjs" $Base
node "$Kit/qa/controls/check-all.mjs" $Base "$Out/checks-before" 0.90.12 --touch
node tests/beta0912-battle.mjs --root $Base --name old --out "$Out/old"
node tests/beta0912-battle.mjs --name new --out "$Out/new"
python "$Kit/qa/check-av.py" "$Out/old/battle.jsonl" "$Out/new/battle.jsonl"
node "$Kit/qa/check-scenes.mjs" . "$Out/scenes-after" --candidate
node "$Kit/qa/controls/check-all.mjs" . "$Out/checks-after" 0.90.13 --touch
npm test
npm run validate:data
npm run build
git diff --check
```

두 공격 측정은 순차 실행한다. 이전판과 후보의 행별 이벤트 순서·계획·연결·정산 비교는 동봉 비교기를 사용했다. 별도 교차 검사는 두 로그를 `before-fx`, `after-fx`로 복사하여 `node tests/beta0912-metrics.mjs INPUT OUTPUT beta0913`로 실행한다. 이 구 도구의 CSV에는 이전 릴리스의 커밋 이름이 고정돼 있어 실제 버전 표기로 사용하지 않는다. 이 보고서의 CSV에서는 행마다 장면·배속·회차로 두 로그를 대응시켰다.

## 추가 검사

```powershell
node tests/beta0913-restore-browser.mjs $Base $Legacy
node tests/beta0913-impact-browser.mjs $Base "$Out/ray-before"
node tests/beta0913-impact-browser.mjs . "$Out/ray"
node tests/beta0913-accent-browser.mjs
node tests/beta0913-polish-browser.mjs
node tests/beta0913-reveal-browser.mjs "$Out/probe-7"
# 아래 입장 비교에는 '진행 경로와 저장'의 school-7 입력을 먼저 준비한다.
$env:SB_ENTRY_TRIP="$Out/flow/new/traveler1.json"
node tests/beta0913-entry-browser.mjs --capture
node tests/beta0913-entry-browser.mjs --before
node tests/beta0913-entry-browser.mjs
node tests/beta0912-audio.mjs
node tests/beta0912-cycles.mjs
node tests/beta0912-shop-resume.mjs
node tests/beta0912-shop-browser.mjs
node tests/beta0912-motifs-browser.mjs
```

관통 렌더러의 0.9.12 실행은 후보 기대값을 유지하여 두 번째 광선 검사에서 실패해야 한다. 합성 영수증을 쓰며 동일한 반동 시점에서 애니메이션을 멈춰 캡처한다. 실제 공격은 별도로 전투 버튼을 눌러 진행한다. 녹화는 타이밍 집계에서 분리했다.

다음 검사는 Vite의 로컬 루트 주소를 `SB_BASE_URL`에 전달한다.

```powershell
node tests/beta0912-reward-browser.mjs
node tests/beta0912-reward-browser.mjs --controls
node tests/beta0912-reward-browser.mjs --overlap
node tests/beta0910-input-browser.mjs
node tests/beta0910-fx-browser.mjs
```

## 진행 경로와 저장

이전 [명령 생성 절차](../beta0912/FLOW.md)로 만든 school-7 여행자 입력 두 벌을 재사용했다. 각 빌드의 `tests/beta099-journey.mjs traveler1 school-7`과 `traveler2 school-7`에서 생성한 명령이다. 난이도 1의 SB_TACTICS는 `{}`, 2는 `{"47":3,"48":8}`이다. 과거 통과 결과를 가져오지 않고 각 명령을 제어기에서 다시 실행한다. 보상, 룬 효과, 전투 결과, 저장 복원 뒤 난수와 덱을 비교한다. 최종 세 전투는 실제 경로의 공격 직전 상태에서 별도 브라우저로 검증한다.

```powershell
node tests/beta0912-flow.mjs $Legacy "$Out/flow"
node tests/beta0912-checkpoints.mjs "$Out/flow/new"
node tests/beta0912-dust.mjs "$Out/flow/new"
node tests/beta0912-finale-browser.mjs . after "$Out/flow/new" "$Out/finale" 48 49 50
```

## 병렬 부하 분리와 과거 자료

`check-all.mjs`가 동시에 띄우는 검사와 브라우저가 자원을 다투는지 확인하기 위해 동일한 `check-all.mjs`를 한 번은 `--touch` 없이 실행하고, 게임 루트 두 곳 각각에서 `node ../beta0913-spec/qa/controls/regression/touch.cjs`를 단독 실행했다. 다른 브라우저 작업 종료 후에는 두 통합 명령도 다시 실행했다. 터치 스크립트의 6,500ms 제한과 입력 대기값은 변경하지 않았다.

`node tests/credit091-audit.mjs .local-validation/beta091/base ../beta091-spec`는 기존에 보관된 0.90.0 게임과 해당 버전 검수 자료가 있을 때 수행하는 별도 검사다. 이번 동봉 2,114건에는 포함하지 않는다. 과거 원본 검사기의 앱·룬 차이와 이전 스냅샷에서 누락된 연습 맥락을 따로 기록한다.

`data/exits.txt`는 주 실행 로그다. `attack-before`와 `ray-base`는 옛 게임에 새 기대값을 적용했다. `controls`와 `fixed`, `touch-base`의 초기 실패는 통합 실행의 일시적 차이와 로딩 제한이다. `fixed-*-separate`는 고정 비교만, `fixed-*-alone`은 다른 브라우저 작업 없이 다시 실행한 통합 검사다. `credit`, `audit-old`, `audit-diff`는 이전 보조 검사기의 전제 차이이며 `credit-verified`는 과거 원본 검사와 신규 메타데이터 검사를 포함한다. 표시·음향·입장별 추가 실행 명령과 초기 오류는 각 검증 문서에 따로 적었다.

## 기기 인계 항목

- Android 태블릿과 휴대폰, iPhone Safari와 설치 앱에서 스피커·이어폰을 바꿔 같은 볼륨의 두 장·세 장 개봉과 룬 승급을 듣는다. 음소거 복원과 기기 진동 지원 여부를 따로 기록한다.
- 가로세로 회전, 글자 확대, 동작 줄이기와 스크린리더를 켠 뒤 카드 연마, 안내 한 번 낭독, 첫 저장 및 나가기 입력과 초점 복귀를 확인한다.
- 시험용 0.9.12 설치 환경에 저장을 남긴 뒤 앱 갱신, 버전 표기, 복원과 네트워크 해제 후 재실행을 확인한다. 설치 환경의 캐시 정책은 변경하지 않았다.
