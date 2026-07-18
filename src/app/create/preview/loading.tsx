import { AppChrome } from '@/components/layout/app-chrome'
import { PageLoadingState } from '@/components/layout/page-loading-state'

export default function PreviewLoading() {
  return (
    <AppChrome fillViewport showBrackets={false}>
      <PageLoadingState message="Loading preview…" />
    </AppChrome>
  )
}
