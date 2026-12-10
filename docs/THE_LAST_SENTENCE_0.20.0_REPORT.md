# v0.20.0 — The Last Sentence 구현·검증

2026-12-10(KST). 기준 main은 `1d18c15720aa10b362f8f89c2871f1ba098862bd`(v0.19.0), 작업 브랜치는 `codex/v0.20.0-the-last-sentence`다. 전달 ZIP은 자산만 읽었으며 과거 소스로 checkout을 교체하지 않았다. 원본 ZIP과 과거 실행 증거를 보존했다.

## 구현과 보존 범위

- 50전 클리어의 기존 정산·기기 archive 저장 뒤 정식 원정에만 자동 엔딩을 한 번 연다. QA/연습/이전 종료 경계는 자동 재생에서 제외한다. 저장 실패는 결과와 저장 재시도로 돌아가며 저장 성공으로 표시하지 않는다.
- 9장면, 11지역·50몬스터의 실제 idle 행진, 최종 영구 덱, `You made it!`, 확정 문구와 `YeomT.`/`대송중 교사 염정현` 크레딧을 연결했다. 행진만 1×/2×, 수동 정지와 탭 숨김을 독립 관리하고 건너뛰기·다시보기는 정산하지 않는다. 기본 107초/2× 74초이며 큰 최종 덱은 가독성을 위해 행진만 연장한다.
- 저장된 최고 공격 스냅샷과 최종 덱을 결과에서 읽는다. 명예의 전당→기기 기록→돌아가기는 같은 목록과 음악을 유지하고 추가 공개 조회를 하지 않는다. 공용 연결은 추가하지 않았다.
- 로비의 원정 설정·프로필·4단계 어휘 선택과 시드 접기를 정돈했다. 손패 위 버리기 행을 고정하고 체크 후 한 번의 확정으로 교환한다. 모바일 선택 모드에서는 카드/운영 카드 탭·키보드·드래그가 의도치 않은 사용이나 배치를 만들지 않는다.
- 이미지/오디오 지연·실패와 오래된 재생 콜백을 처리한다. 새 컨트롤러는 이전 완료 저장 성공 표시를 이어받지 않으며, 저장 대기 중 로비로 이동하면 늦은 응답이 엔딩을 다시 열지 않는다.

변경은 `src/ui/{ending*,finale*,lastSentenceResult.css,hallOfFame*,lobby*,combat.js,discard020.css,shop.js,shopBackdrop020.css}`, `src/main.js`, `src/services/{sceneAssets,musicContext,audio}.js`와 앱 표시 버전, 관련 검사·문서에 한정했다. **`src/game`, `src/engine`, `src/data`, 저장/랭킹 서비스와 Firebase 설정·규칙은 변경하지 않았다.** package-lock은 앱 버전 두 곳만 바뀌었고 의존성은 그대로다. 기존 배경·몬스터 원본·기존 BGM도 변경하지 않았다.

## 발견한 원본 7종

입력은 `SyntaxAtlas_Assets (updated).zip`이다. 아래 원본 경로는 ZIP 내부에서 실제 확인했다. `public/` 이후 경로가 production `/SyntaxAtlas/` 아래 URL이다. 7개 모두 원본 바이트/SHA-256 대조, 실제 HTTP 200·파일 형식 확인을 통과했다. 상세 해시는 [검사 fixture](../tests/fixtures/last-sentence-assets.json)에 보존했다.

| 역할 | ZIP 내부 발견 경로 | 최종 연결 경로 | 디코드·재생 결과 |
|---|---|---|---|
| 상점 | `SyntaxAtlas_Assets/shop/background.png` | `public/assets/shop/background.png` | PNG 1672×941 PASS |
| 귀환/결과 | `SyntaxAtlas_Assets/ending/background.png` | `public/assets/ending/background.png` | PNG 1672×941 PASS |
| 명예의 전당 | `SyntaxAtlas_Assets/ranking/background.png` | `public/assets/hall/background.png` | PNG 1672×941 PASS |
| 48전 | `SyntaxAtlas_Assets/stage-11/48_bgm.mp3` | `public/assets/stages/stage-11/48_bgm.mp3` | 179.60초, decode/재생 PASS |
| 49전 | `SyntaxAtlas_Assets/stage-11/49_bgm.mp3` | `public/assets/stages/stage-11/49_bgm.mp3` | 222.40초, decode/재생 PASS |
| 50전 | `SyntaxAtlas_Assets/stage-11/50_bgm.mp3` | `public/assets/stages/stage-11/50_bgm.mp3` | 184.80초, decode/재생 PASS |
| 엔딩 | `SyntaxAtlas_Assets/ending/bgm.mp3` | `public/assets/ending/bgm.mp3` | 183.88초, decode/재생 PASS |

예: 48전의 build URL은 `/SyntaxAtlas/assets/stages/stage-11/48_bgm.mp3`이다. 실제 상점 원본은 책·수정·양피지 가장자리 구도이며 명세의 예시 표현인 상인 수레를 새로 그리지 않았다. 엔딩은 오른쪽 여행자를 살리고 결과 패널만 왼쪽에 배치했다.

브라우저 AudioContext에서 네 음원의 PCM 디코드·재생 시계·loop·rate=1·유효 gain=0.8을 확인했다. 10지역 상점의 기존 곡, 최종전별 곡, 타이틀 전 음악 대기, 결과/전당 연속 재생, 다시보기, 빠른 전환/음소거/오류 복구를 검사했다. 한 번에 활성 곡 최대 1개, fade-out 뒤 실제 무음은 1.000~1.019초였다. **스피커로 직접 듣기와 iOS/Android 실기기 청취는 NOT RUN**이다.

## 50종 원화·행진 검수

원본 50개의 Git blob 해시가 Parade JSON의 기대값과 모두 일치했다. 원본과 최종 반전 방향을 나란히 놓은 아래 5장을 실제로 열어 50종을 개별 확인했다. 기대 JSON 자체를 실행 결과로 계산하지 않았다. 시간의 골렘은 코어 3개 idle, 48~50 정면형은 원화 방향을 유지했다. 판단이 약한 정면형/되돌아보는 형상도 개별 확인했고 반전은 총 21종이다. 기존 전투 방향은 변경하지 않았다.

[01–10](review/v0.20.0/parade-audit-01-10.webp) · [11–20](review/v0.20.0/parade-audit-11-20.webp) · [21–30](review/v0.20.0/parade-audit-21-30.webp) · [31–40](review/v0.20.0/parade-audit-31-40.webp) · [41–50](review/v0.20.0/parade-audit-41-50.webp) · [원본 해시/alpha 경계](review/v0.20.0/parade-original-audit.json)

실제 Chromium 행진에서도 50개를 순서대로 로드/디코드하고 각각 반전 transform을 확인했다. 좁은 화면에서 몸체가 겹치던 문제는 원본 몸체 크기·비율을 유지하면서 공통 이동 속도를 계산하여 최소 12px 간격으로 보완했다. 7개 크기의 좌표 단위 검사, PC 브라우저 실측, 모바일 캡처를 구분해 확인했다. 한 시점 DOM에는 최대 6개만 준비되어 원본 50개를 동시에 디코드하지 않는다. 36/48/120장 덱 표시도 별도로 검사했으며 원본 덱/RNG는 불변이었다.

## 대표 화면과 실측

[로비 전후](review/v0.20.0/lobby-before-after.webp) · [손패 전후](review/v0.20.0/hand-before-after.webp) · [로비 6화면](review/v0.20.0/lobby-six-screens.webp) · [손패 6화면](review/v0.20.0/hand-six-screens.webp) · [행진 6화면](review/v0.20.0/parade-six-screens.webp) · [결과 6화면](review/v0.20.0/result-six-screens.webp)

[모바일 행진](review/v0.20.0/parade-phone.webp) · [확정 문구](review/v0.20.0/message-phone.webp) · [크레딧](review/v0.20.0/credits-landscape.webp) · [PC 결과](review/v0.20.0/result-pc.webp) · [전당](review/v0.20.0/hall-phone.webp) · [상점](review/v0.20.0/shop-pc.webp)

| 화면 | 원정 설정 높이 전→후 | 감소 | 손패 카드 너비×높이 | 가시 화면까지 카드 하단 여유 |
|---|---:|---:|---:|---:|
| PC 1366×768 | 709.5→556.5px | 21.6% | 87.48×102px | 10px |
| PC 1920×1080 | 725.5→556.5px | 23.3% | 114.64×102px | 10px |
| 태블릿 1024×768 | 636→636px | 0% | 77.5×96px | 8px |
| 세로 360×740 | 526.80→496.80px | 5.7% | 55×74px | 56px |
| 세로 390×844 | 526.80→496.80px | 5.7% | 60×74px | 56px |
| 가로 844×390 | 320→320px | 0% | 69.19×76px | 8px |

동일 지정 전투 상태의 CSS px 측정이다. 세로 화면의 카드 밑에는 기존 하단 행동/더미 행이 있어 PC의 하단 여백과 동일한 의미가 아니다. 360px 로비는 기존 페이지 스크롤을 유지하며 아래 버튼까지 접근된다. 결과는 내용만 스크롤하고 하단 행동 버튼은 계속 보인다. 844×390에서 실가용 높이 310px, 엔딩 중 가로→세로 회전도 확인했다. 스크린샷의 지정 상태 점수는 자연 완주 고점이 아니다.

## 실행 검사

Node 24.19.0/npm 11.17.0과 기존 Playwright 1.51.1 Chromium을 사용했다. 모든 원본 로그·초기 실패·재실행 자료는 `.local-validation/v020/`에 별도 실행 ID로 보존했다. 과거 `docs/evidence-0.1.1` 고정 출력 두 파일은 각 npm test 뒤 복원했다.

| 실제 명령 | 종료 | 결과/증거 실행 ID |
|---|---:|---|
| `npm.cmd test` | 0 | **2,344 PASS**, 실패/skip 0 · `unit-release` |
| `npm.cmd run validate:data` | 0 | **4,705 checks PASS** · `data-final` |
| `npm.cmd run build` | 0 | 246 modules · `build-guard-final` |
| `node tests/last-sentence-media-browser.mjs` | 0 | 7종 원본, 4곡 실제 재생·전환 · `media-01` |
| `node tests/ending-hall-ui-browser.mjs` | 0 | A/B/C 3묶음 · `ending-ui-final-run` |
| `node tests/ending-hall-ui-browser.mjs --section=A` | 0 | 최종 행진 간격 보완 후 A 재검사 · `ending-ui-release-run` |
| `node tests/last-sentence-hand-browser.mjs` | 0 | 이중 클릭 포함 5화면 · `hand-double-final-02` |
| `node tests/last-sentence-views-browser.mjs` | 0 | 6화면·24장 + 310px/회전 · `views-release` |
| `node tests/portrait-input0182-browser.mjs` | 0 | 쉼표/INSERT/retained monster/메뉴 · `portrait-regression` |
| `node tests/ending-production-browser.mjs` | 0 | 최종 build의 실제 마지막 공격·기기 archive·저장 실패/동일 원정 재로드·늦은 응답 · `production-final-run` |
| `node tests/ending-stale-save-browser.mjs` | 0 | 최종 guard build의 늦은 저장·브라우저 Back 3검사 · `stale-ending-after` |
| `node tests/lobby-polish-browser.mjs` | **1** | 아래 기존 HP inset assertion 실패 · `lobby-regression` |
| 로컬 `shop-preview.mjs` | 0 | 실제 상점 배경/나가기 PC·세로 · `shop-review` |
| 로컬 `hand-loaded` 캡처 흐름 | 0 | 이미지 ready 뒤 현재 6화면+기준 PC 캡처, 오류 0 |

[명령·시간·로그 해시](review/v0.20.0/command-results.json) · [늦은 저장 회귀](review/v0.20.0/stale-ending-after.json) · [이중 클릭 검사](review/v0.20.0/hand-double-final.json) · [기존 HP 실패 대조](review/v0.20.0/baseline-hp-comparison.json)

production의 합법 지정 덱으로 Controller의 47→상점→48·49를 준비하고, **50전의 카드 이동·형태 선택·최종 공격은 실제 빌드 UI**로 수행했다. 최종 위력 29,904/실제 HP 감소 10,000을 기존 엔진에서 얻고 archive의 전체 상태가 Controller와 같은지 비교했다. 자연 50전 완주나 승률 자료가 아니다. 저장 callback race는 별도 완료 지정 상태로 재현했다.

저장 완료 콜백을 보류한 동안 로비로 이동하면 기존 build가 로비 위에 엔딩 1개를 열었다(`stale-ending-before`, FAIL). route/epoch/current-run guard 적용 후 같은 절차에서 엔딩 0개·저장 결과 불변을 확인했다(`stale-ending-after`, PASS). 전당 하위 기록에서 실제 브라우저 Back 후 로비와 모달 0개도 확인했다.

| 묶음 | 상태와 실제 근거 |
|---|---|
| A01 | PASS: 7종 원본 해시·PNG/MP3 decode·production `/SyntaxAtlas/` HTTP/hash 검사 |
| A02 | PASS(지정 장면/오디오): 실제 음원 전환·재렌더·직접 재개·빠른 전환·음소거·암전/타이틀·중복 소스 검사 |
| A03 | PASS(단위/지정 상태): 정식 50개 정산 증거+저장 성공 gate, QA/연습/과거 종료 배제. 정식 자연 50전 완주 후 자동 엔딩은 NOT RUN |
| A04 | PASS(지정 덱 production): 실제 마지막 공격→archive, 저장 실패·재시도·새로고침·동일 runId 이전 슬롯 재로드. 늦은 저장 UI 복귀 회귀는 별도 기록 |
| A05 | PASS: 50개 실제 원화 개별 검수 및 브라우저 decode/flip/행진 간격, 전투 원본 불변 |
| A06 | PASS: 영구 실물 사본/중복/운영/복수 용법/구정책/임시 제외, 원본 덱/RNG 불변, 긴 덱 마지막 퇴장 |
| A07 | PASS(자동화): 9장면 skip/cleanup, 1×↔2×, pause/숨김/회전, 다시보기 무정산 |
| A08 | PASS: 정확한 문구·제작자·기본/긴 이름·줄바꿈, 모바일 카드와 조작 영역 경계 |
| A09 | PASS: 기존 finale-records 검사에서 최근 12회 밖 최고값·문장/동점/초과 피해/원자 저장 보존, 실제 production archive 비교 |
| A10 | PASS(미연결/대역 서비스): 전당→기기 기록→cached 복귀→닫기, 추가 읽기/등록 없음. 공개 Firebase는 NOT RUN |
| A11 | PASS: 기존/신규 프로필, native radio 4종, 선택 시드, 저장 슬롯 불러오기, 기존 설정/설치 동선 |
| A12 | PASS(실제 Controller 지정 카드): 5뷰포트 체크/단일 확정/0장/교환0/페이지/취소/운영/35ms 이중 클릭, 교환1회·턴 불변 |
| A13 | PASS(실패 주입): 누락 이미지/실패 오디오/늦은 이미지/모션 감소/반복 재생·dispose. 실기기 메모리/청취는 NOT RUN |

기존 production 검사는 형태가 하나뿐인 `and`를 이동할 때 존재하지 않는 `.form-button`만 찾고 있었다. 실제 `⋯` 편집 메뉴의 ‘앞으로’를 클릭하도록 경로를 고쳤으며 검증 assertion은 유지했다. 어휘 선택이 select에서 native radio로 바뀌어 관련 기존 검사 7개의 선택 조작만 바꿨다. 앱 표시 버전과 최종전 음악 경로의 기대값은 명세 변경에 맞췄다.

기존 `lobby-polish-browser.mjs`는 **FAIL**이다. 예전 HP bar 좌우 inset ≥15px 기대값에 대해 기준 main과 변경본 모두 실제 13px이고, 패널 padding=8/12/8/12px·모든 좌표가 동일했다. 이번 변경에서 HP CSS나 허용값을 바꾸지 않았다. `.local-validation/v020/hp-audit-comparison.json`과 두 버전 캡처로 구분했다. 초기 손패 검사 1회는 dev 서버 cold start 탐색 timeout이며 준비 후 같은 검사 전체를 통과했다.

## 남은 한계와 인계 상태

- NOT RUN: iPhone/iPad/Android 실기기 터치·청취·설치, 전 브라우저 매트릭스, 자연 50전 완주, 공개 Firebase 연결/순위 제출/배포. Chromium의 에뮬레이션·AudioContext 재생을 실기기 성공으로 주장하지 않는다.
- 위 HP inset의 기존 검사 실패와 Vite의 500KB 초과 chunk 경고는 남아 있다. 게임 수치나 범위 밖 패널을 바꾸어 통과시키지 않았다.
- 원본 7종은 모두 발견·연결했다. 추가 아트/음악을 임의 생성하지 않았다. 시각적 타이밍·색감의 미세 취향은 사용자 플레이 후 조정할 수 있다.
- 이번 명세 §1의 범위에 따라 작업 브랜치의 구현·검증까지 진행했다. 원격 push/PR 생성, main 병합·Pages/Firebase 변경·공개 배포는 하지 않았다.

## 개별 몬스터 검수표

아래 PASS는 원본 파일/해시·축소 방향을 직접 확인한 결과다. 브라우저 순회 50/50 디코드 결과와 함께 해석한다. 행진에만 flip을 적용한다.

<!-- ACTOR_AUDIT -->

| 전투 | 실제 적 ID / 표시명 | 행진 반전 | 원본·방향 검수 |
|---|---|---|---|
| 01 | `enemy.stage1.01` · 풀잎 슬라임 | 원화 유지 | PASS |
| 02 | `enemy.stage1.02` · 꽃 달팽이 | 원화 유지 | PASS |
| 03 | `boss.stage1` · 초원 수호자 | 좌우반전 | PASS |
| 04 | `enemy.stage2.01` · 선원 갈매기 | 좌우반전 | PASS |
| 05 | `enemy.stage2.02` · 짐꾼 게 | 원화 유지 | PASS |
| 06 | `enemy.stage2.03` · 항해사 상어 | 원화 유지 | PASS |
| 07 | `boss.stage2` · 항구 수문장 | 좌우반전 | PASS |
| 08 | `enemy.stage3.01` · 고대의 거북이 | 원화 유지 | PASS |
| 09 | `enemy.stage3.02` · 질주 중인 토끼 | 좌우반전 | PASS |
| 10 | `enemy.stage3.03` · 사냥을 완료한 늑대 | 원화 유지 | PASS |
| 11 | `enemy.stage3.04` · 미래를 보는 독수리 | 원화 유지 | PASS |
| 12 | `boss.stage3` · 시간의 골렘 | 원화 유지 | PASS |
| 13 | `enemy.stage4.01` · 구름양 | 원화 유지 | PASS |
| 14 | `enemy.stage4.02` · 갈래바람 정령 | 원화 유지 | PASS |
| 15 | `enemy.stage4.03` · 매듭뱀 | 원화 유지 | PASS |
| 16 | `enemy.stage4.04` · 메아리 하피 | 좌우반전 | PASS |
| 17 | `boss.stage4` · 하늘길의 문지기 | 원화 유지 | PASS |
| 18 | `enemy.stage5.01` · 황금 낙타 | 좌우반전 | PASS |
| 19 | `enemy.stage5.02` · 금빛 전갈 | 원화 유지 | PASS |
| 20 | `enemy.stage5.03` · 별꽃 선인장 | 원화 유지 | PASS |
| 21 | `enemy.stage5.04` · 신기루 여우 | 좌우반전 | PASS |
| 22 | `boss.stage5` · 소원의 황금 석상 | 좌우반전 | PASS |
| 23 | `enemy.stage6.01` · 얼음 족제비 | 좌우반전 | PASS |
| 24 | `enemy.stage6.02` · 펭귄 형제 | 원화 유지 | PASS |
| 25 | `enemy.stage6.03` · 눈꽃 정령 | 원화 유지 | PASS |
| 26 | `enemy.stage6.04` · 콜라곰 | 원화 유지 | PASS |
| 27 | `boss.stage6` · 거울뿔 사슴 | 좌우반전 | PASS |
| 28 | `enemy.stage7.01` · 불씨 도롱뇽 | 원화 유지 | PASS |
| 29 | `enemy.stage7.02` · 현무암 거북 | 원화 유지 | PASS |
| 30 | `enemy.stage7.03` · 흑요석 박쥐 | 원화 유지 | PASS |
| 31 | `enemy.stage7.04` · 용암 대장장이 | 좌우반전 | PASS |
| 32 | `boss.stage7` · 잠든 잿불룡 | 원화 유지 | PASS |
| 33 | `enemy.stage8.01` · 청동 항아리 | 원화 유지 | PASS |
| 34 | `enemy.stage8.02` · 청동 투구 원숭이 | 좌우반전 | PASS |
| 35 | `enemy.stage8.03` · 물시계 자동인형 | 좌우반전 | PASS |
| 36 | `enemy.stage8.04` · 안개 수호령 | 원화 유지 | PASS |
| 37 | `boss.stage8` · 고대 수호대장 | 좌우반전 | PASS |
| 38 | `enemy.stage9.01` · 잉크 나비 | 원화 유지 | PASS |
| 39 | `enemy.stage9.02` · 올빼미 사서 | 좌우반전 | PASS |
| 40 | `enemy.stage9.03` · 호기심 많은 요정 | 좌우반전 | PASS |
| 41 | `enemy.stage9.04` · 속이 빈 인형 | 좌우반전 | PASS |
| 42 | `boss.stage9` · 꿈의 도서관장 | 좌우반전 | PASS |
| 43 | `enemy.stage10.01` · 춤추는 광대 | 좌우반전 | PASS |
| 44 | `enemy.stage10.02` · 추방당한 왕자 | 원화 유지 | PASS |
| 45 | `enemy.stage10.03` · 망상의 순례자 | 좌우반전 | PASS |
| 46 | `enemy.stage10.04` · 후회의 기사 | 좌우반전 | PASS |
| 47 | `boss.stage10` · 운명의 직조자 | 원화 유지 | PASS |
| 48 | `boss.final.surface` · 서피스 스트럭처 | 원화 유지 | PASS |
| 49 | `boss.final.deep` · 딥 스트럭처 | 원화 유지 | PASS |
| 50 | `boss.final.universal` · 유니버셜 그래머 | 원화 유지 | PASS |
