// WebAudio 합성 효과음. 외부 음원 없이 코드로 만든다.
let ctx = null, master = null, noiseBuf = null, volume = 0.7, ambient = null;

function ensure() {
	if (ctx) return ctx;
	const AC = window.AudioContext || window.webkitAudioContext;
	if (!AC) return null;
	ctx = new AC();
	master = ctx.createGain(); master.gain.value = volume;
	const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
	noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
	const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
	return ctx;
}

export function resumeAudio() { ensure(); ctx?.state === 'suspended' && ctx.resume(); }
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }

function out(pan = 0, gain = 1) {
	const g = ctx.createGain(); g.gain.value = gain;
	if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); } else g.connect(master);
	return g;
}
function noise(dest, t, dur, f0, f1, q, gain, type = 'lowpass') {
	const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
	const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
	const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
	s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.05);
}
function tone(dest, t, dur, f0, f1, gain, type = 'sine') {
	const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
	const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
	o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}

const SOUNDS = {
	pistol: (d, t) => { noise(d, t, 0.14, 5000, 500, 1, 0.9); tone(d, t, 0.12, 220, 60, 0.7, 'triangle'); },
	vx7: (d, t) => { noise(d, t, 0.12, 4200, 400, 1.2, 0.8); tone(d, t, 0.1, 160, 50, 0.8, 'triangle'); },
	breaker: (d, t) => { noise(d, t, 0.4, 3000, 150, 0.8, 1.2); tone(d, t, 0.3, 110, 30, 1.0, 'sawtooth'); },
	longshot: (d, t) => { noise(d, t, 0.6, 6000, 120, 1, 1.2); tone(d, t, 0.5, 140, 25, 1.0, 'sawtooth'); noise(d, t + 0.08, 0.5, 900, 200, 4, 0.3, 'bandpass'); },
	// 무기 id와 같은 이름: 새 무기 발사음
	pivot: (d, t) => { noise(d, t, 0.1, 2200, 500, 1, 0.45); tone(d, t, 0.09, 180, 70, 0.4, 'triangle'); },
	matchlock: (d, t) => { noise(d, t, 0.7, 2600, 100, 0.8, 1.3); tone(d, t, 0.45, 90, 28, 1.0, 'sawtooth'); noise(d, t + 0.05, 0.9, 1200, 300, 1, 0.35, 'bandpass'); },
	airsoft: (d, t) => { noise(d, t, 0.05, 6000, 2500, 2, 0.5, 'bandpass'); tone(d, t, 0.05, 700, 300, 0.35, 'square'); },
	ecannon: (d, t) => { tone(d, t, 0.28, 950, 110, 0.5, 'sawtooth'); tone(d, t, 0.35, 220, 55, 0.7, 'sine'); noise(d, t, 0.2, 5000, 800, 3, 0.35, 'bandpass'); },
	beam: (d, t) => { tone(d, t, 0.07, 1300, 850, 0.3, 'square'); noise(d, t, 0.05, 5000, 2500, 3, 0.2, 'bandpass'); },
	eagle: (d, t) => { noise(d, t, 0.3, 4500, 200, 1, 1.1); tone(d, t, 0.25, 130, 35, 1.0, 'sawtooth'); },
	sprayer: (d, t) => { noise(d, t, 0.06, 7000, 3500, 1.2, 0.35, 'highpass'); tone(d, t, 0.04, 420, 260, 0.18, 'triangle'); },
	revolver: (d, t) => { noise(d, t, 0.34, 4800, 180, 1, 1.15); tone(d, t, 0.28, 115, 30, 1.0, 'sawtooth'); noise(d, t + 0.05, 0.2, 800, 200, 3, 0.25, 'bandpass'); },
	taser: (d, t) => { tone(d, t, 0.35, 2200, 1500, 0.25, 'square'); noise(d, t, 0.4, 6500, 3000, 3, 0.4, 'highpass'); tone(d, t + 0.05, 0.3, 90, 60, 0.4, 'sawtooth'); },
	dagger: (d, t) => noise(d, t, 0.18, 1500, 4500, 1, 0.3, 'bandpass'),
	knife: (d, t) => noise(d, t, 0.14, 1800, 5000, 1.5, 0.3, 'bandpass'),
	axe: (d, t) => { noise(d, t, 0.25, 900, 3000, 1, 0.4, 'bandpass'); tone(d, t, 0.2, 90, 50, 0.3, 'triangle'); },
	katana: (d, t) => { noise(d, t, 0.22, 2500, 7000, 2, 0.35, 'bandpass'); tone(d, t + 0.02, 0.18, 2200, 3400, 0.08, 'sine'); },
	dynamite: (d, t) => { noise(d, t, 0.2, 700, 1800, 1, 0.3, 'bandpass'); },
	bow: (d, t) => { tone(d, t, 0.12, 180, 90, 0.35, 'triangle'); noise(d, t + 0.03, 0.2, 1200, 3500, 1.5, 0.2, 'bandpass'); },
	snowball: (d, t) => { noise(d, t, 0.12, 900, 2400, 1, 0.22, 'bandpass'); tone(d, t, 0.08, 260, 140, 0.12, 'triangle'); },
	rpg: (d, t) => { noise(d, t, 0.5, 400, 2200, 1.2, 0.45, 'lowpass'); tone(d, t, 0.35, 90, 40, 0.5, 'sawtooth'); tone(d, t + 0.05, 0.4, 200, 60, 0.25, 'triangle'); },
	launcher: (d, t) => { tone(d, t, 0.12, 120, 55, 0.55, 'triangle'); noise(d, t, 0.14, 800, 3000, 1.4, 0.3, 'lowpass'); tone(d, t + 0.05, 0.1, 400, 150, 0.2, 'square'); },
	crossbow: (d, t) => { tone(d, t, 0.1, 140, 70, 0.4, 'triangle'); noise(d, t + 0.02, 0.16, 1800, 5000, 1.5, 0.22, 'bandpass'); tone(d, t + 0.01, 0.08, 900, 500, 0.12, 'square'); },
	spear: (d, t) => { noise(d, t, 0.2, 1500, 5000, 1.5, 0.3, 'bandpass'); tone(d, t, 0.12, 300, 150, 0.15, 'triangle'); },
	timber: (d, t) => { noise(d, t, 0.3, 700, 2600, 1, 0.4, 'bandpass'); tone(d, t, 0.25, 80, 45, 0.35, 'triangle'); },
	c4: (d, t) => { noise(d, t, 0.06, 1500, 800, 3, 0.4, 'bandpass'); tone(d, t, 0.05, 1200, 1200, 0.12, 'square'); tone(d, t + 0.09, 0.05, 1600, 1600, 0.12, 'square'); },
	mine: (d, t) => { noise(d, t, 0.08, 1200, 600, 3, 0.4, 'bandpass'); tone(d, t, 0.06, 900, 700, 0.15, 'square'); },
	molotov: (d, t) => { noise(d, t, 0.2, 700, 1800, 1, 0.3, 'bandpass'); },
	slash: (d, t) => { noise(d, t, 0.12, 400, 2500, 1, 0.5, 'bandpass'); tone(d, t, 0.1, 140, 70, 0.5, 'triangle'); },
	clang: (d, t) => { tone(d, t, 0.25, 2600, 2400, 0.25, 'square'); tone(d, t, 0.35, 1700, 1650, 0.15, 'sine'); },
	boom: (d, t) => { noise(d, t, 1.1, 1800, 60, 0.8, 1.6); tone(d, t, 0.8, 90, 20, 1.3, 'sawtooth'); },
	fire: (d, t) => { noise(d, t, 0.5, 1200, 300, 1, 0.5); tone(d, t, 0.3, 200, 90, 0.3, 'sawtooth'); },
	glass: (d, t) => { noise(d, t, 0.25, 7000, 3000, 2, 0.5, 'highpass'); tone(d, t, 0.2, 3200, 1800, 0.15, 'square'); },
	reload: (d, t) => { noise(d, t, 0.05, 3000, 1500, 4, 0.5, 'bandpass'); noise(d, t + 0.35, 0.06, 2000, 900, 4, 0.6, 'bandpass'); noise(d, t + 0.7, 0.04, 4000, 2000, 5, 0.5, 'bandpass'); },
	empty: (d, t) => noise(d, t, 0.04, 4000, 2500, 6, 0.4, 'bandpass'),
	hit: (d, t) => tone(d, t, 0.06, 1500, 1100, 0.35, 'square'),
	headshot: (d, t) => { tone(d, t, 0.1, 2400, 1800, 0.4, 'square'); tone(d, t + 0.05, 0.12, 3200, 2600, 0.3, 'square'); },
	hurt: (d, t) => { tone(d, t, 0.25, 120, 60, 0.7, 'sawtooth'); noise(d, t, 0.2, 800, 200, 1, 0.5); },
	jump: (d, t) => noise(d, t, 0.12, 600, 1500, 1, 0.25, 'bandpass'),
	land: (d, t) => { noise(d, t, 0.12, 500, 120, 1, 0.6); tone(d, t, 0.1, 90, 40, 0.5); },
	slide: (d, t) => noise(d, t, 0.6, 1800, 400, 1, 0.3, 'bandpass'),
	step: (d, t) => noise(d, t, 0.06, 900, 300, 1, 0.18),
	// 눈 밟는 소리(서벅서벅): 짧은 고음 알갱이 여러 개 + 낮은 눌림
	snowstep: (d, t) => {
		noise(d, t, 0.09, 500, 160, 0.8, 0.16);
		for (let i = 0; i < 5; i++) {
			const dt = i * 0.018 + Math.random() * 0.012, f = 2200 + Math.random() * 2600;
			noise(d, t + dt, 0.025 + Math.random() * 0.02, f, f * 0.6, 2.5, 0.11 + Math.random() * 0.06, 'bandpass');
		}
	},
	beep: (d, t) => tone(d, t, 0.12, 880, 880, 0.3, 'sine'),
	go: (d, t) => { tone(d, t, 0.3, 1320, 1320, 0.35, 'sine'); tone(d, t, 0.3, 1760, 1760, 0.15, 'sine'); },
	win: (d, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(d, t + i * 0.12, 0.25, f, f, 0.3, 'triangle')); },
	lose: (d, t) => { [392, 330, 262].forEach((f, i) => tone(d, t + i * 0.18, 0.35, f, f * 0.95, 0.3, 'triangle')); },
	click: (d, t) => tone(d, t, 0.04, 1400, 900, 0.2, 'square'),
	kill: (d, t) => { tone(d, t, 0.12, 700, 1400, 0.3, 'triangle'); },
};

// 스킨 사운드: 내 무기를 쓸 때(skin 옵션) 기본 효과음 위에 스킨 고유의 소리를 겹친다
let skinId = 'stock';
export function setSkin(id) { skinId = id; }
const SKINFX = {
	candycane: (d, t) => { tone(d, t, 0.4, 2400, 2400, 0.1); tone(d, t + 0.03, 0.3, 3600, 3600, 0.06); }, // 맑은 종소리
	evergreen: (d, t) => { [3000, 3600, 4200, 3400].forEach((f, i) => tone(d, t + i * 0.035, 0.18, f, f * 0.98, 0.06, 'triangle')); }, // 썰매 방울
	gingerbread: (d, t) => { noise(d, t, 0.07, 6000, 3000, 1, 0.12, 'bandpass'); tone(d, t, 0.1, 180, 90, 0.18); }, // 바삭
	frost: (d, t) => { tone(d, t, 0.35, 5200, 2600, 0.07); tone(d, t + 0.02, 0.25, 7000, 4000, 0.04); noise(d, t, 0.12, 9000, 7000, 1, 0.04, 'highpass'); }, // 유리 반짝임
	snowman: (d, t) => { tone(d, t, 0.16, 130, 55, 0.22); noise(d, t, 0.12, 500, 250, 1, 0.1); }, // 푹신한 둔탁음
	aurora: (d, t) => { tone(d, t, 0.45, 300, 1800, 0.07); tone(d, t + 0.05, 0.4, 600, 2600, 0.05); }, // 신스 스윕
};
export function play(name, { pan = 0, gain = 1, skin = false } = {}) {
	if (!ensure() || ctx.state !== 'running') return;
	const fn = SOUNDS[name]; if (!fn) return;
	fn(out(pan, gain), ctx.currentTime);
	if (skin && SKINFX[skinId]) SKINFX[skinId](out(pan, gain * 0.9), ctx.currentTime);
}

export function startAmbient(kind = 'foundry') {
	if (!ensure()) return;
	stopAmbient();
	const g = ctx.createGain(); g.gain.value = 0.09; g.connect(master);
	const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
	const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'vault' ? 300 : 500; s.connect(f); f.connect(g); s.start();
	const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = kind === 'vault' ? 55 : 48;
	const og = ctx.createGain(); og.gain.value = 0.035; const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 160; o.connect(of); of.connect(og); og.connect(master); o.start();
	ambient = { s, o, g, og };
}
export function stopAmbient() { if (!ambient) return; try { ambient.s.stop(); ambient.o.stop(); } catch { /* 이미 정지 */ } ambient = null; }
