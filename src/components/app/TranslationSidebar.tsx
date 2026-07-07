import { useState } from "react";
import { Pin, PinOff, Plus } from "lucide-react";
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

      await showMessageDialog(`已将 ${sidebarSelection.entry.word} 加入生词表。`);
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    } finally {
      setAdding(false);
    }
  }

  return (
    <Sheet open={Boolean(sidebarSelection)}>
      <div className="h-full w-full px-5 py-6">
        {sidebarSelection ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-reading text-3xl font-semibold">
                  {sidebarSelection.entry.word}
                </h3>
                <p className="mt-2 font-mono text-sm text-ui-text-secondary">
                  {sidebarSelection.entry.phonetic ?? "暂无音标"}
                </p>
                {sidebarSelection.entry.pos ? (
                  <p className="mt-2 text-xs uppercase tracking-[0.15em] text-ui-text-secondary">
                    {sidebarSelection.entry.pos}
                  </p>
                ) : null}
              </div>
              <Button
                className="px-3 py-1.5 text-xs"
                variant="ghost"
                onClick={() => setSidebarPinned(!sidebarPinned)}
              >
                {sidebarPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                {sidebarPinned ? "取消钉住" : "钉住"}
              </Button>
            </div>

            <section className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-ui-text-secondary">
                中文释义
              </p>
              <p className="text-sm leading-7">
                {sidebarSelection.entry.definitionZh ?? "暂无中文释义"}
              </p>
            </section>

            <section className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-ui-text-secondary">
                英文释义
              </p>
              <p className="text-sm leading-7 text-ui-text-secondary">
                {sidebarSelection.entry.definitionEn ?? "暂无英文释义"}
              </p>
            </section>

            <section className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-ui-text-secondary">
                词形变化
              </p>
              <p className="rounded-lg bg-ui-bg px-3 py-3 font-mono text-xs text-ui-text-secondary">
                {sidebarSelection.entry.exchange ?? "暂无词形信息"}
              </p>
            </section>

            {sidebarSelection.contextSentence ? (
              <section className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-ui-text-secondary">
                  语境
                </p>
                <p className="rounded-lg bg-ui-bg px-3 py-3 text-sm italic leading-7 text-ui-text-secondary">
                  {sidebarSelection.contextSentence}
                </p>
              </section>
            ) : null}

            <Button className="w-full justify-center" disabled={adding} onClick={() => void handleAdd()}>
              <Plus className="h-4 w-4" />
              {adding ? "加入中..." : "加入生词表"}
            </Button>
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
