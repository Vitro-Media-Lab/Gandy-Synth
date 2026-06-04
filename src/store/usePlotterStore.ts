import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { EpicycleTrack, Rotor } from '@/utils/epicycleEngine'

export type { EpicycleTrack, Rotor }

// ─── Layer ────────────────────────────────────────────────────────────────────

export interface LayerTransform {
  x:        number   // offset in normalised units  [-1, 1]
  y:        number
  rotation: number   // degrees                     [-180, 180]
  scale:    number   // uniform                     [0.1, 3]
}

export interface Layer {
  id:            string
  name:          string
  color:         string
  visible:       boolean
  trackSettings: EpicycleTrack
  rotors:        Rotor[]
  transform:     LayerTransform
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface PlotterState {
  layers:        Layer[]
  activeLayerId: string | null
  resolution:    number

  // Layer CRUD
  addLayer:       () => void
  duplicateLayer: (id: string) => void
  removeLayer:    (id: string) => void
  setActiveLayer: (id: string) => void
  setLayerColor:  (id: string, color: string) => void
  setLayerName:   (id: string, name: string) => void
  toggleVisible:  (id: string) => void

  // Track
  setTrackSettings: (id: string, patch: Partial<EpicycleTrack>) => void

  // Rotors
  addRotor:    (layerId: string) => void
  removeRotor: (layerId: string, rotorId: string) => void
  updateRotor: (layerId: string, rotorId: string, patch: Partial<Omit<Rotor, 'id'>>) => void

  // Transform
  setTransform: (id: string, patch: Partial<LayerTransform>) => void

  setResolution: (v: number) => void
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uid() { return Math.random().toString(36).slice(2, 9) }
function defaultTransform(): LayerTransform { return { x: 0, y: 0, rotation: 0, scale: 1 } }

// ─── Defaults ─────────────────────────────────────────────────────────────────

const DEFAULT_LAYERS: Layer[] = [
  {
    id: 'layer-1', name: 'Layer 1', color: '#f5c842', visible: true,
    trackSettings: { innerShape: 'circle', outerShape: 'hexagon', revolutions: 18, maxRadius: 0.88 },
    rotors: [{ id: 'r1', radius: 0.04, frequency: 6, phase: 0 }],
    transform: defaultTransform(),
  },
  {
    id: 'layer-2', name: 'Layer 2', color: '#3ccfcf', visible: true,
    trackSettings: { innerShape: 'circle', outerShape: '5-star', revolutions: 14, maxRadius: 0.76 },
    rotors: [
      { id: 'r2', radius: 0.035, frequency: 5, phase: Math.PI / 5 },
      { id: 'r3', radius: 0.018, frequency: 10, phase: 0 },
    ],
    transform: { ...defaultTransform(), rotation: 15 },
  },
]

// ─── Store ────────────────────────────────────────────────────────────────────

export const usePlotterStore = create<PlotterState>()(
  subscribeWithSelector((set) => ({
    layers:        DEFAULT_LAYERS,
    activeLayerId: DEFAULT_LAYERS[0].id,
    resolution:    25_000,

    addLayer: () => set((s) => {
      const id = uid()
      const layer: Layer = {
        id, name: `Layer ${s.layers.length + 1}`,
        color:   '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'),
        visible: true,
        trackSettings: { innerShape: 'circle', outerShape: 'pentagon', revolutions: 10, maxRadius: 0.85 },
        rotors:    [],
        transform: defaultTransform(),
      }
      return { layers: [...s.layers, layer], activeLayerId: id }
    }),

    duplicateLayer: (id) => set((s) => {
      const src = s.layers.find((l) => l.id === id)
      if (!src) return s
      const newId = uid()
      const copy: Layer = { ...JSON.parse(JSON.stringify(src)), id: newId, name: src.name + ' copy' }
      const idx  = s.layers.findIndex((l) => l.id === id)
      const next = [...s.layers]
      next.splice(idx + 1, 0, copy)
      return { layers: next, activeLayerId: newId }
    }),

    removeLayer: (id) => set((s) => {
      const next = s.layers.filter((l) => l.id !== id)
      return { layers: next, activeLayerId: s.activeLayerId === id ? (next[0]?.id ?? null) : s.activeLayerId }
    }),

    setActiveLayer: (id) => set({ activeLayerId: id }),

    setLayerColor: (id, color) => set((s) => ({
      layers: s.layers.map((l) => l.id === id ? { ...l, color } : l),
    })),

    setLayerName: (id, name) => set((s) => ({
      layers: s.layers.map((l) => l.id === id ? { ...l, name } : l),
    })),

    toggleVisible: (id) => set((s) => ({
      layers: s.layers.map((l) => l.id === id ? { ...l, visible: !l.visible } : l),
    })),

    setTrackSettings: (id, patch) => set((s) => ({
      layers: s.layers.map((l) =>
        l.id === id ? { ...l, trackSettings: { ...l.trackSettings, ...patch } } : l
      ),
    })),

    addRotor: (layerId) => set((s) => ({
      layers: s.layers.map((l) => {
        if (l.id !== layerId) return l
        const rotor: Rotor = { id: uid(), radius: 0.03, frequency: 4, phase: 0 }
        return { ...l, rotors: [...l.rotors, rotor] }
      }),
    })),

    removeRotor: (layerId, rotorId) => set((s) => ({
      layers: s.layers.map((l) =>
        l.id !== layerId ? l : { ...l, rotors: l.rotors.filter((r) => r.id !== rotorId) }
      ),
    })),

    updateRotor: (layerId, rotorId, patch) => set((s) => ({
      layers: s.layers.map((l) => {
        if (l.id !== layerId) return l
        return { ...l, rotors: l.rotors.map((r) => r.id === rotorId ? { ...r, ...patch } : r) }
      }),
    })),

    setTransform: (id, patch) => set((s) => ({
      layers: s.layers.map((l) =>
        l.id === id ? { ...l, transform: { ...l.transform, ...patch } } : l
      ),
    })),

    setResolution: (resolution) => set({ resolution }),
  }))
)
