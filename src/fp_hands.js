// ============================================================
// BUILD 52 · 第一人称战术手套（写实握持姿态）
//  · 原士兵 glb 只有 24 根关节、没有手指骨，手是 A-pose 张开的固定网格；
//    这里把原手部顶点沿腕部权重重叠收起，再在左右手骨上挂精细战术手套：
//    - 右手：四指环握握把（近节/中节/远节 + 指节护垫），拇指对扣，掌背 TPU 护甲 + 腕带魔术贴
//    - 左手：托举护木，四指并拢前伸向上包覆，拇指在另一侧压住护木，腕表/魔术贴细节
//  · 全部几何按材质合并（每只手约 6 个 draw call），局部坐标：+Y 腕→指尖，拇指侧 = -Z
// ============================================================
import * as THREE from 'three';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

const Y = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function roundedRect(w, h, r) {
  const hw = w / 2, hh = h / 2, rr = Math.min(r, hw - 0.0008, hh - 0.0008);
  const s = new THREE.Shape();
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh); s.absarc(hw - rr, -hh + rr, rr, -Math.PI / 2, 0);
  s.lineTo(hw, hh - rr); s.absarc(hw - rr, hh - rr, rr, 0, Math.PI / 2);
  s.lineTo(-hw + rr, hh); s.absarc(-hw + rr, hh - rr, rr, Math.PI / 2, Math.PI);
  s.lineTo(-hw, -hh + rr); s.absarc(-hw + rr, -hh + rr, rr, Math.PI, Math.PI * 1.5);
  return s;
}
// 圆角厚板：宽 wZ（沿 Z）、长 hY（沿 Y）、厚 tX（沿 X）
function slabGeo(wZ, hY, tX, rCorner, bevel, cx, cy, cz) {
  const bevelT = Math.min(bevel, tX * 0.42), depth = Math.max(0.001, tX - bevelT * 2);
  const g = new THREE.ExtrudeGeometry(roundedRect(wZ, hY, rCorner), {
    depth, bevelEnabled: true, bevelThickness: bevelT, bevelSize: bevelT, bevelSegments: 2, steps: 1, curveSegments: 6,
  });
  g.translate(0, 0, -depth / 2);
  g.rotateY(Math.PI / 2); // old Z(depth) → X, old X(width) → -Z
  g.translate(cx, cy, cz);
  g.clearGroups();
  return g;
}
function prep(g) { let r = g.index ? g.toNonIndexed() : g; r.deleteAttribute('tangent'); if (!r.attributes.uv) { const n = r.attributes.position.count; r.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); } r.clearGroups(); return r; }

// 胶囊骨节：连接两点 P0→P1
function capsuleGeo(p0, p1, r) {
  const dir = new THREE.Vector3().subVectors(p1, p0); const len = dir.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.002, len - r * 0.85), 4, 12);
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().normalize());
  g.applyQuaternion(q);
  g.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function buildHand(side) {
  const pn = side === 'R' ? 1 : -1; // 掌心法线方向（右手 +X，左手 -X）
  const parts = { fabric: [], leather: [], grip: [], rubber: [], tpu: [], strap: [], accent: [], cuff: [] };
  const push = (k, g) => parts[k].push(prep(g));

  // —— 腕部束口（实心圆润护腕，紧密衔接前臂战术袖，不存在朝向镜头的开口/平切端面） ——
  {
    // 圆润腕根：椭球封口，覆盖腕关节与袖口间的夹角缝隙（贴腕收细，避免 ADS 下挡镜/显大）
    const wristBulb = new THREE.SphereGeometry(0.0355, 22, 16); wristBulb.scale(0.82, 1.06, 0.98); wristBulb.translate(0, -0.020, 0.002); push('cuff', wristBulb);
    // 腕口短筒（两端闭合）
    const cuff = new THREE.CylinderGeometry(0.0325, 0.0362, 0.052, 22, 1, false);
    cuff.scale(0.80, 1, 0.98); cuff.translate(0, -0.001, 0.002); push('cuff', cuff);
    // 两道低轮廓束带（贴合手腕，不再形成粗大亮环）
    const band = new THREE.TorusGeometry(0.0358, 0.0042, 7, 26); band.scale(0.82, 0.98, 1.0); band.rotateX(Math.PI / 2); band.translate(0, -0.033, 0.002); push('strap', band);
    const band2 = new THREE.TorusGeometry(0.0348, 0.0030, 7, 26); band2.scale(0.82, 0.98, 1.0); band2.rotateX(Math.PI / 2); band2.translate(0, -0.021, 0.002); push('strap', band2);
    // 外侧魔术贴搭扣 + 橙色识别小标
    push('strap', slabGeo(0.036, 0.024, 0.006, 0.006, 0.0024, -pn * 0.0288, -0.030, 0.008));
    push('accent', slabGeo(0.016, 0.007, 0.003, 0.002, 0.001, -pn * 0.0320, -0.030, 0.013));
    // 腕口上缘包边
    const rim = new THREE.TorusGeometry(0.0332, 0.0034, 6, 24); rim.scale(0.80, 1, 1.0); rim.rotateX(Math.PI / 2); rim.translate(0, 0.027, 0.002); push('rubber', rim);
  }

  // —— 掌体（圆角梯形板 + 掌垫 + 手背缓冲层 + 指节护甲） ——
  push('leather', slabGeo(0.082, 0.102, 0.036, 0.025, 0.008, 0, 0.063, 0.004));
  // 掌侧防滑握垫
  push('grip', slabGeo(0.060, 0.072, 0.006, 0.014, 0.002, pn * 0.0218, 0.062, 0.004));
  // 掌心大鱼际/小鱼际软垫
  const thenar = new THREE.SphereGeometry(0.021, 14, 10); thenar.scale(0.55, 1.15, 0.95); thenar.translate(pn * 0.012, 0.052, -0.020); push('leather', thenar);
  // 手背缓冲层
  push('fabric', slabGeo(0.070, 0.068, 0.012, 0.018, 0.004, -pn * 0.023, 0.064, 0.004));
  // 手背横向魔术贴束带
  push('strap', slabGeo(0.064, 0.017, 0.006, 0.006, 0.002, -pn * 0.0315, 0.062, 0.004));
  // 四指根指节硬护甲（TPU）
  for (const z of [-0.026, -0.009, 0.008, 0.024]) {
    const kp = new THREE.SphereGeometry(0.0112, 12, 9); kp.scale(0.62, 0.82, 1.0); kp.translate(-pn * 0.0335, 0.103, z + 0.003); push('tpu', kp);
  }
  // 手背护甲上的两道加强筋
  push('tpu', slabGeo(0.056, 0.006, 0.004, 0.0025, 0.001, -pn * 0.037, 0.082, 0.004));
  push('tpu', slabGeo(0.058, 0.005, 0.004, 0.0025, 0.001, -pn * 0.037, 0.073, 0.004));

  // —— 四指 ——
  const fingers = side === 'R'
    ? [{ z: -0.027, r: 0.0088, s: 1.00 }, { z: -0.009, r: 0.0092, s: 1.07 }, { z: 0.009, r: 0.0086, s: 1.01 }, { z: 0.026, r: 0.0076, s: 0.88 }]
    : [{ z: -0.028, r: 0.0086, s: 0.98 }, { z: -0.009, r: 0.0090, s: 1.06 }, { z: 0.010, r: 0.0084, s: 1.00 }, { z: 0.028, r: 0.0075, s: 0.86 }];
  if (side === 'R') {
    // 右手环握：绕握把做 230° 卷握弧线（食指最靠近拇指 -Z）
    const C = V(pn * 0.0205, 0.101, 0);
    const a1 = 1.42, a2 = 1.34, a3 = 1.18, th0 = 2.88;
    for (const f of fingers) {
      const Rg = 0.0192 * f.s;
      const pt = (th) => V(C.x + pn * Rg * Math.cos(th), C.y + Rg * Math.sin(th), f.z);
      const P0 = pt(th0), P1 = pt(th0 - a1), P2 = pt(th0 - a1 - a2), P3 = pt(th0 - a1 - a2 - a3);
      push('leather', capsuleGeo(P0, P1, f.r));
      push('leather', capsuleGeo(P1, P2, f.r * 0.96));
      push('leather', capsuleGeo(P2, P3, f.r * 0.89));
      // 指节加深色防磨垫（手背外侧）
      const j1 = new THREE.SphereGeometry(f.r * 1.04, 10, 8); j1.translate(P1.x - pn * f.r * 0.25, P1.y + f.r * 0.1, f.z); push('grip', j1);
      const j2 = new THREE.SphereGeometry(f.r * 0.98, 10, 8); j2.translate(P2.x + pn * f.r * 0.15, P2.y - f.r * 0.1, f.z); push('grip', j2);
      // 近节指背 TPU 护条
      push('tpu', capsuleGeo(P0.clone().lerp(P1, 0.32).add(V(-pn * f.r * 0.72, 0, 0)), P0.clone().lerp(P1, 0.82).add(V(-pn * f.r * 0.55, 0, 0)), f.r * 0.46));
    }
  } else {
    // 左手托护木：四指并拢前伸 + 末节向上包覆，整体较平缓（C-clamp 支撑手势）
    for (const f of fingers) {
      const P0 = V(pn * 0.002, 0.105, f.z);
      const P1 = P0.clone().add(V(pn * 0.004, 0.034 * f.s, 0));
      const P2 = P1.clone().add(V(pn * 0.014 * f.s, 0.027 * f.s, 0));
      const P3 = P2.clone().add(V(pn * 0.019 * f.s, 0.019 * f.s, 0));
      push('leather', capsuleGeo(P0, P1, f.r));
      push('leather', capsuleGeo(P1, P2, f.r * 0.95));
      push('leather', capsuleGeo(P2, P3, f.r * 0.88));
      // 近节/中节指背加防滑垫
      const j1 = new THREE.SphereGeometry(f.r * 0.95, 10, 8); j1.translate(P1.x - pn * f.r * 0.18, P1.y, P1.z); push('grip', j1);
      push('tpu', capsuleGeo(P0.clone().lerp(P1, 0.25).add(V(-pn * f.r * 0.68, 0, 0)), P0.clone().lerp(P1, 0.82).add(V(-pn * f.r * 0.55, 0, 0)), f.r * 0.42));
    }
  }

  // —— 拇指（从 -Z 侧伸出，对向包握） ——
  if (side === 'R') {
    const T0 = V(pn * 0.006, 0.048, -0.039), T1 = V(pn * 0.023, 0.071, -0.039), T2 = V(pn * 0.043, 0.083, -0.028), T3 = V(pn * 0.052, 0.070, -0.014);
    const tb = new THREE.SphereGeometry(0.0135, 12, 9); tb.scale(0.9, 1.1, 0.85); tb.translate(T0.x, T0.y, T0.z + 0.002); push('leather', tb);
    push('leather', capsuleGeo(T0, T1, 0.0112)); push('leather', capsuleGeo(T1, T2, 0.0102)); push('leather', capsuleGeo(T2, T3, 0.0090));
    push('grip', (() => { const g = new THREE.SphereGeometry(0.0104, 10, 8); g.translate(T2.x, T2.y, T2.z); return g; })());
  } else {
    const T0 = V(pn * 0.004, 0.046, -0.038), T1 = V(pn * 0.014, 0.076, -0.030), T2 = V(pn * 0.026, 0.094, -0.014), T3 = V(pn * 0.030, 0.103, 0.004);
    const tb = new THREE.SphereGeometry(0.013, 12, 9); tb.scale(0.9, 1.1, 0.85); tb.translate(T0.x, T0.y, T0.z + 0.002); push('leather', tb);
    push('leather', capsuleGeo(T0, T1, 0.0110)); push('leather', capsuleGeo(T1, T2, 0.0100)); push('leather', capsuleGeo(T2, T3, 0.0088));
    push('grip', (() => { const g = new THREE.SphereGeometry(0.0102, 10, 8); g.translate(T2.x, T2.y, T2.z); return g; })());
  }

  const mats = {
    fabric: new THREE.MeshStandardMaterial({ color: 0x4c5544, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.78 }),
    cuff: new THREE.MeshStandardMaterial({ color: 0x30362d, roughness: 0.80, metalness: 0.03, envMapIntensity: 0.60 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x3c3c33, roughness: 0.58, metalness: 0.05, envMapIntensity: 0.95 }),
    grip: new THREE.MeshStandardMaterial({ color: 0x2a312d, roughness: 0.70, metalness: 0.05, envMapIntensity: 0.95 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x222624, roughness: 0.60, metalness: 0.05, envMapIntensity: 0.88 }),
    tpu: new THREE.MeshStandardMaterial({ color: 0x2a3234, roughness: 0.44, metalness: 0.24, envMapIntensity: 1.15 }),
    strap: new THREE.MeshStandardMaterial({ color: 0x3e3e32, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.40 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xb85a26, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.75 }),
  };
  const group = new THREE.Group(); group.name = side === 'R' ? 'FPGlove_R' : 'FPGlove_L';
  for (const [k, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const merged = BGU.mergeGeometries(list, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
    mesh.name = `${group.name}_${k}`;
    group.add(mesh);
  }
  return group;
}

export function buildFPGloves() { return { R: buildHand('R'), L: buildHand('L') }; }

// BUILD 55：程序化战术面料贴图（防撕裂斜纹布 + 低饱和橄榄迷彩染整 + 缝线格），无缝平铺，替代原先光滑纯色圆筒
const _sleeveTexCache = {};
function makeSleeveMaps(upper) {
  const key = upper ? 'upper' : 'fore'; if (_sleeveTexCache[key]) return _sleeveTexCache[key];
  const S = 256, cc = document.createElement('canvas'); cc.width = cc.height = S; const cg = cc.getContext('2d');
  const bc = document.createElement('canvas'); bc.width = bc.height = S; const bg = bc.getContext('2d');
  const img = cg.createImageData(S, S), bimg = bg.createImageData(S, S), cd = img.data, bd = bimg.data;
  const T = Math.PI * 2;
  const base = upper ? [74, 82, 64] : [90, 100, 78], dk = upper ? [46, 54, 42] : [58, 67, 52], lt = upper ? [112, 120, 94] : [132, 142, 110];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    // 无缝周期低频斑驳（迷彩/水洗褪色块）
    const n1 = Math.sin(T * (u * 2 + Math.sin(T * v * 2) * 0.18) + 0.7) * Math.cos(T * (v * 3) + 1.3);
    const n2 = Math.sin(T * (u * 5 + v * 2) + 2.1) * Math.sin(T * (v * 4 - u * 3) + 0.4);
    const n3 = Math.sin(T * (u * 9 - v * 6) + 0.2) * Math.cos(T * (v * 8 + u * 4) + 2.4);
    const blot = n1 * 0.55 + n2 * 0.32 + n3 * 0.16;
    const camo = Math.max(0, Math.min(1, (blot + 0.18) * 1.35));
    // 斜纹编织 + 防撕裂格（每 16px 一根加强经/纬线）+ 细纤维噪声
    const tw = Math.sin((x + y) * Math.PI * 0.5) * 0.5 + Math.sin((x - y) * Math.PI * 0.25) * 0.18;
    const grid = (x % 16 === 0 || y % 16 === 0) ? 1 : ((x % 16 === 1 || y % 16 === 1) ? 0.42 : 0);
    const fiber = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; const fn = (fiber - Math.floor(fiber)) - 0.5;
    const i = (y * S + x) * 4;
    for (let c = 0; c < 3; c++) {
      let col = dk[c] + (base[c] - dk[c]) * (0.42 + 0.58 * (1 - camo));
      if (blot > 0.34) col += (lt[c] - col) * Math.min(1, (blot - 0.34) * 2.2); // 磨损浅色
      col += tw * 6.5 + fn * 9 + grid * 10;
      cd[i + c] = Math.max(0, Math.min(255, col));
    }
    cd[i + 3] = 255;
    const bv = 128 + tw * 34 + grid * 46 + fn * 22 + blot * 10;
    bd[i] = bd[i + 1] = bd[i + 2] = Math.max(0, Math.min(255, bv)); bd[i + 3] = 255;
  }
  cg.putImageData(img, 0, 0); bg.putImageData(bimg, 0, 0);
  const rep = upper ? [2.4, 2.6] : [2.6, 3.4];
  const map = new THREE.CanvasTexture(cc), bump = new THREE.CanvasTexture(bc);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; t.needsUpdate = true; }
  map.colorSpace = THREE.SRGBColorSpace;
  const fabric = new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.62 });
  const res = { map, bump, fabric }; _sleeveTexCache[key] = res; return res;
}

// BUILD 52b：贴合前臂骨的写实战术袖。单位为米；+Y 为肘→腕方向，总长 lenM。
// 用 Lathe 做微收口与布料褶皱起伏，叠加腕口束带、护臂板、缝线与橙色识别条。
export function buildFPSleeve(side, lenM, upper = false) {
  const L = Math.max(0.14, lenM + 0.018);
  const start = upper ? -0.085 : -0.075; // 越过关节，盖住上臂/肘部接缝
  const k = upper ? 1.28 : 1.0;         // 上臂围度更大
  const pts = [];
  const add = (y, r) => pts.push(new THREE.Vector2(r * k, y));
  add(start, 0.058); add(start + 0.028, 0.064); add(start + 0.064, 0.062);
  add(0.00, upper ? 0.054 : 0.052); add(0.045, 0.051); add(0.095, upper ? 0.050 : 0.047); add(0.140, upper ? 0.049 : 0.044);
  add(0.185, upper ? 0.047 : 0.041); add(0.225, upper ? 0.045 : 0.038); add(L - 0.036, upper ? 0.041 : 0.0355); add(L - 0.008, upper ? 0.040 : 0.0345);
  const tube = new THREE.LatheGeometry(pts, 32);
  tube.scale(0.92, 1.0, 0.98);
  // 布料自然堆叠褶皱：沿袖长与周向叠加多频径向起伏（肘部/腕口更密），打破光滑圆柱轮廓
  {
    const pa = tube.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const px = pa.getX(i), py = pa.getY(i), pz = pa.getZ(i);
      const th = Math.atan2(pz, px); const r = Math.hypot(px, pz); if (r < 1e-5) continue;
      const wr = 1 + 0.026 * Math.sin(th * 3 + py * 150 + (upper ? 0.6 : 0)) + 0.017 * Math.sin(th * 5 - py * 235 + 1.7) + 0.012 * Math.sin(th * 8 + py * 90 + 0.3);
      const sc = Math.max(0.86, Math.min(1.12, wr));
      pa.setX(i, px * sc); pa.setZ(i, pz * sc);
      pa.setY(i, py + 0.004 * Math.sin(th * 4 + py * 190));
    }
    pa.needsUpdate = true; tube.computeVertexNormals();
  }
  const parts = { fabric: [prep(tube)], rubber: [], strap: [], armor: [], accent: [], seam: [] };
  const push = (k, g) => parts[k].push(prep(g));
  // 袖口/肘口包边圈与收紧束带
  const cuffR = (upper ? 0.040 : 0.0348) * 1.0;
  for (const yy of [L - (upper ? 0.060 : 0.072), L - (upper ? 0.026 : 0.042)]) {
    const ring = new THREE.CylinderGeometry(cuffR, cuffR * 0.988, Math.abs(yy - (L - 0.034)) < 0.024 ? 0.020 : 0.012, 22, 1, true);
    ring.scale(0.92, 1.0, 0.98); ring.translate(0, yy, 0); push('strap', ring);
    const edge = new THREE.TorusGeometry(cuffR * 0.985, 0.0024, 6, 26); edge.scale(0.92, 0.98, 1); edge.rotateX(Math.PI / 2); edge.translate(0, yy + 0.008, 0); push('seam', edge);
  }
  // 袖口魔术贴牌 + 橙色识别标
  push('strap', slabGeo(0.036, 0.024, 0.007, 0.004, 0.0018, cuffR * 0.94, L - (upper ? 0.042 : 0.057), 0.004));
  push('accent', slabGeo(0.016, 0.008, 0.003, 0.002, 0.001, cuffR * 0.98, L - (upper ? 0.042 : 0.057), 0.004));
  // 外侧低轮廓护甲板（纵向分段，带加强筋）
  const armLen = L - 0.060, nSeg = upper ? 2 : 3;
  for (let i = 0; i < nSeg; i++) {
    const cy = 0.040 + (armLen - 0.04) * ((i + 0.5) / nSeg);
    const rBase = (0.052 - (cy - 0.04) * 0.045) * k;
    const wSeg = (upper ? 0.064 : 0.056) - i * 0.004;
    push('armor', slabGeo(wSeg, (armLen / nSeg) * 0.82, 0.008, 0.006, 0.0025, rBase + 0.0005, cy, 0.004));
    push('seam', slabGeo(wSeg * 0.78, 0.0045, 0.003, 0.0015, 0.0008, rBase + 0.0055, cy - 0.016, 0.004));
    push('seam', slabGeo(wSeg * 0.74, 0.0035, 0.003, 0.0015, 0.0008, rBase + 0.0055, cy + 0.018, 0.004));
  }
  // 肘/肩部减震垫（接缝自然）
  const pad = new THREE.SphereGeometry(0.047 * k, 14, 10); pad.scale(1.15, upper ? 0.9 : 0.72, 1.08); pad.translate(-0.008 * k, start + 0.05, 0.004); push('rubber', pad);
  const fm = makeSleeveMaps(upper);
  const mats = {
    fabric: fm.fabric,
    rubber: new THREE.MeshStandardMaterial({ color: 0x151919, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.65 }),
    strap: new THREE.MeshStandardMaterial({ color: 0x454737, roughness: 0.93, metalness: 0.02, envMapIntensity: 0.4 }),
    armor: new THREE.MeshStandardMaterial({ color: 0x1d251f, roughness: 0.82, metalness: 0.06, envMapIntensity: 0.38 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xb85a26, roughness: 0.64, metalness: 0.08, envMapIntensity: 0.7 }),
    seam: new THREE.MeshStandardMaterial({ color: 0x111512, roughness: 0.82, metalness: 0.06, envMapIntensity: 0.35 }),
  };
  const group = new THREE.Group(); group.name = (upper ? 'FPUpperSleeve_' : 'FPSleeve_') + side;
  for (const [k, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const merged = BGU.mergeGeometries(list, false); if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
    mesh.name = `${group.name}_${k}`;
    group.add(mesh);
  }
  return group;
}

// 把 soldier.glb 原本张开的手部网格顶点沿手腕权重重叠收起（退化零面积三角形），
// 腕部束口/手套会完整覆盖该区域；保留前臂袖子及骨骼权重不变。
export function collapseOriginalHands(model) {
  let skinned = null;
  model.traverse(o => { if (o.isSkinnedMesh && !skinned) skinned = o; });
  if (!skinned || !skinned.skeleton) return false;
  const bones = skinned.skeleton.bones;
  const names = bones.map(b => b.name);
  const geo = skinned.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  if (!pos || !si || !sw) return false;
  const comp = (at, i, k) => k === 0 ? at.getX(i) : k === 1 ? at.getY(i) : k === 2 ? at.getZ(i) : at.getW(i);
  for (const bn of ['LeftHand', 'RightHand']) {
    const slot = names.indexOf(bn);
    if (slot < 0) continue;
    let ax = 0, ay = 0, az = 0, an = 0;
    const handW = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let hw = 0;
      for (let k = 0; k < 4; k++) if (comp(si, i, k) === slot) hw += comp(sw, i, k);
      handW[i] = hw;
      if (hw > 0.03 && hw < 0.42) { ax += pos.getX(i); ay += pos.getY(i); az += pos.getZ(i); an++; }
    }
    if (an < 8) {
      for (let i = 0; i < pos.count; i++) if (handW[i] > 0.5) { ax += pos.getX(i); ay += pos.getY(i); az += pos.getZ(i); an++; }
    }
    if (!an) continue;
    const cx = ax / an, cy = ay / an, cz = az / an;
    for (let i = 0; i < pos.count; i++) {
      const hw = handW[i]; if (hw <= 0.005) continue;
      const t = clamp(hw * 4.5, 0.08, 1.0);
      pos.setXYZ(i, pos.getX(i) + (cx - pos.getX(i)) * t, pos.getY(i) + (cy - pos.getY(i)) * t, pos.getZ(i) + (cz - pos.getZ(i)) * t);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return true;
}

// BUILD 52b：直接剔除原迷彩前臂的三角面（不移动顶点、不产生退化面），由自定义战术袖接管前臂外观。
export function stripOriginalForearms(model) {
  let skinned = null;
  model.traverse(o => { if (o.isSkinnedMesh && !skinned) skinned = o; });
  if (!skinned || !skinned.skeleton) return false;
  const bones = skinned.skeleton.bones, names = bones.map(b => b.name);
  const slots = ['LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm'].map(n => names.indexOf(n)).filter(v => v >= 0);
  if (!slots.length) return false;
  const sk = skinned.skeleton;
  const geo = skinned.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  if (!pos || !si || !sw) return false;
  const comp = (at, i, k) => k === 0 ? at.getX(i) : k === 1 ? at.getY(i) : k === 2 ? at.getZ(i) : at.getW(i);
  const fw = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (slots.includes(comp(si, i, k))) w += comp(sw, i, k);
    fw[i] = w;
  }
  const src = geo.index ? geo.index.array : null;
  const triCount = src ? src.length / 3 : pos.count / 3;
  const keep = [];
  for (let t = 0; t < triCount; t++) {
    const a = src ? src[t * 3] : t * 3, b = src ? src[t * 3 + 1] : t * 3 + 1, c = src ? src[t * 3 + 2] : t * 3 + 2;
    const m = (fw[a] + fw[b] + fw[c]) / 3;
    // 整条手臂（上臂+前臂）主导的三角面剔除；肩部混合面保留，交给上臂战术袖上口遮住接缝
    if (m > 0.30) continue;
    keep.push(a, b, c);
  }
  geo.setIndex(keep);
  geo.clearGroups();
  geo.computeBoundingSphere();
  if (typeof window !== 'undefined') window.__stripDebug = { slots, idxBefore: src ? src.length : pos.count, keep: keep.length, fwSum: Array.from(fw).reduce((a, b) => a + b, 0) };
  return true;
}

// ============================================================
// BUILD 59 · 第一人称真实手臂 fp_arms.glb 材质精修
//  · 直接替换原先两段拼接收口的程序化圆柱袖；保留原生战术手套/腕表/袖口结构
//  · 迷彩袖压低亮度与饱和度，叠加程序化平纹织布 Bump（与原褶皱 Normal 叠加），
//    roughness 0.86-0.90 去塑料高光；碳纤护腕/黑色腕带保持低反射
// ============================================================
let _fpWeaveBump = null;
function makeWeaveBumpTex() {
  if (_fpWeaveBump) return _fpWeaveBump;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const warp = Math.sin(x * Math.PI * 0.5) * 0.5 + 0.5, weft = Math.sin(y * Math.PI * 0.5) * 0.5 + 0.5;
    const checker = ((x >> 1) + (y >> 1)) & 1;
    const weave = checker ? warp * 0.72 + weft * 0.28 : weft * 0.72 + warp * 0.28;
    const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
    const v = 100 + (weave - 0.5) * 95 + (Math.abs(grain) - 0.5) * 24;
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, v)); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  _fpWeaveBump = new THREE.CanvasTexture(c);
  _fpWeaveBump.wrapS = _fpWeaveBump.wrapT = THREE.RepeatWrapping;
  _fpWeaveBump.repeat.set(5, 7); _fpWeaveBump.colorSpace = THREE.NoColorSpace;
  _fpWeaveBump.minFilter = THREE.LinearMipmapLinearFilter; _fpWeaveBump.anisotropy = 4;
  return _fpWeaveBump;
}

let _fpCamoTex = null;
function makeFPCamoTex() {
  if (_fpCamoTex) return _fpCamoTex;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  const T = Math.PI * 2;
  const dk = [25, 30, 23], base = [55, 64, 45], lt = [89, 95, 67], kh = [77, 70, 48];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const n1 = Math.sin(T * (u * 2 + Math.sin(T * v * 2) * 0.22) + 0.7) * Math.cos(T * (v * 3) + 1.3);
    const n2 = Math.sin(T * (u * 5 + v * 2) + 2.1) * Math.sin(T * (v * 4 - u * 3) + 0.4);
    const n3 = Math.sin(T * (u * 8 - v * 5) + 0.2) * Math.cos(T * (v * 7 + u * 3) + 2.4);
    const blot = n1 * 0.52 + n2 * 0.32 + n3 * 0.18;
    const tw = Math.sin((x + y) * Math.PI * 0.5) * 0.5 + Math.sin((x - y) * Math.PI * 0.25) * 0.16;
    const grid = (x % 16 === 0 || y % 16 === 0) ? 1 : ((x % 16 === 1 || y % 16 === 1) ? 0.42 : 0);
    const fiber = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; const fn = (fiber - Math.floor(fiber)) - 0.5;
    const i = (y * S + x) * 4;
    for (let k = 0; k < 3; k++) {
      let col;
      if (blot < -0.16) col = dk[k] + (base[k] - dk[k]) * (blot + 0.55);
      else if (blot < 0.24) col = base[k] + (lt[k] - base[k]) * (blot + 0.16) * 0.7;
      else col = kh[k] + (lt[k] - kh[k]) * Math.min(1, (blot - 0.24) * 2.2);
      col += tw * 9 + fn * 10 + grid * 12;
      d[i + k] = Math.max(0, Math.min(255, col));
    }
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.0, 2.2); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; t.needsUpdate = true; _fpCamoTex = t; return t;
}

export function decorateFPArms(root) {
  if (!root) return root;
  const weave = makeWeaveBumpTex();
  const tune = (m) => {
    if (!m) return;
    const n = (m.name || '');
    if (/Sleeve/i.test(n)) {
      // BUILD 60：压低迷彩明度 + 去饱和；同时把原贴图里的浅米色魔术贴/袖标区域一并压成深橄榄灰，
      // 否则贴图浅色块会在 HDR 环境+Bloom 下变成一块发亮的米白板（枪身旁边很抢眼）
      const camo = makeFPCamoTex();
      m.map = camo; m.emissiveMap = camo;
      m.color.setRGB(0.82, 0.84, 0.76);
      m.roughness = 0.87; m.metalness = 0.015; m.envMapIntensity = 0.84;
      m.emissive = new THREE.Color(0x2c3226); m.emissiveIntensity = 0.19;
      m.bumpMap = weave; m.bumpScale = 0.024;
      if (m.normalScale) m.normalScale.set(1.55, 1.55);
      m.userData._sleeveTexDark = true;
    } else if (/Glove_Fabric/i.test(n)) {
      m.color.setRGB(0.74, 0.76, 0.70); m.roughness = 0.87; m.metalness = 0.01; m.envMapIntensity = 0.78;
      m.emissive = new THREE.Color(0x1c211b); m.emissiveIntensity = 0.34;
      m.bumpMap = weave; m.bumpScale = 0.012;
      if (m.normalScale) m.normalScale.set(1.25, 1.25);
    } else if (/Glove_Leather/i.test(n)) {
      m.color.setRGB(0.62, 0.63, 0.58); m.roughness = 0.73; m.metalness = 0.04; m.envMapIntensity = 0.86;
    } else if (/Grip_Rubber/i.test(n)) {
      m.color.setRGB(0.48, 0.49, 0.48); m.roughness = 0.86; m.metalness = 0.01; m.envMapIntensity = 0.36;
      m.bumpMap = weave; m.bumpScale = 0.008;
    } else if (/Carbon/i.test(n)) {
      // 黑色碳纤护腕 + 袖口黑腕带压暗，仅留很克制的织纹反光
      m.color.setRGB(0.42, 0.45, 0.47); m.roughness = 0.56; m.metalness = 0.30; m.envMapIntensity = 0.78;
    } else if (/Gunmetal/i.test(n)) {
      m.color.setRGB(0.78, 0.80, 0.82); m.roughness = 0.44; m.metalness = 0.86; m.envMapIntensity = 1.05;
    } else if (/Watch_Dial/i.test(n)) {
      // BUILD 60：腕表表盘大幅压暗——原版亮米色表盘+琥珀自发光在近景/Bloom 下会变成过曝米白板，抢画面
      m.color.setRGB(0.13, 0.115, 0.095);
      m.emissive = new THREE.Color(0x7a4a18); m.emissiveIntensity = 0.10;
      m.roughness = 0.48; m.metalness = 0.30; m.envMapIntensity = 0.40;
    } else {
      m.roughness = Math.max(0.6, m.roughness ?? 0.8); m.envMapIntensity = 0.55;
    }
    m.needsUpdate = true;
  };
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) tune(m);
  });
  return root;
}
