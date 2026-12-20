// ============================================================
//  BUILD 50 · 第一人称写实特战兵（玩家可操控）
//  · 视角为真正 FPS 第一人称：镜头位于角色眼位，头盔/面部在 FP 下隐藏，保留真实躯干、双臂与手套
//  · 手臂与手来自写实角色骨骼（soldier.glb），双骨 IK 直接握住枪模 RightHand_Socket / LeftHand_Socket
//  · 枪械动作完整：腰射摆动 / 呼吸 / 步伐 / 开镜居中 / 后坐力 / 枪口焰 / 冲刺收枪 / 换弹翻转 / 切枪上抬 / 落地下沉
//  · BUILD 50 特战装备：全覆面防毒面具 + 战术护目镜 + 头盔导轨/NVG 座/耳机 + 负重背心弹匣包 + 电台 +
//    战术背包 + 肩甲 + 腿挂枪套 + 前臂护具/腕部终端；深色夜战迷彩，面部零裸露
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildFPGloves, buildFPSleeve, collapseOriginalHands, stripOriginalForearms, decorateFPArms } from './fp_hands.js?v=60';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm01 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const Y_AXIS = V3(0, 1, 0);
const _v = V3(), _v2 = V3(), _v3 = V3(), _v4 = V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

function makeFlashTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128); g.translate(64, 64);
  const spike = (a, len, wid, alpha) => {
    g.save(); g.rotate(a);
    const lg = g.createLinearGradient(0, 0, len, 0); lg.addColorStop(0, `rgba(255,245,215,${alpha})`); lg.addColorStop(0.5, `rgba(255,180,84,${alpha * 0.6})`); lg.addColorStop(1, 'rgba(255,110,30,0)');
    g.fillStyle = lg; g.beginPath(); g.moveTo(0, -wid); g.lineTo(len, 0); g.lineTo(0, wid); g.closePath(); g.fill(); g.restore();
  };
  for (let i = 0; i < 6; i++) spike(i * Math.PI / 3, i % 2 ? 42 : 60, i % 2 ? 4.5 : 5.5, i % 2 ? 0.78 : 0.96);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 26); gr.addColorStop(0, 'rgba(255,252,235,1)'); gr.addColorStop(0.4, 'rgba(255,205,130,0.75)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 26, 0, 6.283); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// BUILD 51：AX-338 真实 3D 光学瞄准镜分划板（世界空间贴在镜筒内，随枪移动/呼吸/后坐，屏幕空间不再用黑遮罩）
function makeScopeReticleTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512); g.lineCap = 'butt';
  const line = (x1, y1, x2, y2, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const dark = 'rgba(4,5,6,0.98)', edge = 'rgba(238,228,205,0.55)';
  // 外段粗柱 + 浅色极细描边（在雨夜暗背景/亮背景上都能看清）
  for (const [a, b, c2, d] of [[0,256,160,256],[352,256,512,256],[256,0,256,160],[256,352,256,512]]) { line(a, b, c2, d, 16, 'rgba(238,228,205,0.34)'); line(a, b, c2, d, 12, dark); }
  // 内细十字（留中心缺口）
  for (const [a, b, c2, d] of [[160,256,246,256],[266,256,352,256],[256,160,256,246],[256,266,256,352]]) { line(a, b, c2, d, 5.4, edge); line(a, b, c2, d, 3.0, dark); }
  // 密位刻度（带浅色底边）
  for (let i = 1; i <= 6; i++) {
    const o = 38 + i * 21, len = i % 2 === 0 ? 14 : 8;
    for (const [x1, y1, x2, y2] of [[256 - o, 256 - len, 256 - o, 256 + len], [256 + o, 256 - len, 256 + o, 256 + len], [256 - len, 256 - o, 256 + len, 256 - o], [256 - len, 256 + o, 256 + len, 256 + o]]) { line(x1, y1, x2, y2, 5.0, 'rgba(238,228,205,0.30)'); line(x1, y1, x2, y2, 2.8, dark); }
  }
  for (const [x, y] of [[256 - 80, 256 + 52], [256 + 80, 256 + 52], [256 - 80, 256 - 52], [256 + 80, 256 - 52]]) { g.fillStyle = dark; g.beginPath(); g.arc(x, y, 3.4, 0, 6.283); g.fill(); }
  // 中央红色发光点（雨夜高对比）
  g.shadowColor = 'rgba(255,45,28,0.95)'; g.shadowBlur = 16;
  g.fillStyle = '#ff3524'; g.beginPath(); g.arc(256, 256, 5.8, 0, 6.283); g.fill();
  g.shadowBlur = 0; g.fillStyle = '#ffe0cc'; g.beginPath(); g.arc(256, 256, 2.2, 0, 6.283); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function addMesh(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(p[0], p[1], p[2]); m.rotation.set(r[0], r[1], r[2]); m.scale.set(s[0], s[1], s[2]);
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = true;
  parent.add(m); return m;
}

// BUILD 60：fp_arms 静态双前臂 GLB 按枪型摆位——右手在握把/扳机侧，左臂前伸到护木/泵动护木/前握把
const ARM_TUNE = {
  // pos: 左臂根(手掌)在枪模局部的偏移；rot: 左前臂旋转；sz: 沿前臂轴(Z)拉伸，让肘端留在画面左下外、手掌落在护木
  // rrot: 右前臂外旋，让袖管自然从画面右下边缘伸出，不横压在机匣上
  k50:   { pos: [-0.015, -0.040, -0.075], rot: [0.30, -0.30, 0.20], sz: 1.75, rrot: [0.0, 0.80, 0.05] },
  mp9:   { pos: [-0.018, -0.034, -0.185], rot: [0.32, -0.28, 0.20], sz: 1.80, rrot: [0.0, 0.28, 0.0] },
  vx47:  { pos: [-0.020, -0.034, -0.275], rot: [0.34, -0.26, 0.22], sz: 2.00, rrot: [0.0, 0.30, 0.0] },
  ax338: { pos: [-0.024, -0.030, -0.315], rot: [0.34, -0.24, 0.22], sz: 2.10, rrot: [0.0, 0.30, 0.0] },
  m890:  { pos: [-0.024, -0.034, -0.270], rot: [0.34, -0.26, 0.22], sz: 2.00, rrot: [0.0, 0.30, 0.0] },
  aa12:  { pos: [-0.024, -0.034, -0.270], rot: [0.34, -0.26, 0.22], sz: 2.00, rrot: [0.0, 0.30, 0.0] },
};
export class PlayerModel {
  constructor() {
    this.root = new THREE.Group(); this.root.name = 'PlayerSoldier';
    this.inner = new THREE.Group(); this.root.add(this.inner);
    this.gunMount = new THREE.Group(); this.root.add(this.gunMount);
    this.loaded = false;
    this.guns = {};
    this.activeGunId = null;
    this.flashT = 0;
    this._bones = {}; this._rest = {};
    this._arm = {};
    this._mixer = null; this._acts = {}; this._animActive = false; this._fpRestDone = false;
    this._gearRoot = null; this._headGear = null;
    this.firstPerson = true;
    this._eyeBobT = 0; this._lookSwayX = 0; this._lookSwayY = 0; this._strafeRoll = 0; this._stepBob = 0;
    this._tmpQ = new THREE.Quaternion();
    this._hipTune = { x: 0.045, y: 0.0, z: 0.005, yaw: -0.055 }; // BUILD 55：腰射枪位右下收拢，枪托退出镜头近景、不挡视野，左臂自然托护木
    this._handTune = { rOff: [0.012, -0.012, 0.010], lOff: [0, 0, 0], rF: [-0.10, -0.48, -1.0], rX: [-1.0, 0.24, 0.05], lF: [0.90, 0.28, -0.55], lX: [0.25, -0.95, 0.05] };
    this._adsHandScale = 0.68;
    // BUILD 59：真实第一人称手臂 fp_arms.glb + 程序化换弹/拉栓部件
    this.armsModel = null; this.armsLeft = null; this.armsRight = null;
    this._armsBasePos = new THREE.Vector3(0.032, -0.018, 0.022);
    this._armsBaseRot = new THREE.Euler(-0.015, 0.045, -0.025, 'YXZ');
    this._armsBaseScale = 0.91;
    this._armsLeftBase = new THREE.Vector3();
    this.boltActive = false; this.boltT = 0; this.boltDur = 0.82; this.boltEjectDone = false;
    this._prewarmAll = false;
    this._buildFlash();
  }

  _buildFlash() {
    const tex = makeFlashTex();
    this.flashGroup = new THREE.Group(); this.flashGroup.visible = false;
    // BUILD 59：枪口火光克制化——暖琥珀核心不再过曝泛白（toneMapped 开启），爆炸亮度交给短促 sprite
    this.flashStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffa94f, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: true, fog: true }));
    this.flashCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffd39a, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: true, fog: true }));
    this.flashStar.scale.setScalar(0.90); this.flashCore.scale.setScalar(0.36);
    this.flashGroup.add(this.flashStar, this.flashCore);
    // 点光源强度 6.0→2.35（-60.8%）、照射距离 9→3.6（-60%），避免瞬间过曝整片雨幕与墙面
    this.flashLight = new THREE.PointLight(0xffb35c, 0, 3.6, 2.0); this.flashLight.castShadow = false;
    this.root.add(this.flashGroup, this.flashLight);
  }

  _captureRest() {
    const model = this.model;
    model.traverse(o => {
      if (!o.isBone) return;
      this._bones[o.name] = o;
      this._rest[o.name] = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() };
    });
    model.updateMatrixWorld(true);
    const setup = (side, upperName, foreName, handName, shName) => {
      const upper = this._bones[upperName], fore = this._bones[foreName], hand = this._bones[handName], sh = this._bones[shName];
      if (!upper || !fore || !hand || !sh) return null;
      const rqU = this._rest[upperName].q.clone(), rqF = this._rest[foreName].q.clone();
      const dirU = fore.position.clone().normalize().applyQuaternion(rqU).normalize();
      const dirF = hand.position.clone().normalize().applyQuaternion(rqF).normalize();
      const pU = upper.getWorldPosition(V3()), pF = fore.getWorldPosition(V3()), pH = hand.getWorldPosition(V3());
      const L1 = pU.distanceTo(pF), L2 = pF.distanceTo(pH);
      return { side, upper, fore, hand, sh, rqU, rqF, dirU, dirF, L1, L2, shRestQ: this._rest[shName].q.clone() };
    };
    this._arm.R = setup(1, 'RightArm', 'RightForeArm', 'RightHand', 'RightShoulder');
    this._arm.L = setup(-1, 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftShoulder');
  }

  // BUILD 52：收起原 glb 张开的固定手掌，挂上带完整握持手势的写实战术手套
  _setupFPGloves() {
    if (!this.model || !this._bones.RightHand || !this._bones.LeftHand) return;
    collapseOriginalHands(this.model);
    stripOriginalForearms(this.model);
    const { R, L } = buildFPGloves();
    for (const [hn, g] of [['RightHand', R], ['LeftHand', L]]) {
      const b = this._bones[hn]; if (!b) continue;
      b.add(g);
      const sc = b.getWorldScale(V3());
      const inv = 1 / (sc.x || 1);
      g.userData.baseScale = inv;
      g.scale.set(inv, 1 / (sc.y || 1), 1 / (sc.z || 1));
      g.position.set(0, 0, 0); g.quaternion.identity();
      g.updateMatrixWorld(true);
    }
    this._fpGloveR = R; this._fpGloveL = L;
    // 上臂+前臂战术袖：贴合 UpperArm / ForeArm 骨，完全替代已剔除的原迷彩手臂；+Y 对准各骨→下一关节方向
    for (const [arm, side] of [[this._arm.R, 'R'], [this._arm.L, 'L']]) {
      if (!arm) continue;
      const mount = (bone, targetBone, lenM, upper, key) => {
        if (!bone || !targetBone) return;
        const sl = buildFPSleeve(side, lenM, upper);
        bone.add(sl);
        const sc = bone.getWorldScale(V3());
        const dir = targetBone.position.clone().normalize();
        sl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        sl.scale.setScalar(1 / Math.max(0.0001, (Math.abs(sc.x) + Math.abs(sc.y) + Math.abs(sc.z)) / 3));
        sl.position.set(0, 0, 0); sl.updateMatrixWorld(true);
        this[key] = sl;
      };
      mount(arm.fore, arm.hand, arm.L2, false, side === 'R' ? '_fpSleeveR' : '_fpSleeveL');
      mount(arm.upper, arm.fore, arm.L1, true, side === 'R' ? '_fpUpperSleeveR' : '_fpUpperSleeveL');
    }
  }

  // ---- BUILD 50：全套特战装备（全覆面，面部零裸露） ----
  _buildSpecOpsGear() {
    const matRubber = new THREE.MeshStandardMaterial({ color: 0x0b0d0e, roughness: 0.72, metalness: 0.06, envMapIntensity: 0.55 });
    const matArmor = new THREE.MeshStandardMaterial({ color: 0x1c231d, roughness: 0.62, metalness: 0.24, envMapIntensity: 0.7 });
    const matPouch = new THREE.MeshStandardMaterial({ color: 0x202820, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.4 });
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x2b3032, roughness: 0.36, metalness: 0.86, envMapIntensity: 1.1 });
    const matFilter = new THREE.MeshStandardMaterial({ color: 0x4a5144, roughness: 0.46, metalness: 0.62, envMapIntensity: 0.95 });
    const matStrap = new THREE.MeshStandardMaterial({ color: 0x11130f, roughness: 0.93, metalness: 0.02, envMapIntensity: 0.3 });
    const matVisor = new THREE.MeshPhysicalMaterial({ color: 0x05141b, roughness: 0.045, metalness: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.3 });
    const matPatch = new THREE.MeshStandardMaterial({ color: 0xb54a1c, roughness: 0.72, metalness: 0.05, emissive: 0x2a0d03, emissiveIntensity: 0.6 });
    const matLens = new THREE.MeshStandardMaterial({ color: 0x16323a, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.8 });
    const gear = new THREE.Group(); gear.name = 'SpecOpsGear';
    this.inner.add(gear); this._gearRoot = gear;
    const B = this._bones;
    const attachAt = (boneName, worldPos, fallbackParent) => {
      const g = new THREE.Group();
      if (B[boneName]) { g.position.copy(worldPos); fallbackParent.add(g); fallbackParent.updateMatrixWorld(true); B[boneName].attach(g); }
      else { g.position.copy(worldPos); fallbackParent.add(g); }
      return g;
    };
    const hw = B.Head ? B.Head.getWorldPosition(V3()).clone() : V3(0, 1.62, 0);
    hw.y += 0.094; hw.z += 0.006; // Head 骨骼原点在下巴/颈根，上移到颅骨中心，头套/面罩才能完整包住脸
    // ——— 头部：全覆面防毒面具 + 黑化护目镜 + 头盔附件（面部零裸露） ———
    const hg = attachAt('Head', hw, gear); this._headGear = hg;
    // 巴拉克拉法头套（加厚不透明黑布，完整吞没原脸/鼻/下颌/脖颈，只留护目镜与面具在前）
    addMesh(hg, new THREE.SphereGeometry(0.126, 28, 20), matStrap, [0, -0.008, 0.004], [0, 0, 0], [0.98, 1.07, 1.0]);
    addMesh(hg, new THREE.CylinderGeometry(0.088, 0.105, 0.11, 20), matStrap, [0, -0.125, 0.012], [0.06, 0, 0], [1.0, 1.0, 0.92]); // 颈部围脖
    addMesh(hg, new THREE.TorusGeometry(0.090, 0.020, 10, 24), matStrap, [0, -0.088, 0.008], [Math.PI / 2, 0, 0], [1.0, 0.92, 1.0]);
    // 防毒面具主体（下颌 / 口鼻罩，压在头套外层）
    addMesh(hg, new THREE.SphereGeometry(0.084, 24, 18), matRubber, [0, -0.052, -0.096], [0.15, 0, 0], [1.05, 0.95, 0.98]);
    addMesh(hg, new THREE.SphereGeometry(0.052, 18, 14), matRubber, [0, -0.062, -0.144], [0, 0, 0], [1.0, 0.86, 0.95]);
    // 双目护目镜（一体式深色镜面，不露眼睛）+ 镜框 + 加压带
    addMesh(hg, new THREE.SphereGeometry(0.100, 26, 18), matVisor, [0, 0.020, -0.090], [0.10, 0, 0], [1.02, 0.47, 0.60]);
    addMesh(hg, new THREE.TorusGeometry(0.090, 0.012, 8, 26), matArmor, [0, 0.016, -0.092], [0.08, 0, 0], [1.12, 0.56, 1.0]);
    addMesh(hg, new THREE.BoxGeometry(0.235, 0.024, 0.038), matStrap, [0, 0.036, 0.0], [0, 0, 0], [1, 1, 1]);
    addMesh(hg, new THREE.SphereGeometry(0.072, 18, 14), matStrap, [0, 0.022, -0.052], [0, 0, 0], [1.22, 0.68, 0.55]); // 护目镜包边内衬
    // 双侧滤毒罐（斜向前外侧）+ 端盖 + 卡箍
    for (const s of [-1, 1]) {
      const fg = new THREE.Group(); fg.position.set(s * 0.062, -0.050, -0.136); fg.rotation.set(1.25, 0, s * -0.42); hg.add(fg);
      addMesh(fg, new THREE.CylinderGeometry(0.034, 0.036, 0.060, 18), matFilter, [0, 0.020, 0]);
      addMesh(fg, new THREE.CylinderGeometry(0.038, 0.038, 0.014, 18), matMetal, [0, 0.052, 0]);
      addMesh(fg, new THREE.CylinderGeometry(0.028, 0.030, 0.010, 18), matRubber, [0, -0.012, 0]);
      for (let k = 0; k < 3; k++) addMesh(fg, new THREE.TorusGeometry(0.036, 0.0035, 6, 18), matMetal, [0, 0.006 + k * 0.016, 0], [Math.PI / 2, 0, 0]);
    }
    // 正前方呼气阀 + 通话器
    addMesh(hg, new THREE.CylinderGeometry(0.022, 0.025, 0.028, 16), matMetal, [0, -0.068, -0.178], [Math.PI / 2, 0, 0]);
    addMesh(hg, new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12), matRubber, [0, -0.068, -0.195], [Math.PI / 2, 0, 0]);
    addMesh(hg, new THREE.BoxGeometry(0.030, 0.016, 0.022), matArmor, [0.042, -0.078, -0.160], [0.2, 0.3, 0]);
    // 头套面罩固定带 / 侧扣
    for (const s of [-1, 1]) {
      addMesh(hg, new THREE.TorusGeometry(0.122, 0.009, 6, 24, Math.PI * 1.05), matStrap, [0, 0.0, 0.004], [0, 0, s > 0 ? 0 : Math.PI], [1.0, 1.07, 1.0]);
      addMesh(hg, new THREE.BoxGeometry(0.024, 0.05, 0.04), matArmor, [s * 0.120, 0.028, -0.015], [0, 0, s * 0.12]);
    }
    // 头盔耳机（双侧耳罩 + 降噪壳 + 麦克风臂）
    for (const s of [-1, 1]) {
      addMesh(hg, new THREE.CylinderGeometry(0.043, 0.046, 0.034, 16), matArmor, [s * 0.129, 0.002, 0.004], [0, 0, Math.PI / 2]);
      addMesh(hg, new THREE.CylinderGeometry(0.026, 0.026, 0.038, 14), matMetal, [s * 0.131, 0.002, 0.004], [0, 0, Math.PI / 2]);
    }
    addMesh(hg, new THREE.TorusGeometry(0.022, 0.005, 6, 16, Math.PI), matMetal, [-0.118, -0.026, -0.082], [0.9, 0.35, 0.1]);
    addMesh(hg, new THREE.BoxGeometry(0.018, 0.014, 0.038), matStrap, [-0.098, -0.062, -0.126], [0.35, 0.15, 0]);
    // 头盔前部 NVG 座 / 导轨 / 配重包 / 天线
    addMesh(hg, new THREE.BoxGeometry(0.052, 0.046, 0.028), matMetal, [0, 0.132, -0.116], [-0.2, 0, 0]);
    addMesh(hg, new THREE.BoxGeometry(0.032, 0.022, 0.042), matArmor, [0, 0.112, -0.140], [-0.15, 0, 0]);
    for (const s of [-1, 1]) {
      addMesh(hg, new THREE.BoxGeometry(0.018, 0.036, 0.098), matArmor, [s * 0.118, 0.080, -0.018], [0, 0, s * -0.16]);
      addMesh(hg, new THREE.BoxGeometry(0.011, 0.009, 0.064), matMetal, [s * 0.128, 0.080, -0.018]);
    }
    addMesh(hg, new THREE.BoxGeometry(0.118, 0.068, 0.050), matPouch, [0, 0.082, 0.118], [0.22, 0, 0]);
    addMesh(hg, new THREE.CylinderGeometry(0.0035, 0.003, 0.20, 6), matMetal, [-0.095, 0.165, 0.075], [0.14, 0, 0.10]);
    addMesh(hg, new THREE.SphereGeometry(0.007, 8, 6), matPatch, [-0.108, 0.265, 0.062]);
    // 面罩侧面快拆扣
    for (const s of [-1, 1]) addMesh(hg, new THREE.BoxGeometry(0.014, 0.022, 0.055), matMetal, [s * 0.088, -0.028, -0.060]);

    // ——— 躯干：重型战术背心 + 弹匣包 + 电台 + 背包（在 Spine02 骨骼附近） ———
    const sw = B.Spine02 ? B.Spine02.getWorldPosition(V3()).clone() : V3(0, 1.28, 0);
    const tg = attachAt('Spine02', sw, gear);
    const spineOff = sw.y; // world y of bone; build relative offsets around it
    // 胸前加厚护板与 MOLLE 排
    addMesh(tg, new THREE.BoxGeometry(0.280, 0.230, 0.058), matArmor, [0, 0.055, -0.145]);
    addMesh(tg, new THREE.BoxGeometry(0.260, 0.050, 0.072), matPouch, [0, 0.165, -0.140]);
    // 一排 4 个弹匣包 + 翻盖
    for (let i = -1.5; i <= 1.5; i++) {
      addMesh(tg, new THREE.BoxGeometry(0.054, 0.115, 0.050), matPouch, [i * 0.060, 0.010, -0.185]);
      addMesh(tg, new THREE.BoxGeometry(0.056, 0.030, 0.054), matStrap, [i * 0.060, 0.074, -0.188]);
      addMesh(tg, new THREE.CylinderGeometry(0.005, 0.005, 0.070, 6), matMetal, [i * 0.060, 0.084, -0.206], [0, 0, 0]); // 弹匣露出顶
    }
    // 左胸电台 + 天线 + 手咪线
    addMesh(tg, new THREE.BoxGeometry(0.062, 0.105, 0.040), matMetal, [-0.118, 0.078, -0.172], [0, 0.1, 0]);
    addMesh(tg, new THREE.CylinderGeometry(0.0032, 0.0026, 0.20, 6), matRubber, [-0.148, 0.215, -0.150], [0.05, 0, 0.08]);
    addMesh(tg, new THREE.BoxGeometry(0.044, 0.026, 0.02), matArmor, [-0.118, 0.126, -0.196]);
    addMesh(tg, new THREE.TorusGeometry(0.026, 0.004, 5, 14, Math.PI * 1.2), matRubber, [-0.098, 0.010, -0.190], [0, 0, 0.3]);
    // 右胸工具包 / 荧光棒 / 止血带
    addMesh(tg, new THREE.BoxGeometry(0.070, 0.090, 0.045), matPouch, [0.118, 0.038, -0.182]);
    addMesh(tg, new THREE.CylinderGeometry(0.009, 0.009, 0.10, 8), matPatch, [0.145, 0.145, -0.150], [0, 0, 0.25]);
    addMesh(tg, new THREE.TorusGeometry(0.022, 0.006, 6, 14), matStrap, [0.092, 0.135, -0.181]);
    // 侧腰弹匣/杂物包
    for (const s of [-1, 1]) {
      addMesh(tg, new THREE.BoxGeometry(0.045, 0.12, 0.10), matPouch, [s * 0.175, 0.015, -0.02]);
      addMesh(tg, new THREE.BoxGeometry(0.050, 0.028, 0.105), matStrap, [s * 0.178, 0.078, -0.02]);
    }
    // 背囊 + 睡袋卷 + 背部电台
    addMesh(tg, new THREE.BoxGeometry(0.285, 0.36, 0.145), matPouch, [0, 0.055, 0.180]);
    addMesh(tg, new THREE.BoxGeometry(0.240, 0.18, 0.075), matArmor, [0, 0.115, 0.270]);
    addMesh(tg, new THREE.CylinderGeometry(0.060, 0.060, 0.30, 14), matArmor, [0, 0.265, 0.185], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) {
      addMesh(tg, new THREE.BoxGeometry(0.028, 0.33, 0.06), matStrap, [s * 0.095, 0.05, 0.255]);
      addMesh(tg, new THREE.BoxGeometry(0.024, 0.26, 0.035), matStrap, [s * 0.095, 0.14, -0.165], [0.1, 0, 0]);
    }
    // 肩甲（挂在 Shoulder 骨骼上更贴身）
    for (const s of [['RightShoulder', 1], ['LeftShoulder', -1]]) {
      const bn = B[s[0]]; if (!bn) continue;
      const wp = bn.getWorldPosition(V3()).clone(); wp.x += s[1] * 0.025; wp.y += 0.035;
      const sg = attachAt(s[0], wp, gear);
      addMesh(sg, new THREE.SphereGeometry(0.088, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), matArmor, [0, 0.0, 0], [0, 0, s[1] * -0.25], [1.08, 0.78, 1.02]);
      addMesh(sg, new THREE.BoxGeometry(0.045, 0.065, 0.085), matPouch, [s[1] * 0.058, -0.03, 0.0], [0, 0, s[1] * -0.2]);
    }
    // BUILD 52：取消前臂粗大护臂（第一人称袖子臃肿、像救生圈），仅保留贴身的左腕微型终端（腕带由手套束口承担）
    {
      const bn = B.LeftForeArm, hn = B.LeftHand;
      if (bn && hn) {
        const wa = bn.getWorldPosition(V3()).clone(), wb = hn.getWorldPosition(V3()).clone();
        const pos = wa.clone().lerp(wb, 0.86);
        const fg = attachAt('LeftForeArm', pos, gear);
        const dir = wb.clone().sub(wa).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir);
        fg.quaternion.copy(q).invert();
        addMesh(fg, new THREE.BoxGeometry(0.038, 0.044, 0.018), matMetal, [0, 0.008, -0.044]);
        addMesh(fg, new THREE.BoxGeometry(0.028, 0.028, 0.006), matLens, [0, 0.010, -0.054]);
        addMesh(fg, new THREE.BoxGeometry(0.042, 0.010, 0.022), matStrap, [0, 0.030, -0.040]);
      }
    }
    // 右腿腿挂枪套 + 绑带
    if (B.RightUpLeg) {
      const lw = B.RightUpLeg.getWorldPosition(V3()).clone(); lw.x -= 0.105; lw.y -= 0.15;
      const lg = attachAt('RightUpLeg', lw, gear);
      addMesh(lg, new THREE.BoxGeometry(0.058, 0.17, 0.078), matPouch, [0, 0, 0.0]);
      addMesh(lg, new THREE.BoxGeometry(0.030, 0.14, 0.036), matMetal, [0, 0.03, 0.0]);
      for (const yy of [-0.075, 0.055]) addMesh(lg, new THREE.TorusGeometry(0.089, 0.013, 6, 16), matStrap, [0.065, yy, 0.0], [0, 0, Math.PI / 2], [1.0, 1.15, 1.0]);
    }
    // 左腿战术腿包
    if (B.LeftUpLeg) {
      const lw = B.LeftUpLeg.getWorldPosition(V3()).clone(); lw.x += 0.115; lw.y -= 0.16;
      const lg = attachAt('LeftUpLeg', lw, gear);
      addMesh(lg, new THREE.BoxGeometry(0.060, 0.15, 0.115), matPouch, [0, 0, 0]);
      addMesh(lg, new THREE.BoxGeometry(0.064, 0.035, 0.120), matStrap, [0, 0.068, 0]);
      for (const yy of [-0.06, 0.06]) addMesh(lg, new THREE.TorusGeometry(0.088, 0.012, 6, 16), matStrap, [-0.065, yy, 0.0], [0, 0, Math.PI / 2], [1.0, 1.15, 1.0]);
    }
  }

  async load(weapons, onProgress) {
    const gl = new GLTFLoader();
    // 1) 写实步兵模型（保留作为第三人称/影子身体）+ BUILD 59 专用第一人称手臂 fp_arms.glb
    const [gltf, armsGltf] = await Promise.all([
      gl.loadAsync('./assets/models/weapons/soldier.glb'),
      gl.loadAsync('./assets/models/weapons/fp_arms.glb').catch(err => { console.warn('fp_arms load fail', err); return null; }),
    ]);
    if (armsGltf && armsGltf.scene) {
      decorateFPArms(armsGltf.scene);
      this.armsModel = armsGltf.scene;
      this.armsLeft = this.armsModel.getObjectByName('Left_Arm_Root');
      this.armsRight = this.armsModel.getObjectByName('Right_Arm_Root');
      this.armsModel.position.copy(this._armsBasePos);
      this.armsModel.rotation.copy(this._armsBaseRot);
      this.armsModel.scale.setScalar(this._armsBaseScale);
      if (this.armsLeft) { this._armsLeftBase.copy(this.armsLeft.position); this._armsLeftBaseScale = this.armsLeft.scale.clone(); }
      this.armsModel.traverse(o => { o.layers.set(2); if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    }
    const model = gltf.scene; model.rotation.y = Math.PI;
    model.traverse(o => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        // 深色夜战特战迷彩：压低原陆战兵数码迷彩的明度并偏冷橄榄绿
        m.color.setRGB(0.31, 0.35, 0.28);
        m.envMapIntensity = 0.58; m.roughness = Math.min(0.94, (m.roughness ?? 0.8) + 0.07);
        if (m.normalScale) m.normalScale.set(1.2, 1.2);
        m.needsUpdate = true;
      }
    });
    this.model = model; this.inner.add(model);
    model.updateMatrixWorld(true);
    this._captureRest();
    // BUILD 59：第一人称改用 fp_arms.glb 静态精修手臂（挂载在枪模下随枪动作），不再生成两段圆柱袖与手套 IK
    this._buildSpecOpsGear();
    // 2) 走/跑骨骼动画（步态；FP 下身不可见但仍用于影子/反射与冲刺身体起伏）
    this._mixer = new THREE.AnimationMixer(model);
    for (const name of ['walk', 'run']) {
      const clip = gltf.animations.find(a => a.name === name);
      if (!clip) continue;
      const act = this._mixer.clipAction(clip);
      act.play(); act.setEffectiveWeight(0); this._acts[name] = act;
    }
    this._animBones = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head'];

    // 3) 枪模（沿用已调好的做旧金属材质）与每把枪的 ADS 基准点
    let done = 0; const ids = Object.keys(weapons.rigs); const total = ids.length + 2;
    onProgress && onProgress(0.5); done++;
    for (const id of ids) {
      const rig = weapons.rigs[id];
      const clone = rig.root.clone(true);
      clone.traverse(o => {
        if (o.isMesh) {
          o.frustumCulled = true; o.castShadow = true; o.receiveShadow = false;
          if (o.material) {
            const srcMat = o.material; const cm = srcMat.clone();
            // BUILD 55：Material.clone() 不会复制实例上的 onBeforeCompile —— 必须显式带过去，做旧战损着色器才会在第一人称枪模上生效
            cm.onBeforeCompile = srcMat.onBeforeCompile; cm.customProgramCacheKey = srcMat.customProgramCacheKey;
            cm.envMapIntensity = (cm.envMapIntensity || 1) * 1.04; cm.needsUpdate = true; o.material = cm;
          }
        }
      });
      const pivot = new THREE.Group(); pivot.add(clone); pivot.visible = false; this.gunMount.add(pivot);
      clone.position.set(0, 0, 0); clone.rotation.set(0, 0, 0);
      const rs = clone.getObjectByName('RightHand_Socket'), ls = clone.getObjectByName('LeftHand_Socket');
      const muzzle = clone.getObjectByName('Muzzle_Socket');
      let scopeHide = null, scopeMeshes = null, rim = null, reticle = null;
      if (rig.def.sight === 'scope') {
        // 真实 3D 狙击镜：腰射保留完整镜筒外观；贴镜瞄准时隐藏会挡视线的内筒/旧机械瞄具，只留 3D 目镜圈 + 镜内分划板
        scopeHide = [];
        clone.traverse(o => {
          if (!o.isMesh) return;
          const mn = o.name || '';
          if (/SN_ObjGlass|SN_MagRing|Sniper_RFLens|BUIS_Rear|SN_Peep|SN_Post|SN_FrontBase|SN_Dot/i.test(mn)) o.visible = false;
          else if (/Merged_Optic|SN_LathedTube|SN_LevelVial|SN_ThrowLever/i.test(mn)) scopeHide.push(o); // BUILD 55c：开镜贴眼时整个瞄准镜壳退出视野（准镜贴到眼前充满全屏），仅保留枪身/护木/拉机柄/手
        });
        const retMat = new THREE.MeshBasicMaterial({ map: makeScopeReticleTex(), transparent: true, opacity: 0.98, depthWrite: false, depthTest: true, toneMapped: false, fog: false, side: THREE.FrontSide });
        reticle = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.078), retMat);
        reticle.name = 'RealScopeReticle'; reticle.position.set(0, 0.104, -0.035); reticle.renderOrder = 6; reticle.frustumCulled = false; reticle.visible = false; // BUILD 52：分划板由镜内 RT 叠加层绘制
        clone.add(reticle);
        // 目镜真实金属镜圈（ADS 时隐藏会遮挡视野的长镜筒，由这道 3D 镜圈 + 镜内分划板形成真实光学瞄具视野）
        const tubeMesh = clone.getObjectByName('SN_LathedTube');
        let rimMat;
        if (tubeMesh && tubeMesh.material) { rimMat = tubeMesh.material.clone(); rimMat.side = THREE.FrontSide; }
        else rimMat = new THREE.MeshStandardMaterial({ color: 0x20242a, metalness: 0.86, roughness: 0.40 });
        rim = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0034, 10, 44), rimMat);
        rim.name = 'RealScopeRim'; rim.position.set(0, 0.104, 0.092); rim.castShadow = false; rim.receiveShadow = false; rim.frustumCulled = false; rim.visible = false; // BUILD 55：不再用独立镜圈叠加，真实镜筒就长在枪上
        clone.add(rim);
        // BUILD 55：记录全部枪模网格基准可见性（只隐藏物镜玻璃/旧机械瞄具等挡视线件；枪身、护木、镜筒全部保留）
        scopeMeshes = [];
        clone.traverse(o => { if (o.isMesh && o !== rim && o !== reticle) { o.userData._scopeBaseVis = o.visible; scopeMeshes.push(o); } });
      }
      const optic = clone.getObjectByName('Optic_Socket');
      const rigParts = this._setupGunRig(clone, id, rig.def);
      this.guns[id] = { pivot, root: clone, rs, ls, muzzle, optic, rim, reticle, def: rig.def, adsLocal: rig.adsLocal.clone(), scopeHide, scopeMeshes, parts: rigParts.parts, ejectCasing: rigParts.ejectCasing, ejectBase: rigParts.ejectBase, engrave: clone.getObjectByName('GS_EngravingPlate') || null };
      done++; onProgress && onProgress(0.5 + 0.5 * done / total);
    }
    // BUILD 55：第一人称视图模型（枪模 / 镜筒 / 特战兵手臂 / 手套 / 袖子）全部放到 layer 2，
    // 普通视角主相机同时渲染 layer 0+2；狙击开镜时主相机只渲染世界，再由 vmCam(layer 2) 单独叠加 viewmodel。
    this.root.traverse(o => { o.layers.set(2); });
    if (this.armsModel) this.armsModel.traverse(o => o.layers.set(2));
    this.loaded = true;
    onProgress && onProgress(1);
    return this;
  }

  setGun(id) {
    if (this._prewarmAll) return;
    if (this.activeGunId === id) return;
    this.activeGunId = id;
    for (const k in this.guns) this.guns[k].pivot.visible = (k === id);
    this.flashT = 0; this.flashGroup.visible = false; this.flashLight.intensity = 0;
    this.boltActive = false; this.ejectT = -1;
  }
  // BUILD 59：加载页着色器预热专用——临时显示全部枪模/手臂，压完 compile 后还原
  setPrewarmAll(on) {
    this._prewarmAll = !!on;
    for (const k in this.guns) this.guns[k].pivot.visible = on ? true : (k === this.activeGunId);
    if (this.armsModel) this.armsModel.visible = true;
    this.root.visible = true; this.gunMount.visible = true;
    if (on) {
      // 预热时把 fp_arms 挂到第一把枪下，确保其材质在同一轮 compile 里完成
      const g = this.guns[this.activeGunId] || this.guns[Object.keys(this.guns)[0]];
      if (g && this.armsModel && this.armsModel.parent !== g.root) g.root.add(this.armsModel);
    }
  }
  // ---- BUILD 59：弹匣 / 枪机 / 泵动护木 / 抛壳的部件映射 ----
  _setupGunRig(clone, id, def) {
    const parts = { mag: [], bolt: [], pump: [], brass: [] };
    const rec = (arr, o, cat) => arr.push({ o, cat, base: o.position.clone(), baseQ: o.quaternion.clone(), baseS: o.scale.clone(), name: o.name || '' });
    clone.traverse(o => {
      if (!o.isMesh) return;
      const n = o.name || '';
      if (/^(P_Mag|Sniper_Mag|SMG_Mag|Mag_|Merged_Magazine_)/i.test(n)) { rec(parts.mag, o, 'mag'); return; }
      if (/^Sniper_Bolt/i.test(n)) { rec(parts.bolt, o, 'bolt'); return; }
      if (/^Merged_Pump_Forend|^Pump_Forend/i.test(n)) { rec(parts.pump, o, 'pump'); return; }
      if (/^(SMG_Bolt|SMG_CHArm|SMG_CHKnob|Merged_Charging_Handle|Merged_Bolt_Carrier|Bolt_Body|Bolt_Handle|Chambered_Brass|Chambered_Bullet)/i.test(n)) { rec(parts.bolt, o, 'bolt'); return; }
      if (/^Sniper_338/i.test(n)) rec(parts.brass, o, 'brass');
    });
    // 霰弹枪没有盒式弹匣：补一个可随换弹动作进出机匣的弹药/弹匣占位组（三发红色霰弹 + 弹托）
    if (!parts.mag.length) {
      const mg = new THREE.Group(); mg.name = 'SyntheticReloadMag';
      const isShell = (id === 'm890' || id === 'aa12');
      const matPoly = new THREE.MeshStandardMaterial({ color: 0x1d2022, roughness: 0.86, metalness: 0.08, envMapIntensity: 0.55 });
      const matShell = new THREE.MeshStandardMaterial({ color: 0x8e2019, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.65 });
      const matBrass = new THREE.MeshStandardMaterial({ color: 0x9d7a36, roughness: 0.36, metalness: 0.9, envMapIntensity: 1.0 });
      if (isShell) {
        for (let i = 0; i < 3; i++) {
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.072, 12), matShell);
          body.rotation.x = Math.PI / 2; body.position.set(-0.036 + i * 0.036, 0.0, -0.012); mg.add(body);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.018, 12), matBrass);
          cap.rotation.x = Math.PI / 2; cap.position.set(-0.036 + i * 0.036, 0.0, 0.032); mg.add(cap);
        }
        mg.position.set(0.0, -0.085, 0.035);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.165, 0.082), matPoly); mg.add(body);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.092), matPoly); plate.position.y = -0.086; mg.add(plate);
        const round = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10), matBrass); round.rotation.z = Math.PI / 2; round.position.set(0, 0.07, 0); mg.add(round);
        mg.position.set(0.0, -0.07, 0.02);
      }
      mg.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
      clone.add(mg);
      rec(parts.mag, mg, 'mag');
    }
    // AX-338 抛壳：独立黄铜弹壳，拉栓到后限位时向右上方抛出并旋转
    let ejectCasing = null; const ejectBase = new THREE.Vector3(0.032, 0.038, -0.045);
    if (id === 'ax338') {
      const eg = new THREE.Group(); eg.name = 'BoltEjectCasing';
      // BUILD 60：弹壳放大到真实可读尺寸并加一点黄铜微亮，保证拉栓抛壳瞬间在雨夜画面里清晰可见
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89a42, roughness: 0.30, metalness: 0.90, envMapIntensity: 1.25, emissive: 0x3a2a10, emissiveIntensity: 0.55 });
      const cbody = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0118, 0.056, 12), brassMat); cbody.rotation.x = Math.PI / 2; eg.add(cbody);
      const cneck = new THREE.Mesh(new THREE.CylinderGeometry(0.0086, 0.0108, 0.018, 12), brassMat); cneck.rotation.x = Math.PI / 2; cneck.position.z = -0.035; eg.add(cneck);
      const ctip = new THREE.Mesh(new THREE.ConeGeometry(0.0082, 0.026, 12), new THREE.MeshStandardMaterial({ color: 0xa9763c, roughness: 0.42, metalness: 0.7, emissive: 0x2a1808, emissiveIntensity: 0.4 }));
      ctip.rotation.x = -Math.PI / 2; ctip.position.z = -0.056; eg.add(ctip);
      const ej = clone.getObjectByName('Eject_Socket');
      if (ej) { ej.getWorldPosition(ejectBase); clone.worldToLocal(ejectBase); }
      ejectBase.x -= 0.006; ejectBase.y += 0.036; ejectBase.z += 0.016;
      eg.position.copy(ejectBase); eg.visible = false; clone.add(eg);
      eg.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
      ejectCasing = eg;
    }
    return { parts, ejectCasing, ejectBase };
  }
  // 触发 AX-338 拉栓上膛（主逻辑在 main.js 中同步音效/退镜/镜头轻晃）
  startBoltAction() {
    this.boltActive = true; this.boltT = 0; this.boltEjectDone = false;
    const g = this.guns[this.activeGunId];
    if (g && g.ejectCasing) { g.ejectCasing.visible = false; g.ejectT = -1; }
  }
  // 换弹开始时取消尚未完成的拉栓，避免两套部件动画叠加
  cancelBolt() {
    this.boltActive = false; this.boltT = 0;
    const g = this.guns[this.activeGunId];
    if (g && g.ejectCasing) { g.ejectCasing.visible = false; g.ejectT = -1; }
  }

  getMuzzleWorld(out = new THREE.Vector3()) {
    const g = this.guns[this.activeGunId];
    if (!g || !g.muzzle) return null;
    this.root.updateMatrixWorld(true);
    return g.muzzle.getWorldPosition(out);
  }

  // 镜头眼高（与躯干起伏 / 下蹲 / 落地下沉严格同步）
  getEyeHeight(player, weapons) {
    const crouch = clamp(player.crouch || 0, 0, 1);
    const ads = clamp((weapons && weapons.adsBlend) || 0, 0, 1);
    const mv = clamp((player.speedNow || 0) / 6.5, 0, 1.2);
    const grounded = player.onGround !== false;
    const bob = grounded ? Math.sin((player.bobPhase || 0) * 2) * 0.016 * mv * lerp(1, 0.25, ads) : 0;
    return 1.65 - crouch * 0.46 - (player.landDip || 0) * 0.22 + bob;
  }

  fire() {
    const g = this.guns[this.activeGunId]; if (!g) return;
    this.flashT = 0.052;
    this.flashGroup.visible = true;
    this.flashStar.material.rotation = Math.random() * Math.PI * 2;
    // BUILD 59：火焰尺寸收紧 14%，暖琥珀、短促锐利，不过曝泛白
    this.flashGroup.scale.setScalar((g.def.flashSize || 0.11) * 0.90 * (0.88 + Math.random() * 0.22));
    this.flashLight.intensity = 2.35;
  }

  _aimBone(bone, restQ, restDirParent, targetDirWorld) {
    const parent = bone.parent; parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(_q); _q.invert();
    _v.copy(targetDirWorld).applyQuaternion(_q).normalize();
    _q2.setFromUnitVectors(restDirParent, _v);
    bone.quaternion.copy(_q2).multiply(restQ);
    bone.updateMatrixWorld(true);
  }

  _solveArm(arm, targetWorld, poleDir, wristPull = 0.055) {
    if (!arm) return;
    const upper = arm.upper, fore = arm.fore;
    upper.getWorldPosition(_v);
    _v2.subVectors(targetWorld, _v); let dist = _v2.length(); if (dist < 0.01) return;
    const dir = _v2.multiplyScalar(1 / dist);
    const wrist = targetWorld.clone().addScaledVector(dir, -wristPull);
    _v4.subVectors(wrist, _v); let len = _v4.length();
    const maxLen = arm.L1 + arm.L2 - 0.004, minLen = Math.abs(arm.L1 - arm.L2) + 0.015;
    const cl = Math.max(minLen, Math.min(maxLen, len));
    const d = _v4.multiplyScalar(1 / Math.max(0.0001, len));
    const a = (arm.L1 * arm.L1 - arm.L2 * arm.L2 + cl * cl) / (2 * cl);
    const h = Math.sqrt(Math.max(0, arm.L1 * arm.L1 - a * a));
    _v2.copy(poleDir).addScaledVector(d, -poleDir.dot(d));
    if (_v2.lengthSq() < 1e-5) _v2.set(arm.side, -1, 0.3);
    _v2.normalize();
    const elbow = V3().copy(_v).addScaledVector(d, a).addScaledVector(_v2, h);
    const elbowDir = _v3.copy(elbow).sub(_v).normalize();
    this._aimBone(upper, arm.rqU, arm.dirU, elbowDir);
    fore.getWorldPosition(_v);
    _v2.subVectors(wrist, _v);
    if (_v2.lengthSq() < 1e-6) return;
    _v2.normalize();
    this._aimBone(fore, arm.rqF, arm.dirF, _v2);
  }

  // ---- BUILD 50.1：成熟 FPS 视图模型式持枪 ----
  // 把上臂根关节锚定到镜头下方两侧（画面外），不拉伸整条手臂去够枪；仅影响第一人称手臂骨骼
  _setArmAnchorWorld(arm, worldPos) {
    const upper = arm.upper, parent = upper.parent;
    parent.updateWorldMatrix(true, false);
    upper.position.copy(parent.worldToLocal(worldPos.clone()));
    upper.updateMatrixWorld(true);
  }
  // 直接设置手骨世界朝向（手指方向 = 手骨局部 +Y；右手掌心 = 局部 +X，左手掌心 = 局部 -X）
  _orientHandWorld(hand, worldQuat) {
    const parent = hand.parent;
    parent.updateWorldMatrix(true, false);
    const pq = new THREE.Quaternion(); parent.getWorldQuaternion(pq);
    hand.quaternion.copy(pq.invert()).multiply(worldQuat);
    hand.updateMatrixWorld(true);
  }
  _handWorldQuat(gunQ, fingersLocal, localX) {
    const Y = fingersLocal.clone().normalize();
    const X = localX.clone(); X.addScaledVector(Y, -X.dot(Y));
    if (X.lengthSq() < 1e-6) X.set(1, 0, 0).addScaledVector(Y, -Y.x);
    X.normalize();
    const Z = new THREE.Vector3().crossVectors(X, Y).normalize();
    const m = new THREE.Matrix4().makeBasis(X, Y, Z);
    return gunQ.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(m));
  }

  _rotateShoulder(arm, angle) {
    const sh = arm.sh, parent = sh.parent;
    parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(_q); _q.invert();
    const wq = new THREE.Quaternion(); sh.getWorldQuaternion(wq);
    const qy = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, angle);
    wq.premultiply(qy);
    sh.quaternion.copy(_q).multiply(wq);
    sh.updateMatrixWorld(true);
  }

  _resetBones(names) {
    for (const n of names) {
      const b = this._bones[n], r = this._rest[n]; if (!b || !r) continue;
      b.position.copy(r.p); b.quaternion.copy(r.q); b.scale.copy(r.s);
    }
  }

  _resetAllBones() {
    for (const n in this._bones) {
      const b = this._bones[n], r = this._rest[n]; if (!b || !r) continue;
      b.position.copy(r.p); b.quaternion.copy(r.q); b.scale.copy(r.s);
    }
  }

  // ---- BUILD 59：分阶段换弹（下压→退匣→插匣→拉栓复位）+ AX-338 拉栓抛壳 ----
  _animateGunRig(g, reload, boltPull, boltLift, dt, fp, ads = 0) {
    const P = g.parts; if (!P) return;
    const isBoltGun = g.def.mode === 'bolt';
    for (const cat of ['mag', 'bolt', 'pump', 'brass']) {
      for (const p of P[cat]) { p.o.position.copy(p.base); p.o.quaternion.copy(p.baseQ); p.o.visible = true; }
    }
    // 换弹四阶段：0~.12 压枪 → .12~.34 退匣 → .34~.52 空仓换手 → .52~.74 新匣推入 → .74~1 拉栓/拍击复位
    let magDrop = 0, magVis = true, rack = 0, handOut = 0, handRet = 0;
    if (reload > 0.001) {
      if (reload <= 0.12) { handOut = 0; }
      else if (reload <= 0.34) { const k = (reload - 0.12) / 0.22; magDrop = sm01(k); handOut = k; }
      else if (reload <= 0.52) { magDrop = 1; magVis = false; handOut = 1; handRet = Math.sin(clamp((reload - 0.34) / 0.18, 0, 1) * Math.PI); }
      else if (reload <= 0.74) { const k = (reload - 0.52) / 0.22; const e = sm01(k); magDrop = 1 - e; magVis = true; handOut = 1 - e; handRet = Math.sin(k * Math.PI) * 0.55; }
      else { const k = clamp((reload - 0.74) / 0.26, 0, 1); rack = Math.sin(clamp(k * 1.12, 0, 1) * Math.PI); }
    }
    // 弹匣部件：退出时向下滑出并略微前倾，插入时从下方顶入到位
    for (const p of P.mag) {
      const synth = p.o.name === 'SyntheticReloadMag';
      const drop = magDrop * (synth ? 0.17 : 0.25);
      p.o.position.y = p.base.y - drop;
      p.o.position.z = p.base.z + magDrop * (synth ? 0.02 : 0.032);
      _q.setFromEuler(new THREE.Euler(magDrop * 0.15, 0, magDrop * 0.055));
      p.o.quaternion.copy(p.baseQ).multiply(_q);
      p.o.visible = magVis;
    }
    // 枪机 / 套筒 / 泵动护木：换弹结束段拉栓复位 + AX-338 开火后拉栓
    const rackAmt = Math.max(rack, boltPull);
    for (const p of P.bolt) {
      const n = p.name;
      const travel = /Sniper_Bolt/i.test(n) ? 0.080 : (g.def.id === 'm890' || g.def.id === 'aa12' ? 0.062 : 0.054);
      p.o.position.z = p.base.z + rackAmt * travel;
      if (/Sniper_BoltKnob/i.test(n)) {
        const lift = Math.max(boltLift, rack * 0.42, 0);
        _q.setFromAxisAngle(_v3.set(0, 0, 1), -0.68 * lift);
        p.o.quaternion.copy(p.baseQ).multiply(_q);
      }
    }
    for (const p of P.pump) p.o.position.z = p.base.z + rack * 0.095;
    // 抛壳窗黄铜弹壳：仅 AX-338 在拉栓过半时抛出，抛物线 + 翻转
    if (g.ejectCasing) {
      if (g.ejectT !== undefined && g.ejectT >= 0) {
        g.ejectT += dt;
        const u = g.ejectT / 0.62;
        if (u >= 1) { g.ejectCasing.visible = false; g.ejectT = -1; }
        else {
          const b = g.ejectBase;
          g.ejectCasing.visible = true;
          g.ejectCasing.position.set(b.x + u * 0.19, b.y + u * 0.22 - u * u * 0.30, b.z + u * 0.075);
          g.ejectCasing.rotation.set(u * 8.2, u * 4.4, u * 3.1);
        }
      } else if (!this.boltActive && g.ejectCasing.visible) g.ejectCasing.visible = false;
    }
    // fp_arms 手臂整体随枪（挂在当前枪模下）；换弹时左臂跟随弹匣下探/推入，拉栓时微收
    if (this.armsModel) {
      if (this.armsModel.parent !== g.root) g.root.add(this.armsModel);
      const as = this._armsBaseScale * lerp(1, 0.86, ads);
      this.armsModel.position.copy(this._armsBasePos); this.armsModel.position.z += ads * 0.018;
      this.armsModel.rotation.copy(this._armsBaseRot);
      this.armsModel.scale.setScalar(as);
      const atune = ARM_TUNE[g.def.id] || ARM_TUNE.vx47;
      if (this.armsLeft) {
        this.armsLeft.position.copy(this._armsLeftBase);
        this.armsLeft.position.x += atune.pos[0] - handOut * 0.016;
        this.armsLeft.position.y += atune.pos[1] - handOut * 0.092 - handRet * 0.022;
        this.armsLeft.position.z += atune.pos[2] - handOut * 0.042;
        this.armsLeft.rotation.set(
          atune.rot[0] - handOut * 0.16 + boltPull * 0.09,
          atune.rot[1],
          atune.rot[2] + handOut * 0.13 - boltPull * 0.16
        );
        const lbs = this._armsLeftBaseScale || { x: 1, y: 1, z: 1 };
        this.armsLeft.scale.set(lbs.x, lbs.y, lbs.z * (atune.sz || 1));
      }
      if (this.armsRight) {
        if (!this._armsRightBase) { this._armsRightBase = this.armsRight.position.clone(); this._armsRightRotBase = this.armsRight.rotation.clone(); }
        this.armsRight.position.copy(this._armsRightBase);
        const rr = atune.rrot || [0, 0, 0];
        this.armsRight.rotation.set(this._armsRightRotBase.x + rr[0] - boltPull * 0.045, this._armsRightRotBase.y + rr[1], this._armsRightRotBase.z + rr[2]);
      }
    }
  }

  update(dt, player, weapons, visible = true, alive = true, opts = {}) {
    if (!this.loaded) return;
    this.root.visible = visible && alive;
    if (!this.root.visible) return;
    const ws = weapons;
    this.setGun(ws.activeId);
    if (!this.activeGunId || !this.guns[this.activeGunId]) return;
    const g = this.guns[this.activeGunId];
    const def = g.def;
    const fp = opts.firstPerson !== false;
    const lookDX = opts.lookDX || 0, lookDY = opts.lookDY || 0;

    // BUILD 55：狙击镜直接长在枪上——开镜时不再隐藏枪身/护木/镜筒/双手，只隐藏物镜玻璃与旧 2D 分划板；
    // 主相机开镜时只渲染世界（layer 0），整把枪+手臂（layer 2）由独立 viewmodel 相机叠加，因此下面保留完整枪身。
    const scoped = !!ws.scoped;
    if (g.scopeMeshes) {
      for (const m of g.scopeMeshes) {
        // BUILD 55：开镜时隐藏包裹镜头的 3D 镜筒壳（否则相机位于筒内看到整片蓝黑内壁）；枪身/护木/手仍由 layer 2 正常显示在镜片圆外
        let vis = m.userData._scopeBaseVis !== false;
        if (scoped && g.scopeHide && g.scopeHide.includes(m)) vis = false;
        m.visible = vis;
      }
    }
    // BUILD 60：开镜时隐藏机匣侧面刻字亮片（放在 scopeMeshes 循环之后，避免被基准可见性重新打开）
    if (g.engrave) g.engrave.visible = !scoped;
    if (g.rim) g.rim.visible = false;
    if (g.reticle) g.reticle.visible = false;
    this.gunMount.visible = true;
    // BUILD 59：第一人称隐藏原全身兵模/装备（只保留 fp_arms.glb 手臂 + 枪模），避免旧肢体穿帮并省掉整套骨骼 IK
    if (this.model) this.model.visible = !fp;
    if (this._gearRoot) this._gearRoot.visible = !fp;
    if (this._headGear) this._headGear.visible = !fp;
    if (this.armsModel) this.armsModel.visible = fp;
    this.root.position.set(player.x, player.y, player.z);
    this.root.rotation.y = player.yaw;

    const speed = player.speedNow || 0;
    const move = clamp(speed / 5.2, 0, 1.3);
    const grounded = player.onGround !== false;
    const crouch = clamp(player.crouch || 0, 0, 1);
    const adsRaw = clamp(ws.adsBlend || 0, 0, 1);
    const ads = adsRaw * adsRaw * (3 - 2 * adsRaw);
    const reload = clamp(ws.reloadAmt || 0, 0, 1);
    const sprint = clamp(ws.sprintDip || 0, 0, 1);
    const equip = ws.equipT === undefined ? 1 : ws.equipT;
    const eq = 1 - Math.pow(1 - equip, 3);
    const ph = player.bobPhase || 0;

    // 身体起伏 / 下蹲
    this.inner.position.y = -crouch * 0.30 - Math.max(0, 1 - equip) * 0.015 + (grounded ? Math.abs(Math.sin(ph)) * 0.018 * move : 0) - (player.landDip || 0) * 0.14;

    // ---- 角色步态 ----
    // BUILD 51：第一人称下禁用全身行走/奔跑动画。相机位于角色头部前方 0.19m，一旦根骨骼动画让躯干前倾/摆头，
    // 自己的头盔、脸部和手套就会穿进镜头（冲刺挡视野、开镜满屏“兰花手”）。FP 固定全身静息骨架，仅双臂做持枪 IK；
    // 第三人称后备（调试/展示）仍播放完整步态。
    const moving = grounded && speed > 0.32;
    if (fp) {
      if (this._animActive || !this._fpRestDone) { this._resetAllBones(); this._animActive = false; this._fpRestDone = true; }
    } else {
      this._fpRestDone = false;
      if (moving && this._mixer) {
        const runW = clamp((speed - 2.7) / 1.6, 0, 1);
        const walkW = 1 - runW;
        if (this._acts.walk) { this._acts.walk.setEffectiveWeight(walkW * 0.96); this._acts.walk.timeScale = clamp(speed / 1.55, 0.55, 1.7); }
        if (this._acts.run) { this._acts.run.setEffectiveWeight(runW * 0.96); this._acts.run.timeScale = clamp(speed / 4.55, 0.65, 1.45); }
        this._mixer.update(dt);
        this._animActive = true;
      } else if (this._animActive) {
        this._resetAllBones(); this._animActive = false;
      }
    }

    const eyeY = this.getEyeHeight(player, ws);

    // ---- FPS 镜头与枪械动作 ----
    // 视角晃动（鼠标 / 触摸转动带来枪身迟滞摆动）
    const swayK = lerp(1, 0.26, ads);
    const tx = clamp(-lookDX * 0.02, -0.06, 0.06) * swayK;
    const ty = clamp(-lookDY * 0.02, -0.06, 0.06) * swayK;
    this._lookSwayX += (tx - this._lookSwayX) * Math.min(1, dt * 9);
    this._lookSwayY += (ty - this._lookSwayY) * Math.min(1, dt * 9);
    const bobAmp = (0.0035 + 0.008 * move) * lerp(1, 0.18, ads);
    const bobPhase = this._eyeBobT += dt * (6.2 + 2.2 * move) * (grounded && move > 0.05 ? 1 : 0.35);
    const bobX = Math.sin(bobPhase) * bobAmp, bobY = Math.abs(Math.cos(bobPhase)) * bobAmp * 0.9;
    const breatheY = Math.sin((performance.now() * 0.001) * 1.5) * 0.0018 * lerp(1, 0.35, ads);
    const strafe = clamp((player.vx || 0) * Math.cos(player.yaw) - (player.vz || 0) * Math.sin(player.yaw), -5, 5);
    this._strafeRoll += (-strafe * 0.008 - this._strafeRoll) * Math.min(1, dt * 5);

    // 换弹：枪身向左下方翻转 + 轻微左右摆动；BUILD 59 加入分阶段部件动画与 AX-338 拉栓
    const rl = reload > 0 ? Math.sin(Math.PI * Math.min(1, reload * 1.04)) : 0;
    const rlWob = reload > 0 ? Math.sin(reload * Math.PI * 4) * 0.05 : 0;
    // AX-338 拉栓时序：提栓 → 后拉 → 短暂停顿(抛壳/音效卡点) → 推回闭锁
    let boltPull = 0, boltLift = 0;
    if (this.boltActive) {
      this.boltT += dt;
      const k = clamp(this.boltT / this.boltDur, 0, 1);
      if (k < 0.16) boltLift = sm01(k / 0.16);
      else if (k < 0.48) { boltLift = 1; boltPull = sm01((k - 0.16) / 0.32); }
      else if (k < 0.58) { boltLift = 1; boltPull = 1; }
      else if (k < 0.90) { const q = sm01((k - 0.58) / 0.32); boltPull = 1 - q; boltLift = 1 - q; }
      else { boltPull = 0; boltLift = 0; }
      if (!this.boltEjectDone && k >= 0.49) {
        this.boltEjectDone = true;
        if (g.ejectCasing) { g.ejectCasing.visible = true; g.ejectT = 0; }
      }
      if (this.boltT >= this.boltDur) { this.boltActive = false; this.boltT = 0; boltPull = 0; boltLift = 0; }
    }
    this._animateGunRig(g, reload, boltPull, boltLift, dt, fp, ads);

    // 后坐力弹簧
    const rRotX = (ws.recoilRot || 0) * 0.06, rRotY = (ws.recoilRot || 0) * 0.012 * (Math.sin(performance.now() * 0.05) * 0.5), rPosZ = (ws.recoil || 0) * 0.028;

    // 腰射位姿（沿用旧视图模型的精确 FPS 手感参数）
    const hp = def.hipPos;
    // FPS 持枪取景微调：腰射位略向左上/前推，让枪身与右手完整进入右下画面（开镜时平滑归零，不影响准星）
    const hipF = 1 - ads;
    const ht = this._hipTune || { x: 0, y: 0, z: 0, yaw: 0 };
    const boltAmt = boltPull;
    const hx = hp[0] + bobX + this._lookSwayX * 0.25 + rl * 0.035 + ht.x * hipF + sprint * 0.036 + boltAmt * 0.020;
    const hy = hp[1] + bobY + breatheY - (1 - eq) * 0.24 - sprint * 0.100 - rl * 0.19 - (player.landDip || 0) * 0.05 + ht.y * hipF - boltAmt * 0.022;
    const hz = hp[2] + rPosZ - sprint * 0.020 + rl * 0.02 + ht.z * hipF + boltAmt * 0.014;
    const hipPitch = def.hipRot[0] + this._lookSwayY * 0.9 - sprint * 0.50 + rl * 0.44 - (1 - eq) * 0.55 - rlWob * 0.4 + boltAmt * 0.055;
    const hipYaw = def.hipRot[1] + this._lookSwayX * 1.0 + sprint * 0.24 + rl * 0.10 + ht.yaw * hipF - boltAmt * 0.075;
    const hipRoll = def.hipRot[2] - this._lookSwayX * 0.6 - sprint * 0.32 - rl * 0.62 - this._strafeRoll + boltAmt * 0.12;

    // ADS 位姿：把 adsLocal 瞄具中心精确对齐到相机中心（考虑摆动/后坐）
    const adsEuler = new THREE.Euler(this._lookSwayY * 0.55 + rRotX * 0.4, this._lookSwayX * 0.50 + rRotY, 0, 'YXZ');
    this._tmpQ.setFromEuler(adsEuler);
    _v2.copy(g.adsLocal).applyQuaternion(this._tmpQ);
    const adsOff = def.sight === 'scope' ? 0.075 : 0.060; // 普通瞄具贴近 1.5cm 让红点/全息窗口更清晰饱满；狙击镜保留真实出瞳距
    const adsX = -_v2.x, adsY = -_v2.y, adsZ = def.adsEyeZ - _v2.z - adsOff + rPosZ * 0.45;
    const adsPitch = adsEuler.x + rRotX * 0.4, adsYaw = adsEuler.y + rRotY, adsRoll = 0;

    let px = lerp(hx, adsX, ads), py = lerp(hy, adsY, ads), pz = lerp(hz, adsZ, ads);
    const rx = lerp(hipPitch, adsPitch, ads), ry = lerp(hipYaw, adsYaw, ads), rz = lerp(hipRoll, adsRoll, ads);
    // BUILD 55：狙击画中画开镜时枪身略向右下偏移，让护木/机匣/右手出现在大圆镜片右下的 1× 周边里（镜片内仍为纯净 8× 世界）
    if (def.sight === 'scope' && ads > 0.001) { px += 0.050 * ads; py -= 0.042 * ads; }

    if (fp) {
      // 枪挂点放到相机眼位，跟随视角俯仰/侧倾；枪模自身再做腰射/ADS/后坐/换弹动作
      this.gunMount.position.set(0, eyeY, -0.19); // 与 updateCamera 的 0.19m 前移同步，保证 ADS 准星仍严格居中
      this.gunMount.rotation.set(player.pitch, 0, this._strafeRoll * 0.55, 'YXZ');
      g.root.position.set(px, py, pz);
      g.root.rotation.set(rx, ry, rz, 'YXZ');
    } else {
      // 后备第三人称（调试用）
      this.gunMount.position.set(0.155, 1.32, -0.305);
      this.gunMount.rotation.set(player.pitch, 0, 0, 'YXZ');
      g.root.position.set(0, 0, 0); g.root.rotation.set(0.02 - reload * 0.38 + sprint * 0.34, -0.045 + sprint * 0.40 + reload * 0.25, sprint * 0.30 + reload * 0.52, 'YXZ');
    }

    // ---- 双臂 IK 持枪（每帧覆盖动画摆臂）----
    // 成熟 FPS 方案：第一人称双臂以镜头下方左右两个虚拟肩锚为起点（画面外），
    // 手腕按枪械 RightHand_Socket / LeftHand_Socket 握持位偏移，再显式校准手掌/手指朝向，
    // 避免整臂拉直以及右手沿前臂方向横到枪身左侧。
    // ---- 双臂 IK 持枪（BUILD 59：第一人称已改用 fp_arms.glb，仅第三人称保留旧 IK 兜底）----
    if (!(fp && this.armsModel)) {
    const armNames = ['LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'];
    this._resetBones(armNames);
    this.root.updateMatrixWorld(true);
    this.gunMount.updateMatrixWorld(true);
    if (g.rs && g.ls && this._arm.R && this._arm.L) {
      const qRoot = new THREE.Quaternion(); this.root.getWorldQuaternion(qRoot);
      const gunQ = new THREE.Quaternion(); g.root.getWorldQuaternion(gunQ);
      const gunWp = new THREE.Vector3(); g.root.getWorldPosition(gunWp);
      if (fp) {
        // 虚拟肩锚（相对镜头：右/左下画面外），随开镜略向中间收拢
        const anchorR = V3(lerp(0.275, 0.235, ads), lerp(-0.39, -0.35, ads), lerp(-0.145, -0.17, ads));
        const anchorL = V3(lerp(-0.185, -0.165, ads), lerp(-0.31, -0.32, ads), lerp(-0.365, -0.265, ads));
        this._setArmAnchorWorld(this._arm.R, this.gunMount.localToWorld(anchorR));
        this._setArmAnchorWorld(this._arm.L, this.gunMount.localToWorld(anchorL));
      } else {
        const prot = 0.50;
        this._rotateShoulder(this._arm.L, -prot);
        this._rotateShoulder(this._arm.R, prot);
      }
      // 握位：socket 是掌心位置；手腕在掌心后方，右手再向外侧偏、左手在下方偏外
      const htn = this._handTune || { rOff: [0, 0, 0], lOff: [0, 0, 0], rF: [-0.10, -0.48, -1.0], rX: [-1.0, 0.24, 0.05], lF: [0.90, 0.28, -0.55], lX: [0.25, -0.95, 0.05] };
      // 先确定手掌朝向，再按几何真实的“腕→握点”偏移反推手腕位置：
      // 手套握持环中心在局部 (0.0205, 0.101, 0)（右手）/ 掌面在 (0, 0.088, 0)（左手），保证拳心真正套在枪械 socket 上。
      const qHandR = this._handWorldQuat(gunQ, V3().fromArray(htn.rF), V3().fromArray(htn.rX));
      const qHandL = this._handWorldQuat(gunQ, V3().fromArray(htn.lF), V3().fromArray(htn.lX)); // 左手局部 +X = -掌心法线
      const gripOffR = V3(0.0205, 0.101, 0.0).applyQuaternion(qHandR);
      const gripOffL = V3(0.0, 0.088, 0.0).applyQuaternion(qHandL);
      const wristR = g.rs.getWorldPosition(V3()).sub(gripOffR).add(V3().fromArray(htn.rOff).applyQuaternion(gunQ));
      const wristL = g.ls.getWorldPosition(V3()).sub(gripOffL).add(V3().fromArray(htn.lOff).applyQuaternion(gunQ));
      const poleR = V3(0.82, -0.98, 0.12).applyQuaternion(qRoot);
      const poleL = V3(-0.78, -0.96, 0.12).applyQuaternion(qRoot);
      this._solveArm(this._arm.R, wristR, poleR, 0);
      this._solveArm(this._arm.L, wristL, poleL, 0);
      this._orientHandWorld(this._arm.R.hand, qHandR);
      this._orientHandWorld(this._arm.L.hand, qHandL);
      // ADS 时以握点为锚缩小右手套（真实 FPS 常用的 viewmodel 处理）：
      // 握把中心保持套在 socket 上，腕口/手背向握点收拢，不再在镜头前形成巨大的护腕圆顶。
      if (this._fpGloveR && this._fpGloveR.userData.baseScale) {
        const bs = this._fpGloveR.userData.baseScale;
        const hs = lerp(1, this._adsHandScale ?? 0.68, ads);
        this._fpGloveR.scale.setScalar(bs * hs);
        this._fpGloveR.position.set(0.0205, 0.101, 0.0).multiplyScalar(bs * (1 - hs));
        this._fpGloveR.updateMatrixWorld(true);
      }
    }

    }
    if (g.muzzle) {
      g.muzzle.getWorldPosition(_v4); this.root.worldToLocal(_v4);
      this.flashGroup.position.copy(_v4); this.flashLight.position.copy(_v4);
    }

    // BUILD 50：镜头已前移到面罩前方，头部/头套保持完整渲染（影子、反射与第三人称检查均有完整全覆面特战兵）
    if (this._bones.Head) this._bones.Head.scale.setScalar(1);
    if (this._bones.neck) this._bones.neck.scale.setScalar(1);

    // 枪口焰衰减
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) { this.flashGroup.visible = false; this.flashLight.intensity = 0; }
      else { this.flashLight.intensity = Math.max(0, this.flashT / 0.052) * 2.35; }
    }
  }
}
