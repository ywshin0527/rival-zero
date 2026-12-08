import * as THREE from 'three';

// 절차적 인물 애니메이션(사람·박스 인간 공통). 모델의 userData(legL/legR/armL/armR/torso/head)를 그대로 쓰고,
// 처음 호출할 때 골반(pelvis)·척추(spine) 관절을 끼워 넣는다(rig). 상태:
//  speed(m/s), fwd/side(몸 기준 앞·옆 속도), air(공중), dead, pitch(조준 상하), windup(0~1 내려치기 예고)
// 이벤트(userData에 넣으면 한 번 재생): attack {kind:'slash'|'slam'|'punch'}, hitT(맞은 움찔), recoil(사격 반동)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function rig(h) {
	const u = h.userData; if (u.rig) return;
	h.updateMatrixWorld(true);
	const hipY = u.legL.position.y, pelvis = new THREE.Group(), spine = new THREE.Group();
	pelvis.position.set(0, hipY, 0); h.add(pelvis); pelvis.add(spine); h.updateMatrixWorld(true);
	for (const o of h.children.slice()) { if (o === pelvis) continue; if (o === u.legL || o === u.legR) pelvis.attach(o); else spine.attach(o); }
	const r = o => o.rotation.clone();
	u.rig = { pelvis, spine, hipY, armL: r(u.armL), armR: r(u.armR), foreL: u.armL.userData.fore ? r(u.armL.userData.fore) : null, foreR: u.armR.userData.fore ? r(u.armR.userData.fore) : null };
	u.spd = 0; u.fw = 0; u.sd = 0; u.airK = 0; u.T = Math.random() * 10; u.phase = 0; u.dead = 0; u.fallDir = Math.random() < 0.5 ? 1 : -1;
}

export function animateBody(h, dt, st = {}) {
	const u = h.userData; rig(h);
	const R = u.rig, { pelvis, spine } = R, k = Math.min(1, dt * 8);
	u.T += dt;
	// 죽음: 무릎이 꺾이며 주저앉다가 중력처럼 가속하며 쓰러지고, 바닥에서 살짝 튄다
	if (st.dead) {
		u.dead = Math.min(1.6, u.dead + dt);
		const d = u.dead, buckle = sstep(0, 0.35, d), f = clamp((d - 0.18) / 0.62, 0, 1), fall = f * f, bounce = d > 0.8 ? Math.exp(-(d - 0.8) * 9) * Math.sin((d - 0.8) * 22) * 0.06 : 0;
		h.rotation.x = -u.fallDir * (fall * Math.PI / 2 - bounce);
		pelvis.position.y = R.hipY - 0.25 * buckle * (1 - fall * 0.6);
		for (const [leg, s] of [[u.legL, 1], [u.legR, -1]]) { leg.rotation.x = -0.6 * buckle * (1 - fall) - 0.2 * s * fall; leg.rotation.z = 0.12 * s * fall; if (leg.userData.knee) leg.userData.knee.rotation.x = 1.3 * buckle * (1 - fall * 0.7); }
		spine.rotation.x = 0.45 * buckle * u.fallDir * -1 * (1 - fall) + 0.15 * fall;
		for (const [arm, s] of [[u.armL, -1], [u.armR, 1]]) { if (arm.userData.broken) continue; arm.rotation.z = s * (0.2 + 1.1 * fall); arm.rotation.x = -0.4 * (1 - fall) - 0.3 * fall; }
		if (u.head) u.head.rotation.x = 0.3 * fall * u.fallDir;
		return;
	}
	if (u.dead) { u.dead = 0; h.rotation.x = 0; u.fallDir = Math.random() < 0.5 ? 1 : -1; } // 부활(다음 라운드)

	// 속도를 부드럽게 따라가고, 몸 기준 진행 방향(앞·뒤·옆)을 구한다
	const speed = st.speed ?? 0; u.spd += (speed - u.spd) * k;
	u.fw += ((st.fwd ?? speed) - u.fw) * k; u.sd += ((st.side ?? 0) - u.sd) * k; u.airK += ((st.air ? 1 : 0) - u.airK) * Math.min(1, dt * 10);
	const amp = clamp(u.spd / 3.5, 0, 1), run = clamp((u.spd - 3) / 4, 0, 1), mag = Math.hypot(u.fw, u.sd) || 1;
	const dF = u.fw / mag, dS = u.sd / mag, back = dF < -0.3 ? -1 : 1;
	if (u.spd > 0.15) u.phase += dt * Math.PI * 2 * (1.3 + 0.9 * run) * (0.6 + 0.4 * amp);
	const ph = u.phase, sL = Math.sin(ph), cL = Math.cos(ph);

	// 다리: 엉덩이 앞뒤 스윙 + 무릎 굽힘(앞으로 내딛는 동안 크게) + 옆걸음은 다리를 벌린다
	const A = (0.42 + 0.35 * run) * amp * (Math.abs(dF) + 0.3 * Math.abs(dS));
	for (const [leg, s] of [[u.legL, 1], [u.legR, -1]]) {
		const sw = Math.sin(ph + (s > 0 ? 0 : Math.PI)), cw = Math.cos(ph + (s > 0 ? 0 : Math.PI));
		const knee = (0.08 + (0.75 + 0.8 * run) * Math.max(0, cw)) * amp;
		leg.rotation.x = mix(-sw * A * back, -0.55, u.airK);
		leg.rotation.z = dS * 0.28 * amp * sw * s + 0.02 * s;
		if (leg.userData.knee) leg.userData.knee.rotation.x = mix(knee, 1.05, u.airK) + (st.crouch ?? 0);
	}
	// 골반: 걸음마다 오르내림(2배 주기)·좌우 기울기·비틀기. 서 있을 때는 체중을 천천히 옮긴다
	const idle = 1 - amp;
	pelvis.position.y = R.hipY - 0.035 * amp * (1 + run) * (0.5 + 0.5 * Math.cos(2 * ph)) - 0.02 * run - (st.crouch ?? 0) * 0.18;
	pelvis.position.x = Math.sin(u.T * 0.45) * 0.015 * idle;
	pelvis.rotation.z = 0.045 * amp * sL + Math.sin(u.T * 0.45) * 0.02 * idle;
	pelvis.rotation.y = 0.13 * amp * sL * back + dS * 0.3 * amp;
	// 척추: 달릴수록 앞으로 숙이고, 골반 반대로 비틀어 시선은 정면. 숨쉬기
	spine.rotation.x = (0.04 + 0.16 * run) * dF * amp + Math.sin(u.T * 1.7) * 0.012;
	spine.rotation.y = -pelvis.rotation.y * 1.1;
	spine.rotation.z = -pelvis.rotation.z * 0.6;
	spine.position.set(0, 0, 0);

	// 팔: 빈손이면 다리 반대로 흔들고(달리면 팔꿈치를 굽힘), 무기를 든 팔은 조준 자세 + 걸음 흔들림
	const pitch = st.pitch ?? 0;
	for (const [arm, s, base, fb] of [[u.armL, 1, R.armL, R.foreL], [u.armR, -1, R.armR, R.foreR]]) {
		if (arm.userData.broken) continue;
		const fore = arm.userData.fore;
		if (u.holding) {
			arm.rotation.set(base.x + pitch * 0.8 + Math.cos(2 * ph) * 0.03 * amp, base.y, base.z);
			if (fore && fb) fore.rotation.set(fb.x, fb.y, fb.z);
		} else {
			arm.rotation.set(base.x + s * sL * (0.45 + 0.4 * run) * amp * back + Math.sin(u.T * 1.7 + s) * 0.015, base.y, base.z + s * -0.04 * run);
			if (fore && fb) fore.rotation.set(fb.x - (0.25 + 0.9 * run) * amp, fb.y, fb.z);
		}
	}

	// 사격 반동
	if (u.recoil > 0) { u.recoil = Math.max(0, u.recoil - dt * 9); u.armR.rotation.x -= 0.16 * u.recoil; u.armL.rotation.x -= 0.1 * u.recoil; spine.rotation.x -= 0.05 * u.recoil; }
	// 맞았을 때 움찔(상체가 뒤로 젖혀졌다 돌아옴)
	if (u.hitT > 0) { u.hitT = Math.max(0, u.hitT - dt); const hk = Math.sin((u.hitT / 0.25) * Math.PI); spine.rotation.x -= 0.32 * hk; spine.rotation.z += 0.1 * hk * u.fallDir; if (u.head) u.head.rotation.z = 0.15 * hk; }
	else if (u.head) u.head.rotation.z = 0;

	// 공격 동작
	const at = u.attack;
	if (st.windup > 0 && !at && st.windKind === 'punch') { // 괴물 펀치 예고: 오른 주먹을 천천히 뒤로 젖히고 몸을 비틀며 웅크린다. 왼팔은 앞으로
		const w = sstep(0, 1, st.windup), R2 = u.armR, L2 = u.armL;
		R2.rotation.x = mix(R2.rotation.x, 1.0, w); R2.rotation.z = mix(R2.rotation.z, -0.35, w); if (R2.userData.fore) R2.userData.fore.rotation.x = mix(R2.userData.fore.rotation.x, -1.3, w);
		L2.rotation.x = mix(L2.rotation.x, -1.1, w); if (L2.userData.fore) L2.userData.fore.rotation.x = mix(L2.userData.fore.rotation.x, -0.4, w);
		spine.rotation.y += 0.65 * w; spine.rotation.x += 0.12 * w; pelvis.rotation.y += 0.2 * w; pelvis.position.y -= 0.08 * w;
		for (const leg of [u.legL, u.legR]) { leg.rotation.x -= 0.25 * w; if (leg.userData.knee) leg.userData.knee.rotation.x += 0.45 * w; }
	} else if (st.windup > 0 && !at) { // 괴물 내려치기 예고: 두 팔을 머리 위로 천천히 치켜들고 상체를 뒤로 젖힌다
		const w = sstep(0, 1, st.windup);
		for (const arm of [u.armL, u.armR]) { arm.rotation.x = mix(arm.rotation.x, -2.9, w); arm.rotation.z *= 1 - w; if (arm.userData.fore) arm.userData.fore.rotation.x = mix(arm.userData.fore.rotation.x, -0.5, w); }
		spine.rotation.x -= 0.28 * w; pelvis.position.y -= 0.06 * w;
	}
	if (at) {
		at.t += dt; const dur = at.kind === 'slam' ? 0.75 : at.kind === 'punch' ? 0.9 : 0.42, p = at.t / dur;
		if (p >= 1) u.attack = null;
		else if (at.kind === 'punch') { // 펀치: 젖힌 주먹을 몸을 돌리며 앞으로 쭉 내지르고(0~0.15) 잠시 뻗은 채 있다가 돌아온다
			const hit = sstep(0, 0.15, p), rec = sstep(0.5, 1, p), w = hit * (1 - rec), R2 = u.armR, base = R2.rotation.x;
			R2.rotation.x = mix(mix(1.0, -1.6, hit), base, rec); R2.rotation.z = mix(-0.1, R2.rotation.z, rec); if (R2.userData.fore) R2.userData.fore.rotation.x = mix(mix(-1.3, -0.05, hit), R2.userData.fore.rotation.x, rec);
			u.armL.rotation.x = mix(-0.3, u.armL.rotation.x, rec);
			spine.rotation.y += mix(0.65, -0.55, hit) * (1 - rec); spine.rotation.x += 0.3 * w; pelvis.rotation.y -= 0.25 * w; pelvis.position.z = 0.3 * w;
			u.legL.rotation.x -= 0.45 * w; u.legR.rotation.x += 0.3 * w; if (u.legL.userData.knee) u.legL.userData.knee.rotation.x += 0.4 * w;
		}
		else if (at.kind === 'slam') { // 쾅: 팔을 한 번에 내리찍고 무릎·상체가 같이 꺾였다가 천천히 일어난다
			const hit = sstep(0, 0.18, p), rec = sstep(0.45, 1, p), w = hit * (1 - rec);
			for (const arm of [u.armL, u.armR]) { arm.rotation.x = mix(mix(-2.9, -0.35, hit), arm.rotation.x, rec); if (arm.userData.fore) arm.userData.fore.rotation.x = mix(-0.1, arm.userData.fore.rotation.x, rec); }
			spine.rotation.x += 0.55 * w; pelvis.position.y -= 0.22 * w; for (const leg of [u.legL, u.legR]) { leg.rotation.x -= 0.5 * w; if (leg.userData.knee) leg.userData.knee.rotation.x += 0.9 * w; }
		} else { // 카타나 베기: 짧게 치켜들고(0~0.15) → 대각선으로 빠르게 벤 뒤(~0.4) → 몸을 돌리며 원래 자세로
			const up = sstep(0, 0.15, p), cut = sstep(0.12, 0.4, p), rec = sstep(0.45, 1, p), base = u.armR.rotation.x;
			const x = mix(mix(base, -2.6, up), -0.5, cut), z = mix(mix(0, -0.7, up), 0.55, cut);
			u.armR.rotation.x = mix(x, base, rec); u.armR.rotation.z = mix(z, u.armR.rotation.z, rec);
			const tw = (mix(0.45 * up, -0.7, cut)) * (1 - rec); spine.rotation.y += tw; pelvis.rotation.y += tw * 0.4;
			pelvis.position.z = 0.22 * cut * (1 - rec); spine.rotation.x += 0.18 * cut * (1 - rec);
			u.legL.rotation.x -= 0.35 * cut * (1 - rec); u.legR.rotation.x += 0.25 * cut * (1 - rec);
		}
	} else pelvis.position.z = 0;
}

// 예전 호출 방식 호환(로비 표적·컷신): 속도만으로 걷기/서 있기/쓰러짐
export function animateSimple(h, dt, speed, dead) { animateBody(h, dt, { speed, fwd: speed, dead }); }
