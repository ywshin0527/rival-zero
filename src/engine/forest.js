import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 숲 LOD: 가까운 나무는 사실적인 소나무(여러 층 가지·울퉁불퉁한 잎·껍질 줄기), 먼 나무는 단순 원뿔 2단.
// 나무 데이터(위치·크기)는 고정, update(camPos)가 거리에 따라 인스턴스를 근/원거리 메시로 나눠 담는다(0.25초마다 호출하면 충분).
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 텍스처를 입힐 부분 표시(aTex 1=사진 텍스처, 0=정점색만). 줄기는 0, 잎·바위는 1.
function tag(geo, v) { geo.setAttribute('aTex', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(v), 1)); return geo; }

// 사진 텍스처 재질: 정점색·인스턴스 색은 '밝기'로만 쓰고(그림자감·개체 차이), 색은 사진에서 가져온다. aTex 가 0인 부분은 기존 정점색.
export function texturize(mat, tex, gain = 1.6, repeat = [2, 2], full = false) {
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.repeat.set(repeat[0], repeat[1]); mat.map = tex;
	if (full) return mat; // 전체에 사진을 그대로 입힌다(기본 맵 셰이더)
	mat.onBeforeCompile = sh => {
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTex; varying float vTex;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTex = aTex;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTex;')
			.replace('#include <color_fragment>', `{ float lum = dot(vColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb *= mix(vColor.rgb, vec3(lum * ${gain.toFixed(2)}), vTex); }`)
			.replace('#include <map_fragment>', '{ vec4 st = texture2D(map, vMapUv); diffuseColor.rgb *= mix(vec3(1.0), st.rgb, vTex); }');
	};
	mat.customProgramCacheKey = () => 'tex' + gain; return mat;
}

function paint(geo, top, bot, jitter = 0) { // 높이에 따라 아래(어두움)→위(밝음) 정점 색
	const p = geo.attributes.position; geo.computeBoundingBox(); const { min, max } = geo.boundingBox, c = new THREE.Color(), col = new Float32Array(p.count * 3);
	for (let i = 0; i < p.count; i++) { const k = (p.getY(i) - min.y) / (max.y - min.y || 1); c.copy(bot).lerp(top, k); if (jitter) c.offsetHSL(0, 0, (rnd() - 0.5) * jitter); col.set([c.r, c.g, c.b], i * 3); }
	geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}

function realisticPine() {
	const parts = [];
	const trunk = new THREE.CylinderGeometry(0.16, 0.42, 9, 8, 4); trunk.translate(0, 4.5, 0);
	const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) { const a = Math.atan2(tp.getZ(i), tp.getX(i)), r = Math.hypot(tp.getX(i), tp.getZ(i)); const w = 1 + Math.sin(a * 5 + tp.getY(i) * 2) * 0.12; tp.setX(i, Math.cos(a) * r * w); tp.setZ(i, Math.sin(a) * r * w); }
	parts.push(tag(paint(trunk, new THREE.Color(0x4a3524), new THREE.Color(0x2a1d14), 0.06), 0));
	const tiers = 9;
	for (let t = 0; t < tiers; t++) {
		const k = t / (tiers - 1), R = 3.1 * (1 - k * 0.82) + 0.35, Hh = 2.6 - k * 0.8, y = 2.4 + k * 8.2;
		const cone = new THREE.ConeGeometry(R, Hh, 11, 2, true); cone.translate(0, y + Hh / 2, 0);
		const cp = cone.attributes.position; // 가지 끝이 처지고 들쭉날쭉하게
		for (let i = 0; i < cp.count; i++) { const dy = (cp.getY(i) - y) / Hh, ring = 1 - dy; const a = Math.atan2(cp.getZ(i), cp.getX(i)); const j = 1 + (Math.sin(a * 7 + t * 2.1) * 0.16 + (rnd() - 0.5) * 0.18) * ring; cp.setX(i, cp.getX(i) * j); cp.setZ(i, cp.getZ(i) * j); cp.setY(i, cp.getY(i) - ring * ring * 0.45); }
		cone.rotateY(rnd() * 6.28);
		parts.push(tag(paint(cone, new THREE.Color(0x3f7a3c), new THREE.Color(0x14301a), 0.1), 1));
	}
	const g = mergeGeometries(parts.map(p => p.toNonIndexed())); g.computeVertexNormals(); return g;
}
function simplePine() {
	const a = new THREE.CylinderGeometry(0.25, 0.35, 2.4, 5); a.translate(0, 1.2, 0);
	const b = new THREE.ConeGeometry(2.6, 6, 6); b.translate(0, 5, 0), c2(b);
	const c = new THREE.ConeGeometry(1.8, 5, 6); c.translate(0, 8.4, 0);
	function c2() {}
	return mergeGeometries([tag(paint(a, new THREE.Color(0x4a3626), new THREE.Color(0x3a2a1c)), 0).toNonIndexed(), tag(paint(b, new THREE.Color(0x356b34), new THREE.Color(0x1f4224)), 1).toNonIndexed(), tag(paint(c, new THREE.Color(0x3a7438), new THREE.Color(0x24502a)), 1).toNonIndexed()]);
}

// 활엽수(갈색 단풍): 가까우면 갈라진 가지 + 여러 덩어리 잎, 멀면 둥근 덩어리 2개.
const LEAF = [0x8a5a2a, 0x9a6a30, 0x6e4a24, 0xa8742e, 0x7c4e26, 0xb08038];
function blob(r, x, y, z, col, sq = 0.85) {
	const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), k = 0.86 + 0.14 * Math.sin(px * 3.1 + pz * 2.3 + x) + 0.1 * Math.cos(py * 4.3 + px * 1.7); p.setXYZ(i, px * k, py * k * sq, pz * k); }
	g.translate(x, y, z); return tag(paint(g, new THREE.Color(col).multiplyScalar(1.18), new THREE.Color(col).multiplyScalar(0.5), 0.08), 1).toNonIndexed();
}
function realisticBroad() {
	const parts = [], bark = [new THREE.Color(0x5a4230), new THREE.Color(0x2e2018)];
	const trunk = new THREE.CylinderGeometry(0.26, 0.55, 4.6, 8, 4); trunk.translate(0, 2.3, 0);
	const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) { const a = Math.atan2(tp.getZ(i), tp.getX(i)), r = Math.hypot(tp.getX(i), tp.getZ(i)), w = 1 + Math.sin(a * 4 + tp.getY(i) * 1.6) * 0.14; tp.setX(i, Math.cos(a) * r * w); tp.setZ(i, Math.sin(a) * r * w); }
	parts.push(tag(paint(trunk, bark[0], bark[1], 0.05), 0).toNonIndexed());
	const dirs = [[1, 0.2], [-0.8, 0.7], [0.1, -1], [-0.5, -0.8], [0.9, 0.8]];
	dirs.forEach(([dx, dz], k) => {
		const len = 3.0 + (k % 3) * 0.5, br = new THREE.CylinderGeometry(0.1, 0.22, len, 6); br.translate(0, len / 2, 0);
		br.rotateZ(-dx * 0.7); br.rotateX(dz * 0.7); br.translate(0, 3.6 + (k % 2) * 0.5, 0); parts.push(tag(paint(br, bark[0], bark[1], 0.05), 0).toNonIndexed());
	});
	const cols = LEAF; let n = 0;
	for (const [dx, dz] of dirs) { parts.push(blob(1.7 + (n % 3) * 0.3, dx * 2.3, 6.2 + (n % 2) * 0.7, dz * 2.3, cols[n++ % cols.length])); }
	parts.push(blob(2.2, 0, 7.6, 0, cols[1])); parts.push(blob(1.7, 0.6, 8.6, -0.4, cols[3])); parts.push(blob(1.5, -1.0, 5.4, 0.9, cols[4]));
	const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
function simpleBroad() {
	const t = new THREE.CylinderGeometry(0.3, 0.5, 4.4, 5); t.translate(0, 2.2, 0);
	const a = new THREE.IcosahedronGeometry(3.4, 0); a.translate(0, 7, 0), b2(a); const b = new THREE.IcosahedronGeometry(2.4, 0); b.translate(1.6, 8.6, 0.8);
	function b2() {}
	return mergeGeometries([tag(paint(t, new THREE.Color(0x4a3626), new THREE.Color(0x3a2a1c)), 0).toNonIndexed(), tag(paint(a, new THREE.Color(0xb0782f), new THREE.Color(0x70481f)), 1).toNonIndexed(), tag(paint(b, new THREE.Color(0xb88436), new THREE.Color(0x7c5226)), 1).toNonIndexed()]);
}

export function createForest(scene, trees, nearDist = 75, tex = {}) {
	const mk = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide });
	const mats = { pine: tex.pine ? texturize(mk(), tex.pine, 2.9, [3, 2]) : mk(), broad: tex.broad ? texturize(mk(), tex.broad, 2.1, [2, 2]) : mk() };
	const kinds = { pine: { near: realisticPine(), far: simplePine() }, broad: { near: realisticBroad(), far: simpleBroad() } }, set = {};
	for (const k of Object.keys(kinds)) {
		const cnt = trees.filter(t => (t.kind || 'pine') === k).length || 1;
		const near = new THREE.InstancedMesh(kinds[k].near, mats[k], cnt), far = new THREE.InstancedMesh(kinds[k].far, mats[k], cnt);
		near.castShadow = far.castShadow = true; near.frustumCulled = far.frustumCulled = false; scene.add(near, far); set[k] = { near, far };
	}
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), tint = new THREE.Color();
	const d2 = nearDist * nearDist;
	function update(cam) {
		const cn = { pine: [0, 0], broad: [0, 0] };
		for (const t of trees) {
			const k = t.kind || 'pine', mm = set[k], c = cn[k];
			e.set(t.lx, t.ry, t.lz); q.setFromEuler(e); v.set(t.x, t.y - 0.15, t.z); s.set(t.s, t.s * t.sy, t.s); m.compose(v, q, s);
			const dx = t.x - cam.x, dz = t.z - cam.z, isNear = dx * dx + dz * dz < d2;
			if (k === 'pine') tint.setHSL(0.30 + t.hue * 0.05, 0.45, 0.5 + t.hue * 0.18); else tint.setHSL(0.08 + t.hue * 0.05, 0.35, 0.8 + t.hue * 0.4);
			if (isNear) { mm.near.setMatrixAt(c[0], m); mm.near.setColorAt(c[0]++, tint); } else { mm.far.setMatrixAt(c[1], m); mm.far.setColorAt(c[1]++, tint); }
		}
		for (const k of Object.keys(set)) { const { near, far } = set[k]; near.count = cn[k][0]; far.count = cn[k][1]; for (const o of [near, far]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } }
		return { near: cn.pine[0] + cn.broad[0], far: cn.pine[1] + cn.broad[1] };
	}
	return { update, set };
}

export function makeTrees(count, place, kind = 'pine', seedVal = null) {
	let sd = seedVal, r = seedVal === null ? rnd : () => (sd = (sd * 16807) % 2147483647) / 2147483647;
	const out = [];
	while (out.length < count) { const p = place(r); if (!p) continue; out.push({ ...p, kind, s: kind === 'broad' ? 0.85 + r() * 0.7 : 0.75 + r() * 0.75, sy: 0.9 + r() * 0.35, ry: r() * 6.28, lx: (r() - 0.5) * 0.08, lz: (r() - 0.5) * 0.08, hue: r() - 0.5 }); }
	return out;
}

// 풀 덤불(가는 칼날 여러 장)과 다양한 돌. 둘 다 인스턴스 하나로 그린다.
// 풀 5종: 푸른 풀 · 마른 갈색 풀 · 갈대 · 고사리 · 들꽃. 잎 하나하나가 끝으로 가늘어지며 휘어진 띠(4마디)다.
function blade(h, w, bend, rot, ox, oz, base, tip, jit = 0.1) {
	const segs = 4, pos = [], idx = [], g = new THREE.BufferGeometry();
	for (let i = 0; i <= segs; i++) { const k = i / segs, y = h * k, z = bend * h * k * k * 0.55, hw = w * (1 - k * 0.9) * (1 + 0.15 * Math.sin(k * 3)); pos.push(-hw, y, z, hw, y, z); }
	for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.rotateY(rot); g.translate(ox, 0, oz);
	return paint(g, tip, base, jit).toNonIndexed();
}
const C = h => new THREE.Color(h);
function mergeLoose(parts) { for (const g of parts) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); } return mergeGeometries(parts); }
export function grassGeometries() {
	const out = {};
	const clump = (n, hMin, hMax, wMin, wMax, spread, base, tip, droop) => { const parts = []; for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = rnd() * spread; parts.push(blade(hMin + rnd() * (hMax - hMin), wMin + rnd() * (wMax - wMin), 0.25 + rnd() * droop, a, Math.cos(a) * r, Math.sin(a) * r, base, tip.clone().offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.08))); } return parts; };
	out.green = mergeLoose(clump(16, 0.35, 0.9, 0.035, 0.06, 0.22, C(0x2f4a1c), C(0x9cc254), 0.6));
	out.dry = mergeLoose(clump(15, 0.3, 0.8, 0.03, 0.055, 0.22, C(0x5a3f22), C(0xd6b46c), 0.9));
	const reed = clump(9, 0.9, 1.6, 0.025, 0.04, 0.16, C(0x4a5a26), C(0xc2b46a), 0.35);
	for (let i = 0; i < 3; i++) { const sh = new THREE.CapsuleGeometry(0.035, 0.22, 2, 5); sh.translate((rnd() - 0.5) * 0.12, 1.5 + rnd() * 0.15, (rnd() - 0.5) * 0.12); reed.push(paint(sh, C(0xb08a4a), C(0x7a5a2a)).toNonIndexed()); }
	out.reed = mergeLoose(reed);
	const fern = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + rnd() * 0.3; fern.push(blade(0.7 + rnd() * 0.3, 0.13 + rnd() * 0.05, 1.5 + rnd() * 0.6, a, 0, 0, C(0x1f3a16), C(0x5a8a34), 0.12)); }
	out.fern = mergeLoose(fern);
	const fl = clump(5, 0.3, 0.55, 0.03, 0.045, 0.1, C(0x2f5a1c), C(0x6a9a38), 0.2);
	for (let i = 0; i < 3; i++) { // 줄기 끝 꽃: 꽃잎 6장 + 노란 꽃술
		const x = (rnd() - 0.5) * 0.25, z = (rnd() - 0.5) * 0.25, h = 0.38 + rnd() * 0.2, st = new THREE.CylinderGeometry(0.008, 0.012, h, 4); st.translate(x, h / 2, z); fl.push(paint(st, C(0x2f5a1c), C(0x4a7a2a)).toNonIndexed());
		for (let p = 0; p < 6; p++) { const a = (p / 6) * 6.28, pt = new THREE.BufferGeometry(); pt.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, Math.cos(a - 0.35) * 0.075, 0.015, Math.sin(a - 0.35) * 0.075, Math.cos(a + 0.35) * 0.075, 0.015, Math.sin(a + 0.35) * 0.075], 3)); pt.translate(x, h, z); fl.push(paint(pt, C(0xffffff), C(0xdddddd)).toNonIndexed()); }
		const ctr = new THREE.IcosahedronGeometry(0.02, 0); ctr.translate(x, h + 0.01, z); fl.push(paint(ctr, C(0xe8b820), C(0xc89810)).toNonIndexed());
	}
	out.flower = mergeLoose(fl);
	for (const k of Object.keys(out)) out[k].computeVertexNormals();
	return out;
}
export function grassGeometry(dry = false) { const g = grassGeometries(); return dry ? g.dry : g.green; }
export function rockGeometry(detail = 1) {
	const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.85 + 0.15 * Math.sin(x * 5.1 + z * 3.3) + 0.12 * Math.cos(y * 6.7 + x * 2.2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }
	g.computeVertexNormals(); return tag(g, 1);
}
