"use client";

import { StepHeader, DetailsHelp } from './step-layout';

interface StepLimitsProps {
  perAddressMax: number;
  creditsPerRedeem: number;
  onSetPerAddressMax: (val: number) => void;
  onSetCreditsPerRedeem: (val: number) => void;
}

export function StepLimits({
  perAddressMax,
  creditsPerRedeem,
  onSetPerAddressMax,
  onSetCreditsPerRedeem,
}: StepLimitsProps) {
  return (
    <div className="flex flex-col gap-4">
      <StepHeader
        title="Limits"
        description="Set maximum redemption limits. Use 0 for unlimited."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col text-sm">
          Credits per redeem
          <input
            type="number"
            value={creditsPerRedeem}
            onChange={e => onSetCreditsPerRedeem(Math.max(1, Number(e.target.value) || 1))}
            min={1}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          Max per address
          <input
            type="number"
            value={perAddressMax}
            onChange={e => onSetPerAddressMax(Number(e.target.value) || 0)}
            min={0}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
          />
        </label>
      </div>

      <DetailsHelp>
        <p><strong>Credits per redeem:</strong> How many burn credits a user must have to redeem one reward token. Min 1. Example: 3 means users need to burn enough for 3 credits before redeeming.</p>
        <p><strong>Max per address:</strong> Maximum redeems per wallet. 0 = unlimited. Example: 1 means each wallet can redeem only once (e.g. for exclusive drops). Max total redeems is determined by your reward pool (deposit ÷ amount) from Step 4.</p>
      </DetailsHelp>
    </div>
  );
}
