import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SKINS } from '../core/weapons.js';
import { dressModel, hasShape, tickSkins } from './skinshapes.js';

// ---- GLB 무기 모델 (tools/gen_weapons.py로 생성, public/models/) ----
const cache = new Map();
let meta = {};
const BASE = import.meta.env?.BASE_URL ?? './';
export async function preloadWeaponModels() {
	try {
		meta = await (await fetch(BASE + 'models/models.json')).json();
		const loader = new GLTFLoader();
		await Promise.all(Object.entries(meta).map(async ([id, m]) => { cache.set(id, (await loader.loadAsync(BASE + m.file)).scene); }));
	} catch (e) { console.warn('무기 모델 로드 실패, 임시 모델 사용', e); }
}

function buildBox(weapon, skin) {
	const g = new THREE.Group();
	const body = new THREE.MeshStandardMaterial({ color: skin.body, metalness: skin.metal, roughness: skin.rough });
	const dark = new THREE.MeshStandardMaterial({ color: 0x15171c, metalness: 0.7, roughness: 0.4 });
	const glow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: skin.accent, emissiveIntensity: 0.9 * skin.glow });
	const glove = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.8 });
	const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
	const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
	const muzzle = new THREE.Object3D();
	switch (weapon.type) {
		case 'pistol':
			add(B(0.05, 0.07, 0.26), body, 0, 0.02, -0.1); add(B(0.045, 0.1, 0.06), dark, 0, -0.06, 0.0);
			add(B(0.052, 0.012, 0.2), glow, 0, 0.058, -0.1); muzzle.position.set(0, 0.02, -0.24); break;
		case 'rifle':
		default:
			add(B(0.06, 0.09, 0.5), body, 0, 0.02, -0.15); add(B(0.04, 0.04, 0.28), dark, 0, 0.03, -0.5);
			add(B(0.05, 0.14, 0.07), dark, 0, -0.09, -0.08); add(B(0.05, 0.1, 0.18), dark, 0, -0.02, 0.2);
			add(B(0.062, 0.012, 0.36), glow, 0, 0.068, -0.15); add(B(0.03, 0.04, 0.1), dark, 0, 0.09, -0.2); muzzle.position.set(0, 0.03, -0.66); break;
		case 'shotgun':
			add(B(0.07, 0.08, 0.48), body, 0, 0.0, -0.2); add(B(0.05, 0.05, 0.42), dark, 0, -0.045, -0.3);
			add(B(0.07, 0.06, 0.2), glow, 0, -0.045, -0.22); add(B(0.06, 0.1, 0.22), dark, 0, -0.02, 0.18); muzzle.position.set(0, 0.0, -0.45); break;
		case 'sniper':
			add(B(0.06, 0.08, 0.7), body, 0, 0.02, -0.25); add(B(0.03, 0.03, 0.4), dark, 0, 0.03, -0.75);
			add(B(0.045, 0.045, 0.22), dark, 0, 0.1, -0.2); add(B(0.05, 0.05, 0.02), glow, 0, 0.1, -0.31);
			add(B(0.05, 0.1, 0.22), dark, 0, -0.02, 0.22); muzzle.position.set(0, 0.03, -0.95); break;
	}
	add(B(0.07, 0.07, 0.12), glove, 0.0, -0.07, -0.05); // 오른손
	add(B(0.07, 0.07, 0.14), glove, 0.0, -0.04, -0.32); // 왼손
	g.add(muzzle);
	const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
	flash.position.copy(muzzle.position); g.add(flash);
	const light = new THREE.PointLight(0xffc880, 0, 6); light.position.copy(muzzle.position); g.add(light);
	return { g, flash, light, muzzle: muzzle.position };
}

// 퇴화 삼각형 때문에 생긴 0 길이 법선(NaN → 블룸으로 화면 전체가 검게 번짐)을 막는다
const sanitized = new WeakSet();
function sanitize(geo) {
	if (sanitized.has(geo)) return;
	sanitized.add(geo);
	geo.deleteAttribute('normal'); geo.computeVertexNormals();
	const n = geo.attributes.normal;
	for (let i = 0; i < n.count; i++) {
		const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i));
		if (!(l > 0.5) || !Number.isFinite(l)) n.setXYZ(i, 0, 1, 0);
	}
	const p = geo.attributes.position;
	for (let i = 0; i < p.count; i++) if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) p.setXYZ(i, 0, 0, 0);
}

// ---- 1인칭 손: 무기를 쥔 손(맨손 손가락 + 장갑 손등) + 소매. 무기 모델 크기(Box3)에 맞춰 그립·받침 위치를 정한다 ----
const HAND_MATS = { skin: new THREE.MeshStandardMaterial({ color: 0xd4a47e, roughness: 0.55 }), glove: new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.75 }), sleeve: new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.9 }), cuff: new THREE.MeshStandardMaterial({ color: 0x4a525c, roughness: 0.5, metalness: 0.4 }) };
function makeHand(kind, side) { // kind: 'grip'(손잡이를 감싸 쥠) | 'cup'(총열·손잡이 아래에서 받침) | 'hold'(자루·공을 쥠); side: +1 오른손 / −1 왼손
	const M = HAND_MATS, h = new THREE.Group(), B = (w, hh, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.set(x, y, z); h.add(o); return o; };
	const C = (r, l, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 3, 6), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); h.add(o); return o; };
	if (kind === 'cup') { // 아래에서 받친다: 손바닥은 아래, 엄지는 바깥쪽(보이는 쪽) 옆면을 따라 앞으로
		B(0.078, 0.036, 0.095, M.glove, 0, -0.026, 0.0); B(0.07, 0.022, 0.08, M.skin, 0, -0.01, -0.012);
		C(0.0135, 0.06, M.skin, -0.034, 0.002, -0.03, Math.PI / 2, 0); for (let i = 0; i < 4; i++) C(0.0105, 0.05, M.skin, -0.03, -0.034, -0.05 + i * 0.021, 0, Math.PI / 2); // 엄지는 보이는 왼쪽 옆면, 손가락은 아래에서 감싼다
	} else { // 쥔 주먹: 손등(장갑) + 앞면을 감싼 네 손가락(끝마디가 보이는 쪽 옆면까지) + 엄지
		B(0.066, 0.092, 0.06, M.glove, 0, 0, 0.012); B(0.07, 0.012, 0.066, M.cuff, 0, 0.05, 0.012);
		for (let i = 0; i < 4; i++) { const y = 0.034 - i * 0.023; B(0.074, 0.02, 0.022, M.skin, 0, y, -0.026); B(0.02, 0.019, 0.05, M.skin, -side * 0.04, y, 0.0); } // 손가락 마디 + 끝마디
		C(0.0125, 0.045, M.skin, side * 0.04, 0.04, -0.02, 0.6, 0);
	}
	// 소매: 손목에서 카메라 쪽(뒤·아래)으로 길게 — 총을 쥔 팔이 화면 구석에서 올라온다
	const arm = new THREE.Group(); h.add(arm); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.34, 12), M.sleeve); sl.position.y = 0.17; sl.rotation.x = 0; arm.add(sl);
	const wr = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 12), M.cuff); wr.position.y = 0.02; arm.add(wr);
	arm.position.set(0, 0.0, 0.05); arm.rotation.set(Math.PI / 2 + 1.0, 0, side * -0.3); // +y축이 뒤(+z)·아래로 기운다
	return h;
}
function addHands(g, box, weapon) {
	const len = box.max.z - box.min.z, hgt = box.max.y - box.min.y, cx = (box.min.x + box.max.x) / 2, t = weapon.type, cat = weapon.category;
	const put = (hand, x, y, z) => { hand.position.set(x, y, z); g.add(hand); };
	const R = (z, y, kind = 'grip') => put(makeHand(kind, 1), cx, y, z), L = (z, y, kind = 'cup') => put(makeHand(kind, -1), cx, y, z);
	if (cat === 'melee' || t === 'throwing') { R(box.max.z - len * 0.16, (box.min.y + box.max.y) / 2, 'hold'); if (len > 0.7 * (weapon.viewLen ?? 1) && t !== 'throwing' && weapon.id !== 'knife') L(box.max.z - len * 0.34, (box.min.y + box.max.y) / 2, 'hold'); return; }
	if (cat === 'utility' || t === 'snowball') { R((box.min.z + box.max.z) / 2 + 0.02, (box.min.y + box.max.y) / 2 - 0.03, 'hold'); return; }
	if (t === 'pistol' || t === 'taser') { R(box.max.z - len * 0.27, box.min.y + hgt * 0.22); L(box.max.z - len * 0.24, box.min.y - 0.01); return; }
	if (t === 'bow') { L((box.min.z + box.max.z) / 2, (box.min.y + box.max.y) / 2 - 0.02, 'hold'); return; }
	R(box.max.z - len * 0.27, box.min.y + hgt * 0.3); L(box.min.z + len * 0.4, box.min.y + hgt * 0.42);
}

function buildModel(weapon, skin) {
	const src = cache.get(weapon.model);
	if (!src) return null;
	const m = meta[weapon.model], sc = weapon.viewLen / m.length;
	const g = new THREE.Group();
	const model = src.clone(true);
	const shaped = !!skin.shape && hasShape(skin.shape); // 테마 스킨: 무늬 재질 + 소품(전 무기)
	model.traverse(o => {
		if (!o.isMesh) return;
		o.frustumCulled = false;
		sanitize(o.geometry);
		o.material = o.material.clone();
		o.material.color.multiply(new THREE.Color(skin.tint ?? 0xffffff)); // 모델 고유색 × 스킨 색조
		if (o.material.emissiveMap) o.material.emissive.set(0xffffff).lerp(new THREE.Color(skin.accent), skin.id === 'stock' ? 0 : 0.6);
	});
	if (shaped) dressModel(model, skin.shape);
	model.scale.setScalar(sc); g.add(model);
	g.updateMatrixWorld(true); addHands(g, new THREE.Box3().setFromObject(model), weapon); // 손: 무기 모델 크기에 맞춰 쥐는 자리를 정한다
	g.position.set(...weapon.pose.pos); g.rotation.set(...weapon.pose.rot); // 무기별 쥐는 자세
	if (weapon.type === 'pistol' || weapon.type === 'taser') { g.position.y += 0.075; g.position.z -= 0.04; } // 권총은 두 손이 화면에 보이도록 조금 올려 든다
	const muzzle = new THREE.Vector3(...m.muzzle).multiplyScalar(sc);
	const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ color: new THREE.Color(weapon.tracer).lerp(new THREE.Color(0xffffff), 0.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
	flash.position.copy(muzzle); g.add(flash);
	const light = new THREE.PointLight(weapon.tracer, 0, 6); light.position.copy(muzzle); g.add(light);
	return { g, flash, light, muzzle, fx: model.userData.skinFx };
}

function build(weapon, skin) {
	return buildModel(weapon, skin) ?? buildBox(weapon, skin);
}

// 던져진 물체(단검·다이너마이트·화염병)의 월드용 모델
export function modelClone(weapon) {
	const b = buildModel(weapon, SKINS.stock);
	if (b) { b.g.position.set(0, 0, 0); b.g.rotation.set(0, 0, 0); b.g.traverse(o => { if (o.isMesh && o.material?.transparent) o.visible = false; }); return b.g; }
	return new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.25), new THREE.MeshStandardMaterial({ color: 0xcccccc }));
}

// 근접 스윙 키프레임 [x, y, z, rotX, rotY, rotZ]: rest → wind(준비) → hit(타격 끝)
const SWINGS = {
	slash: { rest: [0, 0, 0, 0, 0, 0], wind: [0.3, 0.26, 0.08, -0.35, -0.3, 1.25], hit: [-0.62, -0.34, -0.42, -0.7, 0.55, -1.7] },
	chop: { rest: [0, 0, 0, 0, 0, 0], wind: [0.12, 0.55, 0.12, -1.3, 0, 0.3], hit: [-0.08, -0.45, -0.46, 1.15, 0, -0.25] },
	sweep: { rest: [0, 0, 0, 0, 0, 0], wind: [0.28, 0.0, 0.12, -0.15, -0.55, -0.95], hit: [-0.75, -0.06, -0.36, 0.1, 0.95, 1.6] },
	heavy: { rest: [0, 0, 0, 0, 0, 0], wind: [0.14, 0.5, 0.26, 0.95, 0.15, -0.2], hit: [-0.1, -0.42, -0.5, -1.5, -0.1, 0.15] },
	thrust: { rest: [0, 0, 0, 0, 0, 0], wind: [0.06, -0.02, 0.32, 0.1, -0.1, 0.1], hit: [-0.14, 0.04, -1.0, -0.05, 0.1, 0] },
};

export function createViewmodel(gunScene) {
	const holder = new THREE.Group();
	gunScene.add(holder);
	let cur = null, curId = '', curSkin = '';
	const st = { swing: 0, thr: 0, kick: 0, reload: 0, swap: 1, bob: 0, swayX: 0, swayY: 0, ads: 0, flash: 0, reloadTime: 1 };

	function set(weapon, skinId) {
		if (curId === weapon.id && curSkin === skinId) return;
		if (cur) { holder.remove(cur.g); }
		cur = build(weapon, SKINS[skinId] ?? SKINS.stock); curId = weapon.id; curSkin = skinId;
		holder.add(cur.g); st.swap = 1;
	}

	return {
		set,
		hide() { holder.visible = false; },
		fire(weapon) { st.kick = Math.min(1, st.kick + (weapon.type === 'shotgun' || weapon.type === 'sniper' ? 1 : 0.5)); st.flash = 1; },
		swing(weapon, alt = false) { const a = alt ? weapon?.melee?.alt : null; st.swing = 1; st.swingStyle = a?.swing ?? weapon?.swing ?? 'slash'; st.swingRate = 1 / Math.min(0.9, Math.max(0.28, (a?.interval ?? weapon?.interval ?? 0.5) * 0.85)); },
		throwAnim(t) { st.thr = 1; st.thrTime = Math.max(0.5, t); },
		reload(t) { st.reload = 1; st.reloadTime = t; },
		cancelReload() { st.reload = 0; },
		update(dt, { speed, onGround, ads, look, weapon, hidden }) {
			const lookMag = Math.hypot(look.x, look.y), act = Math.min(1, (onGround ? speed / 6 : 0.6) + lookMag * 0.01);
			st.aur = (st.aur ?? 0) + (act - (st.aur ?? 0)) * Math.min(1, dt * 5);
			tickSkins(dt, st.aur);
			if (!cur) return;
			const fx = cur.fx; if (fx?.rib) { // 오로라: 움직이면 빛 리본이 길게 따라오고 주변이 밝아진다
				fx.rib.scale.set(1 + st.aur * 0.7, 1 + st.aur * 0.7, 1 + st.aur * 2.6); fx.rib.rotation.y = -st.swayX * 14; fx.rib.rotation.x = st.swayY * 14;
				fx.orbs.rotation.z += dt * (0.6 + st.aur * 5); fx.light.intensity = 0.15 + st.aur * 1.8;
			}
			st.kick = Math.max(0, st.kick - dt * 9);
			st.flash = Math.max(0, st.flash - dt * 22);
			st.swap = Math.max(0, st.swap - dt * 4.5);
			st.swing = Math.max(0, st.swing - dt * (st.swingRate ?? 3.2));
			if (st.thr > 0) st.thr = Math.max(0, st.thr - dt / st.thrTime);
			if (st.reload > 0) st.reload = Math.max(0, st.reload - dt / st.reloadTime);
			st.ads += ((ads ? 1 : 0) - st.ads) * Math.min(1, dt * 14);
			st.bob += dt * speed * 1.6;
			st.swayX += (-look.x * 0.0009 - st.swayX) * Math.min(1, dt * 10);
			st.swayY += (look.y * 0.0009 - st.swayY) * Math.min(1, dt * 10);
			look.x = look.y = 0;
			const sp = onGround ? Math.min(1, speed / 6) : 0.2;
			const mo = SKINS[curSkin]?.motion ?? {}; st.clock = (st.clock ?? 0) + dt;
			const bobX = Math.sin(st.bob) * 0.008 * sp * (1 - st.ads) * (mo.bob ?? 1), bobY = Math.abs(Math.cos(st.bob)) * 0.01 * sp * (1 - st.ads) * (mo.bob ?? 1);
			const kk = st.kick * (mo.kick ?? 1);
			const hip = [0.19, -0.2, -0.42], aim = weapon?.adsPos ?? [0, -0.1, -0.32];
			const rl = Math.sin(Math.min(1, st.reload) * Math.PI);
			const swap = st.swap * st.swap;
			holder.position.set(hip[0] + (aim[0] - hip[0]) * st.ads + bobX + st.swayX,
				hip[1] + (aim[1] - hip[1]) * st.ads + bobY + st.swayY - rl * 0.12 - swap * 0.35,
				hip[2] + (aim[2] - hip[2]) * st.ads + kk * 0.07);
			holder.rotation.set(kk * 0.09 + rl * 0.55 + swap * 0.8, rl * 0.25 - st.swayX * 2, rl * 0.45 - st.swayX * 3);
			// 스킨 고유 모션: 흔들림·부유·처짐·격발 뒤 떨림
			if (mo.wobble) holder.rotation.z += Math.sin(st.clock * mo.wobble[1]) * mo.wobble[0] * (1 - st.ads * 0.7);
			if (mo.float) holder.position.y += Math.sin(st.clock * mo.float[1]) * mo.float[0];
			if (mo.sag) holder.position.y -= mo.sag * (1 - st.ads);
			if (mo.shake) holder.rotation.z += Math.sin(st.clock * 48) * st.kick * mo.shake;
			// 근접: 준비(뒤로 당김) → 휘두름 → 복귀. 무기마다 궤적이 다르다 (slash 사선 베기, chop 내려찍기, thrust 찌르기)
			if (st.swing > 0) {
				const K = SWINGS[st.swingStyle] ?? SWINGS.slash, t = 1 - st.swing;
				const lerp = (A, B, u) => A.map((a, i) => a + (B[i] - a) * u), ease = u => u * u * (3 - 2 * u);
				let pose;
				if (t < 0.28) pose = lerp(K.rest, K.wind, ease(t / 0.28));
				else if (t < 0.55) { const u = (t - 0.28) / 0.27; pose = lerp(K.wind, K.hit, 1 - (1 - u) * (1 - u) * (1 - u)); }
				else pose = lerp(K.hit, K.rest, ease((t - 0.55) / 0.45));
				holder.position.x += pose[0]; holder.position.y += pose[1]; holder.position.z += pose[2];
				holder.rotation.x += pose[3]; holder.rotation.y += pose[4]; holder.rotation.z += pose[5];
			}
			// 투척: 앞으로 던지고 → 손이 비었다가 → 새로 꺼낸다
			let thrHide = false;
			if (st.thr > 0) {
				const k = 1 - st.thr; // 0→1
				if (k < 0.15) { holder.position.z -= k * 3; holder.position.y += k * 1.4; holder.rotation.x += k * 3; }
				else if (k < 0.55) thrHide = true;
				else { const u = (k - 0.55) / 0.45; holder.position.y -= (1 - u) * 0.4; }
			}
			// 스나이퍼 조준 시 모델 숨김 (스코프 화면 사용), 소진된 투척물도 숨김
			holder.visible = !(weapon.scope && st.ads > 0.85) && !thrHide && !hidden;
			cur.flash.material.opacity = st.flash; cur.flash.rotation.z = Math.random() * 6; cur.flash.scale.setScalar(0.7 + st.flash * 0.8);
			cur.light.intensity = st.flash * 25;
		},
	};
}
