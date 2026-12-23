<script setup lang="ts">
import { NFlex, NButton, NIcon, NText, NDropdown } from 'naive-ui'
import { DownOutlined, FolderOpenOutlined } from '@vicons/antd'
import type { DropdownOption } from 'naive-ui'

defineProps<{
  selectedTaskEntry: string
  showRealtimeStatus: boolean
  isRealtimeStreaming: boolean
  realtimeParseFailed: boolean
  followLast: boolean
  showReloadControls: boolean
  reloadOptions: DropdownOption[]
}>()

const emit = defineEmits<{
  'open-task-drawer': []
  'toggle-follow': []
  'reload-select': [key: string]
}>()

const handleReloadSelect = (key: string | number) => {
  emit('reload-select', String(key))
}
</script>

<template>
  <n-flex align="center" :wrap="false" style="gap: 8px; padding-inline: 14px; min-height: 42px">
    <button
      type="button"
      class="task-switch"
      data-tour="analysis-task-switch"
      @click="emit('open-task-drawer')"
    >
      <n-text strong style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{
        selectedTaskEntry || '选择任务'
      }}</n-text>
      <n-icon><DownOutlined /></n-icon>
    </button>
    <n-button
      v-if="showRealtimeStatus"
      size="small"
      :type="
        realtimeParseFailed ? 'error' : isRealtimeStreaming && followLast ? 'primary' : 'default'
      "
      :disabled="!isRealtimeStreaming"
      @click="emit('toggle-follow')"
    >
      {{
        realtimeParseFailed
          ? '解析异常'
          : isRealtimeStreaming
            ? followLast
              ? '跟随中'
              : '跟随最新'
            : '未实时'
      }}
    </n-button>
    <n-dropdown v-if="showReloadControls" :options="reloadOptions" @select="handleReloadSelect">
      <n-button size="small">
        <template #icon>
          <n-icon><folder-open-outlined /></n-icon>
        </template>
        重新加载
      </n-button>
    </n-dropdown>
  </n-flex>
</template>

<style scoped>
.task-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  min-height: 42px;
  color: inherit;
  font: inherit;
  background: none;
  border: none;
  cursor: pointer;
}
</style>
