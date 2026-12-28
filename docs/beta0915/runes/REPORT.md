# Syntax Atlas 0.9.15 베타 · 룬 발동과 구형 원정 검수

기준은 [PR #97이 병합된 68a3291](https://github.com/YEOMT/SyntaxAtlas/commit/68a3291f3efce13d762631e7d7f7d5ee4bc7e0ea)이다. 인계 자료의 0bec897에서 75개 파일이 변했다. #94~96을 포함한 기반 위에 #97에서 이미 문법·부분점수·항구 장막·피드백·실물 선택창을 개선했다. 이번 작업은 이를 다시 재현하고 추가 변형과 룬·보상 경계를 수정했다. 앱 0.90.15, 표시 0.9.15 베타, 원정 0.14.0과 grading.0915.v1을 유지한다.

[인수표 40행](REVIEW/acceptance.csv) · [룬 27종](REVIEW/runes.csv) · [구형 원정에서 전후 대조](MIXED.md) · [신규 추첨과 상점 대조](OFFERS.md) · [새 문형과 맥락 검토](GRAMMAR.md) · [547개 해석](REVIEW/grammar.csv) · [항구 8행](REVIEW/harbor.csv)

## 같은 원정에서 달라진 점

- 초기 베타는 지역 진행에 따른 일반 점수 필터를 룬 판정에도 사용했다. 실제 장착한 룬이 정문에서도 미발동했다. 이전 원정을 새 밸런스로 바꾸지 않고 새 제출의 `rune.0915.v1`에 한해 룬 판정용 문법 근거를 분리했다. 잘못 고른 어형이나 가상 교정은 발동 근거가 아니다. 늦은 지역의 학습 목표, 전투 카드와 쉼표가 조기에 열리지 않는다.
- 0.9.8 게임으로 1전부터 플레이해 2전에서 받은 화석 룬 Lv.1을 장착했다. 3전 첫 공격의 88점은 복원 전후 동일했다. 다음 *They had books.*는 원래 157점이었다. 이제 룬이 한 번 발동해 126 → 156, 지역 보너스 후 195점으로 HP 97이 남는다. 브라우저에서 실제 카드 클릭과 과거형·복수형 선택, 공격, 최근 기록, 새로고침 후 이어하기를 거쳐 *A teacher saw games.*로 위력 206, 실제 피해 97, 보상 진입을 확인했다.
- 구형 저장의 이전 기록에는 새 슬롯과 사유를 만들지 않는다. 새 공격은 당시의 슬롯·레벨·실제 근거·이벤트를 기록한다. 최근 공격에서 ‘룬 적용 내역’을 직접 열 때 미발동 사유와 관련 카드만 보여 준다. 운영 룬과 이미 발동한 룬은 미발동 안내에서 제외한다. 딥 스트럭처의 실제 봉인, 문형 불일치, 조건 미달, 발동 후 방어는 다르게 취급한다.
- 새 원정의 지역 보스 신규 칸에만 고급 70%·희귀 30%를 적용한다. 5만 칸에서 희귀 17,567 → 15,096, 새 경계와 다른 결과 0건이다. 구형 원정의 공개 여부와 무관하게 기존 경제 정책을 유지한다. 원래의 강화 추첨·가격·상점·일반 전투·2전 안내와 난수 소비를 보존한다. 즉시 쓸 수 있는 룬을 별도로 보장하지 않는다.

![구형 원정의 손패에서 과거형과 복수형 선택](mixed-submit.png)
![새 공격의 확정 점수와 이전 세 건을 포함한 기록](mixed-history.png)

## 문법과 발동 근거

검수 입력을 분기 조건으로 사용하지 않았다. 동사 목적어의 의미상 수혜자와 표면 대명사 격을 구분하고, 부사 분석이 병렬 동사구 경계를 넘어가지 않게 했다. 독립된 두 동명사 주어와 목적어를 공유하는 동사구도 구별한다.

| 독립 대조 | #97 | 수정판 |
|---|---|---|
| I enjoy writing quickly and carefully reading books. | 구조 판정 실패 | FULL, 두 동작의 부사 분리 |
| They allow he a chance. | ZERO | MINOR, 4형식 목적격 오류 한 곳 |
| She finds he a story. | 5형식 | MINOR, 4형식 목적격 오류 한 곳 |
| Reading books and writing stories is important. | FULL | MINOR, 독립된 두 주어의 수일치 |
| Reading and writing books is important. | FULL | FULL, 공동 목적어 |
| I have finished my work. | 백금 대비 | 구형 난이도 1에서 p.p. 선택 FULL 189 → 264, 과거형 선택 MINOR 151 → 151 |

다음 표는 1전 지정 상태에서 난이도 1의 실물 카드 제출 결과다. 전체 룬 동시 장착을 가정하지 않는다. 룬별 발동 레벨 및 해금 대조는 별도다.

| 사례 | 실제 발동 순서 | 룬 전 → 후 |
|---|---|---:|
| X007 목적어 | 자수정·비취 | 244 → 417 |
| X008 전치사 목적어 | 자수정·비취 | 283 → 572 |
| X009 활동 보어 | 자수정·비취, 석영 제외 | 251 → 644 |
| X011 수식된 동명사 주어 | 토파즈·자수정·비취 | 297 → 1,387 |
| X012 동명사 주어 | 토파즈·자수정 | 261 → 2,112 |
| X013 allow 수여 | 토파즈, 가넷 제외 | 187 → 317 |
| X014 find 수혜자 | 토파즈, 가넷 제외 | 187 → 448 |

### 동봉 프로그램 결과

각 숫자는 검사별 **미달 행 수**다. 같은 문장을 다른 기준으로 대조하므로 합산하지 않는다. 0bec897은 ZIP 원자료의 평가이고 #97과 수정판은 직접 실행했다.

| 동봉 그룹 | 0bec897 | #97 | 수정판 |
|---|---:|---:|---:|
| Rune triggers by type | 5 / 22 | 0 / 22 | 0 / 22 |
| Rune paired sentences | 14 / 340 | 0 / 340 | 0 / 340 |
| Rune level and parity | 84 / 16,734 | 0 / 16,734 | 0 / 16,734 |
| Utility before unlock | 0 / 60 | 0 / 60 | 0 / 60 |
| Equipped resume current | 0 / 46 | 0 / 46 | 0 / 46 |
| Equipped resume before099 | 24 / 40 | 24 / 40 | 0 / 40 |
| Rune readiness | 0 / 54 | 0 / 54 | 0 / 54 |
| Storyteller opening | 0 / 4 | 0 / 4 | 0 / 4 |
| Boss fresh rune weights | 40 / 40 | 40 / 40 | 0 / 40 |
| Gerund role & controls | 210 / 1,607 | 0 / 1,607 | 0 / 1,607 |
| Registered frames | 0 / 184 | 0 / 184 | 0 / 184 |
| Verb controls | 0 / 66 | 0 / 66 | 0 / 66 |
| Extended readings | 27 / 89 | 0 / 89 | 0 / 89 |
| Agreement & advice | 34 / 309 | 0 / 309 | 0 / 309 |
| Determiner / tense | 160 / 680 | 0 / 680 | 0 / 680 |
| Dual error clause grades | 152 / 152 | 0 / 152 | 0 / 152 |
| One minor cause | 8 / 340 | 0 / 340 | 0 / 340 |
| Dual error controls | 6 / 96 | 0 / 96 | 0 / 96 |
| Intact grammar | 0 / 10 | 0 / 10 | 0 / 10 |
| No invented clauses | 0 / 14 | 0 / 14 | 0 / 14 |
| Generalization | 152 / 248 | 0 / 248 | 0 / 248 |
| Controller + practice | 180 / 222 | 0 / 222 | 0 / 222 |
| Grades / locks / rune / golem | 160 / 222 | 0 / 222 | 0 / 222 |
| Harbor automatic | 6 / 82 | 0 / 82 | 0 / 82 |
| Harbor consistency only | 0 / 8 | 0 / 8 | 0 / 8 |
| First boss / 50 battles | 0 / 10 | 0 / 10 | 0 / 10 |
| Full card art POLISH | 10 / 16 | 0 / 16 | 0 / 16 |
| Full card art REMOVE | 10 / 16 | 0 / 16 | 0 / 16 |
| Correction panels | 18 / 33 | 0 / 33 | 0 / 33 |

동명사 383건과 동사 164건은 자동 합격률과 분리했다. 구조 판정 근거 491건, 문맥에 의존하는 해석 46건, 의미 검토 8건, 미지원 2건이다. *I see him happy.*와 *I play him a chance.*는 UNSUPPORTED를 유지하며 무조건적인 통과나 0점으로 처리하지 않았다. 항구에서 경쟁하는 8행은 모두 5형식이므로 장막을 유지한다. 교정 전 구조로 수여를 인정하는 대조는 별도다.

### 진행과 저장

- `school-7`의 기존 명령 1,336개와 1,351개를 두 난이도에서 재생했다. 각각 73·75번 공격, 50전 완료, 47회 보상, 10회 지역 보스 보상, 6회 상점, 25회 상태 복원, 53회 중복 거부 후 FINAL50_CLEAR. 최초 명령 차이 없음. 첫 보스 두 시드 각각 세 선택과 건너뛰기, 총 8경로도 4전까지 복원했다. 고정된 플레이 입력 결과이며 학생 승률을 추정하지 않는다.
- 저장 4경로의 단순 편집 134회에서 자동 쓰기는 0회다. 정상 3경로의 상점까지 쓰기는 11·12·13회다. 실패를 주입한 경로는 마지막 유효 전투가 남았다. 지연·늦은 커밋·퇴역·다른 프로필·패배 후 재시작과 로컬 전용 저장을 대조했다.
- 0.9.10 원정 두 경로에서 28개 지점과 연습 22건을 확인했다. 0.9.14 두 원정은 100개 전투 지점 직전에서 새 제출을 대조하고 종료 상태도 복원했다. Chromium의 격리 IndexedDB에 0.9.11·12·14 저장을 각각 5가지 시점에서 열었다. [혼합 저장 검증](MIXED.md)은 #97과 새 제출의 문법 버전이 같은 경우도 포함한다.

### 화면·조작과 소리

8개 크기 각각에서 상점·보상 × 연마·제거 네 화면을 실제 렌더링했다. **왼쪽 #97, 오른쪽 수정판**이다. 각 쌍의 28개 인스턴스와 선택 결과·고정 푸터·가로 넘침을 확인했다. 32화면 896개 일치. 좁은 화면의 세로 스크롤과 하단 확인 버튼을 포함한다. 전후 스크린샷은 촬영 시점이 달라 바이트 단위로 동일하다는 뜻은 아니다.

[상점 연마](picker-shop-POLISH.jpg) · [상점 제거](picker-shop-REMOVE.jpg) · [보상 연마](picker-reward-POLISH.jpg) · [보상 제거](picker-reward-REMOVE.jpg)

![PC 미발동 사유](1366-review.png)
![휴대폰 세로 미발동 사유](390-review.png)

- Chromium에서 1366×768 클릭, 390×844 모의 터치로 닫혀 있는 내역을 열었다. 교체 후에도 제출 당시의 Lv.3을 보여 준다. 작은 화면에서 긴 이름이 갈라지던 문제를 고치고 한 줄 표시와 가로 넘침을 재검사했다. 기록 및 봉인 화면 두 개와 구형 원정 복원·격파 화면 하나에 Playwright 콘솔 리스너를 붙여 재실행한 결과 오류 0건이었다. 11문장 × 3화면의 자동 교정 패널, 추가 36회의 기록·연습·복사 대조도 확인했다.
- 7전 지정 카드로 실제 확정한 네 공격을 1·2배속으로 재생했다. *Carefully watching allows her a chance.*의 자수정 → 비취 → 토파즈, *She is slowly making a game.*의 비취 → 석영, *Reading allows us a chance.*의 토파즈 → 자수정이 표시·점수·음향 순서와 일치했다. 마지막 대조에서는 장착한 자수정과 가넷이 모두 미발동했고 룬음도 0회였다. 발동 7건의 프로필, 효과음 버스 피크(약 0.065~0.137), 전체 이벤트 ID와 실제 after를 확인했다. 합성 음원과 샘플을 포함한 브라우저 SFX 버스이며 개별 음원의 청감 평가는 하지 않았다.
- 1배속과 2배속에서 짧은 항구 공격·24장·부분점수·0점·빙결핵·보스 격파 12건을 제출했다. 12건 모두 정상 종료했다. 같은 보스 격파 장면에서 정산 완료까지 각각 5,045ms와 2,691ms가 걸렸다. 별도 반복 10회에는 정상 종료 9회와 빠른 종료 1회, 음소거와 모션 감소를 포함했고 끝난 뒤 연출 요소가 남지 않았다. 지역 보스 10전과 최종 3페이즈의 실제 전투 명령에서 얻은 27개 공격을 Chromium에 재생했다. 각 공격이 한 번씩 닿고 394/394 이벤트와 13회 격파가 일치했다.
- 360×800, 390×844, 844×390, 768×1024, 1024×768, 1366×768, 1920×1080에서 카드 회수 직후 탭 140/140, 삽입 직후 탭 21/21. 앞쪽 다섯 크기는 모의 터치, 나머지는 마우스를 사용했다.

## 재현 환경과 명령

Windows, Node 24.19.0, Python 3.12, Playwright Chromium 134, 격리된 프로필과 로컬 Vite 서버를 사용했다. 명령의 `../rune0915-spec`은 압축을 푼 위치다. 원본과 생성된 실행 로그, 전체 저장 상태와 QA 프로그램은 앱에 포함하지 않는다. 빌드 산출물에서 인수표·QA 스크립트·검사 로그·저장 샘플은 발견되지 않았다. 인수표의 CSV 경로는 해당 실행 결과 폴더 기준이고 테스트 파일은 저장소 루트 기준이다.

```sh
python -X utf8 ../rune0915-spec/check.py integrity
python -X utf8 ../rune0915-spec/check.py baseline
# 68a3291 작업 트리에서
python -X utf8 ../rune0915-spec/check.py before --regress --screens
# 개발 브랜치에서
python -X utf8 ../rune0915-spec/check.py after --screens
python -X utf8 ../rune0915-spec/check.py compare
# 재검사 전 기존 before를 별도 출력 경로에 그대로 복사
python -X utf8 ../rune0915-spec/check.py after --screens --out ../rune0915-final
python -X utf8 ../rune0915-spec/check.py compare --out ../rune0915-final
node --test tests/beta099-economy.test.js tests/beta099-progression.test.js tests/beta099-rune-structure.test.js tests/first-boss-reward.test.js
node tests/beta099-score.mjs
node tests/beta099-supply.mjs
node tests/beta0915-mixed-runes.mjs ../beta099-base ../rune0915-base
node tests/beta0915-mixed-browser.mjs
node tests/beta0915-rune-review-browser.mjs
node tests/beta0915-rune-cues.mjs
node tests/beta0915-legacy.mjs ../beta0915-base ../rune0915-spec/QA/flow .local-validation/rune0915/battles
node tests/beta0911-save-replay.mjs ../beta0911-base .local-validation/beta0911-decks/base
node tests/beta0913-restore-browser.mjs ../beta0913-base ../beta0912-base ../beta0915-base
node tests/beta0915-service-browser.mjs
node tests/beta0915-credit-browser.mjs
node tests/beta0912-cycles.mjs
node tests/beta0912-battle.mjs --speeds 1,2 --loops 1 --out .local-validation/rune0915/impact
node tests/beta0912-battle.mjs --speeds 1,2 --loops 1 --out .local-validation/rune0915/impactSolo
node tests/beta0912-finale-browser.mjs . after .local-validation/rune0915/battles .local-validation/rune0915/fx 3 7 12 17 22 27 32 37 42 47 48 49 50
# 아래 세 검사는 SB_BASE_URL을 로컬 Vite 서버로 지정
node tests/beta0910-input-browser.mjs
node tests/beta0912-reward-browser.mjs --controls
node tests/recovery0243-browser.mjs --classroom --through-shop --reward
node tests/beta0915-perf.mjs ../rune0915-base .
npm test
npm run validate:data
npm run build
git diff --check
```

- `integrity` 종료 0. `baseline` 종료 1로 인계된 오판을 확인했다. 최초 #97 `before`는 구형 원정과 보상 두 그룹의 미달이 남아 종료 1이었다. 여러 검사가 함께 실행되는 동안 튜토리얼의 첫 화면 표시가 12초를 초과했고 844×390 상점의 일시적인 성공 안내 한 건을 확인하지 못했다. 수정판 최초 `after`·`compare`도 종료 1이었다. 자동 판정 수치는 개선됐지만 상점·튜토리얼 모두 첫 `page.goto`에서 12초 시간 초과가 났다.
- #97의 별도 재실행에서 `node ../rune0915-pre-retry/regress.mjs tutorial polish`의 상점 알림 검사는 105건 통과했다. 튜토리얼은 첫 로드에서 다시 제한을 넘었다. 이후 단독 `regress.mjs tutorial` 두 번은 2전 보상의 첫 룬을 탭한 뒤 `#next-battle`을 기다리다가 종료 1이었다. 캡처에 개봉 중인 룬이 남아 있었다. `openingInput`은 개봉 도중 시작한 탭을 건너뛰기로만 사용한다. 고정 대기나 강제 클릭을 넣지 않고 기존 `--reward`로 개봉 완료 후 실제 탭과 거래를 확인했다. 기준판과 수정판 모두 정상 선택·첫 지역·연마 후 복원·다음 지역 보충과 복원까지 종료 0이었다. 개봉 직후의 자동화 탭 시점에는 변동성이 있다.
- 수정판은 기준판 결과를 그대로 복사한 별도 경로에서 원본 `after --screens`와 `compare` 모두 종료 0이다. 32개 자동 검사 그룹 미달 0건으로 버전 1/1, 자동저장 4/4, 회귀 10/10을 포함한다. 여기에는 추가 플래그 없는 상점과 튜토리얼도 포함된다. 동봉 검사 프로그램의 스크립트·시간 제한·기대값을 변경하지 않았다. 인수표는 39건 PASS, 기기 확인 1건 NOT RUN이다.
- 룬 관련 단위 검사 34/34 및 `beta099-score` 513,432경로를 기준판과 수정판에서 확인했다. `beta099-supply`의 새 경제 정책 기댓값만 명세에 따라 변경했다. 표본 수와 오차 한도는 같다. 구 원정은 기존 비율로 별도 검사했다. 추가 실험의 초기 시나리오 중 여러 전투를 비교하는 코드에 없는 전투 번호를 넘긴 문제는 7전으로 바로잡았다. 공격 소리 검사를 포함해 수정한 검사를 다시 실행했다.
- 전체 `npm test` 첫 실행은 3,235건 중 45건 실패했다. 과거 정책을 복원하는 시험 도구가 최신 룬 표식을 남겨 당시 저장과 달랐다. 과거 문법 표식과 함께 이를 제거하는 방식으로 해당 시점의 저장을 재현했다. 기존 단언을 유지했고 교실 경로 44/44, 최종 전체 3,235/3,235 통과, 실패·취소·건너뛰기 0건이다. `npm run validate:data` 4,705건, `npm run build`, `git diff --check` 모두 종료 0이다. Vite의 500kB 초과 청크와 CSS 처리 시간 경고는 남아 있다.

### 문법 분석 시간

같은 Node 프로세스에서 두 체크아웃을 교대로 각 10회 예열 후 100회 측정했다. 단위는 ms이며 각 칸은 p50 / p95 / 최댓값이다. 미리 구성한 문장의 분석과 진단 시간이며 전체 공격 시간은 아니다.

| 조건 | #97 | 수정판 |
|---|---:|---:|
| 짧은 문장 | 0.395 / 0.713 / 1.133 | 0.514 / 1.000 / 3.208 |
| 다품사 | 3.512 / 5.793 / 10.084 | 3.698 / 5.817 / 25.329 |
| 절 중첩 | 1.661 / 2.386 / 10.640 | 1.718 / 2.751 / 14.330 |
| 오류 입력 | 2.236 / 3.912 / 8.288 | 2.337 / 3.202 / 10.318 |
| 24장 | 4.333 / 10.299 / 26.171 | 4.132 / 5.659 / 11.680 |

총 1,000회 모두 한도 초과·예외 0건이다. 다품사 입력의 최댓값은 25.329ms로 늘었고 p95 차이는 0.024ms였다. 짧은 문장과 절 중첩의 p95는 각각 0.287ms와 0.365ms 늘었다. 이 표본만으로 평균적인 기기 성능 향상을 주장하지 않는다.

### 표시 지연 관찰

첫 검사는 다른 작업과 겹쳐 같은 프로그램을 별도로 재실행했다. 아래 값은 단독 실행에서 측정한 각 장면의 1배속 / 2배속 수치다. 이벤트 처리 시각에서 표시 프레임 관찰 시점까지의 지연을 쟀다. 화면과 실제 음원의 물리적인 지연은 측정하지 않았다.

| 장면 | 속도별 이벤트 수 | 제출 후 정산 완료 ms | 표시 지연 p95 ms | 최장 브라우저 작업 ms |
|---|---:|---:|---:|---:|
| 항구 | 12 | 5266.5 / 2700.9 | 73.5 / 71.4 | 256 / 214 |
| 24장 | 56 | 15377 / 7987 | 107.6 / 100.3 | 662 / 591 |
| 부분점수 | 7 | 3986.1 / 2029.3 | 38.2 / 35.6 | 122 / 115 |
| 0점 | 0 | 1494.4 / 1509.1 | 해당 없음 / 해당 없음 | 117 / 125 |
| 빙결핵 | 12 | 4511.8 / 2380.7 | 68.8 / 70.6 | 232 / 224 |
| 보스 | 12 | 5038.2 / 2622.3 | 54.3 / 63.6 | 231 / 226 |

두 실행 모두 점수 이벤트가 있는 10개 장면에서 총 198개 이벤트마다 다음 requestAnimationFrame 콜백을 확인했다. 각 콜백의 시각이 디스플레이의 실제 발광 시각을 보장하지는 않는다. 0점 두 장면에는 점수 이벤트가 없다. 모든 장면에서 종료 후 남은 음원·표시 요소와 중복 정산이 없었다. 24장 장면에서는 단독 재실행에서도 662ms짜리 작업이 관찰됐다. 진행은 완료됐지만 저사양 기기에서 프레임이 고르지 않을 위험이 남는다.

### 한계와 롤백

- **NOT RUN** 실제 iOS Safari·Android·설치형 앱, 물리 터치·안전영역·스피커 청취, OS 클립보드와 운영 Firebase. 학생 계정과 실사용자 저장은 사용하지 않았다. 앱 배포나 병합도 하지 않았다.
- 의미상 드문 해석을 정답으로 일괄 확정하지 않았다. 24장 조합의 전수 검사와 실제 학생의 자유 플레이 승률은 측정하지 않았다.
- 복원 시 장착·효과 근거와 룬 점수의 일관성을 점검한다. 과거 전투의 최종 위력이나 HP 감소량 등 모든 필드를 직접 수정한 경우까지 검출하지는 못한다. 서버 인증도 이번 범위에서 제외했다.
- 역방향 호환은 보장하지 않는다. #97도 같은 앱·문법 버전을 쓴다. 이전 앱으로만 되돌리면 새 문법 근거나 70/30 보상 추첨을 다르게 해석할 수 있다. 롤백 시 기존 저장을 덮어쓰지 말고 두 표식의 판독·검증을 유지해야 한다.
