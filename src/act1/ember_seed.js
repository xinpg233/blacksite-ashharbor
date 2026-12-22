// BUILD 68 · 余烬火种 / 弹药状态纯逻辑
// 规则：仅补 reserve，不改弹匣；当前手持有限弹药枪 +ceil(max*30%)，其余已拥有有限枪 +ceil(max*12%)；K-50 跳过。
export const K50_INFINITE_RESERVE = true;

export function makeAmmoState(weaponId, mag, reserveMax, reserveFloor = 0) {
  return {
    mag: Math.round(mag),
    reserve: weaponId === 'k50' && K50_INFINITE_RESERVE ? Infinity : Math.round(reserveFloor || reserveMax),
    reserveFloor: Math.round(reserveFloor || 0),
    reloading: false,
    reloadTimer: 0,
  };
}

export function applyEmberSeed({ heldId, owned, ammo, order, capFn }) {
  const changes = [];
  for (const id of order) {
    if (id === 'k50') { changes.push({ id, skipped: true, reason: 'k50_infinite_reserve' }); continue; }
    if (!owned || !owned[id]) continue;
    if (!ammo || !ammo[id] || !isFinite(ammo[id].reserve)) continue;
    const cap = Math.max(0, Math.round(capFn(id)));
    const before = ammo[id].reserve;
    const rate = id === heldId ? 0.30 : 0.12;
    const add = Math.ceil(cap * rate);
    const after = Math.min(cap, before + add);
    ammo[id].reserve = after;
    changes.push({ id, held: id === heldId, rate, add, before, after, cap, delta: after - before });
  }
  return { heldId, skippedHeld: heldId === 'k50', changes };
}
