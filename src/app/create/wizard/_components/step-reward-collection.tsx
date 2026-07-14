"use client";

import { CollectionCard, SectionLoader } from '@/components/forms/shared-cards';
import { StepHeader, DetailsHelp } from './step-layout';
import { LCD_HINT_TEXT } from '@/lib/lcd-chrome';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import type { ObjktCollection } from '@/lib/objkt';

interface StepRewardCollectionProps {
  collections: ObjktCollection[];
  isLoading: boolean;
  isConnected: boolean;
  selectedContract: string;
  errorMessage?: string | null;
  onSelectCollection: (col: ObjktCollection) => void;
}

export function StepRewardCollection({
  collections,
  isLoading,
  isConnected,
  selectedContract,
  errorMessage,
  onSelectCollection,
}: StepRewardCollectionProps) {
  return (
    <div className="flex flex-col gap-4">
      <StepHeader
        title="Select Reward Collection"
        description="Choose the collection where the reward token lives."
      />

      {isLoading && <SectionLoader text="Loading collections..." />}

      {errorMessage && (
        <p className="text-sm text-amber-400 py-1">{errorMessage}</p>
      )}

      {!isConnected && (
        <p className={`${LCD_HINT_TEXT} py-2`}>Connect your wallet above to load collections.</p>
      )}

      {!isLoading && collections.length === 0 && isConnected && (
        <div className="flex flex-col gap-2">
          <p className={LCD_HINT_TEXT}>No collections where you own tokens.</p>
          <DetailsHelp summary="Why none?">
            <p>Use the wallet that holds the reward tokens. You need to own at least one edition of a token in a collection to list it here.</p>
          </DetailsHelp>
        </div>
      )}

      <div className="grid gap-2">
        {collections.map(col => (
          <CollectionCard
            key={col.contract}
            collection={col}
            isSelected={selectedContract === col.contract}
            onSelect={() => onSelectCollection(col)}
          />
        ))}
      </div>

      {selectedContract && (
        <p className={LCD_HINT_TEXT}>
          Selected: <span className="text-[#65ff63]">{selectedContract}</span>
        </p>
      )}

      <DetailsHelp>
        <p>Same source as Burn Collection: <a href={WIZARD_LINKS.objktApi} target="_blank" rel="noopener noreferrer">Objkt.com API</a> filtered by your address. Here we only show collections where you own at least one token — you need editions to deposit as rewards. When you create the campaign, you will lock a number of editions in the factory; redeemers receive them when they redeem. Connect the wallet that holds the tokens you want to give as rewards.</p>
      </DetailsHelp>
    </div>
  );
}
