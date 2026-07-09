import { create } from "zustand";
import { createLogger } from "@/lib/logger";
import { getSetting, setSetting } from "@/lib/tauriApi";
import type { DictEntry } from "@/types/dict";
import type { ReadingTheme } from "@/types/settings";

export type AppPage = "shelf" | "reader" | "vocab" | "review" | "settings";

export interface ReaderSelection {
  word: string;
  entry: DictEntry;
  contextSentence: string | null;
  sourceBookId: number | null;
  sourceChapterId: number | null;
}

const settingKeys = {
  readingTheme: "reading_theme",
  readerFontSize: "reading_font_size",
  readerLineHeight: "reader_line_height",
  readerPageMargin: "reader_page_margin",
  onlineTranslateEnabled: "online_translate_enabled",
} as const;

const validThemes = new Set<ReadingTheme>([
  "day",
  "night",
  "eye-care",
  "paper",
]);
const logger = createLogger("uiStore");

function clampFontSize(size: number) {
  return Math.min(28, Math.max(14, size));
}

function clampLineHeight(value: number) {
  return Math.round(Math.min(2.4, Math.max(1.5, value)) * 10) / 10;
}

function clampPageMargin(value: number) {
  return Math.round(Math.min(72, Math.max(12, value)));
}

interface UiState {
  currentPage: AppPage;
  selectedBookId: number | null;
  readingTheme: ReadingTheme;
  readerFontSize: number;
  readerLineHeight: number;
  readerPageMargin: number;
  onlineTranslateEnabled: boolean;
  settingsLoaded: boolean;
  sidebarSelection: ReaderSelection | null;
  sidebarPinned: boolean;
  hydrateSettings: () => Promise<void>;
  setCurrentPage: (page: AppPage) => void;
  openBook: (bookId: number) => void;
  clearSelectedBook: () => void;
  setReadingTheme: (theme: ReadingTheme) => void;
  setReaderFontSize: (size: number) => void;
  setReaderLineHeight: (lineHeight: number) => void;
  setReaderPageMargin: (margin: number) => void;
  setOnlineTranslateEnabled: (enabled: boolean) => void;
  openSidebar: (selection: ReaderSelection) => void;
  closeSidebar: () => void;
  setSidebarPinned: (pinned: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  currentPage: "shelf",
  selectedBookId: null,
  readingTheme: "day",
  readerFontSize: 19,
  readerLineHeight: 1.9,
  readerPageMargin: 24,
  onlineTranslateEnabled: false,
  settingsLoaded: false,
  sidebarSelection: null,
  sidebarPinned: false,
  hydrateSettings: async () => {
    logger.info("hydrateSettings.start");
    const [theme, fontSize, lineHeight, pageMargin, onlineTranslateEnabled] =
      await Promise.allSettled([
        getSetting({ key: settingKeys.readingTheme }),
        getSetting({ key: settingKeys.readerFontSize }),
        getSetting({ key: settingKeys.readerLineHeight }),
        getSetting({ key: settingKeys.readerPageMargin }),
        getSetting({ key: settingKeys.onlineTranslateEnabled }),
      ]);

    const themeValue = theme.status === "fulfilled" ? theme.value : null;
    const fontSizeValue =
      fontSize.status === "fulfilled" ? fontSize.value : null;
    const lineHeightValue =
      lineHeight.status === "fulfilled" ? lineHeight.value : null;
    const pageMarginValue =
      pageMargin.status === "fulfilled" ? pageMargin.value : null;
    const onlineTranslateValue =
      onlineTranslateEnabled.status === "fulfilled"
        ? onlineTranslateEnabled.value
        : null;
    const nextTheme = validThemes.has(themeValue as ReadingTheme)
      ? (themeValue as ReadingTheme)
      : "day";
    const parsedFontSize = Number(fontSizeValue);
    const parsedLineHeight = Number(lineHeightValue);
    const parsedPageMargin = Number(pageMarginValue);
    const nextFontSize = Number.isFinite(parsedFontSize)
      ? clampFontSize(parsedFontSize)
      : 19;
    const nextLineHeight = Number.isFinite(parsedLineHeight)
      ? clampLineHeight(parsedLineHeight)
      : 1.9;
    const nextPageMargin = Number.isFinite(parsedPageMargin)
      ? clampPageMargin(parsedPageMargin)
      : 24;

    set({
      readingTheme: nextTheme,
      readerFontSize: nextFontSize,
      readerLineHeight: nextLineHeight,
      readerPageMargin: nextPageMargin,
      onlineTranslateEnabled: onlineTranslateValue === "true",
      settingsLoaded: true,
    });
    logger.info("hydrateSettings.completed", {
      readingTheme: nextTheme,
      readerFontSize: nextFontSize,
      readerLineHeight: nextLineHeight,
      readerPageMargin: nextPageMargin,
      onlineTranslateEnabled: onlineTranslateValue === "true",
    });
  },
  setCurrentPage: (page) => {
    logger.info("setCurrentPage", { page });
    set({ currentPage: page });
  },
  openBook: (bookId) => {
    logger.info("openBook", { bookId });
    set({
      currentPage: "reader",
      selectedBookId: bookId,
      sidebarSelection: null,
      sidebarPinned: false,
    });
  },
  clearSelectedBook: () => {
    logger.info("clearSelectedBook");
    set({
      selectedBookId: null,
      sidebarSelection: null,
      sidebarPinned: false,
    });
  },
  setReadingTheme: (theme) => {
    logger.info("setReadingTheme", { theme });
    set({ readingTheme: theme });
    void setSetting({ key: settingKeys.readingTheme, value: theme });
  },
  setReaderFontSize: (size) => {
    const nextSize = clampFontSize(size);
    logger.info("setReaderFontSize", { requested: size, applied: nextSize });
    set({ readerFontSize: nextSize });
    void setSetting({
      key: settingKeys.readerFontSize,
      value: String(nextSize),
    });
  },
  setReaderLineHeight: (lineHeight) => {
    const nextLineHeight = clampLineHeight(lineHeight);
    logger.info("setReaderLineHeight", {
      requested: lineHeight,
      applied: nextLineHeight,
    });
    set({ readerLineHeight: nextLineHeight });
    void setSetting({
      key: settingKeys.readerLineHeight,
      value: String(nextLineHeight),
    });
  },
  setReaderPageMargin: (margin) => {
    const nextMargin = clampPageMargin(margin);
    logger.info("setReaderPageMargin", {
      requested: margin,
      applied: nextMargin,
    });
    set({ readerPageMargin: nextMargin });
    void setSetting({
      key: settingKeys.readerPageMargin,
      value: String(nextMargin),
    });
  },
  setOnlineTranslateEnabled: (enabled) => {
    logger.info("setOnlineTranslateEnabled", { enabled });
    set({ onlineTranslateEnabled: enabled });
    void setSetting({
      key: settingKeys.onlineTranslateEnabled,
      value: enabled ? "true" : "false",
    });
  },
  openSidebar: (selection) => {
    logger.debug("openSidebar", {
      word: selection.word,
      sourceBookId: selection.sourceBookId,
      sourceChapterId: selection.sourceChapterId,
    });
    set({ sidebarSelection: selection });
  },
  closeSidebar: () =>
    set((state) => {
      if (!state.sidebarPinned) {
        logger.debug("closeSidebar");
      }
      return state.sidebarPinned ? state : { sidebarSelection: null };
    }),
  setSidebarPinned: (pinned) => {
    logger.debug("setSidebarPinned", { pinned });
    set({ sidebarPinned: pinned });
  },
}));
