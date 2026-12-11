// 저장 데이터 순수 함수 (저장소는 외부에서 주입)
import { SKINS, WEAPONS, WEAPON_ORDER, DEFAULT_LOADOUT } from './weapons.js';
import { DAILY_MISSIONS, RULES } from './rules.js';
import { latestPatch } from './patchnotes.js';
import { SNOW, rollBoxSkin } from './snow.js';
import { journeyFromChapter } from './story.js';

// 게임 이름을 바꿔도 기존 저장 데이터가 유지되도록 키는 그대로 둔다
export const SAVE_KEY = 'rival-zero-save-v1';

const emptyDaily = date => ({ date, play: 0, kills: 0, headshots: 0, wins: 0, paid: [] });
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// 날짜가 바뀌었으면 일일 임무 진행도를 초기화
export function rollDaily(save, today = todayKey()) {
	return save.daily?.date === today ? save : { ...save, daily: emptyDaily(today) };
}

// 화면 표시용: 임무별 진행도/완료 여부
export function dailyStatus(save) {
	const d = save.daily ?? emptyDaily('');
	return DAILY_MISSIONS.map(m => ({ ...m, value: Math.min(m.goal, d[m.stat] ?? 0), done: (d[m.stat] ?? 0) >= m.goal }));
}

const freeWeapons = () => Object.values(WEAPONS).filter(w => w.price === 0).map(w => w.id);

export function defaultSave() {
	return { rp: 0, rankedPlayed: 0, tickets: 0, coins: 0, chapter: 0, story: 0, secretCase: false, backpack: [], weaponSkins: {}, skin: 'stock', ownedSkins: ['stock'], ownedWeapons: freeWeapons(), claimedEvents: [],
		stats: { matches: 0, wins: 0, kills: 0, deaths: 0, headshots: 0 },
		settings: { sens: 1.0, volume: 0.7, fov: 85, autoFire: false, keys: {}, sight: { shape: 'ring', color: '#ff2b2b', size: 1.0, thick: 1.0, alpha: 1.0, dot: true, glow: true, frame: '#0c0c10' }, crosshair: { color: '#ffffff', length: 9, thick: 2, gap: 6, dot: true, dotSize: 2, outline: true, alpha: 1, dynamic: true, hideTop: false } }, seenPatch: latestPatch(), seenIntro: false, loadout: { ...DEFAULT_LOADOUT }, daily: emptyDaily('') };
}

export function loadSave(storage) {
	try {
		const raw = storage?.getItem(SAVE_KEY);
		if (!raw) return defaultSave();
		const d = defaultSave();
		const s = JSON.parse(raw);
		return { ...d, ...s, rankedPlayed: s.rankedPlayed ?? (s.rp > 0 ? RULES.placementMatches : 0), ownedWeapons: [...new Set([...d.ownedWeapons, ...(s.ownedWeapons ?? [])])], claimedEvents: s.claimedEvents ?? [], backpack: s.backpack ?? [], weaponSkins: s.weaponSkins ?? {}, stats: { ...d.stats, ...s.stats }, settings: { ...d.settings, ...s.settings }, loadout: { ...d.loadout, ...s.loadout }, daily: { ...d.daily, ...s.daily } };
	} catch { return defaultSave(); }
}

export function writeSave(storage, save) {
	try { storage?.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 저장 실패는 무시 */ }
}

// 전투 없는 컷신 챕터를 끝까지 보면 다음 챕터가 열린다 (이미 깬 챕터를 다시 봐도 변화 없음)
export function clearChapter(save, index) {
	const s = JSON.parse(JSON.stringify(save));
	if (index === (s.story ?? 0)) s.story = index + 1;
	return s;
}

// 여정 진행: 지금 단계(save.journey)를 마쳤을 때만 다음 단계로(다시 보기는 진행에 영향 없음). 예전 저장은 챕터 번호에서 옮겨 온다.
export const journeyStep = save => save.journey ?? journeyFromChapter(save.story ?? 0);
export function advanceJourney(save, step) {
	const s = JSON.parse(JSON.stringify(save)), cur = journeyStep(s);
	s.journey = step === cur ? cur + 1 : cur; s.journeySavedAt = Date.now();
	return s;
}

export function applyResult(save, r, today = todayKey()) {
	const s = JSON.parse(JSON.stringify(rollDaily(save, today)));
	s.rp = Math.max(0, s.rp + r.rp);
	if (r.ranked) s.rankedPlayed = (s.rankedPlayed ?? 0) + 1;
	s.coins += r.coins; s.tickets = (s.tickets ?? 0) + (r.tickets ?? 0);
	s.stats.matches++;
	if (r.won) s.stats.wins++;
	s.stats.kills += r.kills; s.stats.deaths += r.deaths; s.stats.headshots += r.headshots;
	if (r.won && r.chapterIndex !== undefined && r.chapterIndex === (s.story ?? 0)) s.story = (s.story ?? 0) + 1;
	if (r.won && r.journeyStep !== undefined) { const cur = journeyStep(s); s.journey = r.journeyStep === cur ? cur + 1 : cur; s.journeySavedAt = Date.now(); }
	// 일일 임무 진행 + 새로 달성한 임무의 보상 지급
	s.daily.play++; s.daily.kills += r.kills; s.daily.headshots = (s.daily.headshots ?? 0) + r.headshots; if (r.won) s.daily.wins++;
	for (const m of dailyStatus(s)) if (m.done && !s.daily.paid.includes(m.id)) { s.daily.paid.push(m.id); s.coins += m.reward; }
	return s;
}

export function buySkin(save, id) {
	const skin = SKINS[id];
	if (!skin || skin.box || save.ownedSkins.includes(id) || save.coins < skin.price) return null;
	const s = JSON.parse(JSON.stringify(save));
	s.coins -= skin.price; s.ownedSkins.push(id); s.skin = id;
	return s;
}

export function equipSkin(save, id) {
	if (!save.ownedSkins.includes(id)) return null;
	return { ...save, skin: id };
}

// 무기는 코인으로 구매해 소유한다 (가격 0 = 기본 지급)
export const isUnlocked = (save, id) => !!WEAPONS[id] && (WEAPONS[id].price === 0 || !!save.ownedWeapons?.includes(id));

export function buyWeapon(save, id) {
	const w = WEAPONS[id];
	if (!w || isUnlocked(save, id) || save.coins < w.price) return null;
	const s = JSON.parse(JSON.stringify(save));
	s.coins -= w.price; s.ownedWeapons = [...(s.ownedWeapons ?? []), id];
	return s;
}

// 무기고에서 장착: 보유한 무기만, 같은 분류 슬롯을 교체한다
export function equipWeapon(save, id) {
	const w = WEAPONS[id];
	if (!w || !isUnlocked(save, id)) return null;
	return { ...save, loadout: { ...save.loadout, [w.category]: id } };
}

// 저장된 로드아웃 → 매치에서 쓸 무기 id 4개 (미보유 무기는 기본값으로 대체)
export function loadoutList(save) {
	return Object.keys(DEFAULT_LOADOUT).map(cat => {
		const id = save.loadout?.[cat];
		return id && WEAPONS[id]?.category === cat && isUnlocked(save, id) ? id : DEFAULT_LOADOUT[cat];
	});
}

// 선물 더미 속 특별한 선물: 계정당 1회, 배낭에 진저브레드 스킨 케이스가 들어온다.
export function openSecretCase(save) {
	if (save.secretCase) return null;
	const s = JSON.parse(JSON.stringify(save)); s.secretCase = true;
	s.backpack = [...(s.backpack ?? []), { id: 'case-gingerbread', type: 'case', skin: 'gingerbread' }];
	return { save: s, item: s.backpack.at(-1) };
}

// KS STUDIO 별 상점에서 산 스킨 케이스: 배낭에 겨울 스킨 케이스 하나가 들어온다(스킨은 상자 확률대로).
export function addSkinCase(save, rand = Math.random()) {
	const s = JSON.parse(JSON.stringify(save)), skin = rollBoxSkin([], rand).id;
	s.backpack = [...(s.backpack ?? []), { id: `case-ks-${Date.now().toString(36)}${Math.floor(rand * 1e4)}`, type: 'case', skin }];
	return { save: s, item: s.backpack.at(-1) };
}

// 배낭의 스킨 케이스 열기: 무기 하나가 랜덤으로 뽑히고 그 무기에 케이스의 스킨이 입혀진다(이미 입혀진 무기는 제외, 다 모았으면 티켓).
export function openBackpackCase(save, index, rand = Math.random()) {
	const it = save.backpack?.[index]; if (!it || it.type !== 'case') return null;
	const s = JSON.parse(JSON.stringify(save)); s.backpack.splice(index, 1);
	const pool = WEAPON_ORDER.filter(id => s.weaponSkins?.[id] !== it.skin), dup = pool.length === 0;
	if (dup) { s.tickets = (s.tickets ?? 0) + SNOW.secretCaseTickets; return { save: s, weaponId: WEAPON_ORDER[Math.floor(rand * WEAPON_ORDER.length)], skinId: it.skin, dup: true }; }
	const w = pool[Math.min(pool.length - 1, Math.floor(rand * pool.length))];
	s.weaponSkins = { ...(s.weaponSkins ?? {}), [w]: it.skin };
	return { save: s, weaponId: w, skinId: it.skin, dup: false };
}

// 스킨 상자 열기: 빨간 티켓 ticketsPerBox장 → 겨울 스킨 하나(랜덤, 가진 것 제외). → { save, skinId, dup } | null
export function openSkinBox(save, rand = Math.random()) {
	if ((save.tickets ?? 0) < SNOW.ticketsPerBox) return null;
	const s = JSON.parse(JSON.stringify(save)), r = rollBoxSkin(s.ownedSkins, rand);
	s.tickets -= SNOW.ticketsPerBox;
	if (r.dup) s.tickets += SNOW.dupRefund; else { s.ownedSkins.push(r.id); }
	return { save: s, skinId: r.id, dup: r.dup };
}
