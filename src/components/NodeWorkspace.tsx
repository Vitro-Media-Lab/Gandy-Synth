import { useCallback, useRef, useState, useEffect, useMemo } from 'react'
import {
  ReactFlow, Background, MiniMap, Controls,
  BackgroundVariant, useReactFlow,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import { nodeTypes }       from '@/nodes'
import { ParamEdge }       from '@/components/ParamEdge'

const edgeTypes = { 'param-edge': ParamEdge }
import { useMachineStore, triggerPreview } from '@/store/useMachineStore'
// @ts-ignore – Vite ?worker import
import EngineWorker from '@/engine/worker.ts?worker'
import type { WorkerRequest, WorkerResponse } from '@/engine/types'

// ─── Context menu for adding nodes ───────────────────────────────────────────

const NODE_MENU = [
  { type: 'rod',         label: 'Rod',           color: '#22d3ee' },
  { type: 'signal',      label: 'Signal',       color: '#6366f1' },
  { type: 'modifier',    label: 'Modifier',     color: '#f59e0b' },
  { type: 'turntable',   label: 'Turntable',    color: '#ea580c' },
  { type: 'cam',         label: 'Z-Axis Cam',   color: '#dc2626' },
  { type: 'pen-output',   label: 'Pen Output',   color: '#f59e0b' },
  { type: 'audio-output', label: 'Audio Output', color: '#10b981' },
]

interface CtxMenu { x: number; y: number; canvasPos: { x: number; y: number } }

// ─── Worker singleton ─────────────────────────────────────────────────────────

let worker: Worker | null = null
let reqId = 0

function getWorker() {
  if (!worker) worker = new EngineWorker()
  return worker
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NodeWorkspace() {
  const {
    nodes, edges,
    onNodesChange, onEdgesChange, onConnect,
    addNode,
    setFullPaths, setIsComputing, maxT, steps,
  } = useMachineStore()

  const [menu, setMenu] = useState<CtxMenu | null>(null)
  const rfWrapper = useRef<HTMLDivElement>(null)
  const pendingReqId = useRef<number>(-1)
  const { screenToFlowPosition } = useReactFlow()

  // ── Wire up the worker ────────────────────────────────────────────────────

  useEffect(() => {
    const w = getWorker()
    if (!w) return
    w.onmessage = (e: MessageEvent<WorkerResponse>) => {
      if (e.data.requestId !== pendingReqId.current) return
      setFullPaths(e.data.paths)
      setIsComputing(false)
    }
  }, [setFullPaths, setIsComputing])

  // Kick off a full worker computation (debounced via useEffect dep on store)
  const scheduleFullCompute = useCallback(() => {
    const store = useMachineStore.getState()
    const { nodes: sNodes, edges: sEdges } = store.serialize()
    const id = ++reqId
    pendingReqId.current = id
    setIsComputing(true)
    setFullPaths([])  // clear stale result
    const req: WorkerRequest = { requestId: id, nodes: sNodes, edges: sEdges, steps, maxT }
    const w = getWorker(); if (w) w.postMessage(req)
  }, [setIsComputing, setFullPaths, steps, maxT])

  // Stable key that changes only when sim-relevant state changes (not position).
  const simKey = useMemo(
    () => JSON.stringify(nodes.map(n => ({ id: n.id, type: n.type, data: n.data }))) +
          JSON.stringify(edges),
    [nodes, edges],
  )

  // Recompute only when sim state changes (debounced 400 ms). Dragging nodes
  // updates positions but not data/type/edges, so simKey stays stable.
  useEffect(() => {
    triggerPreview()
    const id = setTimeout(scheduleFullCompute, 400)
    return () => clearTimeout(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simKey, maxT, steps, scheduleFullCompute])

  // ── Context menu ──────────────────────────────────────────────────────────

  const onPaneContextMenu = useCallback((e: MouseEvent | React.MouseEvent) => {
    e.preventDefault()
    setMenu({
      x: e.clientX,
      y: e.clientY,
      canvasPos: screenToFlowPosition({ x: e.clientX, y: e.clientY }),
    })
  }, [screenToFlowPosition])

  const addAndClose = useCallback((type: string) => {
    if (!menu) return
    addNode(type, menu.canvasPos)
    setMenu(null)
    triggerPreview()
  }, [menu, addNode])

  const onEdgeDoubleClick = useCallback((_: React.MouseEvent, edge: Edge) => {
    onEdgesChange([{ id: edge.id, type: 'remove' }])
  }, [onEdgesChange])

  // Close context menu on click anywhere
  useEffect(() => {
    const close = () => setMenu(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [])

  return (
    <div ref={rfWrapper} className="w-full h-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onPaneContextMenu={onPaneContextMenu}
        onEdgeDoubleClick={onEdgeDoubleClick}
        connectionRadius={40}
        deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
        fitView
        fitViewOptions={{ padding: 0.6 }}
      >
        <Background variant={BackgroundVariant.Dots} color="#2a2a3a" gap={20} size={1} />
        <Controls style={{ background: '#13131f', border: '1px solid #27272a' }} />
        <MiniMap
          style={{ background: '#0a0a0d', border: '1px solid #27272a' }}
          nodeColor="#27272a"
          maskColor="#0a0a0d88"
        />
      </ReactFlow>

      {/* Keyboard hint */}
      <div className="absolute bottom-2 left-2 text-[9px] text-neutral-700 pointer-events-none select-none">
        Right-click to add nodes · Double-click edge to delete · Select + Delete/Backspace to remove
      </div>

      {/* Right-click context menu */}
      {menu && (
        <div
          style={{ top: menu.y, left: menu.x }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 bg-[#13131f] border border-neutral-700 rounded-lg shadow-2xl py-1 min-w-[140px]"
        >
          <div className="px-3 py-1 text-[9px] uppercase tracking-widest text-neutral-600">Add Node</div>
          {NODE_MENU.map((item) => (
            <button
              key={item.type}
              onClick={() => addAndClose(item.type)}
              className="w-full text-left px-3 py-1.5 text-[12px] text-neutral-300 hover:bg-neutral-800 flex items-center gap-2"
            >
              <div className="w-2 h-2 rounded-full shrink-0" style={{ background: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
