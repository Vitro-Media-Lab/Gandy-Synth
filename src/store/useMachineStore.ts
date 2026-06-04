import { create } from 'zustand'
import {
  applyNodeChanges, applyEdgeChanges, addEdge,
  type Node, type Edge, type NodeChange, type EdgeChange, type Connection,
} from '@xyflow/react'
import type { PathPoint, PathSegment, SerializedNode, SerializedEdge } from '@/engine/types'
import { computePath, evalNodePath } from '@/engine/evaluate'

// ─── Default initial graph ────────────────────────────────────────────────────
// Two Signal nodes (horizontal + vertical) → Pen Output → classic Lissajous

const DRAG = { dragHandle: '.drag-handle' }

// Signal nodes side by side, 280px gap, Pen Output centred below
const INIT_NODES: Node[] = [
  {
    id: 'signal-1', type: 'signal', position: { x: 40, y: 60 }, ...DRAG,
    data: { waveform: 'sine', amplitude: 110, frequency: 1.5, phase: 0, angle: 0, damping: 0 },
  },
  {
    id: 'signal-2', type: 'signal', position: { x: 560, y: 60 }, ...DRAG,
    data: { waveform: 'sine', amplitude: 90, frequency: 2, phase: 45, angle: 90, damping: 0 },
  },
  {
    id: 'output-1', type: 'pen-output', position: { x: 250, y: 400 }, ...DRAG,
    data: { color: '#f5c842', strokeWidth: 1, opacity: 0.9, originX: 0, originY: 0 },
  },
]

const INIT_EDGES: Edge[] = [
  { id: 'e1', source: 'signal-1', sourceHandle: 'out', target: 'output-1', targetHandle: 'in' },
  { id: 'e2', source: 'signal-2', sourceHandle: 'out', target: 'output-1', targetHandle: 'in' },
]

// ─── Store ────────────────────────────────────────────────────────────────────

let _uid = Date.now()
function uid(prefix: string) { return `${prefix}-${_uid++}` }

interface MachineStore {
  // ReactFlow state
  nodes:       Node[]
  edges:       Edge[]
  onNodesChange: (changes: NodeChange[]) => void
  onEdgesChange: (changes: EdgeChange[]) => void
  onConnect:   (conn: Connection) => void

  // Computed output
  previewPaths:  PathSegment[]              // 2 000-step live preview (one per pen-output)
  fullPaths:     PathSegment[]              // 50 000-step worker result
  isComputing:   boolean
  liveDot:       PathPoint
  nodePreviews:  Record<string, PathPoint[]>

  // Settings
  maxT:   number
  steps:  number

  // Actions
  addNode:        (type: string, pos: { x: number; y: number }) => void
  updateNodeData: (id: string, patch: Record<string, unknown>) => void
  updateEdgeData: (id: string, patch: Record<string, unknown>) => void
  setPreviewPaths: (p: PathSegment[]) => void
  setFullPaths:    (p: PathSegment[]) => void
  setIsComputing:  (v: boolean) => void
  setLiveDot:      (p: PathPoint) => void
  setNodePreviews: (p: Record<string, PathPoint[]>) => void
  setMaxT:        (v: number) => void
  setSteps:       (v: number) => void

  // Serialization helpers
  serialize:     () => { nodes: SerializedNode[]; edges: SerializedEdge[] }
  exportPreset:  () => string
  importPreset:  (json: string) => void
}

export const useMachineStore = create<MachineStore>((set, get) => ({
  nodes:        INIT_NODES,
  edges:        INIT_EDGES,
  previewPaths: [],
  fullPaths:    [],
  isComputing:  false,
  liveDot:      null,
  nodePreviews: {},
  maxT:        24 * Math.PI,   // ≈ 75 seconds — enough for complex patterns
  steps:       50_000,

  onNodesChange: (changes) =>
    set((s) => ({ nodes: applyNodeChanges(changes, s.nodes) })),

  onEdgesChange: (changes) =>
    set((s) => ({ edges: applyEdgeChanges(changes, s.edges) })),

  onConnect: (conn) => {
    const isParam = conn.targetHandle?.startsWith('p:') ?? false
    set((s) => ({
      edges: addEdge({
        ...conn,
        id:   uid('e'),
        type: isParam ? 'param-edge' : undefined,
        data: isParam ? { component: 'mag' } : undefined,
      }, s.edges),
    }))
  },

  addNode: (type, pos) => {
    const defaultData: Record<string, Record<string, unknown>> = {
      rotor:        { radius: 80, speed: 1, phase: 0 },
      pendulum:     { amplitude: 120, frequency: 1, phase: 0, angle: 0, damping: 0 },
      'phase-mod':  { radius: 80, speed: 1, phase: 0, depth: 0.01 },
      'amp-mod':    { radius: 80, speed: 1, phase: 0, depth: 0.005 },
      linkage:    { armA: 150, armB: 150, isElbowUp: true },
      turntable:  { rotationSpeed: 0, translateX: 0, translateY: 0 },
      rod:        { length: 100, speed: 1, phase: 0 },
      signal:     { waveform: 'sine', amplitude: 100, frequency: 1, phase: 0, angle: 0, damping: 0 },
      modifier:   { operation: 'abs', modulo: 100, min: -100, max: 100 },
      cam:        { frequency: 2, dutyCycle: 0.7, phase: 0 },
      'pen-output':   { color: '#f5c842', strokeWidth: 1, opacity: 0.9, originX: 0, originY: 0 },
      'audio-output': { volume: 0.7, baseHz: 220, freqScale: 1, waveform: 'sine' },
    }
    const node: Node = {
      id: uid(type), type,
      position: pos,
      data: defaultData[type] ?? {},
      dragHandle: '.drag-handle',
    }
    set((s) => ({ nodes: [...s.nodes, node] }))
  },

  updateNodeData: (id, patch) =>
    set((s) => {
      // Apply the patch to the target node
      let nodes = s.nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, ...patch } } : n
      )

      // Propagate each changed param through = edges (param→param, both directions)
      const eqEdges = s.edges.filter(
        (e) => e.type === 'param-edge' &&
               e.sourceHandle?.startsWith('p:') &&
               e.targetHandle?.startsWith('p:')
      )
      if (eqEdges.length === 0) return { nodes }

      for (const [key, value] of Object.entries(patch)) {
        const queue: Array<{ nodeId: string; param: string }> = [{ nodeId: id, param: key }]
        const visited = new Set([`${id}:${key}`])

        while (queue.length > 0) {
          const cur = queue.shift()!
          for (const e of eqEdges) {
            // Forward: cur node's param output → target
            if (e.source === cur.nodeId && e.sourceHandle === `p:${cur.param}`) {
              const tp = e.targetHandle!.slice(2)
              const k  = `${e.target}:${tp}`
              if (!visited.has(k)) {
                visited.add(k)
                nodes = nodes.map((n) =>
                  n.id === e.target ? { ...n, data: { ...n.data, [tp]: value } } : n
                )
                queue.push({ nodeId: e.target, param: tp })
              }
            }
            // Backward: source of incoming = edge also updates
            if (e.target === cur.nodeId && e.targetHandle === `p:${cur.param}`) {
              const sp = e.sourceHandle!.slice(2)
              const k  = `${e.source}:${sp}`
              if (!visited.has(k)) {
                visited.add(k)
                nodes = nodes.map((n) =>
                  n.id === e.source ? { ...n, data: { ...n.data, [sp]: value } } : n
                )
                queue.push({ nodeId: e.source, param: sp })
              }
            }
          }
        }
      }

      return { nodes }
    }),

  updateEdgeData: (id, patch) =>
    set((s) => ({
      edges: s.edges.map((e) =>
        e.id === id ? { ...e, data: { ...(e.data ?? {}), ...patch } } : e
      ),
    })),

  setPreviewPaths: (p) => set({ previewPaths: p }),
  setFullPaths:    (p) => set({ fullPaths: p }),
  setIsComputing:  (v) => set({ isComputing: v }),
  setLiveDot:      (p) => set({ liveDot: p }),
  setNodePreviews: (p) => set({ nodePreviews: p }),
  setMaxT:       (v) => set({ maxT: v }),
  setSteps:      (v) => set({ steps: v }),

  serialize: () => {
    const { nodes, edges } = get()
    return {
      nodes: nodes.map((n) => ({
        id:       n.id,
        nodeType: n.type ?? 'pen-output',
        params:   n.data as Record<string, unknown>,
      })),
      edges: edges.map((e) => ({
        id:           e.id ?? '',
        source:       e.source,
        target:       e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
        data:         e.data as Record<string, unknown> | undefined,
      })),
    }
  },

  exportPreset: () => {
    const { nodes, edges, maxT, steps } = get()
    return JSON.stringify({
      v: 1,
      maxT, steps,
      nodes: nodes.map((n) => ({
        id: n.id, type: n.type, position: n.position,
        data: n.data, dragHandle: n.dragHandle,
      })),
      edges: edges.map((e) => ({
        id: e.id, source: e.source, target: e.target,
        sourceHandle: e.sourceHandle, targetHandle: e.targetHandle,
        type: e.type, data: e.data,
      })),
    }, null, 2)
  },

  importPreset: (json) => {
    try {
      const p = JSON.parse(json)
      if (p.v !== 1) throw new Error('Unknown preset version')
      set({
        nodes: p.nodes,
        edges: p.edges,
        ...(p.maxT  != null ? { maxT:  p.maxT  } : {}),
        ...(p.steps != null ? { steps: p.steps } : {}),
        fullPaths: [], previewPaths: [],
      })
    } catch (e) {
      console.error('Failed to load preset:', e)
    }
  },
}))

// ─── Compute preview synchronously (called on every parameter change) ─────────

export function triggerPreview() {
  const store = useMachineStore.getState()
  const { nodes, edges } = store.serialize()

  store.setPreviewPaths(computePath(nodes, edges, 2_000, store.maxT))

  // Per-node mini-previews — 80 steps over a fixed 4π window
  const previews: Record<string, PathPoint[]> = {}
  for (const n of nodes) {
    if (n.nodeType === 'pen-output') continue
    previews[n.id] = evalNodePath(n.id, nodes, edges, 80, 4 * Math.PI)
  }
  store.setNodePreviews(previews)
}

// Returns pen settings for the first pen-output node (used for the live dot colour).
export function getPenSettings(snapshot?: { nodes: MachineStore['nodes'] }) {
  const src    = snapshot ?? useMachineStore.getState()
  const output = src.nodes.find((n) => n.type === 'pen-output')
  const d      = (output?.data ?? {}) as Record<string, unknown>
  return {
    color:       (d.color       as string) ?? '#f5c842',
    strokeWidth: (d.strokeWidth as number) ?? 1,
    opacity:     (d.opacity     as number) ?? 0.9,
  }
}
