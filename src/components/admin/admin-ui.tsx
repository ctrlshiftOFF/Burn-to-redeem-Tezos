import Link from 'next/link'
import type { ReactNode } from 'react'
import { PageLoadingSpinner } from '@/components/layout/page-loading-state'
import { formatTezLabelFromMutez } from '@/lib/format-tez'
import {
  LCD_CHROME_HEADER_LABEL,
  LCD_CHROME_HEADER_TEXT,
  LCD_CHROME_LINK,
  LCD_SURFACE_BORDER,
  LCD_SURFACE_GLASS,
} from '@/lib/lcd-chrome'

export const adminPageBg =
  'min-h-screen bg-black text-zinc-300 font-mono'

export const adminCard =
  `${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS} shadow-[0_0_24px_rgba(0,0,0,0.45)]`

export const adminCardInner =
  'border border-[#65ff63]/15 bg-black/40 backdrop-blur-sm'

export const adminInput =
  'w-full px-3 py-2.5 border border-[#65ff63]/20 bg-black/40 text-[#65ff63] font-mono text-sm placeholder:text-zinc-600 focus:outline-none focus:border-[#65ff63]/60 focus:ring-2 focus:ring-[#65ff63]/20 transition-colors'

export const adminLabel = `${LCD_CHROME_HEADER_TEXT} text-zinc-400`

export const adminHint = 'text-[11px] leading-snug text-zinc-500'

export const adminPageSubtitle = 'mt-1 text-[11px] text-zinc-500'

export const adminSectionTitle = `${LCD_CHROME_HEADER_LABEL} text-[#65ff63]`

export const adminValue =
  'text-lg font-bold tabular-nums text-zinc-200 [text-shadow:0_0_12px_rgba(101,255,99,0.28)]'

interface AdminGateCardProps {
  title: string
  children: ReactNode
  footer?: ReactNode
}

export function AdminGateCard({ title, children, footer }: AdminGateCardProps) {
  return (
    <main className={`${adminPageBg} flex flex-col items-center justify-center p-6`}>
      <div className={`relative w-full max-w-sm ${adminCard} text-zinc-300 font-mono shadow-2xl`}>
        <div className="px-5 pt-4 pb-3 border-b border-[#65ff63]/20">
          <h1 className={adminSectionTitle}>{title}</h1>
        </div>
        <div className="px-5 py-4 flex flex-col gap-4">{children}</div>
        {footer && (
          <div className="px-5 pb-4 pt-1 border-t border-[#65ff63]/20">{footer}</div>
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
      className={`px-4 py-2.5 border border-[#65ff63]/60 bg-black/40 text-sm font-semibold uppercase tracking-wide text-[#65ff63] transition-colors hover:bg-[#65ff63]/10 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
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
      className={`px-4 py-2.5 border border-[#65ff63]/20 bg-black/30 text-sm font-semibold uppercase tracking-wide text-zinc-300 transition-colors hover:border-[#65ff63]/45 hover:text-[#65ff63] hover:bg-[#65ff63]/5 disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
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
      className={`px-4 py-2.5 border border-amber-400/70 bg-amber-950/20 text-amber-300 text-sm font-semibold uppercase tracking-wide transition-colors hover:bg-amber-950/40 hover:border-amber-300 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  )
}

export function AdminBackLink() {
  return (
    <Link
      href="/"
      className={`block text-center text-sm transition-colors ${LCD_CHROME_LINK}`}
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
      <div className="px-5 pt-4 pb-3 border-b border-[#65ff63]/20 bg-black/35">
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
        <p className="text-sm font-semibold text-[#65ff63] tabular-nums font-mono">{current}</p>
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
      <p className="text-xl font-bold tabular-nums text-zinc-200 [text-shadow:0_0_10px_rgba(101,255,99,0.28)]">
        {display}
      </p>
      {sub && <p className={adminHint}>{sub}</p>}
    </div>
  )
}

export function AdminErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-4 px-4 py-3 border border-red-400/60 bg-red-950/60 text-red-100 text-sm font-medium">
      {message}
    </div>
  )
}

export function AdminLoadingState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <PageLoadingSpinner size="md" />
      <p className="text-sm font-medium text-zinc-400">{message}</p>
    </div>
  )
}

export function AdminTabHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="pb-1 border-b border-[#65ff63]/20">
      <h2 className={adminSectionTitle}>{title}</h2>
      <p className={adminPageSubtitle}>{description}</p>
    </header>
  )
}

export function truncateAddress(addr: string, head = 8, tail = 4): string {
  if (!addr || addr.length <= head + tail) return addr
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`
}
