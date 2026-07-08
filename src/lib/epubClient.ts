export interface EpubContents {
  document: Document;
  window: Window;
  cfiFromRange: (range: Range, ignoreClass?: string) => string;
  addStylesheetCss: (serializedCss: string, key: string) => Promise<boolean>;
  css: (property: string, value: string, priority?: boolean) => string;
  emit: (event: string, ...args: unknown[]) => void;
}

export interface EpubLocationPoint {
  cfi: string;
  href: string;
  index: number;
  percentage?: number;
  displayed?: {
    page: number;
    total: number;
  };
}

export interface EpubDisplayedLocation {
  start: EpubLocationPoint;
}

export interface EpubRendition {
  annotations: {
    highlight: (
      cfiRange: string,
      data?: object,
      callback?: (...args: unknown[]) => void,
      className?: string,
      styles?: Record<string, string | number>,
    ) => void;
    remove: (cfiRange: string, type: string) => void;
  };
  hooks: {
    content: {
      register: (callback: (contents: EpubContents) => void) => void;
    };
  };
  themes: {
    default: (theme: Record<string, Record<string, string>>) => void;
    fontSize: (size: string) => void;
  };
  display: (target?: string | number) => Promise<void>;
  currentLocation?: () => EpubLocationPoint | Promise<EpubLocationPoint>;
  destroy: () => void;
  getContents?: () => EpubContents | EpubContents[];
  next?: () => Promise<void>;
  prev?: () => Promise<void>;
  resize?: (width?: number, height?: number, epubcfi?: string) => void;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
}

export interface EpubBook {
  ready: Promise<void>;
  renderTo: (
    element: HTMLElement,
    options?: Record<string, unknown>,
  ) => EpubRendition;
  destroy: () => void;
}

export async function createEpubBook(
  source: string | ArrayBuffer,
): Promise<EpubBook> {
  const module = await import("epubjs");
  const factory = (module.default ?? module) as unknown as (
    input: string | ArrayBuffer,
  ) => EpubBook;
  return factory(source);
}
