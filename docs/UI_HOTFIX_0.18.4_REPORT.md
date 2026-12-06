# v0.18.4 UI Hotfix

2026-12-06. 기준은 PR #52가 병합된 최신 `main@20d2cc8cfd3146ad34b51b6f9a91324a506da129`이다. 시작 작업 트리는 깨끗했고, 기존 브랜치를 남긴 채 `codex/v0.18.4-ui-hotfix`에서 작업했다. **앱은 0.18.4를 유지하고, 원정·언어·채점·저장 정책값도 기존 그대로**다.

## 변경

- 카드의 새 별/금속선/모서리 장식 layer와 덮어쓰기 CSS를 제거했다. 기존 `styles.css`가 v0.18.3의 카드 바탕·품사색·테두리·그림자·글꼴 및 `✦ +1/+2/+3` 배지를 다시 그린다. +0의 기존 마름모와 운영 카드의 `+1` 표시도 복원했다. 카드 표면의 일반/고급/희귀 글자는 되살리지 않았다.
- v0.18.4의 portable 상세 버튼/본문/선택 체크 분리, 손패 표시 장수, 제목줄 페이지, 모바일 가로 룬·HP·보드 배치를 유지했다. 가장 좁은 손패의 상세 버튼 안에서만 연마 배지를 9px/작은 padding으로 맞춰 체크를 침범하지 않게 했다. 단어 글꼴·카드 외곽·선택 체크 크기는 유지한다.
- 보너스 영역은 **지역 보너스 라벨 + 실제 조건·배율 / 목표 문법 + 필요한 보스 공략**의 두 행이다. 같은 글꼴 크기/줄 높이를 사용하고 배율만 색·굵기로 구별한다. 두 버튼의 높이/스타일을 맞췄다. 보너스 없는 최종전에서는 첫 행을 생략하며, 기믹 없는 보스 공략은 계속 숨긴다.
- 실제 전투의 **가시 높이 340px 이하 모바일 가로**에만 몸체 높이 상한을 추가했다. 일반은 무대 높이의 66%, 보스는 82%다. 이 비율은 이번 실측에 맞춘 표시 조정값이며 게임 수치가 아니다. 중심·접지·원본 비율과 idle/hit 공통 transform은 유지한다. 전투 준비 코드와 다른 화면의 크기 계산은 변경하지 않았다.

## 같은 상태의 전후 캡처

13 viewport × 5종 적을 v0.18.3, 병합된 v0.18.4, 핫픽스에서 비교했다. 실제 등록된 적/카드와 기존 Controller의 전투 초기화를 사용한 **지정 상태** 검사다. 자연 원정 완주가 아니다. 각 상태는 생성 시의 `runId` UUID만 다르고 게임 상태/RNG가 같으며, v0.18.4→핫픽스의 무대·조합대·손패·카드 좌표도 동일했다.

| 화면 | v0.18.4 수정 전 | 핫픽스 수정 후 |
|---|---|---|
| PC 1440×900 | [이전](evidence-v0.18.4-hotfix/before-pc.png) | [이후](evidence-v0.18.4-hotfix/after-pc.png) |
| 태블릿 1024×600 | [이전](evidence-v0.18.4-hotfix/before-tablet.png) | [이후](evidence-v0.18.4-hotfix/after-tablet.png) |
| 모바일 가로 844×390 | [이전](evidence-v0.18.4-hotfix/before-landscape.png) | [이후](evidence-v0.18.4-hotfix/after-landscape.png) |
| 모바일 세로 390×690 | [이전](evidence-v0.18.4-hotfix/before-portrait.png) | [이후](evidence-v0.18.4-hotfix/after-portrait.png) |
| 짧은 가로 844×310 | [이전](evidence-v0.18.4-hotfix/before-short.png) | [이후](evidence-v0.18.4-hotfix/after-short.png) |

[v0.18.3 카드 기준](evidence-v0.18.4-hotfix/cards-v0183.png) / [복원 카드](evidence-v0.18.4-hotfix/cards-restored.png). 두 갤러리는 같은 현행 연마 점수 정책(10/20/35/55)을 사용한다. 희귀도 3종×연마 4단계에서 background/border/shadow/font/POS 색/기존 pseudo-element/배지 문자열이 v0.18.3과 일치함을 검사했다. 희귀도 텍스트 제거는 의도한 차이다.

### 몬스터 실물 경계

PNG 사각 캔버스가 아니라 기존 `art.bounds`의 idle/hit 알파 합집합으로 측정했다. 비교한 적은 풀잎 슬라임, 초원 보스, 항구 첫 일반 적, 항구 보스, 협곡 보스다. 캡처 시 대기 움직임만 정지했고 게임 계산은 바꾸지 않았다.

| viewport | 일반 슬라임 v0.18.3 → v0.18.4 → 핫픽스 높이(px) | 확인 |
|---|---:|---|
| 1920×1080 | 389.64 → 389.64 → 389.64 | 유지 |
| 1366×1024 | 304.90 → 304.90 → 304.90 | 유지 |
| 1024×768 | 226.06 → 226.06 → 226.06 | 유지 |
| 1024×600 | 155 → 155 → 155 | 유지 |
| 844×390 | 111 → 111 → 111 | 유지 |
| 844×310 | 60 → 97 → 67.98 | 이번 수정 조건 |
| 390×690 | 172.19 → 172.19 → 172.19 | 유지 |

65개 비교 중 크기가 달라진 것은 844×310의 5개 적뿐이다. 이 조건에서는 v0.18.4가 한 줄 조합대를 사용하며 무대를 76→103px로 확보했고, 기존 크기 계산이 그 공간을 채워 모든 비교 적의 몸체가 60→97px로 커졌다. 핫픽스는 무대 103px를 그대로 두고 일반 67.98px / 보스 84.46px로 제한했다. 보스를 일반보다 크게 표시하며, 기존 중심·발 기준선은 동일하다. **다른 기기 전체에 일괄 축소를 적용하지 않았다.**

65개 모두 실제 몸체와 HUD/조합대의 교차 면적은 0이며, 접지선 차이는 0.01px 이내였다.

전체 좌표·별도 비교값·로그 해시는 [measurements.json](evidence-v0.18.4-hotfix/measurements.json)에 있다. `tests/ui-hotfix0184-measure.mjs <label> <port>`로 동일한 분리 checkout의 비교를 재실행할 수 있다. 원본 JSON/로그/추가 캡처는 ignored `.local-validation/v0184-hotfix/`에 남겼다.

## 실제 검사

Node 24.19.0, npm 11.17.0, Playwright 1.51.1 Chromium. 기존 로컬 환경을 재사용했고 패키지/lockfile은 수정하지 않았다.

| 명령/검사 | 결과 |
|---|---|
| `npm.cmd test` | PASS, exit 0; **2,144개 통과, 실패/skip 0** |
| `npm.cmd run build` | PASS, exit 0; 234 modules, 기존 큰 청크 경고 유지 |
| `node tests/card-polish0184-browser.mjs` | PASS, exit 0; 11묶음, 실제 점수/구정책/특수 카드/형태·회수·선택 및 등록 활용형 경계 |
| `node tests/ui-hotfix0184-browser.mjs` | PASS, exit 0; 카드 paint 비교 + 6화면 실제 안내/연마 +3 카드 입력, 총 7묶음 |
| `node tests/cross-device-battle0184-browser.mjs` | PASS, exit 0; 12화면의 독립 안내 버튼/룬/회전/24번째 카드/준비·비우기, 전투 랭킹 요청 0 |
| `node tests/guide-copy0184-browser.mjs` | PASS, exit 0; 8묶음, 실제 현재 과제/보너스 없음/기믹 없는 보스/준비/소리 버튼, 상태·RNG 동일 |
| `node tests/landscape-effects0184-browser.mjs` | PASS, exit 0; 844×390 및 844×310 각각 실제 공격, Score Heat/Rune FX·근거 위치·집결/돌진·피해/턴 1회 |
| `node tests/immersive-tutorial017-browser.mjs` | PASS, exit 0; 844×390 / 844×310 / 1280×720 실습 완료, 54 checks |

브라우저는 `SB_BASE_URL`을 localhost 개발 서버로 지정했다. paint 비교에는 `SB_HOTFIX_LEGACY_URL`로 v0.18.3 분리 서버를 연결했다. 짧은 가로 공격은 `SB_EFFECTS0184_HEIGHT=310`을 사용하며 기본값은 기존 390이다. 이 변수는 검사 도구에만 있다.

검사 기대값 변경은 사용자 지시에 따른 **별 → 기존 배지/프레임**, 안내 버튼의 새 두 행 wrapper에 한정한다. 게임 수치/허용오차/필수 입력 assertion을 낮추거나 삭제하지 않았다. 연마 배지는 PC/태블릿 조합대에서 실제 형태 글자와 비충돌이며, 휴대폰 조합대는 v0.18.3처럼 메타데이터를 숨기는 기존 정책을 따른다.

중간 실패: 복원 직후 320px의 +3 배지가 선택 체크와 약 0.8px 겹쳤다. 실제 버튼 영역을 줄이지 않고 portable 상세 배지의 글자/여백만 조정했고 같은 검사로 해결했다. 비교 서버의 초기 public 연결 누락과 Vite HMR의 다른 모듈 인스턴스는 검사 환경 문제로 분리하여 서버/모듈 참조를 수정했다. 이를 게임 규칙 오류로 보고하지 않는다.

## 보존과 한계

- 변경 production은 `cards.js`, `cardPolish0184.css`, `combat.js`, `crossDeviceBattle0184.css`, `monsterArt.js`의 표시 경계뿐이다. `viewport`/보드 정책/준비 크기, 엔진·문법·연마 점수·카드/룬 데이터·HP·저장·오디오·랭킹·공식 주소·manifest·assets·workflow·package/lockfile에는 변경이 없다.
- 공식 주소는 **https://yeomt.github.io/SyntaxAtlas/**를 그대로 사용한다. 이번 검사와 캡처는 로컬 소스/빌드 결과이며 공개 배포 결과가 아니다.
- `validate:data`와 옛 standalone `grammar-polish-browser.mjs` 전체 묶음은 이번에 **NOT RUN**이다. 언어/데이터 변경은 없으며, 후자의 별 표시 기대값만 현재 계약에 맞췄다. 동일 카드 행렬은 이번 집중 검사에서 실행했다.
- 실제 iPhone/iPad/Android의 터치·설치·청취, 자연 50전투 완주, 전 브라우저 순회, 공용 랭킹 쓰기는 **NOT RUN**이다. 이번 브라우저 지정 상태 검사를 실기기나 자연 플레이 결과로 표현하지 않는다.
- 기존 작은 세로 화면의 긴 단어 글꼴 한계, 844×310의 한 줄 조합대+내부 스크롤은 그대로다. 신규 디자인을 추가하지 않았다.
- main 병합·자동 병합·Pages 설정 변경·공개 배포는 수행하지 않는다. 개발 브랜치의 단일 PR로 인계한다.
