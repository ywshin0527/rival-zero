import { applySight, applyCrosshair } from './game/sight.js';
import { WEAPONS, CATEGORIES, CATEGORY_LABEL, weaponsOf, applyBalance } from './core/weapons.js';
import { createRenderer } from './engine/render.js';
import { Input } from './game/input.js';
import { createHud } from './game/hud.js';
import { Game } from './game/game.js';
import { createUi } from './game/ui.js';
import { CHAPTERS, journeyPercent } from './core/story.js';
import { SNOW } from './core/snow.js';
import { loadSave, writeSave, applyResult, clearChapter, advanceJourney, journeyStep, defaultSave, loadoutList, rollDaily, openSecretCase } from './core/progress.js';
import { unseenPatches, latestPatch, nextPatchAt } from './core/patchnotes.js';
import { rankFor, isPlacing, rankLabel } from './core/rules.js';
import { claimEvents } from './core/events.js';
import { todayKey } from './core/progress.js';
import { selectAccount, listAccounts, accountStorage, exportCode, importCode, forgetAccount, readIndex, cleanId, validId } from './core/accounts.js';
import * as sfx from './engine/audio.js';
import { preloadWeaponModels } from './engine/viewmodel.js';
import { isTouchDevice, createTouchControls } from './game/touch.js';

// 화면에 오류를 띄워 원인을 바로 알 수 있게 한다 (예외 한 번에 게임 루프가 멈추지 않도록)
let errBox = null;
function reportError(e) {
	console.error(e);
	if (!errBox) { errBox = document.createElement('pre'); errBox.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:30vh;overflow:auto;margin:0;padding:8px;background:rgba(120,0,0,.85);color:#fff;font:12px monospace;z-index:99;white-space:pre-wrap;pointer-events:none'; document.body.appendChild(errBox); }
	if (errBox.textContent.length < 1500) errBox.textContent += (e?.stack ?? e?.message ?? String(e)).split('\n').slice(0, 4).join('\n') + '\n';
}
window.addEventListener('error', ev => reportError(ev.error ?? ev.message));
window.addEventListener('unhandledrejection', ev => reportError(ev.reason));

const canvas = document.getElementById('game');
const rd = createRenderer(canvas);
const input = new Input(canvas);
const hud = createHud();
const game = new Game(rd, input, hud);
// 저장소: localStorage가 막힌 환경(iframe 등)에서도 죽지 않도록 메모리로 대체
const memStore = new Map();
const safeStore = {
	getItem: k => { try { return localStorage.getItem(k); } catch { return memStore.get(k) ?? null; } },
	setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { memStore.set(k, String(v)); } },
	removeItem: k => { try { localStorage.removeItem(k); } catch { memStore.delete(k); } },
};
const storageOk = (() => { try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return true; } catch { return false; } })();
let save = defaultSave(), accountId = null, store = null;
const persist = () => { if (store) writeSave(store, save); };
function enterAccount(id, seed) {
	const r = selectAccount(safeStore, id, { seed }); if (!r) return false;
	accountId = r.id; store = accountStorage(safeStore, r.id); save = r.save;
	const ev = claimEvents(save, todayKey()); save = ev.save; if (ev.granted.length) persist();
	applySettings(); toMenu();
	if (ev.granted.length) setTimeout(() => ui.eventToast(ev.granted), 600);
	const un = unseenPatches(save.seenPatch ?? 0);
	if (un.length) setTimeout(() => ui.patchNotes(un, () => { save.seenPatch = latestPatch(); persist(); }), 1200);
	schedulePatchPopup();
	return true;
}
// 접속 중에 예약된 패치(예: 12/6 오후 1시)가 공개되는 순간 팝업을 띄운다. 경기 중이면 끝날 때까지 미룬다.
let patchTimer = null;
function schedulePatchPopup() {
	clearTimeout(patchTimer); const at = nextPatchAt(); if (at === null) return;
	patchTimer = setTimeout(function fire() {
		applyBalance(true); // 열려 있던 탭에도 1시에 새 수치가 적용된다
		if (!accountId) return;
		if (['live', 'countdown', 'roundEnd', 'cine'].includes(game.state)) { patchTimer = setTimeout(fire, 15000); return; }
		const un = unseenPatches(save.seenPatch ?? 0); if (un.length) ui.patchNotes(un, () => { save.seenPatch = latestPatch(); persist(); });
		schedulePatchPopup();
	}, Math.min(at - Date.now() + 500, 2 ** 31 - 1));
}
let lastCfg = null, lastChapter = null, lastJourney = null;
const lobbyEl = document.getElementById('lobby');
// 로비 오버레이/입력 전환: 다른 화면(무기고 등)이 열리면 로비 입력을 멈춘다
function lobbyFocus(v) {
	lobbyEl.classList.toggle('hidden', !v); game.lobbyFrozen = !v;
	if (game.state === 'lobby') hud.showHud(v);
	input.enabled = v;
	if (!v) input.unlock();
}

const applySettings = () => { applySight(save.settings.sight); applyCrosshair(save.settings.crosshair); game.settings = save.settings; sfx.setVolume(save.settings.volume); input.setKeys(save.settings.keys ?? {}); };
applySettings();

const ui = createUi({
	save: () => save,
	setSave: (s, quiet) => { save = s; persist(); applySettings(); if (game.cfg) game.cfg.weaponSkins = save.weaponSkins; },
	markIntro: () => { save.seenIntro = true; persist(); },
	resetSave: () => { save = defaultSave(); persist(); applySettings(); },
	startMatch,
	toLobby: () => toMenu(),
	lobbyFocus: v => lobbyFocus(v),
	loadout: () => loadoutList(save),
	accountId: () => accountId,
	accounts: () => listAccounts(safeStore),
	lastAccount: () => readIndex(safeStore).last,
	enter: enterAccount,
	storageOk,
	exportCode: () => exportCode(accountId, save),
	importCode,
	forget: id => forgetAccount(safeStore, id),
	logout: () => { persist(); game.stopMatch(); game.menuScene('skyline'); lobbyEl.classList.add('hidden'); ui.show('account'); },
	playerName: () => accountId ?? 'PLAYER',
	startOnline,
	onNet: m => game.onNet(m),
	onNetClose: () => { if (game.online && game.state !== 'matchEnd') game.finishOnline(false, 'lost'); },
	cineStart: (mapId, story) => game.cineStart(mapId, story),
	cineShot: id => game.cineShot(id),
	cineAct: a => game.cineAct(a),
	cineSay: who => game.cineSay(who),
	cineEnd: mapId => game.menuScene(mapId),
	clearChapter: i => { save = clearChapter(save, i); persist(); },
	journeyDone: i => { save = advanceJourney(save, i); persist(); ui.saveToast(`💾 저장됨 · ${journeyPercent(journeyStep(save))}% 완료`); },
	startExplore: (cfg, done) => {
		sfx.resumeAudio(); lobbyEl.classList.add('hidden'); ui.hideAll();
		const lo = loadoutList(save); game.onExploreDone = () => { input.enabled = false; done(); };
		game.startExplore({ ...cfg, skin: save.skin, weaponSkins: save.weaponSkins, loadout: ['vx7', ...lo.filter(id => id !== 'vx7')].slice(0, 4) });
		input.enabled = true; input.lock();
	},
});

function startMatch(cfg) {
	sfx.resumeAudio(); lobbyEl.classList.add('hidden');
	const lo = cfg.mode === 'snow' ? ['snowball'] : loadoutList(save);
	lastCfg = { ...cfg, skin: save.skin, weaponSkins: save.weaponSkins, loadout: cfg.only ? [cfg.only] : cfg.equip ? [cfg.equip, ...lo.filter(id => id !== cfg.equip)].slice(0, 4) : lo, myRp: save.rp, placing: isPlacing(save.rankedPlayed) };
	lastChapter = cfg.chapterIndex ?? null; lastJourney = cfg.journeyStep ?? null;
	ui.hideAll();
	game.startMatch(lastCfg);
	input.enabled = true; input.lock();
}

function startOnline(cfg, net) {
	sfx.resumeAudio(); lobbyEl.classList.add('hidden');
	ui.hideAll();
	game.startOnline({ ...cfg, skin: save.skin, weaponSkins: save.weaponSkins, loadout: cfg.mode === 'snow' ? ['snowball'] : loadoutList(save), myRp: save.rp }, net);
	input.enabled = true; input.lock();
}

const giftBtn = document.getElementById('gift-btn');
game.onGiftNear = on => giftBtn.classList.toggle('hidden', !on);
giftBtn.onclick = () => game.onSecret?.();
game.onLobbyWinter = () => { if (save.secretCase) game.lobbyDecor?.takeSecret(); };
game.onSecret = () => {
	if (!accountId) return;
	const r = openSecretCase(save); if (!r) return;
	save = r.save; persist(); game.lobbyDecor?.takeSecret(); giftBtn.classList.add('hidden'); ui.secretReveal(r);
};
game.onMatchEnd = (r) => {
	input.enabled = false;
	const before = save.story ?? 0;
	r.rankBefore = rankFor(save.rp).name; r.placedBefore = isPlacing(save.rankedPlayed);
	save = applyResult(save, r); persist();
	game.menuScene('vault');
	const cleared = r.won && r.chapterIndex !== undefined && r.chapterIndex === before;
	if (r.won && r.journeyStep !== undefined) ui.saveToast(`💾 저장됨 · ${journeyPercent(journeyStep(save))}% 완료`);
	const finish = () => ui.result(r, r.won && r.journeyStep !== undefined);
	if (r.won && r.chapterIndex !== undefined) ui.chapterOutro(r.chapterIndex, finish); // 챕터를 이길 때마다 마무리 컷신 (다시 깨도 나온다)
	else finish();
};

input.onLockChange = (locked) => {
	if (!locked && ['live', 'countdown', 'roundEnd', 'explore'].includes(game.state)) { game.paused = true; ui.show('pause'); }
};
// ---- 사격장 안: 모든 무기 무료 체험 ----
const trialBtn = document.getElementById('lb-trial'), trialEl = document.getElementById('trial'), trialGrid = document.getElementById('tr-grid');
for (const cat of CATEGORIES) {
	const h = document.createElement('h4'); h.textContent = CATEGORY_LABEL[cat]; trialGrid.appendChild(h);
	const row = document.createElement('div'); row.className = 'row'; trialGrid.appendChild(row);
	for (const id of weaponsOf(cat)) {
		const w = WEAPONS[id], b = document.createElement('button'); b.dataset.id = id;
		b.innerHTML = `<img src="${import.meta.env.BASE_URL}models/thumbs/${w.model}.png" alt="">${w.label}`;
		b.onclick = () => { game.trialEquip(id); toggleTrial(false); };
		row.appendChild(b);
	}
}
function toggleTrial(open) {
	if (game.state !== 'lobby' || !game.inRange) open = false;
	trialEl.classList.toggle('hidden', !open);
	if (open) input.unlock(); else if (!input.touch && game.state === 'lobby' && game.inRange && !game.lobbyFrozen) input.lock();
}
trialBtn.onclick = () => toggleTrial(trialEl.classList.contains('hidden'));
document.getElementById('tr-close').onclick = () => toggleTrial(false);
window.addEventListener('keydown', e => { if (input.map(e.code) === 'KeyB' && game.inRange && game.state === 'lobby' && !e.repeat) toggleTrial(trialEl.classList.contains('hidden')); });
game.onRange = (v) => { document.body.classList.toggle('in-range', v); trialBtn.classList.toggle('hidden', !v); if (!v) trialEl.classList.add('hidden'); };
// 접속 중에 공개 시각이 지나면(예: 이벤트 오픈) 로비에서 패치노트를 띄운다
setInterval(() => {
	if (!accountId || game.state !== 'lobby' || !document.getElementById('patch').classList.contains('hidden')) return;
	const un = unseenPatches(save.seenPatch ?? 0); if (un.length) ui.patchNotes(un, () => { save.seenPatch = latestPatch(); persist(); });
}, 20000);
let touch = null;
if (isTouchDevice()) {
	document.body.classList.add('is-touch');
	touch = createTouchControls(input, { onPause: () => input.unlock() });
	const show = hud.showHud; hud.showHud = (v) => { show(v); touch.show(v); };
	const upd = hud.update; hud.update = (s) => { upd(s); touch.slots(s); };
}
const resume = () => { sfx.resumeAudio(); ui.hideAll(); game.paused = false; input.enabled = true; input.lock(); };
document.getElementById('p-resume').onclick = resume;
document.getElementById('p-quit').onclick = () => { const f = game.forfeitResult(); if (f) { save = applyResult(save, f); persist(); } game.stopMatch(); game.paused = false; input.enabled = false; toMenu(); };
document.getElementById('r-menu').onclick = () => toMenu();
document.getElementById('r-retry').onclick = () => { if (lastCfg) startMatch(lastCfg); };
document.getElementById('r-next').onclick = () => { if (lastJourney !== null) ui.runJourney(lastJourney + 1); else if (lastChapter !== null) ui.startChapter(Math.min(save.story ?? 0, CHAPTERS.length - 1)); };
document.addEventListener('pointerdown', () => sfx.resumeAudio(), { once: true });

await preloadWeaponModels();
// 로비로: 이미 로비면 장비만 갱신, 아니면 새로 입장
const toMenu = () => {
	save = rollDaily(save); persist();
	const cfg = { skin: save.skin, weaponSkins: save.weaponSkins, loadout: loadoutList(save) };
	if (game.state === 'lobby') game.lobbyRefresh(cfg); else game.lobbyStart(cfg);
	if (save.secretCase) game.lobbyDecor?.takeSecret();
	ui.hideAll(); ui.renderLobby(); lobbyFocus(true);
};
canvas.addEventListener('click', () => { if (((game.state === 'lobby' && !game.lobbyFrozen) || (game.online && ['countdown', 'live', 'roundEnd'].includes(game.state) && !game.paused)) && !input.locked && !input.touch) input.lock(); });
game.menuScene('skyline'); ui.show('account'); // 먼저 계정(ID) 선택 → 이어하기
let last = performance.now();
function frame(now) {
	const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; // 첫 프레임의 rAF 시각이 last보다 이를 수 있어 음수 dt 방지
	try { game.update(dt); } catch (e) { reportError(e); input.endFrame(); }
	requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__rz = { game, input, save: () => save, ui, startMatch };
