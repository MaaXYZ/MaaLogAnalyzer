import type { LogParser } from '@windsland52/maa-log-parser'
import type { NodeInfo, TaskInfo } from '../../../types'
import type { PrimaryLogFile, PrimaryLogSelectionOption } from '../../../utils/logFileDiscovery'
import type { BridgeOpenCropRequest } from '../composables/useBridgeTaskActions'
import type { BridgeRecognitionImageState } from '../utils/bridgeImageParsing'

export interface BridgeRecognitionFrameCache {
  get: (taskId: number, recoId: number) => BridgeRecognitionImageState | null
  prefetch: (taskId: number, recoId: number) => Promise<void>
  available: () => boolean
}

export type UploadFileHandler = (
  file: File | File[],
  selectPrimaryLogs?: (
    options: PrimaryLogSelectionOption[],
  ) => Promise<PrimaryLogSelectionOption[] | null>,
) => void | Promise<void>
export type UploadContentHandler = (
  content: string,
  errorImages?: Map<string, string>,
  visionImages?: Map<string, string>,
  waitFreezesImages?: Map<string, string>,
  primaryLogFiles?: PrimaryLogFile[],
) => void | Promise<void>

export interface ProcessViewForwardProps {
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
}

export interface ProcessViewEventHandlers {
  'select-task': (task: TaskInfo) => void
  'locate-failure': (index: number, nodeId: number) => void
  'upload-file': UploadFileHandler
  'upload-content': UploadContentHandler
  'select-node': (node: NodeInfo) => void
  'select-action': (node: NodeInfo) => void
  'select-recognition': (node: NodeInfo, attemptIndex: number) => void
  'select-flow-item': (node: NodeInfo, flowItemId: string) => void
  'file-loading-start': () => void
  'file-loading-end': () => void
  'open-task-drawer': () => void
  'scroll-done': () => void
  'update:follow-last': (value: boolean) => void
}

export interface DetailViewForwardProps {
  selectedNode: NodeInfo | null
  selectedFlowItemId: string | null
  // 没选中节点时，详情面板用它显示「任务概要」（失败节点、最慢节点）
  selectedTask?: TaskInfo | null
  onSelectNode?: (node: NodeInfo) => void
  bridgeRecognitionImages: {
    raw: string | null
    draws: string[]
  } | null
  bridgeRecognitionImageRefs: {
    raw: number | null
    draws: number[]
  } | null
  bridgeRecognitionFrameCache?: BridgeRecognitionFrameCache
  bridgeRecognitionLoading: boolean
  bridgeRecognitionError: string | null
  isVscodeLaunchEmbed: boolean
  bridgeNodeDefinition: string | null
  bridgeNodeDefinitionLoading: boolean
  bridgeNodeDefinitionError: string | null
  bridgeOpenCrop: ((request: BridgeOpenCropRequest) => Promise<void>) | null
}
