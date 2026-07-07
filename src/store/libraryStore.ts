import { create } from "zustand";
import {
  addVocab,
  deleteBook,
  exportVocab,
  getDictImportStatus,
  getDueReviews,
  getReviewStats,
  importBook,
  listBooks,
  listVocab,
  submitReviewResult,
} from "@/lib/tauriApi";
import { useUiStore } from "@/store/uiStore";
import type { AppError } from "@/types/error";
import type { ReviewCard, ReviewStats } from "@/types/review";
import type { AddVocabParams, ExportResult, ExportVocabParams, VocabEntry } from "@/types/vocab";
import type { BookMeta } from "@/types/book";

const emptyReviewStats: ReviewStats = {
  totalVocabCount: 0,
  dueTodayCount: 0,
  reviewedTodayCount: 0,
  last7DaysNewVocab: [0, 0, 0, 0, 0, 0, 0],
  last7DaysAccuracy: [-1, -1, -1, -1, -1, -1, -1],
};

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
  exportVocabEntries: (params: ExportVocabParams) => Promise<ExportResult>;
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
    set({ hydrating: true });

    const [books, vocab, reviews, reviewStats, dictStatus] = await Promise.allSettled([
      listBooks(),
      listVocab(),
      getDueReviews(),
      getReviewStats(),
      getDictImportStatus(),
    ]);

    set({
      books: books.status === "fulfilled" ? books.value.sort(sortBooksByRecent) : [],
      vocab: vocab.status === "fulfilled" ? vocab.value : [],
      reviewQueue: reviews.status === "fulfilled" ? reviews.value : [],
      reviewStats: reviewStats.status === "fulfilled" ? reviewStats.value : emptyReviewStats,
      dictReady: dictStatus.status === "fulfilled" ? dictStatus.value.ready : false,
      dictTotalEntries:
        dictStatus.status === "fulfilled" ? dictStatus.value.totalEntries : 0,
      hydrating: false,
    });
  },
  importBooks: async (filePaths) => {
    const uniquePaths = Array.from(new Set(filePaths));
    const imported: BookMeta[] = [];
    const failed: Array<{ filePath: string; error: AppError }> = [];

    if (uniquePaths.length === 0) {
      return { imported, failed };
    }

    set({ importBusy: true });

    for (const filePath of uniquePaths) {
      try {
        const book = await importBook({ filePath });
        imported.push(book);
      } catch (error) {
        failed.push({
          filePath,
          error: error as AppError,
        });
      }
    }

    if (imported.length > 0) {
      set((state) => ({
        books: [...imported, ...state.books].sort(sortBooksByRecent),
      }));
    }

    set({ importBusy: false });
    return { imported, failed };
  },
  removeBook: async (bookId) => {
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
  },
  addWordToVocab: async (params) => {
    const created = await addVocab(params);
    const nextReviewStats = await getReviewStats().catch(() => null);

    set((state) => ({
      vocab: [created, ...state.vocab],
      reviewStats: nextReviewStats ?? state.reviewStats,
    }));

    return created;
  },
  exportVocabEntries: async (params) => {
    return exportVocab(params);
  },
  submitReview: async (vocabId, remembered) => {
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
    } catch (error) {
      set({ reviewBusy: false });
      throw error;
    }
  },
}));
