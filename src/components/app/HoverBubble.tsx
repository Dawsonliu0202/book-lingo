import type { DictEntry } from "@/types/dict";

interface HoverBubbleProps {
  word: string;
  entry: DictEntry;
}

export function HoverBubble({ word, entry }: HoverBubbleProps) {
  return (
    <div className="pointer-events-none absolute left-0 top-full z-10 mt-3 w-64 rounded-lg border border-ui-border bg-ui-surface p-3 shadow-float">
      <p className="text-sm font-semibold">{word}</p>
      <p className="mt-1 font-mono text-xs text-ui-text-secondary">{entry.phonetic ?? "暂无音标"}</p>
      <p className="mt-2 text-sm text-ui-text-secondary">
        {entry.definitionZh ?? entry.definitionEn ?? "词典暂未收录释义"}
      </p>
    </div>
  );
}

