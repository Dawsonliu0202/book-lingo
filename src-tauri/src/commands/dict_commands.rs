use tauri::State;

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
    let provider = provider_for(&params.language)?;
    Ok(provider.tokenize(&params.text))
}

#[tauri::command]
pub async fn lookup_word(
    state: State<'_, AppState>,
    params: LookupWordParams,
) -> AppResult<Option<DictEntry>> {
    let (ready, _count) = dict_loader::dictionary_state(&state).await?;
    if !ready {
        return Err(ErrorKind::DictNotReady.into());
    }

    let provider = provider_for(&params.language)?;
    let normalized = params.word.trim().to_lowercase();
    if normalized.is_empty() {
        return Ok(None);
    }

    if let Some(entry) = provider.lookup(&state.db, &normalized).await? {
        return Ok(Some(entry));
    }

    let lemma = provider.lemmatize(&normalized);
    provider.lookup(&state.db, &lemma).await
}

#[tauri::command]
pub async fn get_dict_import_status(state: State<'_, AppState>) -> AppResult<DictImportStatus> {
    let (ready, total_entries) = dict_loader::dictionary_state(&state).await?;

    Ok(DictImportStatus {
        ready,
        total_entries,
    })
}
