import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { CamData } from '@/engine/types'

const COLOR = '#dc2626'
const HS = { background: COLOR, width: 10, height: 10, border: '2px solid #1a1a2e' }

export function CamNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as CamData
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<CamData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Z-Axis Cam" color={COLOR} selected={selected} nodeId={id}>
      <Handle type="target" position={Position.Top}    id="in"  style={HS} />
      <Param label="Frequency" paramId="frequency">
        <ParamSlider value={d.frequency} min={0.1} max={20} step={0.1} decimals={1} defaultValue={2}
          onChange={(v) => set({ frequency: v })} />
      </Param>
      <Param label="Down %" paramId="dutyCycle">
        <ParamSlider value={d.dutyCycle} min={0} max={1} step={0.01} decimals={2} defaultValue={0.7}
          onChange={(v) => set({ dutyCycle: v })} />
      </Param>
      <Param label="Phase" paramId="phase">
        <ParamSlider value={d.phase} min={0} max={6.283} step={0.05} decimals={2} defaultValue={0}
          onChange={(v) => set({ phase: v })} />
      </Param>
      <Handle type="source" position={Position.Bottom} id="out" style={HS} />
    </NodeShell>
  )
}
