use tauri::State;
use serde_json::json;

use crate::error::{AppResult, ErrorKind};
use crate::language_provider::dict_loader;
use crate::language_provider::provider_for;
use crate::models::dict::{DictEntry, DictImportStatus, LookupWordParams, Token, TokenizeTextParams};
use crate::state::AppState;

#[tauri::command]
pub async fn tokenize_text(
    _state: State<'_, AppState>,
    params: TokenizeTextParams,
) -> AppResult<Vec<Token>> {
    crate::logging::debug(
        "dict_commands",
        "tokenize_text.start",
        json!({
            "language": params.language,
            "length": params.text.len(),
        }),
    );
    let provider = provider_for(&params.language)?;
    let tokens = provider.tokenize(&params.text);
    crate::logging::debug(
        "dict_commands",
        "tokenize_text.completed",
        json!({
            "language": params.language,
            "tokens": tokens.len(),
        }),
    );
    Ok(tokens)
}

#[tauri::command]
pub async fn lookup_word(
    state: State<'_, AppState>,
    params: LookupWordParams,
) -> AppResult<Option<DictEntry>> {
    crate::logging::debug(
        "dict_commands",
        "lookup_word.start",
        json!({
            "word": params.word,
            "language": params.language,
        }),
    );
    let (ready, _count) = dict_loader::dictionary_state(&state).await?;
    if !ready {
        crate::logging::warn(
            "dict_commands",
            "lookup_word.dict_not_ready",
            json!({
                "word": params.word,
                "language": params.language,
            }),
        );
        return Err(ErrorKind::DictNotReady.into());
    }

    let provider = provider_for(&params.language)?;
    let normalized = params.word.trim().to_lowercase();
    if normalized.is_empty() {
        crate::logging::debug("dict_commands", "lookup_word.empty_input", json!({}));
        return Ok(None);
    }

    if let Some(entry) = provider.lookup(&state.db, &normalized).await? {
        crate::logging::debug(
            "dict_commands",
            "lookup_word.hit",
            json!({
                "query": normalized,
                "matched": entry.word,
            }),
        );
        return Ok(Some(entry));
    }

    let lemma = provider.lemmatize(&normalized);
    let result = provider.lookup(&state.db, &lemma).await?;
    crate::logging::debug(
        "dict_commands",
        "lookup_word.completed",
        json!({
            "query": normalized,
            "lemma": lemma,
            "matched": result.as_ref().map(|entry| entry.word.clone()),
        }),
    );
    Ok(result)
}

#[tauri::command]
pub async fn get_dict_import_status(state: State<'_, AppState>) -> AppResult<DictImportStatus> {
    let (ready, total_entries) = dict_loader::dictionary_state(&state).await?;
    crate::logging::debug(
        "dict_commands",
        "get_dict_import_status.completed",
        json!({
            "ready": ready,
            "totalEntries": total_entries,
        }),
    );

    Ok(DictImportStatus {
        ready,
        total_entries,
    })
}
