// 메인 스토리: 아빠를 찾는 이야기. 챕터 7개 중 1~2가 열려 있고 나머지는 준비 중. (순수 데이터 + 컷신 샷 계획)
// 챕터 하나 = 도입 컷신 → (선택지) → 전투 → 마무리 컷신. 전투에서 지면 컷신 없이 이길 때까지 다시 한다.

export const CAST = {
	나: { id: 'me', tag: '주인공' },
	친구: { id: 'friend', tag: '단짝 친구' },
	보안요원: { id: 'guard', tag: '산 입구 보안요원' },
	괴물: { id: 'monster', tag: '동굴의 중간보스', scale: 5.5 },
};
export const NARRATOR_NAMES = ['SYSTEM', '내레이션'];

export const CHAPTERS = [
	{ id: 'c1', title: '아빠의 행방불명', sub: '카타나 연습 대전', color: 0x7ad8ff,
		scene: { mapId: 'foundry', mood: 'dawn', cast: ['친구'] },
		intro: [
			{ who: '내레이션', text: "우리 아빠는 군인이다. 그런데 이번에 일어난 전쟁 이후, 아빠는 행방불명이 됐다." },
			{ who: '나', text: "아빠는 꼭 살아 계실 거야. 그때까지 나도 강해져야 해." },
			{ who: '내레이션', text: "나는 아빠처럼 군인이 되기 위해 열심히 연습했다. 내 친구도 나와 같이 연습하고 있다." },
			{ who: '친구', text: "오늘도 일찍 나왔네! 오늘은 뭘로 연습할까?" },
			{ who: '나', text: "오늘은… 카타나로 연습하기로 했잖아." },
			{ who: '친구', text: "맞다, 카타나! 그럼 한판 붙어 볼래? 먼저 세 판 이기는 쪽이 승리야." },
		],
		// 카타나 대전 수락/거절: 거절하면 친구가 다시 졸라서, 수락할 때까지 같은 질문이 반복된다
		choice: { prompt: '친구가 카타나 대전을 신청했다.', accept: '수락한다', refuse: '거절한다',
			refused: [{ who: '친구', text: "에이, 그러지 말고~ 한 번만! 진짜 딱 세 판만 하자!" }],
			accepted: [{ who: '나', text: "좋아, 해 보자!" }, { who: '친구', text: "그래야지! 봐주기 없기다!" }] },
		fight: { mapId: 'foundry', equip: 'katana', only: 'katana', rule: '오늘은 카타나만 사용한다', toWin: 3, botToWin: 3, label: '친구',
			// 챕터가 갈수록 어려워진다: 1장 카타나 대전은 쉽게(난이도 1, 느리게 벤다), 2장 보안요원은 보통, 3장 괴물(중간보스)은 더 어렵게(최종 보스는 그보다 위).
			foe: { name: '친구', cast: 'friend', weapon: 'katana', difficulty: 1, meleeCd: 2.6, hp: 200, color: 0x5a8fd8 } },
		outro: [
			{ who: '친구', text: "큭… 많이 늘었네." },
			{ who: '나', text: "아빠가 가르쳐 준 대로 했을 뿐이야." },
			{ who: '내레이션', text: "연습이 끝난 뒤에도 아빠 생각은 사라지지 않았다." },
		] },
	{ id: 'c2', title: '아빠를 찾으러', sub: '산 입구의 보안요원', color: 0x6aff9a,
		scene: { mapId: 'mountain', mood: 'dawn', cast: ['친구'] },
		intro: [
			{ who: '내레이션', text: "어느 날 신문이 나왔다. 군인 '???'가 나타났다는 기사였다." },
			{ who: '나', text: "이 사진… 우리 아빠야! 틀림없어!" },
			{ who: '친구', text: "기사에는 산 쪽이라고 나와 있어. 같이 가자!" },
			{ who: '내레이션', text: "우리는 짐을 싸고 길을 나섰다." },
		],
		before: [
			{ who: '내레이션', text: "산에 잠입하려고 하자, 카타나를 든 보안요원들이 길을 막았다." },
			{ who: '보안요원', text: "여기는 출입 금지 구역이다! 돌아가라!" },
			{ who: '친구', text: "인원은 다섯 명… 우리는 둘이야." },
			{ who: '나', text: "그래도 아빠를 찾아야 해. 돌격소총을 들어!" },
		],
		// 산 입구 산길(core/mountain.js)을 막은 보안요원 5명: 길을 막는 3명(카타나)과 산비탈 위(길보다 높은 곳)에서 쏘는 사수 2명(돌격소총)이 동시에 싸운다.
		// post { t: 산길 위치 0~1, off: 길 중심에서 산 안쪽(+)·바깥(−) m }. 친구가 곁에서 같이 싸운다.
		fight: { mapId: 'mountain', equip: 'vx7', toWin: 1, botToWin: 2, label: '보안요원', counter: true, versus: '2 : 5', ally: true, playerSpawn: 'south', rule: '산을 막은 보안요원 5명을 쓰러트려라',
			foe: { name: '보안요원', cast: 'guard', weapon: 'katana', difficulty: 3, hp: 200, color: 0x2a2f38, post: { t: 0.05, off: -2 } },
			squad: [
				{ name: '보안요원', cast: 'guard', weapon: 'katana', difficulty: 3, hp: 200, post: { t: 0.047, off: 2 } },
				{ name: '보안요원', cast: 'guard', weapon: 'katana', difficulty: 3, hp: 200, post: { t: 0.056, off: 0 } },
				{ name: '보안요원', cast: 'guard', weapon: 'vx7', difficulty: 3, hp: 200, stationary: true, high: true, post: { t: 0.075, off: 1.5, bridge: true } }, // 산길 위 나무 다리 위
				{ name: '보안요원', cast: 'guard', weapon: 'vx7', difficulty: 3, hp: 200, stationary: true, high: true, post: { t: 0.075, off: -6, bridge: true } },
			] },
		outro: [
			{ who: '내레이션', text: "보안요원들이 모두 쓰러졌다. 마지막 한 명이 숨을 몰아쉬며 입을 열었다." },
			{ who: '보안요원', text: "너희 아빠는… 아마 저 꼭대기에… 큭!" },
			{ who: '내레이션', text: "과다출혈로 보안요원은 더 이상의 정보를 말하지 못했다." },
			{ who: '친구', text: "꼭대기… 저 산 위래!" },
			{ who: '나', text: "아빠, 조금만 기다려 주세요. 제가 갈게요." },
		] },
	{ id: 'c3', title: '동굴 안', sub: '동굴의 괴물', color: 0xff9a4a,
		scene: { mapId: 'cave', mood: 'night', cast: ['친구', '괴물'] },
		intro: [
			{ who: '내레이션', text: "산길을 오르다 동굴을 발견했다. 우리는 한숨 자려고 누웠다." },
			{ who: '내레이션', text: "그때 뒤에서 소리가 들렸다. 나는 친구가 과자를 먹고 있는 줄 알았다." },
			{ who: '친구', text: "…나 아니야. 나 지금 아무것도 안 먹고 있는데?" },
			{ who: '내레이션', text: "뒤를 돌아보니, 거대한 괴물이 우리를 내려다보고 있었다." },
			{ who: '나', text: "도, 도망… 아니, 싸워야 해! 총을 들어! Q를 눌러 대시로 피할 수 있어!" },
		],
		fight: { mapId: 'cave', equip: 'vx7', toWin: 1, botToWin: 2, label: '괴물', counter: true, versus: '중간보스', ally: true, dash: true, playerSpawn: 'south', rule: '붉은 원에 주먹·고드름이 떨어져요! Q(모바일 DASH)로 피하세요', infiniteAmmo: true,
			foe: { name: '괴물', cast: 'monster', weapon: 'smash', difficulty: 4, hp: 2500, scale: 5.5, color: 0x5a4a48, moveMult: 0.5, post: { x: 0, z: -10 },
				// 느린 펀치: windup초 동안 주먹을 젖히며 조준점(붉은 원)이 나를 follow m/s로 따라오다가 마지막 lock초에 고정 → 대시로 빠져나가야 한다
				// 주먹: 붉은 원으로 주먹이 날아온다(fly초). 땅 찍기(slam): 쾅 찍으면 천장에서 고드름(icicles)이 붉은 원 자리로 떨어진다(fall초 뒤)
				punch: { windup: 1.8, lock: 0.45, follow: 9, radius: 4.2, reach: 22, fly: 0.35, trigger: 26 },
				slam: { windup: 1.2, icicles: 7, radius: 2.4, spread: 9, fall: 1.2, dmg: 45 } } },
		outro: [
			{ who: '내레이션', text: "괴물은 우리 총에도 좀처럼 끄떡하지 않았다. 피가 우리보다 훨씬 많았고, 무기는 없지만 몸 자체가 엄청나게 컸다." },
			{ who: '친구', text: "멈추지 마! 계속 쏴!!!" },
			{ who: '내레이션', text: "총알이 쏟아지자, 마침내 괴물이 쿵 소리를 내며 쓰러졌다." },
			{ who: '나', text: "…해냈어. 아빠, 조금만 더 기다려요." },
		] },
	// 챕터 4는 전투 없는 컷신 챕터(fight 없음): 끝까지 보면 클리어. act = '누가:동작' (robot 팔이 부서져 기계가 드러남 / shoot 총격 / fall 쓰러짐)
	{ id: 'c4', title: '다 잃은 나', sub: '무너진 마음', color: 0x9a8aff,
		scene: { mapId: 'cave', mood: 'night', cast: ['친구', '괴물'], hold: { 나: 'rifle' } },
		intro: [
			{ who: '내레이션', text: "쓰러진 줄 알았던 괴물이 마지막 힘을 짜내 거대한 주먹을 치켜들었다." },
			{ who: '나', text: "…안 돼! 피해!" },
			{ who: '내레이션', text: "괴물은 마지막 공격을 날렸다. 그때 친구가 내 앞으로 뛰어들어, 팔로 그 주먹을 막아 냈다." },
			{ who: '내레이션', text: "우직— 친구의 팔이 부서졌다.", act: '친구:robot' },
			{ who: '내레이션', text: "부서진 팔 속에서는 피도 뼈도 아닌, 금속과 끊어진 전선이 불꽃을 튀겼다. 친구의 팔은 로봇이었다.", act: '괴물:fall' },
			{ who: '나', text: "너… 그 팔… 뭐야? 너, 사람이 아니었어…?" },
			{ who: '내레이션', text: "나는 너무 놀란 나머지, 반사적으로 총을 쏘고 말았다.", act: '나:shoot' },
			{ who: '내레이션', text: "총알은 친구의 심장에 정확히 맞았다." },
			{ who: '친구', text: "…놀라게 해서… 미안해." },
			{ who: '내레이션', text: "친구는 그대로 쓰러졌다. 그리고 다시는 움직이지 않았다.", act: '친구:fall' },
			{ who: '나', text: "아… 아아… 내가… 내가 무슨 짓을…" },
			{ who: '내레이션', text: "아빠도, 하나뿐인 친구도. 나는 모든 것을 잃었다. 깊은 절망감이 나를 덮쳤다." },
		] },
];
// 아직 열리지 않은 챕터 (제목은 이야기가 정해지면 채운다)
export const COMING_CHAPTERS = 3;
export const TOTAL_CHAPTERS = CHAPTERS.length + COMING_CHAPTERS;

// ---- 컷신 연출 (순수 함수: 테스트 대상) ----
// 대사마다 카메라 샷을 고른다: 등장인물 대사는 그 사람 얼굴(클로즈업, 가끔 미디엄), 해설은 전경·크레인·로우앵글.
export function planShots(lines, present) {
	const out = []; let narr = 0, run = 0;
	lines.forEach((l, i) => {
		let s;
		if (NARRATOR_NAMES.includes(l.who) || !present.includes(l.who)) { s = i === 0 ? 'establish' : ['crane', 'wide', 'low'][narr++ % 3]; run = 0; }
		else { run++; s = (run % 3 === 0 ? 'med:' : 'cu:') + l.who; }
		if (out[i - 1] === s) s = s.startsWith('cu:') ? 'med:' + l.who : 'wide';
		out.push(s);
	});
	return out;
}

// 자막이 다 나온 뒤 자동으로 넘어가기까지 걸리는 시간(초)
export const lineDuration = text => Math.max(3.2, text.length * 0.075 + 1.4);
