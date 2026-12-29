# 로비, 공개 참여와 저장

기준은 0.9.18 베타 `9e0b63e`다. Playwright로 Chromium 134.0.6998.35의 독립 컨텍스트에 접속했다. PC는 마우스와 키보드, 태블릿과 휴대폰은 터치 에뮬레이션을 사용했다. 실제 학생 계정과 운영 랭킹은 사용하지 않았다.

## 공개 안내 전후

두 버전에서 같은 로컬 모의 전송기를 붙이고 새 여행자의 기본 미동의 상태에서 참여를 켰다. 전체 안내 상자를 화면과 상위 스크롤 영역에 교차시켜 CSS px 단위로 반올림했다. 글꼴과 줄바꿈에 따라 첨부 자료의 수치와 달라질 수 있다.

| 화면 | 기존 노출 / 전체 | 변경 후 노출 / 전체 | 변경 후 체크와 시작 버튼 |
|---|---|---|---|
| 1440×900 | 43 / 43 | 43 / 43 | 모두 보임 |
| 1024×768 | 39 / 39 | 39 / 39 | 모두 보임 |
| 768×1024 | 18 / 18 | 18 / 18 | 모두 보임 |
| 390×844 | 36 / 36 | 36 / 36 | 모두 보임 |
| 667×375 | 2 / 36 | 36 / 36 | 모두 보임 |
| 320×568 | 36 / 36 | 36 / 36 | 모두 보임 |
| 844×390 | 18 / 18 | 18 / 18 | 모두 보임 |
| 1366×768 | 20 / 20 | 20 / 20 | 모두 보임 |

| 667×375 기존 | 667×375 변경 후 |
|---|---|
| ![공개 안내가 잘린 기존 로비](consent-667-before.jpg) | ![체크와 공개 항목 전체가 함께 보이는 로비](consent-667-after.jpg) |

[긴 별명으로 다시 접속한 667×375 로비](resume-667-after.jpg)와 [같은 여행자의 390×844 저장창](slots-390-after.jpg)에서 최근 진행과 수동 슬롯을 비교할 수 있다.

## 재현 방법과 범위

저장소 루트에서 `node --test tests/beta0919-lobby.test.js`, `node tests/beta0919-lobby-browser.mjs`, `node tests/beta0911-privacy-browser.mjs`를 실행한다. 로비 브라우저 검사에서 `SB_LOBBY_BASE`에 기준 체크아웃의 절대 경로를 지정하면 기존 화면의 공개 안내만 측정한다. 기본 출력 경로는 `.local-validation/beta0919/lobby`다.

* 5개 기본 규격에서 첫 여행자는 이름을 입력해 실제로 시작했다. 두 번째 여행자의 첫 전투는 테스트 프로필과 RunController 명령으로 준비했다. 이후 두 긴 별명 간 전환과 새로고침, 설정 변경, 슬롯 불러오기, 전투 카드 이동, 저장 확인과 취소, 실패 후 편집 상태 대조, 재저장과 불러오기를 브라우저에서 조작했다.
* 추가 검사에서 667×375와 1440×900은 4종 해금 연출을 각각 본 뒤 묶음 확인을 수행했다. 667×375에서는 먼저 선택한 프로필의 조회를 뒤늦게 완료하고 기기 참조가 없는 상태도 확인했다. 667×375, 390×844, 1440×900에서 재접속 후 속도와 효과 감소 값을 다시 확인했다.
* `node tests/beta0919-lobby-browser.mjs --sound`로 PC 독립 컨텍스트마다 다시 로드한 직후 첫 조작을 검사했다. 중앙 4회와 여백·Enter·Space·오디오 초기화 실패 각 1회에서 같은 아이콘을 유지하며 소리창이 한 번씩 열렸다. 음원이나 시스템 볼륨은 변경하지 않았다.
* 현재 소유자 ID는 `localStorage`의 `syntax-atlas.recent-player` 한 항목에만 남는다. 프로필이 하나뿐인 기존 설치에서 참조가 없으면 유일한 프로필을 표시한다. 사용자가 새 여행자를 골랐거나 ID가 사라졌거나 저장소 조회가 막힌 경우에는 소유자를 자동 선택하지 않는다. 같은 별명은 선택지에 번호를 붙이고 ID로 구분한다. 원정, 슬롯, 공개 여부와 복구 검증은 기존 IndexedDB 형식을 유지한다.
* 기존 검사의 문구는 잠긴 덱과 난이도 설명, 음소거와 배경음 표시를 기준으로 수정했다. 이어하기가 있으면 새 원정 설정을 펼치며, 가장 먼저 조회되는 프로필에 의존하던 덱 시험은 테스트 프로필 ID를 명시한다. QR 바로가기가 있는 화면은 메뉴 대신 해당 버튼의 초점 복귀를 확인한다.

## 항목별 근거

| 번호 | 상태 | 변경 경로 | 검사명 | 수정 후 근거 | 잔여 위험 |
|---|---|---|---|---|---|
| UI-01 | 수정 | src/main.js, src/services/recentTraveler.js, src/services/localStore.js, src/ui/overlays.js | beta0919-lobby.test.js, beta0919-lobby-browser.mjs profiles, beta0911-privacy-browser.mjs P15 | 5규격에서 두 별명으로 시작·선택 후 재접속, 이어하기와 슬롯 소유자 대조. 667에서 A 조회가 B보다 늦어도 B 유지, 참조 유실 시 미선택. 동명·삭제 ID·저장소 차단 단위 검사 통과 | 실제 공용 기기 NOT RUN |
| UI-02 | 수정 | src/ui/lobby.js, src/ui/lobby.css, src/ui/opening.css | beta0919-lobby-browser.mjs consent, beta0911-privacy-browser.mjs | 667×375에서 2/36px → 36/36px. 여덟 규격에서 체크와 안내 전체 및 시작 버튼 노출. 모의 미동의 전송 0회, 동의 대조군 1회 | 운영 전송 NOT RUN |
| UI-03 | 수정 | src/ui/lobby.js, src/ui/opening.css, src/ui/saveSummary.js | beta0919-lobby-browser.mjs profiles, beta0911-privacy-browser.mjs P14 | 5규격에서 별명·지역·전투·덱·난이도 확인. 설정을 펼쳐도 진행과 수동 슬롯 불변 | 다른 브라우저 엔진 NOT RUN |
| UI-04 | 수정 | src/ui/lobby.js | beta0919-lobby-browser.mjs profiles | 초급 기본값, 난이도 2와 고급 선택 후 덱 확정·교체 취소 시 값 유지 | 해금 조건 자체는 기존 정책 유지 |
| UI-05 | 수정 | src/ui/classroom.css | beta0919-lobby-browser.mjs controls | 1024·1440에서 바로가기, 390·667·768에서 메뉴 첫 항목 QR. Esc 후 초점 복귀 확인 | 실제 키보드·터치 혼용 기기 NOT RUN |
| UI-06 | 수정 | src/ui/starterPicker.js | beta0919-lobby-browser.mjs controls | 5규격 잠긴 덱 제목과 해금 조건, 확정 비활성 및 취소 확인 | 실제 학생 이해도 NOT RUN |
| UI-07 | 기존 동작 유지 | src/ui/starterPicker.js, src/ui/starterReveal.js | beta0919-lobby-browser.mjs controls, profiles, reveals | 5규격에서 여행자 확정과 잠긴 덱 취소. 합성 해금 이력으로 전령·편집자·수집가·이야기꾼 각각과 4종 일괄 확인 후 여행자 유지 | 실제 원정의 전체 해금 경로 NOT RUN |
| UI-08 | 기존 동작 유지 | src/ui/lobby.js | beta0919-lobby-browser.mjs profiles, beta0911-privacy-browser.mjs P14 | 5규격에서 취소 후 시드·어휘·난이도 보존. 강제 쓰기 실패와 정상 교체 모두 수동 슬롯 불변 | 물리 저장 장치 오류 NOT RUN |
| UI-09 | 수정 | src/ui/soundControls.js | beta0919-lobby-browser.mjs firstSound | 독립 PC 4회 중앙, 여백, Enter, Space, 오디오 장치 생성 실패, 터치 4규격에서 아이콘 노드 유지와 최초 조작당 소리창 1개 확인 | 음량 실청 NOT RUN |
| UI-10 | 기존 동작 유지 | src/ui/classroom.js, src/ui/immersive.js | beta0919-lobby-browser.mjs controls | 5규격에서 원본 링크와 /SyntaxAtlas/ 대소문자, 크게·작게 보기, 복사 성공과 실패 시 직접 복사 확인 | 프로젝터 실물 스캔 NOT RUN |
| UI-11 | 수정 | src/ui/classroom.js, src/ui/classroom.css | beta0919-lobby-browser.mjs controls | 5규격에서 QR 저장 링크 및 원본 열기, 저장 도움말만 접힘 확인 | 모바일 OS 저장 권한 거부 NOT RUN |
| UI-12 | 수정 | src/ui/soundControls.js, src/ui/overlays.js | beta0919-lobby-browser.mjs controls, profiles | 5규격 소리창→설정에서 배경음 47%, 효과음 23%, 음소거 확인. 설정→소리창에서 배경음 14%와 음소거 해제 확인. 재접속 후 2배속·효과 감소 유지 확인 | 실제 기기 진동 NOT RUN |
| UI-13 | 기존 동작 유지 | src/ui/immersive.js, src/ui/overlays.js | beta0919-lobby-browser.mjs controls, profiles | 홈 화면·접속 안내와 5규격 저장창에 동일 기기·브라우저와 설치 앱 분리 가능성 노출 | 실제 OS 설치와 데이터 공유 NOT RUN |
| UI-14 | 수정 | src/ui/saveSummary.js, src/ui/overlays.js, src/ui/recovery.css | beta0919-lobby-browser.mjs profiles | 5규격 소유자·장소와 날짜·덱·골드를 구분하고 슬롯 1 불러오기·덮어쓰기 취소, 빈 슬롯 2 저장 확인 | 긴 정보는 묶음별로 줄바꿈 |
| UI-15 | 기존 동작 유지 | src/main.js, src/ui/overlays.js | beta0919-lobby-browser.mjs profiles | 5규격의 편집 중 계속하기, 저장 취소·실패 후 조합 동일, 저장 후 로비 복귀와 슬롯 재개 확인 | 저장 실패는 모의 예외로 유도 |
