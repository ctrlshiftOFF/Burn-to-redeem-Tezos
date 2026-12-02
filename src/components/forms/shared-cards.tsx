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
      className={`flex min-w-0 w-full items-center gap-3 border p-3 text-left transition-all ${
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

/** Token grid inside the wizard center column. Three artworks per row once the column is wide enough. */
export function wizardTokenGridClass(tokenCount: number): string {
  if (tokenCount <= 1) return 'grid grid-cols-1 gap-3 max-w-[16rem]'
  if (tokenCount === 2) return 'grid grid-cols-2 gap-2 md:gap-3'
  return 'grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3'
}

function decimalsForStep(step: number): number {
  const text = String(step)
  const dot = text.indexOf('.')
  return dot === -1 ? 0 : text.length - dot - 1
}

function clampQuantity(value: number, min: number, max: number, step = 1): number {
  if (!Number.isFinite(value)) return min
  const places = decimalsForStep(step)
  const factor = 10 ** places
  const snapped = step >= 1 ? Math.floor(value) : Math.round(value * factor) / factor
  const capped = Math.min(max, Math.max(min, snapped))
  return places === 0 ? capped : Math.round(capped * factor) / factor
}

function sanitizeQuantityDraft(raw: string, decimals: number): string {
  if (decimals === 0) return raw.replace(/\D/g, '')
  const cleaned = raw.replace(/[^\d.]/g, '')
  const dot = cleaned.indexOf('.')
  if (dot === -1) return cleaned
  return `${cleaned.slice(0, dot + 1)}${cleaned.slice(dot + 1).replace(/\./g, '').slice(0, decimals)}`
}

/** Minus on the left, value, plus on the right. Cards center it; forms align it to the start. */
export function QuantityStepper({
  value,
  min,
  max = Infinity,
  step = 1,
  onChange,
  label,
  inputLabel,
  align = 'center',
}: {
  value: number
  min: number
  max?: number
  step?: number
  onChange: (value: number) => void
  label?: string
  inputLabel: string
  align?: 'center' | 'start'
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const places = decimalsForStep(step)
  const shown = draft ?? String(value)
  const ceiling = Number.isFinite(max) ? max : Infinity

  function commit(next: number) {
    onChange(clampQuantity(next, min, ceiling, step))
    setDraft(null)
  }

  const parsedDraft = draft == null || draft === '' || draft === '.' ? null : Number(draft)
  const effective = parsedDraft != null && Number.isFinite(parsedDraft) ? parsedDraft : value

  function stepBy(direction: -1 | 1) {
    commit(effective + direction * step)
  }

  const controlClass =
    'flex h-11 w-10 shrink-0 items-center justify-center border border-[#65ff63]/40 bg-black/40 text-lg leading-none text-[#65ff63] transition-colors hover:bg-[#65ff63]/15 disabled:cursor-not-allowed disabled:opacity-30 md:w-11'

  return (
    <div className={`flex flex-col gap-1 ${align === 'center' ? 'w-full items-center px-2 pb-2' : 'items-start'}`}>
      {label ? <span className="text-center text-xs text-zinc-500">{label}</span> : null}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => stepBy(-1)}
          disabled={effective <= min}
          aria-label={`Decrease ${inputLabel}`}
          className={controlClass}
        >
          −
        </button>
        <input
          type="text"
          inputMode={places === 0 ? 'numeric' : 'decimal'}
          aria-label={inputLabel}
          value={shown}
          onFocus={event => {
            setDraft(String(value))
            const input = event.currentTarget
            requestAnimationFrame(() => input.select())
          }}
          onChange={event => setDraft(sanitizeQuantityDraft(event.target.value, places))}
          onBlur={event => {
            const raw = sanitizeQuantityDraft(event.target.value, places)
            commit(raw === '' || raw === '.' ? min : Number(raw))
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className="h-11 w-12 border border-[#65ff63]/20 bg-black/40 text-center font-mono text-sm text-[#65ff63] outline-none focus:border-[#65ff63]/60 focus:ring-2 focus:ring-[#65ff63]/20 md:w-16"
        />
        <button
          type="button"
          onClick={() => stepBy(1)}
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
