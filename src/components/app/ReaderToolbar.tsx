import { useEffect, useRef } from "react";
import { ChevronLeft, Menu } from "lucide-react";
import { ThemeSwitcher } from "@/components/app/ThemeSwitcher";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/store/uiStore";
import type { PageTurnAnimation, ReaderMode } from "@/types/settings";

interface ReaderToolbarProps {
  bookTitle: string;
  chapterTitle: string;
  hasChapters: boolean;
  chapterSidebarOpen: boolean;
  stylePopoverOpen: boolean;
  readingMode: ReaderMode;
  pageAnimation: PageTurnAnimation;
  visible: boolean;
  onCloseStylePopover: () => void;
  onToggleChapterSidebar: () => void;
  onToggleStylePopover: () => void;
  onSetPageAnimation: (animation: PageTurnAnimation) => void;
  onSetReadingMode: (mode: ReaderMode) => void;
}

const readingModes: Array<{ value: ReaderMode; label: string }> = [
  { value: "scroll", label: "滚动阅读" },
  { value: "paginated", label: "分页阅读" },
];

const animations: Array<{ value: PageTurnAnimation; label: string }> = [
  { value: "none", label: "无" },
  { value: "slide", label: "滑动" },
  { value: "flip", label: "仿真翻页" },
];

export function ReaderToolbar({
  bookTitle,
  chapterTitle,
  hasChapters,
  chapterSidebarOpen,
  stylePopoverOpen,
  readingMode,
  pageAnimation,
  visible,
  onCloseStylePopover,
  onToggleChapterSidebar,
  onToggleStylePopover,
  onSetPageAnimation,
  onSetReadingMode,
}: ReaderToolbarProps) {
  const readingTheme = useUiStore((state) => state.readingTheme);
  const setReadingTheme = useUiStore((state) => state.setReadingTheme);
  const readerFontSize = useUiStore((state) => state.readerFontSize);
  const setReaderFontSize = useUiStore((state) => state.setReaderFontSize);
  const readerLineHeight = useUiStore((state) => state.readerLineHeight);
  const setReaderLineHeight = useUiStore((state) => state.setReaderLineHeight);
  const readerPageMargin = useUiStore((state) => state.readerPageMargin);
  const setReaderPageMargin = useUiStore((state) => state.setReaderPageMargin);
  const setCurrentPage = useUiStore((state) => state.setCurrentPage);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!stylePopoverOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!popoverRef.current?.contains(event.target as Node)) {
        onCloseStylePopover();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [onCloseStylePopover, stylePopoverOpen]);

  return (
    <div
      className={cn(
        "absolute left-0 right-0 top-0 z-30 flex items-center gap-3 border-b border-ui-border bg-white/82 px-6 py-[14px] text-[13px] backdrop-blur-md transition duration-300",
        visible
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-2 opacity-0",
      )}
    >
      <button
        aria-label="目录"
        className={cn(
          "flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-[7px] border border-ui-border bg-ui-bg text-ui-text-secondary transition",
          hasChapters
            ? chapterSidebarOpen
              ? "border-transparent bg-ui-accent-soft text-ui-accent"
              : "hover:border-transparent hover:bg-ui-accent-soft hover:text-ui-accent"
            : "cursor-not-allowed opacity-45",
        )}
        disabled={!hasChapters}
        onClick={onToggleChapterSidebar}
      >
        <Menu className="h-4 w-4" strokeWidth={1.8} />
      </button>

      <button
        className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-ui-text-secondary transition hover:bg-ui-accent-soft hover:text-ui-accent"
        onClick={() => setCurrentPage("shelf")}
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2} />
        书架
      </button>

      <div className="min-w-0 flex-1 text-ui-text-secondary">
        <span className="truncate">
          <b className="font-semibold text-ui-text-primary">{bookTitle}</b>
          {" · "}
          {chapterTitle}
        </span>
      </div>

      <div ref={popoverRef} className="relative">
        <button
          aria-label="样式设置"
          className={cn(
            "flex h-[30px] w-[30px] items-center justify-center rounded-[7px] border border-ui-border bg-ui-bg text-ui-text-secondary transition",
            stylePopoverOpen
              ? "border-transparent bg-ui-accent-soft text-ui-accent"
              : "hover:border-transparent hover:bg-ui-accent-soft hover:text-ui-accent",
          )}
          onClick={onToggleStylePopover}
        >
          <span className="font-reading text-[13px] font-bold leading-none">
            Aa
          </span>
        </button>

        <div
          className={cn(
            "reader-style-popover absolute right-0 top-[calc(100%+8px)] max-h-[calc(100vh-88px)] w-[290px] overflow-y-auto rounded-[10px] border border-ui-border bg-ui-surface p-4 shadow-[0_10px_30px_rgba(0,0,0,0.14)]",
            stylePopoverOpen && "reader-style-popover-open",
          )}
        >
          <section className="mb-4">
            <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ui-text-secondary">
              阅读主题
            </p>
            <ThemeSwitcher
              className="w-full justify-between"
              currentTheme={readingTheme}
              onThemeChange={setReadingTheme}
            />
          </section>

          <section className="mb-4">
            <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ui-text-secondary">
              字号
            </p>
            <div className="flex w-full items-center overflow-hidden rounded-lg border border-ui-border bg-ui-bg">
              <button
                className="flex h-[26px] flex-1 items-center justify-center text-xs text-ui-text-secondary transition hover:bg-ui-accent-soft hover:text-ui-accent"
                onClick={() => setReaderFontSize(readerFontSize - 1)}
              >
                A-
              </button>
              <span className="flex h-[26px] w-[48px] items-center justify-center border-x border-ui-border font-mono text-[11.5px] text-ui-text-secondary">
                {readerFontSize}px
              </span>
              <button
                className="flex h-[26px] flex-1 items-center justify-center text-xs text-ui-text-secondary transition hover:bg-ui-accent-soft hover:text-ui-accent"
                onClick={() => setReaderFontSize(readerFontSize + 1)}
              >
                A+
              </button>
            </div>
          </section>

          <section className="mb-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ui-text-secondary">
                行距
              </p>
              <span className="font-mono text-[11.5px] text-ui-text-secondary">
                {readerLineHeight.toFixed(1)}
              </span>
            </div>
            <input
              className="h-1.5 w-full cursor-pointer accent-ui-accent"
              max={2.4}
              min={1.5}
              step={0.1}
              type="range"
              value={readerLineHeight}
              onChange={(event) =>
                setReaderLineHeight(Number(event.currentTarget.value))
              }
            />
          </section>

          <section className="mb-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ui-text-secondary">
                页边距
              </p>
              <span className="font-mono text-[11.5px] text-ui-text-secondary">
                {readerPageMargin}px
              </span>
            </div>
            <input
              className="h-1.5 w-full cursor-pointer accent-ui-accent"
              max={72}
              min={12}
              step={4}
              type="range"
              value={readerPageMargin}
              onChange={(event) =>
                setReaderPageMargin(Number(event.currentTarget.value))
              }
            />
          </section>

          <section className="mb-4">
            <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ui-text-secondary">
              阅读模式
            </p>
            <div className="flex gap-0.5 rounded-lg border border-ui-border bg-ui-bg p-0.5">
              {readingModes.map((mode) => (
                <button
                  key={mode.value}
                  className={cn(
                    "flex-1 rounded-md px-1 py-[7px] text-xs text-ui-text-secondary transition",
                    readingMode === mode.value
                      ? "bg-ui-surface font-semibold text-ui-accent shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                      : "hover:text-ui-text-primary",
                  )}
                  onClick={() => onSetReadingMode(mode.value)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </section>

          <section
            className={cn(
              readingMode === "scroll" && "pointer-events-none opacity-40",
            )}
          >
            <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ui-text-secondary">
              翻页动画
            </p>
            <div className="flex gap-0.5 rounded-lg border border-ui-border bg-ui-bg p-0.5">
              {animations.map((animation) => (
                <button
                  key={animation.value}
                  className={cn(
                    "flex-1 rounded-md px-1 py-[7px] text-xs text-ui-text-secondary transition",
                    pageAnimation === animation.value
                      ? "bg-ui-surface font-semibold text-ui-accent shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                      : "hover:text-ui-text-primary",
                  )}
                  onClick={() => onSetPageAnimation(animation.value)}
                >
                  {animation.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
