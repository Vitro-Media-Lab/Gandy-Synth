/**
 * epicycleEngine.ts — Radial Morph spiral + Epicycle (nested sine) modifiers.
 *
 * Base track: an Archimedean spiral whose polar shape interpolates from
 * `innerShape` (near centre) to `outerShape` (at maxRadius) as the spiral
 * expands.
 *
 * Epicycles: each Rotor adds a circular arm displacement at a given gear
 * ratio relative to the track's rotation angle θ.
 */

export type Point2D = [number, number]

// ─── Shape catalogue ──────────────────────────────────────────────────────────

export type ShapeType =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | '4-star'
  | '5-star'
  | '6-star'
  | '8-star'

export const SHAPE_LABELS: Record<ShapeType, string> = {
  'circle':   'Circle',
  'triangle': 'Triangle',
  'square':   'Square',
  'pentagon': 'Pentagon',
  'hexagon':  'Hexagon',
  'octagon':  'Octagon',
  '4-star':   '4-Star',
  '5-star':   '5-Star',
  '6-star':   '6-Star',
  '8-star':   '8-Star',
}

export const ALL_SHAPES = Object.keys(SHAPE_LABELS) as ShapeType[]

// ─── Rotor ────────────────────────────────────────────────────────────────────

export interface Rotor {
  id:        string
  radius:    number   // epicycle arm length in normalised units  [0.001, 0.5]
  frequency: number   // gear ratio relative to spiral rotation   [0.5, 32]
  phase:     number   // arm start angle in radians               [0, 2π]
}

// ─── Track ────────────────────────────────────────────────────────────────────

export interface EpicycleTrack {
  innerShape:  ShapeType
  outerShape:  ShapeType
  revolutions: number   // total spiral windings   [1, 200]
  maxRadius:   number   // outer extent [0, 1]     [0.1, 0.98]
}

// ─── Geometry helpers ─────────────────────────────────────────────────────────

function polygonRadius(theta: number, N: number): number {
  const section = (2 * Math.PI) / N
  const phi = ((theta % section) + section) % section
  return Math.cos(Math.PI / N) / Math.cos(phi - Math.PI / N)
}

function starRadius(theta: number, N: number, depth = 0.55): number {
  // N outer peaks, N inner notches per 2π revolution
  return 1 - depth * (1 - Math.abs(Math.cos((N * theta) / 2)))
}

function shapeRadius(theta: number, shape: ShapeType): number {
  switch (shape) {
    case 'circle':   return 1
    case 'triangle': return polygonRadius(theta, 3)
    case 'square':   return polygonRadius(theta, 4)
    case 'pentagon': return polygonRadius(theta, 5)
    case 'hexagon':  return polygonRadius(theta, 6)
    case 'octagon':  return polygonRadius(theta, 8)
    case '4-star':   return starRadius(theta, 4)
    case '5-star':   return starRadius(theta, 5)
    case '6-star':   return starRadius(theta, 6)
    case '8-star':   return starRadius(theta, 8)
  }
}

// ─── Generator ────────────────────────────────────────────────────────────────

export function generateEpicycle(
  track:  EpicycleTrack,
  rotors: Rotor[],
  steps:  number,
): Point2D[] {
  const totalAngle = track.revolutions * 2 * Math.PI
  const pts: Point2D[] = new Array(steps + 1)

  for (let i = 0; i <= steps; i++) {
    const t     = i / steps                   // normalised progress [0, 1]
    const theta = t * totalAngle

    // Archimedean base radius grows linearly
    const r = t * track.maxRadius

    // Interpolate polar shape from inner → outer as spiral expands
    const innerR = shapeRadius(theta, track.innerShape)
    const outerR = shapeRadius(theta, track.outerShape)
    const morphR = innerR + (outerR - innerR) * t

    // Base spiral position
    let x = r * morphR * Math.cos(theta)
    let y = r * morphR * Math.sin(theta)

    // Epicycle stack: each rotor adds a spinning arm
    for (const rotor of rotors) {
      x += rotor.radius * Math.cos(rotor.frequency * theta + rotor.phase)
      y += rotor.radius * Math.sin(rotor.frequency * theta + rotor.phase)
    }

    pts[i] = [x, y]
  }

  return pts
}
