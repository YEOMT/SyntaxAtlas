# Syntax Atlas v0.19.0 어휘 확장과 카드 풀 정비

**Codex 구현 요청서 · 2026-12-10 · 1차 패치**

저장소 [YEOMT/SyntaxAtlas](https://github.com/YEOMT/SyntaxAtlas)의 최신 `main`에서 작업 브랜치를 만들고, 이 명세를 실제 코드와 테스트에 반영하라. 완료 후 변경 내역, 검증 결과와 남은 위험을 보고하라. 메인 병합과 공개 배포는 별도 승인 전까지 진행하지 않는다. 공식 Pages 경로는 대소문자를 보존한 `/SyntaxAtlas/`다.

작성 시점의 [기준 커밋](https://github.com/YEOMT/SyntaxAtlas/tree/ddb0162c861df91339582bb041295378f873369f)은 `ddb0162`이고 앱은 v0.18.6이다. v0.19.0은 이 작업의 목표 버전이다. 착수 시점에 더 최신 코드가 있으면 그 변경을 보존하고 아래 목록과의 차이를 먼저 대조한다. 버전 충돌로 앱을 다운그레이드하지 않는다.

## 1. 변경 범위와 우선순위

1. **기존 플레이 보존**을 우선한다. 지금까지의 문법 판정, 공격 정산, 지역 기믹과 저장 게임을 유지하면서 새 원정의 어휘 선택지를 넓힌다.
2. **신규 단어 카드 47종**을 추가한다. 다품사 추가는 `clean` 형·동, `dream` 명·동, `picture` 명·동 세 건이다. `picture`는 기존 카드다. 다품사 용법이나 활용형마다 카드를 새로 만들지 않는다.
3. **`like`는 동사로만 유지한다.** 초급 고정 지급, 일반 희귀도, 기존 문형과 활용형, 튜토리얼 및 지역 지원을 유지한다. 전치사 역할, 동·전 표기, 별도 전치사 카드, `love` 추가·교체를 모두 제외한다.
4. **어휘 패치와 문법 확장을 분리한다.** 신규 단어는 이미 지원하는 문형에 연결한다. 일반 판정 규칙을 고치는 범위는 `honest`의 부정관사 예외 하나다. 새 어휘가 기존 경로에서 정상 동작하려면 필요한 버전 전달, 형태 연결, 조회 오류는 국소적으로 고친다.
5. **제외 어휘는 새 원정의 모든 획득 경로에서 차단**한다. 이전 저장에서 카드 정의, 인스턴스, 연마, 보상 선택지, 상점과 정산 내역은 보존한다.
6. 기존 Vanilla JS, ES Modules, Vite 구조와 `RunController`의 상태 변경 책임을 유지한다. 먼저 `AGENTS.md`, `README.md`, `docs/PROJECT_HANDOFF.md`, `docs/ARCHITECTURE.md`와 관련 명세·테스트를 읽는다. 문장 편집 중 정답이나 점수 미리보기를 추가하지 않는다.

**범위 해석**  마지막에 확정한 대체어 다섯 개는 `bright, simple, skill, solution, patience`다. 아래 47종에 이미 포함했다. 추가 후보 발굴은 끝났다. 난이도·단어 목록·제외·like 정책·dream의 형태는 확정안이다. 아래의 세부 뜻, 대표 어의별 가산성, 세부 문형 범위, 비교 방식, 부사 위치, 카드별 희귀도와 검수 표본은 논의하지 않은 세부를 채운 구현 기본안이다. 기존 규칙과 양립하지 않는 부분은 영향이 작은 쪽으로 조정하여 차이를 보고한다. 단어를 임의로 빼거나 새로운 문법 체계를 도입하지 않는다.

## 2. 카드 수 및 변경 목록

### 2.1 신규 독립 카드 집계

| 주품사 | 초급 | 중급 | 고급 | 합계 |
| :--- | ---: | ---: | ---: | ---: |
| 명사 | 2 | 6 | 8 | 16 |
| 동사 | 3 | 4 | 5 | 12 |
| 형용사 | 3 | 5 | 5 | 13 |
| 부사 | 1 | 2 | 3 | 6 |
| **합계** | **9** | **17** | **21** | **47** |

기준 커밋의 `registryForVersion('0.14.0').cards`에는 162개 정의가 있다. 기존 정의를 모두 보존하는 누적 방식이면 새 어휘 레지스트리의 카드 정의는 209개다. 이는 등록 정의 수다. 실제 획득 가능 수는 해금·공급 조건별로 별도 집계한다. 운영 카드, 임시 장애물, 파생 활용형을 이 수치에 합산하지 않는다. 최신 브랜치와 중복되는 경우 동일 표제어의 기존 ID를 재사용하고 차이를 보고한다.

### 2.2 기존 카드 재분류와 유지

| 처리 | 단어 | 적용 내용 |
| :--- | :--- | :--- |
| 중급 → 초급 | story, gift | 기존 명사 카드의 주품사 난이도 변경 |
| 고급 → 중급 | create, improve, develop, change, protect | 기존 동사 카드의 주품사 난이도 변경 |
| 고급 → 중급 | culture, decision, result, method | 기존 명사 카드의 주품사 난이도 변경 |
| 초급 유지 | picture | `card.picture`에 동사 추가. 기존 명사 및 복수형 보존 |
| 중급 유지 | solve, difficult | 기존 ID와 문형·형태 보존 |
| 고급 유지 | allow, important, necessary, knowledge | 기존 ID와 문형·형태 보존 |
| 공용 유지 | CORE 전체 | 공용 카드, 해금 및 문법 지원 규칙 유지 |

위 이동 11종은 새 원정의 주품사 `vocabBand`에 적용한다. `change`의 기존 보조 명사처럼 별도 CORE가 붙은 어의까지 일괄 변경하지 않는다. 난이도 변경이 개별 시작 덱 제외나 해금 조건을 자동으로 풀어서는 안 된다. `soon`은 기존 코드에 없는 신규 중급 부사다. 초급으로 등록했다가 옮기는 중간 단계를 만들지 않는다.

### 2.3 새 원정 공급 제외와 추가 금지

- **기존 공급 제외 4종**  `information, technology, environment, interesting`. 시작 덱, 자유 모드, 초기 보정과 대체 덱, 일반·지역 추천·무작위 보상, 상점과 새로고침, 직접 지급과 임시 생성 등 존재하는 모든 어휘 생성 경로를 확인한다. 비슷한 철자나 글자 수를 기준으로 다른 카드를 함께 제거하지 않는다.
- 정의의 최상위 및 `availability` 측 `starterEligible=false`, `rewardWeight=0`을 일치시키고 `shopEligible=false`를 설정한다. 개별 ID 직접 지급은 별도로 확인한다. 기존 저장 복구와 과거 기록 표시에는 공급 필터를 쓰지 않는다.
- 기존 공급 제외인 `look, room`을 되살리지 않는다. 기존 기능·공용 카드를 일괄 필터링하지 않는다.
- **추가하지 않는 단어**  `get, reason, gently, quietly, fully, value, busy, belief, love`. 기존 번역 사전이나 문서의 문자열까지 삭제할 필요는 없다.
- 신규 플레이용 예시·학습 안내·추천 문장에서 공급 제외 카드를 얻어야 진행되는 상황을 해소한다. 기존 테스트와 과거 기록을 위한 데이터는 유지한다.

## 3. 신규 카드 데이터

표의 초급·중급·고급은 `BEGINNER / STANDARD / ADVANCED`다. `COMMON / UNCOMMON / RARE` 희귀도와 분리한다. 대표 뜻은 게임 카드에서 지원하는 범위를 뜻한다. 일반 영어에서 가능한 다른 용법 전체를 틀렸다고 설명하지 않는다.

### 3.1 명사 16장

| 어휘 | 단어 | 뜻 | 복수형 또는 취급 |
| :--- | :--- | :--- | :--- |
| 초급 | family | 가족 | families |
| 초급 | money | 돈 | 불가산 |
| 중급 | habit | 습관 | habits |
| 중급 | dream | 꿈 | dreams |
| 중급 | goal | 목표 | goals |
| 중급 | chance | 기회 | chances |
| 중급 | effort | 노력·시도 | efforts |
| 중급 | skill | 기술·기능 | skills |
| 고급 | courage | 용기 | 불가산 |
| 고급 | freedom | 자유 | 불가산 |
| 고급 | attitude | 태도 | attitudes |
| 고급 | duty | 의무·근무 | duties |
| 고급 | purpose | 목적 | purposes |
| 고급 | justice | 정의 | 불가산 |
| 고급 | solution | 해결책 | solutions |
| 고급 | patience | 인내심 | 불가산 |

- `family`는 대표적으로 하나의 가족을 가리키는 단수 집합명사로 처리하고 `families`를 제공한다. `skill`은 한 가지 기술, `effort`는 개별적인 노력이나 시도, `chance`는 기회를 뜻하는 가산 용법부터 제공한다. `effort`와 `skill`에는 영어의 불가산 용법도 있으므로 화면에는 지원하는 대표 어의를 명확히 적는다. 기존 엔진이 구별하지 못하는 어의를 위해 전체 관사 규칙을 느슨하게 만들지 않는다.
- `money, courage, freedom, justice, patience`는 표의 의미에서 불가산으로 처리한다. 임의로 복수형을 만들지 않는다. 소유격·정관사 등 기존 명사구 처리는 그대로 둔다.
- `duty, purpose`는 일반 명사구와 복수형을 지원한다. 기존 `contextualBareRoles`의 `PP_OBJECT`와 전치사 `on`을 사용해 `on duty`, `on purpose`를 허용한다. 이 두 명사에만 설정하고 `on` 뒤 모든 단수 명사의 관사를 면제하지 않는다. 이 기능은 전치사와 명사에 따른 무관사 허용이며 관용적 의미를 분석하지 않는다. 별도 점수, 신규 숙어 카드 또는 새로운 2형식 보어를 만들지 않는다.

### 3.2 동사 12장과 보조 동사 용법 3건

＊는 다른 주품사 카드에 연결하는 동사 어의다. 표의 ‘기본형’은 동사 열과 같다.

| 어휘 | 동사 | 뜻 | 3인칭 단수 | 과거 | p.p. | -ing | 문형 | 수여 전치사 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 초급 | buy | 사다 | buys | bought | bought | buying | 3 · 4 | for |
| 초급 | meet | 만나다 | meets | met | met | meeting | 1 · 3 | — |
| 초급 | teach | 가르치다 | teaches | taught | taught | teaching | 1 · 3 · 4 · 5 to | to |
| 중급 | bring | 가져오다 | brings | brought | brought | bringing | 3 · 4 | to |
| 중급 | lend | 빌려주다 | lends | lent | lent | lending | 3 · 4 | to |
| 중급 | invite | 초대하다 | invites | invited | invited | inviting | 3 · 5 to | — |
| 중급 | accept | 받아들이다 | accepts | accepted | accepted | accepting | 3 | — |
| 고급 | admire | 존경하다 | admires | admired | admired | admiring | 3 | — |
| 고급 | reject | 거절하다 | rejects | rejected | rejected | rejecting | 3 | — |
| 고급 | reduce | 줄이다 | reduces | reduced | reduced | reducing | 3 | — |
| 고급 | achieve | 이루다 | achieves | achieved | achieved | achieving | 3 | — |
| 고급 | expect | 예상하다·기대하다 | expects | expected | expected | expecting | 3 · 3 to · 3 that · 5 to | — |
| 초급 | clean ＊ | 청소하다 | cleans | cleaned | cleaned | cleaning | 3 | — |
| 중급 | dream ＊ | 꿈꾸다 | dreams | dreamed | dreamed | dreaming | 1 | — |
| 초급 | picture ＊ | 상상하다 | pictures | pictured | pictured | picturing | 3 | — |

- `1 = frame.sv`, `3 = frame.svo`, `4 = frame.svoo`, `3 to = frame.svo.to`, `3 that = frame.svo.content`, `5 to = frame.svoc.to`. 각 어의의 `frameBindings`, 기능 활성 상태, 활용형과 대표 설명을 함께 등록한다. 미래용 목록이나 설명에만 등록하면 미구현이다.
- `teach`는 초급으로 `teach music`, `teach us music`, `teach us to read`를 모두 지원한다. `bring`은 중급이다. `buy`는 `for`, `teach, bring, lend`는 `to`를 4형식 대응 전치사로 지정한다. `I bought you a gift.`는 4형식, `I bought a gift for you.`는 3형식과 전치사구다. 대응 표시는 기존 규칙을 따르고 두 문형 보너스를 중복 지급하지 않는다. 일반 부가 전치사구를 수여 표현으로 강제하지 않는다.
- `invite, expect, teach`의 목적격보어에는 `to + 동사원형`을 요구한다. 사역·지각동사 용법을 복사하지 않는다. `expect`는 명사구, `to`부정사, 명시적 `that` 내용절, 목적어 + `to`부정사를 구분한다. `accept, admire, reject, reduce, achieve`에 같은 문형들을 일괄 적용하지 않는다.
- `dream`은 명사 및 자동사로 지원한다. `dream of + 명사구`는 기존 전치사구로 처리한다. 과거와 p.p.의 표시 철자는 모두 **dreamed**다. `dreamt` 선택지를 추가하지 않는다. `picture`는 상상하다의 타동사 용법까지 지원한다. `picture + O + -ing` 전용 5형식이나 지각동사 태그는 이번에 추가하지 않는다.
- 시제, 진행, 완료, 수동, 분사 용법은 기존 문형별 제약을 따른다. 타동사 수동 대응은 승인된 어의에만 추가한다. 특히 `She was taught to read.`가 수동태와 부정사로 판정되어야 한다. 같은 철자의 과거·과거분사 버튼이 서로를 덮어쓰지 않아야 한다.
- 기준 커밋 대비 목표는 실행 가능한 4형식 동사 **5 → 9종**, 5형식 동사 **13 → 16종**이다. `make, give, show, send, write`에 `buy, teach, bring, lend`를 더하고 기존 5형식에 `teach, invite, expect`를 더한다. 어의·문형 수 대신 실행 가능한 동사 표제어를 중복 없이 집계한다. 문형 개수를 맞추기 위해 실제 허용 범위를 넓히지 않는다.

### 3.3 형용사 13장

| 어휘 | 형용사 | 뜻 | 비교급 · 최상급 |
| :--- | :--- | :--- | :--- |
| 초급 | nice | 좋은·친절한 | nicer · nicest |
| 초급 | clean | 깨끗한 | cleaner · cleanest |
| 초급 | bright | 밝은·영리한 | brighter · brightest |
| 중급 | honest | 정직한 | more · most + 원급 |
| 중급 | brave | 용감한 | braver · bravest |
| 중급 | healthy | 건강한 | healthier · healthiest |
| 중급 | careful | 조심스러운 | more · most + 원급 |
| 중급 | simple | 간단한 | simpler · simplest |
| 고급 | valid | 타당한·유효한 | 기본형만 |
| 고급 | stable | 안정적인 | more · most + 원급 |
| 고급 | equal | 동등한 | 기본형만 |
| 고급 | logical | 논리적인 | more · most + 원급 |
| 고급 | sincere | 진심 어린 | more · most + 원급 |

기존 `comparisonPolicy`와 거울 설원 규칙을 사용한다. `more`, `most`는 별도의 실물 카드다. `more careful`을 한 장짜리 형태로 제공하지 않는다. `cleaner`는 비교급으로만 처리하며 별도 명사를 생성하지 않는다. `valid, equal`은 이 패치의 대표 뜻에서 원급만 제공한다. `honest`를 가주어 구문 전용 형용사로 자동 등록하지 않는다.

### 3.4 부사 6장

| 어휘 | 부사 | 뜻 | 기본 허용 위치 |
| :--- | :--- | :--- | :--- |
| 초급 | again | 다시 | 문미 |
| 중급 | soon | 곧 | 문두 · 일반동사 앞 · 문미 · 조동사 뒤 |
| 중급 | easily | 쉽게 | 일반동사 앞 · 문미 · 조동사 뒤 |
| 고급 | deeply | 깊이 | 일반동사 앞 · 문미 · 조동사 뒤 |
| 고급 | firmly | 단호하게·굳게 | 일반동사 앞 · 문미 · 조동사 뒤 |
| 고급 | widely | 널리 | 일반동사 앞 · 문미 · 조동사 뒤 |

- `adverbPolicy.positions`의 `FRONT / PRE_VERB / END` 및 `auxiliaryPositions`의 `AFTER_AUXILIARY`를 구분한다. 해당 위치를 처리할 수 있는 기존 경로만 이용한다. 시간 표현 `again, soon`은 기본형부터 제공하고, 나머지 네 부사의 비교는 기존 `more/most` 정책이 처리하는 범위에서 검증한다.
- `soon`은 중급 후보로만 **분류**한다. 고급 혼합 덱·자유 덱과 난이도 공통 보상·상점에서는 등장할 수 있다. `very, really` 전용 시작 슬롯에 신규 부사를 배정하지 않는다.
- 모든 신규 부사를 정도부사로 지정하지 않는다. `very + 부사`의 허용 목록, 형용사 수식, 자의적인 부사 연쇄, 조동사 중간 위치를 전역 확장하지 않는다. `I deeply admire her.`와 `The book is widely read.` 등 실제 목적 문장을 확인한다. 추후 확장 필요 사례는 보고한다.

## 4. 다품사 카드와 like

| 카드 | 주품사 / 보조품사 | 표시 | 구별해야 할 예문 |
| :--- | :--- | :--- | :--- |
| clean | 형용사 / 동사 | 형·동 | The school is clean. / I clean the school. |
| dream | 명사 / 동사 | 명·동 | I have a dream. / She dreams. |
| picture | 명사 / 동사 | 명·동 | I like pictures. / She pictures her family. |
| like | 동사 단독 | 동사 | I like music. / I like reading. / I like to read. |

1. 기존 `secondaryLexemeIds`, `secondaryOnly`, `dualUsage`와 형태 후보 방식을 재사용한다. 같은 단어의 표제어 카드, 획득 후보, 연마 대상이 둘이 되어서는 안 된다. `picture`의 명사 어휘 ID·형태 ID·카드 ID를 유지한다.
2. `clean, dream, picture`의 같은 철자는 한 형태 버튼에 모든 유효 후보를 연결한다. `dreams, pictures`는 ‘복수 / 3인칭 단수’처럼 표시한다. 주품사 때문에 동사 해석이 사라지거나 반대가 되지 않도록 한다. `clean`에 명사와 무관한 ‘복수’ 안내를 붙이지 않는다. 수동 품사 전환 버튼을 추가하지 않는다.
3. 같은 동사 안에서 과거와 p.p.는 철자가 같아도 별도 선택 ID와 설명을 보존한다. 동형 철자의 품사 통합과 구분한다. 선택 후 실제 문맥에 따라 판정된 `selectedLexemeId`, `selectedPos`, 한국어 뜻과 역할 설명이 일치해야 한다. 형태 변경·취소·순서 이동·저장 후에도 후보가 유실되지 않아야 한다.
4. 하나의 실물 카드로 기본 점수·연마·소모를 한 번만 처리한다. 문형, 수식, 룬, 목표 문법은 최종 판정에서 확인된 역할만 사용한다. 다품사 자체에 점수나 콤보를 신설하지 않는다.
5. **`card.like`는 기존 ‘좋아하다’ 동사 전용이다.** `like / likes / liked / liking / liked(p.p.)`와 명사구, 동명사, `to`부정사, `O + to`부정사, `O + p.p.` 및 기존 수동태를 유지한다. 예문과 카드 상세에서 필요하면 ‘이 카드는 동사 like(좋아하다)를 지원합니다.’ 정도로 안내한다. 새 팝업은 만들지 않는다.
6. `like`에 `PREPOSITION` 역할과 보조 어휘를 추가하지 않는다. `be like`, `feel like`, `run like`를 위한 문법 판정·점수·룬·특례를 만들지 않는다. 이 표현은 영어에서 쓸 수 있으므로 ‘틀린 영어’라는 전용 설명도 만들지 않는다. 현행 판정의 한계는 별도 문법 패치 검토 사항으로 남긴다.

## 5. honest 관사 오류 수정

`src/engine/grammar/parser.js`의 부정관사 검사에서 **관사 바로 뒤에 실제로 놓인 단어**가 발음상 모음으로 시작하는지 결정한다. 현재 철자 기준과 `useful, usually`의 /j/ 예외를 유지하고 묵음 h인 `honest`를 모음 소리로 처리한다. 판정에 쓰는 값은 현재처럼 소문자로 정규화한다.

아래는 기존 함수 안에서 사용할 수 있는 최소 수정 예다. 이미 동등한 발음 예외 데이터가 있으면 재사용한다.

```js
const next = word(determinant + 1);
const needsAn = next === 'honest' ||
  (/^[aeiou]/.test(next) && !['useful', 'usually'].includes(next));
```

| 정상 입력 | 기존 방식으로 감점할 입력 | 기대 사항 |
| :--- | :--- | :--- |
| an honest student | a honest student | `ARTICLE_FORM` |
| an honest answer | a honest answer | `ARTICLE_FORM` |
| a very honest person | an very honest person | 바로 뒤의 very가 기준 |
| a useful skill | an useful skill | 기존 /j/ 예외 유지 |
| an idea | a idea | 기존 모음 시작 단어 유지 |

- `happy, healthy, habit` 등 모든 h로 시작하는 단어에 확대 적용하지 않는다. `a more honest person`도 바로 뒤의 `more`가 기준이다.
- 관사 오답에는 기존 감점·표시 규칙을 유지한다. 단수 가산명사의 한정사 누락, 수 일치, 불가산명사의 부정관사 오류는 각각의 원래 원인 코드로 남긴다. 더블 감점과 무조건 공격 불가 처리를 피한다. 문장 문자열을 통째로 매칭하는 방식은 금지한다.

## 6. 시작 덱, 보상, 상점, 희귀도

### 6.1 시작 덱은 실물 28장

| 주품사 | 장수 | 지켜야 하는 조건 |
| :--- | ---: | :--- |
| 명사 | 6 | 서로 다른 명사 4종 이상 |
| 대명사 | 4 | I, you, they, he 또는 she |
| 동사 | 8 | 아래 모드별 규칙 적용 |
| 형용사 | 3 | 모두 다른 카드 |
| 부사 | 2 | very 또는 really 1장 + 기존 역할에 맞는 부사 1장 |
| 한정사 | 3 | a 2장과 the 1장. an은 a의 형태 |
| 전치사 | 2 | in, on, at, with 중 서로 다른 두 장 |

- 학습 모드의 공통 동사는 `be ×2, have, make, (go 또는 run)` 다섯 장이다. 나머지 세 장과 난이도 추첨 가중치는 아래와 같다. 가중치는 해당되는 무작위 슬롯 기준이며 28장 전체의 백분율이 아니다.

| 모드 | 추가 동사 3장 | 초급 / 중급 / 고급 추첨 가중치 |
| :--- | :--- | :--- |
| 초급 BEGINNER | see, need, like | 100 / 0 / 0 |
| 중급 STANDARD | watch, want, try | 40 / 60 / 0 |
| 고급 ADVANCED | notice, allow, remember | 20 / 30 / 50 |
| 자유 FREE | 기존 자유 모드 동사 추첨 | 1 / 1 / 1 |

- 자유 모드는 기존 무작위 동사 후보 및 역할 제약을 보존한다. 자유 모드에 학습 모드 고정 동사 3장을 강요하지 않는다. 모두 `be` 2장, 동일 주표제어 최대 2장, 최소 20종, 기존 하위 난이도·공용 대체 순서 및 검증·재시도 한도를 유지한다.
- 구현 기본안에서는 신규 명사·형용사·부사를 각 주품사와 난이도의 정상 시작 후보에 포함한다. `clean`은 형용사 슬롯, `dream`은 명사 슬롯이다. 주품사가 동사인 신규 카드 12종은 우선 보상·상점에서 공급한다. 기존 `picture`의 시작 덱 제외 상태와 `help` 등 개별 제한을 유지한다. 동사 난이도 지정이 고정 동사 추가 지급을 뜻하지 않는다.
- 실제 형태 후보와 실물 카드로 1형식, 2형식 형용사 보어, 2형식 명사 보어, 3형식이 각각 한 문장 이상 성립해야 한다. 생성·보정·최종 대체 덱·검증이 같은 정책을 이용해야 한다.

### 6.2 보상과 상점

- 초급·중급·고급·자유 전부 **같은 난이도 통합 어휘 풀**을 쓴다. 시작 모드만으로 고급 어휘를 잠그지 않는다. 지역, 해금 팩, 신규 원정의 콘텐츠 목록, 희귀도, 추천 역할, 중복 방지와 운영 카드 슬롯은 현행 그대로 둔다.
- 신규 기본 공급 카드는 일반적인 `rewardWeight=1`과 기존 상점 판매 조건을 따른다. 난이도별로 추첨 비중을 추가하거나 선택지 수·가격표·상점 횟수를 변경하지 않는다. 상점은 `eligibleRewardCards` 및 기존 상점 가능 여부를 따른다.
- 2스테이지에서 보유한 4형식 대표 동사에 맞춰 `buy → for`, `bring / teach / lend → to`가 지원된다. 여러 동사가 있을 때 현행 대표 선정 순서를 유지하고, 전치사가 이미 있으면 중복 지급하지 않는다. 4형식 동사가 없을 때의 기존 보완 지급도 유지한다.
- 5스테이지 입장 시 `like / enjoy / finish` 보유 확인을 보존한다. `like`를 가진 초급 덱에 `enjoy`를 중복 지원하지 않는다. 추첨 및 입장 보완을 추가 보너스의 수단으로 쓰지 않는다.

### 6.3 어휘 난이도와 카드 희귀도

- **다품사 단어 카드의 희귀도 하한은 고급(은색, UNCOMMON)**으로 적용한다. 새 원정용 13종은 `help, work, change, plan, answer, watch, show, hard, fast, well, clean, dream, picture`다. 기존 상위 등급은 낮추지 않는다. 실제 대상은 복수의 품사 어휘가 연결된 단어 카드다. `to` 등 공용 기능 카드까지 포함하지 않는다.
- 세부 희귀도 기본안은 신규 다문형 동사 `buy, teach, bring, lend, invite, expect`를 고급으로, 나머지 신규 단일 품사 카드를 일반으로 둔다. `like`는 기존 일반을 유지하고 `allow, solve, protect` 등 기존 카드에 별도 재평가를 하지 않는다. 새 희귀 카드는 지정하지 않는다. 등급을 바꾸면 기존 정책에 따라 가격·점수에 반영되는 효과만 허용한다.
- `word-polish.0.18.5`의 WORD 기본점수 10 / 15 / 20 및 단계별 누적 보너스 0 / 10 / 25 / 45를 보존한다. 최종 +3은 55 / 60 / 65점이다. 실물 카드 정의의 희귀도로 기존 계산기를 호출한다. 기본점수를 데이터와 정산에 이중 반영하지 않는다. 과거 원정의 점수 정책을 유지한다.
- 손패·내 덱의 기존 희귀도 글자, 조합대의 형태 버튼, 연마 장식, 점수 연출, 모바일 터치 영역을 보존한다. 단어 상세와 도감에 필요한 품사·뜻·형태·예문만 업데이트한다.

## 7. 구현 시 확인할 코드와 저장 호환

기준 버전은 앱 `0.18.6`, 신규 원정의 게임·저장·어휘 계약 `0.14.0`, 시작 덱 생성기 `0.12.1`이다. 앱 버전을 내부 버전에 일괄 치환하면 캠페인 단계, 저장 검증, 문장 구두점과 연마 정책에 문제가 생긴다.

**원정 생성 시 정책을 고정한다.** 기존 동결 레지스트리와 생성기를 그대로 보존한다. `clause014Registry`에 해당하는 마지막 어휘 데이터를 복제하여 새 버전을 파생하고, 새 어휘 목록·희귀도·생성기를 식별할 수 있도록 원정과 콘텐츠 목록, 문장 스냅샷 및 판정 기록에 일관되게 연결한다. 기존 코드와 맞으면 별도 정책 식별자를 쓰거나 새 호환 버전 계약으로 분기한다. 미표기 과거 저장에는 원래 정책을 적용하고 알 수 없는 값이나 불일치를 허용하지 않는다.

| 우선 확인 경로 | 구현·검수 포인트 |
| :--- | :--- |
| `src/data/language/index.js`, `polish0121.js`, `clause014.js` | 별도 확장 모듈에서 연결 어의, 형태, 활용 체계, 문형, 명사 가산성, 역할 후보를 등록한다. ID 색인, 배열 및 기본 형태를 일치시킨다. 기본 `registry`는 복구용이므로 최신 원정용으로 가정하지 않는다. |
| `src/contracts.js`, `src/data/campaignFeatures.js`, `src/game/runController.js` | 신규 원정의 정책 선택 및 실제 전달 경로를 확인한다. 과거 저장·새 원정이 공존해야 하며 스테이지, 피드백, 룬, 분사구문, 쉼표, 24장 상한 등 기존 능력을 계승한다. |
| `src/data/cardCatalog.js`, `src/services/localStore.js`, `src/game/invariants.js` | `contentManifest.cardDefIds`와 `contentVersions`를 원정별로 대조한다. 이전 목록까지 새 카드 47개를 요구하면 구세이브가 실패한다. 전체 ID 대조나 유효성 검사를 삭제하거나 느슨하게 하지 않는다. |
| `src/game/deck.js`, `src/game/guidedTutorial.js` | `starterRegistry, selectCard, learningSlotPlan, validateStarterDeck` 및 교정·대체 경로의 버전 고정을 확인한다. 튜토리얼의 전용 덱은 그대로 두고, 임시 보관한 원래 28장은 해당 원정의 시작 정책으로 검증한다. |
| `src/game/rewards.js`, `src/game/shop.js`, `src/game/skyShopValidation.js`, `src/game/wishDesert.js` | 획득 풀·가격·입장 지급·구매 검증 및 재개 시 같은 정책을 쓴다. 이미 공개한 선택지·상품·순서·가격과 난수 위치를 바꾸지 않는다. |
| `src/engine/grammar/index.js`, `parser.js`, `verbPhrase.js` | 형태 후보와 선택된 어의, 관사 예외를 확인한다. 버전 비교에 묶인 문미 `too`, `very hard`, `to`와 부정사, `by`와 수동태, 절·분사구문, 구두점 처리의 퇴행을 막는다. 기존 `frame.svc.pp`는 과거분사 보어이므로 전치사구 용도로 바꾸지 않는다. |
| `src/ui/formView.js`, `src/ui/cards.js`, `src/ui/models.js`, `src/ui/wordFit.js` | 손패, 조합대, 내 덱, 카드 상세, 도감, 상점, 보상 및 결과 화면이 같은 카드 정보를 읽어야 한다. 폭이 좁은 기기도 확인한다. |
| `src/engine/meaning.js`, `src/data/koreanSenseTemplates.js`, 학습 가이드 | 한국어 어의·활용 설명이 실제 판정과 일치해야 한다. 번역 정보가 문법·점수·클리어 판정을 바꾸지 않게 한다. |
| `src/data/wordPolishPolicy.js`, `src/engine/scoring.js`, 룬·지역 판정 | 카드 실물의 연마·희귀도를 사용하고 기존 정산 기록을 재계산하지 않는다. 신규 어휘로 기존 문형을 완성했을 때 동일한 문법 증거 경로를 거쳐야 한다. |

파일은 확인 지점이며 모두 수정할 필요는 없다. 선택한 구현에서 버전만 전달해 신규 카드가 사라지는 호출부가 없는지 점검한다. 과거 원정의 덱, 보유 카드, 연마, 보상, 상점, 기록, 시드와 이어하기 경로를 덮어쓰지 않는다. 같은 버전·모드·시드는 같은 덱과 난수 진행을 재현한다. 새 정책과 구정책의 덱 내용은 달라질 수 있다.

## 8. 검수 계획과 인수 조건

### 8.1 자동 검사

- 독립 단어 카드 47종, 보조 동사 3건, 이동 11종, 공급 제외 4종, 동사 전용 `like`, 다품사 확장 3종과 전체 다품사 13종을 검증한다. 카드·어휘·어의·형태·활용 ID의 중복과 누락, 공급 불가능한 신규 카드, 연결되지 않은 형태, 금지된 `dreamt`와 부정관사 발음 예외를 검사한다.
- 동봉한 `SyntaxAtlas_v0.19.0_QA.json`의 `cases`는 명세와 함께 쓸 수 있는 **테스트 전용 입력 120개**다. 파일이 없으면 이 문서의 표와 사례를 바탕으로 동등한 테스트를 작성한다. 원본 게임 코드에 답안표로 넣지 않는다. 신규 정책을 선택해 실제 `snapshotFromText → analyzeSentence`를 실행한다. `status`와 지정한 `mainFrameId`, `grammarHits[].tag`, `issues[].code`, 다품사 토큰의 `resolvedTokenRoles[].selectedPos`를 확인한다. `VALID_WITH_ISSUES`는 감점 가능한 판정으로 `INVALID_CORE`와 구분한다.
- 검수 자료의 분포는 정상 108개, 감점 9개, 핵심 오류 3개다. 새 문장에 대한 상세 예시는 아래와 같다. 시험을 통과시키기 위해 기존 정답을 바꾸거나 과거 회귀 테스트를 제거하지 않는다.

| 검수 입력 | 기대 결과 |
| :--- | :--- |
| She teaches music. / She teaches us music. / She teaches us to read. | 각각 3·4·5형식. 마지막은 부정사도 확인 |
| She taught me a new skill. / She taught me to solve problems. | 과거 4형식 / 과거 5형식과 부정사 |
| He brought me a book. / He brings a book to me. | 4형식 / 3형식과 전치사구 |
| I bought you a gift. / I bought a gift for you. | 4형식 / 3형식과 전치사구 |
| He lent me a book. / I invited her to play. | 4형식 / 5형식 |
| I expect him to come. / I expect that he will come. | 5형식과 부정사 / 3형식과 내용절 |
| I expect him come. / She teaches us read. | 올바른 5형식으로 통과시키지 않음 |
| She teaches he music. | 목적격 오류 `PRONOUN_CASE` |
| I like my dreams. / She dreams. | `dreams`를 각각 명사 복수 / 동사 3인칭 단수로 판정 |
| I dreamed. / I have dreamed. | 과거 / 현재완료. 같은 철자의 형태 ID 보존 |
| I like pictures. / She pictures her family. | 명사 복수 / 동사 3인칭 단수 |
| The school is clean. / I clean the school. / The school is cleaner. | 형용사 / 동사 / 비교급 형용사 |
| I found a simple solution. / We need patience. | 가산명사 단수 / 무관사 불가산명사 |
| I need a patience. / I found solution. | 불가산명사 관사 오류 / 한정사 누락 |
| The teacher is on duty. / She did it on purpose. | 현행 1형식과 전치사구 / 3형식과 전치사구 |
| I have a bright idea. / It makes my day brighter. | 명사 수식 / 5형식과 비교급 |
| I like music. / I like reading. / She likes to read. | 3형식 유지. 동명사·부정사 구분 |
| I like you to read. / I like my work done. | 기존 5형식과 부정사·과거분사 보어 유지 |
| The book is liked by him. | 기존 수동태와 행위자 전치사구 유지 |
| She is like me. / I feel like reading. / He runs like a child. | 기준판과 비교. 전치사 like, 신규 2형식, 새로운 콤보·룬을 만들지 않음 |
| I am at school. / I work very hard. / I work too. | 기존 위치·부사 판정과 점수 유지 |

### 8.2 실물 카드와 플레이 검증

1. **실물 형태 검사**  텍스트 변환과 별개로 카드 인스턴스와 `formId`로 `createSentenceSnapshot`을 만들고 실제 공격을 실행한다. `dream / dreams / dreamed`, `picture / pictures`, `clean / cleans / cleaner`, `taught`, `brought`, `bought`, `lent`를 확인한다. 과거와 p.p.를 각기 선택하여 저장·재개, 역할, 문형, 콤보, 소모, 연마 점수, 전투 기록까지 확인한다.
2. **시작 덱 검사**  네 모드 각각 고정된 다수 시드로 생성한다. 권장 표본은 각 100개다. 각 모드의 길이·주품사·중복·기본 문형·시드 재현을 검증한다. 무작위로 노출되지 않은 단어는 후보 집합 검사로 확인한다. 샘플 빈도만으로 공급 불가를 확정하지 않는다.
3. **튜토리얼**  원래 덱에 신규 명사·형용사·부사가 포함된 상태로 진입, 완료, 건너뛰기, 재시작을 각각 시험한다. 튜토리얼 전용 카드와 `like`가 정상이고 종료 후 원래 28장, 카드 상태 및 난수 진행이 정상 복원되어야 한다.
4. **보상·상점·지역**  동일한 해금 기준에서 모드별 획득 가능 어휘를 비교한다. 제외 4종은 초기·보정·보상·상점·지역 지급 모두 0건이어야 한다. 2·5스테이지 입장 보완, 6스테이지 비교, 7스테이지 수동·분사, 후반 절과 최종 보스의 기존 목표 판정을 점검한다.
5. **세이브 왕복**  패치 전 저장에 공급 제외 단어와 기존 일반 다품사 카드가 포함된 경우를 준비한다. 전투 편집 중, 보상 공개 후, 상점 방문 중 저장을 지원하는 지점에서 재개한다. 기존 카드 ID·점수·연마·가격·선택지·시드 및 과거 공격 결과가 유지되어야 한다. 신규 원정에서도 같은 검사를 수행한다. 조작된 카드 ID와 정책 불일치는 기존처럼 검출한다.
6. **화면과 조작**  PC, 태블릿, 모바일 세로·가로에서 실제 손패와 조합대의 크기가 바뀌는 상태를 포함한다. `solutions, healthier, achieved, pictures, dreaming` 등 긴 형태와 과거·p.p. 선택 버튼을 확인한다. 다품사·희귀도 글자 겹침, 버튼 가림, 잘못된 탭, 24장 조합에서의 잘림과 가로 넘침을 점검한다.
7. **회귀**  기존 테스트, 명세의 신규 테스트 및 버전별 저장 호환 테스트를 함께 실행한다. 예전 단어로만 만든 같은 문장의 분석·문법 증거가 의도 없이 달라지지 않아야 한다. 새 원정에서 명시적으로 올린 희귀도의 기본 점수 차이는 허용하고 문법 배율 변화와 구분한다.

## 9. 완료 및 보고

- `npm run validate:data`, `npm test`, `npm run build`를 실행한다. `npm run test:decks`가 구버전만 검사하는 경우 새 정책으로 실행되는 별도 검사도 포함한다. 관련 브라우저와 전투 흐름 검사를 실행하고 사용한 명령·환경·시드 수와 결과를 적는다. 실제 완주와 합성 상태의 문법 검증을 구분한다.
- 완료 보고에는 기준 커밋과 작업 브랜치, 수정 파일, 단어별 추가·재분류·공급 제외와 희귀도 변경, 등록·공급 가능 개수, 4·5형식 집계, 검수 결과, 남은 한계를 포함한다. 실패·미실행 검사와 사유는 `FAIL / NOT RUN`으로 명시한다. 최신 코드와 충돌하지 않는 범위에서 확인된 구현 오류는 수정 후 재검증한다.
- 이후 별도 검토할 과제는 전치사구 전반의 문형 정밀화, 부사 수식 범위, 어휘 확대 이후 실제 보상 분포와 플레이 밸런스다. 전치사 `like`는 현재 채택하지 않는다. 자동으로 다음 패치에 포함하지 않는다.
- 이번 작업에는 전투 UI 재설계, 카드 프레임, 룬·몬스터·스테이지 변경, 배율·경제 조정, 엔딩·명예의 전당·Firebase 연결, 외부 배포가 포함되지 않는다.
