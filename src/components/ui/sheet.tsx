import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SheetProps {
  open: boolean;
  children: ReactNode;
  className?: string;
}

export function Sheet({ open, children, className }: SheetProps) {
  return (
    <aside
      className={cn(
        "hidden h-full flex-shrink-0 overflow-hidden bg-ui-surface transition-[max-width,opacity,border] duration-200 lg:block",
        open
          ? "max-w-[340px] border-l border-ui-border opacity-100"
          : "pointer-events-none max-w-0 border-l-0 opacity-0",
        className,
      )}
    >
      {children}
    </aside>
  );
}
