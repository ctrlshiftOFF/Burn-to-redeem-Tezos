"use client";

import { useState, type ReactNode } from 'react';
import { MediaImage } from '@/components/ui/media-image';
import { SectionLoader } from '@/components/forms/shared-cards';
import { StepHeader, DetailsHelp, WizardStepShell } from './step-layout';
import { tokenImageCandidates, type ObjktToken } from '@/lib/objkt';
import { FACTORY_ADDRESS, computeRedeemAmountBreakdown } from '@/lib/factory';
import { formatTezAmount, formatTezLabelFromMutez } from '@/lib/format-tez';
import {
  LCD_BUTTON_SECONDARY,
  LCD_CHROME_HEADER_LABEL,
  LCD_CHROME_LINK,
  LCD_HINT_TEXT,
  LCD_SUMMARY_PANEL,
  LCD_SURFACE_BORDER,
} from '@/lib/lcd-chrome';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import type { WizardStepIssue } from '../_lib/wizard-validation';

function ReviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className={LCD_SUMMARY_PANEL}>
      <h3 className={`${LCD_CHROME_HEADER_LABEL} text-[#65ff63]`}>{title}</h3>
      {children}
    </div>
  );
}

function CampaignCreatedLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}/burn/${slug}` : `/burn/${slug}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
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
    <div className={`${LCD_SUMMARY_PANEL} border-[#65ff63]/60`}>
      <p className="text-sm font-semibold text-[#65ff63]">Campaign created successfully!</p>
      <p className={LCD_HINT_TEXT}>Share this link:</p>
      <div className="flex items-center gap-2">
        <code
          className={`flex-1 truncate border ${LCD_SURFACE_BORDER} bg-black/50 px-2 py-2 text-xs text-[#65ff63]`}
          title={fullUrl}
        >
          {fullUrl}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          className={`${LCD_BUTTON_SECONDARY} shrink-0 py-2`}
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

interface StepReviewProps {
  campaignName: string;
  slugBase: string;
  projectedSlug: string | null;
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
  redeemPlatformSurchargePerThousand: number | null;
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
  createdCampaignSlug: string | null;
  stepIssues?: WizardStepIssue[];
  actions?: ReactNode;
  onGoToStep?: (step: number) => void;
  /** Redeems the current burn supply can fund. Null while that supply is unknown. */
  fundedRedeems?: number | null;
}

export function StepReview({
  campaignName,
  slugBase,
  projectedSlug,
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
  redeemPlatformSurchargePerThousand,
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
  createdCampaignSlug,
  stepIssues = [],
  actions,
  onGoToStep,
  fundedRedeems = null,
}: StepReviewProps) {
  const rewardImgCandidates = rewardToken ? tokenImageCandidates(rewardToken) : [];
  const selectedBurnTokens = burnTokens.filter(t => burnTokenIds.includes(t.tokenId));
  const depositRedeems = redeemAmount > 0 ? Math.floor(rewardDeposit / redeemAmount) : 0;
  const maxRedeems = fundedRedeems == null ? depositRedeems : Math.min(depositRedeems, fundedRedeems);
  const creatorFeeMutez = Math.round(Math.max(0, redeemFeeTez) * 1_000_000);
  const defaultFeeMutez = Math.round(Math.max(0, redeemFeeDefaultTez ?? 0) * 1_000_000);
  const platformSurchargePerThousand = Math.max(0, redeemPlatformSurchargePerThousand ?? 0);
  const redeemCostQuantityOne = computeRedeemAmountBreakdown({
    creatorFeeMutez,
    quantity: 1,
    defaultFeeMutez,
    platformSurchargePerThousand,
  });
  const batchExampleQuantity = 5;
  const canBatchExample =
    maxRedeems >= batchExampleQuantity &&
    (perAddressMax === 0 || perAddressMax >= batchExampleQuantity);
  const redeemCostQuantityFive = computeRedeemAmountBreakdown({
    creatorFeeMutez,
    quantity: batchExampleQuantity,
    defaultFeeMutez,
    platformSurchargePerThousand,
  });
  const showBatchExample =
    canBatchExample &&
    redeemCostQuantityFive.totalMutez !== redeemCostQuantityOne.totalMutez;

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Review & Create"
            description="Review your campaign. You will approve FA2 and pay the platform fee to submit."
          />
          <ReviewSection title="Identity">
            <p className={LCD_HINT_TEXT}>
              Name: <span className="text-[#65ff63]">{campaignName || '—'}</span>
            </p>
            <p className={LCD_HINT_TEXT}>
              Slug base: <span className="text-[#65ff63]">{slugBase || '—'}</span>
            </p>
            <p className={LCD_HINT_TEXT}>
              Projected URL:{' '}
              <span className="text-[#65ff63]">
                /burn/{projectedSlug ?? `${slugBase || '…'}-id{N}`}
              </span>
            </p>
            {createdCampaignId != null && (
              <p className={LCD_HINT_TEXT}>
                Campaign id: <span className="text-[#65ff63]">#{createdCampaignId}</span>
              </p>
            )}
          </ReviewSection>
          <ReviewSection title="Time & Limits">
            <p className={LCD_HINT_TEXT}>
              Start: <span className="text-[#65ff63]">{startTime || 'None'}</span> · End:{' '}
              <span className="text-[#65ff63]">{endTime || 'None'}</span>
            </p>
            <p className={LCD_HINT_TEXT}>
              Per address: <span className="text-[#65ff63]">{perAddressMax === 0 ? 'Unlimited' : perAddressMax}</span> ·
              Credits/redeem: <span className="text-[#65ff63]">{creditsPerRedeem}</span>
            </p>
          </ReviewSection>
        </>
      }
      center={
        <>
          <ReviewSection title="Burn">
            <p className={LCD_HINT_TEXT}>
              Collection: <span className="text-[#65ff63]">{burnCollectionName ?? burnContract}</span>
            </p>
            <p className={LCD_HINT_TEXT}>
              Tokens: <span className="text-[#65ff63]">{selectedBurnTokens.length} selected</span>
            </p>
            {selectedBurnTokens.length > 0 && (
              <p className="text-xs text-zinc-500">
                {selectedBurnTokens.slice(0, 20).map(t => `#${t.tokenId}: ${burnAmountByTokenId[t.tokenId] ?? 1} edition(s)`).join(', ')}
              </p>
            )}
            {selectedBurnTokens.length > 0 && (
              <div className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {selectedBurnTokens.slice(0, 20).map(t => {
                  const candidates = tokenImageCandidates(t);
                  return (
                    <div
                      key={t.pk}
                      className={`aspect-square overflow-hidden border ${LCD_SURFACE_BORDER} bg-black/40`}
                      title={t.name ?? `#${t.tokenId}`}
                    >
                      {candidates.length > 0 ? (
                        <MediaImage candidates={candidates} alt={t.name ?? ''} className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full items-center justify-center text-[8px] text-zinc-500">#{t.tokenId}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ReviewSection>
          <ReviewSection title="Reward">
            <p className={LCD_HINT_TEXT}>
              Collection: <span className="text-[#65ff63]">{rewardCollectionName ?? redeemContract}</span>
            </p>
            <div className="flex items-center gap-3">
              {rewardImgCandidates.length > 0 && (
                <div className={`h-24 w-24 shrink-0 overflow-hidden border ${LCD_SURFACE_BORDER} bg-black/40`}>
                  <MediaImage candidates={rewardImgCandidates} alt="" className="h-full w-full object-cover" />
                </div>
              )}
              <p className={LCD_HINT_TEXT}>
                Token: <span className="text-[#65ff63]">{rewardToken?.name ?? `#${redeemTokenId}`}</span>
              </p>
            </div>
          </ReviewSection>
          <ReviewSection title="Reward terms">
            <p className={LCD_HINT_TEXT}>
              Editions per redeem: <span className="text-[#65ff63]">{redeemAmount}</span> · Deposit:{' '}
              <span className="text-[#65ff63]">{rewardDeposit}</span> · Up to{' '}
              <span className="font-semibold text-[#65ff63]">{maxRedeems}</span> redeems
            </p>
            {redeemCostQuantityOne.usesDefaultFee ? (
              <p className={LCD_HINT_TEXT}>
                Collectors pay{' '}
                <span className="text-[#65ff63]">
                  {formatTezLabelFromMutez(redeemCostQuantityOne.totalMutez)}
                </span>{' '}
                per transaction (platform default). You don&apos;t earn a cut.
              </p>
            ) : (
              <>
                <p className={LCD_HINT_TEXT}>
                  Your fee:{' '}
                  <span className="text-[#65ff63]">{formatTezAmount(redeemFeeTez)}</span> per unit
                </p>
                <p className={LCD_HINT_TEXT}>
                  Collector total example (Q=1):{' '}
                  <span className="text-[#65ff63]">
                    {formatTezLabelFromMutez(redeemCostQuantityOne.totalMutez)}
                  </span>
                  {showBatchExample && (
                    <>
                      {' '}
                      · (Q={batchExampleQuantity}):{' '}
                      <span className="text-[#65ff63]">
                        {formatTezLabelFromMutez(redeemCostQuantityFive.totalMutez)}
                      </span>
                    </>
                  )}
                </p>
              </>
            )}
          </ReviewSection>
          <ReviewSection title="Platform Fee">
            {isLoadingFee ? (
              <SectionLoader text="Loading platform fee..." />
            ) : platformFee !== null ? (
              <p className={LCD_HINT_TEXT}>
                Platform fee:{' '}
                <span className="font-bold text-[#65ff63]">
                  {formatTezLabelFromMutez(platformFee)}
                </span>
              </p>
            ) : (
              <p className="text-xs text-amber-400">Could not load fee. Connect wallet and try again.</p>
            )}
            <p className={LCD_HINT_TEXT}>
              Factory:{' '}
              {FACTORY_ADDRESS && WIZARD_LINKS.getFactoryExplorerUrl() ? (
                <a
                  href={WIZARD_LINKS.getFactoryExplorerUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${LCD_CHROME_LINK} text-[#65ff63]`}
                >
                  {FACTORY_ADDRESS}
                </a>
              ) : (
                <span>{FACTORY_ADDRESS || '—'}</span>
              )}
            </p>
          </ReviewSection>
          {createdCampaignSlug && <CampaignCreatedLink slug={createdCampaignSlug} />}
        </>
      }
      right={
        <>
          {stepIssues.length > 0 && (
            <div className="text-sm text-amber-400">
              {stepIssues.map(issue => (
                <button
                  key={`${issue.step}-${issue.code}-${issue.message}`}
                  type="button"
                  onClick={() => onGoToStep?.(issue.step)}
                  className="block text-left hover:text-amber-300"
                >
                  <span className="font-semibold tabular-nums">{String(issue.step).padStart(2, '0')}</span>
                  {' — '}
                  {issue.message}
                </button>
              ))}
            </div>
          )}
          {isSubmitting && (
            <p className={`${LCD_HINT_TEXT} text-[#65ff63]`}>Creating campaign on-chain…</p>
          )}
        </>
      }
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p>On submit, the factory will request two things: (1) <strong>FA2 operator approval</strong> — you allow the factory to transfer your reward token on your behalf (needed so it can send rewards to redeemers); (2) <strong>Platform fee</strong> — a one‑time tez payment to deploy/activate the campaign. {WIZARD_LINKS.getFactoryExplorerUrl() ? (
            <>The <a href={WIZARD_LINKS.getFactoryExplorerUrl()} target="_blank" rel="noopener noreferrer">Factory contract</a> holds your rewards and distributes them on-chain.</>
          ) : (
            <>The Factory contract holds your rewards and distributes them on-chain.</>
          )}{' '}<a href={WIZARD_LINKS.github} target="_blank" rel="noopener noreferrer">Source</a>.</p>
        </DetailsHelp>
      }
    />
  );
}
