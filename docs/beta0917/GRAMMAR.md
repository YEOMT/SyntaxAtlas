# 0.9.17 분사 판정과 학습 기록

## 검수 범위

PR #99 병합본 `d4b7326`에서 실행한 `../qa17/before/grammar/cases.jsonl`과 동봉한 `BASELINE/grammar/cases.jsonl`의 JSON 레코드 2,930건이 행별로 일치했다. 검사기는 변경하지 않았다. 일반 문장은 전투 1, 쉼표 문장은 전투 17에 실물 카드와 어형을 지정해 제출한다. 아래 건수는 지정 상태 비교이며 자연 원정 승률을 뜻하지 않는다.

### 첨부 검사기

게임 루트에서 다음 순서로 분석했다. 전체 통합 계측은 별도 보고서에 기록한다.

```sh
node ../beta0917-spec/QA/grammar/check.mjs ../qa17-parser-1 --strict
node ../beta0917-spec/QA/grammar/check.mjs ../qa17-parser-2 --strict
```

첫 실행은 종료 코드 1이었다. 문법 등급과 역할 조건은 통과했지만 목적격 오류를 지닌 목적어가 분사의 유효한 근거로 남아 월장석이 두 난이도에서 잘못 발동했다. 목적어 카드의 실제 오류와 종속 역할을 연결한 뒤 두 번째 실행은 종료 코드 0이었다. 난이도 간 문법 차이와 실행 오류는 모두 0건이다.

| 양 난이도 필수 검사 | 건수 | 기준판 미달 | 수정 후 미달 |
|---|---:|---:|---:|
| 기본 판정 | 1,502 | 856 | 0 |
| 레벨·순서 반복 | 840 | 654 | 0 |
| 추가 변형과 오류 대조 | 132 | 108 | 0 |
| 합계 | 2,474 | 1,618 | 0 |

미달은 구버전에 없는 월장석 계약까지 포함한 값이다. 분사 문법 자체의 결함은 반복 레벨과 난이도를 제외하고 본 검사 29개, 변형 54개로 총 83개다. 제출 거절 39개, 제출 후 0점 15개, 완전 판정이나 일부 분사 근거가 사라진 29개가 모두 두 난이도에서 완전 판정을 받고 지정된 형태와 역할에 맞게 발동했다. 어휘 65개 중 조동사를 제외한 63개에 대해 현재분사와 과거분사를 검사했고, 동형 50개에서 과거형을 선택한 완료형 오류는 경미한 감점과 양수 위력으로 보존했다.

### 관찰군 228개 × 2

등급, 주절 문형, 역할, 태그, 오류를 대조했다. 난이도마다 226개의 판정은 같았고 다음 두 입력만 달라졌다.

- `I saw the student running and smiling.`은 5형식 완전 판정을 유지하고 두 번째 목적격보어 smiling도 student에 연결한다.
- `I saw a child working at home, reading a book.`은 과거의 제출 거절을 해소했다. working은 child의 동작, 쉼표 뒤 reading은 주어 I의 동작이다.

수정 후 난이도별로 완전 판정 138개, 경미 오류 8개, 핵심 구조 미완성 82개다. 105개의 관찰 입력에 검사기 참고 플래그가 남는다. 여기에는 자동 생성한 부적절한 동사 용법도 있어 관찰군 전체를 통과로 세지 않았다. `I enjoy read books.`에 과거분사 read를 직접 선택하면 books를 꾸미는 해석이 가능하다. `The game is playing by the student.`은 진행형과 장소 부사구로도 읽히고, `Reading a book, the room is clean.`의 주체가 의미상 어색한지도 구문만으로 확정하기 어렵다. 이 세 입력의 결과는 기준판과 같으며 어휘별 금지 규칙은 추가하지 않았다.

## 구조와 회귀 수정

- 주절과 분사구의 어순을 유지한다. 주절의 실제 주어가 양쪽 어순 모두에서 분사의 주체가 된다. 구문 대표 형태와 다른 독립 수식·보어를 보존하고, 완료·수동 사슬 안의 의존 형태는 추가 집계하지 않는다.
- 병렬 술부는 같은 주체를 공유하더라도 각 카드와 범위를 따로 기록한다. 앞에 붙은 부사와 공유 목적어를 포함해 분석한다. 별도 주어, 허사 주어, 불완전한 병렬, 동명사와 진행형에는 이 규칙을 일괄 적용하지 않는다.
- `I saw he running.`의 오류는 세 번째 he로 표시한다. 판정은 MINOR를 유지하며, 해당 목적어가 지배하는 running은 RECOVERED로 남기므로 월장석 근거가 되지 않는다. `The smiling child saw they running and smiling.`에서는 주어를 꾸미는 첫 smiling만 발동한다. `Seeing him running I smile.`에서는 누락한 쉼표에 한 번만 감점하며, 정상인 내부 running만 발동한다.
- 초기 병렬 수정 후 기존 항구 검사의 두 난이도에서 사역동사 뒤의 잘못된 두 -ing 형태가 명사 수식으로 흡수되었다. 병렬 수식의 시작과 실제 수여 대상을 구별하도록 보완했다. `We make the children reading stories and playing games.`는 두 동사에서 LOCAL 판정으로 장막을 유지한다. 별도 목적어 a gift까지 주면 완전한 4형식이며 두 수식어를 인정하고 장막을 해제한다.

## 추가 검사

```sh
node --test --test-isolation=none --test-reporter=tap tests/beta0917-parser.test.js tests/clause014-language.test.js tests/grammar024.test.js tests/beta0916-actors.test.js tests/beta0916-coordinate.test.js tests/beta0916-fairness.test.js tests/beta0916-grammar.test.js tests/beta0916-review.test.js tests/beta0917-moonstone.test.js
node tests/beta0917-parser-browser.mjs
```

집중 검사에서 발견한 사역동사 회귀 2건을 수정했다. 최종 집중 실행은 131건 통과, 실패·건너뛰기 0건, 종료 코드 0이다. 새 검사에는 양 난이도의 정상 문장 19개씩과 동명사·진행·완료·수동, 독립 주어, 불완전한 구조, 쉼표, 목적격, 사역동사, 항구 장막, 동형 선택, 예전 채점 정책 대조가 포함된다.

Chromium 1440×900 클릭 및 390×844 터치 에뮬레이션에서 실제 제출 결과를 프로필에 반영하고 최근 공격 → 고쳐보기 → 문장 확인 → 판정 정보 복사 미리보기 → 문장 도감을 확인했다. 두 화면의 브라우저 스크립트는 종료 코드 0이었다. `Being helped by a smiling child, he reads a book.`에 대해 생략된 주어 he, 수식 대상 child, 수동 분사구문 표시가 일치했다. 복사본은 1번과 5번 카드를 각각 7번과 6번 카드에 연결한다. 문장 확인 전에는 연습 판정이 표시되지 않는다. 확인 과정에서 전투·프로필 및 localStorage의 값은 변하지 않았다.

대표 화면은 로컬 `.local-validation/beta0917/parser/`의 `1440-practice.png`, `1440-catalog.png`, `390-practice.png`, `390-catalog.png`다. 네 화면을 열어 표시를 확인했다. 이 검사에서 실기기와 운영체제 클립보드 쓰기는 NOT RUN이다.
