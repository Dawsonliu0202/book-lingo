import {
  BookOpen,
  Library,
  NotebookTabs,
  RotateCcw,
  Settings,
} from "lucide-react";
import appIconUrl from "@/assets/app-icon.png";
import { cn } from "@/lib/utils";
import { useUiStore, type AppPage } from "@/store/uiStore";

type NavItem = { id: AppPage; label: string; icon: typeof Library };

const primaryNavItems: NavItem[] = [
  { id: "shelf", label: "书架", icon: Library },
  { id: "reader", label: "阅读", icon: BookOpen },
  { id: "vocab", label: "生词", icon: NotebookTabs },
  { id: "review", label: "复习", icon: RotateCcw },
];

const settingsNavItem: NavItem = {
  id: "settings",
  label: "设置",
  icon: Settings,
};

export function SidebarNav() {
  const currentPage = useUiStore((state) => state.currentPage);
  const setCurrentPage = useUiStore((state) => state.setCurrentPage);

  function renderNavButton({ id, label, icon: Icon }: NavItem) {
    return (
      <button
        key={id}
        className={cn(
          "flex h-11 w-11 flex-col items-center justify-center rounded-lg text-ui-text-secondary transition",
          currentPage === id
            ? "bg-ui-accent-soft text-ui-accent"
            : "hover:bg-ui-accent-soft hover:text-ui-accent",
        )}
        title={label}
        onClick={() => setCurrentPage(id)}
      >
        <Icon className="h-5 w-5" />
        <span className="mt-0.5 text-[9px] leading-none">{label}</span>
      </button>
    );
  }

  return (
    <aside className="hidden w-[68px] flex-shrink-0 border-r border-ui-border bg-ui-surface md:flex md:flex-col md:items-center md:px-0 md:py-5">
      <div className="mb-4 flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg">
        <img
          className="h-full w-full object-cover"
          src={appIconUrl}
          alt="BookLingo"
        />
      </div>
      <div className="flex flex-1 flex-col items-center justify-between">
        <div className="flex flex-col items-center gap-2">
          {primaryNavItems.map(renderNavButton)}
        </div>
        {renderNavButton(settingsNavItem)}
      </div>
    </aside>
  );
}
