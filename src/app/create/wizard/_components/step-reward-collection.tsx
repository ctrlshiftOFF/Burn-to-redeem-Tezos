"use client";

import type { ReactNode } from 'react';
import { CollectionCard, SectionLoader } from '@/components/forms/shared-cards';
import { DetailsHelp, StepConfigDropdown, StepHeader, StepIssueBanner, WizardFillGuide, WizardStepShell } from './step-layout';
import { LCD_HINT_TEXT } from '@/lib/lcd-chrome';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import type { ObjktCollection } from '@/lib/objkt';

interface StepRewardCollectionProps {
  collections: ObjktCollection[];
  isLoading: boolean;
  isConnected: boolean;
  selectedContract: string;
  errorMessage?: string | null;
  issueMessages?: string[];
  actions?: ReactNode;
  onSelectCollection: (col: ObjktCollection) => void;
}

export function StepRewardCollection({
  collections,
  isLoading,
  isConnected,
  selectedContract,
  errorMessage,
  issueMessages = [],
  actions,
  onSelectCollection,
}: StepRewardCollectionProps) {
  const selected = collections.find(col => col.contract === selectedContract);
  function renderList() {
    return (
    <>
      {isLoading && <SectionLoader text="Loading collections..." />}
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
        <p className={LCD_HINT_TEXT}>No collections where you own tokens.</p>
      )}
    </>
    );
  }

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Select Reward Collection"
            description="Choose the collection where the reward token lives."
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
          <DetailsHelp summary="Why none?">
            <p>Use the wallet that holds the reward tokens. You need to own at least one edition of a token in a collection to list it here.</p>
          </DetailsHelp>
        ) : (
          <WizardFillGuide
            lines={[
              'Connect the wallet that holds the reward tokens.',
              'Choose a collection where you own at least one edition.',
              'Next you pick the token and how many editions to deposit.',
            ]}
          />
        )
      }
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p>Same source as Burn Collection: <a href={WIZARD_LINKS.objktApi} target="_blank" rel="noopener noreferrer">Objkt.com API</a> filtered by your address. Here we only show collections where you own at least one token — you need editions to deposit as rewards. When you create the campaign, you will lock a number of editions in the factory; redeemers receive them when they redeem. Connect the wallet that holds the tokens you want to give as rewards.</p>
        </DetailsHelp>
      }
    />
  );
}
