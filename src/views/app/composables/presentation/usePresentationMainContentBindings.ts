import { computed } from 'vue'
import type { UseAppPresentationBindingsOptions } from './types'

interface UsePresentationMainContentBindingsOptions {
  isMobile: UseAppPresentationBindingsOptions['isMobile']
  splitSize: UseAppPresentationBindingsOptions['splitSize']
  showTaskDrawer: UseAppPresentationBindingsOptions['showTaskDrawer']
  filteredTasks: UseAppPresentationBindingsOptions['filteredTasks']
  selectedTask: UseAppPresentationBindingsOptions['selectedTask']
  processViewMobileProps: UseAppPresentationBindingsOptions['processViewMobileProps']
  processViewDesktopProps: UseAppPresentationBindingsOptions['processViewDesktopProps']
  processViewEventHandlers: UseAppPresentationBindingsOptions['processViewEventHandlers']
  detailViewProps: UseAppPresentationBindingsOptions['detailViewProps']
  onMobileTaskSelect: UseAppPresentationBindingsOptions['onMobileTaskSelect']
  onToggleDetailView: UseAppPresentationBindingsOptions['onToggleDetailView']
}

export const usePresentationMainContentBindings = (
  options: UsePresentationMainContentBindingsOptions,
) => {
  const mainContentProps = computed(() => ({
    isMobile: options.isMobile.value,
    splitSize: options.splitSize.value,
    showTaskDrawer: options.showTaskDrawer.value,
    filteredTasks: options.filteredTasks.value,
    selectedTask: options.selectedTask.value,
    processViewMobileProps: options.processViewMobileProps.value,
    processViewDesktopProps: options.processViewDesktopProps.value,
    processViewEventHandlers: options.processViewEventHandlers,
    detailViewProps: options.detailViewProps.value,
    onMobileTaskSelect: options.onMobileTaskSelect,
    onToggleDetailView: options.onToggleDetailView,
  }))

  const mainContentEventHandlers = {
    'update:split-size': (value: number) => {
      options.splitSize.value = value
    },
    'update:show-task-drawer': (value: boolean) => {
      options.showTaskDrawer.value = value
    },
  }

  return {
    mainContentProps,
    mainContentEventHandlers,
  }
}
