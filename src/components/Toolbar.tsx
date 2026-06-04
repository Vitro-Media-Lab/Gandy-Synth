import { Download, Upload, Save, ChevronDown } from 'lucide-react'
import { useRef, useState, useEffect } from 'react'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { PathSegment } from '@/engine/types'
import { PRESETS } from '@/presets'

// Shared: compute a common bounding box + scale across all segments
function computeFit(segments: PathSegment[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const s of segments) {
    for (const p of s.path) {
      if (!p) continue
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]
    }
  }
  const SIZE = 210, M = 8, area = SIZE - 2 * M
  const scale = Math.min(area / Math.max(1, maxX - minX), area / Math.max(1, maxY - minY))
  const ox = M + (area - (maxX - minX) * scale) / 2 - minX * scale
  const oy = M + (area - (maxY - minY) * scale) / 2 - minY * scale
  return { scale, ox, oy, SIZE }
}

function buildPath(seg: PathSegment, scale: number, ox: number, oy: number) {
  let d = ''; let newSeg = true
  for (const pt of seg.path) {
    if (pt === null) { newSeg = true; continue }
    const x = (pt[0] * scale + ox).toFixed(3), y = (pt[1] * scale + oy).toFixed(3)
    d += newSeg ? `M ${x} ${y}` : ` L ${x} ${y}`; newSeg = false
  }
  return `  <path d="${d}" fill="none" stroke="${seg.color}" stroke-width="${(seg.strokeWidth * 0.3).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`
}

function download(svg: string, filename: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click()
  document.body.removeChild(a); URL.revokeObjectURL(url)
}

function exportSVG(segments: PathSegment[]) {
  if (segments.length === 0) return
  const { scale, ox, oy, SIZE } = computeFit(segments)
  const paths = segments.map(s => buildPath(s, scale, ox, oy)).join('\n')
  download(
    `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}mm" height="${SIZE}mm" viewBox="0 0 ${SIZE} ${SIZE}">\n${paths}\n</svg>`,
    `gandy-${Date.now()}.svg`,
  )
}

function exportSVGSplit(segments: PathSegment[]) {
  if (segments.length === 0) return
  const { scale, ox, oy, SIZE } = computeFit(segments)
  const ts = Date.now()
  segments.forEach((seg, i) => {
    const path = buildPath(seg, scale, ox, oy)
    download(
      `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}mm" height="${SIZE}mm" viewBox="0 0 ${SIZE} ${SIZE}">\n${path}\n</svg>`,
      `gandy-${ts}-pen${i + 1}.svg`,
    )
  })
}

export function Toolbar() {
  const { maxT, setMaxT, steps, setSteps, fullPaths, previewPaths, isComputing,
          exportPreset, importPreset } = useMachineStore()
  const segs = fullPaths.length > 0 ? fullPaths : previewPaths
  const fileRef = useRef<HTMLInputElement>(null)
  const [presetsOpen, setPresetsOpen] = useState(false)

  useEffect(() => {
    if (!presetsOpen) return
    const close = () => setPresetsOpen(false)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [presetsOpen])

  function savePreset() {
    const json = exportPreset()
    const blob = new Blob([json], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = `gandy-preset-${Date.now()}.json`
    document.body.appendChild(a); a.click()
    document.body.removeChild(a); URL.revokeObjectURL(url)
  }

  function loadPreset(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      importPreset(ev.target?.result as string)
      triggerPreview()
    }
    reader.readAsText(file)
    e.target.value = ''  // reset so same file can be re-loaded
  }

  return (
    <div className="flex items-center gap-4 px-4 py-2
                    bg-[#0d0d18] border-b border-neutral-800
                    text-neutral-300 text-[11px]">

      <span className="text-neutral-500 uppercase tracking-widest text-[9px] font-semibold">
        Gandy Synth
      </span>

      <div className="flex items-center gap-2">
        <span className="text-neutral-500">Duration</span>
        <input
          type="range" min={Math.PI} max={200 * Math.PI} step={Math.PI}
          value={maxT}
          onChange={(e) => setMaxT(parseFloat(e.target.value))}
          className="w-28 h-px accent-indigo-400 cursor-pointer"
        />
        <span className="font-mono text-[10px] text-neutral-400 w-16">
          {(maxT / Math.PI).toFixed(0)}π
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-neutral-500">Resolution</span>
        <input
          type="range" min={1000} max={100_000} step={1000}
          value={steps}
          onChange={(e) => setSteps(parseInt(e.target.value))}
          className="w-28 h-px accent-indigo-400 cursor-pointer"
        />
        <span className="font-mono text-[10px] text-neutral-400 w-16">
          {(steps / 1000).toFixed(0)}k pts
        </span>
      </div>

      <div className="ml-auto flex items-center gap-2">

        {/* Presets dropdown */}
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setPresetsOpen(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg
                       bg-neutral-800 hover:bg-neutral-700
                       text-neutral-300 text-[11px] transition-colors"
          >
            Presets <ChevronDown size={10} className={`transition-transform ${presetsOpen ? 'rotate-180' : ''}`} />
          </button>
          {presetsOpen && (
            <div className="absolute top-full left-0 mt-1 z-50 bg-[#13131f] border border-neutral-700 rounded-lg shadow-2xl py-1 min-w-[160px]">
              {PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => {
                    importPreset(JSON.stringify(preset.data))
                    triggerPreview()
                    setPresetsOpen(false)
                  }}
                  className="w-full text-left px-3 py-1.5 text-[11px] text-neutral-300 hover:bg-neutral-800 transition-colors"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          )}
        </div>
        {isComputing && (
          <span className="text-[9px] text-indigo-400 animate-pulse">computing…</span>
        )}

        <input ref={fileRef} type="file" accept=".json" onChange={loadPreset} className="hidden" />

        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg
                     bg-neutral-800 hover:bg-neutral-700
                     text-neutral-300 text-[11px] transition-colors"
        >
          <Upload size={12} /> Load Preset
        </button>

        <button
          onClick={savePreset}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg
                     bg-neutral-800 hover:bg-neutral-700
                     text-neutral-300 text-[11px] transition-colors"
        >
          <Save size={12} /> Save Preset
        </button>

        {segs.length > 1 && (
          <button
            onClick={() => exportSVGSplit(segs)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg
                       bg-indigo-900 hover:bg-indigo-800
                       text-indigo-300 text-[11px] transition-colors"
            title="Download one SVG file per pen"
          >
            <Download size={12} /> Split SVG
          </button>
        )}
        <button
          onClick={() => exportSVG(segs)}
          disabled={segs.length === 0}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg
                     bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30
                     text-white text-[11px] transition-colors"
        >
          <Download size={12} /> Export SVG
        </button>
      </div>
    </div>
  )
}
