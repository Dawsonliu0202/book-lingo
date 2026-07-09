import type { ComponentType, ImgHTMLAttributes } from "react";

type IllustrationComponent = ComponentType<
  Omit<ImgHTMLAttributes<HTMLImageElement>, "alt" | "src">
>;

interface EmptyStateProps {
  illustration: IllustrationComponent;
  title: string;
}

export function EmptyState({
  illustration: Illustration,
  title,
}: EmptyStateProps) {
  return (
    <div className="flex h-full min-h-[360px] items-center justify-center px-6 py-12 text-center">
      <div className="flex flex-col items-center gap-5">
        <Illustration className="h-auto w-[180px] max-w-full" />
        <h2 className="whitespace-nowrap font-ui text-base font-semibold text-ui-text-primary">
          {title}
        </h2>
      </div>
    </div>
  );
}
