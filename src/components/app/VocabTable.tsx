import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { EmptyVocabIllustration } from "@/assets/illustrations";
import { EmptyState } from "@/components/app/EmptyState";
import { VocabDetailCard } from "@/components/app/VocabDetailCard";
import { Button } from "@/components/ui/button";
import type { VocabEntry } from "@/types/vocab";

interface VocabTableProps {
  items: VocabEntry[];
  getSourceBookTitle?: (sourceBookId: number | null) => string | null;
  deletingId?: number | null;
  onDelete?: (item: VocabEntry) => void;
}

function normalizeEscapedLineBreaks(value: string) {
  return value.replace(/\\r\\n|\\n|\\r/g, "\n");
}

export function VocabTable({
  items,
  getSourceBookTitle,
  deletingId,
  onDelete,
}: VocabTableProps) {
  const [selectedItem, setSelectedItem] = useState<VocabEntry | null>(null);

  useEffect(() => {
    if (!selectedItem) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedItem(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedItem]);

  if (items.length === 0) {
    return (
      <EmptyState illustration={EmptyVocabIllustration} title="还没有生词" />
    );
  }

  return (
    <>
      <div className="w-full overflow-x-hidden">
        <table className="w-full table-fixed border-collapse">
          <colgroup>
            <col className="w-[22%]" />
            <col className="w-[46%]" />
            <col className="w-[24%]" />
            <col className="w-[96px]" />
          </colgroup>
          <thead>
            <tr className="border-b border-ui-border text-left text-xs uppercase tracking-[0.14em] text-ui-text-secondary">
              <th className="px-6 py-4 font-semibold">词汇</th>
              <th className="px-6 py-4 font-semibold">释义</th>
              <th className="px-6 py-4 font-semibold">来源</th>
              <th className="py-4 pl-4 pr-8 text-right font-semibold">
                操作
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const sourceBookTitle = getSourceBookTitle?.(item.sourceBookId);
              const definition = normalizeEscapedLineBreaks(item.definition);
              const isDeleting = deletingId === item.id;

              return (
                <tr
                  key={item.id}
                  className="cursor-pointer border-b border-ui-border transition hover:bg-ui-accent-soft/60 focus:bg-ui-accent-soft/60 focus:outline-none"
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedItem(item)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedItem(item);
                    }
                  }}
                >
                  <td className="px-6 py-4 align-middle">
                    <p className="truncate font-reading text-lg font-semibold">
                      {item.word}
                    </p>
                    {item.phonetic ? (
                      <p className="mt-1 truncate font-mono text-xs text-ui-text-secondary">
                        {item.phonetic}
                      </p>
                    ) : null}
                  </td>
                  <td className="min-w-0 px-6 py-4 align-middle">
                    <p className="line-clamp-2 whitespace-pre-line break-words text-sm leading-6 text-ui-text-secondary [overflow-wrap:anywhere]">
                      {definition}
                    </p>
                  </td>
                  <td className="min-w-0 px-6 py-4 align-middle">
                    <p className="truncate text-sm text-ui-text-secondary">
                      {sourceBookTitle ?? "未知来源"}
                    </p>
                  </td>
                  <td className="py-4 pl-4 pr-8 align-middle">
                    <div className="flex justify-end">
                      <Button
                        aria-label={`删除 ${item.word}`}
                        className="h-8 w-8 px-0 text-ui-danger hover:bg-ui-danger/10 hover:text-ui-danger"
                        disabled={isDeleting}
                        title={`删除 ${item.word}`}
                        variant="ghost"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDelete?.(item);
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedItem ? (
        <VocabDetailCard
          item={selectedItem}
          sourceBookTitle={getSourceBookTitle?.(selectedItem.sourceBookId)}
          onClose={() => setSelectedItem(null)}
        />
      ) : null}
    </>
  );
}
