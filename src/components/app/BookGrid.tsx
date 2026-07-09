import type { BookMeta } from "@/types/book";
import { BookCard } from "@/components/app/BookCard";
import { EmptyState } from "@/components/app/EmptyState";
import { EmptyShelfIllustration } from "@/assets/illustrations";

interface BookGridProps {
  books: BookMeta[];
  onOpen?: (book: BookMeta) => void;
  onDelete?: (book: BookMeta) => void;
}

export function BookGrid({ books, onOpen, onDelete }: BookGridProps) {
  if (books.length === 0) {
    return (
      <EmptyState illustration={EmptyShelfIllustration} title="书架还是空的" />
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-6 px-7 py-7">
      {books.map((book) => (
        <BookCard
          key={book.id}
          book={book}
          onDelete={onDelete}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}
