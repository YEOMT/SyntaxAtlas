# YeomGames (dsgames-fecef) — Syntax Atlas 명예의 전당 공개 연결 체크리스트

2026-12-12 기준 [PR #59](https://github.com/YEOMT/SyntaxAtlas/pull/59)에서 공개 연결값 준비가 main에 병합됐다. DS Soccer가 같은 Firestore를 사용한다. **공유 프로젝트에 `firebase/firestore.rules`를 단독 게시하면 DS Soccer가 차단된다.** 테스트용 규칙과 이전 브랜치의 임시 초안도 운영용으로 게시하지 않는다.

[두 게임의 에뮬레이터 검증 결과와 미확인 범위](YEOMGAMES_SOCCER_EMULATOR.md)를 먼저 확인한다. 이 검증에서는 운영 데이터, 인증 설정, GitHub 변수와 사이트를 변경하지 않았다.

## 확인한 연결값

- Firebase 프로젝트: `dsgames-fecef`
- 기존 웹 앱 닉네임: `YeomGames`
- 앱 ID: `1:723943517090:web:3e8596971cedf46cc460fb`
- Auth 도메인: `dsgames-fecef.firebaseapp.com`
- Web SDK API Key: `AIzaSyBtK7NAfw4wDsS4LRacWF78PHT3zls50IQ`
- GitHub Pages: `https://yeomt.github.io/SyntaxAtlas/`
- `.github/workflows/deploy-pages.yml`은 위 공개 Web SDK 값 4개를 빌드에 주입한다. `firebase` 패키지는 이미 설치되어 있다.
- 배포 플래그 `VITE_HALL_FIRESTORE_ENABLED`는 **명시적으로 true로 지정하기 전까지 false**이다. 현재는 설정만 준비했으므로 공용 랭킹을 켜지 않는다.
- Analytics의 `measurementId`, RTDB의 `databaseURL`은 이 Firestore 명예의 전당에서 필요하지 않다. Admin SDK 서비스 계정 키 또는 비공개 키를 넣지 않는다.

## 공유 데이터베이스 게시 전 점검

사용자가 공유한 당시 콘솔 설정에는 전역 읽기·쓰기를 허용하는 규칙이 있었다. [Firebase의 중복 규칙 처리](https://firebase.google.com/docs/firestore/security/rules-structure#overlapping_match_statements)에 따라 이 조건이 남아 있으면 명예의 전당 제한이 적용되지 않는다. 현재 게시본은 다시 확인해야 한다.

1. `dsgames-fecef`의 Firestore `(default)`에서 게시 중인 규칙을 백업한다. `jump_king_ranking`, `leaderboard`, `dsgames-ranking-v1`의 정확한 문서 경로와 클라이언트의 로그인·조회·쓰기 방식을 확인한다. 학생 이름이나 실제 기록은 테스트에 사용하지 않는다.
2. 확인한 경로별 최소 권한을 통합하고 전역 허용과 추정 경로의 공개 쓰기를 제외한다. 명예의 전당과 DS Soccer 외의 사용처까지 포함한 최종본을 에뮬레이터에 올려 각 게임의 정상 동작과 권한 거부를 재검증한다. RTDB 규칙은 별개다.
3. 검증한 규칙을 승인 후 게시하고 비인증 접근, 명예의 전당 두 문서의 원자적 변경, DS Soccer 방 생성·참가·정리, 기존 랭킹 조회·등록을 확인한다. 점검 중 문제가 생기면 활성화를 보류한다. 다른 게임 권한을 없애는 명예의 전당 단독 규칙으로 되돌리지 않는다.
4. Authentication → Sign-in method에서 익명 로그인의 활성 상태를 확인한다. 기존 익명 계정과 앱별 로그인 상태를 보존한다.
5. 서버 Rules 게시·검증 완료 후에만 GitHub 저장소 `Settings → Secrets and variables → Actions → Variables`에서 Repository variable **`VITE_HALL_FIRESTORE_ENABLED` = `true`**로 변경한다. 다른 4개 Firebase 공개 값은 이 브랜치의 워크플로에 이미 명시돼 있으므로 다시 등록할 필요 없다.
6. 공개 배포 승인 후 main에서 GitHub Pages의 `Test, build and deploy Pages`를 실행한다. 활성화와 중단 모두 변수 변경 후 재빌드와 배포가 필요하다.
7. 실기기와 브라우저 2개로 접속→공용 명예의 전당 읽기→실제 종료 원정에서 후보 전송→동점·재접속·오프라인·중복 제출 확인. Firestore Data 탭의 `syntaxAtlasHall/board`, `syntaxAtlasHall/cut`를 함께 확인한다. 처음에는 두 문서가 없어도 정상이다.
8. Permission denied, quota, UID 변경, 기타 실패 시 게임을 막거나 기록을 지우지 않는다. 기존 IndexedDB 영속 후보가 남도록 한다.

## 운영 주의 및 미완료

- 현재 공용 ruleset 식별자: `syntax-atlas.0.15.0`. 그러나 최신 신규 원정은 `word-polish.0.18.5`(희귀도 WORD 10/15/20) 및 `vocabulary.0.19.0` 계열을 사용한다. 동일 ruleset으로 다른 점수 정책 기록이 섞일 수 있다. **공식 경쟁 랭킹으로 개방하기 전에 대상 점수 정책과 과거 완료 기록 처리 기준을 확정하고 테스트해야 한다.** 이번 PR에서는 임의로 랭킹·저장·게임 정책을 변경하지 않는다.
- Firebase Rules는 유효한 필드/원자적 Top50 갱신은 검사하지만 실제 플레이·득점 진위는 서버에서 재연산하지 않는다. 익명 UID를 1인 1계정으로 신뢰해서는 안 된다.
- 공유 보드가 단일 Firestore 문서이므로 동시 갱신 경합 및 사용량 제한이 존재한다.
- 실제 프로젝트의 Firestore 데이터·Rules·Authentication 상태, GitHub variable, 공개 서버 읽기/쓰기 및 실기기 성공은 아직 **미확인**이다.
- **이 브랜치를 merge만 해서는 공용 랭킹 연결이 활성화되지 않는다.** 위의 수동 Rules 게시/확인, 플래그 true, main 재배포가 필요하다. 안전성 문제 때문에 이를 자동화하지 않는다.
