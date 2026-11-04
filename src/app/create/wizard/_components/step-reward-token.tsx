"use client";

import { TokenCard, SectionLoader, wizardTokenGridClass } from '@/components/forms/shared-cards';
import { StepHeader, DetailsHelp } from './step-layout';
import { LCD_BUTTON_SECONDARY, LCD_HINT_TEXT, LCD_INPUT } from '@/lib/lcd-chrome';
import { formatTez, formatTezFromMutez, TEZ_SIGN, tezInputToMutez } from '@/lib/format-tez';
import { computeRedeemAmountBreakdown } from '@/lib/factory';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import {
  getRewardCapacityError,
  getRewardCapacityNotice,
  type RewardCapacity,
} from '../_lib/wizard-validation';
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
  errorMessage?: string | null;
  /** Null until burn supply and a reward token are both known. */
  rewardCapacity?: RewardCapacity | null;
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
  errorMessage,
  rewardCapacity = null,
  disabledTokenIds = [],
  onSelectRedeemToken,
  onSetRedeemAmount,
  onSetCreditsPerRedeem,
  onSetRewardDeposit,
  onSetRedeemFeeTez,
  getUserQuantity,
}: StepRewardTokenProps) {
  const isDisabled = (tokenId: string) => disabledTokenIds.includes(String(tokenId));
  const usesDefaultFee = redeemFeeTez <= 0;
  const defaultFeeTez = redeemFeeDefaultTez != null ? Math.max(0, redeemFeeDefaultTez) : null;
  const defaultFeeLabel = defaultFeeTez != null ? formatTez(defaultFeeTez) : '...';
  const customFeeError =
    !usesDefaultFee
    && defaultFeeTez != null
    && defaultFeeTez > 0
    && redeemFeeTez < defaultFeeTez
      ? `Custom fee must be at least ${defaultFeeLabel} ${TEZ_SIGN}, or 0 to use the default fee.`
      : null;
  const depositReady = redeemAmount >= 1 && rewardDeposit >= redeemAmount && rewardDeposit % redeemAmount === 0;
  const capacityError = rewardCapacity && depositReady ? getRewardCapacityError(rewardCapacity) : null;
  const capacityNotice = rewardCapacity && depositReady && !capacityError
    ? getRewardCapacityNotice(rewardCapacity)
    : null;

  function enableDefaultFeeMode() {
    onSetRedeemFeeTez(0);
  }

  function enableCustomFeeMode() {
    if (!usesDefaultFee) return;
    const nextValue = defaultFeeTez != null && defaultFeeTez > 0 ? defaultFeeTez : 0.01;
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

  return (
    <div className="flex flex-col gap-4">
      <StepHeader
        title="Select Reward Token"
        description="Pick the token users receive when redeeming. Set credits per redeem, editions per redeem, and deposit."
      />

      {isLoadingRedeemTokens && <SectionLoader text="Loading tokens..." />}
      {errorMessage && (
        <p className="text-sm text-amber-400 py-1">{errorMessage}</p>
      )}
      {!isLoadingRedeemTokens && redeemContract && (
        <>
          {collectionEmpty ? (
            <p className={LCD_HINT_TEXT}>
              This collection has no tokens yet. Mint tokens in this contract or choose another collection.
            </p>
          ) : redeemTokens.length === 0 ? (
            <p className={LCD_HINT_TEXT}>No tokens you own in this collection.</p>
          ) : (
            <div className={wizardTokenGridClass(redeemTokens.length)}>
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
      )}

      {redeemTokenId && (
        <p className={LCD_HINT_TEXT}>
          Selected: <span className="text-[#65ff63]">{redeemTokenId}</span>. Set deposit in the card above.
        </p>
      )}

      {capacityError ? (
        <p className="border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-sm text-amber-400">
          {capacityError}
        </p>
      ) : rewardCapacity && depositReady ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-[#65ff63]">
            Your campaign allows <strong>{rewardCapacity.redeemsByDeposit}</strong> redeems with this configuration.
          </p>
          {capacityNotice && (
            <p className="text-sm text-zinc-400">{capacityNotice}</p>
          )}
        </div>
      ) : redeemAmount >= 1 && rewardDeposit >= redeemAmount ? (
        <p className="text-sm text-[#65ff63]">
          Your campaign allows <strong>{Math.floor(rewardDeposit / redeemAmount)}</strong> redeems with this configuration.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-4">
        <div className="flex w-full min-w-0 flex-col text-sm sm:min-w-[16rem] sm:w-auto">
          <label className="flex flex-col gap-1" title={`Creator-defined fee charged per redeemed unit (${TEZ_SIGN})`}>
            <span className="font-medium">Creator fee per unit ({TEZ_SIGN})</span>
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
              <details className="relative">
                <summary className="cursor-pointer list-none text-xs text-[#65ff63] hover:opacity-90 [&::-webkit-details-marker]:hidden">
                  (?)
                </summary>
                <div className="mt-1 w-72 border border-[#65ff63]/25 bg-black/95 p-2 text-xs leading-relaxed text-zinc-400 sm:absolute sm:left-0 sm:z-20 sm:shadow-lg sm:backdrop-blur-sm">
                  Default (0) means the collector pays the platform default fee ({defaultFeeLabel} {TEZ_SIGN}) per redeem.
                  Creator earns 0 in this mode. Custom mode must be 0 or at least {defaultFeeLabel} {TEZ_SIGN}.
                </div>
              </details>
            </div>
            <input
              type="number"
              value={redeemFeeTez}
              onChange={e => onSetRedeemFeeTez(Number(e.target.value) || 0)}
              min={0}
              step={0.01}
              disabled={usesDefaultFee}
              className={`mt-1 w-32 ${LCD_INPUT} disabled:cursor-not-allowed disabled:opacity-60`}
            />
            <span className="text-xs text-zinc-500">
              Allowed values: 0 or at least {defaultFeeLabel} {TEZ_SIGN}.
            </span>
            {customFeeError && (
              <span className="text-xs text-amber-400">{customFeeError}</span>
            )}
          </label>
          {feeBreakdown == null ? (
            <p className="mt-1 text-xs text-zinc-500">Loading fee…</p>
          ) : (
            <div className="mt-1 w-full max-w-sm space-y-0.5 text-xs text-zinc-500">
              <p>
                Collector pays{' '}
                <strong className="text-zinc-300">{feeBreakdown.collectorTez} {TEZ_SIGN}</strong>
                {' '}per redeem
              </p>
              <details className="relative w-full">
                <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-1.5 [&::-webkit-details-marker]:hidden">
                  <span>
                    You earn{' '}
                    <strong className="text-zinc-300">{feeBreakdown.youEarnTez} {TEZ_SIGN}</strong>
                    {' '}per redeem
                  </span>
                  <span className="text-[#65ff63] hover:opacity-90" aria-hidden>(?)</span>
                </summary>
                <div className="mt-1 w-full border border-[#65ff63]/25 bg-black/95 p-3 text-xs leading-relaxed text-zinc-400 sm:absolute sm:left-0 sm:z-20 sm:max-w-sm sm:w-72 sm:shadow-lg sm:backdrop-blur-sm">
                  {feeBreakdown.kind === 'default' ? (
                    <div className="space-y-1.5">
                      <p>
                        Leave at 0 to charge the platform default ({feeBreakdown.collectorTez} {TEZ_SIGN} once per redeem).
                        You earn 0.
                      </p>
                      <p className="text-zinc-500">Share of default ({feeBreakdown.collectorTez} {TEZ_SIGN})</p>
                      <ul className="list-disc space-y-0.5 pl-4">
                        <li>Creator (0%) = 0 {TEZ_SIGN}</li>
                        <li>
                          Community ({feeBreakdown.communityPct}%) = {feeBreakdown.communityTez} {TEZ_SIGN}
                        </li>
                        <li>
                          Platform ({feeBreakdown.platformPct}%) = {feeBreakdown.platformTez} {TEZ_SIGN}
                        </li>
                      </ul>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <p>
                        Collector = {feeBreakdown.collectorTez} {TEZ_SIGN}
                        {' '}(your fee {feeBreakdown.feeTez} {TEZ_SIGN} + surcharge {feeBreakdown.surchargeTez} {TEZ_SIGN})
                      </p>
                      <p className="text-zinc-500">Share of your fee ({feeBreakdown.feeTez} {TEZ_SIGN})</p>
                      <ul className="list-disc space-y-0.5 pl-4">
                        <li>
                          Creator ({feeBreakdown.creatorPct}%) = {feeBreakdown.creatorTez} {TEZ_SIGN}
                        </li>
                        <li>
                          Community ({feeBreakdown.communityPct}%) = {feeBreakdown.communityTez} {TEZ_SIGN}
                        </li>
                        <li>
                          Platform fee share ({feeBreakdown.platformPct}%) = {feeBreakdown.platformShareTez} {TEZ_SIGN}
                        </li>
                      </ul>
                      <ul className="list-disc space-y-0.5 pl-4">
                        
                        <li>
                          Platform total = {feeBreakdown.platformTotalTez} {TEZ_SIGN}
                          {' '}({feeBreakdown.platformShareTez} {TEZ_SIGN} share + {feeBreakdown.surchargeTez} {TEZ_SIGN} surcharge)
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              </details>
            </div>
          )}
        </div>
        <label className="flex flex-col text-sm" title="Credits needed per redeem">
          <span className="font-medium">Credits per redeem</span>
          <input
            type="number"
            value={creditsPerRedeem}
            onChange={e => onSetCreditsPerRedeem(Math.max(1, Number(e.target.value) || 1))}
            min={1}
            className={`mt-1 w-32 ${LCD_INPUT}`}
          />
          <span className="mt-1 text-xs text-zinc-500">
            Credits are earned by burning (Step 3) and spent here. More credits per redeem encourages more burns.
          </span>
        </label>
        <label className="flex flex-col text-sm" title="Editions received per redeem">
          <span className="font-medium">Editions per redeem</span>
          <input
            type="number"
            value={redeemAmount}
            onChange={e => onSetRedeemAmount(Number(e.target.value) || 1)}
            min={1}
            className={`mt-1 w-32 ${LCD_INPUT}`}
          />
        </label>
      </div>

      <DetailsHelp>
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
    </div>
  );
}
