// 순수 규칙 함수: 피해, 탄퍼짐, 라운드, 랭크, 봇 난이도
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const RULES = {
	dashSpeed: 24, dashTime: 0.2, dashCooldown: 1.2, // Q 대시(스토리 보스전): 짧게 튀어 나가는 동안 피해를 받지 않는다
	reserveMags: 2, // 대결에서 장전 가능한 무기의 예비 탄창 수(들고 있는 탄창 제외). 로비·눈싸움은 무제한
	secretCaseReach: 1.8, // 선물 더미 속 특별한 선물을 열 수 있는 거리(m)
	maxHealth: 200,
	roundsToWin: 3,
	maxStun: 6, // 온라인: 기절 시간 상한(초, 서버 검증)
	maxHit: 260, // 온라인: 한 번의 피해 보고 상한(서버 검증)
	rankK: 32, // (사람 대 사람 랭크용) Elo 변동 폭
	backstabCone: 100, // 등 뒤 판정: 대상이 바라보는 방향의 정반대를 중심으로 한 부채꼴 전체 각도(도)
	crouchHeight: 1.25, crouchSpeed: 0.55, placementMatches: 10, placementMult: 3, rpPerDivision: 100, rankedWin: 25, rankedLossBase: 12, rankedLossPerTier: 3,
	rankedDifficulty: [2, 3, 4, 5, 6, 7], // 티어별 봇 난이도 (브론즈부터 네메시스까지, 높을수록 강함)
	matchGap: 100, matchGapPerSec: 40, // 랭크 매칭: 허용 RP 차이 = 기본 + 초당 증가
	roundTime: 90,
	countdown: 3,
	roundEndPause: 3,
	walkSpeed: 6.2,
	slideSpeed: 10.5,
	slideTime: 0.75,
	slideCooldown: 0.9,
	jumpSpeed: 7.0,
	gravity: 20,
	airControl: 0.35,
	groundAccel: 60,
	friction: 10,
};

export function damageFor(weapon, zone, dist) {
	const zoneMult = zone === 'head' ? weapon.headMult : 1;
	let falloff = 1;
	if (dist > weapon.falloffStart) {
		const t = clamp((dist - weapon.falloffStart) / Math.max(1e-6, weapon.falloffEnd - weapon.falloffStart), 0, 1);
		falloff = 1 - t * (1 - weapon.minMult);
	}
	return Math.round(weapon.damage * zoneMult * falloff);
}

// 현재 탄퍼짐(도). 이동하면 커지고 조준하면 작아진다.
export function currentSpread(weapon, bloom, speed, ads, onGround) {
	let s = weapon.spread + bloom;
	s += clamp(speed / 6.2, 0, 1.5) * weapon.moveSpread;
	if (!onGround) s += weapon.airSpread;
	if (ads) s *= weapon.adsSpread;
	return s;
}

export function bloomAfterShot(weapon, bloom) {
	return Math.min(weapon.bloomMax, bloom + weapon.bloomPerShot);
}
export function bloomRecover(weapon, bloom, dt) {
	return Math.max(0, bloom - weapon.bloomRecover * dt);
}

// 라운드 결과: 'player' | 'bot' | 'draw'
export function roundOutcome(playerHp, botHp, timeUp) {
	if (playerHp <= 0 && botHp <= 0) return 'draw';
	if (botHp <= 0) return 'player';
	if (playerHp <= 0) return 'bot';
	if (!timeUp) return null;
	if (playerHp === botHp) return 'draw';
	return playerHp > botHp ? 'player' : 'bot';
}

export function matchWinner(playerWins, botWins, toWin = RULES.roundsToWin, botToWin = toWin) {
	if (playerWins >= toWin) return 'player';
	if (botWins >= botToWin) return 'bot';
	return null;
}

// 티어: 브론즈·실버·골드·플래티넘·다이아·네메시스, 각 1~3단계 (숫자가 클수록 높음). 단계마다 rpPerDivision RP.
export const TIERS = ['브론즈', '실버', '골드', '플래티넘', '다이아', '네메시스'];
export const DIVISIONS = 3;
export const RANKS = TIERS.flatMap((t, ti) => Array.from({ length: DIVISIONS }, (_, d) => ({ name: `${t} ${d + 1}`, tier: ti, division: d + 1, rp: (ti * DIVISIONS + d) * RULES.rpPerDivision })));
export function rankFor(rp) {
	let idx = 0;
	for (let i = 0; i < RANKS.length; i++) if (rp >= RANKS[i].rp) idx = i;
	const next = RANKS[idx + 1] ?? null;
	return { index: idx, name: RANKS[idx].name, tier: RANKS[idx].tier, tierName: TIERS[RANKS[idx].tier], next: next?.name ?? null, toNext: next ? next.rp - rp : 0,
		progress: next ? (rp - RANKS[idx].rp) / (next.rp - RANKS[idx].rp) : 1 };
}

// 랭크전(AI 봇): 티어가 높을수록 강한 봇. 이기면 +, 지면 − (높은 티어일수록 더 많이 잃는다)
export const rankedBotDifficulty = rp => RULES.rankedDifficulty[rankFor(rp).tier];
// 배치: 랭크전을 placementMatches번 치르기 전에는 티어를 보여 주지 않고, 그동안은 RP 변동이 placementMult배(빠르게 제 티어로)
export const isPlacing = played => (played ?? 0) < RULES.placementMatches;
export const placementLeft = played => Math.max(0, RULES.placementMatches - (played ?? 0));
export const rankLabel = (rp, played) => (isPlacing(played) ? '언랭크' : rankFor(rp).name);
export const rankedBotDelta = (won, rp, placing = false) => (won ? RULES.rankedWin : -(RULES.rankedLossBase + rankFor(rp).tier * RULES.rankedLossPerTier)) * (placing ? RULES.placementMult : 1);

export function matchReward({ won, kills, deaths, headshots, difficulty }) {
	let rp = won ? 30 + Math.min(difficulty, 5) * 6 : -12;
	rp += kills * 2 + headshots;
	const dc = Math.min(difficulty, 5); // 보상은 난이도 5까지만 늘어난다
	const coins = 20 + kills * 5 + headshots * 3 + (won ? 40 + dc * 10 : 0);
	return { rp, coins, deaths };
}

// 난이도 1~5 → 봇 성능
export function botProfile(d) {
	const x = clamp(d, 1, 8) - 1, i = Math.floor(x), j = Math.min(7, i + 1), k = x - i; // 소수 난이도(1.5 등)는 이웃 단계 사이를 보간
	const L = a => Math.round((a[i] + (a[j] - a[i]) * k) * 1000) / 1000, I = a => Math.round(a[i] + (a[j] - a[i]) * k);
	return {
		reaction: L([0.65, 0.48, 0.34, 0.24, 0.16, 0.12, 0.09, 0.07]),
		aimError: L([6.0, 4.2, 2.8, 1.8, 1.0, 0.7, 0.5, 0.35]),
		trackSpeed: L([110, 160, 230, 320, 440, 540, 640, 760]),
		speedMult: L([0.7, 0.8, 0.9, 1.0, 1.05, 1.08, 1.1, 1.12]),
		dmgMult: L([0.6, 0.7, 0.8, 0.9, 1.0, 1.0, 1.05, 1.1]),
		burstMin: I([2, 2, 3, 3, 4, 4, 5, 5]),
		burstMax: I([4, 5, 6, 8, 10, 10, 12, 14]),
		strafe: L([0.4, 0.55, 0.7, 0.85, 1.0, 1.0, 1.0, 1.0]),
	};
}

// ---- 폭발·근접·투척 ----
// 폭발 피해: 중심에서 최대, 반경 끝에서 0 (선형)
export function explosionDamage(maxDmg, radius, dist) {
	if (dist >= radius) return 0;
	return Math.round(maxDmg * (1 - Math.max(0, dist) / radius));
}

// 근접 판정: 눈 위치에서 시선 방향 부채꼴(arcDeg)과 사거리(reach) 안에 목표가 있는가
export function meleeHit(eye, dir, target, reach, arcDeg) {
	const v = { x: target.x - eye.x, y: target.y - eye.y, z: target.z - eye.z };
	const d = Math.hypot(v.x, v.y, v.z);
	if (d > reach) return false;
	if (d < 0.35) return true;
	const cos = (dir.x * v.x + dir.y * v.y + dir.z * v.z) / d;
	return cos >= Math.cos(arcDeg * Math.PI / 360);
}

// 벽·바닥에 튕기기: 법선 성분은 반발계수로 반전, 접선 성분은 마찰로 감소
export function reflectVelocity(vel, n, restitution, friction = 0.75) {
	const vn = vel.x * n.x + vel.y * n.y + vel.z * n.z;
	const nx = n.x * vn, ny = n.y * vn, nz = n.z * vn;
	return { x: (vel.x - nx) * friction - nx * restitution, y: (vel.y - ny) * friction - ny * restitution, z: (vel.z - nz) * friction - nz * restitution };
}

// 투사체 한 걸음 (중력 적분)
// 장전: 탄창에 채워질 양. 예비 탄(reserve)이 null이면 무제한.
export function reloadTake(ammo, mag, reserve) { const need = Math.max(0, mag - ammo); return reserve === null ? need : Math.min(need, Math.max(0, reserve)); }
export const reserveFor = (w, mags = RULES.reserveMags) => (w.mag > 0 && w.reload > 0 ? w.mag * mags : 0);

export function stepProjectile(pos, vel, gravity, dt) {
	const v = { x: vel.x, y: vel.y - gravity * dt, z: vel.z };
	return { pos: { x: pos.x + v.x * dt, y: pos.y + v.y * dt, z: pos.z + v.z * dt }, vel: v };
}

// 일일 임무: stat은 save.daily의 카운터 이름. 달성하면 코인 지급.
export const DAILY_MISSIONS = [
	{ id: 'play', stat: 'play', label: '매치 1판 치르기', goal: 1, reward: 10 },
	{ id: 'kills', stat: 'kills', label: '적 12명 처치', goal: 12, reward: 20 },
	{ id: 'hs', stat: 'headshots', label: '헤드샷 5번', goal: 5, reward: 25 },
	{ id: 'wins', stat: 'wins', label: '매치 2번 승리', goal: 2, reward: 35 },
];

// 랭크전 RP 변동 (Elo 방식): 강한 상대를 이기면 많이, 약한 상대에게 지면 많이 잃는다
export function rankedDelta(myRp, oppRp, won) {
	const expected = 1 / (1 + Math.pow(10, (oppRp - myRp) / 400));
	return Math.round(RULES.rankK * ((won ? 1 : 0) - expected));
}

// 등 뒤 공격 판정: 공격자가 대상의 뒤쪽 부채꼴 안에 있는가 (전방 = (-sin yaw, -cos yaw))
export function isBackstab(targetPos, targetYaw, attackerPos, coneDeg = RULES.backstabCone) {
	const dx = attackerPos.x - targetPos.x, dz = attackerPos.z - targetPos.z, l = Math.hypot(dx, dz);
	if (l < 1e-6) return true;
	const dot = (-Math.sin(targetYaw) * dx - Math.cos(targetYaw) * dz) / l;
	return dot < -Math.cos(coneDeg * Math.PI / 360);
}
