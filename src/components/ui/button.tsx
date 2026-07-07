import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "ghost" | "outline" | "destructive";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-ui-accent text-white hover:opacity-90 focus-visible:outline-ui-accent",
  ghost:
    "bg-transparent text-ui-text-secondary hover:bg-ui-accent-soft hover:text-ui-accent focus-visible:outline-ui-accent",
  outline:
    "border border-ui-border bg-ui-surface text-ui-text-primary hover:bg-ui-accent-soft focus-visible:outline-ui-accent",
  destructive:
    "bg-ui-danger text-white hover:opacity-90 focus-visible:outline-ui-danger",
};

export function Button({
  className,
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
        variantClasses[variant],
        className,
      )}
      type={type}
      {...props}
    />
  );
}

