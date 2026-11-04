"use client";

import type { ReactNode } from 'react';
import { TokenCard, SectionLoader, wizardTokenGridClass } from '@/components/forms/shared-cards';
import { StepHeader, StepIssueBanner, DetailsHelp, StepConfigDropdown, WizardStepShell } from './step-layout';
import { LCD_HINT_TEXT } from '@/lib/lcd-chrome';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import { maxCreditsFromBurnSupply } from '../_lib/wizard-validation';
import type { ObjktToken } from '@/lib/objkt';

interface StepBurnTokensProps {
  burnContract: string;
  burnTokenIds: string[];
  burnAmountByTokenId: Record<string, number>;
  burnTokens: ObjktToken[];
  isLoadingBurnTokens: boolean;
  collectionEmpty?: boolean;
  errorMessage?: string | null;
  selectionWarning?: string | null;
  issueMessages?: string[];
  actions?: ReactNode;
  onSelectBurnToken: (token: ObjktToken) => void;
  onSelectAllBurnTokens: (deselect: boolean) => void;
  onSetBurnAmountForToken: (tokenId: string, amount: number) => void;
  getUserQuantity: (contract: string, tokenId: string) => number | undefined;
}

export function StepBurnTokens({
  burnContract,
  burnTokenIds,
  burnAmountByTokenId,
  burnTokens,
  isLoadingBurnTokens,
  collectionEmpty = false,
  errorMessage,
  selectionWarning,
  issueMessages = [],
  actions,
  onSelectBurnToken,
  onSelectAllBurnTokens,
  onSetBurnAmountForToken,
  getUserQuantity,
}: StepBurnTokensProps) {
  const allSelected = burnTokens.length > 0 && burnTokenIds.length === burnTokens.length;

  const totalMaxCredits = maxCreditsFromBurnSupply(
    burnTokenIds.flatMap(tid => {
      const token = burnTokens.find(t => t.tokenId === tid);
      if (!token) return [];
      return [{
        availableEditions: token.availableEditions ?? 0,
        editionsPerCredit: burnAmountByTokenId[tid] ?? 1,
      }];
    }),
  );

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Burn Tokens"
            description="Select tokens to burn and set how many editions = 1 credit on each card."
          />
          <div className="flex flex-col">
            <StepConfigDropdown
              label="Selection tools"
              summary={`${burnTokenIds.length} selected`}
              defaultOpen={burnTokenIds.length === 0}
            >
              {!isLoadingBurnTokens && burnTokens.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectAllBurnTokens(allSelected)}
                    className="min-h-11 border border-[#65ff63]/20 px-3 py-1.5 text-sm transition-colors hover:border-[#65ff63]/45"
                  >
                    {allSelected ? 'Deselect all' : 'Select all'}
                  </button>
                  <span className="text-xs text-zinc-400">
                    {burnTokenIds.length} token{burnTokenIds.length !== 1 ? 's' : ''} selected
                  </span>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">Select a burn collection and tokens to enable bulk actions.</p>
              )}
              {selectionWarning && (
                <p className="mt-2 text-sm text-amber-300">{selectionWarning}</p>
              )}
            </StepConfigDropdown>
            <StepConfigDropdown
              label="Credit capacity"
              summary={burnTokenIds.length > 0 ? `${totalMaxCredits} max` : 'No tokens selected'}
              defaultOpen={burnTokenIds.length > 0}
            >
              {burnTokenIds.length > 0 ? (
                <p className={LCD_HINT_TEXT}>
                  These tokens can generate up to <span className="font-semibold text-[#65ff63]">{totalMaxCredits}</span> credits
                  {' '}(credits are earned by burning and spent to redeem).
                </p>
              ) : (
                <p className="text-xs text-zinc-500">Choose at least one token to estimate max credits.</p>
              )}
            </StepConfigDropdown>
          </div>
        </>
      }
      center={
        <>
          {isLoadingBurnTokens && <SectionLoader text="Loading tokens..." />}
          {!isLoadingBurnTokens && !burnContract && (
            <p className={LCD_HINT_TEXT}>Select a burn collection first.</p>
          )}
          {!isLoadingBurnTokens && burnContract && collectionEmpty && (
            <p className={LCD_HINT_TEXT}>
              This collection has no tokens yet. Mint tokens in this contract or choose another collection.
            </p>
          )}
          {!isLoadingBurnTokens && burnContract && !collectionEmpty && burnTokens.length === 0 && (
            <p className={LCD_HINT_TEXT}>No tokens in this collection (or all editions burned).</p>
          )}
          {!isLoadingBurnTokens && burnTokens.length > 0 && (
            <div className={wizardTokenGridClass(burnTokens.length)}>
              {burnTokens.map(token => (
                <TokenCard
                  key={token.pk}
                  token={token}
                  isSelected={burnTokenIds.includes(token.tokenId)}
                  onSelect={() => onSelectBurnToken(token)}
                  userQuantity={getUserQuantity(burnContract, token.tokenId)}
                  burnAmount={burnAmountByTokenId[token.tokenId] ?? 1}
                  onBurnAmountChange={v => onSetBurnAmountForToken(token.tokenId, v)}
                />
              ))}
            </div>
          )}
        </>
      }
      right={
        <>
          <StepIssueBanner messages={issueMessages} />
          {errorMessage && (
            <p className="text-sm text-amber-400">{errorMessage}</p>
          )}
        </>
      }
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p>
            <strong>Token:</strong> An NFT type (e.g. token #5). <strong>Edition:</strong> One copy of a token — the amount the user burns (1, 2, 3… editions). <strong>Credit:</strong> A virtual currency users earn by burning; they spend credits to redeem rewards. For each token, set &quot;X editions = 1 credit&quot;: e.g. 2 means burning 2 editions gives 1 credit; 1 means 1 edition = 1 credit. Users can mix different tokens; each contributes credits by its ratio (e.g. burn 2 of token A + 1 of token B to get 2 credits if both have 1 edition = 1 credit). Max 20 tokens per campaign. <a href={WIZARD_LINKS.fa2} target="_blank" rel="noopener noreferrer">FA2 / TZIP-12</a>.
          </p>
        </DetailsHelp>
      }
    />
  );
}
