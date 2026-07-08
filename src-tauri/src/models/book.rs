use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct BookMeta {
    pub id: i64,
    pub title: String,
    pub author: Option<String>,
    pub language: String,
    pub cover_path: Option<String>,
    pub file_path: String,
    pub imported_at: i64,
    pub last_read_at: Option<i64>,
    pub last_position: Option<String>,
    pub last_href: Option<String>,
    pub total_chapters: i64,
    pub progress_percent: f64,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ChapterMeta {
    pub id: i64,
    pub title: String,
    pub order_index: i64,
    pub href: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookDetail {
    #[serde(flatten)]
    pub meta: BookMeta,
    pub chapters: Vec<ChapterMeta>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportBookParams {
    pub file_path: String,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ListBooksParams {
    pub sort_by: Option<String>,
    pub order: Option<String>,
    pub status_filter: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GetBookDetailParams {
    pub book_id: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateReadingProgressParams {
    pub book_id: i64,
    pub cfi: String,
    pub href: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteBookParams {
    pub book_id: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GetBookFileBytesParams {
    pub book_id: i64,
}
