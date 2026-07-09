import { useEffect, useMemo, useRef } from "react";
import { SidebarNav } from "@/components/app/SidebarNav";
import { VerticalScrollRuler } from "@/components/app/VerticalScrollRuler";
import { initializeLogging, createLogger } from "@/lib/logger";
import { ReaderPage } from "@/pages/Reader/ReaderPage";
import { ReviewPage } from "@/pages/Review/ReviewPage";
import { SettingsPage } from "@/pages/Settings/SettingsPage";
import { ShelfPage } from "@/pages/Shelf/ShelfPage";
import { VocabListPage } from "@/pages/VocabList/VocabListPage";
import { useLibraryStore } from "@/store/libraryStore";
import { useUiStore } from "@/store/uiStore";

const pageMap = {
  shelf: ShelfPage,
  reader: ReaderPage,
  vocab: VocabListPage,
  review: ReviewPage,
  settings: SettingsPage,
} as const;

const logger = createLogger("app");

export default function App() {
  const currentPage = useUiStore((state) => state.currentPage);
  const readingTheme = useUiStore((state) => state.readingTheme);
  const hydrate = useLibraryStore((state) => state.hydrate);
  const hydrateSettings = useUiStore((state) => state.hydrateSettings);
  const mainRef = useRef<HTMLElement | null>(null);

  const ActivePage = useMemo(() => pageMap[currentPage], [currentPage]);

  useEffect(() => {
    void initializeLogging();
    logger.info("bootstrap.start");
    void Promise.allSettled([hydrate(), hydrateSettings()]);
  }, [hydrate, hydrateSettings]);

  useEffect(() => {
    document.documentElement.setAttribute("data-reading-theme", readingTheme);
  }, [readingTheme]);

  return (
    <div className="min-h-screen bg-ui-bg font-ui text-ui-text-primary">
      <div className="flex min-h-screen">
        <SidebarNav />
        <main
          ref={mainRef}
          className="app-scroll-ruler-scope min-w-0 flex-1 overflow-hidden"
        >
          <ActivePage />
          <VerticalScrollRuler rootRef={mainRef} refreshKey={currentPage} />
        </main>
      </div>
    </div>
  );
}
