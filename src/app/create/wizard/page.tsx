"use client";

import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useTezos } from '@/context/tezos-context';
import {
  fetchAllUserCollections,
  fetchCollectionTokens,
  fetchHeldTokens,
  type ObjktCollection,
  type ObjktToken,
  type ObjktHeldToken,
} from '@/lib/objkt';
import { getRpcUrl, isShadownet } from '@/lib/objkt-endpoint';
import { isFa2CollectionEmpty, fetchFa2TokensFromRpc } from '@/lib/fa2-rpc';
import {
  getPlatformFee,
  getRedeemFeeDefault,
  getRedeemPlatformSurcharge,
  getRedeemMinFeeSplit,
  getRedeemFeeSplit,
  getMaxCreateBurnItems,
  computeRedeemAmountBreakdown,
  createAndDeposit,
  getNextCampaignId,
  DEFAULT_MAX_CREATE_BURN_ITEMS,
} from '@/lib/factory';
import {
  buildProjectedSlug,
  slugifyBase,
  validateCampaignName,
  validateSlugBase,
} from '@/lib/campaign-slug';

import { StepBurnCollection } from './_components/step-burn-collection';
import { StepBurnTokens } from './_components/step-burn-tokens';
import { StepRewardCollection } from './_components/step-reward-collection';
import { StepRewardToken } from './_components/step-reward-token';
import { StepLimits } from './_components/step-limits';
import { StepReview } from './_components/step-review';
import { WizardFocusReporter, WizardLog, WizardMobileAlertBanner, WizardReviewActions, WizardStepActions } from './_components/step-layout';
import { TxConfirmDialog } from '@/components/ui/tx-confirm-dialog';
import { AppChrome } from '@/components/layout/app-chrome';
import { ChromeWalletControl } from '@/components/layout/chrome-wallet';
import { LCD_CHROME_HEADER_TEXT } from '@/lib/lcd-chrome';
import { formatTezLabelFromMutez } from '@/lib/format-tez';
import {
  getPreviewValidationError,
  getRewardCapacityNotice,
  getBurnRecipeNotice,
  getLimitsRecipeNotice,
  getRewardRecipeNotice,
  getTimeWindowError,
  getWizardStepIssues,
  guideNotice,
  computeRewardCapacity,
  maxCreditsFromBurnSupply,
  normalizeNat,
  type WizardNotice,
} from './_lib/wizard-validation';
import {
  clearCampaignPreviewDraft,
  loadCampaignPreviewDraft,
  objktTokenToPreviewToken,
  previewTokenToObjktToken,
  PREVIEW_RESTORE_WIZARD_STEP,
  saveCampaignPreviewDraft,
  stubCollectionFromDraft,
  type CampaignPreviewDraft,
} from '@/lib/campaign-preview-draft';

const TOTAL_STEPS = 6;

interface WizardFormData {
  campaignName: string;
  slugBase: string;
  burnContract: string;
  burnTokenIds: string[];
  burnAmountByTokenId: Record<string, number>;
  creditsPerRedeem: number;
  redeemContract: string;
  redeemTokenId: string;
  redeemAmount: number;
  rewardDeposit: number;
  redeemFeeTez: number;
  startTime: string;
  endTime: string;
  perAddressMax: number;
}

const APP_RPC_URL = getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL);

function stepSegmentClass(stepNum: number, currentStep: number, hasError: boolean): string {
  if (hasError && stepNum === currentStep) return 'bg-amber-400';
  if (hasError) return 'bg-amber-400/70';
  if (stepNum === currentStep) return 'bg-[#65ff63]/60';
  if (stepNum < currentStep) return 'bg-[#65ff63]';
  return 'bg-[#65ff63]/15';
}

// ---------------------------------------------------------------------------
// Progress bar
// ---------------------------------------------------------------------------

function ProgressBar({
  currentStep,
  errorSteps = [],
  onStepClick,
}: {
  currentStep: number;
  errorSteps?: number[];
  onStepClick?: (step: number) => void;
}) {
  const currentHasError = errorSteps.includes(currentStep);
  return (
    <>
      {/* Mobile: compact Step N of 6 + single track (segments remain tappable) */}
      <div className="flex flex-col gap-1 sm:hidden">
        <p className={`${LCD_CHROME_HEADER_TEXT} text-center ${currentHasError ? 'text-amber-400' : 'text-[#65ff63]'}`}>
          Step {currentStep} of {TOTAL_STEPS}
        </p>
        <div
          className="flex items-center gap-1"
          role="navigation"
          aria-label="Wizard steps"
        >
          {Array.from({ length: TOTAL_STEPS }, (_, i) => {
            const stepNum = i + 1
            const isActive = stepNum === currentStep
            const hasError = errorSteps.includes(stepNum)
            return (
              <button
                key={stepNum}
                type="button"
                onClick={() => onStepClick?.(stepNum)}
                aria-label={`Step ${stepNum}`}
                aria-current={isActive ? 'step' : undefined}
                aria-invalid={hasError || undefined}
                className="min-h-11 flex-1 py-2"
              >
                <div className={`h-1.5 w-full transition-colors ${stepSegmentClass(stepNum, currentStep, hasError)}`} />
              </button>
            )
          })}
        </div>
      </div>

      {/* Desktop: numbered 01–06 rail */}
      <div className="hidden items-center gap-1 w-full sm:flex">
        {Array.from({ length: TOTAL_STEPS }, (_, i) => {
          const stepNum = i + 1
          const isActive = stepNum === currentStep
          const isDone = stepNum < currentStep
          const hasError = errorSteps.includes(stepNum)
          return (
            <button
              key={stepNum}
              type="button"
              onClick={() => onStepClick?.(stepNum)}
              aria-label={`Step ${stepNum}`}
              aria-current={isActive ? 'step' : undefined}
              aria-invalid={hasError || undefined}
              className="flex flex-1 cursor-pointer flex-col items-center gap-1.5 transition-opacity hover:opacity-90"
            >
              <div className={`h-1 w-full transition-colors ${stepSegmentClass(stepNum, currentStep, hasError)}`} />
              <span
                className={`${LCD_CHROME_HEADER_TEXT} tabular-nums ${
                  hasError
                    ? 'text-amber-400'
                    : isActive
                      ? 'text-[#65ff63]'
                      : isDone
                        ? 'text-zinc-400'
                        : 'text-zinc-600'
                }`}
              >
                {String(stepNum).padStart(2, '0')}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Wizard page
// ---------------------------------------------------------------------------

export default function CreateWizardPage() {
  const router = useRouter();
  const { tezos, userAddress, isConnected, isConnecting, connectWallet, disconnectWallet } = useTezos();

  // Current step (1-based)
  const [step, setStep] = useState(1);
  /** Steps the user has opened. Tabs stay quiet until then; review reveals every step. */
  const [revealedSteps, setRevealedSteps] = useState<number[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  /** Submit, preview, or deploy failure that is not already a step issue. */
  const [actionNotice, setActionNotice] = useState<WizardNotice | null>(null);

  // Form data
  const [formData, setFormData] = useState<WizardFormData>({
    campaignName: '',
    slugBase: '',
    burnContract: '',
    burnTokenIds: [],
    burnAmountByTokenId: {},
    creditsPerRedeem: 1,
    redeemContract: '',
    redeemTokenId: '',
    redeemAmount: 1,
    rewardDeposit: 1,
    redeemFeeTez: 0,
    startTime: '',
    endTime: '',
    perAddressMax: 0,
  });
  const [slugBaseTouched, setSlugBaseTouched] = useState(false);
  const [projectedSlug, setProjectedSlug] = useState<string | null>(null);

  // Platform fee + create burn-items cap
  const [platformFee, setPlatformFee] = useState<number | null>(null);
  const [isLoadingFee, setIsLoadingFee] = useState(false);
  const [maxCreateBurnItems, setMaxCreateBurnItems] = useState(DEFAULT_MAX_CREATE_BURN_ITEMS);

  // Pre-signature cost-preview dialog for campaign creation.
  const [createConfirmOpen, setCreateConfirmOpen] = useState(false);

  // Redeem fee min (when creator chooses 0) + on-chain splits
  const [redeemFeeDefaultMutez, setRedeemFeeDefaultMutez] = useState<number | null>(null);
  const [redeemPlatformSurchargePerThousand, setRedeemPlatformSurchargePerThousand] = useState<number | null>(null);
  const [redeemMinFeeCommunityPerThousand, setRedeemMinFeeCommunityPerThousand] = useState<number | null>(null);
  const [redeemFeeSplit, setRedeemFeeSplit] = useState<{
    community: number;
    creator: number;
    platform: number;
  } | null>(null);

  // Collections & held tokens
  const [collections, setCollections] = useState<ObjktCollection[]>([]);
  const [heldTokens, setHeldTokens] = useState<ObjktHeldToken[]>([]);
  const [ownedContractAddresses, setOwnedContractAddresses] = useState<Set<string>>(new Set());
  const [isLoadingCollections, setIsLoadingCollections] = useState(false);
  const [collectionsError, setCollectionsError] = useState<string | null>(null);

  // Burn tokens
  const [burnTokens, setBurnTokens] = useState<ObjktToken[]>([]);
  const [isLoadingBurnTokens, setIsLoadingBurnTokens] = useState(false);
  const [burnTokensError, setBurnTokensError] = useState<string | null>(null);
  const [burnCollectionEmpty, setBurnCollectionEmpty] = useState(false);
  const [burnSelectionWarning, setBurnSelectionWarning] = useState<string | null>(null);

  // Redeem tokens
  const [redeemTokens, setRedeemTokens] = useState<ObjktToken[]>([]);
  const [isLoadingRedeemTokens, setIsLoadingRedeemTokens] = useState(false);
  const [redeemTokensError, setRedeemTokensError] = useState<string | null>(null);
  const [redeemCollectionEmpty, setRedeemCollectionEmpty] = useState(false);

  // Submit state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCampaignId, setCreatedCampaignId] = useState<number | null>(null);
  const [createdCampaignSlug, setCreatedCampaignSlug] = useState<string | null>(null);

  // Track selected collection objects for name display
  const [selectedBurnCollection, setSelectedBurnCollection] = useState<ObjktCollection | null>(null);
  const [selectedRewardCollection, setSelectedRewardCollection] = useState<ObjktCollection | null>(null);
  const collectionsRequestIdRef = useRef(0);
  const burnTokensRequestIdRef = useRef(0);
  const redeemTokensRequestIdRef = useRef(0);
  const draftRestoredRef = useRef(false);
  /** After preview restore, reload token lists once wallet + collections are ready. */
  const tokenReloadPendingRef = useRef(false);

  // -----------------------------------------------------------------------
  // Restore form from preview draft (sessionStorage) after Preview → Wizard
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (draftRestoredRef.current) return;
    const draft = loadCampaignPreviewDraft();
    if (!draft?.form.burnContract) return;

    draftRestoredRef.current = true;
    tokenReloadPendingRef.current = true;

    setFormData({ ...draft.form });
    setStep(PREVIEW_RESTORE_WIZARD_STEP);
    setRevealedSteps([1, 2, 3, 4, 5, 6]);
    if (draft.form.slugBase) setSlugBaseTouched(true);
    if (draft.redeemFeeDefaultMutez != null) {
      setRedeemFeeDefaultMutez(draft.redeemFeeDefaultMutez);
    }

    setBurnTokens(
      draft.burnTokens.map(t => previewTokenToObjktToken(t, draft.form.burnContract)),
    );
    if (draft.rewardToken) {
      setRedeemTokens([
        previewTokenToObjktToken(draft.rewardToken, draft.form.redeemContract),
      ]);
    }

    const burnName = draft.burnTokens[0]?.collectionName ?? null;
    const rewardName = draft.rewardToken?.collectionName ?? null;
    if (draft.form.burnContract) {
      setSelectedBurnCollection(
        stubCollectionFromDraft(draft.form.burnContract, burnName),
      );
    }
    if (draft.form.redeemContract) {
      setSelectedRewardCollection(
        stubCollectionFromDraft(draft.form.redeemContract, rewardName),
      );
    }
  }, []);

  // -----------------------------------------------------------------------
  // Load collections when wallet connects
  // -----------------------------------------------------------------------
  const loadCollections = useCallback(async (address: string) => {
    const requestId = collectionsRequestIdRef.current + 1;
    collectionsRequestIdRef.current = requestId;
    setIsLoadingCollections(true);
    setCollectionsError(null);
    try {
      const [cols, held] = await Promise.all([
        fetchAllUserCollections(address),
        fetchHeldTokens(address),
      ]);
      if (requestId !== collectionsRequestIdRef.current) return;
      setCollections(cols);
      setHeldTokens(held);
      setOwnedContractAddresses(new Set(held.map(h => h.faContract)));
    } catch (err) {
      if (requestId !== collectionsRequestIdRef.current) return;
      console.error('Error loading collections from objkt:', err);
      setCollections([]);
      setHeldTokens([]);
      setOwnedContractAddresses(new Set());
      setCollectionsError('Could not load collections from Objkt. Please retry.');
    } finally {
      if (requestId !== collectionsRequestIdRef.current) return;
      setIsLoadingCollections(false);
    }
  }, []);

  useEffect(() => {
    if (!userAddress) {
      setCollections([]);
      setHeldTokens([]);
      setOwnedContractAddresses(new Set());
      setCollectionsError(null);
      return;
    }
    loadCollections(userAddress);
  }, [userAddress, loadCollections]);

  // Load platform fee, redeem fee config, and create burn-items cap
  useEffect(() => {
    if (!tezos) return;
    setIsLoadingFee(true);
    Promise.all([
      getPlatformFee(tezos),
      getRedeemFeeDefault(tezos).catch(() => 0),
      getRedeemPlatformSurcharge(tezos).catch(() => 0),
      getRedeemMinFeeSplit(tezos).catch(() => null),
      getRedeemFeeSplit(tezos).catch(() => null),
      getMaxCreateBurnItems(tezos).catch(() => DEFAULT_MAX_CREATE_BURN_ITEMS),
    ])
      .then(([fee, min, surcharge, minFeeCommunity, feeSplit, createCap]) => {
        setPlatformFee(fee);
        setRedeemFeeDefaultMutez(min);
        setRedeemPlatformSurchargePerThousand(surcharge);
        setRedeemMinFeeCommunityPerThousand(minFeeCommunity);
        setRedeemFeeSplit(feeSplit);
        setMaxCreateBurnItems(createCap);
      })
      .catch(err => console.warn('Could not load fees:', err))
      .finally(() => setIsLoadingFee(false));
  }, [tezos]);

  // Projected slug estimate from next_campaign_id (authoritative slug is on-chain after create)
  useEffect(() => {
    if (!tezos || !formData.slugBase || validateSlugBase(formData.slugBase)) {
      setProjectedSlug(null);
      return;
    }
    let cancelled = false;
    getNextCampaignId(tezos)
      .then(nextId => {
        if (!cancelled) setProjectedSlug(buildProjectedSlug(formData.slugBase, nextId));
      })
      .catch(() => {
        if (!cancelled) setProjectedSlug(null);
      });
    return () => {
      cancelled = true;
    };
  }, [tezos, formData.slugBase, step]);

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

  // Filter reward tokens by Objkt-held balance when we have indexer rows; otherwise show full list (e.g. FA2 RPC fallback).
  const hasIndexedBalancesForReward = formData.redeemContract
    ? heldTokens.some(h => h.faContract === formData.redeemContract)
    : false;
  const displayedRedeemTokens =
    hasIndexedBalancesForReward
      ? redeemTokens.filter(t => isTokenHeldByUser(formData.redeemContract, t.tokenId))
      : redeemTokens;

  const rewardToken = displayedRedeemTokens.find(t => t.tokenId === formData.redeemTokenId) ?? null;

  // When reward collection is the same as burn collection, tokens selected for burn cannot be selected as reward
  const rewardStepDisabledTokenIds: string[] =
    formData.burnContract && formData.redeemContract && formData.burnContract === formData.redeemContract
      ? formData.burnTokenIds.map(id => String(id))
      : [];
  const timeWindowError = getTimeWindowError(formData.startTime, formData.endTime);

  const maxCredits = useMemo(() => {
    if (formData.burnTokenIds.length === 0) return null;
    const items: { availableEditions: number; editionsPerCredit: number }[] = [];
    for (const tokenId of formData.burnTokenIds) {
      const token = burnTokens.find(t => t.tokenId === tokenId);
      if (!token || token.availableEditions == null) return null;
      items.push({
        availableEditions: token.availableEditions,
        editionsPerCredit: formData.burnAmountByTokenId[tokenId] ?? 1,
      });
    }
    return maxCreditsFromBurnSupply(items);
  }, [burnTokens, formData.burnAmountByTokenId, formData.burnTokenIds]);

  const rewardQty = formData.redeemTokenId
    ? getUserQuantity(formData.redeemContract, formData.redeemTokenId)
    : undefined;

  const stepIssues = useMemo(() => getWizardStepIssues({
    burnContract: formData.burnContract,
    burnTokenCount: formData.burnTokenIds.length,
    maxBurnTokens: maxCreateBurnItems,
    redeemContract: formData.redeemContract,
    redeemTokenId: formData.redeemTokenId,
    rewardTokenBlocked: rewardStepDisabledTokenIds.includes(formData.redeemTokenId),
    rewardAmount: formData.redeemAmount,
    rewardDeposit: formData.rewardDeposit,
    redeemFeeTez: formData.redeemFeeTez,
    redeemFeeDefaultTez: redeemFeeDefaultMutez != null ? redeemFeeDefaultMutez / 1_000_000 : null,
    depositWithinLimit: rewardQty == null || formData.rewardDeposit <= rewardQty,
    maxCredits,
    creditsPerRedeem: formData.creditsPerRedeem,
    startTime: formData.startTime,
    endTime: formData.endTime,
    campaignName: formData.campaignName,
    slugBase: formData.slugBase,
  }), [
    formData,
    maxCreateBurnItems,
    maxCredits,
    redeemFeeDefaultMutez,
    rewardQty,
    rewardStepDisabledTokenIds,
  ]);

  const revealedSet = useMemo(() => new Set(revealedSteps), [revealedSteps]);
  const errorSteps = useMemo(
    () => [...new Set(stepIssues.filter(issue => revealedSet.has(issue.step)).map(issue => issue.step))],
    [revealedSet, stepIssues],
  );
  const rewardCapacity = formData.redeemTokenId && maxCredits != null
    ? computeRewardCapacity({
      maxCredits,
      creditsPerRedeem: formData.creditsPerRedeem,
      editionsPerRedeem: formData.redeemAmount,
      rewardDeposit: formData.rewardDeposit,
    })
    : null;

  function navigateTo(nextStep: number) {
    const target = Math.min(TOTAL_STEPS, Math.max(1, nextStep));
    if (step === 5 && target > step && timeWindowError) {
      setRevealedSteps(prev => (prev.includes(5) ? prev : [...prev, 5]));
      return;
    }
    setActionNotice(null);
    setRevealedSteps(prev => {
      const merged = new Set(prev);
      if (target === TOTAL_STEPS) {
        for (let i = 1; i <= TOTAL_STEPS; i += 1) merged.add(i);
      } else {
        merged.add(step);
        merged.add(target);
      }
      return [...merged];
    });
    setStep(target);
  }

  const logNotices = useMemo(() => {
    const revealed = stepIssues.filter(issue => revealedSet.has(issue.step));
    const runtime: WizardNotice[] = [];
    function push(notice: WizardNotice | null) {
      if (!notice) return;
      const seen = revealed.some(issue => issue.code === notice.code && issue.message === notice.message)
        || runtime.some(issue => issue.code === notice.code && issue.message === notice.message);
      if (seen) return;
      runtime.push(notice);
    }
    if ((step === 1 || step === 3) && collectionsError) {
      push({ step, code: 'load', level: 'err', message: collectionsError });
    }
    if (step === 2) {
      if (burnSelectionWarning) {
        push({ step: 2, code: 'selection', level: 'warn', message: burnSelectionWarning });
      }
      if (burnTokensError) push({ step: 2, code: 'load', level: 'err', message: burnTokensError });
    }
    if (step === 4 && redeemTokensError) {
      push({ step: 4, code: 'load', level: 'err', message: redeemTokensError });
    }
    push(actionNotice);

    const depositReady = formData.redeemAmount >= 1
      && formData.rewardDeposit >= formData.redeemAmount
      && formData.rewardDeposit % formData.redeemAmount === 0;
    const capacityBlocked = stepIssues.some(issue => issue.code === 'reward-capacity');
    const infos: WizardNotice[] = [];
    if (step === 2 && formData.burnTokenIds.length > 0) {
      const burnRecipe = getBurnRecipeNotice(
        formData.burnTokenIds.map(tokenId => formData.burnAmountByTokenId[tokenId] ?? 1),
        maxCredits,
      );
      if (burnRecipe) {
        infos.push({ step: 2, code: 'capacity', level: 'info', message: burnRecipe });
      }
    }
    if (step === 5 && !timeWindowError) {
      infos.push({
        step: 5,
        code: 'limits',
        level: 'info',
        message: getLimitsRecipeNotice(formData.startTime, formData.endTime, formData.perAddressMax),
      });
    }
    if (
      step === 4
      && formData.redeemTokenId
      && rewardCapacity
      && depositReady
      && !capacityBlocked
    ) {
      const collectorPaysLabel = redeemFeeDefaultMutez == null
        ? null
        : formatTezLabelFromMutez(computeRedeemAmountBreakdown({
          creatorFeeMutez: Math.round(Math.max(0, formData.redeemFeeTez) * 1_000_000),
          quantity: 1,
          defaultFeeMutez: redeemFeeDefaultMutez,
          platformSurchargePerThousand: Math.max(0, redeemPlatformSurchargePerThousand ?? 0),
        }).totalMutez);
      infos.push({
        step: 4,
        code: 'capacity',
        level: 'info',
        message: getRewardCapacityNotice(rewardCapacity)
          ?? getRewardRecipeNotice({
            creditsPerRedeem: formData.creditsPerRedeem,
            editionsPerRedeem: formData.redeemAmount,
            redeemsByDeposit: rewardCapacity.redeemsByDeposit,
            collectorPaysLabel,
          }),
      });
    }
    if (isSubmitting) {
      infos.unshift({
        step: 6,
        code: 'deploy',
        level: 'info',
        message: 'Creating campaign on-chain…',
      });
    }
    if (
      step === 6
      && !isSubmitting
      && !createdCampaignSlug
      && actionNotice == null
      && stepIssues.length === 0
    ) {
      infos.push({
        step: 6,
        code: 'ready',
        level: 'info',
        message: 'Ready to create.',
      });
    }
    const stepHasAlert = revealed.some(issue => issue.step === step)
      || runtime.some(issue => issue.step === step);
    const guide = isSubmitting || stepHasAlert
      ? null
      : guideNotice(step, openMenuId, stepIssues, revealedSet.has(step));
    const hints = guide ? [guide] : [];
    return [...revealed, ...runtime, ...infos, ...hints];
  }, [
    actionNotice,
    burnSelectionWarning,
    burnTokensError,
    collectionsError,
    createdCampaignSlug,
    formData.burnAmountByTokenId,
    formData.burnTokenIds,
    formData.creditsPerRedeem,
    formData.endTime,
    formData.perAddressMax,
    formData.redeemAmount,
    formData.redeemFeeTez,
    formData.redeemTokenId,
    formData.rewardDeposit,
    formData.startTime,
    maxCredits,
    timeWindowError,
    redeemFeeDefaultMutez,
    redeemPlatformSurchargePerThousand,
    isSubmitting,
    openMenuId,
    redeemTokensError,
    revealedSet,
    rewardCapacity,
    step,
    stepIssues,
  ]);
  const logHasAttention = logNotices.some(notice => notice.level !== 'hint');
  const wizardLog = (
    <WizardLog notices={logNotices} currentStep={step} onGoToStep={navigateTo} />
  );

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
    const setError = target === 'burn' ? setBurnTokensError : setRedeemTokensError;
    const setCollectionEmpty = target === 'burn' ? setBurnCollectionEmpty : setRedeemCollectionEmpty;
    const requestRef = target === 'burn' ? burnTokensRequestIdRef : redeemTokensRequestIdRef;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError(null);
    setCollectionEmpty(false);
    try {
      let tokens = await fetchCollectionTokens(contract, 500, userAddress ?? undefined);
      let collectionEmpty = false;
      // Shadownet: if Objkt returns no tokens, check on-chain before scanning balances.
      if (tokens.length === 0 && tezos && userAddress && isShadownet(APP_RPC_URL)) {
        try {
          if (await isFa2CollectionEmpty(tezos, contract)) {
            collectionEmpty = true;
          } else {
            tokens = await fetchFa2TokensFromRpc(tezos, contract, userAddress);
          }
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
      if (requestId !== requestRef.current) return;
      setCollectionEmpty(collectionEmpty);
      setTokens(tokens);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      console.error(`Error loading ${target} tokens:`, err);
      setTokens([]);
      setError(`Could not load ${target} tokens. Please retry.`);
    } finally {
      if (requestId !== requestRef.current) return;
      setLoading(false);
    }
  }

  // After preview restore: upgrade stub collections and reload full token lists once
  useEffect(() => {
    if (!tokenReloadPendingRef.current || !userAddress) return;
    if (!formData.burnContract) return;

    const burnMatch = collections.find(c => c.contract === formData.burnContract);
    const rewardMatch = formData.redeemContract
      ? collections.find(c => c.contract === formData.redeemContract)
      : undefined;

    // Wait for Objkt collections when the wallet has finished loading them
    if (isLoadingCollections) return;
    if (collections.length > 0 && !burnMatch) {
      // Collections loaded but contract missing from list — still reload tokens
    }

    tokenReloadPendingRef.current = false;

    if (burnMatch) setSelectedBurnCollection(burnMatch);
    if (rewardMatch) setSelectedRewardCollection(rewardMatch);

    void loadTokensForContract(formData.burnContract, 'burn', {
      burnCollection: burnMatch ?? selectedBurnCollection ?? undefined,
    });
    if (formData.redeemContract) {
      void loadTokensForContract(formData.redeemContract, 'redeem');
    }
    // Once after restore when wallet/collections settle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    userAddress,
    collections,
    isLoadingCollections,
    formData.burnContract,
    formData.redeemContract,
  ]);

  // -----------------------------------------------------------------------
  // Step handlers
  // -----------------------------------------------------------------------
  function selectBurnCollection(col: ObjktCollection) {
    if (formData.burnContract === col.contract) {
      setFormData(prev => ({ ...prev, burnContract: '', burnTokenIds: [], burnAmountByTokenId: {} }));
      setBurnTokens([]);
      setBurnTokensError(null);
      setBurnCollectionEmpty(false);
      setBurnSelectionWarning(null);
      setSelectedBurnCollection(null);
      return;
    }
    setFormData(prev => ({ ...prev, burnContract: col.contract, burnTokenIds: [], burnAmountByTokenId: {} }));
    setBurnSelectionWarning(null);
    setSelectedBurnCollection(col);
    loadTokensForContract(col.contract, 'burn', { burnCollection: col });
  }

  function selectRedeemCollection(col: ObjktCollection) {
    if (formData.redeemContract === col.contract) {
      setFormData(prev => ({ ...prev, redeemContract: '', redeemTokenId: '' }));
      setRedeemTokens([]);
      setRedeemTokensError(null);
      setRedeemCollectionEmpty(false);
      setSelectedRewardCollection(null);
      return;
    }
    setFormData(prev => ({ ...prev, redeemContract: col.contract, redeemTokenId: '' }));
    setSelectedRewardCollection(col);
    loadTokensForContract(col.contract, 'redeem');
  }

  function selectBurnToken(token: ObjktToken) {
    const isSelected = formData.burnTokenIds.includes(token.tokenId);
    if (!isSelected && formData.burnTokenIds.length >= maxCreateBurnItems) {
      setBurnSelectionWarning(`You can select up to ${maxCreateBurnItems} burn tokens.`);
      return;
    }
    setFormData(prev => {
      const ids = isSelected
        ? prev.burnTokenIds.filter(id => id !== token.tokenId)
        : [...prev.burnTokenIds, token.tokenId];
      const nextByToken = { ...prev.burnAmountByTokenId };
      if (ids.includes(token.tokenId) && nextByToken[token.tokenId] == null) {
        nextByToken[token.tokenId] = 1;
      }
      if (!ids.includes(token.tokenId)) delete nextByToken[token.tokenId];
      return { ...prev, burnTokenIds: ids, burnAmountByTokenId: nextByToken };
    });
    setBurnSelectionWarning(null);
  }

  function setBurnAmountForToken(tokenId: string, amount: number) {
    setFormData(prev => ({
      ...prev,
      burnAmountByTokenId: {
        ...prev.burnAmountByTokenId,
        [tokenId]: normalizeNat(amount, { min: 1, fallback: 1 }),
      },
    }));
  }

  function selectAllBurnTokens(deselect: boolean) {
    if (deselect) {
      setFormData(prev => ({ ...prev, burnTokenIds: [], burnAmountByTokenId: {} }));
      setBurnSelectionWarning(null);
      return;
    }
    const allIds = burnTokens.slice(0, maxCreateBurnItems).map(t => t.tokenId);
    const byToken: Record<string, number> = {};
    allIds.forEach(id => { byToken[id] = 1; });
    if (burnTokens.length > maxCreateBurnItems) {
      setBurnSelectionWarning(`Selected first ${maxCreateBurnItems} tokens (contract limit).`);
    } else {
      setBurnSelectionWarning(null);
    }
    setFormData(prev => ({ ...prev, burnTokenIds: allIds, burnAmountByTokenId: byToken }));
  }

  function selectRedeemToken(token: ObjktToken) {
    setFormData(prev => {
      const isDeselecting = prev.redeemTokenId === token.tokenId;
      if (isDeselecting) {
        return { ...prev, redeemTokenId: '' };
      }
      const qty = getUserQuantity(prev.redeemContract, token.tokenId);
      const perRedeem = normalizeNat(prev.redeemAmount, { min: 1, fallback: 1 });
      const owned = qty != null && Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : null;
      const aligned = owned == null ? 0 : Math.floor(owned / perRedeem) * perRedeem;
      return {
        ...prev,
        redeemTokenId: token.tokenId,
        rewardDeposit: aligned >= perRedeem ? aligned : perRedeem,
      };
    });
  }

  // -----------------------------------------------------------------------
  // Submit
  // -----------------------------------------------------------------------
  // Validate inputs, then open the cost-preview dialog. The wallet only opens
  // after the user confirms in executeCreate().
  async function handleSubmit() {
    setActionNotice(null);
    if (!isConnected) {
      await connectWallet();
      return;
    }
    if (!tezos || !userAddress) {
      setActionNotice({ step: 6, code: 'wallet', level: 'err', message: 'Wallet not connected.' });
      return;
    }
    if (platformFee === null || stepIssues.length > 0) {
      setRevealedSteps([1, 2, 3, 4, 5, 6]);
      if (platformFee === null) {
        setActionNotice({
          step: 6,
          code: 'platform-fee',
          level: 'err',
          message: 'Platform fee not loaded yet. Please wait.',
        });
      }
      return;
    }

    setCreateConfirmOpen(true);
  }

  function handlePreview() {
    setActionNotice(null);
    const validationError = getPreviewValidationError({
      burnContract: formData.burnContract,
      redeemContract: formData.redeemContract,
      redeemTokenId: formData.redeemTokenId,
      burnTokenCount: formData.burnTokenIds.length,
      maxBurnTokens: maxCreateBurnItems,
      rewardAmount: formData.redeemAmount,
      rewardDeposit: formData.rewardDeposit,
      redeemFeeTez: formData.redeemFeeTez,
      redeemFeeDefaultTez: redeemFeeDefaultMutez != null ? redeemFeeDefaultMutez / 1_000_000 : null,
      startTime: formData.startTime,
      endTime: formData.endTime,
      campaignName: formData.campaignName,
      slugBase: formData.slugBase,
    });
    if (validationError) {
      setRevealedSteps([1, 2, 3, 4, 5, 6]);
      return;
    }

    const selectedBurnTokens = burnTokens.filter(t => formData.burnTokenIds.includes(t.tokenId));
    if (!rewardToken) {
      setActionNotice({
        step: 4,
        code: 'reward-token',
        level: 'err',
        message: 'Reward token not found. Go back and select a reward token.',
      });
      return;
    }

    const draft: CampaignPreviewDraft = {
      version: 1,
      savedAt: new Date().toISOString(),
      form: { ...formData },
      redeemFeeDefaultMutez,
      burnTokens: selectedBurnTokens.map(t =>
        objktTokenToPreviewToken(t, getUserQuantity(formData.burnContract, t.tokenId)),
      ),
      rewardToken: objktTokenToPreviewToken(
        rewardToken,
        getUserQuantity(formData.redeemContract, formData.redeemTokenId),
      ),
    };

    saveCampaignPreviewDraft(draft);
    router.push('/create/preview');
  }

  async function executeCreate() {
    setCreateConfirmOpen(false);
    if (!tezos || !userAddress || platformFee === null) return;

    setIsSubmitting(true);
    setCreatedCampaignId(null);
    setCreatedCampaignSlug(null);

    try {
      const burn_tokens: [number, number][] = formData.burnTokenIds.map((tid) => [
        Number(tid),
        formData.burnAmountByTokenId[tid] ?? 1,
      ]);

      const totalMax = Math.floor(formData.rewardDeposit / formData.redeemAmount);

      const { campaignId, slug } = await createAndDeposit(
        tezos,
        userAddress,
        {
          name: formData.campaignName.trim(),
          slug_base: formData.slugBase,
          burn_token_contract: formData.burnContract,
          burn_tokens,
          credits_per_redeem: formData.creditsPerRedeem,
          reward_token_contract: formData.redeemContract,
          reward_token_id: Number(formData.redeemTokenId),
          reward_amount: formData.redeemAmount,
          reward_deposit: formData.rewardDeposit,
          start_time: formData.startTime ? new Date(formData.startTime).toISOString() : null,
          end_time: formData.endTime ? new Date(formData.endTime).toISOString() : null,
          total_max: totalMax,
          per_address_max: formData.perAddressMax,
          redeem_fee: Math.round(formData.redeemFeeTez * 1_000_000),
        },
        platformFee,
      );

      setCreatedCampaignId(campaignId);
      setCreatedCampaignSlug(slug);
      clearCampaignPreviewDraft();
    } catch (err: unknown) {
      console.error('Create campaign error:', err);
      const message = err instanceof Error ? err.message : String(err);
      setActionNotice({
        step: 6,
        code: 'deploy',
        level: 'err',
        message: `Failed to create campaign: ${message}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const stepActions = step < TOTAL_STEPS ? (
    <WizardStepActions
      canGoBack={step > 1}
      canGoNext={step !== 5 || !timeWindowError}
      onBack={() => navigateTo(step - 1)}
      onNext={() => navigateTo(step + 1)}
    />
  ) : (
    <WizardReviewActions
      onBack={() => navigateTo(TOTAL_STEPS - 1)}
      onPreview={handlePreview}
      onCreate={handleSubmit}
      isSubmitting={isSubmitting}
      canCreate={!isSubmitting && platformFee !== null && stepIssues.length === 0}
      createdCampaignSlug={createdCampaignSlug}
    />
  );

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
            hasAttention={logHasAttention}
            log={wizardLog}
            actions={stepActions}
            onSelectCollection={selectBurnCollection}
          />
        );
      case 2:
        return (
          <StepBurnTokens
            burnContract={formData.burnContract}
            burnTokenIds={formData.burnTokenIds}
            burnAmountByTokenId={formData.burnAmountByTokenId}
            burnTokens={burnTokens}
            isLoadingBurnTokens={isLoadingBurnTokens}
            collectionEmpty={burnCollectionEmpty}
            log={wizardLog}
            actions={stepActions}
            onSelectBurnToken={selectBurnToken}
            onSelectAllBurnTokens={selectAllBurnTokens}
            onSetBurnAmountForToken={setBurnAmountForToken}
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
            hasAttention={logHasAttention}
            log={wizardLog}
            actions={stepActions}
            onSelectCollection={selectRedeemCollection}
          />
        );
      case 4:
        return (
          <StepRewardToken
            redeemContract={formData.redeemContract}
            redeemTokenId={formData.redeemTokenId}
            redeemAmount={formData.redeemAmount}
            creditsPerRedeem={formData.creditsPerRedeem}
            rewardDeposit={formData.rewardDeposit}
            redeemFeeTez={formData.redeemFeeTez}
            redeemFeeDefaultTez={redeemFeeDefaultMutez != null ? redeemFeeDefaultMutez / 1_000_000 : null}
            redeemPlatformSurchargePerThousand={redeemPlatformSurchargePerThousand}
            redeemMinFeeCommunityPerThousand={redeemMinFeeCommunityPerThousand}
            redeemFeeSplit={redeemFeeSplit}
            redeemTokens={displayedRedeemTokens}
            isLoadingRedeemTokens={isLoadingRedeemTokens}
            collectionEmpty={redeemCollectionEmpty}
            log={wizardLog}
            actions={stepActions}
            disabledTokenIds={rewardStepDisabledTokenIds}
            onSelectRedeemToken={selectRedeemToken}
            onSetRedeemAmount={val => setFormData(prev => {
              const nextRedeemAmount = normalizeNat(val, { min: 1, fallback: 1 });
              const qty = prev.redeemTokenId
                ? getUserQuantity(prev.redeemContract, prev.redeemTokenId)
                : undefined;
              const maxDeposit = qty ?? Infinity;
              const nextRewardDeposit = Math.min(
                Math.max(prev.rewardDeposit, nextRedeemAmount),
                maxDeposit,
              );
              return {
                ...prev,
                redeemAmount: nextRedeemAmount,
                rewardDeposit: nextRewardDeposit,
              };
            })}
            onSetCreditsPerRedeem={val => setFormData(prev => ({
              ...prev,
              creditsPerRedeem: normalizeNat(val, { min: 1, fallback: 1 }),
            }))}
            onSetRewardDeposit={val => setFormData(prev => {
              const qty = prev.redeemTokenId
                ? getUserQuantity(prev.redeemContract, prev.redeemTokenId)
                : undefined;
              const maxDeposit = qty ?? Infinity;
              const nextRewardDeposit = Math.min(
                Math.max(
                  normalizeNat(val, { min: 1, fallback: 1 }),
                  prev.redeemAmount,
                ),
                maxDeposit,
              );
              return { ...prev, rewardDeposit: nextRewardDeposit };
            })}
            onSetRedeemFeeTez={val => setFormData(prev => ({ ...prev, redeemFeeTez: Math.max(0, val) }))}
            getUserQuantity={getUserQuantity}
          />
        );
      case 5:
        return (
          <StepLimits
            campaignName={formData.campaignName}
            slugBase={formData.slugBase}
            startTime={formData.startTime}
            endTime={formData.endTime}
            perAddressMax={formData.perAddressMax}
            timeWindowError={timeWindowError}
            showIssues={revealedSet.has(5)}
            log={wizardLog}
            actions={stepActions}
            onSetCampaignName={val => {
              setFormData(prev => ({
                ...prev,
                campaignName: val,
                slugBase: slugBaseTouched ? prev.slugBase : slugifyBase(val),
              }));
            }}
            onSetSlugBase={val => {
              setSlugBaseTouched(true);
              setFormData(prev => ({ ...prev, slugBase: val.toLowerCase() }));
            }}
            onSetStartTime={val => setFormData(prev => ({ ...prev, startTime: val }))}
            onSetEndTime={val => setFormData(prev => ({ ...prev, endTime: val }))}
            onSetPerAddressMax={val => setFormData(prev => ({
              ...prev,
              perAddressMax: normalizeNat(val, { min: 0, fallback: 0 }),
            }))}
          />
        );
      case 6:
        return (
          <StepReview
            campaignName={formData.campaignName}
            slugBase={formData.slugBase}
            projectedSlug={projectedSlug}
            burnContract={formData.burnContract}
            burnTokenIds={formData.burnTokenIds}
            burnAmountByTokenId={formData.burnAmountByTokenId}
            creditsPerRedeem={formData.creditsPerRedeem}
            redeemContract={formData.redeemContract}
            redeemTokenId={formData.redeemTokenId}
            redeemAmount={formData.redeemAmount}
            rewardDeposit={formData.rewardDeposit}
            redeemFeeTez={formData.redeemFeeTez}
            redeemFeeDefaultTez={redeemFeeDefaultMutez != null ? redeemFeeDefaultMutez / 1_000_000 : null}
            redeemPlatformSurchargePerThousand={redeemPlatformSurchargePerThousand}
            startTime={formData.startTime}
            endTime={formData.endTime}
            perAddressMax={formData.perAddressMax}
            burnCollectionName={selectedBurnCollection?.name ?? null}
            rewardCollectionName={selectedRewardCollection?.name ?? null}
            rewardToken={rewardToken}
            burnTokens={burnTokens}
            platformFee={platformFee}
            isLoadingFee={isLoadingFee}
            createdCampaignId={createdCampaignId}
            createdCampaignSlug={createdCampaignSlug}
            stepIssues={stepIssues}
            log={wizardLog}
            actions={stepActions}
            fundedRedeems={maxCredits == null ? null : Math.floor(maxCredits / Math.max(1, formData.creditsPerRedeem))}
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
    <AppChrome
      fillViewport
      chromeTitle="Deploy"
      chromeTitleAlign="brackets"
      chromeTrailing={
        <ChromeWalletControl
          isConnected={isConnected}
          isConnecting={isConnecting}
          userAddress={userAddress}
          onConnect={connectWallet}
          onDisconnect={disconnectWallet}
        />
      }
    >
      <div className="flex h-full min-h-0 min-w-0 flex-col overflow-x-hidden px-9 pb-4 pt-2 font-mono text-zinc-300 sm:px-11 xl:px-10 xl:pb-10 xl:pt-20">
        <div className="mx-auto flex w-full max-w-6xl min-h-0 flex-1 flex-col">
          <div className="relative shrink-0 pb-2 xl:pb-3 xl:pt-2">
            <ProgressBar currentStep={step} errorSteps={errorSteps} onStepClick={navigateTo} />
            <WizardMobileAlertBanner
              notices={logNotices}
              currentStep={step}
              onGoToStep={navigateTo}
            />
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden xl:border xl:border-[#65ff63]/20 xl:bg-black/50 xl:px-6 xl:pb-3 xl:pt-6 xl:backdrop-blur-sm">
            <WizardFocusReporter onChange={setOpenMenuId}>
              {renderStep()}
            </WizardFocusReporter>
          </div>
        </div>

        <TxConfirmDialog
          open={createConfirmOpen}
          title="Confirm campaign creation"
          payTez={(platformFee ?? 0) / 1_000_000}
          payLabel="Platform fee"
          zeroAsFree
          confirmLabel="Create campaign"
          busy={isSubmitting}
          onConfirm={executeCreate}
          onCancel={() => setCreateConfirmOpen(false)}
        />
      </div>
    </AppChrome>
  );
}
