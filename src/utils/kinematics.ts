// ─── Types ────────────────────────────────────────────────────────────────────

export interface Cam {
  type:      'speed' | 'lift'
  lobes:     number
  amplitude: number
  dutyCycle: number
  phase:     number
}

/**
 * A crank has a fixed pivot bolted to the frame and a rotating pin at the
 * tip of its arm.
 *
 * gearRatio !== 0  →  DRIVEN: angle = phase + gearRatio × driveSpeed × t
 * gearRatio === 0  →  PASSIVE: angle solved each frame from rod constraints
 *                     (the rods push/pull this crank just like in a 4-bar linkage)
 */
export interface Crank {
  id:        string
  x:         number   // pivot (bolted to frame)
  y:         number
  radius:    number   // arm length
  gearRatio: number   // 0 = passive/follower
  phase:     number
  color:     string
  cam?:      Cam
}

/**
 * A rod is a rigid link of fixed length between two crank pins.
 * Neither end has an independent rotation — the geometry is solved.
 * aId / bId  →  crankId (→ that crank's pin)
 */
export interface Rod {
  id:     string
  aId:    string
  bId:    string
  length: number
}

export interface Belt {
  id:      string
  fromId:  string
  toId:    string
  ratio:   number
  crossed: boolean
}

/**
 * Pen is attached to one crank's pin.  That crank's position determines where
 * the pen draws.  Use a passive crank (gearRatio=0) driven by multiple rods to
 * get the superimposed-motion effect.
 */
export interface Pen {
  id:      'pen'
  crankId: string   // which crank's pin the pen rides
  color:   string
}

// ─── Cam helpers ──────────────────────────────────────────────────────────────

export function isPenLifted(angle: number, cam: Cam): boolean {
  if (cam.type !== 'lift') return false
  const seg = (2 * Math.PI) / cam.lobes
  const pos = ((angle - cam.phase) % seg + seg) % seg
  return pos / seg < cam.dutyCycle
}

function applySpeedCam(raw: number, cam: Cam): number {
  if (cam.type !== 'speed') return raw
  return raw + cam.amplitude * Math.sin(cam.lobes * raw)
}

// ─── Position of a driven crank's pin ────────────────────────────────────────

export function crankPinPosition(crank: Crank, angles: Map<string, number>): [number, number] {
  const raw = angles.get(crank.id) ?? crank.phase
  const a   = crank.cam ? applySpeedCam(raw, crank.cam) : raw
  return [crank.x + crank.radius * Math.cos(a), crank.y + crank.radius * Math.sin(a)]
}

// ─── Full kinematic solver ────────────────────────────────────────────────────

/**
 * Solve positions for ALL crank pins each frame.
 *
 * Driven cranks (gearRatio≠0): pin position computed directly from angle.
 * Passive cranks (gearRatio=0): pin must stay on the crank's circle (radius R
 *   around the fixed pivot) while satisfying rod length constraints from
 *   whichever driven pins are connected to it by rods.
 *
 * The solver runs PBD (Position-Based Dynamics) iterations:
 *   1. For each rod, project the passive endpoint(s) to satisfy the length.
 *   2. After rod corrections, project passive pins back onto their own circle.
 *
 * Warm-starting from `prev` keeps passive cranks on a continuous branch.
 *
 * @returns Map<crankId, [pinX, pinY]> for every crank.
 */
export function solveNodePositions(
  cranks: Crank[],
  rods:   Rod[],
  angles: Map<string, number>,
  prev:   Map<string, [number, number]>,
): Map<string, [number, number]> {
  const pos = new Map<string, [number, number]>()
  const driven = new Set<string>()

  // Step 1 – compute driven pins (fixed this frame)
  for (const c of cranks) {
    if (c.gearRatio !== 0) {
      driven.add(c.id)
      pos.set(c.id, crankPinPosition(c, angles))
    }
  }

  // Step 2 – initialise passive pins from warm start or sensible default
  for (const c of cranks) {
    if (c.gearRatio === 0) {
      const p = prev.get(c.id)
      if (p) {
        pos.set(c.id, [p[0], p[1]])
      } else {
        // Find centroid of driven pins connected via rods and aim pin there
        const linked = rods
          .filter((r) => (r.aId === c.id || r.bId === c.id))
          .map((r) => pos.get(r.aId === c.id ? r.bId : r.aId))
          .filter((p): p is [number, number] => !!p)
        if (linked.length > 0) {
          const cx2 = linked.reduce((s, p) => s + p[0], 0) / linked.length - c.x
          const cy2 = linked.reduce((s, p) => s + p[1], 0) / linked.length - c.y
          const d   = Math.hypot(cx2, cy2) || 1
          pos.set(c.id, [c.x + cx2 / d * c.radius, c.y + cy2 / d * c.radius])
        } else {
          pos.set(c.id, [c.x + c.radius, c.y])
        }
      }
    }
  }

  // Step 3 – PBD: iterate rod constraints + re-project passive pins onto their circles
  const ITERS = 48
  for (let iter = 0; iter < ITERS; iter++) {
    for (const rod of rods) {
      const pa = pos.get(rod.aId)
      const pb = pos.get(rod.bId)
      if (!pa || !pb) continue

      const dx = pb[0] - pa[0], dy = pb[1] - pa[1]
      const dist = Math.hypot(dx, dy)
      if (dist < 1e-9) continue
      const nx = dx / dist, ny = dy / dist

      const aFixed = driven.has(rod.aId)
      const bFixed = driven.has(rod.bId)

      if (aFixed && bFixed) continue  // both driven — overconstrained, skip

      if (aFixed && !bFixed) {
        // a is fixed, push b to be exactly rod.length away from a
        pos.set(rod.bId, [pa[0] + nx * rod.length, pa[1] + ny * rod.length])
      } else if (!aFixed && bFixed) {
        pos.set(rod.aId, [pb[0] - nx * rod.length, pb[1] - ny * rod.length])
      } else {
        // Both passive — share correction equally
        const half = (dist - rod.length) * 0.5
        pos.set(rod.aId, [pa[0] + nx * half, pa[1] + ny * half])
        pos.set(rod.bId, [pb[0] - nx * half, pb[1] - ny * half])
      }
    }

    // Re-project every passive crank pin back onto its circle
    for (const c of cranks) {
      if (driven.has(c.id)) continue
      const p = pos.get(c.id)
      if (!p || c.radius <= 0) continue
      const dx = p[0] - c.x, dy = p[1] - c.y
      const d  = Math.hypot(dx, dy)
      if (d < 1e-9) { pos.set(c.id, [c.x + c.radius, c.y]); continue }
      pos.set(c.id, [c.x + dx / d * c.radius, c.y + dy / d * c.radius])
    }
  }

  return pos
}

// ─── Pen helpers ──────────────────────────────────────────────────────────────

/** Returns false when the crank the pen is riding has a lift cam currently UP. */
export function isPenDown(
  pen:    Pen,
  cranks: Crank[],
  angles: Map<string, number>,
): boolean {
  const c = cranks.find((c) => c.id === pen.crankId)
  if (!c?.cam || c.cam.type !== 'lift') return true
  return !isPenLifted(angles.get(c.id) ?? c.phase, c.cam)
}

// ─── Hit testing ──────────────────────────────────────────────────────────────

export function distToSegment(
  px: number, py: number,
  ax: number, ay: number,
  bx: number, by: number,
): number {
  const dx = bx - ax, dy = by - ay
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}
