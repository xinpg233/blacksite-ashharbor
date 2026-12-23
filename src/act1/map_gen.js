// BUILD 68 阶段 B · 第一幕主链布局与路线测量（纯数据模块，可在 Node 中独立测试）
import { createMapRng } from './rng.js?v=68.1';

export const ACT1_MODULE_IDS = ['A', 'B', 'C', 'D'];
export const ACT1_MODULES = {
  A: { id: 'A', name: '集装箱迷宫', short: '集装箱' },
  B: { id: 'B', name: '干船坞', short: '干船坞' },
  C: { id: 'C', name: '铁路调车场', short: '调车场' },
  D: { id: 'D', name: '白垩潮蚀坑', short: '潮蚀坑' },
};

// 固定主链尺寸（米）。X 以主链中轴为 0，Z 从南向北递增。
export const ACT1_DIMS = {
  checkpoint: { x0: -14, x1: 14, z0: 0, z1: 32 },
  module: { halfW: 18, depth: 42 },
  tide03: { x0: -19, x1: 19, z0: 116, z1: 154, warehouse: { x0: -12, x1: 12, z0: 118, z1: 144, height: 8.2 } },
  corridor: { x0: -5, x1: 5, z0: 154, z1: 200, length: 46 },
  branch: { left: { x0: -24, x1: -0.7, z0: 200, z1: 240, doorX0: -4.3, doorX1: -0.7, exitX0: -4.8, exitX1: -0.7 }, right: { x0: 0.7, x1: 24, z0: 200, z1: 240, doorX0: 0.7, doorX1: 4.3, exitX0: 0.7, exitX1: 4.8 } },
  merge: { x0: -30.5, x1: 30.5, z0: 240, z1: 258.4 },
  pier: { cx: 0, cz: 298.4, r: 48, x0: -48, x1: 48, z0: 258.4, z1: 346.4, gateZ: 258.4, apronEnd: 298.4, finishZ0: 320.4, finishZ1: 323.6, finishZ: 322, northGateZ: 330 },
  spawn: { x: 0, y: 0.05, z: 7.5, yaw: Math.PI },
  routeRange: [315, 345],
};

export const MODULE_ROSTER = {
  // BUILD 68.1：普通随机模块 2 波 × 6 只混编（突进/重装/远程梯度；全部复用现有基础敌人）
  A: ['runner', 'runner', 'walker', 'hazmat', 'spitter', 'walker', 'panzer', 'runner', 'walker', 'hazmat', 'sentinel', 'runner'],
  B: ['hazmat', 'hazmat', 'walker', 'runner', 'spitter', 'spitter', 'panzer', 'sentinel', 'hazmat', 'walker', 'runner', 'spitter'],
  C: ['runner', 'runner', 'sentinel', 'walker', 'hazmat', 'spitter', 'panzer', 'runner', 'sentinel', 'sentinel', 'walker', 'hazmat'],
  D: ['hazmat', 'walker', 'spitter', 'runner', 'walker', 'spitter', 'panzer', 'panzer', 'hazmat', 'runner', 'sentinel', 'walker'],
};

function shuffleModules(rng) {
  const a = ACT1_MODULE_IDS.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

export function buildWaypoints(layout, branchSide = 'left') {
  const s = branchSide === 'right' ? 1 : -1;
  const m1 = layout.segments.find(s => s.id === 'mod1');
  const m2 = layout.segments.find(s => s.id === 'mod2');
  const mid1 = (m1.startZ + m1.endZ) / 2;
  const mid2 = (m2.startZ + m2.endZ) / 2;
  const spawn = ACT1_DIMS.spawn;
  return [
    { x: spawn.x, z: spawn.z, tag: 'spawn' },
    { x: 0, z: 15, tag: 'checkpoint_mid' },
    { x: 0, z: 29.5, tag: 'gate_checkpoint' },
    { x: 0, z: mid1, tag: `${m1.id}_${m1.moduleId}_mid` },
    { x: 0, z: 73.4, tag: 'gate_mod1' },
    { x: 0, z: mid2, tag: `${m2.id}_${m2.moduleId}_mid` },
    { x: 0, z: 115.4, tag: 'gate_mod2' },
    { x: 3.6, z: 118.2, tag: 'tide_south_door' },
    { x: 12.0, z: 131.2, tag: 'tide_east_door' },
    { x: 12.6, z: 144.8, tag: 'tide_ne_corner' },
    { x: 0, z: 153.4, tag: 'gate_tide' },
    { x: 0, z: 177.0, tag: 'corridor_mid' },
    { x: 0, z: 200.0, tag: 'branch_choice' },
    { x: s * 2.4, z: 201.4, tag: `branch_${branchSide}_door` },
    { x: s * 2.4, z: 239.4, tag: `branch_${branchSide}_exit` },
    { x: 0, z: 249.0, tag: 'merge_gatekeeper' },
    { x: 0, z: ACT1_DIMS.pier.gateZ, tag: 'gate_pier' },
    { x: 0, z: ACT1_DIMS.pier.finishZ, tag: 'pier_finish' },
  ];
}

export function polylineLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return len;
}

export function measureRoute(layout, branchSide = 'left') {
  return +polylineLength(buildWaypoints(layout, branchSide)).toFixed(2);
}

export function createLayout(seedInput = '682026') {
  const seed = String(seedInput);
  const rng = createMapRng(seed);
  const picked = shuffleModules(rng).slice(0, 2);
  const mod1 = { id: 'mod1', kind: 'industrial', moduleId: picked[0], name: ACT1_MODULES[picked[0]].name, x0: -18, x1: 18, startZ: 32, endZ: 74, depth: 42 };
  const mod2 = { id: 'mod2', kind: 'industrial', moduleId: picked[1], name: ACT1_MODULES[picked[1]].name, x0: -18, x1: 18, startZ: 74, endZ: 116, depth: 42 };
  const segments = [
    { id: 'checkpoint', kind: 'checkpoint', name: '南部检查站', x0: -14, x1: 14, startZ: 0, endZ: 32, depth: 32 },
    mod1, mod2,
    { id: 'tide03', kind: 'tide03', name: 'TIDE·03 号仓', x0: -19, x1: 19, startZ: 116, endZ: 154, depth: 38 },
    { id: 'corridor', kind: 'corridor', name: '临海防雨补给走廊', x0: -5, x1: 5, startZ: 154, endZ: 200, depth: 46 },
    { id: 'branch_left', kind: 'branch', side: 'left', name: '潮蚀窄窟 · 近战突袭', x0: -24, x1: -0.7, startZ: 200, endZ: 240, depth: 40 },
    { id: 'branch_right', kind: 'branch', side: 'right', name: '穹顶海窟 · 开阔远距', x0: 0.7, x1: 24, startZ: 200, endZ: 240, depth: 40 },
    { id: 'merge', kind: 'merge', name: '洞窟汇合口', x0: -30.5, x1: 30.5, startZ: 240, endZ: 258.4, depth: 18.4 },
    { id: 'pier', kind: 'pier', name: '北部外闸门码头', x0: -48, x1: 48, startZ: 258.4, endZ: 346.4, depth: 88 },
  ];
  const layout = {
    version: 'BUILD68.1-B-C', seed, seedHash: rng.hash, moduleIds: picked,
    segments, spawn: { ...ACT1_DIMS.spawn },
    route: {
      left: null, right: null,
      waypoints: { left: [], right: [] },
    },
    targetRange: ACT1_DIMS.routeRange.slice(),
  };
  layout.route.waypoints.left = buildWaypoints(layout, 'left');
  layout.route.waypoints.right = buildWaypoints(layout, 'right');
  layout.route.left = measureRoute(layout, 'left');
  layout.route.right = measureRoute(layout, 'right');
  layout.routeLength = layout.route.left;
  layout.routeValid = layout.route.left >= ACT1_DIMS.routeRange[0] && layout.route.left <= ACT1_DIMS.routeRange[1] && layout.route.right >= ACT1_DIMS.routeRange[0] && layout.route.right <= ACT1_DIMS.routeRange[1];
  return layout;
}

export function pointInRect(x, z, r, pad = 0) {
  return !!r && x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;
}
