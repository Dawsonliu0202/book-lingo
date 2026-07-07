import { useEffect, useMemo } from "react";
import { SidebarNav } from "@/components/app/SidebarNav";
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

export default function App() {
  const currentPage = useUiStore((state) => state.currentPage);
  const readingTheme = useUiStore((state) => state.readingTheme);
  const hydrate = useLibraryStore((state) => state.hydrate);
  const hydrateSettings = useUiStore((state) => state.hydrateSettings);

  const ActivePage = useMemo(() => pageMap[currentPage], [currentPage]);

  useEffect(() => {
    void Promise.allSettled([hydrate(), hydrateSettings()]);
  }, [hydrate, hydrateSettings]);

  return (
    <div
      className="min-h-screen bg-ui-bg font-ui text-ui-text-primary"
      data-reading-theme={readingTheme}
    >
      <div className="flex min-h-screen">
        <SidebarNav />
        <main className="min-w-0 flex-1 overflow-hidden">
          <ActivePage />
        </main>
      </div>
    </div>
  );
}
