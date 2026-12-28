# 0.9.15 동명사와 동사 문형 검수

원본 패키지의 `QA/gerund/check.mjs`, `QA/verbs/check.mjs`, `QA/transfer/check.mjs`를 작업 트리의 등록 카드로 실행했다. 아래 383 + 164행은 해석 검토 대상이다. 해석 후보를 자동 합격 수에 더하지 않았다. 기준 데이터는 각 스크립트의 고정 생성 순서이며 난수 추출은 없다.

## 동명사

- 63개 머리 × 6개 정의 명사 378행. habit은 반복 행동, dream과 goal은 소망·목표, duty는 할 일, purpose와 plan은 의도·계획을 정의하는 독해를 먼저 택했다. 예를 들어 *My goal is helping a friend.*의 주어는 도움을 주는 사람이 아니며 뒤의 활동이 목표의 내용이다. 여섯 묶음 모두 각 63행 FULL · GERUND_SUBJECT_COMPLEMENT로 확인했다. dream과 plan은 동사로도 쓰이므로 주어 명사구에서 선택 가능한 **명사 뜻**을 조회했다. 다른 문맥의 *The plan is working.*은 실제로 계획이 효과를 발휘한다는 진행형 해석도 자연스럽다. 모든 중의성을 해소한 것은 아니다.
- *Reading books are important.*와 *Watching games are important.*는 각각 읽을거리인 책들, 관람 대상인 경기들이라는 복수 명사구로도 분석된다. *Helping students are important.*와 *Teaching students are important.*도 도와주는 학생들, 가르치는 학생들이라는 독해가 있다. 네 행 모두 현재 분사 수식으로 FULL이며 동명사 근거는 없다. 특히 watching games는 문맥상 활동의 뜻일 가능성이 높다. 활동을 뜻할 때는 단수 is를 쓴다. 교사가 의도한 의미를 자동으로 알 수는 없다.
- *Helping the students are important.*에는 관사가 동사 뒤에 있어 같은 수식 독해를 성립시키기 어렵다. 동명사 주어 전체와 are의 수일치를 MINOR로 판단했다. 명시적 쉼표가 있는 분사구문과 구분했다.
- 별도의 비교 1,607행은 긍정 1,433, 대조 80, 오류 60, 문맥 34가 모두 기대 결과와 일치했다. 병렬 목적어는 하나의 지배 동사가 병렬 동사구 전체를 취하도록 했다. *I like going to school and running.*에서 running은 to의 목적어가 아니다.

## 동사 65종

실행 결과는 기존 대표 184, 확장 89, 통제 66이 모두 일치했다. V0211의 사람 주어와 같은 수의 역할 명사는 2형식, V0229의 수혜자와 별도 사물은 4형식, V0242의 목적어 + to be는 5형식이다. V0229와 달리 *She found me a good teacher.*는 평가와 수혜가 모두 가능하다. 같은 주절·같은 두 명사구를 소비하는 유효 분석이 있어야 항구에서만 후자를 채택한다.

- V0274–0297 문맥 24건은 FULL 12, FRAGMENT 11, UNSUPPORTED 1이다. allow의 수혜자와 대상, remember의 절대 용법, run의 운영 용법을 분리했다. V0275의 her money는 자동 선택 시 소유 한정사 + 명사가 가능하다. V0278의 keep은 사람을 어떤 상태로 유지하는 5형식이 선택되었다. 물건을 따로 맡아 둔다는 의도라면 for가 더 분명하다. V0290은 방을 운영한다는 독해, V0296은 기존 old school의 방식 독해다. V0292의 see + 사람 + 형용사는 미지원이다.
- V0299–0300, V0306–0308, V0322–0326의 목적 부정사 10건은 모두 SVO + 목적 부사구로 FULL이다. 목적어의 동작을 나타내는 5형식으로 허용한 것은 아니다. *I eat him to read.*처럼 상황이 부자연스러워도 주어가 읽기 위한 행위로 해석한 구조 채점이다. 문맥과 상식을 점수화하지 않는다.
- 동사별 단독 사용 65건은 FULL 31, FRAGMENT 30, ZERO 4다. 보어가 없거나 조동사만 남은 입력을 자동사로 승격하지 않았다. 수혜자 후보 65건은 FULL 13, ZERO 51, UNSUPPORTED 1이다. V0391의 play는 미지원이다. V0419 keep은 5형식이며 나머지 12건은 4형식이다. 예를 들어 read·teach와 a chance의 결합은 문맥 없이 자연스럽다고 보장할 수 없다.
- 아래 결합 수는 모달을 제외하고 같은 문형에 별도 제약을 둔 항목까지 포함해 182→201개이다. 앞 세 숫자는 기존 대표/확장/통제 문장 수다. 뒤 두 열은 *I + 동사*와 *I + 동사 + him a chance* 문맥에서 FULL이면 실제 내부 문형을, 그 외에는 관찰한 등급 또는 지원 상태를 표시한다. 신규 결합의 독립 양성·음성, 관사 및 어형, 대등·내포절 검사는 `node --test tests/beta0915-frames.test.js` 5개 묶음에 수록했다.

| 동사 | 현재 결합 | 결합 수 | 검사 | 단독 | 수혜자 후보 |
|---|---|---:|---:|---|---|
| be | svc.adj, svc.np, beLocative | 3→3 | 3/0/1 | V0374 ZERO | V0375 ZERO |
| have | svo, svoc.bare, svoc.ing, svoc.pp | 4→4 | 4/0/1 | V0376 FRAGMENT | V0377 ZERO |
| do | svo, sv | 2→2 | 2/0/1 | V0378 FRAGMENT | V0379 ZERO |
| go | sv, svc.adj | 1→2 | 1/2/1 | V0380 sv | V0381 ZERO |
| come | sv | 1→1 | 1/0/1 | V0382 sv | V0383 ZERO |
| run | sv, svo | 1→2 | 1/2/1 | V0384 sv | V0385 ZERO |
| live | sv | 1→1 | 1/0/1 | V0386 sv | V0387 ZERO |
| work | sv | 1→1 | 1/1/1 | V0388 sv | V0389 ZERO |
| play | sv, svo | 2→2 | 2/2/1 | V0390 sv | V0391 UNSUPPORTED |
| eat | sv, svo | 2→2 | 2/0/1 | V0392 sv | V0393 ZERO |
| read | sv, svo, svoo(audience), svo.content | 4→4 | 4/2/1 | V0394 sv | V0395 svoo |
| like | svo, svo.gerund, svoc.to, svo.to, svo.gerund, svoc.pp, svo.content | 6→7 | 6/2/1 | V0396 FRAGMENT | V0397 ZERO |
| want | svo, svoc.adj, svoc.ing, svoc.to, svo.to, svoc.pp | 5→6 | 5/1/1 | V0398 FRAGMENT | V0399 ZERO |
| need | svo, svoc.to, svo.to, svo.gerund, svoc.pp | 5→5 | 5/1/1 | V0400 FRAGMENT | V0401 ZERO |
| make | svo, svoo, svc.np, svoc.adj, svoc.np, svoc.bare | 5→6 | 5/2/1 | V0402 FRAGMENT | V0403 svoo |
| give | svo, svoo | 2→2 | 2/2/1 | V0404 FRAGMENT | V0405 svoo |
| see | svo, svo.content, sv, svoc.np, svoc.bare, svoc.ing, svoc.pp, svo.wh | 6→8 | 6/3/1 | V0406 sv | V0407 ZERO |
| help | sv, svo, svoc.to, svoc.bare, svo.to, svo.bare | 6→6 | 6/2/1 | V0408 sv | V0409 ZERO |
| feel | svc.adj, svc.np(like), svo, svoc.bare, svoc.ing, svo.content | 6→6 | 6/2/1 | V0410 FRAGMENT | V0411 ZERO |
| become | svc.adj, svc.np | 2→2 | 2/0/1 | V0412 ZERO | V0413 ZERO |
| look | svc.adj, sv(at), sv(for), svc.np(like), sv | 4→5 | 4/3/1 | V0414 sv | V0415 ZERO |
| take | svo, svoo(duration) | 2→2 | 2/3/1 | V0416 FRAGMENT | V0417 ZERO |
| keep | svo, svoc.adj, svoc.np, svoc.ing, svoc.pp, svo.gerund | 6→6 | 6/2/1 | V0418 FRAGMENT | V0419 svoc.np |
| find | svo, svo.content, svo.wh, svoo, svoc.adj, svoc.np, svoc.ing, svoc.pp | 7→8 | 7/3/1 | V0420 FRAGMENT | V0421 svoo |
| show | svo, svoo, svo.content, svo.wh, svoo.wh | 5→5 | 5/3/1 | V0422 FRAGMENT | V0423 svoo |
| create | svo | 1→1 | 1/1/1 | V0424 FRAGMENT | V0425 ZERO |
| improve | sv, svo | 2→2 | 2/0/1 | V0426 sv | V0427 ZERO |
| develop | svo, sv | 2→2 | 2/0/1 | V0428 sv | V0429 ZERO |
| change | sv, svo | 2→2 | 2/0/1 | V0430 sv | V0431 ZERO |
| send | svo, svoo | 2→2 | 2/2/1 | V0432 FRAGMENT | V0433 svoo |
| will | modal | 0→0 | 1/0/1 | V0434 ZERO | V0435 ZERO |
| think | sv, svo.content, svoc.adj, svo(question) | 4→4 | 4/3/1 | V0436 sv | V0437 ZERO |
| know | sv, svo, svo.content, svoc.to, svo.wh | 4→5 | 4/2/1 | V0438 sv | V0439 ZERO |
| say | svo, svo.content, svo.wh | 3→3 | 3/2/1 | V0440 FRAGMENT | V0441 ZERO |
| enjoy | svo, svo.gerund | 2→2 | 2/0/1 | V0442 FRAGMENT | V0443 ZERO |
| finish | svo, svo.gerund, sv | 3→3 | 3/0/1 | V0444 sv | V0445 ZERO |
| can | modal | 0→0 | 1/0/1 | V0446 ZERO | V0447 ZERO |
| watch | svo, svoc.bare, svoc.ing, sv | 4→4 | 4/2/1 | V0448 sv | V0449 ZERO |
| notice | svo, svoc.bare, svoc.ing, svo.content, svo.wh, sv | 5→6 | 5/2/1 | V0450 sv | V0451 ZERO |
| allow | svo, svoc.to, svoo, svo.gerund | 2→4 | 2/7/2 | V0452 FRAGMENT | V0453 svoo |
| try | svo, svo.to, svo.gerund, sv | 4→4 | 4/2/1 | V0454 sv | V0455 ZERO |
| remember | svo, svo.to, svo.gerund, svo.content, svo.wh, sv | 5→6 | 5/5/1 | V0456 sv | V0457 ZERO |
| plan | svo, svo.to, sv(on), sv | 3→4 | 3/2/1 | V0458 sv | V0459 ZERO |
| smile | sv | 1→1 | 1/1/1 | V0460 sv | V0461 ZERO |
| write | sv, svo, svoo | 3→3 | 3/3/1 | V0462 sv | V0463 svoo |
| solve | svo | 1→1 | 1/0/1 | V0464 FRAGMENT | V0465 ZERO |
| visit | svo, sv | 1→2 | 1/1/1 | V0466 sv | V0467 ZERO |
| protect | svo | 1→1 | 1/0/1 | V0468 FRAGMENT | V0469 ZERO |
| discover | svo, svo.content, svo.wh | 3→3 | 3/0/1 | V0470 FRAGMENT | V0471 ZERO |
| answer | sv, svo | 2→2 | 2/0/1 | V0472 sv | V0473 ZERO |
| buy | svo, svoo | 2→2 | 2/2/1 | V0474 FRAGMENT | V0475 svoo |
| meet | sv, svo | 2→2 | 2/1/1 | V0476 sv | V0477 ZERO |
| teach | sv, svo, svoo, svoc.to, svo.wh, svoo.wh, svo.content | 7→7 | 7/2/1 | V0478 sv | V0479 svoo |
| bring | svo, svoo | 2→2 | 2/2/1 | V0480 FRAGMENT | V0481 svoo |
| lend | svo, svoo | 2→2 | 2/1/1 | V0482 FRAGMENT | V0483 svoo |
| invite | svo, svoc.to | 2→2 | 2/1/1 | V0484 FRAGMENT | V0485 ZERO |
| accept | svo, svo.content, sv | 2→3 | 2/1/1 | V0486 sv | V0487 ZERO |
| admire | svo | 1→1 | 1/0/1 | V0488 FRAGMENT | V0489 ZERO |
| reject | svo | 1→1 | 1/0/1 | V0490 FRAGMENT | V0491 ZERO |
| reduce | svo | 1→1 | 1/0/1 | V0492 FRAGMENT | V0493 ZERO |
| achieve | svo | 1→1 | 1/0/1 | V0494 FRAGMENT | V0495 ZERO |
| expect | svo, svo.to, svo.content, svoc.to | 4→4 | 4/1/1 | V0496 FRAGMENT | V0497 ZERO |
| clean | svo, sv | 2→2 | 2/0/1 | V0498 sv | V0499 ZERO |
| dream | sv, svo.content, svo | 3→3 | 3/3/1 | V0500 sv | V0501 ZERO |
| picture | svo, svoc.ing, svoc.np | 1→3 | 1/2/1 | V0502 FRAGMENT | V0503 ZERO |
