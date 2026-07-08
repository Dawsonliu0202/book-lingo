import { cn } from "@/lib/utils";
import type { ReadingTheme } from "@/types/settings";

interface ThemeSwitcherProps {
  currentTheme: ReadingTheme;
  onThemeChange: (theme: ReadingTheme) => void;
  className?: string;
}

const themes: Array<{
  value: ReadingTheme;
  label: string;
  swatch: string;
  border?: string;
}> = [
  { value: "day", label: "日间", swatch: "#FAF9F6", border: "#DDD6C7" },
  { value: "night", label: "夜间", swatch: "#1C1C1E" },
  { value: "eye-care", label: "护眼", swatch: "#E9EFE3", border: "#B6C0AD" },
  { value: "paper", label: "纸感", swatch: "#F1E9D8", border: "#D9C7AA" },
];

export function ThemeSwitcher({
  currentTheme,
  onThemeChange,
  className,
}: ThemeSwitcherProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-full border border-ui-border bg-ui-bg p-1",
        className,
      )}
    >
      {themes.map((theme) => (
        <button
          key={theme.value}
          aria-label={theme.label}
          className={
            currentTheme === theme.value
              ? "relative h-6 w-6 rounded-full border-2 border-ui-accent shadow-[0_0_0_2px_var(--ui-accent-soft)] transition"
              : "relative h-6 w-6 rounded-full border-2 border-transparent transition hover:scale-110"
          }
          style={{
            background: theme.swatch,
            borderColor:
              currentTheme === theme.value
                ? "var(--ui-accent)"
                : (theme.border ?? "transparent"),
          }}
          title={theme.label}
          onClick={() => onThemeChange(theme.value)}
        >
          <span className="sr-only">{theme.label}</span>
        </button>
      ))}
    </div>
  );
}
