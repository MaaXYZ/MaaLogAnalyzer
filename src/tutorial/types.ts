import type { InjectionKey, Ref } from 'vue'

export const activeTourStepKey: InjectionKey<Readonly<Ref<string | null>>> =
  Symbol('activeTourStep')

export type TourPlacement = 'auto' | 'top' | 'right' | 'bottom' | 'left'

export type TourAction = 'none' | 'selectFirstTask' | 'selectFirstNode'

export interface TourStep {
  id: string
  sectionId: string
  sectionTitle: string
  title: string
  content: string
  mobileContent?: string
  target: string
  mobileTarget?: string
  placement?: TourPlacement
  padding?: number
  action?: TourAction
  optional?: boolean
  sinceVersion?: number
  nextLabel?: string
  prevLabel?: string
}
