import type { UnifiedFlowItem, WaitFreezesDetail } from '../../../types'
import { formatDuration, parseTimestamp } from '../../../utils/formatDuration'

export const formatExecutionDuration = (
  record: { ts?: string; end_ts?: string } | null | undefined,
  elapsed?: number,
): string => {
  if (typeof elapsed === 'number' && Number.isFinite(elapsed) && elapsed >= 0) {
    return formatDuration(elapsed)
  }
  const start = parseTimestamp(record?.ts)
  const end = parseTimestamp(record?.end_ts)
  if (start === null || end === null || end < start) return '未记录'
  return formatDuration(end - start)
}

export const getRecognitionState = (
  recognition: any,
  status?: UnifiedFlowItem['status'],
): string => {
  if (status === 'running') return '识别中'
  if (Array.isArray(recognition?.box)) return '命中'
  return recognition?.box === null ? '未命中' : '未记录'
}

export type DetailRow = {
  label: string
  value: unknown
  span?: number
}

export const isRecord = (value: unknown): value is Record<string, any> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export const hasDetailValue = (value: unknown) =>
  value !== null && value !== undefined && !(typeof value === 'string' && value.length === 0)

export const formatDetailValue = (value: unknown, maxLength = 300): string => {
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatDetailValue(item, maxLength)).join(', ')}]`
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (isRecord(value)) {
    const text = JSON.stringify(value)
    return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text
  }
  return String(value)
}

const pickFirst = (record: Record<string, any>, keys: string[]) => {
  for (const key of keys) {
    if (hasDetailValue(record[key])) return record[key]
  }
  return undefined
}

const pushValue = (rows: DetailRow[], label: string, value: unknown, span?: number) => {
  if (hasDetailValue(value)) rows.push({ label, value, span })
}

const formatCount = (value: unknown) => (Array.isArray(value) ? String(value.length) : '-')

const formatChildBestSummary = (value: unknown) => {
  if (!isRecord(value)) return '-'
  const parts: string[] = []
  if (hasDetailValue(value.text)) parts.push(`text=${value.text}`)
  if (hasDetailValue(value.score)) parts.push(`score=${value.score}`)
  if (hasDetailValue(value.count)) parts.push(`count=${value.count}`)
  if (hasDetailValue(value.label)) parts.push(`label=${value.label}`)
  if (hasDetailValue(value.cls_index)) parts.push(`cls_index=${value.cls_index}`)
  if (Array.isArray(value.box) && parts.length === 0) parts.push(`box=[${value.box.join(', ')}]`)
  return parts.length > 0 ? parts.join(', ') : formatDetailValue(value, 120)
}

const formatChildRecognitionSummary = (item: Record<string, any>) => {
  const parts = [
    `${getRecognitionState(item)} ${item.name ?? '未记录'} (${item.algorithm ?? '未记录'})`,
  ]

  if (Array.isArray(item.box)) {
    parts.push(`box=[${item.box.join(', ')}]`)
  }

  if (isRecord(item.detail)) {
    parts.push(`all ${formatCount(item.detail.all)}`)
    parts.push(`filtered ${formatCount(item.detail.filtered)}`)
    parts.push(`best ${formatChildBestSummary(item.detail.best)}`)
  }

  return parts.join('，')
}

export const buildRecognitionDetailRows = (
  recognition: any,
  descriptionColumns: number,
): DetailRow[] => {
  if (!recognition) return []

  const rows: DetailRow[] = []

  const detail = recognition.detail
  if (Array.isArray(detail)) {
    const childRecognitions = detail.filter(isRecord)
    const hitChildren = childRecognitions.filter((item) => item.box).length
    rows.push({
      label: '子识别汇总',
      value: `命中 ${hitChildren} / ${detail.length}`,
    })

    childRecognitions
      .sort((left, right) => Number(!!left.box) - Number(!!right.box))
      .slice(0, 8)
      .forEach((item, index) => {
        rows.push({
          label: `子识别 ${index + 1}`,
          value: formatChildRecognitionSummary(item),
          span: descriptionColumns,
        })
      })
    return rows
  }

  if (isRecord(detail)) {
    const counts: string[] = []
    if (Array.isArray(detail.all)) counts.push(`全部 ${detail.all.length}`)
    if (Array.isArray(detail.filtered)) counts.push(`通过筛选 ${detail.filtered.length}`)
    if (counts.length) rows.push({ label: '候选结果', value: counts.join(' / ') })
    if (isRecord(detail.best)) {
      pushValue(rows, '匹配分数', detail.best.score)
      pushValue(rows, '识别文本', detail.best.text)
      pushValue(rows, '匹配数量', detail.best.count)
      pushValue(rows, '分类标签', detail.best.label)
      pushValue(rows, '分类索引', detail.best.cls_index)
      if (
        Array.isArray(detail.best.box) &&
        formatDetailValue(detail.best.box) !== formatDetailValue(recognition.box)
      ) {
        pushValue(rows, '候选位置', detail.best.box)
      }
      pushValue(rows, '结果详情', detail.best.detail, descriptionColumns)
    } else if (
      Array.isArray(detail.all) &&
      detail.all.length === 1 &&
      Number.isFinite(detail.all[0]?.score)
    ) {
      rows.push({ label: '候选分数', value: detail.all[0].score })
    }
  }

  return rows
}

export const buildWaitFreezesDetailRows = (detail?: WaitFreezesDetail): DetailRow[] => {
  if (!detail) return []
  const rows: DetailRow[] = []
  pushValue(rows, '等待阶段', detail.phase)
  pushValue(rows, '检测区域', detail.roi)
  const param = detail.param
  if (param) {
    if (hasDetailValue(param.time)) pushValue(rows, '稳定时长', `${param.time} ms`)
    if (hasDetailValue(param.timeout)) pushValue(rows, '超时设置', `${param.timeout} ms`)
    if (hasDetailValue(param.rate_limit)) pushValue(rows, '采样间隔', `${param.rate_limit} ms`)
    pushValue(rows, '相似度阈值', param.threshold)
    pushValue(rows, '匹配方法', param.method)
  }
  if (detail.reco_ids) pushValue(rows, '识别次数', detail.reco_ids.length)
  return rows
}

export const isSecondaryActionRow = (row: DetailRow) =>
  ['触点', '压力', '终点停留', '开始延迟', '仅悬停', '截图格式', '截图质量'].includes(row.label)

const pushPointerRows = (rows: DetailRow[], detail: Record<string, any>) => {
  pushValue(rows, '实际坐标', pickFirst(detail, ['point']))
  pushValue(rows, '触点', pickFirst(detail, ['contact']))
  pushValue(rows, '压力', pickFirst(detail, ['pressure']))
}

const pushSwipeRows = (
  rows: DetailRow[],
  detail: Record<string, any>,
  descriptionColumns: number,
) => {
  pushValue(rows, '起点', pickFirst(detail, ['begin']))
  pushValue(rows, '终点', pickFirst(detail, ['end']), descriptionColumns)
  pushValue(rows, '配置时长', pickFirst(detail, ['duration']))
  pushValue(rows, '终点停留', pickFirst(detail, ['end_hold']))
  pushValue(rows, '开始延迟', pickFirst(detail, ['starting']))
  pushValue(rows, '仅悬停', pickFirst(detail, ['only_hover']))
  pushValue(rows, '触点', pickFirst(detail, ['contact']))
  pushValue(rows, '压力', pickFirst(detail, ['pressure']))
}

export const buildActionDetailRows = (
  actionDetails: any,
  descriptionColumns: number,
): DetailRow[] => {
  const detail = actionDetails?.detail
  if (!isRecord(detail)) return []

  const rows: DetailRow[] = []
  const action = actionDetails?.action

  switch (action) {
    case 'Click':
    case 'LongPress':
    case 'TouchDown':
    case 'TouchMove':
      pushPointerRows(rows, detail)
      pushValue(rows, '配置时长', pickFirst(detail, ['duration']))
      break
    case 'Swipe':
      pushSwipeRows(rows, detail, descriptionColumns)
      break
    case 'MultiSwipe':
      pushValue(rows, '滑动数量', Array.isArray(detail.swipes) ? detail.swipes.length : undefined)
      pushValue(rows, '多指滑动', detail.swipes, descriptionColumns)
      break
    case 'ClickKey':
    case 'LongPressKey':
    case 'KeyDown':
    case 'KeyUp':
      pushValue(rows, '按键', pickFirst(detail, ['keycode', 'key']))
      pushValue(rows, '配置时长', pickFirst(detail, ['duration']))
      break
    case 'InputText':
      pushValue(rows, '输入文本', pickFirst(detail, ['text', 'input_text']), descriptionColumns)
      break
    case 'StartApp':
    case 'StopApp':
      pushValue(rows, '包名', pickFirst(detail, ['package']))
      break
    case 'Scroll':
      pushValue(rows, '实际坐标', pickFirst(detail, ['point']))
      pushValue(rows, '水平滚动', pickFirst(detail, ['dx']))
      pushValue(rows, '垂直滚动', pickFirst(detail, ['dy']))
      break
    case 'Shell':
      pushValue(rows, '命令', pickFirst(detail, ['cmd']), descriptionColumns)
      pushValue(rows, 'Shell 超时', pickFirst(detail, ['shell_timeout']))
      pushValue(rows, '详情结果', pickFirst(detail, ['success']))
      pushValue(rows, 'Shell 输出', pickFirst(detail, ['output']), descriptionColumns)
      break
    case 'Command':
      pushValue(rows, '命令', pickFirst(detail, ['exec']), descriptionColumns)
      pushValue(rows, '命令参数', pickFirst(detail, ['args']), descriptionColumns)
      break
    case 'Screencap':
      pushValue(rows, '截图路径', pickFirst(detail, ['filepath']), descriptionColumns)
      pushValue(rows, '截图格式', pickFirst(detail, ['format']))
      pushValue(rows, '截图质量', pickFirst(detail, ['quality']))
      pushValue(rows, '详情结果', pickFirst(detail, ['success']))
      break
    case 'TouchUp':
      // TouchUp 的 point 是框架固定写入的 [0,0] 占位值，真正只用 contact，不展示坐标
      pushValue(rows, '触点', pickFirst(detail, ['contact']))
      break
    default:
      pushValue(rows, '实际坐标', pickFirst(detail, ['point']))
      pushValue(rows, '起点', pickFirst(detail, ['begin']))
      pushValue(rows, '终点', pickFirst(detail, ['end']), descriptionColumns)
      pushValue(rows, '滑动数量', Array.isArray(detail.swipes) ? detail.swipes.length : undefined)
      pushValue(rows, '按键', pickFirst(detail, ['keycode', 'key']))
      pushValue(rows, '配置时长', pickFirst(detail, ['duration']))
      pushValue(rows, '触点', pickFirst(detail, ['contact']))
      pushValue(rows, '压力', pickFirst(detail, ['pressure']))
      pushValue(rows, '命令', pickFirst(detail, ['cmd', 'exec']), descriptionColumns)
      pushValue(rows, 'Shell 输出', pickFirst(detail, ['output']), descriptionColumns)
      pushValue(rows, '截图路径', pickFirst(detail, ['filepath']), descriptionColumns)
      pushValue(rows, '详情结果', pickFirst(detail, ['success']))
      break
  }

  return rows
}
