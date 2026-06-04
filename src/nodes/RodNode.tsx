import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'

const COLOR = '#22d3ee'
const HS = (c: string) => ({ background: c, width: 10, height: 10, border: '2px solid #1a1a2e' })

interface RodData { length: number; speed: number; phase: number }

export function RodNode({ id, data, selected }: NodeProps) {
  const d      = data as unknown as RodData
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<RodData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Rod" color={COLOR} selected={selected} nodeId={id}>
      <Handle type="target" position={Position.Top} id="in"
        style={HS('#52525b')} title="Anchor point" />

      <Param label="Length" paramId="length">
        <ParamSlider value={d.length} min={0} max={2000} step={1} decimals={0} defaultValue={100}
          onChange={(v) => set({ length: v })} />
      </Param>
      <Param label="Speed" paramId="speed">
        <ParamSlider value={d.speed} min={-20} max={20} step={0.05} decimals={2} defaultValue={1}
          onChange={(v) => set({ speed: v })} />
      </Param>
      <Param label="Phase °" paramId="phase">
        <ParamSlider value={d.phase} min={0} max={360} step={1} decimals={0} defaultValue={0}
          onChange={(v) => set({ phase: v })} />
      </Param>

      <Handle type="source" position={Position.Bottom} id="out" style={HS(COLOR)} />
    </NodeShell>
  )
}
