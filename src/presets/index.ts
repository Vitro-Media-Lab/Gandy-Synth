export interface Preset {
  name: string
  data: object
}

export const PRESETS: Preset[] = [
  {
    name: 'Lissajous',
    data: {
      v: 1, maxT: 75.398, steps: 50000,
      nodes: [
        { id: 'signal-1', type: 'signal', position: { x: 40,  y: 60  }, data: { waveform: 'sine', amplitude: 110, frequency: 1.5, phase: 0,  angle: 0,  damping: 0 }, dragHandle: '.drag-handle' },
        { id: 'signal-2', type: 'signal', position: { x: 560, y: 60  }, data: { waveform: 'sine', amplitude: 90,  frequency: 2,   phase: 45, angle: 90, damping: 0 }, dragHandle: '.drag-handle' },
        { id: 'output-1', type: 'pen-output', position: { x: 250, y: 400 }, data: { color: '#f5c842', strokeWidth: 1, opacity: 0.9, originX: 0, originY: 0 }, dragHandle: '.drag-handle' },
      ],
      edges: [
        { id: 'e1', source: 'signal-1', sourceHandle: 'out', target: 'output-1', targetHandle: 'in' },
        { id: 'e2', source: 'signal-2', sourceHandle: 'out', target: 'output-1', targetHandle: 'in' },
      ],
    },
  },

  {
    name: 'Triskelion',
    data: {
      v: 1, maxT: 157.08, steps: 250000,
      nodes: [
        { id: 'breath-lfo',   type: 'signal',    position: { x: 300, y: 0   }, data: { waveform: 'sine', amplitude: 35,  frequency: 0.015, phase: 0,   angle: 0, damping: 0 }, dragHandle: '.drag-handle' },
        { id: 'master-crank', type: 'rod',        position: { x: 300, y: 150 }, data: { length: 140, speed: 1,  phase: 0   }, dragHandle: '.drag-handle' },
        { id: 'arm-blue',     type: 'rod',        position: { x: 100, y: 300 }, data: { length: 110, speed: -2, phase: 0   }, dragHandle: '.drag-handle' },
        { id: 'table-blue',   type: 'turntable',  position: { x: 100, y: 450 }, data: { rotationSpeed: 0.004, translateX: 0, translateY: 0 }, dragHandle: '.drag-handle' },
        { id: 'pen-blue',     type: 'pen-output', position: { x: 100, y: 600 }, data: { color: '#2da0cf', strokeWidth: 0.8, opacity: 0.6, originX: 0, originY: 0 }, dragHandle: '.drag-handle' },
        { id: 'arm-pink',     type: 'rod',        position: { x: 300, y: 300 }, data: { length: 110, speed: -2, phase: 120 }, dragHandle: '.drag-handle' },
        { id: 'table-pink',   type: 'turntable',  position: { x: 300, y: 450 }, data: { rotationSpeed: 0.004, translateX: 0, translateY: 0 }, dragHandle: '.drag-handle' },
        { id: 'pen-pink',     type: 'pen-output', position: { x: 300, y: 600 }, data: { color: '#f06292', strokeWidth: 0.8, opacity: 0.6, originX: 0, originY: 0 }, dragHandle: '.drag-handle' },
        { id: 'arm-orange',   type: 'rod',        position: { x: 500, y: 300 }, data: { length: 110, speed: -2, phase: 240 }, dragHandle: '.drag-handle' },
        { id: 'table-orange', type: 'turntable',  position: { x: 500, y: 450 }, data: { rotationSpeed: 0.004, translateX: 0, translateY: 0 }, dragHandle: '.drag-handle' },
        { id: 'pen-orange',   type: 'pen-output', position: { x: 500, y: 600 }, data: { color: '#f28500', strokeWidth: 0.8, opacity: 0.6, originX: 0, originY: 0 }, dragHandle: '.drag-handle' },
        { id: 'texture-osc',  type: 'signal',     position: { x: 700, y: 300 }, data: { waveform: 'sine', amplitude: 1, frequency: 12, phase: 0, angle: 0, damping: 0 }, dragHandle: '.drag-handle' },
        { id: 'texture-cam',  type: 'cam',        position: { x: 700, y: 450 }, data: { frequency: 12.1, dutyCycle: 0.7, phase: 0 }, dragHandle: '.drag-handle' },
      ],
      edges: [
        { id: 'e-breath',   source: 'breath-lfo',   sourceHandle: 'out',             target: 'master-crank', targetHandle: 'p:length',         type: 'param-edge', data: { component: 'mag' } },
        { id: 'e-mb',       source: 'master-crank', sourceHandle: 'out',             target: 'arm-blue',     targetHandle: 'in' },
        { id: 'e-ab-tb',    source: 'arm-blue',     sourceHandle: 'out',             target: 'table-blue',   targetHandle: 'in' },
        { id: 'e-tb-pb',    source: 'table-blue',   sourceHandle: 'out',             target: 'pen-blue',     targetHandle: 'in' },
        { id: 'e-mp',       source: 'master-crank', sourceHandle: 'out',             target: 'arm-pink',     targetHandle: 'in' },
        { id: 'e-ap-tp',    source: 'arm-pink',     sourceHandle: 'out',             target: 'table-pink',   targetHandle: 'in' },
        { id: 'e-tp-pp',    source: 'table-pink',   sourceHandle: 'out',             target: 'pen-pink',     targetHandle: 'in' },
        { id: 'e-mo',       source: 'master-crank', sourceHandle: 'out',             target: 'arm-orange',   targetHandle: 'in' },
        { id: 'e-ao-to',    source: 'arm-orange',   sourceHandle: 'out',             target: 'table-orange', targetHandle: 'in' },
        { id: 'e-to-po',    source: 'table-orange', sourceHandle: 'out',             target: 'pen-orange',   targetHandle: 'in' },
        { id: 'p-sync-1',   source: 'table-blue',   sourceHandle: 'p:rotationSpeed', target: 'table-pink',   targetHandle: 'p:rotationSpeed',  type: 'param-edge', data: { component: 'mag' } },
        { id: 'p-sync-2',   source: 'table-blue',   sourceHandle: 'p:rotationSpeed', target: 'table-orange', targetHandle: 'p:rotationSpeed',  type: 'param-edge', data: { component: 'mag' } },
        { id: 'e-cam-in',   source: 'texture-osc',  sourceHandle: 'out',             target: 'texture-cam',  targetHandle: 'in' },
        { id: 'p-cam-gate', source: 'texture-cam',  sourceHandle: 'out',             target: 'pen-orange',   targetHandle: 'p:opacity',        type: 'param-edge', data: { component: 'mag' } },
      ],
    },
  },

  {
    name: 'Slow Bloom',
    data: {
      v: 1, maxT: 1256.6, steps: 250000,
      nodes: [
        { id: 'fast-lobe-x',  type: 'signal',     position: { x: 100, y: 50  }, data: { waveform: 'sine', amplitude: 200, frequency: 2.002, phase: 0,  angle: 0,  damping: 0 }, dragHandle: '.drag-handle' },
        { id: 'slow-sweep-y', type: 'signal',     position: { x: 100, y: 200 }, data: { waveform: 'sine', amplitude: 180, frequency: 1,     phase: 90, angle: 90, damping: 0 }, dragHandle: '.drag-handle' },
        { id: 'blob-table',   type: 'turntable',  position: { x: 100, y: 350 }, data: { rotationSpeed: 0.003, translateX: 0, translateY: 0 }, dragHandle: '.drag-handle' },
        { id: 'pen-pink',     type: 'pen-output', position: { x: 100, y: 500 }, data: { color: '#f06292', strokeWidth: 0.8, opacity: 0.5, originX: 0, originY: 0 }, dragHandle: '.drag-handle' },
      ],
      edges: [
        { id: 'e-x-table',   source: 'fast-lobe-x',  sourceHandle: 'out', target: 'blob-table', targetHandle: 'in' },
        { id: 'e-y-table',   source: 'slow-sweep-y', sourceHandle: 'out', target: 'blob-table', targetHandle: 'in' },
        { id: 'e-table-pen', source: 'blob-table',   sourceHandle: 'out', target: 'pen-pink',   targetHandle: 'in' },
      ],
    },
  },

  {
    name: 'Twisted Torus',
    data: {
      v: 1, maxT: 628.3, steps: 200000,
      nodes: [
        { id: 'orbit-base',     type: 'rod',        position: { x: 100, y: 50  }, data: { length: 130, speed: 1,    phase: 0  }, dragHandle: '.drag-handle' },
        { id: 'pole-generator', type: 'rod',        position: { x: 100, y: 200 }, data: { length: 95,  speed: 3,    phase: 0  }, dragHandle: '.drag-handle' },
        { id: 'blob-morph',     type: 'rod',        position: { x: 100, y: 350 }, data: { length: 35,  speed: 0,    phase: 45 }, dragHandle: '.drag-handle' },
        { id: 'turntable',      type: 'turntable',  position: { x: 100, y: 500 }, data: { rotationSpeed: 0.003, translateX: 0, translateY: 0 }, dragHandle: '.drag-handle' },
        { id: 'pen',            type: 'pen-output', position: { x: 100, y: 650 }, data: { color: '#2da0cf', strokeWidth: 0.6, opacity: 0.5, originX: 0, originY: 0 }, dragHandle: '.drag-handle' },
      ],
      edges: [
        { id: 'e1', source: 'orbit-base',     sourceHandle: 'out', target: 'pole-generator', targetHandle: 'in' },
        { id: 'e2', source: 'pole-generator', sourceHandle: 'out', target: 'blob-morph',     targetHandle: 'in' },
        { id: 'e3', source: 'blob-morph',     sourceHandle: 'out', target: 'turntable',      targetHandle: 'in' },
        { id: 'e4', source: 'turntable',      sourceHandle: 'out', target: 'pen',            targetHandle: 'in' },
      ],
    },
  },
]
