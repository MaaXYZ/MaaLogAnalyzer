import { buildNodeRecognitionFlowItems } from '@windsland52/maa-log-parser/node-flow'
import type { MergedRecognitionItem, NodeInfo, UnifiedFlowItem } from '../../types'

export interface RecognitionRound {
  index: number | null
  items: MergedRecognitionItem[]
  attemptCount: number
  state: '命中' | '未命中' | '识别中' | '未记录'
  canGroup: boolean
}

export interface RecognitionRoundGroup {
  key: string
  rounds: RecognitionRound[]
  isGroup: boolean
}

export const buildRecognitionRounds = (
  items: readonly MergedRecognitionItem[],
  fullyUnrecognizedRoundIndexes: ReadonlySet<number>,
): RecognitionRound[] => {
  const rounds: RecognitionRound[] = []
  let current: RecognitionRound | undefined
  for (const item of items) {
    if (item.isRoundSeparator || !current) {
      current = {
        index: item.isRoundSeparator ? (item.roundIndex ?? null) : null,
        items: [],
        attemptCount: 0,
        state: '未记录',
        canGroup: false,
      }
      rounds.push(current)
    }
    if (!item.isRoundSeparator) current.items.push(item)
  }
  for (const round of rounds) {
    const attempts = round.items.filter((item) => item.attemptIndex != null)
    round.attemptCount = attempts.length
    round.state = attempts.some((item) => item.status === 'running')
      ? '识别中'
      : attempts.some((item) => item.status === 'success')
        ? '命中'
        : attempts.length > 0 && attempts.every((item) => item.status === 'failed')
          ? '未命中'
          : '未记录'
    round.canGroup =
      round.index != null &&
      fullyUnrecognizedRoundIndexes.has(round.index) &&
      round.state === '未命中'
  }
  return rounds
}

export const groupRecognitionRounds = (
  rounds: readonly RecognitionRound[],
  selectedRoundIndex: number | null,
): RecognitionRoundGroup[] => {
  const groups: RecognitionRoundGroup[] = []
  const lastRound = rounds[rounds.length - 1]
  let pending: RecognitionRound[] = []
  const flush = () => {
    if (!pending.length) return
    groups.push({ key: `group-${pending[0].index}`, rounds: pending, isGroup: pending.length > 1 })
    pending = []
  }
  for (const round of rounds) {
    if (round.canGroup && round !== lastRound && round.index !== selectedRoundIndex) {
      const previous = pending[pending.length - 1]
      if (previous && previous.index! + 1 !== round.index) flush()
      pending.push(round)
    } else {
      flush()
      groups.push({ key: `round-${round.index}`, rounds: [round], isGroup: false })
    }
  }
  flush()
  return groups
}

export const findSelectedRecognitionAttempt = (
  node: NodeInfo,
  flowItemId: string | null | undefined,
): number => {
  if (!flowItemId) return -1
  const contains = (item: UnifiedFlowItem): boolean =>
    item.id === flowItemId || !!item.children?.some(contains)
  return buildNodeRecognitionFlowItems(node).findIndex(contains)
}
