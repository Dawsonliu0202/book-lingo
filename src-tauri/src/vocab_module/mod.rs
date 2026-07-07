use crate::models::vocab::{DbVocabEntry, VocabEntry};

pub fn split_tags(tags: Option<String>) -> Vec<String> {
    tags.unwrap_or_default()
        .split(',')
        .filter(|item| !item.trim().is_empty())
        .map(|item| item.trim().to_string())
        .collect()
}

pub fn join_tags(tags: &[String]) -> String {
    tags.iter()
        .filter(|tag| !tag.trim().is_empty())
        .map(|tag| tag.trim().to_string())
        .collect::<Vec<_>>()
        .join(",")
}

pub fn map_vocab_row(row: DbVocabEntry) -> VocabEntry {
    VocabEntry {
        id: row.id,
        word: row.word,
        language: row.language,
        phonetic: row.phonetic,
        definition: row.definition,
        user_note: row.user_note,
        context_sentence: row.context_sentence,
        source_book_id: row.source_book_id,
        source_chapter_id: row.source_chapter_id,
        created_at: row.created_at,
        tags: split_tags(row.tags),
    }
}

