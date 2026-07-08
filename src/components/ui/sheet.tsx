import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SheetProps {
  open: boolean;
  children: ReactNode;
  className?: string;
  side?: "left" | "right";
}

export function Sheet({
  open,
  children,
  className,
  side = "right",
}: SheetProps) {
  return (
    <aside
      className={cn(
        "hidden h-full min-w-0 flex-shrink-0 overflow-hidden bg-ui-surface transition-[max-width,opacity,border] duration-200 lg:block",
        side === "left"
          ? open
            ? "max-w-[340px] border-r border-ui-border opacity-100"
            : "pointer-events-none max-w-0 border-r-0 opacity-0"
          : open
            ? "max-w-[340px] border-l border-ui-border opacity-100"
            : "pointer-events-none max-w-0 border-l-0 opacity-0",
        className,
      )}
    >
      {children}
    </aside>
  );
}
