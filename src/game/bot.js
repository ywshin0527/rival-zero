import { moveBody, BODY, hasLineOfSight } from '../core/collision.js';
import { RULES, botProfile, clamp, damageFor } from '../core/rules.js';
import { WEAPONS, botWeaponIds } from '../core/weapons.js';
import { anglesToDir } from './player.js';
import { jitter } from './shoot.js';

const PREF_DIST = { melee: 1.6, pistol: 12, rifle: 14, shotgun: 6, sniper: 26, marksman: 20, cannon: 16, beam: 10 };
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export class Bot {
	constructor(cfg) {
		this.cfg = cfg; this.weapon = WEAPONS[cfg.weapon]; this.p = botProfile(cfg.difficulty); this.meleeCd = cfg.meleeCd ?? 1.7;
		this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 };
		this.height = BODY.height; this.onGround = true;
		this.yaw = 0; this.pitch = 0; this.maxHp = cfg.hp ?? RULES.maxHealth; this.hp = this.maxHp; this.alive = true; this.swapT = 0;
		this.reset({ x: 0, z: 0 }, 1);
	}
	get speed() { return Math.hypot(this.vel.x, this.vel.z); }

	reset(spawn, faceZ) {
		this.pos.x = spawn.x; this.pos.y = 0; this.pos.z = spawn.z; this.vel.x = this.vel.y = this.vel.z = 0;
		this.hp = this.maxHp; this.alive = true; this.yaw = spawn.yaw ?? (faceZ > 0 ? Math.PI : 0); this.pitch = 0;
		this.ammo = this.weapon.mag; this.reloadT = 0; this.fireCd = 0.8; this.burst = 0; this.burstPause = 0.5;
		this.seeT = 0; this.lastKnown = null; this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeT = 1; this.goal = null; this.stuckT = 0; this.lastPos = { x: spawn.x, z: spawn.z };
		this.jumpCd = 0; this.dodgeT = 0; this.stunT = 0; this.windupT = 0; this.windup0 = 0; this.atk = null; this.atkN = 0; this.lunge = null; this.punchAt = null;
	}

	// 라운드마다 난이도 조정(스토리 foe.ramp): { difficulty, meleeCd }
	setLevel(l) { if (l.difficulty !== undefined) this.p = botProfile(l.difficulty); if (l.meleeCd !== undefined) this.meleeCd = l.meleeCd; }

	hear(pos) { if (this.alive) this.lastKnown = { x: pos.x, z: pos.z }; }

	// 반환: 이번 프레임 발사 정보 { origin, dir, weapon } | null
	update(dt, target, map, canAct) {
		if (!this.alive) return null;
		if (this.stunT > 0) { this.stunT -= dt; this.vel.x = this.vel.z = 0; return null; } // 기절: 이동·조준·사격 불가
		if (this.cfg.allWeapons && canAct) { // 보스: 모든 총기를 돌아가며 쓴다
			this.swapT -= dt;
			if (this.swapT <= 0) { const ids = botWeaponIds(); this.weapon = WEAPONS[ids[Math.floor(Math.random() * ids.length)]]; this.ammo = this.weapon.mag; this.reloadT = 0; this.swapT = 5 + Math.random() * 4; }
		}
		const eye = { x: this.pos.x, y: this.pos.y + 1.6, z: this.pos.z };
		const tc = { x: target.pos.x, y: target.pos.y + target.height * 0.62, z: target.pos.z };
		const sees = target.alive && hasLineOfSight(eye, tc, map.solids);
		if (sees) { this.seeT += dt; this.lastKnown = { x: target.pos.x, z: target.pos.z }; } else this.seeT = 0;

		// 조준 (각도 추적 + 오차)
		let aimOk = false;
		if (this.lastKnown && canAct) {
			const aimTarget = sees ? tc : { x: this.lastKnown.x, y: eye.y, z: this.lastKnown.z };
			const dx = aimTarget.x - eye.x, dy = aimTarget.y - eye.y, dz = aimTarget.z - eye.z;
			const dist = Math.hypot(dx, dz);
			const wantYaw = Math.atan2(-dx, -dz), wantPitch = Math.atan2(dy, dist);
			const maxStep = this.p.trackSpeed * Math.PI / 180 * dt;
			const dy2 = wrap(wantYaw - this.yaw), dp = wantPitch - this.pitch;
			this.yaw += clamp(dy2, -maxStep, maxStep); this.pitch += clamp(dp, -maxStep, maxStep);
			aimOk = Math.abs(dy2) < 0.08 && Math.abs(dp) < 0.1;
		}

		// 이동
		let mx = 0, mz = 0;
		if (canAct) {
			if (sees && this.lastKnown) {
				const dx = target.pos.x - this.pos.x, dz = target.pos.z - this.pos.z, dist = Math.hypot(dx, dz) || 1;
				const nx = dx / dist, nz = dz / dist, pref = PREF_DIST[this.weapon.type] ?? 12;
				this.strafeT -= dt;
				if (this.strafeT <= 0) { this.strafeDir *= Math.random() < 0.6 ? -1 : 1; this.strafeT = 0.5 + Math.random() * 1.1; }
				const melee = !!this.weapon.melee, range = melee ? (dist > (this.cfg.punch ? this.cfg.punch.reach * 0.6 : pref) ? 1 : 0) : dist > pref + 2 ? 1 : dist < pref - 3 ? -1 : 0;
				const sniper = this.weapon.type === 'sniper' || melee;
				mx = nx * range + -nz * this.strafeDir * this.p.strafe * (sniper ? 0.2 : 1);
				mz = nz * range + nx * this.strafeDir * this.p.strafe * (sniper ? 0.2 : 1);
			} else {
				const dest = this.lastKnown && Math.hypot(this.lastKnown.x - this.pos.x, this.lastKnown.z - this.pos.z) > 2.5 ? this.lastKnown : this.pickGoal(map);
				const dx = dest.x - this.pos.x, dz = dest.z - this.pos.z, d = Math.hypot(dx, dz);
				if (d < 1.5) { this.goal = null; if (this.lastKnown && d < 2.5) this.lastKnown = null; }
				else { mx = dx / d; mz = dz / d; }
			}
		}
		if (this.cfg.stationary || this.windupT > 0) { mx = mz = 0; }
		const ml = Math.hypot(mx, mz);
		if (ml > 0) { mx /= ml; mz /= ml; }
		const sp = RULES.walkSpeed * this.p.speedMult * this.weapon.moveMult * (this.cfg.moveMult ?? 1) * 0.9;
		const accel = 40 * dt;
		this.vel.x += (mx * sp - this.vel.x) * Math.min(1, accel / sp * 2);
		this.vel.z += (mz * sp - this.vel.z) * Math.min(1, accel / sp * 2);
		if (this.lunge) { this.vel.x = this.lunge.x; this.vel.z = this.lunge.z; if ((this.lunge.t -= dt) <= 0) this.lunge = null; } // 주먹 내지르며 덮치기
		if (!this.cfg.stationary) this.vel.y -= RULES.gravity * dt;
		this.jumpCd -= dt;
		if (!this.cfg.stationary) moveBody(this, dt, map.colliders);
		// 막힘 감지 → 점프/목표 변경
		this.stuckT += dt;
		if (this.stuckT > 0.5) {
			const moved = Math.hypot(this.pos.x - this.lastPos.x, this.pos.z - this.lastPos.z);
			if (ml > 0 && moved < 0.5) { if (this.onGround && this.jumpCd <= 0) { this.vel.y = RULES.jumpSpeed; this.jumpCd = 1; } this.goal = null; this.strafeDir *= -1; }
			this.lastPos = { x: this.pos.x, z: this.pos.z }; this.stuckT = 0;
		}

		// 사격
		this.fireCd -= dt; this.burstPause -= dt;
		if (!this.weapon.melee && this.cfg.volley && canAct && sees) { // 마지막 보스: 총을 쏘다가 몸에 달린 미사일을 일제히 발사(떨어질 자리에 붉은 원)
			const v = this.cfg.volley; this.volleyT = (this.volleyT ?? v.every) - dt;
			if (this.volleyT <= 0) {
				this.volleyT = v.every; const spots = [{ x: target.pos.x, z: target.pos.z }];
				for (let i = 1, n = 0; i < v.count && n < 60; n++) {
					const a = Math.random() * Math.PI * 2, r = v.radius * 1.4 + Math.random() * v.spread, x = target.pos.x + Math.cos(a) * r, z = target.pos.z + Math.sin(a) * r;
					if (Math.abs(x) > map.hx - 1 || Math.abs(z) > map.hz - 1 || spots.some(q => Math.hypot(q.x - x, q.z - z) < v.radius * 1.5)) continue;
					spots.push({ x, z }); i++;
				}
				return { melee: true, slam: true, missile: true, icicles: spots, r: v.radius, fall: v.fall, dmg: Math.round(v.dmg * this.p.dmgMult), weapon: this.weapon };
			}
		}
		if (this.weapon.melee && this.cfg.punch) { // 괴물 중간보스: 주먹 날리기와 땅 찍기(고드름)를 번갈아 쓴다
			const pc = this.cfg.punch, sl = this.cfg.slam, d = Math.hypot(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
			const toward = () => { const k = Math.min(d, pc.reach) / (d || 1); return { x: this.pos.x + (target.pos.x - this.pos.x) * k, z: this.pos.z + (target.pos.z - this.pos.z) * k }; };
			if (this.windupT > 0) {
				this.windupT -= dt;
				if (this.atk === 'punch') { // 주먹을 젖히는 동안 붉은 원이 나를 따라오다가 마지막 lock초에 멈춘다
					if (this.windupT > pc.lock) {
						const w = toward(), ex = w.x - this.punchAt.x, ez = w.z - this.punchAt.z, el = Math.hypot(ex, ez), st = pc.follow * dt;
						if (el > st) { this.punchAt.x += ex / el * st; this.punchAt.z += ez / el * st; } else { this.punchAt.x = w.x; this.punchAt.z = w.z; }
						this.yaw = Math.atan2(-(this.punchAt.x - this.pos.x), -(this.punchAt.z - this.pos.z));
					}
					if (this.windupT > 0) return null;
					this.fireCd = pc.cd ?? this.weapon.interval;
					return { melee: true, punch: true, at: { ...this.punchAt }, r: pc.radius, fly: pc.fly, dmg: Math.round(this.weapon.damage * this.p.dmgMult), weapon: this.weapon };
				}
				if (this.windupT > 0) return null; // 땅 찍기: 두 팔을 치켜들었다가 쾅 → 고드름 자리(내 발밑 + 주변) 표시
				this.fireCd = sl.cd ?? this.weapon.interval;
				const spots = [{ x: target.pos.x, z: target.pos.z }];
				for (let i = 1, n = 0; i < sl.icicles && n < 60; n++) {
					const a = Math.random() * Math.PI * 2, r = sl.radius * 1.4 + Math.random() * sl.spread, x = target.pos.x + Math.cos(a) * r, z = target.pos.z + Math.sin(a) * r;
					if (map.colliders.zone && !map.colliders.zone(x, z)) continue;
					if (spots.some(q => Math.hypot(q.x - x, q.z - z) < sl.radius * 1.5)) continue;
					spots.push({ x, z }); i++;
				}
				return { melee: true, slam: true, missile: !!sl.missile, icicles: spots, r: sl.radius, fall: sl.fall, dmg: Math.round(sl.dmg * this.p.dmgMult), weapon: this.weapon };
			}
			if (!canAct || !sees || this.fireCd > 0 || d > pc.trigger) return null;
			this.atk = sl && (this.atkN = (this.atkN ?? 0) + 1) % 2 === 0 ? 'slam' : 'punch';
			this.windupT = this.windup0 = this.atk === 'slam' ? sl.windup : pc.windup;
			if (this.atk === 'slam') return null;
			this.punchAt = toward();
			return { telegraph: { x: this.punchAt.x, z: this.punchAt.z, r: pc.radius, t: pc.windup, follow: this } };
		}
		if (this.weapon.melee) { // 카타나: 붙어서 벤다 (사거리·간격은 무기 수치)
			if (!canAct || !sees || this.seeT < this.p.reaction) return null;
			const reach = this.weapon.melee.reach * 0.75, d = Math.hypot(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
			if (d > reach || this.fireCd > 0) return null;
			this.fireCd = this.weapon.interval * this.meleeCd; // 근접 봇 공격 간격(클수록 느리다)
			return { melee: true, reach, dmg: Math.round(this.weapon.damage * this.p.dmgMult), weapon: this.weapon };
		}
		if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.weapon.mag; return null; }
		if (!canAct || !sees || this.seeT < this.p.reaction || !aimOk) return null;
		if (this.ammo <= 0) { this.reloadT = this.weapon.reload * 1.15; return null; }
		if (this.fireCd > 0 || this.burstPause > 0) return null;
		this.ammo--;
		this.fireCd = this.weapon.interval * (this.weapon.auto ? 1 : 1.6);
		if (--this.burst <= 0) {
			this.burst = this.p.burstMin + Math.floor(Math.random() * (this.p.burstMax - this.p.burstMin + 1));
			this.burstPause = this.weapon.type === 'sniper' ? 0.4 : 0.25 + Math.random() * 0.6;
		}
		const dist = Math.hypot(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
		const err = this.p.aimError * (1 + clamp(dist / 40, 0, 1)) * (this.speed > 1 ? 1.3 : 1);
		const base = anglesToDir(this.yaw, this.pitch);
		const dirs = [];
		for (let i = 0; i < this.weapon.pellets; i++) dirs.push(jitter(base, err + this.weapon.spread * (this.weapon.pellets > 1 ? 1 : 0.6)));
		return { origin: eye, dirs, weapon: this.weapon, dmgMult: this.p.dmgMult };
	}

	pickGoal(map) {
		if (!this.goal || Math.random() < 0.002) this.goal = map.waypoints[Math.floor(Math.random() * map.waypoints.length)];
		return this.goal;
	}
}
