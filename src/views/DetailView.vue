<script setup lang="ts">
import { inject, ref, watch, nextTick } from 'vue'
import { executionPreviewKey } from './process/composables/useExecutionTrack'
import { NCard, NFlex, NScrollbar, NEmpty } from 'naive-ui'
import type { ScrollbarInst } from 'naive-ui'
import type { NodeInfo, TaskInfo } from '../types'
import { useDetailViewController } from './detail/composables/useDetailViewController'
import type { BridgeOpenCropRequest } from './detail/composables/types'
import RecognitionDetailCard from './detail/components/RecognitionDetailCard.vue'
import ActionDetailCard from './detail/components/ActionDetailCard.vue'
import FlowFallbackCard from './detail/components/FlowFallbackCard.vue'
import NodeDetailCard from './detail/components/NodeDetailCard.vue'
import FocusDetailCard from './detail/components/FocusDetailCard.vue'
import TaskOverviewCard from './detail/components/TaskOverviewCard.vue'

const preview = inject(executionPreviewKey, null)
const props = defineProps<{
  selectedNode: NodeInfo | null
  selectedFlowItemId?: string | null
  // 未选中节点时的兜底内容：先给「任务概要」，再退回到空态提示
  selectedTask?: TaskInfo | null
  onSelectNode?: (node: NodeInfo) => void
  bridgeRecognitionImages?: {
    raw: string | null
    draws: string[]
  } | null
  bridgeRecognitionImageRefs?: {
    raw: number | null
    draws: number[]
  } | null
  bridgeRecognitionLoading?: boolean
  bridgeRecognitionError?: string | null
  isVscodeLaunchEmbed?: boolean
  bridgeNodeDefinition?: string | null
  bridgeNodeDefinitionLoading?: boolean
  bridgeNodeDefinitionError?: string | null
  bridgeOpenCrop?: ((request: BridgeOpenCropRequest) => Promise<void>) | null
}>()

const {
  rawJsonDefaultExpanded,
  resolveImageSrc,
  formatJson,
  copyToClipboard,
  selectedFlowItem,
  isFlowItemSelected,
  selectedFlowErrorImage,
  currentAttempt,
  currentRecognition,
  hasRecognition,
  currentActionDetails,
  currentActionItem,
  hasAction,
  currentActionStatus,
  statusType,
  statusInfo,
  recognitionExecutionTime,
  actionExecutionTime,
  selectedFlowExecutionTime,
  nodeExecutionTime,
  showFlowFallback,
  getFlowTypeLabel,
  showNodeCompletedRow,
  nodeCompletedValue,
  isVscodeLaunchEmbed,
  bridgeRecognitionRawImage,
  bridgeRecognitionDrawImages,
  showOpenCropButton,
  openCropImageAvailable,
  openRecognitionInCrop,
  openSelectedFlowErrorInCrop,
  openCurrentActionErrorInCrop,
  openSelectedNodeErrorInCrop,
  formattedBridgeNodeDefinition,
  selectedNodeDisplayErrorImage,
  currentActionScreenshot,
  currentFocusCard,
} = useDetailViewController(props)

const scrollbarRef = ref<ScrollbarInst | null>(null)
const descriptionColumns = 1

// 仅在切换选中项时回顶，避免实时更新打断阅读。
watch(
  [() => props.selectedNode?.node_id, () => props.selectedFlowItemId],
  ([newNodeId, newFlowId], [oldNodeId, oldFlowId]) => {
    if (newNodeId === oldNodeId && newFlowId === oldFlowId) return
    nextTick(() => {
      scrollbarRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
    })
  },
)
</script>

<template>
  <n-scrollbar ref="scrollbarRef" style="height: 100%">
    <div class="detail-inspector-container">
      <n-flex vertical style="gap: 12px">
        <!-- 没选节点时，右侧 500px 宽的面板不该是一片空白：
             先把「这个任务怎么样」给出来（失败节点 / 最慢节点都能直接点进详情） -->
        <task-overview-card
          v-if="!selectedNode && selectedTask"
          :task="selectedTask"
          :on-select-node="props.onSelectNode"
        />
        <n-card v-else-if="!selectedNode" title="节点详情" size="small">
          <n-empty description="选择一个任务后，这里会显示它的失败节点与最慢节点" />
        </n-card>

        <template v-else>
          <focus-detail-card
            v-if="currentFocusCard"
            :focus-card="currentFocusCard"
            :raw-json-default-expanded="rawJsonDefaultExpanded"
            :format-json="formatJson"
            :copy-to-clipboard="copyToClipboard"
          />

          <recognition-detail-card
            v-if="hasRecognition"
            class="inspector-card"
            :show-inline-images="!preview"
            :current-recognition="currentRecognition"
            :current-attempt="currentAttempt"
            :description-columns="descriptionColumns"
            :recognition-execution-time="recognitionExecutionTime"
            :is-vscode-launch-embed="isVscodeLaunchEmbed"
            :bridge-recognition-raw-image="bridgeRecognitionRawImage"
            :bridge-recognition-image-refs="props.bridgeRecognitionImageRefs"
            :bridge-recognition-loading="bridgeRecognitionLoading"
            :bridge-recognition-error="bridgeRecognitionError"
            :bridge-recognition-draw-images="bridgeRecognitionDrawImages"
            :show-open-crop-button="showOpenCropButton"
            :open-crop-image-available="openCropImageAvailable"
            :raw-json-default-expanded="rawJsonDefaultExpanded"
            :resolve-image-src="resolveImageSrc"
            :format-json="formatJson"
            :copy-to-clipboard="copyToClipboard"
            :open-recognition-in-crop="openRecognitionInCrop"
          />

          <action-detail-card
            v-if="hasAction"
            class="inspector-card"
            :show-inline-images="!preview"
            :current-action-details="currentActionDetails"
            :current-action-item="currentActionItem"
            :current-action-status="currentActionStatus"
            :action-error-image="selectedFlowErrorImage"
            :action-screenshot="currentActionScreenshot"
            :action-execution-time="actionExecutionTime"
            :description-columns="descriptionColumns"
            :raw-json-default-expanded="rawJsonDefaultExpanded"
            :resolve-image-src="resolveImageSrc"
            :format-json="formatJson"
            :copy-to-clipboard="copyToClipboard"
            :show-open-crop-button="showOpenCropButton"
            :open-error-image-in-crop="openCurrentActionErrorInCrop"
          />

          <flow-fallback-card
            v-if="showFlowFallback && selectedFlowItem"
            class="inspector-card"
            :show-inline-images="!preview"
            :selected-flow-item="selectedFlowItem"
            :selected-flow-execution-time="selectedFlowExecutionTime"
            :description-columns="descriptionColumns"
            :selected-flow-error-image="selectedFlowErrorImage"
            :bridge-recognition-draw-images="bridgeRecognitionDrawImages"
            :bridge-recognition-loading="props.bridgeRecognitionLoading"
            :bridge-recognition-error="props.bridgeRecognitionError"
            :get-flow-type-label="getFlowTypeLabel"
            :raw-json-default-expanded="rawJsonDefaultExpanded"
            :resolve-image-src="resolveImageSrc"
            :format-json="formatJson"
            :copy-to-clipboard="copyToClipboard"
            :show-open-crop-button="showOpenCropButton"
            :open-error-image-in-crop="openSelectedFlowErrorInCrop"
          />

          <node-detail-card
            v-if="!isFlowItemSelected"
            class="inspector-card"
            :show-inline-images="!preview"
            :selected-node="selectedNode"
            :node-error-image="selectedNodeDisplayErrorImage"
            :description-columns="descriptionColumns"
            :status-type="statusType"
            :status-info="statusInfo"
            :node-execution-time="nodeExecutionTime"
            :show-node-completed-row="showNodeCompletedRow"
            :node-completed-value="nodeCompletedValue"
            :is-vscode-launch-embed="isVscodeLaunchEmbed"
            :formatted-bridge-node-definition="formattedBridgeNodeDefinition"
            :bridge-node-definition-loading="props.bridgeNodeDefinitionLoading"
            :bridge-node-definition-error="props.bridgeNodeDefinitionError"
            :raw-json-default-expanded="rawJsonDefaultExpanded"
            :resolve-image-src="resolveImageSrc"
            :format-json="formatJson"
            :copy-to-clipboard="copyToClipboard"
            :show-open-crop-button="showOpenCropButton"
            :open-error-image-in-crop="openSelectedNodeErrorInCrop"
          />
        </template>
      </n-flex>
    </div>
  </n-scrollbar>
</template>

<style scoped>
.detail-inspector-container {
  padding: 0 2px 12px;
}

/* 核心：将详情页卡片打造成 Inspector 风格 */
:deep(.n-card.inspector-card) {
  border: 0;
  background-color: var(--paper);
}
:deep(.inspector-card .n-descriptions-table-wrapper),
:deep(.inspector-card .n-descriptions-table td),
:deep(.inspector-card .n-descriptions-table th) {
  border: none !important;
  background: transparent !important;
}
:deep(.inspector-card .n-descriptions-table) {
  table-layout: auto;
  width: 100%;
}
:deep(.inspector-card .n-descriptions-table-header) {
  width: 88px;
  box-sizing: border-box;
  color: var(--app-status-neutral-text);
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
}
:deep(.inspector-card .n-descriptions-table-content) {
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
:deep(.detail-identity) {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 6px 8px;
}
:deep(.detail-identity > span:first-child) {
  min-width: 0;
  font-weight: 500;
}
:deep(.detail-related) {
  margin-top: 12px;
}
:deep(.detail-related > summary) {
  padding: 4px 8px;
  color: var(--app-status-neutral-text);
  cursor: pointer;
}
:deep(.detail-related > summary:focus-visible) {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
:deep(.detail-related[open] > summary) {
  margin-bottom: 6px;
}

/* 实现卡片标题吸顶，方便在查看长数据时辨认模块 */
:deep(.n-card.inspector-card > .n-card-header) {
  position: sticky;
  top: 0;
  z-index: 10;
  background-color: var(--n-color-modal); /* 配合背景颜色 */
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
}

:deep(.n-card__content) {
  padding: 12px !important;
}

/* 图片自适应：确保详情面板中的大图能够填满宽度 */
:deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
}

/* 针对描述列表的紧凑化处理 */
:deep(.n-descriptions-table-header),
:deep(.n-descriptions-table-content) {
  padding: 4px 8px !important;
  font-size: 13px;
}

:deep(.n-scrollbar-container) {
  background-color: transparent !important;
}
</style>
