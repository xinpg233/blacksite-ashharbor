// ============================================================
//  BUILD 49 · 写实特战兵玩家角色（第三人称可操控）
//  · 采用 CC0 写实步兵绑定模型（soldier.glb，278k 面 / 2K PBR / 24 骨骼，走近景同精度）
//  · Walk / Run 动画只驱动下半身与躯干起伏；双臂用双骨 IK 真实握住枪模
//    RightHand_Socket / LeftHand_Socket，不再在枪身上挂任何“假手”模型
//  · 枪械在角色右肩前随腰射/开镜/后坐力/换弹/冲刺姿态运动，枪口焰与枪口点光跟随枪口
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
    this._mixer = null; this._acts = {}; this._animActive = false;
    this._buildFlash();
  }

  _buildFlash() {
    const tex = makeFlashTex();
    this.flashGroup = new THREE.Group(); this.flashGroup.visible = false;
    this.flashStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffbf7a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false, fog: false }));
    this.flashCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xfff4da, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false, fog: false }));
    this.flashStar.scale.setScalar(1.0); this.flashCore.scale.setScalar(0.48);
    this.flashGroup.add(this.flashStar, this.flashCore);
    this.flashLight = new THREE.PointLight(0xffb35c, 0, 9, 2.0); this.flashLight.castShadow = false;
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
      // 骨长必须用世界空间米制长度（骨骼局部坐标被 Armature 0.01 缩放，local length 是厘米）
      const pU = upper.getWorldPosition(V3()), pF = fore.getWorldPosition(V3()), pH = hand.getWorldPosition(V3());
      const L1 = pU.distanceTo(pF), L2 = pF.distanceTo(pH);
      return { side, upper, fore, hand, sh, rqU, rqF, dirU, dirF, L1, L2, shRestQ: this._rest[shName].q.clone() };
    };
    this._arm.R = setup(1, 'RightArm', 'RightForeArm', 'RightHand', 'RightShoulder');
    this._arm.L = setup(-1, 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftShoulder');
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

  async load(weapons, onProgress) {
    const gl = new GLTFLoader();
    // 1) 写实步兵模型（CC0 soldier.glb：数字迷彩作战服/头盔/战术背心/护膝/作战靴，骨骼绑定）
    const gltf = await gl.loadAsync('./assets/models/weapons/soldier.glb');
    const model = gltf.scene; model.rotation.y = Math.PI; // 原模型面朝 +Z → 转为面朝角色前方 -Z
    model.traverse(o => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        m.envMapIntensity = 0.85;
        if (m.normalScale) m.normalScale.set(1.1, 1.1);
        m.needsUpdate = true;
      }
    });
    this.model = model; this.inner.add(model);
    this._captureRest();
    // 2) 走/跑骨骼动画（动画只驱动步态，双臂随后由 IK 覆盖为持枪姿态）
    this._mixer = new THREE.AnimationMixer(model);
    for (const name of ['walk', 'run']) {
      const clip = gltf.animations.find(a => a.name === name);
      if (!clip) continue;
      const act = this._mixer.clipAction(clip);
      act.play(); act.setEffectiveWeight(0); this._acts[name] = act;
    }
    this._animBones = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head'];

    // 3) 世界空间枪模（复制已调好做旧金属材质的武器，与角色真实握持）
    let done = 0; const ids = Object.keys(weapons.rigs); const total = ids.length + 2;
    onProgress && onProgress(0.5); done++;
    for (const id of ids) {
      const rig = weapons.rigs[id];
      const clone = rig.root.clone(true);
      clone.traverse(o => {
        if (o.isMesh) {
          o.frustumCulled = true; o.castShadow = true; o.receiveShadow = false;
          if (o.material) { o.material = o.material.clone(); o.material.envMapIntensity = (o.material.envMapIntensity || 1) * 1.06; o.material.needsUpdate = true; }
        }
      });
      const pivot = new THREE.Group(); pivot.add(clone); pivot.visible = false; this.gunMount.add(pivot);
      const rs = clone.getObjectByName('RightHand_Socket'), ls = clone.getObjectByName('LeftHand_Socket');
      const muzzle = clone.getObjectByName('Muzzle_Socket');
      this.guns[id] = { pivot, root: clone, rs, ls, muzzle };
      done++; onProgress && onProgress(0.5 + 0.5 * done / total);
    }
    this.loaded = true;
    onProgress && onProgress(1);
    return this;
  }

  setGun(id) {
    if (this.activeGunId === id) return;
    this.activeGunId = id;
    for (const k in this.guns) this.guns[k].pivot.visible = (k === id);
    this.flashT = 0; this.flashGroup.visible = false; this.flashLight.intensity = 0;
  }

  getMuzzleWorld(out = new THREE.Vector3()) {
    const g = this.guns[this.activeGunId];
    if (!g || !g.muzzle) return null;
    this.root.updateMatrixWorld(true);
    return g.muzzle.getWorldPosition(out);
  }

  fire() {
    const g = this.guns[this.activeGunId]; if (!g) return;
    this.flashT = 0.055;
    this.flashGroup.visible = true;
    this.flashStar.material.rotation = Math.random() * Math.PI * 2;
    this.flashGroup.scale.setScalar(0.13 * (0.9 + Math.random() * 0.25));
    this.flashLight.intensity = 5.5;
  }

  _aimBone(bone, restQ, restDirParent, targetDirWorld) {
    const parent = bone.parent; parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(_q); _q.invert(); // parent world -> local
    _v.copy(targetDirWorld).applyQuaternion(_q).normalize(); // desired direction in parent space
    _q2.setFromUnitVectors(restDirParent, _v);
    bone.quaternion.copy(_q2).multiply(restQ);
    bone.updateMatrixWorld(true);
  }

  _solveArm(arm, targetWorld, poleDir) {
    if (!arm) return;
    const upper = arm.upper, fore = arm.fore, hand = arm.hand;
    upper.getWorldPosition(_v); // shoulder
    // 手腕比握把中心略后 5.5cm，让手掌/手指真正包在握把与护木上
    _v2.subVectors(targetWorld, _v); let dist = _v2.length(); if (dist < 0.01) return;
    const dir = _v2.multiplyScalar(1 / dist);
    const wrist = targetWorld.clone().addScaledVector(dir, -0.055);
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
    // 手掌保持与护木/握把贴合的放松姿态（不做夸张扭转）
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

  update(dt, player, weapons, visible = true, alive = true) {
    if (!this.loaded) return;
    this.root.visible = visible && alive;
    if (!this.root.visible) return;
    const ws = weapons;
    this.setGun(ws.activeId);
    if (!this.activeGunId || !this.guns[this.activeGunId]) return;

    const scoped = !!ws.scoped;
    this.gunMount.visible = !scoped;
    this.root.position.set(player.x, player.y, player.z);
    this.root.rotation.y = player.yaw;

    const speed = player.speedNow || 0;
    const move = clamp(speed / 5.2, 0, 1.3);
    const grounded = player.onGround !== false;
    const crouch = clamp(player.crouch || 0, 0, 1);
    const ads = clamp(ws.adsBlend || 0, 0, 1);
    const reload = clamp(ws.reloadAmt || 0, 0, 1);
    const sprint = clamp(ws.sprintDip || 0, 0, 1);
    const equip = ws.equipT === undefined ? 1 : ws.equipT;
    const ph = player.bobPhase || 0;

    // 整体起伏 / 下蹲 / 切枪下沉
    this.inner.position.y = -crouch * 0.16 - Math.max(0, 1 - equip) * 0.03 + (grounded ? Math.abs(Math.sin(ph)) * 0.022 * move : 0);

    // ---- 枪械挂点姿态（腰射 ↔ 肩抵 ADS、后坐力、换弹、冲刺收枪）----
    const hip = _v.set(0.155 + Math.sin(ph) * 0.006 * move, 1.320 + Math.sin(ph * 2) * 0.005 * move, -0.305);
    const adsP = _v2.set(0.100, 1.420, -0.238);
    this.gunMount.position.lerpVectors(hip, adsP, ads);
    if (reload > 0) { const rl = Math.sin(Math.PI * reload); this.gunMount.position.y -= rl * 0.11; this.gunMount.position.x += rl * 0.04; }
    this.gunMount.position.z += (ws.recoil || 0) * 0.030;
    const pitchAim = clamp(player.pitch, -1.2, 1.2);
    const rx = pitchAim + (1 - ads) * 0.02 - reload * 0.38 + sprint * 0.34 + Math.sin(ph * 2) * 0.006 * move;
    const ry = (1 - ads) * -0.045 + sprint * 0.40 + reload * 0.25;
    const rz = sprint * 0.30 + reload * 0.52 + (grounded ? Math.sin(ph) * 0.02 * move : 0);
    this.gunMount.rotation.set(rx, ry, rz, 'YXZ');

    // ---- 步态动画（Walk/Run 驱动腿与躯干；站立/腾空恢复绑定姿态）----
    const moving = grounded && speed > 0.32;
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

    // ---- 双臂 IK 持枪（每帧覆盖动画摆臂）----
    const armNames = ['LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'];
    this._resetBones(armNames);
    this.root.updateMatrixWorld(true);
    this.gunMount.updateMatrixWorld(true);
    const g = this.guns[this.activeGunId];
    if (g.rs && g.ls && this._arm.R && this._arm.L) {
      // 肩部前伸（锁骨前旋），让持枪手更自然并覆盖长枪护木握点
      const prot = 0.60 + ads * 0.08;
      this._rotateShoulder(this._arm.L, -prot);
      this._rotateShoulder(this._arm.R, prot);
      const qRoot = new THREE.Quaternion(); this.root.getWorldQuaternion(qRoot);
      g.rs.getWorldPosition(_v4); const targetR = _v4.clone();
      g.ls.getWorldPosition(_v4); const targetL = _v4.clone();
      const poleR = V3(0.85, -0.60, 0.35).applyQuaternion(qRoot);
      const poleL = V3(-0.85, -0.60, 0.35).applyQuaternion(qRoot);
      this._solveArm(this._arm.R, targetR, poleR);
      this._solveArm(this._arm.L, targetL, poleL);
      if (g.muzzle) { g.muzzle.getWorldPosition(_v4); this.root.worldToLocal(_v4); this.flashGroup.position.copy(_v4); this.flashLight.position.copy(_v4); }
    }

    // 枪口焰衰减
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) { this.flashGroup.visible = false; this.flashLight.intensity = 0; }
      else { this.flashLight.intensity = Math.max(0, this.flashT / 0.055) * 5.5; }
    }
  }
}
