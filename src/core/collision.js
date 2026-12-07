// 순수 충돌 함수: AABB 박스 월드, 원통(축 정렬 상자)으로 근사한 캐릭터.
export const BODY = { radius: 0.35, height: 1.8, eye: 1.62, stepHeight: 0.65 };
const EPS = 1e-4;

export function makeBox(cx, cz, w, h, d, y = 0) {
	return { minX: cx - w / 2, maxX: cx + w / 2, minY: y, maxY: y + h, minZ: cz - d / 2, maxZ: cz + d / 2 };
}

function overlaps(p, r, h, b) {
	return p.x + r > b.minX + EPS && p.x - r < b.maxX - EPS &&
		p.z + r > b.minZ + EPS && p.z - r < b.maxZ - EPS &&
		p.y + h > b.minY + EPS && p.y < b.maxY - EPS;
}

export function overlapsAny(p, r, h, boxes) {
	for (const b of boxes) if (overlaps(p, r, h, b)) return true;
	return false;
}

// body: { pos:{x,y,z}, vel:{x,y,z}, onGround, height }
export function moveBody(body, dt, boxes, radius = BODY.radius) {
	const p = body.pos, v = body.vel, h = body.height ?? BODY.height;
	body.hitWall = false;
	// 수직
	p.y += v.y * dt;
	body.onGround = false;
	for (const b of boxes) {
		if (!overlaps(p, radius, h, b)) continue;
		if (v.y <= 0) { p.y = b.maxY; v.y = 0; body.onGround = true; }
		else { p.y = b.minY - h - EPS; v.y = 0; }
	}
	// 지형(boxes.terrain(x,z) → 지면 높이): 발이 지면 아래면 올려놓고, 내리막에서는 지면에 붙는다.
	const T = boxes.terrain, Z = boxes.zone;
	if (T) { const gy = T(p.x, p.z); if (p.y < gy || (v.y <= 0 && p.y - gy < 0.16)) { p.y = gy; if (v.y < 0) v.y = 0; body.onGround = true; } }
	// 수평 (축별)
	for (const axis of ['x', 'z']) {
		const delta = v[axis] * dt;
		if (delta === 0) continue;
		p[axis] += delta;
		// 영역 제한(boxes.zone(x,z) → 갈 수 있는가): 투명 벽. 지형이 너무 가파르면(약 50° 이상) 막힌다.
		if (Z && !Z(p.x, p.z)) { p[axis] -= delta; v[axis] = 0; body.hitWall = true; continue; }
		if (T && T(p.x, p.z) - p.y > Math.abs(delta) * 1.2 + 0.3) { p[axis] -= delta; v[axis] = 0; body.hitWall = true; continue; }
		for (const b of boxes) {
			if (!overlaps(p, radius, h, b)) continue;
			const rise = b.maxY - p.y;
			if (body.onGround && rise <= BODY.stepHeight && rise > 0) {
				const test = { x: p.x, y: b.maxY + EPS, z: p.z };
				if (!overlapsAny(test, radius, h, boxes)) { p.y = b.maxY; continue; }
			}
			const lo = axis === 'x' ? b.minX : b.minZ;
			const hi = axis === 'x' ? b.maxX : b.maxZ;
			p[axis] = delta > 0 ? lo - radius - EPS : hi + radius + EPS;
			v[axis] = 0;
			body.hitWall = true;
		}
	}
	return body;
}

// 광선 vs AABB (slab). 맞으면 거리 t, 아니면 null.
export function rayBox(o, d, b, maxT = Infinity) {
	let t0 = 0, t1 = maxT;
	const axes = [['x', 'minX', 'maxX'], ['y', 'minY', 'maxY'], ['z', 'minZ', 'maxZ']];
	for (const [a, lo, hi] of axes) {
		if (Math.abs(d[a]) < 1e-9) {
			if (o[a] < b[lo] || o[a] > b[hi]) return null;
		} else {
			let ta = (b[lo] - o[a]) / d[a], tb = (b[hi] - o[a]) / d[a];
			if (ta > tb) [ta, tb] = [tb, ta];
			t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
			if (t0 > t1) return null;
		}
	}
	return t0;
}

// 광선 vs 지형(boxes.terrain): 일정 간격으로 걸어가며 지면 아래로 내려가는 지점을 찾고 이분 탐색으로 다듬는다.
function rayTerrain(o, d, T, maxT) {
	const lim = Math.min(maxT, 400), below = t => o.y + d.y * t < T(o.x + d.x * t, o.z + d.z * t);
	if (below(0)) return null; // 이미 땅속이면 무시
	let t = 0, prev = 0;
	while (t < lim) {
		t = Math.min(lim, t + (t < 40 ? 0.5 : 2));
		if (below(t)) { let lo = prev, hi = t; for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (below(m)) hi = m; else lo = m; } return hi; }
		prev = t;
	}
	return null;
}

export function rayBoxes(o, d, boxes, maxT = Infinity) {
	let best = null;
	for (const b of boxes) {
		const t = rayBox(o, d, b, best ?? maxT);
		if (t !== null && (best === null || t < best)) best = t;
	}
	if (boxes.terrain) { const t = rayTerrain(o, d, boxes.terrain, best ?? maxT); if (t !== null && (best === null || t < best)) best = t; }
	return best;
}

// 캐릭터 히트박스: 머리/몸통
export function hitboxes(pos, height = BODY.height, pad = 0) {
	const headH = 0.35, r = BODY.radius, hp = pad / 2;
	return {
		body: { minX: pos.x - r - pad, maxX: pos.x + r + pad, minY: pos.y - pad, maxY: pos.y + height - headH, minZ: pos.z - r - pad, maxZ: pos.z + r + pad },
		head: { minX: pos.x - 0.22 - hp, maxX: pos.x + 0.22 + hp, minY: pos.y + height - headH, maxY: pos.y + height + hp, minZ: pos.z - 0.22 - hp, maxZ: pos.z + 0.22 + hp },
	};
}

export function hasLineOfSight(a, b, boxes) {
	const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
	const len = Math.hypot(d.x, d.y, d.z);
	if (len < 1e-6) return true;
	d.x /= len; d.y /= len; d.z /= len;
	const t = rayBoxes(a, d, boxes, len);
	return t === null || t >= len - 0.01;
}

// 가장 가까운 박스와 거리, 맞은 면 법선까지 반환
export function rayBoxesHit(o, d, boxes, maxT = Infinity) {
	let best = null, hitBox = null;
	for (const b of boxes) {
		const t = rayBox(o, d, b, best ?? maxT);
		if (t !== null && (best === null || t < best)) { best = t; hitBox = b; }
	}
	if (boxes.terrain) { const t = rayTerrain(o, d, boxes.terrain, best ?? maxT); if (t !== null && (best === null || t < best)) { best = t; hitBox = null; } }
	if (best === null) return null;
	const p = { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best };
	if (hitBox === null) return { t: best, box: { kind: 'terrain' }, point: p, normal: { x: 0, y: 1, z: 0 } };
	const faces = [
		[Math.abs(p.x - hitBox.minX), -1, 0, 0], [Math.abs(p.x - hitBox.maxX), 1, 0, 0],
		[Math.abs(p.y - hitBox.minY), 0, -1, 0], [Math.abs(p.y - hitBox.maxY), 0, 1, 0],
		[Math.abs(p.z - hitBox.minZ), 0, 0, -1], [Math.abs(p.z - hitBox.maxZ), 0, 0, 1],
	];
	faces.sort((a, b) => a[0] - b[0]);
	return { t: best, box: hitBox, point: p, normal: { x: faces[0][1], y: faces[0][2], z: faces[0][3] } };
}
