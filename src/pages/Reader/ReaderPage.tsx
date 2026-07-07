import { useEffect, useMemo, useRef, useState } from "react";
import { ReaderToolbar } from "@/components/app/ReaderToolbar";
import { TranslationSidebar } from "@/components/app/TranslationSidebar";
import {
  createEpubBook,
  type EpubBook,
  type EpubContents,
  type EpubDisplayedLocation,
  type EpubRendition,
} from "@/lib/epubClient";
import { toUserMessage } from "@/lib/errorMessages";
import {
  getBookDetail,
  lookupWord,
  showMessageDialog,
  toAssetUrl,
  updateReadingProgress,
} from "@/lib/tauriApi";
import { useUiStore } from "@/store/uiStore";
import type { BookDetail, ChapterMeta } from "@/types/book";
import type { DictEntry } from "@/types/dict";
import type { AppError } from "@/types/error";

const wordCharacter = /[A-Za-z'-]/;

function normalizeWord(raw: string) {
  return raw.toLowerCase().replace(/[^a-z'-]/g, "");
}

function extractWordFromText(text: string, offset: number) {
  if (!text) {
    return null;
  }

  let start = offset;
  let end = offset;

  while (start > 0 && wordCharacter.test(text[start - 1] ?? "")) {
    start -= 1;
  }

  while (end < text.length && wordCharacter.test(text[end] ?? "")) {
    end += 1;
  }

  const word = text.slice(start, end).trim();
  return word ? normalizeWord(word) : null;
}

function textPointFromMouse(doc: Document, x: number, y: number) {
  const documentWithCaret = doc as Document & {
    caretPositionFromPoint?: (
      clientX: number,
      clientY: number,
    ) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (clientX: number, clientY: number) => Range | null;
  };

  const caretPosition = documentWithCaret.caretPositionFromPoint?.(x, y);
  if (caretPosition?.offsetNode.nodeType === Node.TEXT_NODE) {
    return {
      node: caretPosition.offsetNode as Text,
      offset: caretPosition.offset,
    };
  }

  const caretRange = documentWithCaret.caretRangeFromPoint?.(x, y);
  if (caretRange?.startContainer.nodeType === Node.TEXT_NODE) {
    return {
      node: caretRange.startContainer as Text,
      offset: caretRange.startOffset,
    };
  }

  return null;
}

function extractContextSentence(node: Node) {
  const element = node.parentElement?.closest(
    "p, li, blockquote, h1, h2, h3, h4, h5, h6",
  );
  const text = element?.textContent?.replace(/\s+/g, " ")?.trim();
  return text || null;
}

function buildFallbackDictEntry(word: string): DictEntry {
  return {
    word,
    phonetic: null,
    definitionZh: null,
    definitionEn: null,
    pos: null,
    exchange: null,
  };
}

function buildReaderTheme() {
  const styles = getComputedStyle(document.documentElement);
  const readerBackground = styles.getPropertyValue("--reader-bg").trim();
  const readerText = styles.getPropertyValue("--reader-text").trim();

  return {
    body: {
      background: readerBackground,
      color: readerText,
      "font-family": '"Source Serif 4", Georgia, serif',
      "line-height": "1.95",
      margin: "0 auto",
      padding: "48px min(10vw, 72px) 72px",
      "max-width": "920px",
    },
    p: {
      margin: "0 0 1.75em",
    },
    img: {
      "max-width": "100%",
      height: "auto",
    },
    a: {
      color: readerText,
    },
  };
}

function resolveReaderErrorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "message" in error
  ) {
    const appError = error as AppError;
    const baseMessage = toUserMessage(appError.code);
    return appError.code === "UNKNOWN"
      ? `${baseMessage} ${appError.message}`.trim()
      : baseMessage;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "发生了未预期的错误。";
}

export function ReaderPage() {
  const selectedBookId = useUiStore((state) => state.selectedBookId);
  const readerFontSize = useUiStore((state) => state.readerFontSize);
  const readingTheme = useUiStore((state) => state.readingTheme);
  const openSidebar = useUiStore((state) => state.openSidebar);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const renditionRef = useRef<EpubRendition | null>(null);
  const bookRef = useRef<EpubBook | null>(null);
  const readerFontSizeRef = useRef(readerFontSize);
  const currentChapterIndexRef = useRef<number | null>(null);
  const [bookDetail, setBookDetail] = useState<BookDetail | null>(null);
  const [currentChapterIndex, setCurrentChapterIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeChapter = useMemo<ChapterMeta | null>(() => {
    if (!bookDetail || currentChapterIndex === null) {
      return null;
    }

    return (
      bookDetail.chapters.find(
        (chapter) => chapter.orderIndex === currentChapterIndex,
      ) ?? null
    );
  }, [bookDetail, currentChapterIndex]);

  useEffect(() => {
    readerFontSizeRef.current = readerFontSize;

    if (!renditionRef.current) {
      return;
    }

    renditionRef.current.themes.default(buildReaderTheme());
    renditionRef.current.themes.fontSize(`${readerFontSize}px`);
  }, [readerFontSize, readingTheme]);

  useEffect(() => {
    currentChapterIndexRef.current = currentChapterIndex;
  }, [currentChapterIndex]);

  useEffect(() => {
    let cancelled = false;

    async function loadReader() {
      if (!selectedBookId) {
        renditionRef.current?.destroy();
        bookRef.current?.destroy();
        renditionRef.current = null;
        bookRef.current = null;
        setBookDetail(null);
        setCurrentChapterIndex(null);
        setLoading(false);
        setErrorMessage(null);
        return;
      }

      if (!containerRef.current) {
        return;
      }

      setLoading(true);
      setErrorMessage(null);
      setBookDetail(null);
      setCurrentChapterIndex(null);

      renditionRef.current?.destroy();
      bookRef.current?.destroy();
      renditionRef.current = null;
      bookRef.current = null;
      containerRef.current.innerHTML = "";

      try {
        const detail = await getBookDetail(selectedBookId);

        if (cancelled || !containerRef.current) {
          return;
        }

        setBookDetail(detail);

        const bookAssetUrl = toAssetUrl(detail.filePath);
        if (!bookAssetUrl) {
          throw new Error("未能解析电子书文件路径。");
        }

        const epubBook = await createEpubBook(bookAssetUrl);
        if (cancelled) {
          epubBook.destroy();
          return;
        }

        const rendition = epubBook.renderTo(containerRef.current, {
          width: "100%",
          height: "100%",
          flow: "scrolled-doc",
        });
        renditionRef.current = rendition;
        bookRef.current = epubBook;

        rendition.hooks.content.register((contents: EpubContents) => {
          const clickHandler = (event: MouseEvent) => {
            const point = textPointFromMouse(
              contents.document,
              event.clientX,
              event.clientY,
            );
            const text = point?.node.textContent ?? "";
            const word = point ? extractWordFromText(text, point.offset) : null;

            if (!word) {
              return;
            }

            const contextSentence = point ? extractContextSentence(point.node) : null;
            const sourceChapterId =
              detail.chapters.find(
                (chapter) =>
                  chapter.orderIndex === currentChapterIndexRef.current,
              )?.id ??
              detail.chapters[0]?.id ??
              null;

            void lookupWord({ word, language: detail.language })
              .then((entry) => {
                openSidebar({
                  word,
                  entry: entry ?? buildFallbackDictEntry(word),
                  contextSentence,
                  sourceBookId: detail.id,
                  sourceChapterId,
                });
              })
              .catch(async (error) => {
                const appError = error as AppError;
                await showMessageDialog(toUserMessage(appError.code), "error");
              });
          };

          contents.document.addEventListener("click", clickHandler);
        });

        rendition.on("relocated", (location) => {
          const currentLocation = location as EpubDisplayedLocation;
          const nextChapterIndex = Number(currentLocation.start.index);

          setCurrentChapterIndex(
            Number.isFinite(nextChapterIndex) ? nextChapterIndex : null,
          );
          void updateReadingProgress({
            bookId: detail.id,
            cfi: currentLocation.start.cfi,
          });
        });

        rendition.themes.default(buildReaderTheme());
        rendition.themes.fontSize(`${readerFontSizeRef.current}px`);

        if (detail.lastPosition) {
          await rendition.display(detail.lastPosition);
        } else if (detail.chapters.length > 0) {
          setCurrentChapterIndex(detail.chapters[0].orderIndex);
          await rendition.display(detail.chapters[0].orderIndex);
        } else {
          throw new Error("电子书没有可阅读的章节。");
        }

        setLoading(false);
      } catch (error) {
        renditionRef.current?.destroy();
        bookRef.current?.destroy();
        renditionRef.current = null;
        bookRef.current = null;
        setErrorMessage(resolveReaderErrorMessage(error));
        setLoading(false);
      }
    }

    void loadReader();

    return () => {
      cancelled = true;
      renditionRef.current?.destroy();
      bookRef.current?.destroy();
      renditionRef.current = null;
      bookRef.current = null;
    };
  }, [openSidebar, selectedBookId]);

  async function handleChapterChange(chapterId: number) {
    if (!renditionRef.current || !bookDetail) {
      return;
    }

    const targetChapter = bookDetail.chapters.find(
      (chapter) => chapter.id === chapterId,
    );
    if (!targetChapter) {
      return;
    }

    await renditionRef.current.display(targetChapter.orderIndex);
    setCurrentChapterIndex(targetChapter.orderIndex);
  }

  if (!selectedBookId) {
    return (
      <section className="flex h-screen items-center justify-center px-6">
        <div className="max-w-lg rounded-3xl border border-dashed border-ui-border bg-ui-surface px-10 py-12 text-center">
          <h2 className="font-reading text-3xl font-semibold">还没有打开的书</h2>
          <p className="mt-4 text-sm leading-7 text-ui-text-secondary">
            从书架挑一本 EPUB 打开后，这里会进入真实阅读视图，并同步保存章节进度与查词结果。
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="flex h-screen overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        <ReaderToolbar
          chapters={bookDetail?.chapters ?? []}
          currentChapterId={activeChapter?.id ?? null}
          onChapterChange={(chapterId) => void handleChapterChange(chapterId)}
          title={
            bookDetail
              ? `${bookDetail.title} · ${activeChapter?.title ?? "阅读中"}`
              : "正在加载图书..."
          }
        />
        <div className="reader-surface min-h-0 flex-1 overflow-hidden">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-ui-text-secondary">
              正在解析并加载 EPUB...
            </div>
          ) : null}
          {errorMessage ? (
            <div className="flex h-full items-center justify-center px-6 text-center text-sm text-ui-danger">
              {errorMessage}
            </div>
          ) : null}
          <div
            ref={containerRef}
            className={
              loading || Boolean(errorMessage) ? "hidden h-full w-full" : "h-full w-full"
            }
          />
        </div>
      </div>
      <TranslationSidebar />
    </section>
  );
}
