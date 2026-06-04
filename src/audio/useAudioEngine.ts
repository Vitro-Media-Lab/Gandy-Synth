import { useEffect, useRef } from 'react'
import { useMachineStore } from '@/store/useMachineStore'
import { evalAudioOutputsAtTime } from '@/engine/evaluate'
import { liveT } from '@/store/globalRefs'

type AudioEntry = { osc: OscillatorNode; gain: GainNode }

export function useAudioEngine() {
  const ctxRef = useRef<AudioContext | null>(null)
  const oscRef = useRef<Map<string, AudioEntry>>(new Map())

  useEffect(() => {
    let rafId = 0

    // Create (or resume) the AudioContext only from a real user gesture.
    // The first click anywhere on the page is enough — the context persists after that.
    const handleClick = () => {
      if (!ctxRef.current) {
        ctxRef.current = new AudioContext()
      } else if (ctxRef.current.state === 'suspended') {
        ctxRef.current.resume()
      }
    }
    document.addEventListener('click', handleClick)

    function syncEntries(ctx: AudioContext, activeIds: string[]) {
      const cur = oscRef.current

      for (const [id, entry] of cur) {
        if (activeIds.includes(id)) continue
        entry.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
        setTimeout(() => {
          try { entry.osc.stop() } catch { /* already stopped */ }
          entry.gain.disconnect()
        }, 300)
        cur.delete(id)
      }

      for (const id of activeIds) {
        if (cur.has(id)) continue
        const osc  = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = 220
        gain.gain.value = 0
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        cur.set(id, { osc, gain })
      }
    }

    function loop() {
      const ctx = ctxRef.current

      if (ctx) {
        const state = useMachineStore.getState()
        const { nodes, edges } = state.serialize()
        const audioIds = nodes.filter(n => n.nodeType === 'audio-output' && !n.params.bypassed).map(n => n.id)

        syncEntries(ctx, audioIds)

        if (audioIds.length > 0) {
          const results = evalAudioOutputsAtTime(nodes, edges, liveT.current)
          const now = ctx.currentTime

          for (const { id, pos, params } of results) {
            const entry = oscRef.current.get(id)
            if (!entry) continue

            const p         = params as { volume?: number; baseHz?: number; freqScale?: number; waveform?: OscillatorType }
            const volume    = p.volume    ?? 0.7
            const baseHz    = p.baseHz    ?? 220
            const freqScale = p.freqScale ?? 1
            const waveform  = p.waveform  ?? 'sine'
            if (!pos) {
              entry.gain.gain.setTargetAtTime(0, now, 0.015)
              continue
            }

            const mag  = Math.hypot(pos[0], pos[1])
            const freq = Math.max(20, baseHz + mag * freqScale)

            if (entry.osc.type !== waveform) entry.osc.type = waveform
            entry.osc.frequency.setTargetAtTime(freq, now, 0.015)
            entry.gain.gain.setTargetAtTime(volume, now, 0.015)
          }
        }
      }

      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(rafId)
      document.removeEventListener('click', handleClick)
      for (const { osc, gain } of oscRef.current.values()) {
        try { osc.stop() } catch { /* already stopped */ }
        gain.disconnect()
      }
      oscRef.current.clear()
      ctxRef.current?.close()
      ctxRef.current = null
    }
  }, [])
}
