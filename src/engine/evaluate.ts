import type { Vec2, PathPoint, PathSegment, SerializedNode, SerializedEdge } from './types'

// ─── Wave functions ───────────────────────────────────────────────────────────
// Add a new case here to support additional waveforms across the whole engine.

function wave(type: string, x: number): number {
  switch (type) {
    case 'triangle':
      // Band-limited approximation via arcsin — smooth, no aliasing
      return (2 / Math.PI) * Math.asin(Math.sin(x))
    case 'sawtooth':
      // Normalised ramp −1 → +1 over one cycle
      return 2 * (x / (2 * Math.PI) - Math.floor(x / (2 * Math.PI) + 0.5))
    case 'square':
      return Math.sin(x) >= 0 ? 1 : -1
    default: // 'sine'
      return Math.sin(x)
  }
}

// ─── Circle-circle intersection ───────────────────────────────────────────────
//
// Two arms of lengths r1 and r2 are pinned at p1 and p2. Their free ends
// must meet at one point — the joint. There are always two mirror-image
// solutions. We pick between them in two ways:
//
//  1. If `prev` (last frame's joint position) is available, pick whichever
//     solution is closer to it. This is "branch tracking" and is the primary
//     guard against topology flips / line jumps.
//
//  2. On the very first frame (prev = null), fall back to the static `elbowUp`
//     flag to seed the initial branch.
//
// Degenerate cases:
//  • d ≈ 0 (overlapping centres): epsilon injected to avoid ÷0.
//  • d > r1+r2 or d < |r1−r2|: circles unreachable; joint clamped to the
//    line P1→P2 (the arm is simply overstretched — still deterministic).

export function circleIntersection(
  p1: Vec2, p2: Vec2,
  r1: number, r2: number,
  elbowUp: boolean,
  prev: Vec2 | null = null,
): Vec2 {
  const [x1, y1] = p1, [x2, y2] = p2
  const dx = x2 - x1, dy = y2 - y1
  let d = Math.hypot(dx, dy)
  if (d < 1e-5) d = 1e-5

  // Degenerate: clamp to line between centres
  if (d >= r1 + r2 || d <= Math.abs(r1 - r2)) {
    const t = Math.max(0, Math.min(1, r1 / Math.max(d, 1e-5)))
    return [x1 + t * dx, y1 + t * dy]
  }

  // Law of cosines → chord midpoint + perpendicular offset
  const a  = (r1 * r1 - r2 * r2 + d * d) / (2 * d)
  const h  = Math.sqrt(Math.max(0, r1 * r1 - a * a))
  const mx = x1 + (a / d) * dx
  const my = y1 + (a / d) * dy
  const px = (-dy / d) * h
  const py = ( dx / d) * h

  const sol1: Vec2 = [mx + px, my + py]
  const sol2: Vec2 = [mx - px, my - py]

  if (prev) {
    // Branch tracking — pick the solution nearest to last frame's position
    const d1 = Math.hypot(sol1[0] - prev[0], sol1[1] - prev[1])
    const d2 = Math.hypot(sol2[0] - prev[0], sol2[1] - prev[1])
    return d1 <= d2 ? sol1 : sol2
  }

  // First-frame seed: use the static elbow flag
  return elbowUp ? sol1 : sol2
}

// ─── Graph evaluator (one frame) ──────────────────────────────────────────────

function evalNode(
  nodeId:    string,
  byTarget:  Map<string, SerializedEdge[]>,
  t:         number,
  nodeMap:   Map<string, SerializedNode>,
  cache:     Map<string, PathPoint>,
  prevPos:   Map<string, Vec2>,          // cross-frame joint positions
  tracking:  boolean = false,            // true = bypass gates (cam/sync), used for dot tracking
): PathPoint {
  if (cache.has(nodeId)) return cache.get(nodeId)!

  const node = nodeMap.get(nodeId)
  if (!node) { cache.set(nodeId, null); return null }

  const edges = byTarget.get(nodeId) ?? []
  const p = node.params as Record<string, unknown>

  // Sum all wires connected to `handle`, ignoring nulls. Returns [0,0] if none.
  const sumInputs = (handle: string): Vec2 => {
    let x = 0, y = 0
    for (const e of edges) {
      if (e.targetHandle !== handle) continue
      const r = evalNode(e.source, byTarget, t, nodeMap, cache, prevPos, tracking)
      if (r) { x += r[0]; y += r[1] }
    }
    return [x, y]
  }

  // Same but returns null if ANY upstream wire is null (pen-up propagation).
  const sumNullable = (handle: string): PathPoint => {
    const es = edges.filter(e => e.targetHandle === handle)
    if (es.length === 0) return null
    let x = 0, y = 0
    for (const e of es) {
      const r = evalNode(e.source, byTarget, t, nodeMap, cache, prevPos, tracking)
      if (r === null) return null
      x += r[0]; y += r[1]
    }
    return [x, y]
  }

  // Resolve a param: if a wire targets `p:name`, use that value; else use fallback.
  // param→param wires read the source node's static value directly.
  // position→param wires evaluate the source position and extract X / Y / Mag.
  const getParam = (name: string, fallback: number): number => {
    const handle = `p:${name}`
    const es = edges.filter(e => e.targetHandle === handle)
    if (es.length === 0) return fallback
    let total = 0
    for (const e of es) {
      if (e.sourceHandle?.startsWith('p:')) {
        const srcNode = nodeMap.get(e.source)
        if (!srcNode) continue
        total += (srcNode.params[e.sourceHandle.slice(2)] as number) ?? 0
      } else {
        const r = evalNode(e.source, byTarget, t, nodeMap, cache, prevPos, tracking)
        if (!r) continue
        const comp = (e.data?.component as string) ?? 'mag'
        if (comp === 'x') total += r[0]
        else if (comp === 'y') total += r[1]
        else total += Math.hypot(r[0], r[1])
      }
    }
    return total
  }

  let result: PathPoint = null

  // Bypass: pass input through unchanged, preserving pen-up nulls
  if (p.bypassed) {
    const hasInput = edges.some(e => e.targetHandle === 'in')
    result = hasInput ? sumNullable('in') : [0, 0]
    cache.set(nodeId, result)
    return result
  }

  switch (node.nodeType) {

    case 'rotor': {
      const [bx, by] = sumInputs('in')
      const radius = getParam('radius', p.radius as number)
      const speed  = getParam('speed',  p.speed  as number)
      const phase  = getParam('phase',  p.phase  as number)
      result = [
        bx + radius * Math.cos(t * speed + phase),
        by + radius * Math.sin(t * speed + phase),
      ]
      break
    }

    case 'pendulum': {
      const [bx, by] = sumInputs('in')
      const amplitude = getParam('amplitude', p.amplitude as number)
      const frequency = getParam('frequency', p.frequency as number)
      const phase     = getParam('phase',     p.phase     as number)
      const angle     = getParam('angle',     p.angle     as number)
      const damping   = getParam('damping',   p.damping   as number)
      const v = amplitude * Math.exp(-damping * t) * Math.sin(t * frequency + phase)
      const theta = angle * (Math.PI / 180)
      result = [bx + v * Math.cos(theta), by + v * Math.sin(theta)]
      break
    }

    case 'phase-mod': {
      const [bx, by] = sumInputs('in')
      const r  = getParam('radius', p.radius as number)
      const s  = getParam('speed',  p.speed  as number)
      const ph = getParam('phase',  p.phase  as number)
      const d  = getParam('depth',  p.depth  as number)
      result = [
        bx + r * Math.cos(t * s + ph + bx * d),
        by + r * Math.sin(t * s + ph + by * d),
      ]
      break
    }

    case 'amp-mod': {
      const [bx, by] = sumInputs('in')
      const r  = getParam('radius', p.radius as number)
      const s  = getParam('speed',  p.speed  as number)
      const ph = getParam('phase',  p.phase  as number)
      const d  = getParam('depth',  p.depth  as number)
      const amp = Math.max(0.01, 1 + Math.hypot(bx, by) * d)
      result = [
        bx + r * amp * Math.cos(t * s + ph),
        by + r * amp * Math.sin(t * s + ph),
      ]
      break
    }

    case 'turntable': {
      const [bx, by] = sumInputs('in')
      const rotationSpeed = getParam('rotationSpeed', p.rotationSpeed as number)
      const translateX    = getParam('translateX',    (p.translateX   as number) ?? 0)
      const translateY    = getParam('translateY',    (p.translateY   as number) ?? 0)
      const theta = t * rotationSpeed
      const c = Math.cos(theta), s = Math.sin(theta)
      const lx = bx + translateX * t
      const ly = by + translateY * t
      result = [lx * c - ly * s, lx * s + ly * c]
      break
    }

    case 'rod': {
      const [bx, by] = sumInputs('in')
      const length = getParam('length', p.length as number)
      const speed  = getParam('speed',  p.speed  as number)
      const phase  = getParam('phase',  p.phase  as number) * (Math.PI / 180)
      result = [
        bx + length * Math.cos(t * speed + phase),
        by + length * Math.sin(t * speed + phase),
      ]
      break
    }

    case 'signal': {
      const [bx, by]  = sumInputs('in')
      const amplitude = getParam('amplitude', p.amplitude as number)
      const frequency = getParam('frequency', p.frequency as number)
      const phaseDeg  = getParam('phase',     p.phase     as number)
      const angleDeg  = getParam('angle',     p.angle     as number)
      const damping   = getParam('damping',   p.damping   as number)
      const phaseRad  = phaseDeg * (Math.PI / 180)
      const angleRad  = angleDeg * (Math.PI / 180)
      const v = amplitude
              * Math.exp(-damping * t)
              * wave((p.waveform as string) ?? 'sine', t * frequency + phaseRad)
      result = [bx + v * Math.cos(angleRad), by + v * Math.sin(angleRad)]
      break
    }

    case 'modifier': {
      const inp = sumNullable('in'); if (inp === null) break
      switch (p.operation as string) {
        case 'abs':
          result = [Math.abs(inp[0]), Math.abs(inp[1])]
          break
        case 'mod': {
          const m = getParam('modulo', (p.modulo as number) ?? 100)
          result = [((inp[0] % m) + m) % m, ((inp[1] % m) + m) % m]
          break
        }
        case 'clamp': {
          const lo = getParam('min', (p.min as number) ?? -100)
          const hi = getParam('max', (p.max as number) ?? 100)
          result = [Math.min(hi, Math.max(lo, inp[0])), Math.min(hi, Math.max(lo, inp[1]))]
          break
        }
        case 'invert':
          result = [-inp[0], -inp[1]]
          break
        default:
          result = inp
      }
      break
    }

    case 'cam': {
      const inp = sumNullable('in'); if (inp === null) break
      if (tracking) { result = inp; break }
      const frequency = getParam('frequency', p.frequency as number)
      const dutyCycle = getParam('dutyCycle', p.dutyCycle as number)
      const phase     = getParam('phase',     (p.phase    as number) ?? 0)
      const cyclePos  = ((t * frequency + phase) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
      result = cyclePos / (2 * Math.PI) < dutyCycle ? inp : null
      break
    }

    case 'pen-output': {
      const pos = sumNullable('in')
      if (pos === null) break
      result = [
        pos[0] + ((p.originX as number) ?? 0),
        pos[1] + ((p.originY as number) ?? 0),
      ]
      break
    }

    case 'audio-output': {
      result = sumNullable('in')
      break
    }
  }

  cache.set(nodeId, result)
  return result
}

// ─── Jump filter ──────────────────────────────────────────────────────────────
//
// Even with branch tracking, extreme configurations can still produce a step
// that is many times larger than the surrounding steps (e.g., when the Linkage
// momentarily degenerates). This filter detects those outlier steps and inserts
// a pen-up break instead of drawing the errant streak.
//
// Threshold: 8× the 75th-percentile step size.  Generous enough not to clip
// intentional high-speed motion, tight enough to catch genuine jumps.

function filterJumps(path: PathPoint[]): PathPoint[] {
  // Collect all finite step distances
  const dists: number[] = []
  let last: Vec2 | null = null
  for (const pt of path) {
    if (pt && last) dists.push(Math.hypot(pt[0] - last[0], pt[1] - last[1]))
    if (pt) last = pt
  }
  if (dists.length === 0) return path

  dists.sort((a, b) => a - b)
  const p75 = dists[Math.floor(dists.length * 0.75)]
  const threshold = p75 * 8

  // Re-walk path, inserting null before any step exceeding the threshold
  const result: PathPoint[] = []
  let prev: Vec2 | null = null
  for (const pt of path) {
    if (pt && prev) {
      const dist = Math.hypot(pt[0] - prev[0], pt[1] - prev[1])
      if (dist > threshold) result.push(null)
    }
    result.push(pt)
    if (pt) prev = pt
  }
  return result
}

// ─── Public entry points ──────────────────────────────────────────────────────

export function computePath(
  nodes: SerializedNode[],
  edges: SerializedEdge[],
  steps: number,
  maxT:  number,
): PathSegment[] {
  const nodeMap  = new Map<string, SerializedNode>(nodes.map(n => [n.id, n]))
  const byTarget = new Map<string, SerializedEdge[]>()
  for (const e of edges) {
    if (!byTarget.has(e.target)) byTarget.set(e.target, [])
    byTarget.get(e.target)!.push(e)
  }

  const outputNodes = nodes.filter(n => n.nodeType === 'pen-output' && !n.params.bypassed)
  if (outputNodes.length === 0) return []

  // One shared prevPos and per-step cache keeps branch tracking consistent
  // across all outputs and avoids re-evaluating shared upstream nodes.
  const prevPos  = new Map<string, Vec2>()
  const allPaths = outputNodes.map(() => [] as PathPoint[])

  for (let i = 0; i < steps; i++) {
    const t     = (i / steps) * maxT
    const cache = new Map<string, PathPoint>()

    for (let j = 0; j < outputNodes.length; j++) {
      allPaths[j].push(evalNode(outputNodes[j].id, byTarget, t, nodeMap, cache, prevPos))
    }
    for (const [id, pos] of cache) {
      if (pos) prevPos.set(id, pos)
    }
  }

  return outputNodes.map((n, j) => {
    const p = n.params as Record<string, unknown>
    return {
      path:        filterJumps(allPaths[j]),
      color:       (p.color       as string) ?? '#f5c842',
      strokeWidth: (p.strokeWidth as number) ?? 1,
      opacity:     (p.opacity     as number) ?? 0.9,
    }
  })
}

// Per-node mini-preview — evaluates one specific node over a short time window.
// Uses tracking=true so cam/sync gates are bypassed and the underlying signal
// is always visible regardless of gating state.
export function evalNodePath(
  nodeId: string,
  nodes:  SerializedNode[],
  edges:  SerializedEdge[],
  steps:  number,
  maxT:   number,
): PathPoint[] {
  const nodeMap  = new Map<string, SerializedNode>(nodes.map(n => [n.id, n]))
  const byTarget = new Map<string, SerializedEdge[]>()
  for (const e of edges) {
    if (!byTarget.has(e.target)) byTarget.set(e.target, [])
    byTarget.get(e.target)!.push(e)
  }
  const prevPos = new Map<string, Vec2>()
  const result: PathPoint[] = []
  for (let i = 0; i < steps; i++) {
    const t     = (i / (steps - 1)) * maxT
    const cache = new Map<string, PathPoint>()
    result.push(evalNode(nodeId, byTarget, t, nodeMap, cache, prevPos, true))
    for (const [id, pos] of cache) { if (pos) prevPos.set(id, pos) }
  }
  return result
}

// Single-frame evaluation for the live dot (no branch tracking needed)
export function evalAtTime(
  nodes: SerializedNode[],
  edges: SerializedEdge[],
  t:     number,
): PathPoint {
  const nodeMap  = new Map<string, SerializedNode>(nodes.map(n => [n.id, n]))
  const byTarget = new Map<string, SerializedEdge[]>()
  for (const e of edges) {
    if (!byTarget.has(e.target)) byTarget.set(e.target, [])
    byTarget.get(e.target)!.push(e)
  }
  const outputNode = nodes.find(n => n.nodeType === 'pen-output' && !n.params.bypassed)
  if (!outputNode) return null
  return evalNode(outputNode.id, byTarget, t, nodeMap, new Map(), new Map())
}

// Like evalAtTime but bypasses cam/sync gates — gives the physical pen arm
// position even when the pen is lifted, so the preview dot never disappears.
export function evalPositionAtTime(
  nodes: SerializedNode[],
  edges: SerializedEdge[],
  t:     number,
): PathPoint {
  const nodeMap  = new Map<string, SerializedNode>(nodes.map(n => [n.id, n]))
  const byTarget = new Map<string, SerializedEdge[]>()
  for (const e of edges) {
    if (!byTarget.has(e.target)) byTarget.set(e.target, [])
    byTarget.get(e.target)!.push(e)
  }
  const outputNode = nodes.find(n => n.nodeType === 'pen-output' && !n.params.bypassed)
  if (!outputNode) return null
  return evalNode(outputNode.id, byTarget, t, nodeMap, new Map(), new Map(), true)
}

// Evaluate all audio-output nodes at a given time — used by the audio engine.
export function evalAudioOutputsAtTime(
  nodes: SerializedNode[],
  edges: SerializedEdge[],
  t:     number,
): Array<{ id: string; pos: PathPoint; params: Record<string, unknown> }> {
  const nodeMap  = new Map<string, SerializedNode>(nodes.map(n => [n.id, n]))
  const byTarget = new Map<string, SerializedEdge[]>()
  for (const e of edges) {
    if (!byTarget.has(e.target)) byTarget.set(e.target, [])
    byTarget.get(e.target)!.push(e)
  }
  return nodes
    .filter(n => n.nodeType === 'audio-output')
    .map(n => ({
      id:     n.id,
      pos:    evalNode(n.id, byTarget, t, nodeMap, new Map(), new Map()),
      params: n.params,
    }))
}
