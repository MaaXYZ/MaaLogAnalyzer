import { inject, ref, watch, type Ref } from 'vue'
import { activeTourStepKey } from '../../../tutorial/types'
import { layoutResetGeneration, PROCESS_LAYOUT_STORAGE_KEY } from '../../../utils/layoutPersistence'

interface ProcessLayoutState {
  taskListCollapsed?: boolean
  taskListSize?: number
  taskListSavedSize?: number
}

const clampLayoutSize = (value: unknown, min: number, max: number, fallback: number) => {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

export const isPersistedLayoutCollapsed = (value: unknown) => value === true

const readProcessLayoutState = (): ProcessLayoutState => {
  try {
    const raw = localStorage.getItem(PROCESS_LAYOUT_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as ProcessLayoutState
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const saveProcessLayoutState = (state: ProcessLayoutState) => {
  try {
    localStorage.setItem(PROCESS_LAYOUT_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore write errors
  }
}

export const useProcessLayout = (options: { detailViewCollapsed: Ref<boolean | undefined> }) => {
  const processLayoutState = readProcessLayoutState()

  const taskListCollapsed = ref(isPersistedLayoutCollapsed(processLayoutState.taskListCollapsed))
  const taskListSize = ref(
    taskListCollapsed.value ? 0 : clampLayoutSize(processLayoutState.taskListSize, 0, 0.4, 0.25),
  )
  const taskListSavedSize = ref(
    clampLayoutSize(processLayoutState.taskListSavedSize, 0.05, 0.4, 0.25),
  )

  const toggleTaskList = () => {
    if (taskListCollapsed.value) {
      taskListSize.value = taskListSavedSize.value
      taskListCollapsed.value = false
    } else {
      taskListSavedSize.value = taskListSize.value
      taskListSize.value = 0
      taskListCollapsed.value = true
    }
  }

  const tourStep = inject(activeTourStepKey, null)
  watch(
    () => tourStep?.value,
    (id) => {
      if (id === 'review-task' && taskListCollapsed.value) toggleTaskList()
    },
    { immediate: true },
  )

  watch(options.detailViewCollapsed, (detailCollapsed) => {
    if (!taskListCollapsed.value) {
      if (detailCollapsed) {
        taskListSize.value = 0.15
        taskListSavedSize.value = 0.15
      } else {
        taskListSize.value = 0.25
        taskListSavedSize.value = 0.25
      }
    }
  })

  watch(
    [taskListCollapsed, taskListSize, taskListSavedSize],
    ([taskCollapsed, taskSize, taskSaved]) => {
      saveProcessLayoutState({
        taskListCollapsed: taskCollapsed,
        taskListSize: clampLayoutSize(taskSize, 0, 0.4, 0.25),
        taskListSavedSize: clampLayoutSize(taskSaved, 0.05, 0.4, 0.25),
      })
    },
  )

  watch(layoutResetGeneration, () => {
    taskListCollapsed.value = false
    taskListSize.value = 0.25
    taskListSavedSize.value = 0.25
  })

  return {
    taskListCollapsed,
    taskListSize,
    toggleTaskList,
  }
}
