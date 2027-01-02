// ============================================================
//  锈潮 RUSTTIDE · 封锁区 双重灾变 ASH-04 (v3)
//  · 主角自由跑动（WASD / 摇杆）+ 写实街区探索
//  · 初始仅 K-50，肉鸽升级逐级解锁武器 / 技能 / 浮游炮，可单独升级
//  · 完整暂停设置：键位重绑、触控按钮增减 / 大小 / 拖拽、灵敏度、陀螺仪
//  · 修复：手机无法移动 / 第二把枪射速异常 / 鼠标到屏幕边缘镜头跳边
// ============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, WORLD, DISTRICTS } from 'app/world';
import { WeaponView, WEAPONS, WEAPON_ORDER, weaponStats, weaponLevelDesc, LOADOUT_WEIGHT_LIMIT, FIXED_SIDEARM_ID, weaponWeight, loadoutWeight } from 'app/weapons';
import { PlayerModel } from 'app/player';
import { EnemySystem, ENEMY_TYPES, raycastWorld, raycastWorldHit, raySphere, colliderOverlapCircle } from 'app/enemies';
import { GameAudio } from 'app/audio';
import { ACTIONS, TOUCH_ACT, TOUCH_HUD, DEFAULT_SETTINGS, DEFAULT_KEYS, ADS_WEAPONS, loadSettings, saveSettings, keyLabel, keyShort, bindAction, actionHasCode, adsModeFor, defaultTouchBtns, exportSettingsCode, exportSettingsJson, importSettingsText, getSettingsLoadInfo } from 'app/settings';
import { WorldLifecycle } from './act1/world_lifecycle.js?v=68.7.4';
import { buildAct1World } from './act1/act1_world.js?v=68.7.6';
import { applyEmberSeed } from './act1/ember_seed.js?v=68.7.4';
import { pointInRect } from './act1/map_gen.js?v=68.7.4';
import { createRunGraphRuntime, RUN_GRAPH_VERSION, RUN_MODIFIER_DEFS } from './act1/run_graph.js?v=68.7.4';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const normAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const normDeg = (d) => { while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
const fmt = (n) => n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);

const params = new URLSearchParams(location.search);
const IS_TOUCH = params.get('touch') === '1' || (window.matchMedia && matchMedia('(pointer:coarse)').matches) || (navigator.maxTouchPoints > 0 && 'ontouchstart' in window);
if (IS_TOUCH) document.body.classList.add('touch');
// BUILD 67：加载失败重试/降级标记（上一次启动失败 → 本次自动低画质+跳过高负载预热，保证一定能进游戏）
let BOOT_RETRY = params.get('retry') === '1';
try { if (sessionStorage.getItem('rt_boot_retry') === '1') BOOT_RETRY = true; } catch (e) { }
// BUILD 67：settings 在下方 loadSettings() 后才初始化，重试降级在 settings 创建后应用（避免 TDZ）

// ============================================================
//  技能 / 里程碑 / 强化卡数据
// ============================================================
const SKILL_DEFS = {
  dash: { n: '战术冲刺', ic: '»', unlockLv: 6, cds: [8, 6.8, 5.8, 4.8, 3.8], desc: (lv) => `向移动方向瞬闪 0.2 秒并无敌 · 冷却 ${[8, 6.8, 5.8, 4.8, 3.8][lv - 1]}s` },
  pulse: { n: '脉冲震爆', ic: '◎', unlockLv: 3, cds: [12, 10.5, 9, 7.5, 6], radius: [7, 8, 9, 10, 11.5], dmg: [70, 95, 125, 160, 200], stun: [1.0, 1.3, 1.6, 2.0, 2.4],
    desc: (lv) => `释放冲击波：半径 ${[7, 8, 9, 10, 11.5][lv - 1]}m · 伤害 ${[70, 95, 125, 160, 200][lv - 1]} · 硬直 ${[1.0, 1.3, 1.6, 2.0, 2.4][lv - 1]}s · 冷却 ${[12, 10.5, 9, 7.5, 6][lv - 1]}s` },
  focus: { n: '凝神时缓', ic: '◈', unlockLv: 8, cds: [22, 19, 16, 13, 10], dur: [4, 5, 6, 7, 8], slow: [0.35, 0.30, 0.25, 0.20, 0.16],
    desc: (lv) => `世界减速至 ${Math.round([0.35, 0.30, 0.25, 0.20, 0.16][lv - 1] * 100)}% · 持续 ${[4, 5, 6, 7, 8][lv - 1]}s · 冷却 ${[22, 19, 16, 13, 10][lv - 1]}s` },
  overload: { n: '过载', ic: '⚡', unlockLv: 10, cds: [26, 23, 20, 17, 14], dur: [5, 6, 7, 8, 9],
    desc: (lv) => `${[5, 6, 7, 8, 9][lv - 1]}s 内不消耗弹药且射速 ×1.5 · 冷却 ${[26, 23, 20, 17, 14][lv - 1]}s` },
};
const SKILL_KEYS = ['dash', 'pulse', 'focus', 'overload'];
const DRONE_DMG = [12, 16, 21, 27, 35];
const DRONE_INT = [0.62, 0.56, 0.50, 0.45, 0.40];
const droneCount = (lv) => lv >= 5 ? 3 : lv >= 3 ? 2 : 1;

const MILESTONES = {
  2: [{ type: 'weapon', key: 'mp9' }],
  3: [{ type: 'skill', key: 'pulse' }],
  4: [{ type: 'weapon', key: 'm890' }],
  5: [{ type: 'drone' }],
  6: [{ type: 'skill', key: 'dash' }],
  7: [{ type: 'weapon', key: 'vx47' }],
  8: [{ type: 'skill', key: 'focus' }],
  9: [{ type: 'weapon', key: 'ax338' }],
  10: [{ type: 'skill', key: 'overload' }],
  11: [{ type: 'weapon', key: 'aa12' }],
};

const PERKS = [
  { key: 'dmg', n: '火力校准', ic: '✦', kind: '通用', d: '所有武器伤害 +12%' },
  { key: 'crit', n: '精准射击', ic: '◎', kind: '通用', d: '暴击率 +10%，爆头倍率 +0.15' },
  { key: 'maxHp', n: '强化体能', ic: '✚', kind: '通用', d: '最大生命 +20，并立即回复 20 点' },
  { key: 'armor', n: '复合护甲', ic: '⛨', kind: '通用', d: '受到的所有伤害 -9%（最高叠加 60%）' },
  { key: 'speed', n: '轻量步伐', ic: '➤', kind: '通用', d: '移动速度 +7%' },
  { key: 'reload', n: '快速换弹', ic: '⟳', kind: '通用', d: '换弹时间 -12%' },
  { key: 'cd', n: '超频冷却', ic: '⏱', kind: '通用', d: '所有技能冷却 -12%' },
  { key: 'mag', n: '弹匣扩容', ic: '▤', kind: '通用', d: '所有武器弹匣容量 +15%' },
  { key: 'skillDmg', n: '技能增幅', ic: '⚡', kind: '通用', d: '技能伤害与作用半径 +15%' },
  { key: 'lifesteal', n: '嗜血回路', ic: '♥', kind: '通用', d: '每次击杀回复 3 点生命' },
  { key: 'drone', n: '浮游炮协议', ic: '✧', kind: '通用', d: '浮游炮伤害 +20%', req: () => combat.drone.unlocked },
];

// ============================================================
//  设置
// ============================================================
const IS_MOBILE_INIT = IS_TOUCH && window.innerWidth < 1200;
const settings = loadSettings();
if (params.get('quality')) settings.quality = params.get('quality');
if (BOOT_RETRY && !params.get('quality')) settings.quality = 'low';
if (!localStorage.getItem('blacksite_v3_settings_seeded')) {
  if (IS_MOBILE_INIT) settings.quality = 'medium';
  try { localStorage.setItem('blacksite_v3_settings_seeded', '1'); } catch (e) { }
}

// ============================================================
//  渲染器 / 场景
// ============================================================
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24; // BUILD 68.5：全局提亮（不增光源 / 不改点光源池数量）
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.06, 1300);
camera.rotation.order = 'YXZ';
scene.add(camera);

const weapons = new WeaponView(renderer);
const playerModel = new PlayerModel();
const audio = new GameAudio();
let world = null, enemies = null;
const worldLifecycle = new WorldLifecycle(scene, renderer);
const INITIAL_WORLD_MODE = params.get('mode') === 'legacy' ? 'legacy' : 'act1';
let worldMode = INITIAL_WORLD_MODE;
let act1Runtime = null;
// BUILD 68.5 · 局内肉鸽词条池（8–10 种可叠加；仅本局有效，重开清空，不触碰 BUILD 67.9 存档）
const ROGUE_POOL = [
  { id: 'splash', n: '爆裂弹', ic: '✹', max: 3, d: '子弹命中产生 2.6m 小范围溅射（35% 伤害/层）' },
  { id: 'chain', n: '连锁电弧', ic: 'ϟ', max: 3, d: '命中时电弧跳跃至附近 2 名敌人（45% 伤害/层）' },
  { id: 'head_ammo', n: '爆头回匣', ic: '◎', max: 3, d: '爆头击杀回复 2 发弹匣（每层 +2）' },
  { id: 'kill_heal', n: '余烬汲取', ic: '✚', max: 3, d: '每次击杀回复 3 点生命（每层 +3）' },
  { id: 'reload_rush', n: '换弹过载', ic: '⟳', max: 3, d: '换弹完成后 3.5 秒内射速 +35%（每层 +35%）' },
  { id: 'speed_dash', n: '轻装疾行', ic: '➤', max: 3, d: '移动速度 +8%，战术冲刺冷却 -15%（每层叠加）' },
  { id: 'last_stand', n: '背水一战', ic: '♥', max: 3, d: '生命低于 35% 时伤害 +30%（每层叠加）' },
  { id: 'drone_boost', n: '无人机超频', ic: '✧', max: 3, d: '无人机火力 +100% 并自动拾取 6m 内余烬火种（每层叠加）' },
  { id: 'pierce', n: '穿甲弹芯', ic: '➶', max: 3, d: '子弹可额外穿透 1 名敌人（65% 伤害/层）' },
  { id: 'mag_plus', n: '扩容弹匣', ic: '▤', max: 3, d: '弹匣容量 +18%，换弹速度 +8%（每层叠加）' },
];

// ---- 后期处理 ----
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, grain: { value: 1 }, vig: { value: 0.46 }, warm: { value: 1 }, cine: { value: 0 }, res: { value: new THREE.Vector2(1280, 720) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, grain, vig, warm, cine; uniform vec2 res; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 ca = c * r2 * (0.007 + 0.003 * cine);
      // 镜头色散（电影档只在画面边缘略明显）
      vec3 col; col.r = texture2D(tDiffuse, vUv + ca).r; col.g = texture2D(tDiffuse, vUv).g; col.b = texture2D(tDiffuse, vUv - ca).b;
      // 自适应锐化：四邻域反遮罩，保持砖缝/金属磨损/雨面细节锐利
      vec2 px = (1.35 + 0.18 * cine) / res;
      vec3 nb = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb
              + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
      col += (col - nb * 0.25) * (0.44 + 0.02 * cine);
      // 电影档：高光横向变形宽银幕拉丝 + 轻微光晕（anamorphic streak + halation）
      if (cine > 0.02) {
        vec3 streak = vec3(0.0); float wsum = 0.0;
        for (int i = 1; i <= 9; i++) {
          float fi = float(i); float off = fi * 3.2 / res.x;
          float w = exp(-fi * 0.42);
          vec3 a = texture2D(tDiffuse, vUv + vec2(off, 0.0)).rgb;
          vec3 b = texture2D(tDiffuse, vUv - vec2(off, 0.0)).rgb;
          vec3 ha = max(a - vec3(0.68), vec3(0.0)) + max(b - vec3(0.68), vec3(0.0));
          streak += ha * w; wsum += w;
        }
        streak /= max(wsum, 0.001);
        col += streak * vec3(0.34, 0.62, 1.0) * (0.085 * cine);
        vec2 sp = 2.0 / res;
        vec3 halo = texture2D(tDiffuse, vUv + vec2(sp.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(sp.x, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, sp.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, sp.y)).rgb;
        halo *= 0.25;
        col += max(halo - vec3(0.72), vec3(0.0)) * vec3(1.0, 0.66, 0.42) * (0.025 * cine);
      }
      // 电影感 S 曲线（保护高光不死白、暗部不糊死）
      vec3 cc = clamp(col, 0.0, 1.0);
      col = mix(col, cc * cc * (3.0 - 2.0 * cc), 0.42 + 0.045 * cine);
      col = mix(col, col * 1.06 + 0.012, 0.5);
      // BUILD 63 冷暖光色：大环境统一冷钢蓝灰；高光只保留极轻的暖色分离（暖琥珀局部灯由场景真实光源/小光晕负责），消除全屏过饱和橙调
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      float splitHi = warm * (0.46 + 0.07 * cine), splitLo = warm * (0.84 + 0.16 * cine);
      col = mix(col, col * vec3(1.055, 1.005, 0.925), smoothstep(0.46, 0.98, l) * splitHi);
      col = mix(col, col * vec3(0.905, 0.985, 1.085), (1.0 - smoothstep(0.03, 0.44, l)) * splitLo);
      float l2 = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l2), col, 0.91 + 0.02 * cine);
      col = mix(col, col * vec3(0.975, 1.0, 1.045), 0.36);
      col = (col - 0.5) * (1.22 + 0.04 * cine) + 0.5;
      // 暗角 + 边角冷色压暗 + 电影档轻微上下遮幅暗角
      float v = smoothstep(0.30, 0.95, length(c) * (1.35 + 0.12 * cine));
      col *= 1.0 - v * (vig + 0.05 * cine);
      col = mix(col, col * vec3(0.91, 0.95, 1.03), v * 0.55);
      // 胶片颗粒（暗部略重）
      float n = hash(vUv * vec2(1920.0, 1080.0) + fract(time * 7.13) * 311.0) - 0.5;
      col += n * ((0.045 + 0.03 * (1.0 - l2)) * grain + 0.012 * cine);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};
// 自研屏幕空间环境光遮蔽（SSAO）：给墙角、掩体根部、敌人脚下补上接触阴影，消除“贴纸感”
// 自研合成级后期：SSAO 接触阴影 + SSR 湿地面光追反射（单次全屏 Pass 同时读场景色与深度，避免深度反馈环）
const SSAOShader = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, res: { value: new THREE.Vector2(1280, 720) },
    cameraNear: { value: 0.06 }, cameraFar: { value: 1300 },
    projInv: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() },
    view: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() },
    radius: { value: 0.95 }, intensity: { value: 0.96 },
    ssrStrength: { value: 0.82 }, ssrSteps: { value: 18 },
    tSSRMask: { value: null }, ssrMaskHalf: { value: 160.0 }, tWetField: { value: null }, wetHalf: { value: 104.0 }, time: { value: 0 }, cine: { value: 0 },
    uRipA: { value: null }, uRipB: { value: null }, uLampPos: { value: null }, // BUILD 51：逐滴涟漪事件 + 路灯水面倒影
    tWave: { value: null }, uWaveRect: { value: new THREE.Vector4(-42, 48, 84, 0) }, uWaveGain: { value: 1.05 }, uWaveTexel: { value: 1 / 256 }, uWaveDecode: { value: 1.0 }, uWaveBias: { value: 0.0 }, // BUILD 61/63：2D 波场高度场（R 高度；移动端可能 RGBA8 缩放编码）
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform sampler2D tSSRMask; uniform sampler2D tWetField; uniform vec2 res;
    uniform float cameraNear, cameraFar, radius, intensity, ssrStrength, ssrSteps, ssrMaskHalf, wetHalf, time, cine;
    uniform mat4 projInv, proj, view, camWorld; uniform vec3 camPos;
    uniform vec4 uRipA[28]; uniform vec4 uRipB[28]; uniform vec4 uLampPos[8];
    uniform sampler2D tWave; uniform vec4 uWaveRect; uniform float uWaveGain; uniform float uWaveTexel; uniform float uWaveDecode; uniform float uWaveBias;
    varying vec2 vUv;
    float readD(vec2 uv){ return texture2D(tDepth, uv).x; }
    vec3 viewPos(vec2 uv, float d){ vec4 p = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    float hash21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      float a=hash21(i), b=hash21(i+vec2(1.0,0.0)), c=hash21(i+vec2(0.0,1.0)), d=hash21(i+vec2(1.0,1.0));
      return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
    vec3 sampleSoft(vec2 uv, vec2 along){
      vec3 c0 = texture2D(tDiffuse, clamp(uv, vec2(0.002), vec2(0.998))).rgb;
      vec3 c1 = texture2D(tDiffuse, clamp(uv + along * 0.016, vec2(0.002), vec2(0.998))).rgb;
      vec3 c2 = texture2D(tDiffuse, clamp(uv + vec2(along.y, -along.x) * 0.012, vec2(0.002), vec2(0.998))).rgb;
      vec3 base = c0 * 0.56 + c1 * 0.24 + c2 * 0.20;
      if (cine > 0.02) {
        vec3 c3 = texture2D(tDiffuse, clamp(uv - along * 0.020, vec2(0.002), vec2(0.998))).rgb;
        vec3 c4 = texture2D(tDiffuse, clamp(uv + vec2(along.y, -along.x) * 0.026, vec2(0.002), vec2(0.998))).rgb;
        base = base * 0.72 + (c3 + c4) * 0.14;
      }
      return base;
    }
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float d = readD(vUv);
      if (d >= 0.9995) { gl_FragColor = vec4(col, 1.0); return; }
      vec3 vp = viewPos(vUv, d);
      float distCam = -vp.z;
      vec3 n = normalize(cross(dFdx(vp), dFdy(vp)));
      if (dot(n, vp) > 0.0) n = -n;

      // ---- 1) SSAO：墙脚/掩体/敌人脚下接触阴影 ----
      float fade = smoothstep(58.0, 20.0, distCam) * smoothstep(0.22, 0.8, distCam);
      if (fade > 0.001) {
        float ang = hash21(vUv * res) * 6.2831853;
        float radUv = clamp(radius * proj[1][1] * 0.5 / max(0.35, distCam), 0.004, 0.085);
        float occ = 0.0;
        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float t = (fi + 0.5) / 12.0;
          float a = ang + fi * 2.399963;
          vec2 suv = vUv + vec2(cos(a), sin(a)) * sqrt(t) * radUv;
          float sd = readD(suv);
          if (sd >= 0.9995) continue;
          vec3 sp = viewPos(suv, sd);
          vec3 diff = sp - vp;
          float dl = length(diff);
          if (dl > 0.02 && dl < radius * 2.4) {
            float nd = max(dot(diff / dl, n), 0.0);
            float range = smoothstep(radius * 2.4, radius * 0.25, dl);
            occ += nd * range;
          }
        }
        float ao = clamp(1.0 - (occ / 12.0) * intensity * 2.3, 0.0, 1.0);
        ao = mix(1.0, ao, fade);
        col *= mix(vec3(0.60, 0.69, 0.82), vec3(1.0), ao);
      }

      // ---- 2) SSR：湿路面/积水上的屏幕空间光追反射 ----
      if (ssrStrength > 0.01 && distCam < 40.0 && distCam > 0.15) {
        vec3 wp = (camWorld * vec4(vp, 1.0)).xyz;
        vec3 wn = normalize(mat3(camWorld) * n);
        float ground = smoothstep(0.62, 0.90, wn.y) * smoothstep(0.58, 0.12, wp.y);
        if (ground > 0.012) {
          // BUILD 63：积水/薄水膜反射完全由各向同性 FBM 干湿场驱动（与湿地面材质同一张 uWetField，软边岸线）
          // 多边形遮罩 tSSRMask 只保留金属井盖；不再用硬多边形做积水反射（那是“斜条纹创可贴”的根源）
          vec2 muv = (wp.xz + ssrMaskHalf) / (ssrMaskHalf * 2.0);
          float mask = 0.0;
          if (muv.x >= 0.0 && muv.x <= 1.0 && muv.y >= 0.0 && muv.y <= 1.0) mask = texture2D(tSSRMask, muv).r;
          float wN = vnoise(wp.xz * 0.42) * 0.62 + vnoise(wp.xz * 1.35 + 4.3) * 0.38;
          vec2 wuv = (wp.xz + wetHalf) / (wetHalf * 2.0);
          float wfld = 0.0;
          if (wuv.x >= 0.0 && wuv.x <= 1.0 && wuv.y >= 0.0 && wuv.y <= 1.0) { vec4 wf0 = texture2D(tWetField, wuv); wfld = wf0.r * smoothstep(0.22, 0.82, wf0.b); }
          float wetN = wfld + (wN - 0.5) * 0.055;
          // BUILD 63 2.2：更宽的软边过渡（岸线不再是硬阈值切边）+ 屏幕边缘淡出，消除近景路缘 SSR 锯齿直角接缝
          float puddleW = smoothstep(0.70, 0.86, wetN + 0.01);
          float puddle = max(puddleW, smoothstep(0.28, 0.76, mask));
          // 二级薄水膜：与湿地面材质的 wetFilm 同阈值，低强度柔反射（不形成全地面镜面）
          float film = smoothstep(0.50, 0.62, wetN) * (1.0 - puddle);
          float screenFade = smoothstep(0.0, 0.065, vUv.x) * smoothstep(0.0, 0.065, vUv.y) * smoothstep(0.0, 0.065, 1.0 - vUv.x) * smoothstep(0.0, 0.065, 1.0 - vUv.y);
          float wet = max(puddle * (0.95 + 0.05 * wN), film * 0.20);
          // BUILD 51：真实逐滴涟漪——每个雨滴/子弹命中都是一个独立向外扩散的衰减波包（含多圈波峰），叠加干涉
          vec2 ripN = vec2(0.0);
          float waveCrest = 0.0, waveGradMag = 0.0; // BUILD 63b：2D 波场高度/梯度（供 SSR 合成后仍清晰可见）
          if (puddle > 0.01) {
            // BUILD 61：采样 2D 波动方程高度场梯度——多波源在同一场中线性叠加（干涉/衍射），干区边界已由 mask 钳制
            vec2 wuv2 = (wp.xz - uWaveRect.xy) / max(uWaveRect.z, 1.0);
            if (wuv2.x > 0.006 && wuv2.x < 0.994 && wuv2.y > 0.006 && wuv2.y < 0.994) {
              // BUILD 63 P0：动态 texel 步长（128/256 各自 2 texel）+ 高度解码
              vec2 txw = vec2(uWaveTexel * 2.0, 0.0);
              float hC = (texture2D(tWave, wuv2).r - uWaveBias) * uWaveDecode;
              float hL = (texture2D(tWave, wuv2 - vec2(txw.x, 0.0)).r - uWaveBias) * uWaveDecode;
              float hR = (texture2D(tWave, wuv2 + vec2(txw.x, 0.0)).r - uWaveBias) * uWaveDecode;
              float hU = (texture2D(tWave, wuv2 - vec2(0.0, txw.x)).r - uWaveBias) * uWaveDecode;
              float hD = (texture2D(tWave, wuv2 + vec2(0.0, txw.x)).r - uWaveBias) * uWaveDecode;
              vec2 wgrad = vec2(hR - hL, hD - hU) * uWaveGain * puddle;
              float wl = length(wgrad); if (wl > 0.34) wgrad *= 0.34 / wl;
              ripN += wgrad * 0.085; // BUILD 65 1.7：波场梯度更清晰，但不把整片水面打花
              waveCrest = (hC - 0.25 * (hL + hR + hU + hD)) * 1.85; // 局部带通高度（去直流，防止整片水被洗白）
              waveGradMag = length(wgrad);
            }
            for (int i = 0; i < 28; i++) {
              vec4 A = uRipA[i]; vec4 B = uRipB[i];
              if (B.x <= 0.0001) break;
              float age = A.z; float life = A.w; float r = length(wp.xz - A.xy);
              float front = max(B.z * age, 0.0001);
              float inside = front - r; // >0 表示在领先波前内侧（尾随波列）
              if (inside > -0.035 && inside < B.y * 1.06) {
                float lifeK = clamp(1.0 - age / max(life, 0.001), 0.0, 1.0);
                float Np = clamp(B.y * B.w * 0.34, 9.0, 24.0);
                float envR = exp(-max(inside, 0.0) * B.w / Np);
                float envT = smoothstep(0.0, 0.045, age) * pow(lifeK, 1.35) * smoothstep(0.0, 0.055, front) * smoothstep(-0.035, 0.015, inside);
                float ph = inside * B.w;
                float grad = -B.x * envR * envT * cos(ph) * B.w * 0.0105; // BUILD 65 1.7：击中同心细波纹法线更清晰
                vec2 dv = wp.xz - A.xy;
                ripN += (dv / max(r, 0.018)) * grad;
              }
            }
            // 雨滴落水中心微凸起（轻量），让每个波源有个亮核
            float rl = length(ripN); if (rl > 1.9) ripN *= 1.9 / rl;
          }
          vec3 V = normalize(camPos - wp);
          vec3 N = normalize(vec3(wn.x * 0.22 + ripN.x, 1.0, wn.z * 0.22 + ripN.y));
          vec3 R = reflect(-V, N); if (R.y < 0.02) R.y = 0.02; R = normalize(R);
          float cosT = max(dot(N, V), 0.0);
          float fres = 0.34 + 0.66 * pow(1.0 - cosT, 2.6); // 俯视也保留阴天水面基础反射，避免水坑在脚下变成死黑
          // 湿膜层只保留低强度柔反射，积水层保持高反射；干地完全无反射
          float rAmt = ((0.22 + 0.78 * fres) * wet) * ground * ssrStrength * mix(0.28, 1.0, screenFade);
          if (rAmt > 0.012) {
            float jitter = hash21(vUv * res + 17.0) - 0.5;
            // BUILD 48：把 view/proj 变换提到循环外（视空间起点 + 视空间方向），步进内每步只做 1 次矩阵乘法，
            // 与逐像素 mat4*vec4 结果数学等价，画质/反射位置完全一致，但桌面高画质每像素少 ~20×2 次矩阵向量乘。
            vec3 wo = wp + N * 0.035;
            vec3 vo = (view * vec4(wo, 1.0)).xyz;
            vec3 vr = mat3(view) * R;
            float woY = wo.y, vrY = R.y;
            vec3 hitCol = vec3(0.0); float hit = 0.0; vec2 hitUv = vUv; float tTot = 0.0;
            float stepK = mix(0.60, 1.0, clamp(puddle + film * 0.30, 0.0, 1.0));
            int maxSteps = max(8, int(ssrSteps * stepK));
            for (int i = 0; i < 32; i++) {
              if (i >= maxSteps) break;
              float fi = float(i);
              float adv = 0.30 * (1.0 + fi * 0.115) * (1.0 + jitter * 0.25);
              tTot += adv;
              if (woY + vrY * tTot < 0.015 || tTot > 17.0) break;
              vec3 vpRay = vo + vr * tTot;
              vec4 clip = proj * vec4(vpRay, 1.0);
              if (clip.w <= 0.001) break;
              vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
              if (uv.x < 0.003 || uv.x > 0.997 || uv.y < 0.003 || uv.y > 0.997) break;
              float sd = readD(uv);
              if (sd >= 0.9995) continue;
              vec3 sp = viewPos(uv, sd);
              float rayZ = -vpRay.z;
              float dif = rayZ - (-sp.z);
              if (dif > 0.10 && dif < 2.0) {
                hitCol = sampleSoft(uv, uv - vUv);
                hitUv = uv; hit = 1.0; break;
              }
              if (dif > 3.6) break;
            }
            if (hit > 0.5) {
              vec2 ed = smoothstep(vec2(0.0), vec2(0.145), hitUv) * smoothstep(vec2(0.0), vec2(0.145), 1.0 - hitUv);
              float fadeFar = smoothstep(40.0, 13.0, distCam);
              // BUILD 63c：对 HDR 命中色先做钳制（天空/亮云在线性缓冲里可 >1.5，直接反射会把浅水变成雪白）+ 冷钢蓝灰压暗
              vec3 hc = min(hitCol, vec3(0.80));
              vec3 refl = hc * (0.42 + 0.22 * wet) * vec3(0.74, 0.83, 0.97);
              col = mix(col, col * 0.76 + refl * 1.0, clamp(rAmt * ed.x * ed.y * fadeFar * (0.84 + 0.30 * wet), 0.0, 0.74));
            } else {
              // 未命中屏幕物体时反射阴雨夜空：亮度随扰动后的反射方向 R.y 变化，涟漪波峰波谷在水面显出冷色明暗环
              float cloud = vnoise(wp.xz * 0.32 + 7.3) * 0.62 + vnoise(wp.xz * 0.91 + 2.1) * 0.38;
              // 反射天空：冷钢蓝灰阴雨天光（压低亮度，保持深色水面观感）
              float ry = clamp(R.y, 0.0, 1.0);
              float skyBand = 1.0 - smoothstep(0.04, 0.56, ry);
              // BUILD 63 P1：压暗通透深水反射，去掉“奶白发雾”；保留冷钢蓝灰天光层次
              vec3 skyLow = vec3(0.026, 0.038, 0.055), skyHor = vec3(0.092, 0.116, 0.142);
              vec3 skyRefl = mix(skyLow, skyHor, skyBand * skyBand);
              skyRefl *= 0.62 + 0.32 * cloud;
              // 水坑：通透深水镜面 + 雨滴细高光；薄水膜仅柔和天光湿光
              col = mix(col, col * 0.68 + skyRefl * 0.58, clamp(rAmt * (puddle * 1.0 + film * 0.34), 0.0, 0.62));
              col += vec3(0.007, 0.010, 0.014) * (puddle * 0.26 + film * 0.12) * rAmt * (0.9 + 0.2 * cine);
              col += vec3(0.030, 0.041, 0.054) * clamp(length(ripN) * 0.34, 0.0, 0.42) * puddle;
            }
            // BUILD 63b：2D 波场的波峰冷亮脊 / 波谷压暗——在 SSR 合成之后叠加，确保高度场干涉/回弹肉眼清晰可辨
            {
              float wP = puddle * ground;
              float wc = clamp(waveCrest, -0.60, 0.60);
              float crestP = max(wc, 0.0), crestN = max(-wc, 0.0);
              col *= 1.0 + wc * 0.32 * wP;
              col += vec3(0.042, 0.057, 0.075) * (crestP * 0.40 + clamp(waveGradMag * 0.028, 0.0, 0.06)) * wP;
              col -= vec3(0.014, 0.020, 0.027) * crestN * 0.42 * wP;
            }
            // BUILD 51：路灯在水面的真实镜面高光——反射方向与灯方向对齐时产生暖色光柱，涟漪法线会让光斑碎成闪动的光点/光环
            vec3 lampTint = vec3(0.0);
            for (int i = 0; i < 8; i++) {
              vec4 LP = uLampPos[i]; if (LP.w < 0.5) break;
              vec3 dl = LP.xyz - wp; float d2 = dot(dl.xz, dl.xz);
              vec3 Ld = normalize(dl);
              float sd = max(dot(R, Ld), 0.0);
              // BUILD 63：路灯反射收敛为冷灰蓝白高光（去掉橙色激光/火柱拉丝），强度降至原来的约 16%
              float gl = pow(sd, 38.0) * 0.10 + pow(sd, 220.0) * 0.36;
              lampTint += vec3(0.72, 0.79, 0.87) * gl * (18.0 / (d2 + 42.0));
            }
            col += lampTint * (puddle * wet * 0.26 + film * 0.028) * ground * (0.30 + 0.05 * cine);
          }
        }
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
};
// BUILD 47：自研屏幕空间光线步进反射（SSR）——在湿路面/积水/水膜上实时反射建筑、暖灯与天空，
// 用屏幕空间射线与深度缓冲求交，模拟光线追踪的镜面反射层；粗糙度用 3 点小核柔化。
// 自研体积光（屏幕空间径向散射）：太阳方向拉出穿过灰霾与云层的暖色光柱
const GodRaysShader = {
  uniforms: { tDiffuse: { value: null }, sunPos: { value: new THREE.Vector2(0.5, 0.9) }, aspect: { value: 1.777 }, strength: { value: 0.0 }, sunColor: { value: new THREE.Color(0xffb070) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 sunPos; uniform float aspect, strength; uniform vec3 sunColor; varying vec2 vUv;
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (strength > 0.004) {
        vec2 dir = sunPos - vUv; vec2 stp = dir / 30.0; vec2 suv = vUv; float w = 1.0; float wsum = 0.0; vec3 acc = vec3(0.0);
        for (int i = 0; i < 30; i++) {
          suv += stp; vec3 s = texture2D(tDiffuse, clamp(suv, vec2(0.002), vec2(0.998))).rgb;
          float lum = max(max(s.r, s.g), s.b);
          float b = smoothstep(0.85, 1.0, lum);
          acc += s * b * w; wsum += w; w *= 0.94;
        }
        acc /= max(wsum, 0.0001);
        float dist = length((sunPos - vUv) * vec2(aspect, 1.0));
        float mask = smoothstep(1.45, 0.10, dist);
        col += acc * sunColor * strength * mask;
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
};
let composer = null, bloomPass = null, gradePass = null, composerOn = true, baseRT = null;
let ssaoPass = null, ssrPass = null, raysPass = null;
const _sunProj = new THREE.Vector3(), _camDirTmp = new THREE.Vector3();
const _camFwd = new THREE.Vector3(), _camRightV = new THREE.Vector3(), _camUpV = new THREE.Vector3(), _camPivotV = new THREE.Vector3(), _camDesiredV = new THREE.Vector3(), _camToV = new THREE.Vector3(), _shotDirV = new THREE.Vector3(), _shotMuzzleV = new THREE.Vector3(), _shotAimV = new THREE.Vector3(), _groundNormal = new THREE.Vector3(0, -1, 0);
// BUILD 67：高频射击路径复用临时对象（零每发 Vector3/Map 分配） + 弹孔/地面粒子池临时量
const _shOrigin = new THREE.Vector3(), _shCamDir = new THREE.Vector3(), _shCamRight = new THREE.Vector3(), _shCamUp = new THREE.Vector3();
const _shAim = new THREE.Vector3(), _shDir0 = new THREE.Vector3(), _shDir = new THREE.Vector3(), _shEnd = new THREE.Vector3(), _shMuzzle = new THREE.Vector3(), _shPt = new THREE.Vector3(), _shNormal = new THREE.Vector3();
const _shHit = { nx: 0, ny: 1, nz: 0, kind: null, idx: -1 };
const _shColsRef = { list: null, world: null, colLen: -1, fineLen: -1 };
function resetShotColliderCache() { _shColsRef.list = null; _shColsRef.world = null; _shColsRef.colLen = -1; _shColsRef.fineLen = -1; }
function getShotCols(w) {
  const colLen = w && w.colliders ? w.colliders.length : 0, fineLen = w && w.fineColliders ? w.fineColliders.length : 0;
  if (_shColsRef.list && _shColsRef.world === w && _shColsRef.colLen === colLen && _shColsRef.fineLen === fineLen) return _shColsRef.list;
  _shColsRef.world = w; _shColsRef.colLen = colLen; _shColsRef.fineLen = fineLen;
  _shColsRef.list = (w && w.fineColliders && fineLen) ? w.colliders.concat(w.fineColliders) : (w && w.colliders ? w.colliders : []);
  return _shColsRef.list;
}
const _shHits = new Map();
const _unitZ = new THREE.Vector3(0, 0, 1), _holeSpinQ = new THREE.Quaternion();
const _fxM = new THREE.Matrix4(), _fxQ = new THREE.Quaternion(), _fxE = new THREE.Euler(), _fxP = new THREE.Vector3(), _fxS = new THREE.Vector3(), _fxZeroM = new THREE.Matrix4().makeScale(0, 0, 0), _fxCol = new THREE.Color();

// ============================================================
// BUILD 61 · Dynamic DoF 人眼动态聚焦景深（接入 EffectComposer，读取 RT1 场景深度 + 屏幕中心准星 Raycast 实时调焦）
//  · 默认克制强度（极近景/远景柔和虚化，焦点附近保持锐利，不糊敌人）
//  · 低画质 / 移动端自动关闭保帧率；设置 → 画面 可开关；?dofStrong=1 仅用于验收对比演示
// ============================================================
let dofPass = null, dofCopyPass = null, dofFocusCur = 22, dofFocusTarget = 22;
const _dofDir = new THREE.Vector3();
const DOF_STRONG = /(?:[?&])dofStrong=1(?:&|$)/.test((typeof location !== 'undefined' && location.search) || '');
const DOF_FORCE = /(?:[?&])dofForce=1(?:&|$)/.test((typeof location !== 'undefined' && location.search) || ''); // 仅验收调试：低画质也开启后处理景深
let DOF_STRONG_OVERRIDE = DOF_STRONG ? 1 : 0;
const dofStrongOn = () => DOF_STRONG || DOF_STRONG_OVERRIDE > 0;
function dofEnabled() { return !!(settings.dof && !IS_TOUCH && (settings.quality !== 'low' || DOF_FORCE)); }
// BUILD 66 1.2：3A 景深 —— 默认克制（只做氛围柔化，不糊中远景/天空/主路），手和枪由独立 viewmodel 通道完全排除
//  · 设置滑块 0%–100% 线性控制基础强度，持久化到 localStorage；普通 ADS 开镜时平滑淡出归零
//  · 狙击镜镜内 8× 锐利、镜外柔和散景由 scopeOptics / PIP 叠加层负责（DoF 自动关）
function dofUserStrength() { const v = Number(settings.dofStrength); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.55; }
function dofBaseStrength() { return settings.quality === 'cinematic' ? 0.62 : 0.52; }
function dofEffectiveStrength() {
  if (!dofEnabled()) return 0;
  if (dofStrongOn()) return 1.65; // 仅 ?dofStrong=1 验收对比演示
  const ads = weapons ? Math.max(0, Math.min(1, weapons.adsBlend || 0)) : 0;
  // 普通举镜（红点/全息/机瞄）在 adsBlend 0.08→0.34 之间平滑关闭，避免举镜瞄准时背景虚化
  let k = Math.max(0, Math.min(1, (ads - 0.08) / 0.26));
  k = k * k * (3 - 2 * k);
  return dofBaseStrength() * dofUserStrength() * (1 - k);
}
function dofActiveNow() { return dofEnabled() && dofEffectiveStrength() > 0.004; }
function dofApplyUniforms() {
  if (!dofPass) return;
  const on = dofActiveNow();
  const st = dofEnabled() ? dofEffectiveStrength() : 0;
  dofPass.enabled = on; if (dofCopyPass) dofCopyPass.enabled = on;
  dofPass.uniforms.uStrength.value = st;
  dofPass.uniforms.uMaxBlur.value = dofStrongOn() ? 16.0 : 6.0;
}
const DoFShader = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null },
    uFocus: { value: 22 }, uNear: { value: 0.05 }, uFar: { value: 600 },
    uRes: { value: new THREE.Vector2(1, 1) }, uStrength: { value: 0 }, uMaxBlur: { value: 9.5 },
    uScoped: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    #include <packing>
    varying vec2 vUv;
    uniform sampler2D tDiffuse; uniform sampler2D tDepth;
    uniform float uFocus; uniform float uNear; uniform float uFar; uniform vec2 uRes; uniform float uStrength; uniform float uMaxBlur; uniform float uScoped;
    float viewZDist(vec2 uv){ float d = texture2D(tDepth, uv).x; return -perspectiveDepthToViewZ(d, uNear, uFar); }
    // BUILD 65 1.3：基于准心射线真实对焦距离的物理景深弥散圈（前景 + 后景双向）
    float cocForDist(float d){
      float f = max(uFocus, 0.45);
      // BUILD 66：焦点附近留足清晰区，只有明显近前景与很远的后景才会被克制柔化
      float nearB = 1.0 - smoothstep(f * 0.34, f * 0.95, d);
      float farB = smoothstep(f * 1.35, f * 2.60 + 10.0, d);
      nearB *= mix(1.0, 0.42, uScoped);
      farB *= mix(1.0, 0.32, uScoped);
      return clamp(max(nearB * 0.96, farB), 0.0, 1.0);
    }
    float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec2 uv = vUv;
      vec3 base = texture2D(tDiffuse, uv).rgb;
      float s = uStrength;
      if (s < 0.004) { gl_FragColor = vec4(base, 1.0); return; }
      float d0 = viewZDist(uv);
      float c0 = cocForDist(d0);
      // 检查邻近像素最大弥散圈，让虚化前景/后景的真实散景溢出到清晰目标轮廓，而不是硬边抠图感
      float cMax = c0;
      for (int k = 0; k < 8; k++) {
        float a0 = float(k) * 0.7853982 + 0.3;
        vec2 nuv = clamp(uv + vec2(cos(a0), sin(a0)) * (2.4 / uRes), vec2(0.001), vec2(0.999));
        float nc = cocForDist(viewZDist(nuv));
        if (nc > cMax) cMax = nc;
      }
      float gC = max(c0, cMax * 0.90);
      if (c0 < 0.012 && cMax < 0.025) { gl_FragColor = vec4(base, 1.0); return; }
      float radPx = gC * uMaxBlur * s * (uRes.y / 1080.0);
      if (radPx < 0.26) { gl_FragColor = vec4(base, 1.0); return; }
      vec2 texel = radPx / uRes;
      // 20-tap 黄金角 Vogel 圆盘 + 深度加权：只汇聚同样处于相应景深层的像素，防止锐利近景描边；前景散景可自然溢出
      vec3 acc = base * (c0 < 0.02 ? 2.4 : 3.2); float wsum = (c0 < 0.02 ? 2.4 : 3.2);
      const int N = 20;
      float rot = hash12(uv * uRes) * 6.2831853;
      for (int i = 0; i < N; i++) {
        float fi = float(i) + 0.5;
        float a = fi * 2.39996323 + rot;
        float r = sqrt(fi / float(N));
        vec2 o = vec2(cos(a), sin(a)) * r * texel;
        vec2 suv = clamp(uv + o, vec2(0.001), vec2(0.999));
        float sd = viewZDist(suv);
        float sc = cocForDist(sd);
        float w;
        if (c0 < 0.025) {
          // 焦点锐利：邻近虚化像素的散景向边缘渗透，但近处清晰的遮挡物权重更高
          w = 0.035 + sc * sc * 2.4;
        } else {
          // 当前像素虚化：不把近处锐利前景（sc≈0）错误糊进背景，形成自然分离层次
          w = smoothstep(c0 * 0.16, max(c0, 0.06), sc) + 0.06;
        }
        acc += texture2D(tDiffuse, suv).rgb * w; wsum += w;
      }
      gl_FragColor = vec4(acc / wsum, 1.0);
    }`,
};

// ============================================================
// BUILD 63 · AX-338 真实光学目镜后处理（经典缩放）
//  · 镜内：轻微桶形畸变 + 外圈 10–15% 径向暗角 + RGB 色散（边缘 0.5–1.5px）
//  · 镜外：28-tap 圆盘真实散景模糊 + 冷灰压暗（不是半透明黑遮罩）
// ============================================================
let scopeOpticsPass = null;
const ScopeOpticsShader = {
  uniforms: {
    tDiffuse: { value: null }, uActive: { value: 0 }, uAspect: { value: 16 / 9 }, uRadius: { value: 0.747 },
    uRes: { value: new THREE.Vector2(1152, 648) }, uTime: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tDiffuse; uniform float uActive; uniform float uAspect; uniform float uRadius; uniform vec2 uRes; uniform float uTime;
    vec3 samp(vec2 uv){ return texture2D(tDiffuse, clamp(uv, vec2(0.001), vec2(0.999))).rgb; }
    void main(){
      vec3 src = samp(vUv);
      if (uActive < 0.5) { gl_FragColor = vec4(src, 1.0); return; }
      vec2 c = vec2(0.5, 0.5);
      vec2 p = (vUv - c) * vec2(uAspect, 1.0);
      float r = length(p) / uRadius;
      vec3 col;
      if (r < 1.035) {
        // ---- 镜内光学：轻微桶形畸变（边缘采样外扩 → 直线微微外鼓）+ 径向色散 ----
        float rr = clamp(r, 0.0, 1.0);
        vec2 d = vUv - c;
        float barrel = 0.017 * rr * rr;             // BUILD 64：更轻桶形畸变，贴眼锐利镜片
        vec2 suv = c + d * (1.0 + barrel);
        // 采样限制在镜片以内，避免把镜外模糊背景拉进镜片
        vec2 ps = (suv - c) * vec2(uAspect, 1.0); float rs = length(ps) / uRadius;
        if (rs > 0.992) { suv = c + (ps * (0.992 / max(rs, 1e-4))) / vec2(uAspect, 1.0); }
        float edgeK = smoothstep(0.80, 1.0, rr);
        float ca = (0.0006 + 0.0013 * rr * rr) * edgeK;
        vec2 dir = normalize(d + vec2(1e-5));
        col.r = samp(suv + dir * ca * 0.60).r;
        col.g = samp(suv).g;
        col.b = samp(suv - dir * ca * 0.60).b;
        // 外圈极轻暗角 + 极淡冷玻璃色偏（BUILD 64：保留大镜片透亮，不做黑铁皮盘）
        float vig = smoothstep(0.90, 1.0, rr);
        col *= 1.0 - 0.17 * vig * vig;
        col = mix(col, col * vec3(0.93, 0.975, 1.04), vig * 0.35);
        // 内沿一线克制玻璃/金属反光（左上受光）
        float rim = exp(-pow((rr - 0.986) / 0.010, 2.0));
        float hl = pow(max(0.0, dot(normalize(p), normalize(vec2(-0.55, -0.84)))), 3.0);
        col += vec3(0.032, 0.038, 0.042) * rim * (0.15 + 0.70 * hl);
      } else {
        // ---- 镜外真实散景模糊（28-tap 黄金角圆盘）：保持 1× 场景亮度与色彩，只做自然景深虚化 + 轻微冷调 ----
        float px = 15.0 / max(uRes.y, 320.0);
        vec3 acc = vec3(0.0); float ws = 0.0;
        for (int i = 0; i < 28; i++) {
          float fi = float(i) + 0.5;
          float a = fi * 2.39996323;
          float rad = sqrt(fi / 28.0) * px;
          vec2 o = vec2(cos(a), sin(a)) * rad;
          acc += samp(vUv + o); ws += 1.0;
        }
        vec3 b = acc / ws;
        float lum = dot(b, vec3(0.299, 0.587, 0.114));
        b = mix(vec3(lum), b, 0.38);
        b = mix(b, b * vec3(0.90, 0.955, 1.03), 0.55);
        // 镜外四周轻微暗角（边缘越远越暗一点，仍清晰可辨背景轮廓）
        float rimD = smoothstep(1.02, 1.85, r);
        col = b * (0.86 - 0.16 * rimD);
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
};

let _fbMaskTex = null, _fbWaveTex = null, _fbWetTex = null, _fbZeroRip = null;
function bindWorldPassUniforms(w) {
  if (!ssaoPass) return;
  if (!_fbMaskTex) { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; _fbMaskTex = t; }
  if (!_fbWaveTex) { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; _fbWaveTex = t; }
  if (!_fbWetTex) { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; _fbWetTex = t; }
  if (!_fbZeroRip) _fbZeroRip = new Float32Array(28 * 4);
  if (w && w.ssrMaskTex) { ssaoPass.uniforms.tSSRMask.value = w.ssrMaskTex; ssaoPass.uniforms.ssrMaskHalf.value = w.ssrMaskHalf || 160; }
  else { ssaoPass.uniforms.tSSRMask.value = _fbMaskTex; }
  if (w && w.waveTex) { ssaoPass.uniforms.tWave.value = w.waveTex; const wr = w.waveRect; if (wr) { ssaoPass.uniforms.uWaveRect.value.set(wr.cx - wr.half, wr.cz - wr.half, wr.half * 2, 0); ssaoPass.uniforms.uWaveTexel.value = 1 / wr.size; ssaoPass.uniforms.uWaveGain.value = 1.05 * (wr.size / 256); ssaoPass.uniforms.uWaveDecode.value = wr.byteMode ? 4.0 : 1.0; ssaoPass.uniforms.uWaveBias.value = wr.byteMode ? 0.5 : 0.0; } }
  else { ssaoPass.uniforms.tWave.value = _fbWaveTex; }
  if (w && w.wetFieldTex) ssaoPass.uniforms.tWetField.value = w.wetFieldTex; else ssaoPass.uniforms.tWetField.value = _fbWetTex;
  if (w && w.rippleA && w.rippleB) { ssaoPass.uniforms.uRipA.value = w.rippleA; ssaoPass.uniforms.uRipB.value = w.rippleB; }
  else { ssaoPass.uniforms.uRipA.value = _fbZeroRip; ssaoPass.uniforms.uRipB.value = _fbZeroRip; }
  const lp = new Float32Array(32); const src = (w && w.lampRefPos) || [];
  for (let i = 0; i < Math.min(8, src.length); i++) { lp[i * 4] = src[i][0]; lp[i * 4 + 1] = src[i][1]; lp[i * 4 + 2] = src[i][2]; lp[i * 4 + 3] = 1; }
  ssaoPass.uniforms.uLampPos.value = lp;
}

function setupComposer() {
  // BUILD 50：电影档开 4x MSAA（触屏端所有档位保持 MSAA）；中/高画质桌面不强制 MSAA，避免无谓性能回退
  const msaa = renderer.capabilities.isWebGL2 ? Math.max(0, Math.min(4, renderer.capabilities.maxSamples || 0)) * ((IS_TOUCH || settings.quality === 'cinematic') ? 1 : 0) : 0;
  const cw = Math.max(2, window.innerWidth), ch = Math.max(2, window.innerHeight);
  baseRT = new THREE.WebGLRenderTarget(cw, ch, {
    type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false, samples: msaa,
  });
  baseRT.texture.name = 'EffectComposer.rt1';
  composer = new EffectComposer(renderer, baseRT);
  composer.setSize(cw, ch);
  // 仅场景目标 RT1 挂深度纹理；每帧渲染前重置缓冲，保证 RenderPass 永远写 RT1、后处理永远写无深度纹理的 RT2，避免采样/写入反馈环
  const attachDepth = (rt) => { const dt = new THREE.DepthTexture(rt.width, rt.height); dt.type = THREE.UnsignedIntType; rt.depthTexture = dt; };
  attachDepth(composer.renderTarget1);
  composer.addPass(new RenderPass(scene, camera));
  // BUILD 61：Dynamic DoF 紧随 RenderPass 之后（直接读取 RT1 的 color + depth，之后 RT 轮换到无深度 RT2）
  dofPass = new ShaderPass(DoFShader);
  dofPass.enabled = false;
  composer.addPass(dofPass);
  // DoF 会使 ping-pong 缓冲奇偶翻转；用一次轻量 Copy 再把奇偶翻回，保证 SSAO 始终读取 RT1 深度并写入 RT2（无深度采样/写入反馈环）
  dofCopyPass = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }` });
  dofCopyPass.enabled = false;
  composer.addPass(dofCopyPass);
  ssaoPass = new ShaderPass(SSAOShader);
  ssaoPass.material.extensions = { derivatives: true };
  // BUILD 68：世界相关纹理/涟漪/路灯倒影统一绑定（切换世界时重新绑定；Act1 使用零值兜底，避免 vec4 数组为 null）
  bindWorldPassUniforms(world);
  composer.addPass(ssaoPass);
  ssrPass = ssaoPass; // BUILD 47：SSR 与 SSAO 合并为同一全屏合成级 Pass（深度只读一次）
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.095, 0.42, 1.04);
  composer.addPass(bloomPass);
  raysPass = new ShaderPass(GodRaysShader);
  composer.addPass(raysPass);
  composer.addPass(new OutputPass());
  gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);
  scopeOpticsPass = new ShaderPass(ScopeOpticsShader);
  scopeOpticsPass.enabled = false;
  composer.addPass(scopeOpticsPass);
  initScopeSystem();
}

// ============================================================
// BUILD 55 · 枪上真实光学狙击镜
//  · 开镜时主相机切到真实 8× 光学视场（2*atan(tan(baseFov/2)/zoom)），整个场景（含阴影/水坑/反射/涟漪）
//    都通过正常渲染管线统一放大，不再绕过 SSR/后期
//  · 枪身+镜筒+手套+袖子用独立 FOV46 viewmodel 相机叠加渲染（layer 2），狙击镜直接长在枪上、下方保留枪身
//  · 分划板与轻微镜片暗角改成 2D 叠加画布：细十字+双粗柱+密位点+红点，无独立镜片、无整屏黑边遮挡
// ============================================================
let vmCam = null, scopeReticleCv = null, scopeReticleCtx = null, scopeActiveNow = false;
let scopeCam = null, scopeRT = null, scopeOverlayScene = null, scopeOverlayCam = null, scopeOverlayMat = null, scopeAlphaTex = null, scopeAlphaCanvas = null, _scopeAlphaKey = '';
let _scopeWinW = 0, _scopeWinH = 0, _scopeRetDpr = 1, _scopeDebugTmp = null, scopeBlurRing = null;

function initScopeSystem() {
  if (vmCam) return;
  vmCam = new THREE.PerspectiveCamera(46, 1, 0.02, 40);
  vmCam.layers.set(2);
  if (!camera.parent) scene.add(camera);
  camera.layers.enable(2);
  scene.traverse(o => { if (o.isLight) o.layers.enable(2); });
  // BUILD 55：狙击镜画中画 —— 中心大圆镜片显示 8× 光学放大世界（不含枪/手），圆外保持 1× 正常视野（含枪身/手/镜筒）
  scopeCam = new THREE.PerspectiveCamera(12, 16 / 9, 0.08, 900);
  scopeCam.layers.set(0); // 只渲染世界 layer 0，第一人称枪模/手臂在 layer 2，镜内不会出现枪轨
  scopeRT = new THREE.WebGLRenderTarget(1024, 576, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
  scopeRT.texture.generateMipmaps = false;
  scopeAlphaCanvas = document.createElement('canvas'); scopeAlphaCanvas.width = scopeAlphaCanvas.height = 512;
  scopeAlphaTex = new THREE.CanvasTexture(scopeAlphaCanvas); scopeAlphaTex.colorSpace = THREE.NoColorSpace; scopeAlphaTex.minFilter = THREE.LinearFilter; scopeAlphaTex.magFilter = THREE.LinearFilter; scopeAlphaTex.generateMipmaps = false;
  scopeOverlayScene = new THREE.Scene();
  scopeOverlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  scopeOverlayMat = new THREE.MeshBasicMaterial({ map: scopeRT.texture, alphaMap: scopeAlphaTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: true, fog: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), scopeOverlayMat); quad.frustumCulled = false; scopeOverlayScene.add(quad);
  scopeReticleCv = document.getElementById('scopeReticleCv');
  if (!scopeReticleCv) {
    scopeReticleCv = document.createElement('canvas'); scopeReticleCv.id = 'scopeReticleCv';
    document.body.appendChild(scopeReticleCv);
  }
  scopeReticleCtx = scopeReticleCv.getContext('2d');
  scopeBlurRing = document.getElementById('scopeBlurRing');
  _scopeDebugTmp = new THREE.Vector3();
}

// 圆形镜片 alpha 遮罩：按屏幕宽高比在 UV 空间画正圆（直径 = 0.62×屏高 的半径 → 1.24×屏高，上下略微出画）
function updateScopeAlphaMask(aspect, rH) {
  const key = aspect.toFixed(3) + '|' + rH.toFixed(3);
  if (key === _scopeAlphaKey || !scopeAlphaCanvas) return;
  _scopeAlphaKey = key;
  const S = scopeAlphaCanvas.width, g = scopeAlphaCanvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S - 0.5, v = (y + 0.5) / S - 0.5;
    const dist = Math.sqrt((u * aspect) * (u * aspect) + v * v);
    const edge = 1.2 / S;
    const a = Math.max(0, Math.min(1, (rH - dist) / edge + 0.5));
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(a * 255); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); scopeAlphaTex.needsUpdate = true;
}

function resizeScopeReticle() {
  if (!scopeReticleCv) return;
  const w = Math.max(2, window.innerWidth), h = Math.max(2, window.innerHeight), dpr = Math.min(2, window.devicePixelRatio || 1);
  const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
  scopeReticleCv.style.width = w + 'px'; scopeReticleCv.style.height = h + 'px';
  if (scopeReticleCv.width !== pw || scopeReticleCv.height !== ph) { scopeReticleCv.width = pw; scopeReticleCv.height = ph; }
  _scopeWinW = w; _scopeWinH = h; _scopeRetDpr = dpr;
  if (scopeRT) { const sx = Math.max(2, Math.round(w * Math.min(1.5, dpr))), sy = Math.max(2, Math.round(h * Math.min(1.5, dpr))); scopeRT.setSize(sx, sy); }
}

let _scopeLensR = 0;
// ============================================================
// BUILD 64 · AX-338 贴眼大圆镜目镜叠加层（经典缩放 & 真实画中画共用）
//  · 贴眼比例：大圆镜撑满屏幕高度（上下略出画），左右仅留窄目镜筒壁
//  · 镜外不再画厚重多层螺纹铁盘：只保留简洁窄眼罩环，环外是 1× 自然虚化场景（WebGL 散景 / CSS backdrop blur）
//  · 镜内：极轻边缘暗角 + 右下虚化枪/手剪影；分划 1:1 贴近参考图（外缘粗黑柱 → 镂空菱形 → 细十字刻度 → 下方稀疏密位点 → 中心极小琥珀橙点）
//  · 去掉右下模式小字，开镜全程干净画面
// ============================================================
function _scopeGeom(w, h) {
  // BUILD 64：贴眼大圆镜 —— 半径约 0.75×屏高，同时限制不超过 0.42×屏宽；16:9 下上下略微出画、左右窄筒壁
  const cx = w * 0.5, cy = h * 0.5, R = Math.max(48, Math.min(w * 0.405, h * 0.84));
  return { cx, cy, R };
}
function drawScopeOpticalOverlay(now, mode) {
  const cv = scopeReticleCv, g = scopeReticleCtx; if (!cv || !g) return;
  if (!_scopeWinW || _scopeWinW !== window.innerWidth || _scopeWinH !== window.innerHeight) resizeScopeReticle();
  const w = _scopeWinW, h = _scopeWinH, dpr = _scopeRetDpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const { cx, cy, R } = _scopeGeom(w, h);
  const t = (now || performance.now()) * 0.001;
  const swx = Math.sin(t * 0.72) * 0.010 + Math.sin(t * 1.9) * 0.003;
  const swy = Math.cos(t * 0.58) * 0.008;
  _scopeLensR = R;
  const ringStroke = (rad, lw, style, a0 = 0, a1 = Math.PI * 2) => { g.save(); g.strokeStyle = style; g.lineWidth = lw; g.beginPath(); g.arc(cx, cy, rad, a0, a1); g.stroke(); g.restore(); };

  // ---------- 1) 简洁贴眼目镜眼罩环：镜片外沿窄黑橡胶环 + 极窄金属倒角，环外完全透明（露出自然虚化场景） ----------
  const bezelW = Math.max(13, R * 0.078);
  const bez = g.createRadialGradient(cx, cy, R - 1.6, cx, cy, R + bezelW);
  bez.addColorStop(0.00, 'rgba(4,6,7,0.00)');
  bez.addColorStop(0.035, 'rgba(7,9,10,0.90)');
  bez.addColorStop(0.11, 'rgba(44,49,51,0.94)');
  bez.addColorStop(0.20, 'rgba(15,18,20,0.955)');
  bez.addColorStop(0.52, 'rgba(6,8,9,0.95)');
  bez.addColorStop(0.80, 'rgba(20,23,25,0.86)');
  bez.addColorStop(0.92, 'rgba(9,11,12,0.55)');
  bez.addColorStop(1.00, 'rgba(4,6,7,0.0)');
  g.fillStyle = bez; g.beginPath(); g.arc(cx, cy, R + bezelW, 0, Math.PI * 2); g.fill();
  // 眼罩环上的克制高光（左上受光、右下微反）+ 细槽
  ringStroke(R + bezelW * 0.26, Math.max(1.4, R * 0.0085), 'rgba(154,166,170,0.26)', Math.PI * 0.80, Math.PI * 1.42);
  ringStroke(R + bezelW * 0.28, Math.max(1.2, R * 0.006), 'rgba(0,0,0,0.55)', -Math.PI * 0.34, -Math.PI * 0.02);
  ringStroke(R + bezelW * 0.56, Math.max(1.2, R * 0.005), 'rgba(0,0,0,0.42)', Math.PI * 0.62, Math.PI * 1.55);
  ringStroke(R + bezelW * 0.12, Math.max(1.0, R * 0.004), 'rgba(0,0,0,0.72)');
  ringStroke(R + 0.8, Math.max(1.6, R * 0.007), 'rgba(3,5,6,0.92)');

  // ---------- 2) 镜片内部：极轻边缘暗角 + 眼瞳视差软影 + 右下虚化枪身/手剪影 ----------
  g.save(); g.beginPath(); g.arc(cx, cy, R - 1.0, 0, Math.PI * 2); g.clip();
  const vg = g.createRadialGradient(cx, cy, R * 0.84, cx, cy, R * 1.004);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.74, 'rgba(1,3,5,0.02)'); vg.addColorStop(0.93, 'rgba(1,3,5,0.10)'); vg.addColorStop(1, 'rgba(0,0,0,0.30)');
  g.fillStyle = vg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  // 眼瞳视差软影（极淡，随呼吸微移）
  const shx = cx - swx * R * 2.0, shy = cy - swy * R * 2.0;
  const sg = g.createRadialGradient(shx, shy, R * 0.78, shx, shy, R * 1.08);
  sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(0.86, 'rgba(0,0,0,0)'); sg.addColorStop(0.96, 'rgba(0,0,0,0.10)'); sg.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = sg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  // 右下角虚化枪身 / 手套剪影（参考图右下深色虚化块；只压右下，不遮挡中心与分划）
  const blob = (bx, by, rx, ry, rot, a, r0 = 0.0, c0 = '12,16,15', c1 = '7,10,10') => {
    g.save(); g.translate(bx, by); g.rotate(rot);
    const lg = g.createRadialGradient(0, 0, r0, 0, 0, 1);
    lg.addColorStop(0, `rgba(${c0},${a})`); lg.addColorStop(0.55, `rgba(${c1},${a * 0.72})`); lg.addColorStop(1, `rgba(${c1},0)`);
    g.scale(rx, ry); g.fillStyle = lg; g.beginPath(); g.arc(0, 0, 1, 0, 6.2832); g.fill(); g.restore();
  };
  blob(cx + R * 0.62 + swx * R * 0.5, cy + R * 0.70 + swy * R * 0.5, R * 0.44, R * 0.19, -0.50, 0.62, 0.10, '8,11,11', '5,7,8');
  blob(cx + R * 0.40 + swx * R * 0.5, cy + R * 0.78 + swy * R * 0.5, R * 0.26, R * 0.15, -0.32, 0.44, 0.06, '24,27,23', '10,12,11');
  blob(cx + R * 0.82 + swx * R * 0.5, cy + R * 0.42 + swy * R * 0.5, R * 0.16, R * 0.34, 0.18, 0.40, 0.05, '7,10,10', '4,6,7');
  // 镜片内沿一线玻璃亮边
  ringStroke(R - Math.max(2.0, R * 0.008), Math.max(1.0, R * 0.0040), 'rgba(0,0,0,0.46)');
  ringStroke(R - Math.max(3.4, R * 0.012), Math.max(1.0, R * 0.0030), 'rgba(196,208,212,0.20)', Math.PI * 0.82, Math.PI * 1.44);
  ringStroke(R - Math.max(4.2, R * 0.015), Math.max(0.9, R * 0.0024), 'rgba(138,150,156,0.12)', -Math.PI * 0.30, -Math.PI * 0.02);
  g.restore();

  // ---------- 3) 分划板（1:1 参考图：细十字 + 均匀刻度 + 外缘粗黑柱/镂空菱形 + 下方稀疏密位点 + 中心极小橙点） ----------
  g.save(); g.beginPath(); g.arc(cx, cy, R - 1.6, 0, Math.PI * 2); g.clip();
  const ink = 'rgba(4,6,7,0.975)';
  const halo = 'rgba(226,230,224,0.17)';
  const thin = Math.max(1.25, R * 0.0036);
  const tickW = Math.max(1.1, R * 0.0034);
  const gap = Math.max(4.0, R * 0.0145);
  const step = R * 0.077;
  const drawLine = (x0, y0, x1, y1, lw, style) => { g.strokeStyle = style; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // 3a) 细十字（中心留极小空隙给橙点；横线延伸到粗柱内，竖线贯穿镜片）
  for (const lw of [thin + 1.1, thin]) {
    const st = lw > thin ? halo : ink;
    drawLine(cx - R, cy, cx - gap, cy, lw, st); drawLine(cx + gap, cy, cx + R, cy, lw, st);
    drawLine(cx, cy - R, cx, cy - gap, lw, st); drawLine(cx, cy + gap, cx, cy + R, lw, st);
  }
  // 3b) 均匀刻度（水平 ±；垂直上下，长度参考图一致）
  const tickHalfH = R * 0.0135, tickHalfW = R * 0.0125;
  for (let k = 1; k <= 10; k++) {
    for (const sgn of [-1, 1]) {
      const x = cx + sgn * step * k;
      if (Math.abs(x - cx) > R * 0.955) continue;
      // 粗柱覆盖区域不再重复画刻度（参考图刻度止于粗柱内侧）
      if (Math.abs(x - cx) > R * 0.70) continue;
      drawLine(x, cy - tickHalfH, x, cy + tickHalfH, tickW + 0.9, halo);
      drawLine(x, cy - tickHalfH, x, cy + tickHalfH, tickW, ink);
    }
  }
  for (let k = 1; k <= 10; k++) {
    for (const sgn of [-1, 1]) {
      const y = cy + sgn * step * k;
      if (Math.abs(y - cy) > R * 0.955) continue;
      drawLine(cx - tickHalfW, y, cx + tickHalfW, y, tickW + 0.9, halo);
      drawLine(cx - tickHalfW, y, cx + tickHalfW, y, tickW, ink);
    }
  }
  // 3c) 左右外缘粗黑导向柱（从镜片外沿到约 0.70R），向中心收尖 + 镂空菱形标记
  const postH = Math.max(8.0, R * 0.026);
  const postOuter = R * 0.975, postBodyEnd = R * 0.735, postTip = R * 0.690;
  for (const dir of [-1, 1]) {
    const xo = cx + dir * postOuter, xb = cx + dir * postBodyEnd, xt = cx + dir * postTip;
    g.save();
    g.fillStyle = halo;
    g.beginPath(); g.moveTo(xo, cy - postH * 0.5 - 1.0); g.lineTo(xb, cy - postH * 0.5 - 1.0); g.lineTo(xt, cy - postH * 0.22 - 1.0); g.lineTo(xt, cy + postH * 0.22 + 1.0); g.lineTo(xb, cy + postH * 0.5 + 1.0); g.lineTo(xo, cy + postH * 0.5 + 1.0); g.closePath(); g.fill();
    g.fillStyle = ink;
    g.beginPath(); g.moveTo(xo, cy - postH * 0.5); g.lineTo(xb, cy - postH * 0.5); g.lineTo(xt, cy - postH * 0.22); g.lineTo(xt, cy + postH * 0.22); g.lineTo(xb, cy + postH * 0.5); g.lineTo(xo, cy + postH * 0.5); g.closePath(); g.fill();
    g.restore();
    // 粗柱内端镂空菱形（destination-out 真透出镜后 8× 场景）
    const dx = cx + dir * (R * 0.705), dw = R * 0.021, dh = postH * 0.34;
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.moveTo(dx - dw, cy); g.lineTo(dx, cy - dh); g.lineTo(dx + dw, cy); g.lineTo(dx, cy + dh); g.closePath(); g.fillStyle = 'rgba(0,0,0,1)'; g.fill();
    g.restore();
    g.save(); g.strokeStyle = 'rgba(3,5,6,0.85)'; g.lineWidth = Math.max(0.9, R * 0.0026); g.beginPath(); g.moveTo(dx - dw, cy); g.lineTo(dx, cy - dh); g.lineTo(dx + dw, cy); g.lineTo(dx, cy + dh); g.closePath(); g.stroke(); g.restore();
  }
  // 3d) 下方稀疏密位点阵（与刻度间距对齐；每行向两侧略展开；隔行含小菱形点，贴合参考图）
  const dotR = Math.max(1.2, R * 0.0034);
  const dot = (x, y, r = dotR, diamond = false) => {
    for (const pass of [0, 1]) {
      g.fillStyle = pass ? ink : halo; const rr = r + (pass ? 0 : 0.6);
      g.beginPath();
      if (diamond) { g.moveTo(x, y - rr * 1.35); g.lineTo(x + rr * 1.35, y); g.lineTo(x, y + rr * 1.35); g.lineTo(x - rr * 1.35, y); g.closePath(); }
      else g.arc(x, y, rr, 0, 6.2832);
      g.fill();
    }
  };
  for (let row = 1; row <= 4; row++) {
    const y = cy + row * step;
    const maxJ = row === 1 ? 2 : (row === 2 ? 3 : 4);
    for (let j = -maxJ; j <= maxJ; j++) {
      if (Math.abs(j) * step > R * 0.62) continue;
      // 中轴下方已由竖线刻度覆盖；两侧密位点避开刻度交叉点
      if (j === 0 && row <= 4) continue;
      // 上方列稀疏：row1 仅 ±1,±2；row2 仅 ±1,±2,±3 且与刻度线纵坐标错开半格
      const xx = cx + j * step + (row % 2 === 1 ? 0 : step * 0.5);
      const isDia = (Math.abs(j) === 2 && row === 1) || (Math.abs(j) === 3 && row === 3) || (Math.abs(j) === 4 && row === 4);
      dot(xx, y, dotR * (row >= 3 ? 0.92 : 1), isDia);
    }
  }
  // 3e) 中心极小琥珀橙点（克制微光 + 极小亮核，尺寸贴近参考图 4–6px）
  const gr = Math.max(4.2, R * 0.011), glow = g.createRadialGradient(cx, cy, 0, cx, cy, gr);
  glow.addColorStop(0, 'rgba(255,150,52,0.62)'); glow.addColorStop(0.38, 'rgba(255,118,32,0.16)'); glow.addColorStop(1, 'rgba(255,100,24,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, gr, 0, 6.2832); g.fill();
  g.fillStyle = 'rgba(255,146,46,0.985)'; g.beginPath(); g.arc(cx, cy, Math.max(1.5, R * 0.0042), 0, 6.2832); g.fill();
  g.fillStyle = 'rgba(255,236,208,0.95)'; g.beginPath(); g.arc(cx, cy, Math.max(0.65, R * 0.0016), 0, 6.2832); g.fill();
  g.restore();
  // 不再绘制模式文字（正版开镜 UI 无此字样）
}
function drawScopeReticle(Rold) {
  // 真实画中画：与经典模式共用同一套立体目镜 + 军规密位分划
  drawScopeOpticalOverlay(performance.now(), 'pip');
}
function drawScopeReticleClassic(now) {
  drawScopeOpticalOverlay(now, 'classic');
}

function updateScopeView(now) {
  if (!vmCam) initScopeSystem();
  const mode = settings.scopeMode === 'pip' ? 'pip' : 'classic';
  const active = gameState === 'playing' && weapons && weapons.scoped && weapons.activeId === 'ax338' && playerModel && playerModel.root.visible && !playerModel.sprinting;
  const hideAll = () => {
    scopeActiveNow = false;
    if (scopeReticleCv) scopeReticleCv.style.display = 'none';
    if (scopeBlurRing) scopeBlurRing.classList.remove('on');
    document.body.classList.remove('scope-classic');
  };
  if (!active) { hideAll(); window.__scopeDebug = { active: false, mode }; return false; }
  const gun = playerModel.guns && playerModel.guns['ax338'];
  if (!gun || !gun.pivot.visible) { hideAll(); window.__scopeDebug = { active: false, mode }; return false; }
  scopeActiveNow = true;
  const def = gun.def, baseFov = (settings.fov || 78);
  const zoom = Math.max(4, Math.min(12, def.scopeZoom || 8));
  const optFov = 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) / zoom) * 180 / Math.PI;
  camera.updateMatrixWorld(true);
  if (mode === 'classic') {
    // 经典全屏缩放：主相机 FOV 已由 updateCamera 同步缩到 optFov；不渲染 PIP RT，不新建任何 RenderTarget
    if (scopeBlurRing) scopeBlurRing.classList.remove('on'); // 经典模式镜外散景由 WebGL 28-tap 着色器完成
    document.body.classList.add('scope-classic');
    const _sg = _scopeGeom(window.innerWidth, window.innerHeight);
    if (scopeBlurRing) scopeBlurRing.style.setProperty('--sr', _sg.R.toFixed(1) + 'px');
    if (scopeReticleCv) { if (scopeReticleCv.style.display !== 'block') scopeReticleCv.style.display = 'block'; drawScopeReticleClassic(now); }
    window.__scopeDebug = { active: true, mode: 'classic', fovMain: +camera.fov.toFixed(3), opticalFov: +optFov.toFixed(3), zoom, baseFov,
      overlays: 'classicFullscreenZoom+3D eyepiece+28tap bokehBlur+barrel+chromatic+opticalVignette+mildot', lensR: +(_scopeLensR || window.innerHeight * 0.75).toFixed(1), near: camera.near };
    return 'classic';
  }
  // 真实画中画：镜外保持 1× 不放大 + 真实背景散景模糊，镜内 8× 光学视场 + 同一套立体目镜/军规密位分划
  const _pg = _scopeGeom(window.innerWidth, window.innerHeight);
  updateScopeAlphaMask(window.innerWidth / Math.max(1, window.innerHeight), _pg.R / Math.max(1, window.innerHeight));
  if (scopeBlurRing) { scopeBlurRing.style.setProperty('--sr', _pg.R.toFixed(1) + 'px'); scopeBlurRing.classList.add('on'); }
  document.body.classList.remove('scope-classic');
  if (vmCam) {
    vmCam.position.copy(camera.position); vmCam.quaternion.copy(camera.quaternion);
    vmCam.aspect = camera.aspect; vmCam.fov = 46; vmCam.near = Math.max(0.06, camera.near); vmCam.far = 40;
    vmCam.updateProjectionMatrix(); vmCam.updateMatrixWorld(true); vmCam.matrixWorldInverse.copy(vmCam.matrixWorld).invert();
  }
  if (scopeCam) {
    scopeCam.position.copy(camera.position); scopeCam.quaternion.copy(camera.quaternion);
    scopeCam.aspect = camera.aspect; scopeCam.fov = optFov; scopeCam.near = camera.near; scopeCam.far = camera.far * 4;
    scopeCam.updateProjectionMatrix(); scopeCam.updateMatrixWorld(true); scopeCam.matrixWorldInverse.copy(scopeCam.matrixWorld).invert();
  }
  if (scopeReticleCv) { if (scopeReticleCv.style.display !== 'block') scopeReticleCv.style.display = 'block'; drawScopeReticle(_pg.R); }
  window.__scopeDebug = { active: true, mode: 'pip', fovMain: +camera.fov.toFixed(3), opticalFov: +optFov.toFixed(3), zoom, baseFov, overlays: 'pictureInPictureBigLens+1xPeriphery+8xLensWorld+unzoomedGunOutside+same3DEyepiece+mildot+cssBokehPeriphery', lensR: +(_scopeLensR || _pg.R).toFixed(1), near: camera.near };
  return 'pip';
}

function resize() {
  const w = Math.max(2, window.innerWidth), h = Math.max(2, window.innerHeight);
  renderer.setSize(w, h, false);
  if (world && world.setViewportH) world.setViewportH(renderer.domElement.height);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  weapons.resize(w / h);
  if (composer) {
    const pr = renderer.getPixelRatio();
    if (Math.abs((composer._pixelRatio || 1) - pr) > 1e-4) composer.setPixelRatio(pr);
    composer.setSize(w, h);
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) { const dt = rt.depthTexture; if (dt) { dt.image.width = rt.width; dt.image.height = rt.height; } }
  }
  if (dofPass) {
    const pr = renderer.getPixelRatio();
    dofPass.uniforms.uRes.value.set(Math.round(w * pr), Math.round(h * pr));
    dofPass.uniforms.uMaxBlur.value = dofStrongOn() ? 16.0 : 6.0; // BUILD 66：基础弥散圈从 8.5 收敛到 6.0，叠加低 strength 只做克制氛围柔化
  }
  if (bloomPass) bloomPass.resolution.set(w, h);
  if (ssaoPass) ssaoPass.uniforms.res.value.set(composer ? composer.renderTarget1.width : w, composer ? composer.renderTarget1.height : h);
  if (ssrPass) ssrPass.uniforms.res.value.set(composer ? composer.renderTarget1.width : w, composer ? composer.renderTarget1.height : h);
  if (raysPass) raysPass.uniforms.aspect.value = w / h;
  if (gradePass) gradePass.uniforms.res.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  updateStickGeometry();
}

function applyQuality() {
  const q = settings.quality;
  const cine = q === 'cinematic', high = q === 'high', med = q === 'medium', low = q === 'low';
  // 电影档位：不计代价，桌面 1.5x 起步超采样（DPR≥2 时 2.0），移动端 2.5；高清/均衡沿用原参数
  const dprCap = cine
    ? (IS_TOUCH ? 2.5 : 2.0)
    : (IS_TOUCH ? (high ? 2.5 : med ? 1.75 : 1.25) : (high ? 1.6 : med ? 1.0 : 0.72));
  if (baseRT) {
    const wantMsaa = renderer.capabilities.isWebGL2 && (cine || IS_TOUCH) ? Math.max(0, Math.min(4, renderer.capabilities.maxSamples || 0)) : 0;
    if ((baseRT.samples | 0) !== wantMsaa) { baseRT.samples = wantMsaa; if (baseRT.dispose) baseRT.dispose(); }
  }
  const nativeDpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(cine && !IS_TOUCH ? Math.max(1.5, Math.min(nativeDpr, dprCap)) : Math.min(nativeDpr, dprCap));
  if (composer) composer.setPixelRatio(renderer.getPixelRatio());
  if (world) world.setQuality(q);
  const shadowOn = q === 'cinematic' ? true : (settings.shadow && q !== 'low');
  if (world) world.sun.castShadow = shadowOn;
  renderer.shadowMap.enabled = shadowOn;
  if (bloomPass) {
    bloomPass.enabled = q === 'cinematic' ? true : (settings.bloom && q !== 'low');
    // BUILD 59：收敛 Bloom 溢出——降低强度/半径、提高阈值，避免枪口火光与湿面高光瞬间过曝泛白
    if (cine) { bloomPass.strength = 0.105; bloomPass.radius = 0.42; bloomPass.threshold = 1.02; }
    else if (high) { bloomPass.strength = 0.085; bloomPass.radius = 0.40; bloomPass.threshold = 1.03; }
    else { bloomPass.strength = 0.065; bloomPass.radius = 0.38; bloomPass.threshold = 1.05; }
  }
  if (ssrPass) {
    ssrPass.enabled = q !== 'low';
    ssrPass.uniforms.ssrSteps.value = cine ? (IS_TOUCH ? 24 : 32) : (high ? (IS_TOUCH ? 16 : 22) : (IS_TOUCH ? 10 : 14));
    ssrPass.uniforms.ssrStrength.value = cine ? 1.0 : (high ? 0.80 : 0.66);
    ssrPass.uniforms.intensity.value = cine ? 1.12 : (high ? 1.0 : 0.96);
    ssrPass.uniforms.radius.value = cine ? 1.04 : 0.95;
    ssrPass.uniforms.cine.value = cine ? 1.0 : (high ? 0.35 : 0.0);
    if (world && world.ssrMaskHalf) ssrPass.uniforms.ssrMaskHalf.value = world.ssrMaskHalf;
  }
  if (gradePass) {
    gradePass.uniforms.grain.value = settings.grain || cine ? 1 : 0.15;
    gradePass.uniforms.cine.value = cine ? 1.0 : (high ? 0.30 : 0.0);
    gradePass.uniforms.vig.value = cine ? 0.54 : 0.46;
    gradePass.uniforms.warm.value = 1.0;
  }
  if (dofPass) dofApplyUniforms(); // BUILD 66：景深强度统一由 dofEffectiveStrength() 计算（默认低强度 + 滑块 + ADS 自动关）
  composerOn = q !== 'low' || DOF_FORCE;
  resize();
}

window.addEventListener('resize', () => { checkRotateHint(); resize(); });

// ============================================================
//  游戏状态
// ============================================================
let gameState = 'loading'; // loading | menu | playing | paused | levelup | dead
const player = {
  x: 0, y: 0.05, z: 95, yaw: 0, pitch: 0, vx: 0, vz: 0, vy: 0, onGround: true,
  crouch: 0, hp: 100, maxHp: 100, dashT: 0, dashX: 0, dashZ: 0, invuln: 0,
  bobPhase: 0, speedNow: 0, stepAcc: 0, landDip: 0,
};
const combat = {
  clock: 0, weaponId: 'k50', owned: { k50: true, mp9: false, m890: false, vx47: false, ax338: false, aa12: false },
  loadout: ['k50'],
  levels: { k50: 1, mp9: 1, m890: 1, vx47: 1, ax338: 1, aa12: 1 },
  ammo: {}, ammoByWeaponId: {}, nextShotAt: 0, lastShotAt: -10, reload: null, equipLock: 0, semiLatch: false, bloom: 0,
  recoilDebt: 0, reloadSfx: 0, recSpring: { y: 0, yv: 0, x: 0, xv: 0 },
  skills: { dash: { unlocked: false, lvl: 1 }, pulse: { unlocked: false, lvl: 1 }, focus: { unlocked: false, lvl: 1 }, overload: { unlocked: false, lvl: 1 } },
  drone: { unlocked: false, lvl: 1, deployed: true },
  cds: { dash: 0, pulse: 0, focus: 0, overload: 0 },
  focusT: 0, overT: 0,
  perks: { dmg: 0, crit: 0, maxHp: 0, armor: 0, speed: 0, reload: 0, cd: 0, mag: 0, drone: 0, skillDmg: 0, lifesteal: 0 },
  level: 1, xp: 0, xpNeed: 40, upgradePoints: 0, kills: 0,
  wave: 0, waveState: 'idle', waveTimer: 0, waveClearCue: 0, act1WaveClearCue: 0, pendingLevelUps: [], roundKills: 0,
  adsHeld: false, sprinting: false, scopeShown: false,
  boltAction: null,
};
// ============================================================
//  玩家进度存档（v33）：等级 / 经验 / 强化点 / 解锁 / 改装等级 / 技能 / 浮游炮 / 强化卡 / 当前武器
//  键位、触控布局、准星、灵敏度等由 settings.js 单独保存在 blacksite_v3_settings
// ============================================================
const SAVE_KEY = 'blacksite_v3_save_v1';
let progressLoaded = false;
function defaultProgress() {
  const owned = {}, levels = {}, skills = {};
  for (const id of WEAPON_ORDER) { owned[id] = id === 'k50'; levels[id] = 1; }
  for (const k of SKILL_KEYS) skills[k] = { unlocked: false, lvl: 1 };
  const perks = {};
  for (const p of PERKS) perks[p.key] = 0;
  return { level: 1, xp: 0, xpNeed: 40, upgradePoints: 0, kills: 0, owned, levels, skills, drone: { unlocked: false, lvl: 1, deployed: true }, perks, weaponId: 'k50', pendingLevelUps: [] };
}
function loadProgress() {
  const base = defaultProgress();
  try {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return base;
    const d = JSON.parse(raw); if (!d || typeof d !== 'object') return base;
    const num = (v, a, b, def) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : def;
    base.level = Math.round(num(d.level, 1, 9999, 1));
    base.xp = Math.round(num(d.xp, 0, 1e9, 0));
    base.xpNeed = Math.round(num(d.xpNeed, 40, 1e6, 40 + (base.level - 1) * 30));
    base.upgradePoints = Math.round(num(d.upgradePoints, 0, 9999, 0));
    base.kills = Math.round(num(d.kills, 0, 1e9, 0));
    if (d.owned && typeof d.owned === 'object') for (const id of WEAPON_ORDER) if (d.owned[id] === true) base.owned[id] = true;
    base.owned.k50 = true;
    if (d.levels && typeof d.levels === 'object') for (const id of WEAPON_ORDER) base.levels[id] = Math.round(num(d.levels[id], 1, 5, 1));
    if (d.skills && typeof d.skills === 'object') for (const k of SKILL_KEYS) {
      const sk = d.skills[k]; if (sk && typeof sk === 'object') { base.skills[k].unlocked = sk.unlocked === true; base.skills[k].lvl = Math.round(num(sk.lvl, 1, 5, 1)); }
    }
    if (d.drone && typeof d.drone === 'object') { base.drone.unlocked = d.drone.unlocked === true; base.drone.lvl = Math.round(num(d.drone.lvl, 1, 5, 1)); base.drone.deployed = d.drone.deployed !== false; }
    if (d.perks && typeof d.perks === 'object') for (const p of PERKS) base.perks[p.key] = Math.round(num(d.perks[p.key], 0, 99, 0));
    if (typeof d.weaponId === 'string' && WEAPON_ORDER.includes(d.weaponId) && base.owned[d.weaponId]) base.weaponId = d.weaponId;
    if (Array.isArray(d.pendingLevelUps)) base.pendingLevelUps = d.pendingLevelUps.filter(n => Number.isFinite(+n)).map(n => Math.round(+n)).slice(0, 30);
    return base;
  } catch (e) { console.warn('progress load fail', e); return base; }
}
function saveProgress() {
  if (!progressLoaded) return false;
  if (world && world.mode === 'act1') return false; // BUILD 68：Act1 不改写 BUILD 67.9 存档字段（旧永久成长完整保留）
  try {
    const data = {
      v: 1, savedAt: Date.now(), level: combat.level, xp: combat.xp, xpNeed: combat.xpNeed, upgradePoints: combat.upgradePoints, kills: combat.kills,
      owned: { ...combat.owned }, levels: { ...combat.levels },
      skills: Object.fromEntries(SKILL_KEYS.map(k => [k, { unlocked: !!combat.skills[k].unlocked, lvl: combat.skills[k].lvl }])),
      drone: { unlocked: !!combat.drone.unlocked, lvl: combat.drone.lvl, deployed: combat.drone.deployed !== false },
      perks: { ...combat.perks }, weaponId: combat.weaponId, pendingLevelUps: [...(combat.pendingLevelUps || [])],
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (e) { return false; }
}
const lookDelta = { x: 0, y: 0 };
let shake = 0, dmgFlash = 0, fovKick = 0, menuT = 0;
let rebind = null, editingLayout = false, pauseOpenedFrom = 'playing';
let deathEl = null;

// ============================================================
//  输入系统
// ============================================================
const input = {
  down: new Set(), pressed: new Set(), mouseDown: new Set(),
  touchHeld: new Map(), // pointerId -> action
  mx: 0, my: 0, stickId: null, stickActive: false, lx: 0, ly: 0,
  look: null, // {id, x, y}
  locked: false, lockFailed: false, lockReqAt: 0, lockReqGesture: false, skipMouse: 0, wheelAt: 0,
  gyroLast: null, gyroEvents: 0,
};

function actionDown(act) {
  const codes = [settings.keys[act], settings.keys2 && settings.keys2[act]];
  for (const code of codes) {
    if (!code) continue;
    if (code.startsWith('Mouse')) { if (input.mouseDown.has(+code.slice(5))) return true; }
    else if (input.down.has(code)) return true;
  }
  for (const a of input.touchHeld.values()) if (a === act) return true;
  return false;
}
function keyShortDual(act) {
  const a = keyShort(settings.keys[act]), b = settings.keys2 && settings.keys2[act] ? keyShort(settings.keys2[act]) : '';
  return b ? a + '/' + b : a;
}
function actionPressed(act) { return input.pressed.has(act); }
function pressAction(act) { input.pressed.add(act); }

// 键位代码 → 动作集合
function actionsForCode(code) { const out = []; for (const a of ACTIONS) if (actionHasCode(settings, a.id, code)) out.push(a.id); return out; }

window.addEventListener('keydown', (e) => {
  if (rebind) return; // 由捕获阶段的重绑监听处理
  if (e.repeat) { if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); return; }
  const acts = actionsForCode(e.code);
  if (acts.length) {
    input.down.add(e.code);
    if (gameState === 'playing') for (const a of acts) pressAction(a);
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
  }
  // 调试 / 便捷：未绑定时也允许 Esc 暂停
  if (e.code === 'Escape' && gameState === 'playing' && !input.locked && !editingLayout) openPause();
});
window.addEventListener('keyup', (e) => { input.down.delete(e.code); });

// ---- 指针锁定（失败时自动回退为相对位移视角，不会卡死） ----
function requestLock(fromGesture = false) {
  if (IS_TOUCH || params.get('nolock') || input.locked) return;
  if (input.lockFailed && !fromGesture) return;
  if (!canvas.requestPointerLock) { input.lockFailed = true; return; }
  if (fromGesture) input.lockFailed = false;
  input.lockReqGesture = fromGesture;
  try {
    input.lockReqAt = performance.now();
    const p = canvas.requestPointerLock();
    if (p && p.then) p.then(() => { input.lockReqAt = 0; input.lockReqGesture = false; }).catch(() => { if (fromGesture) input.lockFailed = true; input.lockReqAt = 0; input.lockReqGesture = false; });
    else input.lockReqAt = 0; // 旧式同步 API：结果由 pointerlockchange / pointerlockerror 决定
  } catch (err) { if (fromGesture) input.lockFailed = true; input.lockReqGesture = false; }
}
// ---- 鼠标 ----
const gameArea = $('app');
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
gameArea.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('mousedown', (e) => {
  if (rebind) return;
  const onCanvas = e.target === canvas || input.locked || (e.target.id === 'lookZone');
  if (!onCanvas) return;
  if (e.button === 0 && gameState === 'playing' && !IS_TOUCH && !input.locked && !params.get('nolock')) {
    // 点击画面 → 进入指针锁定（带用户手势；若被拒绝则自动回退为相对位移视角）
    requestLock(true);
  }
  input.mouseDown.add(e.button);
  for (const a of actionsForCode('Mouse' + e.button)) pressAction(a);
});
document.addEventListener('mouseup', (e) => {
  if (rebind) return;
  input.mouseDown.delete(e.button);
});
document.addEventListener('pointerlockchange', () => {
  input.locked = document.pointerLockElement === canvas;
  input.mouseDown.clear();
  if (input.locked) {
    // ★ 修复镜头跳边：重新锁定后丢弃最初几个可能带有异常 movementX/Y 的事件
    input.skipMouse = 3;
  } else if (gameState === 'playing' && !IS_TOUCH && pauseOpenedFrom !== 'none') {
    // 退出指针锁定（如按 Esc）→ 自动暂停
    openPause();
  }
});
document.addEventListener('pointerlockerror', () => {
  input.locked = false;
  // 只有用户手势触发的锁定真正被拒绝（受限 iframe / 权限策略 / 旧 WebView）才回退为 unlocked 相对位移模式；
  // 键盘恢复（如 Esc）没有用户手势时浏览器会拒绝锁定，不能因此永久封死后续点击锁定
  if (input.lockReqGesture) input.lockFailed = true;
  input.lockReqAt = 0; input.lockReqGesture = false;
});
document.addEventListener('mousemove', (e) => {
  if (rebind) return;
  if (gameState !== 'playing' || IS_TOUCH) return;
  if (!input.locked) {
    // 回退模式（指针锁定不可用）：同样只用相对位移增量；光标到屏幕边缘只会停住，绝不跳视角
    if (!input.lockFailed) return;
    let dx = e.movementX || 0, dy = e.movementY || 0;
    if (!isFinite(dx) || !isFinite(dy)) return;
    if (Math.abs(dx) > 220 || Math.abs(dy) > 220) return;
    if (e.target && e.target !== canvas && e.target.id !== 'app') return;
    applyLookDelta(dx, dy, settings.sensMouse, false);
    return;
  }
  if (input.skipMouse > 0) { input.skipMouse--; return; }
  let dx = e.movementX || 0, dy = e.movementY || 0;
  // ★ 修复镜头跳边：忽略异常大的位移尖峰（鼠标移到屏幕/窗口边界时浏览器偶发的巨幅 movement 值）
  if (!isFinite(dx) || !isFinite(dy)) return;
  if (Math.abs(dx) > 220 || Math.abs(dy) > 220) return;
  // 额外保险：如果连续两次方向相反且幅度巨大，仍按尖峰过滤
  applyLookDelta(dx, dy, settings.sensMouse, false);
});
document.addEventListener('wheel', (e) => {
  if (gameState !== 'playing' || rebind) return;
  const now = performance.now(); if (now - input.wheelAt < 130) return; input.wheelAt = now;
  cycleWeapon(e.deltaY > 0 ? 1 : -1);
}, { passive: true });

function applyLookDelta(dx, dy, sens, isTouch) {
  if (gameState !== 'playing') return;
  const adsMul = lerp(1, settings.sensAds, weapons.adsBlend);
  const k = (isTouch ? 0.0040 : 0.0021) * sens * adsMul;
  player.yaw -= dx * k;
  player.pitch -= dy * k * (settings.invertY ? -1 : 1);
  player.pitch = clamp(player.pitch, -1.45, 1.45);
  // 累计到武器摆动（限幅避免卡顿时甩枪过大）
  lookDelta.x = clamp(lookDelta.x + dx, -90, 90);
  lookDelta.y = clamp(lookDelta.y + dy, -90, 90);
}

// ---- 陀螺仪 ----
function onDeviceOrientation(e) {
  if (!settings.gyro || gameState !== 'playing' || e.beta == null || e.gamma == null) { input.gyroLast = null; return; }
  const cur = { beta: e.beta, gamma: e.gamma };
  if (!input.gyroLast) { input.gyroLast = cur; return; }
  const dB = normDeg(cur.beta - input.gyroLast.beta), dG = normDeg(cur.gamma - input.gyroLast.gamma);
  input.gyroLast = cur;
  if (Math.abs(dB) > 55 || Math.abs(dG) > 55) return; // 过滤传感器跳变
  input.gyroEvents++;
  const ang = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
  let yawD, pitchD;
  if (ang === 90) { yawD = dB; pitchD = -dG; }
  else if (ang === 270 || ang === -90) { yawD = -dB; pitchD = dG; }
  else if (ang === 180) { yawD = -dG; pitchD = -dB; }
  else { yawD = dG; pitchD = dB; }
  const gs = 0.022 * settings.gyroSens * lerp(1, settings.sensAds, weapons.adsBlend);
  player.yaw -= yawD * gs;
  // BUILD 67.9：陀螺仪默认方向翻转（原 Y 轴相反）；「陀螺仪反转 Y 轴」开关独立于鼠标反转 Y，可再次反向并持久化
  player.pitch += pitchD * gs * 0.85 * (settings.gyroInvertY ? -1 : 1);
  player.pitch = clamp(player.pitch, -1.45, 1.45);
}
window.addEventListener('deviceorientation', onDeviceOrientation);

// ---- 重绑捕获 ----
window.addEventListener('keydown', (e) => {
  if (!rebind) return;
  e.preventDefault(); e.stopPropagation();
  if (e.code === 'Escape') { cancelRebind(); return; }
  finishRebind(e.code);
}, true);
window.addEventListener('mousedown', (e) => {
  if (!rebind) return;
  e.preventDefault(); e.stopPropagation();
  finishRebind('Mouse' + e.button);
}, true);
function slotKeyLabel(action, slot) { return keyLabel(slot === 1 ? (settings.keys2 && settings.keys2[action]) : settings.keys[action]); }
function cancelRebind() { if (rebind) { rebind.el.classList.remove('listening'); rebind.el.textContent = slotKeyLabel(rebind.action, rebind.slot || 0); rebind = null; } }
function finishRebind(code) {
  const r = rebind; if (!r) return; rebind = null; r.el.classList.remove('listening');
  // BUILD 67：按键冲突校验 —— 已被其他动作（主键或副键）占用的按键拒绝绑定并提示，不静默抢走其他动作的键位
  let conflict = null;
  if (code) for (const a of ACTIONS) { if (a.id === r.action) continue; if (actionHasCode(settings, a.id, code)) { conflict = a; break; } }
  if (conflict) {
    r.el.textContent = slotKeyLabel(r.action, r.slot || 0);
    showToast(`按键冲突：${keyLabel(code)} 已被「${conflict.n}」占用，请先清除该绑定或换一个按键`);
    audio.mech('deny');
    return;
  }
  bindAction(settings, r.action, code, r.slot || 0);
  saveSettings(settings);
  buildKeyList();
  refreshWeaponBar();
  refreshSkillKeys();
  renderTouchList();
  updateTouchButtons();
  audio.mech('ui');
  showToast(`「${(ACTIONS.find(a => a.id === r.action) || {}).n}」${r.slot === 1 ? '副键' : '主键'}已绑定为 ${keyLabel(code)}`);
}

// ---- 触控：摇杆 & 视角 ----
const stickZone = $('stickZone'), stickKnob = $('stickKnob'), lookZone = $('lookZone');
let stickRadius = 58;
function updateStickGeometry() {
  const base = 132 * settings.touch.stickSize;
  stickZone.style.width = base + 'px'; stickZone.style.height = base + 'px';
  stickRadius = base * 0.42;
}
stickZone.addEventListener('pointerdown', (e) => {
  if (editingLayout || gameState !== 'playing') return;
  e.preventDefault(); e.stopPropagation();
  input.stickId = e.pointerId; input.stickActive = true;
  try { stickZone.setPointerCapture(e.pointerId); } catch (err) { }
  updateStickFromEvent(e);
});
stickZone.addEventListener('pointermove', (e) => { if (e.pointerId === input.stickId) { e.preventDefault(); updateStickFromEvent(e); } });
function endStick(e) {
  if (e.pointerId !== input.stickId) return;
  input.stickId = null; input.stickActive = false; input.mx = 0; input.my = 0;
  stickKnob.style.transform = 'translate(0px,0px)'; stickKnob.classList.add('off');
}
stickZone.addEventListener('pointerup', endStick);
stickZone.addEventListener('pointercancel', endStick);
stickZone.addEventListener('lostpointercapture', endStick);
function updateStickFromEvent(e) {
  const r = stickZone.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const d = Math.hypot(dx, dy); const max = r.width * 0.36;
  if (d > max) { dx = dx / d * max; dy = dy / d * max; }
  stickKnob.style.transform = `translate(${dx}px,${dy}px)`; stickKnob.classList.remove('off');
  const nx = dx / max, ny = dy / max; const mag = Math.hypot(nx, ny);
  if (mag < 0.14) { input.mx = 0; input.my = 0; } else {
    const s = Math.min(1, (mag - 0.14) / 0.82) / mag; // 去死区并归一
    input.mx = nx * s; input.my = -ny * s;
  }
}
// 全屏视角拖拽：playing 状态下除左下摇杆外的任何触点（包括按住开火/换弹/跳跃/切枪/技能等所有按键时）
// 滑动都能转动视角，按键保持按下状态不中断；桌面鼠标仍走指针锁定，不受影响
const lookPtrs = new Map(); // pointerId -> { x, y }
window.addEventListener('pointerdown', (e) => {
  if (editingLayout || gameState !== 'playing') return;
  if (e.pointerType !== 'touch' && !IS_TOUCH) return;
  const t = e.target;
  if (t && t.closest && t.closest('#stickZone')) return;
  lookPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
}, true);
window.addEventListener('pointermove', (e) => {
  const p = lookPtrs.get(e.pointerId); if (!p) return;
  if (gameState !== 'playing' || editingLayout) { lookPtrs.delete(e.pointerId); return; }
  let dx = e.clientX - p.x, dy = e.clientY - p.y;
  dx = clamp(dx, -140, 140); dy = clamp(dy, -140, 140);
  p.x = e.clientX; p.y = e.clientY;
  if (dx || dy) applyLookDelta(dx, dy, settings.sensTouch, true);
}, true);
const endLookPtr = (e) => { lookPtrs.delete(e.pointerId); };
window.addEventListener('pointerup', endLookPtr, true);
window.addEventListener('pointercancel', endLookPtr, true);
window.addEventListener('lostpointercapture', endLookPtr, true);
window.addEventListener('blur', () => {
  input.down.clear(); input.mouseDown.clear();
  input.touchHeld.clear(); input.stickId = null; input.stickActive = false; input.mx = 0; input.my = 0; input.look = null; lookPtrs.clear();
  stickKnob.style.transform = 'translate(0,0)'; resetTouchPressVisual();
});

// ============================================================
//  玩家物理（胶囊 vs AABB · 台阶可上 · 桥面 / 楼梯 / 屋顶可站）
// ============================================================
const P_R = 0.42, P_STEP = 0.46;
function playerHeight() { return lerp(1.8, 1.25, player.crouch); }
function groundYAt(x, z, r, maxTop) {
  let best = 0.05; const cols = world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.y1 > maxTop + 0.001 || c.y1 <= best) continue;
    if (colliderOverlapCircle(c, x, z, r)) best = c.y1;
  }
  return best;
}

// BUILD 68.5：废弃港务办公区失足坠海 → 黑屏 0.6s → 保留坠落前血量传送回 2 号防雨补给走廊入口（保命底线 25HP，杜绝跳崖白嫖满血）
const abyssFall = { active: false, t: 0, count: 0, last: null };
let abyssEl = null;
function abyssOverlay() {
  if (!abyssEl) {
    abyssEl = document.createElement('div'); abyssEl.id = 'abyssBlackout';
    abyssEl.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:9998;transition:opacity .08s linear';
    document.body.appendChild(abyssEl);
  }
  return abyssEl;
}
function triggerAbyssFall() {
  abyssFall.active = true; abyssFall.t = 0; abyssFall.count++;
  abyssFall.last = { fromX: +player.x.toFixed(2), fromZ: +player.z.toFixed(2), at: +combat.clock.toFixed(2), hpBefore: Math.round(player.hp) };
  player.vx = 0; player.vz = 0; player.vy = 0; player.dashT = 0;
  const ov = abyssOverlay(); ov.style.opacity = '1';
  window.__abyssDebug = { active: true, t: 0, blackoutSec: 0.6, fellCount: abyssFall.count, last: abyssFall.last, overlayOpacity: ov.style.opacity };
}
function updateAbyssFall(dt) {
  if (!abyssFall.active) return false;
  abyssFall.t += dt;
  player.vx = 0; player.vz = 0; player.speedNow = 0;
  const ov = abyssOverlay(); ov.style.opacity = '1';
  if (abyssFall.t >= 0.6) {
    const sp = (world && world.abyssRespawn) || { x: 0, y: 0.05, z: 276.2, yaw: Math.PI };
    player.x = sp.x; player.y = sp.y; player.z = sp.z; player.vx = 0; player.vy = 0; player.vz = 0;
    player.yaw = Number.isFinite(sp.yaw) ? sp.yaw : Math.PI; player.pitch = 0; player.onGround = true; player.dashT = 0;
    const hpFloor = Math.min(25, player.maxHp || 100);
    const hpBefore = Number.isFinite(abyssFall.last && abyssFall.last.hpBefore) ? abyssFall.last.hpBefore : player.hp;
    player.hp = Math.min(player.maxHp || 100, Math.max(hpFloor, hpBefore));
    player.invuln = Math.max(player.invuln || 0, 1.2);
    abyssFall.active = false; ov.style.opacity = '0';
    window.__abyssDebug = { active: false, t: 0.6, blackoutSec: 0.6, fellCount: abyssFall.count, last: abyssFall.last, policy: 'retain_hp_floor25', hpBefore, hpFloor, hpAfter: Math.round(player.hp), respawn: { x: player.x, y: player.y, z: player.z, yaw: +player.yaw.toFixed(2), hp: Math.round(player.hp) }, overlayOpacity: ov.style.opacity };
  }
  return true;
}
// BUILD 68.6：runGraph 右门选择 → 0.55s 黑屏节点跃迁（冻结移动，落点 mod2 入口；保留血量）
const rgPortal = { active: false, t: 0, dur: 0.55, last: null };
let rgPortalEl = null;
function rgPortalOverlay() {
  if (!rgPortalEl) {
    rgPortalEl = document.createElement('div'); rgPortalEl.id = 'runGraphPortalBlackout';
    rgPortalEl.style.cssText = 'position:fixed;inset:0;background:#03070a;opacity:0;pointer-events:none;z-index:9997;transition:opacity .10s linear';
    document.body.appendChild(rgPortalEl);
  }
  return rgPortalEl;
}
function resetRgPortal() {
  rgPortal.active = false; rgPortal.t = 0; rgPortal.last = null;
  if (rgPortalEl) rgPortalEl.style.opacity = '0';
  window.__runGraphPortal = { active: false, t: 0, blackoutSec: 0.55, teleported: false, last: null };
}
function startRunGraphPortal(data) {
  if (!data) return false;
  const fromX = +player.x.toFixed(2), fromZ = +player.z.toFixed(2);
  const hpBefore = Math.round(player.hp);
  player.x = data.x; player.y = data.y; player.z = data.z; player.vx = 0; player.vy = 0; player.vz = 0;
  player.yaw = Number.isFinite(data.yaw) ? data.yaw : Math.PI; player.pitch = 0; player.onGround = true; player.dashT = 0;
  player.invuln = Math.max(player.invuln || 0, 1.2);
  rgPortal.active = true; rgPortal.t = 0; rgPortal.dur = data.blackoutSec || 0.55;
  rgPortal.last = { ...data, fromX, fromZ, hpBefore, hpAfter: Math.round(player.hp), teleported: true, at: +combat.clock.toFixed(2) };
  const ov = rgPortalOverlay(); ov.style.opacity = '1';
  window.__runGraphPortal = { active: true, t: 0, blackoutSec: rgPortal.dur, teleported: true, from: [fromX, fromZ], to: [data.x, data.y, data.z], yaw: +player.yaw.toFixed(2), nodeId: data.nodeId, encounterId: data.encounterId, title: data.title || '', skipEncounters: data.skipEncounters || [], applied: data.applied || [], last: rgPortal.last };
  return true;
}
function updateRunGraphPortal(dt) {
  if (!rgPortal.active) return false;
  rgPortal.t += dt;
  const ov = rgPortalOverlay(); ov.style.opacity = '1';
  player.vx = 0; player.vz = 0; player.speedNow = 0;
  if (rgPortal.t >= rgPortal.dur) {
    rgPortal.active = false; ov.style.opacity = '0';
    window.__runGraphPortal = { active: false, t: +rgPortal.t.toFixed(2), blackoutSec: rgPortal.dur, teleported: true, last: rgPortal.last, overlayOpacity: ov.style.opacity };
  } else if (window.__runGraphPortal) {
    window.__runGraphPortal.t = +rgPortal.t.toFixed(2); window.__runGraphPortal.active = true;
  }
  return true;
}
function blockedAt(x, z, r, yBottom, yTop) {
  const cols = world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.y1 <= yBottom + 0.001 || c.y0 >= yTop) continue;
    if (colliderOverlapCircle(c, x, z, r)) return true;
  }
  return false;
}
function movePlayerHoriz(dx, dz) {
  const len = Math.max(Math.abs(dx), Math.abs(dz));
  if (len < 1e-6) return;
  const steps = Math.ceil(len / 0.22);
  const sx = dx / steps, sz = dz / steps;
  const bnd = (world && world.playBounds) || { minX: -WIN_BOUND, maxX: WIN_BOUND, minZ: -WIN_BOUND, maxZ: WIN_BOUND };
  for (let s = 0; s < steps; s++) {
    const yb = player.y + P_STEP, yt = player.y + playerHeight();
    if (sx) { const nx = clamp(player.x + sx, bnd.minX, bnd.maxX); if (!blockedAt(nx, player.z, P_R, yb, yt)) player.x = nx; }
    if (sz) { const nz = clamp(player.z + sz, bnd.minZ, bnd.maxZ); if (!blockedAt(player.x, nz, P_R, yb, yt)) player.z = nz; }
  }
}
const WIN_BOUND = 102.5;

function updatePlayerPhysics(dt) {
  // BUILD 68.6：runGraph 节点跃迁黑屏（0.55s 冻结移动）
  if (rgPortal.active) { updateRunGraphPortal(dt); return; }
  // BUILD 68.6：全图陆地掩码坠海检测与 0.6s 黑屏复活（期间冻结移动；保留当前血量，保命底线 25）
  if (world && world.mode === 'act1' && !abyssFall.active) {
    if (world.isAbyssAt && world.isAbyssAt(player.x, player.z) && player.invuln <= 0.0001) triggerAbyssFall();
    else if (world.isAbyssAt && world.isAbyssAt(player.x, player.z)) triggerAbyssFall();
  }
  if (abyssFall.active) { updateAbyssFall(dt); return; }
  // 下蹲过渡
  const wantCrouch = actionDown('crouch');
  player.crouch += ((wantCrouch ? 1 : 0) - player.crouch) * Math.min(1, dt * 11);
  if (player.crouch < 0.002) player.crouch = 0;

  // 输入方向
  let mx = 0, my = 0;
  if (actionDown('forward')) my += 1; if (actionDown('back')) my -= 1;
  if (actionDown('right')) mx += 1; if (actionDown('left')) mx -= 1;
  if (input.stickActive) { mx = input.mx; my = input.my; }
  const inMag = Math.hypot(mx, my); if (inMag > 1) { mx /= inMag; my /= inMag; }

  const fireDown = actionDown('fire');
  // BUILD 67：每把枪独立开镜方式（点击开镜 / 长按开镜，持久化到设置）；AX-338 射击后保持开镜（拉栓不再强制退镜）
  const adsMode = adsModeFor(settings, combat.weaponId);
  if (combat._adsMode !== adsMode || combat._adsWeapon !== combat.weaponId) {
    combat._adsMode = adsMode; combat._adsWeapon = combat.weaponId; combat.adsToggle = false;
  }
  if (adsMode === 'toggle' && actionPressed('ads') && !combat.reload) combat.adsToggle = !combat.adsToggle;
  const adsPressedHeld = adsMode === 'toggle' ? !!combat.adsToggle : actionDown('ads');
  const adsWant = adsPressedHeld && !combat.reload && player.crouch < 0.6;
  const movingFwd = my > 0.35 || inMag > 0.6;
  combat.sprinting = actionDown('sprint') && movingFwd && !adsWant && !fireDown && player.crouch < 0.3 && player.onGround && !combat.reload && combat.equipLock <= 0;
  // 瞄准
  combat.adsHeld = adsWant && !combat.sprinting && combat.equipLock <= 0;

  // 最大速度
  let maxSpeed = 4.5;
  if (combat.sprinting) maxSpeed = 6.9;
  if (player.crouch > 0.5) maxSpeed = 2.4;
  if (combat.adsHeld) maxSpeed *= 0.62;
  if (combat.overT > 0) maxSpeed *= 1.12;
  maxSpeed *= 1 + 0.07 * combat.perks.speed;
  if (world && world.mode === 'act1') maxSpeed *= 1 + 0.08 * rogueCount('speed_dash');
  if (world.districtAt(player.x, player.z).id === 'mainroad' || true) maxSpeed *= 1.0; // 所有地形统一（沙地略减速）
  const dis = world.districtAt(player.x, player.z);
  if (dis.id === 'ruins') maxSpeed *= 0.92;

  const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
  // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
  let wishX = (-sy) * my + cy * mx, wishZ = (-cy) * my + (-sy) * mx;

  if (player.dashT > 0) {
    player.dashT -= dt;
    const sp = 18.5;
    player.vx = player.dashX * sp; player.vz = player.dashZ * sp;
    movePlayerHoriz(player.vx * dt, player.vz * dt);
    player.speedNow = sp;
    return;
  }

  const accel = player.onGround ? 40 : 11;
  const tvx = wishX * maxSpeed, tvz = wishZ * maxSpeed;
  player.vx += clamp(tvx - player.vx, -accel * dt, accel * dt);
  player.vz += clamp(tvz - player.vz, -accel * dt, accel * dt);
  if (Math.hypot(player.vx, player.vz) < 0.02 && inMag < 0.05) { player.vx = 0; player.vz = 0; }
  movePlayerHoriz(player.vx * dt, player.vz * dt);
  player.speedNow = Math.hypot(player.vx, player.vz);

  // 垂直
  if (player.onGround) {
    const support = groundYAt(player.x, player.z, P_R, player.y + P_STEP);
    if (support > player.y + 0.001) { player.y = Math.min(player.y + Math.max(0.06, (support - player.y) * Math.min(1, dt * 20)), support); player.y = support; }
    else if (support < player.y - 0.5) { player.onGround = false; player.vy = 0; }
    else player.y = support;
    if (player.onGround && actionPressed('jump') && player.crouch < 0.4) {
      player.vy = 7.5; player.onGround = false; player.y += 0.02;
    }
  } else {
    player.vy -= 23.5 * dt;
    const prevY = player.y;
    player.y += player.vy * dt;
    if (player.vy <= 0) {
      const support = groundYAt(player.x, player.z, P_R, prevY + 0.08);
      if (player.y <= support) {
        const impact = -player.vy;
        player.y = support; player.vy = 0; player.onGround = true;
        player.landDip = Math.min(0.26, impact * 0.022);
      }
    }
    if (player.y < -3) { player.y = 0.05; player.vy = 0; player.onGround = true; }
  }
  player.landDip *= Math.max(0, 1 - dt * 8);

  // 头部摆动 & 脚步声
  const mv = clamp(player.speedNow / 4.5, 0, 1.5);
  if (player.onGround && player.speedNow > 1.2) {
    player.bobPhase += dt * (5.2 + 3.2 * mv);
    player.stepAcc += dt * player.speedNow;
    if (player.stepAcc > 2.5) {
      player.stepAcc = 0;
      // BUILD 63：按脚下材质切换脚步（干沥青清脆 / 二级薄水膜发潮 / 深积水溅水）
      let surf = 'dry';
      const pf = world.wetFieldAt ? world.wetFieldAt(player.x, player.z) : 0;
      if (world.puddleAt && world.puddleAt(player.x, player.z)) surf = 'puddle';
      else if (pf > 0.64) surf = 'puddle';
      else if (pf > 0.44) surf = 'wet';
      player.stepSurface = surf; window.__lastStepSurface = surf;
      audio.step(surf, 0.2 + 0.1 * mv);
    }
  }
}
// BUILD 63：雨声遮挡检测（屋檐 / 高架桥底 / 集装箱或建筑顶板下方）→ 驱动雨声低通
let shelterCheckT = 0, shelterNow = 0;
function computeRainShelter(x, y, z) {
  if (world && world.isSheltered && world.isSheltered(x, z)) return 1;
  const cols = world.colliders || [];
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.type === 'circle') { if (c.y0 > y + 1.45 && c.y0 < y + 5.5 && (x - c.cx) ** 2 + (z - c.cz) ** 2 < (c.r + 0.35) ** 2) return 1; continue; }
    const ex = c.type === 'obb' ? 0.35 : 0;
    if (c.y0 > y + 1.45 && c.y0 < y + 5.5 && x > c.x0 - ex && x < c.x1 + ex && z > c.z0 - ex && z < c.z1 + ex) return 1;
  }
  // 已知有顶棚区域（仅 BUILD 67.9 旧港区；Act1 使用独立 isSheltered 数据，避免旧坐标误命中模块2）
  if (world && world.mode !== 'act1') {
    if (Math.abs(x) < 5.5 && z > 92 && z < 98.5) return 1;
    if (x > 36 && x < 44 && z > -9 && z < -1) return 1;
  }
  return 0;
}
function updateRainShelter(dt) {
  shelterCheckT -= dt; if (shelterCheckT > 0) return;
  shelterCheckT = 0.16;
  const corridor = !!(world && world.mode === 'act1' && world.isCorridor && world.isCorridor(player.x, player.z));
  shelterNow = corridor ? 1 : computeRainShelter(player.x, player.y, player.z);
  if (audio && audio.setRainShelter) audio.setRainShelter(shelterNow, { corridor });
  const lg = (audio && audio.rainLog) || {};
  window.__rainShelter = {
    on: !!shelterNow, corridor, x: +player.x.toFixed(2), z: +player.z.toFixed(2),
    mode: lg.mode || (shelterNow ? (corridor ? 'corridor' : 'shelter') : 'open'),
    cut: lg.cut ?? 6500, gain: lg.gain ?? 0.145, timeConstant: lg.timeConstant ?? 0.16,
  };
}

// ============================================================
//  武器 / 战斗
// ============================================================
function rogueCount(id) {
  return (world && world.mode === 'act1' && act1Runtime && act1Runtime.rogueStacks) ? (act1Runtime.rogueStacks[id] || 0) : 0;
}
function moddedStats(id) {
  const def = WEAPONS[id] || currentDef();
  const s = weaponStats(def, combat.levels[id] || combat.levels[def.id] || 1);
  if (world && world.mode === 'act1' && act1Runtime) {
    const b = (act1Runtime.benchMods && act1Runtime.benchMods[def.id]) || {};
    s.dmg *= 1 + 0.12 * (b.dmg || 0);
    s.rpm *= 1 + 0.07 * (b.rof || 0);
    s.reload *= Math.max(0.42, 1 - 0.08 * (b.reload || 0));
    s.mag = Math.round(s.mag * (1 + 0.12 * (b.mag || 0)));
    const mp = rogueCount('mag_plus');
    if (mp > 0) { s.mag = Math.round(s.mag * (1 + 0.18 * mp)); s.reload *= Math.max(0.55, 1 - 0.08 * mp); }
    const rr = rogueCount('reload_rush');
    if (rr > 0 && act1Runtime.reloadRushUntil && combat.clock < act1Runtime.reloadRushUntil) s.rpm *= 1 + 0.35 * rr;
    const ls = rogueCount('last_stand');
    if (ls > 0 && player.maxHp > 0 && player.hp / player.maxHp < 0.35) s.dmg *= 1 + 0.30 * ls;
  }
  return s;
}
function magCap(id) { return Math.round(moddedStats(id).mag * (1 + 0.15 * combat.perks.mag)); }
function reserveCap(id) { return Math.round(moddedStats(id).reserveMax); }
function reserveMaxFor(id) { return (id === 'k50' && world && world.mode === 'act1') ? Infinity : reserveCap(id); }
// BUILD 68：ammoByWeaponId 唯一弹药状态源 = { mag, reserve, reloading, reloadTimer }
function makeAmmoState(id) {
  const st = moddedStats(id);
  const mag = Math.round(st.mag * (1 + 0.15 * combat.perks.mag));
  const rmax = reserveMaxFor(id);
  return { mag, reserve: rmax, reserveFloor: reserveCap(id), reloading: false, reloadTimer: 0 };
}
function giveAmmoFull(id) {
  combat.ammo[id] = makeAmmoState(id);
  combat.ammoByWeaponId = combat.ammo;
}
function setAmmoReloading(id, on, dur = 0) {
  const a = combat.ammo[id]; if (!a) return;
  a.reloading = !!on; a.reloadTimer = on ? Math.max(0, dur) : 0;
}
function syncCurrentAmmoReloadTimer() {
  if (!combat.reload) return; const a = combat.ammo[combat.reload.id];
  if (a && a.reloading) a.reloadTimer = Math.max(0, combat.reload.dur - combat.reload.t);
}
function currentDef() { return WEAPONS[combat.weaponId]; }
function currentStats() { return moddedStats(combat.weaponId); }
function currentAmmo() { return combat.ammo[combat.weaponId]; }

// ============================================================
//  BUILD 68.7.5 · 枪械负重与配装底座
//  · K-50：固定随身手枪，0 负重 / Act1 无限备弹 / 不可卸下（loadout 始终包含 k50）
//  · 其余武器共用 15 点负重上限；整备/军械柜显示 X / 15，超重拦截并提示
//  · 仅在 Act1 启用配装背包；?mode=legacy 维持旧逻辑（owned 全可用）
// ============================================================
const loadoutState = { blocks: 0, lastBlock: null, adds: 0, removes: 0, lastAdd: null, lastRemove: null };
function loadoutEnabled() { return !!(world && world.mode === 'act1'); }
function ensureLoadout() {
  if (!Array.isArray(combat.loadout)) combat.loadout = [FIXED_SIDEARM_ID];
  if (!combat.loadout.includes(FIXED_SIDEARM_ID)) combat.loadout.unshift(FIXED_SIDEARM_ID);
  return combat.loadout;
}
function currentLoadoutWeight() { return loadoutWeight(ensureLoadout()); }
function isWeaponCarried(id) { return loadoutEnabled() ? ensureLoadout().includes(id) : !!combat.owned[id]; }
function loadoutAddCheck(id) {
  const ids = ensureLoadout();
  const now = currentLoadoutWeight(), add = weaponWeight(id);
  if (ids.includes(id)) return { ok: true, already: true, weight: now, add: 0, after: now, limit: LOADOUT_WEIGHT_LIMIT, id };
  return { ok: now + add <= LOADOUT_WEIGHT_LIMIT, already: false, weight: now, add, after: now + add, limit: LOADOUT_WEIGHT_LIMIT, id };
}
function recordLoadoutBlock(id, source, check, extra = {}) {
  loadoutState.blocks++;
  loadoutState.lastBlock = { id, name: WEAPONS[id] ? WEAPONS[id].short : id, weight: check.add, current: check.weight, after: check.after, limit: LOADOUT_WEIGHT_LIMIT, source, reason: extra.reason || 'overweight', at: +(combat.clock || 0).toFixed(2), ...extra };
  publishLoadoutDebug();
  return loadoutState.lastBlock;
}
function blockLoadoutOverweight(id, source, check) {
  recordLoadoutBlock(id, source, check, { reason: 'overweight' });
  showToast(`配装超重：当前 ${check.weight} / ${LOADOUT_WEIGHT_LIMIT}，携带 ${WEAPONS[id].short}（${check.add}）将达 ${check.after} / ${LOADOUT_WEIGHT_LIMIT}`, 2200);
  try { audio.mech('deny'); } catch (e) { }
  return { ...check, ok: false, blocked: true, reason: 'overweight' };
}
function addToLoadout(id, opts = {}) {
  if (!loadoutEnabled()) return { ok: false, reason: 'legacy' };
  const chk = loadoutAddCheck(id);
  if (!chk.ok) {
    if (opts.soft) { recordLoadoutBlock(id, opts.source || 'auto', chk, { reason: 'overweight_soft' }); return { ...chk, ok: false, blocked: true, reason: 'overweight' }; }
    return blockLoadoutOverweight(id, opts.source || 'loadout', chk);
  }
  if (chk.already) return { ...chk, ok: true };
  ensureLoadout().push(id);
  loadoutState.adds++; loadoutState.lastAdd = { id, name: WEAPONS[id].short, weight: chk.add, total: chk.after, limit: LOADOUT_WEIGHT_LIMIT, source: opts.source || 'loadout', at: +(combat.clock || 0).toFixed(2) };
  publishLoadoutDebug();
  return { ...chk, ok: true };
}
function removeFromLoadout(id, opts = {}) {
  if (!loadoutEnabled()) return { ok: false, reason: 'legacy' };
  if (id === FIXED_SIDEARM_ID) {
    recordLoadoutBlock(id, opts.source || 'loadout', { add: 0, weight: currentLoadoutWeight(), after: currentLoadoutWeight() }, { reason: 'fixed_sidearm_removal' });
    showToast('K-50 为固定随身手枪，不可卸下（0 负重 · 无限备弹）', 1900);
    try { audio.mech('deny'); } catch (e) { }
    return { ok: false, reason: 'fixed_sidearm', protected: true };
  }
  const ids = ensureLoadout(); const idx = ids.indexOf(id);
  if (idx < 0) return { ok: false, reason: 'not_carried' };
  ids.splice(idx, 1);
  const wasCurrent = combat.weaponId === id;
  const after = currentLoadoutWeight();
  loadoutState.removes++; loadoutState.lastRemove = { id, name: WEAPONS[id].short, weight: weaponWeight(id), total: after, limit: LOADOUT_WEIGHT_LIMIT, source: opts.source || 'loadout', at: +(combat.clock || 0).toFixed(2) };
  if (wasCurrent) {
    const next = ids.find(k => k !== id && combat.owned[k] && isWeaponCarried(k)) || FIXED_SIDEARM_ID;
    try { switchWeapon(next); } catch (e) { combat.weaponId = next; }
  }
  publishLoadoutDebug(); refreshWeaponBar(); updateWeaponHUD(true);
  return { ok: true, id, total: after, limit: LOADOUT_WEIGHT_LIMIT, switchedTo: wasCurrent ? combat.weaponId : null };
}
function tryCarryWeapon(id, opts = {}) {
  if (!WEAPONS[id]) return { ok: false, reason: 'unknown_weapon' };
  if (!loadoutEnabled()) return { ok: false, reason: 'legacy' };
  if (!combat.owned[id]) return { ok: false, reason: 'not_owned' };
  const r = addToLoadout(id, { source: opts.source || 'api' });
  if (r.ok) { const ids = ensureLoadout(); const cur = combat.weaponId; try { switchWeapon(id); } catch (e) { } publishLoadoutDebug(); }
  return r;
}
function autoCarryOwnedUpToLimit() {
  if (!loadoutEnabled()) return currentLoadoutWeight();
  for (const id of WEAPON_ORDER) {
    if (id === FIXED_SIDEARM_ID || !combat.owned[id] || isWeaponCarried(id)) continue;
    const chk = loadoutAddCheck(id);
    if (chk.ok) { ensureLoadout().push(id); loadoutState.adds++; loadoutState.lastAdd = { id, name: WEAPONS[id].short, weight: chk.add, total: chk.after, limit: LOADOUT_WEIGHT_LIMIT, source: 'auto_fill', at: +(combat.clock || 0).toFixed(2) }; }
  }
  publishLoadoutDebug();
  return currentLoadoutWeight();
}
function publishLoadoutDebug() {
  const enabled = loadoutEnabled();
  const ids = enabled ? [...ensureLoadout()] : WEAPON_ORDER.filter(id => combat.owned[id]);
  const weight = loadoutWeight(ids), kAmmo = combat.ammo ? combat.ammo[FIXED_SIDEARM_ID] : null;
  const kInf = !!(kAmmo && kAmmo.reserve === Infinity);
  const entries = WEAPON_ORDER.map(id => ({
    id, short: WEAPONS[id].short, cn: WEAPONS[id].cn, weight: weaponWeight(id), owned: !!combat.owned[id], carried: ids.includes(id),
    current: combat.weaponId === id, fixedSidearm: id === FIXED_SIDEARM_ID, removable: id !== FIXED_SIDEARM_ID,
  }));
  window.__loadoutDebug = {
    version: '68.7.7', rule: 'K-50 fixed sidearm: 0 weight / Act1 infinite reserve / cannot unequip; others share 15 cap',
    active: enabled, limit: LOADOUT_WEIGHT_LIMIT, weight, display: `${weight} / ${LOADOUT_WEIGHT_LIMIT}`, overweight: weight > LOADOUT_WEIGHT_LIMIT,
    carried: ids, entries,
    k50: { weight: 0, fixed: true, removable: false, alwaysCarried: ids.includes(FIXED_SIDEARM_ID), infiniteReserve: enabled ? kInf : false, reserve: kAmmo ? (kAmmo.reserve === Infinity ? 'inf' : kAmmo.reserve) : null, mag: kAmmo ? kAmmo.mag : null, inLoadout: ids.includes(FIXED_SIDEARM_ID) },
    blocks: loadoutState.blocks, lastBlock: loadoutState.lastBlock, adds: loadoutState.adds, removes: loadoutState.removes, lastAdd: loadoutState.lastAdd, lastRemove: loadoutState.lastRemove,
    legacyUnchanged: !enabled,
  };
  return window.__loadoutDebug;
}

function switchWeapon(id) {
  if (!combat.owned[id]) { showToast(world && world.mode === 'act1' ? `${WEAPONS[id].short} 尚未解锁（防雨走廊军械柜 / 宝箱 / 精英·Boss / 狙击补给点获取）` : `${WEAPONS[id].short} 尚未解锁（Lv.${WEAPONS[id].unlockLv} 解锁）`); audio.mech('deny'); return; }
  if (loadoutEnabled() && !isWeaponCarried(id)) {
    const chk = loadoutAddCheck(id);
    recordLoadoutBlock(id, 'switch', chk, { reason: 'not_in_loadout' });
    showToast(`${WEAPONS[id].short} 已解锁但未在当前配装中（${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}）· 请到军械柜调整携带武器`, 2000);
    audio.mech('deny'); return;
  }
  if (id === combat.weaponId) return;
  const prevId = combat.weaponId;
  // 切枪只取消切离武器正在进行的换弹状态；绝不修改新旧武器的 mag / reserve
  setAmmoReloading(prevId, false, 0);
  combat.weaponId = id; combat.reload = null; combat.equipLock = 0.30; combat.semiLatch = false; combat.bloom = 0;
  if (combat.ammo[id]) { combat.ammo[id].reloading = false; combat.ammo[id].reloadTimer = 0; } else giveAmmoFull(id);
  combat.boltAction = null; combat.adsToggle = false; combat._adsWeapon = null; if (playerModel && playerModel.cancelBolt) playerModel.cancelBolt();
  weapons.setReloading(0);
  weapons.equip(id);
  audio.mech('equip');
  // BUILD 67.5：切枪中段补一记干脆的真实拉栓/拉机柄/泵动机械音，与 Equip 动作脉冲同拍
  const _rackSfx = ({ k50: 'slidePistol', mp9: 'rackFast', vx47: 'rackFast', m890: 'rackShotgun', aa12: 'rackFast', ax338: 'rackSniperShort' })[id] || 'rackFast';
  setTimeout(() => { if (combat.weaponId === id && gameState === 'playing') { audio.mech(_rackSfx); shake = Math.min(0.5, shake + 0.028); } }, 95);
  refreshWeaponBar(); updateWeaponHUD(true);
  saveProgress();
}
function cycleWeapon(dir) {
  const owned = WEAPON_ORDER.filter(k => combat.owned[k] && isWeaponCarried(k));
  if (owned.length < 2) { if (owned.length === 1) showToast(world && world.mode === 'act1' ? '当前配装仅 1 件武器 · 前往防雨走廊军械柜调整配装' : '暂无其他武器 · 升级解锁新武器'); return; }
  const idx = owned.indexOf(combat.weaponId);
  switchWeapon(owned[(idx + dir + owned.length) % owned.length]);
}
function startReload() {
  if (combat.reload) return; const id = combat.weaponId, a = combat.ammo[id]; const cap = magCap(id);
  if (a.mag >= cap) return; if (a.reserve <= 0) { showToast('备弹耗尽'); audio.mech('deny'); return; }
  const dur = Math.max(0.5, currentStats().reload * (1 - 0.12 * combat.perks.reload));
  const empty = a.mag <= 0;
  combat.boltAction = null; combat.adsToggle = false; if (playerModel && playerModel.cancelBolt) playerModel.cancelBolt();
  if (id === 'm890') {
    // Remington 870 管状弹仓：逐发装填，每发有独立插入动作/音效，支持装填中途按开火打断；仅空仓最后泵动护木上膛
    const need = Math.min(cap - a.mag, a.reserve);
    // BUILD 67.9 微调（版本号不变）：保留比 B67.8 略慢的节奏，但收紧拖沓感 — M890 约 0.375s/发，空仓泵动 0.58s（总时长 4.12→3.70s）
    const shellDur = Math.max(0.37, Math.min(0.58, dur / Math.max(1, need)));
    const pumpDur = empty ? 0.58 : 0;
    const shellTotal = need * shellDur;
    combat.reload = { t: 0, dur: shellTotal + (empty ? pumpDur + 0.12 : 0), id, kind: 'shell', empty, need, shellDur, loaded: 0,
      pumpAt: empty ? shellTotal : null, pumpDur, pumpSfx: false };
  } else {
    combat.reload = { t: 0, dur, id, kind: 'mag', empty, cueIdx: 0 };
  }
  setAmmoReloading(id, true, combat.reload.dur);
  updateWeaponHUD(true);
}
function finishReload() {
  const r = combat.reload; if (!r) return; combat.reload = null; weapons.setReloading(0);
  const a = combat.ammo[r.id]; if (!a) return;
  if (r.kind !== 'shell') {
    const cap = magCap(r.id); const take = Math.min(cap - a.mag, a.reserve);
    a.mag += take; a.reserve -= take;
  }
  setAmmoReloading(r.id, false, 0);
  if (world && world.mode === 'act1' && act1Runtime && rogueCount('reload_rush') > 0) act1Runtime.reloadRushUntil = combat.clock + 3.5;
  audio.mech('reloadDone'); updateWeaponHUD(true);
}
// 每把枪的时间轴音效卡点（与 player.js 的独立机械动画严格对齐）；req:'empty' 仅空仓时触发
// BUILD 67.5：换弹时间轴全部改用 CC0 现实机械实录（抽匣金属释放 / 插匣锁紧 / 拉栓复进），与 snapOut/snapPush 爆发式动作严格对齐
const RELOAD_CUES = {
  k50:   [{ p: 0.13, sfx: 'magOutPistol', shake: 0.025 }, { p: 0.53, sfx: 'magInPistol', shake: 0.035 }, { p: 0.69, sfx: 'tap', shake: 0.015 }, { p: 0.82, sfx: 'slidePistol', req: 'empty', shake: 0.065 }],
  mp9:   [{ p: 0.11, sfx: 'magOutPistol', shake: 0.03 }, { p: 0.53, sfx: 'magInPistol', shake: 0.04 }, { p: 0.69, sfx: 'tap', shake: 0.015 }, { p: 0.84, sfx: 'rackFast', req: 'empty', shake: 0.065 }],
  vx47:  [{ p: 0.14, sfx: 'magOutRifle', shake: 0.03 }, { p: 0.57, sfx: 'magInRifle', shake: 0.045 }, { p: 0.73, sfx: 'tap', shake: 0.02 }, { p: 0.84, sfx: 'rackFast', req: 'empty', shake: 0.07 }],
  ax338: [{ p: 0.14, sfx: 'magOutSniper', shake: 0.03 }, { p: 0.62, sfx: 'magInSniper', shake: 0.045 }, { p: 0.73, sfx: 'tap', shake: 0.02 }, { p: 0.77, sfx: 'boltLift', shake: 0.03 }, { p: 0.84, sfx: 'bolt', shake: 0.09 }, { p: 0.91, sfx: 'boltClose', shake: 0.065 }],
  aa12:  [{ p: 0.13, sfx: 'drumOut', shake: 0.045 }, { p: 0.67, sfx: 'drumIn', shake: 0.04 }, { p: 0.81, sfx: 'magLock', shake: 0.07 }, { p: 0.89, sfx: 'rackFast', req: 'empty', shake: 0.065 }],
};

// ---- 视觉池：曳光 / 弹孔 / 闪光 / 材质命中粒子（BUILD 63 2.1：取消圆形火光球） ----
const pTracers = [], pHoles = [], sparks = [], dustPool = [], chipPool = [], streakPool = [];
const groundDebrisPool = [], dustMotePool = [];
let tracerI = 0, holeI = 0, sparkI = 0, dustI = 0, chipI = 0, streakI = 0, debrisI = 0, moteI = 0;
let debrisMesh = null, moteMesh = null, debrisDirty = false, moteDirty = false;
const DEBRIS_CAP = 96, MOTE_CAP = 108;
function initFxPools() {
  // BUILD 65 1.1：曳光收敛为单股低亮冷灰细线（不再橙黄发光、霰弹不再一次铺 16 条拖尾复制出橙点串）
  for (let i = 0; i < 12; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    const m = new THREE.LineBasicMaterial({ color: 0xc7d2d8, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, toneMapped: true });
    const l = new THREE.Line(g, m); l.frustumCulled = false; l.visible = false; scene.add(l); pTracers.push({ line: l, t: 0 });
  }
  const hc = document.createElement('canvas'); hc.width = hc.height = 64; const g = hc.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(8,7,6,0.95)'); gr.addColorStop(0.55, 'rgba(20,16,12,0.75)'); gr.addColorStop(1, 'rgba(30,24,18,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const htex = new THREE.CanvasTexture(hc);
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: htex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false }));
    m.visible = false; m.renderOrder = 1; scene.add(m); pHoles.push({ mesh: m, life: 0 });
  }
  // BUILD 65：金属命中闪点改为短促 3D 八面体亮粒（无圆形 Sprite 贴图）
  const sparkGeo = new THREE.OctahedronGeometry(0.5, 0);
  for (let i = 0; i < 10; i++) {
    const sm = new THREE.MeshBasicMaterial({ color: 0xffcf8e, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: true, opacity: 0 });
    const sp = new THREE.Mesh(sparkGeo, sm); sp.visible = false; sp.renderOrder = 8; scene.add(sp);
    sparks.push({ sp, t: 0, max: 0.065 });
  }
  // 灰白粉尘（普通混合，低透明度软团，非发光）
  const dc = document.createElement('canvas'); dc.width = dc.height = 64; const dg = dc.getContext('2d');
  const dgr = dg.createRadialGradient(32, 32, 3, 32, 32, 31); dgr.addColorStop(0, 'rgba(228,228,220,0.75)'); dgr.addColorStop(0.45, 'rgba(196,196,188,0.45)'); dgr.addColorStop(1, 'rgba(160,160,152,0)');
  dg.fillStyle = dgr; dg.fillRect(0, 0, 64, 64);
  const dtex = new THREE.CanvasTexture(dc);
  for (let i = 0; i < 32; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dtex, color: 0xc9c9c2, transparent: true, blending: THREE.NormalBlending, depthWrite: false, toneMapped: true, opacity: 0 }));
    sp.visible = false; scene.add(sp); dustPool.push({ sp, t: 0, max: 0.3, s0: 0.12, s1: 0.5, v: new THREE.Vector3(), o: 0.32 });
  }
  // BUILD 65 P0 1.2：彻底移除深色 Box 碎屑（原 26 个 0x4a463f 小立方体飞在左手旁/白墙前像悬空黑方块）
  chipPool.length = 0;
  // 金属细线火星（LineSegments，沿反弹方向拉丝）
  for (let i = 0; i < 22; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    const m = new THREE.LineBasicMaterial({ color: 0xffd8a4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const l = new THREE.Line(g, m); l.frustumCulled = false; l.visible = false; scene.add(l);
    streakPool.push({ line: l, t: 0, max: 0.2, v: new THREE.Vector3(), active: false, col: new THREE.Color(0xffd8a4) });
  }
  // BUILD 67：地面受击定向碎屑/扬尘 3D 微粒（InstancedMesh 两次绘制；移除地面圆形软边光晕）
  const dgeo = new THREE.TetrahedronGeometry(1, 0);
  debrisMesh = new THREE.InstancedMesh(dgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), DEBRIS_CAP);
  debrisMesh.name = 'groundDebrisFx'; debrisMesh.frustumCulled = false; debrisMesh.count = DEBRIS_CAP;
  debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < DEBRIS_CAP; i++) { debrisMesh.setMatrixAt(i, _fxZeroM); groundDebrisPool.push({ active: false, t: 0, max: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.01, sp: 0, rx: 0, ry: 0, rz: 0, gy: -1 }); }
  debrisMesh.instanceMatrix.needsUpdate = true; scene.add(debrisMesh);
  const mgeo = new THREE.OctahedronGeometry(1, 0);
  moteMesh = new THREE.InstancedMesh(mgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false, toneMapped: true }), MOTE_CAP);
  moteMesh.name = 'groundDustMoteFx'; moteMesh.frustumCulled = false; moteMesh.count = MOTE_CAP; moteMesh.renderOrder = 2;
  moteMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < MOTE_CAP; i++) { moteMesh.setMatrixAt(i, _fxZeroM); dustMotePool.push({ active: false, t: 0, max: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.01, rx: 0, ry: 0, rz: 0 }); }
  moteMesh.instanceMatrix.needsUpdate = true; scene.add(moteMesh);
}
function groundFxStats() {
  let deb = 0, mot = 0, holes = 0;
  for (const d of groundDebrisPool) if (d.active) deb++;
  for (const m of dustMotePool) if (m.active) mot++;
  for (const h of pHoles) if (h.mesh.visible) holes++;
  return { debrisActive: deb, debrisCap: DEBRIS_CAP, moteActive: mot, moteCap: MOTE_CAP, holesVisible: holes, holePool: pHoles.length };
}
function spawnTracer(from, to, color = 0xc7d2d8) {
  const tr = pTracers[tracerI]; tracerI = (tracerI + 1) % pTracers.length;
  const pos = tr.line.geometry.attributes.position; pos.setXYZ(0, from.x, from.y, from.z); pos.setXYZ(1, to.x, to.y, to.z); pos.needsUpdate = true;
  tr.line.geometry.computeBoundingSphere(); tr.line.material.color.setHex(color); tr.line.material.opacity = 0.34; tr.line.visible = true; tr.t = 0.045;
}
function groundSurfaceY(x, z) {
  if (Math.abs(x) < 8.65 || Math.abs(z + 16) < 5.65) return 0.055;
  if (x > -79 && x < -33 && z > 36 && z < 70) return 0.072;
  if (z < -24 || (z < 0 && x > 9)) return 0.060;
  return 0.056;
}
function spawnBulletHole(p, normal) {
  // BUILD 67：按命中面真实世界法线正交对齐 + 沿法线外偏 0.008m（彻底修复贴片侧插/埋墙导致的扁长半月截面）
  const h = pHoles[holeI]; holeI = (holeI + 1) % pHoles.length;
  h.mesh.position.copy(p).addScaledVector(normal, 0.008);
  h.mesh.quaternion.setFromUnitVectors(_unitZ, normal);
  _holeSpinQ.setFromAxisAngle(_unitZ, Math.random() * 6.2831853);
  h.mesh.quaternion.multiply(_holeSpinQ);
  const sc = rand(0.72, 1.28); h.mesh.scale.setScalar(sc);
  h.mesh.visible = true; h.life = 16;
}
// BUILD 67：地面/硬质路面独立定向溅射 —— 碎石/沥青细颗粒 + 低透明短促扬尘微粒 + 少量瞬态火星，无圆形 Sprite 软边光晕
function spawnGroundImpact(pt, normal, dir, kind) {
  const isGround = kind === 'ground';
  const nDeb = isGround ? 8 + ((Math.random() * 3) | 0) : 5 + ((Math.random() * 3) | 0);
  const nMot = isGround ? 7 + ((Math.random() * 3) | 0) : 6 + ((Math.random() * 2) | 0);
  for (let k = 0; k < nDeb; k++) {
    const d = groundDebrisPool[debrisI]; debrisI = (debrisI + 1) % DEBRIS_CAP;
    d.active = true; d.max = d.t = rand(0.26, 0.48);
    const jx = rand(-0.035, 0.035), jz = rand(-0.035, 0.035), jy = rand(0.0, 0.025);
    d.x = pt.x + normal.x * 0.018 + jx; d.y = pt.y + normal.y * 0.018 + Math.max(0.004, jy); d.z = pt.z + normal.z * 0.018 + jz;
    // 以法线为主向锥形外溅：地面向上并随机散开，硬墙沿法线反弹并受重力下坠
    const nv = isGround ? rand(1.1, 2.9) : rand(0.65, 2.0);
    d.vx = normal.x * nv + rand(-1.35, 1.35) + dir.x * rand(0.15, 0.75);
    d.vy = normal.y * nv + (isGround ? 0 : rand(-0.5, 1.25)) + dir.y * rand(0.05, 0.35);
    d.vz = normal.z * nv + rand(-1.35, 1.35) + dir.z * rand(0.15, 0.75);
    if (isGround) d.vy = Math.max(0.85, d.vy);
    d.size = isGround ? rand(0.0055, 0.0165) : rand(0.0032, 0.0088);
    d.sp = rand(-16, 16); d.rx = Math.random() * 6.28; d.ry = Math.random() * 6.28; d.rz = Math.random() * 6.28;
    d.gy = isGround ? pt.y : -1;
    if (isGround) { const v = rand(0.12, 0.28); _fxCol.setRGB(v, v * 0.98, v * 0.94); }
    else if (kind === 'concrete') { const v = rand(0.32, 0.50); _fxCol.setRGB(v, v, v * 0.96); }
    else { const v = rand(0.26, 0.42); _fxCol.setRGB(v, v * 0.94, v * 0.86); }
    debrisMesh.setColorAt(debrisI === 0 ? DEBRIS_CAP - 1 : debrisI - 1, _fxCol);
    if (debrisMesh.instanceColor) debrisMesh.instanceColor.needsUpdate = true;
  }
  for (let k = 0; k < nMot; k++) {
    const m = dustMotePool[moteI]; moteI = (moteI + 1) % MOTE_CAP;
    m.active = true; m.max = m.t = rand(0.13, 0.30);
    m.x = pt.x + normal.x * (0.02 + rand(0, 0.035)) + rand(-0.05, 0.05);
    m.y = pt.y + normal.y * 0.02 + (isGround ? rand(0.02, 0.09) : rand(-0.03, 0.05));
    m.z = pt.z + normal.z * (0.02 + rand(0, 0.035)) + rand(-0.05, 0.05);
    const nv = isGround ? rand(0.35, 1.25) : rand(0.28, 0.95);
    m.vx = normal.x * nv + rand(-0.45, 0.45) + dir.x * rand(0.08, 0.35);
    m.vy = normal.y * nv + rand(0.05, 0.52) + (isGround ? 0 : rand(-0.1, 0.35));
    m.vz = normal.z * nv + rand(-0.45, 0.45) + dir.z * rand(0.08, 0.35);
    m.size = rand(0.0045, 0.0135) * (isGround ? 1 : 1.1);
    m.rx = Math.random() * 6.28; m.ry = Math.random() * 6.28; m.rz = Math.random() * 6.28;
    const v = isGround ? rand(0.30, 0.48) : (kind === 'concrete' ? rand(0.46, 0.66) : rand(0.42, 0.60));
    _fxCol.setRGB(v, v * 0.985, v * 0.955);
    moteMesh.setColorAt(moteI === 0 ? MOTE_CAP - 1 : moteI - 1, _fxCol);
    if (moteMesh.instanceColor) moteMesh.instanceColor.needsUpdate = true;
  }
  // 硬质路面/混凝土偶发 1-2 根极短瞬态跳弹火星（沿用金属命中细线火星架构，克制不突变）
  const spP = isGround ? 0.16 : 0.28;
  if (Math.random() < spP) spawnStreaks(pt, normal, dir, 1 + (Math.random() < 0.35 ? 1 : 0), 0.035, 0.065);
}
function spawnSpark(p, sc = 1) {
  const s = sparks[sparkI]; sparkI = (sparkI + 1) % sparks.length;
  s.max = 0.055; s.t = s.max; s.sp.position.copy(p); s.sp.scale.setScalar(rand(0.040, 0.075) * sc); s.sp.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.sp.material.opacity = 0.85; s.sp.visible = true;
}
function spawnDust(pt, normal, dir, n = 3, tint = 0xc9c9c2, scale = 1) {
  for (let k = 0; k < n; k++) {
    const d = dustPool[dustI]; dustI = (dustI + 1) % dustPool.length;
    d.t = d.max = rand(0.22, 0.42);
    const nx = normal.x + rand(-0.55, 0.55), ny = Math.max(0.05, normal.y + rand(-0.15, 0.65)), nz = normal.z + rand(-0.55, 0.55);
    d.v.set(nx * rand(0.35, 1.0), ny * rand(0.35, 0.9), nz * rand(0.35, 1.0)).addScaledVector(dir, rand(0.15, 0.55));
    d.sp.position.copy(pt).addScaledVector(normal, 0.035); d.sp.position.x += rand(-0.05, 0.05); d.sp.position.y += rand(0, 0.06); d.sp.position.z += rand(-0.05, 0.05);
    d.s0 = rand(0.10, 0.18) * scale; d.s1 = rand(0.42, 0.72) * scale; d.o = rand(0.22, 0.34) * (scale < 0.8 ? 0.75 : 1);
    d.sp.material.color.setHex(tint); d.sp.material.rotation = Math.random() * 6.28;
    d.sp.scale.setScalar(d.s0); d.sp.material.opacity = d.o; d.sp.visible = true;
  }
}
function spawnChips(pt, normal, dir, n = 3) { /* BUILD 65 1.2：移除立方体碎屑，杜绝左手旁/墙面悬空黑方块 */ }
function spawnStreaks(pt, normal, dir, n = 6, lifeMin = 0.10, lifeMax = 0.22) {
  // 细线火星：沿反弹方向（法线反射）加散布飞出，寿命 <0.08 的短促跳弹仅用于干地偶发
  const rd = dir.clone().addScaledVector(normal, -2 * dir.dot(normal));
  if (rd.lengthSq() < 0.01) rd.copy(normal);
  rd.normalize();
  for (let k = 0; k < n; k++) {
    const s = streakPool[streakI]; streakI = (streakI + 1) % streakPool.length;
    s.active = true; s.t = s.max = rand(lifeMin, lifeMax);
    s.v.copy(rd).multiplyScalar(rand(2.8, 6.2)); s.v.x += rand(-1.8, 1.8); s.v.y += rand(-0.4, 2.0); s.v.z += rand(-1.8, 1.8);
    s.line.position.copy(pt).addScaledVector(normal, 0.025);
    s.col.setHex(rand(0, 1) < 0.75 ? 0xffdfae : 0xffb368); s.line.material.color.copy(s.col); s.line.material.opacity = 1;
    s.line.geometry.attributes.position.setXYZ(0, 0, 0, 0); s.line.geometry.attributes.position.setXYZ(1, -s.v.x * 0.018, -s.v.y * 0.018, -s.v.z * 0.018);
    s.line.geometry.attributes.position.needsUpdate = true; s.line.visible = true;
  }
}
function impactKindAt(pt, hitGround, wetHit) {
  if (hitGround) return wetHit ? 'water' : 'ground';
  if (pt.y > 0.08 && pt.y < 3.3) {
    for (const r of world.mapRects) if (r.kind === 'cont' && pt.x >= r.x0 - 0.35 && pt.x <= r.x1 + 0.35 && pt.z >= r.z0 - 0.35 && pt.z <= r.z1 + 0.35) return 'metal';
  }
  // 红砖主楼范围 / 其余水泥墩、墙体
  if (pt.y > 0.3 && pt.x > -32 && pt.x < 34 && pt.z > 58 && pt.z < 116) return 'brick';
  return 'concrete';
}
function spawnImpactFx(pt, normal, kind, dir) {
  if (kind === 'water') return;
  if (audio && audio.impact) audio.impact(kind);
  if (kind === 'metal') {
    spawnStreaks(pt, normal, dir, 5 + Math.floor(Math.random() * 4), 0.10, 0.24);
    spawnSpark(pt);
    return;
  }
  if (kind === 'brick') {
    spawnDust(pt, normal, dir, 3, 0xb97862, 1.05); spawnChips(pt, normal, dir, 4);
    if (Math.random() < 0.22) spawnStreaks(pt, normal, dir, 1, 0.045, 0.07);
    return;
  }
  // ground / concrete：BUILD 67 独立定向 3D 碎屑 + 低透明扬尘 + 偶发瞬态火星，彻底移除地面圆形软边扩散圈
  spawnGroundImpact(pt, normal, dir, kind);
}

function tryShoot() {
  // M890 管状弹仓：逐发装填过程中只要弹仓内已有至少 1 发，按开火立即打断换弹并击发
  const canInterrupt = combat.reload && combat.reload.id === 'm890' && currentAmmo().mag > 0 && actionDown('fire');
  if (combat.equipLock > 0 || (combat.reload && !canInterrupt)) { combat.semiLatch = combat.semiLatch || actionDown('fire'); return; }
  if (canInterrupt) { setAmmoReloading('m890', false, 0); combat.reload = null; weapons.setReloading(0); combat.reloadSfx = 0; }
  // BUILD 59：AX-338 拉栓未完成前不可再次击发
  if (combat.boltAction && combat.boltAction.t < combat.boltAction.dur * 0.82) { combat.semiLatch = combat.semiLatch || actionDown('fire'); return; }
  const fireDown = actionDown('fire');
  if (!fireDown) { combat.semiLatch = false; combat.dryHandled = false; return; }
  const def = currentDef();
  if ((def.mode === 'semi' || def.mode === 'pump' || def.mode === 'bolt') && combat.semiLatch) return;
  // ★ 精确射速控制：按游戏时钟比较间隔，每帧最多一发，半自动必须松开再按，杜绝射速异常
  if (combat.clock < combat.nextShotAt) return;
  const a = currentAmmo();
  if (a.mag <= 0) {
    combat.semiLatch = true;
    if (!combat.dryHandled) {
      combat.dryHandled = true;
      if (a.reserve > 0) startReload();
      else {
        audio.mech('dry');
        if (combat.clock > (combat._dryAt || 0) + 1.5) { combat._dryAt = combat.clock; showToast('备弹耗尽 · 按 R 切枪或拾取弹药'); }
      }
    }
    return;
  }
  combat.dryHandled = false;
  combat.semiLatch = true;
  fireWeaponShot(def);
}
function fireWeaponShot(def) {
  const id = def.id, st = currentStats(), lvl = combat.levels[id], a = currentAmmo();
  const overloaded = combat.overT > 0;
  const rpm = st.rpm * (overloaded ? 1.5 : 1);
  combat.nextShotAt = combat.clock + 60 / rpm;
  combat.lastShotAt = combat.clock;
  if (!overloaded) a.mag--;
  weapons.fire(st.kick);
  if (playerModel) playerModel.fire();
  audio.gun(id, 0.95);
  // BUILD 67：AX-338 栓动循环 —— 射击后保持开镜（PIP / 经典均不强制退镜），同步拉栓/抛壳/推回闭锁与镜头轻晃
  if (def.mode === 'bolt') {
    combat.boltAction = { t: 0, dur: 0.82, liftDone: false, sfxDone: false, pushDone: false, closeDone: false };
    if (playerModel && playerModel.startBoltAction) playerModel.startBoltAction();
  }
  combat.equipLock = 0;
  // BUILD 63：弹簧阻尼后坐力 —— 冲击给弹簧速度，逐帧阻尼回正 + 轻微随机左右抖动（不再线性硬回弹）
  const adsMul = lerp(1, 0.72, weapons.adsBlend);
  const kick = def.recoilPitch * rand(0.86, 1.14) * adsMul * (overloaded ? 0.85 : 1);
  const sp = combat.recSpring || (combat.recSpring = { y: 0, yv: 0, x: 0, xv: 0 });
  sp.yv += kick * 86;
  const yawKick = (Math.random() * 2 - 1) * def.recoilYaw * adsMul;
  sp.xv += yawKick * 86;
  combat.recoilDebt = 0;
  window.__recoilDebug = window.__recoilDebug || { pitchOffset: 0, yawOffset: 0, yv: 0, xv: 0, shots: 0 };
  window.__recoilDebug.shots++; window.__recoilDebug.lastImpulse = { pitch: kick, yaw: yawKick };
  combat.bloom = Math.min(def.maxBloom, combat.bloom + def.bloom);
  shake = Math.min(0.5, shake + def.kick * 0.05);

  // 散布
  const moveRatio = clamp(player.speedNow / 4.5, 0, 1.5);
  let spread = lerp(def.hipSpread, def.adsSpread, weapons.adsBlend) + def.moveSpread * moveRatio * lerp(1, 0.32, weapons.adsBlend) + combat.bloom * lerp(1, 0.42, weapons.adsBlend);
  if (!player.onGround) spread += 0.03;
  if (player.crouch > 0.5) spread *= 0.72;

  // BUILD 49/67：准星射线求命中点；子弹从实际枪口射向该点，墙/斜顶命中按真实碰撞面法线生成弹孔与粒子
  const camOrigin = _shOrigin.copy(camera.position);
  const camDir = _shCamDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const camRight = _shCamRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  const camUp = _shCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  let aimDist = 90;
  const camWallT = raycastWorld(world.colliders, camOrigin.x, camOrigin.y, camOrigin.z, camDir.x, camDir.y, camDir.z, 160);
  if (camWallT < aimDist) aimDist = camWallT;
  if (camDir.y < -0.0005) {
    const tg = (0.058 - camOrigin.y) / camDir.y;
    if (tg > 0.2 && tg < aimDist) aimDist = tg;
  }
  const aimPoint = _shAim.copy(camOrigin).addScaledVector(camDir, Math.max(0.5, aimDist));
  let muzzlePos = null;
  if (playerModel && playerModel.getMuzzleWorld) { try { muzzlePos = playerModel.getMuzzleWorld(_shotMuzzleV); } catch (e) { muzzlePos = null; } }
  if (!muzzlePos) muzzlePos = _shMuzzle.copy(camOrigin).addScaledVector(camDir, 0.8).addScaledVector(camRight, 0.18 * (1 - 0.7 * weapons.adsBlend)).addScaledVector(camUp, -0.14 * (1 - 0.8 * weapons.adsBlend));
  const origin = muzzlePos;
  const dir0 = _shDir0.copy(aimPoint).sub(origin);
  if (dir0.lengthSq() < 0.05) dir0.copy(camDir); else dir0.normalize();
  const right = camRight, up = camUp;
  const shotCols = getShotCols(world); // BUILD 68.5：按世界对象 + 碰撞长度失效重建，彻底消除切回 ?mode=legacy 的残留空气墙
  const hits = _shHits; hits.clear(); let hitWallAny = false;
  // BUILD 68.5：跨海峡对狙射程 —— 冲锋枪/霰弹衰减够不着（~45m 海峡），步枪 VX-47 / 狙击 AX-338 可打对岸高台
  const SHOT_PROFILE = { k50: { full: 18, max: 42, min: 0.35 }, mp9: { full: 14, max: 34, min: 0.22 }, m890: { full: 8, max: 22, min: 0.10 }, aa12: { full: 7, max: 20, min: 0.08 }, vx47: { full: 45, max: 125, min: 0.50 }, ax338: { full: 120, max: 160, min: 0.92 } };
  const act1Prof = (world && world.mode === 'act1') ? (SHOT_PROFILE[def.id] || null) : null;
  const range = act1Prof ? act1Prof.max : 160;
  const shotgun = st.pellets > 1;
  const tracerLimit = shotgun ? 0 : 1; // BUILD 65 1.1：霰弹不发橙黄曳光串；步枪/狙击每发最多 1 条冷灰细线
  const holeLimit = shotgun ? st.pellets : 2;
  const _rogueSplash = rogueCount('splash'), _rogueChain = rogueCount('chain'), _roguePierce = rogueCount('pierce'), _rogueHeadAmmo = rogueCount('head_ammo');
  let pierceHits = 0, splashHits = 0, chainHits = 0, gainedHeadAmmo = 0;
  for (let p = 0; p < st.pellets; p++) {
    const ang = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * spread;
    const dir = _shDir.copy(dir0).addScaledVector(right, Math.cos(ang) * Math.tan(rad)).addScaledVector(up, Math.sin(ang) * Math.tan(rad)).normalize();
    let wallT = raycastWorldHit(shotCols, origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, range, _shHit);
    let groundT = Infinity;
    if (dir.y < -0.0005) {
      const gt = (0.058 - origin.y) / dir.y;
      if (gt > 0.05 && gt < wallT) { wallT = gt; groundT = gt; }
    }
    const eh = enemies.raycast(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, Math.min(wallT, range));
    const endT = eh ? eh.t : wallT;
    if (p < tracerLimit) { _shEnd.copy(origin).addScaledVector(dir, endT); spawnTracer(origin, _shEnd, 0xc7d2d8); }
    if (eh) {
      const isHead = eh.part === 'head';
      let dmg = st.dmg * (1 + 0.12 * combat.perks.dmg);
      if (world && world.mode === 'act1' && act1Runtime && act1Runtime.tempBuff && combat.clock < act1Runtime.tempBuff.until) dmg *= act1Runtime.tempBuff.dmgMul; // 潮汐宝藏箱·临时强化原型
      let isCrit = false;
      if (isHead) dmg *= st.headMul + 0.15 * combat.perks.crit;
      else if (Math.random() < combat.perks.crit * 0.10) { dmg *= 1.6; isCrit = true; }
      if (act1Prof && eh.t > act1Prof.full) { const kf = clamp((eh.t - act1Prof.full) / (act1Prof.max - act1Prof.full), 0, 1); dmg *= 1 + (act1Prof.min - 1) * kf; } // BUILD 68.5：跨海峡距离衰减
      if (def.id === 'm890' && !act1Prof) dmg *= clamp(1.10 - eh.t * 0.015, 0.55, 1.0); // 霰弹距离衰减（旧港保留）
      const prev = hits.get(eh.enemy) || { dmg: 0, head: false, crit: false };
      prev.dmg += dmg; prev.head = prev.head || isHead; prev.crit = prev.crit || isCrit;
      hits.set(eh.enemy, prev);
      // BUILD 68.5 肉鸽词条：穿甲弹芯（单发子弹穿透额外敌人，65% 伤害/层）
      if (!shotgun && _roguePierce > 0) {
        const seenP = new Set([eh.enemy]); let curT = eh.t;
        for (let pk = 0; pk < _roguePierce; pk++) {
          let b2 = null, bt2 = Math.min(wallT, range);
          for (const e2 of enemies.enemies) {
            if (!e2.alive || seenP.has(e2) || e2.spec.flying) continue;
            const tb = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, e2.x, e2.root.position.y + e2.spec.height * 0.55, e2.z, e2.spec.radius * 1.05);
            if (tb > curT + 0.35 && tb < bt2) { bt2 = tb; b2 = e2; }
          }
          if (!b2) break; seenP.add(b2); curT = bt2;
          let pd = st.dmg * 0.65 * (1 + 0.12 * combat.perks.dmg);
          if (act1Runtime && act1Runtime.tempBuff && combat.clock < act1Runtime.tempBuff.until) pd *= act1Runtime.tempBuff.dmgMul;
          const pv = hits.get(b2) || { dmg: 0, head: false, crit: false }; pv.dmg += pd; hits.set(b2, pv); pierceHits++;
        }
      }
    } else if (wallT < range) {
      const hitGround = groundT <= wallT + 0.001 && groundT < range;
      const pt = _shPt.copy(origin).addScaledVector(dir, wallT);
      if (hitGround) pt.y = groundSurfaceY(pt.x, pt.z) + 0.004;
      const wetHit = hitGround && world && world.waterBulletImpact ? world.waterBulletImpact(pt.x, pt.z, dir.x, dir.z, shotgun ? 0.8 : 1.0) : false;
      const hitNormal = _shNormal;
      if (hitGround) hitNormal.set(0, 1, 0);
      else {
        hitNormal.set(_shHit.nx, _shHit.ny, _shHit.nz);
        if (hitNormal.lengthSq() < 0.01) hitNormal.copy(dir).negate();
      }
      const fxKind = impactKindAt(pt, hitGround, wetHit);
      if (p < holeLimit && !wetHit) { spawnBulletHole(pt, hitNormal); if (p < 3) spawnImpactFx(pt, hitNormal, fxKind, dir); hitWallAny = true; }
      // 入水命中：纯冷灰蓝水花与波纹（world.waterBulletImpact），严禁火光/橙黄光晕
    }
  }
  let killedAny = false, headAny = false;
  const _primaryHits = Array.from(hits.entries()).map(([e, h]) => ({ e, dmg: h.dmg }));
  for (const [e, h] of hits) {
    killCtx = { weaponId: combat.weaponId, weaponName: (WEAPONS[combat.weaponId] || {}).short, special: false };
    const killed = enemies.damageEnemy(e, h.dmg, h.head ? 'head' : 'body', dir0.x, dir0.z, 0.25);
    killCtx = null;
    if (!killed) spawnDmgText(e.x, e.root.position.y + (e.spec.flying ? 0.4 : e.spec.height * 0.78), e.z, Math.round(h.dmg), h.head ? 'head' : (h.crit ? 'crit' : ''));
    if (killed) { killedAny = true; if (h.head) headAny = true; }
  }
  // BUILD 68.7.7：玩家枪械命中的敌人成为浮游炮事件目标（优先主命中；主命中被击杀则顺延到下一名仍存活的穿透命中者）
  {
    const _hitEvent = Array.from(hits.keys()).find(e => e && e.alive);
    if (_hitEvent) noteDroneEvent(_hitEvent, 'player_attack');
  }
  // BUILD 68.5 肉鸽词条：爆裂弹（小范围溅射） / 连锁电弧（附近敌人跳跃）
  if (world && world.mode === 'act1' && (_rogueSplash > 0 || _rogueChain > 0) && _primaryHits.length) {
    for (const { e: srcE, dmg: baseDmg } of _primaryHits) {
      if (_rogueSplash > 0) {
        for (const e2 of enemies.enemies.slice()) {
          if (!e2.alive || e2 === srcE) continue;
          const dd = Math.hypot(e2.x - srcE.x, e2.z - srcE.z);
          if (dd > 2.6 + (e2.radius || 0.4)) continue;
          const sd = baseDmg * 0.35 * _rogueSplash;
          noteDroneEvent(e2, 'player_attack'); // 玩家子弹溅射到的敌人也视为玩家攻击目标
          killCtx = { weaponId: combat.weaponId, weaponName: '爆裂弹', special: true };
          const k2 = enemies.damageEnemy(e2, sd, 'body', (e2.x - srcE.x) / (dd || 1), (e2.z - srcE.z) / (dd || 1), 0.06);
          killCtx = null; splashHits++;
          if (!k2) spawnDmgText(e2.x, e2.root.position.y + (e2.spec.flying ? 0.4 : e2.spec.height * 0.78), e2.z, Math.round(sd), 'crit');
          else killedAny = true;
        }
      }
      if (_rogueChain > 0) {
        const cands = [];
        for (const e2 of enemies.enemies) { if (!e2.alive || e2 === srcE) continue; const dd = Math.hypot(e2.x - srcE.x, e2.z - srcE.z); if (dd > 0.25 && dd < 7.5) cands.push({ e2, dd }); }
        cands.sort((a, b) => a.dd - b.dd);
        for (const { e2 } of cands.slice(0, 2 * _rogueChain)) {
          if (!e2.alive) continue;
          const cd = baseDmg * 0.45 * _rogueChain;
          noteDroneEvent(e2, 'player_attack'); // 玩家子弹连锁到的敌人也视为玩家攻击目标
          killCtx = { weaponId: combat.weaponId, weaponName: '连锁电弧', special: true };
          const k2 = enemies.damageEnemy(e2, cd, 'body', (e2.x - srcE.x) / 3.0, (e2.z - srcE.z) / 3.0, 0.04);
          killCtx = null; chainHits++;
          if (!k2) spawnDmgText(e2.x, e2.root.position.y + (e2.spec.flying ? 0.4 : e2.spec.height * 0.78), e2.z, Math.round(cd), 'drone');
          else killedAny = true;
        }
      }
    }
  }
  // BUILD 68.5 肉鸽词条：爆头回匣（爆头击杀回弹匣 2 发/层）
  if (headAny && killedAny && _rogueHeadAmmo > 0 && a) {
    const cap = magCap(id), before = a.mag;
    a.mag = Math.min(cap, a.mag + 2 * _rogueHeadAmmo); gainedHeadAmmo = a.mag - before;
  }
  if (hits.size) { showHitmarker(killedAny ? (headAny ? 'kill kill-head' : 'kill') : (headAny ? 'head' : '')); audio.hitmarker(killedAny ? 'kill' : (headAny ? 'head' : 'normal')); }
  else if (hitWallAny && Math.random() < 0.35) audio.mech('hit');
  window.__lastShot = { t: +combat.clock.toFixed(2), weapon: id, pellets: st.pellets, primaryHits: hits.size, pierceHits, splashHits, chainHits, killedAny, headAny, headAmmoRounds: gainedHeadAmmo, damage: +st.dmg.toFixed(1), rpm: +st.rpm.toFixed(1), rogue: { splash: _rogueSplash, chain: _rogueChain, pierce: _roguePierce, head_ammo: _rogueHeadAmmo } };

  updateWeaponHUD(false);
  if (a.mag <= 0 && a.reserve > 0) { /* 空仓自动换弹由 tryShoot 下一次触发 */ }
  if (a.mag <= 0 && a.reserve <= 0) audio.mech('dry');
}

// ---- 开火 / 换弹 / 武器输入（updatePlaying 中调用） ----
function handleCombatInputs(dt) {
  combat.equipLock = Math.max(0, combat.equipLock - dt);
  // 切枪键
  for (let i = 0; i < WEAPON_ORDER.length; i++) if (actionPressed('weapon' + (i + 1))) switchWeapon(WEAPON_ORDER[i]);
  if (actionPressed('weapon_next')) cycleWeapon(1);
  if (actionPressed('weapon_prev')) cycleWeapon(-1);
  if (actionPressed('reload')) startReload();
  // 技能
  if (actionPressed('skill1')) useSkill('dash');
  if (actionPressed('skill2')) useSkill('pulse');
  if (actionPressed('skill3')) useSkill('focus');
  if (actionPressed('skill4')) useSkill('overload');
  if (actionPressed('aux1')) toggleDroneDeploy();

  // 开火（M890 装填中已有弹可随时开火打断；其余枪换弹中不可开火）
  const m890Break = combat.reload && combat.reload.id === 'm890' && combat.ammo.m890.mag > 0 && actionDown('fire');
  if ((!combat.reload || m890Break) && combat.equipLock <= 0) {
    tryShoot();
    // 空仓自动换弹
    const a = currentAmmo(); if (a && a.mag <= 0 && a.reserve > 0 && !combat.reload && !actionDown('fire') && combat.clock > (combat._autoReloadAt || 0) + 0.15) { combat._autoReloadAt = combat.clock; startReload(); }
  }
  // 换弹进度：独立机械时间轴 + 逐发装填/空仓挂机卡点
  if (combat.reload) {
    const r = combat.reload; r.t += dt; const id = r.id;
    if (r.kind === 'shell') {
      const a = combat.ammo[id], cap = magCap(id);
      if (a.reloading) a.reloadTimer = Math.max(0, r.dur - r.t);
      // 每发在周期 62% 处推入到位并立刻结算弹药，保证中途打断不丢已装弹
      while (r.loaded < r.need && a.mag < cap && a.reserve > 0 && r.t >= (r.loaded * r.shellDur + r.shellDur * 0.62)) {
        a.mag++; a.reserve--; r.loaded++;
        audio.mech('shellIn'); shake = Math.min(0.5, shake + 0.018); updateWeaponHUD(true);
      }
      if (r.pumpAt != null && r.t >= r.pumpAt + 0.05 && !r.pumpSfx) {
        r.pumpSfx = true; audio.mech('pump'); shake = Math.min(0.5, shake + 0.07); fovKick -= 0.35;
      }
      weapons.setReloading(clamp(r.t / r.dur, 0, 1));
      if (r.loaded >= r.need && r.t >= r.dur) finishReload();
    } else {
      const p01 = clamp(r.t / r.dur, 0, 1);
      syncCurrentAmmoReloadTimer();
      weapons.setReloading(p01);
      const cues = RELOAD_CUES[id] || [];
      while (r.cueIdx < cues.length && p01 >= cues[r.cueIdx].p) {
        const c = cues[r.cueIdx++];
        if (c.req === 'empty' && !r.empty) continue;
        audio.mech(c.sfx);
        if (c.shake) shake = Math.min(0.5, shake + c.shake);
      }
      if (r.t >= r.dur) finishReload();
    }
  } else weapons.setReloading(0);
  // AX-338 拉栓时序（与 playerModel 的 0.82s 拉栓动画一致）：后拉到底 0.30s 拉栓音 + 镜头轻晃，0.55s 推回闭锁轻震
  if (combat.boltAction) {
    const b = combat.boltAction; b.t += dt;
    // BUILD 67.5：AX-338 开火后拉栓三段真实卡点（提栓解锁 0.10s → 后拉抛壳 0.34s → 前推闭锁 0.68s）
    if (!b.liftDone && b.t >= 0.10) { b.liftDone = true; audio.mech('boltLift'); shake = Math.min(0.5, shake + 0.035); fovKick -= 0.20; }
    if (!b.sfxDone && b.t >= 0.34) { b.sfxDone = true; audio.mech('bolt'); shake = Math.min(0.5, shake + 0.095); fovKick -= 0.5; }
    if (!b.pushDone && b.t >= 0.58) { b.pushDone = true; }
    if (!b.closeDone && b.t >= 0.68) { b.closeDone = true; audio.mech('boltClose'); shake = Math.min(0.5, shake + 0.07); fovKick += 0.22; }
    if (b.t >= b.dur) combat.boltAction = null;
  }
  // 散布/后坐力回收
  combat.bloom = Math.max(0, combat.bloom - dt * (0.035 + combat.bloom * 2.2));
  // BUILD 63：积分弹簧阻尼后坐力（120Hz 子步进，帧率无关），把弹簧位移增量加到视角并自然回正
  {
    const sp = combat.recSpring;
    if (sp) {
      const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
      const py0 = sp.y, px0 = sp.x;
      for (let i = 0; i < n; i++) {
        const ay = -420 * sp.y - 34 * sp.yv; sp.yv += ay * h; sp.y += sp.yv * h;
        const ax = -500 * sp.x - 39 * sp.xv; sp.xv += ax * h; sp.x += sp.xv * h;
      }
      player.pitch = clamp(player.pitch + (sp.y - py0), -1.45, 1.45);
      player.yaw += (sp.x - px0);
      const rd = window.__recoilDebug || (window.__recoilDebug = { pitchOffset: 0, yawOffset: 0, yv: 0, xv: 0, shots: 0 });
      rd.pitchOffset = sp.y; rd.yawOffset = sp.x; rd.yv = sp.yv; rd.xv = sp.xv;
      if (Math.abs(sp.y) < 1e-4 && Math.abs(sp.yv) < 1e-3) { sp.y = 0; sp.yv = 0; }
      if (Math.abs(sp.x) < 1e-4 && Math.abs(sp.xv) < 1e-3) { sp.x = 0; sp.xv = 0; }
    }
  }
  // 技能 CD
  for (const k of SKILL_KEYS) {
    if (combat.cds[k] > 0) combat.cds[k] = Math.max(0, combat.cds[k] - dt);
  }
  if (combat.focusT > 0) { combat.focusT -= dt; if (combat.focusT <= 0) { combat.focusT = 0; } }
  if (combat.overT > 0) { combat.overT -= dt; if (combat.overT <= 0) { combat.overT = 0; } }
  if (player.invuln > 0) player.invuln -= dt;
}

function skillCd(k) {
  let base = SKILL_DEFS[k].cds[combat.skills[k].lvl - 1];
  if (k === 'dash' && world && world.mode === 'act1') base *= Math.max(0.35, 1 - 0.15 * rogueCount('speed_dash'));
  return Math.max(0.5, base * (1 - 0.12 * combat.perks.cd));
}
function useSkill(k) {
  const s = combat.skills[k], d = SKILL_DEFS[k];
  if (!s.unlocked) { showToast(`${d.n} 尚未解锁（Lv.${d.unlockLv} 解锁）`); audio.mech('deny'); return; }
  if (combat.cds[k] > 0) { audio.mech('deny'); return; }
  const lv = s.lvl;
  if (k === 'dash') {
    let dx = -Math.sin(player.yaw), dz = -Math.cos(player.yaw);
    if (input.stickActive && Math.hypot(input.mx, input.my) > 0.2) {
      dx = (-Math.sin(player.yaw)) * input.my + Math.cos(player.yaw) * input.mx;
      dz = (-Math.cos(player.yaw)) * input.my + (-Math.sin(player.yaw)) * input.mx;
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    } else {
      if (actionDown('left')) { const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw); dx -= rx; dz -= rz; }
      if (actionDown('right')) { const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw); dx += rx; dz += rz; }
      if (actionDown('back')) { dx += Math.sin(player.yaw); dz += Math.cos(player.yaw); }
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    }
    player.dashT = 0.2; player.dashX = dx; player.dashZ = dz; player.invuln = 0.42; fovKick = 9;
    combat.cds.dash = skillCd('dash'); audio.mech('dash');
  } else if (k === 'pulse') {
    const baseR = d.radius[lv - 1] * (1 + 0.15 * combat.perks.skillDmg), baseD = d.dmg[lv - 1] * (1 + 0.15 * combat.perks.skillDmg), stun = d.stun[lv - 1];
    combat.cds.pulse = skillCd('pulse'); audio.mech('pulse'); shake = Math.min(0.7, shake + 0.45);
    triggerPulseFx(baseR);
    const _pulseHitList = [];
    for (let i = enemies.enemies.length - 1; i >= 0; i--) {
      const e = enemies.enemies[i]; if (!e.alive) continue;
      const dd = Math.hypot(e.x - player.x, e.z - player.z);
      if (dd <= baseR + e.radius) {
        _pulseHitList.push({ e, dd });
        killCtx = { weaponId: 'knife', weaponName: '脉冲震爆', special: true };
        const killed = enemies.damageEnemy(e, baseD * (e.spec.boss ? 0.7 : 1), 'body', (e.x - player.x) / (dd || 1), (e.z - player.z) / (dd || 1), e.spec.boss ? 0.2 : 2.4);
        killCtx = null;
        if (!killed) { e.stunT = stun; spawnDmgText(e.x, e.root.position.y + e.spec.height * 0.7, e.z, Math.round(baseD), 'crit'); }
      }
    }
    // BUILD 68.7.7：脉冲震爆命中多个敌人时，取其中最近的存活者作为浮游炮事件目标
    _pulseHitList.sort((a, b) => a.dd - b.dd);
    const _pulseEv = _pulseHitList.find(x => x.e && x.e.alive);
    if (_pulseEv) noteDroneEvent(_pulseEv.e, 'player_attack');
  } else if (k === 'focus') {
    combat.focusT = d.dur[lv - 1]; combat.cds.focus = skillCd('focus'); audio.mech('focus');
  } else if (k === 'overload') {
    combat.overT = d.dur[lv - 1]; combat.cds.overload = skillCd('overload'); audio.mech('over');
  }
}

// ---- 脉冲视觉 ----
let pulseFxMesh = null, pulseFxT = -1;
function initPulseFx() {
  const g = new THREE.RingGeometry(0.86, 1.0, 64);
  const m = new THREE.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  pulseFxMesh = new THREE.Mesh(g, m); pulseFxMesh.rotation.x = -Math.PI / 2; pulseFxMesh.visible = false; scene.add(pulseFxMesh);
}
function triggerPulseFx(radius) {
  pulseFxMesh.position.set(player.x, player.y + 1.0, player.z);
  pulseFxMesh.userData.radius = radius; pulseFxT = 0; pulseFxMesh.visible = true;
}

// ---- 浮游炮：BUILD 50 高细节武装四旋翼攻击无人机（参考《明日方舟》敌方旋翼无人机 + 攻击型四旋翼）
// 深灰磷化钢骨架 + 做旧军绿装甲板 + 四旋翼涵道护圈 + 前置红色光电球 + 腹部三管机炮转塔 + 侧挂微型火箭巢
let _droneMats = null, _droneRotorTex = null;
function droneMaterials() {
  if (_droneMats) return _droneMats;
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ envMapIntensity: 1.15 }, o));
  _droneMats = {
    steel: std({ color: 0x3a464e, roughness: 0.34, metalness: 0.88, envMapIntensity: 1.55 }),
    dark: std({ color: 0x1b2226, roughness: 0.46, metalness: 0.66, envMapIntensity: 1.1 }),
    armor: std({ color: 0x606b59, roughness: 0.54, metalness: 0.46, envMapIntensity: 1.05 }),
    armor2: std({ color: 0x7c8775, roughness: 0.58, metalness: 0.40, envMapIntensity: 0.95 }),
    accent: std({ color: 0xc0521e, roughness: 0.46, metalness: 0.42, envMapIntensity: 1.0 }),
    rubber: std({ color: 0x0b0d0e, roughness: 0.85, metalness: 0.05, envMapIntensity: 0.4 }),
    brass: std({ color: 0x8a6a32, roughness: 0.42, metalness: 0.88, envMapIntensity: 1.2 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x2a0704, emissive: 0xff3a18, emissiveIntensity: 3.2, roughness: 0.12, metalness: 0.45, toneMapped: false, fog: false }),
    eyeCyan: new THREE.MeshStandardMaterial({ color: 0x051a20, emissive: 0x4ddcff, emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.5 }),
    navRed: new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false, fog: false }),
    navGreen: new THREE.MeshBasicMaterial({ color: 0x3cff78, toneMapped: false, fog: false }),
    navWhite: new THREE.MeshBasicMaterial({ color: 0xeaf4ff, toneMapped: false, fog: false }),
    blade: std({ color: 0x121618, roughness: 0.42, metalness: 0.5 }),
    blur: new THREE.MeshBasicMaterial({ color: 0xa7b4bc, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending }),
    lensBlue: new THREE.MeshStandardMaterial({ color: 0x162e3a, roughness: 0.05, metalness: 0.7, envMapIntensity: 2.4, transparent: true, opacity: 0.72, emissive: 0x123c50, emissiveIntensity: 0.6 }),
    cable: std({ color: 0x0a0b0c, roughness: 0.72, metalness: 0.15 }),
  };
  if (!_droneRotorTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128);
    g.translate(64, 64);
    for (let i = 0; i < 38; i++) { g.strokeStyle = `rgba(210,225,235,${0.10 + Math.random() * 0.22})`; g.lineWidth = 1 + Math.random() * 2.2; g.beginPath(); g.arc(0, 0, 16 + Math.random() * 44, Math.random() * 6.28, Math.random() * 6.28 + 0.8 + Math.random() * 1.6); g.stroke(); }
    const gr = g.createRadialGradient(0, 0, 4, 0, 0, 62); gr.addColorStop(0, 'rgba(220,235,245,0.05)'); gr.addColorStop(0.55, 'rgba(205,220,232,0.28)'); gr.addColorStop(0.92, 'rgba(210,225,235,0.10)'); gr.addColorStop(1, 'rgba(210,225,235,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 62, 0, 6.283); g.fill();
    _droneRotorTex = new THREE.CanvasTexture(c); _droneRotorTex.colorSpace = THREE.SRGBColorSpace;
  }
  return _droneMats;
}
function buildTacticalDrone() {
  const M = droneMaterials();
  const root = new THREE.Group(); root.name = 'AttackDrone';
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, shadow = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = true; parent.add(m); return m;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const C = (rt, rb, h, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const S = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
  // —— 中央机身：八边形主装甲仓 + 顶部设备舱 + 尾部电池组 ——
  const body = new THREE.Group(); root.add(body);
  add(body, C(0.20, 0.25, 0.145, 8), M.steel, 0, -0.01, 0, 0, Math.PI / 8, 0);
  add(body, B(0.33, 0.07, 0.46), M.armor, 0, 0.075, -0.01);
  add(body, B(0.25, 0.055, 0.19), M.armor2, 0, 0.035, -0.255, 0.24, 0, 0); // 前部倾斜鼻锥甲
  add(body, B(0.26, 0.085, 0.16), M.dark, 0, 0.068, 0.215);                 // 尾部电池/飞控舱
  add(body, B(0.28, 0.03, 0.045), M.accent, 0, 0.119, 0.19);                 // 橙色识别条
  add(body, B(0.34, 0.035, 0.10), M.armor2, 0, 0.105, -0.08);
  for (let i = 0; i < 5; i++) add(body, B(0.020, 0.040, 0.115), M.steel, -0.08 + i * 0.04, 0.132, 0.045); // 顶部散热鳍
  for (const sx of [-1, 1]) {
    add(body, B(0.045, 0.10, 0.26), M.armor, sx * 0.205, 0.018, 0.0, 0, 0, sx * 0.18);
    add(body, B(0.028, 0.045, 0.18), M.dark, sx * 0.232, 0.038, 0.0);
    add(body, C(0.030, 0.030, 0.135, 10), M.steel, sx * 0.125, -0.092, 0.07, Math.PI / 2, 0, 0); // 侧挂微型火箭巢
    for (const yy of [-0.055, 0.055]) add(body, C(0.030, 0.030, 0.018, 10), M.dark, sx * 0.125 + yy, -0.092, 0.138, Math.PI / 2, 0, 0);
    add(body, B(0.022, 0.016, 0.20), M.accent, sx * 0.241, -0.02, -0.015);
  }
  // 机腹装甲与散热口
  add(body, B(0.26, 0.05, 0.34), M.dark, 0, -0.095, -0.01);
  add(body, B(0.20, 0.022, 0.055), M.eyeCyan, 0, -0.123, 0.07, 0, 0, 0, 1, 1, 1, false);
  // 尾部双天线 + 警示灯 + 线缆
  add(body, C(0.006, 0.008, 0.24, 6), M.steel, -0.095, 0.20, 0.235, 0.16, 0, 0.12);
  add(body, C(0.004, 0.005, 0.16, 6), M.steel, 0.10, 0.16, 0.24, 0.22, 0, -0.18);
  add(body, S(0.016, 8, 6), M.navRed, -0.112, 0.323, 0.27, 0, 0, 0, 1, 1, 1, false);
  add(body, S(0.024, 10, 8), M.navRed, 0.0, 0.145, 0.286, 0, 0, 0, 1, 1, 0.6, false);
  add(body, B(0.13, 0.022, 0.012), M.navWhite, 0.0, 0.108, 0.298, 0, 0, 0, 1, 1, 1, false);
  const cableCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.11, 0.06, 0.20), new THREE.Vector3(-0.16, 0.09, 0.12), new THREE.Vector3(-0.18, 0.075, 0.02), new THREE.Vector3(-0.13, 0.095, -0.08)]);
  add(body, new THREE.TubeGeometry(cableCurve, 14, 0.007, 5, false), M.cable, 0, 0, 0, 0, 0, 0, 1, 1, 1, false);
  const cableCurve2 = new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 0.065, 0.19), new THREE.Vector3(0.175, 0.09, 0.10), new THREE.Vector3(0.17, 0.08, -0.01), new THREE.Vector3(0.12, 0.098, -0.10)]);
  add(body, new THREE.TubeGeometry(cableCurve2, 14, 0.006, 5, false), M.cable, 0, 0, 0, 0, 0, 0, 1, 1, 1, false);

  // —— 前置光电传感器球（红色主眼 + 辅助镜头 + 遮光罩）——
  const eyeG = new THREE.Group(); eyeG.position.set(0, -0.005, -0.265); body.add(eyeG);
  add(eyeG, C(0.045, 0.052, 0.06, 12), M.dark, 0, 0, 0.02, Math.PI / 2, 0, 0);
  add(eyeG, C(0.060, 0.066, 0.018, 16), M.steel, 0, 0, -0.012, Math.PI / 2, 0, 0);
  const eyeMat = M.eye.clone();
  const eyeLens = add(eyeG, S(0.045, 16, 12), eyeMat, 0, 0, -0.03, 0, 0, 0, 1, 0.86, 0.62, false);
  add(eyeG, new THREE.TorusGeometry(0.043, 0.007, 6, 18), M.steel, 0, 0, -0.047);
  add(eyeG, S(0.013, 8, 6), M.lensBlue, -0.038, 0.018, -0.036, 0, 0, 0, 1, 1, 0.5, false);
  add(eyeG, S(0.009, 8, 6), M.eyeCyan, 0.038, 0.018, -0.036, 0, 0, 0, 1, 1, 0.5, false);
  add(eyeG, B(0.145, 0.018, 0.06), M.armor, 0, 0.062, -0.018, 0.16, 0, 0); // 遮光檐

  // —— 四旋翼：X 形碳钢机臂 + 涵道护圈 + 电机 + 三叶桨 + 旋转模糊盘 + 航行灯 ——
  const rotors = [];
  const armDefs = [[1, -1, 0xff3020], [-1, 1, 0x3cff78], [1, 1, 0xff3020], [-1, -1, 0x3cff78]];
  for (let i = 0; i < 4; i++) {
    const [sx, sz, navHex] = armDefs[i];
    const armG = new THREE.Group(); armG.position.set(sx * 0.20, 0.02, sz * 0.18); body.add(armG);
    const ang = Math.atan2(-sz, sx); armG.rotation.y = ang;
    // 机臂（从机身斜伸出去 0.36m）
    add(armG, B(0.40, 0.046, 0.062), M.steel, 0.18, 0, 0);
    add(armG, B(0.18, 0.028, 0.085), M.armor, 0.08, 0.035, 0);
    add(armG, B(0.24, 0.022, 0.072), M.armor2, 0.31, 0.032, 0);
    add(armG, C(0.034, 0.034, 0.075, 12), M.dark, 0.40, -0.012, 0);
    add(armG, C(0.044, 0.040, 0.036, 14), M.steel, 0.40, 0.035, 0);
    // 涵道护圈（上下双环 + 4 根支撑柱）
    add(armG, new THREE.TorusGeometry(0.245, 0.016, 8, 28), M.steel, 0.40, 0.058, 0, Math.PI / 2, 0, 0);
    add(armG, new THREE.TorusGeometry(0.258, 0.009, 6, 28), M.armor, 0.40, 0.008, 0, Math.PI / 2, 0, 0);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.3; add(armG, B(0.014, 0.075, 0.014), M.dark, 0.40 + Math.cos(a) * 0.248, 0.032, Math.sin(a) * 0.248); }
    // 三叶螺旋桨（绕 Y 轴旋转） + 模糊盘
    const prop = new THREE.Group(); prop.position.set(0.40, 0.078, 0); armG.add(prop);
    for (let b = 0; b < 3; b++) { const bg = new THREE.Group(); bg.rotation.y = b * Math.PI * 2 / 3; prop.add(bg); add(bg, B(0.215, 0.009, 0.034), M.blade, 0.115, 0, 0, 0, 0, 0.10, 1, 1, 1, false); }
    add(armG, C(0.022, 0.022, 0.022, 10), M.steel, 0.40, 0.082, 0); // 桨帽
    const blur = add(armG, new THREE.CircleGeometry(0.238, 24), M.blur, 0.40, 0.084, 0, -Math.PI / 2, 0, 0, 1, 1, 1, false); blur.material = M.blur; blur.renderOrder = 2;
    // 航灯（红/绿）
    const navM = navHex === 0xff3020 ? M.navRed : M.navGreen;
    add(armG, S(0.014, 8, 6), navM, 0.40, 0.042, -0.27, 0, 0, 0, 1, 1, 1, false);
    rotors.push({ prop, blur, dir: i % 2 ? 1 : -1 });
  }
  // 旋翼旋转模糊盘贴图（每个桨共享）
  root.traverse(o => { if (o.isMesh && o.material === M.blur) { o.material = M.blur.clone(); o.material.map = _droneRotorTex; o.material.opacity = 0.15; } });

  // —— 腹部机炮转塔：吊架 + 俯仰机炮 + 三管旋转炮管 + 供弹鼓 + 枪口焰挂点 ——
  const gunYaw = new THREE.Group(); gunYaw.position.set(0, -0.125, -0.115); root.add(gunYaw);
  add(gunYaw, C(0.060, 0.072, 0.055, 12), M.steel, 0, -0.015, 0);
  add(gunYaw, B(0.045, 0.065, 0.055), M.dark, 0, 0.025, 0);
  const gunPitch = new THREE.Group(); gunPitch.position.set(0, -0.075, 0); gunYaw.add(gunPitch);
  add(gunPitch, B(0.11, 0.10, 0.24), M.dark, 0, 0, -0.055);
  add(gunPitch, B(0.085, 0.058, 0.17), M.armor, 0, 0.028, -0.12);
  add(gunPitch, B(0.024, 0.018, 0.09), M.accent, 0, 0.064, -0.14);
  add(gunPitch, C(0.048, 0.056, 0.075, 14), M.steel, 0.082, -0.035, 0.045, 0, 0, Math.PI / 2); // 侧挂弹鼓
  add(gunPitch, C(0.020, 0.020, 0.022, 10), M.brass, 0.126, -0.035, 0.045, 0, 0, Math.PI / 2);
  // 三联装旋转炮管
  const barrels = new THREE.Group(); barrels.position.set(0, -0.015, -0.17); gunPitch.add(barrels);
  add(barrels, C(0.040, 0.046, 0.09, 14), M.steel, 0, 0, 0.03, Math.PI / 2, 0, 0);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3, bx = Math.cos(a) * 0.026, by = Math.sin(a) * 0.026;
    add(barrels, C(0.0095, 0.0105, 0.36, 10), M.steel, bx, by, -0.16, Math.PI / 2, 0, 0);
    add(barrels, C(0.014, 0.014, 0.045, 10), M.dark, bx, by, -0.325, Math.PI / 2, 0, 0); // 制退器
  }
  for (const zz of [-0.07, -0.18, -0.27]) add(barrels, C(0.041, 0.041, 0.014, 14), M.dark, 0, 0, zz, Math.PI / 2, 0, 0);
  add(gunPitch, B(0.035, 0.032, 0.065), M.dark, -0.062, 0.005, -0.20);
  add(gunPitch, S(0.010, 8, 6), M.navRed, -0.062, 0.005, -0.236, 0, 0, 0, 1, 1, 1, false);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.36); barrels.add(muzzle);
  // 机腹探照灯：BUILD 59 改为常驻场景的对象池灯光（不随无人机 visible 切换，避免 NUM_SPOT_LIGHTS 变化触发全场景着色器重编译）
  const spot = new THREE.SpotLight(0xffd7a0, 0.0, 16, 0.36, 0.65, 1.6); spot.position.set(0, -0.13, -0.16); spot.castShadow = false;
  const spotTarget = new THREE.Object3D(); spotTarget.position.set(0, -1.0, -5.0); spot.target = spotTarget;
  root.userData = { rotors, gunYaw, gunPitch, barrels, muzzle, eyeMat, spot, spotTarget, rotorsSpin: 0 };
  return root;
}

// BUILD 59：无人机对象池——加载阶段一次性建好 3 架并常驻 scene，部署/收回只切 visible + 灯强度，禁止现场建几何/材质
const drones = [];
const dronePool = [];
const _droneSpotV = new THREE.Vector3();
function ensureDronePool() {
  while (dronePool.length < 3) {
    const m = buildTacticalDrone(); m.visible = false; scene.add(m);
    const ud = m.userData; const spot = ud.spot, tgt = ud.spotTarget;
    if (spot) { spot.intensity = 0.0; spot.visible = true; if (tgt) { tgt.visible = true; scene.add(spot); scene.add(tgt); spot.target = tgt; } }
    const i = dronePool.length;
    dronePool.push({ mesh: m, spot, spotTarget: tgt, active: false, cd: 0.15 + Math.random() * 0.4, seed: Math.random() * 100, offAng: 0, r: 5.2, h: 3.0,
      angNoise: (Math.random() * 2 - 1) * 0.6, angVel: 0, rNoise: 0, hNoise: 0, angTarget: 0, yaw: 0, firing: 0, spin: 0 });
  }
}
function ensureDrones() {
  ensureDronePool();
  const want = (combat.drone.unlocked && combat.drone.deployed !== false) ? droneCount(combat.drone.lvl) : 0;
  for (let i = 0; i < dronePool.length; i++) {
    const d = dronePool[i], on = i < want;
    if (!on) {
      d.active = false; d.mesh.visible = false; if (d.spot) d.spot.intensity = 0.0;
      continue;
    }
    if (!d.active) {
      d.active = true; d.mesh.visible = true; d.cd = 0.15 + Math.random() * 0.4; d.firing = 0; d.yaw = player.yaw || 0; d.seed = Math.random() * 100;
      d.mesh.position.set(player.x + (i === 0 ? -4.5 : i === 1 ? 4.5 : 0), player.y + 4.3, player.z - 7.5);
    }
    if (d.spot) d.spot.intensity = 6.0;
  }
  drones.length = 0; for (let i = 0; i < want; i++) drones.push(dronePool[i]);
}
// BUILD 68.7.7：浮游炮索敌削弱（类《我的世界》驯服狼逻辑）
// 仅攻击：① 最近打中玩家本体的敌人 ② 玩家最近攻击过的敌人 ③ 离玩家足够近且位于玩家视野锥内的敌人
const DRONE_CLOSE_RANGE = 10;       // ③ 贴近玩家 10m 内
const DRONE_EVENT_RANGE = 30;       // ①② 事件目标最大交战距离（从玩家量起）
const DRONE_EVENT_MEMORY = 10;      // ①② 事件目标记忆 10 秒（期间重复受击/命中会刷新）
const DRONE_MAX_RANGE = 34;         // 浮游炮自身射程上限（保留旧值）
let droneEventTarget = null;        // { e, seq, until, kind }
function resetDroneTargeting() {
  droneEventTarget = null;
  window.__droneTargetingDebug = { reset: true, clock: +(combat.clock || 0).toFixed(2), event: null, closeCount: 0, closeSeqs: [], drones: [] };
}
function noteDroneEvent(e, kind) {
  if (!e || !e.alive || typeof e.spawnSeq !== 'number') return;
  const now = combat.clock || 0;
  droneEventTarget = { e, seq: e.spawnSeq, until: now + DRONE_EVENT_MEMORY, kind, at: now };
  if (window.__droneTargetingDebug) {
    window.__droneTargetingDebug.event = { kind, seq: e.spawnSeq, at: +now.toFixed(2), until: +(now + DRONE_EVENT_MEMORY).toFixed(2), alive: !!e.alive };
  }
}
function updateDrones(dt) {
  if (!drones.length) return;
  const lvl = combat.drone.lvl;
  const _db = rogueCount('drone_boost');
  const dmgBase = DRONE_DMG[lvl - 1] * (1 + 0.20 * combat.perks.drone + 0.06 * combat.perks.dmg) * (1 + 1.0 * _db);
  const interval = DRONE_INT[lvl - 1] / (1 + 0.25 * _db);
  const n = drones.length, t = combat.clock;
  // —— 玩家视野锥（按当前相机 FOV/宽高比换算水平半角，开镜时随实际视野收窄）——
  const _pyaw = player.yaw || 0;
  const _pfx = -Math.sin(_pyaw), _pfz = -Math.cos(_pyaw);
  const _vfov = ((camera && camera.fov) || 75) * Math.PI / 180;
  const _aspect = (camera && camera.aspect) || 1.6;
  const _halfH = Math.atan(Math.tan(_vfov * 0.5) * _aspect);
  const _viewHalf = Math.max(0.1, Math.min(Math.PI * 0.48, _halfH));
  const _viewCos = Math.cos(_viewHalf);
  // 事件目标校验：存活 + 池复用代数一致 + 未过期 + 距玩家不超过 30m
  let evTarget = null;
  if (droneEventTarget) {
    const ev = droneEventTarget, ee = ev.e;
    const okBase = !!(ee && ee.alive && ee.active !== false && ee.spawnSeq === ev.seq && t <= ev.until);
    const edx = okBase ? ee.x - player.x : 0, edz = okBase ? ee.z - player.z : 0;
    if (okBase && Math.hypot(edx, edz) <= DRONE_EVENT_RANGE) evTarget = ee;
    else droneEventTarget = null;
  }
  // ③ 近距 + 玩家视野锥内的候选敌人
  const closeTargets = [];
  for (const e of enemies.enemies) {
    if (!e.alive || e.active === false) continue;
    const dx = e.x - player.x, dz = e.z - player.z;
    const dp = Math.hypot(dx, dz);
    if (dp > DRONE_CLOSE_RANGE) continue;
    if (dp > 0.05) {
      const dot = (dx * _pfx + dz * _pfz) / dp;
      if (dot < _viewCos) continue;
    }
    closeTargets.push(e);
  }
  const _dbgDrones = [];
  for (let i = 0; i < n; i++) {
    const d = drones[i], m = d.mesh, ud = m.userData;
    // —— 宽范围随机游走编队：位于玩家前方左右 5~7m、高度 2.6~3.6m，不再头顶贴脸绕圈 ——
    const baseAng = i === 0 ? -0.84 : i === 1 ? 0.84 : (i === 2 ? Math.PI * 0.92 : 0);
    d.angTarget = baseAng + Math.sin(t * 0.19 + d.seed) * 0.20 + Math.sin(t * 0.47 + d.seed * 2.1) * 0.10;
    d.r = 7.9 + Math.sin(t * 0.23 + d.seed * 1.3) * 1.15 + Math.sin(t * 0.61 + d.seed) * 0.35;
    d.h = 4.05 + Math.sin(t * 0.31 + d.seed * 1.7) * 0.42 + Math.sin(t * 0.83 + d.seed * 0.4) * 0.12;
    const ang = (player.yaw || 0) + d.angTarget;
    let tx = player.x - Math.sin(ang) * d.r, tz = player.z - Math.cos(ang) * d.r, ty = player.y + d.h;
    // BUILD 68.5 P0：战术无人机防穿墙/穿顶棚 —— 从玩家胸口锚点向理想位置做碰撞射线，命中则沿法线方向回拉到墙前 0.55m
    const ax = player.x, ay = player.y + 1.55, az = player.z;
    let droneClamped = false, droneHit = 0, droneAnchor = null;
    try {
      const cols = (world && world.colliders) || [];
      const ddx = tx - ax, ddy = ty - ay, ddz = tz - az; const fullDist = Math.hypot(ddx, ddy, ddz) || 1e-3;
      const hitD = raycastWorld(cols, ax, ay, az, ddx / fullDist, ddy / fullDist, ddz / fullDist, fullDist);
      if (hitD < fullDist && hitD > 0) {
        const safeD = Math.max(0.9, hitD - 0.55); const f = safeD / fullDist;
        tx = ax + ddx * f; ty = ay + ddy * f; tz = az + ddz * f; droneClamped = true; droneHit = +hitD.toFixed(2);
      }
      // 若玩家本身贴墙且理想点落在墙后（hitD 很小），至少保留在玩家前方 0.9m 处
      droneAnchor = { ax: +ax.toFixed(2), ay: +ay.toFixed(2), az: +az.toFixed(2) };
    } catch (e) { }
    const s = i === 0 ? 0.93 : (i === 1 ? 0.88 : 0.80);
    const k = Math.min(1, dt * 2.25);
    const ox = m.position.x, oy = m.position.y, oz = m.position.z;
    m.position.x += (tx - ox) * k; m.position.y += (ty - oy) * k; m.position.z += (tz - oz) * k;
    // 二次保险：若插值后的实际位置与玩家锚点之间被墙体阻断，直接把无人机拉回玩家锚点方向最近合法点
    try {
      const cols = (world && world.colliders) || [];
      const rx = m.position.x - ax, ry = m.position.y - ay, rz = m.position.z - az; const rd = Math.hypot(rx, ry, rz) || 1e-3;
      const rhit = raycastWorld(cols, ax, ay, az, rx / rd, ry / rd, rz / rd, rd);
      if (rhit < rd && rhit > 0) { const f = Math.max(0.55, rhit - 0.55) / rd; m.position.set(ax + rx * f, ay + ry * f, az + rz * f); droneClamped = true; droneHit = Math.min(droneHit || 999, +rhit.toFixed(2)); }
    } catch (e) { }
    window.__droneAvoid = window.__droneAvoid || { checks: 0, clamps: 0, last: null }; window.__droneAvoid.checks++; if (droneClamped) window.__droneAvoid.clamps++;
    window.__droneAvoid.last = { drone: i, armed: !!combat.drone.deployed, clamped: droneClamped, hitDist: droneHit, anchor: droneAnchor, pos: [+m.position.x.toFixed(2), +m.position.y.toFixed(2), +m.position.z.toFixed(2)], ideal: [+tx.toFixed(2), +ty.toFixed(2), +tz.toFixed(2)], method: 'ray_from_player_anchor_clamp_0.55m' };
    const vx = (m.position.x - ox) / Math.max(dt, 0.001), vz = (m.position.z - oz) / Math.max(dt, 0.001);
    const speed = Math.hypot(vx, vz);
    // 轻微机身倾斜/俯仰（飞行手感）
    const bank = clamp(-vx * 0.09, -0.32, 0.32), tilt = clamp(vz * 0.06, -0.22, 0.22);
    // 推进器旋转 + 模糊盘呼吸
    ud.rotorsSpin += dt * 46;
    for (const r of ud.rotors) { r.prop.rotation.y += dt * 46 * r.dir; r.blur.material.opacity = 0.12 + 0.05 * Math.sin(t * 7 + d.seed); }
    ud.barrels.rotation.z += dt * (d.firing > 0 ? 30 : 0);
    if (ud.eyeMat) ud.eyeMat.emissiveIntensity = 2.6 + Math.sin(t * 6 + d.seed) * 0.7 + (d.firing > 0 ? 1.6 : 0);
    // —— BUILD 68.7.7 索敌：仅事件目标（受击来源/玩家攻击）或 10m 内且玩家视野内的最近无遮挡敌人 ——
    let best = null, bestD = DRONE_MAX_RANGE, bestReason = '';
    const px = m.position.x, py = m.position.y, pz = m.position.z;
    const _cols = (world && world.colliders) || [];
    const tryDroneTarget = (e) => {
      if (!e || !e.alive) return 0;
      const ey = e.root.position.y + (e.spec.flying ? 0 : e.height * 0.6);
      const dx = e.x - px, dy = ey - py, dz = e.z - pz; const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.05 || dist > DRONE_MAX_RANGE) return 0;
      const wallT = raycastWorld(_cols, px, py - 0.2, pz, dx / dist, (ey - (py - 0.2)) / dist, dz / dist, dist);
      if (wallT < dist - 0.5) return 0;
      return dist;
    };
    if (evTarget) {
      const d0 = tryDroneTarget(evTarget);
      if (d0 > 0) { best = evTarget; bestD = d0; bestReason = 'event'; }
    }
    if (!best) {
      for (const e of closeTargets) {
        const d0 = tryDroneTarget(e);
        if (d0 > 0 && d0 < bestD) { best = e; bestD = d0; bestReason = 'close_view'; }
      }
    }
    _dbgDrones.push({ i, targetSeq: best ? best.spawnSeq : null, reason: bestReason || null, dist: best ? +bestD.toFixed(2) : null });
    let yawT = Math.atan2(-(player.x - px), -(player.z - pz)) + d.angTarget * 0.24;
    if (best) {
      const bp = best.root.position, ey = bp.y + (best.spec.flying ? 0 : best.spec.height * 0.6);
      yawT = Math.atan2(-(best.x - px), -(best.z - pz));
      const dy = ey - (py - 0.16), dxz = Math.hypot(best.x - px, best.z - pz);
      ud.gunPitch.rotation.x = Math.atan2(dy, dxz) - 0.04;
    } else ud.gunPitch.rotation.x *= 0.9;
    // 平滑转向
    let dyaw = yawT - d.yaw; while (dyaw > Math.PI) dyaw -= Math.PI * 2; while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    d.yaw += dyaw * Math.min(1, dt * 3.2);
    m.rotation.set(tilt + Math.sin(t * 1.3 + d.seed) * 0.025, d.yaw, bank + Math.sin(t * 1.7 + d.seed * 0.7) * 0.02, 'YXZ');
    m.scale.setScalar(s);
    // 探照灯跟随无人机位置与朝向（常驻灯光只改位置/强度）
    if (d.spot && d.spotTarget) {
      d.spot.intensity = 6.0;
      m.updateMatrixWorld(true);
      _droneSpotV.set(0, -0.13, -0.16); m.localToWorld(_droneSpotV); d.spot.position.copy(_droneSpotV);
      d.spotTarget.position.set(m.position.x - Math.sin(d.yaw) * 5.0, m.position.y - 1.0, m.position.z - Math.cos(d.yaw) * 5.0);
      d.spotTarget.updateMatrixWorld();
    }
    d.firing = Math.max(0, d.firing - dt);
    d.cd -= dt;
    if (best && d.cd <= 0) {
      d.cd = interval; d.firing = 0.16;
      m.updateMatrixWorld(true);
      const origin = new THREE.Vector3(); ud.muzzle.getWorldPosition(origin);
      const aimY = best.root.position.y + (best.spec.flying ? 0 : best.height * 0.6);
      const target = new THREE.Vector3(best.x, aimY, best.z);
      spawnTracer(origin, target, 0x7fe6ff);
      killCtx = { weaponId: 'knife', weaponName: '浮游炮', special: true };
      const killed = enemies.damageEnemy(best, dmgBase, 'body', (best.x - px), (best.z - pz), 0.1);
      killCtx = null;
      if (!killed) spawnDmgText(best.x, aimY + 0.35, best.z, Math.round(dmgBase), 'drone');
      audio._tone && audio._tone(1480, 0.035, 0.05, 'sine', -500);
    }
  }
  window.__droneTargetingDebug = {
    at: +performance.now().toFixed(1), clock: +t.toFixed(2),
    params: { closeRange: DRONE_CLOSE_RANGE, eventRange: DRONE_EVENT_RANGE, eventMemory: DRONE_EVENT_MEMORY, maxRange: DRONE_MAX_RANGE, viewHalfDeg: +(_viewHalf * 180 / Math.PI).toFixed(1), viewCos: +_viewCos.toFixed(3) },
    event: droneEventTarget ? { kind: droneEventTarget.kind, seq: droneEventTarget.seq, until: +droneEventTarget.until.toFixed(2), valid: !!evTarget, alive: !!droneEventTarget.e.alive } : null,
    closeCount: closeTargets.length, closeSeqs: closeTargets.map(e => e.spawnSeq), drones: _dbgDrones
  };
}

// ============================================================
//  成长：经验 / 升级 / 强化卡 / 改装
// ============================================================
function addXP(n) {
  combat.xp += n;
  // BUILD 68：Act1 不启用旧升级弹窗 / 旧里程碑解锁，也不写旧存档；成长由后续烬印系统承接
  if (world && world.mode === 'act1') { return; }
  while (combat.xp >= combat.xpNeed) {
    combat.xp -= combat.xpNeed;
    levelUp();
  }
  saveProgress();
}
function levelUp() {
  combat.level++;
  combat.xpNeed = 40 + (combat.level - 1) * 30;
  combat.upgradePoints++;
  heal(15, true);
  audio.mech('level');
  const unlocks = MILESTONES[combat.level] || [];
  for (const u of unlocks) unlockItem(u);
  combat.pendingLevelUps.push(combat.level);
  refreshWeaponBar(); updateWeaponHUD(true);
  saveProgress();
  if (gameState === 'playing' || gameState === 'levelup') openLevelUp();
}
function unlockItem(u) {
  if (u.type === 'weapon') {
    const d = WEAPONS[u.key]; combat.owned[u.key] = true; combat.levels[u.key] = Math.max(1, combat.levels[u.key]); giveAmmoFull(u.key);
    if (loadoutEnabled() && !isWeaponCarried(u.key)) addToLoadout(u.key, { soft: true, source: 'milestone' });
    addKillFeed(`解锁武器 <b>${d.short}</b>`, '', true);
    showBanner(`解锁武器 · <em>${d.cn}</em>`, `${d.cls} · ${loadoutEnabled() ? (isWeaponCarried(u.key) ? `已加入配装（${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}）` : `配装已满，已存入军械柜（${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}）`) : '已加入武器栏'}（数字键 ${WEAPON_ORDER.indexOf(u.key) + 1} 切换）`, 3.2);
    refreshWeaponBar();
  } else if (u.type === 'skill') {
    const d = SKILL_DEFS[u.key]; combat.skills[u.key].unlocked = true; combat.skills[u.key].lvl = 1;
    addKillFeed(`解锁技能 <b>${d.n}</b>`, '', true);
    showBanner(`解锁技能 · <em>${d.n}</em>`, d.desc(1), 3.2);
  } else if (u.type === 'drone') {
    combat.drone.unlocked = true; combat.drone.lvl = 1; combat.drone.deployed = true; ensureDrones();
    addKillFeed('解锁 <b>浮游炮</b>', '', true);
    showBanner('解锁 · <em>浮游炮</em>', '自动环绕索敌并开火的无人机（改装面板可单独升级，Lv3 / Lv5 增加数量）', 3.4);
  }
  audio.mech('unlock');
  refreshSkillBar(true);
  saveProgress();
}

function genericCardsPool() { return PERKS.filter(p => !p.req || p.req()); }
function genCards() {
  const pool = [];
  // 武器专精
  for (const id of WEAPON_ORDER) {
    if (combat.owned[id] && combat.levels[id] < 5) {
      const d = WEAPONS[id], lv = combat.levels[id];
      pool.push({ kind: 'special', type: 'weapon', key: id, lv,
        kindLabel: '武器专精 · ' + d.short, ic: '▸', title: `${d.short} 升级  Lv.${lv} → Lv.${lv + 1}`, desc: weaponLevelDesc(id, lv) });
    }
  }
  // 技能强化
  for (const k of SKILL_KEYS) {
    const s = combat.skills[k]; if (s.unlocked && s.lvl < 5) {
      pool.push({ kind: 'special', type: 'skill', key: k, lv: s.lvl, kindLabel: '技能强化 · ' + SKILL_DEFS[k].n, ic: SKILL_DEFS[k].ic,
        title: `${SKILL_DEFS[k].n}  Lv.${s.lvl} → Lv.${s.lvl + 1}`, desc: SKILL_DEFS[k].desc(s.lvl + 1) });
    }
  }
  if (combat.drone.unlocked && combat.drone.lvl < 5) {
    const lv = combat.drone.lvl;
    pool.push({ kind: 'special', type: 'drone', key: 'drone', lv, kindLabel: '浮游炮强化', ic: '✧', title: `浮游炮  Lv.${lv} → Lv.${lv + 1}`,
      desc: `伤害 ${DRONE_DMG[lv - 1]} → ${DRONE_DMG[lv]} · 射速间隔 ${DRONE_INT[lv - 1]}s → ${DRONE_INT[lv]}s${lv + 1 === 3 || lv + 1 === 5 ? ' · 数量 +1' : ''}` });
  }
  // 通用被动
  for (const p of genericCardsPool()) {
    pool.push({ kind: 'perk', type: 'perk', key: p.key, kindLabel: p.kind, ic: p.ic, title: p.n, desc: p.d });
  }
  // 洗牌
  for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  // 尽量保证有 1 张专精卡
  const out = []; const spec = pool.filter(c => c.kind === 'special');
  if (spec.length && Math.random() < 0.85) out.push(spec[0]);
  for (const c of pool) { if (out.length >= 3) break; if (!out.includes(c)) out.push(c); }
  return out.slice(0, 3);
}

let luCurrentCards = [];
function openLevelUp() {
  gameState = 'levelup';
  hideKillEmblem();
  combat.adsHeld = false; combat.adsToggle = false; input.mouseDown.clear();
  document.body.classList.remove('playing');
  if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
  const lv = combat.pendingLevelUps[0] || combat.level;
  $('luLv').textContent = lv;
  luCurrentCards = genCards();
  const box = $('luCards'); box.innerHTML = '';
  luCurrentCards.forEach((c, i) => {
    const el = document.createElement('div'); el.className = 'lucard ' + (c.kind === 'special' ? 'special' : 'perk');
    el.innerHTML = `<span class="lc-key">${i + 1}</span><div class="lc-kind">${c.kindLabel}</div><div class="lc-ic">${c.ic}</div><div class="lc-title">${c.title}</div><div class="lc-desc">${c.desc}</div>`;
    el.addEventListener('click', () => chooseCard(i));
    box.appendChild(el);
  });
  $('levelup').classList.remove('hidden');
  audio.mech('ui');
}
function chooseCard(i) {
  if (gameState !== 'levelup' || !luCurrentCards[i]) return;
  const c = luCurrentCards[i];
  if (c.type === 'weapon') { combat.levels[c.key]++; const a = combat.ammo[c.key]; if (a) a.mag = Math.min(magCap(c.key), a.mag + Math.round(WEAPONS[c.key].mag * 0.10)); showToast(`${WEAPONS[c.key].short} 升至 Lv.${combat.levels[c.key]}`); }
  else if (c.type === 'skill') { combat.skills[c.key].lvl++; showToast(`${SKILL_DEFS[c.key].n} 升至 Lv.${combat.skills[c.key].lvl}`); }
  else if (c.type === 'drone') { combat.drone.lvl++; combat.drone.deployed = true; ensureDrones(); refreshAuxBar(); showToast(`浮游炮 升至 Lv.${combat.drone.lvl}`); }
  else if (c.type === 'perk') {
    combat.perks[c.key]++;
    if (c.key === 'maxHp') { player.maxHp += 20; heal(20, true); }
    if (c.key === 'mag') { /* 弹匣容量即时生效（增加上限） */ }
    showToast(`获得强化：${(PERKS.find(p => p.key === c.key) || {}).n}`);
  }
  combat.pendingLevelUps.shift();
  saveProgress();
  audio.mech('pickup');
  refreshWeaponBar(); refreshSkillBar(true); updateWeaponHUD(true);
  if (combat.pendingLevelUps.length > 0) {
    openLevelUp();
  } else {
    $('levelup').classList.add('hidden');
    gameState = 'playing';
    document.body.classList.add('playing');
    requestLock();
  }
}
function heal(n, silent) {
  const before = player.hp; player.hp = Math.min(player.maxHp, player.hp + n);
  if (!silent && player.hp > before) spawnDmgText(player.x, player.y + 1.9, player.z, '+' + Math.round(player.hp - before), 'heal');
}

// ---- 改装面板 ----
function itemListForArmory() {
  const list = [];
  for (const id of WEAPON_ORDER) {
    const d = WEAPONS[id], lv = combat.levels[id], owned = combat.owned[id];
    list.push({ type: 'weapon', key: id, ic: '▸', name: d.cn, lv, max: 5, unlocked: owned,
      desc: owned ? (lv < 5 ? weaponLevelDesc(id, lv) : '已满级 · ' + d.desc) : `未解锁 · 等级 ${d.unlockLv} 自动获得`, lockText: `Lv.${d.unlockLv} 解锁` });
  }
  for (const k of SKILL_KEYS) {
    const d = SKILL_DEFS[k], s = combat.skills[k];
    list.push({ type: 'skill', key: k, ic: d.ic, name: d.n, lv: s.lvl, max: 5, unlocked: s.unlocked,
      desc: s.unlocked ? (s.lvl < 5 ? `下一级：${d.desc(s.lvl + 1)}` : '已满级 · ' + d.desc(5)) : d.desc(1), lockText: `Lv.${d.unlockLv} 解锁` });
  }
  {
    const lv = combat.drone.lvl, un = combat.drone.unlocked;
    list.push({ type: 'drone', key: 'drone', ic: '✧', name: '浮游炮', lv, max: 5, unlocked: un,
      desc: un ? (lv < 5 ? `下一级：伤害 ${DRONE_DMG[lv - 1]} → ${DRONE_DMG[lv]} · 间隔 ${DRONE_INT[lv - 1]}s → ${DRONE_INT[lv]}s${lv + 1 === 3 || lv + 1 === 5 ? ' · 数量 +1' : ''}` : `已满级 · 3 架 · 伤害 ${DRONE_DMG[4]}`) : '自动环绕索敌并开火的无人机', lockText: 'Lv.5 解锁' });
  }
  return list;
}
function upgradeItem(type, key) {
  const check = { weapon: combat.owned[key], skill: !!(combat.skills[key] && combat.skills[key].unlocked), drone: combat.drone.unlocked }[type];
  if (!check) { showToast('尚未解锁'); audio.mech('deny'); return; }
  const lv = type === 'weapon' ? combat.levels[key] : type === 'skill' ? combat.skills[key].lvl : combat.drone.lvl;
  if (lv >= 5) { showToast('已满级'); audio.mech('deny'); return; }
  if (combat.upgradePoints <= 0) { showToast('强化点不足 · 击杀敌人升级获得'); audio.mech('deny'); return; }
  combat.upgradePoints--;
  if (type === 'weapon') { combat.levels[key]++; const a = combat.ammo[key]; if (a) a.mag = Math.min(magCap(key), a.mag + Math.round(WEAPONS[key].mag * 0.10)); }
  else if (type === 'skill') combat.skills[key].lvl++;
  else { combat.drone.lvl++; ensureDrones(); }
  audio.mech('unlock'); showToast(`升级成功：${type === 'weapon' ? WEAPONS[key].short : type === 'skill' ? SKILL_DEFS[key].n : '浮游炮'} Lv.${lv + 1}`);
  renderArmory(); refreshWeaponBar(); refreshSkillBar(true); updateWeaponHUD(true);
  saveProgress();
}
function renderArmory() {
  $('armPts').textContent = combat.upgradePoints;
  const _lh = $('armLoadoutHint');
  if (_lh) _lh.textContent = loadoutEnabled() ? `当前配装负重：${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT} · K-50 固定随身（0 负重 · 无限备弹 · 不可卸下）` : `旧港模式 · 当前武器：${WEAPONS[combat.weaponId].short}（不启用配装负重上限）`;
  publishLoadoutDebug();
  const list = $('armList'); if (!list) return;
  list.innerHTML = '';
  for (const it of itemListForArmory()) {
    const row = document.createElement('div'); row.className = 'arm-item' + (it.unlocked ? '' : ' locked');
    let bars = ''; for (let i = 0; i < it.max; i++) bars += `<i class="${i < (it.unlocked ? it.lv : 0) ? 'on' : ''}"></i>`;
    const btnTxt = !it.unlocked ? it.lockText : it.lv >= 5 ? '已满级' : '升级 · 1 点';
    row.innerHTML = `<div class="ai-ic">${it.ic}</div><div class="ai-main"><div class="ai-name">${it.name}<span class="lv">${it.unlocked ? 'Lv.' + it.lv : '未解锁'}</span></div><div class="ai-desc">${it.desc}</div><div class="lvbar">${bars}</div></div>
      <button class="btn small ${it.unlocked && it.lv < 5 && combat.upgradePoints > 0 ? 'primary' : ''}" ${(!it.unlocked || it.lv >= 5 || combat.upgradePoints <= 0) ? 'disabled' : ''}>${btnTxt}</button>`;
    const btn = row.querySelector('button');
    btn.addEventListener('click', () => upgradeItem(it.type, it.key));
    list.appendChild(row);
  }
}

// ============================================================
//  波次
// ============================================================
function startWave(n) {
  combat.wave = n; combat.waveState = 'active'; combat.waveClearCue = 0;
  combat.roundKills = 0; hideKillEmblem(); // 新回合重置波次内连杀计数，不跨回合累计
  const boss = n % 3 === 0;
  const cnt = enemies.spawnWave(n, player);
  showBanner(`第 <em>${n}</em> 波`, boss ? '⚠ 镇压者已进入港区 · 摧毁重装单位' : `${cnt} 个敌对信号正在逼近`, 1.3);
  audio.mech('wave');
  addKillFeed(`第 ${n} 波开始 · <b>${cnt}</b> 个敌人`, '');
  updateHUDWave();
}
function updateWaves(dt) {
  if (combat.waveState === 'prep' || combat.waveState === 'rest') {
    combat.waveTimer -= dt;
    if (combat.waveTimer <= 0) startWave(combat.wave + 1);
  } else if (combat.waveState === 'active') {
    if (enemies.getAlive() === 0 && enemies.dying.length === 0) {
      combat.waveState = 'rest'; combat.waveTimer = 4.2;
      // 波次补给：回复 12 生命 + 所有武器备弹 12%
      heal(12, true);
      for (const id of WEAPON_ORDER) if (combat.owned[id] && combat.ammo[id]) { const a = combat.ammo[id]; a.reserve = Math.min(reserveCap(id), a.reserve + Math.ceil(reserveCap(id) * 0.12)); }
      showBanner(`第 ${combat.wave} 波清除`, '补给已投放 · 4 秒后下一波', 2.6);
      addKillFeed(`波次清除 · <b>+补给</b>`, '');
      updateWeaponHUD(true);
    }
  }
}

// ============================================================
//  HUD / 界面
// ============================================================
const hudCache = {};
function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; const el = $(id); if (el) el.textContent = v; } }
function setHTML(id, v) { if (hudCache[id + '_h'] !== v) { hudCache[id + '_h'] = v; const el = $(id); if (el) el.innerHTML = v; } }
function refreshWeaponBar() {
  const bar = $('wBar'); if (!bar) return; bar.innerHTML = '';
  WEAPON_ORDER.forEach((id, i) => {
    const d = WEAPONS[id]; const chip = document.createElement('div');
    const ownedAll = combat.owned[id], carried = ownedAll && isWeaponCarried(id), now = combat.weaponId === id;
    const stowed = loadoutEnabled() && ownedAll && !carried;
    chip.className = 'wchip' + (now ? ' now' : '') + (carried ? '' : ' lock') + (stowed ? ' stowed' : '');
    const keyTxt = keyShortDual('weapon' + (i + 1));
    const _act1Lock = world && world.mode === 'act1';
    chip.innerHTML = `<i>${keyTxt}</i>${carried ? d.short : (stowed ? '暂存' : (_act1Lock ? '🔒' : '🔒' + d.unlockLv))}`;
    chip.title = carried ? d.cn : (stowed ? `${d.cn} · 已解锁但未携带（${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}）· 请到军械柜调整配装` : (_act1Lock ? `${d.cn} · 未解锁（军械柜 / 宝箱 / 精英·Boss / 狙击补给点）` : `${d.cn} · Lv.${d.unlockLv} 解锁`));
    if (IS_TOUCH) chip.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); switchWeapon(id); });
    bar.appendChild(chip);
  });
  refreshAuxBar();
}
// BUILD 55：辅助武器栏（无人机改装成栏位武器：可像武器一样部署 / 收回，并受开发者模式直接控制）
function refreshAuxBar() {
  const box = $('auxChips'); if (!box) return;
  const d = combat.drone; const keyTxt = keyShortDual('aux1');
  const on = d.unlocked && d.deployed !== false;
  box.innerHTML = `<div class="achip ${d.unlocked ? (on ? 'on' : 'off') : 'lock'}" id="auxDroneChip" title="辅助武器 · 攻击无人机（${keyTxt} 部署/收回）"><i>${keyTxt}</i>无人机 · ${d.unlocked ? (on ? '部署中' : '待命') : '未解锁'}${d.unlocked ? ' · Lv.' + d.lvl : ''}</div>`;
  const chip = $('auxDroneChip');
  if (IS_TOUCH) chip.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); toggleDroneDeploy(); });
  else chip.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggleDroneDeploy(); });
  const s = $('devDroneStatus'); if (s) s.textContent = d.unlocked ? `Lv.${d.lvl} · ${droneCount(d.lvl)} 架 · ${on ? '部署中' : '已收回'}` : '未解锁';
}
function toggleDroneDeploy(force) {
  const d = combat.drone;
  if (!d.unlocked) { showToast('辅助武器 · 攻击无人机需 Lv.5 解锁（或开发者模式开启）'); audio.mech('deny'); return; }
  d.deployed = force === undefined ? (d.deployed === false) : !!force;
  ensureDrones();
  refreshAuxBar();
  showToast(d.deployed ? `✧ 辅助武器 · 攻击无人机已部署（${droneCount(d.lvl)} 架）` : '✧ 攻击无人机已收回');
  audio.mech('ui');
  saveProgress();
}
function refreshSkillKeys() {
  const kmap = { dash: 'skill1', pulse: 'skill2', focus: 'skill3', overload: 'skill4' };
  document.querySelectorAll('.skill').forEach(el => { const k = el.dataset.skill; el.querySelector('.key').textContent = keyShortDual(kmap[k]); });
  refreshTouchCooldownKeys();
}
function refreshSkillBar(force) {
  document.querySelectorAll('.skill').forEach(el => {
    const k = el.dataset.skill; const s = combat.skills[k];
    el.classList.toggle('locked', !s.unlocked);
    el.querySelector('.lv').textContent = s.unlocked ? 'Lv.' + s.lvl : 'Lv.' + SKILL_DEFS[k].unlockLv + '锁定';
  });
}
const skillEls = {};
function updateSkillHUD() {
  document.querySelectorAll('.skill').forEach(el => {
    const k = el.dataset.skill; const s = combat.skills[k];
    const cd = combat.cds[k]; const cdMax = skillCd(k);
    const cooling = s.unlocked && cd > 0;
    el.classList.toggle('cooling', cooling);
    el.classList.toggle('ready', s.unlocked && cd <= 0);
    el.classList.toggle('active', (k === 'focus' && combat.focusT > 0) || (k === 'overload' && combat.overT > 0) || (k === 'dash' && player.dashT > 0));
    const mask = el.querySelector('.cdmask'), num = el.querySelector('.cdnum');
    mask.style.height = cooling ? Math.min(100, (cd / cdMax) * 100) + '%' : '0%';
    num.textContent = cooling ? cd.toFixed(cd < 1 ? 1 : 0) : '';
  });
  setText('upPts', String(combat.upgradePoints));
  setText('upBadge', `强化点 ${combat.upgradePoints}`);
  syncArmoryLockUI(armoryGateInfo());
}
let bannerTimer = 0;
function showBanner(title, sub, dur = 2.2) {
  const b = $('banner'); $('bannerTitle').innerHTML = title; $('bannerSub').textContent = sub || '';
  b.classList.add('show'); bannerTimer = dur;
}
function showToast(text, dur = 1900) {
  const t = $('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove('show'), dur);
}
function addKillFeed(html, cls = '', silent) {
  const kf = $('killfeed'); if (!kf) return;
  const el = document.createElement('div'); el.className = 'kf ' + (cls || 'sys'); el.innerHTML = html;
  kf.prepend(el); while (kf.children.length > 5) kf.lastChild.remove();
  const tm = 3600;
  setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 420); }, tm);
}
// 击杀播报专用武器剪影（40×16，每把枪独立 SVG，不用 emoji）
function weaponIconSvg(weapon = 'k50', headshot = false, isSpecial = false) {
  const P = {
    k50: '<path d="M2 4h23v3h4v3H19l-1 2H9l-2 4H3l2-4H1V6h1z"/><rect x="12" y="3" width="2" height="2"/><rect x="20" y="3" width="2" height="2"/>',
    mp9: '<path d="M7 4h20v4h5v2h-5v2h-4v-1h-2l-1 4h-4l1-4H9L7 9H3V7h4z"/><rect x="1" y="7" width="5" height="1.6"/><rect x="21" y="4" width="2.4" height="1.4"/>',
    m890: '<path d="M1 6h29v2h8v2h-8v2H18v-2h-2v2H7l-2 2H2l2-3H1z"/><rect x="14" y="8" width="8" height="3.4" rx="1"/>',
    vx47: '<path d="M1 6h8V4h15v3h13v2h-6v2h-4l-2 3h-4l2-4v-1h-5l-2 4h-4l2-5H4L1 9z"/><rect x="15" y="3" width="7" height="1.8"/>',
    ax338: '<path d="M1 7h8V5h2V3h9v2h2v2h14v1H22v2h-4l-3 3h-3l2-4h-2l-2 3H6l2-4H2z"/><rect x="14" y="1.8" width="10" height="2.2" rx=".8"/>',
    aa12: '<path d="M2 5h6l2-2h18v3h10v2h-9v3H16l-2 3H9l2-4H8l-3 2H2l3-3z"/><rect x="17" y="10" width="6" height="4" rx="1"/>',
    knife: '<path d="M1 8l22-4 6 2-4 2 12 1-4 2-22 2 5-3z"/>',
  };
  const id = ['k50', 'mp9', 'm890', 'vx47', 'ax338', 'aa12', 'knife'].includes(weapon) ? weapon : 'k50';
  return `<svg viewBox="0 0 40 16" aria-hidden="true" focusable="false"${isSpecial ? ' class="kf-special-svg"' : ''} fill="${isSpecial ? '#ffd76a' : 'currentColor'}">${P[id]}</svg>`;
}
// 击杀播报：击杀者 [40×16 武器剪影] [爆头星] 受害者；.mine 白字 / .enemykill 红字 / 队友青 / 敌人粉
function addFeed(entry = {}) {
  const kf = $('killfeed'); if (!kf) return null;
  let cls = entry.cls || 'mine';
  if (entry.headshot) cls += ' head';
  if (entry.special) cls += ' special';
  const el = document.createElement('div'); el.className = 'kf ' + cls;
  const wid = entry.weaponId || entry.weapon || 'k50';
  const wname = entry.weaponName || (WEAPONS[wid] && WEAPONS[wid].short) || '';
  const hs = entry.headshot ? '<span class="kf-hs" aria-label="爆头">★</span>' : '';
  el.innerHTML = `<span class="kf-name kf-killer">${entry.killer || '你'}</span><span class="kf-w" title="${wname}">${weaponIconSvg(wid, !!entry.headshot, !!entry.special)}</span>${hs}<span class="kf-name kf-victim">${entry.victim || '敌人'}</span>`;
  kf.prepend(el); while (kf.children.length > 5) kf.lastChild.remove();
  setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 420); }, 4200);
  return el;
}
let hitTimer = 0, xhKickTimer = 0;
function showHitmarker(cls) {
  const hm = $('hitmarker'); if (!hm) return;
  hm.className = ''; void hm.offsetWidth; hm.className = ('show ' + (cls || '')).trim();
  // BUILD 63：准星微动（普通/爆头/击杀三级，极短不晕）
  const ch = $('crosshair');
  if (ch) {
    ch.classList.remove('hm-kick', 'hm-kick-head', 'hm-kick-kill'); void ch.offsetWidth;
    ch.classList.add(cls && cls.includes('kill') ? 'hm-kick-kill' : (cls && cls.includes('head') ? 'hm-kick-head' : 'hm-kick'));
    clearTimeout(xhKickTimer); xhKickTimer = setTimeout(() => ch.classList.remove('hm-kick', 'hm-kick-head', 'hm-kick-kill'), 190);
  }
}
// ---------------- 击杀徽章（五通道核心） ----------------
const KB_DUR = [0, 1800, 2000, 2300, 2600, 3600];      // 各档停留时间 ms
const KB_SPIN = [0, 5.4, 4.8, 4.1, 3.4, 2.7];          // 各档星星公转周期 s
let kbTimer = 0, kbPopTimer = 0;
function kbOrnamentSvg() {
  let rays = '';
  for (let i = 0; i < 12; i++) {
    const a = i * 30, len = i % 3 === 0 ? 20 : 11;
    rays += `<line class="${i % 3 === 0 ? 'long' : ''}" x1="66" y1="8" x2="66" y2="${8 - len}" transform="rotate(${a} 66 66)"/>`;
  }
  // 自研战术棱镜：双层菱形框 + 慢转虚线菱形环 + 高连杀放射刻线
  return `<svg class="kb-orn-svg" viewBox="0 0 132 132" aria-hidden="true">
    <path class="kb-frame" d="M66 7 L125 66 L66 125 L7 66 Z"/>
    <path class="kb-frame kb-frame-in" d="M66 17 L115 66 L66 115 L17 66 Z"/>
    <g><animateTransform attributeName="transform" type="rotate" from="0 66 66" to="360 66 66" dur="34s" repeatCount="indefinite"/>
      <path class="kb-ring-dash" d="M66 27 L105 66 L66 105 L27 66 Z"/>
      <path class="kb-ring-tick" d="M66 39 L93 66 L66 93 L39 66 Z"/>
    </g>
  </svg><svg class="kb-rays" viewBox="0 0 132 132" aria-hidden="true">${rays}</svg>`;
}
function ensureKillEmblem() {
  const el = $('killEmblem'); if (!el || el._kbBase) return el;
  el.innerHTML = `${kbOrnamentSvg()}
    <div class="kb-orbit"></div>
    <div class="kb-orbit-outer"></div>
    <div class="kb-shock"></div><div class="kb-shock2"></div>
    <div class="kb-ico">
      <svg class="kb-hex" viewBox="0 0 84 84" aria-hidden="true">
        <polygon class="kb-hex-bg" points="42,4 73,21 73,63 42,80 11,63 11,21"/>
        <polygon class="kb-hex-line" points="42,4 73,21 73,63 42,80 11,63 11,21"/>
        <polygon class="kb-hex-in" points="42,12 67,26 67,58 42,72 17,58 17,26"/>
      </svg>
      <svg class="kb-core" viewBox="0 0 64 64" aria-hidden="true">
        <path class="kb-reticle" d="M32 1v8M32 55v8M1 32h8M55 32h8"/>
        <path class="kb-skull" d="M32 6c-12.6 0-21.5 8.4-21.5 20.4 0 7.9 3.8 13 8.8 16v9.4c0 3 2.2 5.2 5.2 5.2h15c3 0 5.2-2.2 5.2-5.2v-9.4c5-3 8.8-8.1 8.8-16C53.5 14.4 44.6 6 32 6z"/>
        <ellipse class="kb-skull-eye" cx="23" cy="28.5" rx="5.3" ry="6.2" transform="rotate(-12 23 28.5)"/>
        <ellipse class="kb-skull-eye" cx="41" cy="28.5" rx="5.3" ry="6.2" transform="rotate(12 41 28.5)"/>
        <path class="kb-skull-nose" d="M32 33.5l-3.6 7h7.2z"/>
        <path class="kb-skull-crack" d="M38 7.2l-2.8 7.6 3.6 3.8-2.6 5.4"/>
        <g class="kb-skull-teeth"><rect x="24" y="45" width="3" height="7" rx="1"/><rect x="28.7" y="45" width="3" height="8" rx="1"/><rect x="33.4" y="45" width="3" height="8" rx="1"/><rect x="38.1" y="45" width="3" height="7" rx="1"/></g>
      </svg>
    </div>`;
  el._kbBase = true;
  el._kbOrbit = el.querySelector('.kb-orbit');
  el._kbOrbitOuter = el.querySelector('.kb-orbit-outer');
  el._kbTier = 0;
  el._kbStreak = 0;
  return el;
}
function buildKbStars(tier) {
  const n = Math.max(1, Math.min(5, tier));
  const R = 54.5; // 占容器宽度的百分比（桌面 132px → 72px，触屏 88px → 48px），随徽章整体缩放
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const x = Math.cos(a) * R, y = Math.sin(a) * R;
    s += `<i class="kb-star" style="--i:${i};--ox:${x.toFixed(2)}%;--oy:${y.toFixed(2)}%"></i>`;
  }
  return s;
}
// 超过 5 杀的额外击杀：每多 1 杀在外圈公转轨道上添 1 颗五角星，五角星绕自身中心自转
function buildKbOuterStars(extra) {
  const n = Math.max(0, Math.round(+extra) || 0);
  const R = 50; // 外圈容器半宽（桌面 96px / 触屏 64px），星星沿虚线环等角排布
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const x = Math.cos(a) * R, y = Math.sin(a) * R;
    s += `<span class="kb-star5-wrap" style="--i:${i};--ox:${x.toFixed(2)}%;--oy:${y.toFixed(2)}%;--spin-dur:${(2.05 + (i % 3) * 0.26).toFixed(2)}s"><i class="kb-star5"></i></span>`;
  }
  return s;
}
// 兼容旧签名 showKillEmblem(true/false) 与新签名 showKillEmblem(streak, headshot)
// 1~5 杀沿用原徽章；第 6 杀起在外圈增加公转虚线轨道，额外杀 n 个就在外圈放 n 颗自转五角星。
function showKillEmblem(streakOrHead, maybeHead) {
  let rawStreak = 1, headshot = false;
  if (typeof streakOrHead === 'boolean' || streakOrHead == null) headshot = !!streakOrHead;
  else { rawStreak = Math.max(1, Math.round(+streakOrHead) || 1); headshot = !!maybeHead; }
  const tier = Math.min(5, rawStreak);
  const extra = Math.max(0, rawStreak - 5);
  const el = ensureKillEmblem(); if (!el) return;
  if (gameState !== 'playing') { hideKillEmblem(); return; }
  clearTimeout(kbTimer); clearTimeout(kbPopTimer);
  el.classList.remove('pop', 'show', 't1', 't2', 't3', 't4', 't5', 'head');
  el.classList.add('t' + tier); if (headshot) el.classList.add('head');
  if (el._kbTier !== tier) {
    el._kbTier = tier;
    if (el._kbOrbit) {
      el._kbOrbit.innerHTML = buildKbStars(tier);
      el._kbOrbit.style.setProperty('--orbit-dur', KB_SPIN[tier] + 's');
      el._kbOrbit.style.animation = 'none'; void el._kbOrbit.offsetWidth; el._kbOrbit.style.animation = '';
    }
  }
  if (el._kbStreak !== rawStreak) {
    el._kbStreak = rawStreak;
    if (el._kbOrbitOuter) {
      el._kbOrbitOuter.innerHTML = buildKbOuterStars(extra);
      el._kbOrbitOuter.style.setProperty('--orbit-dur-outer', (4.6 - Math.min(1.3, extra * 0.09)).toFixed(2) + 's');
      if (extra > 0) { el._kbOrbitOuter.style.animation = 'none'; void el._kbOrbitOuter.offsetWidth; el._kbOrbitOuter.style.animation = ''; }
    }
  }
  el.setAttribute('aria-label', `${rawStreak} 连杀${headshot ? ' · 爆头' : ''}${extra > 0 ? ` · 外圈 ${extra} 星` : ''}`);
  void el.offsetWidth; // 强制 reflow，保证每次击杀都重播入场动画
  el.classList.add('pop', 'show');
  kbTimer = setTimeout(() => {
    el.classList.remove('show');
    kbPopTimer = setTimeout(() => el.classList.remove('pop'), 260);
  }, KB_DUR[tier]);
}
function hideKillEmblem() {
  const el = $('killEmblem'); if (!el) return;
  clearTimeout(kbTimer); clearTimeout(kbPopTimer);
  el.classList.remove('show', 'pop');
}
function showKillBanner(streak = 1, headshot = false) { showKillEmblem(streak, headshot); }
// 统一击杀入口：徽章 / 击杀确认音 / 击杀播报 / 命中标记（在命中处）/ 波次连杀计数 全部由同一处驱动
let killCtx = null; // 当前击杀来源（武器 / 脉冲震爆 / 浮游炮），在 damageEnemy 同步回调期间有效
function killEntity(e, isHead = false, opts = {}) {
  const spec = (e && e.spec) || {};
  combat.kills++;
  combat.roundKills = (combat.roundKills || 0) + 1;
  const streak = Math.max(1, Math.round(combat.roundKills) || 1);
  const tier = Math.min(5, streak);
  const weaponId = opts.weaponId || combat.weaponId || 'k50';
  addFeed({ killer: '你', victim: spec.cn || '敌人', weaponId, weaponName: opts.weaponName, headshot: !!isHead, special: !!opts.special, cls: 'mine' });
  if (gameState === 'playing') showKillEmblem(streak, !!isHead);
  // v46：每波最后一个敌人被击倒 → 官方 5th/6th 五杀确认音（降半八度，kill_5，与连杀数无关）；
  // 非清波的 1~4 杀 → 原版 1~4 杀确认音（降半八度）；非清波的 5 连杀及以后 → kill_5_hi（与 4 杀同配器，整体高一个半音）。
  // BUILD 68.7.5：Act1 每波/遭遇区最后一个敌人也触发清场五杀音（此前只判断 legacy waveState==='active'，导致 Act1 清场无声）
  let waveLast = false, act1ClearKey = null;
  if (gameState === 'playing') {
    if (combat.waveState === 'active') {
      waveLast = enemies.getAlive() === 0 && combat.waveClearCue !== combat.wave;
    } else if (world && world.mode === 'act1' && e && e.act1EncounterId && world.meta && Array.isArray(world.meta.encounters)) {
      const enc = world.meta.encounters.find(x => x && x.id === e.act1EncounterId);
      const key = enc ? ('enc:' + enc.id + ':' + enc.waveIndex) : null;
      if (enc && key && Array.isArray(enc.waveList) && enc.waveList.length > 0 && enc.waveList.every(x => x && !x.alive) && enemies.getAlive() === 0 && combat.act1WaveClearCue !== key) {
        waveLast = true; act1ClearKey = key;
      }
    }
  }
  if (waveLast) { if (act1ClearKey) combat.act1WaveClearCue = act1ClearKey; else combat.waveClearCue = combat.wave; }
  audio.killConfirm(tier, !!isHead, waveLast);
  if (waveLast && audio.__sampleStats) {
    audio.__sampleStats.lastClearCue = { key: act1ClearKey || ('legacy_wave:' + combat.wave), name: audio.__sampleStats.lastKillName, tier: audio.__sampleStats.lastKill, at: +combat.clock.toFixed(2) };
  }
  addXP((spec.xp || 0) + Math.floor(Math.max(0, combat.wave - 1) * 1.5));
  if (combat.perks.lifesteal > 0) heal(3 * combat.perks.lifesteal, false);
  // BUILD 68.5 肉鸽词条：余烬汲取（击杀回血，静默生效）
  if (world && world.mode === 'act1') { const _kh = rogueCount('kill_heal'); if (_kh > 0) heal(3 * _kh, true); }
}
let dmgDirT = 0, dmgDirAngle = 0;
const floats = [];
function spawnDmgText(wx, wy, wz, text, cls) {
  if (gameState !== 'playing') return;
  const v = new THREE.Vector3(wx, wy, wz).project(camera);
  if (v.z > 1 || v.z < -1) return;
  if (floats.length > 26) { const f = floats.shift(); f.el.remove(); }
  const el = document.createElement('div'); el.className = 'dmg' + (cls ? ' ' + cls : ''); el.textContent = text;
  const x = clamp((v.x * 0.5 + 0.5) * window.innerWidth + rand(-14, 14), 20, window.innerWidth - 20);
  const y = clamp((-v.y * 0.5 + 0.5) * window.innerHeight - 8, 20, window.innerHeight - 20);
  el.style.left = x + 'px'; el.style.top = y + 'px'; $('floatLayer').appendChild(el);
  floats.push({ el, x, y, vy: -55, life: 0.8, max: 0.8 });
}
function updateFloats(dt) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.life -= dt; f.y += f.vy * dt; f.vy *= (1 - dt * 1.6);
    if (f.life <= 0) { f.el.remove(); floats.splice(i, 1); continue; }
    f.el.style.top = f.y + 'px'; f.el.style.transform = `translate(-50%,-50%) scale(${1 + (1 - f.life / f.max) * 0.22})`; f.el.style.opacity = String(clamp(f.life / f.max * 1.5, 0, 1));
  }
}
function updateWeaponHUD(force) {
  const def = currentDef(), lv = combat.levels[combat.weaponId], a = combat.ammo[combat.weaponId]; if (!a) return;
  if (force || hudCache.wId !== combat.weaponId) { hudCache.wId = combat.weaponId; $('wName').textContent = def.short; $('wCls').textContent = def.cn; }
  setText('ammoMag', String(a.mag)); setText('ammoRes', a.reserve === Infinity ? '/ ∞' : '/ ' + a.reserve);
  const magEl = $('ammoMag'); const low = a.mag <= Math.max(1, Math.ceil(magCap(combat.weaponId) * 0.22)); if (hudCache.wLow !== low) { hudCache.wLow = low; magEl.classList.toggle('low', low); }
  const lvTxt = '暴击 ' + Math.round((moddedStats(combat.weaponId).headMul) * 100) + '%';
  setText('wLv', lvTxt);
  if (hudCache.wBarNow !== combat.weaponId + JSON.stringify(settings.keys) + JSON.stringify(combat.owned) + JSON.stringify(combat.levels)) {
    hudCache.wBarNow = combat.weaponId + JSON.stringify(settings.keys) + JSON.stringify(combat.owned) + JSON.stringify(combat.levels);
    refreshWeaponBar();
  }
}
function updateHUDWave() {
  if (world && world.mode === 'act1') {
    setText('wvLabel', '清场'); setText('waveNum', `${act1ClearedCount(world.meta)}/7`);
    setText('enLabel', '存活'); setText('enemyLeft', String(enemies.getAlive()));
  } else {
    setText('wvLabel', '波次'); setText('waveNum', String(Math.max(1, combat.wave)));
    setText('enLabel', '剩余'); setText('enemyLeft', String(enemies.getAlive()));
  }
}
function updateHUD(dt) {
  if (gameState === 'loading' || gameState === 'menu') return;
  // 生命 / 经验 / 等级
  const hpPct = clamp(player.hp / player.maxHp, 0, 1) * 100;
  if (hudCache.hp !== hpPct) { hudCache.hp = hpPct; $('hpFill').style.width = hpPct + '%'; $('hpFill').classList.toggle('low', hpPct < 30); }
  setText('hpNum', String(Math.max(0, Math.ceil(player.hp))));
  setText('hpMaxTxt', Math.max(0, Math.ceil(player.hp)) + ' / ' + Math.ceil(player.maxHp));
  setText('lvNum', String(combat.level));
  const xpPct = clamp(combat.xp / combat.xpNeed, 0, 1) * 100;
  if (hudCache.xp !== xpPct) { hudCache.xp = xpPct; $('xpFill').style.width = xpPct + '%'; }
  setText('xpText', `${Math.floor(combat.xp)} / ${combat.xpNeed}`);
  // 波次 / Boss（Act1：清场进度 / 存活）
  if (world && world.mode === 'act1') {
    setText('wvLabel', '清场'); setText('waveNum', `${act1ClearedCount(world.meta)}/7`);
    setText('enLabel', '存活'); setText('enemyLeft', String((gameState === 'playing' || gameState === 'paused' || gameState === 'levelup' || gameState === 'act1ui') ? enemies.getAlive() : 0));
  } else {
    setText('wvLabel', '波次'); setText('waveNum', String(Math.max(1, combat.wave)));
    setText('enLabel', '剩余'); setText('enemyLeft', String(gameState === 'playing' || gameState === 'paused' || gameState === 'levelup' ? enemies.getAlive() : 0));
  }
  const boss = (world && world.mode === 'act1') ? null : enemies.getBoss();
  if (hudCache.bossOn !== !!boss) { hudCache.bossOn = !!boss; $('bossBar').classList.toggle('on', !!boss); }
  if (boss) { const p = clamp(boss.hp / boss.maxHp, 0, 1) * 100; if (hudCache.bossHp !== p) { hudCache.bossHp = p; $('bossFill').style.width = p + '%'; } setText('bossName', boss.spec.cn + ' · 重装单位'); }
  // BUILD 68.5：第一幕独立顶部 Boss/精英血条（精英守门员 / 断闸骑将·维格纳 [占位]）
  if (world && world.mode === 'act1') {
    let ab = null;
    for (const e of enemies.enemies) { if (!e.alive || !e.spec || !e.spec.boss || !e.act1EncounterId) continue; if (!ab || e.type === 'vigna') ab = e; }
    const abEl = $('act1BossBar');
    if (abEl) abEl.classList.toggle('on', !!ab);
    if (ab) { const p = clamp(ab.hp / Math.max(1, ab.maxHp), 0, 1) * 100; const f = $('act1BossFill'); if (f) f.style.width = p + '%';
      let nm = ab.spec.cn; if (ab.state === 'charge_windup' || ab.state === 'charge') nm += ' · 蓄力冲锋';
      setText('act1BossName', nm); setText('act1BossHp', `${Math.max(0, Math.ceil(ab.hp))} / ${Math.ceil(ab.maxHp)}`);
      if (abEl) abEl.classList.toggle('elite', ab.type !== 'vigna');
      window.__act1BossHud = { active: true, type: ab.type, name: ab.spec.cn, hp: Math.max(0, Math.ceil(ab.hp)), maxHp: Math.ceil(ab.maxHp), state: ab.state, independentTopBar: true };
    } else if (window.__act1BossHud) window.__act1BossHud.active = false;
  } else { const abEl = $('act1BossBar'); if (abEl) abEl.classList.remove('on'); }
  updateSkillHUD();
  // 准星（尺寸/颜色/样式来自设置，动态扩散可关）
  const def = currentDef();
  const spread = lerp(def.hipSpread, def.adsSpread, weapons.adsBlend) + combat.bloom + clamp(player.speedNow / 4.5, 0, 1.5) * def.moveSpread;
  const chSet = settings.crosshair;
  const gap = Math.round(clamp(chSet.gap + (chSet.dynamic ? clamp(spread * 420, 0, 22) : 0), 1, 54));
  if (hudCache.gap !== gap || hudCache.chLen !== chSet.len) {
    hudCache.gap = gap; hudCache.chLen = chSet.len;
    const cr = $('crosshair');
    cr.style.setProperty('--c-gap', gap + 'px');
    cr.style.setProperty('--c-radius', (gap + chSet.len * 0.5) + 'px');
  }
  if (hudCache.adsCls !== weapons.adsBlend > 0.7) { hudCache.adsCls = weapons.adsBlend > 0.7; $('crosshair').classList.toggle('ads', hudCache.adsCls); }
  // 望远镜遮罩
  // BUILD 51：狙击枪使用枪上真实 3D 镜筒/分划板，不再显示全屏黑遮罩 #scopeOverlay
  // 特效遮罩
  const focusOn = combat.focusT > 0 ? 1 : 0;
  if (hudCache.focusOn !== focusOn) { hudCache.focusOn = focusOn; $('fx-focus').style.opacity = focusOn ? '0.85' : '0'; }
  const overOn = combat.overT > 0 ? 1 : 0;
  if (hudCache.overOn !== overOn) { hudCache.overOn = overOn; $('fx-overload').style.opacity = overOn ? '1' : '0'; }
  dmgFlash = Math.max(0, dmgFlash - dt * 1.6);
  $('fx-damage').style.opacity = dmgFlash.toFixed(2);
  if (dmgDirT > 0) {
    dmgDirT = Math.max(0, dmgDirT - dt);
    const da = $('dmgArc'); if (da) { da.style.opacity = Math.min(1, dmgDirT * 2.2).toFixed(2); da.style.transform = `translate(-50%, -50%) rotate(${dmgDirAngle.toFixed(1)}deg)`; }
  } else { const da = $('dmgArc'); if (da && da.style.opacity !== '0') da.style.opacity = '0'; }
  const lowHp = player.hp < player.maxHp * 0.35 ? clamp(1 - player.hp / (player.maxHp * 0.35), 0, 1) * 0.85 : 0;
  $('fx-lowhp').style.opacity = lowHp.toFixed(2);
  // 横幅计时
  if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) $('banner').classList.remove('show'); }
  updateFloats(dt);
  // 区域名
  hudCache.regionT = (hudCache.regionT || 0) - dt;
  if (hudCache.regionT <= 0) {
    hudCache.regionT = 0.3; const d = world.districtAt(player.x, player.z);
    if (hudCache.regionId !== d.id) { hudCache.regionId = d.id; $('regionName').textContent = d.name; }
  }
  drawCompass();
  hudCache.mmT = (hudCache.mmT || 0) - dt;
  if (hudCache.mmT <= 0) { hudCache.mmT = 0.07; drawMinimap(); }
  updateTouchHUD();
}

// ---- 罗盘 ----
// BUILD 68.5：世界 +z 为北（北部码头 z 最大，+x 为东）；yaw=π 面朝 +z 北 → heading=0°，校正旧版南北反向
function playerHeadingDeg() { return (((player.yaw - Math.PI) * 180 / Math.PI) % 360 + 360) % 360; }
let compassCtx = null;
function drawCompass() {
  if (!compassCtx) compassCtx = $('compass').getContext('2d');
  const c = compassCtx, W = 640, H = 52; c.clearRect(0, 0, W, H);
  const heading = playerHeadingDeg();
  const span = 78, px = W / (span * 2);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  const start = Math.ceil((heading - span) / 5) * 5;
  for (let d = start; d <= heading + span; d += 5) {
    const diff = d - heading, x = W / 2 + diff * px; if (x < 26 || x > W - 26) continue;
    const deg = ((d % 360) + 360) % 360, fade = clamp(1 - Math.abs(diff) / span, 0, 1);
    if (deg % 45 === 0) {
      const card = deg % 90 === 0;
      c.fillStyle = card ? `rgba(245,246,242,${0.4 + fade * 0.6})` : `rgba(216,224,229,${0.3 + fade * 0.6})`;
      c.font = `${card ? '700 20px' : '600 15px'} Bahnschrift, "Arial Narrow", sans-serif`;
      c.fillText(names[deg], x, 14);
      c.fillRect(x - 0.5, 27, 1, 7);
    } else if (deg % 15 === 0) {
      c.fillStyle = `rgba(212,222,229,${0.2 + fade * 0.5})`; c.font = '11px Bahnschrift, sans-serif';
      c.fillText(String(deg), x, 14);
      c.fillRect(x - 0.5, 27, 1, 5);
    } else {
      c.fillStyle = `rgba(220,228,234,${0.14 + fade * 0.3})`; c.fillRect(x - 0.3, 28, 0.7, 4);
    }
  }
  // 中央朝向指示
  c.fillStyle = 'rgba(255,173,77,.9)';
  c.beginPath(); c.moveTo(W / 2 - 5, 1); c.lineTo(W / 2 + 5, 1); c.lineTo(W / 2, 7); c.closePath(); c.fill();
  c.fillStyle = 'rgba(242,245,246,.55)'; c.fillRect(W / 2 - 0.5, 28, 1, 10);
}

// ---- 小地图 ----
let mmCtx = null;
function drawMinimap() {
  const cv = $('minimap'); if (!cv) return; if (!mmCtx) mmCtx = cv.getContext('2d');
  const mv = (world && world.mapView) || { cx: 0, cz: 0, half: 112 };
  const c = mmCtx, S = cv.width, R = S / 2, sc = (R - 7) / mv.half;
  c.clearRect(0, 0, S, S);
  c.save(); c.beginPath(); c.arc(R, R, R - 4, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#131715'; c.fillRect(0, 0, S, S);
  // 整张地图固定北向显示（BUILD 68.5：+z 北朝上，y 轴翻转；+x 东朝右）：全部建筑/集装箱/废墟/围墙始终可见
  c.save(); c.translate(R, R); c.scale(sc, -sc); c.translate(-mv.cx, -mv.cz);
  for (const r of world.mapRects) {
    switch (r.kind) {
      case 'bld': c.fillStyle = '#7b7466'; break;
      case 'ruin': c.fillStyle = '#57534b'; break;
      case 'wall': c.fillStyle = '#655e52'; break;
      case 'cont': c.fillStyle = '#a88a52'; break;
      case 'bridge': c.fillStyle = '#9a9282'; break;
      case 'sand': c.fillStyle = 'rgba(160,140,105,0.14)'; break;
      default: c.fillStyle = '#6d675c';
    }
    c.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
  }
  // 掉落物
  for (const d of enemies.drops) {
    c.fillStyle = d.kind === 'health' ? '#69e08a' : (d.kind === 'ember' ? '#ffb347' : '#ffcf4a');
    c.fillRect(d.x - 1.1, d.z - 1.1, 2.2, 2.2);
  }
  // 敌人（全图显示）
  for (const e of enemies.enemies) {
    if (!e.alive) continue;
    c.fillStyle = e.spec.boss ? '#ffb020' : (e.spec.flying ? '#6fe3ff' : '#ff4a36');
    c.beginPath(); c.arc(e.x, e.z, e.spec.boss ? 3.2 : 2.4, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  // 玩家箭头（固定地图上的实际位置，随朝向旋转）
  const px = R + (player.x - mv.cx) * sc, pz = R - (player.z - mv.cz) * sc;
  c.save(); c.translate(px, pz); c.rotate(player.yaw - Math.PI);
  c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(0, -11); c.lineTo(-7, 8); c.lineTo(0, 3.5); c.lineTo(7, 8); c.closePath(); c.stroke(); c.fill();
  c.restore();
  // 整图外环 + 顶部 N 标记（固定朝上）
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 4; c.beginPath(); c.arc(R, R, R - 5, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#ffb347'; c.font = 'bold 15px Bahnschrift, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', R, 13);
  const mh = $('mmHeading'); if (mh) mh.textContent = String(Math.round(playerHeadingDeg()) % 360).padStart(3, '0');
}

// ============================================================
//  触控按钮：构建 / 布局编辑 / 状态刷新
// ============================================================
const btnEls = new Map();
let touchDrag = null;
let touchHudDrag = null;
let layoutSel = null; // {type:'btn'|'hud', id?/key?}
function layoutTargetName() {
  if (!layoutSel) return '未选中';
  if (layoutSel.type === 'hud') return (TOUCH_HUD[layoutSel.key] || {}).n || layoutSel.key;
  const b = settings.touch.btns.find(x => x.id === layoutSel.id);
  return b ? ((TOUCH_ACT[b.act] || {}).n || b.act) : '未选中';
}
function layoutTargetVal() {
  if (!layoutSel) return null;
  if (layoutSel.type === 'hud') { const v = settings.touch.hud[layoutSel.key]; return v ? { scale: v.scale, opacity: v.opacity } : null; }
  const b = settings.touch.btns.find(x => x.id === layoutSel.id);
  return b ? { scale: b.scale ?? 1, opacity: b.opacity ?? 1 } : null;
}
function syncLayoutBar() {
  const nm = $('editSelName'); if (!nm) return;
  nm.textContent = layoutTargetName();
  const v = layoutTargetVal(); if (!v) return;
  $('editSelScale').value = v.scale; $('editSelScaleVal').textContent = (+v.scale).toFixed(2) + '×';
  $('editSelOpacity').value = Math.round(v.opacity * 100); $('editSelOpacityVal').textContent = Math.round(v.opacity * 100) + '%';
}
function selectLayoutTarget(type, keyOrId) {
  layoutSel = type === 'hud' ? { type, key: keyOrId } : { type, id: keyOrId };
  btnEls.forEach((el, id) => el.classList.toggle('sel', type === 'btn' && id === keyOrId));
  for (const [key, meta] of Object.entries(TOUCH_HUD)) { const el = $(meta.sel.slice(1)); if (el) el.classList.toggle('hud-sel', type === 'hud' && key === keyOrId); }
  syncLayoutBar();
}
function bindHudLayoutEl(el, key) {
  if (el._hudBound) return; el._hudBound = true;
  el.addEventListener('pointerdown', (e) => {
    if (!editingLayout) return;
    e.preventDefault(); e.stopPropagation();
    selectLayoutTarget('hud', key);
    try { el.setPointerCapture(e.pointerId); } catch (err) { }
    const r = el.getBoundingClientRect();
    touchHudDrag = { id: e.pointerId, key, el, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) };
  });
  el.addEventListener('pointermove', (e) => {
    if (!touchHudDrag || e.pointerId !== touchHudDrag.id) return;
    e.preventDefault();
    const v = settings.touch.hud[touchHudDrag.key]; if (!v) return;
    v.x = Math.round(clamp((e.clientX - touchHudDrag.dx) / window.innerWidth, 0.02, 0.98) * 1000) / 1000;
    v.y = Math.round(clamp((e.clientY - touchHudDrag.dy) / window.innerHeight, 0.03, 0.97) * 1000) / 1000;
    el.style.left = (v.x * 100) + '%'; el.style.top = (v.y * 100) + '%';
  });
  const up = (e) => {
    if (touchHudDrag && e.pointerId === touchHudDrag.id) { touchHudDrag = null; saveSettings(settings); renderTouchHudList(); }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
function applyTouchHudLayout() {
  const active = IS_TOUCH || editingLayout;
  const wbEl = $('wBar');
  if (wbEl) {
    if (active) { const appEl = $('app'); if (appEl && wbEl.parentElement !== appEl) appEl.appendChild(wbEl); }
    else { const br = $('hudBR'); if (br && wbEl.parentElement !== br) br.insertBefore(wbEl, $('auxBar') || null); }
  }
  for (const [key, meta] of Object.entries(TOUCH_HUD)) {
    const el = $(meta.sel.slice(1)); if (!el) continue;
    bindHudLayoutEl(el, key);
    el.classList.toggle('touch-edit-target', editingLayout);
    el.classList.toggle('hud-sel', editingLayout && layoutSel && layoutSel.type === 'hud' && layoutSel.key === key);
    if (!active) {
      el.classList.remove('touch-custom', 'touch-edit-target', 'hud-sel');
      ['left', 'top', 'right', 'bottom', 'transform', 'transformOrigin', 'position', 'pointerEvents', 'zIndex'].forEach(k => el.style[k] = '');
      if (key === 'stick') { el.style.width = ''; el.style.height = ''; }
      if (key !== 'weaponBar') el.style.opacity = '';
      continue;
    }
    const v = settings.touch.hud[key] || meta.def;
    if (key === 'stick') {
      const ss = settings.touch.stickSize || 1;
      el.style.width = Math.round(132 * ss) + 'px'; el.style.height = Math.round(132 * ss) + 'px';
    }
    if (key === 'weaponBar') el.classList.add('touch-custom');
    el.style.left = (v.x * 100) + '%'; el.style.top = (v.y * 100) + '%';
    el.style.right = 'auto'; el.style.bottom = 'auto';
    el.style.transformOrigin = 'center center';
    el.style.transform = `translate(-50%,-50%) scale(${(v.scale || 1).toFixed(3)})`;
    el.style.opacity = String(v.opacity ?? 1);
    if (editingLayout) el.style.zIndex = '56'; else el.style.zIndex = key === 'weaponBar' ? '3' : '';
    if (editingLayout) el.style.pointerEvents = 'auto'; else el.style.pointerEvents = '';
  }
}
function renderTouchHudList() {
  const box = $('touchHudList'); if (!box) return; box.innerHTML = '';
  for (const [key, meta] of Object.entries(TOUCH_HUD)) {
    const v = settings.touch.hud[key] || meta.def;
    const row = document.createElement('div'); row.className = 'trow hudrow';
    row.innerHTML = `<span class="tname">${meta.n}</span><div class="hudctl"><label>缩放</label><input data-k="scale" type="range" min="0.6" max="1.6" step="0.05" value="${v.scale}"><span class="val">${(+v.scale).toFixed(2)}×</span><label>透明度</label><input data-k="opacity" type="range" min="20" max="100" step="5" value="${Math.round(v.opacity * 100)}"><span class="val">${Math.round(v.opacity * 100)}%</span></div>`;
    row.querySelectorAll('input').forEach(rng => {
      rng.addEventListener('input', () => {
        if (rng.dataset.k === 'scale') { v.scale = +rng.value; row.querySelector('[data-k="scale"] + .val').textContent = (+v.scale).toFixed(2) + '×'; }
        else { v.opacity = +rng.value / 100; row.querySelector('[data-k="opacity"] + .val').textContent = Math.round(v.opacity * 100) + '%'; }
        applyTouchHudLayout(); syncLayoutBar();
      });
      rng.addEventListener('change', () => saveSettings(settings));
    });
    box.appendChild(row);
  }
}
function updateTouchButtons() {
  const layer = $('btnLayer'); layer.innerHTML = ''; btnEls.clear();
  const gs = settings.touch.globalScale;
  for (const b of settings.touch.btns) {
    if (b.vis === false) continue;
    const meta = TOUCH_ACT[b.act] || { n: b.act, ic: '?' };
    const el = document.createElement('div');
    el.className = 'tbtn ' + (meta.cls || '') + ' act-' + b.act + (editingLayout && layoutSel && layoutSel.type === 'btn' && layoutSel.id === b.id ? ' sel' : '');
    el.dataset.id = b.id; el.dataset.act = b.act;
    const size = Math.round(b.size * gs * (b.scale ?? 1));
    el.style.left = (b.x * 100) + '%'; el.style.top = (b.y * 100) + '%';
    el.style.width = size + 'px'; el.style.height = size + 'px'; el.style.fontSize = Math.max(8, Math.round(10.5 * Math.min(1.4, size / 56))) + 'px';
    el.style.opacity = String(b.opacity ?? 1);
    el.innerHTML = `<div class="del">×</div><div class="tic" style="font-size:${Math.round(size * 0.3)}px">${meta.ic}</div><div>${meta.n}</div><div class="cdmask"></div><div class="cdnum"></div>`;
    attachBtnEvents(el, b);
    layer.appendChild(el); btnEls.set(b.id, el);
  }
  refreshTouchCooldownKeys();
  applyTouchHudLayout();
  syncLayoutBar();
}
function attachBtnEvents(el, b) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.target.classList.contains('del')) { deleteTouchBtn(b.id); return; }
    if (editingLayout) {
      selectLayoutTarget('btn', b.id);
      try { el.setPointerCapture(e.pointerId); } catch (err) { }
      const r = el.getBoundingClientRect();
      touchDrag = { id: e.pointerId, b, el, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) };
      return;
    }
    if (gameState !== 'playing') return;
    try { el.setPointerCapture(e.pointerId); } catch (err) { }
    input.touchHeld.set(e.pointerId, b.act); pressAction(b.act); el.classList.add('press');
  });
  el.addEventListener('pointermove', (e) => {
    if (!touchDrag || e.pointerId !== touchDrag.id) return;
    e.preventDefault();
    const x = clamp((e.clientX - touchDrag.dx) / window.innerWidth, 0.035, 0.965);
    const y = clamp((e.clientY - touchDrag.dy) / window.innerHeight, 0.05, 0.95);
    b.x = Math.round(x * 1000) / 1000; b.y = Math.round(y * 1000) / 1000;
    el.style.left = (x * 100) + '%'; el.style.top = (y * 100) + '%';
  });
  const up = (e) => {
    if (touchDrag && e.pointerId === touchDrag.id) { touchDrag = null; saveSettings(settings); renderTouchList(); return; }
    if (input.touchHeld.has(e.pointerId)) {
      const act = input.touchHeld.get(e.pointerId); input.touchHeld.delete(e.pointerId); el.classList.remove('press');
    }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
}
function resetTouchPressVisual() { btnEls.forEach(el => el.classList.remove('press')); }
function deleteTouchBtn(id) {
  const idx = settings.touch.btns.findIndex(b => b.id === id); if (idx < 0) return;
  settings.touch.btns.splice(idx, 1); saveSettings(settings); updateTouchButtons(); renderTouchList(); audio.mech('ui');
}
function addTouchBtn(act) {
  if (!TOUCH_ACT[act]) return;
  const id = 'b_' + act + '_' + Math.random().toString(36).slice(2, 6);
  // 找一个不太重叠的默认位置
  let x = 0.5 + (Math.random() - 0.5) * 0.2, y = 0.5 + (Math.random() - 0.5) * 0.2;
  const last = settings.touch.btns[settings.touch.btns.length - 1];
  if (last) { x = clamp(last.x - 0.065, 0.08, 0.92); y = clamp(last.y + 0.08, 0.15, 0.85); }
  settings.touch.btns.push({ id, act, x, y, size: 54, scale: 1, opacity: 1, vis: true });
  saveSettings(settings); updateTouchButtons(); renderTouchList(); audio.mech('ui');
  showToast(`已添加按钮「${TOUCH_ACT[act].n}」· 可点「编辑布局」拖拽摆放`);
}
function refreshTouchCooldownKeys() {
  // 触控按钮上的技能冷却显示在 updateTouchHUD 中；这里刷新按钮上的键位文字（如技能键位被重绑时）
  btnEls.forEach((el, id) => { const b = settings.touch.btns.find(b => b.id === id); if (!b) return; });
}
function updateTouchHUD() {
  if (!IS_TOUCH) return;
  btnEls.forEach((el, id) => {
    const b = settings.touch.btns.find(x => x.id === id); if (!b) return;
    const meta = TOUCH_ACT[b.act]; el.classList.remove('locked', 'cooling', 'active');
    let cd = 0, cdMax = 1, showCd = false;
    if (b.act === 'skill1' || b.act === 'skill2' || b.act === 'skill3' || b.act === 'skill4') {
      const k = SKILL_KEYS[+b.act.slice(5) - 1], s = combat.skills[k];
      const nm = el.querySelector('.cdnum');
      if (!s.unlocked) { el.classList.add('locked'); nm.textContent = 'Lv' + SKILL_DEFS[k].unlockLv; nm.style.display = 'flex'; nm.style.fontSize = '11px'; }
      else { nm.style.display = ''; nm.style.fontSize = ''; cd = combat.cds[k]; cdMax = skillCd(k); showCd = cd > 0; if (!showCd) nm.textContent = ''; if ((k === 'focus' && combat.focusT > 0) || (k === 'overload' && combat.overT > 0)) el.classList.add('active'); }
    }
    const mask = el.querySelector('.cdmask'), num = el.querySelector('.cdnum');
    if (showCd) { el.classList.add('cooling'); mask.style.height = Math.min(100, cd / cdMax * 100) + '%'; num.textContent = cd < 1 ? cd.toFixed(1) : String(Math.ceil(cd)); }
    else { el.classList.remove('cooling'); mask.style.height = '0%'; if (b.act.startsWith('skill') && combat.skills[SKILL_KEYS[+b.act.slice(5) - 1]].unlocked) num.textContent = ''; }
  });
}
function renderTouchList() {
  const list = $('touchList'); if (!list) return; list.innerHTML = '';
  for (const b of settings.touch.btns) {
    const meta = TOUCH_ACT[b.act] || { n: b.act };
    const row = document.createElement('div'); row.className = 'trow';
    row.innerHTML = `<span class="tname">${meta.n}</span><input data-k="size" type="range" min="28" max="140" step="2" value="${b.size}"><span class="val">${b.size}px</span><button class="btn small" data-k="vis">${b.vis === false ? '显示' : '隐藏'}</button><button class="btn small danger" data-k="del">删除</button><div class="brow2"><label>透明度</label><input data-k="opacity" type="range" min="20" max="100" step="5" value="${Math.round((b.opacity ?? 1) * 100)}"><span class="val">${Math.round((b.opacity ?? 1) * 100)}%</span></div>`;
    const rng = row.querySelector('input[data-k="size"]'); rng.addEventListener('input', () => { b.size = +rng.value; row.querySelector('.val').textContent = b.size + 'px'; updateTouchButtons(); }); rng.addEventListener('change', () => saveSettings(settings));
    const orng = row.querySelector('input[data-k="opacity"]'); orng.addEventListener('input', () => { b.opacity = +orng.value / 100; orng.nextElementSibling.textContent = orng.value + '%'; const el = btnEls.get(b.id); if (el) el.style.opacity = String(b.opacity); syncLayoutBar(); }); orng.addEventListener('change', () => saveSettings(settings));
    row.querySelector('[data-k="vis"]').addEventListener('click', () => { b.vis = b.vis === false; saveSettings(settings); updateTouchButtons(); renderTouchList(); });
    row.querySelector('[data-k="del"]').addEventListener('click', () => deleteTouchBtn(b.id));
    list.appendChild(row);
  }
  // 添加按钮
  const addRow = $('addBtnRow'); addRow.innerHTML = '';
  for (const [act, meta] of Object.entries(TOUCH_ACT)) {
    const btn = document.createElement('button'); btn.className = 'btn small'; btn.textContent = '+ ' + meta.n;
    btn.addEventListener('click', () => addTouchBtn(act)); addRow.appendChild(btn);
  }
}

// ============================================================
//  设置界面绑定
// ============================================================
function buildAdsModeList() {
  const box = $('adsModeList'); if (!box) return; box.innerHTML = '';
  for (const w of ADS_WEAPONS) {
    const row = document.createElement('div'); row.className = 'adsmrow';
    row.innerHTML = `<span class="adsname">${w.n}</span><div class="seg adsm-seg"><button data-w="${w.id}" data-m="hold">长按开镜</button><button data-w="${w.id}" data-m="toggle">点击开镜</button></div>`;
    const cur = adsModeFor(settings, w.id);
    row.querySelectorAll('button').forEach(b => {
      b.classList.toggle('on', b.dataset.m === cur);
      b.addEventListener('click', () => {
        settings.adsMode[w.id] = b.dataset.m === 'toggle' ? 'toggle' : 'hold';
        if (combat.weaponId === w.id) { combat.adsToggle = false; combat._adsWeapon = null; }
        saveSettings(settings); buildAdsModeList();
        showToast(`${w.n} 开镜方式：${b.dataset.m === 'toggle' ? '点击开镜' : '长按开镜'}`); audio.mech('ui');
      });
    });
    box.appendChild(row);
  }
}
function buildKeyList() {
  const box = $('keyList'); if (!box) return; box.innerHTML = '';
  for (const a of ACTIONS) {
    const row = document.createElement('div'); row.className = 'keyrow';
    row.innerHTML = `<span class="kname">${a.n}</span><span class="keyslots">`
      + `<span class="kcode" data-a="${a.id}" data-slot="0" title="主键">${keyLabel(settings.keys[a.id])}</span>`
      + `<span class="kcode ksecond" data-a="${a.id}" data-slot="1" title="副键（可选）">${keyLabel(settings.keys2 && settings.keys2[a.id])}</span>`
      + `<span class="kclear" data-a="${a.id}" data-slot="0" title="清除主键">×</span><span class="kclear" data-a="${a.id}" data-slot="1" title="清除副键">×</span></span>`;
    row.querySelectorAll('.kcode').forEach(kd => {
      const slot = +kd.dataset.slot || 0;
      kd.addEventListener('click', () => {
        cancelRebind();
        rebind = { action: a.id, el: kd, slot }; kd.classList.add('listening'); kd.textContent = slot === 1 ? '按下副键…' : '按下主键…';
        audio.mech('ui');
      });
    });
    row.querySelectorAll('.kclear').forEach(bt => bt.addEventListener('click', (ev) => {
      ev.stopPropagation(); cancelRebind();
      const slot = +bt.dataset.slot || 0;
      bindAction(settings, a.id, '', slot); saveSettings(settings); buildKeyList(); refreshWeaponBar(); refreshSkillKeys(); renderTouchList(); updateTouchButtons();
      showToast(`「${a.n}」${slot === 1 ? '副键' : '主键'}已清除`); audio.mech('ui');
    }));
    box.appendChild(row);
  }
  buildAdsModeList();
}
function applyCrosshairStyle() {
  const c = settings.crosshair || DEFAULT_SETTINGS.crosshair;
  const cls = 'xhair st-' + c.style + (c.outline ? ' outline' : '');
  for (const id of ['crosshair', 'chPreviewInner']) {
    const el = $(id); if (!el) continue;
    el.className = cls;
    el.style.setProperty('--c-color', c.color);
    el.style.setProperty('--c-th', c.th + 'px');
    el.style.setProperty('--c-len', c.len + 'px');
    el.style.setProperty('--c-gap', c.gap + 'px');
    el.style.setProperty('--c-radius', (c.gap + c.len * 0.5) + 'px');
    el.style.setProperty('--c-dot', c.dot + 'px');
    el.style.setProperty('--c-op', (c.opacity / 100).toFixed(2));
  }
  hudCache.gap = -1; hudCache.chLen = -1; hudCache.adsCls = null;
}
function applyAudioSettings() {
  const num = (v, d = 1) => Number.isFinite(+v) ? Math.max(0, Math.min(1.5, +v)) : d;
  audio.setVolume(Number.isFinite(+settings.volume) ? Math.max(0, Math.min(1, +settings.volume)) : 0.8);
  audio.setKillVolume(num(settings.killVol));
  audio.setGunVolume(num(settings.gunVol));
  audio.setEnemyVolume(num(settings.enemyVol));
  audio.setSfxVolume(num(settings.sfxVol));
  audio.setStepVolume(num(settings.stepVol));
  audio.setAmbVolume(num(settings.ambVol));
  audio.setUiVolume(num(settings.uiVol));
}
function syncSettingsUI() {
  const set = (id, v) => { const el = $(id); if (el) { if (el.type === 'checkbox') el.checked = !!v; else el.value = v; } };
  const val = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set('setSensMouse', settings.sensMouse); val('valSensMouse', (+settings.sensMouse).toFixed(2));
  set('setSensAds', settings.sensAds); val('valSensAds', (+settings.sensAds).toFixed(2));
  set('setSensTouch', settings.sensTouch); val('valSensTouch', (+settings.sensTouch).toFixed(2));
  set('setInvertY', settings.invertY);
  set('setGyro', settings.gyro); set('setGyroInvertY', settings.gyroInvertY); set('setGyroSens', settings.gyroSens); val('valGyroSens', (+settings.gyroSens).toFixed(2));
  set('setBtnScale', settings.touch.globalScale); val('valBtnScale', '×' + (+settings.touch.globalScale).toFixed(2));
  set('setStickSize', settings.touch.stickSize); val('valStickSize', '×' + (+settings.touch.stickSize).toFixed(2));
  set('setFov', settings.fov); val('valFov', settings.fov + '°');
  set('setBloom', settings.bloom); set('setGrain', settings.grain); set('setShadow', settings.shadow); set('setDof', settings.dof); set('setShowFps', settings.showFps);
  updateFpsVisibility();
  { const v = Math.round(dofUserStrength() * 100); set('setDofStrength', v); val('valDofStrength', v + '%'); }
  document.querySelectorAll('#segScopeMode button').forEach(b => b.classList.toggle('on', b.dataset.m === (settings.scopeMode === 'pip' ? 'pip' : 'classic')));
  set('setVolume', settings.volume); val('valVolume', Math.round(settings.volume * 100) + '%');
  for (const [id, vid, key] of [['setKillVol', 'valKillVol', 'killVol'], ['setGunVol', 'valGunVol', 'gunVol'], ['setEnemyVol', 'valEnemyVol', 'enemyVol'], ['setSfxVol', 'valSfxVol', 'sfxVol'], ['setStepVol', 'valStepVol', 'stepVol'], ['setAmbVol', 'valAmbVol', 'ambVol'], ['setUiVol', 'valUiVol', 'uiVol']]) {
    const v = Number.isFinite(+settings[key]) ? +settings[key] : 1;
    set(id, v); val(vid, Math.round(v * 100) + '%');
  }
  document.querySelectorAll('#segQuality button').forEach(b => b.classList.toggle('on', b.dataset.q === settings.quality));
  // 准星设置同步
  const ch = settings.crosshair;
  document.querySelectorAll('#segChStyle button').forEach(b => b.classList.toggle('on', b.dataset.cs === ch.style));
  set('setChColor', ch.color);
  document.querySelectorAll('.ch-swatch').forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === String(ch.color).toLowerCase()));
  set('setChLen', ch.len); val('valChLen', ch.len + 'px');
  set('setChTh', ch.th); val('valChTh', ch.th + 'px');
  set('setChGap', ch.gap); val('valChGap', ch.gap + 'px');
  set('setChDot', ch.dot); val('valChDot', ch.dot + 'px');
  set('setChOpacity', ch.opacity); val('valChOpacity', ch.opacity + '%');
  set('setChOutline', ch.outline); set('setChDynamic', ch.dynamic);
  applyCrosshairStyle();
  buildKeyList(); renderTouchHudList(); renderTouchList(); updateStickGeometry(); updateTouchButtons(); applyTouchHudLayout();
}
// ---------- 个人配置档案：自动保存状态、导出 / 导入、全部重置 ----------
function fmtCfgTime(ts) {
  const d = new Date(ts), p = (n) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function setCfgMsg(text, ok) {
  const el = $('cfgIoMsg'); if (!el) return;
  el.textContent = text || ''; el.classList.toggle('ok', ok === true); el.classList.toggle('err', ok === false);
}
function initCfgStatus() {
  const st = $('cfgStatus'), dot = $('cfgDot'); if (!st) return;
  const info = getSettingsLoadInfo();
  dot.classList.toggle('warn', info.source === 'backup'); dot.classList.toggle('err', false);
  if (info.source === 'backup') st.textContent = '本机档案 · 已从自动备份恢复';
  else if (info.source === 'local') st.textContent = '本机档案 · ' + (info.savedAt ? fmtCfgTime(info.savedAt) : '已保存');
  else st.textContent = '本机档案 · 修改后自动保存';
  window.addEventListener('blacksite-settings-saved', (e) => {
    const d = e.detail || {}, sEl = $('cfgStatus'), dEl = $('cfgDot'); if (!sEl || !dEl) return;
    if (d.ok) {
      sEl.textContent = '已保存 · ' + fmtCfgTime(d.at);
      dEl.classList.remove('warn', 'err');
      sEl.classList.remove('flash'); void sEl.offsetWidth; sEl.classList.add('flash');
    } else {
      sEl.textContent = '保存失败 · 请导出配置备份'; dEl.classList.remove('warn'); dEl.classList.add('err');
    }
  });
}
function applyCfgSettings(next) {
  cancelRebind();
  for (const k of Object.keys(settings)) delete settings[k];
  Object.assign(settings, next);
  saveSettings(settings);
  syncSettingsUI();
  applyQuality();
  applyAudioSettings();
  camera.fov = settings.fov; camera.updateProjectionMatrix();
  input.gyroLast = null;
  refreshWeaponBar(); refreshSkillKeys();
  if (typeof updateWeaponHUD === 'function') updateWeaponHUD(true);
}
async function copyCfgText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      const ok = await Promise.race([
        navigator.clipboard.writeText(text).then(() => true).catch(() => false),
        new Promise(res => setTimeout(() => res(false), 700)),
      ]);
      if (ok) return true;
    }
  } catch (e) { /* fallback */ }
  try { const ta = $('cfgIoText'); ta.focus(); ta.select(); return document.execCommand('copy'); } catch (e) { return false; }
}

function bindSettingsUI() {
  initCfgStatus();
  // 个人配置档案按钮
  $('btnCfgExport').addEventListener('click', () => {
    $('cfgIo').classList.remove('hidden'); $('cfgIoTitle').textContent = '导出配置档案';
    const code = exportSettingsCode(settings, 55), ta = $('cfgIoText'); ta.value = code; ta.select();
    setCfgMsg('配置码已生成，正在复制…', true);
    copyCfgText(code).then(copied => setCfgMsg(copied ? '配置码已生成并复制，可粘贴到其他设备导入' : '配置码已生成，点「复制配置码」或「下载 JSON」保存', true));
    audio.mech('ui');
  });
  $('btnCfgImport').addEventListener('click', () => {
    $('cfgIo').classList.remove('hidden'); $('cfgIoTitle').textContent = '导入配置档案';
    $('cfgIoText').value = ''; setCfgMsg('粘贴配置码，或读取之前下载的 JSON 文件，然后点「应用配置」', null);
    setTimeout(() => $('cfgIoText').focus(), 30); audio.mech('ui');
  });
  $('btnCfgClose').addEventListener('click', () => { $('cfgIo').classList.add('hidden'); });
  $('btnCfgCopy').addEventListener('click', () => {
    const ta = $('cfgIoText'); if (!ta.value.trim()) { ta.value = exportSettingsCode(settings, 55); }
    copyCfgText(ta.value).then(ok => setCfgMsg(ok ? '已复制到剪贴板' : '复制失败，请长按 / 手动全选复制', ok));
  });
  $('btnCfgDownload').addEventListener('click', () => {
    try {
      const blob = new Blob([exportSettingsJson(settings, 55)], { type: 'application/json' });
      const d = new Date(), p = (n) => String(n).padStart(2, '0');
      const name = `rusttide-profile-v59-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setCfgMsg('已下载 ' + name, true);
    } catch (e) { setCfgMsg('下载失败：' + (e.message || e), false); }
  });
  $('cfgFileInput').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 300000) { setCfgMsg('文件过大，不是配置档案', false); e.target.value = ''; return; }
    try { $('cfgIoText').value = await f.text(); $('cfgIo').classList.remove('hidden'); setCfgMsg('已读取 ' + f.name + '，点「应用配置」生效', true); }
    catch (err) { setCfgMsg('读取文件失败：' + (err.message || err), false); }
    e.target.value = '';
  });
  $('btnCfgApply').addEventListener('click', () => {
    try {
      const txt = $('cfgIoText').value;
      const next = importSettingsText(txt);
      applyCfgSettings(next);
      setCfgMsg('配置已应用并自动保存', true);
      showToast('个人配置已导入并自动保存'); audio.mech('ui');
    } catch (err) { setCfgMsg('导入失败：' + (err.message || err), false); showToast('配置导入失败：' + (err.message || err)); }
  });
  let cfgResetArm = false, cfgResetTimer = 0;
  $('btnCfgReset').addEventListener('click', () => {
    const btn = $('btnCfgReset');
    if (!cfgResetArm) {
      cfgResetArm = true; btn.textContent = '再点一次确认'; btn.classList.add('danger-armed');
      cfgResetTimer = setTimeout(() => { cfgResetArm = false; btn.textContent = '恢复默认'; btn.classList.remove('danger-armed'); }, 3000);
      audio.mech('ui'); return;
    }
    clearTimeout(cfgResetTimer); cfgResetArm = false; btn.textContent = '恢复默认'; btn.classList.remove('danger-armed');
    applyCfgSettings(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)));
    showToast('全部个人设置已恢复默认并保存'); audio.mech('ui');
  });
  const hookRange = (id, key, fmtFn, after) => {
    const el = $(id); if (!el) return;
    el.addEventListener('input', () => { settings[key] = +el.value; syncSettingsUI(); saveSettings(settings); if (after) after(); });
  };
  hookRange('setSensMouse', 'sensMouse');
  hookRange('setSensAds', 'sensAds');
  hookRange('setSensTouch', 'sensTouch');
  hookRange('setGyroSens', 'gyroSens');
  $('setBtnScale').value = settings.touch.globalScale;
  const bs = $('setBtnScale'); bs.addEventListener('input', () => { settings.touch.globalScale = +bs.value; syncSettingsUI(); updateTouchButtons(); saveSettings(settings); });
  const ss = $('setStickSize'); ss.addEventListener('input', () => { settings.touch.stickSize = +ss.value; syncSettingsUI(); updateStickGeometry(); applyTouchHudLayout(); saveSettings(settings); });
  $('setInvertY').addEventListener('change', (e) => { settings.invertY = e.target.checked; saveSettings(settings); });
  { const el = $('setGyroInvertY'); if (el) el.addEventListener('change', (e) => { settings.gyroInvertY = e.target.checked; input.gyroLast = null; saveSettings(settings); showToast(settings.gyroInvertY ? '陀螺仪 Y 轴已反转' : '陀螺仪 Y 轴已恢复默认方向'); }); }
  $('setGyro').addEventListener('change', (e) => { settings.gyro = e.target.checked; input.gyroLast = null; saveSettings(settings); if (settings.gyro) showToast('陀螺仪已开启 · 转动手机即可微调视角'); });
  $('btnGyroPerm').addEventListener('click', async () => {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        showToast(res === 'granted' ? '陀螺仪授权成功' : '陀螺仪授权被拒绝');
        if (res === 'granted') { settings.gyro = true; saveSettings(settings); syncSettingsUI(); }
      } else { settings.gyro = true; saveSettings(settings); syncSettingsUI(); showToast('此设备无需单独授权，陀螺仪已开启'); }
    } catch (e) { showToast('陀螺仪授权失败：' + (e.message || e)); }
  });
  const fovEl = $('setFov'); fovEl.addEventListener('input', () => { settings.fov = +fovEl.value; syncSettingsUI(); saveSettings(settings); });
  for (const [id, key] of [['setBloom', 'bloom'], ['setGrain', 'grain'], ['setShadow', 'shadow']]) {
    const el = $(id); if (!el) continue;
    el.addEventListener('change', (e) => { settings[key] = e.target.checked; saveSettings(settings); applyQuality(); });
  }
  { const el = $('setShowFps'); if (el) el.addEventListener('change', (e) => { settings.showFps = e.target.checked; saveSettings(settings); syncSettingsUI(); updateFpsVisibility(); showToast('显示 FPS：' + (settings.showFps ? '开 · 屏幕右上角极简实时帧率' : '关')); audio.mech('ui'); }); }
  { const el = $('setDof'); if (el) el.addEventListener('change', (e) => {
      settings.dof = e.target.checked; saveSettings(settings); syncSettingsUI(); dofApplyUniforms();
      showToast('景深效果：' + (settings.dof ? '开 · ' + Math.round(dofUserStrength() * 100) + '%' : '关')); audio.mech('ui');
    }); }
  { const el = $('setDofStrength'); if (el) el.addEventListener('input', () => {
      settings.dofStrength = Math.max(0, Math.min(1, (+el.value || 0) / 100)); saveSettings(settings); syncSettingsUI(); dofApplyUniforms();
    }); }
  document.querySelectorAll('#segScopeMode button').forEach(b => b.addEventListener('click', () => {
    settings.scopeMode = b.dataset.m === 'pip' ? 'pip' : 'classic'; saveSettings(settings); syncSettingsUI();
    weapons.scopeClassic = settings.scopeMode !== 'pip';
    showToast('狙击镜模式：' + (settings.scopeMode === 'pip' ? '真实画中画（默认 · 镜外 1× 虚化）' : '经典缩放（镜外散景）')); audio.mech('ui');
  }));
  document.querySelectorAll('#segQuality button').forEach(b => b.addEventListener('click', () => { settings.quality = b.dataset.q; saveSettings(settings); syncSettingsUI(); applyQuality(); showToast('画质：' + b.textContent); }));
  // 声音设置：主音量 + 7 个分类音量独立可调，输入即生效并自动保存
  for (const [id, key, setter] of [['setVolume', 'volume', 'setVolume'], ['setKillVol', 'killVol', 'setKillVolume'], ['setGunVol', 'gunVol', 'setGunVolume'], ['setEnemyVol', 'enemyVol', 'setEnemyVolume'], ['setSfxVol', 'sfxVol', 'setSfxVolume'], ['setStepVol', 'stepVol', 'setStepVolume'], ['setAmbVol', 'ambVol', 'setAmbVolume'], ['setUiVol', 'uiVol', 'setUiVolume']]) {
    const el = $(id); if (!el) continue;
    el.addEventListener('input', () => { settings[key] = +el.value; audio[setter](settings[key]); syncSettingsUI(); saveSettings(settings); });
  }
  // 准星设置控件
  document.querySelectorAll('#segChStyle button').forEach(b => b.addEventListener('click', () => { settings.crosshair.style = b.dataset.cs; saveSettings(settings); syncSettingsUI(); audio.mech('ui'); }));
  const chColorEl = $('setChColor'); chColorEl.addEventListener('input', () => { settings.crosshair.color = chColorEl.value; saveSettings(settings); syncSettingsUI(); });
  document.querySelectorAll('.ch-swatch').forEach(b => b.addEventListener('click', () => { settings.crosshair.color = b.dataset.c; saveSettings(settings); syncSettingsUI(); audio.mech('ui'); }));
  for (const [id, key] of [['setChLen', 'len'], ['setChTh', 'th'], ['setChGap', 'gap'], ['setChDot', 'dot'], ['setChOpacity', 'opacity']]) {
    const el = $(id); if (!el) continue;
    el.addEventListener('input', () => { settings.crosshair[key] = +el.value; saveSettings(settings); syncSettingsUI(); });
  }
  $('setChOutline').addEventListener('change', (e) => { settings.crosshair.outline = e.target.checked; saveSettings(settings); syncSettingsUI(); });
  $('setChDynamic').addEventListener('change', (e) => { settings.crosshair.dynamic = e.target.checked; saveSettings(settings); syncSettingsUI(); });
  $('btnResetReticle').addEventListener('click', () => { settings.crosshair = { ...DEFAULT_SETTINGS.crosshair }; saveSettings(settings); syncSettingsUI(); showToast('准星已恢复默认'); audio.mech('ui'); });
  $('btnResetKeys').addEventListener('click', () => {
    for (const a of ACTIONS) { settings.keys[a.id] = DEFAULT_SETTINGS.keys[a.id]; settings.keys2[a.id] = ''; }
    for (const w of ADS_WEAPONS) settings.adsMode[w.id] = 'hold';
    combat.adsToggle = false; combat._adsWeapon = null;
    saveSettings(settings); buildKeyList(); refreshWeaponBar(); refreshSkillKeys(); showToast('键位与开镜方式已恢复默认'); audio.mech('ui');
  });
  $('btnResetTouch').addEventListener('click', () => {
    settings.touch.btns = defaultTouchBtns(); settings.touch.globalScale = 1; settings.touch.stickSize = 1;
    settings.touch.hud = {}; for (const [k, m] of Object.entries(TOUCH_HUD)) settings.touch.hud[k] = { ...m.def };
    layoutSel = null;
    saveSettings(settings); syncSettingsUI(); showToast('触控布局已恢复默认'); audio.mech('ui');
  });
  $('btnEditLayout').addEventListener('click', enterLayoutEdit);
  $('editDone').addEventListener('click', exitLayoutEdit);
  // BUILD 63 1.6：编辑栏缩放 / 透明度滑杆（作用于当前选中的按钮或 HUD 元素）
  $('editSelScale').addEventListener('input', (e) => {
    if (!layoutSel) { showToast('先点选一个按钮或 HUD 元素'); e.target.value = 1; return; }
    const v = +e.target.value;
    if (layoutSel.type === 'hud') { const h = settings.touch.hud[layoutSel.key]; if (h) h.scale = v; }
    else { const b = settings.touch.btns.find(x => x.id === layoutSel.id); if (b) b.scale = v; }
    $('editSelScaleVal').textContent = v.toFixed(2) + '×';
    if (layoutSel.type === 'hud') applyTouchHudLayout(); else updateTouchButtons();
  });
  $('editSelScale').addEventListener('change', () => { saveSettings(settings); renderTouchList(); renderTouchHudList(); });
  $('editSelOpacity').addEventListener('input', (e) => {
    if (!layoutSel) { showToast('先点选一个按钮或 HUD 元素'); e.target.value = 100; return; }
    const v = +e.target.value / 100;
    if (layoutSel.type === 'hud') { const h = settings.touch.hud[layoutSel.key]; if (h) h.opacity = v; }
    else { const b = settings.touch.btns.find(x => x.id === layoutSel.id); if (b) b.opacity = v; }
    $('editSelOpacityVal').textContent = Math.round(v * 100) + '%';
    if (layoutSel.type === 'hud') applyTouchHudLayout(); else updateTouchButtons();
  });
  $('editSelOpacity').addEventListener('change', () => { saveSettings(settings); renderTouchList(); renderTouchHudList(); });
  // 设置子标签
  document.querySelectorAll('#setTabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#setTabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.set-tab').forEach(t => t.classList.toggle('hidden', t.id !== 'stab-' + b.dataset.stab));
    const cols = $('setCols'); if (cols) cols.classList.toggle('show-sch', b.dataset.stab === 'controls');
    audio.mech('ui');
  }));
}

// ============================================================
//  暂停 / 菜单 / 面板
// ============================================================
// BUILD 68.6：强化面板开启时机正式定规 —— 仅 1/2 号防雨走廊整备期 + 每关清场后；战斗中禁用并给轻量提示
const armoryAccessState = { deniedCount: 0, allowedCount: 0, lastAttempt: null, lastSuccess: null };
function armoryGateInfo() {
  if (!world || world.mode !== 'act1') return { ok: true, reason: 'legacy', label: '旧港模式', inCorridor: false, fighting: false, clearedCount: 0 };
  const meta = world.meta || {};
  const inCorridor = !!(world.isSafeZone && world.isSafeZone(player.x, player.z));
  const encs = Array.isArray(meta.encounters) ? meta.encounters : [];
  const fighting = encs.some(e => e && (e.state === 'spawning' || e.state === 'active' || e.state === 'gap' || e.state === 'await_chest'));
  const clearedCount = meta.clearedEncounters ? Object.keys(meta.clearedEncounters).length : 0;
  // 战斗中优先禁用（即使玩家退到走廊整备期也不允许手滑打开打断射击）
  if (fighting) return { ok: false, reason: 'in_combat', label: '战斗中禁用', inCorridor, fighting, clearedCount };
  if (inCorridor) return { ok: true, reason: 'corridor_supply', label: '防雨走廊整备期', inCorridor: true, fighting, clearedCount };
  if (clearedCount > 0) return { ok: true, reason: 'post_clear', label: '区域清场后', inCorridor: false, fighting, clearedCount };
  return { ok: false, reason: 'pre_clear', label: '清场后可用', inCorridor: false, fighting, clearedCount };
}
function publishArmoryAccessDebug(info) {
  const cur = info || armoryGateInfo();
  window.__armoryAccessDebug = {
    rule: 'act1: corridor supply period OR post-clear window; disabled during combat',
    current: cur, currentKey: cur.ok ? cur.reason : 'locked:' + cur.reason,
    deniedCount: armoryAccessState.deniedCount, allowedCount: armoryAccessState.allowedCount,
    lastAttempt: armoryAccessState.lastAttempt, lastSuccess: armoryAccessState.lastSuccess,
    legacyUnchanged: (!world || world.mode !== 'act1'),
  };
  return window.__armoryAccessDebug;
}
function syncArmoryLockUI(info) {
  const ag = info || armoryGateInfo();
  const locked = !ag.ok;
  const key = locked ? ('locked:' + ag.reason) : ag.reason;
  for (const id of ['armoryBtn', 'upBadge']) {
    const el = $(id); if (!el || el._armoryKey === key) continue;
    el._armoryKey = key;
    el.classList.toggle('armory-locked', locked);
    el.classList.toggle('armory-ready', !locked && ag.reason !== 'legacy');
    el.dataset.armoryState = locked ? 'locked' : ag.reason;
    el.title = locked ? '战斗中不可开启 · 清场后或防雨走廊整备期可用' : (ag.reason === 'corridor_supply' ? '防雨走廊整备期 · 可开启强化面板' : (ag.reason === 'post_clear' ? '区域清场后 · 可开启强化面板' : '改装 / 强化（B）'));
  }
  if (!window.__armoryAccessDebug || window.__armoryAccessDebug.currentKey !== key) publishArmoryAccessDebug(ag);
  return ag;
}
function pulseArmoryDenied() {
  for (const id of ['armoryBtn', 'upBadge']) {
    const el = $(id); if (!el) continue;
    el.classList.remove('armory-denied'); void el.offsetWidth; el.classList.add('armory-denied');
    clearTimeout(el._armoryDenyTm); el._armoryDenyTm = setTimeout(() => el.classList.remove('armory-denied'), 320);
  }
}
function recordArmoryDenied(from, info, extra = {}) {
  armoryAccessState.deniedCount++;
  armoryAccessState.lastAttempt = { allowed: false, from, reason: info.reason, label: info.label, at: +(combat.clock || 0).toFixed(2), x: +player.x.toFixed(2), z: +player.z.toFixed(2), ...extra };
  publishArmoryAccessDebug(info);
  return armoryAccessState.lastAttempt;
}
function recordArmoryAllowed(from, info) {
  armoryAccessState.allowedCount++;
  armoryAccessState.lastAttempt = { allowed: true, from, reason: info.reason, label: info.label, at: +(combat.clock || 0).toFixed(2), x: +player.x.toFixed(2), z: +player.z.toFixed(2) };
  armoryAccessState.lastSuccess = { ...armoryAccessState.lastAttempt };
  publishArmoryAccessDebug(info);
  return armoryAccessState.lastAttempt;
}
function showArmoryDenied(from, info, extra = {}) {
  const rec = recordArmoryDenied(from, info, extra);
  showToast('战斗中 · 强化面板暂不可用（清场后或防雨走廊整备期可开启）', 1600);
  pulseArmoryDenied();
  try { audio.mech('deny'); } catch (e) { }
  return rec;
}
function tryOpenArmory(from = 'ui') {
  if (gameState !== 'playing') return false;
  const info = armoryGateInfo();
  if (!info.ok) { showArmoryDenied(from, info); return false; }
  recordArmoryAllowed(from, info);
  openPause();
  setPausePane('armory');
  return true;
}
function resetPauseNav() {
  for (const id of ['navMain', 'navArmory', 'navSettings', 'navHelp', 'navDev', 'btnRestart', 'btnBackMenu']) { const el = $(id); if (el) el.style.display = ''; }
  $('pause').classList.remove('settings-view');
}
function setPausePane(pane) {
  if (pane === 'armory' && pauseOpenedFrom === 'playing' && world && world.mode === 'act1') {
    const ag = armoryGateInfo();
    if (!ag.ok) {
      showArmoryDenied('pause_nav', ag);
      pane = 'main';
    }
  }
  document.querySelectorAll('#pause .pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + pane));
  document.querySelectorAll('.pause-nav .btn[data-pane]').forEach(b => b.classList.toggle('active', b.dataset.pane === pane));
  const settingsView = pane === 'settings';
  $('pause').classList.toggle('settings-view', settingsView);
  if (settingsView) {
    // BUILD 67.9：设置页保留左侧栏全部入口（不再隐藏 设置/操作说明/重新开始/返回主菜单）；仅从主菜单进入设置时隐藏无意义的重新开始/返回主菜单
    const fromMenu = pauseOpenedFrom === 'menu';
    $('navSettings').style.display = ''; $('navHelp').style.display = '';
    $('btnRestart').style.display = fromMenu ? 'none' : ''; $('btnBackMenu').style.display = fromMenu ? 'none' : '';
    $('navArmory').style.display = ''; $('navDev').style.display = ''; $('navMain').style.display = '';
    $('navMain').textContent = fromMenu ? '← 返回主菜单' : '← 返回游戏';
    $('pauseTitle').innerHTML = '设置 <small>SETTINGS // ASH-04</small>';
  } else {
    $('navSettings').style.display = ''; $('navHelp').style.display = ''; $('navArmory').style.display = ''; $('navDev').style.display = ''; $('navMain').style.display = '';
    if (pauseOpenedFrom === 'menu') {
      $('btnRestart').style.display = 'none'; $('btnBackMenu').style.display = 'none';
      $('navMain').textContent = '← 返回主菜单';
    } else {
      $('btnRestart').style.display = ''; $('btnBackMenu').style.display = '';
      $('navMain').textContent = '继续游戏';
    }
    if (pane === 'armory') $('pauseTitle').innerHTML = '改装 / 强化 <small>ARMORY // ASH-04</small>';
    else if (pane === 'help') $('pauseTitle').innerHTML = '操作说明 <small>FIELD MANUAL // ASH-04</small>';
    else if (pane === 'main') $('pauseTitle').innerHTML = pauseOpenedFrom === 'menu' ? '锈潮 <small>RUSTTIDE // ASH-04</small>' : '已暂停 <small>PAUSED // ASH-04</small>';
  }
  if (pane === 'armory') renderArmory();
  if (pane === 'main') renderPauseStats();
}
function renderPauseStats() {
  const d = world ? world.districtAt(player.x, player.z) : { name: '' };
  $('pauseStats').innerHTML = `等级 <b style="color:#ffad52">Lv.${combat.level}</b> · 强化点 <b style="color:#ffad52">${combat.upgradePoints}</b> · 波次 <b style="color:#ffad52">${Math.max(1, combat.wave)}</b> · 击杀 <b style="color:#ffad52">${combat.kills}</b><br>当前区域：${d.name} · 坐标 (${Math.round(player.x)}, ${Math.round(player.z)})<br>武器：${WEAPON_ORDER.filter(k => combat.owned[k]).map(k => WEAPONS[k].short + ' Lv.' + combat.levels[k]).join(' · ')}`;
}
function openPause() {
  if (gameState !== 'playing') return;
  pauseOpenedFrom = 'playing';
  gameState = 'paused';
  hideKillEmblem();
  combat.adsHeld = false; input.mouseDown.clear(); combat.semiLatch = true;
  document.body.classList.remove('playing');
  if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
  resetPauseNav();
  $('pause').classList.remove('hidden');
  setPausePane('main');
  syncSettingsUI();
}
function openMenuSettings(pane) {
  pauseOpenedFrom = 'menu';
  resetPauseNav();
  $('pause').classList.remove('hidden');
  setPausePane(pane || 'settings');
  syncSettingsUI();
}
function closePause(fromGesture = false) {
  // 布局编辑中绝不允许直接回到游戏（否则会残留编辑层/触控层）
  if (editingLayout) { exitLayoutEdit(); return; }
  $('pause').classList.add('hidden');
  $('pause').classList.remove('settings-view');
  input.pressed.clear(); combat.semiLatch = true; combat.dryHandled = false;
  if (pauseOpenedFrom === 'menu') { gameState = 'menu'; $('menu').classList.remove('hidden'); document.body.classList.remove('playing'); return; }
  gameState = 'playing';
  document.body.classList.add('playing');
  input.skipMouse = 3;
  requestLock(fromGesture);
  // 键盘恢复时浏览器可能因缺少手势而拒绝锁定：提示点一下画面，点击后会自动重新锁定（不会永久失效）
  if (!fromGesture && !IS_TOUCH && !params.get('nolock')) {
    setTimeout(() => {
      if (gameState === 'playing' && !input.locked && !IS_TOUCH) showToast('点击画面锁定鼠标视角 · 拖动转动镜头');
    }, 260);
  }
}
function enterLayoutEdit() {
  if (gameState !== 'paused' && gameState !== 'menu') return;
  editingLayout = true; layoutSel = null;
  $('pause').classList.add('hidden'); $('menu').classList.add('hidden');
  document.body.classList.add('editing', 'editmode');
  const appEl = $('app'); if (appEl) appEl.scrollTop = 0; try { window.scrollTo(0, 0); } catch (e) { }
  $('editBar').classList.remove('hidden');
  renderTouchHudList(); renderTouchList(); updateTouchButtons(); applyTouchHudLayout(); syncLayoutBar();
  showToast('全元素自由布局：拖拽按钮或 HUD · 选中后调缩放/透明度');
}
function exitLayoutEdit() {
  editingLayout = false; touchDrag = null; touchHudDrag = null; layoutSel = null;
  document.body.classList.remove('editing', 'editmode');
  if (!IS_TOUCH) document.body.classList.remove('touch'); // 桌面端进入编辑只是预览，退出必须恢复桌面 HUD
  $('editBar').classList.add('hidden');
  const appEl2 = $('app'); if (appEl2) appEl2.scrollTop = 0; try { window.scrollTo(0, 0); } catch (e) { }
  if (gameState === 'menu') { $('menu').classList.remove('hidden'); }
  else { $('pause').classList.remove('hidden'); setPausePane('settings'); }
  saveSettings(settings); applyTouchHudLayout(); updateTouchButtons(); renderTouchList(); renderTouchHudList();
}

// ---- 主菜单操作 ----
$('btnStart').addEventListener('click', () => {
  try { audio.unlock(); } catch (e) { }
  startGame();
});
$('btnMenuSettings').addEventListener('click', () => { $('menu').classList.add('hidden'); openMenuSettings('settings'); });
$('btnMenuHelp').addEventListener('click', () => { $('menu').classList.add('hidden'); openMenuSettings('help'); });
$('btnWorldMode').addEventListener('click', async () => {
  const btn = $('btnWorldMode'); if (btn) { btn.disabled = true; btn.textContent = '场景：切换中…'; }
  try { await switchWorld(worldMode === 'act1' ? 'legacy' : 'act1'); } catch (e) { console.error(e); }
  if (btn) btn.disabled = false; updateWorldModeUi();
});
$('btnMenuArmory').addEventListener('click', () => { $('menu').classList.add('hidden'); openMenuSettings('armory'); audio.mech('ui'); });
$('btnResume').addEventListener('click', () => closePause(true));
document.querySelectorAll('.pause-nav .btn[data-pane]').forEach(b => b.addEventListener('click', () => {
  if (b.id === 'navMain' && pauseOpenedFrom === 'playing') { closePause(true); return; }
  if (b.id === 'navMain' && pauseOpenedFrom === 'menu') { closePause(); return; }
  setPausePane(b.dataset.pane); audio.mech('ui');
}));
$('btnBackMenu').addEventListener('click', () => { $('pause').classList.add('hidden'); gotoMenu(); });
$('btnReplayIntro').addEventListener('click', () => {
  try { audio.mech('ui'); } catch (e) { }
  if (editingLayout) exitLayoutEdit();
  if (openingActive) finishOpening();
  $('pause').classList.add('hidden'); $('pause').classList.remove('settings-view');
  input.pressed.clear();
  combat.adsHeld = false; combat.semiLatch = true;
  gotoMenu();
  startOpening();
});
$('btnRestart').addEventListener('click', () => { $('pause').classList.add('hidden'); startGame(); });
$('armoryBtn').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (gameState === 'playing') tryOpenArmory('armoryBtn'); });
$('upBadge').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (gameState === 'playing') tryOpenArmory('upBadge'); });
window.addEventListener('keydown', (e) => {
  if (rebind) return;
  if (gameState === 'act1ui') {
    if (e.code === 'Escape') { e.preventDefault(); closeAct1Modal(false); }
    else if (act1Runtime && act1Runtime.modal && act1Runtime.modal.type === 'rogue') {
      if (e.code === 'Digit1') { e.preventDefault(); chooseRogueOption(0); }
      else if (e.code === 'Digit2') { e.preventDefault(); chooseRogueOption(1); }
      else if (e.code === 'Digit3') { e.preventDefault(); chooseRogueOption(2); }
    }
    return;
  }
  if (e.code === 'Escape') {
    if (editingLayout) { e.preventDefault(); exitLayoutEdit(); }
    else if (gameState === 'paused') { e.preventDefault(); closePause(false); }
  } else if (e.code === 'KeyB' && !e.repeat && gameState === 'playing' && settings.keys.armory === 'KeyB') { tryOpenArmory('key'); }
  else if (e.code === 'KeyT' && !e.repeat && gameState === 'playing') { if (triggerAct1Interact()) { e.preventDefault(); return; } }
  else if (gameState === 'levelup') { if (e.code === 'Digit1') chooseCard(0); else if (e.code === 'Digit2') chooseCard(1); else if (e.code === 'Digit3') chooseCard(2); }
});
// BUILD 68.5：第一幕整备面板 / 触控交互按钮绑定
{
  const _a1close = $('act1ModalClose');
  if (_a1close) _a1close.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeAct1Modal(true); });
  const _a1ib = $('act1InteractBtn');
  if (_a1ib) _a1ib.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); triggerAct1Interact(); });
  const _a1m = $('act1Modal');
  if (_a1m) _a1m.addEventListener('pointerdown', (e) => { if (e.target === _a1m) closeAct1Modal(true); });
}
// ============================================================
//  BUILD 55：开发者模式（加成 / 升级进度 / 武器技能 / 无人机开关）
// ============================================================
const devUI = { built: false };
function devClampInt(v, a, b) { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : a; }
function devAfterChange(msg) {
  if (devGodMode) player.hp = player.maxHp;
  ensureDrones(); refreshWeaponBar(); refreshSkillBar(true); updateWeaponHUD(true); updateSkillHUD(); renderArmory();
  saveProgress(); syncDevUI();
  if (msg) showToast('开发者模式 · ' + msg, 1200);
}
function syncDevUI() {
  if (!devUI.built) return;
  $('devGod').textContent = '无敌：' + (devGodMode ? '开' : '关');
  $('devGod').classList.toggle('on', devGodMode);
  $('devLvVal').textContent = combat.level;
  $('devPtVal').textContent = combat.upgradePoints;
  $('devXpVal').value = combat.xp;
  $('devXpNeed').value = combat.xpNeed;
  $('devKillVal').value = combat.kills;
  for (const p of PERKS) {
    const el = document.querySelector(`[data-devperk="${p.key}"]`); if (!el) continue;
    const v = combat.perks[p.key] || 0;
    el.querySelector('b').textContent = v;
    el.querySelector('input').value = v;
  }
  for (const id of WEAPON_ORDER) {
    const el = document.querySelector(`[data-devweapon="${id}"]`); if (!el) continue;
    const owned = !!combat.owned[id], lv = combat.levels[id] || 1;
    el.querySelector('.dev-own').textContent = owned ? '已解锁' : '未解锁';
    el.querySelector('.dev-own').classList.toggle('on', owned);
    el.querySelector('b').textContent = 'Lv.' + lv;
  }
  for (const k of SKILL_KEYS) {
    const el = document.querySelector(`[data-devskill="${k}"]`); if (!el) continue;
    const s = combat.skills[k];
    el.querySelector('.dev-own').textContent = s.unlocked ? '已解锁' : '未解锁';
    el.querySelector('.dev-own').classList.toggle('on', !!s.unlocked);
    el.querySelector('b').textContent = 'Lv.' + s.lvl;
  }
  const d = combat.drone;
  const dbtn = $('devDroneUnlock'); dbtn.textContent = d.unlocked ? '已解锁' : '解锁'; dbtn.classList.toggle('on', !!d.unlocked);
  const dpl = $('devDroneDeploy'); dpl.textContent = d.deployed !== false ? '收回无人机' : '部署无人机'; dpl.classList.toggle('on', d.unlocked && d.deployed !== false);
  $('devDroneLvVal').textContent = d.lvl;
  $('devDroneStatus').textContent = d.unlocked ? `Lv.${d.lvl} · ${droneCount(d.lvl)} 架 · ${d.deployed !== false ? '部署中' : '已收回'}` : '未解锁';
}
function buildDevUI() {
  if (devUI.built) return;
  devUI.built = true;
  // 加成卡片
  const perksBox = $('devPerks');
  perksBox.innerHTML = PERKS.map(p => `<div class="dev-perk" data-devperk="${p.key}" title="${p.d}"><span class="nm">${p.ic} ${p.n}</span><button class="dev-sbtn mini" data-act="minus">−</button><b>0</b><button class="dev-sbtn mini" data-act="plus">＋</button><input type="number" min="0" max="99" step="1" value="0"></div>`).join('');
  perksBox.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const row = btn.closest('[data-devperk]'); const key = row.dataset.devperk;
    const delta = btn.dataset.act === 'plus' ? 1 : -1;
    combat.perks[key] = devClampInt((combat.perks[key] || 0) + delta, 0, 99);
    if (key === 'maxHp') { player.maxHp = 100 + 20 * combat.perks.maxHp; player.hp = Math.min(player.hp, player.maxHp); if (devGodMode) player.hp = player.maxHp; }
    devAfterChange(`${PERKS.find(p => p.key === key).n}=${combat.perks[key]}`);
  });
  perksBox.addEventListener('change', (e) => {
    if (e.target.tagName !== 'INPUT') return;
    const row = e.target.closest('[data-devperk]'); const key = row.dataset.devperk;
    combat.perks[key] = devClampInt(e.target.value, 0, 99);
    if (key === 'maxHp') { player.maxHp = 100 + 20 * combat.perks.maxHp; player.hp = Math.min(player.hp, player.maxHp); if (devGodMode) player.hp = player.maxHp; }
    devAfterChange(`${PERKS.find(p => p.key === key).n}=${combat.perks[key]}`);
  });
  // 武器
  const wbox = $('devWeapons');
  wbox.innerHTML = WEAPON_ORDER.map(id => `<div class="dev-item" data-devweapon="${id}"><span class="nm">${WEAPONS[id].short} · ${WEAPONS[id].cn}</span><button class="dev-sbtn mini dev-own" data-act="own">未解锁</button><button class="dev-sbtn mini" data-act="minus">−</button><b>Lv.1</b><button class="dev-sbtn mini" data-act="plus">＋</button></div>`).join('');
  wbox.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const row = btn.closest('[data-devweapon]'); const id = row.dataset.devweapon;
    if (btn.dataset.act === 'own') { combat.owned[id] = !combat.owned[id]; if (id === 'k50') combat.owned.k50 = true; if (combat.owned[id]) giveAmmoFull(id); }
    else { combat.levels[id] = devClampInt((combat.levels[id] || 1) + (btn.dataset.act === 'plus' ? 1 : -1), 1, 5); if (combat.owned[id]) giveAmmoFull(id); }
    devAfterChange(`${WEAPONS[id].short} ${combat.owned[id] ? 'Lv.' + combat.levels[id] : '未解锁'}`);
  });
  // 技能
  const sbox = $('devSkills');
  sbox.innerHTML = SKILL_KEYS.map(k => `<div class="dev-item" data-devskill="${k}"><span class="nm">${SKILL_DEFS[k].ic} ${SKILL_DEFS[k].n}</span><button class="dev-sbtn mini dev-own" data-act="own">未解锁</button><button class="dev-sbtn mini" data-act="minus">−</button><b>Lv.1</b><button class="dev-sbtn mini" data-act="plus">＋</button></div>`).join('');
  sbox.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const row = btn.closest('[data-devskill]'); const k = row.dataset.devskill; const s = combat.skills[k];
    if (btn.dataset.act === 'own') { s.unlocked = !s.unlocked; if (s.unlocked) combat.cds[k] = 0; }
    else s.lvl = devClampInt((s.lvl || 1) + (btn.dataset.act === 'plus' ? 1 : -1), 1, 5);
    devAfterChange(`${SKILL_DEFS[k].n} ${s.unlocked ? 'Lv.' + s.lvl : '未解锁'}`);
  });
  // 顶部按钮
  $('devGod').addEventListener('click', () => { devGodMode = !devGodMode; if (devGodMode) player.hp = player.maxHp; syncDevUI(); showToast('无敌：' + (devGodMode ? '开' : '关')); });
  { const dc = $('devCollider'); if (dc) dc.addEventListener('click', () => {
      devColliderOn = !devColliderOn;
      try { if (world && world.setColliderDebug) world.setColliderDebug(devColliderOn); } catch (e) { }
      dc.textContent = '显示碰撞体线框：' + (devColliderOn ? '开' : '关'); dc.classList.toggle('on', devColliderOn);
      showToast('碰撞体线框：' + (devColliderOn ? '开' : '关'), 1100);
    }); }
  $('devHeal').addEventListener('click', () => { player.hp = player.maxHp; devAfterChange('已回满生命'); });
  $('devUnlockAll').addEventListener('click', () => {
    for (const id of WEAPON_ORDER) if (!combat.owned[id]) { combat.owned[id] = true; combat.levels[id] = combat.levels[id] || 1; giveAmmoFull(id); }
    for (const k of SKILL_KEYS) { combat.skills[k].unlocked = true; combat.skills[k].lvl = combat.skills[k].lvl || 1; combat.cds[k] = 0; }
    combat.drone.unlocked = true; combat.drone.lvl = combat.drone.lvl || 1; combat.drone.deployed = true;
    autoCarryOwnedUpToLimit();
    devAfterChange('已解锁全部武器/技能/无人机（配装已按 15 点上限自动填充）');
  });
  $('devMaxAll').addEventListener('click', () => {
    for (const id of WEAPON_ORDER) { combat.owned[id] = true; combat.levels[id] = 5; giveAmmoFull(id); }
    for (const k of SKILL_KEYS) { combat.skills[k].unlocked = true; combat.skills[k].lvl = 5; combat.cds[k] = 0; }
    combat.drone.unlocked = true; combat.drone.lvl = 5; combat.drone.deployed = true;
    autoCarryOwnedUpToLimit();
    devAfterChange('全武器/技能/无人机已满级（配装按 15 点上限自动填充）');
  });
  // 升级进度
  $('devLvMinus').addEventListener('click', () => { combat.level = Math.max(1, combat.level - 1); combat.xpNeed = 40 + (combat.level - 1) * 30; devAfterChange('等级 Lv.' + combat.level); });
  $('devLvPlus').addEventListener('click', () => { combat.level = Math.min(9999, combat.level + 1); combat.xpNeed = 40 + (combat.level - 1) * 30; combat.upgradePoints = Math.min(9999, combat.upgradePoints + 1); devAfterChange('等级 Lv.' + combat.level + '（+1 强化点）'); });
  $('devPtMinus').addEventListener('click', () => { combat.upgradePoints = Math.max(0, combat.upgradePoints - 1); devAfterChange('强化点 ' + combat.upgradePoints); });
  $('devPtPlus').addEventListener('click', () => { combat.upgradePoints = Math.min(9999, combat.upgradePoints + 1); devAfterChange('强化点 ' + combat.upgradePoints); });
  $('devPtPlus10').addEventListener('click', () => { combat.upgradePoints = Math.min(9999, combat.upgradePoints + 10); devAfterChange('强化点 ' + combat.upgradePoints); });
  $('devXpApply').addEventListener('click', () => {
    combat.xp = devClampInt($('devXpVal').value, 0, 1e9);
    combat.xpNeed = devClampInt($('devXpNeed').value, 1, 1e6);
    devAfterChange(`经验 ${combat.xp}/${combat.xpNeed}`);
  });
  $('devXpLevel').addEventListener('click', () => { combat.level = Math.min(9999, combat.level + 1); combat.xpNeed = 40 + (combat.level - 1) * 30; combat.upgradePoints = Math.min(9999, combat.upgradePoints + 1); devAfterChange('已直接升级 Lv.' + combat.level + '（+1 强化点）'); });
  $('devKillApply').addEventListener('click', () => { combat.kills = devClampInt($('devKillVal').value, 0, 1e9); devAfterChange('击杀数 ' + combat.kills); });
  // 无人机
  $('devDroneUnlock').addEventListener('click', () => {
    combat.drone.unlocked = !combat.drone.unlocked;
    if (combat.drone.unlocked) combat.drone.deployed = true;
    devAfterChange('无人机' + (combat.drone.unlocked ? '已解锁并部署' : '已锁定'));
  });
  $('devDroneDeploy').addEventListener('click', () => {
    if (!combat.drone.unlocked) { combat.drone.unlocked = true; combat.drone.deployed = true; devAfterChange('无人机已解锁并部署'); return; }
    combat.drone.deployed = combat.drone.deployed === false;
    devAfterChange(combat.drone.deployed ? `无人机已部署（${droneCount(combat.drone.lvl)} 架）` : '无人机已收回');
  });
  $('devDroneLvMinus').addEventListener('click', () => { combat.drone.lvl = Math.max(1, combat.drone.lvl - 1); devAfterChange('无人机 Lv.' + combat.drone.lvl); });
  $('devDroneLvPlus').addEventListener('click', () => { combat.drone.lvl = Math.min(5, combat.drone.lvl + 1); combat.drone.unlocked = true; devAfterChange('无人机 Lv.' + combat.drone.lvl); });
  $('devClose').addEventListener('click', closeDevPanel);
}
function openDevPanel() {
  buildDevUI(); syncDevUI();
  $('devPanel').classList.remove('hidden');
}
function closeDevPanel() { $('devPanel').classList.add('hidden'); }
// BUILD 68.7.7：首次进入开发者模式需输入密码 325799；解锁后写入本机 localStorage，本机后续永久免密
const DEV_PASSWORD = '325799';
const DEV_UNLOCK_KEY = 'rusttide_dev_unlocked_v1';
let devGateMemoryUnlocked = false;
function devIsUnlocked() {
  if (devGateMemoryUnlocked) return true;
  try { if (localStorage.getItem(DEV_UNLOCK_KEY) === '1') { devGateMemoryUnlocked = true; return true; } } catch (e) { }
  return false;
}
function devPersistUnlock() {
  devGateMemoryUnlocked = true;
  try { localStorage.setItem(DEV_UNLOCK_KEY, '1'); } catch (e) { }
}
function closeDevGate() { const g = $('devGate'); if (g) g.classList.add('hidden'); }
function openDevGate() {
  const g = $('devGate'), inp = $('devGateInput'), err = $('devGateErr');
  if (!g || !inp) return;
  inp.value = '';
  if (err) { err.style.display = 'none'; err.textContent = ''; }
  g.classList.remove('hidden');
  setTimeout(() => { try { inp.focus(); } catch (e) { } }, 30);
}
function submitDevGate() {
  const inp = $('devGateInput'), err = $('devGateErr');
  if (!inp) return;
  const val = String(inp.value || '').trim();
  if (val === DEV_PASSWORD) {
    devPersistUnlock();
    closeDevGate();
    inp.value = '';
    openDevPanel();
    showToast('开发者模式已解锁 · 本机后续免密', 1600);
    audio.mech('ui');
    return;
  }
  if (err) { err.textContent = '密码错误，请重新输入'; err.style.display = 'block'; }
  inp.value = '';
  try { inp.focus(); } catch (e) { }
}
function requestOpenDevPanel() {
  if (devIsUnlocked()) openDevPanel(); else openDevGate();
}
window.__toggleDevPanel = () => {
  const p = $('devPanel'), g = $('devGate');
  if (!p.classList.contains('hidden')) { closeDevPanel(); return; }
  if (g && !g.classList.contains('hidden')) { closeDevGate(); return; }
  if (gameState === 'playing') openPause();
  requestOpenDevPanel();
};
$('navDev').addEventListener('click', () => { requestOpenDevPanel(); audio.mech('ui'); });
$('devOpenBtn').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (gameState === 'playing') openPause(); requestOpenDevPanel(); });
{
  const gate = $('devGate'), inp = $('devGateInput'), ok = $('devGateOk'), cancel = $('devGateCancel');
  if (ok) ok.addEventListener('click', submitDevGate);
  if (cancel) cancel.addEventListener('click', closeDevGate);
  if (inp) {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitDevGate(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDevGate(); }
    });
    inp.addEventListener('input', () => { const err = $('devGateErr'); if (err) { err.style.display = 'none'; err.textContent = ''; } });
  }
  if (gate) gate.addEventListener('pointerdown', (e) => { if (e.target === gate) { e.preventDefault(); closeDevGate(); } });
}
// F9 随时开关开发者模式（桌面端指针锁定时也可用；首次仍需密码验证）
window.addEventListener('keydown', (e) => {
  if (e.code === 'F9' && !e.repeat) { e.preventDefault(); window.__toggleDevPanel(); }
});

// 行动：改装键（若被重绑到别的键）
// 在 actionPressed 处理中触发：放在 updatePlaying 里
function checkArmoryKey() { if (actionPressed('armory') && gameState === 'playing') { if (!editingLayout) tryOpenArmory('action'); } if (actionPressed('pause') && gameState === 'playing') { openPause(); } }

// BUILD 68.7.5：竖屏提醒 —— 开场前（加载/菜单/开场播片）及竖屏游戏时均可用；紧凑横幅不铺满、不拦截底层操作，可点「知道了」关闭
let rotateHintDismissed = false;
function checkRotateHint() {
  const hint = $('rotateHint'); if (!hint) return;
  const portrait = window.innerHeight > window.innerWidth;
  if (!portrait) rotateHintDismissed = false;
  const show = portrait && !rotateHintDismissed && !params.get('norotate');
  hint.classList.toggle('on', show);
  hint.setAttribute('aria-hidden', show ? 'false' : 'true');
  const r = show ? hint.getBoundingClientRect() : null;
  window.__rotateHintDebug = {
    show, portrait, dismissed: rotateHintDismissed,
    viewport: { w: window.innerWidth, h: window.innerHeight },
    rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
    areaPct: r ? +((r.width * r.height) / Math.max(1, window.innerWidth * window.innerHeight) * 100).toFixed(2) : 0,
    pointerEvents: show ? getComputedStyle(hint).pointerEvents : null,
    modalBlocking: false
  };
}
(function initRotateHint() {
  const btn = $('rotateHintDismiss');
  if (btn) btn.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    rotateHintDismissed = true; checkRotateHint();
  });
  window.addEventListener('orientationchange', () => setTimeout(checkRotateHint, 80));
  try { if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', checkRotateHint); } catch (e) { }
  try { if (window.visualViewport && window.visualViewport.addEventListener) window.visualViewport.addEventListener('resize', checkRotateHint); } catch (e) { }
  checkRotateHint();
})();

// ============================================================
//  游戏流程
// ============================================================
function resetRun() {
  disposeAct1RunGraph('resetRun'); resetRgPortal();
  abyssFall.active = false; abyssFall.t = 0; abyssFall.last = null; if (abyssEl) { abyssEl.style.opacity = '0'; } window.__abyssDebug = { active: false, t: 0, blackoutSec: 0.6, fellCount: abyssFall.count };
  const isAct1 = !!(world && world.mode === 'act1');
  const saved = loadProgress();
  progressLoaded = true;
  const sp = isAct1 && world.spawn ? world.spawn : { x: 0, y: 0.05, z: 95, yaw: 0 };
  player.x = sp.x; player.y = sp.y; player.z = sp.z; player.yaw = sp.yaw || 0; player.pitch = 0; player.vx = 0; player.vz = 0; player.vy = 0; player.onGround = true;
  player.crouch = 0; player.maxHp = isAct1 ? 100 : 100 + 20 * (saved.perks.maxHp || 0); player.hp = player.maxHp; player.dashT = 0; player.invuln = 0; player.bobPhase = 0; player.speedNow = 0; player.stepAcc = 0; player.landDip = 0;
  combat.clock = 0;
  if (isAct1) {
    // BUILD 68.5：Act1 开局仅 1 把基础主武器 MP-9 + 副武器 K-50（无限备弹），其余武器靠局内解锁
    combat.weaponId = 'mp9';
    combat.owned = { k50: true, mp9: true, m890: false, vx47: false, ax338: false, aa12: false };
    combat.levels = { k50: 1, mp9: 1, m890: 1, vx47: 1, ax338: 1, aa12: 1 };
    // BUILD 68.7.5：K-50 固定随身（0 负重）+ MP-9 初始主武器（3 / 15）；其余武器靠局内解锁并受 15 点负重上限约束
    combat.loadout = [FIXED_SIDEARM_ID, 'mp9'];
  } else {
    combat.weaponId = saved.weaponId || 'k50';
    combat.owned = { ...saved.owned }; combat.levels = { ...saved.levels };
    combat.loadout = null; // legacy 模式维持旧逻辑，不启用配装负重
    if (!combat.owned[combat.weaponId]) combat.weaponId = 'k50';
  }
  loadoutState.blocks = 0; loadoutState.lastBlock = null; loadoutState.adds = 0; loadoutState.removes = 0; loadoutState.lastAdd = null; loadoutState.lastRemove = null;
  combat.act1WaveClearCue = 0;
  combat.ammo = {}; combat.ammoByWeaponId = combat.ammo;
  for (const id of WEAPON_ORDER) if (combat.owned[id]) giveAmmoFull(id);
  publishLoadoutDebug();
  if (!combat.ammo[combat.weaponId]) giveAmmoFull(combat.weaponId);
  combat.nextShotAt = 0; combat.lastShotAt = -10; combat.reload = null; combat.equipLock = 0.3; combat.semiLatch = false; combat.bloom = 0; combat.recoilDebt = 0; combat.reloadSfx = 0; combat.recSpring = { y: 0, yv: 0, x: 0, xv: 0 }; window.__recoilDebug = { pitchOffset: 0, yawOffset: 0, yv: 0, xv: 0, shots: 0 };
  for (const k of SKILL_KEYS) { const sk = saved.skills[k] || {}; combat.skills[k] = { unlocked: !!sk.unlocked, lvl: Math.max(1, Math.min(5, sk.lvl || 1)) }; combat.cds[k] = 0; }
  combat.drone = { unlocked: !!saved.drone.unlocked, lvl: Math.max(1, Math.min(5, saved.drone.lvl || 1)), deployed: saved.drone.deployed !== false };
  if (isAct1) {
    // Act1 本局独立成长：技能/无人机 Lv1 可直接使用，配合肉鸽词条；不读写旧港永久成长
    for (const k of SKILL_KEYS) { combat.skills[k] = { unlocked: true, lvl: 1 }; combat.cds[k] = 0; }
    combat.drone = { unlocked: true, lvl: 1, deployed: true };
  }
  combat.focusT = 0; combat.overT = 0;
  // BUILD 68：Act1 新局不应用旧永久 Perks 与旧升级弹窗（BUILD 67.9 原模式不变）
  combat.perks = isAct1 ? { dmg: 0, crit: 0, maxHp: 0, armor: 0, speed: 0, reload: 0, cd: 0, mag: 0, drone: 0, skillDmg: 0, lifesteal: 0 } : { ...saved.perks };
  combat.level = isAct1 ? 1 : saved.level; combat.xp = isAct1 ? 0 : saved.xp; combat.xpNeed = isAct1 ? 40 : saved.xpNeed; combat.upgradePoints = isAct1 ? 2 : saved.upgradePoints; combat.kills = isAct1 ? 0 : saved.kills;
  combat.wave = isAct1 ? 1 : 0; combat.waveState = isAct1 ? 'act1' : 'prep'; combat.waveTimer = 2.4; combat.pendingLevelUps = isAct1 ? [] : [...saved.pendingLevelUps]; combat.roundKills = 0; hideKillEmblem();
  combat.adsHeld = false; combat.adsToggle = false; combat._adsWeapon = null; combat.sprinting = false; combat.scopeShown = false; combat.dryHandled = false; combat._dryAt = 0; combat._dryAt2 = 0;
  combat.boltAction = null; if (playerModel && playerModel.cancelBolt) playerModel.cancelBolt();
  lookDelta.x = 0; lookDelta.y = 0; shake = 0; dmgFlash = 0; fovKick = 0; dmgDirT = 0;
  combat.clock = 0;
  if (dronePool.length && dronePool[0].mesh) {
    for (const d of dronePool) { d.active = false; d.mesh.visible = false; if (d.spot) d.spot.intensity = 0; }
  }
  drones.length = 0;
  resetDroneTargeting();
  if (isAct1) {
    try { world.resetState(); } catch (e) { console.warn('act1 resetState fail', e); }
    act1Runtime = makeAct1Runtime(world);
    window.__act1 = world; window.__act1Runtime = act1Runtime; window.__act1Finished = false; window.__act1RogueDebug = { lastPick: null, stacks: {}, history: [] }; window.__act1Chest = null; window.__act1Unlocks = []; window.__act1SniperAmmo = null;
  } else {
    act1Runtime = null; window.__act1 = null; window.__act1Runtime = null; window.__act1Finished = false;
  }
  enemies.setWorld(world); enemies.setEmberDrops(isAct1); ensureDrones();
  resetShotColliderCache();
  enemies.tracers.forEach(tr => { tr.t = 0; tr.line.visible = false; });
  pHoles.forEach(h => { h.mesh.visible = false; h.life = 0; });
  if (playerModel && playerModel.resetDroppedMags) playerModel.resetDroppedMags();
  floats.forEach(f => f.el.remove()); floats.length = 0;
  $('killfeed').innerHTML = ''; $('banner').classList.remove('show'); bannerTimer = 0;
  hudCache.hp = undefined; hudCache.wId = undefined; hudCache.wBarNow = undefined;
  if (deathEl) { deathEl.remove(); deathEl = null; }
}
function startGame() {
  editingLayout = false; touchDrag = null;
  $('editBar').classList.add('hidden');
  document.body.classList.remove('editing');
  if (!IS_TOUCH) document.body.classList.remove('touch'); // 防御：任何情况下桌面端开局都不能沿用触控布局
  input.pressed.clear(); input.down.clear(); input.mouseDown.clear(); input.touchHeld.clear();
  resetTouchPressVisual();
  resetRun();
  $('menu').classList.add('hidden'); $('pause').classList.add('hidden'); $('levelup').classList.add('hidden');
  if ($('act1Modal')) $('act1Modal').classList.add('hidden');
  if ($('act1Prompt')) $('act1Prompt').classList.add('hidden');
  if (deathEl) { deathEl.classList.add('hidden'); }
  weapons.equip(combat.weaponId || 'k50');
  gameState = 'playing'; document.body.classList.add('playing');
  refreshWeaponBar(); refreshSkillBar(true); updateWeaponHUD(true); updateSkillHUD(); refreshAuxBar();
  const _act1Now = !!(world && world.mode === 'act1');
  if (_act1Now) {
    const names = world.layout.moduleIds.map(id => `${id} · ${world.layout.segments.find(g => g.moduleId === id).name}`).join(' → ');
    showBanner('第一幕 · <em>遗忘之港</em>', `SEED ${world.seed} · 模块 ${names} · 双防雨走廊 · 100m 二选一 · 路线 ${world.layout.routeLength}m`, 3.8);
  } else {
    showBanner('锈潮 <em>RUSTTIDE</em>', combat.level > 1 ? `已读取本地存档 · Lv.${combat.level} · 强化点 ${combat.upgradePoints}` : '封锁区 · 双重灾变 · 击杀敌人升级解锁武器与技能', 3.2);
  }
  addKillFeed(_act1Now ? '已部署至 <b>1号防雨检查走廊</b> · 第一幕《遗忘之港》' : '已部署至 <b>南部检查站</b>', '');
  saveProgress();
  if (!_act1Now && combat.pendingLevelUps.length > 0) { openLevelUp(); return; }
  requestLock(true);
  checkRotateHint();
}
function gotoMenu() {
  saveProgress();
  hideKillEmblem();
  gameState = 'menu'; document.body.classList.remove('playing', 'editing', 'touch');
  if (IS_TOUCH) document.body.classList.add('touch');
  editingLayout = false; $('editBar').classList.add('hidden');
  enemies.reset(); drones.length = 0;
  for (const d of dronePool) { d.active = false; d.mesh.visible = false; if (d.spot) d.spot.intensity = 0; }
  combat.boltAction = null; if (playerModel && playerModel.cancelBolt) playerModel.cancelBolt();
  weapons.unEquip();
  $('hud').classList.add('hidden'); $('menu').classList.remove('hidden'); $('pause').classList.add('hidden'); $('levelup').classList.add('hidden');
  if ($('act1Modal')) $('act1Modal').classList.add('hidden');
  if ($('act1Prompt')) $('act1Prompt').classList.add('hidden');
  if (act1Runtime) act1Runtime.modal = null;
  if (deathEl) { deathEl.remove(); deathEl = null; }
  checkRotateHint();
  input.down.clear(); input.mouseDown.clear(); input.touchHeld.clear(); input.look = null; input.stickActive = false; input.mx = input.my = 0;
  if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
  menuT = 0;
}
function gameOver() {
  if (gameState === 'dead') return;
  saveProgress();
  hideKillEmblem();
  gameState = 'dead'; document.body.classList.remove('playing');
  if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
  combat.adsHeld = false; combat.boltAction = null; input.mouseDown.clear();
  if (playerModel && playerModel.cancelBolt) playerModel.cancelBolt();
  audio.mech('death');
  if (!deathEl) {
    deathEl = document.createElement('div'); deathEl.className = 'overlay'; deathEl.id = 'death'; deathEl.style.zIndex = 36;
    deathEl.innerHTML = `<div class="ov-box" style="width:min(92vw,520px);text-align:center">
      <div style="font-size:12px;letter-spacing:4px;color:#ff6a4d">SIGNAL LOST // 部署失败</div>
      <div style="font-size:clamp(26px,4vw,40px);font-weight:900;letter-spacing:8px;margin:10px 0 4px;color:#f5ecdc">你已阵亡</div>
      <div id="deathStats" class="hint" style="margin-bottom:18px"></div>
      <div style="display:flex;gap:10px;justify-content:center"><button class="btn primary" id="btnRespawn">重新部署</button><button class="btn" id="btnDeathMenu">返回主菜单</button></div></div>`;
    $('app').appendChild(deathEl);
    deathEl.querySelector('#btnRespawn').addEventListener('click', () => { deathEl.remove(); deathEl = null; startGame(); });
    deathEl.querySelector('#btnDeathMenu').addEventListener('click', gotoMenu);
  }
  deathEl.classList.remove('hidden');
  deathEl.querySelector('#deathStats').innerHTML = `坚持至 <b style="color:#ffb347">第 ${Math.max(1, combat.wave)} 波</b> · 等级 Lv.${combat.level} · 击杀 ${combat.kills}<br>存活时间 ${Math.floor(combat.clock / 60)} 分 ${Math.floor(combat.clock % 60)} 秒`;
  $('scopeOverlay').classList.remove('on');
}
let devGodMode = false, devColliderOn = false;
function damagePlayer(dmg, src) {
  if (devGodMode) return;
  if (gameState !== 'playing') return;
  if (player.invuln > 0 || player.dashT > 0) return;
  const reduce = 1 - Math.min(0.6, 0.09 * combat.perks.armor);
  const real = dmg * reduce;
  player.hp -= real; dmgFlash = Math.min(1, dmgFlash + 0.55 + real * 0.02); shake = Math.min(0.8, shake + 0.12 + real * 0.008);
  if (src && src.alive && typeof src.spawnSeq === 'number') noteDroneEvent(src, 'player_hurt'); // BUILD 68.7.7：受击来源记入浮游炮事件目标
  if (src && typeof src.x === 'number') {
    const ddx = src.x - player.x, ddz = src.z - player.z;
    const fwdX = -Math.sin(player.yaw), fwdZ = -Math.cos(player.yaw), rgtX = Math.cos(player.yaw), rgtZ = -Math.sin(player.yaw);
    dmgDirAngle = Math.atan2(ddx * rgtX + ddz * rgtZ, ddx * fwdX + ddz * fwdZ) * 180 / Math.PI;
    dmgDirT = 1.1;
  }
  audio.mech('hurt');
  if (player.hp <= 0) { player.hp = 0; addFeed({ killer: '感染体', victim: '你', weaponId: 'enemy', cls: 'enemykill' }); gameOver(); }
}

// ============================================================
//  主更新
// ============================================================
// 屏幕中心准星 Raycast 实时测距 → 平滑插值调整 DoF 焦点（世界遮挡 + 地面 + 准星附近敌人）
function updateDoF(dt) {
  if (!dofEnabled() || gameState !== 'playing' || !world) { dofFocusTarget = 26; return; }
  camera.getWorldDirection(_dofDir);
  const ox = camera.position.x, oy = camera.position.y, oz = camera.position.z;
  let target = 65; // 无实体命中时默认对焦远景（开阔路面时再由准心射线与地面交点精确覆盖，不再被旧 28m 上限截断）
  try {
    const wall = raycastWorld(world.colliders || [], ox, oy, oz, _dofDir.x, _dofDir.y, _dofDir.z, 130);
    if (wall > 0.1 && wall < 126) target = wall;
  } catch (e) { }
  if (_dofDir.y < -0.01) { const tg = (0.065 - oy) / _dofDir.y; if (tg > 0.4 && tg < target + 0.5) target = Math.min(target, tg); }
  // 准星附近敌人优先作为焦点（不改变任何玩法/命中，仅测距）
  if (typeof enemies !== 'undefined' && enemies && enemies.enemies) {
    for (const e of enemies.enemies) {
      if (!e || !e.alive || !e.root) continue;
      const ex = e.x - ox, ey = (e.root.position.y + (e.spec ? e.spec.height * 0.55 : 0.9)) - oy, ez = e.z - oz;
      const d = Math.hypot(ex, ey, ez); if (d < 2 || d > 120) continue;
      const dot = (ex * _dofDir.x + ey * _dofDir.y + ez * _dofDir.z) / d;
      if (dot > (e.spec && e.spec.boss ? 0.985 : 0.992)) { target = Math.min(target, d); break; }
    }
  }
  target = clamp(target, 1.1, 130);
  dofFocusTarget = target;
  const adsMix = weapons ? (weapons.adsBlend || 0) : 0;
  const rate = 5.0 + adsMix * 7.0; // 平滑阻尼跟随准心射线距离，开镜时更快锁定目标
  dofFocusCur += (target - dofFocusCur) * (1 - Math.exp(-dt * rate));
  window.__dofRayTarget = target;
}


// ============================================================
//  BUILD 68 · 第一幕运行态与机制状态机（阶段 B + 精简 C）
// ============================================================
function ensureRunGraph(rt) {
  if (!rt) return null;
  if (!rt.runGraph) {
    const w = rt.world || world;
    rt.runGraph = createRunGraphRuntime({ world: w, scene, clock: () => combat.clock });
    window.__runGraphDebug = rt.runGraph.snapshot();
  }
  return rt.runGraph;
}
function disposeAct1RunGraph(reason = 'dispose') {
  try { if (act1Runtime && act1Runtime.runGraph) act1Runtime.runGraph.dispose(reason); } catch (e) { }
  window.__runGraphDebug = null;
}
function makeAct1Runtime(w) {
  const rt = {
    mode: 'act1', world: w, seed: w.seed, layout: w.layout, meta: w.meta,
    encounterActivations: [], waveActivations: [], clearLedger: [], resupplyLogs: [], embers: [], chestLog: null, tempBuff: null,
    finished: false, finishedAt: null, spawnCursor: 0,
    // BUILD 68.5 局内肉鸽 / 双走廊整备站
    rogueStacks: {}, rogueDraftHistory: [], modal: null, pendingRogue: 0,
    benchMods: { k50: { dmg: 0, rof: 0, reload: 0, mag: 0 }, mp9: { dmg: 0, rof: 0, reload: 0, mag: 0 }, m890: { dmg: 0, rof: 0, reload: 0, mag: 0 }, vx47: { dmg: 0, rof: 0, reload: 0, mag: 0 }, ax338: { dmg: 0, rof: 0, reload: 0, mag: 0 }, aa12: { dmg: 0, rof: 0, reload: 0, mag: 0 } },
    benchLog: [], stationLog: [], unlockLog: [], terminalsUsed: {}, stationCooldown: 0, reloadRushUntil: -1,
    sniperAmmoLog: null, pointLog: [],
    // BUILD 68.5：遭遇区越界保险（每秒检查存活敌人；越界拉回最近合法可走点）
    guardChecks: 0, outOfBoundsPulls: 0, outOfBoundsLog: [], lastGuard: null, oobGuardT: 0, spawnRelocations: 0,
    resetState() { try { w.resetState(); } catch (e) { } },
  };
  ensureRunGraph(rt);
  window.__runGraphDebug = rt.runGraph.snapshot();
  return rt;
}
function act1ClearedCount(meta) {
  // BUILD 68.6：7 个必经节点：检查站、mod1（右门 runGraph 跳过时计入跳过通过）、mod2、TIDE·03、所选分支、精英守门员、Boss 维格纳
  let n = 0;
  for (const id of ['enc_checkpoint', 'enc_mod1', 'enc_mod2', 'enc_tide03', 'enc_gatekeeper', 'enc_boss']) if (meta.clearedEncounters[id]) n++;
  if (meta.branchChoice && meta.clearedEncounters['enc_branch_' + meta.branchChoice]) n++;
  const rg = meta.runGraph || {};
  if (rg.skippedNodes && rg.skippedNodes.includes('enc_mod1') && !meta.clearedEncounters['enc_mod1'] && meta.clearedEncounters['enc_mod2']) n++;
  return n;
}

// ============================================================
//  BUILD 68.5 · 局内肉鸽三选一 / 双走廊 4 大整备站 / 交互 UI
// ============================================================
function _rogueSourceLabel(src) {
  if (!src) return '';
  if (src === 'tide_chest') return 'TIDE·03 潮汐宝藏箱';
  if (src.startsWith('terminal:')) return '防雨走廊 · 词条终端';
  if (src.startsWith('clear:')) return '区域肃清奖励';
  return src;
}
function _rollRogueOptions() {
  const rt = act1Runtime; if (!rt) return [];
  const avail = ROGUE_POOL.filter(e => (rt.rogueStacks[e.id] || 0) < (e.max || 5));
  for (let i = avail.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = avail[i]; avail[i] = avail[j]; avail[j] = t; }
  return avail.slice(0, 3).map(o => ({ id: o.id, n: o.n, ic: o.ic, d: o.d, stack: (rt.rogueStacks[o.id] || 0) + 1, max: o.max || 5 }));
}
function _setAct1Modal(kind, title, sub, html, closable) {
  const box = $('act1Modal'), body = $('act1ModalBody'), tt = $('act1ModalTitle'), ss = $('act1ModalSub'), kk = $('act1ModalKicker'), cl = $('act1ModalClose');
  if (!box || !body) return false;
  if (act1Runtime) act1Runtime.modal = Object.assign(act1Runtime.modal || {}, { kind, closable: !!closable });
  if (kk) kk.textContent = 'BUILD 68.7.5 // ' + (kind === 'rogue' ? 'ROGUE PERK' : 'FIELD STATION');
  if (tt) tt.textContent = title || '';
  if (ss) ss.textContent = sub || '';
  body.innerHTML = html || '';
  if (cl) cl.style.display = closable ? '' : 'none';
  box.classList.remove('hidden');
  // 进入整备面板：暂停战斗输入、释放指针锁；关闭后恢复
  combat.adsHeld = false; combat.semiLatch = true; input.mouseDown.clear(); input.pressed.clear();
  if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
  gameState = 'act1ui'; document.body.classList.remove('playing');
  return true;
}
function openRogueChoice(source) {
  if (!act1Runtime) return false;
  if (gameState !== 'playing') { act1Runtime.pendingRogue = (act1Runtime.pendingRogue || 0) + 1; return false; }
  const opts = _rollRogueOptions(); if (!opts.length) return false;
  act1Runtime.modal = { type: 'rogue', source, options: opts, closable: false };
  const html = `<div class="a1m-rogue-grid">${opts.map((o, i) => `<button class="a1m-rogue-card" data-rogue-idx="${i}"><div class="a1m-rc-top"><span class="a1m-rc-ic">${o.ic}</span><span class="a1m-rc-name">${o.n}</span><span class="a1m-rc-lv">Lv.${o.stack}</span></div><div class="a1m-rc-desc">${o.d}</div><div class="a1m-rc-pick">按 ${i + 1} 或点击选择 · 本局有效 / 可叠加</div></button>`).join('')}</div>`;
  _setAct1Modal('rogue', '局内肉鸽词条 · 三选一', `来源：${_rogueSourceLabel(source)} · 选定立刻生效 · 本局重开清空`, html, false);
  const body = $('act1ModalBody');
  body.querySelectorAll('[data-rogue-idx]').forEach(btn => { btn.onclick = () => chooseRogueOption(+btn.dataset.rogueIdx); });
  window.__act1RogueChoice = { source, options: opts.map(o => ({ id: o.id, n: o.n, stack: o.stack })), open: true };
  return true;
}
function chooseRogueOption(i) {
  if (gameState !== 'act1ui' || !act1Runtime || !act1Runtime.modal || act1Runtime.modal.type !== 'rogue') return false;
  const o = act1Runtime.modal.options[i]; if (!o) return false;
  act1Runtime.rogueStacks[o.id] = (act1Runtime.rogueStacks[o.id] || 0) + 1;
  const stack = act1Runtime.rogueStacks[o.id];
  act1Runtime.rogueDraftHistory.push({ pick: o.id, name: o.n, stack, source: act1Runtime.modal.source, t: +combat.clock.toFixed(2) });
  window.__act1RogueDebug = { lastPick: o.id, name: o.n, stack, stacks: { ...act1Runtime.rogueStacks }, history: act1Runtime.rogueDraftHistory.slice(-12) };
  window.__act1RogueChoice = { open: false, picked: o.id, stack };
  act1Runtime.modal = null;
  $('act1Modal').classList.add('hidden');
  _resumeFromAct1Ui(true);
  showToast(`词条生效：${o.n} Lv.${stack}`, 1500);
  audio.mech('ui'); updateWeaponHUD(true);
  return true;
}
function _resumeFromAct1Ui(fromGesture = false) {
  $('act1Modal').classList.add('hidden');
  input.pressed.clear(); combat.semiLatch = true; combat.dryHandled = false; combat.adsHeld = false;
  gameState = 'playing'; document.body.classList.add('playing'); input.skipMouse = 3;
  requestLock(!!fromGesture || IS_TOUCH);
}
function closeAct1Modal(fromGesture = false) {
  if (gameState !== 'act1ui' || !act1Runtime || !act1Runtime.modal) return false;
  if (!act1Runtime.modal.closable) return false;
  act1Runtime.modal = null;
  _resumeFromAct1Ui(fromGesture);
  return true;
}
function renderArmoryModal(st) {
  if (!act1Runtime) return;
  const pts = combat.upgradePoints;
  const wNow = currentLoadoutWeight();
  let html = `<div class="a1m-note">强化点：<b>${pts}</b> · <b>配装负重：<span id="armoryLoadoutWeight">${wNow} / ${LOADOUT_WEIGHT_LIMIT}</span></b> · K-50 固定随身（0 负重 · 无限备弹 · 不可卸下）<br><span class="a1m-muted">点击已携带武器切换；点击「卸下」移出配装；库存武器点击加入配装；锁定武器消耗 <b>1 强化点</b> 解锁并加入配装。超过 ${LOADOUT_WEIGHT_LIMIT} 点会被拦截。</span></div><div class="a1m-grid">`;
  for (const id of WEAPON_ORDER) {
    const d = WEAPONS[id], owned = !!combat.owned[id], cur = combat.weaponId === id, fixed = id === FIXED_SIDEARM_ID, carried = owned && isWeaponCarried(id), w = weaponWeight(id);
    const am = combat.ammo[id];
    const addChk = loadoutAddCheck(id);
    const status = fixed ? '固定随身' + (cur ? ' · 当前装备' : '') : (cur ? '当前装备' : (carried ? '已携带' : (owned ? '库存 · 未携带' : '🔒 未解锁')));
    let sub = '';
    if (fixed) sub = `0 负重 · 无限备弹 ∞ · 不可卸下（固定随身手枪）`;
    else if (owned && carried) sub = `${w} 负重 · 备弹 ${am && am.reserve === Infinity ? '∞' : (am ? am.reserve : '-')} · 点击切换 / 点右侧「卸下」移出配装`;
    else if (owned) sub = `${w} 负重 · 已存入军械柜 · 点击加入配装（${wNow} + ${w} = ${wNow + w} / ${LOADOUT_WEIGHT_LIMIT}）`;
    else if (!addChk.ok) sub = `${w} 负重 · 解锁并携带将超重（${addChk.after} / ${LOADOUT_WEIGHT_LIMIT}）· 需先卸下其他武器`;
    else sub = `${w} 负重 · 消耗 1 强化点解锁并加入配装（${addChk.after} / ${LOADOUT_WEIGHT_LIMIT}）`;
    const removeTag = (!fixed && owned && carried) ? `<i class="a1m-mini" data-armory-remove="${id}">卸下</i>` : '';
    html += `<button class="a1m-item${cur ? ' cur' : ''}${owned ? '' : ' locked'}${owned && !carried ? ' stowed' : ''}" data-armory-weapon="${id}"><div class="a1m-item-h"><b>${d.short}</b><span>${status} · ${w} 负重${removeTag}</span></div><div class="a1m-item-s">${d.cn} · ${d.cls}</div><div class="a1m-item-s">${sub}</div></button>`;
  }
  html += '</div>';
  const prevModal = act1Runtime.modal;
  _setAct1Modal('armory', `军械柜 · ${st.corridorId === 'corridor1' ? '1号防雨检查走廊' : '2号防雨补给走廊'}`, `ARMORY // 配装负重 ${wNow} / ${LOADOUT_WEIGHT_LIMIT}`, html, true);
  act1Runtime.modal = Object.assign({}, prevModal || {}, { type: 'armory', stationId: st.id, closable: true });
  const body = $('act1ModalBody');
  body.querySelectorAll('[data-armory-weapon]').forEach(btn => {
    btn.onclick = (ev) => {
      const rm = ev && ev.target && ev.target.closest ? ev.target.closest('[data-armory-remove]') : null;
      if (rm) { ev.preventDefault(); ev.stopPropagation(); armoryRemoveWeapon(rm.dataset.armoryRemove, st); return; }
      armoryWeaponClick(btn.dataset.armoryWeapon, st);
    };
  });
}
function armoryRemoveWeapon(id, st) {
  if (!act1Runtime || !WEAPONS[id]) return;
  const r = removeFromLoadout(id, { source: 'armory' });
  if (r.ok) {
    showToast(`已卸下 ${WEAPONS[id].short} · 当前配装 ${r.total} / ${LOADOUT_WEIGHT_LIMIT}`, 1600);
    audio.mech('ui');
    refreshWeaponBar(); updateWeaponHUD(true); renderArmoryModal(st);
  } else if (r.reason === 'fixed_sidearm') {
    renderArmoryModal(st);
  }
}
function armoryWeaponClick(id, st) {
  if (!act1Runtime || !WEAPONS[id]) return;
  if (id === FIXED_SIDEARM_ID) {
    if (combat.weaponId !== id) switchWeapon(id);
    showToast('K-50 为固定随身手枪 · 不可卸下（0 负重 · 无限备弹）', 1600);
    audio.mech('ui'); publishLoadoutDebug(); refreshWeaponBar(); updateWeaponHUD(true); renderArmoryModal(st);
    return;
  }
  if (combat.owned[id]) {
    if (!isWeaponCarried(id)) {
      const r = tryCarryWeapon(id, { source: 'armory' });
      if (!r.ok) { renderArmoryModal(st); return; }
      showToast(`已加入配装并装备：${WEAPONS[id].short} · ${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}`, 1800);
    } else {
      switchWeapon(id);
      showToast(`已切换携带：${WEAPONS[id].short} · 配装 ${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}`, 1500);
    }
    audio.mech('ui'); publishLoadoutDebug(); refreshWeaponBar(); updateWeaponHUD(true); renderArmoryModal(st);
    return;
  }
  // 锁定武器：先检查负重，超重直接拦截且不扣强化点
  const chk = loadoutAddCheck(id);
  if (!chk.ok) { blockLoadoutOverweight(id, 'armory_unlock', chk); publishLoadoutDebug(); renderArmoryModal(st); return; }
  if (combat.upgradePoints < 1) { showToast('强化点不足（锁定武器解锁需 1 强化点）'); audio.mech('deny'); return; }
  combat.upgradePoints--;
  combat.owned[id] = true; combat.levels[id] = Math.max(1, combat.levels[id] || 1);
  giveAmmoFull(id);
  const addRes = addToLoadout(id, { source: 'armory_unlock' });
  act1Runtime.unlockLog.push({ id, source: 'armory:' + st.id, alreadyUnlocked: false, cost: 1, t: +combat.clock.toFixed(2) });
  act1Runtime.pointLog.push({ delta: -1, reason: 'unlock:' + id, t: +combat.clock.toFixed(2) });
  window.__act1Unlocks = act1Runtime.unlockLog.slice(-12);
  switchWeapon(id);
  showToast(`军械柜解锁：${WEAPONS[id].cn} · 已装备（配装 ${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}）`, 1800);
  audio.mech('unlock');
  publishLoadoutDebug(); refreshWeaponBar(); updateWeaponHUD(true); updateSkillHUD();
  renderArmoryModal(st);
}
function renderBenchModal(st) {
  if (!act1Runtime) return;
  const id = combat.weaponId, d = WEAPONS[id];
  const base = weaponStats(d, combat.levels[id] || 1), mod = moddedStats(id);
  const b = (act1Runtime.benchMods[id] || (act1Runtime.benchMods[id] = { dmg: 0, rof: 0, reload: 0, mag: 0 }));
  const pts = combat.upgradePoints;
  const rows = [
    ['dmg', '伤害', `${base.dmg.toFixed(1)} → ${mod.dmg.toFixed(1)}`, '+12% / 级'],
    ['rof', '射速', `${base.rpm.toFixed(0)} → ${mod.rpm.toFixed(0)} rpm`, '+7% / 级'],
    ['reload', '换弹', `${base.reload.toFixed(2)} → ${mod.reload.toFixed(2)} s`, '-8% / 级'],
    ['mag', '弹匣', `${base.mag} → ${mod.mag}`, '+12% / 级'],
  ];
  let html = `<div class="a1m-note">当前武器：<b>${d.cn}</b> · 强化点：<b>${pts}</b> · 每次改装消耗 <b>1 强化点</b>（每项最高 5 级）</div><div class="a1m-grid">`;
  for (const [k, label, delta, per] of rows) html += `<button class="a1m-item" data-bench-stat="${k}"><div class="a1m-item-h"><b>${label} Lv.${b[k] || 0}/5</b><span>${per}</span></div><div class="a1m-item-s">${delta}</div><div class="a1m-item-s">消耗 1 强化点强化</div></button>`;
  html += '</div>';
  const prevModal = act1Runtime.modal;
  _setAct1Modal('bench', `改装工作台 · ${st.corridorId === 'corridor1' ? '1号走廊' : '2号走廊'}`, 'BENCH // 强化当前武器属性', html, true);
  act1Runtime.modal = Object.assign({}, prevModal || {}, { type: 'bench', stationId: st.id, closable: true });
  const body = $('act1ModalBody');
  body.querySelectorAll('[data-bench-stat]').forEach(btn => { btn.onclick = () => benchUpgrade(btn.dataset.benchStat, st); });
}
function benchUpgrade(stat, st) {
  if (!act1Runtime) return;
  const id = combat.weaponId; const b = act1Runtime.benchMods[id] || (act1Runtime.benchMods[id] = { dmg: 0, rof: 0, reload: 0, mag: 0 });
  if ((b[stat] || 0) >= 5) { showToast('该属性已强化至上限 Lv.5'); audio.mech('deny'); return; }
  if (combat.upgradePoints < 1) { showToast('强化点不足（改装需 1 强化点）'); audio.mech('deny'); return; }
  combat.upgradePoints--; b[stat] = (b[stat] || 0) + 1;
  act1Runtime.benchLog.push({ weaponId: id, stat, lvl: b[stat], cost: 1, t: +combat.clock.toFixed(2) });
  act1Runtime.pointLog.push({ delta: -1, reason: 'bench:' + id + ':' + stat, t: +combat.clock.toFixed(2) });
  showToast(`改装完成：${WEAPONS[id].short} · ${stat} Lv.${b[stat]}`, 1400);
  audio.mech('pickup'); updateWeaponHUD(true); updateSkillHUD(); renderBenchModal(st);
}
function useSupplyStation(st) {
  const beforeHp = player.hp;
  player.hp = player.maxHp;
  const resupply = { before: {}, after: {} };
  for (const id of WEAPON_ORDER) {
    if (!combat.owned[id] || !combat.ammo[id]) continue;
    const a = combat.ammo[id]; resupply.before[id] = a.reserve === Infinity ? 'inf' : a.reserve;
    if (id === 'k50') a.reserve = Infinity; else a.reserve = reserveCap(id);
    resupply.after[id] = a.reserve === Infinity ? 'inf' : a.reserve;
  }
  if (st.corridorId === 'corridor2') world.meta.corridorResupplied = true;
  if (act1Runtime) act1Runtime.resupplyLogs.push({ stationId: st.id, corridorId: st.corridorId, t: +combat.clock.toFixed(2), hpBefore: +beforeHp.toFixed(1), hpAfter: +player.hp.toFixed(1), ...resupply });
  window.__act1SupplyLog = (window.__act1SupplyLog || []).slice(-9); window.__act1SupplyLog.push({ stationId: st.id, hpBefore: +beforeHp.toFixed(1), hpAfter: +player.hp.toFixed(1), t: +combat.clock.toFixed(2), ...resupply });
  if (st.corridorId === 'corridor1') showBanner(`整备完成 · ${st.label}`, `${st.corridorId === 'corridor1' ? '1号防雨检查走廊' : '2号防雨补给走廊'} · 生命已回满 · 有限武器备弹已补满 · 配装 ${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}`, 2.4);
  else showBanner(`整备完成 · ${st.label}`, `${st.corridorId === 'corridor1' ? '1号防雨检查走廊' : '2号防雨补给走廊'} · 生命已回满 · 有限武器备弹已补满 · 配装 ${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}`, 2.4);
  publishLoadoutDebug();
  audio.mech('pickup'); updateWeaponHUD(true);
}
function handleStationInteract(st) {
  if (!st || !act1Runtime) return false;
  if (act1Runtime.stationCooldown > 0) return false;
  act1Runtime.stationCooldown = 0.22;
  act1Runtime.stationLog.push({ id: st.id, type: st.type, t: +combat.clock.toFixed(2) });
  if (st.type === 'supply') { useSupplyStation(st); return true; }
  if (st.type === 'armory') { world.markStationUsed(st.id); renderArmoryModal(st); return true; }
  if (st.type === 'bench') { world.markStationUsed(st.id); renderBenchModal(st); return true; }
  if (st.type === 'terminal') {
    if (act1Runtime.terminalsUsed[st.id]) { showToast('该词条终端本局已抽取'); audio.mech('deny'); return true; }
    act1Runtime.terminalsUsed[st.id] = true; world.markStationUsed(st.id);
    return openRogueChoice('terminal:' + st.id);
  }
  return false;
}
function grantWeaponUnlock(id, source) {
  const d = WEAPONS[id]; if (!d) return { id, already: true, ok: false };
  const already = !!combat.owned[id];
  if (!already) { combat.owned[id] = true; combat.levels[id] = Math.max(1, combat.levels[id] || 1); giveAmmoFull(id); }
  let carried = true, overweight = false;
  if (loadoutEnabled() && id !== FIXED_SIDEARM_ID) {
    if (!isWeaponCarried(id)) {
      const lr = addToLoadout(id, { soft: true, source });
      carried = !!lr.ok; overweight = !lr.ok;
      if (overweight) {
        loadoutState.lastUnlock = { id, name: d.short, at: +combat.clock.toFixed(2), stored: true, weight: currentLoadoutWeight(), limit: LOADOUT_WEIGHT_LIMIT };
        showToast(`配装超重：${d.short} 已解锁并存入军械柜（当前配装 ${currentLoadoutWeight()} / ${LOADOUT_WEIGHT_LIMIT}）· 请到军械柜卸下其他武器后再携带`, 2400);
      }
    }
  }
  const lw = loadoutEnabled() ? { weight: currentLoadoutWeight(), limit: LOADOUT_WEIGHT_LIMIT } : null;
  if (act1Runtime) act1Runtime.unlockLog.push({ id, source, alreadyUnlocked: already, cost: 0, t: +combat.clock.toFixed(2), autoCarried: carried, overweight, loadoutWeight: lw ? lw.weight : null });
  window.__act1Unlocks = act1Runtime ? act1Runtime.unlockLog.slice(-12) : [];
  publishLoadoutDebug(); refreshWeaponBar(); updateWeaponHUD(true);
  return { id, already, ok: true, carried, overweight, loadout: lw, weight: lw ? lw.weight : null, limit: LOADOUT_WEIGHT_LIMIT };
}
function grantTideChestRewards() {
  if (!world || world.mode !== 'act1' || !act1Runtime) return null;
  if (!world.openChest || !world.openChest()) return null;
  const meta = world.meta, rt = act1Runtime;
  meta.chest.opened = true;
  const pref = ['vx47', 'aa12', 'ax338', 'm890'];
  const wid = pref.find(id => !combat.owned[id]) || 'vx47';
  const unlock = grantWeaponUnlock(wid, 'tide03_chest');
  if (unlock.already) { combat.upgradePoints += 1; rt.pointLog.push({ delta: 1, reason: 'chest_dup:' + wid, t: +combat.clock.toFixed(2) }); }
  // 实打实掉落 4 枚余烬火种（间距 >1.8m 避免同点去重）
  const drops = [[9.25, 261.6], [10.6, 260.25], [9.0, 259.05], [7.0, 259.85]];
  const spawned = [];
  for (const [dx, dz] of drops) { const d = enemies.spawnDrop ? enemies.spawnDrop('ember', dx, dz) : null; if (d) spawned.push(d.serial || 0); }
  rt.chestLog = { openedAt: +combat.clock.toFixed(2), x: meta.chest.x, z: meta.chest.z, weaponGranted: unlock.id, weaponAlreadyOwned: unlock.already, autoCarried: unlock.carried !== false, overweight: !!unlock.overweight, loadoutWeight: currentLoadoutWeight(), loadoutLimit: LOADOUT_WEIGHT_LIMIT, rogueChoice: true, emberDrops: 4, emberSerials: spawned };
  rt.tempBuff = null;
  window.__act1Chest = { opened: true, openedAt: rt.chestLog.openedAt, chestX: meta.chest.x, chestZ: meta.chest.z, weaponGranted: unlock.id, weaponName: WEAPONS[unlock.id].cn, weaponNew: !unlock.already, autoCarried: unlock.carried !== false, overweight: !!unlock.overweight, loadoutWeight: currentLoadoutWeight(), loadoutLimit: LOADOUT_WEIGHT_LIMIT, rogueChoice: true, emberDrops: 4, emberSerials: spawned, tempBuff: null };
  showBanner('潮汐宝藏箱已开启', `获得 ${WEAPONS[unlock.id].cn}${unlock.already ? '（已拥有 → 强化点 +1）' : (unlock.carried === false ? '（配装超重，已存入军械柜）' : '（已解锁并加入配装）')} · 4 枚余烬火种 · 肉鸽词条三选一`, 3.0);
  audio.mech('unlock');
  openRogueChoice('tide_chest');
  return rt.chestLog;
}
function claimSniperAmmo(source) {
  if (!world || world.mode !== 'act1' || !act1Runtime) return false;
  const sa = world.meta.sniperAmmo; if (!sa || sa.claimed) return false;
  sa.claimed = true;
  const u = grantWeaponUnlock('ax338', 'sniper_ammo_point');
  giveAmmoFull('ax338');
  act1Runtime.sniperAmmoLog = { claimedAt: +combat.clock.toFixed(2), x: sa.x, z: sa.z, weapon: 'ax338', alreadyOwned: u.already, source: source || 'proximity', ammoFull: true, autoCarried: u.carried !== false, overweight: !!u.overweight, loadoutWeight: currentLoadoutWeight(), loadoutLimit: LOADOUT_WEIGHT_LIMIT };
  window.__act1SniperAmmo = { claimed: true, ...act1Runtime.sniperAmmoLog };
  showBanner('狙击弹药补给点', `AX-338 栓动狙击枪${u.already ? '备弹已补满' : (u.carried === false ? '已解锁并存入军械柜（配装已满，请到军械柜调整）' : '已解锁并加入配装 · 备弹补满')} · 废弃港务办公区对岸对狙`, 2.8);
  audio.mech('pickup'); refreshWeaponBar(); updateWeaponHUD(true);
  return true;
}
// BUILD 68.6：runGraph 双门节点选择（检查站北门左→mod1 常规，右→mod2 浓雾异常并跳过 mod1）
function chooseRunGraphDoor(side, via = 'gate') {
  if (!world || world.mode !== 'act1' || !act1Runtime) return false;
  const rg = ensureRunGraph(act1Runtime);
  if (!rg || rg.selectedDoor) return false;
  const res = rg.chooseDoor(side, { x: +player.x.toFixed(2), z: +player.z.toFixed(2), via });
  if (!res || !res.ok) return false;
  const node = rg.graph.nodes.find(n => n.id === res.nodeId) || { title: res.nodeId };
  act1Runtime.runGraphDoorLog = act1Runtime.runGraphDoorLog || [];
  act1Runtime.runGraphDoorLog.push({ side, nodeId: res.nodeId, title: node.title, at: +combat.clock.toFixed(2), x: +player.x.toFixed(2), z: +player.z.toFixed(2), via });
  if (side === 'left') {
    showBanner('节点选择 · <em>左门 常规节点</em>', `${node.title} · 常规战斗推进 / 清场后继续深入下一节点`, 2.4);
    addKillFeed('runGraph：<b>左门 → 常规节点</b>（无异常词条）', '');
    audio.mech('ui');
  } else {
    try { if (world.lockGate) world.lockGate('gate_rg_node_L'); } catch (e) { }
    const ent = rg.enterNode('mod2', { via: 'door_right_skip_mod1' });
    const applied = (ent && ent.applied) || [];
    startRunGraphPortal({ nodeId: 'mod2', encounterId: 'enc_mod2', title: '浓雾异常', x: 0, y: 0.05, z: 147.2, yaw: Math.PI, skipEncounters: ['enc_mod1'], blackoutSec: 0.55, applied });
    showBanner('节点选择 · <em>右门 高危节点</em>', `${node.title} · 跳过前置空节点 · 异常词条【浓雾异常】已注入（清场后消散）`, 2.8);
    addKillFeed('runGraph：<b>右门 → 高危节点 · 浓雾异常 apply</b>', '');
    audio.mech('wave');
  }
  window.__runGraphDebug = rg.snapshot();
  return true;
}
// BUILD 68.5：双门选择严格贴合各自门前区域（中线 ±0.95m 为缓冲带，绝不跨区误锁右门）
// BUILD 68.7.5：玩家面向 +Z 时屏幕左＝世界 +X（蚀锈号·搁浅游轮），屏幕右＝世界 -X（废弃港务办公区）
function act1DoorSideAt(x, z, forInteract = false) {
  const z0 = forInteract ? 315.6 : 317.3, z1 = forInteract ? 321.9 : 321.2;
  if (z < z0 || z > z1) return null;
  const edge = forInteract ? 0.96 : 1.16, outer = forInteract ? 4.56 : 4.44;
  if (x >= edge && x <= outer) return 'left';
  if (x >= -outer && x <= -edge) return 'right';
  return null;
}
function chooseAct1Branch(side, via = 'zone') {
  if (!world || world.mode !== 'act1' || !act1Runtime) return false;
  const meta = world.meta;
  if (meta.branchChoice) return false;
  const chosen = world.selectBranch(side);
  if (!chosen) return false;
  act1Runtime.branchSelectLog = { side, via, x: +player.x.toFixed(2), z: +player.z.toFixed(2), at: +combat.clock.toFixed(2) };
  window.__act1BranchSelect = { ...act1Runtime.branchSelectLog, branchChoice: meta.branchChoice };
  showBanner(side === 'left' ? '已选择 · <em>左门 蚀锈号 · 搁浅游轮</em>' : '已选择 · <em>右门 废弃港务办公区</em>', side === 'left' ? '100m 废弃港务码头 + 搁浅游轮 · 甲板/上层建筑隔距对射 · 中下层舷窗埋伏' : '100m 临海废弃港务办公区长廊 · 无护栏破窗坠海回走廊 · 跨海峡对岸高台需步枪/狙击', 2.6);
  addKillFeed(side === 'left' ? '双门锁定：<b>左门 蚀锈号 · 搁浅游轮 active</b> / 右门 废弃港务办公区 locked' : '双门锁定：<b>右门 废弃港务办公区 active</b> / 左门 蚀锈号 · 搁浅游轮 locked', '');
  audio.mech('ui');
  return true;
}
function triggerAct1Interact() {
  if (gameState !== 'playing' || !world || world.mode !== 'act1' || !act1Runtime) return false;
  const st = world.getNearbyStation ? world.getNearbyStation(player.x, player.z) : null;
  if (st) { if (act1Runtime.stationCooldown > 0) return false; handleStationInteract(st); return true; }
  const meta = world.meta;
  if (!meta.branchChoice) { const bs = act1DoorSideAt(player.x, player.z, true); if (bs) return chooseAct1Branch(bs, 'interact'); }
  if (meta.chest && !meta.chest.opened && Math.hypot(player.x - meta.chest.x, player.z - meta.chest.z) < (meta.chest.r || 1.9) + 0.5) { grantTideChestRewards(); return true; }
  const sa = meta.sniperAmmo;
  if (sa && !sa.claimed && Math.hypot(player.x - sa.x, player.z - sa.z) < (sa.r || 2.1) + 0.5) { claimSniperAmmo('interact'); return true; }
  return false;
}
function updateAct1Prompt() {
  const el = $('act1Prompt'), txt = $('act1PromptText');
  if (!el || !txt) return;
  if (!(world && world.mode === 'act1' && gameState === 'playing' && act1Runtime)) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); return; }
  let label = '';
  const st = world.getNearbyStation ? world.getNearbyStation(player.x, player.z) : null;
  if (st) {
    const used = st.type === 'terminal' && act1Runtime.terminalsUsed[st.id];
    label = `${st.corridorId === 'corridor1' ? '1号走廊' : '2号走廊'} · ${st.label}${used ? '（已抽取）' : ''}`;
  } else {
    const meta = world.meta;
    if (!meta.branchChoice && player.z > 315.4 && player.z < 321.8) {
      const bs = act1DoorSideAt(player.x, player.z, true);
      if (bs) label = bs === 'left' ? '左门 · 蚀锈号 · 搁浅游轮（按 T / 交互键确认）' : '右门 · 废弃港务办公区（按 T / 交互键确认）';
      else if (Math.abs(player.x) < 0.98) label = '双门通道 · 向左站蚀锈号 · 搁浅游轮 / 向右站废弃港务办公区（按 T / 交互键确认）';
    }
    if (!label) { if (meta.chest && !meta.chest.opened && Math.hypot(player.x - meta.chest.x, player.z - meta.chest.z) < (meta.chest.r || 1.9) + 0.45) label = 'TIDE·03 潮汐宝藏箱 · 开启';
    else { const sa = meta.sniperAmmo; if (sa && !sa.claimed && Math.hypot(player.x - sa.x, player.z - sa.z) < (sa.r || 2.1) + 0.45) label = '狙击弹药补给点 · 领取 AX-338'; } }
  }
  if (label) { txt.textContent = label; el.classList.remove('hidden'); } else if (!el.classList.contains('hidden')) el.classList.add('hidden');
}

function updateAct1(dt) {
  if (!world || world.mode !== 'act1') return;
  if (!act1Runtime || act1Runtime.world !== world) { act1Runtime = makeAct1Runtime(world); window.__act1Runtime = act1Runtime; }
  if (!Array.isArray(act1Runtime.waveActivations)) act1Runtime.waveActivations = [];
  const rt = act1Runtime, meta = world.meta;
  const rg = ensureRunGraph(rt);
  if (rg) rg.tick(dt);
  if (rt.stationCooldown > 0) rt.stationCooldown -= dt;
  const gapSecs = meta.waveGapSeconds || 1.7;
  // 1) runGraph 双门节点选择（BUILD 68.6）：检查站清场后穿过北门左/右门洞即锁节点；画面左（世界+X）→mod1 常规，画面右（世界-X）→mod2 浓雾异常并传送到 mod2 入口
  if (rg && !rg.selectedDoor && !rgPortal.active && meta.clearedEncounters['enc_checkpoint'] && player.z > 64.02 && player.z < 70.0 && player.x > -4.4 && player.x < 4.4) {
    const rgSide = player.x > 0.25 ? 'left' : (player.x < -0.25 ? 'right' : null);
    if (rgSide) chooseRunGraphDoor(rgSide, 'gate');
  }
  // 1.5) 分支双门选择（BUILD 68.5）：仅当玩家站进对应门前区域（画面左/世界+X x[1.16,4.44]＝游轮；画面右/世界-X x[-4.44,-1.16]＝办公区，z317.3..321.2）才自动锁定；中线缓冲带不选门，可按 E 确认
  if (!meta.branchChoice && player.z > 315.4 && player.z < 321.8) {
    const side = act1DoorSideAt(player.x, player.z, false);
    if (side) chooseAct1Branch(side, 'zone');
  }
  // 2) 潮汐宝藏箱：靠近或按 T 开启（发未解锁武器 + 肉鸽三选一 + 4 火种；不打开则 TIDE 东门/北闸不解除）
  if (!meta.chest.opened && Math.hypot(player.x - meta.chest.x, player.z - meta.chest.z) < (meta.chest.r || 1.9)) {
    grantTideChestRewards();
    if (gameState === 'act1ui') return;
  }
  // 2.5) 废弃港务办公区狙击弹药补给点（一次性）
  const sa = meta.sniperAmmo;
  if (sa && !sa.claimed && Math.hypot(player.x - sa.x, player.z - sa.z) < (sa.r || 2.1)) claimSniperAmmo('proximity');
  // 3) 遭遇多波状态机：idle → active → gap → … → cleared（清场 +15HP / 开闸 / 强化点 / 解锁 / 肉鸽抽卡）
  const _willDraw = id => ['enc_mod1', 'enc_mod2', 'enc_tide03', 'enc_branch_left', 'enc_branch_right'].includes(id);
  const finishClear = (enc) => {
    // BUILD 68.5：清完大遭遇，重置连杀音效计数/音高与连杀徽章
    combat.roundKills = 0; hideKillEmblem();
    if (enc.state === 'cleared') return;
    // BUILD 68.7.5：清场/五杀音补回兜底 —— 若最后一杀未经 killEntity 置位（或异常中断），清场时补播一次；已播过则不重复
    {
      const finalKey = 'enc:' + enc.id + ':' + enc.waveIndex;
      if (enc.waveIndex === enc.waveCount - 1 && combat.act1WaveClearCue !== finalKey) {
        combat.act1WaveClearCue = finalKey;
        try { audio.killConfirm(5, false, true); } catch (e) { }
        if (audio.__sampleStats) {
          audio.__sampleStats.clearCueFallback = (audio.__sampleStats.clearCueFallback || 0) + 1;
          audio.__sampleStats.lastClearCue = { key: finalKey + ':fallback', name: audio.__sampleStats.lastKillName, tier: audio.__sampleStats.lastKill, at: +combat.clock.toFixed(2) };
        }
      }
    }
    enc.state = 'cleared'; enc.cleared = true; enc.clearedAt = +combat.clock.toFixed(2);
    if (meta.clearedEncounters[enc.id]) return;
    meta.clearedEncounters[enc.id] = true;
    if (rt.runGraph) {
      if (enc.id === 'enc_mod1') rt.runGraph.completeNode('mod1', { reason: 'clear', encounterId: enc.id });
      else if (enc.id === 'enc_mod2') rt.runGraph.completeNode('mod2', { reason: 'clear', encounterId: enc.id });
    }
    const openedGates = [];
    for (const gid of (enc.gateIds || [enc.gateId])) if (gid && world.openGate(gid)) openedGates.push(gid);
    const beforeHp = player.hp;
    player.hp = Math.min(100, player.maxHp, player.hp + 15);
    // 强化点收入（供军械柜/改装台消耗）
    const gainPts = enc.id === 'enc_boss' ? 2 : (enc.id === 'enc_gatekeeper' ? 2 : 1);
    combat.upgradePoints += gainPts;
    rt.pointLog.push({ delta: gainPts, reason: 'clear:' + enc.id, t: +combat.clock.toFixed(2) });
    // 精英 / Boss 武器掉落解锁
    const extras = [];
    if (enc.id === 'enc_gatekeeper') {
      const u = grantWeaponUnlock('aa12', 'elite_gatekeeper'); extras.push(u.already ? 'AA-12 已拥有 → 强化点 +1' : (u.carried === false ? '解锁 AA-12 并存入军械柜（配装超重）' : '解锁 AA-12 全自动霰弹枪并加入配装'));
      if (u.already) { combat.upgradePoints += 1; rt.pointLog.push({ delta: 1, reason: 'dup:aa12', t: +combat.clock.toFixed(2) }); }
    } else if (enc.id === 'enc_boss') {
      const u = grantWeaponUnlock('m890', 'boss_vigna'); extras.push(u.already ? 'M890 已拥有 → 强化点 +1' : (u.carried === false ? '解锁 M890 并存入军械柜（配装超重）' : '解锁 M890 泵动霰弹枪并加入配装'));
      if (u.already) { combat.upgradePoints += 1; rt.pointLog.push({ delta: 1, reason: 'dup:m890', t: +combat.clock.toFixed(2) }); }
    }
    const draw = _willDraw(enc.id);
    rt.clearLedger.push({ encounterId: enc.id, gateId: enc.gateId, gatesOpened: openedGates, hpBefore: +beforeHp.toFixed(1), hpAfter: +player.hp.toFixed(1), heal: +(player.hp - beforeHp).toFixed(1), waves: enc.waveCount, enemies: enc.enemyTotal, upgradePointsGain: gainPts, extras, rogueDraw: draw, t: +combat.clock.toFixed(2) });
    showBanner(`清场 · ${enc.title}`, `第 ${enc.waveCount} 波已清 · 闸门已开启 · 生命 +15 · 强化点 +${gainPts}${extras.length ? ' · ' + extras.join(' · ') : ''}${draw ? ' · 肉鸽三选一' : ''}`, 2.7);
    audio.mech('level'); updateSkillHUD(); refreshWeaponBar(); updateWeaponHUD(true);
    if (draw) openRogueChoice('clear:' + enc.id);
  };
  const spawnNextWave = (enc) => {
    const idx = enc.waveIndex + 1;
    const wave = enc.waves[idx]; if (!wave) return;
    enc.waveIndex = idx; enc.waveList = [];
    const entries = wave.entries || []; const pts = enc.spawnPoints && enc.spawnPoints.length ? enc.spawnPoints : [];
    const chosen = [];
    for (let i = 0; i < entries.length; i++) {
      const rawEntry = entries[i]; const entry = typeof rawEntry === 'string' ? { type: rawEntry } : rawEntry;
      let sx, sz;
      if (entry.at && Number.isFinite(entry.at.x) && Number.isFinite(entry.at.z)) { sx = entry.at.x; sz = entry.at.z; }
      else {
        // BUILD 68.7.5：刷怪分散选择 —— 确定性采样一批候选，优先远离玩家且与同波已选点位拉开间距（不扎堆门口/同一侧）
        let p = null;
        const nPts = pts.length;
        if (nPts > 0) {
          const stride = (nPts % 23 === 0) ? 29 : 23;
          const start = ((rt.spawnCursor * 7 + i * 11 + idx * 13) % nPts + nPts) % nPts;
          const seenIdx = new Set();
          let best = null, bestScore = -Infinity;
          const sampleCount = Math.min(nPts, 56);
          for (let t = 0; t < sampleCount; t++) {
            const ci = (start + t * stride) % nPts;
            if (seenIdx.has(ci)) continue; seenIdx.add(ci);
            const cand = pts[ci]; if (!cand) continue;
            if (world.isSafeZone(cand.x, cand.z)) continue;
            const dp = Math.hypot(cand.x - player.x, cand.z - player.z);
            if (dp < 3.2) continue;
            let minPair = Infinity;
            for (const ch of chosen) { const dd = Math.hypot(cand.x - ch.x, cand.z - ch.z); if (dd < minPair) minPair = dd; }
            if (!Number.isFinite(minPair)) minPair = 12;
            // 主权重：同波间距（最多 9m 饱和）× 3 + 玩家距离（最多 22m 饱和）× 0.45 + 轻微确定性扰动
            const jitter = ((ci * 37 + i * 13 + idx * 5) % 11) * 0.035;
            const score = Math.min(minPair, 9) * 3.0 + Math.min(dp, 22) * 0.45 + jitter + (minPair >= 3.6 ? 2.0 : (minPair < 2.4 ? -3.0 : 0));
            if (score > bestScore) { bestScore = score; best = cand; }
          }
          if (best) p = best;
          rt.spawnCursor += 3 + (i % 3);
        }
        if (!p) p = pts[(rt.spawnCursor++ * 3 + i * 2 + idx * 5) % Math.max(1, nPts)] || { x: (enc.trigger.x0 + enc.trigger.x1) / 2, z: enc.trigger.z1 + 5 };
        sx = p.x; sz = p.z;
      }
      chosen.push({ x: sx, z: sz });
      // BUILD 68.5：刷怪落点必须落在 encounter.walkableBounds 合法范围；固定出生点越界/压墙时拉回最近合法可走点
      if (world.isEncounterPointLegal && !world.isEncounterPointLegal(enc, sx, sz, 0.25)) {
        const legal = world.nearestEncounterLegalPoint(enc, sx, sz);
        if (legal) {
          rt.spawnRelocations = (rt.spawnRelocations || 0) + 1;
          rt.guardLog = rt.guardLog || []; rt.guardLog.push({ phase: 'spawn', encounterId: enc.id, type: entry.type, from: [+sx.toFixed(2), +sz.toFixed(2)], to: [legal.x, legal.z] });
          sx = legal.x; sz = legal.z;
        }
      }
      const fixedY = (entry.at && Number.isFinite(entry.at.y)) ? entry.at.y : 0;
      const sniperPost = enc.id === 'enc_branch_right' && fixedY > 1.0;
      const portholePost = !!(entry.porthole || entry.deck);
      const hx = Number.isFinite(entry.holdX) ? entry.holdX : 0.8;
      const hz = Number.isFinite(entry.holdZ) ? entry.holdZ : 1.3;
      const holdRect = portholePost ? { x0: sx - hx, x1: sx + hx, z0: sz - hz, z1: sz + hz } : (sniperPost ? { x0: -60.8, x1: -53.2, z0: 329.5, z1: 410.5 } : null);
      const e = enemies.spawn(entry.type, sx, sz, 1, { baseY: fixedY, sniper: sniperPost, holdRect });
      if (!e) continue;
      e.act1EncounterId = enc.id; e.act1Wave = idx;
      enc.enemyList.push(e); enc.waveList.push(e);
    }
    enc.spawned += entries.length; enc.remainingToSpawn = 0; enc.state = 'active';
    // BUILD 68.7.5：记录本波实际落点分布 / 对象池饱和跳过数，供精简自检
    {
      const posList = enc.waveList.map(e => ({ x: +e.x.toFixed(2), z: +e.z.toFixed(2), type: e.type }));
      let minPair = Infinity;
      for (let a = 0; a < posList.length; a++) for (let b = a + 1; b < posList.length; b++) { const d = Math.hypot(posList[a].x - posList[b].x, posList[a].z - posList[b].z); if (d < minPair) minPair = d; }
      const skipped = Math.max(0, entries.length - enc.waveList.length);
      if (skipped) rt.poolSkips = (rt.poolSkips || 0) + skipped;
      rt.lastWaveSpawns = { encounterId: enc.id, wave: idx + 1, requested: entries.length, spawned: enc.waveList.length, skipped, positions: posList, minPairDist: Number.isFinite(minPair) ? +minPair.toFixed(2) : null, at: +combat.clock.toFixed(2) };
      enc.lastWaveSpawns = rt.lastWaveSpawns; window.__act1LastWaveSpawns = rt.lastWaveSpawns;
    }
    rt.waveActivations.push({ encounterId: enc.id, wave: idx + 1, totalWaves: enc.waveCount, count: entries.length, types: entries.map(en => (typeof en === 'string' ? en : en.type)), t: +combat.clock.toFixed(2) });
    showToast(`遭遇 · ${enc.title} · 第 ${idx + 1}/${enc.waveCount} 波（${entries.length} 只）`);
    audio.mech('wave');
  };
  for (const enc of meta.encounters) {
    if (gameState === 'act1ui') break;
    if (enc.branchSide && meta.branchChoice !== enc.branchSide) continue;
    if (enc.id === 'enc_mod1' && rg && rg.skippedNodes.includes('enc_mod1')) continue;
    if (enc.id === 'enc_gatekeeper' && !(meta.branchChoice && meta.clearedEncounters['enc_branch_' + meta.branchChoice])) continue;
    if (enc.id === 'enc_boss' && !meta.clearedEncounters['enc_gatekeeper']) continue;
    if (enc.state === 'idle' && !meta.clearedEncounters[enc.id] && pointInRect(player.x, player.z, enc.trigger, 0)) {
      // BUILD 68.6：进入 mod1 / mod2 节点时激活 runGraph 节点（mod2 注入浓雾异常 apply；清场 finishClear -> completeNode dispose）
      if (rg) { if (enc.id === 'enc_mod1') rg.enterNode('mod1', { via: 'encounter_trigger' }); else if (enc.id === 'enc_mod2') rg.enterNode('mod2', { via: 'encounter_trigger' }); }
      // BUILD 68.5：进入新关卡/大遭遇立即重置连杀音效计数与音高
      combat.roundKills = 0; combat.act1WaveClearCue = 0; hideKillEmblem();
      enc.state = 'spawning'; enc.enemyList = []; enc.waveList = []; enc.waveIndex = -1; enc.spawned = 0; enc.remainingToSpawn = 0; enc.cleared = false;
      enc.activatedAt = +combat.clock.toFixed(2);
      rt.encounterActivations.push({ id: enc.id, t: +combat.clock.toFixed(2), count: enc.enemyTotal, waves: enc.waveCount, perWave: enc.waves.map(w => w.entries.length), style: enc.style || '', enemyIds: [] });
      spawnNextWave(enc);
      rt.encounterActivations[rt.encounterActivations.length - 1].enemyIds = enc.enemyList.map(e => e.serial || 0);
    }
    if (enc.state === 'active') {
      const alive = (enc.waveList || []).filter(e => e.alive && enemies.enemies.indexOf(e) >= 0).length;
      enc.aliveCount = alive;
      if (enc.remainingToSpawn === 0 && alive === 0) {
        if (enc.waveIndex < enc.waveCount - 1) {
          // BUILD 68.5：每次清完一波/大遭遇立即重置连杀计数，避免击杀音效越叠越高
          combat.roundKills = 0; hideKillEmblem();
          enc.state = 'gap'; enc.waveGap = gapSecs;
          showToast(`第 ${enc.waveIndex + 1}/${enc.waveCount} 波已清 · 喘息 ${gapSecs.toFixed(1)}s`);
        } else if (enc.requiresChest && !meta.chest.opened) {
          enc.state = 'await_chest'; enc.pendingChest = true; enc.aliveCount = 0;
          showBanner('守仓小队已肃清', '开启东侧暖光下的「潮汐宝藏箱」以解除东门 / 北闸', 3.0);
        } else finishClear(enc);
      }
    } else if (enc.state === 'gap') {
      enc.waveGap = Math.max(0, (enc.waveGap || 0) - dt);
      if (enc.waveGap <= 0) spawnNextWave(enc);
    } else if (enc.state === 'await_chest') {
      if (meta.chest.opened) finishClear(enc);
    }
  }
  // 3.5) BUILD 68.5：运行时越界保险 —— 每秒检查存活敌人是否越出当前遭遇区合法范围，越界立即拉回最近合法可走点
  rt.oobGuardT = (rt.oobGuardT == null ? 0 : rt.oobGuardT) - dt;
  if (rt.oobGuardT <= 0) {
    rt.oobGuardT = 1.0;
    rt.guardChecks = (rt.guardChecks || 0) + 1;
    let checkedAlive = 0, pulledNow = 0;
    for (const enc of meta.encounters) {
      if (enc.state !== 'active' && enc.state !== 'gap') continue;
      const list = enc.waveList || [];
      for (const e of list) {
        if (!e || !e.alive || !Array.isArray(enemies.enemies) || enemies.enemies.indexOf(e) < 0) continue;
        checkedAlive++;
        if (!world.isEncounterPointLegal || world.isEncounterPointLegal(enc, e.x, e.z, 0.3)) continue;
        const legal = world.nearestEncounterLegalPoint(enc, e.x, e.z, e.baseY || 0);
        if (!legal) continue;
        const fromX = e.x, fromZ = e.z;
        e.x = legal.x; e.z = legal.z;
        if (Number.isFinite(legal.y) && Math.abs(legal.y - (e.baseY || 0)) > 0.1 && e.type !== 'sentinel' && e.type !== 'panzer') { e.baseY = legal.y; }
        if (e.root) { e.root.position.x = legal.x; e.root.position.z = legal.z; e.root.position.y = (e.baseY || 0) + (e.spec.floatY || 0); }
        if (e.ao) e.ao.position.set(legal.x, (e.baseY || 0) + 0.079, legal.z);
        if (e.state === 'charge' || e.state === 'charge_windup') { e.state = 'advance'; e.stateT = 0; }
        if (typeof e.chargeCd === 'number') e.chargeCd = Math.max(e.chargeCd, 0.6);
        pulledNow++;
        const rec = { t: +combat.clock.toFixed(2), encounterId: enc.id, wave: enc.waveIndex + 1, serial: e.serial || 0, type: e.type, from: [+fromX.toFixed(2), +fromZ.toFixed(2)], to: [legal.x, legal.z], dist: +Math.hypot(legal.x - fromX, legal.z - fromZ).toFixed(2) };
        rt.outOfBoundsLog.push(rec); if (rt.outOfBoundsLog.length > 40) rt.outOfBoundsLog.shift();
      }
    }
    if (pulledNow) rt.outOfBoundsPulls = (rt.outOfBoundsPulls || 0) + pulledNow;
    rt.lastGuard = { t: +combat.clock.toFixed(2), checkedAlive, pulled: pulledNow, checks: rt.guardChecks };
    window.__act1OutOfBoundsGuard = { intervalSec: 1.0, checks: rt.guardChecks, pulls: rt.outOfBoundsPulls || 0, last: rt.lastGuard, log: rt.outOfBoundsLog.slice(-8) };
  }
  // 4) BUILD 68.5：双防雨走廊不再自动回血/补弹；改为 4 大整备站交互（补给/军械柜/改装台/词条终端）
  const inCorridor = world.isSafeZone(player.x, player.z);
  // 5) 码头终点：Boss 维格纳清场 + 北部外闸门开启后进入终点环
  if (meta.clearedEncounters['enc_boss'] && world.isGateOpen('gate_north')) {
    if (pointInRect(player.x, player.z, meta.finish, 0) && !rt.finished) {
      rt.finished = true; rt.finishedAt = +combat.clock.toFixed(2); window.__act1Finished = true;
      showBanner('第一幕主链完成 · <em>遗忘之港</em>', '北部外闸门码头 · BUILD 68.7.5', 3.4);
      audio.mech('level'); addKillFeed('第一幕主链已打通 · <b>北部外闸门码头</b>', '');
    }
  }
  const activeBoss = enemies.enemies.find(e => e.alive && e.type === 'vigna') || enemies.enemies.find(e => e.alive && e.spec && e.spec.boss && e.act1EncounterId) || null;
  if (rg) {
    rt._rgDbgT = (rt._rgDbgT == null ? 0 : rt._rgDbgT) - dt;
    if (rt._rgDbgT <= 0 || !window.__runGraphDebug) { rt._rgDbgT = 0.15; window.__runGraphDebug = rg.snapshot(); }
  }
  syncArmoryLockUI(armoryGateInfo());
  window.__act1Progress = {
    cleared: act1ClearedCount(meta), total: 7, branchChoice: meta.branchChoice, corridorResupplied: !!meta.corridorResupplied,
    runGraph: meta.runGraph ? { door: meta.runGraph.selectedDoor, selectedNode: meta.runGraph.selectedNode, currentNode: meta.runGraph.currentNode, skipped: (meta.runGraph.skippedNodes || []).slice(), activeModifiers: (meta.runGraph.activeModifiers || []).slice(), fogActive: !!meta.runGraph.fogActive, fogApplyCount: meta.runGraph.fogApplyCount || 0, fogTickCalls: meta.runGraph.fogTickCalls || 0, fogDisposeCount: meta.runGraph.fogDisposeCount || 0 } : null,
    finished: rt.finished, activeEncounter: (meta.encounters.find(e => e.state === 'active' || e.state === 'gap' || e.state === 'await_chest') || {}).id || null,
    aliveEnemies: enemies.getAlive(), inSafeZone: inCorridor, chestOpened: !!meta.chest.opened,
    activeWave: (meta.encounters.find(e => e.state === 'active') || {}).waveIndex != null ? (meta.encounters.find(e => e.state === 'active').waveIndex + 1) : 0,
    activeBoss: activeBoss ? activeBoss.cn || (activeBoss.spec && activeBoss.spec.cn) : null,
    tempBuff: null,
    rogueStacks: { ...rt.rogueStacks }, roguePicks: rt.rogueDraftHistory.length, upgradePoints: combat.upgradePoints,
    weaponId: combat.weaponId, ownedWeapons: WEAPON_ORDER.filter(k => combat.owned[k]),
    loadoutWeight: currentLoadoutWeight(), loadoutLimit: LOADOUT_WEIGHT_LIMIT, carriedWeapons: [...ensureLoadout()],
    lastWaveSpawns: rt.lastWaveSpawns || null, poolSkips: rt.poolSkips || 0, lastClearCue: audio.__sampleStats ? (audio.__sampleStats.lastClearCue || null) : null,
    benchMods: JSON.parse(JSON.stringify(rt.benchMods)), rogueOpen: !!(rt.modal && rt.modal.type === 'rogue'),
    chestLoot: rt.chestLog, sniperAmmo: rt.sniperAmmoLog,
    outOfBoundsPulls: rt.outOfBoundsPulls || 0, guardChecks: rt.guardChecks || 0, lastGuard: rt.lastGuard || null, spawnRelocations: rt.spawnRelocations || 0,
  };
}

let vmWallCur = 0, vmWallTarget = 0;
function updatePlaying(dt) {
  const _act1 = !!(world && world.mode === 'act1');
  updateRainShelter(dt);
  combat.clock += dt;
  checkArmoryKey();
  // 视角（罗盘等），物理与射击在下面
  updatePlayerPhysics(dt);
  // 相机先于开火更新：保证 hitscan 的 origin / 朝向与当前帧画面一致
  updateCamera(dt);
  updateDoF(dt);
  handleCombatInputs(dt);
  if (_act1) updateAct1(dt);
  const moveAmt = clamp(player.speedNow / 6.9, 0, 1);
  const reloadingAmt = combat.reload ? clamp(combat.reload.t / combat.reload.dur, 0, 1) : 0;
  weapons.setReloading(reloadingAmt);
  weapons.update(dt, {
    adsBlend: combat.adsHeld, moveAmt, grounded: player.onGround,
    lookDX: lookDelta.x, lookDY: lookDelta.y,
    reloading: reloadingAmt,
    sprinting: combat.sprinting, alive: player.hp > 0,
  });
  if (weapons) weapons.scopeClassic = settings.scopeMode !== 'pip';
  // BUILD 66 1.1：轻量贴墙收枪避让 —— 水平前方射线检测枪管长度内的墙体，越近越把枪身向上/向后收回，避免贴墙时整支枪插进墙里
  {
    let wallD = 4.0;
    try {
      const ox = camera.position.x, oy = camera.position.y, oz = camera.position.z;
      const fdx = -Math.sin(player.yaw), fdz = -Math.cos(player.yaw);
      const cols = (world && world.colliders) || [];
      wallD = Math.min(wallD, raycastWorld(cols, ox, oy - 0.16, oz, fdx, 0, fdz, 4.0));
      wallD = Math.min(wallD, raycastWorld(cols, ox, Math.max(0.35, oy - 0.52), oz, fdx, 0, fdz, 4.0));
    } catch (e) { }
    let wallTarget = 0;
    const WALL_FAR = 1.18, WALL_NEAR = 0.20;
    if (wallD < WALL_FAR) { let k = Math.max(0, Math.min(1, (WALL_FAR - wallD) / (WALL_FAR - WALL_NEAR))); wallTarget = k * k * (3 - 2 * k); }
    vmWallTarget = wallTarget;
    vmWallCur += (vmWallTarget - vmWallCur) * (1 - Math.exp(-dt * 18));
    if (vmWallCur < 0.002 && wallTarget === 0) vmWallCur = 0;
    window.__wallDebug = { wallDist: +wallD.toFixed(2), target: +wallTarget.toFixed(2), amount: +vmWallCur.toFixed(2), active: vmWallCur > 0.03 };
  }
  if (playerModel && playerModel.loaded) playerModel.update(dt, player, weapons, true, player.hp > 0, { firstPerson: true, lookDX: lookDelta.x, lookDY: lookDelta.y, reloadState: combat.reload, wallAvoid: vmWallCur });
  if (weapons && playerModel) window.__equipDebug = { weapon: weapons.activeId, t: +(weapons.equipT || 0).toFixed(3), eq: +(playerModel._equipEq || 0).toFixed(3), action: +(playerModel._equipAction || 0).toFixed(3), crisp: true, dur: 0.30 };
  { const mm = playerModel && playerModel._lastMech; window.__reloadDebug = { weapon: weapons.activeId, active: !!(combat.reload), kind: combat.reload ? combat.reload.kind : null, empty: combat.reload ? !!combat.reload.empty : false, phase: playerModel ? +(playerModel._lastReload || 0).toFixed(3) : 0, boltAnim: !!(playerModel && playerModel.boltActive), mech: mm ? { magDrop: +mm.magDrop.toFixed(3), magVis: !!mm.magVis, emptyBoltLift: +mm.emptyBoltLift.toFixed(3), emptyBoltPull: +mm.emptyBoltPull.toFixed(3), rack: +mm.rack.toFixed(3), pump: +mm.pump.toFixed(3), handOut: +(mm.handOut || 0).toFixed(3) } : null, order: 'magFirst_thenBolt' }; }
  lookDelta.x = 0; lookDelta.y = 0;

  // 敌人（时缓影响世界）
  const slow = combat.focusT > 0 ? SKILL_DEFS.focus.slow[combat.skills.focus.lvl - 1] : 1;
  enemies.update(dt * slow, {
    px: player.x, py: player.y, pz: player.z, wave: _act1 ? 1 : combat.wave,
    camQuat: camera.quaternion, camPos: camera.position, playing: player.hp > 0,
    playerInSafeZone: _act1 ? world.isSafeZone(player.x, player.z) : false,
  });

  // 浮游炮（正常时间）
  updateDrones(dt);

  // 掉落物拾取
  let canAmmo = false; for (const id of WEAPON_ORDER) if (combat.owned[id] && combat.ammo[id] && combat.ammo[id].reserve < reserveCap(id)) { canAmmo = true; break; }
  let got = enemies.collectDrops(player.x, player.z, player.hp < player.maxHp, canAmmo);
  if (_act1 && rogueCount('drone_boost') > 0 && enemies && Array.isArray(enemies.drops)) {
    const extra = [];
    for (let i = enemies.drops.length - 1; i >= 0; i--) {
      const d = enemies.drops[i];
      if (d && d.kind === 'ember' && Math.hypot(d.x - player.x, d.z - player.z) < 6.0) { extra.push(d); enemies._removeDrop(i); }
    }
    if (extra.length) got = got.concat(extra);
  }
  for (const d of got) {
    if (d.kind === 'health') { /* BUILD 68.5：回血豆已删除，不再处理 */ }
    else if (d.kind === 'ember') {
      // BUILD 68 余烬火种：consumed 防重；仅补 reserve；手持 +ceil(30%)，其余有限枪 +ceil(12%)，跳过 K-50
      if (d.consumed) continue;
      d.consumed = true;
      const heldId = combat.weaponId;
      const res = applyEmberSeed({ heldId, owned: combat.owned, ammo: combat.ammo, order: WEAPON_ORDER, capFn: reserveCap });
      // BUILD 68.5 余烬火种改版：顺带 +8 HP（上限 100）；不弹伤害文字、不弹 Toast；只保留清脆拾取音 + HUD 数字跳动
      const hpBefore = player.hp; player.hp = Math.min(100, player.maxHp, player.hp + 8); const hpGain = +(player.hp - hpBefore).toFixed(1);
      const entry = { serial: d.serial || 0, consumed: true, heldId, changes: res.changes, hpBefore: +hpBefore.toFixed(1), hpAfter: +player.hp.toFixed(1), hpGain, textPopup: false, toast: false, hudPulse: true, t: +combat.clock.toFixed(2) };
      if (act1Runtime) act1Runtime.embers.push(entry);
      window.__emberDebug = { last: entry, total: act1Runtime ? act1Runtime.embers.length : 0, silentNoPopup: true, hpBonus: 8 };
      for (const id of ['hpNum', 'ammoRes', 'ammoMag']) { const el = $(id); if (el && el.animate) { try { el.animate([{ transform: 'scale(1.30)', filter: 'brightness(1.9)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 430, easing: 'cubic-bezier(.2,.9,.25,1)' }); } catch (e) { } } }
      if (combat.clock != null) window.__emberPickupFx = { textPopup: false, toast: false, pickupSound: true, hudDigitsPulse: true, hpGain, t: +combat.clock.toFixed(2) };
    }
    else if (d.kind === 'ammo') { for (const id of WEAPON_ORDER) if (combat.owned[id] && combat.ammo[id]) { const a = combat.ammo[id]; a.reserve = Math.min(reserveCap(id), a.reserve + Math.ceil(reserveCap(id) * 0.28)); } spawnDmgText(player.x, player.y + 1.8, player.z, '+ 弹药', 'heal'); }
    audio.mech('pickup'); updateWeaponHUD(true);
  }

  // BUILD 68：Act1 关闭旧波次自动刷怪 / 旧 Boss；只走第一幕遭遇状态机
  if (!_act1) updateWaves(dt);

  // 特效池
  for (const tr of pTracers) if (tr.t > 0) { tr.t -= dt; tr.line.material.opacity = Math.max(0, tr.t / 0.045) * 0.34; if (tr.t <= 0) tr.line.visible = false; }
  for (const h of pHoles) if (h.life > 0) { h.life -= dt; if (h.life <= 0) h.mesh.visible = false; }
  for (const s of sparks) if (s.t > 0) { s.t -= dt; s.sp.material.opacity = Math.max(0, s.t / (s.max || 0.08)); s.sp.scale.setScalar(lerp(s.sp.scale.x, s.sp.scale.x + 0.012, 0.25)); if (s.t <= 0) s.sp.visible = false; }
  for (const d of dustPool) if (d.t > 0) {
    d.t -= dt; const k = Math.max(0, d.t / d.max);
    d.sp.position.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.max(0, 1 - 2.2 * dt)); d.v.y += 0.22 * dt;
    d.sp.scale.setScalar(lerp(d.s0, d.s1, 1 - k * k)); d.sp.material.opacity = d.o * Math.pow(k, 0.8);
    if (d.t <= 0) d.sp.visible = false;
  }
  // BUILD 67：定向地面碎屑 / 扬尘微粒更新（固定容量对象池，无运行时分配）
  if (debrisMesh) {
    let any = debrisDirty; debrisDirty = false;
    for (let i = 0; i < DEBRIS_CAP; i++) {
      const d = groundDebrisPool[i]; if (!d.active) continue; any = true;
      d.t -= dt;
      if (d.t <= 0) { d.active = false; debrisMesh.setMatrixAt(i, _fxZeroM); debrisMesh.instanceMatrix.needsUpdate = true; continue; }
      d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.gy >= 0 && d.y < d.gy + d.size * 0.5) {
        d.y = d.gy + d.size * 0.5;
        if (d.vy < 0) { d.vy = -d.vy * 0.28; d.vx *= 0.52; d.vz *= 0.52; d.sp *= 0.55; }
        if (Math.abs(d.vy) < 0.32) { d.vy = 0; d.vx *= 0.6; d.vz *= 0.6; }
      }
      d.rx += d.sp * dt; d.rz += d.sp * 0.73 * dt;
      const k = Math.max(0, d.t / d.max), sc = d.size * (k < 0.22 ? k / 0.22 : 1);
      _fxE.set(d.rx, d.ry, d.rz); _fxQ.setFromEuler(_fxE);
      _fxP.set(d.x, d.y, d.z); _fxS.set(sc, sc * 0.82, sc * 1.12);
      _fxM.compose(_fxP, _fxQ, _fxS); debrisMesh.setMatrixAt(i, _fxM);
    }
    if (any) debrisMesh.instanceMatrix.needsUpdate = true;
  }
  if (moteMesh) {
    let any = moteDirty; moteDirty = false;
    for (let i = 0; i < MOTE_CAP; i++) {
      const m = dustMotePool[i]; if (!m.active) continue; any = true;
      m.t -= dt;
      if (m.t <= 0) { m.active = false; moteMesh.setMatrixAt(i, _fxZeroM); moteMesh.instanceMatrix.needsUpdate = true; continue; }
      const drag = Math.max(0, 1 - 2.6 * dt);
      m.vx *= drag; m.vy = m.vy * drag + 0.06 * dt; m.vz *= drag;
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
      const k = Math.max(0, m.t / m.max), sc = m.size * (1 + (1 - k) * 0.95) * (k < 0.25 ? k / 0.25 : 1);
      _fxE.set(m.rx + m.t * 3, m.ry, m.rz + m.t * 2); _fxQ.setFromEuler(_fxE);
      _fxP.set(m.x, m.y, m.z); _fxS.set(sc, sc, sc);
      _fxM.compose(_fxP, _fxQ, _fxS); moteMesh.setMatrixAt(i, _fxM);
    }
    if (any) moteMesh.instanceMatrix.needsUpdate = true;
  }
  for (const c of chipPool) if (c.active) {
    c.t -= dt; c.v.y -= 11.5 * dt;
    c.m.position.addScaledVector(c.v, dt);
    if (c.m.position.y < 0.045) { c.m.position.y = 0.045; c.v.y = Math.abs(c.v.y) * 0.25; c.v.x *= 0.55; c.v.z *= 0.55; }
    c.m.rotation.x += c.spin * dt; c.m.rotation.z += c.spin * 0.7 * dt;
    const k = Math.max(0, c.t / c.max); c.m.material.opacity = Math.min(1, k * 3.2);
    if (c.t <= 0) { c.active = false; c.m.visible = false; }
  }
  for (const st of streakPool) if (st.active) {
    st.t -= dt; st.v.y -= 12.0 * dt;
    st.line.position.addScaledVector(st.v, dt);
    const p = st.line.geometry.attributes.position;
    const len = 0.016 + Math.min(0.03, st.v.length() * 0.004);
    p.setXYZ(0, 0, 0, 0); p.setXYZ(1, -st.v.x * len, -st.v.y * len, -st.v.z * len); p.needsUpdate = true;
    const k = Math.max(0, st.t / st.max); st.line.material.opacity = k;
    if (st.t <= 0) { st.active = false; st.line.visible = false; }
  }
  if (pulseFxT >= 0) {
    pulseFxT += dt; const p = pulseFxT / 0.5; const rad = pulseFxMesh.userData.radius || 7;
    pulseFxMesh.scale.setScalar(0.6 + (rad - 0.6) * (1 - Math.pow(1 - Math.min(1, p), 2.2)));
    pulseFxMesh.material.opacity = Math.max(0, 0.85 * (1 - p));
    pulseFxMesh.position.y = player.y + 0.35 + p * 0.8;
    if (p >= 1) { pulseFxT = -1; pulseFxMesh.visible = false; } else pulseFxMesh.visible = true;
  }
  // 世界更新
  world.update(dt, player.x, player.z, combat.clock);
  // 音效音量等常驻
  if (bannerTimer > 0) bannerTimer -= dt;
}

function updateCamera(dt) {
  // BUILD 50：真第一人称 FPS 机位（镜头位于角色眼位，头盔在 FP 下隐藏，真实手臂与手套持枪进入画面）
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  shake = Math.max(0, shake - dt * 1.8 - shake * dt * 2.5);
  const sh = shake * 0.6;
  const eyeH = (playerModel && playerModel.loaded && playerModel.getEyeHeight) ? playerModel.getEyeHeight(player, weapons) : lerp(1.65, 1.19, player.crouch);
  // 侧移轻微镜头倾角（增加电影感）
  const strafe = clamp((player.vx || 0) * Math.cos(player.yaw) - (player.vz || 0) * Math.sin(player.yaw), -5, 5);
  const ads = smoothstep(weapons.adsBlend);
  // BUILD 59：AX-338 拉栓时镜头极轻微向右倾身联动，不干扰准星
  let boltCamRoll = 0;
  if (combat.boltAction) { const bk = clamp(combat.boltAction.t / combat.boltAction.dur, 0, 1); boltCamRoll = Math.sin(bk * Math.PI) * 0.016; }
  const camRoll = -strafe * 0.0055 * lerp(1, 0.35, ads) + (Math.random() - 0.5) * sh * 0.05 + boltCamRoll;
  // 镜头前移 0.19m 到面罩/护目镜前方：保留完整角色网格与头套（影子/水面反射里有完整头部），不裁掉头盔
  const fwdOff = 0.19;
  camera.position.set(
    player.x - Math.sin(player.yaw) * fwdOff + (Math.random() - 0.5) * sh * 0.03,
    player.y + eyeH + (Math.random() - 0.5) * sh * 0.03,
    player.z - Math.cos(player.yaw) * fwdOff + (Math.random() - 0.5) * sh * 0.03
  );
  camera.rotation.set(player.pitch, player.yaw, camRoll, 'YXZ');
  // FOV：基础 + 冲刺 + 开镜（第一人称按各枪 adsFov）
  const baseFov = settings.fov;
  const def = currentDef();
  let adsFov = def.adsFov * (baseFov / 78);
  if (def.sight === 'scope') {
    // BUILD 61：默认经典全屏缩放（主相机里外同步 8×）；仅「真实画中画」模式主画面保持 1×
    if (settings.scopeMode === 'pip') adsFov = baseFov;
    else adsFov = 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) / Math.max(4, Math.min(12, def.scopeZoom || 8))) * 180 / Math.PI;
  }
  let fov = lerp(baseFov + (combat.sprinting ? 3.0 : 0) + (player.crouch > 0.5 ? -1.0 : 0) + (combat.overT > 0 ? 2 : 0), adsFov, ads);
  // BUILD 55：主相机保持 1× 正常视场（狙击放大只发生在画中画镜片里，圆外保持未放大的边视野）
  fov += fovKick; fovKick *= Math.max(0, 1 - dt * 6);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

function updateWorldModeUi() {
  const btn = $('btnWorldMode'); if (!btn) return;
  if (worldMode === 'act1') btn.textContent = '场景：第一幕 · 遗忘之港（点此切回 67.9 旧港）';
  else if (worldMode === 'legacy') btn.textContent = '场景：BUILD 67.9 旧港（点此切回第一幕）';
  else btn.textContent = '场景：切换中…';
}
let act1SeedChoice = params.get('seed') || '682026';
async function mountWorldMode(mode, opts = {}) {
  const buildOpts = opts.buildOpts || {};
  let built = null;
  await worldLifecycle.mount(mode, async () => {
    if (mode === 'legacy') built = await buildWorld(renderer, scene, buildOpts);
    else {
      act1SeedChoice = String(opts.seed || act1SeedChoice || '682026');
      built = await buildAct1World(renderer, scene, { seed: act1SeedChoice, isMobile: IS_TOUCH, hdTex: settings.quality !== 'low', onProgress: buildOpts.onProgress });
    }
    return built;
  });
  world = built; worldMode = mode; resetShotColliderCache();
  if (mode === 'act1') {
    act1Runtime = makeAct1Runtime(world);
    window.__act1 = world; window.__act1Runtime = act1Runtime; window.__act1Finished = false;
  } else {
    act1Runtime = null; window.__act1 = null; window.__act1Runtime = null; window.__act1Finished = false;
  }
  if (enemies) {
    enemies.setWorld(world); enemies.setEmberDrops(mode === 'act1');
    try { weapons.setEnvironment(scene.environment); } catch (e) { }
  }
  scene.traverse(o => { if (o.isLight) o.layers.enable(2); });
  try { bindWorldPassUniforms(world); } catch (e) { }
  try { if (world.setQuality) world.setQuality(settings.quality); } catch (e) { }
  try { if (world.setViewportH) world.setViewportH(window.innerHeight); } catch (e) { }
  updateWorldModeUi();
  return world;
}
let _switchLoadingTick = 0, _switchLoadingT0 = 0, _switchStageText = '';
function _switchLoadUpdate(p, text) {
  try {
    const bar = $('loadBar'), pctBig = $('loadPctBig'), txt = $('loadText');
    const pct = Math.round(clamp(p, 0, 1) * 100);
    if (bar) bar.style.width = pct + '%';
    if (pctBig) pctBig.textContent = pct + '%';
    if (text) _switchStageText = text;
    if (txt) txt.textContent = _switchStageText + (window.__switchingWorld ? ` · ${((performance.now() - _switchLoadingT0) / 1000).toFixed(1)}s` : '');
  } catch (e) { }
}
function _openSwitchLoading(target) {
  window.__switchingWorld = true;
  _switchLoadingT0 = performance.now();
  try { finishOpening(); } catch (e) { }
  const loadingEl = $('loading');
  if (loadingEl) loadingEl.classList.remove('hidden');
  const retryBtn = $('loadRetry'); if (retryBtn) retryBtn.style.display = 'none';
  const pct = $('loadPct'); if (pct) pct.textContent = '';
  _switchStageText = target === 'legacy' ? '正在切换至 67.9 旧港 · 风暴云层…' : '正在切换至第一幕 · 遗忘之港…';
  _switchLoadUpdate(0.03, _switchStageText);
  if (_switchLoadingTick) clearInterval(_switchLoadingTick);
  _switchLoadingTick = setInterval(() => {
    if (!window.__switchingWorld) return;
    const txt = $('loadText');
    if (txt) txt.textContent = _switchStageText + ` · ${((performance.now() - _switchLoadingT0) / 1000).toFixed(1)}s`;
  }, 500);
}
function _closeSwitchLoading() {
  window.__switchingWorld = false;
  if (_switchLoadingTick) { clearInterval(_switchLoadingTick); _switchLoadingTick = 0; }
  const loadingEl = $('loading'); if (loadingEl) loadingEl.classList.add('hidden');
  const retryBtn = $('loadRetry'); if (retryBtn) retryBtn.style.display = 'none';
}
async function switchWorld(target) {
  if (target !== 'legacy' && target !== 'act1') return { ok: false, error: 'bad mode' };
  if (window.__switchingWorld) return { ok: false, error: 'switching' };
  if (target === worldMode && world) return { ok: true, same: true, worldMode, stats: worldLifecycle.getStats() };
  const from = worldMode;
  if (gameState === 'playing' || gameState === 'paused' || gameState === 'dead' || gameState === 'levelup' || gameState === 'act1ui') {
    try { gotoMenu(); } catch (e) { }
    gameState = 'menu';
  }
  const t0 = performance.now();
  resetShotColliderCache();
  _openSwitchLoading(target);
  const legacyStageNames = { sky: '正在载入风暴天空…', textures: '正在加载旧港地表与金属材质…', props: '正在部署旧港设施与植被…', props2: '正在生成检查站与收容设备…', map: '正在构建 67.9 旧港地形…' };
  window.__switchProgressLog = [];
  const onProg = (o) => {
    const p = o && typeof o.p === 'number' ? o.p : 0;
    try { window.__switchProgressLog.push({ ms: Math.round(performance.now() - t0), stage: o && o.stage, p: p }); } catch (e) { }
    if (target === 'legacy') {
      _switchLoadUpdate(0.04 + p * 0.90, legacyStageNames[o && o.stage] || '正在构建 67.9 旧港…');
    } else {
      _switchLoadUpdate(0.08 + Math.min(0.55, p * 0.55), '正在重建第一幕 · 遗忘之港…');
    }
  };
  try {
    if (world && act1Runtime) act1SeedChoice = String(act1Runtime.seed || act1SeedChoice);
    disposeAct1RunGraph('switchWorld'); resetRgPortal();
    if (worldLifecycle.active) worldLifecycle.disposeWorld();
    world = null; act1Runtime = null; window.__act1 = null; window.__act1Runtime = null; window.__act1Finished = false; window.__runGraphDebug = null; resetShotColliderCache();
    try { if (enemies) enemies.reset(); } catch (e) { }
    // 让加载页先绘制一帧再开始重构建，避免切换瞬间界面像卡死
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    await mountWorldMode(target, { seed: act1SeedChoice, buildOpts: { isMobile: IS_TOUCH, hdTex: !IS_TOUCH || /[?&]hdtex=1/.test(location.search), onProgress: onProg } });
    _switchLoadUpdate(1, target === 'legacy' ? '67.9 旧港已就绪' : '第一幕已就绪');
    await new Promise(r => setTimeout(r, 120));
    _closeSwitchLoading();
    const rec = { from, to: target, ok: true, ms: Math.round(performance.now() - t0), t: Date.now() };
    worldLifecycle.switches = worldLifecycle.switches || [];
    worldLifecycle.switches.push(rec);
    worldLifecycle._publish();
    return { ok: true, ...rec, worldMode, stats: worldLifecycle.getStats() };
  } catch (e) {
    console.error('switchWorld failed', e);
    _closeSwitchLoading();
    const rec = { from, to: target, ok: false, error: String(e && e.stack || e), ms: Math.round(performance.now() - t0), t: Date.now() };
    worldLifecycle.switches = worldLifecycle.switches || []; worldLifecycle.switches.push(rec); worldLifecycle._publish();
    updateWorldModeUi();
    return rec;
  }
}
function disposeWorld() {
  if (gameState === 'playing' || gameState === 'paused' || gameState === 'dead' || gameState === 'levelup' || gameState === 'act1ui') {
    try { gotoMenu(); } catch (e) { }
    gameState = 'menu';
  }
  disposeAct1RunGraph('disposeWorld'); resetRgPortal();
  const res = worldLifecycle.disposeWorld();
  world = null; act1Runtime = null; worldMode = null; resetShotColliderCache();
  window.__act1 = null; window.__act1Runtime = null; window.__act1Finished = false; window.__runGraphDebug = null;
  try { if (enemies) enemies.reset(); } catch (e) { }
  updateWorldModeUi();
  return res;
}

function updateMenu(dt) {
  menuT += dt;
  if (world && world.mode === 'act1' && world.menuPose) {
    // 第一幕：海湾侧低机位缓慢摆动，俯看检查站 → 模块 → TIDE·03 → 灯塔
    const mp = world.menuPose, sw = Math.sin(menuT * 0.07) * 1.8;
    camera.position.set(mp.pos[0], mp.pos[1] + Math.sin(menuT * 0.13) * 0.35, mp.pos[2]);
    camera.lookAt(mp.look[0] + sw, mp.look[1], mp.look[2]);
    camera.fov = 58; camera.updateProjectionMatrix(); camera.rotation.z = 0;
    if (world.update) world.update(dt, mp.look[0], mp.look[2] + 30, menuT);
  } else {
    // 老城广场慢速环绕镜头（BUILD 67.9 原模式）
    const cx = -44, cz = 68, r = 21, ang = 0.62 + Math.sin(menuT * 0.05) * 0.32;
    camera.position.set(cx + Math.cos(ang) * r, 3.4 + Math.sin(menuT * 0.11) * 0.5, cz + Math.sin(ang) * r);
    camera.lookAt(-59, 4.0, 34);
    camera.fov = 62; camera.updateProjectionMatrix(); camera.rotation.z = 0;
    if (world && world.update) world.update(dt, -52, 55, menuT);
  }
  if (weapons.activeId) weapons.unEquip();
  if (playerModel) playerModel.root.visible = false;
}

// ============================================================
//  加载与启动
// ============================================================
let lastT = performance.now();
const FREEZE = params.get('freeze') === '1';
// BUILD 68.5：设置页「显示 FPS」开关 —— 屏幕右上角极简半透明小字号实时帧率
let fpsFrames = 0, fpsAccum = 0, fpsValue = 0;
function updateFpsVisibility() {
  const el = $('fpsHud'); if (!el) return;
  const on = !!settings.showFps;
  el.classList.toggle('on', on);
  el.style.display = (on && gameState === 'playing') ? 'block' : 'none';
  el.style.opacity = on ? '0.62' : '0';
  window.__fpsDebug = Object.assign(window.__fpsDebug || {}, { enabled: on, visible: el.style.display !== 'none' && on, text: el.textContent, value: fpsValue });
}
function updateFpsHud(dt) {
  const el = $('fpsHud'); if (!el) return;
  fpsFrames++; fpsAccum += Math.max(0.001, dt);
  if (fpsAccum >= 0.25) { fpsValue = Math.round(fpsFrames / fpsAccum); fpsFrames = 0; fpsAccum = 0; el.textContent = `FPS ${fpsValue}`; window.__fps = fpsValue; }
  const show = !!settings.showFps && gameState === 'playing';
  const disp = show ? 'block' : 'none'; if (el.style.display !== disp) el.style.display = disp;
  window.__fpsDebug = { enabled: !!settings.showFps, visible: show, value: fpsValue, text: el.textContent, position: 'top-right-edge', fontSize: '10px', opacity: 0.62, element: '#fpsHud' };
}
window.__freezeLoop = FREEZE;
function frame(now) {
  if (!window.__freezeLoop) requestAnimationFrame(frame);
  const dtRaw = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
  stepGame(dtRaw, now);
}
function stepGame(dt, now) {
  // 状态更新
  if (gameState === 'playing') {
    updatePlaying(dt);
  } else if (gameState === 'menu') {
    updateMenu(dt);
  } else if (gameState === 'levelup' || gameState === 'paused' || gameState === 'dead' || gameState === 'act1ui') {
    if (world) world.update(0, player.x, player.z, combat.clock);
  }
  updateFpsHud(dt);
  try { updateAct1Prompt(); } catch (e) { }
  // 渲染
  // BUILD 68.7.5：加载页 / 主菜单 / 开场字幕均被不透明 DOM 覆盖，背后 3D 画面不可见；
  // 这两类状态跳过 3D 渲染，把 GPU/主线程让给加载与菜单期的后台管线预热（prewarmPipeline + 延迟预热）。
  if (!window.__skipRender && gameState !== 'loading' && gameState !== 'menu') render(now || performance.now());
  updateHUD(dt);
  input.pressed.clear();
}

function render(now) {
  if (audio && audio.updateListener) { try { audio.updateListener(camera); } catch (e) { } }
  const _scopeKind = updateScopeView(now || performance.now());
  const _scopeOn = !!_scopeKind;
  // BUILD 66 1.1：世界（layer 0）永远单独渲染；viewmodel（layer 2）在全部后处理完成后清深度独立叠加，
  // 保证任何贴墙角度枪身/手臂都不被墙体深度裁切，也不会被景深/SSAO/SSR 等世界后处理模糊或污染深度纹理。
  camera.layers.disable(2);
  renderer.clear();
  if (composer && composerOn) {
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    // 每帧重置缓冲：场景固定渲染到 RT1（带深度纹理），合成级 Pass 写 RT2
    composer.readBuffer = composer.renderTarget1; composer.writeBuffer = composer.renderTarget2;
    const sceneDepthTex = composer.renderTarget1.depthTexture;
    if (gradePass) gradePass.uniforms.time.value = now * 0.001;
    if (dofPass) {
      const dofStr = dofEffectiveStrength();
      const dofOn = dofActiveNow();
      dofPass.enabled = dofOn;
      if (dofCopyPass) dofCopyPass.enabled = dofOn;
      dofPass.uniforms.tDepth.value = sceneDepthTex;
      dofPass.uniforms.uFocus.value = dofFocusCur;
      dofPass.uniforms.uNear.value = camera.near; dofPass.uniforms.uFar.value = camera.far;
      const adsNow = weapons ? (weapons.adsBlend || 0) : 0;
      dofPass.uniforms.uScoped.value = adsNow > 0.5 ? 1 : 0;
      dofPass.uniforms.uStrength.value = dofEnabled() ? dofStr : 0;
      dofPass.uniforms.uMaxBlur.value = dofStrongOn() ? 16.0 : 6.0;
      window.__dofDebug = { enabled: dofEnabled(), active: dofOn, focus: +dofFocusCur.toFixed(2), target: +dofFocusTarget.toFixed(2), strength: +dofStr.toFixed(3), userStrength: +dofUserStrength().toFixed(2), maxBlur: dofStrongOn() ? 16 : 6, viewmodelExcluded: true, adsBlend: +adsNow.toFixed(2), strongDemo: dofStrongOn(), force: DOF_FORCE };
    }
    if (ssaoPass) {
      if (world && world.waveTex) ssaoPass.uniforms.tWave.value = world.waveTex;
      if (world && world.waveRect) { const wr = world.waveRect; ssaoPass.uniforms.uWaveRect.value.set(wr.cx - wr.half, wr.cz - wr.half, wr.half * 2, 0); ssaoPass.uniforms.uWaveTexel.value = 1 / wr.size; ssaoPass.uniforms.uWaveGain.value = 1.05 * (wr.size / 256); ssaoPass.uniforms.uWaveDecode.value = wr.byteMode ? 4.0 : 1.0; ssaoPass.uniforms.uWaveBias.value = wr.byteMode ? 0.5 : 0.0; }
      if (sceneDepthTex) ssaoPass.uniforms.tDepth.value = sceneDepthTex;
      ssaoPass.uniforms.proj.value.copy(camera.projectionMatrix);
      ssaoPass.uniforms.projInv.value.copy(camera.projectionMatrixInverse);
      ssaoPass.uniforms.view.value.copy(camera.matrixWorldInverse);
      ssaoPass.uniforms.camWorld.value.copy(camera.matrixWorld);
      ssaoPass.uniforms.camPos.value.setFromMatrixPosition(camera.matrixWorld);
      ssaoPass.uniforms.cameraNear.value = camera.near; ssaoPass.uniforms.cameraFar.value = camera.far;
      ssaoPass.uniforms.time.value = now * 0.001;
    }
    if (raysPass && world) {
      camera.getWorldDirection(_camDirTmp);
      _sunProj.copy(camera.position).addScaledVector(world.sunDir, 600).project(camera);
      raysPass.uniforms.sunPos.value.set(_sunProj.x * 0.5 + 0.5, _sunProj.y * 0.5 + 0.5);
      const facing = _camDirTmp.dot(world.sunDir);
      const vis = Math.max(0, Math.min(1, (facing - 0.05) * 3.2));
      const _cineRay = settings.quality === 'cinematic';
      raysPass.uniforms.strength.value = (_cineRay ? 0.055 : (settings.quality === 'high' ? 0.042 : 0.035)) * vis;
    }
    if (scopeOpticsPass) {
      const on = _scopeKind === 'classic';
      scopeOpticsPass.enabled = on;
      scopeOpticsPass.uniforms.uActive.value = on ? 1 : 0;
      scopeOpticsPass.uniforms.uAspect.value = camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
      scopeOpticsPass.uniforms.uRes.value.set(window.innerWidth || 1152, window.innerHeight || 648);
      scopeOpticsPass.uniforms.uRadius.value = _scopeGeom(window.innerWidth || 1152, window.innerHeight || 648).R / Math.max(1, (window.innerHeight || 648));
      scopeOpticsPass.uniforms.uTime.value = now * 0.001;
    }
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
  // BUILD 66 1.1：普通视角独立 viewmodel 通道 —— 清深度后只渲染 layer2 枪模/手臂，任何贴墙角度不穿墙、
  // 不参与 DoF / 世界后处理；经典狙击镜隐藏枪模，画中画由下方 PIP 通道统一叠 vmCam。
  if (!_scopeOn) {
    if (playerModel && playerModel.root && playerModel.root.visible) {
      const prevAuto = renderer.autoClear, prevShadowAuto = renderer.shadowMap.autoUpdate, prevBg = scene.background;
      const prevMask = camera.layers.mask;
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; scene.background = null;
      renderer.setRenderTarget(null);
      renderer.clearDepth();
      camera.layers.set(2);
      renderer.render(scene, camera);
      camera.layers.mask = prevMask;
      scene.background = prevBg; renderer.shadowMap.autoUpdate = prevShadowAuto; renderer.autoClear = prevAuto;
    }
  }
  // BUILD 55：狙击开镜画中画
  //  ① 主画面已是 1× 未放大世界；用 vmCam(FOV46) 把长在枪上的枪身/护木/手套叠加到 1× 周边（不参与放大）
  //  ② 把 8× 世界渲染到 scopeRT（layer0，不含枪/手），以圆形大镜片叠在最上层 —— 圆内纯净放大视野，圆外 1× 周边+枪身
  if (_scopeKind === 'pip' && vmCam && scopeCam && scopeRT && scopeOverlayScene && !window.__noScopeOverlay) {
    const prevAutoClear = renderer.autoClear, prevShadowAuto = renderer.shadowMap.autoUpdate, prevBg = scene.background, prevRT = renderer.getRenderTarget();
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; scene.background = null;
    renderer.setRenderTarget(prevRT || null); renderer.clearDepth();
    renderer.render(scene, vmCam); // 枪身/手（layer2）叠在 1× 周边
    renderer.autoClear = true;
    renderer.setRenderTarget(scopeRT); renderer.clear(); renderer.render(scene, scopeCam); // 8× 镜内世界（不含 layer2 枪模）
    renderer.setRenderTarget(prevRT || null);
    renderer.autoClear = false;
    renderer.render(scopeOverlayScene, scopeOverlayCam); // 圆形镜片覆盖在最上层，挡住圆内的枪身部分
    scene.background = prevBg; renderer.shadowMap.autoUpdate = prevShadowAuto; renderer.autoClear = prevAutoClear;
  }
}

// ============================================================
//  BUILD 58 · 开场滚动播片（30s，可点击 / Space / Esc 跳过）
// ============================================================
const OPENING_DURATION = 30.0;
const OPENING_SCROLL_END = 27.0;
const OPENING_CUES = [[0.5, 4.5], [5.0, 9.0], [9.5, 14.0], [14.5, 18.5], [19.0, 23.0], [23.5, 27.0]];
let openingActive = false, openingRaf = 0, openingElapsed = 0, openingLastTs = 0, openingSeekT = null, openingCleanup = null;

function finishOpening() {
  if (!openingActive) return;
  openingActive = false;
  if (openingRaf) { cancelAnimationFrame(openingRaf); openingRaf = 0; }
  if (openingCleanup) { try { openingCleanup(); } catch (e) { } openingCleanup = null; }
  const el = $('opening');
  if (el) {
    el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true'); el.style.opacity = '1';
    const img = $('openingImg'); if (img) img.style.transform = 'translate3d(0,0,0)';
    const dim = $('openingDim'); if (dim) dim.style.opacity = '0';
    const title = $('openingTitle'); if (title) title.style.opacity = '0';
    el.querySelectorAll('.opening-sub').forEach(n => { n.style.opacity = '0'; });
  }
  openingSeekT = null; openingElapsed = 0; openingLastTs = 0;
}

function startOpening() {
  const el = $('opening'); if (!el) return;
  if (openingActive) finishOpening();
  const img = $('openingImg'), dim = $('openingDim'), title = $('openingTitle');
  if (!img || !dim || !title) return;
  const subs = Array.from(el.querySelectorAll('.opening-sub'));
  let scrollDist = 0;
  const measure = () => {
    const rectH = img.getBoundingClientRect().height || 0;
    const nh = img.naturalHeight || 0, nw = img.naturalWidth || 0;
    const ih = rectH > 1 ? rectH : (nh && nw ? window.innerWidth * (nh / nw) : window.innerWidth * 4);
    scrollDist = Math.max(0, ih - window.innerHeight);
  };
  measure();
  let resizeRaf = 0;
  const onResize = () => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(measure); };
  const apply = (t) => {
    const scrollP = clamp(t / OPENING_SCROLL_END, 0, 1);
    img.style.transform = `translate3d(0,${(-scrollDist * scrollP).toFixed(2)}px,0)`;
    // 27.0s 起定格底部并微暗
    const dimA = smoothstep(clamp((t - 27.0) / 1.1, 0, 1)) * 0.46;
    dim.style.opacity = dimA.toFixed(3);
    // 27.2s 淡入标题，29.0s 起平滑淡出
    let titleA = 0;
    if (t >= 27.2) {
      if (t < 27.9) titleA = smoothstep(clamp((t - 27.2) / 0.7, 0, 1));
      else if (t < 29.0) titleA = 1;
      else if (t < 29.75) titleA = 1 - smoothstep(clamp((t - 29.0) / 0.75, 0, 1));
    }
    title.style.opacity = titleA.toFixed(3);
    // 每句字幕：淡入 0.5s → 停留 → 淡出 0.5s
    subs.forEach((node, i) => {
      const cue = OPENING_CUES[i] || [0, 0];
      let a = 0;
      if (t > cue[0] && t < cue[1]) {
        const fin = clamp((t - cue[0]) / 0.5, 0, 1);
        const fout = clamp((cue[1] - t) / 0.5, 0, 1);
        a = Math.min(fin, fout);
      }
      node.style.opacity = a.toFixed(3);
    });
    // 29.5s → 30.0s 平滑淡出，露出身后的主菜单
    el.style.opacity = t > 29.5 ? (1 - smoothstep(clamp((t - 29.5) / 0.5, 0, 1))).toFixed(3) : '1';
  };
  const onKey = (e) => {
    if (!openingActive) return;
    if (e.code === 'Space' || e.code === 'Escape' || e.key === ' ' || e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      finishOpening();
    }
  };
  const onClick = (e) => { if (!openingActive) return; e.preventDefault(); finishOpening(); };
  const onLoad = () => measure();

  openingActive = true; openingSeekT = null; openingElapsed = 0; openingLastTs = 0;
  el.classList.remove('hidden'); el.setAttribute('aria-hidden', 'false'); el.style.opacity = '1';
  apply(0);
  el.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  if (!img.complete) img.addEventListener('load', onLoad, { once: true });
  openingCleanup = () => {
    el.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    img.removeEventListener('load', onLoad);
    cancelAnimationFrame(resizeRaf);
  };
  const tick = (now) => {
    if (!openingActive) return;
    // 按帧累计时长（单帧最多推进 0.25s），避免首帧编译卡顿时把开场时间直接跳过去
    if (openingSeekT != null) {
      openingElapsed = openingSeekT; openingLastTs = now;
    } else if (!openingLastTs) {
      openingLastTs = now;
    } else {
      openingElapsed += Math.min(Math.max((now - openingLastTs) / 1000, 0), 0.25);
      openingLastTs = now;
    }
    const t = openingElapsed;
    if (t >= OPENING_DURATION) { apply(OPENING_DURATION); finishOpening(); return; }
    apply(t);
    openingRaf = requestAnimationFrame(tick);
  };
  openingRaf = requestAnimationFrame(tick);
  window.__opening = {
    get active() { return openingActive; },
    get time() { return openingSeekT != null ? openingSeekT : openingElapsed; },
    seek(t) { if (!openingActive) return; openingSeekT = clamp(Number(t) || 0, 0, OPENING_DURATION); openingElapsed = openingSeekT; apply(openingSeekT); },
    resume() { if (!openingActive) return; if (openingSeekT != null) { openingElapsed = openingSeekT; openingSeekT = null; } openingLastTs = 0; },
    skip: finishOpening, finish: finishOpening,
  };
}

// ============================================================
// BUILD 59 · 加载页统一预热：所有枪模/手臂/无人机/狙击镜与直出渲染路径
//  · 避免首次切枪、首次开无人机、首次 8× 开镜现场编译 shader / 首建材质
// ============================================================
async function prewarmPipeline(setLoad, audioReady, _opts = {}) {
  // BUILD 68.7.5：加载页只做「首把随身枪 K-50 + 无人机池 + 必需渲染状态」的关键预热；
  // 其余 5 把枪 / 场景广角扫视 / 狙击镜通道 交给菜单/开场期间的后台延迟预热（runDeferredPrewarm），
  // 把原来 30s+ 的阻塞预热移出加载页。_opts 可传 { guns, sweep, scope } 控制本阶段范围。
  const _pwOpts = _opts || {};
  // BUILD 67：加载性能治理 ——
  //  · 分帧让出主线程（每把枪之间 setTimeout 0），真实刷新进度条，避免长任务卡死/移动端看似无响应
  //  · 预热阶段临时降分辨率渲染（只上传 VBO/贴图并编译管线，不改最终画质），移动端填充率开销降到 1/4~1/6
  //  · 仅首把枪走完整后处理+直出路径完成全管线编译；其余枪用直出渲染上传各自材质/VBO，不再重复跑 5 次全屏后处理
  const _yieldUI = () => new Promise(r => setTimeout(r, 0));
  const _t0 = performance.now(); const _timing = { audio: 0, pool: 0, guns: 0, scope: 0, sweep: 0, total: 0 };
  let _savePR = 1, _saveW = 1, _saveH = 1, _prewarmLowRes = false;
  const _pd = { start: Math.round(performance.now()) }; window.__prewarmDetail = _pd; const _pm = (k) => { _pd[k] = Math.round(performance.now() - _pd.start); };
  if (_pwOpts.lowRes !== false) try {
    _savePR = renderer.getPixelRatio(); const _sz = renderer.getSize(new THREE.Vector2()); _saveW = _sz.x; _saveH = _sz.y;
    const _lowPR = Math.min(_savePR, IS_TOUCH ? 0.5 : 0.75);
    if (_lowPR < _savePR - 1e-3) {
      _prewarmLowRes = true;
      renderer.setPixelRatio(_lowPR); renderer.setSize(_saveW, _saveH, false);
      if (composer) { composer.setPixelRatio(_lowPR); composer.setSize(_saveW, _saveH); }
    }
  } catch (e) { }
  // 1) 音效：加载页内完成 fetch + decodeAudioData（AudioContext 可在无手势时先 suspended 解码）
  setLoad(0.90, '预加载枪声/换弹/拉栓音效并解码…');
  try { await audioReady; } catch (e) { }
  try { await audio.unlock(); } catch (e) { }
  // BUILD 67.5：全部换弹/拉栓 CC0 实录已在 unlock() 内随 samples 预解码；再做一次静音节点预热并记录供验收探针读取
  try { if (audio.prewarmMech) audio.prewarmMech(); } catch (e) { console.warn('mech audio prewarm fail', e); }
  _timing.audio = Math.round(performance.now() - _t0); _pm('audio'); await _yieldUI();
  // 2) 无人机对象池 + 常驻探照灯（灯光常驻可保证全局 NUM_SPOT_LIGHTS 固定，隐藏/显示不触发重编译）
  setLoad(0.915, '部署无人机与常驻照明…');
  try { ensureDronePool(); } catch (e) { console.warn('drone pool prewarm fail', e); }
  _timing.pool = Math.round(performance.now() - _t0); _pm('pool'); await _yieldUI();
  scene.traverse(o => { if (o.isLight) o.layers.enable(2); });
  setLoad(0.935, '预热枪械/无人机/狙击镜着色器…');
  try { if (world && world.warmWave) world.warmWave(); } catch (e) { }
  if (!vmCam) { try { initScopeSystem(); } catch (e) { } }
  _pm('scopeInit');
  const savePos = { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch };
  const prevState = gameState, prevBg = scene.background;
  const _pws = (world && world.spawn) || { x: 0, y: 0.05, z: 95, yaw: 0 };
  player.x = _pws.x; player.y = _pws.y; player.z = _pws.z; player.yaw = _pws.yaw || 0; player.pitch = 0;
  camera.position.set(_pws.x, 1.70, _pws.z - 0.19); camera.rotation.set(0, _pws.yaw || 0, 0, 'YXZ'); camera.fov = settings.fov || 78; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  camera.layers.enable(2);
  // 3) 3 架无人机与探照灯全部进入镜头前（初始化完整渲染状态/材质/阴影路径）
  for (const d of dronePool) {
    d.mesh.visible = true; d.mesh.position.set(player.x + (d === dronePool[0] ? -2.3 : d === dronePool[1] ? 2.3 : 0), player.y + 4.3, player.z - 7.5); d.mesh.rotation.set(0.1, 0, 0); d.mesh.scale.setScalar(0.93); d.mesh.updateMatrixWorld(true);
    const ud = d.mesh.userData; if (ud && ud.rotors) for (const rr of ud.rotors) { rr.prop.rotation.y = 0.6; rr.blur.material.opacity = 0.15; }
    if (d.spot) { d.spot.intensity = 6.0; d.spot.position.set(player.x, player.y + 4.1, player.z - 7.8); d.spotTarget.position.set(player.x, player.y, player.z - 12.5); d.spotTarget.updateMatrixWorld(); }
  }
  // 4) 粒子池临时显示一次：曳光/弹孔/火花/脉冲波/枪口焰（避免首次开火现场编译粒子材质与上传贴图）
  const restoreFx = [];
  try {
    if (pTracers[0]) { pTracers[0].line.visible = true; pTracers[0].line.material.opacity = 0.9; pTracers[0].line.geometry.attributes.position.setXYZ(0, 0.25, 1.55, 93.8); pTracers[0].line.geometry.attributes.position.setXYZ(1, 0, 1.6, 92.5); pTracers[0].line.geometry.attributes.position.needsUpdate = true; restoreFx.push(() => { pTracers[0].line.visible = false; pTracers[0].line.material.opacity = 0; }); }
    if (pHoles[0]) { pHoles[0].mesh.visible = true; pHoles[0].mesh.position.set(0.6, 1.2, 92.0); restoreFx.push(() => { pHoles[0].mesh.visible = false; }); }
    if (sparks[0]) { sparks[0].sp.visible = true; sparks[0].sp.material.opacity = 1; sparks[0].sp.position.set(0.2, 1.5, 93.6); sparks[0].sp.scale.setScalar(0.5); restoreFx.push(() => { sparks[0].sp.visible = false; sparks[0].sp.material.opacity = 0; }); }
    if (pulseFxMesh) { pulseFxMesh.visible = true; pulseFxMesh.position.set(0, 1.2, 92.5); restoreFx.push(() => { pulseFxMesh.visible = false; }); }
  } catch (e) { }
  try { drawScopeReticle(window.innerHeight * 0.62); if (scopeReticleCv) scopeReticleCv.style.display = 'none'; } catch (e) { }
  _pm('fxSetup');
  let programs0 = 0; try { programs0 = renderer.info.programs ? renderer.info.programs.length : 0; } catch (e) { }
  let _prewarmFirstGun = true;
  const renderPaths = () => {
    const full = _prewarmFirstGun; _prewarmFirstGun = false;
    if (full) {
      // BUILD 68.7.5：移除全场景 renderer.compile（会强制编译所有隐藏/视锥外材质，耗时数秒）；由实际 render + 后台预热覆盖
      _pm('beforeFullRender'); try { render(performance.now()); } catch (e) { console.warn('prewarm render fail', e); } _pm('afterFullRender');
    }
    // 直出屏幕路径（低画质/开镜叠加用的 null render target 编码+色调映射变体）；其余枪仅此一遍即可上传 VBO/贴图/材质程序
    try {
      camera.layers.enable(2);
      renderer.setRenderTarget(null); renderer.autoClear = true; renderer.clear();
      renderer.render(scene, camera);
    } catch (e) { }
  };
  // 5) 逐把枪摆到真实第一人称持枪位渲染：保证全部几何 VBO、基础贴图、法线/Bump/刻字 Canvas 贴图都在加载页上传
  // 预热期间临时关闭枪模/手臂/无人机的视锥与背向裁剪依赖：即使某些细节件(如机匣刻字牌/水膜平面)在标准持枪角度被遮挡或背向，
  // 也强制发起一次 draw，确保其在加载页完成 GPU 管线/着色器机器码编译（否则首次切到该枪抬起动画中会掉帧卡顿）。
  const restoreCull = [];
  try { playerModel.root.traverse(o => { if (o.isMesh) { restoreCull.push([o, o.frustumCulled]); o.frustumCulled = false; } }); } catch (e) { }
  for (const d of dronePool) { try { d.mesh.traverse(o => { if (o.isMesh) { restoreCull.push([o, o.frustumCulled]); o.frustumCulled = false; } }); } catch (e) { } }
  // 场景植被 InstancedMesh 的材质（fern_02/weed_plant_02/shrub_03/nettle_plant）按 72m 空间单元分块做视锥剔除：
  // 站位边缘的单元仅因镜头呼吸微动进出视野，首次进画会触发整条管线编译（软件渲染实测单次 12s+ 卡顿）。
  // 加载页把所有植被单元无剔除各绘制一次，彻底预热这些重材质。
  const _foli = [];
  try {
    scene.traverse(o => {
      const mn = (o.material && o.material.name) || '';
      if (o.isMesh && /fern_02|weed_plant_02|shrub_03|nettle_plant/i.test(mn) && (o.isInstancedMesh || /fern|weed|shrub|nettle/i.test(o.name || '') || o.parent === scene)) {
        restoreCull.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; o.visible = true; _foli.push(o);
      }
    });
  } catch (e) { }
  window.__prewarmFoliage = _foli.length; window.__prewarmFoliageList = _foli;
  let first = true;
  const _prewarmMags = { built: [], rendered: [], failed: [] };
  try {
    const _gunList = (_pwOpts.guns || WEAPON_ORDER).slice().filter(gid => WEAPONS[gid]);
    for (let gi = 0; gi < _gunList.length; gi++) {
      const id = _gunList[gi];
      let _dm = false;
      try {
        weapons.scoped = false; weapons.adsBlend = 0; weapons.reloadAmt = 0; weapons.recoil = 0; weapons.recoilRot = 0; weapons.equipT = 1;
        weapons.equip(id);
        // equip() 会把 equipT 归零（枪收到屏幕外）；预热必须强制回到持枪位，否则枪模在视野外不会上传任何几何/贴图
        weapons.equipT = 1; weapons.reloadAmt = 0; weapons.recoil = 0; weapons.recoilRot = 0;
        playerModel.root.visible = true;
        playerModel.setGun(id);
        playerModel.update(0.016, player, weapons, true, true, { firstPerson: true, lookDX: 0, lookDY: 0 });
        if (first) {
          // 枪口焰 sprite（暖琥珀 + 核心）与粒子一起预热
          try { playerModel.flashT = 0.05; playerModel.flashGroup.visible = true; playerModel.flashLight.intensity = 2.35; } catch (e) { }
          first = false;
        }
        // BUILD 67.5：把五把弹匣/弹鼓武器的 DroppedMags 对象池预建，并把克隆弹匣摆在世界层镜头前走完整 render() 路径：
        // 世界层（composer 后处理分支）+ viewmodel 分支一次编译完成，彻底消除首次换弹现场的同步 clone/编译冻结。
        if (/^(k50|mp9|vx47|ax338|aa12)$/.test(id)) {
          _dm = !!(playerModel.prewarmDroppedMags && playerModel.prewarmDroppedMags(id));
          if (_dm) _prewarmMags.built.push(id);
        }
        // BUILD 68.7.6：AX-338 的黄铜抛壳（BoltEjectCasing）含 2 个独立材质且常驻隐藏；
        // 预热时临时显示一次，确保首次拉栓/换弹抛壳时不在现场新编译着色器程序。
        let _casing = null;
        try {
          if (id === 'ax338') { const _ec = playerModel.guns && playerModel.guns.ax338 && playerModel.guns.ax338.ejectCasing; if (_ec) { _casing = _ec; _ec.visible = true; } }
          if (_dm) {
            const _wasFirst = _prewarmFirstGun; _prewarmFirstGun = false;
            // BUILD 68.7.5：同上，首枪完整 render() 会按可见对象懒编译必需程序
            try { render(performance.now()); } catch (e) { console.warn('prewarm mag render fail', id, e); }
            _prewarmMags.rendered.push(id); playerModel.prewarmDroppedMagsHide(id);
          } else {
            renderPaths();
          }
          if (id === 'ax338') window.__prewarmCasing = true;
        } finally {
          if (_casing) { try { _casing.visible = false; } catch (e) { } }
        }
      } catch (e) { if (_dm) _prewarmMags.failed.push(id); console.warn('gun prewarm fail', id, e); if (playerModel.prewarmDroppedMagsHide) { try { playerModel.prewarmDroppedMagsHide(id); } catch (x) { } } }
      // 真实进度：逐把枪刷新并让出主线程，进度条/耗时可见且页面不假死
      setLoad(0.935 + 0.035 * (gi + 1) / _gunList.length, `预热武器渲染管线 ${gi + 1}/${_gunList.length} · ${(WEAPONS[id] && (WEAPONS[id].short || WEAPONS[id].cn)) || id}`);
      await _yieldUI();
    }
  } catch (e) { }
  _pm('afterGunLoop'); _timing.guns = Math.round(performance.now() - _t0); _timing.mags = _prewarmMags.rendered.length;
  window.__prewarmMags = _prewarmMags;
  await _yieldUI();
  for (const [o, v, vv] of restoreCull) { try { o.frustumCulled = v; if (vv !== undefined) o.visible = vv; } catch (e) { } }
  try { playerModel.flashT = 0; playerModel.flashGroup.visible = false; playerModel.flashLight.intensity = 0; } catch (e) { }
  for (const fn of restoreFx) { try { fn(); } catch (e) { } }
  // 5b) 场景周边广角扫视预热：出生点正前方 FOV78° 覆盖不到检查站两侧的科幻继电器/防爆门/零散车辆道具，
  // 它们位于水平 ±58° 的视野边缘（16:9 水平半角约 ±55°），切换武器时的镜头呼吸微动就会把冷材质拉进画面。
  // 用 FOV102° 俯视/平视各直出渲染一次，把周边冷材质管线全部提前编译。
  if (_pwOpts.sweep !== false) try {
    playerModel.root.visible = false;
    const baseFov = settings.fov || 78;
    for (const pitch of [0.0, -0.22]) {
      camera.position.set(_pws.x, _pws.y + 1.65, _pws.z - 0.19);
      camera.rotation.set(pitch, _pws.yaw || 0, 0, 'YXZ');
      camera.fov = 102; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      camera.layers.enable(2);
      renderer.setRenderTarget(null); renderer.autoClear = true; renderer.clear(); renderer.render(scene, camera);
    }
    camera.fov = baseFov; camera.updateProjectionMatrix(); camera.rotation.set(0, 0, 0, 'YXZ');
    camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  } catch (e) { console.warn('world sweep prewarm fail', e); }
  // 6) 狙击镜完整真实路径预热：AX338 在开镜姿态下走 updateScopeView → composer 主画面 → vmCam(layer2) → scopeCam(scopeRT) → 镜片叠加层
  if (_pwOpts.scope !== false) {
  setLoad(0.972, '预热狙击镜与镜内渲染通道…'); await _yieldUI();
  try {
    weapons.scoped = false; weapons.adsBlend = 0;
    weapons.equip('ax338');
    weapons.equipT = 1; weapons.reloadAmt = 0; weapons.recoil = 0; weapons.recoilRot = 0;
    weapons.adsBlend = 1; weapons.scoped = true;
    playerModel.sprinting = false;
    playerModel.setGun('ax338');
    playerModel.root.visible = true;
    // 先把相机摆到开镜位置（与 updateCamera 相同：eyeH，基础 FOV，轻微前移 0.19）
    camera.position.set(player.x, player.y + 1.65, player.z - 0.19); camera.rotation.set(0, 0, 0, 'YXZ'); camera.fov = settings.fov || 78; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    playerModel.update(0.016, player, weapons, true, true, { firstPerson: true, lookDX: 0, lookDY: 0 });
    const _tb = scene.background;
    gameState = 'playing';
    // updateScopeView 需要 weapons.update 同帧的 scoped 状态；直接注入并完整 render
    try { render(performance.now()); } catch (e) { console.warn('scope prewarm render fail', e); }
    // 桌面端再跑一次确保镜片叠加材质/纹理已完成上传编译；移动端省去重复全屏渲染
    if (!IS_TOUCH) { try { render(performance.now()); } catch (e) { } }
    scene.background = _tb;
    gameState = prevState;
    weapons.scoped = false; weapons.adsBlend = 0;
    playerModel.update(0.016, player, weapons, true, true, { firstPerson: true, lookDX: 0, lookDY: 0 });
  } catch (e) { console.warn('scope prewarm fail', e); gameState = prevState; scene.background = prevBg; }
  try { if (scopeReticleCv) scopeReticleCv.style.display = 'none'; } catch (e) { }
  try { renderer.compile(scopeOverlayScene, scopeOverlayCam); } catch (e) { }
  }
  _timing.scope = Math.round(performance.now() - _t0); await _yieldUI();
  setLoad(0.978, '场景广角扫视预热…');
  // 7) 还原加载前状态：全部枪隐藏、无人机池隐藏+灯熄灭、回菜单
  try {
    playerModel._prewarmAll = false;
    for (const k in playerModel.guns) playerModel.guns[k].pivot.visible = false;
    playerModel.activeGunId = null;
    playerModel.root.visible = false;
  } catch (e) { }
  for (const d of dronePool) { d.active = false; d.mesh.visible = false; if (d.spot) d.spot.intensity = 0.0; }
  drones.length = 0;
  try { weapons.unEquip(); } catch (e) { }
  camera.layers.enable(2); renderer.setRenderTarget(null); renderer.autoClear = true; scene.background = prevBg; gameState = prevState;
  player.x = savePos.x; player.y = savePos.y; player.z = savePos.z; player.yaw = savePos.yaw; player.pitch = savePos.pitch;
  window.__prewarmPrograms = { before: programs0, after: renderer.info.programs ? renderer.info.programs.length : 0 };
  _timing.sweep = Math.round(performance.now() - _t0);
  if (_prewarmLowRes) {
    try { renderer.setPixelRatio(_savePR); if (composer) composer.setPixelRatio(_savePR); renderer.setSize(window.innerWidth, window.innerHeight, false); if (composer) composer.setSize(window.innerWidth, window.innerHeight); resize(); } catch (e) { }
  }
  _pm('cleanup'); _timing.total = Math.round(performance.now() - _t0); window.__prewarmTiming = _timing;
  setLoad(0.985, `预热完成 · 校准渲染管线…（${(_timing.total / 1000).toFixed(1)}s）`);
  await _yieldUI();
}

// ============================================================
//  BUILD 68.7.5：后台延迟预热（菜单 / 开场字幕期间）
//  每个步骤都是「独立的同步块」：进入前游戏处于干净 menu 状态，块内临时改相机/枪/分辨率，
//  块尾在让出主线程前完整还原（隐藏全部枪/手臂/无人机、恢复像素比/相机/player/gameState）。
//  这样用户中途点「开始部署」时，下一块入口检测到 gameState !== 'menu' 直接停止，不会污染对局状态。
// ============================================================
function _deferredBeginWarm() {
  const sv = {
    state: gameState, bg: scene.background,
    px: player.x, py: player.y, pz: player.z, yaw: player.yaw, pitch: player.pitch,
    camPos: camera.position.clone(), camQuat: camera.quaternion.clone(), camFov: camera.fov,
    pr: renderer.getPixelRatio(), low: false,
  };
  try {
    const sz = renderer.getSize(new THREE.Vector2());
    const target = Math.min(sv.pr, IS_TOUCH ? 0.5 : 0.75);
    if (target < sv.pr - 1e-3) {
      sv.low = true;
      renderer.setPixelRatio(target); renderer.setSize(sz.x, sz.y, false);
      if (composer) { composer.setPixelRatio(target); composer.setSize(sz.x, sz.y); }
    }
  } catch (e) { }
  return sv;
}
function _deferredEndWarm(sv) {
  try { playerModel._prewarmAll = false; for (const k in playerModel.guns) playerModel.guns[k].pivot.visible = false; playerModel.root.visible = false; playerModel.activeGunId = null; } catch (e) { }
  try { playerModel.flashT = 0; playerModel.flashGroup.visible = false; playerModel.flashLight.intensity = 0; } catch (e) { }
  try { weapons.scoped = false; weapons.adsBlend = 0; weapons.reloadAmt = 0; weapons.recoil = 0; weapons.recoilRot = 0; weapons.unEquip(); } catch (e) { }
  try { if (scopeReticleCv) scopeReticleCv.style.display = 'none'; } catch (e) { }
  try {
    camera.position.copy(sv.camPos); camera.quaternion.copy(sv.camQuat); camera.fov = sv.camFov;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.layers.enable(2);
  } catch (e) { }
  try { renderer.setRenderTarget(null); renderer.autoClear = true; scene.background = sv.bg; gameState = sv.state; } catch (e) { }
  try { player.x = sv.px; player.y = sv.py; player.z = sv.pz; player.yaw = sv.yaw; player.pitch = sv.pitch; } catch (e) { }
  if (sv.low) {
    try { renderer.setPixelRatio(sv.pr); if (composer) composer.setPixelRatio(sv.pr); resize(); } catch (e) { }
  }
}
function _deferredWarmGun(id) {
  if (!weapons || !weapons.rigs || !weapons.rigs[id] || !playerModel || !playerModel.guns || !playerModel.guns[id]) return;
  const sv = _deferredBeginWarm();
  let _dm = false; let _casing = null; const restoreCull = []; const restoreFx = [];
  const _firstWarmId = (world && world.mode === 'act1') ? 'mp9' : 'k50';
  const _isFirst = id === _firstWarmId;
  const _dt0 = performance.now(); const _dd = {};
  try {
    const _pws = (world && world.spawn) || { x: 0, y: 0.05, z: 95, yaw: 0 };
    player.x = _pws.x; player.y = _pws.y; player.z = _pws.z; player.yaw = _pws.yaw || 0; player.pitch = 0;
    camera.position.set(_pws.x, 1.70, _pws.z - 0.19); camera.rotation.set(0, _pws.yaw || 0, 0, 'YXZ'); camera.fov = settings.fov || 78;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.layers.enable(2);
    try { playerModel.root.traverse(o => { if (o.isMesh) { restoreCull.push([o, o.frustumCulled]); o.frustumCulled = false; } }); } catch (e) { }
    if (_isFirst) {
      // BUILD 68.7.5：首把枪（K-50）的完整 render() 是唯一一次全场景+后处理管线编译；
      // 与旧加载页预热一致，先把 3 架无人机/探照灯、粒子池、植被单元与分划板画布摆到镜头前，确保这些状态一并编译，
      // 用完在本块 finally 里全部还原，不污染菜单/对局。
      for (const d of dronePool) {
        try { d.mesh.traverse(o => { if (o.isMesh) { restoreCull.push([o, o.frustumCulled]); o.frustumCulled = false; } }); } catch (e) { }
        try {
          d.mesh.visible = true;
          d.mesh.position.set(player.x + (d === dronePool[0] ? -2.3 : d === dronePool[1] ? 2.3 : 0), player.y + 4.3, player.z - 7.5);
          d.mesh.rotation.set(0.1, 0, 0); d.mesh.scale.setScalar(0.93); d.mesh.updateMatrixWorld(true);
          const ud = d.mesh.userData; if (ud && ud.rotors) for (const rr of ud.rotors) { rr.prop.rotation.y = 0.6; rr.blur.material.opacity = 0.15; }
          if (d.spot) { d.spot.intensity = 6.0; d.spot.position.set(player.x, player.y + 4.1, player.z - 7.8); d.spotTarget.position.set(player.x, player.y, player.z - 12.5); d.spotTarget.updateMatrixWorld(); }
        } catch (e) { }
      }
      try {
        if (pTracers[0]) { pTracers[0].line.visible = true; pTracers[0].line.material.opacity = 0.9; pTracers[0].line.geometry.attributes.position.setXYZ(0, 0.25, 1.55, 93.8); pTracers[0].line.geometry.attributes.position.setXYZ(1, 0, 1.6, 92.5); pTracers[0].line.geometry.attributes.position.needsUpdate = true; restoreFx.push(() => { pTracers[0].line.visible = false; pTracers[0].line.material.opacity = 0; }); }
        if (pHoles[0]) { pHoles[0].mesh.visible = true; pHoles[0].mesh.position.set(0.6, 1.2, 92.0); restoreFx.push(() => { pHoles[0].mesh.visible = false; }); }
        if (sparks[0]) { sparks[0].sp.visible = true; sparks[0].sp.material.opacity = 1; sparks[0].sp.position.set(0.2, 1.5, 93.6); sparks[0].sp.scale.setScalar(0.5); restoreFx.push(() => { sparks[0].sp.visible = false; sparks[0].sp.material.opacity = 0; }); }
        if (pulseFxMesh) { pulseFxMesh.visible = true; pulseFxMesh.position.set(0, 1.2, 92.5); restoreFx.push(() => { pulseFxMesh.visible = false; }); }
      } catch (e) { }
      try {
        const _foli = window.__prewarmFoliageList || [];
        for (const o of _foli) { restoreCull.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; o.visible = true; }
      } catch (e) { }
      try { drawScopeReticle(window.innerHeight * 0.62); if (scopeReticleCv) scopeReticleCv.style.display = 'none'; } catch (e) { }
    }
    weapons.scoped = false; weapons.adsBlend = 0; weapons.reloadAmt = 0; weapons.recoil = 0; weapons.recoilRot = 0; weapons.equipT = 1;
    playerModel.activeGunId = null;
    weapons.equip(id);
    weapons.equipT = 1; weapons.reloadAmt = 0; weapons.recoil = 0; weapons.recoilRot = 0;
    playerModel.root.visible = true;
    playerModel.setGun(id);
    playerModel.update(0.016, player, weapons, true, true, { firstPerson: true, lookDX: 0, lookDY: 0 });
    if (_isFirst) { try { playerModel.flashT = 0.05; playerModel.flashGroup.visible = true; playerModel.flashLight.intensity = 2.35; } catch (e) { } }
    if (/^(k50|mp9|vx47|ax338|aa12)$/.test(id)) {
      _dm = !!(playerModel.prewarmDroppedMags && playerModel.prewarmDroppedMags(id));
      if (_dm && window.__prewarmMags) window.__prewarmMags.built.push(id);
    }
    // BUILD 68.7.6：AX-338 隐藏抛壳也参与预热（2 个独立材质），避免首次拉栓/换弹抛壳现场编译
    if (id === 'ax338') { const _ec = playerModel.guns && playerModel.guns.ax338 && playerModel.guns.ax338.ejectCasing; if (_ec) { _casing = _ec; _ec.visible = true; } }
    _dd.beforeRender = Math.round(performance.now() - _dt0);
    if (_dm) {
      try { render(performance.now()); } catch (e) { console.warn('deferred mag render fail', id, e); }
      _dd.afterRender = Math.round(performance.now() - _dt0);
      if (window.__prewarmMags) window.__prewarmMags.rendered.push(id);
      playerModel.prewarmDroppedMagsHide(id); _dm = false;
    } else {
      // 世界后处理管线已由 K-50 完整 render 编译完成；其余枪走直出路径上传各自 VBO/贴图/材质程序即可
      camera.layers.enable(2);
      renderer.setRenderTarget(null); renderer.autoClear = true; renderer.clear();
      renderer.render(scene, camera);
    }
    if (id === 'ax338') window.__prewarmCasing = true;
  } catch (e) {
    console.warn('deferred gun prewarm fail', id, e);
    if (_dm && playerModel && playerModel.prewarmDroppedMagsHide) { try { playerModel.prewarmDroppedMagsHide(id); } catch (x) { } }
    if (window.__prewarmMags && _dm) window.__prewarmMags.failed.push(id);
  } finally {
    if (_casing) { try { _casing.visible = false; } catch (e) { } }
    for (const [o, v, vv] of restoreCull) { try { o.frustumCulled = v; if (vv !== undefined) o.visible = vv; } catch (e) { } }
    for (const fn of restoreFx) { try { fn(); } catch (e) { } }
    if (_isFirst) {
      for (const d of dronePool) { try { d.active = false; d.mesh.visible = false; if (d.spot) d.spot.intensity = 0; } catch (e) { } }
      try { drones.length = 0; } catch (e) { }
    }
    _dd.beforeEnd = Math.round(performance.now() - _dt0);
    _deferredEndWarm(sv);
    _dd.afterEnd = Math.round(performance.now() - _dt0);
    if (_isFirst) window.__deferredK50Detail = _dd;
  }
}
function _deferredWarmSweep() {
  const sv = _deferredBeginWarm();
  try {
    const _pws = (world && world.spawn) || { x: 0, y: 0.05, z: 95, yaw: 0 };
    if (playerModel) playerModel.root.visible = false;
    for (const pitch of [0.0, -0.22]) {
      camera.position.set(_pws.x, _pws.y + 1.65, _pws.z - 0.19);
      camera.rotation.set(pitch, _pws.yaw || 0, 0, 'YXZ');
      camera.fov = 102; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      camera.layers.enable(2);
      renderer.setRenderTarget(null); renderer.autoClear = true; renderer.clear(); renderer.render(scene, camera);
    }
  } catch (e) { console.warn('deferred sweep prewarm fail', e); }
  finally { _deferredEndWarm(sv); }
}
function _deferredWarmScope() {
  if (!weapons || !weapons.rigs || !weapons.rigs.ax338) return;
  const sv = _deferredBeginWarm();
  try {
    const _pws = (world && world.spawn) || { x: 0, y: 0.05, z: 95, yaw: 0 };
    player.x = _pws.x; player.y = _pws.y; player.z = _pws.z; player.yaw = _pws.yaw || 0; player.pitch = 0;
    weapons.scoped = false; weapons.adsBlend = 0; weapons.recoil = 0; weapons.recoilRot = 0; weapons.reloadAmt = 0;
    playerModel.activeGunId = null;
    weapons.equip('ax338');
    weapons.equipT = 1; weapons.reloadAmt = 0; weapons.recoil = 0; weapons.recoilRot = 0;
    weapons.adsBlend = 1; weapons.scoped = true;
    playerModel.sprinting = false;
    playerModel.root.visible = true;
    playerModel.setGun('ax338');
    camera.position.set(player.x, player.y + 1.65, player.z - 0.19); camera.rotation.set(0, 0, 0, 'YXZ'); camera.fov = settings.fov || 78;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.layers.enable(2);
    playerModel.update(0.016, player, weapons, true, true, { firstPerson: true, lookDX: 0, lookDY: 0 });
    gameState = 'playing';
    try { render(performance.now()); } catch (e) { console.warn('deferred scope render fail', e); }
    if (!IS_TOUCH) { try { render(performance.now()); } catch (e) { } }
    try { renderer.compile(scopeOverlayScene, scopeOverlayCam); } catch (e) { }
  } catch (e) { console.warn('deferred scope prewarm fail', e); }
  finally { _deferredEndWarm(sv); }
}
function _deferredWarmCompileAll() {
  // 旧加载页里最重的一步 renderer.compile(scene, camera/vmCam)（全场景所有可见材质程序一次编译，~143 个 program）
  // 放到后台最后一步：保证一局中后期新进视野的材质/枪模不会首次出现时现编译卡顿，同时完全不阻塞加载页。
  const sv = _deferredBeginWarm();
  try {
    const _pws = (world && world.spawn) || { x: 0, y: 0.05, z: 95, yaw: 0 };
    player.x = _pws.x; player.y = _pws.y; player.z = _pws.z; player.yaw = _pws.yaw || 0; player.pitch = 0;
    camera.position.set(_pws.x, 1.70, _pws.z - 0.19); camera.rotation.set(0, _pws.yaw || 0, 0, 'YXZ'); camera.fov = settings.fov || 78;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.layers.enable(2);
    try { playerModel.root.visible = true; playerModel.setPrewarmAll(true); } catch (e) { }
    try { renderer.compile(scene, camera); } catch (e) { }
    try { if (vmCam) renderer.compile(scene, vmCam); } catch (e) { }
  } catch (e) { console.warn('deferred compileAll prewarm fail', e); }
  finally { _deferredEndWarm(sv); }
}
function runDeferredPrewarm() {
  if (window.__deferredPrewarm && window.__deferredPrewarm.state === 'running') return;
  // 首块预热当前模式开局真正握在手里的枪：Act1 初始主武器 MP-9（K-50 固定副武器）；旧港 legacy 为 K-50。
  // 这样即使用户跳过开场立刻点开始，点击事件也会排在首块之后处理，进入对局时首把枪已完整预热。
  const _firstId = (world && world.mode === 'act1') ? 'mp9' : 'k50';
  const _gunOrder = [_firstId, ...WEAPON_ORDER.filter(x => x !== _firstId)];
  const tasks = _gunOrder.map(gid => [gid, () => _deferredWarmGun(gid)]);
  tasks.push(['sweep', () => _deferredWarmSweep()], ['scope', () => _deferredWarmScope()], ['compileAll', () => _deferredWarmCompileAll()]);
  const info = { state: 'running', total: tasks.length, progress: '0/' + tasks.length, done: [], times: {}, first: _firstId, startedAt: Math.round(performance.now()) };
  window.__deferredPrewarm = info;
  let i = 0;
  const finish = (state) => {
    info.state = state; info.progress = i + '/' + tasks.length;
    info.totalMs = Math.round(performance.now() - info.startedAt);
    window.__prewarmDeferredTiming = info;
    try { if (window.__prewarmPrograms) window.__prewarmPrograms.afterDeferred = renderer.info.programs ? renderer.info.programs.length : 0; } catch (e) { }
  };
  const schedule = (fn) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(fn, 0));
    else setTimeout(fn, 16);
  };
  const next = () => {
    if (gameState !== 'menu') { finish('stopped:' + gameState); return; }
    if (i >= tasks.length) { finish('done'); return; }
    const name = tasks[i][0], fn = tasks[i][1]; i++;
    const t0 = performance.now();
    try { fn(); } catch (e) { console.warn('deferred prewarm fail', name, e); }
    info.done.push(name); info.times[name] = Math.round(performance.now() - t0); info.progress = i + '/' + tasks.length;
    // 每个步骤之间让出一帧：确保菜单/开场字幕先完成一次绘制，再进入下一个同步预热块
    schedule(next);
  };
  // 等主菜单/开场首帧真正上屏后再开始第一个重块（否则会阻塞 loading 隐藏后的首次绘制）
  schedule(() => schedule(next));
  return info;
}

// ============================================================
//  BUILD 68.7.5：加载提速 —— GLB 并行预取表
//  boot() 一开始就把本局首屏需要的枪模/瞄具/手臂/敌人 GLB 全部并发 fetch 成 ArrayBuffer，
//  与 mountWorldMode（地形/材质/道具构建）重叠；后续 GLTFLoader.parseAsync 直接解析内存数据，不再串行等网络。
// ============================================================
const _GLB_PREFETCH = new Map();
function prefetchGLB(url) {
  let p = _GLB_PREFETCH.get(url);
  if (!p) {
    p = fetch(url, { cache: 'force-cache' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); });
    p.catch(() => { }); // 预取失败不产生未处理拒绝；调用方 await 时会捕获并回退 loadAsync
    _GLB_PREFETCH.set(url, p);
  }
  return p;
}
function startGLBPrefetch() {
  try {
    const urls = [];
    // BUILD 68.7.5：枪模/瞄具/手臂 GLB 已做共享贴图去重（URL 必须换新版本号）；敌人 GLB 未改，继续用 68.7.4 命中旧缓存
    const vWeapon = '68.7.5';
    const vEnemy = '68.7.4';
    for (const id of WEAPON_ORDER) {
      const d = WEAPONS[id]; if (!d) continue;
      if (d.file) urls.push('./assets/models/weapons/' + d.file + '?v=' + vWeapon);
      if (d.optic) urls.push('./assets/models/weapons/' + d.optic + '?v=' + vWeapon);
    }
    urls.push('./assets/models/weapons/fp_arms.glb?v=' + vWeapon);
    for (const t of Object.keys(ENEMY_TYPES)) { const d = ENEMY_TYPES[t]; if (d && d.file) urls.push('./assets/models/enemies/' + d.file + '?v=' + vEnemy); }
    for (const u of new Set(urls)) prefetchGLB(u);
  } catch (e) { console.warn('glb prefetch init failed', e); }
}

async function boot() {
  const _bootT0 = performance.now(); let _curStageText = '正在同步武装模块…', _loadTick = 0;
  const bar = $('loadBar'), txt = $('loadText'), pctBig = $('loadPctBig');
  const _setLoadCore = (p, s) => { const pct = Math.round(clamp(p, 0, 1) * 100); if (bar) bar.style.width = pct + '%'; if (pctBig) pctBig.textContent = pct + '%'; if (s) _curStageText = s; if (txt) txt.textContent = _curStageText; };
  // 真实进度计时器：每 0.5s 把当前阶段+已耗时写到进度文字，长阶段也能看见页面仍在工作
  _loadTick = setInterval(() => { if (txt) txt.textContent = `${_curStageText} · ${((performance.now() - _bootT0) / 1000).toFixed(1)}s`; }, 500);
  try {
    const setLoad = _setLoadCore;
    setLoad(0.02, '正在同步武装模块…');
    applyAudioSettings();
    // 移动端 / 桌面端：首次 pointerdown / touchstart / keydown 解锁 WebAudio
    const unlockAudio = () => { try { if (audio.ctx) audio._kickResume(); audio.unlock(); } catch (e) { } };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio);
    // BUILD 67.9：音频加载链 = 4 路限流 fetch（5 次退避重试）→ AudioContext 建链 → 全量解码完成（枪声优先/3 次解码重试/枪声补抓）；加载页必须等它完成
    // 这样无论用户是否在加载中提前点屏，都不会出现「首次打开只有合成回退音、刷新一次才正常」的 ctx/buffers 竞态
    const audioReady = audio.load().then(async () => { try { await audio.unlock(); } catch (e) { } }).catch(() => { });
    // BUILD 68.7.5：GLB 并行预取（枪模/瞄具/第一人称手臂/敌人），与场景构建 & 音频解码重叠下载
    startGLBPrefetch();
    // 世界（BUILD 68：默认第一幕；?mode=legacy 或主菜单开关可切回 BUILD 67.9 旧港，互斥驻留）
    await mountWorldMode(INITIAL_WORLD_MODE, {
      buildOpts: {
        isMobile: IS_TOUCH,
        hdTex: !IS_TOUCH || /[?&]hdtex=1/.test(location.search),
        onProgress: (o) => {
          const p = o.p ?? 0;
          const names = { sky: '正在渲染风暴云层…', textures: '正在加载地表与金属材质…', props: '正在部署港口设施…', props2: '正在构建检查站防线…', map: '正在生成封锁区地形…', act1_textures: '正在加载第一幕地表与金属材质…', act1_build: '正在生成第一幕街区与防线…' };
          setLoad(0.05 + p * 0.55, names[o.stage] || '正在构建场景…');
        },
      },
    });
    if (worldMode === 'act1') setLoad(0.60, '第一幕 · 遗忘之港场景就绪…');
    setLoad(0.64, '装配武器视图模型…');
    // BUILD 68.7.5：枪模共享贴图（tex_shared）在 9 个 GLB 间复用 → 开启 Three 图片缓存，每张共享贴图只 fetch/解码一次
    try { THREE.Cache.enabled = true; } catch (e) { }
    await weapons.load((p) => setLoad(0.64 + p * 0.13, '装配写实武器与瞄具…'), _GLB_PREFETCH);
    weapons.setEnvironment(scene.environment);
    setLoad(0.78, '部署第一人称手臂与写实枪械装配…');
    await playerModel.load(weapons, (p) => setLoad(0.78 + p * 0.06, '部署第一人称手臂与写实枪械装配…'), _GLB_PREFETCH);
    scene.add(playerModel.root);
    setLoad(0.84, '部署敌对单位…');
    enemies = new EnemySystem(scene, world, { isMobile: IS_TOUCH, skinOk: /[?&]skin=1/.test(location.search) || (!!renderer.capabilities.floatVertexTextures && !IS_TOUCH && !/[?&]skin=0/.test(location.search)) });
    enemies.setWorld(world); enemies.setEmberDrops(worldMode === 'act1');
    await enemies.load((p) => setLoad(0.84 + p * 0.1, '生成敌对单位…'), _GLB_PREFETCH);
    enemies.preload(scene);
    scene.traverse(o => { if (o.isLight) o.layers.enable(2); }); // BUILD 55：狙击开镜 viewmodel 叠加通道（layer 2）也要吃到场景灯光
    // BUILD 67.5：移除此处与 prewarmPipeline 首枪 renderer.compile(scene, camera) 重复的同步全场景编译（首屏约省一轮全量 shader 编译）
    setLoad(0.95, '校准渲染管线…');
    enemies.onPlayerHit = (dmg, e) => damagePlayer(dmg, e);
    enemies.onEnemyShoot = (e) => audio.enemyAttack(e);
    enemies.onKill = (e, isHead) => { killEntity(e, isHead, killCtx || {}); };
    setupComposer();
    initFxPools(); initPulseFx();
    bindSettingsUI(); syncSettingsUI();
    applyQuality();
    resize();
    // BUILD 59/67：加载页内完成音效预解码 + 无人机池/全枪/狙击镜着色器预热；失败自动降级不阻塞进入游戏
    let _prewarnDegraded = false;
    if (BOOT_RETRY) {
      setLoad(0.95, '快速启动模式 · 跳过重复预热…');
      window.__bootDegraded = 'retry-fastboot';
    } else {
      // BUILD 68.7.5：加载页只做音效/无人机池等轻量关键准备，不再阻塞等待全枪管线渲染；
      // 所有枪（含首把 K-50）、广角扫视、狙击镜通道都在菜单/开场期间后台完成（runDeferredPrewarm）
      try { await prewarmPipeline(setLoad, audioReady, { guns: [], sweep: false, scope: false, lowRes: false }); }
      catch (e) {
        console.warn('prewarm degraded', e); _prewarnDegraded = true; window.__bootDegraded = 'prewarm-failed:' + (e && e.message || e);
        try { playerModel.root.visible = false; weapons.unEquip(); } catch (x) { }
        try { settings.quality = 'low'; applyQuality(); resize(); } catch (x) { }
        setLoad(0.97, '性能预热已跳过 · 低负载模式…');
        await new Promise(r => setTimeout(r, 0));
      }
    }
    // BUILD 67.5：正常路径已在 prewarmPipeline 内 await audioReady + 预解码；仅在快速重试降级路径等待音频，且上限从 1200ms 降到 300ms
    if (audioReady && BOOT_RETRY) { try { await Promise.race([audioReady, new Promise(r => setTimeout(r, 4500))]); } catch (e) { } try { await Promise.race([audio.unlock(), new Promise(r => setTimeout(r, 4500))]); } catch (e) { } }
    // 初始 UI 状态（取消原 60ms 固定等待，仅保留一帧让出）
    $('hud').classList.add('hidden');
    await new Promise(r => setTimeout(r, 0));
    setLoad(1, '部署完成');
    clearInterval(_loadTick);
    window.__loadTiming = { totalMs: Math.round(performance.now() - _bootT0), degraded: window.__bootDegraded || null, prewarm: window.__prewarmTiming || null };
    try { sessionStorage.removeItem('rt_boot_retry'); } catch (e) { }
    $('loading').classList.add('hidden');
    $('hud').classList.add('hidden');
    gotoMenu();
    if (params.get('autostart') === '1') { try { audio.unlock(); } catch (e) { } startGame(); }
    else if (params.get('skipintro') !== '1') { startOpening(); }
    // BUILD 68.7.5：菜单/开场字幕（不透明 DOM）覆盖期间后台预热剩余 5 把枪 / 广角扫视 / 狙击镜通道；已直接进入对局则不启动
    if (gameState === 'menu' && !BOOT_RETRY) { try { runDeferredPrewarm(); } catch (e) { console.warn('deferred prewarm start fail', e); } }
    if (FREEZE) { try { stepGame(0.016, performance.now()); } catch (e) { console.error(e); } }
    window.__build = 'BUILD 68.7.7'; window.__renderDebug = { ...(window.__renderDebug || {}), viewmodelLayer: 2, worldLayer: 0, depthClearBetween: true, viewmodelPostProcessed: false, viewmodelPostProcessedNote: 'viewmodel overlay after DoF/SSAO/SSR/grade (always sharp, never clips on walls)', build67: true, build675: true, build6775: true, build678: true, build679: true, build68: true, build681: true, build682: true, build683: true, build684: true, build685: true, build686: true, build687: true, build68Stage: '8.7.6 load-fast: glb-prefetch + skip-hidden-soldier + deferred-prewarm + shared-gun-textures + ax338-casing-prewarm', orientationHint: 'portrait -> compact top banner, pointer-events:none, dismissible, shown from loading/menu/opening through play', gunAudioVer: 68, gyroInvertY: true, settingsSidebar: true, reloadScale: 1.15, reloadSnappier: true, gunClarity: 'presence-air-snap-v1' };
    window.__audioProbe = () => audio.getProbeLevel();
    window.__ready = true;
    // BUILD 68.7.5：首屏就绪 3.5s 后，把本次已加载同源资源列表交给 Service Worker 写入 CacheStorage
    // （此时浏览器 HTTP 缓存仍在 max-age 内，force-cache 不会再走流量）；同版本下次打开全部直接命中缓存。
    try {
      setTimeout(() => {
        try {
          if (!('serviceWorker' in navigator)) return;
          if (!(location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) return;
          const urls = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.indexOf(location.origin) === 0 && !/\/sw\.js(\?|$)/.test(u));
          if (!urls.length) return;
          window.__swWarmUrls = urls.length;
          navigator.serviceWorker.ready.then(reg => {
            if (reg && reg.active) { reg.active.postMessage({ type: 'cache-urls', urls, version: '68.7.7' }); window.__swCacheMsg = 'sent:' + urls.length; }
            else if (navigator.serviceWorker.controller) { navigator.serviceWorker.controller.postMessage({ type: 'cache-urls', urls, version: '68.7.7' }); window.__swCacheMsg = 'sent-controller:' + urls.length; }
          }).catch(e => { window.__swCacheMsg = 'ready-error:' + (e && e.message || e); });
        } catch (e) { }
      }, 3500);
    } catch (e) { }
    // 调试 / 自动化接口
    window.__game = {
      get state() { return gameState; }, player, combat, settings, weapons, playerModel, enemies, get world() { return world; }, get worldMode() { return worldMode; }, get act1() { return world && world.mode === 'act1' ? world : null; }, get seed() { return (world && world.seed != null) ? world.seed : null; }, get act1Runtime() { return act1Runtime; }, camera, renderer, input, audio,
      triggerAct1Interact, chooseRogueOption, closeAct1Modal, openRogueChoice, grantWeaponUnlock, handleStationInteract, getNearbyStation: () => world && world.getNearbyStation ? world.getNearbyStation(player.x, player.z) : null,
      get runGraph() { return act1Runtime && act1Runtime.runGraph ? act1Runtime.runGraph : null; }, getRunGraphDebug: () => window.__runGraphDebug, chooseRunGraphDoor,
      tryOpenArmory, armoryGateInfo, getArmoryAccessDebug: () => publishArmoryAccessDebug(),
      getLoadoutDebug: () => publishLoadoutDebug(), tryCarryWeapon, removeCarriedWeapon: (id) => removeFromLoadout(id, { source: 'api' }),
      getKillAudioDebug: () => audio.getKillAudioDebug ? audio.getKillAudioDebug() : (audio.__sampleStats || null),
      getPoolDebug: () => enemies.getPoolDebug ? enemies.getPoolDebug() : null,
      switchWorld, disposeWorld, mountWorldMode, getWorldStats: () => worldLifecycle.getStats(), worldLifecycle, probeAudio: () => audio.getProbeLevel(), handleWorldModeBtn: () => { const b = $('btnWorldMode'); if (b) b.click(); },
      get weaponDefs() { return WEAPONS; }, get weaponOrder() { return WEAPON_ORDER; }, tryShoot, finishReload, reserveCap,
      startGame, openPause, closePause, chooseCard, addXP, switchWeapon, useSkill, upgradeItem, startReload, openLevelUp,
      damagePlayer, spawnDmgText, applyQuality, openMenuSettings, startOpening, finishOpening,
      unlockAll() {
        for (const id of WEAPON_ORDER) if (!combat.owned[id]) { combat.owned[id] = true; combat.levels[id] = combat.levels[id] || 1; giveAmmoFull(id); }
        for (const k of SKILL_KEYS) { combat.skills[k].unlocked = true; combat.skills[k].lvl = combat.skills[k].lvl || 1; }
        combat.drone.unlocked = true; combat.drone.lvl = combat.drone.lvl || 1; combat.drone.deployed = true; ensureDrones();
        autoCarryOwnedUpToLimit();
        refreshWeaponBar(); refreshSkillBar(true); refreshAuxBar();
      },
      giveLevels(n) { for (let i = 0; i < n; i++) { combat.xp += combat.xpNeed; addXP(0); } },
      chooseFirst() { chooseCard(0); },
      renderNow() { render(performance.now()); },
      tick(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) stepGame(dt, performance.now()); },
      look(dx, dy, sens) { applyLookDelta(dx, dy, sens || settings.sensMouse, false); },
      stepGame, showKillEmblem, showKillBanner, hideKillEmblem, showHitmarker, killEntity, addFeed, weaponIconSvg, saveProgress, loadProgress,
      get floats() { return floats; },
      get composer() { return composer; }, get bloomPass() { return bloomPass; }, get ssaoPass() { return ssaoPass; }, get ssrPass() { return ssrPass; },
      get scene() { return scene; }, get pHoles() { return pHoles; },
      get dofPass() { return dofPass; }, get scopeClassic() { return settings.scopeMode !== 'pip'; }, get scopeDebug() { return window.__scopeDebug; }, get dofDebug() { return window.__dofDebug; },
      get devColliderOn() { return devColliderOn; },
      setDevCollider(v) { devColliderOn = !!v; try { world.setColliderDebug(devColliderOn); } catch (e) { } const dc = $('devCollider'); if (dc) { dc.textContent = '显示碰撞体线框：' + (devColliderOn ? '开' : '关'); dc.classList.toggle('on', devColliderOn); } },
      setDofStrong(k) { DOF_STRONG_OVERRIDE = Math.max(0, Math.min(3, +k || 0)); dofApplyUniforms(); },
      spawnImpactFx, impactKindAt, spawnDust, spawnChips, spawnStreaks, spawnSpark, spawnBulletHole, spawnGroundImpact, groundFxStats,
      get touchDebug() { return { editing: editingLayout, sel: layoutSel ? { ...layoutSel } : null, hud: settings.touch.hud, btns: settings.touch.btns }; },
      get build67() { return { loadTiming: window.__loadTiming, prewarm: window.__prewarmTiming, bootDegraded: window.__bootDegraded || null, adsMode: { ...settings.adsMode }, keys2: { ...settings.keys2 }, magDrop: playerModel.getMagDropDebug ? playerModel.getMagDropDebug() : null, groundFx: typeof groundFxStats === 'function' ? groundFxStats() : null, prewarmMags: window.__prewarmMags || null, prewarmDeferred: window.__prewarmDeferredTiming || window.__deferredPrewarm || null, prewarmDetail: window.__prewarmDetail || null, audioPrewarm: window.__audioPrewarm || null, audioVer: audio.audioVer, audioReady: !!audio.ready, mechBuffers: audio.buffers ? Object.keys(audio.buffers).filter(k => /^mech_/.test(k)).length : 0 }; },
    };
  } catch (err) {
    console.error(err);
    clearInterval(_loadTick);
    const msg = '加载失败：' + (err && err.message ? err.message : err);
    if ($('loadText')) $('loadText').textContent = msg + '（已准备重试/降级）';
    const rb = $('loadRetry');
    if (rb) {
      rb.style.display = 'inline-flex';
      rb.onclick = () => {
        try { sessionStorage.setItem('rt_boot_retry', '1'); } catch (e) { }
        try { const u = new URL(location.href); u.searchParams.set('retry', '1'); if (!u.searchParams.get('quality')) u.searchParams.set('quality', 'low'); location.href = u.toString(); }
        catch (e) { location.reload(); }
      };
    }
    window.__ready = true; window.__bootError = String(err && err.stack || err);
    window.__bootTimingError = Math.round(performance.now() - _bootT0);
    window.__bootRetry = () => { if (rb) rb.click(); };
  }
}

// 切后台自动暂停（避免回来时被围殴）；同时落盘进度，防止刷新/关页丢档
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saveProgress(); if (gameState === 'playing') openPause(); }
});
window.addEventListener('pagehide', saveProgress);
window.addEventListener('beforeunload', saveProgress);

// 菜单期间 HUD 应隐藏：用状态驱动（每次进 playing 显示）
function setHudVisible(v) { $('hud').classList.toggle('hidden', !v); }
// 在游戏开始/暂停/回菜单时同步 HUD 显示
const _startGame = startGame;
startGame = function () { _startGame(); setHudVisible(true); };
const _gotoMenu = gotoMenu;
gotoMenu = function () { _gotoMenu(); setHudVisible(false); };

publishArmoryAccessDebug();
if (FREEZE) { lastT = performance.now(); } else requestAnimationFrame(frame);
boot();