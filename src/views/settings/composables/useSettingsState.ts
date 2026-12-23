import { reactive, watch, type Ref } from 'vue'
import { useMessage } from 'naive-ui'
import { getSettings, saveSettings, getDefaultSettings } from '../../../utils/settings'
import { resetPersistedLayouts } from '../../../utils/layoutPersistence'

export const useSettingsState = (show?: Ref<boolean>) => {
  const message = useMessage()
  const persistedSettings = getSettings()
  const settings = reactive({ ...persistedSettings })

  const reloadDraft = () => {
    Object.assign(settings, persistedSettings)
  }

  if (show) {
    watch(
      show,
      (visible) => {
        if (visible) reloadDraft()
      },
      { flush: 'sync' },
    )
  }

  const handleSave = () => {
    saveSettings(settings)
    reloadDraft()
    message.success('设置已保存')
  }

  const handleReset = () => {
    Object.assign(settings, getDefaultSettings())
    saveSettings(settings)
    resetPersistedLayouts()
    message.success('已恢复默认设置')
  }

  return {
    settings,
    handleSave,
    handleReset,
  }
}
