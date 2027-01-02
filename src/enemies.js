// ============================================================
//  敌人系统：4 种外部写实 GLB 敌人 + 程序化动作 + 流场寻路 + 波次
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

// 地面敌人与玩家的最大可交战高度差（脚底差值）
const MELEE_VERTICAL_REACH = 1.8;
const RANGED_VERTICAL_REACH = 4.0;

export const ENEMY_TYPES = {
  // 行尸：最基础的感染者，蹒跚逼近后挥爪
  walker: {
    file: 'enemy_zombie.glb', cn: '行尸', hp: 68, speed: 2.55, radius: 0.38, height: 1.78, headY: 1.5, headR: 0.26,
    melee: true, attack: 'slash', range: 2.25, cd: 1.35, dmg: 7, windup: 0.34, lunge: 0.7, xp: 12, floatY: 0, tracerColor: 0xff4030, slashColor: 0xff3a28, slashScale: 0.92, variant: { tint: 0xb7ab98 },
  },
  // 疾行者：奔跑姿态的快速感染者，血薄速度快
  runner: {
    file: 'enemy_zombie.glb', cn: '疾行者', hp: 52, speed: 4.2, radius: 0.36, height: 1.78, headY: 1.5, headR: 0.25,
    melee: true, attack: 'slash', range: 2.3, cd: 1.05, dmg: 7, windup: 0.22, lunge: 1.35, xp: 14, floatY: 0, tracerColor: 0xff5522, slashColor: 0xff5522, slashScale: 0.95, turn: 9, runAnim: true,
    variant: { tint: 0xecb8a8, eye: 0xff3018 },
  },
  // 防化行尸：防化服感染者，血厚、近战重击
  hazmat: {
    file: 'enemy_hazmat.glb', cn: '防化行尸', hp: 130, speed: 2.95, radius: 0.4, height: 1.8, headY: 1.52, headR: 0.26,
    melee: true, attack: 'slash', range: 2.35, cd: 1.15, dmg: 11, windup: 0.3, lunge: 0.9, xp: 22, floatY: 0, tracerColor: 0x9bff4a, slashColor: 0xb6ff3a, slashScale: 1.0,
    variant: { tint: 0xd8e2b8, eye: 0x9bff4a, halo: 0x9bff4a, haloY: 1.5, haloSize: 1.0, haloOp: 0.2 },
  },
  // 喷吐者：防化服变异体，远程喷吐腐蚀酸液
  spitter: {
    file: 'enemy_hazmat.glb', cn: '喷吐者', hp: 86, speed: 2.75, radius: 0.4, height: 1.8, headY: 1.52, headR: 0.26,
    ranged: true, attack: 'plasma', range: 22, prefMin: 8.5, prefMax: 15.5, burst: 2, burstGap: 0.28, windup: 0.68, cd: 2.9, dmg: 4.5, spread: 0.06,
    xp: 18, floatY: 0, tracerColor: 0x9bff4a, turn: 5.2,
    variant: { tint: 0xc4d6a8, eye: 0xaaff3a, halo: 0x9bff4a, haloY: 1.62, haloSize: 1.1, haloOp: 0.28 },
  },
  // 焚化者：重装喷射兵变异体，远程蓄力灼烧弹（红色预警线）
  panzer: {
    file: 'enemy_panzer.glb', cn: '焚化者', hp: 98, speed: 2.55, radius: 0.44, height: 2.05, headY: 1.78, headR: 0.27,
    ranged: true, attack: 'sniper', laser: true, range: 54, prefMin: 16, prefMax: 32, burst: 1, burstGap: 0.2, windup: 1.55, cd: 4.0, dmg: 18, spread: 0.006,
    xp: 28, floatY: 0, tracerColor: 0xff6a2a, turn: 4.2, faceFix: false,
    variant: { eye: 0xff7a2a, halo: 0xff6a2a, haloY: 1.45, haloSize: 1.05, haloOp: 0.24 },
  },
  // 智械哨兵：BUILD 50 新增敌方战斗型智械（猎犬型双足战斗机器人），中距离三连射能量步枪
  sentinel: {
    file: 'enemy_panzer.glb', cn: '智械哨兵', hp: 118, speed: 3.15, radius: 0.43, height: 1.94, headY: 1.73, headR: 0.24,
    ranged: true, attack: 'plasma', range: 32, prefMin: 10, prefMax: 21, burst: 3, burstGap: 0.13, windup: 0.56, cd: 2.35, dmg: 4.2, spread: 0.035,
    xp: 26, floatY: 0, tracerColor: 0xc98a52, turn: 5.8, faceFix: false,
    variant: { eye: 0xc47a38, halo: 0x9a4e28, haloY: 1.62, haloSize: 0.95, haloOp: 0.06 },
  },
  // 暴君（Boss）：重装变异体，远距离连续喷射灼热弹幕
  brute: {
    file: 'enemy_brute.glb', cn: '暴君', hp: 480, speed: 2.05, radius: 0.75, height: 2.3, headY: 2.02, headR: 0.31,
    ranged: true, attack: 'minigun', range: 28, prefMin: 7, prefMax: 19, burst: 5, burstGap: 0.15, windup: 1.0, cd: 3.1, dmg: 4.5, spread: 0.07,
    xp: 90, floatY: 0, boss: true, shield: 0.35, tracerColor: 0xff7a2a, faceFix: false,
    variant: { eye: 0xffb030, halo: 0xff6a20, haloY: 1.7, haloSize: 1.6, haloOp: 0.26 },
  },
  // BUILD 68.5 占位精英/Boss（复用现有 brunte 机械体做体型/颜色/血量梯度；BUILD 69 才做正式模型）
  elite_gatekeeper: {
    file: 'enemy_brute.glb', cn: '精英守门员 [占位]', hp: 1180, speed: 1.62, radius: 0.72, height: 3.05, headY: 2.72, headR: 0.44,
    melee: true, attack: 'slash', range: 2.95, cd: 1.45, dmg: 22, windup: 0.46, lunge: 0.95, xp: 160, floatY: 0,
    boss: true, shield: 0.18, slashColor: 0xffb03a, slashScale: 1.6, tracerColor: 0xffb03a, placeholder: true, detectRange: 30,
    variant: { eye: 0xffd27a, halo: 0xff8a2a, haloY: 2.45, haloSize: 2.0, haloOp: 0.32 },
  },
  vigna: {
    file: 'enemy_brute.glb', cn: '断闸骑将 · 维格纳 [占位]', hp: 3600, speed: 1.75, radius: 1.15, height: 4.35, headY: 3.9, headR: 0.62,
    melee: true, attack: 'slash', range: 3.7, cd: 1.5, dmg: 30, windup: 0.5, lunge: 1.0, xp: 650, floatY: 0,
    boss: true, shield: 0.15, charge: true, chargeRange: 25, chargeSpeed: 13.5, chargeDmg: 34, chargeWindup: 0.62, chargeDuration: 0.95, chargeCooldown: 6.2,
    slashColor: 0xff5a3a, slashScale: 2.0, tracerColor: 0xff6a3a, placeholder: true, detectRange: 34,
    variant: { eye: 0xffe08a, halo: 0xff5a30, haloY: 3.7, haloSize: 2.8, haloOp: 0.32 },
  },
  // 幽灵无人机：只保留模型给玩家浮游炮复用，不参与敌人刷新（天上不再有敌人）
  wraith: {
    file: 'enemy_wraith.glb', cn: '幽灵无人机', hp: 75, speed: 5.2, radius: 0.7, height: 0.9, headY: 0, headR: 0.45, flying: true, faceFix: false, supportOnly: true,
    ranged: true, attack: 'plasma', range: 30, prefMin: 9, prefMax: 19, burst: 2, burstGap: 0.22, windup: 0.5, cd: 2.3, dmg: 6, spread: 0.045,
    xp: 18, floatY: 3.0, tracerColor: 0x46e6ff,
  },
};

// ---------- 碰撞/射线工具 ----------
// 平面内圆与碰撞体（AABB / OBB / Circle）的精确重叠检测（玩家胶囊脚底支撑与阻挡共用）
export function colliderOverlapCircle(c, x, z, r) {
  if (c.type === 'circle') {
    const dx = x - c.cx, dz = z - c.cz, rr = r + c.r;
    return dx * dx + dz * dz <= rr * rr;
  }
  if (c.type === 'obb') {
    const dx = x - c.cx, dz = z - c.cz;
    const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
    const qx = Math.abs(lx) - c.hx, qz = Math.abs(lz) - c.hz;
    if (qx <= 0 && qz <= 0) return true;
    const ox = qx > 0 ? qx : 0, oz = qz > 0 ? qz : 0;
    return ox * ox + oz * oz <= r * r;
  }
  const qx = Math.max(c.x0 - x, 0, x - c.x1), qz = Math.max(c.z0 - z, 0, z - c.z1);
  return qx * qx + qz * qz <= r * r;
}
export function raycastWorld(cols, ox, oy, oz, dx, dy, dz, maxDist) {
  let best = maxDist;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.type === 'circle') {
      // 圆柱：XZ 圆 + Y 区间
      let tmin = 0, tmax = best, ok = true;
      const A = dx * dx + dz * dz;
      if (A < 1e-10) {
        const cx = ox - c.cx, cz = oz - c.cz;
        if (cx * cx + cz * cz > c.r * c.r) ok = false;
      } else {
        const rx = ox - c.cx, rz = oz - c.cz;
        const B = rx * dx + rz * dz, C = rx * rx + rz * rz - c.r * c.r;
        const disc = B * B - A * C;
        if (disc < 0) ok = false;
        else {
          const sq = Math.sqrt(disc);
          let t1 = (-B - sq) / A, t2 = (-B + sq) / A;
          tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
          if (tmin > tmax) ok = false;
        }
      }
      if (!ok) continue;
      if (Math.abs(dy) < 1e-8) { if (oy < c.y0 || oy > c.y1) continue; }
      else {
        let t1 = (c.y0 - oy) / dy, t2 = (c.y1 - oy) / dy;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmin > 0.0001 && tmin < best) best = tmin;
      continue;
    }
    // 将射线变换到有向盒局部空间（AABB 即旋转为 0 的 OBB）
    if (c.type === 'obb3') {
      const rx = ox - c.cx, ry0 = oy - c.cy, rz = oz - c.cz;
      const lpx = rx * c.ux + ry0 * c.uy + rz * c.uz, lpy = rx * c.vx + ry0 * c.vy + rz * c.vz, lpz = rx * c.wx + ry0 * c.wy + rz * c.wz;
      const ldx = dx * c.ux + dy * c.uy + dz * c.uz, ldy = dx * c.vx + dy * c.vy + dz * c.vz, ldz = dx * c.wx + dy * c.wy + dz * c.wz;
      let tmin = 0, tmax = best, ok = true, axis = 0, face = 0;
      const slab = (p, d, h, ax) => {
        if (Math.abs(d) < 1e-8) return !(p < -h || p > h);
        let t1 = (-h - p) / d, t2 = (h - p) / d, f = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; f = 1; }
        if (t1 > tmin) { tmin = t1; axis = ax; face = f; }
        if (t2 < tmax) tmax = t2;
        return tmin <= tmax;
      };
      if (!slab(lpx, ldx, c.hx, 1) || !slab(lpy, ldy, c.hy, 2) || !slab(lpz, ldz, c.hz, 3)) continue;
      if (tmin > 0.0001 && tmin < best) best = tmin;
      continue;
    }
    let px = ox, py = oy, pz = oz, ddx = dx, ddz = dz;
    let hx, hz, x0, x1, z0, z1;
    if (c.type === 'obb') {
      const rx = ox - c.cx, rz = oz - c.cz;
      px = rx * c.cos - rz * c.sin; pz = rx * c.sin + rz * c.cos;
      ddx = dx * c.cos - dz * c.sin; ddz = dx * c.sin + dz * c.cos;
      hx = c.hx; hz = c.hz; x0 = -hx; x1 = hx; z0 = -hz; z1 = hz;
    } else {
      x0 = c.x0; x1 = c.x1; z0 = c.z0; z1 = c.z1;
    }
    let tmin = 0, tmax = best, ok = true;
    if (Math.abs(ddx) < 1e-8) { if (px < x0 || px > x1) ok = false; }
    else { let t1 = (x0 - px) / ddx, t2 = (x1 - px) / ddx; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (Math.abs(dy) < 1e-8) { if (py < c.y0 || py > c.y1) ok = false; }
    else { let t1 = (c.y0 - py) / dy, t2 = (c.y1 - py) / dy; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (Math.abs(ddz) < 1e-8) { if (pz < z0 || pz > z1) ok = false; }
    else { let t1 = (z0 - pz) / ddz, t2 = (z1 - pz) / ddz; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (tmin > 0.0001 && tmin < best) best = tmin;
  }
  return best;
}

// BUILD 67：带真实命中面法线的世界射线（弹孔/受击贴花统一用真实法线正交贴合，不再用子弹反方向近似）
export function raycastWorldHit(cols, ox, oy, oz, dx, dy, dz, maxDist, out) {
  let best = maxDist, bestNx = 0, bestNy = 0, bestNz = 0, bestKind = null, bestIdx = -1;
  const chk = (t, nx, ny, nz) => {
    if (t > 0.0001 && t < best) { best = t; bestNx = nx; bestNy = ny; bestNz = nz; }
  };
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.raySkip) continue; // BUILD 67：已有细分代理的几何跳过粗盒，避免幻影立面抢命中
    if (c.type === 'circle') {
      let tmin = 0, tmax = best, ok = true, nx = 0, nz = 0;
      const A = dx * dx + dz * dz;
      if (A < 1e-10) { const cx = ox - c.cx, cz = oz - c.cz; if (cx * cx + cz * cz > c.r * c.r) ok = false; }
      else {
        const rx = ox - c.cx, rz = oz - c.cz, B = rx * dx + rz * dz, C = rx * rx + rz * rz - c.r * c.r;
        const disc = B * B - A * C;
        if (disc < 0) ok = false;
        else { const sq = Math.sqrt(disc); const t1 = (-B - sq) / A, t2 = (-B + sq) / A; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
      }
      if (!ok) continue;
      let yt = null;
      if (Math.abs(dy) < 1e-8) { if (oy < c.y0 || oy > c.y1) continue; }
      else { let t1 = (c.y0 - oy) / dy, t2 = (c.y1 - oy) / dy; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) { tmin = t1; yt = 'y'; } else if (tmin === 0) { tmin = t1; } tmax = Math.min(tmax, t2); if (tmin > tmax) continue; }
      if (tmin > 0.0001 && tmin < best) {
        best = tmin; bestKind = 'circle'; bestIdx = i;
        if (yt) { bestNx = 0; bestNy = dy > 0 ? -1 : 1; bestNz = 0; }
        else { const hx2 = ox + dx * tmin - c.cx, hz2 = oz + dz * tmin - c.cz; const l = Math.hypot(hx2, hz2) || 1; bestNx = hx2 / l; bestNy = 0; bestNz = hz2 / l; }
      }
      continue;
    }
    if (c.type === 'obb3') {
      const rx = ox - c.cx, ry0 = oy - c.cy, rz = oz - c.cz;
      const lpx = rx * c.ux + ry0 * c.uy + rz * c.uz, lpy = rx * c.vx + ry0 * c.vy + rz * c.vz, lpz = rx * c.wx + ry0 * c.wy + rz * c.wz;
      const ldx = dx * c.ux + dy * c.uy + dz * c.uz, ldy = dx * c.vx + dy * c.vy + dz * c.vz, ldz = dx * c.wx + dy * c.wy + dz * c.wz;
      let tmin = 0, tmax = best, axis = 0, face = 0, ok = true;
      const slab = (p, d, h, ax) => {
        if (Math.abs(d) < 1e-8) return !(p < -h || p > h);
        let t1 = (-h - p) / d, t2 = (h - p) / d, f = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; f = 1; }
        if (t1 > tmin) { tmin = t1; axis = ax; face = f; }
        if (t2 < tmax) tmax = t2;
        return tmin <= tmax;
      };
      if (!slab(lpx, ldx, c.hx, 1) || !slab(lpy, ldy, c.hy, 2) || !slab(lpz, ldz, c.hz, 3)) ok = false;
      if (ok && tmin > 0.0001 && tmin < best) {
        let nx = 0, ny = 0, nz = 0;
        if (axis === 1) { nx = c.ux * face; ny = c.uy * face; nz = c.uz * face; }
        else if (axis === 2) { nx = c.vx * face; ny = c.vy * face; nz = c.vz * face; }
        else { nx = c.wx * face; ny = c.wy * face; nz = c.wz * face; }
        if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; }
        best = tmin; bestNx = nx; bestNy = ny; bestNz = nz; bestKind = 'obb3'; bestIdx = i;
      }
      continue;
    }
    let px = ox, py = oy, pz = oz, ddx = dx, ddz = dz;
    let hx, hz, x0, x1, z0, z1, cs = 1, sn = 0, ocx = 0, ocz = 0;
    if (c.type === 'obb') {
      const rx = ox - c.cx, rz = oz - c.cz;
      px = rx * c.cos - rz * c.sin; pz = rx * c.sin + rz * c.cos;
      ddx = dx * c.cos - dz * c.sin; ddz = dx * c.sin + dz * c.cos;
      hx = c.hx; hz = c.hz; x0 = -hx; x1 = hx; z0 = -hz; z1 = hz; cs = c.cos; sn = c.sin; ocx = c.cx; ocz = c.cz;
    } else { x0 = c.x0; x1 = c.x1; z0 = c.z0; z1 = c.z1; }
    let tmin = 0, tmax = best, ok = true; let axis = 0, face = 0;
    if (Math.abs(ddx) < 1e-8) { if (px < x0 || px > x1) ok = false; }
    else { let t1 = (x0 - px) / ddx, t2 = (x1 - px) / ddx; let f = -1; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; f = 1; } if (t1 > tmin) { tmin = t1; axis = 1; face = f; } tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (Math.abs(dy) < 1e-8) { if (py < c.y0 || py > c.y1) ok = false; }
    else { let t1 = (c.y0 - py) / dy, t2 = (c.y1 - py) / dy; let f = -1; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; f = 1; } if (t1 > tmin) { tmin = t1; axis = 2; face = f; } tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (Math.abs(ddz) < 1e-8) { if (pz < z0 || pz > z1) ok = false; }
    else { let t1 = (z0 - pz) / ddz, t2 = (z1 - pz) / ddz; let f = -1; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; f = 1; } if (t1 > tmin) { tmin = t1; axis = 3; face = f; } tmax = Math.min(tmax, t2); if (tmin > tmax) ok = false; }
    if (!ok) continue;
    if (tmin > 0.0001 && tmin < best) {
      let nx = 0, ny = 0, nz = 0;
      if (axis === 1) { nx = face; } else if (axis === 2) { ny = face; } else if (axis === 3) { nz = face; }
      if (c.type === 'obb') { const lx = nx, lz = nz; nx = lx * c.cos + lz * c.sin; nz = -lx * c.sin + lz * c.cos; }
      // 保证法线始终朝向射线来源一侧
      if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; }
      best = tmin; bestNx = nx; bestNy = ny; bestNz = nz; bestKind = c.type; bestIdx = i;
    }
  }
  if (out) { out.nx = bestNx; out.ny = bestNy; out.nz = bestNz; out.kind = bestKind; out.idx = bestIdx; }
  return best;
}
export function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const ocx = ox - cx, ocy = oy - cy, ocz = oz - cz;
  const b = ocx * dx + ocy * dy + ocz * dz;
  const c = ocx * ocx + ocy * ocy + ocz * ocz - r * r;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  let t = -b - s;
  if (t < 0) t = -b + s;
  return t >= 0 ? t : -1;
}
function normAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

// ---------- 流场寻路（1.25m 网格 BFS） ----------
export class FlowField {
  constructor(colliders, min, max, cell = 1.25) {
    this.min = min; this.max = max; this.cell = cell;
    this.n = Math.ceil((max - min) / cell);
    const n2 = this.n * this.n;
    this.blocked = new Uint8Array(n2);
    this.dist = new Int32Array(n2).fill(-1);
    this.queue = new Int32Array(n2);
    // 标记阻挡格
    for (const c of colliders) {
      if (!(c.y1 > 0.45 && c.y0 < 1.5)) continue;
      const i0 = Math.max(0, Math.floor((c.x0 - min) / cell - 0.3)), i1 = Math.min(this.n - 1, Math.floor((c.x1 - min) / cell + 0.3));
      const j0 = Math.max(0, Math.floor((c.z0 - min) / cell - 0.3)), j1 = Math.min(this.n - 1, Math.floor((c.z1 - min) / cell + 0.3));
      const pad = 0.15;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const gx0 = min + i * cell + 0.2, gx1 = gx0 + cell - 0.4, gz0 = min + j * cell + 0.2, gz1 = gz0 + cell - 0.4;
        const ccx = (gx0 + gx1) / 2, ccz = (gz0 + gz1) / 2, chx = (gx1 - gx0) / 2, chz = (gz1 - gz0) / 2;
        let hit = false;
        if (c.type === 'circle') {
          const qx = Math.max(gx0 - c.cx, 0, c.cx - gx1), qz = Math.max(gz0 - c.cz, 0, c.cz - gz1);
          const rr = c.r + pad; hit = qx * qx + qz * qz <= rr * rr;
        } else if (c.type === 'obb') {
          // 2D SAT：格子 AABB 与旋转盒
          const ux = c.cos, uz = -c.sin, vx = c.sin, vz = c.cos;
          const dx = c.cx - ccx, dz = c.cz - ccz;
          const axPad = pad;
          const sepX = Math.abs(dx) > chx + Math.abs(ux) * c.hx + Math.abs(vx) * c.hz + axPad;
          const sepZ = Math.abs(dz) > chz + Math.abs(uz) * c.hx + Math.abs(vz) * c.hz + axPad;
          const du = Math.abs(dx * ux + dz * uz) - (c.hx + chx * Math.abs(ux) + chz * Math.abs(uz) + axPad);
          const dv = Math.abs(dx * vx + dz * vz) - (c.hz + chx * Math.abs(vx) + chz * Math.abs(vz) + axPad);
          hit = !sepX && !sepZ && du <= 0 && dv <= 0;
        } else {
          hit = gx1 > c.x0 - pad && gx0 < c.x1 + pad && gz1 > c.z0 - pad && gz0 < c.z1 + pad;
        }
        if (hit) this.blocked[j * this.n + i] = 1;
      }
    }
    // 边界外圈全部阻挡
    for (let k = 0; k < this.n; k++) { this.blocked[k] = 1; this.blocked[(this.n - 1) * this.n + k] = 1; this.blocked[k * this.n] = 1; this.blocked[k * this.n + this.n - 1] = 1; }
  }
  idxOf(x, z) {
    const i = Math.floor((x - this.min) / this.cell), j = Math.floor((z - this.min) / this.cell);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
    return j * this.n + i;
  }
  isBlocked(x, z) { const k = this.idxOf(x, z); return k < 0 || !!this.blocked[k]; }
  nearestFree(i, j) {
    if (!this.blocked[j * this.n + i]) return j * this.n + i;
    for (let r = 1; r <= 5; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const ni = i + di, nj = j + dj; if (ni < 1 || nj < 1 || ni >= this.n - 1 || nj >= this.n - 1) continue;
        if (!this.blocked[nj * this.n + ni]) return nj * this.n + ni;
      }
    }
    return -1;
  }
  rebuild(tx, tz) {
    const n = this.n; this.dist.fill(-1);
    let i = Math.floor((tx - this.min) / this.cell), j = Math.floor((tz - this.min) / this.cell);
    i = Math.max(1, Math.min(n - 2, i)); j = Math.max(1, Math.min(n - 2, j));
    let start = this.nearestFree(i, j); if (start < 0) return;
    const q = this.queue; let head = 0, tail = 0; q[tail++] = start; this.dist[start] = 0;
    while (head < tail) {
      const cur = q[head++]; const ci = cur % n, cj = (cur / n) | 0; const nd = this.dist[cur] + 1;
      if (ci > 1) { const k = cur - 1; if (!this.blocked[k] && this.dist[k] < 0) { this.dist[k] = nd; q[tail++] = k; } }
      if (ci < n - 2) { const k = cur + 1; if (!this.blocked[k] && this.dist[k] < 0) { this.dist[k] = nd; q[tail++] = k; } }
      if (cj > 1) { const k = cur - n; if (!this.blocked[k] && this.dist[k] < 0) { this.dist[k] = nd; q[tail++] = k; } }
      if (cj < n - 2) { const k = cur + n; if (!this.blocked[k] && this.dist[k] < 0) { this.dist[k] = nd; q[tail++] = k; } }
    }
  }
  // 返回从 (x,z) 走向目标的单位方向 {x,z}；不可达返回 null
  dirAt(x, z) {
    let i = Math.floor((x - this.min) / this.cell), j = Math.floor((z - this.min) / this.cell);
    const n = this.n; if (i < 0 || j < 0 || i >= n || j >= n) return null;
    let cur = j * n + i;
    if (this.blocked[cur] || this.dist[cur] < 0) { const k = this.nearestFree(i, j); if (k < 0 || this.dist[k] < 0) return null; cur = k; i = k % n; j = (k / n) | 0; }
    const d0 = this.dist[cur]; if (d0 <= 0) return null;
    let best = d0, bi = i, bj = j;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
      const k = nj * n + ni; if (this.blocked[k]) continue; const d = this.dist[k]; if (d < 0) continue;
      if (di && dj && (this.blocked[j * n + ni] || this.blocked[nj * n + i])) continue; // 禁止穿角
      if (d < best) { best = d; bi = ni; bj = nj; }
    }
    if (bi === i && bj === j) return null;
    const tx = this.min + (bi + 0.5) * this.cell, tz = this.min + (bj + 0.5) * this.cell;
    const vx = tx - x, vz = tz - z, l = Math.hypot(vx, vz) || 1;
    return { x: vx / l, z: vz / l };
  }
}


let _grimeCache = null;
function grimeTex(kind) {
  if (_grimeCache && _grimeCache[kind]) return _grimeCache[kind];
  if (!_grimeCache) _grimeCache = {};
  if (kind === 'mech') {
    // 工业机器人装甲：漆面斑驳 + 掉漆锈蚀 + 划痕油污 + 面板接缝 + 铆钉
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    let sd = 5153; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    g.fillStyle = '#dad8d1'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${0.04 + R() * 0.06})` : `rgba(40,36,30,${0.04 + R() * 0.08})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 22, 1); }
    for (let i = 0; i < 30; i++) { const x = R() * 256, y = R() * 256, r = 4 + R() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, r); const rust = R() < 0.45; gr.addColorStop(0, rust ? 'rgba(116,56,30,0.62)' : 'rgba(44,42,38,0.55)'); gr.addColorStop(0.7, rust ? 'rgba(88,48,30,0.32)' : 'rgba(50,48,44,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(244,240,228,${0.18 + R() * 0.30})`; g.lineWidth = 0.6 + R() * 0.9; g.beginPath(); const x = R() * 256, y = R() * 256; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 48, y + (R() - 0.5) * 18); g.stroke(); }
    for (let i = 0; i < 20; i++) { const x = R() * 256, y = R() * 256; const gr = g.createLinearGradient(x, y, x, y + 24 + R() * 44); gr.addColorStop(0, 'rgba(24,20,16,0.45)'); gr.addColorStop(1, 'rgba(24,20,16,0)'); g.fillStyle = gr; g.fillRect(x, y, 1.4 + R() * 2.4, 24 + R() * 44); }
    g.strokeStyle = 'rgba(28,26,22,0.48)'; g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 64 + i * 64); g.lineTo(256, 64 + i * 64); g.stroke(); }
    g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
    for (const [rx, ry] of [[14, 14], [242, 14], [14, 242], [242, 242], [64, 64], [192, 64], [64, 192], [192, 192], [116, 52], [140, 52], [116, 204], [140, 204]]) { g.fillStyle = 'rgba(24,22,18,0.6)'; g.beginPath(); g.arc(rx, ry, 2.8, 0, 7); g.fill(); g.fillStyle = 'rgba(248,242,230,0.55)'; g.beginPath(); g.arc(rx - 0.8, ry - 0.8, 1.1, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; _grimeCache[kind] = t; return t;
  }
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  let sd = kind === 'armor' ? 9127 : (kind === 'skin' ? 4421 : 7331);
  const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  g.fillStyle = kind === 'skin' ? '#d9d2c6' : '#cfcfc8'; g.fillRect(0, 0, 64, 64);
  if (kind === 'armor') { // 迷彩/掉漆色块
    for (let i = 0; i < 26; i++) { const x = R() * 64, y = R() * 64, r = 4 + R() * 10; g.fillStyle = R() < 0.5 ? 'rgba(52,58,46,0.55)' : 'rgba(120,112,86,0.5)'; g.beginPath(); g.ellipse(x, y, r, r * (0.5 + R() * 0.6), R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(30,28,24,' + (0.25 + R() * 0.35) + ')'; g.fillRect(R() * 64, R() * 64, 1 + R() * 2, 1 + R() * 4); }
  } else if (kind === 'skin') { // 尸斑/血污/污垢
    for (let i = 0; i < 22; i++) { const x = R() * 64, y = R() * 64, r = 3 + R() * 8; g.fillStyle = R() < 0.45 ? 'rgba(120,60,48,0.45)' : 'rgba(86,96,70,0.5)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(90,40,34,0.5)'; g.lineWidth = 1; g.beginPath(); const x = R() * 64, y = R() * 64; g.moveTo(x, y); g.lineTo(x + R() * 8 - 4, y + R() * 10); g.stroke(); }
  } else { // 布料褶皱与污渍
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(40,40,36,' + (0.18 + R() * 0.25) + ')'; g.lineWidth = 1 + R(); const x = R() * 64, y = R() * 64; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 16 - 8, y + R() * 16 - 8); g.stroke(); }
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(70,60,45,0.4)'; g.beginPath(); g.arc(R() * 64, R() * 64, 2 + R() * 6, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; _grimeCache[kind] = t; return t;
}
let _hzMat = null;
function hazardMat() {
  if (_hzMat) return _hzMat;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#d9a418'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#17140f';
  for (let i = -64; i < 128; i += 24) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 12, 64); g.lineTo(i + 76, 0); g.lineTo(i + 64, 0); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _hzMat = new THREE.MeshStandardMaterial({ map: t, color: 0x9c9484, roughness: 0.68, metalness: 0.3, emissive: 0x1a1408, emissiveIntensity: 0.3, fog: false });
  return _hzMat;
}
// ---------- 敌人系统 ----------
const _outlineGeoCache = new WeakMap();

export class EnemySystem {
  constructor(scene, world, opts = {}) {
    this.scene = scene; this.world = world; this.cols = world.colliders;
    this.isMobile = !!opts.isMobile;
    this.skinOk = opts.skinOk !== false;
    this.protos = {};
    this.enemies = []; this.dying = []; this.drops = [];
    this.flowMin = world.flowMin ?? -104; this.flowMax = world.flowMax ?? 104;
    this.bounds = world.playBounds || { minX: -101, maxX: 101, minZ: -101, maxZ: 101 };
    this.safeZones = (world.meta && world.meta.safeZones) ? world.meta.safeZones.slice() : (world.safeZone ? [world.safeZone] : []);
    this.useEmberDrops = false;
    this.flow = new FlowField(world.colliders, this.flowMin, this.flowMax, 1.25);
    this.flowTimer = 0; this.time = 0;
    this.onPlayerHit = null; this.onKill = null; this.onDrop = null;
    this.slowFactors = new Map(); // 供时缓影响敌人 dt
    // 共享资源
    this.tracerGeo = new THREE.BufferGeometry();
    this.tracerGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    this.tracers = [];
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.LineBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const line = new THREE.Line(this.tracerGeo.clone(), mat); line.frustumCulled = false; line.visible = false; scene.add(line);
      this.tracers.push({ line, t: 0 });
    }
    this.tracerIdx = 0;
    this.barBgMat = new THREE.MeshBasicMaterial({ color: 0x0b0e14, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    this.barFillMat = new THREE.MeshBasicMaterial({ color: 0xff5533, depthWrite: false, side: THREE.DoubleSide });
    this.barBossMat = new THREE.MeshBasicMaterial({ color: 0xffb020, depthWrite: false, side: THREE.DoubleSide });
    this.barBgGeo = new THREE.PlaneGeometry(0.92, 0.1); this.barFillGeo = new THREE.PlaneGeometry(0.86, 0.06);
    // BUILD 49：残局遮挡描边（仅当残余敌人被墙体遮挡、不可见时在最高渲染层显示橙色描边）
    this.outlineMat = new THREE.MeshBasicMaterial({ color: 0xff6a24, side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: false, toneMapped: false, fog: false });
    this.outlineFillMat = new THREE.MeshBasicMaterial({ color: 0x1a0b06, side: THREE.FrontSide, depthTest: false, depthWrite: false, transparent: true, opacity: 0.50, toneMapped: false, fog: false });
    // 掉落物
    this.dropGeo = new THREE.OctahedronGeometry(0.2, 0);
    this.dropMax = 14; this.dropDedupR = 1.8; this.dropLives = { health: 24, ammo: 28 }; this.dropFadeT = 4.5;
    this.dropMats = {
      health: new THREE.MeshStandardMaterial({ color: 0x1e8a52, emissive: 0x22ff88, emissiveIntensity: 1.4, roughness: 0.4 }),
      ammo: new THREE.MeshStandardMaterial({ color: 0x8a6a1e, emissive: 0xffb020, emissiveIntensity: 1.4, roughness: 0.4 }),
    };
    // BUILD 68：碎裂铜灯芯 / 余烬火种（Act1 掉落复用池）
    this.emberCopper = new THREE.MeshStandardMaterial({ color: 0x9a5327, emissive: 0x2e1205, emissiveIntensity: 0.55, roughness: 0.34, metalness: 0.86, envMapIntensity: 1.35 });
    this.emberCopperDark = new THREE.MeshStandardMaterial({ color: 0x4a2a18, emissive: 0x1b0903, emissiveIntensity: 0.4, roughness: 0.5, metalness: 0.72, envMapIntensity: 1.1 });
    this.emberMat = new THREE.MeshStandardMaterial({ color: 0xf08a32, emissive: 0xff4f12, emissiveIntensity: 3.0, roughness: 0.32, metalness: 0.1, toneMapped: false });
    this.emberPool = [];
    this.emberProto = this._makeEmberProto();
    // 击杀闪烁环（复用）
    this.hitSpheres = null;
    this.weaponProtos = {};
    const cvs = (sz, draw) => { const c = document.createElement('canvas'); c.width = c.height = sz; draw(c.getContext('2d'), sz); const t = new THREE.CanvasTexture(c); return t; };
    // 脚下接触阴影（AO 贴片）
    const aoTex = cvs(128, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(0,0,0,0.66)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.36)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
    this.aoGeo = new THREE.PlaneGeometry(1, 1);
    this.aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.9, depthWrite: false, color: 0x000000, toneMapped: false });
    // 枪口闪光（Sprite 池）
    const flashTex = cvs(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.28, 'rgba(255,228,176,0.9)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
    this.flashTex = flashTex;
    this.flashes = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.SpriteMaterial({ map: flashTex, color: 0xffc35a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
      const sp = new THREE.Sprite(m); sp.visible = false; this.scene.add(sp);
      this.flashes.push({ sp, t: 0, life: 0.07, size: 1 });
    }
    this.flashIdx = 0;
    // 近战挥砍弧光池
    const slashGeo = new THREE.RingGeometry(0.55, 1.5, 16, 1, -0.82, 1.64);
    slashGeo.rotateX(-Math.PI / 2); slashGeo.rotateY(Math.PI / 2); slashGeo.rotateX(0.26);
    this.slashes = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
      const mesh = new THREE.Mesh(slashGeo, mat); mesh.visible = false; mesh.frustumCulled = false; this.scene.add(mesh);
      this.slashes.push({ mesh, t: 0, life: 0.17, base: 1 });
    }
    // 狙击手红色激光预警线池
    this.lasers = [];
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xff2a20, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
      const line = new THREE.Line(geo, mat); line.frustumCulled = false; line.visible = false; this.scene.add(line);
      this.lasers.push({ line, used: false });
    }
  }

  async load(onProgress, prefetch) {
    const gl = new GLTFLoader(); const types = Object.keys(ENEMY_TYPES);
    const files = [...new Set(types.map(t => ENEMY_TYPES[t].file))];
    let done = 0; const raw = {}, clips = {};
    // BUILD 68.7.4：优先使用 boot() 并行预取的 ArrayBuffer，预取失败回退 loadAsync
    const _loadEnemyFile = async (f) => {
      const url = './assets/models/enemies/' + f + '?v=68.7.4';
      const pf = prefetch && prefetch.get ? prefetch.get(url) : null;
      if (pf) {
        try { const buf = await pf; if (buf) return await gl.parseAsync(buf.slice(0), './assets/models/enemies/'); }
        catch (e) { console.warn('enemy prefetch parse fallback', f, e); }
      }
      return await gl.loadAsync(url);
    };
    await Promise.all(files.map(async f => {
      const g = await _loadEnemyFile(f);
      raw[f] = g.scene; clips[f] = g.animations || [];
      done++; onProgress && onProgress(done / files.length);
    }));
    this.clipMap = clips;
    // 材质统一：保证贴图明亮可见（不再出现“只剩影子、人看不见”）；感染体眼睛/核心发光
    const tuneMat = (m, v) => {
      // 强制不透明实体渲染：防止某些 GLB 材质自带 transparent/alphaTest 在部分手机 GPU 上被排序掉只剩影子
      m.transparent = false; m.opacity = 1; m.depthWrite = true; m.depthTest = true; m.alphaTest = 0; m.side = THREE.DoubleSide; m.visible = true;
      m.envMapIntensity = 0.95;
      if (m.map && !m.emissiveMap) { m.emissiveMap = m.map; if (!m.emissive || (m.emissive.r + m.emissive.g + m.emissive.b) < 0.05) m.emissive = new THREE.Color(0x33332c); m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, 0.95); }
      if (m.metalness !== undefined && m.metalness > 0.5) m.metalness *= 0.5;
      if (m.roughness !== undefined && m.roughness < 0.3) m.roughness = 0.5;
      if (v.tint) m.color.multiply(new THREE.Color(v.tint));
      const glow = v.glow || v.eye;
      const nm = m.name || '';
      if (glow && /eye|glow|core|visor|flame|arc|emissive|tritium|screen|beacon|lens|fuel/i.test(nm)) {
        m.emissive = new THREE.Color(glow); m.emissiveIntensity = /eye|core|flame/i.test(nm) ? 3.0 : 1.9; m.color = new THREE.Color(glow);
      }
      m.needsUpdate = true;
    };
    // 蒙皮网格的真实身高必须按“当前骨骼姿态下的顶点”计算（geometry.boundingBox 是绑定空间，尺寸不对会导致僵尸被放大/缩小成怪物）
    const computePosedBox = (root) => {
      const box = new THREE.Box3(); const v = new THREE.Vector3(); root.updateMatrixWorld(true);
      root.traverse(o => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        if (o.isSkinnedMesh) {
          o.skeleton && o.skeleton.update && o.skeleton.update();
          const pos = o.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); box.expandByPoint(v); }
        } else {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
        }
      });
      return box;
    };
    let bakedTmp = null;
    // 为每种敌人建立归一化原型：修正朝向、统一身高、脚底贴地，并对 SkinnedMesh 用 SkeletonUtils 克隆
    for (const t of types) {
      const spec = ENEMY_TYPES[t], v = spec.variant || {};
      const isSkinned = raw[spec.file].getObjectByProperty('isSkinnedMesh', true) !== undefined;
      const inner = isSkinned ? cloneSkeleton(raw[spec.file]) : raw[spec.file].clone(true);
      inner.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.visible = true;
          if (o.material) { o.material = o.material.clone(); tuneMat(o.material, v); }
        }
      });
      // 部分 Mixamo 导出（防化僵尸）把单位换算放在 _rootJoint.scale 动画轨道里（0.01）：先按首帧应用，再量身高做归一化，
      // 否则静止骨架按 100 倍原始尺寸计算，播放动画时被缩成 2cm 的小点
      const rj = inner.getObjectByName('_rootJoint');
      if (rj) {
        for (const clip of (this.clipMap[spec.file] || [])) {
          const tr = clip.tracks.find(tr => tr.name === rj.name + '.scale' || tr.name === '_rootJoint.scale');
          if (tr && tr.values.length >= 3) { rj.scale.set(tr.values[0], tr.values[1], tr.values[2]); break; }
        }
      }
      if (spec.faceFix !== false) inner.rotation.y = Math.PI; // Mixamo 僵尸正面朝 +Z → 转成朝 -Z
      const wrap = new THREE.Group(); wrap.add(inner);
      wrap.updateMatrixWorld(true);
      const box = computePosedBox(wrap);
      const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const baseH = Math.max(0.3, size.y || spec.height);
      const k = (spec.height / baseH) || 1;
      inner.scale.multiplyScalar(k);
      inner.position.set(-center.x * k, -box.min.y * k, -center.z * k);
      wrap.updateMatrixWorld(true);
      // 预演一段行走动画再落地校准：有的导出把髋骨高度写错（防化僵尸悬空 8m），静置态看不出来、播起来才飞
      if (isSkinned) {
        const cs = this.clipMap[spec.file] || [];
        const wc = cs.find(c => /Walk/i.test(c.name)) || cs[0];
        if (wc) {
          const tm = new THREE.AnimationMixer(inner); const ta = tm.clipAction(wc); ta.play(); tm.setTime(0.3); wrap.updateMatrixWorld(true);
          const pb = computePosedBox(wrap);
          if (isFinite(pb.min.y) && isFinite(pb.max.y)) {
            inner.position.y -= pb.min.y; inner.position.x -= (pb.min.x + pb.max.x) / 2; inner.position.z -= (pb.min.z + pb.max.z) / 2;
          }
          ta.stop(); tm.stopAllAction(); tm.uncacheRoot(inner);
          wrap.updateMatrixWorld(true);
        }
      }
      // 低端/WebGL1 设备不支持 GPU 蒙皮（骨骼纹理）时：把僵尸烘焙成一帧行走姿态的静态网格，用程序化步态驱动，保证一定看得见
      if (isSkinned && this.skinOk === false) {
        const wc = (this.clipMap[spec.file] || []).find(c => /Walk/i.test(c.name)) || (this.clipMap[spec.file] || [])[0];
        if (wc) { const tm = new THREE.AnimationMixer(inner); const ta = tm.clipAction(wc); ta.play(); tm.setTime(0.34); wrap.updateMatrixWorld(true); }
        const baked = new THREE.Group(); const vv = new THREE.Vector3();
        inner.traverse(o => {
          if (!o.isSkinnedMesh) return;
          o.skeleton && o.skeleton.update && o.skeleton.update();
          const pos = o.geometry.attributes.position, n = pos.count; const arr = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) { o.getVertexPosition(i, vv); vv.applyMatrix4(o.matrixWorld); arr[i * 3] = vv.x; arr[i * 3 + 1] = vv.y; arr[i * 3 + 2] = vv.z; }
          const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(arr, 3));
          if (o.geometry.attributes.uv) ng.setAttribute('uv', o.geometry.attributes.uv.clone());
          if (o.geometry.index) ng.setIndex(o.geometry.index.clone());
          ng.computeVertexNormals();
          // 脱离 GLB 原始材质：新建干净的实体材质（带自发光提亮，夜里也看得清），排除任何材质标记导致整只怪不渲染
          const srcMap = o.material && o.material.map ? o.material.map : null;
          const bm = new THREE.MeshStandardMaterial({ map: srcMap, color: srcMap ? 0xffffff : 0xa8ad98, roughness: 0.86, metalness: 0.04, emissiveMap: srcMap, emissive: new THREE.Color(0xcfc39e), emissiveIntensity: 1.55, transparent: false, opacity: 1, depthWrite: true, depthTest: true, alphaTest: 0, side: THREE.DoubleSide, fog: false });
          bm.skinning = false; bm.morphTargets = false;
          const ms = new THREE.Mesh(ng, bm); ms.castShadow = true; ms.receiveShadow = true; ms.frustumCulled = false; ms.renderOrder = 0; baked.add(ms);
        });
        wrap.clear(); wrap.add(baked); wrap.updateMatrixWorld(true);
        bakedTmp = baked;
        (this.baked || (this.baked = new Set())).add(t);
      }
      this.protos[t] = wrap;
    }
    return this;
  }
  _makeEmberProto() {
    const g = new THREE.Group(); g.name = 'EMBER_WICK_DROP';
    const mk = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
    // 碎裂铜灯芯：倾斜底环 + 四瓣残破灯芯爪 + 顶环残片
    mk(new THREE.TorusGeometry(0.19, 0.026, 6, 14), this.emberCopper, 0, 0, 0, Math.PI / 2, 0, 0);
    mk(new THREE.TorusGeometry(0.15, 0.02, 5, 12, Math.PI * 1.35), this.emberCopperDark, 0, 0.23, 0, Math.PI / 2, 0.5, 0.18);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.36;
      mk(new THREE.CylinderGeometry(0.015, 0.028, 0.36, 5), this.emberCopper, Math.cos(a) * 0.125, 0.12, Math.sin(a) * 0.125, Math.cos(a) * 0.24, 0, -Math.sin(a) * 0.24);
    }
    // 灯芯余烬核心 + 悬浮火星碎片
    mk(new THREE.IcosahedronGeometry(0.105, 1), this.emberMat, 0, 0.06, 0);
    mk(new THREE.OctahedronGeometry(0.042, 0), this.emberMat, 0.17, 0.24, 0.04, 0.4, 0.2, 0.3);
    mk(new THREE.OctahedronGeometry(0.03, 0), this.emberMat, -0.13, 0.31, -0.08, 0.1, 0.8, 0.5);
    mk(new THREE.OctahedronGeometry(0.026, 0), this.emberMat, -0.02, 0.42, 0.12, 0.7, 0.1, 0.2);
    return g;
  }
  setEmberDrops(on) { this.useEmberDrops = !!on; }
  _pointInSafe(x, z, pad = 0) {
    const zs = this.safeZones; if (!zs || !zs.length) return false;
    for (let i = 0; i < zs.length; i++) { const r = zs[i]; if (x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad) return true; }
    return false;
  }
  setWorld(world) {
    this.world = world; this.cols = world.colliders;
    this.flowMin = world.flowMin ?? -104; this.flowMax = world.flowMax ?? 104;
    this.bounds = world.playBounds || { minX: -101, maxX: 101, minZ: -101, maxZ: 101 };
    this.safeZones = (world.meta && world.meta.safeZones) ? world.meta.safeZones.slice() : (world.safeZone ? [world.safeZone] : []);
    this.flow = new FlowField(world.colliders, this.flowMin, this.flowMax, 1.25);
    this.flowTimer = 0;
    this.reset();
  }
  // 供玩家浮游炮等复用模型
  cloneModel(type) { const m = cloneSkeleton(this.protos[type]); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } }); return m; }

  reset() {
    // BUILD 68.5：重置只回收隐藏对象池，不销毁共享几何体/材质，下一次 spawn 直接复用
    if (this._poolAll) for (const e of this._poolAll) this._recycleUnit(e);
    for (const e of this.enemies) this._releaseLaser(e);
    for (const e of this.dying) this._releaseLaser(e);
    if (this.lasers) for (const l of this.lasers) { l.used = false; l.line.visible = false; }
    for (const d of this.drops) { this.scene.remove(d.mesh); if (d.kind === 'ember') this.emberPool.push(d.mesh); }
    this.enemies.length = 0; this.dying.length = 0; this.drops.length = 0;
  }
  _releaseLaser(e) { if (e.laserLine) { e.laserLine.line.visible = false; e.laserLine.used = false; e.laserLine = null; } }

  collidesAt(x, z, r, feetY, height) {
    const cols = this.cols, y0 = feetY + 0.42, y1 = feetY + height;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i]; if (c.y1 <= y0 || c.y0 >= y1) continue;
      if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
    }
    return false;
  }
  moveEnemy(e, dx, dz, dt) {
    const r = e.spec.radius, feet = e.baseY || 0, b = this.bounds || { minX: -101, maxX: 101, minZ: -101, maxZ: 101 };
    let nx = e.x + dx, nz = e.z + dz;
    if (e.holdRect) { // 对岸狙击高台：钉在高台可走范围内，绝不下崖/下水
      const hr = e.holdRect; nx = Math.max(hr.x0 + r, Math.min(hr.x1 - r, nx)); nz = Math.max(hr.z0 + r, Math.min(hr.z1 - r, nz));
      if (!this.collidesAt(nx, e.z, r, feet, 1.6)) e.x = nx;
      if (!this.collidesAt(e.x, nz, r, feet, 1.6)) e.z = nz;
      return;
    }
    nx = Math.max(b.minX + r, Math.min(b.maxX - r, nx)); nz = Math.max(b.minZ + r, Math.min(b.maxZ - r, nz));
    if (!this._pointInSafe(nx, e.z, r + 0.22) && !this.collidesAt(nx, e.z, r, feet, 1.6)) e.x = nx;
    if (!this._pointInSafe(e.x, nz, r + 0.22) && !this.collidesAt(e.x, nz, r, feet, 1.6)) e.z = nz;
  }

  // ---- BUILD 50：风格化感染体（行尸 / 疾行者 / 防化行尸 / 喷吐者）----
  // 参考风格化感染者：佝偻畸形、残破战术服/防化服、湿润腐烂皮肤、暴露骨刺、防毒面具/兜帽面罩、发光眼
  buildInfected(type, spec) {
    const model = new THREE.Group(), rig = new THREE.Group();
    const sc = (spec.height || 1.78) / 1.80;
    rig.scale.setScalar(sc); rig.position.y = 0; model.add(rig);
    const pal = {
      walker:  { skin: 0x525f4b, skin2: 0x3d493b, pants: 0x2a2d25, sleeve: 0x34382d, vest: 0x1d221d, shirt: 0x3b3c32, eye: 0xff5a22 },
      runner:  { skin: 0x6e6557, skin2: 0x50493f, pants: 0x34211d, sleeve: 0x37231f, vest: 0x241c19, shirt: 0x3a2924, eye: 0xffcf38 },
      hazmat:  { skin: 0x7b6522, skin2: 0x5c4b18, pants: 0x6d5a1f, sleeve: 0x766120, vest: 0x3b3519, shirt: 0x6e5b1e, eye: 0x7fe9ff },
      spitter: { skin: 0x586a35, skin2: 0x435228, pants: 0x2b3022, sleeve: 0x303522, vest: 0x252a1e, shirt: 0x343a27, eye: 0xc8ff3c },
    }[type];
    const toneF = 0.86 + Math.random() * 0.22;
    const vary = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return c.getHex(); };
    const mkMat = (hex, rough, tex, env = 1.2, em = 0x000000, emI = 0) => new THREE.MeshStandardMaterial({ color: vary(hex, toneF), map: grimeTex(tex), roughness: rough, metalness: tex === 'armor' ? 0.28 : 0.04, envMapIntensity: env, emissive: em, emissiveIntensity: emI, side: THREE.DoubleSide, fog: false });
    const isHaz = type === 'hazmat';
    const M = {
      skin: mkMat(pal.skin, 0.40, 'skin', 1.42),
      skin2: mkMat(pal.skin2, 0.46, 'skin', 1.32),
      suit: mkMat(pal.skin, 0.44, 'armor', 1.5),
      suit2: mkMat(pal.skin2, 0.52, 'armor', 1.35),
      pants: mkMat(pal.pants, 0.82, 'cloth', 0.95),
      sleeve: mkMat(pal.sleeve, 0.84, 'cloth', 0.95),
      vest: mkMat(pal.vest, 0.66, 'armor', 1.05),
      shirt: mkMat(pal.shirt, 0.86, 'cloth', 0.85),
      wrap: mkMat(vary(pal.shirt, 0.72), 0.92, 'cloth', 0.7),
      dark: new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.52, metalness: 0.32, envMapIntensity: 1.1, fog: false }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x0c0e0f, roughness: 0.58, metalness: 0.1, envMapIntensity: 0.85, fog: false }),
      bone: new THREE.MeshStandardMaterial({ color: 0x8c816b, roughness: 0.56, metalness: 0.04, envMapIntensity: 0.9, fog: false }),
      gore: new THREE.MeshStandardMaterial({ color: 0x290b09, roughness: 0.22, metalness: 0.12, envMapIntensity: 1.6, emissive: 0x1c0403, emissiveIntensity: 0.5, fog: false }),
      tape: new THREE.MeshStandardMaterial({ color: 0x8b8765, roughness: 0.34, metalness: 0.42, envMapIntensity: 1.35, emissive: 0x22200f, emissiveIntensity: 0.3, fog: false }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x07161c, roughness: 0.035, metalness: 0.62, clearcoat: 1, clearcoatRoughness: 0.025, envMapIntensity: 2.5, transparent: true, opacity: 0.86, fog: false }),
      eye: new THREE.MeshBasicMaterial({ color: pal.eye, toneMapped: false, fog: false }),
      glow: new THREE.MeshStandardMaterial({ color: 0x42561f, emissive: pal.eye, emissiveIntensity: 0.95, roughness: 0.30, metalness: 0.05, envMapIntensity: 1.5, fog: false }),
    };
    if (type !== 'spitter' && type !== 'hazmat') { M.glow.color.setHex(0x552012); M.glow.emissive.setHex(pal.eye); }
    if (!isHaz) { M.suit = M.skin; M.suit2 = M.skin2; }
    // BUILD 63：蚀行者 / 疾行者雨夜湿润轮廓 —— 降低粗糙度 + 提高冷调环境高光 + 极弱冷蓝湿润底光，轮廓在雨夜里可辨但不发光
    if (type === 'walker' || type === 'runner') {
      for (const k of ['skin', 'skin2', 'suit', 'suit2', 'pants', 'sleeve', 'vest', 'shirt']) {
        const m = M[k]; if (!m) continue;
        m.roughness = Math.max(0.26, (m.roughness || 0.7) * 0.74);
        m.envMapIntensity = (m.envMapIntensity || 1) * 1.55;
        m.emissive = new THREE.Color(0x0b151d); m.emissiveIntensity = 0.55;
      }
    }
    if (type === 'hazmat') { M.skin = M.suit; M.skin2 = M.suit2; }
    const R = (geo, m, x, y, z, parent, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); parent.add(o); return o; };
    const SP = (r, seg = 12) => new THREE.SphereGeometry(r, seg, Math.max(8, (seg * 0.72) | 0));
    const CAP = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 5, seg);
    const CY = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
    const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const CO = (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg);

    // —— 骨盆 / 腰带 / 破布下摆 ——
    R(SP(0.175, 12), M.pants, 0, 0.96, 0.01, rig, 0, 0, 0, 1.12, 0.84, 0.92);
    R(CY(0.176, 0.168, 0.07, 14), M.dark, 0, 1.045, 0, rig);
    R(BX(0.075, 0.055, 0.035), M.bone, 0, 1.045, -0.168, rig);
    for (const sx of [-1, 1]) if (!isHaz) {
      const len = sx < 0 ? 0.25 : 0.19;
      R(BX(0.11, len, 0.022), M.sleeve, sx * 0.13, 0.96 - len * 0.45, -0.13, rig, 0.12, 0, sx * 0.14);
      R(CO(0.045, 0.13, 5), M.sleeve, sx * 0.18, 0.93 - len * 0.4, 0.09, rig, 0.1, 0, sx * 0.2);
    }
    if (isHaz) { for (const sx of [-1, 1]) R(BX(0.09, 0.15, 0.055), M.vest, sx * 0.15, 1.0, -0.13, rig, 0.06, 0, sx * 0.08); }
    else { R(BX(0.10, 0.14, 0.06), M.vest, 0.157, 0.99, -0.10, rig, 0.05, 0.25, -0.05); R(BX(0.085, 0.12, 0.05), M.vest, -0.16, 1.01, 0.07, rig, -0.05, -0.3, 0.05); }

    // —— 躯干：佝偻胸廓 + 残破战术背心 / 防化服 / 喷吐者鼓胀腹部 ——
    const torso = new THREE.Group(); torso.position.set(0, 1.06, 0); torso.rotation.x = type === 'runner' ? -0.34 : (type === 'walker' ? -0.24 : -0.18); rig.add(torso);
    if (type === 'spitter') {
      R(SP(0.185, 16), M.suit, 0, 0.16, -0.040, torso, 0, 0, 0, 1.08, 0.96, 1.10);
      R(SP(0.170, 14), M.suit2, 0, 0.35, 0.01, torso, 0, 0, 0, 1.06, 0.90, 0.82);
      // 鼓胀腹部上的暗色血管瘤与低亮脓包 + 束带（压住球状感）
      for (const [bx, by, br] of [[-0.085, 0.21, 0.045], [0.075, 0.16, 0.052], [0.02, 0.10, 0.040], [-0.10, 0.10, 0.032], [0.10, 0.26, 0.030]]) R(SP(br, 10), M.glow, bx, by, -0.145 - (by - 0.12) * 0.25, torso, 0, 0, 0, 1.0, 0.95, 0.62);
      for (const yy of [0.12, 0.24]) R(BX(0.39, 0.045, 0.30), M.vest, 0, yy, -0.060, torso, 0, 0, (yy - 0.18) * 0.5);
      R(CY(0.055, 0.075, 0.10, 10), M.skin2, 0.0, 0.05, -0.17, torso, 0.2, 0, 0);
    } else {
      R(CAP(0.145, 0.20, 14), M.shirt, 0, 0.13, 0.01, torso, 0, 0, 0, 1.0, 1.0, 0.82);
      R(SP(0.21, 16), M.suit, 0, 0.34, -0.01, torso, 0.10, 0, 0, 1.06, 0.92, 0.80);
      R(SP(0.17, 12), M.skin2, 0, 0.44, 0.085, torso, 0, 0, 0, 1.10, 0.82, 0.92);
    }
    if (isHaz) {
      // 防化服：气密拉链、反光条、胸前检测仪、重型腰带、背部双滤毒罐 + 呼吸管 + 肩部披挂
      R(BX(0.022, 0.49, 0.02), M.dark, 0, 0.25, -0.172, torso);
      R(BX(0.33, 0.034, 0.018), M.tape, 0, 0.33, -0.172, torso);
      R(BX(0.33, 0.028, 0.018), M.tape, 0, 0.42, -0.160, torso);
      R(BX(0.15, 0.12, 0.055), M.vest, 0, 0.34, -0.185, torso);
      R(BX(0.08, 0.045, 0.02), M.eye, 0, 0.35, -0.216, torso, 0, 0, 0, 1, 1, 1);
      R(CY(0.185, 0.175, 0.05, 16), M.dark, 0, 0.047, 0, torso, 0, 0, 0, 1.0, 1.0, 0.82);
      for (const sx of [-1, 1]) {
        R(CY(0.082, 0.082, 0.28, 12), M.vest, sx * 0.125, 0.34, 0.215, torso, 0.10, 0, 0);
        R(CY(0.088, 0.088, 0.055, 12), M.tape, sx * 0.125, 0.49, 0.20, torso, 0.10, 0, 0);
        R(CY(0.088, 0.088, 0.045, 12), M.dark, sx * 0.125, 0.20, 0.228, torso, 0.10, 0, 0);
        R(BX(0.055, 0.30, 0.115), M.vest, sx * 0.135, 0.36, -0.055, torso);         // 背带
        R(BX(0.075, 0.085, 0.06), M.vest, sx * 0.183, 0.20, -0.135, torso);          // 腰包
        R(BX(0.078, 0.022, 0.064), M.tape, sx * 0.183, 0.235, -0.137, torso);
      }
      R(BX(0.26, 0.07, 0.20), M.vest, 0, 0.46, 0.16, torso);
      const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 0.46, 0.14), new THREE.Vector3(0.215, 0.38, 0.10), new THREE.Vector3(0.21, 0.26, -0.02), new THREE.Vector3(0.12, 0.27, -0.15)]);
      R(new THREE.TubeGeometry(hose, 18, 0.022, 7, false), M.rubber, 0, 0, 0, torso);
      R(new THREE.TubeGeometry(hose, 12, 0.027, 6, false), M.tape, 0, 0, 0, torso, 0, 0, 0, 0.7, 0.7, 0.7);
    } else if (type !== 'spitter') {
      // 残破战术背心（前后防弹插板 + 弹匣包 + 撕裂露出的肋骨与发光创口）
      R(BX(0.33, 0.31, 0.075), M.vest, 0, 0.31, -0.128, torso, 0.06, 0, 0);
      R(BX(0.31, 0.35, 0.075), M.vest, 0, 0.33, 0.108, torso, -0.05, 0, 0);
      for (const sx of [-1, 1]) R(BX(0.060, 0.075, 0.33), M.vest, sx * 0.125, 0.465, 0.0, torso, 0, 0, sx * 0.1);
      for (let k = 0; k < 3; k++) { R(BX(0.092, 0.135, 0.06), M.sleeve, -0.11 + k * 0.108, 0.245, -0.185, torso, 0.02, 0, (k - 1) * 0.03); R(BX(0.095, 0.03, 0.065), M.dark, -0.11 + k * 0.108, 0.305, -0.185, torso); }
      R(BX(0.10, 0.11, 0.055), M.sleeve, 0.11, 0.37, -0.17, torso, 0, 0, 0.06);
      R(BX(0.088, 0.045, 0.025), M.tape, 0.11, 0.405, -0.20, torso);
      // 背心左侧撕开，露出肋骨与暗红创口
      R(SP(0.075, 10), M.gore, -0.105, 0.33, -0.165, torso, 0, 0, 0, 1.0, 1.25, 0.4);
      for (let k = 0; k < 2; k++) R(CY(0.011, 0.013, 0.15, 6), M.bone, -0.105, 0.36 - k * 0.06, -0.180, torso, 0, 0, 0.48);
      R(SP(0.024, 8), M.glow, -0.095, 0.33, -0.205, torso, 0, 0, 0, 1, 1.2, 0.45);
      // 两肋外露肋骨（更细、更暗）
      for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) R(CY(0.009, 0.011, 0.14, 6), M.bone, sx * 0.185, 0.30 - i * 0.065, -0.04, torso, 0.15, 0, sx * 0.55);
      if (type === 'runner') { // 兜帽披肩与飘散布条
        R(SP(0.205, 14), M.sleeve, 0, 0.47, 0.055, torso, 0, 0, 0, 1.10, 0.62, 0.88);
        R(BX(0.16, 0.26, 0.025), M.sleeve, -0.14, 0.24, 0.145, torso, 0.10, -0.12, 0.22);
        R(BX(0.13, 0.21, 0.025), M.wrap, 0.16, 0.21, 0.14, torso, -0.06, 0.2, -0.18);
      } else { // 行尸：破夹克领口 / 肩章
        R(BX(0.38, 0.085, 0.17), M.sleeve, 0, 0.455, 0.0, torso, 0, 0, 0.02);
        R(BX(0.11, 0.24, 0.03), M.wrap, 0.09, 0.22, -0.165, torso, 0.02, 0, -0.08);
      }
    } else {
      // 喷吐者：撕裂的衬衫、腰带上的化学样本罐
      R(BX(0.27, 0.18, 0.04), M.vest, 0, 0.405, -0.145, torso, 0.05, 0, 0);
      R(BX(0.12, 0.27, 0.028), M.shirt, -0.17, 0.26, -0.10, torso, 0.08, 0.35, 0.2);
      R(BX(0.10, 0.22, 0.028), M.shirt, 0.17, 0.28, -0.09, torso, 0.05, -0.4, -0.18);
      R(CY(0.048, 0.048, 0.15, 10), M.tape, -0.17, 0.07, -0.12, torso, 0, 0, 0.2);
      R(CY(0.038, 0.038, 0.12, 10), M.gore, 0.16, 0.07, -0.12, torso, 0, 0, -0.2);
    }
    // 挂在背部的装备（所有类型）
    if (type === 'walker') { R(BX(0.22, 0.25, 0.09), M.sleeve, 0, 0.31, 0.165, torso); R(BX(0.16, 0.035, 0.03), M.tape, 0, 0.38, 0.215, torso); }
    if (type === 'runner') { R(CY(0.035, 0.035, 0.24, 8), M.dark, 0.1, 0.40, 0.16, torso, 0.2, 0, -0.3); }
    // 肩部：布条 / 肩甲，打破球形关节
    for (const sx of [-1, 1]) {
      if (isHaz) { R(SP(0.105, 10), M.suit2, sx * 0.235, 0.425, 0.005, torso, 0, 0, 0, 1.08, 0.88, 1.04); R(BX(0.085, 0.26, 0.19), M.tape, sx * 0.265, 0.385, 0.0, torso, 0, 0, sx * -0.34).scale.set(0.22, 1, 0.8); }
      else { R(SP(0.095, 10), M.sleeve, sx * 0.245, 0.42, 0.005, torso, 0, 0, sx * 0.12, 1.04, 0.94, 1.02); R(BX(0.10, 0.16, 0.16), M.sleeve, sx * 0.275, 0.355, 0.01, torso, 0.06, 0, sx * 0.22); }
    }

    // —— 头部：拉长颅骨 + 深陷眼窝 + 上下颌牙齿 + 发光眼；防化服为兜帽面罩 + 双滤罐 ——
    const head = new THREE.Group(); head.position.set(type === 'runner' ? 0.01 : 0, 0.555, -0.075); head.rotation.x = type === 'runner' ? 0.12 : 0.05; head.rotation.z = type === 'walker' ? 0.14 : (type === 'runner' ? -0.10 : 0.04); torso.add(head);
    R(CY(0.060, 0.076, 0.12, 10), M.suit2, 0, -0.035, 0.018, head, 0.22, 0, 0);
    if (isHaz) {
      // 兜帽（双层：外层厚橡胶布 + 内侧阴影圈）
      R(SP(0.168, 18), M.suit, 0, 0.105, 0.008, head, 0, 0, 0, 1.02, 1.06, 1.06);
      R(SP(0.158, 16), M.suit2, 0, 0.09, -0.04, head, 0, 0, 0, 0.94, 0.96, 0.9);
      R(CY(0.104, 0.108, 0.085, 20), M.dark, 0, 0.105, -0.118, head, Math.PI / 2, 0, 0);
      R(CY(0.088, 0.088, 0.035, 20), M.tape, 0, 0.105, -0.156, head, Math.PI / 2, 0, 0);
      R(CY(0.079, 0.079, 0.03, 20), M.glass, 0, 0.105, -0.172, head, Math.PI / 2, 0, 0);
      R(SP(0.032, 8), M.eye, 0, 0.108, -0.188, head, 0, 0, 0, 1.6, 0.42, 0.3); // 面屏内横条发光目镜
      R(BX(0.21, 0.022, 0.035), M.dark, 0, 0.195, -0.115, head, 0.2, 0, 0);       // 兜帽压条
      for (const sx of [-1, 1]) {
        R(CY(0.050, 0.053, 0.09, 14), M.dark, sx * 0.088, 0.045, -0.125, head, 1.12, 0, sx * -0.34);
        R(CY(0.055, 0.055, 0.028, 14), M.tape, sx * 0.103, 0.025, -0.158, head, 1.12, 0, sx * -0.34);
        R(CY(0.038, 0.038, 0.02, 12), M.rubber, sx * 0.111, 0.013, -0.176, head, 1.12, 0, sx * -0.34);
      }
      R(BX(0.07, 0.055, 0.07), M.dark, 0, -0.004, -0.135, head);
      R(CY(0.022, 0.025, 0.045, 10), M.tape, 0, -0.012, -0.178, head, Math.PI / 2, 0, 0);
    } else {
      // 颅骨：后脑长 + 颧骨突 + 眉弓压迫
      R(SP(0.112, 16), M.skin, 0, 0.108, 0.012, head, 0, 0, 0, 0.92, 1.02, 1.10);
      R(SP(0.092, 14), M.skin2, 0, 0.065, -0.055, head, 0.1, 0, 0, 0.96, 0.95, 0.95);
      R(BX(0.145, 0.035, 0.062), M.skin2, 0, 0.128, -0.098, head, 0.22, 0, 0);       // 沉重眉骨
      R(BX(0.118, 0.036, 0.05), M.skin2, 0, 0.048, -0.11, head, 0.16, 0, 0);         // 颧骨
      // 深陷眼窝（黑） + 发光瞳仁
      for (const sx of [-1, 1]) {
        R(SP(0.041, 10), M.dark, sx * 0.050, 0.098, -0.104, head, 0, 0, 0, 1.0, 0.78, 0.45);
        R(SP(type === 'runner' ? 0.016 : 0.013, 8), M.eye, sx * 0.050, 0.096, -0.128, head, 0, 0, 0, 1.0, 0.78, 0.45);
      }
      // 张开的口腔 + 下颌骨 + 不规则上下牙
      const jawOpen = type === 'runner' ? 0.13 : (type === 'spitter' ? 0.15 : 0.09);
      R(BX(0.102, 0.085, 0.085), M.dark, 0, 0.008 - jawOpen * 0.5, -0.085, head, 0.14, 0, 0);
      R(BX(0.105, 0.030, 0.095), M.skin2, 0, -0.045 - jawOpen, -0.082, head, 0.20, 0, 0);
      R(SP(0.030, 8), M.gore, 0, 0.012 - jawOpen * 0.6, -0.12, head, 0, 0, 0, 1.25, 0.55, 0.5);
      for (let i = -2; i <= 2; i++) {
        const tl = 0.030 + ((i + 2) % 2) * 0.014;
        R(CO(0.0095, tl, 5), M.bone, i * 0.020, 0.034, -0.114, head, Math.PI - 0.16 + (i % 2) * 0.2, 0, i * 0.08);
        R(CO(0.008, 0.024 + (i & 1) * 0.01, 5), M.bone, i * 0.021, -0.018 - jawOpen * 0.6, -0.112, head, 0.12 - (i % 2) * 0.18, 0, -i * 0.06);
      }
      // 头布 / 兜帽 / 残发 / 手术绷带
      if (type === 'runner') {
        R(SP(0.132, 14), M.sleeve, 0, 0.132, 0.032, head, 0, 0, 0, 1.02, 0.86, 1.06);
        R(BX(0.155, 0.05, 0.15), M.sleeve, 0, 0.195, -0.02, head, 0.1, 0, 0);
        R(BX(0.07, 0.19, 0.02), M.wrap, 0.09, 0.03, 0.07, head, 0.12, 0.3, -0.25);
      } else {
        R(SP(0.116, 12), M.wrap, -0.012, 0.165, 0.035, head, 0, 0.2, 0.12, 0.98, 0.62, 0.98); // 破布缠头
        R(BX(0.155, 0.036, 0.035), M.wrap, 0.006, 0.135, -0.085, head, 0.24, 0, 0.10);         // 额部绷带
        R(BX(0.045, 0.20, 0.02), M.sleeve, 0.005, 0.10, 0.13, head, 0.08, 0, -0.08);           // 后颈垂布
        for (let k = 0; k < 4; k++) R(CO(0.022, 0.075, 5), M.dark, -0.06 + k * 0.04, 0.205, 0.035 + (k % 2) * 0.03, head, 0.2 + k * 0.08, 0, (k - 1.5) * 0.2); // 残发
      }
      if (type === 'spitter') {
        // 喷吐者：右侧脸融化瘤块与下颚酸囊，滴落酸液
        R(SP(0.085, 12), M.skin, 0.06, -0.04, -0.05, head, 0, 0, 0, 1.15, 1.05, 1.0);
        R(SP(0.050, 10), M.glow, 0.075, -0.04, -0.115, head, 0, 0, 0, 1.1, 1.2, 0.45);
        R(CAP(0.014, 0.08, 6), M.glow, 0.075, -0.14, -0.126, head);
      }
      if (type === 'walker') {
        // 行尸：破损半面罩挂在口鼻上（带单向阀）
        R(SP(0.082, 14), M.dark, 0, -0.018, -0.086, head, 0, 0, 0, 1.02, 0.86, 0.90);
        R(CY(0.034, 0.038, 0.045, 12), M.tape, 0.02, -0.036, -0.152, head, Math.PI / 2, 0, 0);
        R(CY(0.026, 0.03, 0.06, 12), M.dark, -0.075, -0.028, -0.105, head, Math.PI / 2, 0, -0.45);
      }
    }

    // —— 手臂：烂袖上臂 + 护肘 + 绷带前臂 + 利爪手（喷吐者右臂变异粗壮）——
    const arm = (sx) => {
      const shoulder = new THREE.Group(); shoulder.position.set(sx * 0.255, 0.415, 0); torso.add(shoulder);
      R(SP(0.078, 10), isHaz ? M.suit : M.sleeve, 0, 0, 0, shoulder);
      R(CAP(0.070, 0.19, 12), isHaz ? M.suit : M.sleeve, 0, -0.16, 0.005, shoulder);
      if (!isHaz) { // 撕裂袖口垂布
        R(CO(0.052, 0.14, 5), M.sleeve, sx * 0.015, -0.31, 0.045, shoulder, 0.12, 0, sx * 0.08);
        R(BX(0.115, 0.08, 0.11), M.wrap, 0, -0.13, 0.01, shoulder, 0.03, 0, sx * 0.06);
      } else {
        R(CY(0.078, 0.080, 0.05, 12), M.tape, 0, -0.22, 0, shoulder);
        R(BX(0.14, 0.05, 0.14), M.vest, 0, -0.15, 0, shoulder);
      }
      const elbow = new THREE.Group(); elbow.position.set(0, -0.305, 0.01); elbow.rotation.x = isHaz ? -0.32 : -0.48; shoulder.add(elbow);
      const grow = (type === 'spitter' && sx > 0) ? 1.38 : 1.0;
      R(SP(0.070, 10), isHaz ? M.suit2 : M.skin2, 0, 0, 0, elbow, 0, 0, 0, grow, grow, grow);
      R(BX(0.12, 0.09, 0.125), M.dark, 0, 0.005, 0.012, elbow, 0, 0, 0, grow, grow, grow); // 护肘绑带
      R(CAP(0.056 * grow, 0.20, 12), isHaz ? M.suit : M.skin, 0, -0.14, 0, elbow, 0, 0, 0, grow, 1, grow);
      for (let k = 0; k < 3; k++) R(CY(0.059 * grow, 0.061 * grow, 0.036, 12), isHaz ? M.tape : (k === 1 ? M.gore : M.wrap), 0, -0.075 - k * 0.065, 0, elbow, k % 2 ? 0.10 : -0.08, 0, 0);
      if (type === 'spitter' && sx > 0) { R(SP(0.082, 12), M.skin, 0, -0.15, 0.02, elbow, 0, 0, 0, 1.0, 1.35, 1.0); for (let k = 0; k < 3; k++) R(SP(0.020, 8), M.glow, 0.055, -0.10 - k * 0.055, -0.035, elbow, 0, 0, 0, 1, 1, 0.6); }
      // 手掌 + 四指利爪 + 拇指
      const handMat = isHaz ? M.rubber : M.skin2;
      R(SP(0.052 * grow, 10), handMat, 0, -0.28, 0, elbow, 0, 0, 0, 0.88 * grow, 1.02, 0.72 * grow);
      if (!isHaz) R(BX(0.102 * grow, 0.06, 0.085), M.wrap, 0, -0.265, 0.0, elbow, 0, 0, 0);
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * 0.025 * grow, fl = type === 'runner' ? 0.13 : 0.10;
        R(CAP(0.0135 * grow, fl, 8), handMat, fx, -0.335 - fl * 0.36, -0.022, elbow, -0.48 - f * 0.04, 0, (f - 1.5) * 0.07);
        if (!isHaz) R(CO(0.011, 0.058, 6), M.bone, fx, -0.402 - fl * 0.42, -0.066, elbow, -0.95, 0, 0);
      }
      R(CAP(0.0145 * grow, 0.065, 8), handMat, sx * -0.047 * grow, -0.30, -0.018, elbow, -0.4, 0, sx * 0.62);
      if (!isHaz) R(CO(0.011, 0.045, 6), M.bone, sx * -0.064 * grow, -0.335, -0.04, elbow, -0.5, 0, sx * 0.7);
      return shoulder;
    };
    const lArm = arm(-1), rArm = arm(1);
    lArm.rotation.set(type === 'runner' ? 0.18 : 0.04, 0, 0.24);
    rArm.rotation.set(type === 'runner' ? -0.22 : -0.16, 0, -0.25);

    // —— 腿：残破长裤 / 防化服裤 + 护膝 + 作战靴（脚底精确贴地）——
    const leg = (sx) => {
      const hip = new THREE.Group(); hip.position.set(sx * 0.12, 0.96, 0); rig.add(hip);
      R(SP(0.092, 12), M.pants, 0, -0.02, 0, hip, 0, 0, 0, 1.0, 0.94, 0.96);
      R(CAP(0.086, 0.25, 12), M.pants, 0, -0.19, 0, hip, 0, 0, 0, 0.94, 1.0, 0.94);
      // 侧挂腿包 / 绑带
      if (isHaz) { R(BX(0.15, 0.036, 0.155), M.tape, 0, -0.22, 0, hip); R(BX(0.075, 0.13, 0.11), M.vest, sx * 0.105, -0.17, 0.02, hip, 0, 0, sx * -0.06); }
      else {
        R(BX(0.10, 0.17, 0.09), M.vest, sx * 0.10, -0.17, 0.015, hip, 0, 0, sx * -0.04); // 腿挂包
        R(BX(0.14, 0.035, 0.14), M.wrap, 0, -0.13, 0, hip, 0, 0, sx * 0.05);
        R(BX(0.135, 0.16, 0.026), M.sleeve, sx * -0.02, -0.22, -0.082, hip, 0.03, 0, sx * 0.07); // 破裤片
      }
      const knee = new THREE.Group(); knee.position.set(0, -0.39, 0.005); knee.rotation.x = 0.10; hip.add(knee);
      R(SP(0.075, 10), isHaz ? M.suit2 : M.skin2, 0, 0, 0, knee, 0, 0, 0, 1.0, 0.92, 0.94);
      R(BX(0.125, 0.115, 0.065), isHaz ? M.suit2 : M.dark, 0, 0.005, -0.062, knee, 0.06, 0, 0); // 护膝
      R(CAP(0.071, 0.30, 12), M.pants, 0, -0.245, 0.006, knee, 0, 0, 0, 0.92, 1.0, 0.94);
      // 裤脚塞进靴筒 / 防化服橡胶靴
      R(CY(0.070, 0.078, 0.085, 12), isHaz ? M.rubber : M.dark, 0, -0.405, 0.006, knee);
      R(BX(0.132, 0.04, 0.145), isHaz ? M.tape : M.dark, 0, -0.395, 0.006, knee);
      if (!isHaz) { R(BX(0.11, 0.17, 0.025), M.pants, 0, -0.24, 0.082, knee, -0.05, 0, 0.04); R(BX(0.09, 0.12, 0.02), M.pants, sx * 0.04, -0.26, -0.068, knee, 0.04, 0, -0.05); }
      // 战术靴：靴筒 + 鞋面 + 厚底 + 包头
      R(BX(0.118, 0.115, 0.17), isHaz ? M.rubber : M.dark, 0, -0.468, -0.018, knee);
      R(BX(0.122, 0.082, 0.265), isHaz ? M.rubber : M.skin2, 0, -0.528, -0.072, knee, 0.04, 0, 0);
      R(SP(0.066, 10), isHaz ? M.rubber : M.dark, 0, -0.53, -0.19, knee, 0, 0, 0, 0.92, 0.62, 0.9);
      R(BX(0.130, 0.030, 0.285), M.dark, 0, -0.565, -0.07, knee);
      R(BX(0.118, 0.022, 0.11), M.dark, 0, -0.495, -0.09, knee, 0.3, 0, 0); // 鞋带区
      return hip;
    };
    const lLeg = leg(-1), rLeg = leg(1);
    lLeg.rotation.x = 0.04; rLeg.rotation.x = -0.03;

    const parts = { torso, head, lArm, rArm, lLeg, rLeg, rest: { torso: torso.rotation.clone(), lArm: lArm.rotation.clone(), rArm: rArm.rotation.clone(), lLeg: lLeg.rotation.clone(), rLeg: rLeg.rotation.clone() } };
    const mergeNode = (grp) => {
      for (const c of [...grp.children]) if (c.isGroup) mergeNode(c);
      const byMat = new Map(); const originals = [];
      for (const c of grp.children) {
        if (!c.isMesh) continue;
        c.updateMatrix();
        const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        g.applyMatrix4(c.matrix);
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
        if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(g); originals.push(c);
      }
      for (const c of originals) grp.remove(c);
      for (const [m, gs] of byMat) {
        const merged = gs.length > 1 ? BGU.mergeGeometries(gs, false) : gs[0];
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = true; grp.add(mesh);
      }
    };
    mergeNode(rig);
    model.scale.setScalar(1);
    return { model, parts };
  }

  // ---- 全手工机械机器人：纯 Three.js 几何体拼装的战斗机器人（不依赖任何外部模型/贴图/骨骼动画）----
  buildUnit(type, spec) {
    if (type === 'walker' || type === 'runner' || type === 'hazmat' || type === 'spitter') return this.buildInfected(type, spec);
    const model = new THREE.Group(), rig = new THREE.Group();
    const sc = (spec.height || 1.78) / 1.86;
    rig.scale.setScalar(sc); rig.position.y = -0.08 * sc;
    model.add(rig);
    const pal = {
      walker: { armor: 0x707d66, plate: 0x373d32, dark: 0x1c201e, eye: 0xff4a22, trim: 0xff8a3a },
      runner: { armor: 0x838773, plate: 0x57241f, dark: 0x201e1c, eye: 0xffd23a, trim: 0xffb020 },
      hazmat: { armor: 0xbf9330, plate: 0x5c4a1c, dark: 0x22201a, eye: 0x7fe9ff, trim: 0x5fd8ff },
      spitter: { armor: 0x74854a, plate: 0x384223, dark: 0x1c2116, eye: 0xc8ff2e, trim: 0xb6ff2e },
      panzer: { armor: 0x4f6276, plate: 0x262f3a, dark: 0x171b21, eye: 0xff7a2a, trim: 0xff6a20 },
      brute:  { armor: 0x7f4532, plate: 0x3d211a, dark: 0x1c1513, eye: 0xff3a12, trim: 0xff4a1a },
      sentinel: { armor: 0x3d4850, plate: 0x1f272d, dark: 0x11161a, eye: 0xa9622e, trim: 0x74402a },
      elite_gatekeeper: { armor: 0xc98a3a, plate: 0x6a3d1a, dark: 0x1f1913, eye: 0xffd27a, trim: 0xffb347 },
      vigna: { armor: 0xa03b32, plate: 0x4a1f1b, dark: 0x1a1010, eye: 0xffe08a, trim: 0xffc24a },
    }[type] || { armor: 0x7a876c, plate: 0x3d4438, dark: 0x1e2220, eye: 0xff3a12, trim: 0xff7a2a };
    const vary = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return c.getHex(); };
    const toneF = 0.88 + Math.random() * 0.22;
    const mat = (hex, em, rough, metal, texKind) => new THREE.MeshStandardMaterial({ color: vary(hex, toneF), map: grimeTex(texKind), roughness: Math.max(0.38, rough - 0.16), metalness: Math.min(0.92, metal + 0.14), envMapIntensity: 1.28, emissive: hex, emissiveIntensity: em, fog: false });
    const M = {
      armor: mat(pal.armor, 0.10, 0.62, 0.38, 'mech'),
      plate: mat(pal.plate, 0.08, 0.66, 0.46, 'mech'),
      dark: mat(pal.dark, 0.04, 0.68, 0.58, 'mech'),
      cloth: mat(pal.plate, 0.20, 0.86, 0.18, 'cloth'),
    };
    const HZ = hazardMat();
    // BUILD 63：附灵智械光学传感器收敛为极克制暗琥珀 / 锈红微光（不再刺眼霓虹）；其他重装单位保持原样
    const glowMat = type === 'sentinel'
      ? new THREE.MeshStandardMaterial({ color: 0x3a2014, emissive: 0xb86a32, emissiveIntensity: 0.82, roughness: 0.36, metalness: 0.25, envMapIntensity: 1.1, fog: false })
      : new THREE.MeshBasicMaterial({ color: pal.eye, fog: false, toneMapped: false });
    const trimMat = type === 'sentinel'
      ? new THREE.MeshStandardMaterial({ color: 0x261711, emissive: 0x7a3c24, emissiveIntensity: 0.42, roughness: 0.48, metalness: 0.4, envMapIntensity: 1.0, fog: false })
      : new THREE.MeshBasicMaterial({ color: pal.trim, fog: false, toneMapped: false });
    const R = (geo, m, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o; };
    const B = (w, h, d) => {
      const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; const k = 1.15;
      for (let i = 0; i < uv.count; i++) {
        const f = (i / 4) | 0; let su, sv;
        if (f < 2) { su = d; sv = h; } else if (f < 4) { su = w; sv = d; } else { su = w; sv = h; }
        uv.setXY(i, uv.getX(i) * su * k, uv.getY(i) * sv * k);
      }
      return g;
    };
    const CY = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
    const bulky = type === 'brute' ? 1.42 : (type === 'vigna' ? 1.52 : (type === 'elite_gatekeeper' ? 1.34 : (type === 'panzer' || type === 'hazmat' ? 1.13 : (type === 'spitter' ? 1.18 : 0.96))));
    const lean = type === 'runner' ? 0.88 : 1;
    // 骨盆 / 机械腰
    R(B(0.34 * bulky * lean, 0.16, 0.24 * bulky), M.plate, 0, 0.94, 0, rig);
    R(CY(0.11 * bulky, 0.11 * bulky, 0.10, 10), M.dark, 0, 1.05, 0, rig);
    R(B(0.10, 0.12, 0.03), trimMat, 0, 0.95, -0.135 * bulky, rig).userData.isGlow = true;
    // 胸腔
    const torso = new THREE.Group(); torso.position.set(0, 1.08, 0); torso.rotation.x = -0.10; rig.add(torso);
    R(CY(0.13 * bulky, 0.16 * bulky, 0.18, 12), M.dark, 0, 0.10, 0, torso);
    R(B(0.50 * bulky * lean, 0.34, 0.28 * bulky), M.armor, 0, 0.35, 0, torso);
    R(B(0.40 * bulky * lean, 0.24, 0.07), M.plate, 0, 0.37, -0.155 * bulky, torso);
    R(B(0.16 * bulky, 0.10, 0.05), M.dark, 0, 0.37, -0.195 * bulky, torso);
    R(new THREE.SphereGeometry(0.055, 10, 8), glowMat, 0, 0.37, -0.20 * bulky, torso).userData.isGlow = true;
    R(B(0.42 * bulky, 0.10, 0.26 * bulky), M.plate, 0, 0.555, 0, torso);
    // 背包动力炉
    R(B(0.32 * bulky, 0.30, 0.16), M.plate, 0, 0.36, 0.205 * bulky, torso);
    for (const sx of [-1, 1]) { R(CY(0.05, 0.06, 0.28, 8), M.dark, sx * 0.11 * bulky, 0.44, 0.33 * bulky, torso, 0.22, 0, 0); R(B(0.035, 0.03, 0.035), trimMat, sx * 0.11 * bulky, 0.59, 0.36 * bulky, torso).userData.isGlow = true; }
    R(B(0.16 * bulky, 0.045, 0.02), trimMat, 0, 0.33, 0.29 * bulky, torso).userData.isGlow = true;
    if (type === 'spitter') { const tk = R(CY(0.14, 0.14, 0.40, 12), mat(0xa4c84a, 0.55, 0.4, 0.2, 'cloth'), 0, 0.20, 0.30, torso); tk.rotation.z = 0.2; R(new THREE.SphereGeometry(0.07, 10, 8), glowMat, 0.07, 0.16, 0.30, torso).userData.isGlow = true; }
    if (type === 'hazmat') R(B(0.36 * bulky, 0.36, 0.20), mat(0xb08a2e, 0.3, 0.55, 0.25, 'armor'), 0, 0.36, 0.24, torso);
    // 胸口侧面散热栅 + 工业警示条 + 液压管线
    for (const sx of [-1, 1]) {
      for (let k2 = -1; k2 <= 1; k2++) R(B(0.028, 0.036, 0.055), M.dark, sx * 0.225 * bulky * lean, 0.30 + k2 * 0.055, -0.125 * bulky, torso);
      R(CY(0.018, 0.018, 0.26, 6), M.dark, sx * 0.165 * bulky, 0.12, -0.10 * bulky, torso, 0.12, 0, sx * 0.28);
    }
    R(B(0.30 * bulky * lean, 0.048, 0.025), HZ, 0, 0.238, -0.148 * bulky, torso);
    // 肩甲（双层斜切装甲板 + 指示灯）
    for (const sx of [-1, 1]) {
      const pad = new THREE.Group(); pad.position.set(sx * 0.31 * bulky * lean, 0.50, 0); torso.add(pad); pad.rotation.z = -sx * 0.24;
      R(B(0.24 * bulky, 0.10, 0.30 * bulky), M.armor, 0, 0.02, 0, pad);
      R(B(0.20 * bulky, 0.09, 0.25 * bulky), M.plate, sx * 0.03, -0.08, 0, pad);
      R(B(0.07, 0.02, 0.03), trimMat, 0, 0.075, -0.12 * bulky, pad).userData.isGlow = true;
      if (type === 'brute') R(new THREE.ConeGeometry(0.05, 0.22, 6), M.plate, sx * 0.06, 0.14, 0, pad, 0, 0, -sx * 0.35);
    }
    // 机械头颅：方形头盔 + 发光目镜带 + 下颚护板 + 天线
    const head = new THREE.Group(); head.position.set(0, 0.67, -0.015); torso.add(head);
    R(CY(0.055, 0.065, 0.09, 8), M.dark, 0, -0.075, 0, head);
    R(B(0.24, 0.21, 0.25), M.armor, 0, 0.045, 0, head);
    R(B(0.19, 0.065, 0.035), M.dark, 0, 0.055, -0.13, head);
    R(B(0.155, 0.030, 0.02), glowMat, 0, 0.055, -0.15, head).userData.isGlow = true;
    if (type === 'runner') { R(B(0.034, 0.11, 0.21), M.plate, 0, 0.19, 0.02, head); R(B(0.10, 0.022, 0.02), trimMat, 0, 0.105, -0.14, head).userData.isGlow = true; }
    if (type === 'spitter') { R(B(0.15, 0.075, 0.11), M.plate, 0, -0.005, -0.165, head); R(CY(0.032, 0.04, 0.16, 8), M.dark, 0.09, 0.05, -0.18, head, 1.2, 0, 0); }
    if (type === 'brute') { R(B(0.06, 0.09, 0.20), M.plate, 0, 0.185, -0.02, head); }
    if (type === 'hazmat') {
      R(B(0.27, 0.24, 0.27), M.armor, 0, 0.03, 0, head);
      R(CY(0.075, 0.075, 0.04, 14), glowMat, 0, 0.05, -0.15, head, Math.PI / 2, 0, 0).userData.isGlow = true;
      R(CY(0.075, 0.08, 0.05, 14), M.dark, 0, 0.05, -0.125, head, Math.PI / 2, 0, 0);
    } else {
      R(B(0.14, 0.07, 0.05), M.dark, 0, -0.03, -0.125, head);
      for (let i = -1; i <= 1; i++) R(B(0.022, 0.045, 0.02), M.plate, i * 0.045, -0.03, -0.155, head);
    }
    R(CY(0.008, 0.008, 0.20, 6), M.dark, 0.105, 0.20, 0.04, head);
    R(B(0.025, 0.025, 0.025), trimMat, 0.105, 0.30, 0.04, head).userData.isGlow = true;
    if (type === 'brute' || type === 'panzer') R(B(0.28, 0.07, 0.24), M.plate, 0, 0.175, 0, head);
    // 机械臂（球形关节 + 液压上臂 + 装甲前臂 + 机械爪）
    const arm = (sx) => {
      const shoulder = new THREE.Group(); shoulder.position.set(sx * 0.325 * bulky * lean, 0.46, 0); torso.add(shoulder);
      R(new THREE.SphereGeometry(0.085 * bulky, 10, 8), M.dark, 0, 0, 0, shoulder);
      R(CY(0.062 * bulky, 0.058 * bulky, 0.28, 10), M.plate, 0, -0.15, 0, shoulder);
      R(B(0.15 * bulky, 0.16, 0.16 * bulky), M.armor, 0, -0.15, 0, shoulder);
      const elbow = new THREE.Group(); elbow.position.set(0, -0.33, 0); shoulder.add(elbow);
      R(new THREE.SphereGeometry(0.07 * bulky, 10, 8), M.dark, 0, 0, 0, elbow);
      R(B(0.135 * bulky, 0.27, 0.145 * bulky), M.armor, 0, -0.16, 0, elbow);
      R(B(0.10, 0.13, 0.03), trimMat, 0, -0.14, -0.082 * bulky, elbow).userData.isGlow = true;
      R(B(0.142 * bulky, 0.042, 0.03), HZ, 0, -0.035, -0.079 * bulky, elbow);
      for (let f = -1; f <= 1; f++) R(B(0.035, 0.11, 0.045), M.plate, f * 0.042, -0.345, -0.025, elbow, -0.18 * (f === 0 ? 0 : 1), 0, 0);
      if (sx > 0 && type === 'sentinel') {
        // 智械哨兵：右臂集成式能量步枪（枪管 / 散热孔 / 蓝色能量槽 / 瞄具）
        const gun = new THREE.Group(); gun.position.set(0, -0.30, -0.06); elbow.add(gun);
        R(B(0.105, 0.14, 0.42), M.dark, 0, 0, -0.17, gun);
        R(B(0.075, 0.075, 0.30), M.armor, 0, 0.075, -0.19, gun);
        R(CY(0.028, 0.032, 0.34, 10), M.plate, 0, 0, -0.48, gun, Math.PI / 2, 0, 0);
        R(CY(0.042, 0.042, 0.08, 12), M.dark, 0, 0, -0.66, gun, Math.PI / 2, 0, 0);
        for (let k = 0; k < 3; k++) R(B(0.025, 0.02, 0.075), trimMat, 0.052 - k * 0.052, 0.086, -0.16, gun).userData.isGlow = true;
        R(B(0.055, 0.026, 0.16), trimMat, 0, 0.018, -0.34, gun).userData.isGlow = true;
        R(B(0.050, 0.045, 0.13), M.armor, 0, 0.13, -0.19, gun);
        R(CY(0.024, 0.024, 0.055, 10), M.plate, 0.085, -0.005, 0.02, gun, 0, 0, Math.PI / 2);
      }
      if (sx < 0) {
        if (type === 'panzer') { const sh = new THREE.Group(); sh.position.set(-0.06, -0.15, -0.24); elbow.add(sh); R(B(0.48, 0.62, 0.05), M.armor, 0, 0, 0, sh); R(B(0.32, 0.06, 0.025), trimMat, 0, 0.18, -0.03, sh).userData.isGlow = true; }
        if (type === 'brute') { for (let i = 0; i < 3; i++) R(new THREE.ConeGeometry(0.03, 0.15, 6), mat(0xd8cdb4, 0.4, 0.6, 0.3, 'armor'), -0.05 + i * 0.05, -0.36, -0.06, elbow, Math.PI, 0, 0); }
      }
      if (sx > 0 && type === 'panzer') {
        const gun = new THREE.Group(); gun.position.set(0, -0.30, -0.06); elbow.add(gun);
        R(CY(0.09, 0.10, 0.34, 12), M.dark, 0, 0, -0.16, gun, Math.PI / 2, 0, 0);
        for (let i = 0; i < 3; i++) R(CY(0.024, 0.024, 0.46, 6), M.plate, Math.cos(i * 2.094) * 0.048, Math.sin(i * 2.094) * 0.048, -0.42, gun, Math.PI / 2, 0, 0);
        R(B(0.10, 0.07, 0.045), trimMat, 0, 0, -0.10, gun).userData.isGlow = true;
      }
      return shoulder;
    };
    const lArm = arm(-1), rArm = arm(1); lArm.rotation.x = -0.18; lArm.rotation.z = 0.08; rArm.rotation.x = -0.26; rArm.rotation.z = -0.10;
    // 机械腿（护膝 + 液压杆 + 厚底机械足）
    const leg = (sx) => {
      const hip = new THREE.Group(); hip.position.set(sx * 0.13 * bulky * lean, 0.96, 0); rig.add(hip);
      R(new THREE.SphereGeometry(0.085 * bulky, 10, 8), M.dark, 0, 0, 0, hip);
      R(B(0.175 * bulky, 0.34, 0.19 * bulky), M.armor, 0, -0.22, 0, hip);
      R(B(0.12, 0.22, 0.05), M.plate, 0, -0.22, -0.105 * bulky, hip);
      const knee = new THREE.Group(); knee.position.set(0, -0.44, 0); hip.add(knee);
      R(B(0.16 * bulky, 0.12, 0.10), M.plate, 0, 0.0, -0.075 * bulky, knee);
      R(B(0.145 * bulky, 0.32, 0.16 * bulky), M.armor, 0, -0.19, 0, knee);
      R(CY(0.045, 0.045, 0.22, 8), M.dark, 0, -0.19, 0.095 * bulky, knee);
      R(B(0.17 * bulky, 0.10, 0.32 * bulky), M.plate, 0, -0.39, -0.055, knee);
      R(B(0.10, 0.025, 0.06), trimMat, 0, -0.44, -0.20 * bulky, knee).userData.isGlow = true;
      return hip;
    };
    const lLeg = leg(-1), rLeg = leg(1);
    // 智械哨兵 / 暴君额外装甲层次：侧裙甲、颈护板、背部散热器
    if (type === 'sentinel' || type === 'brute') {
      for (const sx of [-1, 1]) {
        R(B(0.07, 0.21, 0.23), M.armor, sx * (type === 'brute' ? 0.28 : 0.21), 0.94, 0, rig, 0, 0, sx * 0.12);
        R(B(0.026, 0.14, 0.16), M.plate, sx * (type === 'brute' ? 0.325 : 0.255), 0.93, 0, rig);
        R(B(0.035, 0.035, 0.035), trimMat, sx * (type === 'brute' ? 0.34 : 0.27), 1.0, -0.09, rig).userData.isGlow = true;
      }
      R(B(0.11, 0.10, 0.24), M.plate, 0, 0.70, 0.06, torso);
      for (let k = 0; k < 3; k++) R(B(0.02, 0.11, 0.045), M.dark, -0.04 + k * 0.04, 0.77, 0.16, torso);
      if (type === 'sentinel') { for (const sx of [-1, 1]) R(new THREE.ConeGeometry(0.035, 0.15, 6), M.armor, sx * 0.10, 0.75, 0.02, torso, 0, 0, sx * 0.25); }
      R(B(0.30, 0.035, 0.03), trimMat, 0, 0.50, -0.16, torso).userData.isGlow = true;
    }
    const parts = { torso, head, lArm, rArm, lLeg, rLeg, rest: { torso: torso.rotation.clone(), lArm: lArm.rotation.clone(), rArm: rArm.rotation.clone(), lLeg: lLeg.rotation.clone(), rLeg: rLeg.rotation.clone() } };
    // 合并每个刚性关节节点内的静态网格（按材质分组），显著降低 draw call、保证手机端帧率
    const mergeNode = (grp) => {
      for (const c of [...grp.children]) if (c.isGroup) mergeNode(c);
      const byMat = new Map(); const originals = [];
      for (const c of grp.children) {
        if (!c.isMesh) continue;
        c.updateMatrix();
        const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        g.applyMatrix4(c.matrix);
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
        if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(g); originals.push(c);
      }
      for (const c of originals) grp.remove(c);
      for (const [m, gs] of byMat) {
        const merged = gs.length > 1 ? BGU.mergeGeometries(gs, false) : gs[0];
        if (!merged) continue;
        grp.add(new THREE.Mesh(merged, m));
      }
    };
    mergeNode(rig);
    return { model, parts };
  }

  // BUILD 68.5：开局加载预创建敌人对象池（每类共享 proto 的几何体/材质，clone 出独立骨骼节点），战斗中零 new 网格/材质
  preload(scene) {
    const POOL_COUNTS = { walker: 12, runner: 10, hazmat: 5, spitter: 4, panzer: 4, sentinel: 5, brute: 2, elite_gatekeeper: 1, vigna: 1, wraith: 2 };
    this._warm = []; this._pool = {}; this._poolAll = []; this._poolCounts = {}; this._poolSpawns = 0; this._poolExhausted = 0; this._poolDyingReuse = 0; this._poolFullSkips = 0; this._poolLastWarning = null; this._poolLastWarnTime = 0; this._haloMats = {};
    for (const t of Object.keys(ENEMY_TYPES)) {
      const spec = ENEMY_TYPES[t];
      const proto = this.buildUnit(t, spec);
      // 给可动关节命名，clone 后按名字重绑 parts；记录每关节初始旋转供池复用重置
      proto.baseRots = {};
      for (const k of Object.keys(proto.parts)) {
        const pt = proto.parts[k];
        if (pt && pt.isObject3D) { pt.name = 'part_' + k; proto.baseRots[k] = pt.rotation.clone(); }
      }
      proto.model.visible = false; proto.model.position.set(0, -60, 0); scene.add(proto.model); this._warm.push(proto.model);
      const n = POOL_COUNTS[t] || 2;
      this._poolCounts[t] = n; this._pool[t] = [];
      const v = spec.variant;
      let haloMat = null;
      if (v && v.halo && this.flashTex && !this._haloMats[t]) {
        haloMat = new THREE.SpriteMaterial({ map: this.flashTex, color: v.halo, transparent: true, opacity: v.haloOp ?? 0.24, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
        this._haloMats[t] = haloMat;
      } else haloMat = this._haloMats[t] || null;
      for (let i = 0; i < n; i++) {
        const model = proto.model.clone(true);
        const parts = { rest: {} };
        for (const k of Object.keys(proto.baseRots)) {
          const pt = model.getObjectByName('part_' + k);
          if (pt) { parts[k] = pt; parts.rest[k] = proto.baseRots[k].clone(); }
        }
        const root = new THREE.Group(); root.add(model); root.visible = false; root.position.set(0, -60, 0); scene.add(root);
        let bar = null, fill = null;
        if (!spec.flying) {
          bar = new THREE.Group();
          const bg = new THREE.Mesh(this.barBgGeo, this.barBgMat);
          fill = new THREE.Mesh(this.barFillGeo, spec.boss ? this.barBossMat : this.barFillMat);
          fill.position.z = 0.005; bar.add(bg, fill); bar.visible = false;
          bar.position.set(0, spec.height + 0.28, 0); root.add(bar);
        }
        const ao = new THREE.Mesh(this.aoGeo, this.aoMat); ao.rotation.x = -Math.PI / 2; ao.renderOrder = 1; ao.visible = false;
        const asc = spec.radius * (spec.flying ? 2.6 : 4.4); ao.scale.set(asc * 0.01, asc * 0.01, 1); ao.userData.asc = asc; scene.add(ao);
        let halo = null;
        if (v && v.halo && haloMat) {
          halo = new THREE.Sprite(haloMat); halo.scale.setScalar((v.haloSize || 1.1) * 1.25); halo.position.set(0, v.haloY ?? spec.height * 0.8, 0); halo.visible = false; root.add(halo);
        }
        const unit = {
          type: t, spec, root, model, parts, bar, fill, ao, halo, laserLine: null,
          _outline: null, _hl: false, _baseSpec: spec,
          _sniperSpec: Object.assign({}, spec, { range: 66, detectRange: 80, prefMin: 30, prefMax: 48 }),
          active: false, alive: false, baseY: 0, holdRect: null,
        };
        this._ensureOutline(unit); // 开局预创建描边网格，战斗中不再 new Mesh
        this._pool[t].push(unit); this._poolAll.push(unit);
      }
    }
  }

  _recycleUnit(e) {
    if (!e) return;
    e.active = false; e.alive = false;
    if (e.root) e.root.visible = false;
    if (e.ao) { e.ao.visible = false; }
    this._releaseLaser(e);
    if (e.laserLine) e.laserLine = null;
    if (e._outline) { for (const m of e._outline.outer) m.visible = false; for (const m of e._outline.inner) m.visible = false; }
    e._hl = false;
  }

  spawn(type, x, z, wave = 1, opts = null) {
    const baseSpec = ENEMY_TYPES[type];
    const pool = this._pool && this._pool[type];
    let e = null;
    if (pool) {
      for (const u of pool) if (!u.active) { e = u; break; }
      if (!e) { // 池满：优先复用正在播放死亡动画的单元；否则跳过并记 warning，绝不覆盖仍存活的敌人
        e = pool.find(u => !u.alive) || null; this._poolExhausted++;
        if (e) {
          this._poolDyingReuse++;
          const di = this.dying.indexOf(e); if (di >= 0) this.dying.splice(di, 1);
        } else {
          // BUILD 68.7.4：对象池饱和保护 —— 场上仍活着的 pool[0] 不再被覆盖；跳过本次生成并告警
          const aliveCount = pool.filter(u => u.alive).length;
          this._poolFullSkips++;
          this._poolLastWarning = { type, poolSize: pool.length, aliveCount, activeCount: pool.filter(u => u.active).length, skipped: this._poolFullSkips, at: +performance.now().toFixed(1), protectedPool0Alive: !!(pool[0] && pool[0].alive) };
          const now = performance.now();
          if (now - (this._poolLastWarnTime || 0) > 400) {
            this._poolLastWarnTime = now;
            console.warn('[EnemyPool] saturated for', type, '— skip spawn to protect living enemies', { poolSize: pool.length, aliveCount, totalSkips: this._poolFullSkips });
          }
          return null;
        }
      }
    }
    if (!e) return null;
    const useSniper = !!(opts && opts.sniper);
    const spec = useSniper ? e._sniperSpec : e._baseSpec;
    const baseY = (opts && Number.isFinite(opts.baseY)) ? opts.baseY : 0;
    const root = e.root, model = e.model, parts = e.parts, bar = e.bar, ao = e.ao;
    // 彻底重置复用状态（位置/血量/动作/朝向/缩放/死亡翻转/激光/特效）
    root.visible = true; root.position.set(x, baseY + (spec.floatY || 0), z); root.rotation.set(0, 0, 0); root.scale.setScalar(0.01);
    model.visible = true; model.position.set(0, 0, 0); model.rotation.set(0, 0, 0); model.scale.setScalar(1);
    for (const k of Object.keys(parts.rest)) { const pt = parts[k]; if (pt && pt.rotation) pt.rotation.copy(parts.rest[k]); }
    if (model.getObjectByName('part_minigun')) { /* 旋转保留由 animate 重置 */ }
    if (bar) { bar.visible = false; bar.rotation.set(0, 0, 0); bar.position.set(0, spec.height + 0.28, 0); if (e.fill) { e.fill.scale.x = 1; e.fill.visible = true; } }
    if (ao) { ao.visible = true; const asc = ao.userData.asc; ao.scale.set(asc * 0.01, asc * 0.01, 1); ao.position.set(x, baseY + 0.079, z); }
    if (e.halo) { e.halo.visible = true; e.halo.scale.setScalar((spec.variant.haloSize || 1.1) * 1.25); }
    if (e._outline) { for (const m of e._outline.outer) m.visible = false; for (const m of e._outline.inner) m.visible = false; }
    // 狙击手激光预警线
    let laserLine = null;
    if (spec.laser) { const L = this.lasers.find(l => !l.used); if (L) { L.used = true; laserLine = L; L.line.material.color.setHex(spec.laserColor || 0xff2a20); L.line.material.opacity = 0.8; L.line.visible = false; } }
    const hpMul = 1 + (wave - 1) * 0.09;
    const maxHp = Math.round(spec.hp * (spec.boss ? 1 + (wave - 1) * 0.12 : hpMul));
    // BUILD 68.7.7：对象池复用代数 —— 供无人机索敌记忆校验，避免旧目标死亡后池复用误锁新敌人
    this._spawnSeq = (this._spawnSeq || 0) + 1;
    const spawnSeq = this._spawnSeq;
    Object.assign(e, {
      spawnSeq,
      type, spec, root, model, parts, bar, fill: e.fill, ao, halo: e.halo, laserLine,
      x, z, y: baseY + (spec.floatY || 0), baseY, holdRect: (opts && opts.holdRect) ? { ...opts.holdRect } : null,
      yaw: 0, hp: maxHp, maxHp, radius: spec.radius, height: spec.height, alive: true, active: true,
      state: 'spawn', stateT: 0.10 + Math.random() * 0.08, fireT: 0, burstLeft: 0, shotsLeft: 0,
      cd: 0.6 + Math.random() * 1.2, phase: Math.random() * 6, moveAmt: 0, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0,
      spawnT: 0, aimPitch: 0, walkT: 0, strafeOff: 7 + Math.random() * 8, targetOffX: 0, targetOffZ: 0,
      slow: 1, dead: false, hpShowT: 0, stunT: 0, spin: 0, baked: false, awake: !!spec.boss,
      chargeCd: spec.charge ? 2.4 : 0, chargeDirX: 0, chargeDirZ: 0, hasHit: false, placeholder: !!spec.placeholder,
      mixer: null, baseAction: null, attackAction: null, deathClips: null,
      _hl: false, _outline: e._outline,
    });
    if (e.halo) e.haloOp = Math.min(0.34, (spec.variant.haloOp ?? 0.2) * 1.25);
    this.enemies.push(e); this._poolSpawns++;
    return e;
  }

  getPoolDebug() {
    return {
      counts: { ...this._poolCounts }, total: this._poolAll ? this._poolAll.length : 0,
      active: this._poolAll ? this._poolAll.filter(u => u.active).length : 0,
      spawnedFromPool: this._poolSpawns || 0, exhaustedReuse: this._poolExhausted || 0,
      dyingReuse: this._poolDyingReuse || 0, fullSkips: this._poolFullSkips || 0,
      lastFullWarning: this._poolLastWarning || null, saturationProtection: '68.7.4: never overwrite alive pool[0]; reuse dying unit or skip+warning',
      sharedProtoGeometryMode: 'clone(true) · geometry/material shared',
    };
  }

  spawnWave(wave, playerPos) {
    // 前期减负：第 1 波只有 4 只，之后缓慢增长；行尸为主，特殊感染者逐波解锁
    const count = Math.min(24, 4 + Math.floor(wave * 1.15));
    const bossCount = (wave >= 4 && wave % 4 === 0) ? 1 + Math.floor((wave - 4) / 8) : 0;
    const list = [];
    for (let i = 0; i < bossCount; i++) list.push('brute');
    const rest = count - bossCount;
    let panzers = 0, hazmats = 0, sentinelCap = 0;
    for (let i = 0; i < rest; i++) {
      const r = Math.random();
      let type = 'walker';
      if (wave === 1) type = r < 0.8 ? 'walker' : 'runner';
      else if (wave === 2) type = r < 0.52 ? 'walker' : (r < 0.74 ? 'runner' : (r < 0.86 ? 'spitter' : 'sentinel'));
      else if (wave === 3) type = r < 0.40 ? 'walker' : (r < 0.60 ? 'runner' : (r < 0.74 ? 'spitter' : (r < 0.86 ? 'sentinel' : 'hazmat')));
      else {
        if (r < 0.26) type = 'walker';
        else if (r < 0.46) type = 'runner';
        else if (r < 0.62) type = 'spitter';
        else if (r < 0.78) type = 'sentinel';
        else if (r < 0.91) type = 'hazmat';
        else type = 'panzer';
      }
      if (type === 'panzer') { if (panzers >= Math.min(3, 1 + Math.floor((wave - 4) / 2))) type = 'walker'; else panzers++; }
      if (type === 'hazmat') { if (hazmats >= 1 + Math.floor(wave / 3)) type = 'walker'; else hazmats++; }
      if (type === 'sentinel') { if (sentinelCap >= Math.min(4, 1 + Math.floor(wave / 2))) type = 'walker'; else sentinelCap++; }
      list.push(type);
    }
    // 候选出生点：直接在玩家正前方 10~26m 的空地上动态取点（带视线遮挡检测），保证一出生就在画面里
    const yaw = playerPos.yaw || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw); // 前向
    const rx = Math.cos(yaw), rz = -Math.sin(yaw); // 右向
    const camX = playerPos.x, camZ = playerPos.z, camY = (playerPos.y || 0) + 1.5;
    const clearLOS = (x, z) => { const dx = x - camX, dz = z - camZ, d = Math.hypot(dx, dz); if (d < 1) return false; for (const h of [0.8, 1.4]) { const t = raycastWorld(this.cols, camX, camY, camZ, dx / d, (h - camY) / d, dz / d, d); if (t < d - 1.0) return false; } return true; };
    const gen = [], seen = new Set();
    // 以玩家为中心、15~38m 的环形区域分散取点（全方向），避免一窝蜂堆在正前方
    for (const ang0 of [0, Math.PI, -Math.PI / 2, Math.PI / 2, 0.78, -0.78, 2.35, -2.35]) {
      for (const d of [15, 22, 29, 37]) {
        const ang = ang0 + d * 0.13, ca = Math.cos(ang), sa = Math.sin(ang);
        const x = camX + (fx * ca + rx * sa) * d, z = camZ + (fz * ca + rz * sa) * d;
        const key = Math.round(x / 4) + '_' + Math.round(z / 4); if (seen.has(key)) continue; seen.add(key);
        if (x < -99 || x > 99 || z < -99 || z > 99) continue;
        if (this.collidesAt(x, z, 0.55, 0, 1.7)) continue;
        gen.push({ x, z });
      }
    }
    let pool = gen;
    if (pool.length < list.length) {
      const more = this.world.spawnPoints.filter(p => { const ddx = p.x - camX, ddz = p.z - camZ, d = Math.hypot(ddx, ddz); const dot = (ddx * fx + ddz * fz) / (d || 1); return d > 8 && d < 46 && dot > 0.2 && !this.flow.isBlocked(p.x, p.z) && clearLOS(p.x, p.z); });
      pool = pool.concat(more);
    }
    if (pool.length < list.length) pool = pool.concat(this.world.spawnPoints.filter(p => { const d = Math.hypot(p.x - camX, p.z - camZ); return d > 8 && d < 46 && !this.flow.isBlocked(p.x, p.z); }));
    if (!pool.length) pool = this.world.spawnPoints.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    let pi = 0;
    const picked = [];
    list.forEach((type, idx) => {
      let p = null;
      for (let tries = 0; tries < pool.length; tries++) {
        const cand = pool[pi++ % pool.length];
        if (picked.every(q => Math.hypot(q.x - cand.x, q.z - cand.z) > 6)) { p = cand; break; }
      }
      if (!p) p = pool[pi++ % pool.length];
      picked.push(p);
      let x = p.x + (Math.random() - 0.5) * 1.6, z = p.z + (Math.random() - 0.5) * 1.6;
      if (this.collidesAt(x, z, ENEMY_TYPES[type].radius + 0.1, 0, 1.6)) { x = p.x; z = p.z; }
      const e = this.spawn(type, x, z, wave);
      e.stateT += idx * 0.06;
      if (wave === 1 && idx < 2) e.awake = true; // 开局先来一两只，其余在区域里游荡、发现你再靠近
    });
    return list.length;
  }

  getAlive() { let n = 0; for (const e of this.enemies) if (e.alive) n++; return n; }
  getBoss() { for (const e of this.enemies) if (e.alive && e.spec.boss) return e; return null; }

  // ---- 玩家射击检测 ----
  raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    let best = null, bestT = maxDist;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const cy = e.root.position.y;
      let t, part;
      if (e.spec.flying) {
        t = raySphere(ox, oy, oz, dx, dy, dz, e.x, cy, e.z, 0.72);
        if (t >= 0 && t < bestT) { bestT = t; best = { enemy: e, t, part: 'body' }; }
        continue;
      }
      // 头部
      const th = raySphere(ox, oy, oz, dx, dy, dz, e.x, cy + e.spec.headY, e.z, e.spec.headR * 1.12);
      // 身体（两球）
      const r = e.spec.radius;
      const tb1 = raySphere(ox, oy, oz, dx, dy, dz, e.x, cy + e.height * 0.34, e.z, r * 1.1);
      const tb2 = raySphere(ox, oy, oz, dx, dy, dz, e.x, cy + e.height * 0.68, e.z, r * 1.02);
      const tb = tb1 < 0 ? tb2 : (tb2 < 0 ? tb1 : Math.min(tb1, tb2));
      if (th >= 0 && (tb < 0 || th <= tb + 0.15) && th < bestT) { bestT = th; best = { enemy: e, t: th, part: 'head' }; }
      else if (tb >= 0 && tb < bestT) { bestT = tb; best = { enemy: e, t: tb, part: 'body' }; }
    }
    return best;
  }

  damageEnemy(e, dmg, part, dirx, dirz, knock = 0.3) {
    if (!e.alive) return false;
    e.awake = true;
    // 镇压者正面防弹盾：从正面打躯干伤害减免，并溅出火花提示
    if (e.spec.shield && part === 'body') {
      const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
      if (dirx * fx + dirz * fz < -0.35) {
        dmg *= (1 - e.spec.shield);
        this.flash(e.x + fx * 0.55, 1.35, e.z + fz * 0.55, 0xffd27a, 0.9, 0.08);
      }
    }
    e.hp -= dmg; e.hpShowT = 3.0;
    // 击退
    if (knock > 0 && !e.spec.boss) this.moveEnemy(e, dirx * knock, dirz * knock);
    if (e.hp <= 0) {
      e.alive = false; e.hp = 0;
      e.state = 'dead'; e.stateT = 0; e.fallDir = -1;
      this._playDeathAnim(e, dirx, dirz);
      // 从 enemies 移除到 dying
      const idx = this.enemies.indexOf(e); if (idx >= 0) this.enemies.splice(idx, 1);
      this.dying.push(e);
      this._setOutline(e, false);
      if (e.bar) e.bar.visible = false;
      if (e.ao) e.ao.visible = false; // BUILD 68.5：对象池保留 AO 网格，隐藏而非销毁
      this._releaseLaser(e);
      // 掉落
      // BUILD 68.5：彻底移除旧版回血豆掉落；续航统一交给 Act1「余烬火种」与防雨走廊补给站
      const roll = Math.random();
      if (e.spec.boss) this.spawnDrop('ammo', e.x - 1, e.z);
      else if (roll < 0.24) this.spawnDrop('ammo', e.x, e.z);
      if (this.onKill) this.onKill(e, part === 'head');
      return true;
    }
    return false;
  }

  // BUILD 48：掉落物生命周期与去重——同点不叠球、总数封顶、过一会儿自动清掉并缩小闪烁提示
  // （原先可无限累积：多个回血球堆在一起 + 湿地面 SSR 反射，看起来像“四个反射体”，还持续吃绘制/反射/泛光开销）
  _removeDrop(i) { const d = this.drops[i]; if (d) { this.scene.remove(d.mesh); if (d.kind === 'ember') this.emberPool.push(d.mesh); } this.drops.splice(i, 1); }
  spawnDrop(kind, x, z) {
    if (kind === 'health') return null; // BUILD 68.5：旧版回血豆已删除（不再生成、不再拾取）
    if (this.useEmberDrops && kind === 'ammo') kind = 'ember';
    const lives = this.dropLives || { health: 24, ammo: 28, ember: 30 }, dedupR = this.dropDedupR ?? 1.8;
    // 同类型 1.8m 内已有掉落：刷新存在时间，不新建（消除堆叠/重影）
    for (const d of this.drops) {
      if (d.kind === kind && Math.hypot(d.x - x, d.z - z) < dedupR) {
        d.age = 0; d.life = lives[kind] || 24; d.refreshed = (d.refreshed || 0) + 1;
        d.mesh.scale.setScalar(1);
        return d;
      }
    }
    // 上限 14 个，超出先清最旧的
    const max = this.dropMax ?? 14;
    while (this.drops.length >= max) {
      let oi = 0; for (let i = 1; i < this.drops.length; i++) if (this.drops[i].age > this.drops[oi].age) oi = i;
      this._removeDrop(oi);
    }
    let mesh;
    if (kind === 'ember') {
      mesh = this.emberPool.pop() || this.emberProto.clone();
      mesh.visible = true; mesh.position.set(x, 0.55, z); mesh.rotation.set(0, Math.random() * 6.28, 0); mesh.scale.setScalar(1);
    } else {
      mesh = new THREE.Mesh(this.dropGeo, this.dropMats[kind]);
      mesh.position.set(x, 0.55, z);
    }
    mesh.castShadow = false; this.scene.add(mesh);
    const d = { kind, mesh, x, z, t: Math.random() * 5, age: 0, life: lives[kind] || 24, serial: (this.dropSerial = (this.dropSerial || 0) + 1) };
    this.drops.push(d);
    return d;
  }
  collectDrops(px, pz, canHealth, canAmmo) {
    const got = [];
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.kind === 'health' && !canHealth) continue;
      if (d.kind === 'ammo' && !canAmmo) continue;
      // ember 不受“是否缺弹”过滤，统一交给主程序按 30%/12% 结算并记录 consumed
      if (Math.hypot(d.x - px, d.z - pz) < 1.5) {
        got.push(d); this._removeDrop(i);
      }
    }
    return got;
  }

  // ---- BUILD 49：残局遮挡描边 ----
  _ensureOutline(e) {
    if (e._outline || !e.model) return e._outline;
    const outer = [], inner = [];
    const srcs = [];
    e.model.traverse(o => { if (o.isMesh && !o.userData.isOutline && o.geometry && o.geometry.attributes && o.geometry.attributes.position) srcs.push(o); });
    for (const src of srcs) {
      if (!src.parent) continue;
      let og = _outlineGeoCache.get(src.geometry);
      if (!og) {
        og = src.geometry.clone();
        const pos = og.attributes.position, nor = og.attributes.normal;
        if (pos && nor) {
          // 按焊接后的顶点平均法线整体外扩，避免硬边面片之间出现裂缝
          const acc = new Map(); const keys = new Array(pos.count);
          for (let i = 0; i < pos.count; i++) {
            const k = Math.round(pos.getX(i) * 200) + ',' + Math.round(pos.getY(i) * 200) + ',' + Math.round(pos.getZ(i) * 200);
            keys[i] = k; let a = acc.get(k); if (!a) { a = [0, 0, 0]; acc.set(k, a); }
            a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
          }
          const D = 0.042;
          for (let i = 0; i < pos.count; i++) {
            const a = acc.get(keys[i]); const l = Math.hypot(a[0], a[1], a[2]) || 1;
            pos.setXYZ(i, pos.getX(i) + a[0] / l * D, pos.getY(i) + a[1] / l * D, pos.getZ(i) + a[2] / l * D);
          }
          pos.needsUpdate = true; og.computeBoundingBox(); og.computeBoundingSphere();
        }
        _outlineGeoCache.set(src.geometry, og);
      }
      const out = new THREE.Mesh(og, this.outlineMat);
      out.position.copy(src.position); out.quaternion.copy(src.quaternion); out.scale.copy(src.scale);
      out.renderOrder = 1001; out.frustumCulled = false; out.castShadow = false; out.receiveShadow = false; out.visible = false; out.userData.isOutline = true;
      src.parent.add(out); outer.push(out);
      const inn = new THREE.Mesh(src.geometry, this.outlineFillMat);
      inn.position.copy(src.position); inn.quaternion.copy(src.quaternion); inn.scale.copy(src.scale);
      inn.renderOrder = 1002; inn.frustumCulled = false; inn.castShadow = false; inn.receiveShadow = false; inn.visible = false; inn.userData.isOutline = true;
      src.parent.add(inn); inner.push(inn);
    }
    e._outline = { outer, inner };
    return e._outline;
  }
  _setOutline(e, on) {
    if (e._hl === on) return;
    e._hl = on;
    if (!e._outline) { if (!on) return; this._ensureOutline(e); }
    if (!e._outline) return;
    for (const m of e._outline.outer) m.visible = on;
    for (const m of e._outline.inner) m.visible = on;
  }
  // 从当前相机位置对敌人头/胸/腰三点做遮挡检测：任意一点无遮挡即视为视野内可见
  _enemyVisible(e, ctx) {
    let cx = ctx.camX, cy = ctx.camY, cz = ctx.camZ;
    if (cx === undefined && ctx.camPos) { cx = ctx.camPos.x; cy = ctx.camPos.y; cz = ctx.camPos.z; }
    if (cx === undefined) { cx = ctx.px; cy = ctx.py + 1.62; cz = ctx.pz; }
    const cols = this.cols, H = e.spec.height || 1.8, baseY = (e.baseY || 0) + (e.spec.floatY || 0);
    const ys = [baseY + H * 0.30, baseY + H * 0.62, baseY + H * 0.90];
    for (const sy of ys) {
      const dx = e.x - cx, dy = sy - cy, dz = e.z - cz; const d = Math.hypot(dx, dy, dz);
      if (d < 0.4) return true;
      const t = raycastWorld(cols, cx, cy, cz, dx / d, dy / d, dz / d, d);
      if (t >= d - 0.30) return true;
    }
    return false;
  }
  _updateEndgameOutline(ctx) {
    let alive = 0; for (const e of this.enemies) if (e.alive) alive++;
    const endgame = alive > 0 && alive <= 2;
    for (const e of this.enemies) {
      if (!e.alive) { this._setOutline(e, false); continue; }
      let occ = false;
      if (endgame && e.state !== 'spawn' && e.root.scale.x > 0.5 && ctx.playing !== false) {
        occ = !this._enemyVisible(e, ctx);
      }
      if (!occ && !e._outline) continue;
      this._setOutline(e, occ);
    }
  }

  // ---- 每帧更新 ----
  update(dt, ctx) {
    // ctx: { px,py,pz (脚底), eyeY, camQuat, playing, onPlayerHit(dmg, e), slowT }
    this.time += dt;
    // 流场：每 0.3 秒重建一次
    this.flowTimer -= dt;
    if (this.flowTimer <= 0) { this.flowTimer = 0.3; this.flow.rebuild(ctx.px, ctx.pz); }

    // 敌人更新
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]; if (!e.alive) continue;
      const sdt = dt * (e.slow || 1);
      this.updateEnemy(e, sdt, ctx);
      // 近身排斥：任何敌人都不得钻进玩家镜头/身体（距离小于 1.7m 时会被推到面前），否则看起来“看不见怪却一直挨打”
      if (e.state !== 'spawn' && e.alive) {
        const minR = (e.spec.radius || 0.38) + (e.spec.melee ? 1.38 : 0.95);
        let ddx = e.x - ctx.px, ddz = e.z - ctx.pz; let dd = Math.hypot(ddx, ddz);
        if (dd < minR) {
          if (dd < 0.02) { const a = (e.phase || 1) * 1.7; ddx = Math.sin(a); ddz = -Math.cos(a); dd = 1; }
          const kk = minR / dd; e.x = ctx.px + ddx * kk; e.z = ctx.pz + ddz * kk;
          e.root.position.x = e.x; e.root.position.z = e.z;
          if (e.ao) { e.ao.position.x = e.x; e.ao.position.z = e.z; }
        }
      }
    }
    // 残局高亮：只给被遮挡、当前视野不可见的残余敌人显示最高层描边；无遮挡可见的不高亮
    if (ctx.playing !== false) this._updateEndgameOutline(ctx);
    // 死亡动画
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const e = this.dying[i]; e.stateT += dt;
      const t = e.stateT;
      if (e.mixer) {
        // 僵尸播放骨骼倒地动画，不再做整体翻倒
        e.mixer.update(Math.min(dt, 0.05));
        if (t > 1.5) e.root.position.y = Math.max((e.baseY || 0) - 0.35, e.root.position.y - dt * 0.5);
        if (t > 3.2) { this._recycleUnit(e); this.dying.splice(i, 1); }
        continue;
      }
      e.root.rotation.x = Math.min(1.42, t * 4.6) * (e.fallDir || -1);
      e.root.position.y = (e.baseY || 0) + Math.max(0.03, (e.spec.floatY || 0) - Math.min(0.55, Math.max(0, t - 0.7) * 0.9)); // 倒地后贴地不再沉入地下
      if (e.spec.flying) { e.root.rotation.z += dt * 6; e.root.position.y -= dt * 1.2; }
      if (t > 2.2) { this._recycleUnit(e); this.dying.splice(i, 1); }
    }
    // 曳光
    for (const tr of this.tracers) {
      if (tr.t > 0) { tr.t -= dt; tr.line.material.opacity = Math.max(0, tr.t / (tr.life || 0.07)); if (tr.t <= 0) tr.line.visible = false; }
    }
    // 枪口闪光
    for (const f of this.flashes) {
      if (f.t > 0) { f.t -= dt; const k = Math.max(0, f.t / f.life); f.sp.material.opacity = k; f.sp.scale.setScalar(f.size * (1 + (1 - k) * 0.9)); if (f.t <= 0) f.sp.visible = false; }
    }
    // 近战挥砍弧光
    for (const sl of this.slashes) {
      if (sl.t > 0) { sl.t -= dt; const k = Math.max(0, sl.t / sl.life); sl.mesh.material.opacity = k * 0.95; const sc = sl.base * (1 + (1 - k) * 0.35); sl.mesh.scale.setScalar(sc); if (sl.t <= 0) sl.mesh.visible = false; }
    }
    // 掉落物旋转 + 生命周期清理（BUILD 48：24/28 秒后移除，最后 4.5 秒缩小闪烁提示）
    const fadeT = this.dropFadeT ?? 4.5;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age = (d.age || 0) + dt; d.t += dt;
      if (d.age >= d.life) { this._removeDrop(i); continue; }
      d.mesh.rotation.y += dt * (d.kind === 'ember' ? 1.5 : 2.6); d.mesh.position.y = 0.55 + Math.sin(d.t * (d.kind === 'ember' ? 2.2 : 3)) * (d.kind === 'ember' ? 0.1 : 0.12);
      const rem = d.life - d.age;
      if (rem < fadeT) {
        const k = Math.max(0, rem / fadeT);
        const blink = 0.5 + 0.5 * Math.sin(d.age * 18);
        d.mesh.scale.setScalar((0.28 + 0.72 * k) * (0.78 + 0.22 * blink));
      } else if (d.mesh.scale.x !== 1) d.mesh.scale.setScalar(1);
    }
  }

  tracer(x0, y0, z0, x1, y1, z1, color, life = 0.07) {
    const tr = this.tracers[this.tracerIdx]; this.tracerIdx = (this.tracerIdx + 1) % this.tracers.length;
    const p = tr.line.geometry.attributes.position; p.setXYZ(0, x0, y0, z0); p.setXYZ(1, x1, y1, z1); p.needsUpdate = true;
    tr.line.geometry.computeBoundingSphere();
    tr.line.material.color.setHex(color); tr.line.material.opacity = 1; tr.line.visible = true; tr.t = life; tr.life = life;
  }
  flash(x, y, z, color, size = 1, life = 0.07) {
    const f = this.flashes[this.flashIdx]; this.flashIdx = (this.flashIdx + 1) % this.flashes.length;
    f.sp.position.set(x, y, z); f.sp.material.color.setHex(color); f.sp.material.opacity = 1; f.sp.scale.setScalar(size);
    f.sp.visible = true; f.t = life; f.life = life; f.size = size;
  }
  spawnSlash(e) {
    const s = e.spec; const sl = this.slashes.find(x => x.t <= 0) || this.slashes[0];
    const col = s.slashColor || 0xff4030;
    sl.mesh.position.set(e.x + Math.sin(e.yaw) * -0.9, (e.baseY || 0) + (s.floatY || 0) + 1.1, e.z + Math.cos(e.yaw) * -0.9);
    sl.mesh.rotation.set(0, e.yaw + (Math.random() - 0.5) * 0.7, 0);
    sl.base = s.slashScale || 1; sl.mesh.scale.setScalar(sl.base);
    sl.mesh.material.color.setHex(col); sl.mesh.material.opacity = 0.95; sl.t = sl.life; sl.mesh.visible = true;
    this.flash(e.x, 1.15, e.z, col, 0.9, 0.1);
  }
  _updateLaser(e, muzzleY, ctx) {
    if (!e.laserLine) return;
    const p = e.laserLine.line.geometry.attributes.position;
    p.setXYZ(0, e.x, muzzleY, e.z); p.setXYZ(1, ctx.px, ctx.py + 1.22, ctx.pz); p.needsUpdate = true;
    e.laserLine.line.geometry.computeBoundingSphere();
    e.laserLine.line.material.opacity = 0.55 + 0.35 * Math.sin(this.time * 34 + e.phase);
    e.laserLine.line.visible = true;
  }

  updateEnemy(e, dt, ctx) {
    const s = e.spec, px = ctx.px, pz = ctx.pz, pyFoot = ctx.py;
    const dx = px - e.x, dz = pz - e.z; const dist = Math.hypot(dx, dz);
    // 出生材质化
    if (e.state === 'spawn') {
      e.spawnT = Math.min(1, e.spawnT + dt / 0.15);
      const sk = 0.55 + 0.45 * (1 - Math.pow(1 - e.spawnT, 3));
      e.root.scale.setScalar(sk);
      if (e.ao) { const asc = e.ao.userData.asc; e.ao.scale.set(asc * sk, asc * sk, 1); }
      e.stateT -= dt;
      if (e.stateT <= 0) e.state = 'advance';
      this.animate(e, dt, 0);
      return;
    }
    if (e.stunT > 0) {
      e.stunT -= dt; e.state = 'advance'; e.stateT = 0; e.moveAmt = 0;
      if (e.laserLine) e.laserLine.line.visible = false;
      if (e.mixer) e.mixer.update(dt * 0.3);
      e.model.rotation.x = -0.35; e.model.rotation.z = Math.sin(this.time * 22 + e.phase) * 0.04;
      if (e.bar && e.bar.visible) { e.bar.quaternion.copy(ctx.camQuat); }
      return;
    }
    // BUILD 68：玩家进入安全区后敌人脱战、不攻击、不进入走廊（由 moveEnemy 安全区拒绝兜底）
    const playerSafe = !!(ctx && (ctx.playerInSafeZone || this._pointInSafe(px, pz, 0.05)));
    if (playerSafe) {
      if (e.state === 'windup' || e.state === 'burst' || e.state === 'charge_windup' || e.state === 'charge') { e.state = 'advance'; e.stateT = 0; this._setAttackAnim(e, false); }
      if (e.laserLine) e.laserLine.line.visible = false;
      e.awake = false; e.cd = Math.max(e.cd, 0.8); e.fireT = 0;
    }
    // 可见性看门狗：任何 NaN 变换 / 异常缩放都会让整只怪消失，这里兜底复位
    if (!isFinite(e.root.scale.x) || e.root.scale.x < 0.2) e.root.scale.setScalar(1);
    if (!isFinite(e.x) || !isFinite(e.z)) { e.x = ctx.px; e.z = ctx.pz + 6; }
    if (e.model) { if (!isFinite(e.model.rotation.x)) e.model.rotation.x = 0; if (!isFinite(e.model.rotation.z)) e.model.rotation.z = 0; e.model.visible = true; }
    if (!e.baked) { e.model.rotation.x = 0; e.model.rotation.z = 0; }
    e.cd -= dt; e.hpShowT -= dt; if (e.chargeCd > 0) e.chargeCd = Math.max(0, e.chargeCd - dt);
    const eyeY = pyFoot + 1.55; // 玩家胸口上方瞄准点
    const chestY = pyFoot + 1.05;
    const mvx = dx / (dist || 1), mvz = dz / (dist || 1);
    let wantX = 0, wantZ = 0, speedMul = 1, faceTarget = true;

    // 高度差：地面敌人无法隔层/远距离攻击高处玩家（近战挡在脚下，远程限制在平层/低台）
    const eFootY = e.root.position.y;
    const vGap = Math.abs(pyFoot - eFootY);
    const heightOK = vGap <= (s.melee ? MELEE_VERTICAL_REACH : RANGED_VERTICAL_REACH);

    // 视线判断（朝玩家胸口；按真实 3D 距离检测，避免高处玩家被墙面/桥面边缘漏检）
    const muzzleY = (s.flying ? e.root.position.y : (e.baseY || 0)) + (s.flying ? 0 : Math.min(1.72, s.height * 0.8));
    const mdx = px - e.x, mdy = chestY - muzzleY, mdz = pz - e.z; const md = Math.hypot(mdx, mdy, mdz) || 1;
    const hasLOS = raycastWorld(this.cols, e.x, muzzleY, e.z, mdx / md, mdy / md, mdz / md, md + 0.3) >= md - 0.45;

    if (e.state === 'advance') {
      // 侦测主角：进入侦测范围且视线不被挡，或贴到很近，才会被发现并开始追击
      if (!e.awake && e.alive) {
        const dr = s.detectRange || (s.ranged ? 30 : 20);
        if ((dist < dr && hasLOS && heightOK) || (dist < dr * 0.55 && heightOK)) { e.awake = true; e.cd = Math.max(e.cd, 0.25); }
      }
      // BUILD 68.5 Boss 占位：断闸骑将·维格纳 中距冲锋（蓄力→直线突进→接触伤害，撞墙/时长结束收招）
      if (s.charge && e.awake && e.chargeCd <= 0 && heightOK && hasLOS && dist > 6.0 && dist < (s.chargeRange || 23)) {
        e.state = 'charge_windup'; e.stateT = s.chargeWindup || 0.62; e.cd = (s.cd || 1.2) + 0.75; e.chargeCd = s.chargeCooldown || 6.2;
        e.chargeDirX = mvx; e.chargeDirZ = mvz; e.hasHit = false; this._setAttackAnim(e, true);
      }
      // 保持偏好距离 + 侧移
      e.strafeT -= dt; if (e.strafeT <= 0) { e.strafeT = 1.4 + Math.random() * 2.2; e.strafe = Math.random() < 0.5 ? 1 : -1; }
      const dir = this.flow.dirAt(e.x, e.z);
      const tooClose = dist < s.prefMin, tooFar = dist > s.prefMax || !hasLOS;
      if (s.melee) {
        if (dist > s.range * 0.85) { if (dir) { wantX = dir.x; wantZ = dir.z; } else { wantX = mvx; wantZ = mvz; } }
      } else {
        if (tooFar || (dist > s.prefMax * 0.8 && !hasLOS)) {
          if (dir) { wantX = dir.x; wantZ = dir.z; } else { wantX = mvx; wantZ = mvz; }
          if (!hasLOS && dist < s.prefMax && dir) { wantX = dir.x; wantZ = dir.z; }
        } else if (tooClose) {
          wantX = -mvx * 0.8; wantZ = -mvz * 0.8;
        } else {
          // 侧向绕行 + 少量逼近
          wantX = -mvz * e.strafe * 0.7 + mvx * 0.15; wantZ = mvx * e.strafe * 0.7 + mvz * 0.15;
        }
      }
      if (!e.awake) {
        const wa = this.time * 0.45 + e.phase * 1.7;
        wantX = Math.sin(wa) * 0.5; wantZ = Math.cos(wa * 0.73 + 1.4) * 0.5;
        speedMul = 0.30;
      }
      if (s.flying) { /* 飞行单位不受地面阻挡约束，但也用流场方向 */ }
      // 攻击判定（只有已发现主角的敌人才会攻击）
      if (e.awake && e.cd <= 0) {
        if (s.melee && heightOK && dist < s.range + 0.5) {
          e.state = 'windup'; e.stateT = s.windup; e.hasHit = false; e.cd = s.cd + s.windup;
          this._setAttackAnim(e, true);
        } else if (s.ranged && heightOK && hasLOS && dist < s.range && (dist <= s.prefMax + 4 || !tooFar)) {
          e.state = 'windup'; e.stateT = s.windup; e.shotsLeft = s.burst + (ctx.wave >= 5 && !s.boss && s.attack !== 'sniper' && s.attack !== 'shotgun' ? 1 : 0);
          e.cd = s.cd + s.windup + s.burst * s.burstGap;
          this._setAttackAnim(e, true);
        }
      }
    } else if (e.state === 'charge_windup') {
      wantX = 0; wantZ = 0; faceTarget = true; e.stateT -= dt;
      e.chargeDirX = mvx; e.chargeDirZ = mvz; // 蓄力期间持续锁定玩家方向（最后时刻锁定）
      if (e.stateT <= 0) { e.state = 'charge'; e.stateT = s.chargeDuration || 0.95; e.hasHit = false; }
    } else if (e.state === 'charge') {
      wantX = 0; wantZ = 0; faceTarget = true;
      const cSpd = s.chargeSpeed || 13.5, step = cSpd * dt, bx = e.x, bz = e.z;
      this.moveEnemy(e, e.chargeDirX * step, e.chargeDirZ * step);
      if (e.ao) e.ao.position.set(e.x, (e.baseY || 0) + 0.079, e.z);
      if (!e.hasHit && Math.hypot(px - e.x, pz - e.z) < e.radius + 1.25 && Math.abs(pyFoot - eFootY) < 2.2) {
        e.hasHit = true; if (this.onPlayerHit) this.onPlayerHit((s.chargeDmg || 32) * (1 + ((ctx.wave || 1) - 1) * 0.03), e);
      }
      e.stateT -= dt;
      if (e.stateT <= 0 || Math.hypot(e.x - bx, e.z - bz) < step * 0.25) { e.state = 'advance'; e.stateT = 0; this._setAttackAnim(e, false); }
    } else if (e.state === 'windup') {
      wantX *= 0; // 站定瞄准
      if (!heightOK) {
        // 蓄力期间玩家已上到高台/断桥：取消本次攻击，避免隔层命中
        if (e.laserLine) e.laserLine.line.visible = false;
        e.state = 'advance'; e.stateT = 0; this._setAttackAnim(e, false);
      } else {
        e.stateT -= dt;
        if (s.laser) this._updateLaser(e, muzzleY, ctx);
        if (e.stateT <= 0) {
          if (s.melee) {
            // 近战突进 + 挥砍弧光
            this.moveEnemy(e, mvx * (s.lunge || 1.1), mvz * (s.lunge || 1.1));
            this.spawnSlash(e);
            if (e.ao) e.ao.position.set(e.x, (e.baseY || 0) + 0.079, e.z);
            if (Math.hypot(px - e.x, pz - e.z) < s.range + 0.8 && Math.abs(pyFoot - eFootY) <= MELEE_VERTICAL_REACH + 0.25) {
              if (this.onPlayerHit) this.onPlayerHit(s.dmg * (1 + (ctx.wave || 1) * 0.03), e);
            }
            e.state = 'advance'; e.stateT = 0; this._setAttackAnim(e, false);
          } else {
            e.state = 'burst'; e.fireT = 0;
          }
        }
      }
    } else if (e.state === 'burst') {
      wantX *= 0; faceTarget = true;
      e.fireT -= dt;
      if (e.fireT <= 0 && e.shotsLeft > 0) {
        e.fireT = s.burstGap; e.shotsLeft--;
        this.enemyShoot(e, ctx, muzzleY, px, chestY, pz);
        if (e.shotsLeft <= 0) { e.state = 'advance'; this._setAttackAnim(e, false); }
      }
    }

    if (playerSafe) { wantX = 0; wantZ = 0; if (e.state === 'charge' || e.state === 'charge_windup') this._setAttackAnim(e, false); e.state = 'advance'; if (e.laserLine) e.laserLine.line.visible = false; }
    const _bb = this.bounds || { minX: -101, maxX: 101, minZ: -101, maxZ: 101 };
    const boxMinX = _bb.minX, boxMaxX = _bb.maxX, boxMinZ = _bb.minZ, boxMaxZ = _bb.maxZ;
    // 移动
    const sp = s.speed * speedMul * (s.flying ? 1 : 1);
    let stepX = wantX * sp * dt, stepZ = wantZ * sp * dt;
    // 分离（避免叠在一起）
    for (const o of this.enemies) {
      if (o === e || !o.alive) continue;
      const ox = e.x - o.x, oz = e.z - o.z; const od = Math.hypot(ox, oz); const minD = e.radius + o.radius + 0.35;
      if (od < minD && od > 0.001) { const push = (minD - od) * 0.5; stepX += ox / od * push; stepZ += oz / od * push; }
    }
    if (s.flying) {
      // 飞行：简单避开高阻挡（忽略低掩体）
      let nx = e.x + stepX, nz = e.z + stepZ;
      nx = Math.max(boxMinX + 0.35, Math.min(boxMaxX - 0.35, nx)); nz = Math.max(boxMinZ + 0.35, Math.min(boxMaxZ - 0.35, nz));
      if (!this.collidesAt(nx, nz, 0.35, 0, 1.2) && !this._pointInSafe(nx, nz, 0.55)) { e.x = nx; e.z = nz; }
      const hoverY = s.floatY + Math.sin(this.time * 1.7 + e.phase) * 0.35;
      e.root.position.y += (hoverY - e.root.position.y) * Math.min(1, dt * 2.5);
      e.y = e.root.position.y;
    } else {
      this.moveEnemy(e, stepX, stepZ);
      e.root.position.y = (e.baseY || 0) + 0.03 + Math.abs(Math.sin(e.phase)) * 0.025 * e.moveAmt;
    }
    if (e.ao) e.ao.position.set(e.x, (e.baseY || 0) + 0.079, e.z);
    e.moveAmt = THREE.MathUtils.lerp(e.moveAmt, Math.min(1, Math.hypot(wantX, wantZ) * sp / 4), Math.min(1, dt * 8));

    // 朝向
    if (!e.awake) { e.yaw += dt * 0.5; faceTarget = false; }
    if (faceTarget) {
      const desired = Math.atan2(-(dx), -(dz));
      const dy = normAngle(desired - e.yaw);
      const turn = s.turn || 7.5;
      e.yaw += THREE.MathUtils.clamp(dy, -turn * dt, turn * dt);
    }
    e.root.position.x = e.x; e.root.position.z = e.z; // 每帧把模型同步到实际位置（阴影一直跟着走，模型漏了同步导致原地站桩）
    e.root.rotation.y = e.yaw;
    // 血条
    if (e.bar) {
      const show = e.hp < e.maxHp && e.hpShowT > 0;
      e.bar.visible = show;
      if (show) {
        e.bar.quaternion.copy(ctx.camQuat);
        const ratio = Math.max(0, e.hp / e.maxHp);
        e.fill.scale.x = Math.max(0.001, ratio); e.fill.position.x = -(1 - ratio) * 0.43;
      }
    }
    this.animate(e, dt, e.moveAmt, ctx);
  }

  _shotRay(e, ctx, ox, oy, oz, px, ty, pz, spread, maxD) {
    let dx = px - ox, dy = ty - oy, dz = pz - oz; const d = Math.hypot(dx, dy, dz) || 1; dx /= d; dy /= d; dz /= d;
    dx += (Math.random() - 0.5) * 2 * spread; dy += (Math.random() - 0.5) * 2 * spread * 0.7; dz += (Math.random() - 0.5) * 2 * spread;
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    // 墙遮挡
    const wallT = raycastWorld(this.cols, ox, oy, oz, dx, dy, dz, maxD);
    // 玩家命中：胸口球 + 头球
    const tb = raySphere(ox, oy, oz, dx, dy, dz, ctx.px, ctx.py + 1.0, ctx.pz, 0.45);
    const th = raySphere(ox, oy, oz, dx, dy, dz, ctx.px, ctx.py + 1.58, ctx.pz, 0.26);
    const tPlayer = tb < 0 ? th : (th < 0 ? tb : Math.min(tb, th));
    let endT = Math.min(maxD, wallT), hit = false;
    if (tPlayer >= 0 && tPlayer <= maxD && tPlayer < wallT - 0.1) { endT = tPlayer; hit = true; }
    return { dx, dy, dz, endT, hit };
  }
  enemyShoot(e, ctx, muzzleY, px, chestY, pz) {
    const s = e.spec, atk = s.attack || 'rifle';
    // BUILD 68：玩家位于安全区（防雨补给走廊）时，敌人不隔门/墙开火，投射物不进入安全区
    if (ctx && (ctx.playerInSafeZone || this._pointInSafe(ctx.px, ctx.pz, 0.05))) {
      if (e.laserLine) e.laserLine.line.visible = false;
      return;
    }
    if (Math.abs(ctx.py - e.root.position.y) > RANGED_VERTICAL_REACH) {
      if (e.laserLine) e.laserLine.line.visible = false;
      return;
    }
    if (this.onEnemyShoot) this.onEnemyShoot(e);
    const ox = e.x, oy = muzzleY, oz = e.z, wave = ctx.wave || 1;
    if (atk === 'shotgun') {
      // 泵动霰弹：多弹丸独立散布，一次结算合并伤害；只画 3 条代表性曳光避免糊屏
      const pellets = s.pellets + Math.floor(wave / 4);
      let hits = 0, dmgSum = 0;
      for (let i = 0; i < pellets; i++) {
        const r = this._shotRay(e, ctx, ox, oy, oz, px, chestY, pz, s.spread, 22);
        if (i < 3) this.tracer(ox + r.dx * 0.6, oy + r.dy * 0.6, oz + r.dz * 0.6, ox + r.dx * r.endT, oy + r.dy * r.endT, oz + r.dz * r.endT, s.tracerColor, 0.1);
        if (r.hit) { hits++; dmgSum += s.dmg * (1 + (wave - 1) * 0.03); }
      }
      this.flash(ox, oy, oz, 0xffc35a, 1.25, 0.08);
      if (hits > 0 && this.onPlayerHit) this.onPlayerHit(dmgSum, e);
      return;
    }
    if (atk === 'sniper') {
      if (e.laserLine) e.laserLine.line.visible = false;
      const r = this._shotRay(e, ctx, ox, oy, oz, px, chestY, pz, s.spread, 95);
      this.tracer(ox + r.dx * 0.8, oy + r.dy * 0.8, oz + r.dz * 0.8, ox + r.dx * r.endT, oy + r.dy * r.endT, oz + r.dz * r.endT, s.tracerColor, 0.17);
      this.flash(ox, oy, oz, 0xff8a4a, 1.8, 0.1);
      if (r.hit && this.onPlayerHit) this.onPlayerHit(s.dmg * (1 + (wave - 1) * 0.035), e);
      return;
    }
    // 步枪 / 等离子 / 加特林：单发
    const r = this._shotRay(e, ctx, ox, oy, oz, px, chestY, pz, s.spread * ((e.shotsLeft > 0 && s.boss) ? 1.15 : 1), 60);
    this.tracer(ox + r.dx * 0.6, oy + r.dy * 0.6, oz + r.dz * 0.6, ox + r.dx * r.endT, oy + r.dy * r.endT, oz + r.dz * r.endT, s.tracerColor, 0.07);
    this.flash(ox, oy, oz, s.tracerColor, s.boss ? 1.6 : (atk === 'plasma' ? 0.7 : 0.85), atk === 'plasma' ? 0.07 : 0.055);
    if (r.hit && this.onPlayerHit) this.onPlayerHit(s.dmg * (1 + (wave - 1) * 0.03), e);
  }

  _setAttackAnim(e, on) {
    if (!e.mixer) return;
    if (on) {
      if (e.attackAction) {
        e.attackAction.reset(); e.attackAction.setLoop(THREE.LoopOnce, 1); e.attackAction.clampWhenFinished = true;
        e.attackAction.setEffectiveTimeScale(1.0); e.attackAction.play();
        if (e.baseAction && e.baseAction.isRunning()) e.attackAction.crossFadeFrom(e.baseAction, 0.08, false);
      }
    } else if (e.baseAction) {
      e.baseAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
      if (e.attackAction && e.attackAction.isRunning()) e.baseAction.crossFadeFrom(e.attackAction, 0.22, false);
    }
  }
  _playDeathAnim(e, dirx, dirz) {
    if (!e.mixer || !e.deathClips) return;
    const c = (Math.random() < 0.5 ? e.deathClips.fwd : e.deathClips.back) || e.deathClips.back || e.deathClips.fwd;
    if (!c) return;
    if (e.baseAction) e.baseAction.stop();
    if (e.attackAction) e.attackAction.stop();
    try {
      const act = e.mixer.clipAction(c); act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play();
    } catch (err) { }
  }
  animate(e, dt, moveAmt, ctx) {
    const p = e.parts, s = e.spec;
    const isDead = e.state === 'dead';
    if (isDead) return;
    // 发光光晕呼吸
    if (e.halo) e.halo.material.opacity = e.haloOp * (0.78 + 0.22 * Math.sin(this.time * 5 + e.phase));
    if (e.baked) {
      // 低端设备静态烘焙僵尸：程序化步态（上下颠步 + 侧摆 + 扑咬前倾），保证任何设备都看得见、有动作
      e.phase += dt * (s.runAnim ? 13 : 8.2) * (0.25 + moveAmt);
      e.model.position.y = Math.abs(Math.sin(e.phase)) * (s.runAnim ? 0.075 : 0.055) * moveAmt;
      e.model.rotation.x = (e.state === 'windup' || e.state === 'burst') ? -0.32 : -0.09 * moveAmt;
      e.model.rotation.z = Math.sin(e.phase) * 0.065 * moveAmt;
      return;
    }
    if (e.mixer) {
      // 骨骼动画驱动：移动越快步频越快，扑咬时切成攻击动作
      if (e.baseAction) {
        const aiming = e.state === 'windup' || e.state === 'burst';
        const ts = aiming ? (s.runAnim ? 0.4 : 0.5) : (0.35 + moveAmt * (s.runAnim ? 1.15 : 0.85));
        e.baseAction.setEffectiveTimeScale(ts);
      }
      e.mixer.update(dt);
      const isAiming = e.state === 'windup' || e.state === 'burst';
      e.model.rotation.x = isAiming ? -0.14 : -0.035 * moveAmt;
      e.model.rotation.z = Math.sin(e.phase) * 0.03 * moveAmt;
      return;
    }
    const aerial = !!s.flying;
    // 步伐
    const freq = s.boss ? 4.2 : (s.melee ? 10.5 : 7.4);
    e.phase += dt * freq * (0.25 + moveAmt * 0.95);
    const stride = Math.sin(e.phase) * (s.boss ? 0.55 : 0.82) * moveAmt;
    if (!aerial) {
      if (p.lLeg) p.lLeg.rotation.x = p.rest.lLeg.x + stride;
      if (p.rLeg) p.rLeg.rotation.x = p.rest.rLeg.x - stride;
    } else {
      // 无人机上下俯仰
      e.model.rotation.z = Math.sin(this.time * 2.1 + e.phase) * 0.08;
      e.model.rotation.x = Math.sin(this.time * 1.3 + e.phase) * 0.05 + (e.state === 'burst' ? 0.08 : 0);
    }
    const isAiming = e.state === 'windup' || e.state === 'burst';
    if (s.melee) {
      if (isAiming) {
        if (p.lArm) p.lArm.rotation.x = p.rest.lArm.x - (e.state === 'burst' ? 1.5 : 1.0);
        if (p.rArm) p.rArm.rotation.x = p.rest.rArm.x - (e.state === 'burst' ? 1.5 : 1.0);
        e.model.rotation.x = -0.18;
      } else {
        if (p.lArm) p.lArm.rotation.x = p.rest.lArm.x + stride * 0.8;
        if (p.rArm) p.rArm.rotation.x = p.rest.rArm.x - stride * 0.8;
        e.model.rotation.x = -0.06 * moveAmt;
      }
    } else if (s.ranged && !aerial) {
      const kick = e.state === 'burst' ? Math.max(0, e.fireT / s.burstGap) * 0.18 : 0;
      if (p.rArm) p.rArm.rotation.x = p.rest.rArm.x - (s.boss ? 0.35 : 1.25) - kick;
      if (p.lArm) p.lArm.rotation.x = p.rest.lArm.x - (s.boss ? 0.9 : 1.05);
      if (p.torso) p.torso.rotation.x = p.rest.torso ? p.rest.torso.x : 0;
    } else if (aerial) {
      // 无肢体，靠机身浮动
    }
    // 转管加特林：蓄力起转 → 开火高速旋转 → 停火减速，枪口辉光随转速增强
    if (p.minigun) {
      const target = e.state === 'burst' ? 52 : (e.state === 'windup' ? 15 : 0);
      e.spin = (e.spin || 0) + (target - (e.spin || 0)) * Math.min(1, dt * 5.5);
      p.minigun.rotation.z += e.spin * dt;
      if (p.muzzleGlow) { const g = 1 + Math.min(0.9, e.spin * 0.02) * (0.72 + 0.28 * Math.sin(this.time * 42)); p.muzzleGlow.scale.setScalar(g); }
    }
    // 无人机开火前眼核蓄能闪烁
    if (aerial && p.eye && e.type === 'wraith') {
      const g = e.state === 'windup' ? 1.2 + 0.3 * Math.sin(this.time * 32) : (e.state === 'burst' ? 1.35 : 1);
      p.eye.scale.setScalar(g);
    }
  }
}