import { describe, expect, it } from 'vitest'
import type { UnifiedFlowItem } from '../../../../types'
import { foldableMissCount } from '../executionRecords'

const misses: UnifiedFlowItem[] = Array.from({ length: 6 }, (_, i) => ({
  id: String(i),
  name: `try-${i}`,
  type: 'recognition',
  status: 'failed',
  ts: '00:00:00',
}))
const hit: UnifiedFlowItem = { ...misses[0], id: 'hit', status: 'success' }
const action: UnifiedFlowItem = { ...hit, id: 'act', type: 'action' }

describe('mobile execution records', () => {
  it('retains the last miss, hit and action, as well as an earlier selection', () => {
    const list = [...misses, hit, action]
    expect(foldableMissCount(list, null)).toBe(5)
    expect(foldableMissCount(list, 'hit')).toBe(5)
    expect(foldableMissCount(list, '2')).toBe(2)
    expect(foldableMissCount(list, '1')).toBe(0)
    expect(foldableMissCount(misses, null)).toBe(5)
  })
  it('does not hide an earlier action, running item, focus or nested step', () => {
    for (const boundary of [
      action,
      { ...hit, status: 'running' as const },
      { ...misses[0], focus: 'test' },
      { ...misses[0], children: [hit] },
    ]) {
      expect(foldableMissCount([...misses.slice(0, 3), boundary, ...misses], null)).toBe(2)
    }
  })
})
