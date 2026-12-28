# 동명사·수혜자와 룬 교차 검수

## 새 제출 경로

`tests/beta0915-rune-grammar.test.js`에서 X007~009, X011~014의 문형별 새 변형 2개와 대조문 4개를 검사했다. 난이도 1·2, 첫 전투 신규 및 JSON 복원 후 역순 장착으로 총 72회다. 카드와 장비를 지정한 합성 검사다. 복원 자체는 지정 전에 진행했다. 원정의 자연 획득 확률을 측정하지 않았다. ADD_CARD → SET_FORM → SUBMIT → FINISH_PRESENTATION을 사용했고 선택한 어형, FULL, 실제 근거 카드, 발동 순서와 중복 여부를 확인했다.

| 입력군 | 확인한 판정 |
|---|---|
| enjoy/remember + 부사 + 동명사, good at 뒤의 동명사 | 목적어·전치사 목적어로 구별. 자수정 및 비취 |
| 꿈·목표를 설명하는 보어와 사람의 동작 | 보어에는 자수정, 실제 진행형에는 석영. 두 경우 모두 비취 |
| 동명사 주어 + allow + 수혜자 + 대상 | 토파즈와 자수정. 동작 수식어가 있는 두 변형은 비취까지 적용 |
| allow/find + 수혜자 + 별도 대상, find + 평가 대상 + 형용사 | 전자는 토파즈, 후자는 가넷 |

## 기준판 이후 추가로 재현한 문제

- `I enjoy writing quickly and carefully reading books.` 등에서 앞 동사 뒤의 부사와 다음 동사 앞의 부사를 하나로 묶어 구조 판정에 실패했다. 병렬 술어를 나누는 경계를 부사 파서에 전달한다. 동명사의 목적어·전치사 목적어 변형과 단순 부사 병렬도 확인했다.
- `They allow he a chance.`의 ZERO와 `She finds he a story.`의 5형식 오판을 수정했다. 목적격 대신 사용한 인칭대명사도 수혜자 후보로 판별한다. 실제 어형은 보존하고 4형식 MINOR와 대명사 격 오류 1개를 반환한다. 무생물 수혜자와 목적격보어 대조문도 유지했다.
- `Reading books and writing stories is important.`와 `Running and reading is important.`가 단일 활동으로 분석되어 FULL이었다. 독립적으로 완성된 두 활동에 복수 일치를 적용하고, 하나의 동명사나 둘째 동사를 명사 수식어로 읽는 경쟁 해석을 배제했다. 주절 수일치만 MINOR로 진단한다. 공동 목적어를 갖는 병렬 동사구와 쉼표가 필요한 분사구문을 구별한다.
- 새 판정은 0915 문법 레지스트리의 새 룬 정책에서만 적용한다. 기존 영수증 레지스트리로 해석한 대표 3건에서 이전 등급 및 문형을 별도로 대조했다.

## 실행 결과

```sh
node --test --test-reporter=spec tests/beta0915-rune-grammar.test.js tests/beta0915-frames.test.js tests/beta0915-credit.test.js tests/beta0915-boss.test.js
```

Node 24.19.0에서 30/30 통과, 실패·건너뜀 0, 종료 코드 0. 처음에는 영수증 대조 검사에 원정 상태 대신 버전 문자열만 전달해 부분점수 정책이 선택되지 않았다. 실제 새 원정 상태를 전달하도록 검사 입력을 수정하고 같은 기대값으로 재실행했다.

## 동봉 자료의 문맥 검토

[grammar.csv](REVIEW/grammar.csv)의 관리 번호는 동봉된 검사기 출력에서 머리글을 제외한 순번이다. ‘기존’ 열은 패키지 작성 당시 관측치다. 패치 직전 실제 기준은 `68a3291`이다. Node 24.19.0의 `node --input-type=module`로 `runs/before`와 `runs/after`의 `gerund/results.csv`와 `verbs/cases.csv`를 읽어 행별 전체 값을 대조했다. 동명사 1,990행과 동사 503행에서 차이 0건이다. 이 중 검토 대상 547개는 원문·머리말·유형을 대조한 뒤 아래처럼 구분했다. 자동 통과 수에는 넣지 않았다.

| 구분 | 건수 | 검토 기준 |
|---|---:|---|
| 구조 확인 | 491 | 등록된 용법과 성분 분석이 일치한다. 명확한 미완성문과 구조 오류의 감점도 포함한다. |
| 문맥 의존 | 46 | 소유 한정사와 목적격, 대화에서의 생략, 부정사의 의미상 주어 등 문맥에 따라 읽기가 다르다. |
| 후속 검토 | 8 | G1956의 관람 활동과 명사 수식, V0278·V0419의 keep + 역할, V0300·V0307의 목적 부정사, V0395·V0463·V0479의 a chance와 동사 의미 결합 |
| 미지원 | 2 | V0292와 V0391은 UNSUPPORTED로 유지한다. ZERO나 정문 통과로 집계하지 않았다. |

- 정의 명사 6종 × 63개 머리의 보어 378건은 각 머리가 같은 C_HOBBY의 범위까지 대조했다. 378개 모두 동명사 주격보어 1개다. 계획이 효과를 낸다는 뜻의 *My plan is working.*과 같은 진행 독해는 문맥 한계로 기록했다.
- 모호한 복수 5건 중 4건은 명사 수식 해석, G1954는 한정사를 포함한 동명사 주어의 수일치 오류다. 전자의 FULL은 동명사로서 복수 일치를 허용했다는 뜻이 아니다.
- 동사 164건은 문맥 24건, 목적 부정사 10건, 단독 65건, 수혜자 후보 65건이다. 빈도가 낮은 의미 조합을 자동으로 교실용 정문 예시로 추천하지 않는다. 예를 들어 *I eat him to read.*에 SVO와 주어의 목적 부정사가 분석되더라도 지극히 부자연스럽고 him에게 읽으라고 시키는 문형의 근거가 되지 않는다.
- 동봉 `verbs/check.mjs`는 위치 없는 진단에도 `i.position+1`을 출력한다. 검토행 중 `@NaN` 55건은 원문을 `snapshotFromText` → `analyzeSentence`로 다시 읽어 모두 등급 일치와 position 부재를 확인했다. CSV 원값을 보존했다. 누락된 성분의 위치를 임의로 특정하지 않았다.

## 항구 7전 경합

[harbor.csv](REVIEW/harbor.csv)는 ‘수정 전’에 실제 68a3291의 결과를 쓴다. H43의 동봉 원자료에는 4형식이 있었으나 이 기준판에서 이미 5형식으로 교정되어 있었다. 양쪽 QA의 `harbor/results.csv`에서 수동 8개 행은 모든 값이 같았다. 자동 82/82와 별도로 H01·H43·H44·H45 각 두 난이도를 검토했다. 교사와 친구는 역할이고 책은 선물을 받는 수혜자가 될 수 없다. 8건 모두 독립된 전달 대상이 없어 SVOC만 인정한다. 무룬과 토파즈·가넷 동시 장착에서 장막이 유지되었다. 동봉 검사는 두 룬 Lv.1이며, 추가 대조는 두 룬 Lv.3이다. 학생 안내는 `verdict(learningRecord(result))`의 해석 근거와 원판정의 예시를 확인했다.

추가 대조는 저장소 루트에서 아래와 같이 실행할 수 있다. 실제 확인에서는 `node --input-type=module`로 CSV 원문을 순회하여 16회 제출하고, 아래의 검사와 함께 명사구 경계·이전 QA 수치도 대조했다.

```sh
node --input-type=module <<'NODE'
import assert from 'node:assert/strict'
import {attack} from './tests/helpers/attack098.js'
for (const text of ['He makes children the teachers','He makes the book a gift',
                    'I make you a friend','She makes him a friend']) {
  for (const d of [1,2]) {
    const base=attack(d,7,text)
    const both=attack(d,7,text,{runes:['svoo','svoc']})
    assert.deepEqual(base.analysis.interpretation,both.analysis.interpretation)
    assert.equal(both.analysis.interpretation.selected,'SVOC')
    assert.equal(both.analysis.interpretation.alternative,null)
    assert.deepEqual(both.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),['rune.svoc'])
    for (const r of [base,both]) {
      assert.equal(r.credit.grade,'FULL')
      assert.ok(r.bossStateAfter.active)
      assert.equal(r.finalPower,Math.floor(r.preBossScore/(d===1?2:4)))
    }
  }
}
NODE
```
