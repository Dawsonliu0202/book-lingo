use std::path::Path;

use sqlx::QueryBuilder;
use tauri::State;

use crate::epub_module::importer;
use crate::error::{AppError, AppResult};
use crate::models::book::{
    BookDetail, BookMeta, ChapterMeta, DeleteBookParams, GetBookDetailParams, GetBookFileBytesParams,
    ImportBookParams,
    ListBooksParams, UpdateReadingProgressParams,
};
use crate::state::AppState;

#[tauri::command]
pub async fn import_book(
    state: State<'_, AppState>,
    params: ImportBookParams,
) -> AppResult<BookMeta> {
    importer::import_book(&state, params).await
}

#[tauri::command]
pub async fn list_books(
    state: State<'_, AppState>,
    params: Option<ListBooksParams>,
) -> AppResult<Vec<BookMeta>> {
    let params = params.unwrap_or_default();
    let sort_column = match params.sort_by.as_deref() {
        Some("importedAt") => "imported_at",
        Some("title") => "title",
        Some("author") => "author",
        _ => "last_read_at",
    };
    let order = match params.order.as_deref() {
        Some("asc") => "ASC",
        _ => "DESC",
    };

    let mut query = QueryBuilder::new(
        "SELECT id, title, author, language, cover_path, file_path, imported_at, last_read_at, last_position, total_chapters, status FROM books",
    );
    if let Some(status) = params.status_filter {
        query.push(" WHERE status = ").push_bind(status);
    }
    query.push(" ORDER BY ").push(sort_column).push(" ").push(order);

    let books = query
        .build_query_as::<BookMeta>()
        .fetch_all(&state.db)
        .await?;
    Ok(books)
}

#[tauri::command]
pub async fn get_book_detail(
    state: State<'_, AppState>,
    params: GetBookDetailParams,
) -> AppResult<BookDetail> {
    let book = sqlx::query_as::<_, BookMeta>(
        "SELECT id, title, author, language, cover_path, file_path, imported_at, last_read_at, last_position, total_chapters, status FROM books WHERE id = ?",
    )
    .bind(params.book_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::validation("book not found"))?;

    let chapters = sqlx::query_as::<_, ChapterMeta>(
        "SELECT id, title, order_index, href FROM chapters WHERE book_id = ? ORDER BY order_index ASC",
    )
    .bind(params.book_id)
    .fetch_all(&state.db)
    .await?;

    Ok(BookDetail {
        meta: book,
        chapters,
    })
}

#[tauri::command]
pub async fn update_reading_progress(
    state: State<'_, AppState>,
    params: UpdateReadingProgressParams,
) -> AppResult<()> {
    let now = chrono::Utc::now().timestamp();
    sqlx::query(
        "UPDATE books SET last_position = ?, last_read_at = ?, status = 'reading' WHERE id = ?",
    )
    .bind(params.cfi)
    .bind(now)
    .bind(params.book_id)
    .execute(&state.db)
    .await?;

    Ok(())
}

#[tauri::command]
pub async fn delete_book(
    state: State<'_, AppState>,
    params: DeleteBookParams,
) -> AppResult<()> {
    let file_path: Option<String> = sqlx::query_scalar("SELECT file_path FROM books WHERE id = ?")
        .bind(params.book_id)
        .fetch_optional(&state.db)
        .await?;
    let cover_path: Option<String> =
        sqlx::query_scalar("SELECT cover_path FROM books WHERE id = ?")
            .bind(params.book_id)
            .fetch_optional(&state.db)
            .await?;

    sqlx::query("DELETE FROM books WHERE id = ?")
        .bind(params.book_id)
        .execute(&state.db)
        .await?;

    if let Some(path) = file_path {
        let target = Path::new(&path);
        if target.exists() {
            let _ = tokio::fs::remove_file(target).await;
        }
    }
    if let Some(path) = cover_path {
        let target = Path::new(&path);
        if target.exists() {
            let _ = tokio::fs::remove_file(target).await;
        }
    }

    Ok(())
}

#[tauri::command]
pub async fn get_book_file_bytes(
    state: State<'_, AppState>,
    params: GetBookFileBytesParams,
) -> AppResult<Vec<u8>> {
    let file_path: String = sqlx::query_scalar("SELECT file_path FROM books WHERE id = ?")
        .bind(params.book_id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::validation("book not found"))?;

    Ok(tokio::fs::read(file_path).await?)
}
