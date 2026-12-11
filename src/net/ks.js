// KS STUDIO 별 상점 코드 확인 (게임 안에서 아이템 코드를 입력하면 서버가 한 번만 인정해 줘요)
export const KS_API = 'https://ksstudio-server.onrender.com';

// → { ok, item, name, user } | { ok:false, error }
export async function redeemKsCode(code, game, fetchFn = fetch) {
	const c = String(code ?? '').trim().toUpperCase();
	if (!/^KS-[0-9A-F]{10}$/.test(c)) return { ok: false, error: 'KS-로 시작하는 코드를 정확히 입력해 주세요' };
	try {
		const r = await fetchFn(`${KS_API}/api/voucher/redeem`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: c, game }) });
		const j = await r.json().catch(() => ({}));
		return r.ok && j.ok ? j : { ok: false, error: j.error || `코드를 확인하지 못했어요 (${r.status})` };
	} catch { return { ok: false, error: '서버에 연결하지 못했어요. 잠시 뒤에 다시 해 주세요 (무료 서버는 깨어나는 데 1분쯤 걸려요)' }; }
}
