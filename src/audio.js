// ============================================================
//  音频 v46：真实枪声采样 + 无畏契约原版 1~4 杀降半个八度 + 普通 5 连杀及以后比 4 杀高一个半音 + 官方 5th/6th 五杀音（仅用于每波最后一杀，降半个八度）+ 同调去头钟声尾音 + 大厅深混响（烘焙进采样）+ 全部分类音量独立可调
//  · 枪声主体永远是原始采样；不再叠加合成噪声/瞬态/锯齿层（v34 声音变怪的原因已移除）
//  · 低频：总线前 low-shelf + 同采样低通低频层 + 重武器专用下潜层（仍来自采样本身）/ 极短 sub
//  · 空间：共享卷积 Reverb 发送（武器房间感/狙击长尾），干声比例保持为主
//  · gunBus(枪声) / enemyBus(敌方) / sfx(战斗交互) / stepBus(脚步) / ambBus(环境) / uiBus(界面) → master(主音量) → 压缩/限幅 → destination
//  · killBus/killOut 独立输出（受主音量 + 击杀确认音量控制），不经过枪声压缩器；敌人枪声支持 HRTF PannerNode
// ============================================================
export class GameAudio {
  constructor() {
    this.ctx = null; this.ready = false; this.buffers = {}; this.raw = null;
    this.master = null; this.comp = null; this.makeup = null;
    this.sfx = null; this.gunBus = null; this.enemyBus = null; this.uiBus = null; this.killBus = null; this.killOut = null; this.stepBus = null; this.ambBus = null;
    this.verbIn = null; this.verbInRoom = null; this.verbConv = null; this.verbConvRoom = null; this.verbOut = null; this.verbOutRoom = null; this.gunComp = null; this._noiseBuf = null; this._lastVerbMode = 'open';
    this.volume = 0.8; this.killVol = 1.0; this.gunVol = 1.0; this.enemyVol = 1.0; this.sfxVol = 1.0; this.stepVol = 1.0; this.ambVol = 1.0; this.uiVol = 1.0; this.lastStep = 0; this.enemyShotTick = 0;
    this.droneNodes = null; this.audioOff = {};
    this.__sampleStats = { played: 0, fallback: 0, pending: 0, mechPlayed: 0, mechFallback: 0, axCrackPlayed: 0, lastMech: '', lastMechSample: '', lastGun: '', lastGunSample: '', killed: 0, killFallback: 0, lastKill: 0, lastKillName: '', fallbackByKind: {}, killChoked: 0, chokeEvents: 0, lastKillChoke: null, lastKillAtMs: 0, lastKillGapMs: null, lastKillEvents: [] };
    // BUILD 68.7.1：同一时间只保留最新一条击杀确认音（新音触发前 choke 掉上一条未播完的语音）
    this._killVoices = []; this._killFallbackVoices = [];
    this.deaf = false;
    // BUILD 63：雨声遮挡低通 + 材质脚步 + Hitmarker 分层提示
    this.rainHP = null; this.rainLP = null; this.rainGain = null; this.rainBaseGain = 0.145; this.rainShelter = 0; this.rainCorridor = false; this.rainLog = { shelter: 0, cut: 6500, mode: 'open', corridor: false, gain: 0.145 };
    // BUILD 68：只读 AnalyserNode 旁路探针（接在总限幅输出处，不改主链与 8 路总线音量）
    this.analyser = null; this._analyserBuf = null;
    // 采样映射：pistol_1/2、smg_1/2、shotgun_1/2、rifle_1/2、sniper_1/2、enemy_1/2
    this.gunMap = {
      k50: ['pistol_1', 'pistol_2'],
      mp9: ['smg_1', 'smg_2'],
      m890: ['shotgun_1'],
      vx47: ['rifle_1', 'rifle_2'],
      ax338: ['sniper_1', 'sniper_2'],
      aa12: ['shotgun_2'],
      enemy: ['enemy_1', 'enemy_2'],
    };
    this.gunKind = { k50: 'pistol', mp9: 'smg', m890: 'shotgun', vx47: 'rifle', ax338: 'sniper', aa12: 'shotgun', enemy: 'rifle' };
    this.killTiers = ['kill_1', 'kill_2', 'kill_3', 'kill_4', 'kill_5'];
    this.killTierHi = 'kill_5_hi';
    this.audioVer = '68.7.1';
    this.samples = [
      'pistol_1', 'pistol_2', 'smg_1', 'smg_2', 'rifle_1', 'rifle_2', 'shotgun_1', 'shotgun_2', 'sniper_1', 'sniper_2', 'enemy_1', 'enemy_2',
      'step_1', 'step_2', 'step_3', 'step_4', 'step_5', 'step_6',
      'kill_1', 'kill_2', 'kill_3', 'kill_4', 'kill_5', 'kill_5_hi', 'kill_cello',
      'sfx_hit', 'sfx_head', 'sfx_pickup', 'sfx_level', 'sfx_unlock', 'sfx_ui', 'sfx_deny', 'sfx_equip', 'sfx_magout', 'sfx_magin', 'sfx_bolt', 'sfx_dry', 'sfx_reload', 'sfx_over', 'sfx_wave', 'sfx_pulse', 'sfx_dash', 'sfx_focus', 'sfx_hurt', 'sfx_death',
      // BUILD 67.5 (v51)：真实 CC0 枪械换弹/拉栓实录（Free Firearms SFX Library, CC0-1.0；见 CREDITS.txt）
      'mech_pistol_magout', 'mech_pistol_magin', 'mech_pistol_rack',
      'mech_rifle_magout', 'mech_rifle_magin', 'mech_rifle_rack', 'mech_rifle_boltback', 'mech_rifle_boltclose',
      'mech_sniper_magout', 'mech_sniper_magin', 'mech_bolt_lift', 'mech_sniper_boltback', 'mech_sniper_boltclose', 'mech_sniper_rack',
      'mech_drum_out', 'mech_drum_in', 'mech_drum_lock', 'mech_shotgun_shell', 'mech_shotgun_close', 'mech_shotgun_pump',
    ];
    // 外部 CC0 素材加工提示音（VSCO-2 CE 大提琴 / Kenney UI Audio）；击杀确认改为真实钟/鼓/锣 CC0 采样（v38）
    this.sfxMap = {
      magOut: ['sfx_magout', 1.0], magIn: ['sfx_magin', 1.0], bolt: ['mech_sniper_boltback', 1.15], equip: ['mech_pistol_magin', 0.62],
      // BUILD 67.5：分枪型真实机械音效（CC0 实录，失败时由 mech() 的 _mechFallback 回退到原有合成音）
      magOutPistol: ['mech_pistol_magout', 1.30], magInPistol: ['mech_pistol_magin', 1.25], slidePistol: ['mech_pistol_rack', 1.08],
      magOutRifle: ['mech_rifle_magout', 1.15], magInRifle: ['mech_rifle_magin', 1.18], rackRifle: ['mech_rifle_rack', 1.12], chargeRifle: ['mech_rifle_boltback', 0.88],
      magOutSniper: ['mech_sniper_magout', 1.15], magInSniper: ['mech_sniper_magin', 1.55],
      boltLift: ['mech_bolt_lift', 1.22], boltClose: ['mech_sniper_boltclose', 1.08], rackSniper: ['mech_sniper_rack', 0.98],
      drumOut: ['mech_drum_out', 1.28], drumIn: ['mech_drum_in', 1.12], magLock: ['mech_drum_lock', 1.20], heavyLock: ['mech_sniper_magin', 1.25],
      shellIn: ['mech_shotgun_shell', 1.20], pump: ['mech_shotgun_pump', 1.05], rackFast: ['mech_rifle_boltclose', 1.05], rackShotgun: ['mech_shotgun_close', 1.08], rackSniperShort: ['mech_sniper_boltclose', 1.05],
      dry: ['sfx_dry', 1.35], hit: ['sfx_hit', 1.15], head: ['sfx_head', 1.25], pickup: ['sfx_pickup', 1.05],
      level: ['sfx_level', 1.25], unlock: ['sfx_unlock', 1.18], ui: ['sfx_ui', 1.45], deny: ['sfx_deny', 1.0],
      // BUILD 67.75：原 reloadDone/tap/equip 仍走旧合成/旧提示音 → 全部换成 CC0 实录机械采样，换弹过程不再混入“自己的声音”
      tap: ['mech_drum_lock', 0.60], reloadDone: ['mech_rifle_boltclose', 0.42],
      hurt: ['sfx_hurt', 1.0], pulse: ['sfx_pulse', 1.0], dash: ['sfx_dash', 1.05],
      focus: ['sfx_focus', 1.0], over: ['sfx_over', 1.1], overload: ['sfx_over', 1.1], wave: ['sfx_wave', 1.1], death: ['sfx_death', 1.05],
    };
    this.mechFallback = {
      magOutPistol: 'magOut', magInPistol: 'magIn', slidePistol: 'slide',
      magOutRifle: 'magOut', magInRifle: 'magIn', rackRifle: 'charge', chargeRifle: 'charge',
      magOutSniper: 'drumOut', magInSniper: 'heavyLock', boltLift: 'boltLift', boltClose: 'bolt', rackSniper: 'bolt',
      drumOut: 'drumOut', drumIn: 'heavyLock', magLock: 'magLock', heavyLock: 'heavyLock',
      shellIn: 'shellIn', pump: 'pump', bolt: 'bolt', rackFast: 'boltClose', rackShotgun: 'pump', rackSniperShort: 'boltClose',
      tap: 'magLock', reloadDone: 'reloadDone', equip: 'equip',
    };
    this._loadMissing = []; this._loadRetries = 0;
    this._mechPrewarm = null;
    // BUILD 67.9：音频初始化状态机 — 防止加载完成前的首次触摸/按键提前 unlock 把 ctx 建好却跳过解码，导致首次打开只有合成回退音、刷新后才正常
    this._unlockPromise = null; this._decodePromise = null; this._decodeDone = false; this._ambStarted = false; this._loadDone = false;
  }
  // BUILD 67.75：音频加载改为「4 路限流 + 失败重试」——原 65 个 MP3 全并发在 GitHub Pages 偶发 503 时会静默漏掉枪声/机械采样，
  // 导致枪声消失或退回旧合成音。现在枪声样本排在最前，单文件最多 5 次重试（指数退避），全部加载完成后再进入 prewarm。
  async _fetchSample(n, tries = 5) {
    for (let k = 0; k < tries; k++) {
      try {
        const url = `./assets/audio/${n}.mp3?v=${this.audioVer}` + (k ? `&r=${k}` : '');
        const r = await fetch(url, { cache: k ? 'reload' : 'default' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const ab = await r.arrayBuffer();
        if (!ab || ab.byteLength < 500) throw new Error('empty audio body');
        return ab;
      } catch (e) {
        if (k === tries - 1) console.warn('audio fetch fail', n, e && e.message || e);
        else { this._loadRetries++; await new Promise(r => setTimeout(r, 140 + 190 * k)); }
      }
    }
    return null;
  }
  async load() {
    const out = {}; const order = this.samples.slice();
    const q = order.slice(); const workers = 4;
    await Promise.all(Array.from({ length: workers }, async () => {
      while (q.length) { const n = q.shift(); const ab = await this._fetchSample(n); if (ab) out[n] = ab; }
    }));
    // 第二遍串行补齐漏网文件（含枪声 12 条优先）
    const miss = order.filter(n => !out[n]);
    for (const n of miss) { const ab = await this._fetchSample(n, 4); if (ab) out[n] = ab; }
    this.raw = out; this._loadMissing = order.filter(n => !out[n]); this._loadDone = true;
    window.__audioLoad = { loaded: Object.keys(out).length, total: order.length, missing: this._loadMissing.slice(), retries: this._loadRetries, ver: this.audioVer, decoded: 0, gunBuffers: 0, gunTotal: 12, decodeFails: [], missingGuns: [] };
    // BUILD 67.9：若加载期间用户已触摸/按键提前创建了 AudioContext，fetch 完成后主动补解码，绝不把「ctx 已建但 buffers 为空」留给游戏
    if (this.ctx && !this._decodeDone) { try { await this._ensureDecoded(); } catch (e) { console.warn('audio post-load decode fail', e && e.message || e); } }
  }
  _kickResume() {
    if (!this.ctx || this.ctx.state === 'running') return;
    try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { }
  }
  _buildContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    // 击杀确认独立总线：只受主音量与击杀音量控制，不经过枪声压缩器
    this.killOut = c.createGain(); this.killOut.gain.value = this.volume; this.killOut.connect(c.destination);
    const killLim = c.createWaveShaper();
    const kCurve = new Float32Array(4097);
    for (let i = 0; i < kCurve.length; i++) { const x = (i / (kCurve.length - 1)) * 2 - 1, a = Math.abs(x); kCurve[i] = a <= 0.86 ? x : Math.sign(x) * (0.86 + 0.14 * Math.tanh((a - 0.86) / 0.14)); }
    killLim.curve = kCurve; killLim.oversample = '2x';
    this.killBus = c.createGain(); this.killBus.gain.value = 1.0; this.killBus.connect(killLim); killLim.connect(this.killOut);
    // 枪声 / 普通音效总线（BUILD 67.8）：gunBus → 枪声胶水压缩 → master → 总线压缩 → 补偿 → 软限幅（峰值上限 0.86 ≈ -1.3 dBFS）
    this.master = c.createGain(); this.master.gain.value = this.volume;
    const gunComp = this.gunComp = c.createDynamicsCompressor();
    gunComp.threshold.value = -17; gunComp.knee.value = 16; gunComp.ratio.value = 3.0; gunComp.attack.value = 0.0015; gunComp.release.value = 0.11;
    const comp = this.comp = c.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 18; comp.ratio.value = 2.6; comp.attack.value = 0.002; comp.release.value = 0.16;
    const makeup = this.makeup = c.createGain(); makeup.gain.value = 1.20;
    // 软限幅保护：0.58 以下完全线性，0.58~0.74 平滑 tanh 过渡；关闭过采样避免重建振铃过冲，输出采样严格 ≤0.74（-2.62 dBFS），单发/连射+叠加音效均稳在 -1 dBFS 以下
    const lim = this.limiter = c.createWaveShaper();
    const limKnee = 0.58, limCeil = 0.74;
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1, a = Math.abs(x);
      curve[i] = a <= limKnee ? x : Math.sign(x) * (limKnee + (limCeil - limKnee) * Math.tanh((a - limKnee) / (limCeil - limKnee)));
    }
    lim.curve = curve; lim.oversample = 'none';
    this.master.connect(comp); comp.connect(makeup); makeup.connect(lim); lim.connect(c.destination);
    // BUILD 68 音频探针：总输出并联只读 AnalyserNode（仅作为旁路监测，不串入/不改变任何音量与主链）
    try {
      const an = c.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.72;
      lim.connect(an);
      this.analyser = an; this._analyserBuf = new Uint8Array(an.fftSize);
    } catch (e) { this.analyser = null; this._analyserBuf = null; }
    // 分类音量总线：彼此独立，统一汇入 master（主音量）；killOut 另走独立输出
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);
    this.gunBus = c.createGain(); this.gunBus.gain.value = this.gunVol; this.gunBus.connect(gunComp); gunComp.connect(this.master);
    this.enemyBus = c.createGain(); this.enemyBus.gain.value = this.enemyVol; this.enemyBus.connect(this.master);
    this.uiBus = c.createGain(); this.uiBus.gain.value = this.uiVol; this.uiBus.connect(this.master);
    this.stepBus = c.createGain(); this.stepBus.gain.value = this.stepVol; this.stepBus.connect(this.master);
    this.ambBus = c.createGain(); this.ambBus.gain.value = this.ambVol; this.ambBus.connect(this.master);
    // 双程序化 IR 卷积混响（零外部文件）：
    //  open = 雨夜开阔港口：2.25s 中长清冷尾音，带 200Hz 高通与 5.6kHz 端低通，海面空气感但不发闷
    //  room = TIDE·03 号仓等室内：0.78s 短混响 + 密集近反射（由 setRainShelter 开关切换）
    this.irInfo = {};
    const mkIR = (dur, cfg) => {
      const sr = c.sampleRate, len = Math.max(1, Math.floor(sr * dur)), ir = c.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch); let hp = 0, lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / sr, u = i / len, w = Math.random() * 2 - 1;
          hp += cfg.hpA * (w - hp); const hi = w - hp;
          lp += cfg.lpA * (hi - lp);
          let er = 0;
          for (let k = 0; k < cfg.taps.length; k++) { const tp = cfg.taps[k]; if (t >= tp[0] && t < tp[0] + tp[2]) er += tp[1] * (ch ? -1 : 1); }
          d[i] = (lp + er * 0.85) * Math.pow(1 - u, cfg.pow) * Math.exp(-t * cfg.decay);
        }
      }
      return { ir, dur, len };
    };
    {
      const sr = c.sampleRate;
      const open = mkIR(2.25, { hpA: 0.024, lpA: 0.40, pow: 1.45, decay: 1.92, taps: [[0.019,0.32,0.004],[0.046,0.24,0.004],[0.112,0.17,0.005],[0.19,0.11,0.006],[0.27,0.08,0.006]] });
      const conv = this.verbConv = c.createConvolver(); conv.buffer = open.ir; conv.normalize = true;
      const vin = this.verbIn = c.createGain(); vin.gain.value = 1.0;
      const hpf = c.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 190; hpf.Q.value = 0.5;
      const lpf = c.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 6400; lpf.Q.value = 0.45;
      const vout = this.verbOut = c.createGain(); vout.gain.value = 1.0;
      vin.connect(hpf); hpf.connect(lpf); lpf.connect(conv); conv.connect(vout); vout.connect(this.master);
      const room = mkIR(0.78, { hpA: 0.038, lpA: 0.25, pow: 2.1, decay: 7.0, taps: [[0.006,0.36,0.003],[0.011,0.30,0.003],[0.017,0.24,0.003],[0.024,0.20,0.003],[0.033,0.16,0.004],[0.044,0.12,0.004],[0.057,0.09,0.004]] });
      const convR = this.verbConvRoom = c.createConvolver(); convR.buffer = room.ir; convR.normalize = true;
      const vinR = this.verbInRoom = c.createGain(); vinR.gain.value = 1.0;
      const hpfR = c.createBiquadFilter(); hpfR.type = 'highpass'; hpfR.frequency.value = 140; hpfR.Q.value = 0.5;
      const lpfR = c.createBiquadFilter(); lpfR.type = 'lowpass'; lpfR.frequency.value = 4000; lpfR.Q.value = 0.45;
      const voutR = this.verbOutRoom = c.createGain(); voutR.gain.value = 1.0;
      vinR.connect(hpfR); hpfR.connect(lpfR); lpfR.connect(convR); convR.connect(voutR); voutR.connect(this.master);
      this.irInfo = { sr, open: { dur: open.dur, len: open.len }, room: { dur: room.dur, len: room.len } };
    }
    // 共享白噪声缓冲（AX-338 破风/音爆层专用；只在 sniper 层使用，不是旧的全局噪声层）
    {
      const sr = c.sampleRate, nb = c.createBuffer(2, Math.floor(sr * 2.0), sr);
      for (let ch = 0; ch < 2; ch++) { const d = nb.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      this._noiseBuf = nb;
    }
    window.__gunAudio = { ver: this.audioVer, ir: this.irInfo, limiterKnee: limKnee, limiterCeiling: limCeil, limiterCeilingDb: +(20 * Math.log10(limCeil)).toFixed(2), gunComp: { threshold: gunComp.threshold.value, ratio: gunComp.ratio.value }, masterComp: { threshold: comp.threshold.value, ratio: comp.ratio.value }, makeup: makeup.gain.value, wetRange: [0.13, 0.24], ax338Gain: 2.75, ax338TailMs: 3020, axEchoes: 3, clarity: 'presence-air-snap-v1' };
    this._applyBusVolumes(true);
    window.__audioCtxBuilt = true;
  }
  unlock() {
    if (this._unlockPromise) return this._unlockPromise;
    this._unlockPromise = this._unlockImpl().catch((e) => { console.warn('audio unlock fail', e && e.message || e); }).finally(() => { this._unlockPromise = null; });
    return this._unlockPromise;
  }
  async _unlockImpl() {
    if (!this.ctx) {
      try { this._buildContext(); }
      catch (e) { try { if (this.ctx && this.ctx.close) this.ctx.close(); } catch (x) { } this.ctx = null; throw e; }
    }
    this._kickResume();
    // BUILD 67.9：raw 未就绪时不提前置 ready；等 load() 完成后由 load 钩子或 prewarm 再次 unlock 完成全量解码
    if (this.raw && !this._decodeDone) return this._ensureDecoded();
  }
  // BUILD 67.9：优先解码 12 条枪声 → 20 条 CC0 机械实录 → 其余；单文件 3 次重试 + 枪声缺失再补拉，全部完成后才置 ready
  _ensureDecoded() {
    if (this._decodePromise) return this._decodePromise;
    if (!this.ctx || !this.raw) return Promise.resolve();
    const c = this.ctx;
    const coreGuns = this.samples.slice(0, 12);
    const coreSet = new Set(coreGuns);
    const keys = Object.keys(this.raw);
    const ordered = [
      ...coreGuns.filter(k => this.raw[k]),
      ...keys.filter(k => !coreSet.has(k) && /^mech_/.test(k)),
      ...keys.filter(k => !coreSet.has(k) && !/^mech_/.test(k)),
    ];
    const q = ordered.map(k => [k, this.raw[k]]);
    const decFails = [];
    this._decodePromise = (async () => {
      try {
        await Promise.all(Array.from({ length: 4 }, async () => {
          while (q.length) {
            const [k, ab] = q.shift();
            for (let t = 0; t < 3; t++) {
              try { this.buffers[k] = await c.decodeAudioData(ab.slice(0)); break; }
              catch (e) { if (t === 2) { decFails.push(k); console.warn('decode fail', k, e && e.message || e); } else await new Promise(r => setTimeout(r, 70 + 110 * t)); }
            }
          }
        }));
        // 解码失败的文件再做一轮串行新副本重试
        for (const k of decFails) {
          try { this.buffers[k] = await c.decodeAudioData(this.raw[k].slice(0)); } catch (e) { }
        }
        // 网络曾漏抓的核心枪声：额外 3 次指数退避补抓 + 解码，保证首次打开不落回合成音
        const missingGuns = coreGuns.filter(k => !this.buffers[k]);
        for (const k of missingGuns) {
          try {
            const ab = await this._fetchSample(k, 3);
            if (ab) { this.buffers[k] = await c.decodeAudioData(ab); this.raw[k] = ab; if (this._loadMissing) this._loadMissing = this._loadMissing.filter(x => x !== k); }
          } catch (e) { console.warn('gun sample late reload fail', k, e && e.message || e); }
        }
      } finally {
        for (const k of Object.keys(this.buffers)) this.audioOff[k] = this.hqFirstVoice(this.buffers[k]);
        const gunOk = coreGuns.filter(k => this.buffers[k]).length;
        const stats = { buffers: Object.keys(this.buffers).length, gunBuffers: gunOk, gunTotal: coreGuns.length, decodeFails: decFails.slice(), missingGuns: coreGuns.filter(k => !this.buffers[k]) };
        this._decodeDone = true; this._decodeFails = decFails.slice(); this._decodeStats = stats; this.ready = !!this.ctx;
        window.__audioDecode = stats;
        if (window.__audioLoad) { Object.assign(window.__audioLoad, { decoded: stats.buffers, gunBuffers: gunOk, gunTotal: stats.gunTotal, decodeFails: stats.decodeFails.slice(), missingGuns: stats.missingGuns.slice() }); }
        if (this.ctx && !this._ambStarted) { this._ambStarted = true; try { this._startAmbient(); } catch (e) { console.warn('ambient start fail', e); } }
        this._kickResume();
      }
    })().finally(() => { this._decodePromise = null; });
    return this._decodePromise;
  }
  // 扫描采样头部静音：返回起播偏移（秒）
  hqFirstVoice(buf) {
    if (!buf) return 0;
    const d = buf.getChannelData(0); const lim = Math.min(d.length, Math.floor(buf.sampleRate * 0.25));
    let i = 0; for (; i < lim; i++) { if (Math.abs(d[i]) > 0.022) break; }
    if (i >= lim) return 0;
    return Math.max(0, i - 24) / buf.sampleRate;
  }
  setVolume(v) {
    v = Math.max(0, Math.min(1, +v));
    this.volume = v;
    if (this.master) this.master.gain.value = v;
    if (this.killOut) this.killOut.gain.value = v;
  }
  _volIn(v, def = 1) { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1.5, n)) : def; }
  setKillVolume(v) { this.killVol = this._volIn(v, 1); }
  setGunVolume(v) { this.gunVol = this._volIn(v, 1); this._applyBusVolumes(); }
  setEnemyVolume(v) { this.enemyVol = this._volIn(v, 1); this._applyBusVolumes(); }
  setSfxVolume(v) { this.sfxVol = this._volIn(v, 1); this._applyBusVolumes(); }
  setStepVolume(v) { this.stepVol = this._volIn(v, 1); this._applyBusVolumes(); }
  setAmbVolume(v) { this.ambVol = this._volIn(v, 1); this._applyBusVolumes(); }
  setUiVolume(v) { this.uiVol = this._volIn(v, 1); this._applyBusVolumes(); }
  _applyBusVolumes(immediate = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, set = (node, v) => { if (!node) return; if (immediate) node.gain.value = v; else node.gain.setTargetAtTime(v, t, 0.025); };
    const d = this.deaf;
    set(this.sfx, this.sfxVol * (d ? 0.16 : 1));
    set(this.gunBus, this.gunVol * (d ? 0.16 : 1));
    set(this.enemyBus, this.enemyVol * (d ? 0.16 : 1));
    set(this.uiBus, this.uiVol);
    set(this.stepBus, this.stepVol * (d ? 0.12 : 1));
    set(this.ambBus, this.ambVol * (d ? 0.01 : 1));
  }
  // 被震/致聋：压低环境、脚步、敌方与战斗音效，不影响 killBus / 界面音
  setDeaf(on) { this.deaf = !!on; this._applyBusVolumes(); }
  _busOut(bus, pan) {
    const c = this.ctx; let node = bus || this.sfx;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node.connect(p); return p; }
    return node;
  }
  _playBuffer(name, gain = 0.8, rate = 1, pan = 0, delay = 0, offset = 0, bus = null) {
    if (!this.ready || !this.buffers[name]) return false;
    this._kickResume();
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.buffers[name];
    s.playbackRate.value = rate;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(g); g.connect(this._busOut(bus || this.sfx, pan));
    const t = c.currentTime + Math.max(0, delay);
    const off = Math.max(0, offset || 0);
    if (off > 0 && off < s.buffer.duration - 0.02) s.start(t, off); else s.start(t);
    return true;
  }
  // BUILD 68.7.1：击杀确认专用语音（可被下一次击杀 choke 截停）
  _playKillBuffer(name, gain = 0.8, rate = 1, pan = 0, delay = 0, offset = 0) {
    if (!this.ready || !this.buffers[name]) return false;
    this._kickResume();
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.buffers[name];
    s.playbackRate.value = rate;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(g); g.connect(this._busOut(this.killBus, pan));
    const rec = { src: s, gain: g, name, done: false, startedAt: performance.now() };
    this._killVoices.push(rec);
    s.onended = () => { rec.done = true; const i = this._killVoices.indexOf(rec); if (i >= 0) this._killVoices.splice(i, 1); };
    const t = c.currentTime + Math.max(0, delay);
    const off = Math.max(0, offset || 0);
    try { if (off > 0 && off < s.buffer.duration - 0.02) s.start(t, off); else s.start(t); }
    catch (e) { rec.done = true; const i = this._killVoices.indexOf(rec); if (i >= 0) this._killVoices.splice(i, 1); return false; }
    return true;
  }
  _stopKillVoices() {
    let stopped = 0; const c = this.ctx;
    if (c) {
      const t = c.currentTime;
      for (const rec of this._killVoices) {
        if (!rec || rec.done) continue;
        rec.done = true; stopped++;
        try { if (rec.gain && rec.gain.gain) { rec.gain.gain.cancelScheduledValues(t); rec.gain.gain.setValueAtTime(Math.max(0.0001, rec.gain.gain.value), t); rec.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018); } } catch (e) { }
        try { rec.src.stop(t + 0.022); } catch (e) { }
      }
      for (const rec of this._killFallbackVoices) {
        if (!rec || rec.done) continue;
        rec.done = true; stopped++;
        try { if (rec.out && rec.out.gain) { rec.out.gain.cancelScheduledValues(t); rec.out.gain.setValueAtTime(Math.max(0.0001, rec.out.gain.value), t); rec.out.gain.exponentialRampToValueAtTime(0.0001, t + 0.018); } } catch (e) { }
        try { for (const s of rec.sources || []) s.stop(t + 0.022); } catch (e) { }
      }
    }
    this._killVoices.length = 0; this._killFallbackVoices.length = 0;
    if (stopped > 0) {
      this.__sampleStats.killChoked += stopped;
      this.__sampleStats.chokeEvents = (this.__sampleStats.chokeEvents || 0) + 1;
      this.__sampleStats.lastKillChoke = { stopped, atMs: +performance.now().toFixed(1) };
    }
    return stopped;
  }
  getKillAudioDebug() {
    const S = this.__sampleStats;
    return {
      version: '68.7.1', rule: 'single kill voice: choke previous before playing next',
      killed: S.killed, killFallback: S.killFallback, killChoked: S.killChoked, chokeEvents: S.chokeEvents || 0,
      lastKillChoke: S.lastKillChoke, activeKillVoices: this._killVoices.length + this._killFallbackVoices.length,
      lastKill: S.lastKill, lastKillName: S.lastKillName, lastKillHi: !!S.lastKillHi, lastKillWave: !!S.lastKillWave,
      lastKillGapMs: S.lastKillGapMs, events: (S.lastKillEvents || []).slice(-16),
    };
  }
  // ---- 枪声合成基准层（按枪型；用于采样回退 + 狙击/霰弹低频补偿 + 其余枪 sub 层）----
  _shotRecipe(kind) {
    const R = {
      pistol:   { type: 'bandpass', f0: 1700, f1: 1700, dur: 0.11, noise: 0.70, tf0: 170, tf1: 55, tone: 0.55, click: 0.40, sub: 0.40 },
      smg:      { type: 'bandpass', f0: 2100, f1: 2100, dur: 0.075, noise: 0.55, tf0: 210, tf1: 75, tone: 0.42, click: 0.36, sub: 0.35 },
      rifle:    { type: 'lowpass',  f0: 2900, f1: 480, dur: 0.14, noise: 0.85, tf0: 145, tf1: 42, tone: 0.70, click: 0.40, sub: 0.40 },
      shotgun:  { type: 'lowpass',  f0: 1700, f1: 260, dur: 0.30, noise: 1.00, tf0: 105, tf1: 32, tone: 0.90, click: 0.42, sub: 0.50 },
      sniper:   { type: 'lowpass',  f0: 3000, f1: 240, dur: 0.42, noise: 1.05, tf0: 120, tf1: 28, tone: 0.95, click: 0.46, sub: 0.50, saw: [1100, 240, 0.12, 0.16, 0.01] },
      revolver: { type: 'lowpass',  f0: 2600, f1: 500, dur: 0.22, noise: 0.95, tf0: 135, tf1: 38, tone: 0.80, click: 0.42, sub: 0.45 },
      lmg:      { type: 'lowpass',  f0: 2100, f1: 600, dur: 0.10, noise: 0.72, tf0: 150, tf1: 46, tone: 0.65, click: 0.38, sub: 0.36 },
      knife:    { type: 'highpass', f0: 2600, f1: 2600, dur: 0.12, noise: 0.35, tone: 0, click: 0.20, sub: 0 },
    };
    return R[kind] || R.rifle;
  }
  // 完整合成原声层（noise + tone + click + sub + 尾音 + 狙击 saw 破空层）
  origShot(kind = 'rifle', vol = 1, pan = 0, delay = 0, dest = null) {
    if (!this.ready) return; const c = this.ctx, R = this._shotRecipe(kind), sr = c.sampleRate, t0 = c.currentTime + Math.max(0, delay);
    const out = c.createGain(); out.gain.value = vol; out.connect(this._busOut(dest || this.sfx, pan));
    // 1) 噪声主体：滤波频率随包络下滑
    const nLen = Math.max(1, (sr * R.dur * 1.35) | 0), nb = c.createBuffer(1, nLen, sr), nd = nb.getChannelData(0);
    for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;
    const ns = c.createBufferSource(); ns.buffer = nb;
    const nf = c.createBiquadFilter(); nf.type = R.type; nf.Q.value = R.type === 'bandpass' ? 0.9 : 0.7;
    nf.frequency.setValueAtTime(R.f0, t0); nf.frequency.exponentialRampToValueAtTime(Math.max(30, R.f1), t0 + R.dur * 0.85);
    const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.exponentialRampToValueAtTime(Math.max(0.0002, R.noise), t0 + 0.0022);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + R.dur * 1.1);
    ns.connect(nf); nf.connect(ng); ng.connect(out); ns.start(t0); ns.stop(t0 + R.dur * 1.15);
    // 2) 三角形低频 tone：下滑塞满 40~120Hz
    if (R.tone > 0) {
      const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(R.tf0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, R.tf1), t0 + R.dur * 0.9);
      og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(Math.max(0.0002, R.tone), t0 + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + R.dur * 1.08);
      o.connect(og); og.connect(out); o.start(t0); o.stop(t0 + R.dur * 1.12);
    }
    // 3) 瞬态 click：5ms 高通噪声，保证“啪”的清晰瞬态
    if (R.click > 0) {
      const cLen = Math.max(1, (sr * 0.016) | 0), cb = c.createBuffer(1, cLen, sr), cd = cb.getChannelData(0);
      for (let i = 0; i < cLen; i++) { const t = i / sr; cd[i] = (Math.random() * 2 - 1) * Math.exp(-t / 0.0032); }
      const cs = c.createBufferSource(); cs.buffer = cb;
      const cf = c.createBiquadFilter(); cf.type = 'highpass'; cf.frequency.value = 3000; cf.Q.value = 0.7;
      const cg = c.createGain(); cg.gain.value = R.click;
      cs.connect(cf); cf.connect(cg); cg.connect(out); cs.start(t0);
    }
    // 4) 狙击破空 saw 层
    if (R.saw) {
      const [f0, f1, d, gv, dl] = R.saw, so = c.createOscillator(), sg = c.createGain(), st0 = t0 + dl;
      so.type = 'sawtooth'; so.frequency.setValueAtTime(f0, st0); so.frequency.exponentialRampToValueAtTime(f1, st0 + d);
      sg.gain.setValueAtTime(0.0001, st0); sg.gain.exponentialRampToValueAtTime(Math.max(0.0002, gv), st0 + 0.002); sg.gain.exponentialRampToValueAtTime(0.0001, st0 + d);
      so.connect(sg); sg.connect(out); so.start(st0); so.stop(st0 + d * 1.1);
    }
    // 5) 纯低频 sub：60→28Hz，时长 = 主体 × 1.2
    if (R.sub > 0) this._subLayer(kind, 1, 0, delay, out, R.sub);
    // 6) 低通噪声尾音：400→200Hz，时长加长 35%，尾巴 ×0.2
    const tailDur = R.dur * 1.35 + 0.06, tLen = Math.max(1, (sr * tailDur) | 0), tb = c.createBuffer(1, tLen, sr), td = tb.getChannelData(0);
    for (let i = 0; i < tLen; i++) td[i] = Math.random() * 2 - 1;
    const ts = c.createBufferSource(); ts.buffer = tb;
    const tf = c.createBiquadFilter(); tf.type = 'lowpass'; tf.frequency.setValueAtTime(400, t0); tf.frequency.exponentialRampToValueAtTime(200, t0 + R.dur * 1.1);
    const tg = c.createGain(); tg.gain.setValueAtTime(0.0001, t0); tg.gain.exponentialRampToValueAtTime(0.20 * R.noise, t0 + 0.004); tg.gain.exponentialRampToValueAtTime(0.0001, t0 + tailDur);
    ts.connect(tf); tf.connect(tg); tg.connect(out); ts.start(t0 + 0.002); ts.stop(t0 + tailDur);
    // 7) 枪声空间尾：用短混响感反馈延迟补一点空间（只走 wet，低电平）
    const wet = c.createGain(); wet.gain.value = 0.12; const dl = c.createDelay(0.25); dl.delayTime.value = kind === 'sniper' || kind === 'shotgun' ? 0.085 : 0.055;
    const fb = c.createGain(); fb.gain.value = 0.22; const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1600;
    out.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(wet); wet.connect(out);
  }
  _subLayer(kind, vol = 1, pan = 0, delay = 0, dest = null, mul = null) {
    if (!this.ready) return; const c = this.ctx, R = this._shotRecipe(kind);
    const amount = (mul == null ? R.sub : mul) * vol; if (amount <= 0) return;
    const t0 = c.currentTime + Math.max(0, delay), dur = R.dur * 1.2;
    const o = c.createOscillator(), g = c.createGain(); o.type = (kind === 'sniper' || kind === 'shotgun') ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(60, t0); o.frequency.exponentialRampToValueAtTime(28, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0003, amount * 0.55), t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this._busOut(dest || this.sfx, pan)); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  // BUILD 67.8 枪声后期配置（audioVer 53）：干净低架 + 按口径的 60–110Hz 短促低频瞬态 + 12–19% 湿声卷积发送
  _gunFxCfg(kind, id) {
    // BUILD 67.9 微调（版本号不变）：在既有厚重低频/混响/AX 长尾全部保留的前提下，加「通透感」三件套
    //   mud：~320Hz 箱音/木头中低频轻挖；pres：2.7–3.2kHz 高架恢复金属存在感；air：5.4–5.6kHz 气感小峰；
    //   snap：从同一干净采样派生的高通瞬态层（2.5–3.0kHz，短包络 0.095–0.14s），补金属脆响与枪口爆裂感，不引入底噪。
    if (id === 'ax338') return { shelf: 3.4, lowDup: 0.40, lowLp: 165, punchType: 'triangle', punchF0: 86, punchF1: 48, punchDur: 0.34, punch: 0.64, verb: 0.24, tail: 0.44, tailRate: 0.68, tailLp: 980, tailDur: 1.45, mud: 1.4, mudHz: 300, pres: 2.2, presHz: 2800, airEq: 1.2, airHz: 5400, snap: 0.12, snapHp: 2700, snapPeak: 1.2, snapDur: 0.14 };
    if (id === 'm890' || id === 'aa12') return { shelf: 2.6, lowDup: 0.30, lowLp: 190, punchType: 'triangle', punchF0: 94, punchF1: 56, punchDur: 0.18, punch: id === 'aa12' ? 0.36 : 0.38, verb: 0.17, tail: 0.27, tailRate: 0.76, tailLp: 1100, tailDur: 0.64, mud: 1.6, mudHz: 310, pres: 2.5, presHz: 2700, airEq: 1.4, airHz: 5300, snap: 0.14, snapHp: 2500, snapPeak: 1.4, snapDur: 0.12 };
    if (id === 'vx47' || kind === 'rifle') return { shelf: 2.2, lowDup: 0.24, lowLp: 195, punchType: 'sine', punchF0: 98, punchF1: 62, punchDur: 0.115, punch: 0.27, verb: 0.155, tail: 0.24, tailRate: 0.78, tailLp: 1150, tailDur: 0.55, mud: 1.8, mudHz: 320, pres: 2.8, presHz: 2900, airEq: 1.5, airHz: 5400, snap: 0.16, snapHp: 2800, snapPeak: 1.5, snapDur: 0.11 };
    if (id === 'mp9' || kind === 'smg') return { shelf: 1.5, lowDup: 0.16, lowLp: 200, punchType: 'sine', punchF0: 104, punchF1: 70, punchDur: 0.064, punch: 0.16, verb: 0.13, tail: 0.18, tailRate: 0.82, tailLp: 1300, tailDur: 0.40, mud: 1.4, mudHz: 330, pres: 2.4, presHz: 3200, airEq: 1.3, airHz: 5600, snap: 0.14, snapHp: 3000, snapPeak: 1.3, snapDur: 0.095 };
    return { shelf: 1.7, lowDup: 0.17, lowLp: 205, punchType: 'sine', punchF0: 108, punchF1: 72, punchDur: 0.072, punch: 0.19, verb: 0.135, tail: 0.19, tailRate: 0.82, tailLp: 1300, tailDur: 0.42, mud: 1.4, mudHz: 330, pres: 2.4, presHz: 3200, airEq: 1.3, airHz: 5600, snap: 0.14, snapHp: 3000, snapPeak: 1.3, snapDur: 0.095 };
  }
  _gunVerbIn() {
    const room = this.rainShelter > 0.45 && this.verbInRoom;
    this._lastVerbMode = room ? 'room' : 'open';
    if (typeof window !== 'undefined') window.__gunVerbLast = this._lastVerbMode;
    return room ? this.verbInRoom : this.verbIn;
  }
  // AX-338 专属：超音速锐裂音 + 空气撕裂呼啸尾音（3000→520Hz 带通扫频）+ 远处滚动余响
  _axCrackLayer(c, t0, gain, out, wetIn) {
    if (!this._noiseBuf) return;
    const nb = this._noiseBuf, sr = c.sampleRate;
    // 1) sharp supersonic crack：极短高频噪声脉冲（~42ms）
    {
      const s = c.createBufferSource(); s.buffer = nb;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2300; hp.Q.value = 0.7;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(5200, t0); bp.frequency.exponentialRampToValueAtTime(3400, t0 + 0.04); bp.Q.value = 1.0;
      const g = c.createGain(); const t = t0 + 0.004;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.001, 0.27 * gain), t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.046);
      s.connect(hp); hp.connect(bp); bp.connect(g); g.connect(out);
      if (wetIn) { const ws = c.createGain(); ws.gain.value = 0.42 * gain; g.connect(ws); ws.connect(wetIn); }
      s.start(t, Math.random() * 1.4, 0.060);
    }
    // 2) air-tear whine：随距离衰减的呼啸尾音，带通 3000 → 520Hz
    {
      const s = c.createBufferSource(); s.buffer = nb; s.loop = true;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300; hp.Q.value = 0.6;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.3;
      const t = t0 + 0.016;
      bp.frequency.setValueAtTime(3100, t); bp.frequency.exponentialRampToValueAtTime(430, t + 0.84);
      const g = c.createGain(); const pk = Math.max(0.001, 0.23 * gain);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.024); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);
      s.connect(hp); hp.connect(bp); bp.connect(g); g.connect(out);
      if (wetIn) { const ws = c.createGain(); ws.gain.value = 0.62 * gain; g.connect(ws); ws.connect(wetIn); }
      s.start(t, Math.random() * 1.0); s.stop(t + 0.96);
    }
    // 3) 远场滚动回响：延迟 0.19s，低带通 1400→450Hz 的轻微余浪
    {
      const s = c.createBufferSource(); s.buffer = nb; s.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.75; bp.frequency.setValueAtTime(1500, t0 + 0.19); bp.frequency.exponentialRampToValueAtTime(340, t0 + 1.15);
      const g = c.createGain(); const t = t0 + 0.19, pk = Math.max(0.0008, 0.078 * gain);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.18);
      s.connect(bp); bp.connect(g); g.connect(out);
      if (wetIn) { const ws = c.createGain(); ws.gain.value = 0.52 * gain; g.connect(ws); ws.connect(wetIn); }
      s.start(t, Math.random() * 1.0); s.stop(t + 1.24);
    }
    this.__sampleStats.axCrackPlayed++;
  }
  // BUILD 67.9：AX-338 远场海港/仓库长回声 — 直接复用真实狙击枪采样做三段降速低通延迟（非新噪声层），左右微展宽并送入卷积混响，尾音延长至约 2.7s+
  _axLongTailLayer(c, t0, gain, buf, off, rate, gbus, pan, wetIn, wetMul) {
    const echoes = [
      { dt: 0.18, rate: 0.74, lp: 1150, hp: 110, gain: 0.28, dur: 1.60, pan: -0.18, wet: 0.55 },
      { dt: 0.42, rate: 0.62, lp: 780, hp: 90, gain: 0.19, dur: 2.05, pan: 0.22, wet: 0.62 },
      { dt: 0.72, rate: 0.52, lp: 520, hp: 75, gain: 0.12, dur: 2.30, pan: -0.08, wet: 0.68 },
    ];
    for (const e of echoes) {
      const t = t0 + e.dt;
      const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate * e.rate;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = e.lp; lp.Q.value = 0.45;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = e.hp; hp.Q.value = 0.5;
      const g = c.createGain(); const peak = Math.max(0.0002, gain * e.gain);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + e.dur);
      s.connect(lp); lp.connect(hp); hp.connect(g);
      let tailDest = gbus;
      if (c.createStereoPanner) { const sp = c.createStereoPanner(); sp.pan.value = e.pan; sp.connect(gbus); tailDest = sp; }
      g.connect(tailDest);
      const startOff = (off > 0 && off < buf.duration - 0.08) ? off : (Math.random() * 0.02);
      s.start(t, startOff); s.stop(t + e.dur + 0.05);
      if (wetIn) { const send = c.createGain(); send.gain.value = e.wet * wetMul; g.connect(send); send.connect(wetIn); }
    }
  }
  _playGunSample(name, buf, off, gain, rate, pan, kind, id) {
    const c = this.ctx, t0 = c.currentTime;
    const fx = this._gunFxCfg(kind, id);
    const panner = c.createStereoPanner ? c.createStereoPanner() : null;
    const gbus = this.gunBus || this.sfx;
    if (panner) { panner.pan.value = Math.max(-1, Math.min(1, pan)); panner.connect(gbus); }
    const out = panner || gbus;
    const wetIn = this._gunVerbIn();
    const wetMul = wetIn === this.verbInRoom ? 1.15 : 1.0;
    // 1) 原采样主体 → 温和 low-shelf → 中低频箱音削减(peaking) → 存在感高架 + 空气感小峰 → 音量 → 声像/枪声总线
    const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const shelf = c.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 140; shelf.gain.value = fx.shelf;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(shelf);
    let lastNode = shelf;
    if (fx.mud > 0) {
      const mud = c.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = fx.mudHz || 320; mud.Q.value = 0.85; mud.gain.value = -fx.mud;
      lastNode.connect(mud); lastNode = mud;
    }
    if (fx.pres > 0) {
      const pres = c.createBiquadFilter(); pres.type = 'highshelf'; pres.frequency.value = fx.presHz || 3000; pres.gain.value = fx.pres;
      lastNode.connect(pres); lastNode = pres;
    }
    if (fx.airEq > 0) {
      const air = c.createBiquadFilter(); air.type = 'peaking'; air.frequency.value = fx.airHz || 5400; air.Q.value = 0.8; air.gain.value = fx.airEq;
      lastNode.connect(air); lastNode = air;
    }
    lastNode.connect(g); g.connect(out);
    if (off > 0 && off < buf.duration - 0.02) s.start(t0, off); else s.start(t0);
    // 1b) 通透瞬态层：同一采样经 2.5–3.0kHz 高通 + 5.4kHz 空气峰，只保留前 100–160ms 包络 → 金属脆响/枪口爆裂感
    if (fx.snap > 0) {
      const s3 = c.createBufferSource(); s3.buffer = buf; s3.playbackRate.value = rate * 1.008;
      const hp3 = c.createBiquadFilter(); hp3.type = 'highpass'; hp3.frequency.value = fx.snapHp || 2800; hp3.Q.value = 0.65;
      const pk3 = c.createBiquadFilter(); pk3.type = 'peaking'; pk3.frequency.value = fx.airHz || 5400; pk3.Q.value = 0.8; pk3.gain.value = fx.snapPeak || 2.5;
      const g3 = c.createGain(); const snT = t0 + 0.0012, peak3 = Math.max(0.0002, gain * fx.snap);
      g3.gain.setValueAtTime(0.0001, t0);
      g3.gain.linearRampToValueAtTime(peak3, snT + 0.003);
      g3.gain.exponentialRampToValueAtTime(0.0001, t0 + (fx.snapDur || 0.12));
      s3.connect(hp3); hp3.connect(pk3); pk3.connect(g3); g3.connect(out);
      const off3 = off || 0;
      if (off3 > 0 && off3 < buf.duration - 0.02) s3.start(t0, off3); else s3.start(t0);
      s3.stop(t0 + (fx.snapDur || 0.12) + 0.04);
    }
    // 2) 同采样低通低频层（减量，只补采样自身胸腔感）
    if (fx.lowDup > 0) {
      const s2 = c.createBufferSource(); s2.buffer = buf; s2.playbackRate.value = rate * 0.95;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = fx.lowLp; lp.Q.value = 0.55;
      const g2 = c.createGain(); g2.gain.value = gain * fx.lowDup;
      s2.connect(lp); lp.connect(g2); g2.connect(out);
      if (off > 0 && off < buf.duration - 0.02) s2.start(t0, off); else s2.start(t0);
    }
    // 3) 采样自身尾音层：延迟 35ms 进入，降速低通拉出自然机械余震（不再做旧噪声尾音）
    if (fx.tail > 0 && buf.duration > 0.14) {
      const s4 = c.createBufferSource(); s4.buffer = buf; s4.playbackRate.value = rate * fx.tailRate;
      const lp4 = c.createBiquadFilter(); lp4.type = 'lowpass'; lp4.frequency.value = fx.tailLp; lp4.Q.value = 0.5;
      const hp4 = c.createBiquadFilter(); hp4.type = 'highpass'; hp4.frequency.value = 65; hp4.Q.value = 0.5;
      const g4 = c.createGain(); const tailT = t0 + 0.035, peak4 = Math.max(0.0002, gain * fx.tail);
      g4.gain.setValueAtTime(0.0001, tailT);
      g4.gain.linearRampToValueAtTime(peak4, tailT + 0.04);
      g4.gain.exponentialRampToValueAtTime(0.0001, tailT + fx.tailDur);
      s4.connect(lp4); lp4.connect(hp4); hp4.connect(g4); g4.connect(out);
      const off4 = Math.max(0, (off || 0) + 0.055);
      if (off4 < buf.duration - 0.08) s4.start(tailT, off4); else s4.start(tailT);
      s4.stop(tailT + fx.tailDur + 0.04);
      if (wetIn) { const st = c.createGain(); st.gain.value = gain * fx.verb * 0.12 * wetMul; g4.connect(st); st.connect(wetIn); }
    }
    // 4) 按口径的干净短促低频瞬态（60–110Hz 胸腔击打感；干净 sine/triangle，不做噪声低音）
    if (fx.punch > 0) {
      const o = c.createOscillator(), og = c.createGain(); o.type = fx.punchType || 'sine';
      o.frequency.setValueAtTime(fx.punchF0, t0);
      o.frequency.exponentialRampToValueAtTime(fx.punchF1, t0 + fx.punchDur * 0.85);
      const amt = Math.max(0.0003, gain * fx.punch * 0.55);
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.linearRampToValueAtTime(amt, t0 + 0.0035);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + fx.punchDur);
      o.connect(og); og.connect(out); o.start(t0); o.stop(t0 + fx.punchDur + 0.02);
    }
    // 5) 主混响发送：湿干比 13–19%（室内由 setRainShelter 切到短混响并 ×1.15）
    if (wetIn) {
      const send = c.createGain(); send.gain.value = gain * fx.verb * wetMul;
      g.connect(send); send.connect(wetIn);
    }
    // 6) AX-338 专属电影感破风/音爆尾音 + 远场长回声（BUILD 67.9 加强响度与尾音）
    if (id === 'ax338') { this._axCrackLayer(c, t0, gain, out, wetIn); this._axLongTailLayer(c, t0, gain, buf, off, rate, gbus, pan, wetIn, wetMul); }
  }
  gun(id, vol = 1) {
    const kind = this.gunKind[id] || 'rifle';
    const arr = this.gunMap[id] || this.gunMap.k50;
    const n = arr[(Math.random() * arr.length) | 0];
    // v53 采样已压到 -1.5 dBFS 峰值并做过降噪，这里以 ~+2.2 dB 补偿恢复听感响度（总线压缩/限幅兜底）
    // BUILD 67.9：AX-338 主体增益 1.52→2.75（约 +5.1 dB 驱动），经枪声/总线压缩与限幅器稳定压限，单发更响更厚且峰值仍 ≤ -1 dBFS
    const gainMap = { k50: 1.40, mp9: 1.40, m890: 1.50, vx47: 1.48, ax338: 2.75, aa12: 1.44 };
    const gain = (gainMap[id] ?? 1.30) * vol;
    const rate = 0.95 + Math.random() * 0.09;             // 随机 ±4.5% 音高变化，连发不黏
    const pan = (Math.random() - 0.5) * 0.04;
    const buf = this.buffers[n];
    if (this.ctx && buf) {
      this._kickResume();
      this._playGunSample(n, buf, this.audioOff[n] || 0, gain, rate, pan, kind, id);
      this.__sampleStats.played++; this.__sampleStats.lastGun = id; this.__sampleStats.lastGunSample = n;
    } else if (!this._decodeDone && (this.raw || this._decodePromise)) {
      // BUILD 67.9：解码尚未完成时触发补解码，绝不在首次打开时退回合成“滚木”枪声
      if (this.raw && this.ctx) { try { this._ensureDecoded(); } catch (e) { } }
      this.__sampleStats.pending = (this.__sampleStats.pending || 0) + 1;
      this._kickResume();
    } else {
      // 仅采样确实缺失/损坏时回退（正常路径不应触发）
      this.__sampleStats.fallback++;
      this.__sampleStats.fallbackByKind[kind] = (this.__sampleStats.fallbackByKind[kind] || 0) + 1;
      this.origShot(kind, gain, pan, 0, this.gunBus || this.sfx);
    }
  }
  enemyGun(dist = 20, vol = 1, pos = null) {
    const now = performance.now(); if (now - this.enemyShotTick < 45) return; this.enemyShotTick = now;
    if (!this.ready) return;
    const n = Math.random() < 0.5 ? 'enemy_1' : 'enemy_2';
    const rate = 0.92 + Math.random() * 0.1;
    const rv = this.audioOff[n] || 0;
    // 带 3D 坐标时用 HRTF PannerNode：inverse / ref 2.2 / max 30 / rolloff 1.2
    if (pos && this.ctx.createPanner && typeof dist === 'number') {
      const c = this.ctx, buf = this.buffers[n]; if (!buf) return;
      const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
      const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
      p.refDistance = 2.2; p.maxDistance = 30; p.rolloffFactor = 1.2;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
      const g = c.createGain(); g.gain.value = 1.72 * vol;
      s.connect(g); g.connect(p); p.connect(this.enemyBus || this.sfx); s.start(c.currentTime, rv > 0 && rv < buf.duration - 0.02 ? rv : 0);
      return;
    }
    const g = Math.max(0.09, Math.min(0.75, 1.5 - (Math.max(0, dist) - 3) / 24)) * vol;
    this._playBuffer(n, g, rate, (Math.random() - 0.5) * 0.7, 0, rv, this.enemyBus || this.sfx);
  }
  // 每帧同步 WebAudio 监听器到相机（HRTF 敌人枪声空间定位）
  updateListener(cam) {
    if (!this.ctx || !cam) return; const L = this.ctx.listener; if (!L) return;
    const p = cam.position, q = cam.quaternion;
    const f = { x: 0, y: 0, z: -1 }; // 相机朝向 -Z 经四元数旋转
    const ix = q.x, iy = q.y, iz = q.z, iw = q.w;
    const vx = 0, vy = 0, vz = -1;
    const tx = 2 * (iy * vz - iz * vy), ty = 2 * (iz * vx - ix * vz), tz = 2 * (ix * vy - iy * vx);
    const fx = vx + iw * tx + (iy * tz - iz * ty), fy = vy + iw * ty + (iz * tx - ix * tz), fz = vz + iw * tz + (ix * ty - iy * tx);
    const ux = 0, uy = 1, uz = 0;
    const tx2 = 2 * (iy * uz - iz * uy), ty2 = 2 * (iz * ux - ix * uz), tz2 = 2 * (ix * uy - iy * ux);
    const upx = ux + iw * tx2 + (iy * tz2 - iz * ty2), upy = uy + iw * ty2 + (iz * tx2 - ix * tz2), upz = uz + iw * tz2 + (ix * ty2 - iy * tx2);
    if (L.positionX) {
      const t = this.ctx.currentTime; L.positionX.setTargetAtTime(p.x, t, 0.01); L.positionY.setTargetAtTime(p.y, t, 0.01); L.positionZ.setTargetAtTime(p.z, t, 0.01);
      L.forwardX.setTargetAtTime(fx, t, 0.01); L.forwardY.setTargetAtTime(fy, t, 0.01); L.forwardZ.setTargetAtTime(fz, t, 0.01);
      L.upX.setTargetAtTime(upx, t, 0.01); L.upY.setTargetAtTime(upy, t, 0.01); L.upZ.setTargetAtTime(upz, t, 0.01);
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, upx, upy, upz); }
  }
  // 1~5+ 连杀确认音（v46）：
  //  · 1~4 杀：官方 1~4 杀确认音统一降半个八度（-6 半音，烘焙）+ 同调钟声 + 深混响；
  //  · 普通 5 连杀及以后（非清波）：kill_5_hi，与 4 杀同源同配器，整体高一个半音（主音 -5，钟声 -9）；
  //  · 每波最后一个敌人（waveClear=true）：官方 5th/6th 五杀音降半个八度（kill_5），不受连杀数影响。
  // 走独立 killBus；爆头只叠极轻的高泛音层，不改主音音高。
  killConfirm(streak = 1, head = false, waveClear = false) {
    const nStreak = Math.max(1, Math.round(+streak) || 1);
    if (this.killVol <= 0.005) return;
    if (!this.ready) return;
    // BUILD 68.7.1：先截停上一条未播完的击杀确认音，再播最新一条（连杀不再叠成一团）
    const choked = this._stopKillVoices();
    let tier, name, hi = false;
    if (waveClear) { tier = 5; name = this.killTiers[4]; }
    else if (nStreak >= 5) { tier = 5; name = this.killTierHi; hi = true; }
    else { tier = nStreak; name = this.killTiers[tier - 1]; }
    const boost = 1.02 + (tier - 1) * 0.03;
    const gain = boost * this.killVol;
    const ok = this._playKillBuffer(name, gain, 1.0, 0, 0, 0);
    const nowMs = performance.now();
    const prevMs = this.__sampleStats.lastKillAtMs || 0;
    const gapMs = prevMs ? +(nowMs - prevMs).toFixed(1) : null;
    if (ok) {
      this.__sampleStats.killed++;
      this.__sampleStats.lastKill = tier;
      this.__sampleStats.lastKillName = name;
      this.__sampleStats.lastKillHi = hi;
      this.__sampleStats.lastKillWave = !!waveClear;
      // 爆头额外叠一点上方泛音层，让金色爆头击杀更亮但不抢主体、不刺耳
      if (head) this._playKillBuffer(name, gain * 0.11, 1.36, 0.10, 0.04, 0);
    } else {
      this.__sampleStats.killFallback++;
      this._killFallback(tier, head, gain, hi);
    }
    this.__sampleStats.lastKillAtMs = nowMs; this.__sampleStats.lastKillGapMs = gapMs;
    const ev = { n: this.__sampleStats.killed + this.__sampleStats.killFallback, tier, name, head: !!head, waveClear: !!waveClear, choked, gapMs, atMs: +nowMs.toFixed(1) };
    this.__sampleStats.lastKillEvents.push(ev); if (this.__sampleStats.lastKillEvents.length > 24) this.__sampleStats.lastKillEvents.shift();
  }
  // 兼容旧调用入口
  kill(head = false, streak = 1) { this.killConfirm(streak, head); }
  _killFallback(tier, head, gain, hi = false) {
    if (!this.ctx) return; const c = this.ctx, t0 = c.currentTime;
    const freqs = [49, 55, 61.7, 65.4, 73.4], f = freqs[tier - 1] * (head ? 1.05 : 1) * (hi ? 1.059463 : 1), dur = 0.55 + tier * 0.12;
    const out = c.createGain(); out.gain.value = gain * 0.55; out.connect(this.killBus || this.master);
    const srcs = [];
    [1, 2, 3].forEach((h, i) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = i === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = f * h;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5 / (i + 1), t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur / (1 + i * 0.4));
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + tier * 260;
      o.connect(lp); lp.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur); srcs.push(o);
    });
    const nLen = (c.sampleRate * 0.06) | 0, b = c.createBuffer(1, nLen, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < nLen; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / nLen * 9);
    const s = c.createBufferSource(); s.buffer = b; const g = c.createGain(); g.gain.value = 0.18; s.connect(g); g.connect(out); s.start(t0); srcs.push(s);
    const rec = { out, sources: srcs, done: false }; this._killFallbackVoices.push(rec);
    setTimeout(() => { rec.done = true; const i = this._killFallbackVoices.indexOf(rec); if (i >= 0) this._killFallbackVoices.splice(i, 1); }, (dur + 0.1) * 1000);
  }
  enemyAttack(e) {
    if (!this.ready) return; const atk = e && e.spec && e.spec.attack; const now = performance.now();
    const eb = this.enemyBus || this.sfx;
    if (atk === 'plasma') { if (now - (this._eaT || 0) < 70) return; this._eaT = now; this._noiseBurst(0.2, 720, 1.0, 0.17, 'bandpass', eb); this._tone(250, 0.18, 0.075, 'sawtooth', -150, eb); }
    else if (atk === 'sniper') { if (now - (this._eaT || 0) < 90) return; this._eaT = now; this._noiseBurst(0.26, 1500, 0.8, 0.2, 'bandpass', eb); this._thump(74, 0.3, 0.2, eb); }
    else if (atk === 'minigun') { if (now - (this._eaT || 0) < 80) return; this._eaT = now; this._thump(66, 0.17, 0.17, eb); this._noiseBurst(0.1, 460, 0.8, 0.13, 'lowpass', eb); }
  }
  // BUILD 63：材质脚步 —— dry 干沥青清脆 / wet 二级薄水膜发潮 / puddle 深积水溅水 / metal 金属平台
  step(mode = 'dry', vol = 0.28) {
    if (typeof mode === 'boolean') mode = mode ? 'dry' : 'metal';
    if (!['dry', 'wet', 'puddle', 'metal', 'concrete'].includes(mode)) mode = 'dry';
    const now = performance.now(); if (now - this.lastStep < 130) return; this.lastStep = now;
    const bus = this.stepBus || this.sfx;
    let idx, rate = 0.92 + Math.random() * 0.16, g = vol;
    if (mode === 'puddle') { idx = 1 + ((Math.random() * 3) | 0); rate = 0.88 + Math.random() * 0.14; g = vol * 0.78; }
    else if (mode === 'wet') { idx = 4 + ((Math.random() * 3) | 0); rate = 0.98 + Math.random() * 0.12; g = vol * 0.92; }
    else if (mode === 'concrete') { idx = 4 + ((Math.random() * 3) | 0); rate = 1.05 + Math.random() * 0.12; g = vol * 0.98; }
    else if (mode === 'metal') { idx = 4 + ((Math.random() * 3) | 0); rate = 1.10 + Math.random() * 0.12; g = vol * 0.96; }
    else { idx = 4 + ((Math.random() * 3) | 0); rate = 1.12 + Math.random() * 0.14; g = vol * 1.0; }
    this._playBuffer('step_' + idx, g, rate, 0, 0, 0, bus);
    if (!this.ready) return;
    if (mode === 'puddle') {
      this._noiseBurst(0.16, 1450, 0.85, Math.min(0.34, vol * 0.95), 'bandpass', bus);
      this._noiseBurst(0.075, 3100, 1.1, Math.min(0.18, vol * 0.5), 'bandpass', bus);
    } else if (mode === 'wet') {
      this._noiseBurst(0.075, 2350, 1.3, Math.min(0.16, vol * 0.48), 'bandpass', bus);
    } else if (mode === 'dry') {
      this._noiseBurst(0.028, 3600, 1.6, Math.min(0.11, vol * 0.34), 'bandpass', bus);
    } else if (mode === 'concrete') {
      this._noiseBurst(0.04, 2700, 1.4, Math.min(0.10, vol * 0.3), 'bandpass', bus);
    } else if (mode === 'metal') {
      this._tone(310 + Math.random() * 80, 0.07, 0.055, 'triangle', -40, bus);
    }
  }
  // BUILD 63：材质命中短促音效 —— 砖墙砖屑 / 铁皮集装箱金属 / 水泥墩粉尘 / 柏油地面（自动节流防霰弹叠音）
  impact(kind = 'ground') {
    if (!this.ready) return;
    const now = performance.now(); if (now - (this._impT || 0) < 42) return; this._impT = now;
    const bus = this.sfx || this.master;
    if (kind === 'metal') {
      this._tone(1760 + Math.random() * 260, 0.085, 0.105, 'triangle', -520, bus);
      this._noiseBurst(0.038, 3600, 1.6, 0.12, 'bandpass', bus);
      this._thump(150, 0.045, 0.06, bus);
    } else if (kind === 'brick') {
      this._noiseBurst(0.075, 1150, 1.0, 0.21, 'bandpass', bus);
      this._noiseBurst(0.035, 2500, 1.4, 0.10, 'bandpass', bus);
      this._thump(165, 0.05, 0.09, bus);
    } else if (kind === 'concrete') {
      this._noiseBurst(0.09, 780, 0.85, 0.20, 'lowpass', bus);
      this._noiseBurst(0.028, 2700, 1.3, 0.075, 'bandpass', bus);
      this._thump(118, 0.06, 0.11, bus);
    } else {
      this._noiseBurst(0.055, 620, 0.85, 0.15, 'lowpass', bus);
      this._noiseBurst(0.022, 2900, 1.4, 0.052, 'bandpass', bus);
    }
  }
  // BUILD 63：Hitmarker 分层音效 —— 普通命中短促清脆 / 爆头更亮双频 / 击杀沉击+亮片
  hitmarker(kind = 'normal') {
    if (!this.ready) return;
    const bus = this.sfx || this.master;
    if (kind === 'kill') {
      this._tone(1180, 0.06, 0.16, 'triangle', -420, bus);
      this._noiseBurst(0.05, 2500, 1.5, 0.11, 'bandpass', bus);
      this._thump(96, 0.13, 0.16, bus);
    } else if (kind === 'head') {
      this._tone(2380, 0.045, 0.145, 'triangle', 520, bus);
      this._tone(3520, 0.038, 0.085, 'sine', 260, bus);
      this._noiseBurst(0.022, 4200, 1.8, 0.065, 'bandpass', bus);
    } else {
      this._tone(1760, 0.032, 0.125, 'triangle', -380, bus);
      this._noiseBurst(0.02, 3200, 1.8, 0.075, 'bandpass', bus);
    }
  }
  // BUILD 63：钻入屋檐 / 高架桥底 / 集装箱下方 → 雨声自动低通变闷衰减（0 露天 … 1 全遮挡）
  // BUILD 68：临海防雨补给走廊专用低通（约 1000Hz / 音量 -30% / ~0.4s 内恢复），不改变旧地图遮挡公式
  setRainShelter(v, opts) {
    const s = Math.max(0, Math.min(1, +v || 0));
    const corridor = !!(opts && opts.corridor);
    this.rainShelter = s; this.rainCorridor = corridor;
    let cut, hp, gain, tc;
    if (corridor) {
      const k = s; // 走廊内 s=1；离开恢复 s=0
      cut = 6500 * Math.pow(1000 / 6500, k);
      hp = 420 * Math.pow(150 / 420, k);
      gain = this.rainBaseGain * (1 - 0.30 * k);
      tc = 0.12; // 0.4s 内基本完成恢复
    } else {
      cut = 6500 * Math.pow(360 / 6500, s);
      hp = 420 * Math.pow(110 / 420, s);
      gain = this.rainBaseGain * (1 - 0.42 * s);
      tc = 0.16;
    }
    const mode = corridor && s > 0.01 ? 'corridor' : (s > 0.01 ? 'shelter' : 'open');
    if (!this.ctx || !this.rainLP) {
      this.rainLog = { shelter: s, cut, gain, mode, corridor, timeConstant: tc };
      return;
    }
    const c = this.ctx, t = c.currentTime;
    try {
      this.rainLP.frequency.setTargetAtTime(cut, t, tc);
      this.rainHP.frequency.setTargetAtTime(hp, t, tc);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(gain, t, tc);
    } catch (e) { }
    this.rainLog = { shelter: s, cut, gain, mode, corridor, timeConstant: tc };
  }
  // BUILD 68：AudioContext 状态 + AnalyserNode 时域电平（rms / peak / 非零采样点），读取无副作用
  getProbeLevel() {
    const exists = !!(this.analyser && this._analyserBuf);
    const out = {
      exists, state: this.ctx ? this.ctx.state : 'uninitialized', sampleRate: this.ctx ? this.ctx.sampleRate : 0,
      rms: 0, peak: 0, dbRms: -120, nonzeroSamples: 0, nonzeroRatio: 0, fftSize: exists ? this.analyser.fftSize : 0, samples: exists ? this._analyserBuf.length : 0,
    };
    if (exists) {
      try {
        this.analyser.getByteTimeDomainData(this._analyserBuf);
        let sum = 0, peak = 0, nz = 0; const n = this._analyserBuf.length;
        for (let i = 0; i < n; i++) {
          const d = this._analyserBuf[i] - 128; const v = d / 128;
          sum += v * v; const a = Math.abs(v); if (a > peak) peak = a;
          if (Math.abs(d) > 2) nz++;
        }
        out.rms = Math.sqrt(sum / n); out.peak = peak; out.dbRms = +(20 * Math.log10(Math.max(1e-5, out.rms))).toFixed(2);
        out.nonzeroSamples = nz; out.nonzeroRatio = +(nz / n).toFixed(3);
      } catch (e) { out.error = e && e.message || String(e); }
    }
    return out;
  }
  _satCurve(k = 2) {
    if (!this._satCache) this._satCache = {};
    if (this._satCache[k]) return this._satCache[k];
    const n = 1024, curve = new Float32Array(n), norm = Math.tanh(k);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * k) / norm; }
    this._satCache[k] = curve; return curve;
  }
  _burst(dur = 0.08, freq = 2000, q = 1.2, gain = 0.25, type = 'bandpass', at = 0, dest = null) {
    if (!this.ready) return; const c = this.ctx, t0 = c.currentTime + at, len = Math.max(1, (c.sampleRate * dur) | 0);
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2); }
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t0);
  }
  _thump(freq = 100, dur = 0.2, gain = 0.3, dest = null) {
    if (!this.ready) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, c.currentTime); o.frequency.exponentialRampToValueAtTime(38, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(); o.stop(c.currentTime + dur + 0.02);
  }
  _noiseBurst(dur = 0.08, freq = 2000, q = 1.2, gain = 0.25, type = 'bandpass', dest = null) {
    if (!this.ready) return; const c = this.ctx, len = Math.max(1, (c.sampleRate * dur) | 0);
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start();
  }
  _tone(freq = 800, dur = 0.08, gain = 0.15, type = 'triangle', slide = 0, dest = null) {
    if (!this.ready) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(); o.stop(c.currentTime + dur + 0.03);
  }
  // BUILD 67.5：换弹/拉栓音效预解码结果校验 + 静音节点预热（由加载页 prewarmPipeline 调用；不阻塞主线程）
  prewarmMech() {
    if (!this.ctx || !this.ready) return { ok: false, decoded: 0, total: 0 };
    const names = []; for (const k in this.sfxMap) { const n = this.sfxMap[k][0]; if (this.buffers[n] && !names.includes(n)) names.push(n); }
    const c = this.ctx, t0 = c.currentTime + 0.012; let n = 0;
    for (const name of names) {
      try { const s = c.createBufferSource(); s.buffer = this.buffers[name]; const g = c.createGain(); g.gain.value = 0.0001; s.connect(g); g.connect(this.sfx || this.master); s.start(t0, 0, Math.min(0.03, s.buffer.duration)); n++; } catch (e) { }
    }
    this._mechPrewarm = { ok: n > 0, decoded: n, total: names.length, mechSamples: names.filter(x => /^mech_/.test(x)).length, buffers: Object.keys(this.buffers).length };
    window.__audioPrewarm = this._mechPrewarm;
    return this._mechPrewarm;
  }
  mech(kind) {
    const m = this.sfxMap && this.sfxMap[kind];
    const bus = (kind === 'ui' || kind === 'deny') ? (this.uiBus || this.sfx) : this.sfx;
    if (m && this.ready && this.buffers[m[0]]) {
      const rate = kind === 'ui' ? 0.985 + Math.random() * 0.03 : 0.975 + Math.random() * 0.05;
      this._playBuffer(m[0], m[1], rate, 0, 0, 0, bus);
      this.__sampleStats.mechPlayed++; this.__sampleStats.lastMech = kind; this.__sampleStats.lastMechSample = m[0];
      return;
    }
    // 外部 CC0 素材未加载/解码失败：回退到原有合成机械音（保证离线或加载失败时仍有反馈）
    if (this.mechFallback && this.mechFallback[kind]) { kind = this.mechFallback[kind]; this.__sampleStats.fallback++; this.__sampleStats.mechFallback++; }
    switch (kind) {
      case 'magOut': this._noiseBurst(0.07, 1400, 1.5, 0.22); this._tone(260, 0.05, 0.12, 'square', -80); break;
      case 'magIn': this._noiseBurst(0.05, 2600, 2.0, 0.26); this._tone(420, 0.05, 0.14, 'square', -120); break;
      case 'bolt': this._noiseBurst(0.08, 3200, 2.5, 0.24); this._tone(180, 0.07, 0.12, 'sawtooth', 80); break;
      case 'boltClose': this._noiseBurst(0.055, 2800, 2.2, 0.26); this._tone(150, 0.06, 0.14, 'square', 40); break;
      case 'equip': this._noiseBurst(0.09, 1800, 1.0, 0.18); this._tone(140, 0.07, 0.12, 'triangle', 40); break;
      case 'dry': this._tone(1500, 0.03, 0.16, 'square'); break;
      case 'hit': this._tone(1500, 0.045, 0.2, 'triangle', -500); break;
      case 'head': this._tone(2100, 0.06, 0.24, 'triangle', -900); break;
      case 'kill': this.killConfirm(1, false); break;
      case 'hurt': this._noiseBurst(0.16, 420, 0.8, 0.4, 'lowpass'); this._tone(90, 0.18, 0.3, 'sine', -30); break;
      case 'pickup': this._tone(660, 0.07, 0.16, 'sine', 240); setTimeout(() => this._tone(990, 0.09, 0.14, 'sine', 160), 55); break;
      case 'level': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._tone(f, 0.24, 0.16, 'sine', 20), i * 80)); break;
      case 'unlock': [392, 587, 784, 1175].forEach((f, i) => setTimeout(() => this._tone(f, 0.3, 0.14, 'triangle', 30), i * 100)); break;
      case 'ui': this._tone(720, 0.035, 0.1, 'sine', 120, bus); break;
      case 'deny': this._tone(220, 0.09, 0.12, 'square', -60, bus); break;
      case 'reloadDone': this._noiseBurst(0.05, 2800, 2.2, 0.2); this._tone(520, 0.05, 0.12, 'square', 120); break;
      case 'shellIn': this._noiseBurst(0.035, 2200, 1.8, 0.22); this._tone(360, 0.055, 0.12, 'triangle', 70); break;
      case 'pump': this._noiseBurst(0.12, 1100, 1.2, 0.25); this._tone(150, 0.11, 0.14, 'sawtooth', -60); setTimeout(() => { this._noiseBurst(0.10, 1300, 1.2, 0.22); this._tone(130, 0.09, 0.12, 'square', -40); }, 115); break;
      case 'slide': this._noiseBurst(0.075, 2600, 2.1, 0.25); this._tone(310, 0.06, 0.12, 'square', -90); break;
      case 'charge': this._noiseBurst(0.10, 2300, 1.9, 0.25); this._tone(170, 0.09, 0.13, 'sawtooth', 130); break;
      case 'boltLift': this._noiseBurst(0.045, 1900, 1.6, 0.20); this._tone(240, 0.05, 0.11, 'square', -70); break;
      case 'heavyLock': this._thump(92, 0.18, 0.52); this._noiseBurst(0.06, 1600, 1.3, 0.24); this._tone(300, 0.06, 0.11, 'square', -60); break;
      case 'drumOut': this._noiseBurst(0.14, 760, 1.0, 0.26); this._tone(96, 0.13, 0.15, 'sawtooth', -35); break;
      case 'tap': this._noiseBurst(0.028, 3000, 2.2, 0.22); this._tone(520, 0.035, 0.10, 'triangle', 90); break;
      case 'magLock': this._noiseBurst(0.045, 2400, 2.0, 0.24); this._tone(380, 0.045, 0.12, 'square', -80); break;
      case 'pulse': this._thump(64, 0.55, 0.5); this._noiseBurst(0.45, 380, 0.7, 0.45, 'lowpass'); this._tone(1100, 0.35, 0.12, 'sawtooth', -900); break;
      case 'dash': this._noiseBurst(0.25, 900, 0.9, 0.3); this._tone(420, 0.22, 0.1, 'sine', 500); break;
      case 'focus': this._tone(330, 0.7, 0.18, 'sine', -140); this._tone(660, 0.6, 0.08, 'sine', -220); break;
      case 'over': this._tone(180, 0.4, 0.2, 'sawtooth', 380); this._noiseBurst(0.3, 2400, 0.8, 0.2); break;
      case 'wave': [196, 262, 330].forEach((f, i) => setTimeout(() => this._tone(f, 0.55, 0.15, 'sawtooth', -20), i * 140)); break;
      case 'death': this._tone(160, 0.9, 0.3, 'sawtooth', -110); this._noiseBurst(0.6, 240, 0.8, 0.35, 'lowpass'); break;
    }
  }
  _startAmbient() {
    if (!this.ctx || this.droneNodes) return;
    const c = this.ctx;
    const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0.16;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.08; const lg = c.createGain(); lg.gain.value = 0.07; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    src.connect(f); f.connect(g); g.connect(this.ambBus || this.master); src.start();
    // BUILD 63：独立雨声层（白噪 → 高通 → 低通 → 增益），供遮挡时动态低通变闷；ambBus 控制环境音量
    {
      const rlen = Math.floor(c.sampleRate * 4), rbuf = c.createBuffer(1, rlen, c.sampleRate), rd = rbuf.getChannelData(0);
      let lpz = 0; for (let i = 0; i < rlen; i++) { const w = Math.random() * 2 - 1; lpz += (w - lpz) * 0.42; rd[i] = (lpz * 0.72 + w * 0.28) * 0.9; }
      const rsrc = c.createBufferSource(); rsrc.buffer = rbuf; rsrc.loop = true;
      const rhp = c.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 420; rhp.Q.value = 0.45;
      const rlp = c.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 6500; rlp.Q.value = 0.35;
      const rg = c.createGain(); rg.gain.value = this.rainBaseGain;
      rsrc.connect(rhp); rhp.connect(rlp); rlp.connect(rg); rg.connect(this.ambBus || this.master); rsrc.start();
      this.rainHP = rhp; this.rainLP = rlp; this.rainGain = rg;
    }
    const dg = c.createGain(); dg.gain.value = 0.035; dg.connect(this.ambBus || this.master);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; lp.connect(dg);
    [55, 82.4, 110.2].forEach((fr, i) => { const o = c.createOscillator(); o.type = i === 1 ? 'sawtooth' : 'sine'; o.frequency.value = fr; const og = c.createGain(); og.gain.value = i === 1 ? 0.22 : 0.5; o.connect(og); og.connect(lp); o.start(); });
    this.droneNodes = true;
  }
}
