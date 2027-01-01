// BUILD 68.6 · 第一幕（Act1）场景：67.9 地面水坑保留 + 真 Gerstner 顶点波浪暗海 · 单侧实墙防雨走廊港口摆件 · 左「蚀锈号 · 搁浅游轮」/ 右「废弃港务办公区」· runGraph 双门节点 · 远海白垩长明塔全程可见
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createLayout, ACT1_DIMS, MODULE_ROSTER, pointInRect } from './map_gen.js?v=68.7.4';
import { createMapRng } from './rng.js?v=68.7.4';

const V = '68.7.4';
const FOG_COLOR = 0x748893;

export async function buildAct1World(renderer, scene, opts = {}) {
  const onProg = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
  let _texDone = 0;
  onProg({ stage: 'act1_textures', p: 0.04 });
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
      reg('texture', t.name, t);
      _texDone++;
      try { onProg({ stage: 'act1_textures', p: Math.min(0.60, 0.06 + _texDone * 0.017) }); } catch (e) { }
      resolve(t);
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
  onProg({ stage: 'act1_build', p: 0.64 });

  // ---------- 1. 共享材质（低饱和冷灰/锈铁/暗橄榄，全部复用旧贴图） ----------
  const materialDefs = {
    // BUILD 68.5：地面纠偏 —— 旧港湿润深灰柏油/水泥基色，提高粗糙度、压低塑料镜面
    road:        { tex: 'road', color: 0x68747a, rough: 0.46, metal: 0.14, env: 0.98, tile: 3.6, nrm: 0.66 },
    conc:        { tex: 'conc', color: 0x667277, rough: 0.62, metal: 0.10, env: 0.62, tile: 3.2, nrm: 0.55 },
    tideFloor:   { tex: 'conc', color: 0x39464c, rough: 0.68, metal: 0.24, env: 0.42, tile: 3.0, nrm: 0.55 },
    pierFloor:   { tex: 'road', color: 0x4b565c, rough: 0.76, metal: 0.08, env: 0.34, tile: 4.2, nrm: 0.55 },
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
    // BUILD 68.6：搁浅废弃游轮「蚀锈号」专用低饱和海损材质（复用共享贴图）
    shipHull:    { tex: 'rust', color: 0x3e4b4f, rough: 0.62, metal: 0.40, env: 0.80, tile: 2.4, nrm: 0.68 },
    shipWhite:   { tex: 'plaster', color: 0x989c96, rough: 0.78, metal: 0.06, env: 0.64, tile: 2.6, nrm: 0.45 },
    shipTeal:    { tex: 'steel', color: 0x4b6468, rough: 0.64, metal: 0.24, env: 0.80, tile: 2.2, nrm: 0.50 },
    shipTrim:    { tex: 'steel_paint', color: 0x748082, rough: 0.55, metal: 0.32, env: 0.88, tile: 2.0, nrm: 0.45 },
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
  M.puddle = reg('material', 'act1:mat:puddle', new THREE.MeshStandardMaterial({ name: 'act1:puddle', color: 0x16262e, roughness: 0.09, metalness: 0.34, transparent: true, opacity: 0.52, depthWrite: false, envMapIntensity: 1.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  M.safety = reg('material', 'act1:mat:safety', new THREE.MeshStandardMaterial({ name: 'act1:safety', color: 0x96752f, roughness: 0.84, metalness: 0.08, envMapIntensity: 0.5 }));
  M.officeTube = reg('material', 'act1:mat:officeTube', new THREE.MeshStandardMaterial({ name: 'act1:officeTube', color: 0xb6cbd0, emissive: 0x79aebb, emissiveIntensity: 1.45, roughness: 0.44, metalness: 0.08 }));
  M.porthole = reg('material', 'act1:mat:porthole', new THREE.MeshStandardMaterial({ name: 'act1:porthole', color: 0xffcf8a, emissive: 0xff9a3e, emissiveIntensity: 1.55, roughness: 0.36, metalness: 0.04 }));
  // BUILD 68.7.4：电影感真波浪暗海 —— 6 组错向 Gerstner 顶点波浪 + 更大涌浪起伏 / 更深波谷对比 / 克制浪峰白沫 + 码头/礁石拍岸浪带
  // 地面水坑继续使用旧版 M.puddle + 几何涟漪池，二者互不混用
  // 浪高：基础振幅和 1.145 × 1.60 = 1.832m；海面 y=-4.2 → 最高浪尖 -2.368m，始终低于码头/走廊/室内地面（y=0）2.37m，不会淹陆
  const SEA_WAVE_AMP_SCALE = 1.6;
  const SEA_WAVE_BASE_AMP_SUM = 1.145;
  const SEA_EFFECTIVE_AMP_SUM = +(SEA_WAVE_BASE_AMP_SUM * SEA_WAVE_AMP_SCALE).toFixed(3);
  const seaUniforms = {
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector3(0, 1.65, 0) },
    uWaveAmp: { value: SEA_WAVE_AMP_SCALE },
    uDeep: { value: new THREE.Color(0x07171e) },
    uMid: { value: new THREE.Color(0x1d3742) },
    uSky: { value: new THREE.Color(0x8199a5) },
    uSun: { value: new THREE.Color(0xd8d2c4) },
    uSunDir: { value: new THREE.Vector3(-0.48, 0.66, -0.33).normalize() },
    uFoam: { value: new THREE.Color(0x9eafb4) },
    uFogColor: { value: new THREE.Color(FOG_COLOR) },
    uFogDensity: { value: 0.00235 },
  };
  M.sea = reg('material', 'act1:mat:sea', new THREE.ShaderMaterial({
    name: 'act1:sea_gerstner687',
    uniforms: seaUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform vec3 uCam;
      varying vec3 vW;
      varying vec3 vN;
      varying float vCrest;
      varying float vHeight;
      varying float vFoam;
      const float SEA_G = 9.8;
      void addWave(vec2 p, vec2 dir, float len, float amp, float steep, float time, float fine, inout vec3 P, inout vec3 T, inout vec3 B, inout float foam, inout float h) {
        vec2 D = normalize(dir);
        float k = 6.2831853 / len;
        float wA = amp * uWaveAmp * fine;
        float Q = steep / max(0.001, k * wA * 6.0);
        float ph = k * dot(D, p) - sqrt(SEA_G * k) * 0.9 * time;
        float s = sin(ph), c = cos(ph);
        float WA = k * wA;
        P.x += D.x * Q * wA * c;
        P.z += D.y * Q * wA * c;
        P.y += wA * s;
        T += vec3(-D.x * D.x * Q * WA * s, D.x * WA * c, -D.x * D.y * Q * WA * s);
        B += vec3(-D.x * D.y * Q * WA * s, D.y * WA * c, -D.y * D.y * Q * WA * s);
        h += wA * s;
        foam += max(s - 0.64, 0.0) * (0.35 + steep) * fine;
      }
      void main() {
        vec2 p = position.xz;
        vec3 P = vec3(p.x, 0.0, p.y);
        vec3 T = vec3(1.0, 0.0, 0.0);
        vec3 B = vec3(0.0, 0.0, 1.0);
        float foam = 0.0;
        float h = 0.0;
        float dCam = distance(p, uCam.xz);
        float fine = clamp(1.0 - dCam * 0.0055, 0.0, 1.0);
        float f3 = 0.20 + 0.80 * fine;
        float f4 = 0.16 + 0.84 * fine;
        float f5 = 0.12 + 0.88 * fine;
        float f6 = 0.10 + 0.90 * fine;
        addWave(p, vec2(0.86, 0.51), 38.0, 0.38, 0.62, uTime, 1.0, P, T, B, foam, h);
        addWave(p, vec2(-0.58, 0.81), 24.0, 0.28, 0.56, uTime, 1.0, P, T, B, foam, h);
        addWave(p, vec2(0.62, -0.78), 15.5, 0.20, 0.50, uTime, f3, P, T, B, foam, h);
        addWave(p, vec2(-0.93, 0.36), 9.5, 0.14, 0.44, uTime, f4, P, T, B, foam, h);
        addWave(p, vec2(0.24, 0.97), 5.8, 0.09, 0.38, uTime, f5, P, T, B, foam, h);
        addWave(p, vec2(0.96, -0.28), 3.6, 0.055, 0.30, uTime, f6, P, T, B, foam, h);
        vec3 N = normalize(cross(B, T));
        vN = normalize(mat3(modelMatrix) * N);
        vec4 wp = modelMatrix * vec4(P, 1.0);
        vW = wp.xyz;
        vHeight = h;
        vCrest = clamp(h / max(0.001, 1.145 * uWaveAmp) * 0.5 + 0.5, 0.0, 1.0);
        vFoam = clamp(foam * 0.72, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      varying vec3 vW;
      varying vec3 vN;
      varying float vCrest;
      varying float vHeight;
      varying float vFoam;
      uniform float uTime;
      uniform vec3 uCam, uDeep, uMid, uSky, uSun, uSunDir, uFogColor, uFoam;
      uniform float uFogDensity;
      float sdRect(vec2 p, vec2 center, vec2 halfSize) {
        vec2 d = abs(p - center) - halfSize;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      }
      float coastSD(vec2 p) {
        float d = sdRect(p, vec2(0.0, 160.0), vec2(5.2, 160.0));
        d = min(d, sdRect(p, vec2(0.0, 44.0), vec2(26.0, 20.0)));
        d = min(d, sdRect(p, vec2(0.0, 144.0), vec2(29.0, 80.0)));
        d = min(d, sdRect(p, vec2(0.0, 249.0), vec2(22.0, 25.0)));
        d = min(d, sdRect(p, vec2(-17.4, 370.0), vec2(16.6, 50.0)));
        d = min(d, sdRect(p, vec2(5.7, 370.0), vec2(4.9, 50.0)));
        d = min(d, sdRect(p, vec2(57.0, 370.0), vec2(5.0, 42.0)));
        d = min(d, sdRect(p, vec2(0.0, 436.0), vec2(32.0, 16.0)));
        d = min(d, sdRect(p, vec2(0.0, 472.0), vec2(48.0, 20.0)));
        d = min(d, length(p - vec2(0.0, 492.0)) - 48.0);
        return d;
      }
      void main() {
        vec2 p = vW.xz;
        float sd = coastSD(p);
        if (sd < -0.35) discard;
        vec3 N = normalize(vN);
        vec3 V = normalize(uCam - vW);
        float crest = clamp(vCrest, 0.0, 1.0);
        float trough = smoothstep(0.08, 0.78, crest);
        // 波谷压暗（深墨青），浪峰带回一点冷灰蓝；避免整片发白磨砂玻璃（BUILD 68.7.4：加大涌浪后进一步拉深层级对比）
        vec3 deepC = uDeep * (0.32 + 0.36 * trough);
        vec3 midC = mix(uMid * 0.42, uMid, 0.20 + 0.62 * trough);
        vec3 col = mix(deepC, midC, 0.20 + 0.38 * trough);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 3.8);
        vec3 skyRef = mix(uMid * 0.62, uSky, clamp(0.18 + 0.52 * max(N.y, 0.0) + 0.16 * N.x, 0.0, 1.0));
        col = mix(col, skyRef, clamp(fres * 0.42, 0.0, 0.34));
        vec3 L = normalize(uSunDir);
        float diff = clamp(dot(N, normalize(vec3(-0.45, 0.75, -0.30))), 0.0, 1.0);
        col += uSky * diff * 0.055 * trough;
        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 0.0);
        float spec = pow(ndh, 150.0) * 0.25 + pow(ndh, 18.0) * 0.032;
        col += uSun * spec * smoothstep(0.32, 0.92, crest);
        // 浪峰白沫：只在真正高起的浪尖/陡坡出现，碎而克制
        float peel = 0.5 + 0.5 * sin(vW.x * 1.15 + vW.z * 0.82 + uTime * 2.1 + vHeight * 5.6);
        float peel2 = 0.5 + 0.5 * sin(vW.x * 2.35 - vW.z * 1.62 - uTime * 1.4);
        float crestFoam = smoothstep(0.68, 0.97, crest) * smoothstep(0.16, 0.86, vFoam) * smoothstep(0.22, 0.84, peel * 0.62 + peel2 * 0.38 + 0.18);
        // 码头/礁石边拍岸浪带：按离岸距离 + 两道错向冲洗波
        float shoreBand = (1.0 - smoothstep(0.15, 4.2, sd)) * smoothstep(-0.10, 0.35, sd);
        float lap1 = 0.5 + 0.5 * sin(sd * 2.35 + uTime * 1.75 + p.x * 0.15 + p.y * 0.12);
        float lap2 = 0.5 + 0.5 * sin(sd * 4.6 - uTime * 2.15 + p.x * 0.31 - p.y * 0.26);
        float shoreFoam = shoreBand * (0.22 + 0.78 * pow(lap1, 2.2)) * (0.55 + 0.45 * lap2);
        shoreFoam += (1.0 - smoothstep(0.05, 0.75, sd)) * smoothstep(-0.05, 0.25, sd) * (0.34 + 0.46 * lap2);
        float foamMix = clamp(crestFoam * 0.72 + shoreFoam * 0.68, 0.0, 0.82);
        vec3 foamCol = mix(uFoam, uSky, 0.18) * 0.92;
        col = mix(col, foamCol, foamMix);
        float dist = distance(uCam, vW);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fog * 0.94, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  }));
  M.sea.userData.seaUniforms = seaUniforms;
  M.sea.userData.seaStyle = 'gerstner687';
  M.sea.userData.seaWaves = 6;
  M.sea.userData.seaFoam = true;
  M.sea.userData.seaShoreBand = true;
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
  M.chalkFar = reg('material', 'act1:mat:chalkFar', new THREE.MeshStandardMaterial({ name: 'act1:chalkFar', color: 0xe8eef1, roughness: 0.9, metalness: 0.02, emissive: 0x6c838e, emissiveIntensity: 0.85, fog: false }));
  M.seaLantern = reg('material', 'act1:mat:seaLantern', new THREE.MeshBasicMaterial({ name: 'act1:seaLantern', color: 0xffd49a, fog: false }));
  M.finishRing = reg('material', 'act1:mat:finishRing', new THREE.MeshBasicMaterial({ name: 'act1:finishRing', color: 0xffb95e, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  M.beam = reg('material', 'act1:mat:faintBeam', new THREE.MeshBasicMaterial({ name: 'act1:faintBeam', color: 0xffd49a, transparent: true, opacity: 0.075, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));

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
  M.lhHalo = reg('material', 'act1:mat:lhHalo', new THREE.SpriteMaterial({ name: 'act1:lhHalo', map: glowTex, color: 0xffd39a, transparent: true, opacity: 0.58, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));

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
  function pushBatchGeo(key, g) {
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
  // BUILD 68.5：真实灯位（池化 PointLight 候选，无实体/半透明圆台光锥）；每个灯具必须有实体支撑：落地灯杆 / 顶棚吊杆 / 贴墙托架
  function addLamp(x, y, z, kind = 'warm', optsL = {}) {
    const cfg = { warm: [0xffc27a, 4.6, 17], cool: [0xc6e2f2, 4.0, 18], amber: [0xffb04e, 4.2, 15], red: [0xff4a32, 2.6, 10], cyan: [0x72d7e8, 3.4, 14] }[kind] || [0xffc27a, 4.0, 16];
    const matKey = kind === 'cool' ? 'lampCool' : kind === 'red' ? 'lampRed' : kind === 'cyan' ? 'lampCyan' : kind === 'amber' ? 'lampAmber' : 'lampWarm';
    const mount = optsL.mount || 'post';
    const baseY = optsL.baseY ?? 0;
    // 灯具本体：灯罩（顶盖）+ 灯芯 + 连接颈
    pushBox('steelDark', 0.5, 0.07, 0.2, x, y + 0.09, z, 0, 2, false);
    pushBox('steelDark', 0.14, 0.1, 0.14, x, y + 0.02, z, 0, 2, false);
    pushBox(matKey, 0.34, 0.07, 0.12, x, y, z, 0, 1, false);
    const topY = y + 0.125;
    if (mount === 'ceiling') {
      // 吊杆 + 顶棚固定盘（连到 roof/岩顶 y=ceilingY）
      const cy = optsL.ceilingY ?? (y + 0.6);
      const rodH = Math.max(0.05, cy - topY);
      pushBox('steelDark', 0.075, rodH + 0.04, 0.075, x, topY + rodH / 2, z, 0, 2, false);
      pushBox('steelDark', 0.34, 0.05, 0.26, x, cy - 0.02, z, 0, 2, false);
    } else if (mount === 'wall') {
      // 贴墙支架：wallX 为墙面 x，灯具通过横臂连到墙面
      const wx = optsL.wallX ?? x;
      const dir = Math.sign(wx - x) || 1;
      const span = Math.abs(wx - x);
      pushBox('steelDark', 0.09, 0.09, 0.09, wx - dir * 0.03, y + 0.15, z, 0, 2, false);
      if (span > 0.04) pushBox('steelDark', span + 0.08, 0.09, 0.1, (x + wx) / 2, y + 0.15, z, 0, 2, false);
      pushBox('steelDark', 0.16, 0.09, 0.16, x, y + 0.12, z, 0, 2, false);
    } else {
      // 落地灯杆：底座接触阴影 + 法兰盘 + 钢管，从 baseY 一路到灯体
      const h = Math.max(0.1, y - 0.04 - baseY);
      pushBox('contact', 0.26, 0.035, 0.26, x, baseY + 0.018, z, 0, 3, false);
      pushBox('steelDark', 0.32, 0.06, 0.32, x, baseY + 0.06, z, 0, 2, false);
      pushBox('steelDark', 0.1, h, 0.1, x, baseY + h / 2, z, 0, 2, false);
    }
    addHalo(x, y, z, kind === 'cool' ? 'cool' : kind === 'cyan' ? 'cyan' : kind === 'red' ? 'red' : 'warm', optsL.halo || (kind === 'warm' ? 2.1 : 1.7));
    lampDefs.push({ x, y: y - 0.15, z, color: optsL.color ?? cfg[0], intensity: optsL.intensity ?? cfg[1], dist: optsL.dist ?? cfg[2], mount, baseY, ceilingY: optsL.ceilingY ?? null, grounded: mount === 'ceiling' ? !!(optsL.ceilingY != null) : (mount === 'wall' ? optsL.wallX != null : true) });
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

  // 海面：BUILD 68.7.4 真 Gerstner 顶点波浪（y=-4.2 形成海崖落差；涌浪振幅 ×1.6）
  // 非均匀网格：近海（海湾/码头/两侧分支）约 1.5–3m 细分做真实 3D 翻涌，远海平滑降细分
  const SEA_Y = -4.2;
  const SEA_NX = opts.isMobile ? 88 : 148;
  const SEA_NZ = opts.isMobile ? 104 : 168;
  const seaGeo = (() => {
    const nx = SEA_NX, nz = SEA_NZ;
    const verts = new Float32Array((nx + 1) * (nz + 1) * 3);
    let vi = 0;
    for (let j = 0; j <= nz; j++) {
      const tv = j / nz * 2 - 1;
      const z = 300 + 1150 * tv * (0.12 + 0.88 * tv * tv);
      for (let i = 0; i <= nx; i++) {
        const su = i / nx * 2 - 1;
        const x = 30 + 980 * su * (0.12 + 0.88 * su * su);
        verts[vi++] = x; verts[vi++] = 0; verts[vi++] = z;
      }
    }
    const idx = new Uint32Array(nx * nz * 6);
    let ii = 0;
    const row = nx + 1;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * row + i, b = (j + 1) * row + i, c = j * row + i + 1, d = (j + 1) * row + i + 1;
        idx[ii++] = a; idx[ii++] = b; idx[ii++] = c;
        idx[ii++] = b; idx[ii++] = d; idx[ii++] = c;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    g.name = 'act1:geo:sea_gerstner687';
    return regGeo('sea_gerstner687', g);
  })();
  const sea = new THREE.Mesh(seaGeo, M.sea); sea.name = 'act1_gerstner_sea_687'; sea.position.set(0, SEA_Y, 0); sea.receiveShadow = false; sea.frustumCulled = false; root.add(sea);
  mapRects.push({ kind: 'water', x0: -60, x1: 60, z0: -10, z1: 600 });

  // ---------- 4. 远海白垩长明塔：距终点 390m 海平线孤礁，全程远海可见（塔身/信标关闭雾遮蔽），纤细渐收白垩尖塔剪影 ----------
  const PIER = ACT1_DIMS.pier;
  const LIGHTHOUSE = { x: 240, z: 820, height: 144, scale: 1.25 }; // 向海侧偏移，走廊东侧敞口可直视；距终点约 388m
  LIGHTHOUSE.distanceFromFinish = +Math.hypot(LIGHTHOUSE.x - 0, LIGHTHOUSE.z - PIER.finishZ).toFixed(1);
  const lighthouse = new THREE.Group(); lighthouse.position.set(LIGHTHOUSE.x, SEA_Y + 0.83, LIGHTHOUSE.z); lighthouse.scale.setScalar(LIGHTHOUSE.scale); lighthouse.name = 'ACT1_CHALK_LIGHTHOUSE'; root.add(lighthouse);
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
    // fog=false 的远海顶光晕（世界坐标挂 root，避免被雾气吞没）
    const lhHalo = new THREE.Sprite(M.lhHalo); lhHalo.name = 'act1_lh_halo'; lhHalo.scale.setScalar(17.0);
    lhHalo.position.set(LIGHTHOUSE.x, lighthouse.position.y + lanternY * LIGHTHOUSE.scale, LIGHTHOUSE.z); root.add(lhHalo);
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
    // BUILD 68.5：整备站统一贴实墙（西墙）一字排开，操作台沿墙朝向 +x，不横堵中轴步道
    pushBox('contact', 0.9, 0.04, 1.56, x - 0.02, 0.02, z, 0, 3, false);
    pushBox('steelDark', 0.68, 0.86, 1.45, x, 0.47, z, 0, 2);
    pushBox('wallDark', 0.1, 1.15, 1.45, -4.82, 1.52, z, 0, 2); // 背板紧贴西侧实墙
    pushBox(def.beacon, 0.05, 0.09, 1.16, -4.75, 1.35, z, 0, 1, false);
    pushBox('steelDark', 0.42, 0.06, 0.5, x + 0.02, 0.93, z + 0.32, 0, 2, false); // 台面终端
    pushBox(def.beacon, 0.3, 0.05, 0.36, x + 0.02, 0.975, z + 0.32, 0, 1, false);
    addHalo(x + 0.16, 1.6, z, def.color, 1.45);
    addCol(x - 0.43, x + 0.42, z - 0.78, z + 0.78, 0.04, 1.3, `station_${corridorId}_${type}`, 'prop', false);
    stations.push({ id: `${corridorId}_${type}`, corridorId, type, label: def.label, x, z, r: 2.35, used: false, visitId: `${corridorId}_${type}_visit_1` });
  }
  // BUILD 68.5：单侧完整实墙 + 单侧临海护栏看海（1号开局 / 2号补给共用同一临海防雨棚模板）
  // 模板要素：西侧整面防雨实墙 + 东侧开放护栏看海 + 单层雨棚/横梁/东侧落地钢柱 + 顶棚吊杆暖灯 + 贴墙工作台/挂板 + 贴墙储物箱 + 4 站沿实墙一字排开
  function buildCorridor(id, z0, z1, stationsAt, optsC = {}) {
    const mid = (z0 + z1) / 2, len = z1 - z0;
    groundSlab(-5.2, 5.2, z0, z1, 'tideFloor', 0.0);
    // 西侧完整实墙（x=-5.2 厚 0.5，内墙面 x=-4.95，直顶雨棚）
    wallV(-5.2, z0, z1, 'corrugated', 4.34, 0.5, `${id}_solid_wall_W`, { mapKind: 'wall' });
    for (let z = z0 + 1.2; z < z1 - 0.4; z += 2.8) pushBox('steelDark', 0.08, 4.12, 0.12, -4.91, 2.15, z, 0, 2, false); // 墙肋
    // 东侧开放护栏看海（低路缘 + 钢立柱 + 双横杆 + 碰撞；上方敞开，可望见远海白垩长明塔）
    const gx = 5.02;
    pushBox('wall', 0.22, 0.28, len - 0.4, gx, 0.14, mid, 0, 2);
    for (let z = z0 + 1.35; z < z1 - 0.5; z += 3.1) {
      pushBox('steelDark', 0.15, 1.12, 0.15, gx, 0.56, z, 0, 2);
      pushBox('contact', 0.24, 0.04, 0.24, gx, 0.02, z, 0, 3, false);
    }
    pushBox('steelDark', 0.1, 0.1, len - 0.9, gx, 1.08, mid, 0, 2);
    pushBox('steelDark', 0.08, 0.08, len - 0.9, gx, 0.64, mid, 0, 2);
    addCol(gx - 0.18, gx + 0.18, z0 + 0.25, z1 - 0.25, 0, 1.32, `${id}_guardrail_E`, 'rail', false);
    // 单层波纹铁皮雨棚 + 横梁（西端搭实墙、东端落钢柱）
    pushBox('corrugated', 9.2, 0.22, len + 0.6, -0.85, 4.38, mid, 0, 2.4); // 东缘留 1.2m 敞口看海与远海灯塔
    for (let z = z0 + 1.7; z < z1; z += 5.5) {
      pushBox('steelDark', 10.15, 0.18, 0.2, -0.05, 4.24, z, 0, 2);
      pushBox('steelDark', 0.24, 4.22, 0.24, 5.02, 2.11, z, 0, 2);
      pushBox('contact', 0.34, 0.04, 0.34, 5.02, 0.02, z, 0, 3, false);
      addCol(4.88, 5.16, z - 0.14, z + 0.14, 0, 4.24, `${id}_roof_post`, 'wall', false);
    }
    roofBox(id, -4.95, 3.75, z0 + 0.2, z1 - 0.2);
    // 暖黄吊灯：顶棚吊杆固定（不再悬空），仍是池化 PointLight 候选
    for (let z = z0 + 4.2, n = 0; z < z1 - 1.5; z += Math.max(6.4, len / 5), n++) {
      addLamp(n % 2 === 0 ? -1.2 : 1.2, 3.74, z, 'warm', { mount: 'ceiling', ceilingY: 4.26, intensity: 4.8, dist: 17, halo: 2.0 });
    }
    // 沿西侧实墙贴边工作台模板：木台面 + 钢腿 + 台钳/无线电台 + 贴墙工具挂板（不再悬空）
    const benchZ = optsC.benchZ ?? (z0 + 6.0);
    pushBox('wood', 0.72, 0.09, 2.18, -4.5, 1.06, benchZ, 0, 1.8);
    for (const [dx, dz] of [[-0.24, -0.95], [0.24, -0.95], [-0.24, 0.95], [0.24, 0.95]]) pushBox('steelDark', 0.12, 1.0, 0.12, -4.5 + dx, 0.52, benchZ + dz, 0, 2);
    pushBox('steelDark', 0.07, 0.07, 2.0, -4.2, 0.74, benchZ, 0, 2);
    pushBox('wallDark', 0.08, 0.94, 2.25, -4.82, 2.16, benchZ, 0, 2); // 挂板贴实墙
    pushBox('steelDark', 0.3, 0.06, 2.2, -4.64, 1.7, benchZ, 0, 2);
    pushBox('steelDark', 0.3, 0.26, 0.4, -4.52, 1.23, benchZ + 0.2, 0, 1.5);
    pushBox('lampWarm', 0.07, 0.05, 0.05, -4.35, 1.38, benchZ + 0.34, 0, 1, false);
    pushBox('steelDark', 0.28, 0.32, 0.3, -4.54, 1.26, benchZ - 0.45, 0, 2);
    pushBox('contact', 0.88, 0.04, 2.3, -4.5, 0.02, benchZ, 0, 3, false);
    addCol(-4.95, -4.12, benchZ - 1.1, benchZ + 1.1, 0, 1.3, `${id}_workbench`, 'prop', false);
    // 储物箱/工具箱（同样沿西侧实墙贴边摆放，不堵中轴）
    const crateZ = optsC.crateZ ?? (z0 + 5.2);
    pushBox('contact', 1.0, 0.04, 1.46, -4.42, 0.02, crateZ, 0, 3, false);
    pushBox('containerGrey', 0.86, 0.8, 1.28, -4.42, 0.44, crateZ, 0, 2);
    pushBox('wood', 0.64, 0.08, 0.95, -4.42, 0.88, crateZ, 0, 1.8);
    pushBox('steelDark', 0.3, 0.19, 0.42, -4.4, 1.02, crateZ - 0.1, 0, 1.5);
    addCol(-4.95, -3.94, crateZ - 0.68, crateZ + 0.68, 0, 1.1, `${id}_crate`, 'prop', false);
    // 4 大整备功能站全部贴西侧实墙一字排开
    stationsAt.forEach((s, i) => addStation(id, STATION_ORDER[i], s.x, s.z));
    // BUILD 68.5：轻量港口生活感摆件（全部并入静态合批，不增实时网格/光源）
    const deco = optsC.deco || {};
    // 地面警示虚线（入口 + 出口）
    for (const wz of [z0 + 1.85, z1 - 1.72]) {
      for (let i = 0; i < 6; i++) pushBox('safety', 0.62, 0.012, 0.15, -3.25 + i * 1.30, 0.013, wz, 0, 1, false);
    }
    // 看海长椅（靠东侧护栏、面向海，不堵中轴）
    for (const bz of (deco.benches || [])) {
      const bx = 4.08, bl = 1.72;
      pushBox('contact', 0.68, 0.035, bl + 0.14, bx - 0.02, 0.018, bz, 0, 3, false);
      pushBox('wood', 0.50, 0.085, bl, bx, 0.47, bz, 0, 1.8);
      pushBox('wood', 0.075, 0.48, bl, bx - 0.25, 0.78, bz, 0, 1.8);
      pushBox('steelDark', 0.07, 0.43, 0.09, bx + 0.16, 0.235, bz - bl / 2 + 0.2, 0, 2);
      pushBox('steelDark', 0.07, 0.43, 0.09, bx - 0.16, 0.235, bz - bl / 2 + 0.2, 0, 2);
      pushBox('steelDark', 0.07, 0.43, 0.09, bx + 0.16, 0.235, bz + bl / 2 - 0.2, 0, 2);
      pushBox('steelDark', 0.07, 0.43, 0.09, bx - 0.16, 0.235, bz + bl / 2 - 0.2, 0, 2);
      addCol(bx - 0.34, bx + 0.27, bz - bl / 2, bz + bl / 2, 0, 1.02, `${id}_bench`, 'prop', false);
    }
    // 靠实墙铁皮柜（带通风百叶与把手）
    for (const lz of (deco.lockers || [])) {
      pushBox('contact', 0.64, 0.035, 1.14, -4.64, 0.018, lz, 0, 3, false);
      pushBox('steelDark', 0.54, 1.78, 1.02, -4.66, 0.93, lz, 0, 2);
      pushBox('containerGrey', 0.05, 1.58, 0.44, -4.37, 0.94, lz - 0.24, 0, 2, false);
      pushBox('containerGrey', 0.05, 1.58, 0.44, -4.37, 0.94, lz + 0.24, 0, 2, false);
      for (let k = 0; k < 3; k++) pushBox('contact', 0.02, 0.035, 0.34, -4.335, 1.48 - k * 0.10, lz - 0.24, 0, 2, false);
      for (let k = 0; k < 3; k++) pushBox('contact', 0.02, 0.035, 0.34, -4.335, 1.48 - k * 0.10, lz + 0.24, 0, 2, false);
      pushBox('steelDark', 0.06, 0.16, 0.035, -4.33, 0.96, lz + 0.035, 0, 2, false);
      addCol(-4.97, -4.35, lz - 0.55, lz + 0.55, 0, 1.82, `${id}_locker`, 'prop', false);
    }
    // 缆绳卷（低模圆环并入 wood 合批）+ 工具箱
    for (const rz of (deco.ropes || [])) {
      const rx = 3.72;
      pushBox('contact', 0.74, 0.02, 0.74, rx, 0.011, rz, 0, 3, false);
      const tg = new THREE.TorusGeometry(0.27, 0.055, 5, 10); tg.rotateX(Math.PI / 2); tg.translate(rx, 0.085, rz); pushBatchGeo('wood', tg);
      const tg2 = new THREE.TorusGeometry(0.18, 0.045, 5, 9); tg2.rotateX(Math.PI / 2); tg2.translate(rx + 0.03, 0.15, rz - 0.02); pushBatchGeo('wood', tg2);
    }
    for (const tz of (deco.toolboxes || [])) {
      const tx = -4.28;
      pushBox('contact', 0.52, 0.025, 0.70, tx, 0.014, tz, 0, 3, false);
      pushBox('steelDark', 0.44, 0.27, 0.62, tx, 0.165, tz, 0, 2);
      pushBox('wood', 0.46, 0.045, 0.64, tx, 0.325, tz, 0, 1.8);
      pushBox('steelDark', 0.06, 0.06, 0.34, tx, 0.38, tz, 0, 2, false);
      addCol(tx - 0.26, tx + 0.24, tz - 0.36, tz + 0.36, 0, 0.42, `${id}_toolbox`, 'prop', false);
    }
  }

  // ---------- 7. 南部：1号防雨检查走廊 + 检查站 ----------
  buildCorridor('corridor1', 0, 24, [
    { x: -4.52, z: 8.0 }, { x: -4.52, z: 12.2 }, { x: -4.52, z: 16.4 }, { x: -4.52, z: 20.6 },
  ], { benchZ: 10.15, crateZ: 22.55, deco: { benches: [5.3, 15.2], lockers: [3.25], ropes: [18.85], toolboxes: [14.55] } });
  wallH(-5.4, 5.4, 0, 'wall', 4.45, 0.48, 'corridor1_south');
  // 检查站 52×40m（z24..64）
  groundSlab(-26, 26, 24, 64, 'road', 0);
  wallV(-26, 24, 64, 'wall', 4.8, 0.55, 'cp_west'); wallV(26, 24, 64, 'wall', 4.8, 0.55, 'cp_east');
  wallH(-26, -2.6, 24, 'wall', 4.6, 0.55, 'cp_south_L'); wallH(2.6, 26, 24, 'wall', 1.05, 0.55, 'cp_south_R'); // 东段压低，1号走廊海侧可越过围墙看见远海灯塔
  wallH(-26, -4.1, 64, 'wall', 4.8, 0.55, 'cp_north_L'); wallH(4.1, 26, 64, 'wall', 4.8, 0.55, 'cp_north_R');
  // 门廊雨棚 + 暖灯
  pushBox('corrugated', 13.0, 0.24, 11.0, 0, 4.15, 29.5, 0, 2.4);
  for (const sx of [-5.6, 5.6]) pushBox('steelDark', 0.34, 4.0, 0.34, sx, 2.05, 34.6, 0, 2);
  roofBox('checkpoint_canopy', -6.5, 6.5, 24.2, 35.0);
  addLamp(-3.2, 3.72, 27.5, 'warm', { mount: 'ceiling', ceilingY: 4.03, intensity: 4.6, dist: 17 }); addLamp(3.2, 3.72, 27.5, 'warm', { mount: 'ceiling', ceilingY: 4.03, intensity: 4.6, dist: 17 });
  // 地堡、沙袋、掩体、检查站岗亭
  solidBox('wallDark', 7.5, 3.0, 5.2, -17.5, 0, 39.2, { tag: 'cp_bunker', mapKind: 'bld' });
  pushBox('wall', 7.9, 0.26, 5.6, -17.5, 3.13, 39.2, 0);
  solidBox('wallDark', 5.2, 2.7, 5.2, 18.2, 0, 31.0, { tag: 'cp_guard', mapKind: 'bld' });
  for (const [x, z, w, d] of [[7.5, 38.5, 4.2, 1.0], [-7.4, 43.5, 5.0, 1.0], [12.5, 46.5, 4.0, 1.0], [-14.5, 50.5, 4.4, 1.0], [2.5, 52.2, 4.4, 1.0]]) solidBox('wall', w, 1.1, d, x, 0, z, { tag: 'cp_barrier', mapKind: 'wall' });
  for (const [x, z] of [[-19, 28], [19.5, 42], [-21, 58], [21, 57.5]]) { solidBox('steelDark', 2.6, 1.25, 1.25, x, 0, z, { tag: 'cp_gen', mapKind: 'prop' }); addLamp(x, 2.6, z, 'cool', { intensity: 2.6, dist: 12, halo: 1.2 }); }
  addPuddle(-8, 37, 8.5, 4.2, 0.2); addPuddle(10.5, 44, 7.2, 3.6, -0.3); addPuddle(-1, 56, 9.0, 4.0, 0.1); addPuddle(17, 36, 5.5, 3.0);
  // BUILD 68.7.4 runGraph 双门节点选择：检查站北门左右双门（画面左/世界+X → mod1 常规；画面右/世界-X → mod2 浓雾异常）
  gateMake('gate_rg_node_L', 0.35, 4.0, 63.7, 64.2, { height: 4.1 });
  gateMake('gate_rg_node_R', -4.0, -0.35, 63.7, 64.2, { height: 4.1 });
  // 双门中柱：物理隔开门洞，防止玩家从中间缝隙穿过或误判左右门
  wallH(-0.35, 0.35, 64.0, 'wallDark', 4.3, 0.55, 'rg_gate_center');
  pushBox('steelDark', 0.86, 4.35, 0.62, 0, 2.175, 64.0, 0, 2.2, false);
  pushBox('safety', 0.72, 0.16, 0.64, 0, 1.15, 63.68, 0, 1, false);
  pushBox('safety', 0.72, 0.16, 0.64, 0, 1.15, 64.32, 0, 1, false);
  addLamp(-4.8, 4.05, 63.2, 'amber', { intensity: 3.2, dist: 12, halo: 1.3 }); addLamp(4.8, 4.05, 63.2, 'amber', { intensity: 3.2, dist: 12, halo: 1.3 });
  // 双门门楣节点标识灯：画面左青（普通节点）/ 画面右暖橙（浓雾异常）
  pushBox('lampCyan', 1.35, 0.10, 0.08, 2.18, 4.96, 63.62, 0, 1, false);
  pushBox('lampAmber', 1.35, 0.10, 0.08, -2.18, 4.96, 63.62, 0, 1, false);
  addHalo(2.18, 4.96, 63.6, 'cyan', 1.35); addHalo(-2.18, 4.96, 63.6, 'warm', 1.35);

  // ---------- 8. 随机模块 A/B/C/D：每个 58×80m（较 68.5 面积扩大 3 倍以上） ----------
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
  // BUILD 68.5 P0：真正生成两个随机模块（地面/围墙/掩体/闸门/灯位）——此前 builders 只定义未调用导致第二关起整片地图空无
  builders[seg1.moduleId](seg1, 'gate_mod1');
  builders[seg2.moduleId](seg2, 'gate_mod2');

  // ---------- 9. TIDE·03 号仓：南双门 → 仓内 2 波 → 清场 awaiting chest → 开箱 → 东门/北闸 ----------
  function buildTideArea() {
    const z0 = 224, z1 = 274, ws = 238, we = 264;
    groundSlab(-22, 22, z0, z1, 'conc', 0);
    wallV(-22, z0, z1, 'wall', 4.8, 0.55, 'tide_yard_west'); wallV(22, z0, z1, 'wall', 4.8, 0.55, 'tide_yard_east');
    wallH(-22, -4.0, z1, 'wall', 4.8, 0.55, 'tide_yard_north_L'); wallH(4.0, 22, z1, 'wall', 4.8, 0.55, 'tide_yard_north_R');
    gateMake('gate_tide', -4.0, 4.0, z1 - 0.45, z1 + 0.05, { height: 4.15 });
    addLamp(-4.8, 4.2, z1 - 0.7, 'amber', { intensity: 3.3, dist: 12, halo: 1.3 }); addLamp(4.8, 4.2, z1 - 0.7, 'amber', { intensity: 3.3, dist: 12, halo: 1.3 });
    // 仓库本体 24×26m 原尺寸保留（x±12, z238..264）
    groundSlab(-12.2, 12.2, ws, we, 'tideFloor', 0.012); // 深冷灰水泥/钢板仓内地面（非土路）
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
    addLamp(-5.5, 6.9, ws + 7.0, 'warm', { mount: 'ceiling', ceilingY: 8.18, intensity: 5.8, dist: 22, halo: 2.1 }); addLamp(5.5, 6.9, ws + 7.0, 'warm', { mount: 'ceiling', ceilingY: 8.18, intensity: 5.8, dist: 22, halo: 2.1 });
    addLamp(0, 6.9, ws + 15.0, 'warm', { mount: 'ceiling', ceilingY: 8.18, intensity: 5.2, dist: 20, halo: 2.0 }); addLamp(-7.5, 6.6, ws + 21.5, 'cool', { mount: 'ceiling', ceilingY: 8.18, intensity: 4.2, dist: 18, halo: 1.8 });
    addLamp(7.6, 6.4, ws + 21.0, 'warm', { mount: 'ceiling', ceilingY: 8.18, intensity: 4.8, dist: 17, halo: 1.8 });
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
    // BUILD 68.5：仓内不再生成水洼/白色同心圆涟漪（仅场院室外保留水洼）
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
    lampDefs.push({ x: cx, y: 1.7, z: cz, color: 0xffc06a, intensity: 5.2, dist: 14, mount: 'prop', baseY: 0, ceilingY: null, grounded: true });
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
    { x: -4.52, z: 281.0 }, { x: -4.52, z: 288.2 }, { x: -4.52, z: 295.4 }, { x: -4.52, z: 303.2 },
  ], { benchZ: 284.6, crateZ: 309.2, deco: { benches: [278.3, 312.2], lockers: [276.2, 317.2], ropes: [305.3], toolboxes: [291.8] } });

  // BUILD 68.7.4：修正左右门朝向 —— 玩家面向 +Z 前进时世界 -X 在屏幕右侧；分支几何统一镜像 X，使「左＝蚀锈号·搁浅游轮」「右＝废弃港务办公区」与玩家视觉一致。
  const RIGHT_CLIFF = { edgeX: -10.6, z0: 320, z1: 420, platform: { x0: -62, x1: -52, z0: 328, z1: 412, topY: 3.2 } };
  // 先在块外捕获未遮蔽的原始 helper，避免块内 const 声明触发 TDZ
  const _pushBox = pushBox, _solidBox = solidBox, _wallH = wallH, _wallV = wallV, _groundSlab = groundSlab, _addCol = addCol, _addCircleCol = addCircleCol, _addPuddle = addPuddle, _roofBox = roofBox, _addHalo = addHalo, _addLamp = addLamp, _gateMake = gateMake, _crate = crate, _barrier = barrier;
  {
    // 本块内沿用镜像前的数值坐标书写习惯，通过局部 helper 统一做 X -> -X 反射（位置/旋转/碰撞/灯位/水洼/顶棚）
    const pushBox = (key, w, h, d, x, y, z, ry = 0, tileOverride = null, jitter = true) => _pushBox(key, w, h, d, -x, y, z, -ry, tileOverride, jitter);
    const addCol = (x0, x1, z0, z1, y0, y1, tag = 'wall', kind = 'wall', map = true) => _addCol(-Math.max(x0, x1), -Math.min(x0, x1), z0, z1, y0, y1, tag, kind, map);
    const addCircleCol = (cx, cz, r, y0, y1, tag = 'prop', kind = 'prop', map = true) => _addCircleCol(-cx, cz, r, y0, y1, tag, kind, map);
    const solidBox = (key, w, h, d, x, yBottom, z, opts = {}) => { const o = Object.assign({}, opts); if (o.ry) o.ry = -o.ry; return _solidBox(key, w, h, d, -x, yBottom, z, o); };
    const wallH = (x0, x1, z, key = 'wall', h = 4.6, thick = 0.5, tag = 'wall', opts = {}) => _wallH(-Math.max(x0, x1), -Math.min(x0, x1), z, key, h, thick, tag, opts);
    const wallV = (x, z0, z1, key = 'wall', h = 4.6, thick = 0.5, tag = 'wall', opts = {}) => _wallV(-x, z0, z1, key, h, thick, tag, opts);
    const groundSlab = (x0, x1, z0, z1, key = 'road', topY = 0) => _groundSlab(-Math.max(x0, x1), -Math.min(x0, x1), z0, z1, key, topY);
    const addPuddle = (x, z, w, d, ry = 0) => _addPuddle(-x, z, w, d, -ry);
    const roofBox = (id, x0, x1, z0, z1) => _roofBox(id, -Math.max(x0, x1), -Math.min(x0, x1), z0, z1);
    const addHalo = (x, y, z, kind = 'warm', scale = 2.0) => _addHalo(-x, y, z, kind, scale);
    const addLamp = (x, y, z, kind = 'warm', optsL = {}) => { const o = Object.assign({}, optsL); if (o.wallX != null) o.wallX = -o.wallX; return _addLamp(-x, y, z, kind, o); };
    const gateMake = (id, x0, x1, z0, z1, optsG = {}) => _gateMake(id, -Math.max(x0, x1), -Math.min(x0, x1), z0, z1, optsG);
    const crate = (x, z, s = 1.1, ry = 0, y = 0) => _crate(-x, z, s, -ry, y);
    const barrier = (x, z, w = 3.2, d = 0.7, ry = 0, h = 1.18) => _barrier(-x, z, w, d, -ry, h);
  // ---------- 11. 双分支 100m：左「蚀锈号 · 搁浅游轮」港务码头 + 搁浅游轮舷窗对射 / 右「废弃港务办公区」单侧海崖 + 半岩洞穹顶 + 对岸高台 ----------
  // 入口/出口立面统一在 z=320 / z=420 留门洞
  wallH(-34, -4.6, 320, 'wall', 5.6, 0.55, 'branch_south_L'); wallH(-0.8, 0.8, 320, 'wall', 5.6, 0.55, 'branch_south_mid'); wallH(4.6, 10.6, 320, 'rock', 3.0, 0.55, 'branch_south_R', { mapKind: 'ruin' }); // 压低入口外侧段，2号走廊海侧可望见灯塔
  wallH(-34, -4.6, 420, 'wall', 5.6, 0.55, 'branch_north_L'); wallH(-0.8, 0.8, 420, 'wall', 5.6, 0.55, 'branch_north_mid'); wallH(4.6, 10.6, 420, 'rock', 3.0, 0.55, 'branch_north_R', { mapKind: 'ruin' });
  // 中央分隔厚墙（x -0.8..0.8）
  wallV(0, 320, 420, 'wall', 5.6, 1.6, 'branch_divider');
  gateMake('gate_branch_entry_left', -4.6, -0.8, 319.75, 320.25, { height: 3.9 });
  gateMake('gate_branch_entry_right', 0.8, 4.6, 319.75, 320.25, { height: 3.9 });
  gateMake('gate_branch_exit_left', -4.6, -0.8, 419.75, 420.25, { height: 3.9 });
  gateMake('gate_branch_exit_right', 0.8, 4.6, 419.75, 420.25, { height: 3.9 });

  // —— 左：蚀锈号 · 搁浅游轮（100m 废弃港务码头 + 搁浅游轮甲板/上层建筑；中下层舷窗内探头敌人隔距对射）——
  groundSlab(-34, -0.8, 320, 420, 'pierFloor', 0);
  // 西侧低矮防波堤（不再封成洞穴；游轮上层建筑/烟囱直接压在灰蓝天空下）
  wallV(-34, 320, 420, 'wallDark', 2.55, 0.55, 'shipyard_west_quay');
  pushBox('steelDark', 0.66, 0.14, 100.0, -34, 2.62, 370, 0, 2, false);
  for (let z = 324; z < 418; z += 8.0) {
    pushBox('contact', 0.42, 0.03, 0.42, -33.55, 2.685, z, 0, 3, false);
    pushBox('steelDark', 0.28, 0.46, 0.28, -33.55, 2.92, z, 0, 2, false);
  }
  // 码头地面标线 / 排水槽 / 泊位编号块
  pushBox('safety', 0.22, 0.012, 96.0, -10.85, 0.013, 370.0, 0, 1, false);
  for (let z = 324; z < 418; z += 6.0) pushBox('contact', 0.14, 0.014, 0.55, -11.15, 0.014, z, 0, 3, false);
  for (let z = 330; z < 416; z += 14.0) {
    pushBox('safety', 0.85, 0.012, 0.22, -9.9, 0.013, z, 0, 1, false);
    pushBox('safety', 0.22, 0.012, 0.85, -9.62, 0.013, z + 0.32, 0, 1, false);
  }
  // 局部合批小工具：圆柱/斜置构件（全部并入静态合批，0 额外 draw call）
  const pushCyl = (key, rTop, rBot, h, x, y, z, axis = 'x', seg = 10) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    g.translate(-x, y, z); pushBatchGeo(key, g);
  };
  const pushRotBox = (key, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(-ry); if (rz) g.rotateZ(-rz); g.translate(-x, y, z); pushBatchGeo(key, g);
  };
  const pushTiltCyl = (key, rTop, rBot, h, x, y, z, rz = 0, rx = 0, seg = 12) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(-rz); g.translate(-x, y, z); pushBatchGeo(key, g);
  };

  // 船体主尺度：宽 20.15m、长 88m（镜像后位于画面左侧 +X；舷侧朝向码头步道，留约 11.5m 步道）
  const SHIP = { x0: -32.5, x1: -12.35, z0: 328, z1: 416, deckY: 3.15 };
  // 船壳低位碰撞带：挡住玩家进入船体，但子弹在窗口高度（y>1.2）可以真实穿过舷窗命中敌人
  addCol(SHIP.x0, SHIP.x1, SHIP.z0, SHIP.z1, 0, 1.20, 'cruise_hull', 'prop', true);
  // 船壳西侧 / 船尾 / 船首（封闭剪影，靠外海一侧）
  pushBox('shipHull', 0.50, 3.05, 88.0, -32.25, 1.525, 372.0, 0, 2.4);
  pushBox('shipTeal', 0.54, 0.26, 88.0, -32.25, 0.86, 372.0, 0, 2.2, false);
  pushBox('shipHull', 20.0, 3.05, 0.50, -22.5, 1.525, 328.25, 0, 2.4);
  // 船首收窄（仍在 z<420 北墙以内）
  pushBox('shipHull', 17.2, 3.05, 11.0, -23.1, 1.525, 410.6, 0, 2.4);
  pushBox('shipHull', 13.6, 2.75, 5.2, -22.6, 1.375, 416.6, 0, 2.4);
  pushBox('shipHull', 8.2, 2.20, 3.0, -21.6, 1.10, 419.2, 0, 2.4);
  pushBox('shipTeal', 17.2, 0.20, 11.0, -23.1, 0.88, 410.6, 0, 2.2, false);
  pushBox('shipTeal', 13.6, 0.20, 5.2, -22.6, 0.86, 416.6, 0, 2.2, false);
  // 船尾圆弧收窄（船尾楼外的小平台）
  pushBox('shipHull', 17.6, 3.05, 3.6, -23.2, 1.525, 326.2, 0, 2.4);
  pushBox('shipHull', 12.4, 2.70, 2.4, -22.8, 1.35, 324.2, 0, 2.4);
  // 东舷窗墙：下带 y0..1.20 / 窗洞 y1.20..2.75 / 上带 y2.75..3.05，20 个 4.2m 开间
  pushBox('shipHull', 0.52, 1.20, 84.0, -12.6, 0.60, 372.0, 0, 2.4);
  pushBox('shipHull', 0.56, 0.30, 84.0, -12.6, 2.90, 372.0, 0, 2.4);
  addCol(-12.88, -12.32, 330.0, 414.0, 2.75, 3.05, 'cruise_hull_band', 'prop', false);
  pushBox('shipTeal', 0.06, 0.22, 84.0, -12.32, 1.07, 372.0, 0, 2.2, false);
  pushBox('shipTrim', 0.05, 0.10, 84.0, -12.30, 2.97, 372.0, 0, 2.0, false);
  // 船壳内部暗背景（在舷窗敌人身后，真实开窗不封死）
  pushBox('wallDark', 0.22, 2.0, 84.0, -15.0, 2.05, 372.0, 0, 2.4, false);
  for (let i = 0; i <= 20; i++) {
    const zb = 330.0 + i * 4.2;
    pushBox('shipHull', 0.56, 1.55, 0.90, -12.6, 1.975, zb, 0, 2.2);
    addCol(-12.88, -12.32, zb - 0.45, zb + 0.45, 1.20, 2.75, 'cruise_window_pillar', 'prop', false);
  }
  // 下舷窗上的圆形舷窗灯/暗窗（每开间一枚，暖灯少量点亮）
  for (let i = 0; i < 20; i++) {
    const zc = 332.1 + i * 4.2;
    pushCyl('steelDark', 0.215, 0.215, 0.06, -12.315, 0.62, zc, 'x', 10);
    const lit = (i % 5 === 1 || i % 5 === 3);
    pushCyl(lit ? 'porthole' : 'contact', 0.155, 0.155, 0.075, -12.285, 0.62, zc, 'x', 10);
  }
  // 主甲板 / 船舷压顶（y=3.15 甲板面）
  pushBox('shipTeal', 20.15, 0.12, 86.0, -22.425, 3.09, 372.0, 0, 2.4);
  pushBox('shipTrim', 0.16, 0.18, 86.0, -12.36, 3.20, 372.0, 0, 2.0, false);
  pushBox('shipTrim', 0.14, 0.16, 86.0, -32.44, 3.19, 372.0, 0, 2.0, false);
  // 主甲板东侧外廊护栏（下甲板外廊，不挡上层舷窗）
  for (let z = 330.5; z <= 413.5; z += 3.6) pushBox('shipTrim', 0.07, 0.95, 0.07, -12.58, 3.62, z, 0, 2, false);
  pushBox('shipTrim', 0.08, 0.07, 84.0, -12.58, 4.09, 372.0, 0, 2, false);
  pushBox('steelDark', 0.055, 0.055, 84.0, -12.58, 3.66, 372.0, 0, 2, false);

  // 上层建筑：白色海损楼体 + 东侧中排窗洞（y3.65..5.20，14 个 4.2m 开间）
  const SUP = { x0: -31.2, x1: -14.2, z0: 343, z1: 402, y0: 3.15, y1: 5.70 };
  pushBox('shipWhite', 0.50, 2.55, 59.0, -30.95, 4.425, 372.5, 0, 2.6); // 西内壁
  pushBox('shipWhite', 17.0, 0.20, 59.0, -22.7, 5.80, 372.5, 0, 2.6);  // 顶棚
  pushBox('shipWhite', 17.0, 2.55, 0.50, -22.7, 4.425, 343.25, 0, 2.6); // 南端壁
  pushBox('shipWhite', 17.0, 2.55, 0.50, -22.7, 4.425, 401.75, 0, 2.6); // 北端壁
  pushBox('wallDark', 0.22, 2.05, 58.2, -17.65, 4.40, 372.5, 0, 2.6, false); // 窗后暗内舱
  pushBox('shipWhite', 0.50, 0.50, 59.0, -14.45, 3.40, 372.5, 0, 2.6); // 东立面下带
  pushBox('shipWhite', 0.50, 0.50, 59.0, -14.45, 5.45, 372.5, 0, 2.6); // 东立面上带
  pushBox('shipTeal', 0.065, 0.16, 59.0, -14.18, 3.57, 372.5, 0, 2.2, false);
  pushBox('shipTrim', 0.07, 0.10, 59.0, -14.16, 5.22, 372.5, 0, 2.0, false);
  addCol(-14.72, -14.18, 343.0, 402.0, 3.15, 3.65, 'cruise_upper_band_low', 'prop', false);
  addCol(-14.72, -14.18, 343.0, 402.0, 5.20, 5.70, 'cruise_upper_band_high', 'prop', false);
  for (let i = 0; i <= 14; i++) {
    const zb = 343.0 + i * 4.2;
    pushBox('shipWhite', 0.52, 1.55, 0.90, -14.45, 4.425, zb, 0, 2.6);
    addCol(-14.72, -14.18, zb - 0.45, zb + 0.45, 3.65, 5.20, 'cruise_upper_pillar', 'prop', false);
  }
  // 上层窗框压条（每开间上下沿）
  for (let i = 0; i < 14; i++) {
    const zc = 345.1 + i * 4.2;
    pushBox('shipTrim', 0.12, 0.09, 3.34, -14.16, 3.69, zc, 0, 2.0, false);
    pushBox('shipTrim', 0.12, 0.09, 3.34, -14.16, 5.16, zc, 0, 2.0, false);
    if (i === 2 || i === 7) pushBox('contact', 0.06, 1.2, 0.50, -14.155, 4.42, zc + 0.95, 0, 2.4, false); // 破损垂落窗板
  }
  // 上层建筑屋顶栏杆
  for (let z = 343.8; z <= 401.2; z += 3.6) pushBox('shipTrim', 0.07, 0.82, 0.07, -14.10, 6.31, z, 0, 2, false);
  pushBox('shipTrim', 0.08, 0.07, 58.6, -14.10, 6.71, 372.5, 0, 2, false);
  // 驾驶台（后缩一层）+ 深色窗带 + 桅杆/雷达
  pushBox('shipWhite', 11.8, 1.90, 16.0, -22.9, 6.85, 390.0, 0, 2.6);
  pushBox('shipTeal', 12.2, 0.16, 16.4, -22.9, 7.86, 390.0, 0, 2.2);
  pushBox('contact', 0.08, 0.56, 10.4, -16.97, 7.18, 390.0, 0, 3.0, false);
  for (let k = 0; k < 4; k++) pushBox('porthole', 0.05, 0.42, 1.55, -16.92, 7.18, 386.6 + k * 2.25, 0, 1, false);
  pushBox('steelDark', 0.18, 3.10, 0.18, -23.0, 9.55, 390.0, 0, 2);
  pushBox('steelDark', 1.65, 0.08, 0.08, -23.0, 10.25, 390.0, 0, 2);
  pushBox('steelDark', 0.08, 0.08, 1.0, -23.0, 10.65, 390.0, 0, 2);
  pushCyl('steelDark', 0.74, 0.74, 0.16, -23.0, 10.98, 390.0, 'z', 12);
  pushBox('lampRed', 0.16, 0.16, 0.16, -23.0, 11.42, 390.0, 0, 1, false); addHalo(-23.0, 11.45, 390.0, 'red', 1.45);
  // 烟囱（倾斜海损感）
  pushTiltCyl('shipHull', 0.66, 0.96, 4.4, -25.4, 8.05, 363.0, 0.16, 0, 12);
  pushTiltCyl('shipTeal', 0.69, 0.79, 0.75, -25.02, 9.72, 363.0, 0.16, 0, 12);
  pushTiltCyl('contact', 0.56, 0.62, 0.24, -24.68, 10.13, 363.0, 0.16, 0, 12);
  // 救生艇（两艘倒扣在艇架上）
  for (const [bz, tag] of [[354.8, 'a'], [373.6, 'b']]) {
    pushBox('containerOchre', 2.1, 0.72, 5.8, -20.2, 6.30, bz, 0, 2.2);
    pushBox('containerOchre', 1.55, 0.42, 4.6, -20.2, 6.84, bz, 0, 2.2);
    pushBox('shipTrim', 0.12, 0.10, 5.9, -20.2, 6.66, bz, 0, 2, false);
    for (const dz of [-2.0, 2.0]) {
      pushBox('steelDark', 0.14, 2.05, 0.14, -18.95, 6.88, bz + dz, 0, 2);
      pushBox('steelDark', 0.65, 0.12, 0.12, -19.22, 7.90, bz + dz, 0, 2);
      pushBox('steelDark', 0.10, 1.25, 0.10, -19.45, 7.30, bz + dz, 0, 2);
    }
  }
  // 上层建筑侧面挂载救生圈 / 消防栓
  for (const zr of [359.2, 376.6, 394.0]) {
    pushBox('containerOchre', 0.09, 0.58, 0.58, -14.13, 4.95, zr, 0, 1, false);
    pushBox('contact', 0.10, 0.28, 0.28, -14.08, 4.95, zr, 0, 2, false);
  }

  // 船尾甲板（z328..343，开阔船尾楼甲板）
  for (let x = -31.6; x <= -13.2; x += 3.0) pushBox('shipTrim', 0.07, 0.92, 0.07, x, 3.61, 330.2, 0, 2, false);
  pushBox('shipTrim', 18.6, 0.07, 0.08, -22.4, 4.07, 330.2, 0, 2, false);
  for (let z = 331.0; z <= 341.5; z += 3.4) pushBox('shipTrim', 0.07, 0.92, 0.07, -13.0, 3.61, z, 0, 2, false);
  pushBox('shipTrim', 0.08, 0.07, 11.6, -13.0, 4.07, 336.0, 0, 2, false);
  pushBox('steelDark', 2.6, 0.95, 1.8, -28.2, 3.63, 334.0, 0, 2);
  pushCyl('steelDark', 0.55, 0.55, 0.18, -28.2, 4.24, 334.0, 'z', 10);
  pushBox('containerGrey', 2.2, 1.1, 2.2, -29.0, 3.70, 340.0, 0, 2.2);
  pushBox('wood', 1.4, 0.75, 1.0, -15.2, 3.53, 340.6, 0.12, 1.8);
  // 船首甲板（z402..414，露天前甲板）
  for (let x = -29.5; x <= -14.2; x += 3.0) {
    pushBox('shipTrim', 0.07, 0.95, 0.07, x, 3.62, 412.8, 0, 2, false);
    pushBox('shipTrim', 0.08, 0.07, 0.08, x, 4.09, 412.8, 0, 2, false);
  }
  pushBox('shipTrim', 15.8, 0.07, 0.08, -21.85, 4.09, 412.8, 0, 2, false);
  for (let z = 403.4; z <= 412.4; z += 3.0) pushBox('shipTrim', 0.07, 0.95, 0.07, -14.25, 3.62, z, 0, 2, false);
  pushBox('shipTrim', 0.08, 0.07, 9.4, -14.25, 4.09, 408.0, 0, 2, false);
  pushBox('steelDark', 2.4, 0.85, 1.8, -27.0, 3.58, 409.4, 0, 2);
  pushCyl('steelDark', 0.48, 0.48, 0.16, -27.0, 4.12, 409.4, 'z', 10);
  pushBox('containerGrey', 2.0, 1.0, 2.0, -29.2, 3.65, 404.6, 0, 2.2);
  // 船首锚链孔与系缆桩
  pushCyl('contact', 0.26, 0.26, 0.10, -21.0, 2.20, 421.4, 'z', 10);
  for (const [bx, bz] of [[-17.0, 415.4], [-25.5, 415.4]]) pushBox('steelDark', 0.28, 0.55, 0.28, bx, 3.42, bz, 0, 2);

  // 靠泊码头：断裂舷梯（贴船边，不挡主步道）
  pushRotBox('shipTrim', 0.58, 0.12, 5.0, -11.95, 1.95, 338.0, 0.08, 0, -0.15);
  pushBox('steelDark', 0.07, 0.7, 0.07, -11.62, 2.55, 337.2, 0, 2, false);
  pushBox('steelDark', 0.07, 0.7, 0.07, -11.62, 2.55, 338.8, 0, 2, false);
  pushBox('safety', 0.06, 0.06, 2.0, -11.62, 2.92, 338.0, 0, 1, false);
  // 码头系缆桩 + 缆绳（不增碰撞，贴船边）
  for (let z = 334; z <= 414; z += 10.0) {
    pushBox('contact', 0.38, 0.03, 0.38, -11.5, 0.015, z, 0, 3, false);
    pushBox('steelDark', 0.26, 0.48, 0.26, -11.5, 0.27, z, 0, 2);
    pushBox('steelDark', 0.38, 0.09, 0.38, -11.5, 0.50, z, 0, 2, false);
  }
  for (const [z0, z1] of [[334, 344], [364, 374], [394, 404]]) {
    pushRotBox('wood', 0.055, 0.055, 10.3, -11.46, 0.30, (z0 + z1) / 2, 0, 0, 0.03);
  }
  // 码头补给 / 旅客遗落物小摆件（沿东侧隔墙与掩体线分布）
  const dockLockerZ = [348.5, 372.5, 406.0];
  dockLockerZ.forEach((z, i) => {
    solidBox(i % 2 ? 'containerGrey' : 'steelDark', 0.66, 1.78, 1.15, -1.72, 0, z, { tag: 'dock_locker', mapKind: 'prop' });
    pushBox('safety', 0.035, 0.10, 0.24, -1.375, 1.36, z - 0.25, 0, 1, false);
    pushBox('safety', 0.035, 0.10, 0.24, -1.375, 1.36, z + 0.25, 0, 1, false);
  });
  for (const [z, ry] of [[335.2, 0.04], [359.0, -0.05], [388.0, 0.06], [411.0, -0.04]]) {
    // 长椅（靠东墙）
    pushBox('contact', 0.72, 0.035, 2.3, -2.05, 0.018, z, ry, 3, false);
    pushBox('wood', 0.64, 0.09, 2.2, -2.05, 0.48, z, ry, 1.8);
    pushBox('wood', 0.10, 0.56, 2.2, -1.78, 0.86, z, ry, 1.8);
    for (const dz of [-0.82, 0.82]) pushBox('steelDark', 0.08, 0.46, 0.08, -2.05, 0.25, z + dz, ry, 2);
    addCol(-2.42, -1.68, z - 1.15, z + 1.15, 0, 0.95, 'dock_bench', 'prop', false);
  }
  // 旅客行李箱 / 木箱（长椅旁与掩体后，少量碰撞体）
  for (const [x, z, w, h, d, key, ry] of [[-3.15, 341.2, 1.15, 0.62, 0.72, 'wood', 0.18], [-3.25, 377.0, 1.20, 0.60, 0.74, 'containerGrey', -0.14], [-8.95, 367.8, 1.05, 0.58, 0.68, 'wood', 0.25], [-9.05, 397.6, 1.15, 0.66, 0.72, 'containerOchre', -0.2]]) {
    solidBox(key, w, h, d, x, 0, z, { ry, tag: 'passenger_trunk', mapKind: 'prop' });
    pushBox('steelDark', 0.08, 0.08, d + 0.06, x, h + 0.045, z, ry, 2, false);
  }
  for (let i = 0; i < 3; i++) { const z = 333.5 + i * 14.2 + (i % 2) * 2.2; const cx = -6.2 - (i % 2) * 0.9; barrier(cx, z, 3.5, 0.74, 0, 1.16); crate(cx + (i % 2 ? -2.5 : 2.35), z + 1.2, 1.05, 0.18); }
  crate(-7.4, 405.0, 1.15, -0.12); crate(-8.55, 405.35, 0.9, 0.22); crate(-7.95, 345.0, 1.0, 0.28);
  // 码头积水（旧版水坑材质 + 涟漪效果继续复用）
  addPuddle(-8.0, 354.5, 7.4, 3.4, 0.14); addPuddle(-7.1, 389.0, 8.0, 3.8, -0.12); addPuddle(-9.0, 334.5, 6.4, 3.0, 0.08);
  // 码头/船体灯光（全部有实体支撑：落地灯杆或贴船壁支架）
  addLamp(-10.7, 3.65, 336.0, 'warm', { intensity: 3.5, dist: 16, halo: 1.7 });
  addLamp(-10.7, 3.65, 372.0, 'warm', { intensity: 3.6, dist: 16, halo: 1.7 });
  addLamp(-10.7, 3.65, 408.0, 'warm', { intensity: 3.4, dist: 16, halo: 1.7 });
  addLamp(-11.95, 3.92, 356.0, 'cool', { mount: 'wall', wallX: -12.35, intensity: 3.7, dist: 16, halo: 1.55 });
  addLamp(-11.95, 3.92, 386.0, 'cool', { mount: 'wall', wallX: -12.35, intensity: 3.7, dist: 16, halo: 1.55 });
  addLamp(-15.0, 4.70, 372.0, 'warm', { mount: 'wall', wallX: -17.54, intensity: 3.2, dist: 15, halo: 1.5 });

  // —— 右：废弃港务办公区（临海港务办公/档案长廊：矮隔断、破损档案柜、微弱闪烁顶灯、临海破窗；保留无护栏坠崖回 2 号走廊）——
  groundSlab(0.8, 10.6, 320, 338, 'pierFloor', 0);
  groundSlab(1.2, 10.6, 338, 420, 'tideFloor', 0);
  // 入口门厅：地面警示线 + 接待台（靠东侧，保留门洞直行通道）
  for (let i = 0; i < 6; i++) pushBox('safety', 0.62, 0.012, 0.15, -0.05 + i * 1.3 + 0.4, 0.013, 321.4, 0, 1, false);
  pushBox('contact', 2.72, 0.04, 1.02, 6.95, 0.02, 331.0, 0, 3, false);
  pushBox('wood', 2.55, 0.09, 0.92, 6.95, 0.82, 331.0, 0, 1.8);
  for (const [dx, dz] of [[-1.12, -0.34], [1.12, -0.34], [-1.12, 0.34], [1.12, 0.34]]) pushBox('steelDark', 0.1, 0.78, 0.1, 6.95 + dx, 0.42, 331.0 + dz, 0, 2);
  pushBox('steelDark', 0.55, 0.4, 0.44, 6.55, 1.08, 330.95, 0, 2);
  pushBox('officeTube', 0.34, 0.26, 0.05, 6.55, 1.12, 330.70, 0, 1, false);
  addCol(5.55, 8.35, 330.45, 331.55, 0, 1.05, 'office_reception_desk', 'prop', false);
  // 西侧完整办公隔墙（x=2.65，高 3.85m；墙脚留踢脚线/导轨）—— 保留主步道 x2.9..10.6，东侧临海无护栏
  wallV(2.65, 338, 419.6, 'wallDark', 3.85, 0.5, 'harbor_office_west_wall', { mapKind: 'wall' });
  for (let z = 340.6; z < 419; z += 4.1) pushBox('steelDark', 0.08, 3.55, 0.11, 2.88, 1.87, z, 0, 2, false);
  pushBox('safety', 0.06, 0.12, 81.2, 2.93, 1.05, 378.8, 0, 1, false);
  // 半幅废弃吊顶（x2.4..7.4，y3.62 底；东侧 x7.4..10.6 为破窗开口，可看海/灯塔与落雨）
  pushBox('wallDark', 5.0, 0.20, 99.0, 4.9, 3.72, 369.9, 0, 3.0);
  for (let z = 322.0; z < 419.5; z += 8.2) {
    pushBox('steelDark', 7.95, 0.22, 0.20, 6.45, 3.50, z, 0, 2); // 横梁连到东侧破窗立柱
    pushBox('steelDark', 0.10, 0.62, 0.10, 6.1, 4.08, z, 0, 2, false); // 吊顶检修吊杆
  }
  roofBox('branch_right_entry_dome', 0.9, 7.4, 320.1, 337.9);
  roofBox('branch_right_dome', 0.9, 7.4, 338.0, 419.4);
  // 东侧临海破窗：细钢窗框立柱 + 残破上沿横梁（无碰撞/无护栏，玩家可直接从窗洞失足坠海）
  for (let z = 323.0; z < 420; z += 7.2) {
    const lean = ((Math.round(z) % 3) - 1) * 0.02;
    pushBox('steelDark', 0.17, 3.45, 0.19, 10.45, 1.86, z, lean, 2);
    pushBox('contact', 0.29, 0.04, 0.31, 10.45, 0.02, z, 0, 3, false);
    if (Math.round(z) % 2 === 0) pushBox('steelDark', 0.11, 0.11, 0.95, 10.45, 2.75, z + 3.1, 0.04, 2, false); // 残存窗棂
  }
  pushBox('steelDark', 0.18, 0.20, 99.0, 10.45, 3.42, 370.0, 0, 2);
  // 东缘临海钢梁（无护栏、无碰撞空气墙：保留坠海惊险感）
  pushBox('steelDark', 0.20, 0.26, 100.0, 10.62, -0.08, 370, 0, 2);
  // 档案柜/铁皮文件柜（靠西墙成排，兼作掩体；柜门把手与标签槽）
  const officeCabZ = [344.5, 356.5, 373.5, 390.5, 407.0];
  officeCabZ.forEach((z, i) => {
    const kh = i === 2 ? 1.78 : 1.65;
    solidBox(i % 2 ? 'containerGrey' : 'steelDark', 0.64, kh, 1.12, 3.24, 0, z, { tag: 'office_cabinet', mapKind: 'prop' });
    pushBox('steelDark', 0.055, 0.72, 0.045, 3.57, 0.95, z - 0.26, 0, 2, false);
    pushBox('steelDark', 0.055, 0.72, 0.045, 3.57, 0.95, z + 0.26, 0, 2, false);
    pushBox('safety', 0.025, 0.10, 0.28, 3.575, 1.36, z - 0.26, 0, 1, false);
    pushBox('safety', 0.025, 0.10, 0.28, 3.575, 1.36, z + 0.26, 0, 1, false);
  });
  // 倒地档案柜与散落档案盒（低矮掩体 + 办公氛围）
  solidBox('steelDark', 1.45, 0.72, 0.68, 6.25, 0, 379.0, { ry: 0.18, tag: 'office_fallen_cabinet', mapKind: 'prop' });
  solidBox('containerGrey', 0.58, 0.54, 0.78, 5.95, 0.72, 379.0, { ry: 0.18, tag: 'office_fallen_cabinet_top', mapKind: 'prop', base: false });
  crate(4.35, 361.0, 0.78, 0.14); crate(7.85, 345.5, 0.72, -0.18); crate(4.1, 398.5, 0.84, 0.24);
  // 矮隔断办公卡位（四个错位半墙，继续承担对岸高台射线的半掩体作用）
  for (const [x, zc, h] of [[8.55, 350, 1.26], [5.15, 368, 1.24], [8.35, 386, 1.28], [5.15, 404, 1.26]]) {
    solidBox('wallDark', 0.26, h, 3.9, x, 0, zc, { tag: 'office_partition', mapKind: 'wall' });
    pushBox('wood', 0.34, 0.05, 3.94, x, h + 0.065, zc, 0, 1.8, false);
    if (x > 7) {
      pushBox('contact', 1.33, 0.04, 0.32, x - 0.75, 0.02, zc + 1.82, 0, 3, false);
      pushBox('wallDark', 1.25, h, 0.24, x - 0.75, h / 2 + 0.04, zc + 1.82, 0, 3.0);
      addCol(x - 1.375, x - 0.125, zc + 1.70, zc + 1.94, 0, h + 0.04, 'office_partition', 'wall', false);
    }
  }
  // 办公桌（少数完整/倾斜桌面，桌面 + 钢腿 + 抽屉，均可作掩体）
  function officeDesk(x, z, w, d, ry = 0) {
    const yT = 0.76;
    pushBox('contact', w + 0.12, 0.035, d + 0.12, x, 0.018, z, ry, 3, false);
    pushBox('wood', w, 0.085, d, x, yT, z, ry, 1.8);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const lx = sx * (w / 2 - 0.13), lz = sz * (d / 2 - 0.12);
      pushBox('steelDark', 0.09, 0.72, 0.09, x + lx * cs + lz * sn, 0.38, z - lx * sn + lz * cs, ry, 2);
    }
    const ab = Math.abs(Math.sin(ry)) > 0.7 ? { w: d, d: w } : { w, d };
    addCol(x - ab.w / 2, x + ab.w / 2, z - ab.d / 2, z + ab.d / 2, 0, 0.84, 'office_desk', 'prop', false);
    pushBox('steelDark', 0.46, 0.34, d * 0.55, x + 0.28 * cs, 0.43, z - 0.28 * sn, ry, 2, false);
    pushBox('steelDark', 0.24, 0.06, 0.30, x - 0.08, 0.84, z + 0.12, ry, 2, false); // 显示器底座
    pushBox('officeTube', 0.04, 0.32, 0.48, x - 0.08, 1.02, z + 0.12, ry, 1, false);
  }
  officeDesk(6.75, 348.4, 2.1, 0.88, 0.03);
  officeDesk(6.35, 390.2, 2.0, 0.86, -0.06);
  officeDesk(4.55, 412.5, 1.7, 0.78, 0.10);
  // 地面散落档案盒/纸箱（无碰撞轻装饰，并入合批）
  for (const [x, z, s, ry] of [[7.6, 354.5, 0.38, 0.3], [4.5, 372.0, 0.32, -0.4], [7.1, 406.0, 0.40, 0.15], [4.6, 388.0, 0.34, 0.55]]) {
    pushBox('wood', s * 1.25, s * 0.72, s, x, s * 0.36 + 0.012, z, ry, 1.4, false);
    pushBox('safety', s * 0.78, 0.012, s * 0.28, x, s * 0.72 + 0.02, z, ry, 1, false);
  }
  // 破窗漏雨积水（位于 x>7.4 无顶棚区；保留旧版水坑材质与雨滴涟漪）
  addPuddle(8.8, 358.5, 2.2, 4.0, 0.05); addPuddle(8.7, 398.0, 2.3, 4.2, -0.08);
  // 微弱闪烁顶灯（6 盏，吊杆固定在 y=3.62 吊顶；灯管材质共用 M.officeTube 轻微闪烁）
  for (const [x, z, k] of [[5.8, 334.5, 'warm'], [4.7, 350.5, 'cool'], [5.8, 366.5, 'cool'], [4.7, 382.5, 'warm'], [5.8, 398.5, 'cool'], [4.7, 414.5, 'warm']]) {
    addLamp(x, 3.23, z, k, { mount: 'ceiling', ceilingY: 3.62, intensity: 3.0, dist: 14, halo: 1.45 });
    pushBox('officeTube', 0.10, 0.07, 1.42, x, 3.44, z, 0, 1, false);
  }
  // 狙击弹药补给点（办公长廊中段，一次性交互）
  solidBox('containerGrey', 1.4, 0.75, 0.9, 7.2, 0, 364.5, { tag: 'sniper_ammo_box', mapKind: 'prop' });
  pushBox('lampCool', 1.2, 0.06, 0.06, 7.2, 0.84, 364.0, 0, 1, false); addHalo(7.2, 1.15, 364.5, 'cool', 1.7);

  // 对岸狙击高台（镜像后位于画面右侧 x-62..-52、y3.2）：孤崖台地，与办公区真实海峡跨距约 45m（普通冲锋枪/霰弹衰减够不着）
  const SP = { x0: 52, x1: 62, z0: 328, z1: 412, topY: RIGHT_CLIFF.platform.topY };
  pushBox('rock', 11.0, 7.9, 84.5, 57, -0.75, 370, 0, 3.2); // 自海床升起的巨岩台地（顶 y=3.2）
  pushBox('rock', 10.6, 0.34, 83.8, 57, SP.topY - 0.17, 370, 0, 2.8);
  mapRects.push({ kind: 'ground', x0: RIGHT_CLIFF.platform.x0, x1: RIGHT_CLIFF.platform.x1, z0: RIGHT_CLIFF.platform.z0, z1: RIGHT_CLIFF.platform.z1 });
  // 临海断崖面碎岩（垂直节理，面向办公区长廊）
  for (let i = 0; i < 13; i++) {
    const z = 331.5 + i * 6.1; const h = 3.4 + (i % 3) * 0.65;
    pushBox('rock', 2.4 + (i % 2) * 0.5, h, 5.6, 51.4 + (i % 2 ? 0.25 : -0.15), 3.2 - h / 2, z, i % 2 ? 0.16 : -0.12, 2.6);
    pushBox('chalk', 1.3, 1.2 + (i % 2) * 0.4, 3.2, 50.7, 0.15, z + 1.2, 0.1, 2.6);
  }
  for (const [zc, len] of [[337, 5.2], [355, 5.0], [375, 5.2], [395, 5.0]]) { // 高台前沿矮掩体（子弹真实阻挡，敌我均可用）
    pushBox('wall', 0.5, 0.86, len, 52.6, SP.topY + 0.43, zc, 0, 2);
    pushBox('contact', 0.62, 0.03, len + 0.1, 52.6, SP.topY + 0.015, zc, 0, 3, false);
    addCol(52.35, 52.85, zc - len / 2, zc + len / 2, SP.topY, SP.topY + 0.86, 'sniper_parapet', 'wall', false);
  }
  // 高台照明灯杆：落地在高台台面（baseY=3.2），绝不悬空
  for (const [x, z] of [[55.2, 342], [55.6, 371], [55.2, 398]]) addLamp(x, 5.95, z, 'cool', { mount: 'post', baseY: SP.topY, intensity: 4.2, dist: 20, halo: 1.8 });
  // 高台后方白垩海崖背景
  for (const [x, z, h] of [[66, 348, 10.5], [67.5, 370, 12.5], [66, 393, 10.0]]) solidBox('chalk', 5.5, h, 16, x, SEA_Y, z, { ry: 0.06, tag: 'far_chalk_cliff', mapKind: 'ruin', base: false, noCol: true });

  }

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
  groundSlab(-48, 48, 452, 492, 'pierFloor', 0);
  const pierDiscGeo = regGeo('pier_semicircle', new THREE.CircleGeometry(48, 40, Math.PI, Math.PI)); pierDiscGeo.rotateX(-Math.PI / 2); pierDiscGeo.computeBoundingBox(); pierDiscGeo.computeBoundingSphere();
  const pierDisc = new THREE.Mesh(pierDiscGeo, M.pierFloor); pierDisc.position.set(0, 0.002, 492); pierDisc.frustumCulled = false; root.add(pierDisc);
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
    // BUILD 68.5：合并几何必须重算包围盒/包围球并关闭视锥裁剪，防止走出起点后整片地图被 Three.js 裁掉
    merged.computeBoundingBox(); merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, mat); m.name = `batch_${key}`; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false;
    m.frustumCulled = false;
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
  const rippleGeo = regGeo('ripple_ring', new THREE.RingGeometry(0.16, 0.195, 18)); rippleGeo.rotateX(-Math.PI / 2);
  const ripplePool = [];
  for (let i = 0; i < 10; i++) {
    const rm = reg('material', `act1:mat:ripple_${i}`, new THREE.MeshBasicMaterial({ color: 0x8fb2c2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(rippleGeo, rm); mesh.visible = false; mesh.renderOrder = 3; root.add(mesh);
    ripplePool.push({ mesh, t: 0, life: 0.72 });
  }
  const spawnRipple = (x, z) => {
    // BUILD 68.5：室内/顶棚下（含 TIDE·03 仓）彻底禁止生成白色圆圈涟漪
    if (isRoofedAt(x, z)) return;
    let best = null; for (const r of ripplePool) if (!r.mesh.visible || r.t <= 0) { best = r; break; } if (!best) best = ripplePool[0];
    best.mesh.position.set(x, 0.052, z); best.mesh.scale.setScalar(0.4); best.mesh.visible = true; best.t = best.life; best.mesh.material.opacity = 0.30;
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
  // 对岸狙击高台固定位（y=3.2 台地高度；高台与办公区海峡跨距约 45m）
  const SPY = RIGHT_CLIFF.platform.topY;
  const rightSnipers = [
    [{ type: 'sentinel', at: { x: -55.2, z: 346.0, y: SPY } }, { type: 'panzer', at: { x: -56.4, z: 362.0, y: SPY } }, { type: 'sentinel', at: { x: -54.6, z: 378.0, y: SPY } }, 'runner', 'runner'],
    [{ type: 'panzer', at: { x: -57.0, z: 347.0, y: SPY } }, { type: 'sentinel', at: { x: -55.0, z: 363.0, y: SPY } }, { type: 'sentinel', at: { x: -56.2, z: 383.0, y: SPY } }, { type: 'sentinel', at: { x: -54.8, z: 401.0, y: SPY } }, 'runner', 'spitter'],
    [{ type: 'sentinel', at: { x: -57.2, z: 350.0, y: SPY } }, { type: 'panzer', at: { x: -55.4, z: 366.0, y: SPY } }, { type: 'panzer', at: { x: -56.0, z: 388.0, y: SPY } }, { type: 'sentinel', at: { x: -54.8, z: 403.0, y: SPY } }, 'runner', 'runner', 'hazmat'],
  ];
  // BUILD 68.5：每个遭遇区声明真实可走范围 walkableBounds（供刷怪点校验与运行时越界守卫使用）
  const encounters = [
    { id: 'enc_checkpoint', title: '南部检查站', trigger: { x0: -12.5, x1: 12.5, z0: 26.0, z1: 29.2 },
      walkableBounds: { x0: -25.5, x1: 25.5, z0: 24.6, z1: 63.4 },
      // BUILD 68.7.4：刷怪点分散 —— 避开门口/触发线，左右侧翼 + 中后段三组区域拉开
      spawnZones: [{ x0: -21, x1: -7, z0: 37, z1: 59 }, { x0: 7, x1: 21, z0: 37, z1: 59 }, { x0: -11, x1: 11, z0: 50, z1: 61 }],
      waves: [W(['walker', 'walker', 'runner', 'walker', 'runner']), W(['walker', 'runner', 'hazmat', 'walker', 'spitter', 'runner'])], gateId: 'gate_rg_node_L', gateIds: ['gate_rg_node_L', 'gate_rg_node_R'], style: 'checkpoint-2w' },
    { id: 'enc_mod1', title: `${seg1.moduleId} · ${seg1.name}`, trigger: { x0: -26, x1: 26, z0: seg1.startZ + 2.0, z1: seg1.startZ + 4.2 },
      walkableBounds: { x0: -28.5, x1: 28.5, z0: seg1.startZ + 0.6, z1: seg1.endZ - 0.6 },
      // BUILD 68.7.4：左右侧翼 + 后场，入口内侧 14m 内不生成
      spawnZones: [{ x0: -25, x1: -6, z0: seg1.startZ + 14, z1: seg1.endZ - 5 }, { x0: 6, x1: 25, z0: seg1.startZ + 14, z1: seg1.endZ - 5 }, { x0: -14, x1: 14, z0: seg1.startZ + 43, z1: seg1.endZ - 4 }],
      waves: modWaveDefs[seg1.moduleId], gateId: 'gate_mod1', gateIds: ['gate_mod1'], style: `module-${seg1.moduleId}-2w` },
    { id: 'enc_mod2', title: `${seg2.moduleId} · ${seg2.name}`, trigger: { x0: -26, x1: 26, z0: seg2.startZ + 2.0, z1: seg2.startZ + 4.2 },
      walkableBounds: { x0: -28.5, x1: 28.5, z0: seg2.startZ + 0.6, z1: seg2.endZ - 0.6 },
      spawnZones: [{ x0: -25, x1: -6, z0: seg2.startZ + 14, z1: seg2.endZ - 5 }, { x0: 6, x1: 25, z0: seg2.startZ + 14, z1: seg2.endZ - 5 }, { x0: -14, x1: 14, z0: seg2.startZ + 43, z1: seg2.endZ - 4 }],
      waves: modWaveDefs[seg2.moduleId], gateId: 'gate_mod2', gateIds: ['gate_mod2', 'gate_tide_entry_L', 'gate_tide_entry_R'], style: `module-${seg2.moduleId}-2w` },
    { id: 'enc_tide03', title: 'TIDE·03 号仓', trigger: { x0: -7.5, x1: 7.5, z0: 240.2, z1: 243.4 },
      walkableBounds: { x0: -11.4, x1: 11.4, z0: 238.8, z1: 263.2 },
      spawnZones: [{ x0: -9.0, x1: -3.2, z0: 248.5, z1: 260.8 }, { x0: 3.2, x1: 9.0, z0: 248.5, z1: 260.8 }, { x0: -3.2, x1: 3.2, z0: 254.5, z1: 261.2 }],
      waves: [W(['hazmat', 'runner', 'spitter', 'sentinel', 'walker', 'hazmat']), W(['panzer', 'sentinel', 'hazmat', 'runner', 'spitter', 'hazmat'])], gateId: 'gate_tide', gateIds: ['gate_tide_exit', 'gate_tide'], style: 'warehouse-2w-inside', requiresChest: true },
    { id: 'enc_branch_left', branchSide: 'left', title: '蚀锈号 · 搁浅游轮', trigger: { x0: 0.8, x1: 34, z0: 322.0, z1: 325.4 },
      walkableBounds: { x0: 1.2, x1: 33.3, z0: 320.7, z1: 419.4 },
      // BUILD 68.7.4：码头步道分靠船侧/靠陆侧两条纵深走廊，入口后 15m 内不生成
      spawnZones: [{ x0: 7.0, x1: 10.4, z0: 341, z1: 414 }, { x0: 2.9, x1: 6.4, z0: 350, z1: 414 }],
      waves: [
        W([
          { type: 'sentinel', at: { x: 13.10, z: 348.9, y: 0.78 }, porthole: true, holdX: 0.65, holdZ: 1.3 },
          { type: 'spitter', at: { x: 13.10, z: 369.9, y: 0.78 }, porthole: true, holdX: 0.65, holdZ: 1.3 },
          { type: 'sentinel', at: { x: 15.25, z: 349.3, y: 3.25 }, porthole: true, upper: true, holdX: 0.55, holdZ: 1.3 },
          'runner', 'runner', 'walker', 'hazmat', 'runner',
        ]),
        W([
          { type: 'spitter', at: { x: 13.10, z: 390.9, y: 0.78 }, porthole: true, holdX: 0.65, holdZ: 1.3 },
          { type: 'spitter', at: { x: 13.10, z: 407.7, y: 0.78 }, porthole: true, holdX: 0.65, holdZ: 1.3 },
          { type: 'sentinel', at: { x: 15.25, z: 370.3, y: 3.25 }, porthole: true, upper: true, holdX: 0.55, holdZ: 1.3 },
          { type: 'sentinel', at: { x: 15.25, z: 387.1, y: 3.25 }, porthole: true, upper: true, holdX: 0.55, holdZ: 1.3 },
          { type: 'panzer', at: { x: 17.5, z: 408.0, y: 3.22 }, deck: true, holdX: 2.2, holdZ: 2.6 },
          'runner', 'hazmat', 'walker',
        ]),
        W([
          { type: 'spitter', at: { x: 13.10, z: 353.1, y: 0.78 }, porthole: true, holdX: 0.65, holdZ: 1.3 },
          { type: 'sentinel', at: { x: 15.25, z: 395.5, y: 3.25 }, porthole: true, upper: true, holdX: 0.55, holdZ: 1.3 },
          { type: 'panzer', at: { x: 18.0, z: 332.8, y: 3.22 }, deck: true, holdX: 2.2, holdZ: 2.6 },
          { type: 'sentinel', at: { x: 22.0, z: 334.2, y: 3.22 }, deck: true, holdX: 2.2, holdZ: 2.6 },
          { type: 'panzer', at: { x: 20.5, z: 412.2, y: 3.22 }, deck: true, holdX: 2.0, holdZ: 2.2 },
          'runner', 'hazmat', 'runner',
        ]),
      ], gateId: 'gate_branch_exit_left', gateIds: ['gate_branch_exit_left'], style: 'derelict-liner-portholes-deck-3w-24' },
    { id: 'enc_branch_right', branchSide: 'right', title: '废弃港务办公区', trigger: { x0: -10.6, x1: -0.8, z0: 322.0, z1: 325.4 },
      walkableBounds: { x0: -61.5, x1: -1.0, z0: 320.5, z1: 419.7 },
      walkableRects: [
        { x0: -10.4, x1: -1.05, z0: 320.5, z1: 338.0 },   // 办公区入口门厅
        { x0: -10.42, x1: -2.85, z0: 337.9, z1: 419.7 },  // 废弃港务办公区（单侧悬崖）
        { x0: -61.4, x1: -52.6, z0: 328.6, z1: 411.4 },   // 对岸狙击高台（y=3.2）
      ],
      // BUILD 68.7.4：办公长廊中后段（入口后 28m 起），避免堵在门厅对撞
      spawnZones: [{ x0: -9.5, x1: -3.4, z0: 354, z1: 414 }],
      waves: rightSnipers.map(w => W(w)), gateId: 'gate_branch_exit_right', gateIds: ['gate_branch_exit_right'], style: 'rift-cliff-sniper-3w-18' },
    { id: 'enc_gatekeeper', title: '汇合口 · 精英守门员 [占位]', trigger: { x0: -7.5, x1: 7.5, z0: 424.0, z1: 427.6 },
      walkableBounds: { x0: -31.4, x1: 31.4, z0: 420.6, z1: 451.4 },
      spawnZones: [{ x0: -26, x1: -8, z0: 437, z1: 448 }, { x0: 8, x1: 26, z0: 437, z1: 448 }, { x0: -9, x1: 9, z0: 441, z1: 449 }],
      waves: [W([{ type: 'elite_gatekeeper', at: { x: 0, z: 436.0 } }, 'walker', 'runner', 'hazmat', 'sentinel'])], gateId: 'gate_pier', gateIds: ['gate_pier'], style: 'gatekeeper-elite-1w' },
    { id: 'enc_boss', title: '码头中央 · 断闸骑将 · 维格纳 [占位]', trigger: { x0: -14, x1: 14, z0: 480.0, z1: 483.4 },
      walkableBounds: { x0: -47.2, x1: 47.2, z0: 452.8, z1: 539.0 },
      spawnZones: [{ x0: -32, x1: -12, z0: 494, z1: 514 }, { x0: 12, x1: 32, z0: 494, z1: 514 }, { x0: -14, x1: 14, z0: 508, z1: 528 }],
      waves: [W([{ type: 'vigna', at: { x: 0, z: 500.0 } }, 'walker', 'runner', 'sentinel', 'hazmat', 'spitter'])], gateId: 'gate_north', gateIds: ['gate_north'], style: 'boss-vigna-1w' },
  ];
  for (const enc of encounters) {
    enc.roster = enc.waves.flatMap(w => w.entries.map(en => en.type));
    enc.waveCount = enc.waves.length; enc.enemyTotal = enc.roster.length;
    enc.state = 'idle'; enc.remainingToSpawn = 0; enc.spawned = 0; enc.cleared = false; enc.waveIndex = -1; enc.waveList = []; enc.waveGap = 0; enc.aliveCount = 0;
  }
  const corridor1Meta = { x0: -4.65, x1: 4.65, z0: 0.3, z1: 23.7, length: 24, template: 'single-wall-seaside-shelter-v2', solidSide: 'W', openSeaSide: 'E' };
  const corridor2Meta = { x0: -4.65, x1: 4.65, z0: 274.3, z1: 319.7, length: 46, template: 'single-wall-seaside-shelter-v2', solidSide: 'W', openSeaSide: 'E' };
  const meta = {
    mode: 'act1', title: 'BUILD 68.7.4 · 第一幕 潮蚀防线', seed: layout.seed, layout,
    corridorTemplate: 'single-wall-seaside-shelter-v2',
    abyssRespawn: { x: 0, y: 0.05, z: 276.2, yaw: Math.PI },
    branchChoice: null, branchChosenAt: null, branchLengths: { left: 100, right: 100 },
    runGraph: { prototype: 'run_graph_v1', version: '68.7.4', graphId: 'act1_nodegraph_v1_687', selectedDoor: null, selectedNode: null, currentNode: null, visitedNodes: [], skippedNodes: [], activeModifiers: [], fogActive: false, fogApplyCount: 0, fogTickCalls: 0, fogDisposeCount: 0, nodeTitles: { mod1: `${seg1.moduleId} · ${seg1.name}`, mod2: `${seg2.moduleId} · ${seg2.name}` }, edgeLabels: { left: 'mod1', right: 'mod2' } },
    encounters, corridorResupplied: false, visitedVisits: {}, clearedEncounters: {},
    chest: { x: chestState.x, z: chestState.z, r: 1.9, opened: false, emberDrops: 4, grantedWeapon: 'vx47', rogueChoice: true,
      tempBuff: { id: 'tide_overcharge', name: '潮汐过载 [原型]', dmgMul: 1.18, duration: 45, label: '临时强化原型' } },
    safeZones: [corridor1Meta, corridor2Meta],
    corridor1: corridor1Meta, corridor: corridor2Meta, corridor2: corridor2Meta,
    stations: stations.map(s => ({ id: s.id, corridorId: s.corridorId, type: s.type, label: s.label, x: s.x, z: s.z, r: s.r })),
    sniperAmmo: { x: -7.2, z: 364.5, r: 2.1, claimed: false, weapon: 'ax338' },
    finish: { x0: -5.5, x1: 5.5, z0: PIER.finishZ - 1.8, z1: PIER.finishZ + 1.8 },
    corridorResupply: { hp: 'full', reserve: 'full' },
    ember: { hp: 8, heldRate: 0.30, otherRate: 0.12, skip: ['k50'], silent: true },
    pier: { x0: -48, x1: 48, z0: PIER.z0, z1: PIER.z1, apronDepth: 40, arcCz: PIER.cz, radius: 48, width: 96, depth: 88, finishZ: PIER.finishZ, northGateZ: PIER.northGateZ },
    lighthouse: { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, height: LIGHTHOUSE.height, scale: LIGHTHOUSE.scale, distanceFromFinish: LIGHTHOUSE.distanceFromFinish, fog: false, visibleAlongRoute: true, oldDistanceFromFinish: 127.6, factor: +(LIGHTHOUSE.distanceFromFinish / 127.6).toFixed(2) },
    roofedBoxes: roofedBoxes.map(r => ({ ...r })),
    groundLayers: { groundTop: 0, puddleY: 0.038, contactBaseTop: 0.04, ripplesY: 0.052, finishRingY: 0.046, pierDiscY: 0.002 },
    waveGapSeconds: 1.7, branchLockRule: '选一锁一：未选门红灯锁死 + 碰撞体阻挡',
  };

  // 扫描每个 encounter 的合法刷怪点（避开地面碰撞、安全区、出生点；高顶棚碰撞不参与）
  const isSafe = (x, z) => pointInRect(x, z, corridor1Meta, 0.5) || pointInRect(x, z, corridor2Meta, 0.5);
  const overlapsCollider = (x, z, r, baseY = 0) => {
    for (const c of colliders) {
      if (c.y1 <= 0.45 + baseY || c.y0 >= 1.15 + baseY) continue;
      if (c.type === 'circle') { if (Math.hypot(x - c.cx, z - c.cz) < r + c.r) return true; }
      else if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
    }
    return false;
  };
  // BUILD 68.5：walkableBounds 判定（boss 半圆甲板 / 废弃港务办公区多矩形特判）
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
    const addLP = (x, z, by = 0) => {
      const k = (+x).toFixed(2) + ',' + (+z).toFixed(2) + '@' + (+by).toFixed(1); if (seenLP.has(k)) return;
      if (!encounterWalkableContains(enc, x, z, 0.3)) return;
      if (overlapsCollider(x, z, 0.5, by)) return;
      seenLP.add(k); lp.push({ x: +(+x).toFixed(2), z: +(+z).toFixed(2), y: +(+by).toFixed(2) });
    };
    for (const p of enc.spawnPoints) addLP(p.x, p.z, 0);
    for (const w of enc.waves) for (const en of w.entries) if (en.at && Number.isFinite(en.at.x) && Number.isFinite(en.at.z)) addLP(en.at.x, en.at.z, en.at.y || 0);
    if (!lp.length) { const c = { x: +((enc.walkableBounds.x0 + enc.walkableBounds.x1) / 2).toFixed(2), z: +((enc.walkableBounds.z0 + enc.walkableBounds.z1) / 2).toFixed(2) }; lp.push(c); }
    enc.legalPoints = lp;
    // BUILD 68.7.4：刷怪分散审计 —— 最近点离触发线门口的距离、X/Z 跨度、左右/中央分布
    {
      const cx = (enc.trigger.x0 + enc.trigger.x1) / 2, ez = enc.trigger.z1;
      let minD = Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, left = 0, right = 0, center = 0;
      for (const p of enc.spawnPoints) {
        const d = Math.hypot(p.x - cx, p.z - ez); if (d < minD) minD = d;
        if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
        if (p.x < cx - 1.5) left++; else if (p.x > cx + 1.5) right++; else center++;
      }
      enc.spawnAudit.minTriggerDist = Number.isFinite(minD) ? +minD.toFixed(2) : null;
      enc.spawnAudit.spawnSpan = Number.isFinite(minX) ? { minX: +minX.toFixed(2), maxX: +maxX.toFixed(2), minZ: +minZ.toFixed(2), maxZ: +maxZ.toFixed(2), spanX: +(maxX - minX).toFixed(2), spanZ: +(maxZ - minZ).toFixed(2) } : null;
      enc.spawnAudit.distribution = { left, center, right };
      enc.spawnAudit.spawnPointCount = enc.spawnPoints.length;
      enc.spawnAudit.legalPointCount = enc.legalPoints.length;
    }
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
    if (meta.runGraph) { meta.runGraph.selectedDoor = null; meta.runGraph.selectedNode = null; meta.runGraph.currentNode = null; meta.runGraph.visitedNodes = []; meta.runGraph.skippedNodes = []; meta.runGraph.activeModifiers = []; meta.runGraph.fogActive = false; meta.runGraph.fogApplyCount = 0; meta.runGraph.fogTickCalls = 0; meta.runGraph.fogDisposeCount = 0; }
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
      if (z < 420) return (meta.branchChoice === 'right' || (!meta.branchChoice && x < 0)) ? { id: 'branch_right', name: '废弃港务办公区' } : { id: 'branch_left', name: '蚀锈号 · 搁浅游轮' };
      if (z < 452) return { id: 'merge', name: '汇合口 · 精英守门员' };
      return { id: 'pier', name: '北部外闸门码头' };
    },
    isCorridor(x, z) { return pointInRect(x, z, corridor1Meta, 0) || pointInRect(x, z, corridor2Meta, 0); },
    // BUILD 68.6：全球陆地蒙版 —— 玩家离开任何合法陆地/码头/平台即落入海面（黑屏回 2 号走廊入口并保留当前血量）
    // 覆盖：1/2 号走廊、检查站、mod1/mod2、TIDE、左右分支、汇合口、码头半圆广场与对岸高台；不再允许踩海面行走
    isOnLand(x, z) {
      const rects = [
        [-5.2, 5.2, 0, 24], [-26, 26, 24, 64], [-29, 29, 64, 224], [-22, 22, 224, 274], [-5.2, 5.2, 274, 320],
        [0.8, 34, 320, 420], [-10.6, -0.8, 320, 420], [RIGHT_CLIFF.platform.x0, RIGHT_CLIFF.platform.x1, RIGHT_CLIFF.platform.z0, RIGHT_CLIFF.platform.z1],
        [-32, 32, 420, 452], [-48, 48, 452, 492],
      ];
      for (let i = 0; i < rects.length; i++) { const r = rects[i]; if (x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) return true; }
      if (z >= 492 && Math.hypot(x, z - 492) <= 47.8) return true; // 半圆码头广场（护栏内侧）
      return false;
    },
    isAbyssAt(x, z) { return !this.isOnLand(x, z); },
    abyssRespawn: { x: 0, y: 0.05, z: 276.2, yaw: Math.PI },
    isSafeZone(x, z) { return isSafe(x, z); },
    isRoofedAt, isSheltered(x, z) { return isRoofedAt(x, z); },
    isPuddle, puddleAt(x, z) { return isPuddle(x, z); },
    wetFieldAt(x, z) { return isPuddle(x, z) ? 0.9 : (isRoofedAt(x, z) ? 0.35 : 0.64); },
    waterBulletImpact(x, z) { if (!isPuddle(x, z) || isRoofedAt(x, z)) return false; const ok = spawnRipple(x, z); return ok !== false; },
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
    seaUniforms, seaMesh: sea, seaStyle: 'gerstner687', seaGeoInfo: { NX: SEA_NX, NZ: SEA_NZ, vertices: (SEA_NX + 1) * (SEA_NZ + 1), triangles: SEA_NX * SEA_NZ * 2, waveCount: 6, foam: true, shoreBand: true, ampScale: SEA_WAVE_AMP_SCALE, effectiveAmpSum: SEA_EFFECTIVE_AMP_SUM, seaY: SEA_Y, maxCrestY: +(SEA_Y + SEA_EFFECTIVE_AMP_SUM).toFixed(3) },
    get branchChoice() { return meta.branchChoice; },
    getNearbyStation(x, z) {
      let best = null, bd = 1e9;
      for (const s of stations) { const dd = Math.hypot(x - s.x, z - s.z); if (dd < s.r && dd < bd) { bd = dd; best = s; } }
      return best;
    },
    getStationById(id) { return stations.find(s => s.id === id) || null; },
    // BUILD 68.5：遭遇区合法范围判定 + 最近合法可走点（供刷怪落点校验与每秒越界保险）
    isEncounterPointLegal(enc, x, z, pad = 0) { return encounterWalkableContains(enc, x, z, pad || 0); },
    nearestEncounterLegalPoint(enc, x, z, baseY = 0) {
      if (!enc) return null;
      const list0 = (enc.legalPoints && enc.legalPoints.length) ? enc.legalPoints : (enc.spawnPoints || []);
      // 优先同高度层（对岸高台 y=3.2 与办公区 y=0 分开，避免把办公区敌人拉上高台）
      const same = list0.filter(p => Math.abs((p.y || 0) - baseY) < 0.6);
      const list = same.length ? same : list0;
      let best = null, bd = Infinity;
      for (const p of list) { const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; best = p; } }
      return best ? { x: best.x, z: best.z, y: best.y || 0 } : null;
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
      // BUILD 68.6：真 Gerstner 顶点波浪海面（时间/相机/动态雾密度同步；浓雾异常词条会直接改 scene.fog.density）
      if (M.sea && M.sea.userData && M.sea.userData.seaUniforms) {
        const su = M.sea.userData.seaUniforms;
        su.uTime.value = clock || 0; su.uCam.value.set(px, 1.65, pz);
        if (scene.fog) { su.uFogDensity.value = scene.fog.density; if (scene.fog.color && su.uFogColor) su.uFogColor.value.copy(scene.fog.color); }
      }
      // 港务办公区顶灯管轻微闪烁（共享材质，一次赋值零额外开销）
      if (M.officeTube) { const ft = (clock || 0); M.officeTube.emissiveIntensity = 1.22 + 0.28 * Math.sin(ft * 7.3) * Math.sin(ft * 1.9 + 0.7) + (Math.sin(ft * 23.0) > 0.94 ? -0.5 : 0); }
      // 灯塔细光带缓慢扫射 + 灯芯呼吸
      if (lighthouse) { const bp = lighthouse.children.find(c => c.userData && c.userData.spin); if (bp) bp.rotation.y = (clock || 0) * 0.09; }
      // 水洼涟漪：雨滴落水 + 子弹水花
      rippleTimer -= dt; if (rippleTimer <= 0) { rippleTimer = 0.24; if (puddleZones.length) { const p = puddleZones[(Math.random() * puddleZones.length) | 0]; const rx = px + (Math.random() - 0.5) * 46, rz = pz + (Math.random() - 0.5) * 46; if (isPuddle(rx, rz)) spawnRipple(rx, rz); else if (isPuddle(p.x, p.z)) spawnRipple(p.x + (Math.random() - 0.4) * p.hw, p.z + (Math.random() - 0.4) * p.hd); } }
      for (const r of ripplePool) { if (!r.mesh.visible) continue; r.t -= dt; if (r.t <= 0) { r.mesh.visible = false; continue; } const k = 1 - r.t / r.life; r.mesh.scale.setScalar(0.4 + k * 1.55); r.mesh.material.opacity = 0.30 * (1 - k) * (1 - k); }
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
        pier: meta.pier, lighthouse: meta.lighthouse, abyss: { edgeX: RIGHT_CLIFF.edgeX, respawn: meta.abyssRespawn, platform: RIGHT_CLIFF.platform, globalLandMask: true, landCheckSample: { leftSea: this.isAbyssAt(40, 370), rightSea: this.isAbyssAt(-20, 370), platformLand: !this.isAbyssAt(-57, 370), pierCornerSea: this.isAbyssAt(47, 539), pierDiscLand: !this.isAbyssAt(0, 536), quayLand: !this.isAbyssAt(8, 370) } }, rain: this._rainDebug,
        sea: { style: 'gerstner687', shader: M.sea ? M.sea.name : null, mesh: sea.name, waveCount: 6, waves: [ { L: 38, A: 0.38, dir: [0.86, 0.51] }, { L: 24, A: 0.28, dir: [-0.58, 0.81] }, { L: 15.5, A: 0.20, dir: [0.62, -0.78] }, { L: 9.5, A: 0.14, dir: [-0.93, 0.36] }, { L: 5.8, A: 0.09, dir: [0.24, 0.97] }, { L: 3.6, A: 0.055, dir: [0.96, -0.28] } ], ampSum: SEA_WAVE_BASE_AMP_SUM, baseAmpSum: SEA_WAVE_BASE_AMP_SUM, waveAmpScale: SEA_WAVE_AMP_SCALE, ampScale686: 1.0, ampGainVs686: SEA_WAVE_AMP_SCALE, effectiveAmpSum: SEA_EFFECTIVE_AMP_SUM, seaY: SEA_Y, maxCrestY: +(SEA_Y + SEA_EFFECTIVE_AMP_SUM).toFixed(3), landClearance: +(-(SEA_Y + SEA_EFFECTIVE_AMP_SUM)).toFixed(3), landSafe: (SEA_Y + SEA_EFFECTIVE_AMP_SUM) < 0, foam: true, shoreBand: true, shoreCoastlines: 10, crestFoamThreshold: 0.68, vertexWaves: true, geometry: { NX: SEA_NX, NZ: SEA_NZ, vertices: (SEA_NX + 1) * (SEA_NZ + 1), triangles: SEA_NX * SEA_NZ * 2, nonUniformGrid: true, nearSpacing: opts.isMobile ? '~2.5-4.5m' : '~1.5-2.8m', farStride: true }, uniformDriven: ['uTime', 'uCam', 'uWaveAmp', 'uFogDensity'], fogDensityNow: +seaUniforms.uFogDensity.value.toFixed(6) },
        corridor1: meta.corridor1, corridor: meta.corridor, corridor2: meta.corridor2, corridorTemplate: meta.corridorTemplate,
        lighting: { toneMappingExposure: +renderer.toneMappingExposure.toFixed(2), hemi: +hemi.intensity.toFixed(2), hemiSky: '#' + hemi.color.getHexString(), hemiGround: '#' + hemi.groundColor.getHexString(), ambient: +ambient.intensity.toFixed(2), ambientColor: '#' + ambient.color.getHexString(), sun: sun.intensity, fill: fill.intensity, rim: rim.intensity, environmentIntensity: +(scene.environmentIntensity || 0).toFixed(2), pointLightCount: lightPool.length, materialEnvMul: 1.35, contactEnv: M.contact.envMapIntensity, puddleEnv: M.puddle.envMapIntensity, puddleLegacy679: !!(M.puddle && M.puddle.name === 'act1:puddle'), seaSmooth685: false, seaGerstner687: !!(M.sea && M.sea.name === 'act1:sea_gerstner687'), seaGerstner686: false, seaWaveAmpScale: SEA_WAVE_AMP_SCALE, seaMaxCrestY: +(SEA_Y + SEA_EFFECTIVE_AMP_SUM).toFixed(3), seaLandSafe: (SEA_Y + SEA_EFFECTIVE_AMP_SUM) < 0, seaShaderType: M.sea ? M.sea.type : null, seaUsesTexture: !!(M.sea && M.sea.map), seaLayers: 6, seaWaveCount: 6, seaFoam: !!(M.sea && M.sea.userData && M.sea.userData.seaFoam), seaShoreBand: !!(M.sea && M.sea.userData && M.sea.userData.seaShoreBand), seaVertexWaves: true, seaCollisionGlobal: true, seaGeo: { NX: SEA_NX, NZ: SEA_NZ, vertices: (SEA_NX + 1) * (SEA_NZ + 1), triangles: SEA_NX * SEA_NZ * 2 } },
        spawnAuditAll: { allZonesInside: encounters.every(e => e.spawnAudit.allZonesInside), allFixedInside: encounters.every(e => e.spawnAudit.allFixedInside), violations: encounters.filter(e => !e.spawnAudit.allZonesInside || !e.spawnAudit.allFixedInside).map(e => ({ id: e.id, zone: e.spawnAudit.zoneViolations, fixed: e.spawnAudit.fixedViolations })) },
        stations: stations.map(s => ({ id: s.id, corridorId: s.corridorId, type: s.type, x: s.x, z: s.z, used: s.used })),
        stationCount: stations.length, lampDefCount: lampDefs.length, lightPoolCount: lightPool.length,
        lampSupports: { post: lampDefs.filter(l => l.mount === 'post').length, ceiling: lampDefs.filter(l => l.mount === 'ceiling').length, wall: lampDefs.filter(l => l.mount === 'wall').length, unsupported: lampDefs.filter(l => !l.grounded).length },
        staticBatchFrustumCulledFalse: root.children.filter(o => o.isMesh && o.name && o.name.startsWith('batch_') && o.frustumCulled === false).length,
        staticBatchCount: root.children.filter(o => o.isMesh && o.name && o.name.startsWith('batch_')).length,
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
