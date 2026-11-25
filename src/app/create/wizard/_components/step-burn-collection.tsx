"use client";

import type { ReactNode } from 'react';
import { CollectionCard, SectionLoader } from '@/components/forms/shared-cards';
import { DetailsHelp, StepConfigDropdown, StepHeader, StepIssueBanner, WizardFillGuide, WizardStepShell } from './step-layout';
import { LCD_HINT_TEXT } from '@/lib/lcd-chrome';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import type { ObjktCollection } from '@/lib/objkt';

interface StepBurnCollectionProps {
  collections: ObjktCollection[];
  isLoading: boolean;
  isConnected: boolean;
  selectedContract: string;
  errorMessage?: string | null;
  issueMessages?: string[];
  actions?: ReactNode;
  onSelectCollection: (col: ObjktCollection) => void;
}

export function StepBurnCollection({
  collections,
  isLoading,
  isConnected,
  selectedContract,
  errorMessage,
  issueMessages = [],
  actions,
  onSelectCollection,
}: StepBurnCollectionProps) {
  const selected = collections.find(col => col.contract === selectedContract);
  function renderList() {
    return (
    <>
      {isLoading && <SectionLoader text="Loading your collections..." />}
      {!isLoading && collections.length > 0 && (
        <div className="grid min-w-0 gap-2">
          {collections.map(col => (
            <CollectionCard
              key={col.contract}
              collection={col}
              isSelected={selectedContract === col.contract}
              onSelect={() => onSelectCollection(col)}
            />
          ))}
        </div>
      )}
      {!isLoading && !isConnected && (
        <p className={LCD_HINT_TEXT}>Connect your wallet above to load collections.</p>
      )}
      {!isLoading && collections.length === 0 && isConnected && (
        <p className={LCD_HINT_TEXT}>No collections found for this wallet.</p>
      )}
    </>
    );
  }

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Select Burn Collection"
            description="Choose the collection from which tokens will be burned."
          />
          <StepConfigDropdown
            id="selection"
            leading
            label="Selection status"
            summary={selected ? (selected.name ?? selected.contract) : 'Not selected'}
            defaultOpen={!selected}
          >
            {selected ? (
              <p className={LCD_HINT_TEXT}>
                Contract: <span className="text-[#65ff63]">{selected.contract}</span>
              </p>
            ) : (
              <p className="text-xs text-zinc-500">Select a collection from the list to continue.</p>
            )}
            <div className="xl:hidden">{renderList()}</div>
          </StepConfigDropdown>
        </>
      }
      center={renderList()}
      right={
        issueMessages.length > 0 || errorMessage ? (
          <>
            <StepIssueBanner messages={issueMessages} />
            {errorMessage && (
              <p className="text-sm text-amber-400">{errorMessage}</p>
            )}
          </>
        ) : !isLoading && collections.length === 0 && isConnected ? (
          <DetailsHelp summary="Why no collections?">
            <p>Collections appear only when your wallet is linked to them. Use the wallet that created the collection or holds the tokens. If you have no collections yet, create or acquire NFTs with that wallet and try again.</p>
          </DetailsHelp>
        ) : (
          <WizardFillGuide
            lines={[
              'Connect the wallet that holds the burn tokens.',
              'Choose the collection users will burn from.',
              'Only collections linked to that wallet are listed.',
            ]}
          />
        )
      }
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p>Collections are loaded from the <a href={WIZARD_LINKS.objktApi} target="_blank" rel="noopener noreferrer">Objkt.com API</a>, which indexes Tezos NFTs. We filter by your connected wallet address: you see collections you created and collections where you own or created tokens. The wallet you connect determines which collections appear — use the one that created the collection or holds the tokens you want users to burn. <a href={WIZARD_LINKS.github} target="_blank" rel="noopener noreferrer">Source</a>.</p>
        </DetailsHelp>
      }
    />
  );
}
