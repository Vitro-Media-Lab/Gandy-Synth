import type { Node, Edge } from '@xyflow/react'

function fmt(n: number, dp = 2): string {
  if (n === 0) return '0'
  return parseFloat(n.toFixed(dp)).toString()
}

function addTerm(base: string, term: string): string {
  if (base === '0') return term
  if (term === '0') return base
  return `${base} + ${term}`
}

function phaseStr(ph: number): string {
  if (ph === 0) return ''
  return ph > 0 ? `+${fmt(ph)}` : fmt(ph)
}

// Recursively build [xExpr, yExpr] for a node, following position edges only.
function nodeExpr(
  nodeId:   string,
  nodeMap:  Map<string, Node>,
  byTarget: Map<string, Edge[]>,
): [string, string] | null {
  const node = nodeMap.get(nodeId)
  if (!node) return null

  const posEdges = (byTarget.get(nodeId) ?? []).filter(e => e.targetHandle === 'in')
  const upstreams = posEdges
    .map(e => nodeExpr(e.source, nodeMap, byTarget))
    .filter((r): r is [string, string] => r !== null)

  let bx = '0', by = '0'
  if (upstreams.length === 1) [bx, by] = upstreams[0]
  else if (upstreams.length > 1) {
    bx = upstreams.map(u => u[0]).join(' + ')
    by = upstreams.map(u => u[1]).join(' + ')
  }

  const p = node.data as Record<string, unknown>

  switch (node.type) {
    case 'rod': {
      const L  = fmt(p.length as number)
      const s  = fmt(p.speed  as number)
      const ph = p.phase as number
      const phStr = ph !== 0 ? `+${fmt(ph)}°` : ''
      return [
        addTerm(bx, `${L}cos(${s}t${phStr})`),
        addTerm(by, `${L}sin(${s}t${phStr})`),
      ]
    }

    case 'signal': {
      const A   = fmt(p.amplitude as number)
      const f   = fmt(p.frequency as number)
      const ph  = p.phase   as number   // degrees
      const th  = p.angle   as number   // degrees
      const d   = p.damping as number
      const wf  = (p.waveform as string) ?? 'sine'
      const fn  = wf === 'sine' ? 'sin' : wf === 'triangle' ? 'tri' : wf === 'sawtooth' ? 'saw' : 'sqr'
      const phStr  = ph !== 0 ? `+${fmt(ph)}°` : ''
      const damp   = d !== 0 ? `e^(−${fmt(d, 3)}t)` : ''
      const v      = `${A}${damp}${fn}(${f}t${phStr})`
      if (th === 0)   return [addTerm(bx, v), by]
      if (th === 90)  return [bx, addTerm(by, v)]
      return [addTerm(bx, `${v}cos(${fmt(th)}°)`), addTerm(by, `${v}sin(${fmt(th)}°)`)]
    }

    case 'modifier': {
      const op = p.operation as string
      if (op === 'abs')    return [`|${bx}|`, `|${by}|`]
      if (op === 'invert') return [bx === '0' ? '0' : `−(${bx})`, by === '0' ? '0' : `−(${by})`]
      if (op === 'mod') {
        const m = fmt(p.modulo as number ?? 100)
        return [`${bx} mod ${m}`, `${by} mod ${m}`]
      }
      if (op === 'clamp') {
        const lo = fmt(p.min as number ?? -100), hi = fmt(p.max as number ?? 100)
        return [`clamp(${bx},${lo},${hi})`, `clamp(${by},${lo},${hi})`]
      }
      return [bx, by]
    }

    case 'rotor': {
      const r   = fmt(p.radius as number)
      const s   = fmt(p.speed  as number)
      const arg = `${s}t${phaseStr(p.phase as number)}`
      return [
        addTerm(bx, `${r}cos(${arg})`),
        addTerm(by, `${r}sin(${arg})`),
      ]
    }

    case 'pendulum': {
      const A   = fmt(p.amplitude as number)
      const f   = fmt(p.frequency as number)
      const d   = p.damping as number
      const th  = p.angle   as number
      const damp = d !== 0 ? `e^(−${fmt(d, 3)}t)` : ''
      const v    = `${A}${damp}sin(${f}t${phaseStr(p.phase as number)})`
      if (th === 0)  return [addTerm(bx, v), by]
      if (th === 90) return [bx, addTerm(by, v)]
      return [
        addTerm(bx, `${v}cos(${fmt(th)}°)`),
        addTerm(by, `${v}sin(${fmt(th)}°)`),
      ]
    }

    case 'phase-mod': {
      const r = fmt(p.radius as number)
      const s = fmt(p.speed  as number)
      const d = fmt(p.depth  as number, 3)
      const bxMod = bx !== '0' ? `+${bx}·${d}` : ''
      const byMod = by !== '0' ? `+${by}·${d}` : ''
      const ph = phaseStr(p.phase as number)
      return [
        addTerm(bx, `${r}cos(${s}t${ph}${bxMod})`),
        addTerm(by, `${r}sin(${s}t${ph}${byMod})`),
      ]
    }

    case 'amp-mod': {
      const r   = fmt(p.radius as number)
      const s   = fmt(p.speed  as number)
      const d   = fmt(p.depth  as number, 3)
      const ph  = phaseStr(p.phase as number)
      const amp = (bx !== '0' || by !== '0') ? `(1+|b|·${d})` : ''
      return [
        addTerm(bx, `${r}${amp}cos(${s}t${ph})`),
        addTerm(by, `${r}${amp}sin(${s}t${ph})`),
      ]
    }

    case 'turntable': {
      const w  = fmt((p.rotationSpeed as number) ?? 0, 3)
      const tx = (p.translateX as number) ?? 0
      const ty = (p.translateY as number) ?? 0
      const bxFull = tx !== 0 ? addTerm(bx, `${fmt(tx)}t`) : bx
      const byFull = ty !== 0 ? addTerm(by, `${fmt(ty)}t`) : by
      if (w === '0') return [bxFull, byFull]
      return [
        `(${bxFull})cos(${w}t) − (${byFull})sin(${w}t)`,
        `(${bxFull})sin(${w}t) + (${byFull})cos(${w}t)`,
      ]
    }

    case 'cam': {
      const f  = fmt(p.frequency as number)
      const dc = fmt(p.dutyCycle as number)
      const ph = phaseStr(p.phase as number)
      const gate = `[(${f}t${ph}) mod 2π < ${dc}·2π]`
      return [`${bx}·${gate}`, `${by}·${gate}`]
    }

    case 'pen-output':
      return [bx, by]

    default:
      return null
  }
}

export function generateFormula(nodes: Node[], edges: Edge[]): string {
  const nodeMap  = new Map(nodes.map(n => [n.id, n]))
  const byTarget = new Map<string, Edge[]>()
  for (const e of edges) {
    if (e.targetHandle?.startsWith('p:')) continue  // skip param edges
    if (!byTarget.has(e.target)) byTarget.set(e.target, [])
    byTarget.get(e.target)!.push(e)
  }

  const output = nodes.find(n => n.type === 'pen-output')
  if (!output) return ''

  const result = nodeExpr(output.id, nodeMap, byTarget)
  if (!result) return ''
  const [x, y] = result
  return `x(t) = ${x}    y(t) = ${y}`
}
