import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/app/EmptyState";
import { EmptyVocabIllustration } from "@/assets/illustrations";
import type { VocabEntry } from "@/types/vocab";

interface VocabTableProps {
  items: VocabEntry[];
}

export function VocabTable({ items }: VocabTableProps) {
  if (items.length === 0) {
    return (
      <EmptyState illustration={EmptyVocabIllustration} title="还没有生词" />
    );
  }

  return (
    <div className="overflow-auto">
      <table className="min-w-full border-collapse">
        <thead>
          <tr className="border-b border-ui-border text-left text-xs uppercase tracking-[0.14em] text-ui-text-secondary">
            <th className="px-6 py-4 font-semibold">词汇</th>
            <th className="px-6 py-4 font-semibold">释义</th>
            <th className="px-6 py-4 font-semibold">语境</th>
            <th className="px-6 py-4 font-semibold">标签</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              className="border-b border-ui-border transition hover:bg-ui-accent-soft/60"
            >
              <td className="px-6 py-4 align-top">
                <p className="font-reading text-lg font-semibold">
                  {item.word}
                </p>
                <p className="font-mono text-xs text-ui-text-secondary">
                  {item.phonetic}
                </p>
              </td>
              <td className="max-w-sm px-6 py-4 text-sm text-ui-text-secondary">
                {item.definition}
              </td>
              <td className="max-w-md px-6 py-4 text-sm text-ui-text-secondary">
                {item.contextSentence ?? "暂无语境"}
              </td>
              <td className="px-6 py-4">
                <div className="flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <Badge key={tag}>#{tag}</Badge>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
