"use client";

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
      <h2 className="text-2xl font-semibold">Time Window</h2>
      <p className="text-sm text-[#3d9b3d]">
        Optionally set a start and end time for the campaign. Leave empty for no time restriction.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col text-sm">
          Start Time
          <input
            type="datetime-local"
            value={startTime}
            onChange={e => onSetStartTime(e.target.value)}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
          />
        </label>
        <label className="flex flex-col text-sm">
          End Time
          <input
            type="datetime-local"
            value={endTime}
            onChange={e => onSetEndTime(e.target.value)}
            className="mt-1 bg-[#071507] border border-[#14532d] rounded px-3 py-2 text-[#65ff63]"
          />
        </label>
      </div>

      <p className="text-xs text-[#2d7a2d]">
        Both fields are optional. If left empty the campaign has no time restriction.
      </p>
    </div>
  );
}
