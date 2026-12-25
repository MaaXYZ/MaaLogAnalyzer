import { computed, effectScope, ref, shallowRef, type EffectScope, type Ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NodeInfo, TaskInfo } from '../../../../types'
import type {
  BridgeRecognitionFrameCache,
  DetailViewForwardProps,
} from '../../../app/components/types'
import type { BridgeRecognitionImageState } from '../../../app/utils/bridgeImageParsing'
import {
  EXECUTION_PREFETCH_MAX_COMPLETED_NODES,
  EXECUTION_PREFETCH_MAX_CONCURRENT_REQUESTS,
  useExecutionTrack,
} from '../useExecutionTrack'

vi.mock('vue', async (load) => {
  const actual = await load<typeof import('vue')>()
  return { ...actual, provide: vi.fn() }
})

const scopes: EffectScope[] = []

afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop())
  vi.clearAllMocks()
})

const nodeWithRecognition = (nodeId: number, withFrame: boolean): NodeInfo => ({
  task_id: 1,
  node_id: nodeId,
  name: `Node ${nodeId}`,
  status: 'success',
  ts: `00:00:${String(nodeId).padStart(2, '0')}.000`,
  next_list: [],
  node_details: {
    name: `Node ${nodeId}`,
    node_id: nodeId,
    reco_id: nodeId,
    action_id: 0,
    completed: true,
  },
  ...(withFrame
    ? {
        node_flow: [
          {
            id: `reco-${nodeId}`,
            type: 'recognition' as const,
            name: `Reco ${nodeId}`,
            status: 'success' as const,
            ts: `00:00:${String(nodeId).padStart(2, '0')}.000`,
            reco_id: nodeId,
            vision_image: `frame-${nodeId}.jpg`,
          },
        ],
      }
    : {}),
})

const makeTask = (nodes: NodeInfo[], skeleton = false): TaskInfo =>
  ({
    task_id: 1,
    entry: 'Task',
    status: 'succeeded',
    start_time: '00:00:00',
    task_execution_id: 'exec-1',
    _skeleton: skeleton,
    nodes,
  }) as unknown as TaskInfo

const createFakeFrameCache = () => {
  const frames = shallowRef(new Map<string, BridgeRecognitionImageState>())
  const requested: number[] = []
  let active = 0
  let maxActive = 0

  const prefetch = vi.fn(async (taskId: number, recoId: number) => {
    requested.push(recoId)
    active += 1
    maxActive = Math.max(maxActive, active)
    await Promise.resolve()
    await Promise.resolve()
    const next = new Map(frames.value)
    next.set(`${taskId}:${recoId}`, { raw: `raw-${recoId}`, draws: [] })
    frames.value = next
    active -= 1
  })

  const cache: BridgeRecognitionFrameCache = {
    get: (taskId, recoId) => frames.value.get(`${taskId}:${recoId}`) ?? null,
    prefetch,
    available: () => true,
  }
  return { cache, frames, requested, prefetch, getMaxActive: () => maxActive }
}

const setupTrack = (frameCache?: BridgeRecognitionFrameCache, liveFollowing?: Ref<boolean>) => {
  const selectedTask = shallowRef<TaskInfo | null>(null)
  const selectedNode = shallowRef<NodeInfo | null>(null)
  const selectedFlowItemId = ref<string | null>(null)
  const detail = computed(
    () =>
      ({
        selectedTask: selectedTask.value,
        selectedNode: selectedNode.value,
        selectedFlowItemId: selectedFlowItemId.value,
        bridgeRecognitionImages: null,
        bridgeRecognitionFrameCache: frameCache,
      }) as unknown as DetailViewForwardProps,
  )
  const scope = effectScope()
  scopes.push(scope)
  const track = scope.run(() =>
    useExecutionTrack(
      () => detail.value,
      liveFollowing ? { isLiveFollowing: () => liveFollowing.value } : undefined,
    ),
  )!
  return { selectedTask, selectedNode, selectedFlowItemId, track }
}

describe('useExecutionTrack', () => {
  it('re-evaluates after a skeleton task is replaced by its full detail', () => {
    const fullNodes = Array.from({ length: 22 }, (_, index) =>
      nodeWithRecognition(index + 1, true),
    )
    const skeletonNodes = fullNodes.map((node) => ({
      node_id: node.node_id,
      name: node.name,
      status: node.status,
      ts: node.ts,
      task_id: node.task_id,
      next_list: [],
    }))
    const { selectedTask, track } = setupTrack()
    selectedTask.value = makeTask(skeletonNodes, true)
    expect(track.visualTask.value).toBe(false)

    selectedTask.value = makeTask(fullNodes)
    expect(track.visualTask.value).toBe(true)
  })

  it('re-evaluates a sparse task when frames appear later under the same task key', () => {
    const sparseNodes = Array.from({ length: 12 }, (_, index) =>
      nodeWithRecognition(index + 1, false),
    )
    const framedNodes = sparseNodes.map((_, index) => nodeWithRecognition(index + 1, true))
    const { selectedTask, track } = setupTrack()
    selectedTask.value = makeTask(sparseNodes)
    expect(track.visualTask.value).toBe(false)

    selectedTask.value = makeTask(framedNodes)
    expect(track.visualTask.value).toBe(true)
  })

  it('bounds bridge prefetch scope and concurrency, then retries evicted frames', async () => {
    const cache = createFakeFrameCache()
    const nodes = Array.from({ length: 300 }, (_, index) =>
      nodeWithRecognition(index + 1, false),
    )
    const { selectedTask, track } = setupTrack(cache.cache)
    selectedTask.value = makeTask(nodes)

    await vi.waitFor(() => {
      expect(cache.requested).toHaveLength(EXECUTION_PREFETCH_MAX_COMPLETED_NODES)
      expect(track.visualTask.value).toBe(true)
    })
    expect(cache.getMaxActive()).toBe(EXECUTION_PREFETCH_MAX_CONCURRENT_REQUESTS)
    expect(cache.frames.value.size).toBe(EXECUTION_PREFETCH_MAX_COMPLETED_NODES)

    const evictedId = 20
    const next = new Map(cache.frames.value)
    next.delete(`1:${evictedId}`)
    cache.frames.value = next

    await vi.waitFor(() => {
      expect(cache.requested.filter((id) => id === evictedId)).toHaveLength(2)
    })
    expect(cache.frames.value.has(`1:${evictedId}`)).toBe(true)
  })

  it('holds the previous frame while following a live node that has no screenshot yet', () => {
    const liveFollowing = ref(false)
    const framedNodes = Array.from({ length: 8 }, (_, index) =>
      nodeWithRecognition(index + 1, true),
    )
    const unframedNode = {
      task_id: 1,
      node_id: 9,
      name: 'Node 9',
      status: 'running',
      ts: '00:00:09.000',
      next_list: [],
      node_details: { name: 'Node 9', node_id: 9 },
    } as unknown as NodeInfo
    const { selectedTask, selectedNode, track } = setupTrack(undefined, liveFollowing)
    selectedTask.value = makeTask([...framedNodes, unframedNode])
    expect(track.visualTask.value).toBe(true)

    selectedNode.value = framedNodes[7]!
    expect(track.preview.value?.frames[0]?.source).toBe('frame-8.jpg')
    expect(track.preview.value?.stale).toBeUndefined()

    liveFollowing.value = true
    selectedNode.value = unframedNode
    expect(track.preview.value?.stale).toBe(true)
    expect(track.preview.value?.frames[0]?.source).toBe('frame-8.jpg')
    expect(track.timeline.value.currentFrame).toBeUndefined()

    liveFollowing.value = false
    expect(track.preview.value).toBeNull()
    liveFollowing.value = true

    const framedNode = nodeWithRecognition(9, true)
    selectedTask.value = makeTask([...framedNodes, framedNode])
    selectedNode.value = framedNode
    expect(track.preview.value?.stale).toBeUndefined()
    expect(track.preview.value?.frames[0]?.source).toBe('frame-9.jpg')
  })
})
