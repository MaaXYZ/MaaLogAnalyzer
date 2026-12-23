import { computed, h, type Ref } from 'vue'
import { BulbOutlined, BulbFilled, InfoCircleOutlined, SettingOutlined } from '@vicons/antd'
import type { DropdownMixedOption } from 'naive-ui/es/dropdown/src/interface'
import { useHeaderBarBindings } from '../useHeaderBarBindings'
import { isVSCode } from '../../../../utils/platform'
import type { UseAppPresentationBindingsOptions } from './types'

interface UsePresentationHeaderBindingsOptions {
  propsIsDark: Ref<boolean>
  onToggleTheme: () => void
  isMobile: UseAppPresentationBindingsOptions['isMobile']
  isVscodeLaunchEmbed: boolean
  showTaskDrawer: UseAppPresentationBindingsOptions['showTaskDrawer']
  showSettingsModal: UseAppPresentationBindingsOptions['showSettingsModal']
  showAboutModal: UseAppPresentationBindingsOptions['showAboutModal']
}

export const usePresentationHeaderBindings = (options: UsePresentationHeaderBindingsOptions) => {
  const isDark = computed(() => options.propsIsDark.value)
  const isNativeVSCodeHost = isVSCode()
  const allowThemeToggle = computed(() => !options.isVscodeLaunchEmbed && !isNativeVSCodeHost)

  const mobileMenuOptions = computed<DropdownMixedOption[]>(() => [
    { type: 'option' as const, label: '设置', key: 'settings', icon: () => h(SettingOutlined) },
    { type: 'option' as const, label: '关于', key: 'about', icon: () => h(InfoCircleOutlined) },
    ...(allowThemeToggle.value
      ? [
          {
            type: 'option' as const,
            label: isDark.value ? '浅色模式' : '深色模式',
            key: 'theme',
            icon: () => h(isDark.value ? BulbOutlined : BulbFilled),
          },
        ]
      : []),
  ])

  const handleMobileMenuSelect = (key: string) => {
    if (key === 'settings') {
      options.showSettingsModal.value = true
    } else if (key === 'about') {
      options.showAboutModal.value = true
    } else if (key === 'theme' && allowThemeToggle.value) {
      options.onToggleTheme()
    }
  }

  const { headerBarProps, headerBarEventHandlers } = useHeaderBarBindings({
    isMobile: options.isMobile,
    mobileMenuOptions,
    isVscodeLaunchEmbed: options.isVscodeLaunchEmbed,
    isDark,
    showTaskDrawer: options.showTaskDrawer,
    showSettingsModal: options.showSettingsModal,
    showAboutModal: options.showAboutModal,
    handleMobileMenuSelect,
    toggleTheme: options.onToggleTheme,
  })

  return {
    headerBarProps,
    headerBarEventHandlers,
  }
}
