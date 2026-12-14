import * as THREE from 'three';
import { surface, boxGeometry, emissive } from './materials.js';
import { buildMountainScape } from './mountainscape.js';
import { texturize } from './forest.js';
import { CAVE, caveRoof } from '../core/maps.js';
import { buildSnowScape } from './snowscape.js';

const BASE = import.meta.env?.BASE_URL ?? './';
// 동굴 사진 텍스처(줄무늬 지층·종유석): 벽·천장·바닥·바위에 그대로 입힌다.
function caveMaterial(tint = 0xffffff, rep = [3, 2]) {
	const tex = new THREE.TextureLoader().load(`${BASE}textures/mountain/cave.jpg`);
	return texturize(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95 }), tex, 1, rep, true);
}

// 곡면 동굴 껍질·바닥용: 월드 좌표로 세 방향 투영해 섞는다(UV 늘어짐·소용돌이 없이 지층 무늬가 이어진다)
function caveTriplanar(tint = 0xffffff, scale = 1 / 14, side = THREE.FrontSide) {
	const tex = new THREE.TextureLoader().load(`${BASE}textures/mountain/cave.jpg`); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
	const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95, side });
	m.onBeforeCompile = sh => {
		sh.uniforms.triTex = { value: tex };
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTW; varying vec3 vTN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTW = (modelMatrix * vec4(position, 1.0)).xyz; vTN = normalize(mat3(modelMatrix) * normal);');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D triTex; varying vec3 vTW; varying vec3 vTN;')
			.replace('#include <map_fragment>', `{ vec3 w = pow(abs(vTN), vec3(4.0)); w /= (w.x + w.y + w.z); vec3 p = vTW * ${scale.toFixed(5)};
				vec3 c = texture2D(triTex, p.zy * vec2(1.0, 1.6)).rgb * w.x + texture2D(triTex, p.xz).rgb * w.y + texture2D(triTex, p.xy * vec2(1.0, 1.6)).rgb * w.z; diffuseColor.rgb *= c; }`);
	};
	return m;
}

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

// 동굴: 박스 벽 없이 하나로 이어진 바위 껍질(벽이 곡면으로 휘어 올라 돔 천장이 된다) + 종유석·석순·바위 더미 + 횃불.
// 모양은 core/maps.js의 CAVE(초타원 바닥, caveRoof). 플레이어는 투명 영역(caveZone)까지만 가고, 그 바깥 틈은 바위·석순이 채운다.
function addCave(group) {
	let seed = 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const { ax, az, roof, shell } = CAVE, A = ax + shell, Bz = az + shell;
	const rock = caveMaterial(0xcfc6bc, [1, 1]), pale = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.5 });
	// 바위 껍질: 구의 방향마다 초타원체 위 점으로 옮기고, 지층 줄무늬·울퉁불퉁한 굴곡을 바깥쪽으로만 더한다
	const g = new THREE.SphereGeometry(1, 160, 80), p = g.attributes.position, uv = g.attributes.uv;
	for (let i = 0; i < p.count; i++) {
		const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i);
		const r = ((Math.abs(dx) / A) ** 4 + (Math.abs(dy) / roof) ** 4 + (Math.abs(dz) / Bz) ** 4) ** -0.25;
		let x = dx * r, y = Math.max(-0.4, dy * r), z = dz * r;
		const n = 0.9 + 0.8 * Math.sin(x * 0.45 + z * 0.3) * Math.cos(y * 0.6 - x * 0.2) + 0.45 * Math.sin(x * 1.3 - y * 0.9 + z * 1.1) + 0.3 * Math.sin(y * 2.4 + Math.sin(x * 0.3) * 2);
		const h = Math.hypot(x, z) || 1, wall = 1 - Math.min(1, y / roof);
		x += (x / h) * n * wall * 1.6; z += (z / h) * n * wall * 1.6; y += n * (1 - wall) * 1.2 + (y > 0 ? 0 : 0);
		p.setXYZ(i, x, y, z);
		const ang = Math.atan2(z, x); uv.setXY(i, ang * (A + Bz) / 2 / 14, y / 9 + (1 - wall) * Math.hypot(x, z) / 12);
	}
	g.computeVertexNormals();
	const shellM = caveTriplanar(0xd8cfc4, 1 / 14, THREE.BackSide);
	const cave = new THREE.Mesh(g, shellM); cave.receiveShadow = true; group.add(cave);
	const inside = (x, z, m) => (x / (ax + m)) ** 4 + (z / (az + m)) ** 4 <= 1;
	// 종유석(천장에서 내려옴) + 물방울 줄기
	for (let i = 0; i < 140; i++) {
		const x = (rnd() - 0.5) * A * 2, z = (rnd() - 0.5) * Bz * 2; if (!inside(x, z, 0)) continue;
		const top = caveRoof(x, z), h = 1.5 + rnd() * (top > 12 ? 6 : 3), c = new THREE.Mesh(new THREE.ConeGeometry(0.3 + rnd() * 0.8, h, 7), rock);
		c.position.set(x, top - h / 2 + 0.6, z); c.rotation.x = Math.PI; group.add(c);
	}
	for (let i = 0; i < 120; i++) { const x = (rnd() - 0.5) * A * 2, z = (rnd() - 0.5) * Bz * 2; if (!inside(x, z, -2)) continue; const top = caveRoof(x, z), h = 1 + rnd() * 3.5, d = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, h, 4), pale); d.position.set(x, top - h / 2 - 0.8, z); group.add(d); }
	// 벽 아래 틈(영역 밖)을 채우는 석순·바위 더미 — 투명 벽이 자연스러운 바위 경계로 보이게
	for (let i = 0; i < 150; i++) {
		const a = rnd() * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = (Math.abs(ca) ** 4 + Math.abs(sa) ** 4) ** -0.25, off = 0.4 + rnd() * 2.6;
		const x = ca * k * (ax + off), z = sa * k * (az + off);
		if (i % 3) { const h = 1 + rnd() * 4.5, m = new THREE.Mesh(new THREE.ConeGeometry(0.35 + rnd() * 0.7, h, 7), i % 5 ? rock : pale); m.position.set(x, h / 2 - 0.1, z); m.castShadow = true; group.add(m); }
		else { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + rnd() * 1.6, 1), rock); b.position.set(x, 0.3, z); b.scale.y = 0.6 + rnd() * 0.5; b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); b.castShadow = true; group.add(b); }
	}
	// 바닥 가운데의 작은 석순 몇 개(낮아서 걸리지 않는 장식)
	for (let i = 0; i < 10; i++) { const x = (rnd() - 0.5) * ax * 1.6, z = (rnd() - 0.5) * az * 1.4, h = 0.2 + rnd() * 0.5, m = new THREE.Mesh(new THREE.ConeGeometry(0.12 + rnd() * 0.15, h, 6), rock); m.position.set(x, h / 2, z); group.add(m); }
	{ const lamp = new THREE.PointLight(0xdfeaff, 140, 40, 1.6); lamp.position.set(-ax + 2, 2, 10); group.add(lamp); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); bulb.position.copy(lamp.position); group.add(bulb); } // 사진 속 하얀 조명
	const flame = emissive(0xffa040, 2.2), wood = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 1 });
	for (let i = 0; i < 8; i++) { // 벽 둘레 횃불
		const a = (i + 0.5) / 8 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = (Math.abs(ca) ** 4 + Math.abs(sa) ** 4) ** -0.25, x = ca * k * (ax + 0.3), z = sa * k * (az + 0.3);
		const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 1.6, 6), wood); torch.position.set(x, 0.8, z); group.add(torch);
		const f = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), flame); f.position.set(x, 1.85, z); f.scale.y = 1.5; group.add(f);
		const l = new THREE.PointLight(0xff9040, 60, 30, 1.6); l.position.set(x * 0.95, 2.6, z * 0.95); group.add(l);
	}
	const top = new THREE.PointLight(0x9ab0e0, 120, 60, 1.4); top.position.set(0, roof - 3, 0); group.add(top); // 천장 틈으로 드는 희미한 빛
}

// 연구소(녹슨 주조 공장): 천장 크레인 + 매달린 도가니, 철제 통로 난간, 벽 배관, 불 켜진 창, 주황 램프
export function addLab(group, map) {
	const rust = new THREE.MeshStandardMaterial({ color: 0x6a4a38, roughness: 0.85, metalness: 0.3, emissive: 0x1c120c }), iron = new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.6, metalness: 0.5, emissive: 0x0e0e10 });
	const lava = new THREE.MeshBasicMaterial({ color: 0xff7a24 }), glass = new THREE.MeshBasicMaterial({ color: 0xffc870 });
	const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; group.add(m); return m; };
	const HX = map.hx, HZ = map.hz, top = 8.4;
	// 천장 크레인 대들보(x 방향) + 레일(z 방향)
	for (const z of [-HZ * 0.6, 0, HZ * 0.6]) add(new THREE.BoxGeometry(HX * 2, 0.5, 0.5), iron, 0, top, z);
	for (const x of [-HX + 1, HX - 1]) add(new THREE.BoxGeometry(0.6, 0.6, HZ * 2), iron, x, top + 0.2, 0);
	// 매달린 도가니(체인 + 기울어진 큰 통 + 쇳물)
	for (const [x, z, tilt] of [[-9, -8, 0.5], [10, 6, -0.35], [-4, 14, 0.2]]) {
		add(new THREE.CylinderGeometry(0.05, 0.05, top - 6.2, 6), iron, x - 0.9, (top + 6.2) / 2, z); add(new THREE.CylinderGeometry(0.05, 0.05, top - 6.2, 6), iron, x + 0.9, (top + 6.2) / 2, z);
		const g = new THREE.Group(); g.position.set(x, 5.2, z); g.rotation.z = tilt; group.add(g);
		const bucket = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.2, 2.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x5a3a2a, roughness: 0.9, metalness: 0.35, side: THREE.DoubleSide, emissive: 0x1c120c })); bucket.castShadow = true; g.add(bucket);
		const rim = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 6, 20), iron); rim.rotation.x = Math.PI / 2; rim.position.y = 1.1; g.add(rim);
		const mol = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), lava); mol.rotation.x = -Math.PI / 2; mol.position.y = 0.6; g.add(mol);
		const l = new THREE.PointLight(0xff7a2a, 40, 14, 1.8); l.position.set(x, 5.2, z); group.add(l);
	}
	// 철제 통로 난간(kind 'catwalk' 상자 둘레) + 지지대
	for (const b of map.solids.filter(s => s.kind === 'catwalk')) {
		const w = b.maxX - b.minX, d = b.maxZ - b.minZ, y = b.maxY, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
		for (const sz of [-1, 1]) { add(new THREE.BoxGeometry(w, 0.06, 0.06), iron, cx, y + 1.0, cz + sz * (d / 2 - 0.05)); add(new THREE.BoxGeometry(w, 0.05, 0.05), iron, cx, y + 0.5, cz + sz * (d / 2 - 0.05));
			for (let x = b.minX + 0.2; x <= b.maxX; x += 1.6) add(new THREE.BoxGeometry(0.06, 1.0, 0.06), iron, x, y + 0.5, cz + sz * (d / 2 - 0.05)); }
		add(new THREE.BoxGeometry(0.06, 1.0, d), iron, b.minX + 0.05, y + 0.5, cz); add(new THREE.BoxGeometry(0.06, 1.0, d), iron, b.maxX - 0.05, y + 0.5, cz); add(new THREE.BoxGeometry(w, 0.05, 0.05), iron, cx, y - 0.2, cz);
	}
	// 벽 배관 + 불 켜진 창
	for (const sz of [-1, 1]) {
		for (const y of [3.2, 6.4]) { add(new THREE.CylinderGeometry(0.28, 0.28, HX * 2, 10), rust, 0, y, sz * (HZ - 0.5)).rotation.z = Math.PI / 2; }
		for (const x of [-12, 0, 12]) { const win = add(new THREE.BoxGeometry(3, 1.6, 0.1), glass, x, 5.0, sz * (HZ - 0.05)); win.castShadow = false; const l = new THREE.PointLight(0xffb060, 14, 16, 1.8); l.position.set(x, 4.6, sz * (HZ - 2)); group.add(l); }
	}
}

export function buildArena(scene, map) {
	const t = map.theme;
	const group = new THREE.Group();
	scene.add(group);
	scene.background = null;
	scene.fog = new THREE.FogExp2(t.fog, t.fogDensity);
	const sky = skyDome(t.sky); group.add(sky);
	scene.environmentIntensity = t.env;

	const hemi = new THREE.HemisphereLight(t.hemi[0], t.hemi[1], t.hemi[2]); group.add(hemi);
	const sun = new THREE.DirectionalLight(t.sun, t.sunPower);
	sun.position.set(...t.sunPos);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 90;
	sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
	group.add(sun);

	if (map.terrain) { // 지형 맵(100m 산): 박스 바닥·벽 대신 지형 메시. 그림자·하늘은 카메라를 따라간다.
		sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.far = 260; sun.shadow.bias = -0.0006; scene.add(sun.target);
		const scape = buildMountainScape(group, sun);
		return { group, meshes: [], update(dt) { const cam = scene.userData.camera; if (cam) { sky.position.copy(cam.position); scape.update(cam, dt); } }, dispose() { scene.remove(group); scene.remove(sun.target); group.traverse(o => { o.geometry?.dispose(); }); } };
	}

	if (t.scenery === 'sled' || t.scenery === 'ski') { // 눈싸움 맵: 실제 설원(engine/snowscape.js)
		sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.far = 140;
		const snow = buildSnowScape(group, map, t.scenery, sun);
		return { group, meshes: [], update(dt) { snow.update(dt); }, dispose() { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); }); } };
	}
	if (map.cave) { // 동굴: 박스 벽·네온 장식 없이 바위 껍질만
		sun.castShadow = false; sun.intensity *= 0.35;
		const floor = new THREE.Mesh(boxGeometry(map.hx * 2 + 14, 1, map.hz * 2 + 14, 4), caveTriplanar(0x8a847c, 1 / 9)); floor.position.set(0, -0.5, 0); floor.receiveShadow = true; group.add(floor);
		addCave(group);
		return { group, meshes: [], update() {}, dispose() { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); }); } };
	}

	// 바닥 (큰 평면, 타일 UV)
	const fw = map.hx * 2 + 4, fd = map.hz * 2 + 4;
	const floor = new THREE.Mesh(boxGeometry(fw, 1, fd, 4), surface(t.floor, t.floorTint ?? 0xffffff, t.floorTint ? 0.9 : 0.55, t.floorTint ? 0.0 : 0.15));
	if (t.scenery === 'cave') floor.material = caveMaterial(0x8a847c, [0.09, 0.09]);
	floor.position.set(0, -0.5, 0); floor.receiveShadow = true; group.add(floor);

	const accent = emissive(t.accent, 1.5);
	const trimGeo = (w, d) => new THREE.BoxGeometry(w, 0.05, d);
	const meshes = [];

	const caveWall = t.scenery === 'cave' ? caveMaterial(0xd8d0c8, [0.125, 0.3]) : null;
	for (const b of map.solids) {
		const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ;
		const isWall = b.kind === 'wall';
		const tint = t.tints?.[b.kind], mat = surface(isWall ? t.wall : t.crate, tint ?? (isWall ? 0xd8dce2 : 0xffffff), t.tints ? 0.85 : isWall ? 0.8 : 0.5, t.tints ? 0.0 : isWall ? 0.05 : 0.45);
		const m = new THREE.Mesh(boxGeometry(w, h, d, 3), caveWall ?? mat);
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
	for (const [x, z, w, d] of map.theme.scenery === 'lab' ? [] : ring) {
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
	if (t.scenery === 'lab') addLab(group, map);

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
