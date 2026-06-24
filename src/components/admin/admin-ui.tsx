import Link from 'next/link'
import type { ReactNode } from 'react'
import { formatTezLabelFromMutez } from '@/lib/format-tez'

// High-contrast LCD palette (aligned with TxConfirmDialog, boosted readability)
export const adminPageBg =
  'min-h-screen bg-[#030a03] text-[#b8ffc0] font-mono'

export const adminCard =
  'rounded-xl border-2 border-[#4ade80]/55 bg-[#0a1f0a] shadow-[0_0_24px_rgba(0,0,0,0.45)]'

export const adminCardInner =
  'rounded-lg border border-[#4ade80]/35 bg-[#061806]'

export const adminInput =
  'w-full px-3 py-2.5 rounded-lg bg-[#030a03] border border-[#4ade80]/50 text-[#d6ffd6] font-mono text-sm placeholder:text-[#5cb85c] focus:outline-none focus:border-[#65ff63] focus:ring-2 focus:ring-[#65ff63]/25 transition-colors'

export const adminLabel =
  'text-[10px] uppercase tracking-wider font-semibold text-[#9be79b]'

export const adminHint = 'text-[11px] leading-snug text-[#8ee888]'

export const adminPageSubtitle = 'mt-1 text-[11px] text-[#8ee888]'

export const adminSectionTitle =
  'text-sm font-bold uppercase tracking-wide text-[#9eff9c]'

export const adminValue =
  'text-lg font-bold tabular-nums text-[#b8ffc0] [text-shadow:0_0_12px_rgba(101,255,99,0.35)]'

interface AdminGateCardProps {
  title: string
  children: ReactNode
  footer?: ReactNode
}

export function AdminGateCard({ title, children, footer }: AdminGateCardProps) {
  return (
    <main className={`${adminPageBg} flex flex-col items-center justify-center p-6`}>
      <div className="relative w-full max-w-sm rounded-xl border-2 shadow-2xl border-[#4ade80]/55 bg-[#061806] text-[#b8ffc0] font-mono">
        <div className="px-5 pt-4 pb-3 border-b border-[#3d9b3d]">
          <h1 className={adminSectionTitle}>{title}</h1>
        </div>
        <div className="px-5 py-4 flex flex-col gap-4">{children}</div>
        {footer && (
          <div className="px-5 pb-4 pt-1 border-t border-[#3d9b3d]">{footer}</div>
        )}
      </div>
    </main>
  )
}

interface AdminButtonProps {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  type?: 'button' | 'submit'
  className?: string
}

export function AdminButtonPrimary({
  children,
  onClick,
  disabled,
  type = 'button',
  className = '',
}: AdminButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-500 border-2 border-[#65ff63] text-sm font-bold text-white shadow-[0_0_16px_rgba(101,255,99,0.2)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  )
}

export function AdminButtonSecondary({
  children,
  onClick,
  disabled,
  type = 'button',
  className = '',
}: AdminButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2.5 rounded-lg border-2 border-[#4ade80]/45 text-sm font-semibold text-[#b8ffc0] transition-colors hover:border-[#65ff63] hover:bg-[#0a290a] disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  )
}

export function AdminButtonDanger({
  children,
  onClick,
  disabled,
  type = 'button',
  className = '',
}: AdminButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2.5 rounded-lg border-2 border-amber-400/80 text-amber-300 text-sm font-semibold transition-colors hover:bg-amber-950/50 hover:border-amber-300 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  )
}

export function AdminBackLink() {
  return (
    <Link
      href="/"
      className="block text-center text-sm font-medium text-[#9be79b] hover:text-[#b8ffc0] transition-colors"
    >
      Back to home
    </Link>
  )
}

interface AdminTezStatProps {
  label: string
  mutez: number | null
}

export function AdminTezStat({ label, mutez }: AdminTezStatProps) {
  return (
    <div className={`${adminCardInner} px-3 py-3`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className={adminLabel}>{label}</span>
        <span className={adminValue}>
          {mutez != null ? formatTezLabelFromMutez(mutez) : '—'}
        </span>
      </div>
    </div>
  )
}

interface AdminSectionProps {
  title: string
  description?: string
  children: ReactNode
  variant?: 'default' | 'warning'
}

export function AdminSection({
  title,
  description,
  children,
  variant = 'default',
}: AdminSectionProps) {
  return (
    <section
      className={`${adminCard} overflow-hidden ${
        variant === 'warning' ? 'border-amber-500/70 ring-1 ring-amber-500/20' : ''
      }`}
    >
      <div className="px-5 pt-4 pb-3 border-b border-[#3d9b3d] bg-[#071507]/80">
        <h3 className={adminSectionTitle}>{title}</h3>
        {description && <p className={`mt-2 ${adminHint}`}>{description}</p>}
      </div>
      <div className="px-5 py-4 flex flex-col gap-4">{children}</div>
    </section>
  )
}

interface AdminFieldProps {
  label: string
  hint?: string
  current?: ReactNode
  children: ReactNode
}

export function AdminField({ label, hint, current, children }: AdminFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className={adminLabel}>{label}</span>
      {current != null && (
        <p className="text-sm font-semibold text-[#b8ffc0] tabular-nums font-mono">{current}</p>
      )}
      {hint && <p className={adminHint}>{hint}</p>}
      {children}
    </div>
  )
}

interface AdminMetricCardProps {
  label: string
  value: string | number
  sub?: string
  tezMutez?: number | null
}

export function AdminMetricCard({ label, value, sub, tezMutez }: AdminMetricCardProps) {
  const display =
    tezMutez != null ? formatTezLabelFromMutez(tezMutez) : String(value)

  return (
    <div className={`${adminCard} p-4 flex flex-col gap-1.5`}>
      <p className={adminLabel}>{label}</p>
      <p className={`text-xl font-bold tabular-nums text-[#b8ffc0] [text-shadow:0_0_10px_rgba(101,255,99,0.3)]`}>
        {display}
      </p>
      {sub && <p className={adminHint}>{sub}</p>}
    </div>
  )
}

export function AdminErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-4 px-4 py-3 rounded-lg border-2 border-red-400/60 bg-red-950/70 text-red-100 text-sm font-medium">
      {message}
    </div>
  )
}

export function AdminLoadingState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-10 h-10 border-[3px] border-[#65ff63] border-t-transparent rounded-full animate-spin" />
      <p className="text-sm font-medium text-[#9be79b]">{message}</p>
    </div>
  )
}

export function AdminTabHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="pb-1 border-b border-[#3d9b3d]/60">
      <h2 className={adminSectionTitle}>{title}</h2>
      <p className={adminPageSubtitle}>{description}</p>
    </header>
  )
}

export function truncateAddress(addr: string, head = 8, tail = 4): string {
  if (!addr || addr.length <= head + tail) return addr
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`
}
