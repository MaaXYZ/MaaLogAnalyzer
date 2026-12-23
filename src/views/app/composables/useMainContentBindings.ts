import { computed, type Ref } from 'vue'
import type { LogParser } from '@windsland52/maa-log-parser'
import type { NodeInfo, TaskInfo } from '../../../types'
import type { PrimaryLogFile, PrimaryLogSelectionOption } from '../../../utils/logFileDiscovery'
import type { BridgeOpenCropRequest } from './useBridgeTaskActions'
import type { BridgeRecognitionFrameCache, ProcessViewEventHandlers } from '../components/types'

interface UseMainContentBindingsOptions {
  filteredTasks: Ref<TaskInfo[]>
  selectedTask: Ref<TaskInfo | null>
  loading: Ref<boolean>
  parser: LogParser
  isVscodeLaunchEmbed: boolean
  bridgeRequestTaskDoc: ((task: string) => Promise<string | null>) | null
  bridgeRevealTask: ((task: string) => Promise<void>) | null
  pendingScrollNodeId: Ref<number | null>
  followLast: Ref<boolean>
  realtimeStreaming: Ref<boolean>
  realtimeParseFailed: Ref<boolean>
  showRealtimeStatus: boolean
  showReloadControls: boolean
  detailViewCollapsed: Ref<boolean>
  toggleDetailView: () => void
  selectedNode: Ref<NodeInfo | null>
  selectedFlowItemId: Ref<string | null>
  bridgeRecognitionImages: Ref<{ raw: string | null; draws: string[] } | null>
  bridgeRecognitionImageRefs: Ref<{ raw: number | null; draws: number[] } | null>
  bridgeRecognitionFrameCache?: BridgeRecognitionFrameCache
  bridgeRecognitionLoading: Ref<boolean>
  bridgeRecognitionError: Ref<string | null>
  bridgeNodeDefinition: Ref<string | null>
  bridgeNodeDefinitionLoading: Ref<boolean>
  bridgeNodeDefinitionError: Ref<string | null>
  bridgeOpenCrop: ((request: BridgeOpenCropRequest) => Promise<void>) | null
  handleSelectTask: (task: TaskInfo) => void
  handleFileUpload: (
    file: File | File[],
    selectPrimaryLogs?: (
      options: PrimaryLogSelectionOption[],
    ) => Promise<PrimaryLogSelectionOption[] | null>,
  ) => void | Promise<void>
  handleContentUpload: (
    content: string,
    errorImages?: Map<string, string>,
    visionImages?: Map<string, string>,
    waitFreezesImages?: Map<string, string>,
    primaryLogFiles?: PrimaryLogFile[],
  ) => void | Promise<void>
  handleSelectNode: (node: NodeInfo) => void
  handleSelectAction: (node: NodeInfo) => void
  handleSelectRecognition: (node: NodeInfo, attemptIndex: number) => void
  handleSelectFlowItem: (node: NodeInfo, flowItemId: string) => void
  handleFileLoadingStart: () => void
  handleFileLoadingEnd: () => void
  showTaskDrawer: Ref<boolean>
}

export const useMainContentBindings = (options: UseMainContentBindingsOptions) => {
  const processViewBaseProps = computed(() => ({
    tasks: options.filteredTasks.value,
    selectedTask: options.selectedTask.value,
    selectedNode: options.selectedNode.value,
    selectedFlowItemId: options.selectedFlowItemId.value,
    loading: options.loading.value,
    parser: options.parser,
    isVscodeLaunchEmbed: options.isVscodeLaunchEmbed,
    bridgeRequestTaskDoc: options.bridgeRequestTaskDoc,
    bridgeRevealTask: options.bridgeRevealTask,
    pendingScrollNodeId: options.pendingScrollNodeId.value,
    followLast: options.followLast.value,
    isRealtimeStreaming: options.realtimeStreaming.value,
    realtimeParseFailed: options.realtimeParseFailed.value,
    showRealtimeStatus: options.showRealtimeStatus,
    showReloadControls: options.showReloadControls,
  }))

  const processViewMobileProps = computed(() => ({
    ...processViewBaseProps.value,
    isMobile: true,
  }))

  const processViewDesktopProps = computed(() => ({
    ...processViewBaseProps.value,
    detailViewCollapsed: options.detailViewCollapsed.value,
    onExpandDetailView: options.toggleDetailView,
  }))

  const pauseFollow = () => {
    if (options.realtimeStreaming.value) options.followLast.value = false
  }

  const processViewEventHandlers: ProcessViewEventHandlers = {
    'select-task': options.handleSelectTask,
    // 失败任务卡上的“失败于 X”徽章：选中任务 → 选中失败节点 → 时间线滚动到该节点
    'locate-failure': (index, nodeId) => {
      const task = options.filteredTasks.value[index]
      if (!task) return
      pauseFollow()
      options.handleSelectTask(task)
      const node = (task.nodes || []).find((item) => item.node_id === nodeId)
      if (!node) return
      options.handleSelectNode(node)
      options.pendingScrollNodeId.value = nodeId
    },
    'upload-file': options.handleFileUpload,
    'upload-content': options.handleContentUpload,
    'select-node': options.handleSelectNode,
    'select-action': (node) => {
      pauseFollow()
      options.handleSelectAction(node)
    },
    'select-recognition': (node, index) => {
      pauseFollow()
      options.handleSelectRecognition(node, index)
    },
    'select-flow-item': (node, id) => {
      pauseFollow()
      options.handleSelectFlowItem(node, id)
    },
    'file-loading-start': options.handleFileLoadingStart,
    'file-loading-end': options.handleFileLoadingEnd,
    'open-task-drawer': () => {
      options.showTaskDrawer.value = true
    },
    'scroll-done': () => {
      options.pendingScrollNodeId.value = null
    },
    'update:follow-last': (value) => {
      options.followLast.value = value
    },
  }

  const detailViewProps = computed(() => ({
    selectedNode: options.selectedNode.value,
    selectedFlowItemId: options.selectedFlowItemId.value,
    // 详情面板空态用它渲染任务概要：失败节点与最慢节点可以直接点进详情
    selectedTask: options.selectedTask.value,
    onSelectNode: options.handleSelectNode,
    bridgeRecognitionImages: options.bridgeRecognitionImages.value,
    bridgeRecognitionImageRefs: options.bridgeRecognitionImageRefs.value,
    bridgeRecognitionFrameCache: options.bridgeRecognitionFrameCache,
    bridgeRecognitionLoading: options.bridgeRecognitionLoading.value,
    bridgeRecognitionError: options.bridgeRecognitionError.value,
    isVscodeLaunchEmbed: options.isVscodeLaunchEmbed,
    bridgeNodeDefinition: options.bridgeNodeDefinition.value,
    bridgeNodeDefinitionLoading: options.bridgeNodeDefinitionLoading.value,
    bridgeNodeDefinitionError: options.bridgeNodeDefinitionError.value,
    bridgeOpenCrop: options.bridgeOpenCrop,
  }))

  return {
    processViewMobileProps,
    processViewDesktopProps,
    detailViewProps,
    processViewEventHandlers,
  }
}
