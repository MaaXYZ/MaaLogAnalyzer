import { describe, expect, it, vi } from 'vitest'
import type { BridgeController } from '../../../../composables/useBridge'
import type { BridgeRecognitionImageState } from '../../utils/bridgeImageParsing'
import { useBridgeRecognition, type SelectedRecognitionQueryTarget } from '../useBridgeRecognition'

const createHarness = (
  sendRequest: (method: string, params: Record<string, unknown>) => Promise<unknown>,
) => {
  const saved = new Map<string, BridgeRecognitionImageState>()
  let target: SelectedRecognitionQueryTarget | null = null
  let sessionId: string | null = 'session-1'
  const bridge = {
    enabled: true,
    sendRequest: vi.fn((method: string, params: Record<string, unknown>) =>
      sendRequest(method, params),
    ),
  } as unknown as BridgeController
  const recognition = useBridgeRecognition({
    getBridge: () => bridge,
    getSessionId: () => sessionId,
    getSelectedRecognitionTarget: () => target,
    toPositiveInteger: () => null,
    asRecord: (value) =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null,
    getErrorMessage: (error) => String(error),
    toBridgeImageCacheKey: (session, taskId, imageRefId) => `${session}:${taskId}:${imageRefId}`,
    getBridgeImageFromCache: () => null,
    saveBridgeImageToCache: () => {},
    getBridgeRecognitionFrame: (taskId, recoId) => saved.get(`${taskId}:${recoId}`) ?? null,
    saveBridgeRecognitionFrame: (taskId, recoId, images) => {
      saved.set(`${taskId}:${recoId}`, images)
    },
  })
  return {
    bridge,
    saved,
    recognition,
    setTarget: (next: SelectedRecognitionQueryTarget | null) => {
      target = next
    },
    setSessionId: (next: string | null) => {
      sessionId = next
    },
  }
}

const dataUrl = (label: string) => `data:image/png;base64,${Buffer.from(label).toString('base64')}`

describe('useBridgeRecognition frame cache', () => {
  it('prefetches a node frame by task and recognition ids without changing selected state', async () => {
    const image = dataUrl('frame')
    const harness = createHarness(async (method, params) => {
      expect(method).toBe('query.detail')
      expect(params).toMatchObject({ target: 'reco', id: 31, taskId: 7 })
      return { target: 'reco', id: 31, data: { raw: image, draws: [dataUrl('draw')] } }
    })

    await harness.recognition.prefetchBridgeRecognitionFrame(7, 31)
    expect(harness.saved.get('7:31')).toEqual({ raw: image, draws: [dataUrl('draw')] })
    expect(harness.recognition.bridgeRecognitionImages.value).toBeNull()
    expect(harness.recognition.bridgeRecognitionLoading.value).toBe(false)
  })

  it('still caches a completed request after selection has moved to another node', async () => {
    let resolveFirst: ((value: unknown) => void) | undefined
    const firstResponse = new Promise((resolve) => {
      resolveFirst = resolve
    })
    const firstImage = dataUrl('first')
    const secondImage = dataUrl('second')
    const harness = createHarness(async (_method, params) => {
      if (params.id === 1) return firstResponse
      return { target: 'reco', id: 2, data: { raw: secondImage, draws: [] } }
    })

    harness.setTarget({
      sessionId: 'session-1',
      taskId: 7,
      recoIds: [1],
      sourceType: 'recognition',
    })
    const firstLoad = harness.recognition.loadBridgeRecognitionImages()
    await Promise.resolve()
    harness.setTarget({
      sessionId: 'session-1',
      taskId: 7,
      recoIds: [2],
      sourceType: 'recognition',
    })
    const secondLoad = harness.recognition.loadBridgeRecognitionImages()
    await secondLoad
    expect(harness.recognition.bridgeRecognitionImages.value?.raw).toBe(secondImage)

    resolveFirst?.({ target: 'reco', id: 1, data: { raw: firstImage, draws: [] } })
    await firstLoad
    expect(harness.saved.get('7:1')).toEqual({ raw: firstImage, draws: [] })
    expect(harness.recognition.bridgeRecognitionImages.value?.raw).toBe(secondImage)
  })

  it('does not save a late frame from a previous bridge session', async () => {
    let resolveRequest: ((value: unknown) => void) | undefined
    const response = new Promise((resolve) => {
      resolveRequest = resolve
    })
    const harness = createHarness(async () => response)

    harness.setTarget({
      sessionId: 'session-1',
      taskId: 7,
      recoIds: [1],
      sourceType: 'recognition',
    })
    const load = harness.recognition.loadBridgeRecognitionImages()
    await Promise.resolve()
    harness.setSessionId('session-2')
    resolveRequest?.({ target: 'reco', id: 1, data: { raw: dataUrl('old'), draws: [] } })
    await load
    expect(harness.saved.has('7:1')).toBe(false)
  })
})
