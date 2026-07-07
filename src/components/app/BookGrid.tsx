import type { BookMeta } from "@/types/book";
import { BookCard } from "@/components/app/BookCard";

interface BookGridProps {
  books: BookMeta[];
  onOpen?: (book: BookMeta) => void;
  onDelete?: (book: BookMeta) => void;
}

export function BookGrid({ books, onOpen, onDelete }: BookGridProps) {
  if (books.length === 0) {
    return (
      <div className="flex min-h-[360px] items-center justify-center px-6 py-12">
        <div className="max-w-md rounded-2xl border border-dashed border-ui-border bg-ui-surface px-8 py-12 text-center">
          <p className="text-lg font-semibold">书架还是空的</p>
          <p className="mt-2 text-sm text-ui-text-secondary">
            把 EPUB 拖到这里，或者点击右上角导入，先把第一本书放进来。
          </p>
        </div>
      </div>
    );
  }

  return (
      <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
      {books.map((book) => (
        <BookCard key={book.id} book={book} onDelete={onDelete} onOpen={onOpen} />
      ))}
    </div>
  );
}
