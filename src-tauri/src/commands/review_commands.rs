use sqlx::Row;
use tauri::State;

use crate::error::{AppError, AppResult};
use crate::models::review::{DbReviewRecord, ReviewCard, ReviewRecordResult, ReviewStats, SubmitReviewResultParams};
use crate::review_module::leitner;
use crate::state::AppState;

#[tauri::command]
pub async fn get_due_reviews(state: State<'_, AppState>) -> AppResult<Vec<ReviewCard>> {
    let now = chrono::Utc::now().timestamp();
    let items = sqlx::query_as::<_, ReviewCard>(
        "SELECT review_records.id as review_id, vocab_entries.id as vocab_id, vocab_entries.word, vocab_entries.definition, vocab_entries.context_sentence, review_records.box_level
         FROM review_records
         JOIN vocab_entries ON vocab_entries.id = review_records.vocab_id
         WHERE review_records.next_review_at <= ?
         ORDER BY review_records.next_review_at ASC",
    )
    .bind(now)
    .fetch_all(&state.db)
    .await?;

    Ok(items)
}

#[tauri::command]
pub async fn submit_review_result(
    state: State<'_, AppState>,
    params: SubmitReviewResultParams,
) -> AppResult<ReviewRecordResult> {
    let current = sqlx::query_as::<_, DbReviewRecord>(
        "SELECT box_level FROM review_records WHERE vocab_id = ?",
    )
    .bind(params.vocab_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::validation("review record not found"))?;

    let now = chrono::Utc::now().timestamp();
    let (box_level, next_review_at) =
        leitner::apply_review_result(current.box_level, params.remembered, now);
    let last_result = if params.remembered {
        "remembered"
    } else {
        "forgotten"
    };

    sqlx::query(
        "UPDATE review_records SET box_level = ?, next_review_at = ?, last_reviewed_at = ?, last_result = ? WHERE vocab_id = ?",
    )
    .bind(box_level)
    .bind(next_review_at)
    .bind(now)
    .bind(last_result)
    .bind(params.vocab_id)
    .execute(&state.db)
    .await?;

    Ok(ReviewRecordResult {
        vocab_id: params.vocab_id,
        box_level,
        next_review_at,
    })
}

#[tauri::command]
pub async fn get_review_stats(state: State<'_, AppState>) -> AppResult<ReviewStats> {
    let now = chrono::Utc::now().timestamp();
    let start_of_day = now - (now % 86_400);

    let total_vocab_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM vocab_entries")
        .fetch_one(&state.db)
        .await?;
    let due_today_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM review_records WHERE next_review_at <= ?")
            .bind(now)
            .fetch_one(&state.db)
            .await?;
    let reviewed_today_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM review_records WHERE last_reviewed_at IS NOT NULL AND last_reviewed_at >= ?",
    )
    .bind(start_of_day)
    .fetch_one(&state.db)
    .await?;

    let mut last_7_days_new_vocab = Vec::with_capacity(7);
    let mut last_7_days_accuracy = Vec::with_capacity(7);

    for offset in (0..7).rev() {
        let day_start = start_of_day - (offset * 86_400);
        let day_end = day_start + 86_400;

        let new_vocab_count: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM vocab_entries WHERE created_at >= ? AND created_at < ?")
                .bind(day_start)
                .bind(day_end)
                .fetch_one(&state.db)
                .await?;
        last_7_days_new_vocab.push(new_vocab_count);

        let accuracy_row = sqlx::query(
            "SELECT
              SUM(CASE WHEN last_result = 'remembered' THEN 1 ELSE 0 END) AS remembered_count,
              COUNT(*) AS total_count
             FROM review_records
             WHERE last_reviewed_at IS NOT NULL
               AND last_reviewed_at >= ?
               AND last_reviewed_at < ?",
        )
        .bind(day_start)
        .bind(day_end)
        .fetch_one(&state.db)
        .await?;

        let total_count = accuracy_row.try_get::<i64, _>("total_count")?;
        let remembered_count = accuracy_row
            .try_get::<Option<i64>, _>("remembered_count")?
            .unwrap_or_default();
        if total_count == 0 {
            last_7_days_accuracy.push(-1.0);
        } else {
            last_7_days_accuracy.push(remembered_count as f64 / total_count as f64);
        }
    }

    Ok(ReviewStats {
        total_vocab_count,
        due_today_count,
        reviewed_today_count,
        last_7_days_new_vocab,
        last_7_days_accuracy,
    })
}
