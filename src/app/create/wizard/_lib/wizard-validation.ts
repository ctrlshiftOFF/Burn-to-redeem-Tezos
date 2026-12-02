import {
  validateCampaignName,
  validateSlugBase,
} from '@/lib/campaign-slug';
import {
  DEFAULT_MAX_CREATE_BURN_ITEMS,
  MAX_BURN_ITEMS_HARD_CAP,
} from '@/lib/factory';

/** @deprecated Prefer DEFAULT_MAX_CREATE_BURN_ITEMS / on-chain getMaxCreateBurnItems. */
export const MAX_BURN_TOKENS = DEFAULT_MAX_CREATE_BURN_ITEMS;

interface NormalizeNatOptions {
  min: number;
  fallback: number;
}

export function normalizeNat(value: number, options: NormalizeNatOptions): number {
  if (!Number.isFinite(value)) return options.fallback;
  const normalized = Math.floor(value);
  return Math.max(options.min, normalized);
}

/** Furthest a create-form window may sit ahead of now. */
export const TIME_WINDOW_MAX_YEARS = 10;

const DATETIME_LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function padTime(value: number): string {
  return String(value).padStart(2, '0');
}

function floorToMinute(date: Date): Date {
  const copy = new Date(date);
  copy.setSeconds(0, 0);
  return copy;
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function addYears(date: Date, years: number): Date {
  const copy = new Date(date);
  copy.setFullYear(copy.getFullYear() + years);
  return copy;
}

/** `datetime-local` value in the browser timezone. */
export function toDatetimeLocalValue(date: Date): string {
  return `${date.getFullYear()}-${padTime(date.getMonth() + 1)}-${padTime(date.getDate())}T${padTime(date.getHours())}:${padTime(date.getMinutes())}`;
}

/** Local datetime-local string, or null when it is not a real calendar minute. */
function parseDatetimeLocal(value: string): Date | null {
  const match = DATETIME_LOCAL_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (month < 1 || month > 12 || hour > 23 || minute > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
    || date.getHours() !== hour
    || date.getMinutes() !== minute
  ) {
    return null;
  }
  return date;
}

export interface TimeWindowInputBounds {
  startMin: string;
  endMin: string;
  max: string;
}

/** Picker limits: start from this minute, end from the next minute, both within 10 years. */
export function getTimeWindowInputBounds(now: Date = new Date()): TimeWindowInputBounds {
  const minute = floorToMinute(now);
  return {
    startMin: toDatetimeLocalValue(minute),
    endMin: toDatetimeLocalValue(addMinutes(minute, 1)),
    max: toDatetimeLocalValue(addYears(minute, TIME_WINDOW_MAX_YEARS)),
  };
}

export function getTimeWindowError(
  startTime: string,
  endTime: string,
  now: Date = new Date(),
): string | null {
  const minute = floorToMinute(now);
  const latest = addYears(minute, TIME_WINDOW_MAX_YEARS);
  const start = startTime ? parseDatetimeLocal(startTime) : null;
  if (startTime && !start) return 'Start time is not a valid date.';
  const end = endTime ? parseDatetimeLocal(endTime) : null;
  if (endTime && !end) return 'End time is not a valid date.';

  if (start && start < minute) return 'Start time must be now or later.';
  if (start && start > latest) return `Start time must be within ${TIME_WINDOW_MAX_YEARS} years.`;
  if (end && end <= minute) return 'End time must be in the future.';
  if (end && end > latest) return `End time must be within ${TIME_WINDOW_MAX_YEARS} years.`;
  if (start && end && start >= end) return 'Start time must be earlier than end time.';
  return null;
}

interface SubmitValidationInput {
  burnContract: string;
  redeemContract: string;
  redeemTokenId: string;
  burnTokenCount: number;
  /** On-chain create recipe cap; defaults to DEFAULT_MAX_CREATE_BURN_ITEMS. */
  maxBurnTokens?: number;
  rewardAmount: number;
  rewardDeposit: number;
  startTime: string;
  endTime: string;
  platformFee: number | null;
  redeemFeeTez?: number;
  redeemFeeDefaultTez?: number | null;
  campaignName?: string;
  slugBase?: string;
  /**
   * Max credits the selected burn supply can print today.
   * Omit while token metadata is still loading — the supply check is skipped.
   */
  maxCredits?: number;
  creditsPerRedeem?: number;
}

export interface BurnCreditSupplyItem {
  availableEditions: number;
  editionsPerCredit: number;
}

/** Credits if every edition that exists today is burned at the configured ratio. */
export function maxCreditsFromBurnSupply(items: BurnCreditSupplyItem[]): number {
  return items.reduce((sum, item) => {
    const editions = Math.max(0, Math.floor(item.availableEditions) || 0);
    const perCredit = Math.max(1, Math.floor(item.editionsPerCredit) || 1);
    return sum + Math.floor(editions / perCredit);
  }, 0);
}

export interface RewardCapacityInput {
  maxCredits: number;
  creditsPerRedeem: number;
  editionsPerRedeem: number;
  rewardDeposit: number;
}

export interface RewardCapacity {
  maxCredits: number;
  creditsPerRedeem: number;
  editionsPerRedeem: number;
  rewardDeposit: number;
  redeemsByCredits: number;
  redeemsByDeposit: number;
  editionsCoveredByCredits: number;
  strandedEditions: number;
}

/**
 * How many reward editions the burn supply can take off the shelf.
 * `floor(C / K) * A` compared with the deposit.
 */
export function computeRewardCapacity(input: RewardCapacityInput): RewardCapacity {
  const maxCredits = Math.max(0, Math.floor(input.maxCredits) || 0);
  const creditsPerRedeem = Math.max(1, Math.floor(input.creditsPerRedeem) || 1);
  const editionsPerRedeem = Math.max(1, Math.floor(input.editionsPerRedeem) || 1);
  const rewardDeposit = Math.max(0, Math.floor(input.rewardDeposit) || 0);
  const redeemsByCredits = Math.floor(maxCredits / creditsPerRedeem);
  const redeemsByDeposit = Math.floor(rewardDeposit / editionsPerRedeem);
  const editionsCoveredByCredits = redeemsByCredits * editionsPerRedeem;
  return {
    maxCredits,
    creditsPerRedeem,
    editionsPerRedeem,
    rewardDeposit,
    redeemsByCredits,
    redeemsByDeposit,
    editionsCoveredByCredits,
    strandedEditions: Math.max(0, rewardDeposit - editionsCoveredByCredits),
  };
}

/** Deposit cannot be fully redeemed with the burn editions that exist today. */
export function getRewardCapacityError(capacity: RewardCapacity): string | null {
  if (capacity.strandedEditions <= 0) return null;
  if (capacity.maxCredits === 0) {
    return 'Burn supply cannot generate a credit with the current editions-per-credit. No redeem can be completed.';
  }
  if (capacity.redeemsByCredits === 0) {
    return `Credits per redeem (${capacity.creditsPerRedeem}) is higher than the burn supply can generate (${capacity.maxCredits} credits). No redeem can be completed.`;
  }
  return `Burn supply can fund ${capacity.redeemsByCredits} redeems (${capacity.maxCredits} credits, ${capacity.creditsPerRedeem} per redeem). This deposit locks ${capacity.strandedEditions} editions that cannot be redeemed.`;
}

/** Reward pool runs out before the burn supply. Allowed — burns stop on-chain. */
export function getRewardCapacityNotice(capacity: RewardCapacity): string | null {
  if (capacity.strandedEditions > 0) return null;
  if (capacity.editionsPerRedeem < 1 || capacity.rewardDeposit < capacity.editionsPerRedeem) return null;
  if (capacity.rewardDeposit % capacity.editionsPerRedeem !== 0) return null;
  if (capacity.redeemsByCredits <= capacity.redeemsByDeposit) return null;
  return `This deposit covers ${capacity.redeemsByDeposit} redeems. Burn supply could fund ${capacity.redeemsByCredits}, so burns stop once the pool is fully backed.`;
}

/** "1 credit" / "2 credits". */
export function formatCount(count: number, singular: string, plural: string): string {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  return `${n} ${n === 1 ? singular : plural}`;
}

export interface RewardRecipeInput {
  creditsPerRedeem: number;
  editionsPerRedeem: number;
  redeemsByDeposit: number;
  /** Already formatted, e.g. "5 ꜩ". Omitted while the fee is still loading. */
  collectorPaysLabel: string | null;
}

const WIZARD_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function wizardDateParts(value: string): { day: string; month: string; year: string; time: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const month = WIZARD_MONTHS[Number(match[2]) - 1];
  if (!month) return null;
  return { day: String(Number(match[3])), month, year: match[1], time: `${match[4]}:${match[5]}` };
}

/** Short date for a closed row, e.g. "2 Dec 2026". */
export function formatWizardDate(value: string): string {
  const parts = wizardDateParts(value);
  if (!parts) return value;
  return `${parts.day} ${parts.month} ${parts.year}`;
}

/** Date and time for the log, e.g. "2 Dec 2026, 15:00". */
export function formatWizardDateTime(value: string): string {
  const parts = wizardDateParts(value);
  if (!parts) return value;
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.time}`;
}

/** Closed-row reading of the optional time window. */
export function formatLimitsWindowSummary(startTime: string, endTime: string): string {
  if (!startTime && !endTime) return 'Stays open';
  if (startTime && endTime) return `${formatWizardDate(startTime)} – ${formatWizardDate(endTime)}`;
  if (startTime) return `Starts ${formatWizardDate(startTime)}`;
  return `Ends ${formatWizardDate(endTime)}`;
}

/** Closed-row reading of max redeems per wallet. 0 is unlimited. */
export function formatPerAddressSummary(perAddressMax: number): string {
  if (perAddressMax <= 0) return 'Unlimited redeems';
  return `${formatCount(perAddressMax, 'redeem', 'redeems')} per wallet`;
}

/** Step 5 line: an empty window and a zero cap are choices, not blanks. */
export function getLimitsRecipeNotice(startTime: string, endTime: string, perAddressMax: number): string {
  let windowLine = 'Stays open until closed.';
  if (startTime && endTime) {
    windowLine = `Opens ${formatWizardDateTime(startTime)}. Closes ${formatWizardDateTime(endTime)}.`;
  } else if (startTime) {
    windowLine = `Opens ${formatWizardDateTime(startTime)}. No end.`;
  } else if (endTime) {
    windowLine = `No start. Closes ${formatWizardDateTime(endTime)}.`;
  }
  const capLine = perAddressMax <= 0
    ? 'Unlimited redeems per wallet.'
    : `${formatCount(perAddressMax, 'redeem', 'redeems')} per wallet.`;
  return `${windowLine} ${capLine}`;
}

/**
 * Step 2 line. A ratio of 1 on every card is the campaign's burn price.
 * `maxCredits` is omitted while token supply is still unknown.
 */
export function getBurnRecipeNotice(editionsPerCredit: readonly number[], maxCredits: number | null): string {
  const ratios = editionsPerCredit.map(count => Math.max(1, Math.floor(count) || 1));
  if (ratios.length === 0) return '';
  const shared = ratios[0];
  const same = ratios.every(count => count === shared);
  const ratioLine = same
    ? `${formatCount(shared, 'edition', 'editions')} ${shared === 1 ? 'burns' : 'burn'} for 1 credit.`
    : 'Editions per credit differ by token.';
  if (maxCredits == null) return ratioLine;
  return `${ratioLine} Up to ${formatCount(maxCredits, 'credit', 'credits')}.`;
}

/** Happy-path step 4 line: the redeem recipe, not only how many redeems the deposit covers. */
export function getRewardRecipeNotice(input: RewardRecipeInput): string {
  const credits = Math.max(1, Math.floor(input.creditsPerRedeem) || 1);
  const editions = Math.max(1, Math.floor(input.editionsPerRedeem) || 1);
  const redeems = Math.max(0, Math.floor(input.redeemsByDeposit) || 0);
  const verb = credits === 1 ? 'redeems' : 'redeem';
  const recipe = `${formatCount(credits, 'credit', 'credits')} ${verb} ${formatCount(editions, 'edition', 'editions')}. Deposit covers ${formatCount(redeems, 'redeem', 'redeems')}.`;
  if (!input.collectorPaysLabel) return recipe;
  return `${recipe} Collector pays ${input.collectorPaysLabel}.`;
}

export function getRewardDepositError(rewardAmount: number, rewardDeposit: number): string | null {
  if (rewardAmount < 1) return 'Editions per redeem must be at least 1.';
  if (rewardDeposit < 1) return 'Reward deposit must be at least 1 edition.';
  if (rewardDeposit < rewardAmount) {
    return `Reward deposit (${rewardDeposit}) must be >= reward amount (${rewardAmount}).`;
  }
  if (rewardDeposit % rewardAmount !== 0) {
    return `Reward deposit (${rewardDeposit}) must be a multiple of reward amount (${rewardAmount}).`;
  }
  return null;
}

export type WizardNoticeLevel = 'hint' | 'info' | 'warn' | 'err';

export type WizardNoticeCode =
  | 'burn-collection'
  | 'burn-tokens'
  | 'reward-collection'
  | 'reward-token'
  | 'redeem-fee'
  | 'reward-deposit'
  | 'reward-capacity'
  | 'capacity'
  | 'limits'
  | 'name'
  | 'slug'
  | 'time'
  | 'load'
  | 'selection'
  | 'deploy'
  | 'wallet'
  | 'platform-fee'
  | 'guide'
  | 'ready';

export interface WizardNotice {
  step: number;
  code: WizardNoticeCode;
  level: WizardNoticeLevel;
  message: string;
}

export interface WizardStepCheckInput {
  burnContract: string;
  burnTokenCount: number;
  maxBurnTokens?: number;
  redeemContract: string;
  redeemTokenId: string;
  rewardTokenBlocked: boolean;
  rewardAmount: number;
  rewardDeposit: number;
  redeemFeeTez?: number;
  redeemFeeDefaultTez?: number | null;
  /** False only when the connected wallet's balance is known and the deposit exceeds it. */
  depositWithinLimit: boolean;
  /** Null while burn-token metadata is still loading. */
  maxCredits: number | null;
  creditsPerRedeem: number;
  startTime: string;
  endTime: string;
  campaignName: string;
  slugBase: string;
}

export function getCustomRedeemFeeError(
  redeemFeeTez: number | null | undefined,
  redeemFeeDefaultTez: number | null | undefined,
): string | null {
  if (redeemFeeTez == null || !Number.isFinite(redeemFeeTez) || redeemFeeTez <= 0) return null;
  if (
    redeemFeeDefaultTez == null
    || !Number.isFinite(redeemFeeDefaultTez)
    || redeemFeeDefaultTez <= 0
  ) {
    return null;
  }
  if (redeemFeeTez >= redeemFeeDefaultTez) return null;
  return `Custom creator fee must be at least ${redeemFeeDefaultTez} XTZ.`;
}

/** Every reason Create stays disabled. One row per problem, in step order. */
export function getWizardStepIssues(input: WizardStepCheckInput): WizardNotice[] {
  const issues: WizardNotice[] = [];
  function push(step: number, code: WizardNoticeCode, message: string) {
    issues.push({ step, code, level: 'err', message });
  }

  if (!input.burnContract) {
    push(1, 'burn-collection', 'Select a burn collection.');
  }

  const maxBurnTokens = Math.min(
    Math.max(1, input.maxBurnTokens ?? DEFAULT_MAX_CREATE_BURN_ITEMS),
    MAX_BURN_ITEMS_HARD_CAP,
  );
  if (input.burnTokenCount === 0) {
    push(2, 'burn-tokens', 'Select at least one burn token.');
  } else if (input.burnTokenCount > maxBurnTokens) {
    push(2, 'burn-tokens', `You can select up to ${maxBurnTokens} burn tokens.`);
  }

  if (!input.redeemContract) {
    push(3, 'reward-collection', 'Select a reward collection.');
  }

  if (!input.redeemTokenId) {
    push(4, 'reward-token', 'Select a reward token.');
  } else if (input.rewardTokenBlocked) {
    push(4, 'reward-token', 'This token is selected for burn. Choose another reward.');
  } else {
    const depositError = getRewardDepositError(input.rewardAmount, input.rewardDeposit);
    if (depositError) {
      push(4, 'reward-deposit', depositError);
    } else if (!input.depositWithinLimit) {
      push(4, 'reward-deposit', 'Deposit is higher than the editions you hold.');
    } else if (input.maxCredits != null) {
      const capacityError = getRewardCapacityError(computeRewardCapacity({
        maxCredits: input.maxCredits,
        creditsPerRedeem: input.creditsPerRedeem,
        editionsPerRedeem: input.rewardAmount,
        rewardDeposit: input.rewardDeposit,
      }));
      if (capacityError) push(4, 'reward-capacity', capacityError);
    }
  }
  const customFeeError = getCustomRedeemFeeError(input.redeemFeeTez, input.redeemFeeDefaultTez);
  if (customFeeError) push(4, 'redeem-fee', customFeeError);

  const nameError = validateCampaignName(input.campaignName);
  if (nameError) push(5, 'name', nameError);
  const slugError = validateSlugBase(input.slugBase);
  if (slugError) push(5, 'slug', slugError);
  const timeWindowError = getTimeWindowError(input.startTime, input.endTime);
  if (timeWindowError) push(5, 'time', timeWindowError);

  return issues;
}

export function getSubmitValidationError(input: SubmitValidationInput): string | null {
  if (!input.burnContract || !input.redeemContract || !input.redeemTokenId) {
    return 'Fill in all required fields.';
  }
  if (input.burnTokenCount === 0) {
    return 'Select at least one burn token.';
  }
  const maxBurnTokens = Math.min(
    Math.max(1, input.maxBurnTokens ?? DEFAULT_MAX_CREATE_BURN_ITEMS),
    MAX_BURN_ITEMS_HARD_CAP,
  );
  if (input.burnTokenCount > maxBurnTokens) {
    return `You can select up to ${maxBurnTokens} burn tokens.`;
  }
  const depositError = getRewardDepositError(input.rewardAmount, input.rewardDeposit);
  if (depositError) return depositError;
  const customFeeError = getCustomRedeemFeeError(input.redeemFeeTez, input.redeemFeeDefaultTez);
  if (customFeeError) return customFeeError;
  if (input.maxCredits != null) {
    const capacityError = getRewardCapacityError(computeRewardCapacity({
      maxCredits: input.maxCredits,
      creditsPerRedeem: input.creditsPerRedeem ?? 1,
      editionsPerRedeem: input.rewardAmount,
      rewardDeposit: input.rewardDeposit,
    }));
    if (capacityError) return capacityError;
  }
  const timeWindowError = getTimeWindowError(input.startTime, input.endTime);
  if (timeWindowError) return timeWindowError;
  if (input.campaignName !== undefined) {
    const nameError = validateCampaignName(input.campaignName);
    if (nameError) return nameError;
  }
  if (input.slugBase !== undefined) {
    const slugError = validateSlugBase(input.slugBase);
    if (slugError) return slugError;
  }
  if (input.platformFee === null) {
    return 'Platform fee not loaded yet. Please wait.';
  }
  return null;
}

/**
 * Same rules as submit, without the platform fee (preview is off-chain).
 * Burn-supply coverage is not applied here — preview still opens when the deposit outruns credits.
 */
export function getPreviewValidationError(
  input: Omit<SubmitValidationInput, 'platformFee' | 'maxCredits'>,
): string | null {
  return getSubmitValidationError({ ...input, platformFee: 0 });
}

/**
 * Issue codes owned by a config row. A row that is absent here has no fill-in
 * hint: optional values (max per address, default fee) and always-set numbers
 * (credits, editions) are already valid.
 */
const MENU_ISSUE_CODES: Record<number, Record<string, readonly WizardNoticeCode[]>> = {
  1: { selection: ['burn-collection'] },
  2: { capacity: ['burn-tokens'] },
  3: { selection: ['reward-collection'] },
  4: {
    'reward-select': ['reward-token', 'reward-deposit', 'reward-capacity'],
    fee: ['redeem-fee'],
  },
  5: {
    name: ['name'],
    slug: ['slug'],
    window: ['time'],
  },
};

/**
 * One fill-in line for the wizard log.
 * No menu open: the first open issue on this step.
 * A menu open: that menu's issue only.
 * Nothing when the step is already valid, the open menu has nothing to fix,
 * or the step's errors are already in the log.
 */
export function guideNotice(
  step: number,
  openMenuId: string | null,
  issues: readonly WizardNotice[],
  stepRevealed: boolean,
): WizardNotice | null {
  if (stepRevealed) return null;
  const pending = issues.filter(issue => issue.step === step);
  if (pending.length === 0) return null;

  const match = openMenuId == null
    ? pending[0]
    : pending.find(issue => MENU_ISSUE_CODES[step]?.[openMenuId]?.includes(issue.code));
  if (openMenuId != null && MENU_ISSUE_CODES[step]?.[openMenuId] == null) return null;
  if (!match) return null;

  return {
    step,
    code: 'guide',
    level: 'hint',
    message: match.message,
  };
}
