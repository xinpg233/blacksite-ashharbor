// BUILD 68 阶段 B + 精简 C · 第一幕（Act1）场景构建、模块几何/碰撞、双门/闸门、安全走廊与灯塔
import * as THREE from 'three';
import { createLayout, ACT1_DIMS, MODULE_ROSTER, pointInRect } from './map_gen.js?v=68.0';

const V = '68.0';
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];

export async function buildAct1World(renderer, scene, opts = {}) {
  const layout = createLayout(opts.seed || '682026');
  const root = new THREE.Group(); root.name = 'ACT1_WORLD_ROOT';
  scene.add(root);
  const resources = [];
  const reg = (kind, label, ref) => { if (ref) resources.push({ worldId: 'act1', kind, label, ref, status: 'live' }); return ref; };
  const colliders = [];
  const mapRects = [];
  const gates = {};
  const baseColliders = [];
  const lamps = [];
  const puddleZones = [];
  const roofZones = [];
  const spawnPoints = [];

  // ---------- 0. 贴图（全部从本地 v3/assets/tex 读取，统一 ?v=68.0） ----------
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

  // 程序化警示纹 / 文字牌 / 碎石
  const canvasTex = (label, w, h, draw, repeat = false) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    reg('texture', `act1:${label}`, t); return t;
  };
  const hazardTex = canvasTex('hazard', 128, 128, (g, w, h) => {
    g.fillStyle = '#c5951c'; g.fillRect(0, 0, w, h); g.fillStyle = '#181510';
    for (let i = -h; i < w + h; i += 44) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + 22, h); g.lineTo(i + h + 22, 0); g.lineTo(i + h, 0); g.closePath(); g.fill(); }
  }, true);
  const signTex = (label, lines, color = '#e9e4d6', bg = 'rgba(8,12,14,0.82)') => canvasTex(label, 512, 160, (g, w, h) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.strokeStyle = 'rgba(233,228,214,0.55)'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((ln, i) => {
      g.font = `${i === 0 ? '900' : '700'} ${i === 0 ? 74 : 36}px "Noto Sans CJK SC","Microsoft YaHei",sans-serif`;
      g.fillText(ln, w / 2, h * (0.34 + i * 0.34));
    });
  });

  // ---------- 1. 材质 ----------
  const matCache = {};
  const mkMat = (name, p) => {
    if (matCache[name]) return matCache[name];
    const m = new THREE.MeshStandardMaterial(p); m.name = name; matCache[name] = m;
    reg('material', `act1:mat:${name}`, m); return m;
  };
  const pbr = (name, set, opts = {}) => mkMat(name, {
    map: tex[set] && tex[set].d || null, normalMap: tex[set] && tex[set].n || null,
    normalScale: new THREE.Vector2(opts.ns || 0.55, opts.ns || 0.55),
    color: opts.color ?? 0xffffff, roughness: opts.rough ?? 0.72, metalness: opts.metal ?? 0.18,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true, polygonOffset: !!opts.polygonOffset,
    polygonOffsetFactor: opts.polygonOffset ? -2 : 0, polygonOffsetUnits: opts.polygonOffset ? -2 : 0,
  });
  const M = {
    road: pbr('act1_road_wet', 'road', { color: 0x79868d, rough: 0.24, metal: 0.28, ns: 0.75 }),
    conc: pbr('act1_concrete_floor', 'conc', { color: 0x879191, rough: 0.68, metal: 0.1, ns: 0.55 }),
    sand: pbr('act1_sand', 'sand', { color: 0xb0a58e, rough: 0.82, metal: 0.03, ns: 0.5 }),
    wall: pbr('act1_concrete_wall', 'wall', { color: 0x747d80, rough: 0.78, metal: 0.12, ns: 0.65 }),
    wallDark: pbr('act1_wall_dark', 'wall', { color: 0x3c4549, rough: 0.76, metal: 0.2, ns: 0.65 }),
    warehouse: pbr('act1_tide_rust', 'rust', { color: 0x9b7860, rough: 0.68, metal: 0.38, ns: 0.8 }),
    warehouseDark: pbr('act1_tide_rust_dark', 'rust', { color: 0x5d4c43, rough: 0.7, metal: 0.4, ns: 0.8 }),
    roof: pbr('act1_corridor_roof', 'rust', { color: 0x7b766d, rough: 0.55, metal: 0.5, ns: 0.8 }),
    contBlue: pbr('act1_container_blue', 'blue', { color: 0x577a91, rough: 0.55, metal: 0.28, ns: 0.75 }),
    contRed: pbr('act1_container_red', 'red', { color: 0x8f5045, rough: 0.58, metal: 0.26, ns: 0.75 }),
    contOchre: pbr('act1_container_ochre', 'ochre', { color: 0xa0834b, rough: 0.6, metal: 0.24, ns: 0.75 }),
    steel: pbr('act1_steel', 'steel', { color: 0x6d7a81, rough: 0.34, metal: 0.62, ns: 0.45 }),
    steelDark: mkMat('act1_steel_dark', { color: 0x1b2328, roughness: 0.4, metalness: 0.68 }),
    chalk: mkMat('act1_chalk', { color: 0xe1dacb, roughness: 0.86, metalness: 0.02 }),
    chalkShade: mkMat('act1_chalk_shade', { color: 0xa9a496, roughness: 0.9, metalness: 0.02 }),
    rock: mkMat('act1_rock', { color: 0x2e3839, roughness: 0.94, metalness: 0.04 }),
    wood: mkMat('act1_wood', { color: 0x5e4a34, roughness: 0.82, metalness: 0.03 }),
    hazard: mkMat('act1_hazard', { map: hazardTex, roughness: 0.62, metalness: 0.28, color: 0xc7b98e }),
    lampWarm: mkMat('act1_lamp_warm', { color: 0xffd49a, emissive: 0xffa63c, emissiveIntensity: 3.0, roughness: 0.35 }),
    lampCool: mkMat('act1_lamp_cool', { color: 0xc6d9e5, emissive: 0x9cc7e2, emissiveIntensity: 2.0, roughness: 0.4 }),
    lampRed: mkMat('act1_lamp_red', { color: 0xff614b, emissive: 0xff2a1c, emissiveIntensity: 2.5, roughness: 0.4 }),
    lampAmber: mkMat('act1_lamp_amber', { color: 0xffc06a, emissive: 0xff8a1e, emissiveIntensity: 2.8, roughness: 0.36 }),
    glass: mkMat('act1_glass', { color: 0x213e4e, roughness: 0.08, metalness: 0.72, transparent: true, opacity: 0.72 }),
    glassWarm: mkMat('act1_glass_warm', { color: 0x8b5e2a, emissive: 0xffa53a, emissiveIntensity: 1.2, roughness: 0.4 }),
    water: mkMat('act1_water', { color: 0x1d3743, roughness: 0.16, metalness: 0.55, transparent: true, opacity: 0.9 }),
    sea: mkMat('act1_sea', { color: 0x19313b, roughness: 0.24, metalness: 0.46 }),
    puddle: mkMat('act1_puddle', { color: 0x182a33, roughness: 0.06, metalness: 0.72, transparent: true, opacity: 0.58, depthWrite: false, polygonOffset: true }),
    rain: mkMat('act1_rain', { color: 0xb5cedb, transparent: true, opacity: 0.26, depthWrite: false }),
  };
  M.rain.fog = false;

  // ---------- 2. 几何辅助 ----------
  const addGeo = (label, geo, uvS = null) => {
    if (uvS && geo.attributes && geo.attributes.uv) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvS[0], uv.getY(i) * uvS[1]);
      uv.needsUpdate = true;
    }
    reg('geometry', `act1:geo:${label}`, geo); return geo;
  };
  const mesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = false; m.receiveShadow = true; parent.add(m); return m;
  };
  const boxG = (label, w, h, d, uvS = null) => addGeo(label, new THREE.BoxGeometry(w, h, d), uvS);
  const boxMesh = (label, w, h, d, mat, x, y, z, uvS = null, ry = 0) => mesh(boxG(label, w, h, d, uvS || [Math.max(1, w / 4), Math.max(1, h / 4)]), mat, x, y, z, 0, ry, 0);
  const addCol = (x0, x1, z0, z1, y0, y1, tag = 'wall', kind = 'wall', map = true) => {
    const c = { type: 'box', x0, x1, z0, z1, y0, y1, tag };
    colliders.push(c);
    if (map) mapRects.push({ kind, x0, x1, z0, z1 });
    return c;
  };
  const solidBox = (label, w, h, d, mat, x, y, z, opts = {}) => {
    const m = boxMesh(label, w, h, d, mat, x, y, z, opts.uv, opts.ry || 0);
    if (opts.ry) m.rotation.y = opts.ry;
    if (!opts.noCol) addCol(x - w / 2, x + w / 2, z - d / 2, z + d / 2, Math.max(0, y - h / 2), y + h / 2, opts.tag || label, opts.mapKind || 'wall', opts.map !== false);
    return m;
  };
  const wallH = (x0, x1, z, mat, h = 4.2, thick = 0.45, tag = 'wall', opts = {}) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    const y0 = opts.y0 || 0, y1 = opts.y1 ?? h;
    const m = boxMesh(tag, w, y1 - y0, thick, mat, cx, (y0 + y1) / 2, z, [Math.max(1, w / 3), Math.max(1, (y1 - y0) / 3)]);
    if (opts.noCol !== true) addCol(x0, x1, z - thick / 2, z + thick / 2, y0, y1, tag, opts.mapKind || 'wall', opts.map !== false);
    return m;
  };
  const wallV = (x, z0, z1, mat, h = 4.2, thick = 0.45, tag = 'wall', opts = {}) => {
    const d = z1 - z0, cz = (z0 + z1) / 2;
    const y0 = opts.y0 || 0, y1 = opts.y1 ?? h;
    const m = boxMesh(tag, thick, y1 - y0, d, mat, x, (y0 + y1) / 2, cz, [Math.max(1, d / 3), Math.max(1, (y1 - y0) / 3)]);
    if (opts.noCol !== true) addCol(x - thick / 2, x + thick / 2, z0, z1, y0, y1, tag, opts.mapKind || 'wall', opts.map !== false);
    return m;
  };
  const addPlaneSign = (texMap, w, h, x, y, z, ry = 0, opacity = 1) => {
    const mat = mkMat(`signmat_${texMap.uuid}`, { map: texMap, transparent: true, opacity, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x2a2b28, emissiveMap: texMap, emissiveIntensity: 0.35 });
    const g = addGeo('sign', new THREE.PlaneGeometry(w, h));
    return mesh(g, mat, x, y, z, 0, ry, 0);
  };
  const pointLight = (x, y, z, color, intensity, dist, parent = root) => {
    const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, y, z); parent.add(l); return l;
  };
  const spotLightDefs = [];
  const puddle = (x, z, w, d, yr = 0) => {
    puddleZones.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    const g = addGeo('puddle', new THREE.PlaneGeometry(w, d));
    const m = mesh(g, M.puddle, x, 0.025, z, -Math.PI / 2, yr, 0);
    m.renderOrder = 2; return m;
  };

  // ---------- 3. 天空、海面、灯塔与远景 ----------
  if (skyTex) { scene.background = skyTex; scene.backgroundIntensity = 0.78; }
  else scene.background = new THREE.Color(0x748894);
  let envRT = null;
  try {
    if (skyTex) {
      const pm = new THREE.PMREMGenerator(renderer);
      envRT = pm.fromEquirectangular(skyTex);
      scene.environment = envRT.texture; scene.environmentIntensity = 0.72;
      reg('worldOwn', 'act1:envRT', { uuid: 'act1-env-rt', dispose() { try { envRT.dispose(); } catch (e) { } } });
      pm.dispose();
    }
  } catch (e) { console.warn('act1 env fail', e && e.message); }
  scene.fog = new THREE.FogExp2(0x6d8491, 0.0072);

  const hemi = new THREE.HemisphereLight(0xbfd3e4, 0x4c5a60, 1.72); root.add(hemi);
  const sun = new THREE.DirectionalLight(0xd5c9b9, 1.35); sun.position.set(-46, 62, -28); root.add(sun);
  const fill = new THREE.DirectionalLight(0x8fb4d0, 0.72); fill.position.set(38, 28, 70); root.add(fill);
  const rim = new THREE.DirectionalLight(0xa8c0cf, 0.35); rim.position.set(15, 18, -70); root.add(rim);

  // 海面（东侧 / 北侧）
  {
    const g = addGeo('sea', new THREE.PlaneGeometry(220, 360, 1, 1), [1, 1]);
    const sea = mesh(g, M.sea, 48, -0.28, 128, -Math.PI / 2, 0, 0); sea.receiveShadow = false;
    // 西侧防浪堤/岩岸
    boxMesh('west_dike', 26, 1.4, 300, M.wallDark, -37, 0.4, 130, [4, 30]);
  }
  // 官方原图“纤长白垩尖塔”：海蚀岛上的白色灯塔
  const lighthouse = new THREE.Group(); lighthouse.position.set(56, -0.2, 225); root.add(lighthouse);
  {
    const gIsle = addGeo('lighthouse_isle', new THREE.CylinderGeometry(13, 17, 5.5, 10));
    mesh(gIsle, M.rock, 0, 1.4, 0, 0, 0.2, 0, lighthouse);
    const gRock2 = addGeo('lighthouse_rock2', new THREE.ConeGeometry(5, 9, 7));
    mesh(gRock2, M.rock, -8, 1.8, -3, 0, 0.8, 0, lighthouse);
    mesh(gRock2, M.rock, 7, 1.2, 5, 0, 1.9, 0, lighthouse).scale.set(0.8, 0.6, 0.8);
    // 尖塔主体：纤长白垩锥形
    const gTower = addGeo('lighthouse_tower', new THREE.CylinderGeometry(1.05, 3.1, 42, 12));
    mesh(gTower, M.chalk, 0, 25.4, 0, 0, 0, 0, lighthouse);
    const gBase = addGeo('lighthouse_base', new THREE.CylinderGeometry(4.4, 5.3, 5.0, 12));
    mesh(gBase, M.chalkShade, 0, 4.4, 0, 0, 0, 0, lighthouse);
    // 飞扶壁 / 竖向白垩肋
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.2;
      const gRib = addGeo('lighthouse_rib', new THREE.BoxGeometry(0.8, 26, 1.5));
      const r = mesh(gRib, M.chalkShade, Math.sin(a) * 3.0, 17, Math.cos(a) * 3.0, 0.08, a, 0, lighthouse);
      r.scale.set(0.72, 1, 0.55);
      const gBut = addGeo('lighthouse_buttress', new THREE.BoxGeometry(0.55, 13, 4.2));
      mesh(gBut, M.chalk, Math.sin(a) * 4.4, 8.5, Math.cos(a) * 4.4, 0.34, a, 0, lighthouse);
      const gFinial = addGeo('lighthouse_finial', new THREE.ConeGeometry(0.42, 3.4, 5));
      mesh(gFinial, M.chalk, Math.sin(a) * 2.2, 49, Math.cos(a) * 2.2, 0, a, 0, lighthouse);
    }
    // 观景环 / 灯室
    const gRing = addGeo('lighthouse_ring', new THREE.CylinderGeometry(2.2, 2.2, 0.55, 14));
    mesh(gRing, M.steelDark, 0, 46.2, 0, 0, 0, 0, lighthouse);
    const gBalcony = addGeo('lighthouse_balcony', new THREE.CylinderGeometry(2.85, 2.55, 0.45, 16));
    mesh(gBalcony, M.steel, 0, 47.6, 0, 0, 0, 0, lighthouse);
    const gLantern = addGeo('lighthouse_lantern', new THREE.CylinderGeometry(1.35, 1.55, 3.1, 10));
    mesh(gLantern, M.glassWarm, 0, 49.2, 0, 0, 0, 0, lighthouse);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const gCol = addGeo('lighthouse_col', new THREE.BoxGeometry(0.17, 3.3, 0.17));
      mesh(gCol, M.steelDark, Math.sin(a) * 1.5, 49.2, Math.cos(a) * 1.5, 0, 0, 0, lighthouse);
    }
    const gCap = addGeo('lighthouse_cap', new THREE.ConeGeometry(1.85, 3.2, 10));
    mesh(gCap, M.chalkShade, 0, 52.1, 0, 0, 0, 0, lighthouse);
    const gSpire = addGeo('lighthouse_spire', new THREE.ConeGeometry(0.26, 4.4, 7));
    mesh(gSpire, M.chalk, 0, 55.2, 0, 0, 0, 0, lighthouse);
    // 破缺副塔/白垩尖柱
    const gSub = addGeo('lighthouse_sub', new THREE.ConeGeometry(1.35, 15, 7));
    mesh(gSub, M.chalkShade, -7.5, 8.5, 3.0, 0.12, 0.6, 0.08, lighthouse);
    mesh(gSub, M.chalkShade, 6.2, 6.2, -2.8, -0.1, 2.1, 0.05, lighthouse).scale.set(0.65, 0.72, 0.65);
    pointLight(0, 49.2, 0, 0xffb35c, 2.4, 28, lighthouse);
    const gBeacon = addGeo('lighthouse_beacon', new THREE.SphereGeometry(0.42, 10, 8));
    mesh(gBeacon, M.lampAmber, 0, 49.2, 0, 0, 0, 0, lighthouse);
    const beamG = addGeo('lighthouse_beam', new THREE.ConeGeometry(7.5, 68, 14, 1, true));
    const beamMat = mkMat('act1_beacon_beam', { color: 0xffd9a0, transparent: true, opacity: 0.07, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const beam = mesh(beamG, beamMat, 0, 49.2, 0, 0, 0, 0, lighthouse);
    beam.position.set(0, 49.2, 0); beam.rotation.z = Math.PI / 2; beam.position.x = 18; beam.userData.spin = true;
  }

  // 雨幕（跟随玩家，LineSegments）
  const RAIN_N = opts.isMobile ? 520 : 900;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_N * 6); const rainSpeed = new Float32Array(RAIN_N);
  for (let i = 0; i < RAIN_N; i++) {
    const x = (Math.random() - 0.5) * 62, y = Math.random() * 26, z = (Math.random() - 0.5) * 62;
    rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x - 0.07; rainPos[i * 6 + 4] = y + 0.55; rainPos[i * 6 + 5] = z + 0.03;
    rainSpeed[i] = 13 + Math.random() * 9;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  reg('geometry', 'act1:rain:geo', rainGeo);
  const rainMat = new THREE.LineBasicMaterial({ color: 0xbcd4e0, transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false });
  rainMat.name = 'act1_rain_lines'; reg('material', 'act1:mat:act1_rain_lines', rainMat);
  const rainLines = new THREE.LineSegments(rainGeo, rainMat); rainLines.frustumCulled = false; rainLines.name = 'ACT1_RAIN'; root.add(rainLines);

  // ---------- 4. 通用门禁 / 分闸 ----------
  const gateMake = (id, x0, x1, z0, z1, opts = {}) => {
    const h = opts.height || 3.6, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const grp = new THREE.Group(); grp.name = `GATE_${id}`; grp.position.set(cx, 0, cz); root.add(grp);
    const isWallZ = d < w; // 横向闸门（沿 X 展开）
    // 门框
    if (isWallZ) {
      const gFrame = addGeo(`${id}_frame`, new THREE.BoxGeometry(w + 0.35, 0.25, 0.34));
      mesh(gFrame, M.steelDark, 0, h, 0, 0, 0, 0, grp).position.y = h; grp.children[grp.children.length - 1].position.y = h;
      const gBar = addGeo(`${id}_bar`, new THREE.BoxGeometry(w - 0.35, h - 0.5, 0.12), [Math.max(1, w / 0.8), Math.max(1, h / 0.8)]);
      mesh(gBar, opts.lockedMat || M.steel, 0, (h - 0.5) / 2 + 0.2, 0, 0, 0, 0, grp);
      const gHaz = addGeo(`${id}_haz`, new THREE.BoxGeometry(w, 0.3, 0.18), [Math.max(1, w / 0.6), 1]);
      mesh(gHaz, opts.hazardMat || M.hazard, 0, h * 0.42, 0.09, 0, 0, 0, grp);
    } else {
      const gBar = addGeo(`${id}_bar`, new THREE.BoxGeometry(0.14, h - 0.4, d - 0.3), [1, Math.max(1, h / 0.8)]);
      mesh(gBar, M.steel, 0, (h - 0.4) / 2 + 0.2, 0, 0, 0, 0, grp);
      const gHaz = addGeo(`${id}_haz`, new THREE.BoxGeometry(0.2, 0.3, d), [1, Math.max(1, d / 0.6)]);
      mesh(gHaz, M.hazard, 0, h * 0.42, 0, 0, 0, 0, grp);
    }
    // 闸门上方警示灯
    const gLamp = addGeo(`${id}_lamp`, new THREE.SphereGeometry(0.15, 8, 6));
    const lamp = mesh(gLamp, opts.locked ? M.lampRed : M.lampAmber, 0, h + 0.3, 0, 0, 0, 0, grp);
    const col = { type: 'box', x0, x1, z0, z1, y0: 0, y1: opts.height || 3.6, tag: `gate:${id}`, gateId: id };
    const g = { id, x0, x1, z0, z1, w, d, h, cz, cx, group: grp, mesh: grp, collider: col, open: !!opts.open, locked: !!opts.locked, baseY: 0, targetY: 0, lamp };
    gates[id] = g;
    colliders.push(col);
    return g;
  };
  const gateRemoveCollider = (g) => { const i = colliders.indexOf(g.collider); if (i >= 0) colliders.splice(i, 1); };
  const openGate = (id) => {
    const g = gates[id]; if (!g || g.open) return false;
    g.open = true; g.targetY = g.h + 0.65; gateRemoveCollider(g);
    if (g.lamp) g.lamp.material = M.lampAmber;
    return true;
  };
  const isGateOpen = (id) => !!(gates[id] && gates[id].open);
  const selectBranch = (side) => {
    if (meta.branchChoice) return meta.branchChoice;
    if (side !== 'left' && side !== 'right') return null;
    meta.branchChoice = side;
    const sel = gates[`gate_branch_door_${side}`], other = gates[`gate_branch_door_${side === 'left' ? 'right' : 'left'}`];
    if (sel) openGate(sel.id);
    if (other) { other.locked = true; if (other.lamp) other.lamp.material = M.lampRed; other.mesh.traverse(o => { if (o.isMesh && o.material === M.steel) o.material = M.steelDark; }); }
    return side;
  };

  // ---------- 5. 地面 / 基础 ----------
  boxMesh('base_ground_west', 52, 0.3, 210, M.road, 0, -0.15, 105, [14, 50]);
  // 各段独立地面（更清晰的材质分工）
  boxMesh('ground_checkpoint', 28, 0.08, 32, M.conc, 0, -0.04, 16, [7, 8]);
  boxMesh('ground_mod1', 36, 0.08, 42, M.road, 0, -0.035, 53, [9, 10.5]);
  boxMesh('ground_mod2', 36, 0.08, 42, M.road, 0, -0.035, 95, [9, 10.5]);
  boxMesh('ground_tide', 38, 0.08, 38, M.conc, 0, -0.035, 135, [9.5, 9.5]);
  boxMesh('ground_corridor', 10, 0.06, 22, M.conc, 0, -0.02, 165, [2.5, 5.5]);
  boxMesh('ground_branch_l', 21.3, 0.07, 34, M.road, -11.35, -0.03, 193, [5, 8.5]);
  boxMesh('ground_branch_r', 21.3, 0.07, 34, M.road, 11.35, -0.03, 193, [5, 8.5]);
  // 码头圆形甲板（45x45 半圆）
  {
    const gDeck = addGeo('pier_deck', new THREE.CylinderGeometry(24, 24, 0.35, 40));
    mesh(gDeck, M.conc, 0, -0.17, ACT1_DIMS.pier.cz, 0, 0, 0);
  }

  // ---------- 6. 南部检查站 ----------
  {
    wallH(-14, 14, 0.1, M.wall, 3.4, 0.5, 'checkpoint_south_wall');
    wallV(-14, 0, 29.8, M.wall, 3.4, 0.5, 'checkpoint_west_wall');
    wallV(14, 0, 29.8, M.wall, 3.4, 0.5, 'checkpoint_east_wall');
    wallH(-14, -5, 29.6, M.wall, 4.0, 0.55, 'checkpoint_north_wall_L');
    wallH(5, 14, 29.6, M.wall, 4.0, 0.55, 'checkpoint_north_wall_R');
    gateMake('gate_checkpoint', -5, 5, 29.3, 29.9, { height: 4.0 });
    // 检查站雨棚（出生安全区）
    boxMesh('checkpoint_roof', 19, 0.22, 10.5, M.roof, 0, 4.7, 5.2, [5, 3]);
    roofZones.push({ x0: -9.5, x1: 9.5, z0: 0, z1: 10.5 });
    for (const sx of [-7.4, 7.4]) for (const sz of [1.4, 8.8]) solidBox('checkpoint_post', 0.36, 4.7, 0.36, M.steel, sx, 2.35, sz, { tag: 'checkpoint_post' });
    for (const sx of [-7.4, 0, 7.4]) boxMesh('checkpoint_beam', 0.22, 0.28, 10.4, M.steelDark, sx, 4.5, 5.2, [1, 4]);
    boxMesh('checkpoint_lamp_housing', 2.2, 0.14, 0.36, M.steelDark, 0, 4.4, 8.2);
    boxMesh('checkpoint_lamp_tube', 1.8, 0.08, 0.2, M.lampWarm, 0, 4.29, 8.2);
    pointLight(0, 4.0, 7.6, 0xffb865, 2.0, 13);
    // 检查站防线道具：沙袋 / 发电机 / 提示牌
    for (const [sx, sz, w, h, d] of [[-10.5, 14, 2.6, 1.2, 1.2], [10.5, 14, 2.6, 1.2, 1.2], [-11.2, 21, 2.0, 1.6, 1.8], [11.2, 21, 2.0, 1.6, 1.8], [-9.6, 26, 2.2, 1.5, 1.6], [9.6, 26, 2.2, 1.5, 1.6]]) {
      solidBox('checkpoint_crate', w, h, d, M.wallDark, sx, h / 2, sz, { tag: 'checkpoint_crate', mapKind: 'cont' });
    }
    boxMesh('checkpoint_gen', 2.4, 1.6, 2.0, M.steel, 10.2, 0.8, 21.2, [1.2, 1]);
    for (let i = 0; i < 3; i++) boxMesh('checkpoint_lightpole', 0.2, 4.6, 0.2, M.steelDark, i === 0 ? -12.4 : 12.4, 2.3, 12 + i * 6);
    for (const zz of [12, 18, 24]) { boxMesh('cp_lamp_tube', 0.24, 0.16, 0.8, M.lampCool, 11.9, 4.1, zz); pointLight(11.2, 3.9, zz, 0xbcd6e6, 1.25, 10); }
    addPlaneSign(signTex('sign_checkpoint', ['南部检查站', 'CHECKPOINT · SOUTH GATE']), 6.4, 2.0, 0, 5.4, 29.2, Math.PI);
    puddle(6, 14, 4.2, 2.4); puddle(-7, 23, 5.0, 2.0); puddle(2, 27, 3.0, 1.4);
  }

  // ---------- 7. 随机工业模块（A/B/C/D）通用外壳 + 各自主题 ----------
  const buildModuleShell = (seg, gateId) => {
    const s = seg.startZ, e = seg.endZ;
    wallV(-18, s, e, M.wall, 4.1, 0.5, `${seg.id}_west`);
    wallV(18, s, e, M.wall, 4.1, 0.5, `${seg.id}_east`);
    wallH(-18, -5, s, M.wall, 4.1, 0.5, `${seg.id}_south_L`, { noCol: true, map: false });
    wallH(5, 18, s, M.wall, 4.1, 0.5, `${seg.id}_south_R`, { noCol: true, map: false });
    wallH(-18, -5, e - 0.35, M.wall, 4.1, 0.55, `${seg.id}_north_L`);
    wallH(5, 18, e - 0.35, M.wall, 4.1, 0.55, `${seg.id}_north_R`);
    gateMake(gateId, -5, 5, e - 0.65, e - 0.05, { height: 4.0 });
    // 侧墙压顶
    for (const sx of [-18, 18]) boxMesh(`${seg.id}_coping`, 0.75, 0.22, e - s, M.steelDark, sx, 4.18, (s + e) / 2, [1, 14]);
    // 入口门柱
    for (const sx of [-5.3, 5.3]) boxMesh(`${seg.id}_gatepost`, 0.45, 4.6, 0.6, M.steelDark, sx, 2.3, e - 0.35);
    return { s, e, mid: (s + e) / 2 };
  };
  const buildModuleA = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    // 集装箱迷宫：左右两列箱体 + 堆叠，留出中央 7m 通道
    const mats = [M.contBlue, M.contRed, M.contOchre];
    const rows = [
      [-11.2, s + 10, 2.6, 6.2, 0], [-11.2, s + 19, 2.6, 6.2, 1], [-11.6, s + 29, 2.6, 6.2, 2],
      [11.2, s + 9, 2.6, 6.2, 1], [11.2, s + 20, 2.6, 6.2, 2], [11.6, s + 31, 2.6, 6.2, 0],
    ];
    for (const [x, z, w, d, mi] of rows) {
      solidBox('modA_container', w, 2.6, d, mats[mi], x, 1.3, z, { tag: 'container', mapKind: 'cont', uv: [2.2, 1.7] });
      // 上部堆叠箱（部分）
      const m2 = mats[(mi + 1) % 3];
      boxMesh('modA_container_top', 2.5, 2.5, 5.9, m2, x + (x < 0 ? -0.1 : 0.15), 3.85, z + 0.4, [2.1, 1.6]);
      // 箱体横肋
      for (let k = -2; k <= 2; k++) boxMesh('modA_corrugation', 0.1, 2.55, 0.16, M.steelDark, x + (x < 0 ? 1.31 : -1.31), 1.3, z + k * 1.05);
    }
    // 入口两侧矮箱/防撞墩
    for (const [x, z] of [[-7.8, s + 4.2], [7.8, s + 4.2], [-7.8, e - 12.5], [7.8, e - 12.5]]) solidBox('modA_crate', 1.4, 1.1, 1.4, M.wallDark, x, 0.55, z, { tag: 'crate', mapKind: 'cont' });
    // 顶部吊装架
    for (const sx of [-16.5, 16.5]) boxMesh('modA_frame', 0.35, 6.2, 0.35, M.steelDark, sx, 3.1, e - 4);
    boxMesh('modA_frame', 33.2, 0.4, 0.45, M.steelDark, 0, 6.2, e - 4);
    boxMesh('modA_frame', 0.45, 0.55, 12, M.steelDark, 0, 5.7, e - 10);
    pointLight(-8, 4.8, s + 17, 0xbed6e8, 1.5, 15); pointLight(9, 4.8, e - 15, 0xffbf78, 1.5, 15);
    addPlaneSign(signTex('sign_modA', ['A · 集装箱迷宫', 'CONTAINER MAZE']), 4.8, 1.5, 0, 4.8, s + 0.4, Math.PI);
    puddle(-5.2, s + 8, 2.4, 1.8); puddle(5.6, s + 24, 3.2, 2.0); puddle(-6, e - 8, 2.0, 1.5);
  };
  const buildModuleB = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    // 干船坞：中央下沉式步道与两侧船体骨架/龙门吊
    // 左侧半截船壳
    boxMesh('modB_hull_side', 1.1, 3.4, 22, M.warehouseDark, -12.2, 1.7, s + 22, [2, 6]);
    boxMesh('modB_hull_rib', 8.2, 0.45, 1.0, M.warehouse, -9.6, 3.1, s + 14, [3, 1]);
    boxMesh('modB_hull_rib', 8.2, 0.45, 1.0, M.warehouse, -9.6, 3.1, s + 21, [3, 1]);
    boxMesh('modB_hull_rib', 8.2, 0.45, 1.0, M.warehouse, -9.6, 3.1, s + 28, [3, 1]);
    solidBox('modB_hull_block', 7.0, 2.4, 18, M.wallDark, -11.5, 1.2, s + 22, { tag: 'modB_hull', mapKind: 'bld' });
    // 右侧船坞墙 / 吊机
    solidBox('modB_wing_wall', 4.2, 4.5, 20, M.wall, 13.4, 2.25, s + 22, { tag: 'modB_wall' });
    for (const zz of [s + 8, s + 34]) {
      boxMesh('modB_crane_col', 0.5, 8.5, 0.5, M.steelDark, 12.4, 4.25, zz);
    }
    boxMesh('modB_crane_beam', 0.7, 0.7, 34, M.steelDark, 12.4, 8.5, s + 21);
    boxMesh('modB_crane_arm', 18, 0.42, 0.42, M.steelDark, 4.5, 8.1, s + 20);
    boxMesh('modB_hook_cable', 0.08, 6.5, 0.08, M.steelDark, -3.4, 4.85, s + 20);
    boxMesh('modB_hook', 0.7, 0.5, 0.5, M.hazard, -3.4, 1.45, s + 20);
    // 步道金属栈板
    for (let k = 0; k < 4; k++) boxMesh('modB_catwalk', 3.0, 0.15, 3.4, M.steel, 0, 0.075, s + 8 + k * 8.2, [1, 2]);
    for (const [x, z, w, d] of [[-7, s + 36, 4, 1.8], [7, s + 35, 3, 2], [7, s + 11, 2, 2]]) solidBox('modB_crate', w, 1.2, d, M.wallDark, x, 0.6, z, { tag: 'crate', mapKind: 'cont' });
    // 水面 / 水坑
    boxMesh('modB_water', 5.5, 0.04, 12, M.water, 6.2, 0.02, s + 18);
    puddle(-5, s + 12, 3, 1.9); puddle(4.8, s + 31, 3.6, 2.2);
    // 黄色龙门吊灯与信号
    boxMesh('modB_beacon', 0.35, 0.35, 0.35, M.lampAmber, 12.4, 6.4, s + 10); pointLight(5, 6.6, s + 22, 0xc7dce8, 1.6, 20); pointLight(-5, 3.2, s + 34, 0xffb35c, 1.3, 12);
    addPlaneSign(signTex('sign_modB', ['B · 干船坞', 'DRY DOCK 02']), 4.8, 1.5, 0, 4.7, s + 0.4, Math.PI);
  };
  const buildModuleC = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    // 铁路调车场：铁轨、平板货车、信号灯
    for (let i = 0; i < 2; i++) {
      const x = -10.5 + i * 21;
      for (let z = s + 4; z < e - 2; z += 6) {
        boxMesh('modC_rail', 0.13, 0.1, 5.2, M.steelDark, x - 0.9, 0.04, z);
        boxMesh('modC_rail', 0.13, 0.1, 5.2, M.steelDark, x + 0.9, 0.04, z);
        boxMesh('modC_sleeper', 2.5, 0.08, 0.22, M.wood, x, 0.035, z - 2.3, [1, 1]);
      }
    }
    // 两节货运车厢作为掩体
    solidBox('modC_wagon1', 3.2, 2.7, 10.5, M.warehouseDark, -10.2, 1.65, s + 14, { tag: 'train', mapKind: 'cont', uv: [2, 4] });
    boxMesh('modC_wagon_roof', 3.3, 0.28, 10.4, M.rustRoof || M.roof, -10.2, 3.05, s + 14, [1, 4]);
    solidBox('modC_wagon2', 3.2, 2.7, 11.5, M.contOchre, 10.4, 1.65, s + 27, { tag: 'train', mapKind: 'cont', uv: [2, 4] });
    boxMesh('modC_wagon_roof2', 3.3, 0.28, 11.4, M.roof, 10.4, 3.05, s + 27, [1, 4]);
    boxMesh('modC_buffer', 3.4, 0.6, 0.5, M.hazard, 10.4, 0.4, s + 20.5);
    boxMesh('modC_buffer', 3.4, 0.6, 0.5, M.hazard, -10.2, 0.4, s + 6.5);
    // 道岔信号机
    for (const [x, z] of [[-4.6, s + 9], [4.6, s + 28], [-4.6, e - 8]]) {
      boxMesh('modC_signal_pole', 0.16, 3.8, 0.16, M.steelDark, x, 1.9, z);
      boxMesh('modC_signal_head', 0.42, 1.1, 0.32, M.steelDark, x, 3.55, z);
      boxMesh('modC_signal_lamp', 0.2, 0.2, 0.12, (z < s + 15 ? M.lampRed : M.lampAmber), x, 3.82, z + 0.17);
      pointLight(x, 3.2, z, z < s + 15 ? 0xff4a35 : 0xffb040, 1.15, 10);
    }
    // 小堆场箱体
    for (const [x, z] of [[-6.5, s + 30], [6.5, s + 10], [6.5, s + 35], [-14.5, s + 33]]) solidBox('modC_crate', 1.8, 1.15, 1.8, M.wallDark, x, 0.575, z, { tag: 'crate', mapKind: 'cont' });
    puddle(-4.5, s + 24, 3.2, 2); puddle(5.5, s + 6, 2.2, 1.4);
    addPlaneSign(signTex('sign_modC', ['C · 铁路调车场', 'RAIL YARD 04']), 4.8, 1.5, 0, 4.7, s + 0.4, Math.PI);
  };
  const buildModuleD = (seg, gateId) => {
    const { s, e } = buildModuleShell(seg, gateId);
    // 白垩潮蚀坑：浅水/白垩岩柱/钙化骨块
    boxMesh('modD_chalk_floor', 14, 0.03, 34, M.sand, 0, 0.015, s + 21, [3, 8]);
    // 浅水洼
    boxMesh('modD_shallow1', 5.0, 0.035, 7.0, M.water, 2.2, 0.03, s + 13);
    boxMesh('modD_shallow2', 4.2, 0.035, 6.0, M.water, -3.6, 0.03, s + 29);
    const chalkPillars = [[-11, s + 10, 1.8], [-12.5, s + 23, 2.3], [11.6, s + 14, 2.0], [12.2, s + 30, 1.7], [-9.5, s + 35, 1.5], [9.6, s + 36, 1.9]];
    for (const [x, z, r] of chalkPillars) {
      const g1 = addGeo('modD_pillar', new THREE.CylinderGeometry(r * 0.55, r, 4.8, 7));
      mesh(g1, M.chalk, x, 2.4, z);
      addCol(x - r * 0.7, x + r * 0.7, z - r * 0.7, z + r * 0.7, 0, 4.8, 'chalk_pillar');
      const g2 = addGeo('modD_pillar_cap', new THREE.ConeGeometry(r * 0.68, 1.6, 7));
      mesh(g2, M.chalkShade, x + 0.2, 5.5, z - 0.1);
    }
    // 散落白垩块与骨状结构（低矮，不挡主路）
    for (const [x, z, sc] of [[-6.4, s + 7, 1.0], [6.8, s + 20, 1.2], [-6.2, s + 27, 0.8], [5.8, s + 33, 1.0], [0.2, s + 39, 0.9]]) {
      const g = addGeo('modD_chalk_chunk', new THREE.IcosahedronGeometry(0.85, 0));
      const m = mesh(g, M.chalkShade, x, 0.45 * sc, z, 0.4, x, 0.2); m.scale.set(sc, sc * 0.62, sc * 1.2);
    }
    for (let i = 0; i < 5; i++) boxMesh('modD_rib', 0.15, 1.7, 0.15, M.chalkShade, -6 + i * 3, 0.85, s + 37.5, [1, 1], 0.3);
    pointLight(0, 4.2, s + 21, 0xbfd7e2, 1.3, 18);
    puddle(-2, s + 8, 2.6, 1.6); puddle(5, s + 26, 2.8, 1.8);
    addPlaneSign(signTex('sign_modD', ['D · 白垩潮蚀坑', 'CHALK TIDAL PIT']), 4.8, 1.5, 0, 4.7, s + 0.4, Math.PI);
  };

  const seg1 = layout.segments.find(s => s.id === 'mod1');
  const seg2 = layout.segments.find(s => s.id === 'mod2');
  // 门洞过渡墙：避免门两侧露出缝隙
  wallH(-18, -14, 32, M.wall, 4.1, 0.5, 'transition_32_L', { noCol: true, map: false });
  wallH(14, 18, 32, M.wall, 4.1, 0.5, 'transition_32_R', { noCol: true, map: false });
  wallV(-5, 29.8, 32, M.wall, 4.0, 0.5, 'tunnel_cp_mod1_L'); wallV(5, 29.8, 32, M.wall, 4.0, 0.5, 'tunnel_cp_mod1_R');
  const builders = { A: buildModuleA, B: buildModuleB, C: buildModuleC, D: buildModuleD };
  builders[seg1.moduleId](seg1, 'gate_mod1');
  builders[seg2.moduleId](seg2, 'gate_mod2');
  // 模块2→TIDE 门洞过渡
  wallH(-19, -18, 116, M.wall, 4.1, 0.45, 'transition_116_L', { noCol: true, map: false });
  wallH(18, 19, 116, M.wall, 4.1, 0.45, 'transition_116_R', { noCol: true, map: false });
  wallV(-5, 115.6, 116, M.wall, 4.0, 0.5, 'tunnel_mod2_tide_L'); wallV(5, 115.6, 116, M.wall, 4.0, 0.5, 'tunnel_mod2_tide_R');

  // ---------- 8. TIDE·03 号仓（24×26m 本体保留：南双门 / 东单门 / 北窗 / 西窗，不开北门） ----------
  {
    const W = ACT1_DIMS.tide03.warehouse; // x -12..12, z 118..144, h 8.2
    wallV(-19, 116, 154, M.wall, 4.0, 0.5, 'tide_west_outer');
    wallV(19, 116, 154, M.wall, 4.0, 0.5, 'tide_east_outer');
    wallH(-19, -5, 116, M.wall, 4.0, 0.55, 'tide_south_outer_L');
    wallH(5, 19, 116, M.wall, 4.0, 0.55, 'tide_south_outer_R');
    wallH(-19, -5, 153.4, M.wall, 4.0, 0.55, 'tide_north_outer_L');
    wallH(5, 19, 153.4, M.wall, 4.0, 0.55, 'tide_north_outer_R');
    gateMake('gate_tide', -5, 5, 153.05, 153.65, { height: 4.0 });
    // 仓库外墙（厚 0.42m，高 8.2m）
    const t = 0.42, H = 8.2, zS = 118, zN = 144, xW = -12, xE = 12;
    const wmat = M.warehouse;
    // 南墙：两扇双开门（中心 x=-3.2 / +3.2，各宽 4.8m）
    wallH(xW, -5.6, zS, wmat, H, t, 'tide_south_L', { map: false });
    wallH(-0.8, 0.8, zS, wmat, H, t, 'tide_south_mid', { map: false });
    wallH(5.6, xE, zS, wmat, H, t, 'tide_south_R', { map: false });
    for (const [dx0, dx1] of [[-5.6, -0.8], [0.8, 5.6]]) {
      // 门楣
      boxMesh('tide_door_lintel', dx1 - dx0, 3.0, t, wmat, (dx0 + dx1) / 2, 6.7, zS, [2, 1.2]);
      addCol(dx0, dx1, zS - t / 2, zS + t / 2, 5.2, H, 'tide_lintel');
      // 两侧滑门扇（打开状态）
      boxMesh('tide_sliding_door', 0.35, 5.2, 2.4, M.warehouseDark, dx0 - 0.35, 2.6, zS - 0.35, [1.2, 2]);
      boxMesh('tide_sliding_door', 0.35, 5.2, 2.4, M.warehouseDark, dx1 + 0.35, 2.6, zS - 0.35, [1.2, 2]);
    }
    // 东墙：单扇门（中心 z=131.2，宽 3.8m）
    const dE0 = 129.3, dE1 = 133.1;
    wallV(xE, zS, dE0, wmat, H, t, 'tide_east_S', { map: false });
    wallV(xE, dE1, zN, wmat, H, t, 'tide_east_N', { map: false });
    boxMesh('tide_east_lintel', t, 3.0, dE1 - dE0, wmat, xE, 6.7, (dE0 + dE1) / 2, [1, 1.2]);
    addCol(xE - t / 2, xE + t / 2, dE0, dE1, 5.2, H, 'tide_lintel');
    boxMesh('tide_east_door_slide', 2.6, 5.2, 0.32, M.warehouseDark, xE + 0.55, 2.6, dE1 + 0.9, [1.2, 2]);
    // 北墙：7 扇高窄窗（保留原窗，不设北门）
    wallH(xW, xE, zN, wmat, H, t, 'tide_north', { map: false });
    for (let i = 0; i < 7; i++) {
      const wx = -9 + i * 3;
      boxMesh('tide_north_window', 0.78, 2.3, 0.12, M.glass, wx, 5.3, zN + t / 2 + 0.06);
      boxMesh('tide_north_window_frame', 0.15, 2.55, 0.18, M.chalkShade, wx, 5.3, zN + t / 2 + 0.08);
      boxMesh('tide_north_window_sill', 0.95, 0.14, 0.32, M.chalkShade, wx, 4.05, zN + t / 2 + 0.05);
    }
    // 西墙：3 扇窗 + 落水管
    wallV(xW, zS, zN, wmat, H, t, 'tide_west', { map: false });
    for (const wz of [124, 131, 138]) {
      boxMesh('tide_west_window', 0.12, 2.1, 1.5, M.glass, xW - t / 2 - 0.06, 5.3, wz);
      boxMesh('tide_west_window_frame', 0.18, 2.35, 0.14, M.chalkShade, xW - t / 2 - 0.08, 5.3, wz);
    }
    // 仓库屋顶与内顶桁架（保留原壳体，不做开口）
    boxMesh('tide_roof', 24.8, 0.28, 26.8, M.warehouseDark, 0, H + 0.16, 131, [8, 9]);
    addCol(-12, 12, 118, 144, H + 0.02, H + 0.32, 'tide_roof', 'bld', false);
    mapRects.push({ kind: 'bld', x0: -12, x1: 12, z0: 118, z1: 144 });
    for (let k = 0; k < 4; k++) boxMesh('tide_truss', 23.2, 0.22, 0.25, M.steelDark, 0, 7.5, 121 + k * 6.4, [1, 1]);
    for (let k = 0; k < 5; k++) boxMesh('tide_purlin', 0.16, 0.2, 25.4, M.steelDark, -10 + k * 5, 7.75, 131, [1, 1]);
    // 内部货架 / 木箱（沿西墙与北墙，保留中间通道）
    for (const [x, z, w, h, d] of [[-10.2, 122.5, 1.7, 2.4, 2.6], [-10.4, 138.5, 1.5, 2.9, 2.6], [-6.2, 142.0, 2.0, 1.6, 1.5], [7.6, 141.7, 2.1, 2.0, 1.7], [7.4, 121.8, 1.8, 2.2, 2.0], [-5.8, 122.0, 1.4, 1.2, 1.3]]) {
      solidBox('tide_cargo', w, h, d, M.warehouseDark, x, h / 2, z, { tag: 'tide_cargo', mapKind: 'cont', uv: [1.3, 1.2] });
    }
    // 内部照明与吊灯
    for (const zz of [123.5, 131.5, 139.5]) {
      boxMesh('tide_ceiling_lamp', 2.8, 0.12, 0.28, M.lampCool, 0, 7.15, zz);
      pointLight(0, 6.6, zz, 0xaacfe2, 2.7, 18);
      for (const sx of [-2.2, 2.2]) boxMesh('tide_lamp_chain', 0.05, 0.25, 0.05, M.steelDark, sx, 7.32, zz);
    }
    // 外墙灯 / 门头标识 / 警示条
    pointLight(0, 5.5, 116.9, 0xffb869, 1.3, 12);
    addPlaneSign(signTex('sign_tide03', ['TIDE·03', '潮汐仓储 · 03 号仓']), 7.2, 2.25, 0, 6.85, zS - t / 2 - 0.03, Math.PI);
    for (const dx of [-3.2, 3.2]) {
      boxMesh('tide_door_hazard', 4.9, 0.32, 0.14, M.hazard, dx, 5.05, zS - t / 2 - 0.08);
      boxMesh('tide_door_jamb', 0.22, 5.1, 0.34, M.steelDark, dx - 2.5, 2.55, zS - t / 2 - 0.12);
      boxMesh('tide_door_jamb', 0.22, 5.1, 0.34, M.steelDark, dx + 2.5, 2.55, zS - t / 2 - 0.12);
    }
    boxMesh('tide_east_hazard', 0.14, 0.32, 3.9, M.hazard, xE + t / 2 + 0.08, 5.05, 131.2);
    // 东侧外接驳道：地标白线 / 管线 / 顶部探照灯
    for (let k = 0; k < 7; k++) boxMesh('tide_lane_stripe', 0.18, 0.03, 2.8, M.hazard, 15.3, 0.045, 134 + k * 2.7, [1, 2]);
    for (const zz of [124, 132, 140, 148]) boxMesh('tide_pipe', 0.18, 0.18, 5.5, M.steelDark, 18.55, 3.2, zz);
    pointLight(15.2, 4.2, 144.8, 0xffb35c, 1.35, 12);
    puddle(15, 136, 2.2, 2.8); puddle(15.3, 149, 2.0, 2.4); puddle(1.5, 147, 4, 1.6); puddle(2.5, 128, 2.4, 2.0);
  }

  // ---------- 9. 临海防雨补给走廊（10×22m，半开放铁皮棚 + 暖黄吊灯 + 无线电工作台） ----------
  {
    const z0 = 154, z1 = 176;
    // 西侧实墙 + 管线
    wallV(-5, z0, z1, M.wall, 4.35, 0.42, 'corridor_west_wall');
    for (const yy of [1.1, 1.8, 2.5]) boxMesh('corridor_pipe', 0.16, 0.16, 21.5, M.steelDark, -4.68, yy, 165);
    // 东侧半开放：矮护栏 + 透空立柱（碰撞仍封闭防止坠海）
    addCol(4.95, 5.25, z0, z1, 0, 2.9, 'corridor_east_rail', 'wall', false);
    for (const yy of [0.45, 0.95, 1.35]) boxMesh('corridor_rail', 0.12, 0.12, 22, M.steelDark, 5.08, yy, 165);
    for (let z = z0; z <= z1; z += 3.7) boxMesh('corridor_rail_post', 0.24, 3.9, 0.24, M.steelDark, 5.08, 1.95, z);
    // 屋顶：半开放铁皮棚（略倾斜）
    const roof = boxMesh('corridor_roof', 11.8, 0.18, 22.4, M.roof, 0, 4.62, 165, [4.5, 9]);
    roof.rotation.z = -0.035;
    roofZones.push({ x0: -5.8, x1: 5.8, z0: z0, z1: z1 });
    // 钢梁与立柱
    for (let z = z0 + 1.5; z < z1; z += 4.4) {
      boxMesh('corridor_truss', 11.4, 0.24, 0.28, M.steelDark, 0, 4.38, z, [1, 4]);
      boxMesh('corridor_col', 0.3, 4.4, 0.3, M.steelDark, 4.82, 2.2, z);
      boxMesh('corridor_col', 0.3, 4.4, 0.3, M.steelDark, -4.78, 2.2, z);
    }
    // 暖黄吊灯 ×4 + 光晕
    for (const [zz, inten] of [[158.5, 2.3], [164, 2.2], [169.8, 2.3], [174.5, 2.0]]) {
      boxMesh('corridor_lamp_cable', 0.04, 0.45, 0.04, M.steelDark, 0, 4.12, zz);
      const gShade = addGeo('corridor_lamp_shade', new THREE.ConeGeometry(0.34, 0.34, 12, 1, true));
      mesh(gShade, M.steelDark, 0, 3.92, zz, 0, 0, 0);
      const gBulb = addGeo('corridor_bulb', new THREE.SphereGeometry(0.14, 10, 8));
      mesh(gBulb, M.lampWarm, 0, 3.78, zz);
      pointLight(0, 3.7, zz, 0xffb156, inten, 13);
      // 地面暖光贴片（低透明，提升湿地面暖反射观感）
      const gGlow = addGeo('corridor_floor_glow', new THREE.PlaneGeometry(4.2, 5.2));
      const glowMat = mkMat('act1_floor_glow', { color: 0xffa840, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      mesh(gGlow, glowMat, 0.4, 0.035, zz, -Math.PI / 2, 0, 0);
    }
    // 工作台 + 无线电（西墙中段）
    solidBox('corridor_workbench', 1.1, 0.12, 4.2, M.wood, -4.05, 0.95, 162.8, { tag: 'corridor_workbench', mapKind: 'cont' });
    for (const zz of [161, 164.6]) for (const xx of [-4.45, -3.68]) solidBox('corridor_workbench_leg', 0.12, 0.94, 0.12, M.steelDark, xx, 0.47, zz, { tag: 'workbench_leg', map: false });
    // 台上物件
    boxMesh('corridor_radio', 0.48, 0.32, 0.72, M.steelDark, -4.08, 1.17, 162.4, [1, 1]);
    boxMesh('corridor_radio_panel', 0.03, 0.16, 0.5, M.lampCool, -3.82, 1.2, 162.4);
    boxMesh('corridor_radio_led', 0.06, 0.06, 0.06, M.lampRed, -3.8, 1.3, 162.22);
    boxMesh('corridor_radio_led2', 0.06, 0.06, 0.06, M.lampAmber, -3.8, 1.3, 162.58);
    const gAnt = addGeo('corridor_antenna', new THREE.CylinderGeometry(0.015, 0.015, 1.5, 6));
    mesh(gAnt, M.steelDark, -4.18, 2.06, 162.0, 0.12, 0, 0.05);
    boxMesh('corridor_toolbox', 0.42, 0.22, 0.55, M.contRed, -4.05, 1.12, 161.35);
    boxMesh('corridor_lantern_small', 0.18, 0.28, 0.18, M.lampWarm, -4.02, 1.17, 164.4);
    // 军用补给箱（东侧栏杆边）
    for (const [x, z, w, h, d] of [[4.0, 157.5, 1.3, 0.85, 1.8], [4.05, 167.5, 1.2, 0.8, 1.6], [-3.95, 171.8, 1.4, 1.0, 2.0]]) {
      solidBox('corridor_supply_crate', w, h, d, M.warehouseDark, x, h / 2, z, { tag: 'corridor_crate', mapKind: 'cont' });
      boxMesh('corridor_supply_band', w + 0.02, 0.12, d + 0.02, M.hazard, x, h * 0.58, z);
    }
    addPlaneSign(signTex('sign_corridor', ['临海防雨补给走廊', 'SUPPLY PASSAGE · SAFE ZONE'], '#f4ead6'), 4.4, 1.35, -4.72, 2.85, 157.2, Math.PI / 2);
    puddle(1.0, 158.6, 3.2, 2.4); puddle(-1.5, 166.2, 2.8, 2.6); puddle(1.2, 172.5, 3.0, 2.0);
  }

  // ---------- 10. 左右双门高危通道（选一锁一，后续汇合） ----------
  {
    // 走廊北墙（z=176）：中间墙墩 + 左右门洞
    wallH(-22, -4.3, 176, M.wall, 4.1, 0.55, 'branch_south_L');
    wallH(-0.7, 0.7, 176, M.wall, 4.1, 0.55, 'branch_south_mid');
    wallH(4.3, 22, 176, M.wall, 4.1, 0.55, 'branch_south_R');
    wallH(-5, -4.3, 176, M.wall, 4.1, 0.55, 'branch_south_trim_L', { noCol: true, map: false });
    wallH(4.3, 5, 176, M.wall, 4.1, 0.55, 'branch_south_trim_R', { noCol: true, map: false });
    gateMake('gate_branch_door_left', -4.3, -0.7, 175.95, 176.5, { height: 4.0 });
    gateMake('gate_branch_door_right', 0.7, 4.3, 175.95, 176.5, { height: 4.0 });
    // 中隔墙（左右通道完全隔离）
    wallV(0, 176.5, 210, M.wallDark, 4.1, 1.4, 'branch_divider');
    // 外墙
    wallV(-22, 176, 210, M.wall, 4.1, 0.55, 'branch_west_outer');
    wallV(22, 176, 210, M.wall, 4.1, 0.55, 'branch_east_outer');
    // 北墙：留出左右出口（0.7..4.8），清场后开启
    wallH(-22, -4.8, 210, M.wall, 4.1, 0.55, 'branch_north_L');
    wallH(4.8, 22, 210, M.wall, 4.1, 0.55, 'branch_north_R');
    gateMake('gate_branch_exit_left', -4.8, -0.7, 209.5, 210.05, { height: 4.0 });
    gateMake('gate_branch_exit_right', 0.7, 4.8, 209.5, 210.05, { height: 4.0 });
    // 左通道：塌落货箱/管廊，主路线紧邻中隔墙西侧
    for (const [x, z, w, h, d] of [[-13.2, 184, 3.0, 2.4, 3.4], [-16.5, 191, 2.4, 2.8, 2.4], [-11.6, 199, 3.4, 1.7, 2.6], [-15.2, 204.5, 3.0, 2.2, 2.0]]) {
      solidBox('branchL_cargo', w, h, d, M.contRed, x, h / 2, z, { tag: 'branchL_cargo', mapKind: 'cont', uv: [1.4, 1.2] });
    }
    for (let z = 181; z <= 205; z += 6) boxMesh('branchL_pipe', 0.35, 0.35, 22, M.steelDark, -21.55, 3.25, 193);
    for (const zz of [182.5, 194.5, 206]) { boxMesh('branchL_lamp', 0.3, 0.12, 0.9, M.lampCool, -2.2, 4.0, zz); pointLight(-4.5, 3.8, zz, 0xa6cbe0, 1.2, 12); }
    addPlaneSign(signTex('sign_branchL', ['西侧高危通道', 'WEST BRANCH · LOCK 1']), 3.6, 1.15, -11, 3.95, 176.4, Math.PI);
    puddle(-5, 183, 2.6, 1.8); puddle(-7, 203, 2.4, 1.5);
    // 右通道：更长直视线 + 集装箱/铁网
    for (const [x, z, w, h, d] of [[13.4, 183.5, 3.1, 2.6, 5.0], [16.2, 192.5, 2.5, 1.8, 2.4], [11.8, 199.5, 3.0, 2.4, 3.2], [15.4, 205.2, 2.6, 2.0, 1.8]]) {
      solidBox('branchR_cargo', w, h, d, M.contBlue, x, h / 2, z, { tag: 'branchR_cargo', mapKind: 'cont', uv: [1.5, 1.2] });
    }
    for (let z = 180.5; z <= 205; z += 5.5) boxMesh('branchR_post', 0.18, 3.2, 0.18, M.steelDark, 21.5, 1.6, z);
    for (const yy of [0.8, 1.7, 2.8]) boxMesh('branchR_cable', 0.08, 0.08, 26, M.steelDark, 21.5, yy, 193);
    for (const zz of [181, 190.5, 200, 207]) { boxMesh('branchR_lamp', 0.3, 0.12, 0.9, M.lampAmber, 2.2, 4.0, zz); pointLight(4.5, 3.8, zz, 0xffb15c, 1.15, 12); }
    addPlaneSign(signTex('sign_branchR', ['东侧高危通道', 'EAST BRANCH · LOCK 1']), 3.6, 1.15, 11, 3.95, 176.4, Math.PI);
    puddle(5.5, 193, 2.4, 1.7); puddle(6.5, 206, 2.2, 1.5);
  }

  // ---------- 11. 北部外闸门码头（45×45m 半圆，汇合精英守门员 + 终点外闸门） ----------
  {
    const P = ACT1_DIMS.pier;
    // 汇合入口闸门（z=216.4）与两侧屏障
    wallH(-22.6, -4.8, P.gateZ, M.wall, 3.6, 0.55, 'pier_gate_wall_L');
    wallH(4.8, 22.6, P.gateZ, M.wall, 3.6, 0.55, 'pier_gate_wall_R');
    for (const sx of [-10, -17, 10, 17]) {
      boxMesh('pier_gate_fence_post', 0.3, 4.3, 0.3, M.steelDark, sx, 2.15, P.gateZ);
      boxMesh('pier_gate_lamp', 0.28, 0.2, 0.28, sx < 0 ? M.lampAmber : M.lampRed, sx, 4.42, P.gateZ);
    }
    gateMake('gate_pier', -4.8, 4.8, P.gateZ - 0.3, P.gateZ + 0.3, { height: 3.6 });
    for (const sx of [-5.25, 5.25]) boxMesh('pier_gate_post', 0.55, 4.5, 0.7, M.steelDark, sx, 2.25, P.gateZ);
    addPlaneSign(signTex('sign_pier_gate', ['北部外闸门', 'NORTH OUTER GATE · PIER']), 5.6, 1.7, 0, 4.85, P.gateZ - 0.4, Math.PI);
    // 半圆护栏（视觉 + 防坠海碰撞）
    const R = 23.85, steps = 26, a0 = -1.34, a1 = 1.34; // 从东南侧绕北到西南侧（跳过南侧合并入口）
    // 实际角度：使用参数 t 从 -77° 到 +257° 走北半圆（避开南侧中央入口）
    for (let i = 0; i < steps; i++) {
      const t0 = -Math.PI * 0.43 + (Math.PI * 1.86) * i / steps;
      const t1 = -Math.PI * 0.43 + (Math.PI * 1.86) * (i + 1) / steps;
      const x0 = Math.cos(t0) * R, z0 = P.cz + Math.sin(t0) * R;
      const x1 = Math.cos(t1) * R, z1 = P.cz + Math.sin(t1) * R;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, len = Math.hypot(x1 - x0, z1 - z0);
      const ry = Math.atan2(x1 - x0, z1 - z0);
      const m = boxMesh('pier_railing', 0.22, 1.15, len + 0.15, M.steelDark, mx, 0.58, mz, [1, 1], ry);
      // 沿切线方向的 AABB 近似碰撞（对外围做保守盒阻挡）
      const ex = Math.max(0.65, Math.abs(x1 - x0) / 2 + 0.55), ez = Math.max(0.65, Math.abs(z1 - z0) / 2 + 0.55);
      addCol(mx - ex, mx + ex, mz - ez, mz + ez, 0, 3.2, 'pier_outer_rail', 'wall', false);
    }
    // 终点区：灯塔引导标 / 地面标线 / 北部外闸门本体
    const gRing = addGeo('pier_finish_ring', new THREE.RingGeometry(3.6, 4.1, 40));
    mesh(gRing, M.lampAmber, 0, 0.04, P.finishZ, -Math.PI / 2, 0, 0);
    const gPad = addGeo('pier_finish_pad', new THREE.CylinderGeometry(2.8, 2.8, 0.1, 20));
    mesh(gPad, M.steel, 0, 0.05, P.finishZ);
    boxMesh('pier_beacon_post', 0.5, 3.0, 0.5, M.steelDark, 0, 1.5, P.finishZ + 2.2);
    boxMesh('pier_beacon_light', 0.42, 0.36, 0.42, M.lampAmber, 0, 3.15, P.finishZ + 2.2);
    pointLight(0, 3.0, P.finishZ + 2.2, 0xffb45c, 2.0, 16);
    // 北部外闸门（大型钢制防潮闸，视觉终点）
    for (const sx of [-15, 15]) {
      boxMesh('north_gate_tower', 2.4, 13, 3.0, M.wallDark, sx, 6.5, 248.5, [2, 4]);
      boxMesh('north_gate_redlamp', 0.35, 0.35, 0.35, M.lampRed, sx, 13.2, 247);
    }
    boxMesh('north_gate_lintel', 32.4, 1.2, 2.0, M.steelDark, 0, 12.2, 248.5, [8, 1]);
    boxMesh('north_gate_leafL', 13.4, 10.6, 0.8, M.warehouseDark, -7.1, 5.3, 248.3, [4, 4]);
    boxMesh('north_gate_leafR', 13.4, 10.6, 0.8, M.warehouseDark, 7.1, 5.3, 248.3, [4, 4]);
    boxMesh('north_gate_stripe', 28.4, 0.4, 0.95, M.hazard, 0, 3.6, 247.82, [10, 1]);
    addPlaneSign(signTex('sign_north_gate', [' NORTH GATE · 外闸门 01', 'ASH-HARBOR SEA WALL'], '#eadfca'), 10.5, 2.7, 0, 7.8, 247.85, Math.PI);
    addCol(-18, 18, 247.7, 249.2, 0, 12, 'north_outer_gate', 'bld');
    // 码头堆放物（不挡中央主路）
    for (const [x, z, w, h, d] of [[-15.5, 225, 3.6, 2.3, 3.0], [15.8, 226.5, 3.2, 2.0, 2.8], [-17.5, 237, 2.6, 1.6, 2.2], [17.2, 238, 2.8, 1.5, 2.2], [-10.8, 243.5, 2.2, 1.4, 1.8], [11.2, 244, 2.4, 1.6, 1.8]]) {
      solidBox('pier_cargo', w, h, d, M.wallDark, x, h / 2, z, { tag: 'pier_cargo', mapKind: 'cont' });
    }
    // 码头吊机剪影
    boxMesh('pier_crane_base', 2.8, 1.0, 2.8, M.steelDark, -19.5, 0.5, 244);
    boxMesh('pier_crane_mast', 0.7, 17, 0.7, M.steelDark, -19.5, 9.2, 244);
    const gBoom = addGeo('pier_crane_boom', new THREE.BoxGeometry(26, 0.55, 0.55));
    const boom = mesh(gBoom, M.steelDark, -7.5, 16.3, 241, 0, 0.28, 0.14);
    const gHang = addGeo('pier_crane_hang', new THREE.CylinderGeometry(0.04, 0.04, 8, 6));
    mesh(gHang, M.steelDark, 3.2, 11.8, 234.5);
    boxMesh('pier_cargo_small', 1.4, 1.0, 1.6, M.contOchre, 3.2, 7.5, 234.5);
    pointLight(-12, 4.5, 222, 0xffb563, 1.35, 15); pointLight(12, 4.5, 222, 0xa9cde0, 1.35, 15);
    puddle(-7, 221, 4.0, 2.4); puddle(8, 229, 3.6, 2.6); puddle(-4, 238, 3.2, 2.2); puddle(5, 215, 2.4, 1.5);
  }

  // ---------- 12. 遭遇元数据（encounterId / 入口 trigger / 刷怪区 / 闸门） ----------
  const encounters = [
    { id: 'enc_checkpoint', title: '南部检查站', trigger: { x0: -12.5, x1: 12.5, z0: 9.0, z1: 12.0 }, spawnZones: [{ x0: -11, x1: -6, z0: 14, z1: 27 }, { x0: 6, x1: 11, z0: 14, z1: 27 }], roster: ['walker', 'walker', 'runner'], gateId: 'gate_checkpoint' },
    { id: 'enc_mod1', title: `${seg1.moduleId} · ${seg1.name}`, trigger: { x0: -17, x1: 17, z0: seg1.startZ + 2.2, z1: seg1.startZ + 4.4 }, spawnZones: [{ x0: -16, x1: -6.5, z0: 45, z1: 68 }, { x0: 6.5, x1: 16, z0: 45, z1: 68 }], roster: MODULE_ROSTER[seg1.moduleId].slice(), gateId: 'gate_mod1' },
    { id: 'enc_mod2', title: `${seg2.moduleId} · ${seg2.name}`, trigger: { x0: -17, x1: 17, z0: seg2.startZ + 2.2, z1: seg2.startZ + 4.4 }, spawnZones: [{ x0: -16, x1: -6.5, z0: 87, z1: 110 }, { x0: 6.5, x1: 16, z0: 87, z1: 110 }], roster: MODULE_ROSTER[seg2.moduleId].slice(), gateId: 'gate_mod2' },
    { id: 'enc_tide03', title: 'TIDE·03 号仓', trigger: { x0: -8, x1: 8, z0: 118.5, z1: 121.0 }, spawnZones: [{ x0: -9, x1: 9, z0: 123, z1: 140 }, { x0: -16, x1: 16, z0: 146, z1: 151.5 }], roster: ['walker', 'spitter', 'runner', 'sentinel'], gateId: 'gate_tide' },
    { id: 'enc_branch_left', branchSide: 'left', title: '西侧高危通道', trigger: { x0: -17, x1: -1, z0: 178.0, z1: 181.0 }, spawnZones: [{ x0: -19, x1: -6, z0: 184, z1: 205 }], roster: ['walker', 'runner', 'spitter', 'hazmat'], gateId: 'gate_branch_exit_left' },
    { id: 'enc_branch_right', branchSide: 'right', title: '东侧高危通道', trigger: { x0: 1, x1: 17, z0: 178.0, z1: 181.0 }, spawnZones: [{ x0: 6, x1: 19, z0: 184, z1: 205 }], roster: ['walker', 'runner', 'spitter', 'hazmat'], gateId: 'gate_branch_exit_right' },
    { id: 'enc_gatekeeper', title: '汇合精英守门员（占位）', trigger: { x0: -5.4, x1: 5.4, z0: 211.0, z1: 214.0 }, spawnZones: [{ x0: -14, x1: -4, z0: 222, z1: 243 }, { x0: 4, x1: 14, z0: 222, z1: 243 }], roster: ['hazmat', 'sentinel', 'walker'], gateId: 'gate_pier' },
  ];
  const meta = {
    mode: 'act1', title: 'BUILD 68 · 第一幕 潮蚀防线', seed: layout.seed, layout, branchChoice: null,
    encounters, corridorResupplied: false, visitedVisits: {}, clearedEncounters: {},
    safeZones: [{ x0: -4.65, x1: 4.65, z0: 154.25, z1: 175.75 }],
    corridor: { x0: -4.65, x1: 4.65, z0: 154.25, z1: 175.75 },
    finish: { x0: -5.5, x1: 5.5, z0: ACT1_DIMS.pier.finishZ0, z1: ACT1_DIMS.pier.finishZ1 },
    corridorResupply: { hp: 15, reserveRate: { held: 0.30, other: 0.12 } },
  };
  // 扫描每个 encounter 的合法刷怪点（避开碰撞、安全区、出生点4m、触发口）
  const isSafe = (x, z) => pointInRect(x, z, meta.corridor, 0.6);
  const overlapsCollider = (x, z, r) => colliders.some(c => {
    if (c.type === 'circle') return Math.hypot(x - c.cx, z - c.cz) < r + c.r;
    const ex = x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r;
    return ex && c.y1 > 0.45;
  });
  const scanSpawn = (zones) => {
    const out = [];
    for (const zn of zones) {
      for (let z = zn.z0 + 0.9; z <= zn.z1 - 0.9; z += 2.2) {
        for (let x = zn.x0 + 0.9; x <= zn.x1 - 0.9; x += 2.2) {
          if (isSafe(x, z)) continue;
          if (Math.hypot(x - layout.spawn.x, z - layout.spawn.z) < 4.5) continue;
          if (overlapsCollider(x, z, 0.85)) continue;
          out.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
        }
      }
    }
    return out;
  };
  for (const enc of encounters) {
    enc.spawnPoints = scanSpawn(enc.spawnZones);
    enc.state = 'idle'; enc.remainingToSpawn = 0; enc.spawned = 0; enc.cleared = false;
  }
  // 通用备用出生点（给 flow/world 接口保留）
  for (const e of encounters) for (const p of e.spawnPoints) spawnPoints.push(p);

  // ---------- 13. 运行状态 / 世界对象接口 ----------
  const safeColCount = colliders.length;
  baseColliders.push(...colliders.map(c => c));
  let currentQuality = 'high';
  let dbgGroup = null;
  const world = {
    mode: 'act1', title: meta.title, layout, seed: layout.seed, meta,
    colliders, fineColliders: [], mapRects, spawnPoints, spawn: { ...layout.spawn }, sun, hemi, fill, rim,
    playBounds: { minX: -22.2, maxX: 22.2, minZ: 1.0, maxZ: 247.2 },
    flowMin: -24, flowMax: 256,
    mapView: { cx: 0, cz: 128, half: 132 },
    districtAt(x, z) {
      if (z < 32) return { id: 'checkpoint', name: '南部检查站' };
      if (z < 74) return { id: 'mod1', name: `${seg1.moduleId} · ${seg1.name}` };
      if (z < 116) return { id: 'mod2', name: `${seg2.moduleId} · ${seg2.name}` };
      if (z < 154) return { id: 'tide03', name: 'TIDE·03 号仓' };
      if (z < 176) return { id: 'corridor', name: '临海防雨补给走廊' };
      if (z < 210) return { id: meta.branchChoice === 'right' || x > 0 ? 'branch_right' : 'branch_left', name: x < 0 ? '西侧高危通道' : '东侧高危通道' };
      return { id: 'pier', name: '北部外闸门码头' };
    },
    isCorridor(x, z) { return pointInRect(x, z, meta.corridor, 0); },
    isSafeZone(x, z) { return isSafe(x, z); },
    isSheltered(x, z) {
      if (this.isCorridor(x, z)) return true;
      if (x >= -12 && x <= 12 && z >= 118 && z <= 144) return true;
      for (const r of roofZones) if (pointInRect(x, z, r, 0)) return true;
      return false;
    },
    isPuddle(x, z) { for (const p of puddleZones) if (pointInRect(x, z, p, 0)) return true; return false; },
    puddleAt(x, z) { return this.isPuddle(x, z); },
    wetFieldAt(x, z) { return this.isPuddle(x, z) || this.isCorridor(x, z) ? 0.68 : 0.46; },
    waterBulletImpact() { return false; },
    queueWaveImpulse() { }, warmWave() { },
    setViewportH() { }, setQuality(q) { currentQuality = q; const count = q === 'low' ? Math.floor(RAIN_N * 0.45) : RAIN_N; rainGeo.setDrawRange(0, count * 2); },
    districtFallback: { id: 'checkpoint', name: '南部检查站' },
    sunDir: new THREE.Vector3(-0.42, 0.74, -0.38).normalize(),
    ssrMaskTex: null, ssrMaskHalf: 0, wetFieldTex: null, rippleA: null, rippleB: null, waveTex: null, waveRect: null,
    lampRefPos: [], lampDefs: [], triCount: 0, FOG_COLOR: 0x6d8491,
    menuPose: { pos: [-21, 14, -5], look: [0, 4, 62] },
    get gates() { return gates; },
    openGate, isGateOpen, selectBranch,
    get branchChoice() { return meta.branchChoice; },
    setColliderDebug(on) {
      if (on && !dbgGroup) {
        dbgGroup = new THREE.Group(); dbgGroup.name = 'ACT1_DEBUG_COLLIDERS';
        const mat = new THREE.LineBasicMaterial({ color: 0x47e0b0 });
        for (const c of colliders) {
          if (c.type !== 'box') continue;
          const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(c.x1 - c.x0, Math.max(0.1, c.y1 - c.y0), c.z1 - c.z0));
          const l = new THREE.LineSegments(g, mat); l.position.set((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2); dbgGroup.add(l);
        }
        root.add(dbgGroup);
      }
      if (dbgGroup) dbgGroup.visible = !!on;
    },
    get colliderDebug() { return dbgGroup; },
    resetState() {
      colliders.length = 0; for (const c of baseColliders) colliders.push(c);
      for (const id in gates) { const g = gates[id]; g.open = false; g.locked = false; g.targetY = 0; g.group.position.y = g.baseY; g.lamp && (g.lamp.material = M.lampAmber); g.mesh.traverse(o => { if (o.isMesh && o.material === M.steelDark) o.material = M.steel; }); }
      meta.branchChoice = null; meta.corridorResupplied = false; meta.visitedVisits = {}; meta.clearedEncounters = {};
      for (const enc of encounters) { enc.state = 'idle'; enc.spawned = 0; enc.remainingToSpawn = 0; enc.cleared = false; }
      enemiesFlowDirty = true;
    },
    update(dt, px, pz, clock) {
      // 雨幕跟随玩家 + 下落；有顶棚/室内（检查站雨棚、TIDE·03、防雨走廊）不落雨线
      rainLines.position.x = px; rainLines.position.z = pz;
      rainLines.visible = !this.isSheltered(px, pz);
      if (rainLines.visible) {
        const pos = rainGeo.attributes.position; const n = rainGeo.drawRange.count / 2 || RAIN_N;
        for (let i = 0; i < n; i++) {
          let y = pos.getY(i * 2) - rainSpeed[i] * dt;
          if (y < 0) y += 26;
          pos.setY(i * 2, y); pos.setY(i * 2 + 1, y + 0.55);
        }
        pos.needsUpdate = true;
      }
      // 闸门开启动画
      for (const id in gates) {
        const g = gates[id]; const dy = g.targetY - g.group.position.y;
        if (Math.abs(dy) > 0.002) g.group.position.y += Math.sign(dy) * Math.min(Math.abs(dy), dt * 4.8);
      }
      // 灯塔光束缓慢旋转
      if (lighthouse) { const b = lighthouse.children.find(c => c.userData && c.userData.spin); if (b) b.rotation.y = clock * 0.12; }
      // 警示灯呼吸
      const pulse = 0.72 + 0.28 * Math.sin(clock * 3.2);
      M.lampRed.emissiveIntensity = 1.7 + pulse * 0.5;
    },
    dispose() { if (dbgGroup) { try { dbgGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } catch (e) { } dbgGroup = null; } },
    _resources: resources,
    get metaDebug() {
      return {
        seed: meta.seed, modules: layout.moduleIds, routeLength: layout.routeLength, branchChoice: meta.branchChoice,
        gates: Object.fromEntries(Object.entries(gates).map(([k, g]) => [k, { open: g.open, locked: g.locked, activeCollider: colliders.includes(g.collider) }])),
        encounters: encounters.map(e => ({ id: e.id, state: e.state, cleared: e.cleared, roster: e.roster, spawnPoints: e.spawnPoints.length, gateId: e.gateId, branchSide: e.branchSide || null })),
        corridorResupplied: meta.corridorResupplied, clearedEncounters: Object.keys(meta.clearedEncounters),
      };
    },
  };
  let enemiesFlowDirty = false; // 供外部读取/清理（resetState 标记后由 main 重建流场）
  world.isFlowDirty = () => enemiesFlowDirty;
  world.clearFlowDirty = () => { enemiesFlowDirty = false; };
  // 检查确认每个遭遇有足够合法出生点，不足则记录（不抛错，测试可见）
  world.metaDebugSpawnCounts = Object.fromEntries(encounters.map(e => [e.id, e.spawnPoints.length]));
  return world;
}
