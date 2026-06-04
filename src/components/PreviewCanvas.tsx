import { useRef, useEffect, useCallback } from 'react'
import { useMachineStore, getPenSettings } from '@/store/useMachineStore'
import { evalAtTime, evalPositionAtTime } from '@/engine/evaluate'
import { liveT } from '@/store/globalRefs'
import type { PathSegment } from '@/engine/types'

interface ViewTransform { scale: number; tx: number; ty: number }

export function PreviewCanvas() {
  const canvasRef    = useRef<HTMLCanvasElement>(null)
  const offRef       = useRef<HTMLCanvasElement | null>(null)
  const rafId        = useRef(0)
  const lastWall     = useRef(0)
  const drawnRef     = useRef<PathSegment[]>([])
  const vtRef        = useRef<ViewTransform>({ scale: 1, tx: 0, ty: 0 })
  const dragRef      = useRef<{ x: number; y: number } | null>(null)

  // ── Build offscreen trail (all segments) ──────────────────────────────────

  const buildOffscreen = useCallback((canvas: HTMLCanvasElement, segments: PathSegment[]) => {
    const off = document.createElement('canvas')
    off.width = canvas.width; off.height = canvas.height
    const ctx = off.getContext('2d')!

    // Find the common scale across all segments
    let maxExt = 1
    for (const seg of segments) {
      for (const p of seg.path) {
        if (!p) continue
        const ext = Math.max(Math.abs(p[0]), Math.abs(p[1]))
        if (ext > maxExt) maxExt = ext
      }
    }
    const W = canvas.width, H = canvas.height
    const half  = Math.min(W, H) / 2 - 55
    const scale = half / maxExt
    const ox    = W / 2, oy = H / 2

    for (const seg of segments) {
      if (seg.path.length < 2) continue
      ctx.strokeStyle = seg.color
      ctx.lineWidth   = seg.strokeWidth
      ctx.globalAlpha = seg.opacity
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'

      let inPath = false
      for (const p of seg.path) {
        if (!p) { if (inPath) { ctx.stroke(); inPath = false }; continue }
        const x = p[0] * scale + ox, y = p[1] * scale + oy
        if (!inPath) { ctx.beginPath(); ctx.moveTo(x, y); inPath = true }
        else ctx.lineTo(x, y)
      }
      if (inPath) ctx.stroke()
    }

    offRef.current = off
    ;(canvas as HTMLCanvasElement & { _fit: number[] })._fit = [scale, ox, oy]
  }, [])

  // ── Subscribe to path changes ──────────────────────────────────────────────

  useEffect(() => {
    const unsub = useMachineStore.subscribe((state) => {
      const canvas = canvasRef.current; if (!canvas) return
      const segs = state.fullPaths.length > 0 ? state.fullPaths : state.previewPaths
      if (segs.length > 0) {
        buildOffscreen(canvas, segs)
        drawnRef.current = segs
      } else {
        offRef.current = null
        drawnRef.current = []
      }
    })
    return unsub
  }, [buildOffscreen])

  // ── rAF loop + event listeners ────────────────────────────────────────────

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return

    // ── Resize ──
    const resize = () => {
      canvas.width  = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
      offRef.current = null
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas); resize()

    // ── Pan ──
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      dragRef.current = { x: e.clientX, y: e.clientY }
      canvas.style.cursor = 'grabbing'
    }
    const onMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return
      vtRef.current.tx += e.clientX - dragRef.current.x
      vtRef.current.ty += e.clientY - dragRef.current.y
      dragRef.current = { x: e.clientX, y: e.clientY }
    }
    const onMouseUp = () => {
      dragRef.current = null
      canvas.style.cursor = 'grab'
    }

    // ── Zoom centred on cursor ──
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect   = canvas.getBoundingClientRect()
      const cx     = e.clientX - rect.left
      const cy     = e.clientY - rect.top
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1
      const { scale, tx, ty } = vtRef.current
      const newScale = Math.min(50, Math.max(0.05, scale * factor))
      vtRef.current = {
        scale: newScale,
        tx: cx - (cx - tx) * (newScale / scale),
        ty: cy - (cy - ty) * (newScale / scale),
      }
    }

    // ── Double-click resets view ──
    const onDblClick = () => { vtRef.current = { scale: 1, tx: 0, ty: 0 } }

    canvas.addEventListener('mousedown',  onMouseDown)
    canvas.addEventListener('mousemove',  onMouseMove)
    window.addEventListener('mouseup',    onMouseUp)
    canvas.addEventListener('wheel',      onWheel, { passive: false })
    canvas.addEventListener('dblclick',   onDblClick)
    canvas.style.cursor = 'grab'

    // ── rAF loop ──
    const loop = (wall: number) => {
      const dt = Math.min((wall - lastWall.current) / 1000, 0.05)
      lastWall.current = wall

      const state = useMachineStore.getState()
      liveT.current = (liveT.current + dt) % state.maxT

      const ctx = canvas.getContext('2d')!
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = '#0a0a0d'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      const { scale: vs, tx, ty } = vtRef.current

      // Rebuild offscreen if canvas was resized
      if (drawnRef.current.length > 0 &&
          (!offRef.current ||
           offRef.current.width  !== canvas.width ||
           offRef.current.height !== canvas.height)) {
        buildOffscreen(canvas, drawnRef.current as PathSegment[])
      }

      // Blit trail with view transform
      if (offRef.current &&
          offRef.current.width  === canvas.width &&
          offRef.current.height === canvas.height) {
        ctx.save()
        ctx.setTransform(vs, 0, 0, vs, tx, ty)
        ctx.drawImage(offRef.current, 0, 0)
        ctx.restore()
      }

      // Live dot — transform canvas-space position by view transform
      const { nodes, edges } = state.serialize()
      const penResult = evalAtTime(nodes, edges, liveT.current)
      const dotPos    = penResult ?? evalPositionAtTime(nodes, edges, liveT.current)
      const fit = (canvas as HTMLCanvasElement & { _fit?: number[] })._fit
      if (dotPos && fit) {
        const [fscale, ox, oy] = fit
        const cx = dotPos[0] * fscale + ox
        const cy = dotPos[1] * fscale + oy
        const dx = cx * vs + tx
        const dy = cy * vs + ty
        const { color: penColor } = getPenSettings(state)
        ctx.save()
        ctx.beginPath()
        ctx.arc(dx, dy, 4, 0, Math.PI * 2)
        if (penResult) {
          ctx.fillStyle = penColor
          ctx.fill()
          ctx.strokeStyle = '#fff'
          ctx.lineWidth = 1
          ctx.stroke()
        } else {
          ctx.strokeStyle = penColor + '70'
          ctx.lineWidth = 1.5
          ctx.stroke()
        }
        ctx.restore()
      }

      // Computing indicator (always in screen space, unaffected by view)
      if (state.isComputing) {
        ctx.save()
        ctx.fillStyle = '#6366f180'
        ctx.font = '10px monospace'
        ctx.fillText('computing…', 8, canvas.height - 10)
        ctx.restore()
      }

      rafId.current = requestAnimationFrame(loop)
    }

    lastWall.current = performance.now()
    rafId.current = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(rafId.current)
      ro.disconnect()
      canvas.removeEventListener('mousedown', onMouseDown)
      canvas.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup',   onMouseUp)
      canvas.removeEventListener('wheel',     onWheel)
      canvas.removeEventListener('dblclick',  onDblClick)
    }
  }, [buildOffscreen])

  return <canvas ref={canvasRef} className="w-full h-full block" />
}
