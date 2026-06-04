import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { ModifierData } from '@/engine/types'

const COLOR = '#f59e0b'
const HS = (c: string) => ({ background: c, width: 10, height: 10, border: '2px solid #1a1a2e' })

const OPERATIONS: { id: ModifierData['operation']; label: string }[] = [
  { id: 'abs',    label: '|x|' },
  { id: 'mod',    label: 'mod' },
  { id: 'clamp',  label: 'clamp' },
  { id: 'invert', label: '−x' },
]

export function ModifierNode({ id, data, selected }: NodeProps) {
  const d      = data as unknown as ModifierData
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<ModifierData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Modifier" color={COLOR} selected={selected} nodeId={id}>
      <Handle type="target" position={Position.Top} id="in" style={HS('#52525b')} />

      {/* Operation selector */}
      <div className="flex gap-1 mb-1">
        {OPERATIONS.map(({ id: oid, label }) => (
          <button
            key={oid}
            onClick={() => set({ operation: oid })}
            className={`flex-1 text-[9px] py-0.5 rounded border transition-colors ${
              d.operation === oid
                ? 'border-amber-500 text-amber-300 bg-amber-950'
                : 'border-neutral-700 text-neutral-500 hover:border-neutral-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {d.operation === 'mod' && (
        <Param label="Divisor" paramId="modulo">
          <ParamSlider value={d.modulo ?? 100} min={1} max={2000} step={1} decimals={0} defaultValue={100}
            onChange={(v) => set({ modulo: v })} />
        </Param>
      )}

      {d.operation === 'clamp' && (
        <>
          <Param label="Min" paramId="min">
            <ParamSlider value={d.min ?? -100} min={-2000} max={2000} step={1} decimals={0} defaultValue={-100}
              onChange={(v) => set({ min: v })} />
          </Param>
          <Param label="Max" paramId="max">
            <ParamSlider value={d.max ?? 100} min={-2000} max={2000} step={1} decimals={0} defaultValue={100}
              onChange={(v) => set({ max: v })} />
          </Param>
        </>
      )}

      <Handle type="source" position={Position.Bottom} id="out" style={HS(COLOR)} />
    </NodeShell>
  )
}
