"use client";

import { useState } from 'react';
import { MediaImage } from '@/components/ui/media-image';
import {
  collectionImageCandidates,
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
  const imgCandidates = collectionImageCandidates(collection);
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
        <MediaImage candidates={imgCandidates} alt={collection.name ?? ''} className="object-cover w-full h-full" />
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

/** Wizard token grid. Phones stay at 2 columns; desktop grows with the count and caps at 4. */
export function wizardTokenGridClass(tokenCount: number): string {
  const base = 'grid grid-cols-2 gap-2'
  if (tokenCount <= 1) return `${base} md:grid-cols-1 md:max-w-[16rem] md:gap-3`
  if (tokenCount === 2) return `${base} md:max-w-[34rem] md:gap-3`
  if (tokenCount === 3) return `${base} md:grid-cols-3 md:gap-3`
  return `${base} md:grid-cols-3 md:gap-3 xl:grid-cols-4`
}

function clampQuantity(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function QuantityStepper({
  value,
  min,
  max = Infinity,
  onChange,
  label,
  inputLabel,
}: {
  value: number
  min: number
  max?: number
  onChange: (value: number) => void
  label: string
  inputLabel: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? String(value)
  const ceiling = Number.isFinite(max) ? max : Infinity

  function commit(next: number) {
    onChange(clampQuantity(next, min, ceiling))
    setDraft(null)
  }

  const parsedDraft = draft == null || draft === '' ? null : Number(draft)
  const effective = parsedDraft ?? value

  function step(direction: -1 | 1) {
    commit(effective + direction)
  }

  const controlClass =
    'flex h-11 w-10 shrink-0 items-center justify-center border border-[#65ff63]/40 bg-black/40 text-lg leading-none text-[#65ff63] transition-colors hover:bg-[#65ff63]/15 disabled:cursor-not-allowed disabled:opacity-30 md:w-11'

  return (
    <div className="flex w-full flex-col items-center gap-1 px-2 pb-2">
      <span className="text-center text-xs text-zinc-500">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={effective <= min}
          aria-label={`Decrease ${inputLabel}`}
          className={controlClass}
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          aria-label={inputLabel}
          value={shown}
          onFocus={event => {
            setDraft(String(value))
            const input = event.currentTarget
            requestAnimationFrame(() => input.select())
          }}
          onChange={event => setDraft(event.target.value.replace(/\D/g, ''))}
          onBlur={event => {
            const raw = event.target.value.replace(/\D/g, '')
            commit(raw === '' ? min : Number(raw))
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className="h-11 w-12 border border-[#65ff63]/20 bg-black/40 text-center font-mono text-sm text-[#65ff63] outline-none focus:border-[#65ff63]/60 focus:ring-2 focus:ring-[#65ff63]/20 md:w-16"
        />
        <button
          type="button"
          onClick={() => step(1)}
          disabled={ceiling !== Infinity && effective >= ceiling}
          aria-label={`Increase ${inputLabel}`}
          className={controlClass}
        >
          +
        </button>
      </div>
    </div>
  )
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
  const face = (
    <>
      <div className="relative mb-1 flex aspect-square w-full items-center justify-center overflow-hidden border border-[#65ff63]/15 bg-black/40">
        {imgCandidates.length > 0 ? (
          <MediaImage candidates={imgCandidates} alt={token.name ?? `#${token.tokenId}`} className="object-cover w-full h-full" />
        ) : (
          <span className="text-xs text-zinc-500">#{token.tokenId}</span>
        )}
        {isSelected && !disabled && (
          <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center border border-[#65ff63] bg-black/70 text-xs text-[#65ff63]">
            &#10003;
          </span>
        )}
      </div>
      <p className="w-full truncate text-center text-xs">
        {token.name ?? `#${token.tokenId}`}
      </p>
      <p className="text-[11px] text-zinc-500">
        {token.availableEditions} ed.{userQuantity != null ? ` · you: ${userQuantity}` : ''}
      </p>
      {disabled && disabledReason && (
        <span className="mt-0.5 text-[11px] text-zinc-600">{disabledReason}</span>
      )}
    </>
  );

  return (
    <div
      className={`flex w-full flex-col border transition-all ${
        disabled
          ? 'border-[#65ff63]/15 bg-black/25 opacity-60 cursor-not-allowed'
          : isSelected
            ? 'border-[#65ff63]/60 bg-[#65ff63]/10'
            : 'border-[#65ff63]/20 bg-black/35 hover:border-[#65ff63]/45'
      }`}
    >
      {disabled ? (
        <div className="flex flex-col items-center p-2">{face}</div>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={isSelected}
          className="flex w-full flex-col items-center p-2"
        >
          {face}
        </button>
      )}
      {isSelected && showAmountInput && onBurnAmountChange && (
        <QuantityStepper
          value={burnAmount ?? 1}
          min={1}
          onChange={onBurnAmountChange}
          label="editions → 1 credit"
          inputLabel={`${burnAmount ?? 1} editions of this token equal 1 credit`}
        />
      )}
      {showRewardDeposit && onRewardDepositChange && (
        <QuantityStepper
          value={rewardDeposit ?? redeemAmount ?? 1}
          min={redeemAmount ?? 1}
          max={userQuantity}
          onChange={onRewardDepositChange}
          label={`Deposit (max: ${userQuantity ?? 0})`}
          inputLabel="Reward editions to deposit"
        />
      )}
    </div>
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
