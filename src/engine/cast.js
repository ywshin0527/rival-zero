import * as THREE from 'three';

// 스토리 등장인물 모델: 실제 사람 비율(약 7.5등신), 눈(흰자·홍채·눈꺼풀)·코·입술·귀가 있는 얼굴, 직물 질감 옷, 머리카락 뭉치.
// 기존 createHumanoid 와 같은 userData(legL/legR/armL/armR/torso/head)를 가져서 animateHumanoid·봇 메시로 그대로 쓸 수 있다. 정면 = +z.
const ROLES = {
	me: { skin: 0xd9ad88, hair: 0x15110e, hairStyle: 'short', top: 0x4a5560, topAccent: 0xe8ecef, pants: 0x1f232b, shoes: 0xe4e4e4, iris: 0x3a2a1c, helm: 0xdfe6ee, visor: 0x6ad0ff, kind: 'jacket' },
	friend: { skin: 0xe8c3a0, hair: 0x4a3020, hairStyle: 'swoop', top: 0x2f5fa8, topAccent: 0x1c3a6e, pants: 0x3a3f4a, shoes: 0x2a2a2e, iris: 0x4a6a8a, helm: 0x2f5fa8, visor: 0x7aa0ff, kind: 'hoodie' },
	monster: { skin: 0x5a4a48, hair: 0x120c0c, hairStyle: 'cap', top: 0x3a2c2c, topAccent: 0x241a1a, pants: 0x2a2020, shoes: 0x1a1212, iris: 0xaa2010, kind: 'jacket', vest: false },
	guard: { skin: 0xc9a384, hair: 0x101010, hairStyle: 'cap', top: 0x1a1d22, topAccent: 0x3a3f48, pants: 0x16181c, shoes: 0x0c0c0e, iris: 0x2a1c14, helm: 0x1b1e24, visor: 0xff5040, kind: 'tactical', vest: true },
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
	const skinM = new THREE.MeshPhysicalMaterial({ color: R.skin, roughness: 0.5, sheen: 0.35, sheenColor: new THREE.Color(0xffc4b0), sheenRoughness: 0.6, clearcoat: 0.06 });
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
	const chest = mk(new THREE.CylinderGeometry(0.165, 0.118, 0.54, 24), topM, 0, 0.02, 0, torso); chest.scale.set(1.42, 1, 0.64); // 어깨가 넓고 허리가 좁은 상체
	mk(new THREE.CapsuleGeometry(0.105, 0.06, 5, 12), topM, 0, -0.3, 0, torso).scale.set(1.3, 0.9, 0.78); // 골반
	mk(new THREE.BoxGeometry(0.34, 0.035, 0.22), dark, 0, -0.34, 0, torso); // 벨트
	mk(new THREE.SphereGeometry(0.165, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), topM, 0, 0.29, 0, torso).scale.set(1.42, 0.22, 0.64); // 둥근 어깨선
	for (const sx of [-1, 1]) mk(new THREE.SphereGeometry(0.05, 14, 12), topM, sx * 0.232, 0.25, 0, torso); // 어깨
	if (R.kind === 'jacket') { mk(new THREE.BoxGeometry(0.02, 0.5, 0.012), accM, 0, 0.0, 0.1, torso); for (const sx of [-1, 1]) mk(new THREE.BoxGeometry(0.015, 0.4, 0.012), accM, sx * 0.2, 0.0, 0.04, torso).rotation.z = sx * 0.05; }
	if (R.kind === 'hoodie') { const hd = mk(new THREE.TorusGeometry(0.085, 0.03, 10, 20, Math.PI * 1.3), topM, 0, 0.27, -0.03, torso); hd.rotation.set(Math.PI / 2.3, 0, Math.PI * 0.35); mk(new THREE.BoxGeometry(0.18, 0.08, 0.02), accM, 0, -0.12, 0.1, torso); }
	if (R.vest) { mk(new THREE.BoxGeometry(0.36, 0.34, 0.18), accM, 0, 0.05, 0.0, torso); for (const sx of [-1, 1]) mk(new THREE.BoxGeometry(0.07, 0.1, 0.05), dark, sx * 0.09, -0.05, 0.095, torso); mk(new THREE.BoxGeometry(0.1, 0.04, 0.02), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.5 }), 0.08, 0.17, 0.095, torso); }

	// 머리: 두개골 + 턱 + 코 + 입술 + 눈 + 귀 + 목
	const head = new THREE.Group(); head.position.set(0, 1.63, 0); root.add(head);
	mk(new THREE.CylinderGeometry(0.05, 0.056, 0.13, 14), skinM, 0, -0.125, -0.005, head);
	mk(new THREE.SphereGeometry(0.105, 32, 24), skinM, 0, 0.012, 0, head).scale.set(0.9, 1.04, 1.0); // 두개골
	mk(new THREE.SphereGeometry(0.075, 20, 16), skinM, 0, -0.045, 0.022, head).scale.set(0.8, 0.9, 0.9); // 아래턱
	mk(new THREE.SphereGeometry(0.04, 16, 12), skinM, 0, -0.092, 0.05, head).scale.set(0.72, 0.8, 0.8); // 턱끝(V라인)
	for (const sx of [-1, 1]) {
		mk(new THREE.SphereGeometry(0.022, 12, 10), skinM, sx * 0.093, -0.005, -0.005, head).scale.set(0.45, 1.1, 0.7); // 귀
		const eye = new THREE.Group(); eye.position.set(sx * 0.038, 0.012, 0.0945); head.add(eye);
		mk(new THREE.SphereGeometry(0.0175, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf6f2ee, roughness: 0.2 }), 0, 0, 0, eye).scale.set(1.2, 0.85, 0.55);
		mk(new THREE.SphereGeometry(0.0104, 14, 10), new THREE.MeshStandardMaterial({ color: R.iris, roughness: 0.2 }), 0, 0, 0.006, eye);
		mk(new THREE.SphereGeometry(0.0052, 8, 8), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 0, 0.0108, eye);
		mk(new THREE.SphereGeometry(0.0032, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.004, 0.004, 0.0125, eye);
		mk(new THREE.SphereGeometry(0.0185, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), skinM, 0, 0.003, 0.002, eye).scale.set(1.2, 0.9, 0.62); // 윗눈꺼풀
			mk(new THREE.CapsuleGeometry(0.0022, 0.034, 3, 6), dark, 0, 0.0125, 0.0075, eye).rotation.z = Math.PI / 2 + sx * 0.1; // 속눈썹 라인
		const br = mk(new THREE.CapsuleGeometry(0.0055, 0.042, 3, 6), hairM, sx * 0.042, 0.046, 0.0965, head); br.rotation.z = Math.PI / 2 + sx * 0.1; // 눈썹
	}
	mk(new THREE.CapsuleGeometry(0.0075, 0.045, 4, 8), skinM, 0, 0.002, 0.103, head).rotation.x = -0.12; // 콧대
	mk(new THREE.SphereGeometry(0.0125, 12, 10), skinM, 0, -0.024, 0.111, head).scale.set(1.15, 0.8, 0.85); // 코끝
	mk(new THREE.CapsuleGeometry(0.005, 0.03, 3, 8), new THREE.MeshStandardMaterial({ color: 0xb4645a, roughness: 0.35 }), 0, -0.056, 0.0975, head).rotation.z = Math.PI / 2; // 윗입술
	mk(new THREE.CapsuleGeometry(0.0058, 0.026, 3, 8), new THREE.MeshStandardMaterial({ color: 0xc27468, roughness: 0.35 }), 0, -0.066, 0.0955, head).rotation.z = Math.PI / 2; // 아랫입술
	// 머리카락
	if (R.hairStyle !== 'cap') {
		mk(new THREE.SphereGeometry(0.113, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.4), hairM, 0, 0.016, -0.012, head).scale.set(0.95, 1.08, 1.06); // 머리 윗부분(이마선 위)
		for (const sx of [-1, 1]) mk(new THREE.SphereGeometry(0.062, 14, 12), hairM, sx * 0.082, 0.025, -0.02, head).scale.set(0.55, 1.1, 1.0); // 옆머리
		mk(new THREE.SphereGeometry(0.1, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM, 0, -0.004, -0.03, head).rotation.x = Math.PI * 0.62; // 뒷머리
		// 앞머리: 이마 위로 살짝 내려오는 덮개 (눈썹보다 위에서 끝남)
		const fringe = mk(new THREE.SphereGeometry(0.114, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.33), hairM, 0, 0.034, 0.012, head); fringe.scale.set(0.97, 1.0, 1.04); fringe.rotation.set(0.62, 0, R.hairStyle === 'swoop' ? 0.22 : 0);
		if (R.hairStyle === 'swoop') { const f = mk(new THREE.CapsuleGeometry(0.02, 0.07, 4, 8), hairM, 0.04, 0.088, 0.085, head); f.rotation.set(1.0, 0, 0.7); }
		else for (const sx of [-1, 1]) { const f = mk(new THREE.CapsuleGeometry(0.018, 0.06, 4, 8), hairM, sx * 0.036, 0.092, 0.088, head); f.rotation.set(1.0, 0, sx * 0.55); }
	} else { // 보안요원 모자
		mk(new THREE.SphereGeometry(0.118, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), dark, 0, 0.02, -0.005, head).scale.set(0.95, 1.1, 1.08);
		mk(new THREE.BoxGeometry(0.17, 0.008, 0.075), dark, 0, 0.045, 0.12, head).rotation.x = 0.12;
	}

	if (roleId !== 'monster') { // 사람은 얼굴 대신 매끈한 풀페이스 헬멧 + 검은 바이저 (얼굴 조각은 모두 치우고 목만 남긴다)
		head.children.slice(1).forEach(o => head.remove(o));
		const helmM = new THREE.MeshPhysicalMaterial({ color: R.helm, roughness: 0.28, metalness: 0.55, clearcoat: 0.8, clearcoatRoughness: 0.2 });
		const glass = new THREE.MeshPhysicalMaterial({ color: 0x07090d, roughness: 0.03, metalness: 1, clearcoat: 1, emissive: R.visor, emissiveIntensity: 0.06 });
		mk(new THREE.SphereGeometry(0.118, 36, 26), helmM, 0, 0.02, -0.004, head).scale.set(0.92, 1.04, 1.06); // 헬멧
		mk(new THREE.SphereGeometry(0.08, 24, 16), helmM, 0, -0.07, 0.034, head).scale.set(0.95, 0.78, 0.98); // 턱 가드
		const vz = mk(new THREE.SphereGeometry(0.1235, 36, 20, Math.PI * 0.07, Math.PI * 0.86, Math.PI * 0.35, Math.PI * 0.27), glass, 0, 0.02, -0.004, head); vz.scale.set(0.92, 1.04, 1.06); // 바이저
		for (const sx of [-1, 1]) { const ear = mk(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 18), accM, sx * 0.108, 0.0, -0.01, head); ear.rotation.z = Math.PI / 2; } // 귀 덮개
		mk(new THREE.BoxGeometry(0.012, 0.012, 0.2), accM, 0, 0.138, -0.004, head); // 정수리 마루
	}
	head.traverse(o => { if (o.isMesh) o.castShadow = false; });

	// 팔
	const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.238, 1.47, 0); armR.position.set(0.238, 1.47, 0);
	const glove = new THREE.MeshStandardMaterial({ color: R.kind === 'tactical' ? 0x0c0c0e : 0x1d2026, roughness: 0.6, metalness: 0.1 });
	const padM = new THREE.MeshPhysicalMaterial({ color: R.helm ?? R.topAccent, roughness: 0.35, metalness: 0.5, clearcoat: 0.6 }); // 어깨·팔꿈치 보호대(헬멧과 같은 색)
	for (const a of [armL, armR]) {
		const sd = a === armL ? -1 : 1;
		mk(new THREE.SphereGeometry(0.062, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), padM, sd * 0.012, 0.03, 0, a).scale.set(1.1, 0.85, 1.05); // 어깨 보호대
		mk(new THREE.CylinderGeometry(0.05, 0.04, 0.3, 14), topM, 0, -0.16, 0, a); // 윗팔(아래로 가늘어짐)
		const fore = new THREE.Group(); fore.position.set(0, -0.33, 0); a.add(fore); a.userData.fore = fore;
		mk(new THREE.SphereGeometry(0.043, 14, 10), padM, 0, 0.0, -0.012, fore).scale.set(1, 0.9, 1); // 팔꿈치 보호대
		mk(new THREE.CylinderGeometry(0.04, 0.032, 0.26, 14), topM, 0, -0.14, 0, fore); // 아랫팔
		mk(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 14), accM, 0, -0.2, 0, fore); // 소매 끝 띠
		mk(new THREE.BoxGeometry(0.062, 0.085, 0.05), glove, 0, -0.29, 0.005, fore); // 장갑 낀 손
		const th = mk(new THREE.CapsuleGeometry(0.013, 0.04, 3, 6), glove, sd * -0.032, -0.275, 0.012, fore); th.rotation.z = sd * 0.5; // 엄지
		a.rotation.z = sd * 0.07; // 몸에서 살짝 벌어지게
		root.add(a); // 팔을 몸에 붙인다 (예전엔 빠져 있어 팔이 보이지 않았다)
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
		hold.rotation.set(Math.PI / 2, 0, 0); hold.position.set(0.0, -0.1, 0.07); // 총구가 앞(아랫팔 방향)을 향하게
	}
	if (opts.hold) { armR.rotation.x = -1.15; armL.rotation.x = -0.9; armL.rotation.y = 0.35; armR.userData.fore.rotation.x = -0.35; }
	else { armR.rotation.z = 0.07; armL.rotation.z = -0.07; armR.userData.fore.rotation.x = -0.12; armL.userData.fore.rotation.x = -0.12; }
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
