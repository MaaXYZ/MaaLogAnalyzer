import { computed, type Ref } from 'vue'
import { useRealtimeFollow } from '../useRealtimeFollow'
import type { ProcessViewControllerEmitters, ProcessViewControllerProps } from './types'

interface UseProcessFollowNavOptions {
  props: ProcessViewControllerProps
  emitters: ProcessViewControllerEmitters
  isRealtimeStreaming: Ref<boolean>
  followLast: Ref<boolean>
}

export const useProcessFollowNav = (options: UseProcessFollowNavOptions) => {
  const {
    activeTaskIndex,
    followLast,
    taskListPanelRef,
    virtualScroller,
    currentNodes,
    handleTabChange,
    toggleFollowLast,
    stopFollowOnScrollUp,
    safeScrollToItem,
  } = useRealtimeFollow({
    tasks: computed(() => options.props.tasks),
    selectedTask: computed(() => options.props.selectedTask),
    pendingScrollNodeId: computed(() => options.props.pendingScrollNodeId),
    isRealtimeStreaming: options.isRealtimeStreaming,
    followLast: options.followLast,
    onSelectTask: options.emitters.onSelectTask,
    onScrollDone: options.emitters.onScrollDone,
  })

  const setTaskListPanelRef = (instance: unknown | null) => {
    taskListPanelRef.value = instance as { scrollToBottom: () => void } | null
  }

  return {
    activeTaskIndex,
    followLast,
    virtualScroller,
    currentNodes,
    handleTabChange,
    toggleFollowLast,
    stopFollowOnScrollUp,
    safeScrollToItem,
    setTaskListPanelRef,
  }
}
