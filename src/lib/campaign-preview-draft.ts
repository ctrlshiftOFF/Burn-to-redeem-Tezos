/**
 * Wizard campaign preview draft — persisted in sessionStorage for /create/preview.
 * Uses real token metadata from the wizard; no on-chain campaign id.
 */

import type { NFTToken } from '@/context/tezos-context'
import type { CampaignData } from '@/lib/factory'
import type { ObjktCollection, ObjktToken } from '@/lib/objkt'
import { tokenImageCandidates } from '@/lib/objkt'
import { FALLBACK_REWARD_IMAGE } from '@/lib/reward-media-url'

export const CAMPAIGN_PREVIEW_DRAFT_KEY = 'campaign-preview-draft'
export const PREVIEW_CAMPAIGN_ID = 0
/** Wizard step index (1-based) for the review screen — restore lands here. */
export const PREVIEW_RESTORE_WIZARD_STEP = 6

export interface CampaignPreviewFormData {
  campaignName: string
  slugBase: string
  burnContract: string
  burnTokenIds: string[]
  burnAmountByTokenId: Record<string, number>
  creditsPerRedeem: number
  redeemContract: string
  redeemTokenId: string
  redeemAmount: number
  rewardDeposit: number
  redeemFeeTez: number
  startTime: string
  endTime: string
  perAddressMax: number
}

export interface CampaignPreviewToken {
  id: string
  name: string
  imageCandidates: string[]
  quantity?: number
  supply?: number
  collectionName?: string
}

export interface CampaignPreviewDraft {
  version: 1
  savedAt: string
  form: CampaignPreviewFormData
  redeemFeeDefaultMutez: number | null
  burnTokens: CampaignPreviewToken[]
  rewardToken: CampaignPreviewToken | null
}

export function objktTokenToPreviewToken(
  token: ObjktToken,
  quantity?: number,
): CampaignPreviewToken {
  const imageCandidates = tokenImageCandidates(token)
  return {
    id: token.tokenId,
    name: token.name ?? `#${token.tokenId}`,
    imageCandidates,
    quantity,
    supply: token.supply,
    collectionName: token.collectionName ?? undefined,
  }
}

export function previewTokenToNftToken(token: CampaignPreviewToken): NFTToken {
  return {
    id: token.id,
    name: token.name,
    image: token.imageCandidates[0] ?? FALLBACK_REWARD_IMAGE,
    imageCandidates: token.imageCandidates,
    quantity: token.quantity,
    supply: token.supply,
    collectionName: token.collectionName,
  }
}

/** Rebuild a minimal ObjktToken so the wizard can show review / re-fetch lists after restore. */
export function previewTokenToObjktToken(
  token: CampaignPreviewToken,
  faContract: string,
): ObjktToken {
  return {
    pk: 0,
    tokenId: token.id,
    name: token.name,
    thumbnailUri: token.imageCandidates[0] ?? null,
    displayUri: token.imageCandidates[1] ?? null,
    artifactUri: token.imageCandidates[2] ?? null,
    supply: token.supply ?? 0,
    availableEditions: token.supply ?? 0,
    faContract,
    collectionName: token.collectionName ?? null,
    creatorAddresses: [],
  }
}

/** Stub collection row until Objkt collections reload after restore. */
export function stubCollectionFromDraft(
  contract: string,
  name: string | null | undefined,
): ObjktCollection {
  return {
    contract,
    name: name ?? null,
    logo: null,
    items: 0,
    editions: 0,
    collectionType: null,
    type: 'fa2',
    floorPrice: null,
    creatorAddress: null,
    timestamp: null,
    previewUri: null,
  }
}

export function buildCampaignDataFromDraft(
  draft: CampaignPreviewDraft,
  creator: string,
): CampaignData {
  const { form } = draft
  const burn_amount_by_token_id: Record<number, number> = {}
  for (const id of form.burnTokenIds) {
    burn_amount_by_token_id[Number(id)] = form.burnAmountByTokenId[id] ?? 1
  }

  const totalMax =
    form.redeemAmount > 0 ? Math.floor(form.rewardDeposit / form.redeemAmount) : 0

  const redeemFeeMutez =
    form.redeemFeeTez > 0
      ? Math.round(form.redeemFeeTez * 1_000_000)
      : (draft.redeemFeeDefaultMutez ?? 0)

  return {
    creator,
    name: form.campaignName?.trim() || 'Preview campaign',
    slug_base: form.slugBase || 'preview',
    slug: form.slugBase ? `${form.slugBase}-id0` : 'preview-id0',
    burn_token_contract: form.burnContract,
    burn_token_ids: Object.keys(burn_amount_by_token_id)
      .map(Number)
      .sort((a, b) => a - b),
    burn_amount_by_token_id,
    credits_per_redeem: form.creditsPerRedeem,
    reward_token_contract: form.redeemContract,
    reward_token_id: Number(form.redeemTokenId),
    reward_amount: form.redeemAmount,
    reward_balance: form.rewardDeposit,
    start_time: form.startTime ? new Date(form.startTime).toISOString() : null,
    end_time: form.endTime ? new Date(form.endTime).toISOString() : null,
    total_max: totalMax,
    per_address_max: form.perAddressMax,
    total_redeems: 0,
    credits_outstanding: 0,
    ended_at: null,
    redeem_fee: redeemFeeMutez,
    creatorGetsSplit: false,
  }
}

export function buildBurnTokensFromDraft(
  draft: CampaignPreviewDraft,
  heldQuantities?: Record<string, number>,
): NFTToken[] {
  return draft.burnTokens.map(token => {
    const heldQty = heldQuantities?.[token.id]
    return previewTokenToNftToken({
      ...token,
      quantity: heldQty ?? token.quantity,
    })
  })
}

export function buildRewardTokenFromDraft(draft: CampaignPreviewDraft): NFTToken {
  if (!draft.rewardToken) {
    return {
      id: draft.form.redeemTokenId,
      name: `Reward #${draft.form.redeemTokenId}`,
      image: FALLBACK_REWARD_IMAGE,
    }
  }
  return previewTokenToNftToken(draft.rewardToken)
}

export function saveCampaignPreviewDraft(draft: CampaignPreviewDraft): void {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(CAMPAIGN_PREVIEW_DRAFT_KEY, JSON.stringify(draft))
}

export function loadCampaignPreviewDraft(): CampaignPreviewDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(CAMPAIGN_PREVIEW_DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CampaignPreviewDraft
    if (parsed?.version !== 1 || !parsed.form) return null
    return parsed
  } catch {
    return null
  }
}

export function clearCampaignPreviewDraft(): void {
  if (typeof window === 'undefined') return
  sessionStorage.removeItem(CAMPAIGN_PREVIEW_DRAFT_KEY)
}
