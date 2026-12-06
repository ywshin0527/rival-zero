// 무기 밸런스 데이터. 수치는 전부 여기서만 바꾼다.
const RAW = {
	vx7: {
		desc: '표준 돌격소총. 한 발 10, 헤드 25. 탄창 20발, 연사 중 아래로 당겨 반동을 잡으세요.',
		id: 'vx7', category: 'primary', name: 'VX-7', label: '돌격소총', type: 'rifle', slot: 1, auto: true, model: 'stg', viewLen: 0.54,
		damage: 10, headMult: 2.5, interval: 0.095, mag: 20, reload: 1.9, pellets: 1,
		spread: 0.3, bloomPerShot: 0.35, bloomMax: 4.0, bloomRecover: 5, moveSpread: 0.9, airSpread: 1.8,
		recoilPitch: 0.55, recoilYaw: 0.4, range: 150, falloffStart: 30, falloffEnd: 90, minMult: 0.55,
		moveMult: 0.95, adsFov: 0.75, adsSpread: 0.45, scope: false, price: 0, tracer: 0x7ad8ff, sight: 'reddot', adsPos: [0, -0.115, -0.36],
	},
	longshot: {
		desc: '헤드샷 한 방(200)에 즉사하는 볼트액션. 몸통은 70.',
		id: 'longshot', category: 'primary', name: 'LONGSHOT', label: '스나이퍼', type: 'sniper', slot: 2, auto: false, model: 'sniper', viewLen: 0.70,
		damage: 70, headMult: 200 / 70, interval: 1.25, mag: 5, reload: 2.7, pellets: 1,
		spread: 1.5, bloomPerShot: 0, bloomMax: 0, bloomRecover: 1, moveSpread: 2.0, airSpread: 4,
		recoilPitch: 4.0, recoilYaw: 0.6, range: 800, falloffStart: 600, falloffEnd: 800, minMult: 1.0,
		moveMult: 0.85, adsFov: 0.12, adsSpread: 0.02, hitPad: 0.55, scope: true, price: 350, tracer: 0xff6a8a,
	},
	matchlock: {
		desc: '단발 화승총. 한 발에 100, 장전이 매우 느립니다.',
		id: 'matchlock', category: 'primary', name: '조총', label: '화승총', type: 'marksman', slot: 3, auto: false, model: 'musket', viewLen: 0.80,
		damage: 100, headMult: 2.0, interval: 1.6, mag: 1, reload: 3.4, pellets: 1,
		spread: 0.6, bloomPerShot: 0, bloomMax: 0, bloomRecover: 1, moveSpread: 2.5, airSpread: 4,
		recoilPitch: 6.0, recoilYaw: 1.0, range: 130, falloffStart: 40, falloffEnd: 110, minMult: 0.7,
		moveMult: 0.95, adsFov: 0.8, adsSpread: 0.3, scope: false, price: 200, tracer: 0xffe2b0,
	},
	airsoft: {
		desc: '연사가 매우 빠른 가벼운 소총. 한 발은 9로 약하지만 이동 중에도 탄이 잘 모입니다.',
		id: 'airsoft', category: 'primary', name: 'AIRSOFT', label: '에어소프트', type: 'marksman', slot: 4, auto: false, model: 'airsoft', viewLen: 0.50,
		damage: 9, headMult: 1.8, interval: 0.04, mag: 48, reload: 1.7, pellets: 1,
		spread: 0.15, bloomPerShot: 0.25, bloomMax: 2.0, bloomRecover: 8, moveSpread: 0.6, airSpread: 1.4,
		recoilPitch: 0.3, recoilYaw: 0.2, range: 140, falloffStart: 35, falloffEnd: 100, minMult: 0.5,
		moveMult: 1.0, adsFov: 0.7, adsSpread: 0.35, scope: false, price: 100, tracer: 0xffffff, sight: 'reddot', adsPos: [0, -0.115, -0.36],
	},
	ecannon: {
		desc: '에너지 탄을 쏘는 중구경 캐논. 한 발이 묵직합니다.',
		id: 'ecannon', category: 'primary', name: 'EC-1', label: '에너지 캐논', type: 'cannon', slot: 5, auto: false, model: 'ecannon', viewLen: 0.44,
		damage: 116, headMult: 1.7, interval: 0.6, mag: 8, reload: 2.3, pellets: 1,
		spread: 0.35, bloomPerShot: 1.2, bloomMax: 3.0, bloomRecover: 4, moveSpread: 0.9, airSpread: 2,
		recoilPitch: 2.5, recoilYaw: 0.6, range: 160, falloffStart: 50, falloffEnd: 120, minMult: 0.7,
		moveMult: 0.93, adsFov: 0.8, adsSpread: 0.5, scope: false, price: 1500, premium: true, tracer: 0x55d8ff, sight: 'reddot', adsPos: [0, -0.115, -0.36],
	},
	beam: {
		desc: '가벼운 빔을 끊임없이 쏘는 연사형 캐논. 근거리에 강합니다.',
		id: 'beam', category: 'primary', name: 'BEAM', label: '빔 캐논', type: 'beam', slot: 6, auto: true, model: 'beam', viewLen: 0.66,
		damage: 12, headMult: 1.5, interval: 0.045, mag: 80, reload: 2.6, pellets: 1,
		spread: 0.2, bloomPerShot: 0.12, bloomMax: 2.5, bloomRecover: 6, moveSpread: 0.7, airSpread: 1.5,
		recoilPitch: 0.18, recoilYaw: 0.15, range: 70, falloffStart: 20, falloffEnd: 60, minMult: 0.5,
		moveMult: 0.95, adsFov: 0.8, adsSpread: 0.5, scope: false, price: 1800, premium: true, tracer: 0x6dffb0, sight: 'reddot', adsPos: [0, -0.115, -0.36],
	},
	breaker: {
		desc: '9발의 산탄을 뿌리는 산탄총. 사거리가 넓어 중거리까지 위력이 남습니다.',
		id: 'breaker', category: 'primary', name: 'BREAKER', label: '산탄총', type: 'shotgun', slot: 7, auto: false, model: 'shotgun', viewLen: 0.60,
		damage: 9, headMult: 1.5, interval: 0.85, mag: 6, reload: 2.4, pellets: 9,
		spread: 3.2, bloomPerShot: 0, bloomMax: 0, bloomRecover: 1, moveSpread: 0.9, airSpread: 1.8,
		recoilPitch: 5.5, recoilYaw: 1.0, range: 70, falloffStart: 14, falloffEnd: 45, minMult: 0.3,
		moveMult: 0.92, adsFov: 0.85, adsSpread: 0.7, scope: false, price: 200, tracer: 0xffb066,
	},
	// 보조무기
	pivot: {
		desc: '소음기가 달린 권총. 쏴도 상대가 위치를 알아채지 못합니다.',
		id: 'pivot', category: 'secondary', silenced: true, name: 'PIVOT', label: '소음 권총', type: 'pistol', slot: 8, auto: false, model: 'pistol', viewLen: 0.36,
		damage: 15, headMult: 25 / 15, interval: 0.17, mag: 24, reload: 1.35, pellets: 1,
		spread: 0.2, bloomPerShot: 0.7, bloomMax: 3.0, bloomRecover: 7, moveSpread: 0.9, airSpread: 1.8,
		recoilPitch: 1.0, recoilYaw: 0.35, range: 120, falloffStart: 25, falloffEnd: 70, minMult: 0.6,
		moveMult: 1.0, adsFov: 0.85, adsSpread: 0.5, scope: false, price: 0, tracer: 0xffd27a,
	},
	eagle: {
		desc: '한 발 45의 대형 권총. 반동이 큽니다.',
		id: 'eagle', category: 'secondary', name: 'HAWK', label: '대형 권총', type: 'pistol', auto: false, model: 'eagle', viewLen: 0.36,
		damage: 45, headMult: 1.8, interval: 0.45, mag: 7, reload: 2.0, pellets: 1,
		spread: 0.25, bloomPerShot: 1.4, bloomMax: 3.5, bloomRecover: 5, moveSpread: 0.9, airSpread: 1.8,
		recoilPitch: 3.2, recoilYaw: 0.7, range: 120, falloffStart: 25, falloffEnd: 70, minMult: 0.6,
		moveMult: 1.0, adsFov: 0.85, adsSpread: 0.5, scope: false, price: 150, tracer: 0xffc870,
	},
	sprayer: {
		desc: '분사총. 짧은 거리에서 연속으로 뿌리는 속사 보조무기. 사거리가 짧고 한 발은 약합니다.',
		id: 'sprayer', category: 'secondary', name: 'SPRAYER', label: '분사총', type: 'pistol', auto: true, model: 'sprayer', viewLen: 0.34,
		damage: 15, headMult: 1.5, interval: 0.065, mag: 40, reload: 2.0, pellets: 1,
		spread: 1.4, bloomPerShot: 0.18, bloomMax: 3.5, bloomRecover: 6, moveSpread: 0.9, airSpread: 1.8,
		recoilPitch: 0.25, recoilYaw: 0.25, range: 45, falloffStart: 8, falloffEnd: 28, minMult: 0.35,
		moveMult: 1.05, adsFov: 0.9, adsSpread: 0.6, scope: false, price: 1200, premium: true, tracer: 0xff5ec8,
	},
	revolver: {
		desc: '8연발 리볼버. 한 발 30, 헤드샷 60. 연사가 빠르고 반동이 큽니다.',
		id: 'revolver', category: 'secondary', name: 'COLT', label: '리볼버', type: 'pistol', auto: false, model: 'revolver', viewLen: 0.40,
		damage: 30, headMult: 2.0, interval: 0.3, mag: 8, reload: 2.8, pellets: 1,
		spread: 0.2, bloomPerShot: 1.6, bloomMax: 3.5, bloomRecover: 4.5, moveSpread: 0.9, airSpread: 1.8,
		recoilPitch: 3.8, recoilYaw: 0.8, range: 130, falloffStart: 30, falloffEnd: 80, minMult: 0.65,
		moveMult: 1.0, adsFov: 0.85, adsSpread: 0.5, scope: false, price: 200, tracer: 0xffd27a,
	},
	taser: {
		desc: '테이저. 2발. 맞은 상대를 5초 동안 멈춰 세웁니다(이동·시점·사격 불가). 사거리가 짧습니다.',
		id: 'taser', category: 'secondary', name: 'TASER', label: '테이저', type: 'taser', auto: false, model: 'taser', viewLen: 0.30,
		damage: 10, headMult: 1.0, interval: 0.8, mag: 2, reload: 3.0, pellets: 1, stun: 5,
		spread: 0.3, bloomPerShot: 0, bloomMax: 0, bloomRecover: 1, moveSpread: 0.9, airSpread: 1.8,
		recoilPitch: 1.5, recoilYaw: 0.3, range: 16, falloffStart: 1e9, falloffEnd: 1e9 + 1, minMult: 1.0,
		moveMult: 1.0, adsFov: 0.85, adsSpread: 0.5, scope: false, price: 200, tracer: 0xfff070,
	},
	dagger: {
		desc: '던져서 맞추는 단검. 벽에 꽂히고 헤드샷 보너스가 있습니다.',
		id: 'dagger', category: 'secondary', name: 'THROWING KNIFE', label: '투척 단검', type: 'throwing', auto: false, model: 'dagger', viewLen: 0.30,
		damage: 55, headMult: 2.0, interval: 0.35, mag: 5, reload: 2.6, moveMult: 1.05, price: 100, tracer: 0xffffff,
		projectile: { speed: 38, gravity: 5, stick: 4 },
	},
	knife: {
		desc: '가장 빠른 근접 무기(그래도 들면 느려집니다). 좌클릭은 평범한 베기, 우클릭 찌르기를 상대 등 뒤에서 하면 체력이 전부 닳습니다.',
		id: 'knife', category: 'melee', name: 'TALON', label: '나이프', type: 'melee', model: 'knife', viewLen: 0.5,
		damage: 45, interval: 0.38, moveMult: 0.95, price: 0, swing: 'slash',
		// 좌클릭 = 평범한 베기, 우클릭 = 찌르기(상대 등 뒤에서는 체력을 전부 깎는다)
		melee: { reach: 2.3, arc: 80, alt: { damage: 45, interval: 0.9, reach: 2.3, arc: 80, swing: 'thrust', backstab: 200 } },
		pose: { pos: [0.02, 0.0, -0.02], rot: [0.55, 0.35, 0.1] },
	},
	axe: {
		desc: '느리지만 한 번에 85를 입히는 묵직한 도끼.',
		id: 'axe', category: 'melee', name: 'HATCHET', label: '전술 도끼', type: 'melee', model: 'axe', viewLen: 0.5,
		swing: 'chop', damage: 85, interval: 0.85, moveMult: 0.85, price: 150, melee: { reach: 2.6, arc: 90 },
		pose: { pos: [0.02, 0.02, -0.02], rot: [0.75, 0.3, 0.0] },
	},
	katana: {
		desc: '넓은 범위와 긴 사거리의 카타나. 좌클릭 빠른 베기 / 우클릭 강한 내려치기.',
		id: 'katana', category: 'melee', name: 'KATANA', label: '카타나', type: 'melee', model: 'katana', viewLen: 0.9,
		swing: 'sweep', damage: 55, interval: 0.45, moveMult: 0.9, price: 250,
		// 좌클릭 = 빠른 옆 베기, 우클릭 = 크게 치켜들어 내려치는 강한 공격(느리고 넓다)
		melee: { reach: 3.0, arc: 100, alt: { damage: 120, interval: 1.1, reach: 3.4, arc: 130, swing: 'heavy' } },
		pose: { pos: [0.0, -0.12, 0.02], rot: [1.15, 0.0, 0.12] }, // 칼날이 위로 선 채 쥔다
	},
	dynamite: {
		desc: '던지면 튕기다 2.2초 뒤 폭발합니다. 자폭 주의.',
		id: 'dynamite', category: 'utility', name: 'DYNAMITE', label: '수류탄', type: 'throwable', model: 'dynamite', viewLen: 0.26,
		damage: 160, interval: 0.6, mag: 2, reload: 0, moveMult: 1.0, price: 0,
		throwable: { kind: 'explosive', speed: 16, gravity: 16, restitution: 0.4, fuse: 2.2, radius: 6.5 },
		pose: { pos: [0.0, 0.02, -0.02], rot: [0.3, 0.0, -0.2] },
	},
	bow: {
		desc: '소리 없이 날아가는 국궁. 화살은 중력에 떨어지며 벽에 꽂힙니다. 헤드샷 180.',
		id: 'bow', category: 'primary', name: 'HORN BOW', label: '활', type: 'bow', auto: false, model: 'bow', projModel: 'arrow', viewLen: 0.95,
		damage: 80, headMult: 2.25, interval: 0.8, mag: 6, reload: 2.2, moveMult: 0.95, hitPad: 0.5, silenced: true, price: 200, tracer: 0xffffff,
		projectile: { speed: 64, gravity: 7, stick: 6 },
		pose: { pos: [-0.32, -0.1, -0.1], rot: [0.0, 0.15, 0.08] },
	},
	crossbow: {
		desc: '조준경이 달린 석궁. 스나이퍼보다 약하지만 줌이 되고, 볼트는 소리 없이 곧게 날아갑니다. 헤드샷 150.',
		id: 'crossbow', category: 'primary', name: 'ARBALEST', label: '석궁', type: 'crossbow', auto: false, model: 'crossbow', projModel: 'arrow', viewLen: 0.62,
		damage: 50, headMult: 3.0, interval: 1.4, mag: 4, reload: 2.4, moveMult: 0.9, hitPad: 0.5, silenced: true, price: 250, tracer: 0xffffff,
		adsFov: 0.2, adsSpread: 0.02, scope: true,
		projectile: { speed: 150, gravity: 2, stick: 6 },
	},
	rpg: {
		desc: '폭발하는 로켓을 쏘는 RPG. 한 발 쏘고 장전해야 합니다. 직격 100, 폭발은 중심 70에서 바깥으로 약해지며, 코앞에서 맞아도(자폭 주의) 피해가 들어갑니다.',
		id: 'rpg', category: 'primary', name: 'RPG-7', label: 'RPG', type: 'launcher', auto: false, model: 'rpg', viewLen: 0.95,
		damage: 70, interval: 1.2, mag: 1, reload: 1.8, moveMult: 0.85, hitPad: 0.35, price: 650, tracer: 0xffb066,
		adsFov: 0.8, adsSpread: 0.3, sight: 'reddot', adsPos: [0, -0.15, -0.3],
		projectile: { speed: 42, gravity: 1.5, explode: { radius: 5, direct: 100 }, rocket: true },
		pose: { pos: [0.08, -0.02, 0.1], rot: [0.0, 0.1, 0.0] },
	},
	launcher: {
		desc: '프리미엄 유탄 발사기. 6발 장전, 포물선으로 날아가 터집니다. 직격 80, 폭발은 중심 50에서 바깥으로 약해집니다.',
		id: 'launcher', category: 'primary', name: 'M-GL', label: '유탄 발사기', type: 'launcher', auto: false, model: 'launcher', viewLen: 0.9,
		damage: 50, interval: 0.9, mag: 6, reload: 3.0, moveMult: 0.9, hitPad: 0.3, price: 1600, premium: true, tracer: 0xffd27a,
		adsFov: 0.8, adsSpread: 0.3, sight: 'reddot', adsPos: [-0.045, -0.19, -0.3],
		projectile: { speed: 36, gravity: 7, explode: { radius: 4, direct: 80 }, rocket: false },
		pose: { pos: [0.04, -0.02, 0.05], rot: [0.0, 0.1, 0.0] },
	},
	spear: {
		desc: '가장 긴 사거리의 창. 좁은 범위를 길게 찌릅니다.',
		id: 'spear', category: 'melee', name: 'LANCER', label: '창', type: 'melee', model: 'spear', viewLen: 1.5,
		swing: 'thrust', damage: 75, interval: 0.65, moveMult: 0.85, price: 250, melee: { reach: 4.2, arc: 45 },
		pose: { pos: [0.1, -0.05, 0.3], rot: [0.0, 0.0, 0.0] },
	},
	timber: {
		desc: '자루가 긴 장작 도끼. 느리지만 한 방에 100을 입힙니다.',
		id: 'timber', category: 'melee', name: 'TIMBER AXE', label: '장작 도끼', type: 'melee', model: 'timber', viewLen: 1.05,
		swing: 'chop', damage: 100, interval: 1.0, moveMult: 0.8, price: 200, melee: { reach: 3.1, arc: 85 },
		pose: { pos: [0.06, -0.02, 0.1], rot: [0.3, 0.2, 0.0] },
	},
	c4: {
		desc: 'C4 4개. 좌클릭으로 던지면 맞은 곳에 붙고, 우클릭(모바일 AIM)으로 한꺼번에 터뜨립니다. 하나당 50 피해(반경 안), 본인도 맞습니다.',
		id: 'c4', category: 'utility', name: 'C4', label: 'C4', type: 'throwable', model: 'c4', viewLen: 0.2,
		damage: 50, interval: 0.5, mag: 4, reload: 0, moveMult: 1.0, price: 200,
		throwable: { kind: 'c4', speed: 18, gravity: 16, arm: 0, radius: 4.5, lift: 0.018, ledY: 0.04 },
		pose: { pos: [0.0, 0.0, -0.02], rot: [0.3, 0.0, 0.0] },
	},
	mine: {
		desc: '발밑 앞에 설치하는 지뢰 1개. 설치 1초 뒤부터 밟은 상대는 즉사(200). 점프로 넘으면 안전, 설치한 본인은 밟아도 안전합니다.',
		id: 'mine', category: 'utility', name: 'M16 MINE', label: '지뢰', type: 'throwable', model: 'mine', viewLen: 0.22,
		damage: 200, interval: 0.6, mag: 1, reload: 0, moveMult: 1.0, price: 150,
		throwable: { kind: 'mine', arm: 1.0, radius: 0.8, height: 0.5, ownerSafe: true },
		pose: { pos: [0.0, 0.0, -0.02], rot: [0.35, 0.0, 0.0] },
	},
	molotov: {
		desc: '깨지면서 5초간 불바다를 만듭니다. 지나가는 적에게 지속 피해.',
		id: 'molotov', category: 'utility', name: 'MOLOTOV', label: '화염병', type: 'throwable', model: 'molotov', viewLen: 0.28,
		damage: 0, interval: 0.6, mag: 2, reload: 0, moveMult: 1.0, price: 100, tracer: 0xff8a30,
		throwable: { kind: 'fire', speed: 15, gravity: 16, radius: 3.2, duration: 5, dps: 30 },
		pose: { pos: [0.0, 0.02, -0.02], rot: [0.3, 0.0, -0.2] },
	},
};

// 누락 필드 기본값 (근접·투척 무기는 총기 필드가 필요 없다)
const DEFAULTS = {
	auto: false, headMult: 1.0, pellets: 1, spread: 0, bloomPerShot: 0, bloomMax: 0, bloomRecover: 1, moveSpread: 0, airSpread: 0,
	recoilPitch: 0, recoilYaw: 0, range: 100, falloffStart: 1e9, falloffEnd: 1e9 + 1, minMult: 1.0, moveMult: 1.0,
	adsFov: 1.0, adsSpread: 1.0, hitPad: 0.05, scope: false, sight: null, adsPos: [0, -0.1, -0.32], tracer: 0xffffff, silenced: false, mag: 0, reload: 0, pose: { pos: [0, 0, 0], rot: [0, 0, 0] },
};

export const CATEGORIES = ['primary', 'secondary', 'melee', 'utility'];
export const CATEGORY_LABEL = { primary: '주무기', secondary: '보조무기', melee: '근접무기', utility: '유틸리티' };
export const WEAPON_ORDER = [
	'vx7', 'longshot', 'matchlock', 'airsoft', 'ecannon', 'beam', 'breaker', 'bow', 'crossbow', 'rpg', 'launcher', // 주무기
	'pivot', 'eagle', 'dagger', 'sprayer', 'revolver', 'taser', // 보조무기
	'knife', 'axe', 'katana', 'spear', 'timber', // 근접무기
	'dynamite', 'molotov', 'mine', 'c4', // 유틸리티
];
// 이벤트 전용 무기(무기고에는 나오지 않음): 눈싸움 모드에서만 쓴다
export const EVENT_ORDER = ['snowball'];
RAW.snowball = {
	desc: '눈싸움 전용 눈덩이. 포물선으로 날아가 맞으면 상대가 쓰러집니다.',
	id: 'snowball', category: 'event', name: 'SNOWBALL', label: '눈덩이', type: 'snowball', auto: false, model: 'snowball', viewLen: 0.2,
	damage: 45, headMult: 1.6, interval: 0.5, mag: 8, reload: 1.2, moveMult: 1.0, price: 0, tracer: 0xffffff, hitPad: 0.12,
	projectile: { speed: 30, gravity: 6, stick: 0, splat: true },
	pose: { pos: [0.0, 0.0, 0.0], rot: [0.0, 0.0, 0.0] },
};
// NPC 전용 무기(무기고·봇 무기 풀에는 나오지 않음): 스토리 괴물의 휘두르기
export const NPC_ORDER = ['smash'];
RAW.smash = {
	desc: '괴물의 거대한 주먹. 스토리 전용.',
	id: 'smash', category: 'npc', name: 'SMASH', label: '괴물의 주먹', type: 'melee', model: 'axe', viewLen: 0.5,
	swing: 'heavy', damage: 90, interval: 1.0, moveMult: 1.0, price: 0, melee: { reach: 4.6, arc: 130 },
	pose: { pos: [0.02, 0.02, -0.02], rot: [0.75, 0.3, 0.0] },
};
export const WEAPONS = Object.fromEntries([...WEAPON_ORDER, ...EVENT_ORDER, ...NPC_ORDER].map((id, i) => [id, { ...DEFAULTS, ...RAW[id], slot: i + 1 }]));
// 봇이 쓸 수 있는 무기(총기류): 주무기·보조무기 중 투사체·테이저 제외
export const botWeaponIds = () => WEAPON_ORDER.filter(id => ['primary', 'secondary'].includes(WEAPONS[id].category) && !WEAPONS[id].projectile && WEAPONS[id].type !== 'taser' && WEAPONS[id].type !== 'throwing');
export const weaponsOf = (cat) => WEAPON_ORDER.filter(id => WEAPONS[id].category === cat);
export const DEFAULT_LOADOUT = { primary: 'vx7', secondary: 'pivot', melee: 'knife', utility: 'dynamite' };

// 무기 스킨: 코인으로 구매(price>0) 또는 스킨 상자(box). 기본(stock)과 겨울 스킨 — 스킨은 여기에 항목만 추가하면 무기고 '스킨' 탭과 상점이 자동으로 나타난다.
// 예) mySkin: { id: 'mySkin', name: '이름', tint: 0xffffff, price: 100, body: 0x2b2f38, accent: 0x7ad8ff, metal: 0.8, rough: 0.35, glow: 0.4 }
export const SKINS = {
	stock: { id: 'stock', name: '기본', tint: 0xffffff, price: 0, body: 0x2b2f38, accent: 0x7ad8ff, metal: 0.8, rough: 0.35, glow: 0.4 },
};
// 겨울 스킨: 눈싸움 이벤트의 스킨 상자에서만 나온다 (box: true = 코인으로는 살 수 없음). weight = 상자에서 뽑힐 상대 확률
const xmas = (id, name, tint, accent, rarity, weight, body) => ({ id, name, tint, accent, price: 0, box: true, rarity, weight, body, shape: id, metal: 0.5, rough: 0.5, glow: 0.7 }); // shape: engine/skinshapes.js 의 총 모양(랩핑이 아니라 모델 자체가 바뀜)
Object.assign(SKINS, {
	candycane: xmas('candycane', '캔디케인', 0xff5a6a, 0xffffff, 'common', 25, 0xc0303c),
	evergreen: xmas('evergreen', '에버그린', 0x4ee07a, 0xffd060, 'common', 25, 0x1f7a3a),
	gingerbread: xmas('gingerbread', '진저브레드', 0xe39a5a, 0xfff1d6, 'common', 25, 0x9a5a2a),
	frost: xmas('frost', '서리', 0xb4ecff, 0xffffff, 'rare', 12, 0x6ab8d8),
	snowman: xmas('snowman', '눈사람', 0xffffff, 0xff9040, 'rare', 9, 0xdfe8f0),
	aurora: xmas('aurora', '오로라', 0x8affd0, 0xc080ff, 'epic', 4, 0x40c0a0),
});
// 스킨 모션(1인칭 손에 든 느낌): bob 걸음 흔들림 배수, kick 반동 배수, wobble [진폭, 속도] 롤 흔들림, float [진폭, 속도] 상하 부유, shake 격발 뒤 떨림
Object.assign(SKINS.candycane, { motion: { wobble: [0.04, 3.4], bob: 1.1 } });
Object.assign(SKINS.evergreen, { motion: { shake: 0.12, kick: 1.1 } });
Object.assign(SKINS.gingerbread, { motion: { bob: 1.7, kick: 1.5 } });
Object.assign(SKINS.frost, { motion: { bob: 0.45, kick: 0.8, float: [0.004, 2.2] } });
Object.assign(SKINS.snowman, { motion: { bob: 1.5, kick: 0.6, sag: 0.018 } });
Object.assign(SKINS.aurora, { motion: { float: [0.013, 1.5], wobble: [0.02, 1.2], kick: 0.9 } });
export const SKIN_ORDER = Object.keys(SKINS);

// ───── 12/6 13:00 KST 밸런스 패치 ─────
// 코드는 미리 배포돼 있고, 수치만 이 시각이 지나야 바뀐다(패치노트도 같은 시각에 뜬다). 아래 표는 무기별 {old: 패치 전, now: 패치 후} — null이면 그 항목이 없다.
export const PATCH_AT = Date.parse('2026-12-06T13:00:00+09:00');
export const balanceLive = (now = Date.now()) => now >= PATCH_AT || (typeof window !== 'undefined' && (!!window.__WINTER || /[?&]winter\b/.test(window.location?.search ?? '')));
export const BALANCE = {
 "vx7": {
  "old": {
   "headMult": 1.9,
   "desc": "표준 돌격소총. 탄창 20발, 연사 중 아래로 당겨 반동을 잡으세요.",
   "damage": 38
  },
  "now": {
   "headMult": 2.5,
   "desc": "표준 돌격소총. 한 발 10, 헤드 25. 탄창 20발, 연사 중 아래로 당겨 반동을 잡으세요.",
   "damage": 10
  }
 },
 "longshot": {
  "old": {
   "hitPad": 0.2
  },
  "now": {
   "hitPad": 0.55
  }
 },
 "airsoft": {
  "old": {
   "desc": "가볍고 정확한 반자동 소총. 이동 중에도 탄이 잘 모입니다.",
   "damage": 48,
   "interval": 0.14,
   "mag": 24
  },
  "now": {
   "desc": "연사가 매우 빠른 가벼운 소총. 한 발은 9로 약하지만 이동 중에도 탄이 잘 모입니다.",
   "damage": 9,
   "interval": 0.04,
   "mag": 48
  }
 },
 "ecannon": {
  "old": {
   "price": 450,
   "premium": null
  },
  "now": {
   "price": 1500,
   "premium": true
  }
 },
 "beam": {
  "old": {
   "price": 550,
   "premium": null
  },
  "now": {
   "price": 1800,
   "premium": true
  }
 },
 "breaker": {
  "old": {
   "damage": 24
  },
  "now": {
   "damage": 9
  }
 },
 "bow": {
  "old": {
   "hitPad": 0.05
  },
  "now": {
   "hitPad": 0.5
  }
 },
 "crossbow": {
  "old": {
   "hitPad": 0.05
  },
  "now": {
   "hitPad": 0.5
  }
 },
 "pivot": {
  "old": {
   "damage": 44,
   "headMult": 2.0,
   "mag": 12
  },
  "now": {
   "damage": 15,
   "headMult": 25 / 15,
   "mag": 24
  }
 },
 "eagle": {
  "old": {
   "desc": "한 발 120의 대형 권총. 반동이 큽니다.",
   "damage": 120
  },
  "now": {
   "desc": "한 발 45의 대형 권총. 반동이 큽니다.",
   "damage": 45
  }
 },
 "dagger": {
  "old": {
   "mag": 3,
   "damage": 75
  },
  "now": {
   "mag": 5,
   "damage": 55
  }
 },
 "sprayer": {
  "old": {
   "price": 100,
   "premium": null
  },
  "now": {
   "price": 1200,
   "premium": true
  }
 },
 "revolver": {
  "old": {
   "mag": 6,
   "desc": "6연발 리볼버. 한 발 100, 헤드샷 200(즉사). 장전이 느리고 반동이 큽니다.",
   "damage": 100,
   "interval": 0.55
  },
  "now": {
   "mag": 8,
   "desc": "8연발 리볼버. 한 발 30, 헤드샷 60. 연사가 빠르고 반동이 큽니다.",
   "damage": 30,
   "interval": 0.3
  }
 },
 "knife": {
  "old": {
   "moveMult": 1.15,
   "desc": "가장 빠른 근접 무기. 이동 속도가 오르고, 등 뒤를 찌르면 200 피해(즉사)를 줍니다.",
   "damage": 60,
   "melee": {
    "reach": 2.3,
    "arc": 80,
    "backstab": 200
   }
  },
  "now": {
   "moveMult": 0.95,
   "desc": "가장 빠른 근접 무기(그래도 들면 느려집니다). 좌클릭은 평범한 베기, 우클릭 찌르기를 상대 등 뒤에서 하면 체력이 전부 닳습니다.",
   "damage": 45,
   "melee": {
    "reach": 2.3,
    "arc": 80,
    "alt": {
     "damage": 45,
     "interval": 0.9,
     "reach": 2.3,
     "arc": 80,
     "swing": "thrust",
     "backstab": 200
    }
   }
  }
 },
 "axe": {
  "old": {
   "moveMult": 1,
   "desc": "느리지만 한 번에 110을 입히는 묵직한 도끼.",
   "damage": 110
  },
  "now": {
   "moveMult": 0.85,
   "desc": "느리지만 한 번에 85를 입히는 묵직한 도끼.",
   "damage": 85
  }
 },
 "katana": {
  "old": {
   "moveMult": 1.1,
   "pose": {
    "pos": [
     0.04,
     0,
     0.04
    ],
    "rot": [
     0.45,
     0.25,
     0
    ]
   },
   "desc": "넓은 범위와 긴 사거리의 카타나.",
   "swing": "slash",
   "damage": 85,
   "interval": 0.5,
   "melee": {
    "reach": 3,
    "arc": 100
   }
  },
  "now": {
   "moveMult": 0.9,
   "pose": {
    "pos": [
     0,
     -0.12,
     0.02
    ],
    "rot": [
     1.15,
     0,
     0.12
    ]
   },
   "desc": "넓은 범위와 긴 사거리의 카타나. 좌클릭 빠른 베기 / 우클릭 강한 내려치기.",
   "swing": "sweep",
   "damage": 55,
   "interval": 0.45,
   "melee": {
    "reach": 3,
    "arc": 100,
    "alt": {
     "damage": 120,
     "interval": 1.1,
     "reach": 3.4,
     "arc": 130,
     "swing": "heavy"
    }
   }
  }
 },
 "spear": {
  "old": {
   "moveMult": 1,
   "damage": 95
  },
  "now": {
   "moveMult": 0.85,
   "damage": 75
  }
 },
 "timber": {
  "old": {
   "moveMult": 0.95,
   "desc": "자루가 긴 장작 도끼. 느리지만 한 방에 130을 입힙니다.",
   "damage": 130
  },
  "now": {
   "moveMult": 0.8,
   "desc": "자루가 긴 장작 도끼. 느리지만 한 방에 100을 입힙니다.",
   "damage": 100
  }
 }
};
// 패치 시각 전에는 새 무기(RPG·유탄 발사기)를 무기고·상점·상자 풀에서 숨긴다
const ORDER_ALL = [...WEAPON_ORDER], NEW_WEAPONS = ['rpg', 'launcher'];
export function applyBalance(live) {
	WEAPON_ORDER.length = 0; WEAPON_ORDER.push(...ORDER_ALL.filter(id => live || !NEW_WEAPONS.includes(id)));
	for (const [id, b] of Object.entries(BALANCE)) {
		const w = WEAPONS[id]; if (!w) continue;
		for (const [k, v] of Object.entries(live ? b.now : b.old)) { if (v === null) delete w[k]; else w[k] = JSON.parse(JSON.stringify(v)); }
	}
}
applyBalance(balanceLive());
