"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTezos } from '@/context/tezos-context';
import {
  fetchAllUserCollections,
  fetchCollectionTokens,
  fetchHeldTokens,
  type ObjktCollection,
  type ObjktToken,
  type ObjktHeldToken,
} from '@/lib/objkt';
import { isShadownet } from '@/lib/objkt-endpoint';
import { fetchFa2TokensFromRpc } from '@/lib/fa2-rpc';
import {
  getPlatformFee,
  createAndDeposit,
} from '@/lib/factory';

import { StepBurnCollection } from './_components/step-burn-collection';
import { StepBurnTokens } from './_components/step-burn-tokens';
import { StepRewardCollection } from './_components/step-reward-collection';
import { StepRewardToken } from './_components/step-reward-token';
import { StepTimeWindow } from './_components/step-time-window';
import { StepLimits } from './_components/step-limits';
import { StepReview } from './_components/step-review';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface WizardFormData {
  burnContract: string;
  allowAll: boolean;
  burnTokenIds: string[];
  burnAmountByTokenId: Record<string, number>;
  burnAmount: number;
  creditsPerRedeem: number;
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  startTime: string;
  endTime: string;
  totalMax: number;
  perAddressMax: number;
}

const TOTAL_STEPS = 7;

const STEP_LABELS = [
  'Burn Collection',
  'Burn Tokens',
  'Reward Collection',
  'Reward Token',
  'Time Window',
  'Limits',
  'Review',
];

// ---------------------------------------------------------------------------
// Progress bar
// ---------------------------------------------------------------------------

function ProgressBar({ currentStep }: { currentStep: number }) {
  return (
    <div className="flex items-center gap-1 w-full">
      {STEP_LABELS.map((label, i) => {
        const stepNum = i + 1;
        const isActive = stepNum === currentStep;
        const isDone = stepNum < currentStep;
        return (
          <div key={label} className="flex-1 flex flex-col items-center gap-1">
            <div
              className={`w-full h-1.5 rounded-full transition-colors ${
                isDone
                  ? 'bg-[#65ff63]'
                  : isActive
                    ? 'bg-[#3d9b3d]'
                    : 'bg-[#14532d]'
              }`}
            />
            <span
              className={`text-[10px] leading-tight text-center hidden sm:block ${
                isActive ? 'text-[#65ff63]' : isDone ? 'text-[#3d9b3d]' : 'text-[#2d7a2d]'
              }`}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Wizard page
// ---------------------------------------------------------------------------

export default function CreateWizardPage() {
  const router = useRouter();
  const { tezos, userAddress, isConnected, isConnecting, connectWallet, disconnectWallet } = useTezos();

  // Current step (1-based)
  const [step, setStep] = useState(1);

  // Form data
  const [formData, setFormData] = useState<WizardFormData>({
    burnContract: '',
    allowAll: true,
    burnTokenIds: [],
    burnAmountByTokenId: {},
    burnAmount: 1,
    creditsPerRedeem: 1,
    redeemContract: '',
    redeemTokenId: '',
    redeemAmount: 1,
    rewardDeposit: 1,
    startTime: '',
    endTime: '',
    totalMax: 0,
    perAddressMax: 0,
  });

  // Platform fee
  const [platformFee, setPlatformFee] = useState<number | null>(null);
  const [isLoadingFee, setIsLoadingFee] = useState(false);

  // Collections & held tokens
  const [collections, setCollections] = useState<ObjktCollection[]>([]);
  const [heldTokens, setHeldTokens] = useState<ObjktHeldToken[]>([]);
  const [ownedContractAddresses, setOwnedContractAddresses] = useState<Set<string>>(new Set());
  const [isLoadingCollections, setIsLoadingCollections] = useState(false);

  // Burn tokens
  const [burnTokens, setBurnTokens] = useState<ObjktToken[]>([]);
  const [isLoadingBurnTokens, setIsLoadingBurnTokens] = useState(false);

  // Redeem tokens
  const [redeemTokens, setRedeemTokens] = useState<ObjktToken[]>([]);
  const [isLoadingRedeemTokens, setIsLoadingRedeemTokens] = useState(false);

  // Submit state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCampaignId, setCreatedCampaignId] = useState<number | null>(null);

  // Track selected collection objects for name display
  const [selectedBurnCollection, setSelectedBurnCollection] = useState<ObjktCollection | null>(null);
  const [selectedRewardCollection, setSelectedRewardCollection] = useState<ObjktCollection | null>(null);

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

  // Load platform fee
  useEffect(() => {
    if (!tezos) return;
    setIsLoadingFee(true);
    getPlatformFee(tezos)
      .then(fee => setPlatformFee(fee))
      .catch(err => console.warn('Could not load platform fee:', err))
      .finally(() => setIsLoadingFee(false));
  }, [tezos]);

  // Auto-disable allowAll if user doesn't hold all tokens
  useEffect(() => {
    if (
      formData.allowAll &&
      formData.burnContract &&
      burnTokens.length > 0 &&
      !burnTokens.every(t => isTokenHeldByUser(formData.burnContract, t.tokenId))
    ) {
      setFormData(prev => ({ ...prev, allowAll: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.burnContract, formData.allowAll, burnTokens, heldTokens]);

  // -----------------------------------------------------------------------
  // Derived data
  // -----------------------------------------------------------------------
  const excludeOpenObjkt = (c: ObjktCollection) => !c.name?.toLowerCase().includes('open objkt');

  const displayedCollectionsForBurn = collections.filter(excludeOpenObjkt);

  // Reward list: collections where user owns tokens, plus the burn contract so the same contract can be selected (e.g. burn token A, reward token B from same FA2)
  const displayedCollectionsForReward = collections
    .filter(
      c =>
        ownedContractAddresses.has(c.contract) ||
        (!!formData.burnContract && c.contract === formData.burnContract),
    )
    .filter(excludeOpenObjkt);

  function isTokenHeldByUser(contract: string, tokenId: string) {
    return heldTokens.some(h => h.faContract === contract && String(h.tokenId) === String(tokenId));
  }

  function getUserQuantity(contract: string, tokenId: string): number | undefined {
    const h = heldTokens.find(ht => ht.faContract === contract && String(ht.tokenId) === String(tokenId));
    return h ? h.quantity : undefined;
  }

  // On Shadownet heldTokens is empty (TzKT doesn't index balances); redeemTokens are loaded via RPC so show them all
  const hasIndexedBalancesForReward = formData.redeemContract
    ? heldTokens.some(h => h.faContract === formData.redeemContract)
    : false;
  const displayedRedeemTokens =
    hasIndexedBalancesForReward
      ? redeemTokens.filter(t => isTokenHeldByUser(formData.redeemContract, t.tokenId))
      : redeemTokens;

  const userHasAllTokensInBurnCollection =
    !!formData.burnContract &&
    burnTokens.length > 0 &&
    burnTokens.every(t => isTokenHeldByUser(formData.burnContract, t.tokenId));

  const rewardToken = displayedRedeemTokens.find(t => t.tokenId === formData.redeemTokenId) ?? null;

  // When reward collection is the same as burn collection, tokens selected for burn cannot be selected as reward
  const rewardStepDisabledTokenIds: string[] =
    formData.burnContract && formData.redeemContract && formData.burnContract === formData.redeemContract
      ? formData.allowAll
        ? burnTokens.map(t => String(t.tokenId))
        : formData.burnTokenIds.map(id => String(id))
      : [];

  // -----------------------------------------------------------------------
  // Token loading helpers
  // -----------------------------------------------------------------------
  async function loadTokensForContract(
    contract: string,
    target: 'burn' | 'redeem',
    options?: { burnCollection?: ObjktCollection },
  ) {
    const setTokens = target === 'burn' ? setBurnTokens : setRedeemTokens;
    const setLoading = target === 'burn' ? setIsLoadingBurnTokens : setIsLoadingRedeemTokens;
    setLoading(true);
    try {
      let tokens = await fetchCollectionTokens(contract, 500, userAddress ?? undefined);
      // Shadownet TzKT does not index token balances; read from contract via RPC when empty
      if (tokens.length === 0 && tezos && userAddress && isShadownet(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)) {
        try {
          tokens = await fetchFa2TokensFromRpc(tezos, contract, userAddress);
        } catch (rpcErr) {
          console.error('FA2 RPC fallback:', rpcErr);
        }
      }
      if (target === 'burn' && options?.burnCollection && userAddress) {
        const col = options.burnCollection;
        const isCollaborative = col.creatorAddress != null && col.creatorAddress !== userAddress;
        if (isCollaborative) {
          tokens = tokens.filter(t => t.creatorAddresses?.includes(userAddress) ?? false);
        }
      }
      setTokens(tokens);
    } catch (err) {
      console.error(`Error loading ${target} tokens:`, err);
      setTokens([]);
    } finally {
      setLoading(false);
    }
  }

  // -----------------------------------------------------------------------
  // Step handlers
  // -----------------------------------------------------------------------
  function selectBurnCollection(col: ObjktCollection) {
    if (formData.burnContract === col.contract) {
      setFormData(prev => ({ ...prev, burnContract: '', burnTokenIds: [], burnAmountByTokenId: {} }));
      setBurnTokens([]);
      setSelectedBurnCollection(null);
      return;
    }
    setFormData(prev => ({ ...prev, burnContract: col.contract, burnTokenIds: [], burnAmountByTokenId: {} }));
    setSelectedBurnCollection(col);
    loadTokensForContract(col.contract, 'burn', { burnCollection: col });
  }

  function selectRedeemCollection(col: ObjktCollection) {
    if (formData.redeemContract === col.contract) {
      setFormData(prev => ({ ...prev, redeemContract: '', redeemTokenId: '' }));
      setRedeemTokens([]);
      setSelectedRewardCollection(null);
      return;
    }
    setFormData(prev => ({ ...prev, redeemContract: col.contract, redeemTokenId: '' }));
    setSelectedRewardCollection(col);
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
    setFormData(prev => {
      const isDeselecting = prev.redeemTokenId === token.tokenId;
      if (isDeselecting) {
        return { ...prev, redeemTokenId: '' };
      }
      const qty = getUserQuantity(prev.redeemContract, token.tokenId);
      const maxDeposit = qty ?? Infinity;
      const minDeposit = prev.redeemAmount || 1;
      const clampedDeposit = Math.min(Math.max(prev.rewardDeposit, minDeposit), maxDeposit);
      return {
        ...prev,
        redeemTokenId: token.tokenId,
        rewardDeposit: clampedDeposit,
      };
    });
  }

  // -----------------------------------------------------------------------
  // Validation per step
  // -----------------------------------------------------------------------
  function canProceed(): boolean {
    switch (step) {
      case 1:
        return !!formData.burnContract;
      case 2:
        return formData.allowAll || formData.burnTokenIds.length > 0;
      case 3:
        return !!formData.redeemContract;
      case 4:
        const rewardQty = formData.redeemTokenId
          ? getUserQuantity(formData.redeemContract, formData.redeemTokenId)
          : undefined;
        const depositWithinLimit = rewardQty == null || formData.rewardDeposit <= rewardQty;
        return (
          !!formData.redeemTokenId &&
          formData.rewardDeposit >= formData.redeemAmount &&
          depositWithinLimit &&
          !rewardStepDisabledTokenIds.includes(formData.redeemTokenId)
        );
      case 5:
        return true;
      case 6:
        return true;
      default:
        return true;
    }
  }

  // -----------------------------------------------------------------------
  // Submit
  // -----------------------------------------------------------------------
  async function handleSubmit() {
    if (!isConnected) {
      await connectWallet();
      return;
    }
    if (!tezos || !userAddress) {
      alert('Wallet not connected.');
      return;
    }
    if (!formData.burnContract || !formData.redeemContract || !formData.redeemTokenId) {
      alert('Fill in all required fields.');
      return;
    }
    if (formData.rewardDeposit < formData.redeemAmount) {
      alert(`Reward deposit (${formData.rewardDeposit}) must be >= reward amount (${formData.redeemAmount}).`);
      return;
    }
    if (platformFee === null) {
      alert('Platform fee not loaded yet. Please wait.');
      return;
    }

    setIsSubmitting(true);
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
        setIsSubmitting(false);
        return;
      }

      const { campaignId } = await createAndDeposit(
        tezos,
        userAddress,
        {
          burn_token_contract: formData.burnContract,
          burn_tokens,
          credits_per_redeem: formData.creditsPerRedeem,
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
      setIsSubmitting(false);
    }
  }

  // -----------------------------------------------------------------------
  // Render current step
  // -----------------------------------------------------------------------
  function renderStep() {
    switch (step) {
      case 1:
        return (
          <StepBurnCollection
            collections={displayedCollectionsForBurn}
            isLoading={isLoadingCollections}
            isConnected={isConnected}
            selectedContract={formData.burnContract}
            onSelectCollection={selectBurnCollection}
          />
        );
      case 2:
        return (
          <StepBurnTokens
            burnContract={formData.burnContract}
            allowAll={formData.allowAll}
            burnTokenIds={formData.burnTokenIds}
            burnAmountByTokenId={formData.burnAmountByTokenId}
            burnAmount={formData.burnAmount}
            creditsPerRedeem={formData.creditsPerRedeem}
            burnTokens={burnTokens}
            isLoadingBurnTokens={isLoadingBurnTokens}
            userHasAllTokens={userHasAllTokensInBurnCollection}
            onSetAllowAll={val => setFormData(prev => ({ ...prev, allowAll: val }))}
            onSelectBurnToken={selectBurnToken}
            onSetBurnAmountForToken={setBurnAmountForToken}
            onSetBurnAmount={val => setFormData(prev => ({ ...prev, burnAmount: val }))}
            onSetCreditsPerRedeem={val => setFormData(prev => ({ ...prev, creditsPerRedeem: val }))}
            getUserQuantity={getUserQuantity}
          />
        );
      case 3:
        return (
          <StepRewardCollection
            collections={displayedCollectionsForReward}
            isLoading={isLoadingCollections}
            isConnected={isConnected}
            selectedContract={formData.redeemContract}
            onSelectCollection={selectRedeemCollection}
          />
        );
      case 4:
        return (
          <StepRewardToken
            redeemContract={formData.redeemContract}
            redeemTokenId={formData.redeemTokenId}
            redeemAmount={formData.redeemAmount}
            rewardDeposit={formData.rewardDeposit}
            redeemTokens={displayedRedeemTokens}
            isLoadingRedeemTokens={isLoadingRedeemTokens}
            disabledTokenIds={rewardStepDisabledTokenIds}
            onSelectRedeemToken={selectRedeemToken}
            onSetRedeemAmount={val => setFormData(prev => ({ ...prev, redeemAmount: val }))}
            onSetRewardDeposit={val => setFormData(prev => ({ ...prev, rewardDeposit: val }))}
            getUserQuantity={getUserQuantity}
          />
        );
      case 5:
        return (
          <StepTimeWindow
            startTime={formData.startTime}
            endTime={formData.endTime}
            onSetStartTime={val => setFormData(prev => ({ ...prev, startTime: val }))}
            onSetEndTime={val => setFormData(prev => ({ ...prev, endTime: val }))}
          />
        );
      case 6:
        return (
          <StepLimits
            totalMax={formData.totalMax}
            perAddressMax={formData.perAddressMax}
            creditsPerRedeem={formData.creditsPerRedeem}
            onSetTotalMax={val => setFormData(prev => ({ ...prev, totalMax: val }))}
            onSetPerAddressMax={val => setFormData(prev => ({ ...prev, perAddressMax: val }))}
            onSetCreditsPerRedeem={val => setFormData(prev => ({ ...prev, creditsPerRedeem: val }))}
          />
        );
      case 7:
        return (
          <StepReview
            burnContract={formData.burnContract}
            allowAll={formData.allowAll}
            burnTokenIds={formData.burnTokenIds}
            burnAmountByTokenId={formData.burnAmountByTokenId}
            burnAmount={formData.burnAmount}
            creditsPerRedeem={formData.creditsPerRedeem}
            redeemContract={formData.redeemContract}
            redeemTokenId={formData.redeemTokenId}
            redeemAmount={formData.redeemAmount}
            rewardDeposit={formData.rewardDeposit}
            startTime={formData.startTime}
            endTime={formData.endTime}
            totalMax={formData.totalMax}
            perAddressMax={formData.perAddressMax}
            burnCollectionName={selectedBurnCollection?.name ?? null}
            rewardCollectionName={selectedRewardCollection?.name ?? null}
            rewardToken={rewardToken}
            burnTokens={burnTokens}
            platformFee={platformFee}
            isLoadingFee={isLoadingFee}
            isSubmitting={isSubmitting}
            createdCampaignId={createdCampaignId}
            onSubmit={handleSubmit}
          />
        );
      default:
        return null;
    }
  }

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <div className="h-screen bg-black flex flex-col text-[#65ff63] font-mono min-h-0">
      {/* Header */}
      <header className="shrink-0 w-full max-w-4xl mx-auto px-4 py-4 flex justify-between items-center border-b border-[#14532d]">
        <h1 className="text-2xl sm:text-3xl">Create Campaign</h1>
        <div>
          {!isConnected ? (
            <button
              onClick={connectWallet}
              className="px-6 py-2 bg-green-800 hover:bg-green-700 rounded"
              disabled={isConnecting}
            >
              {isConnecting ? 'Connecting...' : 'Connect Wallet'}
            </button>
          ) : (
            <div className="flex items-center gap-4">
              <span className="text-sm truncate max-w-[140px] sm:max-w-none">{userAddress}</span>
              <button
                onClick={disconnectWallet}
                className="px-4 py-1 bg-red-800 hover:bg-red-700 rounded text-sm shrink-0"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Progress bar */}
      <div className="shrink-0 w-full max-w-4xl mx-auto px-4 pt-4 pb-2">
        <ProgressBar currentStep={step} />
        <p className="text-xs text-[#3d9b3d] mt-2 text-center">
          Step {step} of {TOTAL_STEPS}
        </p>
      </div>

      {/* Step content */}
      <div className="flex-1 min-h-0 overflow-y-auto w-full">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="bg-[#0a290a] p-6 rounded-xl">
            {renderStep()}
          </div>
        </div>
      </div>

      {/* Navigation buttons */}
      <div className="shrink-0 border-t border-[#14532d] bg-black">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <button
            type="button"
            onClick={() => setStep(s => Math.max(1, s - 1))}
            disabled={step === 1}
            className="px-5 py-2.5 border border-[#14532d] hover:border-[#3d9b3d] rounded-lg text-sm font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Back
          </button>

          {step < TOTAL_STEPS ? (
            <button
              type="button"
              onClick={() => setStep(s => Math.min(TOTAL_STEPS, s + 1))}
              disabled={!canProceed()}
              className="px-5 py-2.5 bg-[#14532d] hover:bg-[#166534] border border-[#65ff63] rounded-lg text-sm font-semibold text-[#65ff63] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          ) : (
            <span className="text-xs text-[#2d7a2d]">Use the button above to submit</span>
          )}
        </div>
      </div>
    </div>
  );
}
