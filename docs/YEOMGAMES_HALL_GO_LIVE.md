# YeomGames (dsgames-fecef) — Syntax Atlas 명예의 전당 공개 연결 체크리스트

기준: 2026-12-12, 사용자 제공 Firebase Console 설정. 이 브랜치는 **설정 준비만** 한다. 실서버 Rules 게시, Authentication 설정, GitHub Actions 변수 설정, main 병합 및 GitHub Pages 배포를 실행하지 않았다.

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

## 중요한 보안 문제: 실제 Firestore Rules가 전체 공개

사용자가 제공한 현행 Firebase Console Rules:

```firestore-rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

이는 모든 Firestore 경로를 익명으로 읽고, 임의 변경·삭제할 수 있게 한다. **Syntax Atlas의 세부 match를 추가해도 보호되지 않는다.** Firestore Rules의 여러 허용 조건은 OR로 평가되기 때문이다.

**실제 콘솔 Rules가 위 한 개뿐인 것**까지는 사용자 제공 내용으로 확인했지만, 이 Firestore를 다른 게임이 사용하는지는 확인하지 못했다.

### 실제 콘솔에서 해야 할 일 (순서 엄수)

1. Firebase Console → `dsgames-fecef` → Firestore Database → `(default)` 데이터베이스, Data 탭의 기존 컬렉션·문서 경로를 확인한다. 기존 Firestore 사용 앱이 있다면 각각의 접근 정책을 먼저 수집한다. RTDB rules와 Firestore rules는 서로 별개다.
2. **기존 Rules 텍스트를 백업**하고, 다른 앱이 Firestore를 쓰지 않는다고 확인되면 이 저장소의 [`firebase/firestore.rules`](../firebase/firestore.rules) 전체를 Rules 편집기에 붙여넣고 게시한다. 이 파일은 `syntaxAtlasHall/board`와 `syntaxAtlasHall/cut`만 엄격히 허용하고, 그 밖의 Firestore 문서 접근은 거부한다. 다른 앱이 Firestore를 사용한다면 각 앱의 최소 권한 규칙을 먼저 안전하게 통합해야 하며, 어떤 경우에도 broad `allow ...: if true`를 남기면 안 된다.
3. 게시된 규칙에서 비인증 읽기·쓰기·삭제가 거부되는지, 익명 Auth의 정상 후보만 거래(transaction)로 두 문서를 원자적으로 변경할 수 있는지 확인한다. 기존 에뮬레이터 검증 기록: [`FIRESTORE_HALL_0.16.1_REPORT.md`](FIRESTORE_HALL_0.16.1_REPORT.md). 이는 **실서버 검증이 아니다**.
4. Authentication → Sign-in method에서 `Anonymous` 로그인을 사용 설정한다. `Firestore Database`의 `(default)`가 없다면 생성하고 리전 및 비용을 검토한다. 기존 RTDB가 있다고 Firestore가 자동 생성되는 것은 아니다.
5. 서버 Rules 게시·검증 완료 후에만 GitHub 저장소 `Settings → Secrets and variables → Actions → Variables`에서 Repository variable **`VITE_HALL_FIRESTORE_ENABLED` = `true`**로 변경한다. 다른 4개 Firebase 공개 값은 이 브랜치의 워크플로에 이미 명시돼 있으므로 다시 등록할 필요 없다.
6. PR을 main에 병합 후 GitHub Pages `Test, build and deploy Pages` 워크플로를 실행한다. **main에 병합·배포하기 전에는 true를 설정해도 사용자 사이트가 즉시 바뀌지 않는다**(다음 main 빌드부터 반영). 반대로 플래그를 false로 변경해도 **이미 배포된 JS 번들이 즉시 꺼지지는 않으며 main을 재배포**해야 한다.
7. 실기기와 브라우저 2개로 접속→공용 명예의 전당 읽기→실제 종료 원정에서 후보 전송→동점·재접속·오프라인·중복 제출 확인. Firestore Data 탭의 `syntaxAtlasHall/board`, `syntaxAtlasHall/cut`를 함께 확인한다. 처음에는 두 문서가 없어도 정상이다.
8. Permission denied, quota, UID 변경, 기타 실패 시 게임을 막거나 기록을 지우지 않는다. 기존 IndexedDB 영속 후보가 남도록 한다.

## 운영 주의 및 미완료

- 현재 공용 ruleset 식별자: `syntax-atlas.0.15.0`. 그러나 최신 신규 원정은 `word-polish.0.18.5`(희귀도 WORD 10/15/20) 및 `vocabulary.0.19.0` 계열을 사용한다. 동일 ruleset으로 다른 점수 정책 기록이 섞일 수 있다. **공식 경쟁 랭킹으로 개방하기 전에 대상 점수 정책과 과거 완료 기록 처리 기준을 확정하고 테스트해야 한다.** 이번 PR에서는 임의로 랭킹·저장·게임 정책을 변경하지 않는다.
- Firebase Rules는 유효한 필드/원자적 Top50 갱신은 검사하지만 실제 플레이·득점 진위는 서버에서 재연산하지 않는다. 익명 UID를 1인 1계정으로 신뢰해서는 안 된다.
- 공유 보드가 단일 Firestore 문서이므로 동시 갱신 경합 및 사용량 제한이 존재한다.
- 실제 프로젝트의 Firestore 데이터·Rules·Authentication 상태, GitHub variable, 공개 서버 읽기/쓰기 및 실기기 성공은 아직 **미확인**이다.
- **이 브랜치를 merge만 해서는 공용 랭킹 연결이 활성화되지 않는다.** 위의 수동 Rules 게시/확인, 플래그 true, main 재배포가 필요하다. 안전성 문제 때문에 이를 자동화하지 않는다.
