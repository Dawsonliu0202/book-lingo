import { Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toAssetUrl } from "@/lib/tauriApi";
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

  return (
    <Card className="group overflow-hidden border-none bg-transparent shadow-none">
      <div className="relative">
        {coverUrl ? (
          <div className="mb-3 h-56 overflow-hidden rounded-md shadow-float">
            <img
              alt={`${book.title} 封面`}
              className="h-full w-full object-cover"
              src={coverUrl}
            />
          </div>
        ) : (
          <div
            className="mb-3 flex h-56 items-end rounded-md p-4 text-sm font-semibold text-white shadow-float"
            style={{ background: coverColor }}
          >
            {book.title}
          </div>
        )}
        <div className="absolute right-2 top-2 hidden gap-2 group-hover:flex">
          <Button className="h-9 w-9 rounded-md p-0" variant="primary" onClick={() => onOpen?.(book)}>
            <Play className="h-4 w-4" />
          </Button>
          <Button
            className="h-9 w-9 rounded-md p-0"
            variant="destructive"
            onClick={() => onDelete?.(book)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="space-y-2">
        <h3 className="truncate text-sm font-semibold">{book.title}</h3>
        <p className="text-sm text-ui-text-secondary">{book.author ?? "未知作者"}</p>
        <div className="space-y-1 text-xs text-ui-text-secondary">
          <p>{statusLabels[book.status]} · {book.totalChapters} 章</p>
          <p>最近阅读：{formatTimestamp(book.lastReadAt)}</p>
        </div>
      </div>
    </Card>
  );
}
