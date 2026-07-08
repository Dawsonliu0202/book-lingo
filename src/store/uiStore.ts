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
  onlineTranslateEnabled: "online_translate_enabled",
} as const;

const validThemes = new Set<ReadingTheme>(["day", "night", "eye-care", "paper"]);
const logger = createLogger("uiStore");

function clampFontSize(size: number) {
  return Math.min(28, Math.max(14, size));
}

interface UiState {
  currentPage: AppPage;
  selectedBookId: number | null;
  readingTheme: ReadingTheme;
  readerFontSize: number;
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
  onlineTranslateEnabled: false,
  settingsLoaded: false,
  sidebarSelection: null,
  sidebarPinned: false,
  hydrateSettings: async () => {
    logger.info("hydrateSettings.start");
    const [theme, fontSize, onlineTranslateEnabled] = await Promise.allSettled([
      getSetting({ key: settingKeys.readingTheme }),
      getSetting({ key: settingKeys.readerFontSize }),
      getSetting({ key: settingKeys.onlineTranslateEnabled }),
    ]);

    const themeValue = theme.status === "fulfilled" ? theme.value : null;
    const fontSizeValue = fontSize.status === "fulfilled" ? fontSize.value : null;
    const onlineTranslateValue =
      onlineTranslateEnabled.status === "fulfilled"
        ? onlineTranslateEnabled.value
        : null;
    const nextTheme = validThemes.has(themeValue as ReadingTheme)
      ? (themeValue as ReadingTheme)
      : "day";
    const parsedFontSize = Number(fontSizeValue);

    set({
      readingTheme: nextTheme,
      readerFontSize: Number.isFinite(parsedFontSize)
        ? clampFontSize(parsedFontSize)
        : 19,
      onlineTranslateEnabled: onlineTranslateValue === "true",
      settingsLoaded: true,
    });
    logger.info("hydrateSettings.completed", {
      readingTheme: nextTheme,
      readerFontSize: Number.isFinite(parsedFontSize)
        ? clampFontSize(parsedFontSize)
        : 19,
      onlineTranslateEnabled: onlineTranslateValue === "true",
    });
  },
  setCurrentPage: (page) => {
    logger.info("setCurrentPage", { page });
    set({ currentPage: page });
  },
  openBook: (bookId) =>
    {
      logger.info("openBook", { bookId });
      set({
        currentPage: "reader",
        selectedBookId: bookId,
        sidebarSelection: null,
        sidebarPinned: false,
      });
    },
  clearSelectedBook: () =>
    {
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
