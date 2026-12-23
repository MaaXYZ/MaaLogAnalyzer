<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NFlex,
  NTag,
  NIcon,
  NText,
  NCollapse,
  NCollapseItem,
  NButton,
  NCode,
  NEmpty,
} from 'naive-ui'
import { CopyOutlined } from '@vicons/antd'
import type { NodeInfo } from '../../../types'
import { describeSourceRef } from '../../../utils/sourceLabel'
import SafePreviewImage from '../../../components/SafePreviewImage.vue'
import RawJsonCollapseItem from './RawJsonCollapseItem.vue'
import { formatExecutionDuration } from './detailRows'

const props = defineProps<{
  selectedNode: NodeInfo | null
  nodeErrorImage: string | null
  showInlineImages: boolean
  descriptionColumns: number
  statusType: 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary'
  statusInfo: {
    text: string
    icon: any
  }
  nodeExecutionTime: string
  showNodeCompletedRow: boolean
  nodeCompletedValue: boolean
  isVscodeLaunchEmbed: boolean
  formattedBridgeNodeDefinition: string
  bridgeNodeDefinitionLoading?: boolean
  bridgeNodeDefinitionError?: string | null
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

const nodeDefinitionExpanded = computed(() => expandedNames.value.includes('node-definition'))

// 这个节点出自哪份日志的哪一行：多文件加载（轮转片段 / 双来源）时这是唯一能回答
// 「我在看的是哪份文件里的东西」的地方。取不到来源就整行不渲染。
const nodeSource = computed(() => describeSourceRef(props.selectedNode?.source))
</script>

<template>
  <n-card v-if="props.selectedNode">
    <template #header>
      <span>节点详情</span>
    </template>
    <template #header-extra v-if="props.showOpenCropButton && props.nodeErrorImage">
      <n-button size="small" @click.stop="props.openErrorImageInCrop">打开截图工具</n-button>
    </template>
    <n-descriptions :column="props.descriptionColumns" size="small" label-placement="left" bordered>
      <n-descriptions-item label="节点名称" :span="props.descriptionColumns">
        <n-flex class="detail-identity">
          <span>
            {{ props.selectedNode.name || '未记录' }}
          </span>
          <n-tag :type="props.statusType" size="small">
            <template #icon>
              <n-icon :component="props.statusInfo.icon" v-if="props.statusInfo.icon" />
            </template>
            {{ props.statusInfo.text }}
          </n-tag>
        </n-flex>
      </n-descriptions-item>

      <n-descriptions-item label="执行时间">
        {{ props.nodeExecutionTime }}
      </n-descriptions-item>

      <n-descriptions-item label="执行耗时">
        {{ formatExecutionDuration(props.selectedNode) }}
      </n-descriptions-item>

      <n-descriptions-item label="来源" v-if="nodeSource">
        <n-flex align="center" style="gap: 6px; min-width: 0">
          <n-text :title="nodeSource.path || nodeSource.file" style="font-size: 13px">
            {{ nodeSource.file }}
          </n-text>
          <n-text v-if="nodeSource.line" depth="3" style="font-size: 12px">
            第 {{ nodeSource.line }} 行
          </n-text>
        </n-flex>
      </n-descriptions-item>
    </n-descriptions>

    <details class="detail-related" :key="props.selectedNode.node_id">
      <summary>关联信息</summary>
      <n-descriptions :column="1" size="small" label-placement="left" bordered>
        <n-descriptions-item label="节点 ID">
          {{ props.selectedNode.node_id ?? '未记录' }}
        </n-descriptions-item>
        <n-descriptions-item
          label="识别 ID"
          v-if="props.selectedNode.node_details?.reco_id != null"
        >
          {{ props.selectedNode.node_details.reco_id }}
        </n-descriptions-item>
        <n-descriptions-item
          label="动作 ID"
          v-if="props.selectedNode.node_details?.action_id != null"
        >
          {{ props.selectedNode.node_details.action_id }}
        </n-descriptions-item>
        <n-descriptions-item label="是否完成" v-if="props.showNodeCompletedRow">
          <n-tag :type="props.nodeCompletedValue ? 'success' : 'warning'" size="small">
            {{ props.nodeCompletedValue ? '已完成' : '未完成' }}
          </n-tag>
        </n-descriptions-item>
      </n-descriptions>
    </details>

    <div v-if="props.showInlineImages && props.nodeErrorImage" style="margin-top: 12px">
      <n-text depth="3" style="font-size: 13px">节点截图</n-text>
      <safe-preview-image
        :src="props.resolveImageSrc(props.nodeErrorImage)"
        class="detail-preview-image"
      />
    </div>

    <n-collapse v-model:expanded-names="expandedNames" style="margin-top: 16px">
      <n-collapse-item v-if="props.isVscodeLaunchEmbed" title="节点定义" name="node-definition">
        <template #header-extra>
          <n-button
            v-if="props.formattedBridgeNodeDefinition"
            size="tiny"
            @click.stop="props.copyToClipboard(props.formattedBridgeNodeDefinition)"
          >
            <template #icon>
              <n-icon><copy-outlined /></n-icon>
            </template>
            复制
          </n-button>
        </template>
        <n-text v-if="props.bridgeNodeDefinitionLoading" depth="3" style="font-size: 13px"
          >正在加载节点定义...</n-text
        >
        <n-text v-else-if="props.bridgeNodeDefinitionError" type="error" style="font-size: 13px">{{
          props.bridgeNodeDefinitionError
        }}</n-text>
        <n-code
          v-else-if="props.formattedBridgeNodeDefinition && nodeDefinitionExpanded"
          :code="props.formattedBridgeNodeDefinition"
          language="json"
          :word-wrap="true"
          style="max-height: 500px; overflow: auto; max-width: 100%"
        />
        <n-empty v-else description="未获取到节点定义" />
      </n-collapse-item>
      <raw-json-collapse-item
        title="原始节点数据"
        name="node-json"
        :value="props.selectedNode"
        :expanded-names="expandedNames"
        :format-json="props.formatJson"
        :copy-to-clipboard="props.copyToClipboard"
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
</style>
