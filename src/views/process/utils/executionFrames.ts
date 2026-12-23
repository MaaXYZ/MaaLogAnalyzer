import type { ActionDetail, NodeInfo, UnifiedFlowItem } from '../../../types'

export interface ExecutionFrame {
  source: string
  label: string
  action?: ActionDetail
  templateMatch?: boolean
}

type BridgeImages = { raw: string | null; draws: string[] }

function nodeRecognition(node: NodeInfo) {
  const id = node.node_details?.reco_id || node.reco_details?.reco_id
  const items = node.node_flow ?? []
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]
    if (item.type !== 'recognition' && item.type !== 'recognition_node') continue
    if (item.task_id != null && item.task_id !== node.task_id) continue
    if (!id || (item.reco_id ?? item.reco_details?.reco_id) === id) return item
  }
}

export function nodeRecognitionId(node: NodeInfo) {
  const id = node.node_details?.reco_id || node.reco_details?.reco_id
  if (id) return id
  const recognition = nodeRecognition(node)
  return recognition?.reco_id ?? recognition?.reco_details?.reco_id
}

export function isMainAction(node: NodeInfo, item: UnifiedFlowItem) {
  return (
    (item.type === 'action' || item.type === 'action_node') &&
    (item.task_id == null || item.task_id === node.task_id) &&
    !!item.action_details &&
    item.action_details.action_id === node.action_details?.action_id
  )
}

function recognitionLabel(item: UnifiedFlowItem) {
  if (item.type === 'wait_freezes') return `等待画面稳定 · ${item.name}`
  return `${item.status === 'failed' ? '识别未命中' : '识别结果'} · ${item.name}`
}

function recognitionFrame(item: UnifiedFlowItem, source: string): ExecutionFrame {
  const frame: ExecutionFrame = { source, label: recognitionLabel(item) }
  if (item.reco_details?.algorithm === 'TemplateMatch') frame.templateMatch = true
  return frame
}

function itemFrame(item: UnifiedFlowItem): ExecutionFrame | null {
  if (item.error_image) return { source: item.error_image, label: `失败截图 · ${item.name}` }
  if (item.vision_image) return recognitionFrame(item, item.vision_image)
  const freeze = item.wait_freezes_details?.images?.[0]
  return freeze ? { source: freeze, label: `等待画面稳定 · ${item.name}` } : null
}

export function previewFrames(
  primary: ExecutionFrame | null,
  flow: UnifiedFlowItem | null,
  bridge: BridgeImages | null | undefined,
  errorImage: string | null,
): ExecutionFrame[] {
  if (!primary) return errorImage ? [{ source: errorImage, label: '失败截图' }] : []
  const frames = [primary]
  const seen = new Set([primary.source])
  const add = (frame: ExecutionFrame) => {
    if (!frame.source || seen.has(frame.source)) return
    seen.add(frame.source)
    frames.push(frame)
  }
  if (
    flow?.type === 'recognition' ||
    flow?.type === 'recognition_node' ||
    flow?.type === 'wait_freezes'
  ) {
    for (const draw of bridge?.draws ?? []) add(recognitionFrame(flow, draw))
    if (flow.vision_image) add(recognitionFrame(flow, flow.vision_image))
    if (bridge?.raw) add({ source: bridge.raw, label: `识别原图 · ${flow.name}` })
    for (const source of flow.wait_freezes_details?.images ?? [])
      add({ source, label: `等待画面稳定 · ${flow.name}` })
  }
  if (errorImage) add({ source: errorImage, label: '失败截图' })
  return frames
}

function lastFrame(items: UnifiedFlowItem[]): ExecutionFrame | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]
    const frame = itemFrame(item) ?? (item.children && lastFrame(item.children))
    if (frame) return frame
  }
  return null
}

export function executionFrame(
  node: NodeInfo,
  flow: UnifiedFlowItem | null = null,
  bridge?: BridgeImages | null,
): ExecutionFrame | null {
  const isAction = flow && (flow.type === 'action' || flow.type === 'action_node')
  if (flow && !isAction) {
    if (
      flow.type === 'recognition' ||
      flow.type === 'recognition_node' ||
      flow.type === 'wait_freezes'
    ) {
      if (bridge?.draws[0]) return recognitionFrame(flow, bridge.draws[0])
      if (bridge?.raw) return { source: bridge.raw, label: `识别原图 · ${flow.name}` }
    }
    return itemFrame(flow)
  }
  if (flow && !isMainAction(node, flow)) return itemFrame(flow)
  if (!flow && node.error_image) return { source: node.error_image, label: '失败截图' }
  const recognition = nodeRecognition(node)
  const source = bridge?.raw || recognition?.vision_image || bridge?.draws[0]
  if (source) {
    if (source === flow?.error_image || source === node.error_image)
      return { source, label: '失败截图' }
    const matched = recognition ? recognition.status === 'success' : !!node.reco_details?.box
    const frame: ExecutionFrame = bridge?.raw
      ? { source, label: `识别原图 · ${recognition?.name ?? node.name}` }
      : recognition
        ? recognitionFrame(recognition, source)
        : { source, label: `识别结果 · ${node.name}` }
    if (matched && (bridge?.raw || recognition?.vision_image))
      frame.action = flow?.action_details ?? node.action_details
    return frame
  }
  if (flow)
    return (
      itemFrame(flow) ??
      (node.error_image ? { source: node.error_image, label: '节点失败截图' } : null)
    )
  return node.node_flow ? lastFrame(node.node_flow) : null
}
