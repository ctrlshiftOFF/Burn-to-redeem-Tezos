"use client";

import { TokenCard, SectionLoader } from '@/components/forms/shared-cards';
import type { ObjktToken } from '@/lib/objkt';

interface StepBurnTokensProps {
  burnContract: string;
  allowAll: boolean;
  burnTokenIds: string[];
  burnAmountByTokenId: Record<string, number>;
  burnAmount: number;
  burnTokens: ObjktToken[];
  isLoadingBurnTokens: boolean;
  userHasAllTokens: boolean;
  onSetAllowAll: (val: boolean) => void;
  onSelectBurnToken: (token: ObjktToken) => void;
  onSetBurnAmountForToken: (tokenId: string, amount: number) => void;
  onSetBurnAmount: (amount: number) => void;
  getUserQuantity: (contract: string, tokenId: string) => number | undefined;
}

export function StepBurnTokens({
  burnContract,
  allowAll,
  burnTokenIds,
  burnAmountByTokenId,
  burnAmount,
  burnTokens,
  isLoadingBurnTokens,
  userHasAllTokens,
  onSetAllowAll,
  onSelectBurnToken,
  onSetBurnAmountForToken,
  onSetBurnAmount,
  getUserQuantity,
}: StepBurnTokensProps) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Burn Tokens</h2>
      <p className="text-sm text-[#3d9b3d]">
        Allow all tokens in the collection or select specific ones to burn.
      </p>

      {/* Allow all / specific toggle */}
      <div className="flex flex-wrap items-center gap-4">
        <label
          className={`flex items-center gap-2 text-sm ${userHasAllTokens ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
          title={!userHasAllTokens ? 'Available only when you own at least one edition of each token in this collection' : undefined}
        >
          <input
            type="radio"
            name="allowAll"
            checked={allowAll}
            onChange={() => userHasAllTokens && onSetAllowAll(true)}
            disabled={!userHasAllTokens}
            className="accent-[#65ff63]"
          />
          <span>Allow all tokens</span>
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="radio"
            name="allowAll"
            checked={!allowAll}
            onChange={() => onSetAllowAll(false)}
            className="accent-[#65ff63]"
          />
          <span>Specific tokens (multi-select)</span>
        </label>
      </div>

      {!userHasAllTokens && burnTokens.length > 0 && (
        <p className="text-xs text-[#2d7a2d]">
          &quot;Allow all tokens&quot; requires owning at least one edition of every token in this collection.
        </p>
      )}

      {/* Token grid when specific mode */}
      {!allowAll && (
        <>
          {isLoadingBurnTokens && <SectionLoader text="Loading tokens..." />}
          {!isLoadingBurnTokens && burnContract && (
            <>
              {burnTokens.length === 0 ? (
                <p className="text-xs text-[#2d7a2d]">No tokens in this collection (or all editions burned).</p>
              ) : (
                <>
                  {burnTokenIds.length > 0 && (
                    <p className="text-xs text-[#3d9b3d] mb-1">
                      Selected: {burnTokenIds.length} token{burnTokenIds.length !== 1 ? 's' : ''} (click again to deselect)
                    </p>
                  )}
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-[40vh] overflow-y-auto pr-1">
                    {burnTokens.map(token => (
                      <TokenCard
                        key={token.pk}
                        token={token}
                        isSelected={burnTokenIds.includes(token.tokenId)}
                        onSelect={() => onSelectBurnToken(token)}
                        userQuantity={getUserQuantity(burnContract, token.tokenId)}
                        burnAmount={allowAll ? undefined : (burnAmountByTokenId[token.tokenId] ?? 1)}
                        onBurnAmountChange={allowAll ? undefined : (v => onSetBurnAmountForToken(token.tokenId, v))}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* Amount per burn */}
      {allowAll ? (
        <label className="flex flex-col text-sm" title="Tokens to burn per redeem">
          Amount per burn
          <span className="text-xs text-[#2d7a2d] font-normal">
            Tokens to burn per redeem (e.g. 1 = burn 1, get 1 reward)
          </span>
          <input
            type="number"
            value={burnAmount}
            onChange={e => onSetBurnAmount(Number(e.target.value) || 1)}
            min={1}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
          />
        </label>
      ) : (
        burnTokenIds.length > 0 && (
          <p className="text-xs text-[#2d7a2d]">Set amount per burn on each selected token card above.</p>
        )
      )}
    </div>
  );
}
