<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { NButton, NCard, NFlex, NText, useThemeVars } from 'naive-ui'
import type { TourStep } from '../tutorial/types'

interface RectLike {
  top: number
  left: number
  width: number
  height: number
}
const props = defineProps<{
  active: boolean
  step: TourStep | null
  stepIndex: number
  totalSteps: number
  sectionTitle: string
  sectionIndex: number
  sectionTotal: number
  sectionStepIndex: number
  sectionStepTotal: number
  targetRect: RectLike | null
  targetFound: boolean
}>()
const emit = defineEmits<{ prev: []; next: []; finish: []; skip: []; retry: [] }>()
const id = useId()
const theme = useThemeVars()
const overlay = ref<HTMLElement | null>(null)
const heading = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const supportsPopover = 'popover' in HTMLElement.prototype
const viewport = ref({ width: window.innerWidth, height: window.innerHeight })
const height = ref(240)
const mobile = computed(() => viewport.value.width <= 900)
const content = computed(() => (mobile.value && props.step?.mobileContent) || props.step?.content)
const updateViewport = () => {
  viewport.value = { width: window.innerWidth, height: window.innerHeight }
}
let returnFocus: HTMLElement | null = null
const observer = new ResizeObserver(() => {
  if (card.value) height.value = card.value.getBoundingClientRect().height
})
watch(card, (element) => {
  observer.disconnect()
  if (element) observer.observe(element)
})
watch(overlay, (element) => {
  if (element && supportsPopover) element.showPopover()
})
watch(
  () => props.active,
  (active) => {
    if (active) {
      returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    } else {
      const target =
        returnFocus?.isConnected && returnFocus.getClientRects().length
          ? returnFocus
          : document.querySelector<HTMLElement>(
              '[data-tour="analysis-task-switch"], [data-task-index][aria-current="true"]',
            )
      target?.focus({ preventScroll: true })
    }
  },
  { flush: 'pre' },
)
watch(
  () => [props.active, props.step?.id, props.targetFound],
  async () => {
    if (!props.active) return
    await nextTick()
    heading.value?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)
onMounted(() => window.addEventListener('resize', updateViewport))
onBeforeUnmount(() => {
  observer.disconnect()
  window.removeEventListener('resize', updateViewport)
})
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, Math.max(min, max)))
const cardStyle = computed(() => {
  const gap = 12
  const width = Math.min(380, viewport.value.width - gap * 2)
  const maxTop = viewport.value.height - height.value - gap
  const maxLeft = viewport.value.width - width - gap
  const rect = props.targetFound ? props.targetRect : null
  let left = (viewport.value.width - width) / 2
  let top = (viewport.value.height - height.value) / 2
  if (rect) {
    left = rect.left + rect.width / 2 - width / 2
    const below = viewport.value.height - rect.top - rect.height
    const above = rect.top
    top =
      below >= height.value + gap || below >= above
        ? rect.top + rect.height + gap
        : rect.top - height.value - gap
    if (!mobile.value && rect.height > height.value) {
      if (rect.left + rect.width + width + gap * 2 <= viewport.value.width) {
        left = rect.left + rect.width + gap
        top = rect.top
      } else if (rect.left >= width + gap * 2) {
        left = rect.left - width - gap
        top = rect.top
      }
    }
  }
  return {
    width: `${width}px`,
    left: `${clamp(left, gap, maxLeft)}px`,
    top: `${clamp(top, gap, maxTop)}px`,
  }
})
const highlightStyle = computed(() => {
  const rect = props.targetRect
  if (!props.targetFound || !rect) return { display: 'none' }
  return {
    top: `${rect.top}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  }
})
</script>

<template>
  <div
    v-if="active"
    ref="overlay"
    class="tour-overlay-root"
    :popover="supportsPopover ? 'manual' : undefined"
  >
    <div class="tour-highlight" :style="highlightStyle" />
    <div
      ref="card"
      class="tour-card"
      :style="cardStyle"
      role="dialog"
      :aria-labelledby="`${id}-title`"
      :aria-describedby="`${id}-content`"
      @keydown.stop
      @keydown.esc.prevent="emit('skip')"
    >
      <n-card :bordered="false" size="small">
        <n-flex vertical style="gap: 12px">
          <n-text depth="3" style="font-size: 12px"
            >排障快速开始 · {{ stepIndex + 1 }} / {{ totalSteps }}</n-text
          >
          <h2 :id="`${id}-title`" ref="heading" tabindex="-1">{{ step?.title }}</h2>
          <p :id="`${id}-content`">{{ content }}</p>
          <n-text v-if="!targetFound" depth="3" style="font-size: 12px"
            >此区域暂未显示，可重试定位或继续阅读。</n-text
          >
          <n-flex justify="space-between" align="center" style="gap: 8px">
            <n-button tertiary @click="emit('skip')">跳过教程</n-button>
            <n-flex style="gap: 8px">
              <n-button v-if="!targetFound" tertiary @click="emit('retry')">重试</n-button>
              <n-button v-if="stepIndex > 0" @click="emit('prev')">上一步</n-button>
              <n-button v-if="stepIndex < totalSteps - 1" type="primary" @click="emit('next')"
                >下一步</n-button
              >
              <n-button v-else type="primary" @click="emit('finish')">完成</n-button>
            </n-flex>
          </n-flex>
        </n-flex>
      </n-card>
    </div>
  </div>
</template>

<style scoped>
.tour-overlay-root {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  font-family: v-bind('theme.fontFamily');
  color: v-bind('theme.textColor2');
  overflow: visible;
  z-index: 5000;
  pointer-events: none;
}
.tour-highlight {
  position: fixed;
  box-sizing: border-box;
  border: 2px solid var(--app-status-success-text, #18a058);
  border-radius: 8px;
  box-shadow: 0 0 0 9999px rgb(0 0 0 / 22%);
}
.tour-card {
  position: fixed;
  pointer-events: auto;
  max-height: calc(100dvh - 24px);
  overflow: auto;
  border-radius: 8px;
  box-shadow: 0 8px 32px rgb(0 0 0 / 24%);
}
h2 {
  margin: 0;
  font-size: 16px;
}
p {
  margin: 0;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.tour-card :deep(button) {
  min-height: 40px;
}
</style>
