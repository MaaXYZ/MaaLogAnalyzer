<script setup lang="ts">
import { ref } from 'vue'
import { NModal, NFlex, NText } from 'naive-ui'
import { useHotkeys } from '../../../composables/useHotkeys'

interface HotkeyHelpItem {
  keys: string[]
  label: string
}

interface HotkeyHelpGroup {
  title: string
  items: HotkeyHelpItem[]
}

const groups: HotkeyHelpGroup[] = [
  {
    title: '通用',
    items: [
      { keys: ['?'], label: '打开快捷键帮助' },
      { keys: ['[', ']'], label: '上一个 / 下一个任务' },
      { keys: ['Esc'], label: '关闭当前弹窗或抽屉' },
    ],
  },
  {
    title: '执行时间轴',
    items: [
      { keys: ['←', 'k', '↑'], label: '上一项' },
      { keys: ['→', 'j', '↓'], label: '下一项' },
      { keys: ['Home', 'End'], label: '当前结果的第一项 / 最后一项' },
      { keys: ['f'], label: '展开搜索与筛选，切换「仅看异常」' },
    ],
  },
  {
    title: '时间轴搜索',
    items: [
      { keys: ['n', 'Shift+n'], label: '有搜索词时，下一处 / 上一处匹配' },
      { keys: ['Enter', 'Shift+Enter'], label: '在搜索框中立即搜索并跳下一处 / 上一处' },
      { keys: ['Esc'], label: '依次取消异常筛选、清空搜索词、关闭搜索' },
    ],
  },
]

const show = ref(false)

useHotkeys({
  bindings: () => [
    { key: '?', shift: true, ignoreRepeat: true, run: () => (show.value = true) },
    { key: '?', shift: false, ignoreRepeat: true, run: () => (show.value = true) },
  ],
})
</script>

<template>
  <n-modal
    v-model:show="show"
    preset="card"
    title="快捷键"
    style="width: 560px; max-width: 92vw; max-height: 90dvh; overflow-y: auto"
    :bordered="false"
  >
    <n-flex vertical style="gap: 14px">
      <n-text depth="3" style="font-size: 12px">
        导航按当前时间轴结果移动，识别与 Focus 筛选同样适用，到首尾不循环。
        输入框、下拉框和弹窗内不触发导航快捷键；搜索框内可用 Enter 和 Esc。
      </n-text>
      <div v-for="group in groups" :key="group.title" class="hotkey-group">
        <h3 class="hotkey-group-title">{{ group.title }}</h3>
        <div v-for="item in group.items" :key="item.label" class="hotkey-row">
          <span class="hotkey-keys">
            <template v-for="(key, index) in item.keys" :key="key">
              <kbd class="hotkey-key">{{ key }}</kbd>
              <span v-if="index < item.keys.length - 1" class="hotkey-sep">/</span>
            </template>
          </span>
          <span class="hotkey-label">{{ item.label }}</span>
        </div>
      </div>
    </n-flex>
  </n-modal>
</template>

<style scoped>
.hotkey-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hotkey-group-title {
  font-size: 12px;
  font-weight: 600;
  opacity: 0.75;
  margin: 0 0 2px;
}

.hotkey-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.hotkey-keys {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  min-width: 160px;
}

.hotkey-key {
  display: inline-block;
  padding: 1px 6px;
  font-size: 11px;
  line-height: 16px;
  border-radius: 4px;
  background: rgba(128, 128, 128, 0.18);
  border: 1px solid rgba(128, 128, 128, 0.3);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.hotkey-sep {
  font-size: 11px;
  opacity: 0.45;
}

.hotkey-label {
  font-size: 12px;
  opacity: 0.85;
}
@media (max-width: 520px) {
  .hotkey-row {
    flex-direction: column;
    gap: 2px;
  }
}
</style>
