import { ref, shallowRef } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useHotkeys } from '../../../../composables/useHotkeys'
import { useNodeNavigationHotkeys } from '../useNodeNavigationHotkeys'

vi.mock('../../../../composables/useHotkeys', () => ({ useHotkeys: vi.fn() }))

afterEach(() => vi.clearAllMocks())

const setup = () => {
  const items = shallowRef([
    { key: 'first', originalIndex: 8, nodeId: 11, flowId: 'recognition:1' },
    { key: 'second', originalIndex: 8, nodeId: 11, flowId: 'action:1' },
    { key: 'last', originalIndex: 20, nodeId: 22, flowId: 'recognition:2' },
  ])
  const currentKey = ref<string | null>('first')
  const onSelect = vi.fn((item: (typeof items.value)[number]) => {
    currentKey.value = item.key
  })
  const navigation = useNodeNavigationHotkeys({
    items,
    isCurrent: (item) => item.key === currentKey.value,
    enabled: () => items.value.length > 0,
    onSelect,
  })
  const options = vi.mocked(useHotkeys).mock.calls[0]![0]
  const press = (key: string) =>
    options
      .bindings()
      .find((binding) => binding.key === key)!
      .run()
  return { items, currentKey, onSelect, press, options, ...navigation }
}

describe('useNodeNavigationHotkeys', () => {
  it.each(['ArrowRight', 'j', 'ArrowDown'])('uses %s to select the next displayed item', (key) => {
    const nav = setup()
    nav.press(key)
    expect(nav.onSelect).toHaveBeenLastCalledWith(nav.items.value[1], 1, 1)
    expect(nav.currentKey.value).toBe('second')
    nav.press(key)
    expect(nav.onSelect).toHaveBeenLastCalledWith(nav.items.value[2], 2, 1)
  })

  it.each(['ArrowLeft', 'k', 'ArrowUp'])('uses %s to select the previous displayed item', (key) => {
    const nav = setup()
    nav.currentKey.value = 'last'
    nav.press(key)
    expect(nav.onSelect).toHaveBeenLastCalledWith(nav.items.value[1], 1, -1)
    nav.press(key)
    expect(nav.onSelect).toHaveBeenLastCalledWith(nav.items.value[0], 0, -1)
  })

  it('selects the first and last current results without changing original indices', () => {
    const nav = setup()
    nav.press('End')
    expect(nav.onSelect).toHaveBeenLastCalledWith(nav.items.value[2], 2, 1)
    nav.press('Home')
    expect(nav.onSelect).toHaveBeenLastCalledWith(nav.items.value[0], 0, -1)

    nav.items.value = [nav.items.value[1], nav.items.value[2]]
    nav.press('Home')
    expect(nav.onSelect).toHaveBeenLastCalledWith(nav.items.value[0], 0, -1)
    expect(nav.currentKey.value).toBe('second')
    expect(nav.items.value[0].originalIndex).toBe(8)
  })

  it('does not wrap at either end', () => {
    const nav = setup()
    nav.press('ArrowLeft')
    expect(nav.onSelect).not.toHaveBeenCalled()
    nav.press('End')
    nav.onSelect.mockClear()
    nav.press('ArrowRight')
    expect(nav.onSelect).not.toHaveBeenCalled()
  })

  it('starts at the first result when the selected item is excluded', () => {
    const nav = setup()
    nav.currentKey.value = 'excluded'
    nav.press('ArrowRight')
    expect(nav.currentKey.value).toBe('first')
  })

  it('does not select anything in an empty result set', () => {
    const nav = setup()
    nav.items.value = []
    expect(nav.options.enabled?.()).toBe(false)
    nav.press('Home')
    nav.press('End')
    nav.step(1)
    expect(nav.onSelect).not.toHaveBeenCalled()
  })
})
