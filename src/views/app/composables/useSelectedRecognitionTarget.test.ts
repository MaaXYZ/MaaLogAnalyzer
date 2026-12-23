import { ref, shallowRef } from 'vue'
import { expect, it } from 'vitest'
import type { NodeInfo, UnifiedFlowItem } from '../../../types'
import { useSelectedRecognitionTarget } from './useSelectedRecognitionTarget'

it('queries the node recognition for timeline steps and main actions only', () => {
  const child: UnifiedFlowItem = {
    id: 'child',
    name: 'child',
    type: 'recognition',
    ts: '12:00:01',
    status: 'success',
    task_id: 9,
    reco_id: 10,
  }
  const action = {
    action_id: 4,
    action: 'Click',
    box: [1, 2, 3, 4] as [number, number, number, number],
    detail: {},
    name: 'Open',
    success: true,
  }
  const selectedNode = shallowRef<NodeInfo | null>({
    task_id: 1,
    node_id: 2,
    name: 'Open',
    ts: '12:00:00',
    status: 'success',
    next_list: [],
    node_details: { name: 'Open', node_id: 2, reco_id: 3, action_id: 4, completed: true },
    action_details: action,
    node_flow: [
      child,
      {
        ...child,
        id: 'child-action',
        type: 'action',
        action_details: { ...action, action_id: 11 },
      },
      {
        ...child,
        id: 'wait',
        type: 'wait_freezes',
        wait_freezes_details: { wf_id: 1, reco_ids: [12, 13] },
      },
    ],
  })
  const selectedFlowItemId = ref<string | null>(null)
  const { getSelectedRecognitionTarget: target } = useSelectedRecognitionTarget({
    bridgeEnabled: true,
    isBridgeEnabled: () => true,
    getSessionId: () => 'session',
    selectedNode,
    selectedFlowItemId,
    buildNodeFlowItems: (node) => node.node_flow ?? [],
    flattenFlowItems: (items) => items ?? [],
    toPositiveInteger: (v) => (typeof v === 'number' && v > 0 ? v : null),
  })
  const expected = { sessionId: 'session', taskId: 1, recoIds: [3], sourceType: 'recognition' }
  expect(target()).toEqual(expected)
  selectedFlowItemId.value = 'node.action.4'
  expect(target()).toEqual(expected)
  selectedFlowItemId.value = 'child'
  expect(target()).toEqual({ ...expected, taskId: 9, recoIds: [10] })
  selectedFlowItemId.value = 'wait'
  expect(target()).toEqual({
    ...expected,
    taskId: 9,
    recoIds: [12, 13],
    sourceType: 'wait_freezes',
  })
  selectedFlowItemId.value = 'child-action'
  expect(target()).toBeNull()
  selectedFlowItemId.value = 'missing'
  expect(target()).toBeNull()
  selectedNode.value = null
  selectedFlowItemId.value = null
  expect(target()).toBeNull()
})
