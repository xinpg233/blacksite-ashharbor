// BUILD 68.1 · 第一幕（Act1）场景构建：地面错层/落地闸门/逐雨滴遮蔽/程序化贴图变体/海蚀溶洞/90m 码头/远海灯塔
import * as THREE from 'three';
import { createLayout, ACT1_DIMS, MODULE_ROSTER, pointInRect } from './map_gen.js?v=68.1';
import { createMapRng } from './rng.js?v=68.1';

const V = '68.1';
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];

export async function buildAct1World(renderer, scene, opts = {}) {
  const layout = createLayout(opts.seed || '682026');
  const root = new THREE.Group(); root.name = 'ACT1_WORLD_ROOT';
  scene.add(root);
  const resources = [];
  const reg = (kind, label, ref) => { if (ref) resources.push({ worldId: 'act1', kind, label, ref, status: 'live' }); return ref; };
  const colliders = []; const mapRects = []; const gates = {}; const baseColliders = [];
  const puddleZones = []; const roofZones = []; const roofedBoxes = []; const spawnPoints = [];
  const ACT1_SEED = String(layout.seed);
  const seedRng = (salt) => createMapRng(`${ACT1_SEED}:${salt}`);

  // ---------- 0. 贴图与程序化变体（消除同一张小锈斑/墙皮贴图死板平铺） ----------
  const tl = new THREE.TextureLoader();
  const loadTex = (file, srgb = true) => new Promise((resolve) => {
    tl.load(`./assets/tex/${file}?v=${V}`, (t) => {
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = opts.hdTex ? 4 : 2;
      reg('texture', `act1:${file}`, t); resolve(t);
    }, undefined, () => resolve(null));
  });
  const texSets = {
    road: ['road_damaged_diff.webp', 'road_damaged_nor.webp'],
    conc: ['concrete_floor_diff.webp', 'concrete_floor_nor.webp'],
    wall: ['concrete_wall_008_diff.webp', 'concrete_wall_008_nor.webp'],
    rust: ['rusty_corrugated_iron_diff.webp', 'rusty_corrugated_iron_nor.webp'],
    blue: ['container_blue_diff.webp', 'container_blue_nor.webp'],
    red: ['container_red_diff.webp', 'container_red_nor.webp'],
    ochre: ['container_ochre_diff.webp', 'container_ochre_nor.webp'],
    steel: ['steel_paint_diff.webp', 'steel_paint_nor.webp'],
    sand: ['sand_01_diff.webp', 'sand_01_nor.webp'],
  };
  const tex = {};
  const skyTex = await loadTex('sky_overcast.jpg', true);
  await Promise.all(Object.entries(texSets).map(async ([k, [d, n]]) => {
    const [dt, nt] = await Promise.all([loadTex(d, true), loadTex(n, false)]);
    tex[k] = { d: dt, n: nt };
  }));
  if (skyTex) { skyTex.mapping = THREE.EquirectangularReflectionMapping; skyTex.wrapS = THREE.ClampToEdgeWrapping; skyTex.wrapT = THREE.ClampToEdgeWrapping; }

  // 每个材质源生成 3-4 套 Canvas 噪点/污渍/垂直雨痕变体（按世界坐标/UV 偏移选套）
  const variantCanvas = (baseTex, idx, salt) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d'); const r = seedRng(`var:${salt}:${idx}`);
    if (baseTex && baseTex.image) { try { ctx.drawImage(baseTex.image, 0, 0, 256, 256); } catch (e) { ctx.fillStyle = '#6b7478'; ctx.fillRect(0, 0, 256, 256); } }
    else { ctx.fillStyle = '#6b7478'; ctx.fillRect(0, 0, 256, 256); }
    // 大块潮渍/锈斑/水渍明暗变化
    for (let i = 0; i < 16; i++) {
      const x = r.next() * 256, y = r.next() * 256, rx = 18 + r.next() * 76, ry = 12 + r.next() * 48;
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, r.next() * 3.14, 0, 6.283);
      ctx.fillStyle = i % 3 === 0 ? `rgba(236,228,214,${(0.025 + r.next() * 0.055).toFixed(3)})`
        : (i % 3 === 1 ? `rgba(22,26,28,${(0.05 + r.next() * 0.10).toFixed(3)})` : `rgba(92,66,44,${(0.04 + r.next() * 0.08).toFixed(3)})`);
      ctx.fill();
    }
    // 垂直雨痕 / 锈水流挂
    for (let i = 0; i < 46; i++) {
      const x = r.next() * 256, y0 = r.next() * 150, len = 30 + r.next() * 150;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
      const dark = i % 2 === 0;
      g.addColorStop(0, dark ? 'rgba(16,20,22,0.22)' : 'rgba(40,58,62,0.18)');
      g.addColorStop(1, 'rgba(16,20,22,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y0, 1.2 + r.next() * 2.6, len);
    }
    // 细颗粒噪点
    for (let i = 0; i < 1100; i++) {
      const x = r.next() * 256, y = r.next() * 256;
      ctx.fillStyle = r.next() < 0.5 ? `rgba(0,0,0,${(0.03 + r.next() * 0.08).toFixed(3)})` : `rgba(255,248,232,${(0.015 + r.next() * 0.05).toFixed(3)})`;
      ctx.fillRect(x, y, 1 + r.next() * 1.6, 1 + r.next() * 2.2);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = opts.hdTex ? 4 : 2; reg('texture', `act1:var:${salt}:${idx}`, t); return t;
  };
  const VARIANT_SRC = { road: 'road', conc: 'conc', wall: 'wall', rust: 'rust', blue: 'blue', red: 'red', ochre: 'ochre', steel: 'steel', sand: 'sand', warehouse: 'wall', warehouseDark: 'rust', roof: 'rust', wood: 'sand' };
  const VARIANT_N = { road: 4, conc: 4, wall: 4, rust: 4, blue: 3, red: 3, ochre: 3, steel: 3, sand: 3, warehouse: 3, warehouseDark: 3, roof: 3, wood: 3 };
  const varTex = {};
  for (const [key, srcKey] of Object.entries(VARIANT_SRC)) {
    varTex[key] = []; for (let i = 0; i < VARIANT_N[key]; i++) varTex[key].push(variantCanvas(tex[srcKey] && tex[srcKey].d, i, `${key}:${srcKey}`));
  }

  // ---------- 1. 材质系统 ----------
  const mkMat = (label, params) => { const m = new THREE.MeshStandardMaterial(params); reg('material', `act1:mat:${label}`, m); return m; };
  const pbr = (key, color, rough, metal, extra = {}) => {
    const srcKey = VARIANT_SRC[key], src = tex[srcKey] || {};
    const list = [];
    for (let i = 0; i < VARIANT_N[key]; i++) {
      const tint = new THREE.Color(color).multiplyScalar(0.93 + i * 0.045);
      const m = mkMat(`${key}${i}`, Object.assign({ map: varTex[key][i], normalMap: src.n || null, roughness: rough, metalness: metal, color: tint, envMapIntensity: 1.12, normalScale: new THREE.Vector2(0.55, 0.55) }, extra));
      m.userData.matKey = key; list.push(m);
    }
    return list;
  };
  const M = {};
  const sets = {
    road: pbr('road', 0x9aa4a8, 0.30, 0.22), conc: pbr('conc', 0xa6afae, 0.44, 0.12), wall: pbr('wall', 0x9da7a8, 0.66, 0.10),
    warehouse: pbr('warehouse', 0xb58e70, 0.58, 0.18), warehouseDark: pbr('warehouseDark', 0x7d6759, 0.62, 0.20), roof: pbr('roof', 0x8d8880, 0.52, 0.40),
    steel: pbr('steel', 0x869399, 0.34, 0.62), sand: pbr('sand', 0xc8bda5, 0.86, 0.02), wood: pbr('wood', 0x866a49, 0.82, 0.04),
    contBlue: pbr('blue', 0x5b7d95, 0.52, 0.34), contRed: pbr('red', 0x98584d, 0.54, 0.34), contOchre: pbr('ochre', 0xa98850, 0.54, 0.34),
  };
  for (const [k, list] of Object.entries(sets)) { M[k] = list; M[`${k}0`] = list[0]; }
  // 兼容旧键名：M.contBlue / M.contRed / M.contOchre 等变为材质数组，pickMat() 负责选变体；直接 mesh() 也自动处理
  M.hazard = mkMat('hazard', { map: (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#d2a028'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#1b2023'; for (let x = -64; x < 320; x += 44) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 22, 64); g.lineTo(x + 62, 0); g.lineTo(x + 40, 0); g.closePath(); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; reg('texture', 'act1:tex:hazard', t); return t;
  })(), roughness: 0.62, metalness: 0.18, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.steelDark = mkMat('steelDark', { color: 0x37434a, roughness: 0.48, metalness: 0.62, map: varTex.steel[2], normalMap: tex.steel.n, envMapIntensity: 1.1 });
  M.wallDark = mkMat('wallDark', { color: 0x5d696e, roughness: 0.70, metalness: 0.12, map: varTex.wall[1], normalMap: tex.wall.n });
  M.rock = mkMat('rock', { color: 0x657678, roughness: 0.92, metalness: 0.05, map: varTex.conc[1], normalMap: tex.conc.n, normalScale: new THREE.Vector2(0.8, 0.8) });
  M.rockDark = mkMat('rockDark', { color: 0x465659, roughness: 0.9, metalness: 0.06, map: varTex.conc[3], normalMap: tex.conc.n });
  M.rockWet = mkMat('rockWet', { color: 0x53696d, roughness: 0.32, metalness: 0.26, map: varTex.conc[0], normalMap: tex.conc.n, envMapIntensity: 1.35 });
  M.chalk = mkMat('chalk', { color: 0xeee6d6, roughness: 0.7, metalness: 0.02, map: varTex.sand[0], normalMap: tex.sand.n, emissive: 0x3a3a35, emissiveIntensity: 0.25 });
  M.chalkShade = mkMat('chalkShade', { color: 0xc4bcaa, roughness: 0.78, metalness: 0.02, map: varTex.sand[2] });
  M.caveCrystal = mkMat('caveCrystal', { color: 0x63cfe2, roughness: 0.25, metalness: 0.1, emissive: 0x2b93ac, emissiveIntensity: 1.1, transparent: true, opacity: 0.9 });
  M.gold = mkMat('gold', { color: 0xd8b25d, roughness: 0.26, metalness: 0.86, emissive: 0x4a3510, emissiveIntensity: 0.4, envMapIntensity: 1.5 });
  M.woodChest = mkMat('woodChest', { color: 0x6d5338, roughness: 0.62, metalness: 0.12, map: varTex.wood[0], normalMap: tex.sand.n });
  M.glass = mkMat('glass', { color: 0x273238, roughness: 0.16, metalness: 0.55, transparent: true, opacity: 0.55 });
  M.glassWarm = mkMat('glassWarm', { color: 0xffc56a, roughness: 0.3, metalness: 0.1, emissive: 0xffa23c, emissiveIntensity: 1.75, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  M.lampWarm = mkMat('lampWarm', { color: 0xffd28a, emissive: 0xffb04a, emissiveIntensity: 3.4, roughness: 0.3 });
  M.lampCool = mkMat('lampCool', { color: 0xd6edfa, emissive: 0x9fd4ef, emissiveIntensity: 2.6, roughness: 0.25 });
  M.lampAmber = mkMat('lampAmber', { color: 0xffc04a, emissive: 0xff9a22, emissiveIntensity: 2.2, roughness: 0.35 });
  M.lampRed = mkMat('lampRed', { color: 0xff5438, emissive: 0xff2a18, emissiveIntensity: 2.0, roughness: 0.35 });
  M.lampGreen = mkMat('lampGreen', { color: 0x6ff2a6, emissive: 0x2fd17a, emissiveIntensity: 1.6, roughness: 0.35 });
  M.water = mkMat('water', { color: 0x213c48, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.78, envMapIntensity: 1.6 });
  M.puddle = mkMat('puddle', { color: 0x294450, roughness: 0.05, metalness: 0.42, transparent: true, opacity: 0.55, envMapIntensity: 1.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  M.sea = mkMat('sea', { color: 0x35596a, roughness: 0.22, metalness: 0.25, transparent: true, opacity: 0.94, envMapIntensity: 1.3 });
  M.beam = mkMat('beam', { color: 0xffe2aa, emissive: 0xffc36a, emissiveIntensity: 1.3, transparent: true, opacity: 0.055, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  M.skyShaft = mkMat('skyShaft', { color: 0xd8ecf8, emissive: 0xaed6ee, emissiveIntensity: 1.0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  M.chevron = mkMat('chevron', { color: 0xffbf55, emissive: 0xff9f2f, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.3 });

  const pickMat = (mat, x = 0, y = 0, z = 0) => {
    if (!Array.isArray(mat)) return mat;
    const i = Math.abs(Math.floor(x * 0.37 + z * 0.61 + y * 0.19 + ACT1_SEED.length * 1.7)) % mat.length;
    return mat[i];
  };
  const regGeo = (label, geo) => { reg('geometry', `act1:geo:${label}`, geo); return geo; };
  let geoSeq = 0;
  const uvJitter = (geo, uvS, label) => {
    if (!uvS) return geo; const uv = geo.attributes.uv; if (!uv) return geo;
    const r = seedRng(`uv:${label}:${geoSeq++}`); const ox = r.next() * 7.3, oy = r.next() * 5.7;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvS[0] + ox, uv.getY(i) * uvS[1] + oy);
    uv.needsUpdate = true; return geo;
  };
  const addGeo = (label, geo, uvS = null) => { uvJitter(geo, uvS, label); regGeo(label, geo); return geo; };
  const mesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) => {
    const m = new THREE.Mesh(geo, pickMat(mat, x, y, z)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = false; m.receiveShadow = true; parent.add(m); return m;
  };
  const boxG = (label, w, h, d, uvS = null) => addGeo(label, new THREE.BoxGeometry(w, h, d), uvS);
  const boxMesh = (label, w, h, d, mat, x, y, z, uvS = null, ry = 0) => mesh(boxG(label, w, h, d, uvS || [Math.max(1, w / 4), Math.max(1, h / 4)]), mat, x, y, z, 0, ry, 0);
  const addCol = (x0, x1, z0, z1, y0, y1, tag = 'wall', kind = 'wall', map = true) => {
    const c = { type: 'box', x0, x1, z0, z1, y0, y1, tag }; colliders.push(c);
    if (map) mapRects.push({ kind, x0, x1, z0, z1 }); return c;
  };
  const addCircleCol = (cx, cz, r, y0, y1, tag = 'rock', kind = 'rock', map = true) => {
    const c = { type: 'circle', cx, cz, r, y0, y1, tag }; colliders.push(c);
    if (map) mapRects.push({ kind, x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r }); return c;
  };
  const solidBox = (label, w, h, d, mat, x, y, z, opts = {}) => {
    const m = boxMesh(label, w, h, d, mat, x, y, z, opts.uv, opts.ry || 0);
    if (opts.ry) m.rotation.y = opts.ry;
    if (!opts.noCol) { const hx = (opts.ry && Math.abs(Math.sin(opts.ry)) > 0.7) ? d / 2 : w / 2, hz = (opts.ry && Math.abs(Math.sin(opts.ry)) > 0.7) ? w / 2 : d / 2; addCol(x - hx, x + hx, z - hz, z + hz, Math.max(0, y - h / 2), y + h / 2, opts.tag || label, opts.mapKind || 'wall', opts.map !== false); }
    return m;
  };
  const wallH = (x0, x1, z, mat, h = 4.2, thick = 0.45, tag = 'wall', opts = {}) => {
    const w = x1 - x0, cx = (x0 + x1) / 2; const y0 = opts.y0 || 0, y1 = opts.y1 ?? h;
    const m = boxMesh(tag, w, y1 - y0, thick, mat, cx, (y0 + y1) / 2, z, [Math.max(1, w / 3), Math.max(1, (y1 - y0) / 3)]);
    if (opts.noCol !== true) addCol(x0, x1, z - thick / 2, z + thick / 2, y0, y1, tag, opts.mapKind || 'wall', opts.map !== false);
    return m;
  };
  const wallV = (x, z0, z1, mat, h = 4.2, thick = 0.45, tag = 'wall', opts = {}) => {
    const d = z1 - z0, cz = (z0 + z1) / 2; const y0 = opts.y0 || 0, y1 = opts.y1 ?? h;
    const m = boxMesh(tag, thick, y1 - y0, d, mat, x, (y0 + y1) / 2, cz, [Math.max(1, d / 3), Math.max(1, (y1 - y0) / 3)]);
    if (opts.noCol !== true) addCol(x - thick / 2, x + thick / 2, z0, z1, y0, y1, tag, opts.mapKind || 'wall', opts.map !== false);
    return m;
  };
  const signTex = (name, title, sub, accent = '#e9a43e') => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d');
    g.fillStyle = 'rgba(12,17,20,0.92)'; g.fillRect(0, 0, 1024, 320);
    g.strokeStyle = accent; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 300);
    g.fillStyle = accent; g.fillRect(48, 62, 12, 196);
    g.fillStyle = '#f0e9dc'; g.font = '900 112px "Microsoft YaHei","Noto Sans SC",sans-serif'; g.textBaseline = 'middle';
    g.fillText(title, 92, 140, 880);
    g.fillStyle = accent; g.font = '700 52px "Consolas","Noto Sans SC",monospace'; g.fillText(sub, 92, 244, 880);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; reg('texture', `act1:tex:sign:${name}`, t); return t;
  };
  const signMats = [];
  const addPlaneSign = (texMap, w, h, x, y, z, ry = 0, opacity = 1) => {
    const mat = mkMat(`signmat_${texMap.uuid}`, { map: texMap, transparent: true, opacity, roughness: 0.65, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x38352e, emissiveMap: texMap, emissiveIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
    signMats.push(mat); const g = addGeo('sign', new THREE.PlaneGeometry(w, h)); const m = mesh(g, mat, x, y, z, 0, ry, 0); m.renderOrder = 3; return m;
  };
  const pointLight = (x, y, z, color, intensity, dist, parent = root) => { const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, y, z); parent.add(l); return l; };
  // 地面错层统一规范：基础地面顶面 y=0；所有贴花/标线/水洼/光斑强制 y >= 0.03
  const LAYERS = { groundTop: 0, overlayMinY: 0.03, stainY: 0.046, puddleY: 0.072, glowY: 0.078 };
  const puddle = (x, z, w, d, yr = 0, y = LAYERS.puddleY) => {
    puddleZones.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    const g = addGeo('puddle', new THREE.PlaneGeometry(w, d)); const m = mesh(g, M.puddle, x, y, z, -Math.PI / 2, yr, 0); m.renderOrder = 2; return m;
  };
  // 程序化大块潮渍/脏污贴花（打破大面积地面的重复感）；y=0.046 高于地面且低于水洼，无共面
  const stainTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const r = seedRng('stain');
    g.clearRect(0, 0, 512, 512);
    for (let i = 0; i < 64; i++) {
      const x = 80 + r.next() * 352, y = 80 + r.next() * 352, rad = 18 + r.next() * 88;
      const gr = g.createRadialGradient(x, y, 2, x, y, rad);
      gr.addColorStop(0, `rgba(18,24,27,${(0.24 + r.next() * 0.26).toFixed(2)})`); gr.addColorStop(0.7, `rgba(22,28,30,${(0.08 + r.next() * 0.10).toFixed(2)})`); gr.addColorStop(1, 'rgba(20,26,28,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * (0.45 + r.next() * 0.5), r.next() * 3.14, 0, 6.283); g.fill();
    }
    for (let i = 0; i < 20; i++) { const x = 60 + r.next() * 392, y = 60 + r.next() * 392, rad = 10 + r.next() * 42; const gr = g.createRadialGradient(x, y, 1, x, y, rad); gr.addColorStop(0, `rgba(122,132,130,${(0.10 + r.next() * 0.12).toFixed(2)})`); gr.addColorStop(1, 'rgba(122,132,130,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; reg('texture', 'act1:tex:groundstain', t); return t;
  })();
  M.stain = mkMat('groundStain', { map: stainTex, transparent: true, opacity: 0.88, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  let stainSeq = 0;
  const groundStain = (x, z, w, d, ry = 0, y = null) => { const yy = y != null ? y : LAYERS.stainY + (stainSeq++ % 4) * 0.003; const g = addGeo('stain', new THREE.PlaneGeometry(w, d)); const m = mesh(g, M.stain, x, yy, z, -Math.PI / 2, ry, 0); m.renderOrder = 1; return m; };

  // ---------- 2. 天空、海面、远海白垩长明塔、雨幕（逐滴坐标遮蔽） ----------
  if (skyTex) { scene.background = skyTex; scene.backgroundIntensity = 1.02; } else scene.background = new THREE.Color(0x8aa2b0);
  let envRT = null;
  try {
    if (skyTex) {
      const pm = new THREE.PMREMGenerator(renderer); envRT = pm.fromEquirectangular(skyTex);
      scene.environment = envRT.texture; scene.environmentIntensity = 1.14;
      reg('worldOwn', 'act1:envRT', { uuid: 'act1-env-rt', dispose() { try { envRT.dispose(); } catch (e) { } } }); pm.dispose();
    }
  } catch (e) { console.warn('act1 env fail', e && e.message); }
  const FOG_COLOR = 0x8fa9b7;
  scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0052);
  const hemi = new THREE.HemisphereLight(0xd7e8f4, 0x6e7d85, 2.72); root.add(hemi);
  const ambient = new THREE.AmbientLight(0x9dbccc, 0.52); root.add(ambient);
  const sun = new THREE.DirectionalLight(0xe2d6c4, 1.95); sun.position.set(-46, 62, -28); root.add(sun);
  const fill = new THREE.DirectionalLight(0xa9c9e0, 1.28); fill.position.set(38, 28, 70); root.add(fill);
  const rim = new THREE.DirectionalLight(0xbfd5e2, 0.66); rim.position.set(15, 18, -70); root.add(rim);

  // 海面（覆盖到远海灯塔）
  {
    const g = addGeo('sea', new THREE.PlaneGeometry(680, 820, 1, 1), [1, 1]);
    const sea = mesh(g, M.sea, 150, -0.28, 290, -Math.PI / 2, 0, 0); sea.receiveShadow = false;
    boxMesh('west_dike', 28, 1.5, 470, M.wallDark, -44, 0.42, 180, [4, 44]);
    // 远处防波堤轮廓
    for (let i = 0; i < 6; i++) boxMesh('far_breakwater', 14 + i * 2, 2.4 + (i % 2), 20, M.wallDark, 118 + i * 24, 0.6, 380 - i * 12, [3, 4]);
  }
  // 官方原图“白垩长明塔”：远海巨构，位置推远 ~2.4×、整体同步放大，阶梯收腰/发光竖窗/灯室护栏/柔和渐隐光束
  const LIGHTHOUSE = { x: 74, z: 426, scale: 1.95, height: 112 };
  const lighthouse = new THREE.Group(); lighthouse.position.set(LIGHTHOUSE.x, -0.2, LIGHTHOUSE.z); root.add(lighthouse);
  {
    const gIsle = addGeo('lighthouse_isle', new THREE.CylinderGeometry(15, 22, 6.5, 12)); mesh(gIsle, M.rockDark, 0, 3.0, 0, 0, 0.2, 0, lighthouse);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; const g = addGeo('lighthouse_reef', new THREE.ConeGeometry(3.2 + (i % 3) * 1.4, 4.2 + (i % 2) * 2, 6)); mesh(g, M.rock, Math.cos(a) * (15 + (i % 3) * 2), 1.8, Math.sin(a) * (15 + (i % 3) * 2), 0, a, 0.16, lighthouse); }
    // 阶梯式收腰塔身：4 段逐渐收窄 + 竖向白垩肋
    const tiers = [[5.4, 4.5, 13, 11.2], [4.4, 3.65, 12, 23.6], [3.55, 2.9, 12, 36.4], [2.85, 2.35, 12, 48.8]];
    for (const [rb, rt, h, y] of tiers) {
      const g = addGeo('lighthouse_tier', new THREE.CylinderGeometry(rt, rb, h, 12)); mesh(g, M.chalk, 0, y, 0, 0, 0, 0, lighthouse);
      const ring = addGeo('lighthouse_ring', new THREE.CylinderGeometry(rt + 0.28, rt + 0.28, 0.55, 12)); mesh(ring, M.chalkShade, 0, y + h / 2, 0, 0, 0, 0, lighthouse);
    }
    // 飞扶壁 + 竖向白垩肋
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283; const px = Math.cos(a), pz = Math.sin(a);
      const g = addGeo('lighthouse_flybuttress', new THREE.BoxGeometry(0.5, 10.5, 0.7)); mesh(g, M.chalkShade, px * 5.4, 6.2, pz * 5.4, 0, -a + Math.PI / 2, 0.24, lighthouse);
      const g2 = addGeo('lighthouse_arch', new THREE.BoxGeometry(0.32, 8.2, 0.38)); mesh(g2, M.chalk, px * 0.55, 30, pz * 0.55, 0, -a, 0, lighthouse);
      const g3 = addGeo('lighthouse_spire', new THREE.ConeGeometry(0.55, 5.8, 5)); mesh(g3, M.chalk, px * 17.6, 6.2, pz * 17.6, 0, a, 0, lighthouse);
    }
    // 发光竖窗（各层环绕）
    for (let lv = 0; lv < 4; lv++) {
      const rr = [5.0, 4.05, 3.25, 2.52][lv], y = 19 + lv * 10.6;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283 + lv * 0.4; const g = addGeo('lighthouse_window', new THREE.BoxGeometry(0.42, 2.6, 0.18));
        mesh(g, M.glassWarm, Math.cos(a) * rr, y, Math.sin(a) * rr, 0, -a + Math.PI / 2, 0, lighthouse);
      }
    }
    // 顶层灯室 + 护栏 + 塔帽
    const gGal = addGeo('lighthouse_gallery', new THREE.CylinderGeometry(3.15, 2.45, 1.0, 12)); mesh(gGal, M.chalkShade, 0, 45.6, 0, 0, 0, 0, lighthouse);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; const pg = addGeo('lighthouse_railpost', new THREE.BoxGeometry(0.13, 1.05, 0.13)); mesh(pg, M.steelDark, Math.cos(a) * 3.0, 46.6, Math.sin(a) * 3.0, 0, 0, 0, lighthouse); }
    const rail = addGeo('lighthouse_railtop', new THREE.TorusGeometry(3.0, 0.075, 6, 24)); mesh(rail, M.steelDark, 0, 47.1, 0, Math.PI / 2, 0, 0, lighthouse);
    const gLantern = addGeo('lighthouse_lantern', new THREE.CylinderGeometry(2.05, 2.05, 3.4, 12)); mesh(gLantern, M.lampWarm, 0, 48.8, 0, 0, 0, 0, lighthouse);
    const gLampCap = addGeo('lighthouse_cap', new THREE.ConeGeometry(2.45, 2.2, 12)); mesh(gLampCap, M.chalkShade, 0, 51.6, 0, 0, 0, 0, lighthouse);
    const gSpire = addGeo('lighthouse_spire_top', new THREE.ConeGeometry(0.42, 4.6, 8)); mesh(gSpire, M.chalk, 0, 55.0, 0, 0, 0, 0, lighthouse);
    // 暖光核心 + 柔光晕
    const gCore = addGeo('lighthouse_glowcore', new THREE.SphereGeometry(1.6, 12, 10)); mesh(gCore, M.lampWarm, 0, 48.8, 0, 0, 0, 0, lighthouse);
    const haloMat = mkMat('lighthouseHalo', { color: 0xffd28a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(0.35, 'rgba(255,190,100,0.5)'); gr.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); reg('texture', 'act1:tex:lighthouseHalo', t); return t; })() });
    const haloMat2 = reg('material', 'act1:mat:lighthouseHaloSprite', new THREE.SpriteMaterial({ map: haloMat.map, color: 0xffcf88, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const halo = new THREE.Sprite(haloMat2); halo.scale.setScalar(18); halo.position.set(0, 48.8, 0); lighthouse.add(halo);
    // 柔和渐隐光束
    const beamPivot = new THREE.Group(); beamPivot.position.set(0, 48.8, 0); beamPivot.userData.spin = true; lighthouse.add(beamPivot);
    const beamGeo = addGeo('lighthouse_beam', new THREE.CylinderGeometry(9.5, 1.1, 92, 16, 1, true)); beamGeo.translate(0, -46, 0); beamGeo.rotateZ(Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, M.beam); beam.position.set(0, 0, 0); beamPivot.add(beam);
    const beam2 = new THREE.Mesh(beamGeo, M.beam); beam2.rotation.y = Math.PI; beamPivot.add(beam2);
    pointLight(0, 48.8, 0, 0xffcf88, 3.2, 90, lighthouse);
    lighthouse.scale.setScalar(LIGHTHOUSE.scale);
  }

  // 雨幕：每滴按自身世界 (x,z) 判断是否在顶棚遮蔽盒内；绝不再用“玩家在室内就全局隐藏雨线”
  const RAIN_N = 900;
  const rainRng = seedRng('rain');
  const rainX = new Float32Array(RAIN_N), rainZ = new Float32Array(RAIN_N), rainY = new Float32Array(RAIN_N), rainSpeed = new Float32Array(RAIN_N);
  const rainGeo = addGeo('rain', new THREE.BufferGeometry()); const rainPos = new Float32Array(RAIN_N * 6);
  for (let i = 0; i < RAIN_N; i++) {
    rainX[i] = (rainRng.next() - 0.5) * 68; rainZ[i] = (rainRng.next() - 0.5) * 68; rainY[i] = rainRng.next() * 26; rainSpeed[i] = 18 + rainRng.next() * 9;
    rainPos[i * 6] = rainX[i]; rainPos[i * 6 + 1] = rainY[i]; rainPos[i * 6 + 2] = rainZ[i];
    rainPos[i * 6 + 3] = rainX[i]; rainPos[i * 6 + 4] = rainY[i] + 0.55; rainPos[i * 6 + 5] = rainZ[i];
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3)); rainGeo.setDrawRange(0, RAIN_N * 2);
  const rainMat = reg('material', 'act1:mat:rain', new THREE.LineBasicMaterial({ color: 0xb8d0dd, transparent: true, opacity: 0.28, depthWrite: false, fog: true }));
  const rainLines = new THREE.LineSegments(rainGeo, rainMat); rainLines.frustumCulled = false; rainLines.renderOrder = 4; rainLines.visible = true; root.add(rainLines);
  const isRoofedAt = (x, z) => { for (const r of roofedBoxes) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true; return false; };
  // 顶棚遮蔽范围登记（TIDE·03 仓库 / 防雨走廊 / 左右海蚀洞窟 / 检查站雨棚）
  roofedBoxes.push(
    { id: 'checkpoint_canopy', x0: -9.6, x1: 9.6, z0: 0.2, z1: 10.6 },
    { id: 'tide03_warehouse', x0: -12.1, x1: 12.1, z0: 118.0, z1: 144.0 },
    { id: 'corridor', x0: -5.9, x1: 5.9, z0: 154.0, z1: 200.0 },
    { id: 'cave_left', x0: -24.2, x1: -0.6, z0: 200.0, z1: 240.0 },
    { id: 'cave_right', x0: 0.6, x1: 24.2, z0: 200.0, z1: 240.0 },
  );

  // ---------- 3. 落地式闸门：双柱 + 导轨 + 上梁槽位；开启时门板收进槽内，整组绝不悬空 ----------
  M.matBlack = mkMat('matBlack', { color: 0x0b0f12, roughness: 0.9, metalness: 0.1 });
  M.gateLocked = mkMat('gateLocked', { color: 0x2a2224, roughness: 0.55, metalness: 0.55, map: varTex.steel[1], emissive: 0x3a0c08, emissiveIntensity: 0.35 });
  const gateMake = (id, x0, x1, z0, z1, opts = {}) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const vert = w < d, W = vert ? d : w, H = opts.height || 3.8;
    const grp = new THREE.Group(); grp.name = `gate_${id}`; grp.position.set(cx, 0, cz); grp.rotation.y = vert ? Math.PI / 2 : 0; root.add(grp);
    const PW = Math.max(1.2, W - 0.9);
    // 双落地柱（y=0 起）+ 柱脚
    for (const sx of [-1, 1]) {
      const px = sx * (W / 2 - 0.21);
      mesh(boxG(`gate_pillar_${id}`, 0.42, H + 1.08, 0.58, [1, Math.max(1, H / 3)]), M.steelDark, px, (H + 1.08) / 2, 0, 0, 0, 0, grp);
      mesh(boxG('gate_pillar_foot', 0.62, 0.24, 0.78), M.wallDark, px, 0.12, 0, 0, 0, 0, grp);
      mesh(boxG('gate_pillar_cap', 0.52, 0.16, 0.68), M.hazard, px, H + 1.12, 0, 0, 0, 0, grp);
      // 静态落地柱碰撞
      if (!vert) addCol(cx + px - 0.23, cx + px + 0.23, cz - 0.31, cz + 0.31, 0, H + 1.08, `gate_pillar:${id}`, 'wall', false);
      else addCol(cx - 0.31, cx + 0.31, cz + px - 0.23, cz + px + 0.23, 0, H + 1.08, `gate_pillar:${id}`, 'wall', false);
    }
    // 双导轨（嵌在柱内侧，从地面到上梁槽位）
    for (const sx of [-1, 1]) mesh(boxG('gate_track', 0.10, H + 0.12, 0.16), M.steel, sx * (PW / 2 + 0.09), (H + 0.12) / 2 + 0.02, 0, 0, 0, 0, grp);
    // 上梁槽位（厚箱体，门板顶部始终藏在其内部）+ 上梁 + 顶盖
    mesh(boxG(`gate_slot_${id}`, W + 0.32, 0.62, 0.76, [2, 1]), M.steelDark, 0, H + 0.26, 0, 0, 0, 0, grp);
    mesh(boxG('gate_lintel', W + 0.7, 0.34, 0.82, [2, 1]), M.steelDark, 0, H + 0.82, 0, 0, 0, 0, grp);
    mesh(boxG('gate_lintel_top', W + 0.76, 0.08, 0.88), M.hazard, 0, H + 1.03, 0, 0, 0, 0, grp);
    // 警示灯（装在槽位正面）
    mesh(boxG('gate_lamp_house', 0.34, 0.26, 0.18), M.steelDark, 0, H + 0.34, 0.44, 0, 0, 0, grp);
    const lampMat = opts.lampMat || M.lampAmber;
    const lamp = mesh(new THREE.SphereGeometry(0.13, 10, 8), lampMat, 0, H + 0.34, 0.54, 0, 0, 0, grp);
    regGeo('gate_lamp_geo', lamp.geometry);
    // 门板：组原点在门板底部；scale.y 控制收进槽位，顶部位置固定藏在槽内
    const yTop = H + 0.15, bottomClosed = 0.05, H0 = yTop - bottomClosed;
    const panel = new THREE.Group(); panel.position.set(0, bottomClosed, 0); grp.add(panel);
    const addPanelMesh = (geo, mat, px, py, pz) => { const chosen = pickMat(mat, px, py, pz); const m = new THREE.Mesh(geo, chosen); m.position.set(px, py, pz); m.userData.gateOrigMat = chosen; panel.add(m); return m; };
    addPanelMesh(boxG(`gate_panel_${id}`, PW, H0, 0.18, [Math.max(1, PW / 2.5), Math.max(1, H0 / 2.5)]), M.steel, 0, H0 / 2, 0);
    // 横向加强筋 + 正面警示带（全部作为门板子节点，随收门一起缩放）
    for (let k = 1; k <= 4; k++) addPanelMesh(boxG('gate_rib', PW * 0.99, 0.08, 0.20), M.steelDark, 0, H0 * k / 5, 0.01);
    addPanelMesh(boxG('gate_hazard_front', PW * 0.9, 0.52, 0.04, [Math.max(1, PW / 1.5), 1]), M.hazard, 0, H0 * 0.44, 0.105);
    addPanelMesh(boxG('gate_hazard_back', PW * 0.9, 0.52, 0.04, [Math.max(1, PW / 1.5), 1]), M.hazard, 0, H0 * 0.44, -0.105);
    const collider = addCol(x0, x1, z0, z1, 0, H, `gate:${id}`, 'gate', false);
    const g = { id, group: grp, panel, lamp, collider, open: false, locked: false, openT: 0, targetOpen: 0, w, d, H, W, PW, H0, yTop, bottomClosed, vert, baseY: 0, targetY: 0,
      panelMeshes: panel.children.slice(), debug: { groupY: 0, pillars: 2, tracks: 2, slot: true, openMode: 'panel_retract_into_slot', panelTopFixed: yTop } };
    gates[id] = g; return g;
  };
  const applyGateVisual = (g) => {
    const t = g.openT; const bottom = THREE.MathUtils.lerp(g.bottomClosed, g.yTop - 0.44, t);
    g.panel.position.y = bottom; g.panel.scale.y = (g.yTop - bottom) / g.H0;
    g.lamp.material = g.locked ? M.lampRed : (g.open ? M.lampGreen : (g.panel.userData.defaultLamp || M.lampAmber));
    for (const m of g.panelMeshes) { if (g.locked) m.material = M.gateLocked; else if (m.userData.gateOrigMat) m.material = m.userData.gateOrigMat; }
  };
  const openGate = (id) => { const g = gates[id]; if (!g) return false; if (g.locked) return false; if (g.open) return false; g.open = true; g.targetOpen = 1; const i = colliders.indexOf(g.collider); if (i >= 0) colliders.splice(i, 1); return true; };
  const isGateOpen = (id) => !!(gates[id] && gates[id].open);
  const selectBranch = (side) => {
    const meta = world.meta;
    if (meta.branchChoice) return null;
    if (side !== 'left' && side !== 'right') return null;
    meta.branchChoice = side; meta.branchChosenAt = 'branch_choice';
    const other = side === 'left' ? 'right' : 'left';
    const entrySel = `gate_branch_entry_${side}`, entryOther = `gate_branch_entry_${other}`;
    const exitSel = `gate_branch_exit_${side}`, exitOther = `gate_branch_exit_${other}`;
    if (gates[entrySel]) { gates[entrySel].locked = false; openGate(entrySel); }
    for (const gid of [entryOther, exitOther]) { const g = gates[gid]; if (g) { g.locked = true; g.open = false; g.targetOpen = 0; applyGateVisual(g); } }
    for (const gid of [entrySel, exitSel]) if (gates[gid]) applyGateVisual(gates[gid]);
    return side;
  };

  // ---------- 4. 基础地面（错层：基座顶 -0.08；分区地面顶 0；所有贴花/水洼 >=0.03） ----------
  {
    const g = addGeo('base_ground_west', new THREE.BoxGeometry(96, 0.30, 350)); mesh(g, M.wallDark, 0, -0.23, 165);
    // 分区地面（互不重叠，顶面严格 y=0）
    const slab = (label, x0, x1, z0, z1, mat) => { const w = x1 - x0, d = z1 - z0; boxMesh(label, w, 0.18, d, mat, (x0 + x1) / 2, -0.09, (z0 + z1) / 2, [Math.max(1, w / 4), Math.max(1, d / 4)]); };
    slab('ground_checkpoint', -14, 14, 0, 32, M.conc);
    slab('ground_mod1', -18, 18, 32, 74, M.road);
    slab('ground_mod2', -18, 18, 74, 116, M.road);
    slab('ground_tide', -19, 19, 116, 154, M.conc);
    slab('ground_corridor', -5.4, 5.4, 154, 200, M.conc);
    slab('ground_branch_left', -24.5, -0.7, 200, 240, M.rockWet);
    slab('ground_branch_right', 0.7, 24.5, 200, 240, M.rockWet);
    slab('ground_merge', -30.5, 30.5, 240, 258.4, M.rockWet);
    // 码头：矩形前甲板顶 0.02 + 北侧大半圆 R=48 顶 0.021（共面区域错层，不 z-fight）
    boxMesh('pier_apron', 96, 0.34, 40, M.conc, 0, -0.15, 278.4, [24, 10]);
    const semi = new THREE.CircleGeometry(48, 48, Math.PI, Math.PI); // 旋转后覆盖北半圆 z=298.4..346.4
    addGeo('pier_semicircle', semi, null);
    const semiMesh = mesh(semi, M.conc, 0, 0.024, 298.4, -Math.PI / 2, 0, 0); semiMesh.receiveShadow = true;
    // 地面脏污贴花（大块，错层 y=0.046）
    groundStain(0, 20, 24, 30, 0.3); groundStain(0, 54, 30, 38, 1.8); groundStain(0, 96, 30, 38, 3.0);
    groundStain(0, 135, 34, 32, 2.2); groundStain(0, 177, 9, 42, 0.1); groundStain(-12, 220, 18, 34, 1.2); groundStain(12, 220, 18, 34, 2.4);
    groundStain(0, 250, 48, 16, 1.5); groundStain(-20, 278, 40, 30, 0.6); groundStain(22, 278, 40, 34, 2.2); groundStain(0, 312, 55, 48, 1.0);
  }

  // ---------- 5. 南部检查站（门头牌与闸门错开高度；暖灯加强） ----------
  const CP_Z = 32;
  {
    wallV(-14, 0, CP_Z, M.wall, 4.6, 0.55, 'cp_west'); wallV(14, 0, CP_Z, M.wall, 4.6, 0.55, 'cp_east');
    wallH(-14, -5.2, CP_Z, M.wall, 4.6, 0.55, 'cp_north_L'); wallH(5.2, 14, CP_Z, M.wall, 4.6, 0.55, 'cp_north_R');
    wallH(-14, -5.2, 0, M.wall, 4.2, 0.55, 'cp_south_L'); wallH(5.2, 14, 0, M.wall, 4.2, 0.55, 'cp_south_R');
    // 检查站雨棚（遮蔽盒对应 roofedBoxes checkpoint_canopy）
    boxMesh('cp_canopy', 18.6, 0.3, 9.6, M.roof, 0, 4.55, 5.4, [5, 3]);
    for (const x of [-8.4, 8.4]) for (const z of [1.2, 5.4, 9.4]) boxMesh('cp_canopy_post', 0.22, 4.4, 0.22, M.steelDark, x, 2.2, z);
    for (const x of [-5.4, 5.4]) boxMesh('cp_canopy_post', 0.26, 4.4, 0.26, M.steelDark, x, 2.2, 9.4);
    // 暖黄吊灯（检查站顶棚下）
    for (const [x, z] of [[-4.5, 4.0], [4.5, 4.0], [0, 7.8]]) {
      mesh(addGeo('bulb_warm_018', new THREE.SphereGeometry(0.18, 10, 8)), M.lampWarm, x, 3.95, z); pointLight(x, 3.7, z, 0xffbe70, 2.0, 13);
    }
    pointLight(0, 4.1, 24, 0xd8c9ad, 1.9, 20);
    // 哨所/沙袋/路障（左右错开）
    solidBox('cp_bunker_L', 4.6, 3.0, 4.4, M.wallDark, -10.2, 1.5, 12.8, { tag: 'cp_bunker', mapKind: 'bld' });
    boxMesh('cp_bunker_roof', 5.0, 0.35, 4.8, M.wall, -10.2, 3.15, 12.8);
    for (let i = 0; i < 3; i++) boxMesh('cp_sandbag_L', 2.4, 0.48, 0.8, M.sand, -5.8 - i * 0.15, 0.28 + i * 0.42, 12.2 - i * 0.18, [2, 1]);
    for (let i = 0; i < 2; i++) boxMesh('cp_sandbag_R', 2.4, 0.48, 0.8, M.sand, 10.6, 0.28 + i * 0.42, 19.8 - i * 0.2, [2, 1]);
    solidBox('cp_barrier_R', 2.8, 1.1, 1.0, M.wall, 6.6, 0.55, 17.2, { tag: 'cp_barrier', mapKind: 'cont' });
    // 检查站门头牌：装在南墙上方 y=4.9，大闸门（z=31.4）在 y≈4.8 的上梁，前后错开 ~1.5m 且高度略高
    addPlaneSign(signTex('sign_cp', '南部检查站', 'SOUTH CHECKPOINT · ASH-04'), 7.0, 2.15, 0, 5.35, -0.36, Math.PI);
    boxMesh('cp_sign_back', 7.3, 2.35, 0.16, M.steelDark, 0, 5.35, -0.24);
    gateMake('gate_checkpoint', -5.2, 5.2, 31.3, 31.8, { height: 4.1 });
    // 检查站出口两侧灯
    pointLight(-5.0, 4.0, 30.6, 0xffc178, 1.6, 12); pointLight(5.0, 4.0, 30.6, 0xffc178, 1.6, 12);
    puddle(-2, 6.5, 4.4, 2.6); puddle(4, 13, 3.2, 2.0); puddle(-1, 23, 4.5, 2.4); puddle(-8, 19, 2.6, 1.8); puddle(8, 26, 2.8, 1.8);
  }
  // 检查站→模块1 门洞过渡
  wallH(-18, -14, CP_Z, M.wall, 4.4, 0.55, 'transition_32_L', { noCol: true, map: false });
  wallH(14, 18, CP_Z, M.wall, 4.4, 0.55, 'transition_32_R', { noCol: true, map: false });
  wallV(-5, 29.8, CP_Z, M.wall, 4.2, 0.5, 'tunnel_cp_mod1_L'); wallV(5, 29.8, CP_Z, M.wall, 4.2, 0.5, 'tunnel_cp_mod1_R');

  // ---------- 6. 随机工业模块 A/B/C/D ----------
  const buildModuleShell = (seg, gateId) => {
    const { startZ: s, endZ: e, moduleId: m, name } = seg, cx = 0;
    wallV(-18, s, e, M.wall, 5.2, 0.55, `mod${m}_west`); wallV(18, s, e, M.wall, 5.2, 0.55, `mod${m}_east`);
    wallH(-18, -4.6, s, M.wall, 5.2, 0.55, `mod${m}_south_L`); wallH(4.6, 18, s, M.wall, 5.2, 0.55, `mod${m}_south_R`);
    wallH(-18, -4.6, e, M.wall, 5.2, 0.55, `mod${m}_north_L`); wallH(4.6, 18, e, M.wall, 5.2, 0.55, `mod${m}_north_R`);
    boxMesh('mod_sign_header', 9.4, 0.55, 0.68, M.steelDark, 0, 4.72, s + 0.05, [3, 1]);
    gateMake(gateId, -4.6, 4.6, e - 0.62, e - 0.07, { height: 4.05 });
    // 门头牌：改为挂在模块入口内侧西墙（z=s+6.5, x=-17.4, 面向 +X），与闸门、检查站牌完全错开，绝不叠穿
    addPlaneSign(signTex(`sign_mod${m}`, `${m} · ${name}`, `MODULE ${m} · INDUSTRIAL BAY`), 4.6, 1.45, -17.42, 3.15, s + 6.5, Math.PI / 2);
    boxMesh('mod_sign_plate', 0.10, 1.62, 4.9, M.steelDark, -17.62, 3.15, s + 6.5);
    // 基础冷白照明 + 暖光点缀
    pointLight(-8, 4.8, s + 12, 0xcfe2ee, 1.9, 19); pointLight(8, 4.8, e - 13, 0xffbe78, 1.9, 19);
    // 入口地面导向箭头（y=0.052 > 0.03）
    for (const zz of [s + 3.2, s + 6.4]) { boxMesh('mod_arrow', 0.5, 0.03, 1.2, M.chevron, 0, 0.052, zz, [1, 1]); }
    return { s, e };
  };
  const buildModuleA = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    // 集装箱阵列（两列错落，中间留 4.6m 主道与横向缺口）
    const cs = [
      [-10.6, s + 11, 6.2, 2.5, 2.55, M.contBlue, 0], [-10.2, s + 28, 6.2, 2.5, 2.55, M.contOchre, 0], [-10.5, s + 28, 6.0, 2.4, 2.4, M.contRed, 3],
      [10.6, s + 10, 6.2, 2.5, 2.55, M.contRed, 0], [10.4, s + 24, 6.2, 2.5, 2.55, M.contBlue, 0], [10.7, s + 35, 6.2, 2.5, 2.55, M.contOchre, 0],
      [-1.6, s + 19, 5.8, 2.4, 2.45, M.contOchre, 0], [1.8, s + 33, 5.8, 2.4, 2.45, M.contBlue, 0],
    ];
    for (const [x, z, w, d, h, mat, lift] of cs) {
      solidBox('modA_container', w, h, d, mat, x, h / 2 + lift, z, { tag: 'container', mapKind: 'cont', uv: [2, 1] });
      boxMesh('modA_cont_rib', w + 0.06, 0.12, 0.08, M.steelDark, x, h * 0.72 + lift, z + d / 2 + 0.03);
      boxMesh('modA_cont_rib', w + 0.06, 0.12, 0.08, M.steelDark, x, h * 0.32 + lift, z + d / 2 + 0.03);
    }
    for (let k = -2; k <= 2; k++) { boxMesh('modA_corrugation', 0.1, 2.55, 0.16, M.steelDark, -1.6 + 2.92, 1.3, s + 19 + k * 1.05); }
    for (const [x, z] of [[-7.8, s + 4.2], [7.8, s + 4.2], [-7.8, e - 12.5], [7.8, e - 12.5]]) solidBox('modA_crate', 1.4, 1.1, 1.4, M.wood, x, 0.55, z, { tag: 'crate', mapKind: 'cont' });
    for (const sx of [-16.5, 16.5]) boxMesh('modA_frame', 0.35, 6.2, 0.35, M.steelDark, sx, 3.1, e - 4);
    boxMesh('modA_frame', 33.2, 0.4, 0.45, M.steelDark, 0, 6.2, e - 4);
    boxMesh('modA_frame', 0.45, 0.55, 12, M.steelDark, 0, 5.7, e - 10);
    pointLight(-9, 4.8, s + 26, 0xffbe76, 1.5, 14); pointLight(9, 4.8, s + 8, 0xcfe2ee, 1.5, 14);
    puddle(-5.2, s + 8, 2.4, 1.8); puddle(5.6, s + 24, 3.2, 2.0); puddle(-6, e - 8, 2.0, 1.5); puddle(0.5, s + 14, 2.6, 1.6);
  };
  const buildModuleB = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    boxMesh('modB_hull_side', 1.1, 3.4, 22, M.warehouseDark, -12.2, 1.7, s + 22, [2, 6]);
    boxMesh('modB_hull_rib', 8.2, 0.45, 1.0, M.warehouse, -9.6, 3.1, s + 14, [3, 1]);
    boxMesh('modB_hull_rib', 8.2, 0.45, 1.0, M.warehouse, -9.6, 3.1, s + 21, [3, 1]);
    boxMesh('modB_hull_rib', 8.2, 0.45, 1.0, M.warehouse, -9.6, 3.1, s + 28, [3, 1]);
    solidBox('modB_hull_block', 7.0, 2.4, 18, M.wallDark, -11.5, 1.2, s + 22, { tag: 'modB_hull', mapKind: 'bld' });
    solidBox('modB_wing_wall', 4.2, 4.5, 20, M.wall, 13.4, 2.25, s + 22, { tag: 'modB_wall' });
    for (const zz of [s + 8, s + 34]) boxMesh('modB_crane_col', 0.5, 8.5, 0.5, M.steelDark, 12.4, 4.25, zz);
    boxMesh('modB_crane_beam', 0.7, 0.7, 34, M.steelDark, 12.4, 8.5, s + 21);
    boxMesh('modB_crane_arm', 18, 0.42, 0.42, M.steelDark, 4.5, 8.1, s + 20);
    boxMesh('modB_hook_cable', 0.08, 6.5, 0.08, M.steelDark, -3.4, 4.85, s + 20);
    boxMesh('modB_hook', 0.7, 0.5, 0.5, M.hazard, -3.4, 1.45, s + 20);
    // 金属栈板：顶面 0.135（底 0.06 > 地面 0，不与地面共面）
    for (let k = 0; k < 4; k++) boxMesh('modB_catwalk', 3.0, 0.15, 3.4, M.steel, 0, 0.135, s + 8 + k * 8.2, [1, 2]);
    for (const [x, z, w, d] of [[-7, s + 36, 4, 1.8], [7, s + 35, 3, 2], [7, s + 11, 2, 2]]) solidBox('modB_crate', w, 1.2, d, M.wood, x, 0.6, z, { tag: 'crate', mapKind: 'cont' });
    // 水面 y=0.055（盒高 0.05、顶 0.08；避开栈板区域）
    boxMesh('modB_water', 5.5, 0.05, 12, M.water, 6.2, 0.055, s + 18);
    puddle(-5, s + 12, 3, 1.9); puddle(4.8, s + 31, 3.6, 2.2);
    boxMesh('modB_beacon', 0.35, 0.35, 0.35, M.lampAmber, 12.4, 6.4, s + 10); pointLight(5, 6.6, s + 22, 0xd2e6f2, 1.9, 20); pointLight(-5, 3.2, s + 34, 0xffb35c, 1.5, 12);
  };
  const buildModuleC = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    for (let i = 0; i < 2; i++) {
      const x = -10.5 + i * 21;
      for (let z = s + 4; z < e - 2; z += 6) {
        // 枕木顶 0.045；钢轨底 0.045、顶 0.14（彻底错开地面 0 与彼此）
        boxMesh('modC_sleeper', 2.5, 0.03, 0.22, M.wood, x, 0.045, z - 2.3, [1, 1]); // 底 0.030 顶 0.060
        boxMesh('modC_rail', 0.13, 0.10, 5.2, M.steel, x - 0.9, 0.11, z); // 底 0.060 顶 0.160
        boxMesh('modC_rail', 0.13, 0.10, 5.2, M.steel, x + 0.9, 0.11, z);
      }
    }
    solidBox('modC_wagon1', 3.2, 2.7, 10.5, M.warehouseDark, -10.2, 1.65, s + 14, { tag: 'train', mapKind: 'cont', uv: [2, 4] });
    boxMesh('modC_wagon_roof', 3.3, 0.28, 10.4, M.roof, -10.2, 3.05, s + 14, [1, 4]);
    solidBox('modC_wagon2', 3.2, 2.7, 11.5, M.contOchre, 10.4, 1.65, s + 27, { tag: 'train', mapKind: 'cont', uv: [2, 4] });
    boxMesh('modC_wagon_roof2', 3.3, 0.28, 11.4, M.roof, 10.4, 3.05, s + 27, [1, 4]);
    boxMesh('modC_buffer', 3.4, 0.6, 0.5, M.hazard, 10.4, 0.4, s + 20.5); boxMesh('modC_buffer', 3.4, 0.6, 0.5, M.hazard, -10.2, 0.4, s + 6.5);
    for (const [x, z] of [[-4.6, s + 9], [4.6, s + 28], [-4.6, e - 8]]) {
      boxMesh('modC_signal_pole', 0.16, 3.8, 0.16, M.steelDark, x, 1.9, z);
      boxMesh('modC_signal_head', 0.42, 1.1, 0.32, M.steelDark, x, 3.55, z);
      boxMesh('modC_signal_lamp', 0.2, 0.2, 0.12, (z < s + 15 ? M.lampRed : M.lampAmber), x, 3.82, z + 0.17);
      pointLight(x, 3.2, z, z < s + 15 ? 0xff5a45 : 0xffb74a, 1.35, 11);
    }
    for (const [x, z] of [[-6.5, s + 30], [6.5, s + 10], [6.5, s + 35], [-14.5, s + 33]]) solidBox('modC_crate', 1.8, 1.15, 1.8, M.wood, x, 0.575, z, { tag: 'crate', mapKind: 'cont' });
    puddle(-4.5, s + 24, 3.2, 2); puddle(5.5, s + 6, 2.2, 1.4);
  };
  const buildModuleD = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    // 白垩台地：顶 0.035（高于地面 0，低 3.5cm 错层）；浅水洼顶 0.072
    boxMesh('modD_chalk_floor', 14, 0.035, 34, M.sand, 0, 0.0195, s + 21, [3, 8]); // 底 0.002 顶 0.037
    boxMesh('modD_shallow1', 5.0, 0.028, 7.0, M.water, 2.2, 0.058, s + 13); // 顶 0.072
    boxMesh('modD_shallow2', 4.2, 0.028, 6.0, M.water, -3.6, 0.058, s + 29);
    const chalkPillars = [[-11, s + 10, 1.8], [-12.5, s + 23, 2.3], [11.6, s + 14, 2.0], [12.2, s + 30, 1.7], [-9.5, s + 35, 1.5], [9.6, s + 36, 1.9]];
    for (const [x, z, r] of chalkPillars) {
      const g1 = addGeo('modD_pillar', new THREE.CylinderGeometry(r * 0.55, r, 4.8, 7)); mesh(g1, M.chalk, x, 2.4, z);
      addCircleCol(x, z, r * 0.7, 0, 4.8, 'chalk_pillar'); const g2 = addGeo('modD_pillar_cap', new THREE.ConeGeometry(r * 0.68, 1.6, 7)); mesh(g2, M.chalkShade, x + 0.2, 5.5, z - 0.1);
    }
    for (const [x, z, sc] of [[-6.4, s + 7, 1.0], [6.8, s + 20, 1.2], [-6.2, s + 27, 0.8], [5.8, s + 33, 1.0], [0.2, s + 39, 0.9]]) {
      const g = addGeo('modD_chalk_chunk', new THREE.IcosahedronGeometry(0.85, 0)); const m = mesh(g, M.chalkShade, x, 0.45 * sc, z, 0.4, x, 0.2); m.scale.set(sc, sc * 0.62, sc * 1.2);
    }
    for (let i = 0; i < 5; i++) boxMesh('modD_rib', 0.15, 1.7, 0.15, M.chalkShade, -6 + i * 3, 0.85, s + 37.5, [1, 1], 0.3);
    pointLight(0, 4.2, s + 21, 0xcfe4f0, 1.8, 20); pointLight(-7, 2.6, s + 10, 0xffbf7a, 1.3, 10);
    puddle(-2, s + 8, 2.6, 1.6); puddle(5, s + 26, 2.8, 1.8);
  };
  const seg1 = layout.segments.find(s => s.id === 'mod1'); const seg2 = layout.segments.find(s => s.id === 'mod2');
  const builders = { A: buildModuleA, B: buildModuleB, C: buildModuleC, D: buildModuleD };
  builders[seg1.moduleId](seg1, 'gate_mod1'); builders[seg2.moduleId](seg2, 'gate_mod2');
  // 模块2→TIDE 过渡墙
  wallH(-19, -18, 116, M.wall, 4.6, 0.55, 'transition_116_L', { noCol: true, map: false }); wallH(18, 19, 116, M.wall, 4.6, 0.55, 'transition_116_R', { noCol: true, map: false });
  wallH(-18, -5.2, 116, M.wall, 4.6, 0.55, 'tide_front_wing_L'); wallH(5.2, 18, 116, M.wall, 4.6, 0.55, 'tide_front_wing_R');
  wallV(-5, 115.4, 118, M.wall, 4.6, 0.5, 'tunnel_mod2_tide_L'); wallV(5, 115.4, 118, M.wall, 4.6, 0.5, 'tunnel_mod2_tide_R');

  // ---------- 7. TIDE·03 号仓：原壳保留 + 南双入仓门/东出口/北闸 + 填肉 + 潮汐宝藏箱 ----------
  {
    // 外院围墙 x ±19 z116..154；北墙中间留 10m 供 gate_tide
    wallV(-19, 116, 154, M.wall, 4.5, 0.55, 'tide_west_outer'); wallV(19, 116, 154, M.wall, 4.5, 0.55, 'tide_east_outer');
    wallH(-19, -5.2, 154, M.wall, 4.5, 0.55, 'tide_north_outer_L'); wallH(5.2, 19, 154, M.wall, 4.5, 0.55, 'tide_north_outer_R');
    gateMake('gate_tide', -5.2, 5.2, 153.3, 153.85, { height: 4.2 });
    // 过渡北口到走廊 5.2→5.4 的封边
    wallH(-5.4, -5.2, 153.5, M.wall, 4.4, 0.35, 'tide_cor_door_L', { noCol: true, map: false }); wallH(5.2, 5.4, 153.5, M.wall, 4.4, 0.35, 'tide_cor_door_R', { noCol: true, map: false });

    // 仓库本体 24×26×8.2（x±12 z118..144）
    wallV(-12, 118, 144, M.warehouse, 8.2, 0.5, 'tide_west'); // 西墙
    // 东墙留 z129..133 东门洞
    wallV(12, 118, 129.2, M.warehouse, 8.2, 0.5, 'tide_east_S'); wallV(12, 132.8, 144, M.warehouse, 8.2, 0.5, 'tide_east_N');
    boxMesh('tide_east_header', 0.52, 3.0, 3.8, M.warehouse, 12, 6.7, 131, [1, 2]); // 门洞上方过梁（y5.2..8.2，不挡门）
    gateMake('gate_tide_exit', 11.68, 12.32, 129.2, 132.8, { height: 5.15 });
    // 北墙 + 高窗
    wallH(-12, 12, 144, M.warehouse, 8.2, 0.5, 'tide_north_wall');
    for (const wx of [-8.5, -4.2, 0, 4.2, 8.5]) { boxMesh('tide_win_n_frame', 2.4, 1.55, 0.18, M.steelDark, wx, 5.85, 143.63); boxMesh('tide_win_n_glass', 2.1, 1.25, 0.12, M.glass, wx, 5.85, 143.5); }
    // 南墙：中间门洞 -5.6..-0.8 / 0.8..5.6（下方由双入仓门关闭；上方过梁）
    wallH(-12, -5.6, 118, M.warehouse, 5.2, 0.5, 'tide_south_L'); wallV(0, 117.75, 118.25, M.warehouse, 5.2, 1.4, 'tide_south_mid');
    wallH(5.6, 12, 118, M.warehouse, 5.2, 0.5, 'tide_south_R');
    boxMesh('tide_south_header', 24, 3.0, 0.52, M.warehouse, 0, 6.7, 118, [8, 2]); // y5.2..8.2
    // BUILD 68.1：南入口双门（上一区清完即开 → 入仓触发守仓战 → 室内清完且开箱才开东门/北闸）
    gateMake('gate_tide_entry_L', -5.6, -0.8, 117.66, 118.34, { height: 5.15 });
    gateMake('gate_tide_entry_R', 0.8, 5.6, 117.66, 118.34, { height: 5.15 });
    // 东侧卸货暖光小走廊（x12..19）与围栏门框
    boxMesh('tide_east_canopy', 6.6, 0.22, 26, M.roof, 15.65, 4.35, 132, [3, 8]);
    for (const zz of [120, 127, 135, 143]) boxMesh('tide_east_canopy_post', 0.22, 4.3, 0.22, M.steelDark, 18.45, 2.15, zz);
    // 屋顶（错层，不与其他面共面）
    boxMesh('tide_roof', 25.4, 0.32, 27.2, M.roof, 0, 8.36, 131, [8, 8]);
    boxMesh('tide_roof_ridge', 25.6, 0.16, 0.5, M.steelDark, 0, 8.6, 131);
    // 室内钢结构桁架
    for (const zz of [121.5, 127.5, 133.5, 139.5]) {
      boxMesh('tide_truss', 23.4, 0.26, 0.26, M.steelDark, 0, 8.02, zz, [6, 1]);
      for (const sx of [-11.4, 11.4]) boxMesh('tide_truss_col', 0.28, 8.0, 0.28, M.steelDark, sx, 4.0, zz);
    }
    // TIDE·03 门头牌：南面大牌（高度 y=7.25，完全避开双门及上梁）
    boxMesh('tide_sign_back', 8.6, 1.7, 0.16, M.steelDark, 0, 7.25, 117.62);
    addPlaneSign(signTex('sign_tide', 'TIDE·03', '潮汐仓储 · TIDAL DEPOT 03', '#e0a458'), 8.3, 1.55, 0, 7.25, 117.50, Math.PI);
    addPlaneSign(signTex('sign_tide_inner', 'TIDE·03 · 守仓区', '清空两波守军 · 开启东侧潮汐宝藏箱'), 6.2, 1.2, 0, 6.35, 143.42, Math.PI);

    // 室内强照明：4 暖 + 2 冷白 + 吊灯实体
    const lampDefs = [[-5, 6.6, 126, 0xffbf76, 3.0, 19], [5, 6.6, 126, 0xffbf76, 3.0, 19], [-5, 6.6, 136, 0xffc27e, 3.1, 19], [5, 6.6, 136, 0xffc27e, 3.1, 19], [0, 7.1, 130, 0xd8ebf6, 2.2, 20], [0, 7.1, 140, 0xd8ebf6, 2.0, 20]];
    for (const [x, y, z, col, inten, dist] of lampDefs) {
      pointLight(x, y, z, col, inten, dist);
      boxMesh('tide_lamp_shade', 1.8, 0.14, 0.42, M.steelDark, x, y + 0.8, z); boxMesh('tide_lamp_tube', 1.5, 0.10, 0.18, col === 0xffbf76 || col === 0xffc27e ? M.lampWarm : M.lampCool, x, y + 0.65, z);
      boxMesh('tide_lamp_cable', 0.04, 0.7, 0.04, M.steelDark, x, y + 1.2, z);
    }
    // 东侧卸货走廊暖灯 + 北院灯（照亮出口路线）
    pointLight(15.5, 3.9, 126, 0xffbe72, 2.2, 14); pointLight(15.5, 3.9, 138, 0xffbe72, 2.2, 14);
    for (const zz of [125, 137]) { boxMesh('tide_east_lamp', 0.34, 0.16, 1.2, M.lampWarm, 15.7, 4.1, zz); }
    pointLight(-5, 4.0, 149, 0xffc078, 2.2, 16); pointLight(5, 4.0, 149, 0xffc078, 2.2, 16);
    for (const xx of [-5.0, 5.0]) { boxMesh('tide_yard_pole', 0.16, 4.2, 0.16, M.steelDark, xx, 2.1, 150.2); boxMesh('tide_yard_lamp', 0.42, 0.2, 0.42, M.lampWarm, xx, 4.25, 150.2); }

    // 室内掩体填充：货架 / 木箱 / 叉车 / 油桶（全部避开中央主道与门洞）
    const shelf = (x, z, w, d, h, ry = 0) => {
      solidBox('tide_shelf', w, h, d, M.steelDark, x, h / 2, z, { tag: 'shelf', mapKind: 'bld', ry });
      for (let lv = 1; lv <= 3; lv++) boxMesh('tide_shelf_board', w - 0.08, 0.08, d - 0.04, M.wood, x, lv * h / 4, z, [2, 1], ry);
      // 架上货箱
      for (let k = 0; k < 3; k++) { const oz = z - d * 0.3 + k * d * 0.3; boxMesh('tide_shelf_crate', Math.max(.5, w - 0.28), 0.55, Math.min(1.1, d * 0.26), k % 2 ? M.wood : M.warehouseDark, x, h / 2 + 0.28 + (lvNo(k) * 0.2), oz, [1, 1], ry); }
    };
    function lvNo(k) { return k; }
    shelf(-11.15, 123.5, 0.85, 4.2, 3.6); shelf(-11.15, 130.2, 0.85, 4.2, 3.6); shelf(-11.15, 137.2, 0.85, 5.0, 3.6); shelf(-11.15, 142.0, 0.85, 2.2, 2.6);
    // 靠北墙货架（x -7..1, 留出东侧过道 4..12）
    solidBox('tide_shelf_north', 6.4, 3.4, 0.9, M.steelDark, -3.2, 1.7, 143.1, { tag: 'shelf', mapKind: 'bld' });
    for (let lv = 1; lv <= 3; lv++) { boxMesh('tide_shelf_nboard', 6.2, 0.08, 0.86, M.wood, -3.2, lv * 0.85, 143.08); for (let k = 0; k < 4; k++) boxMesh('tide_shelf_ncrate', 1.1, 0.55, 0.62, k % 2 ? M.wood : M.warehouseDark, -5.7 + k * 1.55, lv * 0.85 + 0.32, 143.0); }
    // 木箱堆
    const crates = [[-8.2, 121.3, 1.8, 1.5, 1.5], [-8.0, 127.0, 1.5, 1.2, 1.25], [-4.9, 136.8, 1.8, 1.6, 1.45], [4.7, 141.0, 1.9, 1.7, 1.5], [-7.0, 139.8, 1.4, 1.4, 1.2], [10.2, 121.5, 1.7, 1.5, 1.4], [1.6, 121.5, 1.5, 1.3, 1.2]];
    for (const [x, z, w, d, h] of crates) { solidBox('tide_crate', w, h, d, M.wood, x, h / 2, z, { tag: 'crate', mapKind: 'cont' }); boxMesh('tide_crate_edge', w + 0.06, 0.10, d + 0.06, M.steelDark, x, h * 0.7, z); }
    solidBox('tide_crate_stack', 1.6, 1.1, 1.5, M.warehouseDark, -4.9, 2.0, 136.8, { tag: 'crate', mapKind: 'cont' });
    // 叉车（(6.6,124.6)）
    {
      const fx = 6.6, fz = 124.6;
      solidBox('tide_forklift_body', 1.5, 1.15, 2.5, M.chevron, fx, 0.82, fz, { tag: 'forklift', mapKind: 'cont' });
      boxMesh('tide_forklift_cab', 1.3, 0.2, 1.3, M.steelDark, fx, 2.25, fz + 0.35); boxMesh('tide_forklift_post', 0.12, 1.4, 0.12, M.steelDark, fx - 0.55, 1.6, fz + 0.85); boxMesh('tide_forklift_post', 0.12, 1.4, 0.12, M.steelDark, fx + 0.55, 1.6, fz + 0.85); boxMesh('tide_forklift_seat', 0.65, 0.55, 0.7, M.matBlack, fx, 1.55, fz + 0.25);
      boxMesh('tide_forklift_mast', 0.18, 2.9, 0.22, M.steelDark, fx - 0.45, 1.55, fz - 1.35); boxMesh('tide_forklift_mast', 0.18, 2.9, 0.22, M.steelDark, fx + 0.45, 1.55, fz - 1.35);
      boxMesh('tide_forklift_fork', 0.16, 0.10, 1.7, M.steel, fx - 0.35, 0.22, fz - 2.2); boxMesh('tide_forklift_fork', 0.16, 0.10, 1.7, M.steel, fx + 0.35, 0.22, fz - 2.2);
      for (const [ox, oz] of [[-0.84, -0.8], [0.84, -0.8], [-0.84, 0.8], [0.84, 0.8]]) { const wg = addGeo('tide_forklift_wheel', new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12)); mesh(wg, M.matBlack, fx + ox, 0.42, fz + oz, 0, 0, Math.PI / 2); }
      addCol(fx - 0.95, fx + 0.95, fz - 2.9, fz + 1.4, 0, 2.4, 'forklift', 'cont');
      mesh(addGeo('bulb_amber_013', new THREE.SphereGeometry(0.13, 8, 6)), M.lampAmber, fx + 0.5, 2.2, fz - 0.4);
    }
    // 油桶群（圆桶 + 圆碰撞）
    const drums = [[-2.4, 141.8], [-1.4, 142.3], [-2.0, 140.5], [7.8, 121.9], [8.8, 122.2], [1.9, 138.4], [1.0, 139.4], [-9.2, 132.6], [-8.8, 133.7]];
    for (let i = 0; i < drums.length; i++) {
      const [dx, dz] = drums[i]; const dg = addGeo('tide_drum', new THREE.CylinderGeometry(0.44, 0.44, 1.18, 12)); mesh(dg, i % 3 === 0 ? M.contRed : (i % 3 === 1 ? M.contOchre : M.contBlue), dx, 0.59, dz);
      const rg = addGeo('tide_drum_ring', new THREE.TorusGeometry(0.45, 0.045, 5, 12)); mesh(rg, M.steelDark, dx, 0.82, dz, Math.PI / 2); mesh(rg, M.steelDark, dx, 0.34, dz, Math.PI / 2);
      addCircleCol(dx, dz, 0.5, 0, 1.2, 'drum', 'cont');
    }
    // 东侧暖光下的必开「潮汐武器/宝藏箱」占位交互
    const chestGroup = new THREE.Group(); chestGroup.position.set(9.05, 0, 137.9); chestGroup.name = 'TIDE_TREASURE_CHEST'; root.add(chestGroup);
    { const pm = boxMesh('chest_plinth2', 2.3, 0.16, 1.9, M.steelDark, 0, 0.10, 0, [1, 1]); root.remove(pm); chestGroup.add(pm); }
    const base = new THREE.Mesh(boxG('chest_base', 1.45, 0.78, 1.02, [1, 1]), M.woodChest); base.position.set(0, 0.57, 0); chestGroup.add(base);
    for (const bx of [-0.62, 0.62]) { const b = new THREE.Mesh(boxG('chest_band', 0.14, 0.82, 1.06), M.gold); b.position.set(bx, 0.58, 0); chestGroup.add(b); }
    const lock = new THREE.Mesh(boxG('chest_lock', 0.30, 0.34, 0.10), M.gold); lock.position.set(0, 0.66, 0.54); chestGroup.add(lock);
    const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.96, -0.51); chestGroup.add(lidPivot);
    const lid = new THREE.Mesh(boxG('chest_lid', 1.48, 0.30, 1.04, [1, 1]), M.woodChest); lid.position.set(0, 0.14, 0.52); lidPivot.add(lid);
    for (const bx of [-0.62, 0.62]) { const b = new THREE.Mesh(boxG('chest_lid_band', 0.14, 0.33, 1.07), M.gold); b.position.set(bx, 0.14, 0.52); lidPivot.add(b); }
    const innerGlow = new THREE.Mesh(addGeo('chest_inner_glow', new THREE.PlaneGeometry(1.2, 0.82)), M.lampWarm); innerGlow.rotation.x = -Math.PI / 2; innerGlow.position.set(0, 0.985, 0); chestGroup.add(innerGlow); innerGlow.visible = false;
    // 宝箱上方暖色光柱 + 独立点光
    const shaftMat = mkMat('chestShaft', { color: 0xffd28a, emissive: 0xffb75c, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    const shaft = new THREE.Mesh(addGeo('chest_shaft', new THREE.CylinderGeometry(0.55, 1.35, 3.2, 12, 1, true)), shaftMat); shaft.position.set(0, 2.6, 0); chestGroup.add(shaft);
    const chestLight = pointLight(9.05, 3.2, 137.9, 0xffcb76, 2.8, 9.5);
    boxMesh('tide_chest_sign', 2.4, 0.5, 0.12, M.steelDark, 9.05, 4.6, 143.55);
    addPlaneSign(signTex('sign_chest', '潮汐宝藏箱', 'TIDAL CACHE · 必开', '#ffcf7a'), 2.6, 0.86, 9.05, 4.6, 143.44, Math.PI);
    addCol(8.2, 9.9, 137.2, 138.6, 0, 1.15, 'tide_chest', 'cont', false);
    var chestRefs = { group: chestGroup, lidPivot, innerGlow, light: chestLight, shaft, opened: false, openT: 0, x: 9.05, z: 137.9 };
  }
  const chestState = { x: 9.05, z: 137.9, opened: false, openT: 0, refs: chestRefs };
  const openChest = () => { if (chestState.opened) return false; chestState.opened = true; chestRefs.opened = true; return true; };

  // ---------- 8. 临海防雨补给走廊（拉长至 46m：z154→200；暖灯/工作台/无线电/储物箱分段布置） ----------
  const COR = { x0: -5.0, x1: 5.0, z0: 154, z1: 200 };
  {
    wallV(-5.0, COR.z0, COR.z1, M.wall, 4.4, 0.45, 'corridor_west_wall');
    // 西墙工业管线与电箱
    for (const yy of [0.8, 1.25, 3.55]) boxMesh('corridor_pipe', 0.12, 0.12, 44.6, M.steelDark, -4.65, yy, 177, [12, 1]);
    for (const zz of [160, 171, 182, 193]) { boxMesh('corridor_conduit', 0.10, 3.4, 0.10, M.steelDark, -4.66, 2.0, zz); boxMesh('corridor_fusebox', 0.22, 0.66, 0.55, M.steelDark, -4.6, 2.45, zz + 0.45); }
    // 东侧半开放护栏（可看海 + 雨）
    for (let z = 155.2; z <= 199; z += 4.4) {
      boxMesh('corridor_post', 0.16, 4.35, 0.16, M.steelDark, 5.02, 2.17, z);
      boxMesh('corridor_knee', 0.10, 0.10, 4.4, M.steelDark, 5.08, 0.62, z + 2.2);
      boxMesh('corridor_rail', 0.10, 0.10, 4.4, M.steel, 5.08, 1.12, z + 2.2);
      boxMesh('corridor_beam', 0.14, 0.16, 4.5, M.steelDark, 5.04, 4.25, z + 2.2);
      boxMesh('corridor_brace', 4.4, 0.14, 0.16, M.steelDark, 0.0, 4.38, z + 2.2);
    }
    addCol(4.82, 5.25, COR.z0, COR.z1, 0, 1.25, 'corridor_rail_east', 'wall', false);
    // 铁皮顶棚 + 木板/桁架（roof z154-200 对应 roofedBoxes.corridor）
    boxMesh('corridor_roof', 11.6, 0.22, 46.6, M.roof, 0, 4.52, 177, [5, 18]);
    for (let z = 155.5; z <= 199; z += 5.4) boxMesh('corridor_rafter', 10.6, 0.18, 0.22, M.steelDark, 0, 4.22, z);
    // 7 盏暖黄工业吊灯（分段均匀，照亮整条 46m 走廊）
    const lampZ = [158.2, 164.6, 171.0, 177.4, 183.8, 190.2, 196.2];
    for (let i = 0; i < lampZ.length; i++) {
      const zz = lampZ[i], lx = i % 2 === 0 ? -1.5 : -1.2;
      const bulbGeo = addGeo('corridor_bulb', new THREE.SphereGeometry(0.16, 10, 8)); mesh(bulbGeo, M.lampWarm, lx, 3.74, zz);
      const shadeGeo = addGeo('corridor_shade', new THREE.ConeGeometry(0.42, 0.34, 10, 1, true)); mesh(shadeGeo, M.steelDark, lx, 3.96, zz, 0, 0, 0);
      boxMesh('corridor_cord', 0.035, 0.5, 0.035, M.steelDark, lx, 4.16, zz);
      pointLight(lx, 3.6, zz, 0xffb55e, 2.45, 14.5);
    }
    // 工作台 + 老式无线电 ×3（参考官方原图：木桌、军绿箱、暖黄灯泡、右侧海雾灯塔）
    const benches = [{ z: 162.6, radio: true }, { z: 175.2, radio: true }, { z: 188.4, radio: true }];
    for (const b of benches) {
      const bx = -4.05;
      solidBox('corridor_bench_top', 1.75, 0.14, 3.7, M.wood, bx, 0.93, b.z, { tag: 'bench', mapKind: 'cont', uv: [2, 1] });
      solidBox('corridor_bench_legs', 1.55, 0.86, 3.3, M.steelDark, bx, 0.45, b.z, { tag: 'bench', mapKind: 'cont' });
      // 军绿储物箱 + 工具
      solidBox('corridor_toolbox', 0.65, 0.42, 0.95, M.warehouseDark, bx + 0.38, 1.21, b.z - 1.05, { tag: 'bench_tool', map: false });
      solidBox('corridor_toolbox2', 0.6, 0.38, 0.8, M.warehouseDark, bx + 0.35, 1.19, b.z + 0.9, { tag: 'bench_tool', map: false });
      // 无线电
      const rz = b.z - 0.25;
      solidBox('corridor_radio_body', 0.62, 0.48, 0.86, M.wallDark, bx + 0.15, 1.25, rz, { tag: 'radio', map: false });
      boxMesh('corridor_radio_panel', 0.05, 0.28, 0.62, M.lampAmber, bx + 0.48, 1.28, rz, [1, 1]);
      boxMesh('corridor_radio_knob', 0.07, 0.08, 0.08, M.steel, bx + 0.52, 1.18, rz - 0.26);
      boxMesh('corridor_radio_knob', 0.07, 0.08, 0.08, M.steel, bx + 0.52, 1.18, rz + 0.26);
      boxMesh('corridor_radio_antenna', 0.035, 1.5, 0.035, M.steelDark, bx - 0.05, 2.22, rz + 0.32);
      pointLight(bx + 0.62, 1.35, rz, 0xffa94a, 0.7, 5);
    }
    // 沿途储物箱/油布桶（靠东侧护栏与西墙，不挡中央 4.5m 通道）
    const stores = [['corridor_crate', 4.15, 157.3, 1.5, 1.1], ['corridor_crate', 4.1, 167.4, 1.6, 1.25], ['corridor_crate', 4.15, 180.6, 1.45, 1.0], ['corridor_crate', 4.15, 193.6, 1.6, 1.2], ['corridor_crate', -4.15, 170.2, 1.3, 1.15], ['corridor_crate', -4.15, 182.4, 1.3, 1.1], ['corridor_crate', -4.15, 194.4, 1.4, 1.2]];
    for (let i = 0; i < stores.length; i++) { const [, cx, cz, w, h] = stores[i]; solidBox('corridor_crate', w, h, w, i % 2 ? M.wood : M.warehouseDark, cx, h / 2, cz, { tag: 'crate', mapKind: 'cont' }); }
    // 西墙牌子（高度 3.05，位于工作台上方、吊灯之间）
    boxMesh('corridor_sign_back', 0.10, 1.3, 4.2, M.steelDark, -4.73, 3.05, 158.2);
    addPlaneSign(signTex('sign_corridor', '临海补给走廊', 'RAIN SHELTER · SAFE ZONE · 46m', '#e7b25c'), 3.9, 1.1, -4.64, 3.05, 158.2, Math.PI / 2);
    // 地面导向标线（顶 0.052）
    for (let z = 156.6; z < 199; z += 3.8) boxMesh('corridor_floor_tick', 0.7, 0.014, 1.4, M.chevron, 0, 0.045, z, [1, 1]);
    groundStain(0, 163, 8.4, 15, 0.3); groundStain(0, 181, 8.4, 22, 1.9);
    puddle(1.4, 160.2, 3.2, 2.0); puddle(-1.2, 168.4, 3.6, 2.2); puddle(1.8, 177.6, 3.0, 1.9); puddle(-0.8, 186.2, 3.4, 2.1); puddle(1.2, 194.8, 3.0, 2.0);
    roofZones.push({ x0: -5.9, x1: 5.9, z0: COR.z0, z1: COR.z1 });
  }

  // ---------- 9. 双门海蚀溶洞（左：潮蚀窄窟 / 近战突袭；右：穹顶海窟 / 开阔远距） ----------
  const BR0 = 200, BR1 = 240;
  const rockBoulder = (label, x, z, r, h, mat, mapCol = true) => {
    const g = addGeo(label, new THREE.IcosahedronGeometry(r, 1));
    const m = mesh(g, mat, x, h * 0.42, z, 0.2, (x * 1.13 + z * 0.71) % 3.1, 0.15); m.scale.set(1, h / (r * 1.35), 0.92);
    if (mapCol) addCircleCol(x, z, r * 0.82, 0, h, label, 'rock');
    else addCircleCol(x, z, r * 0.82, 0, h, label, 'rock', false);
    return m;
  };
  const rockColumn = (label, x, z, r, h, mat) => {
    const g = addGeo(label, new THREE.CylinderGeometry(r * 0.72, r * 1.08, h, 8));
    mesh(g, mat, x, h / 2, z, 0, (x + z) % 3, 0);
    const cap = addGeo(label + '_cap', new THREE.IcosahedronGeometry(r * 0.86, 0)); mesh(cap, mat, x, h - r * 0.2, z, 0.2, x, 0.1).scale.set(1, 1.15, 1);
    addCircleCol(x, z, r * 0.86, 0, h, label, 'rock');
  };
  const rockWallSeg = (label, x, z0, z1, baseX, thickness, h, mat) => {
    // 起伏岩壁：在基础直墙上叠加错落岩块
    const r = seedRng(label);
    for (let z = z0; z < z1; z += 3.2) {
      const w = thickness + r.next() * 1.1, hh = h * (0.72 + r.next() * 0.28), off = (r.next() - 0.5) * 0.9;
      const g = addGeo(label, new THREE.BoxGeometry(w, hh, 3.35)); mesh(g, mat, baseX + off, hh / 2, z + 1.65, 0, (r.next() - 0.5) * 0.10, (r.next() - 0.5) * 0.05);
      const bg = addGeo(label + '_chunk', new THREE.IcosahedronGeometry(0.9 + r.next() * 0.6, 0)); mesh(bg, M.rockDark, baseX - Math.sign(baseX) * (w * 0.35), 1.2 + r.next() * hh * 0.65, z + 1.3, r.next(), r.next() * 3, 0).scale.set(0.8, 1.35, 1.1);
    }
    wallV(baseX, z0, z1, mat, h, thickness, label);
  };
  {
    // 南侧门头墙 z=200：只留左右两个 3.6m 门洞（x -4.3..-0.7 / 0.7..4.3），其余实心岩体
    wallH(-24.5, -4.3, BR0, M.rockDark, 6.8, 0.7, 'cave_front_L');
    wallH(-0.7, 0.7, BR0, M.rockDark, 6.8, 0.7, 'cave_front_mid');
    wallH(4.3, 24.5, BR0, M.rockDark, 6.8, 0.7, 'cave_front_R');
    // 门上过梁（视觉，不设碰撞，门自身在上方有上梁槽）
    boxMesh('cave_front_header_L', 3.6, 2.25, 0.66, M.rockDark, -2.5, 6.16, BR0, [1, 1]);
    boxMesh('cave_front_header_R', 3.6, 2.25, 0.66, M.rockDark, 2.5, 6.16, BR0, [1, 1]);
    // 双门（选一锁一）
    gateMake('gate_branch_entry_left', -4.3, -0.7, BR0 - 0.28, BR0 + 0.28, { height: 4.0 });
    gateMake('gate_branch_entry_right', 0.7, 4.3, BR0 - 0.28, BR0 + 0.28, { height: 4.0 });
    // 门头牌：左右分开、挂在 y=5.85 的岩壁上（高于门体 5.03 顶），不叠穿
    for (const [side, title, sub, accent] of [['left', '潮蚀窄窟', '左 · 近战突袭 · 散弹贴脸', '#6dd7e8'], ['right', '穹顶海窟', '右 · 开阔远距 · 狙击拉扯', '#d7c9a4']]) {
      const cx = side === 'left' ? -2.5 : 2.5;
      boxMesh('cave_sign_back', 3.4, 1.16, 0.14, M.steelDark, cx, 5.86, BR0 - 0.43);
      addPlaneSign(signTex(`sign_cave_${side}`, title, sub, accent), 3.2, 1.02, cx, 5.86, BR0 - 0.52, Math.PI);
    }
    // 中央分隔岩墙 + 两侧起伏岩壁
    wallV(0, BR0, BR1, M.rockDark, 7.2, 1.4, 'cave_divider');
    rockWallSeg('cave_wall_left', -23.4, BR0, BR1, -23.4, 1.8, 9.4, M.rock);
    rockWallSeg('cave_wall_right', 23.4, BR0, BR1, 23.4, 1.8, 13.2, M.rock);
    // 北侧出口墙 z=240（留左右出口 x -4.8..-0.7 / 0.7..4.8）
    wallH(-30.5, -4.8, BR1, M.rockDark, 6.8, 0.7, 'cave_exit_L');
    wallH(-0.7, 0.7, BR1, M.rockDark, 6.8, 0.7, 'cave_exit_mid');
    wallH(4.8, 30.5, BR1, M.rockDark, 6.8, 0.7, 'cave_exit_R');
    boxMesh('cave_exit_header_L', 4.1, 1.98, 0.66, M.rockDark, -2.75, 6.0, BR1, [1, 1]);
    boxMesh('cave_exit_header_R', 4.1, 1.98, 0.66, M.rockDark, 2.75, 6.0, BR1, [1, 1]);
    gateMake('gate_branch_exit_left', -4.8, -0.7, BR1 - 0.28, BR1 + 0.28, { height: 4.0 });
    gateMake('gate_branch_exit_right', 0.7, 4.8, BR1 - 0.28, BR1 + 0.28, { height: 4.0 });

    // ===== 左洞「潮蚀窄窟」：低顶 5.8m，多折角礁石柱，微弱冷青幽光 =====
    // 顶棚岩板（4 段错层），顶棚碰撞 y0=5.4（不影响流场寻路，因为流场只认 y0<1.5）
    for (let i = 0; i < 4; i++) {
      const z0 = BR0 + i * 10; const g = addGeo('caveL_ceiling', new THREE.BoxGeometry(23.6, 1.25, 10.02)); mesh(g, M.rockDark, -12.0, 6.42 + (i % 2) * 0.25, z0 + 5.01, 0, 0, (i % 2 ? 1 : -1) * 0.018);
      // 钟乳石
      const r = seedRng('stalL' + i); for (let k = 0; k < 4; k++) { const sx = -22 + r.next() * 20, sz = z0 + 1 + r.next() * 8, len = 0.9 + r.next() * 1.6; if (Math.abs(sx + 2.5) < 2.4) continue; const cg = addGeo('caveL_stalactite', new THREE.ConeGeometry(0.38 + r.next() * 0.45, len, 6)); mesh(cg, M.rock, sx, 5.78 - len / 2, sz, Math.PI, 0, 0); }
    }
    addCol(-24.2, -0.7, BR0, BR1, 5.4, 7.1, 'caveL_ceiling', 'bld', false);
    // 礁石柱（贯通/贴顶）+ 低矮礁石掩体，形成多折角近战走位
    rockColumn('caveL_col1', -12.6, 214.6, 1.25, 5.8, M.rockWet);
    rockColumn('caveL_col2', -9.6, 225.2, 1.05, 5.8, M.rockDark);
    rockColumn('caveL_col3', -17.4, 222.8, 1.35, 5.8, M.rockWet);
    rockColumn('caveL_col4', -14.8, 234.8, 1.1, 5.8, M.rockDark);
    rockColumn('caveL_col5', -19.8, 207.0, 0.95, 5.8, M.rock);
    rockBoulder('caveL_rock', -7.3, 210.4, 1.15, 1.25, M.rockWet);
    rockBoulder('caveL_rock', -15.2, 210.8, 1.25, 1.1, M.rock);
    rockBoulder('caveL_rock', -9.6, 218.8, 1.45, 1.35, M.rockDark);
    rockBoulder('caveL_rock', -18.6, 229.6, 1.35, 1.2, M.rockWet);
    rockBoulder('caveL_rock', -8.2, 233.6, 1.05, 1.05, M.rock);
    rockBoulder('caveL_rock', -13.0, 206.6, 0.9, 0.95, M.rockWet);
    rockBoulder('caveL_rock', -5.7, 226.4, 0.85, 0.9, M.rockDark);
    rockBoulder('caveL_rock', -17.0, 237.4, 1.1, 1.35, M.rockWet);
    rockBoulder('caveL_rock', -21.0, 216.6, 1.2, 1.0, M.rock);
    // 冷青幽光 + 晶体簇
    const cyCrystals = [[-18.2, 4.6, 210.2], [-10.2, 4.7, 222.4], [-16.6, 4.5, 231.4], [-7.4, 3.2, 236.2], [-21.0, 3.0, 219.2], [-12.6, 5.0, 216.0]];
    for (let i = 0; i < cyCrystals.length; i++) {
      const [cx, cy, cz] = cyCrystals[i];
      for (let k = 0; k < 3; k++) { const cg = addGeo('caveL_crystal', new THREE.ConeGeometry(0.16 + k * 0.05, 0.75 + k * 0.28, 5)); mesh(cg, M.caveCrystal, cx + (k - 1) * 0.28, cy - 0.2 + k * 0.08, cz + (k % 2) * 0.22, k === 1 ? 0.35 : -0.28, k, 0.18); }
    }
    pointLight(-15.5, 3.1, 212.6, 0x62d8ff, 1.65, 12); pointLight(-9.4, 3.0, 224.6, 0x58cfea, 1.55, 11); pointLight(-18.0, 3.0, 232.4, 0x62d8ff, 1.45, 11); pointLight(-10.0, 3.0, 236.2, 0x7fe4f4, 1.15, 9.5);

    // ===== 右洞「穹顶海窟」：挑高 10.5m 巨型岩洞 + 洞顶裂口透冷白塔光 + 高低错落礁石台 =====
    // 顶棚四周岩板，中间留 8×10m 洞顶裂口 (x 7.5..15.5, z 214..224)
    const RZ0 = BR0, RZ1 = BR1, RX0 = 0.7, RX1 = 24.2, HX0 = 7.5, HX1 = 15.5, HZ0 = 214, HZ1 = 224, CY = 11.1;
    for (const [x0, x1, z0, z1, lbl] of [[RX0, HX0, RZ0, RZ1, 'west'], [HX1, RX1, RZ0, RZ1, 'east'], [HX0, HX1, RZ0, HZ0, 'south'], [HX0, HX1, HZ1, RZ1, 'north']]) {
      const w = x1 - x0, d = z1 - z0; const g = addGeo('caveR_ceiling_' + lbl, new THREE.BoxGeometry(w, 1.4, d)); mesh(g, M.rockDark, (x0 + x1) / 2, CY + 0.7, (z0 + z1) / 2, 0, 0, 0);
    }
    addCol(RX0, HX0, RZ0, RZ1, CY - 0.05, CY + 1.4, 'caveR_ceiling_w', 'bld', false);
    addCol(HX1, RX1, RZ0, RZ1, CY - 0.05, CY + 1.4, 'caveR_ceiling_e', 'bld', false);
    addCol(HX0, HX1, RZ0, HZ0, CY - 0.05, CY + 1.4, 'caveR_ceiling_s', 'bld', false);
    addCol(HX0, HX1, HZ1, RZ1, CY - 0.05, CY + 1.4, 'caveR_ceiling_n', 'bld', false);
    // 裂口冷白亮片 + 斜向光柱 + 地面光斑（错层 y=0.044）
    const skyDisc = addGeo('caveR_skylight', new THREE.PlaneGeometry(HX1 - HX0, HZ1 - HZ0)); mesh(skyDisc, M.lampCool, (HX0 + HX1) / 2, CY + 0.18, (HZ0 + HZ1) / 2, Math.PI / 2, 0, 0);
    const shaftGeo = addGeo('caveR_shaft', new THREE.CylinderGeometry(3.0, 5.4, CY - 0.1, 16, 1, true));
    for (const [sx, sz, sc, ry] of [[11.0, 218.6, 1.0, 0.2], [14.2, 222.0, 0.72, 1.8], [8.6, 214.8, 0.58, 2.7]]) {
      const sm = new THREE.Mesh(shaftGeo, M.skyShaft); sm.position.set(sx, (CY - 0.1) / 2, sz); sm.scale.set(sc, 1, sc); sm.rotation.y = ry; sm.renderOrder = 3; root.add(sm);
    }
    const floorGlowMat = mkMat('caveR_floorGlow', { color: 0xcfe8f6, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    for (const [sx, sz, rx, rz] of [[11.2, 218.8, 5.2, 4.2], [14.8, 224.4, 3.2, 2.8], [8.6, 213.6, 2.4, 2.0]]) { const fg = addGeo('caveR_floorGlow', new THREE.PlaneGeometry(rx * 2, rz * 2)); const fm = mesh(fg, floorGlowMat, sx, 0.044, sz, -Math.PI / 2, 0, 0); fm.renderOrder = 2; }
    // 高低错落礁石台掩体（平顶，狙击拉扯与绕侧）
    const platform = (label, x, z, r, h, mat) => {
      const g = addGeo(label, new THREE.CylinderGeometry(r * 0.88, r * 1.06, h, 9));
      mesh(g, mat, x, h / 2, z, 0, (x + z) % 3, 0);
      const top = addGeo(label + '_top', new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.18, 9)); mesh(top, M.rockWet, x, h + 0.08, z, 0, (x + z) % 3, 0);
      addCircleCol(x, z, r * 0.96, 0, h + 0.15, label, 'rock');
    };
    platform('caveR_plat', 9.2, 211.6, 2.1, 1.15, M.rockDark);
    platform('caveR_plat', 17.4, 218.6, 2.35, 1.55, M.rock);
    platform('caveR_plat', 7.8, 226.4, 2.0, 1.0, M.rockDark);
    platform('caveR_plat', 16.2, 233.4, 2.45, 1.7, M.rock);
    platform('caveR_plat', 11.2, 237.0, 1.95, 1.2, M.rockDark);
    platform('caveR_plat', 20.6, 207.2, 1.55, 1.25, M.rockWet);
    platform('caveR_plat', 20.8, 227.0, 1.6, 1.05, M.rock);
    rockColumn('caveR_col', 5.4, 205.4, 1.25, 10.9, M.rock);
    // 洞顶冷白塔光（多盏冷色点光，照亮挑高穹顶与礁石台）
    pointLight(11.0, 8.8, 219.0, 0xd7ecfb, 3.4, 30); pointLight(17.2, 7.2, 231.6, 0xc2def2, 2.4, 24); pointLight(5.0, 5.8, 205.5, 0xa9d2e6, 1.9, 18); pointLight(20.0, 6.0, 207.0, 0xbfdcf0, 1.6, 16);
    groundStain(-12, 219, 17, 30, 0.4); groundStain(12, 221, 18, 32, 2.2);
    puddle(-13.2, 220.6, 3.0, 1.9); puddle(12.4, 229.8, 3.8, 2.2);
  }
  roofZones.push({ x0: -24.2, x1: -0.7, z0: 200, z1: 240 }, { x0: 0.7, x1: 24.2, z0: 200, z1: 240 });

  // ---------- 10. 洞窟汇合口高原 + 精英守门员竞技场（z240..258.4，宽 61m）+ gate_pier ----------
  const MERGE = { x0: -30.5, x1: 30.5, z0: 240, z1: 258.4 };
  {
    // 两侧海蚀崖壁
    wallV(-30.4, 240, 258.4, M.rockDark, 7.6, 1.2, 'merge_cliff_W'); wallV(30.4, 240, 258.4, M.rockDark, 7.6, 1.2, 'merge_cliff_E');
    // 北侧台壁（中间留 gate_pier 10.4m 门洞）
    wallH(-30.5, -5.2, 258.4, M.rockDark, 5.6, 0.7, 'merge_north_W'); wallH(5.2, 30.5, 258.4, M.rockDark, 5.6, 0.7, 'merge_north_E');
    gateMake('gate_pier', -5.2, 5.2, 258.08, 258.64, { height: 4.25 });
    // 汇合口掩体：少量礁石，中心留空给守门员
    rockBoulder('merge_rock', -13.0, 248.6, 1.5, 1.35, M.rockWet);
    rockBoulder('merge_rock', 13.4, 250.4, 1.6, 1.4, M.rock);
    rockBoulder('merge_rock', -21.0, 254.6, 1.7, 1.3, M.rockDark);
    rockBoulder('merge_rock', 21.4, 255.2, 1.65, 1.35, M.rockWet);
    rockBoulder('merge_rock', -7.2, 244.4, 0.9, 0.95, M.rock);
    rockBoulder('merge_rock', 7.4, 244.8, 0.95, 0.9, M.rockDark);
    // 暖光警示灯柱（与洞窟冷调形成反差）
    for (const [lx, lz] of [[-11.5, 256.6], [11.5, 256.6], [-22.5, 243.0], [22.5, 243.0]]) {
      boxMesh('merge_lamp_pole', 0.2, 4.6, 0.2, M.steelDark, lx, 2.3, lz); boxMesh('merge_lamp_head', 0.5, 0.22, 0.5, M.hazard, lx, 4.7, lz);
      mesh(addGeo('bulb_amber_015', new THREE.SphereGeometry(0.15, 8, 6)), M.lampAmber, lx, 4.48, lz); pointLight(lx, 4.2, lz, 0xffb45c, 1.9, 16);
    }
    pointLight(0, 6.2, 250, 0xffc27e, 1.6, 20);
    addPlaneSign(signTex('sign_merge', '汇合口 · 守门员', 'GATEKEEPER ARENA · 精英守门员 [占位]', '#e8a857'), 5.4, 1.3, 0, 6.15, 257.96, Math.PI);
    groundStain(0, 249, 40, 14, 0.8);
  }

  // ---------- 11. 北部外闸门码头：约 96×88m（矩形前甲板 40m + 大半圆 R=48m 广场），中央超大开阔交战区，外圈掩体 ----------
  const PIER = { gateZ: 258.4, apronEnd: 298.4, arcCz: 298.4, R: 48, finishZ: 322.0, northGateZ: 330.0 };
  {
    // 两侧直护栏（x=±47.7，z258.4..298.4）
    for (const sx of [-1, 1]) {
      for (let z = 259.2; z <= 298; z += 4.3) {
        boxMesh('pier_post', 0.20, 1.35, 0.20, M.steelDark, sx * 47.65, 0.67, z);
        boxMesh('pier_rail', 0.10, 0.10, 4.3, M.steel, sx * 47.65, 1.12, z + 2.15);
        boxMesh('pier_knee', 0.10, 0.10, 4.3, M.steelDark, sx * 47.65, 0.62, z + 2.15);
      }
      addCol(sx * 47.65 - 0.35, sx * 47.65 + 0.35, 258.4, 298.4, 0, 1.45, 'pier_rail_side', 'wall', false);
    }
    // 大半圆护栏（R=47.6，从 +X 到 -X 经过北侧）
    const RAIL_R = 47.6, STEPS = 30;
    let prev = null;
    for (let i = 0; i <= STEPS; i++) {
      const a = Math.PI * i / STEPS; const x = Math.cos(a) * RAIL_R, z = PIER.arcCz + Math.sin(a) * RAIL_R;
      boxMesh('pier_arc_post', 0.2, 1.35, 0.2, M.steelDark, x, 0.67, z);
      addCircleCol(x, z, 2.2, 0, 1.5, 'pier_arc_rail', 'wall', false);
      if (prev) {
        const dx = x - prev.x, dz = z - prev.z, len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
        const mx = (x + prev.x) / 2, mz = (z + prev.z) / 2;
        boxMesh('pier_arc_rail', len, 0.10, 0.10, M.steel, mx, 1.12, mz, [2, 1], ry);
        boxMesh('pier_arc_knee', len, 0.10, 0.10, M.steelDark, mx, 0.62, mz, [2, 1], ry);
      }
      prev = { x, z };
    }
    // 集装箱掩体（仅外圈，中心 20m 半径保持开阔）
    const boxAt = (label, x, z, alongZ, mat, stack = 1) => {
      const w = alongZ ? 2.45 : 6.1, d = alongZ ? 6.1 : 2.45, h = 2.6 * stack;
      for (let k = 0; k < stack; k++) {
        solidBox(label, w, 2.6, d, mat, x, 1.3 + k * 2.6, z, { tag: 'container', mapKind: 'cont', uv: [2, 1] });
        boxMesh('pier_cont_rib', alongZ ? w + 0.04 : w + 0.06, 0.12, alongZ ? d + 0.06 : d + 0.04, M.steelDark, x, 1.85 + k * 2.6, z);
        boxMesh('pier_cont_rib', alongZ ? w + 0.04 : w + 0.06, 0.12, alongZ ? d + 0.06 : d + 0.04, M.steelDark, x, 1.0 + k * 2.6, z);
      }
    };
    boxAt('pier_container', -38.6, 266.2, false, M.contBlue);
    boxAt('pier_container', -40.2, 285.0, true, M.contOchre);
    boxAt('pier_container', 38.8, 266.4, false, M.contRed);
    boxAt('pier_container', 40.0, 286.2, true, M.contBlue);
    boxAt('pier_container', -27.8, 311.2, false, M.contRed);
    boxAt('pier_container', 28.2, 313.0, false, M.contOchre);
    boxAt('pier_container', -42.6, 297.4, true, M.contBlue);
    boxAt('pier_container', 42.4, 298.6, true, M.contRed);
    boxAt('pier_container', -33.6, 273.6, false, M.contOchre, 2);
    // 吊机（外圈剪影 + 掩体碰撞）
    const crane = (x, z, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
      for (const sx of [-1.6, 1.6]) for (const sz of [-1.6, 1.6]) { const m = new THREE.Mesh(boxG('pier_crane_leg', 0.42, 11.5, 0.42, [1, 3]), M.steelDark); m.position.set(sx, 5.75, sz); g.add(m); }
      for (const yy of [4.6, 11.4]) { const m = new THREE.Mesh(boxG('pier_crane_frame', 3.8, 0.35, 3.8), M.steelDark); m.position.set(0, yy, 0); g.add(m); }
      const cab = new THREE.Mesh(boxG('pier_crane_cab', 2.6, 1.8, 2.4, [1, 1]), M.hazard); cab.position.set(0, 12.4, 0); g.add(cab);
      const arm = new THREE.Mesh(boxG('pier_crane_arm', 1.0, 0.75, 17.5, [1, 5]), M.steelDark); arm.position.set(0, 12.9, -6.6); arm.rotation.x = -0.22; g.add(arm);
      const cable = new THREE.Mesh(boxG('pier_crane_cable', 0.08, 7.2, 0.08), M.steelDark); cable.position.set(0, 9.6, -13.4); g.add(cable);
      const hook = new THREE.Mesh(boxG('pier_crane_hook', 0.65, 0.55, 0.55), M.hazard); hook.position.set(0, 5.85, -13.4); g.add(hook);
      const beacon = new THREE.Mesh(addGeo('pier_beacon_016', new THREE.SphereGeometry(0.16, 8, 6)), M.lampRed); beacon.position.set(0, 13.7, 0); g.add(beacon);
      pointLight(0, 12.2, 0, 0xffc478, 1.3, 22, g);
      addCircleCol(x, z, 2.35, 0, 12, 'pier_crane', 'bld');
    };
    crane(-31.8, 271.8, -0.55); crane(32.2, 274.0, 0.55); crane(-22.8, 318.2, 0.45); crane(23.4, 319.4, -0.45);
    // 中央开阔区外圈低掩体（防波墩 / 沙袋 / 油桶），距中心 (0,298.4) 14~34m，Boss 出生点 (0,311) 与终点通道留空
    const jersey = (x, z, ry = 0) => { solidBox('pier_jersey', 2.6, 1.05, 0.62, M.wall, x, 0.525, z, { tag: 'barrier', mapKind: 'cont', ry }); boxMesh('pier_jersey_top', 2.2, 0.18, 0.42, M.hazard, x, 1.12, z, [1, 1], ry); };
    jersey(-16.8, 306.4); jersey(16.8, 307.2); jersey(-20.6, 319.2, 0.4); jersey(20.8, 320.2, -0.4);
    jersey(-13.6, 270.2); jersey(13.8, 271.0); jersey(-18.6, 282.0, 0.3); jersey(18.2, 283.2, -0.3);
    jersey(-28.4, 296.2, Math.PI / 2); jersey(29.0, 297.0, Math.PI / 2); jersey(0, 332.6); jersey(-8.8, 326.6); jersey(8.8, 326.6);
    // 沙袋群
    for (const [sx, sz] of [[-24.2, 304.6], [24.6, 305.4], [-25.4, 289.2], [25.2, 290.2]]) {
      for (let i = 0; i < 3; i++) boxMesh('pier_sandbag', 2.5, 0.46, 0.8, M.sand, sx + (i - 1) * 0.16, 0.28 + i * 0.40, sz - (i - 1) * 0.14, [2, 1]);
      addCol(sx - 1.35, sx + 1.35, sz - 0.6, sz + 0.6, 0, 1.25, 'pier_sandbag', 'cont');
    }
    // 油桶小簇
    const pdrums = [[-11.8, 275.8], [-10.9, 276.6], [-11.4, 274.9], [22.8, 308.8], [23.7, 309.2], [-22.4, 278.2], [30.4, 286.0]];
    for (let i = 0; i < pdrums.length; i++) { const [dx, dz] = pdrums[i]; const dg = addGeo('pier_drum', new THREE.CylinderGeometry(0.44, 0.44, 1.18, 12)); mesh(dg, i % 3 === 0 ? M.contOchre : (i % 3 === 1 ? M.contRed : M.contBlue), dx, 0.61, dz); addCircleCol(dx, dz, 0.5, 0, 1.2, 'drum', 'cont'); }
    // 码头暖光高杆灯 ×6（照亮外圈与中央）
    for (const [lx, lz] of [[-37.2, 261.8], [37.2, 261.8], [-36.0, 293.6], [36.0, 293.6], [-17.0, 331.8], [17.0, 331.8]]) {
      boxMesh('pier_light_pole', 0.24, 8.6, 0.24, M.steelDark, lx, 4.3, lz);
      boxMesh('pier_light_arm', 1.6, 0.16, 0.16, M.steelDark, lx + (lx > 0 ? -0.7 : 0.7), 8.5, lz);
      boxMesh('pier_light_head', 0.9, 0.22, 0.5, M.lampWarm, lx + (lx > 0 ? -1.3 : 1.3), 8.36, lz);
      pointLight(lx + (lx > 0 ? -1.3 : 1.3), 8.1, lz, 0xffbd6e, 2.6, 34);
    }
    // 暖色/冷色补光（中央）
    pointLight(0, 10.5, 304, 0xd8e9f2, 1.6, 38);
    // 终点环 + 光柱（z=322，y=0.056 错层）
    {
      const ringG = addGeo('pier_finish_ring', new THREE.RingGeometry(2.65, 3.35, 44)); const ringM = mkMat('finishRing', { color: 0xe8b35a, emissive: 0xd18a2a, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const rm = mesh(ringG, ringM, 0, 0.056, PIER.finishZ, -Math.PI / 2, 0, 0); rm.renderOrder = 3;
      const padG = addGeo('pier_finish_pad', new THREE.CylinderGeometry(2.55, 2.55, 0.03, 32)); mesh(padG, M.steelDark, 0, 0.04, PIER.finishZ);
      const beamG = addGeo('pier_finish_beam', new THREE.CylinderGeometry(0.9, 1.8, 13, 14, 1, true)); const bm = mkMat('finishBeam', { color: 0xffd58e, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const bmesh = new THREE.Mesh(beamG, bm); bmesh.position.set(0, 6.6, PIER.finishZ); bmesh.renderOrder = 3; root.add(bmesh);
      pointLight(0, 3.0, PIER.finishZ, 0xffc978, 1.8, 16);
    }
    // 终点→北闸门导向标线（顶 0.049 > 甲板 0.024）
    for (let z = 305.0; z < 329; z += 3.0) boxMesh('pier_guide_line', 0.55, 0.018, 1.6, M.chevron, 0, 0.040, z, [1, 1]);
    // 北外闸门（真闸门：双落地巨柱 + 导轨 + 上梁槽 + 9.2m 门板）；门后不再刷怪
    for (const sx of [-1, 1]) {
      solidBox('pier_gate_tower', 2.6, 12.6, 2.8, M.wall, sx * 10.0, 6.3, PIER.northGateZ, { tag: 'pier_gate_tower', mapKind: 'bld' });
      boxMesh('pier_gate_tower_cap', 3.0, 0.5, 3.2, M.steelDark, sx * 10.0, 12.75, PIER.northGateZ);
      mesh(addGeo('pier_red_lamp_028', new THREE.SphereGeometry(0.28, 10, 8)), M.lampRed, sx * 10.0, 13.2, PIER.northGateZ);
      pointLight(sx * 8.8, 9.0, PIER.northGateZ - 1.8, 0xffbd6e, 2.2, 22);
    }
    gateMake('gate_north', -8.0, 8.0, PIER.northGateZ - 0.36, PIER.northGateZ + 0.36, { height: 9.2 });
    boxMesh('pier_north_header', 18.2, 2.8, 1.2, M.wall, 0, 11.75, PIER.northGateZ, [6, 1]);
    boxMesh('merge_north_header', 10.4, 1.5, 0.7, M.rockDark, 0, 6.05, 258.4, [3, 1]);
    boxMesh('pier_north_sign_back', 9.2, 1.7, 0.14, M.steelDark, 0, 11.85, PIER.northGateZ - 0.68);
    addPlaneSign(signTex('sign_north_gate', '北部外闸门', 'NORTH OUTER GATE · 断闸骑将 · 维格纳 [占位]', '#e7b25c'), 8.9, 1.55, 0, 11.85, PIER.northGateZ - 0.78, Math.PI);
    // 闸门两侧高墙封闭北界
    wallH(-48.0, -11.3, PIER.northGateZ, M.wall, 8.6, 1.1, 'pier_north_wall_W');
    wallH(11.3, 48.0, PIER.northGateZ, M.wall, 8.6, 1.1, 'pier_north_wall_E');
    // 墙面垂直雨痕装饰条（程序化明暗，不是同一张贴图死板平铺）
    for (let x = -45; x <= 45; x += 6.2) {
      if (Math.abs(x) < 12) continue;
      boxMesh('pier_wall_weep', 0.55, 5.8, 0.14, (Math.round(x / 6.2) % 2 ? M.steelDark : M.wallDark), x, 5.0, PIER.northGateZ - 0.58);
    }
    // 码头水洼与脏污
    groundStain(-16, 274, 30, 22, 0.4); groundStain(18, 286, 34, 24, 1.7); groundStain(0, 316, 44, 28, 2.4); groundStain(22, 292, 24, 20, 0.9);
    puddle(-13.2, 271.0, 5.2, 3.1); puddle(15.6, 284.2, 6.2, 3.5); puddle(-20.4, 301.6, 5.4, 3.2); puddle(17.8, 315.4, 5.6, 3.4); puddle(-6.4, 326.6, 3.6, 2.2); puddle(10.2, 263.2, 4.4, 2.4);
    // 海面远处的浮标/礁石（增加海港纵深）
    for (let i = 0; i < 8; i++) { const bx = -70 + i * 24 + (i % 2) * 6, bz = 355 + (i % 3) * 8; const g = addGeo('pier_far_reef', new THREE.IcosahedronGeometry(2.4 + (i % 3), 0)); mesh(g, M.rockDark, bx, 0.4, bz, 0.4, i, 0).scale.set(1.3, 0.8 + (i % 2) * 0.5, 1); }
  }

  // ---------- 12. 遭遇定义（7 个必经节点；每关 2–3 波混编；波间喘息；最后一波清完才清场） ----------
  const W = (types) => ({ entries: types.map(t => typeof t === 'string' ? { type: t } : t) });
  const modWaves = {
    A: [W(['runner', 'runner', 'walker', 'hazmat', 'spitter', 'walker']), W(['panzer', 'runner', 'walker', 'hazmat', 'sentinel', 'runner'])],
    B: [W(['hazmat', 'hazmat', 'walker', 'runner', 'spitter', 'spitter']), W(['panzer', 'sentinel', 'hazmat', 'walker', 'runner', 'spitter'])],
    C: [W(['runner', 'runner', 'sentinel', 'walker', 'hazmat', 'spitter']), W(['panzer', 'runner', 'sentinel', 'sentinel', 'walker', 'hazmat'])],
    D: [W(['hazmat', 'walker', 'spitter', 'runner', 'walker', 'spitter']), W(['panzer', 'panzer', 'hazmat', 'runner', 'sentinel', 'walker'])],
  };
  const encounters = [
    { id: 'enc_checkpoint', title: '南部检查站', trigger: { x0: -12.5, x1: 12.5, z0: 9.0, z1: 12.0 }, spawnZones: [{ x0: -11, x1: 11, z0: 14.5, z1: 28 }],
      waves: [W(['walker', 'walker', 'runner', 'walker', 'runner']), W(['walker', 'runner', 'hazmat', 'walker', 'spitter', 'runner'])], gateId: 'gate_checkpoint', gateIds: ['gate_checkpoint'], style: 'checkpoint-2w' },
    { id: 'enc_mod1', title: `${seg1.moduleId} · ${seg1.name}`, trigger: { x0: -17, x1: 17, z0: seg1.startZ + 2.4, z1: seg1.startZ + 4.6 }, spawnZones: [{ x0: -16.2, x1: 16.2, z0: 44, z1: 69 }],
      waves: modWaves[seg1.moduleId], gateId: 'gate_mod1', gateIds: ['gate_mod1'], style: 'module-2w' },
    { id: 'enc_mod2', title: `${seg2.moduleId} · ${seg2.name}`, trigger: { x0: -17, x1: 17, z0: seg2.startZ + 2.4, z1: seg2.startZ + 4.6 }, spawnZones: [{ x0: -16.2, x1: 16.2, z0: 86, z1: 111 }],
      waves: modWaves[seg2.moduleId], gateId: 'gate_mod2', gateIds: ['gate_mod2', 'gate_tide_entry_L', 'gate_tide_entry_R'], style: 'module-2w' },
    { id: 'enc_tide03', title: 'TIDE·03 号仓', trigger: { x0: -7.2, x1: 7.2, z0: 120.2, z1: 123.0 }, spawnZones: [{ x0: -10.6, x1: 10.6, z0: 122.4, z1: 142.6 }],
      waves: [W(['hazmat', 'runner', 'spitter', 'sentinel', 'walker', 'hazmat']), W(['panzer', 'sentinel', 'hazmat', 'runner', 'spitter', 'hazmat'])], gateId: 'gate_tide', gateIds: ['gate_tide_exit', 'gate_tide'], style: 'warehouse-2w-inside', requiresChest: true },
    { id: 'enc_branch_left', branchSide: 'left', title: '潮蚀窄窟 · 近战突袭', trigger: { x0: -20, x1: -1.2, z0: 201.0, z1: 203.4 }, spawnZones: [{ x0: -21.8, x1: -2.2, z0: 205, z1: 237 }],
      waves: [W(['runner', 'runner', 'walker', 'hazmat', 'walker', 'runner']), W(['hazmat', 'runner', 'panzer', 'runner', 'walker', 'spitter']), W(['panzer', 'hazmat', 'runner', 'runner', 'hazmat', 'spitter'])], gateId: 'gate_branch_exit_left', gateIds: ['gate_branch_exit_left'], style: 'cave-left-3w-melee' },
    { id: 'enc_branch_right', branchSide: 'right', title: '穹顶海窟 · 开阔远距', trigger: { x0: 1.2, x1: 20, z0: 201.0, z1: 203.4 }, spawnZones: [{ x0: 2.2, x1: 21.8, z0: 205, z1: 237 }],
      waves: [W(['spitter', 'sentinel', 'walker', 'runner', 'spitter', 'walker']), W(['sentinel', 'panzer', 'spitter', 'walker', 'hazmat', 'sentinel']), W(['panzer', 'sentinel', 'panzer', 'runner', 'spitter', 'hazmat'])], gateId: 'gate_branch_exit_right', gateIds: ['gate_branch_exit_right'], style: 'cave-right-3w-ranged' },
    { id: 'enc_gatekeeper', title: '汇合口 · 精英守门员 [占位]', trigger: { x0: -6.5, x1: 6.5, z0: 242.0, z1: 244.6 }, spawnZones: [{ x0: -25.5, x1: 25.5, z0: 244.2, z1: 256.8 }],
      waves: [W([{ type: 'elite_gatekeeper', at: { x: 0, z: 249.0 } }, 'walker', 'runner', 'hazmat', 'sentinel'])], gateId: 'gate_pier', gateIds: ['gate_pier'], style: 'gatekeeper-elite-1w' },
    { id: 'enc_boss', title: '码头中央 · 断闸骑将 · 维格纳 [占位]', trigger: { x0: -14, x1: 14, z0: 299.6, z1: 302.6 }, spawnZones: [{ x0: -34, x1: 34, z0: 303, z1: 321.5 }],
      waves: [W([{ type: 'vigna', at: { x: 0, z: 312.0 } }, 'walker', 'runner', 'sentinel', 'hazmat', 'spitter'])], gateId: 'gate_north', gateIds: ['gate_north'], style: 'boss-vigna-1w' },
  ];
  for (const enc of encounters) {
    enc.roster = enc.waves.flatMap(w => w.entries.map(en => en.type));
    enc.waveCount = enc.waves.length; enc.enemyTotal = enc.roster.length;
    enc.state = 'idle'; enc.remainingToSpawn = 0; enc.spawned = 0; enc.cleared = false;
    enc.waveIndex = -1; enc.waveList = []; enc.waveGap = 0; enc.aliveCount = 0;
  }
  const LH_DIST = Math.hypot(LIGHTHOUSE.x, LIGHTHOUSE.z - PIER.finishZ);
  const meta = {
    mode: 'act1', title: 'BUILD 68.1 · 第一幕 潮蚀防线', seed: layout.seed, layout, branchChoice: null, branchChosenAt: null,
    encounters, corridorResupplied: false, visitedVisits: {}, clearedEncounters: {}, chest: { x: chestState.x, z: chestState.z, r: 1.9, opened: false, emberDrops: 4,
      tempBuff: { id: 'tide_overcharge', name: '潮汐过载 [原型]', dmgMul: 1.18, duration: 45, label: '临时强化原型' } },
    safeZones: [{ x0: -4.65, x1: 4.65, z0: 154.3, z1: 199.7 }],
    corridor: { x0: -4.65, x1: 4.65, z0: 154.3, z1: 199.7, length: 46 },
    finish: { x0: -5.5, x1: 5.5, z0: PIER.finishZ - 1.6, z1: PIER.finishZ + 1.6 },
    corridorResupply: { hp: 15, reserveRate: { held: 0.30, other: 0.12 } },
    ember: { hp: 8, heldRate: 0.30, otherRate: 0.12, skip: ['k50'], silent: true },
    pier: { x0: -48, x1: 48, z0: PIER.gateZ, z1: PIER.arcCz + PIER.R, apronDepth: PIER.apronEnd - PIER.gateZ, arcCz: PIER.arcCz, radius: PIER.R, width: 96, depth: +(PIER.arcCz + PIER.R - PIER.gateZ).toFixed(1), finishZ: PIER.finishZ, northGateZ: PIER.northGateZ },
    lighthouse: { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, scale: LIGHTHOUSE.scale, height: LIGHTHOUSE.height, distanceFromFinish: +LH_DIST.toFixed(1), oldDistanceFromFinish: 56.44, factor: +(LH_DIST / 56.44).toFixed(2), oldPos: [56, 225] },
    roofedBoxes: roofedBoxes.map(r => ({ ...r })),
    groundLayers: { groundTop: 0, overlayMinY: 0.03, stainY: 0.046, puddleY: 0.072, glowY: 0.078, railBottomY: 0.06, chalkTopY: 0.037, shallowTopY: 0.072, pierDeckY: 0.024, pierFinishRingY: 0.056 },
    waveGapSeconds: 1.7, branchLockRule: '选一锁一：未选门红灯锁死 + 碰撞体阻挡',
  };

  // 扫描每个 encounter 的合法刷怪点（避开地面碰撞、安全区、出生点 4.5m；高顶棚碰撞 y0>=1.2 不参与地面扫描）
  const isSafe = (x, z) => pointInRect(x, z, meta.corridor, 0.6);
  const overlapsCollider = (x, z, r) => colliders.some(c => {
    if (c.y1 <= 0.45 || c.y0 >= 1.2) return false;
    if (c.type === 'circle') return Math.hypot(x - c.cx, z - c.cz) < r + c.r;
    return x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r;
  });
  const scanSpawn = (zones, pad = 0.95) => {
    const out = [];
    for (const zn of zones) {
      for (let z = zn.z0 + 0.9; z <= zn.z1 - 0.9; z += 2.15) {
        for (let x = zn.x0 + 0.9; x <= zn.x1 - 0.9; x += 2.15) {
          if (isSafe(x, z)) continue;
          if (Math.hypot(x - layout.spawn.x, z - layout.spawn.z) < 4.5) continue;
          if (overlapsCollider(x, z, pad)) continue;
          out.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
        }
      }
    }
    return out;
  };
  for (const enc of encounters) enc.spawnPoints = scanSpawn(enc.spawnZones);
  for (const e of encounters) for (const p of e.spawnPoints) spawnPoints.push(p);

  // ---------- 13. 运行状态 / 世界对象接口 ----------
  baseColliders.push(...colliders.map(c => c));
  let currentQuality = 'high'; let dbgGroup = null;
  const world = {
    mode: 'act1', title: meta.title, layout, seed: layout.seed, meta,
    colliders, fineColliders: [], mapRects, spawnPoints, spawn: { ...layout.spawn }, sun, hemi, fill, rim, ambient,
    playBounds: { minX: -47.4, maxX: 47.4, minZ: 1.0, maxZ: 328.8 },
    flowMin: -50, flowMax: 346,
    mapView: { cx: 0, cz: 172, half: 190 },
    roofedBoxes, lighthouse: { group: lighthouse, info: meta.lighthouse },
    chest: { x: chestState.x, z: chestState.z, opened: () => chestState.opened },
    openChest,
    isChestOpened: () => chestState.opened,
    gateIds: Object.keys(gates),
    branchGateIds: { left: ['gate_branch_entry_left', 'gate_branch_exit_left'], right: ['gate_branch_entry_right', 'gate_branch_exit_right'] },
    districtAt(x, z) {
      if (z < 32) return { id: 'checkpoint', name: '南部检查站' };
      if (z < 74) return { id: 'mod1', name: `${seg1.moduleId} · ${seg1.name}` };
      if (z < 116) return { id: 'mod2', name: `${seg2.moduleId} · ${seg2.name}` };
      if (z < 154) return { id: 'tide03', name: 'TIDE·03 号仓' };
      if (z < 200) return { id: 'corridor', name: '临海防雨补给走廊' };
      if (z < 240) return meta.branchChoice === 'right' || (x > 0 && !meta.branchChoice) ? { id: 'branch_right', name: '穹顶海窟 · 开阔远距' } : { id: 'branch_left', name: '潮蚀窄窟 · 近战突袭' };
      if (z < 258.4) return { id: 'merge', name: '洞窟汇合口' };
      return { id: 'pier', name: '北部外闸门码头' };
    },
    isCorridor(x, z) { return pointInRect(x, z, meta.corridor, 0); },
    isSafeZone(x, z) { return isSafe(x, z); },
    isRoofedAt,
    isSheltered(x, z) { return isRoofedAt(x, z); },
    isPuddle(x, z) { for (const p of puddleZones) if (pointInRect(x, z, p, 0)) return true; return false; },
    puddleAt(x, z) { return this.isPuddle(x, z); },
    wetFieldAt(x, z) { return this.isPuddle(x, z) || this.isCorridor(x, z) ? 0.68 : 0.46; },
    waterBulletImpact() { return false; },
    queueWaveImpulse() { }, warmWave() { }, setViewportH() { },
    setQuality(q) { currentQuality = q; const count = q === 'low' ? Math.floor(RAIN_N * 0.45) : RAIN_N; rainGeo.setDrawRange(0, count * 2); },
    districtFallback: { id: 'checkpoint', name: '南部检查站' },
    sunDir: new THREE.Vector3(-0.42, 0.74, -0.38).normalize(),
    ssrMaskTex: null, ssrMaskHalf: 0, wetFieldTex: null, rippleA: null, rippleB: null, waveTex: null, waveRect: null,
    lampRefPos: [], lampDefs: [], triCount: 0, FOG_COLOR,
    menuPose: { pos: [-23, 14, -8], look: [0, 4, 90] },
    get gates() { return gates; },
    openGate, isGateOpen, selectBranch,
    get branchChoice() { return meta.branchChoice; },
    setColliderDebug(on) {
      if (on && !dbgGroup) {
        dbgGroup = new THREE.Group(); dbgGroup.name = 'ACT1_DEBUG_COLLIDERS'; const mat = new THREE.LineBasicMaterial({ color: 0x47e0b0 });
        for (const c of colliders) { if (c.type !== 'box') continue; const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.max(0.05, c.x1 - c.x0), Math.max(0.1, c.y1 - c.y0), Math.max(0.05, c.z1 - c.z0))); const l = new THREE.LineSegments(g, mat); l.position.set((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2); dbgGroup.add(l); }
        root.add(dbgGroup);
      }
      if (dbgGroup) dbgGroup.visible = !!on;
    },
    get colliderDebug() { return dbgGroup; },
    resetState() {
      colliders.length = 0; for (const c of baseColliders) colliders.push(c);
      for (const id in gates) { const g = gates[id]; g.open = false; g.locked = false; g.openT = 0; g.targetOpen = 0; g.group.position.y = 0; applyGateVisual(g); }
      chestState.opened = false; chestState.openT = 0; chestRefs.opened = false; chestRefs.openT = 0; chestRefs.lidPivot.rotation.x = 0; chestRefs.innerGlow.visible = false; chestRefs.light.intensity = 2.8; chestRefs.shaft.material.opacity = 0.16;
      meta.branchChoice = null; meta.branchChosenAt = null; meta.corridorResupplied = false; meta.visitedVisits = {}; meta.clearedEncounters = {}; meta.chest.opened = false;
      for (const enc of encounters) { enc.state = 'idle'; enc.spawned = 0; enc.remainingToSpawn = 0; enc.cleared = false; enc.waveIndex = -1; enc.waveList = []; enc.waveGap = 0; enc.aliveCount = 0; enc.pendingChest = false; }
      enemiesFlowDirty = true;
    },
    update(dt, px, pz, clock) {
      // 雨幕逐滴按自身世界 (x,z) 判断顶棚遮蔽：落在屋顶/洞顶/雨棚内 → 该滴移至地平线以下不绘制；室外照常下雨
      rainLines.visible = true; rainLines.position.x = px; rainLines.position.z = pz;
      const pos = rainGeo.attributes.position; let hidden = 0, visible = 0;
      for (let i = 0; i < RAIN_N; i++) {
        let y = rainY[i] - rainSpeed[i] * dt; if (y < 0) y += 26; rainY[i] = y;
        const wx = px + rainX[i], wz = pz + rainZ[i];
        if (isRoofedAt(wx, wz)) { hidden++; pos.setY(i * 2, -80); pos.setY(i * 2 + 1, -79); }
        else { visible++; pos.setY(i * 2, y); pos.setY(i * 2 + 1, y + 0.55); }
      }
      pos.needsUpdate = true;
      this._rainDebug = { total: RAIN_N, hidden, visible, mode: 'per_drop_world_xz', roofedBoxes: roofedBoxes.length, visibleFlagForcedTrue: rainLines.visible };
      // 闸门开启动画：门板在固定组内收进上梁槽位（组本身 y 恒为 0）
      for (const id in gates) {
        const g = gates[id]; if (g.openT !== g.targetOpen) {
          const dir = Math.sign(g.targetOpen - g.openT); g.openT = Math.min(1, Math.max(0, g.openT + dir * Math.min(Math.abs(g.targetOpen - g.openT), dt * 2.9)));
          applyGateVisual(g);
        }
      }
      // 潮汐宝藏箱开盖动画 + 暖光呼吸
      if (chestRefs.opened && chestRefs.openT < 1) {
        chestRefs.openT = Math.min(1, chestRefs.openT + dt * 2.2); const e = 1 - Math.pow(1 - chestRefs.openT, 3);
        chestRefs.lidPivot.rotation.x = -1.12 * e; chestRefs.innerGlow.visible = chestRefs.openT > 0.06;
      }
      if (chestRefs.opened) { const pulse = 0.5 + 0.5 * Math.sin(clock * 2.6); chestRefs.light.intensity = 3.3 + pulse * 1.2; chestRefs.shaft.material.opacity = 0.20 + pulse * 0.06; }
      // 灯塔光束缓慢旋转 + 泛光微呼吸
      if (lighthouse) { const b = lighthouse.children.find(c => c.userData && c.userData.spin); if (b) b.rotation.y = clock * 0.105; }
      const pulse = 0.72 + 0.28 * Math.sin(clock * 3.2); M.lampRed.emissiveIntensity = 1.7 + pulse * 0.5;
    },
    dispose() { if (dbgGroup) { try { dbgGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } catch (e) { } dbgGroup = null; } },
    _resources: resources,
    get rainStats() { return this._rainDebug || null; },
    get metaDebug() {
      return {
        seed: meta.seed, modules: layout.moduleIds, routeLength: layout.routeLength, branchChoice: meta.branchChoice, roofedBoxes: roofedBoxes.map(r => r.id),
        groundLayers: meta.groundLayers, chest: { x: meta.chest.x, z: meta.chest.z, opened: chestState.opened },
        pier: meta.pier, lighthouse: meta.lighthouse, rain: this._rainDebug,
        gates: Object.fromEntries(Object.entries(gates).map(([k, g]) => [k, { open: g.open, locked: g.locked, openT: +g.openT.toFixed(2), activeCollider: colliders.includes(g.collider), debug: g.debug, panelBottom: +g.panel.position.y.toFixed(3), panelScaleY: +g.panel.scale.y.toFixed(3), groupY: +g.group.position.y.toFixed(3) }])),
        encounters: encounters.map(e => ({ id: e.id, title: e.title, state: e.state, cleared: e.cleared, waves: e.waveCount, perWave: e.waves.map(w => w.entries.length), enemyTotal: e.enemyTotal, spawnPoints: e.spawnPoints.length, gateId: e.gateId, gateIds: e.gateIds, branchSide: e.branchSide || null, style: e.style })),
        corridorResupplied: meta.corridorResupplied, clearedEncounters: Object.keys(meta.clearedEncounters),
      };
    },
  };
  let enemiesFlowDirty = false;
  world.isFlowDirty = () => enemiesFlowDirty; world.clearFlowDirty = () => { enemiesFlowDirty = false; };
  world.metaDebugSpawnCounts = Object.fromEntries(encounters.map(e => [e.id, e.spawnPoints.length]));
  world.metaDebugGates = Object.fromEntries(Object.entries(gates).map(([k, g]) => [k, { open: g.open, locked: g.locked, panelTopFixed: g.yTop, groupY: g.group.position.y }]));
  return world;
}
