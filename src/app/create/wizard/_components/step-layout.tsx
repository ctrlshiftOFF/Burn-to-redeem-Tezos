"use client";

import { LCD_CHROME_HEADER_TEXT, LCD_SURFACE_BORDER } from '@/lib/lcd-chrome';

interface StepHeaderProps {
  title: string;
  description: string;
}

export function StepIssueBanner({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <div role="status" className="border border-amber-400/40 bg-amber-400/5 px-3 py-2">
      {messages.map(message => (
        <p key={message} className="text-sm text-amber-400">{message}</p>
      ))}
    </div>
  );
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

interface DetailsHelpProps {
  summary?: string;
  children: React.ReactNode;
}

export function DetailsHelp({ summary = "Learn more", children }: DetailsHelpProps) {
  return (
    <details className={`mt-4 border px-3 py-2 ${LCD_SURFACE_BORDER} bg-black/40 backdrop-blur-sm`}>
      <summary className={`cursor-pointer text-zinc-400 hover:text-[#65ff63] transition-colors list-none flex items-center gap-2 [&::-webkit-details-marker]:hidden ${LCD_CHROME_HEADER_TEXT}`}>
        <span className="text-[#65ff63] shrink-0" aria-hidden>(?)</span>
        {summary}
      </summary>
      <div className="mt-2 border border-[#65ff63]/15 bg-black/35 p-3 text-xs text-zinc-400 space-y-1.5 [&>p]:leading-relaxed [&_a]:text-[#65ff63] [&_a]:underline [&_a:hover]:opacity-90">
        {children}
      </div>
    </details>
  );
}
