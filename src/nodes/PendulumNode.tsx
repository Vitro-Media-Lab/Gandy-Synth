import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { PendulumData } from '@/engine/types'

const COLOR = '#8b5cf6'

export function PendulumNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as PendulumData
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<PendulumData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Pendulum" color={COLOR} selected={selected}>
      <Handle
        type="target" position={Position.Top} id="in"
        style={{ background: '#52525b', width: 10, height: 10, border: '2px solid #1a1a2e' }}
        title="Optional: add upstream position as base"
      />
      <Param label="Amplitude" paramId="amplitude">
        <ParamSlider value={d.amplitude} min={0} max={2000} step={1} decimals={0} defaultValue={120}
          onChange={(v) => set({ amplitude: v })} />
      </Param>
      <Param label="Frequency" paramId="frequency">
        <ParamSlider value={d.frequency} min={0.01} max={20} step={0.01} decimals={2} defaultValue={1}
          onChange={(v) => set({ frequency: v })} />
      </Param>
      <Param label="Phase" paramId="phase">
        <ParamSlider value={d.phase} min={0} max={6.283} step={0.05} decimals={2} defaultValue={0}
          onChange={(v) => set({ phase: v })} />
      </Param>
      <Param label="Orientation °" paramId="angle">
        <ParamSlider value={d.angle} min={0} max={360} step={1} decimals={0} defaultValue={0}
          onChange={(v) => set({ angle: v })} />
      </Param>
      <Param label="Damping" paramId="damping">
        <ParamSlider value={d.damping} min={0} max={0.1} step={0.001} decimals={3} defaultValue={0}
          onChange={(v) => set({ damping: v })} />
      </Param>

      <Handle
        type="source" position={Position.Bottom} id="out"
        style={{ background: COLOR, width: 10, height: 10, border: '2px solid #1a1a2e' }}
      />
    </NodeShell>
  )
}
