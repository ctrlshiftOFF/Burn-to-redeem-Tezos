"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Suspense } from 'react'
import { useTezos } from '@/context/tezos-context'
import CampaignInterface from '@/components/campaign-interface'
import { CampaignPreviewBanner } from '@/components/campaign-preview-banner'
import { AppChrome } from '@/components/layout/app-chrome'
import { PageLoadingState } from '@/components/layout/page-loading-state'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import {
  buildBurnTokensFromDraft,
  buildCampaignDataFromDraft,
  buildRewardTokenFromDraft,
  loadCampaignPreviewDraft,
  PREVIEW_CAMPAIGN_ID,
  type CampaignPreviewDraft,
} from '@/lib/campaign-preview-draft'
import { fetchHeldTokens } from '@/lib/objkt'

type PreviewState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; draft: CampaignPreviewDraft }

export default function CreatePreviewPage() {
  const { userAddress } = useTezos()
  const [state, setState] = useState<PreviewState>({ status: 'loading' })
  const [heldQuantities, setHeldQuantities] = useState<Record<string, number>>({})

  useEffect(() => {
    const draft = loadCampaignPreviewDraft()
    if (!draft) {
      setState({ status: 'missing' })
      return
    }
    setState({ status: 'ready', draft })
  }, [])

  const loadHeldQuantities = useCallback(async (draft: CampaignPreviewDraft, address: string) => {
    try {
      const held = await fetchHeldTokens(address)
      const byId: Record<string, number> = {}
      for (const token of draft.burnTokens) {
        const row = held.find(
          h =>
            h.faContract === draft.form.burnContract &&
            String(h.tokenId) === String(token.id),
        )
        if (row) byId[token.id] = row.quantity
      }
      setHeldQuantities(byId)
    } catch (err) {
      console.warn('Could not refresh held quantities for preview:', err)
    }
  }, [])

  useEffect(() => {
    if (state.status !== 'ready' || !userAddress) {
      setHeldQuantities({})
      return
    }
    void loadHeldQuantities(state.draft, userAddress)
  }, [state, userAddress, loadHeldQuantities])

  const campaignProps = useMemo((): CampaignProps | null => {
    if (state.status !== 'ready') return null
    const { draft } = state
    const creator = userAddress ?? ''
    const campaignData = buildCampaignDataFromDraft(draft, creator)

    return {
      campaignId: PREVIEW_CAMPAIGN_ID,
      campaignData,
      burnTokens: buildBurnTokensFromDraft(draft, heldQuantities),
      rewardToken: buildRewardTokenFromDraft(draft),
      redeemCredits: 0,
      userRedeems: 0,
      isPreview: true,
      onBurn: async () => {
        throw new Error('Preview only')
      },
      onRedeem: async () => {
        throw new Error('Preview only')
      },
    }
  }, [state, userAddress, heldQuantities])

  if (state.status === 'loading') {
    return (
      <AppChrome fillViewport>
        <PageLoadingState message="Loading preview…" />
      </AppChrome>
    )
  }

  if (state.status === 'missing' || !campaignProps) {
    return (
      <AppChrome fillViewport>
        <div className="flex h-full items-center justify-center font-mono text-[#65ff63]">
          <div className="flex flex-col items-center gap-4 px-4 text-center">
            <p className="text-xl">No preview available</p>
            <p className="max-w-md text-sm text-zinc-400">
              Open the create wizard, complete your campaign, and use Preview on the review step.
            </p>
            <Link href="/create/wizard" className="underline hover:text-white">
              Go to wizard
            </Link>
          </div>
        </div>
      </AppChrome>
    )
  }

  return (
    <AppChrome fillViewport>
      <div className="flex h-full min-h-0 flex-col">
        <CampaignPreviewBanner />
        <div className="min-h-0 flex-1">
          <Suspense fallback={<PageLoadingState message="Loading…" />}>
            <CampaignInterface campaign={campaignProps} />
          </Suspense>
        </div>
      </div>
    </AppChrome>
  )
}
