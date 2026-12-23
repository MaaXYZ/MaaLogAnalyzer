import { shallowRef } from 'vue'
import type { BridgeRecognitionImageState } from '../utils/bridgeImageParsing'

const BRIDGE_IMAGE_CACHE_MAX_ITEMS = 50
const BRIDGE_TASK_DOC_CACHE_MAX_ITEMS = 80
const BRIDGE_RECOGNITION_FRAME_CACHE_MAX_ITEMS = 120

export const useBridgeCaches = () => {
  const bridgeImageDataUrlCache = new Map<string, string>()
  const bridgeTaskDocCache = new Map<string, string | null>()
  const bridgeRecognitionFrameCache = shallowRef(new Map<string, BridgeRecognitionImageState>())

  const toBridgeImageCacheKey = (sessionId: string, taskId: number, imageRefId: number): string => {
    return `${sessionId}:${taskId}:${imageRefId}`
  }

  const toBridgeTaskDocCacheKey = (sessionId: string, task: string): string => {
    return `${sessionId}:${task}`
  }

  const clearBridgeImageCache = () => {
    bridgeImageDataUrlCache.clear()
  }

  const clearBridgeTaskDocCache = () => {
    bridgeTaskDocCache.clear()
  }

  const getBridgeImageFromCache = (key: string): string | null => {
    const cached = bridgeImageDataUrlCache.get(key)
    if (!cached) return null
    bridgeImageDataUrlCache.delete(key)
    bridgeImageDataUrlCache.set(key, cached)
    return cached
  }

  const getBridgeTaskDocFromCache = (key: string): string | null | undefined => {
    if (!bridgeTaskDocCache.has(key)) return undefined
    const cached = bridgeTaskDocCache.get(key)
    bridgeTaskDocCache.delete(key)
    bridgeTaskDocCache.set(key, cached ?? null)
    return cached ?? null
  }

  const saveBridgeImageToCache = (key: string, dataUrl: string) => {
    if (!dataUrl) return
    if (bridgeImageDataUrlCache.has(key)) {
      bridgeImageDataUrlCache.delete(key)
    }
    bridgeImageDataUrlCache.set(key, dataUrl)

    while (bridgeImageDataUrlCache.size > BRIDGE_IMAGE_CACHE_MAX_ITEMS) {
      const oldestKey = bridgeImageDataUrlCache.keys().next().value as string | undefined
      if (oldestKey === undefined) break
      bridgeImageDataUrlCache.delete(oldestKey)
    }
  }

  const saveBridgeTaskDocToCache = (key: string, doc: string | null) => {
    if (bridgeTaskDocCache.has(key)) {
      bridgeTaskDocCache.delete(key)
    }
    bridgeTaskDocCache.set(key, doc)

    while (bridgeTaskDocCache.size > BRIDGE_TASK_DOC_CACHE_MAX_ITEMS) {
      const oldestKey = bridgeTaskDocCache.keys().next().value as string | undefined
      if (oldestKey === undefined) break
      bridgeTaskDocCache.delete(oldestKey)
    }
  }

  const toBridgeRecognitionFrameCacheKey = (taskId: number, recoId: number): string =>
    `${taskId}:${recoId}`

  const clearBridgeRecognitionFrameCache = () => {
    bridgeRecognitionFrameCache.value = new Map()
  }

  const getBridgeRecognitionFrame = (
    taskId: number,
    recoId: number,
  ): BridgeRecognitionImageState | null =>
    bridgeRecognitionFrameCache.value.get(toBridgeRecognitionFrameCacheKey(taskId, recoId)) ?? null

  const saveBridgeRecognitionFrame = (
    taskId: number,
    recoId: number,
    images: BridgeRecognitionImageState,
  ) => {
    const primaryDraw = images.draws.find((item) => item.length > 0)
    const frame = images.raw
      ? { raw: images.raw, draws: [] }
      : primaryDraw
        ? { raw: null, draws: [primaryDraw] }
        : null
    if (!frame) return

    const key = toBridgeRecognitionFrameCacheKey(taskId, recoId)
    const next = new Map(bridgeRecognitionFrameCache.value)
    next.delete(key)
    next.set(key, frame)
    while (next.size > BRIDGE_RECOGNITION_FRAME_CACHE_MAX_ITEMS) {
      const oldestKey = next.keys().next().value as string | undefined
      if (oldestKey === undefined) break
      next.delete(oldestKey)
    }
    bridgeRecognitionFrameCache.value = next
  }

  return {
    toBridgeImageCacheKey,
    toBridgeTaskDocCacheKey,
    clearBridgeImageCache,
    clearBridgeTaskDocCache,
    clearBridgeRecognitionFrameCache,
    getBridgeImageFromCache,
    getBridgeTaskDocFromCache,
    getBridgeRecognitionFrame,
    saveBridgeImageToCache,
    saveBridgeTaskDocToCache,
    saveBridgeRecognitionFrame,
  }
}
