# 공용 랭킹 운영 전환 기록

**FIRESTORE PRODUCTION DEPLOYMENT — BLOCKED**

병합을 보류합니다. 이 PC의 Firebase CLI 15.37.0에서 인증된 관리 계정을 찾지 못했습니다. 익명 게임 계정과 관리자용 CLI 로그인은 별개입니다. `node tools/beta0923/rules.mjs prepare`를 다시 실행해도 `Firebase CLI login required`로 종료됐습니다(코드 1). 운영 API에 접근하기 전입니다.

| 확인 항목 | 상태 | 근거 |
|---|---|---|
| 대상 프로젝트와 DB | BLOCKED | 도구에 지정된 대상은 `dsgames-fecef`, `(default)`입니다. 실제 접근 권한과 리소스 상태를 확인하지 못했습니다. |
| 운영 규칙 전문·릴리스·랭킹 지문 백업 | BLOCKED | 백업을 만들지 못했습니다. 문서 수와 순위는 미확인입니다. |
| 이전·신규 규칙 차이 | PASS, 로컬 | 0.9.22 V2는 별칭만 받습니다. 0.9.23 후보는 선택 필드 `nickname`을 허용하고 소유자에게만 이름 단독 변경을 허용합니다. 저장소의 후보 규칙 변경은 필요하지 않았습니다. |
| 공유 후보의 기존 게임 보호 | PASS, 에뮬레이터 | 기존 규칙 조합 재구성, V2 외 영역 비교, G~M 공존 검사와 교차 쓰기 거부 |
| 배포 직전 검사·게시·재조회 | BLOCKED | `preflight`, `deploy`, `verify` 모두 NOT RUN |
| 배포 전후 운영 릴리스 ID·게시 시각·문서 버전 및 순위 | 미확인 | 이번 작업에서 운영 쓰기나 배포를 실행하지 않았습니다. 실서비스 보존 검증은 NOT RUN입니다. |
| 공개 주소의 실제 프로필 등록·수정 | NOT RUN | 소유권을 확인한 실제 프로필과 정상 원정이 필요합니다. 허위 점수를 게시하지 않았습니다. |

명세에 기재된 운영 게시일은 사용자 검수 자료입니다. 현재 운영 상태로 재확인하지 못했습니다. 로컬에서 검증한 공유 후보의 LF 기준 SHA-256은 `4a61232eb0e55668da1c9e4ef04a5652fe975f8bda5f6f85dbcf45c3b106b7ca`입니다. 이전 규칙을 적용한 테스트 보드에서는 구버전 제출이 거부됐고, 같은 보드에서 이 후보를 적용한 뒤 복구됐습니다.

## 이어서 진행하는 방법

저장소 루트의 PowerShell에서 프로젝트에 접근할 수 있는 계정으로 로그인합니다. 인증 코드나 토큰은 공유하지 않습니다.

```powershell
$t = (Resolve-Path '..\.local-tools').Path
$env:PATH = "$t\node-v24.19.0-win-x64;$env:PATH"
$env:FIREBASE_CLI_JS = "$t\firebase-cli-0921\node_modules\firebase-tools\lib\bin\firebase.js"
node $env:FIREBASE_CLI_JS login
```

PR #110 추가 작업에서도 Firebase CLI의 기본 세션과 등록 계정은 0개였고 `prepare`가 인증 단계에서 중단됐습니다. 로컬 에뮬레이터에서는 이전 규칙의 수동 등록 거부, 후보 규칙 적용, 같은 기록의 명시적 재전송과 중복 방지를 확인했습니다. [검사 결과](NICKNAME_QA.md)

로그인 후 [기존 배포·복구 절차](../beta0923/FIRESTORE.md)를 따릅니다.

1. `node tools/beta0923/rules.mjs prepare`가 성공해야 합니다. `.local-validation/beta0923-live`에 보관한 원본과 신규 후보의 차이, 릴리스 ID, 문서 수·갱신 시각 및 순위 지문을 확인합니다. 예상하지 못한 기존 규칙이거나 이미 운영에 반영된 경우 배포하지 말고 대조합니다.
2. V2 밖의 변경이 없고 에뮬레이터에서 검증한 후보와 일치해야 합니다. `node tools/beta0923/rules.mjs preflight`로 릴리스·규칙 불변 여부를 검사하고 직전 랭킹 지문을 확인합니다.
3. 위 확인이 모두 성공한 경우에만 `node $env:FIREBASE_CLI_JS deploy --only firestore:rules --project dsgames-fecef --config .local-validation/beta0923-live/firebase.json`을 실행합니다. 저장소 루트 설정으로 공유 규칙 전체를 교체하지 않습니다.
4. `node tools/beta0923/rules.mjs verify`로 게시 원문, 릴리스, 문서 갱신 버전과 TOP 50을 대조합니다. 새 릴리스 시각을 기록합니다. 동시 등록으로 지문이 바뀌면 변경을 조사하고 운영 기록을 덮어쓰지 않습니다. 규칙에 문제가 있으면 동시 변경이 없는지 확인한 후 백업한 이전 규칙만 복구합니다.
5. 실제 정상 원정과 본인 프로필로 등록·이름 변경을 확인한 뒤 병합 보류 여부를 다시 판단합니다. 백업·CLI 인증 정보는 Git에 포함하지 않습니다.
