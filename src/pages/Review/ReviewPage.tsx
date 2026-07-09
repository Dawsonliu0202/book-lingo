import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { ReviewFlashcard } from "@/components/app/ReviewFlashcard";
import { Button } from "@/components/ui/button";
import { toUserMessage } from "@/lib/errorMessages";
import { showMessageDialog } from "@/lib/tauriApi";
import { useLibraryStore } from "@/store/libraryStore";
import type { AppError } from "@/types/error";
import type { ReviewCard } from "@/types/review";

type ReviewMode = "due" | "again";

export function ReviewPage() {
  const queue = useLibraryStore((state) => state.reviewQueue);
  const stats = useLibraryStore((state) => state.reviewStats);
  const reviewBusy = useLibraryStore((state) => state.reviewBusy);
  const startReviewAgain = useLibraryStore((state) => state.startReviewAgain);
  const submitReview = useLibraryStore((state) => state.submitReview);
  const [reviewMode, setReviewMode] = useState<ReviewMode>("due");
  const [reviewAgainQueue, setReviewAgainQueue] = useState<ReviewCard[]>([]);
  const [flipped, setFlipped] = useState(false);

  const activeQueue = reviewMode === "again" ? reviewAgainQueue : queue;
  const currentCard = activeQueue[0];
  const canStartReviewAgain =
    queue.length === 0 &&
    stats.reviewedTodayCount > 0 &&
    (reviewMode === "due" || reviewAgainQueue.length === 0);
  const emptyTitle = reviewMode === "again" ? "重新复习完成" : "今日复习完成";
  const reviewAgainButtonText =
    reviewMode === "again" ? "再复习一遍" : "重新复习";

  async function handleStartReviewAgain() {
    if (reviewBusy || queue.length > 0) {
      return;
    }

    try {
      const cards = await startReviewAgain();
      setReviewAgainQueue(cards);
      setReviewMode(cards.length > 0 ? "again" : "due");
      setFlipped(false);
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    }
  }

  function submitReviewAgain(remembered: boolean) {
    setReviewAgainQueue((cards) => {
      const [activeCard, ...remainingCards] = cards;

      if (!activeCard) {
        return cards;
      }

      return remembered ? remainingCards : [...remainingCards, activeCard];
    });
    setFlipped(false);
  }

  async function handleSubmit(remembered: boolean) {
    if (!currentCard || reviewBusy) {
      return;
    }

    if (reviewMode === "again") {
      submitReviewAgain(remembered);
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
          emptyAction={
            canStartReviewAgain ? (
              <Button
                className="px-4"
                disabled={reviewBusy}
                variant="outline"
                onClick={() => void handleStartReviewAgain()}
              >
                <RotateCcw className="h-4 w-4" />
                {reviewBusy ? "准备中..." : reviewAgainButtonText}
              </Button>
            ) : null
          }
          emptyTitle={emptyTitle}
          flipped={flipped}
          onFlip={() => setFlipped((value) => !value)}
          onForgotten={() => void handleSubmit(false)}
          onRemembered={() => void handleSubmit(true)}
        />
      </div>
    </section>
  );
}
