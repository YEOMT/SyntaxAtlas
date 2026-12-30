# 0.9.21 공용 순위 전환 및 복구

운영 방침은 **구판을 이관하지 않고 새 순위표에서 접수를 시작**하는 것이다. Pages와 Firestore는 별도로 전환한다. 구판 문서와 개인 기록을 초기화하지 않는다.

## 자료 범위와 순서

- 기기에 프로필별 전체 기록과 기존 세이브를 유지한다. 구버전 대기열을 보내지 않는다. 새 정책으로 시작한 원정에만 시작 허가를 남긴다. 참여 해제 시 그 프로필의 미제출 허가와 대기를 제거한다. 중간에 다시 켜도 다음 새 원정부터 적용한다.
- 브라우저의 익명 인증 한 주체가 한 자리를 쓴다. 공유 기기에서는 여러 프로필이 한 자리를 쓸 수 있다. 실제 이용자 수나 본인 확인에 쓸 수 없다. 보안 규칙은 소유권, 입력 범위, 개선 방향을 확인한다. 점수 조작 자체를 완전히 검증하지 못한다.
- `syntaxAtlasHallV2/board` 아래 `owners/{uid}`와 `claims/{rowKey}`를 묶어 등록한다. 역방향 문서는 클라이언트 읽기를 허용하지 않는다. 원래 UID는 인증 및 비공개 매핑에서만 쓴다. 학생 이름, 문장, 원정 ID, 기기 정보는 공개 행과 별칭 생성에 사용하지 않는다. 익명화 후에도 표시 정보와 철회·삭제 절차에 대한 학교 및 보호자 안내를 확인해야 한다.
- 공개 예시(합성) `{"alias":"별빛여우-4821","clearedBattles":6,"difficulty":2,"bestDamage":3000,"starterDeckId":"traveler"}`. 서버 문서에는 정렬용 tier와 서버 접수 시각 acceptedAt도 있다. 공개 키는 단말에서 게임 RNG와 독립적으로 만든 임의 128비트다.
- 인증 주체별 최고 기록 한 문서를 남긴다. 쿼리에서 승수, 난이도, 초과 피해 포함 최대 위력 내림차순, 접수 시각과 임의 키 오름차순으로 **50행**까지 읽는다. 세 성적이 동률일 때 순위는 1·2·2·4다. 구기록의 미상 난이도는 정렬에서만 1로 본다. 클라이언트가 따로 쓰는 컷 문서는 없다. 공용 저장량은 기록이 있는 익명 주체 수에 따라 늘어난다.
- 조회 한 번에 공개 문서 최대 50개, 순위 밖 본인 확인 시 1개와 비공개 식별자 조회가 필요하다. 빈 쿼리, 인덱스, 규칙 의존 읽기와 경합 재시도 비용도 고려한다. 실시간 구독은 없다. 로비·결과에서 명시적으로 목록을 열거나 새로고침할 때 조회한다. 화면에 남은 오프라인 목록은 조회 시각과 함께 표시한다.
- 전송 실패 시 영속 대기열에 남긴다. 재접속·앱 복귀·기동 시 재확인하고 활성 전투에서는 시작하지 않는다. 재시도에는 지수 지연, 흔들림, 횟수 제한이 있다. 소유권 변경·권한·스키마 거부는 자동 반복을 멈춘다. 동일 인증으로 돌아온 뒤 명예의 전당에서 재시도한다. 설정을 끄더라도 이미 서버에 접수된 기록은 삭제되지 않는다.

## 운영 진단과 백업

Pages와 Firebase는 별도로 전환한다. `deploy-pages.yml`은 main의 정적 사이트만 배포한다. 웹 설정의 `VITE_HALL_FIRESTORE_ENABLED=true`와 프로젝트 일치를 확인한 다음 Firebase를 확인한다. 첫 목록 조회도 익명 인증과 소유자 연결을 먼저 수행한다. 새 브라우저의 조회는 익명 사용자와 별칭 매핑을 만들 수 있다.

- 운영 대상은 `dsgames-fecef`의 `(default)`다. 콘솔에서 Authentication → 로그인 제공업체 → 익명, Firestore → 규칙, 색인 → 수동, 데이터 → `syntaxAtlasHallV2/board`를 확인한다.
- Node 24와 Firebase CLI 15.37.0의 로그인 세션을 사용한다. CLI 내부 세션 API를 사용하므로 버전을 바꿀 때 재검증한다. 관리자 키, 토큰, 계정 정보, 학생 원자료는 Git·이슈·PR에 올리지 않는다.
- 다음은 npm으로 설치한 CLI를 쓰는 PowerShell 예다. 이 저장소의 별도 도구 폴더를 쓰는 경우 `$env:FIREBASE_CLI_JS`에 해당 설치의 동일한 JS 경로를 지정한다. 로그인은 브라우저에서 운영자가 완료한다.

```powershell
$env:FIREBASE_CLI_JS = Join-Path (npm root -g) 'firebase-tools\lib\bin\firebase.js'
node $env:FIREBASE_CLI_JS login
node tools/beta0921/cutover.mjs inspect
```

`inspect`는 서버를 읽기만 한다. 규칙 릴리스와 원문, 복합 색인과 필드 예외, 인증 제공자 여부, 구판 3개와 V2 보드 및 owners·claims·entries를 백업한다. 랭킹 문서는 하나의 서버 readTime으로 읽는다. 다른 게임의 문서는 가져오지 않는다. Windows의 백업 위치는 `%LOCALAPPDATA%\SyntaxAtlas\HallV2\dsgames-fecef\<ID>`다. 다른 운영체제에서는 홈 폴더 아래 동일한 상대 경로를 쓴다. 계정 전용 로컬 저장소에서 실행한다. 원문을 보관하는 파일은 기밀이다. 원문 없이 집계만 있는 콘솔 확인 내역으로 이관하지 않는다.

- `report.json`의 각 읽기 결과, complete, rulesStatus, knownSharedRules, entries, anonymous, active, legacyReadOnly, plan을 확인한다. 권한 누락, 스키마 불일치, 소유권 충돌, 컷 불일치, 예상하지 못한 문서가 있으면 중단한다. 진단 결과와 백업 경로, 복구 방안을 먼저 보고한 뒤 운영자의 승인을 기다린다.
- `node tools/beta0921/migrate.mjs <비공개-스냅샷.json>`은 별도 평문 형식의 사전 집계 명령이다. 세 키 `syntaxAtlasHall`, `syntaxAtlasHallD1`, `syntaxAtlasHallD2`의 값은 각각 `{board,cut,decks}`다. 확인된 빈 판은 board와 cut이 모두 null이다. 이 파일과 새 도구의 Firestore 타입 보존용 snapshot.json은 형식이 다르다. 이관 대상은 공개판에 남은 행뿐이다. 소유자를 표시명으로 추측하지 않는다. 확인된 만료 UID 등 별도 제외 대상이 있으면 자동 적용을 중단하고 대조한다.
- 배포본과 같은 단일 구판 규칙은 9388982의 SHA-256으로 식별한다. 세 구판을 지원하는 0.9.20 규칙도 인식한다. `candidate.rules`는 버전별 기존 범위에 V2와 구판 쓰기 잠금 조건을 추가한다. 타 게임의 규칙이 다르면 별도 검토 후 재검증한다. 원격 규칙과 색인을 저장소 파일로 일괄 배포하지 않는다.

## 승인 이후의 단계별 명령

한 단계마다 점검하고 진행한다. 아래 `$id`는 **직전 inspect**의 백업 ID다. 이전 단계의 ID를 고정해서 일괄 실행하지 않는다. 각 쓰기 전에 새 백업을 만들고 검토 시점의 규칙·문서와 비교한다. 실패하거나 응답이 끊기면 재실행 전에 inspect로 상태부터 확인한다.

1. entries 복합 색인이 MISSING일 때만 다음을 실행한다. 다른 색인 삭제나 교체는 지원하지 않는다. COLLECTION 범위의 clearedBattles↓, tier↓, bestDamage↓, acceptedAt↑, 기본 문서 ID↑가 READY인지 확인한다.

```powershell
node tools/beta0921/cutover.mjs index $id --confirm=dsgames-fecef/index
```

2. 점검한 후보와 운영 원문의 차이를 확인한다. 운영자가 승인한 후보만 Firestore → 규칙에서 게시한다. 마지막으로 확인한 릴리스가 바뀌었다면 중단한다. 전환 도구는 규칙을 자동 게시하지 않는다. 다시 inspect하여 V2, knownSharedRules, anonymous, READY를 확인한다.

### 빈 순위표로 시작하는 경우 (채택)

구판 3개 컬렉션의 기존 기록은 옮기거나 삭제하지 않는다. 처음 여는 경우에만 `syntaxAtlasHallV2/board`와 하위 문서가 모두 없는지 확인한다. 색인과 규칙 확인 후 다음 명령은 설정 문서 한 개만 생성한다.

```powershell
node tools/beta0921/cutover.mjs fresh $id --confirm=dsgames-fecef/fresh
```

콘솔에서 직접 전환할 때도 같은 문서를 한 번에 생성한다. `schemaVersion`은 숫자 2, `active`, `legacyReadOnly`, `freshStart`는 모두 불리언 true다. 이미 문서가 있으면 덮어쓰지 않는다. 구판 쓰기가 닫히고 V2만 열린다. `inspect`는 이 모드에서 V2의 소유권·순서를 검증하며 구판과 차이가 있어도 이관을 계획하지 않는다.

공개 게임에서 전체 순위와 새로고침을 확인한다. 첫 조회는 별칭을 연결하지만 점수를 만들지 않는다. 기준은 **서버 접수 시점**이다. 구판 공개 기록이나 기기 전용 기록을 다시 보내지 않는다. 이미 통합판 참여를 선택한 0.9.21 기기의 미전송 V2 기록은 연결 복귀 또는 재시도로 접수될 수 있다.

중지할 때는 아래 `pause` 명령을 쓰거나 콘솔에서 `active`만 false로 바꾼다. `freshStart`와 `legacyReadOnly`를 유지한다. 중지 중에도 구판 이관은 차단된다. 검토와 승인 후 최신 inspect ID로 재개한다. 기존 점수와 별칭을 그대로 유지한다.

```powershell
node tools/beta0921/cutover.mjs resume-fresh $id --confirm=dsgames-fecef/resume-fresh
```

### 구판 이관 절차 (이번 전환에서는 사용하지 않음)

3. 구판 쓰기를 잠그고 V2도 닫아 둔다. 보드 상태는 schemaVersion 2, active false, legacyReadOnly true다. 다시 inspect하여 잠근 시점의 최종 자료를 확인한다.

```powershell
node tools/beta0921/cutover.mjs freeze $id --confirm=dsgames-fecef/freeze
```

4. 중복 UID는 A안으로 최고 한 건을 선택하고 V2가 더 높거나 동점이면 유지한다. 최초 접수 순은 구판 → D1 → D2의 각 acceptedOrder를 따른다. 이전 표시명을 전송하지 않고 기존 V2 별칭 또는 새 자동 별칭을 쓴다. 새 매핑·소유권·공개 행과 이관 표식을 한 번의 조건부 커밋으로 반영한다. 변경 전 백업과 journal.json은 함께 보존한다.

```powershell
node tools/beta0921/cutover.mjs import $id --confirm=dsgames-fecef/import
```

5. 다시 inspect하여 재실행 예상 변경이 0건이고 서버 TOP 50의 문서 순서가 A안과 일치하는지 확인한다. 예상 건수와 미상 값, 소유권 및 공개 필드도 대조한다. 이상이 없을 때만 활성화한다.

```powershell
node tools/beta0921/cutover.mjs activate $id --confirm=dsgames-fecef/activate
```

6. [공개 게임](https://yeomt.github.io/SyntaxAtlas/)에서 명예의 전당 → 전체 순위 TOP 50 → 새로고침으로 목록과 정렬을 확인한다. 기존 브라우저의 전송 거부 기록은 같은 프로필에서 ‘전송 다시 시도’를 사용한다. 비공개·기기 전용 기록을 소급 등록하지 않는다. 테스트 기록을 운영 순위에 남기지 않는다.

## 이상 시 복구

- 공개 전에는 잠긴 동일 이관의 journal과 원문, 전체 변경본, 문서 버전을 확인하고 이관분만 원복한다. 구판 쓰기는 잠긴 채로 남는다. 응답이 유실됐더라도 이관 표식으로 원래 작업을 확인한다. 이관 전이면 되돌릴 데이터 쓰기는 없다.

```powershell
node tools/beta0921/cutover.mjs rollback $id --confirm=dsgames-fecef/rollback
```

- 공개 후에는 확인된 백업 ID로 즉시 접근을 닫는다. 새로 접수된 기록과 매핑을 보존한다. 공개 전 원복을 실행할 수 없다.

```powershell
node tools/beta0921/cutover.mjs pause $id --confirm=dsgames-fecef/pause
```

- 규칙 자체에 문제가 있으면 이후 타 게임 변경분을 대조하고 별도 승인으로 Syntax Atlas 구간만 백업 버전으로 복원한다. 구판 실명 전송 및 쓰기를 자동으로 열지 않는다. 추가 색인은 자동 삭제하지 않는다. 로컬 세이브와 대기열은 유지한다.
