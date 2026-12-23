import type { UnifiedFlowItem } from '../../../types'

export function foldableMissCount(items: UnifiedFlowItem[], selected: string | null) {
  const firstResult = items.findIndex(
    (item) =>
      item.type !== 'recognition' ||
      item.status !== 'failed' ||
      item.children?.length ||
      item.focus != null ||
      item.reco_details?.algorithm === 'Custom',
  )
  const misses = firstResult < 0 ? items.length : firstResult
  const current = selected ? items.findIndex((item) => item.id === selected) : -1
  const count = Math.min(misses - 1, current < 0 ? misses : current)
  return count >= 2 ? count : 0
}
