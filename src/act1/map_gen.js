// BUILD 68.6 · 第一幕主链布局与路线测量（纯数据模块，可在 Node 中独立测试）
import { createMapRng } from './rng.js?v=68.7.2';

export const ACT1_MODULE_IDS = ['A', 'B', 'C', 'D'];
export const ACT1_MODULES = {
  A: { id: 'A', name: '集装箱迷宫纵深道', short: '集装箱' },
  B: { id: 'B', name: '积水干船坞巨坑', short: '干船坞' },
  C: { id: 'C', name: '废弃铁路编组站', short: '编组站' },
  D: { id: 'D', name: '白垩潮蚀断崖区', short: '潮蚀崖' },
};

// 固定主链尺寸（米）。X 以主链中轴为 0，Z 从南向北递增。
export const ACT1_DIMS = {
  corridor1: { x0: -5, x1: 5, z0: 0, z1: 24, length: 24 },
  checkpoint: { x0: -26, x1: 26, z0: 24, z1: 64 },
  module: { halfW: 29, depth: 80 },
  tide03: { x0: -22, x1: 22, z0: 224, z1: 274, warehouse: { x0: -12, x1: 12, z0: 238, z1: 264, height: 8.2 } },
  corridor2: { x0: -5, x1: 5, z0: 274, z1: 320, length: 46 },
  branch: {
    left: { x0: 0.8, x1: 34, z0: 320, z1: 420, doorX0: 0.8, doorX1: 4.6, exitX0: 0.8, exitX1: 4.6, length: 100 },
    right: { x0: -61.5, x1: -0.8, z0: 320, z1: 420, doorX0: -4.6, doorX1: -0.8, exitX0: -4.6, exitX1: -0.8, edgeX: -10.6, shelf: { x0: -62, x1: -52, z0: 328, z1: 412, topY: 3.2 }, length: 100 },
  },
  merge: { x0: -32, x1: 32, z0: 420, z1: 452 },
  pier: { cx: 0, cz: 492, r: 48, x0: -48, x1: 48, z0: 452, z1: 540, gateZ: 452, apronEnd: 492, finishZ: 516, northGateZ: 524 },
  spawn: { x: 0, y: 0.05, z: 5.0, yaw: Math.PI },
  routeRange: [500, 540],
};

export const MODULE_ROSTER = {
  A: ['runner', 'walker', 'hazmat', 'spitter', 'runner', 'walker', 'panzer', 'runner', 'hazmat', 'sentinel', 'walker', 'runner', 'spitter'],
  B: ['hazmat', 'walker', 'runner', 'spitter', 'panzer', 'hazmat', 'sentinel', 'walker', 'runner', 'spitter', 'panzer', 'hazmat'],
  C: ['runner', 'sentinel', 'walker', 'hazmat', 'spitter', 'panzer', 'runner', 'walker', 'sentinel', 'hazmat', 'runner', 'spitter'],
  D: ['hazmat', 'spitter', 'runner', 'panzer', 'walker', 'hazmat', 'sentinel', 'runner', 'panzer', 'walker', 'spitter', 'hazmat'],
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
  const s = branchSide === 'right' ? -1 : 1;
  const m1 = layout.segments.find(s => s.id === 'mod1');
  const m2 = layout.segments.find(s => s.id === 'mod2');
  const mid1 = (m1.startZ + m1.endZ) / 2;
  const mid2 = (m2.startZ + m2.endZ) / 2;
  const sp = ACT1_DIMS.spawn;
  return [
    { x: sp.x, z: sp.z, tag: 'spawn_corridor1' },
    { x: 0, z: 24.0, tag: 'corridor1_exit' },
    { x: 0, z: 42.0, tag: 'checkpoint_mid' },
    { x: 0, z: 64.0, tag: 'rg_node_choice' },
    { x: 0, z: mid1, tag: `${m1.id}_${m1.moduleId}_mid` },
    { x: 0, z: 144.0, tag: 'gate_mod1' },
    { x: 0, z: mid2, tag: `${m2.id}_${m2.moduleId}_mid` },
    { x: 0, z: 224.0, tag: 'gate_mod2' },
    { x: 3.2, z: 238.0, tag: 'tide_south_door' },
    { x: 12.0, z: 251.0, tag: 'tide_east_door' },
    { x: 12.5, z: 264.0, tag: 'tide_ne_corner' },
    { x: 0, z: 274.0, tag: 'gate_tide' },
    { x: 0, z: 297.0, tag: 'corridor2_mid' },
    { x: 0, z: 320.0, tag: 'branch_choice' },
    { x: s * 2.6, z: 321.4, tag: `branch_${branchSide}_door` },
    { x: s * 2.6, z: 418.6, tag: `branch_${branchSide}_exit` },
    { x: 0, z: 436.0, tag: 'merge_gatekeeper' },
    { x: 0, z: ACT1_DIMS.pier.gateZ, tag: 'gate_pier' },
    { x: 0, z: 484.0, tag: 'pier_mid' },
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
  const mod1 = { id: 'mod1', kind: 'industrial', moduleId: picked[0], name: ACT1_MODULES[picked[0]].name, x0: -29, x1: 29, startZ: 64, endZ: 144, depth: 80 };
  const mod2 = { id: 'mod2', kind: 'industrial', moduleId: picked[1], name: ACT1_MODULES[picked[1]].name, x0: -29, x1: 29, startZ: 144, endZ: 224, depth: 80 };
  const segments = [
    { id: 'corridor1', kind: 'corridor', name: '1号防雨检查走廊', x0: -5, x1: 5, startZ: 0, endZ: 24, depth: 24 },
    { id: 'checkpoint', kind: 'checkpoint', name: '南部检查站', x0: -26, x1: 26, startZ: 24, endZ: 64, depth: 40 },
    mod1, mod2,
    { id: 'tide03', kind: 'tide03', name: 'TIDE·03 号仓', x0: -22, x1: 22, startZ: 224, endZ: 274, depth: 50 },
    { id: 'corridor2', kind: 'corridor', name: '2号防雨补给走廊', x0: -5, x1: 5, startZ: 274, endZ: 320, depth: 46 },
    { id: 'branch_left', kind: 'branch', side: 'left', name: '蚀锈号 · 搁浅游轮', x0: 0.8, x1: 34, startZ: 320, endZ: 420, depth: 100 },
    { id: 'branch_right', kind: 'branch', side: 'right', name: '废弃港务办公区', x0: -61.5, x1: -0.8, startZ: 320, endZ: 420, depth: 100 },
    { id: 'merge', kind: 'merge', name: '汇合口 · 精英守门员', x0: -32, x1: 32, startZ: 420, endZ: 452, depth: 32 },
    { id: 'pier', kind: 'pier', name: '北部外闸门码头', x0: -48, x1: 48, startZ: 452, endZ: 540, depth: 88 },
  ];
  const layout = {
    version: 'BUILD68.7.2', seed, seedHash: rng.hash, moduleIds: picked,
    segments, spawn: { ...ACT1_DIMS.spawn },
    route: { left: null, right: null, waypoints: { left: [], right: [] } },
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
