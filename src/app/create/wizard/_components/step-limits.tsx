"use client";

import { StepHeader, DetailsHelp } from './step-layout';
import { LCD_HINT_TEXT, LCD_INPUT } from '@/lib/lcd-chrome';
import { validateCampaignName, validateSlugBase } from '@/lib/campaign-slug';

interface StepLimitsProps {
  campaignName: string;
  slugBase: string;
  slugBaseTouched: boolean;
  startTime: string;
  endTime: string;
  perAddressMax: number;
  timeWindowError?: string | null;
  /** After the step has been opened, required-field errors show even on empty inputs. */
  showIssues?: boolean;
  onSetCampaignName: (val: string) => void;
  onSetSlugBase: (val: string) => void;
  onSetStartTime: (val: string) => void;
  onSetEndTime: (val: string) => void;
  onSetPerAddressMax: (val: number) => void;
}

export function StepLimits({
  campaignName,
  slugBase,
  slugBaseTouched,
  startTime,
  endTime,
  perAddressMax,
  timeWindowError,
  showIssues = false,
  onSetCampaignName,
  onSetSlugBase,
  onSetStartTime,
  onSetEndTime,
  onSetPerAddressMax,
}: StepLimitsProps) {
  const nameError = validateCampaignName(campaignName);
  const slugError = validateSlugBase(slugBase);

  return (
    <div className="flex flex-col gap-4">
      <StepHeader
        title="Limits & identity"
        description="Name your campaign, set the URL slug base, time window, and max redeems per wallet."
      />

      <div className="flex flex-col gap-4">
        <label className="flex flex-col text-sm">
          Campaign name
          <input
            type="text"
            value={campaignName}
            onChange={e => onSetCampaignName(e.target.value)}
            maxLength={64}
            placeholder="Summer Drop Edition 1"
            className={`mt-1 ${LCD_INPUT}`}
          />
        </label>
        {nameError && (showIssues || campaignName.length > 0) && (
          <p className="text-sm text-amber-400">{nameError}</p>
        )}

        <label className="flex flex-col text-sm">
          URL slug base
          <input
            type="text"
            value={slugBase}
            onChange={e => onSetSlugBase(e.target.value)}
            maxLength={40}
            placeholder="summer-drop-edition-1"
            className={`mt-1 ${LCD_INPUT}`}
          />
        </label>
        <p className={LCD_HINT_TEXT}>
          Final URL will be <code className="text-[#65ff63]">/burn/{slugBase || '…'}-id{'{N}'}</code>
          {!slugBaseTouched && ' (auto from name; edit anytime)'}
        </p>
        {slugError && (showIssues || slugBase.length > 0) && (
          <p className="text-sm text-amber-400">{slugError}</p>
        )}

        <div>
          <h3 className="text-sm font-medium mb-2">Time window</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col text-sm">
              Start
              <input
                type="datetime-local"
                value={startTime}
                onChange={e => onSetStartTime(e.target.value)}
                className={`mt-1 ${LCD_INPUT}`}
              />
            </label>
            <label className="flex flex-col text-sm">
              End
              <input
                type="datetime-local"
                value={endTime}
                onChange={e => onSetEndTime(e.target.value)}
                className={`mt-1 ${LCD_INPUT}`}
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
            className={`mt-1 w-32 ${LCD_INPUT}`}
          />
        </label>
      </div>

      {timeWindowError && (
        <p className="text-sm text-amber-400">{timeWindowError}</p>
      )}

      <DetailsHelp>
        <p><strong>Name:</strong> Display title on listings and the burn page (max 64 characters).</p>
        <p><strong>Slug base:</strong> Lowercase letters, numbers, and single hyphens (3–40 chars). The contract appends <code>-id{'{campaign_id}'}</code> at create time.</p>
        <p><strong>Time window:</strong> Start and end times are optional. Empty means no time limit — the campaign stays open until closed manually or rewards run out. Times use your browser timezone. After the end time passes, a grace period begins (default 3 days; platform-configurable): you can withdraw any remaining reward tokens. If you do nothing, anyone can send them to the community wallet after the grace period.</p>
        <p><strong>Max per address:</strong> Maximum redeems per wallet. 0 = unlimited. Example: 1 means each wallet can redeem only once (e.g. for exclusive drops). Max total redeems is determined by your reward pool (deposit ÷ editions per redeem) from Step 4.</p>
      </DetailsHelp>
    </div>
  );
}
