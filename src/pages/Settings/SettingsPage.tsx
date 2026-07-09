import { SettingRow } from "@/components/app/SettingRow";
import { SettingsSection } from "@/components/app/SettingsSection";
import { ThemeSwitcher } from "@/components/app/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toUserMessage } from "@/lib/errorMessages";
import { showMessageDialog } from "@/lib/tauriApi";
import { useLibraryStore } from "@/store/libraryStore";
import { useUiStore } from "@/store/uiStore";
import type { AppError } from "@/types/error";

export function SettingsPage() {
  const readingTheme = useUiStore((state) => state.readingTheme);
  const setReadingTheme = useUiStore((state) => state.setReadingTheme);
  const readerFontSize = useUiStore((state) => state.readerFontSize);
  const setReaderFontSize = useUiStore((state) => state.setReaderFontSize);
  const readerLineHeight = useUiStore((state) => state.readerLineHeight);
  const setReaderLineHeight = useUiStore((state) => state.setReaderLineHeight);
  const readerPageMargin = useUiStore((state) => state.readerPageMargin);
  const setReaderPageMargin = useUiStore((state) => state.setReaderPageMargin);
  const onlineTranslateEnabled = useUiStore(
    (state) => state.onlineTranslateEnabled,
  );
  const setOnlineTranslateEnabled = useUiStore(
    (state) => state.setOnlineTranslateEnabled,
  );
  const settingsLoaded = useUiStore((state) => state.settingsLoaded);
  const dictReady = useLibraryStore((state) => state.dictReady);
  const dictTotalEntries = useLibraryStore((state) => state.dictTotalEntries);
  const exportVocabEntries = useLibraryStore(
    (state) => state.exportVocabEntries,
  );

  async function handleExportAll() {
    try {
      const result = await exportVocabEntries({ format: "csv" });
      await showMessageDialog(`导出成功：${result.filePath}`);
    } catch (error) {
      const appError = error as AppError;
      await showMessageDialog(toUserMessage(appError.code), "error");
    }
  }

  return (
    <section className="h-screen overflow-auto px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <h1 className="text-xl font-semibold">设置</h1>
          <p className="mt-2 text-sm text-ui-text-secondary">
            阅读主题、字号与离线词典状态都在这里统一管理。
          </p>
        </div>

        <SettingsSection title="阅读设置">
          <SettingRow
            label="阅读主题"
            description="功能区保持稳定，阅读区在四种长时阅读主题间切换。"
            control={
              <ThemeSwitcher
                currentTheme={readingTheme}
                onThemeChange={setReadingTheme}
              />
            }
          />
          <SettingRow
            label="字号"
            control={
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setReaderFontSize(readerFontSize - 1)}
                >
                  A-
                </Button>
                <span className="w-12 text-center text-sm text-ui-text-secondary">
                  {readerFontSize}px
                </span>
                <Button
                  variant="ghost"
                  onClick={() => setReaderFontSize(readerFontSize + 1)}
                >
                  A+
                </Button>
              </div>
            }
          />
          <SettingRow
            label="行距"
            control={
              <div className="flex min-w-[220px] items-center gap-3">
                <input
                  className="h-1.5 flex-1 cursor-pointer accent-ui-accent"
                  max={2.4}
                  min={1.5}
                  step={0.1}
                  type="range"
                  value={readerLineHeight}
                  onChange={(event) =>
                    setReaderLineHeight(Number(event.currentTarget.value))
                  }
                />
                <span className="w-12 text-right font-mono text-sm text-ui-text-secondary">
                  {readerLineHeight.toFixed(1)}
                </span>
              </div>
            }
          />
          <SettingRow
            label="页边距"
            control={
              <div className="flex min-w-[220px] items-center gap-3">
                <input
                  className="h-1.5 flex-1 cursor-pointer accent-ui-accent"
                  max={72}
                  min={12}
                  step={4}
                  type="range"
                  value={readerPageMargin}
                  onChange={(event) =>
                    setReaderPageMargin(Number(event.currentTarget.value))
                  }
                />
                <span className="w-12 text-right font-mono text-sm text-ui-text-secondary">
                  {readerPageMargin}px
                </span>
              </div>
            }
          />
        </SettingsSection>

        <SettingsSection title="翻译设置">
          <SettingRow
            label="启用在线翻译"
            description="当前版本仍以离线词典为核心，在线翻译开关会持久化保存。"
            control={
              <Switch
                checked={onlineTranslateEnabled}
                onCheckedChange={setOnlineTranslateEnabled}
              />
            }
          />
        </SettingsSection>

        <SettingsSection title="数据管理">
          <SettingRow
            label="词典状态"
            description={`当前已导入 ${dictTotalEntries} 条词典数据`}
            control={
              <span className="text-sm font-medium text-ui-accent">
                {dictReady ? "已就绪" : "初始化中"}
              </span>
            }
          />
          <SettingRow
            label="设置同步"
            description="阅读主题、字号、行距、页边距和在线翻译开关会即时写入本地设置表。"
            control={
              <span className="text-sm text-ui-text-secondary">
                {settingsLoaded ? "已加载" : "读取中"}
              </span>
            }
          />
          <SettingRow
            label="导出全部生词"
            control={
              <Button variant="ghost" onClick={() => void handleExportAll()}>
                导出 CSV
              </Button>
            }
          />
        </SettingsSection>
      </div>
    </section>
  );
}
