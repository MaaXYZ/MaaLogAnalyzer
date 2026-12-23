<script setup lang="ts">
import type { TaskInfo } from '../../../types'
import MobileTaskDrawer from './MobileTaskDrawer.vue'
import ProcessDetailSplit from './ProcessDetailSplit.vue'
import type {
  DetailViewForwardProps,
  ProcessViewEventHandlers,
  ProcessViewForwardProps,
} from './types'

defineProps<{
  isMobile: boolean
  splitSize: number
  showTaskDrawer: boolean
  filteredTasks: TaskInfo[]
  selectedTask: TaskInfo | null
  processViewMobileProps: ProcessViewForwardProps
  processViewDesktopProps: ProcessViewForwardProps
  processViewEventHandlers: ProcessViewEventHandlers
  detailViewProps: DetailViewForwardProps
  onMobileTaskSelect: (task: TaskInfo) => void
  onToggleDetailView: () => void
}>()

const emit = defineEmits<{
  'update:splitSize': [value: number]
  'update:showTaskDrawer': [value: boolean]
}>()
</script>

<template>
  <div data-tour="analysis-main" style="flex: 1; min-height: 0">
    <process-detail-split
      :split-size="splitSize"
      detail-title="详细信息"
      :process-view-props="isMobile ? processViewMobileProps : processViewDesktopProps"
      :process-view-event-handlers="processViewEventHandlers"
      :detail-view-props="detailViewProps"
      :show-detail-panel="filteredTasks.length > 0"
      @update:split-size="emit('update:splitSize', $event)"
      @toggle-detail="onToggleDetailView"
    />
    <mobile-task-drawer
      v-if="isMobile"
      :show="showTaskDrawer"
      :tasks="filteredTasks"
      :selected-task="selectedTask"
      @update:show="emit('update:showTaskDrawer', $event)"
      @select-task="
        (task) => {
          if (processViewMobileProps.isRealtimeStreaming)
            processViewEventHandlers['update:follow-last'](false)
          onMobileTaskSelect(task)
        }
      "
    />
  </div>
</template>
