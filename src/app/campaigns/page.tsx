import { Suspense } from 'react'
import { PageLoadingState } from '@/components/layout/page-loading-state'
import CampaignsPageContent from './campaigns-page-content'

export default function CampaignsPage() {
  return (
    <Suspense fallback={<PageLoadingState fill="viewport" message="Loading…" />}>
      <CampaignsPageContent />
    </Suspense>
  )
}
