export interface ReviewCard {
  reviewId: number;
  vocabId: number;
  word: string;
  phonetic: string | null;
  definition: string;
  contextSentence: string | null;
  boxLevel: number;
}

export interface SubmitReviewResultParams {
  vocabId: number;
  remembered: boolean;
}

export interface ReviewRecordResult {
  vocabId: number;
  boxLevel: number;
  nextReviewAt: number;
}

export interface ReviewStats {
  totalVocabCount: number;
  dueTodayCount: number;
  reviewedTodayCount: number;
  last7DaysNewVocab: number[];
  last7DaysAccuracy: number[];
}
