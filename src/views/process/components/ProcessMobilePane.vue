<script setup lang="ts">
import { inject, ref, useId, watch } from 'vue'
import { activeTourStepKey } from '../../../tutorial/types'
import ProcessTimelineListPane from './ProcessTimelineListPane.vue'
import ExecutionTimeline from './ExecutionTimeline.vue'
import ExecutionPreview from './ExecutionPreview.vue'
import ExecutionRecords from './ExecutionRecords.vue'
import DetailView from '../../DetailView.vue'
import { mobileTrackKey } from '../composables/useExecutionTrack'
import type { NodeInfo } from '../../../types'

type NodeTimelineItem = NodeInfo & { _uniqueKey: string }
const props = defineProps<{
  currentNodes: NodeTimelineItem[]
  selectedTaskKey?: string | null
  displayMode: string
  isVscodeLaunchEmbed?: boolean
  bridgeRequestTaskDoc?: ((task: string) => Promise<string | null>) | null
  bridgeRevealTask?: ((task: string) => Promise<void>) | null
  preserveScrollOnActivate?: boolean
}>()
const emit = defineEmits<{
  'scroller-mounted': [scroller: object | null]
  'manual-scroll-up': []
  'select-node': [node: NodeInfo]
  'select-action': [node: NodeInfo]
  'select-recognition': [node: NodeInfo, attemptIndex: number]
  'select-flow-item': [node: NodeInfo, flowItemId: string]
}>()
const { track, detail, seek } = inject(mobileTrackKey)!
const { timeline, active, selectedNode, selectedFlowItemId, visualTask } = track
const tabId = useId()
const tab = ref(0)
const tourStep = inject(activeTourStepKey, null)
watch(
  () => tourStep?.value,
  (id) => {
    if (id === 'review-evidence') tab.value = 1
  },
  { immediate: true },
)
const labels = ['执行记录', '详情']
watch(
  () => props.selectedTaskKey,
  () => {
    tab.value = 0
  },
)
function switchTab(event: KeyboardEvent) {
  tab.value = 1 - tab.value
  const group = event.currentTarget as HTMLElement
  group.querySelectorAll('button')[tab.value].focus()
}
</script>

<template>
  <div class="mobile-review">
    <execution-preview class="phone" />
    <execution-timeline
      v-if="currentNodes.length"
      :key="selectedTaskKey ?? ''"
      v-bind="timeline"
      mobile
      @seek="seek"
    />
    <div class="tabs" data-tour="execution-evidence-tabs">
      <div
        role="tablist"
        aria-label="步骤信息"
        @keydown.left.prevent.stop="switchTab"
        @keydown.right.prevent.stop="switchTab"
      >
        <button
          v-for="(label, index) in labels"
          :key="label"
          type="button"
          role="tab"
          :id="`${tabId}-tab-${index}`"
          :aria-selected="tab === index"
          :tabindex="tab === index ? 0 : -1"
          @click="tab = index"
        >
          {{ label }}
        </button>
      </div>
      <span>{{ selectedNode?.name }}</span>
    </div>
    <div :hidden="tab !== 0" class="panel" role="tabpanel" :aria-labelledby="`${tabId}-tab-0`">
      <execution-records
        v-if="visualTask && selectedNode && active >= 0"
        :key="`${selectedTaskKey}:${active}`"
        :node="selectedNode"
        :selected="selectedFlowItemId"
        :step="active + 1"
        :process="props"
        mobile
        @select="seek(active)"
        @action="emit('select-action', selectedNode)"
        @recognition="emit('select-recognition', selectedNode, $event)"
        @flow="emit('select-flow-item', selectedNode, $event)"
      />
      <process-timeline-list-pane
        v-else
        :current-nodes="currentNodes"
        :selected-task-key="selectedTaskKey"
        :selected-node-id="selectedNode?.node_id"
        :selected-flow-item-id="selectedFlowItemId"
        :display-mode="displayMode"
        :is-vscode-launch-embed="isVscodeLaunchEmbed"
        :bridge-request-task-doc="bridgeRequestTaskDoc"
        :bridge-reveal-task="bridgeRevealTask"
        :preserve-scroll-on-activate="preserveScrollOnActivate"
        item-padding="6px 4px"
        @scroller-mounted="emit('scroller-mounted', $event)"
        @manual-scroll-up="emit('manual-scroll-up')"
        @select-node="emit('select-node', $event)"
        @select-action="emit('select-action', $event)"
        @select-recognition="(node, attemptIndex) => emit('select-recognition', node, attemptIndex)"
        @select-flow-item="(node, flowItemId) => emit('select-flow-item', node, flowItemId)"
      />
    </div>
    <div :hidden="tab !== 1" class="panel" role="tabpanel" :aria-labelledby="`${tabId}-tab-1`">
      <detail-view v-if="tab === 1" v-bind="detail" />
    </div>
  </div>
</template>

<style scoped>
.mobile-review {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: auto;
}
.panel {
  flex: 1;
  min-height: 190px;
  overflow: hidden;
}
.tabs,
.tabs [role='tablist'] {
  display: flex;
  align-items: center;
  gap: 14px;
}
.tabs {
  padding-inline: 12px;
  border-bottom: 1px solid var(--line);
}
.tabs button {
  font: inherit;
  line-height: 44px;
  cursor: pointer;
  white-space: nowrap;
  color: inherit;
  border: 0;
  background: none;
  position: relative;
  padding: 0 4px;
}
.tabs [aria-selected='true']::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  border-bottom: 2px solid var(--cue);
}
.tabs span {
  margin-left: auto;
  font-size: 12px;
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
</style>
