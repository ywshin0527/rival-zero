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
	names.forEach(n => { const c = CAST[n]; if (!c) return; const m = c.id === 'monster' ? createMonster({ scale: c.scale }) : createPerson(c.id, { hold: spec.hold?.[n] }); if (c.scale && c.id !== 'monster') m.scale.setScalar(c.scale); root.add(m); chars[n] = { m, pos: new V3(), dead: false, k: c.scale ?? 1 }; });
	// 배치: 나는 앞쪽, 다른 사람들은 마주 보고 선다 (사람이 1명이면 가운데에서 마주 봄)
	const others = names.slice(1).filter(n => chars[n]);
	chars['나'].pos.set(X, 0, 4.2);
	others.forEach((n, i) => chars[n].pos.set(X + (i - (others.length - 1) / 2) * 1.8, 0, 1.4 - (chars[n].k - 1) * 1.1)); // 거대한 괴물은 뒤로 물려 세운다
	const target = others.length ? chars[others[0]].pos : new V3(X, 0, -3);
	for (const [n, c] of Object.entries(chars)) { c.m.position.copy(c.pos); c.m.rotation.y = n === '나' ? facing(c.pos, target) : facing(c.pos, chars['나'].pos); }
	// 상황극 연출: 시작하자마자 모두 걸어 들어온다(나는 앞에서, 상대는 안쪽에서). 괴물처럼 큰 인물은 제자리.
	for (const [n, c] of Object.entries(chars)) { c.goal = c.pos.clone(); c.say = false; c.gest = null; c.walkV = 2.4; c.look = null; if (spec.entrance !== false && c.k <= 1) { c.pos.z += n === '나' ? 7 : -7; c.pos.x += n === '나' ? 2 : (n.length % 2 ? 2.5 : -2.5); c.m.position.copy(c.pos); } }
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
	// 피: 가슴(심장 쪽)에 번지는 얼룩 + 손가락 사이로 떨어지는 핏방울 + 쓰러진 뒤 바닥에 천천히 퍼지는 웅덩이
	const bloodM = new THREE.MeshStandardMaterial({ color: 0x6a0408, roughness: 0.25, metalness: 0.05 }), poolM = new THREE.MeshStandardMaterial({ color: 0x7a0a0e, emissive: 0x200000, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
	const drops = [], dropGeo = new THREE.SphereGeometry(0.012, 6, 5), V = new V3();
	function bleed(c) {
		const t = c.m.userData.torso, stain = new THREE.Group(); t.add(stain); stain.position.set(0.075, 0.15, 0.11); // 왼쪽 가슴(정면 +z, 몸 기준 왼쪽 = +x)
		for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.04 + Math.random() * 0.035, 10, 8), bloodM); b.scale.z = 0.18; b.position.set((Math.random() - 0.5) * (i < 4 ? 0.09 : 0.05), i < 4 ? (Math.random() - 0.5) * 0.06 : -((i - 3) / 6) * 0.3 - Math.random() * 0.03, 0); stain.add(b); } // 번진 자국 + 아래로 흘러내린 줄기 // 아래로 흘러내린 자국
		stain.scale.setScalar(0.01);
		const pool = new THREE.Group(); root.add(pool); pool.visible = false;
		for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.3 + Math.random() * 0.25, 28), poolM); p.rotation.x = -Math.PI / 2; p.position.set((Math.random() - 0.5) * 0.4, 0.004 + i * 0.0005, (Math.random() - 0.5) * 0.4); pool.add(p); }
		c.bleed = { t: 0, stain, pool, dripT: 0, sway: Math.random() * 6 };
		spark = 0; flashT = 0.12; flash.color.set(0xff3020); flash.position.copy(c.m.localToWorld(new V3(0.07, 1.3, 0.3)));
		for (let i = 0; i < 14; i++) { const d = new THREE.Mesh(dropGeo, bloodM); stain.getWorldPosition(d.position); root.add(d); const back = new V3(0, 0, -1).applyQuaternion(c.m.quaternion); drops.push({ m: d, v: new V3(back.x * (1 + Math.random() * 2) + (Math.random() - 0.5), 0.5 + Math.random() * 1.5, back.z * (1 + Math.random() * 2) + (Math.random() - 0.5)) }); } // 맞는 순간 등 뒤로 튀는 피
	}
	function updateBleed(c, dt) {
		const B = c.bleed; B.t += dt; const u = c.m.userData;
		B.stain.scale.setScalar(Math.min(1, 0.15 + B.t * 0.35) * (1 + Math.min(1, B.t / 6) * 0.8));
		if (!c.dead) { // 가슴을 움켜쥐고 비틀거린다: 왼손은 가슴, 상체는 숙이고 무릎이 떨린다
			const k = Math.min(1, B.t * 3), w = Math.sin(T * 2.3 + B.sway);
			if (!u.armL.userData.broken) { u.armL.rotation.x = -0.45 * k; u.armL.rotation.z = -0.3 * k; if (u.armL.userData.fore) u.armL.userData.fore.rotation.x = -1.95 * k; } // 손바닥으로 가슴을 누른다
			const R = u.rig; if (R) { R.spine.rotation.x += 0.32 * k + w * 0.03; R.spine.rotation.z += w * 0.04; R.pelvis.position.y -= 0.06 * k + Math.abs(w) * 0.02; R.pelvis.position.z -= Math.min(0.25, B.t * 0.3); }
			for (const leg of [u.legL, u.legR]) if (leg.userData.knee) leg.userData.knee.rotation.x += 0.25 * k + Math.max(0, w) * 0.1;
			u.head.rotation.x = 0.35 * k;
			B.dripT -= dt; if (B.dripT <= 0) { B.dripT = 0.12 + Math.random() * 0.25; const d = new THREE.Mesh(dropGeo, bloodM); B.stain.getWorldPosition(d.position); d.position.y -= 0.12; root.add(d); drops.push({ m: d, v: new V3((Math.random() - 0.5) * 0.1, -0.2, (Math.random() - 0.5) * 0.1) }); }
		} else { // 쓰러진 뒤: 가슴 아래 바닥에 피 웅덩이가 천천히 넓어진다
			B.dead = (B.dead ?? 0) + dt;
			if (B.dead > 0.9) { if (!B.pool.visible) { B.stain.getWorldPosition(V); B.pool.position.set(V.x, 0, V.z); B.pool.visible = true; } const r = Math.min(1.6, 0.1 + (B.dead - 0.9) * 0.22); B.pool.scale.set(r, 1, r * 0.85); }
		}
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
	// 걸어서 목표 지점으로 이동하고, 도착하면 말하는 사람(없으면 상대)을 바라본다. 이동 중이면 true.
	function stage(n, c, dt) {
		if (c.dead) return false;
		const dx = c.goal.x - c.pos.x, dz = c.goal.z - c.pos.z, d = Math.hypot(dx, dz);
		let want;
		if (d > 0.06) { const st = Math.min(d, c.walkV * dt); c.pos.x += dx / d * st; c.pos.z += dz / d * st; c.m.position.copy(c.pos); want = Math.atan2(dx, dz); }
		else { const to = c.look ?? (speaker && speaker !== n && chars[speaker] ? chars[speaker].pos : n === '나' ? target : chars['나'].pos); want = facing(c.pos, to); }
		let df = want - c.m.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); c.m.rotation.y += df * Math.min(1, dt * (d > 0.06 ? 8 : 4));
		return d > 0.06;
	}
	// 몸짓: 말하는 사람은 손짓·고개짓, 듣는 사람은 끄덕임. 지정 동작(wave/point/nod/shrug)은 잠깐 덮어쓴다. 무기를 든 팔·부서진 팔은 건드리지 않는다.
	function gesture(n, c, dt, moving) {
		const u = c.m.userData, head = u.head, talk = speaker === n, free = a => !a.userData.broken && !u.holding;
		if (moving || c.k > 1) return;
		head.rotation.x += talk ? Math.sin(T * 5.3 + n.length) * 0.05 : Math.max(0, Math.sin(T * 1.9 + n.length * 2)) * 0.05; head.rotation.y = talk ? Math.sin(T * 2.1) * 0.12 : 0.06;
		if (talk && free(u.armR)) { const k = 0.5 + 0.5 * Math.sin(T * 3.1); u.armR.rotation.x = -0.55 - k * 0.45; u.armR.rotation.z = -0.25; if (u.armR.userData.fore) u.armR.userData.fore.rotation.x = -0.9 - k * 0.5; if (u.rig) u.rig.spine.rotation.y += Math.sin(T * 1.6) * 0.06; }
		if (talk && free(u.armL) && !u.armL.userData.broken) { const k = 0.5 + 0.5 * Math.sin(T * 2.6 + 1.5); u.armL.rotation.x = -0.35 - k * 0.3; u.armL.rotation.z = 0.2; if (u.armL.userData.fore) u.armL.userData.fore.rotation.x = -0.7 - k * 0.4; }
		const g = c.gest; if (!g) return; g.t += dt; const w = Math.sin(Math.min(1, g.t / g.T) * Math.PI), a = g.arm === 'L' ? u.armL : u.armR, f = a.userData.fore;
		if (g.t >= g.T) { c.gest = null; return; }
		if (g.kind === 'wave' && free(a)) { a.rotation.x = -2.5 * w; a.rotation.z = (g.arm === 'L' ? 1 : -1) * 0.3; if (f) f.rotation.x = -0.4 - Math.sin(g.t * 14) * 0.35 * w; }
		else if (g.kind === 'point' && free(a)) { a.rotation.x = -1.5 * w; a.rotation.z = (g.arm === 'L' ? 1 : -1) * 0.1; if (f) f.rotation.x = -0.1; }
		else if (g.kind === 'nod') head.rotation.x += Math.sin(g.t * 9) * 0.18 * w;
		else if (g.kind === 'shrug') { for (const q of [u.armL, u.armR]) if (free(q)) { q.rotation.x = -0.5 * w; q.rotation.z = (q === u.armL ? 1 : -1) * 0.5 * w; if (q.userData.fore) q.userData.fore.rotation.x = -1.2 * w; } head.rotation.z = 0.12 * w; }
		else if (g.kind === 'turn') { head.rotation.y = 0.5 * w; }
	}
	let speaker = null;
	return {
		has: n => !!chars[n],
		say(n) { speaker = chars[n] ? n : null; },
		shot(id) { shot = typeof id === 'string' ? { id } : id; t = 0; },
		act(a) {
			if (!a) return; const [n, what] = a.split(':'), c = chars[n]; if (!c) return;
			if (what === 'fall') c.dead = true;
			else if (what === 'come' || what === 'run' || what === 'back') { // 상대(나/마주 선 사람) 쪽으로 다가가거나 물러난다
				const o = n === '나' ? target : chars['나'].pos, dx = o.x - c.goal.x, dz = o.z - c.goal.z, d = Math.hypot(dx, dz) || 1, s = what === 'back' ? -2.2 : Math.max(0, d - 1.5);
				c.goal.x += dx / d * s; c.goal.z += dz / d * s; c.walkV = what === 'run' ? 5.2 : 2.4; }
			else if (['wave', 'point', 'nod', 'shrug', 'turn'].includes(what)) c.gest = { kind: what, t: 0, T: what === 'nod' ? 1.0 : 1.8, arm: 'R' };
			else if (what === 'bleed') { c.aim = false; bleed(c); }
			else if (what === 'aim') c.aim = true; // 조종당해 왼손을 들어 나를 겨눈다
			else if (what === 'robot') { breakArm(c.m.userData.armR); spark = 2.2; sparkAt = c.m.localToWorld(new V3(0.3, 1.0, 0.3)); flash.color.set(0xffb060); flash.position.copy(sparkAt); }
			else if (what === 'shoot') { flashT = 0.18; flash.color.set(0xffe0a0); flash.position.copy(c.m.localToWorld(new V3(0.15, 1.2, 0.9))); c.m.userData.torso.rotation.x = -0.12; }
		},
		update(dt, camera) {
			t += dt; T += dt;
			const s = ease(Math.min(1, t / 7));
			for (const d of drops.slice()) { d.v.y -= 9.8 * dt; d.m.position.addScaledVector(d.v, dt); if (d.m.position.y <= 0.01) { d.m.position.y = 0.006; d.m.scale.set(2.5, 0.15, 2.5); drops.splice(drops.indexOf(d), 1); } } // 핏방울이 떨어져 바닥에 번진다
			for (const [n, c] of Object.entries(chars)) { const moving = stage(n, c, dt); animateHumanoid(c.m, dt, moving ? c.walkV : 0, c.dead); if (!c.dead && !c.bleed && !c.aim) gesture(n, c, dt, moving); c.m.userData.head.rotation.x = Math.sin(T * 0.7 + n.length) * 0.02; c.m.userData.torso.scale.y = 1 + Math.sin(T * 1.4) * (c.bleed ? 0.02 : 0.006); if (c.bleed) updateBleed(c, dt); else if (c.aim) { const a = c.m.userData.armL; a.rotation.x = -1.45 + Math.sin(T * 9) * 0.03; a.rotation.z = -0.12; if (a.userData.fore) a.userData.fore.rotation.x = -0.05; c.m.userData.head.rotation.x = -0.05; } } // 숨쉬기
			if (flashT > 0) { flashT -= dt; flash.intensity = flashT > 0 ? 120 : 0; } else if (spark > 0) { spark -= dt; flash.intensity = spark > 0 ? (Math.random() < 0.5 ? 40 : 6) : 0; } // 팔 스파크는 깜박인다
			const [kind, who] = (shot.id ?? 'wide').split(':'), c = camFor(kind, who, s), k = performance.now() / 1000;
			camera.position.set(c.p[0] + Math.sin(k * 0.9) * 0.01, c.p[1] + Math.cos(k * 1.3) * 0.008, c.p[2]);
			camera.lookAt(c.l[0], c.l[1], c.l[2]); camL.position.copy(camera.position);
			if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
		},
		dispose() { scene.remove(root); },
	};
}
