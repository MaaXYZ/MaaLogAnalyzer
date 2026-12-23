<script setup lang="ts">
import { computed, inject, nextTick, ref, useId, watch } from 'vue'
import { activeTourStepKey } from '../../../tutorial/types'
import { useHotkeys } from '../../../composables/useHotkeys'
import { buildSearchHitBindings } from '../../../utils/hotkeys'
import { useNodeNavSearch, type NodeNavViewItem } from '../composables/useNodeNavSearch'
import { useNodeNavigationHotkeys } from '../composables/useNodeNavigationHotkeys'
import { NIcon } from 'naive-ui'
import {
  StepBackwardOutlined,
  StepForwardOutlined,
  DownOutlined,
  UpOutlined,
  PictureOutlined,
  WarningOutlined,
  SearchOutlined,
  CloseOutlined,
  FilterOutlined,
} from '@vicons/antd'
import { RecycleScroller, type RecycleScrollerExposed } from 'vue-virtual-scroller'
import { formatDuration, nodeDuration } from '../../../utils/formatDuration'
import { resolveImageSrcPath } from '../../../utils/imageSrc'
import { getRuntimeStatusText } from '../../../utils/runtimeStatus'
import type { NodeInfo } from '../../../types'
import { isNodeRecognitionNotHit } from '../composables/nodeNavSearch/status'
import type { ExecutionFrame } from '../utils/executionFrames'

type Step = { index: number; node: NodeInfo; frame: ExecutionFrame | null; match?: NodeNavViewItem }
const props = defineProps<{
  taskName: string
  taskId: number | null
  selectedFlowItemId?: string | null
  steps: Step[]
  active: number
  images: number[]
  currentFrame?: ExecutionFrame
  timestamp?: string
  mobile?: boolean
}>()
const emit = defineEmits<{ seek: [index: number, flowItemId?: string] }>()
const collapsed = ref(false)
const searchOpen = ref(false)
const tourStep = inject(activeTourStepKey, null)
watch(
  () => tourStep?.value,
  (id) => {
    if (id === 'review-timeline' || id === 'review-search') collapsed.value = false
    if (id === 'review-search') searchOpen.value = true
  },
  { immediate: true },
)
const searchId = useId()
const searchInput = ref<HTMLInputElement | null>(null)
const searchToggle = ref<HTMLButtonElement | null>(null)
const {
  nodeNavSearchText: query,
  normalizedNodeNavSearchText: keyword,
  nodeNavMode: mode,
  nodeNavFailedOnly: anomaliesOnly,
  nodeNavItems: matches,
  nodeNavEmptyDescription: emptyDescription,
  nodeNavFailedCount: anomalyCount,
  flushSearch,
} = useNodeNavSearch(
  computed(() => props.steps.map((step) => step.node)),
  computed(() => props.taskId),
)
const filtered = computed(() => !!keyword.value || anomaliesOnly.value || mode.value !== 'pipeline')
const rows = computed<Step[]>(() =>
  filtered.value
    ? matches.value.map((match) => ({ ...props.steps[match.originalIndex], match }))
    : props.steps,
)
const rowKey = (row: Step) => row.match?.navKey ?? row.index
const cursor = computed(() => {
  if (!filtered.value) return props.active
  return rows.value.findIndex(
    (row) =>
      row.index === props.active &&
      (mode.value !== 'focus' ||
        (row.match?.targetFlowItemId ?? null) === (props.selectedFlowItemId ?? null)),
  )
})
function select(row: Step) {
  emit('seek', row.index, row.match?.targetFlowItemId)
}
const { step } = useNodeNavigationHotkeys({
  items: rows,
  isCurrent: (row) => row === rows.value[cursor.value],
  enabled: () => rows.value.length > 0,
  onSelect: select,
})
function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (searchOpen.value) {
    collapsed.value = false
    void nextTick(() => searchInput.value?.focus())
  } else {
    query.value = ''
    anomaliesOnly.value = false
    mode.value = 'pipeline'
    searchToggle.value?.focus()
  }
}
function toggleAnomalies() {
  searchOpen.value = true
  collapsed.value = false
  anomaliesOnly.value = !anomaliesOnly.value
}
function enterSearch(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  flushSearch()
  if (filtered.value) step(event.shiftKey ? -1 : 1)
}
useHotkeys({
  bindings: () => [
    { key: 'f', ignoreRepeat: true, run: toggleAnomalies },
    ...(keyword.value ? buildSearchHitBindings(step) : []),
    ...(searchOpen.value
      ? [
          {
            key: 'Escape',
            allowInEditable: true,
            ignoreRepeat: true,
            run: () => {
              if (anomaliesOnly.value) anomaliesOnly.value = false
              else if (query.value) query.value = ''
              else toggleSearch()
            },
          },
        ]
      : []),
  ],
})
const strip = ref<Pick<RecycleScrollerExposed, 'scrollToItem'> | null>(null)
const current = computed(() => props.steps[props.active]?.node)
const clock = computed(() => props.timestamp?.match(/\d\d:\d\d:\d\d(?:[.,]\d+)?/)?.[0])
const faults = computed(() =>
  props.steps.filter((item) => item.node.status === 'failed').map((item) => item.index),
)
const jump = (indices: number[]) =>
  emit('seek', indices.find((index) => index > props.active) ?? indices[0])
const illustrated = computed(
  () => mode.value !== 'focus' && (props.images.length > 0 || !!props.currentFrame),
)
const size = computed(() => {
  if (filtered.value) return props.mobile ? 144 : 184
  return illustrated.value ? (props.mobile ? 78 : 116) : props.mobile ? 114 : 154
})
const thumbnail = (row: Step) => {
  const frame = (row.index === props.active && props.currentFrame) || row.frame
  return frame && { key: frame.source, src: resolveImageSrcPath(frame.source), alt: frame.label }
}
const status = ({ node, match }: Step) => {
  if (!match) return isNodeRecognitionNotHit(node) ? '未命中' : getRuntimeStatusText(node.status)
  if (match.navStatus === 'not-hit') return '未命中'
  if (match.navStatus === 'timeout') return '识别超时'
  if (match.navStatus === 'action-failed') return '动作失败'
  return getRuntimeStatusText(match.navStatus)
}
const focusKinds = { node: '节点', recognition: '识别', action: '动作', flow: '流程' }
function caption(match: NodeNavViewItem) {
  if (match.focusKind) return `${focusKinds[match.focusKind]} · ${match.focusDisplay}`
  if (mode.value === 'next-list-hit') return `节点 · ${match.node.name || '未命名节点'}`
  return (
    match.matchDetails.find((detail) => detail.kind !== 'node' && detail.text !== match.primaryText)
      ?.text ?? duration(match.node)
  )
}
function title(row: Step) {
  const text = `${row.index + 1}. ${row.match?.primaryText ?? row.node.name} · ${row.node.ts} · ${status(row)}`
  return row.match?.matchPreview ? `${text}\n${row.match.matchPreview}` : text
}
const duration = (node: NodeInfo) => formatDuration(nodeDuration(node) ?? undefined)
let drag: { id: number; x: number; index: number; playhead: boolean } | null = null
watch(
  [cursor, strip, size, keyword, mode, anomaliesOnly],
  ([index, scroller]) => {
    scroller?.scrollToItem(Math.max(0, index), { align: drag?.playhead ? 'nearest' : 'center' })
  },
  { flush: 'post' },
)
function begin(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  const target = event.target as HTMLElement
  if (!target.closest('.step')) return
  drag = {
    id: event.pointerId,
    x: event.clientX,
    index: Math.max(0, cursor.value),
    playhead: target.classList.contains('playhead'),
  }
  if (drag.playhead) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function move(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !event.buttons) return
  const delta = event.clientX - drag.x
  const target = event.currentTarget as HTMLElement
  if (!target.hasPointerCapture(event.pointerId)) {
    if (Math.abs(delta) < 7) return
    target.setPointerCapture(event.pointerId)
  }
  const offset = Math.round((drag.playhead ? delta : -delta) / size.value)
  const index = Math.max(0, Math.min(rows.value.length - 1, drag.index + offset))
  if (index !== cursor.value && rows.value[index]) select(rows.value[index])
}
function end(event: PointerEvent) {
  if (event.pointerId === drag?.id) drag = null
}
</script>

<template>
  <section
    aria-label="执行时间轴"
    data-tour="execution-timeline"
    class="execution-track"
    :class="{ compact: mobile, illustrated }"
    :style="{ '--size': `${size}px` }"
  >
    <div class="controls">
      <button
        :aria-label="collapsed ? '展开时间轴' : '收起时间轴'"
        :aria-expanded="!collapsed"
        :title="collapsed ? '展开时间轴' : '收起时间轴'"
        @click="collapsed = !collapsed"
      >
        <n-icon><component :is="collapsed ? UpOutlined : DownOutlined" /></n-icon
        ><span v-if="!mobile">时间轴</span>
      </button>
      <span v-if="!mobile && !searchOpen" class="position" :title="taskName">
        {{ taskName }}<template v-if="current?.name"> · {{ current.name }}</template>
      </span>
      <button
        ref="searchToggle"
        type="button"
        :aria-expanded="searchOpen"
        :aria-controls="searchId"
        :aria-label="searchOpen ? '关闭搜索并清除筛选' : '搜索与筛选'"
        :title="searchOpen ? '关闭搜索并清除筛选' : '搜索与筛选'"
        @click="toggleSearch"
      >
        <n-icon><component :is="searchOpen ? CloseOutlined : SearchOutlined" /></n-icon>
        <span v-if="!mobile && !searchOpen">搜索与筛选</span>
      </button>
      <component :is="'search'" v-if="searchOpen" :id="searchId" aria-label="筛选执行时间轴">
        <select v-model="mode" aria-label="搜索范围">
          <option value="pipeline">全部</option>
          <option value="next-list-hit">识别</option>
          <option value="focus">Focus</option>
        </select>
        <label :for="`${searchId}-query`">搜索</label>
        <input
          :id="`${searchId}-query`"
          ref="searchInput"
          v-model="query"
          type="search"
          name="query"
          :placeholder="mode === 'focus' ? '搜索 Focus' : '搜索节点 / 识别'"
          autocomplete="off"
          autocapitalize="none"
          autocorrect="off"
          :spellcheck="false"
          @keydown.enter="enterSearch"
        />
        <button
          type="button"
          :aria-pressed="anomaliesOnly"
          aria-label="仅看异常"
          title="仅看异常 (f)"
          @click="toggleAnomalies"
        >
          <n-icon><FilterOutlined /></n-icon><span v-if="!mobile">仅看异常</span>{{ anomalyCount }}
        </button>
        <span class="results" role="status">{{ rows.length }} 项</span>
      </component>
      <button
        v-if="!searchOpen && faults.length"
        class="fault"
        :aria-label="`定位异常 · ${faults.length}`"
        title="循环定位异常节点"
        @click="jump(faults)"
      >
        <n-icon><WarningOutlined /></n-icon
        ><span v-if="!mobile">定位异常 · {{ faults.length }}</span>
      </button>
      <button
        v-if="!searchOpen && images.length"
        :aria-label="`定位截图 · ${images.length}`"
        title="循环定位有截图的节点"
        @click="jump(images)"
      >
        <n-icon><PictureOutlined /></n-icon
        ><span v-if="!mobile">定位截图 · {{ images.length }}</span>
      </button>
      <span v-if="clock" class="clock">{{ clock }}</span>
      <button
        aria-label="上一步"
        title="上一项 (← / k / ↑)，按当前筛选结果移动"
        :disabled="cursor <= 0"
        @click="step(-1)"
      >
        <n-icon size="18"><StepBackwardOutlined /></n-icon>
      </button>
      <span class="count">{{ active + 1 }} / {{ steps.length }}</span>
      <button
        aria-label="下一步"
        title="下一项 (→ / j / ↓)，按当前筛选结果移动"
        :disabled="!rows.length || cursor >= rows.length - 1"
        @click="step(1)"
      >
        <n-icon size="18"><StepForwardOutlined /></n-icon>
      </button>
    </div>
    <div
      v-if="!collapsed"
      class="scrub"
      @pointerdown="begin"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="end"
      @lostpointercapture.self="end"
    >
      <recycle-scroller
        ref="strip"
        :items="rows"
        :key-field="rowKey"
        direction="horizontal"
        :item-size="size"
        class="strip"
      >
        <template #empty>
          <div class="no-results" role="status">{{ emptyDescription }}</div>
        </template>
        <template #default="{ item, index, active: rendered }">
          <button
            v-if="rendered"
            type="button"
            class="step"
            :class="item.match?.navStatus ?? item.node.status"
            :aria-current="index === cursor ? 'step' : undefined"
            :aria-description="
              index === cursor ? '拖动游标或用 ← / → 切换当前结果，Home / End 跳到首尾' : undefined
            "
            :title="title(item)"
            @click="select(item)"
          >
            <span
              v-if="index === cursor"
              class="playhead"
              title="拖动游标或用 ← / → 切换当前结果，Home / End 跳到首尾"
            />
            <span class="ruler"
              >{{ item.index + 1 }}
              <span v-if="(item.match?.navStatus ?? item.node.status) !== 'success'">{{
                status(item)
              }}</span></span
            >
            <span class="shot">
              <img
                v-if="illustrated && (item.frame || (item.index === active && currentFrame))"
                v-bind="thumbnail(item)"
                draggable="false"
                decoding="async"
              />
              <span v-else>{{ item.match?.primaryText ?? item.node.name }}</span>
            </span>
            <span v-if="item.match" class="match-caption">{{ caption(item.match) }}</span>
            <span v-else class="duration"
              ><i
                v-if="!mobile && nodeDuration(item.node)"
                :style="{ width: Math.min(36, 3 + (nodeDuration(item.node) ?? 0) / 110) + 'px' }"
              />{{ duration(item.node) }}</span
            >
          </button>
        </template>
      </recycle-scroller>
    </div>
  </section>
</template>

<style scoped>
.execution-track {
  background: var(--rail);
  border-top: 1px solid var(--line);
  font-size: 12px;
  min-width: 0;
  flex: none;
  font-variant-numeric: tabular-nums;
  user-select: none;
}
.controls,
button,
.duration {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
}
.controls {
  padding: 0 10px;
  min-height: 40px;
  flex-wrap: wrap;
}
search {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 280px;
}
input,
select {
  font: inherit;
  color: inherit;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 4px;
  height: 30px;
  box-sizing: border-box;
}
input {
  flex: 1;
  width: 120px;
  min-width: 0;
  padding-inline: 8px;
}
.controls [aria-pressed='true'] {
  background: var(--wash);
  color: var(--cue);
}
.results {
  color: var(--muted);
}
.no-results {
  padding: 18px 12px;
  color: var(--muted);
}
.match-caption {
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
  font-size: 11px;
}
button {
  font: inherit;
  color: inherit;
  background: transparent;
  cursor: pointer;
  border: 0;
}
.controls button {
  height: 32px;
  padding: 0 9px;
  border-radius: 4px;
}
.controls button:hover:enabled {
  background: var(--wash);
  color: var(--cue);
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
.n-icon {
  font-size: 16px;
}
.position,
.shot span {
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
.position {
  flex: 1;
  color: var(--muted);
}
.clock {
  margin-left: auto;
  color: var(--cue);
  font:
    600 12px ui-monospace,
    monospace;
}
.count {
  min-width: 54px;
  text-align: center;
}
.scrub {
  touch-action: pan-y pinch-zoom;
}
.strip {
  height: 76px;
  scrollbar-width: thin;
  touch-action: pan-y pinch-zoom;
}
.illustrated .strip {
  height: 118px;
}
.step {
  display: grid;
  grid-template-rows: 24px 24px 21px;
  gap: 0;
  position: relative;
  color: var(--muted);
  width: calc(var(--size) - 3px);
  margin-left: 1px;
  justify-content: stretch;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
}
.illustrated .step {
  grid-template-rows: 24px 63px 22px;
}
.ruler {
  text-align: left;
  padding-left: 5px;
  font-size: 11px;
  background: repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px 12.5%) bottom/100%
    5px no-repeat;
  line-height: 16px;
  height: 100%;
}
.shot {
  display: grid;
  place-items: center;
  grid-template-columns: minmax(0, 1fr);
  height: 100%;
  background: var(--paper);
  border-radius: 3px;
  overflow: hidden;
}
.shot span {
  max-width: 100%;
  padding: 0 5px;
}
.shot img {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: cover;
  object-position: left center;
  pointer-events: none;
  opacity: 0.78;
}
.step:hover img,
.step[aria-current] img {
  opacity: 1;
}
.step:focus-visible {
  outline-offset: -2px;
}
.step.failed .ruler,
.fault {
  color: var(--app-status-failed-text);
}
.step.failed .shot {
  border-bottom: 3px solid var(--app-status-failed);
}
.step[aria-current] {
  color: var(--cue);
  font-weight: 600;
}
.step[aria-current] .shot {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.playhead {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 28px;
  height: 24px;
  cursor: grab;
}
.playhead:active {
  cursor: grabbing;
}
.step[aria-current]::before,
.playhead::after {
  content: '';
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  background: currentColor;
  pointer-events: none;
}
.step[aria-current]::before {
  width: 1px;
  top: 16px;
  bottom: 21px;
}
.playhead::after {
  top: 12px;
  width: 11px;
  height: 12px;
  clip-path: polygon(0 0, 100% 0, 100% 60%, 50% 100%, 0 60%);
}
.duration {
  font-size: 11px;
}
.duration i {
  height: 4px;
  background: currentColor;
  border-radius: 1px;
  opacity: 0.58;
}
.compact .controls {
  padding: 0 3px;
  gap: 0;
  min-height: 44px;
}
.compact search {
  flex-basis: 100%;
  order: 1;
  min-width: 0;
  padding: 0 5px 4px;
}
.compact search input,
.compact search select {
  font-size: 16px;
  height: 44px;
}
.compact .controls button {
  min-width: 36px;
  height: 44px;
  padding: 0;
}
.compact .clock {
  margin-inline: auto;
  overflow: hidden;
  text-overflow: ellipsis;
}
.compact .strip {
  height: 69px;
  scrollbar-width: none;
}
.compact.illustrated .strip {
  height: 89px;
}
.compact.illustrated .step {
  grid-template-rows: 24px 42px 22px;
}
.compact .count {
  min-width: 44px;
}
</style>
