import { computed } from 'vue'
import type { NodeInfo } from '../../../types'
import { executionFrame } from '../../process/utils/executionFrames'
import { useDetailPresentationState } from './useDetailPresentationState'
import { useDetailFlowSelection } from './useDetailFlowSelection'
import { useDetailFlowDetails } from './useDetailFlowDetails'
import { useDetailBridgeRecognition } from './useDetailBridgeRecognition'
import { useDetailNodeDefinition } from './useDetailNodeDefinition'
import { useDetailUiHelpers } from './useDetailUiHelpers'
import {
  buildActionFocusCardData,
  buildNodeFocusCardData,
  buildRecognitionFocusCardData,
} from './focus'
import type { BridgeOpenCropRequest } from './types'

interface DetailViewControllerProps {
  selectedNode: NodeInfo | null
  selectedFlowItemId?: string | null
  bridgeRecognitionImages?: {
    raw: string | null
    draws: string[]
  } | null
  bridgeRecognitionImageRefs?: {
    raw: number | null
    draws: number[]
  } | null
  bridgeRecognitionLoading?: boolean
  bridgeRecognitionError?: string | null
  isVscodeLaunchEmbed?: boolean
  bridgeNodeDefinition?: string | null
  bridgeNodeDefinitionLoading?: boolean
  bridgeNodeDefinitionError?: string | null
  bridgeOpenCrop?: ((request: BridgeOpenCropRequest) => Promise<void>) | null
}

export const useDetailViewController = (props: DetailViewControllerProps) => {
  const { rawJsonDefaultExpanded, resolveImageSrc, formatJson, copyToClipboard } =
    useDetailUiHelpers()

  const {
    selectedFlowItem,
    isFlowItemSelected,
    selectedFlowErrorImage,
    selectedNodeDisplayErrorImage,
  } = useDetailFlowSelection({
    selectedNode: computed(() => props.selectedNode),
    selectedFlowItemId: computed(() => props.selectedFlowItemId),
  })

  const {
    currentRecognitionItem,
    currentAttempt,
    currentRecognition,
    hasRecognition,
    currentActionItem,
    currentActionDetails,
    hasAction,
    currentActionStatus,
  } = useDetailFlowDetails({
    selectedFlowItem,
  })

  const {
    statusType,
    statusInfo,
    recognitionExecutionTime,
    actionExecutionTime,
    selectedFlowExecutionTime,
    nodeExecutionTime,
    showFlowFallback,
    getFlowTypeLabel,
    showNodeCompletedRow,
    nodeCompletedValue,
  } = useDetailPresentationState({
    selectedNode: computed(() => props.selectedNode),
    selectedFlowItem,
    currentRecognitionItem,
    currentActionItem,
    currentActionDetails,
    hasRecognition,
    hasAction,
  })

  const {
    isVscodeLaunchEmbed,
    bridgeRecognitionRawImage,
    bridgeRecognitionDrawImages,
    showOpenCropButton,
    openCropImageAvailable,
    openRecognitionInCrop,
    openImageInCrop,
  } = useDetailBridgeRecognition({
    isVscodeLaunchEmbed: computed(() => props.isVscodeLaunchEmbed),
    bridgeOpenCrop: computed(() => props.bridgeOpenCrop),
    bridgeRecognitionImages: computed(() => props.bridgeRecognitionImages),
    bridgeRecognitionImageRefs: computed(() => props.bridgeRecognitionImageRefs),
    currentRecognition,
    currentRecognitionItem,
    selectedNode: computed(() => props.selectedNode),
  })

  const { formattedBridgeNodeDefinition } = useDetailNodeDefinition({
    bridgeNodeDefinition: computed(() => props.bridgeNodeDefinition),
  })

  const currentActionScreenshot = computed(() => {
    const node = props.selectedNode
    const action = currentActionItem.value
    if (!node || !action) return null
    const frame = executionFrame(node, action, props.bridgeRecognitionImages)
    return frame?.action ? frame.source : selectedFlowErrorImage.value
  })

  const openSelectedFlowErrorInCrop = () =>
    openImageInCrop(selectedFlowErrorImage.value, selectedFlowItem.value)
  const openCurrentActionErrorInCrop = () =>
    openImageInCrop(
      currentActionScreenshot.value,
      currentActionItem.value ?? currentActionDetails.value,
    )
  const openSelectedNodeErrorInCrop = () =>
    openImageInCrop(selectedNodeDisplayErrorImage.value, props.selectedNode)

  const currentFocusCard = computed(() => {
    if (currentRecognitionItem.value) {
      return buildRecognitionFocusCardData(currentRecognitionItem.value, props.selectedNode)
    }

    if (currentActionItem.value) {
      return buildActionFocusCardData(currentActionItem.value, props.selectedNode)
    }

    if (!isFlowItemSelected.value && props.selectedNode) {
      return buildNodeFocusCardData(props.selectedNode)
    }

    return null
  })

  return {
    rawJsonDefaultExpanded,
    resolveImageSrc,
    formatJson,
    copyToClipboard,
    selectedFlowItem,
    isFlowItemSelected,
    selectedFlowErrorImage,
    currentRecognitionItem,
    currentAttempt,
    currentRecognition,
    hasRecognition,
    currentActionItem,
    currentActionDetails,
    hasAction,
    currentActionStatus,
    statusType,
    statusInfo,
    recognitionExecutionTime,
    actionExecutionTime,
    selectedFlowExecutionTime,
    nodeExecutionTime,
    showFlowFallback,
    getFlowTypeLabel,
    showNodeCompletedRow,
    nodeCompletedValue,
    isVscodeLaunchEmbed,
    bridgeRecognitionRawImage,
    bridgeRecognitionDrawImages,
    showOpenCropButton,
    openCropImageAvailable,
    openRecognitionInCrop,
    openSelectedFlowErrorInCrop,
    openCurrentActionErrorInCrop,
    openSelectedNodeErrorInCrop,
    formattedBridgeNodeDefinition,
    selectedNodeDisplayErrorImage,
    currentActionScreenshot,
    currentFocusCard,
  }
}
