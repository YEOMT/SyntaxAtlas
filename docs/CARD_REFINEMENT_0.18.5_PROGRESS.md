# v0.18.5 진행 기록

- 기준: 최신 main `f53a28b9399f2e4c43bac3ddcf906c44a3601334`; 시작 작업 트리 clean.
- 브랜치: `codex/v0.18.5-card-refinement-rarity`.
- 본명세: `spec/v0.18.5/CARD_REFINEMENT_SPEC.md`; 승인 시안: 같은 폴더 `approved-card-reference.png`. 사용자 §20은 이 시안의 금속 명암·품사색 세공을 실제 구현 목표로 지정한다. 실제 크기/비율과 입력 영역 보존이 우선이다.
- Phase A: 분리된 기준 checkout에서 13 viewport × 5종 적의 카드/구역 좌표와 전후용 캡처 확보. 원본은 ignored `.local-validation/v0185/before`.
- Phase B: 기존 렌더러의 100×106 CSS px 12종 갤러리에서 별도 frame/본문 세공/정적 광택을 구현·시각 검토. 최종 실제 전투/모바일 공간 검증 전이다.
- Phase C: 표시 모드별 희귀도, 내 덱 실제 목록과 메뉴를 복원. 특수 상세/선택/형태 경로는 유지. 집중 브라우저 검증 진행 예정.
- Phase D: 신규 `word-polish.0.18.5`를 NEW_RUN에만 적용. 예전 상수/기본 정의는 보존. 공통 계산과 UI·엔진·상점·보상·보스 영수증 연결 작업 중.
- Phase E: 최종 단위/데이터/빌드·브라우저 검사, 캡처 비교, 랭킹 정책 한계 보고 후 PR. 아직 PASS로 간주하지 않는다.

공개 Firebase 연결, main 병합 및 배포는 수행하지 않는다. 실제 기기 터치/청취는 NOT RUN이다.

## 완료 체크포인트 · 2026-12-09

- Phase B–D 완료: 승인 방향 프레임/연마, 표시 목적별 희귀도와 실제 내 덱, 신규 희귀도 점수·구정책 보존.
- Phase E 완료: 전체 2,151 단위·3,668 데이터·빌드, 13화면 카드 전후와 기존 관련 브라우저 검사 PASS. 상세 근거는 `CARD_REFINEMENT_0.18.5_REPORT.md`와 `evidence-v0.18.5/`.
- 실패 중간 증거는 `.local-validation/v0185/`에 보존. 최종 브랜치 커밋/PR 단계이며 사용자 디자인 승인·공용 랭킹 연결·실기기는 별도다.
