// BUILD 68.6 · 第一幕 runGraph 最小原型（先用现有 mod1 / mod2 跑通「双门节点选择 + 浓雾异常词条」）
// - 节点：checkpoint 之后左右双门 → 左入 mod1（普通），右入 mod2（浓雾，跳过空置的 mod1 节点）
// - 词条：dense_fog 完整实现 apply(ctx) / tick(ctx, dt) / dispose(ctx)，并同步 scene.fog 与海面 uFogDensity
// - 不影响 ?mode=legacy：该运行时只在 Act1 的 act1Runtime 内创建，切回旧港时由 main.js 主动 dispose。
export const RUN_GRAPH_VERSION = '68.7.1';

export const RUN_MODIFIER_DEFS = {
  dense_fog: {
    id: 'dense_fog', name: '浓雾异常', short: '浓雾', color: '#9db8c4',
    desc: '灰冷海雾压进区域，能见度明显下降；清场后自动消散。',
  },
};

export function createRunGraphRuntime({ world, scene, clock }) {
  const now = () => {
    try { const t = typeof clock === 'function' ? clock() : clock; return +(Number(t) || 0).toFixed(2); } catch (e) { return 0; }
  };
  const getSeaUniforms = () => (world && world.seaUniforms) ? world.seaUniforms : null;

  // ---------- 1. 浓雾异常词条：apply / tick / dispose ----------
  const FOG_TARGET_DENSITY = 0.0115;
  const FOG_TINT = 0x546b76;
  const fogState = {
    id: 'dense_fog', name: '浓雾异常', active: false,
    applyCount: 0, tickCalls: 0, disposeCount: 0,
    appliedAt: null, lastTickAt: null, disposedAt: null,
    lastTickDt: null, base: null, targetDensity: FOG_TARGET_DENSITY, tint: FOG_TINT,
    lastAppliedNode: null, minDensity: null, maxDensity: null,
  };
  const fogModifier = {
    id: 'dense_fog', name: '浓雾异常',
    apply(ctx = {}) {
      if (fogState.active) return false;
      const fog = scene && scene.fog;
      const su = getSeaUniforms();
      const base = {
        density: fog ? fog.density : null,
        color: fog && fog.color && fog.color.getHex ? fog.color.getHex() : null,
        seaDensity: su && su.uFogDensity ? su.uFogDensity.value : null,
        seaColor: su && su.uFogColor && su.uFogColor.value && su.uFogColor.value.getHex ? su.uFogColor.value.getHex() : null,
      };
      fogState.base = base;
      fogState.active = true;
      fogState.applyCount++;
      fogState.appliedAt = now();
      fogState.lastAppliedNode = ctx.nodeId || null;
      fogState.minDensity = FOG_TARGET_DENSITY;
      fogState.maxDensity = FOG_TARGET_DENSITY;
      if (fog) {
        fog.density = FOG_TARGET_DENSITY;
        if (fog.color && fog.color.setHex) fog.color.setHex(FOG_TINT);
      }
      if (su) {
        if (su.uFogDensity) su.uFogDensity.value = FOG_TARGET_DENSITY;
        if (su.uFogColor && su.uFogColor.value && su.uFogColor.value.setHex) su.uFogColor.value.setHex(FOG_TINT);
      }
      return true;
    },
    tick(ctx = {}, dt = 0) {
      if (!fogState.active) return false;
      const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
      fogState.tickCalls++;
      fogState.lastTickAt = now();
      fogState.lastTickDt = +step.toFixed(4);
      const t = typeof ctx.clock === 'function' ? ctx.clock() : now();
      const wobble = Math.sin(t * 0.55) * 0.00042 + Math.sin(t * 1.37 + 0.7) * 0.00016;
      const dens = FOG_TARGET_DENSITY + wobble;
      fogState.minDensity = Math.min(fogState.minDensity == null ? dens : fogState.minDensity, dens);
      fogState.maxDensity = Math.max(fogState.maxDensity == null ? dens : fogState.maxDensity, dens);
      const fog = scene && scene.fog;
      if (fog) fog.density = dens;
      const su = getSeaUniforms();
      if (su && su.uFogDensity) su.uFogDensity.value = dens;
      return true;
    },
    dispose(ctx = {}) {
      if (!fogState.active) return false;
      const b = fogState.base || {};
      const fog = scene && scene.fog;
      if (fog) {
        if (Number.isFinite(b.density)) fog.density = b.density;
        if (b.color != null && fog.color && fog.color.setHex) fog.color.setHex(b.color);
      }
      const su = getSeaUniforms();
      if (su) {
        if (Number.isFinite(b.seaDensity) && su.uFogDensity) su.uFogDensity.value = b.seaDensity;
        if (b.seaColor != null && su.uFogColor && su.uFogColor.value && su.uFogColor.value.setHex) su.uFogColor.value.setHex(b.seaColor);
      }
      fogState.active = false;
      fogState.disposeCount++;
      fogState.disposedAt = now();
      return true;
    },
    isActive() { return fogState.active; },
    snapshot() {
      const fog = scene && scene.fog;
      const su = getSeaUniforms();
      return {
        ...fogState, base: fogState.base ? { ...fogState.base } : null,
        api: ['apply', 'tick', 'dispose'],
        currentSceneDensity: fog ? +Number(fog.density).toFixed(6) : null,
        currentSceneColor: fog && fog.color && fog.color.getHex ? '#' + fog.color.getHexString() : null,
        currentSeaDensity: su && su.uFogDensity ? +Number(su.uFogDensity.value).toFixed(6) : null,
        currentSeaColor: su && su.uFogColor && su.uFogColor.value && su.uFogColor.value.getHex ? '#' + su.uFogColor.value.getHexString() : null,
        def: RUN_MODIFIER_DEFS.dense_fog,
      };
    },
  };
  const modifiers = { dense_fog: fogModifier };

  // ---------- 2. 图定义：只用现有 mod1 / mod2 作为节点模板 ----------
  const layout = (world && world.layout) || { segments: [] };
  const seg1 = layout.segments.find(s => s.id === 'mod1') || { moduleId: 'A', name: '模块1' };
  const seg2 = layout.segments.find(s => s.id === 'mod2') || { moduleId: 'B', name: '模块2' };
  const nodeTitle = seg => `${seg.moduleId} · ${seg.name}`;
  const graph = {
    id: 'act1_nodegraph_v1_686', version: RUN_GRAPH_VERSION,
    start: 'checkpoint',
    nodes: [
      { id: 'mod1', encounterId: 'enc_mod1', moduleId: seg1.moduleId, title: nodeTitle(seg1), kind: 'combat', modifiers: [] },
      { id: 'mod2', encounterId: 'enc_mod2', moduleId: seg2.moduleId, title: nodeTitle(seg2), kind: 'combat', modifiers: ['dense_fog'] },
    ],
    edges: [
      { id: 'checkpoint:left:mod1', from: 'checkpoint', side: 'left', to: 'mod1', skipEncounters: [] },
      { id: 'checkpoint:right:mod2', from: 'checkpoint', side: 'right', to: 'mod2', skipEncounters: ['enc_mod1'] },
    ],
  };

  const state = {
    phase: 'await_choice', selectedDoor: null, selectedNode: null, currentNode: null,
    visitedNodes: [], skippedNodes: [], doorLog: [], history: [],
    nextEntryNode: 'mod1', tickCalls: 0, currentTickDt: 0,
  };

  const syncMeta = () => {
    try {
      if (!world || !world.meta) return;
      const mr = world.meta.runGraph || (world.meta.runGraph = {});
      mr.prototype = 'run_graph_v1';
      mr.version = RUN_GRAPH_VERSION;
      mr.graphId = graph.id;
      mr.selectedDoor = state.selectedDoor;
      mr.selectedNode = state.selectedNode;
      mr.currentNode = state.currentNode;
      mr.visitedNodes = state.visitedNodes.slice();
      mr.skippedNodes = state.skippedNodes.slice();
      mr.activeModifiers = activeModifierIds();
      mr.fogActive = fogModifier.isActive();
      mr.fogApplyCount = fogState.applyCount;
      mr.fogTickCalls = fogState.tickCalls;
      mr.fogDisposeCount = fogState.disposeCount;
      mr.nodeTitles = Object.fromEntries(graph.nodes.map(n => [n.id, n.title]));
      mr.edgeLabels = Object.fromEntries(graph.edges.map(e => [e.side, e.to]));
    } catch (e) { }
  };
  const activeModifierIds = () => {
    if (!state.currentNode) return [];
    const n = graph.nodes.find(x => x.id === state.currentNode);
    if (!n) return [];
    return n.modifiers.filter(id => modifiers[id] && modifiers[id].isActive());
  };

  function chooseDoor(side, extra = {}) {
    const edge = graph.edges.find(e => e.from === 'checkpoint' && e.side === side);
    if (!edge) return { ok: false, error: 'bad_side' };
    if (state.selectedDoor) return { ok: false, already: true, side: state.selectedDoor, nodeId: state.selectedNode };
    state.selectedDoor = side;
    state.selectedNode = edge.to;
    state.phase = 'door_selected';
    for (const id of edge.skipEncounters) if (!state.skippedNodes.includes(id)) state.skippedNodes.push(id);
    const rec = { side, nodeId: edge.to, at: now(), x: extra.x, z: extra.z, via: extra.via || 'zone', skipped: edge.skipEncounters.slice() };
    state.doorLog.push(rec);
    state.history.push({ type: 'choose_door', ...rec });
    syncMeta();
    return { ok: true, ...rec, edge };
  }

  function enterNode(nodeId, extra = {}) {
    const node = graph.nodes.find(n => n.id === nodeId);
    if (!node) return { ok: false, error: 'bad_node' };
    if (state.currentNode === nodeId) return { ok: true, already: true, nodeId, applied: [] };
    if (state.currentNode) completeNode(state.currentNode, { reason: 'switch' });
    state.currentNode = nodeId;
    if (!state.visitedNodes.includes(nodeId)) state.visitedNodes.push(nodeId);
    state.phase = 'in_node';
    const applied = [];
    for (const mid of node.modifiers) {
      const mod = modifiers[mid];
      if (mod && !mod.isActive()) {
        const did = mod.apply({ world, scene, nodeId, now });
        if (did) applied.push(mid);
      }
    }
    const rec = { type: 'enter_node', nodeId, encounterId: node.encounterId, title: node.title, applied, at: now(), via: extra.via || 'runtime' };
    state.history.push(rec);
    syncMeta();
    return { ok: true, nodeId, applied, node };
  }

  function completeNode(nodeId, extra = {}) {
    const node = graph.nodes.find(n => n.id === nodeId);
    const disposed = [];
    if (node) {
      for (const mid of node.modifiers) {
        const mod = modifiers[mid];
        if (mod && mod.isActive() && mod.dispose({ world, scene, nodeId: nodeId, now })) disposed.push(mid);
      }
    }
    if (state.currentNode === nodeId) state.currentNode = null;
    state.phase = 'node_cleared';
    const rec = { type: 'complete_node', nodeId, disposed, at: now(), ...extra };
    state.history.push(rec);
    syncMeta();
    return { ok: true, nodeId, disposed };
  }

  function tick(dt) {
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    state.tickCalls++;
    state.currentTickDt = +step.toFixed(4);
    const active = activeModifierIds();
    for (const mid of active) {
      const mod = modifiers[mid];
      if (mod && mod.tick) mod.tick({ world, scene, nodeId: state.currentNode, clock: now, now }, step);
    }
    if (active.length) syncMeta();
    return active.length;
  }

  function reset() {
    for (const id of Object.keys(modifiers)) { const m = modifiers[id]; if (m.isActive && m.isActive()) m.dispose({ world, scene, reason: 'reset', now }); }
    state.phase = 'await_choice'; state.selectedDoor = null; state.selectedNode = null; state.currentNode = null;
    state.visitedNodes.length = 0; state.skippedNodes.length = 0; state.doorLog.length = 0; state.history.length = 0;
    state.tickCalls = 0; state.currentTickDt = 0;
    syncMeta();
    return true;
  }

  function dispose(reason = 'dispose') {
    for (const id of Object.keys(modifiers)) { const m = modifiers[id]; if (m.isActive && m.isActive()) m.dispose({ world, scene, reason, now }); }
    state.currentNode = null; state.phase = 'disposed';
    syncMeta();
    return true;
  }

  function snapshot() {
    const fog = scene && scene.fog;
    const su = getSeaUniforms();
    return {
      version: RUN_GRAPH_VERSION, prototype: 'run_graph_v1',
      graph: { id: graph.id, start: graph.start, nodes: graph.nodes.map(n => ({ ...n, modifiers: n.modifiers.slice() })), edges: graph.edges.map(e => ({ ...e, skipEncounters: e.skipEncounters.slice() })) },
      phase: state.phase, selectedDoor: state.selectedDoor, selectedNode: state.selectedNode, currentNode: state.currentNode,
      visitedNodes: state.visitedNodes.slice(), skippedNodes: state.skippedNodes.slice(),
      doorLog: state.doorLog.map(d => ({ ...d, skipped: d.skipped.slice() })), history: state.history.map(h => ({ ...h })),
      activeModifiers: activeModifierIds(),
      modifiers: { dense_fog: fogModifier.snapshot() },
      fogModifier: fogModifier.snapshot(),
      fog: {
        sceneDensity: fog ? +Number(fog.density).toFixed(6) : null,
        sceneColor: fog && fog.color && fog.color.getHex ? '#' + fog.color.getHexString() : null,
        seaDensity: su && su.uFogDensity ? +Number(su.uFogDensity.value).toFixed(6) : null,
        seaColor: su && su.uFogColor && su.uFogColor.value && su.uFogColor.value.getHex ? '#' + su.uFogColor.value.getHexString() : null,
      },
      tickCalls: state.tickCalls, currentTickDt: state.currentTickDt,
      meta: world && world.meta && world.meta.runGraph ? { ...world.meta.runGraph } : null,
    };
  }

  syncMeta();
  return {
    version: RUN_GRAPH_VERSION, graph, modifiers,
    chooseDoor, enterNode, completeNode, tick, reset, dispose, snapshot, syncMeta,
    get currentNode() { return state.currentNode; },
    get selectedDoor() { return state.selectedDoor; },
    get selectedNode() { return state.selectedNode; },
    get skippedNodes() { return state.skippedNodes.slice(); },
  };
}