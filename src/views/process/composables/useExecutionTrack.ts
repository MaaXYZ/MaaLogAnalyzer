import { computed, provide, ref, watch, type ComputedRef, type InjectionKey } from 'vue'
import { buildTaskIdentity } from '@windsland52/maa-log-tools/task-identity'
import type { DetailViewForwardProps } from '../../app/components/types'
import type { NodeInfo } from '../../../types'
import { useDetailFlowSelection } from '../../detail/composables/useDetailFlowSelection'
import {
  executionFrame,
  nodeRecognitionId,
  previewFrames,
  type ExecutionFrame,
} from '../utils/executionFrames'
import {
  decideExecutionVisualMode,
  EXECUTION_VISUAL_MIN_COMPLETED_NODES,
  type ExecutionLayoutNodeSample,
} from '../utils/executionLayoutMode'

export const visualTaskKey: InjectionKey<ComputedRef<boolean>> = Symbol('visualTask')
export const executionPreviewKey: InjectionKey<
  ComputedRef<{ selection: string; frames: ExecutionFrame[]; large: boolean } | null>
> = Symbol('executionPreview')

export const EXECUTION_PREFETCH_MAX_COMPLETED_NODES = 32
export const EXECUTION_PREFETCH_MAX_CONCURRENT_REQUESTS = 4

export function useExecutionTrack(detail: () => DetailViewForwardProps) {
  const task = computed(() => detail().selectedTask)
  const taskKey = computed(() => (task.value ? buildTaskIdentity(task.value) : null))
  const selectedNode = computed(() => detail().selectedNode)
  const selectedFlowItemId = computed(() => detail().selectedFlowItemId)
  const { selectedFlowItem, selectedFlowErrorImage, selectedNodeDisplayErrorImage } =
    useDetailFlowSelection({ selectedNode, selectedFlowItemId })

  const getCachedFrameImages = (node: NodeInfo) => {
    const recoId = nodeRecognitionId(node)
    if (recoId == null) return null
    return detail().bridgeRecognitionFrameCache?.get(node.task_id, recoId) ?? null
  }

  const steps = computed(
    () =>
      task.value?.nodes.map((node, index) => {
        let frame = executionFrame(node)
        if (!frame) {
          const cachedImages = getCachedFrameImages(node)
          if (cachedImages) frame = executionFrame(node, null, cachedImages)
        }
        return {
          index,
          node,
          frame,
        }
      }) ?? [],
  )

  const active = computed(() => {
    const node = selectedNode.value
    return node
      ? steps.value.findIndex(
          (step) => step.node.node_id === node.node_id && step.node.ts === node.ts,
        )
      : -1
  })
  const images = computed(() => steps.value.filter((step) => step.frame).map((step) => step.index))

  const visualMode = ref(false)
  const layoutSamples = computed<ExecutionLayoutNodeSample[]>(() =>
    steps.value.map((step) => ({
      completed: step.node.status !== 'running',
      hasStableFrame: !!step.frame,
    })),
  )
  const decisions = new Map<string, boolean>()
  const requestedFrameKeys = new Map<string, 'pending' | 'cached'>()
  const frameRequestQueue: Array<{ taskId: number; recoId: number }> = []
  let activeFrameRequestCount = 0
  const frameRequestSettledVersion = ref(0)
  let requestTaskKey: string | null = null

  const pumpFrameRequestQueue = () => {
    while (
      activeFrameRequestCount < EXECUTION_PREFETCH_MAX_CONCURRENT_REQUESTS &&
      frameRequestQueue.length > 0
    ) {
      const request = frameRequestQueue.shift()!
      const cache = detail().bridgeRecognitionFrameCache
      activeFrameRequestCount += 1
      void Promise.resolve()
        .then(() => cache?.prefetch(request.taskId, request.recoId))
        .catch(() => {})
        .finally(() => {
          activeFrameRequestCount -= 1
          frameRequestSettledVersion.value += 1
          pumpFrameRequestQueue()
        })
    }
  }

  const requestMissingFrames = (maxCompletedNodes: number) => {
    const key = requestTaskKey
    const cache = detail().bridgeRecognitionFrameCache
    if (!key || !cache?.available()) return

    const considered = steps.value
      .filter((step) => step.node.status !== 'running')
      .slice(0, maxCompletedNodes)
    for (const step of considered) {
      const recoId = nodeRecognitionId(step.node)
      if (recoId == null) continue
      const taskId = step.node.task_id
      const requestKey = `${taskId}:${recoId}`
      const state = requestedFrameKeys.get(requestKey)
      if (cache.get(taskId, recoId)) {
        if (state === 'pending') requestedFrameKeys.set(requestKey, 'cached')
        continue
      }
      if (step.frame) continue
      if (state === 'pending') continue
      // A previously cached frame may have been evicted by the bounded LRU;
      // allow it to be requested again instead of treating it as permanently done.
      if (state === 'cached') requestedFrameKeys.delete(requestKey)
      requestedFrameKeys.set(requestKey, 'pending')
      frameRequestQueue.push({ taskId, recoId })
    }
    pumpFrameRequestQueue()
  }

  watch(
    [taskKey, layoutSamples, frameRequestSettledVersion],
    ([key, samples]) => {
      if (!key) {
        decisions.clear()
        requestedFrameKeys.clear()
        requestTaskKey = null
        visualMode.value = false
        return
      }
      if (requestTaskKey !== key) {
        requestTaskKey = key
        requestedFrameKeys.clear()
      }
      if (task.value?._skeleton) {
        visualMode.value = false
        return
      }

      let decision = decisions.get(key)
      if (decision === undefined) {
        requestMissingFrames(EXECUTION_VISUAL_MIN_COMPLETED_NODES)
        if (decideExecutionVisualMode(samples) === true) {
          decisions.set(key, true)
          decision = true
        }
        // Sparse results are intentionally not cached: a skeleton task or a
        // realtime snapshot can gain image frames later under the same key.
        if (decision === true) requestMissingFrames(EXECUTION_PREFETCH_MAX_COMPLETED_NODES)
      } else if (decision) {
        requestMissingFrames(EXECUTION_PREFETCH_MAX_COMPLETED_NODES)
      }
      visualMode.value = decision === true
    },
    { immediate: true, flush: 'sync' },
  )

  const visualTask = computed(() => visualMode.value)
  provide(visualTaskKey, visualTask)

  const preview = computed(() => {
    const node = selectedNode.value
    if (!node || active.value < 0 || (selectedFlowItemId.value && !selectedFlowItem.value))
      return null
    const bridge = detail().bridgeRecognitionImages
    const flow = selectedFlowItem.value
    const errorImage = flow ? selectedFlowErrorImage.value : selectedNodeDisplayErrorImage.value
    const frames = previewFrames(executionFrame(node, flow, bridge), flow, bridge, errorImage)
    if (!frames.length) return null
    return {
      selection: `${task.value?.task_execution_id ?? task.value?.start_time}:${active.value}:${flow?.id ?? ''}`,
      frames,
      large: visualTask.value,
    }
  })
  provide(executionPreviewKey, preview)
  const timeline = computed(() => ({
    taskId: task.value?.task_id ?? null,
    selectedFlowItemId: selectedFlowItemId.value,
    taskName: task.value?.entry ?? '',
    steps: steps.value,
    active: active.value,
    images: images.value,
    currentFrame: preview.value?.frames[0],
    timestamp: selectedFlowItem.value?.ts ?? selectedNode.value?.ts,
  }))
  return {
    task,
    steps,
    active,
    images,
    preview,
    visualTask,
    timeline,
    selectedNode,
    selectedFlowItemId,
  }
}

export const mobileTrackKey: InjectionKey<{
  track: ReturnType<typeof useExecutionTrack>
  detail: ComputedRef<DetailViewForwardProps>
  seek: (index: number, flowItemId?: string) => void
}> = Symbol('mobileTrack')
