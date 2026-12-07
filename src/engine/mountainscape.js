import * as THREE from 'three';
import { MOUNTAIN, terrainHeight, nearestTrail, trailPoint, caveSite, scatter } from '../core/mountain.js';
import { createForest, grassGeometries, rockGeometry, texturize } from './forest.js';

const BASE = import.meta.env?.BASE_URL ?? './';
const TEX = n => `${BASE}textures/mountain/${n}.jpg`;

// 100m 산(스토리 챕터 2): 지형 메시(흙길·바위 사진 텍스처) + 숲 LOD + 산길 돌·풀 + 입구 문 + 동굴 입구 + 정상 깃발.
// 반환 update(cam, dt): 카메라 가까이 나무를 사실적 모델로 바꾸고(0.25초마다), 그림자·하늘이 카메라를 따라간다.
export function buildMountainScape(group, sun) {
	const loader = new THREE.TextureLoader(), T = {};
	for (const n of ['dirt', 'pine', 'broad', 'rock']) { T[n] = loader.load(TEX(n)); T[n].wrapS = T[n].wrapT = THREE.RepeatWrapping; T[n].colorSpace = THREE.SRGBColorSpace; T[n].anisotropy = 4; }

	// 지형
	const SEG = 400, SIZE = 520, geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
	const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), trailA = new Float32Array(pos.count), rockA = new Float32Array(pos.count), c = new THREE.Color();
	const grass = new THREE.Color(0x5e7d3e), grass2 = new THREE.Color(0x7a8a4a), rock = new THREE.Color(0x7a746a), snow = new THREE.Color(0xf2f6fa), dirt = new THREE.Color(0xa88a5e);
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i), z = pos.getZ(i), y = terrainHeight(x, z); pos.setY(i, y);
		const d = nearestTrail(x, z).d, hn = y / MOUNTAIN.peak;
		c.copy(grass).lerp(grass2, Math.min(1, hn * 2)); c.lerp(rock, Math.min(1, Math.max(0, (hn - 0.35) / 0.35))); c.lerp(snow, Math.min(1, Math.max(0, (hn - 0.82) / 0.14)));
		const tw = 1 - Math.min(1, Math.max(0, (d - MOUNTAIN.trailWidth / 2 + 0.6) / 1.6)); c.lerp(dirt, tw); trailA[i] = tw; rockA[i] = Math.min(1, Math.max(0, (hn - 0.3) / 0.25)) * (1 - tw);
		c.offsetHSL(0, 0, Math.sin(x * 0.9) * Math.cos(z * 0.8) * 0.015 + Math.sin(x * 0.21 + z * 0.33) * 0.03);
		col.set([c.r, c.g, c.b], i * 3);
	}
	geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aTrail', new THREE.BufferAttribute(trailA, 1)); geo.setAttribute('aRock', new THREE.BufferAttribute(rockA, 1)); geo.computeVertexNormals();
	const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
	mat.onBeforeCompile = sh => {
		sh.uniforms.dirtTex = { value: T.dirt }; sh.uniforms.rockTex = { value: T.rock };
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTrail; attribute float aRock; varying float vTrail; varying float vRock; varying vec2 vWXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrail = aTrail; vRock = aRock; vWXZ = position.xz;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D dirtTex; uniform sampler2D rockTex; varying float vTrail; varying float vRock; varying vec2 vWXZ;')
			.replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 dt = texture2D(dirtTex, vWXZ * 0.33).rgb * 0.6 + texture2D(dirtTex, vWXZ * 0.052 + 0.37).rgb * 0.4; vec3 rk = texture2D(rockTex, vWXZ * 0.11).rgb * 0.6 + texture2D(rockTex, vWXZ * 0.021).rgb * 0.4; diffuseColor.rgb = mix(diffuseColor.rgb, rk * 1.2, clamp(vRock, 0.0, 1.0)); diffuseColor.rgb = mix(diffuseColor.rgb, dt * 0.95, clamp(vTrail * 1.15, 0.0, 1.0)); }');
	};
	const terrain = new THREE.Mesh(geo, mat); terrain.receiveShadow = true; group.add(terrain);

	// 숲(소나무 1400 + 활엽수 700), 돌, 풀 5종
	const S = scatter(), forest = createForest(group, S.trees, 80, { pine: T.pine, broad: T.broad });
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), tc = new THREE.Color();
	const rockMat = texturize(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), T.rock, 1.9, [1, 1]);
	const rocks = new THREE.InstancedMesh(rockGeometry(1), rockMat, S.rocks.length);
	S.rocks.forEach((r, i) => { e.set(r.ex, r.ey, r.ez); q.setFromEuler(e); m4.compose(v.set(r.x, r.y, r.z), q, sc.set(r.sx, r.sy, r.sz)); rocks.setMatrixAt(i, m4); tc.setHSL(0.09, 0.1, r.l); rocks.setColorAt(i, tc); });
	rocks.castShadow = rocks.receiveShadow = true; group.add(rocks);
	const G = grassGeometries(), leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), kinds = ['green', 'dry', 'reed', 'fern', 'flower'], FL = [0xffffff, 0xfff0a0, 0xd8b8ff, 0xffc0d8, 0xffa070];
	kinds.forEach((k, ki) => {
		const list = S.tufts.filter(t => t.kind === ki); if (!list.length) return;
		const mesh = new THREE.InstancedMesh(G[k], leafMat, list.length);
		list.forEach((t, i) => { e.set(0, t.ry, 0); q.setFromEuler(e); m4.compose(v.set(t.x, t.y, t.z), q, sc.set(t.sc, t.sc * t.sy, t.sc)); mesh.setMatrixAt(i, m4); if (ki === 4) tc.set(FL[Math.floor(t.v * FL.length) % FL.length]); else tc.setScalar(0.82 + t.v * 0.4); mesh.setColorAt(i, tc); });
		mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh);
	});

	// 입구 문
	const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 1 });
	{ const p = trailPoint(0), g = new THREE.Group(), post = x => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7, 0.8), wood); m.position.set(x, 3.5, 0); m.castShadow = true; g.add(m); };
		post(-5); post(5); const beam = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.8, 0.9), wood); beam.position.set(0, 7, 0); g.add(beam);
		const sign = new THREE.Mesh(new THREE.BoxGeometry(6, 1.3, 0.3), new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 1 })); sign.position.set(0, 5.6, 0); g.add(sign);
		const q2 = trailPoint(0.004); g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(-(q2.x - p.x), -(q2.z - p.z)) + Math.PI; group.add(g); }

	// 동굴 입구(산비탈 바위 아치 + 어두운 입구 + 횃불)
	{ const cave = caveSite(), cg = new THREE.Group(); cg.position.set(cave.x, cave.y, cave.z); cg.rotation.y = cave.facing; group.add(cg);
		const rockM = texturize(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), T.rock, 1.4, [1, 1], true);
		const mass = new THREE.Mesh(new THREE.IcosahedronGeometry(11, 1), rockM); mass.scale.set(1.2, 0.95, 0.9); mass.position.set(0, 6, -7); mass.castShadow = true; cg.add(mass);
		const hole = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x050505 })); hole.scale.set(1, 1.25, 1); hole.position.set(0, 0.2, 3.4); cg.add(hole);
		for (const sd of [-1, 1]) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), rockM); b.position.set(sd * 5.6, 2.2, 3.4); b.rotation.set(sd, 1, 0.4); b.castShadow = true; cg.add(b);
			const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 1.8, 6), wood); t.position.set(sd * 7.5, 1.2, 6); cg.add(t);
			const f = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 })); f.position.set(sd * 7.5, 2.4, 6); f.scale.y = 1.5; cg.add(f);
			const l = new THREE.PointLight(0xff9040, 140, 28, 1.8); l.position.set(sd * 7.5, 2.8, 6.5); cg.add(l); } }

	// 정상 깃발
	{ const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 12, 6), wood); pole.position.set(0, MOUNTAIN.peak + 6, 0); group.add(pole);
		const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.4), new THREE.MeshBasicMaterial({ color: 0xff5a4a, side: THREE.DoubleSide })); fl.position.set(3.1, MOUNTAIN.peak + 10, 0); group.add(fl); }

	let acc = 1;
	return {
		update(cam, dt) {
			acc += dt; forest.tick(dt); if (acc >= 0.25) { acc = 0; forest.update(cam.position); }
			if (sun) { sun.position.set(cam.position.x - 40, cam.position.y + 70, cam.position.z + 50); sun.target.position.copy(cam.position); sun.target.updateMatrixWorld(); }
		},
	};
}
