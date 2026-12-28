# 동명사구의 범위와 교정

## 기준판의 실패 지점

0.9.15의 `frame.svoc.*`은 우선 일반 목적어 명사구를 찾았다. 주어·목적어·보어·전치사 목적어로 쓰는 동명사는 이미 일부 지원했지만, 뒤에 보어가 남는 목적어 자리로 그 분석을 넘기지 못했다.

| 입력 | 변경 전 | 처리 |
|---|---|---|
| I find reading a book interesting. | 부분점수 LOCAL. reading 뒤의 명사구를 독립 성분으로 읽으면서 활동 전체가 사라졌다. | reading a book이 목적어, a book은 reading의 목적어, interesting은 바깥 보어다. |
| The teacher makes solving problems easy. | 일반 명사구만으로 solving에서 시작해 problems까지 소비하지 못해 0점이었다. | solve가 목적어를 실제로 가지는 해석을 만든 뒤 easy를 형용사 보어로 연결한다. |
| I expect solving this problem to take time. | 이중 경계에서 동명사 목적어와 뒤의 to부정사를 연결하지 못했다. | this problem은 solve, time은 take에서 따로 검사한다. |
| I am tired of his playing games. | 전치사 뒤에서 소유사와 분사를 명사 수식으로 읽어 자수정 근거가 없었다. | 행동 주체와 전치사 목적어인 활동을 한 구로 묶고 동명사 머리와 증거 카드를 보존한다. |
| I like the book that she enjoys reading. | 하위 활동의 목적어가 관계절 밖의 선행사와 연결되지 않았다. | 실제 목적어가 빈 하위 동사 한 곳에만 연결한다. 간접목적어가 남는 4형식도 확인한다. |

## 공통 규칙

- 어휘 데이터가 허용하는 문형에서만 활동 목적어 후보를 더한다. find·make는 형용사 또는 활동을 설명하는 명사구, expect·want는 to부정사, see는 as 역할 구문이다. picture는 직접 활동 목적어와 기존 목적어+분사 해석을 구별한다. like에 있던 의미상 주어 지원을 remember·enjoy와 전치사 뒤로 확장했다.
- 구의 시작, 끝, 형태, 주체, 의존 관계와 깊이를 구별하는 기존 비정형절 캐시를 분석 한 번 동안 공유한다. 짧은 후보를 지우지 않고, 동일 조건에서는 뒤의 수식어까지 처리한 구를 선호한다. 외부 형용사에 붙을 수 있는 정도부사는 형용사구와 함께 읽는다. 예를 들어 writing a story 뒤의 really easy는 하나의 설명이지만, solving the problem 뒤의 quickly는 안쪽 동작을 수식할 수 있다.
- 활동을 서술할 수 있는 명사와 목적어로 쓰는 명사를 구분한다. I find reading a book, I find helping him에서는 book이나 him을 임의로 활동에 대한 평가로 바꿔 5형식 보상을 만들 수 없다. I find teaching children은 teaching이 children을 수식하는 별도의 기존 3형식도 가능하다. 그렇다고 5형식이나 동명사 보상이 생기지는 않는다.
- go의 활동 표현과 come의 이동 방식은 진행형과 구분한다. 기존 동사에 무제한으로 분사 결합을 허용하지 않는다. become은 상태·직업을 보존하고 진행형의 be처럼 쓰지 않는다. 영어 일반의 모든 활동 보어나 관용적 결합까지 확장한 것은 아니다.
- 주격 한 단어 오류는 대명사 위치에 목적격과 소유격을 안내한다. 수 일치·관사·격은 한 원인에 한 번만 감점한다. 동명사구 뒤에 be만 남으면 미완성 부분을 지목한다. 정상적인 5형식 활동에는 실제 선택된 목적어와 보어를 함께 설명한다.

## 한 표면형과 두 어형

동봉된 `QA/focus/check.mjs`의 FIND-EXT-12는 *I have found working with children interesting*에 FULL을 기대한다. 문자열에서 초기 카드를 만드는 검사 도구는 found에 표면이 일치하는 첫 번째 어형 `form.find.past`를 고르고 SET_FORM으로 이를 명시한다. 명시한 과거형은 완료형에 필요한 과거분사가 아니다. 검수표의 어형과 제출·기록·고쳐보기에서 동일한 ID를 확인할 수 있다.

두 난이도에서 실제 `form.find.pp` 선택도 별도로 검사했다. 동일 철자의 과거형은 한 곳만 AUXILIARY_FORM_REQUIRED, 과거분사는 FULL이다. 두 경우 모두 바깥 5형식, 안쪽 동명사와 가넷·자수정이 구별된다. *We have found teaching students useful*에서도 똑같다. 원본 검사의 기대 등급, 어형, 문구와 ID는 수정하지 않았다. 검사 자료에서 의도한 어형을 명시하는 문제는 패키지 관리자가 결정할 항목으로 남긴다.

## 재현 방법

`tests/beta0916-grammar.test.js`에서 find, make, expect, want, see 각각 새로운 정상 5개, 반례 3개를 양쪽 난이도에서 검사한다. 정문 25개에 첫 전투와 #42, 미장착·정방향·역방향을 교차해 300회 제출한다. 동일 어형, 트리, 안쪽 동사의 목적어, 외부 목적어·보어의 분리, 주절 문형, 룬 발동 순서, 중복 제출·정산 거부를 단언한다. 별도 검사로 that절, 관계절, 간접의문문, 부정사, 의미상 주어, 측정한 수식 범위, 4형식·5형식 항구 장막과 고쳐보기까지 확인한다. 카드와 장비를 지정한 통합 검사다.

`tests/beta0916-bounds.mjs`는 24장짜리 중첩문, 끝 성분을 끊은 대조문, 분사형만 반복한 입력을 각 12회 분석한다. heapUsed 증가는 해당 호출 전후의 관측값이다. 누적 할당량이나 기기 전체 메모리로 해석하지 않는다.
