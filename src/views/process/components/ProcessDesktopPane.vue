<script setup lang="ts">
import ProcessDesktopLayoutShell from './ProcessDesktopLayoutShell.vue'
import TaskListPanel from './TaskListPanel.vue'
import ProcessTimelineToolbar from './ProcessTimelineToolbar.vue'
import ProcessTimelineListPane from './ProcessTimelineListPane.vue'
import ExecutionPreview from './ExecutionPreview.vue'
import type { NodeInfo, TaskInfo } from '../../../types'
import { computed, inject, type VNodeChild } from 'vue'
import { executionPreviewKey, visualTaskKey } from '../composables/useExecutionTrack'
const preview = inject(executionPreviewKey, null)
const visualTask = inject(visualTaskKey, null)
const reserveLargePreview = computed(
  () => visualTask?.value === true || preview?.value?.large === true,
)

type ReloadOption = {
  label: string
  key: string
  icon: () => VNodeChild
}

type NodeTimelineItem = NodeInfo & { _uniqueKey: string }

const props = defineProps<{
  taskListCollapsed: boolean
  detailViewCollapsed: boolean
  showDetailButton: boolean
  taskListSize: number
  tasks: TaskInfo[]
  activeTaskIndex: number
  currentNodes: NodeTimelineItem[]
  selectedNodeId?: number | null
  selectedFlowItemId?: string | null
  selectedTaskKey?: string | null
  displayMode: string
  showRealtimeStatus: boolean
  isRealtimeStreaming: boolean
  realtimeParseFailed: boolean
  followLast: boolean
  showReloadControls: boolean
  reloadOptions: ReloadOption[]
  isInTauri: boolean
  isInVSCode: boolean
  isVscodeLaunchEmbed?: boolean
  bridgeRequestTaskDoc?: ((task: string) => Promise<string | null>) | null
  bridgeRevealTask?: ((task: string) => Promise<void>) | null
  setTaskListPanelRef?: (instance: unknown | null) => void
  safeScrollToItem?: (index: number) => Promise<boolean>
  preserveScrollOnActivate?: boolean
}>()

const emit = defineEmits<{
  'update:task-list-size': [value: number]
  'toggle-task-list': []
  'expand-detail': []
  'select-task-index': [index: number]
  'locate-failure': [index: number, nodeId: number]
  'toggle-follow': []
  'reload-select': [key: string]
  'manual-scroll-up': []
  'scroller-mounted': [scroller: object | null]
  'select-node': [node: NodeInfo]
  'select-action': [node: NodeInfo]
  'select-recognition': [node: NodeInfo, attemptIndex: number]
  'select-flow-item': [node: NodeInfo, flowItemId: string]
}>()
</script>

<template>
  <process-desktop-layout-shell
    :task-list-collapsed="taskListCollapsed"
    :detail-view-collapsed="detailViewCollapsed"
    :show-detail-button="showDetailButton"
    :task-list-size="taskListSize"
    @update:task-list-size="emit('update:task-list-size', $event)"
    @toggle-task-list="emit('toggle-task-list')"
    @expand-detail="emit('expand-detail')"
  >
    <template #task-list>
      <task-list-panel
        :ref="props.setTaskListPanelRef"
        :tasks="tasks"
        :active-task-index="activeTaskIndex"
        :is-realtime-streaming="isRealtimeStreaming"
        :on-toggle-task-list="() => emit('toggle-task-list')"
        @select-task="emit('select-task-index', $event)"
        @locate-failure="(index, nodeId) => emit('locate-failure', index, nodeId)"
        @manual-scroll-up="emit('manual-scroll-up')"
      />
    </template>

    <template #timeline-toolbar>
      <process-timeline-toolbar
        :show-realtime-status="showRealtimeStatus"
        :is-realtime-streaming="isRealtimeStreaming"
        :realtime-parse-failed="realtimeParseFailed"
        :follow-last="followLast"
        :show-reload-controls="showReloadControls"
        :reload-options="reloadOptions"
        :is-in-tauri="isInTauri"
        :is-in-v-s-code="isInVSCode"
        @toggle-follow="emit('toggle-follow')"
        @reload-select="emit('reload-select', $event)"
      />
    </template>

    <template #timeline-list>
      <div
        style="
          display: flex;
          flex-direction: column;
          height: 100%;
          min-height: 0;
          container-type: size;
        "
      >
        <execution-preview :reserve-empty="reserveLargePreview" />
        <process-timeline-list-pane
          v-if="!reserveLargePreview"
          wrapper-style="flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative"
          :current-nodes="currentNodes"
          :selected-task-key="selectedTaskKey"
          :display-mode="displayMode"
          :is-vscode-launch-embed="isVscodeLaunchEmbed"
          :bridge-request-task-doc="bridgeRequestTaskDoc"
          :bridge-reveal-task="bridgeRevealTask"
          :selected-node-id="selectedNodeId ?? null"
          :selected-flow-item-id="selectedFlowItemId"
          :safe-scroll-to-item="safeScrollToItem"
          :preserve-scroll-on-activate="preserveScrollOnActivate"
          @manual-scroll-up="emit('manual-scroll-up')"
          @scroller-mounted="emit('scroller-mounted', $event)"
          @select-node="emit('select-node', $event)"
          @select-action="emit('select-action', $event)"
          @select-recognition="
            (node, attemptIndex) => emit('select-recognition', node, attemptIndex)
          "
          @select-flow-item="(node, flowItemId) => emit('select-flow-item', node, flowItemId)"
        />
      </div>
    </template>
  </process-desktop-layout-shell>
</template>
