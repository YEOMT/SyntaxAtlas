# Syntax Atlas 0.9.15 베타 검증 보고서

2026-12-28 · Windows · Node 24.19.0 · Python 3.12 · Playwright Chromium 134.0.6998.35 · 격리 프로필

기준은 [0bec897](https://github.com/YEOMT/SyntaxAtlas/commit/0bec897811bbe4b87b6cd61fb0fb31a3aeb1fb26)이다. #94–96의 점수 표시, 첫 룬 보상과 턴 체크포인트를 포함한다. `47221cd`에서 문법·피드백과 회귀검사를, `9554a40`에서 카드 선택창과 조작 검사를 반영했다. 이후 변경은 검수 자료와 문서다. 앱 버전은 0.90.15, 표시 버전은 0.9.15 베타, 원정 계약은 0.14.0이다.

[인수 검사 30항목](REVIEW/acceptance.csv) · [문형·해석 검토](contexts.md) · [항구 8행](REVIEW/harbor.csv) · [부분점수와 고쳐보기](credit.md) · [전투별 대조](BOSSES.md) · [8개 화면 전후 비교](picker/README.md)

## 학생의 제출에서 달라진 점

- 동명사의 머리와 목적어, 전후 부사, 병렬 활동을 하나의 실제 구로 판정한다. 동사의 허용 문형과 성분 유형을 분리했다. 예를 들어 *Remembering deeply allows him the chance.* 는 이전에 ZERO였다. 수정 후 37전 난이도 1 지정 상태에서는 FULL, 4형식, 자수정과 토파즈 각 1회, 최종 위력 2404, 실제 HP 감소 2199였다.
- *He had seen money with book.* 에서 두 번째 카드를 과거분사로 명시하면 과거형과 관사 두 곳을 고쳐야 한다. 37전에서 ZERO 0 → LOCAL 68로 바뀌었다. 과거형만 맞추면 MINOR 219, 관사만 넣으면 MINOR 92, 둘 다 맞으면 FULL 299다. 같은 LOCAL도 12전에서는 실제 시제 근거가 부족해 골렘 방어 후 피해가 0이다.
- 원문에서 성립하는 주절만 항구의 수여 해석 후보가 된다. *He makes the book a gift.* 는 책이 선물이 되는 5형식이다. 장막을 해제하지 않는다. *She found me a good teacher.* 처럼 완전한 두 해석이 같은 범위에서 경쟁하면 항구 목표에 맞는 수여 해석을 한 번만 적용한다. 안긴절의 수여 문형을 주절에 전가하지 않는다.
- 새 독립 대조는 테스트 파일에 고정한 실제 어형·구조별 조합이다. 임의 시드는 없다. *She had remembered that they needed story.* 의 주절과 내용절에서 각각 한 곳을 틀리면 두 MINOR로 구분한다. *Helping me were important.* 의 목적격은 유지하고 수일치만 안내한다. 교정 과정에서 가정한 카드나 형태를 점수·룬 근거에 포함하지 않는다.

## 동봉 검사 변경 전후

아래는 **미달 행** 수다. 최종 검사기에 기록된 trackedChanges는 검수 중 작성한 문서 변경이다. `9554a40` 이후 프로그램·테스트 소스의 차이는 없다. 표본이 겹쳐 합산하지 않는다. 검사기와 CSV·JSON은 저장소 밖에 두었다. 인수표에서 `flow/`, `credit/`, `verbs/` 등은 재실행 결과 디렉터리 기준이다.

| 검사 | 변경 전 미달 | 변경 후 미달 |
|---|---:|---:|
| Gerund role & controls | 210 / 1607 | 0 / 1607 |
| Registered frames | 0 / 184 | 0 / 184 |
| Verb controls | 0 / 66 | 0 / 66 |
| Extended readings | 27 / 89 | 0 / 89 |
| Agreement & advice | 34 / 309 | 0 / 309 |
| Determiner / tense | 160 / 680 | 0 / 680 |
| Dual error clause grades | 152 / 152 | 0 / 152 |
| One minor cause | 8 / 340 | 0 / 340 |
| Dual error controls | 6 / 96 | 0 / 96 |
| Intact grammar | 0 / 10 | 0 / 10 |
| No invented clauses | 0 / 14 | 0 / 14 |
| Generalization | 152 / 248 | 0 / 248 |
| Controller + practice | 180 / 222 | 0 / 222 |
| Grades / locks / rune / golem | 160 / 222 | 0 / 222 |
| Harbor automatic | 6 / 82 | 0 / 82 |
| Harbor consistency only | 0 / 8 | 0 / 8 |
| First boss / 50 battles | 0 / 10 | 0 / 10 |
| Full card art POLISH | 10 / 16 | 0 / 16 |
| Full card art REMOVE | 10 / 16 | 0 / 16 |
| Correction panels | 18 / 33 | 0 / 33 |
| Release version | 별도 확인 | 0 / 1 |
| Automatic save replay | 별도 확인 | 0 / 4 |
| Regression suites | 별도 확인 | 0 / 10 |

동봉 비교기의 changes.csv에서 차이가 있던 1133개 행은 모두 해소로 분류됐다. 이는 검사별 비교 행 수다.

첨부 원자료 중 검사별 하위 폴더의 CSV·JSON을 파싱해 비교했다. 이전 f219a92 묶음 12개와 최종 기준 묶음 16개 모두 0.9.14에서 원자료와 내용이 일치했다. 문맥 의존 동명사 383건, 동사 맥락 탐색 164건은 유형과 예문으로 별도 검토했다. 희귀한 해석이 가능한 문장의 의미나 모든 24장 조합까지 보장하지 않는다.

- `HISTORY/f219a92`의 구 검사기도 수정 전후 실행했다. 과거 추적용 `verify.py`는 최종 코드에서도 **종료 1**이다. 수일치 안내 309건 중 103건이 화살표가 들어간 옛 문구 `→ is`를 요구했다. 해당 103행 모두 원인은 SUBJECT_VERB_AGREEMENT, 실제 설명은 ‘are를 is로’, 고친 예문은 is였다. 현행 §7의 위치와 원인 설명을 유지했다. 구 검사기의 기준은 변경하지 않았다.
- 중간판에서 *Reading a book are important.* 의 두 난이도에 주어의 자수정 효과가 잘못 남았다. 수일치 오류가 있는 주어의 근거만 무효로 하고 같은 문장 안의 독립적인 목적어 동명사는 보호했다. 수정 후 전투·연습 222/222, 등급·형태·룬·골렘 222/222였다.
- 부하가 겹친 첫 기준판 실행에서 교정 패널의 로드가 지연됐다. 재실행한 기준판에서는 상점·튜토리얼의 최초 탐색이 12초를 넘었고 중간판에서는 튜토리얼도 시간 초과했다. 같은 12초 제한으로 별도 재실행한 기준판에서 상점, 튜토리얼 모두 통과했다. 그 과정에서 한 차례 2전 룬 선택 후 보상창이 남아 다음 버튼 대기가 끝났다. 기존 검사에서 개봉 중 탭은 연출만 끝낼 수 있다. 해당 실행에서 탭 시작 시점을 수집하지 않아 원인은 미확정이다. 최종판은 동봉 회귀 10묶음을 한 번에 통과했다. 개봉 완료를 관측하는 추가 검사 `node tests/recovery0243-browser.mjs --classroom --through-shop --reward`도 기준판과 수정판에서 모두 종료 0이었다. 입력부터 첫 지역 전투, 보상 공개, 상점 연마, 항구 보충과 복원까지 확인했다.

## 실제 명령 재생과 지정 상태

- 동봉 `school-7` 초급 어휘 여행자 입력을 두 난이도에서 재생했다. 덱·HP를 강제 변경하지 않았다. 1·2에서 각각 1336·1351개 명령과 73·75회 공격으로 50전을 마쳤다. 첫 보스 별도 8경로도 통과했다. 전후 `flow/results.csv`와 `flow/summary.json`이 같아 최초 경로 차이는 없었다. 각각 보상 47회, 지역 룬 보상 10회, 상점 6회, 복원 25회, 중복 거부 53회다. 선택은 and, WHICH였다. 학생의 승률로 해석할 수 없다.
- 0.9.14 두 원정의 전투별 첫 공격 직전 상태 100개를 복원해 새 정책으로 제출했다. 과거 원정의 확정 기록과 획득 정책은 보존됐다. 0.9.10 기록 재생과 별도로 0.9.11·12·14에서 만든 15건을 Chromium IndexedDB로 옮겨 자동 저장과 슬롯 1–3을 확인했다. 0.9.14까지의 기록을 새 앱에서 읽는 방향을 검증했다. 새 정책 영수증이 든 저장을 구 앱에서 읽는 역방향은 보장하지 않는다. 롤백 시 원본을 보존하고 새 정책 판독기를 함께 유지해야 한다.
- 첫 보스 두 프로필에서 3가지 룬과 건너뛰기 후 상점·입장·4전을 확인했다. 정상 3경로의 편집 100회에서 자동쓰기 0회, 상점까지 쓰기 11·12·13회였다. 핑크다이아몬드 경로의 상점 쓰기를 거부했을 때 마지막 보상 저장본을 보존했고 후속 전투가 저장됐다. 서로 다른 탭의 순서 역전, 패배 후 늦은 저장과 재시작도 별도 검사했다.
- 상점·보상에서 모든 창 크기에 실제 카드 보기를 적용했다. 본문 폭·높이 때문에 글자 목록만 보이던 20개 조건이 복구됐다. 목록의 카드 ID 896개가 소유 인스턴스와 일치했다. 예전 0장 검사는 기준 커밋에서 유지했고 새 조건에서는 **28장 모두**와 키보드·터치·선택·비용·확정을 검사한다. 구형 183개 동사 해석 검사와 최신 199개 검사를 분리했다.
- 룬 교체 취소·최대 강화·제한된 후보·다시 열기·빠른 탭과 실패 후 재시도를 검사했다. 추가로 Chromium 390×844 지정 3전 보상에서 `.reward-ink`에만 2D 컨텍스트를 반환하지 않도록 했다. 연출 가림막과 사전 명령 0개, 첫 탭 후 룬 1회 수령과 SHOP을 확인했다.
- 13개 보스의 재생 기록에서 공격 직전 27개 장면을 불러와 실제 공격 버튼으로 처리했다. 공격당 접촉 1회, 전체 394개 점수 이벤트 모두 정산과 일치했다. 별도 지정 상태 1·2배속 12건은 24장, 부분점수, 0점, 방어와 처치를 포함해 모두 종료됐다. 효과 축소 및 반복 진입 10회 후 남은 연출은 없었다. 연마음은 효과음 버스의 출력 신호로 확인했다.
- 빠른 회수 직후 탭에서 첫 실행 139/140이었다. 1920×1080의 18번째 동작이 RETURN_CARD 대신 SWAP_CARDS로 처리됐다. 입력 코드나 허용 시간을 바꾸지 않고 7개 화면 전체를 재실행해 140/140을 확인했다. 맨 앞·중간·끝 삽입 직후 탭 21/21과 추가 조작도 통과했다. 첫 실패 원인은 특정하지 못해 간헐적인 입력 차이는 잔여 위험이다.

## 분석 성능

동일한 프로세스에서 5개 입력별로 미리 스냅샷을 구성하고 구·신 정책의 순서를 번갈아 실행했다. 10회 준비 후 각 100회씩 측정했다. 단위는 ms, 각 셀은 p50 / p95 / 최댓값이다.

| 문장 | 기준판 | 수정판 |
|---|---:|---:|
| 단문 | 0.494 / 1.357 / 9.798 | 0.669 / 2.724 / 3.318 |
| 다품사 | 5.471 / 11.839 / 19.119 | 6.320 / 12.208 / 34.011 |
| 중첩 | 2.423 / 5.726 / 9.781 | 2.917 / 5.839 / 10.156 |
| 오류 | 3.432 / 8.280 / 20.280 | 4.055 / 8.302 / 39.176 |
| 24장 | 7.529 / 13.265 / 22.898 | 7.718 / 13.994 / 20.900 |

버전마다 500회 모두 기대한 FULL 또는 MINOR로 완료했고 분석 한도 초과·예외는 0건이다. 모든 중앙값이 늘었다. 가장 큰 중앙값 증가는 다품사 0.849ms였다. 추가 해석 후보와 역할·귀속 대조를 하는 경로를 저사양 기기에서 우선 점검할 필요가 있다. 다른 검사도 돌고 있던 Windows 호스트이므로 최댓값을 분석기만의 비용으로 단정할 수 없다.

## 실행과 한계

| 최종 검사 | 실제 결과 |
|---|---|
| 동봉 after / compare | 둘 다 종료 0. 버전·저장·회귀를 포함한 23개 묶음 미달 0 |
| npm test | 3216/3216, 실패·취소·건너뜀·보류 0. 종료 0 |
| npm run validate:data | 4705건 통과. 종료 0 |
| npm run build | Vite 8.3.2, 모듈 325개. 종료 0. 압축 후 500 kB 초과 청크 경고가 남았다 |
| git diff --check | 종료 0. 작업 트리의 LF/CRLF 안내만 확인 |
| 기준판의 과거 보고서 명령 | 문법 83/83, classroom244 217/217. 수정판에서는 전체 npm test에 포함 |
| 브라우저 | 첫 보상, 턴 저장, 패배, 점수, 상점, 튜토리얼, 개인정보, 선택창, 연마 및 관련 단위 검사 10/10 |

개발 중 집중 검사 621건 중 5건이 실패했다. 목적어 없는 see의 의문사 부정사 결합 두 건, 접속사 없이 두 절을 이어 쓴 경우, look의 허용되지 않은 전치사 잔류, 구 문형표와 새 정책의 차이였다. 관련 문형을 다시 대조하고 기존 정책의 검사도 유지했다. 최종 전체 검사에는 이 항목과 수일치 오류의 룬 귀속 회귀검사가 포함된다.

재현 명령은 다음과 같다. `../beta0915-base`는 기준 커밋의 별도 작업 트리다. `../beta0915-spec`은 동봉 ZIP의 압축을 푼 경로다. `release/before`는 먼저 실행한 `pair/before`의 변경 없는 복사본이다. 실행기는 이미 존재하는 결과를 덮어쓰지 않으므로 처음 재현할 때는 빈 결과 디렉터리를 정해 전후 두 명령에 동일하게 지정한다.

```sh
npm ci
python -X utf8 ../beta0915-spec/check.py integrity
python -X utf8 ../beta0915-spec/check.py baseline
# 기준판의 별도 작업 트리에서
python -X utf8 ../beta0915-spec/check.py before --regress --screens --out ../beta0915-spec/pair
# 수정판에서
python -X utf8 ../beta0915-spec/check.py after --screens --out ../beta0915-spec/release
python -X utf8 ../beta0915-spec/check.py compare --out ../beta0915-spec/release
node tests/beta0915-perf.mjs ../beta0915-base .
node tests/beta0915-legacy.mjs ../beta0915-base ../beta0915-spec/QA/flow .local-validation/beta0915/battles
node tests/beta0911-save-replay.mjs ../beta0911-base .local-validation/beta0911-decks/base
node tests/beta0913-restore-browser.mjs ../beta0913-base ../beta0912-base ../beta0915-base
node tests/beta0915-service-browser.mjs
node tests/beta0915-credit-browser.mjs
node tests/beta0912-finale-browser.mjs . after .local-validation/beta0915/battles .local-validation/beta0915/fx 3 7 12 17 22 27 32 37 42 47 48 49 50
# 로컬 Vite 주소를 SB_BASE_URL에 지정하는 검사 포함
node tests/beta0910-input-browser.mjs
node tests/beta0912-reward-browser.mjs --controls
node tests/beta0912-cycles.mjs
node tests/beta0912-battle.mjs --speeds 1,2 --loops 1 --out .local-validation/beta0915/impact
npm test
npm run validate:data
npm run build
git diff --check
```

`baseline`과 `before`는 개선 전 미달을 출력하며 종료 1이다. 무결성 검사는 종료 0이다. 과거 검사기는 `HISTORY/f219a92/QA`를 작업 트리 밖에 각각 복사한 후 두 버전에서 해당 사본의 `run.mjs`와 `verify.py`로 재현했다. 마지막 룬 수정 뒤 이전 사본의 `credit/battle.mjs --verify`도 별도로 실행했다. 0.9.10~0.9.12 호환성 검사는 해당 버전의 원본 작업 트리와 기존 입력 자료가 필요하다. 테스트용 저장본·전체 원정 입력·원본 로그는 PR에 포함하지 않았다.

운영 Firebase·공용 순위 제출·학생 프로필·병합·배포는 실행하지 않았다. 브라우저 검사는 Windows Chromium의 PC 창과 태블릿·휴대폰 크기, 모의 터치로 진행했다. **NOT RUN**은 iOS Safari·Android 실기기, 설치형 앱과 실제 노치·안전영역, 스피커 청취, OS 클립보드 공유다. 검수기는 복사 직전 전달값을 읽었다. 배포 전 실제 수업 기기의 좁은 화면에서 필터·회전·확정과 효과음을 확인하는 것이 좋다.
