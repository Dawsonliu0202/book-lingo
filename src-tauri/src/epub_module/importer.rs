use std::path::{Path, PathBuf};

use crate::error::{AppResult, ErrorKind};
use crate::models::book::{BookMeta, ImportBookParams};
use crate::state::AppState;
use serde_json::json;

use super::parser::{self, ParsedCover};

fn sanitize_file_stem(input: &str) -> String {
    input
        .chars()
        .map(|char| match char {
            'a'..='z' | 'A'..='Z' | '0'..='9' => char,
            _ => '-',
        })
        .collect::<String>()
        .trim_matches('-')
        .to_ascii_lowercase()
}

fn destination_path(books_dir: &Path, title: &str, timestamp: i64) -> PathBuf {
    books_dir.join(format!("{}-{timestamp}.epub", sanitize_file_stem(title)))
}

fn cover_destination_path(
    covers_dir: &Path,
    title: &str,
    timestamp: i64,
    extension: &str,
) -> PathBuf {
    covers_dir.join(format!(
        "{}-{timestamp}.{}",
        sanitize_file_stem(title),
        extension.trim_start_matches('.')
    ))
}

async fn save_cover(
    state: &AppState,
    title: &str,
    timestamp: i64,
    cover: Option<ParsedCover>,
) -> AppResult<Option<String>> {
    let Some(cover) = cover else {
        return Ok(None);
    };

    let path = cover_destination_path(&state.covers_dir, title, timestamp, &cover.extension);
    tokio::fs::write(&path, cover.data).await?;
    Ok(Some(path.to_string_lossy().to_string()))
}

async fn cleanup_file(path: &Path) {
    if path.exists() {
        let _ = tokio::fs::remove_file(path).await;
    }
}

pub async fn import_book(state: &AppState, params: ImportBookParams) -> AppResult<BookMeta> {
    let source_path = PathBuf::from(&params.file_path);
    crate::logging::info(
        "epub_importer",
        "import.start",
        json!({ "filePath": params.file_path }),
    );
    if !source_path.exists() {
        return Err(ErrorKind::FileNotFound(params.file_path).into());
    }

    let parsed = parser::parse_epub_metadata(&source_path)?;
    crate::logging::info(
        "epub_importer",
        "import.metadata_parsed",
        json!({
            "title": parsed.title,
            "author": parsed.author,
            "language": parsed.language,
            "chapters": parsed.chapters.len(),
            "hasCover": parsed.cover.is_some(),
        }),
    );
    let imported_at = chrono::Utc::now().timestamp();
    let target_path = destination_path(&state.books_dir, &parsed.title, imported_at);

    if target_path.exists() {
        return Err(ErrorKind::DuplicateEntry(target_path.display().to_string()).into());
    }

    tokio::fs::copy(&source_path, &target_path).await?;
    let cover_path = match save_cover(state, &parsed.title, imported_at, parsed.cover.clone()).await {
        Ok(path) => path,
        Err(error) => {
            cleanup_file(&target_path).await;
            return Err(error);
        }
    };

    let db_result: AppResult<BookMeta> = async {
        let mut tx = state.db.begin().await?;
        let insert = sqlx::query(
            "INSERT INTO books(title, author, language, cover_path, file_path, imported_at, last_read_at, last_position, last_href, total_chapters, status)
             VALUES(?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, 'unread')",
        )
        .bind(&parsed.title)
        .bind(&parsed.author)
        .bind(&parsed.language)
        .bind(&cover_path)
        .bind(target_path.to_string_lossy().to_string())
        .bind(imported_at)
        .bind(parsed.chapters.len() as i64)
        .execute(&mut *tx)
        .await?;

        let book_id = insert.last_insert_rowid();

        for (index, chapter) in parsed.chapters.iter().enumerate() {
            sqlx::query("INSERT INTO chapters(book_id, title, order_index, href) VALUES(?, ?, ?, ?)")
                .bind(book_id)
                .bind(&chapter.title)
                .bind(index as i64)
                .bind(&chapter.href)
                .execute(&mut *tx)
                .await?;
        }

        tx.commit().await?;

        Ok(BookMeta {
            id: book_id,
            title: parsed.title,
            author: parsed.author,
            language: parsed.language,
            cover_path: cover_path.clone(),
            file_path: target_path.to_string_lossy().to_string(),
            imported_at,
            last_read_at: None,
            last_position: None,
            last_href: None,
            total_chapters: parsed.chapters.len() as i64,
            progress_percent: 0.0,
            status: "unread".to_string(),
        })
    }
    .await;

    match db_result {
        Ok(book) => {
            crate::logging::info(
                "epub_importer",
                "import.completed",
                json!({
                    "bookId": book.id,
                    "title": book.title,
                    "coverPath": book.cover_path,
                    "chapters": book.total_chapters,
                }),
            );
            Ok(book)
        }
        Err(error) => {
            cleanup_file(&target_path).await;
            if let Some(cover_path) = &cover_path {
                cleanup_file(Path::new(cover_path)).await;
            }
            crate::logging::error(
                "epub_importer",
                "import.failed",
                json!({
                    "sourcePath": &source_path,
                    "message": &error.message,
                    "code": &error.code,
                }),
            );
            Err(error)
        }
    }
}
