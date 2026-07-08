import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SheetProps {
  open: boolean;
  children: ReactNode;
  className?: string;
  side?: "left" | "right";
  onClose?: () => void;
}

export function Sheet({
  open,
  children,
  className,
  side = "right",
  onClose,
}: SheetProps) {
  return (
    <>
      {/* Backdrop overlay — click to close */}
      <div
        aria-hidden="true"
        className={cn(
          "fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px] transition-opacity duration-200",
          open
            ? "opacity-100"
            : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />

      {/* Sidebar panel — slides in from left or right */}
      <aside
        className={cn(
          "fixed top-0 z-50 h-full overflow-hidden bg-ui-surface shadow-lg transition-transform duration-200 ease-out",
          side === "left" ? "left-0 border-r border-ui-border" : "right-0 border-l border-ui-border",
          side === "left"
            ? open
              ? "translate-x-0"
              : "-translate-x-full"
            : open
              ? "translate-x-0"
              : "translate-x-full",
          className,
        )}
      >
        {children}
      </aside>
    </>
  );
}
