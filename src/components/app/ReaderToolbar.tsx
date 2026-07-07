import { ChevronLeft } from "lucide-react";
import { ThemeSwitcher } from "@/components/app/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import { useUiStore } from "@/store/uiStore";
import type { ChapterMeta } from "@/types/book";

interface ReaderToolbarProps {
  title: string;
  chapters: ChapterMeta[];
  currentChapterId: number | null;
  onChapterChange: (chapterId: number) => void;
}

export function ReaderToolbar({
  title,
  chapters,
  currentChapterId,
  onChapterChange,
}: ReaderToolbarProps) {
  const readingTheme = useUiStore((state) => state.readingTheme);
  const setReadingTheme = useUiStore((state) => state.setReadingTheme);
  const readerFontSize = useUiStore((state) => state.readerFontSize);
  const setReaderFontSize = useUiStore((state) => state.setReaderFontSize);
  const setCurrentPage = useUiStore((state) => state.setCurrentPage);

  return (
    <div className="flex flex-col gap-4 border-b border-ui-border bg-ui-surface px-6 py-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <Button variant="ghost" onClick={() => setCurrentPage("shelf")}>
          <ChevronLeft className="h-4 w-4" />
          返回
        </Button>
        <span className="truncate text-sm text-ui-text-secondary">{title}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ThemeSwitcher currentTheme={readingTheme} onThemeChange={setReadingTheme} />
        <div className="flex items-center gap-2 rounded-lg border border-ui-border bg-ui-bg px-2 py-1">
          <Button className="h-7 w-7 rounded-md p-0" variant="ghost" onClick={() => setReaderFontSize(readerFontSize - 1)}>
            A-
          </Button>
          <span className="w-10 text-center text-xs text-ui-text-secondary">
            {readerFontSize}px
          </span>
          <Button className="h-7 w-7 rounded-md p-0" variant="ghost" onClick={() => setReaderFontSize(readerFontSize + 1)}>
            A+
          </Button>
        </div>
        <select
          className="max-w-[320px] rounded-lg border border-ui-border bg-ui-surface px-3 py-2 text-sm text-ui-text-primary"
          disabled={chapters.length === 0}
          value={currentChapterId ?? ""}
          onChange={(event) => onChapterChange(Number(event.target.value))}
        >
          {chapters.map((chapter) => (
            <option key={chapter.id} value={chapter.id}>
              {chapter.orderIndex + 1}. {chapter.title}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
