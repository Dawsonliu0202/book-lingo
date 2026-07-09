import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { VocabEntry } from "@/types/vocab";

interface VocabDetailCardProps {
  item: VocabEntry;
  sourceBookTitle?: string | null;
  onClose: () => void;
}

function normalizeEscapedLineBreaks(value: string) {
  return value.replace(/\\r\\n|\\n|\\r/g, "\n");
}

export function VocabDetailCard({
  item,
  sourceBookTitle,
  onClose,
}: VocabDetailCardProps) {
  const hasMeta = Boolean(sourceBookTitle) || item.tags.length > 0;
  const definition = normalizeEscapedLineBreaks(item.definition);
  const contextSentence = item.contextSentence
    ? normalizeEscapedLineBreaks(item.contextSentence)
    : null;
  const userNote = item.userNote
    ? normalizeEscapedLineBreaks(item.userNote)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 px-6 py-8 backdrop-blur-[1px]"
      role="presentation"
      onClick={onClose}
    >
      <Card
        aria-modal="true"
        className="max-h-full w-full max-w-xl overflow-auto p-6 shadow-float"
        role="dialog"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate font-reading text-3xl font-semibold text-ui-text-primary">
              {item.word}
            </h2>
            {item.phonetic ? (
              <p className="mt-1 font-mono text-sm text-ui-text-secondary">
                {item.phonetic}
              </p>
            ) : null}
          </div>
          <Button
            aria-label="关闭"
            className="h-8 w-8 flex-shrink-0 p-0"
            variant="ghost"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-5">
          <section>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-ui-text-secondary">
              释义
            </p>
            <p className="whitespace-pre-line break-words text-sm leading-7 text-ui-text-primary [overflow-wrap:anywhere]">
              {definition}
            </p>
          </section>

          {contextSentence ? (
            <section>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-ui-text-secondary">
                语境
              </p>
              <p className="whitespace-pre-line break-words rounded-lg bg-ui-bg px-4 py-3 text-sm leading-7 text-ui-text-secondary [overflow-wrap:anywhere]">
                {contextSentence}
              </p>
            </section>
          ) : null}

          {userNote ? (
            <section>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-ui-text-secondary">
                笔记
              </p>
              <p className="whitespace-pre-line break-words text-sm leading-7 text-ui-text-secondary [overflow-wrap:anywhere]">
                {userNote}
              </p>
            </section>
          ) : null}

          {hasMeta ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-ui-border pt-4 text-xs text-ui-text-secondary">
              {sourceBookTitle ? (
                <span className="mr-2 max-w-full truncate">
                  来源：{sourceBookTitle}
                </span>
              ) : null}
              {item.tags.map((tag) => (
                <Badge key={tag}>#{tag}</Badge>
              ))}
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
