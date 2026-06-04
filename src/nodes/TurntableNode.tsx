import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { TurntableData } from '@/engine/types'

const COLOR = '#ea580c'
const HS = { background: COLOR, width: 10, height: 10, border: '2px solid #1a1a2e' }

export function TurntableNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as TurntableData
  const tx = d.translateX ?? 0
  const ty = d.translateY ?? 0
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<TurntableData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Turntable" color={COLOR} selected={selected} nodeId={id}>
      <Handle type="target" position={Position.Top}    id="in"  style={HS} />
      <Param label="Rotation" paramId="rotationSpeed">
        <ParamSlider value={d.rotationSpeed} min={-3} max={3} step={0.005} decimals={3} defaultValue={0}
          onChange={(v) => set({ rotationSpeed: v })} />
      </Param>
      <Param label="Drift X" paramId="translateX">
        <ParamSlider value={tx} min={-200} max={200} step={0.1} decimals={1} defaultValue={0}
          onChange={(v) => set({ translateX: v })} />
      </Param>
      <Param label="Drift Y" paramId="translateY">
        <ParamSlider value={ty} min={-200} max={200} step={0.1} decimals={1} defaultValue={0}
          onChange={(v) => set({ translateY: v })} />
      </Param>
      <Handle type="source" position={Position.Bottom} id="out" style={HS} />
    </NodeShell>
  )
}
