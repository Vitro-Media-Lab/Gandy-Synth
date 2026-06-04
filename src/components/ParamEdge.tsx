import {
  type EdgeProps,
  EdgeLabelRenderer,
  getBezierPath,
  BaseEdge,
} from '@xyflow/react'
import { useMachineStore } from '@/store/useMachineStore'

type Component = 'mag' | 'x' | 'y'
const CYCLE: Component[] = ['mag', 'x', 'y']
const LABEL: Record<Component, string> = { mag: 'MAG', x: 'X', y: 'Y' }

export function ParamEdge({
  id,
  sourceX, sourceY, sourcePosition,
  targetX, targetY, targetPosition,
  sourceHandleId,
  data,
}: EdgeProps) {
  const updateEdgeData = useMachineStore((s) => s.updateEdgeData)

  // param → param: both handles start with 'p:' — just sync the value, no component needed
  const isValueSync = sourceHandleId?.startsWith('p:') ?? false
  const component = (data?.component as Component) ?? 'mag'

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX, sourceY, sourcePosition,
    targetX, targetY, targetPosition,
  })

  const cycleComponent = (e: React.MouseEvent) => {
    e.stopPropagation()
    const next = CYCLE[(CYCLE.indexOf(component) + 1) % CYCLE.length]
    updateEdgeData(id, { component: next })
  }

  return (
    <>
      <BaseEdge
        path={edgePath}
        style={{
          stroke: isValueSync ? '#3b82f6' : '#a855f7',
          strokeWidth: 1.5,
          strokeDasharray: '4 3',
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          className="nodrag nopan"
          onClick={isValueSync ? undefined : cycleComponent}
        >
          <span
            className={`text-[7px] font-mono rounded px-1 py-px border select-none leading-none ${
              isValueSync
                ? 'bg-blue-950 border-blue-800 text-blue-400'
                : 'bg-purple-950 border-purple-800 text-purple-400 cursor-pointer hover:border-purple-500'
            }`}
          >
            {isValueSync ? '=' : LABEL[component]}
          </span>
        </div>
      </EdgeLabelRenderer>
    </>
  )
}
