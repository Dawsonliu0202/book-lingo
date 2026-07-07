import { cn } from "@/lib/utils";

interface ProgressProps {
  value: number;
  className?: string;
}

export function Progress({ value, className }: ProgressProps) {
  const safeValue = Math.min(100, Math.max(0, value));

  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-ui-border", className)}>
      <div
        className="h-full rounded-full bg-ui-accent transition-all"
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

