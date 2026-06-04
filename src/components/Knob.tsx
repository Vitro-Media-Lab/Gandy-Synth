/**
 * Knob.tsx — Rotary dial control with drag + scroll + keyboard input.
 *
 * Drag up to increase, drag down to decrease.
 * Double-click resets to defaultValue (or range midpoint).
 * Scroll wheel for fine adjustment.
 */

import { useRef, useCallback } from 'react'

interface KnobProps {
  value:         number
  min:           number
  max:           number
  step?:         number
  size?:         number
  label?:        string
  decimals?:     number
  color?:        string
  defaultValue?: number
  onChange:      (v: number) => void
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v))
}

function snap(v: number, step: number) {
  return Math.round(v / step) * step
}

export function Knob({
  value,
  min,
  max,
  step     = 0.01,
  size     = 56,
  label,
  decimals = 1,
  color    = '#6366f1',
  defaultValue,
  onChange,
}: KnobProps) {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null)

  const norm = clamp((value - min) / (max - min), 0, 1)

  // Arc geometry — angles measured clockwise from 12-o'clock (SVG-friendly)
  const START_CW = 225  // 7-o'clock start
  const SWEEP    = 270  // degrees of arc travel
  const indicatorCW = START_CW + norm * SWEEP

  const r  = size / 2 - 6
  const cx = size / 2
  const cy = size / 2

  function pt(cwDeg: number) {
    const rad = (cwDeg * Math.PI) / 180
    return {
      x: cx + r * Math.sin(rad),
      y: cy - r * Math.cos(rad),
    }
  }

  function arcD(fromCW: number, toCW: number) {
    const p1    = pt(fromCW)
    const p2    = pt(toCW)
    const large = (toCW - fromCW) > 180 ? 1 : 0
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }

  const dot = pt(indicatorCW)

  // ─── Interaction ────────────────────────────────────────────────────────────

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    dragRef.current = { startY: e.clientY, startVal: value }

    const onMove = (me: MouseEvent) => {
      if (!dragRef.current) return
      const dy  = dragRef.current.startY - me.clientY   // positive = dragged up
      const raw = dragRef.current.startVal + (dy / 120) * (max - min)
      onChange(snap(clamp(raw, min, max), step))
    }

    const onUp = () => {
      dragRef.current = null
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [value, min, max, step, onChange])

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    const raw = value - (e.deltaY / 400) * (max - min)
    onChange(snap(clamp(raw, min, max), step))
  }, [value, min, max, step, onChange])

  const handleDoubleClick = useCallback(() => {
    onChange(defaultValue ?? (min + max) / 2)
  }, [defaultValue, min, max, onChange])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0
    if (d !== 0) {
      e.preventDefault()
      onChange(snap(clamp(value + d, min, max), step))
    }
  }, [value, min, max, step, onChange])

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col items-center gap-0.5 select-none">
      <svg
        width={size} height={size}
        className="cursor-ns-resize focus:outline-none"
        tabIndex={0}
        onMouseDown={handleMouseDown}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
        aria-label={label}
        role="slider"
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
      >
        {/* Track arc (full sweep) */}
        <path
          d={arcD(START_CW, START_CW + SWEEP)}
          fill="none" stroke="#252530" strokeWidth={5} strokeLinecap="round"
        />
        {/* Value arc (0 → current) */}
        {norm > 0.005 && (
          <path
            d={arcD(START_CW, indicatorCW)}
            fill="none" stroke={color} strokeWidth={5} strokeLinecap="round"
          />
        )}
        {/* Knob body */}
        <circle cx={cx} cy={cy} r={r - 8} fill="#16161f" />
        {/* Indicator line from center to rim */}
        <line
          x1={cx} y1={cy}
          x2={dot.x} y2={dot.y}
          stroke={color} strokeWidth={2} strokeLinecap="round"
        />
        {/* Centre pip */}
        <circle cx={cx} cy={cy} r={2.5} fill="#2e2e3c" />
      </svg>

      {label && (
        <span className="text-[9px] uppercase tracking-widest text-neutral-500 mt-0.5">
          {label}
        </span>
      )}
      <span className="text-[10px] font-mono text-neutral-300">
        {value.toFixed(decimals)}
      </span>
    </div>
  )
}
