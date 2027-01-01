// ============================================================
//  灰烬港区 · ASH HARBOR  —  写实废土城区 / 港区地图
//  · 外部素材：Poly Haven CC0 PBR 贴图 / HDRI / 扫描级道具
//  · 程序化结构：只负责用真实贴图拼装配件与街区，所有武器/敌人/主要道具均为外部模型
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

export const WORLD = { min: -104, max: 104, spawn: { x: 0, z: 95, yaw: 0 } };

export const DISTRICTS = [
  { id: 'checkpoint', name: '南部检查站', en: 'CHECKPOINT', x0: -30, x1: 30, z0: 76, z1: 106 },
  { id: 'plaza', name: '老城广场', en: 'OLD TOWN PLAZA', x0: -80, x1: -22, z0: 26, z1: 78 },
  { id: 'ruins', name: '塌陷住宅区', en: 'COLLAPSED QUARTER', x0: -106, x1: -44, z0: 74, z1: 106 },
  { id: 'market', name: '老城北街', en: 'NORTH BAZAAR', x0: -106, x1: -8, z0: -24, z1: 34 },
  { id: 'overpass', name: '高架断桥', en: 'BROKEN OVERPASS', x0: 4, x1: 100, z0: -26, z1: -2 },
  { id: 'containers', name: '集装箱码头', en: 'CONTAINER TERMINAL', x0: 16, x1: 106, z0: -106, z1: -26 },
  { id: 'warehouse', name: '西港仓库区', en: 'WEST DOCKS', x0: -106, x1: -8, z0: -106, z1: -24 },
  { id: 'mainroad', name: '主权大道', en: 'SOVEREIGN AVE', x0: -8, x1: 8, z0: -106, z1: 106 },
];

const rnd = (() => { let s = 20261218; return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
const rr = (a, b) => a + rnd() * (b - a);
const ri = (a, b) => Math.floor(rr(a, b + 1));

// ------------------------------------------------------------
//  贴图 / 材质
// ------------------------------------------------------------
const TEXDEF = {
  white:      { tex: 'painted_plaster_wall', tile: 3.0, tint: 0x9da09c },
  worn:       { tex: 'damaged_plaster', tile: 2.6, tint: 0xb0aea6 },
  cream:      { tex: 'painted_plaster_wall', tile: 3.2, tint: 0xa39d91 },
  brick:      { tex: 'brick_wall_005', tile: 2.4 },
  concrete:   { tex: 'concrete_wall_008', tile: 2.3 },
  concfloor:  { tex: 'concrete_floor', tile: 2.6, tint: 0x7f878c },
  asphalt:    { tex: 'road_damaged', tile: 2.8, tint: 0x7e8790 },
  // BUILD 61：灰烬港是阴雨海港——干裂沙漠泥地全部替换为深灰湿润柏油/磨损水泥（不再有戈壁干裂贴图）
  ground:     { tex: 'road_damaged', tile: 2.8, tint: 0xb4bcc2 },
  sand:       { tex: 'road_damaged', tile: 2.8, tint: 0xa8b0b6 },
  cobble:     { tex: 'cobblestone_floor_04', tile: 2.6 },
  corrugated: { tex: 'rusty_corrugated_iron', tile: 2.1 },
  // BUILD 65 P0 1.9：铁皮外墙准备 3 套不同锈蚀色温/板宽变体，按墙面哈希随机混贴
  corrugatedB:{ tex: 'rusty_corrugated_iron', tile: 1.82, tint: 0xa7b3bb },
  corrugatedC:{ tex: 'rusty_corrugated_iron', tile: 2.42, tint: 0xbdb09a },
  rust:       { tex: 'rusty_metal_04', tile: 2.2 },
  wood:       { tex: 'wood_planks_dirt', tile: 1.8 },
  plasterbrick: { tex: 'plaster_brick_01', tile: 2.6 },
  pbrick:     { tex: 'brick_wall_005', tile: 2.0, tint: 0xa69d90 },
  sandbag:    { tex: 'sand_01', tile: 1.5, tint: 0x8a8272 },
  steelPaint: { tex: 'steel_paint', tile: 2.6 },
  cgreen:     { tex: 'rusty_corrugated_iron', tile: 2.1, tint: 0x4c9a60 },
  cred:     { tex: 'rusty_corrugated_iron', tile: 2.1, tint: 0xb24a34 },
  cblue:     { tex: 'rusty_corrugated_iron', tile: 2.1, tint: 0x3a7cb8 },
  cochre:     { tex: 'rusty_corrugated_iron', tile: 2.1, tint: 0xcc9c38 },
  cgrey:     { tex: 'rusty_corrugated_iron', tile: 2.1, tint: 0x9c9c94 },
  // BUILD 47：建筑收口石材/基座/路缘石/碎砾
  trim:      { tex: 'concrete_wall_008', tile: 1.25, tint: 0x928b80 },
  trimDark:  { tex: 'damaged_plaster', tile: 1.35, tint: 0x686158 },
  curb:      { tex: 'concrete_wall_008', tile: 1.1, tint: 0x8d8f8a },
  rock:      { tex: 'concrete_wall_008', tile: 0.75, tint: 0x6f6a61 },
  // BUILD 48：建筑室内墙皮（独立于外立面，避免内墙露出外墙砖/波纹板/雨渍）
  inner:     { tex: 'damaged_plaster', tile: 2.5, tint: 0x8f887b },
};
const PLAINDEF = {
  dark:     { color: 0x1a1816, rough: 0.98, metal: 0.0 },
  dark2:    { color: 0x25211c, rough: 0.95, metal: 0.0 },
  interior: { color: 0x2a251f, rough: 0.96, metal: 0.0 },
  metalDark:{ color: 0x3a3d3e, rough: 0.55, metal: 0.75 },
  metalGal: { color: 0x8a8d8a, rough: 0.5, metal: 0.65 },
  rebar:    { color: 0x4a3226, rough: 0.85, metal: 0.4 },
  glass:    { color: 0x0e1518, rough: 0.15, metal: 0.35 },
  tarp:     { color: 0x7b7461, rough: 0.94, metal: 0.0, side: THREE.DoubleSide },
  tarpRed:  { color: 0x8a3f32, rough: 0.9, metal: 0.0 },
  awningA:  { color: 0xcbbfa6, rough: 0.92 },
  awningB:  { color: 0x9c4a3a, rough: 0.92 },
  awningC:  { color: 0x4e6a72, rough: 0.92 },
  tire:     { color: 0x141414, rough: 0.95 },
  paintY:   { color: 0x9a8032, rough: 0.88 },
  paintW:   { color: 0x9b978c, rough: 0.90 },
  water:    { color: 0x1c2422, rough: 0.2, metal: 0.4 },
  emissive: { color: 0x1b1b1b, rough: 0.6, emissive: 0xffa04c, emissiveIntensity: 1.25 },
  lampRed:  { color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 2.0, rough: 0.5 },
  lampGlass:{ color: 0xc9b18b, rough: 0.36, metal: 0.0, emissive: 0xffb267, emissiveIntensity: 0.72, side: THREE.DoubleSide }, // BUILD 63 P1：内凹磨砂暖琥珀玻璃灯罩（克制亮度）
  lampDoor: { color: 0x555c5f, rough: 0.52, metal: 0.52 }, // BUILD 63 P1：路灯检修门盖板
  cloth1:   { color: 0x9a8c74, rough: 0.95, side: THREE.DoubleSide },
  leaf:     { color: 0x595f49, rough: 0.92, side: THREE.DoubleSide },
  cloth2:   { color: 0x5f6f73, rough: 0.95, side: THREE.DoubleSide },
  cloth3:   { color: 0x7a3d33, rough: 0.95, side: THREE.DoubleSide },
  windowGlass: { color: 0x16242c, rough: 0.06, metal: 0.15 },
  windowDark:  { color: 0x0b1014, rough: 0.28, metal: 0.15, emissive: 0x0d1419, emissiveIntensity: 0.25 },
  windowWarm:  { color: 0x2c1e15, rough: 0.58, metal: 0.0, emissive: 0xe39a52, emissiveIntensity: 0.92 }, // BUILD 63：暖窗收敛为琥珀色小范围，不过曝泛橙
  windowDim:   { color: 0x241d17, rough: 0.62, metal: 0.0, emissive: 0xb87a48, emissiveIntensity: 0.38 },
  grate:       { color: 0x3c4549, rough: 0.56, metal: 0.36 }, // BUILD 63 P1：雨水篦子改为可读的潮湿铸铁，不再像纯黑方块
  brass:       { color: 0x8e713a, rough: 0.35, metal: 0.85 },
  gutter:      { color: 0x2b3335, rough: 0.46, metal: 0.30 }, // BUILD 63 P1：排水沟冷灰湿钢，避免路缘黑条硬边
  leafDry:     { color: 0x675a40, rough: 0.94, metal: 0.0, side: THREE.DoubleSide },
  leafGreen:   { color: 0x3e4435, rough: 0.93, metal: 0.0, side: THREE.DoubleSide },
  root:        { color: 0x34271b, rough: 0.95, metal: 0.0 },
};

let MAXANISO = 16;

const HD2K_NAMES = new Set(['brick_wall_005','cobblestone_floor_04','concrete_floor','concrete_wall_008','damaged_plaster','dry_ground_01','painted_plaster_wall','plaster_brick_01','road_damaged','rusty_corrugated_iron','rusty_metal_04','sand_01','wood_planks_dirt']);
async function loadTexMaps(renderer, onProgress, useHD = false) {
  const loader = new THREE.TextureLoader();
  const names = [...new Set(Object.values(TEXDEF).map(d => d.tex))];
  const maps = {};
  let done = 0; const total = names.length * 3;
  await Promise.all(names.map(async (n) => {
    // BUILD 47：桌面端优先读 2K PBR（4 倍像素量），触屏/加载失败时回退 1K，兼顾清晰度与手机显存
    let base = (useHD && HD2K_NAMES.has(n)) ? './assets/tex2k/' : './assets/tex/';
    let [diff, nor, arm] = await Promise.all([
      loader.loadAsync(`${base}${n}_diff.webp?v=68.7.4`).catch(() => loader.loadAsync(`./assets/tex/${n}_diff.webp?v=68.7.4`)),
      loader.loadAsync(`${base}${n}_nor.webp?v=68.7.4`).catch(() => loader.loadAsync(`./assets/tex/${n}_nor.webp?v=68.7.4`)),
      loader.loadAsync(`${base}${n}_arm.webp?v=68.7.4`).catch(() => loader.loadAsync(`./assets/tex/${n}_arm.webp?v=68.7.4`)),
    ]);
    done += 3; onProgress && onProgress(done / total);
    diff.colorSpace = THREE.SRGBColorSpace;
    for (const t of [diff, nor, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(16, MAXANISO); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; }
    arm.colorSpace = THREE.NoColorSpace;
    maps[n] = { diff, nor, arm };
  }));
  return maps;
}

// 集装箱喷漆钢板：五种旧漆色，程序化生成掉漆/锈流/泥渍贴图（供真实几何波纹板使用）
const CONT_PAINT = {
  cgreen:  { base: [74, 92, 64],   hi: [98, 112, 82],   lo: [40, 54, 36],  rust: [108, 62, 36],  seed: 1103 },
  cred:    { base: [142, 70, 44],  hi: [172, 94, 62],   lo: [74, 34, 22],  rust: [112, 54, 30],  seed: 2207 },
  cblue:   { base: [48, 66, 88],   hi: [74, 94, 114],   lo: [24, 34, 48],  rust: [92, 56, 36],   seed: 3301 },
  cochre:  { base: [148, 108, 54], hi: [176, 136, 76],  lo: [76, 52, 26],  rust: [110, 68, 36],  seed: 4409 },
  cgrey:   { base: [112, 108, 98], hi: [140, 136, 126], lo: [58, 56, 52],  rust: [100, 64, 40],  seed: 5503 },
};
function makeContainerPaintTex(p) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  let sd = p.seed >>> 0; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const rgb = (a, m = 1, al = 1) => `rgba(${Math.min(255, a[0] * m) | 0},${Math.min(255, a[1] * m) | 0},${Math.min(255, a[2] * m) | 0},${al})`;
  // 底色：上略亮、下压暗，模拟雨水冲刷与积灰
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, rgb(p.hi, 0.92)); gr.addColorStop(0.45, rgb(p.base, 1)); gr.addColorStop(1, rgb(p.lo, 1.06));
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  // 大块旧漆色差 / 晒褪斑
  for (let i = 0; i < 150; i++) {
    const x = R() * 512, y = R() * 512, rx = 18 + R() * 92, ry = 14 + R() * 72;
    g.fillStyle = R() < 0.5 ? rgb(p.hi, 1, 0.03 + R() * 0.055) : rgb(p.lo, 0.9, 0.03 + R() * 0.06);
    g.beginPath(); g.ellipse(x, y, rx, ry, R() * 3, 0, 6.283); g.fill();
  }
  // 竖向雨痕 / 锈水流挂
  for (let i = 0; i < 54; i++) {
    const x = R() * 512, y0 = R() * 260, w = 1 + R() * 5, len = 40 + R() * 290;
    const lg = g.createLinearGradient(0, y0, 0, y0 + len);
    lg.addColorStop(0, rgb(p.rust, 0.9, 0.08 + R() * 0.2)); lg.addColorStop(0.45, rgb(p.rust, 0.8, 0.05 + R() * 0.1)); lg.addColorStop(1, rgb(p.rust, 0.65, 0));
    g.fillStyle = lg; g.fillRect(x, y0, w, len);
  }
  // 较粗的锈蚀条带
  for (let i = 0; i < 18; i++) {
    const x = 12 + R() * 488, y = R() * 420, w = 2 + R() * 11, h = 26 + R() * 130;
    const lg = g.createLinearGradient(0, y, 0, y + h);
    lg.addColorStop(0, rgb(p.rust, 0.72, 0)); lg.addColorStop(0.22, rgb(p.rust, 1.0, 0.26 + R() * 0.3)); lg.addColorStop(0.75, rgb(p.rust, 0.8, 0.12 + R() * 0.12)); lg.addColorStop(1, rgb(p.rust, 0.6, 0));
    g.fillStyle = lg; g.fillRect(x, y, w, h);
  }
  // 底部积泥 / 潮渍
  const bg = g.createLinearGradient(0, 330, 0, 512);
  bg.addColorStop(0, 'rgba(26,20,14,0)'); bg.addColorStop(0.62, 'rgba(30,22,15,0.34)'); bg.addColorStop(1, 'rgba(18,13,9,0.66)');
  g.fillStyle = bg; g.fillRect(0, 325, 512, 187);
  // 顶缘轻微泛白积尘
  const tg = g.createLinearGradient(0, 0, 0, 40); tg.addColorStop(0, 'rgba(232,220,196,0.14)'); tg.addColorStop(1, 'rgba(232,220,196,0)');
  g.fillStyle = tg; g.fillRect(0, 0, 512, 40);
  // 锈斑团（底部角落更密）
  const spots = [];
  for (const [x0, y0] of [[34, 468], [470, 474], [86, 452], [430, 448], [250, 486]]) spots.push([x0 + (R() - 0.5) * 46, y0 + (R() - 0.5) * 34, 11 + R() * 16]);
  for (let i = 0; i < 34; i++) spots.push([R() * 512, 60 + R() * 430, 2 + R() * 9]);
  for (const [x, y, r] of spots) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r * 1.55);
    rg.addColorStop(0, rgb(p.rust, 1.05, 0.55 + R() * 0.25)); rg.addColorStop(0.42, rgb(p.rust, 0.85, 0.28 + R() * 0.14)); rg.addColorStop(1, rgb(p.rust, 0.7, 0));
    g.fillStyle = rg; g.beginPath(); g.ellipse(x, y, r * 1.15, r * (0.72 + R() * 0.6), R() * 3, 0, 6.283); g.fill();
  }
  // 细碎划痕与掉漆点
  for (let i = 0; i < 90; i++) {
    const x = R() * 512, y = 36 + R() * 450, w = 1 + R() * 16, h = 1 + R() * 2.2;
    g.fillStyle = R() < 0.4 ? rgb(p.hi, 1.25, 0.12 + R() * 0.16) : rgb(p.lo, 0.7, 0.25 + R() * 0.3);
    g.fillRect(x, y, w, h);
  }
  // 细颗粒
  for (let i = 0; i < 1700; i++) {
    const x = R() * 512, y = R() * 512;
    g.fillStyle = R() < 0.5 ? `rgba(255,238,214,${(R() * 0.035).toFixed(3)})` : `rgba(0,0,0,${(R() * 0.05).toFixed(3)})`;
    g.fillRect(x, y, 1 + R() * 2, 1 + R() * 2);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = Math.min(8, MAXANISO); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  return tex;
}

// ============================================================
// BUILD 52：世界空间连续干湿场（覆盖 [-160,160]²，R 通道 = 0 干 → 0.5 微湿 → 1 湿透）
//  · 多频噪声 + 道路车辙/路拱/排水沟偏置，生成随机自然的干湿过渡而不是整块干/湿二值
// ============================================================
const wetShaderRefs = [];
const wetWaveUniforms = { tWave: null, rect: [0, 0, 1, 1], gain: 3.0, ready: false, size: 256, decode: 1.0, bias: 0.0 };
// BUILD 67：击水局部波包遮罩（只允许涟漪在落点附近生效，绝不覆盖整块水坑的静水细纹/反光/粗糙度）
const BR_MAX = 4;
const bulletRippleState = Array.from({ length: BR_MAX }, () => ({ x: 0, z: 0, age: 0, life: 0, r: 1.2, a: 0 }));
let brSlot = 0;
function pushBulletRippleUniforms() {
  for (const sh of wetShaderRefs) {
    if (!sh.uniforms.uBulletRip) continue;
    for (let i = 0; i < BR_MAX; i++) {
      const b = bulletRippleState[i];
      let k = 0;
      if (b.life > 0 && b.age < b.life) {
        const u = b.age / b.life;
        k = b.a * Math.pow(1 - u, 0.7) * Math.min(1, b.age / 0.07);
      }
      sh.uniforms.uBulletRip.value[i].set(b.x, b.z, k, b.r);
    }
  }
}
function addBulletRippleLocal(x, z, strength = 1) {
  // 同一位置/相邻霰弹弹丸合并到已有槽，避免 4 个槽被同一发弹丸瞬间写满
  for (let i = 0; i < BR_MAX; i++) {
    const b = bulletRippleState[i];
    if (b.life > 0 && b.age < b.life && Math.hypot(b.x - x, b.z - z) < 0.55) { b.x = (b.x + x) * 0.5; b.z = (b.z + z) * 0.5; b.age = 0; b.life = Math.max(b.life, 2.8); b.a = Math.max(b.a, 0.92); b.r = Math.max(b.r, 1.15 + 0.42 * strength); pushBulletRippleUniforms(); return; }
  }
  const b = bulletRippleState[brSlot]; brSlot = (brSlot + 1) % BR_MAX;
  b.x = x; b.z = z; b.age = 0; b.life = 2.8; b.a = 0.92; b.r = 1.15 + 0.42 * strength;
  pushBulletRippleUniforms();
}
function tickBulletRipples(dt) {
  let any = false;
  for (let i = 0; i < BR_MAX; i++) { const b = bulletRippleState[i]; if (b.life > 0 && b.age < b.life) { b.age += dt; any = true; if (b.age >= b.life) b.life = 0; } }
  if (any) pushBulletRippleUniforms();
  return any;
}
function pushWetWaveUniforms(tex, rect) {
  if (!tex || !rect) return;
  const sz = rect.size || 256, byteMode = !!rect.byteMode;
  wetWaveUniforms.tWave = tex; wetWaveUniforms.rect = [rect.cx - rect.half, rect.cz - rect.half, rect.half * 2, 0]; wetWaveUniforms.ready = true;
  wetWaveUniforms.size = sz; wetWaveUniforms.decode = byteMode ? 4.0 : 1.0; wetWaveUniforms.bias = byteMode ? 0.5 : 0.0;
  for (const sh of wetShaderRefs) {
    if (!sh.uniforms.uWaveTex) continue;
    sh.uniforms.uWaveTex.value = tex;
    sh.uniforms.uWaveRect.value.set(wetWaveUniforms.rect[0], wetWaveUniforms.rect[1], wetWaveUniforms.rect[2], 0);
    // BUILD 63 P0：按波场实际分辨率动态计算采样步长（128/256 不再共用 1/256）+ 高度图解码参数
    if (sh.uniforms.uWaveTexel) sh.uniforms.uWaveTexel.value = 1.0 / sz;
    if (sh.uniforms.uWaveGain) sh.uniforms.uWaveGain.value = 1.05 * (sz / 256);
    if (sh.uniforms.uWaveDecode) sh.uniforms.uWaveDecode.value = wetWaveUniforms.decode;
    if (sh.uniforms.uWaveBias) sh.uniforms.uWaveBias.value = wetWaveUniforms.bias;
  }
}
// BUILD 63b：把所有逻辑水坑（含连通水链）羽化烘进世界干湿场（[-104,104]² 1024²，约 0.20m/texel，小水坑不再被低分辨率+大模糊抹平）
const WET_FIELD_HALF = 104;
function bakeWetField(wetTex, puddles) {
  if (!wetTex || !wetTex.image || !puddles || !puddles.length) return;
  const S = wetTex.image.width, half = WET_FIELD_HALF;
  // BUILD 68.7.6 hotfix 5：遮罩改在 256² 低分辨率画布上模糊（Skia CPU 对 1024² 大路径 blur 极慢，旧港切换会卡 10s+），
  // 再在 1024² 烘培循环里做双线性采样；视觉过渡等价，初始化耗时大幅下降。
  const M = Math.min(S, 256), pxm = M / (half * 2);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = M; return c; };
  const coreCv = mk(), haloCv = mk();
  const cg = coreCv.getContext('2d'), hg = haloCv.getContext('2d');
  cg.fillStyle = '#000'; cg.fillRect(0, 0, M, M); hg.fillStyle = '#000'; hg.fillRect(0, 0, M, M);
  // 所有水坑合成单条 Path2D 一次性填充（nonzero 取并集）。BUILD 68.7.6 hotfix 5c：
  // 不再逐点塞 47k 个多边形顶点（Skia 软件栅格对超大 Path2D 取像素要 3~13s），改用 849 个旋转椭圆近似水坑轮廓，
  // 配合多层 FBM 破边已经足够；256² 掩码取像素从数秒降到 ~0.15s。
  const corePath = new Path2D(), haloPath = corePath;
  for (const p of puddles) {
    if (!isFinite(p.x) || !isFinite(p.z) || !isFinite(p.c) || !isFinite(p.s)) continue;
    const px = (p.x + half) * pxm, py = (p.z + half) * pxm;
    const rx = Math.max(0.6, p.w * 0.5 * pxm), ry = Math.max(0.6, p.d * 0.5 * pxm);
    const rot = Math.atan2(p.s, p.c);
    corePath.moveTo(px + rx * Math.cos(rot), py + rx * Math.sin(rot));
    corePath.ellipse(px, py, rx, ry, rot, 0, 6.2831853);
    corePath.closePath();
  }
  cg.fillStyle = '#ffffff'; cg.fill(corePath);
  hg.fillStyle = '#e8e8e8'; hg.fill(haloPath);
  const coreRaw = cg.getImageData(0, 0, M, M).data, haloRaw = hg.getImageData(0, 0, M, M).data;
  const _chan = (d) => { const a = new Float32Array(M * M); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255; return a; };
  // 分两趟就地盒式模糊（先水平写入临时数组，再垂直写回）
  function blurMask(arr, r, passes) {
    if (r <= 0) return arr;
    let tmp = new Float32Array(M * M); const win = r * 2 + 1;
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < M; y++) {
        const row = y * M; let sum = 0;
        for (let x = -r; x <= r; x++) sum += arr[row + Math.min(M - 1, Math.max(0, x))];
        for (let x = 0; x < M; x++) {
          tmp[row + x] = sum / win;
          sum += arr[row + Math.min(M - 1, x + r + 1)] - arr[row + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < M; x++) {
        let sum = 0;
        for (let y = -r; y <= r; y++) sum += tmp[Math.min(M - 1, Math.max(0, y)) * M + x];
        for (let y = 0; y < M; y++) {
          arr[y * M + x] = sum / win;
          sum += tmp[Math.min(M - 1, y + r + 1) * M + x] - tmp[Math.max(0, y - r) * M + x];
        }
      }
    }
    return arr;
  }
  const core = blurMask(_chan(coreRaw), 1, 1);
  const halo = blurMask(_chan(haloRaw), 2, 2);
  const data = wetTex.image.data;
  const ms = M / S;
  for (let j = 0; j < S; j++) {
    const fy = (j + 0.5) * ms - 0.5;
    let y0 = Math.floor(fy); const ty = fy - y0; if (y0 < 0) y0 = 0; else if (y0 > M - 1) y0 = M - 1;
    const y1 = y0 < M - 1 ? y0 + 1 : y0;
    const row0 = y0 * M, row1 = y1 * M;
    for (let i = 0; i < S; i++) {
      const fx = (i + 0.5) * ms - 0.5;
      let x0 = Math.floor(fx); const tx = fx - x0; if (x0 < 0) x0 = 0; else if (x0 > M - 1) x0 = M - 1;
      const x1 = x0 < M - 1 ? x0 + 1 : x0;
      const k00 = row0 + x0, k10 = row0 + x1, k01 = row1 + x0, k11 = row1 + x1;
      const cx = core[k00] + (core[k10] - core[k00]) * tx;
      const cMask = cx + ((core[k01] + (core[k11] - core[k01]) * tx) - cx) * ty;
      const hx = halo[k00] + (halo[k10] - halo[k00]) * tx;
      const hMask = hx + ((halo[k01] + (halo[k11] - halo[k01]) * tx) - hx) * ty;
      const x = -half + (i + 0.5) / S * half * 2, z = -half + (j + 0.5) / S * half * 2;
      const k = (j * S + i) * 4;
      // 各向同性多层 FBM（不同频率旋转叠加，绝不单轴拉长）
      const iso = (fx2, fz2, rot, oct, seed) => {
        const cr = Math.cos(rot), sr = Math.sin(rot); let acc = 0, amp = 0.55, f = 1, nrm = 0;
        for (let o = 0; o < oct; o++) {
          const px = (x * cr - z * sr) * fx2 * f + seed + o * 7.3, pz = (x * sr + z * cr) * fz2 * f + seed * 1.7 - o * 4.1;
          const ix = Math.floor(px), iz = Math.floor(pz), ux = px - ix, uz = pz - iz; const sx = ux * ux * (3 - 2 * ux), sz = uz * uz * (3 - 2 * uz);
          const hh = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul((seed * 131 + o * 17) | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
          const a = hh(ix, iz), b = hh(ix + 1, iz), c = hh(ix, iz + 1), d = hh(ix + 1, iz + 1);
          acc += (a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz) * amp; nrm += amp; amp *= 0.5; f *= 2.07;
        }
        return acc / nrm;
      };
      const n1 = iso(0.030, 0.030, 0.35, 4, 3.1);
      const n2 = iso(0.085, 0.085, 1.15, 3, 9.7);
      const n3 = iso(0.230, 0.230, 2.05, 2, 17.3);
      const isoN = n1 * 0.55 + n2 * 0.31 + n3 * 0.14;
      const base = data[k] / 255;
      // 三层：底噪干/微潮；halo 二级薄水膜（宽过渡带）；core 主积水（各向同性噪声破边）
      const edgeBreak = 0.90 + (isoN - 0.5) * 0.34;
      let v = Math.max(base * 0.54, hMask * 0.68 * (0.84 + 0.24 * n2), cMask * edgeBreak);
      v += (isoN - 0.5) * 0.07 + (n3 - 0.5) * 0.025;
      v = Math.max(0, Math.min(1, v));
      data[k] = Math.round(v * 255);
      data[k + 1] = Math.round(Math.max(0, Math.min(1, n3)) * 255);
      data[k + 2] = Math.round(Math.max(0, Math.min(1, n2)) * 255);
    }
  }
  wetTex.needsUpdate = true;
  try { wetTex.userData.baked = (wetTex.userData.baked || 0) + 1; wetTex.userData.puddles = puddles.length; } catch (e) {}
}

function makeWetFieldTexture() {
  const S = 1024, half = WET_FIELD_HALF;
  const data = new Uint8Array(S * S * 4);
  const h2 = (ix, iz, s) => { let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, z, s) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); const a = h2(ix, iz, s), b = h2(ix + 1, iz, s), c = h2(ix, iz + 1, s), d = h2(ix + 1, iz + 1, s); return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz; };
  const fbm = (x, z, oct, s) => { let a = 0, amp = 0.55, f = 1, nrm = 0; for (let i = 0; i < oct; i++) { a += vn(x * f, z * f, s + i * 17) * amp; nrm += amp; amp *= 0.5; f *= 2.03; } return a / nrm; };
  for (let j = 0; j < S; j++) {
    const z = -half + (j + 0.5) / S * half * 2;
    for (let i = 0; i < S; i++) {
      const x = -half + (i + 0.5) / S * half * 2;
      const base = fbm(x * 0.034 + 10, z * 0.034 + 5, 4, 11);
      const med = fbm(x * 0.115 + 3, z * 0.115 + 9, 3, 31);
      const fine = fbm(x * 0.42 + 1, z * 0.42 + 7, 2, 57);
      // BUILD 52b：拉开干 / 微湿 / 湿透三档对比，避免整条路一个湿度
      let wet = base * 0.58 + med * 0.30 + fine * 0.12;
      wet = (wet - 0.52) * 2.15 + 0.46;
      // 主路：车辙/路缘排水沟更湿、路拱中间明显更干
      if (Math.abs(x) < 8.8 && z > -104 && z < 104) {
        const ax = Math.abs(x);
        const tracks = Math.exp(-((ax - 3.35) * (ax - 3.35)) / 1.35) * 0.135 + Math.exp(-((ax - 6.55) * (ax - 6.55)) / 0.80) * 0.105;
        const crown = -Math.exp(-(x * x) / 2.4) * 0.085;
        wet += tracks + crown + 0.024;
      }
      // 港区混凝土 / 西港：低洼大片薄水膜；广场石板略湿；老城沙土保持较小湿润斑块
      if ((x > 9.5 && z < -24) || (x < -9.5 && z < -26)) wet += 0.045;
      else if (x > -79 && x < -33 && z > 36 && z < 70) wet += 0.012;
      else if (x < -9.5 && z > -24) wet -= 0.030;
      wet = Math.max(0, Math.min(1, wet));
      wet = Math.max(0, Math.min(1, (wet - 0.17) / 0.70));
      // 细微颗粒破边
      wet = Math.max(0, Math.min(1, wet + (fine - 0.5) * 0.055));
      const k = (j * S + i) * 4;
      data[k] = Math.round(wet * 255); data[k + 1] = Math.round(fine * 255); data[k + 2] = Math.round(med * 255); data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.needsUpdate = true;
  tex.name = 'WetFieldTex';
  return tex;
}

// 给地面材质注入连续干湿过渡（颜色冷调压暗 / 粗糙度连续变化 / 法线随湿润平滑化）
function injectWetGround(mat, wetTex) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWetField = { value: wetTex };
    shader.uniforms.uWetHalf = { value: WET_FIELD_HALF };
    shader.uniforms.uWaveTex = { value: wetWaveUniforms.tWave || wetTex };
    shader.uniforms.uWaveRect = { value: new THREE.Vector4(wetWaveUniforms.rect[0], wetWaveUniforms.rect[1], wetWaveUniforms.rect[2], 0) };
    shader.uniforms.uWaveGain = { value: 1.05 }; shader.uniforms.uWaveTexel = { value: 1.0 / 256.0 };
    shader.uniforms.uWaveDecode = { value: 1.0 }; shader.uniforms.uWaveBias = { value: 0.0 };
    shader.uniforms.uBulletRip = { value: Array.from({ length: BR_MAX }, () => new THREE.Vector4(0, 0, 0, 1.25)) };
    wetShaderRefs.push(shader); pushBulletRippleUniforms();
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWetWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWetWorld; uniform sampler2D uWetField; uniform float uWetHalf;
        uniform sampler2D uWaveTex; uniform vec4 uWaveRect; uniform float uWaveGain; uniform float uWaveTexel; uniform float uWaveDecode; uniform float uWaveBias; uniform vec4 uBulletRip[4];
        // BUILD 63 P0：无 sin 大坐标哈希（Dave Hoskins），配合 mod 周期折叠，mediump 移动 GPU 也不像素化/花屏
        float wHash(vec2 p){ p = mod(p, 289.0); vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float wNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        // 各向同性旋转 FBM（每层旋转矩阵夹角不同，绝不出现单轴拉长的“斜条纹创可贴”）
        float wetFbmIso(vec2 p) {
          float a = 0.0, amp = 0.55, nrm = 0.0;
          mat2 r1 = mat2(0.94, -0.34, 0.34, 0.94);
          mat2 r2 = mat2(0.36, 0.93, -0.93, 0.36);
          mat2 r3 = mat2(0.71, 0.70, -0.70, 0.71);
          vec2 q = p * 0.55;
          for (int i = 0; i < 3; i++) {
            a += wNoise(q) * amp; nrm += amp; amp *= 0.52;
            q = (i == 0 ? r1 : (i == 1 ? r2 : r3)) * q * 2.07 + vec2(13.7, 7.1);
          }
          float micro = wNoise(p * 2.6 + 4.2) * 0.34 + wNoise(p * 5.1 - 1.3) * 0.12;
          return (a / nrm) * 0.62 + micro * 0.38;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 wetUV = clamp((vWetWorld.xz + uWetHalf) / (uWetHalf * 2.0), vec2(0.002), vec2(0.998));
        float wetBase = texture2D(uWetField, wetUV).r;
        // BUILD 65 1.8：B 通道 = 室内掩码（1 室外 / 0 屋顶下室内）；室内地面不积水、不镜面反光
        float outdoorMask = texture2D(uWetField, wetUV).b;
        float indoorK = smoothstep(0.22, 0.82, outdoorMask);
        float fIso = wetFbmIso(vWetWorld.xz);
        float fFine = wNoise(vWetWorld.xz * 7.3 + 2.7);
        // BUILD 65 1.7：收窄湿膜/积水过渡，去掉软笔刷白圈
        float rawWet = (wetBase + (fIso - 0.5) * 0.17 + (fFine - 0.5) * 0.032) * mix(0.08, 1.0, indoorK);
        float wetMask = smoothstep(0.12, 0.52, rawWet);                 // 干面 → 微潮
        float wetFilm = smoothstep(0.49, 0.61, rawWet);                 // 二级薄水膜（只保留窄一圈暗湿过渡）
        float wetPuddle = smoothstep(0.71, 0.83, rawWet);               // 主积水（边界干净，不糊成白斑）
        // 阴雨湿沥青：冷灰蓝湿润底调（不再用 1.62 倍泛白提亮制造白边，但保留夜间可读的湿路冷灰反照）
        vec3 dryBase = diffuseColor.rgb;
        float lumWet = dot(dryBase, vec3(0.2126, 0.7152, 0.0722));
        vec3 dampBase = mix(dryBase * vec3(0.88, 0.99, 1.15) + vec3(0.020, 0.030, 0.046), vec3(0.040, 0.055, 0.076), 0.46);
        dampBase = mix(dampBase, vec3(lumWet) * vec3(0.94, 1.08, 1.30) + vec3(0.026, 0.038, 0.056), 0.28);
        diffuseColor.rgb = mix(dryBase, dampBase, wetMask);
        vec3 filmCol = diffuseColor.rgb * vec3(0.84, 0.92, 1.06) + vec3(0.010, 0.015, 0.023);
        diffuseColor.rgb = mix(diffuseColor.rgb, filmCol, wetFilm * 0.52);
        // 主积水：通透深钢蓝水色（低漫反射 + 高 Fresnel，高光交给天光/SSR/波场细波峰）
        vec3 waterCol = vec3(0.020, 0.032, 0.048) + dampBase * vec3(0.26, 0.34, 0.46);
        diffuseColor.rgb = mix(diffuseColor.rgb, waterCol, wetPuddle * 0.92);
        // 积水边缘湿圈：一条极窄的深色潮线，禁止亮白轮廓
        float shore = smoothstep(0.66, 0.73, rawWet) * (1.0 - smoothstep(0.75, 0.85, rawWet));
        diffuseColor.rgb *= 1.0 - 0.15 * shore;
        // 2D 波场：采样高度场梯度直接参与地面法线/水色（不依赖 SSR Pass 是否存在）
        float waveH = 0.0; vec2 wg = vec2(0.0); float waveIn = 0.0;
        if (wetPuddle > 0.01 && uWaveRect.z > 1.0) {
          vec2 wuv = (vWetWorld.xz - uWaveRect.xy) / uWaveRect.z;
          if (wuv.x > 0.004 && wuv.x < 0.996 && wuv.y > 0.004 && wuv.y < 0.996) {
            waveIn = smoothstep(0.0, 0.08, min(min(wuv.x, 1.0 - wuv.x), min(wuv.y, 1.0 - wuv.y))) * wetPuddle;
            // BUILD 67：击水后只在落点局部半径内显示波场扰动，径向范围外静水完全不受影响（修复整块水坑发蓝发雾突变）
            float brAny = 0.0, brK = 0.0;
            for (int bi = 0; bi < 4; bi++) {
              vec4 br = uBulletRip[bi];
              if (br.z > 0.001) {
                brAny = max(brAny, br.z);
                float bd = length(vWetWorld.xz - br.xy);
                brK = max(brK, (1.0 - smoothstep(br.w * 0.16, br.w, bd)) * br.z);
              }
            }
            if (brAny > 0.001) waveIn *= brK;
            float tx = uWaveTexel * 2.0;
            waveH = (texture2D(uWaveTex, wuv).r - uWaveBias) * uWaveDecode;
            float hL = (texture2D(uWaveTex, wuv - vec2(tx, 0.0)).r - uWaveBias) * uWaveDecode, hR = (texture2D(uWaveTex, wuv + vec2(tx, 0.0)).r - uWaveBias) * uWaveDecode;
            float hD = (texture2D(uWaveTex, wuv - vec2(0.0, tx)).r - uWaveBias) * uWaveDecode, hU = (texture2D(uWaveTex, wuv + vec2(0.0, tx)).r - uWaveBias) * uWaveDecode;
            wg = vec2(hR - hL, hU - hD) * uWaveGain * waveIn;
            float wl = length(wg); if (wl > 0.24) wg *= 0.24 / wl;
            // BUILD 65 1.7：细同心波峰用清晰冷灰高光脊 + 波谷压暗，克制幅度不泛白雾
            float wLoc = clamp((waveH - (hL + hR + hD + hU) * 0.25) * 3.8, -0.24, 0.24);
            float wMag = clamp(length(wg), 0.0, 0.46);
            float wRim = smoothstep(0.035, 0.24, wMag);
            diffuseColor.rgb += vec3(0.058, 0.076, 0.098) * wRim * 0.72 * waveIn;
            diffuseColor.rgb *= 1.0 + wLoc * 0.46 * waveIn;
          }
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // BUILD 65 1.7：干/微潮 0.86–0.94 → 薄水膜 0.38–0.56 → 主积水 0.060–0.105（更清晰镜面高光）
        float dryRough = clamp(roughnessFactor, 0.86, 0.94);
        roughnessFactor = mix(dryRough, 0.86, wetMask);
        roughnessFactor = mix(roughnessFactor, mix(0.56, 0.38, wetFilm), wetFilm * 0.94);
        roughnessFactor = mix(roughnessFactor, mix(0.105, 0.060, smoothstep(0.74, 0.94, rawWet)), wetPuddle);
        roughnessFactor = clamp(roughnessFactor, 0.055, 0.95);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 wetUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        normal = normalize(mix(normal, wetUp, clamp(wetMask * 0.26 + wetFilm * 0.18 + wetPuddle * 0.34, 0.0, 0.72)));
        if (waveIn > 0.01) {
          vec3 wgView = mat3(viewMatrix) * vec3(wg.x, 0.0, wg.y);
          normal = normalize(normal + wgView * 0.135);
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // BUILD 65 1.7：真实湿面 Fresnel 天光高光（即使低画质无 SSR，也能读出清透水面/湿膜）
        {
          vec3 wView = normalize(vViewPosition);
          float wNdv = clamp(dot(normalize(normal), wView), 0.0, 1.0);
          float wFres = pow(1.0 - wNdv, 3.4);
          float wetSpecK = wetPuddle * 0.92 + wetFilm * 0.42 + wetMask * 0.08;
          vec3 skySheen = mix(vec3(0.085, 0.112, 0.145), vec3(0.205, 0.250, 0.292), wFres);
          reflectedLight.indirectSpecular += skySheen * (0.10 + 0.90 * wFres) * wetSpecK * indoorK;
        }`);
  };
  mat.customProgramCacheKey = () => 'wetground65';
  mat.needsUpdate = true;
}

// BUILD 65 1.8：建筑屋顶室内掩码写入湿场 B 通道（255 室外 / 0 室内），地面湿膜与 SSR 共用
function bakeIndoorMask(wetTex, roofs) {
  if (!wetTex || !wetTex.image || !wetTex.image.data) return;
  const S = wetTex.image.width, half = WET_FIELD_HALF, data = wetTex.image.data;
  // BUILD 68.7.6 hotfix 5：直接栅格化矩形到字节掩码，省掉 1024² canvas 填充 + getImageData
  const mask = new Uint8Array(S * S); mask.fill(255);
  for (const r of (roofs || [])) {
    const x0 = Math.max(-half, r.x0), x1 = Math.min(half, r.x1), z0 = Math.max(-half, r.z0), z1 = Math.min(half, r.z1);
    if (x1 <= x0 || z1 <= z0) continue;
    const px0 = (x0 + half) / (half * 2) * S, px1 = (x1 + half) / (half * 2) * S;
    const pz0 = (z0 + half) / (half * 2) * S, pz1 = (z1 + half) / (half * 2) * S;
    const ix0 = Math.max(0, Math.floor(px0)), ix1 = Math.min(S, Math.ceil(px1));
    const iz0 = Math.max(0, Math.floor(pz0)), iz1 = Math.min(S, Math.ceil(pz1));
    for (let y = iz0; y < iz1; y++) { const row = y * S; for (let x = ix0; x < ix1; x++) mask[row + x] = 0; }
  }
  for (let i = 0; i < S * S; i++) data[i * 4 + 2] = mask[i];
  wetTex.needsUpdate = true;
  try { wetTex.userData.indoorMask = (roofs || []).length; } catch (e) {}
}

// BUILD 65 1.9：铁皮墙世界坐标大尺度污渍 / 竖向雨痕 / 板缝 / 锈蚀带 shader（打破贴图平铺感）
function injectCorrugated(mat, seed) {
  if (!mat) return;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCorSeed = { value: seed };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCorW; varying vec3 vCorN;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vCorN = normalize(mat3(modelMatrix) * objectNormal);')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vCorW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCorW; varying vec3 vCorN; uniform float uCorSeed;
        float corHash(vec2 p){ p = mod(p, 289.0); vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float corNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(corHash(i), corHash(i + vec2(1.0, 0.0)), f.x), mix(corHash(i + vec2(0.0, 1.0)), corHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float corFbm(vec2 p){ float a = 0.0, w = 0.55, n = 0.0; for (int i = 0; i < 3; i++) { a += corNoise(p) * w; n += w; p = p * 2.03 + vec2(7.3, 3.1); w *= 0.52; } return a / n; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float isWall = 1.0 - smoothstep(0.55, 0.86, abs(vCorN.y));
          if (isWall > 0.01) {
            float hc = vCorW.x * abs(vCorN.z) + vCorW.z * abs(vCorN.x);
            float wide = corFbm(vec2(hc * 0.23 + uCorSeed, vCorW.y * 0.21 + uCorSeed * 1.7));
            float mid = corFbm(vec2(hc * 0.78 - uCorSeed * 2.1, vCorW.y * 0.34 + 3.7));
            float rain = corFbm(vec2(hc * 2.4 + uCorSeed * 3.3, vCorW.y * 0.11));
            float band = smoothstep(0.56, 0.80, corFbm(vec2(hc * 0.52 + 5.1, vCorW.y * 0.42 + uCorSeed)));
            float seamU = fract(hc / 2.35 + uCorSeed * 0.37);
            float seam = 1.0 - smoothstep(0.0, 0.022, min(seamU, 1.0 - seamU));
            float seamH = 1.0 - smoothstep(0.0, 0.018, min(fract(vCorW.y / 3.6 + uCorSeed * 0.21), 1.0 - fract(vCorW.y / 3.6 + uCorSeed * 0.21)));
            float foot = 1.0 - smoothstep(0.0, 0.95, vCorW.y);
            // 大尺度褪色/积灰（±12%）
            diffuseColor.rgb *= 0.88 + 0.24 * wide;
            // 竖向雨痕/流锈（压暗脏灰褐，不是亮线）
            float streak = smoothstep(0.52, 0.84, rain) * (0.55 + 0.45 * smoothstep(0.3, 0.75, 1.0 - vCorW.y / 9.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.57, 0.50), streak * 0.40);
            // 成片锈蚀/氧化带
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.58, 0.52, 0.45), band * 0.42);
            diffuseColor.rgb *= 1.0 - 0.26 * foot * (0.65 + 0.35 * mid);
            diffuseColor.rgb *= 1.0 - 0.30 * seam - 0.16 * seamH;
          }
        }`);
  };
  mat.customProgramCacheKey = () => 'corrugated65_' + seed;
  mat.needsUpdate = true;
}

// BUILD 65 2.2：浅灰围墙/白墙做旧 —— 世界坐标流痕、霉斑、墙脚潮带与分缝，消除大白板
function injectWallWeather(mat, seed) {
  if (!mat) return;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWallSeed = { value: seed };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWallW; varying vec3 vWallN;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vWallN = normalize(mat3(modelMatrix) * objectNormal);')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWallW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWallW; varying vec3 vWallN; uniform float uWallSeed;
        float wallHash(vec2 p){ p = mod(p, 289.0); vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float wallNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wallHash(i), wallHash(i + vec2(1.0, 0.0)), f.x), mix(wallHash(i + vec2(0.0, 1.0)), wallHash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float wallFbm(vec2 p){ float a = 0.0, w = 0.55, n = 0.0; for (int i = 0; i < 3; i++) { a += wallNoise(p) * w; n += w; p = p * 2.05 + vec2(4.1, 9.2); w *= 0.52; } return a / n; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float isWall = 1.0 - smoothstep(0.55, 0.86, abs(vWallN.y));
          if (isWall > 0.01) {
            float hc = vWallW.x * abs(vWallN.z) + vWallW.z * abs(vWallN.x);
            float blot = wallFbm(vec2(hc * 0.42 + uWallSeed, vWallW.y * 0.48 + uWallSeed * 1.3));
            float streak = wallFbm(vec2(hc * 2.7 + uWallSeed * 2.7, vWallW.y * 0.13 + 1.9));
            float streak2 = smoothstep(0.48, 0.82, streak);
            float seamU = fract(hc / 3.15 + uWallSeed * 0.43);
            float seam = 1.0 - smoothstep(0.0, 0.022, min(seamU, 1.0 - seamU));
            float formJ = 1.0 - smoothstep(0.0, 0.03, abs(fract(vWallW.y / 1.22 + uWallSeed * 0.19) - 0.5) - 0.475);
            float foot = 1.0 - smoothstep(0.0, 1.15, vWallW.y);
            float spl = smoothstep(0.35, 0.85, foot) * (0.45 + 0.55 * wallFbm(vec2(hc * 1.3, 5.7)));
            diffuseColor.rgb *= 0.98 + 0.24 * blot;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.64, 0.61), streak2 * 0.42);
            // 墙脚深灰蓝潮带 + 泥点
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.46, 0.52, 0.54), foot * 0.42 + spl * 0.22);
            diffuseColor.rgb *= 1.0 - 0.36 * seam - 0.12 * formJ;
          }
        }`);
  };
  mat.customProgramCacheKey = () => 'wallweather65_' + seed;
  mat.needsUpdate = true;
}

function makeMaterials(maps) {
  const M = {};
  for (const [key, def] of Object.entries(TEXDEF)) {
    const m = maps[def.tex];
    const mat = new THREE.MeshStandardMaterial({
      map: m.diff, normalMap: m.nor, aoMap: m.arm, roughnessMap: m.arm, metalnessMap: m.arm,
      roughness: 1.0, metalness: 1.0, aoMapIntensity: 1.0, normalScale: new THREE.Vector2(1.0, 1.0),
      envMapIntensity: 0.62,
    });
    if (def.tint) mat.color.setHex(def.tint);
    if (['ground', 'sand', 'asphalt', 'concfloor', 'cobble', 'concrete', 'corrugated', 'cgreen', 'cred', 'cblue', 'cochre', 'cgrey'].includes(key)) { mat.normalScale.set(1.5, 1.5); mat.aoMapIntensity = 1.25; }
    if (['ground', 'sand'].includes(key)) {
      // 潮湿地面：压低粗糙度、提高环境反射，黄昏天光在地面上形成湿亮反光；sand 与 ground 同贴图同色调，彻底消除接缝
      mat.roughness = 0.90; mat.metalness = 0.0; mat.envMapIntensity = 0.62;
      mat.color.multiplyScalar(0.82);
    }
    if (['asphalt', 'concfloor', 'cobble'].includes(key)) { mat.roughness = 0.90; mat.metalness = 0.0; mat.envMapIntensity = 0.64; mat.color.multiplyScalar(0.86); }
    if (['cgreen', 'cred', 'cblue', 'cochre', 'cgrey'].includes(key)) { mat.normalScale.set(1.9, 1.9); mat.metalness = 0.34; mat.roughness = 0.92; mat.envMapIntensity = 0.55; mat.aoMapIntensity = 1.5; }
    M[key] = mat;
  }
  // 柔边沙地贴花：径向羽化的 alpha 贴图，用来盖住不同地面材质之间的硬拼缝
  {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    const gr = g.createRadialGradient(128, 128, 12, 128, 128, 126);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.42, 'rgba(255,255,255,0.96)'); gr.addColorStop(0.68, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'destination-out';
    let sd = 4242; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (let i = 0; i < 90; i++) { const a = R() * 6.283, r = 86 + R() * 42; g.fillStyle = `rgba(0,0,0,${0.25 + R() * 0.45})`; g.beginPath(); g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 8 + R() * 18, 0, 6.283); g.fill(); }
    const at = new THREE.CanvasTexture(c); at.anisotropy = 4;
    const pm = M.sand.clone(); pm.alphaMap = at; pm.transparent = true; pm.depthWrite = false; pm.polygonOffset = true; pm.polygonOffsetFactor = -3; pm.polygonOffsetUnits = -3;
    M.sandPatch = pm;
  }
  // BUILD 47：墙脚潮渍/青苔渐变（柔化建筑与地面硬接缝）
  {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    let sd = 7741; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const bot = g.createLinearGradient(0, 128, 0, 12);
    bot.addColorStop(0, 'rgba(23,20,15,0.86)'); bot.addColorStop(0.28, 'rgba(31,30,21,0.62)'); bot.addColorStop(0.68, 'rgba(38,38,26,0.24)'); bot.addColorStop(1, 'rgba(40,38,28,0)');
    g.fillStyle = bot; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 46; i++) {
      const x = R() * 256, w = 3 + R() * 15, top = R() * 40, len = 42 + R() * 84;
      const gr = g.createLinearGradient(0, top, 0, top + len);
      gr.addColorStop(0, 'rgba(26,32,18,0)'); gr.addColorStop(0.55, `rgba(27,34,20,${0.18 + R() * 0.28})`); gr.addColorStop(1, 'rgba(22,24,16,0)');
      g.fillStyle = gr; g.fillRect(x, top, w, len);
    }
    for (let i = 0; i < 34; i++) { const x = R() * 256, y = 90 + R() * 34, r = 6 + R() * 18; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(34,42,23,0.42)'); gr.addColorStop(1, 'rgba(34,42,23,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
    const dt = new THREE.CanvasTexture(c); dt.colorSpace = THREE.SRGBColorSpace; dt.wrapS = THREE.RepeatWrapping; dt.anisotropy = 4;
    M.damp = new THREE.MeshStandardMaterial({ map: dt, transparent: true, opacity: 0.92, roughness: 0.96, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, envMapIntensity: 0.18 });
  }
  // BUILD 63：全图接地接触 AO 贴片（径向柔和软衰减，杜绝硬边黑框）
  {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, 'rgba(8,12,16,0.60)'); gr.addColorStop(0.38, 'rgba(9,13,17,0.50)'); gr.addColorStop(0.64, 'rgba(10,15,19,0.28)'); gr.addColorStop(0.84, 'rgba(12,17,22,0.09)'); gr.addColorStop(1, 'rgba(14,19,24,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const at = new THREE.CanvasTexture(c); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 4;
    M.groundAO = new THREE.MeshBasicMaterial({ map: at, transparent: true, opacity: 0.52, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true });
    M.groundAO.name = 'groundAO';
  }
  // BUILD 63b：帐篷门洞/卷帘内侧的暗橄榄帆布（不再是纯黑死洞）
  M.tarpIn = new THREE.MeshStandardMaterial({ color: 0x272b26, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.26, side: THREE.DoubleSide });
  function fabricCanvas(bg, stripe, mode) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
    if (mode === 'plain') { /* 帆布纯底色，仅保留污渍，不再画网格（网格在 1m 平铺下像石块砖缝） */ }
    else if (mode === 'stripe') { g.fillStyle = stripe; for (let i = 0; i < 128; i += 32) g.fillRect(i, 0, 14, 128); }
    else if (mode === 'band') { g.fillStyle = stripe; for (let i = 0; i < 128; i += 64) { g.fillRect(0, i + 12, 128, 10); g.fillRect(0, i + 30, 128, 4); } }
    else { g.fillStyle = stripe; for (let i = 0; i < 128; i += 42) { g.fillRect(0, i, 128, 8); g.fillRect(i, 0, 8, 128); } }
    // 污渍
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${30 + Math.random() * 40},${22 + Math.random() * 30},${12 + Math.random() * 20},${Math.random() * 0.16})`; g.fillRect(Math.random() * 128, Math.random() * 128, Math.random() * 22, Math.random() * 14); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
  const FAB = { cloth1: ['#c9b99a', '#9a8460', 'band'], cloth2: ['#7c8c8c', '#5a4a3a', 'stripe'], cloth3: ['#8a4a3a', '#d0bc98', 'band'], awningA: ['#d8cbb0', '#b09a78', 'weave'], awningB: ['#a6493a', '#e0d2b8', 'stripe'], awningC: ['#4c6a72', '#d8cbb0', 'stripe'], tarp: ['#7a725f', '#716a58', 'plain'], tarpRed: ['#6a4339', '#64423a', 'plain'] };
  for (const [k, [bg, st, mode]] of Object.entries(FAB)) {
    const def = PLAINDEF[k] || {}; const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: fabricCanvas(bg, st, mode), roughness: def.rough ?? 0.94, metalness: 0, side: def.side ?? THREE.FrontSide, envMapIntensity: 0.3 });
    // canvas 纹理按每 1m 重复
    m.map.repeat.set(1, 1); M[k] = m;
  }
  for (const [key, def] of Object.entries(PLAINDEF)) {
    if (M[key]) continue;
    M[key] = new THREE.MeshStandardMaterial({
      color: def.color, roughness: def.rough ?? 0.9, metalness: def.metal ?? 0.0,
      emissive: def.emissive ?? 0x000000, emissiveIntensity: def.emissiveIntensity ?? 0,
      side: def.side ?? THREE.FrontSide, envMapIntensity: 0.35,
    });
  }
  // 集装箱专用旧漆钢板材质（程序化掉漆/锈流贴图 + 实体波纹几何；不再用亮白波纹贴图乘饱和色）
  for (const [key, pal] of Object.entries(CONT_PAINT)) {
    // BUILD 63 P0：集装箱旧漆钢板 —— 大幅提亮阴雨背光面（保留冷钢蓝灰与波纹铁皮层次，不再 #000 死黑）
    // 用同张贴图作 emissiveMap 的柔和冷蓝灰环境底光：只抬升暗部，不冲淡掉漆/锈流/波纹肌理，也不受 Mobile low 关点光/低阴影影响
    const ctex = makeContainerPaintTex(pal);
    M[key] = new THREE.MeshStandardMaterial({
      map: ctex, color: 0xeef1f0, roughness: 0.86, metalness: 0.10,
      emissive: 0x9ab4c8, emissiveMap: ctex, emissiveIntensity: 0.42, // BUILD 64 2.1：背光面自发光压柔，暗部层次交给 HemisphereLight / IBL

      envMapIntensity: 0.85, normalScale: new THREE.Vector2(1, 1),
    });
  }
  // BUILD 47：窗玻璃/窗框/湿地面与石材的物理质感强化
  M.windowGlass = new THREE.MeshPhysicalMaterial({ color: 0x17262d, roughness: 0.055, metalness: 0.22, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.0, clearcoat: 1.0, clearcoatRoughness: 0.04 });
  for (const k of ['windowDark', 'windowWarm', 'windowDim']) { if (M[k]) { M[k].side = THREE.DoubleSide; M[k].envMapIntensity = 0.8; } }
  if (M.windowDark) { M.windowDark.roughness = 0.22; M.windowDark.metalness = 0.28; }
  if (M.gutter) { M.gutter.envMapIntensity = 0.55; }
  if (M.grate) { M.grate.envMapIntensity = 0.55; }
  for (const k of ['trim', 'trimDark', 'curb', 'rock']) {
    if (!M[k]) continue;
    M[k].normalScale.set(1.65, 1.65); M[k].aoMapIntensity = 1.35; M[k].envMapIntensity = 0.72;
  }
  // BUILD 49：地面恢复为潮湿但粗糙的沙土/沥青/混凝土，不再整面镜面；镜面反射只留给积水、井盖与油渍区域
  // BUILD 50：暴雨浸透的地面——整体带湿润水膜高光（粗糙度下调、环境反射上调），但镜面只集中在积水/油渍/井盖
  for (const k of ['ground', 'sand', 'asphalt', 'concfloor']) {
    if (!M[k]) continue;
    M[k].roughness = 0.93; M[k].metalness = 0.0; M[k].envMapIntensity = 0.46; M[k].normalScale.set(1.42, 1.42); M[k].aoMapIntensity = 1.3;
    M[k].color.multiplyScalar(0.94);
  }
  if (M.cobble) {
    M.cobble.roughness = 0.90; M.cobble.metalness = 0.0; M.cobble.envMapIntensity = 0.48; M.cobble.normalScale.set(1.58, 1.58); M.cobble.aoMapIntensity = 1.3;
    M.cobble.color.multiplyScalar(0.92);
  }
  // BUILD 52：连续干湿场材质注入（ground/sand/asphalt/concfloor/cobble + 柔边沙地补丁）
  M._wetFieldTex = makeWetFieldTexture();
  M._wetGroundKeys = ['ground', 'sand', 'asphalt', 'concfloor', 'cobble'];
  for (const k of M._wetGroundKeys) if (M[k]) injectWetGround(M[k], M._wetFieldTex);
  if (M.sandPatch) injectWetGround(M.sandPatch, M._wetFieldTex);
  for (const k of ['white', 'worn', 'cream', 'brick', 'concrete', 'plasterbrick', 'pbrick']) {
    if (!M[k]) continue;
    M[k].normalScale.set(1.55, 1.55); M[k].aoMapIntensity = 1.25; M[k].envMapIntensity = 0.48;
    if (k === 'white' || k === 'cream') { M[k].envMapIntensity = 0.38; M[k].roughness = 0.93; }
  }
  // BUILD 65 1.9：波纹铁皮三套变体 + 世界坐标大尺度污渍/雨痕/板缝
  injectCorrugated(M.corrugated, 1.73); injectCorrugated(M.corrugatedB, 5.21); injectCorrugated(M.corrugatedC, 9.37);
  // BUILD 65 2.2：浅灰水泥围墙/白墙/旧墙做旧（水痕/接缝/墙脚暗带）
  injectWallWeather(M.white, 2.17); injectWallWeather(M.cream, 6.41); injectWallWeather(M.concrete, 3.63); injectWallWeather(M.worn, 8.27);
  // BUILD 65 1.8：室内墙皮加克制冷灰环境反弹底光，避免仓库/民居室内向光面全黑
  if (M.inner) { M.inner.envMapIntensity = 0.62; M.inner.emissiveMap = M.inner.map; M.inner.emissive = new THREE.Color(0x56616a); M.inner.emissiveIntensity = 0.30; }
  return M;
}

// ------------------------------------------------------------
//  几何辅助
// ------------------------------------------------------------
function uvBox(geo, w, h, d, tile) {
  const uv = geo.attributes.uv; const arr = uv.array;
  // BoxGeometry 顶点顺序: +x,-x,+y,-y,+z,-z (各4个顶点, 2三角)
  const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const su = spans[f][0] / tile, sv = spans[f][1] / tile;
    for (let i = 0; i < 4; i++) { const idx = (f * 4 + i) * 2; arr[idx] *= su; arr[idx + 1] *= sv; }
  }
  uv.needsUpdate = true;
}
function uvFromPos(geo, tile) {
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / tile, (pos.getY(i) + pos.getZ(i) * 0.6) / tile);
  uv.needsUpdate = true;
}

// 真实梯形波纹板：沿 X 展开、面向 +Z；顶点独立 → 折角硬边，受光后波峰亮、波谷暗
function makeCorrugatedPanel(width, height, depth = 0.085, pitch = 0.27) {
  const half = width / 2, x0 = -half;
  const valley = pitch * 0.30, slope = Math.min(0.036, pitch * 0.13), ridge = pitch - valley - slope * 2;
  const pts = [{ x: x0, z: 0 }];
  let x = x0;
  while (x < half - 1e-4) {
    let nx = Math.min(half, x + valley); pts.push({ x: nx, z: 0 }); x = nx; if (x >= half - 1e-4) break;
    nx = Math.min(half, x + slope); pts.push({ x: nx, z: depth * ((nx - x) / slope) }); x = nx; if (x >= half - 1e-4) break;
    nx = Math.min(half, x + ridge); pts.push({ x: nx, z: depth }); x = nx; if (x >= half - 1e-4) break;
    nx = Math.min(half, x + slope); pts.push({ x: nx, z: depth * (1 - (nx - x) / slope) }); x = nx;
  }
  if (pts[pts.length - 1].x < half - 1e-4) pts.push({ x: half, z: 0 });
  const pos = [], uv = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1]; if (Math.abs(b.x - a.x) < 1e-5) continue;
    const u0 = (a.x - x0) / width, u1 = (b.x - x0) / width;
    pos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, height, b.z, a.x, 0, a.z, b.x, height, b.z, a.x, height, a.z);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------
//  世界构建
// ------------------------------------------------------------
let facadeAudit = { cutsApplied: 0, bandsPlaced: 0, dampSegs: 0, waistCut: 0, tideRacksMoved: true };
let decalAutoFitted = 0, decalLastText = '';
export async function buildWorld(renderer, scene, opts = {}) {
  const isMobile = !!opts.isMobile;
  MAXANISO = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const onProgress = opts.onProgress || (() => {});
  const gltfLoader = new GLTFLoader();

  // ---- 并行加载：HDRI / 贴图 / 道具原型 ----
  const propNames = ['old_military_crate','wooden_crate_01','Barrel_01','barrel_03','concrete_road_barrier','concrete_road_barrier_02','street_lamp_01','ammo_box','medical_box','metal_jerrycan','covered_car','portable_generator','dead_tree_trunk','flood_lights'];
  // BUILD 47：扫描级墙缝植被 + 建筑外挂件 + 地面杂物（Poly Haven CC0 1k GLTF）
  const detailNames = ['fern_02','weed_plant_02','shrub_03','nettle_plant','exterior_aircon_unit','trashbag','old_tyre','planter_box_01'];
  onProgress({ stage: 'sky', p: 0.04 });
  const hdrPromise = new RGBELoader().loadAsync('./assets/hdri/sky.hdr?v=68.7.4');
  const skyTexPromise = new THREE.TextureLoader().loadAsync('./assets/tex/sky_overcast.jpg?v=68.7.4');
  const hdTex = opts.hdTex ?? !isMobile;
  const texPromise = loadTexMaps(renderer, (p) => onProgress({ stage: 'textures', p: 0.06 + p * 0.28 }), hdTex);
  const protoPromise = (async () => {
    const protos = {}; let done = 0; const total = propNames.length + detailNames.length;
    await Promise.all(propNames.map(async (n) => {
      try {
        const g = await gltfLoader.loadAsync(`./assets/models/props/${n}/${n}.gltf?v=68.7.4`);
        g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.envMapIntensity = 0.55;
          // BUILD 48 性能：便携发电机玻璃的 glTF 材质带 transmission=1，会触发 three 的全场景透射预渲染 Pass
          // （每帧把整个不透明场景再画一遍，draw call/三角形直接翻倍）。改为普通半透明高光玻璃，观感一致但不再重画全场景。
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) if (m.transmission > 0) {
            m.transmission = 0; m.transparent = true; m.opacity = 0.42; m.depthWrite = false;
            m.roughness = Math.max(0.06, m.roughness ?? 0.1); m.metalness = Math.max(0.35, m.metalness ?? 0);
            m.envMapIntensity = 1.35; m.needsUpdate = true;
          }
        } } });
        protos[n] = g.scene;
      } catch (e) { console.warn('prop load fail', n, e); }
      done++; onProgress({ stage: 'props', p: 0.34 + (done / total) * 0.26 });
    }));
    await Promise.all(detailNames.map(async (n) => {
      try {
        const g = await gltfLoader.loadAsync(`./assets/models/detail/${n}/${n}_1k.gltf?v=68.7.4`);
        g.scene.traverse(o => {
          if (!o.isMesh) return;
          o.castShadow = true; o.receiveShadow = true;
          if (o.material) {
            o.material.envMapIntensity = 0.5;
            if (/leaf|leaves|fern|weed|plant|grass|shrub/i.test((o.material.name || '') + ' ' + n)) { o.material.envMapIntensity = 0.32; o.material.roughness = 0.86; }
          }
        });
        // 多株/多款式资产包：拆成单株单款原型，避免一次种出一整排
        const meshRoots = g.scene.children.filter(c => c.isMesh);
        if (meshRoots.length > 1) {
          meshRoots.forEach((ch, i) => {
            const holder = new THREE.Group();
            const cc = ch.clone(); cc.position.set(0, 0, 0); cc.updateMatrix(); holder.add(cc); holder.updateMatrixWorld(true);
            protos[`${n}_v${i}`] = holder;
          });
        }
        protos[n] = g.scene;
      } catch (e) { console.warn('detail prop load fail', n, e); }
      done++; onProgress({ stage: 'props', p: 0.34 + (done / total) * 0.26 });
    }));
    return protos;
  })();

  const [hdr, maps, protos, skyOvercastTex] = await Promise.all([hdrPromise, texPromise, protoPromise, skyTexPromise]);
  skyOvercastTex.colorSpace = THREE.SRGBColorSpace; skyOvercastTex.wrapS = THREE.RepeatWrapping; skyOvercastTex.wrapT = THREE.ClampToEdgeWrapping; skyOvercastTex.minFilter = THREE.LinearFilter; skyOvercastTex.magFilter = THREE.LinearFilter; skyOvercastTex.generateMipmaps = false;
  // 末世科技风道具：隔离闸门 / 收容中继塔 / 电力控制台
  const sciProtos = {}; const sciNames = ['blast_door', 'containment_relay', 'power_console'];
  await Promise.all(sciNames.map(async n => {
    try {
      const g = await gltfLoader.loadAsync(`./assets/models/scifi/${n}.glb?v=68.7.4`);
      g.scene.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
          if (o.material) {
            o.material.envMapIntensity = 0.75;
            if (o.material.emissive && /glow|core|lens|screen|beacon|status|flame|amber/i.test(o.material.name || '')) o.material.emissiveIntensity = Math.max(o.material.emissiveIntensity || 1, 1.8);
          }
        }
      });
      sciProtos[n] = g.scene;
    } catch (e) { console.warn('scifi prop fail', n, e); }
  }));
  onProgress({ stage: 'map', p: 0.62 });
  await new Promise(r => setTimeout(r, 20));

  // ---- 环境 ----
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = hdr; scene.environment = hdr; scene.environmentIntensity = 0.84; // BUILD 63 P0：提高 IBL/PMREM 漫反射，阴雨冷暗但不死黑
  scene.backgroundIntensity = 0.68;
  const FOG_COLOR = 0x8296a6; // BUILD 59：冷钢蓝灰雾色，与天空地平线统一
  scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0012);

  const M = makeMaterials(maps);
  // BUILD 63：龙门吊钢梁去平铺重复——世界坐标多频噪声打破锈斑重复，并整体偏冷钢灰
  if (M.steelPaint) {
    M.steelPaint.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStWorld = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStWorld;\nfloat stHash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\nfloat stNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(stHash(i),stHash(i+vec2(1,0)),f.x),mix(stHash(i+vec2(0,1)),stHash(i+vec2(1,1)),f.x),f.y); }')
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 wp = vStWorld;
          float n = stNoise(wp.xz * 0.27 + wp.y * 0.19) * 0.52 + stNoise(wp.xy * 0.71 + wp.z * 0.53) * 0.31 + stNoise(wp.zy * 1.9 + 3.1) * 0.17;
          float n2 = stNoise(wp.xz * 0.06 + wp.y * 0.04);
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          vec3 coldSteel = vec3(0.030, 0.044, 0.058) + lum * vec3(0.082, 0.105, 0.132); // 深冷钢蓝灰底（压住环境反射，避免反成惨白蓝漆）
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.36, coldSteel, 0.90);
          float rust = smoothstep(0.50, 0.80, n2 * 0.55 + n * 0.55) * 0.68;
          vec3 rustCol = mix(vec3(0.20, 0.115, 0.070), vec3(0.36, 0.20, 0.11), smoothstep(0.35, 0.78, n));
          diffuseColor.rgb = mix(diffuseColor.rgb, rustCol, rust);
          diffuseColor.rgb *= 0.74 + 0.38 * n;
        }`);
    };
    M.steelPaint.metalness = Math.min(M.steelPaint.metalness ?? 0.4, 0.20);
    M.steelPaint.roughness = Math.max(M.steelPaint.roughness ?? 0.5, 0.64);
    M.steelPaint.envMapIntensity = 0.52;
    M.steelPaint.customProgramCacheKey = () => 'steelPaint62b';
    M.steelPaint.needsUpdate = true;
  }

  const colliders = [];
  let _quality = 'high'; // BUILD 61：提前声明，波场初始化在 buildWaterMaskFn 后立即读取当前画质           // {x0,x1,z0,z1,y0,y1}
  const buckets = new Map();       // matKey -> geo[]
  const decalBuckets = new Map();  // decalKey -> geo[]
  const mapRects = [];             // minimap 大结构 {x0,x1,z0,z1,kind}
  const hollowBuildings = [];      // BUILD 47：主建筑精确占地，用于墙缝植被/空调外机/杂物散布
  // 将局部条带盒（相对于模型 bbox 中心）按实例变换注册为世界 OBB
  function addObbWorldBand(bd, scale, x, z, ry, y) {
    const cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
    const lx = bd.fx * scale, lz = bd.fz * scale;
    const wcx = x + lx * cs + lz * sn, wcz = z - lx * sn + lz * cs;
    const c0 = colliders.length;
    addObb(wcx, wcz, bd.hx * scale, bd.hz * scale, ry, y + 0.02, y + bd.top);
    for (let i = c0; i < colliders.length; i++) { colliders[i].band = true; }
  }
  // BUILD 61：沿模型长轴切成多条带，分别计算每条带的真实顶高，给曲面顶（如盖布汽车）生成贴合轮廓的复合 Box3/OBB
  function propFootprintBands(proto, scale = 1, opts = {}) {
    proto.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(proto);
    const size = bb.getSize(new THREE.Vector3()), center = bb.getCenter(new THREE.Vector3());
    const filter = opts.meshFilter || ((o) => {
      if (!o.visible) return false;
      const nm = (o.name || '') + '|' + ((o.parent && o.parent.name) || '');
      if (/cable|wire|rope|glow|halo|sprite|light|lamp|decal|emissive|fx|billboard/i.test(nm)) return false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { if (!m) continue; if (m.transparent === true || (m.opacity !== undefined && m.opacity < 0.5) || m.colorWrite === false || m.depthWrite === false) return false; }
      return true;
    });
    const N = opts.bands || 5; const pts = [];
    const v = new THREE.Vector3();
    proto.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || !filter(o)) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); pts.push([v.x - center.x, v.y - bb.min.y, v.z - center.z]); }
    });
    if (!pts.length) return [];
    const alongZ = size.z >= size.x;
    const along = alongZ ? 2 : 0, across = alongZ ? 0 : 2;
    const len = alongZ ? size.z : size.x, wid = alongZ ? size.x : size.z;
    const out = [];
    for (let b = 0; b < N; b++) {
      const a0 = -len / 2 + (b / N) * len, a1 = -len / 2 + ((b + 1) / N) * len;
      let top = 0, mn = Infinity, mx = -Infinity;
      for (const q of pts) { const aa = q[along]; if (aa < a0 - 0.01 || aa > a1 + 0.01) continue; if (q[1] > top) top = q[1]; if (q[across] < mn) mn = q[across]; if (q[across] > mx) mx = q[across]; }
      if (top <= 0.02) continue;
      const acCt = (mn + mx) / 2, acH = Math.max(0.08, (mx - mn) / 2);
      const lenCt = (a0 + a1) / 2, lenH = (a1 - a0) / 2;
      out.push({ fx: alongZ ? acCt : lenCt, fz: alongZ ? lenCt : acCt, hx: alongZ ? acH : lenH, hz: alongZ ? lenH : acH, top: top * scale });
    }
    return out;
  }
  const propQueue = [];
  const spawnPoints = [];
  const lamps = [];

  function ni(g) { return g.index ? g.toNonIndexed() : g; }
  function pushBucket(key, geo) { if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(geo); }
  // BUILD 63：接地 AO 软贴片 + 勒脚 + 墙根潮渍统一批处理
  function aoQuad(x, y, z, w, d, ry = 0) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2); if (ry) g.rotateY(ry); g.translate(x, y, z);
    pushBucket('groundAO', ni(g));
  }
  const STRUCT_GROUND_MATS = new Set(['concrete', 'brick', 'white', 'cream', 'corrugated', 'plasterbrick']);
  function addGrounding(x, y, z, w, d, h, ry, mat) {
    const yb = Math.max(y, 0.052);
    // 外凸 12cm、高 32cm 的勒脚底座（落在 8–15cm / 25–40cm 规格内）
    const pg = new THREE.BoxGeometry(w + 0.12, 0.32, d + 0.12);
    uvBox(pg, w + 0.12, 0.32, d + 0.12, 1.35); pg.rotateY(ry || 0); pg.translate(x, yb + 0.16, z);
    pushBucket('trimDark', ni(pg));
    // 墙根 0.56m 潮湿暗色渐变
    const dampH = Math.min(0.62, Math.max(0.42, h * 0.34));
    const dq = (pw, ox, oz, rot) => { const g = new THREE.PlaneGeometry(pw, dampH, 4, 1); const uv = g.attributes.uv; const rep = Math.max(1, Math.round(pw / 3.2)); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep); g.rotateY(rot); g.rotateY(ry || 0); g.translate(x + ox * Math.cos(ry || 0) + oz * Math.sin(ry || 0), yb + 0.02 + dampH / 2, z - ox * Math.sin(ry || 0) + oz * Math.cos(ry || 0)); pushBucket('damp', ni(g)); };
    dq(w + 0.14, 0, -(d / 2 + 0.07), Math.PI);
    dq(w + 0.14, 0, d / 2 + 0.07, 0);
    dq(d + 0.14, -(w / 2 + 0.07), 0, -Math.PI / 2);
    dq(d + 0.14, w / 2 + 0.07, 0, Math.PI / 2);
    // 接地接触 AO 贴片（略大于外轮廓）
    aoQuad(x, yb + 0.022, z, w + 2.2, d + 2.2, ry || 0);
  }
  function addCol(x0, x1, z0, z1, y0, y1) { colliders.push({ type: 'aabb', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1 }); }
  // 与可见网格同参数生成的有向盒碰撞体（XZ 平面旋转 ry，与 Three.js rotateY 一致）
  // BUILD 67：精细化命中代理（含斜顶等非轴对称几何，供子弹射线/贴花真实法线使用；不参与角色移动避免额外开销）
  const fineColliders = [];
  function addObb3(cx, cy, cz, u, v, w, hx, hy, hz) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const px = cx + u[0] * hx * sx + v[0] * hy * sy + w[0] * hz * sz;
      const py = cy + u[1] * hx * sx + v[1] * hy * sy + w[1] * hz * sz;
      const pz = cz + u[2] * hx * sx + v[2] * hy * sy + w[2] * hz * sz;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    fineColliders.push({ type: 'obb3', cx, cy, cz, ux: u[0], uy: u[1], uz: u[2], vx: v[0], vy: v[1], vz: v[2], wx: w[0], wy: w[1], wz: w[2], hx, hy, hz, x0, x1, y0, y1, z0, z1 });
  }
  function addObb(cx, cz, hx, hz, ry, y0, y1) {
    if (hx <= 0.001 || hz <= 0.001 || y1 <= y0 + 0.001) return;
    const cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    const col = { type: 'obb', cx, cz, hx, hz, cos: cs, sin: sn, y0, y1, x0: cx - ex, x1: cx + ex, z0: cz - ez, z1: cz + ez };
    colliders.push(col);
    return col;
  }
  // 圆形碰撞体（圆柱 / 树干），不再用外接方盒
  function addCircle(cx, cz, r, y0, y1) {
    if (r <= 0.001 || y1 <= y0 + 0.001) return;
    colliders.push({ type: 'circle', cx, cz, r, y0, y1, x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r });
  }
  // BUILD 61：开发者模式「显示碰撞体线框」—— 按类型用 AABB/OBB/圆环真实线框可视化（红线=AABB，琥珀=OBB/复合条带，青线=圆形）
  let colliderDebugGroup = null;
  function buildColliderDebug() {
    const grp = new THREE.Group(); grp.name = 'colliderDebug'; grp.visible = false;
    const seg = { aabb: [], obb: [], circle: [] };
    const pushBox = (arr, c) => {
      const { x0, x1, z0, z1, y0, y1 } = c;
      const P = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
      const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      for (const [a, b] of E) arr.push(...P[a], ...P[b]);
    };
    for (const c of colliders) {
      if (c.type === 'aabb') pushBox(seg.aabb, c);
      else if (c.type === 'obb') {
        const L = [[-c.hx, -c.hz], [c.hx, -c.hz], [c.hx, c.hz], [-c.hx, c.hz]];
        const P = []; for (const y of [c.y0, c.y1]) for (const [lx, lz] of L) P.push([c.cx + lx * c.cos + lz * c.sin, y, c.cz - lx * c.sin + lz * c.cos]);
        const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
        for (const [a, b] of E) seg.obb.push(...P[a], ...P[b]);
      } else if (c.type === 'circle') {
        const N = 16; for (const y of [c.y0, c.y1]) { for (let i = 0; i < N; i++) { const a0 = i / N * 6.2831853, a1 = (i + 1) / N * 6.2831853; seg.circle.push(c.cx + Math.cos(a0) * c.r, y, c.cz + Math.sin(a0) * c.r, c.cx + Math.cos(a1) * c.r, y, c.cz + Math.sin(a1) * c.r); } }
        for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2831853; seg.circle.push(c.cx + Math.cos(a) * c.r, c.y0, c.cz + Math.sin(a) * c.r, c.cx + Math.cos(a) * c.r, c.y1, c.cz + Math.sin(a) * c.r); }
      }
    }
    const mk = (arr, color, op) => { if (!arr.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, depthTest: false, depthWrite: false, fog: false, toneMapped: false }); const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 999; grp.add(l); };
    mk(seg.aabb, 0xff4638, 0.92); mk(seg.obb, 0xffb020, 0.96); mk(seg.circle, 0x30d8ff, 0.92);
    scene.add(grp); colliderDebugGroup = grp; return grp;
  }
  function setColliderDebug(v) { if (!colliderDebugGroup) buildColliderDebug(); if (colliderDebugGroup) { colliderDebugGroup.visible = !!v; colliderDebugGroup.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } }
  // 根据模型真实顶点计算低处（<=2.2m）占地范围，用于 GLTF 道具碰撞（比整体包围盒贴合，路灯光臂/吊线不会变成空气墙）
  function propFootprint(proto, scale = 1, opts = {}) {
    proto.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(proto);
    const size = bb.getSize(new THREE.Vector3()), center = bb.getCenter(new THREE.Vector3());
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, n = 0;
    const v = new THREE.Vector3(), lim = opts.maxH ?? 2.2;
    // BUILD 61：排除透明/装饰/悬浮子网格（玻璃、发光片、线缆、隐藏节点），避免弹孔命中“看不见的空气”
    const filter = opts.meshFilter || ((o) => {
      if (!o.visible) return false;
      const nm = (o.name || '') + '|' + ((o.parent && o.parent.name) || '');
      if (/cable|wire|rope|glow|halo|sprite|light|lamp|decal|emissive|fx|billboard/i.test(nm)) return false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { if (!m) continue; if (m.transparent === true || (m.opacity !== undefined && m.opacity < 0.5) || m.colorWrite === false || m.depthWrite === false) return false; }
      return true;
    });
    proto.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      if (!filter(o)) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if ((v.y - bb.min.y) * scale > lim) continue;
        const lx = v.x - center.x, lz = v.z - center.z;
        if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (lz < z0) z0 = lz; if (lz > z1) z1 = lz; n++;
      }
    });
    if (!n) { x0 = -size.x / 2; x1 = size.x / 2; z0 = -size.z / 2; z1 = size.z / 2; }
    return { size, center, fx: (x0 + x1) / 2, fz: (z0 + z1) / 2, hx: Math.max(0.02, (x1 - x0) / 2), hz: Math.max(0.02, (z1 - z0) / 2) };
  }
  // 将模型局部占地框（已居中缩放）旋转平移到世界并注册为 OBB
  function addFootprint(fp, scale, x, z, ry, y, height, extraX = 0, extraZ = 0) {
    const cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
    const lx = fp.fx * scale, lz = fp.fz * scale;
    const wcx = x + lx * cs + lz * sn, wcz = z - lx * sn + lz * cs;
    addObb(wcx, wcz, fp.hx * scale + extraX, fp.hz * scale + extraZ, ry, y, y + height);
  }

  // 基础盒：y 为底面
  function box(mat, w, h, d, x, y, z, ry = 0, o = {}) {
    const tile = o.tile ?? TEXDEF[mat]?.tile ?? 2.5;
    const g = new THREE.BoxGeometry(w, h, d);
    if (TEXDEF[mat] || o.uv !== false) uvBox(g, w, h, d, tile);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    pushBucket(mat, ni(g));
    if (!o.noGround && y <= 0.06 && h >= 1.15 && Math.min(w, d) >= 0.26 && Math.max(w, d) >= 1.15 && w * d >= 0.85 && STRUCT_GROUND_MATS.has(mat)) addGrounding(x, y, z, w, d, h, ry, mat);
    if (o.solid !== false) addObb(x, z, w / 2, d / 2, ry, y, y + h);
    if (o.map) mapRects.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, kind: o.map === true ? 'bld' : o.map, ry });
    return g;
  }
  function cyl(mat, rTop, rBot, h, x, y, z, seg = 10, o = {}) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    g.translate(x, y + h / 2, z);
    pushBucket(mat, ni(g));
    if (o.solid) {
      const slices = 4;
      for (let k = 0; k < slices; k++) {
        const ya = y + h * k / slices, yb = y + h * (k + 1) / slices;
        const rrMid = rBot + (rTop - rBot) * ((k + 0.5) / slices);
        addCircle(x, z, rrMid, ya, yb);
      }
    }
    return g;
  }
  function plane(mat, w, h, x, y, z, rx = -Math.PI / 2, ry = 0, rz = 0, o = {}) {
    const g = new THREE.PlaneGeometry(w, h);
    if (o.tile && o.tile !== 1) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / o.tile), uv.getY(i) * (h / o.tile)); }
    g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    pushBucket(mat, ni(g));
    return g;
  }

  // BUILD 47：确定性哈希 + 本地几何辅助（不打断原有全局 rnd 序列，保证旧地图布局与碰撞稳定）
  function bhash(a, b = 0, c = 0) { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); }
  function boxGeo(matKey, gw, gh, gd, lx, ly, lz, tile) {
    const g = new THREE.BoxGeometry(gw, gh, gd);
    if (TEXDEF[matKey]) uvBox(g, gw, gh, gd, tile ?? TEXDEF[matKey].tile ?? 2.0);
    g.translate(lx, ly, lz);
    return g;
  }
  function pushLocalGeo(key, geo, cx, y0, cz, ry) {
    if (ry) geo.rotateY(ry);
    geo.translate(cx, y0, cz);
    pushBucket(key, ni(geo));
    return geo;
  }
  function pushWallBox(key, gw, gh, gd, lx, ly, lz, cx, y0, cz, ry, tile) {
    const g = boxGeo(key, gw, gh, gd, lx, ly, lz, tile);
    g.rotateY(ry); g.translate(cx, y0, cz); pushBucket(key, ni(g));
  }

  // 拱形开洞墙：沿本地 X 展开，厚度 t，ry 旋转。openings: {x(局部中心), w, h(总高), sill(窗台高), arch, pass}
  function archWall(mat, w, h, t, cx, y0, cz, ry = 0, openings = [], o = {}) {
    const tile = TEXDEF[mat]?.tile ?? 2.6;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, h); shape.lineTo(-w / 2, h); shape.lineTo(-w / 2, 0);
    for (const op of openings) {
      const path = new THREE.Path();
      const xl = op.x - op.w / 2, xr = op.x + op.w / 2, ys0 = op.sill ?? 0, yt = (op.sill ?? 0) + op.h;
      // BUILD 67：落地门洞若从 y=0 起挖，hole 与外轮廓底边重合会让 earcut 整洞失效（门洞被实墙封死/残缺）。
      // 将洞口底边上抬 1cm 脱离外轮廓，视觉/通行无缝，拱门与门框真正镂空。
      const ys = Math.max(ys0, 0.01);
      path.moveTo(xl, ys);
      if (op.arch !== false) {
        const r = op.w / 2, cy = yt - r;
        path.lineTo(xl, cy);
        path.absarc(op.x, cy, r, Math.PI, 0, true);
        path.lineTo(xr, ys);
      } else {
        path.lineTo(xl, yt); path.lineTo(xr, yt); path.lineTo(xr, ys);
      }
      path.closePath();
      shape.holes.push(path);
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 8, steps: 1 });
    g.translate(0, 0, -t / 2);
    uvFromPos(g, tile);
    g.rotateY(ry); g.translate(cx, y0, cz);
    // BUILD 65 1.9：铁皮墙按墙面位置/尺寸哈希轮换 3 套锈蚀色温与板宽，整栋不再一套贴图铺满
    let useMat = mat;
    if (mat === 'corrugated') {
      const sel = bhash(cx * 1.37 + cz * 0.53, w * 0.11 + h * 0.37, ry * 3.1 + 1.7);
      useMat = sel < 0.36 ? 'corrugated' : (sel < 0.68 ? 'corrugatedB' : 'corrugatedC');
    }
    pushBucket(useMat, ni(g));
    // BUILD 48：仅生成内墙皮几何（沿用同一开洞，不再重复碰撞/窗套/贴花）
    if (o.skin) return;

    // 碰撞：与墙面网格逐洞对齐（窗台/门楣/拱顶/墙垛分段），可见的洞不再被空气墙堵住，实墙也不会漏
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const ops = openings.map(op => {
      const l = Math.max(-w / 2, op.x - op.w / 2), r = Math.min(w / 2, op.x + op.w / 2);
      const sill = Math.max(0, Math.min(h, op.sill ?? 0));
      const top = Math.min(h, sill + op.h);
      const arch = op.arch !== false && (top - sill) >= op.w / 2;
      return { ...op, l, r, sill, top, arch, rad: Math.min(op.w / 2, (top - sill) / 2), cy: top - Math.min(op.w / 2, (top - sill) / 2) };
    }).filter(op => op.r - op.l > 0.01 && op.top - op.sill > 0.01);
    // 沿墙 X 方向切条：每个洞口边缘 + 拱形额外细分，保证洞口上方实墙的碰撞与可见拱线一致
    const xs = [-w / 2, w / 2];
    for (const op of ops) {
      xs.push(op.l, op.r);
      if (op.arch) for (let k = 1; k < 8; k++) xs.push(op.l + (op.r - op.l) * k / 8);
    }
    xs.sort((a, b) => a - b);
    const ux = [];
    for (const xv of xs) { if (!ux.length || Math.abs(xv - ux[ux.length - 1]) > 0.015) ux.push(xv); }
    for (let i = 0; i < ux.length - 1; i++) {
      const xa = ux[i], xb = ux[i + 1], xm = (xa + xb) / 2, segW = xb - xa;
      if (segW < 0.012) continue;
      // 当前竖条内被挖空的 Y 区间
      const holes = [];
      for (const op of ops) {
        if (xm < op.l - 0.005 || xm > op.r + 0.005) continue;
        let holeTop = op.top;
        if (op.arch && op.rad > 0) {
          const dx = Math.abs(xm - op.x);
          holeTop = dx < op.rad ? Math.min(op.top, op.cy + Math.sqrt(Math.max(0, op.rad * op.rad - dx * dx))) : op.cy;
        }
        if (holeTop > op.sill + 0.01) holes.push([op.sill, Math.min(h, holeTop)]);
      }
      holes.sort((a, b) => a[0] - b[0]);
      let curY = 0;
      const addSpan = (ya, yb) => {
        if (yb - ya <= 0.02) return;
        const lx = xm, wcx = cx + lx * cs, wcz = cz - lx * sn;
        addObb(wcx, wcz, segW / 2, t / 2, ry, y0 + ya, y0 + yb);
      };
      for (const [hb, ht] of holes) {
        const hb2 = Math.max(0, Math.min(h, hb)), ht2 = Math.max(0, Math.min(h, ht));
        if (hb2 > curY) addSpan(curY, hb2);
        if (ht2 > curY) curY = ht2;
      }
      if (curY < h) addSpan(curY, h);
    }
    if (o.map) mapRects.push({ x0: cx - Math.max(w, t) / 2, x1: cx + Math.max(w, t) / 2, z0: cz - Math.max(w, t) / 2, z1: cz + Math.max(w, t) / 2, kind: 'bld', ry });

    // BUILD 47：为每个洞口加实体窗台/石质窗套/拱券线脚/窗棂/反光玻璃/室内暗衬/防盗栏；门洞加石门套与门槛。
    // 让建筑不再是“开洞纸盒”，接缝与立面有真实厚度和层次。
    for (let oi = 0; oi < ops.length; oi++) {
      const op = ops[oi]; if (op.r - op.l < 0.25 || op.top - op.sill < 0.25) continue;
      const lx = op.x, ys = op.sill, oh = op.top - ys;
      const ow = Math.min(op.w, op.r - op.l);
      const hh = bhash(cx + lx * 0.73, cz + oi * 1.31, 5.2);
      if (op.pass || ys < 0.16) {
        // 门套：石材门柱 + 过梁 + 踏步门槛
        pushWallBox('trim', ow + 0.34, 0.12, t + 0.30, lx, ys + 0.06, 0, cx, y0, cz, ry, 1.2);
        pushWallBox('trim', 0.14, oh, t + 0.16, lx - ow / 2 - 0.055, ys + oh / 2, 0, cx, y0, cz, ry, 1.2);
        pushWallBox('trim', 0.14, oh, t + 0.16, lx + ow / 2 + 0.055, ys + oh / 2, 0, cx, y0, cz, ry, 1.2);
        pushWallBox('trim', ow + 0.46, 0.17, t + 0.20, lx, ys + oh + 0.065, 0, cx, y0, cz, ry, 1.2);
        // 门楣上方小牛腿/拱心石
        if (hh > 0.35) pushWallBox('trim', 0.24, 0.26, t + 0.24, lx, ys + oh + 0.17, 0, cx, y0, cz, ry, 1.2);
        continue;
      }
      const jh = op.arch ? Math.max(0.22, op.cy - ys) : oh;
      // 窗台（外挑石台 + 下方阴影挑檐）
      pushWallBox('trim', ow + 0.36, 0.14, t + 0.24, lx, ys - 0.07, 0, cx, y0, cz, ry, 1.2);
      pushWallBox('trimDark', Math.max(0.3, ow - 0.04), 0.075, t + 0.15, lx, ys - 0.175, 0, cx, y0, cz, ry, 1.2);
      // 两侧石门柱
      pushWallBox('trim', 0.125, jh, t + 0.15, lx - ow / 2 - 0.035, ys + jh / 2, 0, cx, y0, cz, ry, 1.2);
      pushWallBox('trim', 0.125, jh, t + 0.15, lx + ow / 2 + 0.035, ys + jh / 2, 0, cx, y0, cz, ry, 1.2);
      if (op.arch) {
        const R = Math.min(ow / 2 + 0.045, op.rad + 0.045);
        for (const zz of [t / 2 + 0.018, -t / 2 - 0.018]) {
          const tg = new THREE.TorusGeometry(R, 0.068, 6, 14, Math.PI);
          tg.translate(lx, op.cy, zz);
          pushLocalGeo('trim', tg, cx, y0, cz, ry);
        }
        if (hh > 0.42) pushWallBox('trim', 0.22, 0.28, t + 0.24, lx, op.top + 0.015, 0, cx, y0, cz, ry, 1.2);
      } else {
        pushWallBox('trim', ow + 0.40, 0.16, t + 0.19, lx, op.top + 0.075, 0, cx, y0, cz, ry, 1.2);
        if (hh > 0.55) pushWallBox('trim', 0.22, 0.20, t + 0.23, lx, op.top + 0.085, 0, cx, y0, cz, ry, 1.2);
      }
      // 玻璃与室内暗衬（构件按拱形收边）
      const sw = Math.max(0.12, ow - 0.12), sb = ys + 0.075, stop = op.top - 0.075;
      const mkPanel = (width, zoff) => {
        const sh = new THREE.Shape();
        if (op.arch && op.cy > sb + 0.08) {
          const rr2 = Math.max(0.06, width / 2), ccy = op.cy;
          sh.moveTo(-rr2, sb); sh.lineTo(rr2, sb); sh.lineTo(rr2, ccy);
          sh.absarc(0, ccy, rr2, 0, Math.PI, false); sh.lineTo(-rr2, sb);
        } else {
          sh.moveTo(-width / 2, sb); sh.lineTo(width / 2, sb); sh.lineTo(width / 2, stop); sh.lineTo(-width / 2, stop); sh.lineTo(-width / 2, sb);
        }
        const pg = new THREE.ShapeGeometry(sh, 10);
        pg.translate(lx, 0, zoff);
        return pg;
      };
      const backKey = hh < 0.14 ? 'windowWarm' : hh < 0.35 ? 'windowDim' : 'windowDark';
      pushLocalGeo(backKey, mkPanel(sw, -0.04), cx, y0, cz, ry);
      pushLocalGeo('windowGlass', mkPanel(Math.max(0.1, ow - 0.16), 0.045), cx, y0, cz, ry);
      // 深色金属窗棂
      const mh = op.arch ? Math.max(0.3, jh - 0.04) : oh - 0.10;
      pushWallBox('metalDark', 0.045, mh, 0.085, lx, ys + mh / 2 + 0.04, 0.02, cx, y0, cz, ry, 2);
      if (!op.arch || op.cy - ys > 0.6) {
        const hy = op.arch ? Math.min(op.cy - 0.12, ys + (op.cy - ys) * 0.55) : ys + oh * 0.54;
        const hw = op.arch ? Math.min(ow - 0.14, 2 * Math.sqrt(Math.max(0.01, op.rad * op.rad - Math.max(0, op.cy - hy) ** 2)) - 0.08) : ow - 0.14;
        pushWallBox('metalDark', Math.max(0.12, hw), 0.045, 0.085, lx, hy, 0.02, cx, y0, cz, ry, 2);
      }
      // 底层防盗窗栅（两侧立面都加，剪影更丰富）
      if (ys < 2.3 && hh > 0.52) {
        for (const side of [1, -1]) for (const k of [-0.25, 0, 0.25]) {
          pushWallBox('metalDark', 0.032, oh - 0.10, 0.032, lx + ow * k, ys + oh / 2 + 0.02, side * (t / 2 + 0.085), cx, y0, cz, ry, 2);
        }
        for (const side of [1, -1]) for (const k of [0.28, 0.72]) {
          pushWallBox('metalDark', ow - 0.08, 0.032, 0.035, lx, ys + oh * k, side * (t / 2 + 0.085), cx, y0, cz, ry, 2);
        }
      }
    }
  }

  // 窗洞生成：len 长度内均匀 count 个
  function wins(len, count, cfg = {}) {
    const w = cfg.w ?? 0.95, h = cfg.h ?? 1.55, sill = cfg.sill ?? 1.15, arch = cfg.arch ?? true;
    const out = []; const span = len - 1.4; const step = span / count;
    for (let i = 0; i < count; i++) out.push({ x: -span / 2 + step * (i + 0.5), w, h, sill, arch, pass: false });
    return out;
  }
  function winRows(len, h, rows, cfg = {}) {
    const out = [];
    for (let r = 0; r < rows; r++) {
      const base = (cfg.sill ?? 1.15) + r * (cfg.rowH ?? 3.1);
      if (base + (cfg.h ?? 1.5) > h - 0.4) continue;
      for (const o of wins(len, rows === 1 ? 3 : (cfg.count ?? 3), cfg)) { o.sill = base; out.push(o); }
    }
    return out;
  }

  // 空心建筑：四面拱窗墙 + 地板 + 屋顶 + 女儿墙
  // faces: {N,S,E,W} 各自 {mat, openings}，door 可放于任意面
  const roofZones = [];
  const refineOpeningMap = new Map(); // BUILD 67：供 refineCheckpointBrickSamples 截断洞口处腰线/勒脚
  // BUILD 64 1.2：程序化室内陈设（旧木桌/纸箱木箱/货架/工厂设备/积灰杂物）——所有有顶建筑自动补全，不再空荡荡
  function decorateInterior(x, z, w, d, h, mat, tag, openRects = []) {
    if (w < 6.5 || d < 6 || h < 3.2) return;
    // BUILD 67：室内陈设/货架避开所有门窗洞口（含 1.25m 净空带），不再出现货架横穿门洞或贴窗穿模
    const blockedByOpening = (px, pz, hx, hz, topY = 2.1, botY = 0) => {
      for (const r of openRects) {
        if (topY <= r.y0 + 0.01 || botY >= r.y1 - 0.01) continue;
        if (px + hx > r.x0 && px - hx < r.x1 && pz + hz > r.z0 && pz - hz < r.z1) return true;
      }
      return false;
    };
    const H = (a, b) => bhash(x + a * 3.73, z + b * 2.17, 7.71);
    const inX0 = x - w / 2 + 0.42, inX1 = x + w / 2 - 0.42, inZ0 = z - d / 2 + 0.42, inZ1 = z + d / 2 - 0.42;
    const warehouse = /corrugated/i.test(mat) || w * d >= 230;
    const addTable = (px, pz, ry) => {
      const cs = Math.cos(ry), sn = Math.sin(ry), tl = 1.55, tw = 0.78, th = 0.76;
      box('wood', tl, 0.07, tw, px, th, pz, ry, { solid: true, tile: 1.5 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const lx = sx * (tl / 2 - 0.09), lz = sz * (tw / 2 - 0.08);
        box('metalDark', 0.07, th - 0.05, 0.07, px + lx * cs - lz * sn, 0.055, pz + lx * sn + lz * cs, ry, { solid: false });
      }
      // 桌下旧木箱
      box('pbrick', 0.55, 0.34, 0.42, px - 0.28 * cs - 0.02 * sn, 0.06, pz - 0.28 * sn, ry + 0.12, { solid: false, tile: 1.2 });
      // 桌面杂物：旧纸堆 / 工具盒 / 积灰布
      box('paintW', 0.34, 0.018, 0.26, px + 0.28 * cs, th + 0.07, pz + 0.28 * sn, ry + 0.25, { solid: false });
      box('metalGal', 0.30, 0.11, 0.18, px - 0.38 * cs + 0.10 * sn, th + 0.07, pz - 0.38 * sn - 0.10 * cs, ry - 0.2, { solid: false });
      box('cloth1', 0.52, 0.02, 0.36, px + 0.10 * cs - 0.30 * sn, th + 0.07, pz + 0.10 * sn + 0.30 * cs, ry + 0.4, { solid: false });
      // 桌旁木凳
      const sx2 = px + 0.95 * cs, sz2 = pz + 0.95 * sn;
      box('wood', 0.38, 0.05, 0.34, sx2, 0.45, sz2, ry + 0.2, { solid: false, tile: 1.3 });
      for (const qx of [-1, 1]) for (const qz of [-1, 1]) box('dark2', 0.045, 0.42, 0.045, sx2 + qx * 0.15, 0.05, sz2 + qz * 0.13, 0, { solid: false });
    };
    const addShelf = (px, pz, ry, len = 2.2) => {
      const cs = Math.cos(ry), sn = Math.sin(ry);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('metalDark', 0.06, 2.05, 0.06, px + (sx * len / 2) * cs - (sz * 0.26) * sn, 0.055, pz + (sx * len / 2) * sn + (sz * 0.26) * cs, ry, { solid: false });
      for (const yy of [0.10, 0.72, 1.34, 1.96]) box('metalGal', len, 0.045, 0.56, px, yy, pz, ry, { solid: false });
      // 货架上杂货箱/罐
      const goods = ['pbrick', 'wood', 'paintY', 'metalGal', 'cloth1', 'paintW'];
      for (let row = 0; row < 3; row++) {
        const yy = [0.15, 0.77, 1.39][row];
        const n = Math.max(2, Math.floor(len / 0.48));
        for (let i = 0; i < n; i++) {
          if (H(row * 7.1, i * 3.3) < 0.22) continue;
          const u = -len / 2 + 0.28 + i * ((len - 0.5) / Math.max(1, n - 1));
          const bw = 0.30 + H(row, i + 0.3) * 0.14, bh = 0.22 + H(i, row + 0.7) * 0.26, bd = 0.34 + H(row + 0.5, i) * 0.12;
          box(goods[(i + row * 2 + ((H(i, row) * 4) | 0)) % goods.length], bw, bh, bd, px + u * cs, yy, pz + u * sn, ry + (H(i, row) - 0.5) * 0.12, { solid: false, tile: 1.2 });
        }
      }
    };
    const addBoxes = (px, pz, n = 2, s = 1) => {
      let cy = 0.055;
      for (let i = 0; i < n; i++) {
        const bw = (0.62 + H(i * 2.1, 1.7) * 0.30) * s, bh = (0.46 + H(i * 1.3, 4.1) * 0.22) * s, bd = (0.5 + H(i * 3.7, 0.9) * 0.22) * s;
        const ox = (H(i, 5.5) - 0.5) * 0.28 * s, oz = (H(i + 4.2, i) - 0.5) * 0.28 * s, ry = H(i * 5.1, 2.2) * 0.9;
        box(i % 3 === 1 ? 'pbrick' : (i % 3 === 2 ? 'paintY' : 'wood'), bw, bh, bd, px + ox, cy, pz + oz, ry, { solid: true, tile: 1.2 });
        cy += bh; if (i >= 1) break;
      }
    };
    const addMachine = (px, pz, ry) => {
      const cs = Math.cos(ry), sn = Math.sin(ry);
      box('metalGal', 1.45, 1.15, 0.82, px, 0.055, pz, ry, { solid: true });
      box('metalDark', 1.20, 0.26, 0.68, px, 1.205, pz, ry, { solid: false });
      box('paintY', 1.46, 0.10, 0.84, px, 0.34, pz, ry, { solid: false });
      box('metalDark', 0.55, 0.52, 0.05, px + 0.38 * cs + 0.42 * sn, 0.30, pz + 0.38 * sn - 0.42 * cs, ry, { solid: false });
      box('dark2', 0.34, 0.16, 0.02, px + 0.38 * cs + 0.455 * sn, 0.54, pz + 0.38 * sn - 0.455 * cs, ry, { solid: false });
      box('lampRed', 0.07, 0.05, 0.03, px - 0.42 * cs + 0.43 * sn, 0.96, pz - 0.42 * sn - 0.43 * cs, ry, { solid: false });
      // 排气/输料管
      cyl('metalGal', 0.075, 0.075, 1.3, px - 0.32 * cs, 1.25, pz - 0.32 * sn, 8, { solid: false });
      cyl('metalDark', 0.12, 0.12, 0.5, px + 0.15 * cs, 1.42, pz + 0.15 * sn, 8, { solid: false });
      // 设备旁油桶
      cyl('paintY', 0.27, 0.27, 0.82, px + 0.95 * cs, 0.055, pz + 0.95 * sn, 10, { solid: true });
    };
    const addBarrel = (px, pz, mat2 = 'metalGal') => { cyl(mat2, 0.27, 0.27, 0.86, px, 0.055, pz, 10, { solid: true }); };
    const addJunkPile = (px, pz) => {
      // 积灰帆布 + 散落小箱/砖块/木条
      box('tarp', 1.25, 0.36, 0.85, px, 0.055, pz, 0.3, { solid: false });
      box('cloth1', 0.6, 0.05, 0.45, px + 0.45, 0.415, pz - 0.1, -0.2, { solid: false });
      for (let i = 0; i < 4; i++) {
        const a = H(i, 8.8) * 6.283, rr2 = 0.75 + H(i + 3, 1.1) * 0.55;
        box(i % 2 ? 'pbrick' : 'wood', 0.22 + H(i, 2.2) * 0.2, 0.12 + H(i, 6.1) * 0.12, 0.25 + H(i, 0.4) * 0.18, px + Math.cos(a) * rr2, 0.055, pz + Math.sin(a) * rr2, a, { solid: false, tile: 1.1 });
      }
    };
    if (warehouse) {
      // 仓库 / 厂房：沿墙货架 + 2 台设备 + 多组木箱/油桶 + 杂物堆（避开房间中心，不挡入口）
      const shelfPlace = (px, pz, ry, len, hx, hz) => { if (!blockedByOpening(px, pz, hx, hz, 2.08)) addShelf(px, pz, ry, len); };
      if (w >= 12) shelfPlace(x - w / 2 + 2.0, inZ0 + 0.55, 0, Math.min(2.8, w * 0.26), Math.min(1.4, w * 0.13) + 0.1, 0.38);
      if (w >= 14) shelfPlace(x + w / 2 - 2.0, inZ1 - 0.55, Math.PI, Math.min(2.6, w * 0.23), Math.min(1.3, w * 0.115) + 0.1, 0.38);
      if (d >= 12) shelfPlace(inX0 + 0.55, z + (H(1, 2) - 0.5) * d * 0.3, Math.PI / 2, Math.min(2.4, d * 0.25), 0.38, Math.min(1.2, d * 0.125) + 0.1);
      if (!blockedByOpening(x - w * 0.26, z + d * 0.20, 0.95, 0.7, 1.65)) addMachine(x - w * 0.26, z + d * 0.20, H(2.1, 3.3) < 0.5 ? 0 : Math.PI / 2);
      if (w * d > 200 && !blockedByOpening(x + w * 0.24, z - d * 0.14, 0.95, 0.7, 1.65)) addMachine(x + w * 0.24, z - d * 0.14, Math.PI + (H(4, 2) < 0.5 ? 0 : Math.PI / 2));
      if (!blockedByOpening(x + w * 0.26, z + d * 0.26, 0.8, 0.8, 2.2)) addBoxes(x + w * 0.26, z + d * 0.26, 3, 1.05);
      if (!blockedByOpening(x - w * 0.10, z - d * 0.30, 0.75, 0.75, 2.0)) addBoxes(x - w * 0.10, z - d * 0.30, 2, 0.95);
      if (!blockedByOpening(x + w * 0.31, z + d * 0.05, 0.7, 0.7, 2.0)) addBoxes(x + w * 0.31, z + d * 0.05, 2, 0.85);
      if (!blockedByOpening(x - w * 0.34, z - d * 0.30, 0.45, 0.45, 1.0)) addBarrel(x - w * 0.34, z - d * 0.30, 'metalGal');
      if (!blockedByOpening(x - w * 0.34 + 0.62, z - d * 0.30 + 0.46, 0.45, 0.45, 1.0)) addBarrel(x - w * 0.34 + 0.62, z - d * 0.30 + 0.46, 'paintY');
      if (!blockedByOpening(x + w * 0.08, z + d * 0.34, 0.95, 0.85, 0.9)) addJunkPile(x + w * 0.08, z + d * 0.34);
    } else {
      // 商铺 / 民居：旧木桌木凳 + 靠墙货架 + 木箱纸箱堆 + 积灰杂物
      if (!blockedByOpening(x + w * 0.26, z - d * 0.20, 0.9, 0.85, 1.2)) addTable(x + w * 0.26, z - d * 0.20, (H(0.3, 1.9) - 0.5) * 0.5);
      if (w >= 9 && !blockedByOpening(x - w * 0.29, inZ0 + 0.55, Math.min(1.05, w * 0.11) + 0.1, 0.38, 2.08)) addShelf(x - w * 0.29, inZ0 + 0.55, 0, Math.min(2.1, w * 0.22));
      if (!blockedByOpening(x - w * 0.30, z + d * 0.26, 0.75, 0.75, 1.8)) addBoxes(x - w * 0.30, z + d * 0.26, 3, 0.9);
      if (!blockedByOpening(x + w * 0.33, z + d * 0.29, 0.7, 0.7, 1.8)) addBoxes(x + w * 0.33, z + d * 0.29, 2, 0.8);
      if (!blockedByOpening(x - w * 0.36, z - d * 0.27, 0.45, 0.45, 1.0)) addBarrel(x - w * 0.36, z - d * 0.27, 'metalGal');
      if (!blockedByOpening(x - w * 0.06, z + d * 0.32, 0.95, 0.85, 0.9)) addJunkPile(x - w * 0.06, z + d * 0.32);
    }
  }
  function hollowBlock(cfg) {
    const { x, z, w, d, h, mat, faces = {}, roofMat = 'concrete', t = 0.36, roofY = h, noRoof = false, mapKind = 'bld' } = cfg;
    // BUILD 64 1.2：登记有屋顶的室内范围 → 室内雨丝剔除 + 雨声遮蔽 + 室内雨滴水花禁用
    if (!noRoof) roofZones.push({ x0: x - w / 2 + t * 0.5, x1: x + w / 2 - t * 0.5, z0: z - d / 2 + t * 0.5, z1: z + d / 2 - t * 0.5, h: roofY, cx: x, cz: z, w, d, mat });
    const mats = { N: faces.N?.mat ?? mat, S: faces.S?.mat ?? mat, E: faces.E?.mat ?? mat, W: faces.W?.mat ?? mat };
    const ops = { N: faces.N?.openings ?? [], S: faces.S?.openings ?? [], E: faces.E?.openings ?? [], W: faces.W?.openings ?? [] };
    // BUILD 67 hotfix：同一立面上自动生成的窗洞若与门洞（pass / sill≈0）重叠，会造成 ExtrudeGeometry 多重洞相交 → earcut 破面（门洞下半被砖封死、残余拱形蓝玻璃/错位门框）。统一剔除与门洞冲突的窗洞。
    for (const face of ['N', 'S', 'E', 'W']) {
      const arr = ops[face]; if (!arr || !arr.length) continue;
      const doors = arr.filter(op => op.pass || (op.sill ?? 0) < 0.16);
      if (!doors.length) continue;
      ops[face] = arr.filter(op => {
        if (op.pass || (op.sill ?? 0) < 0.16) return true;
        const a0 = op.x - op.w / 2, a1 = op.x + op.w / 2, b0 = op.sill ?? 0, b1 = b0 + op.h;
        return !doors.some(d => { const d0 = d.x - d.w / 2, d1 = d.x + d.w / 2, e0 = d.sill ?? 0, e1 = e0 + d.h; return a0 < d1 + 0.18 && a1 > d0 - 0.18 && b0 < e1 + 0.05 && b1 > e0 - 0.05; });
      });
    }
    refineOpeningMap.set(x + '|' + z, { ops, w, d, x, z });
    // BUILD 67：室内陈设避让区：记录各立面门窗洞口向内 1.25m 的净空带
    const openRects = [];
    for (const face of ['N', 'S', 'E', 'W']) for (const op of ops[face]) {
      const ya = op.sill ?? 0, yb = ya + op.h, hw = op.w / 2 + 0.32, depth = 1.25;
      if (face === 'S') openRects.push({ x0: x + op.x - hw, x1: x + op.x + hw, z0: z + d / 2 - depth, z1: z + d / 2 + 0.6, y0: ya, y1: yb });
      else if (face === 'N') openRects.push({ x0: x + op.x - hw, x1: x + op.x + hw, z0: z - d / 2 - 0.6, z1: z - d / 2 + depth, y0: ya, y1: yb });
      else if (face === 'E') openRects.push({ x0: x + w / 2 - depth, x1: x + w / 2 + 0.6, z0: z - op.x - hw, z1: z - op.x + hw, y0: ya, y1: yb });
      else openRects.push({ x0: x - w / 2 - 0.6, x1: x - w / 2 + depth, z0: z - op.x - hw, z1: z - op.x + hw, y0: ya, y1: yb });
    }
    // N=-z, S=+z (沿 X)；E=+x, W=-x (沿 Z)
    archWall(mats.N, w, h, t, x, 0, z - d / 2, 0, ops.N, { map: mapKind });
    archWall(mats.S, w, h, t, x, 0, z + d / 2, 0, ops.S, {});
    archWall(mats.E, d, h, t, x + w / 2, 0, z, Math.PI / 2, ops.E, {});
    archWall(mats.W, d, h, t, x - w / 2, 0, z, Math.PI / 2, ops.W, {});
    // BUILD 48：室内四面独立墙皮（暖灰旧灰泥，带与外墙一致的门窗洞口），彻底分离内墙/外墙材质
    {
      const sm = cfg.innerMat || 'inner', sk = 0.04, sd = t / 2 + sk / 2;
      archWall(sm, w, h, sk, x, 0, z - d / 2 + sd, 0, ops.N, { skin: true });
      archWall(sm, w, h, sk, x, 0, z + d / 2 - sd, 0, ops.S, { skin: true });
      archWall(sm, d, h, sk, x + w / 2 - sd, 0, z, Math.PI / 2, ops.E, { skin: true });
      archWall(sm, d, h, sk, x - w / 2 + sd, 0, z, Math.PI / 2, ops.W, { skin: true });
    }
    // 地台
    box(cfg.floorMat || 'concfloor', w - 0.2, 0.07, d - 0.2, x, 0.02, z, 0, { solid: true, tile: 3.0 });
    // BUILD 47：基座勒脚 + 压顶线脚 + 转角石 + 潮渍/青苔贴层 + 落水管 + 檐口收口
    {
      const ox = w / 2 + t / 2 + 0.02, oz = d / 2 + t / 2 + 0.02; // 墙外表面
      // BUILD 66 1.6：外墙勒脚/压顶/腰线/潮渍面片逐洞镂空截断 —— 任何门洞/落地窗内沿干净断开，不再有面片横跨门框
      const faceSpecs = [
        { out: 'S', len: w, ccx: x, ccz: z + oz + 0.01, ops: ops.S, isX: true, dampRot: 0, dampX: x, dampZ: z + oz + 0.012 },
        { out: 'N', len: w, ccx: x, ccz: z - oz - 0.01, ops: ops.N, isX: true, dampRot: Math.PI, dampX: x, dampZ: z - oz - 0.012 },
        { out: 'E', len: d, ccx: x + ox + 0.01, ccz: z, ops: ops.E, isX: false, dampRot: Math.PI / 2, dampX: x + ox + 0.012, dampZ: z },
        { out: 'W', len: d, ccx: x - ox - 0.01, ccz: z, ops: ops.W, isX: false, dampRot: -Math.PI / 2, dampX: x - ox - 0.012, dampZ: z },
      ];
      const cutSegs = (len, faceOps, yBot, yTop, pad = 0.20) => {
        const cuts = [];
        for (const op of faceOps) {
          const s0 = op.sill ?? 0, s1 = s0 + op.h;
          if (s1 <= yBot + 0.002 || s0 >= yTop - 0.002) continue;
          cuts.push([Math.max(-len / 2, op.x - op.w / 2 - pad), Math.min(len / 2, op.x + op.w / 2 + pad)]);
        }
        cuts.sort((u, v) => u[0] - v[0]);
        facadeAudit.cutsApplied += cuts.length;
        const out = []; let cur = -len / 2;
        for (const [ca, cb] of cuts) { if (ca > cur + 0.025) out.push([cur, Math.min(ca, len / 2)]); cur = Math.max(cur, cb); }
        if (cur < len / 2 - 0.025) out.push([cur, len / 2]);
        return out;
      };
      const placeBand = (face, y, bh, thick, key, ext, pad) => {
        const segs = cutSegs(face.len, face.ops, y, y + bh, pad);
        for (const [sa, sb] of segs) {
          let a = sa, b = sb;
          if (a <= -face.len / 2 + 0.001) a -= ext / 2;
          if (b >= face.len / 2 - 0.001) b += ext / 2;
          const len = b - a, c = (a + b) / 2;
          facadeAudit.bandsPlaced++;
          if (face.isX) box(key, len, bh, thick, face.ccx + c, y, face.ccz, 0, { solid: false, tile: 1.25 });
          else box(key, thick, bh, len, face.ccx, y, face.ccz - c, 0, { solid: false, tile: 1.25 });
        }
      };
      for (const face of faceSpecs) {
        // 勒脚（0–0.34m）
        placeBand(face, 0, 0.34, 0.22, 'trimDark', face.isX ? 0.42 : 0.08, 0.22);
        // 压顶石线脚（0.33–0.44m）
        placeBand(face, 0.33, 0.11, 0.30, 'trim', face.isX ? 0.66 : 0.54, 0.22);
      }
      // 转角交错砌石
      const nQ = Math.max(2, Math.min(5, Math.floor((Math.min(h - 1.2, 2.8)) / 0.47)));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        for (let qi = 0; qi < nQ; qi++) {
          const qw = qi % 2 ? 0.42 : 0.56;
          box('trim', qw, 0.43, qw, x + sx * (ox + 0.03), 0.04 + qi * 0.47, z + sz * (oz + 0.03), 0, { solid: false, tile: 1.1 });
        }
      }
      // 墙脚潮渍/青苔渐变贴层（略高于压顶，打散干硬交界）
      const dampPlane = (pw, px, py, pz, pry, tileW) => {
        const g = new THREE.PlaneGeometry(pw, 1.75, 4, 1);
        const uv = g.attributes.uv; const rep = Math.max(1, Math.round(tileW / 3.2));
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep);
        // 下缘做轻微不齐的破边，避免一条直线
        const pa = g.attributes.position;
        for (let i = 0; i < pa.count; i++) { if (pa.getY(i) > 0.7) { const ph = bhash(px + pa.getX(i) * 1.7, pz + i, 2.4); pa.setY(i, pa.getY(i) - ph * 0.25); } }
        g.rotateY(pry); g.translate(px, py, pz);
        pushBucket('damp', ni(g));
      };
      const dy = 0.38 + 0.86; // 覆盖墙根 0.3–0.8m 潮湿脏迹渐变（逐洞截断）
      for (const face of faceSpecs) {
        const segs = cutSegs(face.len, face.ops, dy - 0.875, dy + 0.875, 0.22);
        for (const [sa, sb] of segs) {
          const len = sb - sa, c = (sa + sb) / 2;
          const px = face.isX ? face.dampX + c : face.dampX;
          const pz = face.isX ? face.dampZ : face.dampZ - c;
          facadeAudit.dampSegs++;
          dampPlane(len, px, dy, pz, face.dampRot, len);
        }
      }
      // 楼层腰线（高于底层窗顶、低于二层窗台；逐洞截断，禁止横跨门洞/窗洞）
      if (h >= 5.3) {
        for (const face of faceSpecs) { facadeAudit.waistCut++; placeBand(face, 2.98, 0.12, 0.10, 'trim', face.isX ? 0.46 : 0.14, 0.22); }
      }
      // 檐口封边 + 金属天沟 + 落水管（部分转角）
      if (!noRoof) {
        const ry0 = roofY + 0.02;
        box('trimDark', w + 0.72, 0.26, 0.14, x, ry0 + 0.04, z - d / 2 - 0.34, 0, { solid: false, tile: 1.5 });
        box('trimDark', w + 0.72, 0.26, 0.14, x, ry0 + 0.04, z + d / 2 + 0.34, 0, { solid: false, tile: 1.5 });
        box('trimDark', 0.14, 0.26, d + 0.54, x - w / 2 - 0.34, ry0 + 0.04, z, 0, { solid: false, tile: 1.5 });
        box('trimDark', 0.14, 0.26, d + 0.54, x + w / 2 + 0.34, ry0 + 0.04, z, 0, { solid: false, tile: 1.5 });
        const gg1 = new THREE.CylinderGeometry(0.075, 0.075, w + 0.56, 8); gg1.rotateZ(Math.PI / 2); gg1.translate(x, ry0 + 0.35, z - d / 2 - 0.34); pushBucket('metalDark', ni(gg1));
        const gg2 = new THREE.CylinderGeometry(0.075, 0.075, w + 0.56, 8); gg2.rotateZ(Math.PI / 2); gg2.translate(x, ry0 + 0.35, z + d / 2 + 0.34); pushBucket('metalDark', ni(gg2));
        const pipeCorners = [[-1, -1, 0.31], [1, 1, 0.73], [-1, 1, 0.47], [1, -1, 0.18]];
        for (const [sx, sz, cnd] of pipeCorners) {
          if (bhash(x + sx * 3.1, z + sz * 5.7, 9.1) > cnd) continue;
          const px = x + sx * (ox + 0.105), pz = z + sz * (oz + 0.105);
          const pg = new THREE.CylinderGeometry(0.055, 0.055, Math.max(1.5, roofY - 0.58), 8);
          pg.translate(px, 0.58 + Math.max(1.5, roofY - 0.58) / 2, pz); pushBucket('metalDark', ni(pg));
          for (let cyy = 1.2; cyy < roofY; cyy += 2.25) box('metalDark', 0.18, 0.055, 0.18, px, cyy, pz, 0, { solid: false, uv: false });
        }
      }
    }
    hollowBuildings.push({ x, z, w, d, h });
    if (!noRoof) {
      box(roofMat, w + 0.55, 0.34, d + 0.55, x, roofY, z, 0, { solid: true, tile: 2.8 });
      // 女儿墙
      const pw = 0.28, ph = cfg.parapet ?? 0.75;
      box(mat, w + 0.55, ph, pw, x, roofY + 0.34, z - d / 2 - 0.14, 0, { solid: true });
      box(mat, w + 0.55, ph, pw, x, roofY + 0.34, z + d / 2 + 0.14, 0, { solid: true });
      box(mat, pw, ph, d, x - w / 2 - 0.14, roofY + 0.34, z, 0, { solid: true });
      box(mat, pw, ph, d, x + w / 2 + 0.14, roofY + 0.34, z, 0, { solid: true });
    }
    mapRects.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, kind: 'bld' });
    if (!noRoof && cfg.clutter !== false && cfg.interior !== false) { try { decorateInterior(x, z, w, d, h, mat, cfg.interiorTag || '', openRects); } catch (e) { } }
    return cfg;
  }
  // 屋顶杂物
  function roofClutter(x, z, y, w, d, kinds = ['tank', 'ac', 'dish']) {
    for (const k of kinds) {
      if (k === 'tank') {
        const tx = x + rr(-w * 0.25, w * 0.25), tz = z + rr(-d * 0.25, d * 0.25);
        cyl('rust', 0.9, 0.9, 1.8, tx, y + 0.35, tz, 12, { solid: true });
        box('metalDark', 2.0, 0.12, 2.0, tx, y + 0.35 + 1.8, tz, rr(0, 1), { solid: true });
        for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) box('metalDark', 0.1, 1.1, 0.1, tx + dx, y + 0.35, tz + dz, 0, { solid: true });
      } else if (k === 'ac') {
        box('metalGal', 1.4, 0.9, 0.8, x + rr(-w * 0.3, w * 0.3), y + 0.35, z + rr(-d * 0.3, d * 0.3), rr(0, 1.5), { solid: true });
      } else if (k === 'dish') {
        const dx = x + rr(-w * 0.3, w * 0.3), dz = z + rr(-d * 0.3, d * 0.3);
        cyl('metalGal', 0.05, 0.05, 1.2, dx, y + 0.35, dz, 6, { solid: true });
        const g = new THREE.SphereGeometry(0.8, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42);
        g.rotateX(-1.0); g.translate(dx + 0.2, y + 1.65, dz);
        pushBucket('metalGal', ni(g));
        addCircle(dx + 0.2, dz, 0.55, y + 1.15, y + 2.1);
      }
    }
  }


  // ============================================================
  // BUILD 59：南部检查站正对面 2 栋红砖主楼 + 脚下主街的精修样板
  //  多层立面：混凝土基座/转角壁柱/腰线/挑檐/铁艺阳台/空调外机/排气管/卷帘门/零星暖窗灯
  //  重复外挂件走 InstancedMesh，静态线脚合并进现有材质桶，几乎不增 Draw Call
  // ============================================================
  const _sampleInst = { acBody: [], acFace: [], vent: [], baluster: [] };
  function refineCheckpointBrickSamples(cfg) {
    const { x: cx, z: cz, w, d, h, faces, floorBands = [], balconies = [], acs = [], warm = [], shutter } = cfg;
    const rec = refineOpeningMap.get(cx + '|' + cz);
    const faceOpenings = (f) => {
      const arr = (rec && rec.ops && rec.ops[f]) || [];
      return arr.map(op => ({ ...op, u: (f === 'S' || f === 'N') ? op.x : -op.x }));
    };
    if (!M.sampleWarmGlass) M.sampleWarmGlass = new THREE.MeshStandardMaterial({ color: 0x4a3016, emissive: 0xffa84c, emissiveIntensity: 1.1, roughness: 0.38, metalness: 0.05 });
    const faceOut = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] };
    const place = (face, mat, sw, sh, dep, u, y, out = 0, solid = false) => {
      const [nx, nz] = faceOut[face];
      if (face === 'S' || face === 'N') box(mat, sw, sh, dep, cx + u, y, cz + nz * (d / 2 + out + dep / 2), 0, { solid, tile: 1.6 });
      else box(mat, dep, sh, sw, cx + nx * (w / 2 + out + dep / 2), y, cz + u, 0, { solid, tile: 1.6 });
    };
    const faceWorld = (face, u, y, out) => {
      const [nx, nz] = faceOut[face];
      return face === 'S' || face === 'N' ? [cx + u, y, cz + nz * (d / 2 + out)] : [cx + nx * (w / 2 + out), y, cz + u];
    };
    const faceRy = { S: 0, E: Math.PI / 2, W: -Math.PI / 2, N: Math.PI };

    // 1) 转角混凝土/石质壁柱 + 柱础 + 柱头（包住四角硬接缝）
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = cx + sx * (w / 2), pz = cz + sz * (d / 2);
      box('trimDark', 0.66, 0.92, 0.66, px, 0, pz, 0, { solid: false, tile: 1.8 });
      box('trim', 0.50, h - 1.22, 0.50, px, 0.92, pz, 0, { solid: false, tile: 1.8 });
      box('trim', 0.68, 0.26, 0.68, px, h - 0.30, pz, 0, { solid: false, tile: 1.8 });
      // BUILD 64 1.4：隅石改为紧贴壁柱表面的 L 形浅浮雕（原 0.31 外挑的独立方盒在转角歪斜堆叠成 4 块悬空灰方块）
      for (let qy = 1.32; qy < h - 1.0; qy += 0.86) {
        const qw = (qy * 1.7) % 2 > 0.9 ? 0.66 : 0.52, qh = 0.30, qf = 0.262;
        box('trim', 0.05, qh, qw, px + sx * qf, qy, pz + sz * (qw * 0.5), 0, { solid: false, tile: 1.2 });
        box('trim', qw, qh, 0.05, px + sx * (qw * 0.5), qy, pz + sz * qf, 0, { solid: false, tile: 1.2 });
      }
    }
    // 2) 混凝土地脚 + 鼓线脚 + 楼层腰线 + 挑檐/檐口（BUILD 67：逐门窗洞口截断，不再横跨门洞）
    const placeBand = (f, mat, totalW, sh, dep, y, out = 0, pad = 0.22) => {
      const span = (f === 'S' || f === 'N') ? w : d;
      const extra = Math.max(0, totalW - span) / 2;
      const cuts = [];
      for (const op of faceOpenings(f)) {
        const ya = op.sill ?? 0, yb = ya + op.h;
        if (yb <= y + 0.01 || ya >= y + sh - 0.01) continue;
        cuts.push([op.u - op.w / 2 - pad, op.u + op.w / 2 + pad]);
      }
      cuts.sort((a, b) => a[0] - b[0]);
      const segs = []; let cur = -span / 2;
      for (const [ca0, cb0] of cuts) {
        const ca = Math.max(-span / 2, ca0), cb = Math.min(span / 2, cb0);
        if (cb <= cur) continue;
        if (ca > cur + 0.025) segs.push([cur, ca]);
        cur = Math.max(cur, cb);
      }
      if (cur < span / 2 - 0.025) segs.push([cur, span / 2]);
      if (!segs.length) return;
      segs.forEach(([sa, sb], i) => {
        let a = sa, b = sb;
        if (i === 0) a -= extra; if (i === segs.length - 1) b += extra;
        place(f, mat, b - a, sh, dep, (a + b) / 2, y, out);
      });
    };
    for (const f of ['S', 'N', 'E', 'W']) {
      const span = (f === 'S' || f === 'N') ? w : d;
      placeBand(f, 'trimDark', span + 0.6, 0.30, 0.22, 0, 0);
      placeBand(f, 'trim', span + 0.5, 0.16, 0.26, 0.54, 0);
      placeBand(f, 'trim', span + 0.3, 0.10, 0.16, 0.86, 0);
      for (const by of floorBands) placeBand(f, 'trim', span + 0.36, 0.19, 0.20, by, 0);
      placeBand(f, 'trimDark', span + 0.9, 0.24, 0.42, h - 0.46, 0);
      placeBand(f, 'trim', span + 1.25, 0.19, 0.58, h - 0.22, 0);
      // 檐口下齿饰
      const n = Math.floor((span - 0.6) / 0.62);
      for (let i = 0; i < n; i++) place(f, 'trim', 0.24, 0.20, 0.30, -span / 2 + 0.45 + i * ((span - 0.9) / Math.max(1, n - 1)), h - 0.66, 0.0);
    }
    // 3) 落水管（带固定卡箍）
    for (const f of faces) {
      const span = (f === 'S' || f === 'N') ? w : d;
      for (const sgn of [-1, 1]) {
        const [px, py, pz] = faceWorld(f, sgn * (span / 2 - 0.62), 0.35, 0.16);
        cyl('metalDark', 0.07, 0.075, h - 0.55, px, py, pz, 8, { solid: false });
        for (let cy = 1.2; cy < h - 0.5; cy += 2.1) {
          const [bx, by, bz] = faceWorld(f, sgn * (span / 2 - 0.62), cy, 0.10);
          if (f === 'S' || f === 'N') box('metalDark', 0.24, 0.07, 0.16, bx, by, bz, 0, { solid: false });
          else box('metalDark', 0.16, 0.07, 0.24, bx, by, bz, 0, { solid: false });
        }
      }
    }
    // 4) 铁艺阳台（挑板 + 牛腿 + 双横杆 + InstancedMesh 立杆）
    for (const [f, u, by, len] of balconies) {
      place(f, 'metalDark', len, 0.10, 0.78, u, by, 0.0);
      place(f, 'trim', len + 0.14, 0.08, 0.86, u, by - 0.07, 0.0);
      place(f, 'metalDark', len, 0.055, 0.055, u, by + 1.02, 0.70);
      place(f, 'metalDark', len, 0.045, 0.045, u, by + 0.54, 0.70);
      for (const sg of [-1, 1]) {
        place(f, 'metalDark', 0.055, 0.055, 0.72, u + sg * (len / 2 - 0.03), by + 1.02, 0.34);
        place(f, 'metalDark', 0.055, 0.055, 0.72, u + sg * (len / 2 - 0.03), by + 0.54, 0.34);
        const [bw = 0, , bz = 0] = faceWorld(f, u + sg * (len / 2 - 0.22), by - 0.42, 0.36);
        box('metalDark', 0.08, 0.46, 0.08, bw, by - 0.42, bz, 0, { solid: false });
      }
      const n = Math.max(4, Math.floor(len / 0.26));
      for (let i = 0; i <= n; i++) {
        const [bx, by2, bz] = faceWorld(f, u - len / 2 + 0.08 + (len - 0.16) * i / n, by + 0.07, 0.68);
        _sampleInst.baluster.push({ x: bx, y: by2, z: bz });
      }
      // 阳台上的盆栽/通风口点缀
      const [px, py, pz] = faceWorld(f, u + len * 0.24, by + 0.10, 0.36);
      box('rust', 0.34, 0.28, 0.34, px, py, pz, 0, { solid: false, tile: 1.0 });
      box('windowWarm', 0.46, 0.03, 0.46, px, py + 0.28, pz, 0, { solid: false });
    }
    // 5) 外挂空调机组（InstancedMesh 机身 + 深色风扇格栅面 + 支架 + 冷凝水管）
    for (const [f, u, ay] of acs) {
      const [px, py, pz] = faceWorld(f, u, ay, 0.20);
      _sampleInst.acBody.push({ x: px, y: py, z: pz, ry: faceRy[f] });
      _sampleInst.acFace.push({ x: px, y: py, z: pz, ry: faceRy[f] });
      // 三角支架与减震脚
      for (const sg of [-1, 1]) place(f, 'metalDark', 0.07, 0.42, 0.07, u + sg * 0.27, ay - 0.40, 0.16);
      place(f, 'metalDark', 0.78, 0.07, 0.07, u, ay - 0.06, 0.20);
      place(f, 'metalDark', 0.66, 0.05, 0.40, u, ay + 0.58, 0.20);
      const [dx, dy, dz] = faceWorld(f, u + 0.42, 0.08, 0.18);
      cyl('metalDark', 0.026, 0.028, Math.max(0.4, ay - 0.15), dx, dy, dz, 6, { solid: false });
      // 墙面排风/散热百叶
      const [vx, vy, vz] = faceWorld(f, u - 0.06, ay - 0.62, 0.015);
      _sampleInst.vent.push({ x: vx, y: vy, z: vz, ry: faceRy[f] });
    }
    // 6) 零星暖琥珀窗灯（贴合原拱窗内缘，数量克制）
    for (const [f, u, wy] of warm) {
      place(f, 'sampleWarmGlass', 0.56, 0.90, 0.045, u, wy, 0.055);
      place(f, 'metalDark', 0.045, 0.92, 0.055, u, wy, 0.060);
      place(f, 'metalDark', 0.58, 0.045, 0.055, u, wy + 0.46, 0.060);
    }
    // 7) 卷帘门（底部商铺/仓库入口）：两侧导轨 + 上卷轴箱 + 横向帘片
    if (shutter) {
      const [f, u] = shutter, sw = 3.25, sh = 2.72;
      place(f, 'trimDark', 0.24, sh + 0.25, 0.30, u - sw / 2 - 0.12, 0, 0.0);
      place(f, 'trimDark', 0.24, sh + 0.25, 0.30, u + sw / 2 + 0.12, 0, 0.0);
      place(f, 'trimDark', sw + 0.78, 0.32, 0.38, u, sh + 0.12, 0.0);
      place(f, 'metalGal', sw, 0.12, 0.16, u, 0.02, 0.02);
      const slats = 11;
      for (let i = 0; i < slats; i++) {
        place(f, i % 2 ? 'metalGal' : 'metalDark', sw, sh / slats - 0.035, 0.11, u, 0.18 + i * (sh / slats), 0.02);
      }
      // 卷帘门雨棚 + 门牌
      place(f, 'trim', sw + 0.9, 0.12, 0.88, u, sh + 0.52, 0.26);
      for (const sg of [-1, 1]) place(f, 'metalDark', 0.07, 0.07, 0.80, u + sg * (sw / 2 + 0.16), sh + 0.46, 0.28);
      const [sxp, syp, szp] = faceWorld(f, u, sh + 1.20, 0.09);
      if (f === 'S') decalPlane('港务仓库 · 03', 2.8, 0.56, sxp, syp + 0.28, szp, 0, { color: '#c9a43a', size: 60 });
    }
  }
  function refineCheckpointStreet() {
    // —— 脚下主街（南部检查站 → 两栋红砖主楼前）精修 ——
    // 路缘石 / 排水沟盖板 / 井盖（遮住地坪与道路硬接缝）
    // BUILD 64 1.1：移除每 2.2m 凸起于路面的深色 grate 薄盒（积水里像悬空黑矩形板）；只保留贴地路缘石
    for (let z = 60; z <= 100; z += 2.2) {
      for (const sx of [-1, 1]) {
        box('curb', 0.26, 0.17, 2.12, sx * 8.72, 0.02, z, 0, { solid: false, tile: 1.4 });
      }
    }
    // 井盖：圆盖压低到与路面齐平（原顶面高出积水 1cm，在浅水里形成突兀暗盘）
    for (const [mhx, mhz, r] of [[2.6, 79.0, 0.46], [-3.4, 86.5, 0.42], [1.2, 69.5, 0.44], [-1.8, 71.2, 0.36]]) {
      cyl('metalDark', r, r, 0.032, mhx, 0.050, mhz, 18, { solid: false });
      cyl('grate', r * 0.72, r * 0.72, 0.036, mhx, 0.050, mhz, 16, { solid: false });
    }
    // 检查站两侧沙袋掩体（袋体分层交错，贴地）
    const bagPile = (bx, bz, count, ry = 0) => {
      for (let i = 0; i < count; i++) {
        const row = i < Math.ceil(count / 2) ? 0 : 1, k = row ? i - Math.ceil(count / 2) : i;
        const cs = Math.cos(ry), sn = Math.sin(ry);
        const ox = (k - (Math.ceil(count / 2) - 1) / 2) * 0.74, oz = row * 0.22;
        box('sandbag', 0.68, 0.27, 0.38, bx + ox * cs - oz * sn, 0.03 + row * 0.23, bz + ox * sn + oz * cs, ry + (row ? 0.05 : 0), { solid: false, tile: 1.2 });
      }
      addObb(bx, bz, 0.42 * count + 0.25, 0.36, ry, 0, 0.62);
    };
    bagPile(-10.9, 80.2, 5, 0.06); bagPile(15.0, 76.6, 4, 1.42); bagPile(-22.4, 62.4, 4, 1.5);
    // 沿街高细节 CC0 GLB 资产（统一由实例化管线批量绘制）
    const P = (n, x, z, ry = 0, s = 1) => propQueue.push({ n, x, z, ry, s });
    P('street_lamp_01', -10.5, 86.0, 1.57, 1.0); P('street_lamp_01', 10.5, 68.5, -1.57, 1.0);
    P('covered_car', -5.5, 64.2, 0.12, 1.0);
    P('barrel_03', 12.2, 62.4, 0.4, 1.0); P('Barrel_01', 12.9, 62.9, 0.8, 1.0); P('barrel_03', 11.4, 63.1, 0.1, 0.9);
    P('wooden_crate_01', -21.3, 60.4, 0.2, 1.0); P('old_military_crate', -21.9, 59.5, 0.9, 1.0);
    P('wooden_crate_01', 13.2, 76.5, 0.5, 0.95); P('metal_jerrycan', 12.4, 76.0, 0.4, 1.0);
    P('old_tyre', 8.6, 77.2, 0.3, 1.0); P('old_tyre', 8.1, 78.2, 1.2, 0.9); P('old_tyre', -8.5, 72.4, 0.7, 1.0); P('old_tyre', -8.1, 73.3, 2.0, 0.95);
    P('trashbag', 13.0, 70.4, 0.3, 1.0); P('trashbag', 13.5, 71.3, 1.2, 0.9); P('trashbag', -21.8, 57.4, 0.4, 1.0);
    P('concrete_road_barrier', 4.6, 66.0, 0.15, 1.0); P('concrete_road_barrier', 8.0, 88.5, 1.55, 0.9);
    // 检查站街口电线杆弧形垂线加密（细线把两栋楼和街口连成完整街景）
    const extraPoles = [powerPole(9.9, 78.5, 7.6, false)];
    wire(extraPoles[0], { x: 9.8, z: 54, h: 7.5 }, 0.9, -0.7, 0.7);
    wire(extraPoles[0], { x: 11.4, z: 77.3, h: 6.3 }, 0.5, -0.4, 0.4);
  }
  function buildSampleInstances() {
    const mkInst = (geo, mat, list, shadow = true) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      const dmy = new THREE.Object3D();
      list.forEach((p, i) => { dmy.position.set(p.x, p.y, p.z); dmy.rotation.set(0, p.ry || 0, 0); dmy.scale.setScalar(p.s || 1); dmy.updateMatrix(); inst.setMatrixAt(i, dmy.matrix); });
      inst.instanceMatrix.needsUpdate = true; inst.castShadow = shadow; inst.receiveShadow = true; inst.frustumCulled = true;
      inst.computeBoundingSphere(); inst.name = 'checkpointSampleInst'; scene.add(inst);
    };
    // 空调机身（1.0×0.02 偏移使底面在 -0.29）：机身 + 顶部盖板 + 底部托盘
    if (_sampleInst.acBody.length) {
      const geos = [];
      const b1 = new THREE.BoxGeometry(0.86, 0.56, 0.34); b1.translate(0, 0.03, 0); geos.push(b1);
      const b2 = new THREE.BoxGeometry(0.90, 0.045, 0.38); b2.translate(0, 0.33, 0); geos.push(b2);
      const b3 = new THREE.BoxGeometry(0.90, 0.05, 0.38); b3.translate(0, -0.27, 0); geos.push(b3);
      // 冷凝器盘管侧翅片
      for (let i = 0; i < 7; i++) { const f = new THREE.BoxGeometry(0.018, 0.46, 0.36); f.translate(-0.36 + i * 0.11, 0.02, 0); geos.push(f); }
      const bodyGeo = BGU.mergeGeometries(geos.map(ni), false); bodyGeo.computeBoundingSphere();
      mkInst(bodyGeo, M.metalGal, _sampleInst.acBody);
      // 前面板：深色风扇格栅 + 扇叶轮毂
      const fg = [];
      const ring = new THREE.TorusGeometry(0.19, 0.028, 6, 18); ring.translate(0.11, 0.02, 0.185); fg.push(ring);
      for (let i = 0; i < 3; i++) { const t = new THREE.TorusGeometry(0.115, 0.016, 5, 16); t.translate(0.11, 0.02, 0.186); t.scale(1, 1, 1); t.rotateZ(i * Math.PI / 3); fg.push(t); }
      const hub = new THREE.CylinderGeometry(0.052, 0.052, 0.03, 14); hub.rotateX(Math.PI / 2); hub.translate(0.11, 0.02, 0.19); fg.push(hub);
      // 侧面百叶
      for (let i = 0; i < 5; i++) { const sl = new THREE.BoxGeometry(0.18, 0.025, 0.03); sl.translate(-0.28, -0.18 + i * 0.085, 0.18); fg.push(sl); }
      const faceGeo = BGU.mergeGeometries(fg.map(ni), false); faceGeo.computeBoundingSphere();
      mkInst(faceGeo, M.metalDark, _sampleInst.acFace);
    }
    // 排风百叶小箱
    if (_sampleInst.vent.length) {
      const vg = [];
      const frame = new THREE.BoxGeometry(0.48, 0.34, 0.07); vg.push(frame);
      for (let i = 0; i < 4; i++) { const sl = new THREE.BoxGeometry(0.40, 0.035, 0.09); sl.translate(0, -0.11 + i * 0.075, 0.015); vg.push(sl); }
      const geo = BGU.mergeGeometries(vg.map(ni), false); geo.computeBoundingSphere();
      mkInst(geo, M.metalDark, _sampleInst.vent);
    }
    // 铁艺阳台立杆
    if (_sampleInst.baluster.length) {
      const geo = new THREE.BoxGeometry(0.034, 0.96, 0.034); geo.translate(0, 0.48, 0); geo.computeBoundingSphere();
      mkInst(geo, M.metalDark, _sampleInst.baluster, false);
    }
  }

  // 装饰：条纹雨棚
  function awning(x, y, z, w, depth, ry = 0, matB = 'awningB') {
    const g = new THREE.Group();
    // 用两个三角斜面近似布篷：前后条纹交替
    const n = 7, sw = w / n;
    for (let i = 0; i < n; i++) {
      const m = i % 2 ? matB : 'awningA';
      const gg = new THREE.BoxGeometry(sw, 0.035, depth * 1.08);
      gg.rotateX(-0.42);
      const lx = -w / 2 + sw * (i + 0.5), ly = -Math.sin(0.42) * depth * 0.5 + 0.1;
      gg.translate(lx, ly, depth * 0.5 * Math.cos(0.42));
      gg.rotateY(ry);
      gg.translate(x, y, z);
      pushBucket(m, ni(gg));
    }
    // 支柱
    const dx1 = Math.cos(ry), dz1 = -Math.sin(ry);
    for (const s of [-1, 1]) {
      box('metalDark', 0.07, y, 0.07, x + dx1 * s * (w / 2 - 0.1) + Math.sin(ry) * depth * 0.92, 0, z + dz1 * s * (w / 2 - 0.1) + Math.cos(ry) * depth * 0.92, 0, { solid: true });
    }
  }

  // 木箱堆
  function crateStack(x, z, n = 3, s = 1.0, y = 0) {
    let cy = y;
    for (let i = 0; i < n; i++) {
      const sz = s * rr(0.75, 1.05);
      box(i % 2 ? 'wood' : 'pbrick', sz, sz, sz, x + rr(-0.5, 0.5), cy, z + rr(-0.5, 0.5), rr(0, Math.PI * 0.5), { solid: true, tile: 1.2 });
      cy += sz; if (i === 1) break;
    }
  }

  // 电线杆 + 下垂电缆
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1c1a18, transparent: true, opacity: 0.85 });
  const wireGeos = [];
  function powerPole(x, z, h = 7.5, withLamp = false) {
    cyl('wood', 0.13, 0.18, h, x, 0, z, 7, { solid: true });
    box('wood', 2.2, 0.13, 0.13, x, h - 0.7, z, 0, { solid: false });
    box('wood', 1.5, 0.11, 0.11, x, h - 1.5, z, 0, { solid: false });
    for (const dx of [-0.95, 0, 0.95]) cyl('glass', 0.06, 0.08, 0.2, x + dx, h - 0.58, z, 6);
    if (withLamp) {
      box('metalDark', 1.1, 0.08, 0.08, x + 0.55, h - 2.3, z, 0, { solid: false });
      box('emissive', 0.55, 0.12, 0.26, x + 1.05, h - 2.42, z, 0, { solid: false });
      lamps.push([x + 1.05, h - 2.5, z]);
    }
    return { x, z, h };
  }
  function wire(a, b, sag = 1.2, dxa = 0, dxb = 0) {
    const p0 = new THREE.Vector3(a.x + dxa, a.h - 0.58, a.z), p1 = new THREE.Vector3(b.x + dxb, b.h - 0.58, b.z);
    const mid = p0.clone().lerp(p1, 0.5); mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    wireGeos.push(curve.getPoints(14));
  }
  function cableBetween(ax, ay, az, bx, by, bz, sag = 0.8) {
    const p0 = new THREE.Vector3(ax, ay, az), p1 = new THREE.Vector3(bx, by, bz);
    const mid = p0.clone().lerp(p1, 0.5); mid.y -= sag;
    wireGeos.push(new THREE.QuadraticBezierCurve3(p0, mid, p1).getPoints(10));
  }

  // 迷彩/织物 挂布
  function hangingCloth(x, y, z, w, h, matKey = 'cloth1', ry = 0) {
    // 略微波浪的平面
    const g = new THREE.PlaneGeometry(w, h, 6, 4);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const px = pos.getX(i); pos.setZ(i, Math.sin(px * 2.3) * 0.06); }
    g.computeVertexNormals();
    g.rotateY(ry); g.translate(x, y - h / 2, z);
    pushBucket(matKey, ni(g));
  }

  // 文字贴花（canvas）
  const decalMats = {};
  function decalTexture(text, o = {}) {
    const key = text + '|' + JSON.stringify(o);
    if (decalMats[key]) return decalMats[key];
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    const fontFamily = '"Arial Black", "PingFang SC", "Microsoft YaHei", Impact, sans-serif';
    const makeFont = (px) => `${o.weight || 900} ${px}px ${fontFamily}`;
    let fsize = o.size || 86;
    g.font = makeFont(fsize);
    // BUILD 66 1.6：门头/墙面文字自动量宽缩放，左右各留 22px 安全边距，避免首尾被画布裁切（如“TIDE · 03 号仓”）
    const tw = g.measureText(text).width;
    const maxW = 512 - 44;
    if (tw > maxW) { fsize = Math.max(14, Math.floor(fsize * maxW / tw)); g.font = makeFont(fsize); decalAutoFitted++; }
    decalLastText = text + '|' + fsize + '|' + Math.round(g.measureText(text).width);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = o.color || '#e8e2d2';
    g.fillText(text, 256, 66);
    // 做旧
    const img = g.getImageData(0, 0, 512, 128), d = img.data;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 0 && Math.random() < (o.wear ?? 0.34)) { d[i + 3] = Math.random() * 90; } }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, metalness: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, envMapIntensity: 0.25 });
    decalMats[key] = mat; return mat;
  }
  function decalPlane(text, w, h, x, y, z, ry = 0, o = {}) {
    const mat = decalTexture(text, o);
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateY(ry); g.translate(x, y, z);
    const key = mat.uuid;
    if (!decalBuckets.has(key)) decalBuckets.set(key, { mat, geos: [] });
    decalBuckets.get(key).geos.push(ni(g));
  }

  // 地面平铺（大平面 + 分区地坪）
  // 基础沙地：巨大平面延伸到地平线
  {
    const g = new THREE.PlaneGeometry(1400, 1400);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 140, uv.getY(i) * 140);
    g.rotateX(-Math.PI / 2); g.translate(0, -0.06, 0);
    pushBucket('ground', ni(g));
  }

  // 天空穹顶（BUILD 52：无接缝立体云层 —— 平面投影 fbm 体积云，去掉 atan 经线缝与天顶放射条纹）
  let skyMat = null, skyDome = null, skyTexMat = null;
  const SUN_DIR0 = new THREE.Vector3(0.60, 0.20, 0.38).normalize();
  {
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: {
        sunDir: { value: SUN_DIR0.clone() }, cHorizon: { value: new THREE.Color(0x8fa2b1) }, cMid: { value: new THREE.Color(0x667b8c) }, cTop: { value: new THREE.Color(0x223446) },
        uCine: { value: 0 }, uTime: { value: 0 },
      },
      vertexShader: `precision highp float; varying vec3 vDir; void main(){ vDir = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_Position.z = gl_Position.w * 0.99999; }`,
      fragmentShader: `precision highp float; varying vec3 vDir; uniform vec3 sunDir, cHorizon, cMid, cTop; uniform float uCine, uTime;
        float hash21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.52); return fract(p.x * p.y); }
        float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          float a = hash21(i), b = hash21(i+vec2(1.0,0.0)), c = hash21(i+vec2(0.0,1.0)), d = hash21(i+vec2(1.0,1.0));
          return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
        float fbm3(vec2 p){ float v = 0.0, a = 0.54; for(int i=0;i<3;i++){ v += a*vnoise(p); p = p*2.02 + vec2(13.1, 7.7); a *= 0.5; } return v; }
        float fbm4(vec2 p){ float v = 0.0, a = 0.52; for(int i=0;i<4;i++){ v += a*vnoise(p); p = p*2.03 + vec2(17.3, 9.1); a *= 0.5; } return v; }
        float fbm5(vec2 p){ float v = 0.0, a = 0.52; for(int i=0;i<5;i++){ v += a*vnoise(p); p = p*2.04 + vec2(9.7, 15.3); a *= 0.5; } return v; }

        // 廉价档（均衡/低）：3+2+2 八度，仍然有体积明暗与云缘透光
        vec3 skyCheap(vec3 col, vec2 q, vec3 d, float h, float sd, vec2 sdir, float hfade){
          vec2 pw = q + vec2(uTime * 0.010, uTime * 0.004);
          vec2 w = vec2(fbm3(pw * 0.50 + vec2(1.7, 9.2)), fbm3(pw * 0.50 + vec2(8.3, 2.8)));
          vec2 qw = pw + (w - 0.5) * 1.35;
          float n1 = fbm3(qw * 0.56 + vec2(3.1, 7.7));
          float n2 = fbm3(qw * 2.05 + vec2(11.0, 4.0) + n1 * 0.85);
          float field = clamp((n1 * 0.70 + n2 * 0.34 - 0.5) * 1.55 + 0.52, 0.0, 1.0);
          float covLo = 0.34, covHi = 0.64;
          float dens = smoothstep(covLo, covHi, field);
          float nl = fbm3((qw + sdir * 0.40) * 0.56 + vec2(3.1, 7.7));
          float lit = clamp(0.56 + (n1 - nl) * 2.8 + (field - covLo) * 0.4, 0.0, 1.0);
          float thick = smoothstep(covLo + 0.08, covLo + 0.38, field);
          vec3 cShadow = mix(vec3(0.085, 0.115, 0.16), vec3(0.19, 0.24, 0.31), n1);
          vec3 cLit = mix(vec3(0.30, 0.35, 0.42), vec3(0.54, 0.53, 0.50), pow(sd, 2.0) * 0.50 + (1.0 - smoothstep(0.1, 0.65, h)) * 0.14);
          vec3 ccol = mix(cLit * (0.82 + 0.44 * (n2 - 0.5) + 0.22 * (n1 - 0.5)), cShadow, thick * (1.0 - lit * 0.52) * 0.90);
          float edge = smoothstep(covLo - 0.06, covLo + 0.02, field) * (1.0 - smoothstep(covLo + 0.04, covLo + 0.14, field));
          ccol += vec3(1.0, 0.80, 0.58) * edge * (pow(sd, 4.0) * 0.45 + 0.035);
          col = mix(col, ccol, dens * hfade * 0.92);
          return col;
        }
        // 高/电影档：双尺度域扭曲 + 五层 fbm + 朝日光向自阴影 + 云隙银边 + 卷云
        vec3 skyFull(vec3 col, vec2 q, vec3 d, float h, float sd, vec2 sdir, float hfade){
          vec2 pw = q + vec2(uTime * 0.012, uTime * 0.005);
          vec2 w = vec2(fbm4(pw * 0.42 + vec2(1.7, 9.2)), fbm4(pw * 0.42 + vec2(8.3, 2.8)));
          vec2 qw = pw + (w - 0.5) * 1.70;
          // 大尺度云团
          float n1 = fbm5(qw * 0.47 + vec2(3.1, 7.7));
          // 中尺度翻卷细节（受大尺度云团扭曲）
          float n2 = fbm4(qw * 1.78 + vec2(11.0, 4.0) + n1 * 1.05);
          // 细尺度破边
          float n3 = fbm3(qw * 4.7 + vec2(21.0, 2.0) + n2 * 0.7);
          float field = clamp((n1 * 0.60 + n2 * 0.29 + n3 * 0.15 - 0.5) * 1.72 + 0.51, 0.0, 1.0);
          float covLo = mix(0.30, 0.20, uCine), covHi = covLo + 0.16;
          float dens = smoothstep(covLo, covHi, field);
          // 向太阳方向偏移采样密度：得到真实的受光面 / 背光暗部
          float nl1 = fbm5((qw + sdir * 0.42) * 0.47 + vec2(3.1, 7.7));
          float nl2 = fbm4(qw * 1.78 + vec2(11.0, 4.0) + nl1 * 1.05);
          float fieldL = clamp((nl1 * 0.60 + nl2 * 0.29 + n3 * 0.15 - 0.5) * 1.72 + 0.51, 0.0, 1.0);
          float lit = clamp(0.62 + (field - fieldL) * 3.8 + (field - covLo) * 0.42, 0.0, 1.0);
          float thick = smoothstep(covLo + 0.07, covLo + 0.40, field);
          float sunAmt = pow(sd, 2.2);
          vec3 cShadow = mix(vec3(0.085, 0.115, 0.16), vec3(0.19, 0.24, 0.31), n1);
          vec3 cLit = mix(vec3(0.38, 0.43, 0.50), vec3(0.70, 0.65, 0.57), sunAmt * 0.52 + (1.0 - smoothstep(0.08, 0.60, h)) * 0.16);
          // 云体内部明暗：薄处透亮、厚处翻转成暗蓝灰，并用细层做翻卷暗纹
          float body = 0.90 + 0.28 * n2 + 0.10 * n3;
          float roll = clamp((n2 - n1) * 1.8 + 0.5, 0.0, 1.0);
          vec3 ccol = mix(cLit * body, cShadow, clamp(thick * (1.0 - lit * 0.62) * 0.88 + (1.0 - roll) * thick * 0.16, 0.0, 1.0));
          // 云隙银边（云边界朝太阳一侧被照亮）
          float edge = smoothstep(covLo - 0.055, covLo + 0.02, field) * (1.0 - smoothstep(covLo + 0.03, covLo + 0.115, field));
          ccol += vec3(1.0, 0.80, 0.58) * edge * (pow(sd, 4.0) * 0.82 + 0.055 + (1.0 - smoothstep(0.05, 0.40, h)) * 0.10) * hfade;
          // 高空卷云薄纱
          float hi = fbm4(qw * 1.35 + vec2(-3.4, 12.0) + w * 0.6);
          float cir = smoothstep(0.52, 0.80, hi) * smoothstep(0.12, 0.42, h) * (1.0 - dens * 0.6);
          ccol = mix(ccol, vec3(0.64, 0.68, 0.72), cir * 0.38);
          col = mix(col, ccol, clamp(dens * hfade * 0.97 + cir * hfade * 0.16, 0.0, 0.985));
          return col;
        }
        void main(){
          vec3 d = normalize(vDir); float h = d.y;
          vec3 sd3 = normalize(sunDir);
          float sd = max(dot(d, sd3), 0.0);
          float up = clamp(h, 0.0, 1.0);
          float t1 = smoothstep(-0.01, 0.16, up);
          float t2 = smoothstep(0.04, 0.72, up);
          vec3 col = mix(cHorizon, cMid, t1); col = mix(col, cTop, t2);
          // 太阳附近的暖色大气散射 + 克制的太阳圆盘
          col += vec3(1.0, 0.73, 0.46) * pow(sd, 5.0) * (1.0 - smoothstep(0.0, 0.50, up)) * 0.15;
          col += vec3(1.0, 0.83, 0.62) * pow(sd, 30.0) * 0.11;
          col += vec3(1.0, 0.88, 0.70) * (pow(sd, 3200.0) * 0.42 + pow(sd, 260.0) * 0.055);
          if (h > 0.004) {
            // 平面投影云层：天顶处 q=0 连续可导，没有 atan 经线缝、没有天顶极点放射条纹
            float qh = max(h, 0.025);
            vec2 q = d.xz / (qh + 0.20) * 1.05;
            vec2 sdir = normalize(sd3.xz + vec2(0.0001, 0.0002));
            float hfade = smoothstep(0.010, 0.12, h);
            if (uCine > 0.25) col = skyFull(col, q, d, h, sd, sdir, hfade);
            else col = skyCheap(col, q, d, h, sd, sdir, hfade);
          }
          // 地平线雨雾：从下方到天空完全连续过渡，不留球面边界
          float veil = 1.0 - smoothstep(-0.02, 0.11, h);
          vec3 haze = mix(cHorizon, vec3(0.58, 0.64, 0.68), 0.35) * 0.92;
          col = mix(col, haze, veil * 0.72);
          col = mix(col, cHorizon * 0.72, smoothstep(0.02, -0.22, h));
          // 柔性封顶，避免天空裸输出触发泛光过曝
          col = col / (1.0 + max(col - 0.56, vec3(0.0)) * 1.25);
          col = min(col, vec3(0.78, 0.77, 0.75));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    // BUILD 63 P0：移动端/低中画质预烘焙无接缝冷钢蓝灰阴雨云层穹顶（等距柱状投影，彻底规避移动端 mediump 云噪声碎裂）
    skyTexMat = new THREE.MeshBasicMaterial({ map: skyOvercastTex, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: true });
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), skyMat);
    skyDome.renderOrder = -10; skyDome.frustumCulled = false; skyDome.matrixAutoUpdate = true; scene.add(skyDome);
    scene.background = new THREE.Color(0x8d8e8a);
  }

  // 远景山脉：三层起伏山脊环
  {
    const mMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, flatShading: true, envMapIntensity: 0.12, vertexColors: true });
    function ridgeRing(radius, hMax, hMin, topColor, botColor, seed, steps = 180) {
      const pos = [], col = []; const tc = new THREE.Color(topColor), bc = new THREE.Color(botColor);
      const hAt = (a) => {
        let v = 0.45 + 0.26 * Math.sin(a * 3 + seed) + 0.2 * Math.sin(a * 7.3 + seed * 2.1) + 0.14 * Math.sin(a * 13.7 + seed * 0.7) + 0.08 * Math.sin(a * 29 + seed * 3.3) + 0.05 * Math.sin(a * 53 + seed * 1.9);
        v = Math.max(0.06, Math.min(1.25, v));
        const rj = 1 + 0.07 * Math.sin(a * 2 + seed) + 0.035 * Math.sin(a * 5.3 + seed * 2);
        return { h: hMin + (hMax - hMin) * v, r: radius * rj };
      };
      const pushV = (a, rr, y, c1, c2, t) => { // t: 0 底 1 顶
        pos.push(Math.sin(a) * rr, y, Math.cos(a) * rr);
        const cc = c1.clone().lerp(c2, t); col.push(cc.r, cc.g, cc.b);
      };
      for (let i = 0; i < steps; i++) {
        const a0 = (i / steps) * Math.PI * 2, a1 = ((i + 1) / steps) * Math.PI * 2;
        const p0 = hAt(a0), p1 = hAt(a1);
        const tiers = 4;
        for (let k = 0; k < tiers; k++) {
          const t0 = k / tiers, t1 = (k + 1) / tiers;
          const r00 = p0.r * (1 - 0.24 * t0), r01 = p0.r * (1 - 0.24 * t1), r10 = p1.r * (1 - 0.24 * t0), r11 = p1.r * (1 - 0.24 * t1);
          const y00 = -6 + (p0.h + 6) * t0, y01 = -6 + (p0.h + 6) * t1, y10 = -6 + (p1.h + 6) * t0, y11 = -6 + (p1.h + 6) * t1;
          const sh0 = 0.86 + 0.14 * Math.sin(a0 * 9 + k), sh1 = 0.86 + 0.14 * Math.sin(a1 * 9 + k);
          const c00 = bc.clone().lerp(tc, t0 * sh0), c01 = bc.clone().lerp(tc, t1 * sh0), c10 = bc.clone().lerp(tc, t0 * sh1), c11 = bc.clone().lerp(tc, t1 * sh1);
          // 两个三角形
          pushV(a0, r00, y00, c00, c00, 0); pushV(a1, r10, y10, c10, c10, 0); pushV(a1, r11, y11, c11, c11, 0);
          pushV(a0, r00, y00, c00, c00, 0); pushV(a1, r11, y11, c11, c11, 0); pushV(a0, r01, y01, c01, c01, 0);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mMat); mesh.frustumCulled = false; scene.add(mesh);
    }
    ridgeRing(420, 78, 26, 0x8d7f6c, 0x7c6f5d, 1.3, 260);
    ridgeRing(600, 150, 50, 0x8a7f72, 0x81766a, 4.1, 240);
    ridgeRing(820, 250, 90, 0x8b8580, 0x837d78, 7.7, 220);
  }

  // ============================================================
  //  路面 / 广场 / 码头地坪
  // ============================================================
  function slab(mat, x0, x1, z0, z1, y = 0.01, tile = 4) {
    const w = x1 - x0, d = z1 - z0;
    const g = new THREE.BoxGeometry(w, 0.06, d);
    uvBox(g, w, 0.06, d, tile || TEXDEF[mat].tile);
    g.translate((x0 + x1) / 2, y - 0.03 + 0.03, (z0 + z1) / 2);
    pushBucket(mat, ni(g));
  }
  // 主权大道（南北）
  slab('asphalt', -8.5, 8.5, -104, 104, 0.015, 3.0);
  // 港口路（东西，穿过断桥下方）—— BUILD 48：在主干道两侧断开，消除两条柏油面 5mm 高差重叠导致的闪面
  slab('asphalt', -104, -8.5, -21.5, -10.5, 0.02, 3.0);
  slab('asphalt', 8.5, 104, -21.5, -10.5, 0.02, 3.0);
  // 老城广场
  slab('cobble', -79, -33, 36, 70, 0.03, 2.8);
  // 港区地坪
  slab('concfloor', 9.5, 104, -104, -24, 0.02, 2.6);
  // 西港仓库区地坪
  slab('concfloor', -104, -9.5, -104, -26, 0.02, 2.6);
  // 老城其余地面：BUILD 61 改为深灰湿润柏油/水泥混合（原干裂沙地贴图已彻底移除）
  slab('asphalt', -104, -9.5, -24, 104, 0.012, 2.9);
  // BUILD 48：主干道两侧 1m 肩带（原本柏油与沙地间露出低 10cm 的基础地面，路缘草丛看似悬空）
  slab('asphalt', -9.6, -8.5, -24, 104, 0.012, 2.6);
  slab('asphalt', 8.5, 9.6, -24, 104, 0.012, 2.6);

  // 道路标线
  for (let z = -100; z < 104; z += 6) { if (z > -24 && z < -8) continue; if (z > 70) continue; /* BUILD 61：检查站建筑段裁掉穿墙白线 */ const segK = 0.5 + 0.5 * Math.sin(z * 1.37 + 2.1); box('paintW', 0.18, 0.012, 2.4 * (0.55 + 0.45 * segK), 0, 0.045, z, 0, { solid: false, uv: false }); }
  for (let x = -100; x < 104; x += 6) { if (x > -10 && x < 10) continue; if ([16, 32, 46, 66, 80, 92].some(px => Math.abs(x - px) < 2.4)) continue; box('paintW', 2.4, 0.012, 0.16, x, 0.05, -16, 0, { solid: false, uv: false }); }
  // 港区停车/堆场黄线（BUILD 63：截断原穿入集装箱堆场与桥墩的长线，改为疏散区短停靠线，不穿任何墙体/箱体）
  for (let x = 36; x <= 56; x += 5) box('paintY', 0.10, 0.014, 2.8, x, 0.05, -20.6, 0, { solid: false, uv: false });

  // 沙堆/沙浪（打破柏油边缘）
  function sandPatch(x, z, w, d, ry = 0, y = 0.055) {
    // 羽化边缘的沙地贴花：不再用硬边矩形，让沙土自然渗入柏油/石板/混凝土
    const g = new THREE.PlaneGeometry(w, d, 4, 4);
    const pa = g.attributes.position;
    let sd2 = (x * 131 + z * 977) | 0; const rx = () => { sd2 = (sd2 * 1664525 + 1013904223) | 0; return (sd2 >>> 0) / 4294967296; };
    for (let i = 0; i < pa.count; i++) {
      const ix = Math.round(pa.getX(i) / (w / 4)), iy = Math.round(pa.getY(i) / (d / 4));
      if (Math.abs(ix) > 1 || Math.abs(iy) > 1) { pa.setX(i, pa.getX(i) * (0.90 + rx() * 0.15)); pa.setY(i, pa.getY(i) * (0.90 + rx() * 0.15)); }
    }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 2.8), uv.getY(i) * (d / 2.8));
    g.rotateX(-Math.PI / 2); if (ry) g.rotateY(ry); g.translate(x, y, z);
    pushBucket('sandPatch', ni(g));
    mapRects.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, kind: 'wetAsphalt' });
  }
  sandPatch(-9.5, 78, 12, 34, 0.15); sandPatch(10, 16, 10, 26, -0.1); sandPatch(-2, -62, 9, 22, 0.05);
  sandPatch(-56, 24, 28, 9, 0.05); sandPatch(34, -23, 14, 7, 0); sandPatch(-88, 22, 20, 24, 0.1); sandPatch(58, 72, 40, 30, 0.1, 0.04);
  sandPatch(-24, 88, 22, 24, 0.05);
  // 老城广场 / 主干道 / 港区地坪交界处的过渡沙带：打散直线拼缝
  sandPatch(-33.5, 53, 16, 46, 0.06, 0.04); sandPatch(-78.5, 52, 17, 42, -0.08, 0.04);
  sandPatch(-56, 35.5, 56, 14, 0.03, 0.045); sandPatch(-56, 70.5, 58, 15, -0.04, 0.045);
  sandPatch(-12, 58, 15, 56, 0.05, 0.035); sandPatch(-11.5, 92, 16, 34, -0.06, 0.035);
  sandPatch(11.5, 34, 15, 46, 0.05, 0.03); sandPatch(-11.5, -52, 14, 52, 0.05, 0.03);
  sandPatch(11.5, -72, 15, 54, -0.05, 0.03); sandPatch(-58, -25.5, 62, 12, 0.02, 0.03);
  sandPatch(56, -23.5, 44, 11, -0.02, 0.03);

  // ============================================================
  //  细节贴花（程序化贴图）：污渍 / 油渍 / 裂缝 / 井盖 / 警示带 / 导向箭头 / 积水 / 墙渍 / 海报 / 涂鸦
  // ============================================================
  const detailBuckets = new Map(); // mat -> { mat, ro, geos }
  let rippleTex = null, puddleMat = null, ssrMaskTex = null, outerSeaMat = null;
  let addPuddleFn = null, buildWaterMaskFn = null;
  // BUILD 55：水坑独立羽化图集（每坑一格），彻底取代统一圆形径向遮罩——水坑不再是椭圆圆片
  const PUD_CELL = 64, PUD_COLS = 32, PUD_ROWS = 32, PUD_ATLAS = PUD_CELL * PUD_COLS;
  let puddleAtlasTex = null;
  const puddleShapes = []; // BUILD 51：所有不规则水坑多边形（世界坐标判定 / 雨滴 / 子弹溅射共用）
  const lampRefPos = []; // BUILD 51：路灯世界坐标（供 SSR 水面暖色高光/涟漪闪点）
  const _pInPoly = (u, v, pts) => { let inside = false; const n = pts.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = pts[i * 2], zi = pts[i * 2 + 1], xj = pts[j * 2], zj = pts[j * 2 + 1]; if (((zi > v) !== (zj > v)) && (u < (xj - xi) * (v - zi) / (zj - zi) + xi)) inside = !inside; } return inside; };
  {
    let sd = 1337; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const mkTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const blot = (g, x, y, r, c0, c1) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    const texGrunge = mkTex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); for (let i = 0; i < 34; i++) blot(g, R() * 256, R() * 256, 18 + R() * 58, `rgba(42,33,24,${0.10 + R() * 0.15})`, 'rgba(42,33,24,0)'); for (let i = 0; i < 10; i++) blot(g, R() * 256, R() * 256, 8 + R() * 20, `rgba(18,14,10,${0.14 + R() * 0.18})`, 'rgba(18,14,10,0)'); });
    const texOil = mkTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      blot(g, 128, 128, 118, 'rgba(8,8,10,0.82)', 'rgba(8,8,10,0)');
      for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = 30 + R() * 70; blot(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 18 + R() * 34, 'rgba(6,6,8,0.7)', 'rgba(6,6,8,0)'); }
      g.globalCompositeOperation = 'source-atop'; const hi = g.createLinearGradient(60, 40, 190, 200); hi.addColorStop(0, 'rgba(90,110,140,0)'); hi.addColorStop(0.5, 'rgba(110,130,160,0.25)'); hi.addColorStop(1, 'rgba(90,110,140,0)'); g.fillStyle = hi; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
    });
    const texCrack = mkTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.strokeStyle = 'rgba(14,12,10,0.7)'; g.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        let x = R() * 256, y = 256, a = -Math.PI / 2 + (R() - 0.5) * 0.9; g.lineWidth = 2.2 + R() * 1.6; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 14; s++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 18; y += Math.sin(a) * 18; g.lineTo(x, y); if (R() < 0.3) { g.stroke(); g.lineWidth *= 0.7; g.moveTo(x, y); } }
        g.stroke();
      }
    });
    const texManhole = mkTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.fillStyle = 'rgba(10,9,8,0.5)'; g.beginPath(); g.arc(128, 128, 124, 0, 6.29); g.fill();
      g.fillStyle = '#33302c'; g.beginPath(); g.arc(128, 128, 112, 0, 6.29); g.fill();
      g.strokeStyle = '#15130f'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 112, 0, 6.29); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 86, 0, 6.29); g.stroke();
      g.lineWidth = 7; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(128 + i * 24, 46); g.lineTo(128 + i * 24, 210); g.stroke(); g.beginPath(); g.moveTo(46, 128 + i * 24); g.lineTo(210, 128 + i * 24); g.stroke(); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; blot(g, 128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98, 7, 'rgba(90,58,34,0.55)', 'rgba(90,58,34,0)'); }
    });
    const texHazard = mkTex(256, 64, (g) => {
      g.fillStyle = '#8a7a52'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#242220';
      for (let i = -2; i < 8; i++) { g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40 + 20, 0); g.lineTo(i * 40 + 52, 64); g.lineTo(i * 40 + 32, 64); g.closePath(); g.fill(); }
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + R() * 0.5})`; g.fillRect(R() * 256, R() * 64, 2 + R() * 7, 2 + R() * 4); } g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 42; i++) { g.fillStyle = `rgba(52,48,40,${0.10 + R() * 0.22})`; g.beginPath(); g.ellipse(R() * 256, R() * 64, 6 + R() * 26, 3 + R() * 10, R() * 3, 0, 6.283); g.fill(); }
    });
    const texArrow = mkTex(128, 256, (g) => {
      g.clearRect(0, 0, 128, 256); g.fillStyle = 'rgba(222,214,196,0.85)'; g.beginPath(); g.moveTo(64, 12); g.lineTo(112, 100); g.lineTo(80, 100); g.lineTo(80, 244); g.lineTo(48, 244); g.lineTo(48, 100); g.lineTo(16, 100); g.closePath(); g.fill();
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.55})`; g.fillRect(R() * 128, R() * 256, 2 + R() * 8, 2 + R() * 6); } g.globalCompositeOperation = 'source-over';
    });
    const texPuddle = mkTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = R() * 62; blot(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.86, 30 + R() * 44, 'rgba(255,255,255,0.36)', 'rgba(255,255,255,0)'); }
      blot(g, 128, 128, 98, 'rgba(255,255,255,0.30)', 'rgba(255,255,255,0)');
    });
    // BUILD 52：水面软边遮罩——中心饱满、边缘羽化 + 随机缺口，彻底消除硬切多边形水坑的“灰色纸片”感
    const texPuddleAlpha = (() => {
      const sz = 256, c = document.createElement('canvas'); c.width = c.height = sz; const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, sz, sz);
      const gr = g.createRadialGradient(sz / 2, sz / 2, sz * 0.05, sz / 2, sz / 2, sz * 0.5);
      gr.addColorStop(0.0, 'rgba(255,255,255,1)'); gr.addColorStop(0.56, 'rgba(255,255,255,1.0)');
      gr.addColorStop(0.74, 'rgba(255,255,255,0.92)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.74)');
      gr.addColorStop(0.94, 'rgba(255,255,255,0.36)'); gr.addColorStop(1.0, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 30; i++) { const a = R() * 6.283, rad = (0.34 + R() * 0.16) * sz; const x = sz / 2 + Math.cos(a) * rad, y = sz / 2 + Math.sin(a) * rad; blot(g, x, y, 8 + R() * 18, `rgba(0,0,0,${0.14 + R() * 0.22})`, 'rgba(0,0,0,0)'); }
      g.globalCompositeOperation = 'source-over';
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 2; t.needsUpdate = true; return t;
    })();
    const poster = (title, sub, bg, fg, ac) => mkTex(192, 256, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, 192, 256); g.strokeStyle = ac; g.lineWidth = 10; g.strokeRect(8, 8, 176, 240);
      g.fillStyle = fg; g.textAlign = 'center'; g.font = '900 46px "Arial Black", Impact, "Microsoft YaHei", sans-serif'; g.fillText(title, 96, 82);
      g.font = '700 19px "Arial Black", "Microsoft YaHei", sans-serif'; g.fillText(sub, 96, 118); g.fillStyle = ac; g.fillRect(28, 136, 136, 6);
      g.fillStyle = fg; for (let i = 0; i < 5; i++) g.fillRect(30, 156 + i * 15, 60 + R() * 72, 5);
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${0.22 + R() * 0.6})`; g.beginPath(); g.arc(R() * 192, R() * 256, 4 + R() * 14, 0, 6.29); g.fill(); }
      g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(30,24,18,0.20)'; g.fillRect(0, 0, 192, 256);
    });
    const graff = (text, color) => mkTex(512, 192, (g) => {
      g.clearRect(0, 0, 512, 192); g.save(); g.translate(256, 108); g.rotate(-0.05); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 124px "Arial Black", Impact, sans-serif';
      g.shadowColor = color; g.shadowBlur = 14; g.fillStyle = color; g.fillText(text, 0, 0); g.shadowBlur = 0;
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + R() * 0.55})`; g.fillRect((R() - 0.5) * 480, (R() - 0.5) * 150, 1 + R() * 4, 1 + R() * 4); }
      g.restore(); g.fillStyle = color; g.globalAlpha = 0.5; for (let i = 0; i < 9; i++) { const x = 60 + R() * 392; g.fillRect(x, 128 + R() * 20, 2 + R() * 3, 14 + R() * 42); } g.globalAlpha = 1;
    });
    const texDrip = mkTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      for (let i = 0; i < 46; i++) { const x = R() * 256, w = 3 + R() * 14, top = R() * 90, len = 90 + R() * 150; const gr = g.createLinearGradient(0, top, 0, top + len); gr.addColorStop(0, 'rgba(42,34,24,0)'); gr.addColorStop(0.35, `rgba(42,34,24,${0.16 + R() * 0.22})`); gr.addColorStop(1, 'rgba(30,26,18,0)'); g.fillStyle = gr; g.fillRect(x, top, w, len); }
      g.fillStyle = 'rgba(46,52,30,0.20)'; g.fillRect(0, 210, 256, 46);
      for (let i = 0; i < 30; i++) blot(g, R() * 256, 232 + R() * 20, 10 + R() * 24, 'rgba(38,44,26,0.28)', 'rgba(38,44,26,0)');
    });
    const texBio = mkTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.fillStyle = '#d3ab24'; g.beginPath(); g.arc(128, 118, 104, 0, 6.29); g.fill();
      g.strokeStyle = '#14130f'; g.lineWidth = 9; g.beginPath(); g.arc(128, 118, 104, 0, 6.29); g.stroke();
      g.strokeStyle = '#14130f'; g.lineWidth = 15; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.5708; g.beginPath(); g.arc(128 + Math.cos(a) * 36, 118 + Math.sin(a) * 36, 38, a - 1.12, a + 1.12); g.stroke(); }
      g.fillStyle = '#14130f'; g.beginPath(); g.arc(128, 118, 21, 0, 6.29); g.fill();
      g.font = '900 30px "Microsoft YaHei", "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText('生物危害', 128, 250);
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + R() * 0.5})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 7, 2 + R() * 5); } g.globalCompositeOperation = 'source-over';
    });
    const texQuar = mkTex(192, 256, (g) => {
      g.fillStyle = '#15191a'; g.fillRect(0, 0, 192, 256); g.fillStyle = '#d6b228'; g.fillRect(0, 0, 192, 54);
      g.fillStyle = '#14130f'; g.font = '900 38px "Microsoft YaHei", "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText('隔离区', 96, 41);
      g.fillStyle = '#ddd5bd'; g.font = '700 18px "Arial Black", sans-serif'; g.fillText('QUARANTINE · 07', 96, 84);
      g.strokeStyle = '#e06a2a'; g.lineWidth = 10; for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.5708; g.beginPath(); g.arc(96 + Math.cos(a) * 27, 140 + Math.sin(a) * 27, 27, a - 1.1, a + 1.1); g.stroke(); }
      g.fillStyle = '#e06a2a'; g.beginPath(); g.arc(96, 140, 11, 0, 6.29); g.fill();
      g.fillStyle = '#ddd5bd'; g.font = '700 15px "Microsoft YaHei", sans-serif'; g.fillText('感染者活动区 · 禁止通行', 96, 196);
      g.fillStyle = '#d6b228'; g.fillRect(20, 214, 152, 7); g.fillStyle = '#ddd5bd'; g.font = '700 13px sans-serif'; g.fillText('RUSTTIDE // ASH-04', 96, 238);
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.6})`; g.beginPath(); g.arc(R() * 192, R() * 256, 4 + R() * 14, 0, 6.29); g.fill(); } g.globalCompositeOperation = 'source-over';
    });
    const toxicSeeds = []; { let sd = 9137; for (let i = 0; i < 48; i++) { sd = (sd * 1664525 + 1013904223) >>> 0; toxicSeeds.push(sd / 4294967296); } }
    const texToxic = mkTex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const a = toxicSeeds[i] * 6.28, d = toxicSeeds[i + 6] * 66; blot(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.85, 24 + toxicSeeds[i + 12] * 36, 'rgba(120,210,60,0.34)', 'rgba(120,210,60,0)'); } for (let i = 0; i < 10; i++) blot(g, 128 + (toxicSeeds[i + 20] - 0.5) * 120, 128 + (toxicSeeds[i + 26] - 0.5) * 120, 5 + toxicSeeds[i + 30] * 10, 'rgba(210,255,110,0.30)', 'rgba(210,255,110,0)'); });
    // 毒液贴花专用 alpha 遮罩（只用形状覆盖，彻底避免整块矩形底色发绿）
    const texToxicAlpha = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const a = toxicSeeds[i] * 6.28, d = toxicSeeds[i + 6] * 66; blot(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.85, 24 + toxicSeeds[i + 12] * 36, 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)'); } for (let i = 0; i < 10; i++) blot(x, 128 + (toxicSeeds[i + 20] - 0.5) * 120, 128 + (toxicSeeds[i + 26] - 0.5) * 120, 5 + toxicSeeds[i + 30] * 10, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'); const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; return t; })();
    // BUILD 47：雨滴涟漪法线（给积水/湿地面一层流动反射扰动）
    const texRipple = (() => {
      const sz = 128, c = document.createElement('canvas'); c.width = c.height = sz; const g = c.getContext('2d');
      const img = g.createImageData(sz, sz), hgt = new Float32Array(sz * sz);
      let sd2 = 5521; const R = () => { sd2 = (sd2 * 1664525 + 1013904223) >>> 0; return sd2 / 4294967296; };
      const drops = []; for (let i = 0; i < 26; i++) drops.push([R() * sz, R() * sz, 0.4 + R() * 0.8]);
      for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
        let h = 0;
        for (const [dx, dy, f] of drops) {
          let ddx = Math.abs(x - dx), ddy = Math.abs(y - dy); ddx = Math.min(ddx, sz - ddx); ddy = Math.min(ddy, sz - ddy);
          const d = Math.sqrt(ddx * ddx + ddy * ddy);
          h += Math.sin(d * 0.55 - 1.1) * Math.exp(-d * 0.095) * f;
        }
        h += 0.12 * Math.sin(x * 0.21 + y * 0.13) + 0.08 * Math.sin(x * 0.11 - y * 0.27);
        hgt[y * sz + x] = h;
      }
      const at = (x, y) => hgt[((y + sz) % sz) * sz + ((x + sz) % sz)];
      for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * 1.8, dy = (at(x, y + 1) - at(x, y - 1)) * 1.8;
        const len = Math.sqrt(dx * dx + dy * dy + 1), i = (y * sz + x) * 4;
        img.data[i] = (-dx / len * 0.5 + 0.5) * 255; img.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.2, 2.2); t.anisotropy = 4; return t;
    })();
    rippleTex = texRipple;
    const defs = {
      grunge: { tex: texGrunge, rough: 0.96, metal: 0.0, env: 0.22 },
      bio: { tex: texBio, rough: 0.9, metal: 0.0, env: 0.2 },
      quar: { tex: texQuar, rough: 0.9, metal: 0.0, env: 0.2 },
      toxic: { tex: texToxic, rough: 0.32, metal: 0.25, env: 0.95, color: 0xa8ff6a },
      post4: { tex: poster('锈潮', 'RUSTTIDE', '#1a1e1e', '#dfd8c2', '#c9df32'), rough: 0.92, metal: 0.0, env: 0.2 },
      post5: { tex: poster('防疫', '感染区 禁止通行', '#1a1816', '#e8dcc0', '#d8682a'), rough: 0.92, metal: 0.0, env: 0.2 },
      tag4: { tex: graff('RUSTTIDE', '#cfe23a'), rough: 0.9, metal: 0.0, env: 0.15 },
      oil: { tex: texOil, rough: 0.82, metal: 0.08, env: 0.16 }, // BUILD 55：旧油渍改成暗哑油泥斑，不再像一块高反光椭圆水坑
      crack: { tex: texCrack, rough: 0.95, metal: 0.0, env: 0.2 },
      manhole: { tex: texManhole, rough: 0.52, metal: 0.72, env: 0.75 },
      hazard: { tex: texHazard, rough: 0.52, metal: 0.04, env: 0.44 }, // BUILD 63 P1：湿润黄黑警戒线，反射/积水面自然覆盖
      arrow: { tex: texArrow, rough: 0.88, metal: 0.0, env: 0.22 },
      puddle: { tex: texPuddle, rough: 0.24, metal: 0.28, env: 0.42, color: 0x59666a },
      drip: { tex: texDrip, rough: 0.95, metal: 0.0, env: 0.15 },
      post1: { tex: poster('锈潮', 'TIDE 港务招聘', '#d6ccb0', '#2b2620', '#9c3626'), rough: 0.92, metal: 0.0, env: 0.2 },
      post2: { tex: poster('通缉', 'WANTED · 悬赏', '#c9b88f', '#241d18', '#7a2318'), rough: 0.92, metal: 0.0, env: 0.2 },
      post3: { tex: poster('修理', 'REPAIR 24H', '#d9c25a', '#1d1a16', '#26221c'), rough: 0.92, metal: 0.0, env: 0.2 },
      tag1: { tex: graff('ASH', '#c8402e'), rough: 0.9, metal: 0.0, env: 0.15 },
      tag2: { tex: graff('NO GODS', '#d8d2c2'), rough: 0.9, metal: 0.0, env: 0.15 },
      tag3: { tex: graff('TIDE', '#3fb9d6'), rough: 0.9, metal: 0.0, env: 0.15 },
    };
    const dm = {};
    for (const [k, d] of Object.entries(defs)) {
      const p = { map: d.tex, transparent: true, roughness: d.rough, metalness: d.metal, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: d.env };
      if (d.color) p.color = new THREE.Color(d.color);
      if (k === 'hazard') { p.opacity = 0.66; p.color = new THREE.Color(0x9aa0a0); } // BUILD 63 P1：压低饱和度/亮度并透出湿沥青与积水反射，消除斜贴纸硬切边
      if (k === 'toxic') { dm[k] = new THREE.MeshStandardMaterial({ map: null, alphaMap: texToxicAlpha, color: 0x232821, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.30, metalness: 0.08, envMapIntensity: 0.78, transparent: true, opacity: 0.30, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); continue; } // BUILD 65 1.6：去掉荧光绿毒液，降为低对比暗橄榄灰油污湿膜
      if (k === 'puddle') {
        // BUILD 55：真实积水——深蓝黑水体 + 每坑独立羽化遮罩（buildWaterMaskFn 时写入图集）+ 单层浸湿外晕；镜面反射由 SSR + 逐滴涟漪演算
        const pm = new THREE.MeshStandardMaterial({ color: 0x0b141a, roughness: 0.46, metalness: 0.0, envMapIntensity: 0.22, transparent: true, opacity: 0.80, alphaMap: null, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
        pm.userData.detailOrder = 3; pm.userData.skipOverlay = true; dm[k] = pm;
        // 外圈浸湿沥青晕（跟随真实不规则岸线羽化，把水面渐进融入路面）
        const we = new THREE.MeshStandardMaterial({ color: 0x070d12, roughness: 0.38, metalness: 0.0, envMapIntensity: 0.26, transparent: true, opacity: 0.40, alphaMap: null, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        we.userData.detailOrder = 2; we.userData.skipOverlay = true; dm.wetEdge = we; continue;
      }
      dm[k] = new THREE.MeshStandardMaterial(p);
    }
    puddleMat = dm.puddle;
    const ssrMarks = []; // BUILD 49：记录所有积水/金属井盖/油渍位置，生成仅这些区域生效的 SSR 遮罩
    const detail = (k, w, h, x, y, z, rx = 0, ry = 0) => {
      const g = new THREE.PlaneGeometry(w, h); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z);
      const mat = dm[k]; if (!detailBuckets.has(mat)) detailBuckets.set(mat, { mat, ro: mat.userData.detailOrder || 1, geos: [] });
      detailBuckets.get(mat).geos.push(g.toNonIndexed());
    };
    // BUILD 55：水坑多边形（真实湖泊状轮廓 + 每坑独立图集 UV；同时驱动网格 / SSR 遮罩 / 雨滴与子弹判定）
    const _buildPoly = (x, y, z, c, s, w, d, pts, scale, uvK, atlasIdx) => {
      const n = pts.length / 2, pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), uv = new Float32Array(n * 6);
      const W = (u, v) => [x + (u * c - v * s) * scale, z + (u * s + v * c) * scale];
      const col = atlasIdx % PUD_COLS, row = Math.floor(atlasIdx / PUD_COLS);
      const U = (pu) => (col + 0.5 + (pu / w) * uvK) / PUD_COLS;
      const V = (pv) => 1.0 - (row + 0.5 + (pv / d) * uvK) / PUD_ROWS;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n; const [x0, z0] = W(pts[i * 2], pts[i * 2 + 1]); const [x1, z1] = W(pts[j * 2], pts[j * 2 + 1]);
        pos.set([x, y, z, x1, y, z1, x0, y, z0], i * 9);
        nor.set([0, 1, 0, 0, 1, 0, 0, 1, 0], i * 9);
        uv.set([U(0), V(0), U(pts[j * 2]), V(pts[j * 2 + 1]), U(pts[i * 2]), V(pts[i * 2 + 1])], i * 6);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      return g;
    };
    let _pudSeed = 42197;
    const _prnd = () => { _pudSeed = (_pudSeed * 1664525 + 1013904223) >>> 0; return _pudSeed / 4294967296; };
    const addPuddle = (w, d, x, z, y, rot = 0) => {
      const n = 56;
      // 多叶融合轮廓：沿水坑长轴叠 2~4 个偏移椭圆水袋 + 中央连接体，得到有腰身/分叉/半岛的真实水洼，而不是光滑椭圆
      const aspect = d / Math.max(0.25, w);
      const lobes = [[( _prnd() - 0.5) * w * 0.05, (_prnd() - 0.5) * d * 0.05, w * (0.27 + _prnd() * 0.10), d * (0.17 + _prnd() * 0.07)]];
      const lobeN = aspect > 2.15 ? 3 + (_prnd() < 0.5 ? 1 : 0) : 2 + (_prnd() < 0.55 ? 1 : 0);
      const cyMax = aspect > 2.0 ? 0.235 : 0.165;
      for (let j = 0; j < lobeN; j++) {
        const t = lobeN <= 1 ? 0 : (j / (lobeN - 1) - 0.5) * 2;
        const cy = t * d * cyMax * (0.78 + _prnd() * 0.22);
        const cx = (_prnd() - 0.5) * w * 0.16 + Math.sin(t * 2.4 + aspect * 1.3 + rot * 0.7) * w * 0.075 * (aspect > 2 ? 1 : 0.55);
        const endK = 1 - Math.abs(t) * 0.24;
        const rx = Math.max(w * 0.10, w * (0.24 + _prnd() * 0.13) * endK);
        const ry = Math.max(d * 0.08, d * (aspect > 2.0 ? (0.135 + _prnd() * 0.07) : (0.185 + _prnd() * 0.075)) * endK);
        lobes.push([cx, cy, rx, ry]);
      }
      const ph1 = _prnd() * 6.283, ph2 = _prnd() * 6.283, ph3 = _prnd() * 6.283;
      // 随机凹湾（干岸/路缘咬进水里）与细长水舌（水面顺车辙/裂缝延伸）
      const bites = []; const bn = 1 + ((_prnd() * 2) | 0);
      for (let j = 0; j < bn; j++) bites.push([_prnd() * 6.283, 0.15 + _prnd() * 0.15, 0.17 + _prnd() * 0.15]);
      const fingers = []; const fn = 1 + (_prnd() < 0.55 ? 1 : 0);
      for (let j = 0; j < fn; j++) fingers.push([_prnd() * 6.283, 0.06 + _prnd() * 0.09, 0.10 + _prnd() * 0.11]);
      const pts = new Float32Array(n * 2);
      let maxU = 0, maxV = 0;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2831853, ca = Math.cos(a), sa = Math.sin(a);
        let tb = 0;
        for (const [cx, cy, rx, ry] of lobes) {
          const A = (ca * ca) / (rx * rx) + (sa * sa) / (ry * ry);
          const B = -2 * ((cx * ca) / (rx * rx) + (cy * sa) / (ry * ry));
          const C = (cx * cx) / (rx * rx) + (cy * cy) / (ry * ry) - 1;
          const D = B * B - 4 * A * C; if (D <= 0) continue;
          const t = (-B + Math.sqrt(D)) / (2 * A); if (t > tb) tb = t;
        }
        if (tb < 0.02) tb = Math.min(w, d) * 0.07;
        let mul = 1 + 0.070 * Math.sin(4 * a + ph1) + 0.052 * Math.sin(7 * a + ph2) + 0.040 * Math.sin(11 * a + ph3) + (_prnd() - 0.5) * 0.032;
        for (const [ang, dep, wid] of bites) { const da = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); mul *= 1 - dep * Math.exp(-(da * da) / (wid * wid)); }
        for (const [ang, amp, wid] of fingers) { const da = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); mul *= 1 + amp * Math.exp(-(da * da) / (wid * wid)); }
        const r = tb * Math.max(0.4, mul);
        const u = ca * r, v = sa * r; pts[i * 2] = u; pts[i * 2 + 1] = v;
        if (Math.abs(u) > maxU) maxU = Math.abs(u); if (Math.abs(v) > maxV) maxV = Math.abs(v);
      }
      const su = maxU > w * 0.495 ? (w * 0.495) / maxU : 1, sv = maxV > d * 0.495 ? (d * 0.495) / maxV : 1;
      let maxRad = 0;
      for (let i = 0; i < n; i++) { pts[i * 2] *= su; pts[i * 2 + 1] *= sv; const rr2 = Math.hypot(pts[i * 2], pts[i * 2 + 1]); if (rr2 > maxRad) maxRad = rr2; }
      const c = Math.cos(rot), s = Math.sin(rot);
      const p = { x, z, y, w, d, rot, c, s, pts, bound: maxRad + 0.08, atlasIdx: puddleShapes.length };
      puddleShapes.push(p);
      // BUILD 63：彻底取消悬浮水坑/湿晕多边形贴片（斜条纹创可贴 + Z-fighting 根源）；
      // puddleShapes 仅保留为逻辑判定 / SSR 遮罩 / 2D 波场边界，水面由各向同性 FBM 驱动的湿地面材质统一渲染。
      return p;
    };
    addPuddleFn = addPuddle;
    const gd = (k, w, d, x, z, y, rot = 0) => {
      if (k === 'puddle') { addPuddle(w * 0.82, d * 1.06, x, z, y, rot); return; }
      detail(k, w, d, x, y, z, -Math.PI / 2, rot);
      if (k === 'manhole') ssrMarks.push({ k, w, d, x, z, rot }); // BUILD 55：油渍不再进 SSR 遮罩，只有井盖金属保留镜面
    }; // 地面贴花
    const wd = (k, w, h, x, y, z, ry = 0) => { // 墙面贴花：自动外推 0.03 防止闪面
      const ox = Math.sin(ry) * 0.03, oz = Math.cos(ry) * 0.03; detail(k, w, h, x + ox, y, z + oz, 0, ry);
    };
    const YA = 0.056, YC = 0.062, YP = 0.072, YS = 0.054; // 柏油 / 港区混凝土 / 广场石板 / 沙土 表面高度
    // —— 主权大道（柏油路）——
    for (const [x, z] of [[2.6, 62], [-3, 34], [1.8, 4], [-2.2, -36], [3, -76], [0.5, 96]]) gd('manhole', 1.05, 1.05, x, z, YA, R() * 6);
    for (const [x, z, s] of [[-2, 71, 2.4], [2.5, 48, 2.0], [-3.5, 20, 2.8], [1.5, -3, 2.2], [-2, -44, 2.6], [3, -66, 2.0], [-4, 12, 2.4], [3.8, 30, 1.8], [-1, 83, 2.2]]) gd('oil', s, s * 0.85, x, z, YA, R() * 6);
    for (let i = 0; i < 16; i++) { const z = -96 + i * 12.4 + R() * 4; gd('grunge', 5 + R() * 5, 6 + R() * 7, (R() - 0.5) * 12, z, YA + 0.001, R() * 6); }
    for (let i = 0; i < 9; i++) { const z = -88 + i * 21 + R() * 6; gd('crack', 2.2 + R() * 2.2, 2.2 + R() * 2.2, (R() - 0.5) * 13, z, YA + 0.002, R() * 6); }
    gd('arrow', 1.15, 3.0, -2.2, 68, YA + 0.003, Math.PI); gd('arrow', 1.15, 3.0, 2.2, 56, YA + 0.003, 0); gd('arrow', 1.15, 3.0, -2.2, -46, YA + 0.003, Math.PI); gd('arrow', 1.15, 3.0, 2.2, -58, YA + 0.003, 0);
    for (let x = -5.4; x <= 5.4; x += 2.7) gd('hazard', 2.6, 0.55, x, 79.4, YA + 0.004, 0); // 检查站警戒线
    for (const [x, z, w, d, r] of [[-4.5, 58, 4.6, 2.6, 0.3], [3.8, 26, 5.0, 2.2, -0.2], [-1.5, -8, 4.2, 2.4, 0.1], [2.8, -58, 4.6, 2.6, -0.3], [-5, -84, 3.4, 2.0, 0.4], [4.6, 88, 3.0, 1.8, 0.2], [-2.5, 14, 3.2, 1.7, -0.4], [5.6, 44, 2.6, 1.6, 0.5]]) gd('puddle', w, d, x, z, YA + 0.005, r);
    // —— 港区（集装箱码头/仓库区 混凝土）——
    for (const [x, z] of [[40, -36], [66, -66], [20, -58], [84, -34], [-44, -36], [-76, -62], [-30, -88]]) gd('manhole', 1.1, 1.1, x, z, YC, R() * 6);
    for (const [x, z, s] of [[24, -30, 2.6], [50, -56, 2.8], [70, -80, 2.2], [16, -70, 2.6], [64, -30, 2.2], [-60, -36, 2.6], [-40, -72, 2.4], [-86, -46, 2.2], [-18, -62, 2.4], [90, -62, 2.2]]) gd('oil', s, s * 0.85, x, z, YC, R() * 6);
    for (let i = 0; i < 14; i++) gd('grunge', 6 + R() * 6, 6 + R() * 8, 14 + R() * 88, -28 - R() * 72, YC + 0.001, R() * 6);
    for (let i = 0; i < 8; i++) gd('grunge', 6 + R() * 6, 6 + R() * 8, -100 + R() * 88, -28 - R() * 72, YC + 0.001, R() * 6);
    for (let i = 0; i < 7; i++) gd('crack', 2.4 + R() * 2.4, 2.4 + R() * 2.4, (R() < 0.5 ? 12 + R() * 90 : -98 + R() * 86), -28 - R() * 72, YC + 0.002, R() * 6);
    for (const [x, z, w, d, r] of [[18, -34, 5.2, 3.0, 0.2], [36, -60, 6.0, 3.2, -0.3], [58, -40, 4.6, 2.4, 0.5], [30, -88, 5.0, 2.6, 0.1], [78, -52, 5.4, 2.8, -0.2], [48, -74, 3.6, 2.0, 0.4], [88, -84, 4.0, 2.2, 0.6], [-72, -48, 5.0, 2.8, 0.3], [-82, -74, 4.4, 2.4, -0.4], [-30, -40, 4.0, 2.2, 0.2], [-54, -84, 5.0, 2.6, -0.1], [-24, -88, 3.4, 2.0, 0.5], [12, -90, 3.2, 1.9, 0.2]]) gd('puddle', w, d, x, z, YC + 0.004, r);
    for (let x = 16; x <= 26; x += 2.6) gd('hazard', 2.5, 0.5, x, -27.2, YC + 0.003, 0); // 港区入口警戒线
    // —— 老城广场（石板）——
    gd('manhole', 1.0, 1.0, -58, 44, YP, 0.4); gd('manhole', 1.0, 1.0, -50, 64, YP, 2.1);
    for (let i = 0; i < 8; i++) gd('grunge', 4 + R() * 4, 4 + R() * 5, -76 + R() * 40, 39 + R() * 28, YP + 0.001, R() * 6);
    for (let i = 0; i < 4; i++) gd('crack', 2 + R() * 2, 2 + R() * 2, -74 + R() * 38, 40 + R() * 26, YP + 0.002, R() * 6);
    for (const [x, z, w, d, r] of [[-62, 48, 4.0, 2.4, 0.2], [-48, 58, 3.4, 2.0, -0.3], [-54, 63, 2.8, 1.6, 0.5]]) gd('puddle', w, d, x, z, YP + 0.004, r);
    // —— 老城沙土区 ——
    for (let i = 0; i < 6; i++) gd('grunge', 4 + R() * 5, 4 + R() * 5, -100 + R() * 88, 26 + R() * 74, YS + 0.001, R() * 6);
    gd('puddle', 3.4, 2.0, -88, 62, YS + 0.004, 0.3); gd('puddle', 2.8, 1.6, -22, 48, YS + 0.004, -0.2);
    // BUILD 47：加密积水/湿斑，沿路缘与广场低洼处形成连续反射面
    for (const [x, z, w, d, r, yb] of [[-6.6, 70, 3.2, 1.7, 0.2, YA], [5.8, 54, 2.8, 1.5, -0.3, YA], [-6.0, 34, 3.6, 1.8, 0.4, YA], [6.2, 12, 2.8, 1.4, 0.1, YA], [-5.8, -22, 3.4, 1.7, 0.5, YA], [5.6, -46, 3.0, 1.6, -0.2, YA], [-5.2, -64, 3.2, 1.5, 0.3, YA], [6.2, -88, 2.8, 1.5, 0.1, YA], [7.4, 46, 2.2, 1.2, 0.2, YA], [-7.2, 8, 2.4, 1.3, -0.4, YA], [13.8, -42, 4.4, 2.2, 0.2, YC], [46, -52, 5.0, 2.4, -0.3, YC], [68, -48, 4.0, 2.0, 0.5, YC], [80, -70, 5.2, 2.6, 0.1, YC], [-50, -46, 4.2, 2.2, 0.4, YC], [-80, -60, 4.6, 2.3, -0.2, YC], [-36, -82, 4.0, 2.0, 0.2, YC], [-66, 50, 3.4, 1.8, 0.4, YP], [-46, 66, 3.8, 2.0, -0.2, YP], [-55, 41, 3.0, 1.6, 0.1, YP], [-68, 62, 2.8, 1.5, 0.5, YP]]) {
      gd('puddle', w, d, x, z, yb + 0.004 + (yb === YP ? 0.01 : 0), r);
    }
    // BUILD 50：更多水坑（含路缘、港区低洼、外围环路），并让 SSR 遮罩覆盖 [-160,160]² 以包含外围水面
    const extraPuddles = [
      [-5.2, 66, 4.0, 2.1, 0.2, YA], [2.4, 70, 3.6, 1.9, -0.3, YA], [0.8, 52, 4.2, 2.0, 0.1, YA], [-6.4, 42, 3.8, 2.0, 0.4, YA],
      [5.5, 34, 3.4, 1.7, -0.2, YA], [-4.6, 20, 4.4, 2.2, 0.3, YA], [4.0, 8, 3.2, 1.6, 0.5, YA], [-6.0, -2, 3.8, 1.9, -0.1, YA],
      [-1.6, 90.2, 3.0, 1.6, 0.05, YA], [1.9, 88.6, 2.4, 1.4, -0.2, YA], [-4.2, 86.2, 3.2, 1.6, 0.24, YA],
      [2.2, -18, 4.0, 2.0, 0.2, YA], [-5.4, -34, 3.6, 1.8, -0.3, YA], [5.2, -42, 3.4, 1.7, 0.4, YA], [-1.6, -52, 4.4, 2.2, 0.1, YA],
      [4.8, -70, 3.8, 1.9, -0.4, YA], [-5.0, -78, 3.6, 1.8, 0.3, YA], [1.8, -92, 4.2, 2.1, 0.2, YA], [-6.6, 82, 3.4, 1.7, -0.2, YA],
      [26, -38, 5.0, 2.6, 0.3, YC], [44, -44, 4.6, 2.3, -0.2, YC], [62, -58, 5.4, 2.7, 0.4, YC], [74, -40, 4.8, 2.4, 0.1, YC],
      [20, -86, 5.2, 2.6, -0.3, YC], [42, -90, 4.4, 2.2, 0.5, YC], [92, -50, 4.6, 2.3, 0.2, YC], [-44, -44, 4.6, 2.3, 0.3, YC],
      [-68, -40, 5.0, 2.5, -0.2, YC], [-88, -66, 4.8, 2.4, 0.4, YC], [-30, -66, 4.2, 2.1, 0.1, YC], [-18, -84, 4.4, 2.2, -0.3, YC],
      [-70, 46, 3.8, 1.9, 0.2, YP], [-58, 56, 4.4, 2.2, -0.3, YP], [-46, 50, 3.6, 1.8, 0.4, YP], [-66, 66, 3.4, 1.7, 0.1, YP],
      [-88, 50, 4.0, 2.0, 0.3, YS], [-76, 78, 3.8, 1.9, -0.2, YS],
      [-82, 116.5, 7.0, 2.4, 0.0, 0.03], [-42, 116.2, 6.0, 2.2, 0.0, 0.03], [8, 116.6, 7.4, 2.5, 0.0, 0.03], [56, 116.4, 6.4, 2.3, 0.0, 0.03], [94, 116.8, 5.6, 2.0, 0.0, 0.03],
    ];
    for (const [x, z, w, d, r, yb] of extraPuddles) gd('puddle', w, d, x, z, yb + 0.005, r);
    // BUILD 52：SSR 反射遮罩改为在所有程序化水坑生成完毕后统一构建（见 buildWaterMaskFn 调用）
    buildWaterMaskFn = () => {
      // ---- BUILD 55：逐坑绘制水坑 alpha 图集（灰阶：外圈湿晕 → 不规则水体核心 → 干裂咬边）----
      {
        const cv = document.createElement('canvas'); cv.width = cv.height = PUD_ATLAS; const ac = cv.getContext('2d');
        ac.fillStyle = '#000'; ac.fillRect(0, 0, PUD_ATLAS, PUD_ATLAS);
        let asd = 7741; const ar = () => { asd = (asd * 1664525 + 1013904223) >>> 0; return asd / 4294967296; };
        const cellCv = document.createElement('canvas'); cellCv.width = cellCv.height = PUD_CELL; const cc = cellCv.getContext('2d');
        for (const p of puddleShapes) {
          const idx = p.atlasIdx || 0, col = idx % PUD_COLS, row = Math.floor(idx / PUD_COLS); if (row >= PUD_ROWS) continue;
          const n = p.pts.length / 2, c0 = PUD_CELL * 0.5;
          cc.clearRect(0, 0, PUD_CELL, PUD_CELL); cc.fillStyle = '#000'; cc.fillRect(0, 0, PUD_CELL, PUD_CELL);
          const poly = (k) => { cc.beginPath(); for (let i = 0; i < n; i++) { const px = c0 + (p.pts[i * 2] / p.w) * (PUD_CELL * k), py = c0 + (p.pts[i * 2 + 1] / p.d) * (PUD_CELL * k); if (i === 0) cc.moveTo(px, py); else cc.lineTo(px, py); } cc.closePath(); };
          // 外圈浸湿晕（跟随不规则轮廓，宽而柔，像水沿路面毛细铺开）
          cc.save(); cc.filter = 'blur(4.0px)'; poly(0.70 * 1.26); cc.fillStyle = 'rgb(142,142,142)'; cc.fill(); cc.restore();
          // 核心水体（64 格内 2.2px 羽化 ≈ 实际水面 0.15~0.3m 的软边）
          cc.save(); cc.filter = 'blur(2.1px)'; poly(0.66); cc.fillStyle = 'rgb(255,255,255)'; cc.fill(); cc.restore();
          // 内部浅滩/干斑（偏边缘，不把中心打穿）
          cc.save(); poly(0.66); cc.clip();
          const nh = 3 + ((ar() * 4) | 0);
          for (let j = 0; j < nh; j++) { const vi = (ar() * n) | 0, k = 0.58 + ar() * 0.34; const px = c0 + (p.pts[vi * 2] / p.w) * (PUD_CELL * 0.66) * k, py = c0 + (p.pts[vi * 2 + 1] / p.d) * (PUD_CELL * 0.66) * k, rad = 1.3 + ar() * 2.6; const gr = cc.createRadialGradient(px, py, 0, px, py, rad); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cc.fillStyle = gr; cc.beginPath(); cc.arc(px, py, rad, 0, 6.283); cc.fill(); }
          cc.restore();
          // 岸线干裂咬边：沿轮廓随机咬出大小不一的缺口
          const nb = 8 + ((ar() * 6) | 0);
          for (let j = 0; j < nb; j++) { const vi = (ar() * n) | 0; const px = c0 + (p.pts[vi * 2] / p.w) * (PUD_CELL * 0.66) * 0.985, py = c0 + (p.pts[vi * 2 + 1] / p.d) * (PUD_CELL * 0.66) * 0.985, rad = 1.2 + ar() * 2.4; const gr = cc.createRadialGradient(px, py, 0, px, py, rad); gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cc.fillStyle = gr; cc.beginPath(); cc.arc(px, py, rad, 0, 6.283); cc.fill(); }
          ac.drawImage(cellCv, col * PUD_CELL, row * PUD_CELL);
        }
        const at = new THREE.CanvasTexture(cv); at.colorSpace = THREE.NoColorSpace; at.minFilter = THREE.LinearMipmapLinearFilter; at.magFilter = THREE.LinearFilter; at.anisotropy = 2; at.generateMipmaps = true; at.needsUpdate = true;
        puddleAtlasTex = at;
        for (const m of [dm.puddle, dm.wetEdge]) { if (m) { m.alphaMap = at; m.needsUpdate = true; } }
      }
      const size = 2048, halfW = 160, c = document.createElement('canvas'); c.width = c.height = size;
      const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
      const pxm = size / (halfW * 2);
      // BUILD 63：SSR 遮罩只保留金属井盖（几何硬边物体）；积水/水膜反射改由 SSR 直接采样各向同性 FBM 干湿场（软边，不再出现多边形创可贴反光）
      for (const m of ssrMarks) {
        g.save();
        g.translate((m.x + halfW) * pxm, (m.z + halfW) * pxm);
        g.rotate(-m.rot);
        const rx = Math.max(0.55, m.w * 0.5 + 0.02) * pxm;
        const rz = Math.max(0.50, m.d * 0.5 + 0.02) * pxm;
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, rz));
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.72, 'rgba(255,255,255,0.98)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.76)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx, rz, 0, 0, 6.2831853); g.fill();
        g.restore();
      }
      const t = new THREE.CanvasTexture(c);
      t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
      ssrMaskTex = t;
      // BUILD 63：水坑与连通水链全部就绪后，把三层干湿场烘焙进世界空间 DataTexture
      try { bakeWetField(M._wetFieldTex, puddleShapes); } catch (e) { console.error('bakeWetField failed', e); }
    };

    // —— 墙面：水渍 / 海报 / 涂鸦（BUILD 48：严格错开彼此与门窗洞口，外推 3cm；不再浮空或埋进墙里）——
    // 检查站门柱：上下两张标识留出净距（原先 bio 与 post1/2/quar 纵向重叠 0.3m，透明层互相闪叠）
    wd('post2', 0.98, 1.32, 6.5, 3.72, 82.56, 0); wd('post1', 0.98, 1.32, -6.5, 3.72, 82.56, 0);
    wd('bio', 1.35, 1.35, -6.5, 1.72, 82.56, 0); wd('quar', 1.10, 1.44, 6.5, 1.72, 82.56, 0);
    // 港区办公楼：南墙外表面 z=-73+0.18=-72.82；只留实墙上半段涂鸦（三扇窗顶 2.6m）
    wd('tag2', 2.4, 1.0, 86.3, 4.0, -72.82, 0);
    // 汽修厂南墙外表面 z=62+9+0.18=71.18：标识全部避开三扇窗与彼此
    wd('post3', 1.15, 1.55, 66.3, 2.7, 71.18, 0); wd('post2', 1.15, 1.55, 73.7, 2.7, 71.18, 0); wd('tag1', 3.4, 1.3, 77.6, 3.55, 71.18, 0);
    // 西港 W2 南墙外表面 -67.82：水渍夹在海报与涂鸦之间，互不覆盖
    wd('drip', 6.4, 2.0, -30, 1.0, -67.82, 0); wd('post1', 1.15, 1.55, -34.4, 2.4, -67.82, 0); wd('post2', 1.15, 1.55, -26.0, 2.4, -67.82, 0);
    wd('tag3', 3.6, 1.4, -22.0, 3.2, -67.82, 0); wd('post4', 1.2, 1.6, -38.6, 2.4, -67.82, 0);
    // BUILD 65 1.6：彻底移除路边荧光绿“毒液”贴花（含沙袋左侧 [-5.2,90.5]），统一由湿地面湿膜/积水 Fresnel 表现油污湿面
    // 门架两侧破墙（前表面 z=82.75）：涂鸦贴在实墙上
    wd('tag1', 2.4, 0.9, -12.0, 1.5, 82.75, 0); wd('tag3', 2.6, 1.0, 12.2, 1.2, 82.75, 0);
  }

  // ============================================================
  //  南部检查站（出生点）
  // ============================================================
  {
    // 横跨大道的警戒门架（残破）
    box('concrete', 1.1, 7.2, 1.1, -6.5, 0, 82, 0, { solid: true });
    box('concrete', 1.1, 7.2, 1.1, 6.5, 0, 82, 0, { solid: true });
    box('corrugated', 15.5, 1.1, 0.35, 0, 7.2, 82, 0, { solid: false, tile: 3 });
    box('dark', 13.5, 0.25, 0.1, 0, 7.05, 82.25, 0, { solid: false });
    decalPlane('锈潮 · 南部检查站', 7.6, 0.9, 0, 6.9, 82.34, 0, { color: '#d8cfb8', size: 54 });
    // 门架两侧破墙
    box('white', 10, 2.6, 0.5, -12.5, 0, 82.5, 0, { solid: true, map: 'wall' });
    box('white', 8, 1.8, 0.5, 12.5, 0, 82.5, 0, { solid: true, map: 'wall' });
    // BUILD 65 2.2：检查站浅灰围墙补齐勒脚 / 压顶 / 分缝立柱（配合 shader 水痕，不再平白一块板）
    box('trimDark', 10.16, 0.34, 0.64, -12.5, 0, 82.5, 0, { solid: false, tile: 1.3 });
    box('trim', 10.26, 0.12, 0.72, -12.5, 2.60, 82.5, 0, { solid: false, tile: 1.3 });
    for (const px of [-17.3, -12.5, -7.7]) box('trim', 0.38, 2.62, 0.64, px, 0, 82.5, 0, { solid: false, tile: 1.2 });
    box('trimDark', 8.12, 0.30, 0.64, 12.5, 0, 82.5, 0, { solid: false, tile: 1.3 });
    box('trim', 8.22, 0.10, 0.70, 12.5, 1.80, 82.5, 0, { solid: false, tile: 1.3 });
    for (const px of [8.5, 12.5, 16.5]) box('trim', 0.36, 1.82, 0.62, px, 0, 82.5, 0, { solid: false, tile: 1.2 });
    // 检查站岗亭（可进入）
    hollowBlock({ x: 15, z: 92, w: 4.2, d: 4.2, h: 3.2, mat: 'concrete', roofMat: 'corrugated',
      faces: { W: { mat: 'concrete', openings: [{ x: 0.2, w: 1.5, h: 2.4, sill: 0, arch: false, pass: true }, { x: -1.1, w: 0.8, h: 0.9, sill: 1.5, arch: false, pass: false }] }, S: { mat: 'concrete', openings: wins(4.2, 1, { w: 1.4, h: 1.0, sill: 1.4, arch: false }) } } });
    crateStack(17.5, 95.5, 3, 0.9);
    // 沙袋掩体（一排排小沙色软包）
    function sandbags(x, z, n, ry, layer = 2) {
      const g = new THREE.SphereGeometry(0.5, 8, 6);
      for (let i = 0; i < n; i++) for (let l = 0; l < layer; l++) {
        const gg = g.clone(); gg.scale(1.02, 0.36, 0.62); gg.rotateY(ry + rr(-0.12, 0.12));
        gg.translate(x + Math.cos(ry) * (i * 0.86 - (n - 1) * 0.43) + Math.sin(ry) * l * 0.16, 0.15 + l * 0.24, z - Math.sin(ry) * (i * 0.86 - (n - 1) * 0.43) + Math.cos(ry) * l * 0.16);
        pushBucket('sandbag', ni(gg));
      }
      const hw = (n - 1) * 0.43 + 0.51, hd = 0.33 + 0.05 + (layer - 1) * 0.05;
      addObb(x + Math.sin(ry) * (layer - 1) * 0.08, z + Math.cos(ry) * (layer - 1) * 0.08, hw, hd, ry, 0.14, 0.33 + (layer - 1) * 0.24);
    }
    sandbags(-3.8, 88, 5, 0.05, 2); sandbags(3.8, 88, 5, -0.05, 2); sandbags(-4, 76.5, 6, 0, 2);
    // BUILD 63：军用脊形帆布帐篷（彻底替换原四棱锥占位“金字塔”低模）——双坡垂坠帆布/立体门帘/脊杆/地钉拉绳
    const milTent = (tx, tz, ry, mat = 'tarp') => {
      const sx = 4.4, sz = 3.4, eave = 1.25, ridge = 2.55, half = sz / 2;
      const grp = new THREE.Group(); grp.position.set(tx, 0, tz); grp.rotation.y = ry;
      const mk = (geo, key) => { const g = geo.clone(); g.rotateY(ry); g.translate(tx, 0, tz); pushBucket(key, ni(g)); };
      // 地台防水裙边 + AO
      mk(new THREE.BoxGeometry(sx + 0.24, 0.16, sz + 0.24).translate(0, 0.08, 0), 'trimDark');
      aoQuad(tx, 0.072, tz, sx + 2.0, sz + 2.0, ry);
      // BUILD 65 1.10：两片有实体厚度的垂坠屋面板（Box 0.062m 厚，内外双面可读，不再单面纸片）
      const roofAng = Math.atan2(ridge - eave, half), slopeLen = Math.hypot(half, ridge - eave);
      for (const side of [-1, 1]) {
        const slab = new THREE.BoxGeometry(sx + 0.18, 0.062, slopeLen + 0.06);
        slab.rotateX(side > 0 ? roofAng : Math.PI - roofAng);
        slab.translate(0, (ridge + eave) / 2 + 0.022, side * half / 2);
        mk(slab, mat);
        // BUILD 67：给双坡帆布斜顶补真实斜面命中代理（斜顶弹孔按屋面法线正交贴合，不再用方形大盒的法线）
        {
          const a = side > 0 ? roofAng : Math.PI - roofAng, ca = Math.cos(a), sa = Math.sin(a), cr = Math.cos(ry), sr = Math.sin(ry);
          const u = [cr, 0, -sr], v = [sr * sa, ca, cr * sa], wv = [sr * ca, -sa, cr * ca];
          const lx0 = 0, ly0 = (ridge + eave) / 2 + 0.022, lz0 = side * half / 2;
          addObb3(tx + lx0 * cr + lz0 * sr, ly0, tz - lx0 * sr + lz0 * cr, u, v, wv, (sx + 0.18) / 2, 0.05, (slopeLen + 0.06) / 2);
        }
        // 檐口包边垂条（贴紧屋面板下缘，有厚度）
        mk(new THREE.BoxGeometry(sx + 0.20, 0.095, 0.070).translate(0, eave - 0.020, side * (half + 0.032)), mat);
        // 压顶包边条沿檐口木梁收口
        mk(new THREE.BoxGeometry(sx + 0.22, 0.052, 0.052).translate(0, eave - 0.085, side * (half + 0.060)), 'tarpIn');
      }
      // 屋脊帆布压条（盖住两片屋面板接缝）
      mk(new THREE.BoxGeometry(sx + 0.26, 0.085, 0.28).translate(0, ridge + 0.045, 0), mat);
      // BUILD 65 1.10：两侧垂直帆布墙改为有厚度的 Box（内外面完整可见），底压边与檐口压条贴实
      for (const side of [-1, 1]) {
        const wl = new THREE.BoxGeometry(sx - 0.04, eave - 0.06, 0.052);
        wl.translate(0, (eave + 0.08) / 2 + 0.02, side * (half - 0.030));
        mk(wl, mat);
        mk(new THREE.BoxGeometry(sx + 0.04, 0.10, 0.085).translate(0, 0.12, side * (half - 0.005)), 'tarpIn');
        mk(new THREE.BoxGeometry(sx - 0.06, 0.065, 0.060).translate(0, eave - 0.075, side * (half + 0.030)), mat);
      }
      // 山墙三角端面（两端），正面留暗色门洞
      for (const ex of [-1, 1]) {
        // BUILD 63b：山墙改为 垂直端墙（0.12→檐口 1.25m）+ 顶部三角山花（1.25→脊 2.55m），真正的脊形军用帐篷而非四面三角锥
        const shp = new THREE.Shape(); shp.moveTo(-half, 0.12); shp.lineTo(half, 0.12); shp.lineTo(half, eave); shp.lineTo(0, ridge - 0.04); shp.lineTo(-half, eave); shp.closePath();
        const eg = new THREE.ShapeGeometry(shp); eg.rotateY(ex > 0 ? Math.PI / 2 : -Math.PI / 2); eg.translate(ex * sx / 2, 0, 0);
        mk(eg, mat);
        // 门帘翻边 + 暗门洞
        if (ex > 0) { mk(new THREE.PlaneGeometry(0.96, 1.58).rotateY(Math.PI / 2).translate(sx / 2 + 0.020, 0.92, 0), 'tarpIn'); for (const dz of [-0.51, 0.51]) mk(new THREE.BoxGeometry(0.045, 1.70, 0.105).translate(sx / 2 + 0.036, 0.96, dz), 'tarp'); for (const dz of [-0.28, 0, 0.28]) mk(new THREE.BoxGeometry(0.03, 1.58, 0.045).translate(sx / 2 + 0.028, 0.92, dz), 'dark'); }
        if (ex < 0) mk(new THREE.PlaneGeometry(0.96, 1.58).rotateY(-Math.PI / 2).translate(-sx / 2 - 0.020, 0.92, 0), 'tarpIn');
        // BUILD 64 1.1：移除帐篷外露四角细撑杆、斜拉绳与地钉——检查站水坑视角下它们会斜穿水面/像杂杆
        // （帆布侧墙+山墙已闭环支撑，不再需要外露拉绳）
      }
      // BUILD 65 1.10：完整 A 字木骨架 —— 脊梁/檐梁/横撑/斜椽/立柱全部端点相接，收在帆布内侧不穿顶
      const addStrut = (x1, y1, z1, x2, y2, z2, r = 0.036) => {
        const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, len = Math.hypot(dx, dy, dz);
        const g = new THREE.CylinderGeometry(r, r, len, 6, 1);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len)));
        g.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
        mk(g, 'wood');
      };
      const ridgeBeamY = ridge - 0.105, eaveBeamY = eave - 0.095;
      // 屋脊梁（贯穿全长，两端收在屋脊压条下）
      addStrut(-(sx / 2 + 0.10), ridgeBeamY, 0, sx / 2 + 0.10, ridgeBeamY, 0, 0.044);
      // 两根檐口纵梁
      for (const side of [-1, 1]) addStrut(-(sx / 2 + 0.06), eaveBeamY, side * (half - 0.075), sx / 2 + 0.06, eaveBeamY, side * (half - 0.075), 0.040);
      // 三榀 A 字桁架（斜椽 + 横梁 + 短柱），所有接点精确落在脊梁/檐梁上
      for (const px of [-1.72, 0, 1.72]) {
        for (const side of [-1, 1]) addStrut(px, ridgeBeamY, 0, px, eaveBeamY, side * (half - 0.075), 0.032);
        addStrut(px, eaveBeamY, -(half - 0.075), px, eaveBeamY, half - 0.075, 0.034); // 檐口横梁
        addStrut(px, eaveBeamY, 0, px, ridgeBeamY, 0, 0.030); // 中柱
      }
      // 四角立柱（收在帆布侧墙内侧，不戳出顶棚）
      for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) addStrut(sx2 * (sx / 2 - 0.12), 0.09, sz2 * (half - 0.12), sx2 * (sx / 2 - 0.12), eaveBeamY - 0.01, sz2 * (half - 0.12), 0.040);
      // 山墙三角收边压条（贴在帆布边缘，消除纸片薄边）
      for (const ex of [-1, 1]) for (const side of [-1, 1]) {
        const dx = 0, dy = ridge - 0.035 - eave, dz = -side * half;
        const len = Math.hypot(dy, dz);
        const g = new THREE.BoxGeometry(0.060, 0.060, len + 0.05);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, dy / len, dz / len)));
        g.translate(ex * (sx / 2 + 0.026), (ridge - 0.035 + eave) / 2, side * half / 2);
        mk(g, mat);
      }
      // BUILD 67：帐篷改用「双坡屋面 + 檐口侧墙 + 山墙下段」细分命中代理，粗盒仅保留给移动/AI（raySkip）
      const addTentProxy = (lx, ly, lz, hx, hy, hz) => {
        const cr = Math.cos(ry), sr = Math.sin(ry);
        addObb3(tx + lx * cr + lz * sr, ly, tz - lx * sr + lz * cr, [cr, 0, -sr], [0, 1, 0], [sr, 0, cr], hx, hy, hz);
      };
      for (const side of [-1, 1]) {
        addTentProxy(0, (eave + 0.08) / 2 + 0.02, side * (half - 0.030), (sx - 0.04) / 2, (eave - 0.06) / 2, 0.040);
        addTentProxy(side * (sx / 2 - 0.02), (eave + 0.12) / 2, 0, 0.060, (eave - 0.12) / 2, half);
      }
      const tentCoarse = addObb(tx, tz, sx / 2, sz / 2, ry, 0, ridge);
      if (tentCoarse) tentCoarse.raySkip = true;
    };
    milTent(-10.8, 90.5, 0.18, 'tarp'); milTent(10.2, 96.8, -0.34, 'tarp');
    propQueue.push({ n: 'covered_car', x: -4.5, z: 96, ry: 0.25, s: 1.0 });
    propQueue.push({ n: 'covered_car', x: 22, z: 79.5, ry: 1.4, s: 1.0 });
    propQueue.push({ n: 'concrete_road_barrier', x: 1.5, z: 86.5, ry: 0.1, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: -6.2, z: 73.5, ry: 1.55, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: 6.2, z: 73.5, ry: 1.55, s: 1 });
    propQueue.push({ n: 'old_military_crate', x: 11.8, z: 89.5, ry: 0.3, s: 1.0 });
    propQueue.push({ n: 'Barrel_01', x: -8.2, z: 86.5, ry: 0.2, s: 1.0 });
    propQueue.push({ n: 'barrel_03', x: -9.0, z: 87.4, ry: 1.2, s: 1.0 });
    propQueue.push({ n: 'portable_generator', x: 19.5, z: 87.5, ry: -0.5, s: 1.0 });
    propQueue.push({ n: 'metal_jerrycan', x: 13.2, z: 94.6, ry: 0.8, s: 1.0 });
    // 广告牌
    box('metalDark', 0.25, 5.5, 0.25, -19, 0, 98, 0, { solid: true }); box('metalDark', 0.25, 5.5, 0.25, -13, 0, 98, 0, { solid: true });
    box('corrugated', 7.2, 2.6, 0.15, -16, 5.0, 98, 0, { solid: false, tile: 2.8 });
    decalPlane('危险区域 · 禁止通行', 6.6, 1.2, -16, 6.6, 98.1, 0, { color: '#c9a43a', size: 52 });
    decalPlane('RESTRICTED ZONE', 6.6, 0.8, -16, 5.6, 98.1, 0, { color: '#d9d2c0', size: 46 });
  }

  // ============================================================
  //  老城广场（核心战斗区）
  // ============================================================
  {
    // B1 商队旅馆：广场北侧，两层拱廊建筑（南面朝向广场）
    const w1 = 24, d1 = 12, h1 = 7.4, x1 = -56, z1 = 28.5;
    const arcade = [];
    for (let i = 0; i < 5; i++) arcade.push({ x: -9.2 + i * 4.6, w: 2.9, h: 2.9, sill: 0, arch: true, pass: false });
    for (const o of wins(w1, 5, { w: 1.25, h: 1.7, sill: 4.5 })) arcade.push(o);
    hollowBlock({ x: x1, z: z1, w: w1, d: d1, h: h1, mat: 'white', roofMat: 'concrete', faces: {
      S: { mat: 'white', openings: arcade },
      N: { mat: 'cream', openings: winRows(w1, h1, 2, { arch: false, w: 1.1, h: 1.4 }) },
      E: { mat: 'cream', openings: winRows(d1, h1, 2, { arch: true }) },
      W: { mat: 'cream', openings: winRows(d1, h1, 2, { arch: true }) },
    }});
    // 拱廊柱（加厚视觉） & 阴影凹进
    for (let i = 0; i < 6; i++) box('brick', 0.55, 3.0, 0.6, x1 - 11.5 + i * 4.6, 0, z1 + 6.25, 0, { solid: true });
    // 木梁出檐
    for (let i = 0; i < 16; i++) box('wood', 0.16, 0.18, 0.9, x1 - 11 + i * 1.45, h1 - 0.35, z1 + 6.45, 0, { solid: false, tile: 1.6 });
    // 二层木阳台 + 遮阳篷
    box('wood', 13, 0.16, 1.4, x1 - 4, 4.0, z1 + 6.9, 0, { solid: false, tile: 1.4 });
    for (let i = 0; i < 14; i++) box('wood', 0.08, 0.9, 0.08, x1 - 10.4 + i * 1.0, 4.16, z1 + 7.55, 0, { solid: false });
    box('wood', 13, 0.1, 0.1, x1 - 4, 5.05, z1 + 7.55, 0, { solid: false });
    hangingCloth(x1 - 4, 5.0, z1 + 7.05, 5.5, 3.2, 'cloth3', 0);
    hangingCloth(x1 + 5, 5.1, z1 + 7.1, 3.6, 4.0, 'cloth2', 0);
    // 遮阳篷（广场摊位）
    awning(x1 - 8.5, 2.7, z1 + 6.6, 3.4, 2.2, Math.PI, 'awningB');
    awning(x1 + 2.5, 2.7, z1 + 6.6, 3.0, 2.0, Math.PI, 'awningC');
    roofClutter(x1, z1, h1 + 0.34, w1, d1, ['tank', 'ac', 'dish']);

    // B2 广场东侧建筑（砖墙 + 奶油墙）
    const x2 = -28, z2 = 52, w2 = 11, d2 = 19, h2 = 8.6;
    hollowBlock({ x: x2, z: z2, w: w2, d: d2, h: h2, mat: 'brick', roofMat: 'concrete', faces: {
      W: { mat: 'brick', openings: [{ x: 4.5, w: 1.8, h: 2.7, sill: 0, arch: true, pass: true }, ...wins(d2, 4, { w: 1.0, h: 1.6, sill: 1.1 }), ...wins(d2, 3, { w: 1.0, h: 1.6, sill: 4.6 }).map(o => ({ ...o, x: o.x * 0.85 }))].filter((o, i, a) => i === 0 || Math.abs(o.x - 4.5) > 1.8 || o.sill > 0) },
      E: { mat: 'brick', openings: winRows(d2, h2, 2, { arch: false, w: 1.1, h: 1.5 }) },
      S: { mat: 'brick', openings: winRows(w2, h2, 2, { arch: true, count: 2 }) },
      N: { mat: 'brick', openings: winRows(w2, h2, 2, { arch: true, count: 2 }) },
    }});
    awning(x2 - 5.8, 3.0, z2 - 3, 3.2, 2.3, -Math.PI / 2, 'awningB');
    awning(x2 - 5.8, 3.0, z2 + 4, 2.8, 2.1, -Math.PI / 2, 'awningA');
    box('wood', 0.16, 0.16, 6, x2 - 5.9, 5.4, z2 - 3, 0, { solid: false });
    for (let i = 0; i < 4; i++) box('wood', 0.08, 0.08, 1.3, x2 - 5.9 + Math.sin(0) * 0, 5.0, z2 - 5.7 + i * 1.4, 0, { solid: false });
    roofClutter(x2, z2, h2 + 0.34, w2, d2, ['ac', 'dish']);
    refineCheckpointBrickSamples({ x: x2, z: z2, w: w2, d: d2, h: h2, faces: ['E', 'S'], floorBands: [3.75, 7.05], balconies: [['E', 3.2, 4.55, 2.6], ['S', -2.6, 4.7, 2.2]], acs: [['E', -4.6, 6.4], ['E', 5.2, 6.5], ['E', -1.8, 3.0], ['S', 2.6, 2.2], ['S', -2.7, 6.5]], warm: [['S', -2.4, 4.42], ['E', 3.8, 4.42], ['S', 2.4, 1.32]], shutter: null, shopSign: null });

    // B3 广场西侧白墙建筑（带外楼梯到二层露台 => 可跑上去）
    const x3 = -84, z3 = 50, w3 = 12, d3 = 20, h3 = 6.4;
    hollowBlock({ x: x3, z: z3, w: w3, d: d3, h: h3, mat: 'white', roofMat: 'concrete', faces: {
      E: { mat: 'white', openings: [{ x: -5.5, w: 1.9, h: 2.6, sill: 0, arch: true, pass: true }, ...wins(d3, 4, { w: 1.0, h: 1.6, sill: 1.25 })] },
      W: { mat: 'cream', openings: winRows(d3, h3, 2, { arch: false, count: 3 }) },
      N: { mat: 'cream', openings: winRows(w3, h3, 2, { arch: true, count: 2 }) },
      S: { mat: 'white', openings: wins(w3, 2, { w: 1.1, h: 1.6, sill: 1.2 }) },
    }});
    // 屋顶露台：外挂钢梯（从南侧地面直升，简化为 22 级台阶沿 +z 方向）
    {
      const sx = x3 + 7.3; let y = 0;
      const steps = 24, rise = (h3 + 0.34) / steps, dep = 0.42;
      for (let i = 0; i < steps; i++) {
        box('concrete', 1.5, 0.14, dep + 0.04, sx, i * rise, z3 + 4 + i * dep, 0, { solid: true, tile: 2 });
      }
      // 楼梯护墙 / 扶手
      for (let i = 0; i < 6; i++) box('metalDark', 0.06, 1.0, 0.06, sx + 0.78, 0.4 + i * 1.15, z3 + 4.2 + i * 1.7, 0, { solid: false });
      box('metalDark', 0.05, 0.05, 9.5, sx + 0.78, 1.85 + 5.3, z3 + 8.5, 0, { solid: false });
    }
    awning(x3 + 6.2, 3.0, z3 - 4, 3.2, 2.2, Math.PI / 2, 'awningC');
    roofClutter(x3, z3, h3 + 0.34, w3, d3, ['tank', 'ac']);

    // B4 广场南侧（可进入的商铺 · 有室内掩体）
    const x4 = -54, z4 = 75, w4 = 20, d4 = 11, h4 = 6.2;
    hollowBlock({ x: x4, z: z4, w: w4, d: d4, h: h4, mat: 'cream', roofMat: 'concrete', faces: {
      N: { mat: 'white', openings: [{ x: -0.5, w: 2.2, h: 2.8, sill: 0, arch: true, pass: true }, ...wins(w4, 4, { w: 1.0, h: 1.5, sill: 1.15 }).filter(o => Math.abs(o.x + 0.5) > 2.0)] },
      S: { mat: 'cream', openings: [{ x: 5.5, w: 1.6, h: 2.5, sill: 0, arch: true, pass: true }, ...wins(w4, 3, { w: 1.0, h: 1.4, sill: 1.2, arch: false })] },
      E: { mat: 'brick', openings: winRows(d4, h4, 2, { arch: true, count: 2 }) },
      W: { mat: 'brick', openings: winRows(d4, h4, 2, { arch: true, count: 2 }) },
    }});
    // 室内：木箱/货架/柜台
    box('wood', 5.5, 1.1, 0.9, x4 - 4.5, 0.05, z4 + 1.2, 0.1, { solid: true, tile: 1.4 });
    crateStack(x4 + 4.2, z4 + 1.5, 3, 1.0); crateStack(x4 + 6.8, z4 - 2.2, 2, 0.9);
    box('wood', 0.3, 3.0, 5.0, x4 - 1.5, 0.05, z4 - 3.2, 0, { solid: true, tile: 1.4 });
    awning(x4 + 2.5, 3.0, z4 - 5.8, 4.2, 2.4, 0, 'awningA');
    hangingCloth(x4 + 7.5, 4.9, z4 - 5.65, 3.2, 3.4, 'cloth1', 0);

    // B5 转角旅店（地标高楼，带木格窗阳台）
    const x5 = -35, z5 = 21.5, w5 = 11, d5 = 10, h5 = 12.5;
    hollowBlock({ x: x5, z: z5, w: w5, d: d5, h: h5, mat: 'brick', roofMat: 'concrete', faces: {
      S: { mat: 'cream', openings: [{ x: 0, w: 1.8, h: 2.7, sill: 0, arch: true, pass: true }, ...winRows(w5, h5, 3, { arch: true, count: 3, sill: 1.2, rowH: 3.4 })] },
      E: { mat: 'brick', openings: winRows(d5, h5, 3, { arch: false, count: 3, sill: 1.2, rowH: 3.4 }) },
      W: { mat: 'brick', openings: winRows(d5, h5, 3, { arch: false, count: 3, sill: 1.2, rowH: 3.4 }) },
      N: { mat: 'cream', openings: winRows(w5, h5, 3, { arch: true, count: 2, sill: 1.2, rowH: 3.4 }) },
    }});
    for (const fy of [4.0, 7.4, 10.6]) {
      box('wood', 3.6, 0.12, 0.9, x5, fy, z5 + 5.55, 0, { solid: false, tile: 1.2 });
      for (let i = 0; i < 5; i++) box('wood', 0.07, 1.0, 0.07, x5 - 1.6 + i * 0.8, fy + 0.1, z5 + 5.95, 0, { solid: false });
      box('wood', 3.6, 0.09, 0.09, x5, fy + 1.1, z5 + 5.95, 0, { solid: false });
    }
    roofClutter(x5, z5, h5 + 0.34, w5, d5, ['tank', 'dish']);

    // 广场中心：干涸喷泉 / 纪念碑
    cyl('concrete', 4.4, 4.6, 0.75, -56, 0, 52, 24, { solid: true });
    cyl('cobble', 3.9, 3.9, 0.1, -56, 0.76, 52, 24, { solid: false, tile: 2 });
    cyl('concrete', 0.85, 1.1, 2.4, -56, 0.75, 52, 10, { solid: true });
    cyl('concrete', 1.5, 0.9, 0.4, -56, 3.15, 52, 10, { solid: false });
    cyl('metalDark', 0.07, 0.09, 3.2, -56, 3.5, 52, 6, { solid: false });
    // 长椅 / 木箱 / 摊位
    for (const [bx, bz, bry] of [[-70, 47, 0.4], [-44, 58, -0.5], [-67, 63, 1.2]]) {
      box('wood', 2.2, 0.12, 0.6, bx, 0.5, bz, bry, { solid: false, tile: 1.2 });
      box('wood', 2.2, 0.5, 0.1, bx - Math.sin(bry) * 0.3, 0.62, bz - Math.cos(bry) * 0.3, bry, { solid: false, tile: 1.2 });
      box('metalDark', 0.1, 0.5, 0.5, bx - Math.cos(bry) * 0.8, 0, bz + Math.sin(bry) * 0.8, bry, { solid: false });
      box('metalDark', 0.1, 0.5, 0.5, bx + Math.cos(bry) * 0.8, 0, bz - Math.sin(bry) * 0.8, bry, { solid: false });
      addObb(bx, bz, 1.1, 0.38, bry, 0, 1.12);
    }
    // 市集摊位（带彩色遮阳篷）
    const stalls = [[-68, 39, 0.2, 'awningB'], [-47, 40, -0.25, 'awningC'], [-66, 57, 1.3, 'awningA'], [-45, 65, 2.9, 'awningB']];
    for (const [sx, sz, sry, am] of stalls) {
      box('wood', 2.8, 0.9, 1.5, sx, 0.0, sz, sry, { solid: true, tile: 1.3 });
      awning(sx, 2.75, sz, 3.0, 2.4, sry + Math.PI, am);
      box('wood', 0.09, 2.75, 0.09, sx + Math.cos(sry) * 1.3, 0, sz - Math.sin(sry) * 1.3, 0, { solid: true });
      box('wood', 0.09, 2.75, 0.09, sx - Math.cos(sry) * 1.3, 0, sz + Math.sin(sry) * 1.3, 0, { solid: true });
      // 摊上的货物
      for (let k = 0; k < 4; k++) box(k % 2 ? 'tarpRed' : 'wood', 0.4, 0.22, 0.4, sx + rr(-0.9, 0.9), 0.9, sz + rr(-0.3, 0.3), rr(0, 1.5), { solid: true, tile: 1 });
    }
    // 木箱堆 & 棕榈树
    propQueue.push({ n: 'wooden_crate_01', x: -61, z: 43, ry: 0.3, s: 1.1 });
    propQueue.push({ n: 'wooden_crate_01', x: -60, z: 44.2, ry: -0.2, s: 0.9 });
    propQueue.push({ n: 'old_military_crate', x: -41, z: 48, ry: 0.6, s: 1.05 });
    propQueue.push({ n: 'old_military_crate', x: -40.2, z: 49.2, ry: 1.1, s: 1.0 });
    propQueue.push({ n: 'Barrel_01', x: -71, z: 52, ry: 0.2, s: 1 });
    propQueue.push({ n: 'barrel_03', x: -70.1, z: 52.8, ry: 1.3, s: 1 });
    propQueue.push({ n: 'barrel_03', x: -38.5, z: 63.5, ry: 0.4, s: 1 });
    propQueue.push({ n: 'metal_jerrycan', x: -58.5, z: 66, ry: 0.8, s: 1 });
    propQueue.push({ n: 'wooden_crate_01', x: -75.5, z: 64.5, ry: 0.9, s: 1.2 });
    propQueue.push({ n: 'covered_car', x: -63.5, z: 68.5, ry: 0.35, s: 1.0 });
    // 棕榈树
    for (const [px, pz, ph] of [[-73.5, 42, 7.5], [-39.5, 42.5, 6.8], [-71, 67.5, 8], [-41.5, 68, 7.2], [-31, 41, 7], [-80, 38, 7.8]]) palmTree(px, pz, ph);
  }

  // 棕榈树（树干+叶片，使用贴图材质）
  function palmTree(x, z, h = 7.5) {
    // 树干：几段弯曲圆柱
    let px = x, py = 0, ang = rr(-0.08, 0.08);
    const segs = 7, sh = h / segs;
    for (let i = 0; i < segs; i++) {
      const g = new THREE.CylinderGeometry(0.2 - i * 0.017, 0.24 - i * 0.017, sh * 1.04, 7);
      g.rotateZ(ang * (i + 1) * 0.6); g.translate(px + Math.sin(ang * (i + 1) * 0.6) * sh * 0.4, py + sh / 2, z);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 0.8);
      pushBucket('wood', ni(g));
      px += Math.sin(ang * (i + 1) * 0.6) * sh * 0.6; py += sh;
    }
    addCircle(x, z, 0.26, 0, h * 0.78);
    // 叶片：用细长弯曲的三角带做棕榈叶（双面）
    const nL = 11;
    for (let i = 0; i < nL; i++) {
      const a = (i / nL) * Math.PI * 2 + rr(-0.15, 0.15), len = rr(3.0, 4.0), droop = rr(0.9, 1.5);
      const pts = [];
      const dirx = Math.cos(a), dirz = Math.sin(a);
      for (let s = 0; s <= 6; s++) {
        const t = s / 6; const w = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.5 * (1 - t * 0.35);
        const cx = px + dirx * len * t, cz = z + dirz * len * t, cy = py + t * 0.9 - droop * t * t + 0.2;
        // 垂直于方向向量
        pts.push([cx - dirz * w, cy, cz + dirx * w, cx + dirz * w, cy, cz - dirx * w]);
      }
      const g = new THREE.BufferGeometry(); const verts = [];
      for (let s = 0; s < 6; s++) { const [a1, b1, c1, d1, e1, f1] = pts[s]; const [a2, b2, c2, d2, e2, f2] = pts[s + 1]; verts.push(a1, b1, c1, a2, b2, c2, d2, e2, f2, a1, b1, c1, d2, e2, f2, d1, e1, f1); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(verts.length / 3 * 2), 2)); g.computeVertexNormals();
      pushBucket('leaf', g);
      // 第二层叶片，颜色深一点（用 cloth1 调色不行，复用深色材质）
    }
  }

  // ============================================================
  //  老城北街 / 集市（z -24..34，x -104..-12）
  // ============================================================
  {
    // 沿街两侧连续老楼
    const rowS = [
      { x: -95, w: 14, d: 12, h: 7.6, mat: 'cream' },
      { x: -66, w: 15, d: 13, h: 8.8, mat: 'white' },
      { x: -49, w: 11, d: 11, h: 6.6, mat: 'brick' },
      { x: -21, w: 15, d: 20, h: 9.2, mat: 'cream' },
    ];
    for (const b of rowS) {
      const zc = b.x === -21 ? 2 : 8;
      hollowBlock({ x: b.x, z: zc + (b.x === -49 ? 0 : 0), w: b.w, d: b.d, h: b.h, mat: b.mat, roofMat: 'concrete', faces: {
        S: { mat: b.mat === 'white' ? 'cream' : b.mat, openings: [{ x: -b.w * 0.15, w: 1.8, h: 2.6, sill: 0, arch: true, pass: true }, ...winRows(b.w, b.h, 2, { arch: true, count: 3, sill: 1.15, rowH: 3.2 })] },
        N: { mat: b.mat === 'white' ? 'cream' : b.mat, openings: winRows(b.w, b.h, 2, { arch: false, count: 3, sill: 1.2, rowH: 3.2 }) },
        E: { mat: 'plasterbrick', openings: winRows(b.d, b.h, 2, { arch: false, count: 2, sill: 1.2, rowH: 3.2 }) },
        W: { mat: 'plasterbrick', openings: winRows(b.d, b.h, 2, { arch: false, count: 2, sill: 1.2, rowH: 3.2 }) },
      }});
      roofClutter(b.x, zc, b.h + 0.34, b.w, b.d, [rnd() < 0.5 ? 'tank' : 'ac', 'dish']);
      if (rnd() < 0.8) awning(b.x + rr(-2, 2), 2.8, zc + b.d / 2 + 0.1, 3.2, 2.2, 0, rnd() < 0.5 ? 'awningB' : 'awningC');
    }
    // 北侧一排（靠港口路）
    const rowN = [
      { x: -90, w: 16, d: 10, h: 6.8, mat: 'white' },
      { x: -66, w: 13, d: 11, h: 9.4, mat: 'brick' },
      { x: -45, w: 15, d: 9, h: 7.0, mat: 'cream' },
    ];
    for (const b of rowN) {
      const zc = -22.5 + 0;
      hollowBlock({ x: b.x, z: zc - 0.5, w: b.w, d: b.d, h: b.h, mat: b.mat, roofMat: 'concrete', faces: {
        N: { mat: b.mat, openings: winRows(b.w, b.h, 2, { arch: false, count: 3, sill: 1.2, rowH: 3.2 }) },
        S: { mat: b.mat === 'brick' ? 'cream' : b.mat, openings: [{ x: b.w * 0.1, w: 1.9, h: 2.6, sill: 0, arch: true, pass: true }, ...winRows(b.w, b.h, 2, { arch: true, count: 3, sill: 1.2, rowH: 3.2 })] },
        E: { mat: 'plasterbrick', openings: winRows(b.d, b.h, 2, { arch: false, count: 2, sill: 1.2, rowH: 3.2 }) },
        W: { mat: 'plasterbrick', openings: winRows(b.d, b.h, 2, { arch: false, count: 2, sill: 1.2, rowH: 3.2 }) },
      }});
      roofClutter(b.x, zc - 0.5, b.h + 0.34, b.w, b.d, ['tank', 'ac']);
    }
    // 街心隔离带 + 广告牌 + 木箱掩体
    for (const [bx, bz, bry] of [[-58, 21, 0.1], [-40, 22, -0.15], [-76, 22, 0.08]]) {
      box('concrete', 1.0, 0.85, 3.2, bx, 0, bz, bry, { solid: true, tile: 2 });
      box('tarpRed', 0.95, 0.05, 3.1, bx, 0.85, bz, bry, { solid: false });
    }
    propQueue.push({ n: 'old_military_crate', x: -55.5, z: 28, ry: 0.4, s: 1.1 });
    propQueue.push({ n: 'wooden_crate_01', x: -54.3, z: 29.1, ry: -0.3, s: 1.0 });
    propQueue.push({ n: 'Barrel_01', x: -84, z: 17, ry: 0.2, s: 1 });
    propQueue.push({ n: 'barrel_03', x: -83, z: 17.8, ry: 1.1, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: -33, z: 24.5, ry: 0.05, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: -36, z: 24.5, ry: 0.05, s: 1 });
    propQueue.push({ n: 'covered_car', x: -73, z: 24.5, ry: -0.15, s: 1.0 });
    propQueue.push({ n: 'portable_generator', x: -64, z: 20.5, ry: 0.9, s: 1.0 });
    // 木制过街天桥/藤架（南侧两楼之间 x=-58..-46）
    for (let i = 0; i < 5; i++) box('wood', 0.22, 0.22, 4.2, -58 + i * 3, 4.9, 21.5, 0, { solid: false, tile: 1.6 });
    box('wood', 13.5, 0.14, 1.4, -52, 5.1, 21.5, 0, { solid: false, tile: 1.4 });
    for (let i = 0; i < 12; i++) box('wood', 0.07, 0.85, 0.07, -58.6 + i * 1.15, 5.24, 22.15, 0, { solid: false });
    box('wood', 13.5, 0.08, 0.08, -52, 6.1, 22.15, 0, { solid: false });
    hangingCloth(-52, 6.15, 21.5, 7.5, 2.2, 'cloth2', 0);
    hangingCloth(-50.5, 6.1, 21.6, 3.2, 1.7, 'cloth3', 0);

    // 钟楼（老城西北地标）
    const tx = -93, tz = 15, tw = 6.5, th = 27;
    box('plasterbrick', tw, th, tw, tx, 0, tz, 0, { solid: true, tile: 3.0, map: 'bld' });
    box('concrete', tw + 0.8, 0.6, tw + 0.8, tx, 9, tz, 0, { solid: false });
    box('concrete', tw + 0.9, 0.7, tw + 0.9, tx, 18, tz, 0, { solid: false });
    // 四面拱窗（贴片式）
    for (const [ox, oz, ry] of [[0, -tw / 2 - 0.02, Math.PI], [0, tw / 2 + 0.02, 0], [tw / 2 + 0.02, 0, Math.PI / 2], [-tw / 2 - 0.02, 0, -Math.PI / 2]]) {
      for (const wy of [11.5, 20.5]) {
        const g = new THREE.PlaneGeometry(1.5, 2.6); g.rotateY(ry); g.translate(tx + ox, wy, tz + oz); pushBucket('dark', ni(g));
        // 拱顶半圆
        const h = new THREE.CircleGeometry(0.75, 12, 0, Math.PI); h.rotateY(ry); h.translate(tx + ox + (ry === 0 || ry === Math.PI ? 0 : 0), wy + 1.3, tz + oz + (ry === 0 || ry === Math.PI ? 0.002 : 0)); pushBucket('dark', h.toNonIndexed());
      }
    }
    // 钟面
    { const g = new THREE.CircleGeometry(1.05, 20); g.rotateY(0); g.translate(tx, 23.8, tz + tw / 2 + 0.03); pushBucket('awningA', ni(g));
      // BUILD 48：表盘内圈/外圈/指针分层各留 ≥1cm 深度间隔，消除 5mm 重叠闪面
      const g2 = new THREE.CircleGeometry(0.95, 20); g2.translate(tx, 23.8, tz + tw / 2 + 0.047); pushBucket('sand', g2.toNonIndexed());
      box('metalDark', 0.08, 0.8, 0.018, tx, 23.8, tz + tw / 2 + 0.066, 0, { solid: false }); box('metalDark', 0.6, 0.07, 0.018, tx + 0.25, 23.8, tz + tw / 2 + 0.066, 0, { solid: false }); }
    // 尖顶
    { const g = new THREE.ConeGeometry(tw * 0.78, 5.2, 4); g.rotateY(Math.PI / 4); g.translate(tx, th + 2.6, tz); pushBucket('corrugated', ni(g)); }
    // 底部小门（装饰）
    { const g = new THREE.PlaneGeometry(1.8, 2.8); g.translate(tx, 1.4, tz + tw / 2 + 0.02); pushBucket('dark', ni(g)); }

    // 西北角封闭的配电房
    hollowBlock({ x: -99, z: -2, w: 7, d: 8, h: 4.2, mat: 'concrete', roofMat: 'corrugated', faces: { E: { mat: 'concrete', openings: [{ x: 0, w: 1.4, h: 2.3, sill: 0, arch: false, pass: true }] } } });
  }

  // ============================================================
  //  塌陷住宅区（西南）
  // ============================================================
  {
    // 3 栋残破楼：用不等高墙体 + 楼板断裂制造废墟感
    function ruin(x, z, w, d, h, mat) {
      // 外框 L 形残墙
      const h1 = h, h2 = h * rr(0.45, 0.7), h3 = h * rr(0.3, 0.55);
      box(mat, w, h1, 0.45, x, 0, z - d / 2, 0, { solid: true, tile: 2.8 });
      box(mat, 0.45, h1, d * 0.55, x - w / 2, 0, z - d / 4, 0, { solid: true, tile: 2.8 });
      box(mat, 0.45, h2, d * 0.5, x - w / 2, 0, z + d / 4, 0, { solid: true, tile: 2.8 });
      box(mat, w * 0.6, h3, 0.45, x - w * 0.2, 0, z + d / 2, 0, { solid: true, tile: 2.8 });
      box(mat, 0.45, h3 * 0.8, d * 0.4, x + w / 2, 0, z - d * 0.3, 0, { solid: true, tile: 2.8 });
      // 断楼板
      const slabW = w * 0.55, slabD = d * 0.5, slabX = x - w * 0.15, slabY = h * 0.5, slabZ = z + d * 0.05;
      const g = new THREE.BoxGeometry(slabW, 0.28, slabD); g.rotateZ(0.06); g.rotateX(-0.22); g.translate(slabX, slabY, slabZ); pushBucket('concrete', ni(g));
      // 断楼板本身参与碰撞（按倾斜面分段贴合），不再用地面上的错误空气盒
      const nSl = 6;
      for (let k = 0; k < nSl; k++) {
        const zc = -slabD / 2 + slabD * (k + 0.5) / nSl, dz = slabD / nSl;
        const yc = slabY + zc * Math.sin(0.22);
        const ht = 0.14 * Math.cos(0.22) + (dz / 2) * Math.sin(0.22) + Math.sin(0.06) * slabW * 0.5 + 0.03;
        addObb(slabX, slabZ + zc * Math.cos(0.22), slabW / 2, dz * 0.5 * Math.cos(0.22), 0, yc - ht, yc + ht);
      }
      // 裸露钢筋
      for (let i = 0; i < 8; i++) box('rebar', 0.05, rr(0.8, 2.0), 0.05, x + rr(-w / 2, w / 2), rr(h2 * 0.6, h1), z + rr(-d / 2, d / 2), rr(0, 1), { solid: false });
      // 瓦砾堆
      for (let i = 0; i < 10; i++) box(i % 3 ? 'concrete' : 'plasterbrick', rr(0.6, 1.6), rr(0.25, 0.6), rr(0.6, 1.4), x + rr(-w * 0.6, w * 0.6), 0, z + rr(-d * 0.6, d * 0.6), rr(0, 3), { solid: true, tile: 1.8 });
      mapRects.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, kind: 'ruin' });
    }
    ruin(-88, 86, 16, 14, 8.5, 'white');
    ruin(-66, 91, 13, 11, 7.0, 'cream');
    ruin(-96, 66, 12, 12, 9.0, 'brick');
    // BUILD 49：删除原先 7 块相互穿叠、无碰撞的圆台“泥石流”模型；改成贴地塌陷坑与有碰撞的断裂楼板
    box('dark', 8.4, 0.035, 6.2, -76, 0.045, 82, 0.05, { solid: false, uv: false });
    for (const [sx, sz, sw, sd, ry, sy] of [[-77.8, 80.8, 2.6, 1.8, 0.22, 0.20], [-75.1, 81.6, 3.0, 1.7, -0.18, 0.26], [-77.1, 83.1, 2.4, 1.6, 0.34, 0.17], [-74.2, 83.4, 2.7, 1.5, -0.30, 0.22], [-76.2, 78.9, 2.3, 1.4, 0.12, 0.15]]) {
      box('concrete', sw, 0.24, sd, sx, 0.05, sz, ry, { solid: true, tile: 1.7 });
      // 断裂钢筋与碎块，视觉上收口但不阻挡行走
      box('rebar', 0.06, 0.42, 0.06, sx + sw * 0.32, 0.20 + sy, sz + sd * 0.18, ry * 1.3, { solid: false });
    }
    propQueue.push({ n: 'concrete_road_barrier', x: -78, z: 72, ry: 0.6, s: 1 });
    propQueue.push({ n: 'covered_car', x: -73, z: 94.5, ry: 0.7, s: 1.0 });
    propQueue.push({ n: 'dead_tree_trunk', x: -82, z: 79.5, ry: 0.4, s: 1 });
    propQueue.push({ n: 'dead_tree_trunk', x: -97, z: 95, ry: 1.2, s: 1.1 });
    propQueue.push({ n: 'Barrel_01', x: -92, z: 76, ry: 0.5, s: 1 });
    propQueue.push({ n: 'wooden_crate_01', x: -63, z: 82, ry: 0.3, s: 1.1 });
    propQueue.push({ n: 'old_military_crate', x: -59.5, z: 94.5, ry: 0.9, s: 1.05 });
    propQueue.push({ n: 'concrete_road_barrier', x: -60, z: 78.5, ry: 1.2, s: 1 });
  }

  // ============================================================
  //  高架断桥（东西走向，z≈-16，桥面 y=6.2，中段断裂）
  // ============================================================
  const BRIDGE_Y = 6.2, BRIDGE_Z = -16, BRIDGE_W = 7.0;
  {
    // 西段：x 8 → 50；东段：x 62 → 96；中间 50..62 断裂
    function deck(x0, x1, gap) {
      const w = x1 - x0, cx = (x0 + x1) / 2;
      // 桥面板（带两侧悬臂缘板）
      box('concrete', w, 0.52, BRIDGE_W, cx, BRIDGE_Y - 0.52, BRIDGE_Z, 0, { solid: true, tile: 3, map: 'bridge' });
      for (const dz of [-BRIDGE_W / 2 + 0.22, BRIDGE_W / 2 - 0.22]) box('concrete', w, 0.20, 0.46, cx, BRIDGE_Y - 0.70, BRIDGE_Z + dz, 0, { solid: false, tile: 2.4 });
      // 箱梁/工字梁：两道纵梁腹板 + 底板 + 横隔板（仰拍可见真实截面）
      for (const dz of [-2.25, 0, 2.25]) {
        box('concrete', w, 0.82, 0.30, cx, BRIDGE_Y - 1.34, BRIDGE_Z + dz, 0, { solid: false, tile: 2.6 });
        box('concrete', w, 0.16, dz === 0 ? 0.62 : 0.56, cx, BRIDGE_Y - 1.50, BRIDGE_Z + dz, 0, { solid: false, tile: 2.6 });
      }
      for (let x = x0 + 2.4; x < x1 - 1.2; x += 4.4) {
        box('concrete', 0.24, 0.74, BRIDGE_W - 1.2, x, BRIDGE_Y - 1.30, BRIDGE_Z, 0, { solid: false, tile: 2.2 });
        // 腹板外侧竖向肋/伸缩缝压条
        for (const dz of [-BRIDGE_W / 2 + 0.10, BRIDGE_W / 2 - 0.10]) box('trimDark', 0.20, 0.62, 0.06, x, BRIDGE_Y - 1.30, BRIDGE_Z + dz, 0, { solid: false, uv: false });
      }
      // 伸缩缝（横桥向深缝）
      for (let x = Math.ceil(x0 / 9) * 9; x < x1 - 1.5; x += 9) {
        box('trimDark', 0.14, 0.025, BRIDGE_W - 0.5, x, BRIDGE_Y + 0.028, BRIDGE_Z, 0, { solid: false, uv: false });
      }
      // 护栏：混凝土防撞墙（带压顶钢扶手与分段缝）+ 排水口
      const rail = (rx0, rx1, rz) => {
        const rw = rx1 - rx0, rcx = (rx0 + rx1) / 2;
        box('concrete', rw, 0.92, 0.32, rcx, BRIDGE_Y, rz, 0, { solid: true, tile: 2.4 });
        box('concrete', rw, 0.12, 0.42, rcx, BRIDGE_Y + 0.92, rz, 0, { solid: false, tile: 2.0 });
        // 顶部镀锌钢管扶手 + 立柱
        cyl('metalGal', 0.045, 0.045, rw, rcx, BRIDGE_Y + 1.34, rz, 0, 8, { solid: false });
        // 注意 cyl 轴线默认 Y，这里改用横放几何
      };
      const railRun = (rx0, rx1, rz) => {
        if (rx1 - rx0 < 0.4) return;
        const rw = rx1 - rx0, rcx = (rx0 + rx1) / 2;
        box('concrete', rw, 0.86, 0.32, rcx, BRIDGE_Y, rz, 0, { solid: true, tile: 2.4 });
        box('concrete', rw, 0.13, 0.44, rcx, BRIDGE_Y + 0.86, rz, 0, { solid: false, tile: 2.0 });
        const tube = new THREE.CylinderGeometry(0.045, 0.045, rw, 8); tube.rotateZ(Math.PI / 2); tube.translate(rcx, BRIDGE_Y + 1.34, rz); pushBucket('metalGal', ni(tube));
        for (let px = Math.ceil(rx0 / 3.2) * 3.2; px <= rx1 + 0.01; px += 3.2) box('metalDark', 0.07, 0.48, 0.07, px, BRIDGE_Y + 0.94, rz, 0, { solid: false, uv: false });
        for (let px = rx0 + 1.8; px < rx1; px += 2.4) box('trimDark', 0.38, 0.10, 0.045, px, BRIDGE_Y + 0.06, rz + (rz > BRIDGE_Z ? 0.17 : -0.17), 0, { solid: false, uv: false });
      };
      railRun(x0, x1, BRIDGE_Z - BRIDGE_W / 2 + 0.16);
      if (gap) {
        const [g0, g1] = gap;
        if (g0 > x0) railRun(x0, g0, BRIDGE_Z + BRIDGE_W / 2 - 0.16);
        if (g1 < x1) railRun(g1, x1, BRIDGE_Z + BRIDGE_W / 2 - 0.16);
      } else railRun(x0, x1, BRIDGE_Z + BRIDGE_W / 2 - 0.16);
      // 路面沥青铺装 + 磨损白线
      plane('asphalt', w - 0.6, BRIDGE_W - 0.75, cx, BRIDGE_Y + 0.012, BRIDGE_Z, -Math.PI / 2, 0, 0, { tile: 4.5 });
      for (let x = x0 + 1.2; x < x1 - 1; x += 3.4) box('paintW', 1.6, 0.012, 0.14, x, BRIDGE_Y + 0.03, BRIDGE_Z, 0, { solid: false, uv: false });
    }
    const STAIR_Z = -10.2;
    deck(8, 50, [15.2, 19.8]); deck(62, 96, [79.6, 84.2]);
    // 桥墩（自动勒脚/墙根潮渍/AO + 柱头盖梁/倒角/水渍）
    for (const px of [16, 32, 46, 66, 80, 92]) {
      box('concrete', 1.5, BRIDGE_Y - 0.55, 4.8, px, 0, BRIDGE_Z, 0, { solid: true, tile: 3 });
      box('concrete', 2.05, 0.55, 5.3, px, BRIDGE_Y - 1.05, BRIDGE_Z, 0, { solid: false, tile: 2.5 });
      box('concrete', 1.9, 0.32, 5.1, px, 0, BRIDGE_Z, 0, { solid: false, tile: 2.5 });
      // BUILD 63：原 0.08×4.3m 深色大面片在背光面像一扇纯黑门；改为 3 道窄伸缩缝暗槽（两侧面）
      for (const dz of [-1.55, 0, 1.55]) {
        box('trimDark', 0.055, BRIDGE_Y - 2.0, 0.085, px - 0.762, 0.35, BRIDGE_Z + dz, 0, { solid: false, uv: false });
        box('trimDark', 0.055, BRIDGE_Y - 2.0, 0.085, px + 0.762, 0.35, BRIDGE_Z + dz, 0, { solid: false, uv: false });
      }
      decalPlane(px < 50 ? 'H-07' : 'H-08', 2.2, 0.7, px, 3.4, BRIDGE_Z + 2.44, 0, { color: '#3a332a', size: 60, wear: 0.2 });
    }
    // 断口：工字梁断端 + 垂落弯曲钢筋（TubeGeometry 曲线）+ 坍落碎块（靠近断口、不再悬浮乱飞）
    const rebarCurve = (pts, r = 0.028) => {
      const cv = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(q[0], q[1], q[2])));
      const tg = new THREE.TubeGeometry(cv, 10, r, 5, false); pushBucket('rebar', ni(tg));
    };
    for (const [gx, dir] of [[50, 1], [62, -1]]) {
      // 露出的箱梁/工字梁断头
      for (const dz of [-2.25, 0, 2.25]) {
        box('concrete', 0.85, 0.72, 0.28, gx + dir * 0.32, BRIDGE_Y - 1.36, BRIDGE_Z + dz, 0, { solid: false, tile: 2.0 });
        box('trimDark', 0.10, 0.54, 0.18, gx + dir * 0.78, BRIDGE_Y - 1.28, BRIDGE_Z + dz, 0, { solid: false, uv: false });
      }
      // 有序弯曲外露钢筋（上下两层，从板端/梁端弯出后自然下垂）
      for (let i = 0; i < 14; i++) {
        const bz = BRIDGE_Z - 3.0 + (i / 13) * 6.0;
        const top = i % 3 !== 0, out = 0.22 + rr(0.10, 0.46), drop = rr(0.32, 0.82), sway = rr(-0.14, 0.14);
        const y0 = BRIDGE_Y + (top ? -0.04 : -0.58), z0 = bz;
        rebarCurve([[gx + dir * 0.18, y0, z0], [gx + dir * (0.30 + out * 0.45), y0 + 0.04 + rr(0, 0.05), z0 + sway * 0.4], [gx + dir * (0.26 + out * 0.86), y0 - drop * 0.46, z0 + sway], [gx + dir * (0.20 + out), y0 - drop, z0 + sway * 1.25]], i % 4 === 0 ? 0.022 : 0.017);
      }
      // 梁底弯筋束
      for (let i = 0; i < 5; i++) rebarCurve([[gx + dir * 0.5, BRIDGE_Y - 1.46, BRIDGE_Z - 2.2 + i * 1.1], [gx + dir * 0.88, BRIDGE_Y - 1.54, BRIDGE_Z - 2.15 + i * 1.15], [gx + dir * 1.02, BRIDGE_Y - 1.98, BRIDGE_Z - 2.08 + i * 1.2], [gx + dir * 0.98, BRIDGE_Y - 2.46, BRIDGE_Z - 2.02 + i * 1.24]], 0.022);
      // 坍落碎块（贴着断口向下递减，模拟刚断裂的挂块）
      for (let i = 0; i < 10; i++) {
        const t = i / 9;
        const bw = rr(0.55, 1.15), bh = rr(0.28, 0.46), bd = rr(0.8, 1.8), rz = dir * rr(0.42, 1.05), rx = rr(-0.16, 0.16);
        const bx = gx + dir * rr(0.45, 1.35), by = BRIDGE_Y - rr(0.38, 1.65) - t * 0.45, bz = BRIDGE_Z + rr(-2.5, 2.5);
        const g = new THREE.BoxGeometry(bw, bh, bd);
        g.rotateZ(rz); g.rotateX(rx); g.translate(bx, by, bz);
        pushBucket('concrete', ni(g));
        const ey = (bh / 2) * Math.cos(rz) + (bw / 2) * Math.abs(Math.sin(rz)) + (bd / 2) * Math.abs(Math.sin(rx));
        addObb(bx, bz, (bw / 2) * Math.cos(rz) + (bh / 2) * Math.abs(Math.sin(rz)), (bd / 2) * Math.cos(rx) + (bh / 2) * Math.abs(Math.sin(rx)), 0, by - ey, by + ey);
      }
      // 断口处护栏断头弯钢
      for (const rz of [BRIDGE_Z - BRIDGE_W / 2 + 0.18, BRIDGE_Z + BRIDGE_W / 2 - 0.18]) {
        rebarCurve([[gx - dir * 0.3, BRIDGE_Y + 1.34, rz], [gx + dir * 0.34, BRIDGE_Y + 1.30, rz], [gx + dir * 0.68, BRIDGE_Y + 1.02, rz + 0.05], [gx + dir * 0.76, BRIDGE_Y + 0.62, rz + 0.08]], 0.032);
      }
    }
    // 西端楼梯：台阶自 x 9.2 向东升高 24 级至 y=6.2，位于桥南侧（z=-10.2），顶部通过平台接桥面缺口
    {
      const steps = 24, rise = BRIDGE_Y / steps, dep = 0.30, sx0 = 9.2, zc = STAIR_Z, sw = 2.4;
      for (let i = 0; i < steps; i++) box('concrete', dep + 0.05, rise, sw, sx0 + i * dep, i * rise, zc, 0, { solid: true, tile: 2 });
      const lx = sx0 + steps * dep + 1.55;
      box('concrete', 3.4, 0.3, 4.2, lx, BRIDGE_Y - 0.3, -10.6, 0, { solid: true, tile: 2.4 });
      for (let i = 0; i < 8; i++) box('metalDark', 0.06, 1.0, 0.06, sx0 + i * 0.95, i * 0.86, zc - sw / 2 + 0.05, 0, { solid: true });
      const rail = new THREE.BoxGeometry(7.8, 0.07, 0.07); rail.rotateZ(Math.atan2(BRIDGE_Y, 7.2)); rail.translate(sx0 + 3.6, BRIDGE_Y / 2 + 0.95, zc - sw / 2 + 0.05); pushBucket('metalDark', ni(rail));
    }
    // 东端楼梯：自 x 90.2 向西下行
    {
      const steps = 24, rise = BRIDGE_Y / steps, dep = 0.30, sx0 = 90.2, zc = STAIR_Z, sw = 2.4;
      for (let i = 0; i < steps; i++) box('concrete', dep + 0.05, rise, sw, sx0 - i * dep, i * rise, zc, 0, { solid: true, tile: 2 });
      const lx = sx0 - steps * dep - 1.55;
      box('concrete', 3.4, 0.3, 4.2, lx, BRIDGE_Y - 0.3, -10.6, 0, { solid: true, tile: 2.4 });
      for (let i = 0; i < 8; i++) box('metalDark', 0.06, 1.0, 0.06, sx0 - i * 0.95, i * 0.86, zc - sw / 2 + 0.05, 0, { solid: true });
      const rail = new THREE.BoxGeometry(7.8, 0.07, 0.07); rail.rotateZ(-Math.atan2(BRIDGE_Y, 7.2)); rail.translate(sx0 - 3.6, BRIDGE_Y / 2 + 0.95, zc - sw / 2 + 0.05); pushBucket('metalDark', ni(rail));
    }
    // 桥下：被遗弃的卡车/掩体
    propQueue.push({ n: 'covered_car', x: 36, z: -18.5, ry: 1.5, s: 1.05 });
    propQueue.push({ n: 'covered_car', x: 72, z: -14.5, ry: 1.65, s: 1.05 });
    propQueue.push({ n: 'concrete_road_barrier', x: 27, z: -12.2, ry: 1.5, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: 44, z: -19, ry: 1.5, s: 1 });
    propQueue.push({ n: 'old_military_crate', x: 58, z: -15, ry: 0.6, s: 1.2 });
    propQueue.push({ n: 'wooden_crate_01', x: 59.4, z: -17.2, ry: 0.2, s: 1.1 });
    // 断桥两端桥面上的掩体
    propQueue.push({ n: 'concrete_road_barrier', x: 44, z: -16, ry: 0.05, s: 0.75, y: BRIDGE_Y });
    propQueue.push({ n: 'old_military_crate', x: 66, z: -16, ry: 0.3, s: 0.9, y: BRIDGE_Y });
  }

  // ============================================================
  //  集装箱码头（东北）
  // ============================================================
  const CONT_MATS = ['cgreen', 'cred', 'cblue', 'cochre', 'cgrey'];
  const CONT_LABELS = ['TIDE', '锈潮物流', 'HX-704', 'DANGER', 'TIDE 港务', 'NO.31'];
  function container(x, z, ry, ci, y = 0, label = -1) {
    const cw = 6.058, ch = 2.591, cd = 2.438;
    const key = CONT_MATS[((ci % CONT_MATS.length) + CONT_MATS.length) % CONT_MATS.length];
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const lx = (px, pz) => [x + px * cs + pz * sn, z - px * sn + pz * cs];
    const addGeo = (g, mat = key) => { if (ry) g.rotateY(ry); g.translate(x, y, z); pushBucket(mat, ni(g)); };
    const lbox = (w, h, d, px, py, pz, mat = key, tile = 2.0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (TEXDEF[mat]) uvBox(g, w, h, d, tile);
      g.translate(px, py + h / 2, pz); addGeo(g, mat);
    };
    // 碰撞与新小地图矩形
    const hx = (cw * Math.abs(cs) + cd * Math.abs(sn)) / 2, hz = (cw * Math.abs(sn) + cd * Math.abs(cs)) / 2;
    addObb(x, z, cw / 2, cd / 2, ry, y, y + ch);
    mapRects.push({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, kind: 'cont', ry });
    // 内芯（挡住缝隙，不参与外表面）
    { const g = new THREE.BoxGeometry(cw - 0.30, ch - 0.20, cd - 0.34); g.translate(0, ch / 2, 0); addGeo(g, key); }
    // 顶板
    lbox(cw - 0.30, 0.05, cd - 0.30, 0, ch - 0.07, 0, key, 1.8);
    // 四角立柱 / 上下边梁（与箱体同色漆面）
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) lbox(0.16, ch, 0.16, sx * (cw / 2 - 0.08), 0, sz * (cd / 2 - 0.08));
    for (const sz of [-1, 1]) { lbox(cw - 0.32, 0.15, 0.13, 0, ch - 0.15, sz * (cd / 2 - 0.065)); lbox(cw - 0.32, 0.18, 0.16, 0, 0, sz * (cd / 2 - 0.08)); }
    for (const sx of [-1, 1]) { lbox(0.13, 0.15, cd - 0.32, sx * (cw / 2 - 0.065), ch - 0.15, 0); lbox(0.16, 0.18, cd - 0.32, sx * (cw / 2 - 0.08), 0, 0); }
    // 角件（深色铸钢块）
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const py of [0, ch - 0.12]) lbox(0.175, 0.12, 0.175, sx * (cw / 2 - 0.0875), py, sz * (cd / 2 - 0.0875), 'metalDark', 1.4);
    // 四面真实梯形波纹钢板
    const wallW = cw - 0.30, wallH = ch - 0.32, wallY = 0.165, ridgeH = 0.085;
    const zBase = cd / 2 - 0.025 - ridgeH;
    { const g = makeCorrugatedPanel(wallW, wallH, ridgeH, 0.27); g.translate(0, wallY, zBase); addGeo(g); }
    { const g = makeCorrugatedPanel(wallW, wallH, ridgeH, 0.27); g.rotateY(Math.PI); g.translate(0, wallY, -zBase); addGeo(g); }
    const endW = cd - 0.30, endD = 0.075, xBase = cw / 2 - 0.025 - endD;
    { const g = makeCorrugatedPanel(endW, wallH, endD, 0.22); g.rotateY(Math.PI / 2); g.translate(xBase, wallY, 0); addGeo(g); }
    { const g = makeCorrugatedPanel(endW, wallH, endD, 0.22); g.rotateY(-Math.PI / 2); g.translate(-xBase, wallY, 0); addGeo(g); }
    // BUILD 63：集装箱落地勒脚 + 接地 AO（仅落地箱体）
    if (y <= 0.1) {
      const aog = new THREE.PlaneGeometry(cw + 2.0, cd + 2.0); aog.rotateX(-Math.PI / 2); aog.rotateY(ry); aog.translate(x, Math.max(y, 0.052) + 0.03, z); pushBucket('groundAO', ni(aog));
      const plg = new THREE.BoxGeometry(cw + 0.14, 0.20, cd + 0.14); uvBox(plg, cw + 0.14, 0.2, cd + 0.14, 1.3); plg.rotateY(ry); plg.translate(x, Math.max(y, 0.052) + 0.10, z); pushBucket('trimDark', ni(plg));
    }
    // 门端（+X）：中缝、锁杆、锁扣、把手、铰链
    lbox(0.036, wallH + 0.03, 0.06, cw / 2 - 0.030, wallY - 0.015, 0, 'metalDark', 1.4);
    for (const rz of [-0.88, -0.34, 0.34, 0.88]) {
      const w = lx(cw / 2 + 0.012, rz);
      cyl('metalGal', 0.027, 0.027, ch - 0.30, w[0], y + 0.15, w[1], 6);
      lbox(0.07, 0.075, 0.11, cw / 2 + 0.006, 0.21, rz, 'metalGal', 1.2);
      lbox(0.07, 0.075, 0.11, cw / 2 + 0.006, ch - 0.31, rz, 'metalGal', 1.2);
      lbox(0.055, 0.075, 0.30, cw / 2 + 0.045, 1.02, rz + (rz > 0 ? -0.12 : 0.12), 'metalGal', 1.2);
    }
    for (const sz of [-1, 1]) for (const py of [0.30, 1.12, 1.94]) lbox(0.09, 0.15, 0.085, cw / 2 + 0.004, py, sz * (cd / 2 - 0.25), 'metalDark', 1.2);
    // 做旧箱号 / 港务标识（小尺寸、磨损更重）
    if (label >= 0 || rnd() < 0.46) {
      const txt = CONT_LABELS[(label >= 0 ? label : ri(0, CONT_LABELS.length - 1)) % CONT_LABELS.length];
      const isCn = /[\u4e00-\u9fa5]/.test(txt), isWarn = txt === 'DANGER';
      const w = isCn ? 1.72 : 1.36, h = isCn ? 0.46 : 0.40;
      for (const side of [-1, 1]) {
        const [dx, dz] = lx(-side * 0.92, side * (cd / 2 + 0.012));
        decalPlane(txt, w, h, dx, y + 1.72, dz, ry + (side > 0 ? 0 : Math.PI), { color: isWarn ? '#bd5839' : '#d6cfbb', size: isCn ? 42 : 52, wear: 0.52 });
      }
    }
  }
  {
    // 堆场行：沿 x 方向排布，留出 5m 通道
    const rows = [-38, -48, -60, -72, -84, -95];
    for (let r = 0; r < rows.length; r++) {
      const z = rows[r];
      for (let c = 0; c < 4; c++) {
        const x = 30 + c * 15.5 + (r % 2 ? 3 : 0);
        const ci = ri(0, 4);
        container(x, z, 0, ci, 0, ri(0, 5));
        if (rnd() < 0.42) container(x + rr(-0.15, 0.15), z + rr(-0.08, 0.08), rr(-0.04, 0.04), ri(0, 4), 2.61, ri(0, 5));
        if (rnd() < 0.08) container(x, z, 0, ri(0, 4), 5.24);
      }
      // 每行之间放一些横放的箱体制造转角/掩体
      if (r % 2 === 0) container(23.5, z - 4.8, Math.PI / 2, ri(0, 4), 0);
      else container(88.5, z - 4.5, Math.PI / 2, ri(0, 4), 0);
    }
    // 入口处独立集装箱（靠近高架桥）
    container(18.5, -28.5, 0.0, 2, 0, 1); container(25.5, -28.5, 0.0, 1, 0, 0);
    container(19, -31, Math.PI / 2, 3, 0, 2);
    container(56, -27.5, 0, 0, 0, 0); container(55.5, -30.5, 0, 4, 0, 1);

    // 龙门吊 TIDE（集装箱码头地标，横跨堆场）
    {
      const gz = -42, gx1 = 34, gx2 = 74, gh = 21;
      const legLen = Math.hypot(gh, 4.2), tilt = Math.atan2(4.2, gh);
      for (const gx of [gx1, gx2]) {
        for (const dz of [-1, 1]) {
          const leg = new THREE.BoxGeometry(0.95, legLen, 0.95);
          leg.rotateX(dz * tilt);
          leg.translate(gx, gh / 2, gz - dz * 2.1);
          pushBucket('steelPaint', ni(leg));
          // 底脚
          box('steelPaint', 2.1, 0.9, 2.6, gx, 0, gz - dz * 4.2, 0, { solid: true, tile: 2.5 });
        }
        // 横梁（连接两侧腿）
        box('steelPaint', 0.7, 0.7, 8.2, gx, 8.4, gz, 0, { solid: false, tile: 2.5 });
        box('steelPaint', 0.6, 0.6, 3.2, gx, 15.2, gz, 0, { solid: false, tile: 2.5 });
        // 斜撑（X 形，在侧立面）
        for (const dz of [-1, 1]) {
          const br = new THREE.BoxGeometry(0.35, 8.6, 0.35); br.rotateX(dz * 0.72); br.translate(gx, 12.0, gz - dz * 1.6); pushBucket('steelPaint', ni(br));
        }
      }
      // 主梁（双梁 + 下方钢桁架）+ 顶部检修走道/护栏
      const spanL = gx2 - gx1 + 13, spanC = (gx1 + gx2) / 2;
      for (const dz of [-1.7, 1.7]) {
        box('steelPaint', spanL, 1.6, 1.25, spanC, gh - 0.7, gz + dz, 0, { solid: true, tile: 2.5 });
        // 下弦杆
        box('steelPaint', spanL, 0.34, 0.42, spanC, gh - 3.0, gz + dz, 0, { solid: false, tile: 2.5 });
        // 钢桁架斜腹杆 + 竖腹杆（每 3.2m 一节，打破实心盒观感）
        for (let k = 0; k < 15; k++) {
          const bx0 = gx1 - 5.5 + k * (spanL / 15), bx1 = bx0 + spanL / 15;
          box('steelPaint', 0.24, 0.24, 0.55, bx0, gh - 2.95, gz + dz, 0, { solid: false, tile: 2.0 });
          const diagLen = Math.hypot(bx1 - bx0, 1.55);
          const dg = new THREE.BoxGeometry(diagLen, 0.22, 0.30);
          dg.rotateZ((k % 2 ? 1 : -1) * Math.atan2(1.55, bx1 - bx0));
          dg.translate((bx0 + bx1) / 2, gh - 2.15, gz + dz);
          pushBucket('steelPaint', ni(dg));
        }
        // 梁端节点螺栓板 + 铆钉列
        for (let k = 0; k < 7; k++) {
          const px = gx1 - 4.5 + k * (spanL - 3) / 6;
          for (const dy of [gh - 0.35, gh - 1.55, gh - 2.85]) for (const off of [-0.34, 0.34]) box('metalGal', 0.16, 0.16, 0.08, px + off, dy, gz + dz + (dz > 0 ? 0.68 : -0.68), 0, { solid: false, uv: false });
          box('metalDark', 0.72, 0.52, 0.12, px, gh - 1.12, gz + dz + (dz > 0 ? 0.66 : -0.66), 0, { solid: false, uv: false });
        }
      }
      // 顶部走道板 + 外侧护栏（立柱 + 双层横杆 + 踢脚板）
      box('steelPaint', spanL, 0.22, 4.6, spanC, gh + 0.78, gz, 0, { solid: true, tile: 2.5 });
      box('grate', spanL - 0.6, 0.06, 0.95, spanC, gh + 1.0, gz + 2.45, 0, { solid: false, tile: 1.4 });
      box('steelPaint', spanL, 0.20, 0.07, spanC, gh + 1.16, gz + 2.94, 0, { solid: false, tile: 2.5 });
      for (let k = 0; k <= 18; k++) {
        const px = gx1 - 6 + k * spanL / 18;
        box('metalDark', 0.075, 1.12, 0.075, px, gh + 1.0, gz + 2.92, 0, { solid: false, uv: false });
      }
      for (const ry2 of [gh + 1.55, gh + 2.10]) box('metalDark', spanL, 0.065, 0.065, spanC, ry2, gz + 2.92, 0, { solid: false, uv: false });
      // 主梁之间的端横梁
      for (const gx of [gx1 - 6, gx2 + 6, (gx1 + gx2) / 2]) box('steelPaint', 0.5, 0.6, 4.6, gx, gh - 0.3, gz, 0, { solid: true, tile: 2.5 });
      // 吊车小车（带走轮/司机室/检修平台）+ 吊具 + 吊着的集装箱
      box('steelPaint', 3.4, 0.42, 4.4, 48, gh + 1.02, gz, 0, { solid: true, tile: 2.0 });
      for (const sx2 of [-1, 1]) box('steelPaint', 0.26, 3.05, 0.5, 48 + sx2 * 1.5, gh - 1.95, gz, 0, { solid: false, tile: 2.0 });
      for (const wx of [-1.15, 1.15]) for (const wz of [-1.45, 1.45]) {
        const wg = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12); wg.rotateZ(Math.PI / 2); wg.translate(48 + wx, gh + 1.12, gz + wz); pushBucket('metalDark', ni(wg));
      }
      box('steelPaint', 2.4, 1.35, 2.9, 48, gh - 1.95, gz, 0, { solid: true, tile: 2.0 });
      box('metalDark', 1.1, 1.05, 0.9, 49.1, gh - 1.75, gz + 2.0, 0, { solid: false, uv: false }); // 司机室
      box('emissive', 0.82, 0.52, 0.04, 49.1, gh - 1.45, gz + 2.46, 0, { solid: false, uv: false });
      // 4 根主起升钢丝绳（加粗金属绳 + 绳夹，明确连接小车与吊具横梁）
      for (const dx of [-1.1, 1.1]) for (const dz of [-0.85, 0.85]) {
        cyl('metalGal', 0.045, 0.045, 6.15, 48 + dx, gh - 8.05, gz + dz, 8);
        box('metalDark', 0.16, 0.22, 0.16, 48 + dx, gh - 2.55, gz + dz, 0, { solid: false, uv: false }); // 滑轮组
      }
      // 吊具横梁（黄黑警示涂装感钢梁）+ 4 个旋锁短吊带连接集装箱角件
      box('steelPaint', 3.0, 0.34, 3.05, 48, gh - 9.05, gz, 0, { solid: false, tile: 1.6 });
      box('paintY', 2.6, 0.08, 0.34, 48, gh - 8.80, gz + 1.50, 0, { solid: false, uv: false });
      box('paintY', 2.6, 0.08, 0.34, 48, gh - 8.80, gz - 1.50, 0, { solid: false, uv: false });
      for (const dx of [-1.08, 1.08]) for (const dz of [-0.86, 0.86]) {
        box('metalDark', 0.10, 0.28, 0.10, 48 + dx, gh - 9.32, gz + dz, 0, { solid: false, uv: false });
        box('metalGal', 0.17, 0.12, 0.17, 48 + dx, gh - 9.42, gz + dz, 0, { solid: false, uv: false });
      }
      container(48, gz, 0, 3, gh - 9.45 - 2.6);
      // TIDE 招牌（朝南，从出生点方向可见）
      box('metalDark', 12.5, 3.2, 0.25, (gx1 + gx2) / 2, gh - 3.6, gz + 2.55, 0, { solid: true, uv: false });
      decalPlane('TIDE 港务', 11.4, 2.5, (gx1 + gx2) / 2, gh - 2.0, gz + 2.7, 0, { color: '#e8e2d0', size: 92 });
      decalPlane('TIDE', 10.5, 2.6, (gx1 + gx2) / 2, gh - 2.0, gz - 2.7, Math.PI, { color: '#e8e2d0', size: 100 });
      // 航标灯
      box('lampRed', 0.3, 0.3, 0.3, (gx1 + gx2) / 2, gh + 2.2, gz + 2.9, 0, { solid: false });
      // 楼梯塔（爬梯）
      for (let i = 0; i < 8; i++) box('steelPaint', 1.1, 0.08, 0.5, gx2 + 0.75, 2.2 + i * 0.62, gz + 4.2 + (i % 2) * 0.3, 0, { solid: false, tile: 2 });
    }

    // 码头办公楼（可进入）
    hollowBlock({ x: 82, z: -78, w: 13, d: 10, h: 4.6, mat: 'concrete', roofMat: 'concrete', faces: {
      W: { mat: 'cream', openings: [{ x: -1, w: 1.6, h: 2.4, sill: 0, arch: false, pass: true }, ...wins(10, 2, { w: 1.2, h: 1.3, sill: 1.3, arch: false, count: 2 })].filter((o, i, a) => i === 0 || Math.abs(o.x + 1) > 1.6) },
      S: { mat: 'cream', openings: wins(13, 3, { w: 1.2, h: 1.3, sill: 1.3, arch: false }) },
      E: { mat: 'concrete', openings: wins(10, 2, { w: 1.0, h: 1.2, sill: 1.4, arch: false }) },
      N: { mat: 'concrete', openings: wins(13, 2, { w: 1.0, h: 1.2, sill: 1.4, arch: false }) },
    }});
    decalPlane('港务调度', 3.6, 0.9, 82, 4.0, -72.80, 0, { color: '#d8cfb8', size: 66 });
    box('wood', 4.0, 1.0, 0.9, 80, 0.05, -76.5, 0.1, { solid: true, tile: 1.3 });
    crateStack(85.5, -80, 2, 0.9);
    roofClutter(82, -78, 4.94, 13, 10, ['ac', 'dish']);

    // 堆场里的道具
    propQueue.push({ n: 'concrete_road_barrier', x: 28, z: -52, ry: 0.05, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: 56, z: -65.5, ry: 1.55, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: 70, z: -88, ry: 0.1, s: 1 });
    propQueue.push({ n: 'old_military_crate', x: 42, z: -54, ry: 0.4, s: 1.15 });
    propQueue.push({ n: 'old_military_crate', x: 43.3, z: -55, ry: 0.9, s: 1.0 });
    propQueue.push({ n: 'Barrel_01', x: 60, z: -78, ry: 0.4, s: 1 });
    propQueue.push({ n: 'barrel_03', x: 61, z: -78.8, ry: 1.2, s: 1 });
    propQueue.push({ n: 'Barrel_01', x: 61.2, z: -77.7, ry: 2.0, s: 1 });
    propQueue.push({ n: 'portable_generator', x: 30, z: -90, ry: 0.2, s: 1.05 });
    propQueue.push({ n: 'flood_lights', x: 24, z: -33, ry: 0.4, s: 1.0 });
    propQueue.push({ n: 'flood_lights', x: 64, z: -63.5, ry: 2.6, s: 1.0 });
    propQueue.push({ n: 'street_lamp_01', x: 12, z: -30, ry: 0, s: 1.0 });
    propQueue.push({ n: 'street_lamp_01', x: 50, z: -32, ry: 0, s: 1.0 });
    propQueue.push({ n: 'street_lamp_01', x: 96, z: -32, ry: 0, s: 1.0 });
    propQueue.push({ n: 'covered_car', x: 28, z: -70, ry: 0.2, s: 1.0 });
    propQueue.push({ n: 'wooden_crate_01', x: 78, z: -64, ry: 0.3, s: 1.15 });
    propQueue.push({ n: 'wooden_crate_01', x: 76.6, z: -63.4, ry: 0.9, s: 1.0 });

    // 码头边大型仓库（可进入：东侧 + 南侧两个大门）
    const wx = 22, wz = -88, ww = 24, wd = 26, wh = 8.2;
    hollowBlock({ x: wx, z: wz, w: ww, d: wd, h: wh, mat: 'corrugated', roofMat: 'corrugated', faces: {
      N: { mat: 'corrugated', openings: wins(ww, 3, { w: 1.8, h: 1.4, sill: 4.6, arch: false }) },
      S: { mat: 'corrugated', openings: [{ x: -3, w: 5.0, h: 4.6, sill: 0, arch: false, pass: true }, { x: 4.5, w: 5.0, h: 4.6, sill: 0, arch: false, pass: true }] },
      E: { mat: 'corrugated', openings: [{ x: 2, w: 5.0, h: 4.6, sill: 0, arch: false, pass: true }, ...wins(wd, 3, { w: 1.8, h: 1.4, sill: 4.8, arch: false })].filter((o, i) => i === 0 || Math.abs(o.x - 2) > 3) },
      W: { mat: 'corrugated', openings: wins(wd, 3, { w: 1.8, h: 1.4, sill: 4.8, arch: false }) },
    }});
    decalPlane('TIDE · 03 号仓', 10, 1.8, wx, 6.6, wz + wd / 2 + 0.2, 0, { color: '#d9d2bd', size: 78 });
    // 仓库内货架/木箱/油桶（BUILD 66 1.6：避开南侧两个大门与东门视线走廊，改为开放式镀锌钢货架；
    // 不再把高大深色实心箱体正对门洞摆放，门洞内沿保持通透干净，无竖向黑条遮挡）
    {
      const rackSpots = [[-9.2, -8.0, 2.5, 2.4], [-9.2, -1.6, 2.6, 2.8], [-9.2, 5.2, 2.5, 2.5], [0.72, -8.2, 2.05, 2.7], [0.72, -0.6, 2.05, 2.9], [0.72, 5.4, 2.05, 2.5], [9.0, -8.6, 2.4, 2.6], [9.0, 5.6, 2.4, 2.4]];
      for (const [sx, sz, rw, hh] of rackSpots) {
        const cx = wx + sx, cz = wz + sz, ry = 0.04;
        for (const px of [-1, 1]) for (const pz of [-1, 1]) box('metalGal', 0.075, hh, 0.075, cx + px * (rw / 2 - 0.06), 0.05, cz + pz * 0.40, ry, { solid: false, uv: false });
        for (let lv = 0; lv < 4; lv++) {
          const yy = 0.11 + lv * (hh - 0.30) / 3.2;
          box('metalGal', rw, 0.055, 0.88, cx, yy, cz, ry, { solid: false, uv: false });
          if (lv < 3) {
            const nCrate = 2 + ((lv + (sx > 0 ? 1 : 0)) & 1);
            for (let ci = 0; ci < nCrate; ci++) {
              const bw = rw / (nCrate + 0.55), bx = cx - rw * 0.40 + (ci + 0.5) * (rw * 0.80 / nCrate);
              box(ci % 2 ? 'pbrick' : 'wood', bw * 0.86, 0.34 + ((ci + lv) % 3) * 0.06, 0.56, bx, yy + 0.055, cz + (ci % 2 ? 0.08 : -0.06), ry + (ci - 0.5) * 0.08, { solid: false, tile: 1.2 });
            }
          }
        }
        box('metalDark', rw, 0.06, 0.92, cx, 0.05, cz, ry, { solid: true, uv: false });
      }
    }
    crateStack(wx + 8, wz + 6, 3, 1.2); crateStack(wx + 9.5, wz - 4, 2, 1.1);
    propQueue.push({ n: 'portable_generator', x: wx - 8.5, z: wz + 8, ry: 0.4, s: 1.05 });
    propQueue.push({ n: 'Barrel_01', x: wx + 9.5, z: wz + 9.5, ry: 0.1, s: 1 });
    propQueue.push({ n: 'barrel_03', x: wx + 8.8, z: wz + 10.3, ry: 0.8, s: 1 });
    propQueue.push({ n: 'flood_lights', x: wx, z: wz + 2, ry: 1.2, s: 0.8 });

    // 港口远景：巨型岸桥 + 货轮剪影（东北外海方位，纯装饰）
    const farMat = new THREE.MeshStandardMaterial({ color: 0x5f6a70, roughness: 0.9, metalness: 0.2 });
    const fg = [];
    const addFar = (g, x, y, z) => { g.translate(x, y, z); fg.push(ni(g)); };
    for (const [cx, cz] of [[150, -140], [185, -125]]) {
      addFar(new THREE.BoxGeometry(4, 58, 4), cx, 29, cz); addFar(new THREE.BoxGeometry(4, 58, 4), cx, 29, cz + 16);
      addFar(new THREE.BoxGeometry(4, 46, 4), cx + 12, 23, cz); addFar(new THREE.BoxGeometry(4, 46, 4), cx + 12, 23, cz + 16);
      addFar(new THREE.BoxGeometry(64, 5, 6), cx + 14, 55, cz + 8);
      addFar(new THREE.BoxGeometry(2, 30, 2), cx + 40, 42, cz + 8);
    }
    addFar(new THREE.BoxGeometry(120, 16, 26), 190, 4, -175);
    addFar(new THREE.BoxGeometry(36, 18, 20), 168, 20, -176);
    const farMesh = new THREE.Mesh(BGU.mergeGeometries(fg, false), farMat); farMesh.frustumCulled = false; scene.add(farMesh);
  }

  // ============================================================
  //  西港仓库区（西北）
  // ============================================================
  {
    // 大仓库 W1（可进入，南侧+东侧开口）
    const wx = -60, wz = -78, ww = 28, wd = 28, wh = 8.8;
    hollowBlock({ x: wx, z: wz, w: ww, d: wd, h: wh, mat: 'corrugated', roofMat: 'corrugated', interior: false, faces: {
      S: { mat: 'corrugated', openings: [{ x: -7, w: 5.2, h: 4.8, sill: 0, arch: false, pass: true }, { x: 2, w: 5.2, h: 4.8, sill: 0, arch: false, pass: true }, ...wins(ww, 3, { w: 1.8, h: 1.4, sill: 5.2, arch: false, count: 3 }).filter(o => Math.abs(o.x + 7) > 4 && Math.abs(o.x - 2) > 4)] },
      E: { mat: 'corrugated', openings: [{ x: 0, w: 5.2, h: 4.8, sill: 0, arch: false, pass: true }, ...wins(wd, 3, { w: 1.8, h: 1.4, sill: 5.2, arch: false, count: 3 }).filter(o => Math.abs(o.x) > 4)] },
      N: { mat: 'corrugated', openings: wins(ww, 3, { w: 1.8, h: 1.4, sill: 5.2, arch: false }) },
      W: { mat: 'corrugated', openings: wins(wd, 3, { w: 1.8, h: 1.4, sill: 5.2, arch: false }) },
    }});
    decalPlane('TIDE LOGISTICS', 12, 1.7, wx, 6.9, wz + wd / 2 + 0.21, 0, { color: '#d9d2bd', size: 86 });
    for (const sx of [-9, -2.5, 4, 10]) for (const sz of [-9, -2, 5]) {
      const hh = rr(2.4, 5.0);
      box('metalGal', 2.4, hh, 1.2, wx + sx, 0.05, wz + sz, 0.04, { solid: true, uv: false }); // BUILD 64：仓库重型货架改用浅镀锌钢，低画质室内不再黑成剪影
      box('metalDark', 2.4, 0.9, 1.22, wx + sx, 0.09, wz + sz, 0.04, { solid: false, uv: false });
      box(i2c(sx) ? 'wood' : 'pbrick', 2.2, 0.6, 1.1, wx + sx, 0.05 + hh * 0.5, wz + sz, 0.04, { solid: false, tile: 1.3 });
    }
    function i2c(v) { return Math.abs(Math.round(v)) % 2 === 0; }
    // 叉车替代：发电机、木箱
    crateStack(wx + 1, wz + 10, 3, 1.2); crateStack(wx + 10, wz - 9, 2, 1.1);
    propQueue.push({ n: 'portable_generator', x: wx - 10, z: wz + 10.5, ry: 0.3, s: 1.1 });
    propQueue.push({ n: 'flood_lights', x: wx, z: wz + 4, ry: -Math.PI / 2, s: 0.8 });
    propQueue.push({ n: 'Barrel_01', x: wx + 3, z: wz - 11, ry: 0.2, s: 1 });
    propQueue.push({ n: 'barrel_03', x: wx + 3.8, z: wz - 10.2, ry: 0.9, s: 1 });

    // W2 封闭仓库（配楼）
    hollowBlock({ x: -30, z: -80, w: 20, d: 24, h: 7.8, mat: 'corrugated', roofMat: 'concrete', faces: {
      S: { mat: 'corrugated', openings: [{ x: 1, w: 4.6, h: 4.4, sill: 0, arch: false, pass: true }, ...wins(20, 3, { w: 1.6, h: 1.3, sill: 4.9, arch: false }).filter(o => Math.abs(o.x - 1) > 4)] },
      N: { mat: 'corrugated', openings: wins(20, 2, { w: 1.6, h: 1.3, sill: 4.9, arch: false }) },
      E: { mat: 'corrugated', openings: wins(24, 2, { w: 1.6, h: 1.3, sill: 4.9, arch: false }) },
      W: { mat: 'corrugated', openings: wins(24, 2, { w: 1.6, h: 1.3, sill: 4.9, arch: false }) },
    }});
    decalPlane('HX-704 仓储', 9, 1.5, -30, 6.4, -67.8, 0, { color: '#d9d2bd', size: 82 });
    crateStack(-26, -74, 3, 1.1); crateStack(-34, -86, 2, 1.2);

    // 西港散布的集装箱与废车
    container(-86, -70, Math.PI / 2, 2, 0, 2); container(-86, -63.5, Math.PI / 2, 4, 0, 0); container(-86.2, -67, Math.PI / 2, 1, 2.61, 1);
    container(-78, -98, 0, 3, 0, 0); container(-68, -98, 0, 0, 0, 2); container(-58, -98, 0, 4, 0, 1);
    container(-14, -38, Math.PI / 2, 1, 0, 3); container(-14, -52, Math.PI / 2, 0, 0, 5);
    container(-44, -40, 0, 2, 0, 4); container(-36, -44, 0, 0, 0, 0); container(-40, -40, Math.PI / 2, 3, 0, 1);
    container(-90, -34, 0, 3, 0, 2); container(-80, -34, 0, 2, 0, 1);
    propQueue.push({ n: 'covered_car', x: -72, z: -36, ry: 0.4, s: 1.05 });
    propQueue.push({ n: 'covered_car', x: -64, z: -34.5, ry: -0.3, s: 1.0 });
    propQueue.push({ n: 'covered_car', x: -90, z: -52, ry: 1.2, s: 1.05 });
    propQueue.push({ n: 'concrete_road_barrier', x: -50, z: -44, ry: 0.2, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: -53, z: -44, ry: 0.2, s: 1 });
    propQueue.push({ n: 'old_military_crate', x: -38, z: -62, ry: 0.5, s: 1.1 });
    propQueue.push({ n: 'wooden_crate_01', x: -36.8, z: -61.2, ry: 0.1, s: 1.0 });
    propQueue.push({ n: 'Barrel_01', x: -73, z: -52, ry: 0.2, s: 1 });
    propQueue.push({ n: 'barrel_03', x: -72.1, z: -52.8, ry: 0.9, s: 1 });
    propQueue.push({ n: 'portable_generator', x: -48, z: -36, ry: 0.9, s: 1.05 });
    propQueue.push({ n: 'flood_lights', x: -20, z: -64, ry: 0.2, s: 0.95 });
    propQueue.push({ n: 'street_lamp_01', x: -12, z: -28, ry: 0, s: 1 });
    propQueue.push({ n: 'street_lamp_01', x: -95, z: -90, ry: 0, s: 1 });

    // 报废大巴（在主权大道西侧、港口路边）
    box('corrugated', 2.6, 2.8, 10.5, -13.5, 0.05, -2, 0.06, { solid: true, tile: 2.6 });
    box('dark', 2.5, 0.9, 9.8, -13.5, 1.45, -2, 0.06, { solid: false });
    box('concrete', 2.8, 0.25, 10.8, -13.5, 2.85, -2, 0.06, { solid: false });
  }

  // ============================================================
  //  主权大道两侧 & 中央广场延伸 / 北门 / 东侧街区
  // ============================================================
  {
    // 大道东侧（老城广场对面 → 桥下 → 码头入口）的沿街建筑
    hollowBlock({ x: 18, z: 40, w: 14, d: 22, h: 8.4, mat: 'cream', roofMat: 'concrete', faces: {
      W: { mat: 'cream', openings: [{ x: 3, w: 1.8, h: 2.6, sill: 0, arch: true, pass: true }, ...winRows(22, 8.4, 2, { arch: true, count: 4, sill: 1.15, rowH: 3.2 })] },
      E: { mat: 'brick', openings: winRows(22, 8.4, 2, { arch: false, count: 3 }) },
      S: { mat: 'white', openings: winRows(14, 8.4, 2, { arch: true, count: 3 }) },
      N: { mat: 'white', openings: winRows(14, 8.4, 2, { arch: false, count: 3 }) },
    }});
    awning(10.8, 3.0, 35.13, 3.4, 2.3, -Math.PI / 2, 'awningC'); // BUILD 67：西墙雨棚改为朝室外(-X)，原先朝 +X 穿过墙体悬在室内
    roofClutter(18, 40, 8.74, 14, 22, ['tank', 'ac']);
    hollowBlock({ x: 21, z: 68, w: 18, d: 16, h: 6.8, mat: 'brick', roofMat: 'concrete', faces: {
      W: { mat: 'brick', openings: [{ x: 2, w: 1.9, h: 2.6, sill: 0, arch: true, pass: true }, ...winRows(16, 6.8, 2, { arch: true, count: 3 })] },
      E: { mat: 'pbrick', openings: winRows(16, 6.8, 2, { arch: false, count: 3 }) },
      S: { mat: 'brick', openings: winRows(18, 6.8, 2, { arch: true, count: 3 }) },
      N: { mat: 'brick', openings: winRows(18, 6.8, 2, { arch: true, count: 3 }) },
    }});
    roofClutter(21, 68, 7.14, 18, 16, ['ac', 'dish']);
    refineCheckpointBrickSamples({ x: 21, z: 68, w: 18, d: 16, h: 6.8, faces: ['W', 'S'], floorBands: [3.55], balconies: [['S', 4.6, 4.35, 2.8], ['W', 3.4, 4.35, 2.5]], acs: [['W', -4.6, 4.9], ['W', 1.1, 5.0], ['S', -5.4, 4.8], ['S', 5.6, 4.9], ['W', 5.1, 2.25], ['S', -5.2, 2.15]], warm: [['S', -4.75, 4.42], ['S', 4.75, 1.32], ['W', 1.2, 4.42], ['S', 2.4, 4.42]], shutter: ['S', -2.75], shopSign: null });
    refineCheckpointStreet();
    buildSampleInstances();
    // 东侧广场空地（桥南）：废墟 + 掩体
    sandPatch(40, 30, 46, 44, 0.02, 0.045);
    box('white', 12, 3.6, 0.5, 40, 0, 46, 0.1, { solid: true });
    box('white', 0.5, 2.4, 9, 46, 0, 40, 0.1, { solid: true });
    for (let i = 0; i < 10; i++) box(i % 2 ? 'concrete' : 'plasterbrick', rr(0.7, 1.6), rr(0.3, 0.7), rr(0.7, 1.5), 40 + rr(-7, 7), 0, 42 + rr(-5, 5), rr(0, 3), { solid: i < 4, tile: 1.8 });
    propQueue.push({ n: 'covered_car', x: 36, z: 26, ry: 0.5, s: 1.0 });
    propQueue.push({ n: 'concrete_road_barrier', x: 34, z: 36, ry: 0.3, s: 1 });
    propQueue.push({ n: 'old_military_crate', x: 44, z: 32, ry: 0.7, s: 1.1 });
    propQueue.push({ n: 'wooden_crate_01', x: 45.2, z: 33, ry: 0.2, s: 1.0 });
    propQueue.push({ n: 'dead_tree_trunk', x: 54, z: 42, ry: 0.9, s: 1.1 });
    propQueue.push({ n: 'Barrel_01', x: 31, z: 42, ry: 0.3, s: 1 });
    propQueue.push({ n: 'barrel_03', x: 31.8, z: 41.4, ry: 0.8, s: 1 });

    // 东南角汽修厂废墟
    hollowBlock({ x: 70, z: 62, w: 20, d: 18, h: 5.6, mat: 'concrete', roofMat: 'corrugated', faces: {
      W: { mat: 'corrugated', openings: [{ x: -2, w: 5.2, h: 4.2, sill: 0, arch: false, pass: true }, { x: 5, w: 4.6, h: 4.2, sill: 0, arch: false, pass: true }] },
      S: { mat: 'concrete', openings: wins(20, 3, { w: 1.4, h: 1.2, sill: 1.4, arch: false }) },
      N: { mat: 'concrete', openings: wins(20, 3, { w: 1.4, h: 1.2, sill: 1.4, arch: false }) },
      E: { mat: 'concrete', openings: wins(18, 2, { w: 1.2, h: 1.1, sill: 1.5, arch: false }) },
    }});
    decalPlane('REPAIR · 汽修', 6.5, 1.0, 70, 4.6, 71.20, 0, { color: '#c9a43a', size: 70 });
    crateStack(66, 60, 2, 1.1); propQueue.push({ n: 'portable_generator', x: 75, z: 60, ry: 0.4, s: 1.0 });
    propQueue.push({ n: 'Barrel_01', x: 64, z: 67, ry: 0.4, s: 1 }); propQueue.push({ n: 'barrel_03', x: 64.8, z: 67.8, ry: 0.2, s: 1 });
    propQueue.push({ n: 'covered_car', x: 76, z: 71.5, ry: 1.3, s: 1.0 });
    roofClutter(70, 62, 5.94, 20, 18, ['ac']);

    // 东南远端：低矮民房（边界遮挡）
    hollowBlock({ x: 90, z: 86, w: 20, d: 18, h: 6.4, mat: 'cream', roofMat: 'concrete', faces: {
      W: { mat: 'white', openings: winRows(18, 6.4, 2, { arch: true, count: 3 }) },
      S: { mat: 'cream', openings: winRows(20, 6.4, 2, { arch: false, count: 3 }) },
      N: { mat: 'cream', openings: winRows(20, 6.4, 2, { arch: true, count: 3 }) },
      E: { mat: 'brick', openings: winRows(18, 6.4, 2, { arch: false, count: 2 }) },
    }});
    roofClutter(90, 86, 6.74, 20, 18, ['tank', 'ac']);
    sandPatch(52, 88, 44, 26, 0.06, 0.04);

    // 北门（主权大道北端，封闭的关卡）
    box('concrete', 1.2, 8.5, 1.2, -6.8, 0, -101, 0, { solid: true });
    box('concrete', 1.2, 8.5, 1.2, 6.8, 0, -101, 0, { solid: true });
    box('corrugated', 15.5, 1.3, 0.4, 0, 8.5, -101, 0, { solid: false, tile: 3 });
    decalPlane('北港闸口 · 封闭', 7, 0.95, 0, 8.3, -100.78, 0, { color: '#c9a43a', size: 60 });
    for (let i = 0; i < 6; i++) box('concrete', 1.0, rr(1.2, 2.4), 1.0, -5 + i * 2.0 + rr(-0.3, 0.3), 0, -100 + rr(-0.6, 0.6), rr(0, 1), { solid: true, tile: 2 });
    propQueue.push({ n: 'concrete_road_barrier', x: -3.5, z: -96, ry: 0.1, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: 0, z: -96.5, ry: -0.1, s: 1 });
    propQueue.push({ n: 'concrete_road_barrier', x: 3.5, z: -96, ry: 0.05, s: 1 });

    // BUILD 63 P1：工业港口路灯重做（混凝土基座/法兰盘 + 上细下粗锥形灯杆 + 检修门盖板 + 斜挑弧形灯臂/加强筋 + 压铸铝散热灯壳 + 内凹玻璃灯罩）
    const roadLampSpec = [];
    function lampRod(x1, y1, z1, x2, y2, z2, r1, r2, mat = 'metalDark', seg = 7) {
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, len = Math.hypot(dx, dy, dz);
      const g = new THREE.CylinderGeometry(r2, r1, len, seg);
      g.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
      g.applyQuaternion(q); g.translate(x1, y1, z1);
      pushBucket(mat, ni(g));
    }
    function industrialLamp(x, z, sx) {
      // 1) 混凝土底座 + 钢制法兰盘 + 地脚螺栓
      box('concrete', 0.82, 0.16, 0.82, x, 0.0, z, 0, { solid: false, tile: 1.3 });
      cyl('metalDark', 0.31, 0.34, 0.055, x, 0.16, z, 12);
      for (const [bx, bz] of [[-0.21, -0.21], [0.21, -0.21], [-0.21, 0.21], [0.21, 0.21]]) cyl('metalGal', 0.036, 0.036, 0.055, x + bx, 0.20, z + bz, 6);
      cyl('metalDark', 0.20, 0.215, 0.26, x, 0.215, z, 12); // 根部加强护套
      // 2) 上细下粗三段锥形杆（带法兰接环）
      cyl('metalDark', 0.112, 0.162, 2.62, x, 0.47, z, 12);
      cyl('metalGal', 0.132, 0.138, 0.075, x, 3.05, z, 12);
      cyl('metalDark', 0.088, 0.112, 2.32, x, 3.12, z, 12);
      cyl('metalGal', 0.102, 0.108, 0.065, x, 5.40, z, 12);
      cyl('metalDark', 0.056, 0.088, 1.62, x, 5.46, z, 12);
      cyl('metalDark', 0.078, 0.060, 0.16, x, 7.06, z, 10); // 杆顶封帽
      // 3) 检修门盖板（面向车道一侧）+ 铰链/锁扣
      box('lampDoor', 0.032, 0.50, 0.155, x + sx * 0.152, 0.86, z, 0, { solid: false, uv: false });
      box('metalDark', 0.018, 0.055, 0.036, x + sx * 0.170, 1.04, z - 0.045, 0, { solid: false });
      box('metalDark', 0.018, 0.055, 0.036, x + sx * 0.170, 1.04, z + 0.045, 0, { solid: false });
      box('metalDark', 0.020, 0.060, 0.060, x + sx * 0.170, 0.92, z, 0, { solid: false });
      // 4) 弧形斜挑灯臂（二次贝塞尔 6 段）+ 杆顶抱箍 + 斜拉加强筋
      const p0 = [x, 6.94, z], pc = [x + sx * 0.58, 8.05, z], p2 = [x + sx * 1.72, 7.68, z];
      let prev = p0;
      for (let i = 1; i <= 6; i++) {
        const t = i / 6, mt = 1 - t;
        const q = [mt * mt * p0[0] + 2 * mt * t * pc[0] + t * t * p2[0], mt * mt * p0[1] + 2 * mt * t * pc[1] + t * t * p2[1], z];
        lampRod(prev[0], prev[1], prev[2], q[0], q[1], q[2], 0.058 - (i - 1) * 0.002, 0.056 - i * 0.002, 'metalDark', 8);
        prev = q;
      }
      cyl('metalGal', 0.098, 0.102, 0.16, x, 6.86, z, 10); // 杆顶抱箍
      lampRod(x, 6.30, z, x + sx * 0.78, 7.72, z, 0.030, 0.028, 'metalDark', 6); // 斜撑加强筋
      box('metalGal', 0.10, 0.12, 0.12, x + sx * 0.16, 6.27, z, 0, { solid: false });
      // 5) 压铸铝散热灯壳（沿臂向）+ 散热鳍片 + 内凹玻璃灯罩
      const hx = x + sx * 1.92;
      box('metalDark', 0.84, 0.145, 0.36, hx, 7.565, z, 0, { solid: false, tile: 1.2 });
      box('metalDark', 0.62, 0.075, 0.29, hx, 7.71, z, 0, { solid: false, tile: 1.2 });
      for (let k = -3; k <= 3; k++) box('metalDark', 0.032, 0.105, 0.30, hx + k * 0.092, 7.745, z, 0, { solid: false, uv: false });
      cyl('metalDark', 0.075, 0.085, 0.055, hx - sx * 0.12, 7.785, z, 8); // 光控器
      box('metalGal', 0.16, 0.13, 0.16, hx - sx * 0.43, 7.60, z, 0, { solid: false }); // 臂端锁紧套
      // 下沿压铸边框（四边围出内凹灯罩）
      box('metalGal', 0.72, 0.040, 0.035, hx, 7.528, z - 0.145, 0, { solid: false });
      box('metalGal', 0.72, 0.040, 0.035, hx, 7.528, z + 0.145, 0, { solid: false });
      box('metalGal', 0.035, 0.040, 0.255, hx - 0.342, 7.528, z, 0, { solid: false });
      box('metalGal', 0.035, 0.040, 0.255, hx + 0.342, 7.528, z, 0, { solid: false });
      box('lampGlass', 0.60, 0.028, 0.245, hx, 7.542, z, 0, { solid: false, uv: false }); // 内凹磨砂玻璃罩
      box('emissive', 0.34, 0.018, 0.12, hx, 7.535, z, 0, { solid: false, uv: false }); // 克制暖琥珀灯芯
      // 6) 碰撞 + 接地 AO
      addObb(x, z, 0.24, 0.24, 0, 0, 7.3);
      aoQuad(x, 0.056, z, 1.5, 1.5, 0);
      roadLampSpec.push([hx, 7.50, z]);
    }
    for (const z of [58, 18, -36, -70, 98]) for (const x of [-10.8, 10.8]) industrialLamp(x, z, x < 0 ? 1 : -1);
    globalThis.__roadLampSpec = roadLampSpec;
    // 电线杆 + 电线（老城街道）
    const poles = [];
    const pp = [[-9.8, 60, 7.5], [-9.8, 34, 7.5], [-9.8, 8, 7.5], [-9.8, -18, 7.5], [-24, 32, 7.2], [-48, 32, 7.2], [-72, 32, 7.2], [-96, 32, 7.2], [9.8, 54, 7.5], [9.8, 26, 7.5]];
    for (const [x, z, h] of pp) poles.push(powerPole(x, z, h, false));
    wire(poles[0], poles[1], 1.0, -0.9, -0.9); wire(poles[1], poles[2], 1.0, 0.9, 0.9); wire(poles[2], poles[3], 1.0, 0.9, 0.9);
    wire(poles[1], poles[4], 0.8, -0.9, 0.9); wire(poles[4], poles[5], 1.0, -0.9, -0.9); wire(poles[5], poles[6], 1.0, 0.9, 0.9); wire(poles[6], poles[7], 1.0, -0.9, -0.9);
    wire(poles[0], poles[8], 1.6, 0.9, -0.9); wire(poles[8], poles[9], 1.0, 0.9, 0.9);
    for (const p of poles) for (const dx of [-0.95, 0, 0.95]) { /* 瓷瓶处的线已在 wire() 中 */ }
    cableBetween(-9.8, 7.0, 60, -28, 8.2, 54, 1.2); cableBetween(9.8, 7.0, 54, 26, 8.6, 48, 1.3);
    cableBetween(-56, 10.0, 28.5, -46, 7.2, 31, 0.9); cableBetween(-84, 8.6, 42, -72, 7.0, 32, 0.8);
  }

  const CELL = 96, CELL_OFF = 150;
  const cellKeyOf = (bb) => `${Math.floor((bb.min.x + bb.max.x + CELL_OFF * 2) / (2 * CELL))}_${Math.floor((bb.min.z + bb.max.z + CELL_OFF * 2) / (2 * CELL))}`;
  function splitCells(geos) {
    const map = new Map();
    for (const g of geos) {
      if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox;
      const span = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
      const key = span > CELL * 1.35 ? 'big' : cellKeyOf(bb);
      let arr = map.get(key); if (!arr) { arr = []; map.set(key, arr); }
      arr.push(g);
    }
    return map;
  }
  // ============================================================
  //  边界：断裂围墙 + 废墟 + 沙丘
  // ============================================================
  {
    const B = 105;
    // 南边界 z=106（玩家身后）
    for (let x = -104; x < 104; x += 13) {
      const w = rr(9, 12), h = rr(2.2, 4.2);
      box(rnd() < 0.4 ? 'concrete' : 'white', w, h, 0.45, x + w / 2, 0, B + 1, 0, { solid: true, tile: 2.8 });
    }
    // 西边界 x=-106
    for (let z = -104; z < 104; z += 14) {
      const d = rr(10, 13), h = rr(2.4, 4.6);
      box(rnd() < 0.5 ? 'plasterbrick' : 'concrete', 0.45, h, d, -B - 1, 0, z + d / 2, 0, { solid: true, tile: 2.8 });
    }
    // 东边界 x=106（集装箱/围墙混合）
    for (let z = -104; z < 104; z += 14) {
      const d = rr(10, 13), h = rr(2.4, 4.4);
      box(rnd() < 0.5 ? 'corrugated' : 'concrete', 0.45, h, d, B + 1, 0, z + d / 2, 0, { solid: true, tile: 2.8 });
    }
    // 北边界 z=-106（围挡）
    for (let x = -104; x < 104; x += 13) {
      const w = rr(9, 12), h = rr(2.4, 4.0);
      box(rnd() < 0.5 ? 'corrugated' : 'concrete', w, h, 0.45, x + w / 2, 0, -B - 1, 0, { solid: true, tile: 2.8 });
    }
    // 远处沙丘/岩石，让边界之外不是空的
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = rr(118, 150);
      const x = Math.sin(a) * r, z = Math.cos(a) * r, s = rr(10, 22);
      const g = new THREE.SphereGeometry(s, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5); g.scale(1, rr(0.18, 0.34), 1); g.translate(x, -1.5, z);
      pushBucket('sand', ni(g));
    }
  }

  // ============================================================
  //  BUILD 49：地图外围沉浸景观
  //  近圈（与界内同精度的贴图建筑/仓库/岸桥/防波堤/街道设施）+ 远景巨构（海啸闸门/巨轮/冷却塔/斜拉桥/巨塔）
  //  近景按材质合并为少量静态网格（不参与阴影、不增加逐物体 draw call）；远景合并为 3 个巨构网格。
  // ============================================================
  {
    let os = 490049; const OR = () => { os = (os * 1664525 + 1013904223) >>> 0; return os / 4294967296; };
    const orr = (a, b) => a + OR() * (b - a);
    const outerBuckets = new Map();
    const ob = (key, g) => { if (!outerBuckets.has(key)) outerBuckets.set(key, []); outerBuckets.get(key).push(ni(g)); };
    const oGeoBox = (key, w, h, d, x, yBase, z, ry = 0, tile) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (TEXDEF[key]) uvBox(g, w, h, d, tile ?? TEXDEF[key].tile ?? 2.5);
      if (ry) g.rotateY(ry);
      g.translate(x, yBase + h / 2, z);
      return g;
    };
    const obox = (key, w, h, d, x, yBase, z, ry = 0, tile) => ob(key, oGeoBox(key, w, h, d, x, yBase, z, ry, tile));
    const ocyl = (key, rt, rb, h, x, yBase, z, seg = 10, ry = 0) => {
      const g = new THREE.CylinderGeometry(rt, rb, h, seg);
      // 圆柱侧面 UV 按真实尺寸缩放（贴图不拉伸）
      const uv = g.attributes.uv, tile = TEXDEF[key]?.tile ?? 2.5;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(Math.PI * (rt + rb) / tile)), uv.getY(i) * Math.max(1, Math.round(h / tile)));
      if (ry) g.rotateY(ry); g.translate(x, yBase + h / 2, z); ob(key, g);
    };
    const oplane = (key, w, d, x, y, z, tile = 3) => {
      const g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile);
      g.rotateX(-Math.PI / 2); g.translate(x, y, z); ob(key, g);
    };
    // 近圈写实建筑：与界内同样使用 2K PBR 材质、窗框、窗台线脚、女儿墙、落水管、空调外机、屋顶水箱/烟囱
    function outerBlock(mat, x, z, w, d, h, floors, opt = {}) {
      const lit = opt.lit ?? 0.16, broken = opt.broken ?? 0.16;
      obox(mat, w, h, d, x, 0.02, z, 0, opt.tile);
      // 深色底层基座 + 屋顶女儿墙
      obox('trimDark', w + 0.24, opt.baseH ?? 0.75, d + 0.24, x, 0.0, z);
      for (const [lx, lz, lw, ld] of [[0, -d / 2, w + 0.5, 0.42], [0, d / 2, w + 0.5, 0.42], [-w / 2, 0, 0.42, d + 0.5], [w / 2, 0, 0.42, d + 0.5]]) obox('trim', lw, 0.55, ld, x + lx, h - 0.08, z + lz, 0, 2.0);
      // 楼层线脚
      const fh = h / floors;
      for (let f = 1; f < floors; f++) {
        const yy = f * fh - 0.10;
        obox('trim', w + 0.16, 0.16, 0.16, x, yy, z - d / 2 - 0.06, 0, 2.0);
        obox('trim', w + 0.16, 0.16, 0.16, x, yy, z + d / 2 + 0.06, 0, 2.0);
        obox('trim', 0.16, 0.16, d + 0.16, x - w / 2 - 0.06, yy, z, 0, 2.0);
        obox('trim', 0.16, 0.16, d + 0.16, x + w / 2 + 0.06, yy, z, 0, 2.0);
      }
      const winH = Math.min(1.55, fh * 0.58), winW = 1.0;
      const colsX = Math.max(2, Math.floor(w / 3.2)), colsZ = Math.max(2, Math.floor(d / 3.2));
      for (let f = 0; f < floors; f++) {
        const wy = f * fh + (fh - winH) * 0.55;
        // 南/北立面
        for (const side of [-1, 1]) {
          for (let c = 0; c < colsX; c++) {
            const wx = x - w / 2 + (c + 0.5) * (w / colsX);
            if (OR() < broken) { // 封堵/弹孔残窗
              if (OR() < 0.45) obox('dark', winW + 0.08, winH + 0.08, 0.06, wx, wy - 0.04, z + side * (d / 2 + 0.03), 0);
              continue;
            }
            const r = OR(), mk = r < lit ? 'windowWarm' : (r < lit + 0.24 ? 'windowDim' : 'windowDark');
            // 窗洞深色内衬 + 玻璃 + 上下窗楣
            obox('dark', winW + 0.22, winH + 0.24, 0.055, wx, wy - 0.12, z + side * (d / 2 + 0.02), 0);
            obox(mk, winW, winH, 0.045, wx, wy, z + side * (d / 2 + 0.055), 0);
            obox('trim', winW + 0.36, 0.11, 0.16, wx, wy + winH + 0.03, z + side * (d / 2 + 0.07), 0, 2.0);
            obox('trim', winW + 0.26, 0.07, 0.14, wx, wy - 0.09, z + side * (d / 2 + 0.06), 0, 2.0);
            if (OR() < 0.22 && f > 0) obox('metalDark', winW * 0.9, 0.42, 0.30, wx, wy - 0.48, z + side * (d / 2 + 0.17), 0);
          }
        }
        // 东/西立面
        for (const side of [-1, 1]) {
          for (let c = 0; c < colsZ; c++) {
            const wz = z - d / 2 + (c + 0.5) * (d / colsZ);
            if (OR() < broken) continue;
            const r = OR(), mk = r < lit * 0.7 ? 'windowWarm' : (r < lit * 0.7 + 0.20 ? 'windowDim' : 'windowDark');
            obox('dark', 0.055, winH + 0.22, winW + 0.2, x + side * (w / 2 + 0.02), wy - 0.11, wz, 0);
            obox(mk, 0.045, winH, winW, x + side * (w / 2 + 0.055), wy, wz, 0);
            obox('trim', 0.15, 0.10, winW + 0.32, x + side * (w / 2 + 0.07), wy + winH + 0.03, wz, 0, 2.0);
          }
        }
      }
      // 雨水落水管
      for (const sx of [-1, 1]) ocyl('metalDark', 0.07, 0.07, h * 0.96, x + sx * (w / 2 + 0.12), 0.25, z + d / 2 + 0.12, 6);
      // 屋顶设施：水箱、空调、烟囱、天线
      if (opt.roof !== false) {
        const nAc = 2 + ((OR() * 3) | 0);
        for (let i = 0; i < nAc; i++) {
          const ax = x + orr(-w * 0.32, w * 0.32), az = z + orr(-d * 0.28, d * 0.28);
          obox('metalDark', 1.5, 0.95, 1.15, ax, h + 0.2, az);
          obox('dark', 0.95, 0.08, 0.95, ax, h + 1.15, az);
          ocyl('dark', 0.36, 0.36, 0.08, ax, h + 1.23, az, 10);
        }
        if (opt.tank !== false) {
          const tx = x + orr(-w * 0.22, w * 0.22), tz = z + orr(-d * 0.18, d * 0.18);
          for (const [lx, lz] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) obox('metalDark', 0.11, 1.35, 0.11, tx + lx, h + 0.2, tz + lz);
          ocyl('wood', 1.15, 1.15, 2.1, tx, h + 1.55, tz, 12);
          ocyl('metalDark', 1.23, 1.23, 0.10, tx, h + 2.25, tz, 12); ocyl('metalDark', 1.23, 1.23, 0.10, tx, h + 2.95, tz, 12);
          const cone = new THREE.ConeGeometry(1.28, 0.65, 12); cone.translate(tx, h + 3.98, tz); ob('corrugated', cone);
        }
        if (opt.chimney) {
          const cx = x + orr(-w * 0.25, w * 0.25), cz = z + orr(-d * 0.2, d * 0.2), chh = opt.chimney;
          ocyl('brick', 0.62, 0.82, chh, cx, h, cz, 10); ocyl('trimDark', 0.72, 0.72, 0.35, cx, h + chh, cz, 10);
          obox('trimDark', 1.8, 0.3, 1.8, cx, h, cz);
        }
        if (opt.antenna !== false) {
          const ax = x + orr(-w * 0.3, w * 0.3), az = z + orr(-d * 0.25, d * 0.25), ah = orr(4.5, 8.5);
          ocyl('metalDark', 0.045, 0.095, ah, ax, h + 0.25, az, 6);
          obox('metalDark', 1.15, 0.045, 0.045, ax, h + 0.25 + ah * 0.74, az, OR() * 3);
          obox('metalDark', 0.045, 0.045, 1.15, ax, h + 0.25 + ah * 0.88, az, OR() * 3);
          obox('lampRed', 0.12, 0.12, 0.12, ax, h + 0.32 + ah, az);
        }
      }
    }

    // ---------------- 1) 近圈外围建筑与街道 ----------------
    // 南侧外圈（玩家身后）：延续老城街区与汽修/仓储区，近墙外再加一排连贯建筑和电线杆/路灯
    const southRow = [
      ['white', -87, 123, 26, 18, 11.5, 4, { chimney: 4.2 }], ['brick', -57, 128, 24, 20, 14.5, 5, {}],
      ['cream', -26, 126, 26, 18, 10.2, 3, { tank: true }], ['concrete', 4, 130, 24, 18, 9.6, 3, { chimney: 6.5, tank: false }],
      ['corrugated', 33, 129, 28, 22, 8.2, 1, { tank: false, antenna: false, roof: true }], ['brick', 66, 127, 26, 20, 15.5, 5, { chimney: 3.8 }],
      ['plasterbrick', 96, 125, 24, 22, 11.8, 4, {}],
    ];
    for (const [mat, x, z, w, d, h, f, o] of southRow) outerBlock(mat, x, z, w, d, h, f, { lit: 0.12, broken: 0.2, ...o });
    oplane('asphalt', 230, 9.5, 0, 0.012, 113.5, 4.5); // 外侧环路
    for (let x = -104; x <= 104; x += 17) { // 路灯
      ocyl('metalDark', 0.075, 0.105, 7.2, x, 0.03, 116.7, 8);
      obox('metalDark', 1.4, 0.09, 0.09, x + (x % 2 ? 0.65 : -0.65), 7.15, 116.7);
      obox('emissive', 0.48, 0.13, 0.24, x + (x % 2 ? 1.2 : -1.2), 7.02, 116.7);
    }
    // 北侧外港：海关仓库 + 堆场 + 大型岸桥 + 码头岸线，中央留出通往巨构的海上轴线
    outerBlock('corrugated', -84, -135, 36, 26, 10.5, 1, { roof: true, tank: false, lit: 0.06, broken: 0.12 });
    outerBlock('brick', -108, -158, 26, 22, 16, 5, { lit: 0.14, chimney: 5 });
    outerBlock('corrugated', 82, -138, 34, 26, 11.0, 1, { roof: true, tank: false, lit: 0.08, broken: 0.12 });
    outerBlock('concrete', 111, -164, 22, 24, 18, 6, { lit: 0.16 });
    oplane('concfloor', 236, 54, 0, 0.006, -145, 5);
    // 港口堆场集装箱（堆 2~3 层，带真实波纹板材质与色号）
    const cpal = ['cgreen', 'cred', 'cblue', 'cochre', 'cgrey'];
    for (const [cx, cz, stack] of [[-46, -128, 2], [-34, -132, 3], [-22, -127, 2], [22, -129, 2], [34, -133, 3], [47, -128, 2], [58, -131, 2], [-52, -148, 2], [48, -149, 3]]) {
      for (let s = 0; s < stack; s++) obox(cpal[(OR() * cpal.length) | 0], 6.1, 2.6, 2.45, cx, 0.03 + s * 2.61, cz, orr(-0.03, 0.03), 2.2);
    }
    // 近景岸桥（真实桁架/拉杆/机房/吊具，远景与近景双尺度）
    function outerCrane(cx, cz, h, ry = 0) {
      const cs = Math.cos(ry), sn = Math.sin(ry), bx = (lx, lz) => [cx + lx * cs + lz * sn, cz - lx * sn + lz * cs];
      // 四条支腿 + 横梁
      for (const [lx, lz] of [[-5.5, -4.5], [5.5, -4.5], [-5.5, 4.5], [5.5, 4.5]]) { const [px, pz] = bx(lx, lz); ocyl('metalGal', 0.42, 0.52, h * 0.62, px, 0, pz, 8); }
      for (const yy of [h * 0.24, h * 0.50]) {
        for (const lz of [-4.5, 4.5]) { const [px, pz] = bx(0, lz); obox('metalGal', 12.2, 0.34, 0.34, px, yy, pz, ry); }
        for (const lx of [-5.5, 5.5]) { const [px, pz] = bx(lx, 0); obox('metalGal', 0.34, 0.34, 10.2, px, yy, pz, ry); }
      }
      // 水面以上门架 + 吊臂（前伸 38m）
      const [gx, gz] = bx(0, 0);
      obox('metalGal', 11.5, 1.3, 10.2, gx, h * 0.60, gz, ry);
      // 斜向桁架臂：拆成 7 段细杆，形成真实三角桁架轮廓
      const armLen = 40, armRise = h * 0.32;
      for (let s = 0; s < 8; s++) {
        const t0 = s / 8, t1 = (s + 1) / 8;
        const lz0 = -4 + t0 * armLen, lz1 = -4 + t1 * armLen;
        const y0 = h * 0.66 + t0 * armRise, y1 = h * 0.66 + t1 * armRise;
        for (const lx of [-2.2, 2.2]) {
          const [ax, az] = bx(lx, (lz0 + lz1) / 2);
          const seg = new THREE.BoxGeometry(0.34, 0.34, Math.hypot(lz1 - lz0, y1 - y0));
          seg.rotateX(-Math.atan2(y1 - y0, lz1 - lz0)); seg.rotateY(ry); seg.translate(ax, (y0 + y1) / 2, az); ob('metalGal', seg);
        }
        // 上弦与腹杆
        const [ux, uz] = bx(0, (lz0 + lz1) / 2);
        const top = new THREE.BoxGeometry(0.28, 0.28, Math.hypot(lz1 - lz0, y1 - y0));
        top.rotateX(-Math.atan2(y1 - y0, lz1 - lz0)); top.rotateY(ry); top.translate(ux, (y0 + y1) / 2 + 1.6 + t0 * 1.6, uz); ob('metalGal', top);
        if (s % 2 === 0) { const [dx, dz] = bx(0, lz0); obox('metalGal', 0.16, 2.1, 0.16, dx, y0, dz, ry); }
      }
      // 斜拉钢索
      const [tx, tz] = bx(0, -4); obox('metalDark', 0.28, 0.28, 26, tx - 0, h * 0.64, tz, ry);
      // 吊具与集装箱
      const [hx, hz] = bx(0, 27);
      for (const lx of [-1.5, 1.5]) ocyl('metalDark', 0.035, 0.035, h * 0.76, hx + lx * cs, 0.02, hz - lx * sn, 5);
      obox('metalDark', 3.0, 0.55, 6.3, hx, h * 0.60, hz, ry);
      obox('cochre', 6.1, 2.6, 2.45, hx, h * 0.60 - 2.55, hz, ry + Math.PI / 2, 2.2);
      // 机房与航空障碍灯
      const [mx, mz] = bx(0, 0); obox('corrugated', 7.5, 3.4, 6.5, mx, h * 0.65 + 1.8, mz, ry);
      obox('metalDark', 3.2, 1.8, 2.8, mx + 3.2, h * 0.65 + 2.0, mz, ry);
      obox('lampRed', 0.38, 0.38, 0.38, tx, h * 0.64 + 26.2, tz);
      obox('lampRed', 0.34, 0.34, 0.34, hx, h * 0.66 + armRise, hz);
      ocyl('metalDark', 0.12, 0.18, 9, tx, h * 0.64 + 26, tz, 6);
    }
    outerCrane(-18, -166, 42, 0.05);
    outerCrane(30, -170, 46, -0.04);
    outerCrane(-122, -140, 36, Math.PI * 0.52);
    // ---- BUILD 50：外围街道立面深化（与界内同精度的阳台/雨棚/卷帘门/招牌/防火梯/脚手架/广告牌/街道杂物）----
    // 屋顶广告牌（钢架 + 面板 + 射灯 + 检修爬梯）
    function outerBillboard(x, y, z, w, h, ry, panel, lit = true) {
      const cs = Math.cos(ry), sn = Math.sin(ry), P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
      for (const lx of [-w * 0.36, -w * 0.12, w * 0.12, w * 0.36]) { const [px, pz] = P(lx, 0); ocyl('metalDark', 0.10, 0.12, h + 1.4, px, y, pz, 6); const [sx, sz] = P(lx, 1.2); ocyl('metalDark', 0.06, 0.06, Math.hypot(1.2, h * 0.7), sx, y, sz, 5); }
      const [cx, cz] = P(0, -0.10);
      obox('metalDark', w + 0.3, 0.16, 0.16, cx, y + h + 1.2, cz, ry);
      obox('metalDark', w + 0.3, 0.16, 0.16, cx, y + 0.7, cz, ry);
      obox(panel, w, h, 0.14, cx, y + 0.9, cz, ry, 3.0);
      obox('trimDark', w + 0.34, 0.18, 0.22, cx, y + 0.72, cz, ry);
      // 两侧竖向霓虹/灯箱条
      if (lit) for (const sx of [-1, 1]) { const [lx, lz] = P(sx * (w * 0.5 + 0.26), -0.22); obox('emissive', 0.16, h * 0.82, 0.12, lx, y + 1.0, lz, ry); }
      for (let i = 0; i < 3; i++) { const [lx, lz] = P((i - 1) * w * 0.30, -1.3); obox('metalDark', 0.85, 0.10, 0.10, lx, y + h + 1.15, lz, ry); obox('emissive', 0.42, 0.08, 0.16, lx, y + h + 1.06, lz, ry); }
    }
    outerBillboard(-41, 14.8, 119.0, 9.5, 2.8, Math.PI, 'cred', true);
    outerBillboard(79, 15.8, 118.0, 8.5, 2.5, Math.PI, 'cochre', true);
    outerBillboard(126.8, 12.6, 20, 7.5, 2.4, Math.PI / 2, 'cblue', true);
    // 临街立面：遮阳雨棚、卷帘门、挂式灯箱招牌、楼层阳台/栏杆/晾晒、防火梯
    function streetFront(faceX, faceZ, w, floors, h, side, axis, opt = {}) {
      // axis='z' 表示立面法线沿 ±z（南侧楼朝北，side=-1）；axis='x' 表示法线沿 ±x（东侧楼朝西，side=-1）
      const fh = h / floors;
      const along = axis === 'z' ? 'x' : 'z', out = axis === 'z' ? 'z' : 'x';
      const put = (key, lw, lh, ld, u, y, off, ry = 0, tile) => {
        if (axis === 'z') obox(key, lw, lh, ld, faceX + u, y, faceZ + side * off, ry, tile);
        else obox(key, ld, lh, lw, faceX + side * off, y, faceZ + u, ry, tile);
      };
      const putc = (key, rt, rb, hh, u, y, off, seg = 8) => {
        if (axis === 'z') ocyl(key, rt, rb, hh, faceX + u, y, faceZ + side * off, seg);
        else ocyl(key, rt, rb, hh, faceX + side * off, y, faceZ + u, seg);
      };
      // 底层：两扇卷帘门 + 一扇玻璃门 + 雨棚
      const bays = Math.max(2, Math.floor(w / 4.2));
      for (let b = 0; b < bays; b++) {
        const u = -w / 2 + (b + 0.5) * (w / bays);
        const r = OR();
        if (r < 0.62) { put('corrugated', 2.5, 2.55, 0.07, u, 0.14, 0.06, 0, 1.6); put('trimDark', 2.7, 0.16, 0.12, u, 2.66, 0.08); put('dark', 2.6, 0.14, 0.14, u, 0.06, 0.09); }
        else { put('dark', 2.2, 2.45, 0.07, u, 0.14, 0.05); put(r < 0.8 ? 'windowDim' : 'windowWarm', 1.9, 1.72, 0.06, u, 0.95, 0.10); put('trimDark', 2.35, 0.14, 0.10, u, 2.68, 0.09); }
      }
      const awnKey = opt.awn || (OR() < 0.5 ? 'cgreen' : (OR() < 0.5 ? 'cred' : 'cochre'));
      put('metalDark', w * 0.62, 0.08, 1.15, 0, 3.12, 0.64, 0, 2.5);
      put(awnKey, w * 0.60, 0.065, 1.05, 0, 3.21, 0.60, 0, 1.8);
      for (let k = -1; k <= 1; k += 2) putc('metalDark', 0.035, 0.035, 1.25, k * w * 0.28, 2.55, 0.66, 6);
      // 招牌（上方灯箱 + 侧挂竖牌）
      put('trimDark', w * 0.46, 0.86, 0.16, 0, 4.12, 0.14, 0, 2.5);
      put(OR() < 0.5 ? 'emissive' : 'cochre', w * 0.40, 0.58, 0.08, 0, 4.19, 0.23, 0, 1.6);
      for (let i = 0; i < 5; i++) put('dark', 0.20, 0.34, 0.05, -w * 0.16 + i * w * 0.08, 4.19, 0.28, 0, 1);
      const su = (OR() < 0.5 ? -1 : 1) * (w * 0.30);
      put('metalDark', 0.10, 0.12, 0.72, su, 5.0, 0.42); put('trimDark', 0.66, 2.15, 0.84, su, 4.0, 0.48); put('cred', 0.52, 2.0, 0.86, su, 4.07, 0.50, 0, 1.5); put('emissive', 0.12, 1.55, 0.86, su, 4.28, 0.525);
      // 楼上各层：半个楼宽阳台 + 栏杆 + 晾衣/花箱 + 空调外机；部分楼层做防火梯平台
      for (let f = 1; f < floors; f++) {
        const by = f * fh + 0.05;
        const u = ((f % 2 ? -1 : 1) * w * 0.20);
        put('trim', 3.0, 0.14, 1.02, u, by, 0.52, 0, 2.2); // 阳台板
        for (let k = 0; k < 7; k++) put('metalDark', 0.045, 1.0, 0.045, u - 1.45 + k * (2.9 / 6), by + 0.14, 0.98);
        put('metalDark', 3.0, 0.06, 0.06, u, by + 1.13, 0.98);
        if (OR() < 0.55) { for (let k = 0; k < 3; k++) put(OR() < 0.5 ? 'cloth1' : (OR() < 0.5 ? 'windowDim' : 'cloth2'), 0.46, 0.75 + OR() * 0.25, 0.04, u - 0.8 + k * 0.65, by + 0.86, 0.99); put('metalDark', 2.0, 0.035, 0.035, u - 0.1, by + 1.44, 0.99); }
        else put('wood', 0.95, 0.24, 0.26, u + 0.7, by + 0.15, 0.96); // 花箱
        const acu = u < 0 ? u + 2.6 : u - 2.6;
        if (acu > -w / 2 + 0.6 && acu < w / 2 - 0.6) { put('metalDark', 0.95, 0.62, 0.36, acu, by - 0.2, 0.22); put('dark', 0.62, 0.05, 0.30, acu, by - 0.16, 0.26); }
      }
      // 侧边金属防火梯（Z 形梯段 + 平台）
      const fu = w / 2 - 1.05, topF = Math.min(floors - 1, 4);
      for (let f = 0; f < topF; f++) {
        const yy = f * fh + 2.0;
        put('metalDark', 1.7, 0.09, 0.88, fu, yy, 0.46);
        put('metalDark', 1.7, 0.05, 0.05, fu, yy + 0.92, 0.88);
        for (let k = 0; k < 5; k++) put('metalDark', 0.04, 0.92, 0.04, fu - 0.8 + k * 0.4, yy + 0.05, 0.88);
        const dir = f % 2 ? 1 : -1;
        for (let s = 0; s < 6; s++) put('metalDark', 0.46, 0.035, 0.035, fu + dir * (s - 2.5) * 0.27, yy + 0.45 + s * 0.22, 0.42, 0, 1); // 斜梯踏步剪影
        for (const lx of [-0.18, 0.18]) put('metalDark', 0.04, 0.04, 1.65, fu + lx, yy + 1.0, 0.36);
      }
    }
    for (let i = 0; i < southRow.length; i++) {
      const [mat, x, z, w, d, h, f] = southRow[i];
      if (mat === 'corrugated') continue;
      streetFront(x, z - d / 2, w, f, h, -1, 'z', {});
    }
    for (const [mat, x, z, w, d, h, f] of [['brick', 139, -22, 20, 26, 15.5, 5], ['cream', 139, 26, 22, 28, 12.5, 4], ['concrete', 138, 78, 24, 30, 16.5, 5], ['white', -136, 92, 22, 26, 13.5, 4]]) {
      streetFront(x - w / 2, z, d, f, h, -1, 'x', {});
    }
    // 东侧 cream 楼外立面检修脚手架 + 防尘网（增加外围施工生活感）
    {
      const bx = 139 - 11 - 0.55, bz = 26, bw = 19, bh = 12.6, bd0 = 26;
      const pxz = [];
      for (let ix = 0; ix <= 6; ix++) for (let iz = 0; iz <= 1; iz++) pxz.push([bx - iz * 1.0, bz - bd0 / 2 + ix * (bd0 / 6)]);
      for (const [px, pz] of pxz) ocyl('metalGal', 0.045, 0.055, bh, px, 0, pz, 6);
      for (let yy = 2.1; yy < bh; yy += 2.1) { obox('metalGal', 0.07, 0.07, bd0 + 0.4, bx - 0.5, yy, bz); obox('metalGal', 1.3, 0.07, 0.07, bx - 0.5, yy, bz - bd0 / 2); }
      for (let ix = 0; ix < 6; ix++) { const zz = bz - bd0 / 2 + (ix + 0.5) * (bd0 / 6); for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(0.055, 3.1, 0.055); g.rotateX(k % 2 ? 0.86 : -0.86); g.translate(bx - 0.98, 1.1 + (k >> 1) * 2.1 + 0.7, zz); ob('metalGal', g); } }
      for (let p = 0; p < 4; p++) obox(p % 2 ? 'cgreen' : 'cblue', 0.03, 2.0, bd0 * 0.46, bx - 1.05, 0.5 + p * 2.7, bz - 4.5, 0, 2.2);
      obox('wood', 0.9, 0.08, bd0 * 0.7, bx - 0.55, 4.25, bz + 1.5);
    }
    // 外圈街道设施：路灯（双排）、防撞隔离墩、垃圾箱、木托盘堆、油桶、废弃车辆剪影、湿水面
    for (let x = -96; x <= 96; x += 24) {
      ocyl('metalDark', 0.09, 0.13, 8.2, x, 0.02, 119.9, 8); obox('metalDark', 1.7, 0.10, 0.10, x + 0.8, 8.15, 119.9); obox('emissive', 0.55, 0.16, 0.28, x + 1.55, 8.0, 119.9);
    }
    for (let z = -92; z <= 96; z += 26) {
      ocyl('metalDark', 0.09, 0.13, 8.2, 127.2, 0.02, z, 8); obox('metalDark', 0.10, 0.10, 1.7, 127.2, 8.15, z + 0.8); obox('emissive', 0.28, 0.16, 0.55, 127.2, 8.0, z + 1.55);
      ocyl('metalDark', 0.09, 0.13, 8.2, -125.8, 0.02, z + 9, 8); obox('metalDark', 0.10, 0.10, 1.7, -125.8, 8.15, z + 9.8); obox('emissive', 0.28, 0.16, 0.55, -125.8, 8.0, z + 10.55);
    }
    const carCols = ['cblue', 'cgrey', 'cred', 'cochre'];
    for (const [cx, cz, ry] of [[-66, 110.2, 0.08], [18, 110.5, -0.04], [72, 117.8, 3.10], [120.2, 42, 1.52]]) {
      // 报废车辆：底盘 + 车身 + 座舱 + 引擎盖 + 轮拱黑胎
      obox('metalDark', 4.2, 0.52, 1.72, cx, 0.28, cz, ry); obox(carCols[(OR() * carCols.length) | 0], 4.0, 0.46, 1.78, cx, 0.56, cz, ry, 2.2);
      obox(carCols[(OR() * carCols.length) | 0], 2.2, 0.52, 1.58, cx - Math.cos(ry) * 0.25, 1.02, cz + Math.sin(ry) * 0.25, ry, 2.2);
      obox('windowDark', 1.9, 0.38, 1.62, cx - Math.cos(ry) * 0.25, 1.08, cz + Math.sin(ry) * 0.25, ry, 2.0);
      for (const sx of [-1.3, 1.3]) for (const sz of [-0.86, 0.86]) ocyl('tire', 0.34, 0.34, 0.22, cx + sx * Math.cos(ry) - sz * Math.sin(ry), 0.16, cz - sx * Math.sin(ry) + sz * Math.cos(ry), 10, ry);
    }
    for (let x = -100; x <= 100; x += 16) {
      if (OR() < 0.45) obox('concrete', 2.0, 0.85, 0.55, x, 0.02, 108.6, 0.02, 2.0);
      if (OR() < 0.32) { obox('cgreen', 1.25, 1.1, 0.95, x + 5, 0.06, 112.4, OR() * 0.4); obox('metalDark', 1.35, 0.10, 1.05, x + 5, 1.18, 112.4, 0.10); }
      if (OR() < 0.35) { for (let k = 0; k < 3; k++) obox('wood', 1.2, 0.12, 1.0, x - 4, 0.08 + k * 0.13, 112.2 + (k % 2) * 0.08, OR() * 0.5, 1.6); }
      if (OR() < 0.38) for (let k = 0; k < 2; k++) { const ox2 = x + 7 + k * 0.72; ocyl(k ? 'rust' : 'cblue', 0.30, 0.30, 0.9, ox2, 0.04, 109.3, 10); ocyl('metalDark', 0.31, 0.31, 0.04, ox2, 0.50, 109.3, 10); ocyl('metalDark', 0.31, 0.31, 0.04, ox2, 0.92, 109.3, 10); }
    }
    // 外围港区/东侧堆场散件：缆桩、护栏、油桶、托盘、吊具
    for (let z = -120; z <= 100; z += 11) { if (Math.abs(z) < 18) continue; ocyl('metalDark', 0.22, 0.28, 0.62, 160.5, 0.02, z, 8); ocyl('metalDark', 0.15, 0.15, 0.34, 160.5, 0.62, z, 8); }
    for (let z = -96; z <= 96; z += 20) {
      if (OR() < 0.6) for (let k = 0; k < 3; k++) ocyl(k === 0 ? 'cred' : 'rust', 0.30, 0.30, 0.9, 128.6 + (k % 2) * 0.7, 0.04, z + k * 0.32, 10);
      if (OR() < 0.5) { obox('wood', 1.2, 0.14, 1.0, 116.6, 0.1, z + 4, OR() * 0.6, 1.6); obox('wood', 1.2, 0.14, 1.0, 116.6, 0.35, z + 4, OR() * 0.6, 1.6); }
    }
    // 外围地面积水（BUILD 52b：旧灰色平贴水坑全部换成统一的不规则积水面 —— 同材质、同 SSR 遮罩、同雨滴/子弹物理）
    if (addPuddleFn) {
      for (const [px, pz, rx, rz] of [[-74, 112.6, 6.4, 2.3], [-20, 114.8, 7.2, 2.5], [38, 113.9, 6.8, 2.4], [86, 114.2, 5.8, 2.1], [126.4, -52, 2.4, 6.8], [127.0, 34, 2.5, 7.4], [127.4, 88, 2.2, 6.2], [-129.8, 18, 2.4, 7.0], [-129.2, -24, 2.3, 6.2]]) {
        addPuddleFn(rx, rz, px, pz, 0.036, rr(-0.25, 0.25));
      }
    }
    // 防波堤 / 岸墙（外侧近景，和界内断墙之间形成层次）
    for (let z = -125; z <= 125; z += 16) { if (Math.abs(z) < 22) continue; obox('concrete', 0.9, 4.2, 10.5, 166, -1.4, z, 0, 3.2); obox('trim', 1.3, 0.45, 10.8, 166, 2.8, z, 0, 2.4); }
    // 东侧外港：堆场、仓库、输电塔与灯塔
    outerBlock('corrugated', 139, -68, 24, 36, 9.2, 1, { tank: false, roof: true, lit: 0.05, broken: 0.15 });
    outerBlock('brick', 139, -22, 20, 26, 15.5, 5, { lit: 0.12, chimney: 4 });
    outerBlock('cream', 139, 26, 22, 28, 12.5, 4, { lit: 0.12 });
    outerBlock('concrete', 138, 78, 24, 30, 16.5, 5, { lit: 0.10, chimney: 6 });
    oplane('concfloor', 42, 220, 132, 0.008, 0, 5);
    for (const [cx, cz, st] of [[117, -88, 3], [124, -84, 2], [117, 50, 2], [124, 55, 3], [117, 102, 2], [124, 106, 2], [117, 118, 3]]) {
      for (let s = 0; s < st; s++) obox(cpal[(OR() * cpal.length) | 0], 6.1, 2.6, 2.45, cx, 0.03 + s * 2.61, cz, orr(-0.04, 0.04), 2.2);
    }
    // 灯塔：圆柱塔身 + 灯室 + 红色航标灯
    for (let i = 0; i < 8; i++) ocyl(i % 2 ? 'cred' : 'white', 2.0 - i * 0.11, 2.15 - i * 0.11, 4.0, 157, i * 4.0, -118, 16);
    ocyl('metalDark', 2.0, 2.0, 0.35, 157, 32.1, -118, 16);
    ocyl('glass', 1.55, 1.55, 3.0, 157, 32.45, -118, 16);
    const lh = new THREE.ConeGeometry(1.95, 2.0, 16); lh.translate(157, 36.45, -118); ob('corrugated', lh);
    ocyl('lampRed', 0.28, 0.28, 0.45, 157, 37.9, -118, 8);
    // 西侧外圈：工厂、仓库、烟囱、水塔与破损高架引桥
    outerBlock('brick', -137, -82, 26, 30, 14, 4, { lit: 0.10, chimney: 13, tank: false });
    outerBlock('corrugated', -142, -40, 28, 36, 10.5, 1, { tank: false, roof: true, lit: 0.06 });
    outerBlock('concrete', -137, 4, 24, 30, 17.5, 5, { lit: 0.12 });
    outerBlock('cream', -140, 48, 24, 28, 12.8, 4, { lit: 0.12 });
    outerBlock('white', -136, 92, 22, 26, 13.5, 4, { lit: 0.10, chimney: 5 });
    oplane('concfloor', 44, 240, -134, 0.008, 0, 5);
    // 工业烟囱（高 44m，红白警示环）
    for (let i = 0; i < 9; i++) ocyl(i === 7 || i === 8 ? 'cred' : 'brick', 1.35 - i * 0.105, 1.52 - i * 0.105, 4.9, -157, i * 4.9, -112, 12);
    ocyl('trimDark', 1.5, 1.5, 0.45, -157, 44.1, -112, 12);
    ocyl('lampRed', 0.22, 0.22, 0.35, -157, 44.6, -112, 8);
    // 水塔（钢结构）
    for (const [lx, lz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) ocyl('metalDark', 0.18, 0.24, 18, -158 + lx, 0, 30 + lz, 8);
    for (const yy of [5, 11, 16.5]) { obox('metalDark', 5.0, 0.14, 0.14, -158, yy, 30 - 2.2); obox('metalDark', 5.0, 0.14, 0.14, -158, yy, 30 + 2.2); obox('metalDark', 0.14, 0.14, 5.0, -158 - 2.2, yy, 30); obox('metalDark', 0.14, 0.14, 5.0, -158 + 2.2, yy, 30); }
    ocyl('rust', 3.6, 3.6, 4.6, -158, 18.0, 30, 16); ocyl('corrugated', 0.15, 3.8, 1.8, -158, 22.6, 30, 16); ocyl('rust', 3.7, 3.7, 0.18, -158, 20.8, 30, 16);
    // 破损高架引桥：从西门天桥方向延伸出去，柱 + 箱梁 + 断口
    for (let z = -58; z <= 64; z += 18) { ocyl('concrete', 0.95, 1.15, 8.3, -137, 0.02, z, 8); obox('concrete', 4.8, 0.75, 1.7, -137, 7.4, z); }
    for (let z = -54; z <= 54; z += 12) { obox('concrete', 8.8, 0.85, 11.7, -137, 8.25, z + 3, 0, 3); obox('trimDark', 0.35, 1.05, 11.7, -141.3, 9.1, z + 3, 0, 2); obox('trimDark', 0.35, 1.05, 11.7, -132.7, 9.1, z + 3, 0, 2); }
    for (const z of [-54, -18, 18, 54]) { ocyl('metalDark', 0.08, 0.11, 8.5, -139.5, 9.6, z, 7); obox('metalDark', 0.1, 0.1, 3.2, -139.5, 18.0, z + 1.5); obox('emissive', 0.28, 0.12, 0.52, -139.5, 17.88, z + 3.1); }
    // 外侧电线杆/高压电塔剪影
    for (let z = -112; z <= 112; z += 28) { ocyl('metalDark', 0.24, 0.38, 18, 111, 0, z, 6); obox('metalDark', 9, 0.3, 0.3, 111, 14.6, z); obox('metalDark', 6, 0.25, 0.25, 111, 16.4, z); obox('metalDark', 0.25, 4.2, 0.25, 111, 11.8, z); }

    // 合并近圈外围网格：同样按空间单元分块 + 视锥剔除（外围环整圈只在相机朝向的一侧提交）
    for (const [key, geos] of outerBuckets) {
      if (!geos.length || !M[key]) continue;
      const cellMap = splitCells(geos);
      for (const [ck, cgeos] of cellMap) {
        const merged = BGU.mergeGeometries(cgeos, false); if (!merged) { console.warn('outer merge fail', key, ck, cgeos.length, cgeos[0] && Object.keys(cgeos[0].attributes), cgeos[1] && Object.keys(cgeos[1].attributes)); continue; }
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, M[key]); mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = ck !== 'big'; mesh.matrixAutoUpdate = false;
        mesh.name = 'outerNear_' + key + '_' + ck; scene.add(mesh);
      }
      geos.length = 0;
    }

    // ---------------- 2) 水域（外围港口海面，允许合理镜面反射） ----------------
    {
      const seaTex = rippleTex.clone(); seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping; seaTex.repeat.set(26, 20); seaTex.needsUpdate = true;
      const seaMat = new THREE.MeshPhysicalMaterial({
        color: 0x172c33, roughness: 0.16, metalness: 0.36, clearcoat: 0.9, clearcoatRoughness: 0.11,
        envMapIntensity: 0.95, normalMap: seaTex, normalScale: new THREE.Vector2(0.65, 0.65),
      });
      const mkSea = (w, d, x, z) => {
        const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, 0.028, z);
        const m = new THREE.Mesh(g, seaMat); m.receiveShadow = false; m.frustumCulled = false; m.name = 'outerSea'; scene.add(m); return m;
      };
      mkSea(560, 760, 400, -160); // 东侧海面
      mkSea(260, 200, 0, -236);   // 北侧港池（中央留出海面视线）
      mkSea(560, 260, 0, -476);    // 远海
      seaMat.userData.seaTex = seaTex;
      outerSeaMat = seaMat;
    }

    // ---------------- 3) 远景巨构天际线 ----------------
    const farMega = new THREE.Group(); farMega.name = 'farMegastructures';
    const megaConcrete = [], megaSteel = [], megaDark = [], megaLights = [];
    const mbox = (arr, w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); arr.push(g.toNonIndexed()); };
    const mcyl = (arr, rt, rb, h, x, y, z, seg = 12, ry = 0) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); arr.push(g.toNonIndexed()); };
    const mcone = (arr, r, h, x, y, z, seg = 12) => { const g = new THREE.ConeGeometry(r, h, seg); g.translate(x, y + h / 2, z); arr.push(g.toNonIndexed()); };
    const msphere = (arr, r, x, y, z, sy = 1) => { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(1, sy, 1); g.translate(x, y, z); arr.push(g.toNonIndexed()); };
    const mbeam = (arr, a, b, th) => { // 任意两点间方梁
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = dir.length();
      const g = new THREE.BoxGeometry(th, th, len); g.lookAt(dir); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); arr.push(g.toNonIndexed());
    };

    // 3.1 北面地平线：海啸风暴屏障（巨闸门）+ 中央超高层残塔
    const bz = -430;
    mbox(megaConcrete, 520, 22, 22, 0, 0, bz); // 主坝体
    // BUILD 63c：主坝体竖向扶壁/中腰线脚/顶部压梁（远距离几何明暗层次，8× 镜下不显整面平墙）
    for (let x = -252; x <= 252; x += 12) mbox(megaConcrete, 2.2, 23.5, 3.2, x, 0, bz + 11.4);
    mbox(megaDark, 520, 2.4, 2.2, 0, 8.6, bz + 11.1);
    mbox(megaSteel, 522, 1.4, 26, 0, 21.5, bz - 1.0);
    for (let i = 0; i < 9; i++) {
      const x = -240 + i * 60;
      mbox(megaConcrete, 17, 50, 26, x, 0, bz - 2);
      mbox(megaSteel, 10, 34, 5, x, 14, bz + 14);
      mbox(megaDark, 7.5, 24, 2, x, 18, bz + 17); // 闸口凹槽
      mbox(megaConcrete, 24, 5, 28, x, 50, bz - 2);
      for (let k = 0; k < 4; k++) mbox(megaLights, 0.8, 1.1, 0.6, x - 7 + k * 4.6, 21, bz + 18.3);
      mbox(megaLights, 1.2, 1.2, 1.2, x - 8, 56, bz - 2); mbox(megaLights, 1.2, 1.2, 1.2, x + 8, 56, bz - 2);
      mbeam(megaSteel, [x, 54, bz], [x + 55, 54, bz], 1.0);
    }
    mbox(megaConcrete, 524, 4, 24, 0, 55, bz);
    // 闸门顶部检修塔吊与巨型标识牌
    for (const x of [-120, 120]) {
      mbox(megaSteel, 4, 30, 4, x, 59, bz);
      mbox(megaSteel, 46, 3, 3, x + 16, 86, bz);
      mbeam(megaSteel, [x, 89, bz], [x + 36, 86, bz], 1.0);
      mbox(megaSteel, 2, 12, 2, x + 36, 76, bz);
      mbox(megaLights, 1.6, 1.6, 1.6, x, 90, bz);
    }
    mbox(megaSteel, 150, 14, 2.0, 0, 38, bz + 13.2);
    mbox(megaLights, 120, 2.2, 2.4, 0, 45, bz + 13.8);
    // 巨构背后更远的超级残塔（北偏东）
    const stx = 28, stz = -540;
    mbox(megaConcrete, 54, 92, 54, stx, 0, stz); mbox(megaDark, 44, 5, 44, stx, 92, stz);
    mbox(megaConcrete, 40, 58, 40, stx, 97, stz); mbox(megaSteel, 46, 4, 46, stx, 155, stz);
    mbox(megaConcrete, 27, 48, 27, stx + 2, 159, stz); mbox(megaSteel, 14, 30, 14, stx + 2, 207, stz, 0.2);
    mcyl(megaSteel, 1.5, 2.5, 44, stx + 2, 237, stz, 8);
    for (let i = 0; i < 8; i++) mbox(megaLights, 2.2, 0.8, 0.6, stx - 14 + i * 4, 102 + (i % 2) * 18, stz + 20.6);
    mbox(megaLights, 2.4, 2.4, 2.4, stx + 2, 282, stz);
    // 巨塔悬挑平台 / 破损断角
    mbox(megaSteel, 64, 3, 20, stx - 28, 134, stz + 10); mbox(megaDark, 18, 28, 14, stx - 55, 136, stz + 10);
    // BUILD 63 2.4：主塔外挂钢架 / 多层检修平台 / 格构桅杆与碟形天线剪影（AX-338 8× 远景不再光板）
    {
      for (const dz of [-12, 0, 12]) {
        mbox(megaSteel, 1.3, 176, 1.3, stx + 22.5, 94, stz + dz);
        mbox(megaDark, 0.8, 176, 0.8, stx + 22.8, 94, stz + dz - 0.9);
      }
      for (let lv = 0; lv < 8; lv++) {
        const y = 100 + lv * 21.5;
        mbox(megaSteel, 1.0, 0.9, 28.5, stx + 23.0, y, stz);
        mbox(megaSteel, 3.8, 0.45, 28.5, stx + 24.4, y + 0.9, stz);
        for (let k = 0; k < 7; k++) mbox(megaSteel, 0.28, 2.3, 0.28, stx + 26.2, y + 1.2, stz - 12.6 + k * 4.2);
        mbox(megaDark, 0.26, 0.26, 28.5, stx + 26.2, y + 3.4, stz);
        mbeam(megaSteel, [stx + 23.2, y + 1.2, stz - 12], [stx + 23.2, y + 21.3, stz + 12], 0.55);
        mbeam(megaSteel, [stx + 23.4, y + 21.3, stz - 12], [stx + 23.4, y + 1.2, stz + 12], 0.55);
      }
      for (let k = 0; k < 4; k++) {
        const cx0 = stx - 17 + k * 11.5;
        mbox(megaSteel, 1.15, 132, 1.15, cx0, 94, stz + 21.8);
        if (k < 3) {
          mbox(megaSteel, 11.8, 0.65, 1.0, cx0 + 5.75, 94 + (k % 2 ? 47 : 26), stz + 22.1);
          mbeam(megaSteel, [cx0, 96, stz + 22.4], [cx0 + 11.5, 118, stz + 22.4], 0.5);
          mbeam(megaSteel, [cx0 + 11.5, 146, stz + 22.4], [cx0, 168, stz + 22.4], 0.5);
        }
      }
      for (const [py, pw] of [[132, 34], [170, 26], [202, 18]]) {
        mbox(megaSteel, pw, 0.8, 4.6, stx + 2, py, stz + 24.2);
        for (let k = 0; k < Math.floor(pw / 3); k++) mbox(megaSteel, 0.24, 2.0, 0.24, stx + 2 - pw * 0.46 + k * 2.8, py + 1.0, stz + 26.2);
      }
      const ty0 = 278;
      for (const [ox, oz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) mbeam(megaSteel, [stx + 2 + ox, ty0, stz + oz], [stx + 2 + ox * 0.35, ty0 + 42, stz + oz * 0.35], 0.42);
      for (let k = 0; k < 4; k++) {
        const yy = ty0 + 8 + k * 8.5, ww = 4.6 - k * 0.8;
        mbox(megaSteel, ww, 0.32, ww, stx + 2, yy, stz);
        mbox(megaDark, ww * 0.78, 0.28, ww * 0.78, stx + 2, yy + 4.0, stz);
        mbeam(megaSteel, [stx + 2 - ww * 0.45, yy + 0.2, stz], [stx + 2 + ww * 0.45, yy + 4.2, stz], 0.26);
        mbeam(megaSteel, [stx + 2 + ww * 0.45, yy + 0.2, stz], [stx + 2 - ww * 0.45, yy + 4.2, stz], 0.26);
      }
      mbox(megaSteel, 9.5, 0.55, 0.7, stx + 2, ty0 + 26, stz); mbox(megaSteel, 5.5, 0.45, 0.6, stx + 2, ty0 + 33, stz);
      mbox(megaDark, 2.6, 2.6, 2.6, stx + 2, ty0 + 43.5, stz);
      mcyl(megaSteel, 1.8, 0.5, 1.2, stx + 8.2, ty0 + 18, stz + 3.8, 10, 0.4); mbox(megaLights, 0.75, 0.75, 0.75, stx + 8.2, ty0 + 18.9, stz + 3.8);
      mcyl(megaSteel, 1.25, 0.4, 1.0, stx + 5.4, ty0 + 10, stz + 4.6, 10, -0.3);
      mbox(megaLights, 1.5, 1.5, 1.5, stx + 2, ty0 + 46.5, stz);
      mbox(megaLights, 0.9, 0.9, 0.9, stx + 24.8, 264, stz - 6);
    }
    // 3.2 北偏东：搁浅的 SUPER CARGO 巨轮
    {
      const sx = 112, sz = -286, ry = -0.22, cs = Math.cos(ry), sn = Math.sin(ry);
      const shipBox = (arr, w, h, d, lx, y, lz) => mbox(arr, w, h, d, sx + lx * cs + lz * sn, y, sz - lx * sn + lz * cs, ry);
      shipBox(megaSteel, 34, 15, 150, 0, -3, 0);
      shipBox(megaDark, 33, 7, 118, 0, 12, -10);
      mcone(megaSteel, 17, 45, sx + 0 * cs + 98 * sn, 10, sz - 0 * sn + 98 * cs, 4); // 船艏简化（偏东）
      // 上层建筑（船艉）
      shipBox(megaConcrete, 26, 24, 26, 0, 19, -52); shipBox(megaConcrete, 20, 16, 20, 0, 43, -52);
      shipBox(megaSteel, 22, 3, 22, 0, 59, -52);
      mcyl(megaSteel, 1.2, 1.6, 22, sx + 0 * cs + (-52) * sn, 62, sz - 0 * sn + (-52) * cs, 8);
      shipBox(megaDark, 13, 10, 9, -5, 62, -38);
      // 甲板集装箱排（用巨构深色/钢色/亮色点缀）
      for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) for (let s = 0; s < (r < 2 ? 3 : 2); s++) {
        const arr = (r + c) % 5 === 0 ? megaConcrete : ((r + c) % 3 === 0 ? megaDark : megaSteel);
        shipBox(arr, 5.8, 2.5, 11.8, -10 + r * 6.6, 18.5 + s * 2.6, -4 + c * 12.6);
      }
      shipBox(megaLights, 2.0, 2.0, 2.0, sx + 0 * cs + (-52) * sn, 85, sz - 0 * sn + (-52) * cs);
    }
    // 3.3 西偏北：巨构能源城（双曲线冷却塔 ×2 + 反应堆穹顶 + 高塔）
    {
      const cx = -305, cz = -235;
      for (const ox of [-46, 18]) {
        mcyl(megaConcrete, 31, 38, 18, cx + ox, 0, cz, 16);
        mcyl(megaConcrete, 25, 31, 34, cx + ox, 18, cz, 16);
        mcyl(megaConcrete, 22, 25, 30, cx + ox, 52, cz, 16);
        mcyl(megaDark, 23, 21, 3, cx + ox, 82, cz, 16);
      }
      msphere(megaConcrete, 40, cx + 76, 24, cz + 22, 0.62);
      mcyl(megaSteel, 36, 42, 18, cx + 76, 0, cz + 22, 16);
      mbox(megaConcrete, 70, 30, 42, cx + 28, 0, cz + 56);
      for (let i = 0; i < 7; i++) mbox(megaLights, 2.0, 1.2, 0.5, cx + 0 + i * 8, 18, cz + 77.4);
      mbox(megaSteel, 14, 5, 14, cx - 8, 30, cz + 58); mcyl(megaSteel, 2, 3, 70, cx - 8, 35, cz + 58, 10);
      mbox(megaLights, 2.0, 2.0, 2.0, cx - 8, 105, cz + 58);
      // 支撑巨构的连接管廊 / 栈桥
      mbox(megaSteel, 120, 4, 5, cx + 70, 24, cz - 14); mbox(megaSteel, 4, 20, 4, cx + 130, 4, cz - 14); mbox(megaSteel, 4, 20, 4, cx + 30, 4, cz - 14);
    }
    // 3.4 东偏北：巨型海堤 + 三塔石化/潮汐电站
    {
      const ex = 320, ez = -150;
      mbox(megaConcrete, 28, 64, 280, ex, 0, ez);
      for (let i = -5; i <= 5; i++) { mbox(megaConcrete, 38, 74, 16, ex - 6, 0, ez + i * 26); mbox(megaDark, 10, 48, 11, ex - 23, 14, ez + i * 26); }
      mbox(megaSteel, 35, 6, 285, ex - 6, 74, ez);
      for (const oz of [-80, 0, 80]) {
        mcyl(megaConcrete, 12, 17, 92, ex - 14, 0, ez + oz, 14);
        mcyl(megaConcrete, 8, 12, 22, ex - 14, 92, ez + oz, 14);
        mbox(megaLights, 2.2, 2.2, 2.2, ex - 14, 116, ez + oz);
        mbeam(megaSteel, [ex - 30, 84, ez + oz], [ex - 1, 84, ez + oz], 1.6);
      }
      // 海堤排水分流渠（阶梯）
      for (let s = 0; s < 5; s++) mbox(megaConcrete, 10, 3, 260, ex + 20 + s * 6, 44 - s * 8, ez);
    }
    // 3.5 西侧地平线：跨海悬索桥 + 废墟巨厦
    {
      // 悬索桥沿 z 方向延伸，横跨西侧海湾
      const bx = -395;
      for (const zt of [-150, 40, 230]) {
        mbox(megaSteel, 12, 138, 12, bx, 0, zt); mbox(megaSteel, 18, 5, 12, bx, 102, zt); mbox(megaSteel, 18, 5, 12, bx, 136, zt);
        mbox(megaLights, 2.2, 2.2, 2.2, bx, 142, zt); mbox(megaLights, 2.2, 2.2, 2.2, bx, 108, zt);
      }
      // 桥面（略高于海面）+ 桥墩
      mbox(megaConcrete, 16, 4, 470, bx, 86, 40);
      for (let z = -190; z <= 270; z += 38) mbox(megaConcrete, 9, 86, 10, bx, 0, z);
      // 主缆（分段直线近似悬链）
      function cableBetweenZ(z0, z1, x, yTop, yMid) {
        const n = 10, pts = [];
        for (let i = 0; i <= n; i++) { const t = i / n; const y = yTop - (yTop - yMid) * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)) * 0.5 - (yTop - yMid) * 0.25 * Math.sin(t * Math.PI); pts.push([x, Math.min(yTop, yMid + (yTop - yMid) * Math.pow(Math.abs(t * 2 - 1), 1.5) * 0 + (yTop - yMid) * (1 - 4 * t * (1 - t)) * 0.42 + (yTop - yMid) * 0.12), z0 + (z1 - z0) * t]); }
        for (let i = 0; i < n; i++) mbeam(megaSteel, pts[i], pts[i + 1], 1.4);
        for (let i = 1; i < n - 1; i += 1) mbeam(megaSteel, pts[i], [bx, 90, pts[i][2]], 0.45);
      }
      cableBetweenZ(-150, 40, bx - 7, 130, 96); cableBetweenZ(40, 230, bx - 7, 130, 96);
      cableBetweenZ(-150, 40, bx + 7, 130, 96); cableBetweenZ(40, 230, bx + 7, 130, 96);
      // 桥头巨厦（西偏南/西北）
      for (const [tx, tz, tw, th, td] of [[-285, 180, 46, 108, 46], [-312, 128, 34, 152, 34], [-260, 238, 32, 86, 38]]) {
        mbox(megaConcrete, tw, th * 0.62, td, tx, 0, tz); mbox(megaSteel, tw + 2, 4, td + 2, tx, th * 0.62, tz);
        mbox(megaConcrete, tw * 0.72, th * 0.32, td * 0.72, tx + 2, th * 0.62 + 4, tz); mbox(megaSteel, tw * 0.8, 3, td * 0.8, tx + 2, th * 0.94 + 4, tz);
        mbox(megaDark, tw * 0.26, th * 0.12, td * 0.26, tx + 4, th * 0.94 + 7, tz);
        for (let i = 0; i < 5; i++) mbox(megaLights, 1.8, 1.0, 0.5, tx - tw * 0.28 + i * tw * 0.14, th * 0.64 + 4, tz + td * 0.5 + 1.4);
        // BUILD 63：巨厦立面分块——竖向壁柱/横向腰线/深色窗带/外挂钢桁架与屋顶桅杆（8× 镜不露光面盒）
        for (let r = 0; r < Math.floor(th / 9); r++) {
          const fy = 4 + r * 9;
          if (fy > th * 0.93) break;
          mbox(megaSteel, tw + 1.0, 0.9, td + 1.0, tx, fy, tz);
          for (let c = 0; c < 4; c++) mbox(megaDark, tw * 0.14, 4.2, 0.5, tx - tw * 0.32 + c * tw * 0.21, fy + 3.4, tz + td * 0.5 + 0.18);
        }
        for (let c = 0; c < 6; c++) {
          const vx = tx - tw * 0.5 + c * tw / 5;
          mbox(megaConcrete, 1.5, th * 0.60, 1.6, vx, 0, tz + td * 0.5 + 0.4);
        }
        for (let k = 0; k < 6; k++) mbeam(megaSteel, [tx - tw * 0.44, 8 + k * th * 0.08, tz + td * 0.5 + 1.2], [tx + tw * 0.44, 8 + (k + 1) * th * 0.08, tz + td * 0.5 + 1.2], 0.45);
        mcyl(megaSteel, 0.5, 0.9, 20, tx + 4, th, tz, 8); mbox(megaLights, 2.0, 2.0, 2.0, tx + 4, th + 20, tz);
      }
    }
    // 3.6 东南远景：巨型潮汐涡轮阵列 / 龙门巨构 + 离岸数据中心塔
    {
      const dx = 245, dz = 300;
      mbox(megaConcrete, 88, 26, 88, dx, 0, dz);
      for (const [ox, oz] of [[-34, -34], [34, -34], [-34, 34], [34, 34]]) { mcyl(megaConcrete, 8, 11, 78, dx + ox, 26, dz + oz, 12); mbox(megaLights, 1.8, 1.8, 1.8, dx + ox, 105, dz + oz); }
      mbox(megaSteel, 76, 7, 76, dx, 104, dz); mbox(megaDark, 44, 16, 44, dx, 111, dz);
      mbox(megaConcrete, 10, 60, 10, dx, 127, dz); mcyl(megaSteel, 1.2, 1.8, 28, dx, 187, dz, 8); mbox(megaLights, 2.2, 2.2, 2.2, dx, 217, dz);
      for (let i = 0; i < 3; i++) { const a = i * 2.1; mbox(megaConcrete, 56, 24, 22, dx + Math.cos(a) * 62, 0, dz + Math.sin(a) * 62, a); }
    }

    // 3.7 BUILD 59：远景天际线碎层次（阶梯屋顶 / 水塔 / 塔吊剪影 / 避雷针 / 零星暖黄窗灯 / 退台裙楼）
    {
      const sr = (a) => { a = Math.sin(a * 127.1 + 17.3) * 43758.5453; return a - Math.floor(a); };
      const skyline = [
        [-236, -412, 24, 46, 22, 46], [-205, -438, 18, 74, 18, 60], [-168, -404, 28, 38, 26, 34],
        [-132, -446, 20, 58, 20, 50], [-96, -418, 26, 44, 24, 40], [-64, -454, 18, 88, 18, 72],
        [-36, -432, 22, 62, 22, 52], [64, -426, 24, 70, 24, 58], [96, -448, 18, 54, 20, 44],
        [130, -404, 26, 42, 28, 36], [166, -438, 20, 80, 20, 64], [198, -410, 24, 50, 26, 36], [232, -442, 18, 66, 18, 54],
      ];
      for (let i = 0; i < skyline.length; i++) {
        const [bx, bz, bw, bh, bd, sh] = skyline[i];
        const baseH = sh * 0.52, midH = sh * 0.72, topH = bh * 0.38;
        mbox(megaConcrete, bw * 1.18, baseH, bd * 1.12, bx, 0, bz);                       // 退台裙楼
        mbox(megaSteel, bw, 2.2, bd, bx, baseH, bz);                                     // 裙楼檐口
        mbox(megaDark, bw * 0.88, midH - baseH, bd * 0.86, bx + (sr(i) - 0.5) * 3, baseH, bz); // 主体
        mbox(megaConcrete, bw * 0.64, 2.0, bd * 0.64, bx, midH, bz);                     // 二级退台压顶
        mbox(megaSteel, bw * 0.56, topH, bd * 0.56, bx, midH, bz);                       // 退台塔冠
        mbox(megaDark, bw * 0.32, 4.0, bd * 0.32, bx, midH + topH, bz);                  // 设备顶层
        // 屋顶水塔
        if (i % 3 === 0) {
          const wx = bx - bw * 0.20, wz = bz + bd * 0.16, ty = midH + topH + 4;
          for (const [ox, oz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) mbeam(megaSteel, [wx + ox, ty, wz + oz], [wx + ox, ty + 5.5, wz + oz], 0.45);
          mcyl(megaConcrete, 2.8, 3.0, 5.2, wx, ty + 5.5, wz, 8); mcone(megaDark, 3.2, 3.2, wx, ty + 10.7, wz, 8);
        }
        // 少量水塔/机房/通风井
        mbox(megaDark, bw * 0.18, 5.5, bd * 0.18, bx + bw * 0.24, midH + topH + 4, bz - bd * 0.18);
        // 避雷针 / 通信桅杆
        const antH = 14 + sr(i + 8) * 22;
        mbeam(megaSteel, [bx + bw * 0.10, midH + topH + 4, bz - bd * 0.08], [bx + bw * 0.10, midH + topH + 4 + antH, bz - bd * 0.08], 0.55);
        mbox(megaLights, 1.3, 1.3, 1.3, bx + bw * 0.10, midH + topH + 4 + antH, bz - bd * 0.08);
        // 零星暖黄窗灯（面向城区的南立面，不成片）
        const rows = Math.min(7, Math.floor((midH - baseH) / 7));
        for (let r = 0; r < rows; r++) for (let c = 0; c < 5; c++) {
          if (sr(i * 11 + r * 5 + c * 3) > 0.24) continue;
          mbox(megaLights, 1.5, 1.2, 0.5, bx - bw * 0.30 + c * bw * 0.15, baseH + 5 + r * 6.2, bz + bd * 0.44);
        }
        // 外挂消防梯/阳台碎线
        if (i % 2 === 0) for (let r = 1; r < rows; r++) mbox(megaSteel, bw * 0.22, 0.8, 1.6, bx + bw * 0.38, baseH + 4.4 + r * 6.2, bz + bd * 0.45);
        // BUILD 61：远景天际线向红砖主楼精度对齐 —— AX-338 8× 开镜也不露光面方块破绽
        //  转角壁柱 / 内凹窗框+窗台+玻璃 / 楼层腰线+檐口 / 空调外机 / 铁艺阳台 / 屋顶女儿墙与水塔设备
        const mw = bw * 0.88, md = bd * 0.86, mx0 = bx + (sr(i) - 0.5) * 3, bodyH = midH - baseH;
        const zS = bz + md / 2, zN = bz - md / 2, xE = mx0 + mw / 2, xW = mx0 - mw / 2;
        for (const [cx2, cz2] of [[xW, zN], [xE, zN], [xW, zS], [xE, zS]]) {
          mbox(megaConcrete, 2.4, bodyH + topH * 0.35, 2.4, cx2, baseH, cz2); // 转角立柱（略外凸）
        }
        const nFloors = Math.max(2, Math.floor(bodyH / 6.2));
        for (let r = 0; r <= nFloors; r++) {
          const fy = baseH + r * (bodyH / Math.max(1, nFloors));
          mbox(megaSteel, mw + 1.3, 0.55, 0.9, mx0, fy, zS + 0.25); // 楼层腰线
          mbox(megaSteel, 0.9, 0.55, md + 0.9, xE + 0.25, fy, bz); mbox(megaSteel, 0.9, 0.55, md + 0.9, xW - 0.25, fy, bz);
        }
        // 南立面内凹窗阵列（窗框 + 窗台 + 深色玻璃 + 零星空调外机）
        const cols2 = Math.max(3, Math.round(bw / 7.2));
        for (let r = 0; r < nFloors; r++) {
          const wy = baseH + r * (bodyH / nFloors) + 2.15;
          for (let c = 0; c < cols2; c++) {
            const wx = xW + 2.3 + (c + 0.5) * ((mw - 4.6) / cols2);
            const ww = Math.min(3.6, (mw / cols2) * 0.56);
            mbox(megaDark, ww + 0.9, 4.1, 0.62, wx, wy - 0.35, zS + 0.08);          // 窗框外框
            mbox(megaDark, ww, 3.35, 0.30, wx, wy, zS + 0.38);                      // 内凹玻璃
            mbox(megaConcrete, ww + 1.5, 0.42, 1.15, wx, wy - 0.78, zS + 0.45);     // 凸出窗台
            mbox(megaConcrete, ww + 1.3, 0.36, 0.85, wx, wy + 3.72, zS + 0.34);     // 窗楣
            if (sr(i * 31 + r * 7 + c * 13) < 0.30) mbox(megaSteel, 1.55, 0.95, 0.85, wx + ww * 0.2, wy - 1.65, zS + 0.72); // 空调外机
            if (c === 0 && r % 2 === 1) { // 铁艺阳台
              mbox(megaConcrete, 5.4, 0.42, 2.2, wx, wy - 0.86, zS + 1.15);
              for (let b = 0; b < 5; b++) mbox(megaSteel, 0.20, 1.55, 0.20, wx - 2.45 + b * 1.22, wy - 0.45, zS + 2.05);
              mbox(megaSteel, 5.2, 0.18, 0.22, wx, wy + 0.98, zS + 2.05);
            }
          }
        }
        // 屋顶女儿墙 + 破损阶梯顶/设备间/通风管，强化天际线细碎层次
        const roofY2 = midH + topH, tw = bw * 0.56, td = bd * 0.56;
        for (const sz2 of [-1, 1]) mbox(megaConcrete, tw + 0.9, 1.5, 0.9, bx, roofY2, bz + sz2 * (td / 2 + 0.2));
        for (const sx2 of [-1, 1]) mbox(megaConcrete, 0.9, 1.5, td + 0.9, bx + sx2 * (tw / 2 + 0.2), roofY2, bz);
        mbox(megaConcrete, tw * 0.34, roofY2 * 0.09 + 2.2, td * 0.34, bx - tw * 0.16, roofY2 + 1.2, bz - td * 0.10);
        mbox(megaDark, tw * 0.16, 3.4, td * 0.16, bx + tw * 0.22, roofY2 + 1.2, bz + td * 0.12);
        mcyl(megaSteel, 0.95, 1.1, 5.5, bx + tw * 0.05, roofY2 + 1.2, bz - td * 0.18, 8);
        mcone(megaDark, 1.25, 1.3, bx + tw * 0.05, roofY2 + 6.7, bz - td * 0.18, 8);
        // BUILD 65 2.5：三栋最高塔楼各自定制塔冠剪影，告别复制粘贴的“宝塔楼”
        if (i === 1) {
          // 装饰艺术尖顶塔：三级收分肩部 + 灯笼顶 + 中央长针 + 四角小尖塔
          for (let k = 0; k < 3; k++) {
            const cw = tw * (0.82 - k * 0.20);
            mbox(k % 2 ? megaSteel : megaConcrete, cw, 3.4, td * (0.82 - k * 0.20), bx, roofY2 + 1.4 + k * 3.4, bz);
            mbox(megaSteel, cw + 0.7, 0.42, td * (0.82 - k * 0.20) + 0.7, bx, roofY2 + 4.6 + k * 3.4, bz);
          }
          const ly = roofY2 + 11.6;
          mbox(megaDark, tw * 0.24, 5.2, td * 0.24, bx, ly, bz);
          mbox(megaConcrete, tw * 0.30, 0.6, td * 0.30, bx, ly + 5.2, bz);
          mbeam(megaSteel, [bx, ly + 5.6, bz], [bx, ly + 27, bz], 0.72);
          mbox(megaLights, 1.15, 1.15, 1.15, bx, ly + 22.5, bz);
          for (const [px2, pz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const cx2 = bx + px2 * tw * 0.35, cz2 = bz + pz2 * td * 0.35;
            mbox(megaConcrete, 2.6, 8.2, 2.6, cx2, roofY2 + 1.4, cz2);
            mbeam(megaSteel, [cx2, roofY2 + 9.6, cz2], [cx2, roofY2 + 18.0, cz2], 0.42);
          }
        } else if (i === 5) {
          // 双塔门廊式塔冠：中央玻璃中庭 + 两座错高副塔 + 空中连廊与拉索桅杆
          mbox(megaDark, tw * 0.34, 12.5, td * 0.36, bx, roofY2 + 1.2, bz);
          mbox(megaSteel, tw * 0.38, 0.8, td * 0.42, bx, roofY2 + 13.7, bz);
          for (const s of [-1, 1]) {
            const cx2 = bx + s * tw * 0.31, hh2 = s < 0 ? 21.5 : 15.5;
            mbox(megaConcrete, tw * 0.34, hh2, td * 0.66, cx2, roofY2 + 1.2, bz);
            mbox(megaSteel, tw * 0.38, 1.6, td * 0.70, cx2, roofY2 + 1.2 + hh2, bz);
            mbox(megaDark, tw * 0.22, 4.2, td * 0.42, cx2, roofY2 + 2.8 + hh2, bz);
            mbeam(megaSteel, [cx2, roofY2 + 7.0 + hh2, bz], [cx2, roofY2 + hh2 + (s < 0 ? 21 : 15), bz], 0.55);
            mbox(megaLights, 1.1, 1.1, 1.1, cx2, roofY2 + hh2 + (s < 0 ? 16 : 11), bz);
          }
          // 连廊与斜拉杆
          mbox(megaSteel, tw * 1.02, 1.5, td * 0.26, bx, roofY2 + 10.4, bz);
          mbeam(megaSteel, [bx - tw * 0.31, roofY2 + 22.0, bz], [bx + tw * 0.31, roofY2 + 16.8, bz], 0.30);
          mbeam(megaSteel, [bx - tw * 0.31, roofY2 + 16.8, bz], [bx + tw * 0.31, roofY2 + 22.0, bz], 0.30);
        } else if (i === 10) {
          // 退台观景台塔：偏心悬挑平台 + 斜向主桅 + 递减鳍片
          for (let k = 0; k < 4; k++) {
            const cw = tw * (0.88 - k * 0.16), ox = k * 1.3;
            mbox(k % 2 ? megaConcrete : megaSteel, cw, 3.0, td * (0.74 - k * 0.09), bx + ox, roofY2 + 1.3 + k * 3.0, bz);
          }
          mbox(megaSteel, tw * 1.24, 1.15, td * 0.62, bx + tw * 0.16, roofY2 + 4.8, bz); // 悬挑观景平台
          mbox(megaDark, tw * 0.28, 4.8, td * 0.36, bx - tw * 0.18, roofY2 + 12.2, bz);
          mbeam(megaSteel, [bx - tw * 0.18, roofY2 + 16.8, bz], [bx + tw * 0.26, roofY2 + 34.0, bz + td * 0.10], 0.68);
          mbox(megaLights, 1.2, 1.2, 1.2, bx + tw * 0.22, roofY2 + 29.6, bz + td * 0.08);
          for (let k = 0; k < 5; k++) {
            const fx = bx + tw * 0.34 - k * tw * 0.16, fh = 13.5 - k * 2.1;
            mbox(megaConcrete, 0.9, fh, td * 0.52, fx, roofY2 + 1.3, bz - td * 0.04);
          }
        }
      }
      // 北岸剪影塔吊 ×3（呼应港口工业）
      for (const [cx, cz, ch, ang] of [[-148, -398, 46, 0.35], [52, -406, 58, -0.28], [214, -392, 42, 0.55]]) {
        mbox(megaDark, 2.6, ch, 2.6, cx, 0, cz); mbox(megaSteel, 4.5, 2.2, 4.5, cx, ch, cz);
        const dx = Math.cos(ang), dz = Math.sin(ang), jl = 44;
        mbeam(megaSteel, [cx, ch + 2.6, cz], [cx + dx * jl, ch + 6.5, cz + dz * jl], 1.25);
        mbeam(megaSteel, [cx, ch + 2.8, cz], [cx - dx * 14, ch + 3.5, cz - dz * 14], 1.1);
        mbeam(megaDark, [cx, ch + 8.4, cz], [cx + dx * jl * 0.78, ch + 6.7, cz + dz * jl * 0.78], 0.32);
        mbeam(megaSteel, [cx + dx * jl * 0.78, ch + 6.7, cz + dz * jl * 0.78], [cx + dx * jl * 0.78, ch - 10, cz + dz * jl * 0.78], 0.28);
        mbox(megaLights, 1.4, 1.4, 1.4, cx, ch + 5.5, cz);
      }
      // 低矮工业储罐/筒仓与阶梯厂房，填满北侧地平线空隙
      for (let i = 0; i < 9; i++) {
        const tx = -280 + i * 64 + (sr(i + 3) - 0.5) * 18, tz = -388 - sr(i + 2) * 28, th = 18 + sr(i + 5) * 18;
        mcyl(megaConcrete, 7.5, 8.5, th, tx, 0, tz, 10); mcone(megaSteel, 8.2, 3.0, tx, th, tz, 10);
        if (i % 2 === 0) mbox(megaConcrete, 34, 11 + (i % 3) * 5, 18, tx + 24, 0, tz - 5);
        if (i % 3 === 1) mbox(megaLights, 1.2, 1.1, 0.4, tx, th + 5.2, tz + 8.1);
      }
      // 北侧海啸闸门背后更远的残破超高层群（阶梯收分 + 空洞感）
      for (let i = 0; i < 6; i++) {
        const bx = -118 + i * 44, bz = -482 - (i % 2) * 18, bh = 52 + (i % 3) * 22;
        mbox(megaConcrete, 16, bh * 0.55, 16, bx, 0, bz); mbox(megaDark, 12, bh * 0.28, 12, bx, bh * 0.55, bz);
        mbox(megaSteel, 7, bh * 0.17, 7, bx, bh * 0.83, bz); mbeam(megaSteel, [bx, bh, bz], [bx, bh + 16, bz], 0.45);
      }
    }

    const remapMegaUV = (mg, tileW, tileH) => {
      const pa = mg.attributes.position, na = mg.attributes.normal, ua = mg.attributes.uv;
      if (!pa || !na || !ua) return;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        const nx = Math.abs(na.getX(i)), ny = Math.abs(na.getY(i)), nz = Math.abs(na.getZ(i));
        if (ny > 0.72) ua.setXY(i, x / tileW, z / tileW);
        else if (nx > nz) ua.setXY(i, z / tileW, y / tileH);
        else ua.setXY(i, x / tileW, y / tileH);
      }
      ua.needsUpdate = true;
    };
    const addMega = (geos, mat, name) => {
      if (!geos.length) return;
      const mg = BGU.mergeGeometries(geos, false); if (!mg) { console.warn('mega merge fail', name, geos.length, geos[0] && Object.keys(geos[0].attributes), geos[1] && Object.keys(geos[1].attributes)); return; }
      if (name === 'megaSteel') remapMegaUV(mg, 18, 14);
      else if (name === 'megaDark') remapMegaUV(mg, 21, 27);
      else if (name === 'megaConcrete') remapMegaUV(mg, 20, 29);
      mg.computeBoundingSphere();
      const mesh = new THREE.Mesh(mg, mat); mesh.name = name; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
      farMega.add(mesh);
    };
    // BUILD 59：全部远景巨构材质开启雾效，统一受冷钢蓝灰 FogExp2 与天空地平线同色的大气透视
    // BUILD 63：远景巨构不再是纯色平面——统一套用 2K 混凝土/锈蚀波纹钢贴图（按面平铺）叠加大气透视，
    // AX-338 8× 镜下也能看到风化混凝土斑驳、楼层窗带与波纹钢板肌理，而不是光板色块。
    // BUILD 63b：远景巨构立面贴图 —— 程序化楼层窗带/立柱/百叶/锈蚀波纹，替代纯色平板（8× 镜下不露基础几何破绽）
    const farFacade = (kind) => {
      const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
      let sd = kind === 'steel' ? 7311 : 4217; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
      if (kind === 'steel') {
        g.fillStyle = '#3d4c57'; g.fillRect(0, 0, 512, 512);
        for (let x = 0; x < 512; x += 6) { g.fillStyle = x % 12 === 0 ? 'rgba(14,21,28,0.46)' : 'rgba(150,172,188,0.18)'; g.fillRect(x, 0, 2, 512); }
        for (let y = 0; y < 512; y += 64) { g.fillStyle = 'rgba(12,18,24,0.78)'; g.fillRect(0, y, 512, 5); g.fillStyle = 'rgba(170,190,205,0.24)'; g.fillRect(0, y + 5, 512, 2); for (let x = 8; x < 512; x += 22) { g.fillStyle = 'rgba(8,12,16,0.72)'; g.fillRect(x, y + 14, 4, 4); } }
        for (let i = 0; i < 26; i++) { const x = R() * 512, h = 40 + R() * 180; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(112,58,30,0.50)'); gr.addColorStop(1, 'rgba(112,58,30,0)'); g.fillStyle = gr; g.fillRect(x, R() * 200, 4 + R() * 10, h); }
      } else {
        g.fillStyle = kind === 'dark' ? '#2e3d48' : '#6c828f'; g.fillRect(0, 0, 512, 512);
        // 颗粒污渍 / 雨痕
        for (let i = 0; i < 720; i++) { const dark = R() < 0.55; g.fillStyle = dark ? `rgba(22,32,40,${0.06 + R() * 0.14})` : `rgba(210,224,232,${0.04 + R() * 0.10})`; g.fillRect(R() * 512, R() * 512, 2 + R() * 24, 1 + R() * 16); }
        // 楼层线（每 32px 一层）+ 立柱（每 64px 一根）
        for (let y = 0; y < 512; y += 32) {
          g.fillStyle = 'rgba(12,19,26,0.86)'; g.fillRect(0, y, 512, 6);
          g.fillStyle = 'rgba(205,220,230,0.30)'; g.fillRect(0, y + 6, 512, 2);
          // 窗带：每层一排窗（暗玻璃 + 少量暖色亮窗）
          for (let x = 6; x < 512; x += 32) {
            const lit = R() < (kind === 'dark' ? 0.055 : 0.085);
            g.fillStyle = lit ? `rgba(248,188,104,${0.82 + R() * 0.15})` : `rgba(8,15,22,${0.80 + R() * 0.16})`;
            g.fillRect(x, y + 11, 19, 15);
            if (!lit) { g.fillStyle = 'rgba(120,148,168,0.34)'; g.fillRect(x + 1, y + 12, 17, 2); }
          }
        }
        for (let x = 0; x < 512; x += 64) { g.fillStyle = 'rgba(14,22,30,0.78)'; g.fillRect(x, 0, 5, 512); g.fillStyle = 'rgba(200,214,225,0.24)'; g.fillRect(x + 5, 0, 2, 512); }
        // 局部百叶/外挂设备井
        for (let i = 0; i < 8; i++) { const x = Math.floor(R() * 8) * 64 + 8, y = Math.floor(R() * 8) * 64 + 4; for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(8,14,20,0.78)'; g.fillRect(x, y + k * 5, 46, 3); } }
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.repeat.set(1, 1); return t;
    };
    const farTCon = farFacade('concrete'), farTSteel = farFacade('steel'), farTDark = farFacade('dark');
    addMega(megaConcrete, new THREE.MeshLambertMaterial({ color: 0xbccad3, map: farTCon, fog: true }), 'megaConcrete');
    addMega(megaSteel, new THREE.MeshLambertMaterial({ color: 0xa4b5c0, map: farTSteel, fog: true }), 'megaSteel');
    addMega(megaDark, new THREE.MeshLambertMaterial({ color: 0x92a5b1, map: farTDark, fog: true }), 'megaDark');
    addMega(megaLights, new THREE.MeshBasicMaterial({ color: 0xf0b35e, toneMapped: true, fog: true }), 'megaLights');
    scene.add(farMega);
  }

  // 电线几何体
  if (wireGeos.length) {
    const wg = [];
    for (const pts of wireGeos) { for (let i = 0; i < pts.length - 1; i++) { wg.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wg, 3));
    scene.add(new THREE.LineSegments(g, wireMat));
  }

  // 主权大道两侧的集装箱（真实波纹钢板 + 上下堆叠；与码头堆场同款细节）
  {
    const conts = [[-6.9, 47, 0.06, 0], [7.0, 43, -0.05, 1], [-7.2, 37, 0.02, 2], [7.3, 33, 0.08, 3], [-7.0, 27, -0.04, 0], [7.1, 22, 0.06, 4], [-7.3, 16, 0.03, 5], [7.2, 10, -0.05, 2], [-7.1, -2, 0.05, 6], [7.2, -9, 0.0, 1], [-7.3, -16, -0.03, 7], [6.9, -23, 0.04, 3], [7.2, 70, 0.02, 4], [-7.1, 72, -0.05, 5]];
    for (const [x, z, ry, ci] of conts) {
      const ryn = ry + Math.PI / 2;
      container(x, z, ryn, ci % 5, 0, -1);
      if ((ci + Math.round(Math.abs(z))) % 3 === 0) {
        const topCi = (ci + 2) % 5;
        container(x + ((ci % 2) ? 0.015 : -0.015), z + ((ci % 2) ? -0.03 : 0.03), ryn + ((ci % 2) ? 0.018 : -0.018), topCi, 2.61, -1);
      }
    }
  }

  // ============================================================
  //  BUILD 47：街道立体细节（路缘石/排水沟/雨水篦子/碎砾/落叶/草丛/墙缝植被/建筑外挂件）
  // ============================================================
  {
    // 独立确定性随机数，避免影响旧地图随机序列
    let sd47 = 470047; const R47 = () => { sd47 = (sd47 * 1664525 + 1013904223) >>> 0; return sd47 / 4294967296; };
    const rr47 = (a, b) => a + R47() * (b - a);
    const groundYAt = (px, pz) => {
      if (Math.abs(px) < 8.6 || Math.abs(pz + 16) < 5.6) return 0.052;
      if (pz < -24 || pz < 0 && px > 9) return 0.058;
      if (px > -79 && px < -33 && pz > 36 && pz < 70) return 0.072;
      return 0.058;
    };

    // ---- 1) 路缘石 + 排水暗沟 + 雨水篦子 ----
    // BUILD 48：篦子底座/格栅/压边整体抬高分层（底座埋入路面 6mm、顶面高出柏油 3.4cm，格栅条再高 8mm），消除与路面共面闪烁
    function drainGrate(gx, gz, alongX = false) {
      // BUILD 63 P1：篦子做薄做浅、边框用湿铸铁色，格栅条加宽可辨，不再像突兀的黑色直角方块
      if (alongX) {
        box('grate', 0.74, 0.022, 0.42, gx, 0.054, gz, 0, { solid: false, tile: 1.0 });
        for (let i = -3; i <= 3; i++) box('trimDark', 0.040, 0.012, 0.36, gx + i * 0.098, 0.070, gz, 0, { solid: false, tile: 1 });
        box('trim', 0.78, 0.026, 0.04, gx, 0.062, gz - 0.19, 0, { solid: false, tile: 1 });
        box('trim', 0.78, 0.026, 0.04, gx, 0.062, gz + 0.19, 0, { solid: false, tile: 1 });
      } else {
        box('grate', 0.42, 0.022, 0.74, gx, 0.054, gz, 0, { solid: false, tile: 1.0 });
        for (let i = -3; i <= 3; i++) box('trimDark', 0.36, 0.012, 0.040, gx, 0.070, gz + i * 0.098, 0, { solid: false, tile: 1 });
        box('trim', 0.04, 0.026, 0.78, gx - 0.19, 0.062, gz, 0, { solid: false, tile: 1 });
        box('trim', 0.04, 0.026, 0.78, gx + 0.19, 0.062, gz, 0, { solid: false, tile: 1 });
      }
    }
    for (const side of [-1, 1]) {
      const cx = side * 8.68; // 路缘石内沿 8.55，与柏油边(8.50)之间由抬高排水沟过渡
      // 深色湿排水沟（抬到路面之上 3cm，与柏油/路缘各留净距，不再 4mm 共面闪面）
      box('gutter', 0.26, 0.034, 79.5, side * 8.44, 0.041, -64.2, 0, { solid: false, uv: false });
      box('gutter', 0.26, 0.034, 110.5, side * 8.44, 0.041, 49.2, 0, { solid: false, uv: false });
      for (let z = -103.6; z < 103.6; z += 1.26) {
        if (z > -25.4 && z < -6.6) continue;
        if (bhash(z, side, 3.7) < 0.055) continue; // 缺块/破损
        const hh = 0.105 + bhash(z * 1.7, side, 1.2) * 0.045;
        box('curb', 0.26, hh, 1.17, cx + (bhash(z, side, 8.1) - 0.5) * 0.025, 0.012, z, 0, { solid: false, tile: 1.05 });
      }
      // BUILD 64 1.1：主干道检查站段（z 58–96）积水旁的两块扁平黑矩形板 = 这里的雨水篦子，整段移除（保留北段正常排水篦子）
      for (const z of [-96, -72, -44, 0, 20, 42]) drainGrate(side * 8.34, z);
    }
    // 港口路（东西向）路缘
    for (const side of [-1, 1]) {
      const cz = side < 0 ? -24.42 : -7.58;
      for (const seg of [[-103.5, -9.4], [9.4, 103.5]]) {
        for (let x = seg[0]; x < seg[1]; x += 1.26) {
          if (Math.abs(x - (seg[0] + seg[1]) / 2) < 2.6) continue;
          if (bhash(x, side, 6.3) < 0.08) continue;
          box('curb', 1.17, 0.115 + bhash(x, side, 4.1) * 0.035, 0.26, x, 0.012, cz, 0, { solid: false, tile: 1.05 });
        }
      }
      for (const x of [-90, -62, -34, 32, 60, 88]) drainGrate(x, side < 0 ? -23.62 : -8.38, true);
    }
    // 老城广场四周石缘（保留四处出入口）
    for (const [edge, fixed, a0, a1, horiz] of [['N', 36.15, -79.1, -32.9, true], ['S', 69.85, -79.1, -32.9, true], ['W', -79.15, 36.2, 69.8, false], ['E', -32.85, 36.2, 69.8, false]]) {
      const mid = (a0 + a1) / 2;
      for (let t = a0 + 0.6; t < a1; t += 1.22) {
        if (Math.abs(t - mid) < 3.3) continue;
        if (bhash(t, fixed, 7.1) < 0.09) continue;
        if (horiz) box('curb', 1.13, 0.10 + bhash(t, fixed, 2) * 0.03, 0.24, t, 0.03, fixed, 0, { solid: false, tile: 1.05 });
        else box('curb', 0.24, 0.10 + bhash(t, fixed, 2) * 0.03, 1.13, fixed, 0.03, t, 0, { solid: false, tile: 1.05 });
      }
    }

    // ---- 2) 程序化草丛/枯叶/碎石/断砖 ----
    function grassTuft(px, pz, yy, sc, matKey = 'leafGreen') {
      const pos = [], uvs = [];
      const n = 5 + ((R47() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const a = rr47(0, Math.PI * 2), lean = rr47(0.12, 0.46), h = rr47(0.18, 0.46) * sc, w = rr47(0.014, 0.03) * sc;
        const cx0 = rr47(-0.07, 0.07) * sc, cz0 = rr47(-0.07, 0.07) * sc;
        const dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w;
        const bx = px + cx0, bz = pz + cz0, tx = bx + dx * lean * sc, tz = bz + dz * lean * sc;
        // 两段弯曲叶片，每段双面四边形
        const mx = bx + dx * lean * 0.45 * sc, mz = bz + dz * lean * 0.45 * sc, my = yy + h * 0.62;
        const tx2 = bx + dx * lean * 1.15 * sc, tz2 = bz + dz * lean * 1.15 * sc, ty = yy + h;
        const quad = (ax, ay, az, bx2, by2, bz2, cxx, cy2, czz, dxx, dy2, dzz) => {
          pos.push(ax, ay, az, bx2, by2, bz2, cxx, cy2, czz, ax, ay, az, cxx, cy2, czz, dxx, dy2, dzz);
          uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
        };
        quad(bx - sx, yy, bz - sz, bx + sx, yy, bz + sz, mx + sx * 0.7, my, mz + sz * 0.7, mx - sx * 0.7, my, mz - sz * 0.7);
        quad(mx - sx * 0.7, my, mz - sz * 0.7, mx + sx * 0.7, my, mz + sz * 0.7, tx2, ty, tz2, tx2, ty, tz2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.computeVertexNormals();
      pushBucket(matKey, ni(g));
    }
    function leafQuad(px, pz, yy) {
      const w = rr47(0.07, 0.17), d = w * rr47(0.38, 0.62);
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2); g.rotateY(rr47(0, 6.28)); g.rotateZ(rr47(-0.15, 0.15));
      g.translate(px, yy + rr47(0.002, 0.012), pz);
      pushBucket(R47() < 0.72 ? 'leafDry' : 'leafGreen', ni(g));
    }
    function stoneChunk(px, pz, size, matKey = 'rock') {
      const g = new THREE.DodecahedronGeometry(size, 0);
      g.scale(rr47(0.8, 1.5), rr47(0.42, 0.88), rr47(0.7, 1.2));
      g.rotateX(rr47(0, 3.14)); g.rotateY(rr47(0, 6.28)); g.rotateZ(rr47(0, 3.14));
      g.translate(px, groundYAt(px, pz) + size * 0.22, pz);
      pushBucket(matKey, ni(g));
    }
    function brickChunk(px, pz, yy, w = 0.24, h = 0.09, d = 0.115) {
      const g = new THREE.BoxGeometry(w, h, d);
      if (TEXDEF.rock) uvBox(g, w, h, d, 0.6);
      g.rotateX(rr47(-0.5, 0.5)); g.rotateY(rr47(0, 6.28)); g.rotateZ(rr47(-0.5, 0.5));
      g.translate(px, yy + h * 0.35, pz);
      pushBucket('trimDark', ni(g));
    }

    // ---- 3) 围绕每栋主建筑：墙缝植物/杂草/碎石/落叶/断砖 + 外挂空调/杂物 ----
    const plantPool = ['fern_02', 'fern_02', 'fern_02', 'fern_02', 'shrub_03', 'shrub_03', 'shrub_03', 'weed_plant_02', 'weed_plant_02', 'nettle_plant'];
    const plantVarCount = { fern_02: 4, weed_plant_02: 5, shrub_03: 4, nettle_plant: 6 };
    const pickVariant = (base) => `${base}_v${Math.min(plantVarCount[base] - 1, (R47() * plantVarCount[base]) | 0)}`;
    const plantScale = (base) => base === 'fern_02' ? rr47(0.68, 1.22) : base === 'shrub_03' ? rr47(1.05, 1.72) : base === 'nettle_plant' ? rr47(1.3, 2.1) : rr47(1.8, 2.8);
    let plantBudget = isMobile ? 52 : 190;
    const clutterSel = ['trashbag', 'old_tyre', 'planter_box_01'];
    for (let bi = 0; bi < hollowBuildings.length; bi++) {
      const b = hollowBuildings[bi];
      const { x, z, w, d, h } = b;
      const ox = w / 2 + 0.40, oz = d / 2 + 0.40; // 墙外表面 + 勒脚外沿
      const edges = [
        { nx: 0, nz: -1, cx: x, cz: z - oz, len: w, ax: 1 }, // N
        { nx: 0, nz: 1, cx: x, cz: z + oz, len: w, ax: 1 },  // S
        { nx: -1, nz: 0, cx: x - ox, cz: z, len: d, ax: 0 }, // W
        { nx: 1, nz: 0, cx: x + ox, cz: z, len: d, ax: 0 },  // E
      ];
      for (let ei = 0; ei < 4; ei++) {
        const e = edges[ei];
        const half = e.len / 2 - 0.35;
        // 碎石 / 砂砾：贴墙根散落
        const nS = isMobile ? 4 : 7;
        for (let i = 0; i < nS; i++) {
          const t = rr47(-half, half), off = rr47(0.04, 0.62);
          const px = e.cx + (e.ax ? t : e.nx * off), pz = e.cz + (e.ax ? e.nz * off : t);
          stoneChunk(px, pz, rr47(0.045, 0.17));
        }
        // 断砖/混凝土块
        if (R47() < (isMobile ? 0.3 : 0.52)) {
          const t = rr47(-half, half), off = rr47(0.1, 0.45);
          const px = e.cx + (e.ax ? t : e.nx * off), pz = e.cz + (e.ax ? e.nz * off : t);
          brickChunk(px, pz, groundYAt(px, pz), rr47(0.18, 0.30), rr47(0.07, 0.13), rr47(0.09, 0.14));
          if (R47() < 0.45) brickChunk(px + rr47(-0.25, 0.25), pz + rr47(-0.2, 0.2), groundYAt(px, pz) + 0.05, rr47(0.15, 0.24), rr47(0.06, 0.1), rr47(0.08, 0.12));
        }
        // 枯叶
        const nL = isMobile ? 5 : 12;
        for (let i = 0; i < nL; i++) {
          const t = rr47(-half, half), off = rr47(0.02, 1.35);
          const px = e.cx + (e.ax ? t : e.nx * off), pz = e.cz + (e.ax ? e.nz * off : t);
          leafQuad(px, pz, groundYAt(px, pz));
        }
        // 英雄级扫描植物丛：沿墙根/转角（控制总量，桌面更密，手机精简）
        const wantPlant = (R47() < 0.72) && plantBudget > 0;
        if (wantPlant && e.len > 2.4) {
          const t = rr47(-half, half) * 0.9, off = rr47(0.12, 0.42);
          const px = e.cx + (e.ax ? t : e.nx * off), pz = e.cz + (e.ax ? e.nz * off : t);
          const pn = plantPool[(R47() * plantPool.length) | 0];
          const sc = plantScale(pn);
          propQueue.push({ n: pickVariant(pn), x: px, z: pz, y: 0.005, ry: rr47(0, 6.28), s: sc, nocollide: true });
          plantBudget--;
        }
        // 低模草丛：大量铺在墙根与路缘（每丛仅十几三角）
        const nG = Math.round(e.len / (isMobile ? 3.6 : 1.9));
        for (let i = 0; i < nG; i++) {
          const t = rr47(-half, half), off = rr47(0.08, 1.0);
          const px = e.cx + (e.ax ? t : e.nx * off), pz = e.cz + (e.ax ? e.nz * off : t);
          if (bhash(px, pz, 11.3) < 0.45) grassTuft(px, pz, groundYAt(px, pz), rr47(0.55, 1.15), R47() < 0.35 ? 'leafDry' : 'leafGreen');
        }
      }
      // 转角苔草/小灌木
      if (plantBudget > 0 && R47() < (isMobile ? 0.65 : 0.92)) {
        const sx = R47() < 0.5 ? -1 : 1, sz = R47() < 0.5 ? -1 : 1;
        const px = x + sx * (ox + 0.16), pz = z + sz * (oz + 0.16);
        const pbase = R47() < 0.7 ? 'fern_02' : 'weed_plant_02';
        propQueue.push({ n: pickVariant(pbase), x: px, z: pz, y: 0.005, ry: rr47(0, 6.28), s: plantScale(pbase), nocollide: true });
        plantBudget--;
        if (!isMobile && plantBudget > 0) {
          const sx2 = -sx, p2 = R47() < 0.4 ? 'fern_02' : 'shrub_03';
          propQueue.push({ n: pickVariant(p2), x: x + sx2 * (ox + 0.12), z: z + sz * (oz + rr47(0.05, 0.4)), y: 0.005, ry: rr47(0, 6.28), s: plantScale(p2) * 0.86, nocollide: true });
          plantBudget--;
        }
      }
      // 外挂空调机组 + 承重支架（墙面高处的机械细节，让立面有真实生活痕迹）
      if (h >= 5.2 && R47() < (isMobile ? 0.34 : 0.72) && (bi % 2 === 0 || !isMobile)) {
        const ei2 = (R47() * 4) | 0;
        const isns = ei2 < 2, sgn = ei2 === 0 || ei2 === 2 ? -1 : 1;
        const wallT = isns ? (w / 2 - 1.0) : (d / 2 - 1.0);
        const tt = rr47(-wallT, wallT);
        const wy = 3.55 + Math.floor(R47() * 2) * 1.45 + rr47(-0.25, 0.3);
        const wallX = isns ? x + tt : x + sgn * (w / 2 + 0.18);
        const wallZ = isns ? z + sgn * (d / 2 + 0.18) : z + tt;
        const out = 0.235;
        const acx = wallX + (isns ? 0 : sgn * out), acz = wallZ + (isns ? sgn * out : 0);
        const acRy = isns ? (sgn < 0 ? 0 : Math.PI) : (sgn > 0 ? Math.PI / 2 : -Math.PI / 2);
        propQueue.push({ n: 'exterior_aircon_unit_v' + (R47() < 0.65 ? 0 : 1), x: acx, z: acz, y: wy, ry: acRy, s: 0.66, nocollide: true });
        // 金属支架 + 墙面固定片
        for (const off of [-0.23, 0.23]) {
          if (isns) {
            box('metalDark', 0.05, 0.055, 0.42, acx + off, wy - 0.055, wallZ + sgn * 0.20, 0, { solid: false, uv: false });
            box('metalDark', 0.045, 0.44, 0.045, acx + off, wy - 0.16, wallZ + sgn * 0.025, 0, { solid: false, uv: false });
          } else {
            box('metalDark', 0.42, 0.055, 0.05, wallX + sgn * 0.20, wy - 0.055, acz + off, 0, { solid: false, uv: false });
            box('metalDark', 0.045, 0.44, 0.045, wallX + sgn * 0.025, wy - 0.16, acz + off, 0, { solid: false, uv: false });
          }
        }
      }
      // 建筑杂物：垃圾袋 / 旧轮胎 / 花槽（放在墙角外侧，不挡门）
      if (!isMobile || bi % 2 === 0) {
        if (R47() < 0.62) {
          const sx = R47() < 0.5 ? -1 : 1, sz = R47() < 0.5 ? -1 : 1;
          const cn = clutterSel[(R47() * clutterSel.length) | 0];
          const s = cn === 'planter_box_01' ? rr47(0.52, 0.68) : cn === 'old_tyre' ? rr47(0.55, 0.72) : rr47(0.75, 1.15);
          propQueue.push({ n: cn, x: x + sx * (ox + rr47(0.45, 0.9)), z: z + sz * (oz + rr47(0.45, 0.9)), y: 0.004, ry: rr47(0, 6.28), s, nocollide: true });
        }
      }
    }
    // 路缘石与排水沟旁：草、落叶、碎石（打破人工直线）
    for (const side of [-1, 1]) {
      for (let z = -102; z < 103; z += (isMobile ? 4.4 : 2.3)) {
        if (z > -26 && z < -6) continue;
        const px = side * rr47(8.88, 9.28), pz = z + rr47(-1, 1);
        if (R47() < 0.62) grassTuft(px, pz, groundYAt(px, pz), rr47(0.5, 1.05));
        if (R47() < 0.5) leafQuad(side * rr47(8.86, 9.6), pz + rr47(-1, 1), groundYAt(px, pz));
        if (R47() < 0.42) stoneChunk(side * rr47(8.86, 9.35), pz, rr47(0.04, 0.11));
      }
    }
    // 额外地面枯叶/小石：广场、港区、道路随机点缀贴地
    for (let i = 0; i < (isMobile ? 90 : 240); i++) {
      const px = rr47(-98, 98), pz = rr47(-98, 100);
      if (Math.abs(px) < 6 && Math.abs(pz) > 30 && R47() < 0.5) continue;
      leafQuad(px, pz, groundYAt(px, pz));
    }
    for (let i = 0; i < (isMobile ? 55 : 130); i++) {
      const px = rr47(-96, 96), pz = rr47(-96, 98);
      // 集中在建筑/路缘附近，中心路面少量
      stoneChunk(px, pz, rr47(0.035, 0.085));
    }
  }

  // BUILD 63：全图落地道具（油桶/木箱/军械箱/掩体/车辆/发电机/油罐）统一接地 AO 软贴片
  {
    const gp = /^(Barrel_01|barrel_03|old_military_crate|wooden_crate_01|concrete_road_barrier|concrete_road_barrier_02|portable_generator|metal_jerrycan|covered_car|ammo_box|medical_box)$/;
    for (const p of propQueue) {
      if (p.nocollide || !gp.test(p.n) || (p.y ?? 0) > 0.15) continue;
      const sc = p.s ?? 1, big = /covered_car/.test(p.n) ? 4.6 : /barrier/.test(p.n) ? 2.9 : /crate|generator/.test(p.n) ? 2.3 : 1.7;
      aoQuad(p.x, 0.101, p.z, big * sc, big * sc, p.ry || 0);
    }
  }

  // ---- 合并静态几何（BUILD 48：按 72m 空间单元分块合并 + 真实包围球视锥剔除）----
  // 画面内容/材质零改动；只有落在主相机或太阳阴影视锥内的单元才提交绘制，地面整块保留避免接缝。
  // 草丛/枯叶/排水沟/格栅不再投影（对画面几乎无贡献，却给阴影 Pass 增加大量小三角形）。
  const NO_SHADOW_BUCKETS = ['leafGreen', 'leafDry', 'leaf', 'gutter', 'grate', 'groundAO', 'damp']; // BUILD 63：接地 AO 贴片/潮渍面片不得投影（否则半透明方形面片会在地面投出硬边黑方块）
  let triCount = 0, staticChunkCount = 0, instChunkCount = 0, protoPrimCount = 0, rawProtoPrimCount = 0, mergedProtoCount = 0;
  // BUILD 50：每个材质桶按 72m 空间单元拆分成独立包围球网格并启用真实视锥剔除
  // 相机/太阳阴影看不见的街区整块跳过顶点提交，替代 BUILD 48 注释里未生效的假分块
  for (const [key, geos] of buckets) {
    if (!geos.length) continue;
    const mat = M[key]; if (!mat) continue;
    const cellMap = splitCells(geos);
    const noShadow = NO_SHADOW_BUCKETS.includes(key);
    for (const [ck, cgeos] of cellMap) {
      const merged = BGU.mergeGeometries(cgeos, false);
      if (!merged) { console.warn('merge fail', key, ck); continue; }
      merged.computeBoundingSphere();
      triCount += (merged.attributes.position.count / 3) | 0;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = !noShadow; mesh.receiveShadow = true;
      mesh.frustumCulled = ck !== 'big';
      mesh.matrixAutoUpdate = false;
      mesh.userData.bucket = key; mesh.userData.cell = ck; scene.add(mesh); staticChunkCount++;
    }
    geos.length = 0;
  }
  // ============================================================
  // BUILD 52：建筑/道具碰撞体就绪后，随机撒布自然小水坑（车辙/路缘低洼/水坑簇），再统一生成 SSR 遮罩
  // ============================================================
  if (addPuddleFn) {
    let sd = 9527; const qr = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const wetYAt = (x, z) => {
      if (z > 107) return 0.0355;
      if (Math.abs(x) < 8.8 && z > -105 && z < 106) return 0.0615;
      if (z < -24 && x > 9.5) return 0.066;
      if (z < -26 && x < -9.5) return 0.066;
      if (x > -79 && x < -33 && z > 36 && z < 70) return 0.076;
      if (x < -9.5) return 0.059;
      return 0.058;
    };
    const spotOk = (x, z, r) => {
      if (x < -99 || x > 99 || z < -100 || z > 100.5) return false;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (c.y0 > 0.42 || c.y1 < 0.035) continue;
        const pad = r * 0.55 + 0.10;
        if (x > c.x0 - pad && x < c.x1 + pad && z > c.z0 - pad && z < c.z1 + pad) {
          // 圆形碰撞体做真实圆判定，避免误挡路边小水坑
          if (c.type === 'circle') { const dx = x - c.cx, dz = z - c.cz, rr = c.r + pad; if (dx * dx + dz * dz > rr * rr) continue; }
          return false;
        }
      }
      for (let i = 0; i < puddleShapes.length; i++) {
        const p = puddleShapes[i]; const dx = x - p.x, dz = z - p.z;
        const rr = Math.max(p.w, p.d) * 0.41 + r;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
      // 避开毒液/警示线等显眼贴花中心（可选轻判定：仅在道路危险线附近略避让）
      if (z > 78.4 && z < 80.4 && Math.abs(x) < 6.4) return false;
      return true;
    };
    // 1) 主路车辙 / 路缘排水沟：大量细长小水坑顺着路向随机分布
    const lanes = [-6.8, -5.4, -3.8, -2.2, 2.2, 3.7, 5.3, 6.8];
    for (let z = -99; z <= 100; z += 3.05) {
      const zz = z + (qr() - 0.5) * 1.9;
      if (zz > -23.5 && zz < -9) continue; // 东西向港区路交叉口留出大片湿润反光
      const n = qr() < 0.58 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const lx = lanes[(qr() * lanes.length) | 0];
        const x = lx + (qr() - 0.5) * 0.9;
        if (zz > 78.5 && zz < 101 && Math.abs(x) < 1.55) continue; // 正前近景留给大块湿膜与清晰视线
        const w = 0.48 + qr() * 1.12, d = 1.0 + qr() * 2.9, rot = (qr() - 0.5) * 0.42;
        const r = Math.min(w, d) * 0.46;
        if (!spotOk(x, zz, r)) continue;
        addPuddleFn(w, d, x, zz, wetYAt(x, zz), rot);
      }
    }
    // 1b) BUILD 55：路缘排水沟 / 车辙里拉长的连续水膜（参考图三：沿路缘与车道呈长条、断续、分叉的水面，而不是圆水洼）
    for (const [x, z, w, d, r] of [[-7.35, 93.0, 1.20, 6.4, 0.025], [7.35, 90.2, 1.05, 6.8, -0.02], [-7.30, 69.5, 1.10, 7.6, 0.03], [7.30, 60.2, 1.15, 6.6, -0.025], [-7.30, 47.0, 1.05, 7.2, 0.02], [7.30, 31.0, 1.10, 7.8, -0.03], [-7.30, 9.0, 1.15, 6.4, 0.03], [7.30, -4.5, 1.05, 6.8, -0.02], [-7.35, -28.5, 1.10, 7.4, 0.02], [7.30, -39.5, 1.15, 7.0, -0.025], [-5.35, 64.5, 0.82, 5.8, 0.045], [5.35, 52.0, 0.80, 6.2, -0.04], [-2.15, 36.0, 0.78, 5.4, 0.06], [2.15, 22.5, 0.82, 5.8, -0.05], [-3.7, -14.0, 0.85, 5.2, 0.04], [3.7, -31.0, 0.82, 5.6, -0.04]]) {
      if (spotOk(x, z, Math.min(w, d) * 0.44)) addPuddleFn(w, d, x, z, wetYAt(x, z), r);
    }
    // 2) 出生点视野内的前景长条积水（避开沙袋/撞桶；左侧路缘、右侧车道与近景水膜错开）
    for (const [x, z, w, d, r] of [[-1.35, 92.3, 1.0, 4.0, 0.05], [6.2, 83.8, 0.95, 4.4, -0.04], [-6.85, 83.2, 1.1, 4.6, 0.02], [2.3, 76.2, 0.95, 3.8, -0.05], [-4.6, 72.4, 1.15, 4.2, 0.08], [4.8, 68.6, 1.05, 4.6, -0.06]]) {
      if (spotOk(x, z, Math.min(w, d) * 0.44)) addPuddleFn(w, d, x, z, wetYAt(x, z), r);
    }
    // 3) 港区/西港/广场/老城沙土：中等随机散点小水洼
    let added = 0;
    for (let i = 0; i < 260 && added < 44; i++) {
      let x, z, maxW = 1.6, maxD = 1.5;
      const pick = qr();
      if (pick < 0.36) { x = 11.5 + qr() * 86; z = -98 + qr() * 68; maxW = 1.95; maxD = 1.45; }
      else if (pick < 0.53) { x = -99 + qr() * 86; z = -98 + qr() * 67; maxW = 1.9; maxD = 1.4; }
      else if (pick < 0.71) { x = -76 + qr() * 39; z = 39.5 + qr() * 27; maxW = 1.5; maxD = 1.15; }
      else { x = -99 + qr() * 86; z = -20 + qr() * 118; maxW = 1.35; maxD = 1.05; }
      const w = 0.5 + qr() * (maxW - 0.5), d = 0.55 + qr() * (maxD - 0.55), rot = qr() * Math.PI;
      const r = Math.min(w, d) * 0.46;
      if (!spotOk(x, z, r)) continue;
      addPuddleFn(w, d, x, z, wetYAt(x, z), rot); added++;
    }
    // 4) 大水坑旁的卫星小水洼簇（更贴近真实路面：一大带一两小）
    const baseCount = puddleShapes.length;
    let sat = 0;
    for (let i = 0; i < baseCount && sat < 16; i += 3) {
      const p = puddleShapes[i];
      if (p.w < 1.7 || p.z > 104) continue;
      const cnt = qr() < 0.45 ? 2 : 1;
      for (let k = 0; k < cnt && sat < 16; k++) {
        const ang = qr() * 6.283;
        const bd = Math.max(p.w, p.d) * 0.40 + 0.55 + qr() * 0.75;
        const x = p.x + Math.cos(ang) * bd, z = p.z + Math.sin(ang) * bd * 0.9;
        const w = 0.42 + qr() * 0.72, d = 0.42 + qr() * 0.85;
        const r = Math.min(w, d) * 0.46;
        if (!spotOk(x, z, r)) continue;
        addPuddleFn(w, d, x, z, p.y, qr() * Math.PI); sat++;
      }
    }
  }
  // BUILD 61：按物理规律连通的积水链 —— 用连续 FBM 干湿场 + 路缘排水沟/车辙/裂缝坡度汇流，把孤立水洼连成连续水带
  //  每段由多个相互重叠的水坑 + 外圈薄水膜晕（wetEdge, roughness 0.38）搭接，视觉上是一条连通水系而非一块块贴片
  if (addPuddleFn) {
    let sd2 = 6113; const cr = () => { sd2 = (sd2 * 1664525 + 1013904223) >>> 0; return sd2 / 4294967296; };
    const collisionAt = (x, z, r) => {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i]; if (c.y0 > 0.7 || c.y1 < 0.03) continue;
        const pad = r * 0.45 + 0.06;
        if (x > c.x0 - pad && x < c.x1 + pad && z > c.z0 - pad && z < c.z1 + pad) {
          if (c.type === 'circle') { const dx = x - c.cx, dz = z - c.cz; if (dx * dx + dz * dz > (c.r + pad) * (c.r + pad)) continue; }
          return true;
        }
      }
      return false;
    };
    const addChain = (x0, z0, x1, z1, w, d, y, jitter = 0.22) => {
      const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.1) return 0;
      const ang = Math.atan2(z1 - z0, x1 - x0); const perp = ang + Math.PI / 2;
      const step = Math.min(w, d) * 0.56; let added2 = 0;
      for (let t = 0; t <= len + 0.01; t += step * (0.82 + cr() * 0.36)) {
        const f = len > 0 ? t / len : 0;
        const jp = (cr() - 0.5) * 2 * jitter;
        const x = x0 + (x1 - x0) * f + Math.cos(perp) * jp, z = z0 + (z1 - z0) * f + Math.sin(perp) * jp;
        if (collisionAt(x, z, Math.min(w, d) * 0.40)) continue;
        if (z > 78.4 && z < 80.4 && Math.abs(x) < 6.4) continue; // 保留检查站警戒线
        const ww = w * (0.86 + cr() * 0.24), dd = d * (0.86 + cr() * 0.26);
        addPuddleFn(ww, dd, x, z, y + (cr() - 0.5) * 0.0009, ang + (cr() - 0.5) * 0.24);
        added2++;
      }
      return added2;
    };
    let chainAdded = 0;
    // 主路：左右路缘排水沟（沿沟连续汇流，前景至中景）
    chainAdded += addChain(-7.20, 94, -7.25, 61, 1.32, 4.5, 0.0618, 0.22);
    chainAdded += addChain(7.20, 93, 7.25, 57, 1.28, 4.4, 0.0618, 0.22);
    // 主路：左右轮迹（车辙）连续浅水带
    chainAdded += addChain(-3.35, 95, -3.25, 71, 0.86, 3.1, 0.0618, 0.18);
    chainAdded += addChain(3.35, 93, 3.30, 73, 0.84, 3.0, 0.0618, 0.18);
    chainAdded += addChain(-3.30, 52, -3.25, 40, 0.80, 2.9, 0.0618, 0.20);
    chainAdded += addChain(3.30, 51, 3.30, 38, 0.82, 3.0, 0.0618, 0.20);
    chainAdded += addChain(-7.20, 34, -7.25, 23, 1.12, 3.8, 0.0618, 0.20);
    chainAdded += addChain(7.20, 35, 7.25, 24, 1.10, 3.8, 0.0618, 0.20);
    chainAdded += addChain(-3.30, 18, -3.25, 5, 0.80, 3.0, 0.0618, 0.18);
    chainAdded += addChain(3.30, 12, 3.30, -2, 0.80, 2.9, 0.0618, 0.18);
    // 港区混凝土板：低洼板缝/排水槽汇流的薄水膜→主积水带
    chainAdded += addChain(13, -25.7, 40, -25.7, 3.0, 1.30, 0.0662, 0.24);
    chainAdded += addChain(45, -25.7, 70, -25.7, 3.0, 1.28, 0.0662, 0.24);
    chainAdded += addChain(28, -31.2, 54, -31.2, 2.6, 1.10, 0.0662, 0.26);
    chainAdded += addChain(74, -43, 92, -43, 3.0, 1.25, 0.0662, 0.26);
    // 西港仓库区：沿仓库墙脚低洼排水线
    chainAdded += addChain(-97, -29.0, -72, -29.0, 2.8, 1.20, 0.0662, 0.24);
    chainAdded += addChain(-66, -59.5, -42, -59.5, 2.8, 1.16, 0.0662, 0.25);
    // 老城广场外缘 / 集市路口：石板缝与坡底汇水
    chainAdded += addChain(-76, 58, -76, 48, 1.35, 3.4, 0.076, 0.22);
    chainAdded += addChain(-35.5, 65, -35.5, 52, 1.30, 3.4, 0.076, 0.22);
    chainAdded += addChain(-10.6, 66, -10.5, 44, 1.16, 3.4, 0.059, 0.22);
    chainAdded += addChain(10.4, 64, 10.4, 42, 1.14, 3.4, 0.0618, 0.22);
    chainAdded += addChain(-22, 25, -40, 25, 1.25, 3.2, 0.059, 0.30);
    addPuddleFn._chainAdded = chainAdded;
    if (typeof console !== 'undefined') console.log('[BUILD 61] connected puddle chains added:', chainAdded, 'total:', puddleShapes.length);
  }
  let waveSim = null, wavePending = []; // pending impulses {x,z,amp,rad}
  let waveSimSerial = 0;
  if (buildWaterMaskFn) buildWaterMaskFn();
  // BUILD 61：积水 SSR 遮罩就绪后初始化 2D 波动方程高度场（128/256 自适应）
  try { initWaveSim(); } catch (e) { console.warn('wave sim init fail', e); }

  // 贴花/积水/小细节各自整块合并（三角形很少，拆块只会增加 draw call）
  for (const [dk, { mat, geos }] of decalBuckets.entries()) {
    if (!geos.length) continue;
    const merged = BGU.mergeGeometries(geos, false); if (!merged) { console.warn('decal merge fail', dk, geos.length, geos[0] && Object.keys(geos[0].attributes), geos[1] && Object.keys(geos[1].attributes)); continue; }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 2;
    mesh.userData.bucket = 'decal'; scene.add(mesh); staticChunkCount++;
  }
  for (const [dk, { mat, geos, ro }] of detailBuckets.entries()) {
    if (mat.userData && mat.userData.skipOverlay) continue; // BUILD 63c：彻底取消悬浮水坑贴片，积水由路面各向同性 FBM 湿场 + SSR 直接生成
    if (!geos.length) continue;
    const merged = BGU.mergeGeometries(geos, false); if (!merged) { console.warn('detail merge fail', dk, geos.length, geos[0] && Object.keys(geos[0].attributes), geos[1] && Object.keys(geos[1].attributes)); continue; }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = ro || 1;
    mesh.userData.bucket = 'detail'; scene.add(mesh); staticChunkCount++;
  }

  // ---- 实例化 Poly Haven 扫描道具 ----
  onProgress({ stage: 'props2', p: 0.74 });
  {
    const byName = new Map();
    for (const p of propQueue) { if (!byName.has(p.n)) byName.set(p.n, []); byName.get(p.n).push(p); }
    const dummy = new THREE.Object3D();
    for (const [name, list] of byName) {
      const proto = protos[name]; if (!proto) continue;
      proto.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(proto);
      const size = bbox.getSize(new THREE.Vector3()), center = bbox.getCenter(new THREE.Vector3());
      let rawPrims = 0; proto.traverse(o => { if (o.isMesh) rawPrims++; }); rawProtoPrimCount += rawPrims;
      // BUILD 48：按材质合并原型内多个网格（flood_lights 60 节点 75 原语 → 2 个绘制，
      // 植物多片叶/箱体多块板也各自合一），再按 72m 空间单元拆分 InstancedMesh。
      // 顶点/贴图/材质完全不变，只是减少重复的 draw call。
      const invRoot = new THREE.Matrix4().copy(proto.matrixWorld).invert();
      const matGroups = new Map();
      proto.traverse(o => {
        if (!o.isMesh) return;
        const mat = o.material; const key = Array.isArray(mat) ? mat.map(x => x.uuid).join(',') : mat.uuid;
        let grp = matGroups.get(key); if (!grp) { grp = { mat, geos: [], cast: false }; matGroups.set(key, grp); }
        const gg = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        gg.applyMatrix4(new THREE.Matrix4().copy(invRoot).multiply(o.matrixWorld));
        grp.geos.push(gg); grp.cast = grp.cast || o.castShadow;
      });
      const prims = [];
      for (const grp of matGroups.values()) {
        if (grp.geos.length === 1) { prims.push({ geo: grp.geos[0], mat: grp.mat, cast: grp.cast }); continue; }
        const merged = BGU.mergeGeometries(grp.geos, false);
        if (merged) { prims.push({ geo: merged, mat: grp.mat, cast: grp.cast }); for (const g of grp.geos) g.dispose(); }
        else for (const g of grp.geos) prims.push({ geo: g, mat: grp.mat, cast: grp.cast });
      }
      const isPlantProto = /^(fern_02|weed_plant_02|shrub_03|nettle_plant)/.test(name);
      // 每个道具先算好实例矩阵，再按 72m 空间单元拆分 InstancedMesh 并设置精确包围球
      // → 主相机/阴影相机都能剔除远处植物与道具，减少每帧提交的三角形
      const baseM = list.map(p => {
        const s = p.s ?? 1, ry = p.ry ?? 0, y = p.y ?? 0;
        const M4 = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y - bbox.min.y * s, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
        return M4.multiply(new THREE.Matrix4().makeTranslation(-center.x, 0, -center.z));
      });
      const clusters = new Map();
      list.forEach((p, i) => {
        const ck = `${Math.floor((p.x + CELL_OFF) / CELL)}_${Math.floor((p.z + CELL_OFF) / CELL)}`;
        let arr = clusters.get(ck); if (!arr) { arr = []; clusters.set(ck, arr); }
        arr.push(i);
      });
      protoPrimCount += prims.length; mergedProtoCount++;
      for (const pr of prims) {
        if (!pr.geo.boundingSphere) pr.geo.computeBoundingSphere();
        for (const [ck, idxs] of clusters) {
          const inst = new THREE.InstancedMesh(pr.geo, pr.mat, idxs.length);
          // 移动端扫描植物不参与阴影投射，省一遍高面数实例的深度渲染；桌面保留植物投影
          inst.castShadow = !(isMobile && isPlantProto) && pr.cast; inst.receiveShadow = true; inst.frustumCulled = true; inst.matrixAutoUpdate = false;
          idxs.forEach((li, k) => inst.setMatrixAt(k, baseM[li]));
          inst.instanceMatrix.needsUpdate = true;
          inst.computeBoundingSphere();
          inst.userData.proto = name; inst.userData.cellKey = ck;
          scene.add(inst); instChunkCount++;
        }
      }
      // 碰撞：按模型真实低处顶点占地生成随旋转/缩放同步的 OBB（排除电缆，路灯光臂等高处外伸不会变成地面空气墙）
      const fp = propFootprint(proto, 1, { maxH: 1.9 });
      // BUILD 61：盖布汽车等弧面顶模型改用多段贴合条带复合碰撞体，彻底解决弹孔悬空；其余道具沿用低处精确 footprint
      const isCarCover = /covered_car|car_cover|camouflage_car/i.test(name);
      const bands = isCarCover ? propFootprintBands(proto, 1, { bands: 6 }) : null;
      for (const p of list) {
        if (p.nocollide) continue;
        const s = p.s ?? 1, ry = p.ry ?? 0, y = p.y ?? 0;
        const c0 = colliders.length;
        if (bands && bands.length) {
          for (const bd of bands) addObbWorldBand(bd, s, p.x, p.z, ry, y);
        } else addFootprint(fp, s, p.x, p.z, ry, y, size.y * s);
        for (let ci = c0; ci < colliders.length; ci++) { colliders[ci].src = name; colliders[ci].prop = name; }
      }
    }
  }

  // ---- 末世科技道具摆放 + 应急信标 ----
  {
    const beaconTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,150,110,0.9)'); gr.addColorStop(1, 'rgba(255,60,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const placeSci = (n, x, z, ry = 0, s = 1, cw, cd, ch) => {
      const proto = sciProtos[n]; if (!proto) return null;
      proto.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(proto); const size = bbox.getSize(new THREE.Vector3()), c = bbox.getCenter(new THREE.Vector3());
      const inner = proto.clone(true); inner.position.set(-c.x, -bbox.min.y, -c.z);
      const holder = new THREE.Group(); holder.add(inner); holder.position.set(x, 0, z); holder.rotation.y = ry; holder.scale.setScalar(s); scene.add(holder);
      const fp = propFootprint(proto, s, { maxH: 2.2, meshFilter: () => true });
      addFootprint(fp, s, x, z, ry, 0, size.y * s);
      // BUILD 63：科技道具接地 AO
      const ag = new THREE.PlaneGeometry(size.x * s + 1.5, size.z * s + 1.5); ag.rotateX(-Math.PI / 2); ag.rotateY(ry); ag.translate(x, 0.098, z);
      const am = new THREE.Mesh(ag, M.groundAO); am.renderOrder = 1; am.matrixAutoUpdate = false; scene.add(am);
      return { holder, size };
    };
    // 检查站：收容中继塔（青绿辉光地标）+ 电力控制台 + 隔离闸门
    placeSci('containment_relay', 10.2, 88.6, 0.35, 0.9, 0.55, 0.55, 2.2);
    placeSci('power_console', -9.2, 92.0, 0.5, 0.95, 0.45, 0.35, 1.6);
    placeSci('blast_door', 24.2, 88.4, -0.42, 0.95, 0.25, 1.45, 3.2);
    // 广场 / 港区入口
    placeSci('containment_relay', -58.5, 52.5, 0.3, 1.0, 0.55, 0.55, 2.4);
    placeSci('blast_door', 28.2, -27.0, 0, 1.05, 0.25, 1.6, 3.4);
    placeSci('containment_relay', 20.5, -30.5, 1.1, 1.0, 0.55, 0.55, 2.4);
    const addBeacon = (x, y, z, sc = 1.1, color = 0xd2643a) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: beaconTex, color, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true }));
      sp.scale.setScalar(sc); sp.position.set(x, y, z); scene.add(sp); return sp;
    };
    addBeacon(-5.6, 7.0, 82.15); addBeacon(5.6, 7.0, 82.15);
    addBeacon(24.9, 3.25, 88.9, 1.0); addBeacon(28.2, 3.5, -26.2, 1.05);
    addBeacon(10.2, 2.35, 88.6, 0.9, 0x62c2ad);
  }

  // ---- 光照 ----
  const hemi = new THREE.HemisphereLight(0xc6d6e4, 0x627586, 1.92); // BUILD 63 P0：提亮天光/地面反弹补光，保留集装箱背光面冷钢蓝灰层次
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xd6c4b0, 1.22); // BUILD 63：主光收敛为阴雨冷灰暖，不再过曝橙色高光带
  const SUN_DIR = new THREE.Vector3(0.60, 0.20, 0.38).normalize();
  sun.castShadow = true;
  // BUILD 47：阴影相机改为随玩家移动的高精度近景级联区间（±56m），把 4K 阴影贴图的有效精度提升 2.4 倍
  const SHADOW_SIZE = isMobile ? 2048 : 4096;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 380;
  let shadowHalf = isMobile ? 58 : 56;
  sun.shadow.camera.left = -shadowHalf; sun.shadow.camera.right = shadowHalf; sun.shadow.camera.top = shadowHalf; sun.shadow.camera.bottom = -shadowHalf;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00028; sun.shadow.normalBias = 0.045; sun.shadow.radius = 4;
  scene.add(sun); scene.add(sun.target);
  // 冷色天光补光（背光面偏蓝灰，拉出末日冷暖对比）
  const fill = new THREE.DirectionalLight(0x9bb8d6, 0.88); fill.position.set(-0.55, 0.42, -0.72); scene.add(fill);
  // 反向暖橙轮廓补光（太阳低角度反打，让建筑边缘和敌人轮廓从雾里分离）
  const rim = new THREE.DirectionalLight(0xc2b09c, 0.34); rim.position.set(-0.35, 0.25, 0.9); scene.add(rim);
  // 体积光束 + 暖色点光源池：灯具不再只是“会发光的贴纸”，会在湿地面和墙面投下真实暖光
  const volConeMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xcdbb9f) }, uOpacity: { value: 0.026 } }, // BUILD 63：雨雾光晕改成极淡中性暖灰，避免橙光柱泛滥
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        // 轮廓边缘淡出（软边光柱）+ 沿高度从灯口向下衰减
        float edge = smoothstep(0.0, 0.62, abs(dot(normalize(vN), V)));
        float vert = pow(clamp(vUv.y, 0.0, 1.0), 2.2);
        float dust = 0.72 + 0.28 * sin(vW.y * 2.3 + vW.x * 0.7) * sin(vW.z * 1.9 - vW.x * 0.4);
        float a = uOpacity * vert * (0.16 + 0.84 * edge) * dust;
        gl_FragColor = vec4(uColor, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  // BUILD 48：暖色点光源池——只创建最近的 4 盏（移动端 2 盏）PointLight，随玩家移动重新指派到最近的灯位。
  // 每个灯位有效半径 19~26m，隔 20m 以上才有一盏；远处灯原本对像素已无贡献，画质丝毫不变，但前向 PBR 少算 3 盏逐像素点光。
  const lampDefs = [];
  const LAMP_LIGHT_SLOTS = isMobile ? 2 : 4;
  const lampLights = [];
  for (let i = 0; i < LAMP_LIGHT_SLOTS; i++) {
    const pl = new THREE.PointLight(0xc9d5e0, 0, 20, 1.9); pl.position.set(0, -500, 0); pl.castShadow = false; scene.add(pl); lampLights.push(pl);
  }
  // BUILD 63：暖琥珀路灯只在灯头周围留一小圈柔和雨雾光晕（soft halo），不做贯穿整条街的橙色光柱
  const lampHaloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,224,176,0.85)'); gr.addColorStop(0.22, 'rgba(232,186,128,0.42)'); gr.addColorStop(0.55, 'rgba(196,150,100,0.12)'); gr.addColorStop(1, 'rgba(160,120,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function addLampGlow(lx, ly, lz, inten = 14, dist = 20, color = 0xd6cfc2, cone = true) {
    lampDefs.push({ x: lx, y: ly, z: lz, inten, dist, color });
    // BUILD 63：所有平台统一保留一小圈克制暖琥珀雨雾光晕（低画质也可见，不做长光柱）
    const haloOp = isMobile ? (cone ? 0.34 : 0.30) : 0.34;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampHaloTex, color: 0xdcc09a, transparent: true, opacity: haloOp, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true }));
    sp.position.set(lx, ly, lz); sp.scale.setScalar(isMobile ? 1.45 : 1.55); sp.renderOrder = 4; scene.add(sp);
  }
  // 暖色灯位：主路两侧、广场、港区（桌面 7 个候选灯位共享 4 个动态光源槽）
  // BUILD 63 P1：灯位与新建工业路灯灯头一一对应；暖琥珀色克制局部光晕（冷灰蓝环境为底，不做橙光泛滥）
  const _rls = globalThis.__roadLampSpec || [];
  if (!isMobile) {
    for (const [hx, hy, hz] of _rls) addLampGlow(hx, hy, hz, 5.4, 13.8, 0xd9c3a0, true);
    addLampGlow(8.5, 7.6, 16.0, 6.4, 16, 0xd4c8b8); addLampGlow(-8.5, 7.6, 26.0, 6.2, 16, 0xd4c8b8);
    addLampGlow(-8.5, 7.6, 53.0, 6.0, 16, 0xd2c4b0); addLampGlow(60.0, 9.6, -44.0, 7.6, 19, 0xd0c8bc);
    addLampGlow(-52.0, 5.0, 54.0, 5.8, 15, 0xd2c4b0);
  } else {
    for (const [hx, hy, hz] of _rls) addLampGlow(hx, hy, hz, 5.0, 13.0, 0xd9c3a0, false);
    addLampGlow(60.0, 9.6, -44.0, 7.2, 17, 0xd0c8bc);
  }
  // BUILD 64 1.2：室内基础照明 —— 每个可进入的有顶建筑在顶下挂 1–2 盏暖钨丝灯/冷白荧光灯（自发光灯罩 + 小型光晕 + 加入最近光源池）
  const interiorLowGlow = [];
  {
    const warmMat = new THREE.MeshBasicMaterial({ color: 0xffe0b4, toneMapped: false, fog: false });
    const coolMat = new THREE.MeshBasicMaterial({ color: 0xdce9f5, toneMapped: false, fog: false });
    const houseMat = new THREE.MeshStandardMaterial({ color: 0x23282a, roughness: 0.62, metalness: 0.45, envMapIntensity: 0.35 });
    const rodGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
    // BUILD 64：低画质点光源池关闭 → 用克制的加法混合地面光斑 + 柔光晕补出室内亮度，避免仓库/民居在手机低画质下黑成一片
    const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0.92)'); gr.addColorStop(0.34, 'rgba(255,255,255,0.48)'); gr.addColorStop(0.68, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    const poolGeo = new THREE.PlaneGeometry(1, 1);
    for (const rz of roofZones) {
      if (rz.w < 6.5 || rz.d < 6) continue;
      const warehouse = /corrugated/i.test(rz.mat) || rz.w * rz.d >= 230;
      const nL = rz.w * rz.d > 560 ? 4 : ((rz.w * rz.d > 240 || rz.w >= 18) ? 2 : 1);
      for (let li = 0; li < nL; li++) {
        const lx = rz.cx + (nL === 1 ? 0 : (nL === 4 ? ((li & 1) ? 1 : -1) : (li === 0 ? -1 : 1)) * rz.w * (nL === 4 ? 0.23 : 0.21));
        const lz = rz.cz + (nL === 1 ? 0 : (nL === 4 ? ((li & 2) ? 1 : -1) : (li === 0 ? -1 : 1)) * rz.d * 0.08);
        const fy = Math.min(rz.h - 0.95, warehouse ? rz.h - 1.25 : 3.15);
        const cool = warehouse;
        const col = cool ? 0xd2e2f2 : 0xffc98a;
        lampDefs.push({ x: lx, y: fy - 0.22, z: lz, inten: cool ? 10.8 : 7.2, dist: cool ? 16.5 : 10.5, color: col });
        // 灯杆
        const rod = new THREE.Mesh(rodGeo, houseMat); const rodLen = Math.max(0.12, rz.h - fy); rod.scale.y = rodLen; rod.position.set(lx, fy + 0.08 + rodLen / 2, lz); scene.add(rod);
        // 吊灯罩
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.16, 12, 1, true), houseMat); shade.position.set(lx, fy + 0.05, lz); scene.add(shade);
        // 发光灯管/灯泡
        const bulb = new THREE.Mesh(cool ? new THREE.BoxGeometry(0.62, 0.045, 0.075) : new THREE.SphereGeometry(0.075, 10, 8), cool ? coolMat : warmMat);
        bulb.position.set(lx, fy - 0.02, lz); scene.add(bulb);
        // 克制小光晕
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampHaloTex, color: cool ? 0xd7e6f4 : 0xffd2a0, transparent: true, opacity: cool ? 0.26 : 0.30, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true }));
        halo.position.set(lx, fy - 0.04, lz); halo.scale.setScalar(cool ? 1.15 : 1.0); halo.renderOrder = 4; scene.add(halo);
        // 低画质补光（仅 low 可见）：地面光斑 + 大范围柔光（4 灯大仓按灯数摊薄，避免叠加把地面洗成死白）
        const glowK = nL === 4 ? 0.56 : (nL === 2 ? 0.82 : 1.0);
        const pool = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, color: cool ? 0x9fc0dd : 0xffb877, transparent: true, opacity: (cool ? 0.58 : 0.38) * glowK, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        pool.rotation.x = -Math.PI / 2; pool.position.set(lx, 0.082, lz); pool.scale.set(cool ? (nL === 4 ? 11.4 : 10.2) : 6.8, cool ? (nL === 4 ? 11.4 : 10.2) : 6.8, 1); pool.renderOrder = 3; scene.add(pool); interiorLowGlow.push(pool);
        const soft = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampHaloTex, color: cool ? 0xb9d2e8 : 0xffc98e, transparent: true, opacity: (cool ? 0.17 : 0.16) * glowK, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true }));
        soft.position.set(lx, fy - 0.18, lz); soft.scale.setScalar(cool ? (nL === 4 ? 5.8 : 5.2) : 4.2); soft.renderOrder = 3; scene.add(soft); interiorLowGlow.push(soft);
      }
    }
  }
  let lampPoolPX = Infinity, lampPoolPZ = Infinity;
  const lampPoolSlotDef = new Array(LAMP_LIGHT_SLOTS).fill(-1);
  function updateLampPool(px, pz, force = false) {
    const dxp = px - lampPoolPX, dzp = pz - lampPoolPZ;
    if (!force && dxp * dxp + dzp * dzp < 2.25) return; // 玩家移动 <1.5m 不重新指派
    lampPoolPX = px; lampPoolPZ = pz;
    const n = lampDefs.length, used = [];
    for (let k = 0; k < lampLights.length; k++) {
      let bi = -1, bd = Infinity;
      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        const d = lampDefs[i], dd = (d.x - px) * (d.x - px) + (d.z - pz) * (d.z - pz);
        if (dd < bd) { bd = dd; bi = i; }
      }
      const pl = lampLights[k];
      if (bi < 0) { pl.intensity = 0; continue; }
      used[bi] = true; lampPoolSlotDef[k] = bi;
      const d = lampDefs[bi];
      pl.position.set(d.x, d.y, d.z); pl.color.setHex(d.color); pl.intensity = d.inten; pl.distance = d.dist;
    }
  }
  updateLampPool(WORLD.spawn.x, WORLD.spawn.z, true);

  // ---- 尘埃微粒 ----
  const dustCount = isMobile ? 140 : 280;
  const dustGeo = new THREE.BufferGeometry(); const dpos = new Float32Array(dustCount * 3); const dseed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) { dpos[i * 3] = rr(-40, 40); dpos[i * 3 + 1] = rr(0.2, 9); dpos[i * 3 + 2] = rr(-40, 40); dseed[i] = rnd() * 10; }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dustCv = document.createElement('canvas'); dustCv.width = dustCv.height = 32; const dctx = dustCv.getContext('2d');
  const gr = dctx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,240,215,0.9)'); gr.addColorStop(1, 'rgba(255,240,215,0)'); dctx.fillStyle = gr; dctx.fillRect(0, 0, 32, 32);
  const dustTex = new THREE.CanvasTexture(dustCv);
  const dustMat = new THREE.PointsMaterial({ map: dustTex, size: 0.085, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true, color: 0xd9c8ad, fog: true });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; scene.add(dust);
  // 雨丝：BUILD 61 两层景深雨幕 —— 近层（快/清晰/较亮）与远层（慢/虚/极淡），冷灰蓝细线，opacity 0.20–0.38
  function makeRainLayer(count, range, spdMin, spdMax, len, opacity, color, blend) {
    const base = new Float32Array(count * 3), spd = new Float32Array(count), pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * range; base[i * 3] = Math.cos(a) * d; base[i * 3 + 1] = rr(0, 22); base[i * 3 + 2] = Math.sin(a) * d; spd[i] = rr(spdMin, spdMax); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: blend, fog: true });
    const mesh = new THREE.LineSegments(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh);
    return { count, range, base, spd, pos, geo, mat, mesh, len };
  }
  // BUILD 65 2.1：雨丝更长更细、更淡更冷，统一风向斜落（近/远层同斜率）
  const rainNear = makeRainLayer(1700, 8.5, 20, 28, 0.74, 0.165, 0x9eb0be, THREE.NormalBlending);
  const rainFar = makeRainLayer(2100, 30.0, 13, 18, 0.46, 0.095, 0x768898, THREE.NormalBlending);
  let rainActiveN = 900, rainActiveF = 1100;

  // ---- BUILD 51：真实雨滴水珠池（BUILD 65 升级为 InstancedMesh 低模 3D 水滴沿速度方向拉伸，不再是 2D 荧光点） ----
  const DROP_MAX = 1200;
  const dropPos = new Float32Array(DROP_MAX * 3); for (let i = 0; i < DROP_MAX; i++) dropPos[i * 3 + 1] = -999;
  const dropVel = new Float32Array(DROP_MAX * 3);
  const dropSize = new Float32Array(DROP_MAX), dropAlpha = new Float32Array(DROP_MAX);
  const dropLife = new Float32Array(DROP_MAX), dropMaxLife = new Float32Array(DROP_MAX);
  const dropBaseS = new Float32Array(DROP_MAX), dropBaseA = new Float32Array(DROP_MAX);
  const dropGeo = new THREE.SphereGeometry(1, 10, 7);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0x7e99ad, transparent: true, opacity: 0.44, depthWrite: false, fog: true, toneMapped: true });
  const dropPts = new THREE.InstancedMesh(dropGeo, dropMat, DROP_MAX);
  dropPts.frustumCulled = false; dropPts.renderOrder = 6; dropPts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(dropPts);
  const _dropZeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < DROP_MAX; i++) dropPts.setMatrixAt(i, _dropZeroM);
  dropPts.instanceMatrix.needsUpdate = true;
  // 兼容旧调试/视口接口（不再用点精灵像素尺寸，但仍可查询 uPx）
  const dropMatView = { uniforms: { uPx: { value: 480.0 }, uBoost: { value: 1.0 } } };
  let dropIdx = 0, dropActiveCount = 0;
  const _dq = new THREE.Quaternion(), _dm = new THREE.Matrix4(), _dp = new THREE.Vector3(), _ds = new THREE.Vector3(), _dd = new THREE.Vector3(), _dUp = new THREE.Vector3(0, 1, 0);
  const _dropColor = new THREE.Color(), _dropColBase = new THREE.Color(0x91a9ba), _dropColDim = new THREE.Color(0x506574);

  // ---- BUILD 66 1.3：击水精细随机化粒子（删除 BUILD 65 莲花状皇冠/圆锥/水柱/水雾罩壳网格） ----
  //  · 多尺寸冷灰蓝半透明 3D 水珠（InstancedMesh 球体沿速度方向拉伸 + 重力下落 + 快速衰减收缩）
  //  · 极淡薄雾微粒（低模 3D 小粒子随机扩散缓慢消散），严禁任何皇冠/锥形/对称罩壳网格或平面贴图
  //  · 配合柔和局部同心细波纹（波场脉冲 + 3 组 addRipple）
  const MOTE_MAX = 720;
  const motePos = new Float32Array(MOTE_MAX * 3); for (let i = 0; i < MOTE_MAX; i++) motePos[i * 3 + 1] = -999;
  const moteVel = new Float32Array(MOTE_MAX * 3);
  const moteLife = new Float32Array(MOTE_MAX), moteMaxLife = new Float32Array(MOTE_MAX);
  const moteSize = new Float32Array(MOTE_MAX), moteBaseS = new Float32Array(MOTE_MAX);
  const moteGeo = new THREE.SphereGeometry(1, 6, 4);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xa9bfd0, transparent: true, opacity: 0.135, depthWrite: false, fog: true, toneMapped: true });
  const motePts = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_MAX);
  motePts.name = 'WaterSprayMistMotes'; motePts.frustumCulled = false; motePts.renderOrder = 5; motePts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(motePts);
  for (let i = 0; i < MOTE_MAX; i++) motePts.setMatrixAt(i, _dropZeroM);
  motePts.instanceMatrix.needsUpdate = true;
  let moteIdx = 0, moteActiveCount = 0;
  let sprayBursts = 0, sprayDropletsSpawned = 0, sprayMotesSpawned = 0;
  function spawnMote(x, y, z, vx, vy, vz, size, life) {
    const j = moteIdx; moteIdx = (moteIdx + 1) % MOTE_MAX;
    motePos[j * 3] = x; motePos[j * 3 + 1] = y; motePos[j * 3 + 2] = z;
    moteVel[j * 3] = vx; moteVel[j * 3 + 1] = vy; moteVel[j * 3 + 2] = vz;
    moteLife[j] = moteMaxLife[j] = life; moteBaseS[j] = moteSize[j] = size;
  }
  function spawnWaterSpray(x, y, z, dx = 0, dz = 0, strength = 1) {
    sprayBursts++;
    const st = Math.max(0.5, Math.min(1.8, strength));
    const mob = isMobile ? 0.72 : 1.0;
    // 1) 中心随机上冲主水珠：不同尺寸 / 初速度 / 喷射角（非对称、无规整轮廓）
    const nCore = Math.max(8, Math.round((isMobile ? 17 : 26) * (0.85 + 0.25 * st) * mob));
    for (let k = 0; k < nCore; k++) {
      const ang = Math.random() * 6.2831853, rad = Math.pow(Math.random(), 0.72) * 0.46;
      const vh = rad * (0.55 + Math.random() * 0.72) * (0.85 + 0.2 * st);
      const vy = (1.45 + Math.random() * 2.55) * (0.82 + 0.22 * st);
      const sz = 0.0072 + Math.pow(Math.random(), 1.65) * 0.0195;
      const life = 0.40 + Math.random() * 0.56;
      const rr0 = Math.random() * 0.075;
      const a0 = Math.random() * 6.2831853;
      spawnDrop(x + Math.cos(a0) * rr0, y + 0.01 + Math.random() * 0.03, z + Math.sin(a0) * rr0,
        Math.cos(ang) * vh + dx * 0.18, vy, Math.sin(ang) * vh + dz * 0.18,
        sz, life, 0.44 + Math.random() * 0.26);
    }
    // 2) 向外随机散开的中等水珠（重力抛物下落，支撑自然溅射宽度）
    const nOut = Math.max(10, Math.round((isMobile ? 27 : 44) * (0.82 + 0.2 * st) * mob));
    for (let k = 0; k < nOut; k++) {
      const ang = Math.random() * 6.2831853, sp = (0.32 + Math.random() * 1.22) * (0.8 + 0.22 * st);
      const vy = (0.34 + Math.random() * 1.32) * (0.85 + 0.16 * st);
      const sz = 0.0054 + Math.pow(Math.random(), 1.85) * 0.0150;
      const life = 0.30 + Math.random() * 0.50;
      const rr0 = 0.015 + Math.random() * 0.075;
      spawnDrop(x + Math.cos(ang) * rr0, y + 0.008 + Math.random() * 0.025, z + Math.sin(ang) * rr0,
        Math.cos(ang) * sp + dx * 0.26, vy, Math.sin(ang) * sp + dz * 0.26,
        sz, life, 0.39 + Math.random() * 0.26);
    }
    // 3) 细碎飞沫：小尺寸高速水珠，快速衰减
    const nFine = Math.max(12, Math.round((isMobile ? 26 : 42) * (0.85 + 0.2 * st) * mob));
    for (let k = 0; k < nFine; k++) {
      const ang = Math.random() * 6.2831853, sp = 0.45 + Math.random() * 1.85;
      const vy = 0.62 + Math.random() * 2.25;
      const sz = 0.0031 + Math.random() * 0.0064;
      const life = 0.24 + Math.random() * 0.42;
      spawnDrop(x + (Math.random() - 0.5) * 0.09, y + 0.015 + Math.random() * 0.045, z + (Math.random() - 0.5) * 0.09,
        Math.cos(ang) * sp + dx * 0.32, vy, Math.sin(ang) * sp + dz * 0.32,
        sz, life, 0.34 + Math.random() * 0.25);
    }
    // 4) 极淡薄雾微粒：围绕落点随机散开、缓慢上浮消散（低模 3D 粒子，无任何罩壳/贴图）
    const nMote = Math.max(9, Math.round((isMobile ? 20 : 33) * (0.82 + 0.18 * st) * mob));
    for (let k = 0; k < nMote; k++) {
      const ang = Math.random() * 6.2831853, rr = Math.pow(Math.random(), 0.8) * 0.16;
      const sp = 0.05 + Math.random() * 0.34;
      spawnMote(x + Math.cos(ang) * rr, y + 0.025 + Math.random() * 0.15, z + Math.sin(ang) * rr,
        Math.cos(ang) * sp + dx * 0.08, 0.12 + Math.random() * 0.48, Math.sin(ang) * sp + dz * 0.08,
        0.009 + Math.pow(Math.random(), 1.5) * 0.023, 0.30 + Math.random() * 0.38);
    }
    sprayDropletsSpawned += nCore + nOut + nFine;
    sprayMotesSpawned += nMote;
  }
  function spawnDrop(x, y, z, vx, vy, vz, size, life, alpha) {
    if (isMobile) size *= 1.12;
    const j = dropIdx; dropIdx = (dropIdx + 1) % DROP_MAX;
    dropPos[j * 3] = x; dropPos[j * 3 + 1] = y; dropPos[j * 3 + 2] = z;
    dropVel[j * 3] = vx; dropVel[j * 3 + 1] = vy; dropVel[j * 3 + 2] = vz;
    dropLife[j] = life; dropMaxLife[j] = life; dropBaseS[j] = size; dropBaseA[j] = Math.max(0.14, Math.min(0.76, alpha)); dropSize[j] = size; dropAlpha[j] = dropBaseA[j];
  }
  // ---- BUILD 51：逐滴涟漪事件演算（每个雨滴/子弹独立产生向外扩散的衰减波包，多个波源叠加干涉） ----
  const RIP_MAX = 128, RIP_SHADER_MAX = 28;
  const ripEvents = [];
  const rippleA = new Float32Array(RIP_SHADER_MAX * 4); // x,z,age,life
  const rippleB = new Float32Array(RIP_SHADER_MAX * 4); // amp,maxR,speed,k
  let rippleSerial = 0, rippleSpawnedTotal = 0, bulletImpacts = 0;
  // BUILD 61：独立固定容量溅射对象池（24 槽 Ring Buffer，每条弹丸命中独立占槽/计时，互不顶掉）
  const SPLASH_MAX = 24;
  const splashPool = new Array(SPLASH_MAX).fill(null).map(() => ({ active: false, t: 0, life: 0, x: 0, z: 0, y: 0, strength: 0, seed: 0, slot: 0 }));
  let splashWrite = 0, splashSpawnedTotal = 0;
  function acquireSplash(x, z, y, strength) {
    const b = splashPool[splashWrite]; b.slot = splashWrite; splashWrite = (splashWrite + 1) % SPLASH_MAX;
    b.active = true; b.t = 0; b.life = 1.05 + 0.25 * strength; b.x = x; b.z = z; b.y = y; b.strength = strength; b.seed = Math.random();
    splashSpawnedTotal++;
    return b;
  }
  // ---- BUILD 61：2D 波动方程 ping-pong 高度场（R=高度 G=速度 B=水体遮罩），由积水 mask 当边界条件 ----
  //  · 多波源在同一高度场线性叠加 → 真实干涉/衍射（波峰增强、波谷抵消）
  //  · 干区强制归零；波前碰到岸边时邻居用自身高度做 Neumann 反射，并在边缘多阻尼一次产生柔和回弹后衰减
  function queueWaveImpulse(x, z, amp, rad) {
    if (!waveSim) return;
    if (wavePending.length >= 32) wavePending.shift();
    wavePending.push({ x, z, amp, rad: rad || 0.35 });
  }
  function waveCanHalfFloat() {
    try {
      if (!renderer) return false;
      try { if (new URLSearchParams(location.search).get('wavebyte') === '1') return false; } catch (e) { }
      if (renderer.capabilities.isWebGL2) {
        // WebGL2：RGBA16F 可渲染 + 线性过滤；缺任一扩展则退回 RGBA8 缩放编码，避免 nearest 采样产生锯齿马赛克
        return !!(renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'));
      }
      return !!(renderer.extensions.has('OES_texture_half_float') && renderer.extensions.has('OES_texture_half_float_linear') && renderer.extensions.has('EXT_color_buffer_half_float'));
    } catch (e) { return false; }
  }
  function makeWaveClearQuad(zr, zg, zb) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uZ: { value: new THREE.Vector3(zr, zg, zb) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `precision highp float; uniform vec3 uZ; void main(){ gl_FragColor = vec4(uZ, 1.0); }`,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false;
    const sc = new THREE.Scene(); sc.add(q);
    return { sc, mat, q };
  }
  function initWaveSim() {
    if (!renderer || !ssrMaskTex) return;
    const size = (_quality === 'low') ? 128 : 256; // 仅流畅/低画质用 128；均衡及以上 256（移动端同样适用）
    // BUILD 63 P0：移动端部分 GPU 不支持 HalfFloat 线性过滤 → 自动退回 RGBA8 缩放编码（h/v 存 ±2 范围），杜绝最近邻块状锯齿
    const byteMode = !waveCanHalfFloat();
    const zr = byteMode ? 0.5 : 0.0, zg = byteMode ? 0.5 : 0.0, zb = 0.0;
    const mkRT = () => { const rt = new THREE.WebGLRenderTarget(size, size, { type: byteMode ? THREE.UnsignedByteType : THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }); rt.texture.generateMipmaps = false; return rt; };
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uPrev: { value: null }, uMask: { value: M._wetFieldTex }, uCenter: { value: new THREE.Vector2(0, 90) }, uHalf: { value: 8.0 }, uTexel: { value: 16.0 / size },
        uSrc: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0.3)) }, uSrcN: { value: 0 },
        uDecode: { value: byteMode ? 4.0 : 1.0 }, uBias: { value: byteMode ? 0.5 : 0.0 },
      },
      precision: 'highp',
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `precision highp float;
        uniform sampler2D uPrev; uniform sampler2D uMask;
        uniform vec2 uCenter; uniform float uHalf; uniform float uTexel; uniform vec4 uSrc[8]; uniform int uSrcN;
        uniform float uDecode, uBias;
        varying vec2 vUv;
        float decH(float r){ return (r - uBias) * uDecode; }
        float decV(float g){ return (g - uBias) * uDecode; }
        void main(){
          vec2 wpos = uCenter + (vUv - 0.5) * 2.0 * uHalf;
          vec2 muv = (wpos + 104.0) / 208.0;
          float mraw = 0.0;
          if (muv.x >= 0.0 && muv.x <= 1.0 && muv.y >= 0.0 && muv.y <= 1.0) mraw = texture2D(uMask, muv).r;
          float m = smoothstep(0.66, 0.86, mraw); // 与湿地面主积水层同一张各向同性 FBM 干湿场 → 波场边界=真实水面岸线
          vec3 zc = vec3(uBias, uBias, 0.0);
          if (m < 0.02) { gl_FragColor = vec4(zc, 1.0); return; }
          vec4 c = texture2D(uPrev, vUv);
          float h = decH(c.r), v = decV(c.g);
          vec4 cL = texture2D(uPrev, vUv - vec2(uTexel, 0.0));
          vec4 cR = texture2D(uPrev, vUv + vec2(uTexel, 0.0));
          vec4 cU = texture2D(uPrev, vUv - vec2(0.0, uTexel));
          vec4 cD = texture2D(uPrev, vUv + vec2(0.0, uTexel));
          // 邻格为干区时以自身高度代替（Neumann 反射边界）：波在岸边回弹而不泄入干地
          float hL = cL.b > 0.35 ? decH(cL.r) : h;
          float hR = cR.b > 0.35 ? decH(cR.r) : h;
          float hU = cU.b > 0.35 ? decH(cU.r) : h;
          float hD = cD.b > 0.35 ? decH(cD.r) : h;
          float lap = (hL + hR + hU + hD) - 4.0 * h;
          float edge = min(min(cL.b, cR.b), min(cU.b, cD.b));
          float edgeDamp = mix(0.90, 1.0, smoothstep(0.18, 0.62, edge));
          float vNew = (v + lap * 0.235) * 0.994 * edgeDamp;
          for (int i = 0; i < 8; i++) {
            if (i >= uSrcN) break;
            vec4 s = uSrc[i]; if (s.z <= 0.0001) continue;
            float dd = length(wpos - s.xy);
            vNew += s.z * exp(-(dd * dd) / max(s.w * s.w, 0.002)) * 0.62;
          }
          vNew = clamp(vNew, -1.8, 1.8);
          float hNew = (h + vNew) * mix(0.78, 0.993, m) * edgeDamp;
          hNew = clamp(hNew, -1.6, 1.6);
          vec3 enc = uBias > 0.01 ? vec3((hNew + 2.0) * 0.25, (vNew + 2.0) * 0.25, m) : vec3(hNew, vNew, m);
          gl_FragColor = vec4(enc, 1.0);
        }`,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    if (waveSim) { waveSim.rtA.dispose(); waveSim.rtB.dispose(); waveSim.mat.dispose(); }
    const rtA = mkRT(), rtB = mkRT();
    const sceneQ = new THREE.Scene(); const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; sceneQ.add(quad);
    waveSim = { size, rtA, rtB, cur: rtA, nxt: rtB, mat, sceneQ, camQ, cx: 0, cz: 90, half: 8, ready: false, impulses: 0, frames: 0, texel: 16 / size, byteMode };
    try { window.__waveFormat = { size, byteMode, filter: byteMode ? 'RGBA8-linear-scaled' : 'HalfFloat-linear' }; } catch (e) { }
    // 清空两张 RT
    const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
    renderer.autoClear = true;
    mat.uniforms.uPrev.value = null; // 初次 uPrev 为空时用空纹理兜底
    const clr = makeWaveClearQuad(zr, zg, zb);
    for (const rt of [rtA, rtB]) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(clr.sc, camQ); }
    renderer.setRenderTarget(prevRT); renderer.autoClear = prevAuto;
    clr.mat.dispose(); clr.q.geometry.dispose();
    waveSim.mat.uniforms.uPrev.value = rtA.texture;
  }
  function rebuildWaveSim(size) {
    if (!waveSim || waveSim.size === size) return;
    waveSim.size = size; waveSim.texel = (waveSim.half * 2) / size;
    for (const rt of [waveSim.rtA, waveSim.rtB]) { rt.setSize(size, size); }
    waveSim.ready = false;
    try { window.__waveFormat = { size, byteMode: !!waveSim.byteMode, filter: waveSim.byteMode ? 'RGBA8-linear-scaled' : 'HalfFloat-linear' }; } catch (e) { }
  }
  const _wavePrevRT = { rt: null };
  function updateWaveSim(dt, px, pz) {
    if (!waveSim || !ssrMaskTex || !renderer) return;
    const ws = waveSim;
    // 玩家移动超过阈值才重定心，清空波场避免旧波“拖尾跟随”
    if (!ws.ready || Math.hypot(px - ws.cx, pz - ws.cz) > 5) {
      ws.cx = Math.round(px); ws.cz = Math.round(pz + 3); ws.ready = true; wavePending.length = 0;
      const zr = ws.byteMode ? 0.5 : 0.0, zg = ws.byteMode ? 0.5 : 0.0;
      const clr = makeWaveClearQuad(zr, zg, 0.0); const camQ = ws.camQ;
      const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
      renderer.autoClear = true;
      for (const rt of [ws.rtA, ws.rtB]) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(clr.sc, camQ); }
      renderer.setRenderTarget(prevRT); renderer.autoClear = prevAuto;
      clr.mat.dispose(); clr.q.geometry.dispose();
    }
    const steps = (_quality === 'low' || isMobile) ? 1 : 2;
    const chunks = [];
    for (let st = 0; st < steps; st++) {
      const dst = ws.nxt, src = ws.cur;
      ws.mat.uniforms.uPrev.value = src.texture;
      ws.mat.uniforms.uCenter.value.set(ws.cx, ws.cz);
      ws.mat.uniforms.uHalf.value = ws.half; ws.mat.uniforms.uTexel.value = ws.texel;
      const n = Math.min(8, wavePending.length);
      if (st === 0) {
        for (let i = 0; i < 8; i++) { const u = ws.mat.uniforms.uSrc.value[i]; if (i < n) { const im = wavePending[i]; u.set(im.x, im.z, im.amp, im.rad); } else u.set(0, 0, 0, 0.3); }
        ws.mat.uniforms.uSrcN.value = n;
        if (n) { wavePending.splice(0, n); ws.impulses += n; }
      } else ws.mat.uniforms.uSrcN.value = 0;
      const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
      renderer.autoClear = true;
      renderer.setRenderTarget(dst); renderer.render(ws.sceneQ, ws.camQ);
      renderer.setRenderTarget(prevRT); renderer.autoClear = prevAuto;
      ws.cur = dst; ws.nxt = src; ws.frames++;
    }
  }
  function addRipple(x, z, amp, maxR, speed, k, life, prio) {
    let ev = null;
    if (ripEvents.length >= RIP_MAX) {
      // 池满时淘汰最弱的旧波
      let bi = 0, bs = 1e9;
      for (let i = 0; i < ripEvents.length; i++) { const e = ripEvents[i]; const sc = e.amp * (1 - e.age / e.life) * (0.4 + 0.6 * Math.min(1, e.prio)); if (sc < bs) { bs = sc; bi = i; } }
      if (amp * Math.min(1, prio) * 0.4 < bs) return null;
      ev = ripEvents[bi]; ev.serial = ++rippleSerial;
    } else { ev = { serial: ++rippleSerial }; ripEvents.push(ev); }
    ev.x = x; ev.z = z; ev.age = 0; ev.amp = amp; ev.maxR = maxR; ev.speed = speed; ev.k = k; ev.life = life; ev.prio = prio || 1;
    rippleSpawnedTotal++;
    return ev;
  }
  // 是否处于有屋顶建筑/室内（忽略高度）
  const isSheltered = (x, z) => {
    for (let i = 0; i < roofZones.length; i++) { const r = roofZones[i]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true; }
    return false;
  };
  const isRoofedAt = (x, y, z) => {
    for (let i = 0; i < roofZones.length; i++) { const r = roofZones[i]; if (y < r.h + 0.35 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true; }
    return false;
  };
  const groundYAt = (x, z) => {
    if (Math.abs(x) < 9.5 && z > -108 && z < 112) return 0.068;             // 主权大道柏油
    if (x > 9.5 && z < -22) return 0.074;                                    // 港区混凝土
    if (x < -26 && x > -108 && z > 28 && z < 112) return 0.086;              // 老城广场/沙土
    if (z > 106) return 0.030;                                                // 外围环路
    return 0.070;
  };
  const _inAnyCollider = (x, z) => {
    for (let i = 0; i < colliders.length; i += 7) { const c = colliders[i]; if (c.y0 < 0.4 && c.y1 > 0.5 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true; }
    return false;
  };
  function puddleAt(x, z) {
    let best = null, bestY = -1e9;
    for (let i = 0; i < puddleShapes.length; i++) {
      const p = puddleShapes[i]; const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz > p.bound * p.bound) continue;
      const u = dx * p.c + dz * p.s, v = -dx * p.s + dz * p.c;
      if (_pInPoly(u, v, p.pts)) { if (p.y > bestY) { best = p; bestY = p.y; } }
    }
    return best;
  }
  function randomPointInPuddle(p) {
    for (let t = 0; t < 14; t++) {
      const u = (Math.random() * 2 - 1) * p.w * 0.5, v = (Math.random() * 2 - 1) * p.d * 0.5;
      if (_pInPoly(u, v, p.pts)) return [p.x + u * p.c - v * p.s, p.z + u * p.s + v * p.c];
    }
    return [p.x, p.z];
  }
  let _nearList = [], _nearPx = 1e9, _nearPz = 1e9;
  function nearPuddles(px, pz) {
    if (Math.hypot(px - _nearPx, pz - _nearPz) < 1.25 && _nearList.length) return _nearList;
    _nearPx = px; _nearPz = pz;
    const out = [];
    for (const p of puddleShapes) {
      const ddx = p.x - px, ddz = p.z - pz, d = Math.hypot(ddx, ddz);
      if (d < 26 + p.bound) { p._d = Math.max(0, d - p.bound * 0.5); out.push(p); }
    }
    out.sort((a, b) => a._d - b._d); if (out.length > 26) out.length = 26;
    _nearList = out; return out;
  }
  let splashRate = 90, rippleRate = 35, splashAcc = 0, rippleAcc = 0;
  // 雨滴落在水坑：触发一个真实向外扩散的同心圆涟漪 + 2~3 颗小水珠
  function spawnRainRipple(px, pz) {
    const list = nearPuddles(px, pz); if (!list.length) return false;
    let tot = 0; for (const p of list) tot += 1 / (p._d + 3.5);
    let r = Math.random() * tot, pick = list[0];
    for (const p of list) { r -= 1 / (p._d + 3.5); if (r <= 0) { pick = p; break; } }
    const [wx, wz] = randomPointInPuddle(pick);
    // BUILD 63 P1：常驻雨滴涟漪改“细而脆”——更高波数 k、更短寿命、更陡前沿，叠多圈细高光脊
    const w = _quality === 'cinematic' ? 1.12 : 1.0;
    const amp = (0.92 + Math.random() * 0.42) * w;
    const maxR = (0.15 + Math.random() * 0.17) * w;
    addRipple(wx, wz, amp, maxR, 0.50 + Math.random() * 0.22, 118 + Math.random() * 48, 0.52 + Math.random() * 0.28, 1);
    // 小雨滴也向高度场注入轻微冲量，多源相遇时在波场中自然干涉/衍射（提高触发率，微法线高频更清晰）
    if (Math.random() < 0.42) queueWaveImpulse(wx, wz, 0.14 + Math.random() * 0.08, 0.09 + Math.random() * 0.05);
    const n = 2 + ((Math.random() * 2) | 0);
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * 6.283, sp = 0.18 + Math.random() * 0.5;
      spawnDrop(wx + (Math.random() - 0.5) * 0.05, pick.y + 0.015, wz + (Math.random() - 0.5) * 0.05, Math.cos(ang) * sp, 0.65 + Math.random() * 0.85, Math.sin(ang) * sp, 0.010 + Math.random() * 0.010, 0.2 + Math.random() * 0.18, 0.5);
    }
    return true;
  }
  // 雨滴落在干地/湿沥青：不产生任何圆环或贴图，只把水向外溅成小水珠
  function spawnGroundSplash(px, pz, forced) {
    let x, z, y;
    if (forced) { x = forced[0]; z = forced[1]; y = forced[2]; }
    else {
      const a = Math.random() * 6.283, rr2 = 1.2 + Math.pow(Math.random(), 0.78) * 13.5;
      x = px + Math.cos(a) * rr2; z = pz + Math.sin(a) * rr2;
      if (_inAnyCollider(x, z) || isSheltered(x, z)) return false;
      const pd = puddleAt(x, z);
      y = pd ? pd.y : groundYAt(x, z);
    }
    const n = forced ? 4 : (4 + ((Math.random() * 2) | 0));
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * 6.283, sp = (0.38 + Math.random() * 0.85) * (forced ? 1.25 : 1);
      spawnDrop(x + Math.cos(ang) * 0.02, y + 0.02, z + Math.sin(ang) * 0.02, Math.cos(ang) * sp, (0.68 + Math.random() * 0.9) * (forced ? 1.2 : 1), Math.sin(ang) * sp, 0.010 + Math.random() * 0.011, 0.20 + Math.random() * 0.16, 0.56);
    }
    return true;
  }
  // 子弹命中：打在水坑→强烈水花（竖直水柱 + 向外扩展水幕 + 多圈大涟漪 + 雾化水汽）；打在干地→小幅湿泥水溅
  function wetFieldAt(x, z) {
    const im = M._wetFieldTex && M._wetFieldTex.image; if (!im || !im.data) return 0;
    const S = im.width, ix = Math.floor((x + WET_FIELD_HALF) / (WET_FIELD_HALF * 2) * S), iz = Math.floor((z + WET_FIELD_HALF) / (WET_FIELD_HALF * 2) * S);
    if (ix < 0 || iz < 0 || ix >= S || iz >= S) return 0;
    return im.data[(iz * S + ix) * 4] / 255;
  }
  function waterBulletImpact(x, z, dx = 0, dz = 0, strength = 1) {
    if (!waveSim) { try { initWaveSim(); } catch (e) { } }
    const p = puddleAt(x, z);
    const wf = wetFieldAt(x, z);
    if (!p && wf < 0.64) {
      const y = groundYAt(x, z) + 0.02;
      for (let k = 0; k < 5; k++) {
        const ang = Math.random() * 6.283, sp = 0.32 + Math.random() * 0.55;
        spawnDrop(x, y, z, Math.cos(ang) * sp + dx * 0.4, 0.42 + Math.random() * 0.55, Math.sin(ang) * sp + dz * 0.4, 0.011 + Math.random() * 0.010, 0.26 + Math.random() * 0.18, 0.50);
      }
      return false;
    }
    const y = (p ? p.y : groundYAt(x, z)) + 0.015;
    bulletImpacts++;
    // BUILD 63：每颗弹丸（含霰弹每粒）独立占溅射对象池槽位 + 各自写入 2D 波场，互不覆盖刷新；
    // 多个波源在同一高度场线性叠加产生真实干涉；mask 边界做反射回弹并限制不溢出干地。
    acquireSplash(x, z, y, strength);
    // BUILD 65 1.7：击水产生清晰的局部同心细波纹（三组波包：细密高波数 + 逐圈扩大的局部高度场涟漪）
    addBulletRippleLocal(x, z, strength);
    queueWaveImpulse(x, z, Math.min(0.26, 0.21 * strength), 0.14 + 0.030 * strength);
    queueWaveImpulse(x, z, Math.min(0.16, 0.13 * strength), 0.26 + 0.04 * strength);
    queueWaveImpulse(x, z, Math.min(0.09, 0.07 * strength), 0.38 + 0.05 * strength);
    addRipple(x, z, 1.35 * strength, 0.55 + 0.08 * strength, 0.95, 68, 1.25, 4);
    addRipple(x, z, 0.68 * strength, 0.34 + 0.05 * strength, 0.68, 112, 0.96, 3);
    addRipple(x, z, 0.34 * strength, 0.21, 0.44, 156, 0.70, 2);
    // BUILD 66 1.3：随机化粒子击水（多尺寸冷灰蓝水珠 + 极淡薄雾微粒；已彻底移除皇冠/锥形水幕罩壳网格）
    spawnWaterSpray(x, y, z, dx, dz, strength);
    return true;
  }
  // 贴地雨雾：大尺寸柔边灰蓝雾团，营造电影式湿冷空气感
  const mistCount = 64; const mistPos = new Float32Array(mistCount * 3), mistSeed = new Float32Array(mistCount);
  for (let i = 0; i < mistCount; i++) { mistPos[i * 3] = rr(-34, 34); mistPos[i * 3 + 1] = rr(0.35, 2.6); mistPos[i * 3 + 2] = rr(-34, 34); mistSeed[i] = rnd() * 20; }
  const mistGeo = new THREE.BufferGeometry(); mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(205,220,232,0.55)'); gr.addColorStop(0.5, 'rgba(185,205,220,0.22)'); gr.addColorStop(1, 'rgba(170,195,215,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const mistMat = new THREE.PointsMaterial({ map: mistTex, color: 0xa9bfce, size: 13, transparent: true, opacity: 0.05, depthWrite: false, sizeAttenuation: true, blending: THREE.NormalBlending, fog: true });
  const mist = new THREE.Points(mistGeo, mistMat); mist.frustumCulled = false; scene.add(mist);

  // BUILD 65 1.8：全部建筑屋顶登记完毕后，把室内掩码烘进湿场 B 通道（室内地面禁积水/禁 SSR 拉伸黑反光）
  try { bakeIndoorMask(M._wetFieldTex, roofZones); } catch (e) { console.error('bakeIndoorMask failed', e); }
  // ---- 生成点（用于敌人刷新 / 提示） ----
  const spawn = [
    [-56, 52], [-70, 40], [-42, 62], [-56, 30], [-86, 60], [-64, 22], [-90, 10], [-40, 10], [-20, 30], [-20, 60], [-75, 90], [-60, 95],
    [-30, 88], [18, 35], [24, 62], [44, 34], [64, 46], [74, 68], [92, 40], [30, 76], [16, -16], [38, -16], [66, -16], [86, -16],
    [28, -34], [46, -46], [60, -56], [78, -66], [92, -50], [34, -76], [62, -92], [84, -92], [52, -80],
    [-24, -40], [-48, -48], [-70, -46], [-88, -56], [-34, -62], [-18, -78], [-52, -96], [-74, -96], [-92, -82], [-16, -30],
    [0, 60], [0, 20], [0, -30], [0, -70],
  ];
  for (const [x, z] of spawn) spawnPoints.push({ x, z });

  // 世界更新（太阳阴影跟随玩家 + 尘埃）
  const _sunT = new THREE.Vector3();
  // BUILD 63 1.5：移除原 BUILD 55 的 8 根方盒旧路灯，主路统一使用上方已构建的工业港口路灯；灯位供 SSR 水面暖色高光/涟漪闪点引用
  {
    for (const a of (globalThis.__roadLampSpec || [])) lampRefPos.push([a[0], 7.5, a[2]]);
  }

  // 港区高杆灯 & 广场灯笼的纯体积光锥（不加额外光源，只补空气感）
  {
    for (const [lx, ly, lz, rad, hh] of [[60, 13.2, -44, 3.2, 9.0], [-52, 6.8, 54, 2.2, 4.4], [42, 10.5, -62, 2.8, 7.0]]) {
      const cg = new THREE.CylinderGeometry(0.24, rad, hh, 18, 1, true);
      const cm = new THREE.Mesh(cg, volConeMat); cm.position.set(lx, ly - hh / 2, lz); cm.renderOrder = 3; scene.add(cm);
    }
  }

  function update(dt, px, pz, time) {
    // BUILD 52：天空穹顶钉在玩家位置并推进云层，消除球面边缘/圆形感
    if (skyDome) skyDome.position.set(px, 0, pz);
    if (skyMat) skyMat.uniforms.uTime.value = time;
    // BUILD 47/50：雨滴涟漪在水面法线上流动（电影档更活跃）
    if (rippleTex) { const rs = _quality === 'cinematic' ? 2.8 : 1.0; rippleTex.offset.x = (time * 0.018 * rs) % 1; rippleTex.offset.y = (time * 0.026 * rs) % 1; }
    tickBulletRipples(dt);
    if (outerSeaMat) { const st = outerSeaMat.userData.seaTex; if (st) { st.offset.x = (time * 0.006) % 1; st.offset.y = (time * 0.004) % 1; } }
    // 阴影相机跟随玩家（量化到 2m，减少阴影抖动）
    _sunT.set(Math.round(px * 2) / 2, 0, Math.round(pz * 2) / 2);
    sun.target.position.copy(_sunT);
    sun.position.copy(_sunT).addScaledVector(SUN_DIR, 190);
    sun.target.updateMatrixWorld();
    updateLampPool(px, pz);
    // 尘埃围绕玩家缓慢漂移
    const pos = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) {
      let x = pos.getX(i) + (Math.sin(time * 0.25 + dseed[i]) * 0.35 + 0.25) * dt;
      let y = pos.getY(i) + (Math.cos(time * 0.4 + dseed[i] * 1.7) * 0.12 + 0.05) * dt;
      let z = pos.getZ(i) - 0.32 * dt;
      if (x - px > 42) x -= 84; else if (x - px < -42) x += 84;
      if (z - pz > 42) z -= 84; else if (z - pz < -42) z += 84;
      if (y > 17) y = 0.3; else if (y < 0.1) y = 15;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    // 雨丝下落 + 绕玩家循环（BUILD 61 两层：近快远慢、近清远虚；每滴 2 个顶点细线）
    const stepRain = (L, activeN, dx, dz, sl) => {
      for (let i = 0; i < activeN; i++) {
        let x = L.base[i * 3] - dx * dt, y = L.base[i * 3 + 1] - L.spd[i] * dt, z = L.base[i * 3 + 2] + dz * dt;
        if (y < 0) { y += 22; x = px + rr(-L.range, L.range); z = pz + rr(-L.range, L.range); }
        if (x - px > L.range) x -= L.range * 2; else if (x - px < -L.range) x += L.range * 2;
        if (z - pz > L.range) z -= L.range * 2; else if (z - pz < -L.range) z += L.range * 2;
        L.base[i * 3] = x; L.base[i * 3 + 1] = y; L.base[i * 3 + 2] = z;
        const k = i * 6;
        // BUILD 64 1.2：雨丝进入室内/屋檐下（y 低于屋顶高度）直接剔除，室内不再淋脸
        if (isRoofedAt(x, y, z) || isRoofedAt(x, y - L.len, z)) { L.pos[k] = x; L.pos[k + 1] = -60; L.pos[k + 2] = z; L.pos[k + 3] = x; L.pos[k + 4] = -60.3; L.pos[k + 5] = z; continue; }
        L.pos[k] = x; L.pos[k + 1] = y; L.pos[k + 2] = z;
        // BUILD 65 2.1：雨丝方向严格沿下落速度（统一斜风，近远层平行，不再似垂直短棍乱飘）
        const invS = L.len / Math.max(1, L.spd[i]);
        L.pos[k + 3] = x + dx * invS; L.pos[k + 4] = y - L.len; L.pos[k + 5] = z + dz * invS;
      }
      L.geo.setDrawRange(0, activeN * 2);
      L.geo.attributes.position.needsUpdate = true;
    };
    stepRain(rainNear, rainActiveN, 1.9, -0.85, 1.0);
    stepRain(rainFar, rainActiveF, 2.59, -1.16, 1.0);
    // BUILD 63：先推进 2D 波动方程高度场（波源=子弹/雨滴冲量；积水 mask 做边界），并把高度场同步给湿地面材质直接参与着色
    updateWaveSim(dt, px, pz);
    if (waveSim && waveSim.ready) pushWetWaveUniforms(waveSim.cur.texture, waveSim);
    // 溅射对象池计时老化（各槽独立生命周期，互不打断）
    for (let i = 0; i < SPLASH_MAX; i++) { const b = splashPool[i]; if (!b.active) continue; b.t += dt; if (b.t >= b.life) b.active = false; }
    // BUILD 51：逐滴涟漪事件推进 + 雨滴落水/干地水花生成
    const _indoorPlayer = isSheltered(px, pz);
    if (_quality !== 'low' && !_indoorPlayer) {
      rippleAcc += dt * rippleRate;
      let rs = 0; while (rippleAcc >= 1 && rs < 10) { rippleAcc -= 1; spawnRainRipple(px, pz); rs++; }
      splashAcc += dt * splashRate;
      let gs = 0; while (splashAcc >= 1 && gs < 18) { splashAcc -= 1; spawnGroundSplash(px, pz, null); gs++; }
    }
    // 涟漪事件老化 + 选取最显眼/最近的 24 个送入 SSR 着色器做真实法线扰动
    for (let i = ripEvents.length - 1; i >= 0; i--) { const e = ripEvents[i]; e.age += dt; if (e.age >= e.life) ripEvents.splice(i, 1); }
    if (rippleA) {
      const sel = ripEvents.map(e => ({ e, s: e.amp * (e.prio >= 3 ? 2.6 : 1.0) / (1 + 0.032 * Math.hypot(e.x - px, e.z - pz)) })).sort((a, b) => b.s - a.s);
      for (let i = 0; i < RIP_SHADER_MAX; i++) {
        const o = i * 4;
        if (i < sel.length) { const e = sel[i].e; rippleA[o] = e.x; rippleA[o + 1] = e.z; rippleA[o + 2] = e.age; rippleA[o + 3] = e.life; rippleB[o] = e.amp; rippleB[o + 1] = e.maxR; rippleB[o + 2] = e.speed; rippleB[o + 3] = e.k; }
        else { rippleB[o] = 0; rippleB[o + 1] = 0; rippleB[o + 2] = 0; rippleB[o + 3] = 0; }
      }
    }
    // 3D 水滴实例弹道（重力 9.8；沿速度方向拉伸，落地立即归零）
    if (dropPts.visible) {
      let act = 0;
      for (let j = 0; j < DROP_MAX; j++) {
        if (dropLife[j] <= 0) continue;
        dropLife[j] -= dt;
        if (dropLife[j] <= 0) { dropPos[j * 3 + 1] = -999; dropSize[j] = 0; dropAlpha[j] = 0; dropPts.setMatrixAt(j, _dropZeroM); continue; }
        dropVel[j * 3 + 1] -= 9.8 * dt;
        dropPos[j * 3] += dropVel[j * 3] * dt; dropPos[j * 3 + 1] += dropVel[j * 3 + 1] * dt; dropPos[j * 3 + 2] += dropVel[j * 3 + 2] * dt;
        if (dropPos[j * 3 + 1] < 0.084) { dropLife[j] = 0; dropPos[j * 3 + 1] = -999; dropSize[j] = 0; dropAlpha[j] = 0; dropPts.setMatrixAt(j, _dropZeroM); continue; } // 触地即回收，禁止半埋地面变成扁平“纸片”
        const lk = dropLife[j] / dropMaxLife[j];
        dropAlpha[j] = dropBaseA[j] * Math.min(1, lk * 2.6);
        dropSize[j] = dropBaseS[j] * (0.48 + 0.52 * Math.pow(Math.min(1, lk * 3.4), 0.75));
        const vx = dropVel[j * 3], vy = dropVel[j * 3 + 1], vz = dropVel[j * 3 + 2], spd = Math.hypot(vx, vy, vz);
        if (spd > 0.001) _dd.set(vx / spd, vy / spd, vz / spd); else _dd.set(0, -1, 0);
        _dq.setFromUnitVectors(_dUp, _dd);
        const w = Math.max(0.002, dropSize[j] * 0.56), hh = w * (1.45 + Math.min(1.15, spd * 0.62));
        _ds.set(w, hh, w); _dp.set(dropPos[j * 3], dropPos[j * 3 + 1], dropPos[j * 3 + 2]);
        _dm.compose(_dp, _dq, _ds); dropPts.setMatrixAt(j, _dm);
        act++;
      }
      dropActiveCount = act;
      dropPts.instanceMatrix.needsUpdate = true;
    }
    // BUILD 66 1.3：薄雾微粒更新（极淡冷灰蓝、缓慢扩散上浮并快速衰减）
    if (motePts.visible) {
      let ma = 0;
      for (let j = 0; j < MOTE_MAX; j++) {
        if (moteLife[j] <= 0) continue;
        moteLife[j] -= dt;
        if (moteLife[j] <= 0) { motePos[j * 3 + 1] = -999; moteSize[j] = 0; motePts.setMatrixAt(j, _dropZeroM); continue; }
        const drag = Math.max(0.25, 1 - 2.6 * dt);
        moteVel[j * 3] *= drag; moteVel[j * 3 + 2] *= drag;
        moteVel[j * 3 + 1] = moteVel[j * 3 + 1] * drag + 0.12 * dt; // 微升后逐渐消散
        motePos[j * 3] += moteVel[j * 3] * dt; motePos[j * 3 + 1] += moteVel[j * 3 + 1] * dt; motePos[j * 3 + 2] += moteVel[j * 3 + 2] * dt;
        if (motePos[j * 3 + 1] < 0.075) { moteLife[j] = 0; motePts.setMatrixAt(j, _dropZeroM); continue; }
        const lk = moteLife[j] / moteMaxLife[j];
        const grow = 1.0 + (1 - lk) * 1.75;
        const fade = Math.pow(Math.min(1, lk * 2.2), 0.8);
        const sz = Math.max(0.001, moteBaseS[j] * grow * fade);
        _dp.set(motePos[j * 3], motePos[j * 3 + 1], motePos[j * 3 + 2]);
        _dq.identity(); _ds.set(sz, sz * 0.86, sz);
        _dm.compose(_dp, _dq, _ds); motePts.setMatrixAt(j, _dm);
        ma++;
      }
      moteActiveCount = ma;
      motePts.instanceMatrix.needsUpdate = true;
    }
    // 贴地雨雾漂移
    if (mist.visible) {
      const mp = mistGeo.attributes.position;
      for (let i = 0; i < mistCount; i++) {
        let x = mp.getX(i) + (0.55 + Math.sin(time * 0.13 + mistSeed[i]) * 0.28) * dt;
        let z = mp.getZ(i) - (0.28 + Math.cos(time * 0.11 + mistSeed[i]) * 0.22) * dt;
        const y = 0.35 + 1.1 * (0.5 + 0.5 * Math.sin(time * 0.19 + mistSeed[i] * 1.7));
        if (x - px > 38) x -= 76; else if (x - px < -38) x += 76;
        if (z - pz > 38) z -= 76; else if (z - pz < -38) z += 76;
        mp.setXYZ(i, x, y, z);
      }
      mp.needsUpdate = true;
    }
  }

  function setQuality(q) {
    const prevQ = _quality; _quality = q;
    const low = q === 'low', cine = q === 'cinematic', high = q === 'high';
    const sz = low ? 1024 : (cine ? 4096 : (q === 'medium' ? (isMobile ? 2048 : 3072) : (isMobile ? 3072 : 4096)));
    // 高/电影画质收紧阴影视锥到近景（阴影跟随玩家），电影档 4096 + 更紧 62m 换取极锐利接触阴影
    shadowHalf = cine ? (isMobile ? 54 : 62) : (high ? (isMobile ? 50 : 52) : (q === 'medium' ? (isMobile ? 58 : 60) : 84));
    sun.shadow.camera.left = -shadowHalf; sun.shadow.camera.right = shadowHalf; sun.shadow.camera.top = shadowHalf; sun.shadow.camera.bottom = -shadowHalf;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = low ? -0.00045 : -0.00028;
    sun.shadow.normalBias = low ? 0.06 : (cine ? 0.032 : 0.042);
    sun.shadow.mapSize.set(sz, sz);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    sun.castShadow = !low;
    // 点光源池在低画质关闭，避免低端机前向光照过重；室内改用预置加法光斑/柔光
    for (const pl of lampLights) pl.visible = !low;
    for (const gl of interiorLowGlow) gl.visible = low;
    // ---- BUILD 50：按画质档调整雨量 / 飞溅 / 水膜 / 环境反射 / 天空云层细节 ----
    // 雨丝密度按档位裁剪；远近两层同比例，opacity 始终在 0.20–0.38 区间（冷灰蓝细线、绝不泛白）
    const rainTotal = low ? 560 : (q === 'medium' ? (isMobile ? 820 : 1050) : (high ? (isMobile ? 1500 : 2300) : (isMobile ? 2400 : 3000)));
    rainActiveN = Math.min(rainNear.count, Math.round(rainTotal * 0.45)); rainActiveF = Math.min(rainFar.count, rainTotal - rainActiveN);
    rainNear.geo.setDrawRange(0, rainActiveN * 2); rainFar.geo.setDrawRange(0, rainActiveF * 2);
    rainNear.mat.opacity = cine ? 0.195 : (high ? 0.175 : (q === 'medium' ? 0.155 : 0.130));
    rainFar.mat.opacity = cine ? 0.115 : (high ? 0.100 : (q === 'medium' ? 0.088 : 0.074));
    splashRate = low ? 30 : (q === 'medium' ? 72 : (high ? 112 : 185));
    rippleRate = low ? 6 : (q === 'medium' ? 27 : (high ? 44 : 80));
    dropPts.visible = true; // BUILD 63 P0：低画质/移动端也必须显示击水飞溅水花（dropMat 已提亮放大）
    motePts.visible = true;
    dropMat.opacity = cine ? 0.50 : (high ? 0.47 : (q === 'medium' ? 0.45 : 0.43));
    moteMat.opacity = cine ? 0.11 : (high ? 0.095 : (q === 'medium' ? 0.088 : 0.078));
    mist.visible = !low; mistMat.opacity = cine ? 0.095 : (high ? 0.055 : 0.03);
    mistMat.size = cine ? 15 : 12;
    if (skyMat) skyMat.uniforms.uCine.value = cine ? 1 : (high ? (isMobile ? 0.20 : 0.35) : 0);
    // BUILD 63 P0：移动端与低/中画质改用预烘焙等距柱状阴雨云穹顶贴图（无 sin/hash 大坐标噪声，杜绝碎裂花屏）
    if (skyDome) { const useTexSky = isMobile || low || q === 'medium'; const want = useTexSky ? skyTexMat : skyMat; if (skyDome.material !== want) skyDome.material = want; }
    const wetKeys = M._wetGroundKeys || [];
    for (const k of wetKeys) {
      const m = M[k]; if (!m) continue;
      m.roughness = cine ? 0.88 : (high ? 0.90 : (q === 'medium' ? 0.92 : 0.95));
      m.envMapIntensity = cine ? 0.34 : (high ? 0.32 : (q === 'medium' ? 0.28 : 0.24)); // BUILD 63 P1：压低整面湿膜泛白雾感
      if (m.normalScale) m.normalScale.set(cine ? 1.90 : 1.72, cine ? 1.90 : 1.72);
    }
    if (puddleMat) {
      // BUILD 61：主积水镜面层 roughness 0.03–0.08（湿亮镜面），二级薄水膜由 ground shader 0.30–0.50 承担
      puddleMat.envMapIntensity = cine ? 0.46 : 0.40;
      puddleMat.roughness = cine ? 0.088 : 0.105;
      puddleMat.metalness = 0.0;
      puddleMat.opacity = cine ? 0.84 : 0.82;
    }
    // BUILD 61：低画质/移动端波场 128×128，高/电影 256×256；仅改变尺寸不重建对象
    try { if (waveSim) { if (prevQ !== q) rebuildWaveSim(q === 'low' ? 128 : 256); } } catch (e) { }
    // BUILD 63 P0：阴雨环境提亮（天光 + IBL 漫反射），主光/路灯维持克制避免橙色过曝
    scene.environmentIntensity = cine ? 0.92 : (high ? 0.88 : 0.84);
    sun.intensity = cine ? 1.26 : 1.18; hemi.intensity = cine ? 2.05 : 1.94; fill.intensity = cine ? 1.14 : 1.06; rim.intensity = cine ? 0.46 : 0.40;
  }
  function setViewportH(h) { dropMatView.uniforms.uPx.value = Math.max(240, h) * 0.60; }
  function waterDebug() { return { puddles: puddleShapes.length, ripples: ripEvents.length, ripplePoolMax: RIP_MAX, rippleSpawned: rippleSpawnedTotal, drops: dropActiveCount, dropCapacity: DROP_MAX, bulletImpacts, near: _nearList.length, dropPx: dropMatView.uniforms.uPx.value, splashPoolMax: SPLASH_MAX, splashActive: splashPool.filter(b => b.active).length, splashSpawned: splashSpawnedTotal, plumes3D: 0, plumeShellsRemoved: true, sprayBursts, sprayDropletsSpawned, sprayMotesSpawned, mistMoteActive: moteActiveCount, mistMoteCapacity: MOTE_MAX, drops3D: true, mistMotes3D: true, splashes3DGeo: true, wave: waveSim ? { size: waveSim.size, impulses: waveSim.impulses, frames: waveSim.frames, cx: waveSim.cx, cz: waveSim.cz, half: waveSim.half } : null }; }
  // BUILD 61：加载页预热 2D 波场（编译 shader + 首次清空/步进一次，避免进游戏首帧波场编译卡顿）
  function warmWave() {
    try {
      if (!waveSim) initWaveSim();
      if (!waveSim) return false;
      const prevQ = _quality;
      updateWaveSim(0.016, waveSim.cx, waveSim.cz);
      try { renderer.compile(waveSim.sceneQ, waveSim.camQ); } catch (e) { }
      _quality = prevQ;
      return true;
    } catch (e) { return false; }
  }
  function districtAt(x, z) {
    let best = null, bestD = 1e9;
    for (const d of DISTRICTS) { if (x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1) { const cx = (d.x0 + d.x1) / 2, cz = (d.z0 + d.z1) / 2; const dd = Math.hypot(x - cx, z - cz) + (d.id === 'mainroad' ? 30 : 0); if (dd < bestD) { bestD = dd; best = d; } } }
    return best || DISTRICTS[0];
  }

  onProgress({ stage: 'map', p: 0.9 });
  // BUILD 68：旧世界卸载钩子（只释放 buildWorld 闭包内未挂在场景树上的 waveSim RT/材质与阴影贴图；不改变 67.9 视觉与碰撞）
  function dispose() {
    try { if (waveSim) { waveSim.rtA.dispose(); waveSim.rtB.dispose(); waveSim.mat.dispose(); waveSim = null; } } catch (e) { }
    try { if (sun && sun.shadow && sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } catch (e) { }
  }
  return { colliders, fineColliders, mapRects, spawnPoints, districts: DISTRICTS, sun, hemi, fill, rim, dust, lampLights, lampDefs, update, setQuality, districtAt, sunDir: SUN_DIR, FOG_COLOR, triCount, staticChunkCount, instChunkCount, protoPrimCount, rawProtoPrimCount, mergedProtoCount, mats: M, puddleMat, rippleTex, ssrMaskTex, wetFieldTex: M._wetFieldTex, ssrMaskHalf: 160, outerSeaMat, puddleAt, wetFieldAt, waterBulletImpact, isSheltered, roofZones, puddleShapes, rippleA, rippleB, setViewportH, waterDebug, lampRefPos, get facadeDebug() { return { ...facadeAudit, decalAutoFitted, decalLastText }; }, get quality() { return _quality; }, get waveTex() { return waveSim && waveSim.ready ? waveSim.cur.texture : null; }, get waterLocalRippleDebug() { return { ripples: bulletRippleState.map(b => ({ x: +b.x.toFixed(2), z: +b.z.toFixed(2), age: +b.age.toFixed(2), life: b.life, r: +b.r.toFixed(2), a: +b.a.toFixed(2) })), radiusMax: 1.8 }; }, setColliderDebug, warmWave, get colliderDebug() { return colliderDebugGroup; }, get waveRect() { return waveSim ? { cx: waveSim.cx, cz: waveSim.cz, half: waveSim.half, size: waveSim.size, byteMode: !!waveSim.byteMode } : null; }, queueWaveImpulse, get waveSimInfo() { return waveSim ? { size: waveSim.size, impulses: waveSim.impulses, frames: waveSim.frames, half: waveSim.half } : null; }, dispose };
}