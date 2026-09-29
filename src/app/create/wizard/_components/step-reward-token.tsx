"use client";

import { TokenCard, SectionLoader } from '@/components/forms/shared-cards';
import { StepHeader, DetailsHelp } from './step-layout';
import { LCD_HINT_TEXT, LCD_INPUT } from '@/lib/lcd-chrome';
import { formatTez } from '@/lib/format-tez';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import type { ObjktToken } from '@/lib/objkt';

interface StepRewardTokenProps {
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  creditsPerRedeem: number;
  rewardDeposit: number;
  redeemFeeTez: number;
  redeemFeeDefaultTez: number | null;
  redeemPlatformSurchargePerThousand: number | null;
  redeemTokens: ObjktToken[];
  isLoadingRedeemTokens: boolean;
  collectionEmpty?: boolean;
  errorMessage?: string | null;
  disabledTokenIds?: string[];
  onSelectRedeemToken: (token: ObjktToken) => void;
  onSetRedeemAmount: (amount: number) => void;
  onSetCreditsPerRedeem: (val: number) => void;
  onSetRewardDeposit: (deposit: number) => void;
  onSetRedeemFeeTez: (val: number) => void;
  getUserQuantity: (contract: string, tokenId: string) => number | undefined;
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
  redeemTokens,
  isLoadingRedeemTokens,
  collectionEmpty = false,
  errorMessage,
  disabledTokenIds = [],
  onSelectRedeemToken,
  onSetRedeemAmount,
  onSetCreditsPerRedeem,
  onSetRewardDeposit,
  onSetRedeemFeeTez,
  getUserQuantity,
}: StepRewardTokenProps) {
  const isDisabled = (tokenId: string) => disabledTokenIds.includes(String(tokenId));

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
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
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

      {redeemAmount >= 1 && rewardDeposit >= redeemAmount && (
        <p className="text-sm text-[#65ff63]">
          Your campaign allows <strong>{Math.floor(rewardDeposit / redeemAmount)}</strong> redeems with this configuration.
        </p>
      )}

      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col text-sm" title="Creator-defined fee charged per redeemed unit (tez)">
          <span className="font-medium">Creator fee per unit (TEZ)</span>
          <input
            type="number"
            value={redeemFeeTez}
            onChange={e => onSetRedeemFeeTez(Number(e.target.value) || 0)}
            min={0}
            step={0.01}
            className={`mt-1 w-32 ${LCD_INPUT}`}
          />
          {redeemFeeTez <= 0 ? (
            redeemFeeDefaultTez != null && (
              <span className="mt-1 text-xs text-zinc-500">
                Collectors pay {formatTez(redeemFeeDefaultTez)} TEZ per transaction (platform default). You don&apos;t earn a cut.
              </span>
            )
          ) : (
            <span className="mt-1 text-xs text-zinc-500">
              Collector total appears in checkout/review and includes your per-unit fee
              {redeemPlatformSurchargePerThousand != null && redeemPlatformSurchargePerThousand > 0
                ? ` plus one ${redeemPlatformSurchargePerThousand / 10}% platform surcharge (capped by default fee)`
                : ''}
              .
            </span>
          )}
        </label>
        <label className="flex flex-col text-sm" title="Credits needed per redeem">
          <span className="font-medium">Credits per redeem</span>
          <input
            type="number"
            value={creditsPerRedeem}
            onChange={e => onSetCreditsPerRedeem(Math.max(1, Number(e.target.value) || 1))}
            min={1}
            className={`mt-1 w-32 ${LCD_INPUT}`}
          />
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
        <p><strong>Credits per redeem:</strong> How many credits the user spends for one redeem. <strong>Editions per redeem:</strong> How many editions the user receives each redeem (e.g. 1 = one NFT, 2 = two NFTs). <strong>Deposit:</strong> The total editions you lock in the factory as the reward pool. Each redeem deducts editions from this pool, so deposit must be ≥ editions per redeem. Example: 2 editions per redeem, deposit 100 → each redeem gives 2 NFTs; pool allows up to 50 redeems (100 ÷ 2). You must own enough editions.</p>
        <p><strong>Same collection:</strong> When burn and reward use the same collection, tokens selected for burn cannot be the reward — users burn those; they receive a different token. <strong>On submit:</strong> You approve the factory as <a href={WIZARD_LINKS.fa2} target="_blank" rel="noopener noreferrer">FA2</a> operator so it can transfer your reward tokens to redeemers.</p>
      </DetailsHelp>
    </div>
  );
}
