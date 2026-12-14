// 맵 데이터: 좌우(z) 대칭 아레나. 박스 리스트 + 스폰 + 웨이포인트.
import { makeBox, overlapsAny } from './collision.js';
import { terrainHeight, inPlayZone, mountainMapData } from './mountain.js';

const HX = 20, HZ = 28, WALL_H = 9;

function mirror(list) {
	const out = [];
	for (const e of list) {
		out.push(e);
		out.push({ ...e, cz: -e.cz });
	}
	return out;
}
const B = (cx, cz, w, h, d, y = 0, kind = 'crate', trim = false) => ({ cx, cz, w, h, d, y, kind, trim });

function stairs(cx, towerEdgeZ, steps, width, stepH = 0.6, stepD = 1.2) {
	const out = [];
	for (let k = 1; k <= steps; k++) {
		const z = towerEdgeZ - stepD / 2 - (steps - k) * stepD;
		out.push(B(cx, z, width, stepH * k, stepD, 0, 'step'));
	}
	return out;
}

const DEFS = {
	foundry: {
		name: 'FOUNDRY', theme: { sky: [0x1b1f2e, 0xe0833d, 0xffc890], fog: 0x6b4a3a, fogDensity: 0.012, sun: 0xffc08a, sunPos: [-18, 22, -12],
			sunPower: 2.6, hemi: [0xffd9b0, 0x2a2018, 0.55], accent: 0xff8a3d, floor: 'tile', wall: 'metal', crate: 'metal', env: 0.9 },
		half: [B(-10, -18, 4, 1.2, 4, 0, 'crate', true), B(10, -18, 4, 1.2, 4, 0, 'crate', true), B(0, -12, 2, 4, 2, 0, 'pillar', true),
			B(-6, -7, 8, 1.2, 1, 0, 'barrier', true), B(8, -5, 6, 2.4, 1, 0, 'barrier', true), B(-14, -6, 5, 1.0, 8, 0, 'crate'),
			B(14, -12, 3, 2.4, 3, 0, 'crate', true), B(-16, -22, 3, 2.4, 3, 0, 'crate')],
		center: [B(0, 0, 6, 1.2, 6, 0, 'crate', true)],
	},
	skyline: {
		name: 'SKYLINE', theme: { sky: [0x6aa9ff, 0xbfe0ff, 0xffffff], fog: 0xa8cdf0, fogDensity: 0.008, sun: 0xfff4e0, sunPos: [14, 30, 10],
			sunPower: 3.4, hemi: [0xcfe6ff, 0x405060, 0.8], accent: 0x40d0ff, floor: 'concrete', wall: 'concrete', crate: 'metal', env: 1.1 },
		half: [...stairs(0, -4, 4, 6), B(-13, -14, 6, 1.8, 6, 0, 'crate', true), B(13, -14, 6, 1.8, 6, 0, 'crate', true),
			B(-6, -20, 2, 4, 2, 0, 'pillar', true), B(6, -20, 2, 4, 2, 0, 'pillar', true), B(-14, -4, 4, 1.2, 2, 0, 'barrier'), B(14, -4, 4, 1.2, 2, 0, 'barrier')],
		center: [B(0, 0, 8, 2.4, 8, 0, 'platform', true)],
	},
	harbor: {
		name: 'HARBOR', theme: { sky: [0x0b1a2e, 0x2d6a8f, 0xffd6a0], fog: 0x35607a, fogDensity: 0.011, sun: 0xffd0a0, sunPos: [20, 14, -16],
			sunPower: 2.4, hemi: [0x9fd0ff, 0x1a2430, 0.7], accent: 0x30e0c0, floor: 'concrete', wall: 'metal', crate: 'metal', env: 1.0 },
		// 컨테이너 골목: 긴 컨테이너 사이로 좁은 길, 가운데는 트인 부두, 크레인 기둥이 시선을 끊는다
		half: [B(-12, -11, 12, 2.6, 3, 0, 'crate', true), B(12, -11, 12, 2.6, 3, 0, 'crate', true), B(-15, -19, 3, 2.6, 10, 0, 'crate', true), B(15, -19, 3, 2.6, 10, 0, 'crate', true),
			B(0, -15, 4, 1.2, 2, 0, 'barrier', true), B(-5, -6, 2, 5, 2, 0, 'pillar', true), B(5, -6, 2, 5, 2, 0, 'pillar', true), B(-6, -22, 5, 1.2, 1.5, 0, 'barrier', true), B(6, -22, 5, 1.2, 1.5, 0, 'barrier', true)],
		center: [B(0, 0, 5, 1.2, 5, 0, 'crate', true), B(-12, 0, 2, 2.6, 6, 0, 'crate', true), B(12, 0, 2, 2.6, 6, 0, 'crate', true)],
	},
	// 겨울 맵(눈싸움 전용): 하얀 눈밭. 종류별 색(tints)으로 눈더미·얼음벽·소나무를 표현한다.
	sled: {
		name: '썰매장', theme: { sky: [0x9cc8f0, 0xdcecff, 0xffffff], fog: 0xdbe8f5, fogDensity: 0.012, sun: 0xfff6e8, sunPos: [10, 26, -14],
			sunPower: 2.6, hemi: [0xe8f4ff, 0x9ab0c8, 1.1], accent: 0x7ad8ff, floor: 'snow', wall: 'snow', crate: 'snow', env: 1.2, scenery: 'sled',
			floorTint: 0xf4f9ff, tints: { crate: 0xe4f0ff, barrier: 0xc9e4ff, pillar: 0x2f7a46, step: 0xf2f8ff, platform: 0xdbeaff, wall: 0xb8cde0 } },
		// 가운데 언덕(썰매 슬로프)을 눈벽 요새와 소나무가 둘러싼다
		half: [...stairs(0, -5, 3, 8), B(-12, -11, 6, 1.4, 2, 0, 'barrier'), B(12, -11, 6, 1.4, 2, 0, 'barrier'), B(-6, -17, 2.4, 3.2, 2.4, 0, 'pillar'), B(6, -17, 2.4, 3.2, 2.4, 0, 'pillar'),
			B(-15, -17, 4, 1.2, 4, 0, 'crate'), B(15, -17, 4, 1.2, 4, 0, 'crate'), B(0, -20, 7, 1.0, 1.5, 0, 'barrier'), B(-14, -6, 2.4, 3.2, 2.4, 0, 'pillar'), B(14, -6, 2.4, 3.2, 2.4, 0, 'pillar')],
		center: [B(0, 0, 4, 1.2, 4, 0, 'crate'), B(-9, 0, 3, 1.4, 6, 0, 'barrier'), B(9, 0, 3, 1.4, 6, 0, 'barrier')],
	},
	ski: {
		name: '스키장', theme: { sky: [0x5a9be0, 0xa8d4ff, 0xf4faff], fog: 0xc8def0, fogDensity: 0.01, sun: 0xffffff, sunPos: [-18, 30, 12],
			sunPower: 3.0, hemi: [0xdbeeff, 0x8aa4c0, 1.0], accent: 0xff5a6a, floor: 'snow', wall: 'snow', crate: 'snow', env: 1.2, scenery: 'ski',
			floorTint: 0xeef6ff, tints: { crate: 0xe8f2ff, barrier: 0xffc0c8, pillar: 0x5a6a80, step: 0xf4f9ff, platform: 0xa8754a, wall: 0xa8bcd0 } },
		// 가운데 스키 롯지(목재색 지붕), 리프트 기둥, 양옆 눈 둔덕(모글)
		half: [B(-12, -8, 5, 1.0, 5, 0, 'crate'), B(12, -8, 5, 1.0, 5, 0, 'crate'), B(-7, -14, 1.6, 5, 1.6, 0, 'pillar'), B(7, -14, 1.6, 5, 1.6, 0, 'pillar'),
			B(0, -17, 8, 1.6, 2.5, 0, 'barrier'), B(-14, -17, 4, 2.4, 4, 0, 'crate'), B(14, -17, 4, 2.4, 4, 0, 'crate'), B(-5, -5, 3, 1.0, 3, 0, 'crate'), B(5, -5, 3, 1.0, 3, 0, 'crate')],
		center: [B(0, 0, 9, 2.4, 6, 0, 'platform')],
	},
	// 스토리 전용: 산 입구(바위·소나무·흙길). 산봉우리와 숲은 engine/arena.js가 외벽 밖에 그린다.
	mountain: {
		name: '산 입구', theme: { sky: [0x4a78b8, 0xa9c8e0, 0xf3e6d0], fog: 0xb4c4cc, fogDensity: 0.0075, sun: 0xffe2b8, sunPos: [-16, 20, -18],
			sunPower: 2.8, hemi: [0xcfe0f0, 0x4a5a40, 0.95], accent: 0x8fd060, floor: 'concrete', wall: 'concrete', crate: 'concrete', env: 1.0, scenery: 'mountain',
			floorTint: 0x8a7a62, tints: { crate: 0x6e6a62, barrier: 0x8a6a48, pillar: 0x2f5a30, step: 0x7a7468, platform: 0x5c5850, wall: 0x6a665c } },
		// 100m 산(core/mountain.js): 지형 높이 함수 + 입구~동굴 앞 산길 영역. 박스 충돌 대신 지형 충돌을 쓴다(buildTerrainMap).
		terrain: true, half: [], center: [],
	},
	// 스토리 전용: 어두운 동굴. 천장·종유석·횃불 빛은 engine/arena.js(scenery 'cave')가 만든다.
	cave: {
		name: '동굴', theme: { sky: [0x06070a, 0x0c0e14, 0x14161c], fog: 0x1a1a24, fogDensity: 0.009, sun: 0xa8b8e0, sunPos: [0, 30, 0],
			sunPower: 2.4, hemi: [0x9aa6c8, 0x4a3e34, 1.8], accent: 0xff8a3a, floor: 'concrete', wall: 'concrete', crate: 'concrete', env: 0.8, scenery: 'cave',
			floorTint: 0x4a4038, tints: { crate: 0x5a5148, barrier: 0x6a5a44, pillar: 0x6a6258, step: 0x5a5148, platform: 0x4a4440, wall: 0x3a342e } },
		// 박스 벽·기둥 없이 둥근 천연 동굴(CAVE). 경계는 투명 영역(caveZone), 모습은 engine/arena.js가 만든다.
		cave: true, half: [], center: [],
	},
	// 연구소(스토리 전용): 어둑한 녹슨 주조 공장 — 철제 통로(난간)·계단·천장 크레인에 매달린 도가니. 모습은 engine/arena.js addLab.
	lab: {
		name: 'LAB', theme: { sky: [0x0a0806, 0x1a1410, 0x2a1e16], fog: 0x1a120c, fogDensity: 0.016, sun: 0xffb070, sunPos: [-10, 26, -6],
			sunPower: 1.5, hemi: [0xffc890, 0x2a1c14, 0.85], accent: 0xff8a3d, floor: 'tile', wall: 'metal', crate: 'metal', env: 0.6, scenery: 'lab' },
		half: [B(0, -14, 18, 0.3, 3, 2.6, 'catwalk'), ...stairs(-7, -15.5, 4, 2.4, 0.65, 1.2), B(-8.6, -14, 0.4, 2.6, 0.4, 0, 'pillar'), B(8.6, -14, 0.4, 2.6, 0.4, 0, 'pillar'),
			B(-12, -6, 4, 1.4, 3, 0, 'crate', true), B(12, -6, 4, 1.4, 3, 0, 'crate', true), B(-5, -7, 3, 2.2, 3, 0, 'crate'), B(6, -22, 3, 2.4, 3, 0, 'crate'), B(-14, -22, 2, 3.5, 2, 0, 'pillar'), B(14, -22, 2, 3.5, 2, 0, 'pillar')],
		center: [B(0, 0, 5, 1.2, 5, 0, 'crate', true)],
	},
	vault: {
		name: 'NEON VAULT', theme: { sky: [0x05030c, 0x1a0b33, 0x3a1466], fog: 0x1a0c33, fogDensity: 0.012, sun: 0xb8a0ff, sunPos: [0, 26, 8],
			sunPower: 1.9, hemi: [0x8a6cff, 0x1a1030, 1.3], accent: 0xc050ff, floor: 'tile', wall: 'metal', crate: 'metal', env: 1.0 },
		half: [B(-7, -14, 1, 3, 14, 0, 'wall', true), B(7, -14, 1, 3, 14, 0, 'wall', true), B(0, -18, 3, 1.2, 3, 0, 'crate', true),
			B(-14, -8, 4, 1.2, 4, 0, 'crate', true), B(14, -8, 4, 1.2, 4, 0, 'crate', true), B(0, -6, 2, 2.4, 2, 0, 'pillar', true),
			B(-12, -22, 2, 3, 2, 0, 'pillar', true), B(12, -22, 2, 3, 2, 0, 'pillar', true)],
		center: [B(0, 0, 3, 2.4, 3, 0, 'pillar', true)],
	},
};

export const MAP_IDS = Object.keys(DEFS);
export const SNOW_MAP_IDS = ['sled', 'ski']; // 눈싸움 모드 전용 맵
export const STORY_MAP_IDS = ['mountain', 'cave', 'lab']; // 스토리 전용 맵
export const QUICK_MAP_IDS = MAP_IDS.filter(id => !SNOW_MAP_IDS.includes(id) && !STORY_MAP_IDS.includes(id)); // 일반 대전(퀵매치·랭크·친선)에서 쓰는 맵

function assemble(id, name, theme, props, spawns, extra = {}, dim = { hx: HX, hz: HZ }) {
	const HX = dim.hx, HZ = dim.hz;
	const bounds = [
		{ cx: 0, cz: -HZ - 0.5, w: HX * 2 + 2, h: WALL_H, d: 1, y: 0, kind: 'wall' },
		{ cx: 0, cz: HZ + 0.5, w: HX * 2 + 2, h: WALL_H, d: 1, y: 0, kind: 'wall' },
		{ cx: -HX - 0.5, cz: 0, w: 1, h: WALL_H, d: HZ * 2, y: 0, kind: 'wall' },
		{ cx: HX + 0.5, cz: 0, w: 1, h: WALL_H, d: HZ * 2, y: 0, kind: 'wall' },
	];
	const floor = { minX: -HX - 2, maxX: HX + 2, minY: -1, maxY: 0, minZ: -HZ - 2, maxZ: HZ + 2 };
	const solids = [...props, ...bounds].map(e => ({ ...makeBox(e.cx, e.cz, e.w, e.h, e.d, e.y), kind: e.kind, trim: !!e.trim }));
	const colliders = [floor, ...solids];
	const waypoints = [];
	for (let x = -HX + 2; x <= HX - 2; x += 3)
		for (let z = -HZ + 2; z <= HZ - 2; z += 3)
			if (!overlapsAny({ x, y: 0, z }, 0.7, 1.8, solids)) waypoints.push({ x, z });
	return { id, name, theme, hx: HX, hz: HZ, colliders, solids, spawns, waypoints, ...extra };
}

// 지형 맵: 충돌 배열에 terrain(x,z)·zone(x,z) 함수를 붙인다(core/collision.js가 읽는다). 박스는 산길 가까운 나무 줄기뿐.
function buildTerrainMap(id, def) {
	const d = mountainMapData();
	const solids = [...d.trunks.map(e => ({ ...makeBox(e.cx, e.cz, e.w, 6, e.d, e.y - 1), kind: 'trunk', trim: false })), ...d.bridge.map(e => ({ ...makeBox(e.cx, e.cz, e.w, e.h, e.d, e.y), kind: 'bridge', trim: false }))];
	const colliders = [...solids];
	for (const a of [colliders, solids]) { a.terrain = terrainHeight; a.zone = inPlayZone; }
	return { id, name: def.name, theme: def.theme, hx: 160, hz: 160, colliders, solids, spawns: d.spawns, waypoints: d.waypoints, terrain: true };
}

// 동굴: 바닥은 둥근 사각형(초타원 |x/ax|^4 + |z/az|^4 ≤ 1), 천장은 같은 모양의 돔(높이 roof).
export const CAVE = { ax: 30, az: 36, roof: 24, shell: 2.5 };
const sup = (x, z, ax, az) => (x / ax) ** 4 + (z / az) ** 4;
export const caveZone = (x, z) => sup(x, z, CAVE.ax, CAVE.az) <= 1;
// 천장 높이(벽 쪽으로 갈수록 낮아져 바닥과 이어진다)
export function caveRoof(x, z) { const A = CAVE.ax + CAVE.shell, B = CAVE.az + CAVE.shell, s = sup(x, z, A, B); return s >= 1 ? 0 : CAVE.roof * (1 - s) ** 0.25; }
function buildCaveMap(id, def) {
	const { ax, az } = CAVE, floor = { minX: -ax - 4, maxX: ax + 4, minY: -1, maxY: 0, minZ: -az - 4, maxZ: az + 4 };
	const solids = [], colliders = [floor];
	for (const a of [colliders, solids]) a.zone = caveZone;
	const spawns = [{ x: 0, z: -24 }, { x: -14, z: -23 }, { x: 14, z: -23 }, { x: 0, z: 24 }, { x: -14, z: 23 }, { x: 14, z: 23 }], waypoints = [];
	for (let x = -ax + 2; x <= ax - 2; x += 3) for (let z = -az + 2; z <= az - 2; z += 3) if (sup(x, z, ax - 1.5, az - 1.5) <= 1) waypoints.push({ x, z });
	return { id, name: def.name, theme: def.theme, hx: ax, hz: az, colliders, solids, spawns, waypoints, cave: true };
}

export function buildMap(id) {
	const def = DEFS[id];
	if (!def) throw new Error('unknown map ' + id);
	if (def.terrain) return buildTerrainMap(id, def);
	if (def.cave) return buildCaveMap(id, def);
	const props = [...mirror(def.half), ...def.center];
	const spawns = [{ x: 0, z: -24 }, { x: -14, z: -23 }, { x: 14, z: -23 }, { x: 0, z: 24 }, { x: -14, z: 23 }, { x: 14, z: 23 }];
	return assemble(id, def.name, def.theme, props, spawns);
}

// 로비: 남쪽 광장(스폰) + 북쪽 사격장. 퀵매치 맵 목록(MAP_IDS)에는 포함되지 않는다.
const LOBBY_THEME = { sky: [0x05030c, 0x1a0b33, 0x3a1466], fog: 0x2a3050, fogDensity: 0.007, sun: 0xeaf2ff, sunPos: [0, 26, 8],
	sunPower: 1.9, hemi: [0xdde8ff, 0x5a6a90, 1.0], accent: 0x40d0ff, floor: 'snow', floorTint: 0xf4f9ff, wall: 'metal', crate: 'metal', env: 1.0 }; // 바닥은 광장·사격장 홀 전부 눈
// 로비 크기: 광장은 x ±20 구역, 사격장은 게이트를 지나 x ±40까지 넓어진다.
const LOBBY_DIM = { hx: 40, hz: 48 };
// 겨울 트리와 선물 더미: 트리는 통과할 수 없고(보이지 않는 충돌 상자), 선물 하나(gift)에 다가가 열면 스킨 케이스 1개(계정당 1회).
export const TREE = { x: 0, z: 6, solid: 3.2, height: 9.5 };
export const GIFTS = [[-2.6, 8.4, 1.1, 0xd8202e, 0xffd24a], [2.8, 8.2, 0.9, 0x2a7ad8, 0xffffff], [-1.2, 9.2, 0.8, 0x2fb85a, 0xd8202e], [1.6, 9.0, 1.3, 0xb04ad8, 0xffd24a], [3.8, 9.6, 0.7, 0xffd24a, 0xd8202e], [-3.9, 9.4, 0.75, 0xff7ad0, 0xffffff]];
export const SECRET_GIFT = 4; // GIFTS 중 케이스가 들어 있는 선물

export function buildLobby({ winter = false } = {}) {
	const props = [
		// 광장 칸막이(사격장 홀과 분리) + 남쪽 끝 벽
		B(-20.5, 22, 1, WALL_H, 52, 0, 'wall', true), B(20.5, 22, 1, WALL_H, 52, 0, 'wall', true), B(0, 28.5, 42, WALL_H, 1, 0, 'wall', true),
		// 사격장 게이트: 가운데 12m가 열려 있고 위에 간판
		B(-13, -4, 14, WALL_H, 1, 0, 'wall', true), B(13, -4, 14, WALL_H, 1, 0, 'wall', true), B(0, -4, 12, 3, 1, 6, 'wall', true),
		// 사격선(낮은 차단벽, 가운데는 열려 있음)
		B(-24, -9, 22, 1.1, 1, 0, 'barrier', true), B(24, -9, 22, 1.1, 1, 0, 'barrier', true),
		B(0, 6, 7, 0.35, 7, 0, 'platform', true), // 중앙 단상
		B(-13, 14, 3, 2.4, 3, 0, 'pillar', true), B(13, 14, 3, 2.4, 3, 0, 'pillar', true),
		B(-14, 22, 4, 1.2, 3, 0, 'crate', true), B(14, 22, 4, 1.2, 3, 0, 'crate', true),
	];
	const board = (x, z) => ({ x, z, move: 0, speed: 0, kind: 'board', scale: 1.8, hitPad: 0.45 }); // 큼직한 과녁(보이는 크기와 판정이 함께 커짐)
	const range = {
		counterZ: -4, hall: { minX: -40, maxX: 40 },
		// kind 'board' = 과녁(둥근 표적), 그 외는 사람 모양 표적. move: 좌우 왕복 폭(m), speed: 속도
		targets: [
			board(-12, -16), board(0, -16), board(12, -16), // 12m
			board(-26, -24), board(-9, -24), board(9, -24), board(26, -24), // 20m
			board(-32, -34), board(-12, -34), board(12, -34), board(32, -34), // 30m
			board(-22, -44), board(0, -44), board(22, -44), // 40m (저격용)
			{ x: -6, z: -20, move: 10, speed: 0.7 }, { x: 8, z: -29, move: 14, speed: 0.9 }, { x: -2, z: -38, move: 16, speed: 0.6 },
		],
		respawn: 2.5, color: 0xff6a8a,
	};
	const signs = [
		{ text: 'SHOOTING RANGE', color: '#5ad8ff', x: 0, y: 7.6, z: -3.4, ry: 0, w: 11, h: 2.0 },
		{ text: 'ALL WEAPONS FREE', color: '#ffd060', x: 0, y: 6.6, z: -47.3, ry: 0, w: 16, h: 2.4 },
		{ text: 'DUELS', color: '#ff6aa8', x: -19.3, y: 4.6, z: 4, ry: Math.PI / 2, w: 8, h: 2.4 },
		{ text: 'WEAPONS', color: '#b070ff', x: 19.3, y: 4.6, z: 4, ry: -Math.PI / 2, w: 8, h: 2.4 },
		{ text: 'CLKKY FOEVER', color: '#ff7ad0', x: -19.3, y: 4.6, z: 18, ry: Math.PI / 2, w: 10, h: 2.4 },
		{ text: 'CLKKY FOEVER', color: '#ff7ad0', x: 19.3, y: 4.6, z: 18, ry: -Math.PI / 2, w: 10, h: 2.4 },
		{ text: 'SHOTTER', color: '#ffffff', x: 0, y: 6.4, z: 27.3, ry: Math.PI, w: 12, h: 2.4 },
	];
	const m = assemble('lobby', 'LOBBY', LOBBY_THEME, props, [{ x: 0, z: 16 }], { range, signs }, LOBBY_DIM);
	m.waypoints = []; m.gift = winter ? { x: GIFTS[SECRET_GIFT][0], z: GIFTS[SECRET_GIFT][1] } : null;
	if (winter) m.colliders.push({ ...makeBox(TREE.x, TREE.z, TREE.solid, TREE.height, TREE.solid, 0) });
	return m;
}
