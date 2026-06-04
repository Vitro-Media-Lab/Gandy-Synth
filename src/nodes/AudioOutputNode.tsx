import { Handle, Position, type NodeProps } from '@xyflow/react'
import { NodeShell, Param, ParamSlider } from './NodeShell'
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'

const COLOR = '#10b981'
const HS = { background: COLOR, width: 10, height: 10, border: '2px solid #1a1a2e' }

type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square'

const WAVEFORMS: { id: Waveform; label: string }[] = [
  { id: 'sine',     label: 'sin' },
  { id: 'triangle', label: 'tri' },
  { id: 'sawtooth', label: 'saw' },
  { id: 'square',   label: 'sqr' },
]

export interface AudioOutputData {
  volume:    number
  baseHz:    number
  freqScale: number
  waveform:  Waveform
}

export function AudioOutputNode({ id, data, selected }: NodeProps) {
  const d      = data as unknown as AudioOutputData
  const update = useMachineStore((s) => s.updateNodeData)

  function set(patch: Partial<AudioOutputData>) {
    update(id, patch as Record<string, unknown>)
    triggerPreview()
  }

  const volume    = d.volume    ?? 0.7
  const baseHz    = d.baseHz    ?? 220
  const freqScale = d.freqScale ?? 1
  const waveform  = d.waveform  ?? 'sine'

  return (
    <NodeShell label="Audio Output" color={COLOR} selected={selected} nodeId={id} minWidth={260}>
      <Handle type="target" position={Position.Top} id="in" style={HS} />

      <div className="flex gap-1 mb-1">
        {WAVEFORMS.map(({ id: wid, label }) => (
          <button
            key={wid}
            onClick={() => set({ waveform: wid })}
            className={`flex-1 text-[9px] py-0.5 rounded border transition-colors ${
              waveform === wid
                ? 'border-emerald-500 text-emerald-300 bg-emerald-950'
                : 'border-neutral-700 text-neutral-500 hover:border-neutral-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Param label="Volume">
        <ParamSlider value={volume} min={0} max={1} step={0.01} decimals={2} defaultValue={0.7}
          onChange={(v) => set({ volume: v })} />
      </Param>
      <Param label="Base Hz">
        <ParamSlider value={baseHz} min={20} max={2000} step={1} decimals={0} defaultValue={220}
          onChange={(v) => set({ baseHz: v })} />
      </Param>
      <Param label="Hz / unit">
        <ParamSlider value={freqScale} min={0} max={20} step={0.01} decimals={2} defaultValue={1}
          onChange={(v) => set({ freqScale: v })} />
      </Param>
    </NodeShell>
  )
}
