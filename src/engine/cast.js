import * as THREE from 'three';

// 스토리 등장인물 모델: 실제 사람 비율(약 7.5등신), 눈(흰자·홍채·눈꺼풀)·코·입술·귀가 있는 얼굴, 직물 질감 옷, 머리카락 뭉치.
// 기존 createHumanoid 와 같은 userData(legL/legR/armL/armR/torso/head)를 가져서 animateHumanoid·봇 메시로 그대로 쓸 수 있다. 정면 = +z.
const ROLES = {
	me: { skin: 0xd9ad88, hair: 0x15110e, hairStyle: 'short', top: 0x4a5560, topAccent: 0xe8ecef, pants: 0x1f232b, shoes: 0xe4e4e4, iris: 0x3a2a1c, kind: 'jacket' },
	friend: { skin: 0xe8c3a0, hair: 0x4a3020, hairStyle: 'swoop', top: 0x2f5fa8, topAccent: 0x1c3a6e, pants: 0x3a3f4a, shoes: 0x2a2a2e, iris: 0x4a6a8a, kind: 'hoodie' },
	monster: { skin: 0x5a4a48, hair: 0x120c0c, hairStyle: 'cap', top: 0x3a2c2c, topAccent: 0x241a1a, pants: 0x2a2020, shoes: 0x1a1212, iris: 0xaa2010, kind: 'jacket', vest: false },
	guard: { skin: 0xc9a384, hair: 0x101010, hairStyle: 'cap', top: 0x1a1d22, topAccent: 0x3a3f48, pants: 0x16181c, shoes: 0x0c0c0e, iris: 0x2a1c14, kind: 'tactical', vest: true },
};

function fabric(color, scale = 1) { // 직물 무늬(가는 격자 + 잡음)를 색에 곱하는 작은 텍스처
	const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
	const col = new THREE.Color(color); g.fillStyle = '#' + col.getHexString(); g.fillRect(0, 0, 64, 64);
	for (let i = 0; i < 700; i++) { const v = Math.random() * 40 - 20; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 260})`; g.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); }
	g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; for (let i = 0; i < 64; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2 * scale, 2 * scale); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createPerson(roleId, opts = {}) {
	const R = ROLES[roleId] ?? ROLES.me, tint = opts.tint, root = new THREE.Group();
	const skinM = new THREE.MeshPhysicalMaterial({ color: R.skin, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color(0xffb09a), sheenRoughness: 0.5, clearcoat: 0.04 });
	const cloth = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: 0xffffff, map: fabric(c), roughness: r, metalness: 0.02 });
	const topM = cloth(tint ?? R.top), accM = cloth(R.topAccent), pantsM = cloth(R.pants, 0.8);
	const shoeM = new THREE.MeshStandardMaterial({ color: R.shoes, roughness: 0.6, metalness: 0.05 }), hairM = new THREE.MeshStandardMaterial({ color: R.hair, roughness: 0.5, metalness: 0.1 });
	const dark = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.5, metalness: 0.4 });
	const mk = (g, m, x, y, z, parent = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };

	// 다리 + 신발
	const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-0.1, 0.92, 0); legR.position.set(0.1, 0.92, 0);
	for (const l of [legL, legR]) {
		mk(new THREE.CapsuleGeometry(0.075, 0.5, 5, 12), pantsM, 0, -0.27, 0, l).scale.set(1, 1, 1.05); // 허벅지
		mk(new THREE.CapsuleGeometry(0.058, 0.4, 5, 12), pantsM, 0, -0.7, 0.01, l); // 정강이
		const shoe = mk(new THREE.CapsuleGeometry(0.052, 0.17, 4, 10), shoeM, 0, -0.9, 0.07, l); shoe.rotation.x = Math.PI / 2;
		mk(new THREE.BoxGeometry(0.1, 0.02, 0.26), dark, 0, -0.945, 0.07, l);
		root.add(l);
	}
	// 몸통
	const torso = new THREE.Group(); torso.position.set(0, 1.22, 0); root.add(torso);
	const chest = mk(new THREE.CapsuleGeometry(0.15, 0.3, 6, 16), topM, 0, 0.02, 0, torso); chest.scale.set(1.38, 1, 0.84);
	mk(new THREE.CapsuleGeometry(0.135, 0.18, 5, 12), topM, 0, -0.24, 0, torso).scale.set(1.3, 1, 0.85); // 허리
	mk(new THREE.BoxGeometry(0.34, 0.035, 0.22), dark, 0, -0.34, 0, torso); // 벨트
	for (const sx of [-1, 1]) mk(new THREE.SphereGeometry(0.075, 14, 12), topM, sx * 0.205, 0.2, 0, torso); // 어깨
	if (R.kind === 'jacket') { mk(new THREE.BoxGeometry(0.02, 0.5, 0.012), accM, 0, 0.0, 0.135, torso); for (const sx of [-1, 1]) mk(new THREE.BoxGeometry(0.015, 0.4, 0.012), accM, sx * 0.19, 0.0, 0.07, torso).rotation.z = sx * 0.05; }
	if (R.kind === 'hoodie') { const hd = mk(new THREE.TorusGeometry(0.085, 0.03, 10, 20, Math.PI * 1.3), topM, 0, 0.27, -0.03, torso); hd.rotation.set(Math.PI / 2.3, 0, Math.PI * 0.35); mk(new THREE.BoxGeometry(0.18, 0.08, 0.02), accM, 0, -0.12, 0.13, torso); }
	if (R.vest) { mk(new THREE.BoxGeometry(0.34, 0.34, 0.2), accM, 0, 0.05, 0.01, torso); for (const sx of [-1, 1]) mk(new THREE.BoxGeometry(0.07, 0.1, 0.05), dark, sx * 0.09, -0.05, 0.12, torso); mk(new THREE.BoxGeometry(0.1, 0.04, 0.02), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.5 }), 0.08, 0.17, 0.115, torso); }

	// 머리: 두개골 + 턱 + 코 + 입술 + 눈 + 귀 + 목
	const head = new THREE.Group(); head.position.set(0, 1.63, 0); root.add(head);
	mk(new THREE.CylinderGeometry(0.052, 0.058, 0.13, 14), skinM, 0, -0.12, 0, head);
	mk(new THREE.SphereGeometry(0.105, 28, 22), skinM, 0, 0.0, 0, head).scale.set(0.9, 1.16, 1.02); // 두개골
	mk(new THREE.SphereGeometry(0.075, 18, 14), skinM, 0, -0.07, 0.035, head).scale.set(0.95, 0.85, 0.92); // 턱
	for (const sx of [-1, 1]) {
		mk(new THREE.SphereGeometry(0.022, 12, 10), skinM, sx * 0.093, -0.005, -0.005, head).scale.set(0.45, 1.1, 0.7); // 귀
		mk(new THREE.SphereGeometry(0.03, 12, 10), skinM, sx * 0.05, -0.03, 0.085, head).scale.set(1.1, 0.8, 0.5); // 광대·볼
		const eye = new THREE.Group(); eye.position.set(sx * 0.037, 0.016, 0.092); head.add(eye);
		mk(new THREE.SphereGeometry(0.0145, 14, 12), new THREE.MeshStandardMaterial({ color: 0xf2eee8, roughness: 0.2 }), 0, 0, 0, eye).scale.set(1.15, 0.8, 0.6);
		mk(new THREE.SphereGeometry(0.0078, 12, 10), new THREE.MeshStandardMaterial({ color: R.iris, roughness: 0.25 }), 0, 0, 0.007, eye);
		mk(new THREE.SphereGeometry(0.0038, 8, 8), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 0, 0.0115, eye);
		mk(new THREE.SphereGeometry(0.0026, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.003, 0.003, 0.0125, eye);
		mk(new THREE.SphereGeometry(0.0155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), skinM, 0, 0.0035, 0.002, eye).scale.set(1.18, 0.9, 0.7); // 윗눈꺼풀
		const br = mk(new THREE.CapsuleGeometry(0.0045, 0.04, 3, 6), hairM, sx * 0.042, 0.047, 0.094, head); br.rotation.z = Math.PI / 2 + sx * 0.12; // 눈썹
	}
	mk(new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), skinM, 0, 0.005, 0.1, head).rotation.x = -0.15; // 콧대
	mk(new THREE.SphereGeometry(0.016, 12, 10), skinM, 0, -0.027, 0.108, head).scale.set(1.2, 0.85, 0.9); // 코끝
	mk(new THREE.CapsuleGeometry(0.005, 0.03, 3, 8), new THREE.MeshStandardMaterial({ color: 0xa8584e, roughness: 0.4 }), 0, -0.058, 0.094, head).rotation.z = Math.PI / 2; // 윗입술
	mk(new THREE.CapsuleGeometry(0.0058, 0.026, 3, 8), new THREE.MeshStandardMaterial({ color: 0xb8685c, roughness: 0.4 }), 0, -0.068, 0.092, head).rotation.z = Math.PI / 2; // 아랫입술
	// 머리카락
	if (R.hairStyle !== 'cap') {
		mk(new THREE.SphereGeometry(0.113, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), hairM, 0, 0.012, -0.008, head).scale.set(0.93, 1.16, 1.06);
		let seed = roleId === 'me' ? 11 : 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < 26; i++) {
			const a = rnd() * Math.PI * 2, e = 0.2 + rnd() * 0.8, dir = new THREE.Vector3(Math.cos(a) * Math.sin(e * 1.3), Math.cos(e * 1.3), Math.sin(a) * Math.sin(e * 1.3));
			if (dir.z > 0.2 && dir.y < 0.9) continue;
			const t = mk(new THREE.CapsuleGeometry(0.014, 0.05 + rnd() * 0.04, 3, 6), hairM, dir.x * 0.1, dir.y * 0.125 + 0.012, dir.z * 0.105, head);
			t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
		}
		if (R.hairStyle === 'swoop') { const f = mk(new THREE.CapsuleGeometry(0.02, 0.1, 4, 8), hairM, 0.03, 0.105, 0.075, head); f.rotation.set(1.1, 0, 0.9); }
		else for (const sx of [-1, 1]) { const f = mk(new THREE.CapsuleGeometry(0.014, 0.05, 3, 6), hairM, sx * 0.03, 0.105, 0.082, head); f.rotation.set(1.2, 0, sx * 0.5); }
	} else { // 보안요원 모자
		mk(new THREE.SphereGeometry(0.118, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), dark, 0, 0.02, -0.005, head).scale.set(0.95, 1.1, 1.08);
		mk(new THREE.BoxGeometry(0.17, 0.008, 0.075), dark, 0, 0.045, 0.12, head).rotation.x = 0.12;
	}

	// 팔
	const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.225, 1.43, 0); armR.position.set(0.225, 1.43, 0);
	for (const a of [armL, armR]) {
		mk(new THREE.CapsuleGeometry(0.047, 0.26, 5, 10), R.kind === 'tactical' ? topM : topM, 0, -0.17, 0, a); // 윗팔
		const fore = new THREE.Group(); fore.position.set(0, -0.33, 0); a.add(fore); a.userData.fore = fore;
		mk(new THREE.CapsuleGeometry(0.04, 0.24, 5, 10), R.kind === 'jacket' || R.kind === 'tactical' || R.kind === 'hoodie' ? topM : skinM, 0, -0.14, 0, fore); // 아랫팔
		mk(new THREE.SphereGeometry(0.042, 12, 10), skinM, 0, -0.3, 0, fore).scale.set(0.85, 1.15, 0.7); // 손
	}
	// 들고 있는 것
	const hold = new THREE.Group(); hold.position.set(0.02, -0.3, 0.05); armR.userData.fore.add(hold);
	if (opts.hold === 'katana') {
		mk(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 }), 0, 0, 0, hold);
		mk(new THREE.CylinderGeometry(0.04, 0.04, 0.008, 18), new THREE.MeshStandardMaterial({ color: 0x3a3320, roughness: 0.4, metalness: 0.8 }), 0, 0.105, 0, hold);
		mk(new THREE.BoxGeometry(0.008, 0.78, 0.028), new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.15, metalness: 1 }), 0, 0.5, 0, hold);
		hold.rotation.set(Math.PI / 2 * 0.85, 0, 0); hold.position.set(0.02, -0.3, 0.1);
	} else if (opts.hold === 'rifle') {
		mk(new THREE.BoxGeometry(0.06, 0.08, 0.7), dark, 0, 0, -0.1, hold); mk(new THREE.BoxGeometry(0.04, 0.06, 0.22), dark, 0, -0.01, 0.4, hold); mk(new THREE.BoxGeometry(0.035, 0.12, 0.06), dark, 0, -0.09, 0.05, hold);
		hold.rotation.set(0, 0, 0); hold.position.set(0.0, -0.3, 0.1);
	}
	if (opts.hold) { armR.rotation.x = -1.15; armL.rotation.x = -0.9; armL.rotation.y = 0.35; armR.userData.fore.rotation.x = -0.35; }
	else { armR.rotation.z = -0.06; armL.rotation.z = 0.06; armR.userData.fore.rotation.x = -0.12; armL.userData.fore.rotation.x = -0.12; }
	root.userData = { legL, legR, armL, armR, torso, head, phase: 0, dead: 0, hold };
	return root;
}

// 스토리 괴물: 사람 모델을 키우고 피부를 어둡게, 뿔·빛나는 눈·큰 손톱을 붙인다. scale 은 키 배율.
export function createMonster(opts = {}) {
	const k = opts.scale ?? 2.3, m = createPerson('monster', { hold: null });
	const mat = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: e, emissiveIntensity: e ? 2.2 : 0 });
	const head = m.userData.head;
	for (const sx of [-1, 1]) {
		const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 8), mat(0xe8dcc0)); horn.position.set(sx * 0.09, 0.14, 0.0); horn.rotation.z = -sx * 0.5; horn.castShadow = true; head.add(horn);
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), mat(0xff2a10, 0xff2a10)); eye.position.set(sx * 0.045, 0.02, 0.1); head.add(eye);
	}
	for (const arm of [m.userData.armL, m.userData.armR]) {
		for (let i = -1; i <= 1; i++) { const claw = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.1, 6), mat(0xe8dcc0)); claw.position.set(i * 0.025, -0.38, 0.02); claw.rotation.x = Math.PI; arm.userData.fore.add(claw); }
	}
	m.scale.setScalar(k); m.userData.monster = true;
	return m;
}
