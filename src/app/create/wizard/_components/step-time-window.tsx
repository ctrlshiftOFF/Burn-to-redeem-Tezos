"use client";

import { StepHeader, DetailsHelp } from './step-layout';

interface StepTimeWindowProps {
  startTime: string;
  endTime: string;
  onSetStartTime: (val: string) => void;
  onSetEndTime: (val: string) => void;
}

export function StepTimeWindow({
  startTime,
  endTime,
  onSetStartTime,
  onSetEndTime,
}: StepTimeWindowProps) {
  return (
    <div className="flex flex-col gap-4">
      <StepHeader
        title="Time Window"
        description="Optionally set start and end times. Leave empty for no restriction."
      />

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

      <DetailsHelp>
        <p>Start and end times are optional. Empty means no time limit — the campaign stays open until closed manually or rewards run out. Times use your browser timezone. After the end time passes, a 3‑day grace period begins: you can withdraw any remaining reward tokens. If you do nothing, anyone can send them to the community wallet after the grace period.</p>
      </DetailsHelp>
    </div>
  );
}
