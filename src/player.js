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
import { buildFPGloves, buildFPSleeve, collapseOriginalHands, stripOriginalForearms, decorateFPArms } from './fp_hands.js?v=68.7.4';
import { sampleReloadClip } from './reload_clips.js?v=68.7.4';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm01 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// BUILD 67.75：换弹抽匣/插匣改用外部 CC0 动画库的关键帧曲线（3DAssets.dev Scout Carbine, CC0-1.0）
// magazine-open 为 1.2s 5 帧真实抽匣位移；insert 进度取 magazine-close 的反向（均带应急回退）
const snapOut = (t) => {
  try { return sampleReloadClip('magazine-open', t); } catch (e) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3.0); }
};
const snapPush = (t) => {
  try { return 1 - sampleReloadClip('magazine-close', t); } catch (e) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 2.2); }
};
// 外部 bolt-open/bolt-close 片段合成的往返脉冲（切枪检视 / 泵动护木复用）
const extBoltPulse = (t) => {
  t = clamp(t, 0, 1);
  try { return t < 0.5 ? sampleReloadClip('bolt-open', t * 2) : sampleReloadClip('bolt-close', (t - 0.5) * 2); }
  catch (e) { return Math.sin(t * Math.PI); }
};
const Y_AXIS = V3(0, 1, 0);
const _v = V3(), _v2 = V3(), _v3 = V3(), _v4 = V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// BUILD 67：热路径复用临时对象（避免每帧 10+ 个 Vector3/Euler/Quaternion 分配触发 GC 抖动）
const _armHandC = V3(0, -0.014, -0.024), _armLP = V3(), _armRP = V3(), _armOff = V3(), _armDrum = V3(), _armKnob = V3();
const _armLE = new THREE.Euler(), _armRE = new THREE.Euler(), _eulTmp = new THREE.Euler(), _eulTmp2 = new THREE.Euler();

// BUILD 65 P0 1.1：真实 3D 多瓣星形/锥形枪口火焰体（纯几何 + 体积着色器，彻底取消平面贴图/Sprite）
function makeFlameGeo(petals = 6, rings = 10, segs = 48, phase = 0) {
  // BUILD 67：尖锐细长多股瞬态火舌（收窄瓣宽、瓣间深谷、长尖收束；不再是粗胖三角/莲花锥）
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j < segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      const raw = Math.abs(Math.cos(petals * th * 0.5 + phase));
      const lobe = Math.pow(raw, 2.35); // 瓣间压低，主瓣尖锐
      if (i === rings) {
        const z = -(0.92 + 0.42 * lobe);
        pos.push(0, 0, z);
      } else {
        // 根部先略收口，中前段快速收尖；半径仅作细火舌，避免圆锥感
        const prof = Math.pow(1 - t, 0.72) * (0.34 + 0.66 * Math.sin(Math.PI * Math.min(1, t * 2.1)));
        const R = (0.78 * prof + 0.015) * (0.10 + 0.90 * lobe);
        const z = -t * (0.80 + 0.26 * lobe);
        pos.push(Math.cos(th) * R, Math.sin(th) * R, z);
      }
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a0 = i * segs + j, a1 = i * segs + (j + 1) % segs, b0 = (i + 1) * segs + j, b1 = (i + 1) * segs + (j + 1) % segs;
    idx.push(a0, b0, a1, a1, b0, b1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function makeFlameMat(hot = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 }, uHot: { value: hot } },
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uOpacity; uniform float uHot; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float t = clamp(-vP.z, 0.0, 1.6);
        float ndv = abs(dot(normalize(vN), normalize(vV)));
        float n = hash(vec2(floor(atan(vP.y, vP.x) * 5.0), floor(t * 14.0)));
        vec3 hotC = vec3(1.0, 0.95, 0.84); vec3 midC = vec3(1.0, 0.67, 0.34); vec3 tipC = vec3(0.86, 0.28, 0.07);
        vec3 col = mix(hotC, midC, smoothstep(0.06, 0.52, t)); col = mix(col, tipC, smoothstep(0.52, 1.28, t));
        float core = pow(ndv, 0.62);
        float alpha = smoothstep(1.32, 0.07, t) * (0.32 + 0.68 * core) * (0.68 + 0.32 * n);
        alpha *= smoothstep(0.015, 0.12, t + 0.08) * uOpacity;
        gl_FragColor = vec4(col * (0.66 + 0.38 * uHot * core), clamp(alpha * 0.90, 0.0, 1.0));
      }`
  });
}
function makeSmokeWispGeo() {
  const g = new THREE.CylinderGeometry(0.52, 0.86, 1.0, 9, 12, true);
  g.translate(0, 0.5, 0); // 底端 y=0，向上收细
  return g;
}
function makeSmokeWispMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0x8b969c) }, uPhase: { value: 0 }, uBend: { value: 0.5 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    blending: THREE.NormalBlending, toneMapped: true, fog: false,
    vertexShader: `uniform float uPhase; uniform float uBend; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec3 p = position;
        float k = uv.y * uv.y;
        p.x += sin(uv.y * 3.3 + uPhase) * 0.42 * uBend * k;
        p.z += cos(uv.y * 2.7 + uPhase * 1.7) * 0.18 * uBend * k;
        vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uColor; uniform float uPhase; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float nz(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ float yy = vUv.y;
        float ang = vUv.x * 6.2831853;
        float n1 = nz(vec2(cos(ang) * 1.35 + 2.3, yy * 3.6 - uTime * 1.45 + sin(ang) * 0.55)) * 0.62;
        float n2 = nz(vec2(cos(ang) * 2.70 + 4.1, yy * 7.5 - uTime * 2.30 + sin(ang) * 1.10)) * 0.38;
        float n = n1 + n2;
        float streak = smoothstep(0.40, 0.80, n);
        float edgeY = smoothstep(0.0, 0.16, yy) * (1.0 - smoothstep(0.30, 0.96, yy));
        float ndv = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float rim = pow(ndv, 1.65);
        float wisp = rim * (0.12 + 0.88 * streak);
        float a = edgeY * wisp * uOpacity;
        gl_FragColor = vec4(uColor * (0.86 + 0.26 * n), clamp(a, 0.0, 0.15));
      }`
  });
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

// BUILD 61：fp_arms 静态双臂等比摆放（严禁任何非均匀拉伸）
// 手掌按各枪 RightHand_Socket / LeftHand_Socket 定位；袖管单独绕腕口枢轴向外下方摆开：
// 左手/袖管从画面左下侧斜伸托护木，右手/袖管从右下侧握把，手枪为双手前方合握。
const ARM_TUNE = {
  k50:   { ly: -0.46, lx: 0.24, lz: 0.10, ry: 0.44, rx: 0.24, rz: -0.10 },
  mp9:   { ly: -0.42, lx: 0.22, lz: 0.10, ry: 0.42, rx: 0.24, rz: -0.10 },
  vx47:  { ly: -0.44, lx: 0.24, lz: 0.10, ry: 0.44, rx: 0.24, rz: -0.10 },
  ax338: { ly: -0.42, lx: 0.24, lz: 0.10, ry: 0.42, rx: 0.24, rz: -0.10 },
  m890:  { ly: -0.42, lx: 0.24, lz: 0.10, ry: 0.42, rx: 0.24, rz: -0.10 },
  aa12:  { ly: -0.40, lx: 0.24, lz: 0.10, ry: 0.40, rx: 0.24, rz: -0.10 },
};
export class PlayerModel {
  constructor() {
    this.root = new THREE.Group(); this.root.name = 'PlayerSoldier';
    this.inner = new THREE.Group(); this.root.add(this.inner);
    this.gunMount = new THREE.Group(); this.root.add(this.gunMount);
    this.loaded = false;
    this.guns = {};
    this.activeGunId = null;
    this.flashT = 0; this.flashMaxT = 0.042; this._flashHoldFrames = 0;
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
    this._armsBasePos = new THREE.Vector3(0, 0, 0);
    this._armsBaseRot = new THREE.Euler(0, 0, 0, 'YXZ');
    this._armsBaseScale = 1.0;
    this.armSleeveL = null; this.armSleeveR = null;
    this._sleeveLBaseQ = null; this._sleeveRBaseQ = null;
    this._armsLeftBase = new THREE.Vector3();
    this.boltActive = false; this.boltT = 0; this.boltDur = 0.82; this.boltEjectDone = false;
    this._prewarmAll = false;
    this._buildFlash();
    this._buildMuzzleSmoke();
  }

  _buildFlash() {
    // BUILD 65 P0 1.1：3D 多瓣星形/锥形火焰体（主焰 + 炽芯 + 制退器侧排气小焰），全部为可受光照/透视的真实 Mesh，无任何平面贴图
    this.flashGroup = new THREE.Group(); this.flashGroup.visible = false;
    this._flashMats = [];
    const mk = (geo, mat, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z);
      m.frustumCulled = false; m.renderOrder = 8; this.flashGroup.add(m); return m;
    };
    // BUILD 67：按口径收紧的尖锐瞬态 3D 火舌（几何体轴向≈1.2、半径≈0.8；flashGroup 0.055–0.10 → 实际长 4–9cm、半径 1.5–3.5cm）
    const mainMat = makeFlameMat(1.0); this._flashMats.push(mainMat);
    this._flashMain = mk(makeFlameGeo(6, 9, 36, 0.0), mainMat, 0.62, 0.62, 0.90, 0, 0, -0.025);
    const coreMat = makeFlameMat(1.65); this._flashMats.push(coreMat);
    this._flashCoreMesh = mk(makeFlameGeo(4, 7, 28, 0.6), coreMat, 0.34, 0.34, 0.58, 0, 0, -0.015);
    // 制退器两侧仅保留极短侧向小火舌（对称两股，避免四向大瓣变成十字/橙点串）
    this._flashPorts = [];
    const portGeo = makeFlameGeo(4, 5, 20, 0.35); const negZ = new THREE.Vector3(0, 0, -1);
    const dirs = [[1, 0.12, -0.45], [-1, 0.12, -0.45]];
    for (let i = 0; i < dirs.length; i++) {
      const pm = makeFlameMat(0.85); this._flashMats.push(pm);
      const d = new THREE.Vector3(...dirs[i]).normalize();
      const m = mk(portGeo, pm, 0.17, 0.17, 0.30, d.x * 0.10, 0.006, 0.03);
      m.quaternion.setFromUnitVectors(negZ, d); this._flashPorts.push(m);
    }
    // 极小 3D 炽芯亮核（只照亮火焰根部，不再是圆球光斑）
    const coreBallMat = new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: true, fog: false });
    this._flashBallMat = coreBallMat;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), coreBallMat); ball.scale.set(0.46, 0.46, 0.72); ball.position.z = -0.035; ball.renderOrder = 8; ball.frustumCulled = false;
    this.flashGroup.add(ball); this._flashBall = ball;
    this.flashLight = new THREE.PointLight(0xffb05c, 0, 3.0, 2.0); this.flashLight.castShadow = false;
    this.root.add(this.flashGroup, this.flashLight);
  }

  _buildMuzzleSmoke() {
    // BUILD 65：极淡 3D 曲管状灰烟丝（不再使用任何竖条/白团平面贴图；峰值透明度 ≤ 0.125，开镜自动隐藏）
    const geo = makeSmokeWispGeo();
    this._smokePool = []; this._smokeIdx = 0;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const mat = makeSmokeWispMat();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 6;
      this.root.add(mesh);
      this._smokePool.push({ mesh, mat, life: 0, max: 0.8, peak: 0.10, s0: 0.06, s1: 0.13, vel: new THREE.Vector3(), isMuzzle: true });
    }
  }

  _spawnMuzzleSmoke(localPos, s0, peak, life, vel, isMuzzle = true) {
    const sm = this._smokePool[this._smokeIdx++ % this._smokePool.length]; if (!sm) return;
    sm.mesh.position.copy(localPos); sm.life = sm.max = life;
    sm.peak = Math.min(0.125, peak); sm.s0 = s0; sm.s1 = s0 * 2.35; sm.vel.copy(vel); sm.isMuzzle = isMuzzle;
    const u = sm.mat.uniforms;
    u.uPhase.value = Math.random() * 6.28; u.uBend.value = 0.35 + Math.random() * 0.5; u.uTime.value = 0; u.uOpacity.value = 0;
    sm.mesh.scale.set(s0 * 0.80, s0 * 2.55, s0 * 0.80);
    sm.mesh.rotation.y = Math.random() * 6.28; sm.mesh.visible = true;
  }

  _updateMuzzleSmoke(dt, ads = 0) {
    const pool = this._smokePool; if (!pool) return;
    for (const sm of pool) {
      if (sm.life <= 0) continue;
      // 开镜时严禁烟丝横穿红点/全息/狙击镜视野
      if (sm.isMuzzle && ads > 0.30) { sm.life = 0; sm.mesh.visible = false; continue; }
      sm.life -= dt;
      if (sm.life <= 0) { sm.mesh.visible = false; continue; }
      sm.mesh.position.addScaledVector(sm.vel, dt);
      sm.vel.multiplyScalar(Math.max(0.25, 1 - 1.15 * dt));
      sm.vel.y += dt * 0.055; sm.vel.x += dt * 0.045;
      const k = sm.life / sm.max, grow = 1 - k * k;
      const curS = sm.s0 + grow * (sm.s1 - sm.s0);
      sm.mesh.scale.set(curS * 0.82, curS * 2.65, curS * 0.82);
      sm.mesh.rotation.y += dt * 0.28;
      const fadeIn = Math.min(1, (1 - k) * 12 + 0.15);
      const u = sm.mat.uniforms;
      u.uOpacity.value = Math.min(0.125, sm.peak * fadeIn * Math.pow(k, 0.88));
      u.uTime.value += dt;
    }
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

  async load(weapons, onProgress, prefetch) {
    const gl = new GLTFLoader();
    // BUILD 68.7.4：优先消费 boot() 并行预取的 GLB ArrayBuffer，避免逐文件串行下载；预取失败自动回退 loadAsync
    const _loadGLBFile = async (file) => {
      const url = './assets/models/weapons/' + file + '?v=68.7.4';
      const pf = prefetch && prefetch.get ? prefetch.get(url) : null;
      if (pf) {
        try { const buf = await pf; if (buf) return await gl.parseAsync(buf.slice(0), './assets/models/weapons/'); }
        catch (e) { console.warn('prefetch parse fallback', file, e); }
      }
      return await gl.loadAsync(url);
    };
    // 1) 写实步兵模型（保留作为第三人称/影子身体）+ BUILD 59 专用第一人称手臂 fp_arms.glb
    // BUILD 68.7.4 加载提速：第一人称全程隐藏全身步兵兵模（update 内 model.visible = !fp），soldier.glb（13.5MB）
    // 属于纯负重 —— 默认跳过下载/解析/装备骨骼构建；如需第三人称调试加 ?soldier=1 恢复。
    const _wantSoldier = /[?&]soldier=1/.test(location.search);
    const [gltf, armsGltf] = await Promise.all([
      _wantSoldier ? _loadGLBFile('soldier.glb').catch(err => { console.warn('soldier load fail', err); return null; }) : Promise.resolve(null),
      _loadGLBFile('fp_arms.glb').catch(err => { console.warn('fp_arms load fail', err); return null; }),
    ]);
    if (armsGltf && armsGltf.scene) {
      decorateFPArms(armsGltf.scene);
      this.armsModel = armsGltf.scene;
      this.armsLeft = this.armsModel.getObjectByName('Left_Arm_Root');
      this.armsRight = this.armsModel.getObjectByName('Right_Arm_Root');
      this.armsModel.position.copy(this._armsBasePos);
      this.armsModel.rotation.copy(this._armsBaseRot);
      this.armsModel.scale.setScalar(1.0);
      if (this.armsLeft) { this._armsLeftBase.copy(this.armsLeft.position); this._armsLeftBaseScale = new THREE.Vector3(1, 1, 1); }
      // 袖管网格以腕口原点为枢轴单独摆动（只旋转+平移，不缩放，保持手臂等比与原褶皱）
      this.armSleeveL = this.armsModel.getObjectByName('Merged_Left_Arm_Root_Mat_Sleeve_Dark') || this.armsModel.getObjectByName('Left_Arm_Root_Mat_Sleeve_Dark') || null;
      this.armSleeveR = this.armsModel.getObjectByName('Merged_Right_Arm_Root_Mat_Sleeve_Dark') || this.armsModel.getObjectByName('Right_Arm_Root_Mat_Sleeve_Dark') || null;
      if (this.armSleeveL) this._sleeveLBaseQ = this.armSleeveL.quaternion.clone();
      if (this.armSleeveR) this._sleeveRBaseQ = this.armSleeveR.quaternion.clone();
      this.armsModel.traverse(o => { o.layers.set(2); if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    }
    if (gltf && gltf.scene) {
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
    } else {
      // BUILD 68.7.4：无全身兵模时 _bones/_rest/_mixer 保持空，第一人称 update 已有 if(this.model) 守卫
      this.model = null;
    }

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
      if (id === 'ax338') {
        // BUILD 65 2.4：腰射时狙击镜目镜筒内圈/镜壳高亮银面压成哑光深枪灰金属（保留 1:1 比例与全部镜筒结构）
        clone.traverse(o => {
          if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial) return;
          const on = o.name || ''; const mn = o.material.name || '';
          if (/SN_LathedTube|SN_MagRing|Merged_Optic|Sniper_RFLens|SN_ObjGlass/i.test(on) || (/Satin_Steel/i.test(mn) && /Optic|Sniper|SN_/i.test(on))) {
            o.material.color.setHex(0x252a2e); o.material.metalness = 0.58; o.material.roughness = 0.76; o.material.envMapIntensity = 0.36; o.material.needsUpdate = true;
          }
        });
      }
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
        rimMat.color.setHex(0x24292d); rimMat.metalness = 0.58; rimMat.roughness = 0.76; rimMat.envMapIntensity = 0.36;
        rim = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0034, 10, 44), rimMat);
        rim.name = 'RealScopeRim'; rim.position.set(0, 0.104, 0.092); rim.castShadow = false; rim.receiveShadow = false; rim.frustumCulled = false; rim.visible = false; // BUILD 55：不再用独立镜圈叠加，真实镜筒就长在枪上
        clone.add(rim);
        // BUILD 55：记录全部枪模网格基准可见性（只隐藏物镜玻璃/旧机械瞄具等挡视线件；枪身、护木、镜筒全部保留）
        scopeMeshes = [];
        clone.traverse(o => { if (o.isMesh && o !== rim && o !== reticle) { o.userData._scopeBaseVis = o.visible; scopeMeshes.push(o); } });
      }
      const optic = clone.getObjectByName('Optic_Socket');
      const rigParts = this._setupGunRig(clone, id, rig.def);
        // BUILD 65 1.5：AA-12 开镜保留整枪（真实机匣/导轨纵深自然透视），只隐藏会挡镜窗的独立小件在瞄具构造中处理
      const adsHide = null;
      this.guns[id] = { pivot, root: clone, rs, ls, muzzle, optic, rim, reticle, def: rig.def, adsLocal: rig.adsLocal.clone(), scopeHide, scopeMeshes, adsHide, parts: rigParts.parts, ejectCasing: rigParts.ejectCasing, ejectBase: rigParts.ejectBase, engrave: clone.getObjectByName('GS_EngravingPlate') || null };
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
    const parts = { mag: [], bolt: [], pump: [], brass: [], shell: [] };
    const rec = (arr, o, cat) => arr.push({ o, cat, base: o.position.clone(), baseQ: o.quaternion.clone(), baseS: o.scale.clone(), name: o.name || '' });
    clone.traverse(o => {
      if (!o.isMesh) return;
      const n = o.name || '';
      if (/^(P_Mag|Sniper_Mag|SMG_Mag|Mag_|Merged_Magazine_)/i.test(n)) { rec(parts.mag, o, 'mag'); return; }
      if (/^Sniper_Bolt/i.test(n)) { rec(parts.bolt, o, 'bolt'); return; }
      if (/^Merged_Pump_Forend|^Pump_Forend/i.test(n)) { rec(parts.pump, o, 'pump'); return; }
      if (/^(SMG_Bolt|SMG_CHArm|SMG_CHKnob|Merged_Charging_Handle|AA12_Charging|Charging_Handle|CHArm|CHKnob|Merged_Bolt_Carrier|Bolt_Body|Bolt_Handle|Slide_Body|Merged_Slide|Merged_Slide_)|^(P_Slide|K50_Slide)/i.test(n)) { rec(parts.bolt, o, 'bolt'); return; }
      if (/^Sniper_338/i.test(n)) rec(parts.brass, o, 'brass');
    });
    // BUILD 63 修复：AA-12 程序化模型的弹鼓是 Group（P_Mag_AA12_Drum），其子网格名不以 P_Mag 开头；
    // 必须把整个弹鼓组登记为换弹运动件，否则会被误判为"无弹匣"再叠一个 SyntheticDrumMag。
    if (id === 'aa12' && !parts.mag.length) {
      const dg = clone.getObjectByName('P_Mag_AA12_Drum');
      if (dg) rec(parts.mag, dg, 'mag');
    }
    // BUILD 61：不同枪械的独立换弹机械占位件
    const mkMat = (color, rough = 0.7, metal = 0.25) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.55 });
    if (id === 'm890') {
      // Remington 870 管状弹仓：不做盒式弹匣，只做单发霰弹（逐发塞入，每发独立进弹）
      const sg = new THREE.Group(); sg.name = 'SyntheticTubeShell';
      const matShell = mkMat(0x8e2019, 0.62, 0.08), matBrass = mkMat(0x8f6f32, 0.36, 0.9);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.044, 12), matShell); body.rotation.x = Math.PI / 2; sg.add(body);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.012, 12), matBrass); cap.rotation.x = Math.PI / 2; cap.position.z = 0.026; sg.add(cap);
      sg.position.set(0.0, -0.105, -0.105);
      sg.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
      clone.add(sg); rec(parts.shell, sg, 'shell');
    } else if ((id === 'aa12' && !parts.mag.length) || (id !== 'aa12' && !parts.mag.length && id !== 'm890')) {
      // AA-12：厚重弹鼓/直弹匣占位；其余无模型弹匣枪（K-50/MP9）补盒式弹匣
      const mg = new THREE.Group(); mg.name = id === 'aa12' ? 'SyntheticDrumMag' : 'SyntheticReloadMag';
      const matPoly = mkMat(0x1d2022, 0.86, 0.08), matBrass = mkMat(0x9d7a36, 0.36, 0.9);
      if (id === 'aa12') {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.060, 0.105, 20), matPoly); drum.rotation.z = Math.PI / 2; mg.add(drum);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.115, 14), mkMat(0x2c2f30, 0.55, 0.7)); hub.rotation.z = Math.PI / 2; mg.add(hub);
        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.070, 0.095), matPoly); neck.position.set(0, 0.062, 0); mg.add(neck);
        const round = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10), matBrass); round.rotation.z = Math.PI / 2; round.position.set(0, 0.088, 0); mg.add(round);
        mg.position.set(0.0, -0.115, 0.012);
      } else {
        // K-50 / MP-9 盒式手枪弹匣
        const h = id === 'k50' ? 0.092 : 0.155;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.026, h, 0.048), matPoly); mg.add(body);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.056), matPoly); plate.position.y = -h / 2 - 0.004; mg.add(plate);
        const round = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 10), matBrass); round.rotation.z = Math.PI / 2; round.position.set(0, h / 2 - 0.008, 0); mg.add(round);
        mg.position.set(0.0, id === 'k50' ? -0.072 : -0.065, id === 'k50' ? 0.072 : 0.105);
      }
      mg.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
      clone.add(mg); rec(parts.mag, mg, 'mag');
    } else if (!parts.mag.length) {
      const mg = new THREE.Group(); mg.name = 'SyntheticReloadMag';
      const matPoly = mkMat(0x1d2022, 0.86, 0.08), matBrass = mkMat(0x9d7a36, 0.36, 0.9);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.165, 0.082), matPoly); mg.add(body);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.092), matPoly); plate.position.y = -0.086; mg.add(plate);
      const round = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10), matBrass); round.rotation.z = Math.PI / 2; round.position.set(0, 0.07, 0); mg.add(round);
      mg.position.set(0.0, -0.07, 0.02);
      mg.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
      clone.add(mg); rec(parts.mag, mg, 'mag');
    }
    // K-50 空仓拉套筒：若 GLB 无独立套筒网格，补一块贴合枪身顶部的哑光钢套筒
    if (id === 'k50' && !parts.bolt.length) {
      clone.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(clone); const sz = bb.getSize(new THREE.Vector3()); const ct = bb.getCenter(new THREE.Vector3());
      const sl = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.034, sz.x * 0.82), 0.014, Math.min(0.095, sz.z * 0.42)), mkMat(0x262b2e, 0.42, 0.78));
      sl.name = 'SyntheticSlide'; sl.position.set(ct.x, bb.max.y - 0.004, ct.z + 0.018);
      sl.castShadow = true; sl.receiveShadow = false; sl.frustumCulled = false; clone.add(sl); rec(parts.bolt, sl, 'bolt');
    }
    // AX-338 抛壳：独立黄铜弹壳，拉栓到后限位时向右上方抛出并旋转
    let ejectCasing = null; const ejectBase = new THREE.Vector3(0.032, 0.038, -0.045);
    if (id === 'ax338') {
      const eg = new THREE.Group(); eg.name = 'BoltEjectCasing';
      // BUILD 61：.338 LM 弹壳缩到真实比例（全长约 58mm），避免巨大黄铜弹壳抢镜
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xb99148, roughness: 0.32, metalness: 0.90, envMapIntensity: 1.15, emissive: 0x2e2110, emissiveIntensity: 0.32 });
      const cbody = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0082, 0.041, 12), brassMat); cbody.rotation.x = Math.PI / 2; eg.add(cbody);
      const cneck = new THREE.Mesh(new THREE.CylinderGeometry(0.0060, 0.0076, 0.013, 12), brassMat); cneck.rotation.x = Math.PI / 2; cneck.position.z = -0.026; eg.add(cneck);
      const ctip = new THREE.Mesh(new THREE.ConeGeometry(0.0058, 0.018, 12), new THREE.MeshStandardMaterial({ color: 0x9c7038, roughness: 0.44, metalness: 0.7, emissive: 0x221508, emissiveIntensity: 0.28 }));
      ctip.rotation.x = -Math.PI / 2; ctip.position.z = -0.041; eg.add(ctip);
      const ej = clone.getObjectByName('Eject_Socket');
      if (ej) { ej.getWorldPosition(ejectBase); clone.worldToLocal(ejectBase); }
      ejectBase.x -= 0.004; ejectBase.y += 0.028; ejectBase.z += 0.010;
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
    // BUILD 67.75：枪口焰“时有时无”修复——旧版 0.028s 在同帧 update 被 dt 直接扣完（≤35fps 或任意掉帧即当帧隐藏）。
    // 现在改为 42ms 瞬态 + 至少保住 1 个渲染帧（hold），任何帧率下开火必看到火光，同时保持短促不拖尾。
    this.flashMaxT = 0.042;
    this.flashT = this.flashMaxT;
    this._flashHoldFrames = Math.max(this._flashHoldFrames || 0, 1);
    this.flashGroup.visible = true;
    this._flashMain.rotation.z = Math.random() * Math.PI * 2;
    this._flashCoreMesh.rotation.z = Math.random() * Math.PI * 2;
    for (const pm of this._flashPorts) pm.rotateZ((Math.random() - 0.5) * 0.7);
    const adsK = clamp((this._adsNow || 0), 0, 1);
    // 按武器口径 flashSize 收紧到真实瞬态比例（MP-9 约 6cm，长枪 8–10cm，开镜进一步收小）
    this.flashGroup.scale.setScalar((g.def.flashSize || 0.10) * 0.64 * (0.84 + Math.random() * 0.22) * (1 - 0.38 * adsK));
    this.flashLight.intensity = 2.6;
    this._flashBallMat.opacity = 0.34;
    // 枪口余烟：开镜时完全不生成枪口主烟；仅腰射/移动时生成极淡短促 3D 灰烟丝（≤0.125）
    try {
      if (g.muzzle && this._smokePool) {
        g.muzzle.updateWorldMatrix(true, false);
        const wp = g.muzzle.getWorldPosition(_v);
        this.root.updateMatrixWorld(true);
        const lp = this.root.worldToLocal(wp.clone());
        const adsOn = (this._adsNow || 0) > 0.30;
        if (!adsOn) {
          this._spawnMuzzleSmoke(lp.clone().add(new THREE.Vector3(0.0, 0.012, -0.055)), 0.064, 0.112, 0.92 + Math.random() * 0.20,
            new THREE.Vector3((Math.random() - 0.5) * 0.020, 0.095 + Math.random() * 0.03, -0.15 - Math.random() * 0.04), true);
        }
        // 抛壳口：极短极淡小烟丝，不进入瞄具窗口
        this._spawnMuzzleSmoke(lp.clone().add(new THREE.Vector3(0.125, 0.060, -0.020)), 0.028, 0.040, 0.42 + Math.random() * 0.12,
          new THREE.Vector3(0.030 + Math.random() * 0.02, 0.065 + Math.random() * 0.02, -0.035), false);
      }
    } catch (e) { }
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

  // 每把枪独立的换弹枪身姿态（不是共用同一套“下压→拉栓”模板）
  _reloadPose(id, reload, rstate) {
    const p = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };
    if (reload <= 0.001) return p;
    const env = Math.sin(Math.PI * clamp(reload * 1.04, 0, 1));
    const pulse = (a, b) => { if (reload < a || reload > b) return 0; return Math.sin((reload - a) / (b - a) * Math.PI); };
    if (id === 'k50') {
      p.x = 0.018 * env; p.y = -0.010 * env; p.z = 0.018 * env; p.pitch = 0.14 * env; p.roll = -0.34 * env; p.yaw = 0.10 * env;
    } else if (id === 'mp9') {
      p.x = 0.020 * env; p.y = -0.024 * env; p.z = 0.012 * env; p.pitch = 0.10 * env; p.roll = -0.24 * env; p.yaw = 0.16 * env;
    } else if (id === 'm890') {
      const pk = (rstate && rstate.pumpAt != null) ? clamp(((rstate.t || 0) - rstate.pumpAt) / (rstate.pumpDur || 0.56), 0, 1) : 0;
      const pump = pk > 0 ? Math.sin(pk * Math.PI) : 0;
      // Remington 870：枪身向右大侧倾、略抬枪口，暴露底部装弹口；空仓最后泵动护木带动枪身前后顿挫
      p.x = 0.020 * env + pump * 0.008; p.y = 0.090 * env - pump * 0.020; p.z = 0.055 * env - pump * 0.010;
      p.pitch = 0.16 * env; p.yaw = 0.28 * env; p.roll = 0.58 * env;
    } else if (id === 'vx47') {
      p.x = 0.034 * env; p.y = -0.008 * env; p.z = 0.022 * env; p.pitch = 0.14 * env; p.yaw = 0.42 * env; p.roll = -0.42 * env;
    } else if (id === 'ax338') {
      const q = reload < 0.75 ? 0 : clamp((reload - 0.75) / 0.25, 0, 1);
      const bl = Math.sin(q * Math.PI);
      // AX-338：枪身向画面中上方收拢并侧倾，让弹匣井与拉栓手部都处于可见区域；换弹后半段随提栓/后拉联动
      p.x = -0.112 * env; p.y = 0.104 * env; p.z = 0.048 * env;
      p.pitch = 0.20 * env + bl * 0.06; p.yaw = 0.31 * env; p.roll = 0.46 * env + bl * 0.14;
    } else if (id === 'aa12') {
      const bounce = pulse(0.74, 0.92) * 0.035;
      // AA-12：整枪沉甸甸下坠，插入弹鼓有惯性回弹
      p.x = -0.085 * env; p.y = 0.055 * env - bounce; p.z = 0.045 * env;
      p.pitch = 0.18 * env; p.yaw = 0.10 * env; p.roll = 0.16 * env;
    }
    return p;
  }

  // ---- BUILD 61：6 把枪各自独立的换弹机械动画 ----
  //  k50 半自动手枪：卡榫退匣→插匣轻拍→(空仓)拉套筒
  //  mp9 垂直握把供弹：双侧卡榫直拔/直插→(空仓)拉机柄
  //  m890 管状弹仓：侧倾逐发塞弹（可打断）→(空仓)泵动护木
  //  vx47 倾斜拔匣/阻尼插入/拍匣底→(空仓)枪机解脱
  //  ax338 右下倾抽重匣/锁紧→(空仓)提栓-后拉抛壳-前推闭锁-下压
  //  aa12 重型弹鼓垂直拔出/顶入→(空仓)顶部拉机柄后拉挂机
  _reloadMechanic(id, reload, rstate) {
    const seg = (a, b) => Math.max(0, Math.min(1, (reload - a) / Math.max(0.0001, b - a)));
    const out = { magDrop: 0, magVis: true, magTilt: 0, rack: 0, slideK: 0, emptyBoltPull: 0, emptyBoltLift: 0, pump: 0,
      handX: 0, handY: 0, handZ: 0, handOut: 0, shellVis: false, shellK: 0, shellIndex: 0 };
    if (reload <= 0.001) return out;
    const empty = !!(rstate && rstate.empty);
    if (id === 'm890') {
      if (rstate && rstate.kind === 'shell') {
        const sd = rstate.shellDur || 0.48, need = Math.max(1, rstate.need || 1), t = rstate.t || 0;
        const idx = Math.min(rstate.loaded || 0, need - 1);
        const sp = clamp((t - idx * sd) / sd, 0, 1);
        if ((rstate.loaded || 0) < need) {
          out.shellVis = sp > 0.06 && sp < 0.90;
          out.shellK = snapPush(clamp((sp - 0.20) / 0.46, 0, 1)); // BUILD 67.75：外部 magazine-close 反向曲线驱动推弹
          out.shellIndex = idx;
          out.handX = 0.022; out.handOut = sp < 0.80 ? 1 : 0.2;
          out.handY = -0.070 + out.shellK * 0.060;
          out.handZ = 0.092 - out.shellK * 0.028;
        }
        if (rstate.pumpAt != null && t >= rstate.pumpAt) {
          const pk = clamp((t - rstate.pumpAt) / (rstate.pumpDur || 0.56), 0, 1);
          out.pump = extBoltPulse(pk); // BUILD 67.75：外部 bolt-open/close 关键帧驱动泵动护木
          if (rstate && rstate.kind !== 'pump') rstate._extClip = 'bolt-open+bolt-close';
          out.handOut = 0; out.handY = -0.010; out.handZ = -out.pump * 0.100;
        }
      }
      return out;
    }
    if (id === 'k50') {
      if (reload < 0.10) { out.handOut = 0.2; }
      else if (reload < 0.30) { const k = snapOut(seg(0.10, 0.30)); out.magDrop = k * 0.86; out.magTilt = k * 0.10; out.handOut = k; out.handY = -k * 0.055; out.handZ = k * 0.020; }
      else if (reload < 0.46) { out.magDrop = 0.86; out.magTilt = 0.10; out.magVis = false; out.handOut = 1; out.handY = -0.065; out.handZ = 0.020; }
      else if (reload < 0.66) { const k = snapPush(seg(0.46, 0.66)); out.magDrop = (1 - k) * 0.86; out.magTilt = (1 - k) * 0.10; out.handOut = 1 - k; out.handY = -0.065 * (1 - k); out.handZ = 0.020 * (1 - k); }
      else if (reload < 0.76) { const k = seg(0.66, 0.76); out.magDrop = -0.045 * Math.sin(k * Math.PI); out.handY = -0.012 * Math.sin(k * Math.PI); }
      else if (empty) { out.slideK = Math.sin(seg(0.76, 0.96) * Math.PI); }
      return out;
    }
    if (id === 'mp9') {
      // B&T MP9：弹匣插在垂直手枪握把内，沿握把轴线直拔直插，不前后翻转；拍底确认卡死
      if (reload < 0.08) { out.handOut = 0.2; }
      else if (reload < 0.30) { const k = snapOut(seg(0.08, 0.30)); out.magDrop = k; out.handOut = k; out.handY = -k * 0.115; }
      else if (reload < 0.44) { out.magDrop = 1; out.magVis = false; out.handOut = 1; out.handY = -0.115; }
      else if (reload < 0.66) { const k = snapPush(seg(0.44, 0.66)); out.magDrop = 1 - k; out.handOut = 1 - k; out.handY = -0.115 * (1 - k); }
      else if (reload < 0.76) { const k = seg(0.66, 0.76); out.magDrop = -0.035 * Math.sin(k * Math.PI); out.handY = -0.010 * Math.sin(k * Math.PI); }
      else if (empty) { out.rack = Math.sin(seg(0.76, 0.98) * Math.PI); }
      return out;
    }
    if (id === 'vx47') {
      if (reload < 0.10) { out.handOut = 0.15; }
      else if (reload < 0.34) { const k = snapOut(seg(0.10, 0.34)); out.magDrop = k * 1.06; out.magTilt = k * 0.16; out.handOut = k; out.handY = -k * 0.070; out.handZ = k * 0.035; }
      else if (reload < 0.50) { out.magDrop = 1.06; out.magTilt = 0.16; out.magVis = false; out.handOut = 1; out.handY = -0.080; out.handZ = 0.040; }
      else if (reload < 0.70) { const k = snapPush(seg(0.50, 0.70)); out.magDrop = (1 - k) * 1.06; out.magTilt = (1 - k) * 0.16; out.handOut = 1 - k; out.handY = -0.080 * (1 - k); out.handZ = 0.040 * (1 - k); }
      else if (reload < 0.80) { const k = seg(0.70, 0.80); const b = Math.sin(k * Math.PI); out.magDrop = -0.045 * b; out.magTilt = -0.03 * b; out.handY = -0.014 * b; }
      else if (empty) { out.rack = Math.sin(seg(0.80, 0.97) * Math.PI); }
      return out;
    }
    if (id === 'ax338') {
      // Accuracy International AX338：扳机护圈前弹匣卡榫，厚重双排/单排盒弹匣直抽直插
      if (reload < 0.10) { out.handOut = 0.12; }
      else if (reload < 0.32) { const k = snapOut(seg(0.10, 0.32)); out.magDrop = k * 1.12; out.magTilt = k * 0.09; out.handOut = k; out.handY = -k * 0.075; out.handZ = k * 0.020; }
      else if (reload < 0.47) { out.magDrop = 1.12; out.magTilt = 0.09; out.magVis = false; out.handOut = 1; out.handY = -0.080; out.handZ = 0.020; }
      else if (reload < 0.67) { const k = snapPush(seg(0.47, 0.67)); out.magDrop = (1 - k) * 1.12; out.magTilt = (1 - k) * 0.09; out.handOut = 1 - k; out.handY = -0.080 * (1 - k); out.handZ = 0.020 * (1 - k); }
      else if (reload < 0.75) { const k = seg(0.67, 0.75); out.magDrop = -0.04 * Math.sin(k * Math.PI); }
      else {
        // BUILD 66 1.5：AX-338 任何换弹都严格「先换弹匣 → 再拉栓上膛」；提栓解锁 → 后拉到底(抛壳) → 前推闭锁 → 下压锁紧
        const q = seg(0.75, 1.0);
        // BUILD 67.75：保留「先提栓 → 后拉抛壳 → 前推闭锁 → 下压」两段式；拉栓/闭锁位移改由外部 CC0 bolt-open / bolt-close 关键帧曲线驱动
        if (q < 0.12) {
          const k = q / 0.12; out.emptyBoltLift = sm01(k); out.emptyBoltPull = 0.12 * sampleReloadClip('bolt-open', k);
        } else if (q < 0.60) {
          const k = (q - 0.12) / 0.48; out.emptyBoltLift = 1; out.emptyBoltPull = 0.12 + 0.88 * sampleReloadClip('bolt-open', k);
        } else if (q < 0.70) {
          out.emptyBoltLift = 1; out.emptyBoltPull = 1;
        } else if (q < 0.93) {
          const k = (q - 0.70) / 0.23; out.emptyBoltLift = 0.20 + 0.80 * sampleReloadClip('bolt-close', k); out.emptyBoltPull = 0.12 + 0.88 * sampleReloadClip('bolt-close', k);
        } else {
          const k = sm01((q - 0.93) / 0.07); out.emptyBoltPull = 0.12 * (1 - k); out.emptyBoltLift = 0.20 * (1 - k);
        }
        // 标记抛壳只触发一次（后拉到位时刻）
        if (rstate && !rstate._ejected && q >= 0.56) rstate._ejected = true;
      }
      return out;
    }
    if (id === 'aa12') {
      // AA-12 开膛待击 + 大弹鼓：明显重量惯性下沉，垂直拔出/顶入；空仓无挂机钮，需拉顶部拉机柄挂住枪机
      if (reload < 0.12) { out.handOut = 0.15; }
      else if (reload < 0.38) { const k = snapOut(seg(0.12, 0.38)); out.magDrop = k * 1.05; out.handOut = k; out.handY = -k * 0.115; out.handZ = k * 0.015; }
      else if (reload < 0.54) { out.magDrop = 1.05; out.magVis = false; out.handOut = 1; out.handY = -0.120; out.handZ = 0.015; } // BUILD 67：旧弹鼓抽出后松手丢落地面，再取新弹鼓
      else if (reload < 0.80) { const k = snapPush(seg(0.54, 0.80)); out.magDrop = (1 - k) * 1.05; out.handOut = 1 - k; out.handY = -0.120 * (1 - k); out.handZ = 0.015 * (1 - k); }
      else if (reload < 0.88) { const k = seg(0.80, 0.88); out.magDrop = 0.04 * Math.sin(k * Math.PI); out.handY = 0.010 * Math.sin(k * Math.PI); }
      else if (empty) { out.rack = sm01(seg(0.88, 0.98)); } // 拉到位后挂住枪机保持不回位
      return out;
    }
    return out;
  }

  _animateGunRig(g, reload, boltPull, boltLift, dt, fp, ads = 0, rstate = null, equipRack = 0, equipLift = 0, equipPump = 0) {
    const P = g.parts; if (!P) return;
    const id = g.def.id;
    const isBoltGun = g.def.mode === 'bolt';
    for (const cat of ['mag', 'bolt', 'pump', 'brass', 'shell']) {
      for (const p of P[cat]) { p.o.position.copy(p.base); p.o.quaternion.copy(p.baseQ); p.o.scale.copy(p.baseS); p.o.visible = true; }
    }
    const mech = this._reloadMechanic(id, reload, rstate);
    this._lastMech = mech; this._lastReload = reload;
    const empty = !!(rstate && rstate.empty);
    // BUILD 67：抽出的旧弹匣/弹鼓到达松手点即丢落地面（真实重力/翻滚/微弹/限量池与定时回收）；随后新弹匣由隐藏状态推入锁紧
    if (rstate && reload > 0.15 && !mech.magVis && P.mag.length && /^(k50|mp9|vx47|ax338|aa12)$/.test(id) && !rstate._magDropped) {
      rstate._magDropped = true;
      if (rstate.kind !== 'shell' && P.mag[0]) { rstate._magDropPending = true; rstate._magDropPart = P.mag; }
    }
    // AA-12 换弹时左手在旧鼓丢落/取新鼓阶段不要抓空气：magVis=false 后手部回撤到枪身左下待取位
    if (id === 'aa12' && !mech.magVis && reload > 0.38 && reload < 0.54) { mech.handOut = 1; mech.handY = -0.155; mech.handZ = 0.035; }

    // 弹匣/弹鼓：每把枪不同的拔出方向、倾斜、拍底与延迟节奏
    for (const p of P.mag) {
      const drum = /DrumMag/i.test(p.o.name);
      const synth = /^Synthetic/i.test(p.o.name);
      const dropDist = id === 'aa12' ? 0.135 : (drum ? 0.21 : (synth ? (id === 'k50' ? 0.088 : 0.16) : 0.20));
      p.o.position.y = p.base.y - mech.magDrop * dropDist;
      if (id !== 'mp9' && id !== 'aa12') p.o.position.z = p.base.z + mech.magDrop * (drum ? 0.0 : (id === 'ax338' ? 0.020 : 0.028));
      _eulTmp.set(mech.magTilt * (id === 'ax338' ? 0.55 : 0.8), 0, drum ? 0 : mech.magTilt * 0.30); _q.setFromEuler(_eulTmp);
      p.o.quaternion.copy(p.baseQ).multiply(_q);
      p.o.visible = mech.magVis;
    }
    // M890 单发霰弹：逐发从装弹口下方推入（每发独立生命周期）
    for (const p of P.shell) {
      p.o.visible = mech.shellVis;
      if (mech.shellVis) {
        const inK = mech.shellK;
        p.o.position.set(p.base.x + 0.012 * (1 - inK), p.base.y - 0.092 * (1 - inK), p.base.z + 0.042 * (1 - inK));
        _eulTmp.set(-0.42 * (1 - inK), 0, 0.16 * (1 - inK)); _q.setFromEuler(_eulTmp);
        p.o.quaternion.copy(p.baseQ).multiply(_q);
      }
    }
    // 枪机 / 套筒 / 泵动护木 / 顶部拉机柄
    // BUILD 66 1.5：切枪 Equip 驱动一次简短清脆的拉栓/拉机柄/泵动/检视脉冲
    const rackTotal = Math.max(mech.rack, mech.slideK, mech.emptyBoltPull, boltPull, equipRack);
    for (const p of P.bolt) {
      const n = p.name;
      const sniper = /Sniper_Bolt/i.test(n);
      const travel = sniper ? 0.080 : (p.o.name === 'SyntheticSlide' ? 0.040 : (id === 'aa12' ? 0.064 : 0.056));
      p.o.position.z = p.base.z + rackTotal * travel;
      if (sniper || /BoltKnob|Sniper_Bolt/i.test(n)) {
        const lift = Math.max(boltLift, mech.emptyBoltLift, equipLift, mech.rack * 0.42, 0);
        _q.setFromAxisAngle(_v3.set(0, 0, 1), -0.68 * lift);
        p.o.quaternion.copy(p.baseQ).multiply(_q);
      }
    }
    const pumpTotal = Math.max(mech.pump || 0, equipPump || 0);
    for (const p of P.pump) p.o.position.z = p.base.z + pumpTotal * 0.095;

    // AX-338 抛壳：仅拉栓过半抛出，尺寸为真实 .338 比例，小抛物线 + 翻转
    if (g.ejectCasing) {
      if (id === 'ax338' && rstate && rstate._ejected && !rstate._ejectFired) { rstate._ejectFired = true; g.ejectCasing.visible = true; g.ejectT = 0; }
      if (g.ejectT !== undefined && g.ejectT >= 0) {
        g.ejectT += dt;
        const u = g.ejectT / 0.50;
        if (u >= 1) { g.ejectCasing.visible = false; g.ejectT = -1; }
        else {
          const b = g.ejectBase;
          g.ejectCasing.visible = true;
          g.ejectCasing.position.set(b.x + u * 0.115, b.y + u * 0.135 - u * u * 0.205, b.z + u * 0.045);
          g.ejectCasing.rotation.set(u * 7.4, u * 4.2, u * 2.8);
        }
      } else if (!this.boltActive && g.ejectCasing.visible) g.ejectCasing.visible = false;
    }

    // ---- fp_arms 等比双臂（scale 恒为 1，不使用任何拉伸）----
    if (this.armsModel) {
      if (this.armsModel.parent !== g.root) g.root.add(this.armsModel);
      this.armsModel.position.set(0, 0, 0);
      this.armsModel.rotation.set(0, 0, 0);
      this.armsModel.scale.setScalar(1.0);
      const at = ARM_TUNE[id] || ARM_TUNE.vx47;
      const handC = _armHandC;
      if (this.armsLeft) {
        this.armsLeft.scale.setScalar(1.0);
        const le = _armLE.set(at.lx + mech.handOut * 0.05, at.ly + mech.handOut * 0.14, at.lz - mech.handOut * 0.10);
        const lp = g.ls ? _armLP.copy(g.ls.position) : _armLP.set(-0.02, -0.02, -0.26);
        // 换弹：左手离开护木去退/插弹匣或塞霰弹
        lp.x += mech.handX + mech.handOut * 0.025;
        lp.y += mech.handY;
        lp.z += mech.handZ + (id === 'm890' && rstate && rstate.kind === 'shell' ? -pumpTotal * 0.095 : 0);
        // BUILD 64 1.4：AA-12 换弹左手真正离开护木，绕到枪身左侧抓住大弹鼓侧缘，随弹鼓整体下移抽出/顶入
        if (id === 'aa12' && reload > 0.07 && reload < 0.88) {
          const grab = clamp(mech.handOut, 0, 1);
          _armDrum.set(-0.078, -0.060 - mech.magDrop * 0.132, -0.085 + mech.magTilt * 1.2);
          lp.lerp(_armDrum, grab);
          lp.x -= grab * 0.018; lp.z -= grab * 0.012;
          le.set(at.lx + grab * 0.34, at.ly + grab * 0.12, at.lz - grab * 0.34);
        }
        const off = _armOff.copy(handC).applyEuler(le);
        this.armsLeft.position.copy(lp).sub(off);
        this.armsLeft.rotation.copy(le);
        // keep merged sleeve attached to glove — rotate whole arm via armsLeft instead
      }
      if (this.armsRight) {
        this.armsRight.scale.setScalar(1.0);
        const re = _armRE.set(at.rx, at.ry, at.rz);
        const rp = g.rs ? _armRP.copy(g.rs.position) : _armRP.set(0.0, -0.07, 0.06);
        if (id === 'aa12' && empty && reload > 0.835) {
          // AA-12 空仓换弹末段：右手离开握把，抓住顶部拉机柄向后拉到挂机位（贴住 knob 实际位置）
          const reach = sm01(clamp((reload - 0.835) / 0.05, 0, 1));
          _armKnob.set(0.012, 0.150, 0.030 + rackTotal * 0.064);
          rp.lerp(_armKnob, reach * 0.94);
          re.set(at.rx - reach * 0.14, at.ry - reach * 0.18, at.rz + reach * 0.12);
        } else if (id === 'ax338' && (boltPull > 0.01 || boltLift > 0.01 || mech.emptyBoltPull > 0.01 || mech.emptyBoltLift > 0.01 || equipRack > 0.01 || equipLift > 0.01)) {
          // BUILD 66 1.5：AX-338 拉栓/切枪检视——右手离开握把按到右侧栓柄球头，随提栓/后拉/前推/下压全程联动
          const bl = Math.max(boltPull, mech.emptyBoltPull, equipRack), lf = Math.max(boltLift, mech.emptyBoltLift, equipLift);
          const grab = clamp(Math.max(bl, lf), 0, 1);
          const kn = g.root.getObjectByName('Sniper_BoltKnob');
          if (kn) {
            g.root.updateMatrixWorld(true);
            _armKnob.copy(kn.getWorldPosition(_armKnob)); g.root.worldToLocal(_armKnob);
            rp.lerp(_armKnob, grab * 0.94);
          } else { rp.x += -0.020 * bl; rp.y += 0.095 * lf + 0.020 * bl; rp.z += 0.085 * bl; }
          re.set(at.rx - grab * 0.38, at.ry - grab * 0.52 + lf * 18 * 0.01, at.rz + grab * 0.48);
        } else if (rackTotal > 0.01) {
          // 右手随拉机柄/枪机/套筒运动（AA-12 顶部拉机柄向上+向后）
          rp.x += rackTotal * 0.036;
          rp.y += rackTotal * (id === 'aa12' ? 0.072 : 0.020);
          rp.z += rackTotal * (id === 'aa12' ? 0.060 : 0.045);
        }
        const off = _armOff.copy(handC).applyEuler(re);
        this.armsRight.position.copy(rp).sub(off);
        this.armsRight.rotation.copy(re);
        // keep merged sleeve attached to glove — rotate whole arm via armsRight instead
      }
    }
  }

  // ---- BUILD 67：弹匣/弹鼓真实丢弃落地（对象池 3 槽/枪，限量回收；世界空间 layer0 不随视角移动） ----
  _getMagDropsGroup() {
    if (!this.magDropsGroup) {
      this.magDropsGroup = new THREE.Group(); this.magDropsGroup.name = 'DroppedMags';
      const p = this.root.parent || this.root; p.add(this.magDropsGroup);
    }
    return this.magDropsGroup;
  }
  _ensureMagDropPool(id, parts) {
    if (!this._magDropPool) { this._magDropPool = {}; this._magDropIdx = {}; }
    if (this._magDropPool[id]) return;
    const grp = this._getMagDropsGroup(); const pool = [];
    const arr = Array.isArray(parts) ? parts : [parts];
    const ref = arr[0]; if (!ref || !ref.o) return;
    ref.o.updateWorldMatrix(true, false);
    const rwp = new THREE.Vector3(), rwq = new THREE.Quaternion(), rws = new THREE.Vector3();
    ref.o.matrixWorld.decompose(rwp, rwq, rws);
    const invQ = rwq.clone().invert();
    for (let i = 0; i < 3; i++) {
      // BUILD 67：把整只旧弹匣/弹鼓的部组件（匣体+底板+托弹/弹鼓）按安装相对位姿合成为独立掉落组，
      // 不再只 clone 第一块 P_MagBase 导致掉落物只剩小底板
      const c = new THREE.Group(); c.name = 'DroppedMag_' + id; c.visible = false; c.matrixAutoUpdate = true;
      for (const part of arr) {
        if (!part || !part.o) continue;
        part.o.updateWorldMatrix(true, false);
        const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
        part.o.matrixWorld.decompose(wp, wq, ws);
        const cl = part.o.clone(true); cl.visible = true; cl.matrixAutoUpdate = true;
        cl.position.copy(wp.sub(rwp).applyQuaternion(invQ));
        cl.quaternion.copy(invQ).multiply(wq);
        cl.scale.copy(ws);
        cl.traverse(o => { o.layers.set(0); o.visible = true; if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; } });
        c.add(cl);
      }
      // 记录合成组首帧的世界位姿基准（相对弹匣参考点），供后续换弹姿态变化时重新贴齐
      c.userData.refName = ref.o.name || '';
      grp.add(c);
      pool.push({ mesh: c, active: false, t: 0, life: 6.0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, gy: 0.07, baseS: [1, 1, 1] });
    }
    this._magDropPool[id] = pool; this._magDropIdx[id] = 0;
  }
  _spawnDroppedMag(id, partOrParts) {
    const parts = Array.isArray(partOrParts) ? partOrParts : [partOrParts];
    const ref = parts[0]; if (!ref || !ref.o) return;
    this._ensureMagDropPool(id, parts);
    const pool = this._magDropPool[id]; if (!pool) return; const idx = this._magDropIdx[id] || 0; this._magDropIdx[id] = (idx + 1) % pool.length;
    const slot = pool[idx];
    // 用当前帧弹匣参考件的世界位姿（gun root 已按本帧换弹姿态摆放）作为丢弃起点
    ref.o.updateWorldMatrix(true, false);
    const wp = _v, wq = _q, ws = _v2;
    ref.o.matrixWorld.decompose(wp, wq, ws);
    slot.mesh.position.copy(wp); slot.mesh.quaternion.copy(wq); slot.mesh.scale.set(1, 1, 1);
    slot.baseS[0] = 1; slot.baseS[1] = 1; slot.baseS[2] = 1;
    const yaw = this.root.rotation.y || 0;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const fw = 0.45 + Math.random() * 0.55, rw = (Math.random() - 0.45) * 0.42;
    slot.vx = fx * fw + rx * rw; slot.vy = 0.10 + Math.random() * 0.28; slot.vz = fz * fw + rz * rw;
    slot.wx = (Math.random() - 0.5) * 13.0; slot.wy = (Math.random() - 0.5) * 9.0; slot.wz = (Math.random() - 0.5) * 13.0;
    slot.gy = (this._dropGroundY != null ? this._dropGroundY : 0.07) + 0.035; slot.t = 0; slot.life = 6.0; slot.active = true;
    slot.mesh.visible = true;
  }
  _updateDroppedMags(dt) {
    if (!this._magDropPool) return;
    for (const id in this._magDropPool) for (const s of this._magDropPool[id]) {
      if (!s.active) continue;
      s.t += dt;
      if (s.t >= s.life) { s.active = false; s.mesh.visible = false; continue; }
      s.vy -= 12.5 * dt;
      s.mesh.position.x += s.vx * dt; s.mesh.position.y += s.vy * dt; s.mesh.position.z += s.vz * dt;
      if (s.mesh.position.y <= s.gy) {
        s.mesh.position.y = s.gy;
        if (s.vy < 0) { s.vy = -s.vy * 0.26; s.vx *= 0.52; s.vz *= 0.52; s.wx *= 0.48; s.wy *= 0.48; s.wz *= 0.48; }
        if (Math.abs(s.vy) < 0.24) { s.vy = 0; s.vx *= 0.62; s.vz *= 0.62; s.wx *= 0.55; s.wy *= 0.55; s.wz *= 0.55; }
      }
      _eulTmp.set(s.wx * dt, s.wy * dt, s.wz * dt); _q2.setFromEuler(_eulTmp);
      s.mesh.quaternion.multiply(_q2);
      const rem = s.life - s.t, k = rem < 0.45 ? Math.max(0.001, rem / 0.45) : 1;
      s.mesh.scale.set(s.baseS[0] * k, s.baseS[1] * k, s.baseS[2] * k);
    }
  }
  resetDroppedMags() {
    if (!this._magDropPool) return;
    for (const id in this._magDropPool) for (const s of this._magDropPool[id]) { s.active = false; s.mesh.visible = false; }
  }
  getMagDropDebug() {
    const out = { active: 0, total: 0, items: [] };
    if (!this._magDropPool) return out;
    for (const id in this._magDropPool) for (const s of this._magDropPool[id]) {
      out.total++;
      if (s.active) { out.active++; out.items.push({ id, t: +s.t.toFixed(2), pos: s.mesh.position.toArray().map(v => +v.toFixed(2)), gy: +s.gy.toFixed(2), scale: +s.mesh.scale.x.toFixed(2) }); }
    }
    return out;
  }

  // ---- BUILD 67.5：DroppedMags 对象池/世界层材质预热（加载页分帧调用，避免首次换弹现场 clone + 编译世界层管线造成冻结） ----
  prewarmDroppedMags(id) {
    try {
      const g = this.guns && this.guns[id]; if (!g || !g.parts || !g.parts.mag || !g.parts.mag.length) return false;
      this._ensureMagDropPool(id, g.parts.mag);
      const pool = this._magDropPool && this._magDropPool[id]; if (!pool || !pool.length) return false;
      const s = pool[0]; s.active = false; s.t = 0; s.mesh.visible = true;
      s.mesh.position.set(0.34, 1.30, 93.45); s.mesh.quaternion.identity(); s.mesh.scale.set(1, 1, 1);
      s.mesh.traverse(o => { if (o.isMesh) { o.layers.set(0); o.visible = true; o.frustumCulled = false; } });
      s.mesh.updateMatrixWorld(true);
      return true;
    } catch (e) { return false; }
  }
  prewarmDroppedMagsHide(id) {
    try { const pool = this._magDropPool && this._magDropPool[id]; if (pool) for (const s of pool) { s.mesh.visible = false; s.active = false; } } catch (e) { }
  }

  update(dt, player, weapons, visible = true, alive = true, opts = {}) {
    if (!this.loaded) return;
    const ws = weapons;
    this._adsNow = ws ? clamp(ws.adsBlend || 0, 0, 1) : 0;
    this._updateMuzzleSmoke(dt, this._adsNow);
    this.root.visible = visible && alive;
    if (!this.root.visible) return;
    this.setGun(ws.activeId);
    if (!this.activeGunId || !this.guns[this.activeGunId]) return;
    const g = this.guns[this.activeGunId];
    const def = g.def;
    const rstate = opts.reloadState || null;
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
    // BUILD 61：经典全屏缩放模式开镜时隐藏整套枪模/手臂（避免枪身挡住 8× 全屏视野）；画中画模式保留周边枪模
    const classicScope = scoped && ws.scopeClassic !== false;
    if (g.engrave) g.engrave.visible = false;
    if (g.rim) g.rim.visible = false;
    if (g.reticle) g.reticle.visible = false;
    this.gunMount.visible = !classicScope;
    // BUILD 59：第一人称隐藏原全身兵模/装备（只保留 fp_arms.glb 手臂 + 枪模），避免旧肢体穿帮并省掉整套骨骼 IK
    if (this.model) this.model.visible = !fp;
    if (this._gearRoot) this._gearRoot.visible = !fp;
    if (this._headGear) this._headGear.visible = !fp;
    if (this.armsModel) this.armsModel.visible = fp && !classicScope;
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
    const equip = clamp(ws.equipT === undefined ? 1 : ws.equipT, 0, 1);
    const eq = 1 - Math.pow(1 - equip, 4.2); // BUILD 66：切枪更快起势+干脆收止（避免线性平移拖沓）
    const _eqK = clamp((equip - 0.10) / 0.66, 0, 1);
    const equipAction = (equip > 0.001 && equip < 0.999) ? extBoltPulse(_eqK) * (1 - 0.18 * _eqK) : 0; // BUILD 67.75：切枪拉栓脉冲同样走外部 bolt 关键帧
    const equipRack = def.id === 'm890' ? 0 : equipAction;
    const equipPump = def.id === 'm890' ? equipAction : 0;
    const equipLift = def.mode === 'bolt' ? equipAction : 0;
    this._equipAction = equipAction; this._equipEq = eq;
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

    // BUILD 61：每把枪独立换弹姿态；旧 rl/rlWob 仅保留给非常轻微呼吸
    const rl = reload > 0 ? Math.sin(Math.PI * Math.min(1, reload * 1.04)) : 0;
    const rlWob = reload > 0 ? Math.sin(reload * Math.PI * 4) * 0.05 : 0;
    const rp = this._reloadPose(def.id, reload, rstate);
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
    this._animateGunRig(g, reload, boltPull, boltLift, dt, fp, ads, rstate, equipRack, equipLift, equipPump);
    // BUILD 65 1.5：取消 AA-12 开镜隐藏机匣的 U 槽孤岛做法；改用真实幽灵环+护翼+前柱，保留机匣/导轨纵深透视

    // 后坐力弹簧
    const rRotX = (ws.recoilRot || 0) * 0.06, rRotY = (ws.recoilRot || 0) * 0.012 * (Math.sin(performance.now() * 0.05) * 0.5), rPosZ = (ws.recoil || 0) * 0.028;

    // 腰射位姿（沿用旧视图模型的精确 FPS 手感参数）
    const hp = def.hipPos;
    // FPS 持枪取景微调：腰射位略向左上/前推，让枪身与右手完整进入右下画面（开镜时平滑归零，不影响准星）
    const hipF = 1 - ads;
    const ht = this._hipTune || { x: 0, y: 0, z: 0, yaw: 0 };
    const boltAmt = boltPull;
    const rpk = hipF;
    // BUILD 66 1.5：Equip 起始从右下方快速弹起 + 中段伴随拉栓/拉机柄/上膛的小幅上抬与检视倾角，末段 quintic 缓出干脆锁定
    const eqRise = 1 - eq;
    const hx = hp[0] + bobX + this._lookSwayX * 0.25 + rp.x * rpk + ht.x * hipF + sprint * 0.036 + boltAmt * 0.020 - (def.mode === 'bolt' ? boltAmt * 0.105 : 0) + eqRise * 0.060 + equipAction * 0.010;
    const hy = hp[1] + bobY + breatheY - eqRise * 0.24 - sprint * 0.100 + rp.y * rpk - (player.landDip || 0) * 0.05 + ht.y * hipF - boltAmt * 0.022 + (def.mode === 'bolt' ? boltAmt * 0.030 : 0) + equipAction * 0.014;
    const hz = hp[2] + rPosZ - sprint * 0.020 + rp.z * rpk + ht.z * hipF + boltAmt * 0.014 + eqRise * 0.042 + equipAction * 0.022;
    const hipPitch = def.hipRot[0] + this._lookSwayY * 0.9 - sprint * 0.50 + rp.pitch * rpk - eqRise * 0.55 + boltAmt * 0.055 + equipAction * (def.mode === 'bolt' ? 0.115 : 0.082);
    const hipYaw = def.hipRot[1] + this._lookSwayX * 1.0 + sprint * 0.24 + rp.yaw * rpk + ht.yaw * hipF - boltAmt * 0.075 + (def.mode === 'bolt' ? boltAmt * 0.12 : 0) - equipAction * 0.072;
    const hipRoll = def.hipRot[2] - this._lookSwayX * 0.6 - sprint * 0.28 + rp.roll * rpk - this._strafeRoll + boltAmt * 0.12 + (def.mode === 'bolt' ? boltAmt * 0.20 : 0) + equipAction * 0.115;

    // ADS 位姿：把 adsLocal 瞄具中心精确对齐到相机中心（考虑摆动/后坐）
    const adsEuler = _eulTmp2.set(this._lookSwayY * 0.55 + rRotX * 0.4, this._lookSwayX * 0.50 + rRotY, 0, 'YXZ');
    this._tmpQ.setFromEuler(adsEuler);
    _v2.copy(g.adsLocal).applyQuaternion(this._tmpQ);
    const adsOff = def.sight === 'scope' ? 0.075 : (def.id === 'vx47' ? 0.105 : def.id === 'aa12' ? 0.045 : def.id === 'm890' ? 0.060 : 0.050); // BUILD 65：VX-47 增加人眼出瞳距，前部导轨不再投影进全息窗下半；霰弹枪按幽灵环近眼距调校
    const adsX = -_v2.x, adsY = -_v2.y, adsZ = def.adsEyeZ - _v2.z - adsOff + rPosZ * 0.45;
    const adsPitch = adsEuler.x + rRotX * 0.4, adsYaw = adsEuler.y + rRotY, adsRoll = 0;

    let px = lerp(hx, adsX, ads), py = lerp(hy, adsY, ads), pz = lerp(hz, adsZ, ads);
    const rx = lerp(hipPitch, adsPitch, ads), ry = lerp(hipYaw, adsYaw, ads), rz = lerp(hipRoll, adsRoll, ads);
    // BUILD 55：狙击画中画开镜时枪身略向右下偏移，让护木/机匣/右手出现在大圆镜片右下的 1× 周边里（镜片内仍为纯净 8× 世界）
    if (def.sight === 'scope' && ads > 0.001 && ws.scopeClassic === false) { px += 0.050 * ads; py -= 0.042 * ads; }
    // BUILD 66 1.1：贴墙收枪避让（轻量后收 + 微抬，ADS 时减弱 72% 避免明显偏离瞄点）
    const wav = clamp(opts.wallAvoid || 0, 0, 1) * (1 - ads * 0.72);
    if (wav > 0.0001) {
      px -= 0.052 * wav; py += 0.074 * wav; pz += 0.150 * wav;
      const rx2 = rx + 0.165 * wav, ry2 = ry - 0.105 * wav, rz2 = rz + 0.095 * wav;
      g.root.position.set(px, py, pz);
      g.root.rotation.set(rx2, ry2, rz2, 'YXZ');
    } else {
      g.root.position.set(px, py, pz);
      g.root.rotation.set(rx, ry, rz, 'YXZ');
    }
    // BUILD 67：在枪身姿态已更新后把旧弹匣丢到世界空间地面；并推进已落地弹匣的微重力/翻滚
    this._dropGroundY = player.y != null ? player.y + 0.065 : 0.065;
    if (rstate && rstate._magDropPending) {
      const part = rstate._magDropPart || (P.mag && P.mag[0]);
      if (part) { this.root.updateMatrixWorld(true); this._spawnDroppedMag(this.activeGunId, part); }
      rstate._magDropPending = false;
    }
    this._updateDroppedMags(dt);

    if (fp) {
      // 枪挂点放到相机眼位，跟随视角俯仰/侧倾；枪模自身再做腰射/ADS/后坐/换弹动作
      this.gunMount.position.set(0, eyeY, -0.19); // 与 updateCamera 的 0.19m 前移同步，保证 ADS 准星仍严格居中
      this.gunMount.rotation.set(player.pitch, 0, this._strafeRoll * 0.55, 'YXZ');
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
      if (this._flashHoldFrames > 0) { this._flashHoldFrames--; }
      else { this.flashT = Math.max(0, this.flashT - dt); }
      const fk = clamp(this.flashT / (this.flashMaxT || 0.042), 0, 1);
      if (this.flashT <= 0) { this.flashGroup.visible = false; this.flashLight.intensity = 0; }
      else {
        this.flashLight.intensity = Math.max(0.85, fk * 2.6);
        for (const fm of this._flashMats) fm.uniforms.uOpacity.value = 0.22 + 0.78 * fk;
        this._flashBallMat.opacity = 0.34 * Math.max(0.35, fk);
      }
    }
  }
}
