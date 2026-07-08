import { useState } from "react";
import { Pin, PinOff, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { toUserMessage } from "@/lib/errorMessages";
import { showMessageDialog } from "@/lib/tauriApi";
import { useLibraryStore } from "@/store/libraryStore";
import { useUiStore } from "@/store/uiStore";
import type { AppError } from "@/types/error";

export function TranslationSidebar() {
  const sidebarSelection = useUiStore((state) => state.sidebarSelection);
  const sidebarPinned = useUiStore((state) => state.sidebarPinned);
  const closeSidebar = useUiStore((state) => state.closeSidebar);
  const setSidebarPinned = useUiStore((state) => state.setSidebarPinned);
  const addWordToVocab = useLibraryStore((state) => state.addWordToVocab);
  const [adding, setAdding] = useState(false);

  async function handleAdd() {
    if (!sidebarSelection) {
      return;
    }

    setAdding(true);

    try {
      await addWordToVocab({
        word: sidebarSelection.entry.word,
        language: "en",
        phonetic: sidebarSelection.entry.phonetic ?? undefined,
        definition:
          sidebarSelection.entry.definitionZh ??
          sidebarSelection.entry.definitionEn ??
          sidebarSelection.entry.word,
        contextSentence: sidebarSelection.contextSentence ?? undefined,
        sourceBookId: sidebarSelection.sourceBookId ?? undefined,
        sourceChapterId: sidebarSelection.sourceChapterId ?? undefined,
        tags: sidebarSelection.entry.pos ? [sidebarSelection.entry.pos] : [],
      });

      await showMessageDialog(
        `已将 ${sidebarSelection.entry.word} 加入生词表。`,
      );
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    } finally {
      setAdding(false);
    }
  }

  return (
    <Sheet open={Boolean(sidebarSelection)} onClose={closeSidebar} className="w-[330px]">
      <div className="flex h-full min-h-0 w-[330px] flex-col px-5 py-5">
        {sidebarSelection ? (
          <div className="flex h-full min-h-0 flex-col">
            <div className="mb-5 flex flex-shrink-0 items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ui-text-secondary">
                词汇详情
              </p>
              <button
                aria-label="关闭侧边栏"
                className="flex h-6 w-6 items-center justify-center rounded-md text-ui-text-secondary transition hover:bg-ui-bg"
                onClick={closeSidebar}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="break-words font-reading text-[30px] font-semibold leading-none">
                    {sidebarSelection.entry.word}
                  </h3>
                  <p className="mt-3 font-mono text-sm text-ui-accent">
                    {sidebarSelection.entry.phonetic ?? "暂无音标"}
                  </p>
                  {sidebarSelection.entry.pos ? (
                    <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-ui-text-secondary">
                      {sidebarSelection.entry.pos}
                    </p>
                  ) : null}
                </div>
                <button
                  aria-label={sidebarPinned ? "取消钉住" : "钉住侧边栏"}
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[7px] border border-ui-border text-ui-text-secondary transition hover:bg-ui-bg"
                  onClick={() => setSidebarPinned(!sidebarPinned)}
                >
                  {sidebarPinned ? (
                    <PinOff className="h-4 w-4" />
                  ) : (
                    <Pin className="h-4 w-4" />
                  )}
                </button>
              </div>

              <section className="mt-6 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ui-text-secondary">
                  中文释义
                </p>
                <p className="text-sm leading-7">
                  {sidebarSelection.entry.definitionZh ?? "暂无中文释义"}
                </p>
              </section>

              <section className="mt-5 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ui-text-secondary">
                  英文释义
                </p>
                <p className="text-sm leading-7 text-ui-text-secondary">
                  {sidebarSelection.entry.definitionEn ?? "暂无英文释义"}
                </p>
              </section>

              <section className="mt-5 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ui-text-secondary">
                  词形变化
                </p>
                <p className="rounded-md border border-ui-border bg-ui-bg px-3 py-3 font-mono text-xs text-ui-text-secondary">
                  {sidebarSelection.entry.exchange ?? "暂无词形信息"}
                </p>
              </section>

              {sidebarSelection.contextSentence ? (
                <section className="mt-5 space-y-2 pb-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ui-text-secondary">
                    语境
                  </p>
                  <p className="rounded-r-md border-l-2 border-ui-accent bg-ui-bg px-3 py-3 text-sm italic leading-7 text-ui-text-secondary">
                    {sidebarSelection.contextSentence}
                  </p>
                </section>
              ) : null}
            </div>

            <div className="flex-shrink-0 border-t border-ui-border pt-4">
              <Button
                className="w-full justify-center py-3"
                disabled={adding}
                onClick={() => void handleAdd()}
              >
                <Plus className="h-4 w-4" />
                {adding ? "加入中..." : "加入生词表"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-center text-sm text-ui-text-secondary">
            点击正文中的单词后，这里会展开详细释义。
          </div>
        )}
      </div>
    </Sheet>
  );
}
