import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, SKINS, applyBalance, balanceLive, PATCH_AT } from '../src/core/weapons.js';
applyBalance(true); // 테스트는 패치가 적용된 수치를 기준으로 한다
import { DAILY_MISSIONS, explosionDamage, meleeHit, reflectVelocity, stepProjectile, RULES, damageFor, currentSpread, roundOutcome, matchWinner, rankFor, matchReward, botProfile } from '../src/core/rules.js';
import { moveBody, rayBox, rayBoxes, hitboxes, hasLineOfSight, makeBox } from '../src/core/collision.js';
import { buildMap, MAP_IDS, caveRoof } from '../src/core/maps.js';
import { CHAPTERS, CAST, COMING_CHAPTERS, TOTAL_CHAPTERS } from '../src/core/story.js';
import { defaultSave, applyResult, buySkin, buyWeapon, equipSkin, loadSave, equipWeapon, loadoutList, isUnlocked, rollDaily, dailyStatus } from '../src/core/progress.js';

test('피해: 헤드샷 배율과 거리 감쇠', () => {
	const w = WEAPONS.vx7;
	assert.equal(damageFor(w, 'body', 5), 10);
	assert.equal(damageFor(w, 'head', 5), 25);
	assert.ok(damageFor(w, 'body', 200) < 10);
	// 스나이퍼: 헤드 200(원킬), 몸통 70, 거리와 무관
	assert.equal(damageFor(WEAPONS.longshot, 'head', 10), 200);
	assert.equal(damageFor(WEAPONS.longshot, 'head', 300), 200);
	assert.equal(damageFor(WEAPONS.longshot, 'body', 10), 70);
	assert.equal(WEAPONS.vx7.mag, 20);
	assert.equal(RULES.maxHealth, 200);
});

test('탄퍼짐: 이동·공중은 커지고 조준은 작아진다', () => {
	const w = WEAPONS.vx7;
	const still = currentSpread(w, 0, 0, false, true);
	assert.ok(currentSpread(w, 0, 6, false, true) > still);
	assert.ok(currentSpread(w, 0, 0, false, false) > still);
	assert.ok(currentSpread(w, 0, 0, true, true) < still);
});

test('라운드·매치 판정', () => {
	assert.equal(roundOutcome(50, 0, false), 'player');
	assert.equal(roundOutcome(0, 10, false), 'bot');
	assert.equal(roundOutcome(0, 0, false), 'draw');
	assert.equal(roundOutcome(50, 40, false), null);
	assert.equal(roundOutcome(50, 40, true), 'player');
	assert.equal(roundOutcome(40, 40, true), 'draw');
	assert.equal(matchWinner(3, 1), 'player');
	assert.equal(matchWinner(2, 3), 'bot');
	assert.equal(matchWinner(5, 1, 5, 2), 'player'); assert.equal(matchWinner(3, 2, 5, 2), 'bot'); assert.equal(matchWinner(4, 1, 5, 2), null);
	assert.equal(matchWinner(2, 2), null);
});

test('랭크와 보상', () => {
	assert.equal(rankFor(0).name, '브론즈 1');
	assert.equal(rankFor(260).name, '브론즈 3'); assert.equal(rankFor(300).name, '실버 1'); assert.equal(rankFor(1799).name, '네메시스 3'); assert.equal(rankFor(0).next, '브론즈 2');
	assert.equal(rankFor(99999).next, null);
	const win = matchReward({ won: true, kills: 3, deaths: 1, headshots: 1, difficulty: 2 });
	const lose = matchReward({ won: false, kills: 0, deaths: 3, headshots: 0, difficulty: 2 });
	assert.ok(win.rp > 0 && lose.rp < 0 && win.coins > lose.coins);
	assert.ok(botProfile(5).reaction < botProfile(1).reaction);
	assert.equal(botProfile(99).reaction, botProfile(8).reaction); assert.ok(botProfile(8).reaction < botProfile(5).reaction);
});

test('충돌: 바닥 착지, 벽 막힘, 계단 오르기', () => {
	const floor = { minX: -50, maxX: 50, minY: -1, maxY: 0, minZ: -50, maxZ: 50 };
	const wall = makeBox(3, 0, 1, 4, 10);
	const step = makeBox(0, 5, 4, 0.5, 2);
	const boxes = [floor, wall, step];
	const b = { pos: { x: 0, y: 2, z: 0 }, vel: { x: 0, y: 0, z: 0 }, onGround: false };
	for (let i = 0; i < 60; i++) { b.vel.y -= 20 / 60; moveBody(b, 1 / 60, boxes); }
	assert.ok(b.onGround && Math.abs(b.pos.y) < 1e-3);
	b.vel.x = 20;
	for (let i = 0; i < 30; i++) { b.vel.x = 20; moveBody(b, 1 / 60, boxes); }
	assert.ok(b.pos.x < 3 - 0.35 + 1e-3);
	const c = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, onGround: true };
	let maxY = 0;
	for (let i = 0; i < 120; i++) { c.vel.z = 6; c.vel.y -= 20 / 60; moveBody(c, 1 / 60, boxes); maxY = Math.max(maxY, c.pos.y); }
	assert.ok(c.pos.z > 5 && maxY >= 0.5 - 1e-3, `step climb z=${c.pos.z} maxY=${maxY}`);
});

test('광선: 박스 적중, 시야 차단, 헤드/몸통 박스', () => {
	const b = makeBox(0, 10, 2, 2, 2);
	assert.ok(Math.abs(rayBox({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, b) - 9) < 1e-9);
	assert.equal(rayBox({ x: 5, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, b), null);
	assert.equal(rayBoxes({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, [b]), 9);
	assert.equal(hasLineOfSight({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 20 }, [b]), false);
	assert.equal(hasLineOfSight({ x: 5, y: 1, z: 0 }, { x: 5, y: 1, z: 20 }, [b]), true);
	const hb = hitboxes({ x: 0, y: 0, z: 0 });
	assert.ok(hb.head.minY >= hb.body.maxY - 1e-9);
});

test('맵: 스폰이 막히지 않고 웨이포인트가 충분하다', () => {
	for (const id of MAP_IDS) {
		const m = buildMap(id);
		assert.ok(m.waypoints.length > 40, id);
		for (const s of m.spawns) {
			const b = { pos: { x: s.x, y: 0, z: s.z }, vel: { x: 0, y: 0, z: 0 }, onGround: true };
			const x0 = s.x, z0 = s.z;
			moveBody(b, 0.016, m.colliders);
			assert.equal(b.pos.x, x0, `${id} spawn blocked`);
			assert.equal(b.pos.z, z0);
		}
	}
});

test('스토리 데이터 참조 검증', () => {
	assert.equal(TOTAL_CHAPTERS, 9); assert.equal(CHAPTERS.length, 9); assert.equal(CHAPTERS.length + COMING_CHAPTERS, TOTAL_CHAPTERS); // 회상·연구소·마지막 전투 2판·집까지
	for (const c of CHAPTERS) {
		assert.ok(MAP_IDS.includes(c.scene.mapId), c.id);
		if (c.fight) { assert.ok(MAP_IDS.includes(c.fight.mapId), c.id); assert.ok((!c.fight.equip || WEAPONS[c.fight.equip]) && WEAPONS[c.fight.foe.weapon], c.id); }
		if (c.fight) assert.ok(c.fight.foe.difficulty >= 1 && c.fight.foe.difficulty <= 8);
		for (const l of [...c.intro, ...(c.outro ?? [])]) if (l.act) { const [n, what] = l.act.split(':'); assert.ok(CAST[n] && ['robot', 'shoot', 'fall', 'bleed', 'aim', 'come', 'run', 'back', 'wave', 'point', 'nod', 'shrug', 'turn'].includes(what), l.act); } // 컷신 act 검증
		for (const l of [...c.intro, ...(c.memory ?? []), ...(c.before ?? []), ...(c.outro ?? []), ...(c.choice?.refused ?? []), ...(c.choice?.accepted ?? [])]) assert.ok(CAST[l.who] || ['내레이션', 'SYSTEM'].includes(l.who), l.who);
	}
	assert.equal(CHAPTERS[0].fight.toWin, 3); assert.equal(CHAPTERS[0].fight.botToWin, 3); assert.ok(CHAPTERS[0].choice);
	assert.equal(CHAPTERS[0].fight.only, 'katana'); // 챕터 1은 카타나만
	const dd = CHAPTERS.filter(c => c.fight).map(c => c.fight.foe.difficulty); assert.ok(dd.every((d, i) => i === 0 || d > dd[i - 1])); // 챕터가 갈수록 어려워진다(카타나 쉬움 → 보안요원 → 보스)
	const f2 = CHAPTERS[1].fight; assert.equal(f2.squad.length + 1, 5); assert.ok(f2.counter && f2.ally); // 보안요원 5명 동시
	assert.ok(f2.squad.filter(q => q.high && q.stationary && q.post.bridge).length === 2); // 산길 위 나무 다리 위의 사수 2명
	{ const B = bridgeSite(), mid = trailSpot(MOUNTAIN.bridge.t, 0); assert.ok(B.y - mid.y > 5 && B.len > 15); // 산길보다 높이 걸린 다리
		const m = buildMap('mountain'), down = rayBoxes({ x: mid.x, y: B.y + 3, z: mid.z }, { x: 0, y: -1, z: 0 }, m.solids, 50); assert.ok(down && Math.abs(down - 3) < 0.6); } // 상판이 총알을 막는다
	const f3 = CHAPTERS[2].fight; assert.ok(f3.dash && f3.ally && f3.infiniteAmmo && f3.foe.punch.windup > 1 && f3.foe.punch.lock < f3.foe.punch.windup && f3.foe.slam.icicles > 3); // 대시·동료·느린 펀치·고드름
	assert.ok(f3.foe.punch.radius < RULES.dashSpeed * RULES.dashTime); // 원 한가운데서도 대시 한 번이면 빠져나간다
	assert.ok(f3.foe.hp >= 2000 && f3.foe.scale >= 5 && WEAPONS[f3.foe.weapon].category === 'npc');
	for (const c of CHAPTERS.filter(x => x.fight)) for (const q of [c.fight.foe, ...(c.fight.squad ?? [])]) assert.ok(WEAPONS[q.weapon], q.weapon);
	assert.ok(!CHAPTERS[3].fight && CHAPTERS[3].intro.some(l => l.act === '친구:robot') && CHAPTERS[3].intro.some(l => l.act === '친구:fall')); // 챕터 4: 전투 없는 컷신
});

test('컷신 챕터 클리어: 현재 챕터만 다음으로 진행', async () => {
	const { clearChapter } = await import('../src/core/progress.js');
	let s = { ...defaultSave(), story: 3 };
	assert.equal(clearChapter(s, 3).story, 4); assert.equal(clearChapter(s, 1).story, 3); assert.equal(s.story, 3);
});

test('저장: 결과 적용·스킨 구매·챕터 진행', () => {
	let s = defaultSave();
	s = applyResult(s, { rp: 40, coins: 200, kills: 3, deaths: 1, headshots: 1, won: true, chapterIndex: 0 }, '2026-01-01');
	assert.equal(s.story, 1); assert.equal(s.rp, 40); assert.equal(s.stats.wins, 1);
	s = applyResult(s, { rp: -999, coins: 0, kills: 0, deaths: 3, headshots: 0, won: false }, '2026-01-01');
	assert.equal(s.rp, 0);
	// 기본 스킨만 있으므로, 구매 로직은 테스트용 스킨을 잠깐 등록해서 확인한다
	Object.assign(SKINS, { crimson: { id: 'crimson', price: 150 }, aurora: { id: 'aurora', price: 300 }, gilded: { id: 'gilded', price: 600 } });
	assert.equal(buySkin(s, 'gilded'), null);
	const bought = buySkin(s, 'crimson');
	assert.equal(bought.skin, 'crimson'); assert.equal(bought.coins, 200 + DAILY_MISSIONS[0].reward - SKINS.crimson.price); // '듀얼 플레이' 임무 보상 포함
	assert.equal(equipSkin(bought, 'aurora'), null);
	for (const k of ['crimson', 'aurora', 'gilded']) delete SKINS[k];
	assert.deepEqual(loadSave({ getItem: () => 'not json' }), defaultSave());
});

test('무기 데이터: 분류·슬롯·모델·썸네일·가격 유효', async () => {
	const { WEAPON_ORDER, EVENT_ORDER, NPC_ORDER, CATEGORIES, weaponsOf } = await import('../src/core/weapons.js');
	const fs = await import('node:fs');
	const meta = JSON.parse(fs.readFileSync(new URL('../public/models/models.json', import.meta.url), 'utf8'));
	assert.equal(new Set(WEAPON_ORDER).size, WEAPON_ORDER.length);
	assert.deepEqual(Object.keys(WEAPONS).sort(), [...WEAPON_ORDER, ...EVENT_ORDER, ...NPC_ORDER].sort());
	assert.equal(new Set(Object.values(WEAPONS).map(w => w.slot)).size, WEAPON_ORDER.length + EVENT_ORDER.length + NPC_ORDER.length);
	assert.deepEqual(CATEGORIES.map(c => weaponsOf(c).length), [11, 6, 5, 4]);
	for (const w of Object.values(WEAPONS)) {
		assert.ok(CATEGORIES.includes(w.category) || EVENT_ORDER.includes(w.id) || NPC_ORDER.includes(w.id), w.id);
		assert.ok(Number.isInteger(w.price) && w.price >= 0, w.id);
		assert.ok(w.interval > 0 && w.damage >= 0, w.id);
		if (w.category === 'melee' || NPC_ORDER.includes(w.id)) assert.ok(w.melee.reach > 0 && w.melee.arc > 0, w.id);
		else if (w.category === 'utility') assert.ok(w.throwable.radius > 0 && w.mag > 0, w.id);
		else if (EVENT_ORDER.includes(w.id)) assert.ok(w.mag > 0 && w.damage > 0 && w.projectile, w.id);
		else assert.ok(w.mag > 0 && w.damage > 0 && typeof w.moveSpread === 'number', w.id);
		assert.ok(meta[w.model], `${w.id} 모델 메타 없음`);
		assert.ok(fs.existsSync(new URL('../public/' + meta[w.model].file, import.meta.url)), `${w.id} glb 없음`);
		assert.ok(fs.existsSync(new URL(`../public/models/thumbs/${w.model}.png`, import.meta.url)), `${w.id} 썸네일 없음`);
	}
	// 각 분류마다 기본 지급(가격 0) 무기가 있어야 한다
	for (const c of CATEGORIES) assert.ok(weaponsOf(c).some(id => WEAPONS[id].price === 0), c);
});

test('폭발·근접·투척 규칙', () => {
	assert.equal(explosionDamage(160, 6.5, 0), 160);
	assert.equal(explosionDamage(160, 6.5, 6.5), 0);
	assert.ok(explosionDamage(160, 6.5, 3) < 160 && explosionDamage(160, 6.5, 3) > 0);
	const eye = { x: 0, y: 1.6, z: 0 }, fwd = { x: 0, y: 0, z: -1 };
	assert.equal(meleeHit(eye, fwd, { x: 0, y: 1.2, z: -2 }, 2.3, 80), true);
	assert.equal(meleeHit(eye, fwd, { x: 0, y: 1.2, z: -3 }, 2.3, 80), false); // 사거리 밖
	assert.equal(meleeHit(eye, fwd, { x: 2, y: 1.2, z: 0.2 }, 2.3, 80), false); // 옆/뒤
	const r = reflectVelocity({ x: 0, y: -10, z: -4 }, { x: 0, y: 1, z: 0 }, 0.4, 0.75);
	assert.ok(Math.abs(r.y - 4) < 1e-9 && Math.abs(r.z + 3) < 1e-9);
	const s1 = stepProjectile({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -10 }, 10, 0.1);
	assert.ok(s1.vel.y < 0 && s1.pos.z < 0 && s1.pos.y < 1);
});

test('로드아웃: 코인으로 구매한 무기만 장착, 미보유는 기본값으로 대체', () => {
	const s = defaultSave();
	assert.deepEqual(loadoutList(s), ['vx7', 'pivot', 'knife', 'dynamite']);
	assert.equal(equipWeapon(s, 'katana'), null);
	assert.equal(isUnlocked(s, 'airsoft'), false);
	assert.equal(buyWeapon(s, 'katana'), null); // 코인 부족
	assert.equal(buyWeapon(s, 'nope'), null);
	const rich = { ...s, coins: WEAPONS.katana.price + 5, chapter: 0 }; // 챕터와 무관
	const b = buyWeapon(rich, 'katana');
	assert.equal(b.coins, 5); assert.ok(isUnlocked(b, 'katana'));
	assert.equal(buyWeapon(b, 'katana'), null); // 중복 구매 불가
	const e = equipWeapon(b, 'katana');
	assert.equal(e.loadout.melee, 'katana');
	assert.deepEqual(loadoutList(e), ['vx7', 'pivot', 'katana', 'dynamite']);
	assert.deepEqual(loadoutList({ ...s, loadout: { ...s.loadout, melee: 'katana' } })[2], 'knife');
	assert.equal(equipWeapon(b, 'nope'), null);
	// 옛 저장(ownedWeapons 없음)도 기본 무기는 유지
	assert.ok(loadSave({ getItem: () => JSON.stringify({ coins: 3 }) }).ownedWeapons.includes('vx7'));
});

test('모든 동작 무기에 발사음이 등록되어 있다', async () => {
	const fs = await import('node:fs');
	const src = fs.readFileSync(new URL('../src/engine/audio.js', import.meta.url), 'utf8');
	const { WEAPON_ORDER } = await import('../src/core/weapons.js');
	for (const id of WEAPON_ORDER) assert.match(src, new RegExp('\\n\\t' + id + ': \\(d, t\\)'), `${id} 발사음 없음`);
});

test('일일 임무: 진행·보상(1회만)·날짜 변경 시 초기화', () => {
	const day = '2026-03-01';
	let s = rollDaily(defaultSave(), day);
	assert.deepEqual(dailyStatus(s).map(m => m.done), DAILY_MISSIONS.map(() => false));
	const win = { rp: 10, coins: 0, kills: 8, deaths: 0, headshots: 3, won: true };
	s = applyResult(s, win, day); // 플레이 달성
	assert.equal(dailyStatus(s)[0].done, true); assert.equal(s.coins, DAILY_MISSIONS[0].reward);
	s = applyResult(s, win, day); // 처치 16 ≥ 12, 헤드샷 6 ≥ 5, 승리 2 ≥ 2
	assert.deepEqual(dailyStatus(s).map(m => m.done), DAILY_MISSIONS.map(() => true));
	const coins = s.coins; assert.equal(coins, DAILY_MISSIONS.reduce((a, m) => a + m.reward, 0));
	s = applyResult(s, win, day); assert.equal(s.coins, coins); // 보상은 한 번만
	assert.equal(dailyStatus(s)[1].value, DAILY_MISSIONS[1].goal); // 표시값은 목표치에서 멈춤
	s = rollDaily(s, '2026-03-02'); assert.deepEqual(dailyStatus(s).map(m => m.done), DAILY_MISSIONS.map(() => false));
	assert.equal(rollDaily(s, '2026-03-02'), s); // 같은 날이면 그대로
});

test('로비: 스폰·표적이 장애물과 겹치지 않고 맵 안에 있다', async () => {
	const { buildLobby, MAP_IDS } = await import('../src/core/maps.js');
	const { overlapsAny } = await import('../src/core/collision.js');
	const l = buildLobby();
	assert.ok(!MAP_IDS.includes('lobby'));
	assert.ok(!overlapsAny({ x: l.spawns[0].x, y: 0, z: l.spawns[0].z }, 0.4, 1.8, l.solids));
	for (const t of l.range.targets) {
		assert.ok(Math.abs(t.x) + t.move / 2 < l.hx && t.z > -l.hz && t.z < l.range.counterZ, 'target in range area');
		for (const dx of [-t.move / 2, 0, t.move / 2]) assert.ok(!overlapsAny({ x: t.x + dx, y: 0, z: t.z }, 0.4, 1.8, l.solids));
	}
	assert.ok(l.signs.length > 0 && l.range.respawn > 0);
});

test('컷신 샷 계획: 줄마다 샷이 있고 연속으로 같은 샷이 없다', async () => {
	const { planShots, lineDuration } = await import('../src/core/story.js');
	for (const c of CHAPTERS) for (const lines of [c.intro, c.before ?? [], c.outro ?? []]) {
		const p = planShots(lines, ['나', '친구', '보안요원']);
		assert.equal(p.length, lines.length);
		p.forEach((x, i) => { if (i) assert.notEqual(x, p[i - 1]); });
	}
	assert.equal(planShots(CHAPTERS[0].intro, ['친구'])[0], 'establish');
	assert.ok(planShots([{ who: '친구', text: 'a' }], ['친구'])[0].startsWith('cu:친구'));
	assert.ok(lineDuration('가'.repeat(60)) > lineDuration('가'));
});

test('온라인 대전: 라운드 진행·승패·기권', async () => {
	const { Match, findPair, sanitizeDamage } = await import('../src/core/netplay.js');
	const { RULES, rankedDelta } = await import('../src/core/rules.js');
	const m = new Match({ mapId: 'foundry', rand: () => 0.1 });
	const [ph] = m.start(); assert.equal(ph.phase, 'countdown'); assert.deepEqual(ph.spawns, [0, 5]);
	assert.deepEqual(m.report(0, 10), []); // 카운트다운 중 보고는 무시
	assert.equal(m.tick(RULES.countdown + 0.1)[0].phase, 'live');
	assert.deepEqual(m.report(1, RULES.maxHealth + 50), []); // 회복 불가·상한
	const e = m.dead(1); assert.equal(e[0].phase, 'roundEnd'); assert.equal(e[0].winner, 0); assert.deepEqual(e[0].wins, [1, 0]);
	// 3선승까지
	for (let r = 0; r < 2; r++) { m.tick(RULES.roundEndPause + 0.1); m.tick(RULES.countdown + 0.1); m.dead(1); }
	const end = m.tick(RULES.roundEndPause + 0.1); assert.equal(end[0].t, 'end'); assert.equal(end[0].winner, 0); assert.equal(m.phase, 'over');
	// 시간 초과: 체력이 더 많은 쪽 승리
	const t = new Match({ mapId: 'vault' }); t.start(); t.tick(RULES.countdown + 0.1); t.report(0, 100);
	assert.equal(t.tick(RULES.roundTime + 1)[0].winner, 1);
	// 기권
	const f = new Match({ mapId: 'vault' }); f.start(); assert.deepEqual(f.forfeit(0), [{ t: 'end', winner: 1, wins: [0, 0], reason: 'left' }]); assert.deepEqual(f.forfeit(1), []);
	// 랭크 매칭: 비슷한 RP 우선, 오래 기다리면 범위 확대
	const q = [{ id: 'a', rp: 100, since: 0 }, { id: 'b', rp: 900, since: 0 }, { id: 'c', rp: 150, since: 0 }];
	assert.deepEqual(findPair(q, 0).map(x => x.id), ['a', 'c']);
	assert.equal(findPair([q[0], q[1]], 0), null);
	assert.ok(findPair([q[0], q[1]], 30000));
	assert.equal(sanitizeDamage(9999), RULES.maxHit); assert.equal(sanitizeDamage(-5), 0); assert.equal(sanitizeDamage(NaN), 0);
	// RP 변동: 대등하면 ±K/2, 강한 상대를 이기면 더 많이
	assert.equal(rankedDelta(500, 500, true), RULES.rankK / 2); assert.equal(rankedDelta(500, 500, false), -RULES.rankK / 2);
	assert.ok(rankedDelta(300, 800, true) > rankedDelta(800, 300, true));
});

test('계정: 예전 저장을 첫 계정이 물려받고 원본은 지우지 않는다 · 이어하기 코드', async () => {
	const { selectAccount, listAccounts, readIndex, exportCode, importCode, validId, hasLegacy, accountStorage } = await import('../src/core/accounts.js');
	const { SAVE_KEY } = await import('../src/core/progress.js');
	const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
	const st = mem();
	st.setItem(SAVE_KEY, JSON.stringify({ rp: 321, coins: 777, chapter: 3, skin: 'stock', ownedSkins: ['stock'] }));
	assert.ok(hasLegacy(st));
	const a = selectAccount(st, '  나인  ');
	assert.equal(a.id, '나인'); assert.ok(a.isNew); assert.equal(a.save.rp, 321); assert.equal(a.save.coins, 777); assert.equal(a.save.chapter, 3);
	assert.ok(st.getItem(SAVE_KEY)); // 원본 유지
	const b = selectAccount(st, 'second'); assert.equal(b.save.rp, 0); // 두 번째 계정은 새로 시작
	assert.equal(selectAccount(st, '나인').isNew, false);
	assert.equal(readIndex(st).last, '나인'); assert.deepEqual(listAccounts(st).map(x => x.id), ['나인', 'second']);
	assert.equal(selectAccount(st, 'x'), null); assert.ok(!validId('a<b'));
	// 코드 내보내기/가져오기
	const code = exportCode('나인', a.save); assert.match(code, /^SHOTTER1\./);
	const imp = importCode(code); assert.equal(imp.id, '나인'); assert.equal(imp.save.coins, 777);
	assert.equal(importCode('garbage'), null);
	const st2 = mem(); const c = selectAccount(st2, imp.id, { seed: imp.save }); assert.equal(c.save.coins, 777);
	assert.equal(accountStorage(st2, '나인').getItem('x') !== null, true);
});

test('랭크전(AI 봇): 티어별 난이도·RP 변동', async () => {
	const { rankedBotDifficulty, rankedBotDelta, RANKS, TIERS, RULES: R } = await import('../src/core/rules.js');
	assert.equal(RANKS.length, TIERS.length * 3);
	assert.ok(RANKS.every((r, i) => i === 0 || r.rp > RANKS[i - 1].rp));
	assert.equal(rankedBotDifficulty(0), 2); assert.equal(rankedBotDifficulty(R.rpPerDivision * 3), 3); assert.equal(rankedBotDifficulty(99999), 7);
	assert.equal(rankedBotDelta(true, 0), R.rankedWin);
	assert.ok(rankedBotDelta(false, 99999) < rankedBotDelta(false, 0)); // 높은 티어일수록 더 잃는다
});

test('이벤트: 기간 중 접속하면 스나이퍼를 한 번만 지급', async () => {
	const { claimEvents, EVENTS } = await import('../src/core/events.js');
	const s = defaultSave(); assert.equal(isUnlocked(s, 'longshot'), false);
	assert.equal(claimEvents(s, '2026-12-03').granted.length, 0); // 시작 전
	const r = claimEvents(s, '2026-12-04'); assert.equal(r.granted.length, 1); assert.ok(isUnlocked(r.save, 'longshot'));
	assert.equal(claimEvents(r.save, '2026-12-05').granted.length, 0); // 중복 지급 없음
	assert.equal(claimEvents(s, '2026-12-06').granted.length, 1); // 일요일까지 포함
	assert.equal(claimEvents(s, '2026-12-07').granted.length, 0); // 월요일부터 종료
	assert.equal(s.ownedWeapons.includes('longshot'), false); // 원본 불변
	assert.ok(EVENTS.every(e => !e.weapon || WEAPONS[e.weapon]));
	assert.deepEqual(loadSave({ getItem: () => JSON.stringify({ claimedEvents: ['x'] }) }).claimedEvents, ['x']);
});

test('히트박스 패딩: 아슬아슬한 샷을 맞게 하되 머리는 덜 넓힌다', async () => {
	const { hitboxes } = await import('../src/core/collision.js');
	const a = hitboxes({ x: 0, y: 0, z: 0 }), b = hitboxes({ x: 0, y: 0, z: 0 }, 1.8, 0.2);
	assert.ok(b.body.maxX > a.body.maxX && b.body.minY < a.body.minY);
	assert.ok(b.head.maxX - a.head.maxX < b.body.maxX - a.body.maxX); // 머리는 절반만
	assert.equal(b.head.minY, a.head.minY); // 머리 아래쪽은 넓히지 않아 몸통 샷이 헤드샷이 되지 않음
	assert.ok(WEAPONS.longshot.hitPad > WEAPONS.vx7.hitPad);
});

test('등 뒤 공격 판정과 나이프 백스탭 수치', async () => {
	const { isBackstab, RULES: R } = await import('../src/core/rules.js');
	// yaw 0: 대상은 -z를 본다 → 뒤쪽은 +z
	assert.equal(isBackstab({ x: 0, z: 0 }, 0, { x: 0, z: 1.5 }), true);
	assert.equal(isBackstab({ x: 0, z: 0 }, 0, { x: 0, z: -1.5 }), false); // 정면
	assert.equal(isBackstab({ x: 0, z: 0 }, 0, { x: 1.5, z: 0 }), false); // 옆
	assert.equal(isBackstab({ x: 0, z: 0 }, Math.PI, { x: 0, z: -2 }), true); // 대상이 +z를 볼 때
	assert.equal(isBackstab({ x: 0, z: 0 }, 0, { x: 1.0, z: 1 }), true); // 뒤쪽 부채꼴 안(45°)
	assert.equal(isBackstab({ x: 0, z: 0 }, 0, { x: 1.4, z: 1 }), false); // 부채꼴 밖(≈54°)
	assert.equal(WEAPONS.knife.melee.alt.backstab, 200); assert.ok(!WEAPONS.knife.melee.backstab); assert.ok(!WEAPONS.katana.melee.alt.backstab);
	assert.ok(WEAPONS.katana.melee.alt.damage > WEAPONS.katana.damage && WEAPONS.katana.melee.alt.interval > WEAPONS.katana.interval); // 우클릭 강공격은 더 세고 느리다
	assert.equal(defaultSave().settings.autoFire, false); assert.ok(R.backstabCone > 0);
});

test('새 보조무기: 리볼버 헤드샷 즉사 · 테이저 기절 5초 2발 · 분사총 속사', async () => {
	const { damageFor, RULES: R, botProfile } = await import('../src/core/rules.js');
	const { sanitizeStun } = await import('../src/core/netplay.js');
	assert.equal(damageFor(WEAPONS.revolver, 'body', 5), 30); assert.equal(WEAPONS.revolver.mag, 8); // 리볼버: 한 발 30, 탄창 8
	assert.equal(WEAPONS.taser.stun, 5); assert.equal(WEAPONS.taser.mag, 2); assert.ok(WEAPONS.taser.damage < 30);
	assert.ok(!WEAPONS.sprayer.stun && WEAPONS.sprayer.auto && WEAPONS.sprayer.interval < 0.1 && WEAPONS.sprayer.range < WEAPONS.pivot.range);
	assert.equal(sanitizeStun(999), R.maxStun); assert.equal(sanitizeStun(-1), 0); assert.equal(sanitizeStun(NaN), 0);
	for (const id of ['sprayer', 'revolver', 'taser']) assert.equal(WEAPONS[id].category, 'secondary');
});

test('지뢰: 유틸리티 1개, 밟으면 즉사(체력 이상 피해)', async () => {
	const m = WEAPONS.mine, { RULES: R } = await import('../src/core/rules.js');
	assert.equal(m.category, 'utility'); assert.equal(m.mag, 1); assert.equal(m.throwable.kind, 'mine');
	assert.ok(m.damage >= R.maxHealth); assert.ok(m.throwable.arm > 0 && m.throwable.radius > 0 && m.throwable.height < 1.2); // 점프로 넘을 수 있어야 한다
});

test('배치고사: 10판 전에는 티어 비공개, RP 변동 배수', async () => {
	const R = await import('../src/core/rules.js'), P = await import('../src/core/progress.js');
	assert.ok(R.isPlacing(0) && R.isPlacing(9) && !R.isPlacing(10));
	assert.equal(R.rankLabel(0, 3), '언랭크'); assert.equal(R.rankLabel(150, 10), '브론즈 2');
	assert.equal(R.rankedBotDelta(true, 0, true), R.rankedBotDelta(true, 0) * R.RULES.placementMult);
	let s = P.defaultSave(); for (let i = 0; i < 10; i++) s = P.applyResult(s, { rp: 75, coins: 0, won: true, kills: 0, deaths: 0, headshots: 0, ranked: true, wins: { player: 3, bot: 0 } });
	assert.equal(s.rankedPlayed, 10); assert.equal(R.rankFor(s.rp).name, '골드 2');
	s = P.applyResult(P.defaultSave(), { rp: 0, coins: 0, won: true, kills: 0, deaths: 0, headshots: 0, ranked: false, wins: { player: 3, bot: 0 } }); assert.equal(s.rankedPlayed, 0);
});
test('새 무기: 활(투사체·무음)·창·장작 도끼·C4', () => {
	assert.equal(WEAPONS.bow.category, 'primary'); assert.ok(WEAPONS.bow.projectile.speed > 0 && WEAPONS.bow.silenced);
	assert.ok(WEAPONS.spear.melee.reach > WEAPONS.katana.melee.reach); assert.equal(WEAPONS.timber.category, 'melee');
	assert.equal(WEAPONS.c4.mag, 4); assert.equal(WEAPONS.c4.damage, 50); assert.equal(WEAPONS.c4.throwable.kind, 'c4');
});

test('키 설정: 바꾸기·맞바꿈·기본 키 차단', async () => {
	const K = await import('../src/core/keys.js'), P = await import('../src/core/patchnotes.js'), R = await import('../src/core/rules.js');
	let b = K.bindKey({}, 'forward', 'ArrowUp'); let m = K.buildKeyMap(b);
	assert.equal(K.remapCode(m, 'ArrowUp'), 'KeyW'); assert.equal(K.remapCode(m, 'KeyW'), null); assert.equal(K.remapCode(m, 'KeyP'), 'KeyP');
	b = K.bindKey(b, 'back', 'ArrowUp'); m = K.buildKeyMap(b); // 이미 쓰는 키 → 서로 맞바꿈
	assert.equal(K.remapCode(m, 'ArrowUp'), 'KeyS'); assert.equal(K.remapCode(m, 'KeyS'), 'KeyW');
	assert.deepEqual(K.bindKey(K.bindKey({}, 'jump', 'KeyX'), 'jump', 'Space'), {}); assert.equal(K.codeLabel('KeyW'), 'W'); assert.equal(K.codeLabel('Digit3'), '3');
	assert.ok(R.RULES.crouchHeight < 1.8 && R.RULES.crouchSpeed < 1);
	const before = Date.parse('2026-12-06T12:59:00+09:00'), after = Date.parse('2026-12-06T13:00:01+09:00');
	assert.deepEqual(P.unseenPatches(P.latestPatch(before), 3, before), []); assert.ok(!P.visiblePatches(before).some(x => x.id === 6)); // 공개 시각 전에는 안 보인다
	assert.ok(P.unseenPatches(5, 4, after).some(x => x.id === 6)); // 시각이 지나면 새 패치로 나타난다
});

test('이벤트 카운트다운', async () => {
	const E = await import('../src/core/events.js'), at = Date.parse('2026-12-06T13:00:00+09:00');
	const p = E.countdownParts(at, at - (((6 * 24 + 23) * 60 + 19) * 60 + 32) * 1000);
	assert.deepEqual(p, { d: 6, h: 23, m: 19, s: 32, done: false }); assert.equal(E.countdownText(p), '6d 23h 19m 32s');
	assert.ok(E.countdownParts(at, at + 5000).done); assert.ok(E.UPCOMING.every(u => Number.isFinite(Date.parse(u.at))));
});

test('눈싸움: 맵·눈덩이·티켓·스킨 상자', async () => {
	const S = await import('../src/core/snow.js'), P = await import('../src/core/progress.js'), M = await import('../src/core/maps.js'), Wp = await import('../src/core/weapons.js');
	assert.ok(M.SNOW_MAP_IDS.every(id => M.MAP_IDS.includes(id)) && M.QUICK_MAP_IDS.every(id => !M.SNOW_MAP_IDS.includes(id)));
	assert.ok(S.SNOW_MAPS.every(m => M.SNOW_MAP_IDS.includes(m.id)));
	const sb = Wp.WEAPONS.snowball; assert.ok(sb.projectile.splat && sb.damage * 5 > 200 && sb.damage * 3 < 200); // 4발 안팎에 쓰러진다
	assert.ok(S.snowOpen(Date.parse('2026-12-06T13:00:01+09:00')) && !S.snowOpen(Date.parse('2026-12-06T12:00:00+09:00')) && S.snowOpen(0, true));
	assert.equal(S.snowReward(true).tickets, 1); assert.equal(S.snowReward(false).tickets, 0);
	let s = P.defaultSave(); s = P.applyResult(s, { rp: 0, coins: 15, tickets: 1, kills: 1, deaths: 0, headshots: 0, won: true, wins: { player: 3, bot: 0 } }, '2026-12-07'); assert.equal(s.tickets, 1);
	assert.equal(P.openSkinBox(s), null); // 티켓 부족
	s.tickets = S.SNOW.ticketsPerBox; const r = P.openSkinBox(s, 0); assert.ok(r && !r.dup && r.save.ownedSkins.includes(r.skinId) && r.save.tickets === 0);
	assert.ok(Wp.SKINS[r.skinId].box); assert.equal(P.buySkin({ ...s, coins: 999 }, r.skinId), null); // 상자 스킨은 코인으로 못 산다
	const all = S.boxSkins().map(k => k.id); assert.equal(S.rollBoxSkin(all, 0.5).dup, true); // 전부 모으면 중복 → 환급
	const seen = new Set(); for (let i = 0; i < 200; i++) seen.add(S.rollBoxSkin(['stock'], i / 200).id); assert.equal(seen.size, all.length); // 모든 스킨이 나올 수 있다
});

test('밸런스 패치: 프리미엄 무기·근접 이동속도·히트박스', () => {
	for (const id of ['ecannon', 'beam', 'sprayer']) { assert.ok(WEAPONS[id].premium && WEAPONS[id].price >= 1000, id); }
	assert.ok(!WEAPONS.vx7.premium);
	for (const id of ['knife', 'axe', 'katana', 'spear', 'timber']) assert.ok(WEAPONS[id].moveMult < 1, id); // 근접을 들면 느려진다
	for (const id of ['longshot', 'bow', 'crossbow']) assert.ok(WEAPONS[id].hitPad >= 0.5, id);
	assert.ok(WEAPONS.airsoft.damage === 9 && WEAPONS.airsoft.interval < 0.1 && WEAPONS.dagger.mag === 5);
});

test('패치노트: 예약 공개 시각과 접속 중 팝업용 nextPatchAt', async () => {
	const P = await import('../src/core/patchnotes.js');
	const at = Date.parse('2026-12-06T13:00:00+09:00');
	assert.equal(P.nextPatchAt(at - 60000), at); assert.equal(P.nextPatchAt(at + 1), null);
	assert.ok(!P.visiblePatches(at - 1).some(p => p.id === 6) && P.visiblePatches(at).some(p => p.id === 6)); // 1시 정각에 공개
	assert.ok(P.unseenPatches(5, 4, at + 1000).some(x => x.id === 6));
});

test('겨울 이벤트: 로비 간판 · 눈싸움 오픈 시각', async () => {
	const N = await import('../src/core/snow.js');
	const at = N.winterOpenAt(); assert.ok(!N.snowOpen(at - 1) && N.snowOpen(at) && N.snowOpen(0, true));
	const W = (await import('../src/core/maps.js')).buildLobby(); assert.ok(W.signs.some(x => x.text === 'CLKKY FOEVER'));
});

test('배낭: 히든 선물은 케이스를 넣고, 열면 무기 하나에 스킨이 입혀진다', async () => {
	const P = await import('../src/core/progress.js'), N = await import('../src/core/snow.js'), Wp = await import('../src/core/weapons.js');
	const r = P.openSecretCase(P.defaultSave());
	assert.ok(r && r.save.secretCase && r.save.backpack.length === 1 && r.item.skin === 'gingerbread');
	assert.equal(P.openSecretCase(r.save), null);
	const o = P.openBackpackCase(r.save, 0, 0); assert.ok(o && !o.dup && o.save.backpack.length === 0 && o.save.weaponSkins[o.weaponId] === 'gingerbread');
	assert.equal(P.openBackpackCase(o.save, 0), null);
	const full = P.defaultSave(); full.backpack = [{ id: 'c', type: 'case', skin: 'gingerbread' }]; full.weaponSkins = Object.fromEntries(Wp.WEAPON_ORDER.map(id => [id, 'gingerbread']));
	const d = P.openBackpackCase(full, 0, 0.5); assert.ok(d.dup && d.save.tickets === N.SNOW.secretCaseTickets);
});

test('겨울 로비: 트리는 통과 불가, 특별한 선물은 트리 단상 위에 하나', async () => {
	const M = await import('../src/core/maps.js'), C = await import('../src/core/collision.js');
	assert.equal(M.buildLobby().gift, null);
	const w = M.buildLobby({ winter: true });
	assert.ok(C.overlapsAny({ x: M.TREE.x, y: 0.5, z: M.TREE.z }, 0.3, 1.7, w.colliders)); // 트리 한가운데는 막혀 있다
	assert.ok(!C.overlapsAny({ x: M.TREE.x, y: 0.5, z: M.TREE.z + 4 }, 0.3, 1.7, w.colliders)); // 바로 앞 길은 열려 있다
	assert.equal(w.gift.x, M.GIFTS[M.SECRET_GIFT][0]);
});

test('탄 제한: 예비 탄만큼만 장전된다', async () => {
	const R = await import('../src/core/rules.js'), Wp = await import('../src/core/weapons.js');
	assert.equal(R.reloadTake(5, 20, 40), 15); assert.equal(R.reloadTake(0, 20, 8), 8); assert.equal(R.reloadTake(0, 20, 0), 0); assert.equal(R.reloadTake(3, 20, null), 17);
	assert.equal(R.reserveFor(Wp.WEAPONS.vx7), Wp.WEAPONS.vx7.mag * R.RULES.reserveMags);
	assert.equal(R.reserveFor(Wp.WEAPONS.knife), 0);
});

test('밸런스 패치는 12/6 13:00 KST 전에는 적용되지 않는다', () => {
	assert.ok(!balanceLive(PATCH_AT - 1)); assert.ok(balanceLive(PATCH_AT));
	applyBalance(false);
	assert.equal(WEAPONS.vx7.damage, 38); assert.equal(WEAPONS.revolver.mag, 6); assert.ok(!WEAPONS.ecannon.premium && WEAPONS.ecannon.price === 450); assert.ok(!WEAPONS.knife.melee.alt && WEAPONS.knife.moveMult === 1.15);
	applyBalance(true);
	assert.equal(WEAPONS.vx7.damage, 10); assert.equal(WEAPONS.revolver.mag, 8); assert.ok(WEAPONS.ecannon.premium); assert.ok(WEAPONS.knife.melee.alt.backstab === 200);
});

test('조준경 디자인: 잘못된 값은 기본값/범위로 고쳐진다', async () => {
	const S = await import('../src/core/sights.js');
	assert.deepEqual(S.sanitizeSight(undefined), S.DEFAULT_SIGHT);
	assert.deepEqual(S.sanitizeSight({ shape: 'x', color: 'red', size: 99, alpha: -1, frame: 'zz', dot: 0 }), { ...S.DEFAULT_SIGHT, size: S.SIGHT_SIZE.max, alpha: S.SIGHT_ALPHA.min, dot: false });
	assert.deepEqual(S.sanitizeSight({ shape: 'bracket', color: '#33D6FF', size: 0.1, thick: 9, glow: false }), { ...S.DEFAULT_SIGHT, shape: 'bracket', color: '#33d6ff', size: S.SIGHT_SIZE.min, thick: S.SIGHT_THICK.max, glow: false });
});

test('조준선 디자인: 범위·기본값 보정', async () => {
	const S = await import('../src/core/sights.js');
	assert.deepEqual(S.sanitizeCross(undefined), S.DEFAULT_CROSS);
	const c = S.sanitizeCross({ color: 'x', length: 99, thick: 0, gap: 3.6, dot: false, hideTop: 1 });
	assert.equal(c.color, '#ffffff'); assert.equal(c.length, S.CROSS_RANGE.length.max); assert.equal(c.thick, S.CROSS_RANGE.thick.min); assert.equal(c.gap, 4); assert.ok(!c.dot && c.hideTop);
});

test('RPG·유탄 발사기: 폭발 투사체 수치', () => {
	const r = WEAPONS.rpg, l = WEAPONS.launcher;
	assert.equal(r.damage, 70); assert.equal(r.projectile.explode.direct, 100); assert.equal(r.mag, 1); assert.ok(!r.premium);
	assert.equal(l.damage, 50); assert.equal(l.projectile.explode.direct, 80); assert.equal(l.mag, 6); assert.ok(l.premium && l.price > WEAPONS.ecannon.price);
	for (const w of [r, l]) { assert.ok(explosionDamage(w.damage, w.projectile.explode.radius, 0) === w.damage); assert.ok(explosionDamage(w.damage, w.projectile.explode.radius, 0.5) > 0); } // 코앞에서도 피해
});

// ── 100m 산(지형 충돌·투명 벽) ──
import { MOUNTAIN, terrainHeight, trailSpot, nearestTrail, inPlayZone, scatter, bridgeSite } from '../src/core/mountain.js';
import { buildMap as buildMapM } from '../src/core/maps.js';
import { moveBody as moveBodyM, rayBoxes as rayBoxesM, hasLineOfSight as losM } from '../src/core/collision.js';

test('산: 정상 높이 100m, 산길은 입구에서 정상까지 일정하게 오른다', () => {
	assert.ok(Math.abs(terrainHeight(0, 0) - MOUNTAIN.peak) < 1.5);
	let prev = -1; for (let t = 0; t <= 1; t += 0.1) { const s = trailSpot(t, 0); assert.ok(s.y > prev); prev = s.y; }
	assert.ok(scatter().trees.filter(t => t.kind === 'broad').length === 700 && scatter().trees.filter(t => t.kind === 'pine').length === 1400);
});

test('산: 산길 따라 걸어 오르고, 길 옆·동굴 뒤는 투명 벽으로 막힌다', () => {
	const map = buildMapM('mountain'), s = trailSpot(0.008, 0), body = { pos: { x: s.x, y: s.y, z: s.z }, vel: { x: 0, y: 0, z: 0 }, onGround: false };
	for (let i = 0; i < 60 * 130; i++) {
		const n = nearestTrail(body.pos.x, body.pos.z).p, q = trailSpot(Math.min(1, n.t + 0.004), 0), dx = q.x - body.pos.x, dz = q.z - body.pos.z, L = Math.hypot(dx, dz) || 1;
		body.vel.x = dx / L * 7; body.vel.z = dz / L * 7; body.vel.y -= 25 / 60; moveBodyM(body, 1 / 60, map.colliders);
	}
	const n = nearestTrail(body.pos.x, body.pos.z);
	assert.ok(n.p.t > MOUNTAIN.wallT - 0.02 && n.p.t <= MOUNTAIN.wallT + 0.001 && inPlayZone(body.pos.x, body.pos.z)); // 끝까지 올라 벽에서 멈춤
	assert.ok(body.onGround && Math.abs(body.pos.y - terrainHeight(body.pos.x, body.pos.z)) < 0.2); // 지면에 붙어 있다
	const s2 = trailSpot(0.3, 0), b2 = { pos: { x: s2.x, y: s2.y, z: s2.z }, vel: { x: 0, y: 0, z: 0 }, onGround: false };
	for (let i = 0; i < 360; i++) { b2.vel.x = s2.x / Math.hypot(s2.x, s2.z) * 7; b2.vel.z = s2.z / Math.hypot(s2.x, s2.z) * 7; b2.vel.y -= 25 / 60; moveBodyM(b2, 1 / 60, map.colliders); }
	assert.ok(nearestTrail(b2.pos.x, b2.pos.z).d <= MOUNTAIN.zoneWidth + 0.1); // 길 옆 투명 벽
});

test('산: 총알·시야는 언덕 지형에 막힌다', () => {
	const map = buildMapM('mountain'), a = trailSpot(0.05, 0), b = trailSpot(0.4, 0);
	assert.equal(losM({ x: a.x, y: a.y + 1.6, z: a.z }, { x: b.x, y: b.y + 1.6, z: b.z }, map.solids), false); // 산을 사이에 둔 두 점
	const c = trailSpot(0.052, 0); assert.equal(losM({ x: a.x, y: a.y + 1.6, z: a.z }, { x: c.x, y: c.y + 1.6, z: c.z }, map.solids), true);
	assert.ok(rayBoxesM({ x: a.x, y: a.y + 1.6, z: a.z }, { x: 0, y: -1, z: 0 }, map.solids, 50) > 1.5); // 바로 아래 지면
});

test('봇 난이도: 소수 난이도는 이웃 단계 사이를 보간', async () => {
	const { botProfile } = await import('../src/core/rules.js');
	const a = botProfile(1), b = botProfile(1.5), c = botProfile(2);
	assert.ok(b.reaction < a.reaction && b.reaction > c.reaction && b.aimError < a.aimError && b.aimError > c.aimError);
	assert.deepEqual(botProfile(2), botProfile(2.0));
});

test('동굴 맵: 박스 벽 없이 둥근 투명 경계, 걸어서 벽까지 가면 멈춘다', () => {
	const m = buildMap('cave'); assert.equal(m.solids.length, 0); assert.ok(m.cave && m.colliders.zone);
	for (const s of m.spawns) assert.ok(m.colliders.zone(s.x, s.z));
	const b = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 7, y: 0, z: 0 }, onGround: true };
	for (let i = 0; i < 600; i++) { b.vel.x = 7; moveBody(b, 1 / 60, m.colliders); }
	assert.ok(b.pos.x > 25 && b.pos.x <= 30.01 && m.colliders.zone(b.pos.x, b.pos.z));
	assert.ok(caveRoof(0, 0) > 20 && caveRoof(29, 0) < caveRoof(0, 0)); // 가운데가 가장 높은 돔
});

test('이어지는 여정: 단계마다 저장·진행률, 예전 챕터 저장 이전, 다시 보기는 진행 안 바꿈', async () => {
	const { JOURNEY, journeyPercent, journeyFromChapter } = await import('../src/core/story.js');
	const { advanceJourney, journeyStep } = await import('../src/core/progress.js');
	assert.equal(journeyPercent(0), 0); assert.equal(journeyPercent(JOURNEY.length), 100); // 이야기를 모두 마치면 100%
	for (let i = 1; i <= JOURNEY.length; i++) assert.ok(journeyPercent(i) > journeyPercent(i - 1));
	for (const s of JOURNEY) { if (s.kind !== 'explore') assert.ok(CHAPTERS[s.ch]); if (s.kind === 'cine') assert.ok(CHAPTERS[s.ch][s.lines]?.length); if (s.kind === 'fight') assert.ok(CHAPTERS[s.ch].fight); }
	assert.ok(JOURNEY.filter(s => s.kind === 'explore').length >= 2 && JOURNEY.some(s => s.kind === 'explore' && s.to.cave)); // 직접 걸어 올라가 동굴을 찾는다
	assert.ok(CHAPTERS[0].memory.length >= 5); // 아빠와의 추억
	assert.ok(CHAPTERS[3].intro.some(l => l.act === '친구:bleed'));
	{ const ids = JOURNEY.map(j => j.id); assert.deepEqual(ids.slice(-6), ['recall', 'climb3', 'lab', 'final1', 'final2', 'home']); // 회상 → 정상 → 연구소 → 마지막 전투 → 집
		const f1 = CHAPTERS[JOURNEY.find(j => j.id === 'final1').ch].fight, f2 = CHAPTERS[JOURNEY.find(j => j.id === 'final2').ch].fight;
		assert.equal(f1.foe.hp, 3000); assert.equal(f1.playerHp, 500); assert.ok(f1.foe.volley.count >= 3 && f1.bleed > 0); assert.equal(f2.playerHp, 500); assert.ok(!f2.equip && !f2.only); // 2차전은 내 무기로
		assert.ok(JOURNEY.find(j => j.id === 'climb3').alone); } // 친구는 죽어서 정상은 혼자 오른다
	const s0 = defaultSave(); assert.equal(journeyStep(s0), 0);
	assert.equal(journeyStep({ ...s0, story: 2 }), journeyFromChapter(2)); assert.equal(JOURNEY[journeyFromChapter(2)].id, 'climb2');
	const s1 = advanceJourney(s0, 0); assert.equal(journeyStep(s1), 1); assert.equal(journeyStep(advanceJourney(s1, 0)), 1); // 다시 본 단계는 그대로
	const s2 = applyResult(s1, { won: true, rp: 0, coins: 0, kills: 1, deaths: 0, headshots: 0, journeyStep: 1 }); assert.equal(journeyStep(s2), 2);
});

test('산 정상 연구소: 정상까지 열려 있고 건물이 길을 막으며 봇은 중턱까지만', async () => {
	const { MOUNTAIN, inPlayZone, labBox, journeySpot, mountainMapData } = await import('../src/core/mountain.js');
	const g = journeySpot({ t: 0.95, off: 0 }); assert.ok(inPlayZone(g.x, g.z)); // 정상 목표 지점은 걸을 수 있다
	const L = labBox(); assert.ok(Math.hypot(g.x, g.z) > Math.max(L.w, L.d) / 2); // 목표가 건물 안이 아니다
	const wp = mountainMapData().waypoints; assert.ok(wp.length && wp.every(w => nearestOK(w))); function nearestOK(w) { return inPlayZone(w.x, w.z); }
	assert.ok(MOUNTAIN.botT < MOUNTAIN.wallT); // 봇 순찰 한계는 걸을 수 있는 한계보다 낮다
});

test('KS STUDIO 코드: 스킨 케이스가 배낭에 들어오고 열 수 있다', async () => {
	const N = await import('../src/core/progress.js');
	const a = N.addSkinCase(N.defaultSave(), 0);
	assert.equal(a.save.backpack.length, 1); assert.equal(a.save.backpack[0].type, 'case'); assert.ok(SKINS[a.item.skin].box);
	const b = N.addSkinCase(a.save, 0.99); assert.equal(b.save.backpack.length, 2); assert.notEqual(b.save.backpack[0].id, b.save.backpack[1].id);
	const o = N.openBackpackCase(b.save, 0, 0); assert.ok(o && o.save.weaponSkins[o.weaponId] === a.item.skin);
	const { redeemKsCode } = await import('../src/net/ks.js');
	assert.equal((await redeemKsCode('abc', 'SHOTTER')).ok, false);
	const fake = async (url, o) => ({ ok: true, status: 200, json: async () => ({ ok: true, item: 'skincase', body: JSON.parse(o.body) }) });
	const r = await redeemKsCode(' ks-0123456789 ', 'SHOTTER', fake); assert.equal(r.item, 'skincase'); assert.deepEqual(r.body, { code: 'KS-0123456789', game: 'SHOTTER' });
	const bad = async () => ({ ok: false, status: 409, json: async () => ({ ok: false, error: '이미 쓴 코드예요' }) });
	assert.equal((await redeemKsCode('KS-0123456789', 'SHOTTER', bad)).error, '이미 쓴 코드예요');
});
