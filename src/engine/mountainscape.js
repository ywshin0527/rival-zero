import * as THREE from 'three';
import { MOUNTAIN, terrainHeight, nearestTrail, trailPoint, caveSite, scatter, bridgeSite, trailSpot } from '../core/mountain.js';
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

	// 산길 위를 건너는 나무 다리(챕터 2 저격 보안요원 자리): 널빤지 상판 + 난간 + 땅까지 내려가는 기둥·X자 버팀대
	{ const B = bridgeSite(), g = new THREE.Group(), plankM = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.95 }), beamM = new THREE.MeshStandardMaterial({ color: 0x5a3e26, roughness: 1 });
		g.position.set(B.a.x, B.y, B.a.z); g.rotation.y = B.yaw; group.add(g); // 로컬 +z = 다리 방향(a→b)
		const L = B.len + 1.2, W = B.width, n = Math.round(L / 0.32);
		for (let i = 0; i < n; i++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(W + (i % 3 === 0 ? 0.15 : 0), 0.09, 0.28), plankM); pl.position.set((i % 2 ? 0.03 : -0.03), -0.05, -0.6 + i * (L / n)); pl.rotation.y = (i % 5 - 2) * 0.01; pl.castShadow = pl.receiveShadow = true; g.add(pl); }
		for (const sx of [-1, 1]) {
			const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, L), beamM); stringer.position.set(sx * (W / 2 - 0.1), -0.3, L / 2 - 0.6); stringer.castShadow = true; g.add(stringer);
			const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, L), beamM); rail.position.set(sx * W / 2, 1.05, L / 2 - 0.6); g.add(rail);
			const mid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, L), beamM); mid.position.set(sx * W / 2, 0.55, L / 2 - 0.6); g.add(mid);
			for (let z = -0.4; z < L - 0.6; z += 1.6) { const bal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), beamM); bal.position.set(sx * W / 2, 0.52, z); g.add(bal); }
		}
		// 기둥: 산길 가장자리 바깥(±4.6)과 아래쪽 끝에 세워 산길을 막지 않는다
		for (const off of [4.6, -4.6, -9]) {
			const s2 = trailSpot(MOUNTAIN.bridge.t, off), h = B.y - s2.y - 0.4; if (h < 0.5) continue;
			for (const sx of [-1, 1]) {
				const lx = sx * (W / 2 - 0.1), wx = s2.x + Math.cos(B.yaw) * lx, wz = s2.z - Math.sin(B.yaw) * lx, gy = terrainHeight(wx, wz), ph = B.y - 0.4 - gy + 0.6;
				const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, ph, 0.32), beamM); post.position.set(wx, gy - 0.6 + ph / 2, wz); post.rotation.y = B.yaw; post.castShadow = true; group.add(post);
			}
			const loc = new THREE.Vector3(s2.x - B.a.x, 0, s2.z - B.a.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -B.yaw), cap = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.3, 0.36), beamM); cap.position.set(0, -0.6, loc.z); g.add(cap);
			if (h > 2.5) for (const d of [-1, 1]) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.1, Math.hypot(W, Math.min(h, 4)), 0.12), beamM); br.position.set(0, -0.6 - Math.min(h, 4) / 2, loc.z + d * 0.16); br.rotation.z = d * Math.atan2(W, Math.min(h, 4)); g.add(br); }
		}
	}

	// 정상 연구소(녹슨 주조 공장 풍): 거무튀튀한 벽돌·철판 건물 + 굴뚝·배관 + 불 켜진 창 + 철제 계단·난간 통로 + 크레인에 매달린 도가니
	{ const L = MOUNTAIN.lab, g = new THREE.Group(); g.position.set(0, MOUNTAIN.peak, 0); group.add(g);
		const wall = new THREE.MeshStandardMaterial({ color: 0x6a5a50, roughness: 0.9, metalness: 0.2, emissive: 0x2a2018, emissiveIntensity: 0.9 }), rust = new THREE.MeshStandardMaterial({ color: 0x7a4a34, roughness: 0.85, metalness: 0.3, emissive: 0x2a140c }), iron = new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.6, metalness: 0.3, emissive: 0x16161a });
		const glass = new THREE.MeshBasicMaterial({ color: 0xffc060 }), lava = new THREE.MeshBasicMaterial({ color: 0xff7a24 });
		const add = (geo, mat, x, y, z, par = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
		add(new THREE.BoxGeometry(L.hx * 2, L.h, L.hz * 2), wall, 0, L.h / 2, 0);
		add(new THREE.BoxGeometry(L.hx * 2 + 0.6, 0.5, L.hz * 2 + 0.6), iron, 0, L.h + 0.25, 0);
		add(new THREE.BoxGeometry(L.hx * 1.2, 2.2, L.hz * 1.2), wall, -L.hx * 0.3, L.h + 1.6, 0); // 위층 상자
		for (const x of [-L.hx * 0.55, L.hx * 0.1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(2.2, 1.4, 0.1), glass, x, L.h + 1.7, sz * (L.hz * 0.6 + 0.05)); // 위층 창
		const chim = add(new THREE.CylinderGeometry(0.9, 1.2, 11, 12), rust, L.hx - 1.6, L.h + 5.5, -L.hz + 1.4); add(new THREE.TorusGeometry(0.95, 0.12, 6, 14), iron, L.hx - 1.6, L.h + 11, -L.hz + 1.4).rotation.x = Math.PI / 2; // 굴뚝
		for (const y of [1.6, 3.4]) add(new THREE.CylinderGeometry(0.32, 0.32, L.hx * 2 + 1, 10), rust, 0, y, -L.hz - 0.5).rotation.z = Math.PI / 2; // 뒷벽 배관
		for (const sz of [-1, 1]) for (let i = -2; i <= 2; i++) { const w = add(new THREE.BoxGeometry(1.5, 1.8, 0.08), i === 1 ? glass : iron, i * 2.7, 3.4, sz * (L.hz + 0.04)); w.castShadow = false; } // 창(하나만 불이 켜짐)
		add(new THREE.BoxGeometry(2.6, 3.4, 0.1), iron, 0, 1.7, L.hz + 0.05); add(new THREE.BoxGeometry(2.2, 0.12, 0.12), glass, 0, 3.55, L.hz + 0.12); // 철문 + 위 램프
		// 오른쪽 벽: 철제 계단 + 난간 통로
		const sx = L.hx + 1.2;
		for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(2.0, 0.12, 0.9), iron, sx, 0.5 + k * 0.5, -L.hz + 0.8 + k * 0.9 - 0.0 + 0);
		add(new THREE.BoxGeometry(2.0, 0.14, 6.5), iron, sx, 3.3, L.hz * 0.2 + 0.3); // 통로
		for (const dx of [-1, 1]) { add(new THREE.BoxGeometry(0.06, 0.06, 6.5), iron, sx + dx * 0.95, 4.3, L.hz * 0.2 + 0.3); for (let z = -2.6; z <= 3.3; z += 1.4) add(new THREE.BoxGeometry(0.06, 1.0, 0.06), iron, sx + dx * 0.95, 3.8, L.hz * 0.2 + 0.3 + z); }
		// 왼쪽: 크레인 팔 + 쇠사슬 + 기울어진 도가니(쇳물)
		const cx = -L.hx - 3.5;
		add(new THREE.CylinderGeometry(0.28, 0.4, 11, 8), iron, cx, 5.5, 0); add(new THREE.BoxGeometry(0.4, 0.4, 8), iron, cx, 11, 2.6);
		for (const dz of [-0.8, 0.8]) add(new THREE.CylinderGeometry(0.04, 0.04, 4.6, 6), iron, cx, 8.6, 5.4 + dz);
		const bk = new THREE.Group(); bk.position.set(cx, 5.8, 5.4); bk.rotation.z = 0.45; g.add(bk);
		add(new THREE.CylinderGeometry(1.5, 1.05, 2.1, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0x6a4a3a, roughness: 0.9, metalness: 0.3, side: THREE.DoubleSide, emissive: 0x2a1810 }), 0, 0, 0, bk);
		const mol = add(new THREE.CircleGeometry(1.35, 18), lava, 0, 0.55, 0, bk); mol.rotation.x = -Math.PI / 2;
		const lamp = new THREE.PointLight(0xff9a40, 120, 40, 1.6); lamp.position.set(0, 3.5, L.hz + 3); g.add(lamp); const lamp2 = new THREE.PointLight(0xff7a24, 80, 26, 1.8); lamp2.position.set(cx, 6, 5.4); g.add(lamp2); }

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
