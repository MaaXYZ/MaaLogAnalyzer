import { computed, effectScope, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { NodeInfo } from '../../../../types'
import { useNodeNavSearch } from '../useNodeNavSearch'

const createNode = (params: {
  nodeId: number
  name: string
  taskId: number
  nextList?: string[]
  status?: NodeInfo['status']
}): NodeInfo => ({
  node_id: params.nodeId,
  name: params.name,
  ts: '2026-04-08 10:00:00.000',
  status: params.status ?? 'success',
  task_id: params.taskId,
  next_list: (params.nextList ?? []).map((name) => ({
    name,
    anchor: false,
    jump_back: false,
  })),
})

describe('useNodeNavSearch', () => {
  it('flushes pending searches without changing original execution indices', () => {
    vi.useFakeTimers()
    const scope = effectScope()
    try {
      const search = scope.run(() =>
        useNodeNavSearch(
          ref([
            createNode({ nodeId: 1, name: 'A', taskId: 100 }),
            createNode({ nodeId: 2, name: 'B', taskId: 100, nextList: ['MatchMe'] }),
            createNode({ nodeId: 3, name: 'MatchMe', taskId: 100 }),
          ]),
          ref(100),
        ),
      )!
      search.nodeNavSearchText.value = 'matchme'
      expect(search.nodeNavItems.value).toHaveLength(3)
      search.flushSearch()
      expect(search.nodeNavItems.value.map((item) => item.originalIndex)).toEqual([1, 2])
      expect(search.nodeNavItems.value[0].matchKinds).toContain('next-list')
      search.nodeNavSearchText.value = ''
      expect(search.nodeNavItems.value).toHaveLength(3)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      scope.stop()
      vi.useRealTimers()
    }
  })

  it('cancels a pending search when the timeline is unmounted', () => {
    vi.useFakeTimers()
    const scope = effectScope()
    try {
      const search = scope.run(() => useNodeNavSearch(ref([]), ref(null)))!
      search.nodeNavSearchText.value = 'pending'
      expect(vi.getTimerCount()).toBe(1)
      scope.stop()
      expect(vi.getTimerCount()).toBe(0)
      vi.runAllTimers()
      expect(search.normalizedNodeNavSearchText.value).toBe('')
    } finally {
      scope.stop()
      vi.useRealTimers()
    }
  })

  it('keeps original pipeline navigation mode by default', () => {
    const nodes = ref<NodeInfo[]>([
      createNode({ nodeId: 1, name: 'A', taskId: 100, nextList: ['B'] }),
      createNode({ nodeId: 2, name: 'B', taskId: 100, nextList: ['C'] }),
      createNode({ nodeId: 3, name: 'CustomInner', taskId: 200, nextList: ['Ignored'] }),
      createNode({ nodeId: 4, name: 'C', taskId: 100, nextList: [] }),
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, nodeNavMode } = useNodeNavSearch(nodes, rootTaskId)

    expect(nodeNavMode.value).toBe('pipeline')
    expect(nodeNavItems.value.map((item) => item.node.name)).toEqual(['A', 'B', 'CustomInner', 'C'])
    expect(nodeNavItems.value.map((item) => item.originalIndex)).toEqual([0, 1, 2, 3])
  })

  it('builds recognition navigation from root-level execution order and semantic labels', () => {
    const nodes = ref<NodeInfo[]>([
      {
        ...createNode({ nodeId: 1, name: 'NodeHit', taskId: 100, nextList: ['B'] }),
        ts: '2026-04-08 10:00:00.100',
        node_details: {
          action_id: 1,
          completed: true,
          name: 'B',
          node_id: 1,
          reco_id: 1,
        },
      },
      {
        ...createNode({
          nodeId: 2,
          name: 'NodeRunning',
          taskId: 100,
          nextList: ['RecoRunning'],
          status: 'running',
        }),
        ts: '2026-04-08 10:00:00.400',
      },
      {
        ...createNode({ nodeId: 3, name: 'CustomInner', taskId: 200, nextList: ['Ignored'] }),
        ts: '2026-04-08 10:00:00.150',
      },
      {
        ...createNode({
          nodeId: 4,
          name: 'NodeActionFailed',
          taskId: 100,
          nextList: ['CCBuyCard'],
          status: 'failed',
        }),
        ts: '2026-04-08 10:00:00.200',
        action_details: {
          action_id: 2,
          action: 'Click',
          box: [0, 0, 1, 1],
          detail: {},
          name: 'CCBuyCard',
          success: false,
        },
      },
      {
        ...createNode({
          nodeId: 5,
          name: 'NodeTimeout',
          taskId: 100,
          nextList: ['RecoTimeout'],
          status: 'failed',
        }),
        ts: '2026-04-08 10:00:00.300',
      },
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, setNodeNavMode } = useNodeNavSearch(nodes, rootTaskId)
    setNodeNavMode('next-list-hit')

    expect(nodeNavItems.value.map((item) => item.primaryText)).toEqual([
      'B',
      'CCBuyCard',
      '未记录命中识别',
      '未记录命中识别',
    ])
    expect(nodeNavItems.value.map((item) => item.node.name)).toEqual([
      'NodeHit',
      'NodeActionFailed',
      'NodeTimeout',
      'NodeRunning',
    ])
    expect(nodeNavItems.value.map((item) => item.navStatus)).toEqual([
      'success',
      'action-failed',
      'timeout',
      'running',
    ])
    expect(nodeNavItems.value.map((item) => item.originalIndex)).toEqual([0, 3, 4, 1])
    expect(nodeNavItems.value.map((item) => item.node.node_id)).toEqual([1, 4, 5, 2])
  })

  it('labels the matched recognition without moving to the jump-back target node', () => {
    const nodes = ref<NodeInfo[]>([
      {
        ...createNode({ nodeId: 21, name: 'A', taskId: 100, nextList: [] }),
        next_list: [{ name: 'B', anchor: true, jump_back: true }],
        node_details: {
          action_id: 1,
          completed: true,
          name: 'B',
          node_id: 21,
          reco_id: 1,
        },
      },
      createNode({ nodeId: 22, name: 'B', taskId: 100, nextList: [] }),
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, setNodeNavMode } = useNodeNavSearch(nodes, rootTaskId)
    setNodeNavMode('next-list-hit')

    expect(nodeNavItems.value).toHaveLength(2)
    expect(nodeNavItems.value[0]?.primaryText).toBe('B')
    expect(nodeNavItems.value[0]?.node).toBe(nodes.value[0])
    expect(nodeNavItems.value[0]?.originalIndex).toBe(0)
    expect(nodeNavItems.value[1]?.primaryText).toBe('未记录命中识别')
  })

  it('shows the successful recognition after misses while retaining the source step', () => {
    const scope = effectScope()
    try {
      const nodes = ref<NodeInfo[]>([
        createNode({ nodeId: 300001373, name: 'Previous', taskId: 200000006 }),
        {
          ...createNode({
            nodeId: 300001374,
            name: 'LucidscapeCombatStart',
            taskId: 200000006,
          }),
          ts: '2026-03-04 03:58:21.248',
          next_list: [
            { name: 'LucidscapeFailed', anchor: false, jump_back: false },
            { name: 'LucidscapeVictory', anchor: false, jump_back: false },
            { name: 'Combating', anchor: false, jump_back: true },
            { name: 'LucidscapeSkipWarning', anchor: false, jump_back: true },
          ],
          node_flow: [
            {
              id: 'recognition:400002956',
              type: 'recognition',
              name: 'LucidscapeFailed',
              status: 'failed',
              ts: '2026-03-04 03:58:21.255',
            },
            {
              id: 'recognition:400002957',
              type: 'recognition',
              name: 'LucidscapeVictory',
              status: 'failed',
              ts: '2026-03-04 03:58:21.260',
            },
            {
              id: 'recognition:400002958',
              type: 'recognition',
              name: 'Combating',
              status: 'success',
              ts: '2026-03-04 03:58:21.265',
            },
          ],
        },
      ])
      const search = scope.run(() => useNodeNavSearch(nodes, ref(200000006)))!
      search.setNodeNavMode('next-list-hit')
      search.nodeNavSearchText.value = 'Combating'
      search.flushSearch()

      expect(search.nodeNavItems.value).toHaveLength(1)
      const item = search.nodeNavItems.value[0]!
      expect(item.primaryText).toBe('Combating')
      expect(item.node).toBe(nodes.value[1])
      expect(item.node.name).toBe('LucidscapeCombatStart')
      expect(item.originalIndex).toBe(1)
      expect(item.matchKinds).toContain('next-list')
      expect(item.navStatus).toBe('success')

      search.setNodeNavMode('pipeline')
      expect(search.nodeNavItems.value[0]?.primaryText).toBe('LucidscapeCombatStart')
      expect(search.nodeNavItems.value[0]?.originalIndex).toBe(1)
    } finally {
      scope.stop()
    }
  })

  it('toggles failed-only filter for pipeline and recognition modes', () => {
    const nodes = ref<NodeInfo[]>([
      {
        ...createNode({ nodeId: 31, name: 'NodeHit', taskId: 100, nextList: ['CCBuyCard'] }),
        ts: '2026-04-08 10:00:00.100',
        node_details: {
          action_id: 3,
          completed: true,
          name: 'CCBuyCard',
          node_id: 31,
          reco_id: 3,
        },
      },
      {
        ...createNode({
          nodeId: 32,
          name: 'NodeActionFailed',
          taskId: 100,
          nextList: ['CCCombatEnd'],
          status: 'failed',
        }),
        ts: '2026-04-08 10:00:00.200',
        action_details: {
          action_id: 4,
          action: 'Click',
          box: [0, 0, 1, 1],
          detail: {},
          name: 'CCCombatEnd',
          success: false,
        },
      },
      {
        ...createNode({
          nodeId: 33,
          name: 'NodeFailed',
          taskId: 100,
          nextList: ['RecoTimeout'],
          status: 'failed',
        }),
        ts: '2026-04-08 10:00:00.300',
      },
      {
        ...createNode({
          nodeId: 34,
          name: 'NodeRunning',
          taskId: 100,
          nextList: ['RecoRunning'],
          status: 'running',
        }),
        ts: '2026-04-08 10:00:00.400',
      },
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, nodeNavFailedOnly, setNodeNavMode, toggleNodeNavFailedOnly } =
      useNodeNavSearch(nodes, rootTaskId)

    expect(nodeNavFailedOnly.value).toBe(false)
    expect(nodeNavItems.value.map((item) => item.node.node_id)).toEqual([31, 32, 33, 34])

    toggleNodeNavFailedOnly()
    expect(nodeNavFailedOnly.value).toBe(true)
    expect(nodeNavItems.value.map((item) => item.node.node_id)).toEqual([32, 33])

    setNodeNavMode('next-list-hit')
    expect(nodeNavItems.value.map((item) => item.primaryText)).toEqual([
      'CCCombatEnd',
      '未记录命中识别',
    ])

    toggleNodeNavFailedOnly()
    expect(nodeNavFailedOnly.value).toBe(false)
    expect(nodeNavItems.value.map((item) => item.primaryText)).toEqual([
      'CCBuyCard',
      'CCCombatEnd',
      '未记录命中识别',
      '未记录命中识别',
    ])
  })

  it('counts failed nodes independently of the search box and the filter switch', () => {
    const nodes = ref<NodeInfo[]>([
      createNode({ nodeId: 51, name: 'NodeFailedA', taskId: 100, status: 'failed' }),
      createNode({ nodeId: 52, name: 'NodeRunning', taskId: 100, status: 'running' }),
      createNode({ nodeId: 53, name: 'NodeFailedB', taskId: 100, status: 'failed' }),
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavFailedCount, nodeNavFailedOnly, nodeNavSearchText, toggleNodeNavFailedOnly } =
      useNodeNavSearch(nodes, rootTaskId)

    expect(nodeNavFailedCount.value).toBe(2)

    nodeNavSearchText.value = '不存在的关键字'
    expect(nodeNavFailedCount.value).toBe(2)

    toggleNodeNavFailedOnly()
    expect(nodeNavFailedOnly.value).toBe(true)
    expect(nodeNavFailedCount.value).toBe(2)
  })

  it('keeps recognition misses out of the failed status', () => {
    // small.log 任务 #2 的形状：节点 failed，但有识别尝试记录且没有任何 next_list 命中，
    // 之后任务整体 succeeded。这类「没识别到」不是节点执行失败，必须有独立状态，
    // 否则「任务成功 + 节点红点 + 统计记失败」三个视图继续互相打脸。
    const nodes = ref<NodeInfo[]>([
      {
        ...createNode({
          nodeId: 61,
          name: 'RecognitionMiss',
          taskId: 100,
          nextList: ['NeverReached'],
          status: 'failed',
        }),
        ts: '2026-04-08 10:00:00.100',
        node_flow: [
          {
            id: 'recognition:61:1',
            type: 'recognition',
            name: 'NeverReached',
            status: 'failed',
            ts: '2026-04-08 10:00:00.110',
          },
        ],
      },
      // 没有任何识别尝试记录的失败节点缺少「未命中」的证据，继续保持 failed
      {
        ...createNode({ nodeId: 62, name: 'PlainFailed', taskId: 100, status: 'failed' }),
        ts: '2026-04-08 10:00:00.200',
      },
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, nodeNavFailedCount, nodeNavNotHitCount, setNodeNavMode } =
      useNodeNavSearch(nodes, rootTaskId)

    expect(nodeNavItems.value.map((item) => item.navStatus)).toEqual(['not-hit', 'failed'])
    // 徽标保持「异常」口径（未命中也要能被筛选出来），但要能单独数出未命中数
    expect(nodeNavFailedCount.value).toBe(2)
    expect(nodeNavNotHitCount.value).toBe(1)

    setNodeNavMode('next-list-hit')
    expect(nodeNavItems.value.map((item) => item.navStatus)).toEqual(['not-hit', 'timeout'])
  })

  it('returns root-layer empty description when selected root task has no nodes', () => {
    const nodes = ref<NodeInfo[]>([
      createNode({ nodeId: 11, name: 'A', taskId: 200, nextList: ['X'] }),
      createNode({ nodeId: 12, name: 'B', taskId: 200, nextList: [] }),
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, nodeNavEmptyDescription, setNodeNavMode } = useNodeNavSearch(
      nodes,
      rootTaskId,
    )
    setNodeNavMode('next-list-hit')

    expect(nodeNavItems.value).toHaveLength(0)
    expect(nodeNavEmptyDescription.value).toBe('暂无根层节点数据')
  })

  it('builds focus navigation entries for node and flow item focus configs', () => {
    const nodes = ref<NodeInfo[]>([
      {
        ...createNode({ nodeId: 41, name: 'FocusedNode', taskId: 100 }),
        focus: { display: ['log', 'toast'], content: 'Node {name}' },
        node_flow: [
          {
            id: 'reco.1',
            type: 'recognition',
            name: 'FocusedReco',
            status: 'failed',
            ts: '2026-04-08 10:00:00.100',
            focus: 'Reco focus',
          },
        ],
      },
      {
        ...createNode({ nodeId: 42, name: 'OtherTaskNode', taskId: 200 }),
        focus: 'Should be filtered by task',
      },
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, setNodeNavMode, toggleNodeNavFailedOnly } = useNodeNavSearch(
      nodes,
      rootTaskId,
    )
    setNodeNavMode('focus')

    expect(nodeNavItems.value.map((item) => item.primaryText)).toEqual([
      'FocusedNode',
      'FocusedReco',
    ])
    expect(nodeNavItems.value.map((item) => item.focusKind)).toEqual(['node', 'recognition'])
    expect(nodeNavItems.value.map((item) => item.focusDisplay)).toEqual(['log/toast', 'log'])
    expect(nodeNavItems.value[1]?.targetFlowItemId).toBe('reco.1')
    expect(nodeNavItems.value.map((item) => item.originalIndex)).toEqual([0, 0])
    expect(new Set(nodeNavItems.value.map((item) => item.navKey)).size).toBe(2)

    toggleNodeNavFailedOnly()
    expect(nodeNavItems.value.map((item) => item.primaryText)).toEqual(['FocusedReco'])
  })

  it('only shows focus entries that can be resolved for the current source kind', () => {
    const actionFocus = { 'Node.Action.Starting': '主任务启动' }
    const nodes = ref<NodeInfo[]>([
      {
        ...createNode({ nodeId: 51, name: 'BatchUseDetectorMain', taskId: 100 }),
        focus: actionFocus,
        node_flow: [
          {
            id: 'recognition:1',
            type: 'recognition',
            name: 'BatchUseDetectorMain',
            status: 'success',
            ts: '2026-05-15 11:38:58.201',
            focus: actionFocus,
          },
          {
            id: 'action:1',
            type: 'action',
            name: 'BatchUseDetectorMain',
            status: 'success',
            ts: '2026-05-15 11:38:58.454',
            focus: actionFocus,
          },
        ],
      },
    ])

    const rootTaskId = computed(() => 100)
    const { nodeNavItems, setNodeNavMode } = useNodeNavSearch(nodes, rootTaskId)
    setNodeNavMode('focus')

    expect(nodeNavItems.value).toHaveLength(1)
    expect(nodeNavItems.value[0]?.focusKind).toBe('action')
    expect(nodeNavItems.value[0]?.targetFlowItemId).toBe('action:1')
  })
})
