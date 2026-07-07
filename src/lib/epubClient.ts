export interface EpubContents {
  document: Document;
  window: Window;
}

export interface EpubDisplayedLocation {
  start: {
    cfi: string;
    href: string;
    index: number;
  };
}

export interface EpubRendition {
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
  destroy: () => void;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
}

export interface EpubBook {
  renderTo: (element: HTMLElement, options?: Record<string, unknown>) => EpubRendition;
  destroy: () => void;
}

export async function createEpubBook(source: string | ArrayBuffer): Promise<EpubBook> {
  const module = await import("epubjs");
  const factory = (module.default ?? module) as (input: string | ArrayBuffer) => EpubBook;
  return factory(source);
}
