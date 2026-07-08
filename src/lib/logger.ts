import { attachConsole, debug, error, info, trace, warn } from "@tauri-apps/plugin-log";

type LogLevel = "trace" | "debug" | "info" | "warn" | "error";
type LogContext = Record<string, unknown> | undefined;

let loggingReadyPromise: Promise<void> | null = null;

function isTauriRuntime() {
  return "__TAURI_INTERNALS__" in window;
}

function normalizeContext(context: LogContext) {
  if (!context) {
    return "{}";
  }

  try {
    return JSON.stringify(context);
  } catch (serializationError) {
    return JSON.stringify({
      serializationError:
        serializationError instanceof Error
          ? serializationError.message
          : "Unknown serialization error",
    });
  }
}

function toConsoleArgs(scope: string, event: string, context: LogContext) {
  return [`[${scope}] ${event}`, context ?? {}] as const;
}

async function writePluginLog(level: LogLevel, message: string) {
  switch (level) {
    case "trace":
      await trace(message);
      return;
    case "debug":
      await debug(message);
      return;
    case "info":
      await info(message);
      return;
    case "warn":
      await warn(message);
      return;
    case "error":
      await error(message);
      return;
  }
}

export async function initializeLogging() {
  if (!isTauriRuntime()) {
    return;
  }

  if (!loggingReadyPromise) {
    loggingReadyPromise = attachConsole()
      .then(() => undefined)
      .catch((loggingError) => {
        console.error("[logger] attachConsole failed", loggingError);
      });
  }

  await loggingReadyPromise;
}

function logToBrowserConsole(level: LogLevel, scope: string, event: string, context: LogContext) {
  const args = toConsoleArgs(scope, event, context);

  switch (level) {
    case "trace":
      console.debug(...args);
      return;
    case "debug":
      console.debug(...args);
      return;
    case "info":
      console.info(...args);
      return;
    case "warn":
      console.warn(...args);
      return;
    case "error":
      console.error(...args);
      return;
  }
}

async function log(level: LogLevel, scope: string, event: string, context?: LogContext) {
  const normalized = normalizeContext(context);
  const message = `[${scope}] ${event} ${normalized}`;

  logToBrowserConsole(level, scope, event, context);

  if (!isTauriRuntime()) {
    return;
  }

  await initializeLogging();
  await writePluginLog(level, message);
}

export function createLogger(scope: string) {
  return {
    trace: (event: string, context?: LogContext) => void log("trace", scope, event, context),
    debug: (event: string, context?: LogContext) => void log("debug", scope, event, context),
    info: (event: string, context?: LogContext) => void log("info", scope, event, context),
    warn: (event: string, context?: LogContext) => void log("warn", scope, event, context),
    error: (event: string, context?: LogContext) => void log("error", scope, event, context),
  };
}
