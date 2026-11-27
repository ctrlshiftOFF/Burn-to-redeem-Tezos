"use client";

import { useState, type ReactNode } from 'react';
import { MediaImage } from '@/components/ui/media-image';
import { DetailsHelp, StepConfigDropdown, StepHeader, useWizardAccordion, WizardHighlightSection, WizardPrompt, WizardStepShell } from './step-layout';
import { tokenImageCandidates, type ObjktToken } from '@/lib/objkt';
import { FACTORY_ADDRESS, computeRedeemAmountBreakdown } from '@/lib/factory';
import { formatDeployFeeLabel, formatTezAmount, formatTezLabelFromMutez } from '@/lib/format-tez';
import {
  LCD_BUTTON_SECONDARY,
  LCD_CHROME_LINK,
  LCD_HINT_TEXT,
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
    <div className={`${DASH_TILE} col-span-2 !h-auto min-h-[4.75rem] flex-row items-center gap-3`}>
      <div className="min-w-0 flex-1">
        <p className={DASH_LABEL}>Share link</p>
        <p className="truncate font-mono text-sm text-[#65ff63]" title={fullUrl}>{fullUrl}</p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className={`${LCD_BUTTON_SECONDARY} shrink-0 py-2`}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

const DASH_TILE = 'flex h-[4.75rem] min-w-0 flex-col justify-between border border-[#65ff63]/20 bg-black/40 px-3 py-2';
const DASH_LABEL = 'font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500';

function DashRows({ rows }: { rows: { label: string; value: ReactNode; wrap?: boolean }[] }) {
  return (
    <ul className="w-full border border-[#65ff63]/20 bg-black/40">
      {rows.map(row => (
        <li
          key={row.label}
          className="flex min-w-0 items-baseline gap-2 border-b border-[#65ff63]/15 px-3 py-1.5 last:border-b-0"
        >
          <span className={`${DASH_LABEL} shrink-0`}>{row.label}:</span>
          <span className={`min-w-0 font-mono text-sm text-[#65ff63] ${row.wrap ? 'break-all' : 'truncate'}`}>{row.value}</span>
        </li>
      ))}
    </ul>
  );
}

interface TokenCard {
  key: string;
  tokenId: string;
  editions?: number;
  candidates: string[];
  name?: string | null;
}

const FEATURED_TOKEN_COUNT = 3;

function tokenGalleryClass(count: number) {
  if (count > FEATURED_TOKEN_COUNT) return 'grid-cols-3 xl:grid-cols-10';
  return 'grid-cols-3 xl:grid-cols-6';
}

function TokenFeature({
  tokenId,
  editions,
  candidates,
  name,
}: {
  tokenId: string;
  editions?: number;
  candidates: string[];
  name?: string | null;
}) {
  const hasId = tokenId.length > 0;
  const caption = name?.trim() || (hasId ? `#${tokenId}` : 'No token');
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden border border-[#65ff63]/55 bg-black" title={caption}>
      <div className="aspect-square w-full bg-black">
        {candidates.length > 0 ? (
          <MediaImage candidates={candidates} alt={name ?? ''} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center font-mono text-[10px] text-zinc-500">
            {hasId ? `#${tokenId}` : '—'}
          </span>
        )}
      </div>
      <figcaption className="flex items-center justify-between gap-1 border-t border-[#65ff63]/35 px-1 py-0.5">
        <span className="truncate font-mono text-[10px] text-[#65ff63]">{caption}</span>
        {editions != null && (
          <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">{editions} ed</span>
        )}
      </figcaption>
    </figure>
  );
}

function TokenGallery({ items }: { items: TokenCard[] }) {
  const cards = items.length > 0 ? items : [{ key: 'empty', tokenId: '', candidates: [] }];
  return (
    <div className={`grid gap-1.5 ${tokenGalleryClass(items.length)}`}>
      {cards.map(item => (
        <TokenFeature
          key={item.key}
          tokenId={item.tokenId}
          editions={item.editions}
          candidates={item.candidates}
          name={item.name}
        />
      ))}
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
  burnTokenIds,
  burnAmountByTokenId,
  creditsPerRedeem,
  redeemTokenId,
  redeemAmount,
  rewardDeposit,
  redeemFeeTez,
  redeemFeeDefaultTez,
  redeemPlatformSurchargePerThousand,
  startTime,
  endTime,
  perAddressMax,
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
      ? formatDeployFeeLabel(platformFee)
      : 'Unavailable';

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Review & Create"
            description="Review your campaign. You will approve FA2 and pay the deploy fee to submit."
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
              >
                <CampaignCreatedLink slug={createdCampaignSlug} />
              </StepConfigDropdown>
            )}
            <StepConfigDropdown
              leading={!createdCampaignSlug}
              id="identity"
              label="Identity"
              summary={campaignName || 'Unset'}
              body="detached"
              defaultOpen={defaultSectionId === 'identity'}
              attention={identityAttention}
            >
              <DashRows
                rows={[
                  { label: 'Name', value: campaignName || '—' },
                  { label: 'Slug', value: slugBase || '—' },
                  { label: 'URL', value: `/burn/${projectedSlug ?? `${slugBase || '…'}-id{N}`}` },
                  ...(createdCampaignId != null ? [{ label: 'Campaign id', value: `#${createdCampaignId}` }] : []),
                ]}
              />
            </StepConfigDropdown>
            <StepConfigDropdown
              id="limits"
              label="Time & limits"
              summary={limitsSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'limits'}
              attention={limitsAttention}
            >
              <DashRows
                rows={[
                  { label: 'Start', value: startTime || 'None' },
                  { label: 'End', value: endTime || 'None' },
                  { label: 'Per address', value: perAddressMax === 0 ? 'Unlimited' : perAddressMax },
                  { label: 'Credits', value: creditsPerRedeem },
                ]}
              />
            </StepConfigDropdown>
            <StepConfigDropdown
              id="burn"
              label="Burn"
              summary={burnSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'burn'}
              attention={burnAttention}
            >
              <TokenGallery items={selectedBurnTokens.slice(0, 20).map(token => ({
                key: String(token.pk),
                tokenId: token.tokenId,
                editions: burnAmountByTokenId[token.tokenId] ?? 1,
                candidates: tokenImageCandidates(token),
                name: token.name,
              }))} />
            </StepConfigDropdown>
            <StepConfigDropdown
              id="reward"
              label="Reward"
              summary={rewardSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'reward'}
              attention={rewardAttention}
            >
              <TokenGallery items={redeemTokenId ? [{
                key: redeemTokenId,
                tokenId: redeemTokenId,
                candidates: rewardImgCandidates,
                name: rewardToken?.name,
              }] : []} />
            </StepConfigDropdown>
            <StepConfigDropdown
              id="terms"
              label="Reward terms"
              summary={termsSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'terms'}
              attention={termsAttention}
            >
              <DashRows
                rows={[
                  { label: 'Editions', value: redeemAmount },
                  { label: 'Deposit', value: rewardDeposit },
                  { label: 'Redeems', value: maxRedeems },
                ]}
              />
            </StepConfigDropdown>
            <StepConfigDropdown
              id="fee"
              label="Deploy fee"
              summary={feeSummary}
              body="detached"
              defaultOpen={defaultSectionId === 'fee'}
            >
              <p className="break-all font-mono text-xs text-[#65ff63]">{FACTORY_ADDRESS || '—'}</p>
            </StepConfigDropdown>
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
          selectedBurnTokens={selectedBurnTokens}
          burnAmountByTokenId={burnAmountByTokenId}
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
              'Preview the page, then create and pay the deploy fee.',
            ]}
          />
        )
      }
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p>On submit, the factory will request two things: (1) <strong>FA2 operator approval</strong> — you allow the factory to transfer your reward token on your behalf (needed so it can send rewards to redeemers); (2) <strong>Deploy fee</strong> — a one‑time tez payment to deploy/activate the campaign. {WIZARD_LINKS.getFactoryExplorerUrl() ? (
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
  selectedBurnTokens,
  burnAmountByTokenId,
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
  selectedBurnTokens: ObjktToken[];
  burnAmountByTokenId: Record<string, number>;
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
  const projectedPath = `/burn/${projectedSlug ?? `${slugBase || '…'}-id{N}`}`;
  const youEarn = redeemCostQuantityOne.usesDefaultFee
    ? 'None'
    : formatTezAmount(redeemFeeTez);
  const platformFeeValue = isLoadingFee
    ? 'Loading…'
    : platformFee !== null
      ? formatDeployFeeLabel(platformFee)
      : 'Unavailable';
  const burnCards: TokenCard[] = selectedBurnTokens.slice(0, 20).map(token => ({
    key: String(token.pk),
    tokenId: token.tokenId,
    editions: burnAmountByTokenId[token.tokenId] ?? 1,
    candidates: tokenImageCandidates(token),
    name: token.name,
  }));
  const rewardCards: TokenCard[] = redeemTokenId
    ? [{
        key: redeemTokenId,
        tokenId: redeemTokenId,
        candidates: rewardImgCandidates,
        name: rewardToken?.name,
      }]
    : [];

  return (
    <div className="flex flex-col gap-2">
      {createdCampaignSlug && (
        <WizardHighlightSection active={openId === 'created'} label="Campaign link">
          <CampaignCreatedLink slug={createdCampaignSlug} />
        </WizardHighlightSection>
      )}
      <WizardHighlightSection active={openId === 'identity'} label="Identity">
        <DashRows
          rows={[
            { label: 'Name', value: campaignName || '—' },
            { label: 'Slug', value: slugBase || '—' },
            { label: 'URL', value: projectedPath },
            ...(createdCampaignId != null ? [{ label: 'Campaign id', value: `#${createdCampaignId}` }] : []),
          ]}
        />
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'limits'} label="Time & limits">
        <DashRows
          rows={[
            { label: 'Start', value: startTime || 'None' },
            { label: 'End', value: endTime || 'None' },
            { label: 'Per address', value: perAddressMax === 0 ? 'Unlimited' : perAddressMax },
            { label: 'Credits', value: creditsPerRedeem },
          ]}
        />
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'burn'} label="Burn">
        <TokenGallery items={burnCards} />
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'reward'} label="Reward">
        <TokenGallery items={rewardCards} />
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'terms'} label="Reward terms">
        <ul className="flex flex-col border border-[#65ff63]/20 bg-black/40">
          {[
            { label: 'Editions', value: redeemAmount },
            { label: 'Deposit', value: rewardDeposit },
            { label: 'Redeems', value: maxRedeems },
            { label: 'You earn', value: youEarn },
            { label: 'Collector pays', value: formatTezLabelFromMutez(redeemCostQuantityOne.totalMutez) },
            ...(showBatchExample
              ? [{
                  label: `Collector ×${batchExampleQuantity}`,
                  value: formatTezLabelFromMutez(redeemCostQuantityFive.totalMutez),
                }]
              : []),
          ].map(row => (
            <li
              key={row.label}
              className="flex items-baseline justify-between gap-3 border-b border-[#65ff63]/15 px-3 py-1.5 last:border-b-0"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">{row.label}</span>
              <span className="truncate font-mono text-sm text-[#65ff63]">{row.value}</span>
            </li>
          ))}
        </ul>
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'fee'} label="Deploy fee" value={platformFeeValue}>
        <DashRows
          rows={[{
            label: 'Factory',
            wrap: true,
            value: FACTORY_ADDRESS && WIZARD_LINKS.getFactoryExplorerUrl() ? (
              <a
                href={WIZARD_LINKS.getFactoryExplorerUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className={`${LCD_CHROME_LINK} text-[#65ff63]`}
              >
                {FACTORY_ADDRESS}
              </a>
            ) : (
              FACTORY_ADDRESS || '—'
            ),
          }]}
        />
      </WizardHighlightSection>
    </div>
  );
}
