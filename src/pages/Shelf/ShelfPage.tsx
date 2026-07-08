import { useDeferredValue, useMemo, useState } from "react";
import { BookGrid } from "@/components/app/BookGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toUserMessage } from "@/lib/errorMessages";
import { confirmDialog, pickEpubFiles, showMessageDialog } from "@/lib/tauriApi";
import { useLibraryStore } from "@/store/libraryStore";
import { useUiStore } from "@/store/uiStore";
import type { BookMeta, ListBooksParams } from "@/types/book";
import type { AppError } from "@/types/error";

type ShelfStatusFilter = "all" | NonNullable<ListBooksParams["statusFilter"]>;

function compareBooks(sortBy: NonNullable<ListBooksParams["sortBy"]>) {
  return (left: BookMeta, right: BookMeta) => {
    if (sortBy === "title") {
      return left.title.localeCompare(right.title);
    }

    if (sortBy === "author") {
      return (left.author ?? "").localeCompare(right.author ?? "");
    }

    if (sortBy === "importedAt") {
      return right.importedAt - left.importedAt;
    }

    return (right.lastReadAt ?? right.importedAt) - (left.lastReadAt ?? left.importedAt);
  };
}

export function ShelfPage() {
  const [keyword, setKeyword] = useState("");
  const [sortBy, setSortBy] = useState<NonNullable<ListBooksParams["sortBy"]>>("lastReadAt");
  const [statusFilter, setStatusFilter] = useState<ShelfStatusFilter>("all");
  const deferredKeyword = useDeferredValue(keyword);
  const books = useLibraryStore((state) => state.books);
  const importBusy = useLibraryStore((state) => state.importBusy);
  const importBooks = useLibraryStore((state) => state.importBooks);
  const removeBook = useLibraryStore((state) => state.removeBook);
  const openBook = useUiStore((state) => state.openBook);

  const filteredBooks = useMemo(() => {
    const query = deferredKeyword.trim().toLowerCase();

    return books
      .filter((book) => {
        if (statusFilter !== "all" && book.status !== statusFilter) {
          return false;
        }

        if (!query) {
          return true;
        }

        return `${book.title} ${book.author ?? ""}`
          .toLowerCase()
          .includes(query);
      })
      .sort(compareBooks(sortBy));
  }, [books, deferredKeyword, sortBy, statusFilter]);

  async function handleImport() {
    const selectedFiles = await pickEpubFiles();
    const { imported, failed } = await importBooks(selectedFiles);

    if (imported.length > 0 && selectedFiles.length === imported.length) {
      await showMessageDialog(`已导入 ${imported.length} 本 EPUB。`);
      return;
    }

    if (imported.length > 0 || failed.length > 0) {
      const failureText = failed
        .map((item) => `${item.filePath}: ${toUserMessage(item.error.code)}`)
        .join("\n");

      await showMessageDialog(
        `导入完成：成功 ${imported.length} 本，失败 ${failed.length} 本。${
          failureText ? `\n\n${failureText}` : ""
        }`,
        failed.length > 0 ? "warning" : "info",
      );
    }
  }

  async function handleDelete(book: BookMeta) {
    const confirmed = await confirmDialog(`确认删除《${book.title}》及其本地 EPUB 文件吗？`);
    if (!confirmed) {
      return;
    }

    try {
      await removeBook(book.id);
      await showMessageDialog(`已删除《${book.title}》。`);
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    }
  }

  return (
    <section className="flex h-screen flex-col overflow-hidden">
      <header className="flex flex-col gap-3 border-b border-ui-border bg-ui-surface px-7 py-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <Input
            className="min-w-[220px] bg-ui-bg lg:w-[220px]"
            placeholder="搜索书名或作者..."
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <select
            className="rounded-lg border border-ui-border bg-transparent px-3 py-2 text-sm text-ui-text-secondary outline-none transition hover:bg-ui-accent-soft hover:text-ui-accent focus:border-ui-accent"
            value={sortBy}
            onChange={(event) =>
              setSortBy(event.target.value as NonNullable<ListBooksParams["sortBy"]>)
            }
          >
            <option value="lastReadAt">排序 · 最近阅读</option>
            <option value="importedAt">排序 · 最近导入</option>
            <option value="title">排序 · 书名</option>
            <option value="author">排序 · 作者</option>
          </select>
          <select
            className="rounded-lg border border-ui-border bg-transparent px-3 py-2 text-sm text-ui-text-secondary outline-none transition hover:bg-ui-accent-soft hover:text-ui-accent focus:border-ui-accent"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as ShelfStatusFilter)}
          >
            <option value="all">筛选 · 全部状态</option>
            <option value="unread">筛选 · 未开始</option>
            <option value="reading">筛选 · 阅读中</option>
            <option value="finished">筛选 · 已读完</option>
          </select>
        </div>
        <Button className="self-start xl:self-auto" disabled={importBusy} onClick={() => void handleImport()}>
          {importBusy ? "导入中..." : "+ 导入 EPUB"}
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">
        <BookGrid
          books={filteredBooks}
          onDelete={(book) => void handleDelete(book)}
          onOpen={(book) => openBook(book.id)}
        />
      </div>
    </section>
  );
}
