import { ref } from 'vue'
import type { BridgeController } from '../../../composables/useBridge'
import {
  type BridgeCachedImageRefs,
  type BridgeRecognitionImageState,
} from '../utils/bridgeImageParsing'
import { createBridgeRecognitionQuery } from './bridgeRecognition/query'
import { resolveBridgeRecognitionImages } from './bridgeRecognition/resolve'

export interface SelectedRecognitionQueryTarget {
  sessionId: string
  taskId: number
  recoIds: number[]
  sourceType: 'recognition' | 'wait_freezes'
}

interface UseBridgeRecognitionOptions {
  getBridge: () => BridgeController | null
  getSessionId: () => string | null | undefined
  getSelectedRecognitionTarget: () => SelectedRecognitionQueryTarget | null
  toPositiveInteger: (value: unknown) => number | null
  asRecord: (value: unknown) => Record<string, unknown> | null
  getErrorMessage: (error: unknown) => string
  toBridgeImageCacheKey: (sessionId: string, taskId: number, imageRefId: number) => string
  getBridgeImageFromCache: (key: string) => string | null
  saveBridgeImageToCache: (key: string, dataUrl: string) => void
  getBridgeRecognitionFrame: (taskId: number, recoId: number) => BridgeRecognitionImageState | null
  saveBridgeRecognitionFrame: (
    taskId: number,
    recoId: number,
    images: BridgeRecognitionImageState,
  ) => void
}

export const useBridgeRecognition = (options: UseBridgeRecognitionOptions) => {
  const bridgeRecognitionImages = ref<BridgeRecognitionImageState | null>(null)
  const bridgeRecognitionImageRefs = ref<BridgeCachedImageRefs | null>(null)
  const bridgeRecognitionLoading = ref(false)
  const bridgeRecognitionError = ref<string | null>(null)
  const inflightFrameRequests = new Map<string, Promise<void>>()
  let bridgeRecoLoadToken = 0
  const { queryBridgeDetail, loadCachedImageDataUrl } = createBridgeRecognitionQuery({
    getBridge: options.getBridge,
    asRecord: options.asRecord,
    toPositiveInteger: options.toPositiveInteger,
    toBridgeImageCacheKey: options.toBridgeImageCacheKey,
    getBridgeImageFromCache: options.getBridgeImageFromCache,
    saveBridgeImageToCache: options.saveBridgeImageToCache,
  })

  const resolveRecognitionImages = async (sessionId: string, taskId: number, recoId: number) => {
    const recoResult = await queryBridgeDetail({
      sessionId,
      target: 'reco',
      id: recoId,
      taskId,
      task_id: taskId,
    })
    const resolved = await resolveBridgeRecognitionImages({
      recoData: recoResult.data,
      sessionId,
      taskId,
      loadCachedImageDataUrl,
    })
    if (options.getSessionId() === sessionId && (resolved.raw || resolved.draws.length > 0)) {
      options.saveBridgeRecognitionFrame(taskId, recoId, {
        raw: resolved.raw,
        draws: resolved.draws,
      })
    }
    return resolved
  }

  const prefetchBridgeRecognitionFrame = async (taskId: number, recoId: number) => {
    const bridge = options.getBridge()
    if (!bridge?.enabled) return
    const sessionId = options.getSessionId()
    if (!sessionId) return
    if (options.getBridgeRecognitionFrame(taskId, recoId)) return

    const requestKey = `${sessionId}:${taskId}:${recoId}`
    const existing = inflightFrameRequests.get(requestKey)
    if (existing) return existing

    const request = (async () => {
      try {
        await resolveRecognitionImages(sessionId, taskId, recoId)
      } catch {
        // Timeline frame cache is best-effort.
      } finally {
        inflightFrameRequests.delete(requestKey)
      }
    })()
    inflightFrameRequests.set(requestKey, request)
    await request
  }

  const clearBridgeRecognitionState = () => {
    bridgeRecognitionImageRefs.value = null
    bridgeRecognitionImages.value = null
    bridgeRecognitionLoading.value = false
    bridgeRecognitionError.value = null
  }

  const invalidateBridgeRecognitionLoad = () => {
    bridgeRecoLoadToken += 1
  }

  const loadBridgeRecognitionImages = async () => {
    const target = options.getSelectedRecognitionTarget()
    const requestToken = ++bridgeRecoLoadToken

    if (!target) {
      clearBridgeRecognitionState()
      return
    }

    bridgeRecognitionLoading.value = true
    bridgeRecognitionError.value = null
    bridgeRecognitionImageRefs.value = null
    bridgeRecognitionImages.value = null

    try {
      const aggregateRefs: BridgeCachedImageRefs = {
        raw: null,
        draws: [],
      }
      let aggregateRaw: string | null = null
      const aggregateDraws: string[] = []
      let requestedRaw = false
      let requestedDrawCount = 0

      for (const recoId of target.recoIds) {
        const {
          refs,
          raw,
          draws: resolvedDraws,
          requestedRaw: oneRequestedRaw,
          requestedDrawCount: oneRequestedDrawCount,
        } = await resolveRecognitionImages(target.sessionId, target.taskId, recoId)

        if (options.getSessionId() !== target.sessionId) return
        if (requestToken !== bridgeRecoLoadToken) return

        if (aggregateRefs.raw == null && refs.raw != null) {
          aggregateRefs.raw = refs.raw
        }
        if (aggregateRaw == null && raw) {
          aggregateRaw = raw
        }
        if (refs.draws.length > 0) {
          aggregateRefs.draws.push(...refs.draws)
        }
        if (resolvedDraws.length > 0) {
          aggregateDraws.push(...resolvedDraws)
        }
        requestedRaw = requestedRaw || oneRequestedRaw
        requestedDrawCount += oneRequestedDrawCount
      }

      if (requestToken !== bridgeRecoLoadToken) return
      bridgeRecognitionImageRefs.value = aggregateRefs
      bridgeRecognitionImages.value = {
        raw: aggregateRaw,
        draws: aggregateDraws,
      }
      if (!bridgeRecognitionError.value) {
        if (requestedRaw && !aggregateRaw && requestedDrawCount === 0) {
          bridgeRecognitionError.value = '识别图片为空（dataUrl 没有内容）'
        } else if (requestedDrawCount > 0 && aggregateDraws.length === 0 && !aggregateRaw) {
          bridgeRecognitionError.value = '识别图片为空（raw/draw 都没有有效内容）'
        }
      }
    } catch (error) {
      if (requestToken !== bridgeRecoLoadToken) return
      bridgeRecognitionError.value = options.getErrorMessage(error)
    } finally {
      if (requestToken === bridgeRecoLoadToken) {
        bridgeRecognitionLoading.value = false
      }
    }
  }

  return {
    bridgeRecognitionImages,
    bridgeRecognitionImageRefs,
    bridgeRecognitionLoading,
    bridgeRecognitionError,
    invalidateBridgeRecognitionLoad,
    clearBridgeRecognitionState,
    loadBridgeRecognitionImages,
    prefetchBridgeRecognitionFrame,
  }
}
