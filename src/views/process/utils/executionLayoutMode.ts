export const EXECUTION_VISUAL_MIN_COMPLETED_NODES = 8
export const EXECUTION_VISUAL_MIN_IMAGES = 2
export const EXECUTION_VISUAL_COVERAGE_DENOMINATOR = 2

export interface ExecutionLayoutNodeSample {
  completed: boolean
  hasStableFrame: boolean
}

export const decideExecutionVisualMode = (
  samples: readonly ExecutionLayoutNodeSample[],
): boolean | null => {
  const completed = samples.filter((sample) => sample.completed)
  if (completed.length < EXECUTION_VISUAL_MIN_COMPLETED_NODES) return null

  const window = completed.slice(0, EXECUTION_VISUAL_MIN_COMPLETED_NODES)
  const imageCount = window.filter((sample) => sample.hasStableFrame).length
  return (
    imageCount >= EXECUTION_VISUAL_MIN_IMAGES &&
    imageCount * EXECUTION_VISUAL_COVERAGE_DENOMINATOR >= window.length
  )
}
