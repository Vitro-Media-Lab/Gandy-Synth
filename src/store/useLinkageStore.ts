import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { Crank, Rod, Belt, Pen, Cam } from '@/utils/kinematics'

export type { Crank, Rod, Belt, Pen, Cam }

// ─── Store ────────────────────────────────────────────────────────────────────

interface MachineState {
  driveSpeed:    number

  cranks:        Crank[]
  rods:          Rod[]
  belts:         Belt[]
  pen:           Pen | null
  selectedId:    string | null
  isRunning:     boolean
  structVersion: number
  clearVersion:  number

  setDriveSpeed:  (s: number) => void
  addCrank:       () => void
  addPassiveCrank:() => void
  addRod:         (aId?: string, bId?: string) => void
  addBelt:        (fromId: string, toId: string) => void
  addPen:         (crankId?: string) => void
  updateCrank:    (id: string, patch: Partial<Crank>) => void
  updateRod:      (id: string, patch: Partial<Rod>)   => void
  updateBelt:     (id: string, patch: Partial<Belt>)  => void
  updatePen:      (patch: Partial<Pen>)               => void
  removeSelected: () => void
  selectNode:     (id: string | null) => void
  toggleRunning:  () => void
  clearTrail:     () => void
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

let _n = 0
function uid(prefix: string) { return `${prefix}-${++_n}` }

function cx() { return window.innerWidth  / 2 }
function cy() { return window.innerHeight / 2 }

function clearPos(cranks: Crank[], r: number): { x: number; y: number } {
  const pad = 40
  const W = window.innerWidth, H = window.innerHeight
  for (let i = 0; i < 300; i++) {
    const x = r + pad + Math.random() * (W - 2 * (r + pad))
    const y = r + pad + Math.random() * (H - 2 * (r + pad))
    if (cranks.every((c) => Math.hypot(x - c.x, y - c.y) > c.radius + r + pad))
      return { x, y }
  }
  return { x: pad + r, y: pad + r }
}

// ─── Default machine ──────────────────────────────────────────────────────────
// 4-bar linkage: 1 driven crank → rod → 1 passive follower crank.
// Pen rides the follower pin.  Add more cranks + rods to get Gandy-style art.

function mkDefaultCranks(): Crank[] {
  const c = cx(), y = cy()
  return [
    // Motor crank — driven by the single drive motor
    { id: 'crank-1', x: c - 140, y, radius: 80, gearRatio: 1.0, phase: 0, color: '#6366f1' },
    // Follower crank — passive, pushed/pulled by rod-1
    { id: 'crank-2', x: c + 140, y, radius: 60, gearRatio: 0,   phase: 0, color: '#4a8fa0' },
  ]
}

function mkDefaultRods(): Rod[] {
  return [
    { id: 'rod-1', aId: 'crank-1', bId: 'crank-2', length: 220 },
  ]
}

const DEFAULT_PEN: Pen = { id: 'pen', crankId: 'crank-2', color: '#f5c842' }

// ─── Store impl ───────────────────────────────────────────────────────────────

export const useLinkageStore = create<MachineState>()(
  subscribeWithSelector((set) => ({
    driveSpeed:    1.0,
    cranks:        mkDefaultCranks(),
    rods:          mkDefaultRods(),
    belts:         [],
    pen:           DEFAULT_PEN,
    selectedId:    null,
    isRunning:     false,
    structVersion: 0,
    clearVersion:  0,

    setDriveSpeed: (s) => set((st) => ({ driveSpeed: s, structVersion: st.structVersion + 1 })),

    // Add a new DRIVEN crank (belt-linked to motor at a chosen gear ratio)
    addCrank: () => set((s) => {
      const id = uid('crank')
      const r  = 70
      const pos = s.cranks.length === 0 ? { x: cx(), y: cy() } : clearPos(s.cranks, r)
      const crank: Crank = { id, ...pos, radius: r, gearRatio: 2.0, phase: 0, color: '#854d0e' }
      return { cranks: [...s.cranks, crank], selectedId: id, structVersion: s.structVersion + 1 }
    }),

    // Add a PASSIVE crank (follower — angle solved from rod constraints)
    addPassiveCrank: () => set((s) => {
      const id = uid('crank')
      const r  = 60
      const pos = clearPos(s.cranks, r)
      const crank: Crank = { id, ...pos, radius: r, gearRatio: 0, phase: 0, color: '#4a8fa0' }
      return { cranks: [...s.cranks, crank], selectedId: id, structVersion: s.structVersion + 1 }
    }),

    // Add a rod between two crank pins
    addRod: (aId, bId) => set((s) => {
      const id = uid('rod')
      const a = aId ?? s.cranks[0]?.id ?? ''
      const b = bId ?? s.cranks[1]?.id ?? s.cranks[0]?.id ?? ''
      const rod: Rod = { id, aId: a, bId: b, length: 200 }
      return { rods: [...s.rods, rod], selectedId: id, structVersion: s.structVersion + 1 }
    }),

    addBelt: (fromId, toId) => set((s) => {
      const id   = uid('belt')
      const from = s.cranks.find((c) => c.id === fromId)
      const to   = s.cranks.find((c) => c.id === toId)
      if (!from || !to) return s
      const ratio = from.gearRatio / (to.gearRatio || 1)
      const belt: Belt = { id, fromId, toId, ratio, crossed: false }
      return { belts: [...s.belts, belt], structVersion: s.structVersion + 1 }
    }),

    addPen: (crankId) => set((s) => {
      const target = crankId ?? s.cranks[s.cranks.length - 1]?.id ?? s.cranks[0]?.id ?? ''
      const pen: Pen = { id: 'pen', crankId: target, color: '#f5c842' }
      return { pen, selectedId: 'pen', structVersion: s.structVersion + 1 }
    }),

    updateCrank: (id, patch) => set((s) => ({
      cranks: s.cranks.map((c) => c.id === id ? { ...c, ...patch } : c),
      structVersion: s.structVersion + 1,
    })),

    updateRod: (id, patch) => set((s) => ({
      rods: s.rods.map((r) => r.id === id ? { ...r, ...patch } : r),
      structVersion: s.structVersion + 1,
    })),

    updateBelt: (id, patch) => set((s) => ({
      belts: s.belts.map((b) => b.id === id ? { ...b, ...patch } : b),
      structVersion: s.structVersion + 1,
    })),

    updatePen: (patch) => set((s) => ({
      pen: s.pen ? { ...s.pen, ...patch } : null,
      structVersion: s.structVersion + 1,
    })),

    removeSelected: () => set((s) => {
      const id = s.selectedId
      if (!id) return s

      if (id === 'pen') {
        return { pen: null, selectedId: null, structVersion: s.structVersion + 1 }
      }

      const isCrank = s.cranks.some((c) => c.id === id)
      if (isCrank) {
        const pen = s.pen?.crankId === id ? null : s.pen
        return {
          cranks: s.cranks.filter((c) => c.id !== id),
          rods:   s.rods.filter((r) => r.aId !== id && r.bId !== id),
          belts:  s.belts.filter((b) => b.fromId !== id && b.toId !== id),
          pen,
          selectedId: null,
          structVersion: s.structVersion + 1,
        }
      }

      const isRod = s.rods.some((r) => r.id === id)
      if (isRod) {
        return { rods: s.rods.filter((r) => r.id !== id), selectedId: null, structVersion: s.structVersion + 1 }
      }

      return { ...s, selectedId: null }
    }),

    selectNode:    (id) => set({ selectedId: id }),
    toggleRunning: ()   => set((s) => ({ isRunning: !s.isRunning })),
    clearTrail:    ()   => set((s) => ({ clearVersion: s.clearVersion + 1 })),
  }))
)

