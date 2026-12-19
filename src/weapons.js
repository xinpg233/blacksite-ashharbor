// ============================================================
//  视图模型：外部 GLB 武器 + 手套手臂 + 真实瞄具（独立武器场景叠加渲染）
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const WEAPON_ORDER = ['k50', 'mp9', 'm890', 'vx47', 'ax338', 'aa12'];

export const WEAPONS = {
  k50: {
    id: 'k50', cn: 'K-50 制式手枪', short: 'K-50', cls: '手枪 · 半自动', mode: 'semi',
    file: 'k50_pistol.glb', optic: null, sight: 'iron',
    unlockLv: 0,
    rpm: 300, dmg: 42, headMul: 2.5, pellets: 1, mag: 9, reserve: 45, reload: 1.4,
    hipSpread: 0.020, adsSpread: 0.0028, moveSpread: 0.018, bloom: 0.007, maxBloom: 0.035,
    recoilPitch: 0.048, recoilYaw: 0.018, kick: 1.0, adsFov: 60, adsTime: 0.16,
    hipPos: [0.185, -0.172, -0.445], hipRot: [0.02, 0.055, -0.015], adsEyeZ: -0.275, flashSize: 0.105,
    desc: '可靠、轻便、弹匣小。升级提升伤害与弹容量。',
  },
  mp9: {
    id: 'mp9', cn: 'MP-9 冲锋枪', short: 'MP-9', cls: '冲锋枪 · 全自动', mode: 'auto',
    file: 'mp9_smg.glb', optic: 'optic_rds.glb', sight: 'rds',
    unlockLv: 2,
    rpm: 760, dmg: 23, headMul: 2.0, pellets: 1, mag: 36, reserve: 216, reload: 1.55,
    hipSpread: 0.021, adsSpread: 0.0042, moveSpread: 0.014, bloom: 0.0032, maxBloom: 0.042,
    recoilPitch: 0.0105, recoilYaw: 0.0048, kick: 0.55, adsFov: 62, adsTime: 0.14,
    hipPos: [0.165, -0.172, -0.365], hipRot: [0.015, 0.02, 0.0], adsEyeZ: -0.215, flashSize: 0.10,
    desc: '高射速近战压制（射速已修正为 760 RPM）。',
  },
  m890: {
    id: 'm890', cn: 'M890 泵动霰弹枪', short: 'M890', cls: '霰弹枪 · 泵动', mode: 'pump',
    file: 'm890_shotgun.glb', optic: null, sight: 'iron',
    unlockLv: 4,
    rpm: 78, dmg: 23, headMul: 1.6, pellets: 15, mag: 8, reserve: 40, reload: 2.3,
    hipSpread: 0.036, adsSpread: 0.016, moveSpread: 0.014, bloom: 0, maxBloom: 0,
    recoilPitch: 0.06, recoilYaw: 0.02, kick: 2.4, adsFov: 64, adsTime: 0.18,
    hipPos: [0.185, -0.185, -0.40], hipRot: [0.015, 0.01, 0.0], adsEyeZ: -0.245, flashSize: 0.17,
    desc: '15 颗弹丸的近距离清场利器，收紧散布可兼顾中距离。',
  },
  aa12: {
    id: 'aa12', cn: 'AA-12 全自动霰弹枪', short: 'AA-12', cls: '霰弹枪 · 全自动', mode: 'auto',
    file: 'm890_shotgun.glb', optic: null, sight: 'iron',
    unlockLv: 11,
    rpm: 280, dmg: 9, headMul: 1.45, pellets: 12, mag: 12, reserve: 60, reload: 2.6,
    hipSpread: 0.044, adsSpread: 0.024, moveSpread: 0.014, bloom: 0.003, maxBloom: 0.02,
    recoilPitch: 0.036, recoilYaw: 0.02, kick: 1.6, adsFov: 66, adsTime: 0.18,
    hipPos: [0.185, -0.185, -0.40], hipRot: [0.015, 0.01, 0.0], adsEyeZ: -0.245, flashSize: 0.16,
    desc: '12 颗弹丸的弹匣供弹全自动霰弹枪，近距离压制尸群。',
  },
  vx47: {
    id: 'vx47', cn: 'VX-47 突击步枪', short: 'VX-47', cls: '突击步枪 · 全自动', mode: 'auto',
    file: 'vx47_rifle.glb', optic: 'optic_holo.glb', sight: 'holo',
    unlockLv: 7,
    rpm: 620, dmg: 34, headMul: 2.25, pellets: 1, mag: 30, reserve: 150, reload: 1.95,
    hipSpread: 0.026, adsSpread: 0.0022, moveSpread: 0.02, bloom: 0.004, maxBloom: 0.045,
    recoilPitch: 0.017, recoilYaw: 0.0075, kick: 1.25, adsFov: 50, adsTime: 0.2,
    hipPos: [0.175, -0.185, -0.385], hipRot: [0.015, 0.015, 0.0], adsEyeZ: -0.225, flashSize: 0.13,
    desc: '全息瞄具主力步枪，中距离全能。',
  },
  ax338: {
    id: 'ax338', cn: 'AX-338 栓动狙击枪', short: 'AX-338', cls: '狙击步枪 · 栓动 · 8x', mode: 'bolt',
    file: 'ax338_sniper.glb', optic: 'optic_sniper8x.glb', sight: 'scope',
    unlockLv: 9,
    rpm: 44, dmg: 175, headMul: 2.8, pellets: 1, mag: 5, reserve: 25, reload: 2.8,
    hipSpread: 0.06, adsSpread: 0.0004, moveSpread: 0.03, bloom: 0, maxBloom: 0,
    recoilPitch: 0.075, recoilYaw: 0.02, kick: 3.0, adsFov: 14, adsTime: 0.3,
    hipPos: [0.195, -0.192, -0.41], hipRot: [0.015, 0.01, 0.0], adsEyeZ: -0.240, flashSize: 0.16,
    desc: '8 倍高倍镜，开镜全屏瞄准，一枪定音。',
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
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.66, 0.60), bsScratch * 0.60 * uBSWear);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (0.80 + bsFine * 0.42) + bsGrime * 0.20 * uBSWear - bsScratch * 0.28 * uBSWear, 0.10, 1.0);
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float bsEdge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.68, 0.62), bsEdge * 0.44 * uBSWear * (0.35 + bsFine * 0.9));
        roughnessFactor = clamp(roughnessFactor - bsEdge * 0.26 * uBSWear * bsFine, 0.07, 1.0);
      `);
  };
  m.customProgramCacheKey = () => 'bsGunWear47-' + strength.toFixed(2);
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

export class WeaponView {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.01, 30);
    this.vmRoot = new THREE.Group(); this.scene.add(this.vmRoot);
    this.armsRoot = new THREE.Group(); this.vmRoot.add(this.armsRoot);
    this.hemi = new THREE.HemisphereLight(0xc9d1dc, 0x463a2e, 0.88); this.scene.add(this.hemi);
    this.dl = new THREE.DirectionalLight(0xffe8cc, 2.62); this.dl.position.set(0.55, 1.1, 0.9); this.scene.add(this.dl);
    // 冷色轮廓光勾出金属边缘 + 暖色环境反弹光，让做旧枪身有电影级层次
    this.rimL = new THREE.DirectionalLight(0xa9c4e6, 1.28); this.rimL.position.set(-0.9, 0.5, -0.7); this.scene.add(this.rimL);
    this.bounce = new THREE.DirectionalLight(0xd59b64, 0.80); this.bounce.position.set(0.1, -0.8, 0.4); this.scene.add(this.bounce);
    this.topFill = new THREE.DirectionalLight(0xdbe6ff, 0.60); this.topFill.position.set(-0.1, 1.2, -0.2); this.scene.add(this.topFill);
    this.smokes = [];
    const smokeTex = makeSmokeTexture();
    for (let i = 0; i < 7; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false, depthTest: true, color: 0xcabda6, fog: false }));
      sp.visible = false; sp.renderOrder = 5; this.scene.add(sp);
      this.smokes.push({ sp, life: 0, max: 0.55, vel: new THREE.Vector3() });
    }
    this._smokeIdx = 0; this._wp = new THREE.Vector3();
    this.rigs = {}; this.active = null; this.activeId = null;
    // 战术手套握持姿态（v33）：按枪型在插槽基础上微调，手套贴合握把/护木，袖管网格已裁掉
    this.armPoses = {
      k50:  { offR: [0.015, 0.045, -0.04], rotR: [-0.50, 0.00, 0.15], offL: [-0.015, 0.050, -0.06], rotL: [0.45, 0.15, -0.20] },
      default: { offR: [0.012, 0.060, -0.06], rotR: [-0.12, 0.00, 0.08], offL: [-0.005, 0.040, -0.04], rotL: [0.10, 0.10, -0.15] },
    };
    this._offR = new THREE.Vector3(); this._offL = new THREE.Vector3();
    this.adsBlend = 0; this.equipT = 1; this.recoil = 0; this.recoilRot = 0;
    this.sway = new THREE.Vector2(); this.bobPhase = 0; this.reloadDip = 0; this.reloadAmt = 0;
    this.flashT = 0; this.flashLight = 0;
    this.scoped = false; this.sprintDip = 0;
    this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._q = new THREE.Quaternion();
  }

  async load(onProgress) {
    const gl = new GLTFLoader();
    const armGltf = await gl.loadAsync('./assets/models/weapons/fp_arms.glb');
    this.leftArm = armGltf.scene.getObjectByName('Left_Arm_Root');
    this.rightArm = armGltf.scene.getObjectByName('Right_Arm_Root');
    this.leftArm.removeFromParent(); this.rightArm.removeFromParent();
    this.armsRoot.add(this.leftArm, this.rightArm);
    this.armsRoot.updateMatrixWorld(true);
    // v33 手部：保留精细分指战术手套本体，提亮成皮革/织物对比；整段袖管和长护腕网格直接裁掉，彻底消除黑色圆柱体
    const cutArmMesh = (o, zMax) => {
      const g = o.geometry, pos = g.attributes.position, idx = g.index; const keep = [];
      const zOf = (i) => pos.getZ(i);
      if (idx) {
        for (let i = 0; i < idx.count; i += 3) {
          const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
          if (zOf(a) <= zMax && zOf(b) <= zMax && zOf(c) <= zMax) keep.push(a, b, c);
        }
      } else {
        for (let i = 0; i < pos.count; i += 3) {
          if (zOf(i) <= zMax && zOf(i + 1) <= zMax && zOf(i + 2) <= zMax) keep.push(i, i + 1, i + 2);
        }
      }
      if (!keep.length) return;
      const map = new Map(), src = [], outIdx = [];
      for (const v of keep) { let nv = map.get(v); if (nv === undefined) { nv = src.length; map.set(v, nv); src.push(v); } outIdx.push(nv); }
      const ng = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(g.attributes)) {
        const item = attr.itemSize, arr = new Float32Array(src.length * item);
        for (let k = 0; k < src.length; k++) { const vi = src[k]; for (let c = 0; c < item; c++) arr[k * item + c] = attr.array[vi * item + c]; }
        ng.setAttribute(name, new THREE.BufferAttribute(arr, item));
      }
      ng.setIndex(outIdx); ng.computeVertexNormals(); ng.computeBoundingSphere(); o.geometry = ng;
    };
    for (const arm of [this.leftArm, this.rightArm]) {
      arm.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const m = o.material.clone(); const nm = m.name || '';
        m.envMapIntensity = 0.95;
        if (/Glove_Leather/i.test(nm)) { m.metalness = 0.03; m.roughness = 0.68; m.color.setRGB(2.35, 2.45, 2.65); attachGunWear(m, 0.34); }
        else if (/Glove_Fabric/i.test(nm)) { m.metalness = 0.02; m.roughness = 0.9; m.color.setRGB(1.75, 1.85, 2.0); attachGunWear(m, 0.28); cutArmMesh(o, 0.085); }
        else if (/Sleeve/i.test(nm)) { o.visible = false; return; }
        else if (/Carbon/i.test(nm)) { m.metalness = 0.34; m.roughness = 0.5; m.color.setRGB(1.35, 1.4, 1.5); attachGunWear(m, 0.3); }
        else if (/Grip_Rubber/i.test(nm)) { m.metalness = 0.03; m.roughness = 0.76; m.color.setRGB(1.2, 1.15, 1.05); attachGunWear(m, 0.3); }
        else if (/Watch_Dial/i.test(nm)) { m.emissiveIntensity = 1.35; }
        else if (/Gunmetal/i.test(nm)) { m.metalness = 0.82; m.roughness = 0.85; m.color.setRGB(1.3, 1.36, 1.45); attachGunWear(m, 0.6); }
        else { m.color.setRGB(1.2, 1.2, 1.22); attachGunWear(m, 0.4); }
        m.needsUpdate = true; o.material = m;
      });
    }
    const tuneGunMat = (m, wid = '') => {
      if (!m || !m.isMeshStandardMaterial) return;
      const nm = m.name || '';
      const oc = m.color.clone();
      const emissiveAmt = m.emissive ? (m.emissive.r + m.emissive.g + m.emissive.b) : 0;
      if (/glow|tritium|cyan|emissive|reticle|lens|dot|glass/i.test(nm) || emissiveAmt > 0.25) {
        m.emissiveIntensity = Math.max(m.emissiveIntensity || 1, 1.75); m.needsUpdate = true; return;
      }
      if (m.normalMap) { const s0 = m.normalScale?.x || 1; m.normalScale?.set(s0 * 1.55, s0 * 1.55); }
      // 保留模型原始材质分色；把 FDE/沙色涂层在保留原贴图明暗的基础上偏成橄榄军绿（参考图做旧绿枪的观感，不照搬）
      if (/Cerakote_FDE|Polymer_Tan/i.test(nm)) {
        m.color.setRGB(0.68, 1.00, 0.60).multiply(oc); m.metalness = 0.14; m.roughness = 0.86;
        m.envMapIntensity = 0.78; m.color.multiplyScalar(1.12); attachGunWear(m, 1.18); m.needsUpdate = true; return;
      }
      if (/Tactical_Olive/i.test(nm)) {
        m.color.setRGB(1.02, 1.10, 0.88).multiply(oc); m.metalness = 0.10; m.roughness = 0.86;
        m.envMapIntensity = 0.78; attachGunWear(m, 1.05); m.needsUpdate = true; return;
      }
      if (m.metalness !== undefined && m.metalness > 0.55) {
        // 真枪金属：保留原本发黑/发银的分件色，叠加战损油泥/铜绿/划痕/磨边，用环境反射拉出金属质感
        m.metalness = Math.min(0.95, m.metalness * 1.04); m.roughness = Math.max(0.74, m.roughness ?? 1.0);
        m.color.copy(oc).multiplyScalar(1.42); m.envMapIntensity = 1.15; attachGunWear(m, 1.12);
      } else {
        // 聚合物/握把：保留原分色 + 轻微磨脏，不再一路压成黑塑料
        m.metalness = Math.min(m.metalness ?? 0, 0.12); m.roughness = Math.max(0.84, m.roughness ?? 1.0);
        m.color.copy(oc).multiplyScalar(1.16); m.envMapIntensity = 0.82; attachGunWear(m, 0.88);
      }
      m.needsUpdate = true;
    };
    const flashTex = makeFlashTexture();
    let done = 0; const total = WEAPON_ORDER.length + WEAPON_ORDER.filter(k => WEAPONS[k].optic).length;
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      const [g, og] = await Promise.all([gl.loadAsync('./assets/models/weapons/' + def.file), def.optic ? gl.loadAsync('./assets/models/weapons/' + def.optic) : Promise.resolve(null)]);
      done += og ? 2 : 1; onProgress && onProgress(done / total);
      const root = g.scene;
      root.traverse(o => {
        if (o.isMesh) {
          o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
          if (o.material) { const m = o.material.clone(); tuneGunMat(m, id); o.material = m; }
        }
      });
      const pivot = new THREE.Group(); pivot.add(root); this.vmRoot.add(pivot);
      // 瞄具
      let opticScene = null;
      if (og) {
        opticScene = og.scene;
        opticScene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
        const socket = root.getObjectByName('Optic_Socket');
        if (socket) socket.add(opticScene);
        const buisR = root.getObjectByName('BUIS_Rear'); if (buisR) buisR.visible = false;
        const buisF = root.getObjectByName('BUIS_Front'); if (buisF) buisF.rotation.x = Math.PI * 0.48;
      }
      // 枪口焰：小型星芒 Sprite + 炽白核心（永远正对镜头，尺寸按枪种缩小，不再挡住准星与敌人）
      const flashGroup = new THREE.Group();
      const starMat = new THREE.SpriteMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, color: 0xffc27a, toneMapped: false, fog: false });
      const coreMat = new THREE.SpriteMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, color: 0xfff0d0, toneMapped: false, fog: false });
      const starSpr = new THREE.Sprite(starMat); starSpr.scale.setScalar(1.0);
      const coreSpr = new THREE.Sprite(coreMat); coreSpr.scale.setScalar(0.52);
      flashGroup.add(starSpr, coreSpr); flashGroup.visible = false;
      flashGroup.scale.setScalar(def.flashSize || 0.1);
      const muzzleSocket = root.getObjectByName('Muzzle_Socket');
      const muzzleLocal = new THREE.Vector3(0, 0.05, -0.5);
      if (muzzleSocket) {
        // 计算枪口 socket 在 pivot 坐标系下的位置，挂在 pivot 上（不受后续 socket 变换影响）
        pivot.updateMatrixWorld(true);
        const wp = new THREE.Vector3(); muzzleSocket.getWorldPosition(wp);
        muzzleLocal.copy(wp);
      }
      flashGroup.position.copy(muzzleLocal);
      pivot.add(flashGroup);
      // 瞄准基准点
      pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); pivot.updateMatrixWorld(true);
      let target = null;
      if (opticScene) target = opticScene.getObjectByName('Reticle_Center');
      if (!target) target = root.getObjectByName('IronSight_Target');
      const adsLocal = new THREE.Vector3(0, 0.075, 0);
      if (target) target.getWorldPosition(adsLocal);
      const rs = root.getObjectByName('RightHand_Socket'), ls = root.getObjectByName('LeftHand_Socket');
      this.rigs[id] = { def, root, pivot, opticScene, flashGroup, flashStar: starSpr, flashSize: def.flashSize || 0.1, muzzleLocal, adsLocal, rs, ls, muzzleSocket };
      pivot.visible = false;
    }
    return this;
  }

  setEnvironment(env) { this.scene.environment = env; this.scene.environmentIntensity = 1.14; }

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
    this.flashT = 0.05; this.flashLight = 1;
    const fg = this.active.flashGroup;
    fg.visible = true;
    if (this.active.flashStar) this.active.flashStar.material.rotation = Math.random() * Math.PI * 2;
    const base = this.active.flashSize || 0.1;
    fg.scale.setScalar(base * (0.9 + Math.random() * 0.22));
    // 枪口硝烟：每次开火吐出 1 团，逐帧上飘扩散淡出
    const sm = this.smokes[this._smokeIdx++ % this.smokes.length];
    if (sm) {
      fg.updateWorldMatrix(true, false);
      fg.getWorldPosition(this._wp);
      sm.sp.position.copy(this._wp).add(new THREE.Vector3((Math.random() - 0.5) * 0.02, 0.015, 0.05));
      sm.sp.scale.setScalar(0.07 + Math.random() * 0.025);
      sm.life = sm.max = 0.42 + Math.random() * 0.18;
      sm.vel.set((Math.random() - 0.5) * 0.18, 0.18 + Math.random() * 0.12, -0.55 - Math.random() * 0.25);
      sm.sp.material.rotation = Math.random() * 6.283;
      sm.sp.visible = true;
      sm.sp.material.opacity = 0.34;
    }
  }

  setReloading(t01) { this.reloadAmt = t01; }

  updateSmoke(dt) {
    for (const sm of this.smokes) {
      if (sm.life <= 0) continue;
      sm.life -= dt;
      if (sm.life <= 0) { sm.sp.visible = false; continue; }
      const k = sm.life / sm.max;
      sm.sp.position.addScaledVector(sm.vel, dt);
      sm.vel.multiplyScalar(Math.max(0.2, 1 - 2.2 * dt)); sm.vel.y += dt * 0.18;
      sm.sp.scale.setScalar(0.075 + (1 - k) * 0.34);
      sm.sp.material.opacity = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.30 + k * 0.04;
      sm.sp.material.rotation += dt * 0.35;
    }
  }

  update(dt, p) {
    // p: { adsBlend, moveAmt, grounded, lookDX, lookDY, reloading (0..1 or -1), sprinting, alive }
    this.updateSmoke(dt);
    if (!this.active) return;
    const rig = this.active, def = rig.def;
    // 收尾计时
    this.equipT = Math.min(1, this.equipT + dt / 0.34);
    const eq = 1 - Math.pow(1 - this.equipT, 3);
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
    rig.pivot.visible = this.activeId === def.id && !this.scoped;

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

    // 手臂跟随枪身插槽
    rig.pivot.updateMatrixWorld(true);
    this.armsRoot.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.armsRoot.matrixWorld).invert();
    const rightVis = p.alive !== false && this.equipT > 0.25 && !this.scoped;
    this.armsRoot.visible = rightVis;
    if (!rightVis) return;
    const ao = THREE.MathUtils.lerp(1, 0.42, s);
    const pose = this.armPoses[def.id] || this.armPoses.default;
    const offR = this._offR.set(pose.offR[0] * ao, pose.offR[1] * ao, pose.offR[2] * ao);
    const offL = this._offL.set(pose.offL[0] * ao, pose.offL[1] * ao, pose.offL[2] * ao);
    if (rig.rs) {
      rig.rs.getWorldPosition(this._v).applyMatrix4(inv);
      this.rightArm.position.copy(this._v).add(offR);
      this.rightArm.rotation.set(rig.pivot.rotation.x + pose.rotR[0], rig.pivot.rotation.y + pose.rotR[1], rig.pivot.rotation.z + pose.rotR[2], 'YXZ');
      this.rightArm.visible = true;
    }
    if (rig.ls) {
      rig.ls.getWorldPosition(this._v).applyMatrix4(inv);
      this.leftArm.position.copy(this._v).add(offL);
      this.leftArm.rotation.set(rig.pivot.rotation.x + pose.rotL[0], rig.pivot.rotation.y + pose.rotL[1], rig.pivot.rotation.z + pose.rotL[2], 'YXZ');
      this.leftArm.visible = true;
    } else this.leftArm.visible = false;

    // 枪口点光源（只影响武器场景）
    if (this.flashLight > 0.02) {
      this.dl.intensity = 2.35 + this.flashLight * 1.8; this.dl.position.set(0.1, 0.3, -0.6);
    } else { this.dl.intensity = 2.35; this.dl.position.set(0.55, 1.1, 0.9); }
  }

  resize(aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }

  render() {
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.camera);
  }
}