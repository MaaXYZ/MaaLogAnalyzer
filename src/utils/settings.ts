/**
 * 应用设置管理
 */

import { reactive } from 'vue'

export type DisplayMode = 'detailed' | 'compact' | 'tree'

export interface AppSettings {
  // 是否显示未识别节点（next_list 中未命中的占位项）
  showNotRecognizedNodes: boolean
  // 默认折叠根部识别列表
  defaultCollapseRecognition: boolean
  // 默认折叠根部动作列表
  defaultCollapseRootActionList: boolean
  // 默认折叠识别中嵌套的识别节点
  defaultCollapseNestedRecognition: boolean
  // 默认折叠动作列表中嵌套的动作节点（详细/树形）
  defaultCollapseNestedActionNodes: boolean
  // 默认展开原始 JSON 数据
  defaultExpandRawJson: boolean
  // 节点显示模式
  displayMode: DisplayMode
}

const SETTINGS_KEY = 'maa-log-analyzer-settings'

const defaultSettings: AppSettings = {
  showNotRecognizedNodes: true,
  defaultCollapseRecognition: false,
  defaultCollapseRootActionList: false,
  defaultCollapseNestedRecognition: true,
  defaultCollapseNestedActionNodes: true,
  defaultExpandRawJson: false,
  displayMode: 'tree',
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'

const normalizeSettings = (value: unknown): AppSettings => {
  const normalized = { ...defaultSettings }
  if (!isRecord(value)) return normalized

  const booleanKeys = [
    'showNotRecognizedNodes',
    'defaultCollapseRecognition',
    'defaultCollapseRootActionList',
    'defaultCollapseNestedRecognition',
    'defaultCollapseNestedActionNodes',
    'defaultExpandRawJson',
  ] as const
  for (const key of booleanKeys) {
    if (isBoolean(value[key])) normalized[key] = value[key]
  }

  if (
    value.displayMode === 'detailed' ||
    value.displayMode === 'compact' ||
    value.displayMode === 'tree'
  ) {
    normalized.displayMode = value.displayMode
  }

  return normalized
}

export function getDefaultSettings(): AppSettings {
  return { ...defaultSettings }
}

let settingsInstance: AppSettings | null = null

/**
 * 获取设置（reactive 单例）
 */
export function getSettings(): AppSettings {
  if (settingsInstance) return settingsInstance

  let stored: unknown = null
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) stored = JSON.parse(raw)
  } catch (error) {
    console.error('读取设置失败:', error)
  }

  settingsInstance = reactive<AppSettings>(normalizeSettings(stored))
  return settingsInstance
}

/**
 * 保存设置
 */
export function saveSettings(settings: AppSettings): void {
  const normalized = normalizeSettings(settings)
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalized))
  } catch (error) {
    console.error('保存设置失败:', error)
  }
  Object.assign(settings, normalized)
  // 同步更新 reactive 单例
  if (settingsInstance && settingsInstance !== settings) {
    Object.assign(settingsInstance, normalized)
  }
}
