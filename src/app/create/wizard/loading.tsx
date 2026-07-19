import { AppChrome } from '@/components/layout/app-chrome'
import { PageLoadingState } from '@/components/layout/page-loading-state'

export default function WizardLoading() {
  return (
    <AppChrome fillViewport>
      <PageLoadingState message="Loading wizard…" />
    </AppChrome>
  )
}
