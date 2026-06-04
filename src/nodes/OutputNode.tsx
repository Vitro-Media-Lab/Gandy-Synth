import { useRef } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'

const ACCENT = '#f59e0b'

export interface OutputData {
  color:       string
  strokeWidth: number
  opacity:     number
  originX:     number
  originY:     number
}

export function OutputNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as OutputData
  const color       = d.color       ?? '#f5c842'
  const strokeWidth = d.strokeWidth ?? 1
  const opacity     = d.opacity     ?? 0.9
  const originX     = d.originX     ?? 0
  const originY     = d.originY     ?? 0
  const update = useMachineStore((s) => s.updateNodeData)
  const colorInputRef = useRef<HTMLInputElement>(null)

  function set(patch: Partial<OutputData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Pen Output" color={ACCENT} selected={selected} nodeId={id} minWidth={300}>
      {/* Let ReactFlow handle centering — no left/transform override */}
      <Handle
        type="target" position={Position.Top} id="in"
        style={{ background: ACCENT, width: 10, height: 10, border: '2px solid #1a1a2e' }}
      />

      <Param label="Color">
        <div className="flex items-center gap-2">
          {/* Styled swatch as click target; native input is zero-size and hidden */}
          <div
            className="nodrag w-8 h-6 rounded border border-neutral-700 cursor-pointer shrink-0"
            style={{ background: color }}
            onClick={() => colorInputRef.current?.click()}
          />
          <input
            ref={colorInputRef}
            type="color"
            value={color}
            onChange={(e) => set({ color: e.target.value })}
            style={{ position: 'fixed', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
          />
          <span className="text-[10px] font-mono text-neutral-400">{color}</span>
        </div>
      </Param>

      <Param label="Width">
        <ParamSlider value={strokeWidth} min={0.1} max={4} step={0.1} decimals={1} defaultValue={1}
          onChange={(v) => set({ strokeWidth: v })} />
      </Param>

      <Param label="Opacity">
        <ParamSlider value={opacity} min={0.05} max={1} step={0.05} decimals={2} defaultValue={0.9}
          onChange={(v) => set({ opacity: v })} />
      </Param>

      <Param label="Origin X">
        <ParamSlider value={originX} min={-1000} max={1000} step={1} decimals={0} defaultValue={0}
          onChange={(v) => set({ originX: v })} />
      </Param>
      <Param label="Origin Y">
        <ParamSlider value={originY} min={-1000} max={1000} step={1} decimals={0} defaultValue={0}
          onChange={(v) => set({ originY: v })} />
      </Param>

      <div className="flex justify-center pt-1">
        <div className="w-6 h-6 rounded-full border border-neutral-700"
          style={{ background: color, opacity }} />
      </div>
    </NodeShell>
  )
}
