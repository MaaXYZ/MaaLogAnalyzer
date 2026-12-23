import { nextTick, ref, shallowRef } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import type { NodeInfo, TaskInfo } from '../../../types'
import { useAppSelectionAndFilters } from './useAppSelectionAndFilters'

describe('mobile execution selection', () => {
  it('only triggers selection effects for explicit selections, not realtime replacements', async () => {
    const selectedNode = shallowRef<NodeInfo | null>(null)
    const afterSelect = vi.fn()
    const state = useAppSelectionAndFilters({
      isMobile: ref(true),
      tasks: shallowRef<TaskInfo[]>([]),
      selectedTask: shallowRef<TaskInfo | null>(null),
      selectedNode,
      selectedFlowItemId: ref<string | null>(null),
      pendingScrollNodeId: ref<number | null>(null),
      buildNodeFlowItems: () => [],
      buildNodeRecognitionFlowItems: () => [],
      afterSelect,
    })
    const initialNode = { node_id: 7 } as NodeInfo

    state.handleSelectNode(initialNode)
    await nextTick()
    expect(selectedNode.value).toBe(initialNode)
    expect(afterSelect).toHaveBeenCalledOnce()

    const refreshedNode = { node_id: 7 } as NodeInfo
    selectedNode.value = refreshedNode
    await nextTick()
    expect(afterSelect).toHaveBeenCalledOnce()

    state.handleSelectNode(refreshedNode)
    expect(selectedNode.value).toBe(refreshedNode)
    expect(afterSelect).toHaveBeenCalledTimes(2)
  })
})
