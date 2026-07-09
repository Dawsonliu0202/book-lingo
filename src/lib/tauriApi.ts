import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { confirm, message, open } from "@tauri-apps/plugin-dialog";
import { createLogger } from "@/lib/logger";
import type {
  BookDetail,
  BookMeta,
  DeleteBookParams,
  ImportBookParams,
  ListBooksParams,
  UpdateReadingProgressParams,
} from "@/types/book";
import type { DictEntry, DictImportStatus, LookupWordParams, Token, TokenizeTextParams } from "@/types/dict";
import type { AppError } from "@/types/error";
import type { ReviewCard, ReviewRecordResult, ReviewStats, SubmitReviewResultParams } from "@/types/review";
import type { GetSettingParams, SetSettingParams } from "@/types/settings";
import type {
  AddVocabParams,
  DeleteVocabParams,
  ExportResult,
  ExportVocabParams,
  ListVocabParams,
  UpdateVocabParams,
  VocabEntry,
} from "@/types/vocab";

const emptyReviewStats: ReviewStats = {
  totalVocabCount: 0,
  dueTodayCount: 0,
  reviewedTodayCount: 0,
  last7DaysNewVocab: [0, 0, 0, 0, 0, 0, 0],
  last7DaysAccuracy: [-1, -1, -1, -1, -1, -1, -1],
};

const logger = createLogger("tauriApi");

export function isTauriRuntime() {
  return "__TAURI_INTERNALS__" in window;
}

function normalizeError(error: unknown): AppError {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "message" in error
  ) {
    return error as AppError;
  }

  return {
    code: "UNKNOWN",
    message: error instanceof Error ? error.message : "Unknown error",
  };
}

async function safeInvoke<T>(command: string, args?: Record<string, unknown>) {
  logger.debug("invoke.start", {
    command,
    args,
  });

  try {
    const result = await invoke<T>(command, args);
    logger.debug("invoke.success", {
      command,
    });
    return result;
  } catch (error) {
    const normalized = normalizeError(error);
    logger.error("invoke.failure", {
      command,
      code: normalized.code,
      message: normalized.message,
    });
    throw normalized;
  }
}

export async function pickEpubFiles() {
  if (!isTauriRuntime()) {
    logger.debug("dialog.pickEpubFiles.skipped", { reason: "non-tauri-runtime" });
    return [] as string[];
  }

  const selected = await open({
    title: "选择要导入的 EPUB",
    multiple: true,
    filters: [{ name: "EPUB", extensions: ["epub"] }],
  });

  logger.info("dialog.pickEpubFiles.completed", {
    selectionType: Array.isArray(selected) ? "multiple" : selected === null ? "cancelled" : "single",
    count: Array.isArray(selected) ? selected.length : selected ? 1 : 0,
  });

  if (selected === null) {
    return [] as string[];
  }

  return Array.isArray(selected) ? selected : [selected];
}

export async function showMessageDialog(
  content: string,
  kind: "info" | "warning" | "error" = "info",
) {
  if (!isTauriRuntime()) {
    window.alert(content);
    logger.info("dialog.message.browser", { kind, content });
    return;
  }

  logger.info("dialog.message.show", { kind, content });
  await message(content, {
    title: "BookLingo",
    kind,
  });
}

export async function confirmDialog(content: string, kind: "info" | "warning" | "error" = "warning") {
  if (!isTauriRuntime()) {
    const confirmed = window.confirm(content);
    logger.info("dialog.confirm.browser", { kind, content, confirmed });
    return confirmed;
  }

  const confirmed = await confirm(content, {
    title: "BookLingo",
    kind,
    okLabel: "确认",
    cancelLabel: "取消",
  });

  logger.info("dialog.confirm.completed", { kind, content, confirmed });
  return confirmed;
}

export async function importBook(params: ImportBookParams): Promise<BookMeta> {
  return safeInvoke("import_book", { params });
}

export async function listBooks(params: ListBooksParams = {}): Promise<BookMeta[]> {
  if (!isTauriRuntime()) {
    return [];
  }

  return safeInvoke("list_books", { params });
}

export async function getBookDetail(bookId: number): Promise<BookDetail> {
  return safeInvoke("get_book_detail", { params: { bookId } });
}

export async function getBookFileBytes(bookId: number): Promise<number[]> {
  return safeInvoke("get_book_file_bytes", { params: { bookId } });
}

export function toAssetUrl(filePath: string | null) {
  if (!filePath) {
    return null;
  }

  if (!isTauriRuntime()) {
    return filePath;
  }

  const assetUrl = convertFileSrc(filePath);
  logger.debug("assetUrl.resolved", {
    filePath,
    assetUrl,
  });
  return assetUrl;
}

export async function updateReadingProgress(
  params: UpdateReadingProgressParams,
): Promise<void> {
  return safeInvoke("update_reading_progress", { params });
}

export async function deleteBook(params: DeleteBookParams): Promise<void> {
  return safeInvoke("delete_book", { params });
}

export async function tokenizeText(
  params: TokenizeTextParams,
): Promise<Token[]> {
  return safeInvoke("tokenize_text", { params });
}

export async function lookupWord(
  params: LookupWordParams,
): Promise<DictEntry | null> {
  return safeInvoke("lookup_word", { params });
}

export async function getDictImportStatus(): Promise<DictImportStatus> {
  if (!isTauriRuntime()) {
    return {
      ready: false,
      totalEntries: 0,
    };
  }

  return safeInvoke("get_dict_import_status");
}

export async function addVocab(params: AddVocabParams): Promise<VocabEntry> {
  return safeInvoke("add_vocab", { params });
}

export async function listVocab(
  params: ListVocabParams = {},
): Promise<VocabEntry[]> {
  if (!isTauriRuntime()) {
    return [];
  }

  return safeInvoke("list_vocab", { params });
}

export async function updateVocab(
  params: UpdateVocabParams,
): Promise<VocabEntry> {
  return safeInvoke("update_vocab", { params });
}

export async function deleteVocab(params: DeleteVocabParams): Promise<void> {
  return safeInvoke("delete_vocab", { params });
}

export async function exportVocab(
  params: ExportVocabParams,
): Promise<ExportResult> {
  return safeInvoke("export_vocab", { params });
}

export async function getDueReviews(): Promise<ReviewCard[]> {
  if (!isTauriRuntime()) {
    return [];
  }

  return safeInvoke("get_due_reviews");
}

export async function getTodayReviewedReviews(): Promise<ReviewCard[]> {
  if (!isTauriRuntime()) {
    return [];
  }

  return safeInvoke("get_today_reviewed_reviews");
}

export async function submitReviewResult(
  params: SubmitReviewResultParams,
): Promise<ReviewRecordResult> {
  return safeInvoke("submit_review_result", { params });
}

export async function getReviewStats(): Promise<ReviewStats> {
  if (!isTauriRuntime()) {
    return emptyReviewStats;
  }

  return safeInvoke("get_review_stats");
}

export async function getSetting(
  params: GetSettingParams,
): Promise<string | null> {
  if (!isTauriRuntime()) {
    return null;
  }

  return safeInvoke("get_setting", { params });
}

export async function setSetting(params: SetSettingParams): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  return safeInvoke("set_setting", { params });
}
