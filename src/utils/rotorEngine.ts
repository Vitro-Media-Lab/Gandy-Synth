/**
 * rotorEngine.ts — Applies a stack of sinusoidal rotors to polylines.
 *
 * Each point is displaced along the normal to the local tangent.
 * Displacement = Σ rotor.amplitude * sin(t * 2π * rotor.frequency + rotor.phase)
 * where t ∈ [0, 1] is the normalised position along each polyline.
 */

import type { Point2D } from './trackEngine'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Rotor {
  id:        string
  amplitude: number   // displacement magnitude in normalised units  [-0.5, 0.5]
  frequency: number   // cycles along the polyline                   [0.5, 64]
  phase:     number   // phase offset in radians                     [0, 2π]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function tangent(pts: Point2D[], i: number): [number, number] {
  const n = pts.length
  if (n < 2) return [1, 0]

  let dx: number, dy: number

  if (i === 0) {
    dx = pts[1][0] - pts[0][0]
    dy = pts[1][1] - pts[0][1]
  } else if (i === n - 1) {
    dx = pts[n-1][0] - pts[n-2][0]
    dy = pts[n-1][1] - pts[n-2][1]
  } else {
    // Central difference
    dx = pts[i+1][0] - pts[i-1][0]
    dy = pts[i+1][1] - pts[i-1][1]
  }

  const len = Math.hypot(dx, dy) || 1
  return [dx / len, dy / len]
}

// ─── Core ─────────────────────────────────────────────────────────────────────

export function applyRotors(polylines: Point2D[][], rotors: Rotor[]): Point2D[][] {
  if (rotors.length === 0) return polylines

  return polylines.map((poly) => {
    const n = poly.length
    return poly.map((pt, i) => {
      const t = n > 1 ? i / (n - 1) : 0

      // Normal = 90° CCW from tangent
      const [tx, ty] = tangent(poly, i)
      const nx = -ty
      const ny =  tx

      // Sum all rotors
      let disp = 0
      for (const r of rotors) {
        disp += r.amplitude * Math.sin(t * 2 * Math.PI * r.frequency + r.phase)
      }

      return [pt[0] + nx * disp, pt[1] + ny * disp] as Point2D
    })
  })
}
