import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import {
  APP_LAYOUT_STORAGE_KEY,
  PROCESS_LAYOUT_STORAGE_KEY,
  resetPersistedLayouts,
} from '../layoutPersistence'
import { useAppViewState } from '../../views/app/composables/useAppViewState'
import { useProcessLayout } from '../../views/process/composables/useProcessLayout'

describe('persisted layout reset', () => {
  let values: Map<string, string>

  beforeEach(() => {
    values = new Map([
      [APP_LAYOUT_STORAGE_KEY, JSON.stringify({ analysisSplitSize: 0.8 })],
      [
        PROCESS_LAYOUT_STORAGE_KEY,
        JSON.stringify({ taskListCollapsed: true, nodeNavCollapsed: true }),
      ],
    ])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    })
  })

  it('clears every layout key and resets active layout refs', async () => {
    const app = useAppViewState()
    const process = useProcessLayout({
      detailViewCollapsed: app.detailViewCollapsed,
    })

    expect(app.splitSize.value).toBe(0.8)
    expect(process.taskListCollapsed.value).toBe(true)

    resetPersistedLayouts()
    await nextTick()

    expect(app.splitSize.value).toBe(0.72)
    expect(process.taskListCollapsed.value).toBe(false)
    expect(process.taskListSize.value).toBe(0.25)
    expect(values.get(PROCESS_LAYOUT_STORAGE_KEY)).not.toContain('nodeNav')
    expect(values.get(APP_LAYOUT_STORAGE_KEY)).toContain('"analysisSplitSize":0.72')
    expect(values.get(PROCESS_LAYOUT_STORAGE_KEY)).toContain('"taskListCollapsed":false')
  })
})
