"use client";

import { TokenCard, SectionLoader } from '@/components/forms/shared-cards';
import type { ObjktToken } from '@/lib/objkt';

interface StepRewardTokenProps {
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  redeemTokens: ObjktToken[];
  isLoadingRedeemTokens: boolean;
  /** Token IDs that cannot be selected as reward (e.g. already used for burn when same contract). */
  disabledTokenIds?: string[];
  onSelectRedeemToken: (token: ObjktToken) => void;
  onSetRedeemAmount: (amount: number) => void;
  onSetRewardDeposit: (deposit: number) => void;
  getUserQuantity: (contract: string, tokenId: string) => number | undefined;
}

export function StepRewardToken({
  redeemContract,
  redeemTokenId,
  redeemAmount,
  rewardDeposit,
  redeemTokens,
  isLoadingRedeemTokens,
  disabledTokenIds = [],
  onSelectRedeemToken,
  onSetRedeemAmount,
  onSetRewardDeposit,
  getUserQuantity,
}: StepRewardTokenProps) {
  const isDisabled = (tokenId: string) => disabledTokenIds.includes(String(tokenId));
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Select Reward Token</h2>
      <p className="text-sm text-[#3d9b3d]">
        Pick the reward token and set quantity per redeem and total deposit (editions).
      </p>

      {/* Token grid */}
      {isLoadingRedeemTokens && <SectionLoader text="Loading tokens..." />}
      {!isLoadingRedeemTokens && redeemContract && (
        <>
          {redeemTokens.length === 0 ? (
            <p className="text-xs text-[#2d7a2d]">No tokens you own in this collection.</p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-[40vh] overflow-y-auto pr-1">
              {redeemTokens.map(token => (
                <TokenCard
                  key={token.pk}
                  token={token}
                  isSelected={redeemTokenId === token.tokenId}
                  onSelect={() => onSelectRedeemToken(token)}
                  userQuantity={getUserQuantity(redeemContract, token.tokenId)}
                  disabled={isDisabled(token.tokenId)}
                  disabledReason={isDisabled(token.tokenId) ? 'Burn token' : undefined}
                />
              ))}
            </div>
          )}
        </>
      )}

      {redeemTokenId && (
        <p className="text-xs text-[#3d9b3d]">
          Token ID: <span className="text-[#65ff63]">{redeemTokenId}</span>
        </p>
      )}

      {/* Amount per reward */}
      <label className="flex flex-col text-sm" title="Reward tokens given per redeem">
        Amount per reward
        <span className="text-xs text-[#2d7a2d] font-normal">
          Reward tokens given per redeem (e.g. 1 = one NFT per burn)
        </span>
        <input
          type="number"
          value={redeemAmount}
          onChange={e => onSetRedeemAmount(Number(e.target.value) || 1)}
          min={1}
          className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
        />
      </label>

      {/* Reward deposit */}
      <label className="flex flex-col text-sm" title="Total reward tokens to deposit">
        Reward deposit
        <span className="text-xs text-[#2d7a2d] font-normal">
          Total reward tokens to deposit (must be &ge; amount per reward). E.g. deposit 10 tokens with amount 1 = 10 redeems possible.
        </span>
        <input
          type="number"
          value={rewardDeposit}
          onChange={e => onSetRewardDeposit(Number(e.target.value) || 1)}
          min={redeemAmount || 1}
          className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
        />
      </label>
    </div>
  );
}
