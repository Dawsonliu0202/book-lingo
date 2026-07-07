use tauri::State;

use crate::error::AppResult;
use crate::models::settings::{GetSettingParams, SetSettingParams};
use crate::state::AppState;

#[tauri::command]
pub async fn get_setting(
    state: State<'_, AppState>,
    params: GetSettingParams,
) -> AppResult<Option<String>> {
    let value = sqlx::query_scalar("SELECT value FROM app_settings WHERE key = ?")
        .bind(params.key)
        .fetch_optional(&state.db)
        .await?;

    Ok(value)
}

#[tauri::command]
pub async fn set_setting(
    state: State<'_, AppState>,
    params: SetSettingParams,
) -> AppResult<()> {
    let now = chrono::Utc::now().timestamp();
    sqlx::query(
        "INSERT INTO app_settings(key, value, updated_at)
         VALUES(?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .bind(params.key)
    .bind(params.value)
    .bind(now)
    .execute(&state.db)
    .await?;

    Ok(())
}

