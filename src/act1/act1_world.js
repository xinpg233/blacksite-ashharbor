// BUILD 68.3 · 第一幕（Act1）场景：复用旧港 PBR 贴图/湿地面语言，静态合批 + 共享材质 + 光源池，双防雨走廊，100m 双分支，远海白垩尖塔
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createLayout, ACT1_DIMS, MODULE_ROSTER, pointInRect } from './map_gen.js?v=68.3';
import { createMapRng } from './rng.js?v=68.3';

const V = '68.3';
const FOG_COLOR = 0x748893;

export async function buildAct1World(renderer, scene, opts = {}) {
  const layout = createLayout(opts.seed || '682026');
  const root = new THREE.Group(); root.name = 'ACT1_WORLD_ROOT'; scene.add(root);
  const resources = [];
  const reg = (kind, label, ref) => { if (ref) resources.push({ worldId: 'act1', kind, label, ref, status: 'live' }); return ref; };
  const colliders = [], mapRects = [], roofedBoxes = [], puddleZones = [], spawnPoints = [], lampDefs = [];
  const baseColliders = [], gates = {}, stations = [];
  const ACT1_SEED = String(layout.seed);
  const seedRng = salt => createMapRng(`${ACT1_SEED}:${salt}`);
  const maxAniso = Math.min(8, renderer.capabilities && renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

  // ---------- 0. 复用 BUILD 67.9 旧港 PBR 贴图（不再生成 43 张独立 Canvas 变体） ----------
  const tl = new THREE.TextureLoader();
  const loadTex = (name, kind, srgb) => new Promise(resolve => {
    tl.load(`./assets/tex/${name}_${kind}.webp?v=${V}`, t => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.name = `act1:${name}:${kind}`;
      reg('texture', t.name, t); resolve(t);
    }, undefined, () => resolve(null));
  });
  const TEX = {};
  const TEX_SETS = {
    road: ['road_damaged', 'nor'], conc: ['concrete_floor', 'nor'], wall: ['concrete_wall_008', 'nor'],
    plaster: ['damaged_plaster', 'nor'], corrugated: ['rusty_corrugated_iron', 'nor'], steel: ['steel_paint', 'nor'],
    rust: ['rusty_metal_04', 'nor'], wood: ['wood_planks_dirt', 'nor'], sand: ['sand_01', 'nor'],
    cblue: ['container_blue', 'nor'], cred: ['container_red', 'nor'], cgreen: ['container_green', null],
    cochre: ['container_ochre', 'nor'], cgrey: ['container_grey', 'nor'],
  };
  const sky = await new Promise(resolve => tl.load(`./assets/tex/sky_overcast.jpg?v=${V}`, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.name = 'act1:sky'; reg('texture', 'act1:sky', t); resolve(t);
  }, undefined, () => resolve(null)));
  await Promise.all(Object.entries(TEX_SETS).map(async ([k, [name, norKind]]) => {
    const [d, n] = await Promise.all([loadTex(name, 'diff', true), norKind ? loadTex(name, norKind, false) : Promise.resolve(null)]);
    TEX[k] = { d, n };
  }));

  // ---------- 1. 共享材质（低饱和冷灰/锈铁/暗橄榄，全部复用旧贴图） ----------
  const materialDefs = {
    road:        { tex: 'road', color: 0x8b979e, rough: 0.22, metal: 0.24, env: 1.38, tile: 3.6, nrm: 0.72 },
    conc:        { tex: 'conc', color: 0x818d92, rough: 0.34, metal: 0.14, env: 1.18, tile: 3.2, nrm: 0.55 },
    wall:        { tex: 'wall', color: 0x768288, rough: 0.72, metal: 0.06, env: 0.85, tile: 3.4, nrm: 0.5 },
    wallDark:    { tex: 'plaster', color: 0x586469, rough: 0.78, metal: 0.05, env: 0.8, tile: 3.0, nrm: 0.5 },
    corrugated:  { tex: 'corrugated', color: 0x768084, rough: 0.58, metal: 0.30, env: 0.95, tile: 2.4, nrm: 0.55 },
    containerBlue:   { tex: 'cblue', color: 0x83909a, rough: 0.58, metal: 0.24, env: 0.95, tile: 2.2, nrm: 0.5 },
    containerRed:    { tex: 'cred', color: 0x827774, rough: 0.62, metal: 0.22, env: 0.9, tile: 2.2, nrm: 0.5 },
    containerGreen:  { tex: 'cgreen', color: 0x747e74, rough: 0.64, metal: 0.20, env: 0.88, tile: 2.2, nrm: 0.4 },
    containerOchre:  { tex: 'cochre', color: 0x8a8272, rough: 0.66, metal: 0.18, env: 0.86, tile: 2.2, nrm: 0.5 },
    containerGrey:   { tex: 'cgrey', color: 0x7f8787, rough: 0.60, metal: 0.24, env: 0.9, tile: 2.2, nrm: 0.5 },
    steel:       { tex: 'steel', color: 0x859096, rough: 0.38, metal: 0.58, env: 1.12, tile: 2.4, nrm: 0.5 },
    steelDark:   { tex: 'rust', color: 0x475054, rough: 0.55, metal: 0.52, env: 0.82, tile: 2.0, nrm: 0.5 },
    wood:        { tex: 'wood', color: 0x6f6558, rough: 0.82, metal: 0.04, env: 0.7, tile: 1.8, nrm: 0.5 },
    chalk:       { tex: 'sand', color: 0xa8b1b5, rough: 0.88, metal: 0.02, env: 0.7, tile: 2.8, nrm: 0.45 },
    rock:        { tex: 'wall', color: 0x4f5c61, rough: 0.86, metal: 0.05, env: 0.65, tile: 2.4, nrm: 0.75 },
  };
  const M = {};
  M.contact = reg('material', 'act1:mat:contact', new THREE.MeshStandardMaterial({ name: 'act1:contact', color: 0x090c0e, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.45 }));
  for (const [key, d] of Object.entries(materialDefs)) {
    const tx = TEX[d.tex] || {};
    const m = new THREE.MeshStandardMaterial({
      name: `act1:${key}`, map: tx.d || null, normalMap: tx.n || null, color: d.color, roughness: d.rough, metalness: d.metal,
      envMapIntensity: +(d.env * 1.35).toFixed(2), normalScale: new THREE.Vector2(d.nrm || 0.5, d.nrm || 0.5),
    });
    m.userData.tile = d.tile || 3; M[key] = reg('material', `act1:mat:${key}`, m);
  }
  M.puddle = reg('material', 'act1:mat:puddle', new THREE.MeshStandardMaterial({ name: 'act1:puddle', color: 0x1a2b33, roughness: 0.035, metalness: 0.48, transparent: true, opacity: 0.58, depthWrite: false, envMapIntensity: 2.45, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  M.sea = reg('material', 'act1:mat:sea', new THREE.MeshStandardMaterial({ name: 'act1:sea', color: 0x1a3340, roughness: 0.16, metalness: 0.34, transparent: true, opacity: 0.97, envMapIntensity: 1.85 }));
  M.gateLocked = reg('material', 'act1:mat:gateLocked', new THREE.MeshStandardMaterial({ name: 'act1:gateLocked', map: TEX.steel.d, normalMap: TEX.steel.n, color: 0x4f3f40, roughness: 0.55, metalness: 0.48, emissive: 0x320b08, emissiveIntensity: 0.55 }));
  M.lampWarm = reg('material', 'act1:mat:lampWarm', new THREE.MeshStandardMaterial({ name: 'act1:lampWarm', color: 0xffd190, emissive: 0xffae4a, emissiveIntensity: 2.8, roughness: 0.32 }));
  M.lampCool = reg('material', 'act1:mat:lampCool', new THREE.MeshStandardMaterial({ name: 'act1:lampCool', color: 0xd5e8f2, emissive: 0xa7d6ee, emissiveIntensity: 2.2, roughness: 0.3 }));
  M.lampRed = reg('material', 'act1:mat:lampRed', new THREE.MeshStandardMaterial({ name: 'act1:lampRed', color: 0xff6048, emissive: 0xff2a18, emissiveIntensity: 2.4, roughness: 0.34 }));
  M.lampGreen = reg('material', 'act1:mat:lampGreen', new THREE.MeshStandardMaterial({ name: 'act1:lampGreen', color: 0x7df0aa, emissive: 0x2ad67a, emissiveIntensity: 1.9, roughness: 0.34 }));
  M.lampAmber = reg('material', 'act1:mat:lampAmber', new THREE.MeshStandardMaterial({ name: 'act1:lampAmber', color: 0xffc76a, emissive: 0xff9a2e, emissiveIntensity: 2.3, roughness: 0.34 }));
  M.lampCyan = reg('material', 'act1:mat:lampCyan', new THREE.MeshStandardMaterial({ name: 'act1:lampCyan', color: 0x8ce6ef, emissive: 0x4cc7da, emissiveIntensity: 1.9, roughness: 0.34 }));
  for (const k of ['beaconSupply', 'beaconArmory', 'beaconBench', 'beaconTerminal']) {
    const cc = { beaconSupply: [0x5fe093, 0x2fbf70], beaconArmory: [0xffcb7a, 0xe59a36], beaconBench: [0x8fdcf0, 0x3cabc8], beaconTerminal: [0xc7a8ff, 0x8e63df] }[k];
    M[k] = reg('material', `act1:mat:${k}`, new THREE.MeshStandardMaterial({ name: `act1:${k}`, color: cc[0], emissive: cc[1], emissiveIntensity: 1.9, roughness: 0.36 }));
  }
  M.chestGold = reg('material', 'act1:mat:chestGold', new THREE.MeshStandardMaterial({ name: 'act1:chestGold', color: 0xc6a45b, roughness: 0.3, metalness: 0.82, emissive: 0x4a3411, emissiveIntensity: 0.65, envMapIntensity: 2.0 }));
  M.chestGlow = reg('material', 'act1:mat:chestGlow', new THREE.MeshBasicMaterial({ name: 'act1:chestGlow', color: 0xffcf7d, transparent: true, opacity: 0.75 }));
  M.chalkFar = reg('material', 'act1:mat:chalkFar', new THREE.MeshStandardMaterial({ name: 'act1:chalkFar', color: 0xb4c0c6, roughness: 0.9, metalness: 0.02, emissive: 0x26333a, emissiveIntensity: 0.35, fog: true }));
  M.seaLantern = reg('material', 'act1:mat:seaLantern', new THREE.MeshBasicMaterial({ name: 'act1:seaLantern', color: 0xffcf88, fog: true }));
  M.finishRing = reg('material', 'act1:mat:finishRing', new THREE.MeshBasicMaterial({ name: 'act1:finishRing', color: 0xffb95e, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  M.beam = reg('material', 'act1:mat:faintBeam', new THREE.MeshBasicMaterial({ name: 'act1:faintBeam', color: 0xffd49a, transparent: true, opacity: 0.075, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: true }));

  // 唯一共享柔光晕贴图（64px），所有灯球/信标/灯塔共用；非 43 张材质变体
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.32, 'rgba(255,255,255,0.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.name = 'act1:sharedHalo'; return reg('texture', 'act1:sharedHalo', t);
  })();
  const haloMats = {};
  for (const [k, col, op] of [['warm', 0xffc27a, 0.38], ['cool', 0xb9dcf0, 0.32], ['cyan', 0x76d8e6, 0.32], ['red', 0xff5038, 0.4], ['gold', 0xffcf7a, 0.46], ['supply', 0x6ae39b, 0.34], ['armory', 0xffc06a, 0.34], ['bench', 0x7fd8ee, 0.34], ['terminal', 0xb596ff, 0.36]]) {
    haloMats[k] = reg('material', `act1:mat:halo:${k}`, new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }));
  }

  // ---------- 2. 静态合批工具：所有盒体按共享材质 merge 成单个 Mesh ----------
  const batches = new Map();
  const regGeo = (label, g) => { g.name = `act1:geo:${label}`; reg('geometry', `act1:geo:${label}`, g); return g; };
  function pushBox(key, w, h, d, x, y, z, ry = 0, tileOverride = null, jitter = true) {
    const g = new THREE.BoxGeometry(w, h, d);
    const tile = tileOverride || (M[key] && M[key].userData && M[key].userData.tile) || 3;
    const uv = g.attributes.uv; if (uv) {
      const du = [d / tile, d / tile, w / tile, w / tile, w / tile, w / tile];
      const dv = [h / tile, h / tile, d / tile, d / tile, h / tile, h / tile];
      const ox = jitter ? ((Math.abs(x * 0.173 + z * 0.317 + y * 0.11) + 0.37) % 1) : 0;
      const oy = jitter ? ((Math.abs(z * 0.211 - x * 0.137 + 0.19)) % 1) : 0;
      for (let i = 0; i < uv.count; i++) { const f = (i / 4) | 0; uv.setXY(i, uv.getX(i) * du[f] + ox, uv.getY(i) * dv[f] + oy); }
      uv.needsUpdate = true;
    }
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    let arr = batches.get(key); if (!arr) { arr = []; batches.set(key, arr); }
    arr.push(g);
  }
  const addCol = (x0, x1, z0, z1, y0, y1, tag = 'wall', kind = 'wall', map = true) => {
    const c = { type: 'box', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1, tag };
    colliders.push(c); if (map) mapRects.push({ kind, x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 }); return c;
  };
  const addCircleCol = (cx, cz, r, y0, y1, tag = 'prop', kind = 'prop', map = true) => {
    const c = { type: 'circle', cx, cz, r, y0, y1, x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r, tag };
    colliders.push(c); if (map) mapRects.push({ kind, x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 }); return c;
  };
  const colRot = (x, z, w, d, ry = 0) => (Math.abs(Math.sin(ry)) > 0.7 ? { w: d, d: w } : { w, d });
  // 带暗色接触底座的实体；baseTop=0.04，杜绝高饱和亮橙箱子与地面割裂
  function solidBox(key, w, h, d, x, yBottom, z, opts = {}) {
    const ry = opts.ry || 0; const baseH = opts.base === false ? 0 : 0.04;
    if (baseH > 0) pushBox('contact', w + 0.16, baseH, d + 0.16, x, yBottom + baseH / 2, z, ry, 3, false);
    const y0 = yBottom + baseH;
    pushBox(key, w, h, d, x, y0 + h / 2, z, ry, opts.tile || null, opts.jitter !== false);
    if (!opts.noCol) { const ab = colRot(x, z, w, d, ry); addCol(x - ab.w / 2, x + ab.w / 2, z - ab.d / 2, z + ab.d / 2, y0, y0 + h, opts.tag || key, opts.mapKind || (key.startsWith('container') ? 'cont' : 'prop'), opts.map !== false); }
  }
  function wallH(x0, x1, z, key = 'wall', h = 4.6, thick = 0.5, tag = 'wall', opts = {}) {
    const w = x1 - x0, cx = (x0 + x1) / 2, y0 = opts.y0 ?? 0.08;
    pushBox('contact', w + 0.08, 0.04, thick + 0.1, cx, 0.02, z, 0, 3, false);
    pushBox(key, w, h - y0, thick, cx, y0 + (h - y0) / 2, z, 0, opts.tile || null);
    if (opts.noCol !== true) addCol(x0, x1, z - thick / 2, z + thick / 2, y0, h, tag, opts.mapKind || 'wall', opts.map !== false);
  }
  function wallV(x, z0, z1, key = 'wall', h = 4.6, thick = 0.5, tag = 'wall', opts = {}) {
    const d = z1 - z0, cz = (z0 + z1) / 2, y0 = opts.y0 ?? 0.08;
    pushBox('contact', thick + 0.1, 0.04, d + 0.08, x, 0.02, cz, 0, 3, false);
    pushBox(key, thick, h - y0, d, x, y0 + (h - y0) / 2, cz, 0, opts.tile || null);
    if (opts.noCol !== true) addCol(x - thick / 2, x + thick / 2, z0, z1, y0, h, tag, opts.mapKind || 'wall', opts.map !== false);
  }
  function groundSlab(x0, x1, z0, z1, key = 'road', topY = 0) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = 0.3;
    pushBox(key, w, h, d, cx, topY - h / 2, cz, 0, null, false);
    mapRects.push({ kind: 'ground', x0, x1, z0, z1 });
  }
  function addPuddle(x, z, w, d, ry = 0) {
    const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); if (ry) g.rotateY(ry); g.translate(x, 0.038, z);
    let arr = batches.get('__puddle'); if (!arr) { arr = []; batches.set('__puddle', arr); } arr.push(g);
    puddleZones.push({ x, z, hw: w / 2, hd: d / 2, ry });
  }
  function roofBox(id, x0, x1, z0, z1) { roofedBoxes.push({ id, x0, x1, z0, z1 }); }
  function addHalo(x, y, z, kind = 'warm', scale = 2.0) {
    const sp = new THREE.Sprite(haloMats[kind] || haloMats.warm); sp.scale.setScalar(scale); sp.position.set(x, y, z); root.add(sp); return sp;
  }
  // 真实灯位：只登记为点光源池候选；不生成任何实体/半透明圆台光锥
  function addLamp(x, y, z, kind = 'warm', optsL = {}) {
    const cfg = { warm: [0xffc27a, 4.6, 17], cool: [0xc6e2f2, 4.0, 18], amber: [0xffb04e, 4.2, 15], red: [0xff4a32, 2.6, 10], cyan: [0x72d7e8, 3.4, 14] }[kind] || [0xffc27a, 4.0, 16];
    const matKey = kind === 'cool' ? 'lampCool' : kind === 'red' ? 'lampRed' : kind === 'cyan' ? 'lampCyan' : kind === 'amber' ? 'lampAmber' : 'lampWarm';
    pushBox('steelDark', 0.5, 0.06, 0.18, x, y + 0.18, z, 0, 2, false);
    pushBox(matKey, 0.34, 0.07, 0.12, x, y, z, 0, 1, false);
    addHalo(x, y, z, kind === 'cool' ? 'cool' : kind === 'cyan' ? 'cyan' : kind === 'red' ? 'red' : 'warm', optsL.halo || (kind === 'warm' ? 2.1 : 1.7));
    lampDefs.push({ x, y: y - 0.15, z, color: optsL.color ?? cfg[0], intensity: optsL.intensity ?? cfg[1], dist: optsL.dist ?? cfg[2] });
  }

  // ---------- 3. 天空 / 全局指数雾 / 海面 / 灯光基底 ----------
  if (sky) { scene.background = sky; scene.backgroundIntensity = 1.0; } else scene.background = new THREE.Color(0x6d8290);
  let envRT = null;
  try {
    if (sky) { const pm = new THREE.PMREMGenerator(renderer); envRT = pm.fromEquirectangular(sky); scene.environment = envRT.texture; scene.environmentIntensity = 1.36; reg('worldOwn', 'act1:envRT', { uuid: 'act1-env-rt', dispose() { try { envRT.dispose(); } catch (e) { } } }); pm.dispose(); }
  } catch (e) { console.warn('act1 env fail', e && e.message); }
  scene.fog = new THREE.FogExp2(FOG_COLOR, 0.00235);
  const hemi = new THREE.HemisphereLight(0xc4dbe8, 0x748892, 2.65); root.add(hemi);
  const ambient = new THREE.AmbientLight(0xb2c8d8, 1.12); root.add(ambient);
  const sun = new THREE.DirectionalLight(0xd8d2c4, 1.35); sun.position.set(-52, 70, -35); root.add(sun);
  const fill = new THREE.DirectionalLight(0x9dbcd6, 0.8); fill.position.set(42, 30, 80); root.add(fill);
  const rim = new THREE.DirectionalLight(0xb9cad4, 0.42); rim.position.set(20, 22, -80); root.add(rim);
  // 动态点光源池（默认 8，手机 5）：每帧只点亮离玩家最近的灯位，替代几十盏常驻实时光源
  const LIGHT_POOL_N = opts.isMobile ? 5 : 8;
  const lightPool = [];
  for (let i = 0; i < LIGHT_POOL_N; i++) { const pl = new THREE.PointLight(0xffc27a, 0, 16, 2); pl.name = `act1_pool_light_${i}`; pl.castShadow = false; root.add(pl); lightPool.push(pl); }

  // 海面
  const seaGeo = regGeo('sea', new THREE.PlaneGeometry(1700, 2000, 1, 1)); seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, M.sea); sea.position.set(0, -0.48, 620); sea.receiveShadow = false; root.add(sea);
  mapRects.push({ kind: 'water', x0: -60, x1: 60, z0: -10, z1: 600 });

  // ---------- 4. 远海白垩长明塔：距终点 380–450m 海平线孤礁，纤细渐收白垩尖塔剪影 ----------
  const PIER = ACT1_DIMS.pier;
  const LIGHTHOUSE = { x: 60, z: 925, height: 138 };
  LIGHTHOUSE.distanceFromFinish = +Math.hypot(LIGHTHOUSE.x - 0, LIGHTHOUSE.z - PIER.finishZ).toFixed(1);
  const lighthouse = new THREE.Group(); lighthouse.position.set(LIGHTHOUSE.x, -0.35, LIGHTHOUSE.z); lighthouse.name = 'ACT1_CHALK_LIGHTHOUSE'; root.add(lighthouse);
  {
    const addPart = (geo, mat, y, ry = 0) => { const m = new THREE.Mesh(regGeo('lh', geo), mat); m.position.y = y; m.rotation.y = ry; lighthouse.add(m); return m; };
    // 孤礁基座，底部半隐没在海面雾气中
    addPart(new THREE.CylinderGeometry(15, 22, 5.0, 10), M.rock, 1.2, 0.3);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const g = new THREE.ConeGeometry(3.0 + (i % 2) * 1.5, 5.5, 5); const m = addPart(g, M.rock, 2.0, a); m.position.x = Math.cos(a) * (12 + (i % 3) * 2.5); m.position.z = Math.sin(a) * (12 + (i % 3) * 2.5); m.rotation.z = 0.12; }
    // 窄基座 + 五段渐收纤细白垩塔身
    const tiers = [[5.8, 5.0, 16], [4.9, 4.15, 21], [4.05, 3.35, 23], [3.25, 2.55, 24], [2.45, 1.85, 22]];
    let yy = 3.4;
    for (const [rb, rt, h] of tiers) { addPart(new THREE.CylinderGeometry(rt, rb, h, 10), M.chalkFar, yy + h / 2); yy += h; }
    const baseRing = addPart(new THREE.CylinderGeometry(6.2, 6.2, 1.0, 10), M.chalkFar, 3.8); baseRing.scale.set(1, 1, 1);
    // 飞扶壁细肋
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const g = new THREE.BoxGeometry(0.5, 14, 0.9); const m = addPart(g, M.chalkFar, 9.2, -a); m.position.x = Math.cos(a) * 5.4; m.position.z = Math.sin(a) * 5.4; m.rotation.z = 0.18; }
    // 发光竖窗：窄而克制
    for (let lv = 0; lv < 3; lv++) { const rr = [4.2, 3.3, 2.55][lv], hy = 28 + lv * 17; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + lv * 0.5; const g = new THREE.BoxGeometry(0.28, 2.6, 0.12); const m = addPart(g, M.seaLantern, hy, -a); m.position.x = Math.cos(a) * rr; m.position.z = Math.sin(a) * rr; } }
    // 顶部小灯室 + 护栏圈 + 细避雷针尖
    addPart(new THREE.CylinderGeometry(2.1, 1.8, 0.9, 10), M.chalkFar, yy + 0.4); yy += 0.85;
    addPart(new THREE.CylinderGeometry(1.55, 1.55, 3.4, 8), M.chalkFar, yy + 1.7);
    addPart(new THREE.SphereGeometry(0.92, 10, 8), M.seaLantern, yy + 1.8);
    addPart(new THREE.ConeGeometry(1.8, 3.0, 8), M.chalkFar, yy + 4.9);
    addPart(new THREE.CylinderGeometry(0.10, 0.16, 14.0, 6), M.chalkFar, yy + 13.2);
    const lanternY = yy + 1.8;
    const lhHalo = addHalo(LIGHTHOUSE.x, lighthouse.position.y + lanternY, LIGHTHOUSE.z, 'gold', 9.0);
    const lhLight = new THREE.PointLight(0xffcf88, 2.4, 46, 2); lhLight.position.set(0, lanternY, 0); lighthouse.add(lhLight);
    // 极淡、细长的扫射光带（opacity 0.075，无大白三角/伞）
    const beamPivot = new THREE.Group(); beamPivot.position.set(0, lanternY, 0); beamPivot.userData.spin = true; lighthouse.add(beamPivot);
    const beamGeo = new THREE.ConeGeometry(1.25, 88, 6, 1, true); beamGeo.translate(0, -44, 0); beamGeo.rotateZ(Math.PI / 2);
    regGeo('lh_beam', beamGeo);
    const beamA = new THREE.Mesh(beamGeo, M.beam); beamPivot.add(beamA);
    const beamB = new THREE.Mesh(beamGeo, M.beam); beamB.rotation.y = Math.PI; beamPivot.add(beamB);
  }

  // ---------- 5. 闸门（落地双柱 + 滑轨 + 上梁槽位；开启时门板收进槽内，绝不悬空） ----------
  function gateMake(id, x0, x1, z0, z1, optsG = {}) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const vert = w < d, W = vert ? d : w, H = optsG.height || 4.0;
    // 静态框架并入合批
    for (const s of [-1, 1]) {
      const off = s * (W / 2 + 0.12);
      const px = vert ? cx : cx + off, pz = vert ? cz + off : cz;
      pushBox('contact', vert ? 0.72 : 0.66, 0.06, vert ? 0.66 : 0.72, px, 0.03, pz, 0, 3, false);
      pushBox('steelDark', vert ? 0.52 : 0.44, H + 0.98, vert ? 0.44 : 0.52, px, (H + 0.98) / 2, pz, 0);
      pushBox('steelDark', vert ? 0.62 : 0.54, 0.16, vert ? 0.54 : 0.62, px, H + 1.03, pz, 0);
      addCol(px - 0.28, px + 0.28, pz - 0.28, pz + 0.28, 0, H + 1.0, `gate_pillar_${id}`, 'wall', false);
    }
    // 上梁槽位 + 槽口
    if (vert) {
      pushBox('steelDark', 0.48, 0.48, W + 0.5, cx, H + 0.24, cz, 0);
      pushBox('steelDark', 0.62, 0.26, W + 0.8, cx, H + 0.74, cz, 0);
      pushBox('steelDark', 0.42, 0.28, W + 0.36, cx, H + 0.42, cz, 0, 2, false);
    } else {
      pushBox('steelDark', W + 0.5, 0.48, 0.48, cx, H + 0.24, cz, 0);
      pushBox('steelDark', W + 0.8, 0.26, 0.62, cx, H + 0.74, cz, 0);
      pushBox('steelDark', W + 0.36, 0.28, 0.42, cx, H + 0.42, cz, 0, 2, false);
    }
    const grp = new THREE.Group(); grp.name = `gate_${id}`; grp.position.set(cx, 0, cz); grp.rotation.y = vert ? Math.PI / 2 : 0; root.add(grp);
    const panelW = Math.max(1.0, W - 0.34), panelH = H - 0.16;
    const pg = regGeo(`gate_panel_${id}`, new THREE.BoxGeometry(panelW, panelH, 0.18));
    const panel = new THREE.Mesh(pg, M.steel); panel.name = `gate_panel_mesh_${id}`; panel.position.y = panelH / 2; grp.add(panel);
    const lg = regGeo('gate_lamp_geo', new THREE.BoxGeometry(0.34, 0.2, 0.22));
    const lamp = new THREE.Mesh(lg, M.lampAmber); lamp.name = `gate_lamp_mesh_${id}`; lamp.position.set(0, H + 0.9, 0.28); grp.add(lamp);
    // 与门同宽的碰撞体（世界坐标 XZ，竖直门沿 Z 展开）
    const col = vert ? addCol(cx - 0.32, cx + 0.32, z0, z1, 0, H, `gate_${id}`, 'wall', false) : addCol(x0, x1, cz - 0.32, cz + 0.32, 0, H, `gate_${id}`, 'wall', false);
    const g = { id, group: grp, panel, lamp, collider: col, x0, x1, z0, z1, cx, cz, vert, W, H, panelW, panelH, panelBaseY: panelH / 2, retract: H - 0.45 * panelH, open: false, locked: false, openT: 0, targetOpen: 0, yTop: H };
    gates[id] = g; applyGateVisual(g); return g;
  }
  function applyGateVisual(g) {
    const e = g.openT;
    g.panel.position.y = g.panelBaseY + e * g.retract;
    g.panel.scale.y = 1 - 0.9 * e;
    g.panel.material = g.locked ? M.gateLocked : M.steel;
    g.lamp.material = g.locked ? M.lampRed : (g.open ? M.lampGreen : M.lampAmber);
    g.debug = { panelBottom: +(g.panel.position.y - g.panelH * g.panel.scale.y / 2).toFixed(2), panelScaleY: +g.panel.scale.y.toFixed(3), openT: +e.toFixed(2), locked: g.locked };
  }
  function openGate(id) {
    const g = gates[id]; if (!g || g.locked || g.open) return false;
    g.open = true; g.targetOpen = 1;
    const i = colliders.indexOf(g.collider); if (i >= 0) colliders.splice(i, 1);
    applyGateVisual(g); return true;
  }
  function lockGate(id) {
    const g = gates[id]; if (!g) return false;
    g.locked = true; g.open = false; g.targetOpen = 0; g.openT = 0;
    if (colliders.indexOf(g.collider) < 0) colliders.push(g.collider);
    applyGateVisual(g); return true;
  }
  const isGateOpen = id => !!(gates[id] && gates[id].open);

  // ---------- 6. 走廊通用构建（1号开局 / 2号中途），每座内置 4 大整备功能站 ----------
  const STATION_DEFS = {
    supply: { label: '生命与备弹补给站', color: 'supply', beacon: 'beaconSupply' },
    armory: { label: '军械柜 · 换枪/解锁', color: 'armory', beacon: 'beaconArmory' },
    bench: { label: '改装工作台 · 强化武器', color: 'bench', beacon: 'beaconBench' },
    terminal: { label: '词条终端 / 无线电台 · 三选一', color: 'terminal', beacon: 'beaconTerminal' },
  };
  const STATION_ORDER = ['supply', 'armory', 'bench', 'terminal'];
  function addStation(corridorId, type, x, z) {
    const def = STATION_DEFS[type];
    // 靠墙操作台 + 背板 + 发光识别条（全部静态合批）
    pushBox('contact', 1.55, 0.04, 0.9, x, 0.02, z, 0, 3, false);
    pushBox('steelDark', 1.45, 0.86, 0.72, x, 0.47, z, 0);
    pushBox('wallDark', 1.45, 1.15, 0.16, x, 1.52, z - 0.22, 0);
    pushBox(def.beacon, 1.18, 0.09, 0.06, x, 1.35, z - 0.13, 0, 1, false);
    pushBox('steelDark', 0.36, 0.28, 0.26, x - 0.35, 1.0, z + 0.08, 0, 2, false); // 终端屏/台面器具
    addHalo(x, 1.65, z, def.color, 1.55);
    addCol(x - 0.78, x + 0.78, z - 0.46, z + 0.46, 0.04, 1.3, `station_${corridorId}_${type}`, 'prop', false);
    stations.push({ id: `${corridorId}_${type}`, corridorId, type, label: def.label, x, z, r: 2.35, used: false, visitId: `${corridorId}_${type}_visit_1` });
  }
  // BUILD 68.3：统一半开放临海防雨棚模板（2号同款），1号开局走廊与2号补给走廊共用
  // 模板要素：单层遮雨棚 + 钢柱/横梁 + 两侧防坠落护栏 + 暖黄吊灯 + 木面工作台/电台 + 储物箱 + 4 大整备站
  function buildCorridor(id, z0, z1, stationsAt, optsC = {}) {
    const mid = (z0 + z1) / 2, len = z1 - z0;
    groundSlab(-5.2, 5.2, z0, z1, 'conc', 0.0);
    // 两侧半开放护栏（低矮路缘 + 钢立柱 + 双横杆 + 护栏碰撞；上方敞开可看雨幕与海面）
    for (const sx of [-1, 1]) {
      const gx = sx * 5.06;
      // 路缘石（0.28m 高）
      pushBox('wall', 0.22, 0.28, len - 0.5, gx, 0.14, mid, 0, 2);
      // 防坠落护栏立柱 + 双横杆
      for (let z = z0 + 1.35; z < z1 - 0.5; z += 3.1) {
        pushBox('steelDark', 0.15, 1.12, 0.15, gx, 0.56, z, 0, 2);
        pushBox('contact', 0.24, 0.04, 0.24, gx, 0.02, z, 0, 3, false);
      }
      pushBox('steelDark', 0.1, 0.1, len - 0.9, gx, 1.08, mid, 0, 2);
      pushBox('steelDark', 0.08, 0.08, len - 0.9, gx, 0.64, mid, 0, 2);
      // 半开放护栏碰撞（高 1.32m：挡住玩家/敌人但上方开放，子弹可越过）
      addCol(gx - 0.18, gx + 0.18, z0 + 0.25, z1 - 0.25, 0, 1.32, `${id}_guardrail_${sx < 0 ? 'W' : 'E'}`, 'rail', false);
      // 遮雨棚钢柱 + 屋檐挡雨板（仅顶部 0.5m，保持半开放）
      for (let z = z0 + 2.3; z < z1 - 0.8; z += Math.max(6.0, len / 4)) pushBox('steelDark', 0.26, 4.22, 0.26, sx * 5.1, 2.11, z, 0, 2);
      pushBox('corrugated', 0.08, 0.5, len + 0.35, sx * 5.32, 4.06, mid, 0, 2.4);
    }
    // 单层波纹铁皮遮雨棚 + 横向钢梁（全部静态合批）
    pushBox('corrugated', 10.9, 0.22, len + 0.6, 0, 4.38, mid, 0, 2.4);
    for (let z = z0 + 1.7; z < z1; z += 5.5) pushBox('steelDark', 10.25, 0.18, 0.2, 0, 4.24, z, 0, 2);
    roofBox(id, -5.05, 5.05, z0 + 0.2, z1 - 0.2);
    // 暖黄吊灯（仍是池化 PointLight 候选，灯数不变）+ 柔和光晕
    for (let z = z0 + 4.2, n = 0; z < z1 - 1.5; z += Math.max(6.4, len / 5), n++) {
      addLamp(n % 2 === 0 ? -2.5 : 2.5, 3.74, z, 'warm', { intensity: 4.8, dist: 17, halo: 2.0 });
    }
    // 沿墙工作台模板：木台面 + 钢腿 + 台钳/无线电台 + 工具挂板
    const benchZ = optsC.benchZ ?? (z0 + 6.0);
    pushBox('wood', 2.38, 0.09, 0.78, -3.64, 1.06, benchZ, 0, 1.8);
    for (const [dx, dz] of [[-1.05, -0.28], [1.05, -0.28], [-1.05, 0.28], [1.05, 0.28]]) pushBox('steelDark', 0.12, 1.0, 0.12, -3.64 + dx, 0.52, benchZ + dz, 0, 2);
    pushBox('steelDark', 2.1, 0.07, 0.07, -3.64, 0.74, benchZ - 0.28, 0, 2);
    pushBox('wallDark', 0.12, 0.92, 2.3, -4.88, 2.2, benchZ, 0, 2);
    pushBox('steelDark', 0.32, 0.06, 2.25, -4.7, 1.76, benchZ, 0, 2);
    pushBox('steelDark', 0.5, 0.26, 0.34, -3.95, 1.23, benchZ + 0.08, 0, 1.5);
    pushBox('lampWarm', 0.08, 0.05, 0.05, -3.95, 1.38, benchZ + 0.22, 0, 1, false);
    pushBox('steelDark', 0.28, 0.18, 0.3, -2.95, 1.19, benchZ - 0.1, 0, 2);
    pushBox('contact', 2.5, 0.04, 0.9, -3.64, 0.02, benchZ, 0, 3, false);
    addCol(-4.86, -2.44, benchZ - 0.42, benchZ + 0.42, 0, 1.28, `${id}_workbench`, 'prop', false);
    // 储物箱/工具箱（东侧，暗色接触阴影底座）
    const crateZ = optsC.crateZ ?? (z0 + 5.2);
    pushBox('contact', 1.36, 0.04, 1.02, 3.84, 0.02, crateZ, 0, 3, false);
    pushBox('containerGrey', 1.2, 0.8, 0.86, 3.84, 0.44, crateZ, 0, 2);
    pushBox('wood', 0.9, 0.08, 0.62, 3.82, 0.88, crateZ + 0.02, 0, 1.8);
    pushBox('steelDark', 0.42, 0.19, 0.3, 3.9, 1.02, crateZ - 0.1, 0, 1.5);
    addCol(3.18, 4.5, crateZ - 0.48, crateZ + 0.48, 0, 1.1, `${id}_crate`, 'prop', false);
    // 4 大整备功能站（交替靠两侧，中轴步道保持净宽）
    stationsAt.forEach((s, i) => addStation(id, STATION_ORDER[i], s.x, s.z));
  }

  // ---------- 7. 南部：1号防雨检查走廊 + 检查站 ----------
  buildCorridor('corridor1', 0, 24, [
    { x: -3.95, z: 8.4 }, { x: 3.95, z: 12.4 }, { x: -3.95, z: 16.5 }, { x: 3.95, z: 20.4 },
  ], { benchZ: 6.1, crateZ: 5.6 });
  wallH(-5.4, 5.4, 0, 'wall', 4.45, 0.48, 'corridor1_south');
  // 检查站 52×40m（z24..64）
  groundSlab(-26, 26, 24, 64, 'road', 0);
  wallV(-26, 24, 64, 'wall', 4.8, 0.55, 'cp_west'); wallV(26, 24, 64, 'wall', 4.8, 0.55, 'cp_east');
  wallH(-26, -2.6, 24, 'wall', 4.6, 0.55, 'cp_south_L'); wallH(2.6, 26, 24, 'wall', 4.6, 0.55, 'cp_south_R');
  wallH(-26, -4.1, 64, 'wall', 4.8, 0.55, 'cp_north_L'); wallH(4.1, 26, 64, 'wall', 4.8, 0.55, 'cp_north_R');
  // 门廊雨棚 + 暖灯
  pushBox('corrugated', 13.0, 0.24, 11.0, 0, 4.15, 29.5, 0, 2.4);
  for (const sx of [-5.6, 5.6]) pushBox('steelDark', 0.34, 4.0, 0.34, sx, 2.05, 34.6, 0, 2);
  roofBox('checkpoint_canopy', -6.5, 6.5, 24.2, 35.0);
  addLamp(-3.2, 3.72, 27.5, 'warm', { intensity: 4.6, dist: 17 }); addLamp(3.2, 3.72, 27.5, 'warm', { intensity: 4.6, dist: 17 });
  // 地堡、沙袋、掩体、检查站岗亭
  solidBox('wallDark', 7.5, 3.0, 5.2, -17.5, 0, 39.2, { tag: 'cp_bunker', mapKind: 'bld' });
  pushBox('wall', 7.9, 0.26, 5.6, -17.5, 3.13, 39.2, 0);
  solidBox('wallDark', 5.2, 2.7, 5.2, 18.2, 0, 31.0, { tag: 'cp_guard', mapKind: 'bld' });
  for (const [x, z, w, d] of [[7.5, 38.5, 4.2, 1.0], [-7.4, 43.5, 5.0, 1.0], [12.5, 46.5, 4.0, 1.0], [-14.5, 50.5, 4.4, 1.0], [2.5, 52.2, 4.4, 1.0]]) solidBox('wall', w, 1.1, d, x, 0, z, { tag: 'cp_barrier', mapKind: 'wall' });
  for (const [x, z] of [[-19, 28], [19.5, 42], [-21, 58], [21, 57.5]]) { solidBox('steelDark', 2.6, 1.25, 1.25, x, 0, z, { tag: 'cp_gen', mapKind: 'prop' }); addLamp(x, 2.6, z, 'cool', { intensity: 2.6, dist: 12, halo: 1.2 }); }
  addPuddle(-8, 37, 8.5, 4.2, 0.2); addPuddle(10.5, 44, 7.2, 3.6, -0.3); addPuddle(-1, 56, 9.0, 4.0, 0.1); addPuddle(17, 36, 5.5, 3.0);
  gateMake('gate_checkpoint', -4.0, 4.0, 63.7, 64.2, { height: 4.1 });
  addLamp(-4.8, 4.05, 63.2, 'amber', { intensity: 3.2, dist: 12, halo: 1.3 }); addLamp(4.8, 4.05, 63.2, 'amber', { intensity: 3.2, dist: 12, halo: 1.3 });

  // ---------- 8. 随机模块 A/B/C/D：每个 58×80m（较 68.3 面积扩大 3 倍以上） ----------
  const MOD_COLORS = ['containerBlue', 'containerGrey', 'containerGreen', 'containerOchre', 'containerRed'];
  function container(cx, cz, ry, ci, y = 0, stack = 0, len = 6.1) {
    const mat = MOD_COLORS[ci % MOD_COLORS.length];
    const w = 2.55, h = 2.62, d = len;
    for (let s = 0; s <= stack; s++) solidBox(mat, w, h, d, cx, y + s * (h + 0.04), cz, { ry, tag: 'container', mapKind: 'cont', tile: 2.0 });
    // 低饱和暗色端角柱（避免亮橙砖块感）
    const ox = Math.sin(ry) * (d / 2 + 0.02), oz = Math.cos(ry) * (d / 2 + 0.02);
    pushBox('steelDark', 0.18, h * (stack + 1), 0.18, cx + ox, h * (stack + 1) / 2, cz + oz, ry, 2, false);
  }
  function crate(x, z, s = 1.1, ry = 0, y = 0) { solidBox('wood', s, s, s, x, y, z, { ry, tag: 'crate', mapKind: 'prop' }); }
  function barrier(x, z, w = 3.2, d = 0.7, ry = 0, h = 1.18) { solidBox('wall', w, h, d, x, 0, z, { ry, tag: 'barrier', mapKind: 'wall' }); }
  function shellModule(seg, gateId) {
    const s = seg.startZ, e = seg.endZ;
    groundSlab(-29, 29, s, e, 'road', 0);
    wallV(-29, s, e, 'wall', 6.4, 0.6, `mod${seg.id}_west`); wallV(29, s, e, 'wall', 6.4, 0.6, `mod${seg.id}_east`);
    wallH(-29, -4.6, s, 'wall', 6.4, 0.6, `mod${seg.id}_south_L`); wallH(4.6, 29, s, 'wall', 6.4, 0.6, `mod${seg.id}_south_R`);
    wallH(-29, -4.6, e, 'wall', 6.4, 0.6, `mod${seg.id}_north_L`); wallH(4.6, 29, e, 'wall', 6.4, 0.6, `mod${seg.id}_north_R`);
    gateMake(gateId, -4.5, 4.5, e - 0.55, e - 0.05, { height: 4.05 });
    addLamp(-4.8, 4.45, e - 0.8, 'amber', { intensity: 3.0, dist: 12, halo: 1.25 }); addLamp(4.8, 4.45, e - 0.8, 'amber', { intensity: 3.0, dist: 12, halo: 1.25 });
  }
  function buildModuleA(seg, gateId) {
    shellModule(seg, gateId); const s = seg.startZ, e = seg.endZ;
    // 集装箱迷宫纵深道：四道交错箱墙 + 纵深窄道
    const rows = [s + 14, s + 28, s + 42, s + 56, s + 68];
    rows.forEach((z, ri) => {
      const gapSide = ri % 2 === 0 ? 1 : -1;
      for (let x = -23; x <= 23; x += 6.4) {
        if (gapSide > 0 && x > 10) continue;
        if (gapSide < 0 && x < -10) continue;
        container(x, z + (ri % 2) * 2.2, Math.PI / 2, ri + Math.round(x), 0, (ri === 1 && x < -15) ? 1 : 0);
      }
    });
    for (const z of [s + 10, s + 35, s + 64]) for (const x of [-19, 19]) container(x, z, 0, Math.round(z + x), 0, 0, 4.4);
    // 中央斜向箱体与掩体
    container(-7, s + 52, 0.72, 2, 0, 0, 5.4); container(8, s + 22, -0.65, 4, 0, 0, 5.0);
    barrier(-3, s + 36, 4.4, 0.8, 0.2); barrier(4, s + 47, 4.0, 0.8, -0.2);
    crate(-12, s + 8, 1.5, 0.3); crate(14, s + 60, 1.5, -0.2); crate(15, s + 12, 1.2, 0.5);
    addPuddle(-14, s + 24, 8, 4, 0.3); addPuddle(12, s + 40, 9, 4.2, -0.2); addPuddle(-4, s + 61, 7, 3.6, 0.1);
    addLamp(-21, 5.2, s + 20, 'cool', { intensity: 3.4, dist: 18 }); addLamp(21, 5.2, s + 36, 'warm', { intensity: 3.8, dist: 18 }); addLamp(-20, 5.2, s + 58, 'warm', { intensity: 3.6, dist: 17 }); addLamp(20, 5.2, s + 72, 'cool', { intensity: 3.2, dist: 16 });
  }
  function buildModuleB(seg, gateId) {
    shellModule(seg, gateId); const s = seg.startZ, e = seg.endZ;
    // 积水干船坞巨坑：中央凹陷水槽 + 船体肋骨/龙骨 + 龙门吊 + 两侧船坞台阶
    const cx = 0, cz = s + 42, w = 24, d = 48;
    // 低矮池壁（不阻挡中央通行，只做高差视觉与掩体）
    for (const sx of [-1, 1]) { wallV(sx * 12.2, cz - d / 2, cz + d / 2, 'wallDark', 1.05, 0.55, 'drydock_wall', { mapKind: 'wall' }); }
    wallH(-12.2, -3.2, cz - d / 2, 'wallDark', 1.05, 0.55, 'drydock_south_L'); wallH(3.2, 12.2, cz - d / 2, 'wallDark', 1.05, 0.55, 'drydock_south_R');
    wallH(-12.2, -3.2, cz + d / 2, 'wallDark', 1.05, 0.55, 'drydock_north_L'); wallH(3.2, 12.2, cz + d / 2, 'wallDark', 1.05, 0.55, 'drydock_north_R');
    addPuddle(cx, cz, 22.5, 46.0, 0); // 巨大积水镜面
    for (let z = cz - 21; z <= cz + 21; z += 6.2) { wallH(-4.6, -4.0, z, 'steelDark', 2.9, 0.42, 'drydock_rib'); wallH(4.0, 4.6, z, 'steelDark', 2.9, 0.42, 'drydock_rib'); pushBox('steelDark', 8.4, 0.28, 0.32, 0, 2.5, z, 0); }
    // 龙门吊
    for (const sx of [-1, 1]) for (const zz of [s + 18, s + 64]) { solidBox('steelDark', 0.8, 9.0, 0.8, sx * 19, 0, zz, { tag: 'gantry_leg', mapKind: 'prop' }); }
    for (const zz of [s + 18, s + 64]) { pushBox('steelDark', 38.8, 0.7, 0.7, 0, 9.0, zz, 0); pushBox('containerOchre', 5.2, 1.1, 1.8, -9, 8.4, zz, 0); }
    // 两侧船体分段、泵机、箱桶
    solidBox('containerBlue', 4.2, 2.5, 12, -21.5, 0, s + 36, { ry: 0, tag: 'hull_block', mapKind: 'cont', tile: 2.2 });
    solidBox('containerRed', 4.2, 2.5, 10, 21.5, 0, s + 32, { ry: 0, tag: 'hull_block', mapKind: 'cont', tile: 2.2 });
    solidBox('containerGrey', 3.2, 2.3, 8, 21.5, 0, s + 56, { ry: 0.12, tag: 'hull_block', mapKind: 'cont', tile: 2.2 });
    solidBox('steelDark', 5.0, 1.6, 2.2, -19, 0, s + 10, { tag: 'pump', mapKind: 'prop' });
    solidBox('steelDark', 5.0, 1.6, 2.2, 19, 0, s + 68, { tag: 'pump', mapKind: 'prop' });
    barrier(-7, s + 65, 4.0, 0.8, 0); barrier(8, s + 18, 4.0, 0.8, 0); crate(18, s + 11, 1.5); crate(-18, s + 64, 1.5);
    addPuddle(17, s + 20, 10, 5, 0.4); addPuddle(-18, s + 52, 10, 5, -0.2); addPuddle(0, s + 8, 9, 4, 0.1);
    addLamp(-20, 5.0, s + 24, 'cool', { intensity: 3.8, dist: 20 }); addLamp(20, 5.0, s + 46, 'warm', { intensity: 3.8, dist: 19 }); addLamp(-18, 5.0, s + 70, 'warm', { intensity: 3.5, dist: 18 }); addLamp(0, 5.2, s + 40, 'cool', { intensity: 3.2, dist: 16 });
  }
  function buildModuleC(seg, gateId) {
    shellModule(seg, gateId); const s = seg.startZ, e = seg.endZ;
    // 废弃铁路编组站：四股纵深铁轨 + 交错停放车皮
    for (const x of [-18, -7, 7, 18]) {
      pushBox('steelDark', 0.16, 0.07, 72, x - 0.85, 0.05, s + 40, 0, 2.2, false); pushBox('steelDark', 0.16, 0.07, 72, x + 0.85, 0.05, s + 40, 0, 2.2, false);
      for (let z = s + 8; z < e - 6; z += 3.4) pushBox('wood', 2.3, 0.06, 0.2, x, 0.032, z, 0, 1.8, false);
    }
    const wagons = [[-18, s + 18, 0], [-18, s + 47, 0], [-7, s + 33, 0], [-7, s + 64, 0], [7, s + 22, 0], [7, s + 52, 0], [7, s + 70, 0], [18, s + 12, 0], [18, s + 41, 0]];
    wagons.forEach(([x, z], i) => {
      const key = ['containerRed', 'containerGreen', 'containerBlue', 'containerOchre'][i % 4];
      solidBox(key, 3.1, 2.9, 10.6, x, 0, z, { tag: 'wagon', mapKind: 'cont', tile: 2.2 });
      pushBox('steelDark', 3.3, 0.2, 10.8, x, 2.98, z, 0, 2);
    });
    // 信号杆 + 货堆 + 中央通道掩体
    for (const [x, z] of [[-25, s + 12], [-25, s + 58], [25, s + 25], [25, s + 66], [0, s + 45]]) { solidBox('steelDark', 0.24, 4.8, 0.24, x, 0, z, { tag: 'signal', mapKind: 'prop' }); pushBox('lampAmber', 0.34, 0.34, 0.2, x, 4.75, z, 0, 1, false); addHalo(x, 4.75, z, 'warm', 1.1); }
    for (const [x, z] of [[-13, s + 12], [12, s + 9], [-12, s + 54], [12, s + 62], [0, s + 22], [0, s + 68]]) { crate(x, z, 1.5, 0.2); crate(x + 1.4, z + 0.5, 1.1, -0.2); }
    barrier(-2, s + 37, 4.6, 0.8, 0.15); barrier(3, s + 58, 4.2, 0.8, -0.15); barrier(-14, s + 38, 4.0, 0.8, 1.2); barrier(14, s + 30, 4.0, 0.8, 1.2);
    addPuddle(0, s + 28, 10, 5, 0.1); addPuddle(-13, s + 58, 8, 4, 0.2); addPuddle(14, s + 48, 8, 4.5, -0.2);
    addLamp(-24, 5.2, s + 26, 'warm', { intensity: 3.8, dist: 18 }); addLamp(24, 5.2, s + 38, 'cool', { intensity: 3.4, dist: 18 }); addLamp(-23, 5.2, s + 66, 'warm', { intensity: 3.7, dist: 18 }); addLamp(24, 5.2, s + 70, 'warm', { intensity: 3.4, dist: 17 });
  }
  function buildModuleD(seg, gateId) {
    shellModule(seg, gateId); const s = seg.startZ, e = seg.endZ;
    // 白垩潮蚀断崖区：错落白垩岩墙/石柱形成曲折峡道
    const crags = [
      [-22, s + 14, 10, 7.5, 5.2, 10], [16, s + 12, 9, 8, 5.8, 14], [-8, s + 26, 12, 6.2, 4.6, 4], [22, s + 34, 8, 7.5, 5.4, 8],
      [-22, s + 45, 9, 8.2, 5.6, 12], [5, s + 46, 9, 5.2, 4.2, 6], [-4, s + 61, 13, 6.5, 4.8, 0], [20, s + 64, 10, 8.4, 6.0, 10], [-23, s + 71, 9, 6.2, 4.6, 4],
    ];
    crags.forEach(([x, z, w, d, h, rot], i) => {
      const ry = rot * 0.03;
      solidBox('chalk', w, h, d, x, 0, z, { ry, tag: 'chalk_crag', mapKind: 'ruin', tile: 2.6 });
      solidBox('chalk', w * 0.56, h * 0.6, d * 0.62, x + (i % 2 ? 2.4 : -1.8), h, z + 1.0, { ry: ry + 0.1, tag: 'chalk_crag_top', mapKind: 'ruin', tile: 2.5 });
    });
    // 低矮断崖/石墩掩体 + 浸水洼
    for (const [x, z, w, d] of [[-10, s + 12, 5, 2.4], [9, s + 23, 4, 2.8], [-1, s + 36, 5.4, 2.2], [14, s + 52, 4.6, 2.8], [-15, s + 59, 4.8, 2.2], [6, s + 70, 5.2, 2.4]]) solidBox('chalk', w, 1.25, d, x, 0, z, { ry: 0.2, tag: 'chalk_ridge', mapKind: 'ruin', tile: 2.4 });
    addPuddle(-12, s + 34, 12, 5.5, 0.2); addPuddle(10, s + 42, 12, 5.0, -0.25); addPuddle(0, s + 64, 11, 4.6, 0.1);
    addLamp(-21, 5.2, s + 30, 'cool', { intensity: 3.6, dist: 19 }); addLamp(21, 5.2, s + 42, 'cool', { intensity: 3.6, dist: 19 }); addLamp(0, 5.4, s + 58, 'cyan', { intensity: 3.2, dist: 17 }); addLamp(-20, 5.2, s + 68, 'warm', { intensity: 3.2, dist: 17 });
  }
  const builders = { A: buildModuleA, B: buildModuleB, C: buildModuleC, D: buildModuleD };
  const seg1 = layout.segments.find(g => g.id === 'mod1'), seg2 = layout.segments.find(g => g.id === 'mod2');

  // ---------- 9. TIDE·03 号仓：南双门 → 仓内 2 波 → 清场 awaiting chest → 开箱 → 东门/北闸 ----------
  function buildTideArea() {
    const z0 = 224, z1 = 274, ws = 238, we = 264;
    groundSlab(-22, 22, z0, z1, 'conc', 0);
    wallV(-22, z0, z1, 'wall', 4.8, 0.55, 'tide_yard_west'); wallV(22, z0, z1, 'wall', 4.8, 0.55, 'tide_yard_east');
    wallH(-22, -4.0, z1, 'wall', 4.8, 0.55, 'tide_yard_north_L'); wallH(4.0, 22, z1, 'wall', 4.8, 0.55, 'tide_yard_north_R');
    gateMake('gate_tide', -4.0, 4.0, z1 - 0.45, z1 + 0.05, { height: 4.15 });
    addLamp(-4.8, 4.2, z1 - 0.7, 'amber', { intensity: 3.3, dist: 12, halo: 1.3 }); addLamp(4.8, 4.2, z1 - 0.7, 'amber', { intensity: 3.3, dist: 12, halo: 1.3 });
    // 仓库本体 24×26m 原尺寸保留（x±12, z238..264）
    groundSlab(-12.2, 12.2, ws, we, 'conc', 0.012);
    // 西墙、南墙（双门）、北墙（中间门洞）、东墙（出口门洞）
    wallV(-12, ws, we, 'corrugated', 8.2, 0.55, 'tide_west_wall');
    wallV(12, ws, 247.2, 'corrugated', 8.2, 0.55, 'tide_east_S'); wallV(12, 253.8, we, 'corrugated', 8.2, 0.55, 'tide_east_N');
    wallH(-12, -4.2, ws, 'corrugated', 8.2, 0.55, 'tide_south_L'); wallH(-0.7, 0.7, ws, 'corrugated', 8.2, 0.55, 'tide_south_mid'); wallH(4.2, 12, ws, 'corrugated', 8.2, 0.55, 'tide_south_R');
    wallH(-12, -2.6, we, 'corrugated', 8.2, 0.55, 'tide_north_L'); wallH(2.6, 12, we, 'corrugated', 8.2, 0.55, 'tide_north_R');
    // 屋顶 + 梁架
    pushBox('corrugated', 24.8, 0.3, 26.8, 0, 8.35, (ws + we) / 2, 0, 2.4);
    for (let z = ws + 3; z < we; z += 6.4) pushBox('steelDark', 24.2, 0.24, 0.26, 0, 8.05, z, 0, 2);
    roofBox('tide03_warehouse', -11.9, 11.9, ws + 0.2, we - 0.2);
    gateMake('gate_tide_entry_L', -4.2, -0.7, ws - 0.45, ws + 0.05, { height: 4.0 });
    gateMake('gate_tide_entry_R', 0.7, 4.2, ws - 0.45, ws + 0.05, { height: 4.0 });
    gateMake('gate_tide_exit', 11.72, 12.28, 247.2, 253.8, { height: 4.0 });
    // 室内强暖照明 + 冷补光（池化灯位）
    addLamp(-5.5, 6.9, ws + 7.0, 'warm', { intensity: 5.8, dist: 22, halo: 2.1 }); addLamp(5.5, 6.9, ws + 7.0, 'warm', { intensity: 5.8, dist: 22, halo: 2.1 });
    addLamp(0, 6.9, ws + 15.0, 'warm', { intensity: 5.2, dist: 20, halo: 2.0 }); addLamp(-7.5, 6.6, ws + 21.5, 'cool', { intensity: 4.2, dist: 18, halo: 1.8 });
    addLamp(7.6, 6.4, ws + 21.0, 'warm', { intensity: 4.8, dist: 17, halo: 1.8 });
    // 货架（沿西墙/北墙）、木箱、油桶、叉车占位
    for (const z of [ws + 5, ws + 11.5, ws + 18.0]) {
      pushBox('steelDark', 0.7, 3.2, 4.6, -10.7, 1.6, z, 0, 2);
      for (const y of [0.55, 1.55, 2.55]) pushBox('steel', 0.9, 0.12, 4.5, -10.65, y, z, 0, 2, false);
      solidBox('wood', 0.85, 0.9, 1.2, -10.5, 0.6, z - 1.5, { tag: 'shelf_crate', mapKind: 'prop', base: false });
      solidBox('containerGrey', 0.85, 0.8, 1.1, -10.5, 1.62, z + 1.1, { tag: 'shelf_box', mapKind: 'prop', base: false });
      addCol(-11.2, -10.0, z - 2.3, z + 2.3, 0.08, 3.2, 'shelf', 'prop', false);
    }
    for (const [x, z] of [[-6.8, ws + 4.5], [-5.5, ws + 4.5], [-6.2, ws + 5.7], [6.6, ws + 5.0], [7.8, ws + 8.5], [-7.4, ws + 18.6], [5.8, ws + 18.4]]) { crate(x, z, 1.15, (x + z) * 0.1); }
    for (const [x, z] of [[-1.8, ws + 9.8], [-0.7, ws + 9.8], [1.2, ws + 16.5], [2.3, ws + 16.5], [8.6, ws + 15.0], [9.4, ws + 16.0]]) { solidBox('steelDark', 0.62, 1.05, 0.62, x, 0, z, { tag: 'oil_drum', mapKind: 'prop' }); pushBox('lampAmber', 0.64, 0.06, 0.64, x, 1.08, z, 0, 1, false); }
    // 叉车占位（北侧偏西）
    solidBox('containerOchre', 1.6, 1.1, 2.6, -6.8, 0, ws + 22.5, { tag: 'forklift_body', mapKind: 'prop', tile: 2 });
    solidBox('steelDark', 1.5, 2.2, 0.2, -6.8, 0, ws + 21.1, { tag: 'forklift_mast', mapKind: 'prop', base: false });
    pushBox('steelDark', 1.6, 0.12, 1.2, -6.8, 2.15, ws + 22.2, 0);
    addPuddle(-4.5, ws + 13.5, 6.5, 3.2, 0.2); addPuddle(4.8, ws + 20.0, 5.5, 2.8, -0.1);
    // 潮汐宝藏箱（东侧暖光下）
    const cx = 8.4, cz = ws + 22.6;
    pushBox('contact', 2.25, 0.04, 1.45, cx, 0.02, cz, 0, 3, false);
    pushBox('steelDark', 1.9, 0.5, 1.1, cx, 0.33, cz, 0);
    pushBox('chestGold', 1.76, 0.12, 0.94, cx, 0.64, cz, 0, 1, false);
    addCol(cx - 1.05, cx + 1.05, cz - 0.65, cz + 0.65, 0.04, 1.2, 'tide_chest', 'prop', false);
    const lidGeo = regGeo('chest_lid', new THREE.BoxGeometry(1.86, 0.24, 1.06));
    const lidMat = reg('material', 'act1:mat:chestLid', new THREE.MeshStandardMaterial({ name: 'act1:chestLid', map: TEX.wood.d, normalMap: TEX.wood.n, color: 0x5a4a3a, roughness: 0.58, metalness: 0.32, emissive: 0x2a1d0e, emissiveIntensity: 0.3 }));
    const lidPivot = new THREE.Group(); lidPivot.position.set(cx, 0.82, cz - 0.53); root.add(lidPivot);
    const lid = new THREE.Mesh(lidGeo, lidMat); lid.position.set(0, 0.12, 0.53); lidPivot.add(lid);
    pushBox('chestGold', 1.92, 0.06, 0.16, cx, 0.78, cz + 0.36, 0, 1, false);
    const glowGeo = regGeo('chest_inner_glow', new THREE.BoxGeometry(1.5, 0.1, 0.78));
    const innerGlow = new THREE.Mesh(glowGeo, M.chestGlow); innerGlow.position.set(cx, 0.72, cz); innerGlow.visible = false; root.add(innerGlow);
    const chestHalo = addHalo(cx, 1.45, cz, 'gold', 2.2);
    lampDefs.push({ x: cx, y: 1.7, z: cz, color: 0xffc06a, intensity: 5.2, dist: 14 });
    // 场院道具
    for (const [x, z] of [[-17, 230], [17, 232], [-16, 267], [16, 267]]) { solidBox('containerGrey', 4.4, 2.4, 6.2, x, 0, z, { tag: 'yard_cont', mapKind: 'cont', tile: 2.2 }); }
    for (const [x, z] of [[-10, 232], [10, 270], [-14, 258]]) crate(x, z, 1.4, 0.2);
    for (const [x, z] of [[-15, 241], [-15, 243], [15, 241], [15, 243]]) solidBox('steelDark', 0.66, 1.1, 0.66, x, 0, z, { tag: 'yard_drum', mapKind: 'prop' });
    addPuddle(-9, 231, 7.5, 4.2, 0.2); addPuddle(12, 267, 8.0, 3.8, -0.1);
    addLamp(-18, 4.6, 242, 'cool', { intensity: 3.4, dist: 17 }); addLamp(18, 4.6, 254, 'warm', { intensity: 3.6, dist: 17 });
    return { x: cx, z: cz };
  }
  const chestState = { x: 0, z: 0, opened: false, openT: 0 };
  buildTideArea(); // 坐标在内部确定后同步
  // 由于 buildTideArea 内 chest cx/cz 是已知常量：x=8.4, z=260.6
  chestState.x = 8.4; chestState.z = 238 + 22.6;
  const chestRefs = { lidPivot: null, innerGlow: null, halo: null, openT: 0 };
  // 重新找动态对象引用：在 buildTideArea 中创建后挂到 root，按 name 查找
  root.traverse(o => { if (o.geometry && o.geometry.name === 'act1:geo:chest_lid') chestRefs.lidPivot = o.parent; });
  root.traverse(o => { if (o.geometry && o.geometry.name === 'act1:geo:chest_inner_glow') chestRefs.innerGlow = o; });
  chestRefs.halo = root.children.find(o => o.isSprite && Math.abs(o.position.x - chestState.x) < 0.01 && Math.abs(o.position.z - chestState.z) < 0.01) || null;

  // ---------- 10. 2号防雨补给走廊（46m，z274..320） ----------
  buildCorridor('corridor2', 274, 320, [
    { x: -3.95, z: 281.0 }, { x: 3.95, z: 288.2 }, { x: -3.95, z: 296.0 }, { x: 3.95, z: 303.2 },
  ], { benchZ: 291.0, crateZ: 277.8 });

  // ---------- 11. 双分支 100m：左 狂潮长廊（宽 33m） / 右 悬崖栈道 + 对面狙击高台 ----------
  // 入口/出口立面统一在 z=320 / z=420 留门洞
  wallH(-34, -4.6, 320, 'wall', 5.6, 0.55, 'branch_south_L'); wallH(-0.8, 0.8, 320, 'wall', 5.6, 0.55, 'branch_south_mid'); wallH(4.6, 19.2, 320, 'wall', 5.6, 0.55, 'branch_south_R');
  wallH(-34, -4.6, 420, 'wall', 5.6, 0.55, 'branch_north_L'); wallH(-0.8, 0.8, 420, 'wall', 5.6, 0.55, 'branch_north_mid'); wallH(4.6, 19.2, 420, 'wall', 5.6, 0.55, 'branch_north_R');
  // 中央分隔厚墙（x -0.8..0.8）
  wallV(0, 320, 420, 'wall', 5.6, 1.6, 'branch_divider');
  gateMake('gate_branch_entry_left', -4.6, -0.8, 319.75, 320.25, { height: 3.9 });
  gateMake('gate_branch_entry_right', 0.8, 4.6, 319.75, 320.25, { height: 3.9 });
  gateMake('gate_branch_exit_left', -4.6, -0.8, 419.75, 420.25, { height: 3.9 });
  gateMake('gate_branch_exit_right', 0.8, 4.6, 419.75, 420.25, { height: 3.9 });

  // 左：狂潮长廊（宽 33.2m × 长 100m，带顶棚的工业长厅，密集掩体）
  groundSlab(-34, -0.8, 320, 420, 'road', 0);
  wallV(-34, 320, 420, 'wall', 5.6, 0.55, 'rush_west_wall');
  pushBox('corrugated', 33.2, 0.26, 100.5, -17.4, 6.05, 370, 0, 2.6);
  for (let z = 324; z < 420; z += 8.0) pushBox('steelDark', 32.6, 0.26, 0.28, -17.4, 5.85, z, 0, 2);
  roofBox('branch_left_roof', -33.8, -1.0, 320.4, 419.6);
  for (let i = 0; i < 9; i++) { const z = 327 + i * 10.4; addLamp(i % 2 ? -26 : -23, 4.85, z, i % 3 === 0 ? 'amber' : 'warm', { intensity: 4.5, dist: 19, halo: 1.9 }); addLamp(i % 2 ? -9 : -13, 4.85, z + 4.8, 'warm', { intensity: 4.2, dist: 18, halo: 1.8 }); }
  // 交错密集掩体（混凝土隔离墩 + 集装箱 + 木箱）
  for (let i = 0; i < 9; i++) {
    const z = 332 + i * 9.2;
    const cx = -17.4 + (i % 2 ? 6.6 : -6.6);
    barrier(cx, z, 7.6, 0.85, 0, 1.22); barrier(cx + (i % 2 ? -9.5 : 9.5), z + 3.4, 5.4, 0.85, 0, 1.22);
    if (i % 3 === 1) container(-29.5, z + 1.2, 0, i, 0, 0, 7.2); if (i % 3 === 2) container(-5.0, z - 2.0, 0, i + 2, 0, 0, 7.2);
    if (i % 2 === 0) { crate(cx - 4.2, z + 4.6, 1.5, 0.2); crate(cx + 3.8, z - 1.8, 1.35, -0.15); }
  }
  container(-26, 409, 0.1, 1, 0, 0, 7.0); container(-9, 411, -0.15, 4, 0, 0, 6.6);
  addPuddle(-18, 350, 13, 5.2, 0.15); addPuddle(-25, 381, 10, 4.6, -0.2); addPuddle(-11, 403, 11, 4.8, 0.1);

  // 右：悬崖栈道（防坠落护栏 + 半墙对狙掩体 + 对面孤崖狙击台 + 狙击弹药补给点）
  groundSlab(0.8, 19.2, 320, 338, 'conc', 0);
  groundSlab(4.0, 19.2, 338, 420, 'conc', 0);
  groundSlab(24, 34, 332, 408, 'rock', 0.02); // 对面高台（视觉微抬，避免与下层共面闪烁）
  wallH(0.8, 4.0, 338, 'rock', 2.2, 0.55, 'cliff_entry_wall');
  // 防坠落护栏：沿栈道西侧崖壁边界 x=4 与东侧海崖边界 x=19.2，留挡墙碰撞
  for (const [x, z0, z1, tag] of [[4.0, 338, 420, 'rail_west'], [19.2, 320, 420, 'rail_east']]) {
    for (let z = z0 + 2; z <= z1 - 1; z += 3.2) pushBox('steelDark', 0.16, 1.25, 0.16, x, 0.625, z, 0, 2);
    pushBox('steelDark', 0.1, 0.12, z1 - z0, x, 1.2, (z0 + z1) / 2, 0, 2);
    pushBox('steelDark', 0.08, 0.08, z1 - z0, x, 0.7, (z0 + z1) / 2, 0, 2);
    addCol(x - 0.2, x + 0.2, z0, z1, 0, 1.35, tag, 'rail', false);
  }
  // 栈道面木板带 + 半墙掩体（交错留中门对狙射界）
  for (let z = 342; z < 419; z += 4.2) pushBox('wood', 14.8, 0.04, 2.2, 11.6, 0.028, z, 0, 1.8, false);
  const halfWalls = [[4.4, 12.0, 350], [11.2, 18.8, 366], [4.4, 12.0, 382], [11.2, 18.8, 398], [4.4, 12.0, 412]];
  for (const [x0, x1, z] of halfWalls) { wallH(x0, x1, z, 'wall', 1.24, 0.42, 'sniper_halfwall'); pushBox('contact', x1 - x0 + 0.1, 0.03, 0.54, (x0 + x1) / 2, 0.02, z, 0, 3, false); }
  crate(6.0, 344, 1.2, 0.1); barrier(16.5, 358, 3.0, 0.7, 1.57); barrier(8.0, 374, 3.2, 0.7, 1.57); crate(16.4, 390, 1.3, -0.2); barrier(9.0, 406, 3.0, 0.7, 1.57);
  addPuddle(11.5, 356, 6.5, 3.2, 0.05); addPuddle(13.2, 388, 7.0, 3.4, -0.05);
  // 对面孤崖岩壁（前方海水缺口 x19.2..24）+ 低矮护墙 + 岩棚
  for (let z = 332; z < 408; z += 4.2) { solidBox('rock', 5.4, 2.8, 4.4, 21.6, -2.4, z, { ry: 0.04, tag: 'cliff_face', mapKind: 'ruin', base: false }); }
  wallH(24.0, 34.0, 332, 'rock', 1.5, 0.5, 'shelf_south_wall', { mapKind: 'ruin' }); wallH(24.0, 34.0, 408, 'rock', 1.5, 0.5, 'shelf_north_wall', { mapKind: 'ruin' });
  wallV(34.0, 332, 408, 'rock', 1.5, 0.5, 'shelf_east_wall', { mapKind: 'ruin' });
  wallH(24.0, 34.0, 370, 'wall', 1.05, 0.44, 'sniper_shelf_cover'); // 对面高台半墙掩体
  const shelfWalls = [[24.0, 332, 370], [24.0, 374, 408]];
  for (const [x, z0, z1] of shelfWalls) { wallV(x, z0, z1, 'wall', 1.05, 0.44, 'sniper_shelf_front'); }
  for (const [x, z] of [[27.2, 344], [27.8, 364], [27.0, 382], [27.6, 399]]) { solidBox('steelDark', 0.3, 3.2, 0.3, x + 3.5, 0, z, { tag: 'shelf_light', mapKind: 'prop' }); addLamp(x + 3.5, 3.3, z, 'cool', { intensity: 3.2, dist: 14, halo: 1.4 }); }
  // 狙击弹药补给点（栈道中段，一次性交互）
  solidBox('containerGrey', 1.4, 0.75, 0.9, 7.2, 0, 364.5, { tag: 'sniper_ammo_box', mapKind: 'prop' });
  pushBox('lampCool', 1.2, 0.06, 0.06, 7.2, 0.84, 364.0, 0, 1, false); addHalo(7.2, 1.15, 364.5, 'cool', 1.7);
  addLamp(11.2, 3.9, 328, 'warm', { intensity: 3.8, dist: 16, halo: 1.7 }); addLamp(11.2, 3.9, 380, 'cool', { intensity: 3.4, dist: 16, halo: 1.5 }); addLamp(11.2, 3.9, 412, 'warm', { intensity: 3.6, dist: 15, halo: 1.6 });
  // 高台背景峭壁
  for (const z of [336, 356, 376, 396]) solidBox('chalk', 4.5, 7.5, 10, 37.5, 0, z, { ry: 0.05, tag: 'back_cliff', mapKind: 'ruin', base: false });

  // ---------- 12. 汇合口精英竞技场 + 北部码头（96×88m） ----------
  groundSlab(-32, 32, 420, 452, 'conc', 0);
  wallV(-32, 420, 452, 'wall', 5.2, 0.55, 'merge_west'); wallV(32, 420, 452, 'wall', 5.2, 0.55, 'merge_east');
  wallH(-32, -4.5, 452, 'wall', 5.2, 0.55, 'merge_north_L'); wallH(4.5, 32, 452, 'wall', 5.2, 0.55, 'merge_north_R');
  gateMake('gate_pier', -4.5, 4.5, 451.72, 452.28, { height: 4.15 });
  addLamp(-5.2, 4.25, 451.3, 'amber', { intensity: 3.4, dist: 12, halo: 1.3 }); addLamp(5.2, 4.25, 451.3, 'amber', { intensity: 3.4, dist: 12, halo: 1.3 });
  for (const [x, z, w, d] of [[-22, 430, 5.0, 1.0], [22, 430, 5.0, 1.0], [-24, 444, 4.2, 1.0], [24, 444, 4.2, 1.0], [-12, 424, 4.0, 1.0], [12, 424, 4.0, 1.0]]) solidBox('wall', w, 1.15, d, x, 0, z, { tag: 'merge_cover', mapKind: 'wall' });
  for (const [x, z] of [[-27, 438], [27, 438], [-17, 449], [17, 449]]) addLamp(x, 4.35, z, 'cool', { intensity: 3.5, dist: 17 });
  addPuddle(-18, 434, 9, 4.4, 0.15); addPuddle(19, 441, 9, 4.2, -0.2); addPuddle(0, 428, 8, 3.6, 0.05);

  // 码头：矩形前甲板 40m + 半圆 R=48m 广场（总 96×88m，z452..540）
  groundSlab(-48, 48, 452, 492, 'conc', 0);
  const pierDiscGeo = regGeo('pier_semicircle', new THREE.CircleGeometry(48, 40, Math.PI, Math.PI)); pierDiscGeo.rotateX(-Math.PI / 2);
  const pierDisc = new THREE.Mesh(pierDiscGeo, M.conc); pierDisc.position.set(0, 0.002, 492); root.add(pierDisc);
  mapRects.push({ kind: 'ground', x0: -48, x1: 48, z0: 452, z1: 540 });
  // 外圈护栏/防波堤（半圆 16 段 + 前甲板两侧）
  for (let i = 0; i < 16; i++) {
    const a0 = i / 16 * Math.PI, a1 = (i + 1) / 16 * Math.PI, am = (a0 + a1) / 2;
    const px = Math.sin(am) * 47.4, pz = 492 + Math.cos(am) * 47.4; // theta 0..PI -> x=sin? 这里用 x=cos, z=sin 更正
    const ax = Math.cos(a0) * 47.4, az = 492 + Math.sin(a0) * 47.4, bx = Math.cos(a1) * 47.4, bz = 492 + Math.sin(a1) * 47.4;
    const cx = (ax + bx) / 2, cz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    pushBox('steelDark', 0.24, 1.15, len + 0.4, cx, 0.58, cz, ang, 2);
    const tx = -(bz - az), tz = (bx - ax); // 垂直于段方向，指向内侧（向心）
    const nl = Math.hypot(tx, tz) || 1; const nx = -Math.cos(am), nz = -Math.sin(am); // 向内法线
    const hx = Math.abs(Math.cos(ang)) * 0.22 + Math.abs(Math.sin(ang)) * 0.22;
    addCol(cx - Math.abs(Math.sin(ang)) * len / 2 - 0.25, cx + Math.abs(Math.sin(ang)) * len / 2 + 0.25, cz - Math.abs(Math.cos(ang)) * len / 2 - 0.25, cz + Math.abs(Math.cos(ang)) * len / 2 + 0.25, 0, 1.3, `pier_rail_${i}`, 'rail', false);
  }
  wallV(-48, 452, 492, 'steelDark', 1.2, 0.35, 'pier_west_rail'); wallV(48, 452, 492, 'steelDark', 1.2, 0.35, 'pier_east_rail');
  // 码头外圈吊机（4 座简化龙门吊）、货柜、护栏掩体；中央 R≈23m 留空给维格纳 Boss 战
  for (const [x, z, ry] of [[-37, 468, 0.35], [37, 468, -0.35], [-34, 514, -0.45], [34, 514, 0.45]]) {
    for (const sx of [-1, 1]) solidBox('steelDark', 0.7, 10.5, 0.7, x + sx * 3.4, 0, z, { ry, tag: 'crane_leg', mapKind: 'prop' });
    pushBox('steelDark', 8.4, 0.7, 0.7, x, 10.3, z, ry, 2);
    pushBox('steelDark', 16, 0.4, 0.42, x + Math.sin(ry) * 5, 10.8, z + Math.cos(ry) * 5, ry, 2);
    pushBox('lampAmber', 0.5, 0.3, 0.5, x + Math.sin(ry) * 9, 10.4, z + Math.cos(ry) * 9, 0, 1, false);
    addHalo(x + Math.sin(ry) * 9, 10.5, z + Math.cos(ry) * 9, 'red', 1.8);
  }
  const pierConts = [[-42, 462, 0.1, 1, 2], [-42, 479, 0.05, 3, 1], [42, 462, -0.1, 2, 2], [42, 480, -0.05, 0, 1], [-28, 533, 0.6, 4, 0], [28, 533, -0.6, 1, 0], [-43, 505, 1.2, 2, 0], [43, 505, -1.2, 3, 0]];
  pierConts.forEach(([x, z, ry, ci, st], i) => container(x, z, ry, ci + 1, 0, st, 6.2));
  for (const [x, z, w, d, ry] of [[-25, 472, 6.0, 1.0, 0.4], [25, 472, 6.0, 1.0, -0.4], [-21, 521, 5.5, 1.0, -0.5], [21, 521, 5.5, 1.0, 0.5], [-30, 494, 2.2, 5.0, 0.9], [30, 494, 2.2, 5.0, -0.9]]) solidBox('wall', w, 1.25, d, x, 0, z, { ry, tag: 'pier_cover', mapKind: 'wall' });
  for (const [x, z] of [[-36, 486], [36, 486], [-26, 526], [26, 526]]) addLamp(x, 6.4, z, 'cool', { intensity: 5.0, dist: 24, halo: 1.9 });
  addLamp(-8, 4.1, 455.5, 'warm', { intensity: 4.0, dist: 16 }); addLamp(8, 4.1, 455.5, 'warm', { intensity: 4.0, dist: 16 });
  addPuddle(-14, 476, 10, 5, 0.2); addPuddle(16, 484, 9, 4.6, -0.2); addPuddle(-8, 512, 11, 5, 0.1); addPuddle(12, 508, 9, 4.4, 0.3);
  // 终点环（y 0.042 高于地面，polygonOffset 无闪烁）
  const ringGeo = regGeo('finish_ring', new THREE.RingGeometry(4.8, 5.35, 40)); ringGeo.rotateX(-Math.PI / 2);
  const finishRing = new THREE.Mesh(ringGeo, M.finishRing); finishRing.position.set(0, 0.046, PIER.finishZ); root.add(finishRing);
  // 北部外闸门 z=524（终点环后方）
  wallH(-36, -4.0, PIER.northGateZ, 'wall', 4.5, 0.55, 'pier_north_L'); wallH(4.0, 36, PIER.northGateZ, 'wall', 4.5, 0.55, 'pier_north_R');
  gateMake('gate_north', -4.0, 4.0, PIER.northGateZ - 0.45, PIER.northGateZ + 0.05, { height: 4.15 });
  addLamp(-4.8, 4.2, PIER.northGateZ - 0.7, 'amber', { intensity: 3.3, dist: 12, halo: 1.3 }); addLamp(4.8, 4.2, PIER.northGateZ - 0.7, 'amber', { intensity: 3.3, dist: 12, halo: 1.3 });

  // ---------- 13. 静态合批提交（每材质 1 个 Mesh；水洼单独半透明合批） ----------
  const batchStats = {};
  for (const [key, geos] of batches) {
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    merged.name = `act1:batch:${key}`; reg('geometry', `act1:batch:${key}`, merged);
    const mat = key === '__puddle' ? M.puddle : M[key];
    const m = new THREE.Mesh(merged, mat); m.name = `batch_${key}`; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false;
    if (key === '__puddle') m.renderOrder = 2;
    root.add(m); batchStats[key] = geos.length;
    for (const g of geos) { try { g.dispose(); } catch (e) { } }
  }
  batches.clear();

  // ---------- 14. 雨幕（逐滴世界坐标遮蔽）+ 水面涟漪池 ----------
  const RAIN_N = 700;
  const rainRng = seedRng('rain');
  const rainX = new Float32Array(RAIN_N), rainZ = new Float32Array(RAIN_N), rainY = new Float32Array(RAIN_N), rainSpeed = new Float32Array(RAIN_N);
  const rainGeo = regGeo('rain', new THREE.BufferGeometry()); const rainPos = new Float32Array(RAIN_N * 6);
  for (let i = 0; i < RAIN_N; i++) {
    rainX[i] = (rainRng.next() - 0.5) * 64; rainZ[i] = (rainRng.next() - 0.5) * 64; rainY[i] = rainRng.next() * 24; rainSpeed[i] = 17 + rainRng.next() * 8;
    rainPos[i * 6] = rainX[i]; rainPos[i * 6 + 1] = rainY[i]; rainPos[i * 6 + 2] = rainZ[i]; rainPos[i * 6 + 3] = rainX[i]; rainPos[i * 6 + 4] = rainY[i] + 0.5; rainPos[i * 6 + 5] = rainZ[i];
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3)); rainGeo.setDrawRange(0, RAIN_N * 2);
  const rainMat = reg('material', 'act1:mat:rain', new THREE.LineBasicMaterial({ color: 0xa9c2cf, transparent: true, opacity: 0.25, depthWrite: false, fog: true }));
  const rainLines = new THREE.LineSegments(rainGeo, rainMat); rainLines.name = 'act1_rain'; rainLines.frustumCulled = false; rainLines.renderOrder = 4; root.add(rainLines);
  const isRoofedAt = (x, z) => { for (let i = 0; i < roofedBoxes.length; i++) { const r = roofedBoxes[i]; if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true; } return false; };
  // 涟漪环池：落在水洼里的雨滴/子弹触发真实几何同心圆波纹（无贴图/无 canvas）
  const rippleGeo = regGeo('ripple_ring', new THREE.RingGeometry(0.24, 0.29, 18)); rippleGeo.rotateX(-Math.PI / 2);
  const ripplePool = [];
  for (let i = 0; i < 10; i++) {
    const rm = reg('material', `act1:mat:ripple_${i}`, new THREE.MeshBasicMaterial({ color: 0xbfdce8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(rippleGeo, rm); mesh.visible = false; mesh.renderOrder = 3; root.add(mesh);
    ripplePool.push({ mesh, t: 0, life: 0.85 });
  }
  const spawnRipple = (x, z) => {
    let best = null; for (const r of ripplePool) if (!r.mesh.visible || r.t <= 0) { best = r; break; } if (!best) best = ripplePool[0];
    best.mesh.position.set(x, 0.052, z); best.mesh.scale.setScalar(0.4); best.mesh.visible = true; best.t = best.life; best.mesh.material.opacity = 0.55;
  };
  const isPuddle = (x, z) => {
    for (const p of puddleZones) { let dx = x - p.x, dz = z - p.z; if (p.ry) { const c = Math.cos(-p.ry), s = Math.sin(-p.ry); const rx = dx * c - dz * s; dz = dx * s + dz * c; dx = rx; } if (Math.abs(dx) <= p.hw && Math.abs(dz) <= p.hd) return true; }
    return false;
  };

  // ---------- 15. 双分支选择 / 潮汐宝藏箱 / 整备站运行态 ----------
  function selectBranch(side) {
    const meta = world.meta; if (meta.branchChoice) return false;
    if (side !== 'left' && side !== 'right') return false;
    meta.branchChoice = side; meta.branchChosenAt = Date.now();
    const other = side === 'left' ? 'right' : 'left';
    openGate(`gate_branch_entry_${side}`);
    lockGate(`gate_branch_entry_${other}`); lockGate(`gate_branch_exit_${other}`);
    return true;
  }
  function openChest() {
    if (chestState.opened) return false;
    chestState.opened = true; chestState.openT = 0; chestRefs.openT = 0;
    meta.chest.opened = true;
    if (chestRefs.innerGlow) chestRefs.innerGlow.visible = true;
    return true;
  }

  // ---------- 16. 遭遇定义（8 个节点 / 7 必经；每区多波混编） ----------
  const W = types => ({ entries: types.map(t => (typeof t === 'string' ? { type: t } : t)) });
  const modWaveDefs = {};
  for (const id of ['A', 'B', 'C', 'D']) {
    const r = MODULE_ROSTER[id]; const half = id === 'A' ? 7 : 6;
    modWaveDefs[id] = [W(r.slice(0, half)), W(r.slice(half))];
  }
  const rightSnipers = [
    [{ type: 'sentinel', at: { x: 27.2, z: 346.0 } }, { type: 'panzer', at: { x: 29.0, z: 358.0 } }, { type: 'sentinel', at: { x: 27.6, z: 368.0 } }, 'runner', 'runner'],
    [{ type: 'panzer', at: { x: 28.8, z: 374.0 } }, { type: 'sentinel', at: { x: 27.2, z: 386.0 } }, { type: 'sentinel', at: { x: 29.2, z: 396.0 } }, { type: 'sentinel', at: { x: 27.0, z: 402.0 } }, 'runner', 'spitter'],
    [{ type: 'sentinel', at: { x: 26.6, z: 358.0 } }, { type: 'panzer', at: { x: 29.0, z: 377.0 } }, { type: 'panzer', at: { x: 28.2, z: 388.0 } }, { type: 'sentinel', at: { x: 27.4, z: 402.0 } }, 'runner', 'runner', 'hazmat'],
  ];
  // BUILD 68.3：每个遭遇区声明真实可走范围 walkableBounds（供刷怪点校验与运行时越界守卫使用）
  const encounters = [
    { id: 'enc_checkpoint', title: '南部检查站', trigger: { x0: -12.5, x1: 12.5, z0: 26.0, z1: 29.2 },
      walkableBounds: { x0: -25.5, x1: 25.5, z0: 24.6, z1: 63.4 },
      spawnZones: [{ x0: -20, x1: 20, z0: 32, z1: 60 }],
      waves: [W(['walker', 'walker', 'runner', 'walker', 'runner']), W(['walker', 'runner', 'hazmat', 'walker', 'spitter', 'runner'])], gateId: 'gate_checkpoint', gateIds: ['gate_checkpoint'], style: 'checkpoint-2w' },
    { id: 'enc_mod1', title: `${seg1.moduleId} · ${seg1.name}`, trigger: { x0: -26, x1: 26, z0: seg1.startZ + 2.0, z1: seg1.startZ + 4.2 },
      walkableBounds: { x0: -28.5, x1: 28.5, z0: seg1.startZ + 0.6, z1: seg1.endZ - 0.6 },
      spawnZones: [{ x0: -26, x1: 26, z0: seg1.startZ + 5, z1: seg1.endZ - 4 }],
      waves: modWaveDefs[seg1.moduleId], gateId: 'gate_mod1', gateIds: ['gate_mod1'], style: `module-${seg1.moduleId}-2w` },
    { id: 'enc_mod2', title: `${seg2.moduleId} · ${seg2.name}`, trigger: { x0: -26, x1: 26, z0: seg2.startZ + 2.0, z1: seg2.startZ + 4.2 },
      walkableBounds: { x0: -28.5, x1: 28.5, z0: seg2.startZ + 0.6, z1: seg2.endZ - 0.6 },
      spawnZones: [{ x0: -26, x1: 26, z0: seg2.startZ + 5, z1: seg2.endZ - 4 }],
      waves: modWaveDefs[seg2.moduleId], gateId: 'gate_mod2', gateIds: ['gate_mod2', 'gate_tide_entry_L', 'gate_tide_entry_R'], style: `module-${seg2.moduleId}-2w` },
    { id: 'enc_tide03', title: 'TIDE·03 号仓', trigger: { x0: -7.5, x1: 7.5, z0: 240.2, z1: 243.4 },
      walkableBounds: { x0: -11.4, x1: 11.4, z0: 238.8, z1: 263.2 },
      spawnZones: [{ x0: -9.0, x1: 9.0, z0: 243.0, z1: 260.8 }],
      waves: [W(['hazmat', 'runner', 'spitter', 'sentinel', 'walker', 'hazmat']), W(['panzer', 'sentinel', 'hazmat', 'runner', 'spitter', 'hazmat'])], gateId: 'gate_tide', gateIds: ['gate_tide_exit', 'gate_tide'], style: 'warehouse-2w-inside', requiresChest: true },
    { id: 'enc_branch_left', branchSide: 'left', title: '冲锋陷阵 · 狂潮长廊', trigger: { x0: -32, x1: -1.4, z0: 322.0, z1: 325.4 },
      walkableBounds: { x0: -33.3, x1: -1.2, z0: 320.7, z1: 419.4 },
      spawnZones: [{ x0: -31.0, x1: -3.0, z0: 331, z1: 416 }],
      waves: [W(['runner', 'runner', 'walker', 'hazmat', 'runner', 'spitter', 'walker']), W(['panzer', 'runner', 'hazmat', 'runner', 'walker', 'spitter', 'hazmat']), W(['panzer', 'panzer', 'hazmat', 'runner', 'runner', 'sentinel', 'walker', 'runner'])], gateId: 'gate_branch_exit_left', gateIds: ['gate_branch_exit_left'], style: 'rush-corridor-3w-22' },
    { id: 'enc_branch_right', branchSide: 'right', title: '悬崖栈道 · 中门对狙', trigger: { x0: 1.4, x1: 18.6, z0: 322.0, z1: 325.4 },
      walkableBounds: { x0: 4.0, x1: 34.0, z0: 320.0, z1: 420.0 },
      walkableRects: [
        { x0: 1.1, x1: 19.0, z0: 320.5, z1: 338.0 },   // 入口平台
        { x0: 4.25, x1: 18.95, z0: 336.4, z1: 419.6 },  // 主栈道
        { x0: 24.4, x1: 33.6, z0: 332.5, z1: 407.5 },   // 对面狙击高台
      ],
      spawnZones: [{ x0: 6.0, x1: 17.2, z0: 336, z1: 416 }],
      waves: rightSnipers.map(w => W(w)), gateId: 'gate_branch_exit_right', gateIds: ['gate_branch_exit_right'], style: 'cliff-sniper-3w-17' },
    { id: 'enc_gatekeeper', title: '汇合口 · 精英守门员 [占位]', trigger: { x0: -7.5, x1: 7.5, z0: 424.0, z1: 427.6 },
      walkableBounds: { x0: -31.4, x1: 31.4, z0: 420.6, z1: 451.4 },
      spawnZones: [{ x0: -25, x1: 25, z0: 430, z1: 448 }],
      waves: [W([{ type: 'elite_gatekeeper', at: { x: 0, z: 436.0 } }, 'walker', 'runner', 'hazmat', 'sentinel'])], gateId: 'gate_pier', gateIds: ['gate_pier'], style: 'gatekeeper-elite-1w' },
    { id: 'enc_boss', title: '码头中央 · 断闸骑将 · 维格纳 [占位]', trigger: { x0: -14, x1: 14, z0: 480.0, z1: 483.4 },
      walkableBounds: { x0: -47.2, x1: 47.2, z0: 452.8, z1: 539.0 },
      spawnZones: [{ x0: -28, x1: 28, z0: 488, z1: 508 }],
      waves: [W([{ type: 'vigna', at: { x: 0, z: 500.0 } }, 'walker', 'runner', 'sentinel', 'hazmat', 'spitter'])], gateId: 'gate_north', gateIds: ['gate_north'], style: 'boss-vigna-1w' },
  ];
  for (const enc of encounters) {
    enc.roster = enc.waves.flatMap(w => w.entries.map(en => en.type));
    enc.waveCount = enc.waves.length; enc.enemyTotal = enc.roster.length;
    enc.state = 'idle'; enc.remainingToSpawn = 0; enc.spawned = 0; enc.cleared = false; enc.waveIndex = -1; enc.waveList = []; enc.waveGap = 0; enc.aliveCount = 0;
  }
  const corridor1Meta = { x0: -4.65, x1: 4.65, z0: 0.3, z1: 23.7, length: 24, template: 'open-shelter-v1' };
  const corridor2Meta = { x0: -4.65, x1: 4.65, z0: 274.3, z1: 319.7, length: 46, template: 'open-shelter-v1' };
  const meta = {
    mode: 'act1', title: 'BUILD 68.3 · 第一幕 潮蚀防线', seed: layout.seed, layout,
    corridorTemplate: 'open-shelter-v1',
    branchChoice: null, branchChosenAt: null, branchLengths: { left: 100, right: 100 },
    encounters, corridorResupplied: false, visitedVisits: {}, clearedEncounters: {},
    chest: { x: chestState.x, z: chestState.z, r: 1.9, opened: false, emberDrops: 4, grantedWeapon: 'vx47', rogueChoice: true,
      tempBuff: { id: 'tide_overcharge', name: '潮汐过载 [原型]', dmgMul: 1.18, duration: 45, label: '临时强化原型' } },
    safeZones: [corridor1Meta, corridor2Meta],
    corridor1: corridor1Meta, corridor: corridor2Meta, corridor2: corridor2Meta,
    stations: stations.map(s => ({ id: s.id, corridorId: s.corridorId, type: s.type, label: s.label, x: s.x, z: s.z, r: s.r })),
    sniperAmmo: { x: 7.2, z: 364.5, r: 2.1, claimed: false, weapon: 'ax338' },
    finish: { x0: -5.5, x1: 5.5, z0: PIER.finishZ - 1.8, z1: PIER.finishZ + 1.8 },
    corridorResupply: { hp: 'full', reserve: 'full' },
    ember: { hp: 8, heldRate: 0.30, otherRate: 0.12, skip: ['k50'], silent: true },
    pier: { x0: -48, x1: 48, z0: PIER.z0, z1: PIER.z1, apronDepth: 40, arcCz: PIER.cz, radius: 48, width: 96, depth: 88, finishZ: PIER.finishZ, northGateZ: PIER.northGateZ },
    lighthouse: { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, height: LIGHTHOUSE.height, scale: 1, distanceFromFinish: LIGHTHOUSE.distanceFromFinish, oldDistanceFromFinish: 127.6, factor: +(LIGHTHOUSE.distanceFromFinish / 127.6).toFixed(2) },
    roofedBoxes: roofedBoxes.map(r => ({ ...r })),
    groundLayers: { groundTop: 0, puddleY: 0.038, contactBaseTop: 0.04, ripplesY: 0.052, finishRingY: 0.046, pierDiscY: 0.002 },
    waveGapSeconds: 1.7, branchLockRule: '选一锁一：未选门红灯锁死 + 碰撞体阻挡',
  };

  // 扫描每个 encounter 的合法刷怪点（避开地面碰撞、安全区、出生点；高顶棚碰撞不参与）
  const isSafe = (x, z) => pointInRect(x, z, corridor1Meta, 0.5) || pointInRect(x, z, corridor2Meta, 0.5);
  const overlapsCollider = (x, z, r) => {
    for (const c of colliders) {
      if (c.y1 <= 0.45 || c.y0 >= 1.15) continue;
      if (c.type === 'circle') { if (Math.hypot(x - c.cx, z - c.cz) < r + c.r) return true; }
      else if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
    }
    return false;
  };
  // BUILD 68.3：walkableBounds 判定（boss 半圆甲板 / 悬崖栈道多矩形特判）
  function encounterWalkableContains(enc, x, z, pad = 0) {
    if (!enc || !enc.walkableBounds) return false;
    const wb = enc.walkableBounds; pad = pad || 0;
    if (!(x >= wb.x0 + pad && x <= wb.x1 - pad && z >= wb.z0 + pad && z <= wb.z1 - pad)) return false;
    if (enc.walkableRects && enc.walkableRects.length) return enc.walkableRects.some(r => x >= r.x0 + pad && x <= r.x1 - pad && z >= r.z0 + pad && z <= r.z1 - pad);
    if (enc.id === 'enc_boss') {
      if (z <= 492) return Math.abs(x) <= 46.0 - pad && z >= 453.2 + pad;
      return Math.hypot(x, z - 492) <= 46.0 - pad;
    }
    return true;
  }
  const rectInsideRect = (r, o) => r.x0 >= o.x0 - 1e-6 && r.x1 <= o.x1 + 1e-6 && r.z0 >= o.z0 - 1e-6 && r.z1 <= o.z1 + 1e-6;
  const insetRect = (r, m) => ({ x0: +(r.x0 + m).toFixed(2), x1: +(r.x1 - m).toFixed(2), z0: +(r.z0 + m).toFixed(2), z1: +(r.z1 - m).toFixed(2) });
  // 审计全部 spawnZones 与固定出生点是否严格落在 walkableBounds 内缩 1.5m 内
  for (const enc of encounters) {
    const inset = insetRect(enc.walkableBounds, 1.5);
    enc.walkableInset15 = inset;
    const zoneViolations = [];
    for (const zn of enc.spawnZones) if (!rectInsideRect(zn, inset)) zoneViolations.push({ x0: zn.x0, x1: zn.x1, z0: zn.z0, z1: zn.z1 });
    const fixed = [];
    for (const w of enc.waves) for (const en of w.entries) if (en.at && Number.isFinite(en.at.x) && Number.isFinite(en.at.z)) fixed.push(en.at);
    const fixedViolations = [];
    for (const p of fixed) {
      const inInset = p.x >= inset.x0 && p.x <= inset.x1 && p.z >= inset.z0 && p.z <= inset.z1;
      if (!inInset || !encounterWalkableContains(enc, p.x, p.z, 0.25)) fixedViolations.push({ x: p.x, z: p.z, reason: inInset ? 'walkable' : 'inset1.5' });
    }
    enc.spawnAudit = {
      walkableBounds: { ...enc.walkableBounds }, inset1_5: { ...inset }, zoneCount: enc.spawnZones.length, fixedCount: fixed.length,
      zoneViolations, fixedViolations,
      allZonesInside: zoneViolations.length === 0,
      allFixedInside: fixedViolations.length === 0,
    };
  }
  const scanSpawn = (enc, pad = 0.95) => {
    const out = []; const inset = enc.walkableInset15;
    for (const zn of enc.spawnZones) {
      const xa = Math.max(zn.x0, inset.x0), xb = Math.min(zn.x1, inset.x1);
      const za = Math.max(zn.z0, inset.z0), zb = Math.min(zn.z1, inset.z1);
      for (let z = za + 0.7; z <= zb - 0.5; z += 2.2) for (let x = xa + 0.7; x <= xb - 0.5; x += 2.2) {
        if (!encounterWalkableContains(enc, x, z, 0.55)) continue;
        if (isSafe(x, z)) continue; if (Math.hypot(x - layout.spawn.x, z - layout.spawn.z) < 4.5) continue;
        if (Math.hypot(x - chestState.x, z - chestState.z) < 2.6) continue;
        if (overlapsCollider(x, z, pad)) continue;
        out.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
      }
    }
    return out;
  };
  for (const enc of encounters) {
    enc.spawnPoints = scanSpawn(enc);
    // 运行时越界保险的合法落点集合 = 合法刷怪点 + 固定出生点（均须在 walkableBounds 内且不压碰撞体）
    const lp = []; const seenLP = new Set();
    const addLP = (x, z) => {
      const k = (+x).toFixed(2) + ',' + (+z).toFixed(2); if (seenLP.has(k)) return;
      if (!encounterWalkableContains(enc, x, z, 0.3)) return;
      if (overlapsCollider(x, z, 0.5)) return;
      seenLP.add(k); lp.push({ x: +(+x).toFixed(2), z: +(+z).toFixed(2) });
    };
    for (const p of enc.spawnPoints) addLP(p.x, p.z);
    for (const w of enc.waves) for (const en of w.entries) if (en.at && Number.isFinite(en.at.x) && Number.isFinite(en.at.z)) addLP(en.at.x, en.at.z);
    if (!lp.length) { const c = { x: +((enc.walkableBounds.x0 + enc.walkableBounds.x1) / 2).toFixed(2), z: +((enc.walkableBounds.z0 + enc.walkableBounds.z1) / 2).toFixed(2) }; lp.push(c); }
    enc.legalPoints = lp;
    enc.spawnAudit.spawnPointCount = enc.spawnPoints.length;
    enc.spawnAudit.legalPointCount = enc.legalPoints.length;
  }
  for (const enc of encounters) for (const p of enc.spawnPoints) spawnPoints.push(p);

  // ---------- 17. 运行态更新 / 世界对象 ----------
  baseColliders.push(...colliders.map(c => c));
  let currentQuality = 'high'; let dbgGroup = null; let rippleTimer = 0; let enemiesFlowDirty = false; let rainHidden = 0, rainVisible = 0;
  const rrRng = seedRng('ripple-runtime');
  function updateLightPool(px, pz) {
    const near = lampDefs.map((d, i) => ({ i, d2: (d.x - px) ** 2 + (d.z - pz) ** 2 })).sort((a, b) => a.d2 - b.d2).slice(0, lightPool.length);
    for (let k = 0; k < lightPool.length; k++) {
      const pl = lightPool[k], it = near[k];
      if (!it || it.d2 > 52 * 52) { pl.intensity = 0; continue; }
      const d = lampDefs[it.i]; pl.position.set(d.x, d.y, d.z); pl.color.setHex(d.color); pl.distance = d.dist; pl.decay = 2; pl.intensity = d.intensity;
    }
  }
  function resetDynamic() {
    colliders.length = 0; for (const c of baseColliders) colliders.push(c);
    for (const id in gates) { const g = gates[id]; g.open = false; g.locked = false; g.openT = 0; g.targetOpen = 0; applyGateVisual(g); }
    chestState.opened = false; chestState.openT = 0; chestRefs.openT = 0;
    if (chestRefs.lidPivot) chestRefs.lidPivot.rotation.x = 0;
    if (chestRefs.innerGlow) chestRefs.innerGlow.visible = false;
    if (chestRefs.halo) chestRefs.halo.visible = true;
    meta.branchChoice = null; meta.branchChosenAt = null; meta.corridorResupplied = false; meta.visitedVisits = {}; meta.clearedEncounters = {};
    meta.chest.opened = false; meta.sniperAmmo.claimed = false;
    for (const s of stations) s.used = false;
    for (const enc of encounters) { enc.state = 'idle'; enc.spawned = 0; enc.remainingToSpawn = 0; enc.cleared = false; enc.waveIndex = -1; enc.waveList = []; enc.waveGap = 0; enc.aliveCount = 0; enc.pendingChest = false; }
    for (const r of ripplePool) { r.mesh.visible = false; r.t = 0; }
    enemiesFlowDirty = true;
  }
  const world = {
    mode: 'act1', title: meta.title, layout, seed: layout.seed, meta,
    colliders, fineColliders: [], mapRects, spawnPoints, spawn: { ...layout.spawn }, sun, hemi, fill, rim, ambient,
    playBounds: { minX: -47.3, maxX: 47.3, minZ: 0.6, maxZ: PIER.z1 - 0.8 },
    flowMin: -50, flowMax: PIER.z1,
    mapView: { cx: 0, cz: 270, half: 290 },
    roofedBoxes, lighthouse: { group: lighthouse, info: meta.lighthouse },
    chest: { x: chestState.x, z: chestState.z, opened: () => chestState.opened },
    openChest, isChestOpened: () => chestState.opened,
    gateIds: Object.keys(gates),
    branchGateIds: { left: ['gate_branch_entry_left', 'gate_branch_exit_left'], right: ['gate_branch_entry_right', 'gate_branch_exit_right'] },
    districtAt(x, z) {
      if (z < 24) return { id: 'corridor1', name: '1号防雨检查走廊' };
      if (z < 64) return { id: 'checkpoint', name: '南部检查站' };
      if (z < 144) return { id: 'mod1', name: `${seg1.moduleId} · ${seg1.name}` };
      if (z < 224) return { id: 'mod2', name: `${seg2.moduleId} · ${seg2.name}` };
      if (z < 274) return { id: 'tide03', name: 'TIDE·03 号仓' };
      if (z < 320) return { id: 'corridor2', name: '2号防雨补给走廊' };
      if (z < 420) return (meta.branchChoice === 'right' || (!meta.branchChoice && x > 0)) ? { id: 'branch_right', name: '悬崖栈道 · 中门对狙' } : { id: 'branch_left', name: '狂潮长廊 · 冲锋陷阵' };
      if (z < 452) return { id: 'merge', name: '汇合口 · 精英守门员' };
      return { id: 'pier', name: '北部外闸门码头' };
    },
    isCorridor(x, z) { return pointInRect(x, z, corridor1Meta, 0) || pointInRect(x, z, corridor2Meta, 0); },
    isSafeZone(x, z) { return isSafe(x, z); },
    isRoofedAt, isSheltered(x, z) { return isRoofedAt(x, z); },
    isPuddle, puddleAt(x, z) { return isPuddle(x, z); },
    wetFieldAt(x, z) { return isPuddle(x, z) ? 0.9 : (isRoofedAt(x, z) ? 0.35 : 0.64); },
    waterBulletImpact(x, z) { if (!isPuddle(x, z)) return false; spawnRipple(x, z); return true; },
    queueWaveImpulse() { }, warmWave() { }, setViewportH() { },
    setQuality(q) {
      currentQuality = q; const ratio = q === 'low' ? 0.45 : (q === 'medium' ? 0.72 : 1); rainGeo.setDrawRange(0, Math.floor(RAIN_N * ratio) * 2);
      for (let i = 0; i < lightPool.length; i++) lightPool[i].visible = q === 'low' ? i < Math.min(5, lightPool.length) : true;
      M.beam.opacity = q === 'low' ? 0.05 : 0.075;
    },
    districtFallback: { id: 'corridor1', name: '1号防雨检查走廊' },
    sunDir: new THREE.Vector3(-0.42, 0.68, -0.34).normalize(),
    ssrMaskTex: null, ssrMaskHalf: 0, wetFieldTex: null, rippleA: null, rippleB: null, waveTex: null, waveRect: null,
    lampRefPos: lampDefs.slice(0, 8).map(d => [d.x, d.y, d.z]), lampDefs, triCount: 0, FOG_COLOR,
    menuPose: { pos: [-72, 21, 56], look: [0, 5, 320] },
    get gates() { return gates; }, openGate, lockGate, isGateOpen, selectBranch,
    get branchChoice() { return meta.branchChoice; },
    getNearbyStation(x, z) {
      let best = null, bd = 1e9;
      for (const s of stations) { const dd = Math.hypot(x - s.x, z - s.z); if (dd < s.r && dd < bd) { bd = dd; best = s; } }
      return best;
    },
    getStationById(id) { return stations.find(s => s.id === id) || null; },
    // BUILD 68.3：遭遇区合法范围判定 + 最近合法可走点（供刷怪落点校验与每秒越界保险）
    isEncounterPointLegal(enc, x, z, pad = 0) { return encounterWalkableContains(enc, x, z, pad || 0); },
    nearestEncounterLegalPoint(enc, x, z) {
      if (!enc) return null;
      const list = (enc.legalPoints && enc.legalPoints.length) ? enc.legalPoints : (enc.spawnPoints || []);
      let best = null, bd = Infinity;
      for (const p of list) { const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; best = p; } }
      return best ? { x: best.x, z: best.z } : null;
    },
    getEncounterById(id) { return encounters.find(e => e.id === id) || null; },
    markStationUsed(id) { const s = stations.find(q => q.id === id); if (s) s.used = true; return s; },
    setColliderDebug(on) {
      if (on && !dbgGroup) {
        dbgGroup = new THREE.Group(); dbgGroup.name = 'ACT1_DEBUG_COLLIDERS'; const mat = new THREE.LineBasicMaterial({ color: 0x47e0b0 }); reg('material', 'act1:mat:colliderDbg', mat);
        for (const c of colliders) { if (c.type === 'circle') { const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(c.r * 2, Math.max(0.1, c.y1 - c.y0), c.r * 2)); regGeo('dbgcol', g); const l = new THREE.LineSegments(g, mat); l.position.set(c.cx, (c.y0 + c.y1) / 2, c.cz); dbgGroup.add(l); continue; } const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.max(0.05, c.x1 - c.x0), Math.max(0.1, c.y1 - c.y0), Math.max(0.05, c.z1 - c.z0))); regGeo('dbgcol', g); const l = new THREE.LineSegments(g, mat); l.position.set((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2); dbgGroup.add(l); }
        root.add(dbgGroup);
      }
      if (dbgGroup) dbgGroup.visible = !!on;
    },
    get colliderDebug() { return dbgGroup; },
    resetState() { resetDynamic(); },
    update(dt, px, pz, clock) {
      if (!(dt > 0)) dt = 0;
      // 雨幕逐滴按世界 (x,z) 判断顶棚：室内无雨、门外看室内也无雨，室外照下
      rainLines.position.x = px; rainLines.position.z = pz;
      const pos = rainGeo.attributes.position; let hidden = 0, visible = 0;
      const countLimit = currentQuality === 'low' ? Math.floor(RAIN_N * 0.45) : (currentQuality === 'medium' ? Math.floor(RAIN_N * 0.72) : RAIN_N);
      for (let i = 0; i < RAIN_N; i++) {
        let y = rainY[i] - rainSpeed[i] * dt; if (y < 0) y += 24; rainY[i] = y;
        const wx = px + rainX[i], wz = pz + rainZ[i];
        if (i >= countLimit || isRoofedAt(wx, wz)) { hidden++; pos.setY(i * 2, -90); pos.setY(i * 2 + 1, -89); }
        else { visible++; pos.setY(i * 2, y); pos.setY(i * 2 + 1, y + 0.5); }
      }
      pos.needsUpdate = true; rainHidden = hidden; rainVisible = visible;
      this._rainDebug = { total: RAIN_N, hidden, visible, mode: 'per_drop_world_xz', roofedBoxes: roofedBoxes.length, visibleFlagForcedTrue: true };
      // 灯火池：只点亮最近 5/8 个真实灯位
      updateLightPool(px, pz);
      // 闸门收槽动画
      for (const id in gates) { const g = gates[id]; if (g.openT !== g.targetOpen) { const dir = Math.sign(g.targetOpen - g.openT); g.openT = Math.min(1, Math.max(0, g.openT + dir * Math.min(Math.abs(g.targetOpen - g.openT), dt * 3.0))); applyGateVisual(g); } }
      // 宝箱开盖
      if (chestRefs.lidPivot && chestState.opened && chestRefs.openT < 1) { chestRefs.openT = Math.min(1, chestRefs.openT + dt * 2.6); const e = 1 - Math.pow(1 - chestRefs.openT, 3); chestRefs.lidPivot.rotation.x = -1.12 * e; if (chestRefs.innerGlow) chestRefs.innerGlow.visible = chestRefs.openT > 0.03; }
      // 灯塔细光带缓慢扫射 + 灯芯呼吸
      if (lighthouse) { const bp = lighthouse.children.find(c => c.userData && c.userData.spin); if (bp) bp.rotation.y = (clock || 0) * 0.09; }
      // 水洼涟漪：雨滴落水 + 子弹水花
      rippleTimer -= dt; if (rippleTimer <= 0) { rippleTimer = 0.24; if (puddleZones.length) { const p = puddleZones[(Math.random() * puddleZones.length) | 0]; const rx = px + (Math.random() - 0.5) * 46, rz = pz + (Math.random() - 0.5) * 46; if (isPuddle(rx, rz)) spawnRipple(rx, rz); else if (isPuddle(p.x, p.z)) spawnRipple(p.x + (Math.random() - 0.4) * p.hw, p.z + (Math.random() - 0.4) * p.hd); } }
      for (const r of ripplePool) { if (!r.mesh.visible) continue; r.t -= dt; if (r.t <= 0) { r.mesh.visible = false; continue; } const k = 1 - r.t / r.life; r.mesh.scale.setScalar(0.4 + k * 1.7); r.mesh.material.opacity = 0.55 * (1 - k) * (1 - k); }
      const pulse = 0.75 + 0.25 * Math.sin((clock || 0) * 3.1); M.lampRed.emissiveIntensity = 1.9 + pulse * 0.6;
    },
    dispose() {
      if (dbgGroup) { try { dbgGroup.traverse(o => { if (o.isLineSegments && o.geometry) o.geometry.dispose(); }); } catch (e) { } dbgGroup = null; }
      puddleZones.length = 0; roofedBoxes.length = 0; spawnPoints.length = 0; mapRects.length = 0; lampDefs.length = 0;
      baseColliders.length = 0; colliders.length = 0;
    },
    _resources: resources,
    get rainStats() { return this._rainDebug || null; },
    get metaDebug() {
      return {
        seed: meta.seed, modules: layout.moduleIds, routeLength: layout.routeLength, branchChoice: meta.branchChoice, branchLengths: meta.branchLengths,
        roofedBoxes: roofedBoxes.map(r => r.id), groundLayers: meta.groundLayers,
        chest: { x: meta.chest.x, z: meta.chest.z, opened: chestState.opened },
        pier: meta.pier, lighthouse: meta.lighthouse, rain: this._rainDebug,
        corridor1: meta.corridor1, corridor: meta.corridor, corridor2: meta.corridor2, corridorTemplate: meta.corridorTemplate,
        lighting: { toneMappingExposure: +renderer.toneMappingExposure.toFixed(2), hemi: +hemi.intensity.toFixed(2), hemiSky: '#' + hemi.color.getHexString(), hemiGround: '#' + hemi.groundColor.getHexString(), ambient: +ambient.intensity.toFixed(2), ambientColor: '#' + ambient.color.getHexString(), sun: sun.intensity, fill: fill.intensity, rim: rim.intensity, environmentIntensity: +(scene.environmentIntensity || 0).toFixed(2), pointLightCount: lightPool.length, materialEnvMul: 1.35, contactEnv: M.contact.envMapIntensity, puddleEnv: M.puddle.envMapIntensity, seaEnv: M.sea.envMapIntensity },
        spawnAuditAll: { allZonesInside: encounters.every(e => e.spawnAudit.allZonesInside), allFixedInside: encounters.every(e => e.spawnAudit.allFixedInside), violations: encounters.filter(e => !e.spawnAudit.allZonesInside || !e.spawnAudit.allFixedInside).map(e => ({ id: e.id, zone: e.spawnAudit.zoneViolations, fixed: e.spawnAudit.fixedViolations })) },
        stations: stations.map(s => ({ id: s.id, corridorId: s.corridorId, type: s.type, x: s.x, z: s.z, used: s.used })),
        stationCount: stations.length, lampDefCount: lampDefs.length, lightPoolCount: lightPool.length,
        staticBatches: Object.keys(batchStats).length, batchMeshCounts: batchStats, sharedTextureCount: Object.values(TEX).reduce((n, t) => n + (t.d ? 1 : 0) + (t.n ? 1 : 0), 0) + (sky ? 1 : 0) + 1,
        gates: Object.fromEntries(Object.entries(gates).map(([k, g]) => [k, { open: g.open, locked: g.locked, openT: +g.openT.toFixed(2), activeCollider: colliders.includes(g.collider), panelBottom: +(g.panel.position.y - g.panelH * g.panel.scale.y / 2).toFixed(2), panelScaleY: +g.panel.scale.y.toFixed(3), groupY: +g.group.position.y.toFixed(3), yTop: g.yTop }])),
        encounters: encounters.map(e => ({ id: e.id, title: e.title, state: e.state, cleared: e.cleared, waves: e.waveCount, perWave: e.waves.map(w => w.entries.length), enemyTotal: e.enemyTotal, spawnPoints: e.spawnPoints.length, legalPoints: e.legalPoints.length, walkableBounds: e.walkableBounds, walkableInset1_5: e.walkableInset15, spawnZones: e.spawnZones, spawnAudit: e.spawnAudit, gateId: e.gateId, gateIds: e.gateIds, branchSide: e.branchSide || null, style: e.style })),
        corridorResupplied: meta.corridorResupplied, clearedEncounters: Object.keys(meta.clearedEncounters),
      };
    },
  };
  world.isFlowDirty = () => enemiesFlowDirty; world.clearFlowDirty = () => { enemiesFlowDirty = false; };
  world.metaDebugSpawnCounts = Object.fromEntries(encounters.map(e => [e.id, e.spawnPoints.length]));
  world.metaDebugGates = Object.fromEntries(Object.entries(gates).map(([k, g]) => [k, { open: g.open, locked: g.locked, panelTopFixed: g.yTop, groupY: g.group.position.y }]));
  return world;
}
