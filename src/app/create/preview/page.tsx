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
import {
  LCD_BUTTON_PRIMARY,
  LCD_CHROME_HEADER_TEXT,
  LCD_HINT_TEXT,
  LCD_SURFACE_BORDER,
  LCD_SURFACE_GLASS,
} from '@/lib/lcd-chrome'

type PreviewState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; draft: CampaignPreviewDraft }

type HeldQuantitiesState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; byId: Record<string, number> }
  | { status: 'error' }

export default function CreatePreviewPage() {
  const { userAddress } = useTezos()
  const [state, setState] = useState<PreviewState>({ status: 'loading' })
  const [heldState, setHeldState] = useState<HeldQuantitiesState>({ status: 'idle' })

  useEffect(() => {
    const draft = loadCampaignPreviewDraft()
    if (!draft) {
      setState({ status: 'missing' })
      return
    }
    setState({ status: 'ready', draft })
  }, [])

  const loadHeldQuantities = useCallback(async (draft: CampaignPreviewDraft, address: string) => {
    setHeldState({ status: 'loading' })
    try {
      const held = await fetchHeldTokens(address)
      const byId: Record<string, number> = {}
      for (const token of draft.burnTokens) {
        const row = held.find(
          h =>
            h.faContract === draft.form.burnContract &&
            String(h.tokenId) === String(token.id),
        )
        byId[token.id] = row?.quantity ?? 0
      }
      setHeldState({ status: 'ready', byId })
    } catch (err) {
      console.warn('Could not refresh held quantities for preview:', err)
      setHeldState({ status: 'error' })
    }
  }, [])

  useEffect(() => {
    if (state.status !== 'ready' || !userAddress) {
      setHeldState({ status: 'idle' })
      return
    }
    void loadHeldQuantities(state.draft, userAddress)
  }, [state, userAddress, loadHeldQuantities])

  const campaignProps = useMemo((): CampaignProps | null => {
    if (state.status !== 'ready') return null
    const { draft } = state
    const creator = userAddress ?? ''
    const campaignData = buildCampaignDataFromDraft(draft, creator)
    const heldQuantities = heldState.status === 'ready' ? heldState.byId : undefined
    const previewCredits = Math.max(1, draft.form.creditsPerRedeem)

    return {
      campaignId: PREVIEW_CAMPAIGN_ID,
      campaignData,
      burnTokens: buildBurnTokensFromDraft(draft, heldQuantities),
      rewardToken: buildRewardTokenFromDraft(draft),
      // Enough credits to explore the redeem panel; on-chain actions stay blocked.
      redeemCredits: previewCredits,
      userRedeems: 0,
      isPreview: true,
      onBurn: async () => {
        throw new Error('Preview only')
      },
      onRedeem: async () => {
        throw new Error('Preview only')
      },
    }
  }, [state, userAddress, heldState])

  if (state.status === 'loading') {
    return (
      <AppChrome fillViewport showBrackets={false}>
        <PageLoadingState message="Loading preview…" />
      </AppChrome>
    )
  }

  if (state.status === 'missing' || !campaignProps) {
    return (
      <AppChrome fillViewport showBrackets={false}>
        <div className="flex h-full items-center justify-center px-4 font-mono text-[#65ff63]">
          <div
            className={`flex w-full max-w-md flex-col items-center gap-4 border ${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS} px-6 py-8 text-center`}
          >
            <span className={`${LCD_CHROME_HEADER_TEXT} text-amber-400`}>PREVIEW</span>
            <p className="text-xl">No draft found</p>
            <p className={`${LCD_HINT_TEXT} max-w-sm`}>
              Open the create wizard, finish the review step, then press Preview. Drafts are kept
              in this browser tab only.
            </p>
            <Link href="/create/wizard" className={`${LCD_BUTTON_PRIMARY} px-5 py-2.5 text-sm`}>
              Go to wizard
            </Link>
          </div>
        </div>
      </AppChrome>
    )
  }

  const { draft } = state

  return (
    <AppChrome fillViewport showBrackets={false}>
      <div className="flex h-full min-h-0 flex-col">
        <CampaignPreviewBanner campaignName={draft.form.campaignName} />
        <div className="min-h-0 flex-1">
          <Suspense fallback={<PageLoadingState message="Loading…" />}>
            <CampaignInterface campaign={campaignProps} />
          </Suspense>
        </div>
      </div>
    </AppChrome>
  )
}
