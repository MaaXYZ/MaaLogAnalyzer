/**
 * 格式化时长 - 根据时长自动选择合适的单位
 * @param durationMs 时长（毫秒）
 * @returns 格式化后的字符串
 */
export function formatDuration(durationMs: number | undefined): string {
  if (durationMs === undefined || durationMs === null) {
    return '-'
  }

  // 小于1秒：显示毫秒
  if (durationMs < 1000) {
    return `${durationMs.toFixed(0)}ms`
  }

  const seconds = durationMs / 1000

  // 小于60秒：显示秒
  if (seconds < 60) {
    return `${seconds.toFixed(2)}s`
  }

  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60

  // 小于60分钟：显示分钟和秒
  if (minutes < 60) {
    if (remainingSeconds < 1) {
      return `${minutes}m`
    }
    return `${minutes}m ${remainingSeconds.toFixed(0)}s`
  }

  // 大于等于60分钟：显示小时、分钟
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (remainingMinutes === 0) {
    return `${hours}h`
  }
  return `${hours}h ${remainingMinutes}m`
}

/**
 * 从时间戳中提取时分秒
 * @param timestamp 时间戳字符串
 * @returns HH:MM:SS 格式的时间字符串
 */
export function extractTime(timestamp: string): string {
  const match = timestamp.match(/(\d{2}:\d{2}:\d{2})/)
  return match ? match[1] : ''
}

// 时间戳来源不统一（`2026-02-08 22:59:06.123` / `22:59:06.123` / ISO），
// 先试 Date.parse，失败再退回到「时分秒.毫秒」自行折算；
// 跨天或解析失败一律当作「算不出时长」而不是给出负数。
export const parseTimestamp = (ts?: string): number | null => {
  if (!ts) return null
  const direct = Date.parse(ts.includes('T') ? ts : ts.replace(' ', 'T'))
  if (Number.isFinite(direct)) return direct
  const match = ts.match(/(\d{2}):(\d{2}):(\d{2})(?:[.,](\d{1,3}))?/)
  if (!match) return null
  const [, hh, mm, ss, ms] = match
  return (
    (Number(hh) * 3600 + Number(mm) * 60 + Number(ss)) * 1000 + (ms ? Number(ms.padEnd(3, '0')) : 0)
  )
}

export const nodeDuration = (node: { ts: string; end_ts?: string }): number | null => {
  const start = parseTimestamp(node.ts)
  const end = parseTimestamp(node.end_ts)
  if (start == null || end == null) return null
  const delta = end - start
  if (!Number.isFinite(delta) || delta < 0 || delta > 3_600_000) return null
  return delta
}
