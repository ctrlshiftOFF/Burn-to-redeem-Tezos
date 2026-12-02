"use client";

import Link from 'next/link';
import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { LCD_BUTTON_PRIMARY, LCD_BUTTON_SECONDARY, LCD_CHROME_HEADER_TEXT, LCD_SCROLLBAR, LCD_SURFACE_BORDER } from '@/lib/lcd-chrome';
import type { WizardNotice, WizardNoticeLevel } from '../_lib/wizard-validation';

/** Shell Learn more and every config row share this so only one panel is open. */
const WIZARD_HELP_ID = 'learn-more';

interface WizardAccordionApi {
  /** Root-level open row. Desktop highlight sections read this. */
  openId: string | null;
  isOpen: (id: string) => boolean;
  /** Closes other rows that share `parentId`. A nested row does not close its parent. */
  toggle: (id: string, parentId?: string | null) => void;
  /** Opens this panel when nothing else is open yet. A nested id also opens its parent. */
  claimDefault: (id: string, parentId?: string | null) => void;
}

const WizardAccordionContext = createContext<WizardAccordionApi | null>(null);

/** The shell reports the open row so the log can hint for that row only. */
const WizardFocusContext = createContext<(menuId: string | null) => void>(() => {});

export function WizardFocusReporter({
  onChange,
  children,
}: {
  onChange: (menuId: string | null) => void;
  children: ReactNode;
}) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const report = useCallback((menuId: string | null) => {
    onChangeRef.current(menuId);
  }, []);
  return (
    <WizardFocusContext.Provider value={report}>
      {children}
    </WizardFocusContext.Provider>
  );
}

export function useWizardAccordion(): WizardAccordionApi {
  const api = useContext(WizardAccordionContext);
  if (!api) {
    throw new Error('useWizardAccordion must be used inside WizardStepShell');
  }
  return api;
}

function focusedMenuId(openByParent: Record<string, string | null>): string | null {
  const root = openByParent.root ?? null;
  if (root == null) return null;
  return openByParent[root] ?? root;
}

function WizardAccordion({ children }: { children: ReactNode }) {
  const [openByParent, setOpenByParent] = useState<Record<string, string | null>>({});
  const reportFocus = useContext(WizardFocusContext);
  useLayoutEffect(() => {
    reportFocus(focusedMenuId(openByParent));
  }, [openByParent, reportFocus]);
  useEffect(() => () => reportFocus(null), [reportFocus]);
  const toggle = useCallback((id: string, parentId?: string | null) => {
    const key = parentId ?? 'root';
    setOpenByParent(current => ({
      ...current,
      [key]: current[key] === id ? null : id,
    }));
  }, []);
  const claimDefault = useCallback((id: string, parentId?: string | null) => {
    setOpenByParent(current => {
      if (parentId) {
        if (current.root != null && current.root !== parentId) return current;
        if (current[parentId] != null) return current;
        return { ...current, root: parentId, [parentId]: id };
      }
      if (current.root != null) return current;
      return { ...current, root: id };
    });
  }, []);
  const isOpen = useCallback((id: string) => Object.values(openByParent).includes(id), [openByParent]);
  const openId = openByParent.root ?? null;
  const value = useMemo(
    () => ({ openId, isOpen, toggle, claimDefault }),
    [openId, isOpen, toggle, claimDefault],
  );
  return (
    <WizardAccordionContext.Provider value={value}>
      {children}
    </WizardAccordionContext.Provider>
  );
}

interface StepHeaderProps {
  title: string;
  description: string;
}

export function StepHeader({ title, description }: StepHeaderProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[#65ff63] sm:text-base sm:tracking-[0.18em]">
        {title}
      </h2>
      <p className="text-sm text-zinc-400">{description}</p>
    </div>
  );
}

/** Right-column block. The open left row tints this section and brightens its rule. */
export function WizardHighlightSection({
  active,
  label,
  value,
  children,
}: {
  active: boolean;
  label: string;
  value?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!active) return;
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [active]);

  return (
    <section
      ref={ref}
      className={`${active ? 'flex' : 'hidden xl:flex'} flex-col gap-2 border-b px-3 py-4 last:border-b-0 ${
        active
          ? 'border-[#65ff63]/70 bg-[#65ff63]/5'
          : 'border-[#65ff63]/15'
      }`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className={`text-sm ${active ? 'text-[#65ff63]' : 'text-zinc-300'}`}>{label}</p>
        {value != null && <div className="font-mono text-2xl leading-none text-[#65ff63]">{value}</div>}
      </div>
      {children}
    </section>
  );
}

const NOTICE_LEVEL_LABEL: Record<WizardNoticeLevel, string> = {
  err: 'ERR',
  warn: 'WARN',
  info: 'INFO',
  hint: 'HINT',
};

const NOTICE_LEVEL_CLASS: Record<WizardNoticeLevel, string> = {
  err: 'text-amber-400',
  warn: 'text-amber-300',
  info: 'text-[#65ff63]',
  hint: 'text-zinc-500',
};

function noticeKey(notice: WizardNotice): string {
  return `${notice.step}:${notice.level}:${notice.code}:${notice.message}`;
}

/**
 * One log line for every wizard notice.
 * `> 02  ERR  burn-tokens  Select at least one burn token.`
 * A line jumps to its step when that step is not the one on screen.
 */
export function WizardLog({
  notices,
  currentStep,
  onGoToStep,
}: {
  notices: WizardNotice[];
  currentStep?: number;
  onGoToStep?: (step: number) => void;
}) {
  if (notices.length === 0) return null;
  return (
    <div className="my-auto flex w-full flex-col font-mono text-[11px] leading-[14px] tabular-nums">
      {notices.map(notice => {
        const canJump = Boolean(onGoToStep) && notice.level !== 'hint' && notice.step !== currentStep;
        const line = (
          <span className="flex min-w-0 gap-2">
            <span className="shrink-0 text-zinc-600">{'>'}</span>
            <span className="w-6 shrink-0">{String(notice.step).padStart(2, '0')}</span>
            <span className="w-10 shrink-0">{NOTICE_LEVEL_LABEL[notice.level]}</span>
            <span className="w-36 shrink-0">{notice.code}</span>
            <span className={`min-w-0 ${notice.level === 'hint' ? 'text-zinc-400' : 'text-zinc-200'}`}>
              {notice.message}
            </span>
          </span>
        );
        const className = `block w-full text-left ${NOTICE_LEVEL_CLASS[notice.level]}`;
        if (!canJump) {
          return (
            <p key={noticeKey(notice)} className={className}>
              {line}
            </p>
          );
        }
        return (
          <button
            key={noticeKey(notice)}
            type="button"
            onClick={() => onGoToStep?.(notice.step)}
            className={`${className} hover:opacity-80`}
          >
            {line}
          </button>
        );
      })}
    </div>
  );
}

const amberCorner = 'pointer-events-none absolute h-2 w-2 border-amber-500';

/** Thin amber frame: L corners on a 1px orange rule, same profile as the viewport brackets. */
function AmberBracketFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative border border-amber-500/40 bg-black/90">
      <span className={`${amberCorner} left-0 top-0 border-l border-t`} />
      <span className={`${amberCorner} right-0 top-0 border-r border-t`} />
      <span className={`${amberCorner} bottom-0 left-0 border-b border-l`} />
      <span className={`${amberCorner} bottom-0 right-0 border-b border-r`} />
      {children}
    </div>
  );
}

function noticeLead(notice: WizardNotice): string {
  return `> ${String(notice.step).padStart(2, '0')}  ${NOTICE_LEVEL_LABEL[notice.level]}  ${notice.code}  ${notice.message}`;
}

/**
 * Mobile reading of the same log the desktop prompt shows.
 * A lone hint is one quiet line. Errors open the amber rail.
 * A tap on that rail shows every line.
 */
export function WizardMobileAlertBanner({
  notices,
  currentStep,
  onGoToStep,
}: {
  notices: WizardNotice[];
  currentStep: number;
  onGoToStep?: (step: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const attention = notices.filter(notice => notice.level !== 'hint');
  const alertKey = attention.map(noticeKey).join('|');

  useEffect(() => {
    setOpen(false);
  }, [alertKey]);

  if (attention.length === 0) {
    const hint = notices.find(notice => notice.level === 'hint');
    if (!hint) return null;
    return (
      <p className="relative z-30 mt-4 truncate border border-[#65ff63]/20 bg-black/40 px-3 py-1 font-mono text-[11px] leading-4 text-zinc-400 xl:hidden">
        {noticeLead(hint)}
      </p>
    );
  }

  const lead = attention[0];
  const leadLine = noticeLead(lead);

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close alerts"
          className="fixed inset-0 z-20 cursor-default xl:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <div className="relative z-30 mt-4 xl:hidden">
        <AmberBracketFrame>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen(current => !current)}
            className="flex w-full min-w-0 items-center gap-2 px-3 py-1 text-left"
          >
            <span className={`min-w-0 flex-1 truncate font-mono text-[11px] leading-4 ${NOTICE_LEVEL_CLASS[lead.level]}`}>
              {leadLine}
            </span>
            {attention.length > 1 ? (
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-amber-400/80">
                {attention.length}
              </span>
            ) : null}
          </button>
        </AmberBracketFrame>
        {open ? (
          <div id={listId} className="absolute inset-x-0 top-full z-30 mt-1">
            <AmberBracketFrame>
              <div className={`max-h-[50vh] overflow-y-auto px-3 py-2 ${LCD_SCROLLBAR}`}>
                <WizardLog
                  notices={notices}
                  currentStep={currentStep}
                  onGoToStep={step => {
                    setOpen(false);
                    onGoToStep?.(step);
                  }}
                />
              </div>
            </AmberBracketFrame>
          </div>
        ) : null}
      </div>
    </>
  );
}

interface DetailsHelpProps {
  summary?: string;
  /**
   * `up` opens a floating panel above the summary (mobile).
   * `column` grows upward inside the desktop left column.
   */
  expand?: 'up' | 'down' | 'column';
  /** Stable accordion id. The shell Learn more always uses `learn-more`. */
  panelId?: string;
  children: React.ReactNode;
}

interface StepConfigDropdownProps {
  /** Stable id when another region needs to know which row is open. */
  id?: string;
  label: string;
  summary: string;
  /** `detached` keeps the desktop row as a selector; children still render inside on mobile. */
  body?: 'inline' | 'detached';
  /** When set, this row is nested: toggling it does not close the parent. */
  parentId?: string | null;
  children?: ReactNode;
  defaultOpen?: boolean;
  attention?: boolean;
  /** First row in a step: extra space and a rule under the subtitle. */
  leading?: boolean;
}

interface WizardStepShellProps {
  left: ReactNode;
  center: ReactNode;
  right?: ReactNode;
  footerActions?: ReactNode;
  /** Pinned to the bottom-left of the step frame. */
  help?: ReactNode;
}

function HelpSlot({ help }: { help: ReactNode }) {
  const { isOpen } = useWizardAccordion();
  const open = isOpen(WIZARD_HELP_ID);
  return (
    <div className={open
      ? 'flex min-h-0 w-full flex-1 flex-col overflow-hidden'
      : 'mt-auto w-full shrink-0'}>
      <div className={open ? 'hidden h-full min-h-0 xl:block' : 'hidden xl:block'}>
        {withHelpProps(help, 'column')}
      </div>
      <div className="xl:hidden">{withHelpProps(help, 'up')}</div>
    </div>
  );
}

function withHelpProps(help: ReactNode, expand: DetailsHelpProps['expand']) {
  if (isValidElement(help)) {
    return cloneElement(help as ReactElement<DetailsHelpProps>, {
      expand,
      panelId: WIZARD_HELP_ID,
    });
  }
  return help;
}

/** Same action node is placed in the desktop bar and the mobile foot. Clone so both mount. */
function cloneFooter(node: ReactNode) {
  return isValidElement(node) ? cloneElement(node) : node;
}

const mobileActionButton =
  'inline-flex h-11 min-h-11 flex-1 items-center justify-center !px-2 text-center text-[10px] leading-tight xl:h-10 xl:min-h-10 xl:flex-none xl:!px-4 xl:text-sm';

/** Viewport-fixed so a scrolling step cannot push Back/Next below the fold. Portaled so overflow:hidden ancestors do not clip it. */
function MobileStepFooter({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-20 xl:hidden">
        <div className="absolute inset-x-0 bottom-[calc(max(2.25rem,env(safe-area-inset-bottom))+2.75rem)] h-8 bg-[linear-gradient(to_bottom,transparent_0%,black_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[calc(max(2.25rem,env(safe-area-inset-bottom))+2.75rem)] bg-black" />
      </div>
      <div className="fixed inset-x-9 bottom-[max(2.25rem,env(safe-area-inset-bottom))] z-30 bg-black sm:inset-x-11 xl:hidden">
        {children}
      </div>
    </>,
    document.body,
  );
}

/** Desktop: context column | selection column with a bottom bar under the selection only. */
export function WizardStepShell({ left, center, right, footerActions, help }: WizardStepShellProps) {
  const columnRule = 'xl:border-l xl:border-[#65ff63]/15 xl:pl-4';
  const desktopScroll = `xl:h-full xl:min-h-0 xl:overflow-y-auto ${LCD_SCROLLBAR}`;
  return (
    <WizardAccordion>
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden">
    <div className={`grid min-h-0 min-w-0 flex-1 grid-cols-1 items-start gap-6 overflow-x-hidden overflow-y-auto pb-32 pr-3 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,2.55fr)] xl:items-stretch xl:gap-5 xl:overflow-hidden xl:pb-0 xl:pr-0 ${LCD_SCROLLBAR}`}>
      <section className="flex min-w-0 flex-col gap-3 xl:h-full xl:min-h-0 xl:gap-2 xl:overflow-hidden">
        <div className="shrink-0">{left}</div>
        {help ? <HelpSlot help={help} /> : null}
      </section>
      <section className={`hidden min-h-0 min-w-0 flex-col xl:flex xl:h-full ${columnRule}`}>
        <div className={`min-h-0 flex-1 ${desktopScroll}`}>
          <div className="flex min-w-0 flex-col gap-3">{center}</div>
        </div>
        {(right || footerActions) && (
          <div className="mt-2 hidden shrink-0 items-center gap-2 xl:flex">
            {right ? (
              <div className={`hidden h-10 min-h-10 min-w-0 flex-1 overflow-y-auto border border-[#65ff63]/20 bg-black/40 px-2 font-mono text-[11px] leading-[14px] text-zinc-300 xl:flex xl:flex-col [&_p]:text-[11px] [&_p]:leading-[14px] ${LCD_SCROLLBAR}`}>
                {right}
              </div>
            ) : null}
            {footerActions ? <div className="shrink-0">{cloneFooter(footerActions)}</div> : null}
          </div>
        )}
      </section>
    </div>
    {footerActions ? (
      <MobileStepFooter>{cloneFooter(footerActions)}</MobileStepFooter>
    ) : null}
    </div>
    </WizardAccordion>
  );
}

export function WizardStepActions({
  canGoBack,
  canGoNext = true,
  onBack,
  onNext,
}: {
  canGoBack: boolean;
  canGoNext?: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex w-full max-w-full items-center gap-2">
      <button
        type="button"
        onClick={onBack}
        disabled={!canGoBack}
        className={`${LCD_BUTTON_SECONDARY} ${mobileActionButton} disabled:opacity-30`}
      >
        Back
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={!canGoNext}
        className={`${LCD_BUTTON_PRIMARY} ${mobileActionButton}`}
      >
        Next
      </button>
    </div>
  );
}

export function WizardReviewActions({
  onBack,
  onPreview,
  onCreate,
  isSubmitting,
  canCreate,
  createdCampaignSlug,
}: {
  onBack: () => void;
  onPreview: () => void;
  onCreate: () => void;
  isSubmitting: boolean;
  canCreate: boolean;
  createdCampaignSlug: string | null;
}) {
  return (
    <div className="flex w-full max-w-full items-center gap-2">
      <button
        type="button"
        onClick={onBack}
        className={`${LCD_BUTTON_SECONDARY} ${mobileActionButton}`}
      >
        Back
      </button>
      {createdCampaignSlug ? (
        <Link
          href={`/burn/${createdCampaignSlug}`}
          className={`${LCD_BUTTON_PRIMARY} ${mobileActionButton}`}
        >
          Open campaign
        </Link>
      ) : (
        <>
          <button
            type="button"
            onClick={onPreview}
            disabled={isSubmitting}
            className={`${LCD_BUTTON_SECONDARY} ${mobileActionButton} disabled:opacity-40`}
          >
            Preview
          </button>
          <button
            type="button"
            onClick={onCreate}
            disabled={!canCreate}
            className={`${LCD_BUTTON_PRIMARY} ${mobileActionButton} disabled:opacity-40`}
          >
            {isSubmitting ? 'Creating…' : 'Create campaign'}
          </button>
        </>
      )}
    </div>
  );
}

export function StepConfigDropdown({
  id,
  label,
  summary,
  children,
  body = 'inline',
  parentId = null,
  defaultOpen = false,
  attention = false,
  leading = false,
}: StepConfigDropdownProps) {
  const autoId = useId();
  const panelId = id ?? autoId;
  const { isOpen, toggle, claimDefault } = useWizardAccordion();
  const open = isOpen(panelId);
  const rowRef = useRef<HTMLDivElement>(null);
  const claimed = useRef(false);

  useEffect(() => {
    if (!defaultOpen || claimed.current) return;
    if (rowRef.current?.offsetParent == null) return;
    claimed.current = true;
    claimDefault(panelId, parentId);
  }, [claimDefault, defaultOpen, panelId, parentId]);

  return (
    <div ref={rowRef} className={`min-w-0 border-b border-[#65ff63]/20 py-1 ${leading ? 'mt-6 border-t' : ''}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => toggle(panelId, parentId)}
        className="flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 py-1.5 text-left text-sm text-zinc-300"
      >
        <span className={`truncate ${open ? 'text-[#65ff63]' : ''}`}>{label}</span>
        <span className="flex min-w-0 items-center gap-2 text-xs">
          <span className={`truncate ${attention ? 'text-amber-400' : 'text-zinc-500'}`}>{summary}</span>
          <span className={`text-[#65ff63] transition-transform duration-150 ${open ? 'rotate-90' : ''}`} aria-hidden>{'>'}</span>
        </span>
      </button>
      {open && children ? (
        <div className={`min-w-0 pb-2 pt-1 ${body === 'detached' ? 'xl:hidden' : ''}`}>{children}</div>
      ) : null}
    </div>
  );
}

export function DetailsHelp({ summary = "Learn more", expand = "down", panelId, children }: DetailsHelpProps) {
  const autoId = useId();
  const id = panelId ?? autoId;
  const { isOpen, toggle } = useWizardAccordion();
  const open = isOpen(id);
  const summaryClass = `w-full cursor-pointer flex items-center gap-2 text-left text-zinc-400 transition-colors hover:text-[#65ff63] ${LCD_CHROME_HEADER_TEXT}`;
  const bodyTextClass = "text-xs text-zinc-400 space-y-1.5 [&>p]:leading-relaxed [&_a]:text-[#65ff63] [&_a]:underline [&_a:hover]:opacity-90";
  const boxedBodyClass = `border border-[#65ff63]/15 bg-black/95 p-3 ${bodyTextClass}`;

  const summaryButton = (
    <button type="button" aria-expanded={open} onClick={() => toggle(id)} className={summaryClass}>
      <span className="shrink-0 text-[#65ff63]" aria-hidden>(?)</span>
      {summary}
    </button>
  );

  if (expand === "column") {
    return (
      <div className={`learn-more-column w-full border px-3 py-2 ${LCD_SURFACE_BORDER} bg-black/80 ${open ? 'h-full min-h-0' : ''}`}>
        {summaryButton}
        {open ? (
          <div className={`learn-more-body mb-2 min-h-0 flex-1 border-b border-[#65ff63]/15 pb-2 pr-1 ${bodyTextClass} ${LCD_SCROLLBAR}`}>
            {children}
          </div>
        ) : null}
      </div>
    );
  }

  if (expand === "up") {
    return (
      <div className={`border px-3 py-2 ${LCD_SURFACE_BORDER} bg-black/80`}>
        {summaryButton}
        {open ? (
          <div className={`mt-2 max-h-48 overflow-y-auto border-t border-[#65ff63]/15 pt-2 pr-1 ${bodyTextClass} ${LCD_SCROLLBAR}`}>
            {children}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`border px-3 py-2 ${LCD_SURFACE_BORDER} bg-black/40 backdrop-blur-sm`}>
      {summaryButton}
      {open ? <div className={`mt-2 max-h-48 overflow-y-auto ${boxedBodyClass} ${LCD_SCROLLBAR}`}>{children}</div> : null}
    </div>
  );
}
