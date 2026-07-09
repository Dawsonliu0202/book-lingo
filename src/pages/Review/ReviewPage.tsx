import { useState } from "react";
import { ReviewFlashcard } from "@/components/app/ReviewFlashcard";
import { toUserMessage } from "@/lib/errorMessages";
import { showMessageDialog } from "@/lib/tauriApi";
import { useLibraryStore } from "@/store/libraryStore";
import type { AppError } from "@/types/error";

export function ReviewPage() {
  const queue = useLibraryStore((state) => state.reviewQueue);
  const stats = useLibraryStore((state) => state.reviewStats);
  const reviewBusy = useLibraryStore((state) => state.reviewBusy);
  const submitReview = useLibraryStore((state) => state.submitReview);
  const [flipped, setFlipped] = useState(false);

  const currentCard = queue[0];

  async function handleSubmit(remembered: boolean) {
    if (!currentCard || reviewBusy) {
      return;
    }

    try {
      await submitReview(currentCard.vocabId, remembered);
      setFlipped(false);
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    }
  }

  return (
    <section className="flex h-screen flex-col overflow-auto px-6 py-12">
      <div className="mx-auto mb-10 flex max-w-3xl flex-wrap justify-center gap-8 text-center text-ui-text-secondary">
        <div>
          <p className="font-reading text-4xl font-semibold text-ui-text-primary">
            {stats.dueTodayCount}
          </p>
          <p className="mt-1 text-sm">今日待复习</p>
        </div>
        <div>
          <p className="font-reading text-4xl font-semibold text-ui-text-primary">
            {stats.reviewedTodayCount}
          </p>
          <p className="mt-1 text-sm">已完成</p>
        </div>
        <div>
          <p className="font-reading text-4xl font-semibold text-ui-text-primary">
            {stats.totalVocabCount}
          </p>
          <p className="mt-1 text-sm">累计生词</p>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <ReviewFlashcard
          card={currentCard}
          disabled={reviewBusy}
          flipped={flipped}
          onFlip={() => setFlipped((value) => !value)}
          onForgotten={() => void handleSubmit(false)}
          onRemembered={() => void handleSubmit(true)}
        />
      </div>
    </section>
  );
}
