# v0.19.0 어휘·문형 검수표

작성일: 2026-12-10. 기준 main: `ddb0162c861df91339582bb041295378f873369f` (v0.18.6). 작업 브랜치: `codex/v0.19.0-vocabulary-pools`.

이 문서는 명세, 실제 등록 데이터와 집중 언어/카드 검사의 대조 결과다. 전체 회귀·빌드·브라우저 결과는 별도 최종 보고서에서 확인한다. 아래 자동화는 지정 상태 검사이며 자연 원정 완주나 실기기 결과가 아니다.

## 1. 적용 경계

- 신규 WORD 정의는 162종에서 209종으로 **47종 증가**했다. 기존 picture의 동사 용법은 같은 물리 카드에 연결하므로 신규 카드 수에 포함하지 않는다.
- `vocabulary.0.19.0`은 새 원정 생성 시에만 고정한다. 언어/시작 덱 생성 버전은 `0.19.0`, 원정/저장/캠페인 계약은 기존 `0.14.0`을 유지한다. 기존 연마·희귀도 점수 정책과 playFeedbackPolicy도 유지한다.
- 새 레지스트리는 구 `clause014Registry`를 복제해 확장한다. 정책 없는 구원정은 기존 레지스트리를 사용하며 저장을 읽을 때 정책을 자동 부여하지 않는다.
- 검수 JSON은 `tests/fixtures/vocabulary019-qa.json`에 원본 그대로 보관한다. production에서 이 파일을 import하거나 문장을 정답 목록으로 비교하지 않는다.
- 아래의 **초급/중급/고급은 어휘 밴드**, **일반/고급/희귀는 카드 희귀도**다. 어휘 고급이라는 이유로 희귀 카드가 되지 않는다.

## 2. 신규 독립 카드 47종

### 명사 16종

| 어휘 | 밴드 | 등록 뜻 | 가산성·형태 | 희귀도 |
|---|---|---|---|---|
| family | 초급 | 가족 | 가산 family / families | 일반 |
| money | 초급 | 돈 | 불가산 money | 일반 |
| habit | 중급 | 습관 | 가산 habit / habits | 일반 |
| dream | 중급 | 꿈 | 가산 dream / dreams; 동사 겸용 | 고급 |
| goal | 중급 | 목표 | 가산 goal / goals | 일반 |
| chance | 중급 | 기회 | 가산 chance / chances | 일반 |
| effort | 중급 | 노력·시도 | 개별 시도의 가산 effort / efforts | 일반 |
| skill | 중급 | 기술·기능 | 개별 기술의 가산 skill / skills | 일반 |
| courage | 고급 | 용기 | 불가산 courage | 일반 |
| freedom | 고급 | 자유 | 불가산 freedom | 일반 |
| attitude | 고급 | 태도 | 가산 attitude / attitudes | 일반 |
| duty | 고급 | 의무·근무 | 가산 duty / duties; on duty 예외 | 일반 |
| purpose | 고급 | 목적 | 가산 purpose / purposes; on purpose 예외 | 일반 |
| justice | 고급 | 정의 | 불가산 justice | 일반 |
| solution | 고급 | 해결책 | 가산 solution / solutions | 일반 |
| patience | 고급 | 인내심 | 불가산 patience | 일반 |

family는 단수 집합명사 뜻을 등록했다. effort/skill의 모든 불가산 용법을 포괄하지 않으며, duty/purpose의 관사 없는 허용은 등록된 `on + 명사` 문맥으로 제한한다. 다른 가산 명사의 관사 규칙을 완화하지 않는다.

### 동사 12종

활용형 순서는 원형 / 3인칭 단수 / 과거 / 과거분사 / -ing다. 과거와 과거분사의 철자가 같아도 Form ID는 다르다.

| 어휘 | 밴드 | 뜻 | 활용형 | 등록 문형 | 희귀도 |
|---|---|---|---|---|---|
| buy | 초급 | 사다 | buy / buys / bought / bought / buying | SVO, SVOO | 고급 |
| meet | 초급 | 만나다 | meet / meets / met / met / meeting | SV, SVO | 일반 |
| teach | 초급 | 가르치다 | teach / teaches / taught / taught / teaching | SV, SVO, SVOO, SVOC-to | 고급 |
| bring | 중급 | 가져오다 | bring / brings / brought / brought / bringing | SVO, SVOO | 고급 |
| lend | 중급 | 빌려주다 | lend / lends / lent / lent / lending | SVO, SVOO | 고급 |
| invite | 중급 | 초대하다 | invite / invites / invited / invited / inviting | SVO, SVOC-to | 고급 |
| accept | 중급 | 받아들이다 | accept / accepts / accepted / accepted / accepting | SVO | 일반 |
| admire | 고급 | 존경하다 | admire / admires / admired / admired / admiring | SVO | 일반 |
| reject | 고급 | 거절하다 | reject / rejects / rejected / rejected / rejecting | SVO | 일반 |
| reduce | 고급 | 줄이다 | reduce / reduces / reduced / reduced / reducing | SVO | 일반 |
| achieve | 고급 | 이루다 | achieve / achieves / achieved / achieved / achieving | SVO | 일반 |
| expect | 고급 | 예상하다·기대하다 | expect / expects / expected / expected / expecting | SVO, to부정사 목적어, 명시적 that절 목적어, SVOC-to | 고급 |

SVOC-to는 `목적어 + to + 원형`이다. teach/invite/expect에 목적어 뒤 원형만 오는 문형을 허용하지 않는다. expect의 내용절은 명시적 that을 요구한다. buy의 수여 전치사는 for, teach/bring/lend는 to다. 수동태는 등록한 목적어 승격 경로만 사용하며 buy의 간접목적어 승격은 추가하지 않는다.

### 형용사 13종

`more / most`는 독립된 실제 카드를 조합하는 기존 방식이다.

| 어휘 | 밴드 | 뜻 | 비교 형태 | 희귀도 |
|---|---|---|---|---|
| nice | 초급 | 좋은·친절한 | nicer / nicest | 일반 |
| clean | 초급 | 깨끗한 | cleaner / cleanest; 동사 겸용 | 고급 |
| bright | 초급 | 밝은·영리한 | brighter / brightest | 일반 |
| honest | 중급 | 정직한 | more / most honest | 일반 |
| brave | 중급 | 용감한 | braver / bravest | 일반 |
| healthy | 중급 | 건강한 | healthier / healthiest | 일반 |
| careful | 중급 | 조심스러운 | more / most careful | 일반 |
| simple | 중급 | 간단한 | simpler / simplest | 일반 |
| valid | 고급 | 타당한·유효한 | 원급만 등록 | 일반 |
| stable | 고급 | 안정적인 | more / most stable | 일반 |
| equal | 고급 | 동등한 | 원급만 등록 | 일반 |
| logical | 고급 | 논리적인 | more / most logical | 일반 |
| sincere | 고급 | 진심 어린 | more / most sincere | 일반 |

valid/equal은 이번에 선택한 대표 뜻에서 비교급·최상급을 제공하지 않는다. 일반 영어에서 가능한 모든 의미와 비교 용법의 불가능을 선언하는 것은 아니다.

### 부사 6종

| 어휘 | 밴드 | 뜻 | 등록 위치 | 비교 형태 | 희귀도 |
|---|---|---|---|---|---|
| again | 초급 | 다시 | 문장 끝 | 원급만 | 일반 |
| soon | 중급 | 곧 | 문장 앞, 일반동사 앞, 조동사 뒤, 끝 | 원급만 | 일반 |
| easily | 중급 | 쉽게 | 일반동사 앞, 조동사 뒤, 끝 | more / most easily | 일반 |
| deeply | 고급 | 깊이 | 일반동사 앞, 조동사 뒤, 끝 | more / most deeply | 일반 |
| firmly | 고급 | 단호하게·굳게 | 일반동사 앞, 조동사 뒤, 끝 | more / most firmly | 일반 |
| widely | 고급 | 널리 | 일반동사 앞, 조동사 뒤, 끝 | more / most widely | 일반 |

신규 부사는 모든 형용사·부사를 수식하는 범용 정도부사로 등록하지 않았다. 문장 전체와 중첩 수식의 확장은 별도 검토 대상이다.

## 3. 기존 어휘 재분류 11종과 공급 제외

| 기존 밴드 → 새 밴드 | 어휘 전체 목록 |
|---|---|
| 중급 → 초급 | story, gift |
| 고급 → 중급 | create, improve, develop, change, protect, culture, decision, result, method |

change의 변경 대상은 물리 카드의 주 어휘인 동사 밴드다. 겸용 보조 명사 어휘의 기존 CORE 표기는 별도 정의로 유지한다.

| 대상 | 새 원정 정책 | 보존 사항 |
|---|---|---|
| information, technology, environment, interesting | 시작 후보·보상·상점 및 다른 신규 지급 후보에서 제외 | 정의/형태/뜻 삭제 없음. 구원정의 실물 사본·연마·기존 공개 보상/상품 유지 |
| look, room | 0.12.1부터 적용한 공급 제외 유지 | 기존 정의/기록 유지. 새로운 대체 단어 추가 없음 |
| like | 기존 동사 전용·일반 희귀도 유지 | 전치사 like, love 추가/교체 없음 |
| game | 기존 그대로 | 이번 패치의 교체/삭제 대상 아님 |

시작 덱의 신규 동사를 고정 동사 슬롯에 삽입하지 않는다. 28장과 기존 수준별 동사 8장 구조를 유지하며 새 명사·형용사·부사는 해당 밴드의 기존 무작위 슬롯 후보에 들어간다. 보상·상점은 어휘 모드 공통 후보 풀이다. 이 표는 데이터/호출 경계 확인이며 실제 공급·시드 실행 결과는 정책 검사 보고에 구분한다.

## 4. 다품사 카드 13종의 실제 형태·희귀도

모두 하나의 `card.*` ID를 유지한다. 추가 용법은 secondaryLexemeIds로 연결하며 문장 구조가 제출 후 역할을 정한다. 같은 표면형은 선택창에서 합치되 과거/과거분사의 별도 선택은 유지한다. 표시용 합침은 물리 카드 복제나 이중 채점이 아니다.

| 카드 | 역할별 지원 형태 | 기존 → 새 희귀도 |
|---|---|---|
| help | 동: help / helps / helped(과거) / helped(p.p.) / helping; 명: help(불가산) | 고급 → 고급 |
| work | 동: work / works / worked(과거) / worked(p.p.) / working; 명: work(일, 불가산) | 일반 → 고급 |
| change | 동: change / changes / changed(과거) / changed(p.p.) / changing; 명: change / changes(기존 가산·불가산 정책) | 일반 → 고급 |
| plan | 명: plan / plans; 동: plan / plans / planned(과거) / planned(p.p.) / planning | 일반 → 고급 |
| answer | 명: answer / answers; 동: answer / answers / answered(과거) / answered(p.p.) / answering | 일반 → 고급 |
| watch | 동: watch / watches / watched(과거) / watched(p.p.) / watching; 명: watch / watches | 고급 → 고급 |
| show | 동: show / shows / showed / shown / showing; 명: show / shows | 고급 → 고급 |
| hard | 형/부: hard / harder / hardest | 일반 → 고급 |
| fast | 부/형: fast / faster / fastest | 일반 → 고급 |
| well | 부/형: well / better / best; 형용사는 기존 be/feel 서술 용법 범위 | 일반 → 고급 |
| clean | 형: clean / cleaner / cleanest; 동: clean / cleans / cleaned(과거) / cleaned(p.p.) / cleaning | 신규 고급 |
| dream | 명: dream / dreams; 동: dream / dreams / dreamed(과거) / dreamed(p.p.) / dreaming | 신규 고급 |
| picture | 명: picture / pictures; 동: picture / pictures / pictured(과거) / pictured(p.p.) / picturing | 일반 → 고급 |

clean의 주 품사/색은 형용사, dream/picture는 명사다. clean은 목적어를 받는 동사, dream은 자동사(기존 일반 전치사구로 dream of 연결), picture는 목적어를 받는 상상하다로 제한했다. picture에 목적어 + -ing 지각 구문을 추가하지 않았다. dreamt는 등록하지 않았다.

신규 동사 buy/teach/bring/lend/invite/expect도 고급이다. 기존 allow/solve/protect 등 범위 밖 카드의 희귀도는 바꾸지 않았다. 같은 과거/과거분사 철자, dreams/pictures의 복수/3인칭 동형이 실제 선택·저장 후에도 구분되는지 집중 검사했다.

## 5. 4형식·5형식 전후 목록

실제 runtimeReady Sense의 Frame binding을 기준으로 lemma를 중복 없이 집계했다. 미래 지원용 binding은 제외한다.

| 유형 | 변경 전 | 변경 후 |
|---|---|---|
| SVOO | **5**: give, make, send, show, write | **9**: bring, buy, give, lend, make, send, show, teach, write |
| SVOC 계열 | **13**: allow, feel, find, have, help, keep, like, make, need, notice, see, want, watch | **16**: allow, expect, feel, find, have, help, invite, keep, like, make, need, notice, see, teach, want, watch |

SVOC 계열은 bare/-ing/to/AP/NP 등 동사별 허용이 다르다. 위 목록을 근거로 모든 목적격 보어를 모든 동사에 허용하지 않는다. 지역·룬·장막과 사막 지원 판정은 기존 Frame 근거를 사용하되, 원정의 어휘 레지스트리를 전달해 신규 동사도 같은 경로에 참여한다.

## 6. 직접 문법 수정과 보존 경계 검토

honest의 관사 검사는 **a/an 다음 실제 표면 단어**가 honest일 때만 묵음 h를 처리한다. healthy/happy/habit와 기존 useful/usually 예외를 유지한다. `a more honest ...`의 관사 바로 다음은 more이므로 a가 맞으며 honest만 멀리 찾아 an을 강제하지 않는다. 문장 전체 하드코딩이나 전체 h 단어의 규칙 완화는 없다.

읽기 전용 production diff 검토에서 확인한 연결은 다음과 같다.

| 경계 | 확인한 구현 |
|---|---|
| 레지스트리 | `registryForVersion(run)`은 명시적인 vocabularyPolicy가 있는 원정만 새 어휘를 선택. 구 레지스트리는 동결 유지 |
| 실제 조합대/형태 | 카드 정의·secondary 형태·스냅샷은 같은 원정 레지스트리를 사용. snapshot에 languageVersion 0.19.0 보존 |
| 점수/쉼표 | 기존 분사구문 ×1.6과 쉼표 감점 ×0.9의 적용 분기에 0.19.0도 포함. 새 배율 추가 없음 |
| 보스/영수증 | 기존 구조 근거와 영수증 재검증에 원정 레지스트리 전달. 원정 버전만 보고 구 언어로 재해석하지 않음 |
| 사전/학습기록 | 선택된 어휘 역할의 뜻 사용. 학습기록에 새 언어 정책과 기존 분사구문/쉼표 근거 보존 |
| 저장/최고공격 | 정책·manifest·generator·언어·공격 영수증의 불일치 거부. 최고 공격 snapshot도 어휘 정책과 언어를 함께 보존 |
| 보상/상점/지급 | 새 정책 공급 제외를 적용하고 구 상품/보상은 구 레지스트리로 유지. 가격·룬·전투 정책은 기존 버전 사용 |

위 표의 코드 검토를 자연 플레이 검증으로 집계하지 않았다. 기존 카드의 동일 실물 ID·희귀도·연마를 맞춘 old014/new019 점수 비교를 별도로 실행했다. 따라서 의도된 새 희귀도 변경과 무관한 점수 퇴행을 구분할 수 있다.

## 7. 실제 집중 검사 결과

실행 명령:

```text
node --test --test-reporter=tap tests/vocabulary019-language.test.js tests/vocabulary019-cards.test.js
```

종료 코드 **0**, **146 PASS / 0 FAIL / 0 SKIP / 0 TODO**. 실행 로그: `.local-validation/v0190/language-cards-final2.log` (로컬 보존).

| 검사 | 실제 결과·근거 |
|---|---|
| 제공 QA 120문장 | 120/120 기대값 일치. 정상 108, 감점 가능 9, 핵심 실패 3. 원본 status/frame/hit/issue/POS 기대값 유지 |
| 120문장의 실물 스냅샷 | 텍스트 분석뿐 아니라 독립 instanceId·실제 formId의 카드로 createSentenceSnapshot 후 재분석. 반복 단어는 서로 다른 사본 사용 |
| Controller 실제 명령 17사례 | ADD/SET_FORM/순서 편집/저장·로드/SUBMIT/룬/FINISH. dream·picture·clean 다품사, 불규칙 과거/p.p., 4형식·수동·5형식 포함 |
| 실패 공격 3사례 | teaches us read / expect him come / invite him play를 INVALID_CORE로 정산. 피해 0, 카드/턴 1회 소모, SVOC 룬 미발동, 중복 명령 무효 |
| 물리 카드 보존 | CARD_BASE는 제출 사본당 한 번, 올바른 희귀도/연마 적용, 제출 후 버린 더미·전체 소유 ID 보존. duplicate instance는 ENGINE_ERROR |
| 기록/멱등성 | 새 영수증 언어 0.19.0, 학습기록·저장 readback, 중복 SUBMIT/FINISH 무효, 제출의 RNG 변동 없음 |
| 기존 언어·점수 | 기존 어휘 사례의 판정/근거 비교, 동일 실물 카드의 점수 timeline·쉼표·Fate·Surface/Deep 근거 비교 PASS |
| 형태 모델 | 꿈/그림의 복수·3인칭 동형 병합, 과거/p.p. 구분, clean 비교급, dreamt 미등록 PASS |

QA 원본 SHA256: `9CB7D4A3782585E527AB75725BFD2552B5C3B33C3FEF4EB0E0010CFC79F0F6FA`.

추가한 구 레지스트리 비교 검사 초안에서 picture의 명사 역할 메타데이터와 새 동사 지원까지 '전후 완전 동일'로 비교해 실패한 적이 있다. 이는 원본 120개 기대값의 실패가 아니다. 최종 검사는 명사 역할의 의미·구조를 비교하면서 새 역할 메타데이터만 분리하고, picture 동사는 별도 전후 차이 검사로 명시했다. 원본 JSON의 기대값이나 게임 판정 허용치를 완화하지 않았다.

## 8. 확인된 제한과 후속 문법 검토

- 120개 계약 사례에는 남은 실패가 없다. 이것은 전체 영어 문법의 완전 지원을 뜻하지 않는다. 새 어휘의 의미 범위·가산성·부사 위치는 위 표의 등록 범위다.
- 전치사 like는 추가하지 않았다. 기존 0.14.0에서도 `She is like me.`가 `VALID_WITH_ISSUES / frame.svo / AUXILIARY_FORM_REQUIRED`로 나오는 경로가 재현된다. 이것은 like 동사 해석의 기존 보정이며 전치사 like 지원 증거가 아니다. `I feel like reading.`과 `He runs like a child.`는 기존과 새 정책에서 핵심 실패다. 전치사 like와 그 오인 보정은 별도 문법 패치 검토 대상이며 이번 범위에서 바꾸지 않았다.
- 수동의 표면 문형/원형 문형 구분은 기존 엔진을 따른다. taught 목적어-to 수동 사례가 표면 SVC로 나오는 것을 원형 SVOC 지원과 혼동하지 않는다.
- family의 집합명사 복수 일치, effort/skill의 추가 불가산 뜻, 제한된 부사의 더 넓은 수식 범위, expect의 생략 that 등은 이 패치에서 새로 확장한 기능이 아니다. 미등록 의미를 기존 성공 사례에서 추측해 보편적으로 허용하지 않는다.
- 이 문서 담당 집중 검사에서 **자연 50전투 완주·실기기 터치/청취는 NOT RUN**이다. PC/태블릿/모바일 브라우저, 다중 seed, 공급·구저장 전체 결과와 최종 npm 명령은 별도 최종 보고서의 실제 실행 결과를 따른다.

검수 근거: [어휘 등록](../src/data/language/vocabulary019.js), [원정 어휘 정책](../src/data/vocabularyPolicy.js), [언어 검사](../tests/vocabulary019-language.test.js), [실물 카드 검사](../tests/vocabulary019-cards.test.js), [데이터 검사](../tests/vocabulary019-data.test.js), [시드·공급·저장 검사](../tests/vocabulary019-policy.test.js).
