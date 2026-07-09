import type { ImgHTMLAttributes } from "react";
import emptyReaderUrl from "./empty-reader.svg";
import emptyReviewUrl from "./empty-review.svg";
import emptyShelfUrl from "./empty-shelf.svg";
import emptyVocabUrl from "./empty-vocab.svg";

type IllustrationProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "alt" | "src"
>;

function IllustrationImage({
  src,
  ...props
}: IllustrationProps & { src: string }) {
  return (
    <img alt="" aria-hidden="true" draggable={false} src={src} {...props} />
  );
}

export function EmptyShelfIllustration(props: IllustrationProps) {
  return <IllustrationImage src={emptyShelfUrl} {...props} />;
}

export function EmptyReaderIllustration(props: IllustrationProps) {
  return <IllustrationImage src={emptyReaderUrl} {...props} />;
}

export function EmptyVocabIllustration(props: IllustrationProps) {
  return <IllustrationImage src={emptyVocabUrl} {...props} />;
}

export function EmptyReviewIllustration(props: IllustrationProps) {
  return <IllustrationImage src={emptyReviewUrl} {...props} />;
}
