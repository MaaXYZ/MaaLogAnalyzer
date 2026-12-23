import { describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import { useDetailFlowSelection } from '../../../detail/composables/useDetailFlowSelection'
import type { ActionDetail, NodeInfo, UnifiedFlowItem } from '../../../../types'
import { executionFrame, nodeRecognitionId, previewFrames } from '../executionFrames'

const action: ActionDetail = {
  action_id: 3,
  action: 'Click',
  box: [5, 6, 7, 8],
  detail: { point: [50, 60] },
  name: 'Open',
  success: true,
}
const hit: UnifiedFlowItem = {
  id: 'hit',
  type: 'recognition',
  name: 'Open',
  ts: '12:00:00',
  status: 'success',
  reco_id: 2,
  vision_image: 'match.jpg',
}
const miss: UnifiedFlowItem = {
  ...hit,
  id: 'miss',
  status: 'failed',
  reco_id: 1,
  vision_image: 'miss.jpg',
}
const main: UnifiedFlowItem = {
  id: 'main',
  type: 'action',
  name: 'Open',
  ts: '12:00:01',
  status: 'success',
  action_details: action,
}
const node: NodeInfo = {
  task_id: 7,
  node_id: 8,
  name: 'Open',
  status: 'success',
  ts: hit.ts,
  next_list: [],
  node_details: { action_id: 3, completed: true, name: 'Open', node_id: 8, reco_id: 2 },
  action_details: action,
  node_flow: [miss, hit, main],
}

describe('executionFrame', () => {
  it('keeps steps without an image empty', () => {
    expect(executionFrame({ ...node, node_flow: [] })).toBeNull()
    expect(executionFrame(node, { ...miss, vision_image: undefined })).toBeNull()
  })
  it('uses the recorded recognition id, not the last attempt or a matching name', () => {
    const repeated = { ...node, node_flow: [hit, miss, main] }
    expect(nodeRecognitionId(repeated)).toBe(2)
    expect(executionFrame(repeated)).toMatchObject({ source: 'match.jpg', action })
    expect(executionFrame(repeated, miss)).toEqual({
      source: 'miss.jpg',
      label: '识别未命中 · Open',
    })
  })
  it('never annotates a failure screenshot or a fallback attempt', () => {
    const failed = { ...node, error_image: 'error.jpg' }
    expect(executionFrame(failed)).toEqual({ source: 'error.jpg', label: '失败截图' })
    expect(executionFrame(failed, main)).toMatchObject({ source: 'match.jpg', action })
    expect(executionFrame({ ...node, node_flow: [miss] })?.action).toBeUndefined()
    expect(executionFrame({ ...failed, node_flow: [miss] }, main)?.action).toBeUndefined()
  })
  it('pairs a failed main action with unmarked failure evidence but isolates nested items', () => {
    const failed: UnifiedFlowItem = { ...main, status: 'failed' }
    const nested = { ...failed, id: 'nested', task_id: 99 }
    const parent = { ...hit, children: [{ ...miss, error_image: 'child.jpg' }] }
    const selected = { ...node, node_flow: [parent, failed, nested], error_image: 'error.jpg' }
    const selectedFlowItemId = ref(failed.id)
    const { selectedFlowErrorImage } = useDetailFlowSelection({
      selectedNode: shallowRef(selected),
      selectedFlowItemId,
    })
    const primary = executionFrame(selected, failed)
    expect(previewFrames(primary, failed, null, selectedFlowErrorImage.value)).toEqual([
      { source: 'match.jpg', label: '识别结果 · Open', action },
      { source: 'error.jpg', label: '失败截图' },
    ])
    expect(
      executionFrame(selected, failed, { raw: 'error.jpg', draws: [] })?.action,
    ).toBeUndefined()
    selectedFlowItemId.value = nested.id
    expect(selectedFlowErrorImage.value).toBeNull()
    selectedFlowItemId.value = parent.id
    expect(selectedFlowErrorImage.value).toBeNull()
  })
  it('keeps nested actions separate from the parent recognition', () => {
    const nested = { ...main, action_details: { ...action, action_id: 4 } }
    expect(executionFrame(node, nested, { raw: 'parent', draws: [] })).toBeNull()
    expect(executionFrame({ ...node, node_flow: [{ ...main, children: [miss] }] })).toEqual({
      source: 'miss.jpg',
      label: '识别未命中 · Open',
    })
  })
  it('uses raw bridge images for action overlays and drawn images for recognitions', () => {
    const bridge = { raw: 'raw', draws: ['draw'] }
    expect(executionFrame(node, null, bridge)).toMatchObject({ source: 'raw', action })
    expect(executionFrame(node, main, bridge)).toMatchObject({ source: 'raw', action })
    expect(executionFrame(node, hit, bridge)).toEqual({ source: 'draw', label: '识别结果 · Open' })
  })
  it('only enables template panel detection on drawn template matches', () => {
    const match = {
      ...hit,
      reco_details: {
        reco_id: 2,
        name: 'Open',
        algorithm: 'TemplateMatch',
        box: action.box,
        detail: {},
      },
    }
    const selected = { ...node, node_flow: [match, main] }
    const bridge = { raw: 'raw', draws: ['draw', 'another'] }
    expect(executionFrame(selected, main)?.templateMatch).toBe(true)
    expect(executionFrame(selected, main, bridge)?.templateMatch).toBeUndefined()
    expect(executionFrame({ ...selected, error_image: 'error' })?.templateMatch).toBeUndefined()
    const frames = previewFrames(executionFrame(selected, match, bridge), match, bridge, 'error')
    expect(frames.filter((f) => f.templateMatch).map((f) => f.source)).toEqual([
      'draw',
      'another',
      'match.jpg',
    ])
  })
  it('does not label an earlier hit as the final attempt when the id is missing', () => {
    const earlier = {
      ...hit,
      reco_details: { reco_id: 2, name: 'Open', algorithm: 'OCR', box: action.box, detail: {} },
    }
    const incomplete = { ...node, node_details: undefined, node_flow: [earlier, miss] }
    expect(nodeRecognitionId(incomplete)).toBe(1)
    expect(executionFrame(incomplete)?.source).toBe('miss.jpg')
    expect(executionFrame(incomplete)?.action).toBeUndefined()
    expect(executionFrame(node, { ...main, task_id: 99 })).toBeNull()
  })
  it('keeps raw, drawn and error evidence available without repeating the primary image', () => {
    const bridge = { raw: 'raw', draws: ['draw', 'other'] }
    const primary = { source: 'draw', label: '识别结果 · Open' }
    const frames = previewFrames(primary, hit, bridge, 'error')
    expect(frames.map((frame) => frame.source)).toEqual([
      'draw',
      'other',
      'match.jpg',
      'raw',
      'error',
    ])
    expect(previewFrames({ ...primary, action }, main, bridge, 'error')).toEqual([
      { ...primary, action },
      { source: 'error', label: '失败截图' },
    ])
  })
  it('keeps all wait-freezes frames in order', () => {
    const flow: UnifiedFlowItem = {
      id: 'freeze',
      type: 'wait_freezes',
      name: 'Wait',
      ts: hit.ts,
      status: 'success',
      wait_freezes_details: { wf_id: 1, images: ['first', 'second'] },
    }
    const frames = previewFrames(
      { source: 'first', label: '等待画面稳定 · Wait' },
      flow,
      null,
      null,
    )
    expect(frames.map((frame) => frame.source)).toEqual(['first', 'second'])
  })
  it('shows wait-freezes evidence on its own step', () => {
    expect(
      executionFrame(node, {
        id: 'freeze',
        type: 'wait_freezes',
        name: 'Wait',
        ts: hit.ts,
        status: 'success',
        wait_freezes_details: { wf_id: 1, images: ['freeze.jpg'] },
      }),
    ).toEqual({ source: 'freeze.jpg', label: '等待画面稳定 · Wait' })
  })
})
