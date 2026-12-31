// ============================================================
//  视图模型：外部 GLB 武器 + 手套手臂 + 真实瞄具（独立武器场景叠加渲染）
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const clamp01 = (v, a, b) => Math.max(a, Math.min(b, v));

export const WEAPON_ORDER = ['k50', 'mp9', 'm890', 'vx47', 'ax338', 'aa12'];
// BUILD 68.7.4：配装负重底座 —— K-50 固定随身手枪（0 负重 / 不可卸下 / Act1 无限备弹），其余武器共用 15 点上限
export const LOADOUT_WEIGHT_LIMIT = 15;
export const FIXED_SIDEARM_ID = 'k50';
export const WEAPON_WEIGHTS = Object.freeze({ k50: 0, mp9: 3, m890: 5, vx47: 6, ax338: 7, aa12: 7 });
export function weaponWeight(id) { return WEAPON_WEIGHTS[id] ?? 0; }
export function loadoutWeight(ids) {
  const seen = new Set();
  let sum = 0;
  for (const id of ids || []) { if (seen.has(id)) continue; seen.add(id); sum += weaponWeight(id); }
  return sum;
}

export const WEAPONS = {
  k50: {
    id: 'k50', cn: 'K-50 制式手枪', short: 'K-50', cls: '手枪 · 半自动', mode: 'semi', weight: 0, fixedSidearm: true, removable: false, infiniteReserve: true,
    file: 'k50_pistol.glb', optic: null, sight: 'iron',
    unlockLv: 0,
    rpm: 300, dmg: 36, headMul: 2.5, pellets: 1, mag: 9, reserve: 45, reload: 1.60, // BUILD 68：基础伤害 42 → 36，其余射击参数不变
    hipSpread: 0.020, adsSpread: 0.0028, moveSpread: 0.018, bloom: 0.007, maxBloom: 0.035,
    recoilPitch: 0.048, recoilYaw: 0.018, kick: 1.0, adsFov: 54, adsTime: 0.16,
    hipPos: [0.185, -0.172, -0.445], hipRot: [0.02, 0.055, -0.015], adsEyeZ: -0.235, flashSize: 0.105,
    desc: '可靠、轻便、弹匣小。升级提升伤害与弹容量。',
  },
  mp9: {
    id: 'mp9', cn: 'MP-9 冲锋枪', short: 'MP-9', cls: '冲锋枪 · 全自动', mode: 'auto', weight: 3,
    file: 'mp9_smg.glb', optic: 'optic_rds.glb', sight: 'rds',
    unlockLv: 2,
    rpm: 760, dmg: 23, headMul: 2.0, pellets: 1, mag: 36, reserve: 216, reload: 1.78,
    hipSpread: 0.021, adsSpread: 0.0042, moveSpread: 0.014, bloom: 0.0032, maxBloom: 0.042,
    recoilPitch: 0.0105, recoilYaw: 0.0048, kick: 0.55, adsFov: 52, adsTime: 0.14,
    hipPos: [0.165, -0.172, -0.365], hipRot: [0.015, 0.02, 0.0], adsEyeZ: -0.195, flashSize: 0.10,
    desc: '高射速近战压制（射速已修正为 760 RPM）。',
  },
  m890: {
    id: 'm890', cn: 'M890 泵动霰弹枪', short: 'M890', cls: '霰弹枪 · 泵动', mode: 'pump', weight: 5,
    file: 'm890_shotgun.glb', optic: null, sight: 'iron',
    unlockLv: 4,
    rpm: 78, dmg: 23, headMul: 1.6, pellets: 15, mag: 8, reserve: 40, reload: 3.00,
    hipSpread: 0.036, adsSpread: 0.016, moveSpread: 0.014, bloom: 0, maxBloom: 0,
    recoilPitch: 0.06, recoilYaw: 0.02, kick: 2.4, adsFov: 57, adsTime: 0.18,
    hipPos: [0.185, -0.185, -0.40], hipRot: [0.015, 0.01, 0.0], adsEyeZ: -0.155, flashSize: 0.17,
    desc: '15 颗弹丸的近距离清场利器，收紧散布可兼顾中距离。',
  },
  aa12: {
    id: 'aa12', cn: 'AA-12 全自动霰弹枪', short: 'AA-12', cls: '霰弹枪 · 全自动', mode: 'auto', weight: 7,
    file: null, optic: null, sight: 'iron',
    unlockLv: 11,
    rpm: 280, dmg: 9, headMul: 1.45, pellets: 12, mag: 12, reserve: 60, reload: 2.98,
    hipSpread: 0.044, adsSpread: 0.024, moveSpread: 0.014, bloom: 0.003, maxBloom: 0.02,
    recoilPitch: 0.036, recoilYaw: 0.02, kick: 1.6, adsFov: 59, adsTime: 0.18,
    hipPos: [0.185, -0.178, -0.455], hipRot: [0.013, 0.012, -0.010], adsEyeZ: -0.145, flashSize: 0.16,
    desc: '12 颗弹丸的弹匣供弹全自动霰弹枪，近距离压制尸群。',
  },
  vx47: {
    id: 'vx47', cn: 'VX-47 突击步枪', short: 'VX-47', cls: '突击步枪 · 全自动', mode: 'auto', weight: 6,
    file: 'vx47_rifle.glb', optic: 'optic_holo.glb', sight: 'holo',
    unlockLv: 7,
    rpm: 620, dmg: 34, headMul: 2.25, pellets: 1, mag: 30, reserve: 150, reload: 2.24,
    hipSpread: 0.026, adsSpread: 0.0022, moveSpread: 0.02, bloom: 0.004, maxBloom: 0.045,
    recoilPitch: 0.017, recoilYaw: 0.0075, kick: 1.25, adsFov: 44, adsTime: 0.2,
    hipPos: [0.175, -0.185, -0.385], hipRot: [0.015, 0.015, 0.0], adsEyeZ: -0.210, flashSize: 0.13,
    desc: '全息瞄具主力步枪，中距离全能。',
  },
  ax338: {
    id: 'ax338', cn: 'AX-338 栓动狙击枪', short: 'AX-338', cls: '狙击步枪 · 栓动 · 8x', mode: 'bolt', weight: 7,
    file: 'ax338_sniper.glb', optic: 'optic_sniper8x.glb', sight: 'scope',
    unlockLv: 9,
    rpm: 44, dmg: 175, headMul: 2.8, pellets: 1, mag: 5, reserve: 25, reload: 3.22,
    hipSpread: 0.06, adsSpread: 0.0004, moveSpread: 0.03, bloom: 0, maxBloom: 0,
    recoilPitch: 0.075, recoilYaw: 0.02, kick: 3.0, adsFov: 46, adsTime: 0.3, scopeZoom: 8,
    hipPos: [0.195, -0.192, -0.41], hipRot: [0.015, 0.01, 0.0], adsEyeZ: -0.150, flashSize: 0.16,
    desc: '真实 3D 高倍光学瞄准镜，举枪贴镜即瞄，一枪定音。',
  },
};

// 每把武器独立升级（Lv1–Lv5）后的实际数值
export function weaponStats(def, lvl) {
  const l = Math.max(1, Math.min(5, lvl | 0));
  return {
    lvl: l,
    dmg: def.dmg * (1 + 0.13 * (l - 1)),
    headMul: def.headMul,
    pellets: def.pellets,
    mag: Math.round(def.mag * (1 + 0.10 * (l - 1))),
    reserveMax: Math.round(def.reserve * (1 + 0.10 * (l - 1))),
    rpm: def.rpm * (1 + 0.04 * (l - 1)),
    reload: def.reload * (1 - 0.06 * (l - 1)),
    kick: def.kick,
  };
}
export function weaponLevelDesc(key, lvl) {
  const d = WEAPONS[key];
  const a = weaponStats(d, lvl), b = weaponStats(d, lvl + 1);
  if (lvl >= 5) return '已满级';
  return `伤害 ${Math.round(a.dmg)}→${Math.round(b.dmg)} · 弹匣 ${a.mag}→${b.mag} · 射速 ${Math.round(a.rpm)}→${Math.round(b.rpm)}`;
}

function makeFlashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  // 柔和炽白核心
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 42);
  gr.addColorStop(0, 'rgba(255,250,232,1)'); gr.addColorStop(0.3, 'rgba(255,208,122,0.78)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 42, 0, 6.29); g.fill();
  // 四向细长星芒（成熟写实 FPS 的小型枪口焰，而不是糊脸的大光团）
  const spike = (angle, len, wid, alpha) => {
    g.save(); g.translate(64, 64); g.rotate(angle);
    const lg = g.createLinearGradient(0, 0, len, 0); lg.addColorStop(0, `rgba(255,240,200,${alpha})`); lg.addColorStop(0.55, `rgba(255,178,80,${alpha * 0.55})`); lg.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = lg; g.beginPath(); g.moveTo(0, -wid); g.lineTo(len, 0); g.lineTo(0, wid); g.closePath(); g.fill(); g.restore();
  };
  spike(0, 62, 4.4, 0.95); spike(Math.PI / 2, 52, 3.8, 0.9); spike(Math.PI, 36, 3.0, 0.7); spike(-Math.PI / 2, 40, 3.2, 0.75);
  spike(0.62, 28, 2.3, 0.65); spike(-0.66, 28, 2.3, 0.65); spike(2.36, 24, 2.1, 0.55); spike(-2.42, 24, 2.1, 0.55);
  return new THREE.CanvasTexture(c);
}


// ---- BUILD 47：枪械战损做旧（物体空间油泥/磨损/划痕/边缘磨白）----
function attachGunWear(m, strength = 1.0) {
  if (!m || !m.isMeshStandardMaterial) return;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBSWear = { value: strength };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBSObjPos;\nvarying vec3 vBSObjNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBSObjPos = position;\nvBSObjNrm = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBSObjPos; varying vec3 vBSObjNrm; uniform float uBSWear;
        float bsHash(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float bsNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          float a=bsHash(i), b=bsHash(i+vec3(1.0,0.0,0.0)), c=bsHash(i+vec3(0.0,1.0,0.0)), d=bsHash(i+vec3(1.0,1.0,0.0));
          float e=bsHash(i+vec3(0.0,0.0,1.0)), g=bsHash(i+vec3(1.0,0.0,1.0)), h=bsHash(i+vec3(0.0,1.0,1.0)), k=bsHash(i+vec3(1.0,1.0,1.0));
          return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(h,k,f.x),f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float bsBig = bsNoise(vBSObjPos * 7.0 + 3.1);
        float bsFine = bsNoise(vBSObjPos * 41.0);
        float bsGrime = smoothstep(0.40, 0.88, bsBig) * 0.62 + smoothstep(0.60, 0.95, bsFine) * 0.28;
        float bsScratch = smoothstep(0.75, 0.94, bsNoise(vec3(vBSObjPos.x * 92.0, vBSObjPos.y * 9.0, vBSObjPos.z * 24.0 + 5.0)))
                        * smoothstep(0.20, 0.76, bsNoise(vBSObjPos * 13.0 + 11.0));
        float bsPat = smoothstep(0.50, 0.88, bsNoise(vBSObjPos * 17.0 + 9.2));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.56, 0.48, 0.38), bsGrime * 0.54 * uBSWear);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.60, 0.72, 0.55) + vec3(0.018, 0.024, 0.012), bsPat * 0.40 * uBSWear);
        // BUILD 55：机油流痕（沿枪身纵向拉长的暗亮条纹）+ 缝隙锈斑，模拟长期雨天执勤的旧枪
        float bsOil = smoothstep(0.50, 0.86, bsNoise(vec3(vBSObjPos.x * 9.0, vBSObjPos.y * 23.0, vBSObjPos.z * 3.6) + 7.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.48, 0.45, 0.40), bsOil * 0.34 * uBSWear);
        float bsRust = smoothstep(0.80, 0.96, bsNoise(vBSObjPos * 31.0 + 51.0)) * smoothstep(0.30, 0.78, bsGrime);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.155, 0.070), bsRust * 0.52 * uBSWear);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.385, 0.34), bsScratch * 0.30 * uBSWear);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float bsOilR = smoothstep(0.50, 0.86, bsNoise(vec3(vBSObjPos.x * 9.0, vBSObjPos.y * 23.0, vBSObjPos.z * 3.6) + 7.0));
        float bsUp = smoothstep(0.55, 0.96, normalize(vBSObjNrm).y);
        roughnessFactor = clamp(roughnessFactor * (0.80 + bsFine * 0.42) + bsGrime * 0.20 * uBSWear - bsScratch * 0.28 * uBSWear - bsOilR * 0.14 * uBSWear - bsUp * 0.11, 0.10, 1.0);
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float bsEdge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.325, 0.29), bsEdge * 0.15 * uBSWear * (0.35 + bsFine * 0.9));
        roughnessFactor = clamp(roughnessFactor - bsEdge * 0.26 * uBSWear * bsFine, 0.07, 1.0);
        // 程序化铸造微坑/拉丝微法线：小幅度扰动并做长度保护，避免法线归一化出现 NaN 污染 Bloom 造成整屏发黑
        float bsM1 = bsNoise(vBSObjPos * 185.0 + 1.3);
        float bsM2 = bsNoise(vBSObjPos * 185.0 + vec3(0.013, 0.009, 0.005) + 1.3);
        float bsM3 = bsNoise(vBSObjPos * 185.0 + vec3(0.007, 0.015, 0.011) + 1.3);
        vec3 bsPert = vec3(bsM1 - bsM2, bsM1 - bsM3, (bsM1 - bsM2) * 0.4) * (0.035 + bsBig * 0.055) * min(uBSWear, 1.5);
        vec3 bsN = normal + bsPert;
        float bsNl = length(bsN);
        if (bsNl > 0.05) normal = bsN / bsNl;
      `);
  };
  m.customProgramCacheKey = () => 'bsGunWear54-' + strength.toFixed(2);
  m.needsUpdate = true;
}

function makeSmokeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  let sd = 9151; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  for (let i = 0; i < 22; i++) {
    const a = R() * 6.283, d = R() * 24, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 16 + R() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${0.20 + R() * 0.14})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---- BUILD 59：枪械 PBR 分层程序化贴图（颗粒/微划痕 Bump、滚花 Bump、糙度斑驳）----
let _gunDetailTex = null;
function gunDetailTextures() {
  if (_gunDetailTex) return _gunDetailTex;
  const S = 128;
  const mk = (fn, repeat) => {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const img = g.createImageData(S, S); const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = fn(x, y); const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, v)); d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.colorSpace = THREE.NoColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
  };
  const hash = (x, y) => { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
  const grain = mk((x, y) => {
    const n = hash(x, y) * 0.55 + hash(x * 0.25, y * 0.25) * 0.45;
    // 稀疏细长划痕（斜向拉丝 + 水平磨痕）
    const sc = Math.abs(Math.sin((x * 0.9 + y * 0.6) * 0.34 + hash(x >> 5, y >> 5) * 9.0));
    const scratch = sc > 0.992 ? 42 : 0;
    return 106 + (n - 0.5) * 64 - scratch;
  }, [4, 4]);
  const knurl = mk((x, y) => {
    // 防滑滚花：双向斜纹交叉的菱形凸点
    const a = Math.sin((x + y) * Math.PI * 0.5), b = Math.sin((x - y) * Math.PI * 0.5);
    const d = Math.pow(Math.abs(a * b), 0.55);
    return 62 + d * 148 + (hash(x, y) - 0.5) * 18;
  }, [3, 3]);
  const roug = mk((x, y) => {
    const n = hash(x * 0.6, y * 0.6) * 0.5 + hash(x * 0.17 + 3, y * 0.17 + 7) * 0.5;
    const streak = Math.sin(x * 0.32 + y * 0.08) * 0.5 + 0.5;
    return 168 + (n - 0.5) * 86 + streak * 32;
  }, [3, 3]);
  _gunDetailTex = { grain, knurl, roug }; return _gunDetailTex;
}

function makeEngravingTexture(text, sub) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(206,196,174,0.92)'; g.textBaseline = 'middle';
  g.font = '700 58px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  g.fillText(text, 14, 52);
  g.font = '500 26px "Arial Narrow", Arial, sans-serif'; g.fillStyle = 'rgba(178,170,152,0.72)';
  g.fillText(sub, 16, 102);
  g.fillRect(14, 78, 470, 2); g.fillRect(14, 8, 96, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---- BUILD 55：枪械程序化细节补件（不改动原插槽/握持坐标） ----
const _detailMatCache = {};
function gunDetailMat(kind) {
  if (_detailMatCache[kind]) return _detailMatCache[kind];
  const d = kind === 'pin' ? { c: 0x4a4f54, m: 0.92, r: 0.38 } : { c: 0x131518, m: 0.90, r: 0.46 };
  const mat = new THREE.MeshStandardMaterial({ color: d.c, metalness: d.m, roughness: d.r, envMapIntensity: 0.95 });
  attachGunWear(mat, kind === 'pin' ? 1.1 : 1.35);
  _detailMatCache[kind] = mat; return mat;
}

// BUILD 65 1.5：现实 Remington 870 战术幽灵环 / AA-12 高塔机瞄 参考重建
//  · 低饱和哑光磷化钢（Parkerized）：深枪灰金属 + 细颗粒磨损 + 适度环境反射，不再塑料灰白
//  · 后照门：钢制底座 + 燕尾夹块 + 内六角横穿锁紧螺钉 + 两侧带减重孔的倒角护翼 + 觇孔圆环 + 风偏鼓轮/高低螺钉
//  · 前准星：楔形斜坡底座（带防滑横槽）+ 两侧前准星护翼 + 窄刃立柱 + 护圈氚光/绿光纤点
function makeParkerMat() {
  const dt = gunDetailTextures();
  const m = new THREE.MeshStandardMaterial({ color: 0x1c2226, metalness: 0.86, roughness: 0.46, envMapIntensity: 0.78, bumpMap: dt.grain, bumpScale: 0.0032 });
  m.name = 'Parkerized_Steel';
  attachGunWear(m, 1.25);
  return m;
}
function makeTritiumMat() {
  return new THREE.MeshStandardMaterial({ color: 0x2d6a42, emissive: 0x55d888, emissiveIntensity: 1.15, roughness: 0.32, metalness: 0.05, envMapIntensity: 0.4 });
}
function _sightExtrude(ptsRel, thick, hole) {
  const sh = new THREE.Shape();
  ptsRel.forEach(([z, y], i) => { if (i === 0) sh.moveTo(z, y); else sh.lineTo(z, y); });
  sh.closePath();
  if (hole) { const h = new THREE.Path(); h.absarc(hole[0], hole[1], hole[2], 0, Math.PI * 2, true); sh.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, steps: 1, curveSegments: 10 });
  // 挤出沿局部 Z，转成沿 X 厚度；形状 (z,y) 映射到世界 (z,y)
  g.rotateY(-Math.PI / 2); g.translate(thick * 0.5, 0, 0); g.computeVertexNormals();
  return g;
}
function buildDetailedIronSights(opts) {
  const { kind = 'm890', rearZ, frontZ, lineY, baseRearY, baseFrontY, ringR = 0.0105, tubeR = 0.0028 } = opts;
  const g = new THREE.Group(); g.name = (kind === 'aa12' ? 'AA12' : 'M890') + '_DetailedIronSights';
  const parker = makeParkerMat(), steel = gunDetailMat('pin'), dark = gunDetailMat('brake'), trit = makeTritiumMat();
  const bx = (w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0, par = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); par.add(m); return m; };
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, par = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); par.add(m); return m; };
  const isAA = kind === 'aa12';
  const rw = isAA ? 0.0365 : 0.036; // 后座宽度（BUILD 65 收窄 AA-12 机瞄轮廓，举镜不堵屏）
  // ===== 后照门 =====
  // 燕尾夹块 + 上部基座（带倒角压边）
  bx(rw, 0.012, 0.052, 0, baseRearY + 0.006, rearZ, parker);
  bx(rw * 0.86, 0.008, 0.044, 0, baseRearY + 0.0155, rearZ, parker);
  bx(rw * 0.62, 0.006, 0.036, 0, baseRearY + 0.0215, rearZ, parker);
  for (const sx of [-1, 1]) {
    bx(0.0032, 0.0036, 0.050, sx * (rw * 0.5 - 0.0008), baseRearY + 0.0138, rearZ, steel);
    // 夹块内六角锁紧螺栓 + 螺母
    const nut = add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.006, 6), steel, sx * (rw * 0.5 + 0.0035), baseRearY + 0.0055, rearZ - 0.006, 0, 0, Math.PI / 2);
    const washer = add(new THREE.CylinderGeometry(0.0046, 0.0046, 0.009, 12), dark, sx * (rw * 0.5 + 0.002), baseRearY + 0.0055, rearZ - 0.006, 0, 0, Math.PI / 2);
  }
  const crossBolt = add(new THREE.CylinderGeometry(0.0046, 0.0046, rw + 0.020, 12), steel, 0, baseRearY + 0.0055, rearZ - 0.006, 0, 0, Math.PI / 2);
  // 两侧护翼（带减重圆孔，斜切前缘；顶部略高于觇孔环）
  const earTopY = lineY + ringR + (isAA ? 0.0062 : 0.0078);
  const earH = earTopY - baseRearY;
  const rearProf = [[-0.021, 0.0], [0.021, 0.0], [0.022, 0.019], [0.014, earH * 0.70], [0.006, earH], [-0.005, earH + 0.0025], [-0.014, earH * 0.78], [-0.022, 0.034]];
  const earHole = [0.001, earH * 0.57, isAA ? 0.0050 : 0.0048];
  const rearEarGeo = _sightExtrude(rearProf, isAA ? 0.0058 : 0.0058, earHole);
  const earX = ringR + (isAA ? 0.0072 : 0.0074);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(rearEarGeo, parker); ear.position.set(sx * earX, baseRearY, rearZ); g.add(ear);
    // 护翼外侧加强筋/倒角高光
    bx(0.0022, earH * 0.48, 0.0034, sx * (earX + (isAA ? 0.0034 : 0.0031)), baseRearY + earH * 0.32, rearZ + 0.015, steel, -0.42, 0, 0);
  }
  // 幽灵环觇孔（钢环 + 外压圈）
  const ring = add(new THREE.TorusGeometry(ringR, tubeR, 10, 30), parker, 0, lineY, rearZ);
  ring.name = (isAA ? 'AA12' : 'M890') + '_GhostRing';
  const ringRim = add(new THREE.TorusGeometry(ringR + tubeR * 1.35, tubeR * 0.48, 8, 30), steel, 0, lineY, rearZ);
  // 高低调节螺钉（机座左侧顶部）+ 右侧风偏鼓轮（滚花环槽）
  const elev = add(new THREE.CylinderGeometry(0.0048, 0.0050, 0.0065, 14), steel, -rw * 0.27, baseRearY + 0.0275, rearZ + 0.002);
  bx(0.0068, 0.0016, 0.0012, -rw * 0.27, baseRearY + 0.0312, rearZ + 0.002, dark);
  const knob = add(new THREE.CylinderGeometry(0.0074, 0.0074, 0.014, 16), parker, rw * 0.5 + 0.010, baseRearY + 0.021, rearZ - 0.005, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.0075, 0.0009, 5, 16), steel, rw * 0.5 + 0.005 + i * 0.0045, baseRearY + 0.021, rearZ - 0.005, 0, Math.PI / 2, 0);
  add(new THREE.CylinderGeometry(0.0048, 0.0048, 0.0035, 12), steel, rw * 0.5 + 0.0185, baseRearY + 0.021, rearZ - 0.005, 0, 0, Math.PI / 2);
  // ===== 前准星 =====
  const fw = isAA ? 0.042 : 0.032;
  // 斜坡底座（楔形挤出体）
  const rampProf = [[-0.030, 0.0], [0.030, 0.0], [0.026, 0.008], [0.012, 0.021], [-0.004, 0.024], [-0.022, 0.010]];
  const rampGeo = _sightExtrude(rampProf, fw, null);
  const ramp = new THREE.Mesh(rampGeo, parker); ramp.position.set(0, baseFrontY, frontZ); g.add(ramp);
  // 斜坡上的防滑横槽/阶梯散热槽
  for (let i = 0; i < 3; i++) bx(fw * 0.66, 0.0016, 0.0026, 0, baseFrontY + 0.0248 - i * 0.0038, frontZ - 0.002 + i * 0.0078, dark, 0.35, 0, 0);
  // 底座横向锁紧销 + 两侧螺钉
  add(new THREE.CylinderGeometry(0.0040, 0.0040, fw + 0.012, 10), steel, 0, baseFrontY + 0.0078, frontZ + 0.018, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.006, 6), steel, sx * (fw * 0.5 + 0.003), baseFrontY + 0.0078, frontZ + 0.018, 0, 0, Math.PI / 2);
  // 前护翼（窄高倒角钢耳，护住准星柱）
  const fEarTop = lineY + (isAA ? 0.015 : 0.0115);
  const fEarH = fEarTop - (baseFrontY + 0.014);
  const fProf = [[-0.013, 0.0], [0.013, 0.0], [0.0135, 0.013], [0.007, fEarH * 0.68], [0.0025, fEarH], [-0.003, fEarH + 0.002], [-0.008, fEarH * 0.72], [-0.0135, 0.016]];
  const fEarGeo = _sightExtrude(fProf, isAA ? 0.0060 : 0.0056, [0.001, fEarH * 0.55, isAA ? 0.0038 : 0.0033]);
  const fEarX = isAA ? 0.0120 : 0.0108;
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(fEarGeo, parker); e.position.set(sx * fEarX, baseFrontY + 0.014, frontZ); g.add(e); }
  // 准星立柱（窄刃 + 顶部微圆倒角）
  const postBot = baseFrontY + 0.016, postTop = lineY + 0.0048, postH = postTop - postBot;
  bx(0.0034, postH, 0.0080, 0, (postBot + postTop) / 2, frontZ + 0.002, steel);
  bx(0.0044, 0.0042, 0.0092, 0, postBot + 0.001, frontZ + 0.002, parker);
  bx(0.0026, 0.0040, 0.0072, 0, postTop - 0.0012, frontZ + 0.002, steel);
  // 氚光/绿光纤瞄准点（朝射手的球体 + 金属护圈）
  add(new THREE.SphereGeometry(isAA ? 0.0026 : 0.0024, 10, 8), trit, 0, lineY, frontZ + 0.0064);
  add(new THREE.TorusGeometry(isAA ? 0.0034 : 0.0031, 0.00075, 6, 14), steel, 0, lineY, frontZ + 0.0060);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  return g;
}

function addGunDetailParts(root, id, def) {
  const isPistol = id === 'k50', isShotgun = id === 'm890' || id === 'aa12';
  const brakeMat = gunDetailMat('brake'), pinMat = gunDetailMat('pin');
  // 1) 枪口装置：真实开口+散热槽的制退器/消焰器（替代原先光秃秃的枪管切口）
  const mz = root.getObjectByName('Muzzle_Socket');
  if (mz) {
    const g = new THREE.Group(); g.name = 'GS_MuzzleBrake';
    const pos = mz.position.clone();
    const rad = isPistol ? 0.0105 : (isShotgun ? 0.017 : 0.0145);
    const len = isPistol ? 0.030 : (isShotgun ? 0.050 : 0.062);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.94, rad, len, 14, 1, false), brakeMat);
    body.rotation.x = Math.PI / 2; body.position.set(0, 0, -len * 0.48); g.add(body);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.12, rad * 1.12, len * 0.18, 14), brakeMat);
    collar.rotation.x = Math.PI / 2; collar.position.set(0, 0, -len * 0.12); g.add(collar);
    const nSlots = isPistol ? 2 : 3;
    for (let i = 0; i < nSlots; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.01, 0.0016, 6, 14), brakeMat);
      ring.position.set(0, 0, -len * (0.32 + i * 0.22)); g.add(ring);
      const notch = new THREE.Mesh(new THREE.BoxGeometry(rad * 2.16, rad * 0.28, len * 0.075), pinMat);
      notch.position.set(0, rad * 0.55, -len * (0.42 + i * 0.2)); notch.rotation.x = 0.0; g.add(notch);
    }
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.48, rad * 0.48, 0.002, 12), new THREE.MeshBasicMaterial({ color: 0x030404 }));
    bore.rotation.x = Math.PI / 2; bore.position.set(0, 0, -len * 0.985); g.add(bore);
    g.position.copy(pos); root.add(g);
  }
  // 2) 机匣销钉 / 螺栓头：围绕抛壳窗周围布置（贴右机匣外表面，真实 QD 销钉细节）
  const ej = root.getObjectByName('Eject_Socket');
  if (ej && !isPistol) {
    const p = ej.position;
    const pinGeo = new THREE.CylinderGeometry(isShotgun ? 0.0058 : 0.0048, isShotgun ? 0.0058 : 0.0048, 0.007, 10);
    pinGeo.rotateZ(Math.PI / 2);
    for (const [dx, dy, dz] of [[0.008, -0.022, 0.060], [0.008, -0.022, 0.112], [0.006, -0.006, 0.044]]) {
      const pin = new THREE.Mesh(pinGeo, pinMat); pin.name = 'GS_ReceiverPin';
      pin.position.set(p.x + dx, p.y + dy, p.z + dz); root.add(pin);
    }
  }
  // 3) 狙击枪：拉机柄球头与枪管散热槽护套（AX-338 位于枪身右侧的栓动细节）
  if (id === 'ax338') {
    const knob = root.getObjectByName('Sniper_BoltKnob'); if (knob) knob.visible = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0118, 0.0128, 0.14, 12, 1, false), brakeMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.026, -0.70); root.add(barrel);
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.0130, 0.0015, 5, 12), pinMat); r.position.set(0, 0.026, -0.655 - i * 0.028); root.add(r);
      // 护木/枪管散热槽：每道环之间嵌深色长槽，侧面可见真实开槽层次
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0042, 0.010), pinMat); slot.position.set(0, 0.038, -0.655 - i * 0.028); root.add(slot);
    }
  }
  // 4) BUILD 59 硬表面细节：机匣刻字牌、螺丝/销钉、顶面雨夜水膜、护木散热槽
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const sz = new THREE.Vector3(); box.getSize(sz); const ctr = new THREE.Vector3(); box.getCenter(ctr);
  // 4b) 额外螺丝/销钉：护木/扳机护圈附近 2 颗内六角螺栓
  const hexGeo = new THREE.CylinderGeometry(isShotgun ? 0.0042 : 0.0034, isShotgun ? 0.0042 : 0.0034, 0.005, 6); hexGeo.rotateZ(Math.PI / 2);
  for (const dz of [-0.055, 0.085]) {
    const pin = new THREE.Mesh(hexGeo, pinMat); pin.name = 'GS_HexScrew';
    pin.position.set(box.max.x - 0.006, ctr.y + (dz < 0 ? 0.022 : -0.018), ctr.z + dz); root.add(pin);
  }
  // 4c) 散热槽：步枪/狙击/冲锋枪护木两侧 5 道斜向长槽（深色凹槽 + 边缘倒角高光）
  if (!isPistol && !isShotgun) {
    const slotMat = gunDetailMat('brake');
    const slotGeo = new THREE.BoxGeometry(0.0016, 0.0065, 0.026);
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) {
      const sl = new THREE.Mesh(slotGeo, slotMat); sl.name = 'GS_VentSlot';
      sl.position.set(ctr.x + sx * (sz.x * 0.30), ctr.y + 0.004, ctr.z - 0.10 - i * 0.030);
      sl.rotation.x = 0.42; root.add(sl);
    }
  }
  // BUILD 61：不再使用任何浮在枪身/镜筒外的透明平面贴片；雨夜湿膜由材质 Roughness/Normal 实现

}
// 瞄具细节：仅 AX-338 狙击镜添加贴筒调节旋钮与刻度环；全息/红点瞄具保持净空，不在窗口前加任何遮挡件
// BUILD 67 1.4：VX-47 全息镜窗下半遮挡根治 —— GLB 外壳/内衬把镜窗下 1/3 用实体面封死（从上位射线可见 y>0.0266 全为实心），
// 在加载期按出瞳窗口体积裁掉挡在镜窗内的 Gunmetal/Gunmetal_Dark 内外填充三角面，保留外框/侧壁，镜窗真正上下通透。
function carveVX47HoloAperture(root) {
  // BUILD 67.5：扩大裁切体积到镜窗玻璃下沿以下（y≥0.010）与内框侧壁 x±0.0176，并覆盖全部不透明子网格，
  // 清掉 BUILD 67 残留的镜窗底部 U 形内衬/前唇（Gunmetal + Gunmetal_Dark 等），保留外框 x≥0.0195 的壳体厚度。
  const meshes = [];
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.material) return;
    const nm = o.name || '';
    if (/Glass|Reticle/i.test(nm) || o.material.transparent) return;
    meshes.push(o);
  });
  const AX = 0.0180, AY0 = 0.0100, AY1 = 0.0460, AZ0 = -0.0500, AZ1 = 0.0350;
  const CX = 0.0176, CY0 = 0.0105, CY1 = 0.0455, CZ0 = -0.0495, CZ1 = 0.0340;
  for (const mesh of meshes) {
    const geo = mesh.geometry; if (!geo || !geo.attributes || !geo.attributes.position) continue;
    const src = geo.index ? (geo.toNonIndexed ? geo.toNonIndexed() : geo) : geo;
    const pos = src.attributes.position; const triCount = Math.floor(pos.count / 3);
    if (!triCount) continue;
    const keepTris = [];
    const inApertureAll = (x, y, z) => (x >= -AX && x <= AX && y >= AY0 && y <= AY1 && z >= AZ0 && z <= AZ1);
    const inApertureCentroid = (x, y, z) => (Math.abs(x) <= CX && y >= CY0 && y <= CY1 && z >= CZ0 && z <= CZ1);
    const inFrontLip = (x, y, z) => (Math.abs(x) <= AX && y >= 0.010 && y <= 0.030 && z <= -0.03);
    let removed = 0;
    for (let t = 0; t < triCount; t++) {
      let cx = 0, cy = 0, cz = 0; let allA = true, allF = true;
      for (let k = 0; k < 3; k++) {
        const i = t * 3 + k; const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        cx += x; cy += y; cz += z;
        if (!inApertureAll(x, y, z)) allA = false;
        if (!inFrontLip(x, y, z)) allF = false;
      }
      cx /= 3; cy /= 3; cz /= 3;
      if (allA || allF || inApertureCentroid(cx, cy, cz)) { removed++; continue; }
      keepTris.push(t);
    }
    if (!removed) continue;
    if (!keepTris.length) { mesh.visible = false; continue; }
    const newPos = new Float32Array(keepTris.length * 9);
    for (let ti = 0; ti < keepTris.length; ti++) for (let k = 0; k < 3; k++) {
      const oi = keepTris[ti] * 3 + k;
      newPos[ti * 9 + k * 3] = pos.getX(oi); newPos[ti * 9 + k * 3 + 1] = pos.getY(oi); newPos[ti * 9 + k * 3 + 2] = pos.getZ(oi);
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
    if (src.attributes.uv) {
      const suv = src.attributes.uv; const nuv = new Float32Array(keepTris.length * 6);
      for (let ti = 0; ti < keepTris.length; ti++) for (let k = 0; k < 3; k++) { const oi = keepTris[ti] * 3 + k; nuv[ti * 6 + k * 2] = suv.getX(oi); nuv[ti * 6 + k * 2 + 1] = suv.getY(oi); }
      ng.setAttribute('uv', new THREE.BufferAttribute(nuv, 2));
    }
    if (src.attributes.normal) {
      const sn = src.attributes.normal; const nn = new Float32Array(keepTris.length * 9);
      for (let ti = 0; ti < keepTris.length; ti++) for (let k = 0; k < 3; k++) { const oi = keepTris[ti] * 3 + k; nn[ti * 9 + k * 3] = sn.getX(oi); nn[ti * 9 + k * 3 + 1] = sn.getY(oi); nn[ti * 9 + k * 3 + 2] = sn.getZ(oi); }
      ng.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    } else ng.computeVertexNormals();
    try { ng.computeBoundingSphere(); ng.computeBoundingBox(); } catch (e) { }
    mesh.geometry = ng;
    if (src !== geo) try { src.dispose(); } catch (e) { }
  }
}
function addOpticDetailParts(opticScene, root, id) {
  if (!opticScene || id !== 'ax338') return;
  opticScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(opticScene); const sz = new THREE.Vector3(); box.getSize(sz); const ctr = new THREE.Vector3(); box.getCenter(ctr);
  const knurl = gunDetailTextures().knurl;
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x24282c, metalness: 0.82, roughness: 0.46, envMapIntensity: 0.9, bumpMap: knurl, bumpScale: 0.018 });
  attachGunWear(knobMat, 1.1);
  const kr = Math.max(0.007, Math.min(0.012, sz.y * 0.14));
  const knobGeo = new THREE.CylinderGeometry(kr, kr, 0.014, 18);
  const topK = new THREE.Mesh(knobGeo, knobMat); topK.name = 'GS_ScopeTurretTop';
  topK.position.set(0, box.max.y + 0.004, ctr.z + 0.006); opticScene.add(topK);
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(kr * 0.55, kr * 0.55, 0.003, 14), gunDetailMat('pin')); topCap.position.set(0, box.max.y + 0.012, ctr.z + 0.006); opticScene.add(topCap);
  const sideK = new THREE.Mesh(knobGeo, knobMat); sideK.name = 'GS_ScopeTurretSide';
  sideK.rotation.z = Math.PI / 2; sideK.position.set(box.max.x + 0.005, ctr.y + 0.004, ctr.z + 0.008); opticScene.add(sideK);
  const ringMat = gunDetailMat('pin');
  const rr = Math.max(0.010, Math.min(sz.x, sz.y) * 0.27);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.0010, 5, 22), ringMat);
    ring.position.set(ctr.x, ctr.y, ctr.z - 0.055 + i * 0.026); opticScene.add(ring);
  }
}

// ============================================================
// BUILD 63 · AA-12 独立全自动霰弹枪模型（彻底取代与 M890 共用的泵动模型）
//  · 方盒机匣 + 顶部拉机柄 + 大弹鼓直供 + 散热护筒 + 全自动霰弹枪枪口制退器 + 折托
//  · 无侧挂弹壳架、无泵动护木、无管状弹仓，与 M890 一眼可分
// ============================================================
function buildAA12Model() {
  const root = new THREE.Group(); root.name = 'AA12_Root';
  // BUILD 63：程序化枪钢磨损贴图（细划痕 + 边缘露钢 + 雨渍），让程序化 AA-12 在冷光下有真实层次而不是一块死黑
  const wearTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#c9cfd2'; g.fillRect(0, 0, 256, 256);
    let sd = 9137; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (let i = 0; i < 160; i++) { g.strokeStyle = R() < 0.6 ? `rgba(40,44,48,${0.10 + R() * 0.20})` : `rgba(235,240,244,${0.14 + R() * 0.26})`; g.lineWidth = 0.6 + R() * 1.1; const x = R() * 256, y = R() * 256, l = 6 + R() * 38; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (R() - 0.5) * 3); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(60,64,66,0.16)' : 'rgba(230,235,238,0.13)'; const s = 0.6 + R() * 1.6; g.fillRect(R() * 256, R() * 256, s, s); }
    for (let i = 0; i < 14; i++) { const gr = g.createLinearGradient(0, R() * 256, 0, R() * 256 + 30); gr.addColorStop(0, 'rgba(30,26,22,0)'); gr.addColorStop(1, `rgba(30,26,22,${0.10 + R() * 0.12})`); g.fillStyle = gr; g.fillRect(R() * 256, 0, 2 + R() * 7, 256); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); t.anisotropy = 4; return t;
  })();
  // BUILD 63：材质自带明度层级且标记 aa12Own，避免被通用 GLB 调色规则（Satin_Steel×0.45 / attachGunWear）二次压黑
  // BUILD 64 1.3：低饱和哑光枪铁灰 —— 抬升基色明度并保留金属度/磨损高光，避免低画质与背光下黑成一块平板
  const matGun = new THREE.MeshStandardMaterial({ color: 0x3f474c, map: wearTex, bumpMap: wearTex, bumpScale: 0.0045, roughness: 0.56, metalness: 0.74, envMapIntensity: 0.88 }); matGun.name = 'AA12_Gunmetal';
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x6d777d, map: wearTex, bumpMap: wearTex, bumpScale: 0.002, roughness: 0.44, metalness: 0.82, envMapIntensity: 0.95 }); matSteel.name = 'AA12_Steel';
  const matPoly = new THREE.MeshStandardMaterial({ color: 0x2d3437, map: wearTex, bumpMap: wearTex, bumpScale: 0.008, roughness: 0.80, metalness: 0.10, envMapIntensity: 0.55 }); matPoly.name = 'AA12_Polymer';
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x2b3033, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.45 }); matRubber.name = 'AA12_Grip';
  const matDark = new THREE.MeshStandardMaterial({ color: 0x20262a, roughness: 0.70, metalness: 0.24, envMapIntensity: 0.42 }); matDark.name = 'AA12_Recess';
  const matBrass = new THREE.MeshStandardMaterial({ color: 0x9c7a3c, roughness: 0.40, metalness: 0.82, envMapIntensity: 0.85 }); matBrass.name = 'AA12_Brass';
  const matRed = new THREE.MeshStandardMaterial({ color: 0x7a2620, roughness: 0.58, metalness: 0.08, envMapIntensity: 0.45 }); matRed.name = 'AA12_HullRed';
  for (const mm of [matGun, matSteel, matPoly, matRubber, matDark, matBrass, matRed]) { mm.userData.aa12Own = true; }
  const add = (geo, mat, x, y, z, name, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (name) m.name = name; parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, name, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, name, parent);
  const cyl = (rt, rb, h, seg, mat, x, y, z, name, parent) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, name, parent);
  const rotZ = (m, a) => { m.rotation.z = a; return m; };
  const rotX = (m, a) => { m.rotation.x = a; return m; };
  const rotY = (m, a) => { m.rotation.y = a; return m; };
  // BUILD 66 1.4：AA-12 去大盒子感专用几何辅助 —— 倒角八边棱柱（沿 Z 挤出）与侧面轮廓挤出（真倒角 + 可开减重孔）
  const chamferPrism = (w, h, len, ch, mat, x, y, z, name, parent = root) => {
    const hw = w / 2, hh = h / 2, c = Math.min(ch, hw * 0.82, hh * 0.82);
    const sh = new THREE.Shape();
    sh.moveTo(-hw + c, -hh); sh.lineTo(hw - c, -hh); sh.lineTo(hw, -hh + c); sh.lineTo(hw, hh - c);
    sh.lineTo(hw - c, hh); sh.lineTo(-hw + c, hh); sh.lineTo(-hw, hh - c); sh.lineTo(-hw, -hh + c); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, steps: 1, curveSegments: 2 });
    g.translate(0, 0, -len / 2); g.translate(x, y, z);
    return add(g, mat, 0, 0, 0, name, parent);
  };
  const sideProfile = (pts, holes, width, bevel, mat, x, y, z, name, parent = root) => {
    const sh = new THREE.Shape();
    pts.forEach((q, i) => { if (i === 0) sh.moveTo(q[0], q[1]); else sh.lineTo(q[0], q[1]); });
    sh.closePath();
    for (const hp of (holes || [])) {
      const path = new THREE.Path();
      hp.forEach((q, i) => { if (i === 0) path.moveTo(q[0], q[1]); else path.lineTo(q[0], q[1]); });
      path.closePath(); sh.holes.push(path);
    }
    const depth = Math.max(0.004, width - 2 * bevel);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1, curveSegments: 2 });
    g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); g.translate(x, y, z);
    return add(g, mat, 0, 0, 0, name, parent);
  };

  // ---- 1) BUILD 66 1.4：倒角收腰机匣（侧面轮廓挤出 + 真 45° 倒角边缘，不再是一块方盒） ----
  // 侧面轮廓带前后斜切、腰线收束与底部弹鼓井过渡；宽度 0.058 + 2×0.0045 真倒角 = 约 0.067m
  sideProfile([
    [-0.228, 0.070], [-0.233, 0.052], [-0.216, 0.023], [-0.186, 0.014],
    [-0.140, 0.014], [-0.108, 0.021], [-0.070, 0.016], [0.108, 0.016],
    [0.160, 0.021], [0.192, 0.019], [0.224, 0.033], [0.233, 0.058],
    [0.228, 0.074], [0.206, 0.086], [0.158, 0.089], [0.106, 0.083],
    [0.052, 0.086], [-0.006, 0.079], [-0.066, 0.085], [-0.132, 0.084],
    [-0.192, 0.091], [-0.222, 0.082],
  ], [], 0.058, 0.0045, matGun, 0, 0, 0, 'AA12_ReceiverBody');
  // 上机匣防尘盖：八边倒角长条 + 前后斜肩，压住机匣顶部并承接皮卡汀尼导轨
  // 上机匣防尘盖：哑光聚合物深色窄体 + 两侧露钢倒角压条 + 纵向凹槽（ADS 下不再是一大片反光平面）
  chamferPrism(0.048, 0.015, 0.408, 0.0062, matPoly, 0, 0.092, -0.004, 'AA12_UpperReceiver');
  for (const sx of [-1, 1]) {
    box(0.006, 0.006, 0.390, matGun, sx * 0.0235, 0.0985, -0.004, 'AA12_UpperChamferRail');
    box(0.003, 0.003, 0.118, matDark, sx * 0.012, 0.1002, -0.105, 'AA12_UpperVentGroove');
  }
  chamferPrism(0.046, 0.011, 0.068, 0.005, matGun, 0, 0.086, -0.207, 'AA12_UpperFrontShoulder');
  chamferPrism(0.046, 0.010, 0.054, 0.005, matPoly, 0, 0.083, 0.206, 'AA12_UpperRearShoulder');
  // 后部机匣斜肩与照门底座过渡（ADS 近景收口，遮住平直大端面）
  box(0.056, 0.018, 0.024, matGun, 0, 0.070, 0.236, 'AA12_RearReceiverCap');
  // 机匣两侧收腰凹面 + 斜切加强筋（侧视形成明暗收束，削弱大盒子体量）
  for (const sx of [-1, 1]) {
    box(0.0036, 0.026, 0.145, matDark, sx * 0.0338, 0.048, 0.078, 'AA12_ReceiverWaistRecess');
    box(0.0042, 0.006, 0.196, matSteel, sx * 0.0342, 0.072, -0.034, 'AA12_ReceiverRib');
    const wb1 = box(0.0042, 0.007, 0.120, matGun, sx * 0.0342, 0.037, -0.050, 'AA12_ReceiverWaistBevelA'); wb1.rotation.x = sx * 0.045;
    const wb2 = box(0.0042, 0.006, 0.092, matSteel, sx * 0.0338, 0.060, 0.142, 'AA12_ReceiverWaistBevelB'); wb2.rotation.x = -sx * 0.055;
    box(0.0036, 0.008, 0.24, matDark, sx * 0.0336, 0.024, 0.020, 'AA12_ReceiverLowerCut');
    for (const zz of [-0.175, -0.115, -0.040, 0.100, 0.190]) {
      const pin = cyl(0.0040, 0.0040, 0.006, 10, matSteel, sx * 0.0340, 0.058, zz, 'AA12_Pin'); pin.rotation.z = Math.PI / 2;
    }
  }
  // 右侧抛壳窗（深色凹槽 + 抛壳挡块）
  box(0.006, 0.024, 0.095, matDark, 0.0328, 0.067, -0.045, 'AA12_EjectionPort');
  box(0.004, 0.019, 0.062, matSteel, 0.0350, 0.067, -0.045, 'AA12_BoltInPort');
  box(0.006, 0.006, 0.105, matGun, 0.0370, 0.084, -0.045, 'AA12_EjectionDeflector');
  add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.005, 12), matSteel, 0.036, 0.067, -0.098, 'Eject_Socket').rotation.z = Math.PI / 2;
  // 机匣顶部 picatinny 导轨（基座 + 齿块）
  box(0.032, 0.010, 0.40, matGun, 0, 0.106, -0.005, 'AA12_TopRailBase');
  for (let i = 0; i < 19; i++) box(0.036, 0.006, 0.011, matSteel, 0, 0.1135, -0.185 + i * 0.0205, 'AA12_RailTooth');
  // 机匣前部散热护罩
  chamferPrism(0.066, 0.078, 0.018, 0.010, matGun, 0, 0.052, -0.221, 'AA12_FrontTrunnion');
  for (const sx of [-1, 1]) for (const yy of [0.032, 0.048, 0.064]) box(0.003, 0.007, 0.028, matDark, sx * 0.031, yy, -0.237, 'AA12_FrontVent');

  // ---- 2) 顶部拉机柄（AA-12 独特的长行程顶置拉机柄，换弹/空仓时后拉） ----
  const ch = new THREE.Group(); ch.name = 'AA12_ChargingHandle';
  const chArm = box(0.014, 0.010, 0.090, matSteel, 0, 0.121, -0.010, 'AA12_ChargingArm', ch);
  const chKnob = box(0.043, 0.013, 0.020, matDark, 0, 0.128, 0.030, 'AA12_ChargingKnob', ch);
  box(0.016, 0.004, 0.016, matSteel, 0, 0.126, 0.030, 'AA12_ChargingLatch', ch);
  root.add(ch);

  // ---- 3) 枪管 / 分段式散热护木 / 独立枪管套环 / 大型霰弹制退器 ----
  // 内层枪管与隔热内套
  add(new THREE.CylinderGeometry(0.0146, 0.0146, 0.302, 14), matSteel, 0, 0.066, -0.372, 'AA12_BarrelInner').rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.0238, 0.0248, 0.235, 10), matDark, 0, 0.066, -0.355, 'AA12_HandguardInnerShroud').rotation.x = Math.PI / 2;
  // 独立枪管套环（机匣/护木交界 + 护木前端，带锁紧螺栓与真实凸缘）
  const collarRear = add(new THREE.CylinderGeometry(0.0365, 0.0375, 0.030, 14), matSteel, 0, 0.066, -0.246, 'AA12_BarrelCollar'); collarRear.rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.0368, 0.0032, 6, 18), matGun, 0, 0.066, -0.232, 'AA12_BarrelCollarFlange');
  add(new THREE.TorusGeometry(0.0358, 0.0030, 6, 18), matGun, 0, 0.066, -0.261, 'AA12_BarrelCollarFrontEdge');
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.007, 6), matDark, sx * 0.0362, 0.066, -0.246, 'AA12_BarrelCollarBolt').rotation.z = Math.PI / 2;
  const collarFront = add(new THREE.CylinderGeometry(0.0310, 0.0320, 0.022, 12), matSteel, 0, 0.066, -0.481, 'AA12_BarrelCollarFront'); collarFront.rotation.x = Math.PI / 2;
  // 三段式八边护木（每段独立壳体，段间留真实散热开口，不再是整根连续圆筒）
  const hgCenters = [-0.289, -0.369, -0.449], hgLen = 0.064;
  for (let si = 0; si < hgCenters.length; si++) {
    const zc = hgCenters[si];
    const sh = add(new THREE.CylinderGeometry(0.0286, 0.0292, hgLen, 8, 1, true), si === 2 ? matSteel : matGun, 0, 0.066, zc, 'AA12_HandguardSeg' + (si + 1)); sh.rotation.x = Math.PI / 2; sh.rotation.y = 0;
    // 分段护木两侧 + 顶部散热槽（深色内凹，绕枪管 8 个方位随机布 5 条长槽）
    const slotAngles = [-1.96, -1.33, -0.66, 0.0, 0.66, 1.33, 1.96];
    for (let ai = 0; ai < slotAngles.length; ai++) {
      const a = slotAngles[ai] + (si % 2 ? 0.08 : -0.05), rrS = 0.0297;
      const sx = Math.cos(a) * rrS, sy = Math.sin(a) * rrS;
      const slot = box(0.0105, 0.0042, 0.028, matDark, sx, 0.066 + sy, zc + (ai % 2 ? 0.007 : -0.007), 'AA12_HandguardVentSlot');
      slot.rotation.z = a + Math.PI / 2;
    }
    // 分段端环
    add(new THREE.TorusGeometry(0.0296, 0.0028, 6, 14), matSteel, 0, 0.066, zc - hgLen / 2 + 0.002, 'AA12_ShroudRing');
    add(new THREE.TorusGeometry(0.0296, 0.0028, 6, 14), matSteel, 0, 0.066, zc + hgLen / 2 - 0.002, 'AA12_ShroudRing');
  }
  // 段间金属连接桥（保留通透散热间隙）
  for (const zz of [-0.329, -0.409]) for (const aa of [-0.9, 0.9, Math.PI]) {
    const br = box(0.006, 0.007, 0.018, matGun, Math.cos(aa) * 0.026, 0.066 + Math.sin(aa) * 0.026, zz, 'AA12_ShroudBridge'); br.rotation.z = aa + Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.0148, 0.0148, 0.160, 14), matSteel, 0, 0.066, -0.535, 'AA12_Barrel').rotation.x = Math.PI / 2;
  // 大直径方齿霰弹制退器（三道泄气槽）
  add(new THREE.CylinderGeometry(0.0295, 0.0305, 0.070, 10), matGun, 0, 0.066, -0.595, 'AA12_MuzzleBrake').rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const g = add(new THREE.TorusGeometry(0.0302, 0.0024, 6, 12), matSteel, 0, 0.066, -0.574 - i * 0.021, 'AA12_BrakePortRing');
    for (const sx of [-1, 1]) box(0.004, 0.020, 0.009, matDark, sx * 0.0288, 0.066, -0.580 - i * 0.021, 'AA12_BrakeSlot');
  }
  add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.004, 12), matDark, 0, 0.066, -0.632, 'AA12_Bore');
  const muzzleSocket = new THREE.Object3D(); muzzleSocket.name = 'Muzzle_Socket'; muzzleSocket.position.set(0, 0.066, -0.638); root.add(muzzleSocket);

  // ---- 4) AA-12 大弹鼓（盒式供弹塔 + 侧向圆鼓 + 卷簧盖 + 放射加强筋） ----
  // BUILD 63：全部鼓体元素统一以 DY=-0.104 / DZ=-0.045 同心（上一轮鼓体 y=-0.112 与鼓面 y=-0.150 错位导致“浮空齿轮”）
  const mag = new THREE.Group(); mag.name = 'P_Mag_AA12_Drum';
  const DY = -0.104, DZ = -0.045;
  // 供弹塔 → 弹鼓插槽过渡结构（八边倒角塔身 + 宽肩鞍座 + 锁紧压板/加强筋，不再是方盒直插圆鼓）
  chamferPrism(0.044, 0.080, 0.126, 0.010, matPoly, 0, -0.018, DZ, 'AA12_FeedTower', mag);
  chamferPrism(0.056, 0.024, 0.122, 0.009, matGun, 0, 0.008, DZ, 'AA12_FeedCollar', mag);
  chamferPrism(0.102, 0.030, 0.116, 0.014, matPoly, 0, -0.054, DZ, 'AA12_DrumSaddle', mag);
  chamferPrism(0.088, 0.010, 0.102, 0.007, matGun, 0, -0.068, DZ, 'AA12_DrumSaddlePlate', mag);
  for (const sx of [-1, 1]) {
    // 供弹塔侧面凹槽 + 锁扣 + 鞍座三角加强筋 + 固定螺栓
    box(0.004, 0.036, 0.068, matDark, sx * 0.0232, -0.016, DZ, 'AA12_FeedSlot', mag);
    box(0.006, 0.014, 0.022, matSteel, sx * 0.0255, -0.008, DZ + 0.042, 'AA12_FeedLatch', mag);
    const gus = box(0.005, 0.032, 0.040, matSteel, sx * 0.036, -0.052, DZ + 0.026, 'AA12_DrumSaddleGusset', mag); gus.rotation.x = sx * 0.35; gus.rotation.z = sx * 0.22;
    const sb = add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.005, 6), matSteel, sx * 0.046, -0.058, DZ + 0.022, 'AA12_DrumSaddleBolt', mag); sb.rotation.z = Math.PI / 2;
  }
  // 弹鼓主体：轴向沿 X（左右两侧可见大圆盘）
  const drumBody = add(new THREE.CylinderGeometry(0.098, 0.098, 0.082, 30), matPoly, 0, DY, DZ, 'AA12_DrumBody', mag); drumBody.rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) {
    // 鼓侧外缘金属压圈 + 内凹圆盘（同心 DY,DZ）
    const rim = add(new THREE.TorusGeometry(0.093, 0.0068, 8, 32), matGun, sx * 0.0418, DY, DZ, 'AA12_DrumRim', mag); rim.rotation.y = Math.PI / 2;
    const face = add(new THREE.CylinderGeometry(0.086, 0.086, 0.005, 30), matGun, sx * 0.0425, DY, DZ, 'AA12_DrumFace', mag); face.rotation.z = Math.PI / 2;
    const inset = add(new THREE.CylinderGeometry(0.068, 0.068, 0.004, 26), matPoly, sx * 0.0455, DY, DZ, 'AA12_DrumInset', mag); inset.rotation.z = Math.PI / 2;
    // 放射加强筋（10 条，围绕同一圆心）
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI * 2 / 10;
      const rib = box(0.005, 0.060, 0.010, matGun, sx * 0.0485, DY + Math.sin(a) * 0.041, DZ + Math.cos(a) * 0.041, 'AA12_DrumRib', mag);
      rib.rotation.x = -a;
    }
    // 中央卷簧盖 + 旋钮 + 红色快拆点
    const hub = add(new THREE.CylinderGeometry(0.028, 0.032, 0.014, 16), matSteel, sx * 0.054, DY, DZ, 'AA12_DrumHub', mag); hub.rotation.z = Math.PI / 2;
    const cap = add(new THREE.CylinderGeometry(0.018, 0.020, 0.010, 14), matDark, sx * 0.063, DY, DZ, 'AA12_DrumWindingCap', mag); cap.rotation.z = Math.PI / 2;
    box(0.007, 0.030, 0.008, matSteel, sx * 0.069, DY, DZ, 'AA12_DrumWindingKey', mag);
    box(0.007, 0.008, 0.030, matSteel, sx * 0.069, DY, DZ, 'AA12_DrumWindingKey2', mag);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 10), matRed, sx * 0.052, DY - 0.062, DZ - 0.040, 'AA12_DrumLockDot', mag).rotation.z = Math.PI / 2;
  }
  // 弹鼓供弹口可见的一发霰弹（只在供弹塔前口，不做任何侧挂弹壳架）
  const feedShell = add(new THREE.CylinderGeometry(0.0105, 0.0105, 0.040, 10), matRed, 0.0, -0.012, DZ - 0.078, 'AA12_FeedShell', mag);
  feedShell.rotation.x = Math.PI / 2;
  const feedBrass = add(new THREE.CylinderGeometry(0.0112, 0.0112, 0.013, 10), matBrass, 0.0, -0.012, DZ - 0.104, 'AA12_FeedShellBrass', mag);
  feedBrass.rotation.x = Math.PI / 2;
  // 弹鼓外侧挂环 + 背带环
  for (const sx of [-1, 1]) add(new THREE.TorusGeometry(0.010, 0.0026, 6, 12), matSteel, sx * 0.048, DY + 0.086, DZ, 'AA12_DrumLug', mag).rotation.y = Math.PI / 2;
  root.add(mag);

  // ---- 5) 握把 / 扳机护圈 / 扳机（BUILD 66 1.4：真实后倾角握把组 + 掌托鼓包/指槽/金属底盖）----
  const gripGrp = new THREE.Group(); gripGrp.name = 'AA12_Grip'; gripGrp.position.set(0, 0.004, 0.078); gripGrp.rotation.x = -0.30; root.add(gripGrp);
  chamferPrism(0.038, 0.118, 0.046, 0.008, matPoly, 0, -0.062, 0.0, 'AA12_GripCore', gripGrp);
  box(0.041, 0.050, 0.028, matPoly, 0, -0.028, 0.016, 'AA12_GripPalmSwell', gripGrp);
  box(0.041, 0.030, 0.020, matRubber, 0, -0.070, 0.014, 'AA12_GripHeel', gripGrp);
  for (let i = 0; i < 5; i++) {
    const gr = box(0.0420, 0.0045, 0.048, matRubber, 0, -0.027 - i * 0.018, -0.001, 'AA12_GripGroove', gripGrp); gr.rotation.x = 0.06;
  }
  chamferPrism(0.043, 0.010, 0.050, 0.005, matSteel, 0, -0.124, 0.0, 'AA12_GripCap', gripGrp);
  // 扳机护圈（倒角框）
  box(0.012, 0.008, 0.088, matPoly, 0, -0.028, 0.040, 'AA12_TriggerGuardBottom');
  box(0.012, 0.030, 0.008, matPoly, 0, -0.013, 0.082, 'AA12_TriggerGuardFront');
  const trig = box(0.006, 0.030, 0.007, matSteel, 0, 0.000, 0.052, 'AA12_Trigger'); trig.rotation.x = 0.28;
  // 握把底部带环
  add(new THREE.TorusGeometry(0.012, 0.003, 6, 12), matSteel, 0, -0.100, 0.122, 'AA12_SlingLoop').rotation.y = Math.PI / 2;

  // ---- 6) BUILD 66 1.4：固定聚合物枪托（侧轮廓倒角 + 真减重镂空 + 弧形贴腮垫 + 橡胶托垫/QD 孔） ----
  sideProfile([
    [0.214, 0.038], [0.214, 0.082], [0.236, 0.102], [0.274, 0.108],
    [0.340, 0.111], [0.388, 0.106], [0.414, 0.092], [0.420, 0.056],
    [0.412, 0.026], [0.388, 0.010], [0.350, 0.010], [0.318, 0.020],
    [0.300, 0.040], [0.282, 0.054], [0.252, 0.060], [0.228, 0.048],
  ], [[
    [0.284, 0.044], [0.306, 0.031], [0.356, 0.030], [0.378, 0.044],
    [0.378, 0.074], [0.356, 0.088], [0.304, 0.088], [0.280, 0.072],
  ]], 0.044, 0.0055, matPoly, 0, 0, 0, 'AA12_StockBody');
  // 贴腮垫：横向弧形聚合物半壳（顶部真弧面，替代方盒）
  const cheek = add(new THREE.CylinderGeometry(0.026, 0.026, 0.145, 18, 1, false), matPoly, 0, 0.103, 0.314, 'AA12_CheekRest');
  cheek.rotation.x = Math.PI / 2; cheek.scale.set(0.94, 1, 0.46);
  const cheekPad = add(new THREE.CylinderGeometry(0.022, 0.022, 0.120, 16, 1, false), matRubber, 0, 0.114, 0.314, 'AA12_CheekPad');
  cheekPad.rotation.x = Math.PI / 2; cheekPad.scale.set(0.92, 1, 0.34);
  // 弧形橡胶托垫（倒角厚垫 + 背面弧面）
  chamferPrism(0.056, 0.126, 0.020, 0.010, matRubber, 0, 0.052, 0.418, 'AA12_ButtPad');
  const buttArc = add(new THREE.CylinderGeometry(0.082, 0.082, 0.016, 18, 1, false), matRubber, 0, 0.052, 0.424, 'AA12_ButtPadArc');
  buttArc.rotation.x = Math.PI / 2; buttArc.scale.set(0.30, 1, 0.66);
  // 枪托下斜撑（倒角杆件 + 金属关节 + 背带/QD 孔）
  const strut = chamferPrism(0.030, 0.022, 0.155, 0.007, matPoly, 0, 0.012, 0.300, 'AA12_StockStrut'); strut.rotation.x = 0.30;
  chamferPrism(0.044, 0.028, 0.072, 0.008, matGun, 0, 0.020, 0.248, 'AA12_StockJoint');
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.058, 10), matSteel, 0, 0.025, 0.406, 'AA12_QD_Socket').rotation.z = Math.PI / 2;
  box(0.030, 0.003, 0.045, matGun, 0, 0.125, 0.314, 'AA12_StockBadge');

  // ---- 7) BUILD 65 1.5：AA-12 现实参考战术机瞄（高塔燕尾座 + 骨架护翼幽灵环 + 风偏鼓轮 + 护翼前柱/氚点） ----
  const aaSights = buildDetailedIronSights({ kind: 'aa12', rearZ: 0.158, frontZ: -0.492, lineY: 0.148, baseRearY: 0.1148, baseFrontY: 0.0925, ringR: 0.0100, tubeR: 0.0029 });
  root.add(aaSights);
  const isg = new THREE.Object3D(); isg.name = 'IronSight_Target'; isg.position.set(0, 0.148, 0.158); root.add(isg);

  // ---- 8) 战术插槽 ----
  const rSocket = new THREE.Object3D(); rSocket.name = 'RightHand_Socket'; rSocket.position.set(0, -0.005, 0.095); root.add(rSocket);
  const lSocket = new THREE.Object3D(); lSocket.name = 'LeftHand_Socket'; lSocket.position.set(0, -0.060, -0.250); root.add(lSocket);
  const opticSocket = new THREE.Object3D(); opticSocket.name = 'Optic_Socket'; opticSocket.position.set(0, 0.118, -0.040); root.add(opticSocket);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  return root;
}

export class WeaponView {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.01, 30);
    this.vmRoot = new THREE.Group(); this.scene.add(this.vmRoot);
    // BUILD 49：移除挂在枪上的 FP 假手；枪械只保留状态/后坐力/瞄准参数，由玩家角色模型的双臂真正握持。
    this.hemi = new THREE.HemisphereLight(0xb8c8d8, 0x3d454d, 1.02); this.scene.add(this.hemi);
    this.dl = new THREE.DirectionalLight(0xd2def0, 1.38); this.dl.position.set(0.55, 1.1, 0.9); this.scene.add(this.dl);
    this.rimL = new THREE.DirectionalLight(0x9cb8d6, 0.78); this.rimL.position.set(-0.9, 0.5, -0.7); this.scene.add(this.rimL);
    this.bounce = new THREE.DirectionalLight(0x8894a0, 0.26); this.bounce.position.set(0.1, -0.8, 0.4); this.scene.add(this.bounce);
    this.topFill = new THREE.DirectionalLight(0xc2d0e2, 0.34); this.topFill.position.set(-0.1, 1.2, -0.2); this.scene.add(this.topFill);
    this.smokes = []; // BUILD 65：旧武器场景的平面烟 Sprite 已移除（第一人称 3D 灰烟丝由 player.js 提供）
    this._smokeIdx = 0; this._wp = new THREE.Vector3();
    this.rigs = {}; this.active = null; this.activeId = null;
    // BUILD 49：武器视图不再包含任何手套/手臂，避免枪上悬浮假手。
    this._offR = new THREE.Vector3(); this._offL = new THREE.Vector3();
    this.adsBlend = 0; this.equipT = 1; this.recoil = 0; this.recoilRot = 0;
    this.sway = new THREE.Vector2(); this.bobPhase = 0; this.reloadDip = 0; this.reloadAmt = 0;
    this.flashT = 0; this.flashLight = 0;
    this.scoped = false; this.sprintDip = 0;
    this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._q = new THREE.Quaternion();
  }

  async load(onProgress, prefetch) {
    const gl = new GLTFLoader();
    // BUILD 68.7.4：boot() 已在加载一开始并行 fetch 所有枪模/瞄具 GLB；这里直接 parseAsync 已到手的 ArrayBuffer，
    // 避免 7 个 GLB 依 WEAPON_ORDER 串行等网络；预取失败/未命中自动回退 GLTFLoader.loadAsync
    const _loadGLBFile = async (file) => {
      const url = './assets/models/weapons/' + file + '?v=68.7.4';
      const pf = prefetch && prefetch.get ? prefetch.get(url) : null;
      if (pf) {
        try { const buf = await pf; if (buf) return await gl.parseAsync(buf.slice(0), './assets/models/weapons/'); }
        catch (e) { console.warn('prefetch parse fallback', file, e); }
      }
      return await gl.loadAsync(url);
    };
    // BUILD 49：枪模单独加载；人物手臂由 `player.js` 中的写实特战兵模型提供并直接握住枪械插槽。
    // BUILD 59：枪械分层 PBR —— 不再全枪共用一层均匀黑材质
    //   枪身/护木 深铁灰 #222528 哑光磨砂 + 微划痕颗粒 Bump/Roughness，棱角磨损露钢；
    //   握把/托腮/护垫 非金属高粗糙 + 防滑滚花 Bump；镜筒哑光 + 调节旋钮滚花；
    //   镜片只留克制的冷蓝/琥珀微反光，去掉夸张绿红亮光。
    const dt = gunDetailTextures();
    const tuneGunMat = (m, wid = '') => {
      if (!m) return;
      if (m.userData && m.userData.aa12Own) return; // AA-12 程序化枪模材质自带明度/粗糙度，不再二次压黑
      const nm = m.name || '';
      if (!m.isMeshStandardMaterial) {
        if (/Reticle|Glow|Dot/i.test(nm)) {
          m.transparent = true; m.opacity = 0.46; m.blending = THREE.NormalBlending;
          if (m.color) m.color.setHex(0xd98c34); m.toneMapped = true; m.fog = true; m.needsUpdate = true;
        }
        return;
      }
      const oc = m.color.clone();
      const emissiveAmt = m.emissive ? (m.emissive.r + m.emissive.g + m.emissive.b) : 0;
      // 1) 镜片/光学玻璃：冷蓝灰低反射，低透明，克制环境高光；去掉原版绿红亮光
      if (/AR_Lens|RFLens|ObjGlass|Lens|Glass/i.test(nm)) {
        m.color.setHex(0x8eacbc);
        m.metalness = 0.04; m.roughness = 0.075; m.envMapIntensity = 1.05;
        m.transparent = true; m.opacity = 0.13; m.depthWrite = false;
        m.emissive = new THREE.Color(0x5c7886); m.emissiveIntensity = 0.035;
        m.toneMapped = true; m.needsUpdate = true; return;
      }
      // 2) 内红点/全息分划：克制的哑光琥珀微亮（不刺眼、不泛绿红）
      if (/Reticle/i.test(nm)) {
        m.color.setHex(0xffb050); m.metalness = 0.0; m.roughness = 0.5;
        m.emissive = new THREE.Color(0xff9c3c); m.emissiveIntensity = 1.1;
        m.transparent = true; m.opacity = 0.94; m.depthTest = false; m.depthWrite = false; m.fog = false;
        m.toneMapped = true; m.needsUpdate = true; return;
      }
      // 3) 夜光准星/发光标识：统一压成低亮暖琥珀，去掉夸张绿/红/青亮光
      if (/Tritium|Cyan_Glow|Glow/i.test(nm)) {
        if (/Cyan/i.test(nm)) { m.color.setHex(0x22343c); m.emissive = new THREE.Color(0x395a68); m.emissiveIntensity = 0.22; }
        else { m.color.setHex(0x6e5a3c); m.emissive = new THREE.Color(0xd98c34); m.emissiveIntensity = 0.58; }
        m.metalness = 0.0; m.roughness = 0.5; m.envMapIntensity = 0.5; m.toneMapped = true; m.needsUpdate = true; return;
      }
      if (/Red_Accent/i.test(nm)) {
        m.color.setHex(0x5a1c17); m.emissive = new THREE.Color(0x000000); m.emissiveIntensity = 0;
        m.metalness = 0.55; m.roughness = 0.52; m.envMapIntensity = 0.7; attachGunWear(m, 0.9); m.needsUpdate = true; return;
      }
      // 4) 握把/托腮/防滑护垫：非金属、高粗糙度 0.86-0.90 + 菱形滚花 Bump
      if (/Grip_Rubber|Rubber|Grip/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(0.82, 0.86, 0.92));
        m.metalness = 0.0; m.roughness = 0.89; m.envMapIntensity = 0.34;
        m.bumpMap = dt.knurl; m.bumpScale = 0.018;
        if (m.normalMap) m.normalScale?.set(1.25, 1.25);
        attachGunWear(m, 0.72); m.needsUpdate = true; return;
      }
      // 5) 涂层/聚合物：哑光磨砂，保留贴图纹理并压掉沙色偏亮
      if (/Cerakote_FDE/i.test(nm)) {
        // 沙色 Cerakote → 深铁灰哑光金属涂层，磨损处露出亮钢
        m.color.copy(oc).multiply(new THREE.Color(0.24, 0.34, 0.62));
        m.metalness = 0.38; m.roughness = 0.62; m.envMapIntensity = 0.78;
        m.bumpMap = dt.grain; m.bumpScale = 0.0045;
        if (m.normalMap) m.normalScale?.set(1.6, 1.6);
        attachGunWear(m, 1.5); m.needsUpdate = true; return;
      }
      if (/Polymer_Tan|Tactical_Olive/i.test(nm)) {
        // 枪托/护木/托腮垫：炭灰哑光聚合物（无金属感，粗糙度 0.86）
        m.color.copy(oc).multiply(new THREE.Color(0.22, 0.34, 0.55));
        m.metalness = 0.05; m.roughness = 0.86; m.envMapIntensity = 0.36;
        m.bumpMap = dt.knurl; m.bumpScale = 0.008;
        if (m.normalMap) m.normalScale?.set(1.35, 1.35);
        attachGunWear(m, 1.05); m.needsUpdate = true; return;
      }
      if (/Polymer/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(0.78, 0.83, 0.90));
        m.metalness = 0.06; m.roughness = 0.83; m.envMapIntensity = 0.42;
        m.bumpMap = dt.knurl; m.bumpScale = 0.011;
        if (m.normalMap) m.normalScale?.set(1.4, 1.4);
        attachGunWear(m, 1.15); m.needsUpdate = true; return;
      }
      if (/Shell_Crimson/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(2.1, 0.85, 0.68));
        m.metalness = 0.05; m.roughness = 0.58; m.envMapIntensity = 0.55; attachGunWear(m, 0.8); m.needsUpdate = true; return;
      }
      if (/Mag_Window/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(0.85, 0.92, 1.0));
        m.metalness = 0.12; m.roughness = 0.34; m.envMapIntensity = 0.9; m.needsUpdate = true; return;
      }
      // 6) 高光钢/枪口件：抛壳窗、枪管、栓体等，适度亮钢层次
      if (/Satin_Steel/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(0.44, 0.46, 0.50));
        m.metalness = 0.90; m.roughness = 0.72; m.roughnessMap = dt.roug; m.envMapIntensity = 0.95;
        m.bumpMap = dt.grain; m.bumpScale = 0.003;
        if (m.normalMap) m.normalScale?.set(1.45, 1.45);
        attachGunWear(m, 1.55); m.needsUpdate = true; return;
      }
      if (/Heat_Bronze/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(1.05, 0.86, 0.68));
        m.metalness = 0.86; m.roughness = 0.64; m.roughnessMap = dt.roug; m.envMapIntensity = 0.90; attachGunWear(m, 1.25); m.needsUpdate = true; return;
      }
      if (/Brass|Copper/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(0.92, 0.82, 0.66));
        m.metalness = 0.88; m.roughness = 0.42; m.envMapIntensity = 0.95; attachGunWear(m, 0.9); m.needsUpdate = true; return;
      }
      if (/VX47_Plate/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(1.05, 1.08, 1.12));
        m.metalness = 0.86; m.roughness = 0.40; m.envMapIntensity = 1.0; attachGunWear(m, 1.2); m.needsUpdate = true; return;
      }
      if (/Nitrided_Steel/i.test(nm)) {
        m.color.copy(oc).multiply(new THREE.Color(0.86, 0.90, 0.96));
        m.metalness = 0.87; m.roughness = 0.68; m.roughnessMap = dt.roug; m.envMapIntensity = 0.88;
        m.bumpMap = dt.grain; m.bumpScale = 0.004;
        if (m.normalMap) m.normalScale?.set(1.6, 1.6);
        attachGunWear(m, 1.5); m.needsUpdate = true; return;
      }
      // 7) 枪身/护木主金属（Gunmetal_Dark / Gunmetal / 其余钢件）：深铁灰 #222528 哑光磨砂，微划痕颗粒
      m.color.copy(oc).multiply(new THREE.Color(0.86, 0.90, 0.96));
      m.metalness = 0.84; m.roughness = 0.72; m.roughnessMap = dt.roug; // 有效粗糙度约 0.48~0.65
      m.envMapIntensity = 0.86;
      m.bumpMap = dt.grain; m.bumpScale = 0.0045;
      if (m.normalMap) m.normalScale?.set(1.65, 1.65);
      if (emissiveAmt > 0.25) { m.emissive = new THREE.Color(0x2a2418); m.emissiveIntensity = 0.25; }
      attachGunWear(m, 1.55); m.needsUpdate = true;
    };
    const flashTex = makeFlashTexture();
    let done = 0; const total = WEAPON_ORDER.length + WEAPON_ORDER.filter(k => WEAPONS[k].optic).length;
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      let g, og;
      if (id === 'aa12') {
        g = { scene: buildAA12Model() };
        og = def.optic ? await _loadGLBFile(def.optic) : null;
      } else {
        const res = await Promise.all([_loadGLBFile(def.file), def.optic ? _loadGLBFile(def.optic) : Promise.resolve(null)]);
        g = res[0]; og = res[1];
      }
      done += og ? 2 : 1; onProgress && onProgress(done / total);
      const root = g.scene;
      root.traverse(o => {
        if (o.isMesh) {
          o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
          if (o.material) { const m = o.material.clone(); tuneGunMat(m, id); o.material = m; }
        }
      });
      // BUILD 55：枪械细节补件（枪口制退器/补偿器、机匣销钉），提升近景建模密度与真实感
      if (id !== 'aa12') { try { addGunDetailParts(root, id, def); } catch (err) { console.warn('gun detail parts failed', id, err); } }
      if (id === 'm890') {
        // BUILD 65 1.5：M890 对照 Remington 870 战术幽灵环套装重做金属机瞄：隐藏旧低模 BUIS，换装高细节哑光磷化钢幽灵环/护翼前准星
        const oldR = root.getObjectByName('BUIS_Rear'), oldF = root.getObjectByName('BUIS_Front');
        if (oldR) oldR.visible = false; if (oldF) oldF.visible = false;
        const sgSights = buildDetailedIronSights({ kind: 'm890', rearZ: 0.074, frontZ: -0.556, lineY: 0.086, baseRearY: 0.050, baseFrontY: 0.0395, ringR: 0.0096, tubeR: 0.0027 });
        root.add(sgSights);
        const tgt = root.getObjectByName('IronSight_Target'); if (tgt) tgt.position.set(0, 0.086, 0.074);
      }
      const pivot = new THREE.Group(); pivot.add(root); this.vmRoot.add(pivot);
      // 瞄具
      let opticScene = null;
      if (og) {
        opticScene = og.scene;
        opticScene.traverse(o => {
          if (o.isMesh) {
            o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
            if (o.material) { const m = o.material.clone(); tuneGunMat(m, id); o.material = m; }
          }
        });
        try { addOpticDetailParts(opticScene, root, id); } catch (err) { console.warn('optic detail parts failed', id, err); }
        if (id === 'vx47') { try { carveVX47HoloAperture(opticScene); } catch (err) { console.warn('vx47 aperture carve failed', err); } }
        const socket = root.getObjectByName('Optic_Socket');
        if (socket) {
          if (id === 'vx47') {
            // BUILD 65 1.4：全息镜座抬高 10mm + 钢制增高底座（带紧固螺栓），配合作战出瞳距消除枪前部/导轨对镜窗下半截的透视遮挡
            opticScene.position.y += 0.010;
            const riserMat = gunDetailMat('brake');
            const riser = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.019, 0.050), riserMat); riser.name = 'VX47_HoloRiser'; riser.position.set(0, 0.0, 0.004); socket.add(riser);
            for (const zz of [-0.014, 0.018]) {
              const bx2 = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.007, 0.006), gunDetailMat('pin')); bx2.position.set(0, -0.004, zz); socket.add(bx2);
              for (const sx of [-1, 1]) { const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.007, 6), gunDetailMat('pin')); nut.rotation.z = Math.PI / 2; nut.position.set(sx * 0.019, -0.002, zz); socket.add(nut); }
            }
          }
          socket.add(opticScene);
        }
        const buisR = root.getObjectByName('BUIS_Rear'); if (buisR) buisR.visible = false;
        const buisF = root.getObjectByName('BUIS_Front'); if (buisF) { if (id === 'vx47') buisF.visible = false; else buisF.rotation.x = Math.PI * 0.48; }
      }
      // BUILD 65 1.1：旧 WeaponView 火光/烟贴片全部移除（第一人称 3D 火焰体由 player.js 渲染；旧 rig 仅留空组兼容接口）
      const flashGroup = new THREE.Group(); flashGroup.visible = false;
      const muzzleSocket = root.getObjectByName('Muzzle_Socket');
      const muzzleLocal = new THREE.Vector3(0, 0.05, -0.5);
      if (muzzleSocket) { pivot.updateMatrixWorld(true); const wp = new THREE.Vector3(); muzzleSocket.getWorldPosition(wp); muzzleLocal.copy(wp); }
      flashGroup.position.copy(muzzleLocal); pivot.add(flashGroup);
      // 瞄准基准点
      pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); pivot.updateMatrixWorld(true);
      let target = null;
      if (opticScene) target = opticScene.getObjectByName('Reticle_Center');
      if (!target) target = root.getObjectByName('IronSight_Target');
      const adsLocal = new THREE.Vector3(0, 0.075, 0);
      if (target) target.getWorldPosition(adsLocal);
      const rs = root.getObjectByName('RightHand_Socket'), ls = root.getObjectByName('LeftHand_Socket');
      this.rigs[id] = { def, root, pivot, opticScene, flashGroup, flashStar: null, flashSize: def.flashSize || 0.1, muzzleLocal, adsLocal, rs, ls, muzzleSocket };
      pivot.visible = false;
    }
    return this;
  }

  setEnvironment(env) { this.scene.environment = env; this.scene.environmentIntensity = 0.98; }

  equip(id) {
    if (this.activeId === id) return;
    this.activeId = id; this.active = this.rigs[id];
    for (const k in this.rigs) this.rigs[k].pivot.visible = (k === id);
    this.equipT = 0; this.recoil = 0; this.reloadAmt = 0; this.flashT = 0;
    this.active.flashGroup.visible = false;
  }

  unEquip() { if (this.active) this.active.pivot.visible = false; this.activeId = null; this.active = null; }

  fire(kick = 1) {
    if (!this.active) return;
    this.recoil = Math.min(1.6, this.recoil + 0.55 * kick);
    this.recoilRot = Math.min(1.5, this.recoilRot + 0.6 * kick);
    this.flashT = 0.048; this.flashLight = 1;
    const fg = this.active.flashGroup;
    fg.visible = true;
    if (this.active.flashStar) this.active.flashStar.material.rotation = Math.random() * Math.PI * 2; // legacy null
    const base = this.active.flashSize || 0.1;
    fg.scale.setScalar(base * 0.86 * (0.86 + Math.random() * 0.20));
    // BUILD 63：极淡余烟 —— 枪口一小缕 + 抛壳口更淡的一丝，缓慢上飘扩散（不再是一开火就浓烟挡视野）
    fg.updateWorldMatrix(true, false);
    fg.getWorldPosition(this._wp);
    this._spawnWisp(this._wp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.016, 0.012, -0.015)), 0.058 + Math.random() * 0.018, 0.135, 0.62 + Math.random() * 0.30,
      new THREE.Vector3((Math.random() - 0.5) * 0.10, 0.11 + Math.random() * 0.07, -0.34 - Math.random() * 0.14));
    this._spawnWisp(this._wp.clone().add(new THREE.Vector3(0.075, 0.022, 0.16)), 0.030 + Math.random() * 0.012, 0.065, 0.55 + Math.random() * 0.32,
      new THREE.Vector3(0.07 + Math.random() * 0.05, 0.10 + Math.random() * 0.05, -0.10 - Math.random() * 0.06));
  }

  _spawnWisp(pos, scale, opacity, life, vel) {
    const sm = this.smokes[this._smokeIdx++ % this.smokes.length]; if (!sm) return;
    sm.sp.position.copy(pos); sm.sp.scale.setScalar(scale);
    sm.life = sm.max = life; sm.peak = opacity;
    sm.vel.copy(vel); sm.sp.material.rotation = Math.random() * 6.283;
    sm.sp.visible = true; sm.sp.material.opacity = opacity;
  }

  setReloading(t01) { this.reloadAmt = t01; }

  updateSmoke(dt) {
    for (const sm of this.smokes) {
      if (sm.life <= 0) continue;
      sm.life -= dt;
      if (sm.life <= 0) { sm.sp.visible = false; continue; }
      const k = sm.life / sm.max;
      sm.sp.position.addScaledVector(sm.vel, dt);
      sm.vel.multiplyScalar(Math.max(0.25, 1 - 1.7 * dt)); sm.vel.y += dt * 0.10; sm.vel.x += dt * 0.05;
      const grow = 1 - k * k;
      sm.sp.scale.setScalar(0.05 + grow * 0.34);
      sm.sp.material.opacity = (sm.peak || 0.12) * (Math.sin(Math.min(1, k * 1.08) * Math.PI) * 0.92 + k * k * 0.36);
      sm.sp.material.rotation += dt * 0.22;
    }
  }

  update(dt, p) {
    // p: { adsBlend, moveAmt, grounded, lookDX, lookDY, reloading (0..1 or -1), sprinting, alive }
    this.updateSmoke(dt);
    if (!this.active) return;
    const rig = this.active, def = rig.def;
    // 收尾计时
    // BUILD 66 1.5：切枪时长 0.34s → 0.30s，quintic ease-out 起止更干脆
    this.equipT = Math.min(1, this.equipT + dt / 0.30);
    const eq = 1 - Math.pow(1 - this.equipT, 4.2);
    this.recoil = Math.max(0, this.recoil - dt * 7.5 - this.recoil * dt * 4);
    this.recoilRot = Math.max(0, this.recoilRot - dt * 9 - this.recoilRot * dt * 3);
    if (this.flashT > 0) { this.flashT -= dt; rig.flashGroup.visible = this.flashT > 0 && !!p.alive && this.adsBlend < 0.55; }
    this.flashLight = Math.max(0, this.flashLight - dt * 18);

    // 开镜插值
    const adsTarget = p.adsBlend ? 1 : 0;
    const adSpd = 1 / (def.adsTime || 0.18);
    this.adsBlend += (adsTarget - this.adsBlend) * Math.min(1, dt * adSpd * 9);
    if (this.adsBlend < 0.002) this.adsBlend = 0; if (this.adsBlend > 0.998) this.adsBlend = 1;
    const s = this.adsBlend * this.adsBlend * (3 - 2 * this.adsBlend); // smoothstep
    this.scoped = def.sight === 'scope' && s > 0.8;
    rig.pivot.visible = this.activeId === def.id; // BUILD 51：真实 3D 瞄准镜保持可见，不再切黑屏遮罩

    // 摆动 (鼠标视角影响)
    const swayK = THREE.MathUtils.lerp(1, 0.28, s);
    const tx = THREE.MathUtils.clamp(-p.lookDX * 0.02, -0.06, 0.06) * swayK;
    const ty = THREE.MathUtils.clamp(-p.lookDY * 0.02, -0.06, 0.06) * swayK;
    this.sway.x += (tx - this.sway.x) * Math.min(1, dt * 9);
    this.sway.y += (ty - this.sway.y) * Math.min(1, dt * 9);
    // 步伐晃动
    if (p.grounded && p.moveAmt > 0.05) this.bobPhase += dt * (6.2 + 2.2 * p.moveAmt);
    const bobAmp = (0.0035 + 0.007 * (p.moveAmt || 0)) * THREE.MathUtils.lerp(1, 0.22, s);
    const bobX = Math.sin(this.bobPhase) * bobAmp, bobY = Math.abs(Math.cos(this.bobPhase)) * bobAmp * 0.9;
    // 冲刺低头
    const sprintT = p.sprinting ? 1 : 0;
    this.sprintDip += (sprintT - this.sprintDip) * Math.min(1, dt * 8);

    // 换弹下沉
    const rl = p.reloading || 0;
    let dip = 0;
    if (rl > 0) dip = Math.sin(Math.PI * Math.min(1, rl * 1.04)) * 0.9;

    // 后坐力旋转
    const rRotX = this.recoilRot * 0.06, rRotY = this.recoilRot * 0.012 * (Math.random() - 0.5);
    const rPosZ = this.recoil * 0.028;

    // 姿态混合
    const hipPos = this._v.set(def.hipPos[0] + bobX, def.hipPos[1] + bobY - this.sprintDip * 0.05 - dip * 0.18 - (1 - eq) * 0.22, def.hipPos[2] + rPosZ + this.sprintDip * 0.03);
    const hipPitch = def.hipRot[0] + this.sway.y * 0.9 - this.sprintDip * 0.32 + dip * 0.42 - (1 - eq) * 0.5;
    const hipYaw = def.hipRot[1] + this.sway.x * 1.0 + this.sprintDip * 0.45 + dip * 0.1;
    const hipRoll = def.hipRot[2] - this.sway.x * 0.6 - this.sprintDip * 0.18 - dip * 0.55;

    // ADS 姿态：准星对准相机中心
    this._e.set(this.sway.y * 0.55 + rRotX * 0.4, this.sway.x * 0.5 + rRotY, this.sway.x * 0.25 * 0);
    this._q.setFromEuler(this._e);
    const tLocal = rig.adsLocal;
    this._v2.copy(tLocal).applyQuaternion(this._q);
    const adsPosX = -this._v2.x, adsPosY = -this._v2.y, adsPosZ = def.adsEyeZ - this._v2.z + rPosZ * 0.45;
    const adsPitch = this._e.x + rRotX * 0.4, adsYaw = this._e.y + rRotY, adsRoll = 0;

    const px = THREE.MathUtils.lerp(hipPos.x, adsPosX, s), py = THREE.MathUtils.lerp(hipPos.y, adsPosY, s), pz = THREE.MathUtils.lerp(hipPos.z, adsPosZ, s);
    const rx = THREE.MathUtils.lerp(hipPitch, adsPitch, s), ry = THREE.MathUtils.lerp(hipYaw, adsYaw, s), rz = THREE.MathUtils.lerp(hipRoll, adsRoll, s);
    rig.pivot.position.set(px, py, pz);
    rig.pivot.rotation.set(rx, ry, rz, 'YXZ');

    // BUILD 49：不再更新任何挂在枪上的假手/手臂；角色模型自行 IK 握持。

    // 枪口点光源（只影响武器场景）
    if (this.flashLight > 0.02) {
      this.dl.intensity = 2.35 + this.flashLight * 0.65; this.dl.position.set(0.1, 0.3, -0.6);
    } else { this.dl.intensity = 2.35; this.dl.position.set(0.55, 1.1, 0.9); }
  }

  resize(aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }

  render() {
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.camera);
  }
}