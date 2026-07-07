import { Button } from "@/components/ui/button";
import type { ReadingTheme } from "@/types/settings";

interface ThemeSwitcherProps {
  currentTheme: ReadingTheme;
  onThemeChange: (theme: ReadingTheme) => void;
}

const themes: Array<{ value: ReadingTheme; label: string }> = [
  { value: "day", label: "日间" },
  { value: "night", label: "夜间" },
  { value: "eye-care", label: "护眼" },
  { value: "paper", label: "纸感" },
];

export function ThemeSwitcher({
  currentTheme,
  onThemeChange,
}: ThemeSwitcherProps) {
  return (
    <div className="flex items-center gap-2">
      {themes.map((theme) => (
        <Button
          key={theme.value}
          className="px-3 py-1.5 text-xs"
          variant={currentTheme === theme.value ? "primary" : "ghost"}
          onClick={() => onThemeChange(theme.value)}
        >
          {theme.label}
        </Button>
      ))}
    </div>
  );
}

