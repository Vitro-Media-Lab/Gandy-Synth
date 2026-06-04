// Active nodes
import { RodNode }         from './RodNode'
import { SignalNode }      from './SignalNode'
import { ModifierNode }    from './ModifierNode'
import { TurntableNode }   from './TurntableNode'
import { CamNode }         from './CamNode'
import { OutputNode }      from './OutputNode'
import { AudioOutputNode } from './AudioOutputNode'

// Deprecated — kept so saved presets still render
import { RotorNode }     from './RotorNode'
import { PendulumNode }  from './PendulumNode'
import { PhaseModNode }  from './PhaseModNode'
import { AmpModNode }    from './AmpModNode'

export const nodeTypes = {
  // Active
  rod:          RodNode,
  signal:       SignalNode,
  modifier:     ModifierNode,
  turntable:    TurntableNode,
  cam:          CamNode,
  'pen-output':   OutputNode,
  'audio-output': AudioOutputNode,
  // Deprecated (preset compatibility)
  rotor:        RotorNode,
  pendulum:     PendulumNode,
  'phase-mod':  PhaseModNode,
  'amp-mod':    AmpModNode,
}
