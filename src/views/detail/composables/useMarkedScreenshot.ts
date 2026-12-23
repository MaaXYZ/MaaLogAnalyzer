import { computed, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { ActionDetail } from '../../../types'

export const useMarkedScreenshot = (
  details: Ref<ActionDetail | undefined>,
  resolvedScreenshot: Ref<string | null>,
) => {
  const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

  // 识别命中框：MaaFW 的 ActionDetail.box 记录的是“前序识别框”(reco_hit)，不是动作 target。
  // 真正落点看 detail.point（下方十字），虚线框只代表识别到了哪里。
  const actionBox = computed<[number, number, number, number] | null>(() => {
    const box = details.value?.box
    if (!Array.isArray(box) || box.length !== 4) return null
    if (!box.every(isNum)) return null
    // DoNothing / 按键类等动作的 ActionDetail.box 是空矩形 [0,0,0,0]，
    // 此时识别框无意义（实际识别框在 reco_details 里），不画也不显示。
    if (box[2] <= 0 || box[3] <= 0) return null
    return box as [number, number, number, number]
  })

  // 实际落点只认 detail.point（controller 真正点击的坐标）。
  // 不要用识别框中心兜底：Swipe 的落点看 begin/end、DoNothing 是空框，
  // 兜底出的“中心点”会画到完全无关的位置。
  const actionPoint = computed<[number, number] | null>(() => {
    // TouchUp 的 detail.point 是框架固定写入的 [0,0] 占位值（实际只用 contact），
    // 直接忽略，否则会在截图左上角画一个错误十字。
    if (details.value?.action === 'TouchUp') return null
    const point = details.value?.detail?.point
    if (Array.isArray(point) && point.length === 2 && point.every(isNum)) {
      return point as [number, number]
    }
    return null
  })

  // 截图下的说明只描述真实画出来的标记，避免“没有也照写”的误导
  const actionMarkerHint = computed(() => {
    const hasBox = !!actionBox.value
    const hasPoint = !!actionPoint.value
    if (hasBox && hasPoint) return '动作位置（识别帧，虚线=识别框，十字=实际落点）'
    if (hasBox) return '动作位置（识别帧，虚线=识别框）'
    if (hasPoint) return '动作位置（识别帧，十字=实际落点）'
    return '动作位置（识别帧）'
  })

  // 合成后放大查看仍保留标记，切换步骤时丢弃未完成的旧帧。
  const markedScreenshot = ref<string | null>(null)
  watch(
    [resolvedScreenshot, actionPoint, actionBox],
    async ([src, point, box], _, onCleanup) => {
      markedScreenshot.value = null
      if (!src || (!point && !box)) return
      const img = new Image()
      let stale = false
      onCleanup(() => {
        stale = true
        if (markedScreenshot.value) URL.revokeObjectURL(markedScreenshot.value)
      })
      img.crossOrigin = 'anonymous'
      img.src = src
      try {
        await img.decode()
      } catch {
        return
      }
      if (stale) return
      const w = img.naturalWidth
      const h = img.naturalHeight
      if (!w || !h) return
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)

      // 识别框（虚线红框）：取自 ActionDetail.box（MaaFW 记录的是识别命中框，不是 target）
      if (box) {
        ctx.save()
        ctx.strokeStyle = '#f03e3e'
        ctx.lineWidth = 2
        ctx.setLineDash([6, 4])
        ctx.strokeRect(box[0], box[1], box[2], box[3])
        ctx.restore()
      }
      // 实际落点：白边红十字 + 圆点
      if (point) {
        const [px, py] = point
        const arm = 14
        ctx.save()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(px - arm, py)
        ctx.lineTo(px + arm, py)
        ctx.moveTo(px, py - arm)
        ctx.lineTo(px, py + arm)
        ctx.stroke()
        ctx.strokeStyle = '#f03e3e'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(px - arm, py)
        ctx.lineTo(px + arm, py)
        ctx.moveTo(px, py - arm)
        ctx.lineTo(px, py + arm)
        ctx.stroke()
        ctx.fillStyle = '#f03e3e'
        ctx.beginPath()
        ctx.arc(px, py, 4, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.restore()
      }
      canvas.toBlob((blob) => {
        if (!stale && blob) markedScreenshot.value = URL.createObjectURL(blob)
      })
    },
    { immediate: true },
  )
  return { actionBox, actionPoint, actionMarkerHint, markedScreenshot }
}
