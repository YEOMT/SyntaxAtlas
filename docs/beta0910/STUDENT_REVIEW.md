# PR #90 학생 문장 추가 검수

처음 제출한 [ea7c3e6](https://github.com/YEOMT/SyntaxAtlas/commit/ea7c3e607de01259a48f4572802c362abd8b336b)과 이번 수정본에 같은 카드와 형태를 제출했다. 학생이 만들 법한 학교·가족·친구·선물·일상 문장과 오류 대조문을 작성했다. 실제 학생의 답안이나 사용 기록은 수집하지 않았다.

- [검수 문장과 형태](../../tests/fixtures/beta0910-student.tsv) 216개 중 213개가 기존 인계 630문장과 독립 243문장에 없었다. 기존 문장 3개도 대조용으로 넣었다. 중복은 대소문자와 구두점을 제거해 확인했다.
- [432회 전후 비교표](student.csv)는 난이도 1·2에서 전투 번호, 실제 카드의 형태, 기대 조건을 고정한 결과다. 모든 행에서 선택한 형태 ID가 전후 일치했다. 각 난이도에서 **148/216 → 216/216**이다. 처음부터 일치한 296회도 모두 유지됐다.
- 표의 일치 기준은 인계 검사기의 기대 등급과 전투 조건이다. 일부 조건은 부분점수 구간을 폭넓게 허용한다. 별도 [컨트롤러 회귀 검사](../../tests/beta0910-student.test.js)에서 세부 등급, 오류 수·위치, 교정 재분석, 실제 품사와 문형, 룬 이벤트, 지역 보너스, 보스 상태까지 확인했다. 점수와 보상 배율은 바꾸지 않았다.

| 불일치 유형 | 서로 다른 문장 | 두 난이도 합계 | 수정 후 |
|---|---:|---:|---|
| 올바른 문장이 0점 | 15 | 30 | 모두 FULL |
| 올바른 문장에 감점 | 2 | 4 | 모두 FULL |
| 고칠 수 있는 문장이 0점 | 15 | 30 | 오류에 맞게 부분점수 |
| 틀린 문장이 무감점 통과 | 36 | 72 | 오류에 맞게 감점 |
| 합계 | 68 | 136 | 불일치 0 |

수정 후 전체 분포는 FULL 268, MINOR 76, LOCAL 66, FRAGMENT 10, ZERO 12였다. `I can and.`나 `A teacher a book.`처럼 핵심 술어가 성립하지 않는 나열에는 점수를 주지 않았다. 이 비율은 결함을 찾아내기 위해 구성한 표본에서 나온 값이다.

추가로 [주어·시제·대상·수식어를 바꾼 288문장](../../tests/beta0910-cross.mjs)을 기본 파서로 전후 비교했다. 앞의 216개와 인계 630개, 독립 243개에 겹치는 문장이 없다. 이 검사는 전투나 난이도별 제출 수에 합산하지 않았다.

| 288문장 비교 | 최초 제출판 | 수정 후 |
|---|---:|---:|
| 세부 등급과 지정한 구조 검사 모두 일치 | 160 | 288 |
| 잘못된 문장에 FULL | 72 | 0 |
| 정상 문장에 ZERO | 20 | 0 |
| 부분점수 대상에 ZERO | 12 | 0 |
| 한 오류에 더 큰 감점 | 12 | 0 |
| 등급은 FULL이지만 의도한 구문 해석 불일치 | 12 | 0 |

## 학생에게 달라지는 판정

아래 수치는 비교표의 난이도 1 최종 위력이다. 별도 룬 장착 검사의 위력과 구분했다.

| 제출 | 수정 전 | 수정 후 | 해석·피드백 |
|---|---|---|---|
| I am a student and very happy. | ZERO 0 | FULL 191 | 한 주어와 be를 공유하는 명사구·형용사구를 각각 보어로 인정 |
| My teacher is a big help to me. | MINOR 191 | FULL 239 | 도움이 되는 사람을 가리키는 보어에서 가산 용법 인정 |
| I made my teacher work. | FULL 277 | FULL 314 | 두 번째 목적어로 잘못 읽은 work를 원형 목적격보어로 교정 |
| A watches is good. | LOCAL 83 | MINOR 102 | watches를 watch로 바꾸면 주어와 동사의 수도 일치하므로 한 번만 감점 |
| They plays a games. | LOCAL 81 | LOCAL 81 | 독립적인 두 오류는 각각 표시 |
| I gave a gift my friend. | FULL 346 | MINOR 50 | 잘못된 수여 순서에 4형식 보너스를 주지 않고 7전 장막 유지 |
| I gave my teacher my book. | FULL 362 | FULL 362 | 올바른 수여 순서와 장막 해제 유지 |
| She was made work. | FULL 309 | LOCAL 66 | 수동 사역에서 work 앞 to 누락 표시 |
| She was made to work. | FULL 530 | FULL 530 | 올바른 수동 사역과 수동태 인정 |
| I know that he enjoys work hard. | FULL 473 | LOCAL 114 | 주절은 인정하고 내용절의 동명사 오류만 지적. 42전 회복을 저지하지 않음 |
| He can happy. | ZERO 0 | LOCAL 42 | can 뒤 be를 넣어 완전한 술어가 되는지 재검증 |
| She runs very good. | ZERO 0 | MINOR 56 | 동작을 수식하는 자리에서 부사 well을 안내 |

- 명사 복수형과 동사 3인칭 단수형의 철자가 겹치는 watch·plan·picture·show·dream·answer는 실제 명사구의 수를 바꿔 재분석한다. 관사와 동사의 문제가 함께 해결되는지 검사한다. 기존 부분점수 허용 검사만으로 놓칠 수 있는 중복 감점 6문장 × 2난이도를 별도로 확인했다.
- `I enjoy work.`와 `I need help quickly.`에는 명사 해석을 보존했다. 작업 중 행위 명사 뒤의 부사를 지나치게 제한한 문제가 있어, 바깥 동사를 꾸밀 수 있는 부사를 보호한 뒤 회귀 문장을 추가했다. 여러 형태의 철자가 같은 `read`도 직접 고른 형태와 자동 판정을 구분했다. `I enjoy read books.`의 자동 판정이나 원형 선택에서는 `reading`을 안내하고, `I have read stories.`의 현재완료 해석은 보존했다.
- `I saw him to work.`는 직장까지 배웅했다는 뜻의 3형식과 전치사구로 허용한다. 지각동사 원형보어의 근거를 주지 않는다. `I saw him to work hard.`와 `The teacher watched him to work.`에서는 동사 용법과 목적지 용법의 조건이 달라진다. 문장만으로 화자의 의도를 항상 알 수는 없다.
- 현재 제출용 어휘 용법, 구문 분석과 부분점수 교정만 수정했다. 저장된 공격을 다시 채점하지 않는다. 특정 문장, 시드, 사례 ID를 게임 판정에 사용하지 않는다.

## 검수 중 다시 수정한 사례

1. `I enjoy work hard.`의 감점을 확인한 뒤 `I enjoy work very hard.`에서 같은 오판을 재현했다. 정도를 나타내는 `very`나 `too`가 끼어도 뒤의 `hard`가 어떤 동작을 꾸미는지 확인한다. `I like very hard work.`는 명사 work를 꾸미는 hard이므로 정상이다.
2. `I watched her work.`는 her의 두 형태를 각각 카드로 선택했다. 목적격이면 지각동사 5형식이므로 해당 룬이 발동하고, 소유격이면 명사구를 목적어로 쓰는 3형식이므로 발동하지 않는다. 자동 해석에서는 `I watched her work very hard.`의 부사가 동사 용법을 뒷받침한다.
3. 전체 검사의 첫 실행에서 3,137개 중 1개가 실패했다. 동사 전수검사가 watch의 추가 1형식을 발견했다. [기존 65개 동사 전수검사](../../tests/verbs091.test.js)에서 0.9.8 정책의 180개 용법과 현재 정책의 183개 용법을 분리해 모두 확인했다. 새로 확인하는 세 용법은 자동사 watch·clean과 전치사 on을 요구하는 plan이다. 각 버전의 문형 목록을 정확히 대조하고 정상문과 수일치 대조문을 다시 판정한다.

## 검증 근거

기존 [인계 검사기와 실행 환경](REPORT.md)을 사용했다. [50전투 명령 기록](ROUTE.md)은 최초 제출판에서 만들었다. 로컬의 `.local-validation/beta0910/pr90-base`에는 `ea7c3e6`을 추출해 두었다.

```powershell
$qa = '../beta0910-spec/qa'
$out = '.local-validation/beta0910'
$cases = 'tests/fixtures/beta0910-student.tsv'
node "$qa/check.mjs" "$out/pr90-base" $cases --audit
node "$qa/check.mjs" . $cases
node --test tests/beta0910-student.test.js
node tests/beta0910-cross.mjs "$out/pr90-base"
node "$qa/check.mjs" . "$qa/cases.tsv"
node "$qa/check.mjs" . "$out/variants.tsv"
node "$qa/check.mjs" . "$qa/fx.tsv" --fx
node tests/beta097-transfer.mjs
node tests/beta099-score.mjs
$env:SB_TRIP_DIR = "$out/natural-replay"
node tests/beta0910-route.mjs --replay
node tests/beta0910-compat.mjs ../beta0910-base "$out/natural-replay"
npm test
npm run validate:data
npm run build
```

- 컨트롤러 [회귀 검사](../../tests/beta0910-student.test.js) 20/20에는 9개 문장 묶음 × 2난이도와 동형어·정도 부사 추가 검사가 포함된다. 216문장을 두 난이도에서 4형식·5형식·수동태 룬을 모두 3레벨로 지정해 제출했다. 7전 장막, 42전 회복 저지, 교정 전후와 중복 정산 거부를 검사했다. 같은 문장을 재사용한 결과를 새 문장 수로 더하지 않았다.
- 인계 검사 1,372/1,372, 기존 독립 검사 486/486, 룬 연출 계획 20/20, 이전 전이 검사 342/342. 점수 회귀 검사의 240개 범위 검사와 258개 고정 검사도 통과했다.
- [이전 두 원정](ROUTE.md)에서 기록한 `school-7` 명령을 새 컨트롤러에서 재생했다. 난이도 1은 1,336명령·73공격·149룬 이벤트, 난이도 2는 1,351명령·75공격·155룬 이벤트였다. 두 원정 모두 50승을 기록했다. 모든 제출의 문장, 최종 위력, 공격 직전 HP, 실제 HP 감소량, 처치 여부, 룬 발동 순서가 일치했다. 6개 보스의 저장 분기 × 2난이도와 이전 0.9.9 보스전 저장 26건도 재검사했다.
- 로컬 Vite에서 `SB_BASE_URL`을 지정하고 `node tests/beta098-browser.mjs --0910`과 `node tests/beta098-browser.mjs --0910 --webkit`을 실행했다. Chromium 50/50, WebKit 50/50. 320×568, 390×844, 844×390, 768×1024, 1366×768에서 각각 10개 사례의 복습창과 기록, 밑줄, 누락 위치, 예시, 실제 피해 영역 접근 및 닫기를 검사했다. 지정 전투에서 난이도 1로 확인했다.
- [중복 감점 교정 390×844](views/student-number.png) · [수동 사역 320×568](views/student-passive.png) · [수여 어순 844×390](views/student-recipient.png). 이 화면은 42전의 표시 검사다. 7전 장막 검사의 위력은 위 비교표에서 확인할 수 있다.
- 최종 `npm test` 3,139/3,139 통과(628.46초). 실패·취소·건너뜀 0. `git diff --cached --check` 통과.
- `npm run validate:data` 4,705건 통과. `npm run build` 성공. Vite의 기존 500 kB 초과 청크 경고는 남아 있다.

## 적용 한계

카드 풀, 입력한 형태와 허용한 어휘 용법을 기준으로 판정한다. 실제 대화 맥락을 추측하거나 자연어의 모든 해석을 지원하지 않는다. 예를 들어 `love`처럼 현행 카드가 없는 단어를 쓴 탐색 문장은 지원 밖으로 남겨 두었다. 이전부터 보류한 중첩 분사구문도 이번 변경 범위에 포함하지 않았다.

**NOT RUN** — 실제 학생 대상 시험, 실물 iOS·Android 기기, 새 시드로 진행한 신규 수동 50전투 완주, 운영 랭킹 쓰기 및 배포. 이번 원정 검사는 기록된 플레이 명령 재생이다.
