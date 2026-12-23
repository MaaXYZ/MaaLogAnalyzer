<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { NIcon } from 'naive-ui'
import {
  CheckOutlined,
  CloseOutlined,
  ClockCircleOutlined,
  ApartmentOutlined,
  RightOutlined,
  DownOutlined,
  AimOutlined,
} from '@vicons/antd'
import { buildNodeFlowItems } from '@windsland52/maa-log-parser/node-flow'
import NodeCard from '../../../components/NodeCard.vue'
import type { NodeInfo } from '../../../types'
import type { ProcessViewForwardProps } from '../../app/components/types'
import { formatDuration, nodeDuration } from '../../../utils/formatDuration'
import { getRuntimeStatusText } from '../../../utils/runtimeStatus'
import { foldableMissCount } from '../utils/executionRecords'

const props = defineProps<{
  node: NodeInfo
  selected: string | null
  step: number
  process: Pick<
    ProcessViewForwardProps,
    'isVscodeLaunchEmbed' | 'bridgeRequestTaskDoc' | 'bridgeRevealTask'
  >
  mobile?: boolean
}>()
const emit = defineEmits<{
  select: []
  flow: [id: string]
  action: []
  recognition: [index: number]
}>()
const tree = ref(false)
const expanded = ref(false)
const rows = useTemplateRef('rows')
const events = computed(() => buildNodeFlowItems(props.node))
const complex = computed(
  () =>
    !events.value.length ||
    events.value.length > 40 ||
    events.value.some(
      (item) =>
        item.children?.length ||
        item.focus != null ||
        !['recognition', 'action'].includes(item.type) ||
        item.reco_details?.algorithm === 'Custom' ||
        item.action_details?.action === 'Custom',
    ) ||
    (!!props.node.action_details && !events.value.some((item) => item.type === 'action')),
)
const fold = computed(() => (props.mobile ? foldableMissCount(events.value, props.selected) : 0))
const visible = computed(() => (expanded.value ? events.value : events.value.slice(fold.value)))
watch(
  [() => props.selected, rows, tree],
  () => {
    const list = rows.value
    const selected = list?.querySelector<HTMLElement>('.record[aria-current]')
    if (!list || !selected) return
    const offset = selected.offsetTop - list.scrollTop
    if (offset < 0) list.scrollTop += offset
    else if (offset + selected.offsetHeight > list.clientHeight)
      list.scrollTop += offset + selected.offsetHeight - list.clientHeight
  },
  { flush: 'post' },
)
</script>

<template>
  <section
    class="execution-records"
    :class="{ compact: mobile }"
    aria-label="执行记录"
  >
    <header>
      <button
        v-if="!complex"
        class="tree"
        title="完整执行树"
        aria-label="完整执行树"
        :aria-pressed="tree"
        @click="tree = !tree"
      >
        <n-icon size="16"><ApartmentOutlined /></n-icon>
      </button>
      <strong v-if="!mobile">执行记录</strong>
      <button class="node" :title="node.name" @click="emit('select')">
        第 {{ step }} 步 · {{ node.name }}
      </button>
      <span>{{ formatDuration(nodeDuration(node) ?? undefined) }}</span>
    </header>
    <div ref="rows" class="rows">
      <node-card
        v-if="tree || complex"
        :node="node"
        :selected-flow-item-id="selected"
        :is-vscode-launch-embed="process.isVscodeLaunchEmbed"
        :bridge-request-task-doc="process.bridgeRequestTaskDoc"
        :bridge-reveal-task="process.bridgeRevealTask"
        @select-node="emit('select')"
        @select-action="emit('action')"
        @select-recognition="(_, index) => emit('recognition', index)"
        @select-flow-item="(_, id) => emit('flow', id)"
      />
      <template v-else>
        <button
          v-if="fold"
          class="record earlier"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          <n-icon><component :is="expanded ? DownOutlined : RightOutlined" /></n-icon>前
          {{ fold }} 次识别未命中
        </button>
        <button
          v-for="item in visible"
          :key="item.id"
          class="record"
          :class="[item.status, item.type]"
          :aria-current="selected === item.id ? 'true' : undefined"
          :title="`${item.name} · ${item.ts}`"
          @click="emit('flow', item.id)"
        >
          <n-icon size="14"
            ><component
              :is="
                item.status === 'running'
                  ? ClockCircleOutlined
                  : item.status === 'failed'
                    ? CloseOutlined
                    : item.type === 'action'
                      ? AimOutlined
                      : CheckOutlined
              "
          /></n-icon>
          <span class="name">{{ item.action_details?.action || item.name }}</span>
          <span class="result">{{
            item.type === 'action'
              ? `动作 · ${getRuntimeStatusText(item.status)}`
              : item.status === 'running'
                ? '识别中'
                : item.status === 'success'
                  ? '命中'
                  : '未命中'
          }}</span>
        </button>
      </template>
    </div>
  </section>
</template>

<style scoped>
.execution-records {
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: 53%;
  font-size: 13px;
}
header,
button {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
button {
  border: none;
  background: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
}
header {
  padding: 0 44px 0 12px;
  min-height: 42px;
  font-size: 12px;
  color: var(--muted);
}
strong {
  font-size: 14px;
  color: var(--n-text-color, inherit);
}
.node,
.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  display: block;
  text-align: left;
}
.tree {
  padding: 6px;
  margin: 0 -5px;
}
.tree[aria-pressed='true'],
.node:hover {
  color: var(--cue);
}
.rows {
  position: relative;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0 8px 10px;
  scrollbar-width: thin;
}
.record {
  position: relative;
  width: 100%;
  padding: 0 10px;
  min-height: 34px;
  border-radius: 5px;
}
.record:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 16px;
  top: calc(50% + 10px);
  height: calc(100% - 20px);
  border-left: 1px solid var(--line);
}
.record:hover {
  background: var(--rail);
}
.record.failed,
.earlier,
.result {
  color: var(--muted);
}
.record.success .n-icon {
  color: var(--app-status-success-text);
}
.record.action.failed,
.record.action.failed .result {
  color: var(--app-status-failed-text);
}
.record.action.success .n-icon {
  color: var(--cue);
}
.record[aria-current] {
  color: var(--cue);
  background: var(--wash);
}
.record[aria-current]::before {
  content: '';
  position: absolute;
  left: 0;
  height: 18px;
  border-left: 3px solid currentColor;
}
.result {
  font-size: 12px;
}
@media (max-height: 760px) {
  .execution-records:not(.compact) header {
    min-height: 36px;
  }
  .execution-records:not(.compact) .record {
    min-height: 27px;
  }
}
.compact {
  height: 100%;
  max-height: none;
}
.compact header {
  padding-right: 14px;
  min-height: 34px;
}
.compact .record {
  min-height: 44px;
}
</style>
