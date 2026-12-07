// 모바일 터치 조작: 왼쪽 가상 조이스틱(이동) + 화면 드래그(시점) + 버튼.
// Input에 키/마우스처럼 값을 흘려 넣어 게임 로직은 그대로 쓴다.
import { slotKey, slotHtml } from './hud.js';
export const isTouchDevice = () =>
	new URLSearchParams(location.search).has('touch') || window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;

const JOY_R = 58, DEAD = 0.12, LOOK_GAIN = 1.5;

export function createTouchControls(input, { onPause } = {}) {
	const root = document.createElement('div');
	root.id = 'touch'; root.className = 'hidden';
	root.innerHTML = `
		<div id="t-look"></div>
		<div id="t-joy"><i id="t-knob"></i></div>
		<button id="t-fire" data-hold="fire">FIRE</button>
		<button id="t-ads" data-toggle="ads">AIM</button>
		<button id="t-jump" data-key="Space">JUMP</button>
		<button id="t-slide" data-key="ShiftLeft">SLIDE</button>
		<button id="t-reload" data-key="KeyR">R</button>
		<button id="t-dash" class="hidden" data-key="KeyQ">DASH</button>
		<div id="t-slots"></div>
		<button id="t-pause">Ⅱ</button>`;
	document.body.appendChild(root);
	const $ = id => root.querySelector('#' + id);
	const joy = $('t-joy'), knob = $('t-knob'), look = $('t-look');
	let joyId = null, joyC = { x: 0, y: 0 }, lookId = null, last = { x: 0, y: 0 };

	input.touch = true; input.axis = null;
	const cap = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* 가짜 포인터 등은 무시 */ } };
	const stop = e => { e.preventDefault(); e.stopPropagation(); };

	// --- 조이스틱 ---
	const setJoy = (e) => {
		let dx = e.clientX - joyC.x, dy = e.clientY - joyC.y;
		const len = Math.hypot(dx, dy), k = len > JOY_R ? JOY_R / len : 1;
		dx *= k; dy *= k;
		knob.style.transform = `translate(${dx}px, ${dy}px)`;
		const m = Math.hypot(dx, dy) / JOY_R;
		input.axis = m < DEAD ? null : { x: dx / JOY_R, z: dy / JOY_R, mag: Math.min(1, m) };
	};
	joy.addEventListener('pointerdown', e => {
		stop(e); if (joyId !== null) return; joyId = e.pointerId; cap(joy, e);
		const r = joy.getBoundingClientRect(); joyC = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; setJoy(e);
	});
	joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) { stop(e); setJoy(e); } });
	const joyEnd = e => { if (e.pointerId !== joyId) return; stop(e); joyId = null; input.axis = null; knob.style.transform = ''; };
	joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);

	// --- 시점 드래그 ---
	look.addEventListener('pointerdown', e => { stop(e); if (lookId !== null) return; lookId = e.pointerId; cap(look, e); last = { x: e.clientX, y: e.clientY }; });
	look.addEventListener('pointermove', e => {
		if (e.pointerId !== lookId) return; stop(e);
		const dx = (e.clientX - last.x) * LOOK_GAIN, dy = (e.clientY - last.y) * LOOK_GAIN; last = { x: e.clientX, y: e.clientY };
		input.mouse.dx += dx; input.mouse.dy += dy; input.look.x += dx; input.look.y += dy;
	});
	const lookEnd = e => { if (e.pointerId === lookId) { stop(e); lookId = null; } };
	look.addEventListener('pointerup', lookEnd); look.addEventListener('pointercancel', lookEnd);

	// --- 버튼 ---
	for (const b of root.querySelectorAll('button')) {
		b.addEventListener('pointerdown', e => {
			stop(e); b.classList.add('on'); cap(b, e);
			if (b.dataset.hold === 'fire') input.mouse.left = true;
			else if (b.dataset.toggle === 'ads') { input.mouse.right = !input.mouse.right; b.classList.toggle('active', input.mouse.right); }
			else if (b.dataset.key) input.pressed.add(b.dataset.key);
			else if (b.dataset.swap) input.wheel += +b.dataset.swap;
			else if (b.id === 't-pause') onPause?.();
		});
		const up = e => {
			stop(e); b.classList.remove('on');
			if (b.dataset.hold === 'fire') input.mouse.left = false;
		};
		b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
	}

	// 무기 슬롯: 탭하면 해당 키(1~4)를 누른 것과 같다
	const slots = $('t-slots'); let slotsKey = '';
	slots.addEventListener('pointerdown', e => { const b = e.target.closest('[data-slot]'); if (!b) return; stop(e); input.pressed.add('Digit' + (+b.dataset.slot + 1)); });

	return {
		slots(s) {
			const dash = $('t-dash'); dash.classList.toggle('hidden', !s.dash); // 대시는 스토리 보스전처럼 켜진 대결에서만
			if (s.dash) { const cd = Math.max(0, s.dashCd ?? 0); dash.style.setProperty('--cd', `${(cd * 100).toFixed(0)}%`); dash.classList.toggle('cool', cd > 0); }
			const k = slotKey(s); if (k !== slotsKey) { slotsKey = k; slots.innerHTML = slotHtml(s, 'button'); } },
		show(v) {
			root.classList.toggle('hidden', !v);
			if (!v) { $('t-ads').classList.remove('active'); input.axis = null; input.mouse.left = input.mouse.right = false; joyId = lookId = null; knob.style.transform = ''; }
		},
	};
}
