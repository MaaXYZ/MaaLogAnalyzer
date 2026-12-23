import type { TourStep } from './types'

export const TOUR_VERSION = 4
export const TOUR_STORAGE_KEY = 'maa-log-analyzer-tutorial-version'

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'review-task',
    sectionId: 'review',
    sectionTitle: '排障快速开始',
    title: '选定要排查的任务',
    content:
      '先按任务名、时间和状态找到目标任务，再查看它的执行过程。可以直接操作工作区，也可以随时跳过教程。',
    mobileContent:
      '点顶部任务名打开任务列表，按名称、时间和状态选择要排查的任务。可以直接操作工作区，也可以随时跳过教程。',
    target: '[data-tour="analysis-task-list"]',
    mobileTarget: '[data-tour="analysis-task-switch"]',
    sinceVersion: 4,
  },
  {
    id: 'review-timeline',
    sectionId: 'review',
    sectionTitle: '排障快速开始',
    title: '沿时间轴定位异常',
    content:
      '点击时间轴条目或拖动游标，按实际执行顺序前后检查。有失败节点时可点“定位异常”；没有异常也能逐项查看。没有截图的步骤不会被省略。',
    target: '[data-tour="execution-timeline"]',
    sinceVersion: 4,
  },
  {
    id: 'review-evidence',
    sectionId: 'review',
    sectionTitle: '排障快速开始',
    title: '核对识别、动作和截图',
    content:
      '在时间线或执行记录中展开识别或动作，查看结果、耗时和具体数据。有截图时结合画面核对；识别框不等于真实点击位置。无图只表示缺少图像证据，仍可查看记录。',
    mobileContent:
      '在“执行记录”中展开识别或动作，再切到“详情”核对结果、耗时和具体数据。有截图可结合上方画面；识别框不等于真实点击位置，无图仍可查看记录。',
    target: '[data-tour="execution-evidence"]',
    mobileTarget: '[data-tour="execution-evidence-tabs"]',
    sinceVersion: 4,
  },
  {
    id: 'review-search',
    sectionId: 'review',
    sectionTitle: '排障快速开始',
    title: '用搜索与筛选缩小范围',
    content:
      '输入节点或识别名称，或开启“仅看异常”。“识别”按命中识别查看，“Focus”只看日志记录的关注项；筛选后仍保留原执行序号。可从“关于”重新开始教程。',
    target: '[data-tour="execution-timeline"]',
    sinceVersion: 4,
  },
]
