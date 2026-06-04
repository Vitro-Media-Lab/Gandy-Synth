import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { PhaseModData } from '@/engine/types'

const COLOR = '#7c3aed'
const HS = (c: string) => ({ background: c, width: 10, height: 10, border: '2px solid #1a1a2e' })

export function PhaseModNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as PhaseModData
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<PhaseModData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Phase Mod" color={COLOR} selected={selected}>
      <Handle type="target" position={Position.Top} id="in"
        style={{ ...HS('#52525b'), }} title="Optional upstream base position" />

      <Param label="Radius" paramId="radius">
        <ParamSlider value={d.radius} min={0} max={400} step={1} decimals={0} defaultValue={80}
          onChange={(v) => set({ radius: v })} />
      </Param>
      <Param label="Speed" paramId="speed">
        <ParamSlider value={d.speed} min={-20} max={20} step={0.05} decimals={2} defaultValue={1}
          onChange={(v) => set({ speed: v })} />
      </Param>
      <Param label="Phase" paramId="phase">
        <ParamSlider value={d.phase} min={0} max={6.283} step={0.05} decimals={2} defaultValue={0}
          onChange={(v) => set({ phase: v })} />
      </Param>
      <Param label="Mod Depth" paramId="depth">
        <ParamSlider value={d.depth} min={0} max={0.1} step={0.001} decimals={3} defaultValue={0.01}
          onChange={(v) => set({ depth: v })} />
      </Param>

      <Handle type="source" position={Position.Bottom} id="out" style={HS(COLOR)} />
    </NodeShell>
  )
}
