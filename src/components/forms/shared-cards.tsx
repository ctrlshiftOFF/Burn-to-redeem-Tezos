"use client";

import { MediaImage } from '@/components/ui/media-image';
import {
  tokenImageCandidates,
  type ObjktCollection,
  type ObjktToken,
} from '@/lib/objkt';

export function CollectionCard({
  collection,
  isSelected,
  onSelect,
}: {
  collection: ObjktCollection;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const imgCandidates = [collection.logo, collection.previewUri].filter(
    (u): u is string => !!u,
  );
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex items-center gap-3 p-3 border transition-all text-left w-full ${
        isSelected
          ? 'border-[#65ff63]/60 bg-[#65ff63]/10'
          : 'border-[#65ff63]/20 bg-black/40 hover:border-[#65ff63]/45'
      }`}
    >
      <div className="shrink-0 w-12 h-12 overflow-hidden bg-black/40 border border-[#65ff63]/15 flex items-center justify-center">
        {imgCandidates.length > 0 ? (
          <MediaImage candidates={imgCandidates} alt={collection.name ?? ''} className="object-cover w-full h-full" />
        ) : (
          <span className="text-xs text-zinc-500">FA2</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate">{collection.name ?? 'Unnamed'}</p>
        <p className="text-xs text-zinc-400 truncate">{collection.contract}</p>
        <p className="text-xs text-zinc-500 mt-0.5">{collection.items} items · {collection.editions} editions</p>
      </div>
      {isSelected && <span className="text-[#65ff63] text-lg shrink-0">&#10003;</span>}
    </button>
  );
}

export function TokenCard({
  token,
  isSelected,
  onSelect,
  userQuantity,
  burnAmount,
  onBurnAmountChange,
  rewardDeposit,
  onRewardDepositChange,
  redeemAmount,
  disabled,
  disabledReason,
}: {
  token: ObjktToken;
  isSelected: boolean;
  onSelect: () => void;
  userQuantity?: number;
  burnAmount?: number;
  onBurnAmountChange?: (value: number) => void;
  /** Reward token mode: deposit input when selected. */
  rewardDeposit?: number;
  onRewardDepositChange?: (value: number) => void;
  /** Min value for reward deposit (editions per redeem). */
  redeemAmount?: number;
  /** When true, card is shown but not selectable (e.g. token is used for burn). */
  disabled?: boolean;
  /** Short label when disabled (e.g. "Burn token"). */
  disabledReason?: string;
}) {
  const imgCandidates = tokenImageCandidates(token);
  const showAmountInput = burnAmount != null && onBurnAmountChange != null && !disabled;
  const showRewardDeposit = rewardDeposit != null && onRewardDepositChange != null && !disabled && isSelected;
  const Wrapper = disabled ? 'div' : 'button';
  return (
    <Wrapper
      type={disabled ? undefined : 'button'}
      onClick={disabled ? undefined : onSelect}
      className={`flex w-full flex-col items-center p-2 border transition-all ${
        disabled
          ? 'border-[#65ff63]/15 bg-black/25 opacity-60 cursor-not-allowed'
          : isSelected
            ? 'border-[#65ff63]/60 bg-[#65ff63]/10'
            : 'border-[#65ff63]/20 bg-black/35 hover:border-[#65ff63]/45'
      }`}
    >
      <div className="mb-1 flex aspect-square w-full items-center justify-center overflow-hidden border border-[#65ff63]/15 bg-black/40 sm:aspect-auto sm:h-20 sm:w-20">
        {imgCandidates.length > 0 ? (
          <MediaImage candidates={imgCandidates} alt={token.name ?? `#${token.tokenId}`} className="object-cover w-full h-full" />
        ) : (
          <span className="text-xs text-zinc-500 sm:text-[10px]">#{token.tokenId}</span>
        )}
      </div>
      <p className="w-full truncate text-center text-xs sm:text-[10px]">
        {token.name ?? `#${token.tokenId}`}
      </p>
      <p className="text-[11px] text-zinc-500 sm:text-[9px]">
        {token.availableEditions} ed.{userQuantity != null ? ` · you: ${userQuantity}` : ''}
      </p>
      {disabled && disabledReason && (
        <span className="mt-0.5 text-[11px] text-zinc-600 sm:text-[9px]">{disabledReason}</span>
      )}
      {!disabled && isSelected && (
        <div className="mt-0.5 flex flex-col items-center gap-0.5" onClick={e => e.stopPropagation()}>
          {showAmountInput && (
            <>
              <span className="text-[10px] text-zinc-500 sm:text-[8px]">editions → 1 credit</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  value={burnAmount}
                  onChange={e => onBurnAmountChange(Number(e.target.value) || 1)}
                  title={`${burnAmount} edition(s) of this token = 1 credit`}
                  className="min-h-11 w-14 border border-[#65ff63]/20 bg-black/40 px-1 py-0.5 text-center text-xs text-[#65ff63] sm:min-h-0 sm:w-10 sm:text-[10px]"
                />
                <span className="text-xs text-[#65ff63]">&#10003;</span>
              </div>
            </>
          )}
          {showRewardDeposit && (
            <div className="flex flex-col items-center gap-0.5">
              <span className="text-[10px] text-zinc-500 sm:text-[8px]">Deposit (max: {userQuantity ?? 0})</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={redeemAmount ?? 1}
                  max={userQuantity ?? undefined}
                  value={rewardDeposit}
                  onChange={e => {
                    const min = redeemAmount ?? 1
                    const max = userQuantity ?? Infinity
                    const val = Number(e.target.value) || 1
                    onRewardDepositChange(Math.min(Math.max(min, val), max))
                  }}
                  title={`Total reward tokens to deposit (max: editions you own). Must be ≥ ${redeemAmount ?? 1}.`}
                  className="min-h-11 w-14 border border-[#65ff63]/20 bg-black/40 px-1 py-0.5 text-center text-xs text-[#65ff63] sm:min-h-0 sm:w-12 sm:text-[10px]"
                />
                <span className="text-xs text-[#65ff63]">&#10003;</span>
              </div>
            </div>
          )}
          {!showAmountInput && !showRewardDeposit && <span className="text-xs text-[#65ff63]">&#10003;</span>}
        </div>
      )}
    </Wrapper>
  );
}

export function SectionLoader({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 py-4 text-sm text-zinc-400 animate-pulse">
      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      {text}
    </div>
  );
}
