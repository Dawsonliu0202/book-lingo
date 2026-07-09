import type { ReactNode } from "react";
import { EmptyReviewIllustration } from "@/assets/illustrations";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ReviewCard } from "@/types/review";

interface ReviewFlashcardProps {
  card: ReviewCard | undefined;
  flipped: boolean;
  onFlip: () => void;
  onRemembered: () => void;
  onForgotten: () => void;
  disabled?: boolean;
  emptyAction?: ReactNode;
  emptyTitle?: string;
}

function normalizeEscapedLineBreaks(value: string) {
  return value.replace(/\\r\\n|\\n|\\r/g, "\n");
}

export function ReviewFlashcard({
  card,
  flipped,
  onFlip,
  onRemembered,
  onForgotten,
  disabled = false,
  emptyAction,
  emptyTitle = "今日复习完成",
}: ReviewFlashcardProps) {
  if (!card) {
    return (
      <div className="flex h-full min-h-[360px] items-center justify-center px-6 py-12 text-center">
        <div className="flex flex-col items-center gap-5">
          <EmptyReviewIllustration className="h-auto w-[180px] max-w-full" />
          <h2 className="whitespace-nowrap font-ui text-base font-semibold text-ui-text-primary">
            {emptyTitle}
          </h2>
          {emptyAction ? <div className="pt-1">{emptyAction}</div> : null}
        </div>
      </div>
    );
  }

  const definition = normalizeEscapedLineBreaks(card.definition);
  const contextSentence = card.contextSentence
    ? normalizeEscapedLineBreaks(card.contextSentence)
    : null;
  const phonetic = card.phonetic?.trim();

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Card
        className="flex min-h-[320px] cursor-pointer items-center justify-center rounded-[20px] border-ui-border px-10 py-14 text-center shadow-float"
        onClick={disabled ? undefined : onFlip}
      >
        {!flipped ? (
          <div>
            <p className="font-reading text-4xl font-semibold">{card.word}</p>
            {phonetic ? (
              <p className="mt-3 font-reading text-base text-ui-text-secondary">
                {phonetic}
              </p>
            ) : null}
            <p className="mt-6 text-xs uppercase tracking-[0.18em] text-ui-text-secondary">
              点击翻面查看答案
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <p className="font-reading text-3xl font-semibold">{card.word}</p>
              {phonetic ? (
                <p className="mt-2 font-reading text-sm text-ui-text-secondary">
                  {phonetic}
                </p>
              ) : null}
            </div>
            <p className="whitespace-pre-line break-words text-base leading-8 [overflow-wrap:anywhere]">
              {definition}
            </p>
            <p className="whitespace-pre-line break-words rounded-xl bg-ui-bg px-4 py-4 text-sm italic leading-7 text-ui-text-secondary [overflow-wrap:anywhere]">
              {contextSentence ?? "暂无语境例句"}
            </p>
          </div>
        )}
      </Card>

      <div className="flex items-center justify-center gap-4">
        <Button
          className="px-8 py-3"
          disabled={disabled}
          variant="destructive"
          onClick={onForgotten}
        >
          {disabled ? "提交中..." : "没记住"}
        </Button>
        <Button
          className="px-8 py-3"
          disabled={disabled}
          onClick={onRemembered}
        >
          记住了
        </Button>
      </div>
    </div>
  );
}
