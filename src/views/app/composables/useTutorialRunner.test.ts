import { ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTutorialRunner } from './useTutorialRunner'
import { TOUR_STEPS, TOUR_VERSION } from '../../../tutorial/steps'

const setup = (taskCount = 1, saved: string | null = null) => {
  vi.stubGlobal('localStorage', { getItem: vi.fn(() => saved), setItem: vi.fn() })
  const options = {
    loading: ref(false),
    showAboutModal: ref(false),
    getTasksLength: vi.fn(() => taskCount),
    processLogContent: vi.fn(async () => {
      taskCount = 1
    }),
    activateTour: vi.fn(async (_indexes: number[]) => {}),
    stopTour: vi.fn(),
    currentTourStepIds: () => TOUR_STEPS.map((step) => step.id),
    tutorialSteps: TOUR_STEPS,
    loadTutorialSampleLog: vi.fn(async () => 'sample'),
    tutorialStorageKey: 'tour',
    tutorialVersion: TOUR_VERSION,
    tutorialAutoStartEnabled: true,
    onError: vi.fn(),
  }
  return { options, ...useTutorialRunner(options) }
}
afterEach(() => vi.unstubAllGlobals())

describe('tutorial walkthrough', () => {
  it('uses the loaded log without parsing or replacing its assets', async () => {
    const tour = setup()
    await tour.startTour()
    expect(tour.options.loadTutorialSampleLog).not.toHaveBeenCalled()
    expect(tour.options.processLogContent).not.toHaveBeenCalled()
    expect(tour.options.activateTour).toHaveBeenCalledWith([0, 1, 2, 3])
    expect(tour.options.loading.value).toBe(false)
  })

  it('loads the built-in sample only for an empty workspace', async () => {
    const tour = setup(0)
    await tour.startTour()
    expect(tour.options.processLogContent).toHaveBeenCalledWith('sample')
    expect(tour.options.activateTour).toHaveBeenCalledOnce()
    expect(tour.tutorialLoadingSample.value).toBe(false)
  })

  it('does not overwrite a log received while importing the sample', async () => {
    const tour = setup(0)
    tour.options.loadTutorialSampleLog.mockImplementation(async () => {
      tour.options.getTasksLength.mockReturnValue(2)
      return 'sample'
    })
    await tour.startTour()
    expect(tour.options.processLogContent).not.toHaveBeenCalled()
    expect(tour.options.activateTour).toHaveBeenCalledOnce()
  })

  it('shows the new workflow to people who completed the old tutorial', async () => {
    const tour = setup(1, '3')
    await tour.startTour(true)
    expect(tour.options.activateTour).toHaveBeenCalledWith([0, 1, 2, 3])
  })

  it('does not load a sample when no steps are pending, but permits manual replay', async () => {
    const tour = setup(0, String(TOUR_VERSION))
    await tour.startTour(true)
    expect(tour.options.loadTutorialSampleLog).not.toHaveBeenCalled()
    expect(tour.options.activateTour).not.toHaveBeenCalled()
    await tour.startTour()
    expect(tour.options.activateTour).toHaveBeenCalledWith([0, 1, 2, 3])
  })

  it.each(['handleTourSkip', 'handleTourFinish'] as const)(
    '%s persists completion and closes the tour',
    (action) => {
      const tour = setup()
      tour[action]()
      expect(tour.options.stopTour).toHaveBeenCalledOnce()
      expect(JSON.parse(vi.mocked(localStorage.setItem).mock.calls[0][1])).toMatchObject({
        completedVersion: TOUR_VERSION,
        completedStepIds: TOUR_STEPS.map((step) => step.id),
      })
    },
  )

  it('releases the loading state when the sample fails', async () => {
    const tour = setup(0)
    tour.options.loadTutorialSampleLog.mockRejectedValue(new Error('unavailable'))
    await tour.startTour()
    expect(tour.options.onError).toHaveBeenCalledWith('unavailable')
    expect(tour.options.activateTour).not.toHaveBeenCalled()
    expect(tour.options.loading.value).toBe(false)
    expect(tour.tutorialLoadingSample.value).toBe(false)
  })

  it('does not clear a new file loading state while the first step resolves', async () => {
    const tour = setup()
    tour.options.activateTour.mockImplementation(async () => {
      tour.options.loading.value = true
    })
    await tour.startTour()
    expect(tour.options.loading.value).toBe(true)
  })

  it('does not start during an existing file load', async () => {
    const tour = setup(0)
    tour.options.loading.value = true
    await tour.startTour()
    expect(tour.options.loadTutorialSampleLog).not.toHaveBeenCalled()
    expect(tour.options.loading.value).toBe(true)
  })
})
