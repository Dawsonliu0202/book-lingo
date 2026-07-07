export interface Token {
  text: string;
  startOffset: number;
  endOffset: number;
}

export interface DictEntry {
  word: string;
  phonetic: string | null;
  definitionZh: string | null;
  definitionEn: string | null;
  pos: string | null;
  exchange: string | null;
}

export interface LookupWordParams {
  word: string;
  language: string;
}

export interface TokenizeTextParams {
  text: string;
  language: string;
}

export interface DictImportStatus {
  ready: boolean;
  totalEntries: number;
}

