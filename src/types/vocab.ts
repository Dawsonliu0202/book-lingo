export interface AddVocabParams {
  word: string;
  language: string;
  phonetic?: string;
  definition: string;
  contextSentence?: string;
  sourceBookId?: number;
  sourceChapterId?: number;
  tags?: string[];
}

export interface VocabEntry {
  id: number;
  word: string;
  language: string;
  phonetic: string | null;
  definition: string;
  userNote: string | null;
  contextSentence: string | null;
  sourceBookId: number | null;
  sourceChapterId: number | null;
  createdAt: number;
  tags: string[];
}

export interface ListVocabParams {
  search?: string;
  tagFilter?: string;
  bookIdFilter?: number;
  sortBy?: "createdAt" | "word";
  order?: "asc" | "desc";
}

export interface UpdateVocabParams {
  id: number;
  definition?: string;
  userNote?: string;
  tags?: string[];
}

export interface DeleteVocabParams {
  id: number;
}

export interface ExportVocabParams {
  format: "csv" | "anki_txt";
  vocabIds?: number[];
}

export interface ExportResult {
  filePath: string;
}

