import { describe, expect, it } from 'vitest'
import { useBridgeCaches } from '../useBridgeCaches'

describe('useBridgeCaches recognition frames', () => {
  it('stores only the primary frame for timeline reuse', () => {
    const caches = useBridgeCaches()
    caches.saveBridgeRecognitionFrame(7, 9, { raw: 'raw', draws: ['draw-1', 'draw-2'] })
    expect(caches.getBridgeRecognitionFrame(7, 9)).toEqual({ raw: 'raw', draws: [] })

    caches.saveBridgeRecognitionFrame(7, 10, { raw: null, draws: ['draw-1', 'draw-2'] })
    expect(caches.getBridgeRecognitionFrame(7, 10)).toEqual({ raw: null, draws: ['draw-1'] })

    caches.saveBridgeRecognitionFrame(7, 11, { raw: null, draws: [] })
    expect(caches.getBridgeRecognitionFrame(7, 11)).toBeNull()
  })

  it('keeps task-scoped keys separate and clears frames on session reset', () => {
    const caches = useBridgeCaches()
    caches.saveBridgeRecognitionFrame(1, 10, { raw: 'task-1', draws: [] })
    caches.saveBridgeRecognitionFrame(2, 10, { raw: 'task-2', draws: [] })
    expect(caches.getBridgeRecognitionFrame(1, 10)?.raw).toBe('task-1')
    expect(caches.getBridgeRecognitionFrame(2, 10)?.raw).toBe('task-2')

    caches.clearBridgeRecognitionFrameCache()
    expect(caches.getBridgeRecognitionFrame(1, 10)).toBeNull()
    expect(caches.getBridgeRecognitionFrame(2, 10)).toBeNull()
  })

  it('bounds cached frames and evicts the oldest entries', () => {
    const caches = useBridgeCaches()
    for (let recoId = 1; recoId <= 125; recoId += 1) {
      caches.saveBridgeRecognitionFrame(1, recoId, { raw: `frame-${recoId}`, draws: [] })
    }
    expect(caches.getBridgeRecognitionFrame(1, 1)).toBeNull()
    expect(caches.getBridgeRecognitionFrame(1, 5)).toBeNull()
    expect(caches.getBridgeRecognitionFrame(1, 6)?.raw).toBe('frame-6')
    expect(caches.getBridgeRecognitionFrame(1, 125)?.raw).toBe('frame-125')
  })
})
