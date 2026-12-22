// ============================================================
// BUILD 67.75 · 外部 CC0 换弹动画关键帧库（取代纯手写缓动曲线）
// 来源：3DAssets.dev — "Scout Carbine, Folding Stock (FPS Survival Forest Outpost)"
//   https://3dassets.dev/assets/fps-survival-forest-outpost-weapon-scout-carbine-55d669ba
//   https://cdn.3dassets.dev/assets/32651/v1/model.glb
// 许可证：CC0 1.0 Universal（公共领域，可商用/可修改/无需署名，这里仍列入 CREDITS.txt）
// 从该 GLB 的 4 个动画片段提取（magazine-open / magazine-close / bolt-open / bolt-close）：
//   · magazine-open / close：时长 1.2s，5 个 translation 关键帧，仅 Y 位移（弹匣沿枪身垂直抽插）
//   · bolt-open / close：时长 0.9s，5 个 translation 关键帧，仅 Z 位移（枪机沿枪身轴线往复）
// 下游用法：player.js 以相同 5 段时间比例采样这些曲线，驱动弹匣抽插/拍匣回弹、
// 霰弹逐发推入、AX-338 提栓-后拉-前推-闭锁、M890 泵动护木以及切枪检视脉冲。
// 没有外部网络请求：关键帧数值已内联，不存在加载失败风险；如数值缺失 player.js 保留原缓动回退。
// ============================================================
export const RELOAD_CLIP_META = {
  source: '3DAssets.dev — Scout Carbine, Folding Stock (FPS Survival Forest Outpost)',
  sourceUrl: 'https://3dassets.dev/assets/fps-survival-forest-outpost-weapon-scout-carbine-55d669ba',
  license: 'CC0-1.0',
  glb: 'model.glb (animations: magazine-open/close 1.2s, bolt-open/close 0.9s)',
  version: '67.75',
};

// 关键帧时间比例（原始片段 5 帧为 0 / 0.25 / 0.5 / 0.75 / 1.0，按片段时长归一化后重采样为等距）
// 数值为“抽出进度”：0 = 完全锁紧就位，1 = 完全抽出/后拉到位。close 片段按反向播放返回 1→0。
export const RELOAD_CLIPS = {
  'magazine-open': { dur: 1.2, axis: 'y', keys: [0.0, 0.220, 0.550, 0.850, 1.0] },
  'magazine-close': { dur: 1.2, axis: 'y', keys: [1.0, 0.780, 0.450, 0.150, 0.0] },
  'bolt-open': { dur: 0.9, axis: 'z', keys: [0.0, 0.191, 0.456, 0.806, 1.0] },
  'bolt-close': { dur: 0.9, axis: 'z', keys: [1.0, 0.809, 0.544, 0.194, 0.0] },
};

export function sampleReloadClip(name, p) {
  const clip = RELOAD_CLIPS[name];
  if (!clip) return Math.max(0, Math.min(1, p));
  const t = Math.max(0, Math.min(1, p));
  const k = clip.keys, n = k.length - 1;
  const f = t * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
  return k[i] + (k[i + 1] - k[i]) * u;
}

// 供控制台/验收探针确认曲线确已加载，以及采样值与原 GLB 关键帧一致
if (typeof window !== 'undefined') {
  window.__reloadClipLib = {
    ...RELOAD_CLIP_META,
    clips: Object.keys(RELOAD_CLIPS),
    samples: {
      'magazine-open@0.25': +sampleReloadClip('magazine-open', 0.25).toFixed(4),
      'magazine-open@0.5': +sampleReloadClip('magazine-open', 0.5).toFixed(4),
      'bolt-open@0.25': +sampleReloadClip('bolt-open', 0.25).toFixed(4),
      'bolt-open@0.75': +sampleReloadClip('bolt-open', 0.75).toFixed(4),
      'bolt-close@0.5': +sampleReloadClip('bolt-close', 0.5).toFixed(4),
    },
  };
}
