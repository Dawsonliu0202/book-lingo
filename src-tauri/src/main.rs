#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod db;
mod epub_module;
mod error;
mod language_provider;
mod logging;
mod models;
mod review_module;
mod state;
mod vocab_module;

use log::LevelFilter;
use serde_json::json;
use tauri::Manager;
use tauri_plugin_log::{Target, TargetKind};

use crate::state::AppState;

fn main() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(if cfg!(debug_assertions) {
                    LevelFilter::Debug
                } else {
                    LevelFilter::Info
                })
                .targets([
                    Target::new(TargetKind::Stdout),
                    Target::new(TargetKind::LogDir {
                        file_name: Some("booklingo".into()),
                    }),
                    Target::new(TargetKind::Webview),
                ])
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            crate::logging::info("main", "app.setup.start", json!({}));
            let app_handle = app.handle().clone();
            let state = match tauri::async_runtime::block_on(AppState::initialize(&app_handle)) {
                Ok(state) => state,
                Err(error) => {
                    crate::logging::error(
                        "main",
                        "app.state.initialize.failed",
                        json!({
                            "code": error.code,
                            "message": error.message,
                        }),
                    );
                    return Err(std::io::Error::new(
                        std::io::ErrorKind::Other,
                        "failed to initialize application state",
                    )
                    .into());
                }
            };
            let bootstrap_state = state.clone();

            crate::logging::info(
                "main",
                "app.state.initialized",
                json!({
                    "booksDir": state.books_dir,
                    "coversDir": state.covers_dir,
                    "exportsDir": state.exports_dir,
                }),
            );
            app.manage(state);

            tauri::async_runtime::spawn(async move {
                crate::logging::info("main", "dictionary.bootstrap.spawned", json!({}));
                if let Err(error) = language_provider::dict_loader::bootstrap_dictionary(
                    &app_handle,
                    &bootstrap_state,
                )
                .await
                {
                    crate::logging::error(
                        "main",
                        "dictionary.bootstrap.failed",
                        json!({
                            "code": error.code,
                            "message": error.message,
                        }),
                    );
                }
            });

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
            }

            crate::logging::info("main", "app.setup.completed", json!({}));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::book_commands::import_book,
            commands::book_commands::list_books,
            commands::book_commands::get_book_detail,
            commands::book_commands::update_reading_progress,
            commands::book_commands::delete_book,
            commands::book_commands::get_book_file_bytes,
            commands::dict_commands::tokenize_text,
            commands::dict_commands::lookup_word,
            commands::dict_commands::get_dict_import_status,
            commands::vocab_commands::add_vocab,
            commands::vocab_commands::list_vocab,
            commands::vocab_commands::update_vocab,
            commands::vocab_commands::delete_vocab,
            commands::vocab_commands::export_vocab,
            commands::review_commands::get_due_reviews,
            commands::review_commands::get_today_reviewed_reviews,
            commands::review_commands::submit_review_result,
            commands::review_commands::get_review_stats,
            commands::settings_commands::get_setting,
            commands::settings_commands::set_setting
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
