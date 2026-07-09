import { useDeferredValue, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/PageHeader";
import { VocabTable } from "@/components/app/VocabTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toUserMessage } from "@/lib/errorMessages";
import { confirmDialog, showMessageDialog } from "@/lib/tauriApi";
import { useLibraryStore } from "@/store/libraryStore";
import type { AppError } from "@/types/error";
import type { VocabEntry } from "@/types/vocab";

export function VocabListPage() {
  const [keyword, setKeyword] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [bookFilter, setBookFilter] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const deferredKeyword = useDeferredValue(keyword);
  const vocab = useLibraryStore((state) => state.vocab);
  const books = useLibraryStore((state) => state.books);
  const deleteVocabEntry = useLibraryStore((state) => state.deleteVocabEntry);
  const exportVocabEntries = useLibraryStore(
    (state) => state.exportVocabEntries,
  );

  const availableTags = useMemo(
    () =>
      Array.from(new Set(vocab.flatMap((item) => item.tags))).sort(
        (left, right) => left.localeCompare(right),
      ),
    [vocab],
  );

  const bookTitleById = useMemo(
    () => new Map(books.map((book) => [book.id, book.title])),
    [books],
  );

  const filtered = useMemo(() => {
    const query = deferredKeyword.trim().toLowerCase();

    return vocab.filter((item) => {
      if (tagFilter && !item.tags.includes(tagFilter)) {
        return false;
      }

      if (bookFilter && String(item.sourceBookId ?? "") !== bookFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

      return `${item.word} ${item.definition} ${item.tags.join(" ")}`
        .toLowerCase()
        .includes(query);
    });
  }, [bookFilter, deferredKeyword, tagFilter, vocab]);

  async function handleExport() {
    try {
      const result = await exportVocabEntries({
        format: "csv",
        vocabIds: filtered.map((item) => item.id),
      });

      await showMessageDialog(`导出成功：${result.filePath}`);
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    }
  }

  async function handleDelete(item: VocabEntry) {
    const confirmed = await confirmDialog(`删除「${item.word}」？`, "warning");

    if (!confirmed) {
      return;
    }

    setDeletingId(item.id);

    try {
      await deleteVocabEntry(item.id);
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="flex h-screen flex-col overflow-hidden">
      <PageHeader
        left={
          <>
            <Input
              className="w-full min-w-[220px] lg:w-[240px]"
              placeholder="搜索生词..."
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
            <select
              className="rounded-lg border border-ui-border bg-ui-surface px-3 py-2 text-sm text-ui-text-primary"
              value={tagFilter}
              onChange={(event) => setTagFilter(event.target.value)}
            >
              <option value="">全部标签</option>
              {availableTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
            <select
              className="rounded-lg border border-ui-border bg-ui-surface px-3 py-2 text-sm text-ui-text-primary"
              value={bookFilter}
              onChange={(event) => setBookFilter(event.target.value)}
            >
              <option value="">全部来源书籍</option>
              {books.map((book) => (
                <option key={book.id} value={String(book.id)}>
                  {book.title}
                </option>
              ))}
            </select>
          </>
        }
        right={
          <Button
            disabled={filtered.length === 0}
            variant="ghost"
            onClick={() => void handleExport()}
          >
            导出 CSV
          </Button>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-ui-bg">
        <VocabTable
          deletingId={deletingId}
          getSourceBookTitle={(sourceBookId) =>
            sourceBookId ? (bookTitleById.get(sourceBookId) ?? null) : null
          }
          items={filtered}
          onDelete={(item) => void handleDelete(item)}
        />
      </div>
    </section>
  );
}
