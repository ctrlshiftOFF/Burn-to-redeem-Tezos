"use client";

import { useId, useState, type ReactNode } from 'react';
import { QuantityStepper, TokenCard, SectionLoader, wizardTokenGridClass } from '@/components/forms/shared-cards';
import { DetailsHelp, StepConfigDropdown, StepHeader, WizardStepShell } from './step-layout';
import { LCD_BUTTON_SECONDARY, LCD_HINT_TEXT } from '@/lib/lcd-chrome';
import { formatTez, formatTezFromMutez, TEZ_SIGN, tezInputToMutez } from '@/lib/format-tez';
import { computeRedeemAmountBreakdown } from '@/lib/factory';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import { formatCount, getCustomRedeemFeeError } from '../_lib/wizard-validation';
import type { ObjktToken } from '@/lib/objkt';

interface RedeemFeeSplit {
  community: number;
  creator: number;
  platform: number;
}

interface StepRewardTokenProps {
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  creditsPerRedeem: number;
  rewardDeposit: number;
  redeemFeeTez: number;
  redeemFeeDefaultTez: number | null;
  redeemPlatformSurchargePerThousand: number | null;
  redeemMinFeeCommunityPerThousand: number | null;
  redeemFeeSplit: RedeemFeeSplit | null;
  redeemTokens: ObjktToken[];
  isLoadingRedeemTokens: boolean;
  collectionEmpty?: boolean;
  log?: ReactNode;
  actions?: ReactNode;
  disabledTokenIds?: string[];
  onSelectRedeemToken: (token: ObjktToken) => void;
  onSetRedeemAmount: (amount: number) => void;
  onSetCreditsPerRedeem: (val: number) => void;
  onSetRewardDeposit: (deposit: number) => void;
  onSetRedeemFeeTez: (val: number) => void;
  getUserQuantity: (contract: string, tokenId: string) => number | undefined;
}

function perThousandToPercent(perThousand: number): number {
  return perThousand / 10;
}

interface DefaultFeeBreakdown {
  kind: 'default';
  collectorTez: string;
  youEarnTez: string;
  communityPct: number;
  platformPct: number;
  communityTez: string;
  platformTez: string;
}

interface CustomFeeBreakdown {
  kind: 'custom';
  collectorTez: string;
  youEarnTez: string;
  feeTez: string;
  surchargeTez: string;
  creatorPct: number;
  communityPct: number;
  platformPct: number;
  surchargePct: number;
  defaultCapTez: string;
  creatorTez: string;
  communityTez: string;
  platformShareTez: string;
  uncappedSurchargeTez: string;
  isSurchargeCapped: boolean;
  platformTotalTez: string;
}

type FeeBreakdown = DefaultFeeBreakdown | CustomFeeBreakdown;

function formatSharePct(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(1).replace(/\.0$/, '');
}

function SplitLine({ label, amount }: { label: string; amount: string }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span>{label}</span>
      <span className="shrink-0 tabular-nums text-zinc-300">{amount} {TEZ_SIGN}</span>
    </p>
  );
}

function FeeEarnLine({ breakdown }: { breakdown: FeeBreakdown }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div>
      <p className="text-xs text-zinc-400">
        You earn{' '}
        <strong className="text-zinc-300">{breakdown.youEarnTez} {TEZ_SIGN}</strong>
        {' '}per redeem.
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(current => !current)}
          className="ml-1.5 text-[#65ff63] hover:opacity-90"
        >
          (?)
        </button>
      </p>
      {open ? (
        <div id={panelId} className="mt-2 space-y-1 border-t border-[#65ff63]/15 pt-2 text-xs text-zinc-400">
          {breakdown.kind === 'default' ? (
            <>
              <p className="text-zinc-500">Share of the default fee</p>
              <SplitLine label="Creator (0%)" amount={breakdown.youEarnTez} />
              <SplitLine label={`Community (${formatSharePct(breakdown.communityPct)}%)`} amount={breakdown.communityTez} />
              <SplitLine label={`Platform (${formatSharePct(breakdown.platformPct)}%)`} amount={breakdown.platformTez} />
            </>
          ) : (
            <>
              <p className="text-zinc-500">Share of your fee ({breakdown.feeTez} {TEZ_SIGN})</p>
              <SplitLine label={`Creator (${formatSharePct(breakdown.creatorPct)}%)`} amount={breakdown.creatorTez} />
              <SplitLine label={`Community (${formatSharePct(breakdown.communityPct)}%)`} amount={breakdown.communityTez} />
              <SplitLine label={`Platform fee (${formatSharePct(breakdown.platformPct)}%)`} amount={breakdown.platformShareTez} />
              <SplitLine
                label={`Surcharge (${formatSharePct(breakdown.surchargePct)}% of fee, cap ${breakdown.defaultCapTez})`}
                amount={breakdown.surchargeTez}
              />
              {breakdown.isSurchargeCapped ? (
                <p className="text-zinc-500">Uncapped {breakdown.uncappedSurchargeTez} {TEZ_SIGN}</p>
              ) : null}
              <SplitLine label="Platform total" amount={breakdown.platformTotalTez} />
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function StepRewardToken({
  redeemContract,
  redeemTokenId,
  redeemAmount,
  creditsPerRedeem,
  rewardDeposit,
  redeemFeeTez,
  redeemFeeDefaultTez,
  redeemPlatformSurchargePerThousand,
  redeemMinFeeCommunityPerThousand,
  redeemFeeSplit,
  redeemTokens,
  isLoadingRedeemTokens,
  collectionEmpty = false,
  log,
  actions,
  disabledTokenIds = [],
  onSelectRedeemToken,
  onSetRedeemAmount,
  onSetCreditsPerRedeem,
  onSetRewardDeposit,
  onSetRedeemFeeTez,
  getUserQuantity,
}: StepRewardTokenProps) {
  const isDisabled = (tokenId: string) => disabledTokenIds.includes(String(tokenId));
  const [customFeeOpen, setCustomFeeOpen] = useState(() => redeemFeeTez > 0);
  const usesDefaultFee = !customFeeOpen;
  const defaultFeeTez = redeemFeeDefaultTez != null ? Math.max(0, redeemFeeDefaultTez) : null;
  const defaultFeeLabel = defaultFeeTez != null ? formatTez(defaultFeeTez) : '...';
  const creatorFeeSummary = usesDefaultFee
    ? (defaultFeeTez == null ? 'Default · …' : `Default · collector pays ${defaultFeeLabel} ${TEZ_SIGN}`)
    : `Custom · ${formatTez(redeemFeeTez)} ${TEZ_SIGN}`;
  const selectedReward = redeemTokens.find(token => token.tokenId === redeemTokenId);
  const rewardTokenSummary = selectedReward?.name || (redeemTokenId ? `#${redeemTokenId}` : 'Not selected');
  const customFeeError = !usesDefaultFee
    ? getCustomRedeemFeeError(redeemFeeTez > 0 ? redeemFeeTez : null, defaultFeeTez)
    : null;

  function enableDefaultFeeMode() {
    setCustomFeeOpen(false);
    onSetRedeemFeeTez(0);
  }

  function enableCustomFeeMode() {
    if (customFeeOpen) return;
    const nextValue = defaultFeeTez != null && defaultFeeTez > 0 ? defaultFeeTez : 0.01;
    setCustomFeeOpen(true);
    onSetRedeemFeeTez(nextValue);
  }

  const feeBreakdown: FeeBreakdown | null = (() => {
    if (usesDefaultFee) {
      if (redeemFeeDefaultTez == null || redeemMinFeeCommunityPerThousand == null) return null;
      const defaultMutez = tezInputToMutez(redeemFeeDefaultTez);
      const communityPct = perThousandToPercent(redeemMinFeeCommunityPerThousand);
      const platformPct = perThousandToPercent(1000 - redeemMinFeeCommunityPerThousand);
      const toCommunity = Math.floor(
        (defaultMutez * redeemMinFeeCommunityPerThousand) / 1000,
      );
      return {
        kind: 'default',
        collectorTez: formatTez(redeemFeeDefaultTez),
        youEarnTez: '0',
        communityPct,
        platformPct,
        communityTez: formatTezFromMutez(toCommunity),
        platformTez: formatTezFromMutez(defaultMutez - toCommunity),
      };
    }

    if (
      redeemFeeSplit == null ||
      redeemPlatformSurchargePerThousand == null ||
      redeemFeeDefaultTez == null
    ) {
      return null;
    }

    const { creator, community, platform } = redeemFeeSplit;
    const defaultMutez = tezInputToMutez(redeemFeeDefaultTez);
    const breakdown = computeRedeemAmountBreakdown({
      creatorFeeMutez: tezInputToMutez(redeemFeeTez),
      quantity: 1,
      defaultFeeMutez: defaultMutez,
      platformSurchargePerThousand: redeemPlatformSurchargePerThousand,
    });
    const feeMutez = breakdown.creatorFeeTotalMutez;
    const surchargeMutez = breakdown.platformSurchargeMutez;
    const uncappedSurchargeMutez = Math.floor(
      (feeMutez * redeemPlatformSurchargePerThousand) / 1000,
    );
    const toCreator = Math.floor((feeMutez * creator) / 1000);
    const toCommunity = Math.floor((feeMutez * community) / 1000);
    const toPlatformShare = Math.floor((feeMutez * platform) / 1000);
    const remainder = feeMutez - (toCreator + toCommunity + toPlatformShare);
    const toPlatformFromFee = toPlatformShare + remainder;

    return {
      kind: 'custom',
      collectorTez: formatTezFromMutez(breakdown.totalMutez),
      youEarnTez: formatTezFromMutez(toCreator),
      feeTez: formatTezFromMutez(feeMutez),
      surchargeTez: formatTezFromMutez(surchargeMutez),
      creatorPct: perThousandToPercent(creator),
      communityPct: perThousandToPercent(community),
      platformPct: perThousandToPercent(platform),
      surchargePct: perThousandToPercent(redeemPlatformSurchargePerThousand),
      defaultCapTez: formatTez(redeemFeeDefaultTez),
      creatorTez: formatTezFromMutez(toCreator),
      communityTez: formatTezFromMutez(toCommunity),
      platformShareTez: formatTezFromMutez(toPlatformFromFee),
      uncappedSurchargeTez: formatTezFromMutez(uncappedSurchargeMutez),
      isSurchargeCapped: surchargeMutez < uncappedSurchargeMutez,
      platformTotalTez: formatTezFromMutez(toPlatformFromFee + surchargeMutez),
    };
  })();

  function renderTokenList() {
    return (
    <>
      {isLoadingRedeemTokens && <SectionLoader text="Loading tokens..." />}
      {!isLoadingRedeemTokens && !redeemContract && (
        <p className={LCD_HINT_TEXT}>Select a reward collection first.</p>
      )}
      {!isLoadingRedeemTokens && redeemContract && collectionEmpty && (
        <p className={LCD_HINT_TEXT}>
          This collection has no tokens yet. Mint tokens in this contract or choose another collection.
        </p>
      )}
      {!isLoadingRedeemTokens && redeemContract && !collectionEmpty && redeemTokens.length === 0 && (
        <p className={LCD_HINT_TEXT}>No tokens you own in this collection.</p>
      )}
      {!isLoadingRedeemTokens && redeemTokens.length > 0 && (
        <div className={`min-w-0 ${wizardTokenGridClass(redeemTokens.length)}`}>
          {redeemTokens.map(token => (
            <TokenCard
              key={token.pk}
              token={token}
              isSelected={redeemTokenId === token.tokenId}
              onSelect={() => onSelectRedeemToken(token)}
              userQuantity={getUserQuantity(redeemContract, token.tokenId)}
              disabled={isDisabled(token.tokenId)}
              disabledReason={isDisabled(token.tokenId) ? 'Burn token' : undefined}
              rewardDeposit={redeemTokenId ? rewardDeposit : undefined}
              onRewardDepositChange={redeemTokenId ? onSetRewardDeposit : undefined}
              redeemAmount={redeemAmount}
            />
          ))}
        </div>
      )}
    </>
    );
  }

  function configRows(parentId: string | null) {
    return (
      <>
            <StepConfigDropdown
              id="fee"
              parentId={parentId}
              leading={parentId == null}
              label="Redeem fee"
              summary={creatorFeeSummary}
              defaultOpen={!!customFeeError}
              attention={!!customFeeError}
            >
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={enableDefaultFeeMode}
                    className={`${LCD_BUTTON_SECONDARY} px-3 py-1.5 ${usesDefaultFee ? 'border-[#65ff63]/60 bg-[#65ff63]/10 text-[#65ff63]' : ''}`}
                  >
                    Default (0)
                  </button>
                  <button
                    type="button"
                    onClick={enableCustomFeeMode}
                    className={`${LCD_BUTTON_SECONDARY} px-3 py-1.5 ${!usesDefaultFee ? 'border-[#65ff63]/60 bg-[#65ff63]/10 text-[#65ff63]' : ''}`}
                  >
                    Custom
                  </button>
                </div>
                {!usesDefaultFee && (
                  <>
                    <QuantityStepper
                      value={redeemFeeTez > 0 ? redeemFeeTez : (defaultFeeTez ?? 0.01)}
                      min={defaultFeeTez != null && defaultFeeTez > 0 ? defaultFeeTez : 0.01}
                      step={0.01}
                      onChange={onSetRedeemFeeTez}
                      inputLabel="Redeem fee"
                      align="start"
                    />
                    <p className="text-xs text-zinc-500">
                      Minimum: {defaultFeeLabel} {TEZ_SIGN}.
                    </p>
                  </>
                )}
                {customFeeError && (
                  <p className="font-mono text-[11px] leading-[14px] text-amber-400 xl:hidden">{customFeeError}</p>
                )}
                {feeBreakdown == null ? (
                  <p className="text-xs text-zinc-500">Loading fee…</p>
                ) : (
                  <>
                    <p className="text-xs text-zinc-400">
                      Collector pays{' '}
                      <strong className="text-zinc-300">{feeBreakdown.collectorTez} {TEZ_SIGN}</strong>
                      {' '}per redeem.
                    </p>
                    <FeeEarnLine breakdown={feeBreakdown} />
                  </>
                )}
              </div>
            </StepConfigDropdown>

            <StepConfigDropdown
              id="credits"
              parentId={parentId}
              label="Credits per redeem"
              summary={formatCount(creditsPerRedeem, 'credit', 'credits')}
            >
              <QuantityStepper
                value={creditsPerRedeem}
                min={1}
                onChange={onSetCreditsPerRedeem}
                inputLabel="Credits per redeem"
                align="start"
              />
            </StepConfigDropdown>

            <StepConfigDropdown
              id="editions"
              parentId={parentId}
              label="Editions per redeem"
              summary={formatCount(redeemAmount, 'edition', 'editions')}
            >
              <QuantityStepper
                value={redeemAmount}
                min={1}
                onChange={onSetRedeemAmount}
                inputLabel="Editions per redeem"
                align="start"
              />
            </StepConfigDropdown>
      </>
    );
  }

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Select Reward Token"
            description="Pick the reward. One redeem spends credits and pays the fee below."
          />
          <div className="xl:hidden">
            <StepConfigDropdown
              id="reward-select"
              leading
              label="Selection status"
              summary={rewardTokenSummary}
              defaultOpen={!redeemTokenId || !!customFeeError}
            >
              {renderTokenList()}
              {configRows('reward-select')}
            </StepConfigDropdown>
          </div>
          <div className="hidden min-w-0 flex-col xl:flex">
            {configRows(null)}
          </div>
        </>
      }
      center={renderTokenList()}
      right={log}
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p>
            <strong>Credits:</strong> Virtual balance users earn by burning tokens (Step 3) and spend to redeem rewards.
          </p>
          <p>
            <strong>Credits per redeem:</strong> How many credits one redeem costs.
            More credits per redeem encourages more burns before a reward.
          </p>
          <p>
            <strong>Editions per redeem:</strong> How many editions the user receives each redeem
            (e.g. 1 = one NFT, 2 = two NFTs).
          </p>
          <p>
            <strong>Deposit:</strong> The total editions you lock in the factory as the reward pool.
            Each redeem deducts editions from this pool, so deposit must be ≥ editions per redeem.
            Example: 2 editions per redeem, deposit 100 → each redeem gives 2 NFTs; pool allows up to 50 redeems (100 ÷ 2).
            You must own enough editions.
          </p>
          <p>
            <strong>Same collection:</strong> When burn and reward use the same collection, tokens selected for burn cannot be the reward — users burn those; they receive a different token.{' '}
            <strong>On submit:</strong> You approve the factory as{' '}
            <a href={WIZARD_LINKS.fa2} target="_blank" rel="noopener noreferrer">FA2</a>
            {' '}operator so it can transfer your reward tokens to redeemers.
          </p>
        </DetailsHelp>
      }
    />
  );
}
