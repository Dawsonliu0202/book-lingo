import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Languages } from "lucide-react";
import { EmptyReaderIllustration } from "@/assets/illustrations";
import { EmptyState } from "@/components/app/EmptyState";
import { ReaderChapterSidebar } from "@/components/app/ReaderChapterSidebar";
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
  getBookFileBytes,
  lookupWord,
  showMessageDialog,
  updateReadingProgress,
} from "@/lib/tauriApi";
import { createLogger } from "@/lib/logger";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/store/uiStore";
import type { BookDetail, ChapterMeta } from "@/types/book";
import type { DictEntry } from "@/types/dict";
import type { AppError } from "@/types/error";
import type {
  PageTurnAnimation,
  ReaderMode,
  ReadingTheme,
} from "@/types/settings";

const wordCharacter = /[A-Za-z'-]/;
const hoverHighlightStyles = {
  fill: "rgba(74, 124, 110, 0.18)",
  "fill-opacity": 1,
};
const selectedHighlightStyles = {
  fill: "rgba(74, 124, 110, 0.3)",
  "fill-opacity": 1,
};
const logger = createLogger("ReaderPage");
const pageTurnAnimationDurationMs = 520;

interface ReaderOverlayRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface SelectionPopupState {
  visible: boolean;
  text: string;
  left: number;
  top: number;
}

interface HoverWordTarget {
  word: string;
  cfi: string;
  rect: ReaderOverlayRect;
  contextSentence: string | null;
  sourceChapterId: number | null;
}

interface LocationStart {
  cfi: string;
  href: string;
  index: number;
  percentage: number | null;
  displayed: {
    page: number;
    total: number;
  } | null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalizeWord(raw: string) {
  return raw.toLowerCase().replace(/[^a-z'-]/g, "");
}

function formatPercent(value: number) {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}

function formatLineHeight(value: number) {
  return value.toFixed(1);
}

function readerContentMaxWidth(pageMargin: number) {
  return Math.round(clamp(968 - pageMargin * 2, 760, 944));
}

function scrollReaderPadding(pageMargin: number) {
  return {
    top: Math.round(clamp(72 + pageMargin, 84, 144)),
    bottom: Math.round(clamp(116 + pageMargin, 128, 192)),
  };
}

function scrollReaderMobilePadding(pageMargin: number) {
  return {
    top: Math.round(clamp(56 + pageMargin, 68, 120)),
    bottom: Math.round(clamp(96 + pageMargin, 108, 168)),
  };
}

function paginatedFramePadding(pageMargin: number) {
  const top = Math.round(clamp(44 + pageMargin, 56, 112));
  const bottom = Math.round(clamp(40 + pageMargin, 52, 104));
  const horizontal = Math.round(clamp(pageMargin - 24, 0, 32));

  return `${top}px ${horizontal}px ${bottom}px`;
}

function normalizeWheelDelta(event: WheelEvent, pageHeight: number) {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return event.deltaY * 36;
  }

  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return event.deltaY * pageHeight;
  }

  return event.deltaY;
}

function buildFallbackDictEntry(
  word: string,
  definitionZh?: string,
): DictEntry {
  return {
    word,
    phonetic: null,
    definitionZh: definitionZh ?? null,
    definitionEn: null,
    pos: null,
    exchange: null,
  };
}

function buildSelectionFallbackEntry(text: string): DictEntry {
  return buildFallbackDictEntry(
    text,
    "当前版本暂未提供整句翻译，可继续点击单词查看离线词典释义。",
  );
}

function resolveWordRange(text: string, offset: number) {
  if (!text) {
    return null;
  }

  const boundedOffset = clamp(offset, 0, Math.max(text.length - 1, 0));
  let cursor = boundedOffset;

  if (
    !wordCharacter.test(text[cursor] ?? "") &&
    wordCharacter.test(text[cursor - 1] ?? "")
  ) {
    cursor -= 1;
  }

  if (!wordCharacter.test(text[cursor] ?? "")) {
    return null;
  }

  let start = cursor;
  let end = cursor + 1;

  while (start > 0 && wordCharacter.test(text[start - 1] ?? "")) {
    start -= 1;
  }

  while (end < text.length && wordCharacter.test(text[end] ?? "")) {
    end += 1;
  }

  const rawWord = text.slice(start, end).trim();
  const normalizedWord = normalizeWord(rawWord);

  if (!normalizedWord) {
    return null;
  }

  return {
    start,
    end,
    normalizedWord,
  };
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
      clientX: x,
      clientY: y,
    };
  }

  const caretRange = documentWithCaret.caretRangeFromPoint?.(x, y);
  if (caretRange?.startContainer.nodeType === Node.TEXT_NODE) {
    return {
      node: caretRange.startContainer as Text,
      offset: caretRange.startOffset,
      clientX: x,
      clientY: y,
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

function buildReaderTheme(
  mode: ReaderMode,
  readerBackground: string,
  readerText: string,
  lineHeight: number,
  pageMargin: number,
) {
  const scrollPadding = scrollReaderPadding(pageMargin);
  const scrollLayout: Record<string, string> =
    mode === "scroll"
      ? {
          width: "100%",
          "max-width": "none",
          margin: "0",
          padding: `${scrollPadding.top}px 0 ${scrollPadding.bottom}px`,
        }
      : {};

  return {
    html: {
      background: readerBackground,
      color: readerText,
    },
    body: {
      background: readerBackground,
      color: readerText,
      "font-family":
        '"Source Serif 4", "Noto Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif',
      "font-size": "19px",
      "line-height": formatLineHeight(lineHeight),
      "box-sizing": "border-box",
      "word-break": "break-word",
      ...scrollLayout,
    },
    p: {
      "line-height": formatLineHeight(lineHeight),
      margin: "0 0 22px",
    },
    li: {
      "line-height": formatLineHeight(lineHeight),
    },
    blockquote: {
      "line-height": formatLineHeight(lineHeight),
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

function getReaderThemeColors(theme: ReadingTheme) {
  switch (theme) {
    case "day":
      return {
        background: "#faf9f6",
        text: "#2b2b2b",
        highlight: "rgba(74, 124, 110, 0.3)",
      };
    case "night":
      return {
        background: "#1c1c1e",
        text: "#d8d6d0",
        highlight: "rgba(74, 124, 110, 0.3)",
      };
    case "eye-care":
      return {
        background: "#e9efe3",
        text: "#33361f",
        highlight: "rgba(74, 124, 110, 0.3)",
      };
    case "paper":
      return {
        background: "#f1e9d8",
        text: "#3a2e22",
        highlight: "rgba(74, 124, 110, 0.3)",
      };
  }
}

function buildReaderContentCss(
  mode: ReaderMode,
  readerBackground: string,
  readerText: string,
  readerHighlight: string,
  lineHeight: number,
  pageMargin: number,
) {
  const lineHeightValue = formatLineHeight(lineHeight);
  const contentInset = pageMargin * 2;
  const contentMaxWidth = readerContentMaxWidth(pageMargin);
  const scrollPadding = scrollReaderPadding(pageMargin);
  const mobilePadding = scrollReaderMobilePadding(pageMargin);
  const mobileContentInset = Math.round(clamp(pageMargin * 1.5, 28, 96));

  return `
    html, body {
      background: ${readerBackground};
      color: ${readerText};
    }

    ${
      mode === "scroll"
        ? `
          body {
            margin: 0 !important;
            width: 100% !important;
            max-width: none !important;
            padding: ${scrollPadding.top}px 0 ${scrollPadding.bottom}px !important;
            box-sizing: border-box;
            font-family: "Source Serif 4", "Noto Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif;
            font-size: 19px;
            line-height: ${lineHeightValue} !important;
            word-break: break-word;
            overflow-wrap: anywhere;
          }

          body > :not(script):not(style):not(link) {
            width: min(calc(100% - ${contentInset}px), ${contentMaxWidth}px) !important;
            max-width: ${contentMaxWidth}px !important;
            margin-left: auto !important;
            margin-right: auto !important;
            box-sizing: border-box;
            float: none !important;
            clear: both;
          }
        `
        : `
          /*
           * Paginated mode: EPUB.js controls body layout properties
           * (width, height, margin, padding, overflow, column-*)
           * via inline styles in contents.columns().
           * We MUST NOT use !important here — it would override
           * EPUB.js inline styles and break column pagination.
           *
           * For page margins: max-width on body children uses
           * column-relative percentages (100% = column width),
           * so calc(100% - 48px) gives comfortable side padding
           * matching the scroll-mode reading width.
           */
          body {
            font-family: "Source Serif 4", "Noto Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif;
            font-size: 19px;
            line-height: ${lineHeightValue} !important;
            word-break: break-word;
            overflow-wrap: anywhere;
          }

          body > :not(script):not(style):not(link) {
            max-width: min(calc(100% - ${contentInset}px), ${contentMaxWidth}px);
            margin-left: auto;
            margin-right: auto;
            box-sizing: border-box;
          }

          body > img,
          body > svg,
          body > video,
          body > canvas {
            display: block;
            max-width: 100%;
          }
        `
    }

    h1, h2, h3, h4, h5, h6 {
      color: ${readerText};
    }

    body p,
    body li,
    body dd,
    body dt,
    body blockquote,
    body div,
    body section,
    body article {
      line-height: ${lineHeightValue} !important;
    }

    h2 {
      margin: 0 0 28px;
      font-family: "Inter", sans-serif;
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      opacity: 0.5;
    }

    p { margin: 0 0 22px; }
    img { max-width: 100%; height: auto; }
    a { color: ${readerText}; }
    ::selection { background: ${readerHighlight}; }

    ${
      mode === "scroll"
        ? `
          @media (max-width: 700px) {
            body {
              width: 100% !important;
              padding: ${mobilePadding.top}px 0 ${mobilePadding.bottom}px !important;
            }

            body > :not(script):not(style):not(link) {
              width: calc(100% - ${mobileContentInset}px) !important;
            }
          }
        `
        : ""
    }
  `;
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

function decodeHref(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function normalizeChapterHref(value: string | null | undefined) {
  return decodeHref(value ?? "")
    .replace(/\\/g, "/")
    .split("#")[0]
    .split("?")[0]
    .replace(/^\/+/, "")
    .trim();
}

function buildHrefCandidates(value: string | null | undefined) {
  const normalizedHref = normalizeChapterHref(value);
  if (!normalizedHref) {
    return [] as string[];
  }

  const candidates = new Set<string>([normalizedHref]);
  let current = normalizedHref;

  while (current.includes("/")) {
    current = current.slice(current.indexOf("/") + 1);
    if (current) {
      candidates.add(current);
    }
  }

  return Array.from(candidates);
}

function findChapterByHref(
  chapters: ChapterMeta[],
  href: string | null | undefined,
) {
  const candidates = buildHrefCandidates(href);
  if (candidates.length === 0) {
    return null;
  }

  return (
    chapters.find((chapter) => {
      const chapterCandidates = buildHrefCandidates(chapter.href);
      return candidates.some((candidate) =>
        chapterCandidates.some(
          (chapterCandidate) =>
            chapterCandidate === candidate ||
            chapterCandidate.endsWith(candidate) ||
            candidate.endsWith(chapterCandidate),
        ),
      );
    }) ?? null
  );
}

function buildChapterDisplayTargets(chapter: ChapterMeta | null | undefined) {
  if (!chapter) {
    return [] as Array<string | number>;
  }

  return [chapter.orderIndex, ...buildHrefCandidates(chapter.href)];
}

function findAdjacentChapter(
  chapters: ChapterMeta[],
  currentChapterIndex: number | null,
  direction: "prev" | "next",
) {
  if (currentChapterIndex === null) {
    return null;
  }

  const sortedChapters = [...chapters].sort(
    (left, right) => left.orderIndex - right.orderIndex,
  );
  const currentPosition = sortedChapters.findIndex(
    (chapter) => chapter.orderIndex === currentChapterIndex,
  );

  if (currentPosition === -1) {
    return null;
  }

  return (
    sortedChapters[currentPosition + (direction === "next" ? 1 : -1)] ?? null
  );
}

function uniqueDisplayTargets(
  targets: Array<string | number | null | undefined>,
) {
  const seen = new Set<string>();
  const result: Array<string | number> = [];

  for (const target of targets) {
    if (target === null || target === undefined || target === "") {
      continue;
    }

    const key = `${typeof target}:${String(target)}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(target);
  }

  return result;
}

function resolveLocationStart(location: unknown): LocationStart | null {
  if (typeof location !== "object" || location === null) {
    return null;
  }

  const point =
    "start" in location
      ? (
          location as {
            start?: {
              cfi?: string;
              href?: string;
              index?: number;
              percentage?: number;
              displayed?: { page?: number; total?: number };
            };
          }
        ).start
      : (location as {
          cfi?: string;
          href?: string;
          index?: number;
          percentage?: number;
          displayed?: { page?: number; total?: number };
        });

  if (
    !point ||
    typeof point.cfi !== "string" ||
    typeof point.href !== "string"
  ) {
    return null;
  }

  return {
    cfi: point.cfi,
    href: point.href,
    index: Number(point.index ?? -1),
    percentage: typeof point.percentage === "number" ? point.percentage : null,
    displayed:
      typeof point.displayed?.page === "number" &&
      typeof point.displayed?.total === "number"
        ? {
            page: point.displayed.page,
            total: point.displayed.total,
          }
        : null,
  };
}

function resolveChapterFromLocation(
  chapters: ChapterMeta[],
  location: { href: string; index: number } | null,
) {
  if (!location) {
    return null;
  }

  const matchedByHref = findChapterByHref(chapters, location.href);
  if (matchedByHref) {
    return matchedByHref;
  }

  if (Number.isFinite(location.index)) {
    return (
      chapters.find((chapter) => chapter.orderIndex === location.index) ?? null
    );
  }

  return null;
}

function getFrameRect(contents: EpubContents) {
  const frameElement = contents.window.frameElement;
  return frameElement instanceof Element
    ? frameElement.getBoundingClientRect()
    : null;
}

function toOverlayRect(
  contents: EpubContents,
  rect: DOMRect,
  overlayContainer: HTMLElement,
): ReaderOverlayRect | null {
  const overlayRect = overlayContainer.getBoundingClientRect();
  const frameRect = getFrameRect(contents);
  const baseLeft = frameRect ? frameRect.left : 0;
  const baseTop = frameRect ? frameRect.top : 0;

  return {
    left: rect.left + baseLeft - overlayRect.left,
    top: rect.top + baseTop - overlayRect.top,
    width: rect.width,
    height: rect.height,
  };
}

function buildWordTarget(
  contents: EpubContents,
  overlayContainer: HTMLElement,
  point: { node: Text; offset: number; clientX: number; clientY: number },
  sourceChapterId: number | null,
) {
  const wordRange = resolveWordRange(
    point.node.textContent ?? "",
    point.offset,
  );
  if (!wordRange) {
    return null;
  }

  const range = contents.document.createRange();
  range.setStart(point.node, wordRange.start);
  range.setEnd(point.node, wordRange.end);

  const contentRect = range.getBoundingClientRect();
  const hitTolerance = 2;
  if (
    contentRect.width <= 0 ||
    contentRect.height <= 0 ||
    point.clientX < contentRect.left - hitTolerance ||
    point.clientX > contentRect.right + hitTolerance ||
    point.clientY < contentRect.top - hitTolerance ||
    point.clientY > contentRect.bottom + hitTolerance
  ) {
    return null;
  }

  const rect = toOverlayRect(contents, contentRect, overlayContainer);
  if (!rect) {
    return null;
  }

  return {
    word: wordRange.normalizedWord,
    cfi: contents.cfiFromRange(range),
    rect,
    contextSentence: extractContextSentence(point.node),
    sourceChapterId,
  } satisfies HoverWordTarget;
}

function selectionPopupPosition(
  rect: ReaderOverlayRect,
  containerWidth: number,
) {
  const popupWidth = 140;
  return {
    left: clamp(
      rect.left + rect.width / 2 - popupWidth / 2,
      8,
      Math.max(8, containerWidth - popupWidth - 8),
    ),
    top: rect.top - 44,
  };
}

function waitForRenderableContent(rendition: EpubRendition, timeoutMs = 4000) {
  const startedAt = Date.now();

  return new Promise<void>((resolve, reject) => {
    const check = () => {
      const activeContents = rendition.getContents?.();
      const contentList = activeContents
        ? Array.isArray(activeContents)
          ? activeContents
          : [activeContents]
        : [];
      const hasContent = contentList.some((contents) => {
        const body = contents.document.body;
        return Boolean(
          body &&
          (body.childElementCount > 0 ||
            body.textContent?.trim() ||
            body.querySelector("img, svg, video, audio, canvas")),
        );
      });

      if (hasContent) {
        resolve();
        return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        reject(new Error("章节已打开，但没有检测到可渲染内容。"));
        return;
      }

      window.setTimeout(check, 50);
    };

    check();
  });
}

export function ReaderPage() {
  const selectedBookId = useUiStore((state) => state.selectedBookId);
  const readerFontSize = useUiStore((state) => state.readerFontSize);
  const readerLineHeight = useUiStore((state) => state.readerLineHeight);
  const readerPageMargin = useUiStore((state) => state.readerPageMargin);
  const readingTheme = useUiStore((state) => state.readingTheme);
  const openSidebar = useUiStore((state) => state.openSidebar);
  const sidebarSelection = useUiStore((state) => state.sidebarSelection);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const renditionRef = useRef<EpubRendition | null>(null);
  const bookRef = useRef<EpubBook | null>(null);
  const chromeTimerRef = useRef<number | null>(null);
  const pageTurnTimerRef = useRef<number | null>(null);
  const pageTurnAnimationFrameRef = useRef<number | null>(null);
  const paginatedWheelHandlerRef = useRef<(event: WheelEvent) => void>(
    () => {},
  );
  const wheelDeltaRef = useRef(0);
  const lastWheelTurnAtRef = useRef(0);
  const lookupCacheRef = useRef(new Map<string, DictEntry | null>());
  const hoveredCfiRef = useRef<string | null>(null);
  const selectedCfiRef = useRef<string | null>(null);
  const readerSessionIdRef = useRef(0);
  const navigationRequestIdRef = useRef(0);
  const renditionReadyRef = useRef(false);
  const lastRenditionSizeRef = useRef({ width: 0, height: 0 });
  const currentChapterIndexRef = useRef<number | null>(null);
  const chapterSidebarOpenRef = useRef(false);
  const stylePopoverOpenRef = useRef(false);
  const readerFontSizeRef = useRef(readerFontSize);
  const readerLineHeightRef = useRef(readerLineHeight);
  const readerPageMarginRef = useRef(readerPageMargin);
  const readingThemeRef = useRef(readingTheme);
  const restoreTargetRef = useRef<string | number | null>(null);
  const [bookDetail, setBookDetail] = useState<BookDetail | null>(null);
  const [currentChapterIndex, setCurrentChapterIndex] = useState<number | null>(
    null,
  );
  const [chapterSidebarOpen, setChapterSidebarOpen] = useState(false);
  const [stylePopoverOpen, setStylePopoverOpen] = useState(false);
  const [readingMode, setReadingMode] = useState<ReaderMode>("scroll");
  const [pageAnimation, setPageAnimation] =
    useState<PageTurnAnimation>("slide");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [readingProgress, setReadingProgress] = useState(0);
  const [pageState, setPageState] = useState({ page: 1, total: 1 });
  const [pageTurnClassName, setPageTurnClassName] = useState<string | null>(
    null,
  );
  const [pageTurnPending, setPageTurnPending] = useState(false);
  const [selectionPopup, setSelectionPopup] =
    useState<SelectionPopupState | null>(null);
  const [navigating, setNavigating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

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

  const previousChapter = useMemo(
    () =>
      bookDetail
        ? findAdjacentChapter(bookDetail.chapters, currentChapterIndex, "prev")
        : null,
    [bookDetail, currentChapterIndex],
  );
  const nextChapter = useMemo(
    () =>
      bookDetail
        ? findAdjacentChapter(bookDetail.chapters, currentChapterIndex, "next")
        : null,
    [bookDetail, currentChapterIndex],
  );

  const progressPercent = Math.max(0, Math.min(1, readingProgress));
  const bottomProgressPercent =
    readingMode === "paginated" && pageState.total > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((pageState.page / pageState.total) * 100)),
        )
      : Math.round(progressPercent * 100);
  const bottomLabel =
    readingMode === "paginated"
      ? `第 ${pageState.page} 页 · 共 ${pageState.total} 页`
      : `第 ${activeChapter ? activeChapter.orderIndex + 1 : 1} 章 · 共 ${bookDetail?.chapters.length ?? 0} 章`;

  useEffect(() => {
    readerFontSizeRef.current = readerFontSize;
    readerLineHeightRef.current = readerLineHeight;
    readerPageMarginRef.current = readerPageMargin;
    readingThemeRef.current = readingTheme;

    if (!renditionRef.current) {
      return;
    }

    const colors = getReaderThemeColors(readingTheme);

    renditionRef.current.themes.default(
      buildReaderTheme(
        readingMode,
        colors.background,
        colors.text,
        readerLineHeight,
        readerPageMargin,
      ),
    );
    renditionRef.current.themes.fontSize(`${readerFontSize}px`);

    const activeContents = renditionRef.current.getContents?.();
    const contentList = activeContents
      ? Array.isArray(activeContents)
        ? activeContents
        : [activeContents]
      : [];
    contentList.forEach(
      (contents) =>
        void contents.addStylesheetCss(
          buildReaderContentCss(
            readingMode,
            colors.background,
            colors.text,
            colors.highlight,
            readerLineHeight,
            readerPageMargin,
          ),
          "reader-theme",
        ),
    );

    if (renditionReadyRef.current) {
      const { width, height } = lastRenditionSizeRef.current;
      if (width > 0 && height > 0) {
        window.requestAnimationFrame(() => {
          renditionRef.current?.resize?.(width, height);
        });
      }
    }

    logger.debug("readerTheme.updated", {
      readerFontSize,
      readerLineHeight,
      readerPageMargin,
      readingMode,
      readingTheme,
    });
  }, [
    readerFontSize,
    readerLineHeight,
    readerPageMargin,
    readingMode,
    readingTheme,
  ]);

  useEffect(() => {
    currentChapterIndexRef.current = currentChapterIndex;
  }, [currentChapterIndex]);

  useEffect(() => {
    chapterSidebarOpenRef.current = chapterSidebarOpen;
  }, [chapterSidebarOpen]);

  useEffect(() => {
    stylePopoverOpenRef.current = stylePopoverOpen;
  }, [stylePopoverOpen]);

  useEffect(() => {
    return () => {
      if (chromeTimerRef.current) {
        window.clearTimeout(chromeTimerRef.current);
      }
      if (pageTurnTimerRef.current) {
        window.clearTimeout(pageTurnTimerRef.current);
      }
      if (pageTurnAnimationFrameRef.current) {
        window.cancelAnimationFrame(pageTurnAnimationFrameRef.current);
        pageTurnAnimationFrameRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (chapterSidebarOpen || stylePopoverOpen) {
      setChromeVisible(true);
    }
  }, [chapterSidebarOpen, stylePopoverOpen]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let resizeTimer = 0;
    const resizeObserver = new ResizeObserver(([entry]) => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const width = Math.round(entry.contentRect.width);
        const height = Math.round(entry.contentRect.height);
        const previousSize = lastRenditionSizeRef.current;
        if (
          renditionReadyRef.current &&
          width > 0 &&
          height > 0 &&
          (width !== previousSize.width || height !== previousSize.height)
        ) {
          lastRenditionSizeRef.current = { width, height };
          renditionRef.current?.resize?.(width, height);
        }
      }, 240);
    });

    resizeObserver.observe(container);
    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver.disconnect();
    };
  }, []);

  const clearHoverHighlight = useCallback(() => {
    if (!hoveredCfiRef.current || !renditionRef.current) {
      return;
    }

    renditionRef.current.annotations.remove(hoveredCfiRef.current, "highlight");
    hoveredCfiRef.current = null;
  }, []);

  const clearSelectedHighlight = useCallback(() => {
    if (!selectedCfiRef.current || !renditionRef.current) {
      selectedCfiRef.current = null;
      return;
    }

    renditionRef.current.annotations.remove(
      selectedCfiRef.current,
      "highlight",
    );
    selectedCfiRef.current = null;
  }, []);

  const resetTransientOverlays = useCallback(() => {
    clearHoverHighlight();
    setSelectionPopup(null);
  }, [clearHoverHighlight]);

  const wakeReaderChrome = useCallback(() => {
    setChromeVisible(true);

    if (chromeTimerRef.current) {
      window.clearTimeout(chromeTimerRef.current);
    }

    chromeTimerRef.current = window.setTimeout(() => {
      if (!chapterSidebarOpenRef.current && !stylePopoverOpenRef.current) {
        setChromeVisible(false);
      }
    }, 2200);
  }, []);

  const triggerPageTurnAnimation = useCallback(
    (direction: "prev" | "next") => {
      if (pageTurnTimerRef.current) {
        window.clearTimeout(pageTurnTimerRef.current);
      }
      if (pageTurnAnimationFrameRef.current) {
        window.cancelAnimationFrame(pageTurnAnimationFrameRef.current);
        pageTurnAnimationFrameRef.current = null;
      }

      if (pageAnimation === "none") {
        setPageTurnClassName(null);
        return;
      }

      const nextClassName = `reader-anim-${pageAnimation}-${direction}`;
      setPageTurnClassName(null);
      pageTurnAnimationFrameRef.current = window.requestAnimationFrame(() => {
        pageTurnAnimationFrameRef.current = window.requestAnimationFrame(() => {
          pageTurnAnimationFrameRef.current = null;
          setPageTurnClassName(nextClassName);
          pageTurnTimerRef.current = window.setTimeout(() => {
            setPageTurnClassName(null);
          }, pageTurnAnimationDurationMs);
        });
      });
    },
    [pageAnimation],
  );

  const lookupWordCached = useCallback(
    async (word: string, language: string) => {
      if (lookupCacheRef.current.has(word)) {
        return lookupCacheRef.current.get(word) ?? null;
      }

      const entry = await lookupWord({ word, language });
      lookupCacheRef.current.set(word, entry);
      return entry;
    },
    [],
  );

  const openSidebarForWord = useCallback(
    async (target: HoverWordTarget, detail: BookDetail) => {
      resetTransientOverlays();

      try {
        const entry = await lookupWordCached(target.word, detail.language);
        openSidebar({
          word: target.word,
          entry: entry ?? buildFallbackDictEntry(target.word),
          contextSentence: target.contextSentence,
          sourceBookId: detail.id,
          sourceChapterId: target.sourceChapterId,
        });
      } catch (error) {
        const appError = error as AppError;
        logger.error("word.lookupFailed", {
          bookId: detail.id,
          word: target.word,
          code: appError.code,
          message: appError.message,
        });
        await showMessageDialog(toUserMessage(appError.code), "error");
      }
    },
    [lookupWordCached, openSidebar, resetTransientOverlays],
  );

  useEffect(() => {
    if (!sidebarSelection) {
      clearSelectedHighlight();
    }
  }, [clearSelectedHighlight, sidebarSelection]);

  useEffect(() => {
    let cancelled = false;
    const sessionId = readerSessionIdRef.current + 1;
    readerSessionIdRef.current = sessionId;
    let sessionBook: EpubBook | null = null;
    let sessionRendition: EpubRendition | null = null;

    const isStale = () => cancelled || readerSessionIdRef.current !== sessionId;

    const disposeSession = () => {
      sessionRendition?.destroy();
      sessionBook?.destroy();
      if (renditionRef.current === sessionRendition) {
        renditionRef.current = null;
      }
      if (bookRef.current === sessionBook) {
        bookRef.current = null;
      }
      sessionRendition = null;
      sessionBook = null;
    };

    async function loadReader() {
      if (!selectedBookId) {
        logger.info("loadReader.reset");
        renditionRef.current = null;
        bookRef.current = null;
        setBookDetail(null);
        setCurrentChapterIndex(null);
        setChapterSidebarOpen(false);
        setStylePopoverOpen(false);
        setLoading(false);
        setErrorMessage(null);
        setReadingProgress(0);
        setPageState({ page: 1, total: 1 });
        setPageTurnClassName(null);
        setPageTurnPending(false);
        setChromeVisible(true);
        resetTransientOverlays();
        clearSelectedHighlight();
        return;
      }

      if (!containerRef.current) {
        logger.debug("loadReader.skipped", { reason: "container-not-ready" });
        return;
      }

      logger.info("loadReader.start", {
        readingMode,
        selectedBookId,
      });
      renditionReadyRef.current = false;
      lastRenditionSizeRef.current = { width: 0, height: 0 };
      setLoading(true);
      setErrorMessage(null);
      setBookDetail(null);
      setCurrentChapterIndex(null);
      setChapterSidebarOpen(false);
      setStylePopoverOpen(false);
      setReadingProgress(0);
      setPageState({ page: 1, total: 1 });
      setPageTurnClassName(null);
      setPageTurnPending(false);
      setChromeVisible(true);
      setNavigating(false);
      navigationRequestIdRef.current += 1;
      resetTransientOverlays();
      clearSelectedHighlight();
      lookupCacheRef.current.clear();

      renditionRef.current = null;
      bookRef.current = null;
      containerRef.current.innerHTML = "";

      try {
        const [detail, fileBytes] = await Promise.all([
          getBookDetail(selectedBookId),
          getBookFileBytes(selectedBookId),
        ]);

        if (isStale() || !containerRef.current) {
          return;
        }

        setBookDetail(detail);
        logger.info("loadReader.bookLoaded", {
          bookId: detail.id,
          bytes: fileBytes.length,
          chapters: detail.chapters.length,
          readingMode,
          title: detail.title,
        });

        const epubBuffer = Uint8Array.from(fileBytes).buffer;
        const epubBook = await createEpubBook(epubBuffer);
        sessionBook = epubBook;
        if (isStale()) {
          epubBook.destroy();
          sessionBook = null;
          return;
        }
        await epubBook.ready;
        if (isStale() || !containerRef.current) {
          disposeSession();
          return;
        }

        const rendition = epubBook.renderTo(containerRef.current, {
          width: "100%",
          height: "100%",
          ...(readingMode === "scroll"
            ? {
                flow: "scrolled-doc",
                manager: "default",
              }
            : {
                flow: "paginated",
                spread: "none",
                gap: 48,
              }),
        });
        lastRenditionSizeRef.current = {
          width: Math.round(containerRef.current.clientWidth),
          height: Math.round(containerRef.current.clientHeight),
        };
        sessionRendition = rendition;
        if (isStale()) {
          disposeSession();
          return;
        }
        renditionRef.current = rendition;
        bookRef.current = epubBook;

        const themeColors = getReaderThemeColors(readingThemeRef.current);

        function applyContentStyling(contents: EpubContents) {
          void contents.addStylesheetCss(
            buildReaderContentCss(
              readingMode,
              themeColors.background,
              themeColors.text,
              themeColors.highlight,
              readerLineHeightRef.current,
              readerPageMarginRef.current,
            ),
            "reader-theme",
          );
        }

        function applyLocationState(locationStart: LocationStart | null) {
          if (!locationStart || isStale()) {
            return;
          }

          const chapter = resolveChapterFromLocation(
            detail.chapters,
            locationStart,
          );
          if (chapter) {
            setCurrentChapterIndex(chapter.orderIndex);
          }

          if (
            locationStart.percentage !== null &&
            locationStart.percentage !== undefined
          ) {
            setReadingProgress(locationStart.percentage);
          }

          if (locationStart.displayed) {
            setPageState({
              page: locationStart.displayed.page,
              total: locationStart.displayed.total,
            });
          } else {
            setPageState({ page: 1, total: 1 });
          }
        }

        async function syncCurrentLocation() {
          const location = rendition.currentLocation
            ? await rendition.currentLocation()
            : null;
          applyLocationState(resolveLocationStart(location));
        }

        rendition.hooks.content.register((contents: EpubContents) => {
          if (isStale()) {
            return;
          }
          applyContentStyling(contents);

          const handleMouseMove = (event: MouseEvent) => {
            if (isStale()) {
              return;
            }
            wakeReaderChrome();

            if (!overlayRef.current) {
              return;
            }

            const sourceChapterId =
              detail.chapters.find(
                (chapter) =>
                  chapter.orderIndex === currentChapterIndexRef.current,
              )?.id ??
              detail.chapters[0]?.id ??
              null;
            const point = textPointFromMouse(
              contents.document,
              event.clientX,
              event.clientY,
            );
            if (!point) {
              clearHoverHighlight();
              return;
            }

            const target = buildWordTarget(
              contents,
              overlayRef.current,
              point,
              sourceChapterId,
            );
            if (!target) {
              clearHoverHighlight();
              return;
            }

            if (selectedCfiRef.current === target.cfi) {
              clearHoverHighlight();
              return;
            }

            if (hoveredCfiRef.current === target.cfi) {
              return;
            }

            clearHoverHighlight();
            hoveredCfiRef.current = target.cfi;
            rendition.annotations.highlight(
              target.cfi,
              { source: "hover" },
              undefined,
              "reader-hover-highlight",
              hoverHighlightStyles,
            );
          };

          const handleMouseLeave = () => {
            clearHoverHighlight();
          };

          const handleMouseUp = () => {
            wakeReaderChrome();

            if (!overlayRef.current) {
              return;
            }

            const selection = contents.window.getSelection();
            const text = selection?.toString().trim() ?? "";
            if (!text || text.length < 2 || !selection?.rangeCount) {
              setSelectionPopup(null);
              return;
            }

            const range = selection.getRangeAt(0);
            const rect = toOverlayRect(
              contents,
              range.getBoundingClientRect(),
              overlayRef.current,
            );
            if (!rect) {
              setSelectionPopup(null);
              return;
            }

            const position = selectionPopupPosition(
              rect,
              overlayRef.current.clientWidth,
            );
            setSelectionPopup({
              visible: true,
              text,
              left: position.left,
              top: position.top,
            });
          };

          const handleClick = (event: MouseEvent) => {
            if (isStale()) {
              return;
            }
            wakeReaderChrome();
            const selection = contents.window.getSelection();
            if (selection && !selection.isCollapsed) {
              return;
            }
            const sourceChapterId =
              detail.chapters.find(
                (chapter) =>
                  chapter.orderIndex === currentChapterIndexRef.current,
              )?.id ??
              detail.chapters[0]?.id ??
              null;
            if (!overlayRef.current) {
              return;
            }

            const point = textPointFromMouse(
              contents.document,
              event.clientX,
              event.clientY,
            );
            if (!point) {
              return;
            }

            const target = buildWordTarget(
              contents,
              overlayRef.current,
              point,
              sourceChapterId,
            );
            if (!target) {
              return;
            }

            logger.debug("word.click", {
              bookId: detail.id,
              word: target.word,
            });
            clearHoverHighlight();
            clearSelectedHighlight();
            selectedCfiRef.current = target.cfi;
            rendition.annotations.highlight(
              target.cfi,
              { source: "selected" },
              undefined,
              "reader-selected-highlight",
              selectedHighlightStyles,
            );
            void openSidebarForWord(target, detail);
          };

          contents.document.addEventListener("mousemove", handleMouseMove);
          contents.document.addEventListener("mouseleave", handleMouseLeave);
          contents.document.addEventListener("mouseup", handleMouseUp);
          contents.document.addEventListener("click", handleClick);
          contents.document.addEventListener(
            "wheel",
            (event) => paginatedWheelHandlerRef.current(event),
            { passive: false },
          );
          contents.window.addEventListener("scroll", wakeReaderChrome);
        });

        rendition.on("relocated", (location) => {
          if (isStale()) {
            return;
          }
          const currentLocation = resolveLocationStart(
            location as EpubDisplayedLocation,
          );
          if (!currentLocation) {
            return;
          }

          logger.debug("reader.relocated", {
            bookId: detail.id,
            cfi: currentLocation.cfi,
            displayed: currentLocation.displayed,
            href: currentLocation.href,
            index: currentLocation.index,
            percentage: currentLocation.percentage,
          });

          applyLocationState(currentLocation);
          resetTransientOverlays();
          void updateReadingProgress({
            bookId: detail.id,
            cfi: currentLocation.cfi,
            href: currentLocation.href,
          });
        });

        rendition.themes.default(
          buildReaderTheme(
            readingMode,
            themeColors.background,
            themeColors.text,
            readerLineHeightRef.current,
            readerPageMarginRef.current,
          ),
        );
        rendition.themes.fontSize(`${readerFontSizeRef.current}px`);

        const lastHrefChapter = findChapterByHref(
          detail.chapters,
          detail.lastHref,
        );
        const displayAttempts = [
          restoreTargetRef.current
            ? {
                type: "restoreTarget",
                targets: [restoreTargetRef.current],
              }
            : null,
          detail.lastPosition
            ? {
                type: "lastPosition",
                targets: [detail.lastPosition],
              }
            : null,
          detail.lastHref
            ? {
                type: "lastHref",
                targets: uniqueDisplayTargets([
                  ...buildHrefCandidates(detail.lastHref),
                  ...buildChapterDisplayTargets(lastHrefChapter),
                ]),
              }
            : null,
          detail.chapters[0]
            ? {
                type: "firstChapter",
                targets: buildChapterDisplayTargets(detail.chapters[0]),
              }
            : null,
        ].filter(
          (
            item,
          ): item is {
            type:
              "restoreTarget" | "lastPosition" | "lastHref" | "firstChapter";
            targets: Array<string | number>;
          } => Boolean(item),
        );

        if (displayAttempts.length === 0) {
          throw new Error("电子书没有可阅读的章节。");
        }

        let displayed = false;
        let displayError: unknown = null;

        for (const attempt of displayAttempts) {
          for (const target of attempt.targets) {
            try {
              logger.info("loadReader.displayAttempt", {
                attempt: attempt.type,
                bookId: detail.id,
                target,
              });
              await rendition.display(target);
              if (isStale()) {
                return;
              }
              await waitForRenderableContent(rendition);
              if (isStale()) {
                return;
              }
              displayed = true;
              await syncCurrentLocation();
              restoreTargetRef.current = null;
              break;
            } catch (error) {
              displayError = error;
              logger.warn("loadReader.displayAttemptFailed", {
                attempt: attempt.type,
                bookId: detail.id,
                error: resolveReaderErrorMessage(error),
                target,
              });
            }
          }

          if (displayed) {
            break;
          }
        }

        if (!displayed) {
          throw displayError ?? new Error("电子书章节内容加载失败。");
        }

        if (isStale()) {
          return;
        }
        renditionReadyRef.current = true;
        setLoading(false);
        wakeReaderChrome();
        logger.info("loadReader.completed", {
          readingMode,
          selectedBookId,
        });
      } catch (error) {
        if (isStale()) {
          disposeSession();
          return;
        }
        renditionReadyRef.current = false;
        disposeSession();
        const resolvedError = resolveReaderErrorMessage(error);
        logger.error("loadReader.failed", {
          error: resolvedError,
          readingMode,
          selectedBookId,
        });
        setErrorMessage(resolvedError);
        setLoading(false);
      }
    }

    void loadReader();

    return () => {
      cancelled = true;
      renditionReadyRef.current = false;
      navigationRequestIdRef.current += 1;
      if (readerSessionIdRef.current === sessionId) {
        readerSessionIdRef.current += 1;
      }
      disposeSession();
    };
  }, [
    clearHoverHighlight,
    clearSelectedHighlight,
    openSidebarForWord,
    readingMode,
    reloadKey,
    resetTransientOverlays,
    selectedBookId,
    wakeReaderChrome,
  ]);

  const handleChapterChange = useCallback(
    async (chapterId: number) => {
      if (!renditionRef.current || !bookDetail) {
        logger.debug("handleChapterChange.skipped", {
          chapterId,
          reason: !renditionRef.current
            ? "rendition-not-ready"
            : "book-detail-missing",
        });
        return;
      }

      const targetChapter = bookDetail.chapters.find(
        (chapter) => chapter.id === chapterId,
      );
      if (!targetChapter) {
        logger.warn("handleChapterChange.notFound", {
          chapterId,
        });
        return;
      }

      const targets = buildChapterDisplayTargets(targetChapter);
      const rendition = renditionRef.current;
      const sessionId = readerSessionIdRef.current;
      const requestId = navigationRequestIdRef.current + 1;
      navigationRequestIdRef.current = requestId;
      let displayError: unknown = null;

      setNavigating(true);
      resetTransientOverlays();
      clearSelectedHighlight();

      for (const target of targets) {
        try {
          logger.debug("handleChapterChange.displayAttempt", {
            bookId: bookDetail.id,
            chapterId,
            target,
          });
          await rendition.display(target);
          if (
            navigationRequestIdRef.current !== requestId ||
            readerSessionIdRef.current !== sessionId ||
            renditionRef.current !== rendition
          ) {
            return;
          }
          await waitForRenderableContent(rendition);
          if (
            navigationRequestIdRef.current !== requestId ||
            readerSessionIdRef.current !== sessionId ||
            renditionRef.current !== rendition
          ) {
            return;
          }
          setCurrentChapterIndex(targetChapter.orderIndex);
          setChapterSidebarOpen(false);
          setNavigating(false);
          wakeReaderChrome();
          return;
        } catch (error) {
          displayError = error;
          logger.warn("handleChapterChange.displayAttemptFailed", {
            chapterId,
            error: resolveReaderErrorMessage(error),
            target,
          });
        }
      }

      if (navigationRequestIdRef.current !== requestId) {
        return;
      }
      setNavigating(false);
      await showMessageDialog(resolveReaderErrorMessage(displayError), "error");
    },
    [
      bookDetail,
      clearSelectedHighlight,
      resetTransientOverlays,
      wakeReaderChrome,
    ],
  );

  const handleChapterTurn = useCallback(
    async (direction: "prev" | "next") => {
      if (readingMode !== "scroll" || navigating) {
        return;
      }

      const targetChapter =
        direction === "next" ? nextChapter : previousChapter;
      if (!targetChapter) {
        return;
      }

      await handleChapterChange(targetChapter.id);
    },
    [
      handleChapterChange,
      navigating,
      nextChapter,
      previousChapter,
      readingMode,
    ],
  );

  const handlePageTurn = useCallback(
    async (direction: "prev" | "next") => {
      if (readingMode !== "paginated" || !renditionRef.current || navigating) {
        return;
      }

      const rendition = renditionRef.current;
      const navigate = direction === "next" ? rendition.next : rendition.prev;

      if (!navigate) {
        return;
      }

      let displayed = pageState;
      try {
        const currentLocation = rendition.currentLocation
          ? await rendition.currentLocation()
          : null;
        displayed =
          resolveLocationStart(currentLocation)?.displayed ?? displayed;
      } catch {
        displayed = pageState;
      }

      const isChapterStart = displayed.page <= 1;
      const isChapterEnd =
        displayed.total > 0 && displayed.page >= displayed.total;
      const isBoundaryChapterTurn =
        (direction === "prev" && isChapterStart) ||
        (direction === "next" && isChapterEnd);
      const targetChapter =
        direction === "next" ? nextChapter : previousChapter;

      if (isBoundaryChapterTurn && !targetChapter) {
        wakeReaderChrome();
        return;
      }

      try {
        setNavigating(true);
        setPageTurnPending(true);
        setStylePopoverOpen(false);
        resetTransientOverlays();
        clearSelectedHighlight();
        logger.debug("reader.paginatedTurn", {
          direction,
          displayed,
          kind: isBoundaryChapterTurn ? "chapter" : "page",
          targetChapterId: targetChapter?.id ?? null,
        });
        await navigate.call(rendition);
        await waitForRenderableContent(rendition);
        triggerPageTurnAnimation(direction);
        wakeReaderChrome();
      } catch (error) {
        await showMessageDialog(resolveReaderErrorMessage(error), "error");
      } finally {
        setNavigating(false);
        setPageTurnPending(false);
      }
    },
    [
      clearSelectedHighlight,
      navigating,
      nextChapter,
      pageState,
      previousChapter,
      readingMode,
      resetTransientOverlays,
      triggerPageTurnAnimation,
      wakeReaderChrome,
    ],
  );

  const handlePaginatedWheel = useCallback(
    (event: WheelEvent) => {
      if (
        readingMode !== "paginated" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      wakeReaderChrome();

      if (
        loading ||
        navigating ||
        !renditionReadyRef.current ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)
      ) {
        return;
      }

      const pageHeight =
        overlayRef.current?.clientHeight || window.innerHeight || 800;
      const delta = normalizeWheelDelta(event, pageHeight);

      if (Math.sign(delta) !== Math.sign(wheelDeltaRef.current)) {
        wheelDeltaRef.current = 0;
      }
      wheelDeltaRef.current += delta;

      const now = window.performance.now();
      if (
        Math.abs(wheelDeltaRef.current) < 64 ||
        now - lastWheelTurnAtRef.current < 360
      ) {
        return;
      }

      const direction = wheelDeltaRef.current > 0 ? "next" : "prev";
      wheelDeltaRef.current = 0;
      lastWheelTurnAtRef.current = now;
      void handlePageTurn(direction);
    },
    [handlePageTurn, loading, navigating, readingMode, wakeReaderChrome],
  );

  useEffect(() => {
    paginatedWheelHandlerRef.current = handlePaginatedWheel;
  }, [handlePaginatedWheel]);

  useEffect(() => {
    const viewport = overlayRef.current;
    if (!viewport || !selectedBookId) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      paginatedWheelHandlerRef.current(event);
    };

    viewport.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      viewport.removeEventListener("wheel", handleWheel);
    };
  }, [selectedBookId]);

  useEffect(() => {
    if (!selectedBookId) {
      return;
    }

    const SCROLL_STEP = 120;

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key;

      if (readingMode === "paginated") {
        if (key === "ArrowLeft") {
          event.preventDefault();
          void handlePageTurn("prev");
          return;
        }
        if (key === "ArrowRight") {
          event.preventDefault();
          void handlePageTurn("next");
          return;
        }
      }

      if (readingMode === "scroll") {
        if (key === "ArrowLeft") {
          event.preventDefault();
          void handleChapterTurn("prev");
          return;
        }

        if (key === "ArrowRight") {
          event.preventDefault();
          void handleChapterTurn("next");
          return;
        }

        if (key === "ArrowUp" || key === "ArrowDown") {
          event.preventDefault();
          // EPUB.js scroll mode uses the stage container for scrolling,
          // not the iframe window (which expands to full content height).
          const scrollContainer =
            containerRef.current?.querySelector(".epub-container");
          if (scrollContainer) {
            const deltaY = key === "ArrowUp" ? -SCROLL_STEP : SCROLL_STEP;
            scrollContainer.scrollBy(0, deltaY);
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleChapterTurn, handlePageTurn, readingMode, selectedBookId]);

  async function handleReadingModeChange(nextMode: ReaderMode) {
    if (nextMode === readingMode) {
      return;
    }

    try {
      const currentLocation = renditionRef.current?.currentLocation
        ? await renditionRef.current.currentLocation()
        : null;
      const locationStart = resolveLocationStart(currentLocation);
      restoreTargetRef.current =
        locationStart?.cfi ?? locationStart?.href ?? null;
    } catch {
      restoreTargetRef.current = null;
    }

    setStylePopoverOpen(false);
    setReadingMode(nextMode);
    wakeReaderChrome();
  }

  async function handleSelectionTranslate() {
    if (!selectionPopup || !bookDetail) {
      return;
    }

    const normalizedWord = normalizeWord(selectionPopup.text);
    if (
      !normalizedWord ||
      normalizedWord !== selectionPopup.text.toLowerCase().trim()
    ) {
      setSelectionPopup(null);
      await showMessageDialog(
        "当前版本暂未支持整句翻译，可继续点击单词查看离线词典释义。",
      );
      return;
    }

    setSelectionPopup(null);
    try {
      const entry = await lookupWordCached(normalizedWord, bookDetail.language);
      openSidebar({
        word: normalizedWord,
        entry: entry ?? buildSelectionFallbackEntry(selectionPopup.text),
        contextSentence: null,
        sourceBookId: bookDetail.id,
        sourceChapterId: null,
      });
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    }
  }

  if (!selectedBookId) {
    return (
      <section className="h-screen overflow-auto">
        <EmptyState
          illustration={EmptyReaderIllustration}
          title="还没有打开的书"
        />
      </section>
    );
  }

  return (
    <section
      className="flex h-screen w-full max-w-full overflow-hidden"
      onMouseMove={wakeReaderChrome}
    >
      <ReaderChapterSidebar
        currentChapterId={activeChapter?.id ?? null}
        currentProgressLabel={formatPercent(progressPercent)}
        chapters={bookDetail?.chapters ?? []}
        onClose={() => setChapterSidebarOpen(false)}
        onSelect={(chapterId) => void handleChapterChange(chapterId)}
        open={chapterSidebarOpen}
        title=""
      />

      <div className="relative flex min-w-0 max-w-full flex-1 flex-col">
        <ReaderToolbar
          bookTitle={bookDetail?.title ?? "正在加载图书..."}
          chapterSidebarOpen={chapterSidebarOpen}
          chapterTitle={activeChapter?.title ?? "阅读中"}
          hasChapters={(bookDetail?.chapters.length ?? 0) > 0}
          onCloseStylePopover={() => setStylePopoverOpen(false)}
          onSetPageAnimation={setPageAnimation}
          onSetReadingMode={(mode) => void handleReadingModeChange(mode)}
          onToggleChapterSidebar={() =>
            setChapterSidebarOpen((current) => !current)
          }
          onToggleStylePopover={() => {
            setStylePopoverOpen((current) => !current);
            wakeReaderChrome();
          }}
          pageAnimation={pageAnimation}
          readingMode={readingMode}
          stylePopoverOpen={stylePopoverOpen}
          visible={chromeVisible || chapterSidebarOpen || stylePopoverOpen}
        />

        <div
          ref={overlayRef}
          className={cn(
            "reader-surface reader-viewport relative min-h-0 w-full max-w-full flex-1 overflow-hidden",
            readingMode === "paginated" && "is-paginated",
            (readingMode === "paginated" || readingMode === "scroll") &&
              "has-side-nav",
          )}
          style={{
            perspective: readingMode === "paginated" ? 1400 : undefined,
          }}
        >
          {loading || (navigating && !pageTurnPending) ? (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[color:var(--reader-bg)]/88 text-sm text-ui-text-secondary backdrop-blur-[1px]">
              {loading ? "正在解析并加载 EPUB..." : "正在加载章节..."}
            </div>
          ) : null}

          {errorMessage ? (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-[color:var(--reader-bg)] px-6 text-center text-sm text-ui-danger">
              <span>{errorMessage}</span>
              <button
                className="rounded-lg border border-ui-border bg-ui-surface px-4 py-2 text-ui-text-primary transition hover:bg-ui-accent-soft"
                onClick={() => setReloadKey((current) => current + 1)}
              >
                重新加载章节
              </button>
            </div>
          ) : null}

          <div
            aria-busy={loading || navigating}
            className={cn(
              "h-full transition-opacity duration-200",
              (loading || errorMessage) && "opacity-0",
            )}
          >
            <div
              className="reader-stage-frame h-full w-full"
              style={
                readingMode === "paginated"
                  ? { padding: paginatedFramePadding(readerPageMargin) }
                  : undefined
              }
            >
              <div
                className={cn(
                  "reader-epub-host h-full w-full",
                  pageTurnClassName,
                )}
              >
                <div ref={containerRef} className="h-full w-full" />
              </div>
            </div>
          </div>

          {readingMode === "paginated" || readingMode === "scroll" ? (
            <>
              <button
                aria-label={readingMode === "scroll" ? "上一章" : "上一页"}
                className={cn(
                  "reader-page-nav-btn prev",
                  readingMode === "scroll" && !previousChapter && "disabled",
                )}
                disabled={readingMode === "scroll" && !previousChapter}
                onClick={() =>
                  void (readingMode === "scroll"
                    ? handleChapterTurn("prev")
                    : handlePageTurn("prev"))
                }
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                aria-label={readingMode === "scroll" ? "下一章" : "下一页"}
                className={cn(
                  "reader-page-nav-btn next",
                  readingMode === "scroll" && !nextChapter && "disabled",
                )}
                disabled={readingMode === "scroll" && !nextChapter}
                onClick={() =>
                  void (readingMode === "scroll"
                    ? handleChapterTurn("next")
                    : handlePageTurn("next"))
                }
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2} />
              </button>
            </>
          ) : null}

          {selectionPopup ? (
            <button
              className="absolute z-20 flex items-center gap-1.5 rounded-lg bg-ui-text-primary px-3.5 py-[7px] text-[12.5px] font-medium text-white shadow-[0_6px_16px_rgba(0,0,0,0.18)] transition hover:bg-[#1a1917]"
              style={{
                left: selectionPopup.left,
                top: selectionPopup.top,
                opacity: selectionPopup.visible ? 1 : 0,
                pointerEvents: selectionPopup.visible ? "auto" : "none",
                transform: selectionPopup.visible
                  ? "translateY(0) scale(1)"
                  : "translateY(4px) scale(0.95)",
              }}
              onClick={() => void handleSelectionTranslate()}
            >
              <Languages className="h-[13px] w-[13px]" />
              翻译选中内容
            </button>
          ) : null}

          <div
            className={cn(
              "absolute bottom-0 left-0 right-0 z-30 flex items-center gap-3 border-t border-ui-border bg-white/82 px-6 py-2.5 text-[11.5px] text-ui-text-secondary backdrop-blur-md transition duration-300",
              chromeVisible || chapterSidebarOpen || stylePopoverOpen
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-2 opacity-0",
            )}
          >
            <span>{bottomLabel}</span>
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-ui-border">
              <div
                className="h-full rounded-full bg-ui-accent"
                style={{ width: `${bottomProgressPercent}%` }}
              />
            </div>
            <span>{bottomProgressPercent}%</span>
          </div>
        </div>
      </div>

      <TranslationSidebar />
    </section>
  );
}
