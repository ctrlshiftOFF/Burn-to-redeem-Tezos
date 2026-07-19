"use client";

import { CollectionCard, SectionLoader } from '@/components/forms/shared-cards';
import { StepHeader, DetailsHelp } from './step-layout';
import { LCD_HINT_TEXT } from '@/lib/lcd-chrome';
import { WIZARD_LINKS } from '../_constants/wizard-links';
import type { ObjktCollection } from '@/lib/objkt';

interface StepBurnCollectionProps {
  collections: ObjktCollection[];
  isLoading: boolean;
  isConnected: boolean;
  selectedContract: string;
  errorMessage?: string | null;
  onSelectCollection: (col: ObjktCollection) => void;
}

export function StepBurnCollection({
  collections,
  isLoading,
  isConnected,
  selectedContract,
  errorMessage,
  onSelectCollection,
}: StepBurnCollectionProps) {
  return (
    <div className="flex flex-col gap-4">
      <StepHeader
        title="Select Burn Collection"
        description="Choose the collection from which tokens will be burned."
      />

      {isLoading && <SectionLoader text="Loading your collections..." />}

      {errorMessage && (
        <p className="text-sm text-amber-400 py-1">{errorMessage}</p>
      )}

      {!isConnected && (
        <p className={`${LCD_HINT_TEXT} py-2`}>Connect your wallet above to load collections.</p>
      )}

      {!isLoading && collections.length === 0 && isConnected && (
        <div className="flex flex-col gap-2">
          <p className={LCD_HINT_TEXT}>No collections found for this wallet.</p>
          <DetailsHelp summary="Why no collections?">
            <p>Collections appear only when your wallet is linked to them. Use the wallet that created the collection or holds the tokens. If you have no collections yet, create or acquire NFTs with that wallet and try again.</p>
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
        <p>Collections are loaded from the <a href={WIZARD_LINKS.objktApi} target="_blank" rel="noopener noreferrer">Objkt.com API</a>, which indexes Tezos NFTs. We filter by your connected wallet address: you see collections you created and collections where you own or created tokens. The wallet you connect determines which collections appear — use the one that created the collection or holds the tokens you want users to burn. <a href={WIZARD_LINKS.github} target="_blank" rel="noopener noreferrer">Source</a>.</p>
      </DetailsHelp>
    </div>
  );
}
