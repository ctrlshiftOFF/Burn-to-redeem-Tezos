import CampaignInterface from '@/components/campaign-interface'
import { AppChrome } from '@/components/layout/app-chrome'
import { Suspense } from 'react'

export default function Home() {
  return (
    <AppChrome fillViewport showFooter>
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center text-white">
            Loading...
          </div>
        }
      >
        <CampaignInterface />
      </Suspense>
    </AppChrome>
  )
}
