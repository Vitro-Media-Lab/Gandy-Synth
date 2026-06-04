import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
import type { SignalData } from '@/engine/types'

const COLOR = '#6366f1'
const HS = (c: string) => ({ background: c, width: 10, height: 10, border: '2px solid #1a1a2e' })

const WAVEFORMS: { id: SignalData['waveform']; label: string }[] = [
  { id: 'sine',     label: 'sin' },
  { id: 'triangle', label: 'tri' },
  { id: 'sawtooth', label: 'saw' },
  { id: 'square',   label: 'sqr' },
]

export function SignalNode({ id, data, selected }: NodeProps) {
  const d      = data as unknown as SignalData
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<SignalData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  return (
    <NodeShell label="Signal" color={COLOR} selected={selected} nodeId={id}>
      <Handle type="target" position={Position.Top} id="in"
        style={HS('#52525b')} title="Additive chain input" />

      {/* Waveform selector */}
      <div className="flex gap-1 mb-1">
        {WAVEFORMS.map(({ id: wid, label }) => (
          <button
            key={wid}
            onClick={() => set({ waveform: wid })}
            className={`flex-1 text-[9px] py-0.5 rounded border transition-colors ${
              d.waveform === wid
                ? 'border-indigo-500 text-indigo-300 bg-indigo-950'
                : 'border-neutral-700 text-neutral-500 hover:border-neutral-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Param label="Amplitude" paramId="amplitude">
        <ParamSlider value={d.amplitude} min={0} max={2000} step={1} decimals={0} defaultValue={100}
          onChange={(v) => set({ amplitude: v })} />
      </Param>
      <Param label="Frequency" paramId="frequency">
        <ParamSlider value={d.frequency} min={0.01} max={20} step={0.01} decimals={2} defaultValue={1}
          onChange={(v) => set({ frequency: v })} />
      </Param>
      <Param label="Phase °" paramId="phase">
        <ParamSlider value={d.phase} min={0} max={360} step={1} decimals={0} defaultValue={0}
          onChange={(v) => set({ phase: v })} />
      </Param>
      <Param label="Angle °" paramId="angle">
        <ParamSlider value={d.angle} min={0} max={360} step={1} decimals={0} defaultValue={0}
          onChange={(v) => set({ angle: v })} />
      </Param>
      <Param label="Damping" paramId="damping">
        <ParamSlider value={d.damping} min={0} max={0.1} step={0.001} decimals={3} defaultValue={0}
          onChange={(v) => set({ damping: v })} />
      </Param>

      <Handle type="source" position={Position.Bottom} id="out" style={HS(COLOR)} />
    </NodeShell>
  )
}
