# 공용 닉네임 운영 절차

**배포 상태는 [검증 보고서](REPORT.md)를 확인하세요.** 기존 V2 규칙이 적용 중이면 닉네임 필드를 포함한 제출은 거부됩니다. 먼저 규칙을 검증·반영하고, 그 뒤 클라이언트를 병합하세요.

## 변경 경계

공용 프로젝트 `dsgames-fecef`의 기본 Firestore에서만 작업합니다. 앱의 익명 로그인과 배포자의 Firebase CLI 로그인은 별개입니다. 아래 명령은 이 PC의 기존 도구 배치를 기준으로 작성했습니다. 운영 담당자가 이 저장소 루트의 새 PowerShell에서 실행합니다. 로그인 링크, 인증 코드, 토큰, 백업 파일을 공유하거나 커밋하지 않습니다.

| 항목 | 0.9.22 | 0.9.23 |
|---|---|---|
| 소유권 | UID, owners, claims, rowKey와 alias 일치 | 동일 |
| 기록 생성·갱신 | 허용 필드·점수·서버 시각·향상 조건 검사 | 선택 필드 nickname만 추가 허용 |
| 이름만 수정 | 지원하지 않음 | 소유자 본인이 활성 보드에서 변경한 키가 nickname뿐일 때만 허용 |
| 공개 이름 | 자동 alias | 한글 완성형·영문·숫자 1~12자, 미등록 시 alias |
| 순위 | 기존 난이도·진행도·피해·등록 시각·키 | 동일. 이름은 정렬에 사용하지 않음 |
| 구버전·다른 게임 | V1 보호, 다른 게임 규칙 공존 | 기존 필드만으로 제출 가능. 기존 경로와 규칙 유지 |

## 인증과 대조

```powershell
$tools = (Resolve-Path '..\.local-tools').Path
$env:PATH = "$tools\node-v24.19.0-win-x64;$env:PATH"
$env:FIREBASE_CLI_JS = "$tools\firebase-cli-0921\node_modules\firebase-tools\lib\bin\firebase.js"
node $env:FIREBASE_CLI_JS login
if ($LASTEXITCODE -ne 0) { throw 'Firebase CLI login failed' }
node tools/beta0923/rules.mjs prepare
if ($LASTEXITCODE -ne 0) { throw 'Stop and review backup and permissions' }
$dir = '.local-validation/beta0923-live'
git diff --no-index -- "$dir/original.rules" "$dir/firestore.rules"
```

프로젝트에 접근할 수 있는 계정으로 브라우저에서 인증합니다. `prepare`는 현재 릴리스와 규칙 원본을 Git 제외 폴더에 백업합니다. 이전 V2 블록의 SHA-256과 공유 규칙 전체가 검증된 기존 조합일 때에만 해당 블록을 교체한 후보를 생성합니다. 실제 운영 규칙이 예상과 다르거나 백업 폴더가 이미 있으면 중단합니다. 릴리스와 백업은 보존하고 별도로 차이를 검토하세요. 순위와 문서 갱신 버전을 비교하는 파일에는 건수와 해시만 남습니다.

`git diff --no-index`의 종료 코드 1은 차이가 있음을 의미합니다. 닉네임 관련 변경만 있어야 합니다. 공유 서비스의 다른 규칙이 달라지면 진행하지 마세요. 사전 검증한 공유 후보의 LF 기준 SHA-256은 `4a61232eb0e55668da1c9e4ef04a5652fe975f8bda5f6f85dbcf45c3b106b7ca`입니다.

## 규칙만 반영하고 확인

같은 셸에서 차이를 검토한 후 실행합니다. 운영 릴리스가 바뀌었거나 새 백업을 만들지 못하면 멈춥니다.

```powershell
node tools/beta0923/rules.mjs preflight
if ($LASTEXITCODE -ne 0) { throw 'Release or candidate changed' }
node $env:FIREBASE_CLI_JS deploy --only firestore:rules --project dsgames-fecef --config .local-validation/beta0923-live/firebase.json --non-interactive
if ($LASTEXITCODE -ne 0) { throw 'Check Firestore rules release' }
node tools/beta0923/rules.mjs verify
if ($LASTEXITCODE -ne 0) { throw 'Review live release and document versions' }
```

이 설정은 후보 규칙 하나만 가리킵니다. 저장소 루트의 기본 설정으로 대신 배포하지 마세요. 검증은 배포된 규칙 전문, 릴리스 ID, 보드와 기록의 문서 갱신 시각, 상위 50개 순서를 읽습니다. 그 사이 정상 제출이 있으면 해시도 달라질 수 있습니다. 차이가 나면 별도로 확인하며 운영 기록에 쓰거나 되돌리지 않습니다.

복구가 필요하면 다른 배포가 없음을 확인하고 백업의 릴리스와 원본을 대조합니다. 운영 담당자가 동일한 규칙 전용 설정에서 `original.rules`를 지정해 이전 규칙을 복구할 수 있습니다. 기록 삭제나 이관은 필요하지 않습니다. 구 규칙에서는 이름 변경과 새 이름을 포함한 제출이 차단되므로 클라이언트 출시도 보류합니다.
