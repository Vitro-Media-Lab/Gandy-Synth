import { useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react'
import { useLinkageStore } from '@/store/useLinkageStore'
import { solveNodePositions, isPenDown, distToSegment } from '@/utils/kinematics'
import type { Crank, Rod } from '@/utils/kinematics'

export interface LinkageCanvasHandle {
  seekAngles: (t: number) => void
  seekTo:     (t: number) => void
  getSimTime: () => number
}

const SEL_COLOR  = '#6366f1'
const ROD_COLOR  = '#5a5a7a'
const PIN_COLOR  = '#c0c0d0'
const DOT_R      = 6
const HIT_CENTER = 14
const HIT_RIM    = 12
const HIT_ROD    = 10

type Trail = ([number, number] | null)[]

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI)
}

interface Props { trailRef: React.MutableRefObject<Trail> }

export const LinkageCanvas = forwardRef<LinkageCanvasHandle, Props>(
  function LinkageCanvas({ trailRef }, ref) {
    const canvasRef    = useRef<HTMLCanvasElement>(null)
    const angles       = useRef(new Map<string, number>())
    const nodePos      = useRef(new Map<string, [number, number]>())
    const simTime      = useRef(0)
    const lastWall     = useRef(0)
    const rafId        = useRef(0)
    const lastTrailLen = useRef(0)
    const offscreen    = useRef<HTMLCanvasElement | null>(null)

    const dragRef = useRef<{
      type: 'crank-center' | 'crank-rim'
      id: string
      startMouse: [number, number]
      startVal:   [number, number] | number
    } | null>(null)

    // ── Helpers ───────────────────────────────────────────────────────────────

    function setAnglesAt(t: number) {
      const { cranks, driveSpeed } = useLinkageStore.getState()
      for (const c of cranks) {
        if (c.gearRatio !== 0)
          angles.current.set(c.id, c.phase + c.gearRatio * driveSpeed * t)
      }
    }

    function solve(cranks: Crank[], rods: Rod[]) {
      nodePos.current = solveNodePositions(cranks, rods, angles.current, nodePos.current)
    }

    function clearOffscreen() {
      trailRef.current     = []
      lastTrailLen.current = 0
      const off = offscreen.current
      if (off) off.getContext('2d')?.clearRect(0, 0, off.width, off.height)
    }

    function drawTrailToOffscreen(trail: Trail, color: string, fromIdx = 0) {
      const canvas = canvasRef.current; if (!canvas) return
      let off = offscreen.current
      if (!off || off.width !== canvas.width || off.height !== canvas.height) {
        off = document.createElement('canvas')
        off.width = canvas.width; off.height = canvas.height
        offscreen.current = off
      }
      const ctx = off.getContext('2d')!
      ctx.strokeStyle = color; ctx.lineWidth = 1
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.85

      const start = Math.max(fromIdx - 1, 0)
      let inPath = false
      for (let i = start; i < trail.length; i++) {
        const pt = trail[i]
        if (pt === null) { if (inPath) { ctx.stroke(); inPath = false } ; continue }
        if (!inPath) { ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); inPath = true }
        else ctx.lineTo(pt[0], pt[1])
      }
      if (inPath) ctx.stroke()
    }

    // ── Imperative handle ─────────────────────────────────────────────────────

    useImperativeHandle(ref, () => ({
      seekAngles(t) {
        simTime.current = Math.max(0, t)
        setAnglesAt(simTime.current)
        const { cranks, rods } = useLinkageStore.getState()
        nodePos.current = new Map()   // force fresh solve — don't warm-start from a different time
        solve(cranks, rods)
        clearOffscreen()
      },

      seekTo(t) {
        const { cranks, rods, pen, driveSpeed } = useLinkageStore.getState()
        const prevTime = simTime.current

        offscreen.current    = null
        trailRef.current     = []
        lastTrailLen.current = 0
        if (!pen || t <= 0) return

        const sampleRate = Math.min(300, Math.max(60, 120_000 / t))
        const step = 1 / sampleRate
        const newTrail: Trail = []
        const a = new Map<string, number>()
        let localPos = new Map<string, [number, number]>()
        let lastNull = true

        for (let time = 0; time <= t + step * 0.5; time += step) {
          for (const c of cranks)
            if (c.gearRatio !== 0) a.set(c.id, c.phase + c.gearRatio * driveSpeed * time)

          localPos = solveNodePositions(cranks, rods, a, localPos)

          const penPos = localPos.get(pen.crankId)
          if (!penPos) { if (!lastNull) { newTrail.push(null); lastNull = true } ; continue }

          if (isPenDown(pen, cranks, a)) {
            newTrail.push([penPos[0], penPos[1]])
            lastNull = false
          } else {
            if (!lastNull) { newTrail.push(null); lastNull = true }
          }
        }

        trailRef.current = newTrail
        drawTrailToOffscreen(newTrail, pen.color)
        lastTrailLen.current = newTrail.length

        // Restore the machine to where it was before the seek
        setAnglesAt(prevTime)
        simTime.current = prevTime
        solve(cranks, rods)
      },

      getSimTime() { return simTime.current },
    }), [trailRef])

    // ── Init angles ───────────────────────────────────────────────────────────

    useEffect(() => {
      const { cranks } = useLinkageStore.getState()
      cranks.forEach((c) => {
        if (c.gearRatio !== 0 && !angles.current.has(c.id))
          angles.current.set(c.id, c.phase)
      })
    })

    const clearVersion = useLinkageStore((s) => s.clearVersion)
    useEffect(() => {
      clearOffscreen(); simTime.current = 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clearVersion])

    // ── Draw ──────────────────────────────────────────────────────────────────

    const redraw = useCallback((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d'); if (!ctx) return
      const { cranks, rods, belts, pen, selectedId } = useLinkageStore.getState()
      const W = canvas.width, H = canvas.height
      const np = nodePos.current

      let off = offscreen.current
      if (!off || off.width !== W || off.height !== H) {
        off = document.createElement('canvas')
        off.width = W; off.height = H
        offscreen.current = off; lastTrailLen.current = 0
      }
      const trail = trailRef.current
      if (trail.length > lastTrailLen.current) {
        drawTrailToOffscreen(trail, pen?.color ?? '#f5c842', lastTrailLen.current)
        lastTrailLen.current = trail.length
      }

      ctx.clearRect(0, 0, W, H)
      ctx.fillStyle = '#0a0a0d'; ctx.fillRect(0, 0, W, H)
      ctx.drawImage(off, 0, 0)

      // Belts
      for (const belt of belts) {
        const from = cranks.find((c) => c.id === belt.fromId)
        const to   = cranks.find((c) => c.id === belt.toId)
        if (!from || !to) continue
        const dx = to.x - from.x, dy = to.y - from.y
        const dist = Math.hypot(dx, dy) || 1
        const nx = -dy / dist, ny = dx / dist
        ctx.save()
        ctx.setLineDash([6, 4])
        ctx.strokeStyle = belt.crossed ? '#a855f7' : '#92400e'
        ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6
        ctx.beginPath()
        ctx.moveTo(from.x + nx * from.radius, from.y + ny * from.radius)
        ctx.lineTo(to.x   + nx * to.radius,   to.y   + ny * to.radius)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(from.x - nx * from.radius, from.y - ny * from.radius)
        ctx.lineTo(belt.crossed ? to.x + nx * to.radius : to.x - nx * to.radius,
                   belt.crossed ? to.y + ny * to.radius : to.y - ny * to.radius)
        ctx.stroke()
        ctx.restore()
      }

      // Rods — drawn between the two crank pins they connect
      for (const rod of rods) {
        const pa = np.get(rod.aId)
        const pb = np.get(rod.bId)
        if (!pa || !pb) continue
        const sel = selectedId === rod.id
        ctx.save()
        ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1])
        ctx.strokeStyle = sel ? SEL_COLOR : ROD_COLOR
        ctx.lineWidth = sel ? 3 : 2; ctx.stroke()
        ctx.restore()
      }

      // Cranks
      for (const crank of cranks) {
        const pinPos = np.get(crank.id)
        if (!pinPos) continue
        const [px, py] = pinPos
        const sel = selectedId === crank.id
        const passive = crank.gearRatio === 0

        if (crank.cam?.type === 'lift') {
          const seg = (2 * Math.PI) / crank.cam.lobes
          ctx.save(); ctx.strokeStyle = '#f87171'; ctx.lineWidth = 3; ctx.globalAlpha = 0.35
          for (let l = 0; l < crank.cam.lobes; l++) {
            const sa = crank.cam.phase + l * seg
            ctx.beginPath(); ctx.arc(crank.x, crank.y, crank.radius + 6, sa, sa + crank.cam.dutyCycle * seg)
            ctx.stroke()
          }
          ctx.restore()
        }

        ctx.save()
        // Orbit circle
        circle(ctx, crank.x, crank.y, crank.radius)
        ctx.strokeStyle = sel ? SEL_COLOR : crank.color
        ctx.lineWidth = sel ? 2 : 1.5
        ctx.globalAlpha = passive ? 0.25 : 0.4
        ctx.stroke(); ctx.globalAlpha = 1
        // Arm
        ctx.beginPath(); ctx.moveTo(crank.x, crank.y); ctx.lineTo(px, py)
        ctx.strokeStyle = sel ? SEL_COLOR : (passive ? '#555' : '#777'); ctx.lineWidth = 2; ctx.stroke()
        // Pivot dot
        circle(ctx, crank.x, crank.y, 5)
        ctx.fillStyle = passive ? '#666' : (sel ? SEL_COLOR : '#bbb'); ctx.fill()
        // Pin dot
        circle(ctx, px, py, DOT_R)
        ctx.fillStyle = sel ? SEL_COLOR : PIN_COLOR; ctx.fill()
        ctx.restore()
      }

      // Pen dot
      if (pen) {
        const penPos = np.get(pen.crankId)
        if (penPos) {
          const [px, py] = penPos
          const sel  = selectedId === 'pen'
          const down = isPenDown(pen, cranks, angles.current)
          ctx.save()
          circle(ctx, px, py, sel ? 8 : 6)
          ctx.fillStyle = down ? pen.color : '#333'
          ctx.fill()
          ctx.strokeStyle = sel ? SEL_COLOR : (down ? '#fff' : '#555')
          ctx.lineWidth = 1.5; ctx.stroke()
          ctx.restore()
        }
      }
    }, [trailRef])

    // ── rAF loop ──────────────────────────────────────────────────────────────

    useEffect(() => {
      const canvas = canvasRef.current; if (!canvas) return
      const resize = () => {
        canvas.width  = canvas.offsetWidth
        canvas.height = canvas.offsetHeight
        lastTrailLen.current = 0; offscreen.current = null
      }
      const ro = new ResizeObserver(resize)
      ro.observe(canvas); resize()

      const loop = (wall: number) => {
        const dt = Math.min((wall - lastWall.current) / 1000, 0.05)
        lastWall.current = wall
        const { cranks, rods, pen, isRunning } = useLinkageStore.getState()

        if (isRunning) {
          simTime.current += dt
          setAnglesAt(simTime.current)
        }

        solve(cranks, rods)

        if (isRunning && pen) {
          const penPos = nodePos.current.get(pen.crankId)
          if (penPos) {
            if (isPenDown(pen, cranks, angles.current)) {
              trailRef.current.push([penPos[0], penPos[1]])
            } else {
              const last = trailRef.current[trailRef.current.length - 1]
              if (last !== null && trailRef.current.length > 0) trailRef.current.push(null)
            }
            if (trailRef.current.length > 300_000) {
              trailRef.current = trailRef.current.slice(-225_000)
              lastTrailLen.current = 0; offscreen.current = null
            }
          }
        }

        redraw(canvas)
        rafId.current = requestAnimationFrame(loop)
      }

      lastWall.current = performance.now()
      rafId.current = requestAnimationFrame(loop)
      return () => { cancelAnimationFrame(rafId.current); ro.disconnect() }
    }, [redraw, trailRef])

    // ── Mouse ─────────────────────────────────────────────────────────────────

    const canvasXY = (e: React.MouseEvent): [number, number] => {
      const r = canvasRef.current!.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
      const [mx, my] = canvasXY(e)
      const { cranks, rods, pen, selectNode } = useLinkageStore.getState()
      const np = nodePos.current

      // Pen dot (checked before anything else)
      if (pen) {
        const pp = np.get(pen.crankId)
        if (pp && Math.hypot(mx - pp[0], my - pp[1]) < DOT_R + 6) {
          selectNode('pen'); return
        }
      }

      // Crank center / pivot dot
      for (const crank of cranks) {
        if (Math.hypot(mx - crank.x, my - crank.y) < HIT_CENTER) {
          selectNode(crank.id)
          dragRef.current = { type: 'crank-center', id: crank.id, startMouse: [mx, my], startVal: [crank.x, crank.y] }
          return
        }
      }

      // Rods
      for (const rod of rods) {
        const pa = np.get(rod.aId), pb = np.get(rod.bId)
        if (!pa || !pb) continue
        if (distToSegment(mx, my, pa[0], pa[1], pb[0], pb[1]) < HIT_ROD) {
          selectNode(rod.id); return
        }
      }

      // Crank rim (drag-resize only, no selection)
      for (const crank of cranks) {
        const dc = Math.hypot(mx - crank.x, my - crank.y)
        if (Math.abs(dc - crank.radius) < HIT_RIM) {
          dragRef.current = { type: 'crank-rim', id: crank.id, startMouse: [mx, my], startVal: crank.radius }
          return
        }
      }

      selectNode(null)
    }, [])

    const handleMouseMove = useCallback((e: React.MouseEvent) => {
      const d = dragRef.current; if (!d) return
      const [mx, my] = canvasXY(e)
      const { updateCrank, cranks } = useLinkageStore.getState()

      if (d.type === 'crank-center') {
        const [ox, oy] = d.startVal as [number, number]
        const [smx, smy] = d.startMouse
        const self = cranks.find((c) => c.id === d.id); if (!self) return
        let nx = ox + mx - smx, ny = oy + my - smy
        for (const other of cranks) {
          if (other.id === d.id) continue
          const minD = self.radius + other.radius + 20
          const dist = Math.hypot(nx - other.x, ny - other.y)
          if (dist < minD && dist > 0) {
            const ang = Math.atan2(ny - other.y, nx - other.x)
            nx = other.x + minD * Math.cos(ang)
            ny = other.y + minD * Math.sin(ang)
          }
        }
        updateCrank(d.id, { x: nx, y: ny })
      }

      if (d.type === 'crank-rim') {
        const self = cranks.find((c) => c.id === d.id); if (!self) return
        let newR = Math.max(10, Math.hypot(mx - self.x, my - self.y))
        for (const other of cranks) {
          if (other.id === d.id) continue
          const centerDist = Math.hypot(self.x - other.x, self.y - other.y)
          newR = Math.min(newR, Math.max(10, centerDist - other.radius - 20))
        }
        updateCrank(d.id, { radius: newR })
      }
    }, [])

    const handleMouseUp = useCallback(() => { dragRef.current = null }, [])

    return (
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
    )
  }
)
