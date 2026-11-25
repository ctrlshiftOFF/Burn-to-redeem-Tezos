"use client";

import type { ReactNode } from 'react';
import { DetailsHelp, StepConfigDropdown, StepHeader, useWizardAccordion, WizardHighlightSection, WizardPrompt, WizardStepShell } from './step-layout';
import { getTimeWindowInputBounds, type WizardStepIssue } from '../_lib/wizard-validation';
import { LCD_HINT_TEXT, LCD_INPUT } from '@/lib/lcd-chrome';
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
  stepIssues?: WizardStepIssue[];
  onGoToStep?: (step: number) => void;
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

function WindowFields({
  startTime,
  endTime,
  timeWindowError,
  onSetStartTime,
  onSetEndTime,
}: {
  startTime: string;
  endTime: string;
  timeWindowError?: string | null;
  onSetStartTime: (val: string) => void;
  onSetEndTime: (val: string) => void;
}) {
  const timeBounds = getTimeWindowInputBounds();
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <label className="flex min-w-0 flex-col gap-1 text-sm">
        <span className="text-xs text-zinc-500">Start</span>
        <input
          type="datetime-local"
          value={startTime}
          min={timeBounds.startMin}
          max={timeBounds.max}
          onChange={e => onSetStartTime(e.target.value)}
          className={`min-w-0 max-w-full ${LCD_INPUT}`}
        />
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-sm">
        <span className="text-xs text-zinc-500">End</span>
        <input
          type="datetime-local"
          value={endTime}
          min={timeBounds.endMin}
          max={timeBounds.max}
          onChange={e => onSetEndTime(e.target.value)}
          className={`min-w-0 max-w-full ${LCD_INPUT}`}
        />
      </label>
      {timeWindowError ? <p className="text-xs text-amber-400">{timeWindowError}</p> : null}
    </div>
  );
}

function LimitsEditor({
  campaignName,
  slugBase,
  startTime,
  endTime,
  perAddressMax,
  timeWindowError,
  visibleNameError,
  visibleSlugError,
  onSetCampaignName,
  onSetSlugBase,
  onSetStartTime,
  onSetEndTime,
  onSetPerAddressMax,
}: {
  campaignName: string;
  slugBase: string;
  startTime: string;
  endTime: string;
  perAddressMax: number;
  timeWindowError?: string | null;
  visibleNameError: string | null;
  visibleSlugError: string | null;
  onSetCampaignName: (val: string) => void;
  onSetSlugBase: (val: string) => void;
  onSetStartTime: (val: string) => void;
  onSetEndTime: (val: string) => void;
  onSetPerAddressMax: (val: number) => void;
}) {
  const { openId } = useWizardAccordion();
  const timeBounds = getTimeWindowInputBounds();

  return (
    <div className="flex max-w-xl flex-col">
      <WizardHighlightSection active={openId === 'name'} label="Campaign name">
        <input
          type="text"
          value={campaignName}
          onChange={e => onSetCampaignName(e.target.value)}
          maxLength={64}
          placeholder="Summer Drop Edition 1"
          className={LCD_INPUT}
        />
        {visibleNameError ? (
          <p className="text-xs text-amber-400">{visibleNameError}</p>
        ) : (
          <p className="text-xs text-zinc-500">Display title on listings and the burn page (max 64 characters).</p>
        )}
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'slug'} label="URL slug base">
        <input
          type="text"
          value={slugBase}
          onChange={e => onSetSlugBase(e.target.value)}
          maxLength={40}
          placeholder="summer-drop-edition-1"
          className={LCD_INPUT}
        />
        <p className={LCD_HINT_TEXT}>Campaign URL: {campaignUrl(slugBase)}</p>
        {visibleSlugError ? (
          <p className="text-xs text-amber-400">{visibleSlugError}</p>
        ) : (
          <p className="text-xs text-zinc-500">Lowercase letters, numbers, and single hyphens (3–40 chars).</p>
        )}
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'window'} label="Time window">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-xs text-zinc-500">Start</span>
            <input
              type="datetime-local"
              value={startTime}
              min={timeBounds.startMin}
              max={timeBounds.max}
              onChange={e => onSetStartTime(e.target.value)}
              className={LCD_INPUT}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-xs text-zinc-500">End</span>
            <input
              type="datetime-local"
              value={endTime}
              min={timeBounds.endMin}
              max={timeBounds.max}
              onChange={e => onSetEndTime(e.target.value)}
              className={LCD_INPUT}
            />
          </label>
        </div>
        {timeWindowError ? (
          <p className="text-xs text-amber-400">{timeWindowError}</p>
        ) : (
          <p className="text-xs text-zinc-500">Optional. Empty means no time limit. A time you set must be between now and 10 years from now.</p>
        )}
      </WizardHighlightSection>
      <WizardHighlightSection active={openId === 'max'} label="Max per address">
        <input
          type="number"
          value={perAddressMax}
          onChange={e => onSetPerAddressMax(Number(e.target.value) || 0)}
          min={0}
          className={`w-32 ${LCD_INPUT}`}
        />
        <p className="text-xs text-zinc-500">0 = unlimited. Caps redeems per wallet.</p>
      </WizardHighlightSection>
    </div>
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
  stepIssues = [],
  onGoToStep,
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
              id="name"
              label="Campaign name"
              summary={campaignName || 'Unset'}
              body="detached"
              defaultOpen={nameNeedsAttention}
              attention={!!visibleNameError}
            >
              <input
                type="text"
                value={campaignName}
                onChange={e => onSetCampaignName(e.target.value)}
                maxLength={64}
                placeholder="Summer Drop Edition 1"
                className={LCD_INPUT}
              />
              {visibleNameError ? (
                <p className="mt-1 text-xs text-amber-400">{visibleNameError}</p>
              ) : null}
            </StepConfigDropdown>
            <StepConfigDropdown
              id="slug"
              label="URL slug base"
              summary={slugBase || 'Auto from name'}
              body="detached"
              defaultOpen={!nameNeedsAttention && slugNeedsAttention}
              attention={!!visibleSlugError}
            >
              <input
                type="text"
                value={slugBase}
                onChange={e => onSetSlugBase(e.target.value)}
                maxLength={40}
                placeholder="summer-drop-edition-1"
                className={LCD_INPUT}
              />
              {visibleSlugError ? (
                <p className="mt-1 text-xs text-amber-400">{visibleSlugError}</p>
              ) : null}
            </StepConfigDropdown>
            <StepConfigDropdown
              id="window"
              label="Time window"
              summary={timeWindowSummary}
              body="detached"
              defaultOpen={!nameNeedsAttention && !slugNeedsAttention && windowNeedsAttention}
              attention={!!timeWindowError}
            >
              <WindowFields
                startTime={startTime}
                endTime={endTime}
                timeWindowError={timeWindowError}
                onSetStartTime={onSetStartTime}
                onSetEndTime={onSetEndTime}
              />
            </StepConfigDropdown>
            <StepConfigDropdown
              id="max"
              label="Max per address"
              summary={perAddressMax === 0 ? 'Unlimited' : String(perAddressMax)}
              body="detached"
              defaultOpen={!nameNeedsAttention && !slugNeedsAttention && !windowNeedsAttention}
            >
              <input
                type="number"
                value={perAddressMax}
                onChange={e => onSetPerAddressMax(Number(e.target.value) || 0)}
                min={0}
                className={`w-32 max-w-full ${LCD_INPUT}`}
              />
            </StepConfigDropdown>
          </div>
        </>
      }
      center={
        <LimitsEditor
          campaignName={campaignName}
          slugBase={slugBase}
          startTime={startTime}
          endTime={endTime}
          perAddressMax={perAddressMax}
          timeWindowError={timeWindowError}
          visibleNameError={visibleNameError}
          visibleSlugError={visibleSlugError}
          onSetCampaignName={onSetCampaignName}
          onSetSlugBase={onSetSlugBase}
          onSetStartTime={onSetStartTime}
          onSetEndTime={onSetEndTime}
          onSetPerAddressMax={onSetPerAddressMax}
        />
      }
      right={
        <WizardPrompt
          issues={stepIssues}
          onGoToStep={onGoToStep}
          guide={[
            'Name the campaign. The slug follows the name until you edit it.',
            'Time window is optional. A time you set must be between now and 10 years from now, and the end must be after the start.',
            'Max per address: 0 means unlimited redeems per wallet.',
          ]}
        />
      }
      footerActions={actions}
      help={
        <DetailsHelp expand="up">
          <p><strong>Name:</strong> Display title on listings and the burn page (max 64 characters).</p>
          <p><strong>Slug base:</strong> Lowercase letters, numbers, and single hyphens (3–40 chars). The contract appends <code>-id{'{campaign_id}'}</code> at create time.</p>
          <p><strong>Time window:</strong> Start and end times are optional. Empty means no time limit — the campaign stays open until closed manually or rewards run out. A time you set must fall between now and 10 years from now, and the end must be later than the start. Times use your browser timezone. After the end time passes, a grace period begins (default 3 days; platform-configurable): you can withdraw any remaining reward tokens. If you do nothing, anyone can send them to the community wallet after the grace period.</p>
          <p><strong>Max per address:</strong> Maximum redeems per wallet. 0 = unlimited. Example: 1 means each wallet can redeem only once (e.g. for exclusive drops). Max total redeems is determined by your reward pool (deposit ÷ editions per redeem) from Step 4.</p>
        </DetailsHelp>
      }
    />
  );
}
