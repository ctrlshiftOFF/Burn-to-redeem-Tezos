/**
 * Terminal command interpreter — a tiny MS-DOS-style shell.
 *
 * FICTION vs REALITY boundary (important for contributors):
 * - The boot sequence in `use-burn-redeem-state.ts` is the only theatre
 *   (e.g. "VERIFYING HARDWARE"). Do not align it to "truth".
 * - Every command here is REAL and must stay consistent with the physical
 *   buttons on the burn/redeem panels. `redeem` uses the same `canRedeem` gate
 *   as the REDEEM button; `status`/`batch` reflect real on-chain state.
 *
 * The interpreter is intentionally free of React: it reads an immutable
 * `TerminalSession` snapshot + `TerminalMode`, and performs effects through the
 * injected `TerminalActions`. This keeps it unit-testable and reusable by the
 * future single-panel mobile layout.
 */

import type { CampaignProps } from '@/lib/burn-redeem-types'
import {
  burnClosedMessage,
  GRACE_PERIOD_SECONDS,
  redeemClosedMessage,
} from '@/lib/campaign-lifecycle'
import type {
  BurnedDisplayPhase,
  BurnSelectionPhase,
  DisplayLogKind,
} from '@/hooks/use-burn-redeem-state'
import {
  buildHelpText,
  buildTutorialText,
  PROMPT_CONFIRM,
  BATCH_PROMPT_INTRO,
  BATCH_HELP,
  BATCH_GUARD_HINT,
  BATCH_EXIT,
  BATCH_NEEDS_CREDITS_LINES,
  BATCH_LIMITED_LINES,
  BURN_BLOCKED_BY_REDEEM_LIMIT_LINES,
  insufficientCreditsBatchLines,
  redeemLimitExceededLines,
} from './terminal-messages'
import { buildStatusLines } from './terminal-status'
import { getNextStepHint, type GuideState, type GuideSurface } from './terminal-guide'

/** Immutable snapshot of everything a command needs to decide what to do. */
export interface TerminalSession {
  isCampaignMode: boolean
  campaign: CampaignProps | null
  isConnected: boolean
  isConnecting: boolean
  userAddress: string | null
  redeemCredits: number
  creditsPerRedeem: number
  maxRedeemable: number
  redeemsRemaining: number
  redeemStatus: string
  redeemCount: number
  effectiveRedeemTokensCount: number
  effectiveBurnTokensCount: number
  hasRewardAvailable: boolean
  canBurn: boolean
  /** On-chain grace, in seconds. Defaults to the contract default when omitted by older callers. */
  gracePeriodSeconds?: number
  canRedeem: boolean
  burnedDisplayPhase: BurnedDisplayPhase
  selectedBurnCount: number
  burnSelectionPhase: BurnSelectionPhase
}

/** UI-owned transient mode (lives in React state, passed in each call). */
export interface TerminalMode {
  pendingConfirm: string | null
  isAwaitingBatchValue: boolean
  /**
   * `typed` — desktop DOS prompt (echo `> cmd`, keyboard copy).
   * `tap` — mobile action chips (no command echo; tap-oriented GUIDE).
   */
  surface?: GuideSurface
}

/** Side effects the interpreter is allowed to trigger. */
export interface TerminalActions {
  print: (message: string, kind?: DisplayLogKind) => void
  clearDisplay: () => void
  setPendingConfirm: (cmd: string | null) => void
  setAwaitingBatch: (awaiting: boolean) => void
  setTerminalInput: (value: string) => void
  focusInput: () => void
  setRedeemCount: (n: number) => void
  navigate: (path: string) => void
  startProcess: () => void
  doRedeem: () => void
  toggleSystemPower: () => void
  connectWallet: () => Promise<unknown>
  refreshOnChain?: () => void
}

const ACTION_COMMANDS = ['deploy', 'index', 'burn', 'redeem', 'exit'] as const

const ACTION_COMMAND_ALIASES: Record<string, (typeof ACTION_COMMANDS)[number]> = {
  create: 'deploy',
  campaigns: 'index',
}

function resolveActionCommand(raw: string): (typeof ACTION_COMMANDS)[number] | null {
  if ((ACTION_COMMANDS as readonly string[]).includes(raw)) {
    return raw as (typeof ACTION_COMMANDS)[number]
  }
  return ACTION_COMMAND_ALIASES[raw] ?? null
}

const NAMED_COMMANDS = new Set([
  'connect',
  'help',
  'tutorial',
  'guide',
  'next',
  'status',
  'status refresh',
  'batch',
])

/** True when typed input maps to a real command (gates/errors still count). */
function isKnownTypedCommand(raw: string): boolean {
  if (NAMED_COMMANDS.has(raw)) return true
  if (raw.startsWith('batch')) return true
  return resolveActionCommand(raw) != null
}

export interface BatchValidation {
  ok: boolean
  count?: number
  lines: string[]
}

/**
 * Pure validation of a requested batch quantity against the session.
 * Returns the lines to print and whether the value is accepted.
 */
export function validateBatchValue(n: number, s: TerminalSession): BatchValidation {
  if (!s.isCampaignMode || !s.campaign) {
    return { ok: false, lines: ['ERROR: BATCH only works on a campaign'] }
  }
  if (s.effectiveRedeemTokensCount === 0) {
    return { ok: false, lines: ['ERROR: NO REWARD TOKEN FOR THIS CAMPAIGN'] }
  }
  if (!s.isConnected) {
    return { ok: false, lines: ['ERROR: CONNECT WALLET FIRST'] }
  }
  if (s.redeemStatus === 'redeeming') {
    return { ok: false, lines: ['ERROR: REDEEM ALREADY IN PROGRESS'] }
  }
  if (s.maxRedeemable < 1) {
    if (s.redeemCredits < s.creditsPerRedeem) {
      return {
        ok: false,
        lines: [insufficientCreditsBatchLines(s.redeemCredits, s.redeemsRemaining, s.maxRedeemable)],
      }
    }
    return { ok: false, lines: ['ERROR: NO REDEEMS AVAILABLE (LIMIT OR STOCK)'] }
  }
  if (n < 1) {
    return { ok: false, lines: ['ERROR: BATCH MUST BE AT LEAST 1'] }
  }
  if (n > s.maxRedeemable) {
    return {
      ok: false,
      lines: [redeemLimitExceededLines(n, s.redeemCredits, s.redeemsRemaining, s.maxRedeemable)],
    }
  }
  return {
    ok: true,
    count: n,
    lines: [`OK · REDEEM BATCH = ${n} · CREDITS COST = ${n * s.creditsPerRedeem}`],
  }
}

/** Batch is only meaningful for 2+ redeems; a single redeem just uses REDEEM. */
export const MIN_BATCH_REDEEMS = 2

/**
 * Whether the BATCH flow may be opened right now. `maxRedeemable` already folds
 * in credits, per-address/global caps and reward stock, so requiring it to be
 * >= 2 is the single source of truth for "can the user batch at all".
 */
export function canUseBatch(s: TerminalSession): boolean {
  return (
    s.isCampaignMode &&
    !!s.campaign &&
    s.effectiveRedeemTokensCount > 0 &&
    s.isConnected &&
    s.redeemStatus !== 'redeeming' &&
    s.maxRedeemable >= MIN_BATCH_REDEEMS
  )
}

/** Lines explaining why BATCH is unavailable (same precedence as validateBatchValue). */
export function batchUnavailableLines(s: TerminalSession): string[] {
  if (!s.isCampaignMode || !s.campaign) return ['ERROR: BATCH only works on a campaign']
  if (s.effectiveRedeemTokensCount === 0) return ['ERROR: NO REWARD TOKEN FOR THIS CAMPAIGN']
  if (!s.isConnected) return ['ERROR: CONNECT WALLET FIRST']
  if (s.redeemStatus === 'redeeming') return ['ERROR: REDEEM ALREADY IN PROGRESS']
  // Below the 2-credit threshold the user must burn more; otherwise it is a cap/stock limit.
  if (s.redeemCredits < MIN_BATCH_REDEEMS * s.creditsPerRedeem) return [...BATCH_NEEDS_CREDITS_LINES]
  return [...BATCH_LIMITED_LINES]
}

/** Reason the `burn` command is unavailable when redeem cap already hit. */
export function burnBlockedByRedeemLimit(s: TerminalSession): boolean {
  return Number.isFinite(s.redeemsRemaining) && s.redeemsRemaining <= 0
}

/** Reason the `redeem` command is unavailable, aligned with the REDEEM button. */
export function redeemUnavailableReason(s: TerminalSession): string {
  if (!s.isConnected) return 'ERROR: CONNECT WALLET FIRST'
  if (s.effectiveRedeemTokensCount === 0) return 'ERROR: NO REWARD TOKEN FOR THIS CAMPAIGN'
  if (!s.hasRewardAvailable && s.campaign?.campaignData) {
    const closed = redeemClosedMessage(
      s.campaign.campaignData,
      new Date(),
      s.gracePeriodSeconds ?? GRACE_PERIOD_SECONDS,
    )
    if (closed) return closed
  }
  if (!s.hasRewardAvailable) return 'ERROR: NO REWARD AVAILABLE'
  if (s.redeemCredits < s.creditsPerRedeem) return 'ERROR: INSUFFICIENT CREDITS — BURN TOKENS FIRST'
  if (Number.isFinite(s.redeemsRemaining) && s.redeemsRemaining <= 0) {
    return 'ERROR: REDEEM LIMIT REACHED FOR THIS WALLET'
  }
  return 'ERROR: REDEEM NOT AVAILABLE RIGHT NOW'
}

function toGuideState(s: TerminalSession): GuideState {
  return {
    systemPowered: true,
    isConnected: s.isConnected,
    isConnecting: s.isConnecting,
    isCampaignMode: s.isCampaignMode,
    selectedBurnCount: s.selectedBurnCount,
    burnSelectionPhase: s.burnSelectionPhase,
    burnedDisplayPhase: s.burnedDisplayPhase,
    redeemCount: s.redeemCount,
    maxRedeemable: s.maxRedeemable,
    effectiveBurnTokensCount: s.effectiveBurnTokensCount,
    hasRewardAvailable: s.hasRewardAvailable,
  }
}

/** Guide line after a successful batch entry (uses the new redeem count, not stale session state). */
export function redeemGuideAfterBatch(
  session: TerminalSession,
  batchCount: number,
  surface: GuideSurface = 'typed',
): string {
  return getNextStepHint({ ...toGuideState(session), redeemCount: batchCount }, surface)
}

function printStatus(session: TerminalSession, actions: TerminalActions) {
  const lines = buildStatusLines({
    campaign: session.campaign,
    isCampaignMode: session.isCampaignMode,
    userAddress: session.userAddress,
    isConnected: session.isConnected,
    redeemCredits: session.redeemCredits,
    maxRedeemable: session.maxRedeemable,
    redeemCount: session.redeemCount,
    redeemsRemaining: session.redeemsRemaining,
    effectiveBurnTokensCount: session.effectiveBurnTokensCount,
    hasRewardAvailable: session.hasRewardAvailable,
    gracePeriodSeconds: session.gracePeriodSeconds,
  })
  lines.forEach(line => actions.print(line))
}

function executeConfirmedCommand(cmd: string, actions: TerminalActions) {
  if (cmd === 'deploy') actions.navigate('/create')
  else if (cmd === 'index') actions.navigate('/campaigns')
  else if (cmd === 'burn') actions.startProcess()
  else if (cmd === 'redeem') actions.doRedeem()
  else if (cmd === 'exit') actions.toggleSystemPower()
}

/** Open a Y/N confirmation for DEPLOY / INDEX (toolbar buttons and typed commands). */
export function requestActionConfirm(
  command: 'deploy' | 'index',
  actions: TerminalActions,
): void {
  actions.print(PROMPT_CONFIRM[command])
  actions.setPendingConfirm(command)
  actions.focusInput()
}

/** Low-level: open the guided batch prompt and enter batch-entry mode. */
export function openBatchPrompt(actions: TerminalActions) {
  actions.print(BATCH_PROMPT_INTRO)
  actions.setTerminalInput('batch ')
  actions.setAwaitingBatch(true)
  actions.focusInput()
}

/**
 * Gate, then open the batch prompt. Single entry point for both the `batch`
 * command and the BATCH button (via the redeem panel). When blocked, prints the
 * reason and does NOT enter batch mode. Returns whether the prompt was opened.
 */
export function tryOpenBatchPrompt(session: TerminalSession, actions: TerminalActions): boolean {
  if (!canUseBatch(session)) {
    batchUnavailableLines(session).forEach(line => actions.print(line))
    return false
  }
  openBatchPrompt(actions)
  return true
}

/**
 * Interpret one submitted line. Reads `session` + `mode`, performs effects via
 * `actions`. Mirrors the previous inline `handleTerminalSubmit` behaviour.
 */
export function runTerminalCommand(
  rawInput: string,
  session: TerminalSession,
  mode: TerminalMode,
  actions: TerminalActions,
): void {
  const raw = rawInput.trim().toLowerCase()
  const surface: GuideSurface = mode.surface ?? 'typed'
  const isTap = surface === 'tap'

  // 1) Pending Y/N confirmation takes priority.
  if (mode.pendingConfirm) {
    const isYes = raw === 'y' || raw === 'yes'
    const isNo = raw === 'n' || raw === 'no'
    if (isYes || isNo) {
      if (isYes) executeConfirmedCommand(mode.pendingConfirm, actions)
      else actions.print('Cancelled')
      actions.setPendingConfirm(null)
    }
    return
  }

  if (!raw) return

  if (raw === 'clean') {
    actions.clearDisplay()
    return
  }

  // Boxed session title only for recognized commands — unknown input stays a plain error.
  if (!isTap && isKnownTypedCommand(raw)) {
    actions.print(raw.toUpperCase(), 'section')
  }

  // 2) Batch entry mode (after BATCH / the BATCH button).
  if (mode.isAwaitingBatchValue) {
    if (raw === 'batch') {
      actions.print(BATCH_HELP)
      actions.setTerminalInput('batch ')
      actions.focusInput()
      return
    }
    const batchMatch = /^batch\s+(\d+)$/.exec(raw)
    if (batchMatch) {
      const n = parseInt(batchMatch[1], 10)
      const result = validateBatchValue(n, session)
      result.lines.forEach(line => actions.print(line))
      if (result.ok && result.count != null) {
        actions.setRedeemCount(result.count)
        actions.setAwaitingBatch(false)
        actions.print(redeemGuideAfterBatch(session, result.count, surface))
      }
      return
    }
    // Anything else exits batch mode and is handled as a normal command below.
    actions.setAwaitingBatch(false)
    actions.print(BATCH_EXIT)
  }

  // 3) Real commands.
  if (raw === 'connect') {
    if (session.isConnecting) {
      actions.print('CONNECT ALREADY IN PROGRESS')
      return
    }
    if (session.isConnected) {
      actions.print('WALLET ALREADY CONNECTED')
      return
    }
    actions.print('OPENING WALLET...')
    // Errors surface through the wallet error effect (mapped to ERROR: lines).
    void actions.connectWallet()
    return
  }

  if (raw === 'help') {
    if (isTap) {
      actions.print('Use DEPLOY, INDEX, BATCH, STATUS, or GUIDE — or the Burn / Redeem steps.')
      return
    }
    actions.print(buildHelpText())
    return
  }

  if (raw === 'tutorial') {
    if (isTap) {
      actions.print(
        [
          'TUTORIAL',
          '1: Power on.',
          '2: Tap CONNECT to link your wallet.',
          '3: On Burn, select tokens → CONTINUE → BURN.',
          '4: On Redeem, tap REDEEM (or BATCH for more than one).',
        ].join('\n'),
      )
      return
    }
    actions.print(buildTutorialText())
    return
  }

  if (raw === 'guide' || raw === 'next') {
    actions.print(getNextStepHint(toGuideState(session), surface))
    return
  }

  if (raw === 'status' || raw === 'status refresh') {
    if (raw === 'status refresh' && actions.refreshOnChain) {
      actions.print('REFRESHING...')
      actions.refreshOnChain()
    }
    printStatus(session, actions)
    return
  }

  if (raw === 'batch') {
    tryOpenBatchPrompt(session, actions)
    return
  }

  if (raw.startsWith('batch')) {
    actions.print(BATCH_GUARD_HINT)
    return
  }

  const actionCmd = resolveActionCommand(raw)
  if (actionCmd) {
    // E1: terminal `redeem` shares the REDEEM button's gate (canRedeem).
    if (actionCmd === 'redeem' && !session.canRedeem) {
      actions.print(redeemUnavailableReason(session))
      return
    }
    if (actionCmd === 'burn' && !session.canBurn) {
      const closed = session.campaign?.campaignData
        ? burnClosedMessage(
            session.campaign.campaignData,
            new Date(),
            session.gracePeriodSeconds ?? GRACE_PERIOD_SECONDS,
          )
        : null
      actions.print(closed ?? 'ERROR: CAMPAIGN CLOSED — BURN IS CLOSED')
      return
    }
    if (actionCmd === 'burn' && burnBlockedByRedeemLimit(session)) {
      BURN_BLOCKED_BY_REDEEM_LIMIT_LINES.forEach(line => actions.print(line))
      return
    }
    if (
      actionCmd === 'burn' &&
      session.burnSelectionPhase === 'select' &&
      session.selectedBurnCount > 0
    ) {
      actions.print('CONFIRM YOUR SELECTION FIRST')
      return
    }
    // Redeem shows a visual cost-preview dialog (its own confirmation), so skip
    // the inline Y/N prompt and open the dialog directly.
    if (actionCmd === 'redeem') {
      actions.doRedeem()
      return
    }
    actions.print(PROMPT_CONFIRM[actionCmd])
    actions.setPendingConfirm(actionCmd)
    return
  }

  actions.print(
    isTap
      ? `Unknown action: ${raw}.`
      : `Unknown command: ${raw}. Type 'help' for commands.`,
  )
}
