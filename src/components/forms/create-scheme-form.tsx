"use client";

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTezos } from '@/context/tezos-context';
import {
  fetchAllUserCollections,
  fetchCollectionTokens,
  fetchHeldTokens,
  pickImageUri,
  type ObjktCollection,
  type ObjktToken,
  type ObjktHeldToken,
} from '@/lib/objkt';
import { saveSimulationScheme, type SimulationScheme } from '@/lib/simulation-scheme';
import {
  getPlatformFee,
  createAndDeposit,
  FACTORY_ADDRESS,
} from '@/lib/factory';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface FormData {
  burnContract: string;
  allowAll: boolean;
  burnTokenIds: string[];
  /** Amount per burn per token (tokenId -> amount). When allowAll, use burnAmount. */
  burnAmountByTokenId: Record<string, number>;
  burnAmount: number;
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  startTime: string;
  endTime: string;
  totalMax: number;
  perAddressMax: number;
  schemeName: string;
  schemeDescription: string;
  schemeImage: File | null;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CollectionCard({
  collection,
  isSelected,
  onSelect,
}: {
  collection: ObjktCollection;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const img = collection.logo ?? collection.previewUri;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex items-center gap-3 p-3 rounded-lg border transition-all text-left w-full ${
        isSelected
          ? 'border-[#65ff63] bg-[#0f3d0f]'
          : 'border-[#14532d] bg-[#071507] hover:border-[#22763e]'
      }`}
    >
      <div className="shrink-0 w-12 h-12 rounded overflow-hidden bg-[#0a290a] flex items-center justify-center">
        {img ? (
          <Image src={img} alt={collection.name ?? ''} width={48} height={48} className="object-cover w-full h-full" unoptimized />
        ) : (
          <span className="text-xs text-[#2d7a2d]">FA2</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate">{collection.name ?? 'Unnamed'}</p>
        <p className="text-xs text-[#3d9b3d] truncate">{collection.contract}</p>
        <p className="text-xs text-[#2d7a2d] mt-0.5">{collection.items} items · {collection.editions} editions</p>
      </div>
      {isSelected && <span className="text-[#65ff63] text-lg shrink-0">&#10003;</span>}
    </button>
  );
}

function TokenCard({
  token,
  isSelected,
  onSelect,
  userQuantity,
  burnAmount,
  onBurnAmountChange,
}: {
  token: ObjktToken;
  isSelected: boolean;
  onSelect: () => void;
  userQuantity?: number;
  /** When set, show amount input next to checkmark when selected (burn specific-token mode) */
  burnAmount?: number;
  onBurnAmountChange?: (value: number) => void;
}) {
  const img = pickImageUri(token);
  const showAmountInput = burnAmount != null && onBurnAmountChange != null;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex flex-col items-center p-2 rounded-lg border transition-all ${
        isSelected
          ? 'border-[#65ff63] bg-[#0f3d0f]'
          : 'border-[#14532d] bg-[#071507] hover:border-[#22763e]'
      }`}
    >
      <div className="w-20 h-20 rounded overflow-hidden bg-[#0a290a] flex items-center justify-center mb-1">
        {img ? (
          <Image src={img} alt={token.name ?? `#${token.tokenId}`} width={80} height={80} className="object-cover w-full h-full" unoptimized />
        ) : (
          <span className="text-[10px] text-[#2d7a2d]">#{token.tokenId}</span>
        )}
      </div>
      <p className="text-[10px] truncate w-full text-center">{token.name ?? `#${token.tokenId}`}</p>
      <p className="text-[9px] text-[#2d7a2d]">
        {token.availableEditions} ed.{userQuantity != null ? ` · you: ${userQuantity}` : ''}
      </p>
      {isSelected && (
        <div className="flex items-center gap-1 mt-0.5" onClick={e => e.stopPropagation()}>
          {showAmountInput && (
            <input
              type="number"
              min={1}
              value={burnAmount}
              onChange={e => onBurnAmountChange(Number(e.target.value) || 1)}
              className="w-10 bg-[#071507] border border-[#14532d] rounded px-1 py-0.5 text-[10px] text-[#65ff63] text-center"
            />
          )}
          <span className="text-[#65ff63] text-xs">&#10003;</span>
        </div>
      )}
    </button>
  );
}

function SectionLoader({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 py-4 text-sm text-[#3d9b3d] animate-pulse">
      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      {text}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main form
// ---------------------------------------------------------------------------

export default function CreateSchemeForm() {
  const router = useRouter();
  const { tezos, userAddress, isConnected, isConnecting, connectWallet } = useTezos();

  // Form data
  const [formData, setFormData] = useState<FormData>({
    burnContract: '',
    allowAll: true,
    burnTokenIds: [],
    burnAmountByTokenId: {},
    burnAmount: 1,
    redeemContract: '',
    redeemTokenId: '',
    redeemAmount: 1,
    rewardDeposit: 1,
    startTime: '',
    endTime: '',
    totalMax: 0,
    perAddressMax: 0,
    schemeName: '',
    schemeDescription: '',
    schemeImage: null,
  });

  // Platform fee (loaded from factory view)
  const [platformFee, setPlatformFee] = useState<number | null>(null);
  const [isLoadingFee, setIsLoadingFee] = useState(false);

  // Collections from objkt: created by you (contract) + collaborative (you created tokens)
  const [collections, setCollections] = useState<ObjktCollection[]>([]);
  const [heldTokens, setHeldTokens] = useState<ObjktHeldToken[]>([]);
  const [ownedContractAddresses, setOwnedContractAddresses] = useState<Set<string>>(new Set());
  const [isLoadingCollections, setIsLoadingCollections] = useState(false);

  // Burn tokens (loaded when burn contract is selected)
  const [burnTokens, setBurnTokens] = useState<ObjktToken[]>([]);
  const [isLoadingBurnTokens, setIsLoadingBurnTokens] = useState(false);

  // Redeem tokens (loaded when redeem contract is selected)
  const [redeemTokens, setRedeemTokens] = useState<ObjktToken[]>([]);
  const [isLoadingRedeemTokens, setIsLoadingRedeemTokens] = useState(false);

  // Loading / submit
  const [loading, setLoading] = useState(false);

  // Created campaign id (after successful submit)
  const [createdCampaignId, setCreatedCampaignId] = useState<number | null>(null);

  // Image preview
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  // -----------------------------------------------------------------------
  // Load collections when wallet connects
  // -----------------------------------------------------------------------
  const loadCollections = useCallback(async (address: string) => {
    setIsLoadingCollections(true);
    try {
      const [cols, held] = await Promise.all([
        fetchAllUserCollections(address),
        fetchHeldTokens(address),
      ]);
      setCollections(cols);
      setHeldTokens(held);
      setOwnedContractAddresses(new Set(held.map(h => h.faContract)));
    } catch (err) {
      console.error('Error loading collections from objkt:', err);
    } finally {
      setIsLoadingCollections(false);
    }
  }, []);

  useEffect(() => {
    if (userAddress) loadCollections(userAddress);
  }, [userAddress, loadCollections]);

  // Load platform fee from factory
  useEffect(() => {
    if (!tezos) return;
    setIsLoadingFee(true);
    getPlatformFee(tezos)
      .then(fee => setPlatformFee(fee))
      .catch(err => console.warn('Could not load platform fee:', err))
      .finally(() => setIsLoadingFee(false));
  }, [tezos]);

  useEffect(() => {
    if (formData.allowAll && formData.burnContract && burnTokens.length > 0 && !burnTokens.every(t => isTokenHeldByUser(formData.burnContract, t.tokenId))) {
      setFormData(prev => ({ ...prev, allowAll: false }));
    }
  }, [formData.burnContract, formData.allowAll, burnTokens, heldTokens]);

  const excludeOpenObjkt = (c: ObjktCollection) => !c.name?.toLowerCase().includes('open objkt');

  /** Burn: collections you created (contract) or where you are co-creator (collaborative) – you can offer your own work for burn */
  const displayedCollectionsForBurn = collections.filter(excludeOpenObjkt);

  /** Reward: only collections where you hold tokens (you must own to transfer as reward) */
  const displayedCollectionsForReward = collections
    .filter(c => ownedContractAddresses.has(c.contract))
    .filter(excludeOpenObjkt);

  const isTokenHeldByUser = (contract: string, tokenId: string) =>
    heldTokens.some(h => h.faContract === contract && String(h.tokenId) === String(tokenId));

  const getUserQuantity = (contract: string, tokenId: string): number | undefined => {
    const h = heldTokens.find(ht => ht.faContract === contract && String(ht.tokenId) === String(tokenId));
    return h ? h.quantity : undefined;
  };

  /** Burn: show ALL tokens in the collection (every NFT you created; you authorize burning) */
  const displayedBurnTokens = burnTokens;

  /** Reward: only tokens you own (you must have them to transfer) */
  const displayedRedeemTokens = redeemTokens.filter(t =>
    isTokenHeldByUser(formData.redeemContract, t.tokenId)
  );

  const userHasAllTokensInBurnCollection =
    !!formData.burnContract &&
    burnTokens.length > 0 &&
    burnTokens.every(t => isTokenHeldByUser(formData.burnContract, t.tokenId));

  // -----------------------------------------------------------------------
  // Load tokens for a contract
  // -----------------------------------------------------------------------
  async function loadTokensForContract(
    contract: string,
    target: 'burn' | 'redeem',
    options?: { burnCollection?: ObjktCollection }
  ) {
    const setTokens = target === 'burn' ? setBurnTokens : setRedeemTokens;
    const setLoading = target === 'burn' ? setIsLoadingBurnTokens : setIsLoadingRedeemTokens;
    setLoading(true);
    try {
      let tokens = await fetchCollectionTokens(contract, 500, userAddress ?? undefined);
      // Collaborative collection: show only tokens the user co-created
      if (target === 'burn' && options?.burnCollection && userAddress) {
        const col = options.burnCollection;
        const isCollaborative = col.creatorAddress != null && col.creatorAddress !== userAddress;
        if (isCollaborative) {
          tokens = tokens.filter(t => t.creatorAddresses?.includes(userAddress) ?? false);
        }
      }
      setTokens(tokens);
    } catch (err) {
      console.error(`Error loading ${target} tokens from objkt:`, err);
      setTokens([]);
    } finally {
      setLoading(false);
    }
  }

  // -----------------------------------------------------------------------
  // Handlers
  // -----------------------------------------------------------------------
  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;
    if (type === 'number') {
      setFormData(prev => ({ ...prev, [name]: Number(value) }));
    } else if (type === 'checkbox' || type === 'radio') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setFormData(prev => ({ ...prev, schemeImage: file }));
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setImagePreviewUrl(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setImagePreviewUrl(null);
    }
  }

  function selectBurnCollection(col: ObjktCollection) {
    if (formData.burnContract === col.contract) {
      setFormData(prev => ({ ...prev, burnContract: '', burnTokenIds: [], burnAmountByTokenId: {} }));
      setBurnTokens([]);
      return;
    }
    setFormData(prev => ({ ...prev, burnContract: col.contract, burnTokenIds: [], burnAmountByTokenId: {} }));
    loadTokensForContract(col.contract, 'burn', { burnCollection: col });
  }

  function selectRedeemCollection(col: ObjktCollection) {
    if (formData.redeemContract === col.contract) {
      setFormData(prev => ({ ...prev, redeemContract: '', redeemTokenId: '' }));
      setRedeemTokens([]);
      return;
    }
    setFormData(prev => ({ ...prev, redeemContract: col.contract, redeemTokenId: '' }));
    loadTokensForContract(col.contract, 'redeem');
  }

  function selectBurnToken(token: ObjktToken) {
    setFormData(prev => {
      const ids = prev.burnTokenIds.includes(token.tokenId)
        ? prev.burnTokenIds.filter(id => id !== token.tokenId)
        : [...prev.burnTokenIds, token.tokenId];
      const nextByToken = { ...prev.burnAmountByTokenId };
      if (ids.includes(token.tokenId) && nextByToken[token.tokenId] == null) {
        nextByToken[token.tokenId] = 1;
      }
      if (!ids.includes(token.tokenId)) delete nextByToken[token.tokenId];
      return { ...prev, burnTokenIds: ids, burnAmountByTokenId: nextByToken };
    });
  }

  function setBurnAmountForToken(tokenId: string, amount: number) {
    setFormData(prev => ({
      ...prev,
      burnAmountByTokenId: { ...prev.burnAmountByTokenId, [tokenId]: Math.max(1, amount) },
    }));
  }

  function selectRedeemToken(token: ObjktToken) {
    setFormData(prev => ({
      ...prev,
      redeemTokenId: prev.redeemTokenId === token.tokenId ? '' : token.tokenId,
    }));
  }

  // Simulate: build scheme with real token data and open burn-to-redeem page (mock)
  function handleSimulate() {
    if (!formData.burnContract || !formData.redeemContract || !formData.redeemTokenId) {
      alert('Fill in burn collection, reward collection and select the reward token.');
      return;
    }
    const burnList = formData.allowAll
      ? displayedBurnTokens
      : displayedBurnTokens.filter(t => formData.burnTokenIds.includes(t.tokenId));
    if (burnList.length === 0) {
      alert('Select at least one token to burn (or check Allow all tokens).');
      return;
    }
    const rewardToken = displayedRedeemTokens.find(t => t.tokenId === formData.redeemTokenId);
    if (!rewardToken) {
      alert('Invalid reward token.');
      return;
    }
    const schemeImageUrl = imagePreviewUrl ?? 'https://placekitten.com/600/200';
    const scheme: SimulationScheme = {
      metadata: {
        name: formData.schemeName || 'Burn to Redeem',
        description: formData.schemeDescription || '',
        schemeImageUrl,
      },
      startTime: formData.startTime,
      endTime: formData.endTime,
      totalMax: formData.totalMax,
      perAddressMax: formData.perAddressMax,
      burnTokens: burnList.map(t => ({
        id: t.tokenId,
        name: t.name ?? `#${t.tokenId}`,
        image: pickImageUri(t) ?? 'https://placekitten.com/200/200',
      })),
      rewardToken: {
        id: rewardToken.tokenId,
        name: rewardToken.name ?? `#${rewardToken.tokenId}`,
        image: pickImageUri(rewardToken) ?? 'https://placekitten.com/200/200',
      },
      allowAll: formData.allowAll,
      burnAmount: formData.allowAll ? formData.burnAmount : (formData.burnAmountByTokenId[burnList[0]?.tokenId ?? ''] ?? 1),
      rewardAmount: formData.redeemAmount,
    };
    saveSimulationScheme(scheme);
    router.push('/');
  }

  // Submit — calls factory.create_and_deposit (batched with FA2 operator approval)
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isConnected) {
      await connectWallet();
      return;
    }
    if (!tezos || !userAddress) {
      alert('Wallet not connected.');
      return;
    }
    if (!formData.burnContract || !formData.redeemContract || !formData.redeemTokenId) {
      alert('Fill in all required fields (burn collection, reward collection, reward token).');
      return;
    }
    if (formData.rewardDeposit < formData.redeemAmount) {
      alert(`Reward deposit (${formData.rewardDeposit}) deve ser >= reward amount (${formData.redeemAmount}).`);
      return;
    }
    if (platformFee === null) {
      alert('Platform fee not loaded yet. Please wait.');
      return;
    }

    setLoading(true);
    setCreatedCampaignId(null);

    try {
      const burn_tokens: [number, number][] = formData.allowAll
        ? burnTokens.slice(0, 20).map((t) => [Number(t.tokenId), formData.burnAmount])
        : formData.burnTokenIds.slice(0, 20).map((tid) => [
            Number(tid),
            formData.burnAmountByTokenId[tid] ?? 1,
          ]);

      if (burn_tokens.length === 0) {
        alert('Select at least one burn token.');
        setLoading(false);
        return;
      }

      const { campaignId } = await createAndDeposit(
        tezos,
        userAddress,
        {
          burn_token_contract: formData.burnContract,
          burn_tokens,
          credits_per_redeem: 1,
          reward_token_contract: formData.redeemContract,
          reward_token_id: Number(formData.redeemTokenId),
          reward_amount: formData.redeemAmount,
          reward_deposit: formData.rewardDeposit,
          start_time: formData.startTime ? new Date(formData.startTime).toISOString() : null,
          end_time: formData.endTime ? new Date(formData.endTime).toISOString() : null,
          total_max: formData.totalMax,
          per_address_max: formData.perAddressMax,
        },
        platformFee,
      );

      setCreatedCampaignId(campaignId);
      router.push(`/burn/${campaignId}`);
    } catch (err: any) {
      console.error('Create campaign error:', err);
      alert(`Failed to create campaign: ${err?.message ?? err}`);
    } finally {
      setLoading(false);
    }
  }

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8 bg-[#0a290a] p-6 rounded-xl min-w-0">

      {/* =========== BURN NFT =========== */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold border-b border-[#14532d] pb-2">Burn NFT</h2>

        {/* Collection selector – collections from objkt.com (you created or co-created) */}
        <p className="text-sm text-[#3d9b3d]">Select the collection to burn from (collections you created)</p>
        {isLoadingCollections && <SectionLoader text="Loading your collections from objkt.com..." />}
        {!isLoadingCollections && displayedCollectionsForBurn.length === 0 && isConnected && (
          <p className="text-xs text-[#2d7a2d] py-2">No collections you created found.</p>
        )}
        <div className="grid gap-2">
          {displayedCollectionsForBurn.map(col => (
            <CollectionCard
              key={col.contract}
              collection={col}
              isSelected={formData.burnContract === col.contract}
              onSelect={() => selectBurnCollection(col)}
            />
          ))}
        </div>

        {/* Selected contract indicator */}
        {formData.burnContract && (
          <p className="text-xs text-[#3d9b3d]">
            Selected: <span className="text-[#65ff63]">{formData.burnContract}</span>
          </p>
        )}

        {/* Allow all / specific token – Allow all only when user has ≥1 edition of every token */}
        <div className="flex flex-wrap items-center gap-4">
          <label
            className={`flex items-center gap-2 text-sm ${userHasAllTokensInBurnCollection ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
            title={!userHasAllTokensInBurnCollection ? 'Available only when you own at least one edition of each token in this collection' : undefined}
          >
            <input
              type="radio"
              name="allowAll"
              checked={formData.allowAll}
              onChange={() => userHasAllTokensInBurnCollection && setFormData(prev => ({ ...prev, allowAll: true }))}
              disabled={!userHasAllTokensInBurnCollection}
              className="accent-[#65ff63]"
            />
            <span>Allow all tokens</span>
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="allowAll"
              checked={!formData.allowAll}
              onChange={() => setFormData(prev => ({ ...prev, allowAll: false }))}
              className="accent-[#65ff63]"
            />
            <span>Specific token (multi-select)</span>
          </label>
        </div>
        {formData.burnContract && !userHasAllTokensInBurnCollection && burnTokens.length > 0 && (
          <p className="text-xs text-[#2d7a2d]">
            &quot;Allow all tokens&quot; requires owning at least one edition of every token in this collection.
          </p>
        )}

        {/* Token grid – all tokens you created in this collection (authorize which can be burned) */}
        {!formData.allowAll && (
          <>
            {isLoadingBurnTokens && <SectionLoader text="Loading tokens..." />}
            {!isLoadingBurnTokens && formData.burnContract && (
              <>
                {displayedBurnTokens.length === 0 ? (
                  <p className="text-xs text-[#2d7a2d]">No tokens in this collection (or all editions burned).</p>
                ) : (
                  <>
                    {formData.burnTokenIds.length > 0 && (
                      <p className="text-xs text-[#3d9b3d] mb-1">
                        Selected: {formData.burnTokenIds.length} token{formData.burnTokenIds.length !== 1 ? 's' : ''} (click again to deselect)
                      </p>
                    )}
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                      {displayedBurnTokens.map(token => (
                        <TokenCard
                          key={token.pk}
                          token={token}
                          isSelected={formData.burnTokenIds.includes(token.tokenId)}
                          onSelect={() => selectBurnToken(token)}
                          userQuantity={getUserQuantity(formData.burnContract, token.tokenId)}
                          burnAmount={formData.allowAll ? undefined : (formData.burnAmountByTokenId[token.tokenId] ?? 1)}
                          onBurnAmountChange={formData.allowAll ? undefined : (v => setBurnAmountForToken(token.tokenId, v))}
                        />
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}

        {/* Amount per burn: single when Allow all, per token when Specific */}
        {formData.allowAll ? (
          <label className="flex flex-col text-sm" title="Tokens to burn per redeem">
            Amount per burn
            <span className="text-xs text-[#2d7a2d] font-normal">Tokens to burn per redeem (e.g. 1 = burn 1, get 1 reward)</span>
            <input
              type="number"
              name="burnAmount"
              value={formData.burnAmount}
              onChange={handleChange}
              min={1}
              className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
            />
          </label>
        ) : (
          formData.burnTokenIds.length > 0 && (
            <p className="text-xs text-[#2d7a2d]">Set amount per burn on each selected token card above.</p>
          )
        )}
      </section>

      {/* =========== REWARD NFT =========== */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold border-b border-[#14532d] pb-2">Reward NFT</h2>

        <p className="text-sm text-[#3d9b3d]">Select the collection to reward from (only where you own tokens)</p>
        {isLoadingCollections && <SectionLoader text="Loading your collections from objkt.com..." />}
        {!isLoadingCollections && displayedCollectionsForReward.length === 0 && isConnected && (
          <p className="text-xs text-[#2d7a2d] py-2">No collections where you own tokens (required to give as reward).</p>
        )}
        <div className="grid gap-2">
          {displayedCollectionsForReward.map(col => (
            <CollectionCard
              key={col.contract}
              collection={col}
              isSelected={formData.redeemContract === col.contract}
              onSelect={() => selectRedeemCollection(col)}
            />
          ))}
        </div>

        {formData.redeemContract && (
          <p className="text-xs text-[#3d9b3d]">
            Selected: <span className="text-[#65ff63]">{formData.redeemContract}</span>
          </p>
        )}

        {/* Token selector for reward – only tokens you own (you must hold to transfer); click again to deselect */}
        <p className="text-sm text-[#3d9b3d]">Select the reward token (only tokens you own, click again to deselect)</p>
        {isLoadingRedeemTokens && <SectionLoader text="Loading tokens..." />}
        {!isLoadingRedeemTokens && formData.redeemContract && (
          <>
            {displayedRedeemTokens.length === 0 ? (
              <p className="text-xs text-[#2d7a2d]">No tokens you own in this collection.</p>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {displayedRedeemTokens.map(token => (
                  <TokenCard
                    key={token.pk}
                    token={token}
                    isSelected={formData.redeemTokenId === token.tokenId}
                    onSelect={() => selectRedeemToken(token)}
                    userQuantity={getUserQuantity(formData.redeemContract, token.tokenId)}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {formData.redeemTokenId && (
          <p className="text-xs text-[#3d9b3d]">
            Token ID: <span className="text-[#65ff63]">{formData.redeemTokenId}</span>
          </p>
        )}

        <label className="flex flex-col text-sm" title="How many reward tokens the user receives per redeem">
          Editions per redeem
          <span className="text-xs text-[#2d7a2d] font-normal">Editions given per redeem (e.g. 1 = one NFT, 2 = two NFTs)</span>
          <input
            type="number"
            name="redeemAmount"
            value={formData.redeemAmount}
            onChange={handleChange}
            min={1}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
          />
        </label>

        <label className="flex flex-col text-sm" title="Total reward tokens to deposit in the factory">
          Reward deposit
          <span className="text-xs text-[#2d7a2d] font-normal">
            Total reward tokens to deposit (must be &ge; editions per redeem). E.g. deposit 10 tokens with editions 1 = 10 redeems possible.
          </span>
          <input
            type="number"
            name="rewardDeposit"
            value={formData.rewardDeposit}
            onChange={handleChange}
            min={formData.redeemAmount || 1}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
          />
        </label>
      </section>

      {/* =========== TIME WINDOW =========== */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold border-b border-[#14532d] pb-2">Time Window</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col text-sm">
            Start Time
            <input
              type="datetime-local"
              name="startTime"
              value={formData.startTime}
              onChange={handleChange}
              className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
            />
          </label>
          <label className="flex flex-col text-sm">
            End Time
            <input
              type="datetime-local"
              name="endTime"
              value={formData.endTime}
              onChange={handleChange}
              className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
            />
          </label>
        </div>
      </section>

      {/* =========== LIMITS =========== */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold border-b border-[#14532d] pb-2">Limits</h2>
        <p className="text-xs text-[#2d7a2d]">
          <strong>Total max:</strong> Maximum total redeems allowed in this scheme (0 = unlimited). E.g. 100 = only 100 redeems in total.
        </p>
        <p className="text-xs text-[#2d7a2d]">
          <strong>Max per address:</strong> Maximum redeems per wallet (0 = unlimited). E.g. 1 = each wallet can redeem only once.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col text-sm">
            Total max
            <input
              type="number"
              name="totalMax"
              value={formData.totalMax}
              onChange={handleChange}
              min={0}
              className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
            />
          </label>
          <label className="flex flex-col text-sm">
            Max per address
            <input
              type="number"
              name="perAddressMax"
              value={formData.perAddressMax}
              onChange={handleChange}
              min={0}
              className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
            />
          </label>
        </div>
      </section>

      {/* =========== METADATA =========== */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold border-b border-[#14532d] pb-2">Metadata</h2>
        <p className="text-xs text-[#2d7a2d]">
          Scheme name, description and image appear on the burn-to-redeem page (header/banner).
        </p>
        <label className="flex flex-col text-sm">
          Name
          <input
            type="text"
            name="schemeName"
            value={formData.schemeName}
            onChange={handleChange}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          Description
          <textarea
            name="schemeDescription"
            value={formData.schemeDescription}
            onChange={handleChange}
            rows={3}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          Image
          <input
            type="file"
            name="schemeImage"
            accept="image/*"
            onChange={handleImageChange}
            className="mt-1 text-sm text-[#65ff63]"
          />
        </label>
        {imagePreviewUrl && (
          <img src={imagePreviewUrl} alt="Preview" className="mt-2 h-24 w-auto rounded" />
        )}
      </section>

      {/* =========== PLATFORM FEE =========== */}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold border-b border-[#14532d] pb-2">Platform Fee</h2>
        {isLoadingFee ? (
          <SectionLoader text="Loading platform fee from factory..." />
        ) : platformFee !== null ? (
          <p className="text-sm text-[#3d9b3d]">
            Taxa: <span className="text-[#65ff63] font-bold">{(platformFee / 1_000_000).toFixed(6)} tez</span>
            <span className="text-xs text-[#2d7a2d] ml-2">({platformFee} mutez) — charged when creating the campaign</span>
          </p>
        ) : (
          <p className="text-xs text-amber-400">Could not load fee. Connect wallet and try again.</p>
        )}
        <p className="text-xs text-[#2d7a2d]">
          Factory: <span className="text-[#3d9b3d]">{FACTORY_ADDRESS}</span>
        </p>
      </section>

      {/* =========== SUBMIT / SIMULATE =========== */}
      <div className="flex flex-wrap gap-3 mt-2">
        <button
          type="button"
          onClick={handleSimulate}
          className="px-6 py-3 bg-[#14532d] hover:bg-[#166534] border border-[#65ff63] rounded-lg text-base font-semibold text-[#65ff63] transition-colors"
        >
          Simulate Burn-to-Redeem page
        </button>
        <button
          type="submit"
          className="px-6 py-3 bg-green-800 hover:bg-green-700 rounded-lg text-base font-semibold transition-colors disabled:opacity-50"
          disabled={loading || platformFee === null}
        >
          {loading ? 'Creating campaign...' : 'Create Campaign (on-chain)'}
        </button>
      </div>

      {createdCampaignId !== null && (
        <div className="p-4 rounded-lg bg-[#0a290a] border border-[#65ff63] text-sm">
          <p className="text-[#65ff63] font-bold">Campaign created successfully!</p>
          <p className="text-[#3d9b3d] mt-1">
            ID: <span className="text-[#65ff63]">{createdCampaignId}</span>
          </p>
          <p className="text-[#3d9b3d] mt-1">
            Link: <a href={`/burn/${createdCampaignId}`} className="text-[#65ff63] underline">/burn/{createdCampaignId}</a>
          </p>
        </div>
      )}
    </form>
  );
}
