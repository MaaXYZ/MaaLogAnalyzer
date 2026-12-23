import { createProcessLogContent } from './logLoading/contentProcessor'
import { createLogLoadingUploadHandlers } from './logLoading/uploadHandlers'
import type { LogLoadingPipelineOptions } from './logLoading/types'

export const useLogLoadingPipeline = (options: LogLoadingPipelineOptions) => {
  const processLogContentCore = createProcessLogContent(options)
  const processLogContent = (content: string) => processLogContentCore({ content })
  const { handleFileUpload, handleContentUpload } = createLogLoadingUploadHandlers({
    pipeline: options,
    processLogContent: processLogContentCore,
  })

  return {
    processLogContent,
    handleFileUpload,
    handleContentUpload,
  }
}
