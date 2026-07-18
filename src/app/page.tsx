import CampaignInterface from '@/components/campaign-interface'
import { AppChrome } from '@/components/layout/app-chrome'
import { PageLoadingState } from '@/components/layout/page-loading-state'
import { Suspense } from 'react'

export default function Home() {
  return (
    <AppChrome fillViewport showFooter showBrackets={false}>
      <Suspense fallback={<PageLoadingState message="Loading…" />}>
        <CampaignInterface />
      </Suspense>
    </AppChrome>
  )
}
