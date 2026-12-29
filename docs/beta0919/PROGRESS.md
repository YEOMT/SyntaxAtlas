# 0.9.19 베타 지역 입장·준비·종료 검증

기준은 `9e0b63e`이다. `school-7` 여행자·난이도 1 명령 재생으로 만든 시험 상태를 복제해 Chromium의 개별 컨텍스트에서 사용했다. 운영 랭킹 연동은 껐다. 실제 학생 데이터나 다른 브라우저 프로필은 사용하지 않았다.

| 항목 | 상태 | 변경 경로 | 검사명 | 수정 후 근거 | 잔여 위험 |
|---|---|---|---|---|---|
| UI-16 | 수정 | src/data/battleLearningGuide.js, src/ui/progression.js, src/ui/bossGuideModel.js, src/ui/bossGuide.js | beta0919-guides, beta095-boss T10, 입장 경고·37전 패배 | 난이도 1은 두 역할을 양쪽 순서로 누적하고 2는 한 문장으로만 해제했다. 채운 역할과 남은 역할을 구분하고 해제 뒤에는 자유 공격을 표시한다. | 관계사 0장 경고는 보유 상태를 지정해 검사했다. |
| UI-17 | 수정 | src/ui/progression.js, src/ui/panorama.css, tests/beta0919-preparation.mjs, tests/boss-guide0182-browser.mjs, tests/helpers/preparation-readability-browser.js | beta0919-preparation, ready | 5규격의 목표 250개·보스 공략 55개·시작 250개를 직접 열었다. 준비 스크롤과 버튼 가림은 모두 0건이었다. 17·27·37·47·50전의 보스 몸체 높이는 전후 139.125px이다. | 실물 기기는 NOT RUN이다. |
| UI-18 | 수정 | src/data/battleLearningGuide.js, src/ui/bossGuideModel.js, src/ui/progression.js | beta0919-guides, beta095-boss T06 | 단어 병렬은 난이도 1에서만 보호막을 풀고 지역 보너스는 없다. 두 절 연결은 두 난이도에서 보너스를 받는다. 준비와 공략에서 두 조건을 구분했다. | 0.4.0·0.5.0 원정은 접속사 조건을 유지했다. 옛 브라우저 환경은 NOT RUN이다. |
| UI-19 | 수정 | src/ui/bossGuide.js, src/ui/bossGuide.css, src/ui/targetGrammar.js | beta0919-preparation, 공략 펼치기·닫기 | 667×375에서 기본 공략창의 추가 스크롤은 17전 117→0px, 27전 168→0px, 37전 0→0px, 47전 203→0px였다. 펼치고 아래까지 내린 뒤 닫았을 때 위치 차이는 네 전투 모두 0px였다. | 지원 예문과 접힌 뒤의 높이는 덱·남은 과제에 따라 달라진다. |
| UI-20 | 기존 동작 유지 | src/ui/firstPreparation.js, src/ui/progression.js | 11지역 입장, firstPreparationContext, createFirstPreparationGate | 11지역의 제목과 입장 동작을 다섯 규격에서 열었다. 제어기로 선택 전 입장과 재입장을 거부하고, 선택·입장 카드 수와 한 번만 쓰이는 시작 명령을 확인했다. | 입장부터 종료까지 수동 연속 완주는 NOT RUN이다. |
| UI-21 | 수정 | src/ui/progression.js | 4·8지역 무료 선택, Esc 및 다시 열기 | 취소 후 후보·뜻과 보유 수가 유지됐다. and·which 선택, 보상 없는 건너뛰기, 보유 0장일 때 양 난이도의 경고와 계속 동작을 확인했다. | 0장 분기는 지정 상태를 사용했다. |
| UI-22 | 기존 동작 유지 | src/data/battleLearningGuide.js, src/ui/progression.js, src/ui/targetGrammar.js | beta0919-preparation, guide-copy0184 | 48전 방어막과 49전 룬 봉인은 공략이 있고 50전은 ‘가장 자신 있는 문장으로 공격하세요.’만 안내한다. 확정 전 과제는 읽지 않는다. | 실제 촬영은 대표 상태에 한정했다. |
| UI-58 | 수정 | src/ui/progression.js, src/ui/studentGuides.css, tests/beta0919-defeat.mjs | PREPARE 소진, beta0919-defeat | 3·37·47·49전에서 6턴씩 소진하고 마지막 턴 확인 뒤 패배했다. 별도 앱 터치 검사에서 실패한 원정의 최근 진행과 슬롯 1이 닫히고 슬롯 2의 다른 원정이 남았다. 같은 시드로 새 원정 ID의 첫 전투에서 다시 시작했다. | 다른 기기의 실제 학생 저장은 NOT RUN이다. |
| UI-59 | 기존 동작 유지 | src/ui/ending.js, src/ui/endingSequence.js | ending-sequence, ending-eligibility, finale-records, 엔딩 조작 | 39장 행진 70.5초의 시계를 진행해 행진 2배속과 이후 1배속, 일시정지·계속, 숨김·복귀, 정상 완료와 다시 보기의 건너뛰기·Esc를 확인했다. 결과 콜백은 재생당 1회다. | 숨김은 visibilitychange 모의 이벤트로 확인했다. 실제 OS 탭 중단과 운영 순위 전송은 NOT RUN이다. |
| UI-60 | 기존 동작 유지 | src/ui/ending.js, src/ui/endingConfig.js | ending-sequence, 엔딩 장면 전환 | 행진 뒤 기존 문장 → 메시지 → 학생 이름 카드 → 제작진 → 귀환을 유지했다. 긴 이름·효과 감소를 포함했다. | 재생 시계를 이동했다. 전체 실시간 감상은 NOT RUN이다. |
| UI-61 | 수정 | src/ui/finale.js | 완주 문장 이동, 최대 길이·가로 2줄 비교 | 최고의 문장 원문과 위력·전투 위치를 보존했다. 390×844에서 150px, 667×375에서 248px까지 움직인 뒤 0으로 돌아왔다. | 24단어 표시 스트레스 검사는 가상 문장이다. |
| UI-62 | 기존 동작 유지 | src/ui/finale.js, src/main.js | finale-records, 완주 보관 상태·재시도 | 저장됨과 세션 보관, 별도 슬롯과 공용 상태를 구분했다. 저장 실패 상태에서만 재시도 버튼이 보였고 저장 성공 시 사라졌다. | 실제 기기 저장 장치 장애는 NOT RUN이다. |

## 검사 방법

- `node --test tests/beta0919-guides.test.js` 5개가 통과했다. 17전·37전과 두 난이도, 저장된 기믹 우선순위, 인장 해제 전후 문구를 실제 판정 결과와 대조했다.
- `node --test tests/boss-guide0182.test.js tests/guide-copy0184.test.js tests/boss0241.test.js tests/beta095-boss.test.js tests/ending-sequence.test.js tests/finale-records.test.js tests/ending-eligibility.test.js` 92개가 통과했다.
- `node tests/beta0919-preparation.mjs`는 자체 지정 상태로 실행할 수 있다. 이번 검사에서는 검수 도구의 `replay.mjs --all`로 만든 states 디렉터리의 복사본을 `SB_PREP_STATES`에 지정했다. 각 상태에서 실제 제어기로 다음 전투 전환을 별도 확인하고, 준비 화면의 버튼은 Playwright의 탭·클릭과 키보드로 열었다. 목표 문법에서 다른 주제와 상세 예시를 찾을 수 있도록 기존 `boss-guide0182-browser`의 준비 화면 탐색 경로를 고쳤다. 처음 실행할 때에는 로컬 서버 로딩 제한을 넘겼고, 중간 검사에서는 어형만 더 볼 수 있는 경우에 추가 문장도 있다고 가정한 선택자가 실패했다. 서버 로딩 한도와 추가 예시의 허용 내용을 고쳐 모두 다시 검사했다.
- `node tests/beta0919-defeat.mjs`는 독립 Chromium 세션에서 두 원정을 준비하고 기기 저장소와 같은 시드 재시작을 대조한다. 기존 문자열을 사용하던 `common-flows0183`, `journey024`, `recovery0243`, `release0211`, `student-actions022`, `ui-precision02331`의 재도전 버튼 이름도 갱신했다. 이들 전체 시나리오는 이 부분 검사에서는 NOT RUN이다.
- 별도 브라우저 검사에서 원정의 11개 STAGE_INTRO와 네 개 BATTLE, CONTENT_COMPLETE를 복원했다. 지역 4와 8은 선택 전 시작 차단, 후보 유지와 선택을 확인했다. 입장 전부터 첫 전투의 영구 덱 수는 지역순으로 28→28, 28→29, 29→30, 30→32, 33→34, 34→34, 36→36, 36→37, 37→37, 37→37, 39→39장이다. 패배는 HP나 피해량을 수정하지 않고 PREPARE 명령으로 만들었다. 원정 결과의 기기 저장 성공과 실패, 재시도 화면은 각각 표시 상태를 지정했다.
- 종료 화면은 기본 5규격과 320×568, 844×390에서 확인했다. 별도 24단어 시험 문장을 두 줄로 제한하지 않고 줄바꿈하면 667×375의 문장 영역에서 22줄, 844×390에서 8줄이 필요했다. 결과 본문에 각각 372px, 55px의 세로 스크롤이 추가돼 기존 한 줄 좌우 이동을 유지했다. 실제 완주 예시는 667×375에서 양쪽 화살표를 빼고 242px를 모두 쓰면 두 줄에 들어갔다. 화살표를 유지하면 네 줄이 필요했다. 긴 문장까지 좌우 이동이 가능하도록 기존 방식을 선택했다.

## 준비 화면 직접 조작

각 전투에서 이미지와 글꼴의 로딩을 기다렸다. 버튼 글자 크기와 실제 영역을 비교하고, 중앙과 안쪽 여덟 지점에서 해당 버튼이 최상단인지 검사했다. 목표 문법은 제목과 첫 지시문, 보스 공략은 해당 전투의 지시문, 시작 버튼은 콜백 1회와 원본 상태 불변을 확인했다.

| Chromium 뷰포트 | 준비 화면 | 목표 문법 열기 | 보스 공략 열기 | 시작 | 가림 |
|---|---:|---:|---:|---:|---:|
| PC 1440×900 | 50 | 50 | 11 | 50 | 0 |
| 태블릿 가로 1024×768 | 50 | 50 | 11 | 50 | 0 |
| 태블릿 세로 768×1024 | 50 | 50 | 11 | 50 | 0 |
| 휴대폰 세로 390×844 | 50 | 50 | 11 | 50 | 0 |
| 휴대폰 가로 667×375 | 50 | 50 | 11 | 50 | 0 |

320×568과 844×390에서도 50전씩 직접 조작했다. 두 규격 모두 버튼 가림과 준비 화면 스크롤이 0건이었다. 47전 공략을 연 채 320×568과 568×320 사이, 390×844와 667×375 사이를 회전해 창이 유지되는지 확인했다. 1366×768에서는 1·3·17·27·37·47·48·49·50전을 확인했다.

`tests/helpers/preparation-readability-browser.js`를 별도로 실행했다. 본문이 맞아떨어지는 화면은 스크롤이 생기지 않아야 하므로 이 경우와 글자를 키워 실제 스크롤이 필요한 경우를 함께 검사했다. 중간 배치에서 스와이프의 터치 대상이 하단 버튼으로 잡혀 기존 20px 여백을 복원했다. 최종 6개 규격에서 통과했다. 휴대폰 4개 조건의 스와이프 16회 중 하단 버튼으로 잘못 향한 터치는 0회였다. 확대 시 22~39px 스크롤되고, 가시 높이를 310px로 줄인 844px 화면은 기본 글자에서도 17px만큼 스크롤됐다. 각 조건에서 저장·다음 전투를 직접 누르면 각각 한 번씩 실행됐다.

## 667×375 동일 상태 비교

| 상태 | 0.9.18 | 0.9.19 |
|---|---|---|
| 하늘섬 준비 | [전](progress/ready17-before.jpg) | [후](progress/ready17-after.jpg) |
| 하늘섬 공략 | [전](progress/guide17-before.jpg) | [후](progress/guide17-after.jpg) |
| 빙결핵 공략 | [전](progress/guide27-before.jpg) | [후](progress/guide27-after.jpg) |
| 관계사 0장 입장 | [전](progress/warning-before.jpg) | [후](progress/warning-after.jpg) |
| 수로도시 준비 | [전](progress/ready37-before.jpg) | [후](progress/ready37-after.jpg) |
| 수로도시 공략 | [전](progress/guide37-before.jpg) | [후](progress/guide37-after.jpg) |
| 직조자 준비 | [전](progress/ready47-before.jpg) | [후](progress/ready47-after.jpg) |
| 직조자 공략 | [전](progress/guide47-before.jpg) | [후](progress/guide47-after.jpg) |
| 마지막 전투 | [전](progress/ready50-before.jpg) | [후](progress/ready50-after.jpg) |
| 수로도시 패배 | [전](progress/defeat37-before.jpg) | [후](progress/defeat37-after.jpg) |
| 완주 | [전](progress/clear-before.jpg) | [후](progress/clear-after.jpg) |
