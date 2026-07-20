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

export function getTimeWindowError(startTime: string, endTime: string): string | null {
  if (!startTime || !endTime) return null;
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Invalid start/end time format.';
  }
  if (start >= end) {
    return 'Start time must be earlier than end time.';
  }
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
  campaignName?: string;
  slugBase?: string;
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
  if (input.rewardAmount < 1) {
    return 'Editions per redeem must be at least 1.';
  }
  if (input.rewardDeposit < 1) {
    return 'Reward deposit must be at least 1 edition.';
  }
  if (input.rewardDeposit < input.rewardAmount) {
    return `Reward deposit (${input.rewardDeposit}) must be >= reward amount (${input.rewardAmount}).`;
  }
  if (input.rewardDeposit % input.rewardAmount !== 0) {
    return `Reward deposit (${input.rewardDeposit}) must be a multiple of reward amount (${input.rewardAmount}).`;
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

/** Same rules as submit, without requiring the platform fee (preview is off-chain). */
export function getPreviewValidationError(
  input: Omit<SubmitValidationInput, 'platformFee'>,
): string | null {
  return getSubmitValidationError({ ...input, platformFee: 0 });
}
