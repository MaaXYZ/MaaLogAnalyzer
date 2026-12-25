<script setup lang="ts">
import { computed, inject, ref, useTemplateRef, watch } from 'vue'
import { NButton, NIcon, NText } from 'naive-ui'
import { AimOutlined, FullscreenOutlined, LeftOutlined, RightOutlined } from '@vicons/antd'
import SafePreviewImage from '../../../components/SafePreviewImage.vue'
import { resolveImageSrcPath } from '../../../utils/imageSrc'
import { useMarkedScreenshot } from '../../detail/composables/useMarkedScreenshot'
import { executionPreviewKey } from '../composables/useExecutionTrack'

const preview = inject(executionPreviewKey, null)
const props = withDefaults(
  defineProps<{
    reserveEmpty?: boolean
  }>(),
  {
    reserveEmpty: false,
  },
)
const large = computed(() => preview?.value?.large === true || props.reserveEmpty)
const image = useTemplateRef('image')
const index = ref(0)
const annotations = ref(true)
const full = ref(false)
const frames = computed(() => preview?.value?.frames ?? [])
const stale = computed(() => preview?.value?.stale === true)
watch(
  [() => preview?.value?.selection, () => frames.value[0]?.source, () => frames.value.length],
  () => {
    index.value = 0
  },
)
const frame = computed(() => frames.value[index.value] ?? frames.value[0])
const source = computed(() => (frame.value ? resolveImageSrcPath(frame.value.source) : null))
const { markedScreenshot, actionBox, actionPoint, actionMarkerHint } = useMarkedScreenshot(
  computed(() => frame.value?.action),
  source,
)
const ratio = ref(16 / 9)
const hasTemplatePanel = ref(false)
const focused = computed(() => hasTemplatePanel.value && !full.value)
const displayRatio = computed(() => (focused.value ? 16 / 9 : ratio.value))
watch(source, () => {
  ratio.value = 16 / 9
  hasTemplatePanel.value = false
})

// 只折叠模板拼图：在 16:9 边界右侧验证上方有模板、下方是黑底，左侧仍有画面。
function hasAppendedTemplate(img: HTMLImageElement, boundary: number) {
  const strip = img.naturalWidth - boundary
  const h = img.naturalHeight
  if (strip < 16 || boundary < 32) return false
  const canvas = document.createElement('canvas')
  canvas.width = 25
  canvas.height = 24
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  try {
    ctx.drawImage(img, boundary - 12, 0, 8, h, 0, 0, 1, 24)
    ctx.drawImage(img, boundary + 4, 0, strip - 4, h, 1, 0, 24, 24)
    const pixels = ctx.getImageData(0, 0, 25, 24).data
    let left = 0,
      top = 0
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 25; x++) {
        const i = (y * 25 + x) * 4
        if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) <= 14) continue
        if (x === 0) {
          if (y >= 18) left++
        } else if (y >= 18) return false
        else if (y < 6) top++
      }
    }
    return left >= 3 && top >= 3
  } catch {
    return false
  }
}

function onLoad(event: Event) {
  const img = event.target as HTMLImageElement
  if (!img.isConnected || !img.naturalHeight) return
  ratio.value = img.naturalWidth / img.naturalHeight
  const boundary = Math.round((img.naturalHeight * 16) / 9)
  const box = actionBox.value
  const point = actionPoint.value
  hasTemplatePanel.value =
    !!frame.value?.templateMatch &&
    (!box || box[0] + box[2] <= boundary) &&
    (!point || point[0] < boundary) &&
    hasAppendedTemplate(img, boundary)
}
</script>

<template>
  <figure
    v-if="(frame && source) || large"
    class="execution-preview"
    :class="{ large }"
    :style="{ '--ratio': displayRatio }"
  >
    <template v-if="frame && source">
      <figcaption>
        <n-text class="label" :title="frame.label">{{ frame.label }}</n-text>
        <div v-if="frames.length > 1" class="frame-controls">
          <n-button
            quaternary
            size="small"
            aria-label="上一张"
            title="上一张"
            @click="index = (index + frames.length - 1) % frames.length"
            ><n-icon><LeftOutlined /></n-icon
          ></n-button>
          <span aria-live="polite">{{ index + 1 }} / {{ frames.length }}</span>
          <n-button
            quaternary
            size="small"
            aria-label="下一张"
            title="下一张"
            @click="index = (index + 1) % frames.length"
            ><n-icon><RightOutlined /></n-icon
          ></n-button>
        </div>
        <n-button
          v-if="markedScreenshot"
          size="small"
          :secondary="annotations"
          :quaternary="!annotations"
          :type="annotations ? 'primary' : 'default'"
          :aria-pressed="annotations"
          :title="actionMarkerHint"
          @click="annotations = !annotations"
        >
          <template #icon
            ><n-icon><AimOutlined /></n-icon></template
          >标注
        </n-button>
        <n-button
          v-if="hasTemplatePanel"
          size="small"
          :secondary="full"
          :quaternary="!full"
          :type="full ? 'primary' : 'default'"
          :aria-pressed="full"
          title="包含右侧模板附图"
          @click="full = !full"
          >完整图</n-button
        >
        <n-button
          quaternary
          size="small"
          aria-label="放大查看"
          title="放大查看"
          @click="image?.showPreview()"
          ><n-icon size="16"><FullscreenOutlined /></n-icon
        ></n-button>
      </figcaption>
      <div class="stage">
        <safe-preview-image
          ref="image"
          :key="source"
          :src="annotations && markedScreenshot ? markedScreenshot : source"
          :alt="frame.label"
          :object-fit="focused ? 'cover' : 'contain'"
          @load="onLoad"
        />
        <n-text v-if="stale" class="stale-hint">当前节点暂无截图 · 暂显示上一张</n-text>
      </div>
      <n-text v-if="annotations && markedScreenshot" depth="3" class="legend">
        <span v-if="actionBox"><i class="box" />识别框</span>
        <span v-if="actionPoint"><i class="point" />实际落点</span>
      </n-text>
    </template>
    <div v-else class="empty-stage">
      <n-text depth="3">当前节点暂无截图</n-text>
    </div>
  </figure>
</template>

<style scoped>
.execution-preview {
  --limit: min(350px, max(60px, 38cqh - 36px) * var(--ratio));
  flex: none;
  width: min(100% - 24px, max(280px, var(--limit)));
  margin: 0 auto 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
}
.execution-preview.large {
  box-sizing: border-box;
  background: #111216;
  color: #f4f4f5;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 6px 14px;
}
.stage {
  position: relative;
  display: flex;
  justify-content: center;
}
.stale-hint {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(17, 18, 22, 0.72);
  color: #f4f4f5;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  pointer-events: none;
}
.empty-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-stage :deep(.n-text) {
  color: #d7d9e0;
}
.large:not(.phone) .stage {
  container-type: size;
  flex: 1;
  --limit: 100cqh * var(--ratio);
}
.large :deep(.n-text),
.large :deep(.n-button) {
  color: inherit;
}
.large :deep(.n-button[aria-pressed='true']) {
  color: #ffbc64;
  background: #3e3226;
}
.large :deep(.n-image) {
  margin-block: auto;
  border-radius: 4px;
}
.large .legend {
  min-height: 24px;
  color: #d7d9e0;
}
.execution-preview.phone {
  --limit: min(56.25vw, 30dvh) * var(--ratio);
  background: #111216;
  width: 100%;
  height: auto;
  padding: 0;
  margin: 0;
  color: #f4f4f5;
  gap: 0;
}
.phone .stage {
  order: -1;
}
.execution-preview.phone :deep(.n-image) {
  border-radius: 0;
  margin: 0;
}
.phone figcaption {
  padding: 0 6px 0 12px;
  min-height: 40px;
}
.phone .legend {
  padding: 0 12px 4px;
}
.phone :deep(.n-text),
.phone :deep(.n-button) {
  color: inherit;
}
.phone figcaption :deep(.n-button) {
  height: 38px;
  min-width: 36px;
}
@container (max-width: 430px) {
  .execution-preview.large:not(.phone) {
    padding-inline: 6px;
  }
  figcaption .label {
    flex-basis: 28px;
  }
}
.execution-preview :deep(.n-image) {
  display: block;
  width: min(100%, var(--limit));
  align-self: center;
  aspect-ratio: var(--ratio);
  border-radius: 8px;
  overflow: hidden;
}
.execution-preview :deep(img) {
  width: 100%;
  height: 100%;
  object-position: left center;
  display: block;
}
figcaption,
.frame-controls,
.legend,
.legend span {
  display: flex;
  align-items: center;
  gap: 4px;
}
figcaption {
  flex-wrap: wrap;
  justify-content: flex-end;
}
.label {
  flex: 1 1 68px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 13px;
}
.frame-controls {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
figcaption :deep(.n-button) {
  padding: 0 7px;
  min-width: 28px;
}
.legend {
  gap: 16px;
}
.box {
  width: 13px;
  height: 9px;
  border: 1px dashed #f03e3e;
}
.point {
  width: 13px;
  height: 13px;
  display: grid;
  place-items: center;
}
.point::before,
.point::after {
  content: '';
  grid-area: 1 / 1;
  background: #f03e3e;
  width: 13px;
  height: 2px;
}
.point::after {
  transform: rotate(90deg);
}
@container (max-width: 370px) {
  .execution-preview {
    width: calc(100% - 16px);
  }
}
</style>
