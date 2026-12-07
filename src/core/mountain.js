// 산 지형(순수 함수): 높이 100m 원뿔형 산 + 입구(남쪽)에서 정상까지 나선형으로 오르는 산길.
// 챕터 2 = 입구 → 동굴 앞(CAVE_T), 챕터 3 = 동굴(산길 중턱). 충돌·렌더링이 같은 함수를 쓴다.
export const MOUNTAIN = {
	peak: 100,        // 정상 높이(m)
	baseR: 150,       // 산자락 반지름
	plateau: 12,      // 정상 평지 반지름
	startR: 140,      // 산길 시작(입구) 반지름
	endR: 11,         // 산길 끝(정상) 반지름
	turns: 1.5,       // 산길이 산을 도는 횟수
	trailWidth: 7,    // 산길 폭(m)
	trailBlend: 7,    // 산길 가장자리 비탈 완충(m)
	caveT: 0.6,       // 동굴이 있는 산길 위치(0=입구, 1=정상)
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 기본 산 높이(산길 없이): 원뿔 + 완만한 능선 굴곡. 정상은 평평하게 깎는다.
export function baseHeight(x, z) {
	const r = Math.hypot(x, z), M = MOUNTAIN;
	if (r >= M.baseR) return 0;
	const cone = M.peak * Math.pow(1 - Math.max(0, r - M.plateau) / (M.baseR - M.plateau), 1.15);
	const k = smooth(0, 60, M.baseR - r) * (1 - smooth(M.baseR * 0.55, M.baseR * 0.95, M.baseR - r) * 0.0); // 가장자리 0 수렴
	const bump = (Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.05) + Math.sin((x + z) * 0.03) * 0.8) * 5 * smooth(20, 90, r);
	return Math.max(0, cone * (r > M.plateau ? 1 : 1) + bump * k);
}

// 산길 위의 점: t 0(입구, 남쪽) → 1(정상). 높이는 그 자리 산 높이를 따른다(일정한 경사).
export function trailPoint(t) {
	const M = MOUNTAIN, r = M.startR + (M.endR - M.startR) * t, a = Math.PI / 2 + M.turns * Math.PI * 2 * t;
	const x = Math.cos(a) * r, z = Math.sin(a) * r;
	return { x, z, y: Math.max(0.2, baseHeightFlat(x, z)) + 0.08, a, r };
}

// 산길 기준 높이는 굴곡 없는 원뿔 높이(길이 울퉁불퉁하지 않게)
function baseHeightFlat(x, z) {
	const r = Math.hypot(x, z), M = MOUNTAIN;
	return M.peak * Math.pow(1 - Math.max(0, r - M.plateau) / (M.baseR - M.plateau), 1.15);
}

const SAMPLES = 480;
let PATH = null;
function path() { if (!PATH) { PATH = []; for (let i = 0; i <= SAMPLES; i++) PATH.push({ t: i / SAMPLES, ...trailPoint(i / SAMPLES) }); } return PATH; }

// (x,z)에서 가장 가까운 산길 점과 거리(격자 탐색). 12m보다 멀면 d=999.
const CELL = 12; let GRID = null;
function grid() { if (!GRID) { GRID = new Map(); for (const p of path()) { const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(p); } } return GRID; }
export function nearestTrail(x, z) {
	const g = grid(), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let best = null, bd = Infinity;
	for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = g.get((cx + i) + ',' + (cz + j)); if (!l) continue; for (const p of l) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } } }
	return best ? { p: best, d: Math.sqrt(bd) } : { p: path()[0], d: 999 };
}

// 울퉁불퉁한 땅: 큰 굴곡(수 m)·중간·잔 요철을 겹친다. 산길 위에서는 조금 약하게(걷기 편하게).
export function relief(x, z) {
	return 0.34 * Math.sin(x * 0.29 + z * 0.17) * Math.cos(z * 0.26 - x * 0.12) + 0.2 * Math.sin(x * 0.81 + 1.7) * Math.sin(z * 0.69 + 0.4) + 0.09 * Math.sin(x * 1.9 + z * 2.3) + 0.06 * Math.cos(x * 3.1 - z * 2.7);
}

// 실제 지면 높이: 산길 근처는 길 높이로 평평하게 깎고 가장자리를 부드럽게 잇는다. 그 위에 요철을 얹는다.
export function terrainHeight(x, z) {
	const M = MOUNTAIN, h = baseHeight(x, z), { p, d } = nearestTrail(x, z);
	const w = 1 - smooth(M.trailWidth / 2, M.trailWidth / 2 + M.trailBlend, d);
	return h + (p.y - h) * w + relief(x, z) * (1 - 0.35 * w);
}

export function onTrail(x, z) { return nearestTrail(x, z).d <= MOUNTAIN.trailWidth / 2; }

// 동굴 입구 위치·방향: 산길 옆 산비탈(안쪽=정상 쪽)에 뚫린다. facing = 산 밖(산길 쪽)을 향하는 각.
export function caveSite() {
	const c = trailPoint(MOUNTAIN.caveT), len = Math.hypot(c.x, c.z), inX = -c.x / len, inZ = -c.z / len;
	const off = MOUNTAIN.trailWidth / 2 + 2;
	const x = c.x + inX * off, z = c.z + inZ * off;
	return { x, z, y: terrainHeight(x, z), trail: c, facing: Math.atan2(-inX, -inZ) };
}
