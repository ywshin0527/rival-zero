import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 눈싸움 맵(썰매장·스키장)을 실제 설원처럼: 상자 대신 눈 둔덕·눈벽 요새·눈 쌓인 소나무·스키 리프트·나무 데크로 그리고,
// 경계 벽은 보이지 않게(충돌만) 하고 눈 둑 + 울타리로 표시한다. 바깥은 눈 덮인 언덕·숲·설산, 스키장 북쪽은 슬로프, 썰매장 북쪽은 썰매 언덕.
// 충돌 상자(core/maps.js)는 그대로라서 게임 판정은 바뀌지 않는다.
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function snowTexture(lines = false) {
	const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
	g.fillStyle = '#f2f6fb'; g.fillRect(0, 0, 256, 256);
	for (let i = 0; i < 2600; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = Math.random() * 2.2, v = Math.random(); g.fillStyle = v < 0.55 ? `rgba(150,175,205,${0.05 + Math.random() * 0.1})` : `rgba(255,255,255,${0.3 + Math.random() * 0.5})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
	for (let i = 0; i < 40; i++) { const x = Math.random() * 256, y = Math.random() * 256; g.fillStyle = 'rgba(170,190,220,0.08)'; g.beginPath(); g.ellipse(x, y, 20 + Math.random() * 40, 8 + Math.random() * 16, Math.random() * 3, 0, 7); g.fill(); } // 바람 자국
	if (lines) for (let x = 0; x < 256; x += 5) { g.fillStyle = `rgba(160,185,215,${x % 10 ? 0.07 : 0.13})`; g.fillRect(x, 0, 2, 256); } // 정설차 골(코듀로이)
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function bumpTexture() {
	const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
	for (let i = 0; i < 500; i++) { const v = 100 + Math.random() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 5, 0, 7); g.fill(); }
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const snowMat = (rep, lines = false) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, map: snowTexture(lines), bumpMap: bumpTexture(), bumpScale: 0.6 }); m.map.repeat.set(rep, rep); m.bumpMap.repeat.set(rep * 2, rep * 2); return m; };

// 눈 둔덕: 둥근 상자 윗면을 불룩하게 부풀리고 가장자리를 처지게
function moundGeo(w, h, d) {
	const g = new RoundedBoxGeometry(w, h, d, 5, Math.min(w, h, d) * 0.48), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const top = Math.max(0, y / (h / 2)); p.setXYZ(i, x * (1 + (1 - top) * 0.12), y + top * h * 0.1 * Math.cos(x / w * 2.4) * Math.cos(z / d * 2.4) + Math.sin(x * 2.1 + z * 1.7) * 0.04, z * (1 + (1 - top) * 0.12)); }
	g.computeVertexNormals(); return g;
}
// 눈벽(눈 벽돌을 엇갈려 쌓은 요새 벽)
function snowWallGeo(w, h, d) {
	const along = w >= d, L = along ? w : d, T = along ? d : w, rows = Math.max(1, Math.round(h / 0.45)), bh = h / rows, parts = [];
	for (let r = 0; r < rows; r++) { const n = Math.max(1, Math.round(L / 0.8)), bl = L / n, off = r % 2 ? bl / 2 : 0;
		for (let i = -1; i < n; i++) { const a = Math.max(-L / 2, -L / 2 + i * bl + off), b = Math.min(L / 2, -L / 2 + (i + 1) * bl + off); if (b - a < 0.2) continue;
			const g = new RoundedBoxGeometry(b - a - 0.04, bh - 0.04, T * (0.92 + rnd() * 0.08), 2, 0.1); g.translate((a + b) / 2, -h / 2 + bh * (r + 0.5), 0); if (!along) g.rotateY(Math.PI / 2); parts.push(g); } }
	const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
// 눈 쌓인 소나무(초록 층 + 위에 얹힌 흰 눈) — 정점 색으로 한 메시
function snowyPineGeo(h = 7, r = 2.2) {
	const parts = [], col = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3), cc = new THREE.Color(c); for (let i = 0; i < a.length; i += 3) { a[i] = cc.r; a[i + 1] = cc.g; a[i + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
	const trunk = col(new THREE.CylinderGeometry(r * 0.08, r * 0.12, h * 0.35, 7), 0x4a3424); trunk.translate(0, h * 0.17, 0); parts.push(trunk);
	const tiers = 5;
	for (let i = 0; i < tiers; i++) {
		const k = i / tiers, tr = r * (1 - k * 0.72), th = h * 0.3, y = h * 0.22 + k * h * 0.66;
		const cone = col(new THREE.ConeGeometry(tr, th, 9, 1, true), 0x1f4a2e); cone.translate(0, y + th / 2, 0); parts.push(cone);
		const cap = col(new THREE.ConeGeometry(tr * 0.82, th * 0.5, 9, 1, true), 0xf4f8ff); cap.translate(0, y + th * 0.78, 0); parts.push(cap);
	}
	const g = mergeGeometries(parts.map(p => p.toNonIndexed())); g.computeVertexNormals(); return g;
}
function snowman(sc = 1) {
	const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a }), car = new THREE.MeshStandardMaterial({ color: 0xff7a20 }), red = new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.9 });
	[[0.55, 0.5], [0.4, 1.28], [0.28, 1.86]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), w); b.position.y = y; b.castShadow = true; g.add(b); });
	for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), dark); e.position.set(s * 0.1, 1.93, 0.25); g.add(e); }
	const n = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 8), car); n.rotation.x = Math.PI / 2; n.position.set(0, 1.86, 0.38); g.add(n);
	const sc2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 16), red); sc2.rotation.x = Math.PI / 2; sc2.position.y = 1.62; g.add(sc2);
	const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 14), dark); hat.position.y = 2.2; g.add(hat); const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 14), dark); brim.position.y = 2.06; g.add(brim);
	g.scale.setScalar(sc); return g;
}
function sled(color) { // 플라스틱 썰매
	const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, roughness: 0.35 });
	const base = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.12, 1.4, 3, 0.05), m); base.position.y = 0.08; g.add(base);
	const lip = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 12, Math.PI), m); lip.position.set(0, 0.2, 0.68); lip.rotation.y = 0; g.add(lip);
	const rope = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 4, 12), new THREE.MeshStandardMaterial({ color: 0xffe080 })); rope.position.set(0, 0.25, 0.8); rope.rotation.x = 0.8; g.add(rope);
	g.traverse(o => { o.castShadow = true; }); return g;
}
function tube(color) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.24, 10, 20), new THREE.MeshStandardMaterial({ color, roughness: 0.4 })); t.rotation.x = Math.PI / 2; t.position.y = 0.24; t.castShadow = true; return t; }
function chalet(w, d, h) { // 통나무 산장(눈 덮인 박공 지붕, 노란 창문)
	const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.9 }), snowM = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 0.8 }), win = new THREE.MeshStandardMaterial({ color: 0xffd890, emissive: 0xffb050, emissiveIntensity: 1.2 });
	const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
	for (let y = 0.35; y < h; y += 0.45) for (const s of [-1, 1]) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, w + 0.3, 8), wood); log.rotation.z = Math.PI / 2; log.position.set(0, y, s * (d / 2 + 0.05)); g.add(log); }
	const rh = h * 0.6, roofL = Math.hypot(d / 2 + 0.8, rh);
	for (const s of [-1, 1]) {
		const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.25, roofL), wood); roof.position.set(0, h + rh / 2, s * (d / 4 + 0.2)); roof.rotation.x = s * Math.atan2(rh, d / 2 + 0.8); g.add(roof);
		const sn = new THREE.Mesh(new RoundedBoxGeometry(w + 1.7, 0.35, roofL, 3, 0.15), snowM); sn.position.set(0, h + rh / 2 + 0.25, s * (d / 4 + 0.2)); sn.rotation.x = roof.rotation.x; sn.castShadow = true; g.add(sn);
	}
	const gable = new THREE.Shape(); gable.moveTo(-d / 2, 0); gable.lineTo(d / 2, 0); gable.lineTo(0, rh); gable.closePath();
	for (const s of [-1, 1]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), wood); gm.rotation.y = Math.PI / 2 * s; gm.position.set(s * w / 2, h, 0); g.add(gm); }
	for (let i = 0; i < Math.floor(w / 2.4); i++) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.9), win); wn.position.set(-w / 2 + 1.4 + i * 2.4, h * 0.55, d / 2 + 0.24); g.add(wn); const wb = wn.clone(); wb.position.z = -d / 2 - 0.24; wb.rotation.y = Math.PI; g.add(wb); }
	const chim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2, 0.8), new THREE.MeshStandardMaterial({ color: 0x6a6a70, roughness: 1 })); chim.position.set(w * 0.3, h + rh, 0.6); g.add(chim);
	return g;
}

export function buildSnowScape(group, map, kind, sun) {
	seed = kind === 'ski' ? 71 : 29;
	const hx = map.hx, hz = map.hz, ski = kind === 'ski', snowM = snowMat(1.2), groundM = snowMat(70, ski);
	// 바깥 높이: 경계 밖으로 갈수록 솟는 눈 언덕 + 북쪽에 스키 슬로프(스키장)·썰매 언덕(썰매장)
	const H = (x, z) => {
		const dx = Math.max(0, Math.abs(x) - hx - 3), dz = Math.max(0, Math.abs(z) - hz - 3), d = Math.hypot(dx, dz); if (d <= 0) return 0;
		let y = smooth(0, 30, d) * 10 + smooth(15, 90, d) * 26 + (Math.sin(x * 0.05) * Math.cos(z * 0.04) * 4 + Math.sin(x * 0.13 + z * 0.09) * 1.5) * smooth(0, 20, d);
		if (z < -hz - 3) { const s = -z - hz - 3, lane = Math.exp(-(x * x) / (ski ? 900 : 500)); y = y * (1 - lane) + lane * (ski ? s * 0.42 : s * 0.22 + smooth(40, 80, s) * 10); } // 북쪽 슬로프는 매끈하게
		return y;
	};
	const SZ = 460, SEG = 150, geo = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG); geo.rotateX(-Math.PI / 2);
	const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, H(pos.getX(i), pos.getZ(i)) - 0.001); geo.computeVertexNormals();
	const ground = new THREE.Mesh(geo, groundM); ground.receiveShadow = true; group.add(ground);

	// 설산(멀리)
	const peakM = new THREE.MeshStandardMaterial({ color: 0xe8eff8, roughness: 0.9, flatShading: true }), rockM = new THREE.MeshStandardMaterial({ color: 0x6a7480, roughness: 1, flatShading: true });
	for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + rnd() * 0.2, R = 190 + rnd() * 40, h = 60 + rnd() * 70, w = h * (0.7 + rnd() * 0.4);
		const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6 + (rnd() * 3 | 0), 3), i % 3 ? peakM : rockM); m.position.set(Math.cos(a) * R, h / 2 - 4, Math.sin(a) * R); m.rotation.y = rnd() * 6; group.add(m);
		if (!(i % 3)) { const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, h * 0.42, 7), peakM); cap.position.set(m.position.x, m.position.y + h * 0.3, m.position.z); group.add(cap); } }

	// 숲: 눈 쌓인 소나무(경계 밖, 슬로프 길은 비운다)
	const pineGeo = snowyPineGeo(), pineM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }), trees = [];
	for (let n = 0; trees.length < 420 && n < 6000; n++) {
		const x = (rnd() - 0.5) * 300, z = (rnd() - 0.5) * 300; if (Math.abs(x) < hx + 7 && Math.abs(z) < hz + 7) continue;
		if (z < -hz && Math.abs(x) < (ski ? 30 : 22)) continue; // 슬로프
		if (!ski && z > hz + 8 && z < hz + 40 && Math.abs(x) < 30) continue; // 썰매장 쉼터 마당
		if (ski && z > hz + 6 && z < hz + 34 && Math.abs(x) < 26) continue; // 산장 마당
		trees.push([x, H(x, z), z, 0.7 + rnd() * 0.9, rnd() * 6]);
	}
	const forest = new THREE.InstancedMesh(pineGeo, pineM, trees.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
	trees.forEach(([x, y, z, s, r], i) => { q.setFromEuler(e.set(0, r, 0)); forest.setMatrixAt(i, m4.compose(v.set(x, y - 0.3, z), q, s3.set(s, s * (0.9 + (r % 1) * 0.3), s))); });
	forest.castShadow = true; group.add(forest);

	// 경계: 보이지 않는 벽 자리에 눈 둑 + 울타리(스키장은 주황 안전망, 썰매장은 나무 울타리)
	const bankM = snowM, postM = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 1 }), netM = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
	const edges = [[0, -hz - 0.4, hx * 2 + 1.5, true], [0, hz + 0.4, hx * 2 + 1.5, true], [-hx - 0.4, 0, hz * 2 + 1.5, false], [hx + 0.4, 0, hz * 2 + 1.5, false]];
	for (const [cx, cz, L, alongX] of edges) {
		const bank = new THREE.Mesh(moundGeo(alongX ? L : 2.2, 1.1, alongX ? 2.2 : L), bankM); bank.position.set(cx, 0.2, cz); bank.receiveShadow = bank.castShadow = true; group.add(bank);
		const n = Math.round(L / 2.5);
		for (let i = 0; i <= n; i++) { const t = -L / 2 + i * (L / n), p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.8, 6), postM); p.position.set(alongX ? cx + t : cx, 0.9, alongX ? cz : cz + t); group.add(p); }
		if (ski) { const net = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.0, 1, 1), netM); net.position.set(cx, 1.15, cz); if (!alongX) net.rotation.y = Math.PI / 2; group.add(net); }
		else for (const y of [0.85, 1.45]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(alongX ? L : 0.08, 0.1, alongX ? 0.08 : L), postM); rail.position.set(cx, y, cz); group.add(rail); }
	}

	// 경기장 안 충돌 상자 → 실제 물체
	const pineIn = new THREE.Mesh(pineGeo, pineM);
	const deckM = new THREE.MeshStandardMaterial({ color: 0x9a6a42, roughness: 0.9 }), logM = new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.95 }), steel = new THREE.MeshStandardMaterial({ color: 0x8a96a4, roughness: 0.4, metalness: 0.7 });
	const towers = [];
	for (const b of map.solids) {
		if (b.kind === 'wall') continue;
		const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
		if (b.kind === 'pillar' && !ski) { const t = pineIn.clone(); const s = Math.max(w, d) / 2.4 * 1.15; t.scale.set(s, h / 3.2 * 1.2, s); t.position.set(cx, b.minY, cz); t.castShadow = true; group.add(t); continue; }
		if (b.kind === 'pillar' && ski) { towers.push({ x: cx, z: cz, h }); continue; }
		if (b.kind === 'barrier' && !ski) { const m = new THREE.Mesh(snowWallGeo(w, h, d), snowM); m.position.set(cx, (b.minY + b.maxY) / 2, cz); m.castShadow = m.receiveShadow = true; group.add(m); continue; }
		if (b.kind === 'platform') { // 스키장 가운데: 통나무 데크(테라스) + 벤치·파라솔
			const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), deckM); top.position.set(cx, b.maxY - 0.1, cz); top.receiveShadow = top.castShadow = true; group.add(top);
			for (let k = 0; k < Math.ceil((h - 0.2) / 0.36); k++) for (const [sx, sz, L, rx] of [[0, d / 2, w, true], [0, -d / 2, w, true], [w / 2, 0, d, false], [-w / 2, 0, d, false]]) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, L + 0.3, 8), logM); log.rotation[rx ? 'z' : 'x'] = Math.PI / 2; log.position.set(cx + sx, b.minY + 0.18 + k * 0.36, cz + sz); log.castShadow = true; group.add(log); }
			const cap = new THREE.Mesh(moundGeo(w * 0.35, 0.3, d * 0.25), snowM); cap.position.set(cx - w * 0.3, b.maxY + 0.05, cz + d * 0.32); group.add(cap);
			for (const [px, pz, c] of [[-2.4, -1.2, 0xd8303a], [2.6, 1.0, 0x2a70d0]]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), steel); pole.position.set(cx + px, b.maxY + 1.2, cz + pz); group.add(pole); const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 10, 1, true), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.7 })); um.position.set(cx + px, b.maxY + 2.4, cz + pz); um.castShadow = true; group.add(um); }
			continue;
		}
		if (b.kind === 'barrier' && ski) { // 스키 거치대: 눈 둑에 꽂힌 형형색색 스키·폴
			const m = new THREE.Mesh(moundGeo(w, h * 0.75, d), snowM); m.position.set(cx, b.minY + h * 0.37, cz); m.castShadow = m.receiveShadow = true; group.add(m);
			const cols = [0xff3a4a, 0x2a8aff, 0xffd02a, 0x20c080, 0xffffff, 0x9a5aff];
			for (let i = 0; i < Math.floor(w / 0.35); i++) { const sk = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.7, 0.03), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.4 })); sk.position.set(b.minX + 0.2 + i * 0.35, b.minY + h * 0.75 + 0.6, cz + (i % 2 ? 0.1 : -0.1)); sk.rotation.z = (i % 3 - 1) * 0.06; sk.castShadow = true; group.add(sk); }
			continue;
		}
		// 나머지(crate·step 등) = 눈 둔덕
		const m = new THREE.Mesh(moundGeo(w, h, d), snowM); m.position.set(cx, (b.minY + b.maxY) / 2, cz); m.castShadow = m.receiveShadow = true; group.add(m);
	}

	// 스키 리프트: 경기장 기둥 + 북쪽 슬로프를 따라 올라가는 탑, 케이블과 의자
	if (ski) {
		const lines = {}; for (const t of towers) (lines[t.x] ??= []).push(t);
		for (const xs of Object.keys(lines)) {
			const x = +xs, pts = [];
			for (let z = hz + 30; z > -hz - 160; z -= 24) { const near = lines[x].find(t => Math.abs(t.z - z) < 12); pts.push({ x, z: near ? near.z : z, y: (near ? 0 : H(x, z)) }); }
			pts.sort((a, b) => b.z - a.z);
			for (const p of pts) {
				const th = 7.5, pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, th, 8), steel); pole.position.set(p.x, p.y + th / 2, p.z); pole.castShadow = true; group.add(pole);
				const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 0.3), steel); bar.position.set(p.x, p.y + th, p.z); group.add(bar);
				for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x2a2e36 })); wh.rotation.z = Math.PI / 2; wh.position.set(p.x + s * 1.4, p.y + th - 0.3, p.z); group.add(wh); }
				p.top = p.y + th - 0.45;
			}
			for (const s of [-1, 1]) {
				const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x + s * 1.4, p.top, p.z)));
				const cab = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 8, 0.035, 4, false), new THREE.MeshStandardMaterial({ color: 0x20242a })); group.add(cab);
				const L = curve.getLength(), seatM = new THREE.MeshStandardMaterial({ color: s > 0 ? 0x2a5ad8 : 0xe0303a, roughness: 0.5 });
				for (let u = 0.03; u < 1; u += 11 / L) { const c = curve.getPointAt(u), ch = new THREE.Group(); ch.position.copy(c);
					const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 4), steel); hang.position.y = -0.9; ch.add(hang);
					const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.55), seatM); seat.position.set(0, -1.8, 0.05); ch.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 0.08), seatM); back.position.set(0, -1.5, -0.24); ch.add(back);
					const foot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.25), steel); foot.position.set(0, -2.25, 0.45); ch.add(foot); ch.traverse(o => { o.castShadow = true; }); group.add(ch); }
			}
		}
		// 슬로프의 기문(빨강·파랑 깃발)과 산장
		for (let i = 0; i < 14; i++) { const z = -hz - 16 - i * 9, x = (i % 2 ? 7 : -7) + Math.sin(i) * 2, fl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x2a5ad8 : 0xe0303a, side: THREE.DoubleSide })); fl.position.set(x, H(x, z) + 1.4, z); group.add(fl); const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 5), steel); pl.position.set(x - 0.45, H(x, z) + 0.95, z); group.add(pl); }
		const lodge = chalet(16, 9, 5); lodge.position.set(0, H(0, hz + 22), hz + 22); group.add(lodge);
	} else {
		// 썰매장: 북쪽 썰매 언덕의 레인(눈 둑으로 나눔)과 바닥의 썰매·튜브, 눈사람, 쉼터
		for (const x of [-12, -4, 4, 12]) { const pts = []; for (let z = -hz - 4; z > -hz - 80; z -= 4) pts.push(new THREE.Vector3(x, H(x, z) + 0.3, z)); const berm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.45, 6, false), snowM); berm.castShadow = true; group.add(berm); }
		const sc = [0xe0303a, 0x2a70d8, 0x20b070, 0xffb020];
		for (let i = 0; i < 6; i++) { const x = -10 + i * 4 + rnd(), z = -hz - 8 - rnd() * 30, s = i % 2 ? sled(sc[i % 4]) : tube(sc[(i + 1) % 4]); s.position.set(x, H(x, z) + (i % 2 ? 0 : 0.05), z); s.rotation.y = Math.PI + (rnd() - 0.5) * 0.4; const tilt = Math.atan(0.22); s.rotation.x = tilt; group.add(s); }
		for (const [x, z, r] of [[-hx + 3, 6, 0.7], [hx - 3, -6, 2.3], [-hx + 2.5, -15, 1.2], [hx - 2.5, 16, 3.6]]) { const s = sled(sc[(x > 0) + (z > 0) * 2]); s.position.set(x, 0, z); s.rotation.y = r; group.add(s); }
		for (const [x, z] of [[-hx + 2.4, 22], [hx - 2.4, -22]]) { const s = snowman(); s.position.set(x, 0, z); s.rotation.y = x > 0 ? -1.2 : 2; group.add(s); }
		const hut = chalet(10, 6, 3.6); hut.position.set(0, H(0, hz + 20), hz + 20); group.add(hut);
	}

	// 내리는 눈
	const N = 1800, sp = new Float32Array(N * 3), sv = new Float32Array(N);
	for (let i = 0; i < N; i++) { sp[i * 3] = (rnd() - 0.5) * 90; sp[i * 3 + 1] = rnd() * 30; sp[i * 3 + 2] = (rnd() - 0.5) * 90; sv[i] = 0.6 + rnd() * 0.9; }
	const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
	const flakes = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false })); flakes.frustumCulled = false; group.add(flakes);
	let T = 0;
	return {
		update(dt) {
			T += dt; const p = sg.attributes.position.array;
			for (let i = 0; i < N; i++) { p[i * 3 + 1] -= dt * sv[i]; p[i * 3] += Math.sin(T * 0.7 + i) * dt * 0.25; if (p[i * 3 + 1] < 0) p[i * 3 + 1] += 30; }
			sg.attributes.position.needsUpdate = true;
		},
	};
}
