export type Vec2 = [number, number]
export type PathPoint = Vec2 | null  // null = pen lifted

export interface PathSegment {
  path:        PathPoint[]
  color:       string
  strokeWidth: number
  opacity:     number
}

// ─── Node parameter shapes ────────────────────────────────────────────────────

export interface RotorData {
  radius: number   // arm length (amplitude)
  speed:  number   // angular speed (rad / time-unit)
  phase:  number   // initial angle (rad)
}

export interface PhaseModData {
  radius: number
  speed:  number
  phase:  number
  depth:  number   // radians of phase shift per unit of upstream displacement
}

export interface AmpModData {
  radius: number
  speed:  number
  phase:  number
  depth:  number   // fractional radius change per unit of upstream magnitude
}

export interface PendulumData {
  amplitude: number  // starting swing width
  frequency: number  // speed of oscillation
  phase:     number  // starting position (rad)
  angle:     number  // axis of swing in 2D space (degrees)
  damping:   number  // decay rate (0 = no decay)
}

export interface TurntableData {
  rotationSpeed: number  // rotates the canvas beneath the pen
  translateX:    number  // offsets the output after rotation
  translateY:    number
}

export interface SignalData {
  waveform:  'sine' | 'triangle' | 'sawtooth' | 'square'
  amplitude: number
  frequency: number
  phase:     number   // degrees
  angle:     number   // degrees — 0 = X-axis, 90 = Y-axis
  damping:   number
}

export interface ModifierData {
  operation: 'abs' | 'mod' | 'clamp' | 'invert'
  modulo?:   number
  min?:      number
  max?:      number
}

export interface CamData {
  frequency: number  // pen-up cycles per time-unit (rad/unit)
  dutyCycle: number  // 0-1: fraction of each cycle where pen is DOWN
  phase:     number
}

export interface OutputData {
  label: string
}

// ─── Wire format sent to Web Worker ──────────────────────────────────────────

export interface SerializedNode {
  id:       string
  nodeType: string
  params:   Record<string, unknown>
}

export interface SerializedEdge {
  id:           string
  source:       string
  target:       string
  sourceHandle: string | null | undefined
  targetHandle: string | null | undefined
  data?:        Record<string, unknown>
}

export interface WorkerRequest {
  requestId: number
  nodes:     SerializedNode[]
  edges:     SerializedEdge[]
  steps:     number
  maxT:      number
}

export interface WorkerResponse {
  requestId: number
  paths:     PathSegment[]
}
