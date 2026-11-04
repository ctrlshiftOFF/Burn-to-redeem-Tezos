import { AppChrome } from '@/components/layout/app-chrome'
import { PageLoadingState } from '@/components/layout/page-loading-state'

export default function WizardLoading() {
  return (
    <AppChrome fillViewport chromeTitle="Deploy" chromeTitleAlign="brackets">
      <PageLoadingState message="Loading wizard…" />
    </AppChrome>
  )
}
