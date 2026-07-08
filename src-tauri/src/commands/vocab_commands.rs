use serde_json::json;
use sqlx::{QueryBuilder, Sqlite};
use tauri::State;

use crate::error::{AppError, AppResult};
use crate::models::vocab::{
    AddVocabParams, DbVocabEntry, DeleteVocabParams, ExportResult, ExportVocabParams, ListVocabParams,
    UpdateVocabParams, VocabEntry,
};
use crate::review_module::leitner;
use crate::state::AppState;
use crate::vocab_module::{join_tags, map_vocab_row};

#[tauri::command]
pub async fn add_vocab(
    state: State<'_, AppState>,
    params: AddVocabParams,
) -> AppResult<VocabEntry> {
    crate::logging::info(
        "vocab_commands",
        "add_vocab.start",
        json!({
            "word": params.word,
            "language": params.language,
            "sourceBookId": params.source_book_id,
            "sourceChapterId": params.source_chapter_id,
        }),
    );
    if params.word.trim().is_empty() || params.definition.trim().is_empty() {
        return Err(AppError::validation("word and definition are required"));
    }

    let created_at = chrono::Utc::now().timestamp();
    let next_review_at = leitner::next_review_at_for_level(1, created_at);
    let tags = params.tags.unwrap_or_default();
    let tags_string = join_tags(&tags);

    let mut tx = state.db.begin().await?;
    let result = sqlx::query(
        "INSERT INTO vocab_entries(word, language, phonetic, definition, user_note, context_sentence, source_book_id, source_chapter_id, created_at, tags)
         VALUES(?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)",
    )
    .bind(params.word)
    .bind(params.language)
    .bind(params.phonetic)
    .bind(params.definition)
    .bind(params.context_sentence)
    .bind(params.source_book_id)
    .bind(params.source_chapter_id)
    .bind(created_at)
    .bind(tags_string)
    .execute(&mut *tx)
    .await?;

    let vocab_id = result.last_insert_rowid();

    sqlx::query(
        "INSERT INTO review_records(vocab_id, box_level, next_review_at, last_reviewed_at, last_result, ease_factor)
         VALUES(?, 1, ?, NULL, NULL, NULL)",
    )
    .bind(vocab_id)
    .bind(next_review_at)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    let row = sqlx::query_as::<_, DbVocabEntry>(
        "SELECT id, word, language, phonetic, definition, user_note, context_sentence, source_book_id, source_chapter_id, created_at, tags FROM vocab_entries WHERE id = ?",
    )
    .bind(vocab_id)
    .fetch_one(&state.db)
    .await?;

    let entry = map_vocab_row(row);
    crate::logging::info(
        "vocab_commands",
        "add_vocab.completed",
        json!({
            "vocabId": entry.id,
            "word": entry.word,
        }),
    );
    Ok(entry)
}

#[tauri::command]
pub async fn list_vocab(
    state: State<'_, AppState>,
    params: Option<ListVocabParams>,
) -> AppResult<Vec<VocabEntry>> {
    let params = params.unwrap_or_default();
    crate::logging::debug(
        "vocab_commands",
        "list_vocab.start",
        json!({
            "search": params.search,
            "tagFilter": params.tag_filter,
            "bookIdFilter": params.book_id_filter,
            "sortBy": params.sort_by,
            "order": params.order,
        }),
    );
    let sort_column = match params.sort_by.as_deref() {
        Some("word") => "word",
        _ => "created_at",
    };
    let order = match params.order.as_deref() {
        Some("asc") => "ASC",
        _ => "DESC",
    };

    let mut builder: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
        "SELECT id, word, language, phonetic, definition, user_note, context_sentence, source_book_id, source_chapter_id, created_at, tags FROM vocab_entries",
    );

    let mut has_where = false;

    if let Some(search) = params.search.filter(|value| !value.trim().is_empty()) {
        if !has_where {
            builder.push(" WHERE ");
            has_where = true;
        }
        builder.push("(word LIKE ");
        builder.push_bind(format!("%{search}%"));
        builder.push(" OR definition LIKE ");
        builder.push_bind(format!("%{search}%"));
        builder.push(")");
    }

    if let Some(tag_filter) = params.tag_filter.filter(|value| !value.trim().is_empty()) {
        if has_where {
            builder.push(" AND ");
        } else {
            builder.push(" WHERE ");
            has_where = true;
        }
        builder.push("tags LIKE ");
        builder.push_bind(format!("%{tag_filter}%"));
    }

    if let Some(book_id) = params.book_id_filter {
        if has_where {
            builder.push(" AND ");
        } else {
            builder.push(" WHERE ");
        }
        builder.push("source_book_id = ").push_bind(book_id);
    }

    builder.push(" ORDER BY ").push(sort_column).push(" ").push(order);

    let rows = builder
        .build_query_as::<DbVocabEntry>()
        .fetch_all(&state.db)
        .await?;

    let entries = rows.into_iter().map(map_vocab_row).collect::<Vec<_>>();
    crate::logging::debug(
        "vocab_commands",
        "list_vocab.completed",
        json!({ "count": entries.len() }),
    );
    Ok(entries)
}

#[tauri::command]
pub async fn update_vocab(
    state: State<'_, AppState>,
    params: UpdateVocabParams,
) -> AppResult<VocabEntry> {
    crate::logging::info(
        "vocab_commands",
        "update_vocab.start",
        json!({ "id": params.id }),
    );
    let current = sqlx::query_as::<_, DbVocabEntry>(
        "SELECT id, word, language, phonetic, definition, user_note, context_sentence, source_book_id, source_chapter_id, created_at, tags FROM vocab_entries WHERE id = ?",
    )
    .bind(params.id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::validation("vocab entry not found"))?;

    let definition = params.definition.unwrap_or(current.definition);
    let user_note = params.user_note.or(current.user_note);
    let tags = params.tags.unwrap_or_else(|| {
        current
            .tags
            .unwrap_or_default()
            .split(',')
            .filter(|item| !item.trim().is_empty())
            .map(|item| item.trim().to_string())
            .collect()
    });

    sqlx::query("UPDATE vocab_entries SET definition = ?, user_note = ?, tags = ? WHERE id = ?")
        .bind(definition)
        .bind(user_note)
        .bind(join_tags(&tags))
        .bind(params.id)
        .execute(&state.db)
        .await?;

    let updated = sqlx::query_as::<_, DbVocabEntry>(
        "SELECT id, word, language, phonetic, definition, user_note, context_sentence, source_book_id, source_chapter_id, created_at, tags FROM vocab_entries WHERE id = ?",
    )
    .bind(params.id)
    .fetch_one(&state.db)
    .await?;

    let entry = map_vocab_row(updated);
    crate::logging::info(
        "vocab_commands",
        "update_vocab.completed",
        json!({
            "id": entry.id,
            "word": entry.word,
        }),
    );
    Ok(entry)
}

#[tauri::command]
pub async fn delete_vocab(
    state: State<'_, AppState>,
    params: DeleteVocabParams,
) -> AppResult<()> {
    crate::logging::info(
        "vocab_commands",
        "delete_vocab.start",
        json!({ "id": params.id }),
    );
    sqlx::query("DELETE FROM vocab_entries WHERE id = ?")
        .bind(params.id)
        .execute(&state.db)
        .await?;
    crate::logging::info(
        "vocab_commands",
        "delete_vocab.completed",
        json!({ "id": params.id }),
    );
    Ok(())
}

#[tauri::command]
pub async fn export_vocab(
    state: State<'_, AppState>,
    params: ExportVocabParams,
) -> AppResult<ExportResult> {
    crate::logging::info(
        "vocab_commands",
        "export_vocab.start",
        json!({
            "format": params.format,
            "vocabIds": params.vocab_ids.as_ref().map(|items| items.len()),
        }),
    );
    let rows = if let Some(ids) = params.vocab_ids.filter(|items| !items.is_empty()) {
        let mut builder: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
            "SELECT id, word, language, phonetic, definition, user_note, context_sentence, source_book_id, source_chapter_id, created_at, tags FROM vocab_entries WHERE id IN (",
        );
        {
            let mut separated = builder.separated(", ");
            for id in ids {
                separated.push_bind(id);
            }
        }
        builder.push(")");
        builder
            .build_query_as::<DbVocabEntry>()
            .fetch_all(&state.db)
            .await?
    } else {
        sqlx::query_as::<_, DbVocabEntry>(
            "SELECT id, word, language, phonetic, definition, user_note, context_sentence, source_book_id, source_chapter_id, created_at, tags FROM vocab_entries ORDER BY created_at DESC",
        )
        .fetch_all(&state.db)
        .await?
    };

    let vocab = rows.into_iter().map(map_vocab_row).collect::<Vec<_>>();
    let timestamp = chrono::Utc::now().timestamp();
    let extension = if params.format == "anki_txt" { "txt" } else { "csv" };
    let file_path = state
        .exports_dir
        .join(format!("vocab-export-{timestamp}.{extension}"));

    let content = if params.format == "anki_txt" {
        vocab
            .iter()
            .map(|item| {
                format!(
                    "{}\t{}\t{}",
                    item.word,
                    item.definition,
                    item.context_sentence.clone().unwrap_or_default()
                )
            })
            .collect::<Vec<_>>()
            .join("\n")
    } else {
        let mut writer = csv::Writer::from_writer(Vec::new());
        writer.write_record(["word", "definition", "context", "tags"])?;
        for item in &vocab {
            writer.write_record([
                item.word.as_str(),
                item.definition.as_str(),
                item.context_sentence.as_deref().unwrap_or(""),
                &item.tags.join("|"),
            ])?;
        }
        String::from_utf8(writer.into_inner().map_err(|error| AppError::unknown(error.to_string()))?)
            .map_err(|error| AppError::unknown(error.to_string()))?
    };

    tokio::fs::write(&file_path, content).await?;

    let result = ExportResult {
        file_path: file_path.to_string_lossy().to_string(),
    };
    crate::logging::info(
        "vocab_commands",
        "export_vocab.completed",
        json!({
            "format": params.format,
            "count": vocab.len(),
            "filePath": result.file_path,
        }),
    );
    Ok(result)
}
