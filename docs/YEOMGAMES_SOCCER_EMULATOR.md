# 명예의 전당과 DS Soccer의 Firestore 호환성 검증

2026-12-12 · Syntax Atlas v0.20.1 · DS Soccer v2.5.42

**[게시용 규칙 파일](../firebase/firestore.rules)로 에뮬레이터 검사 13개를 통과했다.** [PR #60 당시의 검사 11개](https://github.com/YEOMT/SyntaxAtlas/blob/517f284b5248cd7fc49cc7622c1c0a450f5014a2/docs/YEOMGAMES_SOCCER_EMULATOR.md)에 재입장과 이전 게임 기록 보호 검사를 추가했다. 이번 검사는 별도 조합 없이 `firebase.json`이 가리키는 파일 전체를 읽는다. 운영 환경의 상태는 [공개 연결 점검표](YEOMGAMES_HALL_GO_LIVE.md)에 따라 따로 확인한다.

검사한 파일의 SHA-256은 `703827ae49f423b39a07fa1315a03f5243496e568a3517fe6e1ca8decdfc610b`다.

## 확인한 범위

| 검사 | 결과 |
| --- | --- |
| 명예의 전당 A–F | 6개 통과. 익명 로그인, 두 문서의 원자적 변경, 동점, 50위 교체, 잘못된 기록 거부, 동시 제출을 확인했다. |
| DS Soccer와 교차 검사 G–K | 5개 통과. 방 예약과 소유권, 입장 전후 명단, 학생별 입력, 30명 동시 처리, 두 게임의 쓰기가 섞인 일괄 요청의 취소를 확인했다. |
| 재입장 L | 경기 시작 직전 입장이 마감된 학생은 로비가 다시 열린 뒤 참가할 수 있다. 강퇴된 학생의 재입장과 호스트 전용 필드 변경은 거부했다. |
| 과거 기록 보호 M | 예전 랭킹 등을 본뜬 7개 경로에 가상 문서를 넣었다. 비로그인, 호스트, 랭킹 이용자의 조회·목록·생성·변경·삭제를 거부했고 기존 값을 유지했다. |
| 명예의 전당 화면 | 연결을 켠 데모에서 빈 목록 확인, 첫 전투 패배로 원정 종료, 대기 기록 제출, 새로고침 후 내 기록 확인, 두 번째 브라우저의 동일 순위 조회를 확인했다. |
| 같은 브라우저의 두 탭 | 학생 탭의 기본 앱과 명예의 전당의 `syntax-atlas-hall` 앱이 같은 출처와 데모 설정을 사용했다. 별개의 익명 UID가 유지되고 탭을 각각 새로고침한 뒤에도 팀과 랭킹이 보존됐다. 방 삭제 뒤에도 순위표와 커트라인이 일치했다. |
| 호스트·학생 브라우저 | 방 생성, 참가, 팀 배정, 로비 재접속, 20문항 답안 2회 전송, 20개 정답 채점, 역할 화면 재접속, 10점 배분, 양쪽 투표, 라인업, 킥오프, 빠른 시뮬레이션, 시상, 로비 복귀, 참가자와 방 삭제를 확인했다. |

30명 검사는 가상 계정 30개를 사용했다. 호스트가 방과 참가자 30명의 문서를 한 트랜잭션에서 갱신하는 동안 실제 명예의 전당 전송 모듈이 테스트 기록을 제출했다. 호스트가 참가자 문서를 일괄 삭제한 뒤 순위표와 커트라인이 그대로인지 비교했다.

브라우저 검사는 별도로 Chromium에서 실행했다. 호스트와 학생은 서로 다른 브라우저 컨텍스트를 사용했다. 학생 쪽의 두 번째 탭에서 Syntax Atlas 인증·전송 모듈을 실행했다. Firebase 설정과 접속 대상을 로컬 Auth·Firestore 에뮬레이터로 교체하고 외부 통신을 차단했다. 외부 배경음 재생은 제외했다. 30대 실기기, 경기 중간의 모든 휴식 퀴즈, 자연 50전투 완주, 운영 할당량과 실제 사이트는 검증하지 않았다.

## 채점 직후 저장 경고

최종 파일로 실행한 축구 화면 검사 두 번에서 채점 중 호스트의 저장 요청이 한 차례씩 `failed-precondition` 경고를 냈다. 에뮬레이터 로그에서 문서 버전 충돌을 확인했다. 권한 거부는 없었다. 두 번 모두 서버에서 20문항 정답과 10점 지급을 확인했고 방 정리까지 끝났다. 검사 스크립트는 Firebase 경고도 실패로 집계해 두 번 모두 종료 코드 1을 반환했다. 저장 요청을 추적한 세 번째 검사에서는 경고 없이 전 과정을 통과했다.

## 첫 퀴즈 도중 새로고침 문제

기존 전체 허용 조건을 재현한 데모와 통합 규칙 데모에서 모두 발생했다. 10문항 제출 후 같은 UID로 돌아왔는데도 지난 경기 참가자라는 메시지가 표시됐다. 두 경우 모두 Firestore의 권한 거부가 없었다.

- [경기 시작](https://github.com/YEOMT/DSsoccer/blob/e726194bcc9166ead6bbd8b83338d4d4a3e4236c/index.html#L5400-L5421) 때 방과 참가자 `hostWriteVersion`에는 새 세션이 기록된다. 학생 `clientView`에는 로비 세션이 남는다.
- [재입장 검사](https://github.com/YEOMT/DSsoccer/blob/e726194bcc9166ead6bbd8b83338d4d4a3e4236c/index.html#L5118-L5125)가 오래된 `clientView`를 우선한다. 규칙의 문서 읽기 성공만으로 화면 복귀를 보장할 수 없다.
- 별도 로컬 복사본의 [참가자 초기화](https://github.com/YEOMT/DSsoccer/blob/e726194bcc9166ead6bbd8b83338d4d4a3e4236c/index.html#L6059-L6067)에서 프로토콜 1의 `clientView`도 현재 세션으로 갱신했다. 세 번 모두 10개의 답안을 유지하고 11번부터 이어졌다. 두 번은 채점 중 문서 버전 경고가 있었고 세 번 모두 5점으로 채점됐다. DS Soccer 쪽 수정은 이 PR의 범위에 포함되지 않는다.

## 호환성의 범위와 한계

- [현재 새 방](https://github.com/YEOMT/DSsoccer/blob/e726194bcc9166ead6bbd8b83338d4d4a3e4236c/index.html#L5472-L5483)은 프로토콜 1을 사용한다. 시험 경로는 `artifacts/default-app-id/public/data/dssoccer_rooms_v1/{code}`와 `participants/{uid}`다. 비활성 프로토콜 2의 `sessions`는 허용하지 않았다. 운영 중인 이전 버전과 별도 앱은 따로 확인해야 한다.
- 방의 `status`는 경기 중에도 `WAITING`이다. 신규 입장은 `phase`와 `acceptingPlayers`까지 확인한다. [입장 코드](https://github.com/YEOMT/DSsoccer/blob/e726194bcc9166ead6bbd8b83338d4d4a3e4236c/index.html#L5143-L5175)는 가입 전후에 `status == joined` 조회가 필요하다. [Firestore는 쿼리를 통째로 평가한다](https://firebase.google.com/docs/firestore/security/rules-query#rules_are_not_filters).
- 호스트만 방 상태, 팀, 채점 결과를 바꾸거나 문서를 삭제할 수 있다. 학생은 본인 입력 필드만 갱신한다. 게임의 실제 정답 여부와 스탯 배분 합계, 학생 수 상한은 이 규칙이 직접 검증하지 않는다.
- 인증된 사용자가 4자리 번호로 방 문서를 조회할 수 있으며 입장 가능한 로비에서 참가 중인 학생 문서도 조회할 수 있다. 목록에서 일부 필드만 숨길 수 없으므로 공개 범위를 더 줄이려면 정원 확인용 데이터와 개인 기록을 분리해야 한다. 앱 이름은 브라우저 인증 상태를 구분하며 서버에서 게임 이용자를 증명하지 않는다.

## 에뮬레이터 검사 재현

저장소 루트에서 Node 24, Java 21, Firebase CLI 15.39.0, Firestore Emulator 1.22.0을 사용했다. 로컬 도구는 게임의 의존성과 분리한다. 아래 명령은 전용 데모 프로젝트를 사용한다. 각 시나리오가 에뮬레이터 데이터를 초기화하므로 다른 테스트와 같은 인스턴스를 공유하지 않는다.

```bash
npm ci
export FIREBASE_TEST_TOOLS_ROOT="$PWD/.local-tools/yeomgames"
npm install --prefix "$FIREBASE_TEST_TOOLS_ROOT" --no-audit --no-fund \
  firebase-tools@15.39.0 firebase@13.4.0 @firebase/rules-unit-testing@6.0.0
export HALL_RULES_PROJECT=demo-syntax-atlas
"$FIREBASE_TEST_TOOLS_ROOT/node_modules/.bin/firebase" emulators:exec \
  --only firestore --project "$HALL_RULES_PROJECT" \
  'node tests/firestore-hall-rules.mjs'
```

기본 실행과 기존 `--with-soccer` 옵션 모두 [A–F](../tests/firestore-hall-rules.mjs)와 [G–M](../tests/firestore-soccer-coexistence.mjs)을 모두 실행한다. 결과에는 파일 경로와 SHA-256이 들어 있다. 로컬 주소 또는 데모 프로젝트 조건을 만족하지 않으면 시작 전에 종료된다. 브라우저 관찰과 재접속 실험은 별도 검사다.
