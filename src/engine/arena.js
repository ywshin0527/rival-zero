import * as THREE from 'three';
import { surface, boxGeometry, emissive } from './materials.js';

function skyDome(colors) {
	const [top, mid, bottom] = colors.map(c => new THREE.Color(c));
	const mat = new THREE.ShaderMaterial({
		side: THREE.BackSide, depthWrite: false, fog: false,
		uniforms: { top: { value: top }, mid: { value: mid }, bot: { value: bottom } },
		vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
		fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP;
			void main(){ float h = clamp(vP.y*1.4+0.1, 0.0, 1.0);
				vec3 c = h < 0.35 ? mix(bot, mid, h/0.35) : mix(mid, top, (h-0.35)/0.65);
				gl_FragColor = vec4(c, 1.0); }`,
	});
	return new THREE.Mesh(new THREE.SphereGeometry(250, 32, 16), mat);
}

// 외벽 밖 풍경: 겹겹의 산봉우리(안개 속으로 옅어짐)와 소나무 숲. 난수는 고정 시드라 매번 같은 모습.
function addMountains(group, map) {
	let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const layers = [[150, 0x4a5a6a, 60, 16], [118, 0x586a70, 46, 14], [92, 0x5d7260, 32, 12]];
	for (const [R, col, H, n] of layers) for (let i = 0; i < n; i++) {
		const a = (i / n) * Math.PI * 2 + rnd() * 0.3, h = H * (0.7 + rnd() * 0.6), w = h * (0.55 + rnd() * 0.3);
		const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7 + (rnd() * 3 | 0)), new THREE.MeshStandardMaterial({ color: col, roughness: 1, flatShading: true }));
		m.position.set(Math.cos(a) * R, h / 2 - 2, Math.sin(a) * R); m.rotation.y = rnd() * 6; group.add(m);
		if (H > 30) { const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.3, h * 0.28, 7), new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 0.9, flatShading: true })); cap.position.set(m.position.x, m.position.y + h * 0.36, m.position.z); group.add(cap); }
	}
	const trunk = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), leaf = new THREE.MeshStandardMaterial({ color: 0x2c5a34, roughness: 1, flatShading: true });
	for (let i = 0; i < 70; i++) {
		const side = i % 4, off = map.hx + 3 + rnd() * 16, along = (rnd() - 0.5) * (map.hz * 2 + 30), s = 0.8 + rnd() * 1.1;
		const x = side < 2 ? (side ? off : -off) : along * 0.7, z = side < 2 ? along : (side === 2 ? map.hz + 3 + rnd() * 16 : -(map.hz + 3 + rnd() * 16));
		const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 1.6 * s, 6), trunk); tr.position.set(x, 0.8 * s, z); group.add(tr);
		for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry((1.7 - k * 0.45) * s, 2.2 * s, 7), leaf); c.position.set(x, (2.2 + k * 1.3) * s, z); c.castShadow = true; group.add(c); }
	}
}

// 동굴: 바위 천장 + 종유석 + 벽 쪽 횃불(주황 점광원). 난수 고정.
function addCave(group, map, t) {
	let seed = 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const rock = new THREE.MeshStandardMaterial({ color: 0x3a342e, roughness: 1, flatShading: true });
	const roof = new THREE.Mesh(new THREE.BoxGeometry(map.hx * 2 + 4, 1, map.hz * 2 + 4), rock); roof.position.set(0, 12.5, 0); group.add(roof);
	for (let i = 0; i < 46; i++) {
		const h = 1.5 + rnd() * 3.5, c = new THREE.Mesh(new THREE.ConeGeometry(0.3 + rnd() * 0.6, h, 6), rock);
		c.position.set((rnd() - 0.5) * map.hx * 2, 12 - h / 2, (rnd() - 0.5) * map.hz * 2); c.rotation.x = Math.PI; group.add(c);
	}
	const flame = emissive(0xffa040, 2.2);
	for (const [x, z] of [[-map.hx + 1.2, -14], [-map.hx + 1.2, 14], [map.hx - 1.2, -14], [map.hx - 1.2, 14], [0, -map.hz + 1.2], [0, map.hz - 1.2]]) {
		const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 1 })); torch.position.set(x, 2.2, z); group.add(torch);
		const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), flame); f.position.set(x, 2.85, z); f.scale.y = 1.5; group.add(f);
		const l = new THREE.PointLight(0xff9040, 28, 20, 1.8); l.position.set(x, 3.0, z); group.add(l);
	}
}

export function buildArena(scene, map) {
	const t = map.theme;
	const group = new THREE.Group();
	scene.add(group);
	scene.background = null;
	scene.fog = new THREE.FogExp2(t.fog, t.fogDensity);
	group.add(skyDome(t.sky));
	scene.environmentIntensity = t.env;

	const hemi = new THREE.HemisphereLight(t.hemi[0], t.hemi[1], t.hemi[2]); group.add(hemi);
	const sun = new THREE.DirectionalLight(t.sun, t.sunPower);
	sun.position.set(...t.sunPos);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 90;
	sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
	group.add(sun);

	// 바닥 (큰 평면, 타일 UV)
	const fw = map.hx * 2 + 4, fd = map.hz * 2 + 4;
	const floor = new THREE.Mesh(boxGeometry(fw, 1, fd, 4), surface(t.floor, t.floorTint ?? 0xffffff, t.floorTint ? 0.9 : 0.55, t.floorTint ? 0.0 : 0.15));
	floor.position.set(0, -0.5, 0); floor.receiveShadow = true; group.add(floor);

	const accent = emissive(t.accent, 1.5);
	const trimGeo = (w, d) => new THREE.BoxGeometry(w, 0.05, d);
	const meshes = [];

	for (const b of map.solids) {
		const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ;
		const isWall = b.kind === 'wall';
		const tint = t.tints?.[b.kind], mat = surface(isWall ? t.wall : t.crate, tint ?? (isWall ? 0xd8dce2 : 0xffffff), t.tints ? 0.85 : isWall ? 0.8 : 0.5, t.tints ? 0.0 : isWall ? 0.05 : 0.45);
		const m = new THREE.Mesh(boxGeometry(w, h, d, 3), mat);
		m.position.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
		m.castShadow = !isWall; m.receiveShadow = true;
		group.add(m); meshes.push(m);
		if (b.trim) { // 윗면 가장자리 네온 라인
			const x = m.position.x, z = m.position.z;
			for (const [sx, sz, tw, td] of [[0, 1, w, 0.05], [0, -1, w, 0.05], [1, 0, 0.05, d], [-1, 0, 0.05, d]]) {
				const s = new THREE.Mesh(trimGeo(tw, td), accent);
				s.position.set(x + sx * (w / 2 - 0.025), b.maxY + 0.01, z + sz * (d / 2 - 0.025));
				group.add(s);
			}
		}
	}

	// 외벽 상단 네온 띠와 바닥 안전선
	const ring = [[0, -map.hz + 0.05, map.hx * 2, 0.15], [0, map.hz - 0.05, map.hx * 2, 0.15], [-map.hx + 0.05, 0, 0.15, map.hz * 2], [map.hx - 0.05, 0, 0.15, map.hz * 2]];
	for (const [x, z, w, d] of ring) {
		const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), accent); s.position.set(x, 1.4, z); group.add(s);
		const f = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), accent); f.position.set(x, 0.011, z); group.add(f);
	}
	// 중앙선과 데칼
	const line = new THREE.Mesh(new THREE.BoxGeometry(map.hx * 2, 0.02, 0.12), emissive(0xffffff, 0.6));
	line.position.y = 0.012; group.add(line);

	// 네온 점광원 몇 개
	for (const [x, z] of [[-14, -10], [14, 10], [14, -10], [-14, 10]]) {
		const l = new THREE.PointLight(t.accent, 18, 14, 2); l.position.set(x, 2.6, z); group.add(l);
	}

	if (t.scenery === 'mountain') addMountains(group, map);
	if (t.scenery === 'cave') addCave(group, map, t);

	// 떠다니는 먼지 입자
	const n = 260, pos = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * map.hx * 2; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = (Math.random() - 0.5) * map.hz * 2; }
	const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.35, depthWrite: false, sizeAttenuation: true }));
	group.add(dust);

	return {
		group, meshes,
		update(dt) { const p = dg.attributes.position; for (let i = 0; i < n; i++) { p.array[i * 3 + 1] += dt * 0.12; if (p.array[i * 3 + 1] > 6) p.array[i * 3 + 1] = 0; } p.needsUpdate = true; },
		dispose() { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); }); },
	};
}
