// ============================================================
//  设置数据：默认值 / 键位 / 触控布局 / 存取
// ============================================================
export const ACTIONS = [
  { id: 'forward', n: '前进' }, { id: 'back', n: '后退' }, { id: 'left', n: '向左' }, { id: 'right', n: '向右' },
  { id: 'sprint', n: '冲刺' }, { id: 'jump', n: '跳跃' }, { id: 'crouch', n: '下蹲' },
  { id: 'fire', n: '开火' }, { id: 'ads', n: '瞄准 / 开镜' }, { id: 'reload', n: '换弹' },
  { id: 'skill1', n: '技能1 · 战术冲刺' }, { id: 'skill2', n: '技能2 · 脉冲震爆' }, { id: 'skill3', n: '技能3 · 凝神时缓' }, { id: 'skill4', n: '技能4 · 过载' },
  { id: 'weapon1', n: '武器 1 · K-50' }, { id: 'weapon2', n: '武器 2 · MP-9' }, { id: 'weapon3', n: '武器 3 · M890' }, { id: 'weapon4', n: '武器 4 · VX-47' }, { id: 'weapon5', n: '武器 5 · AX-338' }, { id: 'weapon6', n: '武器 6 · AA-12' },
  { id: 'weapon_next', n: '下一把武器' }, { id: 'weapon_prev', n: '上一把武器' },
  { id: 'aux1', n: '辅助武器 · 无人机部署/收回' },
  { id: 'armory', n: '改装面板' }, { id: 'pause', n: '暂停 / 设置' },
];

export const DEFAULT_KEYS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  sprint: 'ShiftLeft', jump: 'Space', crouch: 'KeyC',
  fire: 'Mouse0', ads: 'Mouse2', reload: 'KeyR',
  skill1: 'KeyQ', skill2: 'KeyE', skill3: 'KeyF', skill4: 'KeyV',
  weapon1: 'Digit1', weapon2: 'Digit2', weapon3: 'Digit3', weapon4: 'Digit4', weapon5: 'Digit5', weapon6: 'Digit6',
  weapon_next: 'KeyX', weapon_prev: 'KeyZ',
  aux1: 'KeyG', armory: 'KeyB', pause: 'Escape',
};

export const TOUCH_ACT = {
  fire: { n: '开火', ic: '◉', cls: 'fire' },
  ads: { n: '开镜', ic: '⌖', cls: 'aim' },
  reload: { n: '换弹', ic: '⟳' },
  jump: { n: '跳跃', ic: '⤒' },
  crouch: { n: '下蹲', ic: '⤓' },
  sprint: { n: '奔跑', ic: '»' },
  skill1: { n: '冲刺', ic: '»' },
  skill2: { n: '震爆', ic: '◎' },
  skill3: { n: '时缓', ic: '◈' },
  skill4: { n: '过载', ic: '⚡' },
  weapon_next: { n: '换枪', ic: '⇄' },
  weapon_prev: { n: '上一把', ic: '⇆' },
  aux1: { n: '无人机', ic: '✧' },
  armory: { n: '改装', ic: '⚙' },
  pause: { n: '暂停', ic: 'Ⅱ' },
};

// BUILD 63 1.6：全屏触控 HUD 元素自由布局（位置/缩放/透明度，本机持久化）
export const TOUCH_HUD = {
  stick:     { n: '移动摇杆', sel: '#stickZone',    def: { x: .20, y: .76, scale: 1.0, opacity: 1.0, vis: true } },
  minimap:   { n: '小地图',   sel: '#minimapWrap',  def: { x: .075, y: .282, scale: 1.0, opacity: 1.0, vis: true } },
  hp:        { n: '血量/等级', sel: '#hudTL',       def: { x: .130, y: .112, scale: 1.0, opacity: 1.0, vis: true } },
  compass:   { n: '罗盘/区域', sel: '#hudTop',      def: { x: .50, y: .085, scale: 1.0, opacity: 1.0, vis: true } },
  wave:      { n: '波次信息',  sel: '#hudTR',       def: { x: .80, y: .105, scale: 1.0, opacity: 1.0, vis: true } },
  weaponBar: { n: '武器切换栏', sel: '#wBar',       def: { x: .86, y: .95, scale: 1.0, opacity: 1.0, vis: true } },
  ammo:      { n: '弹药显示',  sel: '#hudBR',       def: { x: .885, y: .805, scale: 1.0, opacity: 1.0, vis: true } },
};
export function defaultTouchHud() {
  const o = {};
  for (const [k, m] of Object.entries(TOUCH_HUD)) o[k] = { ...m.def };
  return o;
}

export function defaultTouchBtns() {
  return [
    { id: 'b_fire', act: 'fire', x: .875, y: .60, size: 92, vis: true },
    { id: 'b_ads', act: 'ads', x: .765, y: .72, size: 74, vis: true },
    { id: 'b_reload', act: 'reload', x: .92, y: .335, size: 58, vis: true },
    { id: 'b_jump', act: 'jump', x: .735, y: .44, size: 58, vis: true },
    { id: 'b_crouch', act: 'crouch', x: .63, y: .58, size: 52, vis: true },
    { id: 'b_sprint', act: 'sprint', x: .565, y: .75, size: 52, vis: true },
    { id: 'b_sk1', act: 'skill1', x: .32, y: .86, size: 50, vis: true },
    { id: 'b_sk2', act: 'skill2', x: .39, y: .86, size: 50, vis: true },
    { id: 'b_sk3', act: 'skill3', x: .46, y: .86, size: 50, vis: true },
    { id: 'b_sk4', act: 'skill4', x: .53, y: .86, size: 50, vis: true },
    { id: 'b_next', act: 'weapon_next', x: .93, y: .455, size: 50, vis: true },
    { id: 'b_aux1', act: 'aux1', x: .855, y: .50, size: 48, vis: true },
    { id: 'b_armory', act: 'armory', x: .905, y: .085, size: 42, vis: true },
    { id: 'b_pause', act: 'pause', x: .965, y: .085, size: 42, vis: true },
  ];
}

export const DEFAULT_CROSSHAIR = {
  style: 'crossdot', color: '#f5f0e1', len: 8, gap: 6, th: 2, dot: 2, opacity: 92, outline: true, dynamic: true,
};

// BUILD 67：每把武器独立的开镜方式（点击 / 长按），默认长按，保持旧版行为
export const ADS_WEAPONS = [
  { id: 'k50', n: 'K-50' }, { id: 'mp9', n: 'MP-9' }, { id: 'm890', n: 'M890' }, { id: 'vx47', n: 'VX-47' }, { id: 'ax338', n: 'AX-338' }, { id: 'aa12', n: 'AA-12' },
];
export function defaultAdsModes() { const o = {}; for (const w of ADS_WEAPONS) o[w.id] = 'hold'; return o; }
export function adsModeFor(settings, id) { return settings && settings.adsMode && settings.adsMode[id] === 'toggle' ? 'toggle' : 'hold'; }
export const DEFAULT_SETTINGS = {
  sensMouse: 1.0, sensAds: 0.78, sensTouch: 1.0, invertY: false,
  gyro: false, gyroSens: 1.0, gyroInvertY: false,
  fov: 78, volume: 0.8, killVol: 1.0, gunVol: 1.0, enemyVol: 1.0, sfxVol: 1.0, stepVol: 1.0, ambVol: 1.0, uiVol: 1.0, quality: 'high', bloom: true, grain: true, shadow: true, showFps: false, scopeMode: 'pip', dof: true, dofStrength: 0.55,
  keys: { ...DEFAULT_KEYS }, keys2: Object.fromEntries(Object.keys(DEFAULT_KEYS).map(k => [k, ''])), adsMode: defaultAdsModes(),
  touch: { globalScale: 1.0, stickSize: 1.0, btns: defaultTouchBtns(), hud: defaultTouchHud() },
  crosshair: { ...DEFAULT_CROSSHAIR },
};

const LS_KEY = 'blacksite_v3_settings';
const LS_BAK = 'blacksite_v3_settings_bak';
const LS_META = 'blacksite_v3_settings_meta';
const CFG_PREFIX = 'BS55-';
let loadInfo = { source: 'fresh', savedAt: 0 };

function defaults() { return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); }
function numIn(v, min, max, def) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
}
// 统一清洗 / 校验任意来源的设置对象（本机存档、备份、导入配置码都走这里）
export function normalizeSettings(raw) {
  const s = defaults();
  if (!raw || typeof raw !== 'object') return s;
  for (const k of ['invertY', 'gyro', 'gyroInvertY', 'bloom', 'grain', 'shadow', 'showFps', 'dof']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  if (raw.scopeMode === 'classic' || raw.scopeMode === 'pip') s.scopeMode = raw.scopeMode;
  s.sensMouse = numIn(raw.sensMouse, 0.2, 3, s.sensMouse);
  s.sensAds = numIn(raw.sensAds, 0.2, 1.5, s.sensAds);
  s.sensTouch = numIn(raw.sensTouch, 0.2, 3, s.sensTouch);
  s.gyroSens = numIn(raw.gyroSens, 0.2, 3, s.gyroSens);
  s.fov = Math.round(numIn(raw.fov, 60, 100, s.fov));
  s.dofStrength = numIn(raw.dofStrength, 0, 1, s.dofStrength);
  s.volume = numIn(raw.volume, 0, 1, s.volume);
  for (const k of ['killVol', 'gunVol', 'enemyVol', 'sfxVol', 'stepVol', 'ambVol', 'uiVol']) s[k] = numIn(raw[k], 0, 1.5, 1.0);
  if (['low', 'medium', 'high', 'cinematic'].includes(raw.quality)) s.quality = raw.quality;
  if (raw.keys && typeof raw.keys === 'object') {
    const used = new Set();
    const raw2 = (raw.keys2 && typeof raw.keys2 === 'object') ? raw.keys2 : {};
    for (const a of ACTIONS) {
      // BUILD 55：旧版存档没有新增的辅助武器键（aux1），缺失时回落到默认键位，避免升级后按键为空
      let c1 = typeof raw.keys[a.id] === 'string' ? raw.keys[a.id].trim().slice(0, 32) : (DEFAULT_KEYS[a.id] || '');
      let c2 = typeof raw2[a.id] === 'string' ? raw2[a.id].trim().slice(0, 32) : '';
      if (c1 && used.has(c1)) c1 = '';
      if (c1) used.add(c1);
      if (c2 && (used.has(c2) || c2 === c1)) c2 = '';
      if (c2) used.add(c2);
      if (!c1 && c2) { c1 = c2; c2 = ''; }
      s.keys[a.id] = c1; s.keys2[a.id] = c2;
    }
  }
  // BUILD 67：每把枪独立开镜方式（旧存档缺省全部 hold，兼容旧版）
  if (raw.adsMode && typeof raw.adsMode === 'object') {
    for (const w of ADS_WEAPONS) { const v = raw.adsMode[w.id]; if (v === 'toggle' || v === 'hold') s.adsMode[w.id] = v; }
  }
  if (raw.crosshair && typeof raw.crosshair === 'object') {
    const sc = raw.crosshair, c = s.crosshair;
    if (['cross', 'crossdot', 'dot', 'circle'].includes(sc.style)) c.style = sc.style;
    if (typeof sc.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(sc.color)) c.color = sc.color.toLowerCase();
    for (const [k, min, max] of [['len', 2, 24], ['gap', 1, 30], ['th', 1, 6], ['dot', 0, 8], ['opacity', 20, 100]]) {
      if (Number.isFinite(+sc[k])) c[k] = Math.max(min, Math.min(max, Math.round(+sc[k])));
    }
    if (typeof sc.outline === 'boolean') c.outline = sc.outline;
    if (typeof sc.dynamic === 'boolean') c.dynamic = sc.dynamic;
  }
  if (raw.touch && typeof raw.touch === 'object') {
    s.touch.globalScale = numIn(raw.touch.globalScale, 0.6, 1.6, 1.0);
    s.touch.stickSize = numIn(raw.touch.stickSize, 0.7, 1.6, 1.0);
    if (Array.isArray(raw.touch.btns)) {
      const seen = new Set();
      s.touch.btns = raw.touch.btns.filter(b => b && typeof b.act === 'string' && TOUCH_ACT[b.act]).slice(0, 40).map((b, i) => {
        let id = String(b.id || ('b_' + i)).slice(0, 40); if (seen.has(id)) id = 'b_' + i + '_' + Date.now(); seen.add(id);
        return { id, act: b.act, x: Math.max(0.03, Math.min(0.97, numIn(b.x, 0.03, 0.97, 0.5))), y: Math.max(0.05, Math.min(0.95, numIn(b.y, 0.05, 0.95, 0.5))), size: Math.max(28, Math.min(160, numIn(b.size, 28, 160, 50))), scale: numIn(b.scale, 0.6, 1.6, 1.0), opacity: numIn(b.opacity, 0.2, 1.0, 1.0), vis: b.vis !== false };
      });
    }
    // BUILD 63：全屏 HUD 元素自定义（位置/缩放/透明度），旧存档自动补默认值
    if (raw.touch.hud && typeof raw.touch.hud === 'object') {
      for (const k of Object.keys(TOUCH_HUD)) {
        const src = raw.touch.hud[k]; if (!src || typeof src !== 'object') continue;
        const d = s.touch.hud[k];
        // BUILD 63 迁移：旧默认武器栏 x=.905 在 844px 横屏右缘轻微裁切，自动挪回 .86（用户自定义值保持）
        let sx = src.x;
        if (k === 'weaponBar' && Math.abs(numIn(src.x, 0, 9, -9) - 0.905) < 0.004 && Math.abs(numIn(src.y, 0, 9, -9) - 0.95) < 0.02) sx = 0.86;
        d.x = Math.max(0.02, Math.min(0.98, numIn(sx, 0.02, 0.98, d.x)));
        d.y = Math.max(0.03, Math.min(0.97, numIn(src.y, 0.03, 0.97, d.y)));
        d.scale = numIn(src.scale, 0.6, 1.6, d.scale);
        d.opacity = numIn(src.opacity, 0.2, 1.0, d.opacity);
        if (typeof src.vis === 'boolean') d.vis = src.vis;
      }
    }
  }
  return s;
}

export function loadSettings() {
  let rawMain = null, rawBak = null, source = 'fresh', savedAt = 0;
  try {
    const meta = JSON.parse(localStorage.getItem(LS_META) || 'null');
    if (meta && Number.isFinite(+meta.savedAt)) savedAt = +meta.savedAt;
  } catch (e) { /* ignore */ }
  try {
    rawMain = localStorage.getItem(LS_KEY);
    rawBak = localStorage.getItem(LS_BAK);
    let data = null;
    if (rawMain) {
      try { const d = JSON.parse(rawMain); if (d && typeof d === 'object') { data = d; source = 'local'; } } catch (e) { console.warn('settings main parse fail, try backup', e); }
    }
    if (!data && rawBak) {
      try { const d = JSON.parse(rawBak); if (d && typeof d === 'object') { data = d; source = 'backup'; } } catch (e) { /* ignore */ }
    }
    loadInfo = { source, savedAt };
    return normalizeSettings(data);
  } catch (e) { console.warn('settings load fail', e); loadInfo = { source: 'fresh', savedAt: 0 }; return defaults(); }
}

export function getSettingsLoadInfo() { return { ...loadInfo }; }

export function saveSettings(s) {
  const at = Date.now(); let ok = false, err = '';
  try {
    const json = JSON.stringify(s);
    try {
      const prev = localStorage.getItem(LS_KEY);
      if (prev && prev !== json && prev.length < 300000) { JSON.parse(prev); localStorage.setItem(LS_BAK, prev); }
    } catch (e) { /* 备份失败不影响主存档 */ }
    localStorage.setItem(LS_KEY, json);
    ok = true;
    try { localStorage.setItem(LS_META, JSON.stringify({ savedAt: at })); } catch (e) { /* ignore */ }
  } catch (e) { err = String((e && e.message) || e); }
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    try { window.dispatchEvent(new CustomEvent('blacksite-settings-saved', { detail: { ok, at, err } })); } catch (e) { /* ignore */ }
  }
  return ok;
}

// ---------- 个人配置档案：配置码 / JSON 导出与导入 ----------
function b64FromBytes(bytes) { let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function bytesFromB64(b64) { let t = String(b64).replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const bin = atob(t); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function utf8Encode(str) { if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str); const esc = unescape(encodeURIComponent(str)); const out = new Uint8Array(esc.length); for (let i = 0; i < esc.length; i++) out[i] = esc.charCodeAt(i); return out; }
function utf8Decode(bytes) { if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes); let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); return decodeURIComponent(escape(bin)); }

export function buildSettingsPayload(settings, build = 55) {
  return { app: 'blacksite', kind: 'profile', v: 1, build, exportedAt: new Date().toISOString(), settings: normalizeSettings(settings) };
}
export function exportSettingsCode(settings, build = 55) {
  return CFG_PREFIX + b64FromBytes(utf8Encode(JSON.stringify(buildSettingsPayload(settings, build))));
}
export function exportSettingsJson(settings, build = 55) {
  return JSON.stringify(buildSettingsPayload(settings, build), null, 2);
}
export function importSettingsText(text) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('配置码为空');
  let json = '';
  if (clean.startsWith('{')) { json = clean; }
  else {
    const m = clean.match(/BS\d+-([A-Za-z0-9_\-+/=]+)/);
    if (!m && !/^[A-Za-z0-9_\-+/=]+$/.test(clean)) throw new Error('不是有效的锈潮配置码');
    const b64 = m ? m[1] : clean;
    try { json = utf8Decode(bytesFromB64(b64)); } catch (e) { throw new Error('配置码无法解码'); }
  }
  let data; try { data = JSON.parse(json); } catch (e) { throw new Error('配置内容不是有效的 JSON'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('配置内容格式错误');
  if (data.app && data.app !== 'blacksite') throw new Error('这不是锈潮 RUSTTIDE 的配置档案');
  const src = (data.settings && typeof data.settings === 'object') ? data.settings : data;
  if (!src || typeof src !== 'object' || Array.isArray(src)) throw new Error('配置档案中没有设置数据');
  return normalizeSettings(src);
}

export function keyLabel(code) {
  if (!code) return '未绑定';
  if (code === 'Mouse0') return '鼠标左键';
  if (code === 'Mouse1') return '鼠标中键';
  if (code === 'Mouse2') return '鼠标右键';
  if (code === 'Mouse3') return '鼠标侧键';
  if (code === 'Mouse4') return '鼠标侧键2';
  if (code === 'Space') return '空格';
  if (code === 'Escape') return 'Esc';
  if (code === 'ShiftLeft') return '左Shift';
  if (code === 'ShiftRight') return '右Shift';
  if (code === 'ControlLeft') return '左Ctrl';
  if (code === 'ControlRight') return '右Ctrl';
  if (code === 'AltLeft') return '左Alt';
  if (code === 'AltRight') return '右Alt';
  if (code === 'Tab') return 'Tab';
  if (code === 'Enter') return '回车';
  if (code === 'Backspace') return '退格';
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return '小键盘' + code.slice(6);
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code.replace('Left', '左').replace('Right', '右');
}
export function keyShort(code) {
  const l = keyLabel(code);
  return l.length > 5 ? l.slice(0, 4) : l;
}
// 绑定按键（slot=0 主键 / 1 副键）；若冲突则清除原占用动作的所有槽位
export function bindAction(settings, action, code, slot = 0) {
  if (!settings.keys2) settings.keys2 = Object.fromEntries(ACTIONS.map(a => [a.id, '']));
  if (code) {
    for (const a of ACTIONS) {
      if (settings.keys[a.id] === code) settings.keys[a.id] = '';
      if (settings.keys2[a.id] === code) settings.keys2[a.id] = '';
    }
  }
  if (slot === 1) settings.keys2[action] = code || '';
  else settings.keys[action] = code || '';
}
export function actionHasCode(settings, action, code) {
  if (!code || !settings) return false;
  return settings.keys[action] === code || (settings.keys2 && settings.keys2[action] === code);
}