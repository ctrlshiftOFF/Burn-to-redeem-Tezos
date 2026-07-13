import { Suspense } from 'react'
import CampaignsPageContent from './campaigns-page-content'

export default function CampaignsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#03622c] font-mono text-[#65ff63]">
          Loading…
        </div>
      }
    >
      <CampaignsPageContent />
    </Suspense>
  )
}
