export interface BookMeta {
  id: number;
  title: string;
  author: string | null;
  language: string;
  coverPath: string | null;
  filePath: string;
  importedAt: number;
  lastReadAt: number | null;
  lastPosition: string | null;
  lastHref: string | null;
  totalChapters: number;
  progressPercent: number;
  status: "unread" | "reading" | "finished";
}

export interface ChapterMeta {
  id: number;
  title: string;
  orderIndex: number;
  href: string;
}

export interface BookDetail extends BookMeta {
  chapters: ChapterMeta[];
}

export interface ImportBookParams {
  filePath: string;
}

export interface ListBooksParams {
  sortBy?: "lastReadAt" | "importedAt" | "title" | "author";
  order?: "asc" | "desc";
  statusFilter?: "unread" | "reading" | "finished";
}

export interface UpdateReadingProgressParams {
  bookId: number;
  cfi: string;
  href?: string | null;
}

export interface DeleteBookParams {
  bookId: number;
}
