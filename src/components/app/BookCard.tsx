import { Play, Trash2 } from "lucide-react";
import { toAssetUrl } from "@/lib/tauriApi";
import { cn } from "@/lib/utils";
import type { BookMeta } from "@/types/book";

interface BookCardProps {
  book: BookMeta;
  onOpen?: (book: BookMeta) => void;
  onDelete?: (book: BookMeta) => void;
}

const coverPalette = ["#4A7C6E", "#B8763A", "#6B7A8F", "#8A6FA0", "#5C7C6E"];

const statusLabels: Record<BookMeta["status"], string> = {
  unread: "未开始",
  reading: "阅读中",
  finished: "已读完",
};

function formatProgress(progressPercent: number) {
  return `${Math.round(Math.max(0, Math.min(1, progressPercent)) * 100)}%`;
}

function formatTimestamp(timestamp: number | null) {
  if (!timestamp) {
    return "暂无记录";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp * 1000));
}

export function BookCard({ book, onOpen, onDelete }: BookCardProps) {
  const coverColor = coverPalette[book.id % coverPalette.length];
  const coverUrl = toAssetUrl(book.coverPath);
  const progressPercent = Math.max(0, Math.min(1, book.progressPercent));
  const progressLabel = formatProgress(progressPercent);

  return (
    <article className="group relative">
      <div className="relative">
        {coverUrl ? (
          <button
            className="mb-3 block h-[210px] w-full overflow-hidden rounded-[6px] shadow-float transition-transform duration-200 group-hover:-translate-y-0.5"
            onClick={() => onOpen?.(book)}
          >
            <img
              alt={`${book.title} 封面`}
              className="h-full w-full object-cover"
              src={coverUrl}
            />
          </button>
        ) : (
          <button
            className="mb-3 flex h-[210px] w-full items-end rounded-[6px] p-4 text-left text-sm font-semibold leading-6 text-white shadow-float transition-transform duration-200 group-hover:-translate-y-0.5"
            style={{ background: coverColor }}
            onClick={() => onOpen?.(book)}
          >
            {book.title}
          </button>
        )}
        <div className="absolute right-2 top-2 hidden gap-1 group-hover:flex">
          <button
            aria-label={`继续阅读 ${book.title}`}
            className="flex h-[26px] w-[26px] items-center justify-center rounded-md bg-black/45 text-white transition hover:bg-black/60"
            onClick={() => onOpen?.(book)}
          >
            <Play className="h-4 w-4" />
          </button>
          <button
            aria-label={`删除 ${book.title}`}
            className="flex h-[26px] w-[26px] items-center justify-center rounded-md bg-black/45 text-white transition hover:bg-black/60"
            onClick={() => onDelete?.(book)}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="space-y-1">
        <h3 className="truncate text-[13px] font-semibold">{book.title}</h3>
        <p className="text-xs text-ui-text-secondary">
          {book.author ?? "未知作者"}
        </p>
        <div className="pt-1">
          <div className="h-[3px] overflow-hidden rounded-full bg-ui-border">
            <div
              className={cn(
                "h-full rounded-full bg-ui-accent transition-[width] duration-300",
                progressPercent === 0 && "bg-ui-border",
              )}
              style={{ width: `${progressPercent * 100}%` }}
            />
          </div>
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] text-ui-text-secondary">
          <span>
            {statusLabels[book.status]} · {book.totalChapters} 章
          </span>
          <span>{progressLabel}</span>
        </div>
        <p className="text-[11px] text-ui-text-secondary">
          最近阅读：{formatTimestamp(book.lastReadAt)}
        </p>
      </div>
    </article>
  );
}
