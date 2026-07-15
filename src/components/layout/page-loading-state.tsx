interface PageLoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SPINNER_SIZE: Record<NonNullable<PageLoadingSpinnerProps['size']>, string> = {
  sm: 'h-4 w-4 border-2',
  md: 'h-10 w-10 border-[3px]',
  lg: 'h-12 w-12 border-4',
}

export function PageLoadingSpinner({
  size = 'md',
  className = '',
}: PageLoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`animate-spin rounded-full border-[#65ff63] border-t-transparent ${SPINNER_SIZE[size]} ${className}`}
    />
  )
}

interface PageLoadingStateProps {
  message?: string
  className?: string
  /** `parent` fills the AppChrome content area; `viewport` covers the full screen. */
  fill?: 'parent' | 'viewport'
}

export function PageLoadingState({
  message,
  className = '',
  fill = 'parent',
}: PageLoadingStateProps) {
  const fillClass =
    fill === 'viewport' ? 'min-h-screen w-full bg-black' : 'h-full w-full bg-black'

  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 font-mono text-[#65ff63] ${fillClass} ${className}`}
    >
      <PageLoadingSpinner size="lg" />
      {message ? <p className="text-sm text-zinc-400">{message}</p> : null}
    </div>
  )
}
