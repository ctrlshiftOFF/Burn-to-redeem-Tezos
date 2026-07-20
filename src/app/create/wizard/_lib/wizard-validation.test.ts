import { describe, expect, it } from 'vitest';
import {
  getSubmitValidationError,
  getPreviewValidationError,
  getTimeWindowError,
  MAX_BURN_TOKENS,
  normalizeNat,
} from './wizard-validation';

describe('wizard-validation', () => {
  it('normalizes nat values with floor and minimum', () => {
    expect(normalizeNat(3.9, { min: 1, fallback: 1 })).toBe(3);
    expect(normalizeNat(0, { min: 1, fallback: 1 })).toBe(1);
    expect(normalizeNat(Number.NaN, { min: 0, fallback: 0 })).toBe(0);
  });

  it('validates time window order', () => {
    expect(getTimeWindowError('2026-07-08T10:00', '2026-07-08T09:00')).toBe(
      'Start time must be earlier than end time.',
    );
    expect(getTimeWindowError('2026-07-08T09:00', '2026-07-08T10:00')).toBeNull();
    expect(getTimeWindowError('', '')).toBeNull();
  });

  it('rejects burn token count over contract max', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: MAX_BURN_TOKENS + 1,
      maxBurnTokens: MAX_BURN_TOKENS,
      rewardAmount: 1,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
    });
    expect(err).toBe(`You can select up to ${MAX_BURN_TOKENS} burn tokens.`);
  });

  it('respects a lower on-chain create cap', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 6,
      maxBurnTokens: 5,
      rewardAmount: 1,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
    });
    expect(err).toBe('You can select up to 5 burn tokens.');
  });

  it('rejects non-divisible reward deposit', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 1,
      rewardAmount: 3,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
    });
    expect(err).toContain('must be a multiple');
  });

  it('allows preview validation without platform fee loaded', () => {
    expect(
      getPreviewValidationError({
        burnContract: 'KT1AAA',
        redeemContract: 'KT1BBB',
        redeemTokenId: '0',
        burnTokenCount: 1,
        rewardAmount: 1,
        rewardDeposit: 10,
        startTime: '',
        endTime: '',
      }),
    ).toBeNull();
  });
});
