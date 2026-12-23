import type { UseBridgeRuntimeOptions } from './bridgeRuntime/types'
import { useBridgeRuntime } from './useBridgeRuntime'

type RuntimeOptionOverrides = Omit<
  UseBridgeRuntimeOptions,
  'parseIntervalMs' | 'snapshotTimeoutMs' | 'snapshotMaxBatchSize' | 'onRealtimeStartReset'
>

export interface UseAppRuntimeOrchestrationOptions extends RuntimeOptionOverrides {
  resetParserDebugAssets: () => void
  resetAnalysisState: () => void
}

const REALTIME_PARSE_INTERVAL_MS = 100
const REALTIME_SNAPSHOT_REQUEST_TIMEOUT_MS = 12000
const REALTIME_SNAPSHOT_MAX_BATCH_SIZE = 300

export const useAppRuntimeOrchestration = (options: UseAppRuntimeOrchestrationOptions) => {
  const bridgeRuntimeOptions = {
    bridgeEnabled: options.bridgeEnabled,
    appEmbedMode: options.appEmbedMode,
    isVscodeLaunchEmbed: options.isVscodeLaunchEmbed,
    bridgeThemeUpdatedEvent: options.bridgeThemeUpdatedEvent,
    parseIntervalMs: REALTIME_PARSE_INTERVAL_MS,
    snapshotTimeoutMs: REALTIME_SNAPSHOT_REQUEST_TIMEOUT_MS,
    snapshotMaxBatchSize: REALTIME_SNAPSHOT_MAX_BATCH_SIZE,
    parser: options.parser,
    selectedNode: options.selectedNode,
    selectedFlowItemId: options.selectedFlowItemId,
    asRecord: options.asRecord,
    toFiniteNumber: options.toFiniteNumber,
    toPositiveInteger: options.toPositiveInteger,
    toTrimmedNonEmptyString: options.toTrimmedNonEmptyString,
    getErrorMessage: options.getErrorMessage,
    buildNodeFlowItems: options.buildNodeFlowItems,
    flattenFlowItems: options.flattenFlowItems,
    applyParsedTasks: options.applyParsedTasks,
    onRealtimeStartReset: () => {
      options.resetParserDebugAssets()
      options.parser.resetParsedEvents()
      options.resetAnalysisState()
    },
  }

  const {
    stopRealtimeSession,
    cleanupRealtimeSession,
    realtimeStreaming,
    realtimeParseFailed,
    bridgeRecognitionImages,
    bridgeRecognitionImageRefs,
    bridgeRecognitionLoading,
    bridgeRecognitionError,
    bridgeRecognitionFrameCache,
    invalidateBridgeRecognitionLoad,
    clearBridgeRecognitionState,
    bridgeNodeDefinition,
    bridgeNodeDefinitionLoading,
    bridgeNodeDefinitionError,
    invalidateBridgeNodeDefinitionLoad,
    clearBridgeNodeDefinitionState,
    bridgeRequestTaskDoc,
    bridgeRevealTask,
    bridgeOpenCrop,
    clearBridgeImageCache,
    clearBridgeTaskDocCache,
    clearBridgeRecognitionFrameCache,
  } = useBridgeRuntime(bridgeRuntimeOptions)

  const handleAppCleanup = () => {
    invalidateBridgeRecognitionLoad()
    invalidateBridgeNodeDefinitionLoad()
    clearBridgeRecognitionState()
    clearBridgeNodeDefinitionState()
    clearBridgeImageCache()
    clearBridgeTaskDocCache()
    clearBridgeRecognitionFrameCache()
    cleanupRealtimeSession()
    options.resetParserDebugAssets()
  }

  return {
    stopRealtimeSession,
    realtimeStreaming,
    realtimeParseFailed,
    bridgeRecognitionImages,
    bridgeRecognitionImageRefs,
    bridgeRecognitionLoading,
    bridgeRecognitionError,
    bridgeRecognitionFrameCache,
    bridgeNodeDefinition,
    bridgeNodeDefinitionLoading,
    bridgeNodeDefinitionError,
    bridgeRequestTaskDoc,
    bridgeRevealTask,
    bridgeOpenCrop,
    handleAppCleanup,
  }
}
