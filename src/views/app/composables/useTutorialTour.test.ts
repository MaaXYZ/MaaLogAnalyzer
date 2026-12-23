import { effectScope, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTutorialTour } from './useTutorialTour'
import { waitForElement } from './tutorialTour/targetHelpers'
import { TOUR_STEPS } from '../../../tutorial/steps'

vi.mock('vue', async (load) => ({ ...(await load<typeof import('vue')>()), provide: vi.fn() }))
vi.mock('./tutorialTour/targetHelpers', () => ({
  waitForElement: vi.fn(),
  getTourTargetSelector: (step: (typeof TOUR_STEPS)[number], mobile: boolean) =>
    mobile && step.mobileTarget ? step.mobileTarget : step.target,
  updateTourRectFromElement: () => ({ top: 10, left: 20, width: 300, height: 100 }),
}))
const scopes: ReturnType<typeof effectScope>[] = []
const disconnect = vi.fn()
const element = { scrollIntoView: vi.fn() } as unknown as HTMLElement
const setup = () => {
  const scope = effectScope()
  scopes.push(scope)
  const options = { steps: TOUR_STEPS, isMobile: ref(false), prepareStep: vi.fn() }
  return { options, ...scope.run(() => useTutorialTour(options))! }
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(waitForElement).mockResolvedValue(element)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect = disconnect
    },
  )
})
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop())
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})
const settle = async (promise?: Promise<void>) => {
  await vi.runAllTimersAsync()
  await promise
  await nextTick()
}

describe('tutorial target routing', () => {
  it('prepares and resolves each step, including backward navigation', async () => {
    const tour = setup()
    await settle(tour.activateTour([0, 1, 2, 3]))
    expect(tour.tourTargetFound.value).toBe(true)
    for (const step of TOUR_STEPS.slice(1)) {
      await settle(tour.handleTourNext())
      expect(tour.options.prepareStep).toHaveBeenLastCalledWith(step.id)
      expect(waitForElement).toHaveBeenLastCalledWith(step.target, 5000)
    }
    await settle(tour.handleTourPrev())
    expect(tour.currentTourStep.value?.id).toBe('review-evidence')
  })

  it('re-resolves the mobile target when the layout changes', async () => {
    const tour = setup()
    await settle(tour.activateTour([0, 1, 2, 3]))
    tour.options.isMobile.value = true
    await settle()
    expect(waitForElement).toHaveBeenLastCalledWith(TOUR_STEPS[0].mobileTarget, 5000)
    expect(tour.tourTargetFound.value).toBe(true)
  })

  it('leaves missing targets skippable and supports retry', async () => {
    vi.mocked(waitForElement).mockResolvedValueOnce(null)
    const tour = setup()
    await settle(tour.activateTour([0, 1]))
    expect(tour.tourActive.value).toBe(true)
    expect(tour.tourTargetFound.value).toBe(false)
    await settle(tour.handleTourRetry())
    expect(tour.tourTargetFound.value).toBe(true)
  })

  it('does not revive a skipped tour from a delayed target lookup', async () => {
    let resolve!: (value: HTMLElement) => void
    vi.mocked(waitForElement).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const tour = setup()
    const activation = tour.activateTour([0, 1])
    await nextTick()
    tour.stopTour()
    resolve(element)
    await settle(activation)
    expect(tour.tourActive.value).toBe(false)
    expect(tour.tourTargetFound.value).toBe(false)
    expect(tour.tourTargetRect.value).toBeNull()
  })

  it('disconnects target observation on finish', async () => {
    const tour = setup()
    await settle(tour.activateTour([0]))
    tour.stopTour()
    await nextTick()
    expect(disconnect).toHaveBeenCalled()
  })
})
