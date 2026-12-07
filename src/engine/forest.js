import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 숲 LOD: 가까운 나무는 사실적인 소나무(여러 층 가지·울퉁불퉁한 잎·껍질 줄기), 먼 나무는 단순 원뿔 2단.
// 나무 데이터(위치·크기)는 고정, update(camPos)가 거리에 따라 인스턴스를 근/원거리 메시로 나눠 담는다(0.25초마다 호출하면 충분).
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function paint(geo, top, bot, jitter = 0) { // 높이에 따라 아래(어두움)→위(밝음) 정점 색
	const p = geo.attributes.position; geo.computeBoundingBox(); const { min, max } = geo.boundingBox, c = new THREE.Color(), col = new Float32Array(p.count * 3);
	for (let i = 0; i < p.count; i++) { const k = (p.getY(i) - min.y) / (max.y - min.y || 1); c.copy(bot).lerp(top, k); if (jitter) c.offsetHSL(0, 0, (rnd() - 0.5) * jitter); col.set([c.r, c.g, c.b], i * 3); }
	geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}

function realisticPine() {
	const parts = [];
	const trunk = new THREE.CylinderGeometry(0.16, 0.42, 9, 8, 4); trunk.translate(0, 4.5, 0);
	const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) { const a = Math.atan2(tp.getZ(i), tp.getX(i)), r = Math.hypot(tp.getX(i), tp.getZ(i)); const w = 1 + Math.sin(a * 5 + tp.getY(i) * 2) * 0.12; tp.setX(i, Math.cos(a) * r * w); tp.setZ(i, Math.sin(a) * r * w); }
	parts.push(paint(trunk, new THREE.Color(0x4a3524), new THREE.Color(0x2a1d14), 0.06));
	const tiers = 9;
	for (let t = 0; t < tiers; t++) {
		const k = t / (tiers - 1), R = 3.1 * (1 - k * 0.82) + 0.35, Hh = 2.6 - k * 0.8, y = 2.4 + k * 8.2;
		const cone = new THREE.ConeGeometry(R, Hh, 11, 2, true); cone.translate(0, y + Hh / 2, 0);
		const cp = cone.attributes.position; // 가지 끝이 처지고 들쭉날쭉하게
		for (let i = 0; i < cp.count; i++) { const dy = (cp.getY(i) - y) / Hh, ring = 1 - dy; const a = Math.atan2(cp.getZ(i), cp.getX(i)); const j = 1 + (Math.sin(a * 7 + t * 2.1) * 0.16 + (rnd() - 0.5) * 0.18) * ring; cp.setX(i, cp.getX(i) * j); cp.setZ(i, cp.getZ(i) * j); cp.setY(i, cp.getY(i) - ring * ring * 0.45); }
		cone.rotateY(rnd() * 6.28);
		parts.push(paint(cone, new THREE.Color(0x3f7a3c), new THREE.Color(0x14301a), 0.1));
	}
	const g = mergeGeometries(parts.map(p => p.toNonIndexed())); g.computeVertexNormals(); return g;
}
function simplePine() {
	const a = new THREE.CylinderGeometry(0.25, 0.35, 2.4, 5); a.translate(0, 1.2, 0);
	const b = new THREE.ConeGeometry(2.6, 6, 6); b.translate(0, 5, 0), c2(b);
	const c = new THREE.ConeGeometry(1.8, 5, 6); c.translate(0, 8.4, 0);
	function c2() {}
	return mergeGeometries([paint(a, new THREE.Color(0x4a3626), new THREE.Color(0x3a2a1c)).toNonIndexed(), paint(b, new THREE.Color(0x356b34), new THREE.Color(0x1f4224)).toNonIndexed(), paint(c, new THREE.Color(0x3a7438), new THREE.Color(0x24502a)).toNonIndexed()]);
}

export function createForest(scene, trees, nearDist = 75) {
	const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide });
	const near = new THREE.InstancedMesh(realisticPine(), mat, trees.length), far = new THREE.InstancedMesh(simplePine(), mat, trees.length);
	near.castShadow = far.castShadow = true; near.frustumCulled = far.frustumCulled = false; scene.add(near, far);
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), tint = new THREE.Color();
	const d2 = nearDist * nearDist;
	function update(cam) {
		let nn = 0, nf = 0;
		for (const t of trees) {
			e.set(t.lx, t.ry, t.lz); q.setFromEuler(e); v.set(t.x, t.y - 0.15, t.z); s.set(t.s, t.s * t.sy, t.s); m.compose(v, q, s);
			const dx = t.x - cam.x, dz = t.z - cam.z, isNear = dx * dx + dz * dz < d2;
			tint.setHSL(0.30 + t.hue * 0.05, 0.45, 0.5 + t.hue * 0.18);
			if (isNear) { near.setMatrixAt(nn, m); near.setColorAt(nn++, tint); } else { far.setMatrixAt(nf, m); far.setColorAt(nf++, tint); }
		}
		near.count = nn; far.count = nf; near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true;
		if (near.instanceColor) near.instanceColor.needsUpdate = true; if (far.instanceColor) far.instanceColor.needsUpdate = true;
		return { near: nn, far: nf };
	}
	return { update, near, far };
}

export function makeTrees(count, place) { // place() → {x,y,z} 또는 null
	const out = [];
	while (out.length < count) { const p = place(rnd); if (!p) continue; out.push({ ...p, s: 0.75 + rnd() * 0.75, sy: 0.9 + rnd() * 0.35, ry: rnd() * 6.28, lx: (rnd() - 0.5) * 0.08, lz: (rnd() - 0.5) * 0.08, hue: rnd() - 0.5 }); }
	return out;
}

// 풀 덤불(가는 칼날 여러 장)과 다양한 돌. 둘 다 인스턴스 하나로 그린다.
export function grassGeometry() {
	const parts = [];
	for (let i = 0; i < 9; i++) {
		const a = rnd() * 6.28, h = 0.35 + rnd() * 0.55, w = 0.07 + rnd() * 0.05, lean = 0.12 + rnd() * 0.25, ox = (rnd() - 0.5) * 0.35, oz = (rnd() - 0.5) * 0.35;
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w, 0, 0, w, 0, 0, lean * 0.5, h, 0]), 3)); g.setIndex([0, 1, 2]);
		g.rotateY(a); g.translate(ox, 0, oz); parts.push(paint(g, new THREE.Color(0xa9c25a), new THREE.Color(0x3d5a26), 0.1).toNonIndexed());
	}
	const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
export function rockGeometry(detail = 1) {
	const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.85 + 0.15 * Math.sin(x * 5.1 + z * 3.3) + 0.12 * Math.cos(y * 6.7 + x * 2.2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }
	g.computeVertexNormals(); return g;
}
