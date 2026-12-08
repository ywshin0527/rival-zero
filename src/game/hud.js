import { crossCfg, layoutCross } from './sight.js';
import { RULES } from '../core/rules.js';
import { WEAPONS } from '../core/weapons.js';

const $ = id => document.getElementById(id);
const BASE = import.meta.env?.BASE_URL ?? './';
// 무기 슬롯 아이콘 (둥근 아이콘 + 키 번호 + 남은 탄)
export const slotKey = s => s.slot + '|' + s.loadout.join(',') + '|' + s.loadout.map(id => s.ammoAll[id]).join(',');
export const slotHtml = (s, tag = 'div') => s.loadout.map((id, i) => {
	const w = WEAPONS[id], a = s.ammoAll[id];
	const txt = w.category === 'melee' ? '' : w.category === 'utility' ? '×' + a : a;
	return `<${tag} class="slot ${i === s.slot ? 'on' : ''} ${txt === 0 || txt === '×0' ? 'empty' : ''}" data-slot="${i}"><img src="${BASE}models/thumbs/${w.model}.png" alt=""><i>${i + 1}</i><b>${txt}</b></${tag}>`;
}).join('');

export function createHud() {
	const el = { hud: $('hud'), scope: $('scope'), sightEl: $('reddot'), cross: $('crosshair'), hit: $('hitmarker'), timer: $('timer'), botHp: $('botHp').firstElementChild,
		hpFill: $('hpFill'), hpNum: $('hpNum'), hpBox: $('hpBox'), ammo: $('ammo'), mag: $('mag'), wName: $('wName'), ammoBox: $('ammoBox'), reload: $('reloadBar'),
		banner: $('banner'), count: $('count'), vig: $('hurtVignette'), ind: $('dmgInd'), fl: $('floaters'), slots: $('slots'), sP: $('scoreP'), sB: $('scoreB'), botName: $('botName') };
	let bannerT = 0, hitT = 0, vigT = 0, lastSlots = '';
	const arms = ['l', 'r', 't', 'b'].map(c => el.cross.querySelector('.' + c));

	let toWin = RULES.roundsToWin, botToWin = RULES.roundsToWin;
	return {
		setToWin(n, b = n) { toWin = n; botToWin = b; },
		lobby(v) { el.hud.classList.toggle('lobby', v); document.body.classList.toggle('in-lobby', v); },
		showHud(v) { el.hud.classList.toggle('hidden', !v); },
		// 여정 탐험 목표: 문구 + 남은 거리(m). text가 없으면 숨긴다
		objective(text, dist) { const o = document.getElementById('objective'); o.classList.toggle('hidden', !text); if (!text) return; o.firstElementChild.textContent = text; o.lastElementChild.textContent = dist == null ? '' : `▲ ${Math.round(dist)}m`; },
		setBot(name) { el.botName.textContent = name; },
		round(n, wins) {
			const pips = (w, n) => Array.from({ length: n }, (_, i) => `<i class="${i < w ? 'on' : ''}"></i>`).join('');
			el.sP.innerHTML = pips(wins.player, toWin); el.sB.innerHTML = pips(wins.bot, botToWin);
		},
		banner(title, sub, sec, cls = '') {
			el.banner.className = 'on ' + cls; el.banner.querySelector('h1').textContent = title; el.banner.querySelector('p').textContent = sub;
			clearTimeout(bannerT); bannerT = setTimeout(() => el.banner.classList.remove('on'), sec * 1000);
		},
		count(n) { el.count.textContent = n; el.count.classList.remove('pop'); void el.count.offsetWidth; el.count.classList.add('pop'); },
		hitMarker(head, kill) {
			el.hit.className = 'on ' + (kill ? 'kill' : head ? 'head' : ''); clearTimeout(hitT); hitT = setTimeout(() => el.hit.classList.remove('on'), 120);
		},
		damageNumber(n, head) {
			const f = document.createElement('div'); f.className = 'f' + (head ? ' head' : ''); f.textContent = n;
			f.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px'); f.style.marginLeft = (Math.random() * 60 - 30) + 'px';
			el.fl.appendChild(f); setTimeout(() => f.remove(), 800);
		},
		hurt(angle, dmg) {
			el.vig.style.opacity = Math.min(1, 0.4 + dmg / 40); clearTimeout(vigT); vigT = setTimeout(() => { el.vig.style.opacity = 0; }, 250);
			const i = document.createElement('i'); i.style.transform = `rotate(${-angle}rad)`; el.ind.appendChild(i); setTimeout(() => i.remove(), 900);
		},
		sight(on) { el.sightEl.classList.toggle('hidden', !on); if (on) el.cross.style.display = 'none'; },
		scope(on) { el.scope.classList.toggle('hidden', !on); el.cross.style.display = on ? 'none' : ''; },
		update(s) {
			el.hpFill.style.width = (s.hp / s.maxHp * 100) + '%'; el.hpNum.textContent = Math.ceil(s.hp); el.hpBox.classList.toggle('low', s.hp <= s.maxHp * 0.3);
			el.ammo.textContent = s.melee ? '∞' : s.reloading ? '--' : s.ammo; el.mag.textContent = s.melee ? '' : '/ ' + (s.reserve ?? s.mag); el.wName.textContent = s.name; el.ammoBox.classList.toggle('low', !s.melee && s.ammo <= Math.ceil(s.mag * 0.25));
			el.reload.classList.toggle('on', s.reloading); el.reload.firstElementChild.style.width = (s.reloadFrac * 100) + '%';
			el.timer.textContent = s.time === null ? '' : Math.max(0, Math.ceil(s.time));
			el.botHp.style.width = (s.botHp / (s.botMax ?? s.maxHp) * 100) + '%';
			// 조준선: 탄퍼짐(도)을 픽셀로
			const px = Math.min(80, 6 + Math.tan(s.spread * Math.PI / 180) * (innerHeight / 2) / Math.tan(s.fov * Math.PI / 360));
			layoutCross(el.cross, crossCfg, px - 6);
			const key = slotKey(s);
			if (key !== lastSlots) {
				lastSlots = key;
				el.slots.innerHTML = slotHtml(s);
			}
		},
	};
}
