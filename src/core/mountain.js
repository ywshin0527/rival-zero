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
	bridge: { t: 0.075, from: 10, to: -9, lift: 6.5, width: 2.6 }, // 산길 위를 가로지르는 나무 다리(챕터 2 저격 보안요원 자리): 산길 옆 오프셋 from→to, 산길보다 lift m 위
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

// ── 게임 연동: 플레이 영역(투명 벽), 길 위 위치 지정, 숲·돌·풀 배치 ──────────────────────────
MOUNTAIN.wallT = 1;         // 정상까지 열려 있다(투명 벽은 산길 좌우 폭 zoneWidth만)
MOUNTAIN.botT = 0.64;       // 봇이 돌아다니는 산길 한계(그 위는 이야기용 — 플레이어만 오른다)
MOUNTAIN.lab = { hx: 7, hz: 4.5, h: 6 };   // 정상의 연구소 건물(중심 0,0)
MOUNTAIN.zoneWidth = 11;    // 산길 중심에서 좌우로 이만큼까지만 갈 수 있다(투명 벽)

// 걸어 다닐 수 있는 영역: 산길 중심 ±zoneWidth, 입구~wallT 구간. (충돌 모듈이 boxes.zone 으로 쓴다)
export function inPlayZone(x, z) {
	const { p, d } = nearestTrail(x, z);
	return d <= MOUNTAIN.zoneWidth && p.t <= MOUNTAIN.wallT;
}

// 산길을 따라 t0 → t1 까지의 실제 걷는 거리(m). 직선 거리는 산을 빙 도는 길 때문에 믿을 수 없어서, 탐험 안내는 이 값을 쓴다.
export function trailDistance(t0, t1) {
	const a = Math.min(t0, t1), b = Math.max(t0, t1), n = Math.max(1, Math.ceil((b - a) / 0.0025)); let d = 0, p = trailPoint(a);
	for (let i = 1; i <= n; i++) { const q = trailPoint(a + (b - a) * i / n); d += Math.hypot(q.x - p.x, q.z - p.z, q.y - p.y); p = q; }
	return d;
}
// 목표 지점의 산길 위치 t
export function journeyT(p) { return p.cave ? MOUNTAIN.caveT : p.t; }

// 산길 위 위치: t(0~1), off(m) = 길 중심에서 산 안쪽(정상 쪽)으로 +, 바깥으로 −. 높이는 지면을 따른다.
export function trailSpot(t, off = 0) {
	const p = trailPoint(t), p2 = trailPoint(Math.min(1, t + 0.002)), tx = p2.x - p.x, tz = p2.z - p.z, L = Math.hypot(tx, tz) || 1;
	const nx = -tz / L, nz = tx / L, len = Math.hypot(p.x, p.z) || 1, s = (nx * -p.x + nz * -p.z) / len >= 0 ? 1 : -1; // 안쪽을 가리키는 법선 방향
	const x = p.x + nx * s * off, z = p.z + nz * s * off;
	return { x, z, y: terrainHeight(x, z), yaw: Math.atan2(-tx, -tz) };
}

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
let SCATTER = null;
// 숲·돌·풀 배치(고정 시드, 순수). 나무 중 산길 가까이 있는 것은 줄기가 막는다(trunks).
export function scatter() {
	if (SCATTER) return SCATTER;
	const M = MOUNTAIN, trees = [], rocks = [], tufts = [], trunks = [];
	const mk = (kind, r, x, y, z) => ({ x, y, z, kind, s: kind === 'broad' ? 0.85 + r() * 0.7 : 0.75 + r() * 0.75, sy: 0.9 + r() * 0.35, ry: r() * 6.28, lx: (r() - 0.5) * 0.08, lz: (r() - 0.5) * 0.08, hue: r() - 0.5 });
	let r = rng(11);
	for (let n = 0; n < 1400;) { const a = r() * 6.283, rr = 14 + r() * (M.baseR + 40), x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = terrainHeight(x, z); if (y > 68 || nearestTrail(x, z).d < M.trailWidth / 2 + 2.5) continue; trees.push(mk('pine', r, x, y, z)); n++; }
	r = rng(977);
	for (let n = 0; n < 700;) { const a = r() * 6.283, rr = 14 + r() * (M.baseR + 30), x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = terrainHeight(x, z); if (y > 58 || nearestTrail(x, z).d < M.trailWidth / 2 + 3) continue; trees.push(mk('broad', r, x, y, z)); n++; }
	for (const t of trees) { const { p, d } = nearestTrail(t.x, t.z); if (d <= M.zoneWidth + 1 && p.t <= M.wallT + 0.03) { const w = 0.9 * t.s; trunks.push({ cx: t.x, cz: t.z, w, h: 5, d: w, y: t.y }); } }
	r = rng(23);
	for (let i = 0; i < 2600; i++) {
		const t = r(), p = trailPoint(t), p2 = trailPoint(Math.min(1, t + 0.002)), tx = p2.x - p.x, tz = p2.z - p.z, L = Math.hypot(tx, tz) || 1, side = r() < 0.5 ? -1 : 1, nx = -tz / L, nz = tx / L, hw = M.trailWidth / 2;
		if (rocks.length < 1500 && i < 1800) {
			const onTrail = r() < 0.3, off = onTrail ? (r() - 0.5) * hw * 1.7 : hw + (r() - 0.2) * 2.2, x = p.x + nx * off * (onTrail ? 1 : side), z = p.z + nz * off * (onTrail ? 1 : side), big = r() < 0.1, sc = big ? 0.9 + r() * 1.1 : 0.12 + r() * 0.5;
			rocks.push({ x, y: terrainHeight(x, z) + sc * 0.25, z, sx: sc * (1 + r() * 0.5), sy: sc, sz: sc * (1 + r() * 0.5), ex: r() * 3, ey: r() * 6, ez: r() * 3, l: 0.32 + r() * 0.25 });
		}
		for (let k = 0; k < 5; k++) { const off = r() < 0.15 ? (r() - 0.5) * hw * 1.6 : hw + 0.3 + r() * 4.0, x = p.x + nx * off * side + (r() - 0.5) * 0.8, z = p.z + nz * off * side + (r() - 0.5) * 0.8; tufts.push(tuft(r, x, z, 0.7 + r() * 1.1)); }
	}
	for (let i = 0; i < 3600; i++) { const t = r(), p = trailPoint(t), a = r() * 6.28, d = 8 + r() * 34, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (nearestTrail(x, z).d < M.trailWidth / 2 + 0.5) continue; tufts.push(tuft(r, x, z, 0.8 + r())); }
	function tuft(rr, x, z, sc) { // kind: 0 푸른 풀 1 마른 갈색 풀 2 갈대(키 큰 풀) 3 고사리 4 들꽃
		const q = rr(); const kind = q < 0.34 ? 0 : q < 0.62 ? 1 : q < 0.76 ? 2 : q < 0.88 ? 3 : 4;
		return { x, y: terrainHeight(x, z) - 0.03, z, kind, sc, sy: 0.8 + rr() * 0.6, ry: rr() * 6.28, v: rr() };
	}
	SCATTER = { trees, rocks, tufts, trunks };
	return SCATTER;
}

// 지형 맵 정의(충돌·AI에 필요한 것): 스폰, 웨이포인트(산길 위), 줄기 충돌 상자.
// 여정 탐험 지점: { t, off } 산길 위치 또는 { cave: true } 동굴 입구 앞
export function journeySpot(p) { return p.cave ? trailSpot(MOUNTAIN.caveT, 2.5) : trailSpot(p.t, p.off ?? 0); }

// 나무 다리: 비탈(위쪽 from)에서 산길 위를 건너 아래쪽(to) 망루까지. 상판 높이 y, 양 끝 a·b, 방향 yaw.
export function bridgeSite() {
	const B = MOUNTAIN.bridge, a = trailSpot(B.t, B.from), b = trailSpot(B.t, B.to), y = trailSpot(B.t, 0).y + B.lift;
	return { a, b, y, width: B.width, len: Math.hypot(b.x - a.x, b.z - a.z), yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
// 다리 위 한 점(산길 옆 오프셋 off): 서 있을 높이 포함
export function bridgeSpot(off) { const s = trailSpot(MOUNTAIN.bridge.t, off); return { x: s.x, z: s.z, y: bridgeSite().y }; }
// 다리 상판 충돌: 축 정렬 상자만 쓰므로 짧은 토막으로 나눈다(총알이 상판에 막히고, 위의 사람은 엄폐된다)
export function bridgeBoxes() {
	const S = bridgeSite(), n = Math.ceil(S.len / 1.6), out = [];
	for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = S.a.x + (S.b.x - S.a.x) * k, z = S.a.z + (S.b.z - S.a.z) * k; out.push({ cx: x, cz: z, w: 1.9, d: 1.9, y: S.y - 0.35, h: 0.35 }); }
	return out;
}

// 연구소 충돌 상자
export function labBox() { const L = MOUNTAIN.lab; return { cx: 0, cz: 0, w: L.hx * 2, h: L.h, d: L.hz * 2, y: MOUNTAIN.peak }; }

export function mountainMapData() {
	const spawns = [], pts = [0.014, 0.02, 0.026, 0.008, 0.016, 0.024].map(t => trailSpot(t, 0));
	// 플레이어(남쪽 3번) 는 입구 쪽에서 산길 위쪽(정상 방향)을 보고 시작. 나머지는 같은 구간의 예비 스폰.
	for (const s of pts) spawns.push({ x: s.x, z: s.z, yaw: s.yaw });
	const waypoints = []; for (let t = 0.02; t <= MOUNTAIN.botT; t += 0.008) { const s = trailSpot(t, 0); waypoints.push({ x: s.x, z: s.z }); }
	return { spawns, waypoints, trunks: [...scatter().trunks, labBox()], bridge: bridgeBoxes() };
}
