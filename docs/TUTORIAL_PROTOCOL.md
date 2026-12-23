# 新手教程协议（Spotlight Tour Protocol）

本文档用于说明如何在 `MaaLogAnalyzer` 中配置“聚焦高亮”新手教程。你只需要改步骤配置，不需要改引擎代码。

## 1. 配置文件位置

- 步骤配置：`src/tutorial/steps.ts`
- 步骤类型：`src/tutorial/types.ts`
- 渲染引擎：`src/components/TourOverlay.vue`
- 接入逻辑：`src/App.vue`（挂载）、`src/views/app/composables/useTutorialRunner.ts`（启动/版本）、`src/views/app/composables/useTutorialTour.ts`（步骤定位与切换）

## 2. 版本控制

- 当前版本常量：`TOUR_VERSION`（在 `src/tutorial/steps.ts`）
- 本地存储键：`TOUR_STORAGE_KEY`（默认 `maa-log-analyzer-tutorial-version`）
- 自动触发规则：
  - 当本地已完成版本 `< TOUR_VERSION` 时，应用启动后会自动用内置样例拉起教程。

更新教程内容后，如果希望老用户重新看到新步骤：

1. 修改 `TOUR_STEPS`
2. 同时递增 `TOUR_VERSION`

## 3. 步骤结构

`TourStep` 定义：

```ts
export interface TourStep {
  id: string
  sectionId: string
  sectionTitle: string
  title: string
  content: string
  mobileContent?: string
  target: string
  mobileTarget?: string
  placement?: 'auto' | 'top' | 'right' | 'bottom' | 'left'
  padding?: number
  action?: 'none' | 'selectFirstTask' | 'selectFirstNode'
  optional?: boolean
  sinceVersion?: number
  nextLabel?: string
  prevLabel?: string
}
```

字段说明：

- `id`: 步骤唯一标识，建议短且稳定。
- `sectionId` / `sectionTitle`: 步骤所属章节的标识和标题。
- `title`: 步骤标题。
- `content`: 说明文案。
- `mobileContent`: 移动端说明文案；未设置时沿用 `content`。
- `target`: 目标元素选择器（建议使用 `data-tour="..."`）。
- `mobileTarget`: 移动端的替代选择器，未设置时沿用 `target`。
- `sinceVersion`: 首次引入该步骤的教程版本。
- `placement`: 提示卡优先位置（当前引擎按目标矩形自动定位，字段预留）。
- `padding`: 高亮框外扩像素（默认 `8`）。
- `action`: 预留字段（当前步骤准备由 `useAppRootViewModel` 的 `prepareStep` 按 `step.id` 处理，例如 `review-evidence` 会选中失败或首个节点）。
  - `none`: 不做动作
  - `selectFirstTask`: 选中首个任务
  - `selectFirstNode`: 选中首个节点
- `optional`: 是否可选步骤。可选步骤目标查找超时较短。
- `nextLabel` / `prevLabel`: 预留字段（当前提示卡按钮文案固定）。

## 4. 目标锚点规范

推荐写法：

```html
<div data-tour="analysis-main">...</div>
```

约束建议：

1. 使用稳定的 `data-tour`，不要依赖容易变化的 class。
2. 一个步骤只指向一个目标（保证讲解聚焦）。

## 5. 已预置锚点（可直接用）

- `header-settings-button`
- `header-theme-button`
- `header-mobile-menu`
- `analysis-main`
- `analysis-process-root`
- `analysis-upload-zone`
- `analysis-task-list`
- `analysis-task-switch`
- `analysis-node-timeline`
- `execution-timeline`
- `execution-evidence`
- `execution-evidence-tabs`
- `about-start-tutorial`

## 6. 最小可用示例

```ts
import type { TourStep } from './types'

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'step-analysis',
    sectionId: 'analysis',
    sectionTitle: '日志分析',
    title: '日志分析主区域',
    content: '这里是你最常用的分析工作区。',
    target: '[data-tour="analysis-main"]',
  },
]
```

## 7. 调整步骤的推荐流程

1. 先加/确认目标区域的 `data-tour`。
2. 在 `TOUR_STEPS` 增加步骤并本地运行验证。
3. 如果是对老用户也要生效，递增 `TOUR_VERSION`。

## 8. 排障

- 现象：步骤提示“目标未出现”
  - 检查 `target` 选择器是否匹配。
  - 目标是否在异步数据加载后才渲染。

- 现象：高亮框位置偏移
  - 检查目标是否有动画/过渡导致布局抖动。
  - 定位等待、滚动后停稳延时在 `src/views/app/composables/useTutorialTour.ts`（`resolveCurrentTourTarget` / `waitForElement`）调整；步骤前置准备在 `src/views/app/composables/useAppRootViewModel.ts` 的 `prepareStep` 调整。

- 现象：某些步骤不需要强制成功
  - 设置 `optional: true`，允许用户继续下一步。
