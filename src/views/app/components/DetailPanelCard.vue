<script setup lang="ts">
import { NButton, NIcon } from 'naive-ui'
import { RightOutlined } from '@vicons/antd'
import DetailView from '../../DetailView.vue'
import type { DetailViewForwardProps } from './types'

defineProps<{ title: string; details: DetailViewForwardProps }>()
const emit = defineEmits<{ 'toggle-collapse': [] }>()
</script>

<template>
  <aside class="detail-shell-card" data-tour="execution-evidence" :aria-label="title">
    <n-button
      class="collapse"
      size="small"
      quaternary
      title="收起详情"
      aria-label="收起详情"
      @click="emit('toggle-collapse')"
    >
      <n-icon><RightOutlined /></n-icon>
    </n-button>
    <slot
      ><header>{{ title }}</header></slot
    >
    <div class="data"><detail-view v-bind="details" /></div>
  </aside>
</template>

<style scoped>
.detail-shell-card {
  height: 100%;
  background: var(--paper);
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.collapse {
  position: absolute;
  right: 6px;
  top: 6px;
  z-index: 1;
}
header {
  padding: 0 14px;
  line-height: 40px;
  font-weight: 600;
}
.data {
  min-height: 0;
  flex: 1;
  border-top: 1px solid var(--line);
}
</style>
