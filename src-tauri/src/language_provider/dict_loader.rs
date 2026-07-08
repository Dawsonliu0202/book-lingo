use std::collections::HashMap;
use std::path::Path;

use serde::Serialize;
use serde_json::json;
use sqlx::{QueryBuilder, Sqlite};
use tauri::{AppHandle, Emitter};

use crate::error::AppResult;
use crate::state::AppState;

const DICT_SIGNATURE_KEY: &str = "dict_resource_signature";
const IMPORT_BATCH_SIZE: usize = 1000;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DictImportProgress {
    imported: usize,
    total: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DictImportDone {
    total_entries: i64,
}

#[derive(Debug, Clone)]
struct DictColumnIndexes {
    word: usize,
    phonetic: usize,
    definition: usize,
    translation: usize,
    pos: usize,
    collins: usize,
    oxford: usize,
    tag: usize,
    bnc: usize,
    frq: usize,
    exchange: usize,
    detail: usize,
    audio: usize,
}

#[derive(Debug, Clone)]
struct DictBatchRow {
    word: String,
    phonetic: Option<String>,
    pos: Option<String>,
    definition_json: String,
    collins: Option<i64>,
    oxford: Option<i64>,
    bnc: Option<i64>,
    frq: Option<i64>,
    exchange: Option<String>,
    detail: Option<String>,
    tag: Option<String>,
    audio: Option<String>,
}

fn text_value(record: &csv::StringRecord, index: usize) -> Option<String> {
    record
        .get(index)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(ToOwned::to_owned)
}

fn integer_value(record: &csv::StringRecord, index: usize) -> Option<i64> {
    record
        .get(index)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .and_then(|value| value.parse::<i64>().ok())
}

fn column_indexes(headers: &csv::StringRecord) -> AppResult<DictColumnIndexes> {
    let mapping = headers
        .iter()
        .enumerate()
        .map(|(index, column)| (column.trim_start_matches('\u{feff}').to_string(), index))
        .collect::<HashMap<_, _>>();

    let required = |name: &str| {
        mapping.get(name).copied().ok_or_else(|| {
            crate::error::AppError::validation(format!("missing ECDICT column: {name}"))
        })
    };

    Ok(DictColumnIndexes {
        word: required("word")?,
        phonetic: required("phonetic")?,
        definition: required("definition")?,
        translation: required("translation")?,
        pos: required("pos")?,
        collins: required("collins")?,
        oxford: required("oxford")?,
        tag: required("tag")?,
        bnc: required("bnc")?,
        frq: required("frq")?,
        exchange: required("exchange")?,
        detail: required("detail")?,
        audio: required("audio")?,
    })
}

fn parse_record(record: &csv::StringRecord, indexes: &DictColumnIndexes) -> Option<DictBatchRow> {
    let word = text_value(record, indexes.word)?.to_ascii_lowercase();
    let definition_json = serde_json::json!({
        "translation": text_value(record, indexes.translation).unwrap_or_default(),
        "definition": text_value(record, indexes.definition).unwrap_or_default(),
    })
    .to_string();

    Some(DictBatchRow {
        word,
        phonetic: text_value(record, indexes.phonetic),
        pos: text_value(record, indexes.pos),
        definition_json,
        collins: integer_value(record, indexes.collins),
        oxford: integer_value(record, indexes.oxford),
        bnc: integer_value(record, indexes.bnc),
        frq: integer_value(record, indexes.frq),
        exchange: text_value(record, indexes.exchange),
        detail: text_value(record, indexes.detail),
        tag: text_value(record, indexes.tag),
        audio: text_value(record, indexes.audio),
    })
}

fn count_csv_records(path: &Path) -> AppResult<usize> {
    let mut reader = csv::ReaderBuilder::new()
        .flexible(true)
        .from_path(path)?;
    Ok(reader.records().count())
}

async fn stored_signature(state: &AppState) -> AppResult<Option<String>> {
    let signature = sqlx::query_scalar("SELECT value FROM app_settings WHERE key = ?")
        .bind(DICT_SIGNATURE_KEY)
        .fetch_optional(&state.db)
        .await?;
    Ok(signature)
}

pub async fn dictionary_state(state: &AppState) -> AppResult<(bool, i64)> {
    let existing_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM dictionary_cache")
        .fetch_one(&state.db)
        .await?;
    let signature = stored_signature(state).await?;
    let ready =
        existing_count > 0 && signature.as_deref() == Some(state.dict_resource_signature.as_str());
    Ok((ready, existing_count))
}

async fn emit_done(app: &AppHandle, total_entries: i64) {
    let _ = app.emit("dict-import-done", DictImportDone { total_entries });
}

pub async fn bootstrap_dictionary(app: &AppHandle, state: &AppState) -> AppResult<()> {
    let (ready, existing_count) = dictionary_state(state).await?;
    crate::logging::info(
        "dict_loader",
        "bootstrap.start",
        json!({
            "ready": ready,
            "existingCount": existing_count,
            "resourcePath": state.dict_resource_path,
        }),
    );

    if ready {
        crate::logging::info(
            "dict_loader",
            "bootstrap.skipped",
            json!({
                "reason": "dictionary-already-ready",
                "existingCount": existing_count,
            }),
        );
        emit_done(app, existing_count).await;
        return Ok(());
    }

    let total = count_csv_records(&state.dict_resource_path)?;
    crate::logging::info(
        "dict_loader",
        "bootstrap.rebuild",
        json!({
            "total": total,
            "signature": state.dict_resource_signature,
        }),
    );
    let _ = app.emit(
        "dict-import-progress",
        DictImportProgress {
            imported: 0,
            total,
        },
    );

    let mut reader = csv::ReaderBuilder::new()
        .flexible(true)
        .from_path(&state.dict_resource_path)?;
    let indexes = column_indexes(reader.headers()?)?;
    let mut tx = state.db.begin().await?;

    sqlx::query("DELETE FROM dictionary_cache")
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM app_settings WHERE key = ?")
        .bind(DICT_SIGNATURE_KEY)
        .execute(&mut *tx)
        .await?;

    let mut batch = Vec::with_capacity(IMPORT_BATCH_SIZE);
    let mut imported = 0_usize;

    for result in reader.records() {
        let record = result?;
        if let Some(entry) = parse_record(&record, &indexes) {
            batch.push(entry);
        }

        if batch.len() >= IMPORT_BATCH_SIZE {
            flush_batch(&mut tx, &batch).await?;
            imported += batch.len();
            batch.clear();
            if imported % (IMPORT_BATCH_SIZE * 25) == 0 || imported == total {
                crate::logging::debug(
                    "dict_loader",
                    "bootstrap.progress",
                    json!({
                        "imported": imported,
                        "total": total,
                    }),
                );
            }
            let _ = app.emit("dict-import-progress", DictImportProgress { imported, total });
        }
    }

    if !batch.is_empty() {
        flush_batch(&mut tx, &batch).await?;
        imported += batch.len();
        crate::logging::debug(
            "dict_loader",
            "bootstrap.progress",
            json!({
                "imported": imported,
                "total": total,
            }),
        );
        let _ = app.emit("dict-import-progress", DictImportProgress { imported, total });
    }

    let now = chrono::Utc::now().timestamp();
    sqlx::query(
        "INSERT INTO app_settings(key, value, updated_at)
         VALUES(?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .bind(DICT_SIGNATURE_KEY)
    .bind(&state.dict_resource_signature)
    .bind(now)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    let total_entries: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM dictionary_cache")
        .fetch_one(&state.db)
        .await?;
    crate::logging::info(
        "dict_loader",
        "bootstrap.completed",
        json!({
            "totalEntries": total_entries,
            "imported": imported,
        }),
    );
    emit_done(app, total_entries).await;

    Ok(())
}

async fn flush_batch(
    tx: &mut sqlx::Transaction<'_, Sqlite>,
    rows: &[DictBatchRow],
) -> AppResult<()> {
    let mut builder: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
        "INSERT OR REPLACE INTO dictionary_cache(word, language, phonetic, pos, definition_json, collins, oxford, bnc, frq, exchange, detail, tag, audio, source) ",
    );

    builder.push_values(rows, |mut row_builder, row| {
        row_builder
            .push_bind(&row.word)
            .push_bind("en")
            .push_bind(&row.phonetic)
            .push_bind(&row.pos)
            .push_bind(&row.definition_json)
            .push_bind(row.collins)
            .push_bind(row.oxford)
            .push_bind(row.bnc)
            .push_bind(row.frq)
            .push_bind(&row.exchange)
            .push_bind(&row.detail)
            .push_bind(&row.tag)
            .push_bind(&row.audio)
            .push_bind("ecdict");
    });

    let query = builder.build();
    query.execute(tx.as_mut()).await?;
    Ok(())
}
