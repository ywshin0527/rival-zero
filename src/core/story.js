// 메인 스토리: 아빠를 찾는 이야기. 챕터 1~7(전투 없는 회상·연구소·집 컷신 포함)이 모두 열려 있다. (순수 데이터 + 컷신 샷 계획)
// 챕터 하나 = 도입 컷신 → (선택지) → 전투 → 마무리 컷신. 전투에서 지면 컷신 없이 이길 때까지 다시 한다.

export const CAST = {
	나: { id: 'me', tag: '주인공' },
	친구: { id: 'friend', tag: '단짝 친구' },
	보안요원: { id: 'guard', tag: '산 입구 보안요원' },
	괴물: { id: 'monster', tag: '동굴의 중간보스', scale: 5.5 },
	아빠: { id: 'dad', tag: '행방불명된 아빠' },
	엄마: { id: 'mom', tag: '엄마' },
	로봇: { id: 'robot', tag: '연구소의 주인', scale: 1.35 },
};
export const NARRATOR_NAMES = ['SYSTEM', '내레이션'];

export const CHAPTERS = [
	{ id: 'c1', title: '아빠의 행방불명', sub: '카타나 연습 대전', color: 0x7ad8ff,
		scene: { mapId: 'foundry', mood: 'dawn', cast: ['친구'] },
		// 왜 아빠가 그리운지: 이야기 맨 앞의 추억 장면(주인공 혼자, 해 질 녘)
		memory: [
			{ who: '내레이션', text: "어릴 적, 아빠는 주말마다 나를 데리고 뒷산에 올랐다. 내 손을 꼭 잡고, 내가 지치면 업어 주면서." },
			{ who: '내레이션', text: "산꼭대기에 오르면 아빠는 늘 같은 말을 했다. \"높은 곳에 서면, 지켜야 할 것들이 다 보인단다.\"" },
			{ who: '내레이션', text: "카타나를 쥐는 법도, 넘어져도 다시 일어나는 법도 전부 아빠가 가르쳐 줬다. 내가 이기면 아빠는 나보다 더 크게 웃었다." },
			{ who: '내레이션', text: "전쟁터로 떠나던 날 새벽, 아빠는 내 머리를 쓰다듬으며 약속했다. \"금방 돌아올게. 그때까지 네가 우리 집을 지켜 줘.\"" },
			{ who: '내레이션', text: "그게 아빠의 마지막 목소리였다. 아빠가 깎아 준 낡은 목검은 아직도 내 방 벽에 걸려 있다." },
			{ who: '나', text: "아빠… 보고 싶어요. 금방 온다고 약속했잖아요." },
			{ who: '나', text: "기다리기만 하진 않을 거예요. 내가 찾으러 갈게요." },
		],
		intro: [
			{ who: '내레이션', text: "우리 아빠는 군인이다. 그런데 이번에 일어난 전쟁 이후, 아빠는 행방불명이 됐다." },
			{ who: '나', text: "아빠는 꼭 살아 계실 거야. 그때까지 나도 강해져야 해." },
			{ who: '내레이션', text: "나는 아빠처럼 군인이 되기 위해 열심히 연습했다. 내 친구도 나와 같이 연습하고 있다." },
			{ who: '내레이션', text: "친구는 어릴 적 사고로 오른팔을 잃고 로봇팔을 달았다. 그래도 그 팔로 휘두르는 카타나는 누구보다 빨랐다." },
			{ who: '친구', text: "오늘도 일찍 나왔네! 오늘은 뭘로 연습할까?", act: '친구:wave' },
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
			{ who: '나', text: "이 사진… 우리 아빠야! 틀림없어!", act: '나:point' },
			{ who: '친구', text: "기사에는 산 쪽이라고 나와 있어. 같이 가자!", act: '친구:come' },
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
			{ who: '친구', text: "…나 아니야. 나 지금 아무것도 안 먹고 있는데?", act: '친구:shrug' },
			{ who: '내레이션', text: "뒤를 돌아보니, 거대한 괴물이 우리를 내려다보고 있었다." },
			{ who: '나', text: "도, 도망… 아니, 싸워야 해! 총을 들어! Q를 눌러 대시로 피할 수 있어!", act: '나:back' },
		],
		fight: { mapId: 'cave', equip: 'vx7', toWin: 1, botToWin: 2, label: '괴물', counter: true, versus: '중간보스', ally: true, dash: true, playerSpawn: 'south', rule: '붉은 원에 주먹·고드름이 떨어져요! Q(모바일 DASH)로 피하세요', infiniteAmmo: true,
			foe: { name: '괴물', cast: 'monster', weapon: 'smash', difficulty: 4, hp: 3500, scale: 5.5, color: 0x5a4a48, moveMult: 0.8, post: { x: 0, z: -10 },
				// 느린 펀치: windup초 동안 주먹을 젖히며 조준점(붉은 원)이 나를 follow m/s로 따라오다가 마지막 lock초에 고정 → 대시로 빠져나가야 한다
				// 주먹: 붉은 원으로 주먹이 날아온다(fly초). 땅 찍기(slam): 쾅 찍으면 천장에서 고드름(icicles)이 붉은 원 자리로 떨어진다(fall초 뒤)
				punch: { windup: 1.3, lock: 0.3, follow: 12, radius: 4.8, reach: 24, fly: 0.3, trigger: 30, cd: 1.6 },
				slam: { windup: 0.9, icicles: 12, radius: 2.6, spread: 11, fall: 1.0, dmg: 60, cd: 1.6 } } },
		outro: [
			{ who: '내레이션', text: "괴물은 우리 총에도 좀처럼 끄떡하지 않았다. 피가 우리보다 훨씬 많았고, 무기는 없지만 몸 자체가 엄청나게 컸다." },
			{ who: '친구', text: "멈추지 마! 계속 쏴!!!", act: '친구:point' },
			{ who: '내레이션', text: "총알이 쏟아지자, 마침내 괴물이 쿵 소리를 내며 쓰러졌다." },
			{ who: '나', text: "…해냈어. 아빠, 조금만 더 기다려요." },
		] },
	// 챕터 4는 전투 없는 컷신 챕터(fight 없음): 끝까지 보면 클리어. act = '누가:동작' (robot 로봇팔이 부서짐 / aim 나를 겨눔(조종당함) / shoot 총격 / bleed 피 / fall 쓰러짐)
	{ id: 'c4', title: '다 잃은 나', sub: '무너진 마음', color: 0x9a8aff,
		scene: { mapId: 'cave', mood: 'night', cast: ['친구', '괴물'], hold: { 나: 'rifle' } },
		intro: [
			{ who: '내레이션', text: "쓰러진 줄 알았던 괴물이 마지막 힘을 짜내 거대한 주먹을 치켜들었다." },
			{ who: '나', text: "…안 돼! 피해!" },
			{ who: '내레이션', text: "그때 친구가 내 앞으로 뛰어들어, 로봇팔로 그 주먹을 막아 냈다." },
			{ who: '내레이션', text: "우직— 친구의 로봇팔이 부서지며 끊어진 전선에서 불꽃이 튀었다.", act: '친구:robot' },
			{ who: '내레이션', text: "쓰러지던 괴물의 눈이 붉게 번뜩였다. 그 붉은 빛이 끊어진 전선을 타고 친구의 몸속으로 스며들었다.", act: '괴물:fall' },
			{ who: '친구', text: "…으윽… 머릿속에… 뭔가가… 들어와…" },
			{ who: '내레이션', text: "친구의 눈빛이 변했다. 친구는 떨리는 손으로 총을 들어 나를 겨눴다.", act: '친구:aim' },
			{ who: '친구', text: "도망… 쳐…! 몸이… 내 말을… 안 들어…!" },
			{ who: '나', text: "정신 차려! 나야! 우리 같이 아빠 찾으러 가기로 했잖아!", act: '나:come' },
			{ who: '내레이션', text: "친구의 손가락이 방아쇠에 걸리는 순간, 나는 반사적으로 먼저 총을 쏘고 말았다.", act: '나:shoot' },
			{ who: '내레이션', text: "총알은 친구의 심장에 정확히 맞았다. 친구는 가슴을 움켜쥐었고, 손가락 사이로 붉은 피가 번져 나왔다.", act: '친구:bleed' },
			{ who: '내레이션', text: "친구의 눈에서 붉은 빛이 스르르 빠져나갔다. 원래의 친구 눈빛이었다." },
			{ who: '친구', text: "…고마워… 멈춰 줘서… 너를… 쏘고 싶지… 않았어…" },
			{ who: '내레이션', text: "친구는 비틀거리다 무릎이 꺾이며 쓰러졌다. 바닥에 피가 천천히 번져 갔다. 그리고 다시는 움직이지 않았다.", act: '친구:fall' },
			{ who: '나', text: "아… 아아… 내가… 내가 무슨 짓을…" },
			{ who: '내레이션', text: "아빠도, 하나뿐인 친구도. 나는 모든 것을 잃었다. 깊은 절망감이 나를 덮쳤다." },
		] },
	// 챕터 5: 과거 회상(전투 없음). 친구와 함께 군인을 꿈꾸던 때.
	{ id: 'c5', title: '지켜보던 날들', sub: '과거 회상', color: 0xffc27a,
		scene: { mapId: 'foundry', mood: 'dusk', cast: ['친구'] },
		intro: [
			{ who: '내레이션', text: "…그날들이 떠올랐다. 우리가 함께였던 시절." },
			{ who: '나', text: "나는 너와 같이 군인이 되고 싶었어. 언젠가 총을 쥐고, 놈들을… 아빠와 같이 쓰러뜨리고 싶었어." },
			{ who: '친구', text: "좋아! 그럼 우리, 같이 훈련하자!", act: '친구:come' },
			{ who: '내레이션', text: "하지만 나는 보았다. 친구의 팔을. 그 팔이 로봇 팔이라는 것을 나는 이미 알고 있었다." },
			{ who: '나', text: "(그래도 상관없었어. 넌 내 가장 소중한 친구였으니까.)" },
			{ who: '내레이션', text: "우리는 매일 훈련하고, 놀고, 수업을 듣고, 밤에는 게임을 했다." },
			{ who: '친구', text: "내일도 같이 하는 거다? 약속!", act: '친구:wave' },
			{ who: '나', text: "…응, 약속." },
		] },
	// 챕터 6: 산 위 연구소(전투 없는 컷신). 로봇 팔들, 실험 당하는 아빠, 총격, 출혈, 로봇 사나이.
	{ id: 'c6', title: '산 위의 연구소', sub: '세상은 평등해', color: 0xc050ff,
		scene: { mapId: 'lab', mood: 'night', cast: ['아빠', '로봇'], hold: { 나: 'rifle' } },
		intro: [
			{ who: '내레이션', text: "산 위를 올라가던 나는 거대한 연구소를 발견했다. 나는 조심스럽게 안으로 들어갔다." },
			{ who: '내레이션', text: "유리 진열장 안에는 내가 아는 것들이 줄지어 있었다. 로봇 팔! 친구의 팔과 똑같은 팔들이었다." },
			{ who: '나', text: "이게 다… 뭐야? 설마 친구의 팔도 여기서…" },
			{ who: '내레이션', text: "그때, 낯익은 얼굴이 눈에 들어왔다. 아빠였다. 아빠는 실험대 위에서 실험을 당하고 있었다." },
			{ who: '나', text: "아빠! 아빠!! 제가 왔어요!", act: '나:run' },
			{ who: '내레이션', text: "탕! 어디선가 총알이 날아왔다. 나는 피하지 못하고 맞고 말았다.", act: '나:bleed' },
			{ who: '내레이션', text: "팔이 출혈 상태였다. 이대로면 얼마 버티지 못한다. 1분 안에 이 일을 끝내야 한다." },
			{ who: '내레이션', text: "그때 온몸이 로봇으로 된 사내가 어둠 속에서 걸어 나왔다." },
			{ who: '로봇', text: "세상은 평등해. 모두가 똑같이 되어야 해." },
			{ who: '로봇', text: "너도 로봇 팔이 되자!", act: '로봇:come' },
			{ who: '나', text: "…웃기지 마. 아빠를 돌려줘!" },
		] },
	// 챕터 7: 마지막 전투 (1) 로봇 보스 체력 5000 / 내 체력 500. 몸의 미사일이 떨어진다.
	{ id: 'c7', title: '마지막 전투', sub: '로봇이 된 세상', color: 0xff4a4a,
		scene: { mapId: 'lab', mood: 'night', cast: ['로봇', '아빠'], hold: { 나: 'rifle' } },
		intro: [
			{ who: '내레이션', text: "로봇 사내는 자신의 몸에 장착된 미사일들을 열었다." },
			{ who: '로봇', text: "저항해 봐라. 어차피 모두 같은 쇳덩이가 된다!" },
			{ who: '나', text: "(체력은 500… 출혈은 멈추지 않아. 미사일이 떨어질 자리를 봐!)" },
		],
		fight: { mapId: 'lab', equip: 'vx7', toWin: 1, botToWin: 1, label: '로봇', versus: '마지막 전투', dash: true, playerSpawn: 'south', playerHp: 800, roundTime: 300, bleed: 0.5, rule: '체력 800, 출혈 중! 붉은 원은 미사일이 떨어질 자리 — Q로 피하세요',
			foe: { name: '로봇', cast: 'robot', weapon: 'vx7', difficulty: 5, hp: 2000, scale: 1.35, color: 0x8a929c, moveMult: 0.7,
				volley: { every: 12, count: 3, radius: 3.2, spread: 12, fall: 2.6, dmg: 35 } } },
		outro: [
			{ who: '로봇', text: "흐앗! 너도 로봇이 되어라!!", act: '로봇:shoot' },
			{ who: '내레이션', text: "쾅! 누군가 튀어나와 내 앞을 막아섰다. 아빠였다." },
			{ who: '아빠', text: "…내 아들은… 건드리지… 마라…", act: '아빠:bleed' },
			{ who: '내레이션', text: "아빠는 내 눈앞에서 쓰러졌다.", act: '아빠:fall' },
			{ who: '나', text: "아…아아아… 아빠아아!!" },
			{ who: '내레이션', text: "나는 이성을 잃고 그에게 돌진했다. 자신의 무기로 싸우자. 끝을 내야 한다." },
		] },
	// 챕터 7-2: 마지막 전투 (2) 분노. 내 무기(장착한 무기)로 싸운다.
	{ id: 'c7b', title: '마지막 전투', sub: '분노', color: 0xff2a2a,
		scene: { mapId: 'lab', mood: 'night', cast: ['로봇'], hold: { 나: 'rifle' } },
		intro: [
			{ who: '나', text: "내 무기로… 널 쓰러뜨리겠어!" },
		],
		fight: { mapId: 'lab', toWin: 1, botToWin: 1, label: '로봇', versus: '마지막 전투', dash: true, playerSpawn: 'south', playerHp: 800, roundTime: 240, rule: '장착한 내 무기로 싸운다 — 체력 800, 붉은 원 조심!',
			foe: { name: '로봇', cast: 'robot', weapon: 'vx7', difficulty: 6, hp: 1200, scale: 1.35, color: 0x8a929c, moveMult: 0.7,
				volley: { every: 11, count: 3, radius: 3.2, spread: 12, fall: 2.4, dmg: 40 } } },
		outro: [
			{ who: '나', text: "…이겼다. 이겼어… 아빠." },
			{ who: '내레이션', text: "로봇은 쇳소리를 내며 무너졌다. 그리고 나도, 툭— 쓰러졌다." },
		] },
	// 챕터 7-3: 집(전투 없음). 깨어나 보니 집, 엄마가 곁에 있다.
	{ id: 'c7c', title: '집으로', sub: '더 강해지기로', color: 0xffd9a0,
		scene: { mapId: 'foundry', mood: 'dawn', cast: ['엄마'] },
		intro: [
			{ who: '내레이션', text: "정신을 차려 보니 집이었다. 낯익은 천장, 낯익은 냄새. 곁에는 엄마가 있었다." },
			{ who: '엄마', text: "…깼구나. 얼마나 걱정했는데.", act: '엄마:come' },
			{ who: '나', text: "엄마… 아빠는… 친구는…" },
			{ who: '엄마', text: "…그만 말해도 돼. 지금은 쉬렴." },
			{ who: '내레이션', text: "나는 천장을 올려다보며 다짐했다." },
			{ who: '나', text: "나는 알았다. 더 강해지기로. 다시는 아무도 잃지 않도록." },
		] },
];
// ---- 이어지는 여정(챕터 선택 대신): 단계를 차례로 진행하고, 단계를 마칠 때마다 자동 저장 + 진행률(%) ----
// kind: cine(컷신) / fight(전투, pre 컷신 → 전투 → 이기면 outro) / explore(맵을 직접 걸어서 목표 지점까지)
// explore.from/to: { t, off } 산길 위치 또는 { cave: true } 동굴 입구. w = 진행률 가중치. 이어질 이야기(준비 중)는 JOURNEY_PLANNED.
export const JOURNEY = [
	{ id: 'memory', kind: 'cine', ch: 0, lines: 'memory', title: '아빠와의 추억', scene: { mapId: 'foundry', mood: 'dusk', cast: [] }, w: 3 },
	{ id: 'duel', kind: 'fight', ch: 0, pre: ['intro', 'choice'], title: '친구와 카타나 연습', w: 10 },
	{ id: 'news', kind: 'cine', ch: 1, lines: 'intro', title: '신문 기사', w: 2 },
	{ id: 'climb1', kind: 'explore', mapId: 'mountain', from: { t: 0.004, off: 0 }, to: { t: 0.036, off: 0 }, title: '산 입구로', goal: '산길을 따라 올라가세요', w: 5 },
	{ id: 'guards', kind: 'fight', ch: 1, pre: ['before'], title: '산 입구의 보안요원', w: 10 },
	{ id: 'climb2', kind: 'explore', mapId: 'mountain', from: { t: 0.4, off: 0 }, to: { cave: true }, title: '산길을 올라 동굴로', goal: '산길을 올라 동굴을 찾으세요', w: 12 },
	{ id: 'cave', kind: 'fight', ch: 2, pre: ['intro'], title: '동굴의 괴물', w: 12 },
	{ id: 'loss', kind: 'cine', ch: 3, lines: 'intro', title: '다 잃은 나', w: 6 },
	{ id: 'recall', kind: 'cine', ch: 4, lines: 'intro', title: '과거 회상', w: 5 },
	{ id: 'climb3', kind: 'explore', mapId: 'mountain', from: { t: 0.62, off: 0 }, alone: true, to: { t: 0.95, off: 0 }, title: '산 정상으로', goal: '산 위의 연구소를 찾으세요', w: 8 },
	{ id: 'lab', kind: 'cine', ch: 5, lines: 'intro', title: '산 위의 연구소', w: 6 },
	{ id: 'final1', kind: 'fight', ch: 6, pre: ['intro'], title: '마지막 전투 — 로봇', w: 14 },
	{ id: 'final2', kind: 'fight', ch: 7, pre: ['intro'], title: '마지막 전투 — 분노', w: 10 },
	{ id: 'home', kind: 'cine', ch: 8, lines: 'intro', title: '집으로', w: 4 },
];
export const JOURNEY_PLANNED = 0; // 아직 만들지 않은 뒷이야기의 몫(진행률 계산용)
// 진행률: 마친 단계 가중치 / (전체 + 준비 중) → 0~100 정수
export function journeyPercent(done) {
	const all = JOURNEY.reduce((a, s) => a + s.w, 0) + JOURNEY_PLANNED, got = JOURNEY.slice(0, Math.max(0, Math.min(done, JOURNEY.length))).reduce((a, s) => a + s.w, 0);
	return Math.round(got / all * 100);
}
// 예전 저장(챕터 번호 story)을 여정 단계로: 챕터 n을 깼으면 그 챕터 다음 단계부터
export function journeyFromChapter(story = 0) { return [0, 2, 5, 7, 8][Math.max(0, Math.min(4, story))]; }

// 아직 열리지 않은 챕터 (제목은 이야기가 정해지면 채운다)
export const COMING_CHAPTERS = 0;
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
