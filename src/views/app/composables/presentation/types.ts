import type { ComputedRef, Ref } from 'vue'
import type { TaskInfo, TaskSummary } from '../../../../types'
import type { TourStep } from '../../../../tutorial/types'
import type {
  DetailViewForwardProps,
  ProcessViewEventHandlers,
  ProcessViewForwardProps,
} from '../../components/types'

export interface UseAppPresentationBindingsOptions {
  propsIsDark: Ref<boolean>
  onToggleTheme: () => void
  isMobile: Ref<boolean>
  isVscodeLaunchEmbed: boolean
  showTaskDrawer: Ref<boolean>
  showSettingsModal: Ref<boolean>
  showAboutModal: Ref<boolean>
  showFileLoadingModal: Ref<boolean>
  showParsingModal: Ref<boolean>
  splitSize: Ref<number>
  filteredTasks: Ref<TaskInfo[]>
  selectedTask: Ref<TaskInfo | null>
  processViewMobileProps: ComputedRef<ProcessViewForwardProps>
  processViewDesktopProps: ComputedRef<ProcessViewForwardProps>
  processViewEventHandlers: ProcessViewEventHandlers
  detailViewProps: ComputedRef<DetailViewForwardProps>
  onMobileTaskSelect: (task: TaskInfo) => void
  onToggleDetailView: () => void
  modalWidth: Ref<string>
  modalWidthSmall: Ref<string>
  parseProgress: Ref<number>
  parseTaskSummaries: Ref<TaskSummary[]>
  parseInputsProgress: Ref<{ parsedInputs: number; totalInputs: number }>
  tourActive: Ref<boolean>
  currentTourStep: Ref<TourStep | null>
  tourStepIndex: Ref<number>
  currentTourStepsLength: () => number
  currentTourSectionTitle: Ref<string>
  currentTourSectionIndex: Ref<number>
  currentTourSectionTotal: Ref<number>
  currentTourSectionStepIndex: Ref<number>
  currentTourSectionStepTotal: Ref<number>
  tourTargetRect: Ref<{
    top: number
    left: number
    width: number
    height: number
  } | null>
  tourTargetFound: Ref<boolean>
  appEmbedMode: string
  bridgeEnabled: boolean
  tutorialLoadingSample: Ref<boolean>
  version: string
  handleTourPrev: () => void
  handleTourNext: () => void
  handleTourRetry: () => void
  handleTourFinish: () => void
  handleTourSkip: () => void
  openTutorialFromAbout: () => void
}
