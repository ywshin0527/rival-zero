import { shellMesh } from '../engine/shell.js';
import * as THREE from 'three';
import { buildMap, buildLobby, caveRoof } from '../core/maps.js';
import { RULES, damageFor, roundOutcome, matchWinner, matchReward, rankedDelta, rankedBotDelta, isBackstab, clamp, currentSpread, explosionDamage, meleeHit, reflectVelocity, stepProjectile } from '../core/rules.js';
import { hasLineOfSight, BODY, moveBody } from '../core/collision.js';
import { trailSpot, bridgeSite, journeySpot, MOUNTAIN, trailDistance, journeyT, nearestTrail } from '../core/mountain.js';
const MOUNTAIN_CAVE_T = MOUNTAIN.caveT;
import { WEAPONS, SKINS, CATEGORIES } from '../core/weapons.js';
import { buildArena } from '../engine/arena.js';
import { createHumanoid, animateHumanoid } from '../engine/humanoid.js';
import { animateBody } from '../engine/anim.js';
import { createStoryCine } from '../engine/cine.js';
import { createPerson, createMonster } from '../engine/cast.js';
import { RemoteFoe } from './remote.js';
import { createViewmodel, modelClone } from '../engine/viewmodel.js';
import { createFx } from '../engine/fx.js';
import * as sfx from '../engine/audio.js';
import { Player, anglesToDir } from './player.js';
import { Bot } from './bot.js';
import { hitscan, hitscanAny, jitter } from './shoot.js';
import { UPCOMING } from '../core/events.js';
import { snowReward, SNOW } from '../core/snow.js';
import { buildLobbyDecor, makeBoard, winterOn } from '../engine/lobby.js';

const rand = a => a[Math.floor(Math.random() * a.length)];

export class Game {
	constructor(rd, input, hud) {
		this.rd = rd; this.input = input; this.hud = hud; rd.scene.userData.camera = rd.camera; // 지형 맵이 숲 LOD·그림자를 카메라에 맞춘다
		this.state = 'idle'; this.player = new Player(); this.bot = null; this.arena = null; this.map = null;
		this.viewmodel = createViewmodel(rd.gunScene); this.fx = createFx(rd.scene);
		this.botMesh = null; this.shake = 0; this.fov = 85; this.settings = { sens: 1, volume: 0.7, fov: 85 };
		this.thrown = []; this.fires = []; this.dummies = []; this.lobbyDecor = null; this.lobbyFrozen = false; this.onMatchEnd = null; this.paused = false; this.headless = false; this.menuT = 0; this.online = null; this.mines = []; this.foeBalls = []; this.squad = []; this.ally = null; this.tele = null; this.hazards = []; this.lobbyRefillT = 0;
	}

	startMatch(cfg) {
		this.stopMatch();
		this.cfg = cfg; this.map = buildMap(cfg.mapId); this.player.maxHp = cfg.playerHp ?? RULES.maxHealth; // 스토리 전투는 내 체력을 따로 줄 수 있다
		this.arena = buildArena(this.rd.scene, this.map);
		this.bot = this.makeBot(cfg.bot);
		this.botMesh = this.foeMesh(cfg.bot); this.rd.scene.add(this.botMesh);
		this.squad = (cfg.squad ?? []).map(c => { const bot = this.makeBot(c), mesh = this.foeMesh(c); this.rd.scene.add(mesh); return { bot, mesh, cfg: c }; });
				this.ally = cfg.ally ? (() => { const bot = new Bot({ name: '친구', weapon: 'vx7', difficulty: 2, hp: 9999, ally: true }), mesh = createPerson('friend', { hold: 'rifle' }); this.rd.scene.add(mesh); return { bot, mesh }; })() : null;
		this.player.dashEnabled = !!cfg.dash;
		this.toWin = cfg.toWin ?? RULES.roundsToWin; this.botToWin = cfg.botToWin ?? this.toWin; this.hud.setToWin(this.toWin, this.botToWin);
		this.player.loadout = cfg.loadout; this.player.weaponId = cfg.loadout[0]; this.player.prevId = cfg.loadout[1];
		this.wins = { player: 0, bot: 0 }; this.round = 0; this.stats = { kills: 0, deaths: 0, headshots: 0 };
		this.viewmodel.set(this.player.weapon, this.skinFor(this.player.weaponId));
		sfx.startAmbient(cfg.mapId === 'vault' ? 'vault' : 'foundry');
		this.hud.showHud(true); this.hud.setBot(cfg.bot.name); this.counterLabel();
		this.nextRound();
	}

	// ---------- 여정 탐험: 맵을 직접 걸어 목표 지점까지(적 없음, 친구가 따라온다) ----------
	startExplore(cfg) {
		this.stopMatch();
		this.cfg = { ...cfg, explore: true }; this.map = buildMap(cfg.mapId); this.arena = buildArena(this.rd.scene, this.map);
		const st = journeySpot(cfg.from), goal = journeySpot(cfg.to);
		this.player.loadout = cfg.loadout; this.player.weaponId = cfg.loadout[0]; this.player.prevId = cfg.loadout[1];
		this.player.resetRound({ x: st.x, z: st.z, yaw: st.yaw }, 1, true); this.player.pos.y = st.y;
		this.viewmodel.set(this.player.weapon, this.skinFor(this.player.weaponId));
		if (cfg.alone) this.ally = null; else { // 친구가 곁을 따라온다(친구가 없는 구간은 혼자)
		const mesh = createPerson('friend', { hold: 'rifle' }); this.rd.scene.add(mesh);
		const fs = trailSpot(cfg.from.t ?? MOUNTAIN_CAVE_T, 2.2), fb = { pos: { x: fs.x, y: fs.y, z: fs.z }, vel: { x: 0, y: 0, z: 0 }, height: BODY.height, onGround: true, yaw: st.yaw, pitch: 0, alive: true, speed: 0, cfg: {} };
		this.ally = { bot: fb, mesh, follow: true }; }
		// 목표 표시: 하늘로 솟는 빛기둥 + 바닥 고리
		const gm = new THREE.Group(), beamM = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
		const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 60, 16, 1, true), beamM); beam.position.y = 30; gm.add(beam);
		const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3, 40), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15; gm.add(ring);
		gm.position.set(goal.x, goal.y, goal.z); this.rd.scene.add(gm);
		// 길 안내: 산길을 따라 10m마다 빛 점(직선으로 가려다 비탈·투명 벽에 막히지 않게)
		{ const t0 = cfg.from.t ?? MOUNTAIN.caveT, t1 = journeyT(cfg.to), pts = []; let acc = 0, prev = trailSpot(Math.min(t0, t1), 0);
			for (let t = Math.min(t0, t1); t <= Math.max(t0, t1); t += 0.0015) { const q = trailSpot(t, 0); acc += Math.hypot(q.x - prev.x, q.z - prev.z); prev = q; if (acc >= 10) { acc = 0; pts.push(q); } }
			const dm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.9, depthTest: false }), Math.max(1, pts.length)); const mat = new THREE.Matrix4();
			pts.forEach((q, i) => { mat.setPosition(q.x, q.y + 1.4, q.z); dm.setMatrixAt(i, mat); }); dm.count = pts.length; dm.frustumCulled = false; this.rd.scene.add(dm); this.guide = dm; }
		this.goal = { x: goal.x, z: goal.z, tGoal: journeyT(cfg.to), r: cfg.to.cave ? 7 : 5, mesh: gm, beam, ring, label: cfg.goal, t: 0 };
		sfx.startAmbient('foundry'); this.hud.showHud(true); this.hud.lobby(true); this.hud.objective(cfg.goal, null);
		this.hud.banner(cfg.title ?? '', cfg.goal, 2.4); this.state = 'explore';
	}
	updateExplore(dt) {
		const { input, player } = this, g = this.goal;
		player.update(dt, input, this.map.colliders, this.settings.sens, true);
		for (const e of player.events) if (e.type !== 'shot') this.playerEvent(e);
		player.hp = RULES.maxHealth; player.alive = true;
		// 친구: 내 뒤 옆으로 따라 걷는다(멀어지면 뛰어서)
		const f = this.ally?.bot;
		if (f) {
			const bx = player.pos.x + Math.sin(player.yaw) * 2.2 + Math.cos(player.yaw) * 1.6, bz = player.pos.z + Math.cos(player.yaw) * 2.2 - Math.sin(player.yaw) * 1.6;
			const dx = bx - f.pos.x, dz = bz - f.pos.z, d = Math.hypot(dx, dz), sp = d > 6 ? RULES.walkSpeed * 1.35 : d > 1 ? RULES.walkSpeed * Math.min(1, d / 3) : 0;
			f.vel.x += ((d > 0.01 ? dx / d : 0) * sp - f.vel.x) * Math.min(1, dt * 6); f.vel.z += ((d > 0.01 ? dz / d : 0) * sp - f.vel.z) * Math.min(1, dt * 6); f.vel.y -= RULES.gravity * dt;
			moveBody(f, dt, this.map.colliders);
			if (d > 25) { f.pos.x = bx; f.pos.z = bz; f.pos.y = this.map.solids.terrain ? this.map.solids.terrain(bx, bz) : 0; } // 너무 멀어지면 곁으로
			const v = Math.hypot(f.vel.x, f.vel.z); f.speed = v; if (v > 0.4) f.yaw = Math.atan2(-f.vel.x, -f.vel.z); else f.yaw = Math.atan2(-(player.pos.x - f.pos.x), -(player.pos.z - f.pos.z));
		}
		g.t += dt; g.ring.scale.setScalar(1 + Math.sin(g.t * 3) * 0.08); g.beam.material.opacity = 0.25 + Math.sin(g.t * 2) * 0.1;
		const dist = Math.hypot(player.pos.x - g.x, player.pos.z - g.z);
		const off = nearestTrail(player.pos.x, player.pos.z).d; // 산길 중심에서 벗어난 거리
		this.hud.objective(off > 7 ? '산길을 벗어났어요 — 노란 점을 따라가세요' : g.label, trailDistance(nearestTrail(player.pos.x, player.pos.z).p.t, g.tGoal)); // 산길을 따라 걸어야 하는 거리
		this.render(dt, true); input.endFrame();
		if (dist <= g.r) { this.state = 'idle'; this.hud.objective(null); this.input.unlock(); sfx.play('go'); this.onExploreDone?.(); }
	}

	makeBot(c) { const b = new Bot(c); b.post = c.post ?? null; if (c.scale) { b.height = BODY.height * c.scale; b.hitPad = (c.scale - 1) * 0.45; } return b; }
	meshFor(b) { return b === this.bot ? this.botMesh : this.ally?.bot === b ? this.ally.mesh : this.squad.find(q => q.bot === b)?.mesh; }
	foeMesh(c) { return c.cast === 'monster' ? createMonster({ scale: c.scale }) : c.cast ? (() => { const m = createPerson(c.cast, { hold: c.weapon === 'katana' ? 'katana' : 'rifle' }); if (c.scale) m.scale.setScalar(c.scale); return m; })() : createHumanoid(c.color, c.color); }
	// 슬램 예고: 바닥에 붉은 원(범위)을 깐다
	showTele(t) {
		this.hideTele();
		const g = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.28, depthWrite: false }), ring = new THREE.MeshBasicMaterial({ color: 0xff5a3a, depthWrite: false });
		const disc = new THREE.Mesh(new THREE.CircleGeometry(t.r, 48), red); disc.rotation.x = -Math.PI / 2; const rg = new THREE.Mesh(new THREE.RingGeometry(t.r - 0.25, t.r, 48), ring); rg.rotation.x = -Math.PI / 2;
		g.add(disc, rg); g.position.set(t.x, 0.06, t.z); this.rd.scene.add(g); this.tele = { g, red, t: t.t, T: t.t, follow: t.follow ?? null };
	}
	hideTele() { if (this.tele) { this.rd.scene.remove(this.tele.g); this.tele = null; } }
	// 위험 지대(괴물 주먹·고드름): 바닥에 붉은 원 → T초 뒤 주먹/고드름이 도착해 원 안이면 피해
	spawnHazard(h) {
		const g = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.2, depthWrite: false }), ring = new THREE.MeshBasicMaterial({ color: 0xff5a3a, depthWrite: false });
		const disc = new THREE.Mesh(new THREE.CircleGeometry(h.r, 40), red); disc.rotation.x = -Math.PI / 2; const rg = new THREE.Mesh(new THREE.RingGeometry(h.r - 0.2, h.r, 40), ring); rg.rotation.x = -Math.PI / 2;
		g.add(disc, rg); g.position.set(h.x, 0.07, h.z); this.rd.scene.add(g);
		let obj;
		if (h.kind === 'missile') { // 미사일: 하늘에서 비스듬히 내리꽂힌다(붉은 원 자리에 폭발)
			obj = new THREE.Group(); const bodyM = new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.3, metalness: 0.9 }), fireM = new THREE.MeshBasicMaterial({ color: 0xff8a2a });
			const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.8, 12), bodyM); const nose = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0xd03a2a, roughness: 0.4 })); nose.position.y = -1.2; const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 8), fireM); fl.position.y = 1.4; fl.rotation.x = Math.PI;
			obj.add(body, nose, fl); h.top = 34; obj.position.set(h.x + 10, h.top, h.z); obj.lookAt(h.x, 0, h.z); obj.rotateX(-Math.PI / 2);
		} else if (h.kind === 'ice') { // 고드름: 천장에 매달려 반짝이다가 마지막에 떨어진다
			obj = new THREE.Group(); const iceM = new THREE.MeshStandardMaterial({ color: 0xcfeaff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88, emissive: 0x4a7aa0, emissiveIntensity: 0.35 });
			const big = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.4, 8), iceM); big.rotation.x = Math.PI; obj.add(big);
			for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.5, 6), iceM); c.rotation.x = Math.PI; c.position.set(Math.cos(i * 2.1) * 0.45, 0.6, Math.sin(i * 2.1) * 0.45); obj.add(c); }
			h.top = (this.map.cave ? caveRoof(h.x, h.z) : 16) - 1.8;
			obj.position.set(h.x, h.top, h.z);
		} else { // 주먹: 털 뭉치 주먹(손가락 마디·발톱)
			obj = new THREE.Group(); const fur = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.95 }), skin = new THREE.MeshStandardMaterial({ color: 0x3c3d40, roughness: 0.7 });
			const fist = new THREE.Mesh(new THREE.SphereGeometry(1.25, 16, 12), fur); fist.scale.set(1, 0.85, 1.15); obj.add(fist);
			for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), skin); k.position.set((i - 1.5) * 0.55, 0.15, 1.05); obj.add(k); }
			obj.position.copy(h.from); obj.lookAt(h.x, 0.8, h.z);
		}
		obj.traverse(o => { o.castShadow = true; }); this.rd.scene.add(obj);
		this.hazards.push({ ...h, t: 0, g, red, obj });
	}
	clearHazards() { for (const h of this.hazards) { this.rd.scene.remove(h.g); this.rd.scene.remove(h.obj); } this.hazards = []; }
	updateHazards(dt) {
		const p = this.player;
		for (const h of this.hazards.slice()) {
			h.t += dt; const k = Math.min(1, h.t / h.T);
			h.red.opacity = 0.18 + 0.45 * k + (k > 0.7 ? 0.15 * Math.sin(h.t * 40) : 0);
			if (h.kind === 'missile') { const f = k * k; h.obj.position.set(h.x + 10 * (1 - f), h.top * (1 - f) + 0.6, h.z); }
			else if (h.kind === 'ice') { const f = Math.max(0, (k - 0.62) / 0.38); h.obj.position.y = h.top - (h.top - 1.7) * f * f; h.obj.rotation.y = Math.sin(h.t * 30) * 0.04 * (1 - f); }
			else { const e = k * k, y = h.from.y + (1 - h.from.y) * e + Math.sin(k * Math.PI) * 2.5; h.obj.position.set(h.from.x + (h.x - h.from.x) * e, y, h.from.z + (h.z - h.from.z) * e); h.obj.scale.setScalar(1 + k * 0.4); }
			if (k < 1) continue;
			const hitPt = { x: h.x, y: 0.05, z: h.z }; this.snowSplat(hitPt, { x: 0, y: 1, z: 0 }); this.shake = Math.max(this.shake, h.kind === 'fist' ? 0.6 : h.kind === 'missile' ? 0.8 : 0.35);
			sfx.play(h.kind === 'fist' || h.kind === 'missile' ? 'boom' : 'glass', { gain: h.kind === 'fist' ? 0.6 : 0.7, pan: clamp(this.relPan(hitPt), -1, 1) });
			if (p.alive && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) <= h.r + 0.3 && p.pos.y < 3) { const hp0 = p.hp; this.damagePlayer(h.dmg, h.src ? { x: h.src.pos.x, z: h.src.pos.z } : null); if (p.hp < hp0) sfx.play('hurt'); }
			this.rd.scene.remove(h.g); this.rd.scene.remove(h.obj); this.hazards.splice(this.hazards.indexOf(h), 1);
		}
	}

	// 메뉴 배경: 아레나를 천천히 도는 카메라
	menuScene(mapId = 'skyline') {
		this.stopMatch();
		this.map = buildMap(mapId); this.arena = buildArena(this.rd.scene, this.map); this.state = 'menu'; this.viewmodel.hide();
	}


	// ---------- 온라인 대전 (서버가 라운드 진행, 각자 자기 체력 보고) ----------
	startOnline(cfg, net) {
		this.stopMatch();
		const o = cfg.opp, tint = SKINS[o.skin]?.accent ?? 0xff6a8a;
		this.cfg = { ...cfg, mapId: cfg.mapId, bot: { name: o.name, difficulty: cfg.ranked ? 3 : 1, color: tint } };
		this.map = buildMap(cfg.mapId); this.arena = buildArena(this.rd.scene, this.map);
		this.toWin = this.botToWin = RULES.roundsToWin; this.hud.setToWin(this.toWin, this.botToWin); this.bot = new RemoteFoe(); this.botMesh = createHumanoid(tint, tint); this.rd.scene.add(this.botMesh);
		this.online = { net, you: cfg.you, ranked: cfg.ranked, sendT: 0, pend: 0, sentDead: false, oppRp: o.rp ?? 0, myRp: cfg.myRp ?? 0, over: false, snow: cfg.mode === 'snow' };
		this.player.loadout = cfg.loadout; this.player.weaponId = cfg.loadout[0]; this.player.prevId = cfg.loadout[1];
		this.wins = { player: 0, bot: 0 }; this.round = 0; this.stats = { kills: 0, deaths: 0, headshots: 0 };
		this.viewmodel.set(this.player.weapon, this.skinFor(this.player.weaponId));
		sfx.startAmbient(cfg.mapId === 'vault' ? 'vault' : 'foundry');
		this.hud.showHud(true); this.hud.setBot(o.name);
		this.state = 'countdown'; this.timer = 99; this.roundTime = 0; this.lastBeep = 99;
		this.player.resetRound({ x: 0, z: cfg.you === 0 ? 24 : -24 }, cfg.you === 0 ? -1 : 1, cfg.mode === 'snow');
		this.hud.banner(cfg.mode === 'snow' ? 'SNOWBALL' : cfg.ranked ? 'RANKED' : 'FRIENDLY', o.name + ' 와(과) ' + (cfg.mode === 'snow' ? '눈싸움' : '결투'), 1.6);
	}

	onNet(m) {
		const on = this.online; if (!on) return;
		const p = this.player, me = on.you;
		switch (m.t) {
			case 's': this.bot.apply(m); break;
			case 'sb': this.spawnFoeBall({ x: m.ox, y: m.oy, z: m.oz }, { x: m.dx, y: m.dy, z: m.dz }, WEAPONS.snowball, 0); sfx.play('snowball', { pan: clamp(this.relPan({ x: m.ox, z: m.oz }), -1, 1), gain: 0.6 }); break;
			case 'mine': { const w = WEAPONS[m.id === 'c4' ? 'c4' : 'mine']; this.addMine({ x: m.x, y: m.y, z: m.z }, w, 'foe'); break; }
			case 'c4boom': for (let i = this.mines.length - 1; i >= 0; i--) { const q = this.mines[i]; if (q.owner === 'foe' && q.w.throwable.kind === 'c4') { this.c4Blast(q.pos, q.w, false); this.rd.scene.remove(q.mesh); this.mines.splice(i, 1); } } break;
			case 'mineGone': for (let i = this.mines.length - 1; i >= 0; i--) if (this.mines[i].owner === 'foe') { this.rd.scene.remove(this.mines[i].mesh); this.mines.splice(i, 1); } break;
			case 'f': {
				const w = WEAPONS[m.w]; if (!w) break;
				const o = new THREE.Vector3(m.ox, m.oy, m.oz), e = new THREE.Vector3(m.ex, m.ey, m.ez);
				const dist = Math.hypot(p.pos.x - m.ox, p.pos.z - m.oz);
				sfx.play(w.id, { pan: clamp(this.relPan(o), -1, 1), gain: clamp(1.1 - dist / 60, 0.25, 1) * 0.8 });
				this.fx.tracer(o, e, w.tracer, 0.09); break;
			}
			case 'dmg':
				if (this.state === 'live') {
					if (m.dmg > 0) { this.damagePlayer(m.dmg, { x: m.x, z: m.z }); sfx.play('hurt'); }
					if (m.stun > 0) { p.stunT = m.stun; this.hud.banner('STUNNED', `${m.stun}초 동안 움직일 수 없어요`, 1.4, 'lose'); sfx.play('hurt'); }
				} break;
			case 'phase': {
				this.wins = { player: m.wins[me], bot: m.wins[1 - me] }; this.round = m.round;
				if (m.phase === 'countdown') {
					const ps = this.map.spawns[m.spawns[me]], bs = this.map.spawns[m.spawns[1 - me]];
					p.resetRound(ps, ps.z < 0 ? 1 : -1, this.cfg.mode === 'snow'); this.bot.reset(bs, bs.z < 0 ? 1 : -1);
					this.viewmodel.cancelReload(); this.clearThrown(); this.fx.clear(); on.sentDead = false; on.pend = 0;
					this.state = 'countdown'; this.timer = m.time; this.roundTime = RULES.roundTime; this.lastBeep = 99; this.lastHitZone = null;
					this.hud.round(this.round, this.wins); this.counterLabel(); this.hud.banner(`ROUND ${this.round}`, this.cfg.bot.name + ' 와(과) 결투', 1.4);
				} else if (m.phase === 'live') {
					this.state = 'live'; this.roundTime = m.time; sfx.play('go'); this.hud.count('FIGHT');
				} else if (m.phase === 'roundEnd') {
					this.state = 'roundEnd'; this.timer = m.time;
					const out = m.winner === me ? 'player' : m.winner === -1 ? 'draw' : 'bot';
					if (out === 'player') { this.stats.kills++; if (this.lastHitZone === 'head') this.stats.headshots++; sfx.play('kill'); } else if (out === 'bot') this.stats.deaths++;
					this.hud.round(this.round, this.wins); this.counterLabel();
					this.hud.banner(out === 'player' ? 'ROUND 승리' : out === 'bot' ? 'ROUND 패배' : '무승부', out === 'draw' ? '다시 시작합니다' : `${this.wins.player} : ${this.wins.bot}`, 2.6, out);
				}
				break;
			}
			case 'end': this.wins = { player: m.wins[me], bot: m.wins[1 - me] }; this.finishOnline(m.winner === me, m.reason); break;
		}
	}

	finishOnline(won, reason) {
		const on = this.online; if (!on || on.over) return; on.over = true;
		const reward = matchReward({ won, kills: this.stats.kills, deaths: this.stats.deaths, headshots: this.stats.headshots, difficulty: on.ranked ? 3 : 1 });
		const rp = on.ranked ? rankedDelta(on.myRp, on.oppRp, won) : 0;
		this.state = 'matchEnd'; sfx.play(won ? 'win' : 'lose'); this.input.unlock();
		if (reason === 'left') this.hud.banner('상대가 나갔어요', '', 2);
		this.onMatchEnd?.({ won, ...reward, rp, kills: this.stats.kills, deaths: this.stats.deaths, headshots: this.stats.headshots, wins: { ...this.wins }, ranked: on.ranked, online: true, ...(on.snow ? snowReward(won) : {}) });
	}

	// 진행 중 나가면 패배 처리 (랭크는 RP 차감)
	forfeitResult() {
		const on = this.online; if (!on || on.over || this.state === 'matchEnd') return null;
		on.over = true;
		const reward = matchReward({ won: false, kills: this.stats.kills, deaths: this.stats.deaths, headshots: this.stats.headshots, difficulty: 1 });
		return { won: false, ...reward, rp: on.ranked ? rankedDelta(on.myRp, on.oppRp, false) : 0, kills: this.stats.kills, deaths: this.stats.deaths, headshots: this.stats.headshots, wins: { ...this.wins }, ranked: on.ranked, online: true, ...(on.snow ? snowReward(false) : {}) };
	}

	updateOnline(dt) {
		const { input, player, bot, online: on } = this;
		const live = this.state === 'live', frozen = this.state === 'countdown';
		player.update(dt, input, this.map.colliders, this.settings.sens, !frozen && this.state !== 'matchEnd');
		for (const e of player.events) this.playerEvent(e);
		if (live) {
			this.fireShot(player.tryFire(input, true, this.autoFlag()));
			this.updateThrown(dt); this.updateFoeBalls(dt); this.roundTime -= dt;
			if (!player.alive && !on.sentDead) { on.sentDead = true; on.net.send({ t: 'dead' }); }
		} else if (frozen) {
			this.timer -= dt; const n = Math.ceil(this.timer);
			if (n !== this.lastBeep && n > 0 && n <= RULES.countdown) { this.lastBeep = n; sfx.play('beep'); this.hud.count(n); }
		}
		bot.step(dt);
		on.sendT -= dt;
		if (on.sendT <= 0) {
			on.sendT = 0.05;
			on.net.send({ t: 's', x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, hp: player.hp, h: player.height, w: player.weaponId });
			if (on.pend >= 1) { on.net.send({ t: 'hit', dmg: Math.floor(on.pend), zone: 'body', x: player.pos.x, z: player.pos.z }); on.pend -= Math.floor(on.pend); }
		}
		this.render(dt, true); input.endFrame();
	}

	// ---------- 컷신: 아레나 + 주인공/상대 + 카메라 연출 ----------
	cineStart(mapId, story = {}) {
		this.stopMatch();
		this.map = buildMap(mapId); this.arena = buildArena(this.rd.scene, this.map); this.viewmodel.hide();
		this.cine = createStoryCine(this.rd.scene, story);
		sfx.startAmbient(mapId === 'vault' ? 'vault' : 'foundry'); this.state = 'cine';
	}
	cineShot(id) { this.cine?.shot(id); }
	cineAct(a) { this.cine?.act?.(a); }
	cineSay(who) { this.cine?.say?.(who); }

	stopMatch() {
		this.player.maxHp = RULES.maxHealth;
		if (this.online) { this.online.net.close(); this.online = null; }
		if (this.cine) { this.cine.dispose(); this.cine = null; }
		if (this.arena) { this.arena.dispose(); this.arena = null; }
		if (this.botMesh) { this.rd.scene.remove(this.botMesh); this.botMesh = null; }
		for (const q of this.squad) this.rd.scene.remove(q.mesh); this.squad = []; if (this.ally) this.rd.scene.remove(this.ally.mesh); this.ally = null; if (this.guide) { this.rd.scene.remove(this.guide); this.guide = null; } if (this.goal) { this.rd.scene.remove(this.goal.mesh); this.goal = null; this.hud.objective(null); } this.hideTele(); this.clearHazards(); this.player.dashEnabled = false;
		this.clearLobby(); this.clearThrown(); this.fx.clear(); sfx.stopAmbient(); this.state = 'idle'; this.hud.showHud(false); this.hud.lobby(false); this.bot = null;
	}

	// ---------- 로비: 걸어 다니며 사격장에서 연습 ----------
	lobbyStart(cfg) {
		this.stopMatch();
		this.cfg = { skin: cfg.skin, weaponSkins: cfg.weaponSkins, mapId: 'lobby' }; this.lobbyWinter = winterOn(); this.map = buildLobby({ winter: this.lobbyWinter });
		this.arena = buildArena(this.rd.scene, this.map);
		this.lobbyDecor = buildLobbyDecor(this.rd.scene, this.map, UPCOMING);
		const r = this.map.range;
		this.dummies = r.targets.map(t => {
			const mesh = t.kind === 'board' ? makeBoard(t.scale) : createHumanoid(r.color, r.color); if (t.kind !== 'board') mesh.rotation.y = Math.PI; this.rd.scene.add(mesh);
			return { board: t.kind === 'board', hitPad: t.hitPad ?? 0, pos: { x: t.x, y: 0, z: t.z }, home: { x: t.x, z: t.z }, move: t.move, speed: t.speed, t: Math.random() * 6, spd: 0,
				height: BODY.height, hp: RULES.maxHealth, alive: true, deadT: 0, mesh, yaw: Math.PI };
		});
		this.player.loadout = cfg.loadout; this.player.prevId = cfg.loadout[1];
		const sp = this.map.spawns[0]; this.player.resetRound(sp, -1, true); this.player.fireCd = 0;
		this.thrown.length = 0; this.fires.length = 0; this.lobbyFrozen = false; this.paused = false;
		this.inRange = false; this.realLoadout = null;
		this.state = 'lobby'; this.viewmodel.set(this.player.weapon, this.skinFor(this.player.weaponId));
		sfx.startAmbient('vault'); this.hud.lobby(true);
	}

	lobbyRefresh({ loadout, skin, weaponSkins }) {
		this.cfg.weaponSkins = weaponSkins;
		this.realLoadout = null;
		const p = this.player; p.loadout = loadout; p.prevId = loadout[1];
		for (const id of loadout) p.ammo[id] = WEAPONS[id].mag;
		if (!loadout.includes(p.weaponId)) p.weaponId = loadout[0];
		this.cfg.skin = skin; this.lobbyFrozen = false;
	}

	// 무기별로 입힌 스킨(배낭 케이스)이 있으면 그것을, 없으면 장착 스킨을 쓴다
	skinFor(id) { return this.cfg?.weaponSkins?.[id] ?? this.cfg?.skin; }

	trialEquip(id) {
		if (this.state !== 'lobby' || !this.inRange) return;
		const w = WEAPONS[id], p = this.player, idx = CATEGORIES.indexOf(w.category);
		if (!this.realLoadout) this.realLoadout = [...p.loadout];
		p.loadout = [...p.loadout]; p.loadout[idx] = id; p.ammo[id] = w.mag; p.prevId = p.weaponId; p.weaponId = id; p.reloadT = 0; p.fireCd = 0.2;
		this.viewmodel.set(w, this.skinFor(id)); sfx.play('click');
	}

	clearLobby() {
		this.lobbyDecor?.dispose(); this.lobbyDecor = null; if (this.giftNear) { this.giftNear = false; this.onGiftNear?.(false); }
		for (const d of this.dummies) this.rd.scene.remove(d.mesh);
		this.dummies = [];
	}

	// 현재 맞출 수 있는 적: 매치에서는 봇, 로비에서는 사격장 표적
	foes() { return this.state === 'lobby' ? this.dummies.filter(d => d.alive) : [this.bot, ...this.squad.map(q => q.bot)].filter(b => b?.alive); }
	totalHp() { return [this.bot, ...this.squad.map(q => q.bot)].reduce((a, b) => a + (b ? b.hp : 0), 0); }
	totalMax() { return [this.bot, ...this.squad.map(q => q.bot)].reduce((a, b) => a + (b ? b.maxHp : 0), 0) || RULES.maxHealth; }

	fireShot(shot) {
		if (shot?.kind === 'gun') this.playerShoot(shot);
		else if (shot?.kind === 'melee') this.playerMelee(shot.weapon, shot.alt);
		else if (shot?.kind === 'throw') this.playerThrow(shot.weapon);
	}

	updateLobby(dt) {
		const { input, player } = this, active = !this.lobbyFrozen;
		player.update(dt, input, this.map.colliders, this.settings.sens, active);
		for (const e of player.events) this.playerEvent(e);
		this.fireShot(player.tryFire(input, active, this.autoFlag()));
		this.updateThrown(dt); this.updateFoeBalls(dt); this.lobbyDecor?.tick?.(dt);
		// 겨울 이벤트가 시작되는 순간(12/6 13:00) 접속 중이어도 새로고침 없이 로비가 겨울 장식으로 바뀐다
		this.winterChkT = (this.winterChkT ?? 0) - dt;
		if (this.winterChkT <= 0) { this.winterChkT = 1; if (!this.lobbyWinter && winterOn()) this.lobbyGoWinter(); }
		// 선물 더미 속 특별한 선물: 가까이 가면 열기 안내(E 키·터치는 버튼), 열면 스킨 케이스 하나
		const gf = this.map.gift, gs = this.lobbyDecor?.secret, near = !!(gf && gs && !gs.userData.opened && !this.lobbyFrozen && Math.hypot(player.pos.x - gf.x, player.pos.z - gf.z) < RULES.secretCaseReach);
		if (near !== this.giftNear) { this.giftNear = near; this.onGiftNear?.(near); }
		if (near && input.was('KeyE')) this.onSecret?.();
		// 로비 연습: 유틸리티를 다 쓰고 나면 잠시 뒤 다시 채워 준다
		const ut = player.loadout[3];
		if (ut && player.ammo[ut] <= 0 && !this.mines.length && !this.thrown.length) { this.lobbyRefillT += dt; if (this.lobbyRefillT > 3) { player.ammo[ut] = WEAPONS[ut].mag; this.lobbyRefillT = 0; } } else this.lobbyRefillT = 0;
		const r = this.map.range;
		for (const d of this.dummies) {
			if (d.alive) {
				if (d.stunT > 0) { d.stunT -= dt; d.spd = 0; } // 기절: 제자리에 멈춤
				else { d.t += dt * d.speed; d.pos.x = d.home.x + Math.sin(d.t) * d.move / 2; d.spd = Math.abs(Math.cos(d.t)) * d.move / 2 * d.speed; }
			} else { d.spd = 0; d.deadT += dt; if (d.deadT >= r.respawn) { d.alive = true; d.hp = RULES.maxHealth; d.deadT = 0; } }
		}
		// 사격장 안에서는 모든 무기를 무료로 써 볼 수 있다 (보유 여부 무관, 나가면 원래 장비로 복귀)
		const inR = player.pos.z < this.map.range.counterZ - 0.5;
		if (inR !== this.inRange) {
			this.inRange = inR; this.onRange?.(inR);
			if (!inR && this.realLoadout) { player.loadout = this.realLoadout; this.realLoadout = null; for (const id of player.loadout) player.ammo[id] = WEAPONS[id].mag; if (!player.loadout.includes(player.weaponId)) player.weaponId = player.loadout[0]; this.viewmodel.set(player.weapon, this.cfg.skin); }
		}
		player.hp = RULES.maxHealth; player.alive = true; // 로비에서는 죽지 않는다
		this.render(dt, true);
		input.endFrame();
	}

	nextRound() {
		this.round++;
		const side = Math.random() < 0.5 ? 0 : 3, pi = Math.floor(Math.random() * 3);
		const south = this.cfg.playerSpawn === 'south', ps = this.map.spawns[south ? 3 : side + pi], bs = this.map.spawns[south ? 0 : (side + 3) % 6 + (2 - pi)];
		const gy = (x, z) => this.map.solids.terrain ? this.map.solids.terrain(x, z) : 0; // 지형 맵이면 지면 높이
		this.player.resetRound(ps, ps.z < 0 ? 1 : -1, this.cfg.mode === 'snow' || !!this.cfg.infiniteAmmo); if (this.map.solids.terrain) this.player.pos.y = gy(ps.x, ps.z);
		const place = (b, sp, c) => {
			b.reset(sp, sp.z < 0 ? 1 : -1);
			if (c?.post) { const po = c.post.t !== undefined ? trailSpot(c.post.t, c.post.off ?? 0) : c.post; b.pos.x = po.x; b.pos.z = po.z; b.pos.y = c.post.bridge ? bridgeSite().y : c.post.y ?? (c.post.t !== undefined ? po.y : 0); }
			if (this.map.solids.terrain && c?.post?.y === undefined && !c?.post?.bridge) b.pos.y = gy(b.pos.x, b.pos.z);
		};
		place(this.bot, bs, this.cfg.bot); this.hideTele(); this.clearHazards();
		const ramp = this.cfg.bot.ramp; if (ramp) this.bot.setLevel(ramp[Math.min(this.round - 1, ramp.length - 1)]); // 라운드가 갈수록 어려워진다
		for (const q of this.squad) place(q.bot, bs, q.cfg);
		if (this.ally) { this.ally.bot.reset({ x: ps.x + 2, z: ps.z + (ps.z < 0 ? 2 : -2) }, 1); this.ally.bot.hp = this.ally.bot.maxHp; this.ally.bot.pos.y = gy(this.ally.bot.pos.x, this.ally.bot.pos.z); }
		this.viewmodel.cancelReload(); this.clearThrown(); this.fx.clear();
		this.state = 'countdown'; this.timer = RULES.countdown; this.roundTime = this.cfg.roundTime ?? RULES.roundTime; this.lastBeep = 99;
		this.lastHitZone = null; this.botDeadT = 0;
		this.hud.round(this.round, this.wins); this.counterLabel();
		this.hud.banner(`ROUND ${this.round}`, this.cfg.rule ?? (this.cfg.bot.name + ' 와(과) 결투'), 1.4);
	}

	endRound(outcome) {
		this.state = 'roundEnd'; this.timer = RULES.roundEndPause;
		if (outcome === 'player') { this.wins.player++; this.stats.kills++; if (this.lastHitZone === 'head') this.stats.headshots++; sfx.play('kill'); }
		else if (outcome === 'bot') { this.wins.bot++; this.stats.deaths++; }
		this.hud.round(this.round, this.wins); this.counterLabel();
		this.hud.banner(outcome === 'player' ? 'ROUND 승리' : outcome === 'bot' ? 'ROUND 패배' : '무승부', outcome === 'draw' ? '다시 시작합니다' : `${this.wins.player} : ${this.wins.bot}`, 2.6, outcome);
	}

	finishMatch() {
		const winner = matchWinner(this.wins.player, this.wins.bot, this.toWin, this.botToWin);
		const won = winner === 'player';
		const reward = matchReward({ won, kills: this.stats.kills, deaths: this.stats.deaths, headshots: this.stats.headshots, difficulty: this.cfg.bot.difficulty });
		// RP는 랭크전(AI 봇)에서만 변한다
		reward.rp = this.cfg.ranked ? rankedBotDelta(won, this.cfg.myRp ?? 0, this.cfg.placing) : 0;
		if (this.cfg.mode === 'snow') Object.assign(reward, snowReward(won));
		this.state = 'matchEnd'; sfx.play(won ? 'win' : 'lose');
		this.input.unlock();
		this.onMatchEnd?.({ won, ...reward, ranked: !!this.cfg.ranked, kills: this.stats.kills, deaths: this.stats.deaths, headshots: this.stats.headshots, wins: { ...this.wins }, chapterIndex: this.cfg.chapterIndex, journeyStep: this.cfg.journeyStep });
	}

	// ---------- 매 프레임 ----------
	update(dt) {
		const { input, player, bot } = this;
		if (this.state === 'menu') {
			this.menuT += dt * 0.12; const r = 15;
			this.rd.camera.position.set(Math.cos(this.menuT) * r, 4.2 + Math.sin(this.menuT * 1.7) * 0.8, Math.sin(this.menuT) * r * 1.4);
			this.rd.camera.lookAt(0, 1.4, 0); this.rd.camera.fov = 70; this.rd.camera.updateProjectionMatrix();
			this.arena?.update(dt); this.rd.render(dt); input.endFrame(); return;
		}
		if (this.state === 'cine') { this.cine?.update(dt, this.rd.camera); this.arena?.update(dt); this.rd.render(dt); input.endFrame(); return; }
		if (this.state === 'lobby') { this.updateLobby(dt); return; }
		if (this.state === 'explore' && !this.paused) { this.updateExplore(dt); return; }
		if (this.online && this.state !== 'matchEnd' && this.state !== 'idle') { this.updateOnline(dt); return; }
		if (this.state === 'idle' || this.state === 'matchEnd' || this.paused) { this.render(dt, false); input.endFrame(); return; }
		const live = this.state === 'live';
		const frozen = this.state === 'countdown';
		player.update(dt, input, this.map.colliders, this.settings.sens, !frozen && this.state !== 'matchEnd');
		for (const e of player.events) this.playerEvent(e);

		if (live) {
			this.fireShot(player.tryFire(input, true, this.autoFlag()));
			this.updateThrown(dt); this.updateFoeBalls(dt);
			this.stepFoe(bot, dt, true);
			for (const q of this.squad) this.stepFoe(q.bot, dt, true);
			this.stepAlly(dt, true);
			this.updateHazards(dt);
			if (this.cfg.bleed && player.alive) { player.hp = Math.max(0, player.hp - this.cfg.bleed * dt); if (player.hp <= 0) player.alive = false; } // 출혈: 시간이 갈수록 체력이 줄어든다
			if (this.tele) { const fb = this.tele.follow; if (fb?.punchAt) this.tele.g.position.set(fb.punchAt.x, 0.06, fb.punchAt.z); if (fb && (!fb.alive || fb.windupT <= 0)) { this.hideTele(); } else { this.tele.t -= dt; this.tele.red.opacity = 0.2 + 0.4 * (1 - Math.max(0, this.tele.t) / this.tele.T); if (this.tele.t <= 0) this.hideTele(); } }
			this.roundTime -= dt;
			const out = roundOutcome(player.hp / player.maxHp, this.totalHp() / this.totalMax(), this.roundTime <= 0);
			if (out) this.endRound(out);
		} else {
			bot.update(dt, player, this.map, false); for (const q of this.squad) q.bot.update(dt, player, this.map, false); this.stepAlly(dt, false);
			this.timer -= dt;
			if (frozen) {
				const n = Math.ceil(this.timer);
				if (n !== this.lastBeep && n > 0) { this.lastBeep = n; sfx.play('beep'); this.hud.count(n); }
				if (this.timer <= 0) { this.state = 'live'; sfx.play('go'); this.hud.count('FIGHT'); }
			} else if (this.state === 'roundEnd' && this.timer <= 0) {
				if (matchWinner(this.wins.player, this.wins.bot, this.toWin, this.botToWin)) this.finishMatch(); else this.nextRound();
			}
		}
		if (this.state === 'live' || this.state === 'roundEnd') { bot.update(0, player, this.map, false); for (const q of this.squad) q.bot.update(0, player, this.map, false); }
		this.render(dt, true);
		input.endFrame();
	}

	playerEvent(e) {
		switch (e.type) {
			case 'fire': break;
			case 'melee': this.viewmodel.swing(this.player.weapon, e.alt); break;
			case 'throw': this.viewmodel.throwAnim(this.player.weapon.interval + 0.2); break;
			case 'empty': sfx.play('empty'); break;
			case 'reload': sfx.play('reload'); this.viewmodel.reload(e.time); break;
			case 'swap': this.viewmodel.set(this.player.weapon, this.skinFor(this.player.weaponId)); sfx.play('click'); this.viewmodel.cancelReload(); break;
			case 'jump': sfx.play('jump'); break;
			case 'land': sfx.play('land'); this.shake = Math.min(0.6, e.v * 0.03); break;
			case 'slide': sfx.play('slide'); break;
			case 'step': sfx.play(this.onSnow() ? 'snowstep' : 'step', { gain: 0.8 }); break;
		}
	}

	onSnow() { const th = this.map && this.map.theme; return !!th && th.floor === 'snow'; }

	playerShoot({ spread, weapon }) {
		const p = this.player, aim = p.aimAngles();
		const base = anglesToDir(aim.yaw, aim.pitch), eye = p.eyePos();
		const right = { x: Math.cos(p.yaw), y: 0, z: -Math.sin(p.yaw) };
		const muzzle = new THREE.Vector3(eye.x + base.x * 0.7 + right.x * 0.18, eye.y + base.y * 0.7 - 0.14, eye.z + base.z * 0.7 + right.z * 0.18);
		this.viewmodel.fire(weapon); sfx.play(weapon.id, { skin: true });
		if (!weapon.silenced) { this.bot?.hear(p.pos); for (const q of this.squad) q.bot.hear(p.pos); }
		const foes = this.foes(), dealt = new Map();
		for (let i = 0; i < weapon.pellets; i++) {
			const dir = jitter(base, spread);
			const hit = hitscanAny(eye, dir, weapon.range, this.map.solids, foes, weapon.hitPad);
			const end = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
			if (i < 4 || weapon.pellets === 1) this.fx.tracer(muzzle, end, weapon.tracer);
			if (this.online && i < 3) this.online.net.send({ t: 'f', w: weapon.id, ox: muzzle.x, oy: muzzle.y, oz: muzzle.z, ex: end.x, ey: end.y, ez: end.z });
			if (hit.kind === 'head' || hit.kind === 'body') {
				const e = dealt.get(hit.target) ?? { total: 0, zone: 'body' };
				e.total += damageFor(weapon, hit.kind, hit.t); if (hit.kind === 'head') e.zone = 'head'; dealt.set(hit.target, e);
				this.fx.impact(end, new THREE.Vector3(-dir.x, 0.3, -dir.z).normalize(), 0xff5050, 5, false);
			} else if (hit.kind === 'world' && hit.normal) {
				this.fx.impact(end, new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z), 0xffc070, 5, true);
			}
		}
		for (const [t, e] of dealt) { this.damageBot(e.total, e.zone, false, t); if (weapon.stun) this.stunFoe(t, weapon.stun); }
	}

	// 테이저: 대상을 secs초 동안 멈춘다 (봇·표적은 즉시, 온라인 상대는 서버를 거쳐 상대 기기에서 적용)
	stunFoe(t, secs) {
		t.stunT = secs; this.hud.banner('STUN!', `${secs}초 동안 멈춤`, 1, 'win'); sfx.play('headshot');
		if (this.online && t === this.bot) this.online.net.send({ t: 'hit', dmg: 0, stun: secs, zone: 'body', x: this.player.pos.x, z: this.player.pos.z });
	}

	// 적(봇/표적)에게 피해 (총·근접·단검·폭발·화염 공통). quiet: 지속 피해라 효과음 생략
	damageBot(total, zone, quiet = false, bot = this.bot) {
		{ const m = this.meshFor(bot); if (m && total > 0) m.userData.hitT = 0.25; } // 맞으면 움찔
		if (!bot || !bot.alive || total <= 0) return;
		bot.hp = Math.max(0, bot.hp - total); this.lastHitZone = zone;
		this.hud.hitMarker(zone === 'head', bot.hp <= 0); this.hud.damageNumber(total, zone === 'head');
		if (!quiet) sfx.play(zone === 'head' ? 'headshot' : 'hit');
		if (bot.hp <= 0) { bot.alive = false; if (this.cfg?.squad) this.counterLabel(); }
		const on = this.online;
		if (on && bot === this.bot) {
			if (quiet) on.pend += total; else on.net.send({ t: 'hit', dmg: total, zone, x: this.player.pos.x, z: this.player.pos.z });
		}
	}

	damagePlayer(total, from) {
		const p = this.player; if (this.state === 'lobby' || !p.alive || total <= 0 || p.dashT > 0) return;
		p.hp = Math.max(0, p.hp - total); this.shake = Math.min(0.8, 0.2 + total * 0.01);
		this.hud.hurt(from ? Math.atan2(-(from.x - p.pos.x), -(from.z - p.pos.z)) - p.yaw : 0, total);
		if (p.hp <= 0) p.alive = false;
	}

	// 로비를 겨울 버전으로 바꾼다: 충돌(트리)·선물 정보를 제자리에서 갱신하고 장식을 다시 만든다.
	lobbyGoWinter() {
		this.lobbyWinter = true; const w = buildLobby({ winter: true });
		this.map.colliders = w.colliders; this.map.gift = w.gift;
		this.lobbyDecor?.dispose(); this.lobbyDecor = buildLobbyDecor(this.rd.scene, this.map, UPCOMING);
		this.onLobbyWinter?.();
		sfx.play('go');
	}

	// 모바일 자동 공격: 설정이 켜져 있고 조준선이 적 위(근접은 사거리 안)일 때 true
	autoFlag() {
		const p = this.player, w = p.weapon;
		if (!this.settings.autoFire || !this.input.touch || !p.alive || w.category === 'utility' || w.type === 'throwing') return false;
		const aim = p.aimAngles(), dir = anglesToDir(aim.yaw, aim.pitch), eye = p.eyePos(), foes = this.foes();
		if (w.category === 'melee') return foes.some(b => { const c = { x: b.pos.x, y: b.pos.y + b.height * 0.55, z: b.pos.z }; return meleeHit(eye, dir, c, w.melee.reach, w.melee.arc) && hasLineOfSight(eye, c, this.map.solids); });
		const hit = hitscanAny(eye, dir, w.range, this.map.solids, foes, w.hitPad);
		return hit.kind === 'head' || hit.kind === 'body';
	}

	playerMelee(w, alt = false) {
		const spec = alt ? w.melee.alt : { ...w.melee, damage: w.damage };
		const p = this.player, aim = p.aimAngles(), dir = anglesToDir(aim.yaw, aim.pitch), eye = p.eyePos();
		sfx.play(w.id, { skin: true });
		for (const b of this.foes()) {
			const c = { x: b.pos.x, y: b.pos.y + b.height * 0.55, z: b.pos.z };
			if (meleeHit(eye, dir, c, spec.reach ?? w.melee.reach, spec.arc ?? w.melee.arc) && hasLineOfSight(eye, c, this.map.solids)) {
				sfx.play('slash'); this.fx.impact(new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(-dir.x, 0.3, -dir.z).normalize(), 0xff5050, 7, false);
				// 우클릭 찌르기를 등 뒤에서(나이프): 체력을 전부 깎는다
				const back = spec.backstab && b.yaw !== undefined && isBackstab(b.pos, b.yaw, p.pos);
				if (back) { sfx.play('headshot'); this.hud.banner('BACKSTAB', '', 0.8, 'win'); }
				this.damageBot(back ? Math.max(spec.backstab, b.hp) : spec.damage, 'body', false, b);
				break;
			}
		}
	}

	// ---------- 투척물: 단검·다이너마이트·화염병 ----------
	// ---------- 지뢰: 발밑 앞에 설치, 밟으면 즉사 ----------
	placeMine(w) {
		const p = this.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
		let pos = { x: p.pos.x + fx * 0.9, y: p.pos.y, z: p.pos.z + fz * 0.9 };
		const eye = p.eyePos(); // 앞이 벽이면 발밑에 놓는다
		if (!hasLineOfSight(eye, { x: pos.x, y: pos.y + 0.3, z: pos.z }, this.map.solids)) pos = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
		this.addMine(pos, w, 'me'); sfx.play('click');
		if (this.online) this.online.net.send({ t: 'mine', id: w.id, x: pos.x, y: pos.y, z: pos.z });
	}
	addMine(pos, w, owner) {
		const mesh = modelClone(w); const sp = w.throwable; mesh.position.set(pos.x, pos.y + (sp.lift ?? 0.056), pos.z); mesh.scale.setScalar(sp.kind === 'mine' ? 1.15 : 1);
		const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshBasicMaterial({ color: owner === 'me' ? 0x55ff88 : 0xff3030 }));
		led.position.set(0, sp.ledY ?? 0.1, 0); mesh.add(led);
		this.rd.scene.add(mesh); this.mines.push({ pos, w, owner, armT: w.throwable.arm, mesh, led, t: 0 });
	}
	updateMines(dt) {
		for (let i = this.mines.length - 1; i >= 0; i--) {
			const m = this.mines[i], spec = m.w.throwable; m.t += dt;
			m.led.visible = m.armT > 0 ? (m.t % 0.2) < 0.1 : (m.t % 1.0) < 0.12; // 설치 직후엔 빠르게, 이후엔 느리게 깜빡
			if (m.armT > 0) { m.armT -= dt; continue; }
			if (spec.kind === 'c4') continue; // C4는 R 키로 폭파
			if (m.owner !== 'me') continue; // 상대 지뢰는 설치한 쪽 기기에서 판정
			const victim = this.foes().find(f => Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z) < spec.radius && f.pos.y <= m.pos.y + spec.height);
			const selfHit = !spec.ownerSafe && this.state !== 'lobby' && this.player.alive && Math.hypot(this.player.pos.x - m.pos.x, this.player.pos.z - m.pos.z) < spec.radius && this.player.pos.y <= m.pos.y + spec.height;
			if (!victim && !selfHit) continue;
			if (victim) this.damageBot(m.w.damage, 'body', false, victim); else this.damagePlayer(m.w.damage, m.pos);
			this.fx.explosion(new THREE.Vector3(m.pos.x, m.pos.y + 0.2, m.pos.z), 2.2); sfx.play('boom'); this.shake = Math.max(this.shake, 0.4);
			if (this.online) this.online.net.send({ t: 'mineGone' });
			this.rd.scene.remove(m.mesh); this.mines.splice(i, 1);
		}
	}

	// ---------- C4: 설치한 것을 R 키로 모두 폭파 ----------
	c4Blast(pos, w, mine) {
		const sp = w.throwable, c = { x: pos.x, y: pos.y + 0.15, z: pos.z };
		this.fx.explosion(new THREE.Vector3(c.x, c.y, c.z), sp.radius * 0.6); sfx.play('boom', { pan: clamp(this.relPan(c), -1, 1) });
		const targets = mine ? [...this.foes(), this.player] : [this.player];
		for (const t of targets) {
			if (!t.alive) continue;
			const tc = { x: t.pos.x, y: t.pos.y + t.height * 0.5, z: t.pos.z };
			if (Math.hypot(tc.x - c.x, tc.y - c.y, tc.z - c.z) >= sp.radius || !hasLineOfSight(c, tc, this.map.solids)) continue;
			if (t === this.player) this.damagePlayer(w.damage, c); else this.damageBot(w.damage, 'body', false, t);
		}
		this.shake = Math.max(this.shake, 0.5);
	}
	detonateC4() {
		const list = this.mines.filter(m => m.owner === 'me' && m.w.throwable.kind === 'c4'); if (!list.length) return;
		for (const m of list) { this.c4Blast(m.pos, m.w, true); this.rd.scene.remove(m.mesh); this.mines.splice(this.mines.indexOf(m), 1); }
		if (this.online) this.online.net.send({ t: 'c4boom' });
	}

	playerThrow(w) {
		if (w.throwable?.kind === 'mine') { this.placeMine(w); return; }
		const p = this.player, aim = p.aimAngles(), eye = p.eyePos(), spec = w.throwable ?? w.projectile;
		const d = anglesToDir(aim.yaw, aim.pitch); if (w.throwable) d.y += 0.14; // 유틸리티는 살짝 포물선
		const l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
		const mesh = spec.explode ? shellMesh(spec) : modelClone(w.projModel ? { ...w, model: w.projModel, viewLen: 0.7 } : w); this.rd.scene.add(mesh);
		this.thrown.push({ w, kind: w.throwable ? w.throwable.kind : spec.explode ? 'rocket' : 'dagger', spec, g: spec.gravity, mesh, t: 0, fuse: spec.fuse ?? 0,
			pos: { x: eye.x + d.x * 0.5, y: eye.y - (w.scope ? 0 : 0.12) + d.y * 0.5, z: eye.z + d.z * 0.5 },
			vel: { x: d.x * spec.speed + p.vel.x * 0.5, y: d.y * spec.speed, z: d.z * spec.speed + p.vel.z * 0.5 } });
		sfx.play(w.id, { skin: true });
		if (spec.splat && this.online) this.online.net.send({ t: 'sb', ox: eye.x, oy: eye.y, oz: eye.z, dx: d.x, dy: d.y, dz: d.z });
		if (w.id === 'dagger') this.bot?.hear(p.pos);
	}

	updateThrown(dt) {
		this.updateMines(dt);
		// C4: 우클릭(모바일은 AIM 버튼을 누를 때마다)으로 폭파
		const rc = this.input.mouse.right, rcEdge = this.input.touch ? rc !== this._rcPrev : rc && !this._rcPrev; this._rcPrev = rc;
		if (rcEdge && this.player.weapon.throwable?.kind === 'c4' && this.player.alive) this.detonateC4();
		const solids = this.map.solids, foes = this.foes();
		for (let i = this.thrown.length - 1; i >= 0; i--) {
			const pr = this.thrown[i], remove = () => { this.rd.scene.remove(pr.mesh); this.thrown.splice(i, 1); };
			pr.t += dt;
			if (pr.stuck) { pr.stuckT -= dt; if (pr.stuckT <= 0) remove(); continue; }
			if (pr.rest) { pr.fuse -= dt; if (pr.fuse <= 0) { this.explode(pr.pos, pr.w); remove(); } continue; }
			const s = stepProjectile(pr.pos, pr.vel, pr.g, dt);
			const dx = s.pos.x - pr.pos.x, dy = s.pos.y - pr.pos.y, dz = s.pos.z - pr.pos.z, len = Math.hypot(dx, dy, dz);
			let hit = { kind: 'none' };
			if (len > 1e-6) {
				const dir = { x: dx / len, y: dy / len, z: dz / len };
				hit = hitscanAny(pr.pos, dir, len, solids, pr.kind !== 'explosive' ? foes : [], pr.w.hitPad ?? 0);
				if (hit.kind === 'none' && s.pos.y <= 0.06) hit = { kind: 'world', normal: { x: 0, y: 1, z: 0 }, point: { x: s.pos.x, y: 0.06, z: s.pos.z } };
			}
			pr.vel = s.vel;
			if (hit.kind === 'none') pr.pos = s.pos;
			else if (pr.kind === 'dagger') {
				if (hit.kind === 'head' || hit.kind === 'body') {
					if (pr.spec.splat) this.snowSplat(hit.point, hit.normal ?? { x: 0, y: 1, z: 0 });
					this.damageBot(Math.round(pr.w.damage * (hit.kind === 'head' ? pr.w.headMult : 1)), hit.kind, false, hit.target); remove(); continue;
				}
				if (pr.spec.splat) { this.snowSplat(hit.point, hit.normal); remove(); continue; }
				pr.pos = hit.point; pr.stuck = true; pr.stuckT = pr.spec.stick; sfx.play('clang', { gain: 0.5 });
				this.fx.impact(new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z), new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z), 0xffe0a0, 4, false);
			} else if (pr.kind === 'rocket') { // 로켓·유탄: 맞은 곳에서 바로 터진다(직격이면 직격 피해)
				this.explode(hit.point, pr.w, hit.kind === 'head' || hit.kind === 'body' ? hit.target : null); remove(); continue;
			} else if (pr.kind === 'c4') { // 맞은 곳(벽·바닥·상대)에 붙는다
				const q = { x: hit.point.x, y: Math.max(0, hit.point.y - 0.02), z: hit.point.z };
				this.addMine(q, pr.w, 'me'); sfx.play('click', { gain: 0.6 });
				if (this.online) this.online.net.send({ t: 'mine', id: pr.w.id, x: q.x, y: q.y, z: q.z });
				remove(); continue;
			} else if (pr.kind === 'fire') {
				this.shatter(hit.point, pr.w); remove(); continue;
			} else if (hit.kind === 'world') { // 다이너마이트: 튕김
				const n = hit.normal;
				pr.vel = reflectVelocity(pr.vel, n, pr.spec.restitution);
				pr.pos = { x: hit.point.x + n.x * 0.08, y: hit.point.y + n.y * 0.08, z: hit.point.z + n.z * 0.08 };
				if (n.y > 0.5 && Math.abs(pr.vel.y) < 2) { pr.rest = true; pr.pos.y = Math.max(pr.pos.y, 0.1); }
				else sfx.play('click', { gain: 0.4 });
			}
			pr.mesh.position.set(pr.pos.x, pr.pos.y, pr.pos.z);
			if ((pr.kind === 'dagger' || pr.kind === 'rocket') && !pr.stuck) pr.mesh.lookAt(pr.pos.x - pr.vel.x, pr.pos.y - pr.vel.y, pr.pos.z - pr.vel.z);
			else if (!pr.stuck && !pr.rest) { pr.mesh.rotation.x += dt * 9; pr.mesh.rotation.z += dt * 4; }
			if (pr.kind === 'explosive') { pr.fuse -= dt; if (pr.fuse <= 0) { this.explode(pr.pos, pr.w); remove(); } }
		}
		// 불바다 지속 피해 (표적별 누적치는 f.acc)
		for (let i = this.fires.length - 1; i >= 0; i--) {
			const f = this.fires[i]; f.t -= dt;
			for (const t of [...foes, this.player]) {
				if (!t.alive || Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) > f.r || Math.abs(t.pos.y - f.pos.y) > 1.5) continue;
				const a = (f.acc.get(t) ?? 0) + f.dps * dt;
				if (a >= 5) { const dmg = Math.floor(a); f.acc.set(t, a - dmg); if (t === this.player) this.damagePlayer(dmg); else this.damageBot(dmg, 'body', true, t); }
				else f.acc.set(t, a);
			}
			if (f.t <= 0) this.fires.splice(i, 1);
		}
	}

	shatter(point, w) {
		const v = new THREE.Vector3(point.x, point.y, point.z), sp = w.throwable;
		sfx.play('glass'); this.fx.shatter(v); sfx.play('fire', { gain: 0.6 });
		this.fx.fireZone(new THREE.Vector3(point.x, Math.max(0, point.y - 0.05), point.z), sp.radius, sp.duration);
		this.fires.push({ pos: { x: point.x, y: Math.max(0, point.y - 0.05), z: point.z }, r: sp.radius, t: sp.duration, dps: sp.dps, acc: new Map() });
	}

	explode(pos, w, directTarget = null) {
		const sp = w.throwable ?? w.projectile.explode, c = { x: pos.x, y: pos.y + 0.2, z: pos.z };
		this.fx.explosion(new THREE.Vector3(c.x, c.y, c.z), sp.radius);
		sfx.play('boom', { pan: clamp(this.relPan(c), -1, 1) });
		for (const t of [...this.foes(), this.player]) {
			if (!t.alive) continue;
			const tc = { x: t.pos.x, y: t.pos.y + t.height * 0.5, z: t.pos.z };
			const d = Math.hypot(tc.x - c.x, tc.y - c.y, tc.z - c.z);
			if (d >= sp.radius || !hasLineOfSight(c, tc, this.map.solids)) continue;
			let dmg = explosionDamage(w.damage, sp.radius, d);
			if (t === directTarget) dmg = Math.max(dmg, sp.direct ?? 0); // 직격
			if (t === this.player) this.damagePlayer(dmg, c); else this.damageBot(dmg, 'body', false, t);
		}
		this.shake = Math.max(this.shake, clamp(1.1 - Math.hypot(this.player.pos.x - c.x, this.player.pos.z - c.z) / sp.radius / 2, 0.15, 0.9));
	}

	clearThrown() {
		for (const m of this.mines) this.rd.scene.remove(m.mesh);
		this.mines.length = 0;
		for (const pr of this.thrown) this.rd.scene.remove(pr.mesh);
		for (const b of this.foeBalls) this.rd.scene.remove(b.mesh);
		this.thrown.length = 0; this.fires.length = 0; this.foeBalls.length = 0;
	}

	// 스토리 '보안요원 n/5' 같은 처치 수 표시
	counterLabel() { if (this.cfg?.counter && this.cfg.squad) { const all = [this.bot, ...this.squad.map(q => q.bot)]; this.hud.setBot(`${this.cfg.bot.name} ${all.filter(b => !b?.alive).length}/${all.length}${this.cfg.versus ? '  (' + this.cfg.versus + ')' : ''}`); } else if (this.cfg?.counter) this.hud.setBot(`${this.cfg.bot.name} ${this.wins.player}/${this.toWin}${this.cfg.versus ? '  (' + this.cfg.versus + ')' : ''}`); }

	stepFoe(b, dt, live) {
		const bs = b.update(dt, this.player, this.map, live);
		if (!bs) return;
		if (bs.telegraph) this.showTele(bs.telegraph); else if (bs.melee) this.botMelee(bs, b); else this.botShoot(bs, b);
	}
	// 친구(동료): 가장 가까운 적을 향해 총을 쏜다. 맞지 않는다.
	stepAlly(dt, live) {
		const a = this.ally; if (!a) return;
		const foes = this.foes(), me = a.bot.pos;
		let tgt = null, bd = 1e9; for (const f of foes) { const d = Math.hypot(f.pos.x - me.x, f.pos.z - me.z); if (d < bd) { bd = d; tgt = f; } }
		const s = a.bot.update(dt, tgt ?? this.player, this.map, live && !!tgt);
		if (s && s.dirs) {
			sfx.play(s.weapon.id, { gain: 0.35 }); a.mesh.userData.recoil = 1;
			for (const dir of s.dirs) {
				const hit = hitscanAny(s.origin, dir, s.weapon.range, this.map.solids, foes, 0);
				this.fx.tracer(new THREE.Vector3(s.origin.x, s.origin.y, s.origin.z), new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z), s.weapon.tracer);
				if (hit.kind === 'head' || hit.kind === 'body') this.damageBot(Math.round(damageFor(s.weapon, hit.kind, hit.t) * (s.dmgMult ?? 1)), hit.kind, true, hit.target);
			}
		}
	}

	// 근접 봇(카타나)의 베기: 사거리 안이면 플레이어에게 피해, 팔을 휘두르는 연출
	botMelee(s, b = this.bot) {
		const mesh = this.meshFor(b); if (mesh) mesh.userData.attack = { kind: s.punch ? 'punch' : s.slam ? 'slam' : 'slash', t: 0 };
		sfx.play('knife');
		const p = this.player, dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
		if (s.punch) { // 괴물 주먹: 손에서 거대한 주먹이 붉은 원으로 날아가 내리꽂힌다(도착 순간 원 안이면 맞음, 대시 중이면 무적)
			this.hideTele(); const from = new THREE.Vector3(); (mesh?.userData.armR ?? mesh)?.getWorldPosition(from);
			this.spawnHazard({ kind: 'fist', x: s.at.x, z: s.at.z, r: s.r, T: s.fly, dmg: s.dmg, from: mesh ? from : new THREE.Vector3(b.pos.x, b.height * 0.6, b.pos.z), src: b });
			return;
		}
		if (s.slam) { // 땅 찍기: 쾅! 천장에서 고드름이 붉은 원 자리로 떨어진다
			this.shake = Math.max(this.shake, 0.7); sfx.play('boom', { gain: 0.5 });
			for (const q of s.icicles) this.spawnHazard({ kind: s.missile ? 'missile' : 'ice', x: q.x, z: q.z, r: s.r, T: s.fall * (0.85 + Math.random() * 0.35), dmg: s.dmg, src: b });
			return;
		}
		if (Math.hypot(dx, dz) <= s.reach + 0.3 && p.alive && p.pos.y < b.pos.y + 1.2) { this.damagePlayer(s.dmg, { x: b.pos.x, z: b.pos.z }); sfx.play('hurt'); }
	}

	botShoot(s, b = this.bot) {
		{ const m = this.meshFor(b); if (m) m.userData.recoil = 1; } // 사격 반동 동작
		const p = this.player, eye = s.origin;
		const dist = Math.hypot(p.pos.x - eye.x, p.pos.z - eye.z);
		const pan = clamp(this.relPan(eye), -1, 1);
		sfx.play(s.weapon.id, { pan, gain: clamp(1.1 - dist / 60, 0.25, 1) * 0.8 });
		if (s.weapon.projectile) { // 눈덩이: 포물선 낙차만큼 위로 겨냥
			const sp = s.weapon.projectile, t = dist / sp.speed, lift = 0.5 * sp.gravity * t * t / Math.max(dist, 1);
			for (const dir of s.dirs) this.spawnFoeBall(eye, { x: dir.x, y: dir.y + lift, z: dir.z }, s.weapon, Math.round(s.weapon.damage * s.dmgMult)); return;
		}
		let total = 0;
		const target = p.alive ? { pos: p.pos, height: p.height } : null;
		for (const dir of s.dirs) {
			const hit = hitscan(eye, dir, s.weapon.range, this.map.solids, target);
			const end = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
			const from = new THREE.Vector3(eye.x + dir.x * 0.6, eye.y - 0.2 + dir.y * 0.6, eye.z + dir.z * 0.6);
			this.fx.tracer(from, end, s.weapon.tracer, 0.09);
			if (hit.kind === 'head' || hit.kind === 'body') total += Math.round(damageFor(s.weapon, hit.kind, hit.t) * s.dmgMult);
			else if (hit.kind === 'world' && hit.normal) this.fx.impact(end, new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z), 0xffc070, 3, true);
		}
		if (total > 0 && p.alive) {
			p.hp = Math.max(0, p.hp - total); this.shake = Math.min(0.8, 0.2 + total * 0.01);
			sfx.play('hurt'); this.hud.hurt(Math.atan2(-(eye.x - p.pos.x), -(eye.z - p.pos.z)) - p.yaw, total);
			if (p.hp <= 0) p.alive = false;
		}
	}

	// ---------- 눈싸움: 상대가 던진 눈덩이 (dmg>0 이면 내가 맞는다, 0이면 온라인 상대의 모습만 보여 줌) ----------
	snowSplat(pt, n) {
		this.fx.impact(new THREE.Vector3(pt.x, pt.y, pt.z), new THREE.Vector3(n.x, n.y, n.z), 0xffffff, 6, false);
		sfx.play('click', { gain: 0.35, pan: clamp(this.relPan(pt), -1, 1) });
	}
	spawnFoeBall(o, dir, w, dmg) {
		const spec = w.projectile, mesh = modelClone({ ...w, viewLen: 0.35 }); this.rd.scene.add(mesh);
		const l = Math.hypot(dir.x, dir.y, dir.z) || 1;
		this.foeBalls.push({ w, dmg, mesh, spec, pos: { x: o.x + dir.x * 0.6, y: o.y - 0.2 + dir.y * 0.6, z: o.z + dir.z * 0.6 }, vel: { x: dir.x / l * spec.speed, y: dir.y / l * spec.speed, z: dir.z / l * spec.speed } });
	}
	updateFoeBalls(dt) {
		const p = this.player;
		for (let i = this.foeBalls.length - 1; i >= 0; i--) {
			const b = this.foeBalls[i], done = () => { this.rd.scene.remove(b.mesh); this.foeBalls.splice(i, 1); };
			const s = stepProjectile(b.pos, b.vel, b.spec.gravity, dt);
			const dx = s.pos.x - b.pos.x, dy = s.pos.y - b.pos.y, dz = s.pos.z - b.pos.z, len = Math.hypot(dx, dy, dz);
			let hit = { kind: 'none' };
			if (len > 1e-6) {
				const dir = { x: dx / len, y: dy / len, z: dz / len };
				hit = hitscan(b.pos, dir, len, this.map.solids, b.dmg > 0 && p.alive ? { pos: p.pos, height: p.height, hitPad: b.w.hitPad } : null);
				if (hit.kind === 'none' && s.pos.y <= 0.06) hit = { kind: 'world', normal: { x: 0, y: 1, z: 0 }, point: { x: s.pos.x, y: 0.06, z: s.pos.z } };
			}
			b.vel = s.vel;
			if (hit.kind === 'none') { b.pos = s.pos; b.mesh.position.set(b.pos.x, b.pos.y, b.pos.z); b.mesh.rotation.x += dt * 8; continue; }
			this.snowSplat(hit.point, hit.normal ?? { x: 0, y: 1, z: 0 });
			if ((hit.kind === 'head' || hit.kind === 'body') && b.dmg > 0) {
				const total = Math.round(b.dmg * (hit.kind === 'head' ? b.w.headMult : 1));
				p.hp = Math.max(0, p.hp - total); this.shake = Math.min(0.8, 0.2 + total * 0.01);
				sfx.play('hurt'); this.hud.hurt(Math.atan2(-(b.pos.x - p.pos.x), -(b.pos.z - p.pos.z)) - p.yaw, total);
				if (p.hp <= 0) p.alive = false;
			}
			done();
		}
	}

	relPan(from) {
		const p = this.player, dx = from.x - p.pos.x, dz = from.z - p.pos.z;
		const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
		return (dx * rx + dz * rz) / (Math.hypot(dx, dz) || 1);
	}

	render(dt, running) {
		const { rd, player, bot } = this;
		if (!this.map) { rd.render(dt); return; }
		const w = player.weapon;
		// 카메라
		const aim = player.aimAngles(), eye = player.eyePos();
		const sh = this.shake; this.shake = Math.max(0, this.shake - dt * 3);
		const cam = rd.camera;
		let camY = eye.y, roll = 0;
		if (!player.alive) { camY = Math.max(0.35, eye.y - 0.9); roll = 0.5; }
		cam.position.set(eye.x + (Math.random() - 0.5) * sh * 0.05, camY + (Math.random() - 0.5) * sh * 0.05, eye.z);
		cam.rotation.set(aim.pitch, aim.yaw, roll, 'YXZ');
		const adsAmt = player.ads ? w.adsFov : 1;
		this.fov += (this.settings.fov * adsAmt - this.fov) * Math.min(1, dt * 14);
		cam.fov = this.fov; cam.updateProjectionMatrix();
		rd.gunCamera.fov = 55; rd.gunCamera.updateProjectionMatrix();
		{ const sk = this.skinFor(w.id); this.viewmodel.set(w, sk); sfx.setSkin(sk); }
		const throwable = w.category === 'utility' || w.type === 'throwing';
		this.viewmodel.update(dt, { speed: player.alive ? player.speed : 0, onGround: player.onGround, ads: player.ads, look: this.input.look, weapon: w, hidden: throwable && player.ammo[w.id] <= 0 });
		this.hud.scope(player.ads && w.scope && player.alive);
		const sightOn = player.ads && w.sight === 'reddot' && player.alive; this.hud.sight(sightOn);
		// 봇
		for (const d of this.dummies) { d.mesh.position.set(d.pos.x, 0, d.pos.z); if (d.board) d.mesh.rotation.x += ((d.alive ? 0 : -1.45) - d.mesh.rotation.x) * Math.min(1, dt * 10); else animateHumanoid(d.mesh, dt, d.spd, !d.alive); }
		const sync = (mesh, b) => {
			mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
			// 모델 정면(+z)이 조준 방향(-sin yaw, -cos yaw)을 보도록 yaw+π. 몸 돌리기는 부드럽게
			const want = b.yaw + Math.PI, dy = ((want - mesh.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
			mesh.rotation.y += Math.abs(dy) > 2.5 ? dy : dy * Math.min(1, dt * 14);
			const vx = b.vel?.x ?? 0, vz = b.vel?.z ?? 0, vs = Math.hypot(vx, vz), sp = vs > 0.05 ? vs : (b.speed ?? 0), sl = b.windup0;
			animateBody(mesh, dt, { speed: sp, fwd: vs > 0.05 ? -vx * Math.sin(b.yaw) - vz * Math.cos(b.yaw) : sp, side: vs > 0.05 ? vx * Math.cos(b.yaw) - vz * Math.sin(b.yaw) : 0,
				air: b.onGround === false && !b.cfg?.stationary, dead: !b.alive, pitch: b.pitch, windup: sl && b.windupT > 0 ? 1 - b.windupT / sl : 0, windKind: b.atk });
			mesh.userData.head.rotation.x = -b.pitch * 0.5;
		};
		if (this.botMesh && bot) sync(this.botMesh, bot);
		for (const q of this.squad) sync(q.mesh, q.bot);
		if (this.ally) sync(this.ally.mesh, this.ally.bot);
		this.arena?.update(dt); this.fx.update(dt);
		rd.grade.uniforms.hurt.value = Math.max(0, rd.grade.uniforms.hurt.value - dt * 2) + (this.shake > 0.45 ? 0.05 : 0);
		if (running) {
			const spread = currentSpread(w, player.bloom, player.speed, player.ads, player.onGround);
			this.hud.update({ maxHp: player.maxHp, hp: player.hp, ammo: player.ammo[w.id], mag: w.mag, reserve: !player.infinite && w.mag > 0 && w.reload > 0 ? (player.reserve[w.id] ?? 0) : undefined, melee: w.category === 'melee', name: w.name, reloading: player.reloadT > 0, reloadFrac: player.reloadT > 0 ? 1 - player.reloadT / w.reload : 0,
				spread, fov: this.fov, time: this.state === 'live' ? this.roundTime : null, botHp: bot ? this.totalHp() : 0, botMax: bot ? this.totalMax() : RULES.maxHealth, ads: player.ads && w.scope, dash: player.dashEnabled, dashCd: player.dashCd / RULES.dashCooldown, slot: player.loadout.indexOf(w.id), loadout: player.loadout, ammoAll: player.ammo });
		}
		if (!this.headless) rd.render(dt);
	}
}
