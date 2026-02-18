"use client";

import Image from 'next/image';
import { SectionLoader } from '@/components/forms/shared-cards';
import { pickImageUri, type ObjktToken, type ObjktCollection } from '@/lib/objkt';
import { FACTORY_ADDRESS } from '@/lib/factory';

interface StepReviewProps {
  burnContract: string;
  allowAll: boolean;
  burnTokenIds: string[];
  burnAmountByTokenId: Record<string, number>;
  burnAmount: number;
  creditsPerRedeem: number;
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  startTime: string;
  endTime: string;
  totalMax: number;
  perAddressMax: number;
  burnCollectionName: string | null;
  rewardCollectionName: string | null;
  rewardToken: ObjktToken | null;
  burnTokens: ObjktToken[];
  platformFee: number | null;
  isLoadingFee: boolean;
  isSubmitting: boolean;
  createdCampaignId: number | null;
  onSubmit: () => void;
}

export function StepReview({
  burnContract,
  allowAll,
  burnTokenIds,
  burnAmountByTokenId,
  burnAmount,
  creditsPerRedeem,
  redeemContract,
  redeemTokenId,
  redeemAmount,
  rewardDeposit,
  startTime,
  endTime,
  totalMax,
  perAddressMax,
  burnCollectionName,
  rewardCollectionName,
  rewardToken,
  burnTokens,
  platformFee,
  isLoadingFee,
  isSubmitting,
  createdCampaignId,
  onSubmit,
}: StepReviewProps) {
  const rewardImg = rewardToken ? pickImageUri(rewardToken) : null;

  const selectedBurnTokens = allowAll
    ? burnTokens
    : burnTokens.filter(t => burnTokenIds.includes(t.tokenId));

  const effectiveBurnAmount = allowAll
    ? burnAmount
    : (burnAmountByTokenId[burnTokenIds[0] ?? ''] ?? 1);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-semibold">Review &amp; Create</h2>
      <p className="text-sm text-[#3d9b3d]">Review your campaign before submitting on-chain.</p>

      {/* Burn summary */}
      <div className="bg-[#071507] border border-[#14532d] rounded-lg p-4 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#65ff63]">Burn</h3>
        <p className="text-xs text-[#3d9b3d]">
          Collection: <span className="text-[#65ff63]">{burnCollectionName ?? burnContract}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Mode: <span className="text-[#65ff63]">{allowAll ? 'Allow all tokens' : `${selectedBurnTokens.length} specific token(s)`}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Amount per credit: <span className="text-[#65ff63]">{allowAll ? `${effectiveBurnAmount} (all tokens)` : 'Per-token (see below)'}</span>
        </p>
        {!allowAll && selectedBurnTokens.length > 0 && (
          <p className="text-xs text-[#2d7a2d]">
            {selectedBurnTokens.slice(0, 20).map(t => `#${t.tokenId}: ${burnAmountByTokenId[t.tokenId] ?? 1} unit(s)`).join(', ')}
          </p>
        )}
        {!allowAll && selectedBurnTokens.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {selectedBurnTokens.slice(0, 20).map(t => {
              const img = pickImageUri(t);
              return (
                <div key={t.pk} className="w-10 h-10 rounded overflow-hidden bg-[#0a290a]" title={t.name ?? `#${t.tokenId}`}>
                  {img ? (
                    <Image src={img} alt={t.name ?? ''} width={40} height={40} className="object-cover w-full h-full" unoptimized />
                  ) : (
                    <span className="text-[8px] text-[#2d7a2d]">#{t.tokenId}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reward summary */}
      <div className="bg-[#071507] border border-[#14532d] rounded-lg p-4 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#65ff63]">Reward</h3>
        <p className="text-xs text-[#3d9b3d]">
          Collection: <span className="text-[#65ff63]">{rewardCollectionName ?? redeemContract}</span>
        </p>
        <div className="flex items-center gap-2">
          {rewardImg && (
            <div className="w-10 h-10 rounded overflow-hidden bg-[#0a290a]">
              <Image src={rewardImg} alt="" width={40} height={40} className="object-cover w-full h-full" unoptimized />
            </div>
          )}
          <div>
            <p className="text-xs text-[#3d9b3d]">
              Token: <span className="text-[#65ff63]">{rewardToken?.name ?? `#${redeemTokenId}`}</span>
            </p>
          </div>
        </div>
        <p className="text-xs text-[#3d9b3d]">
          Amount per redeem: <span className="text-[#65ff63]">{redeemAmount}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Total deposit: <span className="text-[#65ff63]">{rewardDeposit} editions</span>
        </p>
      </div>

      {/* Time + Limits */}
      <div className="bg-[#071507] border border-[#14532d] rounded-lg p-4 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#65ff63]">Time &amp; Limits</h3>
        <p className="text-xs text-[#3d9b3d]">
          Start: <span className="text-[#65ff63]">{startTime || 'No limit'}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          End: <span className="text-[#65ff63]">{endTime || 'No limit'}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Total max redeems: <span className="text-[#65ff63]">{totalMax === 0 ? 'Unlimited' : totalMax}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Max per address: <span className="text-[#65ff63]">{perAddressMax === 0 ? 'Unlimited' : perAddressMax}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Credits per redeem: <span className="text-[#65ff63]">{creditsPerRedeem}</span>
        </p>
      </div>

      {/* Platform fee */}
      <div className="bg-[#071507] border border-[#14532d] rounded-lg p-4 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#65ff63]">Platform Fee</h3>
        {isLoadingFee ? (
          <SectionLoader text="Loading platform fee..." />
        ) : platformFee !== null ? (
          <p className="text-xs text-[#3d9b3d]">
            Fee: <span className="text-[#65ff63] font-bold">{(platformFee / 1_000_000).toFixed(6)} tez</span>
            <span className="text-[#2d7a2d] ml-2">({platformFee} mutez)</span>
          </p>
        ) : (
          <p className="text-xs text-amber-400">Could not load fee. Connect wallet and try again.</p>
        )}
        <p className="text-xs text-[#2d7a2d]">
          Factory: <span className="text-[#3d9b3d]">{FACTORY_ADDRESS}</span>
        </p>
      </div>

      {/* Submit */}
      <button
        type="button"
        onClick={onSubmit}
        className="px-6 py-3 bg-green-800 hover:bg-green-700 rounded-lg text-base font-semibold transition-colors disabled:opacity-50 self-start"
        disabled={isSubmitting || platformFee === null}
      >
        {isSubmitting ? 'Creating campaign...' : 'Create Campaign (on-chain)'}
      </button>

      {createdCampaignId !== null && (
        <div className="p-4 rounded-lg bg-[#0a290a] border border-[#65ff63] text-sm">
          <p className="text-[#65ff63] font-bold">Campaign created successfully!</p>
          <p className="text-[#3d9b3d] mt-1">
            ID: <span className="text-[#65ff63]">{createdCampaignId}</span>
          </p>
          <p className="text-[#3d9b3d] mt-1">
            Link: <a href={`/burn/${createdCampaignId}`} className="text-[#65ff63] underline">/burn/{createdCampaignId}</a>
          </p>
        </div>
      )}
    </div>
  );
}
