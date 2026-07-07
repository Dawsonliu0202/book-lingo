use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VocabEntry {
    pub id: i64,
    pub word: String,
    pub language: String,
    pub phonetic: Option<String>,
    pub definition: String,
    pub user_note: Option<String>,
    pub context_sentence: Option<String>,
    pub source_book_id: Option<i64>,
    pub source_chapter_id: Option<i64>,
    pub created_at: i64,
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, FromRow)]
pub struct DbVocabEntry {
    pub id: i64,
    pub word: String,
    pub language: String,
    pub phonetic: Option<String>,
    pub definition: String,
    pub user_note: Option<String>,
    pub context_sentence: Option<String>,
    pub source_book_id: Option<i64>,
    pub source_chapter_id: Option<i64>,
    pub created_at: i64,
    pub tags: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddVocabParams {
    pub word: String,
    pub language: String,
    pub phonetic: Option<String>,
    pub definition: String,
    pub context_sentence: Option<String>,
    pub source_book_id: Option<i64>,
    pub source_chapter_id: Option<i64>,
    pub tags: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ListVocabParams {
    pub search: Option<String>,
    pub tag_filter: Option<String>,
    pub book_id_filter: Option<i64>,
    pub sort_by: Option<String>,
    pub order: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateVocabParams {
    pub id: i64,
    pub definition: Option<String>,
    pub user_note: Option<String>,
    pub tags: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteVocabParams {
    pub id: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportVocabParams {
    pub format: String,
    pub vocab_ids: Option<Vec<i64>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub file_path: String,
}

