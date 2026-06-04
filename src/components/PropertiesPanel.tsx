import { useLinkageStore } from '@/store/useLinkageStore'
import type { Cam } from '@/store/useLinkageStore'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 text-[10px] text-neutral-500 shrink-0">{label}</span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}

function Slider({ value, min, max, step = 0.01, onChange, decimals = 2 }: {
  value: number; min: number; max: number; step?: number
  onChange: (v: number) => void; decimals?: number
}) {
  return (
    <div className="flex items-center gap-1.5">
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 min-w-0 h-px bg-neutral-700 rounded appearance-none cursor-pointer accent-indigo-400" />
      <input type="number" min={min} max={max} step={step} value={value.toFixed(decimals)}
        onChange={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) onChange(v) }}
        className="w-14 min-w-0 text-right text-[10px] font-mono bg-transparent border border-neutral-700 rounded px-1 py-0.5 text-neutral-300 focus:outline-none focus:border-indigo-500" />
    </div>
  )
}

// ─── Cam section ──────────────────────────────────────────────────────────────

const DEFAULT_CAM: Cam = { type: 'lift', lobes: 1, amplitude: 0.5, dutyCycle: 0.3, phase: 0 }

function CamSection({ crankId }: { crankId: string }) {
  const { cranks, updateCrank } = useLinkageStore()
  const c = cranks.find((c) => c.id === crankId); if (!c) return null
  const cam = c.cam
  const set = (patch: Partial<Cam>) => updateCrank(crankId, { cam: { ...(cam ?? DEFAULT_CAM), ...patch } })

  return (
    <div className="mt-3 pt-3 border-t border-neutral-800 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest text-neutral-500 font-semibold">Cam</span>
        {cam
          ? <button onClick={() => updateCrank(crankId, { cam: undefined })} className="text-[9px] text-red-400 hover:text-red-300">Remove</button>
          : <button onClick={() => updateCrank(crankId, { cam: DEFAULT_CAM })} className="text-[9px] text-indigo-400 hover:text-indigo-300">+ Add cam</button>
        }
      </div>
      {cam && (
        <div className="space-y-2">
          <Row label="Type">
            <select value={cam.type} onChange={(e) => set({ type: e.target.value as Cam['type'] })}
              className="w-full bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-[11px] text-neutral-200 focus:outline-none">
              <option value="lift">Lift — raises pen</option>
              <option value="speed">Speed — distorts rotation</option>
            </select>
          </Row>
          <Row label="Lobes"><Slider value={cam.lobes} min={1} max={12} step={1} decimals={0} onChange={(v) => set({ lobes: v })} /></Row>
          {cam.type === 'speed' && <Row label="Strength"><Slider value={cam.amplitude} min={0} max={3} step={0.05} decimals={2} onChange={(v) => set({ amplitude: v })} /></Row>}
          {cam.type === 'lift' && <>
            <Row label="Up %"><Slider value={cam.dutyCycle} min={0} max={1} step={0.01} decimals={2} onChange={(v) => set({ dutyCycle: v })} /></Row>
            <Row label="Phase"><Slider value={cam.phase} min={0} max={6.283} step={0.05} decimals={2} onChange={(v) => set({ phase: v })} /></Row>
          </>}
        </div>
      )}
    </div>
  )
}

// ─── Per-type panels ──────────────────────────────────────────────────────────

function CrankPanel({ id }: { id: string }) {
  const { cranks, updateCrank } = useLinkageStore()
  const c = cranks.find((c) => c.id === id); if (!c) return null
  const passive = c.gearRatio === 0
  return (
    <div className="space-y-2">
      <Header color={c.color}>{passive ? 'Follower Crank' : 'Driven Crank'}</Header>

      <Row label="Drive">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={!passive}
            onChange={() => updateCrank(id, { gearRatio: passive ? 1.0 : 0 })}
            className="accent-indigo-400 cursor-pointer" />
          <span className="text-[11px] text-neutral-300">
            {passive ? 'Passive (rod-driven)' : 'Motor-driven'}
          </span>
        </label>
      </Row>

      {!passive && (
        <Row label="Gear ratio">
          <Slider value={c.gearRatio} min={-20} max={20} step={0.05} decimals={2}
            onChange={(v) => updateCrank(id, { gearRatio: v })} />
        </Row>
      )}

      <Row label="X"><Slider value={c.x} min={0} max={2000} step={1} decimals={0} onChange={(v) => updateCrank(id, { x: v })} /></Row>
      <Row label="Y"><Slider value={c.y} min={0} max={2000} step={1} decimals={0} onChange={(v) => updateCrank(id, { y: v })} /></Row>
      <Row label="Radius"><Slider value={c.radius} min={10} max={400} step={1} decimals={0} onChange={(v) => updateCrank(id, { radius: v })} /></Row>
      <Row label="Phase"><Slider value={c.phase} min={0} max={6.283} step={0.05} decimals={2} onChange={(v) => updateCrank(id, { phase: v })} /></Row>
      <Row label="Color">
        <input type="color" value={c.color} onChange={(e) => updateCrank(id, { color: e.target.value })}
          className="w-8 h-6 rounded border border-neutral-700 bg-transparent cursor-pointer" />
      </Row>
      {!passive && <CamSection crankId={id} />}
    </div>
  )
}

function RodPanel({ id }: { id: string }) {
  const { cranks, rods, updateRod } = useLinkageStore()
  const rod = rods.find((r) => r.id === id); if (!rod) return null
  const opts = cranks.map((c) => ({ value: c.id, label: `${c.id} (${c.gearRatio === 0 ? 'follower' : 'driven'})` }))
  return (
    <div className="space-y-2">
      <Header>Connecting Rod</Header>
      <Row label="From">
        <select value={rod.aId} onChange={(e) => updateRod(id, { aId: e.target.value })}
          className="w-full min-w-0 bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-[11px] text-neutral-200 focus:outline-none">
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Row>
      <Row label="To">
        <select value={rod.bId} onChange={(e) => updateRod(id, { bId: e.target.value })}
          className="w-full min-w-0 bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-[11px] text-neutral-200 focus:outline-none">
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Row>
      <Row label="Length"><Slider value={rod.length} min={10} max={1000} step={1} decimals={0} onChange={(v) => updateRod(id, { length: v })} /></Row>
    </div>
  )
}

function PenPanel() {
  const { cranks, pen, updatePen } = useLinkageStore()
  if (!pen) return null
  const p = pen
  return (
    <div className="space-y-3">
      <Header color={p.color}>Pen</Header>
      <Row label="Rides on">
        <select value={p.crankId} onChange={(e) => updatePen({ crankId: e.target.value })}
          className="w-full min-w-0 bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-[11px] text-neutral-200 focus:outline-none">
          {cranks.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} ({c.gearRatio === 0 ? 'follower' : 'driven'})
            </option>
          ))}
        </select>
      </Row>
      <Row label="Color">
        <input type="color" value={p.color} onChange={(e) => updatePen({ color: e.target.value })}
          className="w-8 h-6 rounded border border-neutral-700 bg-transparent cursor-pointer" />
      </Row>
    </div>
  )
}

function Header({ color, children }: { color?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-neutral-800">
      {color && <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />}
      <span className="text-[10px] uppercase tracking-widest text-neutral-400 font-semibold">{children}</span>
    </div>
  )
}

// ─── PropertiesPanel ──────────────────────────────────────────────────────────

export function PropertiesPanel() {
  const { selectedId, cranks, rods } = useLinkageStore()
  if (!selectedId) return null
  const isCrank = cranks.some((c) => c.id === selectedId)
  const isRod   = rods.some((r) => r.id === selectedId)
  const isPen   = selectedId === 'pen'
  if (!isCrank && !isRod && !isPen) return null
  return (
    <div className="absolute top-20 right-4 z-10 w-64
                    bg-[#12121a]/95 backdrop-blur border border-neutral-800
                    rounded-xl p-4 shadow-xl overflow-y-auto max-h-[calc(100vh-6rem)]">
      {isCrank && <CrankPanel id={selectedId} />}
      {isRod   && <RodPanel   id={selectedId} />}
      {isPen   && <PenPanel />}
    </div>
  )
}
