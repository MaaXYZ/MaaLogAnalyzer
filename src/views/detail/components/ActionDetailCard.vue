<script setup lang="ts">
import { useMarkedScreenshot } from '../composables/useMarkedScreenshot'
import { computed, ref, watch } from 'vue'
import { NCard, NDescriptions, NDescriptionsItem, NTag, NButton, NText, NCollapse } from 'naive-ui'
import { getRuntimeStatusTagType, getRuntimeStatusText } from '../../../utils/runtimeStatus'
import SafePreviewImage from '../../../components/SafePreviewImage.vue'
import RawJsonCollapseItem from './RawJsonCollapseItem.vue'
import {
  buildActionDetailRows,
  formatDetailValue,
  formatExecutionDuration,
  isSecondaryActionRow,
} from './detailRows'
import type { UnifiedFlowItem } from '../../../types'

const props = defineProps<{
  currentActionDetails: any
  currentActionItem: UnifiedFlowItem | null
  currentActionStatus: 'success' | 'failed' | 'running' | null
  actionErrorImage: string | null
  actionScreenshot: string | null
  showInlineImages: boolean
  actionExecutionTime: string
  descriptionColumns: number
  rawJsonDefaultExpanded: string[]
  resolveImageSrc: (source: string) => string
  formatJson: (obj: any) => string
  copyToClipboard: (text: string) => void
  showOpenCropButton: boolean
  openErrorImageInCrop: () => void | Promise<void>
}>()

const expandedNames = ref<string[]>([...props.rawJsonDefaultExpanded])
watch(
  () => props.rawJsonDefaultExpanded,
  (names) => {
    expandedNames.value = [...names]
  },
)

const actionDetailRows = computed(() =>
  buildActionDetailRows(props.currentActionDetails, props.descriptionColumns),
)

const primaryRows = computed(() =>
  actionDetailRows.value.filter((row) => !isSecondaryActionRow(row)),
)
const secondaryRows = computed(() => actionDetailRows.value.filter(isSecondaryActionRow))
const actionDuration = computed(() => {
  const detail = props.currentActionDetails
  return formatExecutionDuration(detail?.ts && detail?.end_ts ? detail : props.currentActionItem)
})

const resolvedScreenshot = computed(() =>
  props.showInlineImages && props.actionScreenshot
    ? props.resolveImageSrc(props.actionScreenshot)
    : null,
)
const isErrorFrame = computed(() => props.actionScreenshot === props.actionErrorImage)
const { actionBox, actionMarkerHint, markedScreenshot } = useMarkedScreenshot(
  computed(() => props.currentActionDetails),
  computed(() => (isErrorFrame.value ? null : resolvedScreenshot.value)),
)
</script>

<template>
  <n-card>
    <template #header>
      <span>动作详情</span>
    </template>
    <template #header-extra v-if="props.showOpenCropButton && props.actionScreenshot">
      <n-button size="small" @click.stop="props.openErrorImageInCrop">打开截图工具</n-button>
    </template>
    <n-descriptions :column="props.descriptionColumns" size="small" label-placement="left" bordered>
      <n-descriptions-item label="节点名称">
        <div class="detail-identity">
          <span>{{ props.currentActionDetails?.name || '未记录' }}</span>
          <n-tag
            :type="
              props.currentActionStatus
                ? getRuntimeStatusTagType(props.currentActionStatus)
                : 'default'
            "
            size="small"
          >
            {{
              props.currentActionStatus ? getRuntimeStatusText(props.currentActionStatus) : '未记录'
            }}
          </n-tag>
        </div>
      </n-descriptions-item>
      <n-descriptions-item label="动作类型">
        {{ props.currentActionDetails?.action || '未记录' }}
      </n-descriptions-item>

      <n-descriptions-item label="执行时间">
        {{ props.actionExecutionTime }}
      </n-descriptions-item>
      <n-descriptions-item label="执行耗时">
        {{ actionDuration }}
      </n-descriptions-item>

      <n-descriptions-item label="识别位置" :span="props.descriptionColumns" v-if="actionBox">
        <n-text code> [{{ actionBox.join(', ') }}] </n-text>
      </n-descriptions-item>

      <n-descriptions-item
        v-for="row in primaryRows"
        :key="row.label"
        :label="row.label"
        :span="row.span"
      >
        <n-text code class="detail-value">
          {{ formatDetailValue(row.value) }}
        </n-text>
      </n-descriptions-item>
    </n-descriptions>

    <details class="detail-related" :key="props.currentActionItem?.id">
      <summary>关联信息与输入参数</summary>
      <n-descriptions :column="1" size="small" label-placement="left" bordered>
        <n-descriptions-item label="动作 ID">
          {{ props.currentActionDetails?.action_id ?? '未记录' }}
        </n-descriptions-item>
        <n-descriptions-item v-for="row in secondaryRows" :key="row.label" :label="row.label">
          <n-text class="detail-value">{{ formatDetailValue(row.value) }}</n-text>
        </n-descriptions-item>
      </n-descriptions>
    </details>

    <div v-if="resolvedScreenshot" style="margin-top: 12px">
      <n-text depth="3" style="font-size: 13px">
        {{ isErrorFrame ? '失败截图' : markedScreenshot ? actionMarkerHint : '识别帧' }}
      </n-text>
      <safe-preview-image
        :src="markedScreenshot ?? resolvedScreenshot"
        class="detail-preview-image"
      />
    </div>

    <n-collapse v-model:expanded-names="expandedNames" style="margin-top: 16px">
      <raw-json-collapse-item
        title="原始动作数据"
        name="action-json"
        :value="props.currentActionDetails"
        :expanded-names="expandedNames"
        :format-json="props.formatJson"
        :copy-to-clipboard="props.copyToClipboard"
        max-height="400px"
        default-expand-all
      />
    </n-collapse>
  </n-card>
</template>

<style scoped>
.detail-preview-image {
  display: block;
  max-width: 100%;
  width: 100%;
}

.detail-preview-image :deep(img) {
  display: block;
  max-width: 100%;
  width: 100%;
  height: auto;
  border-radius: 4px;
}

.detail-value {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
