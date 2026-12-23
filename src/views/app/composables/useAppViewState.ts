import { ref, watch } from 'vue'
import { resolveEmbedProfile } from '../../../embed/profiles'
import { EMBED_MODE_VSCODE_LAUNCH, parseEmbedMode } from '../../../utils/embedMode'
import { APP_LAYOUT_STORAGE_KEY, layoutResetGeneration } from '../../../utils/layoutPersistence'
import { useIsCompactDesktop } from '../../../composables/useIsCompactDesktop'

const DEFAULT_ANALYSIS_SPLIT = 0.72

interface AppLayoutState {
  analysisSplitSize?: number
}

const clampLayoutValue = (value: unknown, min: number, max: number, fallback: number) => {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

const readAppLayoutState = (): AppLayoutState => {
  try {
    const raw = localStorage.getItem(APP_LAYOUT_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as AppLayoutState
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const saveAppLayoutState = (state: AppLayoutState) => {
  try {
    localStorage.setItem(APP_LAYOUT_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore write errors
  }
}

export const useAppViewState = () => {
  const embedMode = typeof window !== 'undefined' ? parseEmbedMode(window.location.search) : null
  const embedProfile = resolveEmbedProfile(embedMode)
  const isEmbeddedContext = typeof window !== 'undefined' && window.parent !== window
  const hasEmbedQueryFlag =
    typeof window !== 'undefined' && /(?:[?#&])embed=/.test(window.location.href)

  const isVscodeLaunchEmbed = embedProfile.mode === EMBED_MODE_VSCODE_LAUNCH
  const bridgeEnabled = embedProfile.bridgeEnabled
  const tutorialAutoStartEnabled =
    embedProfile.ui.autoStartTutorial && !isEmbeddedContext && !hasEmbedQueryFlag
  const showRealtimeStatus = embedProfile.ui.showRealtimeStatus
  const showReloadControls = embedProfile.ui.showReloadControls
  const appEmbedMode = embedProfile.mode

  const appLayoutState = readAppLayoutState()
  // 紧凑桌面（<=1100px）下四列装不下：首次进入就把详情面板收起，宽度还给节点卡片区。
  // 只看初始值——用户手动展开后不再自动收起，避免读东西时窗口一变就被抢走。
  const { isCompactDesktop } = useIsCompactDesktop()
  const compactDesktopOnEntry = isCompactDesktop.value
  const splitSize = ref(
    compactDesktopOnEntry
      ? 1
      : clampLayoutValue(appLayoutState.analysisSplitSize, 0.4, 1, DEFAULT_ANALYSIS_SPLIT),
  )
  const detailViewCollapsed = ref(compactDesktopOnEntry)
  const detailViewSavedSize = ref(compactDesktopOnEntry ? 0.66 : DEFAULT_ANALYSIS_SPLIT)

  const toggleDetailView = () => {
    if (detailViewCollapsed.value) {
      splitSize.value = detailViewSavedSize.value
      detailViewCollapsed.value = false
    } else {
      detailViewSavedSize.value = splitSize.value
      splitSize.value = 1
      detailViewCollapsed.value = true
    }
  }

  const ensureDetailViewExpanded = () => {
    if (detailViewCollapsed.value) {
      splitSize.value = detailViewSavedSize.value
      detailViewCollapsed.value = false
    }
  }

  watch([splitSize, detailViewCollapsed], ([currentSplitSize, collapsed]) => {
    if (collapsed) return
    saveAppLayoutState({
      analysisSplitSize: clampLayoutValue(currentSplitSize, 0.4, 1, DEFAULT_ANALYSIS_SPLIT),
    })
  })

  watch(layoutResetGeneration, () => {
    splitSize.value = DEFAULT_ANALYSIS_SPLIT
    detailViewCollapsed.value = false
    detailViewSavedSize.value = DEFAULT_ANALYSIS_SPLIT
  })

  return {
    isVscodeLaunchEmbed,
    bridgeEnabled,
    tutorialAutoStartEnabled,
    showRealtimeStatus,
    showReloadControls,
    appEmbedMode,
    splitSize,
    detailViewCollapsed,
    toggleDetailView,
    ensureDetailViewExpanded,
  }
}
