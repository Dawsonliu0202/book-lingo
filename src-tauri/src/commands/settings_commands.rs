use serde_json::json;
use tauri::State;

use crate::error::AppResult;
use crate::models::settings::{GetSettingParams, SetSettingParams};
use crate::state::AppState;

#[tauri::command]
pub async fn get_setting(
    state: State<'_, AppState>,
    params: GetSettingParams,
) -> AppResult<Option<String>> {
    let key = params.key;
    crate::logging::debug(
        "settings_commands",
        "get_setting.start",
        json!({ "key": key }),
    );
    let value = sqlx::query_scalar("SELECT value FROM app_settings WHERE key = ?")
        .bind(&key)
        .fetch_optional(&state.db)
        .await?;

    crate::logging::debug(
        "settings_commands",
        "get_setting.completed",
        json!({ "found": value.is_some() }),
    );
    Ok(value)
}

#[tauri::command]
pub async fn set_setting(
    state: State<'_, AppState>,
    params: SetSettingParams,
) -> AppResult<()> {
    let key = params.key;
    let value = params.value;
    crate::logging::info(
        "settings_commands",
        "set_setting.start",
        json!({
            "key": key,
            "value": value,
        }),
    );
    let now = chrono::Utc::now().timestamp();
    sqlx::query(
        "INSERT INTO app_settings(key, value, updated_at)
         VALUES(?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .bind(&key)
    .bind(&value)
    .bind(now)
        .execute(&state.db)
        .await?;

    crate::logging::info(
        "settings_commands",
        "set_setting.completed",
        json!({ "key": key }),
    );
    Ok(())
}
