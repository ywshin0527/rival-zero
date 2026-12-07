import * as THREE from 'three';
import { animateHumanoid } from './humanoid.js';
import { createPerson, createMonster } from './cast.js';
import { CAST, NARRATOR_NAMES } from '../core/story.js';

// 컷신 연출: 아레나 위에 등장인물을 세우고, 대사마다 카메라(클로즈업·미디엄·전경)를 움직인다. 무대는 x=18 라인.
const X = 18, V3 = THREE.Vector3;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

// 분위기: 키 라이트(그림자 O)·림 라이트·카메라 따라다니는 얼굴 보조광 색
const MOODS = {
	dawn: { key: 0xffd9b0, rim: 0x8ab8ff, fill: 0x3a4a66, cam: 0xfff0e0, ki: 90, cl: 3.2 },
	day: { key: 0xfff4e0, rim: 0xb0d0ff, fill: 0x506080, cam: 0xffffff, ki: 80, cl: 2.4 },
	dusk: { key: 0xff9a5a, rim: 0x6a7aff, fill: 0x403050, cam: 0xffd0a0, ki: 85, cl: 3.5 },
	night: { key: 0x9ab8ff, rim: 0x5a6aff, fill: 0x202a44, cam: 0xcfe0ff, ki: 70, cl: 4.5 },
};

export function createStoryCine(scene, spec = {}) {
	const names = ['나', ...(spec.cast ?? []).filter(n => n !== '나')];
	const M = MOODS[spec.mood] ?? MOODS.dawn, root = new THREE.Group(); scene.add(root);
	const chars = {};
	names.forEach(n => { const c = CAST[n]; if (!c) return; const m = c.id === 'monster' ? createMonster({ scale: c.scale }) : createPerson(c.id, { hold: spec.hold?.[n] }); root.add(m); chars[n] = { m, pos: new V3(), dead: false, k: c.scale ?? 1 }; });
	// 배치: 나는 앞쪽, 다른 사람들은 마주 보고 선다 (사람이 1명이면 가운데에서 마주 봄)
	const others = names.slice(1).filter(n => chars[n]);
	chars['나'].pos.set(X, 0, 4.2);
	others.forEach((n, i) => chars[n].pos.set(X + (i - (others.length - 1) / 2) * 1.8, 0, 1.4 - (chars[n].k - 1) * 1.1)); // 거대한 괴물은 뒤로 물려 세운다
	const target = others.length ? chars[others[0]].pos : new V3(X, 0, -3);
	for (const [n, c] of Object.entries(chars)) { c.m.position.copy(c.pos); c.m.rotation.y = n === '나' ? facing(c.pos, target) : facing(c.pos, chars['나'].pos); }
	// 조명: 그림자를 만드는 키 스포트 + 림 + 하늘빛 필 + 카메라 보조광
	root.add(new THREE.HemisphereLight(M.fill, 0x151515, 0.9));
	const key = new THREE.SpotLight(M.key, M.ki, 30, 0.7, 0.6, 1.2); key.position.set(X - 4, 5.5, 8.5); key.target.position.set(X, 1.3, 2.8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4;
	root.add(key, key.target);
	const rim = new THREE.PointLight(M.rim, 38, 16, 1.6); rim.position.set(X + 3.4, 3.4, -1.5); root.add(rim);
	const camL = new THREE.PointLight(M.cam, M.cl, 6, 1.7); root.add(camL);
	let shot = { kind: 'establish' }, t = 0, T = 0, spark = 0, sparkAt = null, flashT = 0;
	const flash = new THREE.PointLight(0xffe0a0, 0, 9, 1.6); root.add(flash); // 총구 불꽃·팔 스파크용 순간 조명
	// 로봇 팔: 아랫팔을 금속 뼈대와 끊어진 전선으로 바꾸고, 주황색 불꽃을 튀긴다
	const metal = new THREE.MeshStandardMaterial({ color: 0x8a929c, roughness: 0.3, metalness: 0.95 }), glow = new THREE.MeshBasicMaterial({ color: 0xffb030 });
	function breakArm(arm) {
		const fore = arm.userData.fore; fore.children.slice().forEach(o => fore.remove(o));
		const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.26, 10), metal); bone.position.set(0, -0.13, 0); bone.castShadow = true; fore.add(bone);
		for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.14, 3, 5), new THREE.MeshStandardMaterial({ color: [0xd03a2a, 0x2a6ad0, 0xe0c030][i] })); w.position.set((i - 1) * 0.02, -0.3, 0.01); w.rotation.z = (i - 1) * 0.5; fore.add(w); }
		const sp = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), glow); sp.position.set(0, -0.26, 0.03); fore.add(sp); arm.userData.spark = sp;
		arm.rotation.z = -0.35; fore.rotation.x = -0.6; arm.userData.broken = true; // 팔이 축 늘어짐(애니메이션이 덮어쓰지 않게 표시)
	}
	const headOf = n => { const c = chars[n]; return c ? new V3(c.pos.x, 1.62 * c.k * (c.k > 1 ? 0.88 : 1), c.pos.z) : new V3(X, 1.6, 2); };
	const camFor = (kind, who, s) => {
		if ((kind === 'cu' || kind === 'med') && chars[who]) {
			const P = headOf(who), A = who === '나' ? target : chars['나'].pos;
			const dir = new V3(A.x - P.x, 0, A.z - P.z).normalize(), side = new V3(-dir.z, 0, dir.x);
			const K = chars[who].k, D = (kind === 'cu' ? lerp(1.9, 1.5, s) : lerp(3.2, 2.7, s)) * K;
			const cp = P.clone().addScaledVector(dir, D).addScaledVector(side, (kind === 'cu' ? 0.42 : 0.7) * K); cp.y = K > 1 ? 1.4 : P.y + (kind === 'cu' ? -0.03 : 0.04); // 괴물은 사람 눈높이에서 올려다본다
			const look = P.clone(); look.y -= (kind === 'cu' ? 0.03 : 0.16) * K;
			return { p: cp.toArray(), l: look.toArray(), fov: kind === 'cu' ? 30 : 38 };
		}
		if (kind === 'establish') return { p: [X - lerp(18, 8, s), lerp(7, 3.2, s), lerp(14, 9, s)], l: [X, 1.6, 2.5], fov: 52 };
		if (kind === 'crane') { const a = lerp(2.4, 3.4, s); return { p: [X + Math.cos(a) * 8, lerp(3, 6, s), 2.5 + Math.sin(a) * 8], l: [X, 1.8, 2.5], fov: 48 }; }
		if (kind === 'low') return { p: [X - 3, 0.5, lerp(8, 7, s)], l: [X, 1.7, 2.6], fov: 50 };
		return { p: [X - lerp(8, 6.5, s), 1.9, 3], l: [X, 1.5, 2.6], fov: 48 };
	};
	return {
		has: n => !!chars[n],
		shot(id) { shot = typeof id === 'string' ? { id } : id; t = 0; },
		act(a) {
			if (!a) return; const [n, what] = a.split(':'), c = chars[n]; if (!c) return;
			if (what === 'fall') c.dead = true;
			else if (what === 'robot') { breakArm(c.m.userData.armR); spark = 2.2; sparkAt = c.m.localToWorld(new V3(0.3, 1.0, 0.3)); flash.color.set(0xffb060); flash.position.copy(sparkAt); }
			else if (what === 'shoot') { flashT = 0.18; flash.color.set(0xffe0a0); flash.position.copy(c.m.localToWorld(new V3(0.15, 1.2, 0.9))); c.m.userData.torso.rotation.x = -0.12; }
		},
		update(dt, camera) {
			t += dt; T += dt;
			const s = ease(Math.min(1, t / 7));
			for (const [n, c] of Object.entries(chars)) { animateHumanoid(c.m, dt, 0, c.dead); c.m.userData.head.rotation.x = Math.sin(T * 0.7 + n.length) * 0.02; c.m.userData.torso.scale.y = 1 + Math.sin(T * 1.4) * 0.006; } // 숨쉬기
			if (flashT > 0) { flashT -= dt; flash.intensity = flashT > 0 ? 120 : 0; } else if (spark > 0) { spark -= dt; flash.intensity = spark > 0 ? (Math.random() < 0.5 ? 40 : 6) : 0; } // 팔 스파크는 깜박인다
			const [kind, who] = (shot.id ?? 'wide').split(':'), c = camFor(kind, who, s), k = performance.now() / 1000;
			camera.position.set(c.p[0] + Math.sin(k * 0.9) * 0.01, c.p[1] + Math.cos(k * 1.3) * 0.008, c.p[2]);
			camera.lookAt(c.l[0], c.l[1], c.l[2]); camL.position.copy(camera.position);
			if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
		},
		dispose() { scene.remove(root); },
	};
}
