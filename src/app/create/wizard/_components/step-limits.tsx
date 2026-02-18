"use client";

interface StepLimitsProps {
  totalMax: number;
  perAddressMax: number;
  creditsPerRedeem: number;
  onSetTotalMax: (val: number) => void;
  onSetPerAddressMax: (val: number) => void;
  onSetCreditsPerRedeem: (val: number) => void;
}

export function StepLimits({
  totalMax,
  perAddressMax,
  creditsPerRedeem,
  onSetTotalMax,
  onSetPerAddressMax,
  onSetCreditsPerRedeem,
}: StepLimitsProps) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Limits</h2>
      <p className="text-sm text-[#3d9b3d]">
        Set maximum redemption limits for the campaign.
      </p>

      <p className="text-xs text-[#2d7a2d]">
        <strong>Credits per redeem:</strong> How many burn credits are needed to redeem 1 reward token (min 1).
      </p>
      <p className="text-xs text-[#2d7a2d]">
        <strong>Total max:</strong> Maximum total redeems allowed (0 = unlimited). E.g. 100 = only 100 redeems total.
      </p>
      <p className="text-xs text-[#2d7a2d]">
        <strong>Max per address:</strong> Maximum redeems per wallet (0 = unlimited). E.g. 1 = each wallet can redeem only once.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
          Total max
          <input
            type="number"
            value={totalMax}
            onChange={e => onSetTotalMax(Number(e.target.value) || 0)}
            min={0}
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
    </div>
  );
}
