// 눈싸움(WINTER 이벤트) 규칙: 눈덩이로 상대(AI 봇 또는 방 코드로 만난 사람)를 쓰러트린다. 이기면 빨간 티켓 → 5장으로 스킨 상자.
import { SKINS } from './weapons.js';
import { UPCOMING } from './events.js';

export const SNOW = {
	ticketsPerBox: 5,    // 스킨 상자 1개 가격(빨간 티켓)
	winTickets: 1,       // 한 판 이기면 받는 티켓
	winCoins: 15, loseCoins: 5,
	secretCaseTickets: 5, // 히든 케이스에서 모든 스킨을 이미 가졌을 때 대신 받는 티켓
	dupRefund: 2,        // 이미 가진 스킨이 나오면 돌려받는 티켓 (모든 스킨을 모은 뒤에만 중복이 나온다)
	botDifficulty: 1.5,  // 눈싸움 봇 난이도(1~8) — 쉽게
	botHp: 140,          // 눈덩이 몇 방이면 쓰러진다
};
export const SNOW_MAPS = [
	{ id: 'sled', name: '썰매장', desc: '가운데 언덕과 눈벽 요새, 소나무 숲' },
	{ id: 'ski', name: '스키장', desc: '스키 롯지와 리프트 기둥, 눈 둔덕' },
];

// 눈싸움은 WINTER EVENT 오픈 시각 이후에 열린다 (개발용: 주소에 ?winter 를 붙이면 미리 열림)
export const winterOpenAt = () => Date.parse(UPCOMING.find(u => u.id === 'winter-2026').at);
export const snowOpen = (nowMs = Date.now(), force = false) => force || nowMs >= winterOpenAt();

export const snowReward = won => ({ coins: won ? SNOW.winCoins : SNOW.loseCoins, tickets: won ? SNOW.winTickets : 0, rp: 0 });

// 스킨 상자: 상자 전용 스킨 중 아직 없는 것에서 가중치로 뽑는다. rand ∈ [0,1)
export const boxSkins = () => Object.values(SKINS).filter(s => s.box);
export function rollBoxSkin(owned, rand = Math.random()) {
	const all = boxSkins(), pool = all.filter(s => !owned.includes(s.id)), dup = pool.length === 0, list = dup ? all : pool;
	let r = rand * list.reduce((a, s) => a + s.weight, 0);
	for (const s of list) { r -= s.weight; if (r < 0) return { id: s.id, dup }; }
	return { id: list[list.length - 1].id, dup };
}
