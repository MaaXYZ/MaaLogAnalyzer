import { describe, expect, it } from 'vitest'
import {
  EXECUTION_VISUAL_MIN_COMPLETED_NODES,
  decideExecutionVisualMode,
  type ExecutionLayoutNodeSample,
} from '../executionLayoutMode'

const sample = (completed: boolean, hasStableFrame: boolean): ExecutionLayoutNodeSample => ({
  completed,
  hasStableFrame,
})

describe('decideExecutionVisualMode', () => {
  it('stays undecided until enough completed nodes have stable frames data', () => {
    expect(
      decideExecutionVisualMode(
        Array.from({ length: EXECUTION_VISUAL_MIN_COMPLETED_NODES - 1 }, () => sample(true, true)),
      ),
    ).toBeNull()
    expect(decideExecutionVisualMode([sample(true, true), sample(false, true)])).toBeNull()
  })

  it('switches to visual mode at half coverage over the first completed window', () => {
    const samples = [
      sample(true, true),
      sample(true, true),
      sample(true, false),
      sample(true, false),
      sample(true, false),
      sample(true, false),
      sample(true, true),
      sample(true, true),
    ]
    expect(decideExecutionVisualMode(samples)).toBe(true)
  })

  it('keeps sparse mode when stable frames stay below half coverage', () => {
    const samples = Array.from({ length: 8 }, (_, index) => sample(true, index < 3))
    expect(decideExecutionVisualMode(samples)).toBe(false)
  })

  it('requires at least two frames even at full coverage of a single completed node', () => {
    const samples = [
      sample(true, true),
      ...Array.from({ length: 6 }, () => sample(true, false)),
      sample(false, true),
    ]
    expect(decideExecutionVisualMode(samples.slice(0, 7))).toBeNull()
    expect(
      decideExecutionVisualMode([
        ...Array.from({ length: 7 }, () => sample(true, false)),
        sample(true, true),
      ]),
    ).toBe(false)
  })

  it('decides from the first completed window, ignoring running and later nodes', () => {
    const firstSparse = [
      ...Array.from({ length: 8 }, () => sample(true, false)),
      ...Array.from({ length: 8 }, () => sample(true, true)),
    ]
    expect(decideExecutionVisualMode(firstSparse)).toBe(false)

    const firstVisual = [
      sample(true, true),
      sample(true, true),
      ...Array.from({ length: 2 }, () => sample(true, true)),
      ...Array.from({ length: 4 }, () => sample(true, false)),
      sample(false, true),
    ]
    expect(decideExecutionVisualMode(firstVisual)).toBe(true)
  })

  it('does not count completed nodes missing stable frames as visual evidence', () => {
    const samples = [
      ...Array.from({ length: 8 }, () => sample(true, true)),
      ...Array.from({ length: 20 }, () => sample(false, true)),
    ]
    expect(decideExecutionVisualMode(samples)).toBe(true)
    expect(
      decideExecutionVisualMode(Array.from({ length: 8 }, () => sample(false, true))),
    ).toBeNull()
  })
})
