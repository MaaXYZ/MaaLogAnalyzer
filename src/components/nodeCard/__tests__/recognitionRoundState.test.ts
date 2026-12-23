import { describe, expect, it } from 'vitest'
import type { MergedRecognitionItem, NodeInfo, UnifiedFlowItem } from '../../../types'
import {
  buildRecognitionRounds,
  findSelectedRecognitionAttempt,
  groupRecognitionRounds,
} from '../recognitionRoundState'

const separator = (roundIndex: number): MergedRecognitionItem => ({
  name: `第 ${roundIndex} 轮`,
  status: 'not-recognized',
  isRoundSeparator: true,
  roundIndex,
})
const attempt = (
  attemptIndex: number,
  status: MergedRecognitionItem['status'] = 'failed',
): MergedRecognitionItem => ({ name: 'A', status, attemptIndex })
const placeholder: MergedRecognitionItem = { name: 'B', status: 'not-recognized' }
const missedRounds = (count: number) =>
  buildRecognitionRounds(
    Array.from({ length: count }, (_, index) => [separator(index + 1), attempt(index)]).flat(),
    new Set(Array.from({ length: count }, (_, index) => index + 1)),
  )

describe('recognitionRoundState', () => {
  it('groups consecutive misses but leaves the last round directly accessible', () => {
    const rounds = missedRounds(16)
    const groups = groupRecognitionRounds(rounds, null)
    expect(
      groups.map((group) => [group.isGroup, group.rounds.map((round) => round.index)]),
    ).toEqual([
      [true, Array.from({ length: 15 }, (_, index) => index + 1)],
      [false, [16]],
    ])
    expect(groups.flatMap((group) => group.rounds)).toEqual(rounds)
  })

  it('splits a missed group around the selected round without changing attempt indices', () => {
    const rounds = missedRounds(16)
    const groups = groupRecognitionRounds(rounds, 7)
    expect(groups.map((group) => group.rounds.map((round) => round.index))).toEqual([
      [1, 2, 3, 4, 5, 6],
      [7],
      [8, 9, 10, 11, 12, 13, 14, 15],
      [16],
    ])
    expect(groups[1].isGroup).toBe(false)
    expect(groups[1].rounds[0].items[0].attemptIndex).toBe(6)
  })

  it('does not add a group layer for a single earlier missed round', () => {
    const groups = groupRecognitionRounds(missedRounds(2), null)
    expect(groups.map((group) => group.isGroup)).toEqual([false, false])
    expect(groupRecognitionRounds(missedRounds(1), null)[0].isGroup).toBe(false)
    expect(groupRecognitionRounds([], null)).toEqual([])
  })

  it('does not merge across a gap in recorded round numbers', () => {
    const rounds = buildRecognitionRounds(
      [separator(1), attempt(0), separator(3), attempt(1), separator(4), attempt(2)],
      new Set([1, 3, 4]),
    )
    expect(groupRecognitionRounds(rounds, null).map((group) => group.isGroup)).toEqual([
      false,
      false,
      false,
    ])
  })

  it('exposes successful and running rounds instead of folding them into misses', () => {
    const rounds = buildRecognitionRounds(
      [
        separator(1),
        attempt(0),
        separator(2),
        attempt(1, 'success'),
        separator(3),
        attempt(2),
        separator(4),
        attempt(3, 'running'),
        separator(5),
        attempt(4),
      ],
      new Set([1, 3, 5]),
    )
    expect(rounds.map((round) => round.state)).toEqual([
      '未命中',
      '命中',
      '未命中',
      '识别中',
      '未命中',
    ])
    expect(groupRecognitionRounds(rounds, null).every((group) => !group.isGroup)).toBe(true)
  })

  it('counts recorded attempts, not unattempted next-list placeholders', () => {
    const rounds = buildRecognitionRounds(
      [separator(1), attempt(0), placeholder, separator(2), placeholder],
      new Set([1, 2]),
    )
    expect(rounds[0]).toMatchObject({ attemptCount: 1, state: '未命中', canGroup: true })
    expect(rounds[1]).toMatchObject({ attemptCount: 0, state: '未记录', canGroup: false })
    expect(rounds[0].items).toEqual([attempt(0), placeholder])
  })

  it('keeps uncertain and empty evidence out of missed groups', () => {
    const rounds = buildRecognitionRounds(
      [separator(1), attempt(0, 'not-recognized'), separator(2), separator(3), attempt(1)],
      new Set([1, 2, 3]),
    )
    expect(rounds.map((round) => round.state)).toEqual(['未记录', '未记录', '未命中'])
    expect(groupRecognitionRounds(rounds, null).every((group) => !group.isGroup)).toBe(true)
  })

  it('preserves the flat list when round boundaries are unavailable', () => {
    const items = [attempt(0), placeholder, attempt(1, 'success')]
    const rounds = buildRecognitionRounds(items, new Set())
    expect(rounds).toHaveLength(1)
    expect(rounds[0].index).toBeNull()
    expect(rounds[0].items).toEqual(items)
    expect(groupRecognitionRounds(rounds, null)[0].isGroup).toBe(false)
  })

  it('keeps existing records and indices stable when a realtime round is appended', () => {
    const before = missedRounds(3)
    const after = missedRounds(4)
    expect(groupRecognitionRounds(before, null)[1].rounds[0].index).toBe(3)
    expect(groupRecognitionRounds(after, null)[1].rounds[0].index).toBe(4)
    expect(after.slice(0, 3)).toEqual(before)
    expect(groupRecognitionRounds(after, 3).find((group) => group.key === 'round-3')?.isGroup).toBe(
      false,
    )
  })
})

const flow = (id: string, type: UnifiedFlowItem['type'], ts: string): UnifiedFlowItem => ({
  id,
  type,
  name: id,
  status: 'failed',
  ts: `2026-04-06 ${ts}`,
})
const node: NodeInfo = {
  node_id: 5,
  name: 'Root',
  task_id: 1,
  status: 'failed',
  ts: '00:00:00.000',
  next_list: [],
  node_flow: [
    flow('second', 'recognition', '00:00:02.000'),
    {
      ...flow('first', 'recognition_node', '00:00:01.000'),
      children: [
        {
          ...flow('nested', 'task', '00:00:01.001'),
          children: [flow('child', 'recognition', '00:00:01.002')],
        },
      ],
    },
    flow('action', 'action', '00:00:03.000'),
  ],
}

describe('findSelectedRecognitionAttempt', () => {
  it('uses the same chronological recognition order as the displayed attempt indices', () => {
    expect(findSelectedRecognitionAttempt(node, 'first')).toBe(0)
    expect(findSelectedRecognitionAttempt(node, 'second')).toBe(1)
  })

  it('reveals the containing round for a nested flow selection', () => {
    expect(findSelectedRecognitionAttempt(node, 'child')).toBe(0)
    expect(findSelectedRecognitionAttempt(node, 'nested')).toBe(0)
  })

  it('does not select an arbitrary recognition for actions, missing IDs or cleared selection', () => {
    for (const id of ['action', 'unknown', '', null, undefined]) {
      expect(findSelectedRecognitionAttempt(node, id)).toBe(-1)
    }
  })
})
