/**
 * svgExport.ts — Converts computed layer paths to a plotter-ready SVG string.
 *
 * Coordinate mapping:
 *   Math space:   [-1, 1] × [-1, 1]  (Y-up, origin at centre)
 *   SVG space:    [0, svgSize] × [0, svgSize]  (Y-down, standard SVG)
 *
 * The SVG contains no fill background (transparent) so it can be sent
 * directly to a pen plotter driver as-is.
 */

import type { Layer, LayerTransform } from '@/store/usePlotterStore'
import type { Point2D } from './epicycleEngine'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ComputedLayer {
  layer: Layer
  paths: Point2D[][]   // array of polylines (one per harmonograph curve or envelope line)
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function transformToSVGAttr(t: LayerTransform, halfSize: number): string {
  const tx = halfSize + t.x * halfSize
  const ty = halfSize - t.y * halfSize   // Y-flip: math Y-up → SVG Y-down
  return `translate(${tx.toFixed(4)},${ty.toFixed(4)}) rotate(${(-t.rotation).toFixed(4)}) scale(${t.scale.toFixed(6)},${(-t.scale).toFixed(6)})`
  //   negate Y-scale component to account for SVG's inverted Y axis within this group
}

function polylineToPathD(poly: Point2D[], scale: number): string {
  if (poly.length < 2) return ''
  const [x0, y0] = poly[0]
  let d = `M ${(x0 * scale).toFixed(3)},${(y0 * scale).toFixed(3)}`
  for (let i = 1; i < poly.length; i++) {
    const [xi, yi] = poly[i]
    d += ` L ${(xi * scale).toFixed(3)},${(yi * scale).toFixed(3)}`
  }
  return d
}

// ─── Main export function ─────────────────────────────────────────────────────

/**
 * @param computedLayers  Pairs of (layer metadata, computed polylines)
 * @param svgSizeMm       Output document size in mm (square)
 * @param penWidthMm      Stroke width for the plotter pen
 */
export function generateSVG(
  computedLayers: ComputedLayer[],
  svgSizeMm:      number = 210,
  penWidthMm:     number = 0.3,
): string {
  const halfSize  = svgSizeMm / 2
  const pathScale = halfSize   // maps [-1,1] math units → [0, svgSize/2] SVG units

  const groups = computedLayers
    .filter((cl) => cl.layer.visible && cl.paths.length > 0)
    .map(({ layer, paths }) => {
      const transform = transformToSVGAttr(layer.transform, halfSize)

      const pathElements = paths
        .map((poly) => {
          const d = polylineToPathD(poly, pathScale)
          return d ? `    <path d="${d}" />` : null
        })
        .filter(Boolean)
        .join('\n')

      return `  <g id="${layer.id}" transform="${transform}"
     fill="none" stroke="${layer.color}"
     stroke-width="${penWidthMm.toFixed(4)}"
     stroke-linecap="round" stroke-linejoin="round">
${pathElements}
  </g>`
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="${svgSizeMm}mm" height="${svgSizeMm}mm"
     viewBox="0 0 ${svgSizeMm} ${svgSizeMm}">
${groups}
</svg>`
}

// ─── Download helper ──────────────────────────────────────────────────────────

export function downloadSVG(svgString: string, filename: string): void {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
