import { useState, useEffect, useCallback } from 'react'
import type { RefObject } from 'react'
import type { LinkageCanvasHandle } from '@/components/LinkageCanvas'
import { useLinkageStore } from '@/store/useLinkageStore'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(s: number): string {
  if (s < 60)  return `${s.toFixed(1)}s`
  const h  = Math.floor(s / 3600)
  const m  = Math.floor((s % 3600) / 60)
  const ss = Math.floor(s % 60).toString().padStart(2, '0')
  return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

const PRESETS = [
  { label: '30s',  s: 30    },
  { label: '3m',   s: 180   },
  { label: '10m',  s: 600   },
  { label: '1h',   s: 3600  },
]

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  handle: RefObject<LinkageCanvasHandle | null>
}

export function Timeline({ handle }: Props) {
  const [sliderTime, setSliderTime] = useState(0)
  const [maxTime,    setMaxTime]    = useState(180)

  const structVersion = useLinkageStore((s) => s.structVersion)

  // Rebuild full trail on structural changes or maxTime change (debounced for rapid dragging)
  useEffect(() => {
    const id = setTimeout(() => {
      handle.current?.seekTo(maxTime)
      setSliderTime(maxTime)
    }, 150)
    return () => clearTimeout(id)
  }, [structVersion, maxTime, handle])

  // Always sync display from canvas simTime
  useEffect(() => {
    const id = setInterval(() => {
      if (handle.current) setSliderTime(handle.current.getSimTime())
    }, 50)
    return () => clearInterval(id)
  }, [handle])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const t = parseFloat(e.target.value)
    handle.current?.seekAngles(t)
  }, [handle])

  // On release, always restore the full trail
  const handleRelease = useCallback(() => {
    handle.current?.seekTo(maxTime)
    setSliderTime(maxTime)
  }, [handle, maxTime])

  const handleMaxChange = useCallback((s: number) => {
    setMaxTime(s)
  }, [])

  const pct = maxTime > 0 ? (sliderTime / maxTime) * 100 : 0

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10
                    flex items-center gap-3
                    bg-[#12121a]/90 backdrop-blur border border-neutral-800
                    rounded-xl px-4 py-2.5 shadow-xl select-none"
         style={{ minWidth: 340 }}>

      {/* Current time */}
      <span className="text-[11px] font-mono text-indigo-300 w-14 text-right shrink-0">
        {fmt(sliderTime)}
      </span>

      {/* Slider */}
      <div className="relative flex-1 flex items-center">
        <input
          type="range"
          min={0}
          max={maxTime}
          step={maxTime / 2000}
          value={sliderTime}
          onChange={handleChange}
          onMouseUp={handleRelease}
          onTouchEnd={handleRelease}
          className="w-full h-px appearance-none cursor-pointer"
          style={{
            background: `linear-gradient(to right, #6366f1 ${pct}%, #404040 ${pct}%)`,
          }}
        />
      </div>

      {/* Max time */}
      <span className="text-[11px] font-mono text-neutral-500 w-14 shrink-0">
        {fmt(maxTime)}
      </span>

      {/* Presets */}
      <div className="flex items-center gap-0.5 shrink-0">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => handleMaxChange(p.s)}
            className={`px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wide transition-colors
              ${maxTime === p.s
                ? 'bg-indigo-600/40 text-indigo-300 border border-indigo-600/60'
                : 'text-neutral-500 hover:text-neutral-300 hover:bg-neutral-800'}`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}
