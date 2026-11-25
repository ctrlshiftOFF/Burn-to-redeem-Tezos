"use client";

import type { ReactNode } from 'react';
import { DetailsHelp, StepConfigDropdown, StepHeader, WizardStepShell } from './step-layout';
import { LCD_HINT_TEXT, LCD_INPUT, LCD_SUMMARY_PANEL } from '@/lib/lcd-chrome';
import { validateCampaignName, validateSlugBase } from '@/lib/campaign-slug';

interface StepLimitsProps {
  campaignName: string;
  slugBase: string;
  startTime: string;
  endTime: string;
  perAddressMax: number;
  timeWindowError?: string | null;
  /** After the step has been opened, required-field errors show even on empty inputs. */
  showIssues?: boolean;
  actions?: ReactNode;
  onSetCampaignName: (val: string) => void;
  onSetSlugBase: (val: string) => void;
  onSetStartTime: (val: string) => void;
  onSetEndTime: (val: string) => void;
  onSetPerAddressMax: (val: number) => void;
}

function campaignUrl(slugBase: string) {
  return (
    <code className="text-[#65ff63]">/burn/{slugBase || '…'}-id{'{N}'}</code>
  );
}

export function StepLimits({
  campaignName,
  slugBase,
  startTime,
  endTime,
  perAddressMax,
  timeWindowError,
  showIssues = false,
  actions,
  onSetCampaignName,
  onSetSlugBase,
  onSetStartTime,
  onSetEndTime,
  onSetPerAddressMax,
}: StepLimitsProps) {
  const nameError = validateCampaignName(campaignName);
  const slugError = validateSlugBase(slugBase);
  const visibleNameError = nameError && (showIssues || campaignName.length > 0) ? nameError : null;
  const visibleSlugError = slugError && (showIssues || slugBase.length > 0) ? slugError : null;
  const timeWindowSummary = !startTime && !endTime
    ? 'No limits'
    : `${startTime ? 'Start set' : 'No start'} · ${endTime ? 'End set' : 'No end'}`;
  const nameNeedsAttention = !campaignName || !!visibleNameError;
  const slugNeedsAttention = !slugBase || !!visibleSlugError;
  const windowNeedsAttention = !!timeWindowError;

  return (
    <WizardStepShell
      left={
        <>
          <StepHeader
            title="Limits & identity"
            description="Name, link, and how long it stays open."
          />
          <div className="flex flex-col">
            <StepConfigDropdown
              leading
              label="Campaign name"
              summary={campaignName || 'Unset'}
              defaultOpen={nameNeedsAttention}
              attention={!!visibleNameError}
            >
              <label className="flex flex-col gap-2 text-sm">
                <input
                  type="text"
                  value={campaignName}
                  onChange={e => onSetCampaignName(e.target.value)}
                  maxLength={64}
                  placeholder="Summer Drop Edition 1"
                  className={LCD_INPUT}
                />
                {visibleNameError ? (
                  <span className="text-xs text-amber-400">{visibleNameError}</span>
                ) : (
                  <span className="text-xs text-zinc-500">Display title on listings and the burn page (max 64 characters).</span>
                )}
              </label>
            </StepConfigDropdown>

            <StepConfigDropdown
              label="URL slug base"
              summary={slugBase || 'Auto from name'}
              defaultOpen={!nameNeedsAttention && slugNeedsAttention}
              attention={!!visibleSlugError}
            >
              <label className="flex flex-col gap-2 text-sm">
                <input
                  type="text"
                  value={slugBase}
                  onChange={e => onSetSlugBase(e.target.value)}
                  maxLength={40}
                  placeholder="summer-drop-edition-1"
                  className={LCD_INPUT}
                />
                <span className={LCD_HINT_TEXT}>Campaign URL: {campaignUrl(slugBase)}</span>
                {visibleSlugError ? (
                  <span className="text-xs text-amber-400">{visibleSlugError}</span>
                ) : (
                  <span className="text-xs text-zinc-500">Lowercase letters, numbers, and single hyphens (3–40 chars).</span>
                )}
              </label>
            </StepConfigDropdown>

            <StepConfigDropdown
              label="Time window"
              summary={timeWindowSummary}
              defaultOpen={!nameNeedsAttention && !slugNeedsAttention && windowNeedsAttention}
              attention={!!timeWindowError}
            >
              <div className="flex flex-col gap-2 text-sm">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-zinc-500">Start</span>
                    <input
                      type="datetime-local"
                      value={startTime}
                      onChange={e => onSetStartTime(e.target.value)}
                      className={LCD_INPUT}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-zinc-500">End</span>
                    <input
                      type="datetime-local"
                      value={endTime}
                      onChange={e => onSetEndTime(e.target.value)}
                      className={LCD_INPUT}
                    />
                  </label>
                </div>
                {timeWindowError ? (
                  <p className="text-xs text-amber-400">{timeWindowError}</p>
                ) : (
                  <p className="text-xs text-zinc-500">Optional. Empty means no time limit.</p>
                )}
              </div>
            </StepConfigDropdown>

            <StepConfigDropdown
              label="Max per address"
              summary={perAddressMax === 0 ? 'Unlimited' : String(perAddressMax)}
              defaultOpen={!nameNeedsAttention && !slugNeedsAttention && !windowNeedsAttention}
            >
              <label className="flex flex-col gap-2 text-sm">
                <input
                  type="number"
                  value={perAddressMax}
                  onChange={e => onSetPerAddressMax(Number(e.target.value) || 0)}
                  min={0}
                  className={`w-32 ${LCD_INPUT}`}
                />
                <span className="text-xs text-zinc-500">0 = unlimited. Caps redeems per wallet.</span>
              </label>
            </StepConfigDropdown>
          </div>
        </>
      }
      center={
        <div className={`${LCD_SUMMARY_PANEL} max-w-xl gap-3`}>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#65ff63]">
            Campaign preview
          </p>
          <div className="flex flex-col gap-2">
            <p className={LCD_HINT_TEXT}>
              Name:{' '}
              <span className="text-[#65ff63]">{campaignName || 'Unset'}</span>
            </p>
            <p className={LCD_HINT_TEXT}>
              URL: {campaignUrl(slugBase)}
            </p>
            <p className={LCD_HINT_TEXT}>
              Window:{' '}
              <span className="text-[#65ff63]">{timeWindowSummary}</span>
            </p>
            <p className={LCD_HINT_TEXT}>
              Redeems per wallet:{' '}
              <span className="text-[#65ff63]">
                {perAddressMax === 0 ? 'Unlimited' : perAddressMax}
              </span>
            </p>
          </div>
          <p className="text-xs text-zinc-500">
            Edit any row on the left. Open one setting at a time — the rest stay summarized in the menu.
          </p>
        </div>
      }
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p><strong>Name:</strong> Display title on listings and the burn page (max 64 characters).</p>
          <p><strong>Slug base:</strong> Lowercase letters, numbers, and single hyphens (3–40 chars). The contract appends <code>-id{'{campaign_id}'}</code> at create time.</p>
          <p><strong>Time window:</strong> Start and end times are optional. Empty means no time limit — the campaign stays open until closed manually or rewards run out. Times use your browser timezone. After the end time passes, a grace period begins (default 3 days; platform-configurable): you can withdraw any remaining reward tokens. If you do nothing, anyone can send them to the community wallet after the grace period.</p>
          <p><strong>Max per address:</strong> Maximum redeems per wallet. 0 = unlimited. Example: 1 means each wallet can redeem only once (e.g. for exclusive drops). Max total redeems is determined by your reward pool (deposit ÷ editions per redeem) from Step 4.</p>
        </DetailsHelp>
      }
    />
  );
}
