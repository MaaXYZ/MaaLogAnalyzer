import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { UnifiedFlowItem } from '../../../types'
import { useDetailFlowDetails } from '../composables/useDetailFlowDetails'
import {
  buildActionDetailRows,
  buildRecognitionDetailRows,
  buildWaitFreezesDetailRows,
  formatDetailValue,
  formatExecutionDuration,
  getRecognitionState,
  isSecondaryActionRow,
} from './detailRows'

describe('detailRows', () => {
  it('builds OCR recognition result rows from all/filtered/best', () => {
    const rows = buildRecognitionDetailRows(
      {
        box: [10, 20, 30, 40],
        detail: {
          all: [
            { box: [10, 20, 30, 40], score: 0.92, text: 'OK' },
            { box: [50, 60, 70, 80], score: 0.5, text: 'NO' },
          ],
          filtered: [{ box: [10, 20, 30, 40], score: 0.92, text: 'OK' }],
          best: { box: [10, 20, 30, 40], score: 0.92, text: 'OK' },
        },
      },
      2,
    )

    expect(rows.map((row) => row.label)).toEqual(['候选结果', '匹配分数', '识别文本'])
    expect(rows.map((row) => row.value)).toEqual(['全部 2 / 通过筛选 1', 0.92, 'OK'])
    expect(getRecognitionState({ box: [10, 20, 30, 40] })).toBe('命中')
  })

  it('shows a single rejected score as a candidate, never as the best match', () => {
    const detail = { all: [{ score: 0.707205 }], filtered: [], best: null }
    const rows = buildRecognitionDetailRows({ box: null, detail }, 1)
    expect(rows).toContainEqual({ label: '候选分数', value: 0.707205 })
    expect(rows.map((row) => row.label)).not.toContain('最佳结果')
    detail.all.push({ score: 0.6 })
    expect(
      buildRecognitionDetailRows({ box: null, detail }, 1).map((row) => row.label),
    ).not.toContain('候选分数')
  })

  it('builds And/Or recognition child summaries', () => {
    const rows = buildRecognitionDetailRows(
      {
        box: null,
        detail: [
          {
            name: 'Icon',
            algorithm: 'TemplateMatch',
            box: [1, 2, 3, 4],
            detail: {
              all: [{ box: [1, 2, 3, 4], score: 0.9 }],
              filtered: [{ box: [1, 2, 3, 4], score: 0.9 }],
              best: { box: [1, 2, 3, 4], score: 0.9 },
            },
          },
          {
            name: 'Text',
            algorithm: 'OCR',
            box: null,
            detail: {
              all: [{ box: [5, 6, 7, 8], score: 0.8, text: 'NO' }],
              filtered: [],
              best: null,
            },
          },
        ],
      },
      3,
    )

    expect(rows.map((row) => row.label)).toEqual(['子识别汇总', '子识别 1', '子识别 2'])
    expect(rows[0].value).toBe('命中 1 / 2')
    expect(rows[1].value).toBe('未命中 Text (OCR)，all 1，filtered 0，best -')
    expect(rows[2].value).toBe(
      '命中 Icon (TemplateMatch)，box=[1, 2, 3, 4]，all 1，filtered 1，best score=0.9',
    )
  })

  it('builds click action rows in action-specific order', () => {
    const rows = buildActionDetailRows(
      {
        action: 'Click',
        detail: { point: [100, 200], contact: 1, pressure: 3 },
      },
      2,
    )

    expect(rows.map((row) => row.label)).toEqual(['实际坐标', '触点', '压力'])
    expect(rows.map((row) => row.value)).toEqual([[100, 200], 1, 3])
  })

  it('builds swipe action rows with path fields before input metadata', () => {
    const rows = buildActionDetailRows(
      {
        action: 'Swipe',
        detail: {
          begin: [10, 20],
          end: [
            [30, 40],
            [50, 60],
          ],
          duration: [100, 120],
          end_hold: [0, 20],
          only_hover: false,
          contact: 0,
        },
      },
      2,
    )

    expect(rows.map((row) => row.label)).toEqual([
      '起点',
      '终点',
      '配置时长',
      '终点停留',
      '仅悬停',
      '触点',
    ])
    expect(rows[1]).toMatchObject({ label: '终点', span: 2 })
  })

  it('builds shell and screencap rows from MaaFramework runtime detail', () => {
    const shellRows = buildActionDetailRows(
      {
        action: 'Shell',
        detail: { cmd: 'echo ok', shell_timeout: 20000, success: true, output: 'ok\n' },
      },
      2,
    )
    expect(shellRows.map((row) => row.label)).toEqual([
      '命令',
      'Shell 超时',
      '详情结果',
      'Shell 输出',
    ])
    expect(shellRows[3]).toMatchObject({ value: 'ok\n', span: 2 })

    const screencapRows = buildActionDetailRows(
      {
        action: 'Screencap',
        detail: { filepath: '/tmp/a.png', format: 'png', quality: 100, success: true },
      },
      2,
    )
    expect(screencapRows.map((row) => row.label)).toEqual([
      '截图路径',
      '截图格式',
      '截图质量',
      '详情结果',
    ])
  })

  it('omits the placeholder point for TouchUp rows', () => {
    const rows = buildActionDetailRows(
      {
        action: 'TouchUp',
        detail: { contact: 2, point: [0, 0], pressure: 0, auto_up: false },
      },
      2,
    )

    // point 是框架写入的 [0,0] 占位值，不应作为“实际坐标”展示
    expect(rows.map((row) => row.label)).toEqual(['触点'])
    expect(rows[0].value).toBe(2)
  })

  it('distinguishes missing, missed and running recognition evidence', () => {
    expect(getRecognitionState(null)).toBe('未记录')
    expect(getRecognitionState({ detail: {} }, 'failed')).toBe('未记录')
    expect(getRecognitionState({ box: null }, 'failed')).toBe('未命中')
    expect(getRecognitionState({ box: null }, 'running')).toBe('识别中')
    expect(buildRecognitionDetailRows({ detail: {} }, 1)).toEqual([])
    const rows = buildRecognitionDetailRows({ detail: [{ name: 'Child' }] }, 1)
    expect(rows[1].value).toContain('未记录 Child')
  })

  it('retains a best-result box only when it differs from the recorded recognition box', () => {
    const recognition = { box: [1, 2, 3, 4], detail: { best: { box: [1, 2, 3, 4] } } }
    expect(buildRecognitionDetailRows(recognition, 1)).toEqual([])
    recognition.detail.best.box = [5, 6, 7, 8]
    expect(buildRecognitionDetailRows(recognition, 1)).toContainEqual({
      label: '候选位置',
      value: [5, 6, 7, 8],
      span: undefined,
    })
  })

  it('preserves zero scores, class indices and counts without inventing candidates', () => {
    const rows = buildRecognitionDetailRows(
      { detail: { best: { score: 0, count: 0, cls_index: 0 } } },
      1,
    )
    expect(rows.map((row) => row.value)).toEqual([0, 0, 0])
    expect(rows.map((row) => row.label)).not.toContain('候选结果')
  })

  it('does not fabricate IDs, boxes or algorithms for incomplete flow records', () => {
    const selectedFlowItem = ref<UnifiedFlowItem | null>({
      id: 'reco',
      type: 'recognition',
      name: 'Pending',
      status: 'running',
      ts: '00:00:00.000',
    })
    const state = useDetailFlowDetails({ selectedFlowItem })
    expect(state.currentRecognition.value).toMatchObject({ name: 'Pending' })
    expect(state.currentRecognition.value).not.toHaveProperty('box')
    expect(state.currentRecognition.value?.reco_id).toBeUndefined()
    expect(
      getRecognitionState(state.currentRecognition.value, state.currentAttempt.value?.status),
    ).toBe('识别中')
    selectedFlowItem.value = {
      ...selectedFlowItem.value!,
      type: 'action',
      status: 'failed',
      node_id: 7,
    }
    expect(state.currentActionDetails.value?.action_id).toBeUndefined()
    expect(state.currentActionDetails.value).not.toHaveProperty('box')
    expect(state.currentActionStatus.value).toBe('failed')
    selectedFlowItem.value = null
    expect(state.hasRecognition.value).toBe(false)
    expect(state.hasAction.value).toBe(false)
  })

  it('formats observed durations without confusing missing ends with zero or limiting long runs', () => {
    expect(formatExecutionDuration({ ts: '00:00:00.000', end_ts: '00:00:00.000' })).toBe('0ms')
    expect(formatExecutionDuration({ ts: '00:00:00.000', end_ts: '00:00:01.250' })).toBe('1.25s')
    expect(
      formatExecutionDuration({ ts: '2026-01-01 23:30:00', end_ts: '2026-01-02 01:00:00' }),
    ).toBe('1h 30m')
    expect(formatExecutionDuration({ ts: '00:00:01.000' })).toBe('未记录')
    expect(formatExecutionDuration({ ts: 'invalid', end_ts: '00:00:01.000' })).toBe('未记录')
    expect(formatExecutionDuration({ ts: '00:00:02.000', end_ts: '00:00:01.000' })).toBe('未记录')
    expect(formatExecutionDuration(null)).toBe('未记录')
    expect(formatExecutionDuration(null, 0)).toBe('0ms')
    expect(formatExecutionDuration({ ts: '00:00:00', end_ts: '00:00:01' }, 77)).toBe('77ms')
    expect(formatExecutionDuration(null, NaN)).toBe('未记录')
  })

  it('shows only recorded freeze parameters with explicit millisecond units', () => {
    expect(buildWaitFreezesDetailRows()).toEqual([])
    expect(buildWaitFreezesDetailRows({ wf_id: 9 })).toEqual([])
    const rows = buildWaitFreezesDetailRows({
      wf_id: 9,
      phase: 'post',
      roi: [1, 2, 3, 4],
      reco_ids: [],
      param: { time: 300, timeout: -1, rate_limit: 0, threshold: 0.95, method: 0 },
    })
    expect(rows.map((row) => [row.label, row.value])).toEqual([
      ['等待阶段', 'post'],
      ['检测区域', [1, 2, 3, 4]],
      ['稳定时长', '300 ms'],
      ['超时设置', '-1 ms'],
      ['采样间隔', '0 ms'],
      ['相似度阈值', 0.95],
      ['匹配方法', 0],
      ['识别次数', 0],
    ])
  })

  it('keeps action coordinates and configured duration prominent while retaining input metadata', () => {
    const rows = buildActionDetailRows(
      { action: 'LongPress', detail: { point: [0, 0], duration: 500, contact: 0, pressure: 0 } },
      1,
    )
    expect(rows.filter((row) => !isSecondaryActionRow(row)).map((row) => row.label)).toEqual([
      '实际坐标',
      '配置时长',
    ])
    expect(rows.filter(isSecondaryActionRow).map((row) => row.value)).toEqual([0, 0])
  })

  it('formats nested values predictably for table cells', () => {
    expect(formatDetailValue([1, [2, 3], true])).toBe('[1, [2, 3], true]')
    expect(formatDetailValue({ a: 1 })).toBe('{"a":1}')
  })
})
