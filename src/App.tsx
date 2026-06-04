import { ReactFlowProvider } from '@xyflow/react'
import { Toolbar }         from '@/components/Toolbar'
import { PreviewCanvas }   from '@/components/PreviewCanvas'
import { NodeWorkspace }   from '@/components/NodeWorkspace'
import { triggerPreview, useMachineStore } from '@/store/useMachineStore'
import { generateFormula } from '@/utils/formulaGen'
import { useAudioEngine } from '@/audio/useAudioEngine'
import { useEffect, useState, useCallback } from 'react'

function FormulaBar() {
  const nodes   = useMachineStore(s => s.nodes)
  const edges   = useMachineStore(s => s.edges)
  const formula = generateFormula(nodes, edges)
  const [copied, setCopied] = useState(false)

  const copy = useCallback(() => {
    if (!formula) return
    navigator.clipboard.writeText(formula)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [formula])

  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 border-b border-neutral-800 cursor-pointer group"
      onClick={copy}
      title="Click to copy formula"
    >
      <span className="text-[9px] uppercase tracking-widest text-neutral-600 shrink-0">
        Preview:
      </span>
      <span className="text-[9px] font-mono text-neutral-500 group-hover:text-neutral-400 truncate flex-1 transition-colors">
        {formula || '—'}
      </span>
      {copied && (
        <span className="text-[9px] text-indigo-400 shrink-0">copied</span>
      )}
    </div>
  )
}

export default function App() {
  useAudioEngine()
  // Seed the initial preview on mount
  useEffect(() => { triggerPreview() }, [])

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden bg-[#0a0a0d]">
      <Toolbar />
      <div className="flex flex-1 min-h-0">
        {/* Left: preview canvas */}
        <div className="w-1/2 min-w-[280px] border-r border-neutral-800 flex flex-col bg-[#0a0a0d]">
          <FormulaBar />
          <div className="flex-1 min-h-0">
            <PreviewCanvas />
          </div>
        </div>

        {/* Right: ReactFlow node workspace */}
        <div className="flex-1 min-w-0">
          <ReactFlowProvider>
            <NodeWorkspace />
          </ReactFlowProvider>
        </div>
      </div>
    </div>
  )
}
