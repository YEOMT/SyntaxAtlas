# YeomGames 공용 명예의 전당 연결 순서

2026-12-12 · Firebase 프로젝트 `dsgames-fecef` · Cloud Firestore `(default)`

[최종 규칙 파일](../firebase/firestore.rules) 한 개에 Syntax Atlas의 명예의 전당과 DS Soccer v2.5.42의 방 규칙이 모두 들어 있다. [PR #59](https://github.com/YEOMT/SyntaxAtlas/pull/59)는 웹 설정을 준비했고 [PR #60](https://github.com/YEOMT/SyntaxAtlas/pull/60)은 에뮬레이터에서 두 게임을 함께 검사했다. 두 PR 당시의 규칙 파일에는 축구 권한이 빠져 있다. 병합과 Firebase 규칙 게시는 별도 작업이다.

## 적용 범위

| 대상 | 클라이언트 권한 |
| --- | --- |
| `syntaxAtlasHall/board`, `syntaxAtlasHall/cut` | 익명 로그인 후 개별 조회. 두 문서가 함께 일치하는 Top 50 갱신만 허용한다. |
| `artifacts/default-app-id/public/data/dssoccer_rooms_v1/{code}` | 로그인한 사용자의 4자리 방 조회와 방 생성. 기존 방 관리와 삭제는 해당 호스트에게만 허용한다. |
| 위 방의 `participants/{uid}` | 호스트가 팀·채점·경기 상태를 관리한다. 학생은 자기 입력을 저장한다. 입장 가능한 로비에서 참가 중인 학생 목록을 조회할 수 있다. |
| 그 밖의 모든 경로 | 클라이언트 읽기·쓰기·삭제를 거부한다. 예전 게임의 `jump_king_ranking`, `leaderboard`, `dsgames-ranking-v1` 기록은 그대로 둔다. |

DS Soccer는 로그인한 사용자가 방 번호를 알면 방 문서를 읽을 수 있고, 열린 로비에서는 참가자 문서도 조회할 수 있다. 두 게임 모두 실명이나 학번 대신 별칭을 사용한다. 명예의 전당은 제출 형식과 순서만 검사한다. 익명 UID는 한 사람을 보증하지 않으며 전투 결과를 서버에서 재계산하지 않는다. 기존 공용 순위 정책과 저장 기록을 유지하므로 버전이 다른 원정의 점수가 함께 표시될 수 있다.

## 게시와 확인

1. [규칙 검사 결과와 재현 방법](YEOMGAMES_SOCCER_EMULATOR.md)을 확인한다. 이 버전에서 검사한 파일의 SHA-256은 `703827ae49f423b39a07fa1315a03f5243496e568a3517fe6e1ca8decdfc610b`다. 내용이 달라졌다면 다시 검사한다.
2. [Firebase의 로그인 방법](https://console.firebase.google.com/project/dsgames-fecef/authentication/providers)에서 익명 로그인을 확인한다. 기존 계정과 다른 로그인 방법은 유지한다. Realtime Database 설정이나 서비스 계정 키는 필요 없다.
3. [Firestore 규칙](https://console.firebase.google.com/project/dsgames-fecef/firestore/rules)에서 프로젝트와 데이터베이스를 확인하고 현재 게시본을 보관한다. 추가로 사용 중인 경로가 있거나 경기가 진행 중이면 적용 전에 영향을 확인한다. 기존 전역 허용을 남기면 [다른 허용 조건으로 접근할 수 있다](https://firebase.google.com/docs/firestore/security/rules-structure#overlapping_match_statements). 검증한 파일 전체로 교체하고 게시한다.
4. 게시본을 다시 확인한다. 로그인하지 않은 요청과 다른 경로가 거부되는지, 익명 로그인으로 순위표를 조회할 수 있는지 점검한다. 첫 기록이 올라오기 전에는 문서가 없어도 정상이다. 별도 시험 방에서 호스트 생성, 학생 참가, 퀴즈 저장, 채점과 방 정리를 확인한다. 실제 학생 방을 사용하거나 공용 순위표에 가짜 기록을 넣지 않는다.
5. 위 확인이 끝나면 [GitHub Actions 저장소 변수](https://github.com/YEOMT/SyntaxAtlas/settings/variables/actions)에 `VITE_HALL_FIRESTORE_ENABLED`를 문자열 `true`로 설정한다. 나머지 웹 설정은 [워크플로](../.github/workflows/deploy-pages.yml)에 들어 있다.
6. [Test, build and deploy Pages](https://github.com/YEOMT/SyntaxAtlas/actions/workflows/deploy-pages.yml)를 최신 `main`에서 실행한다. 배포 후 [공식 사이트](https://yeomt.github.io/SyntaxAtlas/)에서 공용 목록을 열고 정상 종료한 원정의 기록이 다른 브라우저에도 보이는지 확인한다. 로그인 상태 유지, 중복 제출, 오프라인 복귀도 점검한다.

## 문제가 생겼을 때

- 권한이나 할당량 오류가 있으면 공개 연결을 보류한다. 이미 켰다면 변수를 `false`로 바꾸고 다시 빌드·배포한다. 브라우저의 IndexedDB와 대기 중인 기록은 지우지 않는다.
- 사이트 플래그는 Firestore 규칙을 변경하지 않는다. 축구 권한 문제는 해당 경로의 규칙을 별도로 수정하고 같은 검사를 재실행한다. 전역 허용이나 축구 경로가 빠진 과거 파일을 그대로 복원하지 않는다.
