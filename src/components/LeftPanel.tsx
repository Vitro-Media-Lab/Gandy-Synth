import { Plus, Trash2, Copy, Eye, EyeOff } from 'lucide-react'
import { usePlotterStore } from '@/store/usePlotterStore'
import { Knob } from '@/components/Knob'
import { ALL_SHAPES, SHAPE_LABELS } from '@/utils/epicycleEngine'
import type { EpicycleTrack, Rotor } from '@/utils/epicycleEngine'

// ─── Primitives ───────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] uppercase tracking-widest text-neutral-500">
      {children}
    </span>
  )
}

interface SliderRowProps {
  label:    string
  value:    number
  min:      number
  max:      number
  step:     number
  decimals?: number
  onChange: (v: number) => void
}

function SliderRow({ label, value, min, max, step, decimals = 2, onChange }: SliderRowProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[72px] text-[10px] text-neutral-400 shrink-0">{label}</span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 min-w-0 h-px bg-neutral-700 rounded appearance-none cursor-pointer accent-indigo-400"
      />
      <input
        type="number" min={min} max={max} step={step} value={value.toFixed(decimals)}
        onChange={(e) => {
          const v = parseFloat(e.target.value)
          if (!isNaN(v)) onChange(Math.min(max, Math.max(min, v)))
        }}
        className="w-14 min-w-0 shrink-0 text-right text-[10px] font-mono bg-transparent border border-neutral-700 rounded px-1 py-0.5 text-neutral-300 focus:outline-none focus:border-indigo-500"
      />
    </div>
  )
}

// ─── Shape dropdown ───────────────────────────────────────────────────────────

function ShapeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="flex-1 min-w-0 bg-neutral-900 border border-neutral-700 rounded px-2 py-1
                 text-[11px] text-neutral-200 focus:outline-none focus:border-indigo-500"
    >
      {ALL_SHAPES.map((s) => (
        <option key={s} value={s}>{SHAPE_LABELS[s]}</option>
      ))}
    </select>
  )
}

// ─── Track editor ─────────────────────────────────────────────────────────────

function TrackEditor({ layerId, track }: { layerId: string; track: EpicycleTrack }) {
  const setTrackSettings = usePlotterStore((s) => s.setTrackSettings)
  function patch(p: Partial<EpicycleTrack>) { setTrackSettings(layerId, p) }

  return (
    <div className="space-y-3">
      {/* Inner / Outer shape selectors */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="w-[72px] text-[10px] text-neutral-400 shrink-0">Inner</span>
          <ShapeSelect value={track.innerShape} onChange={(v) => patch({ innerShape: v as EpicycleTrack['innerShape'] })} />
        </div>
        <div className="flex items-center gap-2">
          <span className="w-[72px] text-[10px] text-neutral-400 shrink-0">Outer</span>
          <ShapeSelect value={track.outerShape} onChange={(v) => patch({ outerShape: v as EpicycleTrack['outerShape'] })} />
        </div>
      </div>

      <SliderRow
        label="Revolutions" value={track.revolutions} min={1} max={200} step={1} decimals={0}
        onChange={(v) => patch({ revolutions: Math.round(v) })}
      />
      <SliderRow
        label="Max Radius" value={track.maxRadius} min={0.1} max={0.98} step={0.01} decimals={2}
        onChange={(v) => patch({ maxRadius: v })}
      />
    </div>
  )
}

// ─── Rotor card ───────────────────────────────────────────────────────────────

function RotorCard({ layerId, rotor, index }: { layerId: string; rotor: Rotor; index: number }) {
  const updateRotor = usePlotterStore((s) => s.updateRotor)
  const removeRotor = usePlotterStore((s) => s.removeRotor)

  // Phase: stored in radians, displayed as 0–360°
  const phaseDeg = Math.round(rotor.phase * (180 / Math.PI))

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded p-3 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest text-neutral-500">
          Rotor {index + 1}
        </span>
        <button
          onClick={() => removeRotor(layerId, rotor.id)}
          className="text-neutral-600 hover:text-red-400 transition-colors"
        >
          <Trash2 size={11} />
        </button>
      </div>

      {/* Size slider */}
      <SliderRow
        label="Size" value={rotor.radius}
        min={0} max={0.5} step={0.005} decimals={3}
        onChange={(v) => updateRotor(layerId, rotor.id, { radius: v })}
      />

      {/* Frequency + Phase knobs */}
      <div className="flex justify-around pt-1">
        <Knob
          label="Freq"
          value={rotor.frequency}
          min={0.5} max={32} step={0.5} decimals={1}
          defaultValue={4}
          onChange={(v) => updateRotor(layerId, rotor.id, { frequency: v })}
        />
        <Knob
          label="Phase"
          value={phaseDeg}
          min={0} max={360} step={1} decimals={0}
          defaultValue={0}
          onChange={(v) => updateRotor(layerId, rotor.id, { phase: v * (Math.PI / 180) })}
        />
      </div>
    </div>
  )
}

// ─── Layer row ────────────────────────────────────────────────────────────────

function LayerRow({ layer }: { layer: ReturnType<typeof usePlotterStore.getState>['layers'][0] }) {
  const { activeLayerId, setActiveLayer, toggleVisible, duplicateLayer, removeLayer, setLayerColor } =
    usePlotterStore()
  const isActive = activeLayerId === layer.id

  return (
    <div
      onClick={() => setActiveLayer(layer.id)}
      className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer transition-colors ${
        isActive ? 'bg-neutral-800' : 'hover:bg-neutral-900'
      }`}
    >
      <label
        className="relative w-4 h-4 rounded-sm overflow-hidden cursor-pointer shrink-0"
        style={{ background: layer.color }}
      >
        <input
          type="color" value={layer.color}
          onChange={(e) => setLayerColor(layer.id, e.target.value)}
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          onClick={(e) => e.stopPropagation()}
        />
      </label>

      <span className="flex-1 text-[11px] text-neutral-300 truncate">{layer.name}</span>

      <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
        <button onClick={() => toggleVisible(layer.id)} className="text-neutral-600 hover:text-neutral-300">
          {layer.visible ? <Eye size={11} /> : <EyeOff size={11} />}
        </button>
        <button onClick={() => duplicateLayer(layer.id)} className="text-neutral-600 hover:text-neutral-300">
          <Copy size={11} />
        </button>
        <button onClick={() => removeLayer(layer.id)} className="text-neutral-600 hover:text-red-400">
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  )
}

// ─── LeftPanel ────────────────────────────────────────────────────────────────

export function LeftPanel() {
  const { layers, activeLayerId, addLayer, addRotor } = usePlotterStore()
  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? null

  return (
    <aside className="w-80 shrink-0 flex flex-col bg-[#0e0e14] border-r border-neutral-800 overflow-hidden">

      {/* Layer manager */}
      <div className="px-3 pt-3 pb-2 border-b border-neutral-800 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <SectionLabel>Layers</SectionLabel>
          <button
            onClick={addLayer}
            className="flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            <Plus size={11} /> Add
          </button>
        </div>
        <div className="space-y-0.5">
          {layers.map((l) => <LayerRow key={l.id} layer={l} />)}
          {layers.length === 0 && (
            <p className="text-[10px] text-neutral-600 py-2 text-center">No layers</p>
          )}
        </div>
      </div>

      {/* Active layer controls */}
      {activeLayer ? (
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 space-y-5">

          <section className="space-y-2">
            <SectionLabel>Radial Morph Track</SectionLabel>
            <div className="mt-2">
              <TrackEditor layerId={activeLayer.id} track={activeLayer.trackSettings} />
            </div>
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <SectionLabel>Epicycle Stack</SectionLabel>
              <button
                onClick={() => addRotor(activeLayer.id)}
                className="flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                <Plus size={11} /> Add Rotor
              </button>
            </div>
            <div className="space-y-2">
              {activeLayer.rotors.map((r, i) => (
                <RotorCard key={r.id} layerId={activeLayer.id} rotor={r} index={i} />
              ))}
              {activeLayer.rotors.length === 0 && (
                <p className="text-[10px] text-neutral-600 py-1">
                  No rotors — spiral drawn unmodified.
                </p>
              )}
            </div>
          </section>

        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-[11px] text-neutral-600">Select a layer to edit</p>
        </div>
      )}
    </aside>
  )
}
