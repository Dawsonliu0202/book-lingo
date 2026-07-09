use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ReviewCard {
    pub review_id: i64,
    pub vocab_id: i64,
    pub word: String,
    pub phonetic: Option<String>,
    pub definition: String,
    pub context_sentence: Option<String>,
    pub box_level: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmitReviewResultParams {
    pub vocab_id: i64,
    pub remembered: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewRecordResult {
    pub vocab_id: i64,
    pub box_level: i64,
    pub next_review_at: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewStats {
    pub total_vocab_count: i64,
    pub due_today_count: i64,
    pub reviewed_today_count: i64,
    pub last_7_days_new_vocab: Vec<i64>,
    pub last_7_days_accuracy: Vec<f64>,
}

#[derive(Debug, Clone, FromRow)]
pub struct DbReviewRecord {
    pub box_level: i64,
}
