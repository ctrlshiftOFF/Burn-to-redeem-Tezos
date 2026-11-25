"use client";

import { useState, type ReactNode } from 'react';
import { MediaImage } from '@/components/ui/media-image';
import { SectionLoader } from '@/components/forms/shared-cards';
import { DetailsHelp, StepConfigDropdown, StepHeader, useWizardAccordion, WizardHighlightSection, WizardPrompt, WizardStepShell } from './step-layout';
import { tokenImageCandidates, type ObjktToken } from '@/lib/objkt';
import { FACTORY_ADDRESS, computeRedeemAmountBreakdown } from '@/lib/factory';
import { formatTezAmount, formatTezLabelFromMutez } from '@/lib/format-tez';
import {
  LCD_BUTTON_SECONDARY,
  LCD_CHROME_LINK,
  LCD_HINT_TEXT,
  LCD_SURFACE_BORDER,
} from '@/lib/lcd-chrome';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import type { WizardStepIssue } from '../_lib/wizard-validation';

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
    <div className="flex flex-col gap-2">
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
  const issueCodes = new Set(stepIssues.map(issue => issue.code));
  const identityAttention = issueCodes.has('identity');
  const limitsAttention = issueCodes.has('time');
  const burnAttention = stepIssues.some(issue => issue.step === 1 || issue.step === 2);
  const rewardAttention = stepIssues.some(issue => issue.step === 3 || issue.code === 'reward-token');
  const termsAttention = stepIssues.some(issue =>
    issue.code === 'reward-deposit' || issue.code === 'reward-capacity' || issue.code === 'redeem-fee',
  );
  const defaultSectionId = createdCampaignSlug
    ? 'created'
    : identityAttention
      ? 'identity'
      : limitsAttention
        ? 'limits'
        : burnAttention
          ? 'burn'
          : rewardAttention
            ? 'reward'
            : termsAttention
              ? 'terms'
              : 'identity';
  const limitsSummary = `${!startTime && !endTime ? 'No limits' : 'Window set'} · ${perAddressMax === 0 ? 'Unlimited' : perAddressMax}`;
  const burnSummary = selectedBurnTokens.length === 0 ? 'None' : `${selectedBurnTokens.length} selected`;
  const rewardSummary = rewardToken?.name?.trim() || (redeemTokenId ? `#${redeemTokenId}` : 'Unset');
  const termsSummary = `${redeemAmount} ed · ${maxRedeems} redeems`;
  const feeSummary = isLoadingFee
    ? 'Loading'
    : platformFee !== null
      ? formatTezLabelFromMutez(platformFee)
      : 'Unavailable';

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Review & Create"
            description="Review your campaign. You will approve FA2 and pay the platform fee to submit."
          />
          <div className="flex flex-col">
            {createdCampaignSlug && (
              <StepConfigDropdown
                leading
                id="created"
                label="Campaign link"
                summary={createdCampaignSlug}
                body="detached"
                defaultOpen={defaultSectionId === 'created'}
              />
            )}
            <StepConfigDropdown
              leading={!createdCampaignSlug}
              id="identity"
              label="Identity"
              summary={campaignName || 'Unset'}
              body="detached"
              defaultOpen={defaultSectionId === 'identity'}
              attention={identityAttention}
            />
            <StepConfigDropdown
              id="limits"
              label="Time & limits"
              summary={limitsSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'limits'}
              attention={limitsAttention}
            />
            <StepConfigDropdown
              id="burn"
              label="Burn"
              summary={burnSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'burn'}
              attention={burnAttention}
            />
            <StepConfigDropdown
              id="reward"
              label="Reward"
              summary={rewardSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'reward'}
              attention={rewardAttention}
            />
            <StepConfigDropdown
              id="terms"
              label="Reward terms"
              summary={termsSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'terms'}
              attention={termsAttention}
            />
            <StepConfigDropdown
              id="fee"
              label="Platform fee"
              summary={feeSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'fee'}
            />
          </div>
        </>
      }
      center={
        <ReviewSections
          campaignName={campaignName}
          slugBase={slugBase}
          projectedSlug={projectedSlug}
          createdCampaignId={createdCampaignId}
          createdCampaignSlug={createdCampaignSlug}
          startTime={startTime}
          endTime={endTime}
          perAddressMax={perAddressMax}
          creditsPerRedeem={creditsPerRedeem}
          burnCollectionName={burnCollectionName}
          burnContract={burnContract}
          selectedBurnTokens={selectedBurnTokens}
          burnAmountByTokenId={burnAmountByTokenId}
          rewardCollectionName={rewardCollectionName}
          redeemContract={redeemContract}
          rewardImgCandidates={rewardImgCandidates}
          rewardToken={rewardToken}
          redeemTokenId={redeemTokenId}
          redeemAmount={redeemAmount}
          rewardDeposit={rewardDeposit}
          maxRedeems={maxRedeems}
          redeemFeeTez={redeemFeeTez}
          showBatchExample={showBatchExample}
          batchExampleQuantity={batchExampleQuantity}
          redeemCostQuantityOne={redeemCostQuantityOne}
          redeemCostQuantityFive={redeemCostQuantityFive}
          isLoadingFee={isLoadingFee}
          platformFee={platformFee}
        />
      }
      right={
        isSubmitting ? (
          <p className={`${LCD_HINT_TEXT} text-[#65ff63]`}>Creating campaign on-chain…</p>
        ) : (
          <WizardPrompt
            issues={stepIssues}
            onGoToStep={onGoToStep}
            guide={[
              'Read each section. The left row highlights it.',
              'An alert here opens the step that needs a fix.',
              'Preview the page, then create and pay the platform fee.',
            ]}
          />
        )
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

function ReviewSections({
  campaignName,
  slugBase,
  projectedSlug,
  createdCampaignId,
  createdCampaignSlug,
  startTime,
  endTime,
  perAddressMax,
  creditsPerRedeem,
  burnCollectionName,
  burnContract,
  selectedBurnTokens,
  burnAmountByTokenId,
  rewardCollectionName,
  redeemContract,
  rewardImgCandidates,
  rewardToken,
  redeemTokenId,
  redeemAmount,
  rewardDeposit,
  maxRedeems,
  redeemFeeTez,
  showBatchExample,
  batchExampleQuantity,
  redeemCostQuantityOne,
  redeemCostQuantityFive,
  isLoadingFee,
  platformFee,
}: {
  campaignName: string;
  slugBase: string;
  projectedSlug: string | null;
  createdCampaignId: number | null;
  createdCampaignSlug: string | null;
  startTime: string;
  endTime: string;
  perAddressMax: number;
  creditsPerRedeem: number;
  burnCollectionName: string | null;
  burnContract: string;
  selectedBurnTokens: ObjktToken[];
  burnAmountByTokenId: Record<string, number>;
  rewardCollectionName: string | null;
  redeemContract: string;
  rewardImgCandidates: string[];
  rewardToken: ObjktToken | null;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  maxRedeems: number;
  redeemFeeTez: number;
  showBatchExample: boolean;
  batchExampleQuantity: number;
  redeemCostQuantityOne: { usesDefaultFee: boolean; totalMutez: number };
  redeemCostQuantityFive: { usesDefaultFee: boolean; totalMutez: number };
  isLoadingFee: boolean;
  platformFee: number | null;
}) {
  const { openId } = useWizardAccordion();

  return (
    <div className="flex flex-col">
      {createdCampaignSlug && (
        <WizardHighlightSection active={openId === 'created'} label="Campaign link">
          <CampaignCreatedLink slug={createdCampaignSlug} />
        </WizardHighlightSection>
      )}
      <WizardHighlightSection active={openId === 'identity'} label="Identity">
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
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'limits'} label="Time & limits">
            <p className={LCD_HINT_TEXT}>
              Start: <span className="text-[#65ff63]">{startTime || 'None'}</span> · End:{' '}
              <span className="text-[#65ff63]">{endTime || 'None'}</span>
            </p>
            <p className={LCD_HINT_TEXT}>
              Per address: <span className="text-[#65ff63]">{perAddressMax === 0 ? 'Unlimited' : perAddressMax}</span> ·
              Credits/redeem: <span className="text-[#65ff63]">{creditsPerRedeem}</span>
            </p>
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'burn'} label="Burn">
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
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'reward'} label="Reward">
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
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'terms'} label="Reward terms">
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
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'fee'} label="Platform fee">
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
      </WizardHighlightSection>
    </div>
  );
}
