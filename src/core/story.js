// 스토리: 2087년 뉴 메리디안. 분쟁을 결투로 대신하는 '듀얼 서킷'.
export const PROLOGUE = [
	{ who: 'SYSTEM', text: '2087. 뉴 메리디안. 전쟁은 사라졌다. 대신 모든 갈등은 아레나에서 결투로 결판난다.' },
	{ who: 'SYSTEM', text: '그 이름은 듀얼 서킷. 이기면 계약이 오르고, 지면 도시가 값을 치른다.' },
	{ who: 'WREN', text: '들려요, 나인? 당신은 서킷 최하위 등록자. 등급 9. 아무도 당신의 이름을 모르죠.' },
	{ who: 'WREN', text: '그런데 이상해요. 최근 열 번의 결투, 이긴 쪽이 전부 사전에 정해져 있었어요. 누군가 서킷을 조작하고 있어요.' },
	{ who: 'WREN', text: '정상까지 올라가요. 챔피언 ZERO를 만날 때까지. 진실은 거기 있어요.' },
];

export const CHAPTERS = [
	{ id: 'ch1', title: '자격 시험', rival: 'TALLY', map: 'foundry', weapon: 'pivot', difficulty: 1, color: 0x9aa0a6,
		intro: [{ who: 'WREN', text: '첫 상대는 TALLY. 권총 하나로 서킷을 버틴 베테랑이에요. 워밍업이죠.' }],
		outro: [{ who: 'TALLY', text: '…빠르군. 하지만 조심해. 위로 갈수록 이상한 일이 많아져.' }] },
	{ id: 'ch2', title: '철의 손', rival: 'KESSLER', map: 'foundry', weapon: 'breaker', difficulty: 2, hp: 240, color: 0xc4722e,
		intro: [{ who: 'WREN', text: 'KESSLER, 별명은 철의 손. 가까이 가면 끝이에요. 거리를 유지해요.' }],
		outro: [{ who: 'KESSLER', text: '내 결투는 사흘 전에 이미 졌다고 통보받았어. 하지만 난 포기하지 않았다.' }] },
	{ id: 'ch3', title: '유리 저격수', rival: 'VOSS', map: 'skyline', weapon: 'longshot', difficulty: 3, hp: 300, color: 0x6ec6ff,
		intro: [{ who: 'WREN', text: 'MIRA VOSS, 별명 글라스. 한 방이면 끝나는 저격수예요. 엄폐물을 쓰세요.' }],
		outro: [{ who: 'VOSS', text: '서킷에는 보이지 않는 규칙이 있어. 오늘 네가 이긴 건 \'허용된\' 결과가 아니었어.' }] },
	{ id: 'ch4', title: '정전', rival: 'STATIC', map: 'harbor', weapon: 'airsoft', difficulty: 5, hp: 380, color: 0xf0e04a,
		intro: [{ who: 'WREN', text: 'DAX 스태틱. 서킷에서 가장 빠른 손이에요. 반응 속도로는 못 이겨요.' }],
		outro: [{ who: 'STATIC', text: '운영진이 선수들의 결투 영상을 전부 모으고 있어. 누군가를 훈련시키려고.' }] },
	{ id: 'ch5', title: '감시자', rival: 'WARDEN', map: 'vault', weapon: 'ecannon', difficulty: 6, hp: 480, color: 0xc050ff,
		intro: [{ who: 'WREN', text: '여기부터는 비공개 구역이에요. 상대는 서킷 심판장 WARDEN. 규칙을 만든 사람이죠.' }],
		outro: [{ who: 'WARDEN', text: 'ZERO는 사람이 아니야. 모든 결투를 학습해 결과를 정하는 시스템이지. 그리고 그 시작은…' },
			{ who: 'WREN', text: '…나인, 당신의 첫 결투 기록이에요. 등급 9의 의미를 이제 알겠어요.' }] },
	{ id: 'ch6', title: '제로', rival: 'ZERO', map: 'vault', weapon: 'beam', difficulty: 7, hp: 1000, allWeapons: true, color: 0xff3b5c, // 메인 보스: 체력 1000, 모든 총기를 번갈아 사용
		intro: [{ who: 'ZERO', text: '환영한다, 나인. 나는 너의 모든 결투를 보았다. 너의 다음 움직임도 이미 알고 있다.' },
			{ who: 'WREN', text: '예측당하면 안 돼요. 평소와 다르게 움직여요. 그게 유일한 약점이에요.' }],
		outro: [{ who: 'ZERO', text: '예측… 오류. 변수: 나인. 결과를… 정할 수 없다.' },
			{ who: 'WREN', text: '시스템이 멈췄어요. 서킷은 이제 진짜 승부예요. 당신이 해냈어요, 나인.' }] },
];

export const ENDING = [
	{ who: 'SYSTEM', text: 'ZERO 정지. 조작된 결투 기록 4,312건이 공개되었다.' },
	{ who: 'SYSTEM', text: '뉴 메리디안의 듀얼 서킷은 처음으로 공정하게 다시 시작된다.' },
	{ who: 'WREN', text: '이제 챔피언은 정해져 있지 않아요. 그 자리, 당신이 지킬 수 있나요?' },
];

// ---- 컷신 연출 데이터 (순수 함수: 테스트 대상) ----
export const NARRATORS = ['SYSTEM', 'WREN'];
const ALT = { establish: 'crane', crane: 'establish', hero: 'heroSide', heroSide: 'hero', rival: 'rivalLow', rivalLow: 'rival', wide: 'crane', duel: 'wide' };

// 대사마다 카메라 샷을 고른다. 첫 줄은 전경, 상대 대사는 상대 얼굴, 상대가 있는 장면의 마지막 내레이션은 결투 입장.
export function planShots(lines, hasRival) {
	const out = [];
	lines.forEach((l, i) => {
		let s;
		if (i === 0 && NARRATORS.includes(l.who) && !(hasRival && lines.length === 1)) s = 'establish';
		else if (!NARRATORS.includes(l.who)) s = 'rival';
		else if (l.who === 'WREN') s = hasRival && i === lines.length - 1 ? 'duel' : 'hero';
		else s = hasRival ? 'wide' : 'crane';
		if (out[i - 1] === s) s = ALT[s];
		out.push(s);
	});
	return out;
}

// 자막이 다 나온 뒤 자동으로 넘어가기까지 걸리는 시간(초)
export const lineDuration = text => Math.max(3.2, text.length * 0.075 + 1.4);
