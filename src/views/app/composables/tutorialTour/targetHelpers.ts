import type { TourRect, TourStepLike } from './types'

export const waitForElement = async (
  selector: string,
  timeoutMs: number,
): Promise<HTMLElement | null> => {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const found = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
      (element) => element.getClientRects().length > 0,
    )
    if (found) return found
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
  return null
}

export const updateTourRectFromElement = (el: HTMLElement, step: TourStepLike | null): TourRect => {
  const rect = el.getBoundingClientRect()
  const padding = step?.padding ?? 8
  const top = Math.max(4, rect.top - padding)
  const left = Math.max(4, rect.left - padding)
  const width = Math.max(0, Math.min(window.innerWidth - 4, rect.right + padding) - left)
  const height = Math.max(0, Math.min(window.innerHeight - 4, rect.bottom + padding) - top)
  return { top, left, width, height }
}

export const getTourTargetSelector = (step: TourStepLike, isMobile: boolean) => {
  return isMobile && step.mobileTarget ? step.mobileTarget : step.target
}
