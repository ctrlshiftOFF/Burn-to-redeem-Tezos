"use client";

import { useMemo } from 'react';
import { useTezos } from '@/context/tezos-context';
import CampaignInterface from '@/components/campaign-interface';
import type { CampaignProps } from '@/lib/burn-redeem-types';
import type { RedeemFeeSplit } from '@/lib/factory';
import type { ObjktToken } from '@/lib/objkt';
import {
  buildBurnTokensFromDraft,
  buildCampaignDataFromDraft,
  buildRewardTokenFromDraft,
  objktTokenToPreviewToken,
  PREVIEW_CAMPAIGN_ID,
  type CampaignPreviewDraft,
  type CampaignPreviewFormData,
} from '@/lib/campaign-preview-draft';
import { LCD_SURFACE_BORDER } from '@/lib/lcd-chrome';

export interface StepLimitsLandingPreviewProps {
  campaignName: string;
  slugBase: string;
  burnContract: string;
  burnTokenIds: string[];
  burnAmountByTokenId: Record<string, number>;
  creditsPerRedeem: number;
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  redeemFeeTez: number;
  /** Kept in draft data for create, but never shown in this preview chrome/status. */
  perAddressMax: number;
  burnTokens: ObjktToken[];
  rewardToken: ObjktToken | null;
  redeemFeeDefaultMutez: number | null;
  redeemPlatformSurchargePerThousand: number | null;
  redeemFeeSplit: RedeemFeeSplit | null;
  redeemMinFeeCommunityPerThousand: number | null;
  getUserQuantity: (contract: string, tokenId: string) => number | undefined;
}

function previewPath(slugBase: string) {
  const base = slugBase.trim() || '…';
  return `/burn/${base}-id{N}`;
}

export function StepLimitsLandingPreview({
  campaignName,
  slugBase,
  burnContract,
  burnTokenIds,
  burnAmountByTokenId,
  creditsPerRedeem,
  redeemContract,
  redeemTokenId,
  redeemAmount,
  rewardDeposit,
  redeemFeeTez,
  perAddressMax,
  burnTokens,
  rewardToken,
  redeemFeeDefaultMutez,
  redeemPlatformSurchargePerThousand,
  redeemFeeSplit,
  redeemMinFeeCommunityPerThousand,
  getUserQuantity,
}: StepLimitsLandingPreviewProps) {
  const { userAddress } = useTezos();

  const campaign = useMemo((): CampaignProps => {
    const form: CampaignPreviewFormData = {
      campaignName,
      slugBase,
      burnContract,
      burnTokenIds,
      burnAmountByTokenId,
      creditsPerRedeem,
      redeemContract,
      redeemTokenId,
      redeemAmount,
      rewardDeposit,
      redeemFeeTez,
      // Schedule stays out of the step-5 landing preview until the public page shows it.
      startTime: '',
      endTime: '',
      perAddressMax,
    };

    const selectedBurn = burnTokens.filter(t => burnTokenIds.includes(t.tokenId));
    const draft: CampaignPreviewDraft = {
      version: 1,
      savedAt: new Date().toISOString(),
      form,
      redeemFeeDefaultMutez,
      burnTokens: selectedBurn.map(t =>
        objktTokenToPreviewToken(t, getUserQuantity(burnContract, t.tokenId)),
      ),
      rewardToken: rewardToken
        ? objktTokenToPreviewToken(
          rewardToken,
          getUserQuantity(redeemContract, rewardToken.tokenId),
        )
        : null,
    };

    const creator = userAddress ?? '';
    const previewCredits = Math.max(1, creditsPerRedeem);

    return {
      campaignId: PREVIEW_CAMPAIGN_ID,
      campaignData: buildCampaignDataFromDraft(draft, creator),
      redeemDefaultFeeMutez: redeemFeeDefaultMutez ?? undefined,
      redeemPlatformSurchargePerThousand: redeemPlatformSurchargePerThousand ?? undefined,
      redeemFeeSplit,
      redeemMinFeeCommunityPerThousand,
      burnTokens: buildBurnTokensFromDraft(draft),
      rewardToken: buildRewardTokenFromDraft(draft),
      redeemCredits: previewCredits,
      userRedeems: 0,
      isPreview: true,
      wizardStepPreview: true,
      onBurn: async () => {
        throw new Error('Preview only');
      },
      onRedeem: async () => {
        throw new Error('Preview only');
      },
    };
  }, [
    burnAmountByTokenId,
    burnContract,
    burnTokenIds,
    burnTokens,
    campaignName,
    creditsPerRedeem,
    getUserQuantity,
    perAddressMax,
    redeemAmount,
    redeemContract,
    redeemFeeDefaultMutez,
    redeemFeeSplit,
    redeemFeeTez,
    redeemMinFeeCommunityPerThousand,
    redeemPlatformSurchargePerThousand,
    redeemTokenId,
    rewardDeposit,
    rewardToken,
    slugBase,
    userAddress,
  ]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div
        className={`flex shrink-0 items-center gap-2 border ${LCD_SURFACE_BORDER} bg-black/70 px-3 py-1.5 font-mono text-[11px] text-zinc-400`}
        aria-label="Campaign URL preview"
      >
        <span className="shrink-0 text-zinc-600" aria-hidden>
          ●●●
        </span>
        <span className="min-w-0 truncate text-[#65ff63]">{previewPath(slugBase)}</span>
      </div>
      <div
        className={`relative min-h-[280px] flex-1 overflow-hidden border ${LCD_SURFACE_BORDER} bg-black`}
      >
        <div className="absolute inset-0 origin-top-left scale-[0.72] [width:138.9%] [height:138.9%]">
          <CampaignInterface campaign={campaign} />
        </div>
      </div>
      {(campaignName.trim() || slugBase.trim()) && (
        <p className="shrink-0 truncate font-mono text-[11px] text-zinc-500">
          <span className="text-[#65ff63]">{campaignName.trim() || 'Untitled campaign'}</span>
          {' · live landing preview'}
        </p>
      )}
    </div>
  );
}
