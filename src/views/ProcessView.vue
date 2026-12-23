<script setup lang="ts">
import { ref, watch } from 'vue'
import { NCard } from 'naive-ui'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import type { TaskInfo, NodeInfo } from '../types'
import type { LogParser } from '@windsland52/maa-log-parser'
import type { PrimaryLogFile, PrimaryLogSelectionOption } from '../utils/logFileDiscovery'
import { useProcessViewController } from './process/composables/useProcessViewController'
import { useHotkeys } from '../composables/useHotkeys'
import { resolveTaskNavStepIndex } from './process/utils/taskNavStep'
import ProcessMobileToolbar from './process/components/ProcessMobileToolbar.vue'
import ProcessContentSection from './process/components/ProcessContentSection.vue'
import PrimaryLogSelectionModal from './process/components/PrimaryLogSelectionModal.vue'

const props = defineProps<{
  tasks: TaskInfo[]
  selectedTask: TaskInfo | null
  selectedNode?: NodeInfo | null
  selectedFlowItemId?: string | null
  loading: boolean
  parser: LogParser
  detailViewCollapsed?: boolean
  onExpandDetailView?: () => void
  isMobile?: boolean
  pendingScrollNodeId?: number | null
  followLast?: boolean
  isRealtimeStreaming?: boolean
  realtimeParseFailed?: boolean
  showRealtimeStatus?: boolean
  showReloadControls?: boolean
  isVscodeLaunchEmbed?: boolean
  bridgeRequestTaskDoc?: ((task: string) => Promise<string | null>) | null
  bridgeRevealTask?: ((task: string) => Promise<void>) | null
}>()

const emit = defineEmits<{
  'select-task': [task: TaskInfo]
  'locate-failure': [index: number, nodeId: number]
  'upload-file': [
    file: File | File[],
    selectPrimaryLogs?: (
      options: PrimaryLogSelectionOption[],
    ) => Promise<PrimaryLogSelectionOption[] | null>,
  ]
  'upload-content': [
    content: string,
    errorImages?: Map<string, string>,
    visionImages?: Map<string, string>,
    waitFreezesImages?: Map<string, string>,
    primaryLogFiles?: PrimaryLogFile[],
  ]
  'select-node': [node: NodeInfo]
  'select-action': [node: NodeInfo]
  'select-recognition': [node: NodeInfo, attemptIndex: number]
  'select-flow-item': [node: NodeInfo, flowItemId: string]
  'file-loading-start': []
  'file-loading-end': []
  'open-task-drawer': []
  'scroll-done': []
  'update:follow-last': [value: boolean]
}>()

const followLastModel = ref(props.followLast ?? true)

watch(
  () => props.followLast,
  (value) => {
    if (typeof value === 'boolean') followLastModel.value = value
  },
  { flush: 'sync' },
)

watch(
  followLastModel,
  (value) => {
    if (value !== props.followLast) emit('update:follow-last', value)
  },
  { flush: 'sync' },
)

let resolvePrimaryLogSelection: ((options: PrimaryLogSelectionOption[] | null) => void) | null =
  null
const showPrimaryLogSelection = ref(false)
const primaryLogSelectionOptions = ref<PrimaryLogSelectionOption[]>([])

const selectPrimaryLogs = (options: PrimaryLogSelectionOption[]) => {
  if (options.length <= 1) {
    return Promise.resolve(options)
  }
  primaryLogSelectionOptions.value = options
  showPrimaryLogSelection.value = true
  return new Promise<PrimaryLogSelectionOption[] | null>((resolve) => {
    resolvePrimaryLogSelection = resolve
  })
}

const handlePrimaryLogSelectionConfirm = (options: PrimaryLogSelectionOption[]) => {
  showPrimaryLogSelection.value = false
  resolvePrimaryLogSelection?.(options)
  resolvePrimaryLogSelection = null
  primaryLogSelectionOptions.value = []
}

const handlePrimaryLogSelectionCancel = () => {
  showPrimaryLogSelection.value = false
  resolvePrimaryLogSelection?.(null)
  resolvePrimaryLogSelection = null
  primaryLogSelectionOptions.value = []
}

const {
  settings,
  isInTauri,
  isInVSCode,
  isRealtimeStreaming,
  showRealtimeStatus,
  showReloadControls,
  taskListCollapsed,
  taskListSize,
  toggleTaskList,
  activeTaskIndex,
  followLast,
  currentNodes,
  handleTabChange,
  toggleFollowLast,
  stopFollowOnScrollUp,
  safeScrollToItem,
  folderInputRef,
  fileInputRef,
  reloadOptions,
  handleDrop,
  handleDragOver,
  handleFolderChange,
  handleFileInputChange,
  handleReloadSelect,
  handleTauriOpen,
  handleTauriOpenFolder,
  handleVSCodeOpen,
  handleVSCodeOpenFolder,
  handleNodeClick,
  handleActionClick,
  handleRecognitionClick,
  handleFlowItemClick,
  handleVirtualScrollerMounted,
  setTaskListPanelRef,
} = useProcessViewController({
  props,
  followLast: followLastModel,
  selectPrimaryLogs,
  emitters: {
    onSelectTask: (task) => emit('select-task', task),
    onUploadFile: (file, requestedSelectPrimaryLogs) =>
      emit('upload-file', file, requestedSelectPrimaryLogs ?? selectPrimaryLogs),
    onUploadContent: (content, errorImages, visionImages, waitFreezesImages, primaryLogFiles) => {
      emit('upload-content', content, errorImages, visionImages, waitFreezesImages, primaryLogFiles)
    },
    onSelectNode: (node: NodeInfo) => {
      stopFollowOnScrollUp()
      emit('select-node', node)
    },
    onSelectAction: (node: NodeInfo) => emit('select-action', node),
    onSelectRecognition: (node: NodeInfo, attemptIndex: number) => {
      emit('select-recognition', node, attemptIndex)
    },
    onSelectFlowItem: (node: NodeInfo, flowItemId: string) => {
      emit('select-flow-item', node, flowItemId)
    },
    onFileLoadingStart: () => emit('file-loading-start'),
    onFileLoadingEnd: () => emit('file-loading-end'),
    onScrollDone: () => emit('scroll-done'),
  },
})

// [ / ] 切换任务（顺序同任务列表，两端夹住）。Shift 变体一并注册，
// 兼容 [ ] 需要 Shift 或位于其他键位的布局。
// ignoreRepeat：切换任务要重建整个视图，长按连发会让请求堆积、手感发凝，所以只认单次按下。
const stepTask = (delta: number) => {
  const index = resolveTaskNavStepIndex(props.tasks.length, activeTaskIndex.value, delta)
  if (index == null) return
  handleTabChange(index)
}

useHotkeys({
  enabled: () => props.tasks.length > 1,
  bindings: () => [
    { key: '[', shift: false, ignoreRepeat: true, run: () => stepTask(-1) },
    { key: '[', shift: true, ignoreRepeat: true, run: () => stepTask(-1) },
    { key: ']', shift: false, ignoreRepeat: true, run: () => stepTask(1) },
    { key: ']', shift: true, ignoreRepeat: true, run: () => stepTask(1) },
  ],
})

const seekNode = (index: number, flowItemId?: string) => {
  if (index === -1 && props.selectedTask) {
    stopFollowOnScrollUp()
    emit('select-task', props.selectedTask)
    void safeScrollToItem(0)
    return
  }
  const node = currentNodes.value[index]
  if (!node) return
  if (flowItemId) handleFlowItemClick(node, flowItemId)
  else handleNodeClick(node)
  void safeScrollToItem(index)
}

defineExpose({ seekNode })

void folderInputRef
void fileInputRef
</script>

<template>
  <n-card
    class="analysis-root-card"
    data-tour="analysis-process-root"
    :bordered="false"
    style="height: 100%; overflow: visible"
    :content-style="{
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      overflow: 'visible',
      padding: tasks.length ? '0' : undefined,
    }"
  >
    <!-- 移动端工具栏 -->
    <process-mobile-toolbar
      v-if="isMobile && tasks.length > 0"
      :selected-task-entry="selectedTask?.entry || ''"
      :show-realtime-status="showRealtimeStatus || props.isVscodeLaunchEmbed === true"
      :is-realtime-streaming="isRealtimeStreaming"
      :realtime-parse-failed="props.realtimeParseFailed === true"
      :follow-last="followLast"
      :show-reload-controls="showReloadControls"
      :reload-options="reloadOptions"
      @open-task-drawer="emit('open-task-drawer')"
      @toggle-follow="toggleFollowLast"
      @reload-select="handleReloadSelect"
    />

    <process-content-section
      :tasks="tasks"
      :selected-task="selectedTask"
      :selected-node="selectedNode"
      :selected-flow-item-id="selectedFlowItemId"
      :is-mobile="isMobile"
      :settings-display-mode="settings.displayMode"
      :detail-view-collapsed="!!detailViewCollapsed"
      :show-detail-button="!!onExpandDetailView"
      :is-vscode-launch-embed="props.isVscodeLaunchEmbed"
      :bridge-request-task-doc="props.bridgeRequestTaskDoc"
      :bridge-reveal-task="props.bridgeRevealTask"
      :is-in-tauri="isInTauri"
      :is-in-v-s-code="isInVSCode"
      :show-reload-controls="showReloadControls"
      :reload-options="reloadOptions"
      :current-nodes="currentNodes"
      :show-realtime-status="showRealtimeStatus"
      :is-realtime-streaming="isRealtimeStreaming"
      :realtime-parse-failed="props.realtimeParseFailed === true"
      :follow-last="followLast"
      :pending-scroll-node-id="pendingScrollNodeId"
      :task-list-collapsed="taskListCollapsed"
      :task-list-size="taskListSize"
      :active-task-index="activeTaskIndex"
      :set-task-list-panel-ref="setTaskListPanelRef"
      :on-tauri-open="handleTauriOpen"
      :on-tauri-open-folder="handleTauriOpenFolder"
      :on-v-s-code-open="handleVSCodeOpen"
      :on-v-s-code-open-folder="handleVSCodeOpenFolder"
      :on-drop="handleDrop"
      :on-drag-over="handleDragOver"
      :on-reload-select="handleReloadSelect"
      :on-scroller-mounted="handleVirtualScrollerMounted"
      :on-select-node="handleNodeClick"
      :on-select-action="handleActionClick"
      :on-select-recognition="handleRecognitionClick"
      :on-select-flow-item="handleFlowItemClick"
      :on-update-task-list-size="(value) => (taskListSize = value)"
      :on-toggle-task-list="toggleTaskList"
      :on-expand-detail="() => onExpandDetailView?.()"
      :on-select-task-index="handleTabChange"
      :on-locate-task-failure="(index, nodeId) => emit('locate-failure', index, nodeId)"
      :on-toggle-follow="toggleFollowLast"
      :on-manual-scroll-up="stopFollowOnScrollUp"
      :safe-scroll-to-item="safeScrollToItem"
    />

    <primary-log-selection-modal
      :show="showPrimaryLogSelection"
      :options="primaryLogSelectionOptions"
      @confirm="handlePrimaryLogSelectionConfirm"
      @cancel="handlePrimaryLogSelectionCancel"
    />

    <!-- Web 环境下的全局隐藏文件选择输入框 -->
    <input
      v-if="!isInTauri"
      ref="fileInputRef"
      type="file"
      multiple
      accept=".log,.log.gz,.txt,.jsonl,.zip"
      style="display: none"
      @change="handleFileInputChange"
    />
    <input
      v-if="!isInTauri"
      ref="folderInputRef"
      type="file"
      webkitdirectory
      style="display: none"
      @change="handleFolderChange"
    />
  </n-card>
</template>

<style scoped>
/* Fix Naive UI scrollbar container background in light mode */
:deep(.n-scrollbar-container) {
  background-color: transparent !important;
}

:deep(.n-scrollbar-content) {
  background-color: transparent !important;
}

:deep(.n-card__content) {
  background-color: transparent !important;
}

:deep(.analysis-root-card.n-card) {
  background-color: transparent !important;
  border-color: transparent !important;
  box-shadow: none !important;
}
</style>
