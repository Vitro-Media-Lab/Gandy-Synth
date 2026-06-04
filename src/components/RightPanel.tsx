import { useState, useCallback } from 'react'
import { Download, Sliders, RotateCcw } from 'lucide-react'
import { usePlotterStore } from '@/store/usePlotterStore'
import { generateEpicycle } from '@/utils/epicycleEngine'
import { generateSVG, downloadSVG } from '@/utils/svgExport'
import type { ComputedLayer } from '@/utils/svgExport'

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
      <span className="w-16 text-[10px] text-neutral-400 shrink-0">{label}</span>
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

// ─── Transform ────────────────────────────────────────────────────────────────

function TransformSection() {
  const { layers, activeLayerId, setTransform } = usePlotterStore()
  const layer = layers.find((l) => l.id === activeLayerId)

  if (!layer) return (
    <section className="space-y-2">
      <SectionLabel>Transform</SectionLabel>
      <p className="text-[10px] text-neutral-600 pt-1">Select a layer</p>
    </section>
  )

  const { x, y, rotation, scale } = layer.transform
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <SectionLabel>Transform</SectionLabel>
        <button
          onClick={() => setTransform(layer.id, { x: 0, y: 0, rotation: 0, scale: 1 })}
          className="flex items-center gap-1 text-[10px] text-neutral-600 hover:text-neutral-300 transition-colors"
        >
          <RotateCcw size={10} /> Reset
        </button>
      </div>
      <SliderRow label="X"        value={x}        min={-1}   max={1}   step={0.01} onChange={(v) => setTransform(layer.id, { x: v })} />
      <SliderRow label="Y"        value={y}        min={-1}   max={1}   step={0.01} onChange={(v) => setTransform(layer.id, { y: v })} />
      <SliderRow label="Rotation" value={rotation} min={-180} max={180} step={1} decimals={0} onChange={(v) => setTransform(layer.id, { rotation: v })} />
      <SliderRow label="Scale"    value={scale}    min={0.1}  max={3}   step={0.05} onChange={(v) => setTransform(layer.id, { scale: v })} />
    </section>
  )
}

// ─── Resolution ───────────────────────────────────────────────────────────────

const PRESETS = [
  { label: '5k',   v:   5_000 },
  { label: '12k',  v:  12_000 },
  { label: '25k',  v:  25_000 },
  { label: '50k',  v:  50_000 },
  { label: '100k', v: 100_000 },
]

function ResolutionSection() {
  const { resolution, setResolution } = usePlotterStore()
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-1.5 mb-1">
        <Sliders size={10} className="text-neutral-600" />
        <SectionLabel>Resolution</SectionLabel>
      </div>
      <div className="flex gap-1 flex-wrap">
        {PRESETS.map(({ label, v }) => (
          <button key={v} onClick={() => setResolution(v)}
            className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
              resolution === v
                ? 'bg-indigo-600 text-white'
                : 'text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300'
            }`}>
            {label}
          </button>
        ))}
      </div>
      <input
        type="range" min={1000} max={100000} step={1000} value={resolution}
        onChange={(e) => setResolution(+e.target.value)}
        className="w-full h-px bg-neutral-700 rounded appearance-none cursor-pointer accent-indigo-400"
      />
      <p className="text-right text-[10px] font-mono text-neutral-500">
        {resolution.toLocaleString()} pts
      </p>
    </section>
  )
}

// ─── Export ───────────────────────────────────────────────────────────────────

function ExportSection() {
  const { layers, resolution } = usePlotterStore()
  const [exporting, setExporting] = useState(false)

  const handleExport = useCallback(() => {
    setExporting(true)
    setTimeout(() => {
      try {
        const computedLayers: ComputedLayer[] = layers.map((layer) => {
          if (!layer.visible) return { layer, paths: [] }
          const pts = generateEpicycle(layer.trackSettings, layer.rotors, resolution)
          return { layer, paths: [pts] }
        })
        const svg = generateSVG(computedLayers, 210, 0.3)
        downloadSVG(svg, `epicycle-${Date.now()}.svg`)
      } finally {
        setExporting(false)
      }
    }, 0)
  }, [layers, resolution])

  return (
    <section>
      <button
        onClick={handleExport}
        disabled={exporting || layers.length === 0}
        className="w-full flex items-center justify-center gap-2 py-2 rounded
                   bg-indigo-600 text-white text-xs font-semibold
                   hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <Download size={13} />
        {exporting ? 'Generating…' : 'Export SVG'}
      </button>
      <p className="text-[9px] text-neutral-600 text-center mt-1.5">
        210mm · paths grouped by layer color
      </p>
    </section>
  )
}

// ─── RightPanel ───────────────────────────────────────────────────────────────

export function RightPanel() {
  return (
    <aside className="w-56 shrink-0 flex flex-col gap-4 bg-[#0e0e14] border-l border-neutral-800 px-3 py-3 overflow-y-auto">
      <TransformSection />
      <hr className="border-neutral-800" />
      <ResolutionSection />
      <hr className="border-neutral-800" />
      <ExportSection />
    </aside>
  )
}
