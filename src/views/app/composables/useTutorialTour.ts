import { computed, nextTick, provide, ref, watch } from 'vue'
import { activeTourStepKey } from '../../../tutorial/types'
import { useTourSectionState } from './tutorialTour/sectionState'
import {
  getTourTargetSelector,
  updateTourRectFromElement,
  waitForElement,
} from './tutorialTour/targetHelpers'
import type { TourRect, TourStepLike, UseTutorialTourOptions } from './tutorialTour/types'

export const useTutorialTour = <T extends TourStepLike>(
  options: Omit<UseTutorialTourOptions, 'steps'> & { steps: T[] },
) => {
  const tourActive = ref(false)
  const activeTourStepIndexes = ref<number[]>([])
  const tourStepIndex = ref(0)
  const tourTargetFound = ref(false)
  const tourTargetElement = ref<HTMLElement | null>(null)
  const tourTargetRect = ref<TourRect | null>(null)
  const tourResolveRunId = ref(0)

  const currentTourSteps = computed(
    () => activeTourStepIndexes.value.map((i) => options.steps[i]).filter(Boolean) as T[],
  )
  const currentTourStep = computed<T | null>(
    () => currentTourSteps.value[tourStepIndex.value] ?? null,
  )

  const {
    currentTourSectionIndex,
    currentTourSectionTotal,
    currentTourSectionTitle,
    currentTourSectionStepTotal,
    currentTourSectionStepIndex,
  } = useTourSectionState(currentTourSteps, currentTourStep, tourStepIndex)

  provide(
    activeTourStepKey,
    computed(() => (tourActive.value ? (currentTourStep.value?.id ?? null) : null)),
  )

  const stopTour = () => {
    tourResolveRunId.value += 1
    tourActive.value = false
    tourTargetFound.value = false
    tourTargetElement.value = null
    tourTargetRect.value = null
    activeTourStepIndexes.value = []
    tourStepIndex.value = 0
  }

  const resolveCurrentTourTarget = async () => {
    const step = currentTourStep.value
    if (!tourActive.value || !step) return

    const runId = ++tourResolveRunId.value
    const targetSelector = getTourTargetSelector(step, options.isMobile.value)
    tourTargetFound.value = false
    tourTargetElement.value = null
    tourTargetRect.value = null
    options.prepareStep(step.id)

    await nextTick()

    const timeout = step.optional ? 1500 : 5000
    const el = await waitForElement(targetSelector, timeout)

    if (runId !== tourResolveRunId.value || !tourActive.value) {
      return
    }

    if (!el) {
      tourTargetFound.value = false
      tourTargetElement.value = null
      tourTargetRect.value = null
      return
    }

    el.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' })
    await new Promise((resolve) => setTimeout(resolve, 140))

    if (runId !== tourResolveRunId.value || !tourActive.value) {
      return
    }

    tourTargetElement.value = el
    tourTargetFound.value = true
    tourTargetRect.value = updateTourRectFromElement(el, currentTourStep.value)
  }

  const handleTourViewportChange = () => {
    if (!tourActive.value) return
    if (!tourTargetElement.value) return
    tourTargetRect.value = updateTourRectFromElement(tourTargetElement.value, currentTourStep.value)
  }

  watch(options.isMobile, () => {
    if (tourActive.value) void resolveCurrentTourTarget()
  })
  watch(tourTargetElement, (element, _, onCleanup) => {
    if (!element) return
    const observer = new ResizeObserver(handleTourViewportChange)
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  })

  const activateTour = async (indexes: number[]) => {
    activeTourStepIndexes.value = indexes
    tourStepIndex.value = 0
    tourActive.value = true
    await resolveCurrentTourTarget()
  }

  const handleTourPrev = async () => {
    if (tourStepIndex.value <= 0) return
    tourStepIndex.value -= 1
    await resolveCurrentTourTarget()
  }

  const handleTourNext = async () => {
    if (tourStepIndex.value >= currentTourSteps.value.length - 1) return
    tourStepIndex.value += 1
    await resolveCurrentTourTarget()
  }

  const handleTourRetry = async () => {
    await resolveCurrentTourTarget()
  }

  return {
    tourActive,
    activeTourStepIndexes,
    tourStepIndex,
    tourTargetFound,
    tourTargetRect,
    currentTourSteps,
    currentTourStep,
    currentTourSectionIndex,
    currentTourSectionTotal,
    currentTourSectionTitle,
    currentTourSectionStepIndex,
    currentTourSectionStepTotal,
    stopTour,
    handleTourViewportChange,
    activateTour,
    handleTourPrev,
    handleTourNext,
    handleTourRetry,
  }
}
