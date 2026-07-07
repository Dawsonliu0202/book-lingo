import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  left: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function PageHeader({ left, right, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 border-b border-ui-border bg-ui-surface px-6 py-4 lg:flex-row lg:items-center lg:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-3">{left}</div>
      {right ? <div className="flex flex-wrap items-center gap-3">{right}</div> : null}
    </header>
  );
}

