# v0.19.0 어휘 확장 · 실제 구현 보고

2026-12-10. 기준: `YEOMT/SyntaxAtlas`의 작업 시작 최신 `main@ddb0162c861df91339582bb041295378f873369f` (v0.18.6, PR #55 병합). 시작 작업 트리는 깨끗했고 이 main에서 `codex/v0.19.0-vocabulary-pools`를 생성했다. 과거 ZIP으로 소스를 교체하지 않았다.

앱은 **0.19.0**이다. 새 원정만 `vocabulary.0.19.0`과 language/generator **0.19.0**을 선택한다. game/save/campaign **0.14.0**, 기존 `word-polish.0.18.5`·playFeedbackPolicy·50전투 경계는 유지한다. main 병합·Pages 설정·공개 배포·Firebase 연결 변경은 하지 않았다.

## 변경과 파일

| 파일/그룹 | 목적 |
|---|---|
| `src/data/language/vocabulary019.js` | 구 레지스트리의 복제에 신규 47장, 보조 동사 3개, 밴드 11종 이동, 공급 제외·희귀도·활용형·Sense/Frame 등록 |
| `src/data/vocabularyPolicy.js`, `src/contracts.js`, `src/data/language/index.js` | 새 원정 어휘 정책과 과거 언어 분리, snapshot/receipt의 원래 정책 유지 |
| `src/engine/grammar/parser.js` | 새 정책에서 바로 다음 단어 honest의 an 처리. 기존 additive too/hard 등 정책 분기에 새 버전 연결. 정답 문장 하드코딩 없음 |
| `src/engine/scoring.js`, `punctuation.js`, `learningRecords.js`, `meaning.js` | 기존 분사구문·쉼표 수치 보존, 새 어휘의 실제 선택 역할/뜻/학습기록 연결 |
| `src/game/deck.js`, `runController.js`, `guidedTutorial.js` | 28장·품사·고정 동사 구조를 유지한 새 공급 풀, 원정 생성 시 정책 고정, 튜토리얼 보관 덱 복원 |
| `src/game/rewards.js`, `shop.js`, `operations.js`와 지역 지급/임시 카드/보스/검증 호출부 | 원정 버전만 넘기던 지점에 원정의 어휘 정책도 전달. 가격·보상 슬롯·운영·룬·보스 규칙은 기존 함수 사용 |
| `src/services/localStore.js`, `clearLeaderboard.js` | 새 정책·manifest·언어·생성기 정합성 검사, 로컬 최고 공격 snapshot의 어휘 정책 보존. 공용 랭킹 정렬·Firestore 규칙/연결은 변경 없음 |
| `src/ui/models.js`, `combat.js`, `overlays.js`, `progression.js`, `shop.js`, `bossGuideModel.js`, `transactionFeedback.js` | 사전·형태·카드·거래 표시가 원정의 레지스트리를 읽도록 연결 |
| `src/ui/cards.js`, `cardRefinement0185.css` | 실제 캡처에서 확인한 PC 다품사 긴 단어와 상세 버튼 겹침만 보정. 버튼을 기존 하단 정보 영역으로 옮기며 카드 크기·글꼴·프레임·품사색 유지 |
| `src/appVersion.js`, `package.json`, `package-lock.json` | 앱/패키지 버전만 0.19.0. 의존성 변경 없음 |
| `tests/vocabulary019-*.test.js`, `tests/vocabulary019-browser.mjs`, `tests/fixtures/vocabulary019-qa.json` | 실제 신규 데이터·120문장·카드 명령·룬·시드·공급·저장·브라우저 검사 |
| `tests/helpers/legacy-0186-controller.js` 및 기존 역사적 fixture/관련 검사 | 과거 검사가 최신 생성기의 새 카드를 잘못 사용하지 않게 당시 덱/언어 정책 고정. 기존 판정·점수 assertion 유지 |
| `tools/validate-data.js`, README/CHANGELOG/인계/구조 문서, `spec/v0.19.0/` | 현재 검증 대상 레지스트리·문서·원본 구현 계약 보존 |

세부 diff는 이 브랜치와 기준 main의 비교를 따른다. public 에셋·음악·몬스터·Firebase 설정·워크플로는 변경하지 않았다. 원본 명세와 QA JSON은 그대로 보존했으며 QA 파일을 production에서 읽지 않는다.

## 어휘 · 문형

[전체 검수표](VOCABULARY_0.19.0_LANGUAGE_REVIEW.md)에 47종의 뜻/밴드/활용형/희귀도, 재분류 11종, 다품사 13종과 4·5형식 전후 목록을 모두 기록했다.

- **명사 16**: family, money, habit, dream, goal, chance, effort, skill, courage, freedom, attitude, duty, purpose, justice, solution, patience.
- **동사 12**: buy, meet, teach, bring, lend, invite, accept, admire, reject, reduce, achieve, expect.
- **형용사 13**: nice, clean, bright, honest, brave, healthy, careful, simple, valid, stable, equal, logical, sincere.
- **부사 6**: again, soon, easily, deeply, firmly, widely.
- **재분류**: story/gift → 초급; create/improve/develop/change/protect/culture/decision/result/method → 중급. bring·soon 중급, teach 초급.
- **신규 공급 제외**: information, technology, environment, interesting. 기존 look/room 제외 유지. 정의와 구원정 실물 카드는 삭제하지 않는다.
- **다품사 13종 고급 이상**: help, work, change, plan, answer, watch, show, hard, fast, well, clean, dream, picture. clean은 형·동, dream/picture는 명·동. dream의 과거/p.p.는 dreamed이며 ID를 각각 보존한다. like는 동사 전용이며 love는 추가하지 않았다.
- **4형식 5→9종**: 기존 give/make/send/show/write + buy/teach/bring/lend.
- **5형식 계열 13→16종**: 기존 allow/feel/find/have/help/keep/like/make/need/notice/see/want/watch + teach/invite/expect. 동사별 보어 허용 범위는 다르다.

WORD 정의는 162→209, 전체 어휘 222, 형태 591이다. 기존 비활성 recently 등은 그대로여서 runtime 어휘는 221, 활성 형태는 590이다. 카드 희귀도 변화가 기존 희귀도 점수 함수에 반영되는 것은 의도된 결과이며 배율·연마 계수는 바꾸지 않았다.

## 실제 실행 결과

Node **24.19.0**, npm **11.17.0**, 기존 Playwright **1.51.1** Chromium. 다음은 이번 작업에서 직접 실행한 결과다. [명령·종료 코드·로그 해시](evidence-0.19.0/commands.json). 원본 로그는 `.local-validation/v0190/`에 로컬 보존했다.

| 명령 | 결과 | 실제 근거 |
|---|---|---|
| `npm.cmd test` | **PASS / 0** | 2,327 PASS, 0 FAIL, 0 SKIP. 기존 전체 검사와 신규 검사 포함 |
| `npm.cmd run validate:data` | **PASS / 0** | 4,705 checks, 참조/중복/형태/문형 등록 검사 |
| `npm.cmd run build` | **PASS / 0** | 241 modules, production 산출물 생성. 500kB 초과 chunk 경고는 남음 |
| `node tests/vocabulary019-browser.mjs` | **PASS / 0** | 15개 검사, 4개 viewport, 실제 공격 4회, 실제 IndexedDB 왕복 2회 |
| `node tests/immersive-tutorial017-browser.mjs` | **PASS / 0** | 기존 필수 실습 3개 viewport 완료, 54 checks |

브라우저 환경 변수는 `SB_BASE_URL=http://127.0.0.1:5162/`, `PLAYWRIGHT_BROWSERS_PATH`는 기존 로컬 브라우저 폴더다. Vite 개발 서버의 실제 UI/Controller/표시 모듈을 사용했으며 production 전체 원정 완주라고 보고하지 않는다. 실행 후 이 작업의 서버·브라우저는 종료했다.

### 문법 · 실물 카드 · 정산

- 제공한 120문장의 원본 기대값을 그대로 대조: **108 VALID / 9 VALID_WITH_ISSUES / 3 INVALID_CORE**, 모두 일치. 텍스트 분석에 더해 실제 cardDefId·서로 다른 instanceId·formId로 스냅샷을 만들고 다시 검사했다.
- 실제 Controller 17사례: ADD/SET_FORM/순서 편집/저장·로드/SUBMIT/룬/FINISH. clean/dream/picture의 문맥 역할, 불규칙 과거/p.p., 4·5형식과 수동 포함. 물리 사본당 가산 1회, 턴·피해·기록 1회, RNG 보존을 확인했다.
- 필수 to가 빠진 3개 실제 공격은 0피해로 카드·턴을 1회 소모하고 5형식 룬을 발동하지 않는다. 실패를 VALID로 바꾸지 않았다.
- honest는 관사 다음의 실제 표면만 검사한다. `an honest ...`, `a more honest ...`, healthy/happy/habit 및 useful의 구분을 확인했다.
- 같은 기존 실물 카드·희귀도·연마를 맞춘 전후 언어/점수 비교, 기존 분사구문 ×1.6·쉼표 ×0.9·후반 보스 근거 회귀도 포함했다.

### 시작 덱 · 보상 · 상점 · 튜토리얼

- 초급/중급/고급/자유 **각 100개 seed**. 각 seed를 두 번 생성해 **800개 결과** 비교: 28장, 품사 6/4/8/3/2/3/2, 중복 제한, 시드와 RNG 동일성, 실제 1형식·2형식 형용사/명사·3형식 구성 가능성 통과.
- 자유는 기존 무작위 동사 슬롯을 유지한다. 다른 세 모드의 be2/have1/make1/수준별3/go-or-run1 구조 유지. 새 동사를 고정 슬롯에 넣지 않았다.
- 네 모드의 보상 후보 집합 동일, 신규 47종 모두 후보로 연결, 공급 제외 6종 차단. 상점도 같은 공통 후보에서 구성하고 기존 가격·구매·골드 차감·중복 구매 거부·RNG 경계를 검사했다.
- buy/bring/teach/lend가 실제 덱에 있을 때 Stage 2의 for/to 지원과 재진입 중복 방지 확인. 기존 Stage 5 like 보유 경로도 확인했다.
- 필수 실습 완료/skip/restart/exit 후 보관된 정상 덱과 RNG 복원 확인. 새 fast의 고급 희귀도 때문에 두 번째 실습 위력은 **133**이다. 구 어휘 정책의 **126**은 그대로 보존하고 별도 검사한다. 첫 공격은 기존 희귀도 정책의 **60**이다.

### 구저장과 기록

- 정책 없는 구원정은 자동 승격하지 않는다. 제외된 단어·옛 희귀도·연마·형태·이미 공개된 보상/상품·RNG를 현재 Controller에서 동일하게 불러왔다.
- 실제 구원정 공격 영수증과 최고 문장 snapshot을 저장 왕복해 바이트 동일성을 확인했다. 새 정책/manifest/언어/생성기 불일치는 거절한다.
- 새 dream p.p. 편집 상태와 teach 공격 후 상태는 임시 Chromium 프로필의 **실제 IndexedDB**에 쓰고 다시 읽었다. 카드/형태/언어/영수증/점수/RNG 전체 동일. 실제 사용자 저장소를 지우지 않았다.

### 화면 · 조작

[브라우저 요약](evidence-0.19.0/browser-summary.json). 아래는 등록된 실물 카드를 지정한 검사 상태이며 자연 획득 덱이나 문법상 정상인 24단어 문장을 뜻하지 않는다. 네 캡처를 직접 열어 단어·형태 버튼·손패·공격 버튼과 잘림을 확인했다.

| 화면 | 실제 확인 |
|---|---|
| PC 1440×900 | 12열·24장, 새 긴 단어 경계, 상세 버튼 겹침 없음, 손패 아래 10px |
| 태블릿 1024×768 | 12열·24장, 형태 선택·회수·마지막 카드 접근, 손패 아래 8px |
| 모바일 가로 844×390 | 기존 가변 10열 유지, 마지막 행 스크롤 접근, 손패 아래 8px |
| 모바일 세로 390×690 | 기존 5열/긴 단어 span·스크롤·하단 조작 유지, 손패와 화면 아래 56px(기존 하단 행동 영역 포함) |

네 화면 모두 `She teaches us music.`의 실제 제출: VALID/4형식, 위력 **75**, 실제 HP 감소 **75**, 턴 **1회** 소모. UI에서 dream의 과거/p.p.를 각각 선택하고 같은 사본을 회수했다. 사전에서 신규 47종 뜻과 꿈꾸다/청소하다/상상하다 검색을 확인했다.

![PC 지정 카드 상태](evidence-0.19.0/1440x900.png)
![태블릿 지정 카드 상태](evidence-0.19.0/1024x768.png)
![모바일 가로 지정 카드 상태](evidence-0.19.0/844x390.png)
![모바일 세로 지정 카드 상태](evidence-0.19.0/390x690.png)

## 중간 실패와 변경한 테스트 근거

최초 전체 검사는 2,313개 중 4개 실패였다. 앱 버전 기대값 1개는 새 앱/언어 계약으로 갱신했고, 과거 희귀도/help/튜토리얼 검사 3개는 당시 덱 생성기를 고정한 fixture로 복원했다. 역사적 문법·점수 기대값을 낮추거나 삭제하지 않았다. 최종 전체 결과는 위의 2,327/2,327이다.

브라우저 검사 초안에서는 검색 중 Escape가 사전 닫기 대신 검색어를 지워 공격 클릭이 막혔다. 실제 닫기 버튼을 사용하도록 검사 경로를 수정했다. 저장 검사 초안의 레지스트리 주입 누락도 게임과 같은 초기화로 수정했다. 강제 클릭/skip/종료 코드 변경을 사용하지 않았다. 별도로 직접 캡처에서 발견한 PC 상세 버튼과 긴 단어의 겹침은 production의 좁은 위치 보정 및 겹침 assertion 추가로 해결했다.

구 `timing.json`·`reward-distribution.json`은 실행 전에 보존하고 이번 출력을 별도 저장한 뒤 복원했다. 예전 Work 결과를 이번 실행 결과로 사용하지 않았다.

## 남은 한계 · NOT RUN

- 실제 iPhone/iPad/Android 터치·오디오 청취, Safari/Firefox, 자연 50전투 완주, 모든 옛 standalone 브라우저 묶음은 **NOT RUN**이다. Chromium 화면/터치 에뮬레이션을 실기기 성공으로 표시하지 않는다.
- 전치사 like는 구현하지 않았다. 기존 `She is like me.`의 동사형 보정(VALID_WITH_ISSUES)이 재현되며 신규 전치사 지원이 아니다. 해당 기존 오인 보정, effort/skill 추가 불가산 뜻, family 집합명사 일치, 넓은 부사 수식 범위, expect의 생략 that은 후속 문법 검토 대상이다. [구체적 범위](VOCABULARY_0.19.0_LANGUAGE_REVIEW.md#8-확인된-제한과-후속-문법-검토).
- 최종전 ‘보유 동사’ 후보는 기존 주품사 VERB 정책을 유지하므로 clean/dream/picture의 보조 동사 역할까지 새로 출제하지 않는다. 이 카드들의 실제 제출 판정은 지원한다.
- 기존 공용 랭킹의 서로 다른 카드 점수 정책 혼재 제한은 이번 패치에서 변경하지 않았다. Firebase 연결/배포를 실행하지 않았다.
- 빌드의 큰 chunk 경고는 남아 있다. 이번 어휘 패치에서 번들 분할·새 프레임워크·UI 재설계는 하지 않았다.

필수 검사에 남은 실패는 없다. 개발 브랜치/PR에서 검토하며 main 병합·공개 배포는 사용자 승인 후 별도로 수행한다.
