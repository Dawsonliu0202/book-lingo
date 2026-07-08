import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { ChapterMeta } from "@/types/book";

interface ReaderChapterSidebarProps {
  open: boolean;
  title?: string;
  chapters: ChapterMeta[];
  currentChapterId: number | null;
  currentProgressLabel?: string | null;
  onSelect: (chapterId: number) => void;
  onClose: () => void;
}

export function ReaderChapterSidebar({
  open,
  title,
  chapters,
  currentChapterId,
  currentProgressLabel,
  onSelect,
  onClose,
}: ReaderChapterSidebarProps) {
  return (
    <Sheet
      open={open}
      side="left"
      className="block w-[260px] border-ui-border bg-ui-surface"
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ui-text-secondary">
              目录
            </p>
            {title ? (
              <h3 className="mt-2 truncate font-reading text-lg font-semibold text-ui-text-primary">
                {title}
              </h3>
            ) : null}
          </div>
          <Button
            className="h-8 w-8 rounded-md p-0"
            variant="ghost"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {chapters.length > 0 ? (
            <div className="space-y-0.5">
              {chapters.map((chapter) => (
                <button
                  key={chapter.id}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13px] transition",
                    currentChapterId === chapter.id
                      ? "bg-ui-accent-soft font-medium text-ui-accent"
                      : "text-ui-text-secondary hover:bg-ui-bg hover:text-ui-text-primary",
                  )}
                  onClick={() => onSelect(chapter.id)}
                >
                  <span className="min-w-0 truncate">
                    {chapter.orderIndex + 1}. {chapter.title}
                  </span>
                  <span className="ml-3 flex-shrink-0 font-mono text-[11px] text-current/80">
                    {currentChapterId === chapter.id
                      ? (currentProgressLabel ?? "")
                      : ""}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-center text-sm text-ui-text-secondary">
              当前电子书还没有可用的章节目录。
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
