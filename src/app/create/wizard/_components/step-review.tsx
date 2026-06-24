"use client";

import { useState } from 'react';
import { MediaImage } from '@/components/ui/media-image';
import { SectionLoader } from '@/components/forms/shared-cards';
import { StepHeader, DetailsHelp } from './step-layout';
import { tokenImageCandidates, type ObjktToken } from '@/lib/objkt';
import { FACTORY_ADDRESS } from '@/lib/factory';
import { formatTez, formatTezLabelFromMutez } from '@/lib/format-tez';
import { WIZARD_LINKS } from '../_constants/wizard-links';

function CampaignCreatedLink({ campaignId }: { campaignId: number }) {
  const [copied, setCopied] = useState(false);
  const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}/burn/${campaignId}` : `/burn/${campaignId}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: select and copy
      const input = document.createElement('input');
      input.value = fullUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="p-4 rounded-lg bg-[#0a290a] border border-[#65ff63] text-sm flex flex-col gap-3">
      <p className="text-[#65ff63] font-bold">Campaign created successfully!</p>
      <p className="text-[#3d9b3d]">Share this link:</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 bg-[#071507] border border-[#14532d] rounded px-2 py-2 text-[#65ff63] text-xs truncate" title={fullUrl}>
          {fullUrl}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          className="shrink-0 px-3 py-2 border border-[#65ff63] text-[#65ff63] rounded hover:bg-[#14532d] transition-colors text-sm font-medium"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

interface StepReviewProps {
  burnContract: string;
  burnTokenIds: string[];
  burnAmountByTokenId: Record<string, number>;
  creditsPerRedeem: number;
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  redeemFeeTez: number;
  redeemFeeDefaultTez: number | null;
  startTime: string;
  endTime: string;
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
  burnTokenIds,
  burnAmountByTokenId,
  creditsPerRedeem,
  redeemContract,
  redeemTokenId,
  redeemAmount,
  rewardDeposit,
  redeemFeeTez,
  redeemFeeDefaultTez,
  startTime,
  endTime,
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
  const rewardImgCandidates = rewardToken ? tokenImageCandidates(rewardToken) : [];
  const selectedBurnTokens = burnTokens.filter(t => burnTokenIds.includes(t.tokenId));
  const maxRedeems = redeemAmount > 0 ? Math.floor(rewardDeposit / redeemAmount) : 0;
  const effectiveRedeemFeeTez =
    redeemFeeTez > 0 ? redeemFeeTez : redeemFeeDefaultTez ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <StepHeader
        title="Review & Create"
        description="Review your campaign. You will approve FA2 and pay the platform fee to submit."
      />

      {/* Burn summary */}
      <div className="bg-[#071507] border border-[#14532d] rounded-lg p-4 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#65ff63]">Burn</h3>
        <p className="text-xs text-[#3d9b3d]">
          Collection: <span className="text-[#65ff63]">{burnCollectionName ?? burnContract}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Tokens: <span className="text-[#65ff63]">{selectedBurnTokens.length} selected</span>
        </p>
        {selectedBurnTokens.length > 0 && (
          <p className="text-xs text-[#2d7a2d]">
            {selectedBurnTokens.slice(0, 20).map(t => `#${t.tokenId}: ${burnAmountByTokenId[t.tokenId] ?? 1} edition(s)`).join(', ')}
          </p>
        )}
        {selectedBurnTokens.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {selectedBurnTokens.slice(0, 20).map(t => {
              const candidates = tokenImageCandidates(t);
              return (
                <div key={t.pk} className="w-10 h-10 rounded overflow-hidden bg-[#0a290a]" title={t.name ?? `#${t.tokenId}`}>
                  {candidates.length > 0 ? (
                    <MediaImage candidates={candidates} alt={t.name ?? ''} className="object-cover w-full h-full" />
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
          {rewardImgCandidates.length > 0 && (
            <div className="w-10 h-10 rounded overflow-hidden bg-[#0a290a]">
              <MediaImage candidates={rewardImgCandidates} alt="" className="object-cover w-full h-full" />
            </div>
          )}
          <div>
            <p className="text-xs text-[#3d9b3d]">
              Token: <span className="text-[#65ff63]">{rewardToken?.name ?? `#${redeemTokenId}`}</span>
            </p>
          </div>
        </div>
        <p className="text-xs text-[#3d9b3d]">
          Editions per redeem: <span className="text-[#65ff63]">{redeemAmount}</span> · Deposit: <span className="text-[#65ff63]">{rewardDeposit}</span> · Up to <span className="text-[#65ff63] font-semibold">{maxRedeems}</span> redeems
        </p>
        {effectiveRedeemFeeTez > 0 && (
          <p className="text-xs text-[#3d9b3d]">
            Redeem fee: <span className="text-[#65ff63]">{formatTez(effectiveRedeemFeeTez)} TEZ</span> per redeem
          </p>
        )}
      </div>

      {/* Time + Limits */}
      <div className="bg-[#071507] border border-[#14532d] rounded-lg p-4 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#65ff63]">Time & Limits</h3>
        <p className="text-xs text-[#3d9b3d]">
          Start: <span className="text-[#65ff63]">{startTime || 'None'}</span> · End: <span className="text-[#65ff63]">{endTime || 'None'}</span>
        </p>
        <p className="text-xs text-[#3d9b3d]">
          Per address: <span className="text-[#65ff63]">{perAddressMax === 0 ? 'Unlimited' : perAddressMax}</span> · Credits/redeem: <span className="text-[#65ff63]">{creditsPerRedeem}</span>
        </p>
      </div>

      {/* Platform fee */}
      <div className="bg-[#071507] border border-[#14532d] rounded-lg p-4 flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#65ff63]">Platform Fee</h3>
        {isLoadingFee ? (
          <SectionLoader text="Loading platform fee..." />
        ) : platformFee !== null ? (
          <p className="text-xs text-[#3d9b3d]">
            Platform fee:{' '}
            <span className="text-[#65ff63] font-bold">
              {formatTezLabelFromMutez(platformFee)}
            </span>
          </p>
        ) : (
          <p className="text-xs text-amber-400">Could not load fee. Connect wallet and try again.</p>
        )}
        <p className="text-xs text-[#3d9b3d]">
          Factory:{' '}
          {FACTORY_ADDRESS && WIZARD_LINKS.getFactoryExplorerUrl() ? (
            <a href={WIZARD_LINKS.getFactoryExplorerUrl()} target="_blank" rel="noopener noreferrer" className="text-[#65ff63] underline hover:opacity-90">
              {FACTORY_ADDRESS}
            </a>
          ) : (
            <span className="text-[#3d9b3d]">{FACTORY_ADDRESS || '—'}</span>
          )}
        </p>
      </div>

      <button
        type="button"
        onClick={onSubmit}
        className="px-6 py-3 bg-green-800 hover:bg-green-700 rounded-lg text-base font-semibold transition-colors disabled:opacity-50 self-start"
        disabled={isSubmitting || platformFee === null}
      >
        {isSubmitting ? 'Creating campaign...' : 'Create Campaign (on-chain)'}
      </button>

      {createdCampaignId !== null && (
        <CampaignCreatedLink campaignId={createdCampaignId} />
      )}

      <DetailsHelp>
        <p>On submit, the factory will request two things: (1) <strong>FA2 operator approval</strong> — you allow the factory to transfer your reward token on your behalf (needed so it can send rewards to redeemers); (2) <strong>Platform fee</strong> — a one‑time tez payment to deploy/activate the campaign. {WIZARD_LINKS.getFactoryExplorerUrl() ? (
          <>The <a href={WIZARD_LINKS.getFactoryExplorerUrl()} target="_blank" rel="noopener noreferrer">Factory contract</a> holds your rewards and distributes them on-chain.</>
        ) : (
          <>The Factory contract holds your rewards and distributes them on-chain.</>
        )}{' '}<a href={WIZARD_LINKS.github} target="_blank" rel="noopener noreferrer">Source</a>.</p>
      </DetailsHelp>

      <p className="text-xs text-[#2d7a2d] mt-4">
        Burn-to-Redeem Tezos · <a href={WIZARD_LINKS.github} target="_blank" rel="noopener noreferrer" className="text-[#65ff63] underline hover:opacity-90">GitHub</a>
      </p>
    </div>
  );
}
