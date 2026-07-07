import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "accent" | "warning";
}

export function Badge({ className, tone = "accent", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
        tone === "accent"
          ? "bg-ui-accent-soft text-ui-accent"
          : "bg-ui-warning-soft text-ui-warning",
        className,
      )}
      {...props}
    />
  );
}

