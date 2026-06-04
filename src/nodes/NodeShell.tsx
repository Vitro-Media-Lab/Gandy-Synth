import { Handle, Position } from '@xyflow/react'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { PathPoint } from '@/engine/types'

// ─── Signal preview strip ─────────────────────────────────────────────────────

function NodePreview({ nodeId, color }: { nodeId: string; color: string }) {
  const points = useMachineStore((s) => s.nodePreviews[nodeId])
  if (!points || points.length < 2) return null

  // Compute bounding box (ignoring nulls)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const p of points) {
    if (!p) continue
    if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]
    if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]
  }
  if (!isFinite(minX)) return null

  const W = 200, H = 40, M = 4
  const rangeX = Math.max(maxX - minX, 1)
  const rangeY = Math.max(maxY - minY, 1)
  const s  = Math.min((W - M * 2) / rangeX, (H - M * 2) / rangeY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2

  // Build SVG path — null = pen-up (M), non-null = pen-down (L)
  let d = '', penDown = false
  for (const p of points as PathPoint[]) {
    if (!p) { penDown = false; continue }
    const px = (W / 2 + (p[0] - cx) * s).toFixed(1)
    const py = (H / 2 - (p[1] - cy) * s).toFixed(1)  // Y-flip
    d += penDown ? ` L${px} ${py}` : ` M${px} ${py}`
    penDown = true
  }

  return (
    <div className="border-t border-neutral-800 mx-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%" height={H}
        className="block"
        style={{ opacity: 0.7 }}
      >
        <path d={d} fill="none" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

// ─── Shared shell ─────────────────────────────────────────────────────────────

interface Props {
  label:    string
  color:    string
  selected?: boolean
  nodeId?:  string   // when provided, renders the signal preview strip
  minWidth?: number
  children: React.ReactNode
}

export function NodeShell({ label, color, selected, nodeId, minWidth = 220, children }: Props) {
  const bypassed = useMachineStore((s) => {
    if (!nodeId) return false
    return (s.nodes.find((n) => n.id === nodeId)?.data as Record<string, unknown>)?.bypassed === true
  })
  const updateNodeData = useMachineStore((s) => s.updateNodeData)

  function toggleBypass(e: React.MouseEvent) {
    e.stopPropagation()
    if (!nodeId) return
    updateNodeData(nodeId, { bypassed: !bypassed })
    triggerPreview()
  }

  return (
    <div
      style={{ borderLeftColor: bypassed ? '#6b7280' : color, minWidth }}
      className={`
        rounded-lg border border-neutral-700 border-l-4
        bg-[#13131f] shadow-xl text-neutral-200 cursor-default
        ${selected ? 'ring-1 ring-indigo-400' : ''}
        ${bypassed ? 'opacity-60' : ''}
      `}
    >
      <div
        style={{ background: bypassed ? '#6b728022' : color + '22' }}
        className="drag-handle px-3 py-1.5 flex items-center justify-between rounded-t-sm cursor-grab active:cursor-grabbing select-none"
      >
        <span className="text-[10px] uppercase tracking-widest font-semibold">{label}</span>
        {nodeId && (
          <button
            onClick={toggleBypass}
            className={`nodrag ml-2 w-3.5 h-3.5 rounded-full flex items-center justify-center transition-colors ${
              bypassed
                ? 'bg-amber-500 text-black'
                : 'bg-neutral-700 text-neutral-400 hover:bg-neutral-500 hover:text-neutral-200'
            }`}
            title={bypassed ? 'Click to enable node' : 'Click to bypass node'}
          >
            <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
              <path d="M3 1 L3 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
              <path d="M1.8 2.2 A3 3 0 1 0 6.2 2.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none"/>
            </svg>
          </button>
        )}
      </div>
      <div className="nodrag px-3 py-2 space-y-2 cursor-default">{children}</div>
      {nodeId && <NodePreview nodeId={nodeId} color={color} />}
    </div>
  )
}

// ─── Param row ────────────────────────────────────────────────────────────────

const PARAM_HANDLE = {
  width: 6, height: 6,
  background: '#374151',
  border: '1.5px solid #1a1a2e',
  borderRadius: 2,
}

export function Param({ label, paramId, children }: {
  label:    string
  paramId?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-2 relative">
      {paramId && (
        <Handle
          type="target" position={Position.Left} id={`p:${paramId}`}
          style={{ ...PARAM_HANDLE, left: -15, top: '50%', transform: 'translateY(-50%)' }}
          title={`Modulate ${label}`}
        />
      )}
      <span className="w-16 text-[9px] text-neutral-500 uppercase tracking-wider shrink-0">{label}</span>
      <div className="flex-1 min-w-0">{children}</div>
      {paramId && (
        <Handle
          type="source" position={Position.Right} id={`p:${paramId}`}
          style={{ ...PARAM_HANDLE, right: -12, top: '50%', transform: 'translateY(-50%)' }}
          title={`Output ${label} value`}
        />
      )}
    </div>
  )
}

// ─── Slider + number input ────────────────────────────────────────────────────

export function ParamSlider({
  value, min, max, step = 0.01, decimals = 2,
  onChange, defaultValue,
}: {
  value: number; min: number; max: number; step?: number; decimals?: number
  onChange: (v: number) => void; defaultValue?: number
}) {
  const reset = () => { if (defaultValue !== undefined) onChange(defaultValue) }

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        onDoubleClick={reset}
        title={defaultValue !== undefined ? `Double-click to reset to ${defaultValue}` : undefined}
        className="flex-1 h-px accent-indigo-400 cursor-pointer"
      />
      <input
        type="number" min={min} max={max} step={step} value={value.toFixed(decimals)}
        onChange={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) onChange(v) }}
        className="w-14 text-right text-[10px] font-mono bg-transparent border border-neutral-700
                   rounded px-1 py-0.5 text-neutral-300 focus:outline-none focus:border-indigo-500
                   cursor-text"
      />
    </div>
  )
}
