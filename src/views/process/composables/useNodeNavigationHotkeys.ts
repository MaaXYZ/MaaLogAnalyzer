import type { Ref } from 'vue'
import { useHotkeys } from '../../../composables/useHotkeys'
import { resolveNodeNavStepIndex } from '../utils/nodeNavStep'

interface UseNodeNavigationHotkeysOptions<T> {
  items: Ref<ReadonlyArray<T>>
  /** 判定哪一项是当前项。不能用 node_id 单值：Focus/识别模式下同一节点有多行 */
  isCurrent: (item: T) => boolean
  enabled: () => boolean
  onSelect: (item: T, index: number, delta: number) => void
}

export const useNodeNavigationHotkeys = <T>(options: UseNodeNavigationHotkeysOptions<T>) => {
  const selectAt = (index: number, delta: number) => {
    const item = options.items.value[index]
    if (item !== undefined) options.onSelect(item, index, delta)
  }
  const step = (delta: number) => {
    const index = resolveNodeNavStepIndex(options.items.value, options.isCurrent, delta)
    if (index != null) selectAt(index, delta)
  }

  useHotkeys({
    enabled: options.enabled,
    bindings: () => [
      { key: 'ArrowRight', run: () => step(1) },
      { key: 'j', run: () => step(1) },
      { key: 'ArrowDown', run: () => step(1) },
      { key: 'ArrowLeft', run: () => step(-1) },
      { key: 'k', run: () => step(-1) },
      { key: 'ArrowUp', run: () => step(-1) },
      { key: 'Home', run: () => selectAt(0, -1) },
      { key: 'End', run: () => selectAt(options.items.value.length - 1, 1) },
    ],
  })

  return { step }
}
