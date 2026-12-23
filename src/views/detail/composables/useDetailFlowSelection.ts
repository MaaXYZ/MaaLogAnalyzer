import { computed, type Ref } from 'vue'
import type { NodeInfo, RecognitionAttempt, UnifiedFlowItem } from '../../../types'
import { isMainAction } from '../../process/utils/executionFrames'
import {
  buildNodeActionTimelineItems,
  buildNodeFlowItems,
  buildNodeRecognitionAttempts,
} from '@windsland52/maa-log-parser/node-flow'

interface UseDetailFlowSelectionOptions {
  selectedNode: Ref<NodeInfo | null>
  selectedFlowItemId: Ref<string | null | undefined>
}

const flattenFlowItems = (
  items: UnifiedFlowItem[] | undefined,
  output: UnifiedFlowItem[] = [],
): UnifiedFlowItem[] => {
  if (!items || items.length === 0) return output
  for (const item of items) {
    output.push(item)
    if (item.children && item.children.length > 0) {
      flattenFlowItems(item.children, output)
    }
  }
  return output
}

const pickFirstErrorImage = (items: UnifiedFlowItem[] | undefined): string | null => {
  const flattened = flattenFlowItems(items)
  for (const item of flattened) {
    if (item.type !== 'recognition' && item.type !== 'recognition_node') continue
    const candidate = item.error_image
    if (candidate) return candidate
  }
  return null
}

const resolveSyntheticFlowItem = (node: NodeInfo, flowItemId: string): UnifiedFlowItem | null => {
  if (/^node\.action\.\d+$/.test(flowItemId)) {
    return buildNodeActionTimelineItems(node).find((item) => item.id === flowItemId) ?? null
  }

  return null
}

export const useDetailFlowSelection = (options: UseDetailFlowSelectionOptions) => {
  const pickRecognitionErrorImage = (attempts: RecognitionAttempt[]): string | null => {
    for (let index = attempts.length - 1; index >= 0; index -= 1) {
      const attempt = attempts[index]
      if (attempt.error_image) return attempt.error_image
      if (attempt.nested_nodes?.length) {
        const nested = pickRecognitionErrorImage(attempt.nested_nodes)
        if (nested) return nested
      }
    }
    return null
  }

  const pickFlowErrorImage = (items: UnifiedFlowItem[]): string | null => {
    for (let index = items.length - 1; index >= 0; index -= 1) {
      const item = items[index]
      if (item.error_image) return item.error_image
      if (item.children?.length) {
        const nested = pickFlowErrorImage(item.children)
        if (nested) return nested
      }
    }
    return null
  }

  const selectedNodeDisplayErrorImage = computed(() => {
    const node = options.selectedNode.value
    if (!node) return null
    if (node.error_image) return node.error_image
    if (node.status !== 'failed') return null

    const recognitionErrorImage = pickRecognitionErrorImage(buildNodeRecognitionAttempts(node))
    if (recognitionErrorImage) return recognitionErrorImage

    return pickFlowErrorImage(buildNodeFlowItems(node))
  })

  const selectedFlowItem = computed<UnifiedFlowItem | null>(() => {
    if (!options.selectedNode.value || !options.selectedFlowItemId.value) return null
    const flattened = flattenFlowItems(buildNodeFlowItems(options.selectedNode.value))
    const direct = flattened.find((item) => item.id === options.selectedFlowItemId.value)
    if (direct) return direct
    return resolveSyntheticFlowItem(options.selectedNode.value, options.selectedFlowItemId.value)
  })

  const isFlowItemSelected = computed(() => !!selectedFlowItem.value)

  const selectedFlowErrorImage = computed(() => {
    const selected = selectedFlowItem.value
    if (!selected) return null
    if (selected.error_image) return selected.error_image
    if (selected.type === 'recognition' || selected.type === 'recognition_node') return null
    if (selected.type === 'action' || selected.type === 'action_node') {
      const node = options.selectedNode.value
      return node && selected.status === 'failed' && isMainAction(node, selected)
        ? (node.error_image ?? null)
        : null
    }
    return pickFirstErrorImage(selected.children)
  })

  return {
    selectedFlowItem,
    isFlowItemSelected,
    selectedFlowErrorImage,
    selectedNodeDisplayErrorImage,
  }
}
