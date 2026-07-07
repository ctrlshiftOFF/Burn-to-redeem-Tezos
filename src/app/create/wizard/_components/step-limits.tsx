"use client";

import { StepHeader, DetailsHelp } from './step-layout';

interface StepLimitsProps {
  startTime: string;
  endTime: string;
  perAddressMax: number;
  timeWindowError?: string | null;
  onSetStartTime: (val: string) => void;
  onSetEndTime: (val: string) => void;
  onSetPerAddressMax: (val: number) => void;
}

export function StepLimits({
  startTime,
  endTime,
  perAddressMax,
  timeWindowError,
  onSetStartTime,
  onSetEndTime,
  onSetPerAddressMax,
}: StepLimitsProps) {
  return (
    <div className="flex flex-col gap-4">
      <StepHeader
        title="Limits"
        description="Set time window and max redeems per wallet. Use 0 for unlimited."
      />

      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-sm font-medium mb-2">Time window</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col text-sm">
              Start
              <input
                type="datetime-local"
                value={startTime}
                onChange={e => onSetStartTime(e.target.value)}
                className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
              />
            </label>
            <label className="flex flex-col text-sm">
              End
              <input
                type="datetime-local"
                value={endTime}
                onChange={e => onSetEndTime(e.target.value)}
                className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
              />
            </label>
          </div>
        </div>

        <label className="flex flex-col text-sm">
          Max per address
          <input
            type="number"
            value={perAddressMax}
            onChange={e => onSetPerAddressMax(Number(e.target.value) || 0)}
            min={0}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63] w-32"
          />
        </label>
      </div>

      {timeWindowError && (
        <p className="text-sm text-amber-400">{timeWindowError}</p>
      )}

      <DetailsHelp>
        <p><strong>Time window:</strong> Start and end times are optional. Empty means no time limit — the campaign stays open until closed manually or rewards run out. Times use your browser timezone. After the end time passes, a 3‑day grace period begins: you can withdraw any remaining reward tokens. If you do nothing, anyone can send them to the community wallet after the grace period.</p>
        <p><strong>Max per address:</strong> Maximum redeems per wallet. 0 = unlimited. Example: 1 means each wallet can redeem only once (e.g. for exclusive drops). Max total redeems is determined by your reward pool (deposit ÷ editions per redeem) from Step 4.</p>
      </DetailsHelp>
    </div>
  );
}
