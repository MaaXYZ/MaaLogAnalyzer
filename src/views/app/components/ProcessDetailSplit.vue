<script setup lang="ts">
import { computed, provide, useTemplateRef, watch } from 'vue'
import { NSplit, useThemeVars } from 'naive-ui'
import { buildTaskIdentity } from '@windsland52/maa-log-tools/task-identity'
import ExecutionTimeline from '../../process/components/ExecutionTimeline.vue'
import ExecutionRecords from '../../process/components/ExecutionRecords.vue'
import { mobileTrackKey, useExecutionTrack } from '../../process/composables/useExecutionTrack'
import ProcessView from '../../ProcessView.vue'
import DetailPanelCard from './DetailPanelCard.vue'
import type {
  DetailViewForwardProps,
  ProcessViewEventHandlers,
  ProcessViewForwardProps,
} from './types'

const props = defineProps<{
  splitSize: number
  detailTitle: string
  processViewProps: ProcessViewForwardProps
  processViewEventHandlers: ProcessViewEventHandlers
  detailViewProps: DetailViewForwardProps
  showDetailPanel?: boolean
}>()
const emit = defineEmits<{
  'update:splitSize': [value: number]
  'toggle-detail': []
}>()
const theme = useThemeVars()
const process = useTemplateRef('process')
const seek = (index: number, flowItemId?: string) => process.value?.seekNode(index, flowItemId)
const track = useExecutionTrack(() => props.detailViewProps, {
  isLiveFollowing: () =>
    props.processViewProps.isRealtimeStreaming === true && props.processViewProps.followLast === true,
})
const { task, steps, active, images, visualTask, selectedNode, selectedFlowItemId, timeline } =
  track
provide(mobileTrackKey, { track, detail: computed(() => props.detailViewProps), seek })
const taskKey = computed(() => (task.value ? buildTaskIdentity(task.value) : undefined))
const following = computed(
  () => props.processViewProps.isRealtimeStreaming && props.processViewProps.followLast,
)
watch(
  [taskKey, visualTask, following, () => steps.value.length],
  ([key, visual, follow, count], [previous, wasVisual]) => {
    if (!visual || !count || props.processViewProps.pendingScrollNodeId != null) return
    if (follow) {
      if (active.value !== count - 1)
        props.processViewEventHandlers['select-node'](steps.value[count - 1].node)
    } else if (!selectedNode.value && (!wasVisual || previous !== key) && images.value.length) {
      props.processViewEventHandlers['select-node'](steps.value[images.value[0]].node)
    }
  },
  { immediate: true, flush: 'post' },
)
</script>

<template>
  <div
    class="execution-workspace"
    :class="{ mobile: processViewProps.isMobile, visual: visualTask }"
  >
    <process-view
      v-if="showDetailPanel === false || processViewProps.isMobile"
      ref="process"
      v-bind="processViewProps"
      v-on="processViewEventHandlers"
    />
    <template v-else>
      <n-split
        :size="splitSize"
        @update:size="emit('update:splitSize', $event)"
        :max="1"
        :min="0.4"
        style="height: 100%"
      >
        <template #1>
          <process-view ref="process" v-bind="processViewProps" v-on="processViewEventHandlers" />
        </template>
        <template #2>
          <detail-panel-card
            :title="detailTitle"
            :details="detailViewProps"
            @toggle-collapse="emit('toggle-detail')"
          >
            <execution-records
              v-if="visualTask && selectedNode && active >= 0"
              :key="`${taskKey}:${active}`"
              :node="selectedNode"
              :step="active + 1"
              :selected="selectedFlowItemId"
              :process="processViewProps"
              @select="seek(active)"
              @action="processViewEventHandlers['select-action'](selectedNode)"
              @recognition="processViewEventHandlers['select-recognition'](selectedNode, $event)"
              @flow="processViewEventHandlers['select-flow-item'](selectedNode, $event)"
            />
          </detail-panel-card>
        </template>
      </n-split>
      <execution-timeline
        v-if="task && steps.length"
        :key="taskKey"
        v-bind="timeline"
        @seek="seek"
      />
    </template>
  </div>
</template>

<style scoped>
.execution-workspace {
  --cue: var(--app-status-warning-text);
  --wash: color-mix(in srgb, var(--cue) 14%, var(--paper));
  --muted: var(--app-status-neutral-text);
  --line: v-bind('theme.dividerColor');
  --paper: v-bind('theme.cardColor');
  --rail: v-bind('theme.actionColor');
  display: grid;
  height: 100%;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) auto;
}
.visual :deep(.navigation-stack > .n-card),
.visual :deep([data-tour='analysis-node-timeline']) {
  border: none;
  border-radius: 0;
}
.visual :deep(.navigation-stack [data-task-index]) {
  padding: 7px 12px !important;
}
.visual :deep(.navigation-stack .task-card-title) {
  font-size: 13px;
}
.visual :deep(.navigation-stack .n-card-header),
.visual :deep([data-tour='analysis-node-timeline'] > .n-card-header) {
  padding: 8px 12px;
}
</style>
