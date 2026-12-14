import { moveBody, BODY } from '../core/collision.js';
import { RULES, clamp, reloadTake, reserveFor, currentSpread, bloomAfterShot, bloomRecover } from '../core/rules.js';
import { WEAPONS, DEFAULT_LOADOUT, balanceLive } from '../core/weapons.js';

export class Player {
	constructor() {
		this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 };
		this.height = BODY.height; this.onGround = true;
		this.yaw = 0; this.pitch = 0; this.recoil = { pitch: 0, yaw: 0 };
		this.maxHp = RULES.maxHealth; this.hp = this.maxHp; this.alive = true;
		this.slideT = 0; this.slideCd = 0; this.dashT = 0; this.dashCd = 0; this.dashEnabled = false; this.dashDir = { x: 0, z: -1 }; this.crouch = false; this.slideDir = { x: 0, z: 0 };
		this.eye = BODY.eye; this.stepAcc = 0; this.landVel = 0;
		this.ammo = {}; this.loadout = Object.values(DEFAULT_LOADOUT); this.weaponId = this.loadout[0]; this.prevId = this.loadout[1]; this.fireCd = 0; this.reloadT = 0; this.bloom = 0; this.ads = false; this.stunT = 0;
		this.events = [];
	}
	get weapon() { return WEAPONS[this.weaponId]; }
	get speed() { return Math.hypot(this.vel.x, this.vel.z); }

	resetRound(spawn, facingZ, infinite = false) {
		this.infinite = infinite || !balanceLive(); // 탄 제한도 패치 시각 이후에만
		this.pos.x = spawn.x; this.pos.y = 0; this.pos.z = spawn.z; this.vel.x = this.vel.y = this.vel.z = 0;
		this.yaw = spawn.yaw ?? (facingZ > 0 ? Math.PI : 0); this.pitch = 0; this.recoil.pitch = this.recoil.yaw = 0;
		this.hp = this.maxHp; this.alive = true; this.stunT = 0; this.slideT = 0; this.dashT = 0; this.dashCd = 0; this.crouch = false; this.height = BODY.height; this.fireCd = 0.3; this.reloadT = 0; this.bloom = 0; this.ads = false;
		this.reserve = {}; for (const id of this.loadout) { this.ammo[id] = WEAPONS[id].mag; this.reserve[id] = reserveFor(WEAPONS[id]); }
		this.weaponId = this.loadout[0];
		this.events.length = 0;
	}

	switchTo(id) {
		if (!this.loadout.includes(id) || id === this.weaponId) return false;
		this.prevId = this.weaponId; this.weaponId = id; this.reloadT = 0; this.fireCd = 0.25; this.ads = false; this.events.push({ type: 'swap' }); return true;
	}

	startReload() {
		const w = this.weapon;
		if (w.mag <= 0 || w.reload <= 0 || this.reloadT > 0 || this.ammo[w.id] >= w.mag) return;
		if (!this.infinite && (this.reserve?.[w.id] ?? 0) <= 0) return; // 예비 탄이 없다
		this.reloadT = w.reload; this.events.push({ type: 'reload', time: w.reload });
	}

	update(dt, input, solids, sens, active) {
		this.events.length = 0;
		if (this.stunT > 0) { this.stunT = Math.max(0, this.stunT - dt); active = false; this.ads = false; } // 기절: 이동·시점·사격 불가
		const w = this.weapon;
		if (active && this.alive) {
			const k = 0.0022 * sens * (this.ads ? w.adsFov * 1.2 : 1);
			this.yaw -= input.mouse.dx * k;
			this.pitch = clamp(this.pitch - input.mouse.dy * k, -1.5, 1.5);
		}
		// 반동 회복
		const rr = 1 - Math.exp(-dt * 7);
		this.recoil.pitch -= this.recoil.pitch * rr; this.recoil.yaw -= this.recoil.yaw * rr;

		this.ads = active && this.alive && input.mouse.right && this.reloadT <= 0 && w.adsFov < 1;
		this.bloom = bloomRecover(w, this.bloom, dt);
		this.fireCd = Math.max(0, this.fireCd - dt);
		this.slideCd = Math.max(0, this.slideCd - dt); this.dashCd = Math.max(0, this.dashCd - dt);

		// 무기 교체
		if (active && this.alive) {
			this.loadout.forEach((id, i) => { if (input.was('Digit' + (i + 1))) this.switchTo(id); });
			if (input.was('KeyQ')) { if (this.dashEnabled) this.wantDash = true; else this.switchTo(this.prevId); }
			if (input.wheel) {
				const n = this.loadout.length, i = this.loadout.indexOf(this.weaponId);
				this.switchTo(this.loadout[(i + (input.wheel > 0 ? 1 : -1) + n) % n]);
			}
			if (input.was('KeyR')) this.startReload();
		}
		if (this.reloadT > 0) {
			this.reloadT -= dt;
			if (this.reloadT <= 0) { const take = reloadTake(this.ammo[w.id], w.mag, this.infinite ? null : this.reserve[w.id] ?? 0); this.ammo[w.id] += take; if (!this.infinite) this.reserve[w.id] -= take; this.reloadT = 0; }
		}

		// 이동
		let wx = 0, wz = 0;
		if (active && this.alive) {
			if (input.down('KeyW')) wz -= 1; if (input.down('KeyS')) wz += 1;
			if (input.down('KeyA')) wx -= 1; if (input.down('KeyD')) wx += 1;
		}
		let analog = 1;
		if (active && this.alive && input.axis) { wx = input.axis.x; wz = input.axis.z; analog = input.axis.mag; }
		const l = Math.hypot(wx, wz); if (l > 0) { wx /= l; wz /= l; }
		const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
		const dirX = wx * cos + wz * sin, dirZ = -wx * sin + wz * cos;
		const maxSpeed = RULES.walkSpeed * w.moveMult * (this.ads ? 0.7 : 1) * analog * (this.crouch ? RULES.crouchSpeed : 1);
		const wasGround = this.onGround, fallV = this.vel.y;

		// 슬라이드 키: 앉은 상태면 일어나기 / 움직이는 중이면 슬라이드 / 가만히 서 있으면 앉기
		if (active && this.alive && this.onGround && this.slideT <= 0 && input.was('ShiftLeft')) {
			if (this.crouch) this.crouch = false;
			else if (l > 0) { if (this.slideCd <= 0) { this.slideT = RULES.slideTime; this.slideDir = { x: dirX, z: dirZ }; this.slideCd = RULES.slideCooldown; this.events.push({ type: 'slide' }); } }
			else this.crouch = true;
		}
		if (this.wantDash) { // Q 대시: 움직이는 방향(없으면 앞)으로 잠깐 튀어 나간다
			this.wantDash = false;
			if (this.dashCd <= 0 && this.dashT <= 0) { this.dashDir = l > 0 ? { x: dirX, z: dirZ } : { x: -sin, z: -cos }; this.dashT = RULES.dashTime; this.dashCd = RULES.dashCooldown; this.slideT = 0; this.events.push({ type: 'slide' }); }
		}
		if (this.dashT > 0) {
			this.dashT -= dt; this.vel.x = this.dashDir.x * RULES.dashSpeed; this.vel.z = this.dashDir.z * RULES.dashSpeed;
		} else if (this.slideT > 0) {
			this.slideT -= dt;
			const f = Math.max(0, this.slideT / RULES.slideTime);
			const sp = maxSpeed + (RULES.slideSpeed - maxSpeed) * f * f;
			this.vel.x = this.slideDir.x * sp; this.vel.z = this.slideDir.z * sp;
			this.height += (1.1 - this.height) * Math.min(1, dt * 18);
			if (!this.onGround) this.slideT = 0;
		} else {
			this.height += ((this.crouch ? RULES.crouchHeight : BODY.height) - this.height) * Math.min(1, dt * 12);
			const accel = this.onGround ? RULES.groundAccel : RULES.groundAccel * RULES.airControl;
			if (l > 0) {
				this.vel.x += dirX * accel * dt; this.vel.z += dirZ * accel * dt;
				const sp = Math.hypot(this.vel.x, this.vel.z);
				if (sp > maxSpeed && this.onGround) { this.vel.x *= maxSpeed / sp; this.vel.z *= maxSpeed / sp; }
				else if (sp > maxSpeed * 1.15 && !this.onGround) { this.vel.x *= maxSpeed * 1.15 / sp; this.vel.z *= maxSpeed * 1.15 / sp; }
			} else if (this.onGround) {
				const sp = Math.hypot(this.vel.x, this.vel.z), drop = Math.min(sp, RULES.friction * dt * Math.max(sp, 2));
				if (sp > 0) { this.vel.x *= (sp - drop) / sp; this.vel.z *= (sp - drop) / sp; }
			}
		}
		if (active && this.alive && this.onGround && input.was('Space')) { this.vel.y = RULES.jumpSpeed; this.onGround = false; this.slideT = 0; this.crouch = false; this.events.push({ type: 'jump' }); }
		this.vel.y -= RULES.gravity * dt;
		moveBody(this, dt, solids);
		if (this.onGround && !wasGround && fallV < -6) this.events.push({ type: 'land', v: -fallV });
		if (this.onGround && this.slideT <= 0 && !this.crouch && this.speed > 1) {
			this.stepAcc += this.speed * dt;
			if (this.stepAcc > 2.4) { this.stepAcc = 0; this.events.push({ type: 'step' }); }
		}
		const eyeTarget = this.height - 0.18;
		this.eye += (eyeTarget - this.eye) * Math.min(1, dt * 14);
	}

	// 발사: 가능하면 { kind: 'gun'|'melee'|'throw', ... } 를 반환 (방향은 카메라 기준 + 탄퍼짐)
	tryFire(input, active, auto = false) {
		const w = this.weapon;
		const rEdge = input.mouse.right && !this._rHeld; this._rHeld = input.mouse.right; // 우클릭 누른 순간(근접 보조 공격)
		if (!active || !this.alive || this.stunT > 0 || this.reloadT > 0 || this.fireCd > 0) return null;
		const held = input.mouse.left || auto; // auto: 모바일 자동 공격(조준선이 적 위일 때)
		const trigger = w.auto ? held : (held && !this._held);
		this._held = held;
		const alt = w.category === 'melee' && !!w.melee.alt && rEdge && !trigger; // 우클릭: 보조 공격(카타나 강공격·나이프 찌르기)
		if (!trigger && !alt) return null;
		if (w.category === 'melee') { this.fireCd = alt ? w.melee.alt.interval : w.interval; this.events.push({ type: 'melee', alt }); return { kind: 'melee', weapon: w, alt }; }
		if (this.ammo[w.id] <= 0) { this.fireCd = 0.25; this.events.push({ type: 'empty' }); this.startReload(); return null; }
		this.ammo[w.id]--; this.fireCd = w.interval;
		if (w.category === 'utility' || w.type === 'throwing' || w.projectile) {
			this.events.push({ type: 'throw' });
			if (this.ammo[w.id] <= 0) this.startReload(); // 단검·활만 재보급(reload>0), 유틸리티는 소진
			return { kind: 'throw', weapon: w };
		}
		const spread = currentSpread(w, this.bloom, this.speed, this.ads, this.onGround);
		this.bloom = bloomAfterShot(w, this.bloom);
		const rp = w.recoilPitch * (this.ads ? 0.6 : 1), ry = (Math.random() - 0.5) * 2 * w.recoilYaw;
		this.recoil.pitch += rp; this.recoil.yaw += ry;
		this.events.push({ type: 'fire' });
		return { kind: 'gun', spread, weapon: w };
	}

	// 반동이 반영된 조준 각도(라디안)
	aimAngles() {
		const d = Math.PI / 180;
		return { yaw: this.yaw + this.recoil.yaw * d, pitch: clamp(this.pitch + this.recoil.pitch * d, -1.55, 1.55) };
	}
	eyePos() { return { x: this.pos.x, y: this.pos.y + this.eye, z: this.pos.z }; }
}

export function anglesToDir(yaw, pitch) {
	const c = Math.cos(pitch);
	return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}
