import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-lg border border-ui-border bg-ui-bg px-3 py-2 text-sm text-ui-text-primary outline-none transition placeholder:text-ui-text-secondary focus:border-ui-accent",
        className,
      )}
      {...props}
    />
  );
}

