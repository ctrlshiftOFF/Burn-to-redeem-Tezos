"use client";

interface StepHeaderProps {
  title: string;
  description: string;
}

export function StepHeader({ title, description }: StepHeaderProps) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="text-sm text-[#3d9b3d]">{description}</p>
    </div>
  );
}

interface DetailsHelpProps {
  summary?: string;
  children: React.ReactNode;
}

export function DetailsHelp({ summary = "Learn more", children }: DetailsHelpProps) {
  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm text-[#3d9b3d] hover:text-[#65ff63] transition-colors list-none flex items-center gap-2 [&::-webkit-details-marker]:hidden">
        <span className="text-[#65ff63] shrink-0" aria-hidden>(?)</span>
        {summary}
      </summary>
      <div className="mt-2 pl-4 border-l-2 border-[#14532d] text-xs text-[#2d7a2d] space-y-1.5 [&>p]:leading-relaxed [&_a]:text-[#65ff63] [&_a]:underline [&_a:hover]:opacity-90">
        {children}
      </div>
    </details>
  );
}
