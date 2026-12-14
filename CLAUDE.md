# SHOTTER — Claude Code 작업 규칙

웹(Three.js + Vite)으로 만드는 3D 1v1 경쟁 FPS. 이전 프로젝트(Godot "Dive")는 git 기록에만 남아 있다 (`8f04edf` 이전).

## 명령
- `npm run dev` / `npm run build` / `npm test` (node:test, `tests/*.test.js`)
- CI: `.github/workflows/ci.yml` — 테스트 → 빌드 → main 푸시 시 GitHub Pages 배포.

## 구조
- `src/core/` — **순수 함수·데이터** (three/DOM 의존 금지, 테스트 대상): `weapons.js`(무기·스킨 수치), `rules.js`(피해·탄퍼짐·라운드·랭크·봇 난이도), `collision.js`(AABB 이동·레이캐스트), `maps.js`(맵 3종), `story.js`(대사·챕터·컷신 샷 계획 `planShots`), `progress.js`(저장 로직).
- `src/engine/` — Three.js 렌더링: `render.js`(컴포저·블룸·색수차), `materials.js`(절차적 PBR 텍스처), `arena.js`, `humanoid.js`, `viewmodel.js`, `fx.js`, `audio.js`(WebAudio 합성).
- `src/game/` — 게임 로직: `game.js`(라운드·사격·카메라), `player.js`, `bot.js`, `shoot.js`, `input.js`, `hud.js`, `ui.js`(메뉴·컷신 UI), `touch.js`(모바일 조이스틱·버튼, `Input.axis`/마우스 값으로 흘려 넣음).
- 컷신: `engine/cine.js`(주인공·상대 박스 인간 + 샷별 카메라, 무대는 x=18 라인) + `Game.cineStart/cineShot`(상태 'cine') + `ui.playCine(lines, {mapId, rivalColor}, done)`(레터박스·타이핑 자막·자동 진행·SKIP).
- 무기 획득: 챕터 해금이 아니라 **코인 구매**. `core/weapons.js`의 `price`(0 = 기본 지급), `progress.js`의 `ownedWeapons`/`buyWeapon`/`isUnlocked`.
- 온라인: `server/index.js`(Node `ws`, Render 배포 — `render.yaml`, `npm run server`) + `core/netplay.js`(순수 `Match` 라운드 상태기계·`findPair` 랭크 매칭·피해 상한, 테스트 대상) + `net/client.js` + `game/remote.js`(`RemoteFoe`, Bot과 같은 모양) + `Game.startOnline/onNet/updateOnline`. 서버가 라운드 진행, 위치·사격은 중계, 피해는 "맞춘 쪽이 보고 → 서버 상한 검증 → 맞은 쪽이 체력 보고"(클라이언트 신뢰형, 부정행위 방지는 미구현). 랭크전 RP는 `rules.js`의 `rankedDelta`(Elo), 친선(방 코드)은 RP 없음.
- 계정: `core/accounts.js`(ID별 저장, 예전 단일 저장은 첫 계정이 복사해 가고 원본은 보존, 이어하기 코드 `SHOTTER1.…`). 시작하면 계정 화면(`#s-account`) → 로비.
- 랭크전: **AI 봇**과 대결(온라인 사람 대전 아님). 티어 브론즈·실버·골드·플래티넘·다이아·네메시스 × 1~3단계(숫자가 클수록 높음, 단계당 100 RP) — `rules.js`의 `TIERS/RANKS/rankFor`, 봇 난이도 `rankedBotDifficulty`, RP `rankedBotDelta`. RP는 랭크전에서만 변한다(퀵 매치·스토리·친선은 0).
- 이벤트: `core/events.js`의 `EVENTS`(기간·보상 무기). 계정 입장 시 `claimEvents`가 1회 지급(`save.claimedEvents`). 현재: 12/4~12/6 접속 시 스나이퍼(longshot).
- 나이프 백스탭: `weapons.js` knife.melee.backstab(200) + `rules.js`의 `isBackstab`/`RULES.backstabCone`. 모바일 자동 공격: `save.settings.autoFire`(설정창, 터치 기기에서만 표시) → `Game.autoFlag()`가 조준선이 적 위일 때 `Player.tryFire(…, auto)`로 전달.
- `src/main.js` — 연결. `window.__rz`는 디버그/자동화용 훅.

## 무기·모델
- 체력 200. 스나이퍼 헤드 200(원킬)/몸통 70, 돌격소총 탄창 20. 수치는 `core/weapons.js`·`core/rules.js`.
- 무기 24종 전부 동작: 주무기 9(돌격소총·스나이퍼·조총·에어소프트·에너지 캐논·빔 캐논·산탄총·활·석궁(투사체·무음, 석궁은 조준경 줌)), 보조 6(소음 권총·대형 권총·투척 단검·분사총·리볼버·테이저(맞히면 5초 기절, `weapon.stun`)), 근접 5(나이프·도끼·카타나·창·장작 도끼), 유틸리티 4(다이너마이트·화염병·지뢰(밟으면 즉사, 설치자 면역)·C4(4개, 좌클릭 던짐·우클릭/AIM 폭파, 개당 50)). 분류별 1개씩 장착(`save.loadout`), 인게임 키 1~4 = 주/보조/근접/유틸, Q = 직전 무기.
- 새 무기 추가: `core/weapons.js`의 RAW에 항목(category·desc·model 등) + `public/models/models.json`/GLB + `npm run dev` 후 `NODE_PATH=$(npm root -g) node tools/gen_thumbs.cjs`(무기고 썸네일) + `engine/audio.js`에 `<id>:` 효과음. 테스트가 모델·썸네일·효과음 누락을 잡아준다. 무기고는 데이터에서 자동 생성된다.
- GLB는 `public/models/`. 주무기 7종은 `tools/gen_weapons.py`(사진 → 실루엣 → 볼륨), 나머지는 `tools/gen_sidearms.py`(절차적 근사 모델).
- 근접(`melee.reach/arc`, `meleeHit`), 투척(`projectile`/`throwable`, `stepProjectile`·`reflectVelocity`·`explosionDamage`)은 `game.js`의 `playerMelee/playerThrow/updateThrown/explode/shatter`.

## 로비
- 시작하면 **로비**(`maps.js`의 `buildLobby`: 남쪽 광장 + 북쪽 사격장)에 들어간다. 걸어 다니며 장착 무기로 표적(`Game.dummies`)을 쏴볼 수 있고 죽지 않는다. 메뉴(플레이/스토리/무기/상점/퀵 매치/설정)는 `#lobby` 오버레이, 메뉴 복귀(`show('menu')`)는 항상 로비로 간다. 퀵매치 맵 목록(`MAP_IDS`)에는 로비가 없다.
- 데스크톱은 화면 클릭으로 포인터 락, Esc로 풀면 메뉴 클릭. 일일 임무는 `rules.js`의 `DAILY_MISSIONS` + `progress.js`(`rollDaily`/`dailyStatus`, 매치 결과 적용 시 진행·보상).

## 규칙
- 밸런스 수치는 `core/weapons.js`·`core/rules.js`·`core/maps.js`에만. 코드에 숫자 하드코딩 금지.
- 계산 로직은 `core/`에 순수 함수로 넣고 `tests/core.test.js`에 테스트 추가.
- 좌표계: 카메라 전방 = (-sin yaw, 0, -cos yaw), 맵은 z축 대칭(스폰 z=±24).
- 수정 후 `npm test`와 `npm run build`가 통과해야 한다.

## 다음 후보
온라인 멀티(WebSocket), 모바일 터치, 맵·무기 추가, 실제 에셋(glTF·HDRI) 교체, 봇 경로 탐색 개선.

- 랭크 배치: 랭크전 10판 전(`save.rankedPlayed`)에는 티어 비공개(`rules.js`의 `isPlacing/rankLabel`), 그동안 RP 변동 ×`placementMult`. 지뢰·C4는 `Game.mines`(`placeMine/updateMines/detonateC4`), 온라인은 `mine`/`c4boom` 메시지 중계.
- 사격장: 로비 맵은 80×96m(`LOBBY_DIM`), 광장(x±20)에서 게이트를 지나면 x±40의 넓은 홀. 과녁 `kind:'board'`(`engine/lobby.js makeBoard`) 14개 + 움직이는 사람 표적 3개. 사격장 안(`Game.inRange`)에서는 `trialEquip`으로 모든 무기를 보유 여부와 무관하게 체험(B 키/버튼), 나가면 원래 장비 복귀.
- 경제: 무기 가격은 기본 100~550(`weapons.js` price), 프리미엄 무기는 따로 비싸게 추가 예정. 일일 임무 4개(`DAILY_MISSIONS`, 하루 합계 90코인), 매치 보상은 `matchReward`.
- 키 설정: `core/keys.js`(`KEY_ACTIONS/bindKey/buildKeyMap/remapCode`) — 게임 코드는 기본 키 코드로 읽고 `Input.map`이 사용자 키를 기본 키로 바꿔 줌(`save.settings.keys`). 앉기: 가만히 서서 슬라이드 키(`player.crouch`, `RULES.crouchHeight/crouchSpeed`). 패치노트: `core/patchnotes.js`의 `PATCHES`(업데이트마다 id를 올려 항목 추가 → 계정별 `save.seenPatch` 이후 것만 접속 시 자동 표시).
- 난이도: `botProfile` 1~8(랭크 `rankedDifficulty` [2..7], 스토리 챕터별 `hp`·`difficulty` 증가, 최종 보스 ZERO 체력 1000·`allWeapons`로 총기 순환). 랭크 10판 전엔 '언랭크'. 신규 맵 HARBOR. 로비 이벤트 카운트다운은 `events.js`의 `UPCOMING`(+ `engine/lobby.js`). 과녁은 `hitPad`로 판정을 키워 둠.

- 눈싸움(WINTER 이벤트, 12/6 13:00 KST 오픈 — `?winter` 로 미리 열기): 플레이 버튼 → `#s-modes`(대전 / 눈싸움) → `#s-snow`(맵 sled·ski 선택, 봇전·방 코드, 티켓, 스킨 상자). `core/snow.js`(`SNOW` 수치·`snowReward`·`rollBoxSkin`), `progress.js`의 `tickets`/`openSkinBox`, 무기 `snowball`(`EVENT_ORDER`, `projectile.splat`)은 눈싸움 전용(loadout 고정 `['snowball']`). 봇 눈덩이는 `Game.foeBalls`(`spawnFoeBall/updateFoeBalls`), 온라인은 `sb` 메시지로 모습만 중계(피해는 맞춘 쪽 보고). 맵 `sled`/`ski`는 퀵·랭크 풀(`QUICK_MAP_IDS`)에서 제외(`SNOW_MAP_IDS`).
- 겨울 스킨(상자 전용 `box:true`, `SKINS`의 `xmas()`): 색 랩핑이 아니라 `engine/skinshapes.js`가 **모든 무기 모델**에 테마 셰이더(무늬)+소품을 입힌다(`dressModel`). 오로라는 이동·시점 활동량(`tickSkins`)에 따라 빛 리본이 길어진다. 미리보기 생성: dev 서버 후 `NODE_PATH=$(npm root -g) node tools/gen_skins.cjs` → `public/models/skins/<id>.png`.

- (겨울 스토리는 삭제됨 — 사용자가 따로 창작). 로비 'CLKKY FOEVER' 네온 간판은 `maps.js` 로비 signs. 밸런스 패치(탄창 무한 보급 → 지금은 대결 예비 탄창 2개 `RULES.reserveMags`, 근접 이동 감속, 프리미엄 무기 ecannon/beam/sprayer `premium:true`)는 `weapons.js`, 근접 우클릭 `melee.alt`.
- 배낭: `save.backpack`(아이템 `{type:'case', skin}`), `progress.js`의 `openSecretCase`(로비 선물 더미 속 특별한 선물, `maps.js`의 `GIFTS/SECRET_GIFT`, E 키·버튼으로 열기, 트리는 `TREE` 충돌 상자)가 진저브레드 케이스를 배낭에 넣고 `openBackpackCase`가 무기를 랜덤으로 뽑아 `save.weaponSkins[무기]`에 스킨을 입힌다(`Game.skinFor`가 무기별 스킨을 우선 적용). UI는 `#s-pack`(로비 하단 🎒).
- 밸런스 패치 시각: `weapons.js`의 `PATCH_AT`(12/6 13:00 KST) 전에는 `BALANCE`의 old 수치·탄 무제한, 이후(또는 `?winter`)에는 now 수치·예비 탄창 제한. 코드는 미리 배포해도 수치는 시각에 맞춰 바뀐다(`applyBalance`). 새 밸런스를 추가하면 BALANCE 표에 old/now를 둘 다 넣는다. 테스트는 `applyBalance(true)` 기준.

- 기본 스토리(7챕터 중 1~2만 공개, `save.story` = 다음 챕터): `core/story.js`의 `CHAPTERS`(intro → choice → fight → outro)·`CAST`·`planShots`. 챕터1 카타나 대전 수락/거절(거절 반복)·3선승, 챕터2 보안요원 5명(2:5, `fight.counter`/`versus`·`toWin`/`botToWin`). 실사풍 인물은 `engine/cast.js createPerson`, 컷신 무대·카메라·조명은 `engine/cine.js createStoryCine`, UI는 `ui.startChapter/askChoice/chapterOutro/playCine`. 근접 무기 봇은 `Bot.update`가 `{melee:true,…}`를 돌려주고 `Game.botMelee`가 처리. 진행은 `progress.js applyResult`가 `r.chapterIndex === s.story`일 때 `story++`.
- 100m 산(스토리 챕터 2 맵 `mountain`): `core/mountain.js`(높이 함수 `terrainHeight`, 나선 산길 `trailPoint/trailSpot`, 투명 벽 `inPlayZone`(산길 ±11m, 동굴 뒤 `wallT`부터 막힘), 숲·돌·풀 배치 `scatter`) + `collision.js`(충돌 배열에 `.terrain(x,z)`·`.zone(x,z)` 함수를 붙이면 지형 걷기·시야·탄 차단·투명 벽 적용) + `engine/mountainscape.js`(지형 메시·사진 텍스처 `public/textures/mountain/*.jpg`·숲 LOD·풀 5종, `tools/make_mountain_textures.py`로 사진 가공) + `engine/forest.js`(소나무·활엽수 근/원거리 모델). 스토리 `fight.foe/squad.post`는 `{t, off}`(산길 위치·옆 오프셋). 동굴(`cave`)은 사진 텍스처 벽·종유석·석순.
- 동굴(스토리 챕터 3 `cave`): 박스 벽 없음. `maps.js`의 `CAVE`(초타원 바닥 `caveZone` 투명 경계 + 돔 천장 `caveRoof`), 모습은 `arena.js addCave`(하나로 이어진 바위 껍질, 세 방향 투영 텍스처 `caveTriplanar`). 괴물(예티, scale 5.5)은 `foe.punch`: 주먹을 젖히는 동안 붉은 원이 플레이어를 따라오다 마지막 `lock`초에 고정 → Q 대시(무적)로 피함. 모바일은 `#t-dash` 버튼(대시가 켜진 대결에서만 보임).
- 괴물 공격(`foe.punch` + `foe.slam`, 번갈아): 주먹은 붉은 원으로 **날아오는 주먹**, 땅 찍기는 천장에서 **고드름**이 붉은 원 자리로 떨어짐 — `Game.spawnHazard/updateHazards`(`this.hazards`). 체력 3500(주먹·고드름 간격 1.6초), 동굴전은 `fight.infiniteAmmo`. 챕터 2 저격수 2명은 산길 위 **나무 다리**(`mountain.js bridgeSite/bridgeBoxes`, `post.bridge`).
- 눈싸움 맵 모습: `engine/snowscape.js`(scenery 'sled'/'ski') — 충돌 상자는 그대로, 상자를 눈 둔덕·눈벽·눈 쌓인 소나무·리프트 탑·통나무 데크로 그리고 경계 벽은 눈 둑+울타리, 바깥은 설원·숲·설산·슬로프(리프트·기문·산장)/썰매 언덕. 눈싸움 봇은 `SNOW.botDifficulty` 1.5·체력 140.
- **스토리 = 이어지는 여정**(챕터 선택 화면 없음): `story.js`의 `JOURNEY`(cine/fight/explore 단계, 가중치 `w`, 준비 중 몫 `JOURNEY_PLANNED`) + `journeyPercent` → 스토리 화면 `#journey`에 "N% 완료"·자동 저장 시각. 저장은 `save.journey`(`progress.js journeyStep/advanceJourney`, 예전 `save.story`는 `journeyFromChapter`로 이전), 단계를 마칠 때마다 `ui.saveToast`. 실행은 `ui.runJourney(i)`. 탐험(`explore`)은 `Game.startExplore/updateExplore`(상태 'explore', 산길을 직접 걸어 목표 빛기둥까지, 친구가 따라옴, `mountain.js journeySpot`, HUD `#objective`). 추억 컷신 `CHAPTERS[0].memory`. 컷신 act `친구:bleed`(가슴 피 얼룩·핏방울·쓰러진 뒤 피 웅덩이, `engine/cine.js bleed/updateBleed`).
