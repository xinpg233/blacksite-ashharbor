// BUILD 68 · 单活动世界生命周期：默认 Act1；旧港区 / 新地图互斥挂载，切换先 dispose 再 mount。
const TEXTURE_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap', 'envMap', 'lightMap', 'specularMap'];

export class WorldLifecycle {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.defaultEnv = { background: scene.background || null, environment: scene.environment || null, fog: scene.fog || null, environmentIntensity: scene.environmentIntensity ?? 1 };
    this.active = null;
    this.pendingId = null;
    this.registry = [];
    this.disposeLog = [];
    this.lastSwitchMs = 0;
    this.lastDispose = null;
    this._publish();
  }

  _publish() {
    const gpu = this.readGpu();
    window.__worldLifecycle = {
      activeWorldId: this.active ? this.active.id : null,
      mountedWorlds: this.active ? [this.active.id] : [],
      lastSwitchMs: this.lastSwitchMs,
      lastDispose: this.lastDispose,
      resourceRegistry: this.registry,
      disposeLog: this.disposeLog,
      registryCounts: this._countRegistry(),
      sceneNodes: this.scene.children.length,
      gpu,
      switches: this.switches || [],
      read: () => this.getStats(),
    };
  }

  readGpu() {
    const info = this.renderer && this.renderer.info;
    return {
      geometries: info && info.memory ? info.memory.geometries : 0,
      textures: info && info.memory ? info.memory.textures : 0,
      programs: info && info.programs ? info.programs.length : 0,
    };
  }

  _countRegistry() {
    const out = { total: this.registry.length, live: 0, disposed: 0, geometry: 0, texture: 0, material: 0, worldOwn: 0, other: 0 };
    for (const r of this.registry) {
      if (r.status === 'disposed') out.disposed++; else out.live++;
      if (r.kind === 'geometry') out.geometry++;
      else if (r.kind === 'texture') out.texture++;
      else if (r.kind === 'material') out.material++;
      else if (r.kind === 'worldOwn') out.worldOwn++;
      else out.other++;
    }
    return out;
  }

  _collectTreeResources(nodes) {
    const seen = new WeakSet(), entries = [];
    const push = (kind, label, ref) => {
      if (!ref || typeof ref !== 'object' || seen.has(ref)) return;
      seen.add(ref); entries.push({ worldId: this.pendingId, kind, label: String(label || kind), uuid: ref.uuid || '', ref, status: 'live' });
    };
    const visitMat = (mat, label) => {
      if (!mat) return;
      push('material', `${label}:mat:${mat.name || mat.type || 'mat'}`, mat);
      for (const k of TEXTURE_KEYS) { const tx = mat[k]; if (tx && typeof tx.dispose === 'function') push('texture', `${label}:tex:${mat.name || mat.type || 'mat'}:${k}`, tx); }
    };
    for (const root of nodes) {
      if (!root) continue;
      if (root.geometry) push('geometry', `${root.name || root.type || 'mesh'}:geo`, root.geometry);
      if (root.material) { if (Array.isArray(root.material)) root.material.forEach((m, i) => visitMat(m, `${root.name || root.type || 'mesh'}#${i}`)); else visitMat(root.material, root.name || root.type || 'mesh'); }
      if (typeof root.traverse === 'function') {
        root.traverse((o) => {
          if (!o || o === root) return;
          if (o.geometry) push('geometry', `${o.name || o.type || 'mesh'}:geo`, o.geometry);
          if (o.material) { if (Array.isArray(o.material)) o.material.forEach((m, i) => visitMat(m, `${o.name || o.type || 'mesh'}#${i}`)); else visitMat(o.material, o.name || o.type || 'mesh'); }
        });
      }
    }
    return entries;
  }

  async mount(id, builder) {
    if (this.active) this.disposeWorld();
    const t0 = performance.now();
    this.pendingId = id;
    const beforeNodes = new Set(this.scene.children);
    let world;
    try { world = await builder(); }
    catch (e) { this.pendingId = null; throw e; }
    const added = this.scene.children.filter(c => !beforeNodes.has(c));
    this.registry = [];
    if (world && Array.isArray(world._resources) && world._resources.length) {
      for (const r of world._resources) { r.worldId = id; r.status = 'live'; r.uuid = r.ref && r.ref.uuid || ''; this.registry.push(r); }
    } else {
      this.registry = this._collectTreeResources(added);
    }
    // 背景 / 环境贴图（旧地图 buildWorld 设置到 scene 上）也登记为世界自有资源
    const envObjects = [];
    if (this.scene.background && this.scene.background.isTexture) envObjects.push(['background', this.scene.background]);
    if (this.scene.environment && this.scene.environment.isTexture) envObjects.push(['environment', this.scene.environment]);
    const seenEnv = new Set(this.registry.map(r => r.ref));
    for (const [label, ref] of envObjects) {
      if (seenEnv.has(ref)) continue;
      seenEnv.add(ref);
      this.registry.push({ worldId: id, kind: 'texture', label: `scene:${label}`, uuid: ref.uuid || '', ref, status: 'live' });
    }
    this.active = { id, world, added, startedAt: t0 };
    this.lastSwitchMs = Math.round(performance.now() - t0);
    this._publish();
    return world;
  }

  disposeWorld() {
    if (!this.active) return null;
    const t0 = performance.now();
    const { id, world, added } = this.active;
    let ownCount = 0;
    if (world && typeof world.dispose === 'function') { try { world.dispose(); ownCount++; } catch (e) { /* keep dispose chain */ } }
    // BUILD 68.5：彻底清空旧世界碰撞/地图/刷怪数组与闸门引用，防止切回旧港（?mode=legacy）后残留空气墙
    if (world) {
      for (const k of ['colliders', 'fineColliders', 'mapRects', 'spawnPoints', 'roofedBoxes', 'lampDefs']) {
        try { if (Array.isArray(world[k])) world[k].length = 0; } catch (e) { }
      }
      maybe: {
        try {
          const gs = world.gates;
          if (gs && typeof gs === 'object') for (const gk of Object.keys(gs)) { try { delete gs[gk]; } catch (e) { } }
        } catch (e) { }
      }
      try { if (world.meta && Array.isArray(world.meta.stations)) world.meta.stations.length = 0; } catch (e) { }
    }
    // 把旧世界在场景中新增的节点全部摘除（先登记再释放）
    const resources = this.registry.slice();
    const seen = new Set();
    for (const r of resources) {
      const ref = r.ref;
      if (!ref || seen.has(ref)) { r.status = 'disposed'; continue; }
      seen.add(ref);
      try { if (typeof ref.dispose === 'function') ref.dispose(); } catch (e) { }
      r.status = 'disposed';
      r.disposedAt = Math.round(performance.now() - t0);
      const entry = { worldId: id, kind: r.kind, label: r.label, uuid: r.uuid, ms: r.disposedAt };
      this.disposeLog.push(entry);
      if (this.disposeLog.length > 4000) this.disposeLog.splice(0, this.disposeLog.length - 4000);
    }
    for (const node of added) { try { this.scene.remove(node); } catch (e) { } }
    // 清理世界节点上可能仍保留的场景环境引用
    this.scene.background = this.defaultEnv.background || null;
    this.scene.environment = null;
    this.scene.fog = null;
    this.scene.environmentIntensity = 1;
    const counts = this._countRegistry();
    this.lastDispose = {
      worldId: id,
      ms: Math.round(performance.now() - t0),
      resourcesTotal: resources.length,
      disposed: counts.disposed,
      remainingLive: counts.live,
      geometry: counts.geometry,
      texture: counts.texture,
      material: counts.material,
      worldOwn: counts.worldOwn,
      ownHookCalled: ownCount > 0,
      nodesRemoved: added.length,
      sceneNodesAfter: this.scene.children.length,
    };
    this.active = null;
    this.pendingId = null;
    this._publish();
    return this.lastDispose;
  }

  getStats() {
    return {
      activeWorldId: this.active ? this.active.id : null,
      mountedWorlds: this.active ? [this.active.id] : [],
      sceneNodes: this.scene.children.length,
      resourceRegistry: this.registry,
      registryCounts: this._countRegistry(),
      disposeLogLen: this.disposeLog.length,
      lastDispose: this.lastDispose,
      lastSwitchMs: this.lastSwitchMs,
      gpu: this.readGpu(),
      switches: (this.switches || []).slice(),
    };
  }
}
