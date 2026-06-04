/**
 * trackEngine.ts — Base track generators.
 *
 * A "track" is an ordered set of polylines in normalised [-1, 1] space.
 * The Rotor engine then displaces every point perpendicular to the local tangent.
 *
 * Coordinate convention: Y-up, origin at centre.
 */

export type Point2D = [number, number]

// ─── Track settings types (also exported for the store) ───────────────────────

export interface SpiralTrack {
  type:        'spiral'
  turns:       number   // full rotations  [1, 30]
  spacing:     number   // inter-arm gap   [0.01, 0.20]
  startRadius: number   // inner radius    [0, 0.40]
}

export interface RailsTrack {
  type:      'rails'
  width:     number   // total x-span of both guides  [0.2, 1.8]
  height:    number   // y-separation between guides  [0.1, 1.8]
  curveA:    number   // bezier bulge of guide A       [-1.2, 1.2]
  curveB:    number   // bezier bulge of guide B       [-1.2, 1.2]
  lineCount: number   // sweeping lines               [2, 600]
}

export type TrackSettings = SpiralTrack | RailsTrack

// ─── Spiral ───────────────────────────────────────────────────────────────────

/**
 * Archimedean spiral: r(θ) = startRadius + (spacing / 2π) · θ
 *
 * `steps` controls density along the curve.
 * Returns a single polyline (one dense Point2D[]).
 */
export function generateSpiral(s: SpiralTrack, steps: number): Point2D[] {
  const totalAngle = s.turns * 2 * Math.PI
  const k          = s.spacing / (2 * Math.PI)
  const pts: Point2D[] = new Array(steps + 1)

  for (let i = 0; i <= steps; i++) {
    const θ  = (i / steps) * totalAngle
    const r  = s.startRadius + k * θ
    pts[i]   = [r * Math.cos(θ), r * Math.sin(θ)]
  }

  return pts
}

// ─── Rails (bezier envelope loft) ────────────────────────────────────────────

// Vec2 utility
interface V2 { x: number; y: number }

function evalCubic(p0: V2, p1: V2, p2: V2, p3: V2, t: number): V2 {
  const mt = 1 - t
  return {
    x: mt*mt*mt*p0.x + 3*mt*mt*t*p1.x + 3*mt*t*t*p2.x + t*t*t*p3.x,
    y: mt*mt*mt*p0.y + 3*mt*mt*t*p1.y + 3*mt*t*t*p2.y + t*t*t*p3.y,
  }
}

function guideCP(x0: number, y0: number, x1: number, y1: number, curve: number): [V2, V2, V2, V2] {
  const dx = x1 - x0, dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len, ny = dx / len
  const off = curve * len
  return [
    { x: x0,              y: y0              },
    { x: x0 + dx/3 + nx*off, y: y0 + dy/3 + ny*off },
    { x: x0 + 2*dx/3 + nx*off, y: y0 + 2*dy/3 + ny*off },
    { x: x1,              y: y1              },
  ]
}

/**
 * Rails: sweep `lineCount` straight lines between two parametric bezier guides.
 * Returns one polyline per connecting line (Point2D[][]).
 *
 * `lineResolution` = sample points per line (≥ 2 for base; more for rotor smoothness).
 */
export function generateRails(s: RailsTrack, lineResolution: number): Point2D[][] {
  const hw = s.width  / 2
  const hh = s.height / 2

  // Guide A at bottom, Guide B at top
  const [a0, a1, a2, a3] = guideCP(-hw, -hh,  hw, -hh, s.curveA)
  const [b0, b1, b2, b3] = guideCP(-hw,  hh,  hw,  hh, s.curveB)

  const safeLC  = Math.max(2, s.lineCount)
  const safeLR  = Math.max(2, lineResolution)
  const lines: Point2D[][] = []

  for (let i = 0; i < safeLC; i++) {
    const t  = safeLC > 1 ? i / (safeLC - 1) : 0
    const pA = evalCubic(a0, a1, a2, a3, t)
    const pB = evalCubic(b0, b1, b2, b3, t)
    const dx = pB.x - pA.x, dy = pB.y - pA.y

    const line: Point2D[] = new Array(safeLR)
    for (let j = 0; j < safeLR; j++) {
      const s = safeLR > 1 ? j / (safeLR - 1) : 0
      line[j] = [pA.x + s * dx, pA.y + s * dy]
    }
    lines.push(line)
  }

  return lines
}

// ─── Dispatcher ───────────────────────────────────────────────────────────────

export function generateTrack(
  track:          TrackSettings,
  resolution:     number,
): Point2D[][] {
  if (track.type === 'spiral') {
    return [generateSpiral(track, resolution)]
  } else {
    const lineRes = Math.max(8, Math.round(resolution / Math.max(1, track.lineCount)))
    return generateRails(track, lineRes)
  }
}
