# Syntax Atlas 0.9.12 베타 검증 보고서

기준은 `origin/main`의 `791ee357744bae9608cfc43d30af26014d52cea1`(PR #91), 구현은 `c00310505f2d4a0c4684d5bf230326aa4a5fdfec`이다. 내부 패키지 버전은 `0.90.12`, 사용자 표기는 `0.9.12 베타`다. 브랜치는 `codex/v0.9.12-sentence-impact`다.

## 검사 요약

| 최종 명령 | 결과 |
|---|---|
| [npm test](logs/test.log) | 종료 0, **3,172 통과**, 실패·취소·건너뜀·보류 0 |
| [npm run validate:data](logs/validate.log) | 종료 0, **4,705개 검사 통과** |
| [npm run build](logs/build.log) | 종료 0, Vite 2.79초. 프로덕션의 샘플 50개 확인. 500kB 초과 청크 경고가 남음 |
| [동봉 검사](logs/verified.json) | 2,114건 일치. 저장소 문법 7건과 동봉 터치 36회는 별도 집계 |
| [59개 인수 조건](acceptance.csv) | **54 PASS · 1 조건부 · 3 부분 · 1 NOT RUN** |

브라우저 자동화와 지정 상태 재현 결과다. 실기기 및 학생 관찰 결과를 포함하지 않는다. 전체 검사 이후에는 브라우저 검사기 2건과 기록만 보완했다. 해당 검사기를 직접 다시 실행했다.

- **R01 조건부.** 촬영하지 않은 8화면 24건의 개봉은 477.9~495.1ms였다. 첫 녹화에서 5건 중 3건이 시각 목표인 500ms를 넘었다. 입력 허용 시점은 481ms 이내다. 공개 중에는 첫 동작으로 공개를 끝낼 수 있다.
- **A03·A04 부분.** 통신·디코드 실패와 키보드·동작 줄이기·1.25배 환경은 검사했다. 이전 설치 앱 캐시와 실제 스크린리더는 NOT RUN이다.
- **A05 부분.** 18개 공격 시간 목표를 모두 지켰다. 음향과 화면의 차이는 중앙값 기준을 통과했고 95백분위가 목표를 4.6ms 초과했다.
- **A07 NOT RUN.** 학교 패드와 스마트폰 직접 터치, 홈 바, 진동, 각 기기의 실제 스피커·이어폰 출력과 학생 관찰은 미실시다. 공개 전 실제 사용 환경의 청취와 입력 확인이 남았다.

## 플레이에서 바뀐 점

- **첫 상점.** 입장 직후 무료로 받을 카드와 완전히 겹치는 상품만 같은 등급·역할·가격의 대안으로 바꾼다. 구매가 대표 동사나 선택권을 바꾸면 차이를 먼저 설명한다. 구매한 칸, 도움말, 페이지와 초점을 유지한다. 스크롤을 내려도 승급 표시가 저장과 나가기를 덮지 않도록 했다.
- **개봉과 획득.** 실제 순서대로 뒷면을 펼쳐 앞면을 드러낸다. 공개 중 시작한 입력은 공개만 마치고 다음 독립 입력으로 고를 수 있다. 카드·룬·서비스 결과와 골드를 따로 표현한다. 선택 취소, 이미 열린 보상 복원, 효과 생략으로 지급을 반복하지 않는다.
- **문장과 전투.** 전체 FULL 판정에 실제 완성 보너스가 붙으면 옥빛 선과 별빛, 잠금음이 한 번 나온다. 4형식의 받는 사람과 물건은 서로 다른 묶음으로 반응한다. 응축은 위력, 본체 반동은 실피해, 격파 시 외곽 잔광은 초과 위력에 연결했다. HP 1에서 멈춘 원인과 실제로 바뀐 보스 장치를 구분했다. 48·49전은 전환하고 50전에서만 최종 소멸한다.
- **룬.** 전투 보상, 상점 매물, 직접 강화의 공통 영수증이 실제 인스턴스·레벨·결제액과 일치할 때 한 번만 승급한다. 27종의 원화와 문양, 바뀐 수치, 최대 레벨의 두 번째 파동을 확인했다.
- **소리와 입력.** 제공된 50개 WAV의 시작 보정을 적용했다. 36개 디코드 캐시와 동시 샘플 6개 한도, 기존 SFX 버스와 대체 합성 경로를 사용한다. 터치가 끝난 뒤에는 이전 조작 대상을 약하게 참조해 호환 클릭을 구별한다.

## 구현 경계

| 파일군 | 역할 |
|---|---|
| `src/game/entryPreview.js`, `shop*.js`, `runController.js`, `skyShopValidation.js`, 지역별 보충 모듈 | 활성 덱과 후보 1장을 가정한 경우의 입장 결과를 읽기 전용으로 비교. 기존 추첨 위치에서 후보만 제한 |
| `src/main.js`, `src/ui/progression.js`, `rewardMotion.*`, `atlasFx.js`, `viewport.js`, `inputGuard.js` | 공개·획득·재진입·포인터 수명과 보상 입력 관리 |
| `src/ui/shop*.js`, `shopFeedback.css`, `transactionFeedback.js`, `runeReceipt.js`, `runePromotion.js` | 상점 위치 복구, 실제 차액 및 조건별 레벨 변화 표시 |
| `src/engine/presentation.js`, `impactProfile.js`, `src/ui/score*.js`, `sentenceCelebration.js`, `boss*.js`, `combatImpact.js`, `monsterArt.js`, `runeFX.js`, `cardMovement.js` | 확정된 사건과 영수증에 시각·음향 반응 연결 |
| `src/services/audio.js`, `cueBank.js`, `public/assets/sfx/beta0912` | 장면별 준비·예약·취소·대체. 결제, 지급, 피해 계산을 호출하지 않음 |
| `src/appVersion.js`, 패키지 파일, `src/engine/verdict.js`, 검사 도우미 | 앱 표기와 이전 판정 정보의 버전 유지. 과거 아카이브 생성 시 당시 존재하지 않았던 새 설정만 제외 |

`grading.0911.v1`, `balance.099.v1`, 문법·점수·룬 성능·가격·난이도·랭킹은 유지했다. 새 게임 설정에만 `shopStockPolicy=shop.entry-aware.v1`을 넣었다. 기존 원정에 표시가 없으면 이전 후보 풀을 쓴다. 열린 상점·거래·획득 카드를 다시 만들지 않는다. 장식은 효과 설정으로 생략할 수 있고, 음원이 없으면 합성 또는 무음으로 진행한다. 저장 초기화는 필요 없다.

## 증거와 재현

- [59개 조건별 판정](acceptance.csv) · [입장·양 난이도 50전·저장](FLOW.md) · [보상과 튜토리얼](REWARD.md) · [상점 및 룬 승급](SHOP.md)
- [상점 8화면 비교](shop/service.jpg) · [구매 및 승급 단계](shop/stages.jpg) · [짧은 가로 화면 이전](rewards/before/844-b3.png) · [수정](rewards/after/844-b3.png)
- 검사는 Windows, Node 24.19.0, Chromium 134.0.6998.35에서 수행했다. 기준판은 별도 워크트리에서 의존성을 설치했다. 로컬 검사에서 공용 전송을 끄고 생성 프로필을 사용했다. 운영 설정 변경, 원격 점수 등록, 자동 병합 및 배포는 하지 않았다.
- `review-28`의 45명령으로 [기준](logs/entry-before.json)과 [후보](logs/entry-after.json)를 비교했다. 이전에는 for를 사도 미구매와 같은 29장에 6골드만 적었다. 이번에는 미구매 29장·24골드, 대체 매물 food 구매 후 30장·18골드다.
- `school-7`의 네 자동 원정에서 기준과 후보 모두 50전 격파, 보상 47회, 상점 6회, 마지막 덱 39장이다. 난이도 1은 공격 73회·룬 149건·263골드, 2는 75회·155건·258골드였다. 실물 덱과 드로우, HP, RNG는 게임이 정했다. 선행 해금 프로필과 자동 조종 전략은 [진행 보고서](FLOW.md)에 기재했다. 학생 승률을 추정하지 않는다.
- 실제 브라우저 UI를 처음부터 진행한 범위는 390×844 튜토리얼에서 첫 상점·항구까지다. 50전 연속 UI 완주는 NOT RUN이다. [보스별 브라우저 기록](finale/after-mechanics.json)은 자동 원정 체크포인트에서 제출했다. [동굴](logs/dust.jsonl)과 아래 6가지 공격은 별도 지정 상태다.


## 녹화 자료

[항구 전투 이전 화면](attacks/before.jpg) · [이후 화면](attacks/after.jpg) · [모든 클립의 영상·음성 디코드 결과](logs/tracks.json)

FFmpeg로 31개 파일에서 영상 3,430프레임과 음성 트랙을 디코딩했다. 두 버전 모두 0점 클립은 공격 타격음이 없어 무음이다. 전투·개봉·상점의 비교 영상은 CDP 프레임 시각과 게임 출력 녹음을 결합해 저장했다. 영상의 프레임 수는 인코더가 보간 없이 반복한 프레임도 포함한다.

각 링크는 브라우저에 표시된 게임과 같은 재생의 Web Audio 출력을 담은 WebM이다. 화면 조작에서 시작한 실제 공격 명령을 실행했다. 촬영용 문장과 상태는 `tests/beta0912-battle.mjs`에서 실물 사본으로 조합했다. 예를 들어 보호와 격파를 구분하기 위해 설원에서 HP 1과 20을 지정했다. 다른 표의 50전 원정에는 이 지정을 사용하지 않았다.

| 사건 | 0.9.11 | 0.9.12 |
|---|---|---|
| 일반·희귀·혼합 카드, 첫 룬, 보스 보상 | [개봉](rewards/before/presentation.webm) | [개봉](rewards/after/presentation.webm) |
| 항구 5장, 장막 해제 | [이전](attacks/before/harbor.webm) | [이후](attacks/after/harbor.webm) |
| 24장, 위력 177,735·실피해 75 | [이전](attacks/before/long.webm) | [이후](attacks/after/long.webm) |
| 부분 인정, 위력 65 | [이전](attacks/before/partial.webm) | [이후](attacks/after/partial.webm) |
| 문법 0점 | [이전](attacks/before/zero.webm) | [이후](attacks/after/zero.webm) |
| HP 1에서 핵 2개 파괴·실피해 0 | [이전](attacks/before/ice.webm) | [이후](attacks/after/ice.webm) |
| 마지막 핵 2개 파괴 후 격파 | [이전](attacks/before/boss.webm) | [이후](attacks/after/boss.webm) |
| 보유 토파즈 보스 보상 | [이전](shop/before-topaz.webm) | [이후](shop/after-topaz.webm) |
| 비취 직접 강화·매물 강화 | [이전](shop/before-both.webm) | [이후](shop/after-both.webm) · [27종](shop/27-motifs.webm) |
| 마지막 원정 세 페이즈 | [48](finale/before-48.webm) · [49](finale/before-49.webm) · [50](finale/before-50.webm) | [48](finale/after-48.webm) · [49](finale/after-49.webm) · [50](finale/after-50.webm) |

- 항구의 문장 *I give you a book.*에서 단어 65 → 문장 95 → 주절 209 → 토파즈 355 → 다이아몬드 639 → 지역 798을 측정했다. 영수증은 실피해 620과 초과 178이다. 공격의 사용자가 보는 수치는 실제 이벤트에서 가져왔다.
- 시안의 컷과 암전, 임의 선택 대기는 넣지 않았다. 기기 크기에 맞춰 원래 카드 비율과 판독 가능한 텍스트를 유지한다. 보상 타점은 기준 영상의 시작 260ms를 제외한 공개 시각 기준이다. 승급 시 작은 화면에서는 액션 위쪽에서 모션을 줄인다.
- [최종전 영수증](finale/after.json)에는 접촉이 전투마다 1회이고 기록과 상태가 일치한다. 48·49전에서 `phase` 레이어를 확인했고 50전에서만 소멸음과 완주 상태를 확인했다.
- Chromium의 녹화 비용으로 중간 그림이 빠지는 경우가 있다. 영상은 사건의 위치·문구·소리를 함께 확인하는 자료이며, 소요 시간과 동기는 별도로 캡처를 끄고 측정했다. 대표 항구 클립의 게임 믹스는 직접 비교 청취했다. 실제 스피커에서 나는 시점은 측정하지 못했다.

## 회귀검사와 수정 이력

| 실행 | 결과 |
|---|---|
| 동봉 `qa/verify.py`, `qa/audio-test.mjs`, `tools/render-source.mjs`, `qa/review-test.cjs` | 패키지 무결성·음원과 시안 검수. HTML의 로컬 영상 코덱 한계로 별도 디코딩한 기준 MP4 화면과 음향도 확인했다. 개별 WAV 50개를 사용했다. `Original_SFX_mix.wav`는 리듬 비교용으로만 청취했다. |
| `node ../beta0912-spec/qa/controls/check-all.mjs . .local-validation/beta0912/verified-controls` | [최종](logs/verified.json) 종료 0. 190+100+1,372+432+20=2,114회, 불일치·오류·보류 0. [기준](logs/before-summary.json)과 [초기 후보](logs/initial-summary.json)의 문법·룬 계획도 모두 일치했다. |
| `node --test tests/beta0911-grammar.test.js` | 기준·후보 모두 7/7. 학생 예문이나 문자열을 제품에서 분기하지 않았다. |
| 동봉 검사기의 `--touch` | 첫 실행은 양쪽 모두 Vite 첫 탐색 6.5초 초과, 종료 1로 결과 0건이었다. 사본에 페이지 탐색 대기만 180초로 분리한 뒤 [기준](logs/touch-base.log)·[후보](logs/touch-new.log) 각 36/36. 입력 판정과 조작 시간 제한을 그대로 두었다. |
| `node tests/beta0910-input-browser.mjs` | [7화면 재검사](logs/input-final.log) 빠른 끌기 직후 탭 140/140 및 추가 조작 통과. 최초 동시 부하 시 1920×1080에서 6/20이 맞교환 후 추가로 기록되어 실패했다. 별도 재실행 20/20, 최종 7화면 모두 20/20. 맞교환 대기 기준은 건드리지 않았다. |
| `node tests/beta0910-fx-browser.mjs` | [7개 장면](logs/fx.log) 일반·고점·감소 모션과 무음·배속 통과. |
| `node tests/beta0912-audio.mjs` | [환경과 믹스](logs/mixer.log) 개별 50회 다운로드, 50개 디코딩, 상한 36개. 음소거·음량 0·페이지 종료·숨김·취소 시 예약 0개. 통신 거부와 손상 파일에 합성 대체, 복구 때 재생 0. 실제 믹서 오프라인 합산 스테레오 −7.47dBFS, 모노 −7.62dBFS, 클리핑 0. |
| `node --test tests/device-input.test.js tests/beta0912-impact.test.js tests/beta0912-receipt.test.js tests/beta0912-entry.test.js` | 24/24. 위력 경계 6개와 ±1, 실피해·초과·HP 보호·코어 수, 취소와 중복 처리, 과거·신규 매물 분기. |
| `node --test tests/v051-legacy.test.js tests/v08-legacy.test.js tests/beta099-progression.test.js tests/beta0912-entry.test.js` | 26/26. 동결된 구버전 원본과 해시를 수정하지 않았다. |

처음 전체 검사에서는 3,171건 중 9건 실패했다. 경제 정책 교체와 매물 정책을 분리한 후 6건을 해결했다. 다음 실행의 3,172건 중 3건은 과거 버전 시작 상태를 만드는 도우미가 이번에 추가된 `shopStockPolicy`를 남겨 0.5 및 0.7 시절 설정과 해시가 달라졌기 때문이다. `freezePreBeta`의 입력에서 당시 없던 필드만 제거했다. 실제 구 저장을 수정하거나 비교를 생략하지 않았다.

초기 브라우저 검증에서는 튜토리얼 점수 표시 변수, 승급음 선로딩 누락, 세로 상점 높이, 완성선과 소리의 기준 시점, 화면 밖 입자 출발점, 음소거 해제 시 준비 누락을 수정했다. 검사 코드에서도 빙정 공급이 유지되지 않는 지정 상태, 잘못 가정한 공개 반환 형식, 남겨 둔 모달, 전투마다 누락한 음원 준비, 서로 다른 실행의 임시 카드 UUID 비교를 고쳤다. 실제 사본의 전투 번호·일련번호, 계산 순서와 수치는 그대로 비교한다.


## 공격 시간과 소리

공격이 끝나고 다시 입력할 수 있는 시간의 중앙값이다. 장면별 측정 7회에 예열 2회는 넣지 않았다.

| 장면 | 0.9.11 ms | 0.9.12 ms | 차이 ms |
|---|---:|---:|---:|
| 항구 5장 1배속 | 5,239.7 | 5,240.7 | +1.0 |
| 24장 장문 2배속 | 8,147.5 | 7,964.3 | −183.2 |
| 부분 인정 1배속 | 4,222.1 | 3,979.9 | −242.2 |
| 문법 0점 1배속 | 1,505.5 | 1,508.5 | +3.0 |
| 빙결핵 보호 2배속 | 2,450.0 | 2,412.8 | −37.2 |
| 보스 격파 1배속 | 5,066.3 | 5,086.9 | +20.6 |

| 측정 항목 | 0.9.11 | 0.9.12 |
|---|---:|---:|
| 화면·음향 시차 1,911회 중앙값 | 28.0ms | 24.6ms |
| 95백분위 | 85.8ms | **74.6ms** |
| 최대 | 1,177.2ms | 208.9ms |
| 50ms 이상 작업 수 | 1,410 | 657 |
| 가장 긴 작업 | 1,759ms | 781ms |

목표는 중앙 35ms, 95백분위 70ms 이내다. 긴 차이는 첫 단어와 룬 비행 도착 구간에서 나타났다. 완성선 닫힘을 제외한 1,827회는 오디오 호출과 예약 앵커의 시차가 중앙 0.2ms, 95백분위 10.37ms였다. 호출, 예약, 실제 화면에 그릴 기회는 각각 별개다. 시작 시 화면 갱신 비용과 룬의 도착 예정 시각 이후 프레임이 늦는 구간을 우선 추적할 필요가 있다. 이 표만으로 실제 기기 디코더나 출력 지연을 확정할 수 없다.

### 조작과 수명

- [추가 보상 검사](logs/guard-reward.log)는 터치·키 반복·스크롤·창 복귀·효과 설정을 같은 판정으로 다시 확인했다. [동시 안내](logs/overlap.log)는 390×844에서 2전 보상과 아직 확인하지 않은 시작 덱, 저장 힌트를 겹친 지정 상태다. 먼저 덱을 확인한 뒤 첫 룬과 저장 안내가 표시됐다. 열린 대화상자는 최대 하나였고 실제 선택 1회에 룬 1개만 추가됐다. 통상 플레이 시 저장 힌트는 1전에서만 나온다.
- [확대 화면](logs/zoom.log)은 1093×614, 1536×864에서 1.25배에 해당하는 화면 설정으로 보상 6건을 확인했다. 버튼 18개의 높이는 44px였다. [동봉 터치 재검사](logs/touch-verified.log)는 결과 불일치 0건이다.
- [10회 반복](logs/cycles.log)은 CPU 2배 지연, DPR 2, 390×844와 844×390을 교대했다. 2·8·10회째 리스너 180개, DOM 노드 567개로 동일했다. 각 회 종료 후 남은 연출과 음성은 0개였다. 이전 검사에서 빈 배경을 탭해도 마지막 공격 버튼에 연결된 브라우저 참조가 1개 남았다. 다음 상점을 표시하고 사전 버튼을 실제 터치한 뒤 모든 이전 화면이 수집됐고 이전 화면 0개 단언을 통과했다.

### 측정 방법과 한계

[전체 시간표](timing.md) · [회차별 표](measurements.csv) · [모든 사건과 프레임 원시값](attacks.jsonl) · [음향 비교](logs/av.json)

1. Windows의 동일 Chromium에서 1366×768, 같은 시드와 지정 문장으로 실행했다. 준비된 화면에서 실제 공격 버튼을 눌렀다. 6개 장면 × 3개 배속 × (예열 2회 + 측정 7회)로 기준·후보 각각 162회를 기록했다. 예열 포함 324회 전부 서버 응답에 의존하지 않는다.
2. `ready`는 제출 명령 직전부터 컨트롤러에 다음 명령을 보낼 수 있는 시점이다. `reward`와 `interactive`는 보상 렌더링 진입과 첫 번째 가시 버튼을 확인한 시점이다. 전부 실물 버튼을 눌러 보상을 골랐다는 뜻은 아니다. 개봉 중 첫 입력, 실제 연속 선택은 보상 검사에 따로 있다. 0점에는 유효 타격음이 없고 값이 없는 칸은 빈칸이다.
3. 공격 중 원정 상태 불변, 중복 제출과 중복 종료 명령 거부, 점수 사건 순서·값, 계획 시간, 피해·초과·핵·격파의 동등성을 검사했다. 독립 실행 간 임시 빙정 ID를 대조할 때는 무작위 원정 UUID 부분만 제외했다. 원시값에는 원본이 있다.
4. 한 오디오 컨텍스트에서 실제 등록된 샘플 앵커 또는 합성음 시작을 사용했다. 표시 시각은 DOM 갱신 후 첫 `requestAnimationFrame` 콜백이다. 완성음의 경우 선 애니메이션의 실제 재생 시계로 닫힘 시점을 계산해 대조했다. 프레임 콜백에는 레이아웃 처리와 다음 프레임 대기가 포함된다. 실물 패널의 광자와 스피커 출력을 계측하지 않았다. `logs/av.json`은 화면 프록시와 별도로 소리 메서드 호출 시각 대비 예약 오차도 구분한다.
5. 여러 브라우저와 빌드 검사를 함께 돌리던 초기 항구 1배속 6번째 공격에서 watchdog이 작동했다. 제출부터 9,497.4ms, 위력 798, 피해 620, 잔류 노드·음성 0이었다. [중단 그룹](overload.jsonl)을 보존하고 해당 조건은 예열부터 다시 실행했다. [중간 집계](initial-timing.md)와 [중간 원시값](initial-attacks.jsonl)에서 설원 2배속 두 조건이 허용 증가폭을 넘었다. 최종 비교는 촬영과 분리해 후보 162회를 전부 새로 측정했다. 두 측정 모두 로컬 CPU를 사용하는 다른 자동 검사가 있었으며 동시 부하량까지 같지는 않았다.
6. CDP 힙 경로에서 입력 가드의 종료 포인터 목록이 버튼을 통해 이전 전투 전체를 붙잡는 것을 확인했다. 같은 판별에 약한 대상 집합을 사용하도록 바꿨다. 검사기가 들고 있던 이전 화면과 결과 콜백도 해제했다. 브라우저 자체의 마지막 터치 대상은 다음 실제 빈 곳 탭으로 바꾼 후 GC를 요청했다. 원문 힙은 로컬에만 있고 개인 환경 정보가 포함될 수 있어 PR에는 넣지 않았다.

### 주요 실행 명령

아래 명령은 저장소 루트에서 실행한다. `../beta0912-base`는 기준 커밋, `../beta0912-spec`은 제공된 패키지다. 상세 진행·브라우저 명령은 각 주제별 보고서에도 있다. Vite 개발 서버를 따로 사용하는 검사에서는 `SB_BASE_URL`을 해당 로컬 URL로 설정한다.

```powershell
$env:VITE_HALL_FIRESTORE_ENABLED = 'false'
node ../beta0912-spec/qa/controls/check-all.mjs . .local-validation/beta0912/verified-controls
node --test tests/beta0911-grammar.test.js
node tests/beta0912-battle.mjs --root ../beta0912-base --name before-fx --scenes boss,ice,harbor,zero,partial,long
node tests/beta0912-battle.mjs --name final-fx --scenes boss,ice,harbor,zero,partial,long
$env:SB_CANDIDATE = 'final-fx'
node tests/beta0912-metrics.mjs .local-validation/beta0912 docs/beta0912 c0031050
node tests/beta0912-battle.mjs --film --out .local-validation/beta0912/captures
node tests/beta0912-cycles.mjs
node tests/beta0912-audio.mjs
node tests/beta0912-reward-browser.mjs --controls
node tests/beta0912-reward-browser.mjs --overlap
node tests/beta0912-shop-resume.mjs
node tests/beta0912-finale-browser.mjs . after .local-validation/beta0912/flow/base docs/beta0912/finale
npm test
npm run validate:data
npm run build
git diff --check
```
