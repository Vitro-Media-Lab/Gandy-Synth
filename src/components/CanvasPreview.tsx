import { useRef, useEffect, useMemo } from 'react'
import { usePlotterStore } from '@/store/usePlotterStore'
import { generateEpicycle } from '@/utils/epicycleEngine'
import type { Point2D }     from '@/utils/epicycleEngine'

function draw(
  canvas:   HTMLCanvasElement,
  layers:   ReturnType<typeof usePlotterStore.getState>['layers'],
  allPaths: (Point2D[] | null)[],
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = canvas.width, H = canvas.height
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#0a0a0d'
  ctx.fillRect(0, 0, W, H)

  const cx        = W / 2
  const cy        = H / 2
  const viewScale = Math.min(W, H) * 0.44

  for (let li = 0; li < layers.length; li++) {
    const layer = layers[li]
    const poly  = allPaths[li]
    if (!layer.visible || !poly || poly.length < 2) continue

    const { x, y, rotation, scale } = layer.transform
    const rad = rotation * (Math.PI / 180)

    ctx.save()
    ctx.translate(cx + x * viewScale, cy - y * viewScale)
    ctx.rotate(rad)
    ctx.scale(scale, -scale)

    ctx.strokeStyle = layer.color
    ctx.lineWidth   = 1
    ctx.globalAlpha = 0.85
    ctx.lineCap     = 'round'
    ctx.lineJoin    = 'round'

    ctx.beginPath()
    ctx.moveTo(poly[0][0] * viewScale, poly[0][1] * viewScale)
    for (let i = 1; i < poly.length; i++) {
      ctx.lineTo(poly[i][0] * viewScale, poly[i][1] * viewScale)
    }
    ctx.stroke()

    ctx.restore()
  }
}

export function CanvasPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef   = useRef<HTMLDivElement>(null)

  const layers     = usePlotterStore((s) => s.layers)
  const resolution = usePlotterStore((s) => s.resolution)

  const allPaths = useMemo(
    () => layers.map((l) =>
      l.visible ? generateEpicycle(l.trackSettings, l.rotors, resolution) : null
    ),
    [layers, resolution]
  )

  useEffect(() => {
    const wrap = wrapRef.current
    const cvs  = canvasRef.current
    if (!wrap || !cvs) return

    const resize = () => {
      const { width, height } = wrap.getBoundingClientRect()
      if (cvs.width !== width || cvs.height !== height) {
        cvs.width  = width
        cvs.height = height
      }
      draw(cvs, layers, allPaths)
    }

    const ro = new ResizeObserver(resize)
    ro.observe(wrap)
    resize()
    return () => ro.disconnect()
  }, [layers, allPaths])

  useEffect(() => {
    const cvs = canvasRef.current
    if (cvs) draw(cvs, layers, allPaths)
  }, [allPaths, layers])

  return (
    <div ref={wrapRef} className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  )
}
