"use client";

import { CollectionCard, SectionLoader } from '@/components/forms/shared-cards';
import type { ObjktCollection } from '@/lib/objkt';

interface StepBurnCollectionProps {
  collections: ObjktCollection[];
  isLoading: boolean;
  isConnected: boolean;
  selectedContract: string;
  onSelectCollection: (col: ObjktCollection) => void;
}

export function StepBurnCollection({
  collections,
  isLoading,
  isConnected,
  selectedContract,
  onSelectCollection,
}: StepBurnCollectionProps) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Select Burn Collection</h2>
      <p className="text-sm text-[#3d9b3d]">
        Choose the collection from which tokens will be burned.
      </p>

      {isLoading && <SectionLoader text="Loading your collections..." />}

      {!isConnected && (
        <p className="text-sm text-[#3d9b3d] py-2">Connect your wallet above to load collections.</p>
      )}

      {!isLoading && collections.length === 0 && isConnected && (
        <div className="text-sm text-[#2d7a2d] py-3 space-y-1">
          <p>No collections found for this wallet.</p>
          <p>Use the wallet that created the collections or holds the tokens. If you are on Shadownet and have no contracts yet, run <code className="bg-black/30 px-1 rounded">npm run deploy:fa2</code> to deploy a test FA2 with 2 NFTs, then reconnect with that wallet.</p>
        </div>
      )}

      <div className="grid gap-2 max-h-[50vh] overflow-y-auto pr-1">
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
        <p className="text-xs text-[#3d9b3d]">
          Selected: <span className="text-[#65ff63]">{selectedContract}</span>
        </p>
      )}
    </div>
  );
}
