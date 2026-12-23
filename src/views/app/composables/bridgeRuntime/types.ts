import type { Ref } from 'vue'
import type { NodeInfo, TaskInfo, UnifiedFlowItem } from '../../../../types'
import type { LogParser } from '@windsland52/maa-log-parser'

export interface UseBridgeRuntimeOptions {
  bridgeEnabled: boolean
  appEmbedMode: string
  isVscodeLaunchEmbed: boolean
  bridgeThemeUpdatedEvent: string
  parseIntervalMs: number
  snapshotTimeoutMs: number
  snapshotMaxBatchSize: number
  parser: LogParser
  selectedNode: Ref<NodeInfo | null>
  selectedFlowItemId: Ref<string | null>
  asRecord: (value: unknown) => Record<string, unknown> | null
  toFiniteNumber: (value: unknown, fallback: number) => number
  toPositiveInteger: (value: unknown) => number | null
  toTrimmedNonEmptyString: (value: unknown) => string | null
  getErrorMessage: (error: unknown) => string
  buildNodeFlowItems: (node: NodeInfo) => UnifiedFlowItem[]
  flattenFlowItems: (
    items: UnifiedFlowItem[] | undefined,
    output?: UnifiedFlowItem[],
  ) => UnifiedFlowItem[]
  applyParsedTasks: (tasks: TaskInfo[], preserveSelection: boolean) => void
  onRealtimeStartReset: () => void
}
