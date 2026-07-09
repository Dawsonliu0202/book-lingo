import { create } from "zustand";
import { createLogger } from "@/lib/logger";
import {
  addVocab,
  deleteBook,
  deleteVocab,
  exportVocab,
  getDictImportStatus,
  getDueReviews,
  getReviewStats,
  getTodayReviewedReviews,
  importBook,
  listBooks,
  listVocab,
  submitReviewResult,
} from "@/lib/tauriApi";
import { useUiStore } from "@/store/uiStore";
import type { AppError } from "@/types/error";
import type { ReviewCard, ReviewStats } from "@/types/review";
import type {
  AddVocabParams,
  ExportResult,
  ExportVocabParams,
  VocabEntry,
} from "@/types/vocab";
import type { BookMeta } from "@/types/book";

const emptyReviewStats: ReviewStats = {
  totalVocabCount: 0,
  dueTodayCount: 0,
  reviewedTodayCount: 0,
  last7DaysNewVocab: [0, 0, 0, 0, 0, 0, 0],
  last7DaysAccuracy: [-1, -1, -1, -1, -1, -1, -1],
};

const logger = createLogger("libraryStore");

function sortBooksByRecent(a: BookMeta, b: BookMeta) {
  const left = a.lastReadAt ?? a.importedAt;
  const right = b.lastReadAt ?? b.importedAt;
  return right - left;
}

interface ImportBooksResult {
  imported: BookMeta[];
  failed: Array<{ filePath: string; error: AppError }>;
}

interface LibraryState {
  books: BookMeta[];
  vocab: VocabEntry[];
  reviewQueue: ReviewCard[];
  reviewStats: ReviewStats;
  dictReady: boolean;
  dictTotalEntries: number;
  hydrating: boolean;
  importBusy: boolean;
  reviewBusy: boolean;
  hydrate: () => Promise<void>;
  importBooks: (filePaths: string[]) => Promise<ImportBooksResult>;
  removeBook: (bookId: number) => Promise<void>;
  addWordToVocab: (params: AddVocabParams) => Promise<VocabEntry>;
  deleteVocabEntry: (id: number) => Promise<void>;
  exportVocabEntries: (params: ExportVocabParams) => Promise<ExportResult>;
  startReviewAgain: () => Promise<ReviewCard[]>;
  submitReview: (vocabId: number, remembered: boolean) => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set) => ({
  books: [],
  vocab: [],
  reviewQueue: [],
  reviewStats: emptyReviewStats,
  dictReady: false,
  dictTotalEntries: 0,
  hydrating: false,
  importBusy: false,
  reviewBusy: false,
  hydrate: async () => {
    logger.info("hydrate.start");
    set({ hydrating: true });

    const [books, vocab, reviews, reviewStats, dictStatus] =
      await Promise.allSettled([
        listBooks(),
        listVocab(),
        getDueReviews(),
        getReviewStats(),
        getDictImportStatus(),
      ]);

    set({
      books:
        books.status === "fulfilled" ? books.value.sort(sortBooksByRecent) : [],
      vocab: vocab.status === "fulfilled" ? vocab.value : [],
      reviewQueue: reviews.status === "fulfilled" ? reviews.value : [],
      reviewStats:
        reviewStats.status === "fulfilled"
          ? reviewStats.value
          : emptyReviewStats,
      dictReady:
        dictStatus.status === "fulfilled" ? dictStatus.value.ready : false,
      dictTotalEntries:
        dictStatus.status === "fulfilled" ? dictStatus.value.totalEntries : 0,
      hydrating: false,
    });

    logger.info("hydrate.completed", {
      books: books.status === "fulfilled" ? books.value.length : 0,
      vocab: vocab.status === "fulfilled" ? vocab.value.length : 0,
      reviews: reviews.status === "fulfilled" ? reviews.value.length : 0,
      dictReady:
        dictStatus.status === "fulfilled" ? dictStatus.value.ready : false,
    });
  },
  importBooks: async (filePaths) => {
    const uniquePaths = Array.from(new Set(filePaths));
    const imported: BookMeta[] = [];
    const failed: Array<{ filePath: string; error: AppError }> = [];

    if (uniquePaths.length === 0) {
      logger.debug("importBooks.skipped", { reason: "empty-selection" });
      return { imported, failed };
    }

    logger.info("importBooks.start", { count: uniquePaths.length });
    set({ importBusy: true });

    for (const filePath of uniquePaths) {
      try {
        const book = await importBook({ filePath });
        imported.push(book);
        logger.info("importBooks.fileImported", {
          filePath,
          bookId: book.id,
          title: book.title,
        });
      } catch (error) {
        failed.push({
          filePath,
          error: error as AppError,
        });
        logger.warn("importBooks.fileFailed", {
          filePath,
          code: (error as AppError).code,
          message: (error as AppError).message,
        });
      }
    }

    if (imported.length > 0) {
      set((state) => ({
        books: [...imported, ...state.books].sort(sortBooksByRecent),
      }));
    }

    set({ importBusy: false });
    logger.info("importBooks.completed", {
      imported: imported.length,
      failed: failed.length,
    });
    return { imported, failed };
  },
  removeBook: async (bookId) => {
    logger.info("removeBook.start", { bookId });
    await deleteBook({ bookId });

    set((state) => ({
      books: state.books.filter((book) => book.id !== bookId),
      vocab: state.vocab.map((item) =>
        item.sourceBookId === bookId
          ? { ...item, sourceBookId: null, sourceChapterId: null }
          : item,
      ),
    }));

    const uiState = useUiStore.getState();
    if (uiState.selectedBookId === bookId) {
      uiState.clearSelectedBook();
      uiState.setCurrentPage("shelf");
    }
    logger.info("removeBook.completed", { bookId });
  },
  addWordToVocab: async (params) => {
    logger.info("addWordToVocab.start", {
      word: params.word,
      sourceBookId: params.sourceBookId ?? null,
      sourceChapterId: params.sourceChapterId ?? null,
    });
    const created = await addVocab(params);
    const nextReviewStats = await getReviewStats().catch(() => null);

    set((state) => ({
      vocab: [created, ...state.vocab],
      reviewStats: nextReviewStats ?? state.reviewStats,
    }));

    logger.info("addWordToVocab.completed", {
      vocabId: created.id,
      word: created.word,
    });
    return created;
  },
  deleteVocabEntry: async (id) => {
    logger.info("deleteVocabEntry.start", { id });
    await deleteVocab({ id });
    const nextReviewStats = await getReviewStats().catch(() => null);

    set((state) => ({
      vocab: state.vocab.filter((item) => item.id !== id),
      reviewQueue: state.reviewQueue.filter((card) => card.vocabId !== id),
      reviewStats: nextReviewStats ?? state.reviewStats,
    }));

    logger.info("deleteVocabEntry.completed", { id });
  },
  exportVocabEntries: async (params) => {
    logger.info("exportVocabEntries.start", {
      format: params.format,
      vocabIds: params.vocabIds?.length ?? 0,
    });
    const result = await exportVocab(params);
    logger.info("exportVocabEntries.completed", {
      filePath: result.filePath,
    });
    return result;
  },
  startReviewAgain: async () => {
    logger.info("startReviewAgain.start");
    set({ reviewBusy: true });

    try {
      const reviewAgainQueue = await getTodayReviewedReviews();
      set({ reviewBusy: false });
      logger.info("startReviewAgain.completed", {
        count: reviewAgainQueue.length,
      });
      return reviewAgainQueue;
    } catch (error) {
      set({ reviewBusy: false });
      logger.error("startReviewAgain.failed", {
        code: (error as AppError).code,
        message: (error as AppError).message,
      });
      throw error;
    }
  },
  submitReview: async (vocabId, remembered) => {
    logger.info("submitReview.start", { vocabId, remembered });
    set({ reviewBusy: true });

    try {
      await submitReviewResult({ vocabId, remembered });
      const [reviewQueue, reviewStats] = await Promise.all([
        getDueReviews(),
        getReviewStats(),
      ]);

      set({
        reviewQueue,
        reviewStats,
        reviewBusy: false,
      });
      logger.info("submitReview.completed", {
        vocabId,
        remembered,
        remainingQueue: reviewQueue.length,
      });
    } catch (error) {
      set({ reviewBusy: false });
      logger.error("submitReview.failed", {
        vocabId,
        remembered,
        code: (error as AppError).code,
        message: (error as AppError).message,
      });
      throw error;
    }
  },
}));
