# 0.9.21 공용 명예의 전당 V2 전환 점검

기준은 PR #105 병합본 `8505d61`이다. 게임 밸런스, 문법, 랭킹 비교 기준, 기기 저장 형식 및 배포 설정은 유지한다. [운영 절차와 중단·복구 방법](ranking.md)을 별도로 정리했다.

## 진단

- Pages 실행 [52746855580](https://github.com/YEOMT/SyntaxAtlas/actions/runs/52746855580)이 성공했다. 공개 빌드에서 프로젝트·웹앱 ID, V2 코드, 공용 랭킹 활성 플래그가 일치했다. 새 익명 계정이 생성되지 않도록 공개 브라우저 검사는 가입 요청 전송 직전까지 진행했다.
- Firebase 콘솔에서 Spark, 익명 로그인 사용, 기본 Firestore 데이터베이스를 확인했다. 당시 운영 규칙은 Git `9388982`의 원문과 SHA-256이 일치했다. 구판 두 문서만 명시적으로 허용하므로 익명 인증을 마친 뒤에도 V2 소유자 조회와 목록 요청은 거절된다. 관리 문서와 수동 복합 색인도 없었다. Pages 워크플로는 이 세 가지를 생성하지 않는다.
- 실제 원문으로 에뮬레이터에서 거부를 재현했다. 관리 문서만 켜도 거부됐다. 동일 원문에 필요한 잠금과 V2 경로만 추가한 후보는 관리 문서가 없을 때와 비활성일 때 접근을 막고 활성화 후 허용했다. DS Soccer 이하 원문은 동일하다. 미배포된 난이도별 구판 접근 권한을 추가하지 않았다.
- 별도로 패배 후 새로고침한 로비에서 명예의 전당 버튼이 반응하지 않았다. 이어하기를 위해 유지한 `#game`이 실제 세션 없이도 전투로 인식됐다. 컨트롤러와 경로를 함께 확인해 조회 및 대기 전송을 복구했다. 활성 전투, 샌드박스, 프로필 변경 차단은 유지한다.

| 파일 | SHA-256 |
|---|---|
| 운영 규칙 백업 | `703827ae49f423b39a07fa1315a03f5243496e568a3517fe6e1ca8decdfc610b` |
| 검증한 전환 후보 | `410bbed601242778bbf029f1095c2fee70767670825f368b03fe3b6168b639ec` |

## 통합 검증

아래 두 화면은 Chromium에서 같은 로컬 배포 빌드와 같은 사용자 세션을 사용했다. 구판에 가상 기록 20개를 넣고 거부를 확인한 뒤 이관과 활성화를 거쳐 새로고침했다. 실제 사용자 기록은 포함하지 않는다.

| 구판 규칙 | 후보 규칙과 이관 후 |
|---|---|
| ![구판 조회 거부](hall-v2-before.jpg) | ![V2 가상 공개판](hall-v2-after.jpg) |

- Node 24, JRE 21, Firebase CLI 15.37.0, 별도 폴더의 `firebase@12` 및 `@firebase/rules-unit-testing@5`를 사용했다. `FIREBASE_TEST_TOOLS_ROOT`를 해당 폴더로 지정한다. `9388982`를 읽을 수 있는 체크아웃 또는 SHA-256이 일치하는 `HALL_BASE_RULES` 파일이 필요하다. 에뮬레이터 명령은 각각 빈 인스턴스로 시작한다.
- 실제 구판 규칙을 적용하고 후보로 바꾸는 검사는 한 에뮬레이터 안에서 순서대로 실행한다. 마지막 브라우저 검사는 위 단계가 남긴 빈 활성 보드를 사용한다.

```sh
firebase emulators:exec --only auth,firestore --project demo-syntax-atlas "node tests/beta0921-live-rules.mjs && node tests/beta0921-ranking-emulator.mjs && node tests/beta0921-cutover.mjs && node tests/beta0921-automatic.mjs --emulator"
firebase emulators:exec --only auth,firestore --project demo-syntax-atlas "node tests/firestore-hall-rules.mjs --with-soccer"
firebase emulators:exec --only auth,firestore --project demo-syntax-atlas "node tests/beta0921-ranking-emulator.mjs"
node tests/beta0921-automatic.mjs
node tests/beta0921-ranking-browser.mjs
npm test
npm run validate:data
npm run build
node tests/beta0921-offline-flow.mjs dist ../beta0921-spec/reference/flow16 ../hall-v2-review/offline/proof
git diff --check
```

| 검증 | 관찰 결과 |
|---|---|
| 구판과 타 게임 | 저장소 규칙 15개 흐름과 운영 후보의 DS Soccer 7개 흐름 통과. 30명 동시 참여, 호스트 권한, 교차 쓰기 원복 포함 |
| V2 보안과 순위 | 거부 26건, 동시 최고점 갱신, 동률 유지, 1·1·1·4 및 50위 경계 통과. 51개 대상에서 기존 우수 기록 보존, 변경 50 → 재실행 0 |
| 실제 REST 이관 경로를 로컬에서 실행 | 가상 150행 → 146명. 기존 우수 행 하나 보존, 145명 반영. 재실행 변경 0, 서버 TOP 50과 A안 일치. 공개 전 복구, 오래된 복구 거부, 공개 후 중지 및 빈 판 통과 |
| 모바일 Chromium 및 Auth·Firestore 에뮬레이터 | 새 원정 → 재시작·이어하기 → 오프라인 패배 → 온라인 전송 1회 → 새로고침 → 본인 순위 1행. 전투 중 요청 0건 |
| 합성 전송과 UI | 기기 전용·복원·참여 해제 기록의 소급 제출 차단. 8개 화면 크기에서 목록, 캐시, 빈 판과 실패 안내 통과 |
| 회귀 | npm test 3,429건, 데이터 검사 4,705건, 빌드 통과. 기존 500 kB 초과 청크 경고 있음 |

추가로 별도 에뮬레이터에서 V2 잠금 중 거부된 원정 기록을 남기고 공개 후 같은 프로필의 ‘전송 다시 시도’를 눌러 1회 전송을 확인했다. 재시도 전 자동 제출은 없었다. 오프라인 원정은 0.9.21 QA 패키지의 지정 경로로 실행했다. 난이도별 각 50전에서 73회와 75회 공격, 각각 25회 복원, 엔딩과 결과 화면으로의 복귀를 확인했다. 자연 플레이 승률이나 실기기 검증으로 해석하지 않는다.

첫 통합 검사에서 발견한 REST 읽기 시각 처리, 정각의 소수 초 표기 차이와 브라우저의 비동기 저장 대기 문제도 수정했다. 같은 표시가 다른 시각을 뜻하지 않도록 정각만 정규화하고, 실제 필드나 문서 버전이 변경되면 복구를 중단한다.

## 운영 보류

규칙 원문과 콘솔 색인 현황은 저장소 외부에 보관했다. Firebase CLI 로그인이 없어 관리 API로 원본 랭킹 문서와 규칙 릴리스·색인 메타데이터를 함께 내보내는 절차는 미완료다. 콘솔 수치 대조는 복구용 원문 파일을 대신하지 않는다. 색인 생성과 실제 READY, 운영 규칙 게시, 이관, 활성화, 실서비스 등록 및 공개 URL 재검증은 **NOT RUN**이다. 에뮬레이터는 운영 복합 색인의 존재를 증명하지 못한다. 운영 데이터 변경은 백업 검증과 사용자 승인 이후에만 진행한다.
