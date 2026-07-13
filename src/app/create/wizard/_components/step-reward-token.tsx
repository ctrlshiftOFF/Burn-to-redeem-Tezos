"use client";

import { TokenCard, SectionLoader } from '@/components/forms/shared-cards';
import { StepHeader, DetailsHelp } from './step-layout';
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
            <p className="text-sm text-[#2d7a2d]">
              This collection has no tokens yet. Mint tokens in this contract or choose another collection.
            </p>
          ) : redeemTokens.length === 0 ? (
            <p className="text-sm text-[#2d7a2d]">No tokens you own in this collection.</p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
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
        <p className="text-xs text-[#3d9b3d]">
          Selected: <span className="text-[#65ff63]">{redeemTokenId}</span>. Set deposit in the card above.
        </p>
      )}

      {redeemAmount >= 1 && rewardDeposit >= redeemAmount && (
        <p className="text-sm text-[#65ff63]">
          Your campaign allows <strong>{Math.floor(rewardDeposit / redeemAmount)}</strong> redeems with this configuration.
        </p>
      )}

      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col text-sm" title="Fee users pay per redeem (tez)">
          <span className="font-medium">Redeem fee (TEZ)</span>
          <input
            type="number"
            value={redeemFeeTez}
            onChange={e => onSetRedeemFeeTez(Number(e.target.value) || 0)}
            min={0}
            step={0.01}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
          />
          {redeemFeeDefaultTez != null && redeemFeeDefaultTez > 0 && (
            <span className="text-xs text-[#3d9b3d] mt-1">
              0 = platform min ({formatTez(redeemFeeDefaultTez)} TEZ); creator gets no split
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
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
          />
        </label>
        <label className="flex flex-col text-sm" title="Editions received per redeem">
          <span className="font-medium">Editions per redeem</span>
          <input
            type="number"
            value={redeemAmount}
            onChange={e => onSetRedeemAmount(Number(e.target.value) || 1)}
            min={1}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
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
