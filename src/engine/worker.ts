import { computePath } from './evaluate'
import type { WorkerRequest, WorkerResponse } from './types'

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { requestId, nodes, edges, steps, maxT } = e.data
  const paths = computePath(nodes, edges, steps, maxT)
  const response: WorkerResponse = { requestId, paths }
  ;(self as DedicatedWorkerGlobalScope).postMessage(response)
}
