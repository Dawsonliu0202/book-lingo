import type { BookMeta } from "@/types/book";
import type { DictEntry } from "@/types/dict";
import type { ReviewCard, ReviewStats } from "@/types/review";
import type { VocabEntry } from "@/types/vocab";

export const mockDictEntryCount = 770_611;

export const mockBooks: BookMeta[] = [
  {
    id: 1,
    title: "Pride and Prejudice",
    author: "Jane Austen",
    language: "en",
    coverPath: null,
    filePath: "library/pride-and-prejudice.epub",
    importedAt: 1_720_100_000,
    lastReadAt: 1_720_500_000,
    lastPosition: "epubcfi(/6/2[chap01]!/4/1:0)",
    lastHref: "chapter_001.xhtml",
    totalChapters: 61,
    progressPercent: 0.62,
    status: "reading",
  },
  {
    id: 2,
    title: "1984",
    author: "George Orwell",
    language: "en",
    coverPath: null,
    filePath: "library/1984.epub",
    importedAt: 1_720_200_000,
    lastReadAt: 1_720_300_000,
    lastPosition: "epubcfi(/6/2[chap03]!/4/1:0)",
    lastHref: "chapter_003.xhtml",
    totalChapters: 24,
    progressPercent: 0.28,
    status: "reading",
  },
  {
    id: 3,
    title: "Frankenstein",
    author: "Mary Shelley",
    language: "en",
    coverPath: null,
    filePath: "library/frankenstein.epub",
    importedAt: 1_720_300_000,
    lastReadAt: null,
    lastPosition: null,
    lastHref: null,
    totalChapters: 24,
    progressPercent: 0,
    status: "unread",
  },
];

export const mockReaderExcerpt = [
  "It is a truth universally acknowledged, that a single man in possession of a good fortune must be in want of a wife.",
  "However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families.",
  "Mr. Bennet replied that he had not. “But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”",
];

export const mockDictionary: Record<string, DictEntry> = {
  universally: {
    word: "universally",
    phonetic: "/ˌjuːnɪˈvɜːsəli/",
    definitionZh: "普遍地；一致地",
    definitionEn: "in a way that involves everyone or everything",
    pos: "adv.",
    exchange: null,
  },
  fortune: {
    word: "fortune",
    phonetic: "/ˈfɔːtʃən/",
    definitionZh: "财富；命运；运气",
    definitionEn: "a large amount of money or luck",
    pos: "n.",
    exchange: "p:fortunes",
  },
  feelings: {
    word: "feeling",
    phonetic: "/ˈfiːlɪŋ/",
    definitionZh: "感情；感觉",
    definitionEn: "an emotion or idea about something",
    pos: "n.",
    exchange: "p:feelings",
  },
  fixed: {
    word: "fix",
    phonetic: "/fɪks/",
    definitionZh: "固定；确定",
    definitionEn: "to fasten or make stable",
    pos: "v.",
    exchange: "d:fixed/i:fixing/3:fixes",
  },
  replied: {
    word: "reply",
    phonetic: "/rɪˈplaɪ/",
    definitionZh: "回答；回复",
    definitionEn: "to answer someone",
    pos: "v.",
    exchange: "d:replied/i:replying/3:replies",
  },
};

export const mockVocab: VocabEntry[] = [
  {
    id: 1,
    word: "ambiguous",
    language: "en",
    phonetic: "/æmˈbɪɡjuəs/",
    definition: "模糊不清的；有歧义的",
    userNote: null,
    contextSentence: "The instructions were ambiguous.",
    sourceBookId: 2,
    sourceChapterId: 3,
    createdAt: 1_720_400_000,
    tags: ["难词"],
  },
  {
    id: 2,
    word: "fortune",
    language: "en",
    phonetic: "/ˈfɔːtʃən/",
    definition: "财富；命运",
    userNote: "在文学作品里常带有命运色彩。",
    contextSentence: "A single man in possession of a good fortune must be in want of a wife.",
    sourceBookId: 1,
    sourceChapterId: 1,
    createdAt: 1_720_450_000,
    tags: ["常见词", "文学词汇"],
  },
];

export const mockReviews: ReviewCard[] = [
  {
    reviewId: 1,
    vocabId: 1,
    word: "ambiguous",
    phonetic: "/æmˈbɪɡjuəs/",
    definition: "模糊不清的；有歧义的",
    contextSentence: "The instructions were ambiguous.",
    boxLevel: 2,
  },
  {
    reviewId: 2,
    vocabId: 2,
    word: "fortune",
    phonetic: "/ˈfɔːtʃən/",
    definition: "财富；命运",
    contextSentence: "A single man in possession of a good fortune must be in want of a wife.",
    boxLevel: 1,
  },
];

export const mockReviewStats: ReviewStats = {
  totalVocabCount: mockVocab.length,
  dueTodayCount: mockReviews.length,
  reviewedTodayCount: 0,
  last7DaysNewVocab: [0, 1, 2, 1, 0, 1, 2],
  last7DaysAccuracy: [0.8, 0.67, 1, -1, 0.75, 0.9, 0.86],
};
