# Combat Impact & Game Feel 0.18.6

검증일: 2026-12-09 (KST). 기준 main `20c82c4be50f1f64426ebd322d1249916feed965` / PR #54. 브랜치 `codex/v0.18.6-combat-impact`.

## 변경

- 승인된 0.18.5 카드 프레임·희귀도 점수를 유지한다. 앱 표시/패키지/표시 모듈 버전만 0.18.6으로 올렸다. 의존성은 변경하지 않았다.
- `impactProfile`은 확정된 AttackResolution을 읽는다. 에너지는 finalPower, 몸체 반동은 actualHpLoss/maxHp에서 구한다. 기존 overkill SMALL/LARGE/MASSIVE 분류는 별도로 보존한다.
- 기존 CHARGE/LUNGE/IMPACT/RECOIL 안에서 응축 → 가속 → 충돌 자세 정지 → 파편/반동을 재생한다. 별도 공격·긴 차징·두 번째 피해 정산은 없다.
- 무대 크기와 실제 몸체 타격점을 사용한다. 새 FX는 무대 안에서 잘라내고 HP·이름·지역 안내·점수·룬 영역은 SVG clip에서 차감한다. 배경 진동은 기존 배경 캔버스의 일시적 복사본으로, 실제 좌우 여유 안에서만 수평 이동한다. 원본 배경/헤더/HUD DOM은 움직이지 않는다.
- 몬스터의 기본 fitting/발 기준 transform 아래 별도 반동 wrapper를 둔다. IMPACT에서는 hit 이미지와 알파 실루엣 밝기를 유지하고 idle을 실제 정지한다. RECOIL에서만 몸체·파편을 해방한다. 이동과 신장의 합도 실제 HUD 여유로 제한한다.
- 기존 AudioManager/SFX bus에서 발사 1~2층·충돌 1~4층을 재생한다. 기존 impact + impactLow 중복 호출은 교체했다. 충돌 합산 gain 최대 0.22(기존 SFX 버스 적용 전), 동시 voice 상한은 기존 8이다. 별도 AudioContext/외부 음원은 없다.
- 실제 HP 감소가 있는 1000/2000/5000 이상 공격은 BGM bus를 사용자 음량 기준 0.8/0.7/0.6으로 잠깐 줄이고 320ms에 복원하며, 먼저 완료/중단 정리가 오면 즉시 기준 음량으로 돌린다. 기존 기준 gain 0.8·곡·재생 위치·fade-out 완료→BGM 1초 무음→fade-in 정책은 유지한다.
- 문법 0피해에는 새 타격/처치 연출이 없고, 방어·HP 1 보호 0피해는 짧은 방패 반응만 사용한다. 부위 파괴는 처치와 구분한다. 효과 끄기/OS 동작 줄이기에서는 흔들림·몸체 변형·파편·강한 섬광을 없앤다.
- 일반 공격의 동기 표시 콜백 처리 시간을 한도 내에서 계측해, 긴 2배속 점수 나열이 정상 진행 중인데 대기 watchdog이 먼저 끝나는 문제를 수정했다. 새 FX의 WAAPI 시작 시각도 document timeline에 맞췄다.
- 완료/중단/숨김/뷰포트 변경 때 임시 FX와 공격 음향을 정리한다. 안내 pause/resume은 실행 중이던 애니메이션만 재개하여 이미 끝난 카드 돌진을 재시작하지 않는다.

## 표시 튜닝 시작값

다음은 사용자 확정 밸런스가 아닌 명세의 표시 시작값이다. 피해/턴/룬/문법 계산에는 쓰이지 않는다.

| 확정 위력 | 진동 상한 px | Hit Stop ms (1x) | Flash 기준 ms | 변형률 | 파편 상한 | 충돌 음향 층 |
|---|---:|---:|---:|---:|---:|---:|
| 1–99 | 0 | 0 | 30 | 0.5% | 4 | 1 |
| 100–299 | 1 | 25 | 40 | 1% | 8 | 2 |
| 300–599 | 2 | 40 | 50 | 1.5% | 12 | 2 |
| 600–999 | 3 | 55 | 60 | 2% | 18 | 3 |
| 1000–1999 | 4 | 70 | 70 | 3% | 24 | 3 |
| 2000–4999 | 6 | 90 | 85 | 4% | 36 | 4 |
| ≥5000 | 8 | 110 | 100 | 5% | 48 | 4 |

- 10000 이상은 기존 Score Heat White Hot 색을 사용하며 개수·진동·음량은 더 늘리지 않는다.
- 모바일 파편 최대 24, 340px 이하 가로 최대 12. 진동은 최대 4/2px이며 실제 공간이 부족하면 더 줄인다.
- 1/1.5/2배속은 기존 presentation clock을 사용한다. 카드 집결 최소 180ms·돌진 최소 140ms는 보존한다. 피격광은 hit-stop 동안 자세와 함께 유지하고 반동 초기에 원색으로 돌아온다. 충돌 핵의 소멸은 100~200ms 범위다.
- 몸체 반동 최대 PC 10px/모바일 3px/짧은 가로 2px. 좌우 HUD 안전 공간이 최종 상한이다. 빈 가장자리가 드러날 만큼 배경을 이동하지 않는다.

## 보존 경계

RunController, 문법/점수/룬 계산, 데이터, 보스, 보상, 원정·언어 계약, 저장/랭킹, 에셋/BGM 파일은 수정하지 않았다. 28장 덱·24단어·50전투와 `word-polish.0.18.5` 및 구정책을 유지한다. `package-lock.json`은 루트 앱 버전 두 곳만 변경했다.

## 실행 기록

원본 로그와 실패 시도는 `.local-validation/v0186/`에 분리 보존하며 과거 실행 결과로 대체하지 않는다.

| 실제 명령 | 종료 코드 | 확인 범위 |
|---|---:|---|
| `npm.cmd test` | 0 | 2163 PASS / FAIL 0 / SKIP 0, 최종 전체 단위·저장·정산·언어 회귀 |
| `npm.cmd run validate:data` | 0 | 3668 checks |
| `npm.cmd run build` | 0 | 239 modules, production 생성. 기존 500kB chunk 권고 경고는 남음 |
| `node tests/combat-impact0186-browser.mjs` | 1 | 8 viewport·19 표시 사례·8 실제 공격 PASS, 마지막 viewport 순간 locator 누락 |
| `node tests/combat-impact0186-browser.mjs --flow=viewport` | 0 | 수정된 정확한 CHARGE 전환·실제 9번째 공격, IMPACT/RECOIL resize 정리 |
| `node tests/score-heat0181-browser.mjs` | 0 | 최종 7묶음, 연마 +1/+3 실제 공격 2회, 전체화면·감점·고점 |
| `node tests/rune-identity-fx-browser.mjs` | 0 | 룬 57사례·자원 룬 3종 |
| `node tests/landscape-effects0184-browser.mjs` | 0 | 실제 공격/룬 근거/정산 1회/점수 경계 |
| `node tests/card-refinement0185-browser.mjs` | 0 | 승인 카드 13화면 |
| `node tests/cross-device-battle0184-browser.mjs` | 0 | 기존 UI 12화면 |
| `node tests/immersive-tutorial017-browser.mjs` | 0 | 최종 실제 튜토리얼 3화면, 54 checks / 오류 0 |
| `node tests/guided-browser.mjs` | 1 | 옛 초기 저장 fixture 거부, 아래 제한 참조 |

통합 타격 브라우저 검사는 한 번의 전체 PASS 종료가 아니라 **완료된 8화면+19 표시 사례+8공격과 별도 viewport 재검사 1공격**의 분할 근거다. 원래 실패 코드를 지우지 않았다. 이후 독립적으로 완료된 검사도 다시 반복하지 않았다. 전체 실행의 locator가 200ms CHARGE를 놓친 부분은 실제 phase callback에서 resize를 요청하도록 수정했으며, 공격 중 정지/강제 클릭이나 assertion 완화는 없다.

8개 대표 화면: 1440×900, 1280×720, 1024×768, 1024×600, 844×390, 844×310, 390×690, 320×480. 모바일은 coarse-pointer context로 확인했다. 모든 단계에서 손패·조합대·HP·안내·룬의 실제 좌표를 비교했고, 무대/SVG HUD 제외 경계와 원래 몸체 scale을 확인했다. 파편은 PC 48 / 모바일 24 / 짧은 가로 12 이내였다.

## 검사 중 발견과 처리

- 첫 전체 단위 검사는 2160 PASS / 1 FAIL이었다. 앱 버전 assertion만 0.18.5에 남아 있었다. 요청한 앱 0.18.6에 맞게 갱신했고 원정 0.14.0/언어/생성기/28장 검사는 유지했다.
- 옛 `guided-browser.mjs`는 현재 저장 경계에 맞지 않는 NEW_RUN fixture를 저장하다가 실패했다. 이 테스트를 삭제/skip하거나 저장 계약을 변경하지 않았다.
- 현재 `immersive-tutorial017-browser.mjs`도 첫 피해의 HP 37을 고정 기대했다. 기준 main 비교에서 실제 새 정책은 60피해/잔여 HP 17이었다. `word-polish.0.18.5`이면 17, 구정책은 37을 그대로 검사하도록 한 줄을 보완했다. 피해 기대치를 임의로 낮추지 않았다.
- 초기 브라우저 실행 중 소스 감시 재로딩(`q is not defined`)이 서버 로그에서 확인됐다. 검사 서버를 독립 캐시로 분리하고 실제 watcher를 닫았다. 부하가 겹친 Score Heat 고연마 공격은 watchdog timeout을 기록했다. 기준 main과 수정본 모두 별도 순차 진단에서는 정상 종료했다. assertion·오차를 완화하지 않았다. 이후 24단어 55이벤트의 2배속에서는 단독 실행도 시간 초과했다. 기준 main은 18.37초/수정본은 18.74초, 실제 동기 표시 콜백 약 4초가 계획된 대기에 더해지는 것이 계측됐다. 따라서 일반 공격의 반환된 동기 표시 작업을 대기 watchdog에서 분리했다(콜백당 최대 1초, 공격 전체 최대 plannedDuration만 credit). 기존 활성 대기 예산 `planned + max(2000, 35%)`와 비진행/비동기 대기 감시는 그대로다. 결과에 `viewWorkMs`를 기록하며 과도한 콜백은 여전히 시간 초과·한 번 정리를 검증한다. 튜토리얼의 안내/숨김 pause clock은 변경하지 않았다.
- 초기 viewport resize만 사용한 모바일 표본은 coarse pointer가 없어 PC 축소 경로였다. 최종 검사는 hasTouch/isMobile context를 별도로 만들어 다시 확인했다. 초기 표본을 모바일 PASS로 사용하지 않는다.

## 한계 / NOT RUN

물리 iPhone/iPad/Android 터치·실제 스피커 청취·모바일 GPU/배터리 성능, 다른 브라우저 엔진, 자연 50전투 및 자연 고득점 비교 영상은 NOT RUN이다. 표시 fixture의 고정 위력과 지정된 실물 카드의 엔진 공격은 자연 플레이 달성 기록이 아니다. 짧은 가로에서는 기존 점수 영역과 HUD가 차지하는 공간이 커, 안전하게 잘린 FX가 PC보다 절제되어 보인다. 기존 배치를 바꾸지 않았다.

main 병합·Pages 설정·공개 배포는 실행하지 않았다. 사용자 검토 후 별도 승인 사항이다. PR의 workflow는 검증만 실행하며 Pages artifact/deploy는 main 전용 guard를 유지한다.
## 화면과 실제 공격 증거

아래 4장은 1440×900에서 **표시용 위력 5000 fixture**의 단계별 캡처다. 반동 캡처는 약 45ms에서 표시 애니메이션을 정지해 확인했다. 실제 원정 달성 점수/피해 기록으로 사용하지 않는다.

| 응축 | 발사 |
|---|---|
| ![응축](evidence-0.18.6/01-charge.png) | ![발사](evidence-0.18.6/02-lunge.png) |
| 충돌 자세 정지 | 반동·충격파 |
| ![충돌 정지](evidence-0.18.6/03-impact-hold.png) | ![반동](evidence-0.18.6/04-recoil.png) |

실제 등록 카드 사본 24장과 룬 3종의 지정 상태 공격은 별도다. 1/1.5/2배속 모두 finalPower 51,065, 실제 HP 감소 77, 55/55 이벤트 일치, 공격 1회·턴 6→5였다. 2배속 최종 실행의 동기 표시 계측은 약 5.14초, 전체 표시 약 20.13초였으며 FINISHED로 끝났다. 원정/RNG/정산 값은 표시 전후 및 중복 FINISH 명령에서 보존됐다. 자연 획득/자연 고득점 검증이 아니다.

실제 공격 영상은 로컬 `.local-validation/v0186/actual-video/assigned-24word-attack.webm`(화면 기록, 실제 청취 아님)에 보존했다. [축약된 기하·프로필·실제 명령 결과](evidence-0.18.6/results.json). 공개 문서는 개인 절대 경로와 원본 대량 로그를 포함하지 않는다.

## 변경 파일 범위

표시 로직: `src/engine/presentation.js`, 신규 `src/engine/impactProfile.js`, `src/ui/monsterArt.js`, 신규 `src/ui/combatImpact.js/.css`, `src/ui/responsive.css`(반동 wrapper/정지 선택자), `src/main.js`(CSS import), `src/services/audio.js`. 앱 버전: `src/appVersion.js`, `package.json`, `package-lock.json`. 검사: 신규 impact 단위/오디오/브라우저 3파일과 버전·현재 튜토리얼 기대값 2파일. 나머지는 README/인계/구조/CHANGELOG/이 보고서와 대표 증거다.

고정 출력인 과거 `docs/evidence-0.1.1/timing.json`, `reward-distribution.json`은 검사 래퍼에서 원본 복원했다. 이번 raw 결과·실패 시도·영상은 별도 로컬 폴더에 남겼다. 게임 코드/언어 데이터/룬·정책 수치/원본 에셋/랭킹·저장 파일에 허용 범위 밖의 변경은 없다.
