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
}

export function ReviewFlashcard({
  card,
  flipped,
  onFlip,
  onRemembered,
  onForgotten,
  disabled = false,
}: ReviewFlashcardProps) {
  if (!card) {
    return (
      <Card className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-8 py-16 text-center shadow-float">
        <h2 className="font-reading text-4xl font-semibold">今日复习完成</h2>
        <p className="max-w-xl text-sm leading-7 text-ui-text-secondary">
          今天的待复习卡片已经清空了。接下来可以继续阅读，或者回到生词表整理一下刚刚查过的词。
        </p>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Card
        className="flex min-h-[320px] cursor-pointer items-center justify-center rounded-[20px] border-ui-border px-10 py-14 text-center shadow-float"
        onClick={disabled ? undefined : onFlip}
      >
        {!flipped ? (
          <div>
            <p className="font-reading text-4xl font-semibold">{card.word}</p>
            <p className="mt-6 text-xs uppercase tracking-[0.18em] text-ui-text-secondary">
              点击翻面查看答案
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="font-reading text-3xl font-semibold">{card.word}</p>
            <p className="text-base leading-8">{card.definition}</p>
            <p className="rounded-xl bg-ui-bg px-4 py-4 text-sm italic leading-7 text-ui-text-secondary">
              {card.contextSentence ?? "暂无语境例句"}
            </p>
          </div>
        )}
      </Card>

      <div className="flex items-center justify-center gap-4">
        <Button className="px-8 py-3" disabled={disabled} variant="destructive" onClick={onForgotten}>
          {disabled ? "提交中..." : "没记住"}
        </Button>
        <Button className="px-8 py-3" disabled={disabled} onClick={onRemembered}>
          记住了
        </Button>
      </div>
    </div>
  );
}
