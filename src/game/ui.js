import { WEAPONS, WEAPON_ORDER, botWeaponIds, SKINS, SKIN_ORDER, CATEGORIES, CATEGORY_LABEL, weaponsOf } from '../core/weapons.js';
import { QUICK_MAP_IDS as MAP_IDS, SNOW_MAP_IDS, buildMap } from '../core/maps.js';
import { CHAPTERS, COMING_CHAPTERS, TOTAL_CHAPTERS, CAST, planShots, lineDuration, JOURNEY, journeyPercent } from '../core/story.js';
import { journeyStep } from '../core/progress.js';
import { KEY_ACTIONS, bindKey, codeLabel } from '../core/keys.js';
import { visiblePatches } from '../core/patchnotes.js';
import { rankFor, rankedBotDifficulty, isPlacing, rankLabel, placementLeft } from '../core/rules.js';
import { SNOW, SNOW_MAPS, snowOpen, winterOpenAt, boxSkins } from '../core/snow.js';
import { countdownParts, countdownText } from '../core/events.js';
import { redeemKsCode } from '../net/ks.js';
import { buySkin, openSkinBox, openBackpackCase, addSkinCase, buyWeapon, equipSkin, equipWeapon, isUnlocked, dailyStatus } from '../core/progress.js';
import { SIGHT_SHAPES, SIGHT_COLORS, SIGHT_FRAMES, DEFAULT_SIGHT, sanitizeSight, CROSS_COLORS, DEFAULT_CROSS, sanitizeCross } from '../core/sights.js';
import * as sfx from '../engine/audio.js';
import { applySight, applyCrosshair } from './sight.js';
import { connect, getServerUrl, setServerUrl } from '../net/client.js';

const $ = id => document.getElementById(id);
const hex = c => '#' + c.toString(16).padStart(6, '0');
const BOT_WEAPONS = botWeaponIds();
const MAP_NAMES = { foundry: 'FOUNDRY', skyline: 'SKYLINE', harbor: 'HARBOR', vault: 'NEON VAULT', sled: '썰매장', ski: '스키장', mountain: '산 입구', cave: '동굴' };

// 화면 전환, 메뉴, 컷신. 게임 시작/저장은 콜백으로 main에 위임.
export function createUi(api) {
	const screens = [...document.querySelectorAll('#screens .screen')];
	const quick = { map: 'foundry', weapon: 'vx7', diff: 2 };
	let cine = null;

	const show = name => {
		if (name === 'menu') { api.toLobby(); return; }
		api.lobbyFocus?.(false);
		screens.forEach(s => s.classList.toggle('hidden', s.id !== 's-' + name)); if (name === 'story') renderStory(); if (name === 'armory') renderArmory(); if (name === 'quick') renderQuick(); if (name === 'online') { stp = 'on'; renderOnline(); } if (name === 'modes') renderModes(); if (name === 'pack') renderPack(); if (name === 'snow') { stp = 'sn'; renderSnow(); } if (name === 'account') renderAccount(); if (name === 'settings') renderSettings(); };
	const hideAll = () => screens.forEach(s => s.classList.add('hidden'));

	// 로비 오버레이: 랭크·코인·일일 임무
	function renderLobby() {
		const s = api.save(), r = rankFor(s.rp);
		const pl = isPlacing(s.rankedPlayed);
		$('rankName').textContent = rankLabel(s.rp, s.rankedPlayed); $('rankName').dataset.tier = pl ? '' : r.tier; $('rankFill').style.width = (pl ? (s.rankedPlayed ?? 0) / (placementLeft(s.rankedPlayed) + (s.rankedPlayed ?? 0)) : r.progress) * 100 + '%';
		$('rankNext').textContent = pl ? `랭크전 ${placementLeft(s.rankedPlayed)}판 더 하면 티어 공개` : r.next ? `${r.next}까지 ${r.toNext} RP` : '최고 등급';
		$('coins').textContent = s.coins;
		{ const n = (s.backpack ?? []).length, el = $('pack-n'); el.textContent = n; el.classList.toggle('hidden', !n); }
		$('lb-list').innerHTML = dailyStatus(s).map(m => `<div class="lb-m ${m.done ? 'done' : ''}"><div class="t"><span>${m.label}</span><em>${m.value}/${m.goal} · 🪙${m.reward}</em></div><div class="bar"><i style="width:${m.value / m.goal * 100}%"></i></div></div>`).join('');
	}
	$('lb-shop').classList.toggle('hidden', SKIN_ORDER.length <= 1);
	$('lb-shop').onclick = () => { arTab = 'skin'; sfx.play('click'); show('armory'); };

	// 스토리 = 하나로 이어지는 여정: 진행률(%) + 자동 저장. 이어하기는 저장된 단계부터, 처음부터 다시 보기는 진행에 영향 없음.
	function renderStory() {
		const s = api.save(), step = journeyStep(s), pct = journeyPercent(step), done = step >= JOURNEY.length, box = $('journey');
		const when = s.journeySavedAt ? new Date(s.journeySavedAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
		box.innerHTML = `<div class="jpct">${pct}%<small>완료</small></div><div class="jbar"><i style="width:${pct}%"></i></div>
			<div class="jnext">${done ? '이야기를 모두 마쳤어요. 끝까지 함께해 주셔서 고마워요.' : (step ? '다음: ' : '') + JOURNEY[step].title}</div>
			<div class="jsaved">💾 ${when ? '저장됨 · ' + when : '진행은 자동으로 저장돼요'}</div>
			<div class="jbtns"><button class="primary" id="j-go">${step === 0 ? '시작하기' : done ? '마지막 장면 다시 보기' : '이어하기'}</button>${step ? '<button id="j-restart">처음부터 다시 보기</button>' : ''}</div>
			<div class="jsteps">${JOURNEY.map((j, i) => `<div class="${i < step ? 'done' : i === step ? 'cur' : ''}">${i <= step ? j.title : '???'}</div>`).join('')}</div>`;
		$('j-go').onclick = () => { sfx.play('click'); runJourney(done ? JOURNEY.length - 1 : step); };
		if (step) $('j-restart').onclick = () => { sfx.play('click'); runJourney(0); };
	}
	// 여정 i단계 실행 → 끝나면 저장하고 다음 단계로 이어진다(전투는 이기면 결과 화면의 '계속'으로)
	function runJourney(i) {
		const j = JOURNEY[i]; if (!j) { show('story'); return; }
		const c = CHAPTERS[j.ch], next = () => { api.journeyDone(i); runJourney(i + 1); };
		if (j.kind === 'cine') return playCine(c[j.lines], j.scene ? { mapId: j.scene.mapId, story: { ...j.scene } } : storyScene(c), next);
		if (j.kind === 'explore') return api.startExplore({ mapId: j.mapId, alone: j.alone, from: j.from, to: j.to, title: j.title, goal: j.goal }, next);
		const f = c.fight, pre = [...(j.pre ?? [])];
		const go = () => api.startMatch({ mapId: f.mapId, toWin: f.toWin, botToWin: f.botToWin, equip: f.equip, only: f.only, rule: f.rule, infiniteAmmo: f.infiniteAmmo, counter: f.counter, versus: f.versus, ally: f.ally, dash: f.dash, playerSpawn: f.playerSpawn, squad: f.squad, playerHp: f.playerHp, roundTime: f.roundTime, bleed: f.bleed, chapterIndex: j.ch, journeyStep: i, bot: { ...f.foe } });
		const runPre = () => { const k = pre.shift(); if (!k) return go(); if (k === 'choice') return askChoice(c.choice, runPre); playCine(c[k], storyScene(c), runPre); };
		runPre();
	}
	function saveToast(text) { const t = $('save-toast'); t.textContent = text; t.classList.remove('hidden'); t.style.opacity = 1; clearTimeout(saveToast.t); saveToast.t = setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.classList.add('hidden'), 450); }, 2600); }
	const storyScene = (c, extra = {}) => ({ mapId: c.scene.mapId, story: { cast: c.scene.cast, mood: c.scene.mood, hold: c.scene.hold, ...extra } });
	// 챕터 시작: 도입 컷신 → (선택지) → (전투 전 컷신) → 전투. 전투에서 지면 '다시 하기'로 컷신 없이 바로 재도전한다.
	function startChapter(i) {
		const c = CHAPTERS[i], f = c.fight;
		if (!f) { playCine(c.intro, storyScene(c), () => { api.clearChapter(i); show('story'); }); return; } // 전투 없는 컷신 챕터
		const go = () => api.startMatch({ mapId: f.mapId, toWin: f.toWin, botToWin: f.botToWin, equip: f.equip, only: f.only, rule: f.rule, infiniteAmmo: f.infiniteAmmo, counter: f.counter, versus: f.versus, ally: f.ally, dash: f.dash, playerSpawn: f.playerSpawn, squad: f.squad, playerHp: f.playerHp, roundTime: f.roundTime, bleed: f.bleed, chapterIndex: i, bot: { ...f.foe } });
		const before = () => c.before ? playCine(c.before, storyScene(c), go) : go();
		const choose = () => c.choice ? askChoice(c.choice, before) : before();
		playCine(c.intro, storyScene(c), choose);
	}
	// 수락/거절 선택: 거절하면 상대가 다시 졸라서 수락할 때까지 반복된다
	function askChoice(ch, then) {
		$('ch-prompt').textContent = ch.prompt; $('ch-yes').textContent = ch.accept; $('ch-no').textContent = ch.refuse; show('choice');
		$('ch-yes').onclick = () => { sfx.play('click'); playCine(ch.accepted, { mapId: CHAPTERS[0].scene.mapId, story: { cast: ['친구'], mood: 'dawn' } }, then); };
		$('ch-no').onclick = () => { sfx.play('click'); playCine(ch.refused, { mapId: CHAPTERS[0].scene.mapId, story: { cast: ['친구'], mood: 'dawn' } }, () => askChoice(ch, then)); };
	}
	function chapterOutro(i, done) { const c = CHAPTERS[i]; playCine(c.outro, storyScene(c), done); }

	// 애니메이션 컷신: 3D 장면 + 카메라 연출 + 레터박스 + 타이핑 자막. 자동 진행, 클릭/Space로 넘김, SKIP으로 건너뜀.
	function playCine(lines, scene, done) {
		if (!lines.length) return done();
		show('cine'); api.cineStart(scene.mapId, scene.story ?? {});
		const shots = planShots(lines, ['나', ...(scene.story?.cast ?? [])]);
		const box = $('s-cine'); box.classList.remove('fadeout'); box.classList.add('fadein');
		let idx = 0, ci = 0, timer = 0, auto = 0, full = '', over = false;
		const finish = () => {
			if (over) return; over = true; clearTimeout(timer); clearTimeout(auto); cine = null;
			box.classList.remove('fadein'); box.classList.add('fadeout');
			setTimeout(() => { box.classList.remove('fadeout'); hideAll(); api.cineEnd(scene.mapId); done(); }, 450);
		};
		const type = () => {
			$('cine-text').textContent = full.slice(0, ++ci);
			if (ci < full.length) timer = setTimeout(type, 28);
			else auto = setTimeout(next, lineDuration(full) * 1000 - full.length * 28);
		};
		const line = () => {
			const l = lines[idx], c = CAST[l.who];
			$('cine-who').textContent = l.who; $('cine-who').dataset.who = l.who; $('cine-tag').textContent = c ? c.tag : ''; full = l.text; ci = 0;
			clearTimeout(timer); clearTimeout(auto); api.cineShot(shots[idx]); api.cineSay(l.who); if (l.act) api.cineAct(l.act); type();
		};
		function next() {
			if (over) return;
			if (ci < full.length) { clearTimeout(timer); ci = full.length; $('cine-text').textContent = full; auto = setTimeout(next, 1400); return; }
			sfx.play('click'); clearTimeout(auto);
			if (++idx >= lines.length) finish(); else line();
		}
		cine = next; $('cine-skip').onclick = e => { e.stopPropagation(); finish(); };
		setTimeout(() => { if (!over) line(); }, 500);
	}
	$('s-cine').addEventListener('click', () => cine?.());
	window.addEventListener('keydown', e => { if (cine && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); cine(); } });

	function seg(id, items, current, onPick) {
		const box = $(id); box.innerHTML = '';
		for (const it of items) {
			const b = document.createElement('button'); b.textContent = it.label; b.disabled = !!it.disabled; if (it.value === current) b.classList.add('on');
			b.onclick = () => { onPick(it.value); [...box.children].forEach(c => c.classList.remove('on')); b.classList.add('on'); sfx.play('click'); };
			box.appendChild(b);
		}
	}
	function renderQuick() {
		seg('q-map', MAP_IDS.map(m => ({ label: MAP_NAMES[m], value: m })), quick.map, v => quick.map = v);
		seg('q-weapon', BOT_WEAPONS.map(w => ({ label: WEAPONS[w].name, value: w })), quick.weapon, v => quick.weapon = v);
		seg('q-diff', [1, 2, 3, 4, 5].map(d => ({ label: ['쉬움', '보통', '어려움', '프로', '악몽'][d - 1], value: d })), quick.diff, v => quick.diff = v);
	}
	$('q-start').onclick = () => api.startMatch({ mapId: quick.map, bot: { name: 'SHOTTER BOT', weapon: quick.weapon, difficulty: quick.diff, color: 0x7a8aa0 } });



	// ---- 계정(ID) / 이어하기 ----
	const acStatus = t => { $('ac-status').textContent = t; };
	function renderAccount() {
		hideLobbyIfAny();
		const list = api.accounts(), box = $('ac-list'); box.innerHTML = '';
		$('ac-warn').classList.toggle('hidden', api.storageOk);
		$('ac-new-title').textContent = list.length ? '새 계정 만들기' : 'ID를 정하고 시작하세요';
		for (const a of list) {
			const b = document.createElement('button'); b.className = 'ac-card' + (a.last ? ' last' : '');
			const r = rankFor(a.rp);
			b.innerHTML = `<b>${a.id}</b><small>${isPlacing(a.rankedPlayed) ? rankLabel(a.rp, a.rankedPlayed) : `${r.name} · ${a.rp} RP`} · 🪙${a.coins}</small><em>${a.last ? '▶ 이어하기' : '선택'}</em>`;
			b.onclick = () => { sfx.play('click'); api.enter(a.id); };
			box.appendChild(b);
		}
		acStatus('');
	}
	const hideLobbyIfAny = () => {};
	$('ac-start').onclick = () => {
		const id = $('ac-id').value;
		if (!api.enter(id)) { acStatus(`ID는 ${2}~${12}자로, < > " ' / \\ : 는 쓸 수 없어요`); sfx.play('empty'); return; }
		sfx.play('click'); $('ac-id').value = '';
	};
	$('ac-import').onclick = () => {
		const r = api.importCode($('ac-code').value);
		if (!r) { acStatus('이어하기 코드가 올바르지 않아요'); sfx.play('empty'); return; }
		sfx.play('click'); api.enter(r.id, r.save); $('ac-code').value = '';
	};
	$('set-export').onclick = async () => {
		const code = api.exportCode(); $('set-code').value = code; $('set-code').classList.remove('hidden'); $('set-code').select();
		try { await navigator.clipboard.writeText(code); $('set-export').textContent = '복사됨! 다른 기기에서 이어하기에 붙여넣으세요'; } catch { $('set-export').textContent = '아래 코드를 복사해 두세요'; }
	};
	$('set-switch').onclick = () => { sfx.play('click'); api.logout(); };

	// ---- 온라인 대전: 랭크전 / 친선(방 코드) ----
	let netConn = null, hosting = false, stp = 'on'; // stp: 상태 표시 대상(on=대전 화면, sn=눈싸움 화면)
	const status = (t, busy = false) => { $(stp + '-status').textContent = t; $(stp + '-cancel').classList.toggle('hidden', !busy); };
	function renderOnline() {
		const s = api.save(), r = rankFor(s.rp);
		const pl = isPlacing(s.rankedPlayed); $('on-rank').textContent = pl ? `배치고사 ${s.rankedPlayed ?? 0}/10 · 10판을 하면 티어가 정해져요` : `내 티어: ${r.name} · ${s.rp} RP`; $('on-rank').dataset.tier = pl ? '' : r.tier;
		$('on-server').value = getServerUrl();
		if (!$('on-code').value) $('on-code').value = '';
		status(getServerUrl() ? '' : '서버 주소를 입력하세요 (Render에 배포한 주소)');
	}
	async function goOnline(mode, snow = false) {
		stp = snow ? 'sn' : 'on'; const codeEl = $(snow ? 'sn-code' : 'on-code');
		const url = $('on-server').value.trim() || getServerUrl();
		if (!url) { status('서버 주소를 먼저 입력하세요'); sfx.play('empty'); return; }
		if (mode === 'join' && !/^\d{4}$/.test(codeEl.value)) { status('방 코드 4자리를 입력하세요'); sfx.play('empty'); return; }
		setServerUrl(url);
		if (mode === 'join' && hosting) { status('이 화면에서 만든 방이에요. 친구가 다른 기기(또는 다른 탭)에서 이 코드로 입장해야 해요'); sfx.play('empty'); return; }
		netConn?.close(); hosting = false; status('서버에 연결 중… (처음엔 최대 30초 걸릴 수 있어요)', true);
		let net;
		try { net = await connect(url, { onMessage: m => onNetMsg(m), onClose: () => { if (netConn === net) { netConn = null; api.onNetClose?.(); status('연결이 끊어졌어요'); } } }); }
		catch (e) { status(e.message); return; }
		netConn = net;
		const s = api.save();
		net.send({ t: mode, code: codeEl.value, name: api.playerName(), skin: s.skin, loadout: api.loadout(), rp: s.rp, ...(snow ? { mode: 'snow', mapId: snowSel.map } : {}) });
	}
	function onNetMsg(m) {
		if (m.t === 'queued') status('비슷한 실력의 상대를 찾는 중…', true);
		else if (m.t === 'code') { hosting = true; status(`방 코드: ${m.code} — 친구가 이 코드로 입장하면 시작해요`, true); }
		else if (m.t === 'error') { hosting = false; status(m.msg); netConn?.close(); netConn = null; }
		else if (m.t === 'match') { const net = netConn; netConn = null; hosting = false; status(''); api.startOnline({ you: m.you, ranked: m.ranked, mode: m.mode, mapId: m.mapId, opp: m.opp }, net); }
		else api.onNet?.(m);
	}
	// 랭크전: AI 봇과 대결. 티어가 높을수록 강한 봇. 이기면 RP↑ 승급, 지면 RP↓
	const BOT_NAMES = ['KIRA', 'DRAKE', 'NOVA', 'HAZE', 'ONYX', 'VEGA', 'RAZE', 'ECHO'];
	$('on-ranked').onclick = () => {
		sfx.play('click'); const s = api.save(), pick = a => a[Math.floor(Math.random() * a.length)];
		api.startMatch({ mapId: pick(MAP_IDS), ranked: true, bot: { name: pick(BOT_NAMES), weapon: pick(BOT_WEAPONS), difficulty: rankedBotDifficulty(s.rp), color: 0xc04060 } });
	};
	$('on-create').onclick = () => { sfx.play('click'); goOnline('create'); };
	$('on-join').onclick = () => { sfx.play('click'); goOnline('join'); };
	// ---- 모드 선택 / 눈싸움 (WINTER 이벤트) ----
	const FORCE_WINTER = !!window.__WINTER || /[?&]winter\b/.test(location.search), snowSel = { map: 'sled' };
	const imgSkin = id => `${import.meta.env?.BASE_URL ?? './'}models/skins/${id}.png`;
	const RAR = { common: '일반', rare: '희귀', epic: '에픽' };
	function renderModes() {
		const open = snowOpen(Date.now(), FORCE_WINTER), b = $('m-snow');
		b.classList.toggle('locked', !open);
		$('m-snow-d').textContent = open ? '눈덩이로 맞혀 쓰러트리고 빨간 티켓을 모아요' : '오픈까지 ' + countdownText(countdownParts(winterOpenAt(), Date.now()));
	}
	$('m-snow').onclick = () => { if (!snowOpen(Date.now(), FORCE_WINTER)) { sfx.play('empty'); renderModes(); return; } sfx.play('click'); show('snow'); };
	function renderSnow() {
		const s = api.save(), tk = s.tickets ?? 0;
		$('sn-tk').innerHTML = `<span>🎟 빨간 티켓 <b>${tk}</b> / ${SNOW.ticketsPerBox}</span><div class="bar"><i style="width:${Math.min(1, tk / SNOW.ticketsPerBox) * 100}%"></i></div>`;
		seg('sn-map', SNOW_MAPS.map(m => ({ label: m.name, value: m.id })), snowSel.map, v => { snowSel.map = v; $('sn-mapd').textContent = SNOW_MAPS.find(m => m.id === v).desc; });
		$('sn-mapd').textContent = SNOW_MAPS.find(m => m.id === snowSel.map).desc;
		const can = tk >= SNOW.ticketsPerBox; $('sn-box').disabled = !can; $('sn-box-s').textContent = can ? `티켓 ${SNOW.ticketsPerBox}장 · 겨울 스킨이 랜덤으로 나와요` : `티켓 ${SNOW.ticketsPerBox - tk}장 더 필요해요`;
		$('sn-pool').innerHTML = boxSkins().map(k => `<div class="sp ${k.rarity} ${s.ownedSkins.includes(k.id) ? 'own' : ''}"><img src="${imgSkin(k.id)}" alt=""><b>${k.name}</b><i>${RAR[k.rarity]}${s.ownedSkins.includes(k.id) ? ' · 보유' : ''}</i></div>`).join('');
		$('sn-status').textContent = getServerUrl() ? '' : '친구와 하려면 대전 화면에서 서버 주소를 먼저 입력하세요';
	}
	$('sn-bot').onclick = () => { sfx.play('click'); api.startMatch({ mapId: snowSel.map, mode: 'snow', bot: { name: 'SNOW BOT', weapon: 'snowball', difficulty: SNOW.botDifficulty, hp: SNOW.botHp, color: 0xd04a5a } }); };
	$('sn-create').onclick = () => { sfx.play('click'); goOnline('create', true); };
	$('sn-join').onclick = () => { sfx.play('click'); goOnline('join', true); };
	$('sn-cancel').onclick = () => { netConn?.send({ t: 'cancel' }); netConn?.close(); netConn = null; hosting = false; status(''); sfx.play('click'); };
	$('sn-box').onclick = () => {
		const r = openSkinBox(api.save()); if (!r) { sfx.play('empty'); return; }
		api.setSave(r.save); sfx.play('go'); const k = SKINS[r.skinId];
		$('br-img').src = imgSkin(r.skinId); $('br-n').textContent = k.name; $('br-r').textContent = RAR[k.rarity]; $('boxrev').dataset.r = k.rarity;
		$('br-d').textContent = r.dup ? `이미 가진 스킨이라 티켓 ${SNOW.dupRefund}장을 돌려받았어요` : '무기고 › 스킨에서 장착하세요';
		$('boxrev').classList.remove('hidden'); renderSnow();
	};
	// 배낭: 얻은 케이스를 보관하고 열어 본다
	let packBusy = false;
	function renderPack() {
		const s = api.save(), list = s.backpack ?? [];
		$('pack-list').innerHTML = list.length ? '' : '<div class="empty">배낭이 비어 있어요</div>';
		list.forEach((it, i) => {
			const k = SKINS[it.skin], b = document.createElement('button'); b.className = 'card';
			b.innerHTML = `<small>스킨 케이스</small><b>${k.name} 케이스</b><img src="${imgSkin(it.skin)}" alt="" style="width:100%;max-height:90px;object-fit:contain"><span class="st">열기 · 무기가 랜덤으로 뽑혀요</span>`;
			b.onclick = () => openPackCase(i); $('pack-list').appendChild(b);
		});
		const own = Object.entries(s.weaponSkins ?? {});
		$('pack-note').textContent = own.length ? '내 스킨 무기: ' + own.map(([w, sk]) => `${WEAPONS[w].label} (${SKINS[sk].name})`).join(', ') : '케이스를 열면 무기 하나에 스킨이 입혀져요';
	}
	function openPackCase(i) {
		if (packBusy) return; const r = openBackpackCase(api.save(), i); if (!r) { sfx.play('empty'); return; }
		packBusy = true; api.setSave(r.save); sfx.play('go'); const k = SKINS[r.skinId], ids = Object.keys(WEAPONS);
		$('br-n').textContent = '뽑는 중…'; $('br-r').textContent = ''; $('br-d').textContent = ''; $('boxrev').dataset.r = k.rarity; $('boxrev').classList.remove('hidden'); $('br-ok').disabled = true;
		const roll = setInterval(() => { $('br-img').src = thumb(ids[Math.floor(Math.random() * ids.length)]); sfx.play('click'); }, 110);
		setTimeout(() => {
			clearInterval(roll); packBusy = false; $('br-ok').disabled = false; sfx.play('go'); const w = WEAPONS[r.weaponId];
			$('br-img').src = thumb(r.weaponId); $('br-n').textContent = `${w.label} · ${k.name}`; $('br-r').textContent = RAR[k.rarity];
			$('br-d').textContent = r.dup ? `모든 무기에 이미 입혀서 티켓 ${SNOW.secretCaseTickets}장으로 바꿔 드렸어요` : `${w.label}을(를) 들면 ${k.name} 스킨이 보여요`; renderPack();
		}, 1800);
	}
	// KS STUDIO 별 상점 코드: 스킨 케이스를 배낭으로
	let rdBusy = false;
	$('rd-go').onclick = async () => {
		if (rdBusy) return; rdBusy = true; $('rd-go').disabled = true; $('rd-msg').textContent = '확인 중…';
		const r = await redeemKsCode($('rd-code').value, 'SHOTTER');
		rdBusy = false; $('rd-go').disabled = false;
		if (!r.ok) { sfx.play('empty'); $('rd-msg').textContent = '❌ ' + r.error; return; }
		if (r.item !== 'skincase') { $('rd-msg').textContent = '❌ 이 게임에서 쓰는 코드가 아니에요'; return; }
		const a = addSkinCase(api.save()); api.setSave(a.save); $('rd-code').value = ''; $('rd-msg').textContent = '';
		renderPack(); sfx.play('go'); const k = SKINS[a.item.skin];
		$('br-img').src = imgSkin(a.item.skin); $('br-n').textContent = `${k.name} 스킨 케이스`; $('br-r').textContent = '🎒 배낭에 넣었어요'; $('boxrev').dataset.r = k.rarity;
		$('br-d').textContent = '아래 케이스를 눌러 열면 무기가 하나 랜덤으로 뽑혀요'; $('boxrev').classList.remove('hidden');
	};
	// 히든 선물 발견: 배낭에 케이스가 들어온다
	function secretReveal(r) {
		sfx.play('go'); const k = SKINS[r.item.skin];
		$('br-img').src = imgSkin(r.item.skin); $('br-n').textContent = `${k.name} 스킨 케이스`; $('br-r').textContent = '🎒 배낭에 넣었어요'; $('boxrev').dataset.r = k.rarity;
		$('br-d').textContent = '로비 아래 🎒 배낭에서 열어 보세요. 무기가 하나 랜덤으로 뽑혀요';
		$('boxrev').classList.remove('hidden');
	}
	$('br-ok').onclick = () => { $('boxrev').classList.add('hidden'); sfx.play('click'); };

	$('on-cancel').onclick = () => { netConn?.send({ t: 'cancel' }); netConn?.close(); netConn = null; hosting = false; status(''); sfx.play('click'); };

	// ---- 무기고: 좌측 분류별 목록 / 중앙 큰 이미지 / 우측 정보 / 하단 탭(무기·스킨) ----
	const thumb = id => `${import.meta.env?.BASE_URL ?? './'}models/thumbs/${WEAPONS[id].model}.png`;
	const stat = (k, v) => `<div>${k}<b>${v}</b></div>`;
	let arSel = 'vx7', arTab = 'weapon';
	function weaponStats(w) {
		if (w.category === 'melee') return stat('피해', w.damage) + stat('공격 간격', w.interval + 's') + stat('사거리', w.melee.reach + 'm') + stat('범위', w.melee.arc + '°') + (w.melee.alt ? stat('우클릭', w.melee.alt.backstab ? `찌르기 ${w.melee.alt.damage} · 등 뒤 즉사` : `강공격 ${w.melee.alt.damage}`) : '');
		if (w.throwable?.kind === 'c4') return stat('피해', w.damage + ' ×' + w.mag) + stat('폭파 반경', w.throwable.radius + 'm') + stat('소지 수', w.mag) + stat('폭파', '우클릭 / AIM');
		if (w.throwable?.kind === 'mine') return stat('피해', '즉사') + stat('발동 반경', w.throwable.radius + 'm') + stat('설치 후 대기', w.throwable.arm + 's') + stat('소지 수', w.mag);
		if (w.category === 'utility') return stat(w.throwable.kind === 'explosive' ? '폭발 피해' : '초당 화염 피해', w.throwable.kind === 'explosive' ? w.damage : w.throwable.dps) + stat('반경', w.throwable.radius + 'm') + stat('소지 수', w.mag) + stat(w.throwable.kind === 'explosive' ? '신관' : '지속', (w.throwable.fuse ?? w.throwable.duration) + 's');
		const rpm = Math.round(60 / w.interval);
		return stat('피해', w.damage + (w.pellets > 1 ? ' ×' + w.pellets : '')) + stat('헤드', Math.round(w.damage * w.headMult)) + stat('탄창', w.mag) + stat('연사', rpm + (w.auto ? ' RPM' : ' /분')) + (w.stun ? stat('기절', w.stun + '초') : '');
	}
	function renderArmory() {
		const s = api.save(); $('coins2').textContent = s.coins;
		const hasSkins = SKIN_ORDER.length > 1; if (!hasSkins) arTab = 'weapon';
		$('ar-t-skin').classList.toggle('hidden', !hasSkins);
		$('ar-t-weapon').classList.toggle('on', arTab === 'weapon'); $('ar-t-skin').classList.toggle('on', arTab === 'skin');
		const list = $('ar-list'); list.innerHTML = '';
		for (const cat of CATEGORIES) {
			const h = document.createElement('h4'); h.textContent = CATEGORY_LABEL[cat]; list.appendChild(h);
			for (const id of weaponsOf(cat)) {
				const w = WEAPONS[id], ok = isUnlocked(s, id);
				const b = document.createElement('button'); b.className = 'row' + (arSel === id ? ' sel' : '') + (ok ? '' : ' lock') + (s.loadout[cat] === id ? ' eq' : '');
				b.innerHTML = `<img src="${thumb(id)}" alt=""><span>${w.name}</span>${ok ? (w.premium ? '<i>★ PREMIUM</i>' : '') : '<i>' + (w.premium ? '★ ' : '') + '🪙 ' + w.price + '</i>'}`;
				b.onclick = () => { arSel = id; arTab = 'weapon'; sfx.play('click'); renderArmory(); };
				list.appendChild(b);
			}
		}
		const w = WEAPONS[arSel], ok = isUnlocked(s, arSel), eq = s.loadout[w.category] === arSel, info = $('ar-info');
		$('ar-img').src = thumb(arSel); $('ar-name').textContent = w.name;
		$('ar-skinrow').classList.toggle('hidden', arTab !== 'skin');
		if (arTab === 'skin') {
			const row = $('ar-skinrow'); row.innerHTML = '';
			for (const id of SKIN_ORDER) {
				const k = SKINS[id], owned = s.ownedSkins.includes(id);
				const b = document.createElement('button'); b.className = s.skin === id ? 'on' : '';
				b.innerHTML = `${k.name}<br><small>${s.skin === id ? '장착 중' : owned ? '장착' : k.box ? '🎁 상자 전용' : k.price + ' 코인'}</small><div class="sw" style="background:linear-gradient(90deg,${hex(k.body)},${hex(k.accent)})"></div>`;
				b.onclick = () => { const n = owned ? equipSkin(api.save(), id) : buySkin(api.save(), id); if (n) { api.setSave(n); sfx.play('click'); renderArmory(); } else sfx.play('empty'); };
				row.appendChild(b);
			}
			info.innerHTML = `<h3>스킨</h3><p>스킨은 모든 무기에 적용됩니다. 코인으로 구매하세요.</p>`;
			return;
		}
		info.innerHTML = `<div class="lbl">${CATEGORY_LABEL[w.category]} · ${w.label}${w.premium ? ' · <b style="color:#ffd24a">★ PREMIUM</b>' : ''}</div><h3>${w.name}</h3><p>${w.desc ?? ''}</p><div class="stats">${weaponStats(w)}</div>
			<button class="act" id="ar-eq" ${!ok && s.coins < w.price || ok && eq ? 'disabled' : ''}>${!ok ? '🪙 ' + w.price + ' 코인으로 구매' + (s.coins < w.price ? ' (코인 부족)' : '') : eq ? '장착 중' : '장착'}</button>`;
		$('ar-eq').onclick = () => {
			const cur = api.save(); let n = null;
			if (!isUnlocked(cur, arSel)) { n = buyWeapon(cur, arSel); if (n) n = equipWeapon(n, arSel) ?? n; } else n = equipWeapon(cur, arSel);
			if (n) { api.setSave(n); sfx.play('click'); renderArmory(); } else sfx.play('empty');
		};
	}
	$('ar-t-weapon').onclick = () => { arTab = 'weapon'; sfx.play('click'); renderArmory(); };
	$('ar-t-skin').onclick = () => { arTab = 'skin'; sfx.play('click'); renderArmory(); };

	// 키 설정: 버튼을 누르고 새 키를 누르면 지정 (이미 쓰는 키면 서로 맞바꿈, Esc 취소)
	let kbWait = null;
	function renderKeys() {
		const list = $('kb-list'), keys = api.save().settings.keys ?? {}; list.innerHTML = '';
		for (const a of KEY_ACTIONS) {
			const row = document.createElement('div'); row.className = 'kb'; row.innerHTML = `<span>${a.label}</span>`;
			const b = document.createElement('button'); b.textContent = kbWait === a.id ? '키를 누르세요…' : codeLabel(keys[a.id] ?? a.def); b.classList.toggle('wait', kbWait === a.id);
			b.onclick = () => { kbWait = a.id; sfx.play('click'); renderKeys(); };
			row.appendChild(b); list.appendChild(row);
		}
	}
	window.addEventListener('keydown', e => {
		if (!kbWait) return; e.preventDefault(); e.stopImmediatePropagation();
		if (e.code !== 'Escape') { const n = api.save(); n.settings.keys = bindKey(n.settings.keys ?? {}, kbWait, e.code); api.setSave(n, true); sfx.play('click'); }
		kbWait = null; renderKeys();
	}, true);
	$('kb-reset').onclick = () => { const n = api.save(); n.settings.keys = {}; api.setSave(n, true); kbWait = null; renderKeys(); sfx.play('click'); };
	function patchNotes(list, onClose) {
		// items 중 '## 제목' 은 섹션 머리글, 나머지는 불릿. (섹션이 없으면 한 덩어리 목록)
		const body = items => { let html = '', open = false; for (const i of items) { if (i.startsWith('## ')) { if (open) html += '</ul>'; html += `<h4>${i.slice(3)}</h4><ul>`; open = true; } else { if (!open) { html += '<ul>'; open = true; } html += `<li>${i}</li>`; } } return html + (open ? '</ul>' : ''); };
		$('pt-list').innerHTML = list.map(p => `<div class="pt"><h3>${p.title}<small>${p.date}</small></h3>${body(p.items)}</div>`).join('');
		const close = () => { if ($('patch').classList.contains('hidden')) return; $('patch').classList.add('hidden'); window.removeEventListener('keydown', onKey, true); sfx.play('click'); onClose?.(); };
		const onKey = e => { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
		window.addEventListener('keydown', onKey, true);
		$('patch').classList.remove('hidden'); $('pt-list').scrollTop = 0; $('patch').querySelector('.pt-card').scrollTop = 0;
		$('pt-ok').onclick = close; $('pt-x').onclick = close; $('patch').onclick = e => { if (e.target === $('patch')) close(); }; // 중간에 X·바깥 클릭·Esc 로도 닫힌다
	}
	$('set-patch').onclick = () => patchNotes(visiblePatches());
	function renderCross() {
		const get = () => sanitizeCross(api.save().settings.crosshair), put = (patch, rerender) => { const n = api.save(); n.settings.crosshair = sanitizeCross({ ...get(), ...patch }); api.setSave(n, true); applyCrosshair(n.settings.crosshair); if (rerender) { renderCross(); sfx.play('click'); } };
		const cur = get(); applyCrosshair(cur);
		$('cross-colors').innerHTML = CROSS_COLORS.map(c => `<button class="chip sw ${c === cur.color ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('') + `<input id="cross-cust" type="color" value="${cur.color}" title="직접 고르기">`;
		$('cross-colors').querySelectorAll('[data-c]').forEach(b => b.onclick = () => put({ color: b.dataset.c }, true));
		$('cross-cust').oninput = e => put({ color: e.target.value }); $('cross-cust').onchange = () => renderCross();
		const sl = (id, oid, key, fmt) => { $(id).value = cur[key]; $(oid).textContent = fmt(cur[key]); $(id).oninput = e => { put({ [key]: +e.target.value }); $(oid).textContent = fmt(get()[key]); }; };
		sl('i-cl', 'o-cl', 'length', v => v + 'px'); sl('i-ct', 'o-ct', 'thick', v => v + 'px'); sl('i-cg', 'o-cg', 'gap', v => v + 'px'); sl('i-cd', 'o-cd', 'dotSize', v => v + 'px'); sl('i-ca', 'o-ca', 'alpha', v => Math.round(v * 100) + '%');
		for (const [id, key] of [['i-cdot', 'dot'], ['i-cout', 'outline'], ['i-cdyn', 'dynamic'], ['i-ctop', 'hideTop']]) { $(id).checked = cur[key]; $(id).onchange = e => put({ [key]: e.target.checked }, true); }
		$('cross-reset').onclick = () => put({ ...DEFAULT_CROSS }, true);
	}
	function renderSight() {
		const get = () => sanitizeSight(api.save().settings.sight), set = (patch) => { const n = api.save(); n.settings.sight = sanitizeSight({ ...get(), ...patch }); api.setSave(n, true); renderSight(); sfx.play('click'); };
		const cur = get(); applySight(cur);
		$('sight-shapes').innerHTML = SIGHT_SHAPES.map(x => `<button class="chip ${x.id === cur.shape ? 'on' : ''}" data-s="${x.id}">${x.label}</button>`).join('');
		$('sight-colors').innerHTML = SIGHT_COLORS.map(c => `<button class="chip sw ${c === cur.color ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('') + `<input id="sight-cust" type="color" value="${cur.color}" title="직접 고르기">`;
		$('sight-shapes').querySelectorAll('[data-s]').forEach(b => b.onclick = () => set({ shape: b.dataset.s }));
		$('sight-colors').querySelectorAll('[data-c]').forEach(b => b.onclick = () => set({ color: b.dataset.c }));
		$('sight-cust').oninput = e => { const n = api.save(); n.settings.sight = sanitizeSight({ ...get(), color: e.target.value }); api.setSave(n, true); applySight(n.settings.sight); };
		$('sight-cust').onchange = () => renderSight();
		const sl = (id, oid, key, fmt) => { $(id).value = cur[key]; $(oid).textContent = fmt(cur[key]); $(id).oninput = e => { const n = api.save(); n.settings.sight = sanitizeSight({ ...get(), [key]: +e.target.value }); api.setSave(n, true); $(oid).textContent = fmt(n.settings.sight[key]); applySight(n.settings.sight); }; };
		sl('i-sight', 'o-sight', 'size', v => '×' + v.toFixed(2)); sl('i-sthick', 'o-sthick', 'thick', v => '×' + v.toFixed(1)); sl('i-salpha', 'o-salpha', 'alpha', v => Math.round(v * 100) + '%');
		$('sight-frames').innerHTML = SIGHT_FRAMES.map(c => `<button class="chip sw ${c === cur.frame ? 'on' : ''}" data-f="${c}" style="background:${c}" aria-label="${c}"></button>`).join('');
		$('sight-frames').querySelectorAll('[data-f]').forEach(b => b.onclick = () => set({ frame: b.dataset.f }));
		$('i-sdot').checked = cur.dot; $('i-sdot').onchange = e => set({ dot: e.target.checked });
		$('i-sglow').checked = cur.glow; $('i-sglow').onchange = e => set({ glow: e.target.checked });
		$('sight-reset').onclick = () => set({ ...DEFAULT_SIGHT });
	}
	function renderSettings() {
		const s = api.save().settings; renderKeys();
		const bind = (id, oid, key, fmt) => { const i = $(id); i.value = s[key]; $(oid).textContent = fmt(s[key]); i.oninput = () => { const n = api.save(); n.settings[key] = +i.value; $(oid).textContent = fmt(+i.value); api.setSave(n, true); }; };
		$('i-auto').checked = !!s.autoFire; $('i-auto').onchange = () => { const n = api.save(); n.settings.autoFire = $('i-auto').checked; api.setSave(n, true); sfx.play('click'); };
		renderSight(); renderCross();
		bind('i-sens', 'o-sens', 'sens', v => (+v).toFixed(2)); bind('i-vol', 'o-vol', 'volume', v => Math.round(v * 100) + '%'); bind('i-fov', 'o-fov', 'fov', v => v + '°');
	}
	$('reset-save').onclick = () => { if (confirm(`'${api.accountId()}' 계정의 진행 상황(RP·코인·무기·스킨)이 모두 사라집니다. 정말 초기화할까요?`) && prompt('확인을 위해 계정 ID를 입력하세요') === api.accountId()) api.resetSave(); show('menu'); };

	document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { sfx.play('click'); if (b.dataset.go === 'armory') arTab = 'weapon'; show(b.dataset.go); }));

	function result(r, hasNext) {
		show('result');
		const t = $('r-title'); t.textContent = r.won ? 'VICTORY' : 'DEFEAT'; t.className = r.won ? 'win' : 'lose';
		$('r-score').textContent = `${r.wins.player} : ${r.wins.bot}`;
		$('r-stats').innerHTML = `<div><b>${r.kills}</b>킬</div><div><b>${r.deaths}</b>데스</div><div><b>${r.headshots}</b>헤드샷</div>${r.tickets !== undefined ? `<div><b>+${r.tickets}</b>🎟 티켓</div>` : `<div><b>${r.ranked && isPlacing(api.save().rankedPlayed) ? '?' : (r.rp >= 0 ? '+' : '') + r.rp}</b>RP</div>`}<div><b>+${r.coins}</b>COINS</div>`;
		const sv = api.save(), rk = rankFor(sv.rp); $('r-rank').textContent = r.ranked && isPlacing(sv.rankedPlayed) ? `배치고사 ${sv.rankedPlayed}/10 (티어는 10판 뒤에 공개)` : r.ranked && r.placedBefore ? `🎉 배치 완료! 당신의 티어: ${rk.name}` : (r.rankBefore && r.rankBefore !== rk.name ? `${r.rankBefore} → ${rk.name} ${r.rp > 0 ? '승급!' : '강등'}` : `티어: ${rk.name}`) + (rk.next ? ` (다음까지 ${rk.toNext} RP)` : ' (최고 티어)');
		$('r-next').classList.toggle('hidden', !hasNext);
	}

	// 이벤트 보상 안내
	function eventToast(list) {
		const t = document.createElement('div'); t.id = 'event-toast';
		t.innerHTML = list.map(e => `<b>🎁 ${e.title}</b><span>${e.desc}</span>${e.weapon ? `<em>${WEAPONS[e.weapon].name} 지급 완료 · 무기고에서 장착하세요</em>` : ''}`).join('<hr>');
		t.onclick = () => t.remove(); document.body.appendChild(t); sfx.play('go'); setTimeout(() => t.remove(), 9000);
	}

	return { secretReveal, show, hideAll, patchNotes, eventToast, renderLobby, playCine, result, startChapter, chapterOutro, quick, runJourney, saveToast };
}
